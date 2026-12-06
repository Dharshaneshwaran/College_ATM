# Deploying the API on Render

Everything here is from Render's docs (links below) or was tested on this machine on 2026-12-06. Items marked **check after deploy** could not be tested before a real Render service exists.

## What is set up in the repo
| File / setting | What it does |
|---|---|
| `render.yaml` | Blueprint: one free web service, Rust runtime, region Ohio, build `cargo build --release -p attendance-api`, start `./target/release/attendance-api`, health check `/health`, rebuild only when API files change |
| `PORT` | Render sets it (default 10000). The API binds `0.0.0.0:$PORT` when `LISTEN_ADDR` is not set. Tested locally: `listening on http://0.0.0.0:10000` |
| Self-ping | When `RENDER_EXTERNAL_URL` is set (Render sets it for web services), the API requests its own `/health` every 12 minutes. Render spins free services down after 15 minutes without inbound traffic. Tested locally with a 5 s interval: `keep-alive ok` twice. `KEEP_ALIVE=0` turns it off |
| `CORS_ORIGINS` | Comma-separated web app addresses allowed to call the API from a browser. Tested: the listed origin gets `access-control-allow-origin`, any other origin does not |
| `TRUST_PROXY=1`, `FORWARDED_IP_POSITION=first` | Rate limits use the client IP from `X-Forwarded-For`. Render puts the real client first (Render staff reply on feedback.render.com) |

## Steps
1. **Rotate the secrets** pasted in chat (Neon password, Brevo key) before entering them in Render.
2. Render Dashboard → **New → Blueprint** → choose the GitHub repo `Dharshaneshwaran/College_ATM`. Render reads `render.yaml`.
3. Enter the values Render asks for: `DATABASE_URL`, `BREVO_API_KEY`, `CORS_ORIGINS` (the web app's address; leave empty until it exists).
4. Wait for the first build (a Rust release build takes several minutes).
5. Open `https://<service>.onrender.com/health`, expect `ok`.
6. **Brevo**: copy the service's outbound IP ranges (service page → **Connect → Outbound**) into Brevo → Security → Authorised IPs. Without this, forgot-password and approval emails fail with 401, as seen locally.
7. Create the first HOD account from your PC, pointing at the same database (see `production.md`).

## Check after deploy
- **Self-ping keeps it awake.** Render's docs do not say whether a service calling its own public URL counts as inbound traffic. Leave the service unused for 20+ minutes, then check the service's **Events** page for a spin-down, and the logs for `keep-alive ok` every 12 minutes. If it still spins down, use an external pinger on `/health` instead and set `KEEP_ALIVE=0`.
- **Client IP for rate limits.** Send 6 forgot-password requests in a row from one device: the 6th should get 429. Then try from a different network: it should not be blocked by the first device's requests.
- **Free hours.** One always-on service uses about 720–744 of the 750 monthly free hours. Do not add a second free web service to the same workspace.

## Free plan limits (render.com/docs/free)
- 0.1 CPU, 512 MB RAM. Render may restart a free service at any time; logins survive (sessions are in the database), in-memory rate-limit counters reset.
- Spins down after 15 minutes without inbound traffic; waking takes about a minute.
- Outbound bandwidth and build minutes are capped per month; without a payment method, going over suspends the service.
- Render says free instances are not for production. A paid plan removes the spin-down.

## Sources
- Free instances: https://render.com/docs/free
- Blueprint fields: https://render.com/docs/blueprint-spec
- Default environment variables (`PORT`, `RENDER_EXTERNAL_URL`): https://render.com/docs/environment-variables
- Regions: https://render.com/docs/regions
- Rust toolchain: https://render.com/docs/rust-toolchain
- Outbound IPs: https://render.com/docs/outbound-ip-addresses
- X-Forwarded-For order: https://feedback.render.com/features/p/send-the-correct-x-forwarded-for
