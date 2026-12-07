"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ACCESS_HINTS, ACCESS_LABELS, ACCESS_LEVELS, MODULES, opensSomething, type Access, type ModuleAccess } from "@/lib/access";
import Icon, { type IconName } from "./Icon";

const LEVEL_ICON: Record<Access, IconName> = { write: "edit", read: "eye", none: "xcircle" };

export const NONE_MESSAGE = "Give at least one module read or write access: a user needs something they can open.";

/**
 * Users & roles: what someone can do in each module, a card per module with a three-way switch (Read & write · Read
 * only · No access) and a line saying what the choice means. Sends print_access and expense_access with the form.
 * Both on "No access" can't be sent: a red message says why, and the form won't submit (the server refuses it too).
 */
export default function AccessPicker({
  defaultValue,
  demo = false,
  onChange,
}: {
  defaultValue: ModuleAccess;
  demo?: boolean;
  onChange?: (access: ModuleAccess) => void;
}) {
  const [access, setAccess] = useState(defaultValue);
  const ok = opensSomething(access);
  const id = useId();
  // The browser's own check: a form with an invalid field doesn't submit, and the message is shown at it
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    first.current?.setCustomValidity(ok ? "" : NONE_MESSAGE);
  }, [ok]);

  function pick(key: keyof ModuleAccess, level: Access) {
    const next = { ...access, [key]: level };
    setAccess(next);
    onChange?.(next);
  }

  return (
    <div className={`ap-access-pick ${ok ? "" : "is-invalid"}`}>
      {MODULES.map((m, i) => (
        <div key={m.key} className={`ap-access-mod is-${access[m.key]}`} role="radiogroup" aria-labelledby={`${id}-${m.key}`}>
          <div className="ap-access-mod-head">
            <span className="ap-access-mod-icon">
              <Icon name={m.icon} size={17} />
            </span>
            <span className="ap-access-mod-text">
              <strong id={`${id}-${m.key}`}>{m.label}</strong>
              <small>{m.about}</small>
            </span>
          </div>
          <div className="ap-seg">
            {ACCESS_LEVELS.map((level, j) => {
              const blocked = demo && m.key === "print" && level === "write";
              return (
                <label
                  key={level}
                  className={`is-${level}`}
                  title={blocked ? "Printouts shows real orders, so the demo login can't have Read & write here." : undefined}
                >
                  <input
                    ref={i === 0 && j === 0 ? first : undefined}
                    type="radio"
                    name={`${m.key}_access`}
                    value={level}
                    disabled={blocked}
                    checked={access[m.key] === level}
                    onChange={() => pick(m.key, level)}
                  />
                  <span>
                    <Icon name={LEVEL_ICON[level]} size={14} />
                    {ACCESS_LABELS[level]}
                  </span>
                </label>
              );
            })}
          </div>
          <p className="ap-access-hint">
            {demo && m.key === "print"
              ? `${ACCESS_HINTS[access[m.key]]} · Printouts shows real orders, so Read & write is off.`
              : ACCESS_HINTS[access[m.key]]}
          </p>
        </div>
      ))}
      {!ok && (
        <p className="ap-access-error" role="alert">
          <Icon name="xcircle" size={15} /> {NONE_MESSAGE}
        </p>
      )}
    </div>
  );
}
