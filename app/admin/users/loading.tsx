import { Sk, SkBtn, SkField, SkLines, SkPage, SkPanel } from "@/components/admin/Skeleton";

/** While Users & roles loads: the three role cards, the team, and the add-a-user form */
export default function Loading() {
  return (
    <SkPage head={{ title: "Users & roles", subtitle: "Who can sign in to this dashboard, and what they're allowed to do." }}>
      <section className="ap-roles" aria-hidden="true">
        {[4, 3, 3].map((lines, i) => (
          <div key={i} className="ap-role-card">
            <Sk w={38} h={38} />
            <Sk w={110} block className="sk-line" />
            <SkLines n={lines} last="70%" />
          </div>
        ))}
      </section>
      <div className="ap-grid-users">
        <SkPanel title={80} side="link">
          <ul className="ap-users" aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="ap-user">
                <Sk round className="ap-avatar" />
                <div className="ap-user-main">
                  <strong>
                    <Sk w={[130, 110, 150, 120][i]} />
                  </strong>
                  <span>
                    <Sk w={96} />
                  </span>
                </div>
                <Sk w={70} h={22} round className="ap-role" />
                <span className="ap-user-meta">
                  <Sk w={120} />
                </span>
              </li>
            ))}
          </ul>
        </SkPanel>
        <SkPanel title={110} className="ap-create">
          <SkField label={50} />
          <SkField label={60} />
          <SkField label={40} />
          <SkField label={70} />
          <SkBtn w="100%" h={44} />
        </SkPanel>
      </div>
    </SkPage>
  );
}
