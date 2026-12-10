//! Email layouts, following the owner's reference (a WA! HRMS email, 2026-12-06): full-width
//! banner with the logo badge top right and the title, a centred greeting, a centred details
//! table with a light border, and centred buttons (one filled, one outlined).
//!
//! Email clients (Gmail, Outlook) ignore <style> blocks and much modern CSS, so the layout is
//! nested tables with inline styles at 600 px, and every email has a plain-text version.
//! All user-supplied values are HTML-escaped.
//!
//! Optional settings, read by the caller and passed in `Brand`:
//!   APP_URL         public address of the web app; without it the buttons are left out
//!   EMAIL_LOGO_URL  public https address of the logo image; without it the badge shows the name

pub struct Email {
    pub subject: String,
    pub html: String,
    pub text: String,
}

pub const SUPPORT_EMAIL: &str = "supportrepo@ruroxz.in";
const BLUE: &str = "#0a66c2";
const INK: &str = "#1f2937";
const MUTED: &str = "#555b66";

/// Links and logo for the emails. `from_env` reads APP_URL and EMAIL_LOGO_URL.
#[derive(Default, Clone)]
pub struct Brand {
    pub app_url: Option<String>,
    pub logo_url: Option<String>,
}

impl Brand {
    pub fn from_env() -> Brand {
        let get = |k: &str| {
            std::env::var(k)
                .ok()
                .map(|v| v.trim().trim_end_matches('/').to_string())
                .filter(|v| v.starts_with("https://") || v.starts_with("http://"))
        };
        Brand {
            app_url: get("APP_URL"),
            logo_url: get("EMAIL_LOGO_URL"),
        }
    }
    fn link(&self, path: &str) -> Option<String> {
        self.app_url.as_ref().map(|u| format!("{u}{path}"))
    }
}

pub fn escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

/// Centred details table: grey rows, label left (regular), value right (bold).
fn details_html(rows: &[(&str, String)]) -> String {
    let n = rows.len();
    let body: String = rows
        .iter()
        .enumerate()
        .map(|(i, (label, value))| {
            let line = if i + 1 < n { "border-bottom:1px solid #e3e3e3;" } else { "" };
            format!(
                r#"<tr><td style="background:#f6f6f6;{line}padding:12px 16px;font-size:15px;color:{MUTED};text-align:left;vertical-align:top">{l}</td><td style="background:#f6f6f6;{line}padding:12px 16px;font-size:15px;color:#111111;font-weight:700;text-align:right;vertical-align:top">{v}</td></tr>"#,
                l = escape(label),
                v = escape(value)
            )
        })
        .collect();
    format!(
        r#"<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;border:1px solid #e3e3e3;border-radius:6px;border-collapse:separate;overflow:hidden">{body}</table>"#
    )
}

fn details_text(rows: &[(&str, String)]) -> String {
    rows.iter().map(|(l, v)| format!("  {l}: {v}\n")).collect()
}

/// A centred 312 px button. Filled = primary, otherwise outlined.
fn button(label: &str, href: &str, filled: bool) -> String {
    let (bg, fg, border) = if filled {
        (BLUE, "#ffffff", BLUE)
    } else {
        ("#ffffff", BLUE, BLUE)
    };
    format!(
        r#"<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 14px"><tr><td align="center" style="border-radius:6px;background:{bg};border:1px solid {border}"><a href="{href}" style="display:inline-block;width:280px;padding:13px 16px;font-size:16px;font-weight:700;color:{fg};text-decoration:none;text-align:center;border-radius:6px">{label}</a></td></tr></table>"#,
        href = escape(href),
        label = escape(label)
    )
}

/// Banner (solid app blue, logo badge top right, title) and the outer frame.
fn layout(brand: &Brand, title: &str, preheader: &str, body: &str) -> String {
    let badge = match &brand.logo_url {
        Some(url) => format!(
            r#"<img src="{}" alt="Ruroxz Services" height="40" style="display:block;height:40px;width:auto;border:0">"#,
            escape(url)
        ),
        None => format!(
            r#"<span style="font-size:15px;font-weight:700;color:{BLUE}">Ruroxz Services</span>"#
        ),
    };
    format!(
        r#"<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:{INK}">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">{preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff">
<tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px">
<tr><td style="background:{BLUE};padding:18px 20px 40px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="right">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#ffffff;border-radius:8px;padding:8px 14px">{badge}</td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding-top:18px;font-size:34px;line-height:42px;font-weight:700;color:#ffffff">{title}</td></tr></table>
</td></tr>
<tr><td style="padding:32px 20px 8px;text-align:center">{body}</td></tr>
<tr><td style="padding:8px 20px 28px;text-align:center;font-size:13px;line-height:20px;color:{MUTED}">
  Need help or found a bug? Email <a href="mailto:{SUPPORT_EMAIL}" style="color:{BLUE}">{SUPPORT_EMAIL}</a>.<br>
  This message was sent automatically by the college OD &amp; Attendance app.
</td></tr>
</table>
</td></tr>
</table>
</body></html>"#,
        title = escape(title),
        preheader = escape(preheader),
    )
}

fn para(html: &str) -> String {
    format!(
        r#"<p style="margin:0 0 18px;font-size:16px;line-height:24px;color:{MUTED}">{html}</p>"#
    )
}

fn strong(s: &str) -> String {
    format!(r#"<strong style="color:#111111">{}</strong>"#, escape(s))
}

/// Password reset code (forgot password). `ttl_seconds` is the code lifetime.
pub fn reset_code(brand: &Brand, name: &str, code: &str, ttl_seconds: i32) -> Email {
    let subject = format!("{code} is your password reset code");
    let rows = [
        ("Valid for", format!("{ttl_seconds} seconds")),
        (
            "Next step",
            "Enter the code, then choose a new password".to_string(),
        ),
    ];
    let mut body = para(&format!(
        "Hi {}, here is your code to reset your password.",
        strong(name)
    ));
    body += &format!(
        r#"<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 22px"><tr><td style="border:1px solid #e3e3e3;background:#f6f6f6;border-radius:6px;padding:14px 26px;font-size:32px;line-height:38px;font-weight:700;letter-spacing:10px;color:#111111;font-family:'Courier New',Courier,monospace">{}</td></tr></table>"#,
        escape(code)
    );
    body += &details_html(&rows);
    body += r#"<div style="height:22px"></div>"#;
    if let Some(href) = brand.link("/forgot-password") {
        body += &button("Open the reset page", &href, true);
    }
    body += &para("Did not ask for this? Ignore this email. Your password stays the same.");
    let text = format!(
        "Password reset\n\nHi {name}, here is your code to reset your password.\n\n    {code}\n\n{rows}{link}\nDid not ask for this? Ignore this email. Your password stays the same.\n\nNeed help? Email {SUPPORT_EMAIL}\n",
        rows = details_text(&rows),
        link = brand
            .link("/forgot-password")
            .map(|l| format!("\nReset page: {l}\n"))
            .unwrap_or_default()
    );
    Email {
        subject,
        html: layout(
            brand,
            "Password reset",
            &format!("Your code is {code}. It is valid for {ttl_seconds} seconds."),
            &body,
        ),
        text,
    }
}

/// Welcome / onboarding: how to sign in. The temporary password is included because the owner
/// set one shared starting password; the email tells the user to change it.
pub fn welcome(brand: &Brand, name: &str, email: &str, role: &str, temp_password: &str) -> Email {
    let subject = "Your OD & Attendance account is ready".to_string();
    let rows = [
        ("Sign-in email", email.to_string()),
        ("Temporary password", temp_password.to_string()),
        ("Role", role.to_string()),
    ];
    let mut body = para(&format!(
        "Hi {}, your account for the college {} app is ready.",
        strong(name),
        strong("OD & Attendance")
    ));
    body += &para("Use these details to sign in:");
    body += &details_html(&rows);
    body += r#"<div style="height:22px"></div>"#;
    if let Some(href) = brand.link("/login") {
        body += &button("Sign in", &href, true);
    }
    body += &para(&format!(
        "After you sign in, change your password: Profile &rarr; {}.",
        strong("Change password")
    ));
    let text = format!(
        "Your OD & Attendance account is ready\n\nHi {name}, your account for the college OD & Attendance app is ready.\n\n{rows}{link}\nAfter you sign in, change your password: Profile > Change password.\n\nNeed help? Email {SUPPORT_EMAIL}\n",
        rows = details_text(&rows),
        link = brand
            .link("/login")
            .map(|l| format!("\nSign in: {l}\n"))
            .unwrap_or_default()
    );
    Email {
        subject,
        html: layout(
            brand,
            "Welcome to OD & Attendance",
            "Your account is ready. Sign in with your college email.",
            &body,
        ),
        text,
    }
}

pub struct OdApproved<'a> {
    pub request_id: i64,
    pub student_name: &'a str,
    pub request_code: &'a str,
    pub subject: &'a str,
    pub venue: &'a str,
    pub dates: String,
    pub periods: String,
    pub mentor: Option<&'a str>,
    pub hod: Option<&'a str>,
    pub hod_remarks: Option<&'a str>,
    pub periods_marked: u64,
}

/// OD request approved by the HOD (final approval).
pub fn od_approved(brand: &Brand, d: &OdApproved) -> Email {
    let subject = format!("OD approved: {} ({})", d.subject, d.request_code);
    let mut rows: Vec<(&str, String)> = vec![
        ("Request ID", d.request_code.to_string()),
        ("Venue", d.venue.to_string()),
        ("Dates", d.dates.clone()),
        ("Periods", d.periods.clone()),
    ];
    if let Some(m) = d.mentor {
        rows.push(("Approved by mentor", m.to_string()));
    }
    if let Some(h) = d.hod {
        rows.push(("Approved by HOD", h.to_string()));
    }
    if let Some(r) = d.hod_remarks {
        rows.push(("HOD remarks", r.to_string()));
    }
    rows.push((
        "Attendance",
        format!("{} period(s) marked OD", d.periods_marked),
    ));
    let mut body = para(&format!(
        "Hi {}, your OD request for {} has been approved by the HOD.",
        strong(d.student_name),
        strong(d.subject)
    ));
    body += &para("These periods now count as present in your attendance.");
    body += &details_html(&rows);
    body += r#"<div style="height:22px"></div>"#;
    if let (Some(view), Some(att)) = (
        brand.link(&format!("/app/od/{}", d.request_id)),
        brand.link("/app/attendance"),
    ) {
        body += &button("View the request", &view, true);
        body += &button("See my attendance", &att, false);
    }
    let text = format!(
        "OD request approved\n\nHi {name}, your OD request for \"{subj}\" has been approved by the HOD.\nThese periods now count as present in your attendance.\n\n{rows}{link}\nNeed help? Email {SUPPORT_EMAIL}\n",
        name = d.student_name,
        subj = d.subject,
        rows = details_text(&rows),
        link = brand
            .link(&format!("/app/od/{}", d.request_id))
            .map(|l| format!("\nView the request: {l}\n"))
            .unwrap_or_default()
    );
    Email {
        subject,
        html: layout(
            brand,
            "OD request approved",
            &format!("{} on {} is approved.", d.subject, d.dates),
            &body,
        ),
        text,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample<'a>() -> OdApproved<'a> {
        OdApproved {
            request_id: 7,
            student_name: "A",
            request_code: "OD-2026-0007",
            subject: "<img src=x onerror=1>",
            venue: "V",
            dates: "24 Sep 2026".into(),
            periods: "Period 1 to 7".into(),
            mentor: None,
            hod: Some("\"HOD\""),
            hod_remarks: None,
            periods_marked: 7,
        }
    }

    #[test]
    fn user_values_are_escaped() {
        let e = reset_code(&Brand::default(), "<script>x</script>", "123456", 30);
        assert!(!e.html.contains("<script>x") && e.html.contains("&lt;script&gt;x"));
        let e = od_approved(&Brand::default(), &sample());
        assert!(!e.html.contains("<img src=x"));
        assert!(e.html.contains("&quot;HOD&quot;"));
        assert!(e.text.contains("Period 1 to 7"));
    }

    #[test]
    fn buttons_only_with_app_url() {
        let none = od_approved(&Brand::default(), &sample());
        assert!(!none.html.contains("View the request"));
        let b = Brand {
            app_url: Some("https://app.example.edu".into()),
            logo_url: None,
        };
        let with = od_approved(&b, &sample());
        assert!(with.html.contains("https://app.example.edu/app/od/7"));
        assert!(with.html.contains("https://app.example.edu/app/attendance"));
    }

    #[test]
    fn logo_badge_falls_back_to_name() {
        let e = reset_code(&Brand::default(), "A", "042917", 30);
        assert!(e.html.contains(">Ruroxz Services<"));
        let b = Brand {
            app_url: None,
            logo_url: Some("https://cdn.example/logo.png".into()),
        };
        assert!(
            reset_code(&b, "A", "042917", 30)
                .html
                .contains(r#"src="https://cdn.example/logo.png""#)
        );
    }

    #[test]
    fn reset_mail_shows_code_and_time() {
        let e = reset_code(&Brand::default(), "Arun", "042917", 30);
        assert!(e.subject.contains("042917"));
        assert!(e.html.contains("042917") && e.html.contains("30 seconds"));
        assert!(e.text.contains("042917"));
    }
}
