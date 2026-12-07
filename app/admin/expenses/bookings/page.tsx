import { cookies } from "next/headers";
import Link from "next/link";
import Flash from "@/components/admin/Flash";
import Icon from "@/components/admin/Icon";
import LinkPending from "@/components/admin/LinkPending";
import OrderSearch from "@/components/admin/OrderSearch";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import PerPage from "@/components/admin/PerPage";
import TripCard from "@/components/expenses/TripCard";
import TripFeed from "@/components/expenses/TripFeed";
import { can, requireUser } from "@/lib/auth";
import { lock, LOCKED } from "@/lib/viewOnly";
import { listTrips, tripCounts } from "@/lib/expenses/trips";
import { pageCount, PER_PAGE_COOKIE, PER_PAGE_OPTIONS, parsePerPage } from "@/lib/pagination";
import { readParams, type SearchParams } from "../../filters";
import { parseTripView, TRIP_TABS, tripsHref } from "../views";

export const metadata = { title: "Bookings · Expense Tracker" };

const EMPTY: Record<string, string> = {
  all: "No bookings yet. Create the first one with “New booking”.",
  upcoming: "No upcoming bookings.",
  ongoing: "No vehicle is out on a trip today.",
  completed: "No completed bookings yet.",
  due: "Nothing to collect: every booking with a total is fully paid. 🎉",
  cancelled: "No cancelled bookings.",
};

export default async function TripsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser("viewExpenses");
  const params = await readParams(searchParams);
  const { view, q } = parseTripView(params);
  let { page } = parseTripView(params);
  // Bookings per page (desktop and tablet; the batch size on phones), as last chosen
  const size = parsePerPage((await cookies()).get(PER_PAGE_COOKIE)?.value);

  const [counts, first] = await Promise.all([tripCounts(), listTrips(view, { search: q, page, pageSize: size })]);
  let { trips } = first;
  const { total } = first;
  const totalPages = pageCount(total, size);
  if (trips.length === 0 && total > 0 && page > totalPages) {
    page = totalPages;
    trips = (await listTrips(view, { search: q, page, pageSize: size })).trips;
  }
  const from = (page - 1) * size + 1;
  // Another size goes to the page that still has the first booking shown now
  const sizes = PER_PAGE_OPTIONS.map((n) => ({ size: n, href: tripsHref(view, { q, page: Math.floor((from - 1) / n) + 1 }) }));

  return (
    <main className="ap-page">
      <PageHeader eyebrow="Expense Tracker" title="Bookings" subtitle="Every booking of your vehicles, with what the customer paid and what each trip cost.">
        {/* Viewers see it too, greyed out (pressing it says why). xp-newfab: on phones it's a round "+" floating above
            the tab bar (the words are hidden there; aria-label still names it) */}
        <Link
          href="/admin/expenses/bookings/new"
          className="ap-btn ap-btn-gold xp-newfab"
          aria-label="New booking"
          title="New booking"
          {...lock(!can(user, "manageExpenses") && LOCKED.expenses)}
        >
          <Icon name="plus" size={16} /> <span className="xp-newfab-text">New booking</span>
        </Link>
      </PageHeader>
      <Flash params={params} />

      <section className="ap-panel">
        <div className="ap-toolbar">
          <nav className="ap-tabs" aria-label="Show">
            {TRIP_TABS.map((t) => (
              <Link key={t.id} href={tripsHref(t.id)} scroll={false} className={!q && view === t.id ? "is-active" : ""}>
                {t.label}
                <span className="ap-count">
                  <LinkPending>{counts[t.id]}</LinkPending>
                </span>
              </Link>
            ))}
          </nav>
          <OrderSearch
            initial={q}
            clearHref={tripsHref(view)}
            path="/admin/expenses/bookings"
            placeholder="Booking no., name or mobile"
            label="Search bookings by booking number, customer, driver, vehicle or referrer name, or mobile number"
          />
        </div>

        {q && (
          <p className="ap-searchnote">
            <Icon name="search" size={14} />
            <span>
              {total} {total === 1 ? "booking matches" : "bookings match"} <b>“{q}”</b> in all bookings
            </span>
            <Link href={tripsHref(view)} scroll={false} className="ap-link">
              Clear search
            </Link>
          </p>
        )}

        {trips.length === 0 ? (
          <div className="ap-empty">
            <Icon name="bookings" size={32} />
            <p>{q ? `No bookings match “${q}”. Try the booking number (like VB-0004), a name or a mobile number.` : EMPTY[view]}</p>
          </div>
        ) : (
          <>
            {/* Desktop and tablet: where you are in the list and how many to a page on the left, the page numbers on
                the right (admin-mobile.css hides the whole row on phones, which scroll on instead) */}
            <div className="xp-listbar">
              <span className="ap-muted">
                Showing <b>{from}</b>–<b>{from + trips.length - 1}</b> of <b>{total}</b> {total === 1 ? "booking" : "bookings"}
              </span>
              <PerPage value={size} options={sizes} label="Bookings per page" />
              <Pagination page={page} totalPages={totalPages} href={(n) => tripsHref(view, { q, page: n })} />
            </div>
            {/* Phones load the next bookings as you scroll; a new tab, search, page or size starts it again */}
            <TripFeed
              key={`${view}|${q}|${page}|${size}`}
              items={trips.map((t) => ({ id: t.id, card: <TripCard trip={t} /> }))}
              view={view}
              q={q}
              page={page}
              size={size}
              total={total}
            />
          </>
        )}
      </section>
    </main>
  );
}
