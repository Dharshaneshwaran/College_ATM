## What and why

<!-- What does this change, and why? Link the issue: Closes #123 -->

## How I tested it

- [ ] `cargo test --workspace`
- [ ] `pnpm build` and `pnpm lint` (0 warnings)
- [ ] `node security/attack.cjs` (needed for changes to login, roles, OD approval or routes)
- [ ] Screenshots at phone and desktop width (UI changes)

## Checklist

- [ ] No secrets, `.env.local` or real personal data in the diff
- [ ] New database changes are a new migration (no edits to existing ones)
- [ ] Docs updated if behaviour or settings changed
