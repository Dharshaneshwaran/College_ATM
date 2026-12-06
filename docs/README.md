# College OD + Attendance System: Documentation

Status: **phase 1 done; phase 2 API done; phase 3 timetable + marking done** (see runbooks/setup-and-verification.md). No web screens yet.

A college app that has two modules:
1. **OD (On-Duty) management**: designed in Figma, 10 screens.
2. **Attendance**: daily and per-period. Not yet designed in Figma.

Geofence-based attendance is a **later phase**.

## Conventions used in these docs
| Label | Meaning |
|---|---|
| **Decided** | The project owner said it explicitly. |
| **From Figma** | Read directly from the Figma file (`OD-Form-App`). |
| **Proposed** | Suggested by the assistant. Not yet confirmed by the owner. |
| **Open** | A question with no answer yet. Listed in [open-questions.md](open-questions.md). |

## Index
| Doc | Purpose |
|---|---|
| [decisions/stack-and-build.md](decisions/stack-and-build.md) | Tech stack, package managers, build tooling, and why |
| [decisions/scope-and-roles.md](decisions/scope-and-roles.md) | Scope, roles, phases |
| [architecture/system-overview.md](architecture/system-overview.md) | Components, data flow, draft data model |
| [od/od-module.md](od/od-module.md) | OD workflow as designed in Figma |
| [attendance/attendance-module.md](attendance/attendance-module.md) | Attendance rules, percentage, import, warning |
| [project-structure.md](project-structure.md) | Planned repository layout |
| [runbooks/setup-and-verification.md](runbooks/setup-and-verification.md) | Versions installed, commands, verification results |
| [plans/roadmap.md](plans/roadmap.md) | Phase order and what each phase delivers |
| [open-questions.md](open-questions.md) | Everything still unanswered |
| [security.md](security.md) | Security tests, results, fixes, open risks |
| [runbooks/production.md](runbooks/production.md) | Deploy steps, environment variables, first accounts |
| [runbooks/render.md](runbooks/render.md) | Deploying the API on Render (Blueprint, self-ping, checks) |
| [runbooks/env.md](runbooks/env.md) | Production environment variables (Render, Vercel), DB migration record |

## Reference
Structure follows the TMM project docs at `D:\TMM\TMM\docs` (decisions, architecture, plans, runbooks). That project uses Bazel. **This project does not** (see the stack decision).
