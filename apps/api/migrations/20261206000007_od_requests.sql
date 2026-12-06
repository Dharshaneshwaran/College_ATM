-- OD workflow from the Figma file (Student -> Mentor -> HOD).
-- Proof (owner, 2026-12-06): the student uploads to Google Drive and pastes the link.
CREATE TABLE od_requests (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id  BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    event_title TEXT NOT NULL,
    event_type  TEXT NOT NULL,
    venue       TEXT NOT NULL,
    from_date   DATE NOT NULL,
    to_date     DATE NOT NULL CHECK (to_date >= from_date),
    period_from SMALLINT NOT NULL CHECK (period_from >= 1),
    period_to   SMALLINT NOT NULL,
    reason      TEXT NOT NULL,
    proof_url   TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'submitted'
                CHECK (status IN ('submitted', 'mentor_approved', 'approved', 'rejected', 'cancelled')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (period_to >= period_from)
);

CREATE INDEX od_requests_student_id_idx ON od_requests (student_id);
CREATE INDEX od_requests_status_idx ON od_requests (status);

-- One decision per level (mentor, hod) per request.
CREATE TABLE od_approvals (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id  BIGINT NOT NULL REFERENCES od_requests (id) ON DELETE CASCADE,
    approver_id BIGINT NOT NULL REFERENCES users (id),
    level       TEXT NOT NULL CHECK (level IN ('mentor', 'hod')),
    decision    TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
    remarks     TEXT,
    decided_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (request_id, level)
);
