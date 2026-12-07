import { parsePage } from "@/lib/pagination";

/** The Vehicles & drivers page's two tabs: Vehicles (the default) and Drivers (?tab=drivers) */

export type FleetTab = "vehicles" | "drivers";

export const FLEET_PATH = "/admin/expenses/fleet";

export function parseFleetTab(value: string | null | undefined): FleetTab {
  return value === "drivers" ? "drivers" : "vehicles";
}

/** The tab and page from the address */
export function parseFleetView(params: URLSearchParams): { tab: FleetTab; page: number } {
  return { tab: parseFleetTab(params.get("tab")), page: parsePage(params.get("page")) };
}

/** The page on a tab: Vehicles has the plain address, Drivers ?tab=drivers; page 2 on adds ?page= */
export function fleetHref(tab: FleetTab, page = 1): string {
  const params = new URLSearchParams(tab === "drivers" ? { tab } : {});
  if (page > 1) params.set("page", String(page));
  return `${FLEET_PATH}${params.size ? `?${params}` : ""}`;
}
