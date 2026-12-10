# Contributing

Thanks for helping. This guide covers setup, the rules for changes, and what a pull request needs.

## Before you start

- **Look for an existing issue**, or open one, before starting anything larger than a small fix. Say what you plan to do so work is not duplicated.
- **Mobile apps (Android / iOS):** read [Working on the mobile apps](./README.md#working-on-the-mobile-apps-android--ios) in the README first.
- **Open questions:** some rules are not decided yet (attendance percentage, Late / Half-day, who creates accounts). They are listed in [docs/open-questions.md](./docs/open-questions.md). Do not build them on a guess; ask in an issue.

## Setup

Follow [Quick start](./README.md#quick-start) in the README. Use your own database (a free Neon project), never a shared or production one.

## Making a change

1. Fork the repo and create a branch from `main`: `fix/<short-name>` or `feat/<short-name>`.
2. Keep the change focused on one thing.
3. Follow the existing style:
   - **Rust:** `cargo fmt`; no new compiler warnings.
   - **Web:** match the code around you; `pnpm lint` must show 0 warnings.
4. **Database changes:** add a new file with `sqlx migrate add <name>` in `apps/api`. **Never edit a migration that is already on `main`**: SQLx checks migration checksums and existing databases would fail to migrate.
5. **Tests:** add or update tests for behaviour you change (unit tests next to the code in `apps/api/src/`).
6. **Docs:** update `docs/` when you change behaviour, settings or commands.

## Checks (must pass before a pull request)

```bash
cargo test --workspace
pnpm build
pnpm lint
```

For changes to login, roles, OD approval or any route: also run the live security tests against a local API with test accounts (`@test.invalid` emails), see [docs/security.md](./docs/security.md):

```bash
node security/attack.cjs
```

## Commits and pull requests

- Write commit messages that say what changed and why, e.g. `OD: reject proof links that are not Google Drive`.
- In the pull request: what changed, why, how you tested it, and screenshots for UI changes (phone and desktop widths).
- One approval from a maintainer is needed to merge.

## Data and secrets

- **Never commit** `.env.local`, connection strings, API keys or tokens. `.env.example` holds names only.
- **Never commit real personal data** (student lists, emails, phone numbers). Use made-up data, and `@test.invalid` addresses for test accounts.
- The `private/` folder is git-ignored for local data files.

## Reporting bugs and asking for features

Use the issue templates. For security problems, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## License

By contributing, you agree that your contributions are licensed under the [AGPL-3.0](./LICENSE), the license of this project.
