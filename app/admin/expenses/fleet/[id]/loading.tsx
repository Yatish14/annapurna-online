import { Sk, SkBtn, SkEditableHead, SkMoneyPanel, SkPage, SkPanel, SkRows, SkSumTiles } from "@/components/admin/Skeleton";

/** While a vehicle loads: its eight totals, loan and insurance, fuel, repairs and FASTag, and its latest bookings */
export default function Loading() {
  return (
    <SkPage
      back={{ href: "/admin/expenses/fleet", label: "Vehicles & drivers" }}
      label="vehicle"
      header={
        <SkEditableHead
          eyebrow="Expense Tracker · Vehicle"
          subtitle="Loan, insurance, fuel, repairs and FASTag. Fuel includes what was filled on its bookings and what was added to the vehicle directly."
          side={
            <>
              <Sk w={70} h={24} round />
              <SkBtn w={110} h={32} />
            </>
          }
        />
      }
    >
      <SkSumTiles n={8} tones={Array(8).fill("navy")} />
      <div className="xp-detail">
        <SkMoneyPanel bar n={2} />
        <SkMoneyPanel bar n={2} />
      </div>
      <div className="xp-detail">
        <SkMoneyPanel n={3} />
        <SkMoneyPanel n={2} />
        <SkMoneyPanel n={2} />
      </div>
      <SkPanel title={150} side="link">
        <SkRows n={4} chip badge />
      </SkPanel>
    </SkPage>
  );
}
