"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { quickAddUser, type UserField } from "@/app/admin/users/actions";
import AccessPicker from "@/components/admin/AccessPicker";
import Icon from "@/components/admin/Icon";
import MobileInput from "@/components/MobileInput";
import { useToast } from "@/components/Toaster";
import { useClickOutside } from "@/components/useClickOutside";
import type { ModuleAccess } from "@/lib/access";

/** A new user starts read only on both: the safe choice, raised on purpose */
const NEW_USER_ACCESS: ModuleAccess = { print: "read", expense: "read" };

/**
 * Users & roles → "Add user": popup modal with name, mobile number, module access picker, and initial password.
 * Escape, Cancel or a click outside closes it (except while saving).
 */
export default function UserAddDialog({ onAdded, onClose }: { onAdded: () => void; onClose: () => void }) {
  const { notify } = useToast();
  const [error, setError] = useState<{ text: string; field: UserField } | null>(null);
  const [saving, setSaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useClickOutside(box, !saving, () => close.current());

  // Escape closes; Tab stays inside the modal; focus returns to the opener when closed
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
      } else if (e.key === "Tab" && box.current) {
        const items = Array.from(box.current.querySelectorAll<HTMLElement>("input:not([type=hidden]):not(:disabled), button:not(:disabled)"));
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [opener]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setSaving(true);
    setError(null);
    try {
      const result = await quickAddUser(data);
      if (result.ok) {
        onAdded();
        notify(`${result.name} can now sign in with their mobile number and the password you set.`, "ok");
        onClose();
        return;
      }
      setError({ text: result.error, field: result.field });
      const selector =
        result.field === "mobile"
          ? 'input[name="mobile"]'
          : result.field === "password"
            ? 'input[name="password"]'
            : 'input[name="name"]';
      form.querySelector<HTMLElement>(selector)?.focus();
    } catch {
      setError({ text: "Couldn't add the user. Check the internet connection and try again.", field: "name" });
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div className="xp-modal-backdrop">
      <div ref={box} className="xp-modal ap-access-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <form onSubmit={submit}>
          <h2 id={titleId}>
            <Icon name="userplus" size={20} /> Add a user
          </h2>
          <p className="xp-modal-note">Share the password with them privately. They sign in at /login with their mobile number.</p>
          <label className="ap-field">
            <span>Full name</span>
            <input
              name="name"
              required
              minLength={2}
              maxLength={60}
              autoFocus
              autoComplete="off"
              placeholder="e.g. Ravi Kumar"
              aria-invalid={error?.field === "name" || undefined}
              className={error?.field === "name" ? "is-invalid" : undefined}
            />
          </label>
          <label className="ap-field">
            <span>Mobile number</span>
            <MobileInput name="mobile" autoComplete="off" required />
          </label>
          <div className="ap-field">
            <span>Access</span>
            <AccessPicker defaultValue={NEW_USER_ACCESS} />
          </div>
          <label className="ap-field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              aria-invalid={error?.field === "password" || undefined}
              className={error?.field === "password" ? "is-invalid" : undefined}
            />
          </label>
          <div aria-live="polite">{error && <p className="ap-alert ap-alert-error">{error.text}</p>}</div>
          <div className="xp-modal-actions">
            <button type="button" className="ap-btn ap-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="ap-btn ap-btn-gold" disabled={saving}>
              {saving ? (
                "Adding…"
              ) : (
                <>
                  <Icon name="plus" size={16} /> Add user
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
