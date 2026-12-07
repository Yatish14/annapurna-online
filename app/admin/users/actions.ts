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

export type UserField = "name" | "mobile" | "access" | "password";
export type QuickAddUserResult = { ok: true; name: string } | { ok: false; error: string; field: UserField };

type CreateAttempt =
  | { ok: true; name: string }
  | { ok: false; flash: string; error: string; field: UserField };

function parseNewAccess(formData: FormData): { ok: true; access: ModuleAccess } | { ok: false; flash: string; error: string } {
  const print = parseAccess(formData.get("print_access"));
  const expense = parseAccess(formData.get("expense_access"));
  if (!print || !expense) {
    return { ok: false, flash: "access-invalid", error: "Choose Read & write, Read only or No access for each module." };
  }
  const access = { print, expense };
  if (!opensSomething(access)) {
    return { ok: false, flash: "access-none", error: "Give at least one module read or write access: a user needs something they can open." };
  }
  return { ok: true, access };
}

/**
 * The form's access choices (print_access, expense_access). Sends the super admin back with a message if one is
 * missing or not one of the three levels, or if both are "No access" (the database refuses that too).
 */
function readAccess(formData: FormData): ModuleAccess {
  const parsed = parseNewAccess(formData);
  if (!parsed.ok) redirect(withFlash(BACK, parsed.flash));
  return parsed.access;
}

async function saveNewUser(formData: FormData, actor: { name: string; mobile: string }): Promise<CreateAttempt> {
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim();
  const mobile = normalizeMobile(String(formData.get("mobile") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (name.length < 2 || name.length > 60) {
    return { ok: false, flash: "user-name", error: "Enter a name between 2 and 60 characters.", field: "name" };
  }
  if (!isValidMobile(mobile)) {
    return { ok: false, flash: "user-mobile", error: "Enter a valid 10-digit Indian mobile number.", field: "mobile" };
  }
  const parsedAccess = parseNewAccess(formData);
  if (!parsedAccess.ok) {
    return { ok: false, flash: parsedAccess.flash, error: parsedAccess.error, field: "access" };
  }
  if (password.length < MIN_PASSWORD) {
    return { ok: false, flash: "user-password", error: "Passwords must be at least 8 characters.", field: "password" };
  }

  const result = await createUser({ name, mobile, access: parsedAccess.access, passwordHash: hashPassword(password), createdBy: actor.name });
  if (result === "exists") {
    return { ok: false, flash: "user-exists", error: "A user with that mobile number already exists.", field: "mobile" };
  }

  await logActivity(actor, "user.created", who({ name, mobile }), describe(parsedAccess.access));
  revalidatePath(BACK);
  return { ok: true, name };
}

/** Super admin only: add a user with their access to each module (plain form redirect) */
export async function createUserAction(formData: FormData) {
  const actor = await requireUser("createUsers");
  const result = await saveNewUser(formData, actor);
  if (!result.ok) redirect(withFlash(BACK, result.flash));
  redirect(withFlash(BACK, "user-created", result.name));
}

/** Super admin only: add a user from the Add user popup, returning inline field errors without closing the modal */
export async function quickAddUser(formData: FormData): Promise<QuickAddUserResult> {
  const actor = await requireUser("createUsers");
  const result = await saveNewUser(formData, actor);
  if (!result.ok) return { ok: false, error: result.error, field: result.field };
  return { ok: true, name: result.name };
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
