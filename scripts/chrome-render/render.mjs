// A stand-in for `tickr-scene render` that draws a built scene in headless Chromium (README.md).
//   node render.mjs render <dir> --steps "timeout none; render <N> png <S> to frames/" --out <name> [--clock <ISO time>] [--tz <zone>]
// It writes the frames at 0, S, 2S ... before N seconds to <dir>/dist/<name>/frames/t-<seconds>.png.
import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; };
const plan = /render ([\d.]+) png ([\d.]+) to frames\//.exec(opt("--steps") ?? "");
if (args[0] !== "render" || !args[1] || !plan) { console.error('chrome-render: only `render <dir> --steps "render <N> png <S> to frames/" --out <name>` is supported'); process.exit(2); }
const { chromium } = createRequire(import.meta.url)("playwright");
const dir = path.resolve(args[1]), total = Number(plan[1]), every = Number(plan[2]);
const RATE = Number(process.env.CHROME_FPS ?? 30);    // frames drawn for each second of scene time
const SLOW = Number(process.env.CHROME_SLOW ?? 12);   // how many times slower the scene's own stopwatch runs, so its per-frame time budgets fit a software GPU
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

// tickr's pinned imports ("three@0.187.0") are the repo's dev dependency of the same name.
const pinned = { name: "pinned", setup(b) { b.onResolve({ filter: /@\d/ }, (p) => b.resolve(p.path.replace(/@\d[\d.]*/, ""), { resolveDir: root, kind: "import-statement" })); } };
const built = await esbuild.build({ entryPoints: [path.join(dir, "scene.ts")], bundle: true, format: "iife", globalName: "tickrScene", write: false, logLevel: "error", plugins: [pinned] });
const env = {}; for (const e of JSON.parse(fs.readFileSync(path.join(dir, "scene.json"), "utf8")).env_schema ?? []) env[e.name] = e.default;
const assets = fs.existsSync(path.join(dir, "assets")) ? fs.readdirSync(path.join(dir, "assets")) : [];
const dist = path.join(dir, "dist", opt("--out") ?? "render"), out = path.join(dist, "frames");
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ timezoneId: opt("--tz") })).newPage();
let failed = false;
page.on("pageerror", (e) => { console.log(`error: ${e.stack ?? e}`); failed = true; });
page.on("console", (m) => { if (!m.text().includes("GL Driver Message")) console.log(m.text()); });
await page.route("http://scene.local/**", (r) => {
  const at = decodeURIComponent(new URL(r.request().url()).pathname);
  return at === "/" ? r.fulfill({ contentType: "text/html", body: "<canvas></canvas>" }) : r.fulfill({ body: fs.readFileSync(path.join(dir, "assets", path.basename(at))) });
});
await page.goto("http://scene.local/");
// The page's stopwatch, random numbers and, with --clock, its date: the date runs on scene time.
await page.evaluate(({ clock, SLOW }) => {
  const now = performance.now.bind(performance); performance.now = () => now() / SLOW;
  let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  window.sceneTime = 0;
  if (clock) { const D = Date, t0 = D.parse(clock); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(t0 + window.sceneTime * 1000); } static now() { return t0 + window.sceneTime * 1000; } }; }
}, { clock: opt("--clock"), SLOW });
await page.addScriptTag({ content: built.outputFiles[0].text });
await page.evaluate(async ({ env, assets, RATE }) => {
  const held = {}, none = () => Promise.reject(new Error("chrome-render has no storage, cache or audience"));
  for (const n of assets) { const bytes = new Uint8Array(await (await fetch(`/assets/${n}`)).arrayBuffer()); held[n] = { type: "binary", bytes, get text() { return new TextDecoder().decode(bytes); }, loadImage: () => createImageBitmap(new Blob([bytes])), loadAnimation: none }; }
  const canvas = document.querySelector("canvas"), glCanvas = document.createElement("canvas"), space = { shared: { transaction: none }, board: { transaction: none }, limits: {} }; let gl;
  canvas.width = glCanvas.width = 384; canvas.height = glCanvas.height = 128;
  const sys = { width: 384, height: 128, log: (...a) => console.log(...a), done() {}, signal: new AbortController().signal, isPreview: false, storage: space, cache: space, openAudience: none,
    gl: (a) => gl ??= glCanvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true, ...a }) };
  const ctx = canvas.getContext("2d"), scene = tickrScene.default({ sys, env, assets: held, secrets: {} }); let last = 0;
  await scene.setup?.();
  // Draws frames from..to, giving the page's timers a turn after each, and returns the last as a PNG.
  window.play = async (from, to) => { for (let i = from; i <= to; i++) { const t = i / RATE; window.sceneTime = t; scene.render(ctx, { t, dt: t - last, frameIndex: i }); last = t; await new Promise((r) => setTimeout(r)); } return canvas.toDataURL("image/png"); };
}, { env, assets, RATE });
const t0 = Date.now(); let next = 0;
for (let k = 0; k < Math.round(total / every) && !failed; k++) {
  const at = Math.round(k * every * RATE), png = await page.evaluate(([a, b]) => window.play(a, b), [next, at]); next = at + 1;
  fs.writeFileSync(path.join(out, `t-${(k * every).toFixed(3)}.png`), Buffer.from(png.split(",")[1], "base64"));
}
// The last frames, up to the end: a scene may log a moment only once it is over, as make glance's does.
if (!failed) await page.evaluate(([a, b]) => window.play(a, b), [next, Math.round(total * RATE)]);
console.log(`step: render ${total} s in ${((Date.now() - t0) / 1000).toFixed(1)} s (headless Chromium, software GPU)`);
await browser.close();
process.exit(failed ? 1 : 0);
