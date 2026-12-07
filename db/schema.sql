-- Annapurna bookings schema. Safe to run repeatedly (npm run db:migrate).

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE SEQUENCE IF NOT EXISTS booking_ref_seq START 1001;

CREATE TABLE IF NOT EXISTS bookings (
  id              bigserial PRIMARY KEY,
  ref             text NOT NULL UNIQUE DEFAULT ('AN-' || nextval('booking_ref_seq')),
  phone           text NOT NULL,
  customer_name   text,
  car             text NOT NULL CHECK (car IN ('carens', 'seltos')),
  adults          int  NOT NULL CHECK (adults >= 1),
  children        int  NOT NULL DEFAULT 0 CHECK (children >= 0),
  start_date      date NOT NULL,
  end_date        date NOT NULL,
  pickup_location text NOT NULL,
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled')),
  notified_at     timestamptz,
  notify_error    text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_dates CHECK (end_date >= start_date),
  -- Carens: max 6 adults, 7 people in total. Seltos: max 4 people.
  CONSTRAINT car_capacity CHECK (
    (car = 'carens' AND adults <= 6 AND adults + children <= 7) OR
    (car = 'seltos' AND adults + children <= 4)
  ),
  -- The database itself refuses two confirmed bookings of the same car on overlapping dates
  CONSTRAINT no_double_booking EXCLUDE USING gist (
    car WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  ) WHERE (status = 'confirmed')
);

CREATE INDEX IF NOT EXISTS bookings_status_start_idx ON bookings (status, start_date);

-- Name of the dashboard user who last changed the status (added after the first release)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS updated_by text;

-- Test data from `npm run db:seed`: never sent WhatsApp messages, removed by `npm run db:seed -- --clear`
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;

-- Dashboard users: one super admin (the owner, created with `npm run super-admin -- create`),
-- plus the users they add, each with their own access to each module (below).
CREATE TABLE IF NOT EXISTS users (
  id              bigserial PRIMARY KEY,
  mobile          text NOT NULL UNIQUE CHECK (mobile ~ '^[6-9][0-9]{9}$'),
  name            text NOT NULL,
  role            text NOT NULL,
  password_hash   text NOT NULL,
  -- Increased on password change so existing sign-ins stop working
  session_version int  NOT NULL DEFAULT 1,
  created_by      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_login_at   timestamptz
);

-- Who last changed the user (e.g. reset their password) and when
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_by text;

-- Access per module (docs/access-and-demo-plan.md, Part 1), in place of the old Admin and Viewer roles: each user
-- has Printouts and Expense Tracker access, each 'write' (read & write), 'read' (read only) or 'none' (no access).
-- The role is only 'super_admin' (the owner: always full access) or 'user'.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD COLUMN IF NOT EXISTS print_access   text NOT NULL DEFAULT 'write';
ALTER TABLE users ADD COLUMN IF NOT EXISTS expense_access text NOT NULL DEFAULT 'write';

-- The old roles still work when something adds or changes a user with them (older scripts and tests): an 'admin'
-- becomes a user with read & write on both modules, a 'viewer' one with read only on both
CREATE OR REPLACE FUNCTION users_from_old_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.role IN ('admin', 'viewer') THEN
    NEW.print_access   := CASE NEW.role WHEN 'admin' THEN 'write' ELSE 'read' END;
    NEW.expense_access := NEW.print_access;
    NEW.role           := 'user';
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS users_from_old_role ON users;

CREATE TRIGGER users_from_old_role BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION users_from_old_role();

-- Moving from roles (only the first run finds any): the trigger above turns each admin and viewer into a user
UPDATE users SET role = role WHERE role IN ('admin', 'viewer');

ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('super_admin', 'user'));

-- Each module's access is one of the three; at least one module is open (a user with nothing to open can't be
-- saved); the super admin always has read & write on both
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_access_check;
ALTER TABLE users ADD CONSTRAINT users_access_check CHECK (
  print_access IN ('write', 'read', 'none')
  AND expense_access IN ('write', 'read', 'none')
  AND (print_access <> 'none' OR expense_access <> 'none')
  AND (role <> 'super_admin' OR (print_access = 'write' AND expense_access = 'write'))
);

-- The demo login (docs/access-and-demo-plan.md, Part 2): sees the sample database (SAMPLE_DATABASE_URL) and scripted
-- Assist, and can't be removed or changed from the app. Only SQL sets or clears it, so the app can't switch it off:
--   UPDATE users SET print_access = 'read', expense_access = 'read', sample_only = true WHERE mobile = '9999999999';
-- Never the super admin, and never read & write anywhere: it only looks.
ALTER TABLE users ADD COLUMN IF NOT EXISTS sample_only boolean NOT NULL DEFAULT false;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_sample_check;
ALTER TABLE users ADD CONSTRAINT users_sample_check CHECK (
  NOT sample_only OR (role = 'user' AND print_access <> 'write' AND expense_access <> 'write')
);

-- At most one super admin
CREATE UNIQUE INDEX IF NOT EXISTS users_one_super_admin ON users ((true)) WHERE role = 'super_admin';

-- The super admin can't be deleted or have their role changed, whatever the app does
CREATE OR REPLACE FUNCTION protect_super_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.role = 'super_admin' AND (TG_OP = 'DELETE' OR NEW.role <> 'super_admin') THEN
    RAISE EXCEPTION 'The super admin cannot be deleted or have their role changed'
      USING ERRCODE = 'P0001';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS protect_super_admin ON users;

CREATE TRIGGER protect_super_admin BEFORE UPDATE OR DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION protect_super_admin();

-- History of every change: who did what, when. Rows are only ever added, so deletions are recorded too.
CREATE TABLE IF NOT EXISTS activity_log (
  id           bigserial PRIMARY KEY,
  at           timestamptz NOT NULL DEFAULT now(),
  actor_name   text NOT NULL,
  actor_mobile text,
  -- e.g. booking.confirmed, user.created, enquiry.created
  action       text NOT NULL,
  -- e.g. AN-1004, or "Ravi Kumar (9876500001)"
  target       text,
  details      text
);

CREATE INDEX IF NOT EXISTS activity_log_at_idx ON activity_log (at DESC);

-- Where each customer is in the WhatsApp booking conversation
CREATE TABLE IF NOT EXISTS wa_sessions (
  phone      text PRIMARY KEY,
  step       text NOT NULL,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- WhatsApp message IDs already handled (Meta can deliver the same message twice)
CREATE TABLE IF NOT EXISTS processed_messages (
  id          text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);

-- Which part of the dashboard an activity entry belongs to: 'cars' (bookings), 'print' (printout orders),
-- 'expenses' (Expense Tracker) or 'users' (team changes). Older entries are all car bookings or user changes.
ALTER TABLE activity_log ADD COLUMN IF NOT EXISTS module text NOT NULL DEFAULT 'cars';
UPDATE activity_log SET module = 'users' WHERE action LIKE 'user.%' AND module <> 'users';
ALTER TABLE activity_log DROP CONSTRAINT IF EXISTS activity_log_module_check;
ALTER TABLE activity_log ADD CONSTRAINT activity_log_module_check CHECK (module IN ('cars', 'print', 'users', 'expenses'));
CREATE INDEX IF NOT EXISTS activity_log_module_at_idx ON activity_log (module, at DESC);

-- ---------- Printout: customers scan the QR code at the counter and upload documents ----------

CREATE SEQUENCE IF NOT EXISTS print_order_no_seq START 1001;

-- One customer submission: one or more files, shown at the counter by its order number
CREATE TABLE IF NOT EXISTS print_orders (
  id            bigserial PRIMARY KEY,
  order_no      text NOT NULL UNIQUE DEFAULT ('P-' || nextval('print_order_no_seq')),
  -- Random id in the customer's confirmation link (order numbers are easy to guess)
  public_id     text NOT NULL UNIQUE,
  customer_name text,
  phone         text CHECK (phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'),
  status        text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'printed', 'collected')),
  -- Keyed hash of the uploader's IP address, only used to limit how often one network can upload
  ip_hash       text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    text
);

CREATE INDEX IF NOT EXISTS print_orders_status_idx ON print_orders (status, created_at DESC);

-- Every upload slot handed out, used or not, so the files can be deleted after 3 days
CREATE TABLE IF NOT EXISTS print_uploads (
  storage_key  text PRIMARY KEY,
  content_type text NOT NULL,
  ip_hash      text,
  order_id     bigint REFERENCES print_orders (id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

CREATE INDEX IF NOT EXISTS print_uploads_cleanup_idx ON print_uploads (created_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS print_uploads_ip_idx ON print_uploads (ip_hash, created_at);

-- The files of an order, each with the customer's print options
CREATE TABLE IF NOT EXISTS print_files (
  id           bigserial PRIMARY KEY,
  order_id     bigint NOT NULL REFERENCES print_orders (id) ON DELETE CASCADE,
  position     int  NOT NULL,
  file_name    text NOT NULL,
  storage_key  text NOT NULL,
  content_type text NOT NULL,
  size_bytes   bigint NOT NULL,
  color        text NOT NULL CHECK (color IN ('bw', 'color')),
  sides        text NOT NULL CHECK (sides IN ('single', 'double')),
  copies       int  NOT NULL DEFAULT 1 CHECK (copies BETWEEN 1 AND 99),
  -- e.g. "1-3, 5"; NULL means all pages (always NULL for images)
  page_range   text,
  printed_count int NOT NULL DEFAULT 0,
  printed_at   timestamptz,
  printed_by   text,
  -- Set when the file is removed from storage (3 days after upload)
  deleted_at   timestamptz
);

CREATE INDEX IF NOT EXISTS print_files_order_idx ON print_files (order_id, position);

-- Who pressed "Delete files now" (NULL when the files were deleted automatically after 3 days)
ALTER TABLE print_files ADD COLUMN IF NOT EXISTS deleted_by text;

-- Files deleted with "Delete files now" before deleted_by existed: take the name from the activity log
UPDATE print_files f SET deleted_by = a.actor_name
FROM print_orders o, activity_log a
WHERE f.order_id = o.id AND f.deleted_by IS NULL AND f.deleted_at IS NOT NULL
  AND a.action = 'order.files_deleted' AND a.target = o.order_no
  AND a.at BETWEEN f.deleted_at - interval '2 minutes' AND f.deleted_at + interval '2 minutes';

-- Small app-wide switches, e.g. whether the print page accepts uploads
CREATE TABLE IF NOT EXISTS app_settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);

-- ---------- Expense Tracker: own vehicles, drivers, bookings, payments and running costs ----------
-- (Separate from the WhatsApp car bookings above.)

CREATE TABLE IF NOT EXISTS vehicles (
  id          bigserial PRIMARY KEY,
  name        text NOT NULL CHECK (length(name) BETWEEN 2 AND 60),
  -- Only cars for now
  kind        text NOT NULL DEFAULT 'car' CHECK (kind IN ('car')),
  -- Vehicles that have bookings are switched off instead of deleted, so old bookings keep their name
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text,
  updated_at  timestamptz,
  updated_by  text
);

CREATE UNIQUE INDEX IF NOT EXISTS vehicles_name_key ON vehicles (lower(name));

CREATE TABLE IF NOT EXISTS drivers (
  id          bigserial PRIMARY KEY,
  name        text NOT NULL CHECK (length(name) BETWEEN 2 AND 60),
  phone       text NOT NULL UNIQUE CHECK (phone ~ '^[6-9][0-9]{9}$'),
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text,
  updated_at  timestamptz,
  updated_by  text
);

CREATE SEQUENCE IF NOT EXISTS trip_no_seq START 1;

-- Booking numbers VB-0001, VB-0002, … (VB-10000 after VB-9999: never cut short)
CREATE OR REPLACE FUNCTION next_trip_no() RETURNS text LANGUAGE sql AS $$
  SELECT 'VB-' || lpad(n::text, greatest(4, length(n::text)), '0') FROM (SELECT nextval('trip_no_seq') AS n) s
$$;

-- One booking of a vehicle with a driver. "Upcoming", "on trip" and "completed" come from the dates.
CREATE TABLE IF NOT EXISTS trips (
  id              bigserial PRIMARY KEY,
  trip_no         text NOT NULL UNIQUE DEFAULT next_trip_no(),
  vehicle_id      bigint NOT NULL REFERENCES vehicles (id),
  driver_id       bigint NOT NULL REFERENCES drivers (id),
  customer_name   text NOT NULL,
  customer_phone  text NOT NULL CHECK (customer_phone ~ '^[6-9][0-9]{9}$'),
  start_date      date NOT NULL,
  end_date        date NOT NULL,
  pickup_state    text NOT NULL,
  pickup_city     text NOT NULL,
  drop_state      text NOT NULL,
  drop_city       text NOT NULL,
  -- Round trip: drop = pickup, and dest_* is where the vehicle went
  round_trip      boolean NOT NULL DEFAULT false,
  dest_state      text,
  dest_city       text,
  referrer_name   text,
  referrer_phone  text CHECK (referrer_phone IS NULL OR referrer_phone ~ '^[6-9][0-9]{9}$'),
  odometer_start  int CHECK (odometer_start >= 0),
  odometer_end    int,
  -- What the customer pays in total, and what the driver is owed for this booking
  total_amount    numeric(12, 2) CHECK (total_amount >= 0),
  driver_amount   numeric(12, 2) CHECK (driver_amount >= 0),
  notes           text,
  status          text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'cancelled')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      text,
  updated_at      timestamptz,
  updated_by      text,
  CONSTRAINT trips_dates CHECK (end_date >= start_date),
  CONSTRAINT trips_odometer CHECK (odometer_end IS NULL OR (odometer_start IS NOT NULL AND odometer_end >= odometer_start)),
  CONSTRAINT trips_destination CHECK (NOT round_trip OR (dest_state IS NOT NULL AND dest_city IS NOT NULL)),
  -- The database itself refuses two bookings of the same vehicle on overlapping days
  CONSTRAINT trips_no_overlap EXCLUDE USING gist (
    vehicle_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  ) WHERE (status = 'booked')
);

CREATE INDEX IF NOT EXISTS trips_dates_idx ON trips (start_date DESC);
CREATE INDEX IF NOT EXISTS trips_driver_idx ON trips (driver_id, start_date);

-- Money received from the customer, or paid to the driver, for a booking
CREATE TABLE IF NOT EXISTS trip_payments (
  id          bigserial PRIMARY KEY,
  trip_id     bigint NOT NULL REFERENCES trips (id),
  party       text NOT NULL CHECK (party IN ('customer', 'driver')),
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  method      text NOT NULL CHECK (method IN ('cash', 'upi', 'bank', 'other')),
  -- When the money changed hands (can be set to an earlier time than when it was recorded)
  paid_at     timestamptz NOT NULL,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text,
  -- Removed entries stay visible (crossed out), so the money history can't silently change
  deleted_at  timestamptz,
  deleted_by  text
);

CREATE INDEX IF NOT EXISTS trip_payments_trip_idx ON trip_payments (trip_id, paid_at);

-- Running costs of a vehicle: fuel filled, and repairs or servicing (engine oil, tyres…).
-- trip_id is set when fuel was filled for a booking.
CREATE TABLE IF NOT EXISTS vehicle_expenses (
  id          bigserial PRIMARY KEY,
  vehicle_id  bigint NOT NULL REFERENCES vehicles (id),
  trip_id     bigint REFERENCES trips (id),
  kind        text NOT NULL CHECK (kind IN ('fuel', 'repair')),
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  spent_on    date NOT NULL,
  -- Fuel: litres filled (optional). Repair: what was done.
  litres      numeric(8, 2) CHECK (litres > 0),
  description text,
  -- Repair: where it was done (typed by hand)
  shop_name   text,
  shop_state  text,
  shop_city   text,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text,
  deleted_at  timestamptz,
  deleted_by  text
);

CREATE INDEX IF NOT EXISTS vehicle_expenses_vehicle_idx ON vehicle_expenses (vehicle_id, spent_on DESC);
CREATE INDEX IF NOT EXISTS vehicle_expenses_trip_idx ON vehicle_expenses (trip_id) WHERE trip_id IS NOT NULL;

-- A booking's own history on its page
CREATE INDEX IF NOT EXISTS activity_log_target_idx ON activity_log (module, target);

-- Databases made before 4-digit numbers used 'VB-' || nextval(…) here
ALTER TABLE trips ALTER COLUMN trip_no SET DEFAULT next_trip_no();

-- Expense Tracker test data from `npm run db:seed-expenses` (removed again with `-- --clear`)
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;
ALTER TABLE trip_payments ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;
ALTER TABLE vehicle_expenses ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false;

-- Vehicle loan (EMI) and insurance details, kept on the vehicle
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS emi_amount numeric(12, 2) CHECK (emi_amount > 0);
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS emi_lender text;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS emi_day int CHECK (emi_day BETWEEN 1 AND 31);
-- First and last EMI months (stored as the 1st of the month)
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS emi_start date;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS emi_end date;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS insurance_company text;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS insurance_policy text;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS insurance_premium numeric(12, 2) CHECK (insurance_premium > 0);
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS insurance_from date;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS insurance_to date;

-- EMI and insurance payments, and FASTag recharges, are vehicle costs too; an EMI payment says which month it's for
ALTER TABLE vehicle_expenses DROP CONSTRAINT IF EXISTS vehicle_expenses_kind_check;
ALTER TABLE vehicle_expenses ADD CONSTRAINT vehicle_expenses_kind_check CHECK (kind IN ('fuel', 'repair', 'emi', 'insurance', 'fastag', 'other'));
ALTER TABLE vehicle_expenses ADD COLUMN IF NOT EXISTS period date;
-- One EMI payment per vehicle per month (a removed one doesn't count)
CREATE UNIQUE INDEX IF NOT EXISTS vehicle_expenses_emi_month ON vehicle_expenses (vehicle_id, period)
  WHERE kind = 'emi' AND deleted_at IS NULL;

-- Km travelled typed in directly, for bookings without odometer readings (used only when there are no readings)
ALTER TABLE trips ADD COLUMN IF NOT EXISTS km_direct int CHECK (km_direct BETWEEN 0 AND 999999);

-- A discount on the booking's total, in rupees, and why (optional). The customer pays total − discount. Only with a
-- total, and never more than it. Existing bookings have none, so their numbers don't change.
ALTER TABLE trips ADD COLUMN IF NOT EXISTS discount numeric(12, 2);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS discount_reason text;
ALTER TABLE trips DROP CONSTRAINT IF EXISTS trips_discount;
ALTER TABLE trips ADD CONSTRAINT trips_discount CHECK (
  discount IS NULL OR (discount > 0 AND total_amount IS NOT NULL AND discount <= total_amount)
);

-- Own use: the owner (the super admin) took the vehicle for themselves, with a driver or driving it themselves. The
-- customer is the owner (their name and mobile), nothing is charged, so there's no total, discount or referrer, and
-- the booking's costs (driver, fuel, other) are a loss. Without a driver there's nothing to pay a driver either.
-- Existing bookings aren't own use and all have a driver, so nothing about them changes.
ALTER TABLE trips ADD COLUMN IF NOT EXISTS own_use boolean NOT NULL DEFAULT false;
ALTER TABLE trips ALTER COLUMN driver_id DROP NOT NULL;
ALTER TABLE trips DROP CONSTRAINT IF EXISTS trips_own_use;
ALTER TABLE trips ADD CONSTRAINT trips_own_use CHECK (
  (driver_id IS NOT NULL OR own_use)
  AND (driver_id IS NOT NULL OR driver_amount IS NULL)
  AND (NOT own_use OR (total_amount IS NULL AND discount IS NULL AND referrer_name IS NULL AND referrer_phone IS NULL))
);

-- Payments that can't happen: from the customer on an own-use booking (the owner doesn't pay themselves), or to the
-- driver of a booking without one. The app never offers them; this refuses them whatever the app does.
CREATE OR REPLACE FUNCTION check_trip_payment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  t record;
BEGIN
  SELECT own_use, driver_id INTO t FROM trips WHERE id = NEW.trip_id;
  IF NEW.party = 'customer' AND t.own_use THEN
    RAISE EXCEPTION 'An own-use booking takes no payments from a customer' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.party = 'driver' AND t.driver_id IS NULL THEN
    RAISE EXCEPTION 'This booking has no driver to pay' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS check_trip_payment ON trip_payments;

CREATE TRIGGER check_trip_payment BEFORE INSERT ON trip_payments
  FOR EACH ROW EXECUTE FUNCTION check_trip_payment();

-- Fuel and a booking's other expenses (tolls, parking… named in description) belong to a booking;
-- repairs, FASTag, EMI and insurance belong to the vehicle alone
UPDATE vehicle_expenses SET trip_id = NULL WHERE kind NOT IN ('fuel', 'other') AND trip_id IS NOT NULL;
ALTER TABLE vehicle_expenses DROP CONSTRAINT IF EXISTS vehicle_expenses_trip_fuel_only;
ALTER TABLE vehicle_expenses DROP CONSTRAINT IF EXISTS vehicle_expenses_trip_kinds;
ALTER TABLE vehicle_expenses ADD CONSTRAINT vehicle_expenses_trip_kinds CHECK (
  (trip_id IS NULL OR kind IN ('fuel', 'other')) AND (kind <> 'other' OR (trip_id IS NOT NULL AND description IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS vehicle_expenses_kind_idx ON vehicle_expenses (kind, spent_on DESC);

-- ---------- Annapurna Assist (AI assistant) ----------

-- Questions each admin asked per day (India date), for the daily limit (lib/assistant/usage.ts)
CREATE TABLE IF NOT EXISTS assistant_usage (
  user_id   bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day       date   NOT NULL,
  questions int    NOT NULL DEFAULT 0 CHECK (questions >= 0),
  PRIMARY KEY (user_id, day)
);

-- Things the assistant prepared for an admin to confirm: a new booking now, a payment or fuel entry later
-- (lib/assistant/draftStore.ts). The checked values live here, on the server: the chat's card carries only the id,
-- so nothing the browser sends can change what gets saved. Only the admin who asked can confirm it, and only
-- until it expires.
CREATE TABLE IF NOT EXISTS assistant_drafts (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind         text        NOT NULL CHECK (kind IN ('booking', 'payment', 'fuel')),
  -- The checked values by the form's field names, exactly what Confirm will save
  fields       jsonb       NOT NULL,
  status       text        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  settled_at   timestamptz,
  -- After Confirm: what it became, e.g. the booking number "VB-0042"
  result       text,
  CHECK (expires_at > created_at),
  CHECK ((status = 'pending') = (settled_at IS NULL))
);
CREATE INDEX IF NOT EXISTS assistant_drafts_user_idx ON assistant_drafts (user_id, created_at DESC);
-- A discount on a booking (draft_discount) is a draft too
ALTER TABLE assistant_drafts DROP CONSTRAINT IF EXISTS assistant_drafts_kind_check;
ALTER TABLE assistant_drafts ADD CONSTRAINT assistant_drafts_kind_check CHECK (kind IN ('booking', 'payment', 'fuel', 'discount'));

-- Annapurna Assist's saved chats (Step 5, lib/assistant/chatStore.ts). Each admin sees only their own. The chat's
-- id is made by the browser (a random UUID, so the chat has its address from the first question); the server
-- creates the row for the signed-in admin and refuses an id that's someone else's.
CREATE TABLE IF NOT EXISTS assistant_chats (
  id          uuid        PRIMARY KEY,
  user_id     bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title       text        NOT NULL DEFAULT 'New chat' CHECK (length(title) BETWEEN 1 AND 80),
  -- false: the title is still the first question, cut short; true: Flash-Lite (5.5) or the admin (5.6) wrote it
  titled      boolean     NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  -- The last question or answer: the chat list is newest first
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistant_chats_user_idx ON assistant_chats (user_id, updated_at DESC);

-- Every question and answer, in order. An answer keeps what the chat showed with it, so an old chat opens as it was:
-- the tool chips (steps), the cards under it (tables, files, drafts), and the tools the model called (tool_calls,
-- the names and inputs it chose: what happened, for Step 8's evals). Draft cards get their status from
-- assistant_drafts when the chat is opened, so one confirmed later shows "Saved".
CREATE TABLE IF NOT EXISTS assistant_messages (
  id          bigserial   PRIMARY KEY,
  chat_id     uuid        NOT NULL REFERENCES assistant_chats (id) ON DELETE CASCADE,
  role        text        NOT NULL CHECK (role IN ('user', 'assistant')),
  text        text        NOT NULL,
  steps       jsonb,
  cards       jsonb,
  tool_calls  jsonb,
  voice       boolean     NOT NULL DEFAULT false,
  -- The reply was cut short with Stop
  stopped     boolean     NOT NULL DEFAULT false,
  -- Why the reply failed (shown in red; failed replies are never sent back to the model)
  error       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistant_messages_chat_idx ON assistant_messages (chat_id, id);

-- ---------- Annapurna Assist's help guides (Step 6, RAG) ----------
-- pgvector: a column type for embeddings (lists of numbers) and operators to compare them. Neon and the Docker image
-- (pgvector/pgvector) have it built in; PGlite loads it from @electric-sql/pglite-pgvector (lib/db.ts).
CREATE EXTENSION IF NOT EXISTS vector;

-- The guides in knowledge/*.md, split at their headings (one row per section), each with its embedding.
-- Filled by `npm run kb:ingest` (scripts/kb-ingest.ts), never by the app. Not business data: the same help text for
-- everyone, so no user_id.
CREATE TABLE IF NOT EXISTS kb_chunks (
  id          bigserial    PRIMARY KEY,
  -- The file it came from, e.g. 'fuel-and-expenses.md', and the guide's title (its "# " heading)
  source      text         NOT NULL,
  guide       text         NOT NULL,
  -- The section's heading ("## …"), and where it is in the file (0, 1, 2…), to show sections in order
  section     text         NOT NULL,
  position    int          NOT NULL,
  -- What was embedded: the guide and section titles, then the section's text
  text        text         NOT NULL,
  -- A fingerprint of the text and the embedding settings: an unchanged section isn't embedded again (6.6)
  hash        text         NOT NULL UNIQUE,
  -- 768 numbers from gemini-embedding-2 (lib/assistant/kb/embeddings.ts, DIMENSIONS)
  embedding   vector(768)  NOT NULL,
  created_at  timestamptz  NOT NULL DEFAULT now()
);
-- 6.8: an HNSW index for the vector search (ORDER BY embedding <=> question). Without an index Postgres compares the
-- question with every row: exact, and fine for a few hundred sections. HNSW ("hierarchical navigable small world")
-- links each vector to a few near neighbours in layers, like express and local trains: the search hops from far
-- to near and checks only a small part of the table. It's approximate (it can, rarely, miss the true closest
-- match) but stays fast at millions of rows. vector_cosine_ops: built for <=>, the cosine distance we sort by.
-- With so few rows Postgres usually still reads the whole table (it's quicker); the index is ready for when it grows.
CREATE INDEX IF NOT EXISTS kb_chunks_embedding_idx ON kb_chunks USING hnsw (embedding vector_cosine_ops);
-- 6.13: keyword search next to the vector search (hybrid). Postgres's own full-text search: to_tsvector turns the
-- text into its words' stems ("recording" → "record"), without common words; a GIN index finds the rows that have
-- a word. Generated: Postgres keeps it in step with `text` by itself. English stemming, so it can't help the Telugu
-- or Hindi questions; the vector search still finds those.
ALTER TABLE kb_chunks ADD COLUMN IF NOT EXISTS words tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED;
CREATE INDEX IF NOT EXISTS kb_chunks_words_idx ON kb_chunks USING gin (words);

-- ---------- Annapurna Assist's usage log (Step 8) ----------
-- One row per question: every model call it made (the off-topic check, the answer's turns, the chat title), the
-- tokens each used, and how long it took. What a question would cost on a paid model is worked out from these when
-- the usage page shows them (lib/assistant/prices.ts), so a price change never needs the rows rewritten.
CREATE TABLE IF NOT EXISTS assistant_requests (
  id             bigserial   PRIMARY KEY,
  user_id        bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- Kept when the chat is deleted: the tokens were still used
  chat_id        uuid        REFERENCES assistant_chats (id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  -- answered; off_topic (the check said no, so the main model never ran); stopped (Stop pressed); failed
  outcome        text        NOT NULL CHECK (outcome IN ('answered', 'off_topic', 'stopped', 'failed')),
  -- The model that answered (ASSISTANT_MODEL), and every call: [{ "model", "purpose", "input", "output", "cached", "thinking" }]
  model          text        NOT NULL,
  calls          jsonb       NOT NULL DEFAULT '[]',
  -- Totals over the calls, for quick sums. output includes thinking (it's billed as output).
  input_tokens   int         NOT NULL DEFAULT 0,
  output_tokens  int         NOT NULL DEFAULT 0,
  cached_tokens  int         NOT NULL DEFAULT 0,
  -- The tools the model called, by name, in order
  tools          text[]      NOT NULL DEFAULT '{}',
  -- Milliseconds from the question arriving to the first word of the answer, and to its end
  first_text_ms  int,
  total_ms       int         NOT NULL
);
CREATE INDEX IF NOT EXISTS assistant_requests_time_idx ON assistant_requests (created_at DESC);
