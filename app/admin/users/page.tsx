import Link from "next/link";
import Flash from "@/components/admin/Flash";
import Icon, { type IconName } from "@/components/admin/Icon";
import PageHeader from "@/components/admin/PageHeader";
import SubmitButton from "@/components/admin/SubmitButton";
import UserActions from "@/components/admin/UserActions";
import { ACCESS_LABELS, MODULES, type Access } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { formatPhone, initials } from "@/lib/format";
import { accessOf, listUsers } from "@/lib/users";
import { readParams, type SearchParams } from "../filters";
import { deleteUserAction } from "./actions";

export const metadata = { title: "Users & roles" };

/** The cards at the top: the super admin, then what each access level means in a module */
const LEVELS: { tone: "owner" | Access; icon: IconName; title: string; points: string[] }[] = [
  {
    tone: "owner",
    icon: "crown",
    title: "Super admin",
    points: ["Read & write on every module", "Adds users and sets their access", "Resets passwords", "Can't be removed"],
  },
  {
    tone: "write",
    icon: "edit",
    title: "Read & write",
    points: ["Sees and changes everything in the module", "Sees its activity log", "Assist can draft bookings and payments"],
  },
  {
    tone: "read",
    icon: "eye",
    title: "Read only",
    points: ["Sees everything in the module", "Buttons are greyed out and say why", "Assist answers, never changes anything"],
  },
  {
    tone: "none",
    icon: "xcircle",
    title: "No access",
    points: ["The module is hidden from the menu", "Its pages can't be opened", "Assist won't look anything up in it"],
  },
];

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  // Super admin only (lib/auth.ts): everyone else's menu shows the link greyed out
  const me = await requireUser("viewUsers");
  const params = await readParams(searchParams);
  const users = await listUsers();

  return (
    <main className="ap-page">
      <PageHeader title="Users & roles" subtitle="Who can sign in, and what each person can see and change in each module.">
        <Link href="/admin/users/new" className="ap-btn ap-btn-gold xp-newfab" aria-label="Add user" title="Add user">
          <Icon name="plus" size={16} /> <span className="xp-newfab-text">Add user</span>
        </Link>
      </PageHeader>
      <Flash params={params} />

      <section className="ap-roles" aria-label="Access levels">
        {LEVELS.map((l) => (
          <div key={l.tone} className={`ap-role-card is-${l.tone}`}>
            <span className="ap-role-icon">
              <Icon name={l.icon} size={18} />
            </span>
            <strong>{l.title}</strong>
            <ul>
              {l.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="ap-panel">
        <div className="ap-panel-head">
          <h2>Team</h2>
          <span className="ap-muted">
            {users.length} {users.length === 1 ? "person" : "people"}
          </span>
        </div>

        <ul className="ap-users">
          {users.map((u) => {
            const isMe = u.id === me.id;
            const isSuper = u.role === "super_admin";
            // The demo login (2.2): shown, but nothing can be done to it
            const isDemo = u.sample_only;
            const access = accessOf(u);
            return (
              <li key={u.id} className={`ap-user ${isSuper ? "is-owner" : ""}`}>
                <span className={`ap-avatar ${isSuper ? "is-owner" : ""}`}>{initials(u.name)}</span>
                <div className="ap-user-main">
                  <strong>
                    {u.name} {isMe && <span className="ap-you">You</span>}
                    {isSuper && <span className="ap-role is-super_admin">Super admin</span>}
                    {isDemo && <span className="ap-role is-demo">Demo login</span>}
                  </strong>
                  <span>{formatPhone(u.mobile)}</span>
                </div>

                {/* What they can do in each module: a chip per module, coloured by the level */}
                <div className="ap-user-access" aria-label={`${u.name}'s access`}>
                  {isSuper ? (
                    <span className="ap-achip is-owner">
                      <Icon name="crown" size={13} />
                      <span>Every module</span>
                      <b>Full access</b>
                    </span>
                  ) : (
                    MODULES.map((m) => (
                      <span key={m.key} className={`ap-achip is-${access[m.key]}`}>
                        <Icon name={m.icon} size={13} />
                        <span>{m.label}</span>
                        <b>{ACCESS_LABELS[access[m.key]]}</b>
                      </span>
                    ))
                  )}
                </div>

                <span className="ap-user-meta">
                  {u.last_login_ist ? `Last sign-in ${u.last_login_ist}` : "Never signed in"}
                  {" · "}
                  {isSuper ? "Owner, can't be removed" : isDemo ? "Demo login · password and removal locked" : `Added ${u.created_ist}${u.created_by ? ` by ${u.created_by}` : ""}`}
                  {u.updated_ist && (
                    <>
                      {" · "}
                      Password changed {u.updated_ist}
                      {u.updated_by ? ` by ${u.updated_by}` : ""}
                    </>
                  )}
                </span>

                {!isSuper && (
                  <UserActions userId={u.id} name={u.name} access={access} demo={isDemo}>
                    {!isDemo && (
                      <form action={deleteUserAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <SubmitButton
                          className="ap-btn ap-btn-danger ap-btn-sm"
                          confirm={`Remove ${u.name}? They will be signed out and can no longer access the dashboard.`}
                        >
                          <Icon name="trash" size={14} /> Remove
                        </SubmitButton>
                      </form>
                    )}
                  </UserActions>
                )}
              </li>
            );
          })}
        </ul>

        {users.length === 1 && <p className="ap-empty-sm">No other users yet. Add someone with the Add user button.</p>}
      </section>
    </main>
  );
}
