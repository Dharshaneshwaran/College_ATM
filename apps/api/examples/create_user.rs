//! Creates one user account. There is no sign-up screen and no admin role, so this is
//! the only way to create accounts until account creation is decided.
//!
//! Run from the repo root:
//!   pnpm user:create -- <role> <email> "<full name>" [class_id]
//! role is student, mentor or hod. class_id is required for students.
//! The password is read from the USER_PASSWORD environment variable so it is not
//! saved in shell history as a command argument.
use attendance_api::auth::{Role, hash_password};
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let args: Vec<String> = std::env::args().skip(1).collect();
    let usage = "usage: create_user <student|mentor|hod> <email> <full name> [class_id]  (password in USER_PASSWORD)";
    if args.len() < 3 {
        return Err(usage.into());
    }
    let role = Role::parse(&args[0]).ok_or(usage)?;
    let email = args[1].trim().to_string();
    if !email.contains('@') {
        return Err("email must contain @".into());
    }
    let full_name = args[2].trim().to_string();
    let class_id: Option<i64> = args.get(3).map(|s| s.parse()).transpose()?;
    if role == Role::Student && class_id.is_none() {
        return Err("students need a class_id (see GET /classes)".into());
    }
    let password = std::env::var("USER_PASSWORD").map_err(|_| "set USER_PASSWORD")?;
    if password.len() < 8 {
        return Err("password must be at least 8 characters".into());
    }

    let url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is not set")?;
    let pool = PgPool::connect(&url).await?;
    let hash = hash_password(&password).map_err(|e| format!("{e:?}"))?;

    let mut tx = pool.begin().await?;
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO users (email, password_hash, role, full_name) VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(&email)
    .bind(&hash)
    .bind(role.as_str())
    .bind(&full_name)
    .fetch_one(&mut *tx)
    .await?;
    if let Some(class_id) = class_id.filter(|_| role == Role::Student) {
        sqlx::query("INSERT INTO class_students (student_id, class_id) VALUES ($1, $2)")
            .bind(id)
            .bind(class_id)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    println!("created {} user id {id} ({email})", role.as_str());
    Ok(())
}
