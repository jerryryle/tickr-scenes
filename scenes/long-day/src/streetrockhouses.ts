// Building types: the houses and flats of Red Rock, a canyon town of ledges (docs/long-day-histories.md, tools/streethistory.ts).
//
// A house here is a few **masses** (rkdMass: a box whose front is written as a row of letters, such as "sggs" for stone, a wall of glass twice as wide, and stone) under
// thick **slabs** (rkdSlab), sloped **plates** (rkdPlate) and stone **piers** (rkdPier). Its stone lies in beds that run at the same heights all round it (RkdKit.beds), and a few of them are of another stone.
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (RkdKit.N), under what is over it.
//
// What stays past Batch.fineFrom's distance is the masses, the slabs, the roofs, the piers, the glass and the beds of the second stone.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbWall } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";

type RkdSkin = "stone" | "boards" | "planks" | "logs" | "gabion" | "copper" | "plain";
interface RkdBed { y0: number; y1: number; tone: number; red: boolean }
interface RkdFace { k: string; at: number; a: number; z: number; u: number; v: number }
interface RkdHole { a: number; z: number; u: number; v: number; k: string }
interface RkdKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the ground floor's front, and whether that is the door's
  pd: number; q0: number; q1: number; lane: number;   // the door's middle, the stretch of the front the entrance takes, and its way's half width
  ky: number; y1: number;                       // the height nothing hangs under at the door, and the underside of what is over the ground floor
  left: boolean; ends: readonly [Flank, Flank];   // whether p runs with the frontage, and what is at p = 0 and p = w
  big: boolean;                                 // whether it is a large building, whose walls and plants are drawn in less detail
  room: number;                                 // how far a piece at the ground may stand out before the front line
  faces: RkdFace[];                             // the flat faces its solids have so far (rkdInset)
  beds: RkdBed[]; stone: number; red: number; wood: number; ledge: number; bar: number; dark: number; copper: number;
}
const RKD_LAMP = -5, RKD_GLOW = -6, RKD_SOFFIT = 0xd89c5c, RKD_PANE = 0x223a5e, RKD_FH = 3.05, RKD_TH = 0.46;   // (facade.ts aux.z tags: a lantern's gold, which is near the lit windows' cream, and a face that shines in its own colour after dark)
// (The glass: a plain piece of a sash's upper light, a room every RKD_ROOM m, or twice that in a large building. The Victorian tiles are the only ones that facade.ts lights in warm lamplight alone.)
const RKD_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56], RKD_ROOM = 4.2;
const RKD_ROCK = 0xb0603f;   // the red rock the town stands on
const rkdLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

function rkdStart(b: Building, s: Batch, rnd: Rand): RkdKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess && E.n - b.n0 > 0.85;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const rock = b.mat === "stone" || b.mat === "concrete", stone = rock ? b.wall : lerpColor([0xcfae88, 0xdcc49c, 0xc49a78][Mi(60, 3)], b.wall, 0.12), warm = (stone >> 16 & 255) - (stone & 255) > 84 && rkdLum(stone) < 0.62, L = rkdLum(b.trim);
  const beds: RkdBed[] = []; for (let y = SB_G, i = 0; y < 17; i++) { const h = 0.26 + 0.34 * hash2(b.model, i, 0x6b, 5), red = i > 1 && (i + Mi(61, 6)) % 6 === 0; beds.push({ y0: y, y1: y + h, tone: 0.84 + 0.3 * hash2(b.model, i, 0x6b, 6), red }); y += h; }
  const wood = b.mat === "wood" ? b.wall : lerpColor([0x9c683c, 0xb07c48, 0x7c5436][Mi(62, 3)], b.trim, 0.12), hued = L >= 0.3 && L <= 0.66;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), E, N: open ? E!.n - b.n0 : 0, open, pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, ky, y1: ky + 0.3, left, ends: left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], big: /flats$/.test(b.type) || b.floors > 2 || b.floors * w > 28, room: Math.max(0, b.n0 - 0.12),
    faces: [], beds, stone, red: lerpColor(stone, warm ? 0xead4a8 : 0x9c4a30, 0.58), wood, ledge: hued ? lerpColor(stone, 0xf2e0bc, 0.5) : L > 0.66 ? lerpColor(b.trim, stone, 0.3) : lerpColor(b.trim, stone, 0.34), bar: hued ? b.trim : 0x3c332c, dark: L < 0.3 ? b.trim : 0x4a4038, copper: b.roof };
}
const rkdFine = (K: RkdKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const rkdTop = (K: RkdKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
// The face of the lot's end at p = 0 or p = w, whose t is n.
const rkdEnd = (K: RkdKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
const rkdOut = (K: RkdKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.02) : -K.room);
const rkdLo = (K: RkdKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER : 0.013), rkdHi = (K: RkdKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER : -0.013));
const rkdFloor = (K: RkdKit, i: number) => (i > 0 ? K.y1 + (i - 1) * RKD_FH + RKD_TH : SB_G), rkdCeil = (K: RkdKit, i: number) => K.y1 + i * RKD_FH;   // (storey i's floor, and the underside of the slab over it)
// A level rectangle that shines after dark, seen from below.
function rkdGlow(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, tag = RKD_GLOW, c = RKD_SOFFIT) {
  if (p1 - p0 < 0.3 || n1 - n0 < 0.1) return; const P = (p: number, n: number) => sbPt(K.F, p, -n), [a, q, r, v] = [P(p0, n0), P(p1, n0), P(p1, n1), P(p0, n1)];
  rkdFine(K, () => { K.s.aux.set(0, 0, tag); K.s.tri(a[0], y, a[1], q[0], y, q[1], r[0], y, r[1], c, [0, -1, 0], true); K.s.tri(a[0], y, a[1], r[0], y, r[1], v[0], y, v[1], c, [0, -1, 0], true); K.s.aux.set(0, 0, -1); });
}

// How far a solid's face steps in so that it does not lie in one plane with a face drawn before it that looks the same way: 0, or some steps of 5.5 cm, which is more than any trim stands out. `k` is a letter of rkdBox's `parts`, `at` the face's plane, and a..z and u..v its stretch along p or n and y or n.
function rkdInset(K: RkdKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.055 : -0.055; let e = 0;
  for (let i = 0; i < 6 && K.faces.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.012 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.faces.push({ k, at: at + e, a, z, u, v }); return e;
}

// ---- walls -------------------------------------------------------------------------------------------
// How much lower the end face of a piece at p comes than the piece itself. Beside a neighbour a piece keeps 13 mm inside the wall under it, and without this the wall's open top would show there as a bright line. The foot of such a face leans 6 mm in, out of the plane of the wall under it.
// (`step`: how far its face steps in besides, as rkdInset has it.)
const rkdLap = (K: RkdKit, p: number, step = 0) => { const e = Math.min(p, K.w - p) + Math.abs(step); return e > 0.005 && e < 0.2 ? Math.max(0.1, 0.01 + e * 1.3) : step ? Math.max(0.1, 0.01 + Math.abs(step) * 1.3) : 0; };
// A box from p0 to p1, n0 to n1 and y0 to y1. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
function rkdBox(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = c) {
  const F = K.F; n0 = rkdOut(K, y0, n0); p0 = rkdLo(K, p0, y0); p1 = rkdHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; rkdTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + rkdInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - (n1 !== N1 ? 0.01 + 1.3 * (N1 - n1) : 0), y1, shade(c, 0.94));
    else if (q === "l" || q === "r") { const [p, P, k] = q === "l" ? [p0, P0, -1] : [p1, P1, 1], l = rkdLap(K, P, p - P), x = l ? p - k * 0.006 : p; sbSlope(F, [x, -n0, y0 - l], [x, -n1, y0 - l], [p, -n1, y1], [p, -n0, y1], [k, 0, 0], shade(c, 0.96)); }
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : lerpColor(c, RKD_SOFFIT, 0.5), q === "t" ? 1 : -1);
  }
}
// What is left of t0..t1 without the holes that cross u..v.
function rkdLess(t0: number, t1: number, H: readonly RkdHole[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.03);
}
// A wall over t0..t1 and y0..y1 of a face at `o`, with holes in it. Its surface is drawn round them: beds of stone, boards, logs, wire baskets or seams, which go from afar (but the beds of the second stone).
function rkdWall(K: RkdKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, H: readonly RkdHole[], k: RkdSkin, plain = false) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const door = F === K.F && Math.abs(o + K.N) < 0.01 && y0 < K.ky, C = door && !K.open ? entryCut(K.b) : null, h = C ? (C.a1 - C.a0) / 2 - 0.01 : 0, cut = C ? [...H, { a: K.pd - h, z: K.pd + h, u: SB_G - 1, v: C.y1 - 0.01, k: "" }] : H, bedded = k === "stone" || k === "gabion";
  const reds = k === "stone" ? K.beds.filter((q) => q.red && q.y0 > y0 + 0.05 && q.y1 < y1 - 0.05) : [], cols = cut.filter((q) => q.v > y0 + 0.004 && q.u < y1 - 0.004 && q.z > t0 && q.a < t1).sort((p, q) => p.a - q.a); let from = t0;
  for (const q of [...cols, { a: t1, z: t1, u: y0, v: y1, k: "" }]) { if (q.a - from > 0.005) sbQ(F, from, q.a, o, y0, y1, c); if (q.u - y0 > 0.005) sbQ(F, q.a, q.z, o, y0, q.u, c); if (y1 - q.v > 0.005) sbQ(F, q.a, q.z, o, q.v, y1, c); from = q.z; }
  const soft = door ? [...H, { a: K.q0, z: K.q1, u: SB_G - 1, v: K.ky, k: "" }] : H, side = F.which === 1 || F.which === 2, bands = () => { for (const q of reds) for (const [a, z] of rkdLess(t0, t1, soft, q.y0, q.y1)) sbQ(F, a, z, o + 0.024, q.y0, q.y1, K.red); }; if (side && t1 - t0 < 5) rkdFine(K, bands); else bands();
  if (plain || k === "plain") return;
  rkdFine(K, () => {
    const row = (u: number, v: number, col: number, e: number) => { for (const [a, z] of rkdLess(t0, t1, soft, u, v)) sbQ(F, a, z, o + e, u, v, col); };
    if (bedded) K.beds.forEach((q, i) => { if (side ? K.big || i % 4 !== 1 : K.big && i % 4 !== 1) return; const u = Math.max(y0, q.y0), v = Math.min(y1, q.y1); if (i % 2 && !(q.red && reds.includes(q)) && v - u > 0.1) row(u, v, shade(c, q.tone), 0.03); });
    if (k === "logs") { const n = Math.max(2, Math.round((y1 - y0) / (side ? 1 : K.big ? 0.9 : 0.62))); for (let i = 0; i < n; i++) { const u = y0 + (y1 - y0) * i / n; row(u, u + 0.1, shade(c, i % 2 ? 0.74 : 0.66), 0.014); } }
    if (k === "planks") { const n = Math.max(2, Math.round((y1 - y0) / (side ? 0.9 : 0.5))); for (let i = 1; i < n; i++) { const u = y0 + (y1 - y0) * i / n; row(u - 0.03, u + 0.03, shade(c, 0.78), 0.014); } }
    if (k === "boards" || k === "copper" || k === "gabion") { const n = Math.max(1, Math.round((t1 - t0) / (k === "gabion" ? side ? 2.4 : 1.1 : side ? 1.4 : 0.72))); for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; let y = y0; for (const q of [...soft].filter((g) => g.a < t + 0.03 && g.z > t - 0.03).sort((p, g) => p.u - g.u)) { if (q.u - y > 0.1) sbQ(F, t - 0.025, t + 0.025, o + 0.045, y, Math.min(y1, q.u), shade(c, 0.72)); y = Math.max(y, q.v); } if (y1 - y > 0.1) sbQ(F, t - 0.025, t + 0.025, o + 0.045, y, y1, shade(c, 0.72)); } }
    if (k === "gabion" && !side) for (let y = y0 + 1; y < y1 - 0.3; y += 1) row(y - 0.03, y + 0.03, shade(c, 0.62), 0.046);
  });
}
// A pane of the glass tile, `every` m a light, with bars in front.
function rkdGlass(K: RkdKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c = K.bar, every = 1.25) {
  if (t1 - t0 < 0.15 || y1 - y0 < 0.1) return; const n = sbRound((t1 - t0) / every, 1, 12); for (let m = sbRound((t1 - t0) / (K.big ? 2 * RKD_ROOM : RKD_ROOM), 1), i = 0; i < m; i++) sbPic(F, t0 + (t1 - t0) * i / m, t0 + (t1 - t0) * (i + 1) / m, o, y0, y1, RKD_LIGHT, 0xffffff, K.cell++);
  rkdFine(K, () => { for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, t - 0.05, t + 0.05, o + 0.02, y0, y1, c); } });
}
// What fills the holes: glass set back in its reveal, slats before a glow, or dark.
function rkdFill(K: RkdKit, F: SbFace, o: number, H: readonly RkdHole[], c: number, frame: number | null = null, skin: RkdSkin = "stone") {
  for (const { a, z, u, v, k } of H) {
    const r = k === "x" ? 0.5 : 0.22;
    if (F === K.F) for (const e of [0, 0.024]) K.faces.push({ k: "r", at: a - e, a: -o, z: r - o, u, v }, { k: "l", at: z + e, a: -o, z: r - o, u, v });   // (so that neither a pier's side nor its beds lie in the plane of a window's reveal)
    if (k === "x") sbQ(F, a, z, o - r, u, v, 0x2a211c); else rkdGlass(K, F, a, z, o - r, u, v, k === "l" ? K.dark : K.bar, k === "l" ? 9 : 1.25);
    rkdFine(K, () => {
      sbFlat(F, a, z, o - r, o, u, shade(c, 1.12)); if (v > SB_LOW) sbFlat(F, a, z, o - r, o, v, shade(c, 0.6), -1); sbWall(F, a, o - r, a, o, 1, 0, u, v, shade(c, 0.8)); sbWall(F, z, o - r, z, o, -1, 0, u, v, shade(c, 0.8));
      if (k === "l") { const n = sbRound((z - a) / 0.36, 2, 14), p = (z - a) / n; for (let i = 0; i < n; i++) sbQ(F, a + p * (i + 0.2), a + p * (i + 0.78), o - 0.05, u, v, shade(K.wood, 0.9 + 0.2 * hash2(i, n, 3, 76))); }
      else if (frame !== null && z - a < 3.2) { const e = 0.12, q = o + 0.035, lo = F === K.F ? 0.03 : -9, hi = F === K.F ? K.w - 0.03 : 99, x0 = Math.max(lo, a - e), x1 = Math.min(hi, z + e); if (skin !== "stone") { sbQ(F, x0, a, q, u - e, v + e, frame); sbQ(F, z, x1, q, u - e, v + e, frame); } sbQ(F, skin === "stone" ? x0 : a, skin === "stone" ? x1 : z, q, v, v + e * 1.6, frame); sbQ(F, Math.max(lo, a - 0.06), Math.min(hi, z + 0.06), q + 0.01, u - e, u, shade(frame, 0.92)); }
    });
  }
}
// The holes a row of letters makes in a wall: "s" none, "g" glass from floor to ceiling, "p" a wide window over a low sill, "w" a window, "h" a band under the ceiling, "i" an upright slot,
// "l" slats, "x" a dark opening. Letters alike beside one another make one hole. On the door's own wall they leave the entrance clear.
function rkdHoles(K: RkdKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): RkdHole[] {
  const p = (t1 - t0) / fr.length, H = y1 - y0, out: RkdHole[] = [];
  for (let i = 0; i < fr.length;) {
    let j = i; const k = fr[i]; while (j < fr.length && fr[j] === k) j++;
    if (k !== "s") {
      let a = t0 + p * i + 0.07, z = t0 + p * j - 0.07, u = y0 + 0.06, v = y1 - 0.06;
      if (k === "w") { u = y0 + Math.min(0.95, H * 0.34); v = y1 - Math.min(0.55, H * 0.2); const m = (a + z) / 2, e = Math.min((z - a) / 2, 0.95 * (j - i)); a = m - e; z = m + e; } else if (k === "p") { u = y0 + 0.6; v = y1 - 0.3; } else if (k === "h") { v = y1 - 0.04; u = Math.max(y0 + 0.2, y1 - 1); } else if (k === "i") { const m = (a + z) / 2; a = m - 0.26; z = m + 0.26; u = y0 + 0.35; v = y1 - 0.25; }
      const bits = door && u < K.ky ? rkdLess(a, z, [{ a: K.q0 - 0.06, z: K.q1 + 0.06, u: 0, v: K.ky, k: "" }], u, v) : [[a, z]];
      for (const [e, g] of bits) if (g - e > (k === "i" ? 0.4 : 0.6)) out.push({ a: e, z: g, u, v, k });
    }
    i = j;
  }
  return out;
}
interface RkdSpec { k?: RkdSkin; fr?: string; sd?: string; parts?: string; top?: number | null; frame?: number | null; plain?: boolean; band?: boolean; clear?: number }   // (clear: how far in a pier stands behind the end walls, which have no window there)
// The front of a storey of flats: one long run of glass, set back, with panels of wall standing before it where `fr` has none ("w": a low one under a window). It costs far less than a wall with holes.
function rkdBand(K: RkdKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number, k: RkdSkin, fr: string) {
  const F = K.F, u = (p1 - p0) / fr.length, r = 0.24, door = Math.abs(n - K.N) < 0.01 && y0 < K.ky, d0 = Math.max(p0, K.q0 - 0.135), d1 = Math.min(p1, K.q1 + 0.135), P: [number, number, number][] = []; for (const [a, z] of door ? [[p0, d0], [d1, p1]] : [[p0, p1]]) rkdGlass(K, F, a, z, -n - r, y0, y1, K.bar, 3);
  for (let i = 0; i < fr.length;) { let j = i; while (j < fr.length && fr[j] === fr[i]) j++; if (fr[i] !== "g") for (const [a, z] of door ? rkdLess(p0 + u * i, p0 + u * j, [{ a: d0, z: d1, u: 0, v: 99, k: "" }], y0, y1) : [[p0 + u * i, p0 + u * j]]) P.push([a, z, fr[i] === "w" ? y0 + 0.95 : y1]); i = j; }
  if (door) rkdWall(K, F, d0, d1, y0, y1, -n, c, [], k, true); else P.sort((a, z) => a[0] - z[0]);
  for (const [a, z, v] of P) { sbQ(F, a, z, -n, y0, v, c); rkdFine(K, () => { for (const [x, q] of [[a, -1], [z, 1]] as const) if (x > p0 + 0.02 && x < p1 - 0.02) sbWall(F, x, -n - r, x, -n, q, 0, y0, v, shade(c, 0.82)); if (v < y1) sbFlat(F, a, z, -n - r, -n, v, shade(c, 1.12)); if (k === "logs" && y0 > K.y1 + 1) return; if (k === "logs") for (let y = y0 + 0.5; y < v - 0.2; y += 1.4) sbQ(F, a, z, -n + 0.014, y, y + 0.1, shade(c, 0.68)); else for (const [i, q] of K.beds.entries()) if ((q.red || (!K.big && i % 7 === 1)) && q.y0 > y0 && q.y1 < v) sbQ(F, a, z, -n + 0.026, q.y0, q.y1, q.red ? K.red : shade(c, q.tone)); }); }
  if (door) rkdFine(K, () => { for (const [x, q] of [[d0, -1], [d1, 1]] as const) sbWall(F, x, -n - r, x, -n, q, 0, y0, y1, shade(c, 0.82)); });
}
// Small windows in a back wall at n1, in `rows` storeys.
function rkdBackWindows(K: RkdKit, p0: number, p1: number, n1: number, y0: number, y1: number, rows = 1) {
  const B = { ...K.F, n: K.F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7.5 : 4), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows, x = Math.min(0.8, q * 0.36); rkdFine(K, () => { for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) sbPic(B, p0 + q * (i + 0.5) - x, p0 + q * (i + 0.5) + x, 0.02, y0 + h * j + 0.9, y0 + h * (j + 1) - 0.6, RKD_LIGHT, 0xffffff, K.cell++, 1); });
}
// Where a side wall at q ends towards the back: at n1, or where walls already drawn in its plane cover the rest of it over its full height.
function rkdUntil(K: RkdKit, k: "l" | "r", q: number, n0: number, n1: number, y0: number, y1: number) {
  let y = y0, cut = n0; while (y < y1 - 0.02) {
    const g = K.faces.filter((f) => f.k === k && Math.abs(f.at - q) < 0.02 && f.a > n0 + 0.2 && f.a < n1 && f.z > n1 - 0.02 && f.u < y + 0.02 && f.v > y + 0.02).sort((a, b) => b.v - a.v)[0];
    if (!g) return n1; cut = Math.max(cut, g.a); y = g.v;
  } return cut;
}
// A solid with walls: its front's openings by `fr`, those of an end on a street by `sd`, and small windows on an end over a gap and on its back.
function rkdMass(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: RkdSpec = {}) {
  n0 = rkdOut(K, y0, n0); { const e = n0 < -0.01 ? 0.05 : 0; p0 = Math.max(e && K.ends[0] !== "street" ? e : 0, p0); p1 = Math.min(e && K.ends[1] !== "street" ? K.w - e : K.w, p1); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; rkdTop(K, y1);
  const k = o.k ?? "stone", parts = o.parts ?? "fblr", F = K.F, tall = y1 - y0 > 2;
  if (parts.includes("f") && o.band) rkdBand(K, p0, p1, n0, y0, y1, c, k, o.fr ?? "s"); else if (parts.includes("f")) { const H = rkdHoles(K, o.fr ?? "s", p0, p1, y0, y1, Math.abs(n0 - K.N) < 0.01); rkdWall(K, F, p0, p1, y0, y1, -n0, c, H, k, o.plain); rkdFill(K, F, -n0, H, c, o.frame ?? null, k); }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = rkdEnd(K, e), q = e ? p1 : p0, nz = rkdUntil(K, e ? "r" : "l", q, n0, n1, y0, y1), x = q + rkdInset(K, e ? "r" : "l", q, n0, nz, y0, y1), at = e ? x - K.w : -x, edge = e ? K.w - p1 < 0.3 : p0 < 0.3, fl = K.ends[e], street = edge && fl === "street", party = edge && fl === "party", len = n1 - n0;
    const fr = street ? o.sd ?? (tall ? (k === "stone" || k === "gabion" ? "swsggsws" : "swswsws") : (o.fr ?? "s").includes("h") ? "shhhs" : "s") : !party && tall && len > 4 && (edge || y0 > K.y1) ? "sswss" : "s", H = !edge && y0 < K.y1 && y1 > K.y1 + 2.3 && len > 5 ? [{ a: n0 + len * 0.42, z: n0 + len * 0.72, u: K.y1 + 1, v: y1 - 0.5, k: "w" }] : rkdHoles(K, fr, n0, n1, y0, y1, false);
    if (o.clear && !(H.length === 1 && H[0].z - H[0].a < n1 - o.clear - 0.8)) for (let i = H.length - 1; i >= 0; i--) { if (H[i].a < o.clear + 0.1) H.splice(i, 1); } else if (o.clear && H[0].a < o.clear + 0.2) { H[0].z += o.clear + 0.2 - H[0].a; H[0].a = o.clear + 0.2; }
    // (No window crosses the end of a shortened wall, or lies where a wall drawn before it covers this one.)
    for (let i = H.length - 1; i >= 0; i--) if ((nz < n1 && H[i].z > nz - 0.1) || (x !== q && K.faces.some((g) => g.k === (e ? "r" : "l") && Math.abs(g.at - q) < 0.02 && g.z > H[i].a - 0.2 && g.a < H[i].z + 0.2 && g.v > H[i].u && g.u < H[i].v))) H.splice(i, 1);
    const l = y0 > K.ky ? rkdLap(K, q, x - q) : 0; if (l) sbQ(S, n0, nz, at - 0.012, y0 - l, y0 + 0.01, shade(c, 0.96)); rkdWall(K, S, n0, nz, y0, y1, at, shade(c, 0.96), H, k, party || o.plain); rkdFill(K, S, at, H, c, o.frame ?? null, k);
  }
  if (parts.includes("f")) K.faces.push({ k: "f", at: n0, a: p0, z: p1, u: y0, v: y1 });
  if (parts.includes("b")) { const e = rkdInset(K, "b", n1, p0, p1, y0, y1); n1 += e; sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 > K.ky ? y0 + 1.5 * e : y0, y1, shade(c, 0.94)); if (tall) rkdBackWindows(K, p0, p1, n1, y0, y1); }
  if (o.top !== undefined && o.top !== null) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- slabs, plates and piers ---------------------------------------------------------------------------
interface RkdLid { twice?: boolean; glow?: number; roof?: "gravel" | "green" | "none"; c?: number }
// A thick slab with its underside at y: a ledge. `twice` gives it a second, set-back course below, as rock breaks. `glow` is the n of the wall under it, and its soffit out to there is of warm boards that shine after dark.
function rkdSlab(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, th: number, o: RkdLid = {}) {
  const c = o.c ?? K.ledge; n1 = Math.min(n1, K.rear); n0 = rkdOut(K, y, n0); p0 = rkdLo(K, p0, y); p1 = rkdHi(K, p1, y); rkdBox(K, p0, p1, n0, n1, y, y + th, c, "flrtu", shade(c, 1.06)); rkdFine(K, () => rkdBox(K, p0, p1, n0, n1, y, y + th, c, "b"));
  if (o.twice) rkdFine(K, () => rkdBox(K, p0 + 0.3, p1 - 0.3, n0 + 0.32, n1 - 0.3, y - 0.24, y, shade(c, 0.86), "fblru"));
  if (o.glow !== undefined) rkdGlow(K, p0 + 0.35, p1 - 0.35, n0 + 0.4, o.glow - 0.02, y - (o.twice ? 0.25 : 0.012));
  if (o.roof !== "none" && p1 - p0 > 1.2 && n1 - n0 > 1.4) {
    const green = o.roof === "green", col = green ? [0x7d8a56, 0x8f9660, 0x6f8258][K.Mi(63, 3)] : lerpColor(K.b.roof, 0xb09a80, 0.45); rkdFine(K, () => sbFlat(K.F, p0 + 0.28, p1 - 0.28, -(n1 - 0.28), -(n0 + 0.28), y + th + 0.014, col));
    if (green) rkdPlants(K, p0 + 0.4, p1 - 0.4, n0 + 0.55, y + th);
  }
}
// Low clumps in a row: sage, grasses and now and then one in flower. 8 triangles each, and 10 on a roof, where they have a back.
function rkdPlants(K: RkdKit, p0: number, p1: number, n: number, y: number, every = 1.5) {
  rkdFine(K, () => { const m = sbRound((p1 - p0) / every / (K.big ? 1.7 : 1), 1, K.big ? 5 : 6); for (let i = 0; i < m; i++) {
    const h = (q: number) => hash2(K.b.model, i, q, 0x91), p = p0 + (p1 - p0) * (i + 0.2 + 0.6 * h(1)) / m, r = 0.28 + 0.3 * h(2), t = 0.22 + 0.3 * h(3), c = [0x6f8450, 0x8f9a66, 0x5f7a58, 0x7d8c62, 0xa89a54, 0xb0704c][Math.floor(h(4) * 6)], B = [[-r, 0], [-r * 0.4, 0.3], [r * 0.5, 0.3], [r, 0]], T = B.map(([a, q]): SbP3 => [p + a * 0.62, -n + q * 0.5 - 0.06, y + t]);
    for (let k = 0; k < 3; k++) sbSlope(K.F, [p + B[k][0], -n + B[k][1], y], [p + B[k + 1][0], -n + B[k + 1][1], y], T[k + 1], T[k], [k - 1, 0.8, 0.3], shade(c, 0.88 + 0.06 * k)); if (y > 2) sbSlope(K.F, [p - r, -n, y], [p + r, -n, y], T[3], T[0], [0, -1, 0], shade(c, 0.86)); sbSlope(K.F, T[0], T[1], T[2], T[3], [0, 0, 1], shade(c, 1.12)); } });
}
type RkdPt = readonly [p: number, n: number, y: number];
// A flat plate `th` thick over four corners in order round it, whose underside they are. The edges in `skip` (i: from corner i to the next) are not drawn. `seams` raises lines from edge 0-1 to edge 3-2, or ("rows") draws the courses of its shingles.
function rkdPlate(K: RkdKit, q: readonly [RkdPt, RkdPt, RkdPt, RkdPt], th: number, c: number, edge: number, skip = "", seams: boolean | "rows" = false, under = lerpColor(edge, RKD_SOFFIT, 0.7)) {
  const F = K.F, P = (i: number, d: number): SbP3 => [q[i][0], -q[i][1], q[i][2] + d], m = [0, 1].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4); rkdTop(K, Math.max(...q.map((v) => v[2])) + th);
  sbSlope(F, P(0, th), P(1, th), P(2, th), P(3, th), [0, 0, 1], c); sbSlope(F, P(0, 0), P(1, 0), P(2, 0), P(3, 0), [0, 0, -1], under);
  for (let i = 0; i < 4; i++) if (!skip.includes(String(i))) { const j = (i + 1) % 4, dp = q[j][0] - q[i][0], dn = q[j][1] - q[i][1], h: [number, number] = [dn, -dp], g = ((q[i][0] + q[j][0]) / 2 - m[0]) * h[0] + ((q[i][1] + q[j][1]) / 2 - m[1]) * h[1] < 0 ? -1 : 1; const e = dp ? 0 : -rkdLap(K, q[i][0]), x = e ? (q[i][0] < m[0] ? 0.006 : -0.006) : 0, L = (v: SbP3): SbP3 => [v[0] + x, v[1], v[2]]; sbSlope(F, L(P(i, e)), L(P(j, e)), P(j, th), P(i, th), [h[0] * g, -h[1] * g, 0], shade(edge, Math.abs(dn) > Math.abs(dp) ? 0.92 : 1)); const u = Math.min(q[i][2], q[j][2]), v = Math.max(q[i][2], q[j][2]) + th; if (!dn) K.faces.push({ k: q[i][1] < m[1] ? "f" : "b", at: q[i][1], a: Math.min(q[i][0], q[j][0]), z: Math.max(q[i][0], q[j][0]), u, v }); else if (!dp) K.faces.push({ k: q[i][0] < m[0] ? "l" : "r", at: q[i][0], a: Math.min(q[i][1], q[j][1]), z: Math.max(q[i][1], q[j][1]), u, v }); }
  if (seams === "rows") rkdFine(K, () => { const L = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]), n = sbRound(L / 1.3, 2, 6), w = 0.035 / L, mix = (i: number, j: number, u: number): SbP3 => { const a = P(i, th + 0.02), z = P(j, th + 0.02); return [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u, a[2] + (z[2] - a[2]) * u]; }; for (let i = 1; i < n; i++) sbSlope(F, mix(0, 3, i / n - w), mix(1, 2, i / n - w), mix(1, 2, i / n + w), mix(0, 3, i / n + w), [0, 0, 1], shade(c, 0.84)); });
  else if (seams) rkdFine(K, () => { const L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]), n = sbRound(L / 0.85, 2, 14), w = 0.04 / L, mix = (i: number, j: number, u: number): SbP3 => { const a = P(i, th + 0.02), z = P(j, th + 0.02); return [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u, a[2] + (z[2] - a[2]) * u]; }; for (let i = 1; i < n; i++) sbSlope(F, mix(0, 1, i / n - w), mix(0, 1, i / n + w), mix(3, 2, i / n + w), mix(3, 2, i / n - w), [0, 0, 1], shade(c, 0.8)); });
}
// The nearest place for p0..p1 that is clear of the entrance.
function rkdClear(K: RkdKit, p0: number, p1: number): [number, number] {
  const a = K.q0 - 0.08, z = K.q1 + 0.08; if (p1 <= a || p0 >= z) return [p0, p1]; const w = p1 - p0, before = p1 - a < z - p0 || z + w > K.w; return before ? [Math.max(0.02, a - w), a] : [z, Math.min(K.w - 0.02, z + w)];
}
// A pier or a chimney of bedded stone. With `taper` it draws in by that much a side in three steps. `from` is the height it comes into sight at, and nothing of it is drawn under that. `cap` lays a slab over it, and `pots` stands flues on that.
function rkdPier(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, o: { taper?: number; cap?: number; c?: number; pots?: boolean; k?: RkdSkin; from?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.3) [p0, p1] = rkdClear(K, p0, p1); if (p1 - p0 < 0.3) return; const c = o.c ?? K.stone, T = o.taper ?? 0, m = T ? K.big ? 2 : 3 : 1, cap = o.cap ?? 0.2; p0 = Math.max(p0, 0.09); p1 = Math.min(p1, K.w - 0.09); rkdTop(K, y1);
  for (let i = 0; i < m; i++) {
    const e = m > 1 ? T * i / (m - 1) : 0, J = m > 2 ? [0, 0.36, 0.7, 1] : m > 1 ? [0, 0.5, 1] : [0, 1], v = y0 + (y1 - y0) * J[i + 1], u = Math.max(o.from ?? 0, y0 + (y1 - y0) * J[i]), g0 = rkdOut(K, u, n0) + e, g1 = n1 - (n1 - n0 > 1.6 ? e : 0), h0 = p0 + e, h1 = p1 - e, N0 = g0 + rkdInset(K, "f", g0, h0, h1, u, v), N1 = g1 + rkdInset(K, "b", g1, h0, h1, u, v), a = h0 + rkdInset(K, "l", h0, g0, g1, u, v), z = h1 + rkdInset(K, "r", h1, g0, g1, u, v); if (v - u < 0.02) continue;
    rkdWall(K, K.F, a, z, u, v, -N0, c, [], o.k ?? "stone", K.big); rkdFine(K, () => sbWall(K.F, a, -N1, z, -N1, 0, -1, u, v, shade(c, 0.92)));
    for (const q of [0, 1] as const) { const x = q ? z : a; rkdWall(K, rkdEnd(K, q), N0, N1, u, v, q ? x - K.w : -x, shade(c, 0.95), [], K.big && N1 - N0 > 1.4 ? "plain" : o.k ?? "stone", K.big || (q ? K.w - x < 0.05 : x < 0.05)); }
    if (T && i < m - 1) sbFlat(K.F, a, z, -N1, -N0, v, shade(c, 1.1));
  }
  const e = T, g = 0.137; if (cap) rkdBox(K, p0 + e - g, p1 - e + g, rkdOut(K, y1, n0) + e - g, n1 - (n1 - n0 > 1.6 ? e : 0) + g, y1, y1 + cap, K.ledge, "fblrtu"); else sbFlat(K.F, p0 + e, p1 - e, -n1, -(n0 + e), y1, shade(c, 1.1));
  if (o.pots) rkdFine(K, () => { const m = (p0 + p1) / 2, r = (n0 + n1) / 2; for (const x of p1 - p0 > 1.5 ? [-0.4, 0.4] : [0]) rkdBox(K, m + x - 0.16, m + x + 0.16, r - 0.16, r + 0.16, y1 + cap, y1 + cap + 0.4, 0x8a4a34, "fblrt", 0x2a211c); });
}
// A chimney in the house, which has the shape of one that stands on the ground and comes into sight at the walls' top, `from`. (Under that it would stand behind the end wall's window.)
const rkdChimney = (K: RkdKit, p: number, w: number, n0: number, n1: number, y1: number, from: number, o: { taper?: number; c?: number } = {}) => rkdPier(K, p - w / 2, p + w / 2, n0, n1, SB_G, y1, { ...o, from, pots: true });
// Upright timbers, clear of the way to the door.
function rkdPosts(K: RkdKit, ps: readonly number[], n: number, y0: number, y1: number, th: number, c: number, base = 0) {
  n = Math.max(n, -K.room); for (const q of ps) { const p = Math.max(th / 2 + 0.02, Math.min(K.w - th / 2 - 0.02, q)), g = K.lane + 0.16 + (base ? th / 2 + 0.17 : th / 2); if (Math.abs(p - K.pd) < g && y0 < K.ky) continue; if (base) rkdBox(K, p - th / 2 - 0.17, p + th / 2 + 0.17, n - 0.1, n + th + 0.2, y0, y0 + base, K.stone, "ft"); if (base) rkdFine(K, () => rkdBox(K, p - th / 2 - 0.17, p + th / 2 + 0.17, n - 0.1, n + th + 0.2, y0, y0 + base, K.stone, "lrb")); rkdBox(K, p - th / 2, p + th / 2, n, n + th, y0 + base, y1, c, "f"); rkdFine(K, () => rkdBox(K, p - th / 2, p + th / 2, n, n + th, y0 + base, y1, c, "lrb")); }
}
// A rail along n from p0 to p1.
function rkdRail(K: RkdKit, p0: number, p1: number, n: number, y: number, c: number) {
  if (p1 - p0 < 0.4) return; rkdBox(K, p0, p1, n, n + 0.08, y + 0.82, y + 0.94, c, "fb"); rkdFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 1.6 : 1), 1, 12); for (let i = 0; i <= m; i++) { const p = p0 + (p1 - p0 - 0.08) * i / m; sbQ(K.F, p, p + 0.08, -n - 0.034, y, y + 0.82, c); } });
}
// A square bar between two points of the plane n in front.
function rkdBar(K: RkdKit, a: readonly [number, number], z: readonly [number, number], n: number, th: number, c: number) {
  const l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1, u = -(z[1] - a[1]) / l * th / 2, v = (z[0] - a[0]) / l * th / 2, P = (q: readonly [number, number], k: number, e: number): SbP3 => [q[0] + u * k, -n - e, q[1] + v * k];
  sbSlope(K.F, P(a, 1, 0), P(z, 1, 0), P(z, -1, 0), P(a, -1, 0), [0, 1, 0], c); const k = v > 0 ? -1 : 1; sbSlope(K.F, P(a, k, 0), P(z, k, 0), P(z, k, th), P(a, k, th), [u * k, 0, v * k], shade(c, 0.66));
}

// ---- pitched roofs -------------------------------------------------------------------------------------
interface RkdRoof { at?: number; eave?: number; fo?: number; bo?: number; th?: number; c?: number; edge?: number; end?: number; endK?: RkdSkin; truss?: number | null; glass?: boolean; seams?: boolean; closed?: boolean; hip?: number; flush?: boolean }   // (hip: its back slopes too, down to eaves that much farther back. flush: its eaves stay within the house at the lot's ends.)
// A gable whose ridge runs back from the street, over p0..p1 and n0..n1, its walls' tops at y and its ridge `rise` higher at the share `at` of its width. Its eaves pass its walls by `eave` and its front by `fo`.
// Its end is a wall, or glass under the slopes, and `truss` puts timbers in the plane of its edge.
function rkdGableN(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, o: RkdRoof = {}) {
  const m = p0 + (p1 - p0) * (o.at ?? 0.5), c = o.c ?? K.b.roof, edge = o.edge ?? K.wood, th = o.th ?? 0.22, e = o.eave ?? 0.5, f = rkdOut(K, y - 0.3, n0 - (o.fo ?? 0.6)), g = Math.min(n1 + (o.bo ?? 0.25), K.rear), u = o.flush ? 1 : y - 0.3, a = rkdLo(K, p0 - e, u), z = rkdHi(K, p1 + e, u), G = g + (o.hip ?? 0), ya = y - (p0 - a) * rise / (m - p0), yz = y - (z - p1) * rise / (p1 - m), top = y + rise;
  rkdPlate(K, [[m, f, top], [m, g, top], [a, G, ya], [a, f, ya]], th, c, edge, o.hip ? "01" : "0", o.seams ?? "rows"); rkdPlate(K, [[m, f, top], [m, g, top], [z, G, yz], [z, f, yz]], th, shade(c, 0.94), edge, o.hip ? "01" : "0", o.seams ?? "rows"); if (o.hip) sbTri(K.F, [a, -G, ya + th], [z, -G, yz + th], [m, -g, top + th], [0, -1, 1], shade(c, 0.9));
  const end = o.end ?? K.wood; if (o.closed === false) return;
  if (!o.hip) { const q = n1 + rkdInset(K, "b", n1, p0, p1, y, top); sbTri(K.F, [p0, -q, y], [p1, -q, y], [m, -q, top], [0, -1, 0], shade(end, 0.94)); }
  if (o.glass) rkdPanes(K, [[p0, n0, y, ya < y ? y : y + 0.01], [m, n0, y, top - 0.02], [p1, n0, y, y + 0.01]], K.bar); else {
    sbTri(K.F, [p0, -n0, y], [p1, -n0, y], [m, -n0, top], [0, 1, 0], end);
    rkdFine(K, () => { const n = o.endK === "stone" ? 0 : sbRound((p1 - p0) / 0.72, 2, 14); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n, h = rise * (p < m ? (p - p0) / (m - p0) : (p1 - p) / (p1 - m)); if (h > 0.35) sbQ(K.F, p - 0.025, p + 0.025, -n0 + 0.014, y, y + h - 0.06, shade(end, 0.78)); } if (o.endK === "stone") for (const q of K.beds) if (q.y0 > y && q.y1 < top - 0.3) { const k = 1 - (q.y1 - y) / rise; sbQ(K.F, m - (m - p0) * k, m + (p1 - m) * k, -n0 + 0.03, q.y0 + 0.1, q.y1, shade(end, q.tone)); } });
  }
  if (o.truss !== null && o.truss !== undefined) { const t = o.truss, N = f + 0.12, w = 0.2, L: [number, number] = [p0, y + 0.08], Q: [number, number] = [p1, y + 0.08]; rkdBar(K, L, Q, N, w, t); rkdFine(K, () => { rkdBar(K, [m, y + 0.1], [m, top - 0.05], N + 0.02, w, t); rkdBar(K, [p0 + (m - p0) * 0.42, y + 0.1], [m, y + rise * 0.6], N + 0.04, w * 0.85, t); rkdBar(K, [p1 - (p1 - m) * 0.42, y + 0.1], [m, y + rise * 0.6], N + 0.04, w * 0.85, t); }); }
}
// A gable whose ridge runs along the street, `at` its share of the depth from the front. `cast` breaks its front slope flatter over the last stretch, as a sweeping eave.
function rkdGableP(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, o: RkdRoof & { cast?: number } = {}) {
  const m = n0 + (n1 - n0) * (o.at ?? 0.5), c = o.c ?? K.b.roof, edge = o.edge ?? K.wood, th = o.th ?? 0.22, e = o.eave ?? 0.35, top = y + rise, fall = rise / (m - n0), g0 = o.cast ? fall * 0.5 : fall, f = rkdOut(K, y - 0.4, n0 - Math.min(o.fo ?? 0.6, 0.5 / g0)), g = Math.min(n1 + (o.bo ?? 0.35), K.rear), a = rkdLo(K, p0 - e), z = rkdHi(K, p1 + e), end = o.end ?? K.wood, yf = y - (n0 - f) * g0, k0 = n0 + (o.cast ?? 0), yk = y + (o.cast ?? 0) * g0;
  if (o.cast) { rkdPlate(K, [[a, m, top], [z, m, top], [z, k0, yk], [a, k0, yk]], th, c, edge, "02", "rows"); rkdPlate(K, [[a, k0, yk], [z, k0, yk], [z, f, yf], [a, f, yf]], th, shade(c, 1.06), edge, "0"); }
  else rkdPlate(K, [[a, m, top], [z, m, top], [z, f, yf], [a, f, yf]], th, c, edge, "0", o.seams ?? "rows");
  rkdPlate(K, [[a, m, top], [z, m, top], [z, g, y - (g - n1) * rise / (n1 - m)], [a, g, y - (g - n1) * rise / (n1 - m)]], th, shade(c, 0.92), edge, "0", o.seams ?? "rows");
  if (o.closed !== false) for (const [q, k] of [[p0, -1], [p1, 1]] as const) { const p = q + rkdInset(K, k < 0 ? "l" : "r", q, n0, n1, y, top); sbTri(K.F, [p, -n0, y], [p, -n1, y], [p, -m, top], [k, 0, 0], end); if (o.cast) sbTri(K.F, [p, -n0, y], [p, -k0, yk], [p, -m, top], [k, 0, 0], end); }
}
// A hipped roof over p0..p1 and n0..n1, whose eaves pass it by `e` all round.
function rkdHip(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, e: number, c = K.b.roof, edge = K.wood) {
  const F = K.F, a = rkdLo(K, p0 - e, y), z = rkdHi(K, p1 + e, y), f = rkdOut(K, y, n0 - e), g = Math.min(n1 + e, K.rear), r = Math.min(z - a, g - f) / 2 - 0.001, t = 0.2, A: SbP3 = [a + r, -(f + r), y + t + rise], B: SbP3 = [z - r, -(f + r), y + t + rise], C: SbP3 = [z - r, -(g - r), y + t + rise], D: SbP3 = [a + r, -(g - r), y + t + rise]; rkdTop(K, y + rise);
  sbSlope(F, [a, -f, y + t], [z, -f, y + t], B, A, [0, 1, 1], c); sbSlope(F, [a, -g, y + t], [z, -g, y + t], C, D, [0, -1, 1], shade(c, 0.94)); sbSlope(F, [a, -f, y + t], A, D, [a, -g, y + t], [-1, 0, 1], shade(c, 0.97)); sbSlope(F, [z, -f, y + t], B, C, [z, -g, y + t], [1, 0, 1], shade(c, 0.97));
  rkdBox(K, a, z, f, g, y, y + t, edge, "fblru");
}
// Glass across the front between a flat foot and a bent top: points [p, n, foot, top]. What is square of it is the glass tile, and what is under the slope is plain panes, a third of which shine after dark. It has bars every 1.3 m or so.
function rkdPanes(K: RkdKit, L: readonly (readonly [p: number, n: number, y0: number, y1: number])[], c: number) {
  const F = K.F; for (let j = 1; j < L.length; j++) {
    const [a, na, ua, va] = L[j - 1], [z, nz, uz, vz] = L[j], n = sbRound(Math.hypot(z - a, nz - na) / 1.35, 1, 5), h: SbP3 = [nz - na, z - a, 0], l = Math.hypot(h[0], h[1]) || 1, low = Math.min(va, vz), square = ua === uz && low - ua > 0.8, foot = square ? low : ua, P = (u: number, top: boolean, e = 0, y0 = ua): SbP3 => [a + (z - a) * u + h[0] / l * e, -(na + (nz - na) * u) + h[1] / l * e, top ? va + (vz - va) * u : y0];
    if (square) sbWall(F, a, -na, z, -nz, h[0], h[1], ua, low, 0xffffff, RKD_LIGHT[0], K.cell++ + RKD_LIGHT[1] / 128, (RKD_LIGHT[3] - RKD_LIGHT[1]) / 128, 1 - RKD_LIGHT[4] / 128, (RKD_LIGHT[4] - RKD_LIGHT[2]) / 128);
    if (Math.max(va, vz) - foot > 0.06) for (let i = 0; i < n; i++) { K.s.aux.set(0, 0, hash2(K.b.model, K.cell++, 9, 75) < 0.34 ? RKD_LAMP : -1); const q = [P(i / n, false, 0, foot), P((i + 1) / n, false, 0, foot), P((i + 1) / n, true), P(i / n, true)].map((v) => [...sbPt(F, v[0], v[1]), v[2]]), O = sbPt(F, 0, 0), T = sbPt(F, h[0], h[1]), H: [number, number, number] = [T[0] - O[0], 0, T[1] - O[1]]; for (const [u, v] of [[1, 2], [2, 3]]) K.s.tri(q[0][0], q[0][2], q[0][1], q[u][0], q[u][2], q[u][1], q[v][0], q[v][2], q[v][1], RKD_PANE, H, true); K.s.aux.set(0, 0, -1); }
    rkdFine(K, () => { const w = 0.05 / Math.hypot(z - a, nz - na); for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - w), v = Math.min(1, i / n + w); sbSlope(F, P(u, false, 0.03), P(v, false, 0.03), P(v, true, 0.03), P(u, true, 0.03), h, c); } });
  }
}
// The wall from a flat height up to a slope: across the front at n (k 1) or the back (-1).
function rkdRake(K: RkdKit, p0: number, p1: number, n: number, y0: number, ya: number, yz: number, c: number, k = 1) { sbSlope(K.F, [p0, -n, y0], [p1, -n, y0], [p1, -n, Math.max(y0, yz)], [p0, -n, Math.max(y0, ya)], [0, k, 0], c); }
// The same along the depth, at the end p of the house that looks k ways.
function rkdRakeEnd(K: RkdKit, n0: number, n1: number, p: number, y0: number, ya: number, yz: number, c: number, k: number) { sbSlope(K.F, [p, -n0, y0], [p, -n1, y0], [p, -n1, Math.max(y0, yz)], [p, -n0, Math.max(y0, ya)], [k, 0, 0], c); }
// A dormer on a front slope: its face at n, its foot at y, under a little gable or a flat lid that runs back to `n1`.
function rkdDormer(K: RkdKit, p: number, w: number, n: number, n1: number, y: number, h: number, c: number, gable: boolean) {
  rkdBox(K, p - w / 2, p + w / 2, n, n1, y, y + h, c, "flr"); rkdGlass(K, K.F, p - w / 2 + 0.16, p + w / 2 - 0.16, -n + 0.02, y + 0.45, y + h - 0.12, K.b.trim, 0.8);
  if (gable) rkdGableN(K, p - w / 2, p + w / 2, n, n1, y + h, w * 0.4, { eave: 0.2, fo: 0.3, bo: 0, th: 0.14, end: c }); else rkdPlate(K, [[p - w / 2 - 0.2, n1 + 0.4, y + h + 0.42], [p + w / 2 + 0.2, n1 + 0.4, y + h + 0.42], [p + w / 2 + 0.2, n - 0.35, y + h], [p - w / 2 - 0.2, n - 0.35, y + h]], 0.16, K.b.roof, K.wood, "0");
}
// A big rock at (p, n), rp by rn m to a side and h tall: six faces in two rows under a broken top. 30 triangles. A tall one is a second rock on the first. It keeps in the lot and clear of the way to the door.
function rkdBoulder(K: RkdKit, p: number, n: number, rp: number, rn: number, h: number, seed: number, y = SB_G - 0.05) {
  rp = Math.max(rp, Math.min(h * 0.29, K.w * 0.16)); p = Math.max(rp + 0.03, Math.min(K.w - rp - 0.03, p)); n = Math.max(rn - K.room, n); if (y < 1 && n - rn < K.N && Math.abs(p - K.pd) < rp + K.lane + 0.14) { const g = rp + K.lane + 0.16; p = K.pd - g > rp ? K.pd - g : K.pd + g; if (p + rp > K.w) return; }
  if (h > 2.1 * rp) { const k = 0.6 + 0.08 * hash2(seed, 1, 2, 0x77); rkdRock(K, p, n, rp, rn, h * k, seed, y); rkdRock(K, p + (p < K.w / 2 ? 0.16 : -0.16) * rp, n + 0.1, rp * 0.84, rn * 0.86, h * (1 - k) + 0.25, seed + 7, y + h * k - 0.25); } else rkdRock(K, p, n, rp, rn, h, seed, y);
}
function rkdRock(K: RkdKit, p: number, n: number, rp: number, rn: number, h: number, seed: number, y: number) {
  const m = 6, r = (i: number, k: number) => hash2(i % m, seed, k, 0x77), P = (i: number, j: number): SbP3 => { const a = (i + 0.5 * r(i, 1)) / m * Math.PI * 2, q = [0.88, 1, 0.76][j] - 0.16 * r(i, 2 + j), sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.5; return [p + Math.cos(a) * rp * Math.min(1, q * sq), -n + Math.sin(a) * rn * Math.min(1, q * sq), y + h * [0, 0.4 + 0.22 * r(i, 6), 0.84 + 0.14 * r(i, 7)][j]]; }, top: SbP3 = [p + rp * 0.1, -n, y + h]; rkdTop(K, y + h);
  for (let i = 0; i < m; i++) { const a = (i + 0.7) / m * Math.PI * 2, f: SbP3 = [Math.cos(a), Math.sin(a), 0.2], c = shade(RKD_ROCK, 0.84 + 0.28 * r(i, 8)); sbSlope(K.F, P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1), f, shade(c, 0.86)); sbSlope(K.F, P(i, 1), P(i + 1, 1), P(i + 1, 2), P(i, 2), f, c); sbTri(K.F, P(i, 2), P(i + 1, 2), top, [0, 0, 1], shade(c, 1.12)); }
}
// The front door with its steps, path and a shaded lamp beside it.
function rkdDoor(K: RkdKit, wall: number, frame = K.b.year < 1950 ? K.b.trim : K.dark) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, 0xd8cebc, 0.4);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: frame, wall: shade(wall, 0.8), headC: K.ledge }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    if (b.n0 > 0.1) rkdFine(K, () => sbFlat(F, K.pd - E.lane, K.pd + E.lane, -K.N, b.n0 - 0.05, SB_G + 0.022, stone));
  }
  rkdFine(K, () => { const t = K.q0 - 0.2, o = -K.N; if (t < 0.25) return; sbQ(F, t - 0.09, t + 0.09, o + 0.05, SB_G + 1.75, SB_G + 2.08, 0xffd9a0, RKD_LAMP); rkdBox(K, t - 0.14, t + 0.14, -o - 0.2, -o, SB_G + 2.08, SB_G + 2.15, K.dark, "fltru"); });
}
// Small stones and plants at the foot of the long run, where the yard has room.
function rkdYard(K: RkdKit, seed: number) { const { b } = K; if (b.n0 < 1.1 || K.q0 < 2) return; rkdFine(K, () => { const p = 0.7 + (K.q0 - 1.9) * K.M(70 + seed); rkdPlants(K, Math.max(0.3, p - 0.6), Math.min(K.q0 - 0.4, p + 1.4), -b.n0 * 0.45, SB_G - 0.02, 1.1); }); }

// ---- ledge houses ----------------------------------------------------------------------------------------
// Shelves of stone over glass on a stone core. The eleven designs differ in massing: see the comment at each.
const RKD_LEDGES = 11;
const rkdLedgeHouse: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { M, w, d, N, q0 } = K, kind = K.Mi(0, RKD_LEDGES), f = b.floors, c = K.stone, x = (t: number) => w * t, st = (i: number) => rkdFloor(K, i), ce = (i: number) => rkdCeil(K, i), T = RKD_TH, reach = -Math.min(1.15, K.room + 0.5), y1 = K.y1;
  const lit = (n: number) => ({ glow: n, twice: true });
  if (kind === 0) {   // Shelves that slide to the left and to the right by turns, with a lantern of glass on top and one pier through them all.
    rkdMass(K, 0, w, N, d, SB_G, y1, c, { fr: "sgggsggs" }); rkdSlab(K, 0, w, reach, d, y1, T, lit(N)); let a = 0, z = w, n0 = 0;
    for (let i = 1; i <= f; i++) { const last = i === f, h = last ? 1.15 : RKD_FH - T, l = i % 2 === 1; n0 = 0.7 + 0.9 * (i - 1); a = l ? 0 : x(0.2); z = l ? x(0.72) : w; if (last) { a += l ? 0.8 : 0.4; z -= l ? 0.4 : 0.8; } rkdMass(K, a, z, n0, d - 0.8, st(i), st(i) + h, last ? K.wood : c, { fr: last ? "gggggg" : l ? "gggsw" : "wsggg", k: last ? "plain" : "stone", sd: last ? "sggggs" : undefined }); rkdSlab(K, a - (l ? 0.2 : 1.5), z + (l ? 1.5 : 0.2), n0 - 1.5, d, st(i) + h, last ? 0.4 : T, { glow: n0, twice: !last }); }
    rkdPier(K, x(0.24) + 0.02, x(0.24) + 1.3, -0.35, 1.7, SB_G, ce(f - 1) + T + 1.15 + 1.5);
  } else if (kind === 1) {   // A low shelf over the door that runs under a high one, and a great chimney where they meet.
    const m = Math.min(q0 - 0.35, x(0.6)), h = ce(f - 1) + (f === 1 ? 1.15 : 0.35);
    rkdMass(K, m, w, N, d, SB_G, y1, c, { fr: "swsgs" }); rkdMass(K, 0, m, N, d, SB_G, y1, c, { fr: "gggggs", parts: "fbl" }); if (f > 1) rkdMass(K, 0, m, 0, d, y1 + T, h, c, { fr: f > 2 ? "wswsw" : "ggpps" }); else rkdMass(K, 0, m, N, d, y1 + T, h, K.wood, { fr: "ggggg", k: "plain", sd: "sgggs" });
    rkdSlab(K, m - 1.6, w, reach, d, y1, T, lit(N)); rkdSlab(K, 0, m, Math.max(reach, -0.5), d, y1, T, { c: shade(K.ledge, 0.9), glow: N, roof: "none" }); rkdSlab(K, 0, m + 1.4, reach - 0.3, d, h, T + 0.1, lit(f > 1 ? 0 : N)); rkdPier(K, m - 1.5, m + 0.2, -0.3, 1.8, SB_G, h + 1.9, { taper: 0.12 });
  } else if (kind === 2) {   // Terraces: each storey stands back on the roof of the last, behind a planted edge.
    const step = Math.min(2.5, (d - N - 4) / Math.max(1, f)); rkdMass(K, 0, w, N, d, SB_G, y1, c, { fr: "swsgggs" }); rkdSlab(K, 0, w, reach, d, y1, T + 0.24, { ...lit(N), roof: "green" });
    for (let i = 1; i <= f; i++) { const last = i === f, n = N * 0.4 + step * i, a = i % 2 ? 0 : 0, z = w - 1.3 * i, h = last ? 1.3 : RKD_FH - T; rkdMass(K, a, z, n, d, st(i) + 0.22, st(i) + 0.22 + h, last ? K.wood : c, { fr: last ? "gggggg" : "gggsggs", k: last ? "plain" : "stone", sd: last ? "sggs" : undefined }); rkdSlab(K, a, z + 0.7, n - 1.2, d, st(i) + 0.22 + h, T, { glow: n, roof: last ? "gravel" : "green" }); }
    rkdPier(K, w - 1.9 - 1.3 * (f - 1), w - 0.4 - 1.3 * (f - 1), d - 3.4, d - 1.6, y1, ce(f - 1) + 3.3);
  } else if (kind === 3) {   // A heavy box of stone that reaches out over the porch, on one stepped pier.
    const z = Math.max(4.2, Math.min(q0 + 0.5, x(0.68))), h = f === 1 ? 2.1 : RKD_FH + 0.1, o = -Math.min(1.35, K.room + 0.8);
    rkdMass(K, 0, w, Math.max(N, 0), d, SB_G, y1, shade(c, 0.94), { fr: "ggggsw" }); rkdMass(K, 0, z, o, d, y1, y1 + h, c, { fr: f === 1 ? "shhhs" : "sppps", sd: f === 1 ? "shhhhs" : "swsppps" }); sbFlat(K.F, 0.02, z, -(N + 0.1), -rkdOut(K, y1, o), y1, shade(c, 0.6), -1); rkdGlow(K, 0.4, z - 0.4, o + 0.5, N - 0.02, y1 - 0.012); rkdSlab(K, 0, z, o - 0.25, d, y1 + h, 0.3, { roof: "green" });
    rkdSlab(K, z, w, reach, d, y1, T, lit(N)); if (f > 2) { rkdMass(K, z - 2.4, w - 0.5, 2.6, d, y1 + h + 0.3, y1 + h + 2.6, K.wood, { fr: "ggggs", k: "boards" }); rkdMass(K, z, w - 0.5, 2.6, d, y1 + T, y1 + h + 0.3, c, { fr: "sws" }); rkdSlab(K, z - 3.4, w, 1.3, d, y1 + h + 2.6, T, { glow: 2.6 }); }
    rkdPier(K, 0.35, 1.75, -Math.min(0.95, K.room), 0.5, SB_G, y1, { cap: 0, taper: 0.14 }); rkdPier(K, z + 0.1, z + 1.3, 1.6, 3.2, f > 1 && f < 3 ? y1 : y1, y1 + h + (f > 2 ? 4 : 1.5));
  } else if (kind === 4) {   // A long low shelf, and across it a narrow hall of glass that points at the street.
    const a = Math.max(0.5, Math.min(q0 - 4.6, x(0.22))), z = Math.min(a + 4 + M(3), q0 - 0.25), h = f === 1 ? y1 + 1.5 : ce(f - 1), o = -Math.min(1.1, K.room);
    rkdMass(K, 0, w, N, d, SB_G, y1, c, { fr: "wssssssgs" }); rkdSlab(K, 0, w, Math.max(-0.7, reach), d, y1, T, lit(N)); rkdMass(K, a, z, o, d - 0.6, SB_G, y1, c, { fr: "gggg", parts: "flr" }); rkdMass(K, a, z, o, d - 0.6, y1, h, c, { fr: f > 2 ? "gggg" : "gggg", sd: "s" }); if (f > 2) rkdSlab(K, a - 0.4, z + 0.4, o - 0.9, 3, ce(1) - 0.2, 0.3, { roof: "none" });
    if (f > 1) { rkdMass(K, z, w, 2, d, y1 + T, ce(1) - 0.5, c, { fr: "gggsw" }); rkdSlab(K, z, w, 1, d, ce(1) - 0.5, T, { glow: 2 }); } rkdSlab(K, a - 0.7, z + 0.9, o - 0.85, d, h, T + 0.12, lit(o)); rkdPier(K, z - 0.1, z + 1.1, 2.4, 4, y1, h + 1.7);
  } else if (kind === 5) {   // A cliff: one tall wall of stone at the end, with a slot in it, and shelves of unlike depth that start from it.
    const m = Math.max(2.3, Math.min(3.4, q0 - 1)), t = ce(f - 1) + T + 1.9; rkdMass(K, m, w, N, d, SB_G, y1, c, { fr: "ggggsw" }); rkdSlab(K, m, w, reach - 0.15, d, y1, T, lit(N));
    for (let i = 1; i < f; i++) { rkdMass(K, m, w - 1.7 * (i - 1), 0.4 + i * 0.7, d, st(i), ce(i), c, { fr: i % 2 ? "ggggpp" : "wsgg" }); sbFlat(K.F, w - 1.7 * i, w - 1.7 * (i - 1), -d, -0.4 - i * 0.7, ce(i), shade(c, 1.05)); rkdSlab(K, m, w - 1.7 * i, i % 2 ? 0.9 : -0.5, d, ce(i), T, { glow: 0.4 + i * 0.7 }); }
    rkdMass(K, m, m + (w - m) * 0.55, 2.4, d - 1, ce(f - 1) + T, ce(f - 1) + T + 0.95, K.wood, { fr: "gggg", k: "plain" }); rkdSlab(K, m, m + (w - m) * 0.68, 1.2, d, ce(f - 1) + T + 0.95, 0.36, { glow: 2.4 });
    const F0 = -Math.min(0.75, K.room); rkdMass(K, 0, m, F0, d - 0.03, SB_G, t, c, { fr: "sis", sd: "ssiss", top: shade(c, 1.1) }); rkdBox(K, 0, m + 0.16, F0 - 0.16, d, t, t + 0.24, K.ledge, "fblrtu");
  } else if (kind === 6) {   // A broad stepped tower with a wing under its own shelf to each side, one higher than the other.
    const m = Math.max(2.4, q0 * 0.5), tw = Math.min(2.6, w * 0.24), a = m - tw / 2, z = m + tw / 2, hi = y1 + 0.95, fl = Math.max(1, f - 1);
    rkdMass(K, 0, a, N, d, SB_G, hi, c, { fr: "ggg", parts: "fbl" }); rkdSlab(K, 0, a, reach - 0.2, d, hi, T, lit(N)); rkdMass(K, z, w, N, d, SB_G, y1, c, { fr: "ggsws", parts: "fbr" }); rkdSlab(K, z, w, reach, d, y1, T, lit(N));
    rkdMass(K, a, z, N, d, SB_G, hi, c, { parts: "fbr", top: K.ledge });
    for (let i = 1; i < f; i++) { if (i < fl + 1) { rkdMass(K, z, w - 1.4 * (i - 1), 1.2 * i, d, st(i), ce(i), c, { fr: i % 2 ? "gggsw" : "wsg" }); sbFlat(K.F, w - 1.4 * i, w - 1.4 * (i - 1), -d, -1.2 * i, ce(i), shade(c, 1.05)); rkdSlab(K, z, w - 1.4 * i, 1.2 * i - 1, d, ce(i), T, { glow: 1.2 * i }); } if (f > 2 && i === 1) { rkdMass(K, 0, a, 1.4, d, hi + T, hi + T + 2.4, c, { fr: "sws" }); rkdSlab(K, 0, a, 0.2, d, hi + T + 2.4, T, { glow: 1.4 }); } }
    rkdPier(K, a, z, -Math.min(0.7, K.room), 3.2, SB_G, ce(f - 1) + 2.4, { taper: 0.26, cap: 0.28 });
  } else if (kind === 7) {   // Two wings about a court, whose shelf runs on over it as open beams.
    const a = Math.max(2.6, q0 * 0.62), z = Math.max(a + 1, q0 - 0.3), back = N + 2.6, h = f === 1 ? y1 + 0.8 : ce(f - 1);
    rkdMass(K, 0, a, N, d, SB_G, y1, c, { fr: "gggs", sd: "sggsws" }); rkdMass(K, 0, a, Math.min(N, 0.3), d, y1, h, f === 1 ? c : K.wood, { fr: f === 1 ? "hhhh" : f > 2 ? "wsws" : "sgg", k: f === 1 ? "stone" : "boards" }); if (f > 1) rkdBox(K, 0, a, -0.3, d, y1 - 0.05, y1 + 0.35, K.ledge, "flru"); rkdMass(K, z, w, N, d, SB_G, y1, c, { fr: "sws", sd: "swsggs" }); rkdMass(K, a, z, back, d, SB_G, y1, K.wood, { fr: "gggg", k: "plain", parts: "fb" });
    rkdSlab(K, 0, a + 0.9, reach - 0.2, d, h, T + 0.1, lit(Math.min(N, 0.3))); rkdSlab(K, z, w, reach, d, y1, T, lit(N)); rkdSlab(K, a, z, back - 0.7, d, y1, T, { glow: back });
    const o = rkdOut(K, y1, reach); rkdBox(K, a, z, o, o + 0.4, y1, y1 + T, K.ledge, "fbtu"); const n = sbRound((z - a) / 0.7, 1, 6); rkdFine(K, () => { for (let i = 0; i < n; i++) { const p = a + (z - a) * (i + 0.5) / n; rkdBox(K, p - 0.09, p + 0.09, o + 0.4, back - 0.7, y1 + 0.12, y1 + T - 0.06, K.wood, "lrtu"); } }); rkdBoulder(K, (a + z) / 2, N + 1.4, 0.55, 0.45, 0.8, b.model); rkdPier(K, a - 0.1, a + 1, 2.7, 4.4, y1, h + 1.8);
  } else if (kind === 8) {   // Shelves like a stair along the street, the highest at the far end and the lowest over the door.
    const n = w > 11 ? 3 : 2, cut = n > 2 ? [0, q0 * 0.46, q0 - 0.25, w] : [0, Math.max(3, q0 - 0.25), w], clear = (fr: string, a: number, z: number) => rkdBlank(fr, a, z, [[cut[1] - 1.3, cut[1] - 0.05]]);
    for (let i = n - 1; i >= 0; i--) { const k = n - 1 - i, l = Math.min(f - 1, k), h = ce(l) + (f === 1 ? 0.85 * k : k > l ? 0.9 : 0), a = cut[i], z = cut[i + 1], o = N + (i === n - 1 ? 0 : 0), up = -0.25 * k; rkdMass(K, a, z, o, d, SB_G, l ? y1 : h, c, { fr: k === 0 ? "sws" : clear(k === 1 ? "gggg" : "sggg", a, z), parts: i ? "fbr" : "fblr" }); for (let j = 1; j <= l; j++) { rkdBox(K, a, z - (i < n - 1 ? 0.03 : 0), Math.max(-0.6, up - 0.5), d, ce(j - 1), st(j), K.ledge, "fblrtu"); rkdMass(K, a, z, 0, d, st(j), j === l ? h : ce(j), c, { fr: clear(j % 2 ? "ggsw" : "sggg", a, z) }); } rkdSlab(K, a - 0.02, z + (i === n - 1 ? 0 : 1.1), reach + up, d, h, T, lit(l ? 0 : N)); }
    rkdPier(K, cut[1] - 1.3, cut[1] - 0.05, -0.3, 1.5, SB_G, ce(f - 1) + (f === 1 ? 0.85 * (n - 1) : n > f ? 0.9 : 0) + 1.7);
  } else if (kind === 9) {   // One great roof of stone afloat on a band of glass, over walls that lean in, on two stout piers.
    const h = f === 1 ? y1 : ce(f - 1); for (let i = 0; i < f; i++) rkdMass(K, 0, w, i ? 0.35 : N, d, i ? st(i) - T : SB_G, i ? ce(i) : y1, c, { fr: i ? "swswsws" : "sggswws" });
    if (f > 1 && N < 0.34) sbFlat(K.F, 0, w, -0.36, -N, y1, K.ledge); rkdMass(K, 0.25, w - 0.25, Math.max(0.6, N), d - 0.4, h, h + 0.95, K.wood, { fr: "gggggggg", k: "plain", sd: "gggggg" }); sbFlat(K.F, 0, w, -d, -(f > 1 ? 0.35 : N), h, shade(K.ledge, 1)); rkdSlab(K, 0, w, reach - 0.35, K.rear, h + 0.95, 0.82, lit(Math.max(0.6, N)));
    const o = -Math.min(0.85, K.room), W = Math.min(1.9, w * 0.18); rkdPier(K, 0.05, W, o, 1.1, SB_G, h + 0.95, { cap: 0, taper: 0.2 }); rkdPier(K, w - W, w - 0.05, o, 1.1, SB_G, h + 0.95, { cap: 0, taper: 0.2 }); if (M(4) < 0.6) rkdPier(K, x(0.4), x(0.4) + 1.7, d * 0.5, d * 0.5 + 1.5, h + 1.6, h + 3.1); 
  } else {   // A low shelf in front and a high one behind, light between them all along, and a chimney at each end of unlike height.
    const n = N + Math.min(3.4, d * 0.3), h = f === 1 ? y1 + T + 1.5 : ce(f - 1) + 0.4, W = 1.35; rkdMass(K, 0, w, N, d, SB_G, y1, c, { fr: rkdBlank("ggsggsw", 0, w, [[0.4, 1.6]]) }); rkdSlab(K, 0, w, reach, d, y1, T, { ...lit(N), roof: f > 1 ? "green" : "gravel" });
    if (f > 2) { rkdMass(K, 0, w, n - 0.9, d, st(1), ce(1), c, { fr: "wswsggg" }); rkdSlab(K, 0, w, n - 2.1, d, ce(1), T, { glow: n - 0.9 }); rkdMass(K, 0.8, w - 0.8, n + 0.4, d, st(2), h, c, { fr: "gggggg" }); } else rkdMass(K, 0.8, w - 0.8, n, d, y1 + T, h, c, { fr: f === 1 ? "ggggggg" : "ggsgggs", sd: "sggs" });
    rkdSlab(K, 0.1, w - 0.1, n - 1.7, d, h, T + 0.12, lit(n)); rkdPier(K, 0.3, 0.3 + W, -0.3, 1.5, SB_G, h + 0.9, { taper: 0.1 }); rkdPier(K, w - 2.5, w - 1.1, n + 1, n + 2.4, y1, h + 2.1);
  }
  rkdDoor(K, c); rkdYard(K, 1);
};

// ---- prow houses -----------------------------------------------------------------------------------------
// Glass that comes to a point under a roof that does. A **prow** is the walls from (p0, nb) to a point (pt, nt) and back to (p1, nb), over a low stone foot.
function rkdProwWall(K: RkdKit, p0: number, p1: number, nb: number, pt: number, nt: number, ya: number, yt: number, yz: number, foot = 0.55) {
  const y = SB_G + foot, F = K.F; for (const [a, na, z, nz] of [[p0, nb, pt, nt], [pt, nt, p1, nb]]) { sbSlope(F, [a, -na, SB_G], [z, -nz, SB_G], [z, -nz, y], [a, -na, y], [nz - na, z - a, 0], K.stone); rkdFine(K, () => sbSlope(F, [a, -na + 0.12, y], [z, -nz + 0.14, y], [z, -nz - 0.1, y], [a, -na - 0.1, y], [0, 0, 1], K.ledge)); }
  rkdPanes(K, [[p0, nb, y, ya], [pt, nt, y, yt], [p1, nb, y, yz]], K.bar);
  rkdFine(K, () => { const v = Math.min(ya, yz) - 0.15; for (const [a, na, z, nz] of [[p0, nb, pt, nt], [pt, nt, p1, nb]]) { const l = Math.hypot(z - a, nz - na), hp = (nz - na) / l * 0.05, hn = (z - a) / l * 0.05; sbSlope(F, [a + hp, -na + hn, v - 0.16], [z + hp, -nz + hn, v - 0.16], [z + hp, -nz + hn, v], [a + hp, -na + hn, v], [hp, hn, 0], K.wood); } });
}
const RKD_PROWS = 8;
const rkdProwHouse: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, N, q0 } = K, kind = K.Mi(0, RKD_PROWS), f = b.floors, c = K.stone, y1 = K.y1, T = RKD_TH, wall = b.mat === "wood" ? K.wood : c, skin: RkdSkin = b.mat === "wood" ? "boards" : "stone", roof = b.roof, edge = K.ledge;
  const nb = 1.3 + Math.max(0, N * 0.3), nt = -Math.min(1.1, K.room - 0.45), over = rkdOut(K, 9, nt - 1.05), hall = y1 + (f > 1 ? 2.9 : 1.15), q = q0 - 0.3;   // (the prow's foot line and its point, how far the roof's own point goes, the height of a hall's walls)
  const low = (a: number, z: number, fr = "swsws") => { rkdMass(K, a, z, N, d, SB_G, y1, wall, { fr, k: skin }); rkdSlab(K, a, z, -Math.min(0.9, K.room), d, y1, T, { glow: N, twice: true }); };
  // (A roof of two slopes whose ridge runs out to a point over the prow: its eaves' ends stand at `f0`.)
  const spear = (a: number, m: number, z: number, ya: number, yr: number, yz: number, f0: number, tip: number, back: number, col = roof) => { a = rkdLo(K, a); z = rkdHi(K, z); rkdPlate(K, [[m, tip, yr], [m, back, yr], [a, back, ya], [a, f0, ya]], 0.3, col, edge, "0", true); rkdPlate(K, [[m, tip, yr], [m, back, yr], [z, back, yz], [z, f0, yz]], 0.3, shade(col, 0.94), edge, "0", true); };
  const gable = (a: number, m: number, z: number, y: number, yr: number, n: number, col: number, k: number) => sbTri(K.F, [a, -n, y], [z, -n, y], [m, -n, yr], [0, k, 0], col);
  if (kind === 0) {   // A tall gabled hall with its prow, a wall of stone at each side, and a low wing with the door.
    const m = q / 2, r = q * 0.3 + 0.5; low(q, w, "swsw"); rkdMass(K, 0, q, nb, d, SB_G, hall, wall, { parts: "blr", k: skin }); rkdProwWall(K, 0.5, q - 0.5, nb, m, nt, hall, hall + r - 0.1, hall); gable(0, m, q, hall, hall + r, d, wall, -1); gable(0, m, q, hall, hall + r, nb + 0.01, K.wood, 1);
    for (const [a, z] of [[0, 0.55], [q - 0.55, q]]) rkdPier(K, a, z, Math.max(-0.4, nt + 0.2), nb + 0.4, SB_G, hall, { cap: 0 }); spear(-0.5, m, q + 0.7, hall - 0.3, hall + r, hall - 0.3, 0.1, over, K.rear); rkdPier(K, q + 0.5, q + 1.9, 3.4, 4.9, y1, hall + r + 0.9);
  } else if (kind === 1) {   // One wide low gable over the whole house, the prow under its ridge.
    const m = Math.min(w * 0.44, q * 0.58), r = 1.5 + w * 0.1, e0 = y1 - 0.05, hp = m, a = m - hp * 0.86, z = Math.min(q, m + hp * 0.86), at = (p: number) => e0 + r * (p < m ? p / m : (w - p) / (w - m)); rkdMass(K, 0, w, N, d, SB_G, e0, wall, { k: skin, fr: "ssssssws" }); gable(0, m, w, e0, e0 + r, d, wall, -1); gable(0, m, w, e0, e0 + r, Math.max(0.01, N), K.wood, 1);
    rkdProwWall(K, a, z, N - 0.02, m, nt, at(a) - 0.05, e0 + r - 0.05, at(z) - 0.05); spear(-0.6, m, w + 0.6, e0 - 0.1, e0 + r, e0 - 0.1, -Math.min(0.7, K.room), over, K.rear); rkdChimney(K, z + 0.1 > q - 1.3 ? 0.75 : z + 0.7, 1.4, d * 0.45, d * 0.45 + 1.5, e0 + r + 1, e0);
  } else if (kind === 2) {   // A roof of one slope that climbs to the street and ends in a point.
    const h = hall + 1.5, m = q * 0.62, back = y1 + 0.2; low(q, w, "sggs"); rkdMass(K, 0, q, nb, d, SB_G, back, wall, { parts: "blr", k: skin }); const Y = (n: number) => h + (nb - n) * (h - back) / (d - nb) * 0.9, a = rkdLo(K, -0.5), z = q + 0.8, at = (n: number, tip: number) => back + (Y(tip) - back) * (K.rear - n) / (K.rear - tip);   // (the roof's underside at n on a line back from its edge at `tip`)
    for (const [p, k] of [[0, -1], [q, 1]] as const) rkdRakeEnd(K, nb, d, p, back, at(nb, nb - 0.9), at(d, nb - 0.9), shade(wall, 0.96), k); rkdRake(K, 0, q, d, back, at(d, nb - 0.9), at(d, nb - 0.9), wall, -1); rkdProwWall(K, 0, q, nb, m, nt, at(nb, nb - 0.9), at(nt, over - 0.1), at(nb, nb - 0.9));
    rkdPlate(K, [[a, K.rear, back], [m, K.rear, back], [m, over - 0.1, Y(over)], [a, nb - 0.9, Y(nb - 0.9)]], 0.34, roof, edge, "1", true); rkdPlate(K, [[z, K.rear, back], [m, K.rear, back], [m, over - 0.1, Y(over)], [z, nb - 0.9, Y(nb - 0.9)]], 0.34, shade(roof, 0.96), edge, "1", true); rkdPier(K, q - 0.2, q + 1.2, -0.3, 1.6, y1 - 0.01, h + 1.7);
  } else if (kind === 3) {   // Two slopes that rise outward from a great chimney, with a sharp end to each.
    const m = q * 0.46, h = hall + 1.3, v = hall - 0.5, a = rkdLo(K, -0.4), z = q + 0.7, ha = v + (h + 0.1 - v) * (m - 0.02) / (m - a), hz = v + (h + 0.1 - v) * (q - m) / (z - m); low(q, w, "swgs");   // (ha and hz: the roof's underside over the hall's two sides)
    rkdMass(K, 0, q, nb, d, SB_G, v, wall, { parts: "blr", k: skin }); for (const [p, k, t] of [[0, -1, ha], [q, 1, hz]] as const) sbWall(K.F, p, -nb, p, -d, k, 0, v, t, shade(wall, 0.96)); rkdRake(K, 0, m, d, v, ha, v, wall, -1); rkdRake(K, m, q, d, v, v, hz, wall, -1);
    rkdPanes(K, [[0.02, nt + 0.1, SB_G + 0.5, ha], [m, nb, SB_G + 0.5, v], [q, nt + 0.1, SB_G + 0.5, hz]], K.bar); for (const [a, na, z, nz] of [[0.02, nt + 0.1, m, nb], [m, nb, q, nt + 0.1]]) sbSlope(K.F, [a, -na, SB_G], [z, -nz, SB_G], [z, -nz, SB_G + 0.5], [a, -na, SB_G + 0.5], [nz - na, z - a, 0], c); for (const [p, k, t] of [[0.02, -1, ha], [q, 1, hz]] as const) sbWall(K.F, p, -nt - 0.1, p - k * 0.012, -nb - 0.1, k, 0, SB_G, t, shade(wall, 0.92));
    rkdPlate(K, [[m, 0.2, v], [m, K.rear, v], [a, K.rear, h + 0.1], [a, over, h + 0.1]], 0.32, roof, edge, "0", true); rkdPlate(K, [[m, 0.2, v], [m, K.rear, v], [z, K.rear, h + 0.1], [z, over, h + 0.1]], 0.32, shade(roof, 0.95), edge, "0", true); rkdPier(K, m - 0.75, m + 0.75, -0.1, 1.9, SB_G, h + 1.5, { taper: 0.12 });
  } else if (kind === 4) {   // A long roof along the street, and a prow that breaks through it.
    const y = f > 1 ? y1 + 2.5 : y1, r = Math.min(2.6, d * 0.2), a = q * 0.14, z = q * 0.92, m = (a + z) / 2, top = y + r - 0.05, fr = rkdBlank("wssssswsw", 0, w, [[a, z]]); rkdMass(K, 0, w, N, d, SB_G, y1, wall, { fr, k: skin }); if (f > 1) rkdMass(K, 0, w, 0, d, y1, y, wall, { fr, k: skin }); rkdGableP(K, 0, w, Math.min(N, 0), d, y, r, { c: roof, edge, end: wall, fo: 0.8, th: 0.28, seams: true });
    const e = y - 0.1; rkdMass(K, a, z, -0.02, 3, SB_G, e, c, { parts: "lr" }); rkdProwWall(K, a, z, -0.02, m, nt - 0.1, e, top - 0.05, e); sbTri(K.F, [a, 0.01, e], [z, 0.01, e], [m, 0.01, top], [0, 1, 0], K.wood); spear(a - 0.6, m, z + 0.6, e - 0.35, top, e - 0.35, -Math.min(0.75, K.room), over, d * 0.5); rkdChimney(K, w - 1.1, 1.3, d - 3, d - 1.6, y + r + 1.1, y);
  } else if (kind === 5) {   // Two prows side by side under a roof of two points, the farther one lower.
    const m = q * 0.54, h = hall - 0.1, l = hall - 0.9, r = 1.5; low(q, w); rkdMass(K, 0, q, nb, d, SB_G, l, wall, { parts: "blr", k: skin }); rkdMass(K, 0, m, nb, d, l, h, wall, { parts: "blr", k: skin });
    rkdProwWall(K, 0.02, m, nb, m / 2, nt, h, h + r - 0.05, h); rkdProwWall(K, m, q, nb, (m + q) / 2, nt + 0.5, l, l + r * 0.85, l); gable(0, m / 2, m, h, h + r, d, wall, -1); gable(m, (m + q) / 2, q, l, l + r * 0.85, d, wall, -1);
    spear(-0.3, m / 2, m + 0.25, h - 0.15, h + r, h - 0.15, 0.2, over, K.rear); spear(m, (m + q) / 2, q + 0.5, l - 0.1, l + r * 0.85, l - 0.15, 0.5, over + 0.5, K.rear, shade(roof, 0.92)); rkdPier(K, m - 0.5, m + 0.5, Math.max(-0.2, nt + 0.7), 1.8, SB_G, h + r + 0.9);
  } else if (kind === 6) {   // Two flat shelves cut to a point, one over the other, with glass that follows them.
    const m = q * 0.56, h = hall + 0.2, kite = (y: number, a: number, z: number, tip: number, f0: number, th: number, back: number) => { a = rkdLo(K, a); z = rkdHi(K, z); rkdPlate(K, [[m, tip, y], [m, back, y], [a, back, y], [a, f0, y]], th, lerpColor(roof, 0xb09a80, 0.45), edge, "0"); rkdPlate(K, [[m, tip, y], [m, back, y], [z, back, y], [z, f0, y]], th, lerpColor(roof, 0xb09a80, 0.45), edge, "0"); };
    rkdMass(K, q, w, N, d, SB_G, y1, wall, { fr: "sws", k: skin }); rkdMass(K, 0, q, nb, d, SB_G, y1, wall, { parts: "blr", k: skin }); rkdProwWall(K, 0.02, q, nb, m, nt, y1, y1, y1, 0.4); kite(y1, 0, w, rkdOut(K, y1, nt - 1), N > 0.5 ? 0.2 : -Math.min(0.5, K.room), 0.46, d); rkdGlow(K, q, w - 0.3, 0.3, N, y1 - 0.012);
    rkdMass(K, 0.6, q + 0.4, nb + 0.5, d - 0.8, y1 + T, h, wall, { parts: "blr", k: skin }); rkdPanes(K, [[0.6, nb + 0.5, y1 + T, h], [m, 0.5, y1 + T, h], [q + 0.4, nb + 0.5, y1 + T, h]], K.bar); kite(h, -0.2, q + 1.5, over + 0.5, 0.7, 0.42, d); sbFlat(K.F, 0.4, q + 1, -d + 0.3, -1.4, h + 0.435, lerpColor(roof, 0xb09a80, 0.4)); rkdPier(K, q + 0.45, q + 1.75, 2, 3.7, y1, h + 1.6);
  } else {   // A lopsided gable, its ridge near one end and its long slope down to the door, with a stone chimney at the steep side.
    const m = Math.max(2, q * 0.42), e0 = y1, top = e0 + 2.1 + f * 0.9 + w * 0.04, left = top - 1.5 - f * 0.5, at = (p: number) => (p < m ? left + (top - left) * p / m : top + (e0 - top) * (p - m) / (w - m)); rkdMass(K, 0, w, N, d, SB_G, e0, wall, { k: skin, fr: "ssssssws" }); rkdRake(K, 0, m, d, e0, left, top, wall, -1); rkdRake(K, m, w, d, e0, top, e0, wall, -1); rkdRake(K, 0, m, Math.max(0.01, N), e0, left, top, K.wood); rkdRake(K, m, w, Math.max(0.01, N), e0, top, e0, K.wood); sbWall(K.F, 0, -N, 0, -d, -1, 0, e0, left, shade(wall, 0.96));
    rkdProwWall(K, 1.5, q, N - 0.02, m + 0.5, nt, at(1.5) - 0.05, at(m + 0.5) - 0.02, at(q) - 0.05); spear(0, m, w + 0.4, left, top, e0 - 0.05, -Math.min(0.6, K.room), over, K.rear); rkdPier(K, 0.03, 1.5, -Math.min(0.6, K.room), 1.4, SB_G, top + 1.1, { taper: 0.1 });
  }
  rkdDoor(K, wall); rkdYard(K, 2);
};
// ---- old houses: gables, hips and chimneys --------------------------------------------------------------
// A shed roof over a porch before the front line, from the wall at height y down to posts at its edge. It runs on `into` the house, so that it meets the slope of a roof whose eave is as low. (Under a hip it does not, or its end would come out through the slope.) With an entrance that has a porch of its own there is none.
function rkdPorch(K: RkdKit, p0: number, p1: number, y: number, o: { th?: number; base?: number; c?: number; posts?: number; deep?: number; into?: number } = {}) {
  const out = Math.min(o.deep ?? 1.9, K.room), v = y - 0.36, c = o.c ?? K.wood; if (out < 0.7 || p1 - p0 < 1.4 || K.E?.kind === ENTRY.porch) return false; p0 = Math.max(0.013, p0); p1 = Math.min(K.w - 0.013, p1);
  const m = o.into ?? 1, back = y + 0.36 * m / out; rkdPlate(K, [[p0, m, back], [p1, m, back], [p1, -out, v], [p0, -out, v]], 0.16, shade(K.b.roof, 1.06), c, "0"); const th = o.th ?? 0.16, n = Math.max(1, Math.round((p1 - p0) / (o.posts ?? 2.4)));
  rkdPosts(K, Array.from({ length: n + 1 }, (_, i) => p0 + th / 2 + 0.05 + (p1 - p0 - th - 0.1) * i / n), -out + 0.08, SB_G, v, th, c, o.base ?? 0); rkdFine(K, () => rkdBox(K, p0, p1, -out + 0.04, -out + 0.2, v - 0.2, v, c, "fbu")); return true;
}
// The stone foot of a wall, `e` proud of it and as tall as y. It leaves the entrance clear: there the wall itself, of colour c, comes down to the ground.
function rkdFoot(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, e: number, c: number, k: RkdSkin) {
  const on = Math.abs(n0 - K.N) < 0.01 && K.q1 > p0 && K.q0 < p1, a = Math.max(p0, K.q0), z = Math.min(p1, K.q1); if (!on) { rkdMass(K, p0, p1, n0 - e, n1, SB_G, y, K.stone, { sd: "s" }); return; }
  rkdMass(K, p0, a, n0 - e, n1, SB_G, y, K.stone, { sd: "s", parts: "flr" }); rkdMass(K, z, p1, n0 - e, n1, SB_G, y, K.stone, { sd: "s", parts: "flr" }); rkdWall(K, K.F, a, z, SB_G, y, -n0, c, [], k, true); sbWall(K.F, p0, -n1, p1, -n1, 0, -1, SB_G, y, shade(K.stone, 0.9)); for (const [u, v] of [[p0, a], [z, p1]]) if (v - u > 0.05) rkdFine(K, () => sbFlat(K.F, u, v, -n0 - 0.02, e - n0, y, shade(K.stone, 1.08)));   // (the top of the stone, where it stands out of the wall over it)
}
// The walls of an old house, `floors` storeys of them to height y1 at the ground and `h` each over it: a stone foot `foot` tall and another skin over that, with windows in painted frames.
function rkdOldWalls(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, c: number, k: RkdSkin, fr: string, foot: number, up?: string) {
  const g = foot > 0 ? SB_G + foot : SB_G, split = y > K.y1 + 1.6 ? K.y1 : y; if (foot > 0) rkdFoot(K, p0, p1, n0, n1, g, 0.06, c, k);
  rkdMass(K, p0, p1, n0, n1, g, split, c, { k, fr, frame: K.b.trim }); if (split < y) rkdMass(K, p0, p1, n0, n1, split, y, c, { k, fr: up ?? fr, frame: K.b.trim });
}
const rkdQuarryCottage: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { M, w, d, q0, q1 } = K, kind = K.Mi(0, 6), f = b.floors, stone = b.mat === "stone", wall = stone ? K.stone : K.wood, k: RkdSkin = stone ? "stone" : "planks", foot = stone ? 0 : 0.42, y = K.y1 + (f > 1 ? 2.35 : -0.12), rise = Math.min(3.4, 1.7 + w * 0.13 + M(3) * 0.4), T: RkdRoof = { edge: b.trim, end: wall, endK: k, th: 0.18, fo: 0.4, eave: 0.3 }, run = q0 > 3.6 ? "wsw" : "sw";
  const front = run + (w - q1 > 1.6 ? "ssw" : "ss"), up = w > 9.5 ? "swswsws" : "swsws";
  if (kind === 0) {   // The ridge along the street, a chimney at the end and a porch on posts.
    rkdOldWalls(K, 0, w, 0, d, y, wall, k, front, foot, up); rkdGableP(K, 0, w, 0, d, y, rise, T); rkdChimney(K, 0.75, 1.45, d * 0.36, d * 0.36 + 1.5, y + rise + 1, y, { taper: 0.14 }); rkdPorch(K, 0.2, w - 0.2, K.y1 - 0.02);
  } else if (kind === 1) {   // A steep gable to the street with a window under its ridge, and a chimney that climbs its front.
    const r = Math.min(4.4, w * 0.46); rkdOldWalls(K, 0, w, 0, d, y, wall, k, q0 > 3.8 ? "ssw" + "ssss" : "swssss", foot, "sswsws"); rkdGableN(K, 0, w, 0, d, y, r, T); rkdDormerWindow(K, w / 2, 1.3, y + r * 0.16, Math.min(1.5, r * 0.42)); rkdPier(K, 0.35, 1.75, -Math.min(0.5, K.room), 0.6, SB_G, y + r * 0.72, { taper: 0.22 });
  } else if (kind === 2) {   // A pyramid roof about one great chimney, with a porch that runs the front.
    rkdOldWalls(K, 0, w, 0, d, y, wall, k, front, foot, up); rkdHip(K, 0, w, 0, d, y, Math.min(3, w * 0.3), 0.4, b.roof, b.trim); rkdPier(K, w / 2 - 0.9, w / 2 + 0.9, d / 2 - 0.6, d / 2 + 0.6, y, y + Math.min(3, w * 0.3) + 1.3, { pots: true }); if (!rkdPorch(K, 0.1, q0 - 0.1, K.y1 - 0.02, { into: 0 })) return void rkdDoor(K, wall);
  } else if (kind === 3) {   // A gabled wing that comes forward beside a low run with the door under its porch.
    const m = Math.max(2.6, q0 - 0.5), o = -Math.min(1.5, K.room), r = Math.min(3.4, m * 0.5), y0 = f > 1 ? y - 0.7 : y; rkdOldWalls(K, 0, w, 0, d, y0, wall, k, "sssssss" + (w - q1 > 1.6 ? "w" : "s"), foot, up); rkdGableP(K, 0, w, 0, d, y0, Math.max(rise, r + 0.3), T); rkdOldWalls(K, 0, m, o, 1, y, wall, k, m > 4.4 ? "wsw" : "sws", foot, "sws");
    rkdGableN(K, 0, m, o, d * 0.45, y, r, { ...T, eave: 0.25 }); rkdPorch(K, m + 0.26, w - 0.1, K.y1 - 0.02, { deep: 1.4 }); rkdChimney(K, w - 0.8, 1.3, d * 0.4, d * 0.4 + 1.4, y0 + rise + 1.1, y0, { taper: 0.115 });
  } else if (kind === 4) {   // A long roof with the ridge near the street, two dormers in it, and a chimney at each end.
    const r = rise + 0.5, at = 0.36; rkdOldWalls(K, 0, w, 0, d, y, wall, k, front, foot, up); rkdGableP(K, 0, w, 0, d, y, r, { ...T, at }); const n = w > 9 ? 2 : 1; for (let i = 0; i < n; i++) rkdDormer(K, w * (n > 1 ? 0.3 + 0.4 * i : 0.52), 1.7, 0.75, d * 0.3, y + 0.35, 1.5, stone ? K.wood : wall, true); for (const p of [0.65, w - 0.65]) rkdPier(K, p - 0.6, p + 0.6, d * at - 0.55, d * at + 0.75, y, y + r + 0.9, { pots: true });
  } else {   // Two gables side by side, one taller, a chimney in the valley.
    const m = w * (q0 > w * 0.5 ? 0.46 : 0.54), hi = Math.min(3.4, m * 0.62), lo = Math.min(2.6, (w - m) * 0.42); rkdOldWalls(K, 0, w, 0, d, y, wall, k, front, foot, up); rkdMass(K, 0, m, 0, d, y, y + 0.7, wall, { k }); rkdGableN(K, 0, m, 0, d, y + 0.7, hi, { ...T, eave: 0.22 }); rkdGableN(K, m, w, 0, d, y, lo, { ...T, eave: 0.22 }); rkdDormerWindow(K, m / 2, 1.1, y + 0.9, 1.25); rkdPier(K, m - 0.55, m + 0.75, 2.2, 3.4, y, y + hi + 1.3, { pots: true }); rkdPorch(K, m + 0.2, w - 0.1, K.y1 - 0.02, { deep: 1.5 });
  }
  rkdDoor(K, wall);
};
// A row of letters over p0..p1 (rkdHoles) with no opening behind what stands at any of `at`.
function rkdBlank(fr: string, p0: number, p1: number, at: readonly (readonly [number, number])[]) { const u = (p1 - p0) / fr.length; return [...fr].map((k, i) => (at.some(([a, z]) => p0 + u * i < z && p0 + u * (i + 1) > a) ? "s" : k)).join(""); }
// A window in a gable's end, on the front line or `n` in.
function rkdDormerWindow(K: RkdKit, p: number, W: number, y: number, h: number, n = 0) { sbQ(K.F, p - W / 2 - 0.12, p + W / 2 + 0.12, -n + 0.04, y - 0.12, y + h + 0.12, K.b.trim); rkdGlass(K, K.F, p - W / 2, p + W / 2, -n + 0.055, y, y + h, K.b.trim, 0.7); }

const rkdShingleLedge: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, q0, q1 } = K, kind = K.Mi(0, 6), f = b.floors, foot = 1.15, c = b.mat === "wood" ? K.wood : lerpColor(K.wood, 0x6f6a58, 0.4), k: RkdSkin = "planks", tail = w - q1 > 1.7 ? "sgs" : "s", y = K.y1 + (f > 1 ? 1.2 : -0.1), T: RkdRoof = { edge: b.trim, end: c, endK: k, th: 0.24 };
  const base = (p0: number, p1: number, n0: number, n1: number, top: number, fr: string, up = "ssss") => { rkdFoot(K, p0, p1, n0, n1, SB_G + foot, 0.12, c, k); rkdFine(K, () => rkdSillLine(K, p0, p1, n0 - 0.2, SB_G + foot)); rkdMass(K, p0, p1, n0, n1, SB_G + foot, Math.min(top, K.y1), c, { k, fr: fr.replace(/w/g, "g"), frame: b.trim }); if (top > K.y1 + 0.3) rkdMass(K, p0, p1, n0, n1, K.y1, top, c, { k, fr: up, frame: b.trim }); }, run = q0 > 4 ? "swwsws" : "swws";
  if (kind === 0) {   // A long roof whose eave sweeps out flat over the front, with one wide dormer.
    const r = 2.4 + f * 0.7; base(0, w, 0, d, y, run + tail); rkdGableP(K, 0, w, 0, d, y, r, { ...T, cast: d * 0.17, fo: 1.1 }); rkdDormer(K, w * 0.48, Math.min(6.5, w * 0.46), 1.5, d * 0.42, y + 0.55, 1.45, c, false); rkdPier(K, 0.5, 2, d * 0.5 - 0.6, d * 0.5 + 0.7, y, y + r + 1.2, { pots: true });
  } else if (kind === 1) {   // One broad low gable to the street, its ridge off the middle, a stone chimney through its long slope.
    const r = 1.3 + w * 0.17; base(0, w, 0, d, y, run + tail); rkdGableN(K, 0, w, 0, d, y, r, { ...T, at: 0.62, fo: 0.95, eave: 0.7 }); rkdDormerWindow(K, w * 0.6, Math.min(3.4, w * 0.28), y + 0.3, Math.min(1.5, r * 0.45)); rkdPier(K, w * 0.2, w * 0.2 + 1.5, 1.6, 3, y, y + r + 0.7, { pots: true });
  } else if (kind === 2) {   // A wide hip that comes down low all round, with two gabled dormers.
    const r = Math.min(3.4, 1.5 + w * 0.13); base(0, w, 0, d, y, run + tail); rkdHip(K, 0, w, 0, d, y, r, 0.95, b.roof, b.trim); const n = w > 10 ? 2 : 1; for (let i = 0; i < n; i++) rkdDormer(K, w * (n > 1 ? 0.32 + 0.36 * i : 0.5), 1.9, 0.5, 3, y + 0.42, 1.25, c, true); rkdPier(K, w - 2.4, w - 1, d * 0.55, d * 0.55 + 1.3, y + 0.5, y + r + 1.4, { pots: true });
  } else if (kind === 3) {   // A gambrel end to the street over a stone porch arch.
    const m = w / 2, v = Math.min(2.5, 1.5 + w * 0.06), r = Math.min(1.7, w * 0.12), e = Math.min(1.5, w * 0.13), a = rkdLo(K, -0.3), z = rkdHi(K, w + 0.3), o = rkdOut(K, y, -0.75); base(0, w, 0, d, y, run + tail); const P = (p: number, h: number): readonly [number, number] => [p, h], L = [P(a, y - 0.1), P(e, y + v), P(m, y + v + r), P(w - e, y + v), P(z, y - 0.1)];
    for (let i = 0; i < 4; i++) rkdPlate(K, [[L[i][0], o, L[i][1]], [L[i][0], K.rear, L[i][1]], [L[i + 1][0], K.rear, L[i + 1][1]], [L[i + 1][0], o, L[i + 1][1]]], 0.22, shade(b.roof, i % 3 ? 1.08 : 1), b.trim, i === 0 ? "2" : i === 3 ? "0" : "02"); for (const [n, q] of [[0, 1], [d, -1]] as const) { rkdRake(K, 0.02, e, n, y, y, y + v, c, q); rkdRake(K, e, w - e, n, y, y + v, y + v, c, q); rkdRake(K, e, m, n, y + v, y + v, y + v + r, c, q); rkdRake(K, m, w - e, n, y + v, y + v + r, y + v, c, q); rkdRake(K, w - e, w - 0.02, n, y, y + v, y, c, q); }
    for (const p of w > 9 ? [0.34, 0.66] : [0.5]) rkdDormerWindow(K, w * p, 1.5, y + 0.5, 1.45); rkdPier(K, 0.5, 1.9, d * 0.5, d * 0.5 + 1.3, y, y + v + r + 0.9, { pots: true });
  } else if (kind === 4) {   // A gabled wing that comes forward, a long roof behind it and a porch on stone piers.
    const m = Math.max(3, Math.min(q0 - 0.25, w * 0.5)), o = -Math.min(1.2, K.room), r = 2.2 + w * 0.06; base(0, w, 0, d, y, "sssss" + tail); base(0, m, o, 2, y, "swws", "sssss"); rkdGableP(K, 0, w, 0, d, y, r + 0.4, { ...T, fo: 0.8 }); rkdGableN(K, 0, m, o, d * 0.46, y, Math.min(r, m * 0.42), { ...T, fo: 0.7, eave: 0.55 }); rkdDormerWindow(K, m / 2, 1.5, y + 0.25, 0.95, o); rkdPorch(K, m + 0.56, w - 0.1, K.y1 - 0.02, { th: 0.42, base: 1.1, deep: 1.7, posts: 3.4 }); rkdPier(K, m + 0.3, m + 1.7, d * 0.5 - 0.5, d * 0.5 + 0.9, y, y + r + 1.7, { pots: true });
  } else {   // A steep gable with one slope that sweeps down across the whole long run.
    const m = Math.max(w * 0.6, Math.min(w * 0.74, q0 + 1)), top = y + 2.6 + w * 0.12, ye = SB_G + 2.5, a = rkdLo(K, -0.2), z = rkdHi(K, w + 0.4), o = rkdOut(K, y, -0.8), o2 = -Math.min(0.8, K.room), yz = top - (z - m) * 1.25, at = (p: number) => (p < m ? ye + (top - ye) * (p - a) / (m - a) : top - (p - m) * 1.25); base(0, w, 0, d, ye, "swwssws"); rkdRake(K, 0, m, 0, ye, at(0), top, c); rkdRake(K, m, w, 0, ye, top, at(w), c); rkdRake(K, 0, m, d, ye, at(0), top, c, -1); rkdRake(K, m, w, d, ye, top, at(w), c, -1); rkdRakeEnd(K, 0, d, w, ye, at(w), at(w), c, 1);
    rkdPlate(K, [[m, o, top], [m, K.rear, top], [a, K.rear, ye], [a, o2, ye]], 0.24, b.roof, b.trim, "0"); rkdPlate(K, [[m, o, top], [m, K.rear, top], [z, K.rear, yz], [z, o, yz]], 0.24, shade(b.roof, 0.94), b.trim, "0"); rkdDormerWindow(K, m - 0.3, Math.min(2.2, w * 0.2), Math.max(K.y1, SB_LOW) + 0.3, 1.5); rkdPier(K, m * 0.34, m * 0.34 + 1.5, 2, 3.4, ye, top + 0.5, { pots: true });
  }
  rkdDoor(K, c); rkdYard(K, 3);
};
// A stone sill that runs along a wall on top of its stone foot, but not across the entrance.
function rkdSillLine(K: RkdKit, p0: number, p1: number, n: number, y: number) { for (const [a, z] of n > -0.4 && n < 0.3 ? rkdLess(p0, p1, [{ a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }], y, y + 0.1) : [[p0, p1]]) rkdBox(K, a, z, n, n + 0.3, y, y + 0.1, K.ledge, "ft"); }

const rkdParkHouse: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, q0, q1 } = K, kind = K.Mi(0, 6), f = b.floors, log = b.mat === "wood" ? K.wood : shade(K.wood, 0.9), y = K.y1 + (f > 1 ? 2.3 : 0), dark = lerpColor(log, 0x3a2a1e, 0.4), tail = w - q1 > 1.7 ? "sws" : "s", run = q0 > 4 ? "sggsw" : "sgs", T: RkdRoof = { edge: dark, end: log, endK: "logs", th: 0.3, fo: 1.15, eave: 0.7 };
  // (Its corners of boulders lean in as they rise.)
  const corner = (p: number, n: number, y1: number, W = 1.15) => rkdPier(K, p < w / 2 ? p : p - W, p < w / 2 ? p + W : p, n - Math.min(0.42, K.room), n + 1, SB_G, y1, { taper: 0.2, cap: 0, c: lerpColor(K.stone, RKD_ROCK, 0.25) }), walls = (p0: number, p1: number, n0: number, n1: number, top: number, fr: string, up = "swsws") => { rkdMass(K, p0, p1, n0, n1, SB_G, Math.min(top, K.y1), f > 1 ? K.stone : log, { k: f > 1 ? "stone" : "logs", fr, frame: b.trim }); if (top > K.y1 + 0.5) rkdMass(K, p0, p1, n0, n1, K.y1, top, log, { k: "logs", fr: up, frame: b.trim }); };
  if (kind === 0) {   // One broad gable of logs with its truss, on battered corners, and a giant chimney up the front.
    const r = 1.4 + w * 0.15, V = Math.min(2.4, w * 0.2), u = Math.max(1.4, q0 - V - 0.2) * 0.7, by: [number, number][] = [[0, 1], [u - 0.1, u + V + 0.1]]; walls(0, w, 0, d, y, rkdBlank(run + "ss" + tail, 0, w, by), rkdBlank("swsws", 0, w, by)); rkdGableN(K, 0, w, 0, d, y, r, { ...T, truss: dark }); corner(0.02, 0, y); corner(w - 0.02, 0, y); rkdPier(K, u, u + V, -Math.min(0.7, K.room), 0.9, SB_G, y + r + 1.1, { taper: 0.32, pots: true });
  } else if (kind === 1) {   // A long low roof along the street, a chimney through its eave and a porch of logs on boulder feet.
    const r = 2.2 + w * 0.05, W = Math.min(2.2, w * 0.2), p = Math.max(1.3, q0 * 0.42), by: [number, number][] = [[0, 1], [p - 0.1, p + W + 0.1]]; walls(0, w, 0, d, y, rkdBlank(run + tail, 0, w, by), rkdBlank("swsws", 0, w, by)); rkdGableP(K, 0, w, 0, d, y, r, T); corner(0.02, 0, K.y1 - 0.4); rkdPier(K, p, p + W, -Math.min(1.1, K.room), 1.1, SB_G, y + r + 0.9, { taper: 0.3, pots: true }); rkdPorch(K, p + W + 0.2, w - 0.1, K.y1 - 0.02, { th: 0.3, base: 0.95, c: dark });
  } else if (kind === 2) {   // A tall hall with a gable of glass and timber, and a low lean-to with the door.
    const m = Math.max(3.4, q0 - 0.35), h = y + 1.1, r = 1.2 + m * 0.24, Yi = K.y1 + 1.3 + 0.78 / (rkdHi(K, w + 0.5) - m);   // (the lean-to's roof runs on under the hall's)
    rkdMass(K, 0, m, 0, d, SB_G, h, log, { k: "logs", fr: "sggggs", frame: null }); rkdGableN(K, 0, m, 0, d, h, r, { ...T, glass: true, truss: dark, eave: 0.5 }); walls(m, w, 0, d, K.y1, "ss" + tail); rkdPlate(K, [[m - 0.6, -Math.min(0.9, K.room), Yi], [m - 0.6, K.rear, Yi], [rkdHi(K, w + 0.5), K.rear, K.y1], [rkdHi(K, w + 0.5), -Math.min(0.9, K.room), K.y1]], 0.26, b.roof, dark, "0"); rkdRake(K, m, w, 0, K.y1, K.y1 + 1.3, K.y1, log); rkdRake(K, m, w, d, K.y1, K.y1 + 1.3, K.y1, log, -1);
    corner(0.02, 0, h - 0.6, 1.2); rkdPier(K, m - 0.9, m + 0.12, -Math.min(0.42, K.room), 1, SB_G, h - 0.6, { taper: 0.17, cap: 0, c: lerpColor(K.stone, RKD_ROCK, 0.25) }); rkdPier(K, m + 0.1, m + 2, d * 0.45, d * 0.45 + 1.6, K.y1, h + r + 0.7, { pots: true });
  } else if (kind === 3) {   // A low hip with a porch all along on boulder piers, and a chimney at both ends.
    const r = Math.min(3, 1.3 + w * 0.1); walls(0, w, 0, d, y, run + tail); rkdHip(K, 0, w, 0, d, y, r, 0.8, b.roof, dark); rkdPorch(K, 0.05, w - 0.05, K.y1 - 0.02, { th: 0.5, base: 1.35, c: dark, posts: 3.6, into: 0 }); for (const p of [0.03, w - 1.93]) rkdPier(K, p, p + 1.9, d * 0.34, d * 0.34 + 1.5, y, y + r + 1.2, { taper: 0.2, pots: true });
  } else if (kind === 4) {   // A loft of logs that reaches out over a ground floor of boulders, on brackets.
    const o = rkdOut(K, SB_LOW, -Math.min(0.95, K.room + 0.3)), h = K.y1 + (f > 1 ? 2.6 : 1.3), r = 1.3 + w * 0.07; rkdMass(K, 0, w, 0, d, SB_G, K.y1, K.stone, { fr: run + tail, frame: b.trim }); rkdBox(K, 0, w, o - 0.05, d, K.y1, K.y1 + 0.26, dark, "fblru"); rkdMass(K, 0, w, o, d, K.y1 + 0.26, h, log, { k: "logs", fr: f > 1 ? "swsggsws" : "shhshhs", sd: "swsws", frame: b.trim }); rkdGableP(K, 0, w, o, d, h, r, { ...T, fo: 0.8 }); rkdGlow(K, 0.3, w - 0.3, o + 0.15, -0.02, K.y1 - 0.012);
    rkdFine(K, () => { const n = sbRound(w / 1.9, 3, 8); for (let i = 0; i <= n; i++) { const p = 0.2 + (w - 0.4) * i / n; if (Math.abs(p - K.pd) > (q1 - q0) / 2 + 0.1) rkdBox(K, p - 0.11, p + 0.11, o + 0.15, 0, K.y1 - 0.26, K.y1, dark, "flru"); } }); corner(0.02, 0, K.y1 - 0.3); rkdPier(K, w * 0.3, w * 0.3 + 2, d * 0.5 - 1, d * 0.5 + 0.6, h, h + r + 1.2, { taper: 0.12, pots: true });
  } else {   // Two gables, a low one before a high one, each with its truss, and a chimney at their side.
    const a = Math.max(0, q0 - Math.min(3.4, w * 0.4)), z = Math.min(w, q1 + 1.1), top = f > 1 ? y : y + 0.9, r = 1.3 + w * 0.13, r2 = (z - a) * 0.27, p = Math.max(0.05, a - 2.4), P = p + Math.min(2.1, Math.max(1.3, a - p - 0.2)); walls(0, w, 1.1, d, top, rkdBlank("sggsssss", 0, w, [[p, P]]), rkdBlank(w > 11 ? "swswswsws" : "swswsws", 0, w, [[a - 0.4, z + 0.4], [p, P]])); rkdGableN(K, 0, w, 1.1, d, top, r, { ...T, fo: 0.9, truss: dark, at: 0.42 }); rkdMass(K, a, z, 0, 3, SB_G, K.y1, K.stone, { fr: q0 - a > 2 ? "wssss" : "s", frame: b.trim }); rkdGableN(K, a, z, 0, 3.4, K.y1, r2, { ...T, eave: 0.4, truss: dark, bo: 0 }); rkdPier(K, p, P, -0.1, 1.5, SB_G, top + r + 0.7, { taper: 0.26, pots: true });
  }
  rkdDoor(K, log); rkdYard(K, 4);
};

// ---- houses among rocks ----------------------------------------------------------------------------------
const rkdBoulderHouse: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, N, q0, q1 } = K, kind = K.Mi(0, 6), f = b.floors, c = K.stone, y1 = K.y1, sd = b.model, T = 0.5, lift = f > 1 ? 2.7 : 0, front = -Math.min(0.9, K.room), Y = y1 + lift;
  const up = (p0: number, p1: number, n: number, fr: string) => { if (f > 1) { rkdBox(K, p0, p1, n - 0.3, d, y1, y1 + 0.3, K.ledge, "fblrtu"); rkdMass(K, p0, p1, n, d, y1 + 0.3, Y, c, { fr }); } };
  if (kind === 0) {   // A slab roof that runs on past the wall to rest on a boulder.
    const a = Math.max(1.6, Math.min(2.9, q0 * 0.5)); rkdMass(K, a, w, N, d, SB_G, y1, c, { fr: "gggsis" }); up(a, w, 0, "isggsi"); rkdMass(K, 0.3, a, 3.2, d, SB_G, Y, K.wood, { k: "boards", fr: "g" }); rkdSlab(K, 0, w, front - 0.3, d, Y, T + 0.1, { glow: f > 1 ? 0 : N, twice: true }); rkdBoulder(K, a * 0.5, 0.75, Math.min(1.35, a * 0.5), 1.4, Y - SB_G + 0.1, sd); rkdBoulder(K, a + 0.2, front + 0.75, 0.6, 0.55, 0.9, sd + 1); rkdPier(K, w - 1.6, w - 0.3, d * 0.5, d * 0.5 + 1.3, Y, Y + 2);
  } else if (kind === 1) {   // A house wedged between two great rocks, under a roof tipped to the street.
    const a = Math.min(2.3, w * 0.2), z = w - q1 > 2.6 ? w - 1.5 : w, h = Y + 1.2, F0 = N; rkdMass(K, a * 0.92, z, F0, d, SB_G, y1, c, { fr: "ssggsis" }); up(a * 0.92, z, 0.2, "sssggis"); const g = f > 1 ? 0.35 : F0 + 0.15, at = (n: number) => h + 0.35 - 0.7 * (n - front + 0.35) / (K.rear - front + 0.35); rkdMass(K, a * 1.05, z - 0.3, g, d - 0.5, Y, at(g), K.wood, { k: "plain", fr: "gggggg", parts: "f" }); rkdRake(K, a * 1.05, z - 0.3, d - 0.5, Y, at(d - 0.5), at(d - 0.5), K.wood, -1); for (const [p, k] of [[a * 1.05, -1], [z - 0.3, 1]] as const) rkdRakeEnd(K, g, d - 0.5, p, Y, at(g), at(d - 0.5), K.wood, k); sbFlat(K.F, a * 0.92, z, -d, -(f > 1 ? 0.2 : F0), Y, K.ledge);
    rkdPlate(K, [[0.02, front - 0.35, h + 0.35], [w - 0.02, front - 0.35, h + 0.35], [w - 0.02, K.rear, h - 0.35], [0.02, K.rear, h - 0.35]], 0.34, lerpColor(b.roof, 0xb09a80, 0.3), K.ledge); rkdBoulder(K, a * 0.62, 1, a * 0.72, 1.7, h - SB_G - 0.1, sd); rkdBoulder(K, a * 1.5, front + 0.7, 0.75, 0.6, 1.3, sd + 2); if (z < w) rkdBoulder(K, w - 1.1, 0.8, 1.05, 1.3, y1 - 0.9, sd + 3); rkdPier(K, w * 0.56, w * 0.56 + 1.2, d * 0.5, d * 0.5 + 1.2, h - 0.3, h + 1.9);
  } else if (kind === 2) {   // A rock that comes up through the roof, with the shelf cut round it.
    const m = Math.min(q0 - 1.9, w * 0.32) > 1.6 ? Math.min(q0 - 1.9, w * 0.32) : 1.6; rkdMass(K, 0, w, N, d, SB_G, y1, c, { fr: "isssggsis" }); up(m + 0.6, w, 0, "sggsis"); if (f > 1) { rkdSlab(K, 0, m + 0.6, front, d, y1, T, { glow: N, roof: "green" }); rkdSlab(K, m + 0.3, w, front - 0.2, d, Y, T, { glow: 0, twice: true }); } else rkdSlab(K, 0, w, front - 0.2, d, Y, T + 0.08, { glow: N, twice: true }); rkdBoulder(K, m, 0.6, 1.5, 1.45, Y + (f > 1 ? 0.7 : 1.7) - SB_G, sd); rkdPier(K, w - 2.1, w - 0.7, d * 0.4, d * 0.4 + 1.4, Y, Y + 2.1);
  } else if (kind === 3) {   // Two terraces of stone with rocks heaped at the foot of the upper one.
    const n = 2.9, m = Math.max(2.4, w * 0.3), h = y1 + T + (f > 1 ? 2.6 : 1.35); rkdMass(K, 0, w, N, d, SB_G, y1, c, { fr: "sissggs" }); rkdSlab(K, 0, w, front, d, y1, T, { glow: N, roof: "gravel" }); rkdMass(K, m, w, Math.max(n, N + 0.6), d, y1 + T, h, c, { fr: f > 1 ? "ggsis" : "hhhhh" }); rkdSlab(K, m - 1, w, Math.max(n, N + 0.6) - 1.6, d, h, T, { glow: n, twice: true }); rkdBoulder(K, m * 0.62, 2.4, 1.35, 1.3, h - y1 - 0.1, sd, y1 + 0.3); rkdBoulder(K, m * 0.62 + 1.6, 1.5, 0.75, 0.7, 1, sd + 1, y1 + T - 0.05); rkdBoulder(K, 0.9, front + 0.8, 0.85, 0.7, 1.5, sd + 2); rkdPier(K, w - 1.5, w - 0.1, 0.6, 2, y1 + T, h + 1.9);
  } else if (kind === 4) {   // A wedge: its roof goes up from a rock at the low end to a tall window at the high one.
    const m = Math.max(3, q0 - 0.3), lo = y1 - 0.75, h = Y + 1.9, at = (p: number) => lo + (h - lo) * (p - 0.02) / (m + 0.6); rkdMass(K, m, w, N, d, SB_G, y1, c, { fr: "ssis" }); rkdSlab(K, m, w, front, d, y1, T, { glow: N }); rkdMass(K, 1.2, m, N, d, SB_G, lo, c, { fr: "sssggg", parts: "fbl" }); rkdRake(K, 1.2, m * 0.52, N, lo, at(1.2), at(m * 0.52), c); rkdRake(K, 1.2, m, d, lo, at(1.2), at(m), c, -1); rkdRakeEnd(K, N, d, m, y1, at(m), at(m), shade(c, 0.94), 1); rkdPanes(K, [[m * 0.52, N, lo, at(m * 0.52)], [m, N, lo, at(m)]], K.bar); rkdPlate(K, [[0.02, front - 0.2, lo], [m + 0.6, front - 0.2, h], [m + 0.6, K.rear, h], [0.02, K.rear, lo]], 0.42, lerpColor(b.roof, 0xb09a80, 0.35), K.ledge); rkdBoulder(K, 1.1, 0.7, 1.07, 1.35, lo - SB_G + 0.1, sd); rkdBoulder(K, 2.5, front + 0.6, 0.55, 0.5, 0.8, sd + 1); rkdPier(K, m - 0.2, m + 1.1, 1.8, 3.3, y1, h + 1.3);
  } else {   // A cave: a deep dark mouth under a very thick shelf that has rocks and plants on it.
    const a = Math.max(0.9, q0 * 0.24), h = Y + 1.05; rkdMass(K, 0, w, Math.max(N, 0), d, SB_G, y1, c, { fr: "sgggggsis" }); up(0, w, 0.1, "sgggsis"); rkdBox(K, 0, w, front - 0.35, d, Y, h, c, "fblrtu", 0x7d8a56); rkdFine(K, () => { for (const q of K.beds) if (q.y0 > Y - 0.1 && q.y1 < h + 0.1) rkdBox(K, 0, w, front - 0.42 - 0.12 * (q.tone - 0.84), front, Math.max(Y, q.y0), Math.min(h, q.y1) - 0.1, shade(q.red ? K.red : c, q.tone), "ftu"); rkdPlants(K, 0.4, w - 0.4, front + 0.35, h); }); rkdGlow(K, 0.4, w - 0.4, front + 0.2, f > 1 ? 0.08 : N, Y - 0.012);
    rkdPier(K, 0.03, a, front + 0.05, 1.2, SB_G, Y, { cap: 0, taper: 0.12 }); if (w - q1 > 1.4) rkdPier(K, w - 1, w - 0.03, front + 0.05, 1.2, SB_G, Y, { cap: 0, taper: 0.1 }); rkdBoulder(K, w * 0.3, 1.5, 1.5, 1.2, 1.3, sd, h - 0.15); rkdBoulder(K, w * 0.3 + 1.9, 1.1, 0.8, 0.7, 0.8, sd + 1, h - 0.1); rkdPier(K, w * 0.68, w * 0.68 + 1.7, d * 0.4, d * 0.4 + 1.5, h, h + 1.8, { taper: 0.1 });
  }
  rkdDoor(K, c);
};

// ---- copper and wire baskets -------------------------------------------------------------------------------
type RkdLine = readonly (readonly [number, number])[];
// A sheet of copper bent along the front: `L` is its outline [p, y] from the left foot over the top to the right foot, `th` thick to the inside, from n0 back to n1. Its front edge is a frame.
function rkdFold(K: RkdKit, L: RkdLine, n0: number, n1: number, th: number, c: number, seams = true) {
  const F = K.F, N = L.length; n0 = rkdOut(K, SB_G, n0); rkdTop(K, Math.max(...L.map((v) => v[1])));
  const I = L.map(([p, y], i): [number, number] => { const a = L[Math.max(0, i - 1)], z = L[Math.min(N - 1, i + 1)], off = (u: readonly [number, number], v: readonly [number, number]) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, x = (v[1] - u[1]) / l, q = -(v[0] - u[0]) / l; return [x, q]; }, e = i ? off(a, [p, y]) : off([p, y], z), g = i < N - 1 ? off([p, y], z) : e, k = 1 + e[0] * g[0] + e[1] * g[1]; return [p + (e[0] + g[0]) / k * th, y + (i === 0 || i === N - 1 ? 0 : (e[1] + g[1]) / k * th)]; });
  for (let i = 1; i < N; i++) {
    const [a, u] = L[i - 1], [z, v] = L[i], [a1, u1] = I[i - 1], [z1, v1] = I[i], h: SbP3 = [u - v, 0, z - a], col = shade(c, Math.abs(z - a) < 0.2 ? 0.94 : v > u ? 1.05 : 0.98); sbSlope(F, [a, -n0, u], [z, -n0, v], [z, -n1, v], [a, -n1, u], h, col); sbSlope(F, [a, -n0, u], [z, -n0, v], [z1, -n0, v1], [a1, -n0, u1], [0, 1, 0], shade(c, 1.14)); sbSlope(F, [a, -n1, u], [z, -n1, v], [z1, -n1, v1], [a1, -n1, u1], [0, -1, 0], shade(c, 0.9));
    rkdFine(K, () => { sbSlope(F, [a1, -n0, u1], [z1, -n0, v1], [z1, -n1, v1], [a1, -n1, u1], [-h[0], 0, -h[2]], shade(c, 0.6)); const g = Math.hypot(h[0], h[2]), x = h[0] / g * 0.03, q = h[2] / g * 0.03; if (seams) { const m = sbRound((n1 - n0) / 1.1, 2, 11); for (let j = 1; j < m; j++) { const n = n0 + (n1 - n0) * j / m; sbSlope(F, [a + x, -n + 0.03, u + q], [z + x, -n + 0.03, v + q], [z + x, -n - 0.03, v + q], [a + x, -n - 0.03, u + q], h, shade(c, 0.8)); } } });
  }
  return I;
}
// Tall slots of glass in deep frames on the blank ends of a fold that look on a street or a gap, in walls from n0 to n1 that are `h0` and `h1` tall at p = 0 and p = w (0: none there).
function rkdSlots(K: RkdKit, n0: number, n1: number, h0: number, h1: number, c: number) {
  for (const e of [0, 1] as const) { const h = e ? h1 : h0, street = K.ends[e] === "street"; if (!h || K.ends[e] === "party") continue; const S = rkdEnd(K, e), o = -0.014, m = street ? 3 : 1, W = (n1 - n0) / m, out = street ? 0.16 : 0.02;
    for (let i = 0; i < m; i++) { const t = n0 + W * (i + 0.5), w = i % 2 ? 1.1 : 0.4, u = i % 2 ? SB_G + 0.6 : SB_G + 1.1, v = h - 0.5; rkdGlass(K, S, t - w, t + w, o + 0.022, u, v, K.bar, 1.1); if (street) { for (const x of [t - w - 0.06, t + w + 0.06]) sbQ(S, x - 0.07, x + 0.07, o + out, u - 0.1, v + 0.1, shade(c, 1.16)); rkdFine(K, () => { for (const [x, k] of [[t - w - 0.13, -1], [t - w + 0.01, 1], [t + w - 0.01, -1], [t + w + 0.13, 1]] as const) sbWall(S, x, o, x, o + out, k, 0, u - 0.1, v + 0.1, shade(c, 0.86)); sbQ(S, t - w, t + w, o + out, v, v + 0.1, shade(c, 1.16)); sbFlat(S, t - w, t + w, o, o + out, v, shade(c, 0.6), -1); sbFlat(S, t - w - 0.13, t + w + 0.13, o, o + out, v + 0.1, shade(c, 1.2)); }); } } }
}
// The wall under a fold: from y0 to its inner line, across the front at n, of panes where `glass` says so (by stretch), else in c.
function rkdUnder(K: RkdKit, I: RkdLine, y0: number, n: number, d: number, c: number, glass: (i: number) => boolean) {
  for (let i = 1; i < I.length; i++) { const [a, u] = I[i - 1], [z, v] = I[i]; if (z - a < 0.15) continue; if (glass(i)) rkdPanes(K, [[a, n, y0, u], [z, n, y0, v]], K.bar); else rkdRake(K, a, z, n, y0, u, v, c); rkdRake(K, a, z, d, SB_G, u, v, shade(c, 0.94), -1); if (z - a > 1.6) rkdBackWindows(K, a, z, d, SB_G, Math.min(u, v), sbRound((Math.min(u, v) - SB_G) / 3.2, 1, 3)); }
}
const rkdCopperHouse: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { M, w, d, N, q0 } = K, kind = K.Mi(0, 7), f = b.floors, metal = b.mat === "metal", cu = metal ? b.wall : b.roof, wood = K.wood, y1 = K.y1, H = y1 + (f - 1) * (f > 2 ? 2.75 : RKD_FH), m = Math.max(2.8, q0 - 0.3), in0 = 0.75, front = -Math.min(0.55, K.room);
  const low = (a: number, z: number, fr = "sws", k: RkdSkin = "boards", c = wood) => { rkdMass(K, a, z, N, d, SB_G, y1, c, { fr, k }); rkdBox(K, a, z, front - 0.2, d, y1, y1 + 0.36, shade(cu, 0.88), "fblrtu", shade(cu, 1.04)); rkdGlow(K, a + 0.2, z - 0.2, front + 0.1, N, y1 - 0.012); };
  const bars = (a: number, z: number, ys: readonly number[], n: number) => rkdFine(K, () => { for (const y of ys) rkdBox(K, a, z, n - 0.08, n + 0.1, y - 0.12, y + 0.12, wood, "ftu"); }), foot = (a: number, z: number, n: number) => rkdMass(K, a, z, n - 0.06, d, SB_G, SB_G + 0.7, K.stone, { parts: "f" });
  if (kind === 0) {   // One sheet that comes up from the ground, over the house in one slope, and down again, with glass and boards in its open end.
    const h = H + 1.9, lo = H + 0.1, I = rkdFold(K, [[0.014, SB_G], [0.014, lo], [m, h], [m, SB_G]], front, d, 0.34, cu); rkdSlots(K, 0.6, d - 0.4, lo, 0, cu); low(m, w, "sis"); foot(0.35, m - 0.35, in0); rkdUnder(K, [I[1], [m * 0.42, I[1][1] + (I[2][1] - I[1][1]) * (m * 0.42 - I[1][0]) / (I[2][0] - I[1][0])], I[2]], SB_G + 0.7, in0, d, wood, (i) => i === 2); if (f > 1) bars(0.36, m - 0.36, Array.from({ length: f - 1 }, (_, i) => y1 + i * RKD_FH + 0.2), in0); rkdPier(K, m + 0.02, m + 1.3, 2, 3.6, y1, h + 0.7);
  } else if (kind === 1) {   // Two leaning roofs that turn their backs on each other, with a tall slot of glass between.
    const p = m * 0.5, g = 0.55, h = H + 2, lo = H - 0.1; low(m, w, "sggs"); rkdSlots(K, 0.6, d - 0.4, lo, 0, cu); const A = rkdFold(K, [[0.014, SB_G], [0.014, lo], [p - g, h], [p - g, SB_G]], front, d, 0.3, cu), B = rkdFold(K, [[p + g, SB_G], [p + g, h - 0.9], [m, lo - 0.4], [m, SB_G]], 0.5, d, 0.3, shade(cu, 0.86)); rkdUnder(K, [A[1], A[2]], SB_G, 0.5, d, wood, () => false); rkdUnder(K, [B[1], B[2]], SB_G + 0.7, 1.1, d, wood, () => true); foot(p + g + 0.3, m - 0.3, 1.1); rkdPanes(K, [[p - g, 0.9, SB_G, h - 1.2], [p + g, 0.9, SB_G, h - 1.2]], K.bar); rkdBox(K, p - g, p + g, 0.6, d, h - 1.2, h - 1.04, wood, "fbtu"); rkdRake(K, p - g, p + g, d, SB_G, h - 1.2, h - 1.2, wood, -1);
    for (let i = 0; i < f; i++) rkdDormerWindow(K, (0.3 + p - g) / 2, Math.min(1.2, p - g - 0.9), rkdFloor(K, i) + (i ? 0.3 : 0.9), 1.3, 0.47);
  } else if (kind === 2) {   // A roof that climbs from the back to a high edge over the street, on a front all of glass.
    const h = H + (f > 2 ? 0.4 : 1.5), bk = y1 + 0.1 + (f > 2 ? 1.6 : 0), o = rkdOut(K, h, -1.25), Y = (n: number) => h - (n - 0.3) * (h - bk) / (d - 0.3); rkdMass(K, 0, w, Math.max(N, 0), d, SB_G, y1, wood, { k: "boards", fr: "ggggsss" }); rkdPanes(K, [[0.05, 0.3, y1 + 0.3, Y(0.3)], [w * 0.62, 0.3, y1 + 0.3, Y(0.3)]], K.bar); rkdBox(K, 0, w, Math.min(0.1, N), 1, y1, y1 + 0.3, shade(cu, 0.8), "flrtu"); rkdRake(K, w * 0.62, w - 0.02, 0.3, y1 + 0.3, Y(0.3), Y(0.3), wood); for (const [p, k] of [[0.02, -1], [w - 0.02, 1]] as const) rkdRakeEnd(K, 0.3, d, p, y1 - 0.035, Y(0.3), bk, cu, k); rkdRake(K, 0.02, w - 0.02, d, y1, bk, bk, cu, -1); if (f > 1) bars(0.05, w * 0.62, [H + 0.1], 0.3);
    rkdPlate(K, [[rkdLo(K, -0.5), o, Y(o)], [rkdHi(K, w + 0.5), o, Y(o)], [rkdHi(K, w + 0.5), K.rear, Y(K.rear)], [rkdLo(K, -0.5), K.rear, Y(K.rear)]], 0.36, cu, shade(cu, 1.1), "", true, wood); rkdPosts(K, [0.35, w - 0.35], -Math.min(0.9, K.room), SB_G, Y(-0.9), 0.2, K.dark); rkdPier(K, w * 0.7, w * 0.7 + 1.5, 2, 3.4, y1, h + 1.1);
  } else if (kind === 3) {   // A roof that folds down over the whole front, with tall slots cut in it.
    const t = H + 1.5, sill = y1 - 0.03, e = 2.3; rkdMass(K, 0, w, Math.max(N, 0.5 * (N > 0 ? 1 : 0)), d, SB_G, y1, wood, { k: "boards", fr: "sggsggss" }); const o = -Math.min(0.75, K.room + 0.6), F = K.F, a = rkdLo(K, 0), z = rkdHi(K, w), S = (p0: number, p1: number, v0 = 0, v1 = 1) => sbSlope(F, [p0, -(o + (e - o) * v0), sill + (t - sill) * v0], [p1, -(o + (e - o) * v0), sill + (t - sill) * v0], [p1, -(o + (e - o) * v1), sill + (t - sill) * v1], [p0, -(o + (e - o) * v1), sill + (t - sill) * v1], [0, 1, 0.6], cu); rkdTop(K, t);
    const n = sbRound(w / 3.4, 2, 5), g = Math.min(1.1, w / n * 0.4); let from = a; for (let i = 0; i < n; i++) { const p = w * (i + 0.5) / n; S(from, p - g / 2); S(p - g / 2, p + g / 2, 0.86, 1); const top = 0.86, nn = o + 0.01, h = sill + (t - sill) * top; rkdGlass(K, F, p - g / 2, p + g / 2, -nn, sill, h, K.bar, 0.6); for (const [x, k] of [[p - g / 2, -1], [p + g / 2, 1]] as const) sbTri(F, [x, -o, sill], [x, -(o + (e - o) * top), h], [x, -o, h], [k, 0, 0], shade(cu, 0.8)); sbFlat(F, p - g / 2 - 0.05, p + g / 2 + 0.05, -(o + (e - o) * top), -o, h + 0.02, shade(cu, 1.1)); from = p + g / 2; } S(from, z);
    for (const [p, k] of [[a, -1], [z, 1]] as const) { const x = p - k * 0.006; sbTri(F, [x, -o, sill], [x, -e, sill], [p, -e, t], [k, 0, 0], shade(cu, 0.9)); sbSlope(F, [x, -e, sill], [x, -d, sill], [p, -d, t], [p, -e, t], [k, 0, 0], shade(cu, 0.9)); } sbFlat(F, a, z, -d, -e, t, shade(cu, 1.06)); sbFlat(F, a, z, -e, -o, sill, shade(cu, 0.6), -1); sbWall(F, a, 0.015 - d, z, 0.015 - d, 0, -1, sill, t, shade(cu, 0.9)); rkdGlow(K, 0.3, w - 0.3, o + 0.2, N, sill - 0.012); rkdFine(K, () => { const q = sbRound(w / 0.9, 4, 18); for (let i = 1; i < q; i++) { const p = w * i / q; if (Array.from({ length: n }, (_, j) => w * (j + 0.5) / n).every((v) => Math.abs(v - p) > g / 2 + 0.08)) sbSlope(F, [p - 0.03, -o + 0.03, sill], [p + 0.03, -o + 0.03, sill], [p + 0.03, -e + 0.03, t], [p - 0.03, -e + 0.03, t], [0, 1, 0.6], shade(cu, 0.8)); } }); rkdPier(K, 0.5, 1.9, 2.6, 4, t, t + 1.3);
  } else if (kind === 4) {   // A slender tower of copper with a sloped top, and long low wings under a shelf.
    const a = Math.max(0.6, q0 - 3.5), z = Math.min(a + 2.9, q0 - 0.2), h = H + 3; rkdMass(K, 0, a, N, d, SB_G, y1, wood, { k: "boards", fr: "gg" }); if (f > 2) { rkdMass(K, z, w, 1.6, d, y1 + 0.36, y1 + RKD_FH, wood, { k: "boards", fr: "ggs" }); rkdBox(K, z, w, 0.6, d, y1 + RKD_FH, y1 + RKD_FH + 0.36, shade(cu, 0.88), "fblrtu"); } if (a > 0.7) { rkdBox(K, 0, a, front - 0.2, d, y1, y1 + 0.36, shade(cu, 0.88), "fblrtu"); } low(z, w, "sws"); const I = rkdFold(K, [[a, SB_G], [a, h - 1.3], [z, h], [z, SB_G]], front - 0.1, d * 0.62, 0.28, cu); rkdUnder(K, [I[1], I[2]], SB_G, 0.35, d * 0.62, wood, () => true); bars(a + 0.28, z - 0.28, Array.from({ length: f }, (_, i) => y1 + i * RKD_FH), 0.35);
  } else if (kind === 5) {   // Three saw teeth of copper, each with its glass to the same side, over a long wall of boards.
    const n = w > 11 ? 3 : 2, t = w / n, y = H; rkdMass(K, 0, w, N, d, SB_G, y1, wood, { k: "boards", fr: "sggsswss" }); if (f > 1) rkdMass(K, 0, w, 0, d, y1, y, wood, { k: "boards", fr: "swsggsws" }); if (f > 1 && N > 0) sbFlat(K.F, 0, w, -N, 0, y1, shade(wood, 0.6), -1); for (let i = 0; i < n; i++) { const a = t * i + 0.014, z = t * (i + 1) - 0.014, r = 1.7 + 0.35 * ((i + 1) % 2), o = rkdOut(K, y, front - 0.35); rkdPlate(K, [[z, o, y], [z, K.rear, y], [a, K.rear, y + r], [a, o, y + r]], 0.26, shade(cu, i % 2 ? 0.92 : 1), shade(cu, 1.12), "", true); const g = f > 1 ? 0.015 : 0.2; rkdPanes(K, [[a, g, y, y + r - 0.02], [z, g, y, y + 0.02]], K.bar); sbQ(K.F, a, z, -g - 0.006, y - 0.1, y + 0.01, K.bar); rkdRake(K, a, z, d, y, y + r, y, cu, -1); sbSlope(K.F, [a + 0.006, -g, y - 0.05], [a + 0.006, -d, y - 0.05], [a, -d, y + r], [a, -g, y + r], [-1, 0, 0], shade(cu, 0.9)); }
    rkdGlow(K, 0.3, w - 0.3, front - 0.2, f > 1 ? 0 : N, y - 0.012); rkdFine(K, () => sbFlat(K.F, 0.3, w - 0.3, f > 1 ? 0 : -N, 0.2 - front, y - 0.008, shade(cu, 0.8))); rkdPier(K, 0.03, 0.95, front, 1, SB_G, y, { cap: 0 });
  } else {   // A crooked gable: copper that wraps a steep side and a long one, with boards and one tall slot of glass in its end.
    const p = m * (0.3 + 0.1 * M(3)), h = H + (f > 2 ? 1.3 : 2.3), I = rkdFold(K, [[0.014, SB_G], [0.014, H - 0.2], [p, h], [w - 0.014, y1 + 0.15], [w - 0.014, SB_G]], front, d, 0.32, cu); rkdMass(K, 0.32, w - 0.32, Math.max(N, 0), d - 0.1, SB_G, y1 - 0.25, wood, { k: "boards", fr: "sssgggss" , parts: "f" }); rkdSlots(K, 0.6, d - 0.4, H - 0.2, y1 + 0.15, cu); const n = Math.max(N, 0.01), S = (a: number, z: number): RkdLine => [a, z].map((x): [number, number] => { const j = x < I[2][0] ? 1 : 2, u = (x - I[j][0]) / (I[j + 1][0] - I[j][0]); return [x, I[j][1] + (I[j + 1][1] - I[j][1]) * u]; }), g0 = p - 0.6, g1 = p + 1; rkdUnder(K, [...S(I[1][0] + 0.001, g0)], y1 - 0.25, n, d, wood, () => false); rkdUnder(K, [...S(g0, I[2][0]), ...S(I[2][0] + 0.001, g1)], y1 - 0.25, n, d, wood, () => true); rkdUnder(K, [...S(g1, I[3][0] - 0.001)], y1 - 0.25, n, d, wood, () => false); if (f > 1) rkdDormerWindow(K, g1 + 1.5, 1.5, y1 + 0.3, 1.3, n - 0.02); rkdPier(K, m, m + 1.4, 3, 4.5, y1, h + 0.5);
  }
  rkdDoor(K, wood); rkdYard(K, 5);
};
const rkdGabionHouse: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, N, q0, q1 } = K, kind = K.Mi(0, 6), f = b.floors, c = b.mat === "stone" ? K.stone : lerpColor(K.stone, 0x9a9084, 0.4), rust = 0x9a5230, y1 = K.y1, wood = K.wood, T = 0.42, front = -Math.min(0.95, K.room), m = Math.max(3, q0 - 0.35), H = y1 + (f - 1) * RKD_FH, G = { k: "gabion" as const }, B = { k: "boards" as const }, green = { roof: "green" as const, c: shade(rust, 0.9) };
  // (A frame of rust steel round a stretch of glass, that stands out of the wall.)
  const frame = (a: number, z: number, n: number, back: number, u: number, v: number) => { const o = rkdOut(K, u, n); for (const [p0, p1, y0, y2] of [[a, z, v - 0.14, v], [a, z, u, u + 0.14], [a, a + 0.14, u, v], [z - 0.14, z, u, v]]) rkdBox(K, p0, p1, o, back, y0, y2, rust, p1 - p0 < 0.2 ? "flr" : "ftu"); rkdGlass(K, K.F, a + 0.14, z - 0.14, -(o + 0.3), u + 0.14, v - 0.14, rust); if (o < 0 && u > SB_LOW) sbWall(K.F, a, -back, z, -back, 0, -1, u, v, shade(rust, 0.8)); };   // (one that stands over the roof's edge has a back)
  if (kind === 0) {   // One long planted roof on walls of stone baskets, with glass between and a screen of slats by the door.
    rkdMass(K, 0, w, N, d, SB_G, y1, c, { ...G, fr: "sgggssl" }); if (f > 1) { rkdBox(K, 0, w, -0.2, d, y1, y1 + 0.3, rust, "flrtu"); rkdMass(K, 0, w, 0.1, d, y1 + 0.3, H, wood, { ...B, fr: "sllgggs" }); } rkdSlab(K, 0, w, front - 0.35, d, H, T + 0.12, { ...green, glow: f > 1 ? 0.1 : N }); rkdPier(K, 0.03, 1.1, front + 0.1, 1.4, SB_G, H, { k: "gabion", c, cap: 0 }); rkdPosts(K, [q0 - 0.3, w - 0.3], front + 0.1, SB_G, H, 0.16, rust); rkdBox(K, w * 0.3, w * 0.3 + 3, d * 0.4, d * 0.4 + 2, H + T, H + T + 1.1, wood, "fblrt", rust);
  } else if (kind === 1) {   // A long box of slatted timber laid across a lower one of stone.
    const h = y1 + (f > 1 ? 2.9 : 1.5), a = Math.max(0, q0 - w * 0.56), o = rkdOut(K, SB_LOW, front - 0.3); rkdMass(K, 0, w, N, d, SB_G, y1, c, { ...G, fr: "ssgggss" }); rkdBox(K, 0, w, front, d, y1, y1 + 0.24, rust, "fblrtu", 0x7d8a56); rkdFine(K, () => rkdPlants(K, 0.3, Math.max(1, a - 0.2), front + 0.4, y1 + 0.22)); rkdMass(K, a, w, o, d - 1.2, y1 + 0.24, h, wood, { ...B, fr: f > 1 ? "lllggl" : "llhhll", sd: "llll" }); rkdBox(K, a, w, o - 0.12, d - 1, h, h + 0.26, rust, "fblrtu", 0x8f9660); rkdGlow(K, 0.3, w - 0.3, front + 0.2, N, y1 - 0.012); rkdPosts(K, [w - 0.2], front + 0.12, SB_G, y1, 0.16, rust);
  } else if (kind === 2) {   // Fins of stone baskets that come to the street, with a roof of its own height between each pair.
    const cut = [0, m * 0.5, m, w], hs = [H + 0.9, H + 0.1, y1]; for (let i = 0; i < 3; i++) { const a = cut[i], z = cut[i + 1], h = hs[i], clear = i ? 0 : d * 0.5; rkdMass(K, a, z, N + (i < 2 ? 0.2 : 0), d, SB_G, y1, i ? wood : c, { ...B, clear, k: i ? "boards" : "gabion", fr: i === 2 ? "ssl" : i ? "lll" : "ggg" }); if (h > y1 + 0.3) rkdMass(K, a, z, 0.3, d, y1, h, wood, { ...B, clear, fr: f > 1 ? (i ? "ggg" : "gll") : "hhh" }); const v = h > y1 + 0.3 ? h : y1; rkdSlab(K, a, z, front + (i ? 0.25 : -0.1), d, v, h - v + 0.34, { ...green, glow: 0.3 }); } for (const [i, p] of [[0, 0.02], [1, m * 0.5 - 0.4], [2, m - 0.55]] as const) rkdPier(K, p, p + 0.8, -Math.min(1.35, K.room), d * 0.5, SB_G, hs[Math.max(0, i - 1)] + 0.75, { k: "gabion", c, cap: 0.08 });
  } else if (kind === 3) {   // A planted roof that slopes from high at one end down to the door's.
    const h = H + 1.5, lo = y1 + 0.1, at = (p: number) => h + (lo - h) * p / w, e = rkdOut(K, y1, front - 0.2), P = 0x7d8a56; rkdMass(K, 0, w, N, d, SB_G, y1, c, { ...G, fr: "sgggssl" }); rkdRake(K, 0.02, w * 0.16, 0.05, y1 - 0.01, at(0), at(w * 0.16), c); rkdPanes(K, [[w * 0.16, 0.05, y1, at(w * 0.16)], [w * 0.7, 0.05, y1, at(w * 0.7)]], rust); rkdRake(K, w * 0.7, w - 0.02, 0.05, y1 - 0.01, at(w * 0.7), at(w), wood); rkdRake(K, 0.02, w - 0.02, d, y1, h, lo, c, -1); sbWall(K.F, 0.02, -0.05, 0.02, -d, -1, 0, y1 - 0.035, h, c); sbWall(K.F, w - 0.02, -0.05, w - 0.02, -d, 1, 0, y1 - 0.035, lo, wood); if (N > 0) sbFlat(K.F, 0, w, -N, -0.05, y1, wood, -1); rkdPlate(K, [[0.013, e, h], [w - 0.013, e, lo], [w - 0.013, K.rear, lo], [0.013, K.rear, h]], 0.46, P, rust, "", false, wood); rkdPier(K, 0.03, 1.1, front, 1.2, SB_G, at(1.1) - 0.05, { k: "gabion", c, cap: 0 }); rkdFine(K, () => { for (let i = 0; i < 6; i++) { const p = w * (i + 0.5) / 6; rkdPlants(K, p - 0.5, p + 0.5, e + 0.8 + (i % 2) * 1.6, at(p) + 0.4, 1); } });
  } else if (kind === 4) {   // Frames of rust steel that stand out of a plain wall of stone, one to a room, and no two alike.
    const h = H + 0.7; rkdMass(K, 0, w, N, d, SB_G, y1, c, { ...G, fr: "s" }); rkdMass(K, 0, w, 0, d, y1, h, c, { ...G }); if (N > 0) rkdBox(K, 0, w, 0, N, y1 - 0.1, y1 - 0.02, rust, "u"); rkdBox(K, 0, w, -0.12, d, h, h + 0.3, rust, "fblrt", 0x7d8a56); rkdPlants(K, 0.3, w - 0.3, 0.6, h + 0.28); const a = 0.6, z = Math.max(a + 2, q0 - 0.4); frame(a, Math.min(z, a + 4.6), N - Math.min(0.7, K.room), N + 0.2, SB_G + 0.45, y1 - 0.35); if (f > 1) { frame(w * 0.42, w - 0.8, -0.75, 0.2, y1 + 0.55, h - 0.5); rkdDormerWindow(K, w * 0.2, 1.3, y1 + 0.9, 1.5); } else frame(q0 - 0.9, Math.min(w - 0.3, q1 + 0.9), -0.6, 0.1, y1 + 0.02, h + 0.5); rkdBox(K, w * 0.1, w * 0.1 + 2.6, 2.6, d * 0.7, h + 0.3, h + 1.7, wood, "fblrt", rust);
  } else {   // Two boxes, one of stone and one of timber, about a passage of slats under a roof that floats over both.
    const a = Math.max(2.4, q0 * 0.72), h = H + 0.75; rkdMass(K, 0, a, Math.max(0, N * 0.4), d, SB_G, H, c, { ...G, fr: "sgs" }); rkdMass(K, a, w, N, d, SB_G, y1, wood, { ...B, fr: "lssl" }); if (f > 1) { rkdMass(K, a, w, 0.7, d, y1, H, wood, { ...B, fr: "sgggs" }); if (N < 0.7) sbFlat(K.F, a, w, -0.75, -N, y1, shade(wood, 1.05)); } rkdMass(K, 0.35, w - 0.35, 1.1, d - 0.4, H, h, rust, { k: "plain", fr: "gggggggg", sd: "gggg" }); sbFlat(K.F, 0, w, -d, -Math.min(0.7, N), H, shade(c, 1.05)); if (f > 1 && N < 0.68) sbFlat(K.F, a, w, -0.7, -N, H - 0.01, shade(wood, 0.6), -1); rkdSlab(K, 0, w, front - 0.35, K.rear, h, T, { ...green, glow: 1.1 }); rkdPosts(K, [a + 0.2, w - 0.25], front, SB_G, h, 0.16, rust); if (f < 2) rkdBox(K, a, w, front + 0.05, N, y1, y1 + 0.12, rust, "fltru");
  }
  rkdDoor(K, wood); rkdYard(K, 6);
};

// ---- flats -------------------------------------------------------------------------------------------------
const rkdTerraceFlats: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, N } = K, kind = K.Mi(0, 6), f = b.floors, c = K.stone, nb = sbRound(w / (w > 24 ? 8 : 6.5), 2, 5), W = w / nb, step = Math.min(2.1, (d - 5.5) / Math.max(1, f - 1)), pale = shade(K.ledge, 1), mid = Math.min(nb - 1, Math.floor(K.pd / W)), th = 0.62;
  // What a design gives each bay i on each storey l: how far its wall stands back, or null where the bay is not so tall.
  const back = (l: number, i: number): number | null => {
    if (l === 0) return N; const m = (nb - 1) / 2, r = Math.abs(i - m) / Math.max(1, m);
    if (kind === 0) return step * l;                                                       // each storey back on the roof of the last, all along
    if (kind === 1) return i % 2 === l % 2 ? 0.1 + step * 0.45 * (l - 1) : 0.1 + step * 0.45 * (l - 1) + 1.7;   // bays that come forward and go back by turns
    if (kind === 2) return l < Math.max(1, Math.ceil(f * (1 - i / nb))) || (l === 1 && i < nb - 1) ? 0.4 + 0.8 * l : null;   // a stair of roofs down along the street
    if (kind === 3) return i === mid ? 0.2 : l < f - (r > 0.7 && f > 2 ? 1 : 0) ? 0.9 + step * 0.6 * (l - 1) : null;   // two wings about a tower
    if (kind === 4) return 1.7;                                                            // deep balconies, put on by turns
    return l < Math.max(1, Math.round(f * (1.12 - 0.62 * r))) ? 0.5 + step * 0.7 * (l - 1) : null;   // a hill, highest in the middle
  };
  const top0 = (i: number) => { let l = f - 1; while (l > 0 && back(l, i) === null) l--; return l; }, inset = kind === 0 ? Math.min(1.6, w * 0.06) : 0;
  // (How far in the fins between the bays go, and to what height.)
  const tall = (i: number) => { let l = f - 1; while (l > 0 && (i < 0 || i >= nb || back(l, i) === null)) l--; return l; }, storeys = (i: number) => Math.max(tall(i - 1), tall(i)), deep = (l: number) => (kind === 0 ? step + 0.2 : 2.2 + (kind === 2 || kind === 5 ? step * Math.max(0, l - 1) : 0));
  for (let l = 0; l < f; l++) {
    const fin = (i: number) => (kind === 3 || (kind === 0 && l) || (kind === 1 && i > 0 && i < nb) ? 0 : deep(storeys(i)));
    const y0 = l ? K.y1 + (l - 1) * RKD_FH + th - 0.14 : SB_G, y1 = K.y1 + l * RKD_FH, shut = (i: number, n: number) => { const v = i < 0 || i >= nb ? null : back(l, i); return v !== null && v <= n; };
    for (let i = 0; i < nb;) { let j = i; while (j < nb && back(l, j) !== null) j++; if (j > i) rkdMass(K, W * i + (i ? 0 : inset * l), W * j - (j < nb ? 0 : inset * l), d - 1, d, y0, y1, c, { parts: "b" }); i = Math.max(j, i + 1); }
    for (let i = 0; i < nb;) {
      const n = back(l, i); let j = i; while (j < nb && back(l, j) === n) j++; if (n === null) { i = j; continue; } const a = W * i + (i === 0 ? inset * l : 0), z = W * j - (j === nb ? inset * l : 0), m = j - i, crown = l > 0 && (kind === 4 || (kind === 5 || kind === 2 ? l === top0(i) : false)), k: RkdSkin = crown ? "boards" : "stone", glassy = kind === 1 && i % 2 === l % 2, tower = kind === 3 && i === mid;
      rkdMass(K, a, z, n, d, y0, y1, crown ? K.wood : l % 2 ? shade(c, 0.96) : c, { k, band: true, fr: glassy ? "gggggg" : tower ? "sggs" : Array.from({ length: m }, (_, q) => (kind === 1 ? "ssgss" : kind === 4 ? "sggggs" : kind === 2 ? (q + i) % 2 ? "sgsggs" : "swwsgs" : l ? (q + i + l) % 2 ? "sgggs" : "sggws" : (q + i) % 2 ? "sgggs" : "swwws")).join(""), parts: `f${shut(i - 1, n) ? "" : "l"}${shut(j, n) ? "" : "r"}`, plain: l > 1, clear: Math.max(fin(i), fin(j)) });
      const out = l === 0 ? -Math.min(kind === 4 ? 0.4 : 1, K.room + 0.3) : kind === 4 ? 1.1 : n - (kind === 1 ? glassy ? 1.2 : 0.35 : 1.1), top = l === f - 1, nx = Array.from({ length: m }, (_, q) => back(l + 1, i + q)), open = !top && nx.some((v) => v === null || v - out > 1.3); rkdSlab(K, a, z, out, d, y1, th, { roof: top || open ? (top ? "gravel" : "none") : "none", glow: n, twice: l === 0, c: pale });
      if (open && l < 3) { rkdBox(K, a + 0.15, z - 0.15, rkdOut(K, y1, out) + 0.12, rkdOut(K, y1, out) + 0.8, y1 + th - 0.02, y1 + th + 0.02, 0x7d8a56, "t"); rkdPlants(K, a + 0.4, z - 0.4, rkdOut(K, y1, out) + 0.4, y1 + th, Math.max(2.6, w / 8)); }
      if (kind === 4 && l) for (let q = i; q < j; q++) if ((q + l) % 2) { const o = rkdOut(K, y0, -0.7); rkdBox(K, W * q + 0.1, W * (q + 1) - 0.1, o, 1.7, y0 - 0.5, y0 + 0.62, shade(pale, 0.97), "flru"); rkdFine(K, () => { sbFlat(K.F, W * q + 0.1, W * (q + 1) - 0.1, -1.7, -o, y0 + 0.02, pale); sbWall(K.F, W * q + 0.1, -o - 0.2, W * (q + 1) - 0.1, -o - 0.2, 0, -1, y0, y0 + 0.62, shade(pale, 0.85)); sbFlat(K.F, W * q + 0.1, W * (q + 1) - 0.1, -o - 0.2, -o, y0 + 0.62, pale); for (const [x, k] of [[W * q + 0.12, 1], [W * (q + 1) - 0.12, -1]]) sbWall(K.F, x, -1.7, x, -o - 0.2, k, 0, y0, y0 + 0.62, shade(pale, 0.85)); }); rkdPlants(K, W * q + 0.4, W * (q + 1) - 0.4, o + 0.2, y0 + 0.6, 3); }
      i = j;
    }
  }
  // Fins of stone between the bays, that end over the last roof beside them.
  for (let i = 0; i <= nb; i++) { if (kind === 3 || (kind === 1 && i > 0 && i < nb)) continue; const l = storeys(i), p = i === 0 ? 0.02 : i === nb ? w - 0.62 : W * i - 0.3, y = kind === 0 ? K.y1 + th + 0.5 : K.y1 + l * RKD_FH + (kind === 4 ? 1.1 : kind === 5 ? 1 : 0.95); rkdPier(K, p, p + 0.6, -Math.min(kind === 4 ? 0.9 : 0.6, K.room), deep(l), SB_G, y, { cap: 0.12 }); }
  if (kind === 3) { const a = Math.max(0.4, Math.min(w - 4, K.pd - 2)), t = K.y1 + (f - 1) * RKD_FH + 3; for (const p of [a - 0.6, a + 3.37]) rkdPier(K, p, p + 1.18, -Math.min(0.7, K.room), 4, SB_G, t, { cap: 0.22 }); rkdMass(K, a + 0.5, a + 3.5, -0.1, 4, K.y1 + th, t - 0.5, K.wood, { k: "plain", fr: "gggg", parts: "fb", top: K.ledge }); }
  else { const p = Math.max(0.6, Math.min(w - 2.8, W * (kind === 2 ? 0.4 : mid + 0.55))), t = K.y1 + (f - 1) * RKD_FH + th; rkdPier(K, p, p + 2.2, d - 4, d - 1.8, t - 0.1, t + 2.1, { cap: 0.22 }); }
  rkdDoor(K, c);
};
const rkdLodgeFlats: SbDraw = (b, _g, s, rnd) => {
  const K = rkdStart(b, s, rnd), { w, d, N, q0, q1 } = K, kind = K.Mi(0, 6), f = b.floors, fh = 2.8, log = b.mat === "wood" ? K.wood : shade(K.wood, 0.92), dark = lerpColor(log, 0x3a2a1e, 0.45), y = K.y1 + (f - 1) * fh, W0 = Math.max(0, N), T: RkdRoof = { edge: dark, end: log, endK: "logs", th: 0.3, fo: 1, eave: 0.5 };
  const body = (p0: number, p1: number, n: number, top = y, unit = 7.5) => { const m = sbRound((p1 - p0) / unit, 1, 8); rkdMass(K, p0, p1, W0, d, SB_G, K.y1, K.stone, { band: true, fr: "swgs".repeat(m) }); if (n > W0 + 0.05) sbFlat(K.F, p0, p1, -n, -W0, K.y1, K.ledge); for (let l = 1; K.y1 + l * fh < top + 0.1; l++) rkdMass(K, p0, p1, n, d, K.y1 + (l - 1) * fh, K.y1 + l * fh, log, { k: "logs", band: true, fr: "swgs".repeat(m), plain: l > 1 }); };
  // (Galleries of logs from p0 to p1 before the wall at n, whose top is `top`: a floor, a rail and posts to each storey over the ground. The posts end at `pt`, which without it is the last rail.)
  const gallery = (p0: number, p1: number, n: number, deep: number, top: number, pt?: number) => { const F = 1 + Math.round((top - K.y1) / fh); const o = rkdOut(K, SB_LOW, n - deep), g = Math.max(o, -K.room), m = sbRound((p1 - p0) / 5.6, 1, 6), ps = Array.from({ length: m + 1 }, (_, i) => p0 + 0.2 + (p1 - p0 - 0.4) * i / m); for (let l = 1; l < F; l++) { const v = K.y1 + (l - 1) * fh; rkdBox(K, p0, p1, g, n, v - 0.05, v + 0.2, dark, "ft"); rkdFine(K, () => rkdBox(K, p0, p1, g, n, v - 0.05, v + 0.2, dark, "lru")); rkdRail(K, p0 + 0.05, p1 - 0.05, g + 0.03, v + 0.2, lerpColor(log, 0xe8c890, 0.25)); rkdGlow(K, p0 + 0.3, p1 - 0.3, g + 0.4, n, v - 0.062); } rkdPosts(K, ps, g + 0.1, SB_G, pt ?? K.y1 + (F - 2) * fh + 1.2, 0.26, dark, 0.9); };
  if (kind === 0) {   // A long roof between two stair towers of stone, with galleries along the logs.
    const a = 2.7, r = 3; body(0, w, 0); rkdGableP(K, 0, w, 0, d, y, r, T); gallery(a + 0.1, w - a - 0.1, 0, 1.2, y, y - 0.45); for (const p of [0.02, w - a - 0.02]) if (p + a < K.q0 || p > K.q1) { rkdMass(K, p, p + a, -Math.min(1, K.room), 3.4, SB_G, y + 1.1, K.stone, { fr: "sis" }); rkdHip(K, p, p + a, -Math.min(1, K.room), 3.4, y + 1.1, 1.5, 0.35, b.roof, dark); }
  } else if (kind === 1) {   // Gables in a row, each with its truss over a gallery.
    const n = sbRound(w / 7.5, 2, 5), g = w / n; body(0, w, 0.5); for (let i = 0; i < n; i++) rkdGableN(K, g * i, g * (i + 1), 0.5, d, y, g * 0.36, { ...T, eave: 0.05, fo: 1.4, truss: dark }); gallery(0.1, w - 0.1, 0.5, 1.6, y, y); for (let i = 1; i < n; i++) if (n < 4 || i % 2) rkdPier(K, g * i - 0.7, g * i + 0.7, 2.5, 3.9, y, y + g * 0.36 + 1.1, { pots: true });
  } else if (kind === 2) {   // A great hip with a high gabled hall in the middle, and a chimney each side of it.
    const m = Math.min(8, w * 0.4), a = Math.max(0, Math.min(w - m, K.pd - m / 2)), z = a + m, r = 2.8; body(0, w, 0.4); rkdHip(K, 0, w, 0.4, d, y, r, 0.8, b.roof, dark); const o = -Math.min(0.9, K.room + 0.2); for (const [p0, p1] of [[0.1, a], [z, w - 0.1]]) if (p1 - p0 > 3) gallery(p0, p1, 0.4, 0.95, y, y); rkdMass(K, a, z, o, 4, K.y1, y + 0.8, log, { k: "logs", fr: "sggggs" }); rkdBox(K, a, z, o, 0.4, K.y1 - 0.22, K.y1, dark, "flru"); rkdGableN(K, a, z, o, 5.6, y + 0.8, m * 0.4, { ...T, glass: true, truss: dark, bo: 0, hip: 2.8 }); for (const p of [a - 0.1, z - 1.2]) rkdPier(K, Math.max(0.02, p), Math.max(0.02, p) + 1.3, o - 0.1, 1.2, SB_G, y + 0.9 + m * 0.4, { taper: 0.14, pots: true });
  } else if (kind === 3) {   // A gabled wing forward at each end, and a deep gallery between.
    const a = Math.min(6.4, w * 0.32), r = a * 0.42, o = -Math.min(1.2, K.room); body(0, w, 1.2); rkdGableP(K, 0, w, 1.2, d, y, r + 0.6, T); gallery(a + 0.5, w - a - 0.5, 1.2, 2.1, y); for (const [p0, p1] of [[0, a], [w - a, w]]) { const g = p1 < q0 || p0 > q1 ? o : 0; for (let l = 0; l < f; l++) rkdMass(K, p0, p1, l ? g : g, 4, l ? K.y1 + (l - 1) * fh : SB_G, K.y1 + l * fh, l ? log : K.stone, { k: l ? "logs" : "stone", fr: l ? "swwws" : "sggs", frame: b.trim }); rkdGableN(K, p0, p1, g, d * 0.55, y, r, { ...T, truss: dark, eave: 0.4, flush: true }); } rkdPier(K, w * 0.36, w * 0.36 + 1.6, d * 0.55, d * 0.55 + 1.4, y + 0.6, y + r + 1.9, { pots: true });
  } else if (kind === 4) {   // One big gable at the far end, a long lower roof running from it, and a giant chimney at the turn.
    const a = Math.min(9, Math.max(5, w * 0.36)), lo = f > 2 ? y - fh : y, r = a * 0.4, go = q0 > a ? -Math.min(1, K.room) : W0; body(a, w, 0.5, lo); rkdGableP(K, a, w, 0.5, d, lo, 2.6, T); gallery(a + 1.9, w - 0.1, 0.5, 1.6, lo); for (let l = 0; l < f; l++) rkdMass(K, 0, a, l ? Math.min(0, go) : go, d, l ? K.y1 + (l - 1) * fh : SB_G, K.y1 + l * fh, l ? log : K.stone, { k: l ? "logs" : "stone", fr: l ? "sggsggs" : "sgggs", frame: null }); rkdGableN(K, 0, a, Math.min(0, go), d, y, r, { ...T, glass: true, truss: dark }); rkdPier(K, a + 0.05, a + 1.84, -Math.min(0.7, K.room), 1.8, SB_G, y + r + 1, { taper: 0.2, pots: true });
  } else {   // A long roof cut into houses by chimneys, with a wide dormer to each.
    const n = sbRound(w / 7, 2, 5), g = w / n, r = 3.2; body(0, w, 0); rkdGableP(K, 0, w, 0, d, y - 0.27, r, { ...T, cast: 2, fo: 1.1 }); for (let i = 0; i < n; i++) rkdDormer(K, g * (i + 0.5), g * 0.52, 0.9, d * 0.4, y + 0.1, 1.7, log, i % 2 === 0); for (let i = 0; i <= n; i++) { const p = i === 0 ? 0.03 : i === n ? w - 1.43 : g * i - 0.7; rkdPier(K, p, p + 1.4, -Math.min(0.5, K.room), 1.1, SB_G, y + 2.3, { taper: 0.12, pots: true }); } gallery(0.2, w - 0.2, 0, 1.1, y, y - 0.5);
  }
  rkdDoor(K, K.stone);
};

const RKD_MID: BuildingType["entries"] = [{ e: [ENTRY.recess, 1, 0, 1.4], w: 4 }, { e: [ENTRY.recess, 2, 0, 1.1], w: 3 }, { e: [ENTRY.flush, 3], w: 2.5 }, { e: [ENTRY.recess, 3, 0, 0.6], w: 2 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 1.5 }, { e: [ENTRY.flush, 0], w: 1 }];
const RKD_OLD: BuildingType["entries"] = [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 3 }, { e: [ENTRY.recess, 2, 0, 0.5], w: 2 }, { e: [ENTRY.stoop, 0, 2, 0.4], w: 1.5 }, { e: [ENTRY.porch, 2, 1, 0.9], w: 1.5 }];
const RKD_NEW: BuildingType["entries"] = [{ e: [ENTRY.recess, 1, 0, 1.2], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 3, 0, 0.7], w: 2.5 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.stoop, 1, 1, 0.4], w: 1 }];
const RKD_HALL: BuildingType["entries"] = [{ e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 2.5 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.7], w: 2 }];
export const ROCKHOUSE_TYPES: Record<string, BuildingType> = {
  quarrycottage: { draw: rkdQuarryCottage, years: [1884, 1926], width: [7, 13.5], depth: [9, 13], floors: [1, 2], mats: ["stone", "wood"], entries: RKD_OLD, done: [] },
  shingleledge: { draw: rkdShingleLedge, years: [1905, 1938], width: [7.5, 19], depth: [9, 13.4], floors: [1, 2], mats: ["wood", "stone"], entries: RKD_OLD, done: [] },
  parkhouse: { draw: rkdParkHouse, years: [1916, 1948], width: [8, 19], depth: [9, 13.4], floors: [1, 2], mats: ["stone", "wood"], entries: RKD_OLD, done: [] },
  boulderhouse: { draw: rkdBoulderHouse, years: [1934, 1966], width: [8.5, 19], depth: [9, 13.4], floors: [1, 2], mats: ["stone", "concrete"], entries: RKD_MID, done: [] },
  prowhouse: { draw: rkdProwHouse, years: [1949, 1978], width: [8, 19], depth: [9, 13.4], floors: [1, 2], mats: ["stone", "wood"], entries: RKD_MID, done: [] },
  ledgehouse: { draw: rkdLedgeHouse, years: [1952, 1996], width: [8, 19], depth: [9, 13.4], floors: [1, 3], mats: ["stone", "concrete"], entries: RKD_MID, done: [] },
  copperhouse: { draw: rkdCopperHouse, years: [1972, 2023], width: [7.5, 19], depth: [9, 13.4], floors: [1, 3], mats: ["metal", "wood"], entries: RKD_NEW, done: [] },
  gabionhouse: { draw: rkdGabionHouse, years: [1998, 2023], width: [8, 19], depth: [9, 13.4], floors: [1, 2], mats: ["stone", "metal"], entries: RKD_NEW, done: [] },
  shelfflats: { draw: rkdTerraceFlats, years: [1956, 2023], width: [13, 42], depth: [12, 14], floors: [2, 4], mats: ["concrete", "stone"], mid: true, entries: RKD_HALL, done: [] },
  lodgeflats: { draw: rkdLodgeFlats, years: [1912, 1996], width: [13, 42], depth: [11, 14], floors: [2, 3], mats: ["wood", "stone"], mid: true, entries: RKD_HALL, done: [] },
};
