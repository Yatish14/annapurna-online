"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { PER_PAGE_COOKIE } from "@/lib/pagination";
import Icon from "./Icon";

type Props = {
  /** Rows per page now */
  value: number;
  /** Each choice, and the address to go to with it (the page that still has the first row shown now) */
  options: { size: number; href: string }[];
  /** e.g. "Bookings per page" */
  label: string;
};

/**
 * "25 per page ⌄": a small menu to pick how many rows a page shows. The choice is remembered in a cookie, so the
 * tabs, the search and later visits keep it.
 */
export default function PerPage({ value, options, label }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // While open: a click or tap outside closes it, and so does Escape (back to the button)
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    // Start on the current choice, so the arrow keys move from there
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function choose(size: number, href: string) {
    setOpen(false);
    button.current?.focus();
    if (size === value) return;
    document.cookie = `${PER_PAGE_COOKIE}=${size}; path=/; max-age=31536000; samesite=lax`;
    // Same address (already on page 1): the list just needs to load again with the new size
    const here = window.location.pathname + window.location.search;
    startTransition(() => {
      if (href === here) router.refresh();
      else router.replace(href, { scroll: false });
    });
  }

  // Up and Down (and Home, End) move between the choices
  function arrows(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const items = [...(box.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = e.key === "ArrowDown" ? 1 : -1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (at + step + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div
      ref={box}
      className="ap-perpage"
      // Tabbing out of the menu closes it
      onBlur={(e) => {
        if (open && !box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className={`ap-perpage-btn ${pending ? "is-pending" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${label}: ${value}`}
        onClick={() => setOpen((o) => !o)}
      >
        <b>{value}</b> per page
        {pending ? <span className="ap-link-spinner" aria-hidden="true" /> : <Icon name="chevron" size={14} className="ap-perpage-chevron" />}
      </button>
      {open && (
        <div id={menuId} className="ap-perpage-menu" role="menu" aria-label={label} onKeyDown={arrows}>
          <p className="ap-perpage-title" aria-hidden="true">
            {label}
          </p>
          {options.map((o) => (
            <button
              key={o.size}
              type="button"
              role="menuitemradio"
              aria-checked={o.size === value}
              className={o.size === value ? "is-selected" : ""}
              onClick={() => choose(o.size, o.href)}
            >
              {o.size}
              {o.size === value && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
