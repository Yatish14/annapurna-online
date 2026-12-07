"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveUserAction, type UserFormState } from "@/app/admin/users/actions";
import AccessPicker from "@/components/admin/AccessPicker";
import Icon from "@/components/admin/Icon";
import MobileInput from "@/components/MobileInput";
import { ACCESS_LABELS, accessSummary, homeFor, MODULES, type Access, type ModuleAccess } from "@/lib/access";
import { formatPhone, initials } from "@/lib/format";

/** A new user starts read only on both: the safe choice, raised on purpose */
const NEW_USER_ACCESS: ModuleAccess = { print: "read", expense: "read" };

const PRINT_NOTES: Record<Access, string> = {
  write: "Print orders, mark collected, pause uploads, and delete files.",
  read: "View print orders and open files, without changing anything.",
  none: "Printouts is hidden from their menu and blocked.",
};

const EXPENSE_NOTES: Record<Access, string> = {
  write: "Add and edit bookings, payments, fuel, repairs, vehicles, and drivers.",
  read: "View bookings, reports, and fleet figures, without changing anything.",
  none: "Expense Tracker is hidden from their menu and blocked.",
};

/**
 * Add a user (/admin/users/new): left column has the form (matching New booking, with a pinned bottom bar on phones);
 * right column shows a live preview of their team card and what their chosen access lets them do.
 */
export default function NewUserForm() {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [access, setAccess] = useState<ModuleAccess>(NEW_USER_ACCESS);
  const [shown, setShown] = useState(false);
  const [state, formAction, pending] = useActionState<UserFormState, FormData>(saveUserAction, {});

  const displayName = name.trim() || "New team member";
  const pill = accessSummary("user", access);
  const landing = MODULES.find((m) => m.home === homeFor(access))?.label ?? "My account";

  return (
    <div className="ap-userform-layout">
      <form action={formAction} className="xp-form ap-userform">
        {state.error && (
          <p className="ap-alert ap-alert-error" role="alert">
            {state.error}
          </p>
        )}

        <section className="ap-panel xp-section">
          <h2>
            <Icon name="shield" size={18} /> Access per module
          </h2>
          <AccessPicker defaultValue={NEW_USER_ACCESS} onChange={setAccess} />
        </section>

        <section className="ap-panel xp-section">
          <h2>
            <Icon name="userplus" size={18} /> Account details
          </h2>
          <div className="xp-grid">
            <label className="ap-field">
              <span>Full name</span>
              <input
                name="name"
                required
                minLength={2}
                maxLength={60}
                autoComplete="off"
                placeholder="e.g. Ravi Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={state.field === "name" || undefined}
                className={state.field === "name" ? "is-invalid" : undefined}
              />
            </label>
            <label className="ap-field">
              <span>Mobile number</span>
              <MobileInput name="mobile" autoComplete="off" required value={mobile} onChange={setMobile} />
            </label>
            <label className="ap-field ap-userform-pass">
              <span>Password</span>
              <span className="ap-reset-box">
                <input
                  type={shown ? "text" : "password"}
                  name="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={state.field === "password" || undefined}
                  className={state.field === "password" ? "is-invalid" : undefined}
                />
                <button type="button" className="ap-reset-show" onClick={() => setShown((s) => !s)} aria-pressed={shown}>
                  <Icon name="eye" size={15} /> {shown ? "Hide" : "Show"}
                </button>
              </span>
              <small className="ap-hint">Share the password with them privately. They sign in at /login with their mobile number.</small>
            </label>
          </div>
        </section>

        <div className="xp-formbar">
          <Link href="/admin/users" className="ap-btn ap-btn-ghost xp-formcancel">
            Cancel
          </Link>
          <button type="submit" className="ap-btn ap-btn-gold xp-formsave" disabled={pending}>
            {pending ? (
              "Adding…"
            ) : (
              <>
                <Icon name="check" size={16} /> Add user
              </>
            )}
          </button>
        </div>
      </form>

      <aside className="ap-panel ap-userpreview" aria-label="Live preview of what this user will see">
        <div className="ap-panel-head">
          <h2>Preview</h2>
        </div>

        <div className="ap-userpreview-card">
          <span className="ap-avatar">{initials(displayName)}</span>
          <div className="ap-user-main">
            <strong>{displayName}</strong>
            <span>{/^[6-9]\d{9}$/.test(mobile) ? formatPhone(mobile) : mobile || "10-digit mobile number"}</span>
          </div>
          <span className={`ap-role is-${pill.tone}`}>{pill.label}</span>
          <div className="ap-user-access">
            {MODULES.map((m) => (
              <span key={m.key} className={`ap-achip is-${access[m.key]}`}>
                <Icon name={m.icon} size={13} />
                <span>{m.label}</span>
                <b>{ACCESS_LABELS[access[m.key]]}</b>
              </span>
            ))}
          </div>
        </div>

        <div className="ap-userpreview-list">
          <h3>What they&apos;ll see</h3>
          <ul>
            <li>
              <Icon name="arrow" size={14} />
              <span>
                Opens on <strong>{landing}</strong> after signing in
              </span>
            </li>
            <li>
              <Icon name="printer" size={14} />
              <span>{PRINT_NOTES[access.print]}</span>
            </li>
            <li>
              <Icon name="wallet" size={14} />
              <span>{EXPENSE_NOTES[access.expense]}</span>
            </li>
            <li>
              <Icon name="sparkle" size={14} />
              <span>
                {access.expense === "write"
                  ? "Assist can look up data and prepare booking/payment drafts."
                  : "Assist answers read-only questions in the modules they can open."}
              </span>
            </li>
            <li>
              <Icon name="shield" size={14} />
              <span>Users &amp; roles, Assist usage, and own-use bookings stay Super admin only.</span>
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
