//! Sends the welcome (onboarding) email to ONE existing account. On purpose there is no "send to
//! all" option: each address must be given by hand.
//!   $env:WELCOME_PASSWORD="<the starting password>"
//!   cargo run --release -p attendance-api --example send_welcome -- <account email>
use attendance_api::{mail::Mailer, templates};
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [email] = args.as_slice() else {
        return Err("usage: send_welcome <account email>   (exactly one address)".into());
    };
    let password = std::env::var("WELCOME_PASSWORD").map_err(|_| "set WELCOME_PASSWORD")?;
    let pool = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let user: Option<(String, String, String)> =
        sqlx::query_as("SELECT email, full_name, role FROM users WHERE lower(email) = lower($1)")
            .bind(email.trim())
            .fetch_optional(&pool)
            .await?;
    let (to, name, role) = user.ok_or("no account with that email")?;
    let role = match role.as_str() {
        "hod" => "HOD",
        "mentor" => "Mentor",
        _ => "Student",
    };
    let mail = templates::welcome(&templates::Brand::from_env(), &name, &to, role, &password);
    let mailer = Mailer::from_env().ok_or("BREVO_API_KEY / BREVO_SENDER_EMAIL not set")?;
    let res = mailer
        .send(&to, &mail.subject, &mail.html, &mail.text)
        .await?;
    println!("sent to {to}: {res}");
    Ok(())
}
