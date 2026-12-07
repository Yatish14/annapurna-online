import { Sk, SkBtn, SkLines, SkPage } from "@/components/admin/Skeleton";

/** While the QR poster loads (it has its own, so it doesn't borrow Print orders' list): the navy poster, in light bars */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Printout",
        title: "Counter QR code",
        subtitle: "Print this poster and keep it at the counter. Customers scan it to send their documents.",
        side: (
          <div className="ap-qr-actions">
            <SkBtn w={130} h={40} />
            <SkBtn w={130} h={40} />
          </div>
        ),
      }}
    >
      <section className="ap-poster sk-dark" aria-hidden="true">
        <Sk w={190} h={42} />
        <h2>
          <Sk w={200} />
        </h2>
        <div className="ap-poster-lead">
          <SkLines n={2} last="70%" />
        </div>
        <div className="ap-poster-qr">
          <Sk w="100%" className="sk-qr" />
        </div>
        <ol className="ap-poster-steps">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <Sk w={30} h={30} round />
              <Sk w="70%" />
            </li>
          ))}
        </ol>
        <p className="ap-poster-url">
          <Sk w={180} />
        </p>
      </section>
    </SkPage>
  );
}
