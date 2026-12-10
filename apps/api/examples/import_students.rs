//! Imports student accounts from a tab-separated file: `full name<TAB>email`, one per line.
//! Sends NO email. Existing emails are skipped (reported), so it is safe to run twice.
//! All rows are checked first; nothing is written if any row is invalid. One transaction.
//!   $env:USER_PASSWORD="..."
//!   cargo run --release -p attendance-api --example import_students -- <file.tsv> <class_id> <email domain>
use attendance_api::auth::hash_password;
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let args: Vec<String> = std::env::args().skip(1).collect();
    let [path, class_id, domain] = args.as_slice() else {
        return Err(
            "usage: import_students <file.tsv> <class_id> <email domain, e.g. college.edu>".into(),
        );
    };
    let class_id: i64 = class_id.parse()?;
    let suffix = format!("@{}", domain.trim().to_lowercase());
    let password = std::env::var("USER_PASSWORD").map_err(|_| "set USER_PASSWORD")?;
    if password.len() < 8 {
        return Err("password must be at least 8 characters".into());
    }

    // Validate every row before touching the database.
    let text = std::fs::read_to_string(path)?;
    let mut rows = Vec::new();
    let mut errors = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for (i, line) in text.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        let mut parts = line.split('\t');
        let name = parts.next().unwrap_or("").trim().to_string();
        let email = parts.next().unwrap_or("").trim().to_lowercase();
        if name.is_empty() || name.chars().count() > 200 {
            errors.push(format!("line {}: bad name", i + 1));
        }
        if !email.ends_with(&suffix)
            || email.len() <= suffix.len()
            || email.contains(char::is_whitespace)
        {
            errors.push(format!(
                "line {}: email {email:?} is not a {suffix} address",
                i + 1
            ));
        }
        if !seen.insert(email.clone()) {
            errors.push(format!("line {}: duplicate email {email}", i + 1));
        }
        rows.push((name, email));
    }
    if !errors.is_empty() {
        return Err(format!(
            "nothing imported, {} problem(s):\n{}",
            errors.len(),
            errors.join("\n")
        )
        .into());
    }

    let pool = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let (class_ok,): (bool,) =
        sqlx::query_as("SELECT EXISTS (SELECT 1 FROM classes WHERE id = $1)")
            .bind(class_id)
            .fetch_one(&pool)
            .await?;
    if !class_ok {
        return Err(format!("class {class_id} does not exist").into());
    }
    // Same password for everyone (owner's instruction), so hash once per account but
    // Argon2 salts each hash, so stored hashes still differ.
    let mut tx = pool.begin().await?;
    let (mut added, mut skipped) = (0, Vec::new());
    for (name, email) in &rows {
        let exists: Option<(i64,)> = sqlx::query_as("SELECT id FROM users WHERE lower(email) = $1")
            .bind(email)
            .fetch_optional(&mut *tx)
            .await?;
        if exists.is_some() {
            skipped.push(email.clone());
            continue;
        }
        let hash = hash_password(&password).map_err(|e| format!("{e:?}"))?;
        let (id,): (i64,) = sqlx::query_as("INSERT INTO users (email, password_hash, role, full_name) VALUES ($1, $2, 'student', $3) RETURNING id")
            .bind(email)
            .bind(&hash)
            .bind(name)
            .fetch_one(&mut *tx)
            .await?;
        sqlx::query("INSERT INTO class_students (student_id, class_id) VALUES ($1, $2)")
            .bind(id)
            .bind(class_id)
            .execute(&mut *tx)
            .await?;
        added += 1;
    }
    tx.commit().await?;
    println!(
        "rows in file: {}, added: {added}, already existed: {}",
        rows.len(),
        skipped.len()
    );
    for e in skipped {
        println!("  skipped {e}");
    }
    let (n,): (i64,) = sqlx::query_as("SELECT count(*) FROM class_students WHERE class_id = $1")
        .bind(class_id)
        .fetch_one(&pool)
        .await?;
    println!("students now in class {class_id}: {n}");
    Ok(())
}
