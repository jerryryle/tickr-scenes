// Packs every city and road for the scene (docs/long-day-cities.md, "How the scene carries the
// cities"). From each city's folder, src_world/city-<style>/<city>/, it takes its city file's head
// (all but its layout: cityfile.ts CityHead), its layout (nodes, streets, blocks and a hill town's
// height field) and its
// contents file's rows; from each road map in src_world/roads/, its head (roadmap.ts RoadHead) and
// the map; and from src_world/art/, the 2D art, each painting recorded as calls on a canvas
// (docs/long-day-cities.md, "The 2D art"). All of it goes as JSON packed by src/pack.ts, one item
// after another, into the world asset: the cities' heads as one item and the roads' heads as
// another, then each layout, contents and map, and the art. The asset is build/world/<WORLD_ASSET>,
// which the Makefile copies in among the scene's assets. It is named after its contents' hash, so a
// new one never replaces one a published version reads, and build/world/world-packed.ts records its
// name and where each item lies in it. The scene reads that asset (worlddata.ts) in place of the city files, contents files and
// road maps, so it holds a city's layout and contents only while it has the city planned, and a
// road's map only while it has a drive along it. Both are build output, not committed.
//
// It packs the building designs too, src_world/designs/, into an asset of their own (tools/rows/designs.ts),
// and the clay models into another (tools/claypack.ts).
//
// The Makefile runs this before every build of the scene, a test or a tool (its prebuild target,
// through the build/world/world-packed.ts rule), and draws the maps into build/world/maps/
// whenever this writes a new world. This does nothing when no input is newer than the newest one
// the last pack recorded, and otherwise reads every input afresh.
//
//   node tools/pack.ts [--stats]
//
// With --stats, it also writes the world's statistics (tools/worldstats.ts) to
// build/world/maps/worldstats.md when that file is missing, or older than the packed world or the tool
// that works them out.
//
// (Plain Node: the city files, contents files, road maps and pack.ts are TypeScript that Node runs
// as it is.)
import * as fs from "node:fs";
import * as path from "node:path";
import * as crypto from "node:crypto";
import { pathToFileURL } from "node:url";
import { packBytes, unpackBytes } from "../src/pack.ts";
import { artRecorder, recordArt } from "./artrec.ts";
import { packDesigns } from "./rows/designs.ts";
import { packClay } from "./claypack.ts";
import { worldStats } from "./worldstats.ts";

const sceneDir = path.resolve(import.meta.dirname, ".."), src = path.join(sceneDir, "src_world");
const assetDir = path.join(sceneDir, "build", "world"), outFile = path.join(assetDir, "world-packed.ts");
// (Each city's folder in its style's, under the city's id: <style>-<slug>.)
const cities = fs.readdirSync(src).filter((d) => d.startsWith("city-")).flatMap((d) => fs.readdirSync(path.join(src, d), { withFileTypes: true })
  .filter((e) => e.isDirectory()).map((e) => ({ id: `${d.slice("city-".length)}-${e.name}`, file: path.join(src, d, e.name, `${e.name}.ts`), contents: path.join(src, d, e.name, `${e.name}-contents.ts`) })))
  .filter((c) => fs.existsSync(c.file)).sort((a, b) => (a.id < b.id ? -1 : 1));
const roads = fs.readdirSync(path.join(src, "roads")).filter((f) => /^road-.*\.ts$/.test(f)).sort().map((f) => ({ id: f.slice("road-".length, -".ts".length), file: path.join(src, "roads", f) }));
// (The 2D art's paintings are inputs, and so is what they import.)
const art = ["attsigns", "logos", "facade", "ads", "scifi-adverts"].map((a) => path.join(src, "art", `${a}.ts`));
const murals = fs.readdirSync(path.join(src, "art")).filter((f) => /^(murals?|panels?|panelkit)[-.]/.test(f)).sort().map((f) => path.join(src, "art", f));   // (what facade.ts paints the murals and the cities' panels from)
const inputs = [...roads.map((r) => r.file), ...cities.flatMap((c) => [c.file, ...(fs.existsSync(c.contents) ? [c.contents] : [])]), ...art, ...murals,
  ...["pack.ts", "rng.ts", "facadetiles.ts"].map((f) => path.join(sceneDir, "src", f)), path.join(sceneDir, "tools", "artrec.ts"), import.meta.filename];
// (Stale, too, when the files packed are not those it packed last, as its first line lists them: a
// city or road renamed or deleted keeps its files' times; or when its asset is gone.)
const listed = `// From ${JSON.stringify(inputs.map((f) => path.relative(sceneDir, f)))}`;
const last = fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8") : "";
const lastAsset = /WORLD_ASSET = "([^"]+)"/.exec(last)?.[1];
// (The world is stale too when any input is newer than the newest one the last pack read, which
// world-packed.ts records on its second line. The newest mtime is taken before the inputs are read,
// so an input saved during the pack is newer than it next time.)
const newest = Math.max(...inputs.map((f) => fs.statSync(f).mtimeMs));
const lastNewest = Number(/^\/\/ Newest input: (\d+(?:\.\d+)?)$/m.exec(last)?.[1] ?? NaN);
const stale = !last.startsWith(`${listed}\n`) || !lastAsset || !fs.existsSync(path.join(assetDir, lastAsset)) || !(newest <= lastNewest);
// (An input's one export. Node keeps a module it has imported, so the statistics read no file again.)
const exported = async (f: string) => Object.values(await import(pathToFileURL(f).href))[0] as Record<string, unknown>;
if (stale) {
  const index: Record<"heads" | "layouts" | "contents" | "roads" | "art", Record<string, [number, number]>> = { heads: {}, layouts: {}, contents: {}, roads: {}, art: {} };
  const heads: Record<string, unknown> = {}, roadHeads: Record<string, unknown> = {}, items: [keyof typeof index, string, string, string][] = [], chunks: Uint8Array[] = [];
  let raw = 0, at = 0;
  // (Packed into the asset, and where it lies there.)
  // (Each item's JSON has every character past ASCII escaped, as packBytes takes only ASCII and a
  // sign's lettering may have one.)
  const put = (kind: keyof typeof index, id: string, f: string, json: string) => {
    json = json.replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
    const p = packBytes(json);
    if (unpackBytes(p) !== json) throw new Error(`${f}: did not unpack as it was packed`);
    index[kind][id] = [at, p.length]; chunks.push(p); at += p.length; raw += json.length;
  };
  for (const c of cities) {
    const { nodes, streets, blocks, field, ...head } = await exported(c.file);
    if (head.id !== c.id) throw new Error(`${c.file}: its id is ${head.id}, not ${c.id}`);
    heads[c.id] = head;
    items.push(["layouts", c.id, c.file, JSON.stringify({ nodes, streets, blocks, ...(field ? { field } : {}) })]);
    if (fs.existsSync(c.contents)) items.push(["contents", c.id, c.contents, JSON.stringify(await exported(c.contents))]);
  }
  for (const r of roads) {
    const M = await exported(r.file) as { id: string; length: number; heading: number[] };
    if (M.id !== r.id) throw new Error(`${r.file}: its id is ${M.id}, not ${r.id}`);
    roadHeads[r.id] = { length: M.length, end: M.heading[M.heading.length - 1] };
    items.push(["roads", r.id, r.file, JSON.stringify(M)]);
  }
  // (The 2D art is recorded as calls on a canvas, src/artplay.ts: the attraction signs, the facade
  // atlas's two canvases and the billboard ads. The logos' outlines go as they are.)
  const { ATTRACTION_SIGNS } = await import(pathToFileURL(art[0]).href);
  items.push(["art", "attsigns", art[0], JSON.stringify(ATTRACTION_SIGNS.map((p: (g: CanvasRenderingContext2D) => void) => recordArt(p)))]);
  const { RYDER, BATON } = await import(pathToFileURL(art[1]).href);
  items.push(["art", "logos", art[1], JSON.stringify({ RYDER, BATON })]);
  const { paintFacadeAtlas } = await import(pathToFileURL(art[2]).href), colour = artRecorder(), mask = artRecorder();
  paintFacadeAtlas(colour.g, mask.g);
  items.push(["art", "facade", art[2], JSON.stringify({ colour: colour.ops, mask: mask.ops })]);
  const { ADS } = await import(pathToFileURL(art[3]).href);
  items.push(["art", "ads", art[3], JSON.stringify(ADS.map((ad: (g: CanvasRenderingContext2D) => void) => recordArt(ad, ["atlasText", "ryderLogo", "batonMark"])))]);
  // (Overpost's adverts, by name, and its street and shop signs, in atlas order.)
  const { SCIFI_ADVERTS, SCIFI_SIGNS } = await import(pathToFileURL(art[4]).href);
  items.push(["art", "scifi", art[4], JSON.stringify({
    adverts: Object.fromEntries(SCIFI_ADVERTS.map((a: { name: string; paint(g: CanvasRenderingContext2D): void }) => [a.name, recordArt((g) => a.paint(g))])),
    signs: SCIFI_SIGNS.map((s: { name: string; paint(g: CanvasRenderingContext2D): void }) => ({ name: s.name, ops: recordArt((g) => s.paint(g)) })),
  })]);
  // (The heads first, which the scene reads as it starts: worlddata.ts worldHeads.)
  put("heads", "cities", "the cities' heads", JSON.stringify(heads));
  put("heads", "roads", "the roads' heads", JSON.stringify(roadHeads));
  for (const it of items) put(...it);
  const bytes = new Uint8Array(at);
  for (let k = 0, o = 0; k < chunks.length; o += chunks[k].length, k++) bytes.set(chunks[k], o);
  const name = `world_${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 12)}`;
  // (The asset alone among the world assets in its folder, written whole and then moved into place:
  // two makes at once, such as check's tests and its scrub cases, may each run this.)
  fs.mkdirSync(assetDir, { recursive: true });
  for (const f of fs.readdirSync(assetDir)) if (f.startsWith("world_") && f !== name && !f.includes(".tmp")) fs.rmSync(path.join(assetDir, f));
  const tmpAsset = path.join(assetDir, `${name}.${process.pid}.tmp`);
  fs.writeFileSync(tmpAsset, bytes);
  fs.renameSync(tmpAsset, path.join(assetDir, name));
  const lines = [
    listed,
    `// Newest input: ${newest}`,
    `// The world asset's name, and where each packed item lies in it (tools/pack.ts from`,
    `// src_world/city-*/*/, src_world/roads/ and src_world/art/). Build output: edit the city files,`,
    `// contents files, road maps and paintings, not this.`,
    `export const WORLD_ASSET = ${JSON.stringify(name)};`,
    `export const WORLD_FILE = ${JSON.stringify(path.relative(sceneDir, path.join(assetDir, name)))};   // (where Node finds it: from the scene's folder)`,
    `export const WORLD_INDEX: Record<"heads" | "layouts" | "contents" | "roads" | "art", Record<string, [number, number]>> = ${JSON.stringify(index)};`, ``,
  ];
  const tmp = `${outFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, lines.join("\n"));
  fs.renameSync(tmp, outFile);
  console.error(`${path.relative(process.cwd(), outFile)} and ${name}: ${cities.length} cities' heads, layouts and contents and ${roads.length} roads' heads and maps, and the 2D art, ${(raw / 1048576).toFixed(1)} MB packed to ${(at / 1048576).toFixed(1)} MB`);
}
if (process.argv.includes("--stats")) {
  const statsFile = path.join(assetDir, "maps", "worldstats.md"), mtime = (f: string) => fs.statSync(f).mtimeMs;
  if (!fs.existsSync(statsFile) || mtime(statsFile) < Math.max(mtime(outFile), mtime(path.join(sceneDir, "tools", "worldstats.ts")))) {
    const files: any[] = [], maps: any[] = [];
    for (const c of cities) files.push({ file: await exported(c.file), contents: fs.existsSync(c.contents) ? await exported(c.contents) : null });
    for (const r of roads) maps.push(await exported(r.file));
    fs.mkdirSync(path.dirname(statsFile), { recursive: true });
    const tmp = `${statsFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, worldStats(files, maps));
    fs.renameSync(tmp, statsFile);
    console.error(`long-day world statistics -> ${path.relative(process.cwd(), statsFile)}`);
  }
}
packDesigns();
packClay();
