//! Connection check from the Neon Rust guide: connects with DATABASE_URL and prints the
//! Postgres version. Run from the repo root: `cargo run -p attendance-api --example db_check`
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    if cfg!(debug_assertions) {
        // Load .env.local, or .env if it does not exist. Run from the repo root.
        let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    }
    let url = std::env::var("DATABASE_URL")
        .map_err(|_| "DATABASE_URL is not set. Put it in .env.local (see .env.example).")?;
    let pool = PgPool::connect(&url).await?;

    let version: String = sqlx::query_scalar("SELECT version()")
        .fetch_one(&pool)
        .await?;
    println!("{version}");
    Ok(())
}
