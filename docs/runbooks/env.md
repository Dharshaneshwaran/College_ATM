# Environment variables (production)

Frontend: **https://attendance.ruroxz.in** (Vercel). Backend: Render (`render.yaml`). Database: Neon **ap-southeast-1 (Singapore)**, migrated 2026-12-06.

## Backend (Render → service → Environment)
| Name | Value | Notes |
|---|---|---|
| `DATABASE_URL` | the Neon Singapore connection string | secret; paste in Render only |
| `BREVO_API_KEY` | your Brevo key | secret |
| `BREVO_SENDER_EMAIL` | `ruroxz.services@ruroxz.in` | |
| `BREVO_SENDER_NAME` | `Ruroxz Services` | in Render, type it without quotes |
| `APP_URL` | `https://attendance.ruroxz.in` | buttons in emails (reset page, view request) |
| `CORS_ORIGINS` | `https://attendance.ruroxz.in` | lets the website call the API |
| `TRUST_PROXY` | `1` | set in `render.yaml` |
| `FORWARDED_IP_POSITION` | `first` | set in `render.yaml` |
| `KEEP_ALIVE` | `1` | set in `render.yaml` |
| `EMAIL_LOGO_URL` | empty for now | later: `https://attendance.ruroxz.in/logo.png` once `apps/web/public/logo.png` exists |

`PORT` and `RENDER_EXTERNAL_URL` are set by Render itself; do not add them.

## Frontend (Vercel → project → Settings)
| Setting | Value |
|---|---|
| Root Directory | `apps/web` |
| Framework preset | Vite |
| Build command | `pnpm build` (default) |
| Output directory | `dist` (default) |
| Env `VITE_API_BASE` | the Render API address, e.g. `https://college-attendance-api.onrender.com` (no trailing slash) |

`VITE_API_BASE` is built into the website at build time: after setting or changing it, **redeploy** on Vercel.

`apps/web/vercel.json` sends every path to `index.html`, so `/login`, `/app/od` and refreshes work (before it, the live site answered 404 on `/login`).

## Local `.env.local` (not in git)
Same names as the backend, plus `OLD_DATABASE_URL` (old us-east-2 database, used once by `copy_db`; remove it and delete the old Neon project when no longer needed). Values with spaces must be quoted, e.g. `BREVO_SENDER_NAME="Ruroxz Services"`: an unquoted space stopped the loader from reading the lines after it.

## Database migration record (2026-12-06)
- `pnpm db:migrate` on the Singapore database: 7 migrations applied (tables, timetable, courses).
- `cargo run --release -p attendance-api --example copy_db`: 88 accounts (86 students, 1 mentor, 1 HOD) and 86 class places copied with the same ids and password hashes; checksum of all accounts identical in both databases.
- Measured from this PC with the new database: login 1,159 ms, `/classes` 671 ms, students list (86) 414 ms, `/od` 547 ms.
