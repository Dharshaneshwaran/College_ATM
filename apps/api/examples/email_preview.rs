//! Sends one sample of each email (password reset, OD approved) to an address, and writes the
//! HTML to target/email-preview-*.html for a visual check. Sample values are clearly marked.
//!   cargo run -p attendance-api --example email_preview -- you@example.com
use attendance_api::{
    mail::Mailer,
    templates::{self, Brand},
};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::from_filename(".env.local").or_else(|_| dotenvy::dotenv());
    let to = std::env::args()
        .nth(1)
        .ok_or("usage: email_preview <to-address>")?;
    let brand = Brand::from_env();
    let reset = templates::reset_code(&brand, "Sample Student", "042917", 30);
    let od = templates::od_approved(
        &brand,
        &templates::OdApproved {
            request_id: 0,
            student_name: "Sample Student",
            request_code: "OD-2026-0000",
            subject: "Sample: Inter-college Hackathon",
            venue: "NIT Trichy",
            dates: "24 Sep 2026 to 25 Sep 2026".into(),
            periods: "Period 1 to 7 (each day)".into(),
            mentor: Some("Sample Mentor"),
            hod: Some("Sample HOD"),
            hod_remarks: Some("Submit the event report after returning."),
            periods_marked: 14,
        },
    );
    std::fs::write("target/email-preview-reset.html", &reset.html)?;
    std::fs::write("target/email-preview-od.html", &od.html)?;
    let mailer = Mailer::from_env().ok_or("BREVO_API_KEY / BREVO_SENDER_EMAIL not set")?;
    for (name, m) in [("reset", &reset), ("od", &od)] {
        let subject = format!("[Preview] {}", m.subject);
        match mailer.send(&to, &subject, &m.html, &m.text).await {
            Ok(r) => println!("{name}: sent {r}"),
            Err(e) => println!("{name}: FAILED {e}"),
        }
    }
    Ok(())
}
