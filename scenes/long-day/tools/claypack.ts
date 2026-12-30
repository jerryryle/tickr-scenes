// Packs the clay models into the clay asset, build/world/clay_<hash>, named after its contents as the world asset is,
// and writes clay-packed.ts beside it, which tells the scene the asset's name and where each model lies in it
// (src/clay.ts). The models and the sculpting tool that makes them are in scripts/boardbench/clay/ (models/, tool/)
// until the clay city has a folder of its own. tools/pack.ts runs this before every build, and it does nothing
// while no source is newer than the newest one the last pack read.
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const sceneDir = path.resolve(import.meta.dirname, ".."), root = path.resolve(sceneDir, "../.."), from = path.join(root, "scripts/boardbench/clay");
const assetDir = path.join(sceneDir, "build/world"), outFile = path.join(assetDir, "clay-packed.ts");

export function packClay() {
  const inputs = [...["models", "tool"].flatMap((d) => fs.readdirSync(path.join(from, d)).filter((f) => f.endsWith(".ts")).map((f) => path.join(from, d, f))), import.meta.filename];
  const newest = Math.max(...inputs.map((f) => fs.statSync(f).mtimeMs)), last = fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8") : "", lastAsset = /asset: "([^"]+)"/.exec(last)?.[1];
  if (lastAsset && fs.existsSync(path.join(assetDir, lastAsset)) && newest <= Number(/^\/\/ Newest input: (.+)$/m.exec(last)?.[1])) return;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "claypack-"));
  try {
    const entry = path.join(tmp, "sculpt.mjs");
    execFileSync(path.join(root, "node_modules/.bin/esbuild"), [path.join(from, "models/sculpt.ts"), "--bundle", "--platform=node", "--format=esm", "--log-level=warning", `--outfile=${entry}`], { env: { ...process.env, NODE_PATH: path.join(root, "node_modules") } });
    execFileSync(process.execPath, [entry, tmp], { stdio: ["ignore", "ignore", "inherit"] });
    const bytes = fs.readFileSync(path.join(tmp, "claypack.bin")), { models } = JSON.parse(fs.readFileSync(path.join(tmp, "claypack.json"), "utf8"));
    const name = `clay_${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`;
    fs.mkdirSync(assetDir, { recursive: true });
    for (const f of fs.readdirSync(assetDir)) if (f.startsWith("clay_") && f !== name) fs.rmSync(path.join(assetDir, f));
    fs.writeFileSync(path.join(assetDir, name), bytes);
    const rows = Object.entries<any>(models).map(([n, m]) => `    ${JSON.stringify(n)}: { size: ${JSON.stringify(m.size)}, lods: ${JSON.stringify(m.lods)}${m.front ? `, front: ${JSON.stringify(m.front)}` : ""}${m.parts ? `, parts: ${JSON.stringify(m.parts)}` : ""}${m.body ? `, body: ${JSON.stringify(m.body)}` : ""} },`);
    fs.writeFileSync(outFile, [`// Newest input: ${newest}`, "// The clay asset's name, and each model in it (tools/claypack.ts). Build output: edit the models, not this.",
      `import type { PackedClay } from "../../src/clay.ts";`, `export const PACKED_CLAY: PackedClay = {`, `  asset: ${JSON.stringify(name)}, file: ${JSON.stringify(path.relative(sceneDir, path.join(assetDir, name)))},`, "  models: {", ...rows, "  },", "};", ""].join("\n"));
    console.error(`clay models -> ${path.relative(process.cwd(), path.join(assetDir, name))} (${(bytes.length / 1e6).toFixed(2)} MB)`);
  } finally { fs.rmSync(tmp, { recursive: true }); }
}
