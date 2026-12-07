import { PrintOrderSkeleton, Sk, SkBtn, SkPage, SkRepeat, SkToolbar } from "@/components/admin/Skeleton";
import { PRINT_SHOP } from "@/lib/print/files";

/** While Print orders loads: the uploads switch, the tab chips and search, and order cards */
export default function Loading() {
  return (
    <SkPage
      head={{
        eyebrow: "Printout",
        title: "Print orders",
        subtitle: `Documents customers sent by scanning the QR code at the counter. Files are deleted ${PRINT_SHOP.keepDays} days after upload.`,
        side: (
          <div className="ap-uploads" aria-hidden="true">
            <span className="ap-uploads-state">
              <Sk w={120} />
            </span>
            <SkBtn w={74} h={32} />
          </div>
        ),
      }}
    >
      <section className="ap-panel">
        <SkToolbar tabs={[36, 56, 66, 22]} />
        <div className="ap-list">
          <SkRepeat n={4}>{(i) => <PrintOrderSkeleton key={i} files={i === 1 ? 2 : 1} />}</SkRepeat>
        </div>
      </section>
    </SkPage>
  );
}
