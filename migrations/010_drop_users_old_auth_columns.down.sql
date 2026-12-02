-- Undo 010: put users.password_hash and users.google_id back, filled from
-- auth_accounts, so the code from before PR #351 works again. The
-- users_auth_method constraint stays dropped, as 009 left it.

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(100);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_google_id_key') THEN
    ALTER TABLE users ADD CONSTRAINT users_google_id_key UNIQUE (google_id);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);

UPDATE users u SET password_hash = a.password
FROM auth_accounts a
WHERE a.user_id = u.id AND a.provider_id = 'credential' AND u.password_hash IS NULL;

UPDATE users u SET google_id = a.account_id
FROM auth_accounts a
WHERE a.user_id = u.id AND a.provider_id = 'google' AND u.google_id IS NULL;
