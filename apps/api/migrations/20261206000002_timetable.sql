-- Fixed timetable (decided). Structure follows the owner's timetable image: one timetable per class.
CREATE TABLE classes (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    department     TEXT NOT NULL,
    branch_section TEXT NOT NULL,     -- e.g. 'AI&DS A'
    year_of_study  SMALLINT NOT NULL CHECK (year_of_study > 0),
    semester       SMALLINT NOT NULL CHECK (semester > 0),
    batch          TEXT NOT NULL,     -- e.g. '2026-2030'
    academic_year  TEXT NOT NULL,     -- e.g. '2026-27 (ODD)'
    hall           TEXT,
    effective_from DATE NOT NULL,
    UNIQUE (branch_section, academic_year, semester)
);

-- Numbered periods only. Breaks, lunch and the unnumbered 8.45-9.05 slot are not periods.
CREATE TABLE class_periods (
    class_id   BIGINT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
    period_no  SMALLINT NOT NULL CHECK (period_no > 0),
    start_time TIME NOT NULL,
    end_time   TIME NOT NULL CHECK (end_time > start_time),
    PRIMARY KEY (class_id, period_no)
);

-- day_of_week: ISO numbering, 1 = Monday ... 7 = Sunday.
CREATE TABLE timetable_slots (
    class_id    BIGINT NOT NULL,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    period_no   SMALLINT NOT NULL,
    subject     TEXT NOT NULL,     -- label exactly as printed on the timetable
    PRIMARY KEY (class_id, day_of_week, period_no),
    FOREIGN KEY (class_id, period_no) REFERENCES class_periods (class_id, period_no) ON DELETE CASCADE
);

-- Which class a student belongs to (one class per student).
CREATE TABLE class_students (
    student_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    class_id   BIGINT NOT NULL REFERENCES classes (id) ON DELETE CASCADE
);

CREATE INDEX class_students_class_id_idx ON class_students (class_id);
