import { RouteParam } from "@/components/admin/RouteParam";
import { Sk, SkActivity, SkBtn, SkField, SkMoneyPanel, SkPage, SkPanel, SkSumTiles } from "@/components/admin/Skeleton";

/**
 * While one booking loads: (phones) the money card, the quick buttons and the section bar; (desktop) the seven totals;
 * then details, payments, costs and history in the same places and with the same ids as the real page, so phones
 * put them in the same order (admin-mobile.css)
 */
export default function Loading() {
  return (
    <SkPage
      back={{ href: "/admin/expenses/bookings", label: "All bookings" }}
      label="booking"
      head={{
        eyebrow: "Expense Tracker · Booking",
        // The booking number is in the address already
        title: <RouteParam name="tripNo" />,
        subtitle: true,
        side: (
          <>
            <Sk w={64} h={22} round />
            <Sk w={84} h={22} round />
            <SkBtn w={110} h={32} />
            <SkBtn w={90} h={32} />
          </>
        ),
      }}
    >
      {/* Phones only: the money card */}
      <section className="xp-mobbal" aria-hidden="true">
        <span className="xp-mobbal-label">
          <Sk w={90} />
        </span>
        <strong className="xp-mobbal-big">
          <Sk w={150} />
        </strong>
        <Sk w="100%" h={8} block />
        <span className="xp-mobbal-of">
          <Sk w={160} />
        </span>
        <div className="xp-mobbal-mini">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <span>
                <Sk w={50} />
              </span>
              <strong>
                <Sk w={64} />
              </strong>
            </div>
          ))}
        </div>
      </section>
      {/* Phones only: Call · Send balance · Payment · Fuel, then Details · Money · Costs · History */}
      <nav className="xp-quick" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <a key={i}>
            <span>
              <Sk w={22} h={22} />
            </span>
            <Sk w={50} />
          </a>
        ))}
      </nav>
      <nav className="xp-jump" aria-hidden="true">
        {["Details", "Money", "Costs", "History"].map((label) => (
          <a key={label}>{label}</a>
        ))}
      </nav>
      <SkSumTiles n={7} tones={["navy", "green", "red", "plum", "gold", "gold", "green"]} />
      <div className="xp-detail">
        <div className="xp-col">
          <section className="ap-panel" id="details">
            <div className="ap-panel-head">
              <h2>
                <Sk w={90} />
              </h2>
              <Sk w={110} />
            </div>
            <dl className="ap-facts xp-facts" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={i === 4 ? "ap-wide" : ""}>
                  <dt>
                    <Sk w={[70, 56, 84, 60][i % 4]} />
                  </dt>
                  <dd>
                    <Sk w={["80%", "60%", "70%", "50%"][i % 4]} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="ap-panel" id="readings">
            <div className="ap-panel-head">
              <h2>
                <Sk w={160} />
              </h2>
            </div>
            <div className="xp-grid">
              <SkField label={110} />
              <SkField label={100} />
            </div>
            <SkBtn w={130} h={38} />
          </section>
          <SkMoneyPanel id="other-expenses" n={2} />
        </div>
        <div className="xp-col">
          <SkMoneyPanel id="customer-payments" bar n={2} />
          <SkMoneyPanel id="driver-payments" bar n={1} />
          <SkMoneyPanel id="fuel" n={2} />
        </div>
      </div>
      <SkPanel title={90} side="total" className="xp-history">
        <SkActivity days={1} per={3} />
      </SkPanel>
    </SkPage>
  );
}
