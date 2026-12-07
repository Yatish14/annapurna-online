import { Sk, SkBtn, SkPage, SkRepeat, SkToolbar, TripCardSkeleton } from "@/components/admin/Skeleton";

/** While the bookings list loads: its header, the tab chips and search, "Showing …" with the page numbers, and cards */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Expense Tracker",
        title: "Bookings",
        subtitle: "Every booking of your vehicles, with what the customer paid and what each trip cost.",
        side: <SkBtn w={140} h={40} />,
      }}
    >
      <section className="ap-panel">
        <SkToolbar tabs={[22, 58, 46, 70, 84, 58, 64]} />
        <div className="xp-listbar">
          <span className="ap-muted">
            <Sk w={200} />
          </span>
          <SkBtn w={118} h={34} />
          <span className="sk-pages">
            <SkRepeat n={3}>{(i) => <Sk key={i} w={38} h={38} />}</SkRepeat>
          </span>
        </div>
        <div className="ap-list">
          <SkRepeat n={6}>{(i) => <TripCardSkeleton key={i} />}</SkRepeat>
        </div>
      </section>
    </SkPage>
  );
}
