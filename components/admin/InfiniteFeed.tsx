"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** A card, rendered on the server, and its row's id (so a card never shows twice) */
export type FeedItem = { id: number; card: ReactNode };

/** The next batch: its cards, and whether there's another after it */
export type FeedBatch = { items: FeedItem[]; more: boolean };

type Props = {
  /** This page of the list, as the page rendered it */
  items: FeedItem[];
  page: number;
  /** Rows per page, and per batch on phones */
  size: number;
  total: number;
  /** Fetches a page (a server action, called with the page number) */
  load: (page: number) => Promise<FeedBatch>;
  /** One grey placeholder card, shown a few times while a batch loads */
  skeleton: ReactNode;
  /** "booking" / "bookings", for "Couldn't load more bookings" and "That's all 31 bookings" */
  noun: [one: string, many: string];
  /** The list's own class (e.g. ap-list) */
  className: string;
};

/** Phones: the width the compact cards start at (admin-mobile.css) */
const PHONE = "(max-width: 560px)";
/** The next batch loads once this card from the end comes on screen (the 3rd last) */
const FROM_END = 3;
/** How long that card must stay on screen first: a quick fling past it loads nothing extra */
const DEBOUNCE_MS = 200;
/** Grey placeholder cards while a batch loads */
const SKELETONS = 3;

/**
 * The cards loaded further down each list, kept while the app is open: open a booking from far down the list, come
 * back, and they're all still there, so the screen can scroll back to where you were (ScrollMemory). Kept by the
 * list's address and its first page's rows: if those changed (something was saved), the list starts again.
 */
type Kept = { first: string; extra: FeedItem[]; moreAfter: boolean | null; nextPage: number };
const keptLists = new Map<string, Kept>();
/** Which list this is: its address, page and size (only in the browser; on the server nothing is kept) */
const listKey = (page: number, size: number) =>
  typeof window === "undefined" ? null : `${window.location.pathname}${window.location.search}|${page}|${size}`;

/**
 * A paged list (bookings, vehicles, drivers). On desktop and tablet it is just this page's cards (the page numbers
 * above move between pages). On phones it scrolls on and on: when the 3rd-last card comes on screen, the next batch
 * is fetched, with grey placeholder cards at the bottom meanwhile. Shown with a key of everything that picks the
 * list (tab, search, page, size), so changing any of them starts again from the top.
 */
export default function InfiniteFeed({ items, page, size, total, load: fetchPage, skeleton, noun, className }: Props) {
  const first = items.map((item) => item.id).join(",");
  // Coming back to this list: what was loaded before, if its first page is still the same
  const [key] = useState(() => listKey(page, size));
  const [before] = useState(() => {
    const k = key ? keptLists.get(key) : undefined;
    return k && k.first === first ? k : null;
  });
  const [phone, setPhone] = useState(false);
  /** Cards from the batches loaded after this page */
  const [extra, setExtra] = useState<FeedItem[]>(before?.extra ?? []);
  /** Whether there's another batch, once one has loaded (before that, worked out from the page) */
  const [moreAfter, setMoreAfter] = useState<boolean | null>(before?.moreAfter ?? null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const nextPage = useRef(before?.nextPage ?? page + 1);

  // Keep what's loaded, for coming back
  useEffect(() => {
    if (key && extra.length) keptLists.set(key, { first, extra, moreAfter, nextPage: nextPage.current });
  }, [key, first, extra, moreAfter]);
  // The latest fetch, without making the watch below start over each time the parent renders
  const fetcher = useRef(fetchPage);
  useEffect(() => {
    fetcher.current = fetchPage;
  });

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
      const batch = await fetcher.current(nextPage.current);
      nextPage.current += 1;
      setExtra((shown) => [...shown, ...batch.items]);
      setMoreAfter(batch.more);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  // One added while scrolling moves the others down a place, so one can come again in the next batch: once only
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
      <div ref={list} className={className} aria-busy={loading}>
        {shown.map((item) => (
          <Fragment key={item.id}>{item.card}</Fragment>
        ))}
        {loading && Array.from({ length: SKELETONS }, (_, n) => <Fragment key={`skeleton${n}`}>{skeleton}</Fragment>)}
      </div>
      {phone && failed && (
        <p className="xp-feednote is-error" role="alert">
          Couldn’t load more {noun[1]}.
          <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={load}>
            Try again
          </button>
        </p>
      )}
      {phone && !more && extra.length > 0 && (
        <p className="xp-feednote">
          That’s all {total} {total === 1 ? noun[0] : noun[1]}
        </p>
      )}
    </>
  );
}
