import type { Metadata } from "next";
import Link from "next/link";
import Credits from "../Credits";
import FilmPlayer from "./FilmPlayer";
import "./film.css";

// /story/film: the shop as a pre-rendered film, scrubbed by the scroll (plan: docs/3d-story-film.md). /story sends
// visitors here; the website's "Step inside in 3D" button links straight to it.
export const metadata: Metadata = {
  title: "Our Story — Annapurna Online Services",
  description:
    "Up the stairs of Annapurna Lodge to Annapurna Graphics & Internet, dad at his desk, and a drive in the white Carens — a short 3D film.",
};

export default function FilmPage() {
  return (
    <main className="film">
      <FilmPlayer />
      {/* Who made the downloaded models, textures and sky the film is built from (their licences ask to be named),
          at the very end, after the film */}
      <div className="film-credits">
        <Credits />
      </div>
      <Link href="/" className="film-home">
        ← Annapurna Online
      </Link>
    </main>
  );
}
