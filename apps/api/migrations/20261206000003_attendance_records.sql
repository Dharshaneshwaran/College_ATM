-- Per-period attendance (decided: daily and per period; Mentor and HOD mark).
-- Known statuses: present, absent, od. Late / Half-day: owner will decide later (O-4), so the
-- CHECK constraint is the single place to extend.
CREATE TABLE attendance_records (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id  BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    class_id    BIGINT NOT NULL,
    date        DATE NOT NULL,
    period_no   SMALLINT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('present', 'absent', 'od')),
    marked_by   BIGINT NOT NULL REFERENCES users (id),
    marked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Geofence readiness: phase 1 only uses 'manual' and leaves the location columns empty.
    method      TEXT NOT NULL DEFAULT 'manual' CHECK (method IN ('manual')),
    latitude    DOUBLE PRECISION,
    longitude   DOUBLE PRECISION,
    accuracy_m  DOUBLE PRECISION,
    UNIQUE (student_id, date, period_no),
    FOREIGN KEY (class_id, period_no) REFERENCES class_periods (class_id, period_no)
);

CREATE INDEX attendance_records_class_date_idx ON attendance_records (class_id, date);
