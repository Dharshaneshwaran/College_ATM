# Attendance module

Status: rules decided where marked; the rest is Open. Not yet in Figma.

## Decided
- Attendance is tracked **daily and per period**.
- The timetable is **fixed**.
- **OD = Present.** Configurable later (do not hard-code).
- **Warning when attendance < 75%.**
- Mentor and HOD can **import** data from **Excel (.xlsx) and CSV**.
- The system **calculates the percentage**.
- Geofence is added **after** this works. Phase-1 records must therefore leave room for it (see "Geofence readiness").

## Percentage (draft)
```
percentage = (periods Present + periods OD) / total periods held x 100
```
- This is the formula implied by "OD = present". The exact denominator is **Open** (O-3): which periods count as "held", and how holidays and cancelled periods are handled.
- Computed from records on read, not stored, so corrections cannot leave stale totals. (**Proposed**)
- Warning flag: `percentage < 75`. The 75 value is a setting, not a constant.
- Whether the percentage is overall, per subject, or both is **Open** (O-3).

## Statuses
Known: **Present**, **OD** (counted as present), **Absent**. Whether Late or Half-day exist is **Open** (O-4).

## Timetable
Fixed timetable. Open details (O-2): number of periods per day, period timings, whether it varies by year/section, and how it is loaded (import or entered).

## Who marks attendance
**Decided: Mentor and HOD mark attendance.** Students do not mark. Still open (O-1): whether a mentor is limited to their own mentees, whether the HOD can mark any student in the department, and whether per-period marking is done by the mentor even though they may not teach that period.

## Import (Excel + CSV)
- Allowed importers: Mentor, HOD (to be confirmed, see scope doc).
- What is imported (students, mentor mapping, timetable, attendance history) and the column layout: **Open (O-5).** A sample file is needed.
- Proposed rules, pending review:
  - Validate the whole file before saving anything. Reject with row-level error messages.
  - Import is all-or-nothing per file.
  - Record who imported and when.

## OD integration
When the HOD approves an OD, mark the student OD (counted present) for each period in the approved date/time range. Which periods a "full day" or time range covers depends on the fixed timetable. Behaviour if attendance was already marked Absent for those periods is **Open** (O-7).

## Geofence readiness (Proposed)
Each attendance record keeps a `method` field and nullable `latitude`, `longitude`, `accuracy`. Phase 1 leaves them empty. Geofence details (who is fenced, shape, spoofing, background tracking) are all **Open** and will get their own doc when that phase starts.
