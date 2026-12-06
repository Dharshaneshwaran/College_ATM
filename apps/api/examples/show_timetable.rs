//! Prints the stored timetable as a grid, to compare against the source image.
//! Run from the repo root: `cargo run -p attendance-api --example show_timetable`
use sqlx::PgPool;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let pool = PgPool::connect(&std::env::var("DATABASE_URL")?).await?;
    let periods: Vec<(i16, String)> = sqlx::query_as(
        "SELECT period_no, to_char(start_time,'HH24:MI') || '-' || to_char(end_time,'HH24:MI')
         FROM class_periods WHERE class_id = 1 ORDER BY period_no",
    )
    .fetch_all(&pool)
    .await?;
    for (p, t) in &periods {
        println!("period {p}: {t}");
    }
    let days = ["MON", "TUES", "WED", "THUR", "FRI", "SAT"];
    for (i, d) in days.iter().enumerate() {
        let row: Vec<(String,)> = sqlx::query_as(
            "SELECT subject FROM timetable_slots WHERE class_id = 1 AND day_of_week = $1 ORDER BY period_no",
        )
        .bind(i as i16 + 1)
        .fetch_all(&pool)
        .await?;
        let cells: Vec<String> = row.into_iter().map(|r| r.0).collect();
        println!("{d:<5} | {}", cells.join(" | "));
    }
    Ok(())
}
