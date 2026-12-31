"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The home page's first section: a 60-second promo of the shop, made from code (video/, npm run render there).
 * It replaces the scroll-driven 3D film (FilmPlayer.tsx, kept in the repo but no longer shown).
 *
 * It comes in two shapes, and only the one that fits the screen is downloaded: wide (16:9) for laptops and
 * desktops, tall (9:16) for phones and upright tablets. It fills the screen; the browser trims what doesn't fit,
 * and the video keeps all its words inside the middle three quarters so nothing that matters is trimmed.
 *
 * It plays by itself, muted and looping, while at least 40% of it is on screen, and pauses when scrolled away.
 * The buttons bottom left pause and play it, and turn its music and sound effects on (browsers only let a video
 * start by itself when it's muted). With "reduce motion" switched on it waits for the play button.
 */

const TALL = "(max-aspect-ratio: 1/1)"; // taller than wide: phones, upright tablets
const SRC = { wide: "/story/promo/promo-wide.mp4", tall: "/story/promo/promo-tall.mp4" };

export default function PromoVideo() {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [shown, setShown] = useState(false); // the video's first frame is ready, so it covers the poster
  const wanted = useRef(true); // false once the visitor pauses it (or asks for reduced motion)
  const visible = useRef(false);

  // Pick the shape that fits the screen, and switch if the screen turns
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const tall = window.matchMedia(TALL);
    const pick = () => {
      const src = tall.matches ? SRC.tall : SRC.wide;
      if (v.getAttribute("src") === src) return;
      setShown(false);
      v.src = src;
      v.load();
      if (wanted.current && visible.current) v.play().catch(() => {});
    };
    pick();
    tall.addEventListener("change", pick);
    return () => tall.removeEventListener("change", pick);
  }, []);

  // Play while it's on screen, pause when it isn't
  useEffect(() => {
    const v = video.current;
    const s = section.current;
    if (!v || !s) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) wanted.current = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.isIntersecting;
        if (entry.isIntersecting && wanted.current) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.4 },
    );
    io.observe(s);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      wanted.current = true;
      v.play().catch(() => {});
    } else {
      wanted.current = false;
      v.pause();
    }
  };

  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setSound(!v.muted);
    if (!v.muted && v.paused) {
      wanted.current = true;
      v.play().catch(() => {});
    }
  };

  return (
    <section ref={section} className="promo" aria-label="A one-minute video about Annapurna Online Services">
      {/* The poster stands in until the video's first frame is ready (the same frame, so there's no jump) */}
      <picture className="promo-poster">
        <source media={TALL} srcSet="/story/promo/promo-tall.jpg" />
        <img src="/story/promo/promo-wide.jpg" alt="" />
      </picture>
      <video
        ref={video}
        className={`promo-video${shown ? " is-on" : ""}`}
        muted
        loop
        playsInline
        preload="auto"
        aria-label="Annapurna Online Services: our online services, cash withdrawal, tours and travels, our website, and how to reach us"
        onLoadedData={() => setShown(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button type="button" className="promo-toggle" onClick={toggle} aria-label={playing ? "Pause the video" : "Play the video"}>
        {playing ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14M16 5v14" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
        )}
      </button>
      <button type="button" className="promo-toggle promo-sound" onClick={toggleSound} aria-label={sound ? "Turn the sound off" : "Turn the sound on"} aria-pressed={sound}>
        {sound ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" />
            <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" />
            <path d="m17 9.5 5 5M22 9.5l-5 5" />
          </svg>
        )}
      </button>
      <a className="promo-skip" href="#home">
        Skip
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M6 13l6 6 6-6" />
        </svg>
      </a>
    </section>
  );
}
