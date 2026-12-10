//! Sends email through the Brevo transactional email API.
//! Docs: https://developers.brevo.com/reference/sendtransacemail
//! POST https://api.brevo.com/v3/smtp/email, header `api-key`, success is 201 with `messageId`.
use serde_json::json;

const BREVO_URL: &str = "https://api.brevo.com/v3/smtp/email";

#[derive(Clone)]
pub struct Mailer {
    client: reqwest::Client,
    api_key: String,
    sender_email: String,
    sender_name: String,
}

impl Mailer {
    /// Reads BREVO_API_KEY, BREVO_SENDER_EMAIL and BREVO_SENDER_NAME. None if the key or sender is missing.
    pub fn from_env() -> Option<Mailer> {
        let api_key = std::env::var("BREVO_API_KEY")
            .ok()
            .filter(|v| !v.is_empty())?;
        let sender_email = std::env::var("BREVO_SENDER_EMAIL")
            .ok()
            .filter(|v| !v.is_empty())?;
        let sender_name =
            std::env::var("BREVO_SENDER_NAME").unwrap_or_else(|_| "Ruroxz Services".to_string());
        Some(Mailer {
            client: reqwest::Client::new(),
            api_key,
            sender_email,
            sender_name,
        })
    }

    pub async fn send(
        &self,
        to: &str,
        subject: &str,
        html: &str,
        text: &str,
    ) -> Result<String, String> {
        let body = json!({
            "sender": { "email": self.sender_email, "name": self.sender_name },
            "to": [{ "email": to }],
            "subject": subject,
            "htmlContent": html,
            "textContent": text,
        });
        let res = self
            .client
            .post(BREVO_URL)
            .header("api-key", &self.api_key)
            .header("accept", "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("brevo request failed: {e}"))?;
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        if status.is_success() {
            Ok(text)
        } else {
            Err(format!("brevo returned {status}: {text}"))
        }
    }
}
