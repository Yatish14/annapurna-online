import { Sk, SkBtn, SkEditableHead, SkMoneyPanel, SkPage, SkPanel, SkRows, SkSumTiles } from "@/components/admin/Skeleton";

/** While a driver loads: the period switch, six totals, what's still to pay, payments, and their bookings */
export default function Loading() {
  return (
    <SkPage
      back={{ href: "/admin/expenses/fleet?tab=drivers", label: "Vehicles & drivers" }}
      label="driver"
      header={
        <SkEditableHead
          eyebrow="Expense Tracker · Driver"
          side={
            <>
              <Sk w={70} h={24} round />
              <SkBtn w={74} h={32} />
              <SkBtn w={110} h={32} />
            </>
          }
        />
      }
    >
      {/* All time · Month · Dates */}
      <div className="xp-period" aria-hidden="true">
        <nav className="xp-seg">
          {[56, 44, 40].map((w, i) => (
            <a key={i} className={i === 0 ? "sk-tab is-active" : "sk-tab"}>
              <Sk w={w} />
            </a>
          ))}
        </nav>
      </div>
      <SkSumTiles n={6} tones={["navy", "navy", "navy", "gold", "green", "red"]} />
      <div className="xp-detail">
        <SkPanel title={110}>
          <SkRows n={3} />
        </SkPanel>
        <SkMoneyPanel n={3} />
      </div>
      <SkPanel title={100} side="link">
        <SkRows n={4} chip badge />
      </SkPanel>
    </SkPage>
  );
}
