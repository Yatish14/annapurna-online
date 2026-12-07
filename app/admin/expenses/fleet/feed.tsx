"use server";

import { DriverCard, VehicleCard } from "@/components/expenses/FleetCard";
import { requireUser } from "@/lib/auth";
import { pageDrivers, pageVehicles } from "@/lib/expenses/fleet";
import { parsePage, parsePerPage } from "@/lib/pagination";
import { parseFleetTab } from "./tabs";

/**
 * Phones: the next batch of vehicles or drivers for the endless list (components/expenses/FleetFeed.tsx), as
 * ready-made cards, so they look exactly like the first batch. What's sent in is checked as the page checks its address.
 */
export async function moreFleet(tab: string, page: number, size: number) {
  await requireUser("viewExpenses");
  const which = parseFleetTab(String(tab));
  const n = parsePage(String(page));
  const pageSize = parsePerPage(String(size));
  if (which === "drivers") {
    const { rows, total } = await pageDrivers(n, pageSize);
    return { items: rows.map((d) => ({ id: d.id, card: <DriverCard key={d.id} driver={d} /> })), more: n * pageSize < total };
  }
  const { rows, total } = await pageVehicles(n, pageSize);
  return { items: rows.map((v) => ({ id: v.id, card: <VehicleCard key={v.id} vehicle={v} /> })), more: n * pageSize < total };
}
