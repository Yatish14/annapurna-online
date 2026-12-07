"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { ModuleAccess } from "@/lib/access";
import Icon from "./Icon";
import { tabsFor } from "./nav";

/**
 * Phones and tablets: the bottom tab bar, in place of the desktop sidebar (hidden on desktop, admin-mobile.css).
 * Annapurna Assist is the raised gold button in the middle; Prints shows how many new orders are waiting. The tabs
 * depend on the person's access (tabsFor): a module they can't open has no tab.
 */
export default function TabBar({ printCount, access }: { printCount: number; access: ModuleAccess }) {
  const tabs = tabsFor(access);
  const pathname = usePathname();
  const search = useSearchParams();

  // Phones: filter chips (All · Upcoming · … · Cancelled) are one line you swipe. Bring the chosen one into view, so
  // "Cancelled" isn't left off the edge after choosing it. Rows that fit (every row on desktop) are left alone.
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".ap-tabs, .ap-pills").forEach((row) => {
      if (row.scrollWidth <= row.clientWidth) return;
      const chip = row.querySelector<HTMLElement>("a.is-active");
      if (chip) row.scrollLeft += chip.getBoundingClientRect().left - row.getBoundingClientRect().left - 14;
    });
  }, [pathname, search]);
  // The first tab that claims this page; if none does, the page is one of More's
  const active = tabs.find((t) => t.match(pathname))?.href ?? "/admin/more";

  return (
    <nav className="ap-tabbar" aria-label="Main">
      {tabs.map((t) => {
        const isActive = t.href === active;
        const isAssist = t.href === "/admin/assistant";
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`ap-tab ${isAssist ? "ap-tab-assist" : ""} ${isActive ? "is-active" : ""}`}
            aria-current={isActive ? "page" : undefined}
          >
            <span className="ap-tab-icon">
              <Icon name={t.icon} size={isAssist ? 26 : 23} />
              {t.href === "/admin/print" && printCount > 0 && (
                <span className="ap-tab-badge" aria-label={`${printCount} new`}>
                  {printCount > 99 ? "99+" : printCount}
                </span>
              )}
            </span>
            <span className="ap-tab-label">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
