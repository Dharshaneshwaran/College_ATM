//! Lists or deletes demo accounts. Demo = emails ending in @test.invalid, plus any extra addresses in
//! DEMO_EMAILS (comma-separated, e.g. a maintainer's own test accounts).
//!   cargo run -p attendance-api --example demo_cleanup            (list only)
//!   cargo run -p attendance-api --example demo_cleanup -- --delete
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let pool = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let owner: Vec<String> = std::env::var("DEMO_EMAILS")
        .unwrap_or_default()
        .split(',')
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .collect();
    let users: Vec<(i64, String, String, bool)> = sqlx::query_as(
        "SELECT id, email, role, (email LIKE '%@test.invalid' OR lower(email) = ANY($1)) FROM users ORDER BY id",
    )
    .bind(&owner)
    .fetch_all(&pool)
    .await?;
    for (id, email, role, demo) in &users {
        println!(
            "{id:>3} {role:<8} {email:<40} {}",
            if *demo { "DEMO" } else { "keep" }
        );
    }
    if !std::env::args().any(|a| a == "--delete") {
        return Ok(());
    }
    let ids: Vec<i64> = users.iter().filter(|u| u.3).map(|u| u.0).collect();
    let mut tx = pool.begin().await?;
    // Approvals and marks made BY demo staff point at users without ON DELETE CASCADE.
    let a = sqlx::query("DELETE FROM od_approvals WHERE approver_id = ANY($1) OR request_id IN (SELECT id FROM od_requests WHERE student_id = ANY($1))")
        .bind(&ids).execute(&mut *tx).await?;
    let m = sqlx::query(
        "DELETE FROM attendance_records WHERE marked_by = ANY($1) OR student_id = ANY($1)",
    )
    .bind(&ids)
    .execute(&mut *tx)
    .await?;
    // Their own requests, sessions, reset codes and class places go with ON DELETE CASCADE.
    let u = sqlx::query("DELETE FROM users WHERE id = ANY($1)")
        .bind(&ids)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    let c: (i64, i64, i64, i64, i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM sessions), (SELECT count(*) FROM od_requests),
                (SELECT count(*) FROM od_approvals), (SELECT count(*) FROM attendance_records),
                (SELECT count(*) FROM timetable_slots), (SELECT count(*) FROM courses)",
    )
    .fetch_one(&pool)
    .await?;
    println!(
        "deleted: users={} approvals={} attendance={}",
        u.rows_affected(),
        a.rows_affected(),
        m.rows_affected()
    );
    println!(
        "now: users={} sessions={} od_requests={} od_approvals={} attendance={} timetable_slots={} courses={}",
        c.0, c.1, c.2, c.3, c.4, c.5, c.6
    );
    Ok(())
}
