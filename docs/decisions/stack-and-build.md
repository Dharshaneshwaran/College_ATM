# Stack and build decisions

## Decided
| Area | Choice |
|---|---|
| Repository | Monorepo |
| Backend language | Rust |
| Web frontend | React + Vite |
| Database | PostgreSQL on **Neon** |
| Build / package model | **Option B**: native tools only (no Bazel) |
| Rust packages | **Cargo workspace** |
| Web packages | **pnpm workspace** |
| Mobile (after web) | Native Android and native iOS |
| Hosting | Free platforms. **Deferred**, to be chosen later. |
| Geofence | Later phase, after attendance works |

## Why Option B (no Bazel)
Verified against official docs:
- A Cargo workspace shares one `Cargo.lock` and one `target` directory across members, and runs commands across all members (`cargo check --workspace`). Source: Cargo Book, Workspaces.
- pnpm has built-in workspace support via `pnpm-workspace.yaml`, with a `workspace:` protocol that prevents accidental registry resolution of local packages. Source: pnpm.io/workspaces.
- Bazel pays off when duplicated work and implicit dependencies are measurable problems and the team can own a new build model. This project has one Rust backend and one web app, so that is not yet the case.
- Cargo.toml and pnpm-lock.yaml remain the source of truth, so Bazel can be added later without moving files (this is how the TMM project is set up).

## Known limits of Option B
1. No single build command across Rust and web, and no cross-language build cache.
2. A thin layer is needed to run both from one place. Decided: root pnpm scripts.

## Neon free plan (verified from neon.com docs, page dated 2026-12-01)
- 100 CU-hours per project per month, up to 2 CU autoscaling
- 1 GB storage per project, 5 GB network transfer
- 10 branches per project
- Compute **scales to zero after 5 minutes idle**, so the first request after idle is slower.

Plan limits can change. Re-check before launch.

## Also decided (2026-12-05)
- **Rust web framework: Axum** (with Tokio).
- **Database access: SQLx** (PostgreSQL).
- **Cross-language task layer: root pnpm scripts.** No `just`.

## SQLx migrations (read from official docs)
Sources: sqlx-cli README (github.com/launchbadge/sqlx), docs.rs `sqlx::migrate!` (sqlx 0.9.1).
- Install the CLI: `cargo install sqlx-cli`. Postgres-only and rustls variants exist (`--no-default-features --features ...`).
- All CLI commands need a database URL, from `--database-url` or `DATABASE_URL` in the environment or a `.env` file in the current directory.
- `sqlx migrate add <name>` creates `migrations/<timestamp>_<name>.sql`. `sqlx migrate run` applies pending ones. `sqlx migrate info` shows status. `--source <dir>` changes the directory.
- Reversible migrations: `sqlx migrate add -r <name>` creates `.up.sql` and `.down.sql`. Once one migration is reversible, the later ones are too. `sqlx migrate revert` undoes the last.
- `sqlx::migrate!()` embeds migrations in the binary. The path is relative to the directory containing `Cargo.toml` (default `./migrations`). Run with `.run(&pool).await`.
- **Windows line endings:** CRLF vs LF changes migration hashes across platforms. The docs recommend `.gitattributes` with `*.sql text eol=lf`. This repo does so.
- **Rebuild caveat:** adding a migration file without touching Rust code may not trigger a rebuild. Fix on stable Rust: a `build.rs` printing `cargo:rerun-if-changed=migrations` (`sqlx migrate build-script` generates it).
- `query!` macros need a live database at build time, or offline data from `cargo sqlx prepare`. We use plain `query` functions at first (as the Neon guide does), so no database is needed to build.
- Whether to run migrations from the CLI or at API startup is **not decided** (O-12).

## Mobile build (later phase)
Gradle for Android and Xcode for iOS, each outside the Cargo/pnpm workspaces. iOS builds need macOS.
