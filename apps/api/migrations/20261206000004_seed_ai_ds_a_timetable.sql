-- Data transcribed from the owner's timetable image (2026-12-05):
-- "DEPARTMENT OF ARTIFICIAL INTELLIGENCE AND DATA SCIENCE, CLASS TIMETABLE - I Year",
-- Academic Year 2026-27 (ODD), AI&DS A / I SEM / Batch 2026-2030, Hall IB005, w.e.f. 21.09.2026.
-- Subject labels are kept exactly as printed (abbreviations not expanded).
-- Times on the sheet have no am/pm; afternoon periods (1.10 onwards) are stored as 13:10 etc.
-- Merged cells (e.g. Monday periods 2-3 "Python") are stored as one row per period.

INSERT INTO classes (department, branch_section, year_of_study, semester, batch, academic_year, hall, effective_from)
VALUES ('Artificial Intelligence and Data Science', 'AI&DS A', 1, 1, '2026-2030', '2026-27 (ODD)', 'IB005', '2026-09-21');

INSERT INTO class_periods (class_id, period_no, start_time, end_time)
SELECT c.id, v.period_no, v.start_time::time, v.end_time::time
FROM classes c,
     (VALUES (1, '09:05', '10:00'),
             (2, '10:25', '11:20'),
             (3, '11:20', '12:15'),
             (4, '13:10', '14:00'),
             (5, '14:00', '14:45'),
             (6, '15:00', '15:45'),
             (7, '15:45', '16:30')) AS v (period_no, start_time, end_time)
WHERE c.branch_section = 'AI&DS A' AND c.academic_year = '2026-27 (ODD)' AND c.semester = 1;

INSERT INTO timetable_slots (class_id, day_of_week, period_no, subject)
SELECT c.id, v.day_of_week, v.period_no, v.subject
FROM classes c,
     (VALUES
        -- MON
        (1, 1, 'Maths'), (1, 2, 'Python'), (1, 3, 'Python'), (1, 4, 'WAD'), (1, 5, 'WAD'), (1, 6, 'QA'), (1, 7, 'QA'),
        -- TUES
        (2, 1, 'Maths'), (2, 2, 'PT'), (2, 3, 'Python'), (2, 4, 'Python'), (2, 5, 'Python'), (2, 6, 'GD'), (2, 7, 'WAD'),
        -- WED
        (3, 1, 'Eng'), (3, 2, 'Python'), (3, 3, 'Python'), (3, 4, 'Maths'), (3, 5, 'Python'), (3, 6, 'DT & AI'), (3, 7, 'DT & AI'),
        -- THUR
        (4, 1, 'QA'), (4, 2, 'WAD'), (4, 3, 'Eng'), (4, 4, 'Maths'), (4, 5, 'Mentor'), (4, 6, 'WAD'), (4, 7, 'DT & AI'),
        -- FRI
        (5, 1, 'DT & AI'), (5, 2, 'Eng'), (5, 3, 'QAP'), (5, 4, 'HOD'), (5, 5, 'WAD'), (5, 6, 'WAD'), (5, 7, 'Maths'),
        -- SAT
        (6, 1, 'WAD'), (6, 2, 'Maths'), (6, 3, 'GD'), (6, 4, 'Library'), (6, 5, 'Tamil'), (6, 6, 'Eng'), (6, 7, 'Mentor')
     ) AS v (day_of_week, period_no, subject)
WHERE c.branch_section = 'AI&DS A' AND c.academic_year = '2026-27 (ODD)' AND c.semester = 1;
