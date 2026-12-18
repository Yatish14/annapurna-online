// Downloads the models, textures and sky for the 3D story (/story, docs/3d-story-plan.md step R1) into
// assets/3d/source/ (kept out of git: large, and only the finished .glb in public/story/ is needed).
//
//   npm run story:assets
//
// - Poly Haven: CC0 (free for any use, no credit needed), no account.
// - Sketchfab: needs SKETCHFAB_API_TOKEN in .env.local (Sketchfab → Settings → Password & API). Never printed.
// Files already downloaded are skipped, so running it again only fetches what's missing.
// It also writes assets/3d/source/credits.json: every model with its author, licence and page, for the
// credits section on /story.
import { createWriteStream, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { execFileSync } from "node:child_process";

const OUT = join(process.cwd(), "assets", "3d", "source");
const UA = { "User-Agent": "annapurna-story-assets/1.0" };

// ---------------------------------------------------------------- what to fetch

// Poly Haven models: id → texture resolution (1k is plenty for small props; 2k for big, close-up things)
const PH_MODELS = {
  rollershutter_door: "2k", // the shop's rolling shutter
  ceiling_fan: "1k",
  mounted_fluorescent_lights: "1k", // tube lights
  wall_clock: "1k",
  desk_lamp_arm_01: "1k",
  steel_frame_shelves_01: "1k", // the rack on the right wall
  cardboard_box_01: "1k",
  binder_notebook: "1k",
  office_notepads: "1k",
  stationery_supplies: "1k",
  clipboard: "1k",
  vintage_stapler: "1k",
  plastic_monobloc_chair_01: "1k", // the customers' plastic chair
  hanging_picture_frame_01: "1k", // the services frame
  security_camera_01: "1k",
  exterior_aircon_unit: "1k",
  street_lamp_01: "1k",
  modular_electricity_poles: "1k",
  modular_electric_cables: "1k",
  potted_plant_02: "1k",
  island_tree_01: "1k",
};

// Poly Haven textures (2k): colour, surface bumps (OpenGL normal map) and shininess (roughness) for each
const PH_TEXTURES = [
  "beige_wall_001", // inside walls
  "white_plaster_02", // ceiling
  "painted_plaster_wall", // outside of the first floor
  "floor_tiles_06", // shop floor
  "granite_tile", // the doorstep
  "interlocking_concrete_pavers", // pavement
  "asphalt_02", // road
  "wood_table_001", // desk and table tops
  "painted_metal_shutter", // spare shutter surface
];
const TEX_MAPS = { Diffuse: "diff", nor_gl: "nor_gl", Rough: "rough", AO: "ao" };

// The sky that lights the scene: a clear sunrise (early morning at the shop)
const PH_HDRIS = { signal_hill_sunrise: "2k" };

// Sketchfab models (picked 18 Dec from their preview pictures): our name → model id
const SKETCHFAB = {
  kia_carens: "9e7ded9b8dcc48b095eb9721be4cca87", // the 2022 Indian Carens, with interior and opening doors
  photocopier: "6722b414a72b4aa4a275135bd7f3a3cd",
  office_chair: "af2f07d06f6349158c1d24d87f5ceb95", // the blue office chair
  monitor: "d80755755dba4169a9605f591296f53e",
  printer: "efa71da7b59b420a92303296f4e12a97", // HP LaserJet Pro
  laminator: "d9b327794c2a4f6c939ed15d6fedf7f3",
  card_machine: "91c277a25bc34c5bbd080cd1e74161cb", // Android card machine
  fingerprint_scanner: "ba44040319894898814801ed8b6814b3",
  keyboard_mouse: "e6892be833b347afa7a5248e01c829d6",
  laptop: "7d870e900889481395b4a575b9fa8c3e",
  tablet: "ec2b3966d0384f87bfdff55799778bf0",
  // The sample dad until the real one (step 10): a realistic rigged Indian man in a kurta, by ar.jethin
  dad_sample: "a7fcb7ce36984b1b860ac7e476033bb1",
  headphones: "05735b74d3524f00b648231138122a28", // Sony MDR-7506, worn by dad at the desk
  coconut_palm: "26e787f2ff2e4c0fb004c3b0210805a3", // the trees along the road (Coconut Palm, evolveduk)
  // The film's road (docs/3d-story-film.md): autos and two-wheelers, as in the shop's street
  auto_green: "5775d012693741008acff9dad410e92d", // yellow-and-green auto-rickshaw (Autorikshaw - Indian Tuk Tuk)
  auto_black: "c7c87455ad014b3f9fc8c9fb2d164a61", // black-and-yellow auto-rickshaw
  motorbike: "94cbc0051ad6490b94a99ad4e047a9eb", // red commuter motorbike
  scooter: "e1f193f3097344df851db30d07332257", // white scooter
};

// ---------------------------------------------------------------- helpers

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers: { ...UA, ...headers } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url.replace(/\?.*/, "")}`);
  return res.json();
}

// Downloads `url` to `file` unless it's already there with the expected size
async function download(url, file, size) {
  if (existsSync(file) && (!size || statSync(file).size === size)) return false;
  mkdirSync(dirname(file), { recursive: true });
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} downloading ${file}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
  return true;
}

// The resolution asked for if Poly Haven has it, else the smallest it has
function pickRes(byRes, wanted) {
  if (byRes[wanted]) return wanted;
  return Object.keys(byRes).sort((a, b) => parseInt(a) - parseInt(b))[0];
}

const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
const credits = [];
const failed = [];

// ---------------------------------------------------------------- Poly Haven

async function polyHavenCredit(id, kind) {
  const info = await getJson(`https://api.polyhaven.com/info/${id}`);
  credits.push({
    name: info.name,
    author: Object.keys(info.authors || {}).join(", "),
    licence: "CC0",
    source: "Poly Haven",
    url: `https://polyhaven.com/a/${id}`,
    kind,
  });
}

async function polyHavenModel(id, wanted) {
  const files = await getJson(`https://api.polyhaven.com/files/${id}`);
  const res = pickRes(files.gltf, wanted);
  const gltf = files.gltf[res].gltf;
  const dir = join(OUT, "polyhaven", "models", id);
  let fetched = await download(gltf.url, join(dir, `${id}.gltf`), gltf.size);
  for (const [path, f] of Object.entries(gltf.include || {})) {
    fetched = (await download(f.url, join(dir, path), f.size)) || fetched;
  }
  await polyHavenCredit(id, "model");
  console.log(`  ${fetched ? "got " : "have"} model ${id} (${res})`);
}

async function polyHavenTexture(id) {
  const files = await getJson(`https://api.polyhaven.com/files/${id}`);
  const dir = join(OUT, "polyhaven", "textures", id);
  let fetched = false;
  for (const [map, short] of Object.entries(TEX_MAPS)) {
    if (!files[map]) continue; // not every texture has every map (e.g. no AO)
    const f = files[map][pickRes(files[map], "2k")].jpg;
    fetched = (await download(f.url, join(dir, `${id}_${short}.jpg`), f.size)) || fetched;
  }
  await polyHavenCredit(id, "texture");
  console.log(`  ${fetched ? "got " : "have"} texture ${id}`);
}

async function polyHavenHdri(id, wanted) {
  const files = await getJson(`https://api.polyhaven.com/files/${id}`);
  const f = files.hdri[pickRes(files.hdri, wanted)].hdr;
  const fetched = await download(f.url, join(OUT, "polyhaven", "hdri", `${id}.hdr`), f.size);
  await polyHavenCredit(id, "sky");
  console.log(`  ${fetched ? "got " : "have"} sky ${id} (${mb(f.size)})`);
}

// ---------------------------------------------------------------- Sketchfab

// Unpacks a .zip with Windows' own tar (it reads zip files); elsewhere with unzip
function unzip(zip, dir) {
  if (process.platform === "win32") execFileSync("C:\\Windows\\System32\\tar.exe", ["-xf", zip, "-C", dir]);
  else execFileSync("unzip", ["-oq", zip, "-d", dir]);
}

async function sketchfabModel(name, uid, token) {
  const info = await getJson(`https://api.sketchfab.com/v3/models/${uid}`);
  credits.push({
    name: info.name,
    author: info.user?.displayName || info.user?.username,
    licence: info.license?.label,
    source: "Sketchfab",
    url: info.viewerUrl,
    kind: "model",
  });
  const dir = join(OUT, "sketchfab", name);
  if (existsSync(dir) && readdirSync(dir).length > 0) {
    console.log(`  have ${name} (${info.name})`);
    return;
  }
  // The download links are made for this account and expire after a few minutes
  const links = await getJson(`https://api.sketchfab.com/v3/models/${uid}/download`, {
    Authorization: `Token ${token}`,
  });
  mkdirSync(dir, { recursive: true });
  if (links.glb) {
    await download(links.glb.url, join(dir, `${name}.glb`));
    console.log(`  got  ${name} (${info.name}, glb ${mb(links.glb.size)})`);
  } else if (links.gltf) {
    const zip = join(OUT, "sketchfab", `${name}.zip`);
    await download(links.gltf.url, zip);
    unzip(zip, dir);
    console.log(`  got  ${name} (${info.name}, gltf ${mb(links.gltf.size)})`);
  } else {
    throw new Error(`${name}: no glb or gltf download offered`);
  }
}

// ---------------------------------------------------------------- run

async function step(label, fn) {
  try {
    await fn();
  } catch (err) {
    failed.push(label);
    console.log(`  FAILED ${label}: ${err.message}`);
  }
}

mkdirSync(OUT, { recursive: true });

console.log("Poly Haven models");
for (const [id, res] of Object.entries(PH_MODELS)) await step(id, () => polyHavenModel(id, res));
console.log("Poly Haven textures");
for (const id of PH_TEXTURES) await step(id, () => polyHavenTexture(id));
console.log("Poly Haven sky");
for (const [id, res] of Object.entries(PH_HDRIS)) await step(id, () => polyHavenHdri(id, res));

const token = process.env.SKETCHFAB_API_TOKEN;
if (!token) {
  console.log("Sketchfab: skipped (add SKETCHFAB_API_TOKEN to .env.local)");
} else {
  console.log("Sketchfab models");
  for (const [name, uid] of Object.entries(SKETCHFAB)) await step(name, () => sketchfabModel(name, uid, token));
}

writeFileSync(join(OUT, "credits.json"), JSON.stringify(credits, null, 2) + "\n");
// The page shows the same list (app/story/Credits.tsx)
const pageCredits = join(process.cwd(), "public", "story", "credits.json");
mkdirSync(dirname(pageCredits), { recursive: true });
writeFileSync(pageCredits, JSON.stringify(credits, null, 2) + "\n");
console.log(`\nCredits: ${credits.length} entries in assets/3d/source/credits.json and public/story/credits.json`);
if (failed.length) {
  console.log(`Failed: ${failed.join(", ")} (run again to retry)`);
  process.exitCode = 1;
}
