//! Security helpers added after the live attack tests (security/attack.cjs, 2026-12-06):
//! rate limits for login / forgot password / reset password, the client address, and
//! response security headers.
use std::{
    collections::{HashMap, VecDeque},
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{
    extract::{ConnectInfo, FromRequestParts},
    http::{HeaderValue, header, request::Parts},
    response::Response,
};

use crate::error::AppError;

/// Longest password accepted anywhere. Argon2 time grows with input length; a 1 MB password took
/// 1.9 s in the test, so a limit stops one request from tying up the server.
pub const MAX_PASSWORD_LEN: usize = 128;

pub struct Limit {
    pub max: usize,
    pub window: Duration,
}

const MIN15: Duration = Duration::from_secs(15 * 60);
/// Wrong passwords for one email. More than this locks that email out for up to 15 minutes.
pub const LOGIN_PER_EMAIL: Limit = Limit { max: 10, window: MIN15 };
/// Login attempts from one client address (any email).
pub const LOGIN_PER_IP: Limit = Limit { max: 50, window: MIN15 };
/// Forgot-password requests from one client address (each can send an email).
pub const FORGOT_PER_IP: Limit = Limit { max: 5, window: MIN15 };
/// Reset-code attempts for one email, and from one client address.
pub const RESET_PER_EMAIL: Limit = Limit { max: 10, window: MIN15 };
pub const RESET_PER_IP: Limit = Limit { max: 20, window: MIN15 };

/// Sliding-window counters kept in memory (one API process). Restarting the API clears them.
#[derive(Clone, Default)]
pub struct RateLimiter(Arc<Mutex<HashMap<String, VecDeque<Instant>>>>);

impl RateLimiter {
    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<String, VecDeque<Instant>>> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// True when `key` has already used `limit.max` hits inside the window.
    pub fn is_limited(&self, key: &str, limit: &Limit) -> bool {
        let mut map = self.lock();
        let Some(q) = map.get_mut(key) else { return false };
        while q.front().is_some_and(|t| t.elapsed() >= limit.window) {
            q.pop_front();
        }
        q.len() >= limit.max
    }

    /// Records one hit for `key`.
    pub fn hit(&self, key: &str, limit: &Limit) {
        let mut map = self.lock();
        if map.len() > 50_000 {
            // Drop empty / old keys so the map cannot grow without bound.
            map.retain(|_, q| q.back().is_some_and(|t| t.elapsed() < MIN15));
        }
        let q = map.entry(key.to_string()).or_default();
        while q.front().is_some_and(|t| t.elapsed() >= limit.window) {
            q.pop_front();
        }
        q.push_back(Instant::now());
    }

    /// Records a hit and returns 429 if the key is over its limit. Check and count happen under one
    /// lock, so many requests sent at the same moment cannot all pass the check.
    pub fn check_and_hit(&self, key: &str, limit: &Limit) -> Result<(), AppError> {
        let mut map = self.lock();
        let q = map.entry(key.to_string()).or_default();
        while q.front().is_some_and(|t| t.elapsed() >= limit.window) {
            q.pop_front();
        }
        if q.len() >= limit.max {
            return Err(AppError::TooManyRequests);
        }
        q.push_back(Instant::now());
        Ok(())
    }
}

/// Client address from the TCP connection. Behind a reverse proxy this is the proxy's address,
/// so per-address limits then apply to all users together (see docs/security.md).
pub struct ClientIp(pub IpAddr);

impl<S: Send + Sync> FromRequestParts<S> for ClientIp {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, Self::Rejection> {
        let ip = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|c| c.0.ip())
            .unwrap_or(IpAddr::V4(Ipv4Addr::UNSPECIFIED));
        Ok(ClientIp(ip))
    }
}

/// Added to every response. The API only returns JSON, so it never needs to be framed or cached.
pub async fn security_headers(mut res: Response) -> Response {
    let h = res.headers_mut();
    h.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    h.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    h.insert(header::REFERRER_POLICY, HeaderValue::from_static("no-referrer"));
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    h.insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_static("default-src 'none'; frame-ancestors 'none'"),
    );
    res
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn limiter_blocks_after_max() {
        let r = RateLimiter::default();
        let l = Limit { max: 3, window: Duration::from_secs(60) };
        for _ in 0..3 {
            assert!(r.check_and_hit("k", &l).is_ok());
        }
        assert!(r.check_and_hit("k", &l).is_err());
        assert!(r.check_and_hit("other", &l).is_ok());
    }

    #[test]
    fn limiter_window_expires() {
        let r = RateLimiter::default();
        let l = Limit { max: 1, window: Duration::from_millis(30) };
        assert!(r.check_and_hit("k", &l).is_ok());
        assert!(r.check_and_hit("k", &l).is_err());
        std::thread::sleep(Duration::from_millis(40));
        assert!(r.check_and_hit("k", &l).is_ok());
    }
}
