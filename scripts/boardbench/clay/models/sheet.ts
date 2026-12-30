import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// Draws the pack as contact sheets with a small software renderer, for judging the models without a board. A back
// face that ends up in front is drawn in magenta: it marks a hole or a flipped triangle.
const dir = process.argv[2];
interface Lod { verts: number; tris: number; scale: number; pos: number; nrm: number; col: number; idx: number }
interface Entry { size: number[]; tags: string[]; lods: Lod[]; parts?: Record<string, number[]> }
const { models } = JSON.parse(readFileSync(`${dir}/claypack.json`, "utf8")) as { models: Record<string, Entry> };
const bin = new Uint8Array(readFileSync(`${dir}/claypack.bin`)).buffer;

type V = [number, number, number];
function points(l: Lod): Float32Array { const q = new Int16Array(bin, l.pos, l.verts * 4), p = new Float32Array(l.verts * 3); for (let v = 0; v < l.verts; v++) for (let k = 0; k < 3; k++) p[v * 3 + k] = (q[v * 4 + k] / 32767) * l.scale; return p; }
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

class Image {
  rgb: Float32Array; z: Float32Array; hit: Uint8Array; magenta = 0;
  constructor(public w: number, public h: number, bg: V) {
    this.rgb = new Float32Array(w * h * 3); this.z = new Float32Array(w * h).fill(Infinity); this.hit = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) this.rgb.set(bg, i * 3);
  }
  paste(o: Image, x0: number, y0: number): void {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) this.rgb.set(o.rgb.subarray((y * o.w + x) * 3, (y * o.w + x) * 3 + 3), ((y0 + y) * this.w + x0 + x) * 3);
  }
  shrink(n: number): Image {
    const o = new Image(this.w / n, this.h / n, [0, 0, 0]);
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) for (let k = 0; k < 3; k++) {
      let s = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) s += this.rgb[((y * n + j) * this.w + x * n + i) * 3 + k];
      o.rgb[(y * o.w + x) * 3 + k] = s / n / n;
    }
    return o;
  }
  grow(n: number): Image {
    const o = new Image(this.w * n, this.h * n, [0, 0, 0]);
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const i = (Math.floor(y / n) * this.w + Math.floor(x / n)) * 3; o.rgb.set(this.rgb.subarray(i, i + 3), (y * o.w + x) * 3); }
    return o;
  }
  save(file: string): void {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w * 3; x++) {
      const c = Math.min(1, Math.max(0, this.rgb[y * this.w * 3 + x]));
      raw[y * (this.w * 3 + 1) + 1 + x] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
    }
    const crc = (b: Buffer) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
    const part = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
    const head = Buffer.alloc(13); head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4); head.set([8, 2, 0, 0, 0], 8);
    writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]));
    console.log(file);
  }
}

interface Cam { eye: V; right: V; up: V; to: V; f: number; persp: boolean }
function camera(eye: V, look: V, f: number, persp: boolean): Cam {
  const to = unit(sub(look, eye)), right = unit(cross(to, [0, 1, 0]));
  return { eye, to, right, up: cross(right, to), f, persp };
}
const SUN = unit([-0.45, 0.75, 0.6]);

/** Draws one level of a model at a place, turned about y; `night` leaves only what glows and a little blue. */
function draw(im: Image, cam: Cam, name: string, lod: number, at: V, turn = 0, night = false, scale = 1): void {
  const l = models[name].lods[lod], P = points(l), N = new Int8Array(bin, l.nrm, l.verts * 4), K = new Uint8Array(bin, l.col, l.verts * 4), I = new Uint16Array(bin, l.idx, l.tris * 3);
  const c = Math.cos(turn), s = Math.sin(turn), S = new Float32Array(l.verts * 3), L = new Float32Array(l.verts * 3);
  for (let v = 0; v < l.verts; v++) {
    const x = P[v * 3] * scale, y = P[v * 3 + 1] * scale, z = P[v * 3 + 2] * scale, q = sub([x * c + z * s + at[0], y + at[1], z * c - x * s + at[2]], cam.eye);
    const d = dot(q, cam.to), k = cam.persp ? cam.f / Math.max(d, 0.05) : cam.f;
    S.set([im.w / 2 + dot(q, cam.right) * k, im.h / 2 - dot(q, cam.up) * k, d], v * 3);
    const n = unit([N[v * 4], N[v * 4 + 1], N[v * 4 + 2]]), w: V = [n[0] * c + n[2] * s, n[1], n[2] * c - n[0] * s];
    const lit = Math.max(0, dot(w, SUN)) * 1.0, sky = 0.5 + 0.5 * w[1], glow = K[v * 4 + 3] / 255;
    const e: V = night ? [0.06 + glow * 1.1, 0.07 + glow * 0.8, 0.14 + glow * 0.35] : [lit * 1.05 + 0.22 + 0.14 * sky, lit * 0.95 + 0.2 + 0.19 * sky, lit * 0.8 + 0.2 + 0.26 * sky];
    for (let k = 0; k < 3; k++) L[v * 3 + k] = (K[v * 4 + k] / 255) * e[k];
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3;
    if (Math.min(S[a + 2], S[b + 2], S[d + 2]) < 0.1 && cam.persp) continue;
    const area = (S[b] - S[a]) * (S[d + 1] - S[a + 1]) - (S[d] - S[a]) * (S[b + 1] - S[a + 1]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(S[a], S[b], S[d]) - 0.5)), x1 = Math.min(im.w - 1, Math.floor(Math.max(S[a], S[b], S[d]) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(S[a + 1], S[b + 1], S[d + 1]) - 0.5)), y1 = Math.min(im.h - 1, Math.floor(Math.max(S[a + 1], S[b + 1], S[d + 1]) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5;
      const u = ((S[b] - X) * (S[d + 1] - Y) - (S[d] - X) * (S[b + 1] - Y)) / area, w = ((S[d] - X) * (S[a + 1] - Y) - (S[a] - X) * (S[d + 1] - Y)) / area, r = 1 - u - w;
      if (u < 0 || w < 0 || r < 0) continue;
      const z = u * S[a + 2] + w * S[b + 2] + r * S[d + 2], i = y * im.w + x;
      if (z >= im.z[i]) continue;
      im.z[i] = z; im.hit[i] = area > 0 ? 2 : 1;
      for (let k = 0; k < 3; k++) im.rgb[i * 3 + k] = area > 0 ? [1, 0, 1][k] : u * L[a + k] + w * L[b + k] + r * L[d + k];
    }
  }
}

/** A mover with its parts where they belong. */
function whole(im: Image, cam: Cam, name: string, lod: number, at: V, turn = 0, night = false): void {
  draw(im, cam, name, lod, at, turn, night);
  const c = Math.cos(turn), s = Math.sin(turn);
  for (const [part, [x, y, z]] of Object.entries(models[name].parts ?? {})) draw(im, cam, `${name}.${part}`, lod, [at[0] + x * c + z * s, at[1] + y, at[2] + z * c - x * s], turn, night);
}

/** The lowest and highest points of a model with its parts on. */
function heights(name: string): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (const [n, dy] of [[name, 0], ...Object.entries(models[name].parts ?? {}).map(([p, at]) => [`${name}.${p}`, at[1]])] as [string, number][]) {
    const P = points(models[n].lods[0]);
    for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i] + dy); hi = Math.max(hi, P[i] + dy); }
  }
  return [lo, hi];
}

const BG: V = [0.42, 0.52, 0.56], SS = 2;
function cell(name: string, lod: number, turn: number, w: number, h: number, night = false): Image {
  const [sx, , sz] = models[name].size, [lo, hi] = heights(name), sy = hi - lo, mid = (lo + hi) / 2, im = new Image(w * SS, h * SS, night ? [0.02, 0.025, 0.05] : BG);
  const f = Math.min((w * SS * 0.92) / Math.hypot(sx, sz), (h * SS * 0.9) / (sy + Math.hypot(sx, sz) * 0.25));
  const cam = camera([0, mid + 2.6, 10], [0, mid, 0], f, false);
  whole(im, cam, name, lod, [0, 0, 0], turn, night);
  return im;
}

/** One model large, for looking into a fault the sheet hints at: `sheet <dir> <name>`. */
const one = process.argv[3];
if (one) {
  const im = new Image(1500, 700, [1, 1, 1]);
  [[0, 0.5], [0, -2.4], [1, 0.5]].forEach(([lod, turn], i) => im.paste(cell(one, lod, turn, 500, 700).shrink(SS), i * 500, 0));
  im.save(`${dir}/one-${one}.png`);
  process.exit(0);
}

const only = Object.keys(models).filter((n) => !n.includes("."));
/** For each model: near from the front, near from behind, far from the front, near at night. */
function sheet(names: string[], file: string, w: number, h: number, across: number): void {
  const views = 4, rows = Math.ceil(names.length / across), im = new Image(w * views * across + 8 * across, (h + 6) * rows, [1, 1, 1]);
  names.forEach((n, i) => {
    const x = (i % across) * (w * views + 8), y = Math.floor(i / across) * (h + 6);
    const cells = [cell(n, 0, 0.5, w, h), cell(n, 0, -2.4, w, h), cell(n, 1, 0.5, w, h), cell(n, 0, 0.1, w, h, true)];
    cells.forEach((c, k) => im.paste(c.shrink(SS), x + k * w, y));
    let both = 0, any = 0, bad = 0;
    for (let q = 0; q < cells[0].hit.length; q++) { const a = cells[0].hit[q], b = cells[2].hit[q]; if (a || b) any++; if (a && b) both++; if (a === 2 || cells[1].hit[q] === 2) bad++; }
    console.log(`${n.padEnd(12)} far outline covers ${((100 * both) / any).toFixed(1)}% of the near one's; ${bad} back-face samples near, ${cells[2].hit.filter((v) => v === 2).length} far`);
  });
  im.save(`${dir}/${file}`);
}
const kind = (t: string) => only.filter((n) => models[n].tags[0] === t);
sheet([...kind("building"), ...kind("landmark")], "sheet-buildings.png", 230, 300, 2);
sheet([...kind("street"), ...kind("vehicle"), ...kind("person")], "sheet-small.png", 200, 190, 2);

const ROW = ["mansard", "gableHouse", "bakery", "tallHouse", "cinema", "coilHouse", "tankHouse", "cupCafe", "stackHouse", "turretHouse"];
/** The set put together as a street, at the board's own 384 by 128, shown four times over. */
function streetView(file: string, lod: number, night: boolean, eye: V = [-6.2, 2.1, 4.6], look: V = [2.5, 1.6, -1.6], f = 300, row = ROW): void {
  const n = 3, im = new Image(384 * n, 128 * n, night ? [0.015, 0.02, 0.06] : [0.33, 0.62, 0.85]), cam = camera(eye, look, f * n, true);
  const put = (name: string, x: number, y: number, z: number, t = 0, s = 1) => draw(im, cam, name, lod, [x, y, z], t, night, s);
  for (let x = -6; x <= 26; x += 4) { put("road", x, 0, 0); put("kerb", x, 0, -1.28); put("kerb", x, 0, 1.28, Math.PI); put("pavement", x, 0, -1.86); put("pavement", x, 0, 1.86); }
  let x = -4.6;
  for (const b of row) { const w = models[b].size[0]; put(b, x + w / 2, 0.04, -3.35); x += w + 0.12; }
  if (row === ROW) put("twistTower", 9.5, 0.04, -7.5); put("cloud", 6, 6.2, -12, 0, 1.4);
  for (const [t, u] of [["treeRound", -1.9], ["treeSwirl", 3.4], ["treeRound", 8.5]] as const) if (row === ROW || u > 8) put(t, u, 0.06, -1.7);
  for (const u of [-3.6, 0.9, 5.5, 11]) put("lamp", u, 0.06, -1.5, -Math.PI / 2);
  put("bench", -0.6, 0.06, -2, 0); put("hydrant", -2.6, 0.06, -1.55); put("mailbox", 1.5, 0.06, -1.6);
  whole(im, cam, "truck", lod, [-1.6, 0, -0.55], Math.PI / 2, night); whole(im, cam, "carBeetle", lod, [1.5, 0, 0.55], -Math.PI / 2, night); whole(im, cam, "carSaloon", lod, [4.2, 0, -0.6], Math.PI / 2, night);
  whole(im, cam, "personHat", lod, [-3.1, 0.08, -1.8], 0.8, night); whole(im, cam, "personBun", lod, [-0.9, 0.08, -1.7], -1, night);
  im.shrink(n).grow(4).save(`${dir}/${file}`);
}
if (!models.road) process.exit(0);   // (one file of buildings, tried alone: try.sh)
streetView("street-near.png", 0, false); streetView("street-far.png", 1, false); streetView("street-night.png", 0, true);
streetView("street-close.png", 0, false, [-0.9, 0.75, 2.5], [-0.6, 0.85, -2], 200);
// Each quarter's own street, by day and by night (docs/histories/kneadham.md), seen from the road.
const QUARTERS: Record<string, string[]> = {
  wheel: ["potHouse", "wheelWorks", "potHouse", "twistTower", "kiln"], slabside: ["foldHouse", "tankHouse", "drapeOffice", "cinema", "cardTower", "tallHouse"],
  pinchbeck: ["bakery", "pinchHouse", "potFlats", "gableHouse", "cupCafe", "stackHouse"], coilham: ["snailHouse", "coilHouse", "coilTower", "snailHouse", "coilHouse"],
  canes: ["rockShop", "flowerHouse", "turretHouse", "mansard", "flowerHouse", "rockShop"], presses: ["mouldWorks", "extruderWorks", "mouldWorks", "extruderWorks"], brownend: ["heapHouse", "ballYard", "heapHouse", "ballYard"],
};
for (const [q, row] of Object.entries(QUARTERS)) if (row.every((b) => models[b])) for (const night of [false, true]) streetView(`quarter-${q}-${night ? "night" : "day"}.png`, 0, night, [-5, 2.6, 8], [1.4, 2.75, -2], 205, row);
