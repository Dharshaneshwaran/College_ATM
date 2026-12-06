use attendance_api::{AppState, app};
use sqlx::postgres::PgPoolOptions;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load .env.local, or .env, in debug builds only (same approach as the Neon guide).
    if cfg!(debug_assertions) {
        let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    }
    let url = std::env::var("DATABASE_URL")
        .map_err(|_| "DATABASE_URL is not set. Put it in .env.local (see .env.example).")?;
    // Migrations are NOT run here: CLI vs startup is still open (O-12). Use `pnpm db:migrate`.
    let pool = PgPoolOptions::new().max_connections(5).connect(&url).await?;

    let addr = "127.0.0.1:3000";
    let listener = tokio::net::TcpListener::bind(addr).await?;
    println!("attendance-api listening on http://{addr}");
    axum::serve(listener, app(AppState { pool })).await?;
    Ok(())
}
