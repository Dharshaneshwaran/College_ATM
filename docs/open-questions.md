# Open questions

Blocking = must be answered before the related build step.

| ID | Question | Blocks |
|---|---|---|
| O-1 | ~~Who marks attendance?~~ **Answered 2026-12-05 (confirmed again the same day): Mentor and HOD mark attendance.** Still open: can a mentor mark only their own mentees, and can the HOD mark any student in the department? Can students see but not edit? (Task layer is decided: root pnpm scripts.) | Attendance permissions |
| O-2 | Timetable: periods per day, timings, same for all years and sections? Loaded by import or entered? | Attendance, OD to period mapping |
| O-3 | Percentage denominator: which periods count as held; holidays and cancelled periods; overall only, or per subject too? **2026-12-05: owner will answer later.** | Attendance logic |
| O-4 | Extra statuses (Late, Half-day)? **2026-12-05: owner will answer later.** | Attendance logic |
| O-5 | Import: confirm mentor + HOD. What data is imported and in what columns? A sample Excel and CSV file is needed. | Import |
| O-6 | Warning behaviour: shown only to the student, or also sent to mentor/HOD? Any action at 75%? | Alerts, notifications |
| O-7 | If an OD is approved for periods already marked Absent, overwrite them? | OD to attendance link |
| O-8 | Does a mentor rejection end the request, or can the student resubmit? | OD workflow |
| O-9 | Login method: register number + password only (as in Figma)? Password reset? | Identity |
| O-10 | Single college or many? Is there existing student data (ERP) to import from? | Data model |
| O-11 | Team size and deadline? | Roadmap |
| O-12 | ~~Framework and DB library~~ **Answered: Axum + SQLx.** Still open: run migrations via CLI or at API startup? | Backend setup |
| O-13 | OD proof file storage and OD letter PDF: where, how? | OD module |
| O-14 | Geofence details (who is fenced, shape, spoofing, background tracking). | Later phase only |
