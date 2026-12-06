use std::sync::Arc;

use attendance_api::{AppState, app, mail::Mailer, reset};
use sqlx::postgres::PgPoolOptions;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load .env.local, or .env, if present. Needed in release builds too, since `pnpm dev:api`
    // now runs --release. On a server without these files, real environment variables are used.
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let url = std::env::var("DATABASE_URL")
        .map_err(|_| "DATABASE_URL is not set. Put it in .env.local (see .env.example).")?;
    // Migrations are NOT run here: CLI vs startup is still open (O-12). Use `pnpm db:migrate`.
    let pool = PgPoolOptions::new().max_connections(5).connect(&url).await?;

    reset::spawn_sweeper(pool.clone());
    let mailer = Mailer::from_env().map(Arc::new);
    if mailer.is_none() {
        eprintln!("warning: BREVO_API_KEY / BREVO_SENDER_EMAIL not set, forgot password will fail");
    }

    let addr = "127.0.0.1:3000";
    let listener = tokio::net::TcpListener::bind(addr).await?;
    println!("attendance-api listening on http://{addr}");
    axum::serve(listener, app(AppState { pool, mailer, sessions: Default::default(), limits: Default::default() })
        .into_make_service_with_connect_info::<std::net::SocketAddr>())
    .await?;
    Ok(())
}
