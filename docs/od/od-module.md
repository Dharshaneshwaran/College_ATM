# OD module (From Figma)

Source: Figma file `OD-Form-App` (key `NlivdTHQppp30akxhhPaki`), page "OD Form App", 10 screens at 390×844.

## Screens
| Role | Screen | Contents |
|---|---|---|
| Student | 1 Login | Role tabs, register number, password, forgot password |
| Student | 2 Home | Counts (pending / approved / total), profile (register no., department, year/section, phone, attendance %), mentor and HOD cards, New OD button, recent requests |
| Student | 3 New OD Request | Prefilled student details; event title, type, venue; from/to date; time period; reason; proof upload (PDF/JPG/PNG, up to 5 MB); approval route; submit |
| Student | 4 Request Status | Request ID (e.g. OD-2026-0187), "Step 2 of 4", timeline, cancel |
| Mentor | 1 Dashboard | Counts (pending / approved / rejected), staff ID, department, mentees assigned, academic year, pending list with sort |
| Mentor | 2 Review | Student record (attendance, CGPA, ODs this sem, arrears), OD details, proof, remarks, Approve / Reject |
| HOD | 1 Dashboard | Counts (awaiting / approved / rejected), department totals (students, mentors, on OD today), mentor list, approval queue |
| HOD | 2 Review | Same student record, mentor recommendation and remarks, HOD remarks, Approve / Reject |
| All | Bottom nav | Home, Requests, Alerts, Profile (Alerts and Profile not designed) |

## Workflow (as shown in the timeline)
1. Student submits.
2. Mentor approves or rejects, with optional remarks.
3. HOD approves or rejects, with optional remarks.
4. OD letter issued after HOD approval.
Student can cancel a request.

States implied by the design: submitted, mentor-approved, HOD-approved, rejected, cancelled. Whether a mentor rejection ends the flow is **Open**. See O-8.

## Link to attendance
On HOD approval, the student is marked **Present** for the approved dates and periods (owner decision: OD = present). Details in the attendance doc.
