/**
 * Read only: in a module someone can see but not change, the pages and buttons look the same, but what they can't use
 * is greyed out ("locked") instead of hidden; pressing it shows a short message saying why (ViewOnlyGuard). A module
 * they have no access to is hidden altogether (lib/access.ts). The server still checks every action: this only
 * changes what is shown.
 */

const ASK = "Ask the super admin if you need access.";

/** What someone with read-only access (or anyone, for super-admin-only things) is told when they press something locked */
export const LOCKED = {
  expenses: `You have read-only access to the Expense Tracker, so you can't add or change anything here. ${ASK}`,
  prints: `You have read-only access to Printouts, so you can't print, update or delete orders. ${ASK}`,
  carBookings: `You have read-only access to the Expense Tracker, so you can't confirm, reject or change car bookings. ${ASK}`,
  activity: `The activity log is for people who can make changes in this module. ${ASK}`,
  users: "Only the super admin can see and manage users.",
  superAdmin: "Only the super admin can add users, change their access or reset passwords.",
};

export type LockProps = { "data-locked"?: string; "aria-disabled"?: "true" };

/**
 * Props that lock a button, link, summary or form: lock(!canManage && LOCKED.expenses).
 * Nothing (an empty object) when the user may use it.
 */
export function lock(message: string | false | null | undefined): LockProps {
  return message ? { "data-locked": message, "aria-disabled": "true" } : {};
}
