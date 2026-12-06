//! Identity: email + password login (decided), roles Student / Mentor / HOD (decided, no admin).
//! Sessions are random bearer tokens; only their SHA-256 is stored in the database.
use argon2::{
    Argon2,
    password_hash::{PasswordHasher, PasswordVerifier, phc::PasswordHash},
};
use axum::{
    Json,
    extract::{FromRequestParts, State},
    http::{HeaderMap, header::AUTHORIZATION, request::Parts},
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::{AppState, error::AppError};

/// How long a login lasts. Not specified by the owner; change here if needed.
pub const SESSION_DAYS: i32 = 7;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Role {
    Student,
    Mentor,
    Hod,
}

impl Role {
    pub fn parse(s: &str) -> Option<Role> {
        match s {
            "student" => Some(Role::Student),
            "mentor" => Some(Role::Mentor),
            "hod" => Some(Role::Hod),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Role::Student => "student",
            Role::Mentor => "mentor",
            Role::Hod => "hod",
        }
    }

    /// Decided: Mentor and HOD mark attendance, for all students. Students do not mark.
    pub fn can_mark_attendance(self) -> bool {
        matches!(self, Role::Mentor | Role::Hod)
    }
}

/// Hashes a password with Argon2id (default parameters). CPU-heavy: call from `spawn_blocking`.
pub fn hash_password(password: &str) -> Result<String, AppError> {
    Argon2::default()
        .hash_password(password.as_bytes())
        .map(|h| h.to_string())
        .map_err(|e| AppError::Internal(format!("hash_password: {e}")))
}

/// Checks a password against a stored PHC string. CPU-heavy: call from `spawn_blocking`.
pub fn verify_password(password: &str, stored_hash: &str) -> bool {
    match PasswordHash::new(stored_hash) {
        Ok(parsed) => Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok(),
        Err(_) => false,
    }
}

fn new_token() -> String {
    let mut bytes = [0u8; 32];
    rand::fill(&mut bytes[..]);
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn token_hash(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

fn bearer_token(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(AUTHORIZATION)?
        .to_str()
        .ok()?
        .strip_prefix("Bearer ")
        .map(str::trim)
        .filter(|t| !t.is_empty())
}

/// The logged-in user, taken from `Authorization: Bearer <token>`.
#[derive(Debug, Clone, Serialize)]
pub struct AuthUser {
    pub id: i64,
    pub email: String,
    pub role: Role,
    pub full_name: String,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, AppError> {
        let token = bearer_token(&parts.headers).ok_or(AppError::Unauthorized)?;
        let row: Option<(i64, String, String, String)> = sqlx::query_as(
            "SELECT u.id, u.email, u.role, u.full_name
             FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = $1 AND s.expires_at > now()",
        )
        .bind(token_hash(token))
        .fetch_optional(&state.pool)
        .await?;
        let (id, email, role, full_name) = row.ok_or(AppError::Unauthorized)?;
        let role = Role::parse(&role).ok_or_else(|| AppError::Internal(format!("bad role {role}")))?;
        Ok(AuthUser { id, email, role, full_name })
    }
}

#[derive(Deserialize)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Serialize)]
pub struct LoginResponse {
    pub token: String,
    pub user: AuthUser,
}

pub async fn login(
    State(state): State<AppState>,
    Json(req): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, AppError> {
    // Same message for unknown email and wrong password, so emails cannot be probed.
    let invalid = || AppError::BadRequest("invalid email or password".to_string());

    let row: Option<(i64, String, String, String, String)> = sqlx::query_as(
        "SELECT id, email, password_hash, role, full_name FROM users WHERE lower(email) = lower($1)",
    )
    .bind(req.email.trim())
    .fetch_optional(&state.pool)
    .await?;
    let (id, email, stored_hash, role, full_name) = row.ok_or_else(invalid)?;

    let password = req.password;
    let ok = tokio::task::spawn_blocking(move || verify_password(&password, &stored_hash))
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?;
    if !ok {
        return Err(invalid());
    }

    let token = new_token();
    sqlx::query(
        "INSERT INTO sessions (token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + make_interval(days => $3))",
    )
    .bind(token_hash(&token))
    .bind(id)
    .bind(SESSION_DAYS)
    .execute(&state.pool)
    .await?;

    let role = Role::parse(&role).ok_or_else(|| AppError::Internal(format!("bad role {role}")))?;
    Ok(Json(LoginResponse {
        token,
        user: AuthUser { id, email, role, full_name },
    }))
}

pub async fn logout(State(state): State<AppState>, headers: HeaderMap) -> Result<(), AppError> {
    let token = bearer_token(&headers).ok_or(AppError::Unauthorized)?;
    sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
        .bind(token_hash(token))
        .execute(&state.pool)
        .await?;
    Ok(())
}

pub async fn me(user: AuthUser) -> Json<AuthUser> {
    Json(user)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_mentor_and_hod_can_mark() {
        assert!(Role::Mentor.can_mark_attendance());
        assert!(Role::Hod.can_mark_attendance());
        assert!(!Role::Student.can_mark_attendance());
    }

    #[test]
    fn role_round_trips() {
        for r in [Role::Student, Role::Mentor, Role::Hod] {
            assert_eq!(Role::parse(r.as_str()), Some(r));
        }
        assert_eq!(Role::parse("admin"), None);
    }

    #[test]
    fn password_hash_verifies() {
        let h = hash_password("correct horse").unwrap();
        assert!(h.starts_with("$argon2id$"));
        assert!(verify_password("correct horse", &h));
        assert!(!verify_password("wrong", &h));
    }

    #[test]
    fn tokens_are_random_hex() {
        let (a, b) = (new_token(), new_token());
        assert_eq!(a.len(), 64);
        assert_ne!(a, b);
        assert_eq!(token_hash(&a).len(), 32);
    }
}
