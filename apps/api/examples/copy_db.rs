//! Copies accounts and app data from OLD_DATABASE_URL to DATABASE_URL (both already migrated).
//! Keeps ids and password hashes. Refuses to run if the target already has users. One transaction.
//! Sessions and reset codes are not copied (users sign in again).
//!   cargo run --release -p attendance-api --example copy_db
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let src = PgPool::connect(&std::env::var("OLD_DATABASE_URL")?).await?;
    let dst = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;

    let (dst_users,): (i64,) = sqlx::query_as("SELECT count(*) FROM users")
        .fetch_one(&dst)
        .await?;
    if dst_users > 0 {
        return Err(format!("target already has {dst_users} users; not copying").into());
    }
    // Class ids must match, since class_students points at them (both were seeded by migration 0004).
    let s_cls: Vec<(i64, String, String)> =
        sqlx::query_as("SELECT id, branch_section, academic_year FROM classes ORDER BY id")
            .fetch_all(&src)
            .await?;
    let d_cls: Vec<(i64, String, String)> =
        sqlx::query_as("SELECT id, branch_section, academic_year FROM classes ORDER BY id")
            .fetch_all(&dst)
            .await?;
    if s_cls != d_cls {
        return Err(format!("classes differ: source {s_cls:?} target {d_cls:?}").into());
    }

    let users: Vec<(
        i64,
        String,
        String,
        String,
        String,
        chrono::DateTime<chrono::Utc>,
    )> = sqlx::query_as(
        "SELECT id, email, password_hash, role, full_name, created_at FROM users ORDER BY id",
    )
    .fetch_all(&src)
    .await?;
    let places: Vec<(i64, i64)> = sqlx::query_as("SELECT student_id, class_id FROM class_students")
        .fetch_all(&src)
        .await?;
    let (ods, marks): (i64, i64) = sqlx::query_as(
        "SELECT (SELECT count(*) FROM od_requests), (SELECT count(*) FROM attendance_records)",
    )
    .fetch_one(&src)
    .await?;
    if ods > 0 || marks > 0 {
        return Err(format!("source has {ods} OD requests and {marks} attendance rows; this tool only copies accounts").into());
    }

    let mut tx = dst.begin().await?;
    for (id, email, hash, role, name, created) in &users {
        sqlx::query("INSERT INTO users (id, email, password_hash, role, full_name, created_at) OVERRIDING SYSTEM VALUE VALUES ($1, $2, $3, $4, $5, $6)")
            .bind(id).bind(email).bind(hash).bind(role).bind(name).bind(created)
            .execute(&mut *tx).await?;
    }
    for (student, class) in &places {
        sqlx::query("INSERT INTO class_students (student_id, class_id) VALUES ($1, $2)")
            .bind(student)
            .bind(class)
            .execute(&mut *tx)
            .await?;
    }
    // Next new account gets an id after the copied ones.
    sqlx::query("SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT COALESCE(max(id), 1) FROM users))").execute(&mut *tx).await?;
    tx.commit().await?;

    let count = |p: PgPool| async move {
        sqlx::query_as::<_, (i64, i64, i64, i64, i64, i64)>(
            "SELECT (SELECT count(*) FROM users), (SELECT count(*) FROM users WHERE role='student'), (SELECT count(*) FROM users WHERE role='mentor'),
                    (SELECT count(*) FROM users WHERE role='hod'), (SELECT count(*) FROM class_students), (SELECT count(*) FROM timetable_slots)",
        ).fetch_one(&p).await
    };
    println!(
        "source (users, students, mentors, hods, class places, timetable slots): {:?}",
        count(src.clone()).await?
    );
    println!(
        "target (users, students, mentors, hods, class places, timetable slots): {:?}",
        count(dst.clone()).await?
    );
    let (s_hash,): (String,) = sqlx::query_as("SELECT md5(string_agg(email || password_hash || role || full_name, ',' ORDER BY id)) FROM users").fetch_one(&src).await?;
    let (d_hash,): (String,) = sqlx::query_as("SELECT md5(string_agg(email || password_hash || role || full_name, ',' ORDER BY id)) FROM users").fetch_one(&dst).await?;
    println!("users identical: {}", s_hash == d_hash);
    Ok(())
}
