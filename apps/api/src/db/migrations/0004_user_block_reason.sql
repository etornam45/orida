-- Why an admin blocked an account. Cleared when the account is unblocked.

ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked_reason text;
