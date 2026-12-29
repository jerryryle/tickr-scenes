// Overpost's adverts and signs as textures: src_world/art/scifi-adverts.ts paints them, tools/pack.ts
// records them into the world asset, and this plays them back. A texture is painted on its first use,
// which must come after the first frame (canvas.ts canBakeTextures).
import * as THREE from "three@0.187.0";
import { artItem, playArt } from "../artplay.ts";
import { makeCanvas } from "../canvas.ts";

interface ScifiArt { adverts: Record<string, unknown[][]>; signs: { name: string; ops: unknown[][] }[] }
const scifiArt = () => artItem<ScifiArt>("scifi");
// An advert's texture. (The label's cut corners are in its alpha, so its material needs an alphaTest of 0.5.)
const PA_W = 256, PA_H = 144;
const PS_W = 128, PS_H = 48, PS_COLS = 4;

// A painted canvas as a texture. Its pixels are uploaded as data, which takes a sixth of the time a canvas
// does (docs/board-performance.md, "Upload textures from pixel data"). A clear pixel takes the colour
// just inside the corner, so that the filtered edge has no rim of another colour. (An advert's is clear there too, which is black, as its frame is dark.)
function pixelTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): THREE.DataTexture {
  const { g } = makeCanvas(w, h), to = new Uint8Array(w * h * 4);
  paint(g); readRows(g, w, h, 0, h, to);
  return dataTexture(to, w, h);
}
// Takes rows y0 to y0 + n of the canvas into a texture's pixels, the top rows first of all.
function readRows(g: CanvasRenderingContext2D, w: number, h: number, y0: number, n: number, to: Uint8Array) {
  const from = g.getImageData(0, y0, w, n).data, whole = new Uint32Array(to.buffer);
  for (let y = 0; y < n; y++) to.set(from.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y0 - y) * w * 4);   // (the bottom row first, as WebGL has it)
  const clear = whole[(h - 7) * w + 6] & 0xffffff;   // (that colour with no alpha: alpha is a pixel's highest byte)
  for (let i = (h - y0 - n) * w; i < (h - y0) * w; i++) if (whole[i] >>> 24 === 0) whole[i] = clear;
}
function dataTexture(to: Uint8Array, w: number, h: number): THREE.DataTexture {
  const t = new THREE.DataTexture(to, w, h);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// The adverts' names, in a fixed order for a seed to choose from ("sorry" is left out).
export const scifiAdvertNames = (): string[] => Object.keys(scifiArt().adverts).filter((n) => n !== "sorry");

// An advert's texture by name, or "sorry" for the apology. Each is kept once it is painted, which scifiAdvertsAhead does on the road before the town.
const advertsKept = new Map<string, THREE.DataTexture>();
export function scifiAdvertTexture(name: string): THREE.DataTexture {
  let t = advertsKept.get(name);
  if (!t) {
    const ops = scifiArt().adverts[name];
    if (!ops) throw new Error(`Overpost has no advert "${name}"`);
    t = pixelTexture(PA_W, PA_H, (g) => playArt(g, ops));
  }
  advertsKept.set(name, t);
  return t;
}
// Paints the next one. Answers whether there was one to paint.
export function scifiAdvertsAhead(): boolean {
  const next = Object.keys(scifiArt().adverts).find((n) => !advertsKept.has(n));
  if (next) scifiAdvertTexture(next);
  return !!next;
}

// The shop and street signs share one texture, painted once: a sign at each step of paintSigns, and each row of them read back.
let signSheet: THREE.DataTexture | null = null, signWork: Generator<void> | null = null;
function* paintSigns(): Generator<void> {
  const all = scifiArt().signs, w = PS_W * PS_COLS, h = PS_H * Math.ceil(all.length / PS_COLS), { g } = makeCanvas(w, h), to = new Uint8Array(w * h * 4);
  for (const [i, s] of all.entries()) {
    const col = i % PS_COLS, y = (i - col) / PS_COLS * PS_H;
    g.save(); g.translate(col * PS_W, y); playArt(g, s.ops); g.restore(); yield;
    if (col === PS_COLS - 1 || i === all.length - 1) { readRows(g, w, h, y, PS_H, to); yield; }
  }
  signSheet = dataTexture(to, w, h);
}
// Takes the next step, on the road before the town. Answers whether there was one to take.
export function scifiSignsAhead(): boolean {
  if (signSheet) return false;
  (signWork ??= paintSigns()).next();
  return true;
}
export function scifiSignTexture(): THREE.DataTexture {
  while (scifiSignsAhead());   // (what is left of it: all, for a start in the town)
  return signSheet!;
}
// A sign's place in it, half a texel in from its neighbours. A sign is 8 wide to 3 high.
export function scifiSignUV(name: string): { u0: number; v0: number; u1: number; v1: number } {
  const all = scifiArt().signs, i = all.findIndex((s) => s.name === name), w = PS_W * PS_COLS, h = PS_H * Math.ceil(all.length / PS_COLS);
  if (i < 0) throw new Error(`Overpost has no sign "${name}"`);
  const x = (i % PS_COLS) * PS_W, y = Math.floor(i / PS_COLS) * PS_H;
  return { u0: (x + 0.5) / w, v0: 1 - (y + PS_H - 0.5) / h, u1: (x + PS_W - 0.5) / w, v1: 1 - (y + 0.5) / h };
}
