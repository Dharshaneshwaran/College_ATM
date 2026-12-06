# Security review and tests

Date: 2026-12-06. Live tests: `node security/attack.cjs [group,...]` against the running API (`pnpm dev:api`), using only the `@test.invalid` test accounts. Groups: `auth`, `authz`, `idor`, `inject`, `input`, `headers`, `timing`, `brute`. The test list covers the OWASP Top 10 2025 and the problems most often found in AI-written apps (broken access control, IDOR, missing auth on API routes, injection, secrets in the client bundle, vulnerable dependencies, missing rate limits).

## Results

| Area | Test | Before | After fix |
|---|---|---|---|
| Dependencies | `pnpm audit` | No known vulnerabilities | same |
| Dependencies | `cargo audit` (249 crates) | 0 vulnerabilities; 1 warning: `chrono` 0.4.45 unmaintained (RUSTSEC-2026-0543), no fixed version exists | same (see Open) |
| Secrets | every commit in git history | only the `.env.example` placeholder | same |
| Secrets | built web bundle (`dist`) | no DB URL, Brevo key or Figma token | same |
| Auth | 16 protected routes × no / garbage / random / empty token | all 401 except `POST /auth/logout` with an unknown token: 200 | all 401 |
| Access control | student on staff routes (students list, attendance, marking) | 403 | same |
| Access control | student approves own OD; HOD skips mentor; mentor creates OD | 403 / 400 / 403 | same |
| Mass assignment | extra `status` / `student_id` in a new OD | ignored | same |
| IDOR | student 1 reads / cancels student 2's OD; list and filter | 404 / 400; only own rows | same |
| Injection | SQL in login email, status filter, class_id, OD text | rejected or stored as plain text; no error | same (all queries use bound parameters) |
| XSS | HTML in OD fields | stored as text; React escapes it on output | same |
| Proof link | `javascript:`, `data:`, `http:`, `drive.google.com.evil.com`, `drive.google.com@evil.com` | rejected | same |
| Input | 3 MB body | 413 | same |
| Input | 1 MB password | 400 after **1,892 ms** of Argon2 work (one request ties up a CPU) | 400 in **15 ms** (128-character limit) |
| Headers | `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Cache-Control: no-store` | **missing** | present, plus `Content-Security-Policy: default-src 'none'` |
| CORS | foreign `Origin`, preflight | no allow-origin | same |
| Enumeration | same error text for unknown email and wrong password | yes | same |
| Enumeration | response time, known vs unknown email | **1,375 ms vs 770 ms** (unknown skipped Argon2) | 1,254 ms vs 1,144 ms (unknown checks a dummy hash; the gap is network noise) |
| Brute force | 25 wrong passwords for one email | **all accepted** | sent in parallel: 9 checked, 16 got 429 |
| Email flooding | 12 forgot-password requests from one client | **all accepted** | 5 accepted, 7 got 429 |
| Code guessing | 15 reset-code guesses | **all checked** | 10 checked, 5 got 429 |

Final runs: auth + input + headers 18/18, authz + idor + inject 27/27, brute 3/3, timing pass. `cargo test`: 19 passed.

## Limits now in place (`apps/api/src/security.rs`)
| What | Limit |
|---|---|
| Login, per email (every attempt counts) | 10 per 15 min |
| Login, per client address | 50 per 15 min |
| Forgot password, per client address | 5 per 15 min |
| Reset code, per email / per client address | 10 / 20 per 15 min |
| Password length | 8 to 128 characters |

The counters are in memory: restarting the API clears them, and with more than one API process each has its own.

## Open (not fixed, needs a decision or happens at deployment)
- **Rotate the secrets** pasted into the chat: the Neon password, the Brevo API key and the Figma token.
- **`chrono` is unmaintained** (RUSTSEC-2026-0543). There is no fixed version; it is used through SQLx for dates and times. No vulnerability is reported. Re-check with `cargo audit` before launch.
- **Behind a reverse proxy**, every request arrives from the proxy address, so the per-address limits would apply to all users together. At deployment, read the client address from the proxy's header instead.
- **Email lockout**: anyone can lock an email out of login for 15 minutes by sending 10 wrong passwords. That is the cost of a per-email limit.
- **Login token in `localStorage`**: readable by any script on the page if an XSS bug ever appears. No XSS was found (React escapes output); an HttpOnly cookie would remove this risk.
- **HTTPS** is not set up locally; it must be on in production.
- Test OD requests named `SECTEST` were created under the test accounts; they go when the test data is deleted.
