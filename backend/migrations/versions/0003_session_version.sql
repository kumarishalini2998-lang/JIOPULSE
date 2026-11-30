-- Token generation changes invalidate all older bearer sessions after reset.
ALTER TABLE users ADD COLUMN session_version integer NOT NULL DEFAULT 0;
