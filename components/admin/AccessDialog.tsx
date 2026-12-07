"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { updateAccessAction } from "@/app/admin/users/actions";
import { useClickOutside } from "@/components/useClickOutside";
import type { ModuleAccess } from "@/lib/access";
import AccessPicker from "./AccessPicker";
import Icon from "./Icon";
import SubmitButton from "./SubmitButton";

/**
 * Users & roles → "Edit access": a window with the user's access per module (AccessPicker), Save and Cancel. Escape,
 * Cancel or a click outside it closes it. Saving reloads the page with a message (updateAccessAction).
 */
export default function AccessDialog({
  userId,
  name,
  access,
  demo = false,
  onClose,
}: {
  userId: number;
  name: string;
  access: ModuleAccess;
  demo?: boolean;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useClickOutside(box, true, () => close.current());

  // Escape closes; the cursor starts on the first module's current choice, and goes back to "Edit access" afterwards
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLInputElement>("input[type=radio]:checked")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, []);

  return createPortal(
    <div className="xp-modal-backdrop">
      <div ref={box} className="xp-modal ap-access-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <form action={updateAccessAction}>
          <input type="hidden" name="id" value={userId} />
          <h2 id={titleId}>
            <Icon name="shield" size={20} /> Access for {name}
          </h2>
          <p className="xp-modal-note">
            What {name.split(" ")[0]} can see and change in each module. It applies the next time they open a page; they
            stay signed in.
          </p>
          <AccessPicker defaultValue={access} demo={demo} />
          <div className="xp-modal-actions">
            <button type="button" className="ap-btn ap-btn-ghost" onClick={() => close.current()}>
              Cancel
            </button>
            <SubmitButton className="ap-btn ap-btn-gold">
              <Icon name="check" size={16} /> Save access
            </SubmitButton>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
