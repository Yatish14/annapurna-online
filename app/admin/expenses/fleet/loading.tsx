import { Sk, SkBtn, SkField, SkPage, SkPanel } from "@/components/admin/Skeleton";

/** A vehicle or driver in the list: the icon, the name and its facts, the status, the arrow */
function FleetRow({ facts }: { facts: number }) {
  return (
    <li className="xp-rowlink">
      <span className="xp-fleeticon sk-fleeticon">
        <Sk w={20} h={20} className="is-light" />
      </span>
      <div className="xp-fleetmain">
        <span>
          <Sk w={140} />
        </span>
        <span className="ap-muted">
          <Sk w={110} />
        </span>
        <dl className="xp-fleetfacts">
          {Array.from({ length: facts }, (_, i) => (
            <div key={i}>
              <dt>
                <Sk w={44} />
              </dt>
              <dd>
                <Sk w={56} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <Sk w={70} h={24} round className="xp-state" />
    </li>
  );
}

/** While Vehicles & drivers loads: both lists, each with its add form */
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
      <div className="xp-fleet">
        {[
          { facts: 4, fields: 1 },
          { facts: 3, fields: 2 },
        ].map(({ facts, fields }, i) => (
          <SkPanel key={i} title={100} side="link">
            <div className={`xp-addrow ${fields === 2 ? "xp-addrow-2" : ""}`} aria-hidden="true">
              {Array.from({ length: fields }, (_, f) => (
                <SkField key={f} label={90} />
              ))}
              <SkBtn w={80} h={46} />
            </div>
            <ul className="xp-fleetlist" aria-hidden="true">
              {[0, 1, 2].map((r) => (
                <FleetRow key={r} facts={facts} />
              ))}
            </ul>
          </SkPanel>
        ))}
      </div>
    </SkPage>
  );
}
