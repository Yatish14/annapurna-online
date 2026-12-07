import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Flash from "@/components/admin/Flash";
import Lotus from "@/components/admin/Lotus";
import MobileInput from "@/components/MobileInput";
import SubmitButton from "@/components/admin/SubmitButton";
import { homeFor } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { login } from "./actions";
import "../admin.css";
// Phones: the sign-in sheet (this page isn't inside the admin layout, which imports it for the other pages)
import "../admin-mobile.css";

export const metadata: Metadata = {
  title: "Sign in · Annapurna",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  "1": "Incorrect mobile number or password.",
  setup: "Login isn't set up yet: SESSION_SECRET must be set (see README).",
  "no-users": 'No super admin yet. Create one with: npm run super-admin -- create --name "Your Name" --mobile <number>',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; flash?: string }> }) {
  // Already signed in: to the first module they can open
  const user = await currentUser();
  if (user) redirect(homeFor(user.access));
  const { error, flash } = await searchParams;

  return (
    <main className="ap-login">
      {/* e.g. "You've signed out" after logging out */}
      {flash && <Flash params={new URLSearchParams({ flash })} />}
      <form action={login} className="ap-login-card">
        <div className="ap-login-brand">
          <Lotus size={44} />
          <div>
            <strong>Annapurna</strong>
            <span>Admin console</span>
          </div>
        </div>

        <h1>Sign in</h1>
        {error && ERRORS[error] && <p className="ap-alert ap-alert-error">{ERRORS[error]}</p>}

        <label className="ap-field">
          <span>Mobile number</span>
          <MobileInput name="mobile" autoComplete="username" required autoFocus />
        </label>
        <label className="ap-field">
          <span>Password</span>
          <input type="password" name="password" autoComplete="current-password" required />
        </label>

        <SubmitButton className="ap-btn ap-btn-gold ap-btn-block">Sign in</SubmitButton>
      </form>
    </main>
  );
}
