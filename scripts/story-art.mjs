// Draws the pictures the film's shop needs, as web pages in Chromium, and saves them as PNGs in
// assets/3d/build/art/ (docs/3d-story-film.md, step F1):
//
//   npm run story:art
//
// Blender can't join Telugu letters (its text tool has no shaping), so anything with Telugu on it is drawn here
// and goes onto the 3D shop as a picture:
//   banner.png     the shop's flex banner on the verandah's end wall (1.2 m × 2.0 m): the name, then the services
//   poster_*.png   the posters taped inside the front window
//   screen.png     dad's monitor: the Annapurna Online dashboard (sample orders, no real customers)
//   meeseva.png, notice.png, paper_*.png, screen_form.png   the back of the room (chapter 03): the green Mee Seva
//                  board, the services notice, sheets taped on the wall, the staff monitors' application form
//   lodge_sign.png, rail_*.png, shop_*.png   the outside, Annapurna Lodge: its Telugu sign on the middle tower,
//                  our banners on the verandah's railing, the ground-floor shops' boards (as in Street View)
//
// Telugu comes from Windows' own Nirmala UI font (Chromium finds it); on another computer any installed Telugu
// font is used. Nothing is downloaded.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const OUT = join(process.cwd(), "assets", "3d", "build", "art");
mkdirSync(OUT, { recursive: true });

const TELUGU = `"Nirmala UI", "Noto Sans Telugu", Gautami, sans-serif`;
const BOLD = `Bahnschrift, "Arial Narrow", "Arial Black", sans-serif`;

// ---------------------------------------------------------------- the flex banner

// The real banner's look: a blue header with the name, then two columns of coloured strips, one service each
// (a Telugu or English name, as on the real one). The name is the one the shop goes by: Annapurna Graphics & Internet.
const SERVICES = [
  ["మనీ ట్రాన్స్‌ఫర్", "#1f6fb8"],
  ["ఆధార్ ద్వారా విత్‌డ్రా", "#c2302b"],
  ["ATM", "#14853f"],
  ["CREDIT CARD", "#e07b12"],
  ["ఫోటోస్టాట్", "#6a3fa0"],
  ["DIGITAL SEVA", "#0e8a8a"],
  ["APSRTC టికెట్లు", "#b8282f"],
  ["PASSPORT", "#1b4f9c"],
  ["VISA SERVICE", "#3d7d2a"],
  ["COLOUR XEROX", "#d4381f"],
  ["జాబ్ అప్లికేషన్స్", "#8c3b8f"],
  ["డ్రైవింగ్ లైసెన్స్", "#1f6fb8"],
  ["TTD టికెట్లు", "#c47a0a"],
  ["E-STAMP", "#2a6f4f"],
  ["కరెంట్ బిల్లు", "#b03060"],
  ["PAN CARD", "#24508f"],
  ["మీ సేవ", "#d0601a"],
  ["LIC", "#0f5f9e"],
  ["AP ONLINE", "#7a2f9a"],
  ["లామినేషన్ · స్కానింగ్", "#3a7d44"],
];

const banner = `
<div class="flex">
  <header>
    <h1>ANNAPURNA</h1>
    <h2>GRAPHICS &amp; INTERNET</h2>
    <p class="te">అన్నపూర్ణ గ్రాఫిక్స్ &amp; ఇంటర్నెట్</p>
  </header>
  <main>
    ${SERVICES.map(([name, colour], i) => `
      <div class="strip" style="--c:${colour}">
        <span class="${/[\u0C00-\u0C7F]/.test(name) ? "te" : "en"}">${name}</span>
        <i class="dot" style="--n:${i}"></i>
      </div>`).join("")}
  </main>
  <footer>
    <span>LASER PRINTING</span><span>·</span><span>ONLINE SERVICES</span><span>·</span><span>BANKING</span>
  </footer>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 2000px; background: #f4f1ea; }
  .flex { width: 1200px; height: 2000px; padding: 34px; display: flex; flex-direction: column; gap: 22px;
    background: linear-gradient(#fbfaf6, #ece8df); }
  header { position: relative; text-align: center; padding: 40px 30px 34px; border-radius: 10px; color: #fff;
    background: linear-gradient(160deg, #1d5fc4, #0d3a8a 60%, #0a2c6b); box-shadow: inset 0 0 0 6px #f7c948; }
  h1 { font: 800 168px/1 ${BOLD}; letter-spacing: 6px; color: #ffe15a; text-shadow: 0 6px 0 #a3201b; }
  h2 { font: 700 76px/1.1 ${BOLD}; letter-spacing: 3px; margin-top: 14px; }
  header .te { font: 700 62px/1.4 ${TELUGU}; margin-top: 10px; color: #fff4c9; }
  main { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .strip { position: relative; display: flex; align-items: center; padding: 0 30px; border-radius: 8px; overflow: hidden;
    background: linear-gradient(90deg, var(--c), color-mix(in srgb, var(--c) 70%, #fff)); color: #fff;
    box-shadow: inset 0 -6px 0 rgba(0,0,0,.18); }
  .strip .en { font: 700 58px/1 ${BOLD}; letter-spacing: 1px; }
  .strip .te { font: 700 50px/1.3 ${TELUGU}; }
  .dot { position: absolute; right: -40px; top: -40px; width: 150px; height: 150px; border-radius: 50%;
    background: rgba(255,255,255,.16); }
  footer { display: flex; justify-content: center; gap: 20px; padding: 18px; border-radius: 8px; background: #0d3a8a;
    color: #ffe15a; font: 700 40px/1 ${BOLD}; letter-spacing: 2px; white-space: nowrap; }
</style>`;

// ---------------------------------------------------------------- window posters

const POSTERS = [
  { name: "xerox", en: "COLOUR XEROX", te: "కలర్ జిరాక్స్ & లామినేషన్", bg: "#d4381f", fg: "#fff", accent: "#ffd23f" },
  { name: "pan", en: "PAN CARD", te: "పాన్ కార్డ్ · ఆధార్ సేవలు", bg: "#1b4f9c", fg: "#fff", accent: "#7fd1ff" },
  { name: "money", en: "MONEY TRANSFER", te: "మనీ ట్రాన్స్‌ఫర్", bg: "#14853f", fg: "#fff", accent: "#e9ff70" },
  { name: "online", en: "ONLINE APPLICATIONS", te: "ఆన్‌లైన్ దరఖాస్తులు", bg: "#fbf3da", fg: "#7a1f1f", accent: "#e07b12" },
];

const poster = (p) => `
<div class="p">
  <div class="band"></div>
  <h1>${p.en}</h1>
  <p>${p.te}</p>
  <div class="foot">Annapurna Graphics &amp; Internet</div>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 600px; height: 850px; }
  .p { width: 600px; height: 850px; padding: 50px 44px; display: flex; flex-direction: column; justify-content: center;
    gap: 34px; background: ${p.bg}; color: ${p.fg}; position: relative; overflow: hidden; }
  .band { position: absolute; left: -60px; right: -60px; top: 70px; height: 70px; background: ${p.accent};
    transform: rotate(-6deg); opacity: .9; }
  h1 { font: 800 96px/1 ${BOLD}; letter-spacing: 1px; position: relative; }
  p { font: 700 52px/1.35 ${TELUGU}; position: relative; }
  .foot { position: absolute; bottom: 40px; left: 44px; right: 44px; font: 600 30px/1 ${BOLD}; padding-top: 18px;
    border-top: 4px solid ${p.accent}; opacity: .92; }
</style>`;

// ---------------------------------------------------------------- dad's monitor

// The website's own dashboard (app/admin.css colours): the navy sidebar and the Printout orders list.
// The orders are made up, so no real customer appears in the film.
const ORDERS = [
  ["#1042", "Aadhaar update form", "2 pages · B/W", "Printed", "ok"],
  ["#1041", "Passport application", "6 pages · Colour", "Printing", "warn"],
  ["#1040", "Bus ticket (APSRTC)", "1 page · B/W", "Printed", "ok"],
  ["#1039", "Job application", "4 pages · B/W", "New", "new"],
  ["#1038", "PAN card form", "2 pages · Colour", "Printed", "ok"],
  ["#1037", "Electricity bill", "1 page · B/W", "Printed", "ok"],
  ["#1036", "Photo prints", "8 photos · Colour", "New", "new"],
  ["#1035", "TTD darshan ticket", "1 page · Colour", "Printed", "ok"],
];

const screen = `
<div class="app">
  <aside>
    <div class="brand"><b>A</b><span>Annapurna<br><small>Online Services</small></span></div>
    <nav>
      <h6>PRINTOUT</h6>
      <a class="on">▤ Orders <em>3</em></a><a>▦ QR poster</a><a>◷ Activity</a>
      <h6>EXPENSE TRACKER</h6>
      <a>◫ Overview</a><a>▧ Bookings</a><a>◩ Vehicles &amp; drivers</a><a>◪ Reports</a>
      <h6>ASSIST</h6>
      <a>✦ Annapurna Assist</a>
    </nav>
  </aside>
  <section>
    <div class="eyebrow">PRINTOUT</div>
    <h1>Orders</h1>
    <div class="cards">
      <div class="card"><small>Today</small><b>42</b><span>orders</span></div>
      <div class="card"><small>Waiting</small><b>3</b><span>to print</span></div>
      <div class="card"><small>Pages</small><b>318</b><span>printed today</span></div>
      <div class="card gold"><small>Collected</small><b>₹ 1,860</b><span>today</span></div>
    </div>
    <table>
      <tr><th>Order</th><th>Document</th><th>Pages</th><th>Status</th><th></th></tr>
      ${ORDERS.map(([id, doc, pages, status, kind]) => `
        <tr><td>${id}</td><td>${doc}</td><td>${pages}</td><td><i class="${kind}">${status}</i></td><td>Print ›</td></tr>`).join("")}
    </table>
  </section>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1920px; height: 1080px; font-family: "Segoe UI", Inter, sans-serif; color: #101a33; }
  .app { display: flex; width: 1920px; height: 1080px; background: #f5f2ea; }
  aside { width: 360px; background: linear-gradient(#0a1838, #050d22); color: #e9ecf5; padding: 44px 30px; }
  .brand { display: flex; gap: 18px; align-items: center; margin-bottom: 56px; }
  .brand b { width: 70px; height: 70px; border-radius: 18px; display: grid; place-items: center; font: 700 42px Georgia, serif;
    background: linear-gradient(135deg, #f1d99a, #c9a24a); color: #0a1838; }
  .brand span { font: 600 34px/1.1 Georgia, serif; }
  .brand small { font: 400 22px "Segoe UI"; opacity: .7; }
  nav h6 { font: 700 17px "Segoe UI"; letter-spacing: 3px; color: #c9a24a; margin: 34px 0 12px; }
  nav a { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 12px; font-size: 25px; opacity: .85; }
  nav a.on { background: rgba(241,217,154,.14); color: #f6e7bf; opacity: 1; }
  nav em { margin-left: auto; font-style: normal; background: #c9a24a; color: #0a1838; border-radius: 20px; padding: 2px 12px; font-size: 20px; }
  section { flex: 1; padding: 60px 70px; }
  .eyebrow { font: 700 20px "Segoe UI"; letter-spacing: 4px; color: #a8822f; }
  h1 { font: 600 66px Georgia, serif; margin: 8px 0 36px; }
  .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 26px; margin-bottom: 40px; }
  .card { background: #fff; border-radius: 22px; padding: 28px 30px; box-shadow: 0 12px 32px -18px rgba(10,24,56,.35); }
  .card small { display: block; font-size: 22px; color: #566079; }
  .card b { display: block; font: 600 56px Georgia, serif; margin: 6px 0 2px; }
  .card span { font-size: 21px; color: #566079; }
  .card.gold { background: linear-gradient(135deg, #102552, #0a1838); color: #f6e7bf; }
  .card.gold small, .card.gold span { color: #c9a24a; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 22px; overflow: hidden;
    box-shadow: 0 12px 32px -18px rgba(10,24,56,.35); font-size: 25px; }
  th { text-align: left; font-size: 19px; letter-spacing: 2px; color: #566079; padding: 22px 30px; background: #fbf8f1; }
  td { padding: 19px 30px; border-top: 1px solid rgba(16,26,51,.09); }
  td:last-child { color: #a8822f; font-weight: 600; }
  i { font-style: normal; font-size: 21px; font-weight: 600; padding: 6px 16px; border-radius: 20px; }
  i.ok { background: #e5f4ec; color: #0f7a52; } i.warn { background: #fcf1d8; color: #8a5a00; } i.new { background: #e7eefc; color: #1b4f9c; }
</style>`;

// ---------------------------------------------------------------- the back of the room (chapter 03)

// The green Mee Seva board on the orange wall (text only: not the official logo)
const meeseva = `
<div class="b">
  <div class="mark">✓</div>
  <div><p class="te">మీ సేవ</p><h1>MEESEVA</h1><p class="en">Government services centre</p></div>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 800px; height: 560px; }
  .b { width: 800px; height: 560px; display: flex; align-items: center; gap: 44px; padding: 50px 60px; color: #fff;
    background: linear-gradient(150deg, #1f8f4e, #0f6b3a); border: 18px solid #f4f1e8; }
  .mark { flex: none; width: 190px; height: 190px; border-radius: 50%; display: grid; place-items: center;
    background: #fff; color: #1f8f4e; font: 700 130px/1 ${BOLD}; box-shadow: inset 0 0 0 12px #f2c81b; }
  .te { font: 700 96px/1.25 ${TELUGU}; }
  h1 { font: 800 74px/1 ${BOLD}; letter-spacing: 6px; margin-top: 6px; }
  .en { font: 600 30px/1.4 ${BOLD}; opacity: .9; margin-top: 10px; }
</style>`;

// The navy notice board beside it: what the shop does (no prices: the film shouldn't quote any)
const notice = `
<div class="n">
  <h1>సేవలు <span>SERVICES</span></h1>
  <ul>
    <li>ఆధార్ · AADHAAR</li><li>పాన్ కార్డ్ · PAN CARD</li><li>సర్టిఫికెట్లు · CERTIFICATES</li>
    <li>బిల్లు చెల్లింపులు · BILL PAYMENTS</li><li>మనీ ట్రాన్స్‌ఫర్ · MONEY TRANSFER</li><li>టికెట్లు · TICKETS</li>
  </ul>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 560px; height: 420px; }
  .n { width: 560px; height: 420px; padding: 34px 40px; background: #16306e; color: #fff; border: 12px solid #e9e4d6; }
  h1 { font: 700 46px/1.2 ${TELUGU}; color: #f6d65a; border-bottom: 3px solid #f6d65a; padding-bottom: 10px; }
  h1 span { font: 700 34px ${BOLD}; letter-spacing: 3px; margin-left: 12px; }
  ul { list-style: none; padding: 0; margin-top: 16px; display: grid; gap: 9px; }
  li { font: 600 23px/1.3 ${TELUGU}; white-space: nowrap; }
  li::before { content: "▸ "; color: #f6d65a; }
</style>`;

// Sheets of paper taped on the lavender wall
const PAPERS = [
  { name: "aadhaar", te: "ముఖ్య గమనిక", lines: ["అన్ని దరఖాస్తులకు", "ఆధార్ కార్డు తప్పనిసరి"], en: "Aadhaar card required for all applications" },
  { name: "upi", te: "UPI చెల్లింపులు", lines: ["ఇక్కడ స్కాన్ చేయండి"], en: "UPI payments accepted", qr: true },
  { name: "xerox", te: "జిరాక్స్ · ప్రింట్ అవుట్", lines: ["లామినేషన్", "స్కానింగ్"], en: "XEROX · PRINTOUT · LAMINATION" },
];
const qr = () => {
  // a made-up square pattern that reads as a QR code from across the room (it encodes nothing)
  let cells = "";
  let seed = 7;
  for (let i = 0; i < 21 * 21; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = i % 21, y = Math.floor(i / 21);
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    const on = finder ? (Math.max(Math.abs((x % 14) - 3), Math.abs((y % 14) - 3)) !== 2 && !(x === 7 || y === 7)) : seed % 2 === 0;
    cells += `<i style="background:${on ? "#111" : "transparent"}"></i>`;
  }
  return `<div class="qr">${cells}</div>`;
};
const paper = (p) => `
<div class="p">
  <h1>${p.te}</h1>
  ${p.lines.map((l) => `<p>${l}</p>`).join("")}
  ${p.qr ? qr() : ""}
  <div class="en">${p.en}</div>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 595px; height: 842px; }
  .p { width: 595px; height: 842px; padding: 60px 50px; background: #fbfaf6; color: #1b1b1b; display: flex;
    flex-direction: column; align-items: center; text-align: center; gap: 18px; }
  h1 { font: 700 60px/1.3 ${TELUGU}; color: #b3261e; border-bottom: 4px solid #b3261e; padding-bottom: 10px; }
  p { font: 600 44px/1.4 ${TELUGU}; }
  .en { margin-top: auto; font: 700 28px/1.3 ${BOLD}; letter-spacing: 1px; color: #333; }
  .qr { width: 320px; height: 320px; display: grid; grid-template-columns: repeat(21, 1fr); margin-top: 10px; }
</style>`;

// The staff monitors: an online application form (made-up details)
const form = `
<div class="f">
  <header>Online Application</header>
  <main>
    <h1>Application details</h1>
    <div class="grid">
      <label>Applicant name<span>K. Lakshmi</span></label>
      <label>Aadhaar number<span>XXXX XXXX 4821</span></label>
      <label>Mobile<span>98XXX XXX10</span></label>
      <label>District<span>Select ▾</span></label>
      <label class="wide">Address<span>Door no. 2-14, Main Road</span></label>
    </div>
    <div class="actions"><b>Submit</b><i>Save draft</i></div>
  </main>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1920px; height: 1080px; font-family: "Segoe UI", sans-serif; }
  .f { width: 1920px; height: 1080px; background: #eef2f7; }
  header { height: 110px; background: #1d4f91; color: #fff; font: 600 44px/110px "Segoe UI"; padding-left: 60px; }
  main { margin: 50px 120px; background: #fff; border-radius: 16px; padding: 50px 60px; box-shadow: 0 10px 30px rgba(0,0,0,.08); }
  h1 { font: 600 44px "Segoe UI"; color: #1d2b44; margin-bottom: 36px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px 50px; }
  label { font-size: 26px; color: #5b6475; display: grid; gap: 12px; }
  label span { font-size: 30px; color: #1d2b44; border: 2px solid #cfd6e2; border-radius: 10px; padding: 16px 20px; }
  .wide { grid-column: span 2; }
  .actions { margin-top: 40px; display: flex; gap: 24px; font: 600 30px "Segoe UI"; font-style: normal; }
  .actions b { background: #1d4f91; color: #fff; padding: 18px 48px; border-radius: 10px; }
  .actions i { font-style: normal; color: #1d4f91; padding: 18px 30px; border: 2px solid #1d4f91; border-radius: 10px; }
</style>`;

// ---------------------------------------------------------------- the street (the road chapter and the finale)

// The building is Annapurna Lodge (from a Street View picture, 18 Dec). Its sign on the middle tower: grey raised
// Telugu letters on the pink front, "A/C" beside them
const lodgeSign = `
<div class="s"><p class="te">అన్నపూర్ణ</p><p class="te two">లాడ్జి <span>A/C</span></p></div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1600px; height: 506px; }
  .s { width: 1600px; height: 506px; display: grid; place-content: center; text-align: center; gap: 0;
    background: #d9b4b5; border: 10px solid #ecd8d3; }
  .te { font: 700 196px/1.12 ${TELUGU}; color: #5f6266;
    text-shadow: 3px 3px 0 #f2f2f0, 7px 8px 10px rgba(60, 30, 35, .45); }
  .two { font-size: 172px; margin-top: 4px; }
  .two span { font: 800 70px/1 ${BOLD}; vertical-align: middle; letter-spacing: 3px; }
</style>`;

// Our shop's flex banner, tied to the verandah's railing over the shop (as the real banners are)
const railName = `
<div class="b">
  <div class="name"><h1>ANNAPURNA</h1><h2>GRAPHICS &amp; INTERNET</h2></div>
  <div class="mid"><p class="te">అన్నపూర్ణ గ్రాఫిక్స్ &amp; ఇంటర్నెట్</p>
    <p class="list">XEROX · PRINTOUTS · MEE SEVA · ONLINE SERVICES · BANKING</p></div>
</div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1600px; height: 410px; }
  .b { width: 1600px; height: 410px; display: flex; align-items: center; gap: 44px; padding: 0 50px; color: #fff;
    background: linear-gradient(170deg, #1d5fc4, #0d3a8a 65%, #0a2c6b); border: 12px solid #f7c948; }
  h1 { font: 800 118px/1 ${BOLD}; letter-spacing: 5px; color: #ffe15a; text-shadow: 0 5px 0 #a3201b; }
  h2 { font: 700 48px/1.1 ${BOLD}; letter-spacing: 3px; margin-top: 8px; }
  .mid { flex: 1; }
  .te { font: 700 62px/1.35 ${TELUGU}; color: #fff4c9; }
  .list { font: 700 27px/1.3 ${BOLD}; letter-spacing: 2px; margin-top: 10px; color: #cfe0ff; }
</style>`;

// The services banner beside it (the real railing has ATM and money-transfer banners)
const railServices = `
<div class="b"><h1>ATM · MONEY TRANSFER</h1><p class="te">ఆధార్ · పాన్ కార్డ్ · కరెంట్ బిల్లు · రీఛార్జ్</p>
  <p class="en">AADHAAR · PAN CARD · BILL PAYMENTS · RECHARGE</p></div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1300px; height: 400px; }
  .b { width: 1300px; height: 400px; display: grid; place-content: center; text-align: center; gap: 6px;
    background: #c62f2f; color: #fff; border: 12px solid #ffe15a; }
  h1 { font: 800 96px/1 ${BOLD}; letter-spacing: 3px; color: #ffe15a; white-space: nowrap; }
  .te { font: 700 54px/1.35 ${TELUGU}; }
  .en { font: 700 34px/1.2 ${BOLD}; letter-spacing: 2px; }
</style>`;

// The ground-floor boards, left to right as in the picture. The ATM board names no bank and has no logo.
const SHOPS = [
  { name: "fancy", en: "FANCY & READYMADES", te: "ఫ్యాన్సీ & రెడీమేడ్స్", bg: "#1e6f8c", fg: "#fff" },
  { name: "mobileworld", en: "MOBILE WORLD", te: "మొబైల్ వరల్డ్", bg: "#0f2f55", fg: "#fff" },
  { name: "atm", en: "ATM", te: "ఏటీఎం · 24 గంటలు", bg: "#2b2f86", fg: "#fff" },
  { name: "shoes", en: "NEW PRAGATHI SHOE MART", te: "న్యూ ప్రగతి షూ మార్ట్", bg: "#c4161c", fg: "#fff" },
];
const shopBoard = (p) => `
<div class="b"><p class="te">${p.te}</p><h1>${p.en}</h1></div>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1500px; height: 300px; }
  .b { width: 1500px; height: 300px; display: grid; place-content: center; text-align: center; background: ${p.bg};
    color: ${p.fg}; border: 10px solid rgba(255,255,255,.7); }
  .te { font: 700 70px/1.3 ${TELUGU}; }
  h1 { font: 800 92px/1 ${BOLD}; letter-spacing: 3px; white-space: nowrap; }
</style>`;

// ---------------------------------------------------------------- draw them

const PAGES = [
  { file: "banner.png", width: 1200, height: 2000, html: banner },
  ...POSTERS.map((p) => ({ file: `poster_${p.name}.png`, width: 600, height: 850, html: poster(p) })),
  { file: "screen.png", width: 1920, height: 1080, html: screen },
  { file: "meeseva.png", width: 800, height: 560, html: meeseva },
  { file: "notice.png", width: 560, height: 420, html: notice },
  ...PAPERS.map((p) => ({ file: `paper_${p.name}.png`, width: 595, height: 842, html: paper(p) })),
  { file: "screen_form.png", width: 1920, height: 1080, html: form },
  { file: "lodge_sign.png", width: 1600, height: 506, html: lodgeSign },
  { file: "rail_name.png", width: 1600, height: 410, html: railName },
  { file: "rail_services.png", width: 1300, height: 400, html: railServices },
  ...SHOPS.map((p) => ({ file: `shop_${p.name}.png`, width: 1500, height: 300, html: shopBoard(p) })),
];

const browser = await chromium.launch();
try {
  for (const p of PAGES) {
    const page = await browser.newPage({ viewport: { width: p.width, height: p.height } });
    await page.setContent(`<!doctype html><meta charset="utf-8">${p.html}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(OUT, p.file) });
    await page.close();
    console.log(`ART ${p.file} (${p.width}×${p.height})`);
  }
} finally {
  await browser.close();
}
