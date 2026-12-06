# Planned repository layout

Status: **Created.** Android and iOS folders and `crates/` do not exist yet. Folders are added only when they have real contents.

```
collageattdence/
  Cargo.toml            Cargo workspace root
  Cargo.lock
  package.json          root pnpm scripts (decided task layer)
  pnpm-workspace.yaml   pnpm workspace (apps/web, packages/*)
  pnpm-lock.yaml
  apps/
    api/                Rust backend
    web/                React + Vite
    android/            later (Gradle)
    ios/                later (Xcode)
  crates/               Rust libraries, only if the backend needs splitting
  docs/                 this folder
```

Android and iOS sit outside the Cargo and pnpm workspaces and use their own build tools.

## Not decided
- Whether `crates/` is needed at all in phase 1.
- Where the OpenAPI file lives.
- Lint/format/test tools and CI.
