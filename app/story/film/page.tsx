import type { Metadata } from "next";
import Link from "next/link";
import FilmPlayer from "./FilmPlayer";
import "./film.css";

// /story/film: the shop as a pre-rendered film, scrubbed by the scroll (plan: docs/3d-story-film.md).
// A preview beside the real-time /story while the chapters are made.
export const metadata: Metadata = {
  title: "Our Story (film) — Annapurna Online Services",
  description: "Up the stairs to Annapurna Graphics & Internet, and dad at his desk — a short film.",
};

export default function FilmPage() {
  return (
    <main className="film">
      <FilmPlayer />
      <Link href="/" className="film-home">
        ← Annapurna Online
      </Link>
    </main>
  );
}
