import { Sk, SkBtn, SkField, SkLines, SkPage, SkPanel } from "@/components/admin/Skeleton";

/** While the Add user screen loads */
export default function Loading() {
  return (
    <SkPage
      className="xp-formpage"
      back={{ href: "/admin/users", label: "Users & roles" }}
      head={{
        eyebrow: "Team",
        title: "Add a user",
        subtitle: "They sign in at /login with their mobile number and the password you set.",
      }}
    >
      <div className="ap-userform-layout">
        <div className="xp-form ap-userform">
          <SkPanel title={150} className="xp-section">
            <div className="ap-access-pick">
              <Sk w="100%" h={118} block />
              <Sk w="100%" h={118} block />
            </div>
          </SkPanel>
          <SkPanel title={140} className="xp-section">
            <div className="xp-grid">
              <SkField label={60} />
              <SkField label={90} />
              <SkField label={65} />
            </div>
          </SkPanel>
          <div className="xp-formbar">
            <SkBtn w={96} h={42} />
            <SkBtn w={132} h={42} />
          </div>
        </div>
        <SkPanel title={80} className="ap-userpreview">
          <Sk w="100%" h={104} block />
          <SkLines n={4} last="80%" />
        </SkPanel>
      </div>
    </SkPage>
  );
}
