import { permanentRedirect } from "next/navigation";

// /story now goes to the home page, whose first section is the film version (components/FilmPlayer.tsx,
// docs/3d-story-film.md) that replaced this real-time one. The real-time 3D page is kept below, commented out, with
// its parts (StoryLoader.tsx, story.css and components/story/) left in place: to bring it back, delete the redirect
// and uncomment the page. Credits.tsx is in use: the home page's footer shows it.
export default function StoryPage() {
  permanentRedirect("/");
}

// import type { Metadata } from "next";
// import Link from "next/link";
// import Credits from "./Credits";
// import StoryLoader from "./StoryLoader";
// import "./story.css";
//
// // /story: the shop and the car as a scroll-driven 3D film (plan: docs/3d-story-plan.md)
// export const metadata: Metadata = {
//   title: "Our Story — Annapurna Online Services",
//   description:
//     "Step inside Annapurna Graphics & Internet and ride along with Annapurna Tours & Travels — a short 3D film.",
// };
//
// export default function StoryPage() {
//   return (
//     <main className="story">
//       <StoryLoader />
//       {/* After the film in the page, so they sit above it */}
//       <Link href="/" className="story-home">
//         ← Annapurna Online
//       </Link>
//       <Credits />
//     </main>
//   );
// }
