import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The session cookie's token: who is signed in, signed so it can't be changed in the browser. Its own file (no Next.js
 * imports) because lib/db.ts reads it too, to pick the sample database for the demo login (docs/access-and-demo-plan.md,
 * 2.4) without a database lookup on every query.
 */

export const SESSION_COOKIE = "ap_session";
export const SESSION_DAYS = 7;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters) — see README.md");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

export type SessionToken = { mobile: string; version: number; sample: boolean };

/**
 * base64url({u: mobile, v: session version, s: 1 for the demo login, exp}).signature. `s` is copied from the user's
 * sample_only flag at sign-in; lib/auth.ts signs them out if the two ever differ.
 */
export function createSessionToken(mobile: string, version: number, sample = false): string {
  const exp = Date.now() + SESSION_DAYS * 86_400_000;
  const payload = Buffer.from(JSON.stringify({ u: mobile, v: version, ...(sample ? { s: 1 } : {}), exp })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): SessionToken | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeEqual(Buffer.from(signature), Buffer.from(sign(payload)))) return null;
  try {
    const { u, v, s, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof u !== "string" || typeof v !== "number" || typeof exp !== "number" || exp < Date.now()) return null;
    return { mobile: u, version: v, sample: s === 1 };
  } catch {
    return null;
  }
}
