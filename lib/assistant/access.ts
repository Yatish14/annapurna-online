import { canRead, canWrite, MODULES, type ModuleAccess } from "@/lib/access";

/**
 * Annapurna Assist follows each person's access (docs/access-and-demo-plan.md, 1.5): the model is only offered the
 * tools for modules they can open, so it can't look anything up elsewhere. Drafts (booking, payment, fuel, discount)
 * need read & write on the Expense Tracker. The route passes the names as configurable.tools; the graph offers and
 * runs only those (lib/assistant/graph.ts).
 */

/** Today's date and the help guides: for everyone (no business data in them) */
const ALWAYS = ["get_today", "search_help"];
const PRINT_READ = ["print_orders"];
const EXPENSE_READ = [
  "list_bookings",
  "get_booking",
  "search_bookings",
  "expense_statement",
  "balances_due",
  "month_overview",
  "vehicle_summary",
  "driver_summary",
  "report",
];
const EXPENSE_WRITE = ["draft_booking", "draft_payment", "draft_fuel", "draft_discount"];

/** The names of the tools this person may use */
export function toolsFor(access: ModuleAccess): string[] {
  return [
    ...ALWAYS,
    ...(canRead(access.print) ? PRINT_READ : []),
    ...(canRead(access.expense) ? EXPENSE_READ : []),
    ...(canWrite(access.expense) ? EXPENSE_WRITE : []),
  ];
}

/**
 * For the system prompt: the modules they can't open, and whether they can only read the Expense Tracker. Empty for
 * someone with read & write on everything (the prompt then stays as it was).
 */
export function accessNotes(access: ModuleAccess): { closed: string[]; expenseReadOnly: boolean } {
  return {
    closed: MODULES.filter((m) => !canRead(access[m.key])).map((m) => m.label),
    expenseReadOnly: access.expense === "read",
  };
}
