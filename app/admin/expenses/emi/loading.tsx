import { Sk, SkMoneyPanel, SkPage, SkPanel, SkSumTiles, SkTable } from "@/components/admin/Skeleton";

/** While EMI & insurance loads: the four totals, the table of all vehicles, then each vehicle's loan and insurance */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Expense Tracker",
        title: "EMI & insurance",
        subtitle: "Every vehicle's loan and insurance policy in one place: mark an EMI as paid, renew a policy, and see what is due.",
      }}
    >
      <SkSumTiles n={4} four tones={["navy", "gold", "green", "plum"]} />
      <SkPanel title={120}>
        <SkTable cols={8} rows={3} />
      </SkPanel>
      {[0, 1].map((v) => (
        <div key={v}>
          <div className="xp-vehiclehead" aria-hidden="true">
            <h2>
              <Sk w={160} />
            </h2>
            <Sk w={90} />
          </div>
          <div className="xp-detail">
            <SkMoneyPanel bar n={2} />
            <SkMoneyPanel bar n={2} />
          </div>
        </div>
      ))}
    </SkPage>
  );
}
