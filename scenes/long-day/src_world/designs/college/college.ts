// The kit that Elm Grove's buildings are put together with (houses.ts, shops.ts, towers.ts): a college town of
// brick with pale stone, under slate.
//
// A building is a few **masses** (chkMass: a box whose windows are written as a row of letters) under roofs that are **profiles** (chkRoof: a line of points drawn out along the
// lot's depth or along the street, which makes a gable, a gambrel, a saw roof, a butterfly or a folded plate alike). The college's own pieces stand on them: gables with raised stone
// copings (chkCoped), buttresses, pinnacles, columns, turrets, cupolas with a lamp in them, domes and chimneys. A shop's ground floor is chkGround's.
//
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a porch as deep as its entrance's recess the whole ground floor stands back at the door's plane (ChkKit.N).
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the columns, and the windows' pictures.
import type { ChkKit, ChkPane, ChkPt, ChkSkin } from "../../../src/kit/college.ts";
import type { SbCrop, SbFace } from "../../../src/streetblocks.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import { CHK_GOODS, chkBox, chkColumn, chkDrum, chkFit, chkGlow, chkHi, chkInset, chkLo, chkMass, chkPane, chkPost, chkRail, chkRolls, chkRoof, chkShows, chkTile } from "../../../src/kit/college.ts";
import { HOUSE_AMBER, houseCone, houseEnd, houseGable, houseKnees, houseLess, houseOut, housePostsAt, houseQuad, houseTaper, houseTop, houseTri } from "../../../src/kit/house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { SB_G, SB_LOW, sbFlat, sbPic, sbPt, sbQ, sbRound, sbVar, sbWall } from "../../../src/streetblocks.ts";
import { entryCut } from "../../../src/streetdoors.ts";

export const CHK_GOLD = 0xe3b23c;   // (facade.ts aux.z: a face that shines in its own colour after dark; and a plain piece of a sash, which is lit in warm light alone)

// ---- what is seen in the windows ---------------------------------------------------------------------------
// The material sets each room's blind, curtains and goods (facade.ts). A shop with a display of its own has a plain piece of
// the glass, above the height where the material stands goods, and the display is drawn before it.
const CHK_GLASS = (v: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, v), 8, 24, 120, 59], CHK_PAINTS = [0x8c1f30, 0xe3b23c, 0x1f5a44, 0x2f4468, 0xefe4c8, 0xb8643c, 0x5a7f8c, 0x6a4058, 0xc9b48e];
// Display `kind` over a..z and u..v before the glass at o.
function chkShow(K: ChkKit, F: SbFace, a: number, z: number, o: number, u: number, v: number, kind: number) {
  const W = z - a, H = v - u, m = (a + z) / 2, R = chkRolls(K, K.cell), c = (i: number) => CHK_PAINTS[Math.floor(R(i) * 9)], flip = R(0) < 0.5; if (W < 0.7 || H < 1) return;
  // (A piece that crosses one drawn before it stands a step farther out.)
  const set: [number, number, number, number, number][] = [], out = (A: number, B: number, C: number, D: number) => { let e = 0; while (set.some((q) => q[4] === e && q[0] < B && q[1] > A && q[2] < D && q[3] > C)) e++; set.push([A, B, C, D, e]); return o + 0.02 + e * 0.014; };
  const box = (p: number, q: number, y0: number, y1: number, col: number) => { const A = flip ? a + z - q : p, B = flip ? a + z - p : q, A2 = Math.max(a, A), B2 = Math.min(z, B), v1 = Math.min(v, y1); if (B2 - A2 > 0.03 && v1 - y0 > 0.02) sbQ(F, A2, B2, out(A2, B2, y0, v1), y0, v1, col); };
  const fan = (P: readonly (readonly [number, number])[], col: number) => { const X = P.map(([p]) => Math.max(a, Math.min(z, flip ? a + z - p : p))), Y = P.map((q) => q[1]), at = out(Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)), O = sbPt(F, 0, 0), N = sbPt(F, 0, 1), g = P.map(([, y], i): [number, number, number] => { const [x, q] = sbPt(F, X[i], at); return [x, y, q]; }); for (let i = 2; i < g.length; i++) K.s.tri(...g[0], ...g[i - 1], ...g[i], col, [N[0] - O[0], 0, N[1] - O[1]]); };
  const disc = (p: number, y: number, r: number, col: number) => fan(Array.from({ length: 7 }, (_, i) => [p + Math.cos(i / 7 * Math.PI * 2) * r, y + Math.sin(i / 7 * Math.PI * 2) * r] as const), col);
  const row = (w: number, hi: number, f: (p: number, i: number) => void) => { const n = sbRound(W / w, 1, hi); for (let i = 0; i < n; i++) f(a + W * (i + 0.5) / n, i); };
  kitFine(K, () => {
    if (kind === 0) row(1.5, 3, (p, i) => { const y = u + 0.45 + 0.35 * R(i + 1); box(p - 0.04, p + 0.04, u, y, 0x4a3428); fan([[p, y], [p, y + 0.52], [p - 0.48, y + 0.66], [p - 0.48, y + 0.14]], 0xf4ecd8); fan([[p, y], [p + 0.48, y + 0.14], [p + 0.48, y + 0.66], [p, y + 0.52]], 0xd8ccb0); });
    else if (kind === 1) row(1.6, 3, (p, i) => { const col = i ? c(i + 1) : K.hue, y = u + 0.1; fan([[p - 0.42, y], [p + 0.42, y], [p + 0.2, y + 1.25], [p - 0.2, y + 1.25]], col); box(p - 0.36, p + 0.36, y + 0.95, y + 1.2, shade(col, 0.8)); disc(p, y + 1.44, 0.14, 0xd8b898); });
    else if (kind === 2) { const p = a + W * (0.3 + 0.4 * R(1)), y = u + 0.95; box(p - 0.32, p + 0.32, u, u + 0.12, 0x4a3428); box(p - 0.06, p + 0.06, u + 0.12, y - 0.4, 0xe3b23c); disc(p, y, 0.5, 0x5a9ab0); fan([[p - 0.3, y - 0.1], [p + 0.1, y - 0.25], [p + 0.22, y + 0.2], [p - 0.15, y + 0.32]], 0x7a9a58); }
    else if (kind === 3) row(2, 3, (p, i) => { box(p - 0.5, p + 0.5, u + 0.6, u + 0.68, 0xd8b070); box(p - 0.04, p + 0.04, u, u + 0.6, 0x2a2e30); box(p - 0.92, p - 0.62, u, u + 0.42, K.hue); box(p + 0.62, p + 0.92, u, u + 0.42, K.hue); box(p - 0.015, p + 0.015, v - H * 0.24, v, 0x2a2e30); fan([[p - 0.26, v - H * 0.24 - 0.2], [p + 0.26, v - H * 0.24 - 0.2], [p, v - H * 0.24 + 0.08]], i % 2 ? 0xe3b23c : 0x8c1f30); });
    else if (kind === 4) row(0.62, 7, (p, i) => fan([[p - 0.25, v - 0.32], [p + 0.25, v - 0.32], [p, v - 0.95]], [K.hue, 0xe3b23c, 0xefe4c8][i % 3]));
    else if (kind === 5) row(1.6, 3, (p, i) => { const h = 0.7 + 0.6 * R(i + 1), g = i % 2 ? 0x5a8a4a : 0x3f7048; fan([[p - 0.24, u + 0.38], [p + 0.24, u + 0.38], [p + 0.17, u], [p - 0.17, u]].reverse() as [number, number][], 0xb8643c); fan([[p - 0.1, u + 0.38], [p + 0.1, u + 0.38], [p + 0.5, u + 0.4 + h * 0.6], [p + 0.12, u + 0.4 + h], [p - 0.42, u + 0.4 + h * 0.75]], g); });
    else { row(1.1, 4, (p, i) => { const r = 0.2 + 0.1 * R(i + 1); disc(p, u + r + 0.02, r, [0xb8643c, 0xf4ecd8, 0x8a5a30, 0xe3b23c][(i + Math.floor(R(7) * 4)) % 4]); }); fan([[m - 0.42, v - 0.35], [m - 0.6, v - 0.75], [m - 0.34, v - 0.82], [m - 0.34, v - 1.25], [m + 0.34, v - 1.25], [m + 0.34, v - 0.82], [m + 0.6, v - 0.75], [m + 0.42, v - 0.35]], K.hue); }
  });
}

// ---- ground floors with shops ----------------------------------------------------------------------------
type ChkHead = "flat" | "round" | "point" | "low";   // (the openings' heads; "low" is a flat arch)
export interface ChkGroundSpec { head?: ChkHead; pitch?: number; pier?: number; rec?: number; c?: number; k?: ChkSkin; fill?: "old" | "new" | "glass" | "steel" | "roller" | "lobby" | "plain"; stall?: number; y0?: number; keystone?: boolean; max?: number; ends?: boolean; n1?: number; skip?: (i: number, n: number) => boolean; under?: number }
// The front wall of a ground floor from p0 to p1 at n, up to `top`, opened by bays of glass that stand `rec` behind its piers, their heads at `yh`; and the same on an end on a street, back to n1. The bay the
// entrance is in is wall. Over a shop yh is 1 m or more under `top`, for its sign. The caller draws the body behind it from n + rec + 0.06 in (chkMass without its "f").
export function chkGround(K: ChkKit, p0: number, p1: number, n: number, yh: number, top: number, o: ChkGroundSpec = {}) {
  const c = o.c ?? K.wall, rec = o.rec ?? 0.24, kind = o.head ?? "flat", pier = o.pier ?? 0.5, tile = chkTile(o.k ?? K.skin), pitch = o.pitch ?? 3.6, y0 = o.y0 ?? SB_G, E = K.E, v0 = K.b.shop + K.Mi(97, 4), stall = o.stall ?? (o.fill === "old" || o.fill === undefined ? 0 : 0.35);
  const wall = (F: SbFace, at: number, t0: number, t1: number, u: number, v: number, col = c) => { if (t1 - t0 > 0.01 && v - u > 0.01) sbQ(F, t0, t1, at, u, v, col, tile, t0 / 3.4, (t1 - t0) / 3.4, u / 3.4, (v - u) / 3.4); };
  const bays = (F: SbFace, at: number, t0: number, t1: number, tag: number, c0 = false, c1 = false) => {   // (c0 and c1: its pier at t0 or t1 stands on a corner of two arcades, and is as thick as they are deep)
    const len = t1 - t0, m = sbRound(len / pitch, 1, o.max ?? 7), q = len / m, pw = Math.min(pier, q * 0.36), back = at - rec, e0 = c0 ? Math.max(pw / 2, rec + 0.02) : pw / 2, e1 = c1 ? Math.max(pw / 2, rec + 0.02) : pw / 2; if (len < 1.3) { wall(F, at, t0, t1, y0, top); return; }
    for (let i = 0; i <= m; i++) { const x = t0 + q * i, a = i ? x - (i < m ? pw / 2 : e1) : t0, z = i < m ? x + (i ? pw / 2 : e0) : t1; wall(F, at, i ? a : t0, i < m ? z : t1, y0, top); kitFine(K, () => { if (i) sbWall(F, a, back, a, at, -1, 0, y0, yh, shade(c, 0.8)); if (i < m) sbWall(F, z, back, z, at, 1, 0, y0, yh, shade(c, 0.86)); }); }
    for (let i = 0; i < m; i++) {
      const a = t0 + q * i + (i ? pw / 2 : e0), z = t0 + q * (i + 1) - (i < m - 1 ? pw / 2 : e1), w = z - a, cell = K.cell++, v = (v0 + i + tag) % 4, fill = o.fill ?? "old"; if (o.skip?.(i, m)) { wall(F, at, a, z, y0, top); chkPane(K, F, at, { a: (a + z) / 2 - Math.min(0.6, w * 0.4), z: (a + z) / 2 + Math.min(0.6, w * 0.4), u: y0 + 1, v: yh - 0.2, k: "t" }); continue; }
      const rise = kind === "flat" ? 0 : Math.min(kind === "low" ? w * 0.2 : kind === "point" ? w * 0.72 : w * 0.5, yh - y0 - 1.7), ys = yh - rise, P = kind === "flat" ? [] : kind === "point" ? [[0, 0], [0.13, 0.46], [0.3, 0.8], [0.5, 1], [0.7, 0.8], [0.87, 0.46], [1, 0]] : [[0, 0], [0.147, 0.707], [0.5, 1], [0.853, 0.707], [1, 0]];
      if (!P.length) wall(F, at, a, z, yh, top); else { const up = Math.min(top, yh + 0.02), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h: [number, number, number] = [H[0] - O[0], 0, H[1] - O[1]]; for (let j = 1; j < P.length; j++) { const [x0, z0] = sbPt(F, a + w * P[j - 1][0], at), [x1, z1] = sbPt(F, a + w * P[j][0], at), h0 = ys + rise * P[j - 1][1], h1 = ys + rise * P[j][1]; K.s.tri(x0, h0, z0, x1, h1, z1, x1, up, z1, c, h); K.s.tri(x0, h0, z0, x1, up, z1, x0, up, z0, c, h); } wall(F, at, a, z, up, top);
        kitFine(K, () => { const g = 0.16; for (let j = 1; j < P.length; j++) { const A = P[j - 1], B = P[j], f = (q: number[], e: number): [number, number, number] => { const [x, y] = sbPt(F, a + w * q[0] + (q[0] - 0.5) * 2 * e, at + 0.02); return [x, ys + rise * q[1] + q[1] * e, y]; }; K.s.tri(...f(A, 0), ...f(B, 0), ...f(B, g), K.trim, h); K.s.tri(...f(A, 0), ...f(B, g), ...f(A, g), K.trim, h); } if (o.keystone) sbQ(F, (a + z) / 2 - 0.13, (a + z) / 2 + 0.13, at + 0.05, yh - 0.05, yh + 0.42, K.trim); }); }
      if (stall && fill !== "roller") sbQ(F, a, z, back, y0, y0 + stall, o.under ?? shade(c, 0.8)); const u = y0 + (fill === "roller" ? 0 : stall);
      if (fill === "old" || fill === "new") { const e = fill === "old" ? 0.55 : 0; if (e) { sbQ(F, a, z, back, u, u + e, CHK_PAINTS[K.Mi(93, 4)]); kitFine(K, () => sbQ(F, a, z, back + 0.05, u + e - 0.06, u + e, 0xc9b48e)); } const show = chkShows(K, i + tag); sbPic(F, a, z, back, u + e, yh, (show < 0 ? CHK_GOODS : CHK_GLASS)(e ? K.Mi(94, 4) : 3), 0xffffff, cell); if (show >= 0) chkShow(K, F, a, z, back, u + e, yh - (kind === "flat" ? 0.05 : rise * 0.8), show); }
      else sbPic(F, a, z, back, u, yh, fill === "steel" ? [FACADE.VICT_MILL, 24, 30, 104, 100] : fill === "roller" ? [sbVar(FACADE.DOCK, v % 2), 18, 12, 110, 114] : fill === "lobby" ? [FACADE.OFFICE, 6, 10, 122, 94] : KIT_LIGHT, 0xffffff, cell);
      if (fill === "plain" || fill === "glass") kitFine(K, () => { const k = sbRound(w / 1.5, 1, 4); for (let j = 1; j < k; j++) sbQ(F, a + w * j / k - 0.05, a + w * j / k + 0.05, back + 0.02, u, yh - (kind === "flat" ? 0 : rise * 0.5), 0x39444a); });   // (glass that is lit in warm light alone)
      if (kind === "flat") kitFine(K, () => sbFlat(F, a, z, back, at, yh, shade(c, 0.6), -1));
      if (K.b.done.includes("awning") && kind === "flat" && w > 1.6) { const y = Math.max(SB_LOW, yh), out = Math.min(1.05, F.high), O2 = [a + 0.08, z - 0.08]; for (const k of [1, -1]) { const A = sbPt(F, O2[0], out), B = sbPt(F, O2[1], out), C = sbPt(F, O2[1], at + 0.03), D = sbPt(F, O2[0], at + 0.03), H = sbPt(F, 0, k), O = sbPt(F, 0, 0), h: [number, number, number] = [H[0] - O[0], k, H[1] - O[1]], col = k > 0 ? K.hue : shade(K.hue, 0.55); K.s.tri(A[0], y, A[1], B[0], y, B[1], C[0], y + 0.72, C[1], col, h); K.s.tri(A[0], y, A[1], C[0], y + 0.72, C[1], D[0], y + 0.72, D[1], col, h); } }
    }
  };
  const has = Math.abs(n - K.N) < 0.02 && p0 < K.pd && p1 > K.pd, k0 = has ? Math.max(p0, K.q0 - 0.12) : p1, k1 = has ? Math.min(p1, K.q1 + 0.12) : p1, near = (t: number, e: number) => Math.abs(t - e) < 1.3, d0 = near(k0, p0) ? p0 : k0, d1 = near(k1, p1) ? p1 : k1;
  const turn = (e: 0 | 1) => o.ends !== false && K.ends[e] === "street" && (e ? p1 > K.w - 0.4 : p0 < 0.4);
  if (d0 > p0) bays(K.F, -n, p0, d0, 0, turn(0), !has && turn(1)); if (has) { if (d1 < p1) bays(K.F, -n, d1, p1, 3, false, turn(1)); const C = K.open ? null : entryCut(K.b); if (C && E) { const l = K.pd - (C.a1 - C.a0) / 2 + 0.01, r = K.pd + (C.a1 - C.a0) / 2 - 0.01; wall(K.F, -n, d0, l, y0, top); wall(K.F, -n, r, d1, y0, top); wall(K.F, -n, l, r, C.y1 - 0.01, top); } else wall(K.F, -n, d0, d1, y0, top); kitFine(K, () => { if (d0 > p0) sbWall(K.F, d0, -n - rec, d0, -n, -1, 0, y0, yh, shade(c, 0.8)); if (d1 < p1) sbWall(K.F, d1, -n - rec, d1, -n, 1, 0, y0, yh, shade(c, 0.8)); }); }
  for (const e of [0, 1] as const) if (turn(e)) bays(houseEnd(K, e), e ? p1 - K.w : -p0, n, o.n1 ?? K.d, 5 + e, true);
}

// ---- roofs -------------------------------------------------------------------------------------------
export type ChkQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function chkHip(K: ChkKit, R: ChkQuadR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1): ChkQuadR {
  const lo: ChkQuadR = [chkLo(K, R[0] - e, y, R[2] - e), chkHi(K, R[1] + e, y, R[2] - e), houseOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: ChkQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  houseTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : "seam", top: cut < 1 ? shade(c, 0.9) : undefined }); chkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); kitFine(K, () => { chkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu"); for (const [u, v] of [[R[0], lo[0] + 0.07], [lo[1] - 0.07, R[1]]]) if (v - u < 0.15 && v > u) sbFlat(K.F, u, v, -R[3], -R[2], y - 0.004, K.wall); }); return hi;   // (Where an eave is held in at a neighbour, a ledge joins it to the wall.)
}

// ---- posts, porches, chimneys and turrets ----------------------------------------------------------------
// A square timber between two points. A thin one has no back, unless it is `full`.
export function chkBar(K: ChkKit, P: ChkPt, Q: ChkPt, th: number, c: number, full = false) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: ChkPt, i: number, j: number): ChkPt => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as ChkPt, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % 4], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as ChkPt; if (th < 0.2 && h[1] > 1.2 && !full) continue; houseQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function chkRails(K: ChkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { const way: ChkPane = { a: K.pd - K.lane - 0.14, z: K.pd + K.lane + 0.14, u: 0, v: K.ky, k: "" }; for (const [a, z] of houseLess(p0, p1, [way], y + 0.1, y + 0.9)) chkRail(K, a, z, n, y, c, x); }
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function chkDeck(K: ChkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb89868, 0.55), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: ChkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? houseLess(p0, p1, [way], 0, 1) : []) chkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) chkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? houseLess(p0, p1, [way], 0, 1) : []) { chkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flrt", c); }
  chkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
export interface ChkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function chkPorch(K: ChkKit, o: ChkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = houseOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], q0 = chkLo(K, o.p0, y, no), q1 = chkHi(K, o.p1, y, no), p0 = W[0] ? 0.08 : q0 + chkInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + chkInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  const beam = c === K.post ? K.trim : c; for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    houseQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); for (const [w, P] of [[W[0], P0], [W[1], P1]] as const) if (w) houseQuad(K, [P(u), nb, y + t], [P(v), nb, y + t], [P(v), nb, z], [P(u), nb, a], [0, 1, 0], beam); if (W[0]) houseQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) houseQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) houseQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  kitFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; houseQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  chkBox(K, p0, p1, no, nw, y, y + t, beam, "flr"); if (o.lit !== false) chkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { chkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); chkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = housePostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { chkPost(K, p, at, foot, y, th, c, o.turned); houseKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) chkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) chkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { chkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) chkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb89868, 0.55), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) chkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head`.
export function chkGallery(K: ChkKit, p0: number, p1: number, nw: number, no: number, y: number, head: number, o: { posts?: number; c?: number; x?: boolean; turned?: boolean; th?: number; lit?: boolean; under?: number } = {}) {
  const c = o.c ?? K.post, th = o.th ?? 0.17, f = houseOut(K, y - 0.2, no), a = chkLo(K, p0, y - 0.2, f), z = chkHi(K, p1, y - 0.2, f), at = f + 0.07; chkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "f"); kitFine(K, () => chkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "lr")); chkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "t", lerpColor(K.dark, 0xb89868, 0.55)); if (o.lit !== false) chkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  const m = o.posts ?? sbRound((z - a) / 2.6, 1, 9), ps = Array.from({ length: m + 1 }, (_, i) => a + th / 2 + 0.05 + (z - a - th - 0.1) * i / m); for (const p of ps) { if (head > y) { chkPost(K, p, at, y + 0.02, head, th, c); houseKnees(K, p, at + th * 0.4, head, 0.5, c, a, z); } if (o.under !== undefined) { const q = housePostsAt(K, [p], th, SB_G)[0], g = Math.max(at + 0.01, -K.room); if (q !== undefined) { chkPost(K, q, g, o.under, y - 0.2, th, c, o.turned); houseKnees(K, q, g + th * 0.4, y - 0.2, 0.5, c, a, z); } } }
  chkRail(K, a + th, z - th, at + th / 2 - 0.035, y + 0.02, c, o.x);
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1. `back` closes its rear where it stands clear of the roof behind.
export function chkDormer(K: ChkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number; back?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; chkBox(K, a, z, n, n1, y, y + h, c, o.back ? "fblr" : "flr"); chkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) chkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, back: o.back ?? false, lines: "none" }); else chkRoof(K, "N", houseGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", back: o.back ?? false, lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function chkBay(K: ChkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = houseOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = chkInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) houseQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; chkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) chkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { houseTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); houseTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: ChkPt[] = [[a - e, n, y1], [a + k - e * 0.5, houseOut(K, y1, N - e), y1], [z - k + e * 0.5, houseOut(K, y1, N - e), y1], [z + e, n, y1]], T: ChkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; houseTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); houseQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); houseTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); kitFine(K, () => houseQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}

// ---- the college's own pieces ------------------------------------------------------------------------------
// A gable whose front wall stands up past the slates under a stone coping, over the wall from a to z that ends at y. `kneel` puts a block on each shoulder, and `tip` a finial. `ax` "P" is a gable at an end of the building.
interface ChkCopeSpec { wall?: number; k?: ChkSkin; wins?: ChkPane[]; kneel?: number; tip?: number; c?: number; back?: boolean; e0?: number; e1?: number; lift?: number; stone?: number; lines?: "seam" | "rows" | "none"; body?: number }
export function chkCoped(K: ChkKit, a: number, z: number, n0: number, n1: number, y: number, rise: number, o: ChkCopeSpec = {}) {
  const up = o.lift ?? 0.34, m = (a + z) / 2, wall = o.wall ?? K.wall, c = o.stone ?? K.stone, F = K.F, n = n0 + chkInset(K, "f", n0, a, z, y, y + rise + up), t = 0.32, sl = Math.hypot((z - a) / 2, rise) / ((z - a) / 2), h = up + 0.02, w = Math.min(0.24 * sl, h - 0.02), A = chkLo(K, a, y, n - 0.05), Z = chkHi(K, z, y, n - 0.05);
  chkRoof(K, "N", houseGable(a, z, y, rise), n + t - 0.02, n1, { fo: 0, e0: o.e0 ?? 0.2, e1: o.e1 ?? 0.2, end: wall, back: o.back ?? true, c: o.c, th: 0.12, lines: o.lines, k: "plain", wall: o.body }); houseTop(K, y + rise + up);
  houseQuad(K, [A, n, y], [A, n, y + h - w], [m, n, y + rise + h - w], [Z, n, y + h - w], [0, -1, 0], wall); houseTri(K, [A, n, y], [Z, n, y + h - w], [Z, n, y], [0, -1, 0], wall);
  for (const [e, k] of [[A, -1], [Z, 1]] as const) { houseQuad(K, [e, n - 0.05, y + h], [m, n - 0.05, y + rise + h], [m, n + t, y + rise + h], [e, n + t, y + h], [k, 0, 1], shade(c, 1.05)); houseQuad(K, [e, n - 0.05, y + h - w], [m, n - 0.05, y + rise + h - w], [m, n - 0.05, y + rise + h], [e, n - 0.05, y + h], [0, -1, 0], c);
    kitFine(K, () => { houseQuad(K, [e, n + t, y], [m, n + t, y + rise], [m, n + t, y + rise + h], [e, n + t, y + h], [0, 1, 0], shade(wall, 0.85)); if (!o.kneel) houseQuad(K, [e, n - 0.05, y - 0.02], [e, n + t, y - 0.02], [e, n + t, y + h], [e, n - 0.05, y + h], [k, 0, 0], shade(c, 0.9)); }); if (o.kneel) chkBox(K, k < 0 ? e - 0.08 : e - o.kneel + 0.08, k < 0 ? e + o.kneel - 0.08 : e + 0.08, n - 0.12, n + t + 0.04, y - 0.15, y + h + 0.16, c, "flrt"); }
  if (o.tip) chkPinnacle(K, m, n + 0.13, y + rise + h - 0.1, o.tip, 0.17, c); for (const q of chkFit(houseGable(a, z, y + 0.2, rise), o.wins)) chkPane(K, F, -n, q, K.trim);
}
// A small spire of stone on a square block.
export function chkPinnacle(K: ChkKit, p: number, n: number, y: number, h: number, r = 0.2, c = K.stone) { const [x, z] = sbPt(K.F, Math.max(r + 0.05, Math.min(K.w - r - 0.05, p)), -n); chkBox(K, p - r, p + r, n - r, n + r, y, y + h * 0.4, c, "fblr"); K.s.cone(x, y + h * 0.7, z, r * 1.75, h * 0.62, shade(c, 1.05), 4, 0, Math.PI / 4); houseTop(K, y + h); }
// A buttress of two stages with sloped stone heads, before a wall at n, `out` deep at the foot. It keeps off the entrance and out of the pavement.
export function chkButtress(K: ChkKit, p: number, n: number, y0: number, y1: number, out = 0.5, w = 0.5, c = K.wall, stone = K.stone) {
  if (y0 < K.ky && p + w / 2 > K.q0 - 0.12 && p - w / 2 < K.q1 + 0.12) return; p = Math.max(w / 2 + 0.06, Math.min(K.w - w / 2 - 0.06, p)); const ym = y0 + (y1 - y0) * 0.55, a = p - w / 2, z = p + w / 2;
  const tier = (u: number, v: number, o: number, last: boolean) => { const f = houseOut(K, u, n - o); if (n - f < 0.05) return; chkBox(K, a, z, f, n, u, v, c, "flr"); const g = last ? n : Math.min(n, f + (n - f) * 0.5), e = f - 0.04; houseQuad(K, [a - 0.03, Math.max(e, houseOut(K, v, e)), v], [z + 0.03, Math.max(e, houseOut(K, v, e)), v], [z + 0.03, g, v + 0.42], [a - 0.03, g, v + 0.42], [0, -1, 1], shade(stone, 1.05)); kitFine(K, () => { for (const k of [-1, 1]) houseTri(K, [p + k * (w / 2 + 0.03), e, v], [p + k * (w / 2 + 0.03), g, v], [p + k * (w / 2 + 0.03), g, v + 0.42], [k, 0, 0], stone); }); };
  tier(y0, ym, out, false); tier(ym, y1, out * 0.5, true);
}
// Long and short stones up a corner at p, running in by `k` (1 to the right of it, -1 to the left).
export function chkQuoins(K: ChkKit, p: number, k: 1 | -1, n: number, y0: number, y1: number, c = K.stone) { kitFine(K, () => { const h = K.big ? 0.8 : 0.56, m = sbRound((y1 - y0) / h, 2, 16); for (let i = 0; i < m; i++) { const y = y0 + (y1 - y0) * i / m, w = i % 2 ? 0.34 : 0.56, a = k > 0 ? p + 0.012 : p - w, z = k > 0 ? p + w : p - 0.012; if (y < K.ky && a < K.q1 && z > K.q0) continue; sbQ(K.F, a, z, -n + 0.026, y + 0.03, y + (y1 - y0) / m - 0.03, i % 2 ? shade(c, 0.94) : c); } }); }
// Columns evenly from p0 to p1, clear of the way to the door.
export function chkColonnade(K: ChkKit, p0: number, p1: number, m: number, n: number, y0: number, y1: number, r = 0.2, c = K.post, seg = 6) { for (const p of housePostsAt(K, Array.from({ length: m }, (_, i) => p0 + (p1 - p0) * (m < 2 ? 0.5 : i / (m - 1))), r * 2.8, y0)) chkColumn(K, p, n, y0, y1, r, c, seg); }
// A classical gable from n0 back to n1 over an entablature at y: `h` tall, with a pale face and a round window or a blank shield.
export function chkPediment(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y: number, h: number, o: { c?: number; face?: number; eye?: "q" | "shield" | "none"; roof?: number; beam?: number; back?: boolean } = {}) {
  const c = o.c ?? K.post, b = o.beam ?? 0.42, m = (p0 + p1) / 2; chkBox(K, p0, p1, n0, n1, y, y + b, c, o.back ? "fblru" : "flru"); kitFine(K, () => chkBox(K, p0 - 0.1, p1 + 0.1, n0 - 0.12, n1, y + b * 0.62, y + b + 0.02, shade(c, 1.04), "flrtu"));
  chkRoof(K, "N", houseGable(p0, p1, y + b, h), n0, n1, { fo: 0.16, bo: 0, e0: 0.16, e1: 0.16, th: 0.16, c: o.roof, edge: c, end: o.face ?? shade(c, 0.94), k: "plain", back: o.back ?? false, lines: "none" });
  if (o.eye === "q") chkPane(K, K.F, -n0, { a: m - h * 0.24, z: m + h * 0.24, u: y + b + h * 0.18, v: y + b + h * 0.66, k: "q" }); if (o.eye === "shield") chkShield(K, m, n0, y + b + h * 0.4, h * 0.26);
}
// A blank crest: a shield of the accent on gilt.
export function chkShield(K: ChkKit, p: number, n: number, y: number, r: number, c = K.hue) { kitFine(K, () => { for (const [e, o, col] of [[1, 0.03, CHK_GOLD], [0.76, 0.045, c]] as const) { const w = r * e, P: ChkPt[] = [[p - w, n - o, y + w], [p + w, n - o, y + w], [p + w * 0.9, n - o, y - w * 0.3], [p, n - o, y - w * 1.15], [p - w * 0.9, n - o, y - w * 0.3]]; for (let i = 1; i < 4; i++) houseTri(K, P[0], P[i], P[i + 1], [0, -1, 0], col); } }); }
// A lantern on a roof: a square or an eight-sided drum whose openings glow after dark, under a small dome, a spire or a pyramid.
export function chkCupola(K: ChkKit, p: number, n: number, y: number, r: number, o: { h?: number; cap?: "dome" | "spire" | "hip"; c?: number; roof?: number; sides?: 4 | 8; foot?: number } = {}) {
  const c = o.c ?? K.post, h = o.h ?? r * 2, m = o.sides ?? 8, cap = o.cap ?? "dome", roof = o.roof ?? 0x6fa090, f = o.foot ?? 0.5, R = m === 4 ? r * 1.2 : r; chkBox(K, p - r * 1.12, p + r * 1.12, n - r * 1.12, n + r * 1.12, y - f, y + 0.12, c, "fblrt"); chkDrum(K, p, n, R, y + 0.12, y + h, c, { sides: m });
  const [x, z] = sbPt(K.F, p, -n), A = Array.from({ length: m }, (_, i) => i / m * Math.PI * 2 + (m === 4 ? 0 : 0)); for (const [i, t] of A.entries()) { if (m === 8 && i % 2) continue; const g = R * Math.cos(Math.PI / m) + 0.03, w = R * Math.sin(Math.PI / m) * 0.62, s = Math.sin(t), q = Math.cos(t), P = (e: number, v: number): ChkPt => [p + s * g + q * e, n - q * g + s * e, v]; houseQuad(K, P(-w, y + h * 0.24), P(w, y + h * 0.24), P(w, y + h * 0.88), P(-w, y + h * 0.88), [s, -q, 0], HOUSE_AMBER, KIT_SHINE); }
  kitFine(K, () => chkDrum(K, p, n, R * 1.14, y + h - 0.06, y + h + 0.1, c, { sides: m })); const top = y + h + 0.1; if (cap === "dome") { K.s.lathe("chkCap", [[1, 0], [0.74, 0.67], [0, 1]], x, top, z, R * 1.1, R * 1.05, roof, 8); K.s.cone(x, top + R * 1.05 + 0.3, z, 0.07, 0.8, CHK_GOLD, 4); houseTop(K, top + R + 0.8); } else houseCone(K, p, n, R * 1.18, top, cap === "spire" ? R * 3.2 : R * 1.1, roof, { sides: m, spike: 0.6, under: false });
}
// A dome of copper or slate on a low drum, smooth, `h` tall.
export function chkDome(K: ChkKit, p: number, n: number, r: number, y: number, h: number, c: number, seg = 12) { const [x, z] = sbPt(K.F, p, -n); K.s.lathe("chkDome", [[1, 0], [0.95, 0.31], [0.81, 0.59], [0.45, 0.89], [0, 1]], x, y, z, r, h, c, seg); houseTop(K, y + h); }
// A clock on a wall at n, which glows after dark.
export function chkClock(K: ChkKit, p: number, n: number, y: number, r: number, rim = K.stone) {
  const disc = (R: number, o: number, c: number, tag?: number) => { const P = (i: number): ChkPt => { const f = (i + 0.5) / 8 * Math.PI * 2; return [p + Math.cos(f) * R, n - o, y + Math.sin(f) * R]; }; for (let i = 1; i < 7; i++) houseTri(K, P(0), P(i), P(i + 1), [0, -1, 0], c, tag); };
  kitFine(K, () => disc(r * 1.22, 0.03, rim)); disc(r, 0.05, 0xfff0c8, KIT_SHINE); kitFine(K, () => { sbQ(K.F, p - r * 0.07, p + r * 0.07, -n + 0.065, y - r * 0.1, y + r * 0.8, 0x2a2420); sbQ(K.F, p - r * 0.1, p + r * 0.55, -n + 0.078, y - r * 0.08, y + r * 0.08, 0x2a2420); });
}
// A flat top on the body from p0 to p1 and n0 to n1 behind a parapet `ph` tall with a stone cap: its front, the ends that show and its back. `teeth` cuts battlements in the front.
export function chkFlat(K: ChkKit, p0: number, p1: number, n0: number, n1: number, y: number, ph: number, o: { c?: number; cap?: number; roof?: number; teeth?: boolean; k?: ChkSkin; out?: number } = {}) {
  const c = o.c ?? K.wall, cap = o.cap ?? K.stone, t = 0.28, e = o.out ?? 0.08; sbFlat(K.F, p0, p1, -n1, -n0, ph < 0.05 ? y : y + 0.03, o.roof ?? shade(K.roof, 1.1)); if (ph < 0.05) return; chkMass(K, p0, p1, n0, n0 + t, y, y + ph, c, { parts: "fblr", bare: true, k: o.k }); chkBox(K, p0 - e, p1 + e, n0 - e, n0 + t + 0.03, y + ph, y + ph + 0.14, cap, "flrt"); kitFine(K, () => chkBox(K, p0 - e, p1 + e, n0 - e, n0 + t + 0.03, y + ph, y + ph + 0.14, cap, "bu"));
  for (const [a, z] of [[p0, p0 + t], [p1 - t, p1]]) { chkBox(K, a, z, n0 + t + 0.03, n1, y, y + ph - 0.05, c, "lrbt", cap); } chkBox(K, p0 + t, p1 - t, n1 - t, n1, y, y + ph - 0.09, c, "fbt", cap);
  if (o.teeth) { const m = sbRound((p1 - p0) / 1.5, 2, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) chkBox(K, p0 + q * (i + 0.22), p0 + q * (i + 0.78), n0, n0 + t, y + ph + 0.14, y + ph + 0.62, c, "fblrt", cap); }
}
// Dark timbers on a plaster wall from p0 to p1 between two heights, as a grid with crossed braces; or in a gable with its foot at y0 and `rise` tall.
export function chkTimbers(K: ChkKit, p0: number, p1: number, n: number, y0: number, y1: number, o: { rise?: number; every?: number; clear?: readonly ChkPane[]; c?: number } = {}) {
  kitFine(K, () => { const c = o.c ?? K.dark, m = sbRound((p1 - p0) / (o.every ?? 0.95), 2, 12), mid = (p0 + p1) / 2, top = (p: number) => (o.rise ? y0 + o.rise * (1 - Math.abs(p - mid) / ((p1 - p0) / 2)) : y1), H = o.clear ?? [], bar = (a: number, z: number, u: number, v: number, e: number) => { if (!H.some((h) => h.a - 0.04 < z && h.z + 0.04 > a && h.u - 0.04 < v && h.v + 0.04 > u) && v - u > 0.12) sbQ(K.F, a, z, -n + e, u, v, c); };
    sbQ(K.F, p0, p1, -n + 0.03, y0, y0 + 0.18, c); if (!o.rise) sbQ(K.F, p0, p1, -n + 0.03, y1 - 0.18, y1, c); for (let i = 0; i <= m; i++) { const p = Math.max(p0 + 0.08, Math.min(p1 - 0.08, p0 + (p1 - p0) * i / m)), v = Math.min(top(p - 0.08), top(p + 0.08)) - (o.rise ? 0.05 : 0.18), hit = H.filter((h) => h.a - 0.04 < p + 0.08 && h.z + 0.04 > p - 0.08); if (hit.length) { bar(p - 0.08, p + 0.08, y0 + 0.18, Math.min(...hit.map((h) => h.u)) - 0.06, 0.03); bar(p - 0.08, p + 0.08, Math.max(...hit.map((h) => h.v)) + 0.06, v, 0.03); } else bar(p - 0.08, p + 0.08, y0 + 0.18, v, 0.03); }
    if (o.rise && o.rise > 2) { const y = y0 + o.rise * 0.45, w = (p1 - p0) / 2 * 0.52; if (!H.some((h) => h.u < y + 0.1 && h.v > y)) sbQ(K.F, mid - w, mid + w, -n + 0.045, y, y + 0.16, c); } });
}
