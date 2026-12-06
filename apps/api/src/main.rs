use std::sync::Arc;

use attendance_api::{AppState, app, mail::Mailer, reset};
use sqlx::postgres::PgPoolOptions;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load .env.local, or .env, if present. On a server without these files, the real environment
    // variables are used (see .env.example for the full list).
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let url = std::env::var("DATABASE_URL")
        .map_err(|_| "DATABASE_URL is not set. Put it in .env.local (see .env.example).")?;
    // Migrations are NOT run here: CLI vs startup is still open (O-12). Use `pnpm db:migrate`.
    let pool = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(std::time::Duration::from_secs(10))
        .connect(&url)
        .await?;

    reset::spawn_sweeper(pool.clone());
    let mailer = Mailer::from_env().map(Arc::new);
    if mailer.is_none() {
        eprintln!("warning: BREVO_API_KEY / BREVO_SENDER_EMAIL not set, forgot password will fail");
    }

    // LISTEN_ADDR: 127.0.0.1:3000 locally; on a host use 0.0.0.0:<port> behind HTTPS.
    let addr = std::env::var("LISTEN_ADDR").unwrap_or_else(|_| "127.0.0.1:3000".to_string());
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    println!("attendance-api listening on http://{addr}");
    axum::serve(
        listener,
        app(AppState { pool, mailer, sessions: Default::default(), limits: Default::default() })
            .into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await?;
    println!("attendance-api stopped");
    Ok(())
}

/// Stop taking new requests on Ctrl+C (and SIGTERM on Linux hosts), letting running ones finish.
async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let term = async {
        if let Ok(mut s) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            s.recv().await;
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! { _ = ctrl_c => {}, _ = term => {} }
}
