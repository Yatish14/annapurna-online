// Renders one still from the middle of each scene, in both shapes, into out/ to check the layout without
// rendering the whole video. Run: node preview.mjs [frames...]
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const FRAMES = process.argv.slice(2).map(Number).filter(Boolean).length ? process.argv.slice(2).map(Number) : [150, 330, 720, 900, 1150, 1350, 1560, 1790]; // one per scene
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("../public/story/film") });
for (const id of ["PromoWide", "PromoTall"]) {
  const composition = await selectComposition({ serveUrl, id });
  for (const frame of FRAMES) {
    await renderStill({ serveUrl, composition, frame, output: `out/${id}_${frame}.jpg`, imageFormat: "jpeg" });
    console.log("still", id, frame);
  }
}
