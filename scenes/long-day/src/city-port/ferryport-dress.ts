// Ferryport's own drawing (docs/long-day-cities.md, "A city's own dressing"): the white walls, coloured bands and deck rails of
// its works, docks and warehouses, what tools/streetledges.ts hangs on its fronts, its streetlight and its three kinds of
// landmark. Every top-level name starts with "fyp", "FYP" or "Fyp", since the build joins all modules in one scope.
//
// Most of it is drawn through an FypWall, which gives the point u m to the right and y m up on a wall and d m out of it.
import type { CityDress } from "../citydress.ts";
import type { CityMark } from "../citymovers.ts";
import type { Recipe, Trim } from "../contents.ts";
import { shade } from "../colour.ts";
import { BAY } from "../facade.ts";
import { FACADE, FACADE_KINDS } from "../facadetiles.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { drawHillHouse } from "../designs.ts";
import { FYP_BOARDS, FYP_MARKS, FYP_SIGNS } from "./ferryport-look.ts";

type FypP = readonly [number, number, number];
type FypWall = (u: number, y: number, d: number) => FypP;
const FYP = { white: 0xf6f4ec, navy: 0x1f4f7a, red: 0xd23a2c, sea: 0x1f8a80, gold: 0xf0c030, tar: 0x24303a, stone: 0xb8b4a8, base: 0x8f9092, slate: 0x5f7484, deck: 0xc9b58c, pane: 0x35506a, glow: 0xf2b866, lamp: 0xffe6b0, lawn: 0x6f9a54, port: 0xe04030, star: 0x2fb890 };
const FYP_LIT = -6;   // the aux tag of a face that shines in its own colour after dark
const FYP_OUT: FypP = [0, 0, 1], FYP_AXES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];   // (the walls that face -z, +x, +z and -x)
const fypDark = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 150;

// ---- shapes ---------------------------------------------------------------------------------------
// The wall r m from (x, z) that faces the angle a (-PI / 2 is -z).
const fypWallAt = (x: number, z: number, a: number, r: number): FypWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function fypFace(s: Batch, P: FypWall, q: readonly FypP[], n: FypP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
// An upright face with a tile over it, `nu` across and `nv` up; without one it is plain.
const fypRect = (s: Batch, P: FypWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A bar flat on a wall from one point to another, `t` m wide.
function fypBar(s: Batch, P: FypWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A regular outline of n corners round (u, y).
const fypDisc = (n: number, u: number, y: number, r: number, d: number): FypP[] => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * Math.PI; return [u + r * Math.cos(a), y + r * Math.sin(a), d] as const; });
// A porthole in a ring, whose glass is one of the facade's panes and is lit or dark by its room.
function fypPort(s: Batch, P: FypWall, u: number, y: number, r: number, d: number, rim: number, cell: number) {
  fypFace(s, P, fypDisc(6, u, y, r * 1.36, d), FYP_OUT, rim);
  const O = P(0, 0, 0), N = P(0, 0, 1), w = fypDisc(6, u, y, r, d + 0.03).map((q) => P(...q)); s.aux.set(cell + 0.45, 0.64, FACADE.VICT_SASH);
  for (let i = 1; i < 5; i++) s.tri(...w[0], ...w[i], ...w[i + 1], 0xffffff, [N[0] - O[0], 0, N[2] - O[2]], true); s.aux.set(0, 0, -1);
}
// A square beam between two points, or with three sides one without its top.
function fypBeam(b: Batch, p: FypP, q: FypP, t: number, c: number, sides = 4) {
  const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(v[0], v[1], v[2]), k = Math.hypot(v[0], v[2]), h = t / 2, e = k < 0.05 * l ? [h, 0, 0] : [v[2] / k * h, 0, -v[0] / k * h], f = [(v[1] * e[2] - v[2] * e[1]) / l, (v[2] * e[0] - v[0] * e[2]) / l, (v[0] * e[1] - v[1] * e[0]) / l];
  const at = (o: FypP, i: number): FypP => { const a = i === 0 || i === 3 ? 1 : -1, g = i < 2 ? 1 : -1; return [o[0] + e[0] * a + f[0] * g, o[1] + e[1] * a + f[1] * g, o[2] + e[2] * a + f[2] * g]; };
  for (let i = 4 - sides; i < 4; i++) { const n = (i + 1) % 4; b.quad(at(p, i), at(p, n), at(q, n), at(q, i), i % 2 ? c : shade(c, 0.85), -1); }
}
// A round body of n facets about (x, z), turned by `turn`: its outline as height, radius and the colour of the band above.
type FypTurn = readonly (readonly [y: number, r: number, c: number])[];
function fypTurned(b: Batch, n: number, x: number, z: number, T: FypTurn, turn = 0, tag = -1) {
  const at = (i: number, r: number, y: number): FypP => [x + r * Math.cos(turn + i / n * 2 * Math.PI), y, z + r * Math.sin(turn + i / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c] = T[k], [y1, r1] = T[k + 1], o = turn + (i + 0.5) / n * 2 * Math.PI, F = [Math.cos(o) * (y1 - y0), r0 - r1, Math.sin(o) * (y1 - y0)] as const;
    b.aux.set(0, 0, tag);
    if (r1 < 0.01) b.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, F, true);
    else if (r0 < 0.01) b.tri(...at(i, r0, y0), ...at(i, r1, y1), ...at(i + 1, r1, y1), c, F, true);
    else b.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
    b.aux.set(0, 0, -1);
  }
}
const fypFacet = (n: number, i: number, x: number, z: number, r: number, turn = 0) => fypWallAt(x, z, turn + (i + 0.5) / n * 2 * Math.PI, r * Math.cos(Math.PI / n));

// ---- the works, docks and warehouses -------------------------------------------------------------------
// The four walls of a box, by facade.ts facadeBox's order of sides, half of each one's length and its depth.
const FYP_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function fypSide(t: Trim, k: number): [FypWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [fypWallAt(x, z, FYP_ANG[k], a), b, a * 2] : [fypWallAt(x, z, FYP_ANG[k], b), a, b * 2];
}
// (A contents file keeps a building's walls to the centimetre, so what is counted from them is counted from that.)
const fypCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
// How a works is painted: its wall, the band along its foot, and the colour of its rails and its door.
interface FypCoat { wall: number; band: number; rail: number; door: number }
const FYP_COATS: readonly FypCoat[] = [
  { wall: FYP.white, band: FYP.navy, rail: FYP.white, door: FYP.red }, { wall: 0xf0e2c0, band: 0xb83a2c, rail: FYP.white, door: FYP.navy },
  { wall: 0xe8ece8, band: FYP.sea, rail: 0x2a3a48, door: FYP.gold }, { wall: FYP.white, band: 0xc23a2c, rail: 0x2a3a48, door: FYP.white },
  { wall: 0xc4d8dc, band: 0x274058, rail: FYP.white, door: FYP.red }, { wall: 0xf0ead8, band: 0x4a5a6a, rail: 0xc23a2c, door: FYP.sea },
  { wall: 0x4a7288, band: FYP.white, rail: FYP.white, door: FYP.gold },
];
const FYP_PLAIN = FACADE.VICT_PLAIN + 2 * FACADE_KINDS, fypSash = (v: number) => FACADE.VICT_SASH + FACADE_KINDS * (2 + v % 2), fypSlate = FACADE.VICT_PLAIN;
const fypBays = (w: number) => Math.max(1, Math.round(w / 3.3));
// A deck rail along the top of a wall from u0 to u1, its foot at y: two bars, and posts every `gap` m, seen from
// both sides. With no gap it has one bar, and a post at its start and its middle, since the next side's begins at its end.
function fypRail(s: Batch, P: FypWall, u0: number, u1: number, y: number, d: number, c: number, gap: number) {
  fypRect(s, P, u0, u1, y + 0.86, y + 0.98, d, c); const Q: FypWall = (u, e, o) => P(-u, e, d - 0.03 - o); fypRect(s, Q, -u1, -u0, y + 0.86, y + 0.98, 0, shade(c, 0.86));
  const fine = s.mark(); if (gap) fypRect(s, P, u0, u1, y + 0.42, y + 0.49, d, c); { const n = gap ? Math.max(1, Math.round((u1 - u0) / gap)) : 2; for (let i = 0; i < n + (gap ? 1 : 0); i++) { const u = u0 + (u1 - u0 - 0.09) * i / n; fypRect(s, P, u, u + 0.09, y, y + 0.86, d - 0.012, c); } } s.fineFrom(fine);
}
// A big blank roundel: a disc in a ring, like a target with nothing in its middle.
const fypRoundel = (s: Batch, P: FypWall, u: number, y: number, r: number, d: number, ring: number, mid: number, n = 10) => { fypFace(s, P, fypDisc(n, u, y, r, d), FYP_OUT, ring); fypFace(s, P, fypDisc(n, u, y, r * 0.62, d + 0.03), FYP_OUT, mid); };
// A works in a yard, inside a block. A block has up to 71 of them, and all its trim must come to under contents.ts TRIM_MAX
// triangles, or what is drawn last goes without: this is 18 of them.
function fypYard(s: Batch, t: Trim, i: number) {
  const K = FYP_COATS[(i * 2 + 3) % 7], y1 = t.top + 0.72, ym = CURB_H + (i % 3 ? 1.1 : 2.9), o = 0.05;
  for (let j = 0; j < 4; j++) { const [P, h] = fypSide(t, j); fypRect(s, P, -h - o, h + o, CURB_H, ym, o, K.band); fypRect(s, P, -h - o, h + o, ym, y1, o, K.wall, i % 3 ? fypSash(i) : FYP_PLAIN, fypBays(h * 2), Math.max(1, Math.round((y1 - ym) / 3.4))); }
  const k = t.x1 - t.x0 >= t.z1 - t.z0 ? 2 : 1, [P, h] = fypSide(t, k); fypRect(s, P, -h - 0.1, h + 0.1, y1 - 0.3, y1 + 0.04, 0.1, K.band);
}
// A works on a lot. Its coat and its kind go by where it stands along its street, so that two side by side have different
// ones. The kinds are 0 a row of portholes in a deep band, 1 slates hung at both ends of the upper wall, 2 a roundel on a
// blank wall and 3 two bands with portholes between them.
function fypWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], ax = Math.round(at[0]), az = Math.round(at[1]); if ((r.side as number) < 0) { fypYard(s, t, Math.abs(Math.round(ax / 11) + 3 * Math.round(az / 11) + 700)); return; }
  const base = Math.floor(hash2(ax, az, 0x5a, 0xf1b) * 28), i = Math.floor((Math.round(t.x0 * 100) + 6000) / 540), [P, hw] = fypSide(t, 2), o = 0.05, y0 = CURB_H, y1 = t.top, K = FYP_COATS[(base + i * 2) % 7], kind = (Math.floor(base / 7) + i) % 4, cell = Math.floor(hash2(ax + i, az, 0x5b, 0xf1b) * 40), v = base + i, yb = y1 + 0.95;
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6), head = CURB_H + 3.02, ym = Math.min(y1 - 0.6, head + (kind === 0 ? 0.62 : 0.24)), floors = Math.max(1, Math.round((y1 - ym) / 3.4)), blank = kind >= 2, tile = blank ? FYP_PLAIN : fypSash(v);
  for (const [p, q] of [[-hw - o, a], [b, hw + o]]) fypRect(s, P, p, q, y0, ym, o, K.band); fypRect(s, P, a, b, head, ym, o, K.band); fypRect(s, P, a, b, y0, head, 0.03, K.door);
  const e = kind === 1 ? Math.min(3.2, hw * 0.45) : 0; fypRect(s, P, -hw - o + e, hw + o - e, ym, yb, o, K.wall, tile, fypBays(hw * 2 - e * 2), floors);
  if (e) for (const k of [-1, 1]) fypRect(s, P, k < 0 ? -hw - o : hw + o - e, k < 0 ? -hw - o + e : hw + o, ym, yb, o + 0.04, shade(FYP.slate, k < 0 ? 1 : 0.94), fypSlate, Math.round(e / 1.8), Math.round((yb - ym) / 1.8));
  for (const k of [0, 1, 3]) { const [Q, h] = fypSide(t, k); fypRect(s, Q, -h - o, h + o, y0, ym, o, K.band); fypRect(s, Q, -h - o, h + o, ym, yb, o, K.wall, tile, fypBays(h * 2), floors); }
  // The deck rails along its roof, and the lip they stand on.
  for (const k of [1, 2, 3]) { const [Q, h] = fypSide(t, k); fypRail(s, Q, -h, h, yb, 0, K.rail, k === 2 ? Math.max(2.4, h / 2.5) : h * 1.2); } fypRect(s, P, -hw - 0.14, hw + 0.14, yb - 0.16, yb + 0.03, 0.14, K.rail === FYP.white ? FYP.white : K.band);
  const fine = s.mark(), ports = (y: number, n: number, d: number, rim: number, clear: boolean) => { let c = 0; for (let j = 0; j < n; j++) { const u = -hw + hw * 2 * (j + 0.5) / n; if (!clear || u < a - 0.7 || u > b + 0.7) { if (c++ < 3) fypPort(s, P, u, y, 0.4, d, rim, cell + j); } } };
  const pale = fypDark(K.band) ? FYP.white : FYP.navy;
  if (kind === 0) ports(ym - 1.25, Math.min(6, Math.max(2, Math.round(hw * 2 / 2.2))), o + 0.02, pale, true); else if (kind === 3) { fypRect(s, P, -hw - o, hw + o, yb - 1.1, yb - 0.55, o + 0.03, K.band); ports(Math.min((ym + yb) / 2 - 0.2, yb - 1.85), Math.min(4, Math.max(2, Math.round(hw * 2 / 2.6))), o + 0.02, K.band === FYP.white ? FYP.gold : K.band, false); }
  s.fineFrom(fine);
  if (kind === 2) { const q = Math.min(1.7, (yb - ym) * 0.36, hw * 0.6); fypRoundel(s, P, hw > 5 ? (i % 2 ? 1 : -1) * hw * 0.45 : 0, (ym + yb) / 2, q, o + 0.03, K.band === FYP.white ? FYP.gold : K.band, K.door === K.wall ? FYP.gold : K.door); }
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since
// a shop stands before it.
function fypDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0xf1b), K = FYP_COATS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), kind = Math.floor(h(3) * 3), y1 = t.top, o = 0.093, up = t.high - y1, saw = up > 1.62 && up < 1.75, yb = y1 + (saw || up > 1.3 ? 0.7 : 0.95), cell = Math.floor(h(4) * 40);
  for (let k = 0; k < 4; k++) {
    const [P, hw] = fypSide(t, k), turn = (k - t.front + 4) % 4;
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign.)
    if (turn === 0) {
      const y0 = 6.02, q = hw + o; fypRect(s, P, -Math.min(5.4, q), Math.min(5.4, q), y0, y1, o, K.wall, FYP_PLAIN, 3, Math.max(1, (y1 - y0) / 3));
      if (q > 5.5) for (const g of [-1, 1]) {
        const p0 = g < 0 ? -q : 5.4, p1 = g < 0 ? -5.4 : q, m = (p0 + p1) / 2, R = Math.min(1.5, (p1 - p0) * 0.36, (y1 - y0) * 0.36);
        fypRect(s, P, p0, p1, y0, y1, o, kind === 1 ? FYP.slate : K.wall, kind === 1 ? fypSlate : FYP_PLAIN, Math.max(1, Math.round((p1 - p0) / 2)), Math.max(1, Math.round((y1 - y0) / 2)));
        if (kind === 0 && R > 0.6) fypRoundel(s, P, m, (y0 + y1) / 2, R, o + 0.03, K.band, K.door); else if (kind === 2 && p1 - p0 > 1.6) { const n = Math.min(2, Math.floor((p1 - p0) / 1.5)), f = s.mark(); for (let j = 0; j < n; j++) fypPort(s, P, p0 + (p1 - p0) * (j + 0.5) / n, (y0 + y1) / 2, 0.42, o + 0.02, K.band, cell + j + (g + 1) * 4); s.fineFrom(f); }
      }
    } else { const ym = CURB_H + 3.3; fypRect(s, P, -hw - o, hw + o, CURB_H + 0.01, ym, o, K.band); fypRect(s, P, -hw - o, hw + o, ym, y1, o, K.wall, fypSash(v), fypBays(hw * 2), Math.max(1, Math.round((y1 - ym) / 3.6))); }
    fypRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, yb, 0.13, K.band); if (!saw && turn !== 2) fypRail(s, P, -hw, hw, yb, 0.02, K.rail, turn ? 0 : Math.max(2.4, hw / 3));
  }
}
// A grid block's warehouse: a band and a white wall over the dock doors' height, a rail round its roof, and a long glazed
// deckhouse down the middle of it, over its vents.
function fypWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x5d, 0xf1b) * 1e6), h = (i: number) => hash2(seed, i, 0x5c, 0xf1b), K = FYP_COATS[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), kind = Math.floor(h(3) * 3), y0 = CURB_H + 5.03, ym = y0 + 0.9, y1 = t.top, cell = Math.floor(h(4) * 40);
  for (let k = 0; k < 4; k++) {
    const [P, hw] = fypSide(t, k), n = Math.max(1, Math.round((y1 - ym) / 3.6)); fypRect(s, P, -hw - 0.13, hw + 0.13, y1 - 0.3, y1 + 0.7, 0.13, K.band); fypRail(s, P, -hw, hw, y1 + 0.7, 0.02, K.rail, 0);
    if (r.ghost === k) continue;   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    fypRect(s, P, -hw - 0.05, hw + 0.05, y0, ym, 0.05, K.band); fypRect(s, P, -hw - 0.05, hw + 0.05, ym, y1, 0.05, K.wall, kind ? FYP_PLAIN : fypSash(v), fypBays(hw * 2), n);
    if (kind === 1 && k % 2 && y1 - ym > 2) fypRoundel(s, P, (k === 1 ? 1 : -1) * hw * 0.5, (ym + y1) / 2 - 0.1, Math.min(1.6, (y1 - ym) * 0.38), 0.08, K.band === FYP.white ? FYP.gold : K.band, K.door === K.wall ? FYP.gold : K.door, 8);
    else if (kind === 2 && k === (r.ghost === 1 ? 3 : 1)) { const f = s.mark(); for (const j of [-1, 0, 1]) fypPort(s, P, j * hw * 0.6, (ym + y1) / 2 - 0.1, 0.46, 0.07, K.band === FYP.white ? FYP.gold : K.band, cell + j + k + 1); s.fineFrom(f); }
  }
  const [P, hw, W] = fypSide(t, 1), u0 = -hw + 1.2, u1 = hw - (r.extra === "tanks" ? 6.4 : 1.2), Q: FypWall = (u, y, d) => P(u, y, d - W / 2), y = y1 + 0.12, e = 3.2, top = y + 2.7; if (u1 - u0 < 2) return;
  for (const g of [-1, 1]) { const S: FypWall = (u, a, d) => Q(g * u, a, g * (d + e)), p = g > 0 ? u0 : -u1, q = g > 0 ? u1 : -u0; fypRect(s, S, p, q, y, top, 0, FYP.white); fypRect(s, S, p + 0.3, q - 0.3, y + 1.15, y + 2.3, 0.04, 0xffffff, FACADE.INDUSTRIAL + 3 * FACADE_KINDS, Math.max(1, Math.round((q - p) / 3.6)), 0.24); fypFace(s, Q, [[g > 0 ? u1 : u0, y, -e], [g > 0 ? u1 : u0, y, e], [g > 0 ? u1 : u0, top, e], [g > 0 ? u1 : u0, top, -e]], [g, 0, 0], 0xe4e4dc); }
  fypFace(s, Q, [[u0 - 0.3, top, -e - 0.3], [u1 + 0.3, top, -e - 0.3], [u1 + 0.3, top, e + 0.3], [u0 - 0.3, top, e + 0.3]], [0, 1, 0], K.band === FYP.white ? FYP.slate : K.band);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise. None has more than 14 triangles, since a hanging sign bears it twice.
const fypBox = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const fypGem = (c: number, x: number, y: number, r: number) => [c, x, y - r, x + r, y, x, y + r, x - r, y];
// A ring's worth of octagon in three quads.
const fypOct = (c: number, x: number, y: number, r: number) => { const k = r * 0.414; return [fypBox(c, x - r, y - k, x + r, y + k), [c, x - r, y + k, x + r, y + k, x + k, y + r, x - k, y + r], [c, x - k, y - r, x + k, y - r, x + r, y - k, x - r, y - k]]; };
const FYP_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a ferry on a wave
  [[0, 0.16, 0.2, 0.84, 0.2, 0.99, 0.46, 0.01, 0.46], fypBox(0, 0.18, 0.46, 0.82, 0.66), fypBox(2, 0.26, 0.53, 0.74, 0.6), fypBox(1, 0.42, 0.66, 0.6, 0.96), [1, 0.04, 0.07, 0.96, 0.07, 0.09]],
  // an anchor
  [[0, 0.5, 0.06, 0.5, 0.8, 0.13], [0, 0.24, 0.66, 0.76, 0.66, 0.11], fypGem(1, 0.5, 0.86, 0.14), [0, 0.52, 0.09, 0.1, 0.34, 0.14], [0, 0.48, 0.09, 0.9, 0.34, 0.14], [0, 0.02, 0.26, 0.24, 0.32, 0.1, 0.52, 0.04, 0.46], [0, 0.76, 0.32, 0.98, 0.26, 0.96, 0.46, 0.9, 0.52]],
  // a ship's wheel
  [...fypOct(0, 0.5, 0.5, 0.38), fypBox(2, 0.28, 0.28, 0.72, 0.72), [1, 0.5, 0, 0.5, 1, 0.1], [1, 0.07, 0.25, 0.93, 0.75, 0.1], [1, 0.07, 0.75, 0.93, 0.25, 0.1]],
  // a ship's bell
  [[0, 0.24, 0.42, 0.76, 0.42, 0.62, 0.86, 0.38, 0.86], [0, 0.08, 0.18, 0.92, 0.18, 0.76, 0.44, 0.24, 0.44], fypGem(1, 0.5, 0.12, 0.12), fypBox(1, 0.42, 0.86, 0.58, 0.99), [2, 0.22, 0.34, 0.78, 0.34, 0.06]],
  // a gull on the wing
  [[0, 0.5, 0.34, 0.5, 0.52, 0.27, 0.9, 0.2, 0.74], [0, 0.29, 0.72, 0.27, 0.9, 0, 0.62, 0.02, 0.56], [0, 0.5, 0.34, 0.8, 0.74, 0.73, 0.9, 0.5, 0.52], [0, 0.71, 0.72, 0.98, 0.56, 1, 0.62, 0.73, 0.9], [0, 0.5, 0.24, 0.6, 0.42, 0.5, 0.6, 0.4, 0.42], [1, 0.1, 0.1, 0.9, 0.1, 0.1]],
  // a fish over a wave
  [[0, 0, 0.6, 0.32, 0.34, 0.78, 0.58, 0.32, 0.88], [0, 0.66, 0.59, 0.98, 0.32, 0.88, 0.59, 0.98, 0.88], fypBox(2, 0.16, 0.61, 0.25, 0.7), [2, 0.4, 0.42, 0.4, 0.8, 0.05], [1, 0.06, 0.16, 0.94, 0.16, 0.11]],
  // a compass's star
  [[1, 0.24, 0.24, 0.76, 0.76, 0.13], [1, 0.24, 0.76, 0.76, 0.24, 0.13], [0, 0.5, 0.5, 0.63, 0.6, 0.5, 1, 0.37, 0.6], [0, 0.5, 0.5, 0.37, 0.4, 0.5, 0, 0.63, 0.4], [0, 0.5, 0.5, 0.6, 0.37, 1, 0.5, 0.6, 0.63], [0, 0.5, 0.5, 0.4, 0.63, 0, 0.5, 0.4, 0.37], fypGem(2, 0.5, 0.5, 0.08)],
  // a knot: two loops of rope through each other
  [fypGem(0, 0.33, 0.52, 0.34), fypGem(2, 0.33, 0.52, 0.17), fypGem(1, 0.67, 0.52, 0.34), fypGem(2, 0.67, 0.52, 0.17), [0, 0.33, 0.27, 0.59, 0.53, 0.12], [0, 0.14, 0.09, 0.42, 0.09, 0.09], [1, 0.58, 0.09, 0.86, 0.09, 0.09]],
  // a sextant
  [[0, 0.5, 0.94, 0.1, 0.24, 0.12], [0, 0.5, 0.94, 0.9, 0.24, 0.12], [0, 0.06, 0.27, 0.5, 0.09, 0.13], [0, 0.94, 0.27, 0.5, 0.09, 0.13], [1, 0.5, 0.94, 0.64, 0.12, 0.09], [1, 0.12, 0.62, 0.6, 0.62, 0.14]],
  // a lifebelt
  [...fypOct(0, 0.5, 0.5, 0.48), [1, 0.16, 0.16, 0.84, 0.84, 0.2], [1, 0.16, 0.84, 0.84, 0.16, 0.2], fypBox(2, 0.31, 0.31, 0.69, 0.69), fypGem(2, 0.5, 0.5, 0.27)],
  // a cup of tea
  [[0, 0.24, 0.2, 0.62, 0.2, 0.76, 0.6, 0.1, 0.6], [0, 0.68, 0.52, 0.94, 0.5, 0.09], [0, 0.92, 0.52, 0.64, 0.28, 0.09], fypBox(0, 0.04, 0.05, 0.84, 0.14), [1, 0.32, 0.68, 0.38, 0.96, 0.08], [1, 0.52, 0.68, 0.58, 0.96, 0.08]],
  // a key
  [...fypOct(0, 0.5, 0.76, 0.24), fypGem(2, 0.5, 0.76, 0.13), fypBox(0, 0.43, 0.02, 0.57, 0.54), fypBox(1, 0.57, 0.04, 0.82, 0.15), fypBox(1, 0.57, 0.22, 0.74, 0.32)],
];
const fypBoardOf = (v: number) => FYP_BOARDS[Math.floor(v / FYP_SIGNS) % FYP_BOARDS.length];
const fypPaints = (c: number) => c === FYP.gold ? [0x1c3a58, 0xb82e22, c] : fypDark(c) ? [0xfaf6ea, c === FYP.red ? 0xffd65a : FYP.gold, c] : [0x1f4f7a, FYP.red, c];
const fypRim = (c: number) => c === FYP_BOARDS[1] || c === FYP.gold ? FYP.navy : FYP.white;
// An emblem on a wall, `h` m square about (u, y).
function fypEmblem(s: Batch, P: FypWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  FYP_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, FYP_LIT);
    else fypBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, FYP_LIT);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of an fypFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type FypHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A sign on the wall with its emblem in the middle and blank bars where its words would be: an enamel board with cut corners,
// or a nameplate between two lifebelts.
const fypSign: FypHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: FypWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = fypBoardOf(v), paints = fypPaints(c), rim = fypRim(c), m = (a + e) / 2, ym = (y0 + y1) / 2, belts = Math.floor(v / 5) % 2 === 1, x0 = belts ? a + h * 0.42 : a, x1 = belts ? e - h * 0.42 : e, b0 = belts ? y0 + h * 0.13 : y0, b1 = belts ? y1 - h * 0.13 : y1, q = belts ? 0 : h * 0.2;
  const O = (g: number, d: number): FypP[] => belts ? [[x0, b0 + g, d], [x1, b0 + g, d], [x1, b1 - g, d], [x0, b1 - g, d]] : [[x0 + q, b0 + g, d], [x1 - q, b0 + g, d], [x1 - g, b0 + q, d], [x1 - g, b1 - q, d], [x1 - q, b1 - g, d], [x0 + q, b1 - g, d], [x0 + g, b1 - q, d], [x0 + g, b0 + q, d]];
  fypFace(s, P, O(0, 0.0567), FYP_OUT, rim); fypFace(s, P, O(h * 0.07, 0.0723), FYP_OUT, c, FYP_LIT);
  const fine = s.mark(); fypEmblem(s, P, m, ym, h * (belts ? 0.62 : 0.78), 0.0893, v % FYP_SIGNS, paints);
  const edge = belts ? a + h * 1.02 : a + h * 0.3, far = belts ? e - h * 1.02 : e - h * 0.3;
  for (const [p, g] of [[edge, m - h * 0.5], [m + h * 0.5, far]]) if (g - p > 0.24) { fypRect(s, P, p, g, ym - h * 0.02, ym + h * 0.15, 0.0843, paints[0], FYP_LIT); if (!belts) { const l = (g - p) * 0.6; fypRect(s, P, (p + g - l) / 2, (p + g + l) / 2, ym - h * 0.23, ym - h * 0.13, 0.0843, paints[1], FYP_LIT); } }
  s.fineFrom(fine);
  if (belts) for (const u of [a + h * 0.5, e - h * 0.5]) { fypFace(s, P, fypDisc(8, u, ym, h * 0.52, 0.0883), FYP_OUT, FYP.white, FYP_LIT); const f = s.mark(), k = h * 0.34; for (const j of [-1, 1]) fypBar(s, P, u - k, ym - j * k, u + k, ym + j * k, h * 0.2, 0.0983 + j * 0.003, FYP.red, FYP_LIT); s.fineFrom(f); fypFace(s, P, fypDisc(8, u, ym, h * 0.24, 0.1143), FYP_OUT, c === FYP.red ? FYP.navy : c, FYP_LIT); }
};
// A sign on a white iron arm over the pavement, its emblem on both sides: a round plate, a pointed pennant or a plate over an
// anchor's arms. Each outline runs round from its foot, by the sign's height, and goes with the emblem's middle and size.
const FYP_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i + 0.5) / 4 * Math.PI; return [Math.cos(a) * 0.52, 0.5 + Math.sin(a) * 0.52] as const; }), y: 0.5, k: 0.68 },
  { at: [[0, -0.12], [0.42, 0.24], [0.42, 1], [-0.42, 1], [-0.42, 0.24]], y: 0.57, k: 0.62 },
  { at: [[-0.44, 0.28], [0.44, 0.28], [0.44, 1], [-0.44, 1]], y: 0.64, k: 0.6 },
];
const fypHanger: FypHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = fypBoardOf(v), paints = fypPaints(c), zm = -o - 0.18 - h * 0.48, shape = Math.floor(v / 5) % 3, H = FYP_HANGERS[shape], rim = fypRim(c), side = (k: number): FypWall => (u, q, d) => [x + k * (0.012 + d), q, zm - k * u];
  const cy = H.at.reduce((n, p) => n + p[1], 0) / H.at.length, out = (g: number, d: number): FypP[] => H.at.map(([p, q]) => [p * g * h, y0 + (cy + (q - cy) * g) * h, d] as const);
  for (const k of [-1, 1]) { fypFace(s, side(k), out(1, 0), FYP_OUT, rim); fypFace(s, side(k), out(0.88, 0.014), FYP_OUT, c, FYP_LIT); }
  const fine = s.mark(); for (const k of [-1, 1]) {
    const S = side(k); fypEmblem(s, S, 0, y0 + H.y * h, h * H.k, 0.026, v % FYP_SIGNS, paints);
    if (shape === 2) for (const j of [-1, 1]) fypBar(s, S, 0, y0 + h * 0.02, j * h * 0.36, y0 + h * 0.24, h * 0.13, j * 0.003, FYP.white);
  }
  // The arm, and the stay under it.
  const l = h * 0.5 - o - zm; for (const k of [-1, 1]) { const A: FypWall = (u, q, d) => [x + k * (0.03 + d), q, -o - (k > 0 ? u : -u)]; fypBar(s, A, 0, y1 + 0.13, k * l, y1 + 0.13, 0.07, 0, FYP.white); fypBar(s, A, k * 0.02, y1 + 0.42, k * l * 0.62, y1 + 0.15, 0.045, 0.004, FYP.white); }
  s.fineFrom(fine);
};
// A ship's lamp by a door: round glass, red, green or warm, between a white cap and collar on a bracket.
const fypDoorLamp: FypHung = (s, w, a, _e, y0, _y1, o, v) => {
  const x = w / 2 - a, z = -o - 0.22, fine = s.mark(), n = 5, c = [FYP.lamp, FYP.port, FYP.star][v % 3];
  s.boxFaces(15, x, y0 + 0.24, (z - o) / 2, 0.05, 0.05, -z - o, FYP.white);
  fypTurned(s, n, x, z, [[y0 - 0.15, 0.115, c], [y0 + 0.13, 0.115, c]], 0, FYP_LIT); fypTurned(s, n, x, z, [[y0 - 0.21, 0, FYP.white], [y0 - 0.15, 0.15, FYP.white]]); fypTurned(s, n, x, z, [[y0 + 0.125, 0.17, FYP.white], [y0 + 0.27, 0, FYP.white]]);
  s.fineFrom(fine);
};
const FYP_HUNG: readonly (FypHung | null)[] = [null, fypSign, fypHanger, fypDoorLamp];

// ---- the landmarks -------------------------------------------------------------------------------------
// They have no facade tiles. Each is drawn twice: whole, and then with `lit` its panes and lamps alone, a little proud, which
// are what shines after dark. The feet go 3 m into the ground for a slope.
const FYP_DEEP = -3;
// A pane in a frame, or its light.
function fypPane(b: Batch, P: FypWall, u: number, hw: number, y0: number, y1: number, lit: boolean, frame?: number, glow = FYP.glow) {
  if (lit) { fypRect(b, P, u - hw + 0.05, u + hw - 0.05, y0 + 0.05, y1 - 0.05, 0.12, glow); return; }
  if (frame !== undefined) fypRect(b, P, u - hw - 0.16, u + hw + 0.16, y0 - 0.16, y1 + 0.16, 0.035, frame);
  fypRect(b, P, u - hw, u + hw, y0, y1, 0.07, FYP.pane);
}
// A lamp whose light is a little larger than its glass.
const fypBeacon = (b: Batch, x: number, y: number, z: number, r: number, c: number, lit: boolean) => { const g = lit ? 0.05 : 0; fypTurned(b, 6, x, z, [[y - r - g, r * 0.7 + g, c], [y + r + g, r * 0.7 + g, c]]); if (!lit) fypTurned(b, 6, x, z, [[y + r, r, FYP.tar], [y + r * 1.7, 0, FYP.tar]]); };
// The harbour light: a round tower in red and white bands on a stone foot, with a gallery, a lit lantern under a red dome and
// a keeper's room at its side.
function fypTower(b: Batch, lit: boolean) {
  const n = 10, y0 = 1.3, y1 = 22, r = (y: number) => 3 - (y - y0) / (y1 - y0) * 1.05, B = 7;
  if (!lit) {
    fypTurned(b, n, 0, 0, [[FYP_DEEP, 4.5, FYP.base], [0.7, 4.3, FYP.stone], [0.75, 3.7, FYP.stone], [y0, 3.6, FYP.stone], [y0 + 0.02, r(y0), FYP.stone]]);
    fypTurned(b, n, 0, 0, Array.from({ length: B + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / B; return [y, r(y), i % 2 ? FYP.white : FYP.red] as const; }));
    fypTurned(b, n, 0, 0, [[y1, r(y1), FYP.white], [y1 + 0.9, 2.95, FYP.white], [y1 + 1.15, 2.95, FYP.deck], [y1 + 1.16, 1.5, FYP.white], [y1 + 2, 1.5, FYP.white]]);
    // The gallery's rail.
    for (const y of [y1 + 1.65, y1 + 2.2]) fypTurned(b, n, 0, 0, [[y, 2.86, FYP.white], [y + 0.09, 2.86, FYP.white]]);
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, P = fypWallAt(0, 0, a, 2.87); fypRect(b, P, -0.05, 0.05, y1 + 1.15, y1 + 2.28, 0, FYP.white); }
    fypTurned(b, n, 0, 0, [[y1 + 2, 1.42, FYP.pane], [y1 + 4.7, 1.42, FYP.pane]]); for (let i = 0; i < n; i += 2) { const a = i / n * 2 * Math.PI; fypRect(b, fypWallAt(0, 0, a, 1.44), -0.07, 0.07, y1 + 2, y1 + 4.7, 0, FYP.white); }
    fypTurned(b, n, 0, 0, [[y1 + 4.65, 1.8, FYP.red], [y1 + 5.6, 1.45, FYP.red], [y1 + 6.4, 0.5, FYP.red], [y1 + 6.6, 0, FYP.red]]); fypTurned(b, 5, 0, 0, [[y1 + 6.4, 0.14, FYP.white], [y1 + 8, 0, FYP.white]]);
    // The keeper's room, and the door in its front.
    b.boxFaces(51, 0, (3.9 + FYP_DEEP) / 2, 3.9, 3.8, 3.9 - FYP_DEEP, 3.6, FYP.white); b.box(0, 4, 3.95, 4.3, 0.3, 4.1, FYP.navy); fypRect(b, fypWallAt(0, 3.9, FYP_AXES[2], 1.8), -0.6, 0.6, 0.1, 2.5, 0.06, FYP.navy);
  } else {
    fypTurned(b, n, 0, 0, [[y1 + 2.05, 1.5, 0xffe9b0], [y1 + 4.6, 1.5, 0xfff6d8]]);
  }
  for (const [i, y] of [[7, 5], [7, 11], [7, 17], [2, 11], [4, 17], [9, 14]]) fypPane(b, fypFacet(n, i, 0, 0, r(y + 0.8) + 0.06), 0, 0.42, y, y + 1.5, lit, FYP.tar);
  for (const k of [0, 3]) fypPane(b, fypWallAt(0, 3.9, FYP_AXES[k === 3 ? 3 : 1], 1.9), 0, 0.7, 1.4, 2.8, lit, FYP.navy);
}
// The signal mast: two yards across a white mast on a round stone base, with the shapes and coloured squares that tell ships of
// tide and weather. It flies no flag.
function fypSignals(b: Batch, lit: boolean) {
  const n = 10, W = FYP.white, yards = [[11.6, 4.9], [18.2, 3.4]] as const;
  if (!lit) {
    fypTurned(b, n, 0, 0, [[FYP_DEEP, 4.7, FYP.base], [0.5, 4.6, FYP.stone], [2.6, 4.3, W], [3, 4.4, W], [3.02, 4, FYP.deck], [3.03, 0, FYP.deck]]); fypTurned(b, n, 0, 0, [[3.85, 4.2, W], [3.97, 4.2, W]]);
    for (let i = 0; i < n; i++) fypRect(b, fypWallAt(0, 0, i / n * 2 * Math.PI, 4.2), -0.05, 0.05, 3, 3.86, 0, W);
    fypTurned(b, 6, 0, 0, [[3, 0.62, FYP.navy], [4.6, 0.5, W], [15.4, 0.34, W]]); fypTurned(b, 6, 0, 0, [[15.1, 0.4, W], [15.5, 1.3, W], [15.7, 1.3, FYP.deck], [15.71, 0.3, FYP.deck]]); fypTurned(b, 5, 0, 0, [[15.6, 0.26, W], [24.6, 0.13, W]]);
    for (const [y, h] of yards) { fypBeam(b, [-h, y, 0.42], [h, y, 0.42], 0.24, W); for (const k of [-1, 1]) fypBeam(b, [k * h * 0.92, y, 0.42], [0, y + 3, 0.2], 0.06, FYP.tar); }
    for (const [x, z] of [[-3.6, -1.2], [3.6, -1.2], [0, 3.8]]) fypBeam(b, [x, 3, z], [0, 15.2, 0], 0.07, FYP.tar);
  }
  // What hangs from the yards: a ball, a cone, a drum and a diamond, and two strings of coloured squares.
  if (!lit) {
    const cord = (x: number, y0: number, y1: number) => { for (const a of [FYP_AXES[0], FYP_AXES[2]]) fypRect(b, fypWallAt(x, 0.42, a, 0.01), -0.025, 0.025, y0, y1, 0, FYP.tar); }; for (const [x, y0, y1] of [[-4.5, 7.6, 11.5], [4.5, 7.6, 11.5], [-2.6, 5.6, 11.5], [2.6, 5.6, 11.5], [-3, 14.4, 18.1], [3, 14.4, 18.1]]) cord(x, y0, y1);
    fypTurned(b, 6, -4.5, 0.42, [[8.3, 0, FYP.tar], [8.7, 0.62, FYP.tar], [9.4, 0.62, FYP.tar], [9.8, 0, FYP.tar]]); fypTurned(b, 5, 4.5, 0.42, [[8.4, 0, FYP.red], [8.42, 0.72, FYP.red], [9.9, 0, FYP.red]]);
    fypTurned(b, 6, -3, 0.42, [[15.2, 0, FYP.sea], [15.21, 0.5, FYP.sea], [16.5, 0.5, FYP.sea], [16.52, 0, FYP.sea]]); fypTurned(b, 4, 3, 0.42, [[14.9, 0, FYP.gold], [15.8, 0.7, FYP.gold], [16.7, 0, FYP.gold]]);
    for (const [x, C] of [[-2.6, [FYP.red, FYP.white, FYP.navy, FYP.gold]], [2.6, [FYP.gold, FYP.navy, FYP.white, FYP.red]]] as const) C.forEach((c, i) => { for (const a of [FYP_AXES[0], FYP_AXES[2]]) { const P = fypWallAt(x, 0.42, a, 0.03), y = 6.2 + i * 1.25; fypRect(b, P, -0.5, 0.5, y, y + 1, 0, c); fypRect(b, P, -0.2, 0.2, y + 0.3, y + 0.7, 0.03, C[(i + 2) % 4]); } });
  }
  fypBeacon(b, 0, 25, 0, 0.36, lit ? 0xfff0c8 : FYP.lamp, lit); fypBeacon(b, -4.75, 12.1, 0.42, 0.3, FYP.port, lit); fypBeacon(b, 4.75, 12.1, 0.42, 0.3, FYP.star, lit);
  for (const i of [0, 2, 4, 7, 9]) { const P = fypFacet(n, i, 0, 0, 4.5); if (i === 7) { if (!lit) { fypRect(b, P, -0.85, 0.85, 0, 2.3, 0.03, W); fypRect(b, P, -0.6, 0.6, 0, 2.1, 0.08, FYP.red); } } else fypPane(b, P, 0, 0.5, 0.9, 1.9, lit, W); }
}
// The retired ferry: a steamer on a lawn, now a cafe, with her saloon's windows lit, a wheelhouse, a funnel, and tables under
// parasols beside her. Her bow is at +x.
function fypBoat(b: Batch, lit: boolean) {
  const W = FYP.white, S: readonly (readonly [x: number, half: number, sheer: number])[] = [[-11.6, 1.7, 3], [-9.4, 2.8, 2.8], [5, 2.9, 2.8], [9, 2, 3.2], [12, 0.12, 4]], sides = [-1, 1];
  const wall = (k: number): FypWall => (u, y, d) => [k * u, y, k * d];   // (k 1 looks to +z and -1 to -z, with u along x on the near side)
  if (!lit) {
    b.boxFaces(55, 0, (0.14 + FYP_DEEP) / 2, 0, 27, 0.14 - FYP_DEEP, 13, FYP.lawn); for (const x of [-7, 0, 6]) b.boxFaces(51, x, 0.45, 0, 0.9, 0.7, 4.6, 0x7a6248);
    const strip = (y0: (i: number) => number, y1: (i: number) => number, g0: number, g1: number, c: number) => { for (let i = 0; i + 1 < S.length; i++) for (const k of sides) { const p = (j: number, y: (i: number) => number, g: number): FypP => [S[j][0] - (g < 0.95 ? (S[j][0] > 0 ? 1 : -1) * (1 - g) * 1.6 : 0), y(j), k * S[j][1] * g], q = [p(i, y0, g0), p(i + 1, y0, g0), p(i + 1, y1, g1), p(i, y1, g1)] as const; if (k > 0) b.quad(...q, c, -1); else b.quad(q[1], q[0], q[3], q[2], shade(c, 1.04), -1); } };
    strip(() => 0.6, () => 1.4, 0.72, 0.93, 0xb83a2c); strip(() => 1.4, (i) => S[i][2] - 0.35, 0.93, 1, FYP.navy); strip((i) => S[i][2] - 0.35, (i) => S[i][2] + 0.45, 1.005, 1.02, W);
    const [xs, hs] = [S[0][0], S[0][1]]; fypFace(b, (u, y, d) => [d, y, u], [[-hs * 0.72, 0.6, xs + 0.45], [hs * 0.72, 0.6, xs + 0.45], [hs, 3.45, xs], [-hs, 3.45, xs]], [0, 0, -1], FYP.navy);
    for (let i = 0; i + 1 < S.length; i++) b.quad([S[i][0], S[i][2] - 0.1, S[i][1]], [S[i + 1][0], S[i + 1][2] - 0.1, S[i + 1][1]], [S[i + 1][0], S[i + 1][2] - 0.1, -S[i + 1][1]], [S[i][0], S[i][2] - 0.1, -S[i][1]], FYP.deck, -1);
    // The saloon and the deck on it, with its rail, the wheelhouse and the funnel.
    b.boxFaces(51, -1.6, 4.1, 0, 14, 2.9, 4.6, W); b.boxFaces(55, -1.6, 5.62, 0, 14.8, 0.2, 5.6, FYP.deck); for (const k of sides) { fypRect(b, wall(k), k > 0 ? -9 : -5.8, k > 0 ? 5.8 : 9, 6.55, 6.67, 2.75, W); for (let i = 0; i < 6; i++) fypRect(b, wall(k), k * (-8.9 + i * 2.9) - 0.05, k * (-8.9 + i * 2.9) + 0.05, 5.7, 6.55, 2.74, W); }
    b.boxFaces(51, 3.2, 6.95, 0, 3, 2.5, 3.6, W); b.box(3.2, 8.3, 0, 3.7, 0.22, 4.3, FYP.navy); fypBeam(b, [2, 8.4, 0], [2, 13, 0], 0.16, W); fypBeam(b, [2, 11.6, -1.3], [2, 11.6, 1.3], 0.1, W);
    fypTurned(b, 8, -2.6, 0, [[5.7, 1.05, FYP.red], [8, 1.05, W], [8.7, 1.05, FYP.red], [9.4, 1.05, FYP.tar], [10.2, 1.05, FYP.tar], [10.1, 0.8, 0x14191e], [10, 0, 0x14191e]]);
    // The steps up to her, and the tables.
    fypFace(b, wall(-1), [[4.6, 0.14, 5.4], [6.2, 0.14, 5.4], [6.2, 2.8, 2.9], [4.6, 2.8, 2.9]], [0, 1, 1], FYP.deck); for (const u of [4.6, 6.2]) for (const q of [-1, 1]) fypFace(b, wall(-1), [[u, 0.14, 5.4], [u, 1, 5.4], [u, 3.6, 2.9], [u, 2.8, 2.9]], [q, 0, 0], W);
    for (const [i, x] of [-8.5, -4.6, -0.6, 3.2].entries()) { fypRect(b, fypWallAt(x, -4.7, FYP_AXES[0], 0.03), -0.05, 0.05, 0.1, 2.5, 0, W); fypRect(b, fypWallAt(x, -4.7, FYP_AXES[2], 0.03), -0.05, 0.05, 0.1, 2.5, 0, W); fypTurned(b, 6, x, -4.7, [[2.2, 1.35, i % 2 ? W : FYP.red], [2.9, 0, W]], i); fypTurned(b, 6, x, -4.7, [[0.9, 0.6, W], [0.91, 0, W]]); }
  }
  for (const k of sides) {
    for (let i = 0; i < 6; i++) if (!lit || (i + k) % 4) fypPane(b, (u, y, d) => wall(k)(u, y, d + 2.3), k * (-7.4 + i * 2.35), 0.85, 3.7, 4.9, lit, undefined, 0xffc878 - (i % 2) * 0x0a1010);
    for (const x of [-7.6, -4.4, -1.2, 2]) { const z = 2.86, f = (r: number, d: number, c: number) => fypFace(b, wall(k), fypDisc(6, k * x, 1.98, r, z + d), FYP_OUT, c); if (lit) f(0.27, 0.16, FYP.glow); else { f(0.42, 0.05, W); f(0.28, 0.08, FYP.pane); } }
    fypPane(b, (u, y, d) => wall(k)(u, y, d + 1.8), k * 3.2, 1.25, 7, 7.9, lit); fypBeacon(b, 3.2, 8.85, k * 1.7, 0.24, k > 0 ? FYP.star : FYP.port, lit);
  }
  fypPane(b, fypWallAt(3.2, 0, 0, 1.5), 0, 1.5, 7, 7.9, lit); fypBeacon(b, 2, 13.2, 0, 0.26, FYP.lamp, lit);
}
const FYP_MARK: readonly ((b: Batch, lit: boolean) => void)[] = [fypTower, fypSignals, fypBoat];
const fypMarks = (): CityMark[] => FYP_MARKS.map(([x, z, rot, kind], i) => ({ name: `${["harbourlight", "signalmast", "ferryboat"][kind]}${i}`, at: [x, z, rot], draw(b) { FYP_MARK[kind](b, false); }, lights(b) { FYP_MARK[kind](b, true); } }));

export const FYP_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    fypFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); FYP_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") fypWorks(s, r, fypCm(t)); },
    dock(r, _g, s, _rnd, t) { fypDock(s, r, fypCm(t)); },
    warehouse(r, _g, s, _rnd, t) { fypWarehouse(s, r, fypCm(t)); },
  },
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope. Only the city drawn by its
  // rules alone, in test/contents.ts, has a house on a lot, which has no design, plinth or roof colour.)
  building(s, R, b, rnd) { drawHillHouse("ferryhill", s, R, b, rnd); },
  // A streetlight is a white post with a red collar and an arm, from whose end a round ship's lamp hangs over the road.
  lamp(s, x, z, hx, hz) {
    const y = CURB_H, l = Math.hypot(hx - x, hz - z), px = (hx - x) / l, pz = (hz - z) / l, W = FYP.white, top = 8.1;
    fypBeam(s, [x, y, z], [x, top, z], 0.17, W); fypBeam(s, [x, top - 0.12, z], [hx, top - 0.12, hz], 0.1, W, 3);
    fypTurned(s, 5, hx, hz, [[7.05, 0.24, FYP.lamp], [7.5, 0.24, FYP.lamp]], 0, -2); fypTurned(s, 5, hx, hz, [[7.49, 0.38, W], [7.95, 0, W]]);
    const fine = s.mark();
    fypTurned(s, 5, hx, hz, [[6.95, 0, W], [7.06, 0.29, W]]);
    s.boxFaces(55, x, y + 0.45, z, 0.36, 0.9, 0.36, FYP.navy); s.boxFaces(51, x, 5.4, z, 0.21, 0.3, 0.21, FYP.red); for (const k of [-1, 1]) { const e = 0.03 * k, X = x - pz * e, Z = z + px * e; s.tri(X, 6.85, Z, X, 6.97, Z, X + px * 1.1, top - 0.14, Z + pz * 1.1, W, [-pz * k, 0, px * k], true); } fypTurned(s, 4, x, z, [[top, 0.14, FYP.red], [top + 0.26, 0, FYP.red]]);
    s.fineFrom(fine);
  },
  marks: fypMarks, markReach: 700,
};
