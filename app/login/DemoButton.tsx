"use client";

import { useState } from "react";
import Icon from "@/components/admin/Icon";

/** Sets an input's value the way typing does, so React's own state (MobileInput keeps one) sees it too */
function type(input: HTMLInputElement | null, value: string) {
  if (!input) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * "Try the demo" (docs/access-and-demo-plan.md, 2.9): fills in the demo login's mobile number and password, so the
 * visitor sees what's used, and signs in. Its password is its mobile number. The login page shows it only when the
 * sample database is set up and the demo login exists.
 */
export default function DemoButton({ mobile }: { mobile: string }) {
  const [busy, setBusy] = useState(false);

  function tryDemo(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form;
    if (!form) return;
    type(form.querySelector<HTMLInputElement>('input[name="mobile"]'), mobile);
    type(form.querySelector<HTMLInputElement>('input[name="password"]'), mobile);
    setBusy(true);
    // A moment to see the filled-in fields, then the same sign-in as the button above
    setTimeout(() => form.requestSubmit(), 450);
  }

  return (
    <>
      <div className="ap-login-or" aria-hidden="true">
        <span>or</span>
      </div>
      <button type="button" className="ap-btn ap-btn-demo ap-btn-block" onClick={tryDemo} disabled={busy}>
        <Icon name="rocket" size={18} />
        {busy ? "Opening the demo…" : "Try the demo"}
      </button>
      <p className="ap-login-demo-note">Sample data. Nothing you see or change affects real customers.</p>
    </>
  );
}
