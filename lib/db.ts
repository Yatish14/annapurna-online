import { neon } from "@neondatabase/serverless";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { readSessionToken, SESSION_COOKIE } from "./sessionToken";

type Row = Record<string, unknown>;
type QueryFn = (text: string, params: unknown[]) => Promise<Row[]>;

// One connection per database per server process (also survives dev hot reloads): the real one, and the sample one
// for the demo login
const cache = globalThis as unknown as { __annapurnaDb?: Map<string, Promise<QueryFn>> };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Which database DATABASE_URL points at:
 * "docker"  a Postgres on this computer (docker-compose.yml), e.g. postgresql://…@localhost:5432/annapurna
 * "pglite"  an in-process Postgres stored in a folder (the automated tests)
 * "neon"    anything else: the real data
 * (SAMPLE_DATABASE_URL, the demo login's sample database, is one of these too.)
 */
export function databaseKind(url = process.env.DATABASE_URL ?? ""): "docker" | "pglite" | "neon" {
  if (url.startsWith("pglite:")) return "pglite";
  try {
    const u = new URL(url);
    if (/^postgres(ql)?:$/.test(u.protocol) && LOCAL_HOSTS.has(u.hostname)) return "docker";
  } catch {
    // not a URL: treated as Neon, which then reports the problem
  }
  return "neon";
}

async function connect(url: string | undefined): Promise<QueryFn> {
  if (!url) throw new Error("DATABASE_URL is not set — see README.md");
  const kind = databaseKind(url);

  // Local development: the Postgres in Docker. Neon's driver only talks to Neon, so this uses
  // the standard Postgres driver (a dev dependency, never used on the live site).
  if (kind === "docker") {
    const { Pool } = (await import("pg")).default;
    const pool = new Pool({ connectionString: url, max: 5 });
    await pool.query(await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
    return async (text, params) => (await pool.query(text, params)).rows as Row[];
  }

  // Automated tests: an in-process Postgres stored in a folder, e.g. "pglite:./.data/pglite"
  if (kind === "pglite") {
    const { PGlite } = await import("@electric-sql/pglite");
    const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
    // pgvector, for the help guides' embeddings (Step 6): a separate package for PGlite, built in on Docker's image and Neon
    const { vector } = await import("@electric-sql/pglite-pgvector");
    const dir = url.slice("pglite:".length) || "./.data/pglite";
    await mkdir(dir, { recursive: true }); // PGlite doesn't create missing parent folders
    const db = await PGlite.create(dir, { extensions: { btree_gist, vector } });
    await db.exec(await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
    return async (text, params) => (await db.query<Row>(text, params)).rows;
  }

  const sql = neon(url);
  return async (text, params) => (await sql.query(text, params)) as Row[];
}

async function run<T>(url: string | undefined, text: string, params: unknown[]): Promise<T[]> {
  const key = url ?? "";
  const pool = (cache.__annapurnaDb ??= new Map());
  let db = pool.get(key);
  if (!db) {
    db = connect(url).catch((err) => {
      pool.delete(key);
      throw err;
    });
    pool.set(key, db);
  }
  return (await (await db)(text, params)) as T[];
}

/**
 * Is this request from the demo login (docs/access-and-demo-plan.md, 2.4)? Read from the signed session cookie, so no
 * function needs to be told who it runs for. Never when the sample database isn't set up, and never without a request
 * (scripts, the build): cookies() throws there, which means the real database.
 */
async function sampleRequest(): Promise<boolean> {
  if (!process.env.SAMPLE_DATABASE_URL) return false;
  try {
    const { cookies } = await import("next/headers");
    return readSessionToken((await cookies()).get(SESSION_COOKIE)?.value)?.sample === true;
  } catch {
    return false;
  }
}

/**
 * Runs SQL on the database of whoever is asking: the sample database (SAMPLE_DATABASE_URL) for the demo login, the
 * real one (DATABASE_URL) for everyone else and for anything without a signed-in user.
 */
export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const url = (await sampleRequest()) ? process.env.SAMPLE_DATABASE_URL : process.env.DATABASE_URL;
  return run<T>(url, text, params);
}

/**
 * Always the real database, whoever is asking: the users (signing in, the session check) and Printouts, which the demo
 * login sees for real (read only, with phone numbers masked).
 */
export async function queryMain<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return run<T>(process.env.DATABASE_URL, text, params);
}

/** Postgres error code, if the error came from the database */
export function dbErrorCode(err: unknown): string | undefined {
  return typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : undefined;
}

export const EXCLUSION_VIOLATION = "23P01";
