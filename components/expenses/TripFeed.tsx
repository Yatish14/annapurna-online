"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { moreTrips } from "@/app/admin/expenses/bookings/feed";
import { TripCardSkeleton } from "@/components/admin/Skeleton";

/** A booking card, rendered on the server, and its booking's id (so a card never shows twice) */
export type FeedItem = { id: number; card: ReactNode };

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

/** Phones: the width the compact booking cards start at (admin-mobile.css) */
const PHONE = "(max-width: 560px)";
/** The next batch loads once this card from the end comes on screen (the 3rd last) */
const FROM_END = 3;
/** How long that card must stay on screen first: a quick fling past it loads nothing extra */
const DEBOUNCE_MS = 200;
/** Grey placeholder cards while a batch loads */
const SKELETONS = 3;
/** TEMPORARY, for testing: the placeholder cards stay at the bottom of the list on phones even when nothing is
 *  loading. Set back to false (or remove it) once testing is done */
const ALWAYS_SHOW_SKELETONS = true;

/**
 * The bookings list. On desktop and tablet it is just this page's cards (the page numbers below move between pages).
 * On phones it scrolls on and on: when the 3rd-last card comes on screen, the next batch is fetched, with grey
 * placeholder cards at the bottom meanwhile. The page shows it with a key of its tab, search, page and size, so
 * changing any of them starts again from the top.
 */
export default function TripFeed({ items, view, q, page, size, total }: Props) {
  const [phone, setPhone] = useState(false);
  /** Cards from the batches loaded after this page */
  const [extra, setExtra] = useState<FeedItem[]>([]);
  /** Whether there's another batch, once one has loaded (before that, worked out from the page) */
  const [moreAfter, setMoreAfter] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const nextPage = useRef(page + 1);

  const more = moreAfter ?? (page - 1) * size + items.length < total;

  // Phone or not; follows the screen when it turns or the window is resized
  useEffect(() => {
    const media = window.matchMedia(PHONE);
    const update = () => setPhone(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const batch = await moreTrips(view, q, nextPage.current, size);
      nextPage.current += 1;
      setExtra((shown) => [...shown, ...batch.items]);
      setMoreAfter(batch.more);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [view, q, size]);

  // A booking added while scrolling moves the others down a place, so one can come again in the next batch: once only
  const seen = new Set<number>();
  const shown = [...items, ...extra].filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const count = shown.length;

  // Watch the 3rd-last card. Not while a batch is loading, so each batch loads once; after it the watch moves to the
  // new 3rd-last card (and loads straight on if that one is already on screen)
  useEffect(() => {
    if (!phone || !more || loading || failed) return;
    const target = list.current?.children[Math.max(0, count - FROM_END)];
    if (!target) return;
    let timer: number | undefined;
    const watch = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.isIntersecting) timer = window.setTimeout(load, DEBOUNCE_MS);
    });
    watch.observe(target);
    return () => {
      watch.disconnect();
      window.clearTimeout(timer);
    };
  }, [phone, more, loading, failed, count, load]);

  return (
    <>
      <div ref={list} className="ap-list" aria-busy={loading}>
        {shown.map((item) => (
          <Fragment key={item.id}>{item.card}</Fragment>
        ))}
        {(loading || (ALWAYS_SHOW_SKELETONS && phone)) && Array.from({ length: SKELETONS }, (_, n) => <TripCardSkeleton key={`skeleton${n}`} />)}
      </div>
      {phone && failed && (
        <p className="xp-feednote is-error" role="alert">
          Couldn’t load more bookings.
          <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={load}>
            Try again
          </button>
        </p>
      )}
      {phone && !more && extra.length > 0 && (
        <p className="xp-feednote">
          That’s all {total} {total === 1 ? "booking" : "bookings"}
        </p>
      )}
    </>
  );
}
