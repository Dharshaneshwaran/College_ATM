-- Course list printed below the AI&DS A, I year timetable (owner's second image, 2026-12-06).
-- All text is stored exactly as printed, including spelling, spacing and staff designations.
-- Courses are NOT linked to timetable cells: the sheet does not say which "Python" / "WAD"
-- periods are theory and which are lab, so that link is left open (see O-16).
CREATE TABLE courses (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_id         BIGINT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
    sort_order       SMALLINT NOT NULL,
    category         TEXT NOT NULL CHECK (category IN ('course', 'others')), -- "Others" block on the sheet
    course_code      TEXT,          -- empty for the "Others" rows
    course_name      TEXT NOT NULL,
    hours_per_week   SMALLINT NOT NULL CHECK (hours_per_week > 0),
    staff_in_charge  TEXT NOT NULL,
    supporting_staff TEXT,          -- "Tutorial / Supporting Staff" column
    UNIQUE (class_id, sort_order)
);

INSERT INTO courses (class_id, sort_order, category, course_code, course_name, hours_per_week, staff_in_charge, supporting_staff)
SELECT c.id, v.sort_order, v.category, v.course_code, v.course_name, v.hours, v.staff, v.support
FROM classes c,
     (VALUES
        (1,  'course', '23CST110', 'Web Application Development I(WAD)',                         5, 'Ms.R.Ramya AP/ MCA', NULL),
        (2,  'course', '23ITT110', 'Programming for Problem Solving I(Python)',                  5, 'Mrs.P.Sangeetha AP/ CSE', NULL),
        (3,  'course', '23MAT104', 'Mathematics for Computer Science(Maths)',                    6, 'Mrs.S.Yasodha AP/ Maths', NULL),
        (4,  'course', '23GET110', 'Quantitative Aptitude(QA)',                                  4, 'Dr.Gayathiri AP/Chem, Ms.Malathy AP/ Maths', NULL),
        (5,  'course', '23ENT102', 'Technical English for Engineers (ENG)',                      4, 'Mrs.Vanitja AP/ Eng', NULL),
        (6,  'course', '23GEB106', 'Design Thinking using Generative AI(DT&AI)',                 4, 'Dr.R.K.Shankaranarayanan AP/Chem, Dr.D.SathyaAP/ Chem', NULL),
        (7,  'course', '23ITP110', 'Programming for Problem Solving I Laboratory (Python lab)',  3, 'Mrs.P.Sangeetha AP/ CSE, Mr R.RajinighanthAP/CSE', NULL),
        (8,  'course', '23CSP110', 'Web Application Development I Laboratory',                   3, 'Ms.S.Ramya AP/ MCA, Dr.Sangeetha/HoD/CSE', NULL),
        (9,  'course', '23GET103', 'Heritage of Tamil(HT)',                                      1, 'Dr.N.S.GayathiriAP/Chem', NULL),
        (10, 'others', NULL,       'Physical Education (P.E.T)',                                 1, 'Mr.Vellimalai', NULL),
        (11, 'others', NULL,       'Mentor',                                                     2, 'Dr.Gayathiri AP/Chem', 'Dr.SathyaAP/ Chem'),
        (12, 'others', NULL,       'GD',                                                         2, 'Dr.Gayathiri AP/Chem', 'Dr.SathyaAP/ Chem'),
        (13, 'others', NULL,       'Library',                                                    1, 'Dr.Shynee martin /Chief Librarian', 'Dr.Gayathiri AP/Chem'),
        (14, 'others', NULL,       'HOD Hour',                                                   1, 'Dr.P.Ganeshkumar HoD/Chem', NULL)
     ) AS v (sort_order, category, course_code, course_name, hours, staff, support)
WHERE c.branch_section = 'AI&DS A' AND c.academic_year = '2026-27 (ODD)' AND c.semester = 1;
