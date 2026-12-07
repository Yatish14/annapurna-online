"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ACCESS_LABELS, MODULES, opensSomething, parseAccess, type ModuleAccess } from "@/lib/access";
import { logActivity } from "@/lib/activity";
import { accessLabel, hashPassword, isValidMobile, normalizeMobile, requireUser } from "@/lib/auth";
import { accessOf, createUser, deleteUser, getUser, setAccess, setPassword } from "@/lib/users";
import { withFlash } from "../filters";

const BACK = "/admin/users";
const MIN_PASSWORD = 8;

const who = (u: { name: string; mobile: string }) => `${u.name} (${u.mobile})`;

/** "Printouts: Read & write · Expense Tracker: No access", for the activity log */
const describe = (a: ModuleAccess) => MODULES.map((m) => `${m.label}: ${ACCESS_LABELS[a[m.key]]}`).join(" · ");

/**
 * The form's access choices (print_access, expense_access). Sends the super admin back with a message if one is
 * missing or not one of the three levels, or if both are "No access" (the database refuses that too).
 */
function readAccess(formData: FormData): ModuleAccess {
  const print = parseAccess(formData.get("print_access"));
  const expense = parseAccess(formData.get("expense_access"));
  if (!print || !expense) redirect(withFlash(BACK, "access-invalid"));
  const access = { print, expense };
  if (!opensSomething(access)) redirect(withFlash(BACK, "access-none"));
  return access;
}

/** Super admin only: add a user with their access to each module */
export async function createUserAction(formData: FormData) {
  const actor = await requireUser("createUsers");

  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim();
  const mobile = normalizeMobile(String(formData.get("mobile") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (name.length < 2 || name.length > 60) redirect(withFlash(BACK, "user-name"));
  if (!isValidMobile(mobile)) redirect(withFlash(BACK, "user-mobile"));
  const access = readAccess(formData);
  if (password.length < MIN_PASSWORD) redirect(withFlash(BACK, "user-password"));

  const result = await createUser({ name, mobile, access, passwordHash: hashPassword(password), createdBy: actor.name });
  if (result === "exists") redirect(withFlash(BACK, "user-exists"));

  await logActivity(actor, "user.created", who({ name, mobile }), describe(access));
  revalidatePath(BACK);
  redirect(withFlash(BACK, "user-created", name));
}

/** Super admin only: change what a user can open and change. Applies on their next click; they stay signed in. */
export async function updateAccessAction(formData: FormData) {
  const actor = await requireUser("editAccess");

  const target = await getUser(Number(formData.get("id")));
  if (!target) redirect(withFlash(BACK, "not-found"));
  // The super admin always has full access
  if (target.role === "super_admin") redirect(withFlash(BACK, "user-protected"));
  const access = readAccess(formData);
  // The demo login can change its Expense Tracker access (sample DB), but Printouts shows real orders so never write
  if (target.sample_only && access.print === "write") redirect(withFlash(BACK, "demo-print-write"));
  const before = accessOf(target);
  if (before.print === access.print && before.expense === access.expense) redirect(withFlash(BACK, "access-unchanged"));

  if (!(await setAccess(target.id, access))) redirect(withFlash(BACK, "not-found"));
  await logActivity(actor, "user.access_changed", who(target), `${describe(before)} → ${describe(access)}`);
  revalidatePath(BACK);
  redirect(withFlash(BACK, "access-updated", target.name));
}

/** Super admin only: remove any user except the super admin (themselves) */
export async function deleteUserAction(formData: FormData) {
  const actor = await requireUser("deleteUsers");

  const target = await getUser(Number(formData.get("id")));
  if (!target) redirect(withFlash(BACK, "not-found"));
  // The demo login: its access, password and place stay as they are (2.2); the buttons aren't shown either
  if (target.sample_only) redirect(withFlash(BACK, "demo-locked"));
  if (target.role === "super_admin") redirect(withFlash(BACK, "user-protected"));
  if (target.id === actor.id) redirect(withFlash(BACK, "user-self"));

  if (!(await deleteUser(target.id))) redirect(withFlash(BACK, "not-found"));
  await logActivity(actor, "user.deleted", who(target), accessLabel({ role: target.role, access: accessOf(target) }).label);
  revalidatePath(BACK);
  redirect(withFlash(BACK, "user-deleted", target.name));
}

/** Super admin only: set a new password for a user (signs them out everywhere) */
export async function resetPasswordAction(formData: FormData) {
  const actor = await requireUser("resetPasswords");

  const target = await getUser(Number(formData.get("id")));
  if (!target) redirect(withFlash(BACK, "not-found"));
  // The demo login: its access, password and place stay as they are (2.2); the buttons aren't shown either
  if (target.sample_only) redirect(withFlash(BACK, "demo-locked"));
  // Your own password is changed on the My account page, which checks the current one
  if (target.role === "super_admin") redirect(withFlash(BACK, "invalid"));
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) redirect(withFlash(BACK, "user-password"));

  await setPassword(target.id, hashPassword(password), actor.name);
  await logActivity(actor, "user.password_reset", who(target));
  revalidatePath(BACK);
  redirect(withFlash(BACK, "password-reset", target.name));
}
