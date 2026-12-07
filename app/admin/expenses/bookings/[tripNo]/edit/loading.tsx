import { BackToBooking, RouteParam } from "@/components/admin/RouteParam";
import { SkPage, SkTripForm } from "@/components/admin/Skeleton";

/** While the edit booking form loads. "Back to VB-0024" and "Edit VB-0024" come from the address straight away */
export default function Loading() {
  return (
    <SkPage
      className="xp-formpage"
      back={<BackToBooking />}
      label="booking form"
      head={{
        eyebrow: "Expense Tracker",
        title: <RouteParam name="tripNo" before="Edit " />,
        subtitle:
          "Change the details, amounts and km, or add a payment or fuel. To correct or remove a payment or cost, use the booking's page.",
      }}
    >
      <SkTripForm />
    </SkPage>
  );
}
