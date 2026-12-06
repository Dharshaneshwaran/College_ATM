#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load .env.local, or .env, in debug builds only (same approach as the Neon guide).
    if cfg!(debug_assertions) {
        let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    }

    let addr = "127.0.0.1:3000";
    let listener = tokio::net::TcpListener::bind(addr).await?;
    println!("attendance-api listening on http://{addr}");
    axum::serve(listener, attendance_api::app()).await?;
    Ok(())
}
