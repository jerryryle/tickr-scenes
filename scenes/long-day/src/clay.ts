// Clay: finished models from the clay asset (tools/claypack.ts), placed by recipes and merged into a mesh for each
// chunk, and the clay finish that any of the scene's materials can take.
//
// 1. A recipe's drawer places a model with placeClay, in the frame being drawn in, as it would draw into a batch.
// 2. clayMeshes merges a tile's models into a mesh for each half of it, which holds each model near and far, and one more
//    for the whole tile, which holds them distant. Each draws what suits how far off its ground is.
// 3. applyClay chains the finish onto a material: finger marks, light that soaks a little way in, deeper shade and a
//    pale bloom where light skims an edge. The scene's own lights, fog, lamplight, cut-away and spotlight are
//    patches on the same material, so clay has them all.
// 4. Materials that every town shares, such as the trucks', take the finish gated (applyClay's `gated`): they are drawn
//    with it only while Kneadham's land is near (clayReach), so that no other town pays for it.
import * as THREE from "three@0.187.0";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { PLACED, frameY, toTile } from "./placed.ts";
import { BATCH, materialSpeck, speck } from "./geom.ts";
import type { Batch, BatchModel } from "./geom.ts";
import { NIGHT_GLOW } from "./nightlight.ts";

// ---- the models ---------------------------------------------------------------------------------
// A model at one distance: its counts, the length that its 16-bit positions are shares of, and where each list starts.
interface PackedClayLod { verts: number; tris: number; scale: number; pos: number; nrm: number; col: number; idx: number }
// A building's front door, on the plane of its wall (x and z of its middle, how wide and high it is, and the colours of its
// leaf and frame), and `body`, a box about the model's foot that its walls surely fill.
export interface ClayFront { x: number; z: number; w: number; h: number; panel: number; frame: number }
interface PackedClayModel { size: number[]; lods: PackedClayLod[]; front?: ClayFront; body?: number[]; parts?: Record<string, number[]> }   // (parts: where each moving part of a vehicle turns, whose model is `<name>.<part>`)
export interface PackedClay { asset: string; file: string; models: Record<string, PackedClayModel> }
interface ClayLod { verts: number; tris: number; k: number; pos: Int16Array; nrm: Int8Array; col: Uint8Array; idx: Uint16Array }

export const CLAY_M = 5;   // m to a model's unit
// (The scene is given the asset's bytes when it starts: main.ts. A test or a tool, run in Node with no assets, reads the
// file that the packer wrote, as worlddata.ts does the world's.)
let clayModels: Map<string, ClayLod[]> | null = null;
function clayLods(name: string): ClayLod[] {
  if (!clayModels) {
    const fs = (globalThis as any).process?.getBuiltinModule?.("node:fs");
    if (!fs) throw new Error(`no clay asset ${PACKED_CLAY.asset}: main.ts gives it when the scene starts`);
    useClay(new Uint8Array(fs.readFileSync(PACKED_CLAY.file)));
  }
  const l = clayModels!.get(name);
  if (!l) throw new Error(`no clay model is called ${name}`);
  return l;
}
export function useClay(bytes: Uint8Array) {
  const b = new Uint8Array(bytes).buffer;   // (a copy from offset 0, since the lists need their alignment)
  clayModels = new Map(Object.entries(PACKED_CLAY.models).map(([name, m]) => [name, m.lods.map((l) => ({
    verts: l.verts, tris: l.tris, k: (l.scale / 32767) * CLAY_M,
    pos: new Int16Array(b, l.pos, l.verts * 4), nrm: new Int8Array(b, l.nrm, l.verts * 4), col: new Uint8Array(b, l.col, l.verts * 4), idx: new Uint16Array(b, l.idx, l.tris * 3),
  }))]));
}

// What is known of a model besides its shape: its size, its front door and its body, all in its own units.
export function clayFacts(name: string): PackedClayModel { const m = PACKED_CLAY.models[name]; if (!m) throw new Error(`no clay model is called ${name}`); return m; }
// A model as a batch's (geom.ts Batch.stamp), for what is drawn through one: goods and vehicles. `turn` turns it round y,
// and its glowing faces take the lamps' tag, -3 (atmosphere.ts applyLampGlow).
export function clayModel(name: string, level = 0, turn = 0): BatchModel {
  const l = clayLods(name)[level];
  const n = l.tris * 3, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), aux = new Float32Array(n * 3), c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i < n; i++) {
    const a = l.idx[i] * 4, o = i * 3, x = l.pos[a] * l.k, z = l.pos[a + 2] * l.k, nx = l.nrm[a] / 127, nz = l.nrm[a + 2] / 127;
    pos[o] = c * x + s * z; pos[o + 1] = l.pos[a + 1] * l.k; pos[o + 2] = c * z - s * x;
    nrm[o] = c * nx + s * nz; nrm[o + 1] = l.nrm[a + 1] / 127; nrm[o + 2] = c * nz - s * nx;
    const [cr, cg, cb] = [l.col[a] / 255, l.col[a + 1] / 255, l.col[a + 2] / 255], paint = Math.min(cr, cg, cb) > 0.93;
    col[o] = paint ? 1 : cr; col[o + 1] = paint ? 1 : cg; col[o + 2] = paint ? 1 : cb;   // (White is the paint, which takes a vehicle's tint.)
    aux[o + 2] = l.col[a + 3] <= 229 ? -1 : cg < 0.2 ? -4 : -3;   // (A red lamp is a tail lamp: atmosphere.ts applyLampGlow.)
  }
  return { pos, nrm, col, aux, count: n };
}
const clayStamps = new Map<string, BatchModel>();
export function stampClay(b: Batch, name: string, x: number, y: number, z: number, yaw = 0) {
  if (BATCH.dry) return;
  let m = clayStamps.get(name); if (!m) clayStamps.set(name, m = clayModel(name));
  b.stamp(m, x, y, z, yaw);
}

// ---- placing and merging --------------------------------------------------------------------------
export interface ClayItem { lods: ClayLod[]; x: number; y: number; z: number; rot: number; sx: number; sy: number; sz: number; hue: number }
// The models placed in the tile being drawn (city.ts tileParts empties it, setAside keeps it over a pause).
export const CLAY = { items: [] as ClayItem[] };
// Places a model with its foot at (x, y, z) in the recipe's frame, turned by `rot` and stretched by `s` along its own
// axes. `hue` turns its colours round the colour wheel (radians): creams and greys hardly change.
export function placeClay(name: string, x: number, y: number, z: number, rot: number, s: number | readonly [number, number, number] = 1, hue = 0) {
  if (BATCH.dry) return;
  const lods = clayLods(name);
  const [tx, tz] = toTile(x, z), [sx, sy, sz] = typeof s === "number" ? [s, s, s] : s;
  let r = rot; for (const f of PLACED.frames) r += f.rot;
  CLAY.items.push({ lods, x: tx, y: y + frameY(), z: tz, rot: r, sx, sy, sz, hue });
}

// m from the eye to a quarter's nearest part: past `near` it draws the far models, and past `far` the distant ones, a building's,
// a tree's or a lamp's coarsest, without whatever is less than CLAY_SMALL m tall, which is then smaller than a pixel or two.
const CLAY_FAR = { near: 70, far: 170 };
const CLAY_SMALL = 3;
const CLAY_VERTS = 6000;   // merged between one pause and the next
// A stretch of a mesh's index list: one quarter's models at one level (0 near, 1 far, 2 distant).
type ClayRun = readonly [quarter: number, level: number];
// The tile's models as its meshes, pausing every CLAY_VERTS vertices. The ground they stand on is cut in half across its longer
// side, and each half in two again. A half is a mesh of its own, and one more holds all four quarters distant, so a tile far
// off is a single draw. (Two halves, since a draw call costs the board more than the triangles that smaller meshes would save.)
// `pick` chooses what each draws from a camera, and hides those that draw nothing. It runs before the frame is drawn
// (chunkcull.ts), since three.js still makes a draw call of a mesh whose range is empty.
export function* clayMeshes(items: readonly ClayItem[], material: THREE.Material): Generator<void, { meshes: THREE.Mesh[]; pick: (camera: THREE.Camera) => void; cast: ClayCast } | null, void> {
  if (!items.length) return null;
  const quarters = clayCut(items).flatMap(clayCut), boxes = quarters.map(() => new THREE.Box3()), levels = [0, 0, 0, 0], parts: { mesh: THREE.Mesh; at: number[]; runs: readonly ClayRun[] }[] = [];
  // One draw is one stretch of the index list. The runs of a half put its two quarters side by side at every pair of levels, and
  // the distant ones go round the tile, so that any quarters next to each other are.
  for (const runs of [...[0, 2].map((a) => [[a, 1], [a + 1, 0], [a, 0], [a + 1, 1], [a, 1]]), [0, 1, 3, 2, 0, 1].map((q) => [q, 2])] as unknown as ClayRun[][]) {
    const made = yield* claySteps(quarters, runs, boxes, material);
    if (made) parts.push({ ...made, runs });
  }
  // The shortest stretch of a mesh's runs with every quarter that is at a level of its own, and nothing else in view: its first run and
  // how many, none if it has nothing to draw, or null if no stretch will do.
  const stretch = (runs: readonly ClayRun[]): readonly [k: number, n: number] | null => {
    const want = [0, 1, 2, 3].filter((q) => runs.some(([r, l]) => r === q && l === levels[q]));
    for (let n = want.length; n <= runs.length; n++) for (let k = 0; k + n <= runs.length; k++) {
      const l = runs.slice(k, k + n);
      if (want.every((q) => l.some((r) => r[0] === q)) && l.every(([q, at]) => levels[q] < 0 || levels[q] === at)) return [k, n];
    }
    return null;
  };
  const all = boxes.reduce((u, b) => u.union(b), new THREE.Box3()), eye = new THREE.Vector3(), M = new THREE.Matrix4(), view = new THREE.Frustum(), { mesh: root } = parts[0];
  const pick = (camera: THREE.Camera) => {
    root.updateWorldMatrix(true, false);   // (A tile new this frame has moved to its place since its matrix was last worked out.)
    view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld));
    if (!view.intersectsBox(all)) return;   // (three.js leaves it out)
    root.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    boxes.forEach((box, q) => { const d = !box.isEmpty() && view.intersectsBox(box) ? box.distanceToPoint(eye) : -1; levels[q] = d < 0 ? -1 : d <= CLAY_FAR.near ? 0 : d <= CLAY_FAR.far ? 1 : 2; });   // (-1: out of view)
    // (Two distant quarters across the tile from each other are drawn far, as the ones between them are.)
    if (parts.some(({ runs }) => !stretch(runs))) for (let q = 0; q < 4; q++) levels[q] = Math.min(1, levels[q]);
    for (const { mesh, at, runs } of parts) { const [k, n] = stretch(runs)!; mesh.visible = n > 0; mesh.geometry.setDrawRange(at[k], at[k + n] - at[k]); }
  };
  return { meshes: parts.map((p) => p.mesh), pick, cast: clayCast(items, parts[parts.length - 1]) };
}
// What a tile shades (clayshade.ts): its distant models as one mesh, which casts the sun's shadows, and the foot of each of its
// models, CLAY_FOOT numbers each: the middle x and z, half the width and depth, the cosine and sine of its turn, and its height.
export interface ClayCast { mesh: THREE.Mesh | null; feet: Float32Array }
export const CLAY_FOOT = 7;
function clayCast(items: readonly ClayItem[], last: { mesh: THREE.Mesh; at: number[]; runs: readonly ClayRun[] }): ClayCast {
  let mesh: THREE.Mesh | null = null;
  if (last.runs[0][1] === 2) {
    const g = new THREE.BufferGeometry(), from = last.mesh.geometry;
    g.setAttribute("position", from.getAttribute("position")); g.setIndex(from.index); g.setDrawRange(0, last.at[4]); g.boundingSphere = from.boundingSphere;   // (the first four runs are the four quarters)
    mesh = new THREE.Mesh(g); from.addEventListener("dispose", () => g.dispose());
  }
  const feet: number[] = [];
  for (const { lods, x, z, rot, sx, sy, sz } of items) {
    const [cx, cz, hw, hd, h] = clayFoot(lods[0]), c = Math.cos(rot), s = Math.sin(rot);
    if (hw > 0) feet.push(x + c * cx * sx + s * cz * sz, z - s * cx * sx + c * cz * sz, hw * sx, hd * sz, c, s, h * sy);
  }
  return { mesh, feet: new Float32Array(feet) };
}
// Where a model stands: the middle and half the size of what lies within 0.6 m of the ground, and the model's height.
const clayFeet = new Map<ClayLod, readonly number[]>();
function clayFoot(l: ClayLod): readonly number[] {
  let f = clayFeet.get(l);
  if (!f) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = 0;
    for (let i = 0; i < l.verts * 4; i += 4) { const y = l.pos[i + 1] * l.k; top = Math.max(top, y); if (y < 0.6) { x0 = Math.min(x0, l.pos[i]); x1 = Math.max(x1, l.pos[i]); z0 = Math.min(z0, l.pos[i + 2]); z1 = Math.max(z1, l.pos[i + 2]); } }
    clayFeet.set(l, f = x1 < x0 ? [0, 0, 0, 0, 0] : [(x0 + x1) / 2 * l.k, (z0 + z1) / 2 * l.k, (x1 - x0) / 2 * l.k, (z1 - z0) / 2 * l.k, top]);
  }
  return f;
}
function clayCut(items: readonly ClayItem[]): [ClayItem[], ClayItem[]] {
  const span = (v: number[]) => [Math.min(...v), Math.max(...v)], X = span(items.map((i) => i.x)), Z = span(items.map((i) => i.z)), wide = X[1] - X[0] > Z[1] - Z[0], mid = wide ? (X[0] + X[1]) / 2 : (Z[0] + Z[1]) / 2;
  const past = (i: ClayItem) => (wide ? i.x : i.z) > mid;
  return [items.filter((i) => !past(i)), items.filter(past)];
}
// The runs as one mesh, with where each starts in its index list, or null if they hold nothing. `boxes` grows to hold each quarter. A run
// that comes twice is written once more in the index list alone.
function* claySteps(quarters: ClayItem[][], runs: readonly ClayRun[], boxes: THREE.Box3[], material: THREE.Material): Generator<void, { mesh: THREE.Mesh; at: number[] } | null, void> {
  const lodOf = (i: ClayItem, level: number) => i.lods[Math.min(level, i.lods.length - 1)], first = (r: number) => runs.findIndex(([q, l]) => q === runs[r][0] && l === runs[r][1]);
  const lists = runs.map(([q, level]) => (level === 2 ? quarters[q].filter(({ lods: [m], sy }) => m.k * 32767 * sy >= CLAY_SMALL) : quarters[q]));
  let nv = 0, ni = 0;
  runs.forEach(([, level], r) => { for (const i of lists[r]) { const l = lodOf(i, level); if (first(r) === r) nv += l.verts; ni += l.tris * 3; } });
  if (!ni) return null;
  const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), idx = new Uint32Array(ni), at = [0], v = new THREE.Vector3();   // (at: where each run starts)
  let v0 = 0, i0 = 0, since = 0;
  for (let r = 0; r < runs.length; r++) {
    const [quarter, level] = runs[r], k0 = first(r);
    if (k0 < r) { idx.copyWithin(i0, at[k0], at[k0 + 1]); at.push(i0 += at[k0 + 1] - at[k0]); continue; }
    for (const item of lists[r]) {
      const { x, y, z, rot, sx, sy, sz, hue } = item, { verts, tris: nt, k, pos, nrm, col, idx: ix } = lodOf(item, level), cs = Math.cos(rot), sn = Math.sin(rot);
      // (Turning a colour's hue is turning it round the grey axis: this matrix's three different entries.)
      const ch = Math.cos(hue), w = (1 - ch) / 3, q = Math.sin(hue) / Math.sqrt(3), h0 = ch + w, h1 = w - q, h2 = w + q;
      for (let i = 0; i < verts; i++) {
        const a = i * 4, o = (v0 + i) * 3, t = (v0 + i) * 4, px = pos[a] * k * sx, pz = pos[a + 2] * k * sz;
        p[o] = x + cs * px + sn * pz; p[o + 1] = y + pos[a + 1] * k * sy; p[o + 2] = z - sn * px + cs * pz; boxes[quarter].expandByPoint(v.set(p[o], p[o + 1], p[o + 2]));
        let nx = nrm[a] / sx, ny = nrm[a + 1] / sy, nz = nrm[a + 2] / sz; const l = 127 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
        n[t] = cs * nx + sn * nz; n[t + 1] = ny; n[t + 2] = -sn * nx + cs * nz;
        const R = col[a], G = col[a + 1], B = col[a + 2], glow = col[a + 3];
        if (hue && !glow) { c[t] = clayByte(h0 * R + h1 * G + h2 * B); c[t + 1] = clayByte(h2 * R + h0 * G + h1 * B); c[t + 2] = clayByte(h1 * R + h2 * G + h0 * B); } else { c[t] = R; c[t + 1] = G; c[t + 2] = B; }
        c[t + 3] = glow;
      }
      for (let i = 0; i < nt * 3; i++) idx[i0 + i] = ix[i] + v0;
      v0 += verts; i0 += nt * 3;
      if ((since += verts) >= CLAY_VERTS) { since = 0; yield; }
    }
    at.push(i0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(n, 4, true)); g.setAttribute("color", new THREE.BufferAttribute(c, 4, true));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(idx) : idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return { mesh: new THREE.Mesh(g, material), at };
}
const clayByte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

// ---- the finish -----------------------------------------------------------------------------------
// The marks of hands, one tile that repeats: thumb presses with the ridges of a print in them, nicks, the strokes of a
// tool, and slow lumps. Red and green hold the slope, blue the height, and alpha how the pigments are streaked, all about a
// half. Its mipmaps average the slopes, so the marks fade out with distance and never shimmer.
let clayTile: THREE.DataTexture | null = null;
function clayMarks(N = 256) {
  if (clayTile) return clayTile;
  const h = new Float32Array(N * N), T = Math.PI * 2; let seed = 4711;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), px = new Uint8Array(N * N * 4), b = (v: number) => clayByte(Math.round(127.5 + v * 127.5));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * T, v = (y / N) * T, w = Math.sin(v + 1.7 * Math.sin(u) + 0.8 * Math.sin(2 * v + 3 * u));
    h[y * N + x] = 0.2 * Math.sin(2 * u + 1.3 * Math.sin(v)) * Math.sin(3 * v + Math.sin(2 * u)) + 0.1 * Math.sin(5 * v + 1.5 * Math.sin(3 * u + 1)) * Math.sin(3 * u - v);
    px[(y * N + x) * 4 + 3] = b(0.6 * w * Math.sin(3 * u + 2.2 * w) + 0.4 * Math.sin(9 * v + 4 * w + 2 * Math.sin(2 * u)));
  }
  // Adds `f(along, across)` round a random place, turned at random, out to `R` texels.
  const press = (R: number, f: (p: number, q: number) => number) => {
    const cx = Math.floor(r() * N), cy = Math.floor(r() * N), a = r() * T, ca = Math.cos(a), sa = Math.sin(a), n = Math.ceil(R);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) h[((cy + j) & (N - 1)) * N + ((cx + i) & (N - 1))] += f(i * ca + j * sa, j * ca - i * sa);
  };
  for (let k = 0; k < 30; k++) {
    const rad = (0.05 + r() * 0.075) * N, deep = 0.3 + r() * 0.45, turn = r() * T;
    press(rad * 2.4, (p, q) => {
      const d = (p / (rad * 1.35)) ** 2 + (q / rad) ** 2;
      if (d > 4) return 0;
      const cup = deep * (0.42 * Math.exp(-((d - 1.35) ** 2) * 2.2) - Math.exp(-d * d * 1.1));   // (a cup with a soft rim)
      // (A few still show the print: its ridges run in loops round a point off the middle.)
      return k >= CLAY_PRINTS || d > 1.5 ? cup : cup + CLAY_PRINT * (1 - d / 1.5) * Math.sin((Math.hypot(p * 0.8 + rad * 0.35, q) + 1.2 * Math.sin(p * 0.14 + turn)) * (T / 5.2));
    });
  }
  for (let k = 0; k < 90; k++) { const s = 1.2 + r() * 2.2, long = 1 + r() * 2.5, deep = (r() < 0.3 ? -0.16 : 0.2) * (0.5 + r()); press(s * long * 2.5, (p, q) => -deep * Math.exp(-((p / (s * long)) ** 2) - (q / s) ** 2)); }
  for (let k = 0; k < 9; k++) { const long = 18 + r() * 34, bend = (r() - 0.5) * 0.02; press(long * 1.3, (p, q) => { const e = q - bend * p * p; return Math.abs(e) > 5 ? 0 : -0.13 * Math.exp(-((p / long) ** 4) - (e / 1.5) ** 2) + 0.05 * Math.exp(-((p / long) ** 4) - ((Math.abs(e) - 2.8) / 1.2) ** 2); }); }
  const at = (x: number, y: number) => h[(y & (N - 1)) * N + (x & (N - 1))], steep = (2.2 * N) / 128;
  let mean = 0; for (const v of h) mean += v / h.length;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; px[o] = b((at(x + 1, y) - at(x - 1, y)) * steep); px[o + 1] = b((at(x, y + 1) - at(x, y - 1)) * steep); px[o + 2] = b((at(x, y) - mean) * 0.6); }
  clayTile = new THREE.DataTexture(px, N, N); clayTile.wrapS = clayTile.wrapT = THREE.RepeatWrapping; clayTile.magFilter = THREE.LinearFilter; clayTile.minFilter = THREE.LinearMipmapLinearFilter; clayTile.generateMipmaps = true; clayTile.needsUpdate = true;
  return clayTile;
}

// The finish's strengths: how many of the presses show a print and how high its ridges stand, the marks' slope and tone, how
// pure the pigments are and how far they streak, how deep the shade is, the bloom at a skimmed edge, the oily sheen on a model
// and on the ground, and how far the marks show in the light that comes from all round.
const CLAY_PRINTS = 2, CLAY_PRINT = 0.03, CLAY_RELIEF = "0.85", CLAY_TINT = "0.4", CLAY_PURE = "0.86", CLAY_STREAK = "0.16", CLAY_DEEP = "0.3", CLAY_BLOOM = "0.3", CLAY_SHEEN = "0.24", CLAY_SHEEN_LOW = "0.08", CLAY_FILL = "0.9", CLAY_MARK_SIZE = (0.55 / CLAY_M).toFixed(3);
// How deep snow lies on the town's clay, 0 to 1: it settles on whatever faces up.
export const CLAY_SNOW = { value: 0 };
// The sun's shadow map of the town (clayshade.ts): the map, the world's place in it, and how strong the shadows are.
export const CLAY_SUN = { map: { value: null as THREE.Texture | null }, place: { value: new THREE.Matrix4() }, on: { value: 0 } };
export const CLAY_SUN_SIZE = 1024;
// `glows`: a model's own mesh, whose colour has an alpha that says what is lit from inside after dark.
// `gated`: a material that every town shares, which has the finish, by CLAY_REACH, only in the program that clayGate turns on
// ("plain": its instances have no colours of their own, as the trucks' wheels have none; "fleet": it is only ever instanced).
export function applyClay(m: THREE.Material, glows = false, gated: boolean | "plain" | "fleet" = false, snows = false) {
  if (gated) clayGated.set(m, gated === "plain" ? [false, "plain"] : gated === "fleet" ? [true] : [false, true]);
  const by = gated ? " * uClayOn" : "", sheen = gated || snows ? CLAY_SHEEN : CLAY_SHEEN_LOW;
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    // (These go in both of a gated material's programs. three.js keeps only the last compiled one's uniforms for all of them, and clay drawn without its own doesn't show.)
    sh.uniforms.uClayOn = CLAY_REACH; sh.uniforms.uClaySnow = CLAY_SNOW; sh.uniforms.uClayMarks = { value: clayMarks() }; sh.uniforms.uClayNight = NIGHT_GLOW;
    sh.uniforms.uClaySun = CLAY_SUN.map; sh.uniforms.uClaySunAt = CLAY_SUN.place; sh.uniforms.uClaySunOn = CLAY_SUN.on;
    if (gated && m.defines?.CLAY === undefined) return;
    // (The place looked up in the shadow map stands a little off the surface, or a wall would shade itself.)
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vClayP; varying vec3 vClayN; varying vec3 vClayS; uniform mat4 uClaySunAt;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  vClayP = position; vClayN = normal;
  { vec4 p = vec4(transformed, 1.0); vec3 n = objectNormal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
    vClayS = (uClaySunAt * vec4((modelMatrix * p).xyz + 0.3 * normalize(mat3(modelMatrix) * n), 1.0)).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vClayP; varying vec3 vClayN; varying vec3 vClayS;
uniform sampler2D uClayMarks; uniform float uClaySnow; uniform float uClayNight; uniform float uClayOn; uniform mat3 normalMatrix;
uniform highp sampler2DShadow uClaySun; uniform float uClaySunOn;
vec3 claySoak = vec3(0.0), claySheen = vec3(0.0); float clayLit = 1.0, clayFill = 1.0;
const vec3 CLAY_BOX = vec3(-0.48, 0.72, 0.5);   // (towards the soft light that the fill is thought to come from, up and to the left of the camera)`)
      // (The marks are looked up along the three axes of the object. The clamp on the normal's length is for slivers,
      // where a multisampled pixel reads values from outside the triangle.)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  vec3 clayM = vClayN / max(length(vClayN), 0.01);
  { vec3 w = clayM * clayM, q = vClayP * ${CLAY_MARK_SIZE};
    vec4 a = texture2D(uClayMarks, q.zy) - 0.5, b = texture2D(uClayMarks, q.xz) - 0.5, c = texture2D(uClayMarks, q.xy) - 0.5;
    vec3 flatN = normal;
    normal = normalize(normal - ${CLAY_RELIEF}${by} * (normalMatrix * (vec3(0.0, a.yx) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.xy, 0.0) * w.z)));
    clayFill = 1.0 + ${CLAY_FILL}${by} * dot(normal - flatN, CLAY_BOX);
    vec2 t = a.zw * w.x + b.zw * w.y + c.zw * w.z;
    vec3 d = clamp(diffuseColor.rgb, 0.0, 1.0);
    d = mix(d, mix(vec3(dot(d, vec3(0.2126, 0.7152, 0.0722))), d, ${CLAY_PURE}) * (1.0 + ${CLAY_TINT} * t.x + ${CLAY_STREAK} * t.y * vec3(1.4, 1.0, 0.3)), ${gated ? "uClayOn" : "1.0"});
    ${snows ? "d = mix(d, vec3(0.86, 0.91, 1.0), uClaySnow * smoothstep(0.5, 0.72, clayM.y + 0.5 * a.z * w.y));\n    " : ""}diffuseColor.rgb = d; claySoak = (0.05 + 0.3 * d)${by};${glows ? "\n    totalEmissiveRadiance += uClayNight * step(0.9, vColor.a) * vec3(1.0, 0.62, 0.24) * 1.5;" : ""} }
  if (uClaySunOn > 0.0) {
    vec2 e = abs(vClayS.xy - 0.5); const float k = ${(1.7 / CLAY_SUN_SIZE).toFixed(6)};
    float s = texture(uClaySun, vClayS + vec3(-0.4, -1.0, 0.0) * k) + texture(uClaySun, vClayS + vec3(1.0, -0.4, 0.0) * k) + texture(uClaySun, vClayS + vec3(0.4, 1.0, 0.0) * k) + texture(uClaySun, vClayS + vec3(-1.0, 0.4, 0.0) * k);
    clayLit = mix(1.0, 0.25 * s, uClaySunOn${by} * (1.0 - smoothstep(0.42, 0.49, max(e.x, e.y))));
  }`)
      // (Light that soaks in reaches a little way round past the edge of the shade, farther in the paler channels. The sheen is
      // plasticine's oil: a wide soft one, and a tighter one that the prints break up.)
      .replace("#include <lights_lambert_pars_fragment>", THREE.ShaderChunk.lights_lambert_pars_fragment
        .replace("float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", `float clayNL = dot( geometryNormal, directLight.direction ), clayNH = saturate( dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) ), clayT = clayNH * clayNH;
  clayT *= clayT; clayT *= clayT; claySheen = ( clayT + 0.8 * clayT * clayT * clayT * clayT ) * saturate( clayNL * 3.0 ) * clayLit * directLight.color;
  vec3 dotNL = clayLit * saturate( ( clayNL + claySoak ) / ( 1.0 + claySoak ) );`))
      // (The marks show in every light, the lamps' too. Shade in clay is a deeper colour, and light that skims it leaves a pale bloom.)
      .replace("#include <opaque_fragment>", `{ outgoingLight *= mix(clayFill, 1.0, 0.6 * clayLit * step(0.001, uClaySunOn)); vec3 h = normalize(CLAY_BOX + normalize(vViewPosition)); float g = max(dot(normal, h), 0.0); g *= g; g *= g; g *= g; g *= g;
    claySheen += 0.35 * g * g * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.08))) * 3.1416;
    float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)), f = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
    outgoingLight = max(mix(vec3(l), outgoingLight, 1.0 + ${CLAY_DEEP}${by} * (1.0 - min(l * 1.8, 1.0))), 0.0) + (reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.08))) * (0.02 + f * f * f * ${CLAY_BLOOM} * 0.4)${by} + claySheen * ${sheen} * 0.3183${by}; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => prevKey() + `|clay-v4${glows ? "g" : ""}${gated ? "r" : ""}${snows ? "s" : ""}`;
  m.needsUpdate = true;
}

// How far Kneadham's land has reached the trucks (city-putty/putty-theme.ts), 0 to 1, and the materials that have the finish by it.
export const CLAY_REACH = { value: 0 };
const clayGated = new Map<THREE.Material, (boolean | "plain")[]>();   // (each with how it is drawn: alone, instanced, or instanced with no colours; claySamples)
const clayWarm: THREE.MeshLambertMaterial[] = [], CLAY_CREAM = new THREE.Color(0xfff0d8);
// Those whose white paint turns to cream clay.
export const clayCream = (...m: THREE.Material[]) => { clayWarm.push(...(m as THREE.MeshLambertMaterial[])); };
export function clayReach(k: number) {
  if (k === CLAY_REACH.value) return;
  CLAY_REACH.value = k;
  for (const m of clayWarm) m.color.setHex(0xffffff).lerp(CLAY_CREAM, k);
  for (const m of clayGated.keys()) clayGate(m, k > 0);
}
// Gives a gated material its program with the finish, or the one without. (three.js keeps both, so each compiles once.)
function clayGate(m: THREE.Material, on: boolean) {
  const { CLAY: _, ...others } = m.defines ?? {};
  if ((_ !== undefined) === on) return;
  m.defines = on ? { ...others, CLAY: "" } : others; m.needsUpdate = true;
}
// A speck of the models' own material `m` in the layout that claySteps gives them, whose colour's alpha makes a program of its own.
export function claySpeck(m: THREE.Material): THREE.Mesh {
  const g = new THREE.BufferGeometry(), v = (n: number) => new Array(3 * n).fill(1);
  g.setAttribute("position", new THREE.Float32BufferAttribute(v(3), 3));
  for (const k of ["normal", "color"]) g.setAttribute(k, new THREE.BufferAttribute(k === "color" ? new Uint8Array(v(4)) : new Int8Array(v(4)), 4, true));
  return speck(g, m);
}
// Stand-ins that compile the gated materials' programs with the finish while the land is still ahead (theme.ts samples): each
// turns its material's gate on for its own draw.
export function claySamples(): THREE.Object3D[] {
  return [...clayGated].flatMap(([m, kinds]) => kinds.map((instanced) => {
    const k = materialSpeck(m, instanced); k.userData.gate = true;
    k.onBeforeRender = () => clayGate(m, true);
    k.onAfterRender = () => clayGate(m, CLAY_REACH.value > 0);
    return k;
  }));
}
