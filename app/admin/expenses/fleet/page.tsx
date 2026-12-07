import { cookies } from "next/headers";
import Link from "next/link";
import Flash from "@/components/admin/Flash";
import Icon from "@/components/admin/Icon";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import PerPage from "@/components/admin/PerPage";
import FleetAdd from "@/components/expenses/FleetAdd";
import { DriverCard, VehicleCard } from "@/components/expenses/FleetCard";
import FleetFeed from "@/components/expenses/FleetFeed";
import { can, requireUser } from "@/lib/auth";
import { LOCKED } from "@/lib/viewOnly";
import { fleetSummary, pageDrivers, pageVehicles } from "@/lib/expenses/fleet";
import { formatRupees } from "@/lib/expenses/money";
import { pageCount, PER_PAGE_COOKIE, PER_PAGE_OPTIONS, parsePerPage } from "@/lib/pagination";
import { readParams, type SearchParams } from "../../filters";
import { fleetHref, parseFleetView, type FleetTab } from "./tabs";

export const metadata = { title: "Vehicles & drivers" };

/** One page of the tab's list, as cards */
async function listPage(tab: FleetTab, page: number, size: number) {
  if (tab === "drivers") {
    const { rows, total } = await pageDrivers(page, size);
    return { total, items: rows.map((d) => ({ id: d.id, card: <DriverCard driver={d} /> })) };
  }
  const { rows, total } = await pageVehicles(page, size);
  return { total, items: rows.map((v) => ({ id: v.id, card: <VehicleCard vehicle={v} /> })) };
}

export default async function FleetPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser("viewExpenses");
  const canManage = can(user, "manageExpenses");
  const locked = !canManage && LOCKED.expenses;
  const params = await readParams(searchParams);
  // Vehicles unless ?tab=drivers; rows per page as last chosen (the same choice as the bookings list, 25 at first)
  const { tab } = parseFleetView(params);
  let { page } = parseFleetView(params);
  const size = parsePerPage((await cookies()).get(PER_PAGE_COOKIE)?.value);

  const [summary, first] = await Promise.all([fleetSummary(), listPage(tab, page, size)]);
  let { items } = first;
  const { total } = first;
  const totalPages = pageCount(total, size);
  // Past the last page (one was removed, or an old link): show the last page instead
  if (items.length === 0 && total > 0 && page > totalPages) {
    page = totalPages;
    items = (await listPage(tab, page, size)).items;
  }
  const from = (page - 1) * size + 1;
  // Another size goes to the page that still has the first row shown now
  const sizes = PER_PAGE_OPTIONS.map((n) => ({ size: n, href: fleetHref(tab, Math.floor((from - 1) / n) + 1) }));
  const noun = tab === "vehicles" ? (total === 1 ? "vehicle" : "vehicles") : total === 1 ? "driver" : "drivers";

  const { vehicles, drivers } = summary;
  // One tab each: its icon, name and count, and a line of what matters most about it
  const tabs = [
    {
      id: "vehicles" as const,
      label: "Vehicles",
      icon: "car" as const,
      count: vehicles.total,
      sub: `${vehicles.active} in use${vehicles.onTrip ? ` · ${vehicles.onTrip} on a trip` : ""}`,
    },
    {
      id: "drivers" as const,
      label: "Drivers",
      icon: "steering" as const,
      count: drivers.total,
      sub: drivers.owed > 0 ? `${drivers.active} in use · ${formatRupees(drivers.owed)} to pay` : `${drivers.active} in use · all settled`,
    },
  ];

  return (
    <main className="ap-page">
      <PageHeader
        eyebrow="Expense Tracker"
        title="Vehicles & drivers"
        subtitle="The cars and drivers that can be picked when creating a booking. Open one to see its details, edit it or switch it off."
      />
      <Flash params={params} />
      {!canManage && (
        <p className="ap-note ap-note-warn">
          <Icon name="eye" size={14} /> View only: your access to the Expense Tracker is read only, so you can't add or change vehicles and drivers.
        </p>
      )}

      {/* The tabs on the left, "Add vehicle" / "Add driver" on the right (it opens a popup with the form) */}
      <div className="xp-fleetbar">
        <nav className="xp-fleettabs" aria-label="Vehicles or drivers">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={fleetHref(t.id)}
              scroll={false}
              replace
              className={`xp-fleettab${tab === t.id ? " is-active" : ""}`}
              aria-current={tab === t.id ? "page" : undefined}
            >
              <span className="xp-fleettab-icon" aria-hidden="true">
                <Icon name={t.icon} size={20} />
              </span>
              <span className="xp-fleettab-text">
                <strong>{t.label}</strong>
                <small>{t.sub}</small>
              </span>
              <span className="xp-fleettab-count">{t.count}</span>
            </Link>
          ))}
        </nav>
        {/* Phones only: the open tab's line, which their slim tabs leave out */}
        <p className="xp-fleetnote">{tabs.find((t) => t.id === tab)?.sub}</p>
        <FleetAdd key={tab} kind={tab === "vehicles" ? "vehicle" : "driver"} locked={locked} />
      </div>

      <section className="ap-panel xp-fleetpanel" aria-label={tab === "vehicles" ? "Vehicles" : "Drivers"}>
        {items.length === 0 ? (
          <div className="ap-empty">
            <Icon name={tab === "vehicles" ? "car" : "steering"} size={32} />
            <p>
              {tab === "vehicles"
                ? "No vehicles yet. Add your first car with “Add vehicle”."
                : "No drivers yet. Add one with “Add driver”."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop and tablet: where you are in the list and how many to a page on the left, the page numbers on
                the right (as the bookings list; admin-mobile.css hides the row on phones, which scroll on instead) */}
            <div className="xp-listbar">
              <span className="ap-muted">
                Showing <b>{from}</b>–<b>{from + items.length - 1}</b> of <b>{total}</b> {noun}
              </span>
              <PerPage value={size} options={sizes} label={tab === "vehicles" ? "Vehicles per page" : "Drivers per page"} />
              <Pagination page={page} totalPages={totalPages} href={(n) => fleetHref(tab, n)} />
            </div>
            <FleetFeed key={`${tab}|${page}|${size}`} tab={tab} items={items} page={page} size={size} total={total} />
          </>
        )}
      </section>
    </main>
  );
}
