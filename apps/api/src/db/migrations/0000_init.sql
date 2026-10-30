-- Orida phase 0 baseline schema
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE user_role AS ENUM ('customer','rider','admin');
CREATE TYPE rider_status AS ENUM ('pending','approved','suspended','rejected');
CREATE TYPE order_status AS ENUM ('searching','confirmed','in_transit','delivered','completed','cancelled','expired','disputed');
CREATE TYPE offer_status AS ENUM ('pending','accepted','rejected','countered','expired','withdrawn');
CREATE TYPE offer_by AS ENUM ('rider','customer');
CREATE TYPE payment_status AS ENUM ('initiated','pending_approval','succeeded','failed','expired');
CREATE TYPE ledger_entry_type AS ENUM ('topup','cash_topup','fee_accrual','fee_reversal','bonus','penalty','adjustment');
CREATE TYPE doc_type AS ENUM ('ghana_card','drivers_license','bike_registration','insurance','selfie');
CREATE TYPE package_size AS ENUM ('small','medium','large');
CREATE TYPE order_channel AS ENUM ('app','ussd','admin');
CREATE TYPE pickup_accuracy AS ENUM ('exact','landmark','area');
CREATE TYPE account_status AS ENUM ('active','restricted','blocked');

CREATE TABLE users (
  id             uuid PRIMARY KEY,
  phone_e164     text NOT NULL UNIQUE,
  full_name      text,
  role           user_role NOT NULL DEFAULT 'customer',
  avatar_url     text,
  push_token     text,
  momo_network   text,
  is_blocked     boolean NOT NULL DEFAULT false,
  strike_count   smallint NOT NULL DEFAULT 0,
  blocked_until  timestamptz,
  language       text NOT NULL DEFAULT 'en',
  signup_channel text NOT NULL DEFAULT 'app',
  rating_avg     numeric(3,2) NOT NULL DEFAULT 0,
  rating_count   integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX users_role_idx ON users (role);

CREATE TABLE otp_codes (
  id          uuid PRIMARY KEY,
  phone_e164  text NOT NULL,
  code_hash   text NOT NULL,
  attempts    smallint NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX otp_codes_phone_created_idx ON otp_codes (phone_e164, created_at DESC);

CREATE TABLE refresh_tokens (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  family_id   uuid NOT NULL,
  replaced_by uuid,
  device_id   text,
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);

CREATE TABLE idempotency_keys (
  id           uuid PRIMARY KEY,
  scope        text NOT NULL,
  key          text NOT NULL,
  request_hash text,
  status_code  integer,
  response     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  CONSTRAINT idempotency_keys_scope_key_uq UNIQUE (scope, key)
);

CREATE TABLE rider_profiles (
  user_id         uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  status          rider_status NOT NULL DEFAULT 'pending',
  is_online       boolean NOT NULL DEFAULT false,
  last_location   geography(Point,4326),
  last_seen_at    timestamptz,
  completed_count integer NOT NULL DEFAULT 0,
  cancel_count    integer NOT NULL DEFAULT 0,
  approved_by     uuid REFERENCES users(id),
  approved_at     timestamptz
);
CREATE INDEX rider_profiles_status_online_idx ON rider_profiles (status, is_online);
CREATE INDEX rider_online_geo_idx ON rider_profiles
  USING GIST (last_location) WHERE is_online AND status = 'approved';

CREATE TABLE vehicles (
  id         uuid PRIMARY KEY,
  rider_id   uuid NOT NULL REFERENCES rider_profiles(user_id) ON DELETE CASCADE,
  plate_no   text NOT NULL,
  make_model text,
  color      text,
  has_box    boolean NOT NULL DEFAULT false
);
CREATE INDEX vehicles_rider_idx ON vehicles (rider_id);

CREATE TABLE rider_documents (
  id          uuid PRIMARY KEY,
  rider_id    uuid NOT NULL REFERENCES rider_profiles(user_id) ON DELETE CASCADE,
  type        doc_type NOT NULL,
  storage_key text NOT NULL,
  verified    boolean NOT NULL DEFAULT false,
  expires_on  date,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rider_documents_rider_idx ON rider_documents (rider_id);

CREATE TABLE orders (
  id               uuid PRIMARY KEY,
  short_code       text NOT NULL UNIQUE,
  customer_id      uuid NOT NULL REFERENCES users(id),
  rider_id         uuid REFERENCES users(id),
  status           order_status NOT NULL DEFAULT 'searching',
  pickup_point     geography(Point,4326) NOT NULL,
  pickup_text      text NOT NULL,
  pickup_contact   text NOT NULL,
  dropoff_point    geography(Point,4326) NOT NULL,
  dropoff_text     text NOT NULL,
  receiver_name    text NOT NULL,
  receiver_phone   text NOT NULL,
  package_size     package_size NOT NULL,
  package_note     text,
  declared_value   bigint,
  distance_m       integer NOT NULL,
  min_price        bigint NOT NULL,
  max_price        bigint NOT NULL,
  proposed_price   bigint NOT NULL,
  agreed_price     bigint,
  platform_fee     bigint,
  payment_method_to_rider text,
  channel          order_channel NOT NULL DEFAULT 'app',
  pickup_accuracy  pickup_accuracy NOT NULL DEFAULT 'exact',
  auto_accept      boolean NOT NULL DEFAULT false,
  created_by       uuid REFERENCES users(id),
  delivery_otp_hash text,
  search_expires_at timestamptz NOT NULL,
  confirmed_at     timestamptz,
  picked_up_at     timestamptz,
  delivered_at     timestamptz,
  cancelled_at     timestamptz,
  cancelled_by     uuid REFERENCES users(id),
  cancel_reason    text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_price_in_range CHECK (proposed_price BETWEEN min_price AND max_price)
);
CREATE INDEX orders_customer_idx ON orders (customer_id, created_at DESC);
CREATE INDEX orders_rider_idx ON orders (rider_id, created_at DESC);
CREATE INDEX orders_searching_geo ON orders USING GIST (pickup_point) WHERE status = 'searching';
CREATE INDEX orders_status_idx ON orders (status);

CREATE TABLE order_events (
  id         bigserial PRIMARY KEY,
  order_id   uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  actor_id   uuid REFERENCES users(id),
  type       text NOT NULL,
  data       jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON order_events (order_id, id);

CREATE TABLE order_photos (
  id          uuid PRIMARY KEY,
  order_id    uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kind        text NOT NULL,
  storage_key text NOT NULL,
  taken_by    uuid NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_photos_order_idx ON order_photos (order_id);

CREATE TABLE offers (
  id              uuid PRIMARY KEY,
  order_id        uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rider_id        uuid NOT NULL REFERENCES users(id),
  parent_offer_id uuid REFERENCES offers(id),
  proposed_by     offer_by NOT NULL,
  round           smallint NOT NULL DEFAULT 1,
  price           bigint NOT NULL,
  eta_minutes     smallint,
  status          offer_status NOT NULL DEFAULT 'pending',
  expires_at      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX offers_order_idx ON offers (order_id, status);
CREATE UNIQUE INDEX one_open_offer_per_rider ON offers (order_id, rider_id) WHERE status = 'pending';

CREATE TABLE rider_accounts (
  rider_id       uuid PRIMARY KEY REFERENCES users(id),
  balance        bigint NOT NULL DEFAULT 0,
  credit_limit   bigint NOT NULL DEFAULT 0,
  status         account_status NOT NULL DEFAULT 'active',
  negative_since timestamptz,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rider_topups (
  id              uuid PRIMARY KEY,
  rider_id        uuid NOT NULL REFERENCES users(id),
  amount          bigint NOT NULL,
  currency        char(3) NOT NULL DEFAULT 'GHS',
  provider        text NOT NULL,
  provider_ref    text NOT NULL UNIQUE,
  provider_txn_id text,
  momo_network    text,
  momo_number     text,
  status          payment_status NOT NULL DEFAULT 'initiated',
  failure_reason  text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rider_topups_rider_idx ON rider_topups (rider_id, created_at DESC);
CREATE INDEX rider_topups_pending_idx ON rider_topups (status) WHERE status IN ('initiated','pending_approval');

CREATE TABLE ledger_entries (
  id              bigserial PRIMARY KEY,
  rider_id        uuid NOT NULL REFERENCES rider_accounts(rider_id),
  type            ledger_entry_type NOT NULL,
  amount          bigint NOT NULL,
  balance_after   bigint NOT NULL,
  order_id        uuid REFERENCES orders(id),
  topup_id        uuid REFERENCES rider_topups(id),
  idempotency_key text NOT NULL UNIQUE,
  note            text,
  created_by      uuid REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_entries_rider_idx ON ledger_entries (rider_id, id DESC);
CREATE UNIQUE INDEX one_fee_per_order ON ledger_entries (order_id) WHERE type = 'fee_accrual';
CREATE UNIQUE INDEX one_reversal_per_order ON ledger_entries (order_id) WHERE type = 'fee_reversal';

CREATE TABLE webhook_events (
  id           uuid PRIMARY KEY,
  provider     text NOT NULL,
  event_id     text NOT NULL,
  payload      jsonb NOT NULL,
  processed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT webhook_events_provider_event_uq UNIQUE (provider, event_id)
);

CREATE TABLE jobs (
  id           bigserial PRIMARY KEY,
  task         text NOT NULL,
  payload      jsonb NOT NULL DEFAULT '{}',
  run_at       timestamptz NOT NULL DEFAULT now(),
  priority     smallint NOT NULL DEFAULT 0,
  attempts     smallint NOT NULL DEFAULT 0,
  max_attempts smallint NOT NULL DEFAULT 3,
  job_key      text,
  locked_at    timestamptz,
  locked_by    text,
  last_error   text,
  failed_at    timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX jobs_key_live ON jobs (job_key) WHERE job_key IS NOT NULL AND failed_at IS NULL;
CREATE INDEX jobs_due ON jobs (priority DESC, run_at) WHERE failed_at IS NULL;
ALTER TABLE jobs SET (fillfactor = 70, autovacuum_vacuum_scale_factor = 0.02);

CREATE TABLE cron_state (
  task      text PRIMARY KEY,
  last_slot timestamptz NOT NULL
);

CREATE TABLE ussd_sessions (
  session_id    text PRIMARY KEY,
  provider      text NOT NULL,
  msisdn        text NOT NULL,
  state         text NOT NULL,
  data          jsonb NOT NULL DEFAULT '{}',
  seq           integer NOT NULL DEFAULT 0,
  last_response text,
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ussd_sessions_msisdn_idx ON ussd_sessions (msisdn, created_at DESC);

CREATE TABLE location_pings (
  id          bigserial PRIMARY KEY,
  order_id    uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rider_id    uuid NOT NULL REFERENCES users(id),
  point       geography(Point,4326) NOT NULL,
  speed_mps   real,
  accuracy_m  real,
  recorded_at timestamptz NOT NULL
);
CREATE INDEX location_pings_order_idx ON location_pings (order_id, recorded_at DESC);

CREATE TABLE ratings (
  id         uuid PRIMARY KEY,
  order_id   uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_user  uuid NOT NULL REFERENCES users(id),
  to_user    uuid NOT NULL REFERENCES users(id),
  stars      smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment    text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ratings_order_from_uq UNIQUE (order_id, from_user)
);

CREATE TABLE places (
  id         uuid PRIMARY KEY,
  osm_ref    text UNIQUE,
  name       text NOT NULL,
  alt_names  text[] NOT NULL DEFAULT '{}',
  category   text,
  point      geography(Point,4326) NOT NULL,
  area       text,
  source     text NOT NULL,
  locked     boolean NOT NULL DEFAULT false,
  use_count  integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX places_trgm ON places USING GIN (name gin_trgm_ops);
CREATE INDEX places_geo ON places USING GIST (point);

CREATE TABLE place_candidates (
  id             uuid PRIMARY KEY,
  label          text NOT NULL,
  point          geography(Point,4326) NOT NULL,
  order_count    integer NOT NULL,
  customer_count integer NOT NULL,
  status         text NOT NULL DEFAULT 'pending',
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE saved_places (
  id           uuid PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label        text NOT NULL,
  point        geography(Point,4326) NOT NULL,
  address_text text NOT NULL,
  landmark     text,
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_places_user_idx ON saved_places (user_id, last_used_at DESC);

CREATE TABLE app_config (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE disputes (
  id          uuid PRIMARY KEY,
  order_id    uuid NOT NULL REFERENCES orders(id),
  opened_by   uuid NOT NULL REFERENCES users(id),
  reason      text NOT NULL,
  status      text NOT NULL DEFAULT 'open',
  resolution  text,
  resolved_by uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX disputes_status_idx ON disputes (status);
