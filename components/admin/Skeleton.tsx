import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import Icon from "./Icon";

/*
 * Skeletons: grey, shimmering stand-ins shown while a page loads (each page's loading.tsx) and while more bookings
 * load on a phone. They are built from the real pages' classes (ap-panel, ap-card, xp-trip, xp-sumtile, …) with grey
 * bars in place of the words, so desktop and phone CSS lay them out exactly like the page that's coming.
 * Only things known before any data loads are real: page titles, back links.
 */

type Size = number | string;
const px = (v: Size | undefined) => (typeof v === "number" ? `${v}px` : v);
const times = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * One grey bar. Inside text it is one line of that text tall (its height is in em), so rows keep their real height.
 * w, h: a number is pixels, a string any CSS length ("60%"). round: a pill (badges, buttons). block: on its own line.
 */
export function Sk({ w, h, round, block, className = "" }: { w?: Size; h?: Size; round?: boolean; block?: boolean; className?: string }) {
  const style: CSSProperties = { width: px(w), height: px(h) };
  return <i className={`sk ${round ? "is-round" : ""} ${block ? "is-block" : ""} ${className}`} style={style} aria-hidden="true" />;
}

/** A button-sized pill */
export const SkBtn = ({ w = 120, h = 36 }: { w?: Size; h?: Size }) => <Sk w={w} h={h} round />;

/** n copies of something */
export function SkRepeat({ n, children }: { n: number; children: (i: number) => ReactNode }) {
  return <>{times(n).map((i) => children(i))}</>;
}

/** Text lines of a paragraph, the last one shorter */
export function SkLines({ n = 2, last = "60%" }: { n?: number; last?: Size }) {
  return (
    <>
      {times(n).map((i) => (
        <Sk key={i} w={i === n - 1 ? last : "100%"} block className="sk-line" />
      ))}
    </>
  );
}

// ---------- Page and header ----------

/** "← All bookings" above a page's header: a real link, it doesn't wait for anything */
export function SkBack({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="ap-link xp-back">
      <Icon name="arrow" size={15} className="xp-flip" /> {label}
    </Link>
  );
}

type HeadProps = {
  eyebrow?: string;
  /** Known titles are shown as they are (or read from the address: RouteParam); a name isn't known yet: a bar */
  title?: ReactNode;
  /** Known subtitles likewise; true: a bar */
  subtitle?: string | true;
  /** Right-hand side of the header: buttons, month arrows (as skeletons) */
  side?: ReactNode;
};

/** The page header (components/admin/PageHeader.tsx), with bars where the words aren't known yet */
export function SkHead({ eyebrow, title, subtitle, side }: HeadProps) {
  return (
    <header className="ap-pagehead">
      <div>
        {eyebrow && <span className="ap-eyebrow">{eyebrow}</span>}
        <h1>{title ?? <Sk w={220} />}</h1>
        {subtitle === true ? (
          <p>
            <Sk w={320} />
          </p>
        ) : (
          subtitle && <p>{subtitle}</p>
        )}
      </div>
      {side && <div className="ap-pagehead-side">{side}</div>}
    </header>
  );
}

/** A vehicle's or driver's header (components/expenses/EditableHeader.tsx): name and status not known yet */
export function SkEditableHead({ eyebrow, subtitle, side }: { eyebrow: string; subtitle?: string | true; side?: ReactNode }) {
  return (
    <header className="xp-editablehead">
      <span className="ap-eyebrow">{eyebrow}</span>
      <div className="xp-headrow">
        <div className="xp-titlerow">
          <h1>
            <Sk w={220} />
          </h1>
        </div>
        {side && <div className="xp-headside">{side}</div>}
      </div>
      <p className="xp-headsub">{subtitle === true || !subtitle ? <Sk w={300} /> : subtitle}</p>
    </header>
  );
}

const isBackLink = (v: unknown): v is { href: string; label: string } =>
  typeof v === "object" && v !== null && typeof (v as { href?: unknown }).href === "string" && "label" in v;

/**
 * A loading page: (a back link,) the header, then the page's skeleton. Screen readers hear "Loading …".
 * head: the page header's words; header: a different, ready-made header (SkEditableHead) instead.
 */
export function SkPage({
  back,
  head,
  header,
  label,
  className = "",
  children,
}: {
  /** The back link's address and words, or a ready-made link (BackToBooking) */
  back?: { href: string; label: string } | ReactNode;
  head?: HeadProps;
  header?: ReactNode;
  /** What's loading, for screen readers (defaults to the title) */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <main className={`ap-page sk-page ${className}`} aria-busy="true">
      {/* The back link and the header first: phones' navy app header styles the page's first children */}
      {isBackLink(back) ? <SkBack {...back} /> : back}
      {header ?? <SkHead {...head} />}
      {children}
      <span className="sr-only" role="status">
        Loading {label ?? (typeof head?.title === "string" ? head.title : "page")}
      </span>
    </main>
  );
}

/** Month arrows ("‹ December 2026 ›") in a header */
export function SkMonthNav() {
  return (
    <div className="ap-cal-nav" aria-hidden="true">
      <Sk w={32} h={32} round />
      <strong>
        <Sk w={110} />
      </strong>
      <Sk w={32} h={32} round />
    </div>
  );
}

// ---------- Lists and panels ----------

/** Filter chips (All · Upcoming · …) with their counts; the first one chosen */
export function SkTabs({ widths, counts = true, className = "ap-tabs" }: { widths: number[]; counts?: boolean; className?: string }) {
  return (
    <nav className={className} aria-hidden="true">
      {widths.map((w, i) => (
        // No href: a stand-in that only borrows the chips' look
        <a key={i} className={i === 0 ? "sk-tab is-active" : "sk-tab"}>
          <Sk w={w} />
          {counts && (
            <span className="ap-count">
              <Sk w={10} />
            </span>
          )}
        </a>
      ))}
    </nav>
  );
}

/** The search box */
export function SkSearch() {
  return (
    <div className="ap-search" aria-hidden="true">
      <Sk w={16} h={16} round />
      <Sk w="55%" />
    </div>
  );
}

/** The row above a list: filter chips on the left, search (or something else) on the right */
export function SkToolbar({ tabs, counts, right = <SkSearch /> }: { tabs?: number[]; counts?: boolean; right?: ReactNode }) {
  return (
    <div className="ap-toolbar">
      {tabs ? <SkTabs widths={tabs} counts={counts} /> : <span />}
      {right}
    </div>
  );
}

/** A white panel, with its heading line (a title, and something small on the right) */
export function SkPanel({
  title = 180,
  side,
  className = "",
  children,
}: {
  /** The heading's width, or false for none */
  title?: Size | false;
  /** Right of the heading: "link" (a short bar), "button" (a pill) or "total" (an amount) */
  side?: "link" | "button" | "total";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section className={`ap-panel ${className}`}>
      {title !== false && (
        <div className="ap-panel-head">
          <h2>
            <Sk w={title} />
          </h2>
          {side === "button" ? <SkBtn w={90} h={30} /> : side && <Sk w={side === "total" ? 90 : 70} />}
        </div>
      )}
      {children}
    </section>
  );
}

/** Rows of a panel (ul.ap-rows): a date chip, two lines, and something on the right */
export function SkRows({ n = 4, chip, badge, right = true }: { n?: number; chip?: boolean; badge?: boolean; right?: boolean }) {
  return (
    <ul className="ap-rows" aria-hidden="true">
      {times(n).map((i) => (
        <li key={i} className="ap-row">
          {chip && (
            <span className="ap-datechip">
              <Sk w={22} h={18} />
              <Sk w={26} h={7} />
            </span>
          )}
          <div className="ap-row-main">
            <strong>
              <Sk w={["52%", "40%", "60%", "46%"][i % 4]} />
            </strong>
            <span>
              <Sk w={["74%", "62%", "80%", "56%"][i % 4]} />
            </span>
          </div>
          {badge && <Sk w={62} h={18} round />}
          {right && (
            <span className="ap-row-ref">
              <Sk w={64} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Big tiles (section.ap-tiles): an icon, a label, a number (and a line under it) */
export function SkTiles({ n = 4, sub }: { n?: number; sub?: boolean }) {
  return (
    <section className="ap-tiles" aria-hidden="true">
      {times(n).map((i) => (
        <div key={i} className="ap-tile">
          <span className="ap-tile-icon">
            <Sk w={40} h={40} />
          </span>
          <span className="ap-tile-label">
            <Sk w={90} />
          </span>
          <strong className="ap-tile-value">
            <Sk w={110} />
          </strong>
          {sub && (
            <span className="xp-tilesub">
              <Sk w={80} />
            </span>
          )}
        </div>
      ))}
    </section>
  );
}

/** Small summary tiles (section.xp-sumtiles): a label and an amount */
export function SkSumTiles({ n, four, tones = [] }: { n: number; four?: boolean; tones?: string[] }) {
  return (
    <section className={`xp-sumtiles ${four ? "xp-sumtiles-4" : ""}`} aria-hidden="true">
      {times(n).map((i) => (
        <div key={i} className={`xp-sumtile ${tones[i] ? `is-${tones[i]}` : ""}`}>
          <span>
            <Sk w={[70, 56, 84, 64][i % 4]} />
          </span>
          <strong>
            <Sk w={[96, 80, 110, 70][i % 4]} />
          </strong>
        </div>
      ))}
    </section>
  );
}

/** Entries of money in or out (ul.xp-ledger): amount and what, then who and when */
export function SkLedger({ n = 3 }: { n?: number }) {
  return (
    <ul className="xp-ledger" aria-hidden="true">
      {times(n).map((i) => (
        <li key={i}>
          <div className="xp-ledger-main">
            <strong>
              <Sk w={76} />
            </strong>
            <span className="xp-ledger-what">
              <Sk w={[110, 80, 130][i % 3]} />
            </span>
          </div>
          <div className="xp-ledger-meta">
            <Sk w={[170, 140, 190][i % 3]} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A money panel (payments, fuel, repairs, a loan): heading and total, (three amounts,) entries, an "Add" button */
export function SkMoneyPanel({ bar, n = 3, id }: { bar?: boolean; n?: number; id?: string }) {
  return (
    <section className="ap-panel xp-money" id={id}>
      <div className="ap-panel-head">
        <h2>
          <Sk w={150} />
        </h2>
        <Sk w={80} />
      </div>
      {bar && (
        <div className="xp-moneybar" aria-hidden="true">
          {times(3).map((i) => (
            <div key={i}>
              <span>
                <Sk w={56} />
              </span>
              <strong>
                <Sk w={74} />
              </strong>
            </div>
          ))}
        </div>
      )}
      {bar && <div className="sk-gap" />}
      <SkLedger n={n} />
      <SkBtn w={110} h={32} />
    </section>
  );
}

/** A table (table.xp-table): headings and rows of short values. Phones show each row as a card (admin.css) */
export function SkTable({ cols, rows = 4, className = "" }: { cols: number; rows?: number; className?: string }) {
  return (
    <div className="xp-tablewrap" aria-hidden="true">
      <table className={`xp-table ${className}`}>
        <thead>
          <tr>
            {times(cols).map((c) => (
              <th key={c}>
                <Sk w={c === 0 ? 70 : 48} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {times(rows).map((r) => (
            <tr key={r}>
              {times(cols).map((c) => (
                <td key={c}>
                  <Sk w={c === 0 ? [96, 80, 110, 88][r % 4] : [52, 40, 60, 46][(r + c) % 4]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Activity entries by day (components/admin/ActivityFeed.tsx): an icon on the time line, what happened, when */
export function SkActivity({ days = 2, per = 4 }: { days?: number; per?: number }) {
  return (
    <>
      {times(days).map((d) => (
        <div key={d} className="ap-act-day" aria-hidden="true">
          <h3>
            <Sk w={90} />
          </h3>
          <ul className="ap-acts">
            {times(per).map((i) => (
              <li key={i} className="ap-act">
                <span className="ap-act-icon">
                  <Sk w={36} h={36} round />
                </span>
                <div className="ap-act-main">
                  <p>
                    <Sk w={["72%", "58%", "80%", "64%"][i % 4]} />
                  </p>
                  <span className="ap-act-details">
                    <Sk w={["46%", "38%", "52%", "30%"][i % 4]} />
                  </span>
                </div>
                <div className="ap-act-side">
                  <time>
                    <Sk w={48} />
                  </time>
                  <span>
                    <Sk w={60} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

// ---------- Forms ----------

/** A form field: its label, and an empty box the size of the input */
export function SkField({ label = 90, tall }: { label?: Size; tall?: boolean }) {
  return (
    <div className="ap-field" aria-hidden="true">
      <span>
        <Sk w={label} />
      </span>
      <span className={`sk-input ${tall ? "is-tall" : ""}`}>
        <Sk w="45%" />
      </span>
    </div>
  );
}

/** The booking form (components/expenses/TripForm.tsx): on phones one step at a time, like the real one */
export function SkTripForm() {
  // The sections and the phone step each belongs to (Referred by goes with the customer)
  const sections: { step: number; title: number; fields: number; grid?: string }[] = [
    { step: 1, title: 110, fields: 2 },
    { step: 2, title: 230, fields: 4 },
    { step: 3, title: 80, fields: 2 },
    { step: 1, title: 140, fields: 2 },
    { step: 4, title: 260, fields: 4, grid: "xp-grid xp-grid-4" },
    { step: 4, title: 120, fields: 1 },
  ];
  return (
    <div className="xp-form" data-step="1" aria-hidden="true">
      <nav className="xp-steps">
        <p>
          <Sk w="55%" />
        </p>
        <ol>
          {times(4).map((i) => (
            <li key={i} className={i === 0 ? "is-now" : ""}>
              {/* A button like the real step, so it gets the same bar above it; not pressable */}
              <button type="button" tabIndex={-1} disabled>
                <Sk w="70%" />
              </button>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <section key={i} className="ap-panel xp-section" data-step={s.step}>
          <h2>
            <Sk w={s.title} />
          </h2>
          {s.fields === 1 ? (
            <SkField label={70} tall />
          ) : (
            <div className={s.grid ?? "xp-grid"}>
              {times(s.fields).map((f) => (
                <SkField key={f} label={[80, 110, 70, 96][f % 4]} />
              ))}
            </div>
          )}
        </section>
      ))}
      <div className="xp-formbar">
        <SkBtn w={96} h={44} />
        <SkBtn w={150} h={44} />
      </div>
    </div>
  );
}

// ---------- Cards ----------

/**
 * A vehicle or driver in the Vehicles & drivers list (components/expenses/FleetCard.tsx): the icon, the name and its
 * status line, and its figures (4 for a vehicle, 2 for a driver)
 */
export function FleetCardSkeleton({ stats = 4 }: { stats?: number }) {
  return (
    <article className="xp-unit sk-card" aria-hidden="true">
      <span className="xp-unit-icon">
        <Sk w={22} h={22} className="is-light" />
      </span>
      <div className="xp-unit-main">
        <p className="xp-unit-title">
          <Sk w={150} />
        </p>
        <p className="xp-unit-sub">
          <Sk w={74} h={22} round />
          <Sk w={96} />
        </p>
      </div>
      <dl className="xp-unit-stats">
        <SkRepeat n={stats}>
          {(i) => (
            <div key={i}>
              <dt>
                <Sk w={46} />
              </dt>
              <dd>
                <Sk w={58} />
              </dd>
            </div>
          )}
        </SkRepeat>
      </dl>
    </article>
  );
}

/** A booking in the list (components/expenses/TripCard.tsx), the same parts in the same places */
export function TripCardSkeleton() {
  return (
    <div className="ap-card xp-trip sk-card" aria-hidden="true">
      {/* Phones: the date tile */}
      <span className="xp-datetile">
        <Sk w={24} h={20} />
        <Sk w={26} h={7} />
        <Sk w={30} h={6} />
      </span>
      <div className="ap-card-head">
        <div className="ap-card-title">
          <span className="ap-ref xp-tripno">
            <Sk w={64} />
          </span>
          <span className="xp-badges">
            <Sk w={64} h={18} round />
          </span>
        </div>
        <span className="xp-dates">
          <Sk w={170} />
        </span>
      </div>
      <div className="ap-customer">
        <strong>
          <Sk w={150} />
        </strong>
        {/* An <a> like the real mobile number, so phones hide it the same way */}
        <a>
          <Sk w={96} />
        </a>
      </div>
      <dl className="ap-facts xp-cardfacts">
        {[
          [96, "78%", ""],
          [48, "64%", ""],
          [90, "70%", "xp-fact-paid"],
          [60, "55%", "xp-fact-driver"],
        ].map(([dt, dd, cls], i) => (
          <div key={i} className={cls as string}>
            <dt>
              <Sk w={dt} />
            </dt>
            <dd>
              <Sk w={dd} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="ap-card-foot">
        <span className="ap-by">
          <Sk w={190} />
        </span>
        <SkBtn w={128} h={32} />
      </div>
      {/* Phones: what's still owed, on the right */}
      <span className="xp-tripamt">
        <Sk w={56} h={16} />
        <Sk w={26} h={8} />
      </span>
    </div>
  );
}

/** A print order (components/admin/PrintOrderCard.tsx): number and status, customer, its files, the buttons */
export function PrintOrderSkeleton({ files = 1 }: { files?: number }) {
  return (
    <div className="ap-card ap-porder sk-card" aria-hidden="true">
      <div className="ap-card-head">
        <div className="ap-card-title">
          <span className="ap-porder-no">
            <Sk w={70} />
          </span>
          <Sk w={56} h={18} round />
        </div>
        <div className="ap-customer">
          <strong>
            <Sk w={120} />
          </strong>
          <span className="ap-muted">
            <Sk w={90} />
          </span>
        </div>
      </div>
      <ul className="ap-pfiles">
        {times(files).map((f) => (
          <li key={f} className="ap-pfile">
            <span className="ap-pfile-icon">
              <Sk w={20} h={24} />
            </span>
            <div className="ap-pfile-main">
              <strong>
                <Sk w="70%" />
              </strong>
              <span className="ap-muted">
                <Sk w={60} />
              </span>
              <div className="ap-chips">
                {[34, 46, 40, 52].map((w, i) => (
                  <span key={i} className="ap-chip">
                    <Sk w={w} />
                  </span>
                ))}
              </div>
            </div>
            <div className="ap-pfile-actions">
              <SkBtn w={88} h={32} />
            </div>
          </li>
        ))}
      </ul>
      <div className="ap-card-foot">
        <span className="ap-by">
          <Sk w={170} />
        </span>
        <div className="ap-actions">
          <SkBtn w={120} h={32} />
        </div>
      </div>
    </div>
  );
}

/** The Activity pages (Printout, Expense Tracker, Car Bookings): the same feed with its own header */
export function SkActivityPage({ eyebrow, subtitle }: { eyebrow: string; subtitle: string }) {
  return (
    <SkPage head={{ eyebrow, title: "Activity", subtitle }}>
      <section className="ap-panel">
        <SkToolbar tabs={[76, 70, 40]} counts={false} right={<Sk w={70} />} />
        <SkActivity days={2} per={4} />
      </section>
    </SkPage>
  );
}
