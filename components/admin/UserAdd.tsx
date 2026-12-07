"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/admin/Icon";
import UserAddDialog from "./UserAddDialog";

/**
 * "Add user" button on Users & roles: opens a popup with the add-user form (UserAddDialog). On phones, `xp-newfab`
 * renders it as the round gold "+" button floating above the tab bar (just like Add vehicle / Add driver / New booking).
 */
export default function UserAdd() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="ap-btn ap-btn-gold xp-newfab"
        aria-label="Add user"
        title="Add user"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="plus" size={16} /> <span className="xp-newfab-text">Add user</span>
      </button>
      {open && <UserAddDialog onAdded={() => router.refresh()} onClose={() => setOpen(false)} />}
    </>
  );
}
