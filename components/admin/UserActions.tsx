"use client";

import { useEffect, useRef, useState } from "react";
import { resetPasswordAction } from "@/app/admin/users/actions";
import Icon from "@/components/admin/Icon";
import SubmitButton from "@/components/admin/SubmitButton";
import type { ModuleAccess } from "@/lib/access";
import AccessDialog from "./AccessDialog";

type Props = {
  userId: number;
  name: string;
  /** Their access now: "Edit access" opens a window with it (AccessDialog) */
  access: ModuleAccess;
  /** The demo login can have its access edited (except Printouts write), but never password reset or removed */
  demo?: boolean;
  /** The Remove button (a server form), shown after the others */
  children?: React.ReactNode;
};

/**
 * A user's buttons on Users & roles (super admin only). "Edit access" opens a window with their access per module.
 * "Reset password" opens a small panel across the row (below the buttons) with the new password, Show, Save and
 * Cancel; Cancel or Esc closes it.
 */
export default function UserActions({ userId, name, access, demo = false, children }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div className="ap-user-actions">
        <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" aria-haspopup="dialog" onClick={() => setEditing(true)}>
          <Icon name="shield" size={14} /> Edit access
        </button>
        {!demo && (
          <button
            type="button"
            className={`ap-btn ap-btn-ghost ap-btn-sm${open ? " is-on" : ""}`}
            aria-expanded={open}
            aria-controls={`reset-${userId}`}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name="key" size={14} /> Reset password
          </button>
        )}
        {!demo && children}
      </div>

      {editing && <AccessDialog userId={userId} name={name} access={access} demo={demo} onClose={() => setEditing(false)} />}

      {open && (
        <form id={`reset-${userId}`} action={resetPasswordAction} className="ap-reset-panel">
          <input type="hidden" name="id" value={userId} />
          <label className="ap-field">
            <span>New password for {name}</span>
            <span className="ap-reset-box">
              <input
                ref={input}
                type={shown ? "text" : "password"}
                name="password"
                minLength={8}
                required
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
              <button type="button" className="ap-reset-show" onClick={() => setShown((s) => !s)} aria-pressed={shown}>
                <Icon name="eye" size={15} /> {shown ? "Hide" : "Show"}
              </button>
            </span>
          </label>
          <div className="ap-reset-buttons">
            <SubmitButton className="ap-btn ap-btn-gold ap-btn-sm">
              <Icon name="check" size={14} /> Save password
            </SubmitButton>
            <button type="button" className="ap-btn ap-btn-ghost ap-btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          <p className="ap-hint">Share it with {name.split(" ")[0]} privately. They use it the next time they sign in.</p>
        </form>
      )}
    </>
  );
}
