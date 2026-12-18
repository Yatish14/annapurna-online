"use client";

// What the visitor's device and settings call for, checked once when the film opens (it only ever runs in the
// browser: StoryLoader loads it with ssr: false).
//   light:  a phone or a modest computer, judged by the screen width, processor cores and memory. It gets fewer
//           pixels, less edge smoothing and no film grain, so the film stays smooth.
//   still:  the visitor has asked their system for less motion ("reduce motion"). The camera then follows the
//           scroll exactly instead of gliding after it, and the machines hold still.
export type Viewer = { light: boolean; still: boolean };

export function checkViewer(): Viewer {
  if (typeof window === "undefined") return { light: false, still: false };
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = window.matchMedia("(max-width: 820px)").matches;
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 4;
  const littleMemory = (nav.deviceMemory ?? 8) <= 4;
  return {
    light: small || fewCores || littleMemory,
    still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
}
