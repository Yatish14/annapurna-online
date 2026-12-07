import { FleetCardSkeleton, Sk, SkBtn, SkPage, SkRepeat } from "@/components/admin/Skeleton";

/**
 * While Vehicles & drivers loads: the Vehicles | Drivers tabs (Vehicles open, the default) with the Add button on
 * the right, "Showing …" with the page numbers, and the cards. A loading file can't read ?tab=, so it's always the
 * vehicles' shape (four figures).
 */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Expense Tracker",
        title: "Vehicles & drivers",
        subtitle:
          "The cars and drivers that can be picked when creating a booking. Open one to see its details, edit it or switch it off.",
      }}
    >
      <div className="xp-fleetbar" aria-hidden="true">
        <nav className="xp-fleettabs">
          {[0, 1].map((i) => (
            <a key={i} className={`xp-fleettab${i === 0 ? " is-active sk-dark" : ""}`}>
              <span className="xp-fleettab-icon">
                <Sk w={20} h={20} />
              </span>
              <span className="xp-fleettab-text">
                <Sk w={70} />
                <small>
                  <Sk w={110} />
                </small>
              </span>
              <span className="xp-fleettab-count">
                <Sk w={14} />
              </span>
            </a>
          ))}
        </nav>
        {/* Phones: the open tab's line under the tabs */}
        <p className="xp-fleetnote">
          <Sk w={150} />
        </p>
        {/* The Add button (on phones and tablets the floating "+", not part of the page, so none here) */}
        <Sk w={140} h={46} round className="xp-fleetadd" />
      </div>
      <section className="ap-panel xp-fleetpanel">
        <div className="xp-listbar" aria-hidden="true">
          <span className="ap-muted">
            <Sk w={190} />
          </span>
          <SkBtn w={118} h={34} />
          <span className="sk-pages">
            <SkRepeat n={2}>{(i) => <Sk key={i} w={38} h={38} />}</SkRepeat>
          </span>
        </div>
        <div className="xp-units">
          <SkRepeat n={5}>{(i) => <FleetCardSkeleton key={i} stats={4} />}</SkRepeat>
        </div>
      </section>
    </SkPage>
  );
}
