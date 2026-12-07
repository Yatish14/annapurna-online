// Prepares the database for the automated tests (playwright.config.ts runs this before the test server starts):
// a fresh PGlite database in .data/pglite-test, the tables, and one sign-in for each role.
// Never touches the Docker database or Neon: it refuses unless DATABASE_URL is the PGlite test folder.
import { randomBytes, scryptSync } from "node:crypto";
import { rmSync } from "node:fs";
import { connect, schemaSql } from "./db.mjs";

export const TEST_DB = "pglite:./.data/pglite-test";

if (process.env.DATABASE_URL !== TEST_DB) {
  console.error(`✗ Refusing to reset the database: DATABASE_URL must be ${TEST_DB} for the tests.`);
  process.exit(1);
}

/** Same format as lib/auth.ts and scripts/super-admin.mjs */
function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}

// The sign-ins the tests use (tests/users.ts has the same numbers). Test data only: never real people.
const USERS = [
  { mobile: "9000000001", name: "Test Owner", role: "super_admin", print: "write", expense: "write", sample: false },
  { mobile: "9000000002", name: "Test Admin", role: "admin", print: "write", expense: "write", sample: false },
  { mobile: "9000000003", name: "Test Viewer", role: "viewer", print: "read", expense: "read", sample: false },
  // The demo login (docs/access-and-demo-plan.md, Part 2): password equals its mobile number
  { mobile: "9999999999", name: "Demo Visitor", role: "user", print: "read", expense: "read", sample: true, password: "9999999999" },
];
const PASSWORD = "test-password-123";

rmSync("./.data/pglite-test", { recursive: true, force: true }); // start from nothing, every run
const db = await connect();
await db.exec(schemaSql);
for (const u of USERS) {
  await db.query(
    `INSERT INTO users (mobile, name, role, print_access, expense_access, sample_only, password_hash, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'tests')`,
    [u.mobile, u.name, u.role, u.print, u.expense, u.sample, hashPassword(u.password ?? PASSWORD)],
  );
}
// Real print order for the demo login's masked Printouts checks (2.6 / 2.8)
const [printOrder] = await db.query(
  `INSERT INTO print_orders (public_id, customer_name, phone, status)
   VALUES ('0123456789abcdef0123456789abcdef', 'Print Test Customer', '9876504321', 'new')
   RETURNING id::int`,
);
await db.query(
  `INSERT INTO print_files (order_id, position, file_name, storage_key, content_type, size_bytes, color, sides, copies)
   VALUES ($1, 1, 'test-doc.pdf', 'print/test-doc.pdf', 'application/pdf', 1024, 'bw', 'single', 1)`,
  [printOrder.id],
);
// Bookings for the assistant's tools to find (tests/assistant.spec.ts). Dates are counted from today in India,
// so "upcoming" stays upcoming whenever the tests run.
const [car] = await db.query("INSERT INTO vehicles (name, created_by) VALUES ('Test Carens', 'tests') RETURNING id::int");
const [driver] = await db.query(
  "INSERT INTO drivers (name, phone, created_by) VALUES ('Test Driver', '9000000009', 'tests') RETURNING id::int",
);
const BOOKINGS = [
  // [customer, starts in N days, lasts N days, total]
  ["Test Customer One", 3, 2, 12000],
  ["Test Customer Two", 10, 1, 6000],
];
for (const [customer, inDays, days, total] of BOOKINGS) {
  await db.query(
    `INSERT INTO trips (vehicle_id, driver_id, customer_name, customer_phone, start_date, end_date,
                        pickup_state, pickup_city, drop_state, drop_city, total_amount, created_by)
     VALUES ($1, $2, $3, '9000000010', (now() AT TIME ZONE 'Asia/Kolkata')::date + $4::int,
             (now() AT TIME ZONE 'Asia/Kolkata')::date + $4::int + $5::int - 1,
             'Andhra Pradesh', 'Vijayawada', 'Andhra Pradesh', 'Guntur', $6, 'tests')`,
    [car.id, driver.id, customer, inDays, days, total],
  );
}
await db.close();

// The sample database for the demo login (2.8), completely separate from the real test database above
const sampleUrl = process.env.SAMPLE_DATABASE_URL;
if (sampleUrl) {
  if (!sampleUrl.startsWith("pglite:./.data/")) {
    console.error(`✗ Refusing to reset sample test database: SAMPLE_DATABASE_URL must be a PGlite folder under ./.data/`);
    process.exit(1);
  }
  rmSync(sampleUrl.slice("pglite:".length), { recursive: true, force: true });
  process.env.DATABASE_URL = sampleUrl;
  const sampleDb = await connect();
  await sampleDb.exec(schemaSql);
  const [sCar] = await sampleDb.query("INSERT INTO vehicles (name, is_sample, created_by) VALUES ('Sample Innova', true, 'tests') RETURNING id::int");
  const [sDriver] = await sampleDb.query(
    "INSERT INTO drivers (name, phone, is_sample, created_by) VALUES ('Sample Driver', '9111111111', true, 'tests') RETURNING id::int",
  );
  await sampleDb.query(
    `INSERT INTO trips (vehicle_id, driver_id, customer_name, customer_phone, start_date, end_date,
                        pickup_state, pickup_city, drop_state, drop_city, total_amount, is_sample, created_by)
     VALUES ($1, $2, 'Sample Customer Owing', '9111111112', (now() AT TIME ZONE 'Asia/Kolkata')::date - 10,
             (now() AT TIME ZONE 'Asia/Kolkata')::date - 9, 'Andhra Pradesh', 'Vijayawada', 'Andhra Pradesh', 'Tirupati', 15000, true, 'tests')`,
    [sCar.id, sDriver.id],
  );
  const [paidTrip] = await sampleDb.query(
    `INSERT INTO trips (vehicle_id, driver_id, customer_name, customer_phone, start_date, end_date,
                        pickup_state, pickup_city, drop_state, drop_city, total_amount, is_sample, created_by)
     VALUES ($1, $2, 'Sample Customer Paid', '9111111113', (now() AT TIME ZONE 'Asia/Kolkata')::date - 5,
             (now() AT TIME ZONE 'Asia/Kolkata')::date - 4, 'Andhra Pradesh', 'Guntur', 'Telangana', 'Hyderabad', 8000, true, 'tests')
     RETURNING id::int`,
    [sCar.id, sDriver.id],
  );
  await sampleDb.query(
    `INSERT INTO trip_payments (trip_id, party, amount, method, paid_at, is_sample, created_by)
     VALUES ($1, 'customer', 8000, 'upi', now() - interval '4 days', true, 'tests')`,
    [paidTrip.id],
  );
  await sampleDb.close();
}

console.log(`✓ Test database ready with ${USERS.length} sign-ins and ${BOOKINGS.length} bookings.`);
