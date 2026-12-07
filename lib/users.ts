import type { ModuleAccess } from "./access";
import type { Role } from "./config";
import { dbErrorCode, query } from "./db";

export type UserRow = {
  id: number;
  mobile: string;
  name: string;
  role: Role;
  /** Printouts and Expense Tracker access (lib/access.ts) */
  print_access: ModuleAccess["print"];
  expense_access: ModuleAccess["expense"];
  password_hash: string;
  session_version: number;
  created_by: string | null;
  created_ist: string;
  updated_by: string | null;
  updated_ist: string | null;
  last_login_ist: string | null;
};

const COLUMNS = `
  id::int AS id, mobile, name, role, print_access, expense_access, password_hash, session_version, created_by, updated_by,
  to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY') AS created_ist,
  to_char(updated_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY') AS updated_ist,
  to_char(last_login_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM') AS last_login_ist`;

export async function findUserByMobile(mobile: string): Promise<UserRow | null> {
  const [row] = await query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE mobile = $1`, [mobile]);
  return row ?? null;
}

export async function getUser(id: number): Promise<UserRow | null> {
  const [row] = await query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return row ?? null;
}

/** The super admin first, then everyone else by name */
export async function listUsers(): Promise<UserRow[]> {
  return query<UserRow>(`SELECT ${COLUMNS} FROM users ORDER BY role <> 'super_admin', name`);
}

/** A user's access as one object */
export const accessOf = (u: Pick<UserRow, "print_access" | "expense_access">): ModuleAccess => ({
  print: u.print_access,
  expense: u.expense_access,
});

/** The owner (the super admin): the customer on an own-use booking, by their name and mobile number */
export async function getOwner(): Promise<{ name: string; mobile: string } | null> {
  const [row] = await query<{ name: string; mobile: string }>(`SELECT name, mobile FROM users WHERE role = 'super_admin'`);
  return row ?? null;
}

export async function hasSuperAdmin(): Promise<boolean> {
  const rows = await query(`SELECT 1 FROM users WHERE role = 'super_admin'`);
  return rows.length > 0;
}

export async function createUser(u: {
  name: string;
  mobile: string;
  access: ModuleAccess;
  passwordHash: string;
  createdBy: string;
}): Promise<"created" | "exists"> {
  try {
    await query(
      `INSERT INTO users (name, mobile, role, print_access, expense_access, password_hash, created_by)
       VALUES ($1, $2, 'user', $3, $4, $5, $6)`,
      [u.name, u.mobile, u.access.print, u.access.expense, u.passwordHash, u.createdBy],
    );
    return "created";
  } catch (err) {
    if (dbErrorCode(err) === "23505") return "exists"; // mobile already used
    throw err;
  }
}

/**
 * Changes what a user can open and change. Never the super admin's (always full access). The change shows on their
 * next click: access is read from the database on every request, so they stay signed in.
 */
export async function setAccess(id: number, access: ModuleAccess): Promise<boolean> {
  const rows = await query(
    `UPDATE users SET print_access = $2, expense_access = $3 WHERE id = $1 AND role <> 'super_admin' RETURNING id`,
    [id, access.print, access.expense],
  );
  return rows.length > 0;
}

/** Never deletes the super admin (the database refuses it as well) */
export async function deleteUser(id: number): Promise<boolean> {
  const rows = await query(`DELETE FROM users WHERE id = $1 AND role <> 'super_admin' RETURNING id`, [id]);
  return rows.length > 0;
}

/** Sets a new password and signs the user out everywhere. Returns the new session version. */
export async function setPassword(id: number, passwordHash: string, changedBy: string): Promise<number | null> {
  const [row] = await query<{ session_version: number }>(
    `UPDATE users
     SET password_hash = $2, session_version = session_version + 1, updated_at = now(), updated_by = $3
     WHERE id = $1 RETURNING session_version`,
    [id, passwordHash, changedBy],
  );
  return row?.session_version ?? null;
}

export async function touchLogin(id: number): Promise<void> {
  await query(`UPDATE users SET last_login_at = now() WHERE id = $1`, [id]);
}
