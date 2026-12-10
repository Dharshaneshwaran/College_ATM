pub mod attendance;
pub mod auth;
pub mod error;
pub mod mail;
pub mod od;
pub mod reset;
pub mod security;
pub mod templates;

use axum::{
    Router,
    routing::{get, post},
};
use std::sync::Arc;

use sqlx::PgPool;

#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
    /// Brevo email sender. None when BREVO_* is not configured (forgot password then fails with 500).
    pub mailer: Option<Arc<mail::Mailer>>,
    /// Checked logins remembered for 60 s (see auth::SessionCache).
    pub sessions: auth::SessionCache,
    /// Brute-force counters (see security.rs).
    pub limits: security::RateLimiter,
}

/// Builds the HTTP router. Kept separate from `main` so tests can call it
/// without opening a network port.
pub fn app(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/forgot-password", post(reset::forgot_password))
        .route("/auth/reset-password", post(reset::reset_password))
        .route("/me", get(auth::me))
        .route("/me/attendance", get(attendance::my_attendance))
        .route("/staff", get(attendance::staff))
        .route(
            "/students/{id}/attendance",
            get(attendance::student_attendance),
        )
        .route("/classes", get(attendance::list_classes))
        .route("/classes/{id}/timetable", get(attendance::timetable))
        .route("/classes/{id}/students", get(attendance::class_students))
        .route("/classes/{id}/courses", get(attendance::courses))
        .route(
            "/attendance",
            post(attendance::mark).get(attendance::day_records),
        )
        .route("/od", get(od::list).post(od::create))
        .route("/od/{id}", get(od::get))
        .route("/od/{id}/cancel", post(od::cancel))
        .route("/od/{id}/decision", post(od::decide))
        .layer(axum::middleware::map_response(security::security_headers))
        .with_state(state)
}

async fn health() -> &'static str {
    "ok"
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
    };
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    /// A pool that never connects, for routes that must answer before touching the database.
    fn test_app() -> Router {
        let pool = PgPoolOptions::new()
            .connect_lazy("postgres://unused@localhost/unused")
            .unwrap();
        app(AppState {
            pool,
            mailer: None,
            sessions: Default::default(),
            limits: Default::default(),
        })
    }

    async fn status(method: &str, path: &str) -> StatusCode {
        test_app()
            .oneshot(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap()
            .status()
    }

    #[tokio::test]
    async fn health_returns_ok() {
        assert_eq!(status("GET", "/health").await, StatusCode::OK);
    }

    #[tokio::test]
    async fn unknown_route_returns_404() {
        assert_eq!(status("GET", "/nope").await, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn protected_routes_need_login() {
        for (m, p) in [
            ("GET", "/me"),
            ("GET", "/classes"),
            ("GET", "/classes/1/timetable"),
            ("GET", "/classes/1/courses"),
            ("GET", "/od"),
            ("GET", "/me/attendance"),
            ("GET", "/staff"),
            ("GET", "/students/1/attendance"),
            ("GET", "/od/1"),
            ("GET", "/attendance?class_id=1&date=2026-09-21"),
            ("POST", "/auth/logout"),
        ] {
            assert_eq!(status(m, p).await, StatusCode::UNAUTHORIZED, "{m} {p}");
        }
    }
}
