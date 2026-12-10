<div align="center">

# College OD & Attendance

**Per-period attendance and On-Duty (OD) approvals for colleges, in one web app.**

Students apply for OD with a Google Drive proof link. A mentor and then the HOD approve it, and the approved periods are marked OD in attendance automatically.

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue?style=flat-square)](./LICENSE)
[![Rust](https://img.shields.io/badge/Rust-Axum%20%2B%20SQLx-000000?style=flat-square&logo=rust&logoColor=white)](./apps/api)
[![React](https://img.shields.io/badge/React-Vite%20%2B%20Tailwind-61DAFB?style=flat-square&logo=react&logoColor=black)](./apps/web)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://neon.com)
[![CI](https://img.shields.io/github/actions/workflow/status/Dharshaneshwaran/College_ATM/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Dharshaneshwaran/College_ATM/actions)
[![GitHub Stars](https://img.shields.io/github/stars/Dharshaneshwaran/College_ATM?style=flat-square&color=DAA520)](https://github.com/Dharshaneshwaran/College_ATM/stargazers)

[Live app](https://attendance.ruroxz.in) · [Docs](./docs/README.md) · [Contributing](./CONTRIBUTING.md) · [Report a bug](https://github.com/Dharshaneshwaran/College_ATM/issues/new/choose)

</div>

## Overview

Colleges track attendance per period on a fixed timetable, and students regularly miss periods for events (symposiums, hackathons, sports). This app keeps both in one place:

- **Mentors and the HOD** mark attendance period by period, on the class timetable.
- **Students** apply for OD; the request goes **Student → Mentor → HOD**.
- **When the HOD approves**, every timetable period in the request is marked **OD (counted as present)**, and the student gets an email.

Roles: **Student**, **Mentor**, **HOD**. There is no admin role.

## Features

| Area | What it does |
|---|---|
| Sign in | Email + password; forgot password with a 6-digit code by email, valid 30 seconds |
| Timetable | Fixed weekly timetable per class (periods, breaks, subjects) and the course list |
| Attendance | Mark Present / Absent / OD for one period at a time; "Mark all present"; corrections overwrite |
| OD | Apply with subject, venue, dates, periods, reason and a Google Drive proof link; mentor then HOD approve or reject with remarks; timeline for the student |
| Email | Structured HTML + plain-text emails through Brevo (password reset, OD approved, welcome) |
| Layout | Desktop layout from 1024 px; phone layout below it |
| Security | Argon2id passwords, hashed session tokens, rate limits on login / reset, security headers, live attack tests (see [docs/security.md](./docs/security.md)) |

Not built yet: attendance percentage and the 75% warning (rules not decided), OD letter PDF, account management screens, native Android / iOS apps. See [docs/plans/roadmap.md](./docs/plans/roadmap.md) and [docs/open-questions.md](./docs/open-questions.md).

## Tech stack

```
React + Vite web app  --HTTPS/JSON-->  Rust API (Axum, SQLx)  -->  PostgreSQL (Neon)
  apps/web                               apps/api                      migrations in apps/api/migrations
                                            └── Brevo (email)
```

| Part | Choice |
|---|---|
| Backend | Rust, Axum 0.8, SQLx 0.9 (PostgreSQL), Argon2 |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router |
| Database | PostgreSQL on Neon |
| Email | Brevo transactional API |
| Monorepo | Cargo workspace + pnpm workspace, root pnpm scripts |

## Quick start

### Requirements

- Rust (stable) and Cargo
- Node.js 20+ and pnpm 10+
- A PostgreSQL database (a free [Neon](https://neon.com) project works)
- Optional: a [Brevo](https://www.brevo.com) API key for emails

### 1. Configure

```bash
cp .env.example .env.local
# Edit .env.local: set DATABASE_URL (required) and the BREVO_* values (for email)
```

`.env.local` is git-ignored. Never commit real values.

### 2. Install and create the database tables

```bash
pnpm install
pnpm db:check      # prints the PostgreSQL version if the connection works
pnpm db:migrate    # creates tables and the sample timetable
```

### 3. Create accounts

There is no sign-up screen. Create accounts from the command line:

```bash
# macOS / Linux
USER_PASSWORD='choose-8-or-more' cargo run -p attendance-api --example create_user -- hod hod@example.edu "HOD Name"
USER_PASSWORD='choose-8-or-more' cargo run -p attendance-api --example create_user -- student student@example.edu "Student Name" 1
```

```powershell
# Windows PowerShell
$env:USER_PASSWORD="choose-8-or-more"
cargo run -p attendance-api --example create_user -- hod hod@example.edu "HOD Name"
Remove-Item Env:USER_PASSWORD
```

`1` is the class id of the sample class. For many students at once, see `import_students` in [apps/api/examples](./apps/api/examples).

### 4. Run

```bash
pnpm dev:api    # API on http://127.0.0.1:3000
pnpm dev:web    # web app on http://127.0.0.1:5173 (forwards /api to the API)
```

### Commands

| Command | Does |
|---|---|
| `pnpm dev:api` / `pnpm dev:web` | run the API / web app |
| `pnpm test` | `cargo test --workspace` |
| `pnpm build` | release build of the API, then the web build |
| `pnpm lint` | oxlint on the web app |
| `pnpm db:migrate` | apply pending migrations |
| `node security/attack.cjs` | live security tests against a local API (test accounts only) |

## Deployment

- **Backend:** Render, using [`render.yaml`](./render.yaml). See [docs/runbooks/render.md](./docs/runbooks/render.md).
- **Frontend:** Vercel, root directory `apps/web`, env `VITE_API_BASE`. See [docs/runbooks/env.md](./docs/runbooks/env.md).
- **Checklist:** [docs/runbooks/production.md](./docs/runbooks/production.md).

## Repository layout

```
apps/
  api/          Rust API (src/, migrations/, examples/ = command-line tools)
  web/          React app (src/ = phone layout, src/desktop/ = desktop layout)
docs/           decisions, architecture, plans, runbooks, security
security/       live attack test script
render.yaml     Render Blueprint for the API
```

## Working on the mobile apps (Android / iOS)

Native apps are planned (roadmap phase 7) but **not started**; there is no `apps/android` or `apps/ios` yet. If you want to work on them:

1. **Open an issue first** with the "Mobile app" label or a "Feature request", saying which platform you are taking, so two people do not start the same app.
2. **Use the same API as the web app.** Everything goes through the HTTP API in `apps/api`; there is no separate mobile backend. Routes and request bodies are listed in [docs/runbooks/setup-and-verification.md](./docs/runbooks/setup-and-verification.md), and the handlers are in `apps/api/src/` (`auth.rs`, `attendance.rs`, `od.rs`, `reset.rs`).
3. **Auth:** `POST /auth/login` returns a token; send `Authorization: Bearer <token>` on every other request. Store the token in the platform's secure storage (Keychain / Android Keystore), not in plain preferences.
4. **Design:** the phone layout of the web app (`apps/web/src/`, everything outside `desktop/`) is the reference for screens and styles.
5. **Put the code in** `apps/android` (Gradle) or `apps/ios` (Xcode). Those folders sit outside the Cargo and pnpm workspaces ([docs/decisions/stack-and-build.md](./docs/decisions/stack-and-build.md)).
6. If the app needs an API change, open a separate pull request for the API with tests.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](./CONTRIBUTING.md) for setup, branch and commit rules, and what a pull request needs. Please follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

Found a security problem? Do not open a public issue; see [SECURITY.md](./SECURITY.md).

## Support

Questions or bugs: open an [issue](https://github.com/Dharshaneshwaran/College_ATM/issues), or email **supportrepo@ruroxz.in**.

## License

[GNU Affero General Public License v3.0](./LICENSE). If you run a modified version as a service for others, you must make your modified source available to its users under the same license.
