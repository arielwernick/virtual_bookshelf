-- Drop users.password_hash and users.google_id (issue #269).
--
-- Since the Better Auth cutover (#267) passwords and Google ids live in
-- auth_accounts. The backfill (#266) copied every old value there, and since
-- PR #351 no code reads or writes these columns. Their constraint went in 009.
--
-- Rollout: deploy PR #351 first, then run this. Running it while older code
-- is live would break sign-up, which still wrote these columns.
--
-- Safety: before dropping anything, this stops (and the runner rolls back)
-- if any user has a password or Google id here that auth_accounts lacks.
-- That user could no longer sign in. Fix it by running the old backfill
-- from git history (lib/auth/backfill.ts, removed in PR #351), then retry.
--
-- The down file puts the columns back, filled from auth_accounts.

DO $$
DECLARE
  missing_password INTEGER := 0;
  missing_google INTEGER := 0;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'password_hash'
  ) THEN
    EXECUTE $q$
      SELECT COUNT(*) FROM users u
      WHERE u.password_hash IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM auth_accounts a
          WHERE a.user_id = u.id AND a.provider_id = 'credential' AND a.password IS NOT NULL
        )
    $q$ INTO missing_password;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'google_id'
  ) THEN
    EXECUTE $q$
      SELECT COUNT(*) FROM users u
      WHERE u.google_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM auth_accounts a
          WHERE a.user_id = u.id AND a.provider_id = 'google'
        )
    $q$ INTO missing_google;
  END IF;

  IF missing_password > 0 OR missing_google > 0 THEN
    RAISE EXCEPTION
      'Not dropping the old auth columns: % user(s) have a password and % a Google id that auth_accounts lacks. Backfill them first.',
      missing_password, missing_google;
  END IF;
END $$;

-- Dropping google_id also drops its UNIQUE constraint and idx_users_google_id.
DROP INDEX IF EXISTS idx_users_google_id;
ALTER TABLE users DROP COLUMN IF EXISTS password_hash;
ALTER TABLE users DROP COLUMN IF EXISTS google_id;
