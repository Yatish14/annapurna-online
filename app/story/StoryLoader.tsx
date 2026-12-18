"use client";

// Loads the 3D film only in the browser, and only on this page. The 3D code (Three.js and friends, a few hundred KB) is split
// into its own download, so the home page and the admin side never fetch it. `ssr: false` skips drawing it on
// the server, which has no screen or graphics card; Next.js allows that option only in a client component.
import dynamic from "next/dynamic";

const StoryScene = dynamic(() => import("@/components/story/StoryScene"), {
  ssr: false,
  loading: () => <p className="story-loading">Loading our story…</p>,
});

export default function StoryLoader() {
  return <StoryScene />;
}
