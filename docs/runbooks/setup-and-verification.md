# Setup and verification record

Date: 2026-12-05. Machine: Windows. Phase-1 skeleton.

## Installed toolchain (checked on this machine)
| Tool | Version |
|---|---|
| cargo / rustc | 1.100.0 |
| Node | v26.13.1 |
| pnpm | 10.28.2 |
| git | 2.56.1 |

## What the scaffold used (versions resolved at creation time)
| Part | Created with | Resolved versions |
|---|---|---|
| Cargo workspace | hand-written root `Cargo.toml`, `resolver = "3"` (required for virtual workspaces) | |
| API crate `attendance-api` | `cargo new apps/api --name attendance-api`, then `cargo add` | axum 0.8.9, tokio 1.54.1 (macros, rt-multi-thread), sqlx 0.9.1 (runtime-tokio, tls-rustls-ring-webpki, postgres), dotenvy 0.15.7, dev: tower 0.5.3 (util) |
| Web app | `pnpm create vite web --template react-ts --no-interactive` (create-vite v9.4.0) | react 19.3.1, vite 8.4, typescript 7.0.2, oxlint |
| Workspace | `pnpm-workspace.yaml` listing `apps/web` | |

## Root commands (decided: pnpm scripts)
| Command | Runs |
|---|---|
| `pnpm dev:api` | `cargo run -p attendance-api` (listens on 127.0.0.1:3000) |
| `pnpm dev:web` | Vite dev server (default port 5173) |
| `pnpm build` | `cargo build` for the API, then the Vite build |
| `pnpm test` | `cargo test --workspace` |
| `pnpm lint` | oxlint on the web app |

## Verified results
| Check | Result |
|---|---|
| `cargo test --workspace` | 2 passed (`/health` returns 200, unknown route returns 404) |
| `pnpm build` | API compiled; web built (`dist/`, 221.9 kB JS) |
| `pnpm lint` | 0 warnings, 0 errors |
| Run API, `GET /health` | 200, body `ok` |
| Run API, `GET /nope` | 404 |
| Neon connection (`pnpm db:check`) | Check code added (`apps/api/examples/db_check.rs`). `.env.local` created from `.env.example` and confirmed git-ignored. Run against the placeholder fails with "No such host is known", as expected. **2026-12-05: real Neon string added to `.env.local`. Check passed, printed `PostgreSQL 18.7 ... aarch64-unknown-linux-gnu`.** |

Known warning: `unused dependency sqlx`. Expected until the database code is added.

## Not done yet
- No SQL migrations, no tables, no database code.
- No CI, no web-to-API wiring, no OpenAPI file.
- Web app is still the unmodified Vite template (the demo page).
- Git remote: `origin` = https://github.com/Dharshaneshwaran/College_ATM.git (given by the owner 2026-12-05).
- `cargo new` had created an empty nested repo at `apps/api/.git` (no commits, no remote). It was moved to `D:\collageattdence-backup\apps-api-dotgit` so the root repo can track `apps/api`.

## Neon setup steps (from the Neon Rust guide)
1. Get the connection string from the Neon Console (or the Neon CLI).
2. Copy `.env.example` to `.env.local` and set `DATABASE_URL`. `.env.local` is git-ignored.
3. Run the check (code to be added): connect with `PgPool::connect` and run `SELECT version()`.


## Phase 2 + phase 3 (partial), 2026-12-06
Owner decisions used: email + password login; Mentor and HOD mark attendance for all students; Neon DB; timetable from the AI&DS A, I year image. Percentage (O-3) and Late/Half-day (O-4) are **not built**, owner will decide later.

### Database (migrations in `apps/api/migrations`, applied to Neon with `pnpm db:migrate`)
| Migration | Contents |
|---|---|
| 0001 users_and_sessions | `users` (email unique case-insensitive, Argon2id hash, role student/mentor/hod, full_name), `sessions` (SHA-256 of token, expiry) |
| 0002 timetable | `classes`, `class_periods`, `timetable_slots` (ISO day 1 = Mon), `class_students` |
| 0003 attendance_records | one row per student + date + period; status present/absent/od; marked_by; method + nullable lat/lng/accuracy for geofence later |
| 0004 seed | AI&DS A timetable: 7 periods (09:05-10:00 ... 15:45-16:30, afternoon read as PM), 42 Mon-Sat slots, labels exactly as printed |

### API (`pnpm dev:api`, http://127.0.0.1:3000). All routes except health and login need `Authorization: Bearer <token>`.
| Route | Who | Does |
|---|---|---|
| `POST /auth/login` `{email,password}` | anyone | returns `{token,user}`; same error for unknown email and wrong password |
| `POST /auth/logout` | logged in | deletes the session |
| `GET /me` | logged in | current user |
| `GET /classes`, `GET /classes/{id}/timetable` | logged in | class list, periods + slots |
| `GET /classes/{id}/students` | Mentor, HOD | students of a class |
| `POST /attendance` `{class_id,date,period_no,records:[{student_id,status}]}` | Mentor, HOD | saves one period; re-marking overwrites (correction); all-or-nothing |
| `GET /attendance?class_id=&date=` | Mentor, HOD | records for a class on a date |

`POST /attendance` rejects: periods not on the timetable for that weekday (e.g. Sunday, period 8), dates before the timetable's w.e.f. date, students not in the class, duplicate or empty lists, unknown statuses.

### Tools
- `pnpm db:migrate`: apply migrations. `cargo run -p attendance-api --example show_timetable`: print stored timetable.
- `pnpm user:create -- <student|mentor|hod> <email> "<name>" [class_id]` with the password in `USER_PASSWORD`. Only way to create accounts for now (O-15).

### Verified
| Check | Result |
|---|---|
| `cargo test --workspace` | 10 passed, no build warnings |
| `pnpm db:migrate` on Neon | 4 migrations applied |
| `show_timetable` vs the image | all 7 period times and 42 cells match |
| Live API with 4 temporary `@test.invalid` accounts | login ok; wrong password / unknown email both 400 with the same message; mentor marked 2 students, HOD re-marked 1 as OD; student marking 403; Sunday, period 8, before w.e.f. date, student not in class: 400; status `late`: 422; logout then `/me`: 401 |
| Password storage | stored as `$argon2id$...` |
| Cleanup | test accounts and their records deleted; DB now has 0 users, 42 timetable slots |

## 2026-12-06: forgot password, courses, web UI, OD
- Forgot password: 6-digit code by Brevo email, valid 30 s, deleted on use, on expiry (5 s background sweep) and after 5 wrong tries. Verified live, including a real email to the owner. Brevo needs this machine's IP authorised.
- Courses: 14 rows from the timetable image (migration 0006); hours total 42 = 42 timetable slots.
- OD (migration 0007, apps/api/src/od.rs): student submits with a Google Drive proof link; mentor then HOD approve/reject; HOD approval marks the periods OD. Verified live: bad link 400, HOD before mentor 400, approval marked 6 periods (2 days x P1-P3), approved request cannot be cancelled.
- Web (apps/web, Tailwind, styled after D:\TMM\TMM): pnpm dev:api then pnpm dev:web, open http://127.0.0.1:5173.
- cargo test: 16 passed. Web build + oxlint: 0 warnings.
- pnpm dev:api now runs --release (debug Argon2 made login slow).

## 2026-12-06 (later): mobile screens, speed, desktop restored
- Web layout switches at 1024 px (App.tsx). Desktop (>= 1024 px): the earlier TMM-style black/colour UI, files in apps/web/src/desktop, colours scoped to `.desktop` in desktop/desktop.css. Mobile (< 1024 px): screens from the Figma file "OD Form App" (sign in, forgot password, Home per role, New OD, Request status, Review, Attendance, Timetable, Courses, Profile), all roles in blue (owner). Bottom nav: Home, Requests/Approvals, Attendance, Profile ("Alerts" is not built).
- Mobile design tokens are read from the Figma file (Inter, #2563eb, radii 14/16/20, card shadow). Pill and tag text uses darker shades than Figma so text contrast passes WCAG 2.2 AA (4.5:1); measured values are in apps/web/src/index.css.
- Rows the database has no data for (register number, phone, CGPA, arrears, staff ID, mentees, attendance %) are left out of the screens, not invented.
- New API routes: GET /me/attendance (own marks), GET /staff (mentors + HOD), GET /students/{id}/attendance (Mentor/HOD).
- Speed: each database round trip from this machine to Neon us-east-2 measured about 320 ms (TCP connect). The API now remembers a checked login for 60 s (logout and password reset clear it at once): repeated /me went from 677 ms to 1 ms. The web app loads /classes in parallel with the login check. Moving the database to Neon Singapore is the larger fix; Neon cannot change a project's region, so it needs a new project (neon.com/docs/introduction/regions).
- Checks: cargo test 17 passed; web build and oxlint 0 warnings; desktop screenshots of timetable and mark attendance taken with headless Edge (HOD account).
- Teacher-style mobile look (Figma "Apnaschool", TEACHER FLOW section 2:4278): owner postponed it.
- Test accounts still in the database (all @test.invalid, plus a temporary mentor dharshaneshwaran@gmail.com): delete before real use.