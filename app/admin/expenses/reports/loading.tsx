import { Sk, SkBtn, SkMonthNav, SkPage, SkSumTiles, SkTable, SkToolbar } from "@/components/admin/Skeleton";

/** While Reports loads: month controls, the report tabs and PDF button, then a report's totals and tables */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Expense Tracker",
        title: "Reports",
        subtitle: "The month's bookings, customers, drivers and vehicles. Download any of them as a PDF.",
        side: (
          <>
            <SkMonthNav />
            <SkBtn w={190} h={40} />
          </>
        ),
      }}
    >
      <section className="ap-panel xp-reportview">
        <SkToolbar tabs={[22, 60, 70, 52, 62]} counts={false} right={<SkBtn w={150} h={40} />} />
        <div className="xp-reportbody" aria-hidden="true">
          <h2 className="xp-reporttitle">
            <Sk w={240} />
          </h2>
          <SkSumTiles n={4} tones={["navy", "green", "red", "gold"]} />
          {[6, 5].map((cols, i) => (
            <section key={i} className="xp-rsection">
              <h3>
                <Sk w={140} />
              </h3>
              <SkTable cols={cols} rows={4} />
            </section>
          ))}
        </div>
      </section>
    </SkPage>
  );
}
