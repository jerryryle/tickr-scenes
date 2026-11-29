// Writes a build's scene.json: the scene's own, with every asset a build step packed added to its
// list (long-day's world asset in build/world/, tools/pack.ts), since the toolkit finds each asset
// by its scene.json entry. A packed asset is a file directly in the packed folder; the TypeScript
// files and folders a build step writes beside them (long-day's world-packed.ts and maps/) are not
// assets.
//
//   node scripts/scenejson.ts <scene dir> <out dir> [<packed dir>]
import * as fs from "node:fs";
import * as path from "node:path";

const [dir, out, packed] = process.argv.slice(2);
if (!dir || !out) { console.error("usage: node scripts/scenejson.ts <scene dir> <out dir> [<packed dir>]"); process.exit(2); }
const scene = JSON.parse(fs.readFileSync(path.join(dir, "scene.json"), "utf8"));
if (packed && fs.existsSync(packed)) for (const e of fs.readdirSync(packed, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
  const f = e.name;
  if (!e.isFile() || f.includes(".tmp") || f.endsWith(".ts")) continue;
  if (scene.assets.some((a: { name: string }) => a.name === f)) { console.error(`${packed}/${f}: the scene has an asset of that name already`); process.exit(1); }
  scene.assets.push({ name: f, content_type: "application/octet-stream", size: fs.statSync(path.join(packed, f)).size, type: "binary", configurable: false });
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "scene.json"), JSON.stringify(scene, null, 2) + "\n");
