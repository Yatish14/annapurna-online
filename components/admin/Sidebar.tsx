"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/login/actions";
import type { ModuleAccess } from "@/lib/access";
import { lock, LOCKED } from "@/lib/viewOnly";
import Icon, { type IconName } from "./Icon";
import LinkPending from "./LinkPending";
import Lotus from "./Lotus";
import { activityLocked, modulesFor } from "./nav";
import { MODULES_COOKIE, SIDEBAR_COOKIE, type ModuleId } from "./sidebarCookie";

type Props = {
  /** role/roleLabel: the pill under their name, its colour and words (accessLabel in lib/auth.ts) */
  user: { name: string; mobile: string; role: string; roleLabel: string; initials: string };
  /** What they can open: modules with no access aren't listed (lib/access.ts) */
  access: ModuleAccess;
  /** New print orders */
  printCount: number;
  /** Set when they can't open Users & roles: it still shows, greyed out, and says why when pressed */
  lockUsers?: string;
  /** Desktop: start with the icon-only sidebar (remembered in a cookie) */
  initialCollapsed: boolean;
  /** Modules that were left open (remembered in a cookie) */
  initialOpen: ModuleId[];
  /** The site is using the database on this computer (Docker or PGlite), not the real data */
  localData?: boolean;
};

const LOCAL_DATA_NOTE = "This copy of the site uses the database on this computer (sample data), not the real data on Neon.";

type Item = { href: string; label: string; icon: IconName; badge?: number; locked?: string };
type Module = { id: ModuleId; label: string; icon: IconName; items: Item[] };

// Module home pages are only "active" on exactly their own URL
const EXACT = new Set(["/admin/print", "/admin/expenses"]);

const isDesktop = () => window.matchMedia("(min-width: 1001px)").matches;

export default function Sidebar(props: Props) {
  const { user, access, printCount, lockUsers, initialCollapsed, initialOpen, localData } = props;
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed); // desktop icon-only mode
  const [flyout, setFlyout] = useState<{ id: ModuleId; top: number; left: number } | null>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);

  // The shared menu (nav.ts): only the modules they can open, plus the new orders count, and each activity log greyed
  // out for read only
  const modules: Module[] = modulesFor(access).map((m) => ({
    ...m,
    items: m.items.map((i) => ({
      ...i,
      badge: i.href === "/admin/print" ? printCount : undefined,
      locked: i.lock === "activity" ? activityLocked(m, access, LOCKED.activity) : undefined,
    })),
  }));

  const isActive = (href: string) => (EXACT.has(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const activeModule = modules.find((m) => m.items.some((i) => isActive(i.href)))?.id;

  // The module of the current page is always open
  const [open, setOpen] = useState<ModuleId[]>(() =>
    activeModule && !initialOpen.includes(activeModule) ? [...initialOpen, activeModule] : initialOpen,
  );

  useEffect(() => {
    setFlyout(null);
    if (activeModule) setOpen((ids) => (ids.includes(activeModule) ? ids : [...ids, activeModule]));
  }, [pathname, activeModule]);

  // Close the collapsed-mode pop-out on outside click or Escape
  useEffect(() => {
    if (!flyout) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Element;
      if (!flyoutRef.current?.contains(target) && !target.closest?.(".ap-mod-head")) setFlyout(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFlyout(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [flyout]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    setFlyout(null);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  }

  function onModuleClick(m: Module, button: HTMLButtonElement) {
    if (collapsed && isDesktop()) {
      const rect = button.getBoundingClientRect();
      setFlyout((f) => (f?.id === m.id ? null : { id: m.id, top: rect.top, left: rect.right + 12 }));
      return;
    }
    const next = open.includes(m.id) ? open.filter((id) => id !== m.id) : [...open, m.id];
    setOpen(next);
    document.cookie = `${MODULES_COOKIE}=${next.join("-") || "none"}; path=/; max-age=31536000; samesite=lax`;
  }

  const link = (item: Item, inFlyout = false) => (
    <Link
      key={item.href}
      href={item.href}
      className={isActive(item.href) ? "is-active" : ""}
      title={collapsed && !inFlyout ? item.label : undefined}
      {...lock(item.locked)}
    >
      <span className="ap-nav-icon">
        <Icon name={item.icon} />
        {item.badge ? <span className="ap-nav-dot" aria-hidden="true" /> : null}
      </span>
      <span className="ap-nav-text">{item.label}</span>
      <LinkPending>{item.badge ? <span className="ap-nav-badge">{item.badge}</span> : null}</LinkPending>
    </Link>
  );

  const flyoutModule = flyout && modules.find((m) => m.id === flyout.id);

  return (
    <>
      {/* Phones: the top bar. The pages are in the bottom tabs (TabBar.tsx) and the More page, not in a drawer */}
      <header className="ap-mobilebar">
        <div className="ap-mobilebar-brand">
          <Lotus size={28} />
          <strong>Annapurna</strong>
          {localData && (
            <span className="ap-localdata-chip" title={LOCAL_DATA_NOTE}>
              Local
            </span>
          )}
        </div>
        <Link href="/admin/account" className="ap-avatar ap-avatar-sm" aria-label={`${user.name}: my account`}>
          {user.initials}
        </Link>
      </header>

      <aside className={`ap-side ${collapsed ? "is-collapsed" : ""}`} aria-label="Dashboard navigation">
        <div className="ap-side-brand">
          <Lotus size={38} />
          <div className="ap-side-brandtext">
            <strong>Annapurna</strong>
            <span>Admin console</span>
          </div>
          <button
            type="button"
            className="ap-iconbtn ap-side-toggle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCollapsed}
          >
            <Icon name="collapse" size={19} />
          </button>
        </div>

        {localData && (
          <div className="ap-localdata" title={LOCAL_DATA_NOTE} role="note" aria-label={LOCAL_DATA_NOTE}>
            <span className="ap-localdata-dot" aria-hidden="true" />
            <span className="ap-localdata-text">Local data</span>
          </div>
        )}

        <nav className="ap-nav">
          {/* Every role sees it; viewers get it view only */}
          <div className={`ap-mod ap-mod-assist ${isActive("/admin/assistant") ? "has-active" : ""}`}>
            {link({ href: "/admin/assistant", label: "Annapurna Assist", icon: "sparkle" })}
          </div>
          <span className="ap-nav-label">Modules</span>
          {modules.map((m) => {
            const isOpen = open.includes(m.id);
            const badge = m.items.reduce((sum, i) => sum + (i.badge ?? 0), 0);
            return (
              <div
                key={m.id}
                className={`ap-mod ${isOpen ? "is-open" : ""} ${activeModule === m.id ? "has-active" : ""} ${flyout?.id === m.id ? "is-flyout" : ""}`}
              >
                <button
                  type="button"
                  className="ap-mod-head"
                  aria-expanded={collapsed ? flyout?.id === m.id : isOpen}
                  aria-controls={`ap-mod-${m.id}`}
                  title={collapsed ? m.label : undefined}
                  onClick={(e) => onModuleClick(m, e.currentTarget)}
                >
                  <span className="ap-nav-icon">
                    <Icon name={m.icon} />
                    {badge ? <span className="ap-nav-dot" aria-hidden="true" /> : null}
                  </span>
                  <span className="ap-nav-text">{m.label}</span>
                  {!isOpen && badge ? <span className="ap-nav-badge">{badge}</span> : null}
                  <Icon name="chevron" size={16} className="ap-mod-chevron" />
                </button>
                <div className="ap-mod-items" id={`ap-mod-${m.id}`}>
                  <div>{m.items.map((item) => link(item))}</div>
                </div>
              </div>
            );
          })}

          <div className={`ap-mod ap-mod-single ${isActive("/admin/users") ? "has-active" : ""}`}>
            {link({ href: "/admin/users", label: "Users & roles", icon: "users", locked: lockUsers })}
          </div>
        </nav>

        <div className="ap-side-foot">
          <Link
            href="/admin/account"
            className={`ap-me ${isActive("/admin/account") ? "is-active" : ""}`}
            title={collapsed ? `${user.name} · ${user.roleLabel} · My account` : "My account"}
          >
            <span className="ap-avatar">{user.initials}</span>
            <div className="ap-me-text">
              <strong>{user.name}</strong>
              <span className={`ap-role is-${user.role}`}>{user.roleLabel}</span>
            </div>
          </Link>
          <form action={logout}>
            <button type="submit" className="ap-logout" title={collapsed ? "Log out" : undefined}>
              <Icon name="logout" size={17} /> <span className="ap-logout-text">Log out</span>
            </button>
          </form>
        </div>
      </aside>

      {flyout && flyoutModule && (
        <div
          ref={flyoutRef}
          className="ap-flyout"
          style={{ top: Math.min(flyout.top, window.innerHeight - 60 - flyoutModule.items.length * 46), left: flyout.left }}
          role="menu"
          aria-label={flyoutModule.label}
        >
          <span className="ap-flyout-title">{flyoutModule.label}</span>
          <nav className="ap-nav">{flyoutModule.items.map((item) => link(item, true))}</nav>
        </div>
      )}
    </>
  );
}
