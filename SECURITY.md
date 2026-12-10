# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report it privately, either:
- through GitHub: **Security → Report a vulnerability** on this repository, or
- by email to **supportrepo@ruroxz.in** with the subject "Security".

Include what you found, how to reproduce it, and what an attacker could do with it. You will get a reply, and a fix will be worked on before any details are made public.

## Scope

In scope: the API (`apps/api`), the web app (`apps/web`) and the deployment files in this repository.

Please only test against your own local setup. Do not test against the live app or other people's accounts.

## What is already tested

The live security tests and their results are in [docs/security.md](./docs/security.md), and can be re-run with `node security/attack.cjs`.
