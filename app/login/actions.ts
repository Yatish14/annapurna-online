"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homeFor } from "@/lib/access";
import { authenticate, SESSION_COOKIE, setSessionCookie } from "@/lib/auth";

export async function login(formData: FormData) {
  const mobile = String(formData.get("mobile") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!process.env.SESSION_SECRET) redirect("/login?error=setup");

  const result = await authenticate(mobile, password);
  if (!result.ok) {
    if (result.reason === "setup") redirect("/login?error=no-users");
    // Slow down password guessing
    await new Promise((resolve) => setTimeout(resolve, 800));
    redirect("/login?error=1");
  }

  // The demo login's session is marked, so its queries go to the sample database (lib/db.ts)
  await setSessionCookie(result.mobile, result.version, result.sample);
  // The first module they can open, with a welcome toast (components/admin/Flash.tsx)
  // The demo login starts on the Expense Tracker, where the sample data is
  const home = result.sample ? "/admin/expenses" : homeFor(result.access);
  redirect(`${home}?flash=welcome&ref=${encodeURIComponent(result.name.split(" ")[0])}`);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login?flash=signed-out");
}
