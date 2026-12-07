import { SkPage, SkPanel, SkRows, SkTiles } from "@/components/admin/Skeleton";

/**
 * Any admin page without a loading screen of its own (the hidden Car Bookings pages, and /admin while it sends you on
 * to Print orders): a header, tiles and a list, in grey.
 */
export default function Loading() {
  return (
    <SkPage head={{ subtitle: true }} label="page">
      <SkTiles n={4} />
      <SkPanel side="link">
        <SkRows n={5} chip />
      </SkPanel>
    </SkPage>
  );
}
