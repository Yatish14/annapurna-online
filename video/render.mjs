// Renders the promo in both shapes into the website's public folder, with a poster picture for each
// (the frame the page shows before the video plays). Run: npm run render   (from this folder)
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const OUT = "../public/story/promo";
const POSTER_FRAME = 150; // the name, fully on screen
mkdirSync(OUT, { recursive: true });

function remotion(...args) {
  const r = spawnSync("npx", ["remotion", ...args], { stdio: "inherit", shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

for (const [id, name] of [["PromoWide", "promo-wide"], ["PromoTall", "promo-tall"]]) {
  remotion("render", "src/index.ts", id, `${OUT}/${name}.mp4`, "--codec=h264", "--crf=23", "--pixel-format=yuv420p");
  remotion("still", "src/index.ts", id, `${OUT}/${name}.jpg`, `--frame=${POSTER_FRAME}`, "--image-format=jpeg", "--jpeg-quality=82");
}
