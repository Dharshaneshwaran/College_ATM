//! Email layouts. HTML email clients (Gmail, Outlook) ignore <style> blocks and modern CSS in
//! many cases, so the layout uses nested tables, inline styles and a 600 px width, and every email
//! also has a plain-text version. All user-supplied values are HTML-escaped.
//! Colours follow the app: blue #0a66c2 header, #f2faff boxes, #242426 text.

pub struct Email {
    pub subject: String,
    pub html: String,
    pub text: String,
}

pub fn escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#39;")
}

/// Label/value rows, already escaped by the caller via `row`.
fn rows_html(rows: &[(&str, String)]) -> String {
    rows.iter()
        .map(|(label, value)| {
            format!(
                r#"<tr><td style="padding:10px 0;border-bottom:1px solid #e6eef5;color:#6b7280;font-size:14px;width:40%;vertical-align:top">{}</td><td style="padding:10px 0;border-bottom:1px solid #e6eef5;color:#242426;font-size:14px;font-weight:600;vertical-align:top">{}</td></tr>"#,
                escape(label),
                escape(value)
            )
        })
        .collect()
}

fn rows_text(rows: &[(&str, String)]) -> String {
    rows.iter().map(|(l, v)| format!("  {l}: {v}\n")).collect()
}

/// Common frame: blue header with the app name, white body, grey footer.
fn layout(title: &str, preheader: &str, body: &str) -> String {
    format!(
        r#"<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#242426">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">{preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
<tr><td style="background:#0a66c2;padding:20px 28px;color:#ffffff">
<div style="font-size:13px;letter-spacing:1px;text-transform:uppercase;opacity:.9">OD &amp; Attendance</div>
<div style="font-size:22px;font-weight:700;margin-top:4px">{title}</div>
</td></tr>
<tr><td style="padding:28px">{body}</td></tr>
<tr><td style="background:#f8fafc;padding:16px 28px;color:#6b7280;font-size:12px;line-height:18px;border-top:1px solid #e2e8f0">
This is an automatic message from the college OD &amp; Attendance app. Please do not reply to this email.
</td></tr>
</table>
</td></tr>
</table>
</body></html>"#,
        title = escape(title),
        preheader = escape(preheader),
        body = body
    )
}

/// Password reset code (forgot password). `ttl_seconds` is the code lifetime.
pub fn reset_code(name: &str, code: &str, ttl_seconds: i32) -> Email {
    let subject = format!("{code} is your password reset code");
    let body = format!(
        r#"<p style="margin:0 0 16px;font-size:16px">Hello {name},</p>
<p style="margin:0 0 20px;font-size:15px;line-height:22px">Use this code to reset your password:</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr>
<td style="background:#f2faff;border:1px solid #cfe6fb;border-radius:10px;padding:16px 28px;font-size:30px;font-weight:700;letter-spacing:8px;color:#0a66c2;font-family:'Courier New',Courier,monospace">{code}</td>
</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">
{rows}
</table>
<p style="margin:0;font-size:14px;line-height:21px;color:#6b7280">If you did not ask to reset your password, ignore this email. Your password stays the same.</p>"#,
        name = escape(name),
        code = escape(code),
        rows = rows_html(&[("Valid for", format!("{ttl_seconds} seconds")), ("Next step", "Enter the code on the reset page, then choose a new password".into())])
    );
    let text = format!(
        "OD & Attendance - Password reset\n\nHello {name},\n\nYour password reset code: {code}\n\n{rows}\nIf you did not ask to reset your password, ignore this email.\n",
        rows = rows_text(&[("Valid for", format!("{ttl_seconds} seconds")), ("Next step", "Enter the code on the reset page, then choose a new password".into())])
    );
    Email { subject, html: layout("Password reset", &format!("Your code is {code}. It is valid for {ttl_seconds} seconds."), &body), text }
}

pub struct OdApproved<'a> {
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
pub fn od_approved(d: &OdApproved) -> Email {
    let subject = format!("OD approved: {} ({})", d.subject, d.request_code);
    let mut rows: Vec<(&str, String)> = vec![
        ("Request ID", d.request_code.to_string()),
        ("Subject", d.subject.to_string()),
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
    rows.push(("Attendance", format!("{} period(s) marked OD (counted as present)", d.periods_marked)));
    let body = format!(
        r#"<p style="margin:0 0 16px;font-size:16px">Hello {name},</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr>
<td style="background:#d1fae5;color:#047857;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:700">&#10003; Approved</td>
</tr></table>
<p style="margin:0 0 20px;font-size:15px;line-height:22px">Your OD request has been approved by the HOD.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">
{rows}
</table>
<p style="margin:0;font-size:14px;line-height:21px;color:#6b7280">You can see the request and its timeline in the app under Requests.</p>"#,
        name = escape(d.student_name),
        rows = rows_html(&rows)
    );
    let text = format!(
        "OD & Attendance - OD approved\n\nHello {name},\n\nYour OD request has been approved by the HOD.\n\n{rows}\nYou can see the request in the app under Requests.\n",
        name = d.student_name,
        rows = rows_text(&rows)
    );
    Email { subject, html: layout("OD request approved", &format!("{} on {} is approved.", d.subject, d.dates), &body), text }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn user_values_are_escaped() {
        let e = reset_code("<script>x</script>", "123456", 30);
        assert!(!e.html.contains("<script>x"));
        assert!(e.html.contains("&lt;script&gt;x"));
        let d = OdApproved {
            student_name: "A",
            request_code: "OD-2026-0001",
            subject: "<img src=x onerror=1>",
            venue: "V",
            dates: "24 Sep 2026".into(),
            periods: "Period 1 to 7".into(),
            mentor: None,
            hod: Some("\"HOD\""),
            hod_remarks: None,
            periods_marked: 7,
        };
        let e = od_approved(&d);
        assert!(!e.html.contains("<img src=x"));
        assert!(e.html.contains("&quot;HOD&quot;"));
        assert!(e.text.contains("Period 1 to 7"));
    }

    #[test]
    fn reset_mail_shows_code_and_time() {
        let e = reset_code("Arun", "042917", 30);
        assert!(e.subject.contains("042917"));
        assert!(e.html.contains("042917") && e.html.contains("30 seconds"));
        assert!(e.text.contains("042917"));
    }
}
