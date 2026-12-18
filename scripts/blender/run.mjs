// Runs a Blender script from scripts/blender/ without opening Blender's window:
//
//   node scripts/blender/run.mjs build_shop.py [--no-preview]
//
// Blender is found from BLENDER_PATH (in .env.local) or the usual install folders on Windows, macOS and Linux.
// --factory-startup ignores the user's own Blender settings and add-ons, so every run starts the same way.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function findBlender() {
  if (process.env.BLENDER_PATH) return process.env.BLENDER_PATH;
  const winRoot = "C:\\Program Files\\Blender Foundation";
  if (existsSync(winRoot)) {
    // The newest installed version first (e.g. "Blender 5.3")
    const versions = readdirSync(winRoot).filter((d) => d.startsWith("Blender")).sort().reverse();
    for (const v of versions) {
      const exe = join(winRoot, v, "blender.exe");
      if (existsSync(exe)) return exe;
    }
  }
  for (const p of ["/Applications/Blender.app/Contents/MacOS/Blender", "/usr/bin/blender", "/snap/bin/blender"]) {
    if (existsSync(p)) return p;
  }
  return null;
}

const [script, ...rest] = process.argv.slice(2);
if (!script) {
  console.error("Usage: node scripts/blender/run.mjs <script.py> [options]");
  process.exit(1);
}
const blender = findBlender();
if (!blender) {
  console.error("Blender not found. Install it, or put BLENDER_PATH=<path to blender> in .env.local.");
  process.exit(1);
}
const root = process.cwd();
const result = spawnSync(
  blender,
  ["-b", "--factory-startup", "-P", join(root, "scripts", "blender", script), "--", root, ...rest],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
