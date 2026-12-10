use std::{sync::Arc, time::Duration};

use attendance_api::{AppState, app, mail::Mailer, reset};
use axum::http::{HeaderName, HeaderValue, Method};
use sqlx::postgres::PgPoolOptions;
use tower_http::cors::{AllowOrigin, CorsLayer};

/// Self-ping interval. Render spins a free web service down after 15 minutes with no inbound
/// traffic (render.com/docs/free); 12 minutes stays inside that.
const KEEP_ALIVE_EVERY: Duration = Duration::from_secs(12 * 60);

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load .env.local, or .env, if present. On a host without these files, the real environment
    // variables are used (see .env.example for the full list).
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let url = std::env::var("DATABASE_URL")
        .map_err(|_| "DATABASE_URL is not set. Put it in .env.local (see .env.example).")?;
    // Migrations are NOT run here: CLI vs startup is still open (O-12). Use `pnpm db:migrate`.
    let pool = PgPoolOptions::new()
        .max_connections(10)
        .acquire_timeout(Duration::from_secs(10))
        .connect(&url)
        .await?;

    reset::spawn_sweeper(pool.clone());
    let mailer = Mailer::from_env().map(Arc::new);
    if mailer.is_none() {
        eprintln!("warning: BREVO_API_KEY / BREVO_SENDER_EMAIL not set, forgot password will fail");
    }

    let mut router = app(AppState {
        pool,
        mailer,
        sessions: Default::default(),
        limits: Default::default(),
    });
    if let Some(cors) = cors_from_env()? {
        router = router.layer(cors);
    }
    spawn_keep_alive();

    let addr = listen_addr();
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    println!("attendance-api listening on http://{addr}");
    axum::serve(
        listener,
        router.into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await?;
    println!("attendance-api stopped");
    Ok(())
}

/// LISTEN_ADDR wins. Otherwise PORT (set by Render, default 10000 there) on all interfaces.
/// Otherwise 127.0.0.1:3000 for local development.
fn listen_addr() -> String {
    if let Ok(a) = std::env::var("LISTEN_ADDR") {
        return a;
    }
    match std::env::var("PORT") {
        Ok(p) => format!("0.0.0.0:{p}"),
        Err(_) => "127.0.0.1:3000".to_string(),
    }
}

/// CORS_ORIGINS: comma-separated web app origins allowed to call the API from a browser, e.g.
/// "https://college-od.onrender.com". Not set = no CORS headers (same-origin only), as before.
fn cors_from_env() -> Result<Option<CorsLayer>, Box<dyn std::error::Error>> {
    let Ok(list) = std::env::var("CORS_ORIGINS") else {
        return Ok(None);
    };
    let origins = list
        .split(',')
        .map(str::trim)
        .filter(|o| !o.is_empty())
        .map(HeaderValue::from_str)
        .collect::<Result<Vec<_>, _>>()?;
    if origins.is_empty() {
        return Ok(None);
    }
    println!("CORS allowed for {} origin(s)", origins.len());
    Ok(Some(
        CorsLayer::new()
            .allow_origin(AllowOrigin::list(origins))
            .allow_methods([Method::GET, Method::POST])
            .allow_headers([
                HeaderName::from_static("authorization"),
                HeaderName::from_static("content-type"),
            ])
            .max_age(Duration::from_secs(600)),
    ))
}

/// On Render (RENDER_EXTERNAL_URL is set by Render for web services), request our own public
/// /health every 12 minutes so the free instance does not spin down. KEEP_ALIVE=0 turns it off.
/// Render's docs do not say whether a service calling its own public URL counts as inbound
/// traffic; check after the first deploy (docs/runbooks/render.md).
fn spawn_keep_alive() {
    let Ok(base) = std::env::var("RENDER_EXTERNAL_URL") else {
        return;
    };
    if std::env::var("KEEP_ALIVE").is_ok_and(|v| v == "0") || base.is_empty() {
        return;
    }
    let url = format!("{}/health", base.trim_end_matches('/'));
    let every = std::env::var("KEEP_ALIVE_SECONDS")
        .ok()
        .and_then(|s| s.parse::<u64>().ok())
        .filter(|s| *s >= 5 && *s < 15 * 60)
        .map(Duration::from_secs)
        .unwrap_or(KEEP_ALIVE_EVERY);
    println!("keep-alive: GET {url} every {} s", every.as_secs());
    tokio::spawn(async move {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .expect("http client");
        let mut tick = tokio::time::interval(every);
        tick.tick().await; // the first tick fires at once; skip it, the service was just started
        loop {
            tick.tick().await;
            match client.get(&url).send().await {
                Ok(r) if r.status().is_success() => println!("keep-alive ok"),
                Ok(r) => eprintln!("keep-alive got {}", r.status()),
                Err(e) => eprintln!("keep-alive failed: {e}"),
            }
        }
    });
}

/// Stop taking new requests on Ctrl+C (and SIGTERM on Linux hosts such as Render), letting running
/// ones finish.
async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let term = async {
        if let Ok(mut s) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            s.recv().await;
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! { _ = ctrl_c => {}, _ = term => {} }
}
