// What stands still in the arch (marvel-arch.ts): the road into the hollow and round its foot, the busy street with the houses along both, the gatehouse at the street's
// end that is a man's height, the house with a little arch in its foot, and the street of the truck's own size behind it. All but the last are in the set's own
// metres (marvel-arch-way.ts). The shadows of what stands still are painted on the ground, for a sun that never moves in the set.
import * as THREE from "three@0.187.0";
import type { MarvelMats } from "./marvel-show.ts";
import type { Building } from "../streetbuild.ts";
import { applyLampLight } from "../atmosphere.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2, mulberry32 } from "../rng.ts";
import { drawDesign } from "../streetbuild.ts";
import { ENTRY } from "../streetdoors.ts";
import { MARVEL_ARCH_WAY, ARCH_ARC, ARCH_AX, ARCH_BR, ARCH_BX, ARCH_DEEP, ARCH_END, ARCH_FRONT, ARCH_LEG, ARCH_LIP, ARCH_RAMP0, ARCH_ROAD, ARCH_S, ARCH_STREET, ARCH_UP, ARCH_WALK, ARCH_WEST, ARCH_X, archEase, archFloor, archMix, archRoad, archWayY } from "./marvel-arch-way.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { seasonLeaf } from "./surreal-season.ts";

// ---- The ground ----
// Level pieces [x0, z0, x1, z1, y, turn, shade] as archPaved takes them, cut so that none is longer than 50 m.
export const archCut = (R: number[][]) => R.flatMap(([x0, z0, x1, z1, ...rest]) => { const n = Math.ceil((x1 - x0) / 50), m = Math.ceil((z1 - z0) / 50); return Array.from({ length: n * m }, (_, i) => { const a = i % n, b = Math.floor(i / n); return [x0 + (x1 - x0) * a / n, z0 + (z1 - z0) * b / m, x0 + (x1 - x0) * (a + 1) / n, z0 + (z1 - z0) * (b + 1) / m, ...rest]; }); });
const archPavedMat = (map: THREE.Texture, color: number) => { const m = new THREE.MeshLambertMaterial({ map, color, vertexColors: true }); applyLampLight(m); return m; };
// ---- Houses ----
// Draws a house with the middle of its front at (x, z), its front turned to `face`.
export const ARCH_TURN = { "-z": 0, "+z": Math.PI, "-x": Math.PI / 2, "+x": -Math.PI / 2 };
export type ArchFace = keyof typeof ARCH_TURN;
export function archRowHouse(s: Batch, h: ArchTerrace, x: number, z: number, face: ArchFace, o: { d?: number; ends?: Building["flank"]; done?: string[]; door?: number } = {}) {
  const m = archTerraceHouse(s, h, 0, 1, { front: 9.4, ...o }), rot = ARCH_TURN[face], c = Math.cos(rot), n = Math.sin(rot); s.transformFrom(m, { ox: x - n * 9.4, oz: z - c * 9.4, rot }); return m;
}
// A row of houses along the line from (x0, z0) to (x1, z1), whose fronts are turned to `face`. The list goes round again until the row is full. It pauses after every four houses.
export function* archRow(s: Batch, list: ArchTerrace[], x0: number, z0: number, x1: number, z1: number, face: ArchFace, o: { d?: number; done?: string[]; ends?: Building["flank"] } = {}): Generator<void, void, void> {
  const long = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / long, uz = (z1 - z0) / long, lots: ArchTerrace[] = []; let sum = 0;
  for (let i = 0; sum + list[i % list.length][3] * 0.5 < long; i++) { const h = list[i % list.length]; lots.push(h); sum += h[3]; }
  const k = long / sum, r = ARCH_TURN[face], on = ux * Math.cos(r) - uz * Math.sin(r) > 0; let at = 0;   // (`on`: the row runs the way the houses' own fronts are measured)
  for (const [i, [type, wall, floors, w]] of lots.entries()) {
    const a = i ? "party" : o.ends?.[0] ?? "gap", b = i < lots.length - 1 ? "party" : o.ends?.[1] ?? "gap", mid = at + w * k / 2; at += w * k;
    archRowHouse(s, [type, wall, floors, w * k], x0 + ux * mid, z0 + uz * mid, face, { d: o.d, done: o.done, ends: on ? [a, b] : [b, a] }); if (i % 4 === 3) yield;
  }
}
export const ARCH_ROW: ArchTerrace[] = [["plainterrace", "r", 2, 6.6], ["lowhouse", "p", 2, 6.2], ["leadmansard", "w", 2, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "o", 3, 6.2], ["lowhouse", "b", 2, 6], ["orielhouse", "w", 3, 6.6], ["plainterrace", "u", 2, 6.4], ["lowhouse", "r", 2, 6.2], ["tallhouse", "b", 3, 5.6]];
export const ARCH_BACK_ROW: ArchTerrace[] = [..."rwuprbuwor"].map((c, i) => ["backrow", c, i % 4 ? 2 : 3, 6.8]);
// ---- Shadows of single things ----
// The outline of points on the ground, in order round it.
export function archHull(P: number[][]): number[][] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (Q: number[][]) => { const H: number[][] = []; for (const p of Q) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}
// Casts the shadow of a solid whose corners are P ([x, y, z], y over the ground).
export const archCast = (sh: ArchShade, P: number[][]) => sh.cast(archHull(P.map(([x, y, z]) => [x + ARCH_CAST[0] * y, z + ARCH_CAST[1] * y])).map(([x, z]) => [x, 0, z]));   // the plot [x0, z0, x1, z1] that is left open for the hall, whose ground is its own
export const ARCH_INK = { road: 0x6b6b69, gutter: 0x535351, flag: 0xb0ab9b, kerb: 0xc0baa9, lot: 0x6d6b5a, soil: 0x4b443a,
  get leaf() { return seasonLeaf()[0]; }, get leafDark() { return seasonLeaf()[1]; }, get rim() { return seasonLeaf()[2]; }, bark: 0x38352d, iron: 0x2b3034, glass: 0xd8d2bc, wood: 0x8a7055, woodDark: 0x7c5f3e, post: 0x5e2a27, chalk: 0xe0d9c8, door: 0x26362f, brass: 0xb59a68 };
// The sun stands behind the camera, a little to its right. A point y over the ground throws its shadow this far along x and z for each metre of y.
export const ARCH_CAST = [1.3, -0.27];
// The shadows of what stands still, painted on the ground.
export class ArchShade {
  private pos: number[] = [];
  constructor(private floor: number[][]) {}   // (the level pieces of the ground [x0, z0, x1, z1, y], which a shadow is cut to so that it steps up a kerb)
  // Adds the shadow of a flat convex shape, its corners [x, y, z] with y over the ground.
  cast(P: number[][]) {
    const flat = P.map(([x, y, z]) => [x + ARCH_CAST[0] * y, z + ARCH_CAST[1] * y]);
    for (const [x0, z0, x1, z1, y] of this.floor) {
      let Q = flat;
      for (const [axis, at, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
        const out: number[][] = [], inside = (p: number[]) => (p[axis] - at) * sign;
        Q.forEach((a, i) => {
          const b = Q[(i + 1) % Q.length], da = inside(a), db = inside(b);
          if (da >= 0) out.push(a);
          if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        });
        Q = out;
      }
      for (let k = 1; k + 1 < Q.length; k++) for (const q of [Q[0], Q[k], Q[k + 1]]) this.pos.push(q[0], y + 0.015, q[1]);
    }
  }
  // A thin upright thing's: `w` wide at each height, [y, w] from the foot up.
  post(x: number, z: number, prof: number[][]) {
    const l = Math.hypot(ARCH_CAST[0], ARCH_CAST[1]), ax = -ARCH_CAST[1] / l / 2, az = ARCH_CAST[0] / l / 2;
    for (let i = 0; i + 1 < prof.length; i++) { const [[y0, w0], [y1, w1]] = [prof[i], prof[i + 1]]; this.cast([[x - ax * w0, y0, z - az * w0], [x + ax * w0, y0, z + az * w0], [x + ax * w1, y1, z + az * w1], [x - ax * w1, y1, z - az * w1]]); }
  }
  build(): THREE.Mesh { const m = new THREE.Mesh(archGeo(this.pos, this.pos.map((_, i) => i % 3 === 1 ? 1 : 0)), ARCH_SHADE); m.renderOrder = 1; return m; }
}
// ---- The ground ----
// Paving as a small repeating picture: courses of stones `n` to a course, every other course shifted by half a stone, each stone a tone of its own.
export function archPaving(rows: number, n: number, joint: number, spread: number): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4), noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, col = Math.floor(u) % n, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    const v = fj < joint || fi < joint ? 176 : 255 - spread * noise(row + 3, col + 7), o = (j * N + i) * 4;
    D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
// Level pieces of paving in one mesh, [x0, z0, x1, z1, y, turn, shade] each, its picture `size` metres wide, its courses across x, or across z with `turn`. `shade` (1 if unset) darkens a piece.
export function archPaved(rects: number[][], size: number, mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [];
  for (const [x0, z0, x1, z1, y, turn, k = 1] of rects) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(x, y, z); nrm.push(0, 1, 0); ink.push(k, k, k); if (turn) uv.push(x / size, z / size); else uv.push(z / size, x / size); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
  return new THREE.Mesh(g, mat);
}
// ---- The trees ----
// A leaf's half width at t of its height, 0 at the stalk to 1 at the tip.
export const archLeafW = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2);
export const ARCH_LEAF = { thick: 0.34, fold: 0.2, trunk: 0.29 };   // m through the leaf, how far each half bends back per metre, and the trunk's share of the height
// One tree: a leaf on its stalk, `h` high in all, facing back along the road and a little towards its middle.
export function archTree(b: Batch, sh: ArchShade, x: number, z: number, h: number, wide: number, turn: number) {
  const s = Math.sign(z), I = ARCH_INK, N = [-Math.cos(turn), -s * Math.sin(turn)], A = [-N[1], N[0]], T = ARCH_LEAF.thick, y0 = h * ARCH_LEAF.trunk, H = h - y0, half = H * wide / 2;
  // A point u across the leaf, y up it and d out of its middle, on either half's plane.
  const at = (u: number, y: number, d: number) => { const e = d - ARCH_LEAF.fold * Math.abs(u); return [x + A[0] * u + N[0] * e, y + CURB_H, z + A[1] * u + N[1] * e]; };
  const four = (p: number[], q: number[], r: number[], t: number[], ink: number, f: [number, number, number]) => {
    b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], ink, f); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], ink, f);
  };
  const n = 12, ts = Array.from({ length: n + 1 }, (_, i) => i / n), front: [number, number, number] = [N[0], 0, N[1]], back: [number, number, number] = [-N[0], 0, -N[1]];
  for (let i = 0; i < n; i++) {
    const [a, c] = [ts[i], ts[i + 1]], ya = y0 + a * H, yc = y0 + c * H, ua = archLeafW(a) * half, uc = archLeafW(c) * half;
    for (const k of [-1, 1]) {
      const ink = k === 1 ? I.leaf : I.leafDark, side: [number, number, number] = [A[0] * k, a < 0.4 ? -0.6 : 0.6, A[1] * k];
      four(at(0, ya, T / 2), at(k * ua, ya, T / 2), at(k * uc, yc, T / 2), at(0, yc, T / 2), ink, front);
      four(at(0, ya, -T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(0, yc, -T / 2), ink, back);
      four(at(k * ua, ya, T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(k * uc, yc, T / 2), I.rim, side);
    }
    sh.cast([at(-ua, ya - CURB_H, 0), at(ua, ya - CURB_H, 0), at(uc, yc - CURB_H, 0), at(-uc, yc - CURB_H, 0)]);
  }
  // Its veins, on both faces: a middle one that the trunk runs up into, and five pairs that leave it as branches do.
  for (const [d, f] of [[T / 2 + 0.05, front], [-T / 2 - 0.05, back]] as [number, [number, number, number]][]) {
    const w = 0.21 * h / 7;
    for (const k of [-1, 1]) four(at(0, y0, d + Math.sign(d) * 0.05), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), I.bark, f);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = 0.09 + i * 0.155, c = Math.min(0.95, a + 0.2 - i * 0.012), u = archLeafW(c) * half * 0.9, v = w * (1 - i * 0.1);
      four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), I.bark, f);
    }
  }
  b.lathe("archTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, CURB_H, z, 0.36 * h / 7, y0 + 0.25, I.bark, 10);
  sh.post(x, z, [[0, 0.5], [y0, 0.34]]);
  b.box(x, CURB_H + 0.01, z, 1.5, 0.06, 1.5, I.kerb); b.box(x, CURB_H + 0.03, z, 1.2, 0.06, 1.2, I.soil);
}
// ---- The furniture ----
export const ARCH_LAMP_Y = 4.7;   // the lantern's middle, m over the pavement
export function archLamp(b: Batch, sh: ArchShade, x: number, z: number) {
  const I = ARCH_INK, y = CURB_H, top = ARCH_LAMP_Y;
  b.lathe("archLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.3, 0.96], [0.5, 1]], x, y, z, 0.24, top - 0.45, I.iron, 8);
  b.box(x, y + top - 0.85, z, 0.07, 0.07, 1.0, I.iron);
  // A four-sided lantern, wider at the top, whose glass lights after dark.
  const q = Math.SQRT1_2, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = top - 0.42;
  b.aux.set(0, 0, -2); b.lathe("archGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 / q * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.set(0, 0, -1);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 4);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron);
  b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4); b.ico(x, y + g0 + h + 0.44, z, 0.1, I.iron);
  sh.post(x, z, [[0, 0.4], [1.1, 0.3], [1.2, 0.16], [g0, 0.16]]); sh.post(x, z, [[g0, 0.55], [g0 + h, 0.95], [g0 + h + 0.4, 0.1]]);
}
export function archBench(b: Batch, sh: ArchShade, x: number, z: number) {
  const I = ARCH_INK, s = Math.sign(z), y = CURB_H;   // (it faces the road)
  for (const dx of [-0.8, 0.8]) { b.box(x + dx, y + 0.22, z, 0.08, 0.44, 0.5, I.iron); b.box(x + dx, y + 0.66, z + s * 0.24, 0.08, 0.5, 0.08, I.iron); }
  for (const dz of [-0.16, 0.08]) b.box(x, y + 0.47, z + dz * s, 2, 0.07, 0.2, I.woodDark);
  for (const h of [0.66, 0.86]) b.box(x, y + h, z + s * 0.2, 2, 0.14, 0.06, I.woodDark);
  sh.cast([[x - 1, 0, z - 0.25], [x + 1, 0, z - 0.25], [x + 1, 0, z + 0.25], [x - 1, 0, z + 0.25]]); sh.cast([[x - 1, 0.1, z + 0.22 * s], [x + 1, 0.1, z + 0.22 * s], [x + 1, 0.92, z + 0.22 * s], [x - 1, 0.92, z + 0.22 * s]]);
}
export function archLetterBox(b: Batch, sh: ArchShade, x: number, z: number) {
  const I = ARCH_INK, y = CURB_H;
  b.cyl(x, y + 0.1, z, 0.34, 0.2, I.iron, 14); b.cyl(x, y + 0.85, z, 0.3, 1.3, I.post, 14); b.cyl(x, y + 1.54, z, 0.37, 0.09, I.post, 14); b.lathe("archDome", [[1, 0], [0.7, 0.6], [0, 1]], x, y + 1.58, z, 0.34, 0.14, I.post, 14);
  b.box(x - 0.27, y + 1.3, z, 0.1, 0.07, 0.32, I.iron); b.box(x - 0.27, y + 0.95, z, 0.09, 0.24, 0.24, I.chalk);
  sh.post(x, z, [[0, 0.68], [1.55, 0.66], [1.72, 0.3]]);
}
// ---- The whole street, and its light ----
export const ARCH_SHADE = new THREE.MeshBasicMaterial({ color: 0x1c2430, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
export const ARCH_TERRACE_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a };
export const ARCH_TERRACE_DOORS = [0x26362f, 0x5a2a28, 0x24324a], ARCH_TERRACE_ROOFS = [0x43484f, 0x4b5057, 0x3e4147], ARCH_TERRACE_CHALK = 0xe0d9c8, ARCH_TERRACE_YARD = 0x7b7564, ARCH_TERRACE_HEDGE = 0x4f5d48, ARCH_TERRACE_STONE = 0xb4ae9f;
export const ARCH_TERRACE_FRONT = 9.4;
// ---- The street ----
export type ArchTerrace = [type: string, wall: string, floors: number, w: number];
let archHouses = 0;   // (counts the houses drawn, so that each has a look of its own)
// Draws one house with its middle at x along the road, on the right (side 1) or the left (-1), its front `front` m from the road's middle.
export function archTerraceHouse(s: Batch, [type, wall, floors, w]: ArchTerrace, x: number, side: number, o: { front?: number; d?: number; ends?: Building["flank"]; done?: string[]; door?: number } = {}) {
  const m = s.mark(), h = (q: number) => hash2(++archHouses, 3, 11, q), a = side * x, model = Math.floor(h(2) * 1000), n0 = (o.front ?? ARCH_TERRACE_FRONT) - 9;
  const b: Building = { side: 0, a0: a - w / 2, a1: a + w / 2, n0, d: o.d ?? 9.6, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: ARCH_TERRACE_WALLS[wall], trim: ARCH_TERRACE_CHALK, accent: ARCH_TERRACE_DOORS[Math.floor(h(3) * 3)],
    roof: ARCH_TERRACE_ROOFS[Math.floor(h(4) * 3)], door: a + w * (o.door ?? 0.25), flank: o.ends ?? ["gap", "gap"], shop: 0, done: o.done ?? [], entry: type === "backrow" ? undefined : h(5) < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
  drawDesign(b, new Batch(), s, mulberry32(model));
  // (From the block side's frame, where the front is at z = 18 + n0 and faces -z, to its place.)
  s.transformFrom(m, side > 0 ? { ox: -9, oz: -9, rot: 0 } : { ox: 9, oz: 9, rot: Math.PI });
  return m;
}   // m/s, the truck; the little street's scale; how many times nearer the truck counts as
export const ARCH_GATE_DEEP = 6, ARCH_GATE_WIDE = 6.5, ARCH_GATE_HALF = 3, ARCH_GATE_SPRING = 3.5, ARCH_GATE_WHITE = 0xe0d9c8, ARCH_GATE_GLASS = 0x39434a;
// ---- The little street ----
// The gatehouse at full scale, its front at x = 0 and its middle at z = 0.
export function archGatehouse(b: Batch) {
  const D = ARCH_GATE_DEEP, W = ARCH_GATE_WIDE, H = ARCH_GATE_HALF, S = ARCH_GATE_SPRING, wall = 0x93503f, floor = 7.1, top = 10.4;
  for (const k of [-1, 1]) b.span(0, 0, Math.min(k * H, k * W), D, top, Math.max(k * H, k * W), wall);
  // (The arch stones overlap, so every other one stands a little further out. The uprights reach a little into the passage, clear of its walls' own planes. The same goes for the house's arch, archHouse.)
  const n = 20; for (let i = 0; i < n; i++) { const z0 = -H + 2 * H * i / n, z1 = -H + 2 * H * (i + 1) / n, r = Math.max(Math.abs(z0), Math.abs(z1)); b.span(0, S + Math.sqrt(Math.max(0, H * H - r * r)), z0, D, top, z1, wall); }
  for (const [x, o] of [[0, -1], [D, 1]] as const) {
    const box = (z0: number, z1: number, y0: number, y1: number, o0: number, o1: number, c: number) => b.span(Math.min(x + o * o0, x + o * o1), y0, z0, Math.max(x + o * o0, x + o * o1), y1, z1, c);
    const win = (z: number, y: number, w: number, h: number) => { box(z - w / 2 - 0.14, z + w / 2 + 0.14, y - 0.05, y + h + 0.14, 0, 0.05, ARCH_GATE_WHITE); box(z - w / 2, z + w / 2, y, y + h, 0.05, 0.09, ARCH_GATE_GLASS); box(z - 0.05, z + 0.05, y, y + h, 0.09, 0.15, ARCH_GATE_WHITE); box(z - w / 2, z + w / 2, y + h / 2 - 0.05, y + h / 2 + 0.05, 0.09, 0.15, ARCH_GATE_WHITE); box(z - w / 2 - 0.22, z + w / 2 + 0.22, y - 0.17, y - 0.02, 0, 0.18, ARCH_GATE_WHITE); };
    for (let i = 0; i < 15; i++) { const a = Math.PI * (i + 0.5) / 15, R = H + 0.27; b.boxR(x + o * (i % 2 ? 0.09 : 0.105), S + Math.sin(a) * R, Math.cos(a) * R, 0.5, 0.62, R * Math.PI / 15 * 1.06, i === 7 ? 0xf0e9da : i % 2 ? 0xcdc5b2 : ARCH_GATE_WHITE, Math.PI / 2 - a, 0, 0); }
    for (const k of [-1, 1]) { const z = k * (H + 0.27); for (let i = 0; i < 6; i++) { const e = i % 2 ? 0.27 : 0.4, m = z + (i % 2 ? 0 : k * 0.13); box(m - e - (k > 0 ? 0.04 : 0), m + e + (k < 0 ? 0.04 : 0), S * i / 6, S * (i + 1) / 6 - 0.03, -0.1, 0.32, i % 2 ? 0xcdc5b2 : ARCH_GATE_WHITE); } box(Math.min(k * H, k * W), Math.max(k * H, k * W), 0, 0.6, 0, 0.07, shade(wall, 0.7)); }
    box(-W, W, floor - 0.25, floor, 0, 0.12, ARCH_GATE_WHITE); for (const z of [-5, -2.5, 0, 2.5, 5]) win(z, floor + 0.65, 1.15, 1.85); win(o * 5, 1.2, 1.2, 1.95); win(-5, 4.6, 1.1, 1.5); win(5, 4.6, 1.1, 1.5);
    const d = -o * 5; box(d - 0.75, d + 0.75, 0, 2.95, 0, 0.1, ARCH_GATE_WHITE); box(d - 0.56, d + 0.56, 0, 2.7, 0.1, 0.16, 0x26362f);
  }
  b.span(-0.4, top, -W - 0.4, D + 0.4, top + 0.32, W + 0.4, ARCH_GATE_WHITE); const y = top + 0.32, up = 2.3; for (const [s, x0] of [[-1, -0.35], [1, D + 0.35]] as const) for (let i = 0; i < 4; i++) { const a = archMix(x0, D / 2, i / 4), c = archMix(x0, D / 2, (i + 1) / 4), u = y + up * i / 4, v = y + up * (i + 1) / 4, q = shade(0x4b5057, i % 2 ? 0.93 : 1.07), N: [number, number, number] = [s * up, D / 2, 0]; b.tri(a, u, -W, a, u, W, c, v, W, q, N); b.tri(a, u, -W, c, v, W, c, v, -W, q, N); }
  for (const k of [-1, 1]) { b.tri(-0.35, y, k * W, D + 0.35, y, k * W, D / 2, y + up, k * W, wall, [0, 0, k]); b.box(D / 2, y + up, k * (W - 0.55), 1.9, 2, 0.9, 0x86695a); b.box(D / 2, y + up + 1, k * (W - 0.55), 2.1, 0.16, 1.1, ARCH_GATE_WHITE); for (const x of [-0.6, 0, 0.6]) b.cyl(D / 2 + x, y + up + 1.35, k * (W - 0.55), 0.16, 0.6, 0x8d5f4c, 7); }
  b.box(D / 2, y + up, 0, 0.3, 0.16, 2 * W, 0x6d747c);
}
export const archSink = (o: THREE.Object3D) => o.traverse((m) => { if (!(m instanceof THREE.Mesh) || m instanceof THREE.BatchedMesh) return; const p = m.geometry.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + archFloor(p.getX(i))); });
export const ARCH_CUTS = (() => { const S: number[] = [], home = 2 * ARCH_LEG + ARCH_ARC; for (let x = ARCH_WEST; x < -4; x += 20) S.push(x - ARCH_WEST); S.push(-ARCH_WEST, ARCH_LIP - ARCH_WEST); for (let x = 3; x < ARCH_BX; x += 2) S.push(x - ARCH_WEST); const legs = [...S]; for (let i = 0; i <= 26; i++) S.push(ARCH_LEG + ARCH_ARC * i / 26); for (const s of legs) S.push(home - s); return S.sort((a, b) => a - b); })();
export function archGeo(pos: number[], nrm: number[], uv?: number[], ink?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (ink) g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3)); return g;
}
// The road that comes into the hollow is as wide as the town's own street, and draws in to the busy street's width on its way down, from x = 0 to where it bends.
// How far from the road's middle a point stands there that is `o` m from it in the busy street.
const archWider = (s: number) => 1 - archEase((s + ARCH_WEST) / ARCH_BX), ARCH_WIDE: [number, number][] = [[0, 0], [ARCH_ROAD, 6], [ARCH_ROAD + 0.3, 6.3], [ARCH_WALK, 9], [ARCH_FRONT, 9.4], [18, 18.8]];
export function archSpread(s: number, o: number): number {
  const k = s > ARCH_LEG ? 0 : archWider(s), a = Math.abs(o); if (k <= 0 || o < -ARCH_WALK - 0.01 || a >= 30) return o;
  let i = 0; while (i + 2 < ARCH_WIDE.length && a > ARCH_WIDE[i + 1][0]) i++; const [p, u] = ARCH_WIDE[i], [q, v] = ARCH_WIDE[i + 1];
  return archMix(o, Math.sign(o) * (a >= 18 ? 18.8 : u + (v - u) * (a - p) / (q - p)), k);
}
export function archStrip(o0: number, o1: number, y: number, size: number, dark = 1): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [];
  for (let i = 0; i + 1 < ARCH_CUTS.length; i++) { const s = ARCH_CUTS[i], e = ARCH_CUTS[i + 1], P = [[s, o0], [e, o0], [e, o1], [s, o1]]; for (const k of [0, 2, 1, 0, 3, 2]) { const [q, o0] = P[k], o = archSpread(q, o0), [x, z] = archRoad(q, o); pos.push(x, y, z); nrm.push(0, 1, 0); uv.push(o / size, q / size); ink.push(dark, dark, dark); } }
  return archGeo(pos, nrm, uv, ink);
}
// `back` is the houses that only the way in sees, and `across` those that close the road behind the truck, which stand where the marvel's street begins and so show only while the town does not.
export const ARCH_GRASS = 0x6a7558;
export interface ArchTown { root: THREE.Group; back: THREE.Object3D; across: THREE.Object3D; setts: THREE.Material; flags: THREE.Material; grass: THREE.MeshLambertMaterial }
export function* archTown(paint: MarvelMats): Generator<void, ArchTown, void> {
  archHouses = 0; const town = new THREE.Group(), back = new THREE.Group(), last = new THREE.Group(), G = CURB_H, A = ARCH_WEST, E = ARCH_END, Z = ARCH_BR * 2, R = ARCH_ROAD, W = ARCH_WALK, F = ARCH_FRONT, b = new Batch();
  const X: number[] = [A, -110, -70, -30, 0, ARCH_LIP]; for (let x = 3; x <= ARCH_UP; x += 2) X.push(x); X.push(E);
  const floors: number[][] = []; for (let i = 0; i + 1 < X.length; i++) { const p = X[i], q = X[i + 1]; if (q > ARCH_BX) floors.push([p, -120, q, 140, G]); else { const w = Math.abs(archSpread((p + q) / 2 - A, R)); for (const [u, v, y] of [[-120, -R, G], [-R, R, 0], [R, Z - w, G], [Z - w, Z + w, 0], [Z + w, 140, G]]) floors.push([p, u, q, v, y]); } }
  const sh = new ArchShade(floors), setts = archPavedMat(archPaving(12, 8, 3, 46), 0x6b6b69), flags = archPavedMat(archPaving(4, 4, 3, 34), 0xb0ab9b), lay = (g: THREE.BufferGeometry, m: THREE.Material) => town.add(new THREE.Mesh(g, m));
  const plain = (color: number) => new THREE.MeshLambertMaterial({ color }), grass = plain(ARCH_GRASS), kerb = plain(0xc0baa9), GR = G - 0.01;
  lay(archStrip(-R + 0.4, R - 0.4, 0, 6), setts);
  for (const k of [-1, 1]) { const strip = (u: number, v: number, y: number, size: number, q = 1) => archStrip(Math.min(k * u, k * v), Math.max(k * u, k * v), y, size, q); lay(strip(R - 0.4, R, 0, 6, 0.72), setts); lay(strip(R + 0.28, k > 0 ? F : W, G, 5.4), flags); lay(strip(R, R + 0.3, G + 0.005, 1), kerb); }
  lay(archStrip(-ARCH_BR, -W, GR, 1), grass); for (const [u, v] of [[F, 18], [18, 30], [30, 48], [48, 72], [72, 110]]) lay(archStrip(u, v, GR, 1), grass);
  { const pos: number[] = [], nrm: number[] = []; for (const k of [-1, 1]) for (let i = 0; i + 1 < ARCH_CUTS.length; i++) { const [x0, z0] = archRoad(ARCH_CUTS[i], archSpread(ARCH_CUTS[i], k * R)), [x1, z1] = archRoad(ARCH_CUTS[i + 1], archSpread(ARCH_CUTS[i + 1], k * R)), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1; for (const [x, y, z] of [[x0, 0, z0], [x1, 0, z1], [x1, G, z1], [x0, 0, z0], [x1, G, z1], [x0, G, z0]]) { pos.push(x, y, z); nrm.push(k * dz / l, 0, -k * dx / l); } } lay(archGeo(pos, nrm), new THREE.MeshLambertMaterial({ color: 0xa9a393, side: THREE.DoubleSide })); }
  yield;
  const near = new Batch(), sides = new Batch(), behind = new Batch(), across = new Batch(), turned = (n: number) => [...ARCH_ROW.slice(n), ...ARCH_ROW.slice(0, n)];
  yield* archRow(near, turned(4), 0, -F, ARCH_HX1, -F, "+z", { ends: ["gap", "party"] }); yield;
  yield* archRow(near, turned(5), ARCH_HX0, -F, A, -F, "+z"); yield;
  yield* archRow(near, turned(7), 0, Z + F + 0.8, A, Z + F + 0.8, "-z"); yield;
  yield* archRow(near, ARCH_BACK_ROW, -11, Z + 34, A, Z + 34, "-z", { d: 9, done: ["far"] }); yield;
  yield* archRow(behind, ARCH_BACK_ROW, -11, -34, A, -34, "+z", { d: 9, done: ["far"] }); yield;
  yield* archRow(behind, turned(3), 0, -21, 0, -90, "+x"); yield;
  yield* archRow(near, turned(5), 0, Z + 21, 0, Z + 90, "+x"); yield;
  yield* archRow(sides, turned(1), E, -100, E, 120, "-x"); yield;
  yield* archRow(across, ARCH_ROW, A + 6, -50, A + 6, 70, "+x"); yield;
  archCast(sh, [[A, 0, Z + F + 0.8], [A, 8, Z + F + 0.8], [0, 8, Z + F + 0.8], [0, 0, Z + F + 0.8]]);
  const put = (s: number, o: number, tree: boolean) => { const [x, z] = archRoad(s, archSpread(s, o)); tree ? archTree(b, sh, x, z, 6.4, 0.62, 0.35) : archLamp(b, sh, x, z); };
  for (let i = 0; i < 42; i++) { if (i % 6 === 5) yield; const s = 6 + i * 10.6, home = s > ARCH_LEG + ARCH_ARC, x = archRoad(s, 0)[0]; if (home && (x > -14 && x < 12 || Math.abs(x - ARCH_AX) < 3) || s >= 2 * ARCH_LEG + ARCH_ARC - 4) continue; put(s, W - 1.1, i % 2 === 0); }
  yield; for (let x = -140; x < -12; x += 13) archTree(b, sh, x, ARCH_BR, 6.8, 0.62, 0.35); yield;
  for (const [x, z] of [[-3.6, -5.7], [-17, 5.7], [-28, 5.7], [-39, 5.7], [-50.6, 5.7]]) archLamp(b, sh, x, z); archLetterBox(b, sh, -9.7, -5.8); archBench(b, sh, -13, 7.4); archBench(b, sh, -19, 7.4);
  yield;
  for (let i = 0; i < 26; i++) { if (i % 6 === 5) yield; const x = 6 + hash2(i, 1) * 80, z = i % 2 ? Z + 18 + hash2(i, 2) * 50 : -16 - hash2(i, 2) * 50; archTree(b, sh, x, z, 6.5 + 2 * hash2(i, 3), 0.66, 0.35); } for (const z of [-4, 6, 17, 29]) archTree(b, sh, 72 + (z & 3) * 2, z, 7.4, 0.66, 0.35);
  const end = W - 0.2; archCast(sh, [[0, 0, -end], [0.5, 1.35, -end], [1, 0, -end], [0, 0, end], [0.5, 1.35, end], [1, 0, end]]);
  yield; town.add(b.build(paint.solid, 0)!); yield; town.add(sh.build()); yield; for (const q of [near, sides]) { town.add(q.build(paint.facade)!); yield; } for (const m of town.children) { archSink(m); yield; } back.add(behind.build(paint.facade)!); yield; last.add(across.build(paint.facade)!); town.add(back, last); return { root: town, back, across: last, setts, flags, grass };
}
// The gatehouse and the terrace on each side of it, across the road.
export function* archLittle(paint: MarvelMats): Generator<void, THREE.Group, void> {
  const root = new THREE.Group(), gate = new Batch(), row = new Batch(), far = (ARCH_WALK - 0.2) / ARCH_S; archGatehouse(gate); yield;
  for (const k of [-1, 1]) yield* archRow(row, k > 0 ? ARCH_ROW : [...ARCH_ROW].reverse(), 0, k * 6.5, 0, k * far, "-x", { d: 6.4, ends: ["party", "gap"] });
  for (const [b, m] of [[gate, paint.solid], [row, paint.facade]] as const) { const e = b.build(m)!; e.geometry.scale(ARCH_S, ARCH_S, ARCH_S); e.frustumCulled = false; root.add(e); yield; } return root;
}
// ---- The house with an arch in its foot ----
// An ordinary house between ARCH_HX0 and ARCH_HX1, as deep as the passage, with a front door of ordinary size beside the arch and a dropped kerb before it.
export const ARCH_HX0 = ARCH_AX - 4.9, ARCH_HX1 = ARCH_AX + 1.5;
export function archHouse(paint: MarvelMats, setts: THREE.Material): THREE.Group {
  const root = new THREE.Group(), b = new Batch(), G = CURB_H, x0 = ARCH_HX0, x1 = ARCH_HX1, f = -ARCH_FRONT, r = ARCH_STREET, wall = 0x8f5444, white = 0xe0d9c8, stone = 0xcdc5b2, c = ARCH_AX, H = 3 * ARCH_S, S = 3.5 * ARCH_S, top = 8.6;
  b.span(x0, G, r, c - H, top, f, wall); b.span(c + H, G, r, x1, top, f, wall);
  const n = 20; for (let i = 0; i < n; i++) { const a = -H + 2 * H * i / n, e = -H + 2 * H * (i + 1) / n, q = i === n / 2 - 1 || i === n / 2 ? 0 : Math.min(Math.abs(a), Math.abs(e)); b.span(c + a, G + S + Math.sqrt(Math.max(0, H * H - q * q)), r, c + e, top, f, wall); }
  // (The arch's under side is one smooth curve a little inside the strips.)
  for (let i = 0; i < 24; i++) { const p = (k: number): [number, number] => { const a = Math.PI * k / 24; return [c + Math.cos(a) * (H - 0.012), G + S - 0.01 + Math.sin(a) * (H - 0.012)]; }, [xa, ya] = p(i), [xb, yb] = p(i + 1), N: [number, number, number] = [c - (xa + xb) / 2, G + S - (ya + yb) / 2, 0]; b.tri(xa, ya, r, xb, yb, r, xb, yb, f, wall, N); b.tri(xa, ya, r, xb, yb, f, xa, ya, f, wall, N); }
  const box = (u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, ink: number) => b.span(u0, G + y0, f + o0, u1, G + y1, f + o1, ink);
  const win = (u: number, y: number, w: number, h: number) => { box(u - w / 2 - 0.12, u + w / 2 + 0.12, y - 0.05, y + h + 0.16, 0, 0.05, white); box(u - w / 2, u + w / 2, y, y + h, 0.05, 0.08, 0x39434a); box(u - 0.03, u + 0.03, y, y + h, 0.08, 0.12, white); box(u - w / 2, u + w / 2, y + h / 2 - 0.03, y + h / 2 + 0.03, 0.08, 0.12, white); box(u - w / 2 - 0.2, u + w / 2 + 0.2, y - 0.16, y - 0.02, 0, 0.16, white); };
  const door = c - 2.7; box(door - 0.72, door + 0.72, 0, 2.95, 0, 0.12, white); box(door - 0.5, door + 0.5, 0, 2.3, 0.12, 0.17, 0x2c4a3c); box(door - 0.5, door + 0.5, 2.36, 2.78, 0.12, 0.17, 0x39434a); box(door + 0.32, door + 0.4, 1.02, 1.1, 0.17, 0.24, 0xc8a84a); for (const [y0, y1] of [[0.2, 0.95], [1.2, 2.1]]) for (const k of [-0.23, 0.23]) box(door + k - 0.16, door + k + 0.16, y0, y1, 0.17, 0.19, 0x385c4b); box(door - 0.85, door + 0.85, 2.95, 3.1, 0, 0.35, white);
  win(c, 1.75, 1.05, 1.35); for (const u of [c - 3.8, c - 1.7, c + 0.4]) { win(u, 4.1, 1.05, 1.75); win(u, 6.6, 1, 1.35); } win(c - 4.35, 1.05, 0.5, 1.8); box(x0, x1, 3.45, 3.7, 0, 0.1, white);
  for (const [u0, u1] of [[x0, door - 0.72], [door + 0.72, c - H - 0.15], [c + H + 0.15, x1]]) box(u0, u1, 0, 0.45, 0, 0.05, shade(wall, 0.72));
  for (let i = 0; i < 11; i++) { const a = Math.PI * (i + 0.5) / 11, R = H + 0.07; b.boxR(c + Math.cos(a) * R, G + S + Math.sin(a) * R, f + (i % 2 ? 0.02 : 0.027), 0.2, R * Math.PI / 11 * 1.05, 0.1, i === 5 ? 0xf0e9da : i % 2 ? stone : white, 0, 0, a); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const u = c + k * (H + 0.07), e = i % 2 ? 0.07 : 0.1; box(u - 0.07 - (k < 0 ? e - 0.07 : 0.03), u + 0.07 + (k > 0 ? e - 0.07 : 0.03), S * i / 4, S * (i + 1) / 4 - 0.01, -0.02, 0.07, i % 2 ? stone : white); }
  box(x0, x1, top - G, top - G + 0.3, -ARCH_DEEP, 0.35, white); b.span(x0, top + 0.3, r, x1, top + 1, f, shade(wall, 0.9)); for (const u of [x0 + 0.6, x1 - 0.6]) b.box(u, top + 1.6, r + 0.5, 0.9, 1.4, 0.7, wall);
  root.add(b.build(paint.solid)!);
  // The way in: a ramp up to the kerb, and a strip of setts over the pavement and through the passage.
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [], w = 0.62, Q = [-ARCH_RAMP0, -ARCH_ROAD, -ARCH_ROAD - 0.3, -ARCH_FRONT, ARCH_STREET - 0.02];
  for (let i = 0; i + 1 < Q.length; i++) for (const [x, z] of [[c - w, Q[i]], [c + w, Q[i]], [c + w, Q[i + 1]], [c - w, Q[i]], [c + w, Q[i + 1]], [c - w, Q[i + 1]]]) { pos.push(x, archWayY(x, z) + 0.008, z); nrm.push(0, 1, 0); uv.push(x / 2.4, z / 2.4); ink.push(1.15, 1.15, 1.15); }
  for (const k of [-1, 1]) for (const [y, z] of [[0, -ARCH_RAMP0], [G, -ARCH_ROAD], [0, -ARCH_ROAD]]) { pos.push(c + k * w, y, z); nrm.push(k, 0, 0); uv.push(z / 2.4, y / 2.4); ink.push(0.8, 0.8, 0.8); }
  const m = (setts as THREE.MeshLambertMaterial).clone(); m.onBeforeCompile = setts.onBeforeCompile; m.customProgramCacheKey = setts.customProgramCacheKey; m.side = THREE.DoubleSide; root.add(new THREE.Mesh(archGeo(pos, nrm, uv, ink), m)); return root;
}
// The shadow of a box-shaped thing that turns: `P` are its corners [x, y, z] in its own frame.
export const archThrown = (P: number[][], yaw: number) => { const c = Math.cos(yaw), n = Math.sin(yaw), cx = ARCH_CAST[0] * c - ARCH_CAST[1] * n, cz = ARCH_CAST[0] * n + ARCH_CAST[1] * c; return archHull(P.map(([x, y, z]) => [x + cx * y, z + cz * y])); };
export function archShadow(P: number[][]) {
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(P.length * 9), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", at); const mesh = new THREE.Mesh(g, ARCH_SHADE); mesh.frustumCulled = false; mesh.renderOrder = 1;
  return { mesh, turn(yaw: number) { const H = archThrown(P, yaw); let i = 0; for (let k = 1; k + 1 < H.length; k++) for (const q of [H[0], H[k + 1], H[k]]) at.setXYZ(i++, q[0], 0.03, q[1]); g.setDrawRange(0, i); at.needsUpdate = true; } };
}
export const archBox = (x0: number, x1: number, y0: number, y1: number, w: number) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [-w, w].map((z) => [x, y, z])));
export const ARCH_CORNERS = [...archBox(-1.7, 3.2, 0.3, 3.25, 1.15), ...archBox(3.2, 5.1, 0.3, 2.75, 1.05)];

// ---- The street behind the little arch ----
// The rest of the marvel's own street, in the marvel's frame: as wide as the town's, from the passage's end at ARCH_X to the junction.
export function* archAfter(paint: MarvelMats, { setts, flags, grass }: ArchTown): Generator<void, THREE.Group, void> {
  const root = new THREE.Group(), x0 = ARCH_X, x1 = MARVEL_ARCH_WAY.length - MARVEL_MOUTH, G = CURB_H, b = new Batch(), turned = (n: number) => [...ARCH_ROW.slice(n), ...ARCH_ROW.slice(0, n)];
  const road = archPaved(archCut([[x0, -5.55, x1, 5.55, 0], [x0, -6, x1, -5.55, 0, 0, 0.72], [x0, 5.55, x1, 6, 0, 0, 0.72]]), 6, setts), walks = archPaved(archCut([[x0, 6.3, x1, 9.4, G], [x0, -9.4, x1, -6.3, G]]), 5.4, flags); root.add(road, walks, archPaved(archCut([[x0, 9.4, x1, 60, G - 0.02], [x0, -60, x1, -9.4, G - 0.02]]), 1, grass));
  for (const k of [-1, 1]) {
    b.span(x0, -0.2, Math.min(k * 6, k * 6.3), x1, G + 0.005, Math.max(k * 6, k * 6.3), 0xc0baa9);
    const row = new Batch(); yield* archRow(row, turned(k > 0 ? 2 : 8), x0, k * 9.4, x1, k * 9.4, k > 0 ? "-z" : "+z", { ends: ["gap", "gap"] }); root.add(row.build(paint.facade)!); yield;
  }
  const sh = new ArchShade([[x0, -60, x1, -6, G], [x0, -6, x1, 6, 0], [x0, 6, x1, 60, G]]);
  for (let i = 0, x = x0 + 9; x < x1 - 4; i++, x += 10) for (const k of [-1, 1]) if (i % 2) archTree(b, sh, x, k * 6.75, 7, 0.66, 0.35); else archLamp(b, sh, x, k * 6.75);
  archCast(sh, [[x0, 0, 9.4], [x0, 8, 9.4], [x1, 8, 9.4], [x1, 0, 9.4]]);
  root.add(b.build(paint.solid, 0)!, sh.build()); yield; return root;
}
