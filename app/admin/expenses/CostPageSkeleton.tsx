import { SkMoneyPanel, SkMonthNav, SkPage, SkPanel, SkRows, SkSumTiles, SkTabs } from "@/components/admin/Skeleton";

/**
 * While a cost page loads (Repairs, FASTag: CostPage.tsx): the month's four totals, the vehicle chips, the entries,
 * and the totals by vehicle
 */
export default function CostPageSkeleton({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <SkPage head={{ eyebrow: "Expense Tracker", title, subtitle, side: <SkMonthNav /> }}>
      <SkSumTiles n={4} four tones={["gold", "navy", "navy", "plum"]} />
      <SkTabs className="ap-pills xp-costpills" widths={[70, 90, 84]} counts={false} />
      <div className="xp-detail">
        <SkMoneyPanel n={4} />
        <SkPanel title={120} side="link">
          <SkRows n={3} />
        </SkPanel>
      </div>
    </SkPage>
  );
}
