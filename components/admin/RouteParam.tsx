"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import Icon from "./Icon";

/** A part of the address, e.g. the booking number in /admin/expenses/bookings/VB-0024 */
function useParam(name: string): string {
  const value = useParams()[name];
  return typeof value === "string" ? value : "";
}

/**
 * Text from the address, shown by a loading page before the page itself arrives: a booking page's title is its
 * booking number, which the address already has
 */
export function RouteParam({ name, before = "" }: { name: string; before?: string }) {
  return (
    <>
      {before}
      {useParam(name)}
    </>
  );
}

/** The edit form's "← Back to VB-0024", from the address */
export function BackToBooking() {
  const tripNo = useParam("tripNo");
  return (
    <Link href={`/admin/expenses/bookings/${tripNo}`} className="ap-link xp-back">
      <Icon name="arrow" size={15} className="xp-flip" /> Back to {tripNo}
    </Link>
  );
}
