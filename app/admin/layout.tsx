import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import Icon from "@/components/admin/Icon";
import ScrollMemory from "@/components/admin/ScrollMemory";
import Sidebar from "@/components/admin/Sidebar";
import TabBar from "@/components/admin/TabBar";
import ViewOnlyGuard from "@/components/admin/ViewOnlyGuard";
import { MODULES_COOKIE, parseOpenModules, SIDEBAR_COOKIE } from "@/components/admin/sidebarCookie";
import AssistPanel from "@/components/assistant/AssistPanel";
import AssistProvider from "@/components/assistant/AssistProvider";
import { isStrict } from "@/lib/assistant/privacy";
import { listChats, unloaded } from "@/lib/assistant/chatStore";
import { questionsToday } from "@/lib/assistant/usage";
import { canRead } from "@/lib/access";
import { accessLabel, can, requireUser } from "@/lib/auth";
import { databaseKind } from "@/lib/db";
import { initials } from "@/lib/format";
import { LOCKED } from "@/lib/viewOnly";
import { printStats } from "@/lib/print/orders";
import "../admin.css";
import "../admin-mobile.css";

export const metadata: Metadata = {
  title: { default: "Admin · Annapurna", template: "%s · Annapurna Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // The admin's own saved chats, titles only: a chat's messages load when it's opened (5.4)
  // The new print orders count (sidebar and tab bar): only for someone who can open Printouts
  const showsPrints = canRead(user.access.print);
  const [prints, store, asked, chats] = await Promise.all([
    showsPrints ? printStats() : Promise.resolve({ new: 0 }),
    cookies(),
    questionsToday(user.id),
    listChats(user.id),
  ]);
  // The demo login's pill says so, whatever its access
  const pill = user.sample ? { label: "Demo", tone: "demo" } : accessLabel(user);

  // Annapurna Assist: everyone can ask; it only looks things up in the modules they can open (lib/assistant/access.ts),
  // and its drafts need read & write on the Expense Tracker to confirm (canConfirm). The chats live here, above every
  // page, so the side panel and the full page share them and they stay while you move between pages.
  return (
    <AssistProvider
      firstName={user.name.split(" ")[0]}
      canUse={can(user, "useAssistant")}
      canConfirm={can(user, "manageExpenses")}
      access={user.access}
      demo={user.sample === true}
      canSeeUsage={can(user, "viewAssistantUsage")}
      strictPrivacy={isStrict()}
      initialChats={chats.map(unloaded)}
      askedToday={asked}
    >
      <ViewOnlyGuard />
      {/* Each screen comes back at the place you left it (it reads the address, so it waits in its own Suspense) */}
      <Suspense fallback={null}>
        <ScrollMemory />
      </Suspense>
      <div className="ap-shell">
        <Sidebar
          user={{
            name: user.name,
            mobile: user.mobile,
            role: pill.tone,
            roleLabel: pill.label,
            initials: initials(user.name),
          }}
          access={user.access}
          printCount={prints.new}
          // Only the modules they can open are listed; Users & roles shows greyed out for all but the super admin
          lockUsers={can(user, "viewUsers") ? undefined : LOCKED.users}
          initialCollapsed={store.get(SIDEBAR_COOKIE)?.value === "collapsed"}
          initialOpen={parseOpenModules(store.get(MODULES_COOKIE)?.value)}
          localData={databaseKind() !== "neon"}
        />
        <div className="ap-content">
          {/* The demo login (2.5): every page says the numbers are made up, so nobody takes them for real ones */}
          {user.sample && (
            <p className="ap-demobar" role="note">
              <Icon name="rocket" size={15} />
              <b>Demo</b>
              <span>Sample data: the bookings, money and Assist&apos;s replies are made up. Printouts are real orders, with phone numbers hidden.</span>
            </p>
          )}
          {children}
        </div>
        <AssistPanel />
        <TabBar printCount={prints.new} access={user.access} />
      </div>
    </AssistProvider>
  );
}
