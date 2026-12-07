"use server";

import TripCard from "@/components/expenses/TripCard";
import { requireUser } from "@/lib/auth";
import { listTrips } from "@/lib/expenses/trips";
import { parsePerPage } from "@/lib/pagination";
import { parseTripView } from "../views";

/**
 * Phones: the next batch of bookings for the endless list (components/expenses/TripFeed.tsx). The cards come back
 * ready-made (rendered here on the server), so the phone shows exactly the same card as the first batch.
 * Everything sent in is checked the same way the page checks its address.
 */
export async function moreTrips(view: string, q: string, page: number, size: number) {
  await requireUser("viewExpenses");
  const list = parseTripView(new URLSearchParams({ view: String(view), q: String(q), page: String(page) }));
  const pageSize = parsePerPage(String(size));
  const { trips, total } = await listTrips(list.view, { search: list.q, page: list.page, pageSize });
  return {
    items: trips.map((t) => ({ id: t.id, card: <TripCard key={t.id} trip={t} /> })),
    /** Whether there's another batch after this one */
    more: list.page * pageSize < total,
  };
}
