"use client";

import { useEffect, useRef } from "react";

/**
 * The film of the shop (docs/3d-story-film.md): pre-rendered shots from Blender, scrubbed by the scroll. It is the
 * home page's first section (components/LandingMarkup.tsx); the hero and the rest of the page follow it.
 *
 * The section is a tall track with a full-screen stage that stays put while it scrolls. Each chapter owns a few
 * screens of scrolling; how far you are through a chapter picks the moment of its video. The video never plays:
 * every animation frame its time is eased towards the scroll's moment, so the wheel's steps come out smooth.
 * Each video is downloaded whole first (a blob in memory), so jumping to any moment needs no network. They are
 * downloaded one after another in chapter order, so the first chapter is ready soonest.
 *
 * Text over the film (the chapter's label and caption) is plain HTML, moved by the same loop through refs, so
 * scrolling never re-renders React.
 */

type Chapter = {
  id: string; // public/story/film/<id>.mp4 and <id>.jpg (npm run story:encode)
  number: string;
  title: string;
  scene: string; // a screenplay-style scene heading
  caption: string;
  screens: number; // how many screen-heights of scrolling it lasts
  services?: string[]; // named one by one, bottom right, as the camera passes them
};

const CHAPTERS: Chapter[] = [
  {
    // ends on exactly the verandah's first frame, so the two play as one camera move
    id: "road",
    number: "01",
    title: "The road",
    scene: "EXT. MAIN ROAD — MORNING",
    caption: "Shops below, the white Carens at the kerb, and a board that points upstairs.",
    screens: 3.5,
  },
  {
    id: "verandah",
    number: "02",
    title: "The verandah",
    scene: "EXT. FIRST-FLOOR VERANDAH — MORNING",
    caption: "Up one floor, along the verandah, to the door everyone in town knows.",
    screens: 3,
  },
  {
    id: "desk",
    number: "03",
    title: "Dad's desk",
    scene: "INT. ANNAPURNA GRAPHICS & INTERNET — DAY",
    caption: "Headphones on, every order on one screen: printouts, applications, payments.",
    screens: 3,
  },
  {
    id: "services",
    number: "04",
    title: "Every service",
    scene: "INT. ANNAPURNA GRAPHICS & INTERNET — CONTINUOUS",
    caption: "One room, and most of what a town needs done.",
    screens: 3.5,
    services: [
      "Mee Seva · మీ సేవ",
      "Aadhaar & PAN card",
      "Certificates & online applications",
      "Bill payments & money transfer",
      "Printing & lamination",
      "Colour xerox",
    ],
  },
  {
    id: "drive",
    number: "05",
    title: "The drive",
    scene: "EXT. MAIN ROAD — LATER",
    caption: "Down the stairs to the white Carens: it pulls out from the kerb, dad at the wheel.",
    screens: 3.5,
  },
  {
    // his 6-second driving loop, so both gear changes happen on screen
    id: "cabin",
    number: "06",
    title: "Behind the wheel",
    scene: "INT. THE CARENS — CONTINUOUS",
    caption: "Hands at the wheel, a six-speed manual, and the road into town.",
    screens: 3,
  },
  {
    // ends on the whole of Annapurna Lodge; the call and WhatsApp buttons come up over its second half
    id: "finale",
    number: "07",
    title: "Come and see us",
    scene: "EXT. ANNAPURNA LODGE — EVENING",
    caption: "First floor, Annapurna Lodge: up the stairs, along the verandah, the door at the end.",
    screens: 3.5,
  },
];

// The same contact details as the home page (components/LandingMarkup.tsx)
const PHONE = "+919949810683";
const PHONE_SHOWN = "99498 10683";

// Phones don't get the film: app/film.css hides it below this width, and nothing of it is downloaded there
const PHONES = "(max-width: 767px)";

const TOTAL = CHAPTERS.reduce((sum, c) => sum + c.screens, 0);
const FPS = 24;

// 0 → 1 between a and b, smoothly
const ramp = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default function FilmPlayer() {
  const track = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const number = useRef<HTMLSpanElement>(null);
  const title = useRef<HTMLSpanElement>(null);
  const scene = useRef<HTMLSpanElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const chips = useRef<(HTMLLIElement | null)[][]>(CHAPTERS.map(() => []));
  const waiting = useRef<HTMLParagraphElement>(null);
  const contact = useRef<HTMLDivElement>(null);
  const missing = useRef<boolean[]>(CHAPTERS.map(() => false));

  // Download each video whole, one after another in chapter order, then show its first frame. Until a chapter's
  // video arrives its poster picture stands in. On a phone none of it starts; if the window is later widened past
  // a phone's width (a desktop browser made narrow, then wide again), it starts then.
  useEffect(() => {
    const urls: string[] = [];
    let cancelled = false;
    const phones = window.matchMedia(PHONES);
    const start = async () => {
      phones.removeEventListener("change", onChange);
      CHAPTERS.forEach((c, i) => {
        const video = videos.current[i];
        if (video) video.poster = `/story/film/${c.id}.jpg`;
      });
      for (const [i, c] of CHAPTERS.entries()) {
        const video = videos.current[i];
        if (cancelled) return;
        if (!video) continue;
        const src = `/story/film/${c.id}.mp4`;
        try {
          const res = await fetch(src);
          if (res.status === 404) {
            missing.current[i] = true; // not rendered yet (npm run story:encode): the film says so
            continue;
          }
          if (!res.ok) throw new Error(String(res.status));
          const url = URL.createObjectURL(await res.blob());
          if (cancelled) return URL.revokeObjectURL(url);
          urls.push(url);
          video.src = url;
        } catch {
          video.src = src; // streamed instead: still works, seeks a little slower
        }
        // Some tablets only draw a video's frames once it has played: start and stop it straight away (muted)
        video.play().then(() => video.pause(), () => {});
      }
    };
    const onChange = () => {
      if (!phones.matches) start();
    };
    if (phones.matches) phones.addEventListener("change", onChange);
    else start();
    return () => {
      cancelled = true;
      phones.removeEventListener("change", onChange);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // The scroll → film loop
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let current = -1;
    const shown = CHAPTERS.map(() => 0); // each video's eased time

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const el = track.current;
      if (el && el.offsetHeight > 0) {
        // (0 tall on a phone, where the film is hidden: nothing to do)
        const scrollable = el.offsetHeight - window.innerHeight;
        const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / Math.max(1, scrollable))) * TOTAL;

        // Which chapter, and how far through it (0 → 1)
        let start = 0;
        let index = CHAPTERS.length - 1;
        for (let i = 0; i < CHAPTERS.length; i++) {
          if (p < start + CHAPTERS[i].screens || i === CHAPTERS.length - 1) {
            index = i;
            break;
          }
          start += CHAPTERS[i].screens;
        }
        const t = Math.min(1, (p - start) / CHAPTERS[index].screens);

        if (index !== current) {
          current = index;
          const c = CHAPTERS[index];
          if (number.current) number.current.textContent = c.number;
          if (title.current) title.current.textContent = c.title;
          if (scene.current) scene.current.textContent = c.scene;
          if (caption.current) caption.current.textContent = c.caption;
          videos.current.forEach((v, i) => v?.classList.toggle("is-on", i === index));
        }
        if (waiting.current) waiting.current.hidden = !missing.current[index];

        // Ease the video's time towards the scroll's moment; ask for a new frame only when the last has arrived
        const video = videos.current[index];
        if (video && video.duration) {
          const target = t * (video.duration - 1 / FPS);
          shown[index] += (target - shown[index]) * (1 - Math.exp(-dt * 10));
          if (Math.abs(video.currentTime - shown[index]) > 0.5 / FPS && !video.seeking) {
            video.currentTime = shown[index];
          }
        }

        // The caption fades in after the chapter starts and out before it ends (in the finale, as the contact card
        // comes up); the title card only at the top
        const reveal = index === CHAPTERS.length - 1 ? ramp(t, 0.45, 0.65) : 0;
        if (caption.current) {
          caption.current.style.opacity = String(ramp(t, 0.08, 0.22) * (1 - ramp(t, 0.82, 0.96)) * (1 - reveal));
        }
        if (intro.current) intro.current.style.opacity = String(1 - ramp(p, 0.05, 0.45));
        if (hint.current) hint.current.style.opacity = String(1 - ramp(p, 0.0, 0.15));

        // The call and WhatsApp card, over the finale's second half (hidden, and out of the tab order, before then)
        if (contact.current) {
          contact.current.style.opacity = String(reveal);
          contact.current.style.transform = `translateY(${(1 - reveal) * 18}px)`;
          contact.current.style.visibility = reveal > 0.01 ? "visible" : "hidden";
        }

        // The services, one after another through the chapter, all gone before it ends
        chips.current.forEach((list, c) =>
          list.forEach((chip, i) => {
            if (!chip) return;
            const at = 0.12 + (i * 0.55) / Math.max(1, list.length - 1);
            const visible = c === index ? ramp(t, at, at + 0.06) * (1 - ramp(t, 0.9, 0.98)) : 0;
            chip.style.opacity = String(visible);
            chip.style.transform = `translateY(${(1 - visible) * 14}px)`;
          }),
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="film" aria-label="A short 3D film of Annapurna Graphics & Internet">
      <div ref={track} className="film-track" style={{ height: `${(TOTAL + 1) * 100}svh` }}>
        <div className="film-stage">
          {CHAPTERS.map((c, i) => (
            <video
              key={c.id}
              ref={(v) => {
                videos.current[i] = v;
              }}
              className={`film-video${i === 0 ? " is-on" : ""}`}
              muted
              playsInline
              preload="auto"
              aria-label={`${c.title}: ${c.caption}`}
            />
          ))}
          <div className="film-shade" aria-hidden />
          <p ref={waiting} className="film-waiting" hidden>
            This chapter is still being rendered.
          </p>

          {/* An h2: the page's h1 is the hero's, under the film */}
          <div ref={intro} className="film-intro">
            <p className="film-eyebrow">A short film</p>
            <h2>Annapurna Graphics &amp; Internet</h2>
            <p className="film-telugu" lang="te">
              అన్నపూర్ణ గ్రాఫిక్స్ &amp; ఇంటర్నెట్
            </p>
          </div>

          <div className="film-chapter" aria-live="polite">
            <span ref={number} className="film-number">
              {CHAPTERS[0].number}
            </span>
            <span ref={title} className="film-title">
              {CHAPTERS[0].title}
            </span>
            <span ref={scene} className="film-scene">
              {CHAPTERS[0].scene}
            </span>
          </div>
          <p ref={caption} className="film-caption" style={{ opacity: 0 }}>
            {CHAPTERS[0].caption}
          </p>
          {CHAPTERS.map((c, ci) =>
            c.services ? (
              <ul key={c.id} className="film-services" aria-label={`${c.title}: services`}>
                {c.services.map((name, i) => (
                  <li
                    key={name}
                    ref={(li) => {
                      chips.current[ci][i] = li;
                    }}
                    style={{ opacity: 0 }}
                  >
                    {name}
                  </li>
                ))}
              </ul>
            ) : null,
          )}
          <div ref={hint} className="film-hint" aria-hidden>
            Scroll
          </div>
          {/* Straight past the film to the hero (#home in components/LandingMarkup.tsx), there the whole way through */}
          <a className="film-skip" href="#home">
            Skip the film ↓
          </a>

          <div ref={contact} className="film-contact" style={{ opacity: 0, visibility: "hidden" }}>
            <p className="film-telugu" lang="te">
              మమ్మల్ని సంప్రదించండి
            </p>
            <h2>Annapurna Graphics &amp; Internet</h2>
            <p className="film-where">First floor, Annapurna Lodge</p>
            <div className="film-actions">
              <a className="film-call" href={`tel:${PHONE}`}>
                Call {PHONE_SHOWN}
              </a>
              <a className="film-wa" href={`https://wa.me/${PHONE.slice(1)}`} target="_blank" rel="noopener">
                WhatsApp us
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
