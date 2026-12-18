"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Every admin screen comes back where you left it: open a booking from a list (or from an Assist card), come back,
 * and the list is at the same place, on phones and on desktop. Each screen's scroll is kept by its address (path and
 * search, so each tab, filter and page has its own) in this tab's sessionStorage, so a reload keeps it too.
 *
 * Two things can scroll: the window, and on desktop with the Assist panel open, the page box beside it (.ap-content).
 * Both are kept. The chat keeps its own place (components/assistant/Assistant.tsx), and lists that load more as you
 * scroll keep their extra cards (components/admin/InfiniteFeed.tsx), so there's something to scroll back to.
 */

type Spot = { win: number; content: number };

const STORE = "ap-scroll";
/** Screens kept: the most recent ones */
const KEEP = 60;
/** How long a screen may take to grow tall enough (its cards and images arriving) before we stop trying */
const MAX_MS = 2500;

let spots: Map<string, Spot> | null = null;

/** The kept places, read from sessionStorage once */
function kept(): Map<string, Spot> {
  if (spots) return spots;
  try {
    spots = new Map(Object.entries(JSON.parse(sessionStorage.getItem(STORE) ?? "{}") as Record<string, Spot>));
  } catch {
    spots = new Map();
  }
  return spots;
}

function remember(key: string, spot: Spot) {
  const all = kept();
  all.delete(key); // re-added last: the newest stay when the oldest go
  all.set(key, spot);
  while (all.size > KEEP) all.delete(all.keys().next().value as string);
  try {
    sessionStorage.setItem(STORE, JSON.stringify(Object.fromEntries(all)));
  } catch {
    // Storage full or blocked (private mode): the places still last until a reload
  }
}

const contentBox = () => document.querySelector<HTMLElement>(".ap-content");

export default function ScrollMemory() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const key = search ? `${pathname}?${search}` : pathname;
  /** The screen being shown, for the scroll listener (which is set up once) */
  const screen = useRef(key);
  /** While putting a screen back: its own scrolling isn't saved (it would save the in-between places) */
  const restoring = useRef(false);
  /** A screen reached after saving something (its address had ?flash=): it opens fresh, even once the message is
   *  taken out of the address, so what was just saved is in view */
  const afterSave = useRef<string | null>(null);

  // Save where each screen is, as it scrolls (once a frame at most)
  useEffect(() => {
    // We put the places back ourselves: the browser's own try comes before the page has loaded, so it lands short
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    let frame = 0;
    const save = () => {
      if (restoring.current || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!restoring.current) remember(screen.current, { win: window.scrollY, content: contentBox()?.scrollTop ?? 0 });
      });
    };
    // Capture: the page box's scrolling doesn't bubble up to the document
    document.addEventListener("scroll", save, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", save, { capture: true });
      cancelAnimationFrame(frame);
    };
  }, []);

  // Coming to a screen seen before: back to its place. Tried each frame until it's reached and stays there, since the
  // page may still be growing (and Next.js scrolls a newly opened page to its top around the same time).
  useLayoutEffect(() => {
    screen.current = key;
    if (new URLSearchParams(search).has("flash")) {
      afterSave.current = pathname;
      return;
    }
    if (afterSave.current === pathname) {
      afterSave.current = null;
      return;
    }
    const spot = kept().get(key);
    // A link to a spot on the page (#customer-payments) goes there instead
    if (!spot || window.location.hash) return;
    restoring.current = true;
    const started = performance.now();
    let frame = 0;
    let steady = 0;
    const stop = () => {
      restoring.current = false;
      cancelAnimationFrame(frame);
      for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.removeEventListener(type, stop);
    };
    // You scrolled or pressed something: you're in charge, we stop
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(type, stop, { passive: true });
    const step = () => {
      const box = contentBox();
      if (Math.abs(window.scrollY - spot.win) > 1) window.scrollTo(0, spot.win);
      if (box && Math.abs(box.scrollTop - spot.content) > 1) box.scrollTop = spot.content;
      const there = Math.abs(window.scrollY - spot.win) <= 1 && (!box || Math.abs(box.scrollTop - spot.content) <= 1);
      steady = there ? steady + 1 : 0;
      if (steady >= 3 || performance.now() - started > MAX_MS) return stop();
      frame = requestAnimationFrame(step);
    };
    step();
    return stop;
  }, [key]);

  return null;
}
