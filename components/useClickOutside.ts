"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

/**
 * While `active`, pressing anywhere outside `ref` (mouse, finger or pen) calls `onOutside`: how popups close when you
 * click or tap away from them. pointerdown, not click: it closes straight away, and selecting text that starts inside
 * the popup and ends outside it doesn't count. Needed on phones too: an iPhone doesn't take the focus off a text box
 * when you tap empty space, so a list that closes on blur would stay open.
 */
export function useClickOutside(ref: RefObject<HTMLElement | null>, active: boolean, onOutside: () => void) {
  // Always the latest onOutside, without listening again on every render
  const outside = useEffectEvent((e: PointerEvent) => {
    if (!ref.current?.contains(e.target as Node)) onOutside();
  });

  useEffect(() => {
    if (!active) return;
    const down = (e: PointerEvent) => outside(e);
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [active]);
}
