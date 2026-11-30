-- MVP core additions: channel hooks, ledger immutability, and supporting indexes.

ALTER TYPE order_channel ADD VALUE IF NOT EXISTS 'business';
ALTER TYPE order_channel ADD VALUE IF NOT EXISTS 'api';

ALTER TABLE orders ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS external_ref text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS batch_id uuid;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS dispatch_mode text NOT NULL DEFAULT 'broadcast';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS scheduled_for timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payer text NOT NULL DEFAULT 'sender';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS quote_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_dispatch_mode_check'
  ) THEN
    ALTER TABLE orders
      ADD CONSTRAINT orders_dispatch_mode_check
      CHECK (dispatch_mode IN ('broadcast', 'sequential'));
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_payer_check'
  ) THEN
    ALTER TABLE orders
      ADD CONSTRAINT orders_payer_check
      CHECK (payer IN ('sender', 'receiver'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS orders_active_customer_idx
  ON orders (customer_id)
  WHERE status IN ('searching', 'confirmed', 'in_transit');

CREATE INDEX IF NOT EXISTS orders_active_rider_idx
  ON orders (rider_id)
  WHERE rider_id IS NOT NULL AND status IN ('confirmed', 'in_transit');

CREATE INDEX IF NOT EXISTS orders_organization_idx
  ON orders (organization_id, created_at DESC)
  WHERE organization_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idempotency_keys_expires_idx ON idempotency_keys (expires_at);
CREATE INDEX IF NOT EXISTS location_pings_recorded_idx ON location_pings (recorded_at);
CREATE INDEX IF NOT EXISTS ratings_to_user_idx ON ratings (to_user);
CREATE INDEX IF NOT EXISTS disputes_order_idx ON disputes (order_id);

CREATE OR REPLACE FUNCTION ledger_entries_immutable() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'ledger_entries is append-only';
END
$fn$;

DROP TRIGGER IF EXISTS ledger_entries_no_update ON ledger_entries;
CREATE TRIGGER ledger_entries_no_update
  BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION ledger_entries_immutable();
