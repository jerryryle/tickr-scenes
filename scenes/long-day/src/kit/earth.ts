// What the earth style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/earth/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE, FACADE_PALE_GLASS } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { SB_G, SB_LOW, SB_STEEL, sbArch, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "../streetdoors.ts";
import { houseTop } from "./house.ts";
import { KIT_LAMP, kitFine, kitFineIn } from "./kit.ts";
import { oacPlant } from "./oasis.ts";
import { shopOutSome, shopPanes } from "./shop.ts";

// A mass of earth over R from y0 to y1, its top inside a parapet `ph` tall, with its upper edge and its free corners worn soft by `r`. A corner is free at the
// front and at the back where the end is not a party wall. `faces` (0 front, 1 and 2 the ends, 3 the back) are the walls it draws. About 50 triangles, 34 of them afar.
// `square` says which ends have a sharp corner at the back, where another mass carries the back wall on, and `butt` which ends stand against the wall of a taller one.
export function ercMass(b: Building, s: Batch, R: SbRect, y0: number, y1: number, c: number, roof: number, o: { r?: number; ph?: number; faces?: number[]; square?: readonly [boolean, boolean]; butt?: readonly [boolean, boolean] } = {}) {
  const r = o.r ?? 0.24, ph = o.ph ?? 0.5, top = y1 - r, th = 0.32, lid = shade(c, 1.06), tag = o.faces ?? [0, 1, 2, 3];
  const free = [1, 2].map((q) => (!o.butt?.[q - 1] && (b.flank[q - 1] !== "party" || Math.abs(q === 1 ? R.a0 - b.a0 : b.a1 - R.a1) > 0.3) ? r : 0));
  for (const q of tag) {
    const sq = (e: number) => q === 3 && !!o.square?.[e], F = sbFace(b, s, R, q), front = q === 0 || q === 3, i0 = front ? (sq(0) ? 0 : free[0]) : free[q - 1], i1 = front ? (sq(1) ? 0 : free[1]) : free[q - 1], L = F.L, k = front ? r : free[q - 1];
    if (!front && !k) { sbQ(F, 0, L, 0, y0, y1, c); continue; }
    sbQ(F, i0, front || !o.square?.[q - 1] ? L - i1 : L, 0, y0, top, c);
    // (The sharp end of a back wall's worn edge, closed toward the front and to the side.)
    for (const e of [0, 1]) if (sq(e) && free[e]) { const t = e ? L : 0, v = e ? L - free[e] : free[e]; sbTri(F, [t, -r, top], [t, -r, y1], [v, -r, y1], [0, -1, 0], lid); sbTri(F, [t, 0, top], [t, -r, top], [t, -r, y1], [e ? 1 : -1, 0, 0], lid); }
    sbSlope(F, [i0, 0, top], [L - i1, 0, top], [L - i1, -r, y1], [i0, -r, y1], [0, 1, 1], lid);
    if (front) for (const [e, i] of [[0, i0], [1, i1]] as const) if (i) {
      const u = (t: number) => (e ? L - t : t), h = e ? 1 : -1;
      sbWall(F, u(0), -r, u(r), 0, h, 1, y0, top, shade(c, 0.97)); sbTri(F, [u(0), -r, top], [u(r), 0, top], [u(r), -r, y1], [h, 1, 1], lid);
    }
  }
  const F = sbFace(b, s, R, 0), D = R.n1 - R.n0, [p, q] = [free[0], F.L - free[1]];
  if ([0, 1, 2, 3].every((q) => tag.includes(q))) sbHides(b, F, 0, F.L, 0, D, y0, top, r / 2 + 0.02);   // (up to its worn edge, and inside its worn corners)
  sbFlat(F, p, q, -D + r, -r, y1 - ph, roof);
  kitFineIn(s, () => {
    sbFlat(F, p, q, -r - th, -r, y1, lid); sbFlat(F, p, q, -D + r, -D + r + th, y1, lid); sbFlat(F, p, p + th, -D + r + th, -r - th, y1, lid); sbFlat(F, q - th, q, -D + r + th, -r - th, y1, lid);
  });
  sbWall(F, p + th, -r - th, q - th, -r - th, 0, -1, y1 - ph, y1, shade(c, 0.9)); sbWall(F, p + th, -D + r + th, q - th, -D + r + th, 0, 1, y1 - ph, y1, shade(c, 0.9));
  kitFineIn(s, () => { sbWall(F, p + th, -D + r + th, p + th, -r - th, 1, 0, y1 - ph, y1, shade(c, 0.9)); sbWall(F, q - th, -D + r + th, q - th, -r - th, -1, 0, y1 - ph, y1, shade(c, 0.9)); });
}
// Beam ends in a row under a roof, `out` m proud, about `every` m apart. 8 triangles each, none afar.
export function ercBeams(F: SbFace, t0: number, t1: number, y: number, out: number, c: number, every = 0.9, at = 0) {
  const n = Math.max(2, Math.round((t1 - t0) / every)), r = 0.09; out = Math.min(out, y >= SB_LOW ? F.high : F.low - 0.01); if (out < 0.08) return;
  kitFineIn(F.s, () => { for (let i = 0; i < n; i++) {
    const t = t0 + (t1 - t0) * (i + 0.5) / n; sbQ(F, t - r, t + r, at + out, y - r, y + r, shade(c, 1.15)); sbFlat(F, t - r, t + r, at, at + out, y - r, shade(c, 0.75), -1);
    sbWall(F, t - r, at, t - r, at + out, -1, 0, y - r, y + r, c); sbWall(F, t + r, at, t + r, at + out, 1, 0, y - r, y + r, c);
  } });
}
// A small window deep in a thick wall, its middle at t and its foot on y: the glass, a shaded reveal at its head and one side, a painted frame `fr`, and on some a timber lintel or a
// sloped sill. 2 triangles afar.
export function ercWindow(F: SbFace, t: number, y: number, w: number, h: number, glass: SbCrop, cell: number, wall: number, fr: number, o: { lintel?: number; arch?: boolean; at?: number } = {}) {
  const at = o.at ?? 0, a = t - w / 2, d = t + w / 2; sbPic(F, a, d, at + 0.03, y, y + h, glass, 0xffffff, cell, Math.floor(y / 2.7));
  kitFineIn(F.s, () => {
    sbQ(F, a - 0.09, d + 0.09, at + 0.015, y - 0.09, y + h + 0.09, fr); sbQ(F, a, d, at + 0.045, y + h - 0.12, y + h, shade(wall, 0.5)); sbQ(F, a, a + 0.09, at + 0.045, y, y + h - 0.12, shade(wall, 0.62));
    if (o.arch) { const n = 6, r = w / 2 + 0.09, p = (i: number) => [t - Math.cos(Math.PI * i / n) * r, at + 0.015, y + h + 0.09 + Math.sin(Math.PI * i / n) * r * 0.8] as const; for (let i = 1; i <= n; i++) sbTri(F, [t, at + 0.015, y + h + 0.09], p(i - 1), p(i), [0, 1, 0], fr); }
    if (o.lintel !== undefined) { const L = [a - 0.28, d + 0.28] as const, u = y + h + 0.1; sbQ(F, L[0], L[1], at + 0.06, u, u + 0.24, o.lintel); sbFlat(F, L[0], L[1], at, at + 0.06, u + 0.24, shade(o.lintel, 1.1)); sbFlat(F, L[0], L[1], at, at + 0.06, u, shade(o.lintel, 0.6), -1); }
  });
}
export const ERH_CREAM = 0xffe2b0, ERH_NIGHT = 0x35505e;   // (aux.z tags: an amber lamp after dark, and a face that shines in its own colour then; a lamp's colour, and dark glass)
// Glass whose rooms are lit in warm lamplight alone (facade.ts gives that to the Victorian kinds): a casement of small panes, and a clear pane.
export const ERH_CASE: SbCrop = [FACADE.VICT_GRAND, 44, 28, 84, 104], ERH_PANE: SbCrop = [sbVar(FACADE.VICT_GRAND, 2), 67, 66, 82, 103];
// A box of the building: along the front (t), in from the front line (n) and up (y).
interface ErhBox { t0: number; t1: number; n0: number; n1: number; y0: number; y1: number }
export interface ErhMass extends ErhBox { c: number; blank?: boolean; round?: boolean; mark?: number }
export interface ErhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; cell: number;
  E: Entry | null; door: number; D: number;   // the entrance, its middle on the front, and how far back it stands
  left: boolean;                              // whether the longer run is to the left of the door
  da: number; db: number;                     // the door's part of the front, as p
  ky: number; py: number; y1: number; fh: number;   // the height nothing hangs under at the door, a porch's top, the ground floor's top, and a storey above it
  soft: number;                               // how far the masses' edges are worn off
  wood: number; pale: number; lid: number;    // dark timber, a lighter earth, and the roofs
  later: (() => void)[];                      // the solids' faces, which are drawn once every mass is known (erhFlush)
  masses: ErhMass[]; no: ErhBox[]; room: number;   // what is built, where no window goes, and how many windows a wall may still have
}
export function erhStart(b: Building, s: Batch, rnd: Rand, o: { fh?: number; soft?: number; low?: boolean } = {}): ErhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), w = F.L, door = b.door - b.a0, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85], left = door > w / 2;
  const [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, py = ky + 0.08, D = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const y1 = py + (o.low ? 0.42 : 0.46 + 0.4 * M(4)), r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: y1 };
  return { b, s, M, Mi, R, F, w, d: b.d, cell: Math.floor(rnd() * 40), E, door, D, left, da: q0 < 1.15 ? 0 : q0, db: w - q1 < 1.15 ? w : q1, ky, py, y1, fh: o.fh ?? 2.8, soft: o.soft ?? 0.22,
    wood: lerpColor(b.trim, 0x5e3f28, 0.82), pale: lerpColor(b.wall, 0xfaf0dc, 0.5), lid: b.roof, later: [], masses: [], room: 16, no: [{ t0: k[0], t1: k[1], n0: -9, n1: D + 0.02, y0: 0, y1: D ? E!.top + 0.35 : ky }, { t0: left ? k[0] - 0.4 : k[1], t1: left ? k[0] : k[1] + 0.4, n0: D - 0.1, n1: D + 0.02, y0: SB_G + 1.7, y1: SB_G + 2.3 }] };
}
export const erhT = (K: ErhKit, p0: number, p1: number): [number, number] => (K.left ? [p0, p1] : [K.w - p1, K.w - p0]);
export const erhX = (K: ErhKit, p: number) => (K.left ? p : K.w - p);
// The front's face moved `n` in, whose t still runs over the whole front.
export const erhAt = (K: ErhKit, n: number): SbFace => sbFace(K.b, K.s, { ...K.R, n0: K.R.n0 + n }, 0);
// A mass's face: the front one runs over the whole front, and a side one from the front line in.
export const erhFaceOf = (K: ErhKit, m: ErhBox, q: number): SbFace => (q ? sbFace(K.b, K.s, { ...K.R, a0: K.R.a0 + m.t0, a1: K.R.a0 + m.t1 }, q) : erhAt(K, m.n0));

// ---- masses ------------------------------------------------------------------------------------------
export interface ErhPut { y0?: number; n1?: number; c?: number; r?: number; ph?: number; faces?: number[]; blank?: boolean; row?: boolean }   // (`row`: its neighbours carry its back wall on)
// (No top lies level with the top or the sunken roof of a mass it overlaps, and no front in the plane of another.)
function erhClear(K: ErhKit, t0: number, t1: number, n0: number, n1: number, y0: number, y1: number): [number, number] {
  const over = (m: ErhMass) => m.t0 < t1 && m.t1 > t0 && m.n0 < n1 && m.n1 > n0; for (let i = 0; i < 9; i++) { if (K.masses.some((m) => over(m) && [0, 0.5, -0.5].some((e) => Math.abs(m.y1 - y1 - e) < 0.03))) y1 += 0.06; if (K.masses.some((m) => over(m) && Math.abs(m.n0 - n0) < 0.02 && m.y1 > y0 && m.y0 < y1)) n0 += 0.04; }
  return [n0, y1];
}
export function erhPut(K: ErhKit, p0: number, p1: number, n0: number, y1: number, o: ErhPut = {}): ErhMass {
  const [t0, t1] = erhT(K, p0, p1); [n0, y1] = erhClear(K, t0, t1, n0, K.d - (o.n1 ?? 0), o.y0 ?? SB_G, y1); const m: ErhMass = { t0, t1, n0, n1: K.d - (o.n1 ?? 0), y0: o.y0 ?? SB_G, y1, c: o.c ?? K.b.wall, blank: o.blank, mark: !o.faces || o.faces[0] === 0 ? K.s.mark() : undefined };   // (mark: its front, the first quad it draws)
 
  ercMass(K.b, K.s, { a0: K.R.a0 + t0, a1: K.R.a0 + t1, n0: K.R.n0 + n0, n1: K.R.n0 + m.n1 }, m.y0, y1, m.c, K.lid, { r: o.r ?? K.soft, ph: o.ph, faces: o.faces, square: o.row ? [t0 > 0.05, t1 < K.w - 0.05] : undefined }); K.masses.push(m); houseTop(K, y1); return m;
}

// ---- openings ----------------------------------------------------------------------------------------
// The stretches of a mass's wall between ya and yb that nothing stands before, as t on its face (erhFaceOf).
export function erhFree(K: ErhKit, m: ErhBox, q: number, ya: number, yb: number, edge = 0.4): [number, number][] {
  const at = q === 0 ? m.n0 - 0.05 : q === 1 ? m.t0 - 0.05 : m.t1 + 0.05; let L: [number, number][] = [q ? [m.n0 + edge, m.n1 - edge] : [m.t0 + edge, m.t1 - edge]];
  for (const B of [...K.masses, ...K.no]) {
    if (B === m || B.y0 >= yb || B.y1 <= ya || !(q ? B.t0 < at && B.t1 > at : B.n0 < at && B.n1 > at)) continue; const g = edge ? 0.22 : 0;
    const [a, z] = q ? [B.n0 - g, B.n1 + g] : [B.t0 - g, B.t1 + g]; L = L.flatMap(([u, v]): [number, number][] => [[u, Math.min(v, a)], [Math.max(u, z), v]]).filter(([u, v]) => v - u > 0.05);
  }
  return L;
}
export interface ErhLook { w: number; h: number; sill: number; pitch: number; crop?: SbCrop; fr?: number; lintel?: number; arch?: boolean; loose?: number; shutter?: number; pediment?: number }
export function erhWin(K: ErhKit, F: SbFace, t: number, y: number, L: ErhLook, wall: number, w = L.w, h = L.h) {
  ercWindow(F, t, y, w, h, L.crop ?? ERH_CASE, K.cell++, wall, L.fr ?? K.b.trim, { lintel: L.lintel, arch: L.arch });
  kitFine(K, () => {
    if (L.crop === ERH_PANE) for (let i = 1, n = sbRound(w / 0.8, 1, 5); i < n; i++) { const x = t - w / 2 + w * i / n; sbQ(F, x - 0.04, x + 0.04, 0.045, y, y + h - 0.12, L.fr ?? K.b.trim); }
    if (L.shutter !== undefined) for (const e of [t - w / 2 - 0.13 - w * 0.4, t + w / 2 + 0.13]) sbQ(F, e, e + w * 0.4, 0.03, y - 0.06, y + h + 0.06, L.shutter);
    if (L.pediment !== undefined) { const u = y + h + 0.09, x = w / 2 + 0.24; sbQ(F, t - x, t + x, 0.05, u, u + 0.12, L.pediment); sbTri(F, [t - x, 0.05, u + 0.12], [t + x, 0.05, u + 0.12], [t, 0.05, u + 0.42], [0, 1, 0], L.pediment); }
  });
}

// ---- porches, doors and lamps ------------------------------------------------------------------------
// The door, with a lantern beside it, a timber over a recessed one, and the path to it.
export function erhDoor(K: ErhKit, frame = K.b.trim, lintel = K.wood) {
  erhFlush(K); erhGaps(K); for (const m of K.masses) if (m.mark !== undefined && erhPorched(K, m.t0, m.t1, m.n0)) erhWash(K, m.mark, m.mark + 6);
  const { b, s, E } = K, m = s.mark(), stone = lerpColor(b.wall, 0xe8dcc4, 0.45); if (!E) { sbEntry(b, K.F, K.door, "plain", SB_G + 3); return; }
  if (!K.D) drawEntry(s, b, { stone, wood: frame, wall: shade(b.wall, 0.82) }); else lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
  const G = erhAt(K, K.D), L = E.lane; kitFine(K, () => {
    if (K.D) { sbFlat(K.F, K.door - L, K.door + L, 0.002 - K.D, b.n0 - 0.05, SB_G + 0.022, stone); sbQ(G, K.door - L, K.door + L, 0.05, E.top + 0.02, E.top + 0.24, lintel); sbFlat(G, K.door - L, K.door + L, 0, 0.05, E.top + 0.02, shade(lintel, 0.7), -1); }
    const t = K.door + (K.left ? -1 : 1) * (E.keep[1] - b.door + 0.17), y = SB_G + 1.75; if (t < 0.3 || t > K.w - 0.3 || K.masses.some((q) => q.t0 < t + 0.2 && q.t1 > t - 0.2 && q.n0 < K.D - 0.03)) return;
    if (!K.masses.some((q) => q.t0 < t - 0.2 && q.t1 > t + 0.2 && Math.abs(q.n0 - K.D) < 0.03 && q.y0 < 1)) return; sbQ(G, t - 0.12, t + 0.12, 0.046, y, y + 0.42, ERH_CREAM, KIT_LAMP); sbQ(G, t - 0.16, t + 0.16, 0.046, y + 0.42, y + 0.5, K.wood);
  });
}

// ---- walls, gates and yards --------------------------------------------------------------------------
// Plants of a dry garden, pots and boulders before the house, `edge` m or more from the pavement, where nothing stands.
export function erhPlants(K: ErhKit, count: number, edge: number, kinds: readonly number[] = [0, 3, 1, 0, 2]) {
  const { b, w, M } = K, L = (K.E?.lane ?? 0.9) + 1.05, deep = b.n0 - edge; if (deep < 0.5) return;
  kitFine(K, () => { for (let i = 0; i < count; i++) {
    const t = 0.7 + (w - 1.4) * (i + 0.15 + 0.7 * M(70 + i)) / count, kd = kinds[Math.floor(M(90 + i) * kinds.length)], big = Math.min(1, deep * 0.6), n = -deep + Math.max(kd === 2 ? 0.6 : Math.max(0.35, 0.95 * big - edge), deep * 0.6 * M(80 + i)), h = kd === 2 ? 2.1 + M(95 + i) : (kd === 3 ? 0.75 : 0.85) * big;   // (n: in from the front line, so below 0)
    if (Math.abs(t - K.door) < L || [...K.masses, ...K.no].some((m) => m.y0 < 1 && m.y1 > 0.5 && m.n0 > -8 && m.t0 < t + 0.45 && m.t1 > t - 0.45 && m.n0 < n + 0.5)) continue; oacPlant(b, K.s, b.a0 + t, b.n0 + n, SB_G, h, kd, b.model + i * 7);
  } });
}

// ---- crisp solids and rammed earth -------------------------------------------------------------------
// A sloped quad with an aux tag: a lamp, a glow, or (with `v`) a tile at one place.
export function erhTag(F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag: number, ay = 0) {
  const P = [p, q, r, v].map((k) => { const [x, z] = sbPt(F, k[0], k[1]); return [x, k[2], z] as const; }), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]), f: [number, number, number] = [H[0] - O[0], h[2], H[1] - O[1]];
  F.s.aux.set(0.5, ay, tag); F.s.tri(...P[0], ...P[1], ...P[2], c, f, true); F.s.tri(...P[0], ...P[2], ...P[3], c, f, true); F.s.aux.set(0, 0, -1);
}
// The layers of a rammed-earth house: the foot of each, its colour and how it wavers. Light from lamps at the wall's foot grazes the lowest after dark (ERH_GRAZE: facade.ts floodlights a wall of this tile from its foot).
export interface ErhLayer { y: number; c: number; k: number; in: number; h: number; c2: number }
export const ERH_GRAZE = FACADE_PALE_GLASS + FACADE.BLANK;
// How high a layer's foot is at a place on the lot (a from its left end, n from the front line). Every wall asks here, so the layers meet at the corners.
export const erhWave = (l: ErhLayer, a: number, n: number) => l.y + 0.1 * Math.sin(a * 0.62 + l.k) + 0.06 * Math.sin(a * 1.31 - n * 0.9 + l.k * 2) + 0.05 * Math.sin(n * 0.7 + l.k * 3);
// The layers on a face over a..z and y0..y1, at `o`. Wide ones fill the wall, and close by each has a narrower one of another earth in it, over a dark seam.
export function erhStrata(K: ErhKit, L: ErhLayer[], F: SbFace, a: number, z: number, y0: number, y1: number, o = 0, step = 3.5, seams = true) {
  if (z - a < 0.02 || y1 - y0 < 0.02) return; const n = Math.max(1, Math.round((z - a) / step)), at = (l: ErhLayer, t: number) => erhWave(l, F.a + F.da * t + F.oa * o - K.b.a0, F.n + F.dn * t + F.on * o - K.b.n0), lim = (y: number) => Math.max(y0, Math.min(y1, y));
  for (let i = 0; i < n; i++) {
    const t0 = a + (z - a) * i / n, t1 = a + (z - a) * (i + 1) / n;
    for (let j = 0; j < L.length; j++) {
      const l = L[j], u = L[j + 1], p = lim(j ? at(l, t0) : -9), q = lim(j ? at(l, t1) : -9), r = u ? lim(at(u, t1)) : y1, v = u ? lim(at(u, t0)) : y1; if (v - p < 0.002 && r - q < 0.002) continue;
      erhTag(F, [t0, o, p], [t1, o, q], [t1, o, r], [t0, o, v], [0, 1, 0], l.c, ERH_GRAZE, Math.max(0.01, (l.y + 0.2 - SB_G) / 1.25));
    }
    if (seams) kitFine(K, () => { for (let j = 0; j < L.length; j++) {
      const l = L[j], put = (up: number, h: number, c: number, e: number) => { const p = lim(at(l, t0) + up), q = lim(at(l, t1) + up), r = lim(at(l, t1) + up + h), v = lim(at(l, t0) + up + h); if (v - p > 0.012 || r - q > 0.012) erhTag(F, [t0, o + e, p], [t1, o + e, q], [t1, o + e, r], [t0, o + e, v], [0, 1, 0], c, ERH_GRAZE, Math.max(0.01, (l.y + 0.3 - SB_G) / 1.25)); };
      const e = j % 2 ? 0.013 : 0.017; if (j) { put(l.in, l.h, l.c2, e); if (j % 2) put(l.in - 0.06, 0.06, shade(l.c, 0.8), e); }   // (Two seams that meet lie at two depths.)
    } });
  }
}
// An opening through a solid's front: from p to p, from y to y, its glass `dep` back. `lamp` lights all of it after dark, `bar` is the lintel over it, and `door` leaves it open to a door.
export interface ErhHole { p0: number; p1: number; y0: number; y1: number; dep?: number; lamp?: boolean; bar?: number; light?: number; open?: boolean; frame?: boolean }
export interface ErhSolid { y0?: number; c?: number; L?: ErhLayer[] | null; holes?: ErhHole[]; sides?: ErhHole | null; faces?: number[]; lid?: number; frame?: number; roofed?: boolean }   // (`roofed`: a pitched roof lies on it)
// Glass over a..z of a face, `n` lights across.
export function erhGlass(K: ErhKit, F: SbFace, a: number, z: number, o: number, y0: number, y1: number, lamp = false, fr = 0x4a4038, pitch = 1.5) {
  if (z - a < 0.1) return; const n = Math.max(1, Math.ceil((z - a) / pitch - 0.15)), m = Math.max(1, Math.ceil((y1 - y0) / 2.4 - 0.15)), g = Math.ceil(n / 2);
  if (lamp) sbQ(F, a, z, o, y0, y1, ERH_NIGHT, KIT_LAMP); else for (let i = 0; i < g; i++) for (let j = 0; j < m; j++) sbPic(F, a + (z - a) * i / g, a + (z - a) * (i + 1) / g, o, y0 + (y1 - y0) * j / m, y0 + (y1 - y0) * (j + 1) / m, ERH_PANE, 0xffffff, K.cell++, j);
  // (A lit pane keeps its bars afar, so no broad face of light has none.)
  const bars = (from: number, to: number) => { for (let i = from; i < to; i++) { const t = a + (z - a) * i / n; sbQ(F, Math.max(a, t - 0.045), Math.min(z, t + 0.045), o + 0.014, y0, y1, fr); } }; if (lamp) bars(1, n); kitFine(K, () => { bars(0, lamp ? 1 : n); bars(n, n + 1); for (let j = 1; j < m; j++) { const y = y0 + (y1 - y0) * j / m; sbQ(F, a, z, o + 0.028, y - 0.045, y + 0.045, fr); } });
}
// The parts of a mass's side that no other mass stands against or has drawn already in the same plane: [from, to, foot, top], n in from the front line.
function erhBare(K: ErhKit, m: ErhMass, q: number): [number, number, number, number][] {
  const at = q === 1 ? m.t0 - 0.05 : m.t1 + 0.05; let L: [number, number, number, number][] = [[m.n0, m.n1, m.y0, m.y1]];
  const me = K.masses.indexOf(m), side = (B: ErhMass) => (q === 1 ? B.t0 - m.t0 : B.t1 - m.t1); for (const [i, B] of K.masses.entries()) { if (B === m || B.round || (B.t0 >= at || B.t1 <= at) && !(i < me && Math.abs(side(B)) < 0.012)) continue; L = L.flatMap(([a, z, u, v]): [number, number, number, number][] => { const p = Math.max(a, B.n0), r = Math.min(z, B.n1), e = Math.max(u, B.y0), f = Math.min(v, B.y1); return p >= r || e >= f ? [[a, z, u, v]] : [[a, p, u, v], [r, z, u, v], [p, r, u, e], [p, r, f, v]]; }).filter(([a, z, u, v]) => z - a > 0.003 && v - u > 0.02); }
  return L;
}
// A wall lit from its foot after dark, as the layers of rammed earth are: what was drawn from mark a to z is given that tile (ERH_GRAZE).
function erhWash(K: ErhKit, a: number, z: number) {
  const { aux, pos } = K.s.view(); if (aux) for (let i = a; i < z; i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = 0.5; aux[i * 3 + 1] = Math.max(0.01, (pos[i * 3 + 1] - SB_G) * 0.75); aux[i * 3 + 2] = ERH_GRAZE; }
}
// Whether a front `n0` in over t0..t1 is the door's, or stands under a porch.
const erhPorched = (K: ErhKit, t0: number, t1: number, n0: number) => (t0 < K.door && t1 > K.door && Math.abs(n0 - K.D) < 0.1) || K.no.some((B) => B.y1 > SB_G + 2.6 && B.n0 < n0 - 0.8 && B.n0 > -1 && Math.abs(B.n1 - n0) < 0.15 && B.t0 < t1 - 0.5 && B.t1 > t0 + 0.5);
// Small deep windows, two or three to a storey, in the solid wall of each side over a gap: a dark reveal and a pane.
function erhGaps(K: ErhKit) {
  for (const q of [1, 2]) if (K.b.flank[q - 1] === "gap") for (const [i, m] of [...K.masses].entries()) {
    const side = q === 1 ? m.t0 : K.w - m.t1; if (m.round || side > (m.y0 > 1 ? 6 : 0.9) || m.n1 - m.n0 < 2.4) continue; const F = erhFaceOf(K, m, q), L = Math.max(1, Math.round((m.y1 - m.y0 - 0.6) / K.fh));
    for (let f = 0, last = -9; f < L; f++) {
      const y = Math.min(m.y1 - 1.5, (m.y0 < 1 ? SB_G + (f ? K.y1 - SB_G + (f - 1) * K.fh : 0) : m.y0 + 0.35 + f * K.fh) + 1); if (y < Math.max(last + 1.7, m.y0 + 0.6)) break; last = y;
      for (const [a, z] of erhFree(K, m, q, y - 0.1, y + 1.05, 0.7)) { const l = z - a; if (l < 1) continue; const n = sbRound(l / 4, 1, 3); for (let j = 0; j < n; j++) {
        const w = [0.4, 0.62, 0.5][(i + j + f) % 3], t = a + l * (j + 0.5 + 0.2 * (K.M(400 + i * 7 + j) - 0.5)) / n; sbPic(F, t - w + 0.12, t + w, 0.028, y, y + 0.83, ERH_PANE, 0xffffff, K.cell++); kitFine(K, () => { sbQ(F, t - w, t + w, 0.028, y + 0.83, y + 0.95, shade(m.c, 0.5)); sbQ(F, t - w, t - w + 0.12, 0.028, y, y + 0.83, shade(m.c, 0.62)); });
        const e = q === 1 ? m.t0 : m.t1; K.no.push({ t0: e - 0.1, t1: e + 0.1, n0: t - w, n1: t + w, y0: y, y1: y + 0.95 });
      } }
    }
  }
}
const erhFlush = (K: ErhKit) => { for (const f of K.later) f(); K.later.length = 0; };
// A solid with sharp edges over p0..p1 and n0..n1 up to y1, in plaster of one colour or (`L`) in layers, with real openings through its front and through its sides on a street.
export function erhSolid(K: ErhKit, p0: number, p1: number, n0: number, n1: number, y1: number, o: ErhSolid = {}): ErhMass {
  const { b, s } = K, [t0, t1] = erhT(K, p0, p1), c = o.c ?? b.wall, y0 = o.y0 ?? SB_G; [n0, y1] = erhClear(K, t0, t1, n0, n1, y0, y1); const m: ErhMass = { t0, t1, n0, n1, y0, y1, c }, fr = o.frame ?? K.wood; K.masses.push(m); houseTop(K, y1);
  K.later.push(() => {
  for (const q of o.faces ?? [0, 1, 2, 3]) {
    const F = q === 3 ? sbFace(b, s, { ...K.R, n1: K.R.n0 + n1 }, 3) : erhFaceOf(K, m, q), [a0, z] = q === 0 || q === 3 ? [t0, t1] : [n0, n1], rim = y0 > 1 ? 6 : 0.17, edge = q === 1 ? t0 < rim : q === 2 ? t1 > K.w - rim : false, col = q === 0 ? c : shade(c, 0.97);
    // (A side hides what its neighbours cover.)
    const skin = (u: number, v: number, ya: number, yb: number) => { if (v - u < 0.003 || yb - ya < 0.012) return; if (q && (v - u < 0.09 || yb - ya < 0.12 && yb > y1 - 0.01)) sbQ(F, u, v, 0, ya, yb, o.L && yb - ya < 0.12 ? shade(o.L[o.L.length >> 1].c, 0.98) : col); else if (o.L && q < 3 && !(edge && b.flank[q - 1] === "party")) erhStrata(K, o.L, F, u, v, ya, yb, 0, q && !edge ? 99 : 3.5, !(q === 0 && !K.D && n0 < 0.03 && u < K.no[0].t1 && v > K.no[0].t0)); else if (o.L && q < 3) erhStrata(K, o.L, F, u, v, ya, yb, 0, 99, false); else { const at = s.mark(); sbQ(F, u, v, 0, ya, yb, col); if (!q && erhPorched(K, t0, t1, n0)) erhWash(K, at, s.mark()); } };
    // (Where an earlier mass has the front of a side on the street, this one's openings begin behind it.)
    const bare = q === 1 || q === 2 ? erhBare(K, m, q) : [], twin = edge ? K.masses.slice(0, K.masses.indexOf(m)).filter((B) => !B.round && Math.abs(q === 1 ? B.t0 - t0 : B.t1 - t1) < 0.012 && B.n0 < n1 && B.n1 > n0 && Math.min(B.y1, y1) - Math.max(B.y0, y0) > 0.7) : [], a = twin.length && twin.every((B) => B.n0 < n0 + 0.3) ? Math.min(n1, Math.max(...twin.map((B) => B.n1))) : a0, open = (a > a0 || !twin.length) && (!edge || bare.some((r) => (r[1] - r[0]) * (r[3] - r[2]) > 0.6 * (n1 - a) * (y1 - y0)));
    let H: ErhHole[] = q === 0 || q === 3 ? (o.holes ?? []).filter((h) => !q || (h.open && n1 - n0 < (h.dep ?? 0.42) + 0.05)).map((h) => { const [u, v] = erhT(K, h.p0, h.p1); return { ...h, p0: u, p1: v }; }).filter((h) => h.p1 - h.p0 > 0.2 && h.y1 > h.y0 + 0.2) : [];
    if (edge && b.flank[q - 1] === "street" && o.sides && open && n1 - a > 2.4) { const n = sbRound((n1 - a - 0.6) / 3.3, 1, 4), p = (n1 - a - 0.6) / n, hw = Math.min(p * 0.36, (o.sides.p1 - o.sides.p0) / 2); H = Array.from({ length: n }, (_, i) => ({ ...o.sides!, p0: a + 0.3 + p * (i + 0.5) - hw * (i % 2 ? 0.55 : 1), p1: a + 0.3 + p * (i + 0.5) + hw * (i % 2 ? 0.55 : 1) }));
      // (A side of two storeys or more has tall slots in turn with a square window, high or low.)
      if (o.sides.y1 > y1) H = H.map((h) => ({ ...h, y0: Math.min(h.y0, y1 - 1), y1: y1 - 0.45 }));   // (A low top has low windows.)
      if (y1 - y0 > 4.4 && o.sides.y1 - o.sides.y0 < 3) H = H.map((h, i) => { const x = (h.p0 + h.p1) / 2; if ((i + K.Mi(60, 2)) % 2 && n > 1) { const r = Math.min(0.95, p * 0.36), y = i % 4 < 2 ? y1 - 0.75 - 2 * r : h.y0; return { ...h, p0: x - r, p1: x + r, y0: y, y1: y + 2 * r }; } return { ...h, p0: x - 0.27, p1: x + 0.27, y0: y0 + 0.75, y1: y1 - 0.7, bar: undefined }; }); }
    // (No sill lies level with a roof that runs in under it.)
    for (const h of H) if (K.masses.some((B) => B !== m && B.t0 < t1 && B.t1 > t0 && B.n0 < n1 && B.n1 > n0 && Math.abs(B.y1 + 0.007 - h.y0) < 0.025)) h.y0 += 0.05;
    // (The wall between the openings stands full height, and the rest lies under and over each.)
    if ((q === 1 || q === 2) && !H.length) { for (const r of bare) skin(...r); continue; }
    if (a > a0) for (const r of bare) if (r[1] <= a + 0.01) skin(...r);
    H.sort((u, v) => u.p0 - v.p0); let at = a;
    for (const h of H) {
      const u = Math.max(at, h.p0), v = Math.min(z, h.p1), e = -(h.dep ?? 0.42); if (v - u < 0.15) continue; skin(at, u, y0, y1); skin(u, v, y0, h.y0); skin(u, v, h.y1, y1); at = v; if (q === 3) continue; const dk = shade(o.L ? o.L[3].c : c, 0.78);
      if (h.y0 > y0 + 0.03 || !h.open) kitFine(K, () => sbFlat(F, u, v, e, 0, h.y0 + (h.y0 < y0 + 0.03 ? 0.012 : 0), shade(c, 1.04))); sbFlat(F, u, v, e, 0, h.y1, shade(dk, 0.75), -1); if (u > a + 0.02) sbWall(F, u, e, u, 0, 1, 0, h.y0, h.y1, dk); if (v < z - 0.02) sbWall(F, v, e, v, 0, -1, 0, h.y0, h.y1, dk);
      if (!h.open) erhGlass(K, F, u, v, e, h.y0, h.y1, h.lamp, fr, h.light);
      if (h.bar !== undefined) { const [k0, k1] = [Math.max(a + 0.02, u - 0.35), Math.min(z - 0.02, v + 0.35)]; sbQ(F, k0, k1, 0.03, h.y1, h.y1 + 0.2, h.bar); kitFine(K, () => { sbFlat(F, k0, k1, 0, 0.03, h.y1 + 0.2, shade(h.bar!, 1.2)); sbFlat(F, k0, k1, 0, 0.03, h.y1, shade(h.bar!, 0.6), -1); }); }
      if (h.frame && !h.open) kitFine(K, () => { const x = Math.min(0.24, F.low - 0.02), w = 0.09, k = h.bar ?? fr; for (const [g, i] of [[u, 1], [v - w, 0]] as const) { sbQ(F, g, g + w, x, h.y0, h.y1, k); sbWall(F, i ? g : g + w, e, i ? g : g + w, x, i ? -1 : 1, 0, h.y0, h.y1, shade(k, 0.9)); sbWall(F, i ? g + w : g, e, i ? g + w : g, x, i ? 1 : -1, 0, h.y0, h.y1, shade(k, 0.7)); } for (const [g, i] of [[h.y0, 0], [h.y1 - w, 1]] as const) { sbQ(F, u + w, v - w, x, g, g + w, k); sbFlat(F, u + w, v - w, e, x, i ? g : g + w, shade(k, 0.8), i ? -1 : 1); } sbFlat(F, u, v, 0, x, h.y1 - 0.001, shade(k, 1.15)); });
    }
    skin(at, z, y0, y1);
  }
  // (Its top: a worn edge of its own colour round the roof.)
  const F = K.F, top = o.L ? o.L[(o.L.length >> 1)].c : c; if (o.roofed) { sbFlat(F, t0 + 0.04, t1 - 0.04, -n1 + 0.04, -n0 - 0.04, y1 - 0.06, shade(top, 0.8)); return; }
  // (The edge is left out where a storey stands on it: a sliver of it beside that storey's wall would draw as a dashed line.)
  let R: [number, number, number, number][] = [[t0, t1, n0, n1]]; for (const B of K.masses) if (B !== m && !B.round && B.y0 > 1 && B.y0 < y1 - 0.03 && B.y1 > y1 + 0.3 && B.t0 < t1 && B.t1 > t0 && B.n0 < n1 && B.n1 > n0) { const u0 = B.t0 < t0 + 0.06 ? t0 : B.t0 + 0.03, u1 = B.t1 > t1 - 0.06 ? t1 : B.t1 - 0.03, v0 = B.n0 + 0.03, v1 = B.n1 > n1 - 0.06 ? n1 : B.n1 - 0.03; R = R.flatMap(([a, z, p, q]): [number, number, number, number][] => { const e = Math.max(a, u0), f = Math.min(z, u1), g = Math.max(p, v0), h = Math.min(q, v1); return e >= f || g >= h ? [[a, z, p, q]] : [[a, z, p, g], [a, z, h, q], [a, e, g, h], [f, z, g, h]]; }).filter(([a, z, p, q]) => z - a > 0.001 && q - p > 0.001); }
  for (const [a, z, p, q] of R) sbFlat(F, a, z, -q, -p, y1, shade(top, 1.06)); if (t1 - t0 > 1.4 && n1 - n0 > 1.4) kitFine(K, () => sbFlat(F, t0 + 0.4, t1 - 0.4, -n1 + 0.4, -n0 - 0.4, y1 + 0.014, o.lid ?? K.lid));
  });
  return m;
}
export const ERS_TIMBER = 0x7a4c2e;
// (Every pane is cut from the old shop windows' glass, over the goods: three lights with a transom. That kind of tile is lit only in warm lamplight after dark.)
export const ERS_PANE = shopPanes(2);
export type ErsLine = [number, number][];   // [along a face, height] from left to right
export interface ErsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; L: number; fr: number[]; E: Entry | null; cell: number;
  t: number; hw: number;   // the door's middle on the front, and the half width of what its bay keeps clear
  D: number;               // how deep the porch before the door is, or 0
  right: boolean;          // whether the longer stretch of front lies to the right of the door
  c: number; hi: number; wood: number; paint: number; lid: number;   // the colours of its walls, its pale trim, its timber, its painted frames and its roof
  holes: ErsLine;          // the openings of its front's base, along the front
}

// ---- pieces --------------------------------------------------------------------------------------------
// A lantern on a wall at `o`, its middle at y. Its amber glass stays afar.
export const ersLamp = (F: SbFace, t: number, y: number, o: number) => { if (t > 0.2 && t < F.L - 0.2) { kitFine(F, () => sbQ(F, t - 0.18, t + 0.18, o + 0.012, y - 0.28, y + 0.32, 0x4a3426)); sbQ(F, t - 0.13, t + 0.13, o + 0.026, y - 0.21, y + 0.21, 0xffd890, KIT_LAMP); } };
export const ersWaver = (K: ErsKit, i: number, a: number, n: number) => 0.075 * Math.sin((a - K.b.a0) * 0.62 + n * 0.71 + i * 2.1 + K.M(150) * 6) + 0.04 * Math.sin((a - K.b.a0) * 1.37 - n * 1.1 + i * 1.3);
export type ErsSkin = (F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number) => void;
export const ersPlain = (K: ErsKit): ErsSkin => (F, t0, t1, y0, y1, c) => { if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; if (K.b.mat === "stone") sbQ(F, t0, t1, 0, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), t0 / 3.4, (t1 - t0) / 3.4, y0 / 3.4, (y1 - y0) / 3.4); else sbQ(F, t0, t1, 0, y0, y1, c); };

// ---- the base ------------------------------------------------------------------------------------------
// What fills an opening: plate glass, an old shop window, one sheet of glass, small steel panes, a door that rolls up or a pair of timber gates. "deep" is a small window in a
// solid stretch, and "wall" a solid stretch.
export type ErsFill = "shop" | "old" | "glass" | "steel" | "roll" | "gate" | "deep" | "wall";
export interface ErsBase { y1: number; head: number; pitch: number; pier: number; rec: number; c: number; fill: ErsFill | ((i: number, n: number, seg: number) => ErsFill); sill?: number; frame?: number; lintel?: number; arch?: boolean; most?: number; skin?: ErsSkin; covered?: boolean }   // (`covered`: a porch or a brow stands over its front)
export function ersFilled(K: ErsKit, F: SbFace, fill: ErsFill, t0: number, t1: number, y0: number, y1: number, o: number, i: number) {
  const { b, cell, hi } = K, m = (t0 + t1) / 2;
  if (fill === "shop") sbPic(F, t0, t1, o, y0, y1, [sbOldShop(b.shop + (i >> 1))[0], 6, 26, 122, 106], 0xffffff, cell + i);
  else if (fill === "old") sbPic(F, t0, t1, o, y0, y1, sbOldShop(b.shop + i), b.year < 1913 ? lerpColor(hi, b.accent, 0.12) : lerpColor(K.paint, hi, 0.2), cell + i);
  else if (fill === "glass") { const w = t1 - t0, n = Math.ceil(w / 4.4), p = w / n; for (let j = 0; j < n; j++) sbPic(F, t0 + p * j, t0 + p * (j + 1), o, y0, y1, shopPanes(Math.min(3, Math.ceil(p / 1.5))), 0xffffff, cell + i); }
  else if (fill === "steel") sbPic(F, t0, t1, o, y0, y1, SB_STEEL, 0xffffff, cell + i);
  else {
    const roll = fill === "roll", c = roll ? lerpColor(b.accent, hi, i % 2 ? 0.5 : 0.12) : i % 2 ? shade(K.paint, 0.9) : K.paint, d = shade(c, 0.72); sbQ(F, t0, t1, o, y0, y1, c);
    kitFine(F, () => { if (roll) for (let y = y0 + 0.45; y < y1 - 0.2; y += 0.5) sbQ(F, t0, t1, o + 0.013, y, y + 0.08, d); else { for (const t of [m, (t0 + m) / 2, (m + t1) / 2]) sbQ(F, t - 0.035, t + 0.035, o + 0.013, y0, y1, d); for (const y of [y0 + 0.4, y1 - 0.6]) sbQ(F, t0 + 0.05, t1 - 0.05, o + 0.026, y, y + 0.14, shade(ERS_TIMBER, 0.7)); } });
  }
}
// The spandrels of an arch from t0 to t1 whose crown is at yh. Afar it is two cut corners.
export function ersArched(F: SbFace, t0: number, t1: number, yh: number, rise: number, c: number, o: number, n = 6) {
  const w = t1 - t0; for (const [t, d] of [[t0, 1], [t1, -1]]) sbTri(F, [t, o - 0.03, yh - rise * 0.62], [t, o - 0.03, yh], [t + d * w * 0.27, o - 0.03, yh], [0, 1, 0], c); kitFine(F, () => sbArch(F, t0, t1, yh - rise, rise, yh, o, c, n));
}
// A storey from the ground to y1 on a face: a thick wall with its openings laid out from each end to the door's bay. It wants a body `rec` + 0.06 back.
export function ersBase(K: ErsKit, F: SbFace, o: ErsBase) {
  const { b, s, E } = K, L = F.L, yh = SB_G + o.head, e = -o.rec, u = b.door - F.a, ys = SB_G + (o.sill ?? 0), skin = o.skin ?? ersPlain(K), here = F.which === 0 && u > 0 && u < L && Math.abs(F.n - b.n0 - K.D) < 0.05;
  const segs: ErsLine = [], holes: [number, number, ErsFill, number][] = [], frame = o.frame ?? shade(o.c, 0.74); let d0 = L, d1 = L;
  if (!here) segs.push([0, L]);
  else {
    d0 = Math.max(0, u - K.hw - 0.4); d1 = Math.min(L, u + K.hw + 0.4); if (d0 < 1.3) d0 = 0; if (L - d1 < 1.3) d1 = L; if (d0 > 0) segs.push([0, d0]); if (d1 < L) segs.push([d1, L]);
    if (K.D) { skin(F, d0, d1, SB_G, yh, o.c); kitFine(F, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.paint === b.accent ? K.hi : K.paint, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK)); }
    else { const C = entryCut(b); if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; skin(F, d0, p, SB_G, yh, o.c); skin(F, z, d1, SB_G, yh, o.c); skin(F, p, z, C.y1 - 0.01, yh, o.c); } else skin(F, d0, d1, SB_G, yh, o.c); kitFine(F, () => { if (E) drawEntry(s, b, { wood: K.paint === b.accent ? K.hi : K.paint, wall: shade(o.c, 0.8), stone: lerpColor(o.c, 0xd8c0a0, 0.6) }); else sbEntry(b, F, u, "plain", yh); }); }
    for (const [k, room] of [[1, d1 - u], [-1, u - d0]]) if (room - K.hw > 0.36) ersLamp(F, u + k * (K.hw + 0.2), SB_G + 2.05, 0);
  }
  segs.forEach(([s0, s1], si) => {
    const by0 = s0 > 0, by1 = s1 < L, len = s1 - s0, n = sbRound(len / (F.which ? Math.min(4.6, o.pitch * 1.35) : o.pitch), 1, o.most ?? 6), p = len / n, pw = Math.min(o.pier, p * 0.42);
    for (let i = 0; i < n; i++) { const f0 = typeof o.fill === "function" ? o.fill(i, n, si) : o.fill, f = F.which && f0 === "wall" ? "deep" : f0; if (f !== "wall") holes.push([s0 + p * i + (i ? pw / 2 : by0 ? 0.08 : pw), s0 + p * (i + 1) - (i < n - 1 ? pw / 2 : by1 ? 0.08 : pw), F.which && f !== "deep" && i % 2 ? "deep" : f, i + si * 5]); }
  });
  holes.sort((p, q) => p[0] - q[0]); const spans = holes.map(([p, q, f]): [number, number] => { const m = (p + q) / 2, h = f === "deep" ? Math.min(0.8, q - p - 0.2) / 2 + 0.3 : (q - p) / 2; return [m - h, m + h]; }); if (!F.which) K.holes.push(...spans.map(([p, q]): [number, number] => [F.a - K.R.a0 + p, F.a - K.R.a0 + q]));
  // (A lantern hangs on every other pier between two openings.)
  for (let i = K.b.model % 2; i + 1 < spans.length; i += 2) { const p = spans[i][1], q = spans[i + 1][0], m = (p + q) / 2; if (q - p > 0.5 && !(here && m > d0 - 0.2 && m < d1 + 0.2)) ersLamp(F, m, SB_G + 2.35, 0); }
  let at = here && d0 === 0 ? d1 : 0; skin(F, 0, L, yh, o.y1, o.c);
  const solid = (t: number) => { if (here && at < d0 - 0.001 && t > d0) { skin(F, at, d0, SB_G, yh, o.c); at = d1; } if (t - at > 0.01) skin(F, at, t, SB_G, yh, o.c); };
  for (const [t0, t1, f, i] of holes) {
    if (f === "deep") {   // (Its lintel lies over the top of an ordinary kerb door, which the city may set on a street side.)
      ercWindow(F, (t0 + t1) / 2, SB_G + 1.17, Math.min(0.8, t1 - t0 - 0.2), 1.15, ERS_PANE, K.cell + i, o.c, K.paint, { lintel: o.lintel }); continue; }
    const y0 = f === "roll" || f === "gate" ? SB_G : ys; solid(t0); at = t1; if (y0 > SB_G) { skin(F, t0, t1, SB_G, y0, o.c); sbFlat(F, t0, t1, e, 0, y0, shade(o.c, 1.05)); }
    ersFilled(K, F, f, t0, t1, y0, yh, e, i); sbWall(F, t0, e, t0, 0, 1, 0, y0, yh, frame); sbWall(F, t1, e, t1, 0, -1, 0, y0, yh, frame);
    if (o.arch) ersArched(F, t0, t1, yh, Math.min((t1 - t0) / 2, o.head * 0.4), o.c, 0, 6);
    kitFine(F, () => { sbFlat(F, t0, t1, e, 0, yh, shade(frame, 0.7), -1); if (o.lintel !== undefined && !o.arch) { sbQ(F, t0 - 0.22, t1 + 0.22 > L ? L - 0.015 : t1 + 0.22, 0.05, yh, yh + 0.26, o.lintel); sbFlat(F, Math.max(0.015, t0 - 0.22), Math.min(L - 0.015, t1 + 0.22), 0, 0.05, yh + 0.26, shade(o.lintel, 1.15)); } });
    if (b.done.includes("awning") && (f === "shop" || f === "old") && !o.arch && !(o.covered && !F.which)) { const y = Math.max(SB_LOW, yh), w = shopOutSome(F, y, 1.1); for (const [h, k] of [[0.75, 1], [0.72, -1]]) sbSlope(F, [t0 + 0.05, w, y], [t1 - 0.05, w, y], [t1 - 0.05, 0.06, y + h], [t0 + 0.05, 0.06, y + h], [0, k, k], k > 0 ? (i % 2 ? shade(b.accent, 1.15) : b.accent) : shade(b.accent, 0.55)); }
  }
  if (at < L - 0.001) solid(L);
}

// ---- the row -------------------------------------------------------------------------------------------
export const ersHolds = (K: ErsKit, B: { t0: number; t1: number }) => K.t > B.t0 && K.t < B.t1;
// The small deep windows of a wall on a gap: two or three a storey, or two wide ones. `on` says which ends of P are the building's own.
const ERS_GAPS: Record<string, [number, number, number]> = { wagonstore: [0.9, 1.6, 0], railstore: [0.9, 1.7, 0], woolhouse: [0.95, 0.7, 1.1], mudworks: [1.2, 0.8, 0.8], rammedshops: [0.6, 1.7, 0], chapelhall: [0.7, 1.4, 0.3] };   // [width, height, how much higher than 1 m over the floor the ground storey's stand]
export function ersGapside(K: ErsKit, P: SbRect, y0: number, y1: number, c: number, on: boolean[] = [P.a0 < K.R.a0 + 0.5, P.a1 > K.R.a1 - 0.5]) {
  const { b, s, M } = K, [w0, h, up] = ERS_GAPS[b.type] ?? [0.8, 1.15, 0]; for (const k of [1, 2]) {
    if (b.flank[k - 1] !== "gap" || !on[k - 1]) continue; const F = sbFace(b, s, P, k), wide = M(160 + k) < 0.25 && b.type !== "rammedshops", n = wide || F.L < 9 ? 2 : 3, w = Math.min(wide ? w0 * 1.9 : w0, F.L / n - 0.7); if (w < 0.4) continue;
    for (let f = 0; f < 6; f++) { const y = f ? 4.85 + 3.25 * (f - 1) : SB_G + 1 + up; if (y < y0 + 0.25 || y + h > y1 - 0.55) continue; for (let i = 0; i < n; i++) ercWindow(F, F.L * (i + 0.42 + 0.16 * M(170 + i + k * 3)) / n, y, w, h, up && b.type !== "chapelhall" ? SB_STEEL : ERS_PANE, K.cell + i * 3 + k, c, K.paint, b.type === "chapelhall" ? { arch: true } : M(165) < 0.5 && b.type !== "railstore" ? { lintel: K.wood } : {}); }
  }
}
export const ERT_DARK = 0x2c3a48;
export interface ErtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[]; cell: number;
  wood: number;    // its dark timber
  white: number;   // its pale trim
  paint: number;   // the paint of its frames
  roof: number;    // its flat roofs, of packed earth
  flip: boolean;   // whether a lopsided design is turned round
  wide: number;    // how much wider its bays are on a wide lot
}

// ---- faces ------------------------------------------------------------------------------------------------
// A triangle or a sloped quad that carries a tag for the dark.
function ertTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), S = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], S[0], r[2], S[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
export const ertSlope = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { ertTri(F, p, q, r, h, c, tag); ertTri(F, p, r, v, h, c, tag); };

// ---- openings ------------------------------------------------------------------------------------------------
export interface ErtWin { w: number; h: number; pitch: number; glass: SbCrop; sill?: number; fr?: number; lintel?: number; arch?: boolean; strip?: boolean; loose?: number }   // (`loose`: the share of places left as plain wall)
// One window deep in the wall, its middle at t and its foot on y. 2 triangles afar and about 8 near.
export function ertHole(K: ErtKit, F: SbFace, t: number, y: number, w: number, h: number, W: ErtWin, c: number, cell: number, at = 0) {
  const a = t - w / 2, d = t + w / 2; sbPic(F, a, d, at + 0.03, y, y + h, W.glass, 0xffffff, K.cell + cell, Math.floor(y / 2.7));
  kitFineIn(F.s, () => {
    if (W.fr !== undefined) sbQ(F, a - 0.11, d + 0.11, at + 0.016, y - 0.11, y + h + 0.11, W.fr); if (W.lintel === undefined && !W.arch) sbQ(F, a, d, at + 0.045, y + h - 0.2, y + h, shade(c, 0.42));
    if (W.lintel !== undefined) sbQ(F, a - 0.3, d + 0.3, at + 0.05, y + h + 0.02, y + h + 0.27, W.lintel);
    if (W.arch) ertHalf(F, t, y + h, w / 2, at + 0.03, ERT_DARK, 3);
  });
}
// Half a disc standing on y, `r` in radius and `rise` tall.
export function ertHalf(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 6, tag = -1, rise = r) {
  const p = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * rise]; for (let i = 1; i <= n; i++) ertTri(F, [t, o, y], p(i - 1), p(i), [0, 1, 0], c, tag);
}
