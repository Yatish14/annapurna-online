"use client";

import { moreFleet } from "@/app/admin/expenses/fleet/feed";
import InfiniteFeed, { type FeedItem } from "@/components/admin/InfiniteFeed";
import { FleetCardSkeleton } from "@/components/admin/Skeleton";

type Props = {
  tab: "vehicles" | "drivers";
  items: FeedItem[];
  page: number;
  size: number;
  total: number;
};

/**
 * The Vehicles or Drivers tab's list: this page's cards on desktop and tablet, an endless list on phones (as the
 * bookings list, components/admin/InfiniteFeed.tsx). Keyed by tab, page and size on the page.
 */
export default function FleetFeed({ tab, items, page, size, total }: Props) {
  const vehicles = tab === "vehicles";
  return (
    <InfiniteFeed
      items={items}
      page={page}
      size={size}
      total={total}
      load={(next) => moreFleet(tab, next, size)}
      skeleton={<FleetCardSkeleton stats={vehicles ? 4 : 2} />}
      noun={vehicles ? ["vehicle", "vehicles"] : ["driver", "drivers"]}
      className="xp-units"
    />
  );
}
