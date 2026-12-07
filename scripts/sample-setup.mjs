// The demo login's sample database (docs/access-and-demo-plan.md, 2.3): the tables and the sample bookings, money,
// vehicles and drivers, in the database at SAMPLE_DATABASE_URL. Run once; it isn't re-seeded (the dates are counted
// from today, so past months and balances stay full while "this week" empties over time).
//
//   npm run sample:setup             tables + sample data (refuses if the sample database already has bookings)
//   npm run sample:setup -- --again  the sample data again (clears the old sample rows first)
//
// Never the real database: it refuses when SAMPLE_DATABASE_URL is missing or is the same as DATABASE_URL. Printouts
// and users aren't seeded: the demo login sees the real printouts, and signs in against the real database.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const real = process.env.DATABASE_URL;
const sample = process.env.SAMPLE_DATABASE_URL;
if (!sample) {
  console.error("✗ SAMPLE_DATABASE_URL is not set. Add it to .env.local (locally e.g. pglite:./.data/pglite-sample).");
  process.exit(1);
}
if (sample === real) {
  console.error("✗ SAMPLE_DATABASE_URL is the same as DATABASE_URL (the real data). It must be a separate database.");
  process.exit(1);
}

// From here on, every script talks to the sample database only
const env = { ...process.env, DATABASE_URL: sample, REAL_DATABASE_URL: real ?? "", SAMPLE_SETUP: "1" };
process.env.DATABASE_URL = sample;
process.env.REAL_DATABASE_URL = real ?? "";
const { connect, databaseKind, isSampleTarget, schemaSql } = await import("./db.mjs");
if (!isSampleTarget()) process.exit(1); // can't happen after the checks above; one more guard

console.log(`Sample database: ${databaseKind() === "neon" ? "Neon (a separate database for the demo login)" : sample}`);
const db = await connect();
await db.exec(schemaSql);
const [{ n }] = await db.query("SELECT count(*)::int AS n FROM trips");
await db.close();
const again = process.argv.includes("--again");
if (n > 0 && !again) {
  console.log(`✓ Tables are up to date. It already has ${n} bookings: not seeded again (use --again to redo the sample data).`);
  process.exit(0);
}

const seed = (args = []) =>
  execFileSync(process.execPath, [fileURLToPath(new URL("seed-expenses.mjs", import.meta.url)), ...args], { stdio: "inherit", env });
if (again) seed(["--clear"]);
seed();
console.log("\n✓ The sample database is ready. Set the demo login's flag on the real database (db/schema.sql has the SQL).");
