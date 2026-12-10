//! Prints the stored course list, to compare against the timetable image.
//! Run from the repo root: `cargo run -p attendance-api --example show_courses`
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let pool = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let rows: Vec<(String, Option<String>, String, i16, String, Option<String>)> = sqlx::query_as(
        "SELECT category, course_code, course_name, hours_per_week, staff_in_charge, supporting_staff
         FROM courses WHERE class_id = 1 ORDER BY sort_order",
    )
    .fetch_all(&pool)
    .await?;
    for (cat, code, name, hrs, staff, sup) in &rows {
        println!(
            "{cat:<6} | {:<8} | {name} | {hrs} | {staff} | {}",
            code.as_deref().unwrap_or("-"),
            sup.as_deref().unwrap_or("-")
        );
    }
    let total: i64 = rows.iter().map(|r| r.3 as i64).sum();
    let (slots,): (i64,) =
        sqlx::query_as("SELECT count(*) FROM timetable_slots WHERE class_id = 1")
            .fetch_one(&pool)
            .await?;
    println!("total hours {total}, timetable slots {slots}");
    Ok(())
}
