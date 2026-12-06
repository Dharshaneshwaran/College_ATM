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
