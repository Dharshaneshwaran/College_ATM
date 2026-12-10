//! Read-only check of one account: does the stored hash match a given password, when was the
//! account created, is there a live reset code, how many sessions. Changes nothing.
//!   $env:CHECK_PASSWORD="..."; cargo run --release -p attendance-api --example account_check -- <email>
use attendance_api::auth::verify_password;
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let email = std::env::args()
        .nth(1)
        .ok_or("usage: account_check <email>")?;
    let password = std::env::var("CHECK_PASSWORD").map_err(|_| "set CHECK_PASSWORD")?;
    let pool = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let row: Option<(i64, String, String, chrono::DateTime<chrono::Utc>)> = sqlx::query_as(
        "SELECT id, email, password_hash, created_at FROM users WHERE lower(email) = lower($1)",
    )
    .bind(email.trim())
    .fetch_optional(&pool)
    .await?;
    let Some((id, stored_email, hash, created)) = row else {
        println!("no account for {email}");
        return Ok(());
    };
    let (sessions, otps): (i64, i64) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM sessions WHERE user_id = $1), (SELECT count(*) FROM password_reset_otps WHERE user_id = $1)",
    )
    .bind(id)
    .fetch_one(&pool)
    .await?;
    println!("id {id}, email {stored_email:?}, created {created}");
    println!(
        "password matches the given one: {}",
        verify_password(&password, &hash)
    );
    println!("sessions: {sessions}, live reset codes: {otps}");
    Ok(())
}
