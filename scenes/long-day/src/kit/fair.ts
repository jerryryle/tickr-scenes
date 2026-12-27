// What the fair style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/fair/.
import type { FrPt } from "../city-fair/fair-buildings-town.ts";
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry, EntryInk } from "../streetdoors.ts";
import { FR, frSlab, frWalls } from "../city-fair/fair-buildings-town.ts";
import { frontRect } from "../citykit.ts";
import { shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE, FACADE_PALE_GLASS } from "../facadetiles.ts";
import { PLACED, solidMass, toTile } from "../placed.ts";
import { FRONT_NODE, frontPt } from "../shapes.ts";
import { SB_G, sbModel } from "../streetblocks.ts";
import { drawEntry, entryOf } from "../streetdoors.ts";
import { kitFine } from "./kit.ts";
import { towerWithin } from "./tower.ts";

// Glass to put in a wall of its own: a pane without a blind, and one with.
export const FT_CLEAR: SbCrop = [FACADE.LOBBY + FACADE_PALE_GLASS, 6, 40, 34, 60];
export interface FtKit {
  b: Building; s: Batch; rnd: Rand;
  M: (k: number) => number; Mi: (k: number, n: number) => number;   // the model's k-th number in [0, 1), and one of n: what the design varies by
  W: number; n0: number; D: number; n1: number; y0: number;         // the lot's width, the front wall's line, the building's depth, its back wall's line, and the pavement's height
  dx: number; E: Entry | null; top: number;                         // the door's middle along the front, the entrance, and the height its frame reaches
  ends: readonly [Flank, Flank];                                    // what is at x = 0 and at x = W
  far: 0 | 1; m: number; cell: number;                              // the end farther from the door, the first vertex of the building, and its rooms' first number
}
export function ftStart(b: Building, s: Batch, rnd: Rand): FtKit {
  const { M, Mi } = sbModel(b), E = entryOf(b), W = b.a1 - b.a0, dx = b.door - b.a0;
  ftFoot(b, 0, W, b.n0, b.n0 + b.d, SB_G + 3);
  return { b, s, rnd, M, Mi, W, n0: b.n0, D: b.d, n1: b.n0 + b.d, y0: SB_G, dx, E, top: E ? E.top : SB_G + 2.4, ends: b.flank, far: dx > W / 2 ? 0 : 1, m: s.mark(), cell: Math.floor(rnd() * 40) };
}
// Where the walls stand, for the street trees and for what the city hangs on a wall. A building narrower than its lot calls it again with its own outline.
export function ftFoot(b: Building, x0: number, x1: number, z0: number, z1: number, top: number) {
  const r = frontRect(b.side, b.a0 + x0, b.a0 + x1, z0, z1);
  for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top };
}
// Puts down a box that hides what is behind it (chunkcull.ts). It lies wholly inside the building's walls.
export function ftHides(K: FtKit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) {
  if (x1 - x0 < 2 || z1 - z0 < 2) return; const r = frontRect(K.b.side, K.b.a0 + x0, K.b.a0 + x1, z0, z1);
  solidMass([[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], y0, y1);
}
export function ftEnd(K: FtKit, ink: EntryInk = {}) {
  const { b, s } = K; if (b.done.includes("flag")) ftHouseFlag(K);
  const [ox, oz] = frontPt(b.side, b.a0, 0);
  s.transformFrom(K.m, { ox, oz, rot: FRONT_NODE[b.side][2] * Math.PI / 2 });
  if (K.E) drawEntry(s, b, ink);
  else lookDoor(s, { side: b.side, a: b.door, n: b.n0, half: 0.8, h: 2.35, look: 4, frame: FR.steel, panel: b.accent } as KerbDoor, SB_G, DOOR_BACK);
}
export const ftGlow = (K: FtKit, tag: number, f: () => void) => { K.s.aux.set(0, 0, tag); f(); K.s.aux.set(0, 0, -1); };

// ---- outlines and walls --------------------------------------------------------------------------------------------
export const ftRect = (x0: number, x1: number, z0: number, z1: number): FrPt[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
// A box with rounded corners, by the radius of each: front left, front right, back right and back left, `n` facets to a corner.
export function ftRound(x0: number, x1: number, z0: number, z1: number, r: readonly [number, number, number, number], n = 4): FrPt[] {
  const p: FrPt[] = [], turn = (cx: number, cz: number, q: number, from: number) => { if (q < 0.05) p.push([cx, cz]); else for (let i = 0; i <= n; i++) { const a = from - Math.PI / 2 * i / n; p.push([cx + Math.cos(a) * q, cz + Math.sin(a) * q]); } };
  turn(x0 + r[3], z1 - r[3], r[3], Math.PI); turn(x1 - r[2], z1 - r[2], r[2], Math.PI / 2); turn(x1 - r[1], z0 + r[1], r[1], 0); turn(x0 + r[0], z0 + r[0], r[0], -Math.PI / 2);
  return p;
}
// Plain walls round an outline.
export const ftWalls = (K: FtKit, p: FrPt[], y0: number, y1: number, c: number) => p.forEach(([ax, az], i) => { const [bx, bz] = p[(i + 1) % p.length]; if (Math.hypot(bx - ax, bz - az) > 0.01) K.s.wall(ax, az, bx, bz, y0, y1, c, -1, 0, 0, 0, 0); });
export const ftGlassWall = (K: FtKit, p: FrPt[], y0: number, y1: number, c = FR.offWhite, v = 0) => frWalls(K.s, p, y0, y1, c, FACADE.CURTAIN, 1, v);   // a storey of shop glass
export const ftSlab = (K: FtKit, p: FrPt[], y0: number, y1: number, c: number) => frSlab(K.s, p, y0, y1, c);   // (a convex outline's edge and top)
// The underside of a convex outline.
export function ftUnder(K: FtKit, p: FrPt[], y: number, c: number) { for (let i = 1; i < p.length - 1; i++) K.s.tri(p[0][0], y, p[0][1], p[i][0], y, p[i][1], p[i + 1][0], y, p[i + 1][1], c, [0, -1, 0]); }
// A box by its edges, without its underside unless `under`.
export function ftBox(K: FtKit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: number, under = false) { K.s.boxFaces(under ? 63 : 55, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c); }
// A four-sided face by its corners [x, y, z], seen from the way (h) it looks. With `both` it is seen from behind too.
export type FtP3 = readonly [number, number, number];
export function ftFace(K: FtKit, a: FtP3, b: FtP3, c: FtP3, d: FtP3, h: FtP3, col: number, both = false) {
  K.s.tri(...a, ...b, ...c, col, h, true); K.s.tri(...a, ...c, ...d, col, h, true);
  if (both) { const g = [-h[0], -h[1], -h[2]] as const; K.s.tri(...a, ...b, ...c, shade(col, 0.86), g, true); K.s.tri(...a, ...c, ...d, shade(col, 0.86), g, true); }
}
// A picture of glass on an upright line from (ax, az) to (bx, bz), standing `out` before it. The wall it hangs on is wound as Batch.wall wants it.
export function ftPane(K: FtKit, ax: number, az: number, bx: number, bz: number, y0: number, y1: number, k: SbCrop = FT_CLEAR, out = 0.03, i = 0) {
  const l = Math.hypot(bx - ax, bz - az) || 1, ox = -(bz - az) / l * out, oz = (bx - ax) / l * out;
  K.s.wall(ax + ox, az + oz, bx + ox, bz + oz, y0, y1, 0xffffff, k[0], K.cell + i + k[1] / 128, (k[3] - k[1]) / 128, 1 - k[4] / 128, (k[4] - k[2]) / 128);
}
// A pole and the flag on it, in three bands of `inks`: upright from the foot (x, y, z), h tall, flying along x towards `way`.
export function ftFlag(K: FtKit, x: number, y: number, z: number, h: number, inks: readonly number[], way: 1 | -1 = 1, upright = K.Mi(71, 2) === 1, size = 1) {
  const w = 1.5 * size, t = 0.96 * size, top = y + h - 0.12;
  K.s.tubeSeg(x, y + h / 2, z, 0.045, h, FR.steel, 5); kitFine(K, () => K.s.ico(x, y + h + 0.04, z, 0.1, FR.gold));
  inks.slice(0, 3).forEach((c, i) => {
    const [a0, a1, b0, b1] = upright ? [w * i / 3, w * (i + 1) / 3, top - t, top] : [0, w, top - t * (i + 1) / 3, top - t * i / 3], sag = (q: number) => 0.14 * Math.sin(q / w * 5) , X = (q: number) => x + way * (0.05 + q), lo = (q: number) => 0.12 * q / w;
    ftFace(K, [X(a0), b0 - lo(a0), z + sag(a0)], [X(a1), b0 - lo(a1), z + sag(a1)], [X(a1), b1 - lo(a1), z + sag(a1)], [X(a0), b1 - lo(a0), z + sag(a0)], [0, 0, -1], c, true);
  });
}
// The flags of the Circle of Nations, one to a household.
const FT_NATIONS: readonly (readonly [number, number, number])[] = [
  [0x2f6fb0, 0xf8f6f0, 0xd8483a], [0x2f8a5a, 0xf2c23a, 0xd8483a], [0xd8483a, 0xf8f6f0, 0xd8483a], [0xf2c23a, 0x2f6fb0, 0xd8483a], [0xf8f6f0, 0x2f8a5a, 0xe07a30], [0x26346a, 0xf2c23a, 0x26346a],
  [0x2a2d30, 0xd8483a, 0xf2c23a], [0x5ab0d8, 0xf8f6f0, 0x5ab0d8], [0xe07a30, 0xf8f6f0, 0x2f8a5a], [0xd8483a, 0x26346a, 0xf8f6f0], [0x2f8a5a, 0xf8f6f0, 0x2a2d30], [0x8a3f80, 0xf2c23a, 0x2f8a5a]];
export const ftNation = (b: Building) => FT_NATIONS[(b.model * 7 + Math.round(b.a0 * 3) + b.year) % FT_NATIONS.length];
// A household's own flag, on a slanting staff over its door (Building.done "flag"). A design that puts up its nation's flag itself leaves it out of `done`'s reach by its own pole.
function ftHouseFlag(K: FtKit) {
  if (K.b.type === "nationhall") return;   // (its flag flies on its roof: src_world/designs/fair/shops.ts)
  const y = Math.max(K.top + 0.5, K.y0 + 3.7); ftFlag(K, K.dx + (K.far ? 1.5 : -1.5), y - 1, K.n0 - 0.12, 3.2, ftNation(K.b), K.far ? 1 : -1, undefined, 0.9);
}

// ---- what several types share --------------------------------------------------------------------------------
export type FthP = readonly [number, number, number];
export const FTH_CLEAR: SbCrop = [FACADE.CURTAIN + FACADE_PALE_GLASS, 6, 8, 58, 96];   // a pane of the fair's blue glass, which nearly always has a light behind it after dark
// The middle of something w wide that stands on the lot as near to x as it can.
export const fthSpot = (K: FtKit, w: number, x = K.dx) => towerWithin(x, w / 2 + 0.35, K.W - w / 2 - 0.35);
// What `f` draws is the glass of room i: the fair's blue by day, and lit like any window after dark. Batch.tri takes it if it is tagged (ftFace is).
function fthGlass(K: FtKit, i: number, f: () => void) { K.s.aux.set(K.cell + i + 30 / 128, 1 - 40 / 128, FTH_CLEAR[0]); f(); K.s.aux.set(0, 0, -1); }
// A four-sided face, in colour c, or the glass of room -c where c is under 0.
export const fthQuad = (K: FtKit, p: FthP, q: FthP, r: FthP, t: FthP, h: FthP, c: number) => { if (c < 0) fthGlass(K, -c, () => ftFace(K, p, q, r, t, h, 0xffffff)); else ftFace(K, p, q, r, t, h, c); };
export const fthTri = (K: FtKit, p: FthP, q: FthP, r: FthP, h: FthP, c: number) => { if (c < 0) fthGlass(K, -c, () => K.s.tri(...p, ...q, ...r, 0xffffff, h, true)); else K.s.tri(...p, ...q, ...r, c, h); };
// A thin rod of three sides from p to q.
export function fthRod(K: FtKit, p: FthP, q: FthP, r: number, c: number) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, e = Math.abs(d[1]) > 0.9 * l ? [1, 0, 0] : [0, 1, 0];
  const u = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], m = Math.hypot(u[0], u[1], u[2]), v = [(d[1] * u[2] - d[2] * u[1]) / l / m, (d[2] * u[0] - d[0] * u[2]) / l / m, (d[0] * u[1] - d[1] * u[0]) / l / m];
  const O = [0, 1, 2].map((i): FthP => { const a = i / 3 * Math.PI * 2 + 0.5, x = Math.cos(a) * r / m, y = Math.sin(a) * r; return [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y]; }), at = (w: FthP, o: FthP): FthP => [w[0] + o[0], w[1] + o[1], w[2] + o[2]];
  for (let i = 0; i < 3; i++) { const a = O[i], b = O[(i + 1) % 3]; ftFace(K, at(p, a), at(p, b), at(q, b), at(q, a), [a[0] + b[0], a[1] + b[1], a[2] + b[2]], c); }
}
// A window in the wall at z, which looks to the street or (`back`) to the yard, in a frame of colour c with a bar to each `bay` metres.
export function fthWin(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number, i = 0, back = false, k = FTH_CLEAR, bay = 1.5) {
  if (x1 - x0 < 0.5) return; const q = back ? 1 : -1, [a, b] = back ? [x0, x1] : [x1, x0], e = back ? -0.1 : 0.1;
  K.s.wall(a + e, z + q * 0.025, b - e, z + q * 0.025, y0 - 0.1, y1 + 0.1, c, -1, 0, 0, 0, 0); ftPane(K, a, z, b, z, y0, y1, k, 0.05, i);
  const n = Math.round((x1 - x0) / bay); kitFine(K, () => { for (let j = 1; j < n; j++) { const x = a + (b - a) * j / n; K.s.wall(x + e * 0.4, z + q * 0.075, x - e * 0.4, z + q * 0.075, y0, y1, c, -1, 0, 0, 0, 0); } });
}
// The same in a side wall at x, which looks along x towards `way`.
export function fthSideWin(K: FtKit, x: number, way: 1 | -1, z0: number, z1: number, y0: number, y1: number, c: number, i = 0, k = FTH_CLEAR) {
  if (z1 - z0 < 0.5) return; const [a, b] = way > 0 ? [z1, z0] : [z0, z1], e = way > 0 ? 0.1 : -0.1;
  K.s.wall(x + way * 0.025, a + e, x + way * 0.025, b - e, y0 - 0.1, y1 + 0.1, c, -1, 0, 0, 0, 0); ftPane(K, x, a, x, b, y0, y1, k, 0.05, i);
}

// ---- domes of triangles --------------------------------------------------------------------------------------
// The triangles of a ball of radius 1 whose twenty faces are each cut f ways, down to the height `low`, and the edges between them.
export interface FthGeo { t: [FthP, FthP, FthP][]; e: [FthP, FthP][] }
export function fthGeo(f: number, low: number): FthGeo {
  const h = 1 / Math.sqrt(5), ring = (y: number, o: number) => Array.from({ length: 5 }, (_, i): FthP => { const a = (i + o) / 5 * Math.PI * 2 + Math.PI / 2, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const A = ring(h, 0), B = ring(-h, 0.5), T: FthP = [0, 1, 0], U: FthP = [0, -1, 0], out: FthGeo = { t: [], e: [] }, seen = new Set<string>(), key = (p: FthP) => p.map((v) => Math.round(v * 500)).join();
  const face = (p: FthP, q: FthP, r: FthP) => {
    const at = (i: number, j: number): FthP => { const k = f - i - j, v = [0, 1, 2].map((d) => (p[d] * k + q[d] * i + r[d] * j) / f), l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    const put = (a: FthP, b: FthP, c: FthP) => { if (Math.min(a[1], b[1], c[1]) < low) return; out.t.push([a, b, c]); for (const [u, v] of [[a, b], [b, c], [c, a]]) { const g = [key(u), key(v)].sort().join("/"); if (!seen.has(g)) { seen.add(g); out.e.push([u, v]); } } };
    for (let i = 0; i < f; i++) for (let j = 0; i + j < f; j++) { put(at(i, j), at(i + 1, j), at(i, j + 1)); if (i + j + 1 < f) put(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
  };
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; face(T, A[i], A[j]); face(A[i], A[j], B[i]); face(B[i], B[j], A[j]); face(U, B[i], B[j]); }
  return out;
}

// ---- pedestalhouse -------------------------------------------------------------------------------------------
// The outline of four wings about (x, z) drawn in by q: each reaches L out, along the street and in from it by its own length, and is B to each side of its middle. `turn` turns them all, and `leaf` makes round leaves of them.
export function fthWings(x: number, z: number, Lx: number, Lz: number, B: number, turn: number, leaf: boolean, q: number): FrPt[] {
  const out: FrPt[] = [], n = 2, ct = Math.cos(turn), st = Math.sin(turn);
  for (let w = 0; w < 4; w++) {
    const a = Math.PI / 2 - w * Math.PI / 2, dx = Math.round(Math.cos(a)), dz = Math.round(Math.sin(a)), L = (dx ? Lx : Lz) - q, b = B - q, put = (u: number, v: number) => { const X = dx * u - dz * v, Z = dz * u + dx * v; out.push([x + X * ct - Z * st, z + X * st + Z * ct]); };
    if (leaf) { const c = L + q - B, e = Math.PI * 0.62; for (let i = 0; i <= 6; i++) { const t = e - 2 * e * i / 6; put(c + Math.cos(t) * b, Math.sin(t) * b); } }
    else { const r = b * 0.72; for (const k of [1, -1]) for (let i = 0; i <= n; i++) { const t = k > 0 ? Math.PI / 2 * (1 - i / n) : -Math.PI / 2 * i / n; put(L - r + Math.cos(t) * r, k * (b - r) + Math.sin(t) * r); } put(b, -b); }
  }
  return out;
}

// ---- fairbutterfly -------------------------------------------------------------------------------------------
export type FthLine = readonly (readonly [number, number])[];
export const fthAt = (L: FthLine, x: number) => { for (let i = 1; i < L.length; i++) if (x <= L[i][0] || i === L.length - 1) { const [a, p] = L[i - 1], [b, q] = L[i]; return p + (q - p) * (x - a) / (b - a || 1); } return L[0][1]; };
// A bay of the front from a to c under line L: plain wall, or (`room` over 0) glass to the floor with more glass over a white beam.
export function fthBay(K: FtKit, L: FthLine, a: number, c: number, z: number, col: number, room: number, back = false) {
  const cuts = [a, ...L.map((q) => q[0]).filter((x) => x > a + 0.05 && x < c - 0.05), c], h = back ? 1 : -1, y0 = K.y0, beam = y0 + 2.55, top = (x: number) => fthAt(L, x) + 0.05;
  for (let i = 0; i + 1 < cuts.length; i++) { const [p, q] = [cuts[i], cuts[i + 1]], y = room ? beam + 0.16 : y0; fthQuad(K, [p, y, z], [q, y, z], [q, top(q), z], [p, top(p), z], [0, 0, h], room ? -room : col); }
  if (!room) return; const [p, q] = back ? [a, c] : [c, a]; ftPane(K, p, z, q, z, y0 + 0.12, beam, FTH_CLEAR, 0, room); ftBox(K, a, c, z - 0.06, z + 0.06, y0, y0 + 0.14, FR.white); ftBox(K, a, c, z - 0.07, z + 0.07, beam, beam + 0.18, FR.white);
  const n = Math.max(1, Math.round((c - a) / 1.7)); for (let i = 0; i <= n; i++) { const x = towerWithin(a + (c - a) * i / n, a + 0.045, c - 0.045); ftBox(K, x - 0.06, x + 0.06, z - 0.09, z + 0.09, y0, top(x), FR.white); }
}
