//! OD (On-Duty) workflow from the Figma file: Student -> Mentor -> HOD.
//! Owner decisions: proof is a Google Drive link pasted by the student (2026-12-06); OD counts as Present.
//! Chosen without an owner answer (easy to change, listed in docs/open-questions.md):
//! - O-7: HOD approval marks the periods OD even if they were already marked Absent.
//! - O-8: a rejection ends the request; the student can submit a new one.
//! - Any mentor can review any request (there is no mentor-mentee mapping yet).
use axum::{
    Json,
    extract::{Path, Query, State},
};
use chrono::{DateTime, Datelike, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;

use crate::{
    AppState,
    auth::{AuthUser, Role},
    error::AppError,
};

/// Longest OD allowed in one request, in days. Not specified by the owner.
pub const MAX_DAYS: i64 = 30;

fn bad(m: impl Into<String>) -> AppError {
    AppError::BadRequest(m.into())
}

macro_rules! od_select {
    ($tail:literal) => {
        concat!(
            "SELECT r.id, r.student_id, u.full_name AS student_name, u.email AS student_email, ",
            "r.event_title, r.event_type, r.venue, r.from_date, r.to_date, r.period_from, r.period_to, ",
            "r.reason, r.proof_url, r.status, r.created_at ",
            "FROM od_requests r JOIN users u ON u.id = r.student_id ",
            $tail
        )
    };
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Approval {
    level: String,
    approver_name: String,
    decision: String,
    remarks: Option<String>,
    decided_at: DateTime<Utc>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct OdView {
    id: i64,
    #[sqlx(skip)]
    request_code: String,
    student_id: i64,
    student_name: String,
    student_email: String,
    event_title: String,
    event_type: String,
    venue: String,
    from_date: NaiveDate,
    to_date: NaiveDate,
    period_from: i16,
    period_to: i16,
    reason: String,
    proof_url: String,
    status: String,
    created_at: DateTime<Utc>,
    #[sqlx(skip)]
    approvals: Vec<Approval>,
}

impl OdView {
    /// Request ID in the Figma format, e.g. OD-2026-0187.
    fn finish(mut self) -> Self {
        self.request_code = format!("OD-{}-{:04}", self.created_at.year(), self.id);
        self
    }
}

async fn load(pool: &PgPool, id: i64) -> Result<Option<OdView>, AppError> {
    let Some(od) = sqlx::query_as::<_, OdView>(od_select!("WHERE r.id = $1"))
        .bind(id)
        .fetch_optional(pool)
        .await?
    else {
        return Ok(None);
    };
    let mut od = od.finish();
    od.approvals = sqlx::query_as::<_, Approval>(
        "SELECT a.level, u.full_name AS approver_name, a.decision, a.remarks, a.decided_at
         FROM od_approvals a JOIN users u ON u.id = a.approver_id
         WHERE a.request_id = $1 ORDER BY a.decided_at",
    )
    .bind(id)
    .fetch_all(pool)
    .await?;
    Ok(Some(od))
}

/// Accepts only https links on drive.google.com or docs.google.com.
pub fn is_drive_link(url: &str) -> bool {
    let Some(rest) = url.trim().strip_prefix("https://") else {
        return false;
    };
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    host == "drive.google.com" || host == "docs.google.com"
}

#[derive(Deserialize)]
pub struct NewOd {
    pub event_title: String,
    /// No longer on the form (owner, 2026-12-06); kept for older requests.
    #[serde(default)]
    pub event_type: String,
    pub venue: String,
    pub from_date: NaiveDate,
    pub to_date: NaiveDate,
    pub period_from: i16,
    pub period_to: i16,
    pub reason: String,
    pub proof_url: String,
}

pub fn validate_new(r: &NewOd) -> Result<(), AppError> {
    for (name, value, max) in [
        ("subject", &r.event_title, 200),
        ("venue", &r.venue, 200),
        ("reason", &r.reason, 2000),
    ] {
        let n = value.trim().chars().count();
        if n == 0 {
            return Err(bad(format!("{name} is required")));
        }
        if n > max {
            return Err(bad(format!("{name} is too long (max {max} characters)")));
        }
    }
    if r.event_type.trim().chars().count() > 100 {
        return Err(bad("event type is too long (max 100 characters)"));
    }
    if r.to_date < r.from_date {
        return Err(bad("the to date is before the from date"));
    }
    if (r.to_date - r.from_date).num_days() >= MAX_DAYS {
        return Err(bad(format!(
            "one request can cover at most {MAX_DAYS} days"
        )));
    }
    if r.period_from < 1 || r.period_to < r.period_from {
        return Err(bad("invalid period range"));
    }
    if !is_drive_link(&r.proof_url) {
        return Err(bad(
            "proof must be a Google Drive link (https://drive.google.com/...)",
        ));
    }
    Ok(())
}

pub async fn create(
    user: AuthUser,
    State(state): State<AppState>,
    Json(r): Json<NewOd>,
) -> Result<Json<OdView>, AppError> {
    if user.role != Role::Student {
        return Err(AppError::Forbidden);
    }
    validate_new(&r)?;
    let class: Option<(i64, Option<i16>)> = sqlx::query_as(
        "SELECT cs.class_id, (SELECT max(period_no) FROM class_periods p WHERE p.class_id = cs.class_id)
         FROM class_students cs WHERE cs.student_id = $1",
    )
    .bind(user.id)
    .fetch_optional(&state.pool)
    .await?;
    let (_, max_period) = class.ok_or_else(|| bad("you are not placed in a class yet"))?;
    let max_period = max_period.unwrap_or(0);
    if r.period_to > max_period {
        return Err(bad(format!("your class has only {max_period} periods")));
    }
    let (id,): (i64,) = sqlx::query_as(
        "INSERT INTO od_requests (student_id, event_title, event_type, venue, from_date, to_date,
                                  period_from, period_to, reason, proof_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id",
    )
    .bind(user.id)
    .bind(r.event_title.trim())
    .bind(r.event_type.trim())
    .bind(r.venue.trim())
    .bind(r.from_date)
    .bind(r.to_date)
    .bind(r.period_from)
    .bind(r.period_to)
    .bind(r.reason.trim())
    .bind(r.proof_url.trim())
    .fetch_one(&state.pool)
    .await?;
    let od = load(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::Internal("od vanished".into()))?;
    Ok(Json(od))
}

#[derive(Deserialize)]
pub struct ListQuery {
    pub status: Option<String>,
}

/// Students see their own requests; Mentor and HOD see all.
pub async fn list(
    user: AuthUser,
    State(state): State<AppState>,
    Query(q): Query<ListQuery>,
) -> Result<Json<Vec<OdView>>, AppError> {
    let student = (user.role == Role::Student).then_some(user.id);
    let rows = sqlx::query_as::<_, OdView>(od_select!(
        "WHERE ($1::bigint IS NULL OR r.student_id = $1) AND ($2::text IS NULL OR r.status = $2) ORDER BY r.id DESC"
    ))
    .bind(student)
    .bind(q.status)
    .fetch_all(&state.pool)
    .await?;
    let mut rows: Vec<OdView> = rows.into_iter().map(OdView::finish).collect();
    // Attach approvals in one query (dashboards count mentor / HOD decisions).
    let ids: Vec<i64> = rows.iter().map(|r| r.id).collect();
    let approvals: Vec<(i64, String, String, String, Option<String>, DateTime<Utc>)> =
        sqlx::query_as(
            "SELECT a.request_id, a.level, u.full_name, a.decision, a.remarks, a.decided_at
         FROM od_approvals a JOIN users u ON u.id = a.approver_id
         WHERE a.request_id = ANY($1) ORDER BY a.decided_at",
        )
        .bind(&ids)
        .fetch_all(&state.pool)
        .await?;
    for (request_id, level, approver_name, decision, remarks, decided_at) in approvals {
        if let Some(r) = rows.iter_mut().find(|r| r.id == request_id) {
            r.approvals.push(Approval {
                level,
                approver_name,
                decision,
                remarks,
                decided_at,
            });
        }
    }
    Ok(Json(rows))
}

pub async fn get(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<OdView>, AppError> {
    let od = load(&state.pool, id)
        .await?
        .filter(|od| user.role != Role::Student || od.student_id == user.id)
        .ok_or_else(|| AppError::NotFound("OD request not found".into()))?;
    Ok(Json(od))
}

pub async fn cancel(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<OdView>, AppError> {
    if user.role != Role::Student {
        return Err(AppError::Forbidden);
    }
    let done = sqlx::query(
        "UPDATE od_requests SET status = 'cancelled'
         WHERE id = $1 AND student_id = $2 AND status IN ('submitted', 'mentor_approved')",
    )
    .bind(id)
    .bind(user.id)
    .execute(&state.pool)
    .await?
    .rows_affected();
    if done == 0 {
        return Err(bad("this request cannot be cancelled"));
    }
    let od = load(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::Internal("od vanished".into()))?;
    Ok(Json(od))
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Decision {
    Approve,
    Reject,
}

/// The fixed route: a mentor decides submitted requests, the HOD decides mentor-approved ones.
pub fn next_status(role: Role, current: &str, d: Decision) -> Result<&'static str, AppError> {
    match (role, current, d) {
        (Role::Mentor, "submitted", Decision::Approve) => Ok("mentor_approved"),
        (Role::Mentor, "submitted", Decision::Reject) => Ok("rejected"),
        (Role::Hod, "mentor_approved", Decision::Approve) => Ok("approved"),
        (Role::Hod, "mentor_approved", Decision::Reject) => Ok("rejected"),
        (Role::Student, _, _) => Err(AppError::Forbidden),
        (Role::Mentor, _, _) => Err(bad(
            "a mentor can only decide requests waiting for the mentor",
        )),
        (Role::Hod, _, _) => Err(bad(
            "the HOD can only decide requests the mentor has approved",
        )),
    }
}

/// On HOD approval: every timetable period of the student's class inside the request's
/// dates and period range becomes OD (overwrites an existing mark, see O-7).
const MARK_OD_SQL: &str = "
    INSERT INTO attendance_records (student_id, class_id, date, period_no, status, marked_by)
    SELECT r.student_id, cs.class_id, g.d::date, t.period_no, 'od', $2
    FROM od_requests r
    JOIN class_students cs ON cs.student_id = r.student_id
    JOIN classes c ON c.id = cs.class_id
    CROSS JOIN generate_series(r.from_date::timestamp, r.to_date::timestamp, interval '1 day') AS g (d)
    JOIN timetable_slots t ON t.class_id = cs.class_id
         AND t.day_of_week = extract(isodow FROM g.d)::smallint
         AND t.period_no BETWEEN r.period_from AND r.period_to
    WHERE r.id = $1 AND c.effective_from <= g.d::date
    ON CONFLICT (student_id, date, period_no) DO UPDATE
    SET status = 'od', class_id = EXCLUDED.class_id, marked_by = EXCLUDED.marked_by, marked_at = now()";

#[derive(Deserialize)]
pub struct DecisionRequest {
    pub decision: Decision,
    pub remarks: Option<String>,
}

#[derive(Serialize)]
pub struct DecisionResponse {
    request: OdView,
    periods_marked_od: u64,
    /// True when the approval email reached Brevo (only sent on the HOD's final approval).
    mail_sent: bool,
}

pub async fn decide(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(req): Json<DecisionRequest>,
) -> Result<Json<DecisionResponse>, AppError> {
    let remarks = req
        .remarks
        .map(|r| r.trim().to_string())
        .filter(|r| !r.is_empty());
    if remarks.as_ref().is_some_and(|r| r.chars().count() > 1000) {
        return Err(bad("remarks are too long (max 1000 characters)"));
    }
    let mut tx = state.pool.begin().await?;
    let current: Option<(String,)> =
        sqlx::query_as("SELECT status FROM od_requests WHERE id = $1 FOR UPDATE")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?;
    let (current,) = current.ok_or_else(|| AppError::NotFound("OD request not found".into()))?;
    let next = next_status(user.role, &current, req.decision)?;

    sqlx::query("UPDATE od_requests SET status = $1 WHERE id = $2")
        .bind(next)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO od_approvals (request_id, approver_id, level, decision, remarks) VALUES ($1, $2, $3, $4, $5)",
    )
    .bind(id)
    .bind(user.id)
    .bind(user.role.as_str())
    .bind(match req.decision {
        Decision::Approve => "approved",
        Decision::Reject => "rejected",
    })
    .bind(remarks)
    .execute(&mut *tx)
    .await?;
    let mut marked = 0;
    if next == "approved" {
        marked = sqlx::query(MARK_OD_SQL)
            .bind(id)
            .bind(user.id)
            .execute(&mut *tx)
            .await?
            .rows_affected();
    }
    tx.commit().await?;

    let request = load(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::Internal("od vanished".into()))?;
    // Owner, 2026-12-06: once approved, send a mail. Sent to the student after the HOD's final
    // approval. A failed email is logged and reported, but does not undo the approval.
    let mail_sent = if next == "approved" {
        send_approval_mail(&state, &request, marked).await
    } else {
        false
    };
    Ok(Json(DecisionResponse {
        request,
        periods_marked_od: marked,
        mail_sent,
    }))
}

/// "2026-09-24" -> "24 Sep 2026"
fn long_date(d: NaiveDate) -> String {
    d.format("%-d %b %Y").to_string()
}

async fn send_approval_mail(state: &AppState, r: &OdView, marked: u64) -> bool {
    let Some(mailer) = state.mailer.as_ref() else {
        eprintln!("approval mail not sent: BREVO_* not configured");
        return false;
    };
    let dates = if r.from_date == r.to_date {
        long_date(r.from_date)
    } else {
        format!("{} to {}", long_date(r.from_date), long_date(r.to_date))
    };
    let by = |level: &str| {
        r.approvals
            .iter()
            .find(|a| a.level == level && a.decision == "approved")
    };
    let mail = crate::templates::od_approved(
        &crate::templates::Brand::from_env(),
        &crate::templates::OdApproved {
            request_id: r.id,
            student_name: &r.student_name,
            request_code: &r.request_code,
            subject: &r.event_title,
            venue: &r.venue,
            dates,
            periods: format!("Period {} to {} (each day)", r.period_from, r.period_to),
            mentor: by("mentor").map(|a| a.approver_name.as_str()),
            hod: by("hod").map(|a| a.approver_name.as_str()),
            hod_remarks: by("hod").and_then(|a| a.remarks.as_deref()),
            periods_marked: marked,
        },
    );
    match mailer
        .send(&r.student_email, &mail.subject, &mail.html, &mail.text)
        .await
    {
        Ok(_) => true,
        Err(err) => {
            eprintln!("approval mail to student {} failed: {err}", r.student_id);
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn drive_links_only() {
        assert!(is_drive_link("https://drive.google.com/file/d/abc/view"));
        assert!(is_drive_link("https://docs.google.com/document/d/abc"));
        assert!(!is_drive_link("http://drive.google.com/file/d/abc"));
        assert!(!is_drive_link("https://drive.google.com.evil.com/x"));
        assert!(!is_drive_link("https://example.com/drive.google.com"));
    }

    #[test]
    fn route_is_student_mentor_hod() {
        assert_eq!(
            next_status(Role::Mentor, "submitted", Decision::Approve).unwrap(),
            "mentor_approved"
        );
        assert_eq!(
            next_status(Role::Hod, "mentor_approved", Decision::Approve).unwrap(),
            "approved"
        );
        assert_eq!(
            next_status(Role::Mentor, "submitted", Decision::Reject).unwrap(),
            "rejected"
        );
        assert!(next_status(Role::Hod, "submitted", Decision::Approve).is_err());
        assert!(next_status(Role::Mentor, "mentor_approved", Decision::Approve).is_err());
        assert!(next_status(Role::Student, "submitted", Decision::Approve).is_err());
        assert!(next_status(Role::Hod, "approved", Decision::Reject).is_err());
    }

    fn sample() -> NewOd {
        NewOd {
            event_title: "Symposium".into(),
            event_type: "Paper presentation".into(),
            venue: "PSG Tech".into(),
            from_date: NaiveDate::from_ymd_opt(2026, 9, 21).unwrap(),
            to_date: NaiveDate::from_ymd_opt(2026, 9, 21).unwrap(),
            period_from: 1,
            period_to: 7,
            reason: "Presenting a paper".into(),
            proof_url: "https://drive.google.com/file/d/x/view".into(),
        }
    }

    #[test]
    fn validates_new_request() {
        assert!(validate_new(&sample()).is_ok());
        assert!(
            validate_new(&NewOd {
                venue: "  ".into(),
                ..sample()
            })
            .is_err()
        );
        assert!(
            validate_new(&NewOd {
                to_date: NaiveDate::from_ymd_opt(2026, 9, 20).unwrap(),
                ..sample()
            })
            .is_err()
        );
        assert!(
            validate_new(&NewOd {
                to_date: NaiveDate::from_ymd_opt(2026, 11, 1).unwrap(),
                ..sample()
            })
            .is_err()
        );
        assert!(
            validate_new(&NewOd {
                period_from: 5,
                period_to: 3,
                ..sample()
            })
            .is_err()
        );
        assert!(
            validate_new(&NewOd {
                proof_url: "https://example.com/p.pdf".into(),
                ..sample()
            })
            .is_err()
        );
    }
}
