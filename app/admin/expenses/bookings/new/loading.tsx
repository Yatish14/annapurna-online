import { SkPage, SkTripForm } from "@/components/admin/Skeleton";

/** While the new booking form loads (its vehicle, driver and customer lists) */
export default function Loading() {
  return (
    <SkPage
      className="xp-formpage"
      back={{ href: "/admin/expenses/bookings", label: "All bookings" }}
      head={{
        eyebrow: "Expense Tracker",
        title: "New booking",
        subtitle: "Kilometres, payments and fuel can also be added on the booking's page afterwards.",
      }}
    >
      <SkTripForm />
    </SkPage>
  );
}
