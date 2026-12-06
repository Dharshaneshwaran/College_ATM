-- Identity (phase 2). Decided: roles Student, Mentor, HOD (no admin); login with email + password.
CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         TEXT NOT NULL,
    password_hash TEXT NOT NULL, -- Argon2id PHC string, never the plain password
    role          TEXT NOT NULL CHECK (role IN ('student', 'mentor', 'hod')),
    full_name     TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One account per email, case-insensitive.
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

-- Login sessions. Only the SHA-256 of the token is stored, so a database leak does not leak live tokens.
CREATE TABLE sessions (
    token_hash BYTEA PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);
