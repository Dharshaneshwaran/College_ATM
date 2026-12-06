# System overview

Status: **Proposed** unless marked otherwise. Stack choices marked Decided are in the stack doc.

## Components
```
React + Vite web app  --HTTPS/JSON-->  Rust API  -->  Neon PostgreSQL
(later: Android, iOS)
```
- Web, Android and iOS all use the same API.
- A single Rust service ("modular monolith"), not microservices. **Proposed.**
- Contract: an OpenAPI description kept in the repo so clients match the API. **Proposed.** Tooling not chosen.
- Geofence checks (later) should run on the server, since a phone cannot be trusted. **Proposed.**

## Backend modules (Proposed)
1. Identity: login for Student, Mentor, HOD. Auth method is **Open** (O-9).
2. OD: requests, approval steps, proof files.
3. Attendance: timetable, records, percentage, warning.
4. Import: Excel/CSV parsing and validation.
5. Notifications: Alerts tab. Delivery method is **Open**.
6. Audit: who changed what.

## Draft data model (Proposed, will change)
- `users` (role, register number or staff ID, department, year, section)
- `mentor_assignments` (mentor to mentees)
- `timetable_slots` (day, period number, start/end, class, subject)
- `attendance_records` (student, date, period, status, marked_by, method, nullable lat/lng/accuracy)
- `od_requests` (student, event fields, dates, time, reason, status)
- `od_approvals` (request, approver, level, decision, remarks, time)
- `od_attachments`
- `imports` (who, when, file, result)
- `notifications`

## Known unknowns
- File storage for OD proofs. Neon's docs menu lists an "Object Storage" product, but its free-plan terms were **not checked**. Verify before choosing. **Open** (O-13).
- Background jobs, and PDF OD letter generation. **Open.**
- Multi-college or single college. **Open** (O-10).
