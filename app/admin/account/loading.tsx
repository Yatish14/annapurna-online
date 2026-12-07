import { Sk, SkBtn, SkField, SkPage, SkPanel } from "@/components/admin/Skeleton";

/** While My account loads: your profile card and the change-password form */
export default function Loading() {
  return (
    <SkPage head={{ title: "My account", subtitle: "Your sign-in details." }}>
      <div className="ap-grid-account">
        <section className="ap-panel ap-profile" aria-hidden="true">
          <Sk round className="ap-avatar ap-avatar-lg" />
          <strong>
            <Sk w={140} />
          </strong>
          <span className="ap-muted">
            <Sk w={100} />
          </span>
          <Sk w={84} h={22} round />
        </section>
        <SkPanel title={170}>
          <SkField label={110} />
          <SkField label={90} />
          <SkField label={130} />
          <SkBtn w={170} h={42} />
        </SkPanel>
      </div>
    </SkPage>
  );
}
