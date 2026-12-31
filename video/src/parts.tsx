// Building blocks the scenes share: the brand's colours and fonts, the layout for each shape, entrances,
// the slowly zooming film still behind each scene, the website's icons and its lotus mark.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as fraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as manrope } from "@remotion/google-fonts/Manrope";
import { loadFont as notoSansTelugu } from "@remotion/google-fonts/NotoSansTelugu";
import { loadFont as notoSerifTelugu } from "@remotion/google-fonts/NotoSerifTelugu";
import { ICONS } from "./icons";

// The website's fonts (app/layout.tsx): Fraunces for headings, Manrope for text, Noto for Telugu
export const FONT = {
  display: fraunces("normal", { weights: ["600"], subsets: ["latin"] }).fontFamily,
  displayItalic: fraunces("italic", { weights: ["600"], subsets: ["latin"] }).fontFamily,
  body: manrope("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily,
  te: notoSerifTelugu("normal", { weights: ["700"], subsets: ["telugu"] }).fontFamily,
  teSans: notoSansTelugu("normal", { weights: ["400", "600"], subsets: ["telugu"] }).fontFamily,
};

// The website's colours (app/landing.css)
export const C = {
  navy950: "#060f26",
  navy900: "#0a1838",
  navy800: "#102552",
  gold300: "#f1d99a",
  gold400: "#e2bd67",
  gold500: "#c9a24a",
  text: "#f6f2e8",
  muted: "rgba(246, 242, 232, 0.72)",
  glass: "rgba(10, 24, 56, 0.62)",
  line: "rgba(241, 217, 154, 0.28)",
};

export const GOLD_TEXT: CSSProperties = {
  backgroundImage: `linear-gradient(135deg, #f6e3ad, ${C.gold400} 55%, #b08834)`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};

/** Which shape this render is, and its safe area. On the website the video fills the screen and the browser
 *  trims whatever doesn't fit, so every word stays inside the middle three quarters of the frame. */
export function useLayout() {
  const { width, height } = useVideoConfig();
  const tall = height > width;
  return { tall, width, height, padX: width * 0.125, padY: height * 0.125 };
}

/** Rise into place: fades in and slides up, starting `delay` frames into the scene. */
export function useRise(delay: number, distance = 40, length = 20): CSSProperties {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [delay, delay + length], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return { opacity: t, transform: `translateY(${(1 - t) * distance}px)` };
}

export const Rise = ({ delay, children, style }: { delay: number; children: ReactNode; style?: CSSProperties }) => {
  const rise = useRise(delay);
  return <div style={{ ...style, ...rise }}>{children}</div>;
};

/** A film still behind the scene, zooming in slowly, darkened (and softened when text sits on it). */
export const Still = ({ src, dim = 0.6, blur = 0 }: { src: string; dim?: number; blur?: number }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.06, 1.16]);
  return (
    <AbsoluteFill style={{ backgroundColor: C.navy950, overflow: "hidden" }}>
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale})`,
          filter: blur ? `blur(${blur}px)` : undefined,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, rgba(6,15,38,${dim * 0.75}) 0%, rgba(6,15,38,${Math.min(1, dim + 0.2)}) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** One of the website's line icons. */
export const Icon = ({ name, size, color = C.gold300, stroke = 1.7 }: { name: string; size: number; color?: string; stroke?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke={color}
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0 }}
    dangerouslySetInnerHTML={{ __html: ICONS[name] ?? "" }}
  />
);

/** The website's gold lotus mark. */
export const Lotus = ({ size }: { size: number }) => (
  <svg viewBox="0 0 48 48" width={size} height={size}>
    <defs>
      <linearGradient id="promo-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f6e3ad" />
        <stop offset=".55" stopColor="#e2bd67" />
        <stop offset="1" stopColor="#b08834" />
      </linearGradient>
    </defs>
    <path fill="url(#promo-gold)" d="M24 8c4 4.5 6 9 6 13.5 0 4-2.2 7.6-6 10.5-3.8-2.9-6-6.5-6-10.5C18 17 20 12.5 24 8z" />
    <path fill="url(#promo-gold)" opacity=".85" d="M10 17c5 .3 9 2.2 11.5 5.6 2 2.8 2.6 6 2.5 9.4-3.6.3-7-.5-9.6-2.8C11.7 26.6 10.4 22.4 10 17zM38 17c-5 .3-9 2.2-11.5 5.6-2 2.8-2.6 6-2.5 9.4 3.6.3 7-.5 9.6-2.8 2.7-2.6 4-6.8 4.4-12.2z" />
    <path fill="url(#promo-gold)" opacity=".6" d="M4 27c4.5-.8 9 0 13 2.6 2.6 1.7 4.8 3.8 7 6.4-4.6 1.4-9.3 1.2-13.2-.8C7.6 33.6 5.4 30.8 4 27zM44 27c-4.5-.8-9 0-13 2.6-2.6 1.7-4.8 3.8-7 6.4 4.6 1.4 9.3 1.2 13.2-.8 3.2-1.6 5.4-4.4 6.8-8.2z" />
    <path fill="none" stroke="#d6b062" strokeWidth="1.6" strokeLinecap="round" d="M10 41h28" />
  </svg>
);

/** The small gold capitals above a heading. */
export const Kicker = ({ children, delay }: { children: ReactNode; delay: number }) => (
  <Rise delay={delay}>
    <div
      style={{
        fontFamily: FONT.body,
        fontWeight: 700,
        fontSize: 26,
        letterSpacing: "0.28em",
        textTransform: "uppercase",
        color: C.gold300,
      }}
    >
      {children}
    </div>
  </Rise>
);

/** A frosted card, as on the website. */
export const card: CSSProperties = {
  background: C.glass,
  border: `1.5px solid ${C.line}`,
  borderRadius: 22,
  boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
};

/** The content area of a scene: inside the safe area, centred. */
export const Safe = ({ children, gap = 28 }: { children: ReactNode; gap?: number }) => {
  const { padX, padY } = useLayout();
  return (
    <AbsoluteFill
      style={{
        padding: `${padY}px ${padX}px`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap,
        color: C.text,
        fontFamily: FONT.body,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
