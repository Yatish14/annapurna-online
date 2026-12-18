import type { Metadata } from "next";
import Link from "next/link";
import Credits from "./Credits";
import StoryLoader from "./StoryLoader";
import "./story.css";

// /story: the shop and the car as a scroll-driven 3D film (plan: docs/3d-story-plan.md)
export const metadata: Metadata = {
  title: "Our Story — Annapurna Online Services",
  description:
    "Step inside Annapurna Graphics & Internet and ride along with Annapurna Tours & Travels — a short 3D film.",
};

export default function StoryPage() {
  return (
    <main className="story">
      <StoryLoader />
      {/* After the film in the page, so they sit above it */}
      <Link href="/" className="story-home">
        ← Annapurna Online
      </Link>
      <Credits />
    </main>
  );
}
