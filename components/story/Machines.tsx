"use client";

// The machines at work: small looping animations on top of the baked shop, each one playing only while the camera
// is near its stop (storyPath.ts). Xerox and printer: a printed page slides out. Laminator: a pouch feeds through
// the rollers. Fingerprint scanner: the sensor glows red while it reads, then green, with a "matched" tag. Card
// machine: a card lifts off the counter and taps, then a receipt prints, with an "approved" tag.
// Positions are measured from the shop model (scripts/blender/build_shop.py): metres, the shop's back wall at z −3.96.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, useScroll } from "@react-three/drei";
import { MathUtils, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { STOPS, stopAt } from "./storyPath";
import { useCanvasTexture } from "./useCanvasTexture";

const { clamp, smoothstep, lerp } = MathUtils;

// 1 when the camera is at stop i, falling to 0 two-thirds of the way to the next stop
const nearStop = (offset: number, i: number) => clamp(1 - Math.abs(offset - stopAt(i)) * (STOPS.length - 1) * 1.5, 0, 1);

// How far through its loop an animation is, 0 to 1. `period` is the loop's length in seconds; `shift` starts it
// part-way through, so two machines side by side don't move in step.
const loop = (time: number, period: number, shift = 0) => (((time / period + shift) % 1) + 1) % 1;

// Eases from 0 to 1 as u goes from a to b (slow start, slow finish)
const ease = (u: number, a: number, b: number) => smoothstep(u, a, b);

// An A4 page with a heading and lines of text, as it would come out of the xerox or printer
function drawPage(ctx: CanvasRenderingContext2D) {
  const W = 256;
  const H = 362;
  ctx.fillStyle = "#fbfaf6";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#1d2b4f";
  ctx.fillRect(24, 26, 120, 14); // the heading
  ctx.fillStyle = "#9aa3b5";
  for (let y = 60; y < H - 30; y += 13) {
    // Lines of text, with a short last line at the end of each paragraph
    const short = (y - 60) % 78 === 65;
    ctx.fillRect(24, y, short ? 110 : W - 48, 5);
  }
  ctx.fillStyle = "#c9a24a";
  ctx.fillRect(W - 70, H - 40, 46, 16); // a stamp
}

// A bank card: navy, a gold chip, the last four digits
function drawCard(ctx: CanvasRenderingContext2D) {
  const W = 172;
  const H = 272;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1f3f86");
  bg.addColorStop(1, "#0a1838");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#d8b45e";
  ctx.fillRect(28, 40, 40, 30); // the chip
  ctx.save();
  ctx.translate(W - 26, H - 20);
  ctx.rotate(-Math.PI / 2); // the card lies lengthways, so its writing runs along it
  ctx.fillStyle = "#e9edf7";
  ctx.font = "600 20px Manrope, sans-serif";
  ctx.fillText("•••• 4821", 0, 0);
  ctx.restore();
}

// A till receipt: the shop's name, the amount, "APPROVED"
function drawReceipt(ctx: CanvasRenderingContext2D) {
  const W = 128;
  const H = 274;
  ctx.fillStyle = "#fbfaf6";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#2a2a2a";
  ctx.textAlign = "center";
  ctx.font = "700 13px Manrope, sans-serif";
  ctx.fillText("ANNAPURNA", W / 2, 26);
  ctx.font = "600 10px Manrope, sans-serif";
  ctx.fillText("GRAPHICS & INTERNET", W / 2, 41);
  ctx.fillStyle = "#8d8d8d";
  for (let y = 62; y < 150; y += 12) ctx.fillRect(16, y, W - 32, 3);
  ctx.fillStyle = "#2a2a2a";
  ctx.font = "700 18px Manrope, sans-serif";
  ctx.fillText("₹ 2,500.00", W / 2, 182);
  ctx.font = "700 12px Manrope, sans-serif";
  ctx.fillText("APPROVED", W / 2, 208);
  ctx.fillStyle = "#8d8d8d";
  for (let y = 228; y < H - 12; y += 12) ctx.fillRect(28, y, W - 56, 3);
}

// A tag floating over a machine ("Fingerprint matched", "Payment approved"): a green pill with white writing,
// drawn once into a picture that is shown on a flat card turned to face the camera
const TAG = { width: 640, height: 96 };
const tagFonts = (text: string): [string, string][] => [["700 40px Manrope", text]];
const drawTag = (text: string) => (ctx: CanvasRenderingContext2D) => {
  const { width: W, height: H } = TAG;
  ctx.clearRect(0, 0, W, H);
  ctx.font = "700 40px Manrope, system-ui, sans-serif";
  const w = Math.min(W - 8, ctx.measureText(text).width + 64); // the pill fits the words
  const x = (W - w) / 2;
  ctx.beginPath();
  ctx.roundRect(x, 4, w, H - 8, (H - 8) / 2);
  ctx.fillStyle = "rgba(14, 92, 52, 0.9)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(140, 230, 170, 0.75)";
  ctx.stroke();
  ctx.fillStyle = "#eafff1";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, W / 2, H / 2 + 2);
};
const MATCHED = "✓ Fingerprint matched";
const APPROVED = "✓ Payment approved · ₹2,500";
const TAG_HEIGHT = 0.045; // metres: readable from the stop's camera, about a metre away

// Fades a tag towards shown (1) or hidden (0), over about a fifth of a second
function fade(material: MeshBasicMaterial | null, show: boolean, delta: number) {
  if (!material) return;
  material.opacity += ((show ? 1 : 0) - material.opacity) * Math.min(1, delta * 10);
  material.visible = material.opacity > 0.01;
}

const PAPER = { color: "#f7f5ef", roughness: 0.85 } as const;

// With `still` (the visitor asked for less motion) every machine holds one moment of its loop instead of playing
const STILL_MOMENT = 1.3; // seconds into the loops: a page half out, the sensor reading, the card lifting

export default function Machines({ still = false }: { still?: boolean }) {
  const scroll = useScroll();
  const page = useCanvasTexture(256, 362, drawPage);
  const card = useCanvasTexture(172, 272, drawCard);
  const receiptPicture = useCanvasTexture(128, 274, drawReceipt);
  const matchedPicture = useCanvasTexture(TAG.width, TAG.height, drawTag(MATCHED), tagFonts(MATCHED));
  const approvedPicture = useCanvasTexture(TAG.width, TAG.height, drawTag(APPROVED), tagFonts(APPROVED));

  const printing = useRef<Group>(null); // everything at the xerox corner (stop 2)
  const copySheet = useRef<Mesh>(null);
  const printSheet = useRef<Mesh>(null);
  const pouch = useRef<Mesh>(null);
  const aadhaar = useRef<Group>(null); // the scanner (stop 3)
  const sensor = useRef<MeshBasicMaterial>(null);
  const matched = useRef<MeshBasicMaterial>(null);
  const payment = useRef<Group>(null); // the card machine (stop 4)
  const cardRef = useRef<Group>(null);
  const receipt = useRef<Group>(null);
  const approved = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }, delta) => {
    const t = still ? STILL_MOMENT : clock.elapsedTime;
    const at = scroll.offset;

    // ---- Xerox corner ----
    const showPrinting = nearStop(at, 2) > 0;
    if (printing.current) printing.current.visible = showPrinting;
    if (showPrinting) {
      // The xerox: a copy slides out of the back of its output tray towards the front, waits, then is taken
      const c = loop(t, 5);
      if (copySheet.current) {
        copySheet.current.visible = c > 0.08 && c < 0.9;
        copySheet.current.position.z = lerp(-3.55, -3.3, ease(c, 0.1, 0.35));
      }
      // The printer: half a loop later, a printout slides forward into its tray
      const p = loop(t, 5, 0.5);
      if (printSheet.current) {
        printSheet.current.visible = p > 0.08 && p < 0.9;
        printSheet.current.position.z = lerp(-3.8, -3.6, ease(p, 0.1, 0.4));
      }
      // The laminator: the pouch is fed in slowly, rising from the desk to the rollers' slot, then comes back out
      // sealed (the machine stands against the wall, so it returns the pouch to the front)
      const l = loop(t, 7, 0.25);
      if (pouch.current) {
        const into = ease(l, 0.1, 0.45) - ease(l, 0.6, 0.85);
        pouch.current.position.z = lerp(-3.35, -3.75, into);
        pouch.current.position.y = lerp(0.8095, 0.866, smoothstep(into, 0, 0.6));
      }
    }

    // ---- Fingerprint scanner ----
    const showAadhaar = nearStop(at, 3) > 0;
    if (aadhaar.current) aadhaar.current.visible = showAadhaar;
    if (showAadhaar) {
      // Red and flickering while it reads the finger, then a steady green, then off. Values over 1 glow (Effects.tsx).
      const f = loop(t, 4);
      const reading = f > 0.1 && f < 0.5;
      const done = f >= 0.5 && f < 0.78;
      if (sensor.current) {
        if (reading) sensor.current.color.setRGB(2.6 + 0.8 * Math.sin(t * 40), 0.15, 0.1);
        else if (done) sensor.current.color.setRGB(0.25, 2.4, 0.6);
        else sensor.current.color.setRGB(0.05, 0.05, 0.06); // dark glass
      }
      fade(matched.current, done, delta);
    } else fade(matched.current, false, delta);

    // ---- Card machine ----
    const showPayment = nearStop(at, 4) > 0;
    if (payment.current) payment.current.visible = showPayment;
    if (showPayment) {
      const k = loop(t, 6);
      // The card lifts off the counter, tilts, hovers over the machine's screen (a contactless tap), then goes back
      const lift = ease(k, 0.08, 0.28) - ease(k, 0.52, 0.72);
      if (cardRef.current) {
        cardRef.current.position.set(lerp(2.13, 2.0, lift), lerp(1.0915, 1.24, lift), lerp(-0.12, -0.2, lift));
        cardRef.current.rotation.set(-0.25 * lift, 0.35 * (1 - lift), 0);
      }
      // Then the receipt rises out of the printer at the far end, the top of the slip first
      const out = ease(k, 0.42, 0.7) * (k < 0.96 ? 1 : 0);
      if (receipt.current) {
        receipt.current.visible = out > 0.01;
        receipt.current.scale.y = Math.max(out, 0.001);
        receiptPicture.repeat.y = out; // show only the part of the slip that's out, unsquashed
        receiptPicture.offset.y = 1 - out;
      }
      fade(approved.current, k > 0.4 && k < 0.92, delta);
    } else fade(approved.current, false, delta);
  });

  return (
    <>
      <group ref={printing} visible={false}>
        {/* The copy in the xerox's output tray (A4: 21 × 29.7 cm, lying flat) */}
        <mesh ref={copySheet} position={[-3.35, 0.86, -3.55]}>
          <boxGeometry args={[0.21, 0.0015, 0.297]} />
          <meshStandardMaterial {...PAPER} map={page} />
        </mesh>
        {/* The printout in the printer's tray */}
        <mesh ref={printSheet} position={[-2.3, 0.99, -3.8]}>
          <boxGeometry args={[0.21, 0.0015, 0.297]} />
          <meshStandardMaterial {...PAPER} map={page} />
        </mesh>
        {/* The pouch: a page in shiny plastic, a little bigger than the page */}
        <mesh ref={pouch} position={[-1.65, 0.8095, -3.35]}>
          <boxGeometry args={[0.22, 0.002, 0.31]} />
          <meshPhysicalMaterial color="#ffffff" map={page} roughness={0.35} clearcoat={1} clearcoatRoughness={0.05} />
        </mesh>
      </group>

      <group ref={aadhaar} visible={false}>
        {/* The glass window on top of the scanner, lit from inside */}
        <mesh position={[0.735, 0.8466, -3.32]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.02, 0.022]} />
          <meshBasicMaterial ref={sensor} toneMapped={false} />
        </mesh>
        <Billboard position={[0.75, 0.93, -3.32]}>
          <mesh renderOrder={10}>
            <planeGeometry args={[(TAG_HEIGHT * TAG.width) / TAG.height, TAG_HEIGHT]} />
            {/* Always drawn on top, at its own colours (no scene light, no tone mapping) */}
            <meshBasicMaterial ref={matched} map={matchedPicture} transparent opacity={0} depthTest={false} toneMapped={false} />
          </mesh>
        </Billboard>
      </group>

      <group ref={payment} visible={false}>
        {/* The customer's card (8.6 × 5.4 cm) */}
        <group ref={cardRef} position={[2.13, 1.0915, -0.12]}>
          <mesh>
            <boxGeometry args={[0.054, 0.0008, 0.086]} />
            <meshStandardMaterial map={card} roughness={0.3} metalness={0.2} />
          </mesh>
        </group>
        {/* The receipt, standing up out of the printer slot; it grows from its bottom edge */}
        <group ref={receipt} position={[2.0, 1.18, -0.115]}>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[0.056, 0.12, 0.0005]} />
            <meshStandardMaterial {...PAPER} map={receiptPicture} />
          </mesh>
        </group>
        <Billboard position={[2.0, 1.36, -0.2]}>
          <mesh renderOrder={10}>
            <planeGeometry args={[(TAG_HEIGHT * TAG.width) / TAG.height, TAG_HEIGHT]} />
            {/* Always drawn on top, at its own colours (no scene light, no tone mapping) */}
            <meshBasicMaterial ref={approved} map={approvedPicture} transparent opacity={0} depthTest={false} toneMapped={false} />
          </mesh>
        </Billboard>
      </group>
    </>
  );
}
