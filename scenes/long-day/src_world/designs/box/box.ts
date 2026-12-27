// The kit for North Harbor's buildings (houses.ts, shops.ts and towers.ts), a container port of ribbed sheet, pale concrete and one bold colour to a building.
//
// A building is a few **masses** (nbkMass: a box whose windows are written as a row of letters, nbkPanes), **cans** (nbkCan: a shipping container used as a room), **drums** (nbkDrum: a silo or a round
// stair) and **profiles** (nbkRoof: a line of points drawn out along the lot's depth or along the street, which makes a gable, a vault, a sawtooth or a stepped front alike), with bars, tubes, hooks and
// painted fields on them. Lengths along the front are `p`, from the end of the longer run beside the door, so the door is always in the farther half and a design is written once and mirrors itself.
// `n` is metres in from the front line, and `y` metres up. Two faces of these pieces that would lie in one plane step apart by themselves (houseInset).
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the drums, the frames, the painted fields and the windows' panes.
import type { NbkKit, NbkLidSpec, NbkLine, NbkPt, NbkRect, NbkSpec } from "../../../src/kit/box.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import { nbkBar, nbkBox, nbkFacet, nbkHi, nbkLo, nbkMass, nbkQuad, nbkRoof, nbkTri } from "../../../src/kit/box.ts";
import { houseLess, houseOut, houseTop, houseY } from "../../../src/kit/house.ts";
import { KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { SB_G, sbFlat, sbPt, sbQ, sbRound, sbVar, sbWall } from "../../../src/streetblocks.ts";

export const NBK_AMBER = 0xffc878, NBK_MILK = 0xf2ecd0;
const NBK_RED = 0xe0301c;   // (facade.ts aux.z: a face that shines in its own colour after dark, and a warm lamp)
// Sets the ground floor back to the door's plane where the entrance is a deep recess, so that what is over it stands on legs. Returns whether it did.
export function nbkUnder(K: NbkKit): boolean { if (K.E && K.N > 0.85) { K.G = K.N; return true; } return false; }
// A place along the front moved clear of the entrance (`m` more on each side), to the side it is nearer to or to `side`.
export function nbkClear(K: NbkKit, p: number, m = 0.15, side = p < K.pd ? -1 : 1) { return p > K.q0 - m && p < K.q1 + m ? (side < 0 ? K.q0 - m : K.q1 + m) : p; }

// ---- faces -------------------------------------------------------------------------------------------
// A flat roof inside a parapet `ph` tall over the rectangle R of a mass whose walls end at y: it draws the roof and the parapet round it. `c` is the parapet's outside.
export function nbkLid(K: NbkKit, R: NbkRect, y: number, ph: number, c: number, o: { roof?: number; cap?: number; over?: number } = {}) {
  const e = o.over ?? 0, n0 = houseOut(K, y, R[2] - e), p0 = nbkLo(K, R[0] - e, y, n0), p1 = nbkHi(K, R[1] + e, y, n0), n1 = Math.min(K.d - 0.01, R[3]), q = 0.22, cap = o.cap ?? shade(c, 1.08); nbkBox(K, p0, p1, n0, n1, y, y + ph, c, "fblr" + (e > 0.05 ? "u" : ""));
  // (Where the lot line sets the parapet in from the wall below, its side is carried down behind that wall, so no gap shows between them.)
  const set = (p0 > R[0] + 0.004 ? "l" : "") + (p1 < R[1] - 0.004 ? "r" : ""); if (set) nbkBox(K, p0, p1, n0 + 0.02, n1 - 0.02, y - 0.16, y, c, set);
  const r = ph > 0.2 ? 0.012 : 0.002; sbFlat(K.F, p0 + r, p1 - r, -n1 + r, -n0 - r, y + (ph > 0.2 ? 0.05 : ph - 0.004), o.roof ?? K.roof); if (ph <= 0.2) return;
  sbWall(K.F, p0 + q, -n0 - q, p1 - q, -n0 - q, 0, -1, y + 0.05, y + ph, shade(c, 0.8));
  kitFine(K, () => { const t = y + ph; sbFlat(K.F, p0, p1, -n0 - q, -n0, t, cap); sbFlat(K.F, p0, p1, -n1, -n1 + q, t, cap); for (const [a, z, h] of [[p0, p0 + q, 1], [p1 - q, p1, -1]]) { sbFlat(K.F, a, z, -n1 + q, -n0 - q, t, cap); const x = h > 0 ? z : a; sbWall(K.F, x, -n0 - q, x, -n1 + q, h, 0, y + 0.05, t, shade(c, 0.8)); } sbWall(K.F, p0 + q, -n1 + q, p1 - q, -n1 + q, 0, 1, y + 0.05, t, shade(c, 0.85)); });
}
// A shipping container used as a room, over R from y0 to y1 (2.6 to 3 m): ribbed sides in colour c inside a frame of posts and rails. `end` is what fills its end on the front: "g" glass, "x" its cargo doors, "." sheet, or letters.
export function nbkCan(K: NbkKit, R: NbkRect, y0: number, y1: number, c: number, end = "g", o: { sd?: string; parts?: string; roof?: number; frame?: number; paint?: NbkSpec["paint"] } = {}) {
  const [p0, p1] = R, n0 = houseOut(K, y0, R[2]), f = o.frame ?? shade(c, 0.72), parts = o.parts ?? (y0 > 1 ? "fblrtu" : "fblrt"); if (parts.includes("u")) sbFlat(K.F, Math.max(p0, 0.06), Math.min(p1, K.w - 0.06), -R[3], -n0, y0 + 0.006, shade(c, 0.5), -1);
  nbkMass(K, p0, p1, n0, R[3], y0, y1, c, { k: "rib", fr: end === "x" ? "." : end, sd: o.sd ?? (R[3] - n0 > 5 ? ".b." : "."), parts: parts.replace("u", ""), top: parts.includes("t") ? o.roof ?? shade(c, 0.9) : undefined, trim: f, bare: end === "g" || end === "x", paint: o.paint, back: false });
  const e = houseOut(K, y0, n0 - 0.05), a = Math.max(p0, n0 < 0.04 ? 0.055 : 0), z = Math.min(p1, K.w - (n0 < 0.04 ? 0.055 : 0));
  if (parts.includes("f")) kitFine(K, () => { if (n0 - e < 0.02) return; for (const [q, r, u, v] of [[a, z, y0 + 0.01, y0 + 0.17], [a, z, y1 - 0.17, y1 - 0.01], [a, a + 0.16, y0 + 0.17, y1 - 0.17], [z - 0.16, z, y0 + 0.17, y1 - 0.17]]) for (const [q1, r1] of u < K.ky && n0 < 0.3 ? houseLess(q, r, [{ a: K.q0 - 0.5, z: K.q1 + 0.5, u: 0, v: K.ky, k: "" }], u, v) : [[q, r]]) sbQ(K.F, q1, r1, -e, u, v, f); if (end === "x" && z - a > 1.2) { const m = (a + z) / 2; sbQ(K.F, m - 0.03, m + 0.03, -n0 + 0.03, y0 + 0.17, y1 - 0.17, shade(c, 0.5)); for (const q of [-0.62, -0.28, 0.28, 0.62]) sbQ(K.F, m + q * (z - a) / 2 - 0.035, m + q * (z - a) / 2 + 0.035, -n0 + 0.04, y0 + 0.17, y1 - 0.17, 0xd4dadc); } });
}

// ---- roofs and fronts drawn from a profile ----------------------------------------------------------------
// A shallow curve, for a roof bowed between two walls.
export const nbkArc = (a: number, z: number, y: number, rise: number, m = 4, dz = 0): NbkLine => Array.from({ length: m + 1 }, (_, i) => { const u = i / m; return [a + (z - a) * u, y + 4 * rise * u * (1 - u) + dz * u] as const; });
// `m` teeth, each a slope with a riser at its start (`up`) or at its end.
export const nbkSaw = (a: number, z: number, y: number, rise: number, m: number, up = true): NbkLine => Array.from({ length: m }, (_, i) => { const x0 = a + (z - a) * i / m, x1 = a + (z - a) * (i + 1) / m; return up ? [[x0, y], [x0, y + rise], [x1, y]] as const : [[x0, y], [x1, y + rise], [x1, y]] as const; }).flat().filter((q, i, A) => !i || Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) > 0.01);
// `m` folds, up and down.
export const nbkFold = (a: number, z: number, y: number, rise: number, m: number): NbkLine => Array.from({ length: 2 * m + 1 }, (_, i) => [a + (z - a) * i / (2 * m), y + (i % 2 ? rise : 0)] as const);
// A stepped front: from each side `m` steps up to `rise`, the middle one `mid` of the width.
export const nbkSteps = (a: number, z: number, y: number, rise: number, m = 2, mid = 0.34): NbkLine => { const L: [number, number][] = [], q = (z - a) * (1 - mid) / 2 / m; for (let i = 0; i <= m; i++) { L.push([a + q * i, y + rise * i / m]); if (i < m) L.push([a + q * (i + 1), y + rise * i / m]); } return [...L, ...L.map(([x, v]) => [a + z - x, v] as [number, number]).reverse()]; };
// The wall under a profile at n that looks to the back (or with `q` -1 to the street), down to yb, for a roof whose ends are open.
export function nbkBack(K: NbkKit, line: NbkLine, n: number, yb: number, c: number, q = 1) {
  for (let i = 0; i + 1 < line.length; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - yb > 0.01) nbkTri(K, [x0, n, yb], [x0, n, y0], [x1, n, y1], [0, q, 0], c); if (y1 - yb > 0.01) nbkTri(K, [x0, n, yb], [x1, n, yb], [x1, n, y1], [0, q, 0], c); }
}
// A slab that slopes from [n0, y0] to [n1, y1] over p0..p1, or with ax "N" from [p0, y0] to [p1, y1] over n0..n1.
export const nbkShed = (K: NbkKit, R: NbkRect, y0: number, y1: number, ax: "N" | "P", o: NbkLidSpec = {}) => (ax === "P" ? nbkRoof(K, "P", [[R[2], y0], [R[3], y1]], R[0], R[1], o) : nbkRoof(K, "N", [[R[0], y0], [R[1], y1]], R[2], R[3], o));
// A solid whose walls lean: over `lo` at y0 and `hi` at y1, for a hopper, a hipped roof or a wedge.
export function nbkTaper(K: NbkKit, lo: NbkRect, y0: number, hi: NbkRect, y1: number, c: number, o: { parts?: string; top?: number; under?: number; tag?: number } = {}) {
  const V = (R: NbkRect, y: number): NbkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: NbkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl", dy = y1 - y0; houseTop(K, Math.max(y0, y1));
  const lean = [hi[2] - lo[2], lo[1] - hi[1], lo[3] - hi[3], hi[0] - lo[0]];
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) { const j = (i + 1) % 4, h: NbkPt = [H[i][0], H[i][1], lean[i] / dy], col = shade(c, [1, 0.95, 0.92, 0.97][i]); if (Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03) nbkTri(K, A[i], A[j], B[j], h, col, o.tag); if (Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03) nbkTri(K, A[i], B[j], B[i], h, col, o.tag); }
  if (o.top !== undefined) nbkQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) nbkQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.under, o.tag);
}
// A hipped roof over R whose eaves pass it by e, `rise` over them. `cut` under 1 stops it short with a flat top.
export function nbkHip(K: NbkKit, R: NbkRect, y: number, rise: number, e: number, c = K.roof, cut = 1) {
  const n0 = houseOut(K, y, R[2] - e), lo: NbkRect = [nbkLo(K, R[0] - e, y, n0), nbkHi(K, R[1] + e, y, n0), n0, Math.min(R[3] + e, K.d - 0.02)], r = Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2 * cut, t = 0.16; nbkTaper(K, lo, y + t, [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], y + t + rise, c, { top: cut < 1 ? shade(c, 0.9) : undefined }); nbkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, shade(c, 0.8), "flr"); kitFine(K, () => nbkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, shade(c, 0.8), "bu"));
  // (Where the lot line cuts the eave short, its edge is carried down behind the wall below, so no gap shows between them.)
  const set = (R[0] - lo[0] < 0.004 ? "l" : "") + (lo[1] - R[1] < 0.004 ? "r" : ""); if (set) nbkBox(K, lo[0], lo[1], Math.max(lo[2], R[2]) + 0.02, Math.min(lo[3], R[3]) - 0.02, y - 0.25, y, shade(c, 0.8), set);
}

// ---- round things --------------------------------------------------------------------------------------------
interface NbkDrumSpec { sides?: number; r1?: number; half?: boolean; top?: number | null; under?: number; tag?: number; arc?: readonly [number, number]; each?: (G: SbFace, i: number, face: number) => void; rest?: readonly [y: number, n: number] }
// An upright drum about (p, n), r to its corners, one face to the front. `each` draws on a side, given its face and how squarely that looks to the street (1 to -1). `half` leaves out the sides that look away from it, and `arc` the
// sides outside its two angles in turns (0 to the street, 0.25 towards the far end of p). `top` is its lid's colour (null: none). With `rest` the
// sides left out are plain ones that begin at the height of the roof behind the drum, or at its foot where they stand before that body's front at n.
// Side i of a drum from the roof behind it up, or from its foot (NbkDrumSpec.rest).
export function nbkRest(K: NbkKit, i: number, at: (i: number, R: number, y: number) => NbkPt, r: number, r1: number, y0: number, y1: number, rest: readonly [y: number, n: number], h: NbkPt, c: number, tag?: number) {
  const y = Math.min(at(i - 1, r, y0)[1], at(i, r, y0)[1]) < rest[1] - 0.02 ? y0 : Math.max(y0, rest[0]), q = r + (r1 - r) * (y - y0) / (y1 - y0); if (y1 - y > 0.03) nbkQuad(K, at(i - 1, q, y), at(i, q, y), at(i, r1, y1), at(i - 1, r1, y1), h, c, tag);
}
export function nbkDrum(K: NbkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: NbkDrumSpec = {}) {
  const m = o.sides ?? 10, r1 = o.r1 ?? r, at = (i: number, R: number, y: number): NbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * R, n - Math.cos(f) * R, y]; }; houseTop(K, y1);
  for (let i = 0; i < m; i++) {
    const f = i / m * Math.PI * 2, h: NbkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1], turn = i / m > 0.5 ? i / m - 1 : i / m; if ((o.half && face < -0.25) || (o.arc && (turn < o.arc[0] || turn > o.arc[1]))) { if (o.rest) nbkRest(K, i, at, r, r1, y0, y1, o.rest, h, shade(c, 0.9), o.tag); continue; }
    const col = shade(c, 0.9 + 0.12 * Math.max(0, face)), A = at(i - 1, r, y0), B = at(i, r, y0); nbkQuad(K, A, B, at(i, r1, y1), at(i - 1, r1, y1), h, col, o.tag); if (o.each) o.each(nbkFacet(K, [A[0], A[1]], [B[0], B[1]], [h[0], h[1]]), i, face);
  }
  const lid = (R: number, y: number, up: number, col: number) => { for (let i = 1; i + 1 < m; i++) nbkTri(K, at(0, R, y), at(i, R, y), at(i + 1, R, y), [0, 0, up], col, o.tag); }; if (o.top !== null) lid(r1, y1, 1, o.top ?? shade(c, 0.9)); if (o.under !== undefined) lid(r, y0, -1, o.under);
}
// A cone or a dome over a drum: rows of [share of r, height].
export function nbkCone(K: NbkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; dome?: boolean; tag?: number } = {}) {
  const m = o.sides ?? 10, rows = o.dome ? [[1, 0], [0.74, 0.62], [0, 1]] : [[1, 0], [0, 1]], at = (i: number, k: number): NbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0] * r, n - Math.cos(f) * rows[k][0] * r, y + rows[k][1] * h]; }; houseTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: NbkPt = [Math.sin(f), -Math.cos(f), 0.6], col = shade(c, i % 2 ? 0.95 : 1.03); for (let k = 1; k < rows.length; k++) { nbkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col, o.tag); if (rows[k][0] > 0) nbkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col, o.tag); } }
}
// A disc that faces the street, th thick from its face at n: a clock, a wheel or a bell's mouth. `rim` colours its edge.
export function nbkDisc(K: NbkKit, p: number, n: number, y: number, r: number, th: number, c: number, o: { m?: number; rim?: number; tag?: number; back?: boolean } = {}) {
  const m = o.m ?? 10, at = (i: number, q: number): NbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * r, q, y + Math.cos(f) * r]; }; houseTop(K, y + r);
  for (let i = 1; i + 1 < m; i++) { nbkTri(K, at(0, n), at(i, n), at(i + 1, n), [0, -1, 0], c, o.tag); if (o.back) nbkTri(K, at(0, n + th), at(i, n + th), at(i + 1, n + th), [0, 1, 0], c, o.tag); }
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2; nbkQuad(K, at(i - 1, n), at(i, n), at(i, n + th), at(i - 1, n + th), [Math.sin(f), 0, Math.cos(f)], o.rim ?? shade(c, 0.8)); }
}
// A round duct through points, `sides`-sided, mitred at each turn. `mouth` closes its last end in that colour, and `foot` its first.
export function nbkTube(K: NbkKit, pts: readonly NbkPt[], r: number, c: number, o: { sides?: number; mouth?: number; foot?: number } = {}) {
  const m = o.sides ?? 6, sub = (A: NbkPt, B: NbkPt) => [B[0] - A[0], B[1] - A[1], B[2] - A[2]], unit = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((q) => q / l); }, x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const D = pts.slice(1).map((q, i) => unit(sub(pts[i], q))); let u = unit(x(D[0], Math.abs(D[0][1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), w = x(D[0], u); houseTop(K, Math.max(...pts.map((q) => q[2])) + r);
  let ring = Array.from({ length: m }, (_, i) => { const f = (i + 0.5) / m * Math.PI * 2; return [0, 1, 2].map((k) => pts[0][k] + (u[k] * Math.cos(f) + w[k] * Math.sin(f)) * r); });
  if (o.foot !== undefined) for (let i = 1; i + 1 < m; i++) nbkTri(K, ring[0] as unknown as NbkPt, ring[i] as unknown as NbkPt, ring[i + 1] as unknown as NbkPt, D[0].map((v) => -v) as unknown as NbkPt, o.foot);
  for (let i = 0; i < D.length; i++) {
    const cut = i + 1 < D.length ? unit([0, 1, 2].map((k) => D[i][k] + D[i + 1][k])) : D[i], Q = pts[i + 1] as unknown as number[], next = ring.map((v) => { const t = dot([0, 1, 2].map((k) => Q[k] - v[k]), cut) / dot(D[i], cut); return [0, 1, 2].map((k) => v[k] + D[i][k] * t); }), mid = [0, 1, 2].map((k) => (pts[i][k] + Q[k]) / 2);
    for (let j = 0; j < m; j++) { const A = ring[j], B = ring[(j + 1) % m], C = next[(j + 1) % m], E = next[j], g = [0, 1, 2].map((k) => (A[k] + B[k] + C[k] + E[k]) / 4 - mid[k]), h = g.map((v, k) => v - D[i][k] * dot(g, D[i])) as unknown as NbkPt; nbkQuad(K, A as unknown as NbkPt, B as unknown as NbkPt, C as unknown as NbkPt, E as unknown as NbkPt, h, shade(c, 0.88 + 0.14 * Math.max(0, h[2] / r))); } ring = next;
  }
  if (o.mouth !== undefined) { const h = D[D.length - 1] as unknown as NbkPt; for (let i = 1; i + 1 < m; i++) nbkTri(K, ring[0] as unknown as NbkPt, ring[i] as unknown as NbkPt, ring[i + 1] as unknown as NbkPt, h, o.mouth); }
}
// A ship's vent on a roof: a pipe that bends to the street and opens in a dark mouth (`dir` -1), or to an end of the lot (0: toward p = 0, 1: toward p = w).
export const nbkVent = (K: NbkKit, p: number, n: number, y0: number, h: number, r: number, c: number, dir = -1) => { const e = r * 1.7, q: NbkPt = dir < 0 ? [p, n - e, y0 + h] : [p + (dir ? e : -e), n, y0 + h]; nbkTube(K, [[p, n, y0], [p, n, y0 + h], q], r, c, { mouth: 0x23303a }); };

// ---- bars, hooks and lamps ------------------------------------------------------------------------------------------
// Upright posts on the ground, clear of the way to the door: one that would stand in it moves to its edge.
export function nbkPostsAt(K: NbkKit, ps: readonly number[], th: number): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.06, Math.min(K.w - th / 2 - 0.06, q)); const g = Math.max(K.q1 - K.pd, K.lane + 0.14) + th / 2 + 0.03; if (Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.05 && p < K.w - th / 2 - 0.05 && !out.some((v) => Math.abs(v - p) < th + 0.25)) out.push(p); } return out;
}
export const nbkPost = (K: NbkKit, p: number, n: number, y0: number, y1: number, th: number, c: number) => { nbkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, "flr"); kitFine(K, () => nbkBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, "b")); };
// A rail over p0..p1 at n on a floor at y. Its top bar stays from afar. `solid` makes it a sheet in colour c.
export function nbkRail(K: NbkKit, p0: number, p1: number, n: number, y: number, c: number, solid = false) {
  n = houseOut(K, y, n); p0 = nbkLo(K, p0, y, n); p1 = nbkHi(K, p1, y, n); if (p1 - p0 < 0.35) return; if (solid) { nbkBox(K, p0, p1, n, n + 0.07, y + 0.05, y + 1, c, "fb"); return; } nbkBox(K, p0, p1, n, n + 0.07, y + 0.88, y + 0.99, c, "f");
  kitFine(K, () => { nbkBox(K, p0, p1, n, n + 0.07, y + 0.88, y + 0.99, c, "bt"); nbkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.45, y + 0.52, c, "f"); const m = sbRound((p1 - p0) / 1.7, 1, 10); for (let i = 0; i <= m; i++) { const p = p0 + 0.04 + (p1 - p0 - 0.08) * i / m; sbQ(K.F, p - 0.035, p + 0.035, -n + 0.012, y, y + 0.88, c); } });
}
// A platform or a canopy over p0..p1 from the wall at nw out to `no`, its top at y and `th` thick. `lit` makes its underside shine.
export function nbkShelf(K: NbkKit, p0: number, p1: number, no: number, nw: number, y: number, th: number, c: number, lit = false) { no = houseOut(K, y - th, no); if (nw - no < 0.1) return no; nbkBox(K, p0, p1, no, nw, y - th, y, c, "ft"); kitFine(K, () => nbkBox(K, p0, p1, no, nw, y - th, y, c, "lru", lit ? { under: NBK_AMBER } : {})); if (lit) kitFine(K, () => nbkQuad(K, [nbkLo(K, p0 + 0.1, 0, -1), no + 0.08, y - th - 0.014], [nbkHi(K, p1 - 0.1, 0, -1), no + 0.08, y - th - 0.014], [nbkHi(K, p1 - 0.1, 0, -1), nw - 0.02, y - th - 0.014], [nbkLo(K, p0 + 0.1, 0, -1), nw - 0.02, y - th - 0.014], [0, 0, -1], NBK_AMBER, KIT_SHINE)); return no; }
// A flat ribbon `wd` wide along points [p, y], from n to n + th: a hook, a cable's curve, a letterless sign's outline.
export function nbkCurl(K: NbkKit, pts: NbkLine, n: number, th: number, wd: number, c: number, o: { tag?: number; back?: boolean; taper?: number } = {}) {
  const m = pts.length - 1, nm = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), at = (i: number, k: number, q: number): NbkPt => { const e = k * wd / 2 * (1 - (o.taper ?? 0) * i / m); return [pts[i][0] + nm[i][0] * e, q, pts[i][1] + nm[i][1] * e]; }; houseTop(K, Math.max(...pts.map((q) => q[1])));
  for (let i = 0; i < m; i++) { nbkQuad(K, at(i, -1, n), at(i + 1, -1, n), at(i + 1, 1, n), at(i, 1, n), [0, -1, 0], c, o.tag); if (o.back !== false) nbkQuad(K, at(i, -1, n + th), at(i + 1, -1, n + th), at(i + 1, 1, n + th), at(i, 1, n + th), [0, 1, 0], c, o.tag); for (const k of [-1, 1]) kitFine(K, () => nbkQuad(K, at(i, k, n), at(i + 1, k, n), at(i + 1, k, n + th), at(i, k, n + th), [nm[i][0] * k, 0, nm[i][1] * k], shade(c, 0.8), o.tag)); }
}
// A crane's hook, `h` tall, hanging from (p, n, y): a block and the hook under it.
export function nbkHook(K: NbkKit, p: number, n: number, y: number, h: number, c: number, block = K.dark) {
  const r = h * 0.25, yc = y - h + r * 1.25, th = h * 0.13; nbkBox(K, p - h * 0.13, p + h * 0.13, n - th * 0.3, n + th * 1.3, y - h * 0.34, y, block, "fblru"); const L: [number, number][] = [[p, y - h * 0.34], [p, yc + r * 1.1]]; for (let i = 0; i <= 7; i++) { const f = Math.PI * (0.42 - 1.42 * i / 7); L.push([p + Math.cos(f) * r, yc + Math.sin(f) * r]); } L.push([p - r * 1.02, yc + r * 0.45]); nbkCurl(K, L, n, th, h * 0.13, c, { taper: 0.35 });
}
// A small lamp that shines red after dark, on a mast or the corner of a frame.
export const nbkRed = (K: NbkKit, p: number, n: number, y: number, r = 0.14) => nbkBox(K, p - r, p + r, n - r, n + r, y, y + r * 2, NBK_RED, "fblrt", { tag: KIT_SHINE });
// Rails and rungs up a wall face from y0 to y1 at t.
const nbkLadder = (K: NbkKit, F: SbFace, t: number, o: number, y0: number, y1: number, c: number) => kitFine(K, () => { for (const q of [-0.22, 0.17]) sbQ(F, t + q, t + q + 0.05, o + 0.1, y0, y1, c); for (let y = y0 + 0.4; y < y1; y += 0.75) sbQ(F, t - 0.17, t + 0.17, o + 0.09, y, y + 0.05, c); });
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
function nbkStair(K: NbkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number) {
  const k = Math.sign(p1 - p0); for (const [q, h] of [[n0, -1], [n1, 1]]) nbkQuad(K, [p0, q, y0 - 0.02], [p1, q, y1 - 0.32], [p1, q, y1], [p0, q, y0 + 0.3], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); nbkQuad(K, [p0, n0, y0 - 0.02], [p1, n0, y1 - 0.32], [p1, n1, y1 - 0.32], [p0, n1, y0 - 0.02], [k, 0, -1], shade(c, 0.6)); nbkQuad(K, [p0, n0 + 0.02, y0 + 0.2], [p1, n0 + 0.02, y1 - 0.08], [p1, n1 - 0.02, y1 - 0.08], [p0, n1 - 0.02, y0 + 0.2], [-k, 0, 1], shade(c, 0.8)); kitFine(K, () => { nbkBar(K, [p0, n0 + 0.05, y0 + 1.1], [p1, n0 + 0.05, y1 + 0.95], 0.08, c); for (let i = 0; i < 4; i++) { const u = i / 3, p = p0 + (p1 - p0) * u, y = y0 + (y1 - y0) * u; nbkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y + 0.1, y + 1, c, "flr"); } });
}
// A chimney, with a pot where it is brick.
export function nbkStack(K: NbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, band?: number) {
  nbkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); nbkBox(K, p0 - 0.09, p1 + 0.09, n0 - 0.09, n1 + 0.09, y1, y1 + 0.2, band ?? shade(c, 1.15), "ftlr"); kitFine(K, () => { nbkBox(K, p0 - 0.09, p1 + 0.09, n0 - 0.09, n1 + 0.09, y1, y1 + 0.2, band ?? shade(c, 1.15), "bu"); if (band !== undefined) nbkBox(K, p0 - 0.02, p1 + 0.02, n0 - 0.02, n1 + 0.02, y1 - 0.8, y1 - 0.35, band, "fblr"); const [x, z] = sbPt(K.F, (p0 + p1) / 2, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.4, z, 0.14, 0.42, 0x8a5a44, 5); });
}
// Four legs from the square `lo` at y0 to `hi` at y1, as a yard gantry or a crane's portal has, with a sill beam along each side and braces on the front.
export function nbkLegs(K: NbkKit, lo: NbkRect, y0: number, hi: NbkRect, y1: number, th: number, c: number, brace = false) {
  const V = (i: number, u: number): NbkPt => { const p = i === 0 || i === 3 ? 0 : 1, n = i < 2 ? 2 : 3; return [lo[p] + (hi[p] - lo[p]) * u, lo[n] + (hi[n] - lo[n]) * u, y0 + (y1 - y0) * u]; }; for (let i = 0; i < 4; i++) nbkBar(K, V(i, 0), V(i, 1), th, c); if (brace) { nbkBar(K, V(0, 0.04), V(1, 0.96), th * 0.55, c); kitFine(K, () => { nbkBar(K, V(0, 0.96), V(3, 0.04), th * 0.55, c); nbkBar(K, V(1, 0.96), V(2, 0.04), th * 0.55, c); }); }
}
// The paving of an undercroft before a ground floor that stands back (nbkUnder): the floor at the ground, and the lit ceiling under what is over it at y.
export function nbkCroft(K: NbkKit, p0: number, p1: number, y: number, lit = true) { if (K.G < 0.3) return; for (const [q, r] of [[p0, Math.min(p1, K.pd - K.lane)], [Math.max(p0, K.pd + K.lane), p1]]) if (r - q > 0.1) sbFlat(K.F, q, r, -K.G, -0.02, SB_G + 0.03, 0xb4bcc0); nbkQuad(K, [p0, 0.02, y], [p1, 0.02, y], [p1, K.G, y], [p0, K.G, y], [0, 0, -1], lit ? lerpColor(NBK_AMBER, 0xffffff, 0.2) : shade(K.pale, 0.6), lit ? KIT_SHINE : undefined); }
// Tiles of an atlas kind for a whole wall (NbkSpec.tile): ribbons of glass, a grid of offices and a curtain of glass.
export const NBK_TILE = { ribbon: (v: number) => sbVar(FACADE.RIBBON, v % 4), office: (v: number) => sbVar(FACADE.OFFICE, v % 4), glass: (v: number) => sbVar(FACADE.CURTAIN, [1, 3][v % 2]), slot: (v: number) => sbVar(FACADE.BRUTALIST, v % 4), pair: FACADE.PUNCHED + 64 };
// A body of `f` storeys on the ground, over R: the ground floor's windows by `g` and the upper ones' by `u`. Its height is returned.
export function nbkBody(K: NbkKit, R: NbkRect, f: number, c: number, o: NbkSpec & { g?: string; u?: string; low?: number; extra?: number } = {}) {
  const top = houseY(K, f) + (o.extra ?? 0), set = (fr?: string): NbkSpec => ({ ...o, fr }); if (f < 2) { nbkMass(K, R[0], R[1], R[2], R[3], SB_G, top, o.low ?? c, set(o.g)); return top; }
  nbkMass(K, R[0], R[1], R[2], R[3], SB_G, K.h1, o.low ?? c, { ...set(o.g), top: undefined, paint: undefined }); nbkMass(K, R[0], R[1], R[2], R[3], K.h1, top, c, { ...set(o.u ?? o.g), rows: f - 1 }); return top;
}
