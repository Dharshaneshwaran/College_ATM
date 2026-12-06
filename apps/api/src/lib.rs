use axum::{Router, routing::get};

/// Builds the HTTP router. Kept separate from `main` so tests can call it
/// without opening a network port.
pub fn app() -> Router {
    Router::new().route("/health", get(health))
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
    use tower::ServiceExt;

    async fn status(path: &str) -> StatusCode {
        app()
            .oneshot(Request::builder().uri(path).body(Body::empty()).unwrap())
            .await
            .unwrap()
            .status()
    }

    #[tokio::test]
    async fn health_returns_ok() {
        assert_eq!(status("/health").await, StatusCode::OK);
    }

    #[tokio::test]
    async fn unknown_route_returns_404() {
        assert_eq!(status("/nope").await, StatusCode::NOT_FOUND);
    }
}
