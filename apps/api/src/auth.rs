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
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use crate::{
    AppState,
    error::AppError,
    security::{ClientIp, LOGIN_PER_EMAIL, LOGIN_PER_IP, MAX_PASSWORD_LEN},
};

/// A real Argon2id hash of a random value, used for unknown emails so a failed login always
/// costs one Argon2 check (no timing difference between known and unknown emails).
static DUMMY_HASH: std::sync::LazyLock<String> = std::sync::LazyLock::new(|| {
    let mut b = [0u8; 16];
    rand::fill(&mut b[..]);
    hash_password(&format!("{b:?}")).unwrap_or_default()
});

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
        let hash = token_hash(token);
        if let Some(user) = state.sessions.get(&hash) {
            return Ok(user);
        }
        let row: Option<(i64, String, String, String)> = sqlx::query_as(
            "SELECT u.id, u.email, u.role, u.full_name
             FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = $1 AND s.expires_at > now()",
        )
        .bind(&hash)
        .fetch_optional(&state.pool)
        .await?;
        let (id, email, role, full_name) = row.ok_or(AppError::Unauthorized)?;
        let role =
            Role::parse(&role).ok_or_else(|| AppError::Internal(format!("bad role {role}")))?;
        let user = AuthUser {
            id,
            email,
            role,
            full_name,
        };
        state.sessions.put(hash, user.clone());
        Ok(user)
    }
}

/// How long a checked login is remembered in memory. Each request otherwise needs a database
/// round trip (about 650 ms to the current Neon region). Logout and password reset clear it at once.
pub const SESSION_CACHE_TTL: Duration = Duration::from_secs(60);

/// In-memory cache of checked sessions, keyed by token hash. Only valid for a single API process.
#[derive(Clone, Default)]
pub struct SessionCache(Arc<Mutex<HashMap<Vec<u8>, (AuthUser, Instant)>>>);

impl SessionCache {
    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<Vec<u8>, (AuthUser, Instant)>> {
        // A panic while holding the lock cannot leave the map half-written, so recover it.
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn get(&self, hash: &[u8]) -> Option<AuthUser> {
        let mut map = self.lock();
        match map.get(hash) {
            Some((user, at)) if at.elapsed() < SESSION_CACHE_TTL => Some(user.clone()),
            Some(_) => {
                map.remove(hash);
                None
            }
            None => None,
        }
    }

    pub fn put(&self, hash: Vec<u8>, user: AuthUser) {
        let mut map = self.lock();
        map.retain(|_, (_, at)| at.elapsed() < SESSION_CACHE_TTL);
        map.insert(hash, (user, Instant::now()));
    }

    pub fn remove(&self, hash: &[u8]) {
        self.lock().remove(hash);
    }

    pub fn remove_user(&self, user_id: i64) {
        self.lock().retain(|_, (u, _)| u.id != user_id);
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
    ClientIp(ip): ClientIp,
    Json(req): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, AppError> {
    // Same message for unknown email and wrong password, so emails cannot be probed.
    let invalid = || AppError::BadRequest("invalid email or password".to_string());
    if req.password.len() > MAX_PASSWORD_LEN || req.email.len() > 254 {
        return Err(invalid());
    }
    // Brute-force limits (security test 2026-12-06: 25 wrong passwords in a row were all accepted).
    // Every attempt for an email counts, taken before the password check, so parallel guesses
    // cannot slip past the limit.
    let email_key = format!("login:{}", req.email.trim().to_lowercase());
    state
        .limits
        .check_and_hit(&format!("login-ip:{ip}"), &LOGIN_PER_IP)?;
    state.limits.check_and_hit(&email_key, &LOGIN_PER_EMAIL)?;

    let row: Option<(i64, String, String, String, String)> = sqlx::query_as(
        "SELECT id, email, password_hash, role, full_name FROM users WHERE lower(email) = lower($1)",
    )
    .bind(req.email.trim())
    .fetch_optional(&state.pool)
    .await?;

    // Unknown emails are checked against a dummy hash too, so both take the same time and the
    // response time does not reveal which emails have accounts (test: 1375 ms vs 770 ms).
    let (found, stored_hash) = match &row {
        Some(r) => (true, r.2.clone()),
        None => (false, DUMMY_HASH.clone()),
    };
    let password = req.password;
    let ok = tokio::task::spawn_blocking(move || verify_password(&password, &stored_hash))
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?;
    if !(ok && found) {
        return Err(invalid());
    }
    let (id, email, _, role, full_name) = row.ok_or_else(invalid)?;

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
        user: AuthUser {
            id,
            email,
            role,
            full_name,
        },
    }))
}

pub async fn logout(State(state): State<AppState>, headers: HeaderMap) -> Result<(), AppError> {
    let token = bearer_token(&headers).ok_or(AppError::Unauthorized)?;
    let hash = token_hash(token);
    state.sessions.remove(&hash);
    let deleted = sqlx::query("DELETE FROM sessions WHERE token_hash = $1")
        .bind(hash)
        .execute(&state.pool)
        .await?
        .rows_affected();
    // A token that is not a live session gets 401, like every other route (security test).
    if deleted == 0 {
        return Err(AppError::Unauthorized);
    }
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
    fn session_cache_put_get_remove() {
        let cache = SessionCache::default();
        let u = |id| AuthUser {
            id,
            email: format!("{id}@x"),
            role: Role::Student,
            full_name: "X".into(),
        };
        cache.put(vec![1], u(10));
        cache.put(vec![2], u(10));
        cache.put(vec![3], u(20));
        assert_eq!(cache.get(&[1]).map(|x| x.id), Some(10));
        cache.remove(&[1]);
        assert!(cache.get(&[1]).is_none());
        cache.remove_user(10);
        assert!(cache.get(&[2]).is_none());
        assert_eq!(cache.get(&[3]).map(|x| x.id), Some(20));
    }

    #[test]
    fn tokens_are_random_hex() {
        let (a, b) = (new_token(), new_token());
        assert_eq!(a.len(), 64);
        assert_ne!(a, b);
        assert_eq!(token_hash(&a).len(), 32);
    }
}
