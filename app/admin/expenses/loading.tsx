import { Sk, SkBtn, SkMonthNav, SkPage, SkPanel, SkRows, SkSearch, SkTable, SkTiles } from "@/components/admin/Skeleton";

/**
 * While the Expense Tracker overview loads. Phones show the one summary card in place of the four tiles, and the
 * owed cards first, the same as the real page (admin-mobile.css does it from the same classes).
 */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Expense Tracker",
        title: "Overview",
        subtitle: "Money in and out for the month, and what is still owed.",
        side: (
          <>
            <SkMonthNav />
            <SkBtn w={140} h={40} />
          </>
        ),
      }}
    >
      {/* Phones only: the month's summary card */}
      <section className="xp-mobsum" aria-hidden="true">
        <span className="xp-mobsum-label">
          <Sk w={110} />
        </span>
        <strong className="xp-mobsum-net">
          <Sk w={150} />
        </strong>
        <Sk w="100%" h={10} block />
        <div className="xp-mobsum-io">
          {[0, 1].map((i) => (
            <div key={i}>
              <span>
                <Sk w={70} />
              </span>
              <strong>
                <Sk w={96} />
              </strong>
            </div>
          ))}
        </div>
      </section>
      <SkTiles n={4} sub />
      <section className="xp-owedrow sk-dark" aria-hidden="true">
        {["is-customer", "is-driver"].map((tone) => (
          <a key={tone} className={`xp-owedcard ${tone}`}>
            <Sk w={42} h={42} className="sk-owedicon" />
            <div>
              <span>
                <Sk w={130} />
              </span>
              <strong>
                <Sk w={120} />
              </strong>
              <small>
                <Sk w={90} />
              </small>
            </div>
          </a>
        ))}
      </section>
      <SkPanel title={200} side="link">
        <SkTable cols={13} rows={3} className="xp-vehtable" />
      </SkPanel>
      <div className="ap-grid-2">
        <SkPanel title={220}>
          <div className="xp-owedsearch">
            <SkSearch />
          </div>
          <SkRows n={4} />
        </SkPanel>
        <SkPanel title={140}>
          <SkRows n={3} />
        </SkPanel>
      </div>
      <div className="ap-grid-2">
        <SkPanel title={170}>
          <SkRows n={2} chip />
        </SkPanel>
        <SkPanel title={210}>
          <SkRows n={3} chip />
        </SkPanel>
      </div>
    </SkPage>
  );
}
