// What the marvels of the camera's view share (marvel-bridge.ts, marvel-lying.ts, marvel-sizes.ts, marvel-wall.ts, marvel-short.ts, marvel-hidden.ts,
// marvel-shade.ts and marvel-hands.ts): houses and streets of the Rows, planting, people, paving, shadows on level ground, camera moves through keys,
// and materials whose haze goes by a distance other than their own.
import * as THREE from "three@0.187.0";
import type { MarvelMats, MarvelSky } from "./marvel-show.ts";
import type { Building } from "../streetbuild.ts";
import type { MarvelPose } from "./marvels.ts";
import type { MvPath } from "./marvel-view-way.ts";
import type { Flank } from "../streetbuild.ts";
import { applyLampLight, LAMP_SITES, PoolBuilder } from "../atmosphere.ts";
import { SNOW } from "../climate.ts";
import { lerpColor } from "../colour.ts";
import { DC } from "../decor.ts";
import { Batch } from "../geom.ts";
import { CURB_H, LOT_TOP } from "../grid.ts";
import { CS, CT, setCityStyle } from "../palette.ts";
import { hash2, mulberry32 } from "../rng.ts";
import { drawDesign } from "../streetbuild.ts";
import { ENTRY } from "../streetdoors.ts";
import { STYLES } from "../styles.ts";
import { drawBackRows, drawLots, drawPavement, drawPlanting, drawRoad, drawTerrace } from "./marvel-street.ts";
import { mvKeys } from "./marvel-view-way.ts";
import { surrealGround } from "./surreal-walls.ts";

// ---- Movement ----
export const mvClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mvMix = (a: number, b: number, u: number) => a + (b - a) * u;
// A value through keys in the order of their times, on a smooth curve that does not overshoot them (a monotone cubic).
export const mvThrough = <K extends { t: number }>(keys: readonly K[], t: number, get: (k: K) => number): number => mvKeys(keys.map((k) => [k.t, get(k)]), t);
// A camera's place in a move: its eye, the point it looks at, and its field of view.
export interface MvKey { t: number; off: readonly [number, number, number]; at: readonly [number, number, number]; fov: number }
export const mvKeyed = (keys: readonly MvKey[], t: number, what: "off" | "at", out: THREE.Vector3) =>
  out.set(mvThrough(keys, t, (k) => k[what][0]), mvThrough(keys, t, (k) => k[what][1]), mvThrough(keys, t, (k) => k[what][2]));

// The values of keys [t, ...values] at `t`, on a smooth curve through them.
export function mvCurve(keys: readonly (readonly number[])[], t: number): number[] {
  let i = 0; while (i + 2 < keys.length && t > keys[i + 1][0]) i++;
  const p = keys[i], q = keys[i + 1], h = q[0] - p[0], u = mvClamp((t - p[0]) / h), a = keys[Math.max(0, i - 1)], c = keys[Math.min(keys.length - 1, i + 2)], U = u * u, V = U * u;
  return p.slice(1).map((v, j) => { const w = q[j + 1], m0 = (w - a[j + 1]) / (q[0] - a[0]) * h, m1 = (c[j + 1] - v) / (c[0] - p[0]) * h; return (2 * V - 3 * U + 1) * v + (V - 2 * U + u) * m0 + (3 * U - 2 * V) * w + (V - U) * m1; });
}

// ---- Colour ----
const mvSnowy = () => !!DC.plan?.climate?.snowCover;
// The colour of a level surface that snow lies on. (Roads are cleared of it.)
export const mvLevel = (color: number) => mvSnowy() ? lerpColor(color, SNOW, 0.8) : color;
// Lays snow on what `b` holds from vertex `from` on, wherever it faces up and is higher than `over`.
function mvSnowOn(b: Batch, from: number, over: number) {
  if (!mvSnowy()) return;
  const { pos, nrm, col } = b.view(), snow = new THREE.Color(SNOW);
  for (let o = from * 3; o < pos.length; o += 3) if (nrm[o + 1] > 0.5 && pos[o + 1] > over) [snow.r, snow.g, snow.b].forEach((v, k) => { col[o + k] += (v - col[o + k]) * 0.8; });
}
export const MV_INK = { road: 0x6b6b69, gutter: 0x535351, flag: 0xb0ab9b, kerb: 0xc0baa9, lot: 0x6d6b5a, grass: 0x667257, soil: 0x4b443a, leaf: 0x5d6a50, leafDark: 0x4f5d48, rim: 0x78836a, bark: 0x38352d, iron: 0x2b3034, glass: 0xd8d2bc };

// ---- Materials ----
// A material like `from`, whose haze goes by a pixel's distance divided by `haze.value`. A part of a set that is drawn at another scale is hazed by it as
// it would be at its plain scale, so its haze does not tell how far off it is. All of them share one program for each material they are made from.
export function mvHazed(from: THREE.Material, haze: { value: number }): THREE.Material {
  const m = from.clone();
  m.onBeforeCompile = (sh, r) => {
    from.onBeforeCompile(sh, r); sh.uniforms.uMvHaze = haze;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "uniform float uMvHaze;\n#include <common>").replace(/\}\s*$/, "#ifdef USE_FOG\nvFogDepth /= uMvHaze;\n#endif\n}");
  };
  m.customProgramCacheKey = () => from.customProgramCacheKey() + "|mvhaze";
  return m;
}
// The road's setts and the pavement's flagstones, lit by the lamps and the headlights as the town's ground is. They are made once, for all the marvels.
let MV_PAVING: { setts: THREE.Material; flags: THREE.Material } | null = null;
function mvPaving() {
  const make = (map: THREE.Texture, color: number) => { const m = new THREE.MeshLambertMaterial({ map, color, vertexColors: true }); applyLampLight(m); return m; };
  return MV_PAVING ??= { setts: make(mvPavingPicture(12, 8, 3, 46), MV_INK.road), flags: make(mvPavingPicture(4, 4, 3, 34), MV_INK.flag) };
}
// What the parts of a set that share a haze are drawn with, and that haze (mvHazed).
export interface MvInks { solid: THREE.Material; facade: THREE.Material; ground: THREE.Material; setts: THREE.Material; flags: THREE.Material; haze: { value: number } }
export function mvInks(mats: MarvelMats): MvInks {
  const haze = { value: 1 }, { setts, flags } = mvPaving();
  return { solid: mvHazed(mats.solid, haze), facade: mvHazed(mats.facade, haze), ground: mvHazed(surrealGround(), haze), setts: mvHazed(setts, haze), flags: mvHazed(flags, haze), haze };
}

// Shadows on level ground, thrown the way the sun of the marvels stands: a point y over the ground throws its shadow this far along x and z for each metre of y.
export const MV_CAST = [1.3, -0.27] as const;
export const mvShadeMaterial = () => new THREE.MeshBasicMaterial({ color: 0x1c2430, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
export function mvHull(P: readonly (readonly number[])[]): (readonly number[])[] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: readonly number[], a: readonly number[], b: readonly number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (Q: (readonly number[])[]) => { const H: (readonly number[])[] = []; for (const p of Q) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}
export class MvShades {
  private pos: number[] = [];
  // Adds the shadow that a thing throws on ground at height `y`: the hull of its points [x, height over the ground, z], thrown along the ground.
  cast(P: readonly (readonly number[])[], y: number) {
    const H = mvHull(P.map(([a, b, c]) => [a + MV_CAST[0] * b, c + MV_CAST[1] * b]));
    for (let i = 1; i + 1 < H.length; i++) for (const q of [H[0], H[i + 1], H[i]]) this.pos.push(q[0], y + 0.02, q[1]);
  }
  build(material: THREE.Material): THREE.Mesh | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    const m = new THREE.Mesh(g, material); m.renderOrder = 1; return m;
  }
}

// The shadow that a box truck of ordinary size throws on the level road under it.
export class MvTruckShade {
  readonly material = mvShadeMaterial(); readonly mesh: THREE.Mesh;
  constructor() { const s = new MvShades(); s.cast([-1.7, 5].flatMap((x) => [-1.2, 1.2].flatMap((z) => [[x, 0.5, z], [x, x > 0 ? 2.6 : 3.7, z]])).concat([[3.2, 3.7, -1.2], [3.2, 3.7, 1.2]]), 0.01); this.mesh = s.build(this.material)!; }
  // Puts it under the truck, in a set that stands `from` along the street. (It keeps to the sun's direction, since a truck here turns by a few degrees at the most.)
  put(truck: MarvelPose, from: number, dark: number) { this.mesh.position.set(truck.x - from, truck.y, truck.z); this.material.opacity = dark; this.mesh.visible = dark > 0.01; }
}

// ---- Houses ----
const MV_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a }, MV_DOORS = [0x26362f, 0x5a2a28, 0x2f333a], MV_ROOFS = [0x43484f, 0x4b5057, 0x3e4147];
// A house by its type (src_world/designs/), its wall (a letter of MV_WALLS), its storeys and its width (m).
export type MvHouse = readonly [type: string, wall: string, floors: number, w: number];
export const MV_ROW: readonly MvHouse[] = [
  ["plainterrace", "r", 3, 6.2], ["lowhouse", "w", 2, 7], ["crowstepgable", "p", 3, 6.4], ["leadmansard", "b", 3, 7.4], ["plainterrace", "o", 3, 6], ["orielhouse", "r", 3, 6.6],
  ["lowhouse", "b", 2, 6.8], ["crowstepgable", "u", 3, 6.4], ["plainterrace", "w", 3, 6.2], ["leadmansard", "p", 3, 7.2], ["lowhouse", "o", 2, 6.6], ["plainterrace", "u", 3, 6],
];
export const MV_HOUSE_D = 9.6;   // m: how deep a house is
// What a house may be given besides: its depth, how far its door is along its front, and its model with its door's and its roof's colours, which `pick` chooses otherwise.
export interface MvDetail { d?: number; door?: number; design?: readonly [model: number, accent: number, roof: number] }
// Draws a house whose front has its middle at (x, z) and faces the way (nx, nz).
export function mvHouse(s: Batch, [type, wall, floors, w]: MvHouse, x: number, z: number, nx: number, nz: number, pick: number, ends: Building["flank"] = ["party", "party"], { d = MV_HOUSE_D, door = 0.25, design }: MvDetail = {}) {
  const from = s.mark(), h = (q: number) => hash2(pick, 5, 13, q), model = design?.[0] ?? Math.floor(h(2) * 1000), back = type === "backrow", rot = Math.atan2(-nx, -nz), c = Math.cos(rot), k = Math.sin(rot);
  const b: Building = {
    side: 0, a0: -w / 2, a1: w / 2, n0: 0, d, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: MV_WALLS[wall], trim: 0xe0d9c8, accent: design?.[1] ?? MV_DOORS[Math.floor(h(3) * 3)],
    roof: mvLevel(design?.[2] ?? MV_ROOFS[Math.floor(h(4) * 3)]), door: w * door, flank: ends, shop: 0, done: back ? ["far"] : [], entry: back ? undefined : h(5) < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35],
  };
  // (A house is drawn in the Rows' own style, whatever the city that is being built is.)
  const style = CS, build = CT; setCityStyle(STYLES.victorian, null); drawDesign(b, new Batch(), s, mulberry32(model)); setCityStyle(style, build);
  s.transformFrom(from, { ox: x - c * 9 - k * 18, oz: z + k * 9 - c * 18, rot });
}
// A house for the distance: its walls, a ridged roof and a chimney, with nothing on them. Its front has its middle at (x, z) and faces along z, or along x with `turned`.
export function mvFarHouse(s: Batch, x: number, y: number, z: number, wall: string, floors: number, w: number, turned: boolean, pick: number, d = MV_HOUSE_D) {
  const h = floors * 3.1 + 0.4, r = 2.4, ink = MV_WALLS[wall], roof = mvLevel(MV_ROOFS[Math.floor(hash2(pick, 4) * 3)]), at = (a: number, u: number, n: number) => turned ? [x + n, y + u, z + a] as const : [x + a, y + u, z + n] as const;
  const quad = (p: readonly number[], q: readonly number[], c: readonly number[], e: readonly number[], color: number, face: readonly [number, number, number]) => { s.tri(p[0], p[1], p[2], q[0], q[1], q[2], c[0], c[1], c[2], color, face); s.tri(p[0], p[1], p[2], c[0], c[1], c[2], e[0], e[1], e[2], color, face); };
  const out = (a: number, u: number, n: number): [number, number, number] => turned ? [n, u, a] : [a, u, n];
  for (const k of [-1, 1]) {
    quad(at(-w / 2, 0, k * d / 2), at(w / 2, 0, k * d / 2), at(w / 2, h, k * d / 2), at(-w / 2, h, k * d / 2), ink, out(0, 0, k)); quad(at(-w / 2, h, k * d / 2), at(w / 2, h, k * d / 2), at(w / 2, h + r, 0), at(-w / 2, h + r, 0), roof, out(0, 1, k));
    quad(at(k * w / 2, 0, -d / 2), at(k * w / 2, 0, d / 2), at(k * w / 2, h, d / 2), at(k * w / 2, h, -d / 2), ink, out(k, 0, 0)); const [a, b, c] = [at(k * w / 2, h, -d / 2), at(k * w / 2, h, d / 2), at(k * w / 2, h + r, 0)]; s.tri(...a, ...b, ...c, ink, out(k, 0, 0));
  }
  const [cx, , cz] = at(w / 2 - 0.5, 0, 0); s.boxTop(cx, y + h + r, cz, 0.9, 1.6, 0.9, 0x7a5548);
}
// A row of houses along x from x0 to x1, their fronts at z and facing the way `face` (1 or -1) along z. The last one's width is what is left.
export function mvRow(s: Batch, x0: number, x1: number, z: number, face: number, seed: number, list: readonly MvHouse[] = MV_ROW) {
  const n = Math.max(1, Math.round((x1 - x0) / 6.6)), rows = Array.from({ length: n }, (_, i) => list[Math.floor(hash2(seed, i >> 1, 71) * list.length + i * 5) % list.length]), k = (x1 - x0) / rows.reduce((a, h) => a + h[3], 0);
  let x = x0; rows.forEach(([type, wall, floors, w], i) => { const W = w * k; mvHouse(s, [type, wall, floors, W], x + W / 2, z, 0, face, seed * 97 + i, [i ? "party" : "gap", i < n - 1 ? "party" : "gap"]); x += W; });
}

// ---- The ground ----
// A flat rectangle at height y, cut into lengths so that no triangle is very long.
export function mvFlat(b: Batch, x0: number, z0: number, x1: number, z1: number, y: number, ink: number, step = 40) {
  for (let x = x0; x < x1 - 1e-6; x += step) for (let z = z0; z < z1 - 1e-6; z += step) { const p = Math.min(x1, x + step), q = Math.min(z1, z + step); b.tri(x, y, z, p, y, z, p, y, q, ink); b.tri(x, y, z, p, y, q, x, y, q, ink); }
}
// Paving as a small repeating picture: courses of stones `n` to a course, every other course shifted by half a stone, each stone a tone of its own.
function mvPavingPicture(rows: number, n: number, joint: number, spread: number): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, col = Math.floor(u) % n, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n, o = (j * N + i) * 4;
    D[o] = D[o + 1] = D[o + 2] = fj < joint || fi < joint ? 176 : 255 - spread * hash2(row + 3, col + 7); D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
const MV_PAVED = { setts: 6, flags: 6 } as const, MV_PIECE = 50;   // m: how wide each paving's picture is, and the longest piece of paving
// Level pieces of paving in one mesh, [x0, z0, x1, z1, y, turn, shade] each. The courses run across x, or across z with `turn`, and `shade` darkens a piece (1 if unset).
export function mvPaved(rects: readonly (readonly number[])[], kind: "setts" | "flags"): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], size = MV_PAVED[kind], ink: number[] = [], bare = new THREE.Color(MV_INK.flag), white = new THREE.Color(kind === "flags" ? mvLevel(MV_INK.flag) : MV_INK.flag);   // (snow lies on the pavements, and the roads are cleared)
  for (const [x0, z0, x1, z1, y, turn = 0, k = 1] of rects) for (let a = x0; a < x1 - 1e-6; a += MV_PIECE) for (let b = z0; b < z1 - 1e-6; b += MV_PIECE) {
    const c = Math.min(x1, a + MV_PIECE), d = Math.min(z1, b + MV_PIECE);
    for (const [x, z] of [[a, b], [a, d], [c, d], [a, b], [c, d], [c, b]]) { pos.push(x, y, z); nrm.push(0, 1, 0); ink.push(white.r / bare.r * k, white.g / bare.g * k, white.b / bare.b * k); uv.push(...(turn ? [x / size, z / size] : [z / size, x / size])); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
  return g;
}
// A paved strip along a road from `a0` to `a1` metres of it, `half` m to each side, which may change along it.
export function mvStrip(road: MvPath, a0: number, a1: number, half: number | ((a: number) => number), y: number, kind: "setts" | "flags"): THREE.BufferGeometry {
  const n = Math.ceil((a1 - a0) / 1.5), pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [], bare = new THREE.Color(MV_INK.flag), white = new THREE.Color(kind === "flags" ? mvLevel(MV_INK.flag) : MV_INK.flag);
  const row = Array.from({ length: n + 1 }, (_, i) => { const a = mvMix(a0, a1, i / n), q = road.at(a), w = typeof half === "number" ? half : half(a); return { a, w, x: q.x, z: q.z, rx: Math.sin(q.yaw) * w, rz: Math.cos(q.yaw) * w }; });
  for (let i = 0; i < n; i++) for (const [j, k] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) { const q = row[j]; pos.push(q.x + q.rx * k, y, q.z + q.rz * k); nrm.push(0, 1, 0); uv.push(k * q.w / MV_PAVED[kind], q.a / MV_PAVED[kind]); ink.push(white.r / bare.r, white.g / bare.g, white.b / bare.b); }
  const g = new THREE.BufferGeometry(); for (const [name, A, m] of [["position", pos, 3], ["normal", nrm, 3], ["uv", uv, 2], ["color", ink, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(A, m)); return g;
}

// ---- What stands on the pavements ----
// A leaf's half width at t of its height, from 0 at the stalk to 1 at the tip.
const mvLeafWide = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2);
const MV_LEAF = { thick: 0.34, fold: 0.2, trunk: 0.29, wide: 0.66 };   // m through the leaf, how far each half bends back per metre, the trunk's share of the height, and the leaf's width against its height
// A tree: one leaf on its stalk, `h` high in all, which faces back along the road and `turn` (rad) towards its middle. It stands on ground at height `y`.
export function mvTree(b: Batch, x: number, y: number, z: number, h: number, turn = 0.35, seg = 12) {
  const s = Math.sign(z) || 1, I = MV_INK, N = [-Math.cos(turn), -s * Math.sin(turn)], A = [-N[1], N[0]], T = MV_LEAF.thick, y0 = h * MV_LEAF.trunk, H = h - y0, half = H * MV_LEAF.wide / 2;
  // A point u across the leaf, v up it and d out of its middle, on either half's plane.
  const at = (u: number, v: number, d: number) => { const e = d - MV_LEAF.fold * Math.abs(u); return [x + A[0] * u + N[0] * e, y + v, z + A[1] * u + N[1] * e]; };
  const four = (p: number[], q: number[], r: number[], t: number[], ink: number, f: [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], ink, f); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], ink, f); };
  const front: [number, number, number] = [N[0], 0, N[1]], back: [number, number, number] = [-N[0], 0, -N[1]];
  for (let i = 0; i < seg; i++) {
    const a = i / seg, c = (i + 1) / seg, ya = y0 + a * H, yc = y0 + c * H, ua = mvLeafWide(a) * half, uc = mvLeafWide(c) * half;
    for (const k of [-1, 1]) {
      const ink = k === 1 ? I.leaf : I.leafDark, side: [number, number, number] = [A[0] * k, a < 0.4 ? -0.6 : 0.6, A[1] * k];
      four(at(0, ya, T / 2), at(k * ua, ya, T / 2), at(k * uc, yc, T / 2), at(0, yc, T / 2), ink, front); four(at(0, ya, -T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(0, yc, -T / 2), ink, back);
      four(at(k * ua, ya, T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(k * uc, yc, T / 2), I.rim, side);
    }
  }
  // Its veins, on both faces: a middle one that the trunk runs up into, and pairs that leave it as branches do.
  for (const [d, f] of [[T / 2 + 0.05, front], [-T / 2 - 0.05, back]] as [number, [number, number, number]][]) {
    const w = 0.03 * h;
    for (const k of [-1, 1]) four(at(0, y0, d + Math.sign(d) * 0.05), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), I.bark, f);
    if (seg > 8) for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = 0.09 + i * 0.155, c = Math.min(0.95, a + 0.2 - i * 0.012), u = mvLeafWide(c) * half * 0.9, v = w * (1 - i * 0.1);
      four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), I.bark, f);
    }
  }
  b.lathe("mvTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, y, z, 0.051 * h, y0 + 0.25, I.bark, seg > 8 ? 10 : 6);
}
export const MV_LAMP_Y = 4.7;   // m: a lantern's middle over the pavement
// A street lamp with a four-sided lantern, whose glass is lit after dark (its aux tag).
export function mvLamp(b: Batch, x: number, y: number, z: number) {
  const I = MV_INK, top = MV_LAMP_Y, q = Math.SQRT1_2, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = top - 0.42;
  b.lathe("mvLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.3, 0.96], [0.5, 1]], x, y, z, 0.24, top - 0.45, I.iron, 8);
  b.box(x, y + top - 0.85, z, 0.07, 0.07, 1, I.iron);
  b.aux.set(0, 0, -2); b.lathe("mvGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 / q * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.set(0, 0, -1);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 4);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron); b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4); b.ico(x, y + g0 + h + 0.44, z, 0.1, I.iron);
}
// A person in a coat and a hat, standing at the origin and facing +z.
export function mvPerson(b: Batch, coat = 0x2f333a) {
  const skin = 0xc9a58a, y = 0.82, trousers = 0x3b3a3d;
  for (const k of [-0.1, 0.1]) { b.box(k, 0.42, 0, 0.16, 0.84, 0.18, trousers); b.box(k, 0.05, 0.05, 0.14, 0.1, 0.3, 0x1d1c1e); }
  b.box(0, 0.75, 0, 0.46, 0.5, 0.3, coat); b.box(0, y + 0.34, 0, 0.46, 0.62, 0.28, coat); b.box(0, y + 0.5, 0.145, 0.12, 0.28, 0.02, 0xe8e2d4);
  for (const k of [-1, 1]) b.box(k * 0.29, y + 0.36, 0, 0.13, 0.56, 0.17, coat);
  b.cyl(0, y + 0.7, 0, 0.07, 0.12, skin, 8); b.ico(0, y + 0.86, 0, 0.15, skin, 1.15); b.cyl(0, y + 0.97, 0, 0.24, 0.03, 0x22242a, 14); b.cyl(0, y + 1.05, 0, 0.15, 0.16, 0x22242a, 14);
}
// People on foot. Each is put where it is wanted every frame, or walks along a line of its own (MvWalker).
const MV_PERSON = 1.17, MV_STRIDE = 1.28;   // a person's usual size against mvPerson's, and how far two paces take a person of size 1 (m)
export class MvPeople {
  readonly root = new THREE.Group(); private body: THREE.InstancedMesh; private coat: THREE.InstancedMesh; private arm: THREE.InstancedMesh; private leg: THREE.InstancedMesh;
  private o = new THREE.Object3D(); private limb = new THREE.Object3D(); private m = new THREE.Matrix4();
  constructor(coats: readonly number[], material: THREE.Material) {
    const n = coats.length, ink = new THREE.Color(), many = (draw: (b: Batch) => void, k: number, tint: boolean) => {
      const b = new Batch(); draw(b); const m = new THREE.InstancedMesh(b.build(material)!.geometry, material, n * k); m.frustumCulled = false;
      for (let i = 0; i < n * k; i++) m.setColorAt(i, ink.set(tint ? coats[Math.floor(i / k)] : 0xffffff)); this.root.add(m); return m;
    };
    this.o.add(this.limb);
    this.body = many((b) => { b.box(0, 1.32, 0.145, 0.12, 0.28, 0.02, 0xe8e2d4); b.cyl(0, 1.52, 0, 0.07, 0.12, 0xc9a58a, 8); b.ico(0, 1.68, 0, 0.15, 0xc9a58a, 1.15); b.cyl(0, 1.79, 0, 0.24, 0.03, 0x22242a, 12); b.cyl(0, 1.87, 0, 0.15, 0.16, 0x22242a, 12); }, 1, false);
    this.coat = many((b) => { b.box(0, 0.78, 0, 0.44, 0.46, 0.3, 0xffffff); b.box(0, 1.16, 0, 0.46, 0.62, 0.28, 0xffffff); }, 1, true);
    this.arm = many((b) => b.box(0, -0.26, 0, 0.13, 0.56, 0.17, 0xffffff), 2, true);
    this.leg = many((b) => { b.box(0, -0.42, 0, 0.17, 0.84, 0.19, 0x3b3a3d); b.box(0, -0.79, 0.06, 0.14, 0.1, 0.3, 0x1d1c1e); }, 2, false);
  }
  // Puts person `i` at (x, y, z), facing the way `yaw` (rad, 0 along +z and a quarter turn along +x), `gone` metres into its walk. `walks` is 0 when it stands, and a size of 0 hides it.
  put(i: number, x: number, y: number, z: number, yaw: number, gone: number, size = MV_PERSON, walks = 1) {
    const { o, limb, m } = this, swing = size > 0 ? walks * Math.sin(gone / (MV_STRIDE * size) * Math.PI * 2) : 0;
    o.position.set(x, y + 0.026 * size * walks * (1 - Math.abs(swing)), z); o.rotation.y = yaw; o.scale.setScalar(size); limb.position.set(0, 0, 0); limb.rotation.x = 0; o.updateMatrixWorld(true);
    this.body.setMatrixAt(i, o.matrixWorld); this.coat.setMatrixAt(i, o.matrixWorld);
    for (const k of [0, 1]) {
      const s = k ? 1 : -1;
      limb.position.set(s * 0.29, 1.44, 0); limb.rotation.x = s * swing * 0.4; limb.updateMatrixWorld(); this.arm.setMatrixAt(i * 2 + k, m.copy(limb.matrixWorld));
      limb.position.set(s * 0.1, 0.84, 0); limb.rotation.x = -s * swing * 0.42; limb.updateMatrixWorld(); this.leg.setMatrixAt(i * 2 + k, m.copy(limb.matrixWorld));
    }
  }
  sent() { for (const p of [this.body, this.coat, this.arm, this.leg]) p.instanceMatrix.needsUpdate = true; }
}
// Somebody who walks along a line on the ground, `d0` metres on at time 0 and at `pace` m/s. They are seen only while they are between the line's two ends, so the ends lie out of sight.
export interface MvWalker { way: readonly (readonly [number, number])[]; d0: number; pace: number; coat: number }
export class MvWalkers extends MvPeople {
  constructor(private walkers: readonly MvWalker[], material: THREE.Material, private floor: (x: number, z: number) => number) { super(walkers.map((w) => w.coat), material); }
  frame(t: number) {
    this.walkers.forEach(({ way, d0, pace }, i) => {
      const gone = d0 + pace * t; let q = gone, j = 0, x = way[0][0], z = way[0][1], yaw = 0;
      for (; j + 1 < way.length; j++) { const [a, b] = way[j], [c, e] = way[j + 1], l = Math.hypot(c - a, e - b), u = mvClamp(q / l); x = a + (c - a) * u; z = b + (e - b) * u; yaw = Math.atan2(c - a, e - b); if (q <= l) break; q -= l; }
      this.put(i, x, this.floor(x, z), z, yaw, gone, gone >= 0 && j + 1 < way.length ? MV_PERSON : 0);
    });
    this.sent();
  }
}

// ---- A part of a set ----
// Everything that stands still together, gathered from the pieces that draw into it and built as a few meshes.
export class MvSet {
  readonly solid = new Batch(); readonly facade = new Batch(); readonly ground = new Batch();   // (`ground` is the paving of its streets, tagged as in surreal-walls.ts)
  readonly setts: number[][] = []; readonly flags: number[][] = [];   // (mvPaved's pieces)
  readonly ready: [THREE.BufferGeometry, "setts" | "flags"][] = [];      // (paving that is already made, for ground that is not level)
  readonly shades = new MvShades(); readonly lamps: number[] = [];    // (LAMP_SITES)
  // Its meshes. The lamps light the street round them only while the part is drawn.
  build(inks: MvInks, shade: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    for (const m of [this.facade.build(inks.facade), this.solid.build(inks.solid), this.ground.build(inks.ground), this.shades.build(shade)]) if (m) g.add(m);
    if (this.setts.length) g.add(new THREE.Mesh(mvPaved(this.setts, "setts"), inks.setts)); if (this.flags.length) g.add(new THREE.Mesh(mvPaved(this.flags, "flags"), inks.flags)); for (const [m, kind] of this.ready) g.add(new THREE.Mesh(m, inks[kind]));
    if (this.lamps.length) { g.userData.lampLit = () => { for (let o: THREE.Object3D | null = g; o; o = o.parent) if (!o.visible) return false; return true; }; LAMP_SITES.set(g, this.lamps); }
    return g;
  }
}
// Throws away a set's geometry and its own materials, and puts out its lamps.
export function mvDispose(root: THREE.Object3D, materials: readonly (THREE.Material | MvInks)[]) {
  root.traverse((o) => { LAMP_SITES.delete(o); (o as THREE.Mesh).geometry?.dispose(); });
  for (const m of materials) if ("haze" in m) { m.solid.dispose(); m.facade.dispose(); m.ground.dispose(); m.setts.dispose(); m.flags.dispose(); } else m.dispose();
}

// ---- A street of the Rows ----
export interface MvStreetLook { ends: readonly [Flank, Flank]; back?: boolean | -1 | 1; lots?: number; plant?: readonly [number, number]; sides?: readonly (-1 | 1)[] }
// An ordinary street of the Rows along x from x0 to x1, as the town's own are (marvel-street.ts). `ends` says what stands at each end of its rows ("street" by a junction), `back` adds the plain
// rows behind them (on one side alone if it is a side), `lots` is how far the ground behind the fronts runs (m), trees and lamps stand between the two places of `plant`,
// and `sides` says on which sides houses stand, where the other has its pavement alone.
export function mvStreet(S: MvSet, x0: number, x1: number, seed: number, { ends, back = false, lots = 60, plant = [x0, x1], sides = [-1, 1] }: MvStreetLook) {
  const q = { ground: S.ground, walls: S.facade, lamps: S.lamps }, run = { x0, x1, seed, ends }, laid = S.ground.mark(), built = S.facade.mark();
  drawRoad(q.ground, x0, x1);
  for (const side of [-1, 1] as const) {
    drawPavement(q, side, x0, x1); if (!sides.includes(side)) continue;
    drawPlanting(q, side, plant[0], plant[1]); drawLots(q.walls, side, x0, x1, 30, lots); drawTerrace(q.walls, side, run); if (back === true || back === side) drawBackRows(q.walls, side, run);
  }
  mvSnowOn(S.ground, laid, 0.05); mvSnowOn(S.facade, built, 0.05);
}

// ---- Light after dark ----
// Pools of light that lie on a part of a set and keep its scale, for lamps that LAMP_SITES cannot light because the part is drawn at another scale.
export class MvPools {
  readonly material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // Adds one part's pools, [x, y, z, radius] each, to `to`.
  add(to: THREE.Object3D, pools: readonly (readonly number[])[]) { const b = new PoolBuilder(); for (const [x, y, z, r] of pools) b.disc(x, y, z, r, r, 0, 0xffd9a0, 0.34); const m = b.build(this.material); if (m) to.add(m); }
  light(sky: MarvelSky) { this.material.opacity = sky.night; this.material.visible = sky.night > 0.01; }
}
