//! Timetable and per-period attendance.
//! Decided: daily + per-period, fixed timetable, Mentor and HOD mark all students.
//! Not built yet on purpose: percentage (O-3, owner will decide) and Late/Half-day (O-4).
use std::collections::HashSet;

use axum::{
    Json,
    extract::{Path, Query, State},
};
use chrono::{Datelike, NaiveDate, NaiveTime};
use serde::{Deserialize, Serialize};

use crate::{AppState, auth::AuthUser, error::AppError};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Present,
    Absent,
    Od,
}

impl Status {
    pub fn as_str(self) -> &'static str {
        match self {
            Status::Present => "present",
            Status::Absent => "absent",
            Status::Od => "od",
        }
    }
}

fn require_marker(user: &AuthUser) -> Result<(), AppError> {
    if user.role.can_mark_attendance() {
        Ok(())
    } else {
        Err(AppError::Forbidden)
    }
}

#[derive(Serialize, sqlx::FromRow)]
pub struct ClassInfo {
    id: i64,
    department: String,
    branch_section: String,
    year_of_study: i16,
    semester: i16,
    batch: String,
    academic_year: String,
    hall: Option<String>,
    effective_from: NaiveDate,
}

pub async fn list_classes(
    _user: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<Vec<ClassInfo>>, AppError> {
    let rows = sqlx::query_as::<_, ClassInfo>(
        "SELECT id, department, branch_section, year_of_study, semester, batch, academic_year,
                hall, effective_from
         FROM classes ORDER BY id",
    )
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Period {
    period_no: i16,
    start_time: NaiveTime,
    end_time: NaiveTime,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Slot {
    day_of_week: i16,
    period_no: i16,
    subject: String,
}

#[derive(Serialize)]
pub struct Timetable {
    class_id: i64,
    periods: Vec<Period>,
    slots: Vec<Slot>,
}

pub async fn timetable(
    _user: AuthUser,
    State(state): State<AppState>,
    Path(class_id): Path<i64>,
) -> Result<Json<Timetable>, AppError> {
    let periods = sqlx::query_as::<_, Period>(
        "SELECT period_no, start_time, end_time FROM class_periods WHERE class_id = $1 ORDER BY period_no",
    )
    .bind(class_id)
    .fetch_all(&state.pool)
    .await?;
    if periods.is_empty() {
        return Err(AppError::NotFound("class not found".to_string()));
    }
    let slots = sqlx::query_as::<_, Slot>(
        "SELECT day_of_week, period_no, subject FROM timetable_slots
         WHERE class_id = $1 ORDER BY day_of_week, period_no",
    )
    .bind(class_id)
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(Timetable {
        class_id,
        periods,
        slots,
    }))
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Course {
    category: String,
    course_code: Option<String>,
    course_name: String,
    hours_per_week: i16,
    staff_in_charge: String,
    supporting_staff: Option<String>,
}

/// The course list printed under the timetable, in the printed order.
pub async fn courses(
    _user: AuthUser,
    State(state): State<AppState>,
    Path(class_id): Path<i64>,
) -> Result<Json<Vec<Course>>, AppError> {
    let rows = sqlx::query_as::<_, Course>(
        "SELECT category, course_code, course_name, hours_per_week, staff_in_charge, supporting_staff
         FROM courses WHERE class_id = $1 ORDER BY sort_order",
    )
    .bind(class_id)
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, sqlx::FromRow)]
pub struct MyRecord {
    date: NaiveDate,
    period_no: i16,
    status: String,
    subject: Option<String>,
}

async fn records_for(pool: &sqlx::PgPool, student_id: i64) -> Result<Vec<MyRecord>, AppError> {
    Ok(sqlx::query_as::<_, MyRecord>(
        "SELECT a.date, a.period_no, a.status, t.subject
         FROM attendance_records a
         LEFT JOIN timetable_slots t ON t.class_id = a.class_id AND t.period_no = a.period_no
              AND t.day_of_week = extract(isodow FROM a.date)::smallint
         WHERE a.student_id = $1 ORDER BY a.date DESC, a.period_no LIMIT 1000",
    )
    .bind(student_id)
    .fetch_all(pool)
    .await?)
}

/// The signed-in user's own attendance marks, newest first (student screens).
pub async fn my_attendance(
    user: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<Vec<MyRecord>>, AppError> {
    Ok(Json(records_for(&state.pool, user.id).await?))
}

/// One student's attendance marks (Mentor / HOD), for the OD review screen.
pub async fn student_attendance(
    user: AuthUser,
    State(state): State<AppState>,
    Path(student_id): Path<i64>,
) -> Result<Json<Vec<MyRecord>>, AppError> {
    require_marker(&user)?;
    Ok(Json(records_for(&state.pool, student_id).await?))
}
#[derive(Serialize, sqlx::FromRow)]
pub struct StaffInfo {
    id: i64,
    full_name: String,
    email: String,
    role: String,
}

/// Mentors and HODs, for the dashboards and the student's "My mentor & HOD" section (any signed-in user).
pub async fn staff(
    _user: AuthUser,
    State(state): State<AppState>,
) -> Result<Json<Vec<StaffInfo>>, AppError> {
    let rows = sqlx::query_as::<_, StaffInfo>(
        "SELECT id, full_name, email, role FROM users WHERE role IN ('mentor', 'hod') ORDER BY role, full_name",
    )
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, sqlx::FromRow)]
pub struct StudentInfo {
    id: i64,
    full_name: String,
    email: String,
}

pub async fn class_students(
    user: AuthUser,
    State(state): State<AppState>,
    Path(class_id): Path<i64>,
) -> Result<Json<Vec<StudentInfo>>, AppError> {
    require_marker(&user)?;
    let rows = sqlx::query_as::<_, StudentInfo>(
        "SELECT u.id, u.full_name, u.email FROM class_students cs JOIN users u ON u.id = cs.student_id
         WHERE cs.class_id = $1 ORDER BY u.full_name",
    )
    .bind(class_id)
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(rows))
}

#[derive(Deserialize)]
pub struct MarkEntry {
    pub student_id: i64,
    pub status: Status,
}

#[derive(Deserialize)]
pub struct MarkRequest {
    pub class_id: i64,
    pub date: NaiveDate,
    pub period_no: i16,
    pub records: Vec<MarkEntry>,
}

#[derive(Serialize)]
pub struct MarkResponse {
    saved: usize,
}

/// Checks the parts of a mark request that need no database.
pub fn validate_entries(entries: &[MarkEntry]) -> Result<(), AppError> {
    if entries.is_empty() {
        return Err(AppError::BadRequest("records is empty".to_string()));
    }
    let mut seen = HashSet::new();
    for e in entries {
        if !seen.insert(e.student_id) {
            return Err(AppError::BadRequest(format!(
                "student {} appears more than once",
                e.student_id
            )));
        }
    }
    Ok(())
}

/// ISO weekday used in `timetable_slots.day_of_week` (1 = Monday ... 7 = Sunday).
pub fn iso_day(date: NaiveDate) -> i16 {
    date.weekday().number_from_monday() as i16
}

/// Marks (or re-marks, as a correction) one period for a list of students.
/// The whole request is saved in one transaction, or nothing is saved.
pub async fn mark(
    user: AuthUser,
    State(state): State<AppState>,
    Json(req): Json<MarkRequest>,
) -> Result<Json<MarkResponse>, AppError> {
    require_marker(&user)?;
    validate_entries(&req.records)?;

    // The period must be on the fixed timetable for that weekday, on or after the w.e.f. date.
    let scheduled: Option<(i32,)> = sqlx::query_as(
        "SELECT 1 FROM timetable_slots t JOIN classes c ON c.id = t.class_id
         WHERE t.class_id = $1 AND t.day_of_week = $2 AND t.period_no = $3 AND c.effective_from <= $4",
    )
    .bind(req.class_id)
    .bind(iso_day(req.date))
    .bind(req.period_no)
    .bind(req.date)
    .fetch_optional(&state.pool)
    .await?;
    if scheduled.is_none() {
        return Err(AppError::BadRequest(format!(
            "period {} is not on the timetable of class {} for {}",
            req.period_no, req.class_id, req.date
        )));
    }

    let student_ids: Vec<i64> = req.records.iter().map(|e| e.student_id).collect();
    let statuses: Vec<String> = req
        .records
        .iter()
        .map(|e| e.status.as_str().to_string())
        .collect();

    let mut tx = state.pool.begin().await?;
    let (in_class,): (i64,) = sqlx::query_as(
        "SELECT count(*) FROM class_students WHERE class_id = $1 AND student_id = ANY($2)",
    )
    .bind(req.class_id)
    .bind(&student_ids)
    .fetch_one(&mut *tx)
    .await?;
    if in_class as usize != student_ids.len() {
        return Err(AppError::BadRequest(
            "one or more students are not in this class".to_string(),
        ));
    }

    let result = sqlx::query(
        "INSERT INTO attendance_records (student_id, class_id, date, period_no, status, marked_by)
         SELECT s.student_id, $1, $2, $3, s.status, $4
         FROM UNNEST($5::bigint[], $6::text[]) AS s (student_id, status)
         ON CONFLICT (student_id, date, period_no) DO UPDATE
         SET status = EXCLUDED.status, class_id = EXCLUDED.class_id,
             marked_by = EXCLUDED.marked_by, marked_at = now()",
    )
    .bind(req.class_id)
    .bind(req.date)
    .bind(req.period_no)
    .bind(user.id)
    .bind(&student_ids)
    .bind(&statuses)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;

    Ok(Json(MarkResponse {
        saved: result.rows_affected() as usize,
    }))
}

#[derive(Deserialize)]
pub struct DayQuery {
    pub class_id: i64,
    pub date: NaiveDate,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct RecordView {
    student_id: i64,
    period_no: i16,
    status: String,
    marked_by: i64,
    marked_at: chrono::DateTime<chrono::Utc>,
}

/// Attendance of one class on one date (Mentor / HOD).
pub async fn day_records(
    user: AuthUser,
    State(state): State<AppState>,
    Query(q): Query<DayQuery>,
) -> Result<Json<Vec<RecordView>>, AppError> {
    require_marker(&user)?;
    let rows = sqlx::query_as::<_, RecordView>(
        "SELECT student_id, period_no, status, marked_by, marked_at FROM attendance_records
         WHERE class_id = $1 AND date = $2 ORDER BY period_no, student_id",
    )
    .bind(q.class_id)
    .bind(q.date)
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(rows))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn iso_day_matches_timetable_numbering() {
        // 2026-09-21 (timetable w.e.f. date) is a Monday.
        assert_eq!(iso_day(NaiveDate::from_ymd_opt(2026, 9, 21).unwrap()), 1);
        assert_eq!(iso_day(NaiveDate::from_ymd_opt(2026, 9, 26).unwrap()), 6); // Saturday
        assert_eq!(iso_day(NaiveDate::from_ymd_opt(2026, 9, 27).unwrap()), 7); // Sunday
    }

    #[test]
    fn rejects_empty_and_duplicate_entries() {
        assert!(validate_entries(&[]).is_err());
        let dup = [
            MarkEntry {
                student_id: 1,
                status: Status::Present,
            },
            MarkEntry {
                student_id: 1,
                status: Status::Absent,
            },
        ];
        assert!(validate_entries(&dup).is_err());
        let ok = [
            MarkEntry {
                student_id: 1,
                status: Status::Present,
            },
            MarkEntry {
                student_id: 2,
                status: Status::Od,
            },
        ];
        assert!(validate_entries(&ok).is_ok());
    }

    #[test]
    fn status_json_names() {
        let s: Status = serde_json::from_str("\"od\"").unwrap();
        assert_eq!(s, Status::Od);
        assert!(serde_json::from_str::<Status>("\"late\"").is_err());
    }
}
