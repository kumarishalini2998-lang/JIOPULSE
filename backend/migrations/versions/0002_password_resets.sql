-- Apply after baseline; reset challenges are persisted as digests, never plaintext tokens.
CREATE TABLE password_resets (
 token_hash varchar(64) PRIMARY KEY,
 user_id varchar(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 password_fingerprint varchar(64) NOT NULL,
 expires_at timestamp NOT NULL,
 created_at timestamp NOT NULL,
 consumed_at timestamp
);
CREATE INDEX ix_password_resets_user_id ON password_resets(user_id);
