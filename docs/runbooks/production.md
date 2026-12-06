# Production checklist

Status 2026-12-06: the code is ready to deploy; **hosting is not chosen yet** (deferred in the stack decision). The database has **no accounts**: all demo accounts were removed with `cargo run -p attendance-api --example demo_cleanup -- --delete`. The timetable (42 slots) and courses (14) are kept.

## Before going live
1. **Rotate the secrets** that were pasted in chat: Neon password, Brevo API key, Figma token. Put the new values in the host's environment (never in git).
2. **Database region**: Neon us-east-2 adds about 320 ms per round trip from India. For speed, create a Neon project in Singapore and run `pnpm db:migrate` against it (a region cannot be changed in place).
3. **Brevo**: allow the server's IP address under Brevo > Security > Authorised IPs, or forgot-password and approval emails fail with 401.
4. **HTTPS** in front of both the API and the web app.

## Environment variables (API)
| Name | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://…?sslmode=require` | required |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | | forgot password and OD approval email |
| `LISTEN_ADDR` | `0.0.0.0:3000` | default `127.0.0.1:3000` |
| `TRUST_PROXY` | `1` | only if the API is reachable solely through your reverse proxy; rate limits then use the last `X-Forwarded-For` entry |

## Build and run
```
pnpm install
pnpm db:migrate                         # creates / updates tables (migrations are not run at startup, O-12)
cargo build --release -p attendance-api  # binary: target/release/attendance-api
pnpm build:web                           # static files: apps/web/dist
```
- Serve `apps/web/dist` as static files, with every unknown path falling back to `index.html` (the app uses client-side routes such as `/app/od`).
- The web app calls the API at `/api/...`. Either route `/api/*` to the API in the reverse proxy (strip the `/api` prefix), or build the web app with `VITE_API_BASE=https://your-api-host` to call the API directly.
- The API stops cleanly on Ctrl+C / SIGTERM.

## First accounts
There is no sign-up screen and no admin (decided), so accounts are created on the server:
```
$env:USER_PASSWORD="<at least 8 characters>"
cargo run --release -p attendance-api --example create_user -- hod hod@college.edu "Dr. Name"
cargo run --release -p attendance-api --example create_user -- mentor mentor@college.edu "Name"
cargo run --release -p attendance-api --example create_user -- student student@college.edu "Name" 1
Remove-Item Env:USER_PASSWORD
```
`1` is the class id of AI&DS A. Who creates accounts later (HOD screen or import) is still open (O-15).

## Checks before each release
- `cargo test --workspace`, `pnpm build`, `pnpm lint`
- `pnpm audit`, `cargo audit`
- `node security/attack.cjs` against a test copy with `@test.invalid` accounts (see docs/security.md), then `demo_cleanup -- --delete`
