import { Sk, SkPage } from "@/components/admin/Skeleton";

/** While the More page loads (phones): you, then the groups of links */
export default function Loading() {
  return (
    <SkPage head={{ title: "More" }} className="mo-page">
      {/* <a> without href: borrows the rows' look, isn't a link */}
      <a className="mo-me" aria-hidden="true">
        <Sk w={50} h={50} round />
        <span className="mo-me-text">
          <strong>
            <Sk w={130} />
          </strong>
          <span>
            <Sk w={90} />
          </span>
        </span>
      </a>
      {[3, 6, 2].map((rows, g) => (
        <section key={g} className="mo-group" aria-hidden="true">
          <h2 className="mo-label">
            <Sk w={90} />
          </h2>
          <div className="mo-list">
            {Array.from({ length: rows }, (_, i) => (
              <a key={i} className="mo-row">
                <span className="mo-tile">
                  <Sk w={18} h={18} />
                </span>
                <span className="mo-text">
                  <strong>
                    <Sk w={[110, 90, 130][i % 3]} />
                  </strong>
                  <span>
                    <Sk w={[170, 140, 190][i % 3]} />
                  </span>
                </span>
              </a>
            ))}
          </div>
        </section>
      ))}
    </SkPage>
  );
}
