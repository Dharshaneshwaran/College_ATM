-- Forgot password (owner, 2026-12-06): one-time code sent by email through Brevo,
-- valid for 30 seconds, then deleted. Only a hash of the code is stored.
CREATE TABLE password_reset_otps (
    user_id    BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE, -- one live code per user
    code_hash  BYTEA NOT NULL,
    attempts   SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX password_reset_otps_expires_at_idx ON password_reset_otps (expires_at);
