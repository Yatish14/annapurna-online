import { canRead, canWrite, type ModuleAccess, type ModuleKey } from "@/lib/access";
import type { IconName } from "./Icon";
import type { ModuleId } from "./sidebarCookie";

/**
 * A menu link. `lock: "activity"`: the module's activity log, which needs read & write on the module; for anyone with
 * read only it shows greyed out and says why.
 */
export type NavItem = { href: string; label: string; icon: IconName; lock?: "activity" };
/** `access`: which of the user's access levels (lib/access.ts) it goes by; with "No access" the module isn't listed */
export type NavModule = { id: ModuleId; access: ModuleKey; label: string; icon: IconName; items: NavItem[] };

/** The dashboard's modules: the desktop sidebar (Sidebar.tsx) and the phone's More page (app/admin/more) both list these */
export const NAV_MODULES: NavModule[] = [
  {
    id: "print",
    access: "print",
    label: "Printout",
    icon: "printer",
    items: [
      { href: "/admin/print", label: "Orders", icon: "inbox" },
      { href: "/admin/print/qr", label: "QR poster", icon: "qr" },
      { href: "/admin/print/activity", label: "Activity", icon: "activity", lock: "activity" },
    ],
  },
  {
    id: "expenses",
    access: "expense",
    label: "Expense Tracker",
    icon: "wallet",
    items: [
      { href: "/admin/expenses", label: "Overview", icon: "overview" },
      { href: "/admin/expenses/bookings", label: "Bookings", icon: "bookings" },
      { href: "/admin/expenses/fleet", label: "Vehicles & drivers", icon: "car" },
      { href: "/admin/expenses/repairs", label: "Repairs", icon: "wrench" },
      { href: "/admin/expenses/fastag", label: "FASTag", icon: "tag" },
      { href: "/admin/expenses/emi", label: "EMI & insurance", icon: "shield" },
      { href: "/admin/expenses/reports", label: "Reports", icon: "download" },
      { href: "/admin/expenses/activity", label: "Activity", icon: "activity", lock: "activity" },
    ],
  },
  // Car Bookings (WhatsApp enquiries, app/admin/cars) is hidden from the menu: it's only legal with
  // yellow-plate (commercial) cars. The pages and code are kept; to bring it back, add:
  // { id: "cars", label: "Car Bookings", icon: "car", items: [
  //   { href: "/admin/cars", label: "Overview", icon: "overview" },
  //   { href: "/admin/cars/bookings", label: "Bookings", icon: "bookings" },
  //   { href: "/admin/cars/calendar", label: "Calendar", icon: "calendar" },
  //   { href: "/admin/cars/activity", label: "Activity", icon: "activity" } ] },
];

/** The modules this person can open, in menu order (the desktop sidebar and the phone's More page) */
export const modulesFor = (access: ModuleAccess) => NAV_MODULES.filter((m) => canRead(access[m.access]));

/** A module's activity log is open to read & write only: the message for everyone else, or nothing */
export const activityLocked = (m: NavModule, access: ModuleAccess, message: string) => (canWrite(access[m.access]) ? undefined : message);

export type Tab = { href: string; label: string; icon: IconName; match: (path: string) => boolean };

const TAB = {
  prints: { href: "/admin/print", label: "Prints", icon: "printer", match: (p) => p === "/admin/print" },
  qr: { href: "/admin/print/qr", label: "QR poster", icon: "qr", match: (p) => p === "/admin/print/qr" },
  bookings: { href: "/admin/expenses/bookings", label: "Bookings", icon: "bookings", match: (p) => p.startsWith("/admin/expenses/bookings") },
  overview: { href: "/admin/expenses", label: "Overview", icon: "overview", match: (p) => p === "/admin/expenses" },
  fleet: { href: "/admin/expenses/fleet", label: "Vehicles", icon: "car", match: (p) => p.startsWith("/admin/expenses/fleet") },
  assist: { href: "/admin/assistant", label: "Assist", icon: "sparkle", match: (p) => p.startsWith("/admin/assistant") },
  account: { href: "/admin/account", label: "Account", icon: "key", match: (p) => p === "/admin/account" },
  more: { href: "/admin/more", label: "More", icon: "more", match: () => false },
} satisfies Record<string, Tab>;

/**
 * The phone's bottom tabs: always five, Assist in the middle and More at the end. `match` decides when a tab is lit;
 * More is lit on every other page. Without access to a module its tabs make way for the other module's pages.
 */
export function tabsFor(access: ModuleAccess): Tab[] {
  const prints = canRead(access.print);
  const expenses = canRead(access.expense);
  if (prints && expenses) return [TAB.prints, TAB.bookings, TAB.assist, TAB.overview, TAB.more];
  if (expenses) return [TAB.overview, TAB.bookings, TAB.assist, TAB.fleet, TAB.more];
  return [TAB.prints, TAB.qr, TAB.assist, TAB.account, TAB.more];
}
