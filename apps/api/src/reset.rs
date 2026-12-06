//! Forgot password (owner, 2026-12-06): a one-time code is emailed through Brevo, is valid
//! for 30 seconds, and is then deleted (on use, on expiry by a background sweep, and on any
//! later request). Only a SHA-256 hash of the code is stored.
use std::time::Duration;

use axum::{Json, extract::State};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::PgPool;

use crate::{
    AppState,
    auth::hash_password,
    error::AppError,
    security::{ClientIp, FORGOT_PER_IP, MAX_PASSWORD_LEN, RESET_PER_EMAIL, RESET_PER_IP},
};

/// Owner's rule: the code lives for 30 seconds.
pub const OTP_TTL_SECONDS: i32 = 30;
/// Wrong guesses allowed before the code is deleted.
pub const OTP_MAX_ATTEMPTS: i16 = 5;
/// Code length. Not specified by the owner; 6 digits is the common choice.
pub const OTP_DIGITS: u32 = 6;
pub const MIN_PASSWORD_LEN: usize = 8;

/// The same reply whether or not the email has an account, so emails cannot be probed.
pub const FORGOT_REPLY: &str =
    "If an account exists for this email, a code has been sent. It is valid for 30 seconds.";

pub fn new_code() -> String {
    let max = 10u32.pow(OTP_DIGITS);
    format!("{:0width$}", rand::random_range(0..max), width = OTP_DIGITS as usize)
}

fn code_hash(user_id: i64, code: &str) -> Vec<u8> {
    Sha256::digest(format!("{user_id}:{code}").as_bytes()).to_vec()
}

/// Deletes every expired code. Returns how many were deleted.
pub async fn delete_expired(pool: &PgPool) -> Result<u64, sqlx::Error> {
    Ok(sqlx::query("DELETE FROM password_reset_otps WHERE expires_at <= now()")
        .execute(pool)
        .await?
        .rows_affected())
}

/// Background sweep so expired codes are removed even if nobody calls the API.
pub fn spawn_sweeper(pool: PgPool) {
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(5));
        loop {
            tick.tick().await;
            if let Err(e) = delete_expired(&pool).await {
                eprintln!("otp sweep failed: {e}");
            }
        }
    });
}

/// Creates (or replaces) the code for a user and returns it in plain text for sending.
pub async fn issue_code(pool: &PgPool, user_id: i64) -> Result<String, sqlx::Error> {
    let code = new_code();
    sqlx::query(
        "INSERT INTO password_reset_otps (user_id, code_hash, expires_at)
         VALUES ($1, $2, now() + make_interval(secs => $3))
         ON CONFLICT (user_id) DO UPDATE
         SET code_hash = EXCLUDED.code_hash, attempts = 0, created_at = now(), expires_at = EXCLUDED.expires_at",
    )
    .bind(user_id)
    .bind(code_hash(user_id, &code))
    .bind(OTP_TTL_SECONDS as f64)
    .execute(pool)
    .await?;
    Ok(code)
}

#[derive(Deserialize)]
pub struct ForgotRequest {
    pub email: String,
}

#[derive(Serialize)]
pub struct Message {
    pub message: String,
}

pub async fn forgot_password(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    Json(req): Json<ForgotRequest>,
) -> Result<Json<Message>, AppError> {
    let reply = || Json(Message { message: FORGOT_REPLY.to_string() });
    // Each request can send an email: limit per client (security test: 12 in a row all sent).
    state.limits.check_and_hit(&format!("forgot-ip:{ip}"), &FORGOT_PER_IP)?;
    if req.email.len() > 254 {
        return Ok(reply());
    }
    let mailer = state
        .mailer
        .clone()
        .ok_or_else(|| AppError::Internal("BREVO_API_KEY / BREVO_SENDER_EMAIL not set".to_string()))?;
    delete_expired(&state.pool).await?;

    let user: Option<(i64, String, String)> =
        sqlx::query_as("SELECT id, email, full_name FROM users WHERE lower(email) = lower($1)")
            .bind(req.email.trim())
            .fetch_optional(&state.pool)
            .await?;
    let Some((user_id, email, name)) = user else {
        return Ok(reply());
    };

    // A live code already exists: do not send another until it expires (at most one email per 30 s).
    let live: Option<(i32,)> = sqlx::query_as("SELECT 1 FROM password_reset_otps WHERE user_id = $1")
        .bind(user_id)
        .fetch_optional(&state.pool)
        .await?;
    if live.is_some() {
        return Ok(reply());
    }

    let code = issue_code(&state.pool, user_id).await?;
    let subject = "Your password reset code";
    let text = format!(
        "Hello {name},\n\nYour password reset code is {code}. It is valid for {OTP_TTL_SECONDS} seconds.\n\nIf you did not ask for this, ignore this email."
    );
    let html = format!(
        "<p>Hello {name},</p><p>Your password reset code is <strong style=\"font-size:20px;letter-spacing:4px\">{code}</strong>.</p><p>It is valid for {OTP_TTL_SECONDS} seconds.</p><p>If you did not ask for this, ignore this email.</p>",
        name = html_escape(&name)
    );
    if let Err(e) = mailer.send(&email, subject, &html, &text).await {
        // Remove the unsent code so the user can ask again straight away.
        sqlx::query("DELETE FROM password_reset_otps WHERE user_id = $1")
            .bind(user_id)
            .execute(&state.pool)
            .await?;
        return Err(AppError::Internal(e));
    }
    Ok(reply())
}

pub(crate) fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

#[derive(Deserialize)]
pub struct ResetRequest {
    pub email: String,
    pub code: String,
    pub new_password: String,
}

pub async fn reset_password(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    Json(req): Json<ResetRequest>,
) -> Result<Json<Message>, AppError> {
    // Code guessing: limit per client and per email (security test: 12 guesses all accepted).
    state.limits.check_and_hit(&format!("reset-ip:{ip}"), &RESET_PER_IP)?;
    state.limits.check_and_hit(&format!("reset:{}", req.email.trim().to_lowercase()), &RESET_PER_EMAIL)?;
    if req.new_password.len() > MAX_PASSWORD_LEN {
        return Err(AppError::BadRequest(format!("password must be at most {MAX_PASSWORD_LEN} characters")));
    }
    if req.new_password.chars().count() < MIN_PASSWORD_LEN {
        return Err(AppError::BadRequest(format!(
            "password must be at least {MIN_PASSWORD_LEN} characters"
        )));
    }
    let invalid = || AppError::BadRequest("the code is wrong or has expired".to_string());
    delete_expired(&state.pool).await?;

    let user: Option<(i64,)> = sqlx::query_as("SELECT id FROM users WHERE lower(email) = lower($1)")
        .bind(req.email.trim())
        .fetch_optional(&state.pool)
        .await?;
    let (user_id,) = user.ok_or_else(invalid)?;

    let mut tx = state.pool.begin().await?;
    // Lock the row so two guesses at once cannot both pass the attempt check.
    let row: Option<(Vec<u8>, i16)> = sqlx::query_as(
        "SELECT code_hash, attempts FROM password_reset_otps
         WHERE user_id = $1 AND expires_at > now() FOR UPDATE",
    )
    .bind(user_id)
    .fetch_optional(&mut *tx)
    .await?;
    let (stored, attempts) = row.ok_or_else(invalid)?;

    if stored != code_hash(user_id, req.code.trim()) {
        if attempts + 1 >= OTP_MAX_ATTEMPTS {
            sqlx::query("DELETE FROM password_reset_otps WHERE user_id = $1")
                .bind(user_id)
                .execute(&mut *tx)
                .await?;
        } else {
            sqlx::query("UPDATE password_reset_otps SET attempts = attempts + 1 WHERE user_id = $1")
                .bind(user_id)
                .execute(&mut *tx)
                .await?;
        }
        tx.commit().await?;
        return Err(invalid());
    }

    let password = req.new_password;
    let hash = tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .map_err(|e| AppError::Internal(e.to_string()))??;
    sqlx::query("UPDATE users SET password_hash = $1 WHERE id = $2")
        .bind(hash)
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM password_reset_otps WHERE user_id = $1")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    // Log out everywhere after a reset.
    sqlx::query("DELETE FROM sessions WHERE user_id = $1")
        .bind(user_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    state.sessions.remove_user(user_id);
    Ok(Json(Message { message: "Password changed. Sign in with the new password.".to_string() }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_are_six_digits() {
        for _ in 0..200 {
            let c = new_code();
            assert_eq!(c.len(), 6);
            assert!(c.chars().all(|ch| ch.is_ascii_digit()));
        }
    }

    #[test]
    fn hash_depends_on_user_and_code() {
        assert_ne!(code_hash(1, "123456"), code_hash(2, "123456"));
        assert_ne!(code_hash(1, "123456"), code_hash(1, "123457"));
        assert_eq!(code_hash(1, "123456"), code_hash(1, "123456"));
    }

    #[test]
    fn html_is_escaped() {
        assert_eq!(html_escape("<b>&\""), "&lt;b&gt;&amp;&quot;");
    }
}
