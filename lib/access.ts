import type { IconName } from "@/components/admin/Icon";

/**
 * Access per module (docs/access-and-demo-plan.md, Part 1), in place of the old Admin and Viewer roles. Each user has
 * an access level for Printouts and one for the Expense Tracker; the super admin always has read & write on both.
 * No server-only code here: the sidebar, the tab bar and the Users page's pickers use it too.
 */

/** "write": read & write · "read": read only · "none": no access (the module is hidden) */
export type Access = "write" | "read" | "none";
export type ModuleKey = "print" | "expense";
export type ModuleAccess = Record<ModuleKey, Access>;

/** Strongest first, the order the pickers show them in */
export const ACCESS_LEVELS: Access[] = ["write", "read", "none"];

export const ACCESS_LABELS: Record<Access, string> = { write: "Read & write", read: "Read only", none: "No access" };

/** What each level lets someone do, one short line under it in the pickers */
export const ACCESS_HINTS: Record<Access, string> = {
  write: "See and change everything",
  read: "See everything, change nothing",
  none: "Hidden from them",
};

export const MODULES: { key: ModuleKey; label: string; icon: IconName; home: string; about: string }[] = [
  { key: "print", label: "Printouts", icon: "printer", home: "/admin/print", about: "Print orders, files and the QR poster" },
  {
    key: "expense",
    label: "Expense Tracker",
    icon: "wallet",
    home: "/admin/expenses",
    about: "Bookings, payments, fuel, repairs, vehicles and drivers",
  },
];

export const FULL_ACCESS: ModuleAccess = { print: "write", expense: "write" };

export const canRead = (a: Access) => a !== "none";
export const canWrite = (a: Access) => a === "write";

/** A form's value, if it's one of the three levels */
export function parseAccess(value: unknown): Access | null {
  return value === "write" || value === "read" || value === "none" ? value : null;
}

/** At least one module open: a user with nothing to open can't be saved (the database refuses it too) */
export const opensSomething = (a: ModuleAccess) => canRead(a.print) || canRead(a.expense);

/** Where someone lands after signing in (and where a page they can't open sends them): their first open module */
export function homeFor(a: ModuleAccess): string {
  return MODULES.find((m) => canRead(a[m.key]))?.home ?? "/admin/account";
}

/**
 * A user's access in a few words, for the pill beside their name (sidebar, More, My account): "Super admin", "Full
 * access", "Read only", or per module ("Printouts · Expenses (read only)"). `tone` is the pill's colour, the classes
 * the old roles had (.ap-role.is-super_admin gold, .is-admin blue: can change something, .is-viewer grey: can't).
 */
export function accessSummary(role: string, a: ModuleAccess): { label: string; tone: "super_admin" | "admin" | "viewer" } {
  if (role === "super_admin") return { label: "Super admin", tone: "super_admin" };
  if (a.print === a.expense) return a.print === "write" ? { label: "Full access", tone: "admin" } : { label: "Read only", tone: "viewer" };
  const parts = MODULES.filter((m) => canRead(a[m.key])).map(
    (m) => `${m.key === "expense" ? "Expenses" : m.label}${a[m.key] === "read" ? " (read only)" : ""}`,
  );
  return { label: parts.join(" · "), tone: canWrite(a.print) || canWrite(a.expense) ? "admin" : "viewer" };
}
