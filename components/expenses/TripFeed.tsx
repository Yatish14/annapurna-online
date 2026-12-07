"use client";

import { moreTrips } from "@/app/admin/expenses/bookings/feed";
import InfiniteFeed, { type FeedItem } from "@/components/admin/InfiniteFeed";
import { TripCardSkeleton } from "@/components/admin/Skeleton";

type Props = {
  /** This page of the list, as the page rendered it */
  items: FeedItem[];
  view: string;
  q: string;
  page: number;
  /** Bookings per page, and per batch on phones */
  size: number;
  total: number;
};

/**
 * The bookings list: this page's cards on desktop and tablet, an endless list on phones (components/admin/InfiniteFeed.tsx).
 * The page shows it with a key of its tab, search, page and size, so changing any of them starts again from the top.
 */
export default function TripFeed({ items, view, q, page, size, total }: Props) {
  return (
    <InfiniteFeed
      items={items}
      page={page}
      size={size}
      total={total}
      load={(next) => moreTrips(view, q, next, size)}
      skeleton={<TripCardSkeleton />}
      noun={["booking", "bookings"]}
      className="ap-list"
    />
  );
}
