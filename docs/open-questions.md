# Open questions

Blocking = must be answered before the related build step.

| ID | Question | Blocks |
|---|---|---|
| O-1 | ~~Who marks attendance?~~ **Answered 2026-12-05: Mentor and HOD mark attendance, and a mentor can mark all students (not only mentees). HOD can also mark.** Still open: can students see their own attendance? (Task layer is decided: root pnpm scripts.) | Attendance permissions |
| O-2 | ~~Timetable~~ **Answered 2026-12-05 with the AI&DS A, I year timetable image: 7 periods, Mon-Sat, timings stored.** Still open: timetables for other classes (and are timings the same?), how they are loaded (import or entry), and whether the unnumbered 8.45-9.05 slot (Yoga/Meditation) needs attendance. | Attendance, OD to period mapping |
| O-3 | Percentage denominator: which periods count as held; holidays and cancelled periods; overall only, or per subject too? **2026-12-05: owner will answer later.** | Attendance logic |
| O-4 | Extra statuses (Late, Half-day)? **2026-12-05: owner will answer later.** | Attendance logic |
| O-5 | Import: confirm mentor + HOD. What data is imported and in what columns? A sample Excel and CSV file is needed. | Import |
| O-6 | Warning behaviour: shown only to the student, or also sent to mentor/HOD? Any action at 75%? | Alerts, notifications |
| O-7 | If an OD is approved for periods already marked Absent, overwrite them? **Not answered. Built for now (2026-12-06): yes, HOD approval overwrites to OD. One SQL statement in apps/api/src/od.rs (MARK_OD_SQL) to change.** | OD to attendance link |
| O-8 | Does a mentor rejection end the request, or can the student resubmit? **Not answered. Built for now: rejection ends it; the student submits a new request. Any mentor can review any request (no mentor-mentee mapping yet).** | OD workflow |
| O-9 | ~~Login method~~ **Answered 2026-12-05: email + password** (differs from Figma, which shows register number). Still open: password reset; how long a login lasts (set to 7 days for now). | Identity |
| O-10 | Single college or many? Is there existing student data (ERP) to import from? | Data model |
| O-11 | Team size and deadline? | Roadmap |
| O-12 | ~~Framework and DB library~~ **Answered: Axum + SQLx, Neon for the DB.** Still open: run migrations via CLI or at API startup? For now they run manually with pnpm db:migrate; the API does not run them. | Backend setup |
| O-13 | ~~OD proof storage~~ **Answered 2026-12-06: student uploads to Google Drive and pastes the link** (only https drive.google.com / docs.google.com accepted). Still open: OD letter PDF. | OD module |
| O-14 | Geofence details (who is fenced, shape, spoofing, background tracking). | Later phase only |
| O-15 | How are accounts created? There is no sign-up screen and no admin. For now only the pnpm user:create command creates them. Should mentors/HOD create students, or import them (O-5)? | Real use of login |
| O-16 | The timetable uses abbreviations (WAD, PT, QA, QAP, GD, DT & AI). The course-name and staff table below it was cut off in the image. Full names and staff are needed to show subjects properly. | Subject display, per-subject % |
