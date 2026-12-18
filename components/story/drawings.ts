// The pictures the page paints into the shop with the browser's own text drawing, which joins Telugu letters
// correctly (e.g. న్న and ర్ణ); Blender can't. Each comes with its canvas size (the same shape as the face it covers
// in Blender) and the fonts it uses, with the text written in each, so the browser fetches the parts of the fonts
// those letters need before drawing again (see useCanvasTexture).
import { fitText } from "./useCanvasTexture";

type Fonts = [font: string, text: string][];

/* ------------------------------------------------------------------ the signboard over the shutter */

const EN = "Annapurna Graphics & Internet";
const TE = "అన్నపూర్ణ గ్రాఫిక్స్ & ఇంటర్నెట్";
const SERVICES_LINE = "XEROX  ·  PRINTING  ·  LAMINATION  ·  ONLINE SERVICES  ·  TOURS & TRAVELS";

export const SIGN = { width: 2048, height: 384 };
export const SIGN_FONTS: Fonts = [
  ["600 140px Fraunces", EN],
  ['700 92px "Noto Serif Telugu"', TE],
  ["600 34px Manrope", SERVICES_LINE],
];

export function drawSign(ctx: CanvasRenderingContext2D) {
  const { width: W, height: H } = SIGN;
  // Navy panel, darker towards the bottom
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#183470");
  bg.addColorStop(1, "#0a1838");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Gold frame: a thick outer line and a thin inner one
  ctx.strokeStyle = "#c9a24a";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 30, W - 60, H - 60);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // The name in English, in gold that is lighter at the top (like the website's headings)
  const gold = ctx.createLinearGradient(0, 50, 0, 170);
  gold.addColorStop(0, "#f1d99a");
  gold.addColorStop(1, "#c9a24a");
  ctx.fillStyle = gold;
  fitText(ctx, EN, W / 2, 112, W - 180, 140, (px) => `600 ${px}px Fraunces, Georgia, serif`);
  // The name in Telugu, in ivory
  ctx.fillStyle = "#fbf8f1";
  fitText(ctx, TE, W / 2, 236, W - 260, 92, (px) => `700 ${px}px "Noto Serif Telugu", serif`);
  // The services line, small
  ctx.fillStyle = "rgba(241, 217, 154, 0.85)";
  fitText(ctx, SERVICES_LINE, W / 2, 328, W - 260, 34, (px) => `600 ${px}px Manrope, sans-serif`);
}

/* ------------------------------------------------------------------ the framed services list inside */

const SERVICE_LIST = [
  "Xerox & Printing",
  "Lamination",
  "Aadhaar Services",
  "PAN Card",
  "Voter ID",
  "Birth / Death Certificates",
  "Income / Caste Certificates",
  "Electricity Bills",
  "Mobile Recharge",
  "Passport Services",
  "Insurance",
  "AEPS Cash Withdrawal",
  "e-Stamp",
  "Credit Card Services",
  "Flight · Train · Bus Tickets",
  "Car Bookings",
];
const SERVICES_TE = "మా సేవలు";

export const SERVICES = { width: 900, height: 600 };
export const SERVICES_FONTS: Fonts = [
  ["600 56px Fraunces", "Our Services"],
  ['700 34px "Noto Serif Telugu"', SERVICES_TE],
  ["600 26px Manrope", SERVICE_LIST.join(" ") + " Call 99498 10683"],
];

export function drawServices(ctx: CanvasRenderingContext2D) {
  const { width: W, height: H } = SERVICES;
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0a1838";
  fitText(ctx, "Our Services", W / 2, 62, W - 120, 56, (px) => `600 ${px}px Fraunces, Georgia, serif`);
  ctx.fillStyle = "#0f6b4f";
  fitText(ctx, SERVICES_TE, W / 2, 118, W - 120, 34, (px) => `700 ${px}px "Noto Serif Telugu", serif`);
  ctx.fillStyle = "#c9a24a";
  ctx.fillRect(W / 2 - 160, 150, 320, 3);
  // Two columns of eight, each line with a gold dot
  ctx.textAlign = "left";
  SERVICE_LIST.forEach((name, i) => {
    const col = i < 8 ? 0 : 1;
    const x = 70 + col * 420;
    const y = 190 + (i % 8) * 44;
    ctx.fillStyle = "#c9a24a";
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#101a33";
    fitText(ctx, name, x + 20, y, 370, 26, (px) => `600 ${px}px Manrope, sans-serif`);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#0a1838";
  fitText(ctx, "Call 99498 10683", W / 2, 560, W - 120, 28, (px) => `700 ${px}px Manrope, sans-serif`);
}

/* ------------------------------------------------------------------ the monitors' screens */

// A stand-in for the admin dashboard (a later step can put real screenshots here): navy sidebar, four number
// cards and a table of orders with status pills, in the website's colours
export const SCREEN = { width: 512, height: 288 };
export const SCREEN_FONTS: Fonts = [["700 14px Manrope", "Annapurna Print orders"]];

export function drawScreen(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#f4efe3";
  ctx.fillRect(0, 0, 512, 288);
  ctx.fillStyle = "#0a1838";
  ctx.fillRect(0, 0, 100, 288);
  ctx.fillStyle = "#f1d99a";
  ctx.font = "700 14px Manrope, sans-serif";
  ctx.fillText("Annapurna", 14, 28);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i === 0 ? "rgba(226, 189, 103, 0.4)" : "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(10, 48 + i * 30, 80, 18);
  }
  ctx.fillStyle = "#101a33";
  ctx.font = "700 18px Manrope, sans-serif";
  ctx.fillText("Print orders", 116, 30);
  const accents = ["#c9a24a", "#1f9a72", "#183470", "#a8822f"];
  accents.forEach((accent, i) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(116 + i * 98, 46, 88, 52);
    ctx.fillStyle = accent;
    ctx.fillRect(116 + i * 98, 46, 4, 52);
    ctx.fillStyle = "#101a33";
    ctx.fillRect(128 + i * 98, 62, 34, 10);
    ctx.fillStyle = "#c9ced8";
    ctx.fillRect(128 + i * 98, 80, 56, 6);
  });
  for (let r = 0; r < 7; r++) {
    const y = 112 + r * 24;
    ctx.fillStyle = r % 2 ? "#ffffff" : "#fbf8f1";
    ctx.fillRect(116, y, 384, 22);
    ctx.fillStyle = "#b9bfca";
    ctx.fillRect(126, y + 8, 110, 6);
    ctx.fillRect(256, y + 8, 70, 6);
    ctx.fillStyle = r % 3 === 0 ? "#c9a24a" : "#1f9a72";
    ctx.fillRect(440, y + 6, 48, 10);
  }
}
