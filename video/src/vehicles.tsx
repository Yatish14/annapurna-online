// Drawings of a plane, a train, a bus and a car, for the travel scene: side views in the website's white, navy and
// gold, with wheels that turn and a gentle bounce. Drawn here, not copied, and with no operator's logo or livery.
import { useCurrentFrame } from "remotion";

const WHITE = "#f6f2e8";
const GLASS = "#1b2f5e";
const DARK = "#141c33";
const GREY = "#c9cfdc";
const GOLD = "#e2bd67";
const GOLD_DEEP = "#c9a24a";

const Wheel = ({ cx, cy, r, turn }: { cx: number; cy: number; r: number; turn: number }) => (
  <g transform={`translate(${cx} ${cy}) rotate(${turn})`}>
    <circle r={r} fill={DARK} />
    <circle r={r * 0.58} fill={GREY} />
    {[0, 72, 144, 216, 288].map((a) => (
      <line key={a} x1={0} y1={0} x2={0} y2={-r * 0.55} stroke={DARK} strokeWidth={r * 0.14} strokeLinecap="round" transform={`rotate(${a})`} />
    ))}
    <circle r={r * 0.16} fill={DARK} />
  </g>
);

/** Shared motion: wheels turning, a small bounce. `speed` is degrees a frame. */
function useMotion(speed = 9, bounce = 1.2, phase = 0) {
  const frame = useCurrentFrame();
  return { turn: frame * speed, dy: Math.sin(frame / 4 + phase) * bounce };
}

export const Plane = ({ width }: { width: number }) => {
  const frame = useCurrentFrame();
  const dy = Math.sin(frame / 14) * 3;
  return (
    <svg viewBox="0 0 240 120" width={width} height={width / 2}>
      <g transform={`translate(0 ${dy})`}>
        {/* far wing and engine */}
        <path d="M96 66 L132 102 L150 102 L132 66 Z" fill={GREY} />
        <ellipse cx="124" cy="82" rx="15" ry="6.5" fill="#aab3c7" />
        {/* tail */}
        <path d="M30 52 L18 16 L34 16 L62 52 Z" fill={GOLD} />
        <path d="M30 60 L10 70 L34 68 Z" fill={GOLD_DEEP} />
        {/* body */}
        <path d="M20 62 C20 54 30 50 46 50 L190 50 C211 50 228 56 233 62 C228 68 211 73 190 73 L46 73 C30 73 20 69 20 62 Z" fill={WHITE} />
        <rect x="40" y="65" width="168" height="3" fill={GOLD} />
        <path d="M206 54 C214 55 222 57 227 60 L208 60 Z" fill={GLASS} />
        {Array.from({ length: 14 }, (_, i) => (
          <circle key={i} cx={64 + i * 9.5} cy={58} r={2.3} fill={GLASS} />
        ))}
        {/* near wing */}
        <path d="M104 60 L128 36 L142 36 L132 60 Z" fill="#e4e8f1" />
      </g>
    </svg>
  );
};

export const Train = ({ width }: { width: number }) => {
  const { turn, dy } = useMotion(8, 0.6, 1);
  return (
    <svg viewBox="0 0 240 120" width={width} height={width / 2}>
      <rect x="0" y="109" width="240" height="3" rx="1.5" fill={GREY} opacity="0.6" />
      <g transform={`translate(0 ${dy})`}>
        <path d="M60 30 L72 20 M72 20 L84 30" stroke={GREY} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M8 36 H198 C218 36 232 52 232 72 V92 H8 Z" fill={WHITE} />
        <path d="M200 42 C213 44 222 51 227 62 H200 Z" fill={GLASS} />
        {[20, 52, 84, 116, 148].map((x) => (
          <rect key={x} x={x} y={46} width={22} height={16} rx={3} fill={GLASS} />
        ))}
        <rect x="178" y="44" width="14" height="40" rx="2" fill="#dfe3ec" stroke={GREY} />
        <rect x="8" y="70" width="224" height="6" fill={GOLD} />
        <rect x="8" y="76" width="224" height="5" fill={GLASS} />
        <rect x="8" y="92" width="224" height="6" fill={DARK} />
        <circle cx="226" cy="84" r="3" fill={GOLD} />
      </g>
      {[38, 66, 172, 200].map((x) => (
        <Wheel key={x} cx={x} cy={101} r={9} turn={turn} />
      ))}
    </svg>
  );
};

export const Bus = ({ width }: { width: number }) => {
  const { turn, dy } = useMotion(9, 1, 2);
  return (
    <svg viewBox="0 0 240 120" width={width} height={width / 2}>
      <rect x="0" y="109" width="240" height="2" fill={GREY} opacity="0.4" />
      <g transform={`translate(0 ${dy})`}>
        <path d="M10 30 H214 C225 30 232 38 232 50 V94 H10 Z" fill={WHITE} />
        <path d="M212 36 C221 37 227 44 227 53 V64 H210 V36 Z" fill={GLASS} />
        {[20, 52, 84, 116, 148].map((x) => (
          <rect key={x} x={x} y={38} width={27} height={24} rx={3} fill={GLASS} />
        ))}
        <rect x="182" y="38" width="22" height="52" rx="2" fill="#2a3e6e" />
        <line x1="193" y1="40" x2="193" y2="88" stroke={GREY} strokeWidth="1.2" />
        <rect x="10" y="68" width="172" height="6" fill={GOLD} />
        <rect x="10" y="74" width="172" height="4" fill={GLASS} />
        <circle cx="227" cy="84" r="3.2" fill={GOLD} />
        <rect x="10" y="80" width="5" height="8" fill="#d6564b" />
      </g>
      <Wheel cx={52} cy={96} r={13} turn={turn} />
      <Wheel cx={182} cy={96} r={13} turn={turn} />
    </svg>
  );
};

export const Car = ({ width }: { width: number }) => {
  const { turn, dy } = useMotion(11, 0.8, 3);
  return (
    <svg viewBox="0 0 240 120" width={width} height={width / 2}>
      <rect x="0" y="109" width="240" height="2" fill={GREY} opacity="0.4" />
      <g transform={`translate(0 ${dy})`}>
        <path d="M14 80 C14 71 20 67 30 65 L62 60 C75 46 91 38 113 36 L168 36 C183 36 195 44 205 58 L222 62 C231 64 235 71 235 80 V88 C235 92 231 94 227 94 H20 C16 94 14 92 14 88 Z" fill={WHITE} />
        <path d="M72 60 C82 48 95 42 113 42 L131 42 L131 60 Z" fill={GLASS} />
        <path d="M137 42 H166 C177 42 187 48 195 60 H137 Z" fill={GLASS} />
        <line x1="134" y1="40" x2="134" y2="90" stroke={GREY} strokeWidth="1.2" />
        <rect x="104" y="68" width="10" height="2.5" rx="1" fill={GREY} />
        <rect x="150" y="68" width="10" height="2.5" rx="1" fill={GREY} />
        <path d="M222 68 L233 70 L233 75 L222 74 Z" fill={GOLD} />
        <path d="M14 72 L22 71 L22 78 L14 78 Z" fill="#d6564b" />
        <path d="M40 94 A22 22 0 0 1 84 94 Z M168 94 A22 22 0 0 1 212 94 Z" fill={DARK} opacity="0.85" />
      </g>
      <Wheel cx={62} cy={96} r={15} turn={turn} />
      <Wheel cx={190} cy={96} r={15} turn={turn} />
    </svg>
  );
};
