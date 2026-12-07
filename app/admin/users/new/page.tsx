import Link from "next/link";
import Icon from "@/components/admin/Icon";
import NewUserForm from "@/components/admin/NewUserForm";
import PageHeader from "@/components/admin/PageHeader";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Add user · Users & roles" };

export default async function NewUserPage() {
  await requireUser("createUsers");

  return (
    <main className="ap-page xp-formpage">
      <Link href="/admin/users" className="ap-link xp-back">
        <Icon name="arrow" size={15} className="xp-flip" /> Users &amp; roles
      </Link>
      <PageHeader
        eyebrow="Team"
        title="Add a user"
        subtitle="They sign in at /login with their mobile number and the password you set."
      />
      <NewUserForm />
    </main>
  );
}
