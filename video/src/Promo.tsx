// The home page's promo: 60 seconds in eight scenes, in English and Telugu, over stills from the 3D film.
// The same scenes lay themselves out for both shapes (wide 1920x1080, tall 1080x1920; see useLayout).
import type { ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ADDRESS, CASH, EMAIL, PHONE, SERVICES, SHOP, SITE, TE, TRAVEL, TRAVEL_MORE, WEBSITE, WHY } from "./content";
import { C, card, FONT, GOLD_TEXT, Icon, Kicker, Lotus, Rise, Safe, Still, useLayout, useRise } from "./parts";
import { Music, NOTES, Sfx, SOUND } from "./sound";
import { Bus, Car, Plane, Train } from "./vehicles";

export const FPS = 30;
const FADE = 15; // each scene fades in over the one before it for half a second

// [scene, length in frames]: 6 + 6 + 13 + 6 + 9 + 6 + 7 + 7 seconds = 60
const SCENES: [() => ReactNode, number][] = [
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
      <Music />
      {SCENES.map(([Scene, len], i) => {
        const from = start;
        start += len;
        const last = i === SCENES.length - 1;
        return (
          <Sequence key={i} from={from} durationInFrames={last ? len : len + FADE}>
            {i > 0 && <Sfx src={NOTES[(i - 1) % NOTES.length]} at={2} volume={0.22} />}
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
