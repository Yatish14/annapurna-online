"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/admin/Icon";
import { lock } from "@/lib/viewOnly";
import QuickAddDialog from "./QuickAddDialog";

/**
 * "Add vehicle" / "Add driver" beside the tabs: opens a popup with the form (QuickAddDialog), and the list shows the
 * new one once it's saved. Viewers see it greyed out; pressing it says why (ViewOnlyGuard). xp-newfab: on phones it's a
 * round "+" floating above the tab bar, like New booking (the words are hidden there; aria-label still names it).
 */
export default function FleetAdd({ kind, locked }: { kind: "vehicle" | "driver"; locked: string | false }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const label = kind === "vehicle" ? "Add vehicle" : "Add driver";
  const added = () => router.refresh();

  return (
    <>
      <button
        type="button"
        className="ap-btn ap-btn-gold xp-newfab xp-fleetadd"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        {...lock(locked)}
      >
        <Icon name="plus" size={16} /> <span className="xp-newfab-text">{label}</span>
      </button>
      {open &&
        (kind === "vehicle" ? (
          <QuickAddDialog kind="vehicle" purpose="list" onAdded={added} onClose={() => setOpen(false)} />
        ) : (
          <QuickAddDialog kind="driver" purpose="list" onAdded={added} onClose={() => setOpen(false)} />
        ))}
    </>
  );
}
