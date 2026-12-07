import { Sk, SkBtn, SkLines, SkPage, SkPanel } from "@/components/admin/Skeleton";

/** While Users & roles loads: the header Add button, the four access cards, and the team list */
export default function Loading() {
  return (
    <SkPage head={{ title: "Users & roles", subtitle: "Who can sign in, and what each person can see and change in each module.", side: <SkBtn w={120} h={40} /> }}>
      <section className="ap-roles" aria-hidden="true">
        {[4, 3, 3, 3].map((lines, i) => (
          <div key={i} className="ap-role-card">
            <Sk w={38} h={38} />
            <Sk w={110} block className="sk-line" />
            <SkLines n={lines} last="70%" />
          </div>
        ))}
      </section>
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
              <div className="ap-user-access">
                <Sk w={i === 0 ? 150 : 170} h={24} round />
                {i > 0 && <Sk w={200} h={24} round />}
              </div>
              <span className="ap-user-meta">
                <Sk w={220} />
              </span>
            </li>
          ))}
        </ul>
      </SkPanel>
    </SkPage>
  );
}
