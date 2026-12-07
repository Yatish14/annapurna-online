import { redirect } from "next/navigation";
import { homeFor } from "@/lib/access";
import { requireUser } from "@/lib/auth";

/** The dashboard opens on the first module this person can open: Printout orders, or else the Expense Tracker */
export default async function AdminHome() {
  const user = await requireUser();
  redirect(homeFor(user.access));
}
