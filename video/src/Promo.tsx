// The home page's promo: 60 seconds in eight scenes, in English and Telugu, over stills from the 3D film,
// opened in the season by a 6-second New Year greeting (NEW_YEAR in content.ts turns it on and off).
// The same scenes lay themselves out for both shapes (wide 1920x1080, tall 1080x1920; see useLayout).
import type { ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, random, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ADDRESS, CASH, EMAIL, NEW_YEAR, PHONE, SERVICES, SHOP, SITE, TE, TRAVEL, TRAVEL_MORE, WEBSITE, WHY } from "./content";
import { C, card, FONT, GOLD_TEXT, Icon, Kicker, Lotus, Rise, Safe, Still, useLayout, useRise } from "./parts";
import { FIREWORKS, Music, NOTES, Sfx, SOUND } from "./sound";
import { Bus, Car, Plane, Train } from "./vehicles";

export const FPS = 30;
const FADE = 15; // each scene fades in over the one before it for half a second
const GREETING = 180; // the New Year greeting: 6 seconds

// [scene, length in frames]: (6 for the greeting) + 6 + 6 + 13 + 6 + 9 + 6 + 7 + 7 seconds = 60
const SCENES: [() => ReactNode, number][] = [
  ...(NEW_YEAR.show ? [[NewYear, GREETING] as [() => ReactNode, number]] : []),
  [Intro, 180],
  [Tagline, 180],
  [Services, 390],
  [Cash, 180],
  [Travel, 270],
  [Why, 180],
  [Website, 210],
  [Contact, 210],
];
export const DURATION = SCENES.reduce((sum, [, len]) => sum + len, 0);

export const Promo = () => {
  let start = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: C.navy950 }}>
      {/* the greeting has its own music; the main music comes in as the shop's name fades in after it */}
      <Music from={NEW_YEAR.show ? GREETING - FADE : 0} />
      {SCENES.map(([Scene, len], i) => {
        const from = start;
        start += len;
        const last = i === SCENES.length - 1;
        return (
          <Sequence key={i} from={from} durationInFrames={last ? len : len + FADE}>
            {/* a soft note marks each scene change, except the shop's name, which has its own chime */}
            {i > 0 && Scene !== Intro && <Sfx src={NOTES[(i - 1) % NOTES.length]} at={2} volume={0.22} />}
            <FadeIn skip={i === 0}>
              <Scene />
            </FadeIn>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

const FadeIn = ({ skip, children }: { skip: boolean; children: ReactNode }) => {
  const frame = useCurrentFrame();
  const opacity = skip ? 1 : interpolate(frame, [0, FADE], [0, 1], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

const Heading = ({ children, size, delay }: { children: ReactNode; size: number; delay: number }) => (
  <Rise delay={delay}>
    <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: size, lineHeight: 1.12, color: C.text }}>
      {children}
    </div>
  </Rise>
);

const Gold = ({ children }: { children: ReactNode }) => (
  <span style={{ ...GOLD_TEXT, fontFamily: FONT.displayItalic, fontStyle: "italic" }}>{children}</span>
);

const Telugu = ({ children, size, delay, serif = false }: { children: ReactNode; size: number; delay: number; serif?: boolean }) => (
  <Rise delay={delay}>
    <div
      lang="te"
      style={{
        fontFamily: serif ? FONT.te : FONT.teSans,
        fontWeight: serif ? 700 : 400,
        fontSize: size,
        lineHeight: 1.6,
        color: serif ? undefined : C.gold300,
        ...(serif ? GOLD_TEXT : {}),
      }}
    >
      {children}
    </div>
  </Rise>
);

// 0. The New Year greeting: fireworks over the road outside the shop, and the shop wishing everyone a happy
// new year. Its music (newyear.wav) runs up to a big hit at 0.8 s, just as "Happy New Year" springs in (frame 24),
// and ends on a second hit at 4.8 s (frame 144), with a big firework on each.
const BURSTS_WIDE = [
  { at: 24, x: 0.5, y: 0.17, size: 260, colors: ["#f6e3ad", "#ffffff"] },
  { at: 40, x: 0.14, y: 0.3, size: 170, colors: ["#f27e8f", "#f6e3ad"] },
  { at: 58, x: 0.86, y: 0.26, size: 190, colors: ["#8fc9ff", "#ffffff"] },
  { at: 80, x: 0.22, y: 0.7, size: 150, colors: ["#e2bd67", "#f27e8f"] },
  { at: 96, x: 0.8, y: 0.72, size: 160, colors: ["#f6e3ad", "#8fc9ff"] },
  { at: 116, x: 0.1, y: 0.18, size: 150, colors: ["#ffffff", "#e2bd67"] },
  { at: 128, x: 0.9, y: 0.16, size: 150, colors: ["#f27e8f", "#ffffff"] },
  { at: 144, x: 0.5, y: 0.15, size: 300, colors: ["#e2bd67", "#ffffff"] },
];
const BURSTS_TALL = [
  { at: 24, x: 0.5, y: 0.1, size: 280, colors: ["#f6e3ad", "#ffffff"] },
  { at: 40, x: 0.2, y: 0.2, size: 170, colors: ["#f27e8f", "#f6e3ad"] },
  { at: 58, x: 0.8, y: 0.17, size: 180, colors: ["#8fc9ff", "#ffffff"] },
  { at: 80, x: 0.25, y: 0.86, size: 170, colors: ["#e2bd67", "#f27e8f"] },
  { at: 96, x: 0.75, y: 0.88, size: 170, colors: ["#f6e3ad", "#8fc9ff"] },
  { at: 116, x: 0.15, y: 0.08, size: 150, colors: ["#ffffff", "#e2bd67"] },
  { at: 128, x: 0.85, y: 0.09, size: 150, colors: ["#f27e8f", "#ffffff"] },
  { at: 144, x: 0.5, y: 0.1, size: 320, colors: ["#e2bd67", "#ffffff"] },
];
const ROCKET = 13; // frames a rocket climbs before it bursts: the length of the firework sound's whistle

function NewYear() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { tall, width, height } = useLayout();
  const bursts = tall ? BURSTS_TALL : BURSTS_WIDE;
  const lotus = spring({ frame: frame - 2, fps, config: { damping: 14, mass: 0.8 } });
  const pop = spring({ frame: frame - 24, fps, config: { damping: 11, mass: 0.9 } });
  const glow = interpolate(frame, [20, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Still src="road.jpg" dim={0.86} blur={3} />
      <Sfx src={SOUND.newyear} at={0} volume={0.6} />
      {bursts.map((b, i) => (
        // the two big ones land on the music's hits, which are loud enough, so their fireworks are quieter
        <Sfx key={b.at} src={FIREWORKS[i % 2]} at={b.at - ROCKET} volume={b.size >= 260 ? 0.2 : 0.28} />
      ))}
      {/* a warm glow behind the words, swelling as they arrive */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 52%, rgba(226,189,103,${0.2 * glow}) 0%, rgba(226,189,103,0) 55%)` }} />
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        {bursts.map((b) => (
          <Burst key={b.at} {...b} x={b.x * width} y={b.y * height} />
        ))}
      </svg>
      <Sparkles />
      <Safe gap={tall ? 20 : 12}>
        <div style={{ transform: `scale(${0.6 + 0.4 * lotus})`, opacity: Math.min(1, lotus * 1.5) }}>
          <Lotus size={tall ? 120 : 96} />
        </div>
        <Rise delay={6}>
          <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: tall ? 56 : 58, lineHeight: 1.15, color: C.text, whiteSpace: "pre-line" }}>
            {/* upright, the name is too wide for one line: break it before the "&" */}
            {tall ? SHOP.replace(" & ", "\n& ") : SHOP}
          </div>
        </Rise>
        <Rise delay={14}>
          <div style={{ fontFamily: FONT.displayItalic, fontStyle: "italic", fontSize: tall ? 42 : 38, color: C.muted }}>wishes you a</div>
        </Rise>
        <div style={{ transform: `scale(${0.7 + 0.3 * pop})`, opacity: Math.min(1, pop * 1.6), filter: "drop-shadow(0 0 28px rgba(241,217,154,0.45))" }}>
          <div style={{ ...GOLD_TEXT, fontFamily: FONT.displayItalic, fontStyle: "italic", fontWeight: 600, fontSize: tall ? 150 : 156, lineHeight: 1.04, padding: "0 0.1em" }}>
            {tall ? (
              <>
                Happy
                <br />
                New Year
              </>
            ) : (
              "Happy New Year"
            )}
          </div>
        </div>
        <div style={{ display: "flex", filter: "drop-shadow(0 0 22px rgba(241,217,154,0.35))" }}>
          {NEW_YEAR.year.split("").map((d, k) => (
            <Digit key={k} digit={d} delay={44 + k * 5} size={tall ? 190 : 140} />
          ))}
        </div>
        <Telugu size={tall ? 54 : 48} delay={70} serif>
          {TE.newYear}
        </Telugu>
      </Safe>
    </AbsoluteFill>
  );
}

/** One digit of the year, rising into place. */
const Digit = ({ digit, delay, size }: { digit: string; delay: number; size: number }) => {
  const rise = useRise(delay, 60, 18);
  return (
    <span style={{ ...GOLD_TEXT, ...rise, display: "inline-block", fontFamily: FONT.display, fontWeight: 600, fontSize: size, lineHeight: 1, padding: "0 0.03em" }}>
      {digit}
    </span>
  );
};

/** A firework: a rocket climbs for ROCKET frames, then a ring of sparks flies out, droops and twinkles away. */
const Burst = ({ at, x, y, size, colors }: { at: number; x: number; y: number; size: number; colors: string[] }) => {
  const frame = useCurrentFrame();
  const f = frame - at;
  if (f < -ROCKET || f > 62) return null;
  if (f < 0) {
    const p = Easing.out(Easing.quad)((f + ROCKET) / ROCKET);
    const ry = y + (1 - p) * size * 2.4;
    return (
      <g>
        <line x1={x} y1={ry} x2={x} y2={ry + 46} stroke={colors[0]} strokeWidth={3} strokeLinecap="round" opacity={0.35} />
        <circle cx={x} cy={ry} r={4} fill="#fff6e0" />
      </g>
    );
  }
  const N = 36;
  const r = size * Easing.out(Easing.cubic)(Math.min(1, f / 26));
  const drop = 0.05 * f * f; // gravity pulls the sparks down as they fade
  const fade = interpolate(f, [0, 22, 62], [1, 1, 0], { extrapolateRight: "clamp" });
  return (
    <g>
      {f < 6 && <circle cx={x} cy={y} r={size * 0.06 * (1 - f / 6) + 2} fill="#fff6e0" opacity={1 - f / 6} />}
      {Array.from({ length: N }, (_, k) => {
        const a = (2 * Math.PI * k) / N + (k % 2) * 0.05;
        const rr = r * (k % 3 === 0 ? 0.7 : 1);
        const twinkle = f > 30 ? 0.45 + 0.55 * Math.abs(Math.sin(f * 0.9 + k * 1.7)) : 1;
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr + drop;
        const tx = x + Math.cos(a) * rr * 0.78;
        const ty = y + Math.sin(a) * rr * 0.78 + drop * 0.85;
        return (
          <line key={k} x1={tx} y1={ty} x2={px} y2={py} stroke={colors[k % 2]} strokeWidth={size > 200 ? 4 : 3} strokeLinecap="round" opacity={fade * twinkle} />
        );
      })}
    </g>
  );
};

/** Gold flecks drifting down the whole time, twinkling. */
const Sparkles = () => {
  const frame = useCurrentFrame();
  const { width, height } = useLayout();
  return (
    <AbsoluteFill>
      {Array.from({ length: 46 }, (_, i) => {
        const speed = 1.2 + random(`speed${i}`) * 2.2;
        const x = random(`x${i}`) * width + Math.sin(frame / 22 + i) * 14;
        const y = ((random(`y${i}`) * (height + 40) + frame * speed) % (height + 40)) - 20;
        const s = 3 + random(`s${i}`) * 5;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(frame / 9 + i * 2.3));
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: s, background: C.gold300, opacity: tw * 0.85, boxShadow: `0 0 ${s * 2}px ${C.gold300}` }} />
        );
      })}
    </AbsoluteFill>
  );
};

// 1. The name, in Telugu and English, over the road outside the shop
function Intro() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { tall } = useLayout();
  const pop = spring({ frame: frame - 5, fps, config: { damping: 14, mass: 0.8 } });
  const line = interpolate(frame, [50, 85], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill>
      <Still src="road.jpg" dim={0.62} />
      <Sfx src={SOUND.chime} at={5} volume={0.55} />
      <Safe gap={22}>
        <div style={{ transform: `scale(${0.6 + 0.4 * pop})`, opacity: Math.min(1, pop * 1.5) }}>
          <Lotus size={tall ? 170 : 150} />
        </div>
        <Telugu size={tall ? 58 : 60} delay={18} serif>
          {TE.name}
        </Telugu>
        <Heading size={tall ? 92 : 104} delay={30}>
          Annapurna Online Services
        </Heading>
        <div style={{ width: (tall ? 520 : 640) * line, height: 2, background: C.gold400, opacity: 0.8 }} />
        <Kicker delay={55}>Online Services · Tours &amp; Travels</Kicker>
      </Safe>
    </AbsoluteFill>
  );
}

// 2. The promise, from the website's hero
function Tagline() {
  const { tall } = useLayout();
  const meta = [
    { icon: "layers", text: "20+ services, one counter" },
    { icon: "clock", text: "Fast, same-visit help" },
    { icon: "shield", text: "Safe & trusted" },
  ];
  return (
    <AbsoluteFill>
      <Still src="verandah.jpg" dim={0.62} />
      <Safe gap={34}>
        <Heading size={tall ? 96 : 112} delay={8}>
          Every service you need,
          <br />
          <Gold>under one roof.</Gold>
        </Heading>
        <Telugu size={tall ? 44 : 46} delay={30}>
          {TE.tagline}
        </Telugu>
        <div style={{ display: "flex", flexDirection: tall ? "column" : "row", gap: tall ? 18 : 26, marginTop: 10 }}>
          {meta.map((m, i) => (
            <Rise key={m.text} delay={50 + i * 10}>
              <Sfx src={SOUND.pop} at={50 + i * 10} volume={0.45} />
              <div style={{ ...card, display: "flex", alignItems: "center", gap: 14, padding: "16px 28px", borderRadius: 999, fontSize: 30, fontWeight: 600 }}>
                <Icon name={m.icon} size={34} />
                {m.text}
              </div>
            </Rise>
          ))}
        </div>
      </Safe>
    </AbsoluteFill>
  );
}

// 3. The fifteen online services, one by one
function Services() {
  const { tall } = useLayout();
  const cols = tall ? 3 : 5;
  return (
    <AbsoluteFill>
      <Still src="desk.jpg" dim={0.8} blur={6} />
      <Safe gap={tall ? 26 : 22}>
        <Kicker delay={5}>Online Services</Kicker>
        <Heading size={tall ? 66 : 64} delay={12}>
          Documents, payments &amp; banking — <Gold>done right.</Gold>
        </Heading>
        <Telugu size={tall ? 36 : 34} delay={24}>
          {TE.services}
        </Telugu>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gap: tall ? 18 : 20,
            width: "100%",
            marginTop: tall ? 18 : 12,
          }}
        >
          {SERVICES.map((s, i) => (
            <ServiceCard key={s.label} icon={s.icon} label={s.label} delay={45 + i * 9} tall={tall} />
          ))}
        </div>
        {SERVICES.map((s, i) => (
          <Sfx key={s.label} src={SOUND.tick} at={45 + i * 9} volume={0.4} />
        ))}
      </Safe>
    </AbsoluteFill>
  );
}

const ServiceCard = ({ icon, label, delay, tall }: { icon: string; label: string; delay: number; tall: boolean }) => {
  const rise = useRise(delay, 30, 16);
  return (
    <div
      style={{
        ...card,
        ...rise,
        display: "flex",
        flexDirection: tall ? "column" : "row",
        alignItems: "center",
        gap: tall ? 12 : 16,
        padding: tall ? "22px 14px" : "18px 20px",
        minHeight: tall ? 170 : 104,
        textAlign: tall ? "center" : "left",
        fontSize: tall ? 26 : 24,
        fontWeight: 600,
        lineHeight: 1.25,
      }}
    >
      <Icon name={icon} size={tall ? 48 : 42} />
      <span>{label}</span>
    </div>
  );
};

// 4. Cash at the counter
function Cash() {
  const { tall } = useLayout();
  return (
    <AbsoluteFill>
      <Still src="services.jpg" dim={0.74} blur={4} />
      <Sfx src={SOUND.coins} at={30} volume={0.5} />
      <Sfx src={SOUND.coins} at={44} volume={0.45} />
      <Safe gap={30}>
        <Kicker delay={5}>Cash at the counter</Kicker>
        <Telugu size={tall ? 50 : 48} delay={14} serif>
          {TE.cash}
        </Telugu>
        <div style={{ display: "flex", flexDirection: tall ? "column" : "row", gap: 30, width: "100%", marginTop: 10 }}>
          {CASH.map((c, i) => (
            <Rise key={c.title} delay={30 + i * 14} style={{ flex: 1 }}>
              <div style={{ ...card, padding: tall ? "40px 40px" : "40px 44px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, height: "100%" }}>
                <div style={{ width: 96, height: 96, borderRadius: 26, background: "rgba(241,217,154,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name={c.icon} size={56} />
                </div>
                <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: C.gold400 }}>{c.tag}</span>
                <span style={{ fontFamily: FONT.display, fontSize: tall ? 52 : 50, fontWeight: 600, lineHeight: 1.15 }}>{c.title}</span>
                <span style={{ fontSize: 28, color: C.muted, lineHeight: 1.45 }}>{c.text}</span>
              </div>
            </Rise>
          ))}
        </div>
      </Safe>
    </AbsoluteFill>
  );
}

// 5. Tours and travels: a plane flies across, then a card each for flights, trains, buses and cars, each with
// its own drawing, driving in from the left
const DRAWINGS = { plane: Plane, train: Train, bus: Bus, car: Car };

function Travel() {
  const frame = useCurrentFrame();
  const { tall, width, padY } = useLayout();
  const t = interpolate(frame, [8, 128], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const planeW = tall ? 240 : 230;
  const x = -planeW + (width + planeW * 2) * t;
  const y = padY * 0.2 + Math.sin(t * Math.PI) * -30 + 30;
  const angle = Math.cos(t * Math.PI) * -6;
  return (
    <AbsoluteFill>
      <Still src="drive.jpg" dim={0.72} blur={4} />
      <Sfx src={SOUND.plane} at={4} volume={0.5} />
      <div style={{ position: "absolute", left: x, top: y, transform: `rotate(${angle}deg)`, opacity: 0.95 }}>
        <Plane width={planeW} />
      </div>
      <Safe gap={tall ? 26 : 20}>
        <Kicker delay={5}>Tours &amp; Travels</Kicker>
        <Telugu size={tall ? 52 : 46} delay={14} serif>
          {TE.travel}
        </Telugu>
        <Heading size={tall ? 70 : 68} delay={24}>
          Book your next journey <Gold>with ease.</Gold>
        </Heading>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${tall ? 2 : 4}, 1fr)`, gap: tall ? 22 : 20, width: "100%", marginTop: 8 }}>
          {TRAVEL.map((s, i) => (
            <TravelCard key={s.label} drawing={s.drawing} label={s.label} text={s.text} delay={50 + i * 16} tall={tall} />
          ))}
        </div>
        {TRAVEL.map((s, i) => (
          <Sfx key={s.label} src={s.drawing === "bus" || s.drawing === "car" ? SOUND.road : SOUND.pop} at={50 + i * 16} volume={0.5} />
        ))}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 16, marginTop: 4 }}>
          {TRAVEL_MORE.map((s, i) => (
            <Rise key={s.label} delay={125 + i * 10}>
              <Sfx src={SOUND.pop} at={125 + i * 10} volume={0.35} />
              <div style={{ ...card, display: "flex", alignItems: "center", gap: 12, padding: "14px 24px", borderRadius: 999, fontSize: tall ? 28 : 26, fontWeight: 600 }}>
                <Icon name={s.icon} size={30} />
                {s.label}
              </div>
            </Rise>
          ))}
        </div>
      </Safe>
    </AbsoluteFill>
  );
}

/** A travel card: the vehicle drives in from the left and settles, then its name and a line about it rise. */
const TravelCard = ({ drawing, label, text, delay, tall }: { drawing: keyof typeof DRAWINGS; label: string; text: string; delay: number; tall: boolean }) => {
  const frame = useCurrentFrame();
  const Drawing = DRAWINGS[drawing];
  const rise = useRise(delay, 30, 16);
  const drive = interpolate(frame, [delay, delay + 26], [-140, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ ...card, ...rise, transform: undefined, padding: tall ? "22px 18px 26px" : "18px 16px 22px", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, overflow: "hidden" }}>
      <div style={{ transform: `translateX(${drive}px)` }}>
        <Drawing width={tall ? 300 : 270} />
      </div>
      <span style={{ fontFamily: FONT.display, fontSize: tall ? 36 : 32, fontWeight: 600 }}>{label}</span>
      <span style={{ fontSize: tall ? 24 : 22, color: C.muted }}>{text}</span>
    </div>
  );
};

// 6. Why Annapurna
function Why() {
  const { tall } = useLayout();
  return (
    <AbsoluteFill>
      <Still src="cabin.jpg" dim={0.74} blur={4} />
      <Safe gap={26}>
        <Kicker delay={5}>Why Annapurna</Kicker>
        <Heading size={tall ? 80 : 84} delay={12}>
          Service you can <Gold>count on.</Gold>
        </Heading>
        <Telugu size={tall ? 42 : 40} delay={22}>
          {TE.why}
        </Telugu>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${tall ? 2 : 4}, 1fr)`, gap: 22, width: "100%", marginTop: 16 }}>
          {WHY.map((w, i) => (
            <Rise key={w.title} delay={40 + i * 10}>
              <Sfx src={SOUND.pop} at={40 + i * 10} volume={0.45} />
              <div style={{ ...card, padding: "30px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, height: "100%" }}>
                <span style={{ fontFamily: FONT.display, fontSize: 30, color: C.gold400 }}>0{i + 1}</span>
                <Icon name={w.icon} size={50} />
                <span style={{ fontFamily: FONT.display, fontSize: 36, fontWeight: 600 }}>{w.title}</span>
                <span style={{ fontSize: 24, color: C.muted, lineHeight: 1.45 }}>{w.text}</span>
              </div>
            </Rise>
          ))}
        </div>
      </Safe>
    </AbsoluteFill>
  );
}

// 7. The website: the address typing itself into a browser, and what customers can do there
function Website() {
  const frame = useCurrentFrame();
  const { tall } = useLayout();
  const typed = SITE.slice(0, Math.floor(interpolate(frame, [25, 75], [0, SITE.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const caret = frame % 30 < 16 && frame < 100;
  const browserW = tall ? 810 : 820;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 35%, ${C.navy800} 0%, ${C.navy950} 75%)` }}>
      {/* a key click for each letter of the address, as it appears */}
      {Array.from(SITE, (_, k) => (
        <Sfx key={k} src={SOUND.key} at={Math.ceil(25 + ((k + 1) * 50) / SITE.length)} volume={0.35} />
      ))}
      <Sfx src={SOUND.pop} at={78} volume={0.4} />
      {WEBSITE.map((w, i) => (
        <Sfx key={w.text} src={SOUND.pop} at={80 + i * 14} volume={0.45} />
      ))}
      <Safe gap={tall ? 34 : 26}>
        <Telugu size={tall ? 50 : 46} delay={5} serif>
          {TE.website}
        </Telugu>
        <Heading size={tall ? 78 : 76} delay={12}>
          All of it, <Gold>online too.</Gold>
        </Heading>
        <div style={{ display: "flex", flexDirection: tall ? "column" : "row", alignItems: "center", gap: tall ? 40 : 56, marginTop: 10 }}>
          <Rise delay={18}>
            <div style={{ ...card, width: browserW, overflow: "hidden", background: C.navy900, textAlign: "left" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 20px", background: "rgba(255,255,255,0.05)", borderBottom: `1px solid ${C.line}` }}>
                {["#e2685c", "#e2bd67", "#6cc08b"].map((c) => (
                  <span key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />
                ))}
                <div style={{ flex: 1, marginLeft: 14, padding: "10px 18px", borderRadius: 999, background: "rgba(255,255,255,0.08)", fontSize: 26, fontWeight: 600, display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon name="lock" size={22} color={C.muted} />
                  <span>{typed}</span>
                  <span style={{ width: 2, height: 28, background: C.gold300, opacity: caret ? 1 : 0 }} />
                </div>
              </div>
              <MiniHero />
            </div>
          </Rise>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, alignItems: "stretch" }}>
            {WEBSITE.map((w, i) => (
              <Rise key={w.text} delay={80 + i * 14}>
                <div style={{ ...card, display: "flex", alignItems: "center", gap: 16, padding: "20px 26px", fontSize: 28, fontWeight: 600, textAlign: "left", maxWidth: tall ? 810 : 500 }}>
                  <Icon name={w.icon} size={36} />
                  {w.text}
                </div>
              </Rise>
            ))}
          </div>
        </div>
      </Safe>
    </AbsoluteFill>
  );
}

/** The website's hero, drawn small inside the browser, appearing once the address is typed. */
const MiniHero = () => {
  const rise = useRise(78, 20, 18);
  return (
    <div style={{ padding: "34px 36px 38px", display: "flex", flexDirection: "column", gap: 16, minHeight: 330, ...rise }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Lotus size={44} />
        <span style={{ fontFamily: FONT.display, fontSize: 28, fontWeight: 600 }}>Annapurna</span>
      </div>
      <div style={{ fontFamily: FONT.teSans, fontSize: 20, color: C.gold300 }} lang="te">
        {TE.name}
      </div>
      <div style={{ fontFamily: FONT.display, fontSize: 46, fontWeight: 600, lineHeight: 1.12 }}>
        Every service you need, <Gold>under one roof.</Gold>
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 22px", borderRadius: 999, background: `linear-gradient(135deg, ${C.gold300}, ${C.gold500})`, color: C.navy950, fontWeight: 700, fontSize: 20 }}>
          <Icon name="phone" size={20} color={C.navy950} stroke={2} />
          Call {PHONE}
        </span>
        <span style={{ padding: "12px 22px", borderRadius: 999, border: `1.5px solid ${C.line}`, fontWeight: 600, fontSize: 20 }}>Explore Services</span>
      </div>
    </div>
  );
};

// 8. How to reach the shop
function Contact() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { tall } = useLayout();
  const pop = spring({ frame: frame - 120, fps, config: { damping: 14 } });
  const items = [
    { icon: "phone", small: "Call us", big: PHONE },
    { icon: "chat", small: "WhatsApp", big: PHONE },
    { icon: "mail", small: "Email", big: EMAIL },
  ];
  return (
    <AbsoluteFill>
      <Still src="finale.jpg" dim={0.82} blur={6} />
      {[30, 40, 50].map((at) => (
        <Sfx key={at} src={SOUND.pop} at={at} volume={0.45} />
      ))}
      <Sfx src={SOUND.chime} at={118} volume={0.6} />
      <Safe gap={tall ? 30 : 24}>
        <Telugu size={tall ? 52 : 50} delay={5} serif>
          {TE.contact}
        </Telugu>
        <Heading size={tall ? 84 : 88} delay={12}>
          Let&apos;s get it done — <Gold>today.</Gold>
        </Heading>
        <div style={{ display: "flex", flexDirection: tall ? "column" : "row", gap: 22, marginTop: 8, width: tall ? "100%" : undefined }}>
          {items.map((it, i) => (
            <Rise key={it.small} delay={30 + i * 10}>
              <div style={{ ...card, display: "flex", alignItems: "center", gap: 18, padding: "22px 30px", textAlign: "left" }}>
                <div style={{ width: 66, height: 66, borderRadius: 18, background: "rgba(241,217,154,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name={it.icon} size={36} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 22, color: C.muted, fontWeight: 600 }}>{it.small}</span>
                  <span style={{ fontSize: 32, fontWeight: 700 }}>{it.big}</span>
                </div>
              </div>
            </Rise>
          ))}
        </div>
        <Rise delay={70}>
          <div style={{ display: "flex", flexDirection: tall ? "column" : "row", alignItems: "center", justifyContent: "center", gap: tall ? 8 : 12, fontSize: 30, fontWeight: 600 }}>
            <Icon name="pin" size={34} />
            <span>{SHOP}</span>
            {!tall && <span style={{ color: C.gold400 }}>·</span>}
            <span style={{ color: C.muted }}>{ADDRESS}</span>
          </div>
        </Rise>
        <Rise delay={85}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 30, fontWeight: 700, color: C.gold300 }}>
            <Icon name="globe" size={32} />
            {SITE}
          </div>
        </Rise>
        <div style={{ transform: `scale(${pop})`, marginTop: 6 }}>
          <Lotus size={tall ? 110 : 90} />
        </div>
      </Safe>
    </AbsoluteFill>
  );
}
