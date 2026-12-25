// Building types: the houses and flats of Saguaro Springs, a town of earth walls (docs/long-day-histories.md, tools/streethistory.ts).
//
// An old house here is a heap of soft earth masses (streetearth.ts ercMass). erhFront cuts the street front into up to four **parts**: two of the run on the side of the
// door with more room (outer and inner), the door's own part, and the short run beyond it. Each part is a mass that stands some way behind the front line and is as tall as
// the model says. erhUp sets further masses on their roofs. A **porch** is a stretch of wall that stands back under a timber roof on the front line.
// A house built since 1970 is made of crisp solids with real openings cut through their fronts (erhSolid). One of rammed earth has its layers drawn on them, which waver with the
// place on the lot, so that they meet at every corner.
// Lengths along the front are measured as `p`, from the end of the longer run, so a model is written once and mirrors itself with its door.
//
// Windows are not placed one by one: erhLight finds the stretches of each mass's wall that nothing covers, and puts windows there. The kit's `masses` and `no` lists say what
// covers what, so no window lies across a step, a porch roof or the door.
//
// What stays past Batch.fineFrom's distance is the masses, the glass, the wide layers of rammed earth, the porches' beams and posts, and the shaped gables.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE, FACADE_PALE_GLASS } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import { ercBeams, ercBells, ercBrick, ercCurve, ercDome, ercFence, ercGable, ercMass, ercPortal, ercSteps, ercWindow } from "./streetearth.ts";
import { oacPlant, oacPlate, oacUnder } from "./streetoasis.ts";
import { SB_G, SB_LOW, SB_SASH, sbArch, sbEntry, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall, sbWoodDoor } from "./streetblocks.ts";

const ERH_LAMP = -5, ERH_GLOW = -6, ERH_CREAM = 0xffe2b0, ERH_NIGHT = 0x35505e;   // (aux.z tags: an amber lamp after dark, and a face that shines in its own colour then; a lamp's colour, and dark glass)

// Glass whose rooms are lit in warm lamplight alone (facade.ts gives that to the Victorian kinds): a casement of small panes, and a clear pane.
const ERH_CASE: SbCrop = [FACADE.VICT_GRAND, 44, 28, 84, 104], ERH_PANE: SbCrop = [sbVar(FACADE.VICT_GRAND, 2), 67, 66, 82, 103];

// A box of the building: along the front (t), in from the front line (n) and up (y).
interface ErhBox { t0: number; t1: number; n0: number; n1: number; y0: number; y1: number }
interface ErhMass extends ErhBox { c: number; blank?: boolean; round?: boolean; mark?: number }
interface ErhKit {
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
function erhStart(b: Building, s: Batch, rnd: Rand, o: { fh?: number; soft?: number; low?: boolean } = {}): ErhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), w = F.L, door = b.door - b.a0, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85], left = door > w / 2;
  const [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, py = ky + 0.08, D = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const y1 = py + (o.low ? 0.42 : 0.46 + 0.4 * M(4)), r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: y1 };
  return { b, s, M, Mi, R, F, w, d: b.d, cell: Math.floor(rnd() * 40), E, door, D, left, da: q0 < 1.15 ? 0 : q0, db: w - q1 < 1.15 ? w : q1, ky, py, y1, fh: o.fh ?? 2.8, soft: o.soft ?? 0.22,
    wood: lerpColor(b.trim, 0x5e3f28, 0.82), pale: lerpColor(b.wall, 0xfaf0dc, 0.5), lid: b.roof, later: [], masses: [], room: 16, no: [{ t0: k[0], t1: k[1], n0: -9, n1: D + 0.02, y0: 0, y1: D ? E!.top + 0.35 : ky }, { t0: left ? k[0] - 0.4 : k[1], t1: left ? k[0] : k[1] + 0.4, n0: D - 0.1, n1: D + 0.02, y0: SB_G + 1.7, y1: SB_G + 2.3 }] };
}
const erhFine = (K: ErhKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const erhT = (K: ErhKit, p0: number, p1: number): [number, number] => (K.left ? [p0, p1] : [K.w - p1, K.w - p0]);
const erhX = (K: ErhKit, p: number) => (K.left ? p : K.w - p);
// The front's face moved `n` in, whose t still runs over the whole front.
const erhAt = (K: ErhKit, n: number): SbFace => sbFace(K.b, K.s, { ...K.R, n0: K.R.n0 + n }, 0);
// A mass's face: the front one runs over the whole front, and a side one from the front line in.
const erhFaceOf = (K: ErhKit, m: ErhBox, q: number): SbFace => (q ? sbFace(K.b, K.s, { ...K.R, a0: K.R.a0 + m.t0, a1: K.R.a0 + m.t1 }, q) : erhAt(K, m.n0));
// The height of the j-th step up over the ground floor: a storey while the house has one, and then a taller room's extra.
const erhHi = (K: ErhKit, j: number) => { const u = Math.min(j, K.b.floors - 1); return K.y1 + u * K.fh + (j - u) * 0.95; };
const erhTop = (K: ErhKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };

// ---- masses ------------------------------------------------------------------------------------------
interface ErhPut { y0?: number; n1?: number; c?: number; r?: number; ph?: number; faces?: number[]; blank?: boolean; row?: boolean }   // (`row`: its neighbours carry its back wall on)
// (No top lies level with the top or the sunken roof of a mass it overlaps, and no front in the plane of another.)
function erhClear(K: ErhKit, t0: number, t1: number, n0: number, n1: number, y0: number, y1: number): [number, number] {
  const over = (m: ErhMass) => m.t0 < t1 && m.t1 > t0 && m.n0 < n1 && m.n1 > n0; for (let i = 0; i < 9; i++) { if (K.masses.some((m) => over(m) && [0, 0.5, -0.5].some((e) => Math.abs(m.y1 - y1 - e) < 0.03))) y1 += 0.06; if (K.masses.some((m) => over(m) && Math.abs(m.n0 - n0) < 0.02 && m.y1 > y0 && m.y0 < y1)) n0 += 0.04; }
  return [n0, y1];
}
function erhPut(K: ErhKit, p0: number, p1: number, n0: number, y1: number, o: ErhPut = {}): ErhMass {
  const [t0, t1] = erhT(K, p0, p1); [n0, y1] = erhClear(K, t0, t1, n0, K.d - (o.n1 ?? 0), o.y0 ?? SB_G, y1); const m: ErhMass = { t0, t1, n0, n1: K.d - (o.n1 ?? 0), y0: o.y0 ?? SB_G, y1, c: o.c ?? K.b.wall, blank: o.blank, mark: !o.faces || o.faces[0] === 0 ? K.s.mark() : undefined };   // (mark: its front, the first quad it draws)
 
  ercMass(K.b, K.s, { a0: K.R.a0 + t0, a1: K.R.a0 + t1, n0: K.R.n0 + n0, n1: K.R.n0 + m.n1 }, m.y0, y1, m.c, K.lid, { r: o.r ?? K.soft, ph: o.ph, faces: o.faces, square: o.row ? [t0 > 0.05, t1 < K.w - 0.05] : undefined }); K.masses.push(m); erhTop(K, y1); return m;
}
// Masses side by side from p to p: of two neighbours the one farther back runs 0.4 m on into the other, and no two share a plane.
interface ErhPart { p0: number; p1: number; set: number; y1: number; c?: number; door?: boolean; r?: number; blank?: boolean }
function erhRow(K: ErhKit, parts: ErhPart[]): ErhMass[] {
  const S = parts.filter((q) => q.p1 - q.p0 > 0.35).map((q) => ({ ...q }));
  for (let turn = 0; turn < 3; turn++) for (let i = 1; i < S.length; i++) {
    const [u, v] = [S[i - 1], S[i]], x = v.door ? u : v; if (Math.abs(u.set - v.set) < 0.07) x.set += x.set < 0.1 || x === v ? 0.09 : -0.09; if (Math.abs(u.y1 - v.y1) < 0.09) x.y1 += 0.13;
  }
  return S.map((q, i) => { const e = (k: number) => { const n = S[k]; return n && n.set < q.set ? Math.min(0.42, (n.p1 - n.p0) * 0.6) : 0; }; return erhPut(K, q.p0 - (i ? e(i - 1) : 0), q.p1 + (i < S.length - 1 ? e(i + 1) : 0), q.set, q.y1, { c: q.c, r: q.r, n1: 0.008 * i, blank: q.blank, row: true }); });
}
// A mass on the roofs below it over p0..p1, `n0` in, with its top at y1. It keeps clear of the lot's ends, of the fronts under it and of the planes of their sides and parapets.
function erhUp(K: ErhKit, p0: number, p1: number, n0: number, y1: number, o: ErhPut = {}): ErhMass | null {
  const g = 0.37 + 0.04 * (K.masses.length % 6); p0 = Math.max(g, p0); p1 = Math.min(K.w - g, p1); let [t0, t1] = erhT(K, p0, p1); const e = K.soft + 0.32; for (const m of K.masses) { if ([m.t0, m.t1 - e].some((t) => Math.abs(t - t0) < 0.015)) t0 += 0.03; if ([m.t1, m.t0 + e].some((t) => Math.abs(t - t1) < 0.015)) t1 -= 0.03; } [p0, p1] = erhT(K, t0, t1); const under = K.masses.filter((m) => m.t0 < t1 - 0.3 && m.t1 > t0 + 0.3 && m.y1 < y1 - 0.4 && m.n1 > n0 + 2); if (!under.length || p1 - p0 < 1.6) return null;
  const all = under.filter((m) => m.t0 < t0 + 0.2 && m.t1 > t1 - 0.2), y0 = all.length ? Math.max(...all.map((m) => m.y1)) : Math.min(...under.map((m) => m.y1));
  for (const m of under) n0 = Math.max(n0, m.n0 + 0.55); if (K.d - n0 < 2.6) return null;
  return erhPut(K, p0, p1, n0, y1, { n1: 0.5 + 0.11 * K.masses.length, ...o, y0: y0 - 0.5 });
}
// An earth drum of `r` m with its middle at p and n, its rim worn off. 40 triangles.
function erhDrum(K: ErhKit, p: number, n: number, r: number, y0: number, y1: number, c = K.b.wall, seg = 8, taper = 1) {
  const F = K.F, t = erhX(K, p), e = Math.max(0.1, K.soft), P = (i: number, k: number, y: number): SbP3 => { const a = Math.PI * 2 * (i + 0.5) / seg; return [t + Math.sin(a) * k, -n + Math.cos(a) * k, y]; };
  for (let i = 0; i < seg; i++) {
    const a = Math.PI * 2 * (i + 1) / seg, h: SbP3 = [Math.sin(a), Math.cos(a), 0], q = r * taper, col = shade(c, i % 2 ? 1 : 0.97); sbSlope(F, P(i, r, y0), P(i + 1, r, y0), P(i + 1, q, y1 - e), P(i, q, y1 - e), h, col);
    sbSlope(F, P(i, q, y1 - e), P(i + 1, q, y1 - e), P(i + 1, q - e, y1), P(i, q - e, y1), [h[0], h[1], 1], shade(c, 1.06)); sbTri(F, [t, -n, y1], P(i, q - e, y1), P(i + 1, q - e, y1), [0, 0, 1], shade(c, 0.92));
  }
  K.masses.push({ t0: t - r, t1: t + r, n0: n - r, n1: n + r, y0, y1, c, blank: true, round: true }); erhTop(K, y1);
}

// The front's parts. Each is [how far back, how much taller than the ground floor], and `porch` puts the inner part and the door's under a porch.
interface ErhFront { outer?: readonly [number, number]; inner?: readonly [number, number]; small?: readonly [number, number] | "porch"; door?: number; cut?: number; porch?: boolean; deep?: number; tone?: readonly number[] }
interface ErhSpan { p0: number; p1: number; set: number }
function erhFront(K: ErhKit, q: ErhFront): { cut: number; porch: ErhSpan | null; parts: ErhMass[] } {
  const { da, db, w, D, y1, b } = K, o = q.outer ?? [0.3, 0], n = q.inner ?? o, join = q.small === "porch", sm = join ? [0.5, 0] : (q.small ?? [0.3, 0]) as readonly number[], dh = y1 + (q.door ?? 0), parts: ErhPart[] = [];
  let cut = da * (q.cut ?? 0.5), porch: ErhSpan | null = null; if (cut < 1.3) cut = 0; if (da - cut < 1.3) cut = da; const back = D || q.deep || 1.9;
  const add = (p0: number, p1: number, set: number, h: number, i: number, door = false) => { if (p1 - p0 > 0.05) parts.push({ p0, p1, set, y1: h, c: q.tone?.[i] ?? b.wall, door }); };
  add(0, cut, o[0], y1 + o[1], 0);
  if (q.porch && D) { const p1 = join ? w : db; add(cut, p1, D, dh, 1, true); porch = { p0: cut, p1, set: D }; if (!join && db < w) add(db, w, sm[0], y1 + sm[1], 2); }
  else {
    if (q.porch && da - cut > 1.9) { add(cut, da, back, y1 + n[1], 1); porch = { p0: cut, p1: da, set: back }; } else add(cut, da, n[0], y1 + n[1], 1);
    add(da, db, D, dh, 1, true);
    if (db < w) { if (join && !porch && w - db > 1.9) { add(db, w, back, y1, 2); porch = { p0: db, p1: w, set: back }; } else add(db, w, sm[0], y1 + sm[1], 2); }
    if (D && !porch) porch = { p0: da, p1: db, set: D };
  }
  return { cut, porch, parts: erhRow(K, parts) };
}

// ---- openings ----------------------------------------------------------------------------------------
// The stretches of a mass's wall between ya and yb that nothing stands before, as t on its face (erhFaceOf).
function erhFree(K: ErhKit, m: ErhBox, q: number, ya: number, yb: number, edge = 0.4): [number, number][] {
  const at = q === 0 ? m.n0 - 0.05 : q === 1 ? m.t0 - 0.05 : m.t1 + 0.05; let L: [number, number][] = [q ? [m.n0 + edge, m.n1 - edge] : [m.t0 + edge, m.t1 - edge]];
  for (const B of [...K.masses, ...K.no]) {
    if (B === m || B.y0 >= yb || B.y1 <= ya || !(q ? B.t0 < at && B.t1 > at : B.n0 < at && B.n1 > at)) continue; const g = edge ? 0.22 : 0;
    const [a, z] = q ? [B.n0 - g, B.n1 + g] : [B.t0 - g, B.t1 + g]; L = L.flatMap(([u, v]): [number, number][] => [[u, Math.min(v, a)], [Math.max(u, z), v]]).filter(([u, v]) => v - u > 0.05);
  }
  return L;
}
interface ErhLook { w: number; h: number; sill: number; pitch: number; crop?: SbCrop; fr?: number; lintel?: number; arch?: boolean; loose?: number; shutter?: number; pediment?: number }
function erhWin(K: ErhKit, F: SbFace, t: number, y: number, L: ErhLook, wall: number, w = L.w, h = L.h) {
  ercWindow(F, t, y, w, h, L.crop ?? ERH_CASE, K.cell++, wall, L.fr ?? K.b.trim, { lintel: L.lintel, arch: L.arch });
  erhFine(K, () => {
    if (L.crop === ERH_PANE) for (let i = 1, n = sbRound(w / 0.8, 1, 5); i < n; i++) { const x = t - w / 2 + w * i / n; sbQ(F, x - 0.04, x + 0.04, 0.045, y, y + h - 0.12, L.fr ?? K.b.trim); }
    if (L.shutter !== undefined) for (const e of [t - w / 2 - 0.13 - w * 0.4, t + w / 2 + 0.13]) sbQ(F, e, e + w * 0.4, 0.03, y - 0.06, y + h + 0.06, L.shutter);
    if (L.pediment !== undefined) { const u = y + h + 0.09, x = w / 2 + 0.24; sbQ(F, t - x, t + x, 0.05, u, u + 0.12, L.pediment); sbTri(F, [t - x, 0.05, u + 0.12], [t + x, 0.05, u + 0.12], [t, 0.05, u + 0.42], [0, 1, 0], L.pediment); }
  });
}
// Windows on every wall to a street that has room for them. `loose` moves them about, as rooms added one by one do.
function erhLight(K: ErhKit, L: ErhLook, skip: readonly ErhMass[] = []) {
  const { M } = K, wide = L.shutter !== undefined ? L.w * 1.9 : L.w; let i = 0;
  for (const q of sbFronts(K.b)) for (const m of (K.room = q ? 7 : 18, K.masses)) {
    if (m.blank || skip.includes(m)) continue; const F = erhFaceOf(K, m, q);
    for (let f = 0; f < 4; f++) {
      let y = (m.y0 < SB_G + 0.1 ? (f ? K.y1 - 0.5 + (f - 1) * K.fh : SB_G) : m.y0 + f * K.fh) + L.sill, look = L; if (y + L.h > m.y1 - 0.62) break;
      // (Where a taller mass hides the row, or a porch roof hangs close over it, it moves up as far as the wall allows, or goes without its pediment.)
      let free = erhFree(K, m, q, y - 0.12, y + L.h + (L.pediment !== undefined ? 0.5 : 0.3)); const some = () => free.some(([a, z]) => z - a > wide + 0.1);
      if (!some()) { look = { ...L, pediment: undefined }; free = erhFree(K, m, q, y - 0.12, y + L.h + 0.08); } if (!some() && !f && m.y0 > 1) { y = m.y1 - 0.66 - L.h; free = erhFree(K, m, q, y - 0.05, y + L.h + 0.08); }
      for (const [a, z] of free) {
        const l = z - a; if (l < wide + 0.1) continue; const n = sbRound(l / (L.pitch * (q ? 1.35 : K.b.floors > 1 ? 1.15 : 1)), 1, 5), p = l / n;
        for (let j = 0; j < n && K.room > 0; j++) { const k = 200 + i++ * 3, g = L.loose ?? 0, slack = Math.max(0, (p - wide) / 2 - 0.05); erhWin(K, F, a + p * (j + 0.5) + (M(k) - 0.5) * 2 * Math.min(slack, g), y + (M(k + 1) - 0.5) * g * 0.7, look, m.c, L.w * (1 + (M(k + 2) - 0.6) * g * 0.6)); K.room--; }
      }
    }
  }
}
// Beam ends under the tops of the masses, on every wall to a street.
function erhBeams(K: ErhKit, c = K.wood, only?: (m: ErhMass) => boolean, every = 1.15) {
  let left = 20; for (const q of sbFronts(K.b)) for (const m of K.masses) { if (m.blank || (only && !only(m)) || m.y1 - m.y0 < 1.6) continue; const y = m.y1 - 0.62, F = erhFaceOf(K, m, q); for (const [a, z] of erhFree(K, m, q, y - 0.12, y + 0.12, 0.3)) { const n = Math.max(2, Math.round((z - a) / every)); if (z - a < 1.2 || n > left) continue; left -= n; ercBeams(F, a, z, y, 0.34, c, every); } }
}
// A brick coping on every mass of a merchant's house.
function erhCoping(K: ErhKit, c: number, rows = 3) {
  for (const q of sbFronts(K.b)) for (const m of K.masses) { if (m.blank) continue; const F = erhFaceOf(K, m, q); for (const [a, z] of erhFree(K, m, q, m.y1 - 0.4, m.y1 + 0.02, 0)) if (z - a > 0.5) ercBrick(F, a + 0.016, z - 0.016, m.y1 + 0.035, c, rows); }
}

// ---- porches, doors and lamps ------------------------------------------------------------------------
// A lamp that hangs under a roof.
const erhLit = (K: ErhKit, F: SbFace, t: number, o: number, y: number) => erhFine(K, () => { const h = 0.14; sbQ(F, t - h, t + h, o + h, y - 0.34, y, ERH_CREAM, ERH_LAMP); sbWall(F, t - h, o - h, t - h, o + h, -1, 0, y - 0.34, y, ERH_CREAM, ERH_LAMP); sbWall(F, t + h, o - h, t + h, o + h, 1, 0, y - 0.34, y, ERH_CREAM, ERH_LAMP); });
// A lamp under the middle of a roof over t0..t1, or to one side where a wall fills the middle.
const erhHang = (K: ErhKit, t0: number, t1: number, o: number, y: number) => { const t = [0.5, 0.3, 0.7, 0.15, 0.85].map((q) => t0 + (t1 - t0) * q).find((q) => !K.masses.some((m) => m.t0 < q + 0.2 && m.t1 > q - 0.2 && m.n0 < 0.2 - o && m.n1 > -o - 0.2 && m.y1 > y - 0.34)); if (t !== undefined) erhLit(K, K.F, t, o, y); };
// The stretch along the front that posts keep clear of: the way in to the door.
const erhLane = (K: ErhKit, r = 0.13): [number, number] => { const l = (K.E?.lane ?? 0.9) + r; return [K.door - l, K.door + l]; };
// A porch over p0..p1 from the wall `back` in out to `front`, its top at y, in timber or (`white`) in painted square posts under a moulded beam.
function erhPorch(K: ErhKit, p0: number, p1: number, back: number, front: number, y: number, o: { white?: number; bays?: number; rail?: boolean; roof?: number } = {}) {
  const [a, z] = erhT(K, p0, p1), t0 = a + 0.02, t1 = z - 0.02, F = K.F, skip = erhLane(K), bays = o.bays ?? sbRound((t1 - t0) / 2.6, 1, 6), wood = o.white ?? K.wood;
  if (o.white === undefined) ercPortal(F, t0, t1, -back, -front, SB_G, y, bays, wood, o.roof ?? shade(K.b.wall, 0.96), skip);
  else {
    const u = y - 0.42, r = 0.09, e = -front; sbQ(F, t0, t1, e, u, y - 0.1, wood); sbQ(F, t0, t1, e + 0.013, y - 0.1, y, shade(wood, 0.9)); sbFlat(F, t0, t1, -back, e + 0.013, y, shade(K.lid, 0.9)); for (const [t, h] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, -back, t, e, h, 0, u, y, shade(wood, 0.94));
    erhFine(K, () => { sbFlat(F, t0, t1, -back, e, u + 0.02, shade(wood, 0.8), -1); sbWall(F, t0, e - 0.01, t1, e - 0.01, 0, -1, u, u + 0.02, shade(wood, 0.8)); }); let last = -9;
    for (let i = 0; i <= bays; i++) {
      const t = t0 + r + 0.07 + (t1 - t0 - 2 * r - 0.14) * i / bays, out = t > skip[0] - r && t < skip[1] + r;
      if (!out) { sbQ(F, t - r, t + r, e - 0.02, SB_G, u, wood); erhFine(K, () => { sbQ(F, t - r - 0.06, t + r + 0.06, e - 0.006, u - 0.2, u, wood); sbWall(F, t - r, e - 0.02 - 2 * r, t - r, e - 0.02, -1, 0, SB_G, u, shade(wood, 0.88)); sbWall(F, t + r, e - 0.02 - 2 * r, t + r, e - 0.02, 1, 0, SB_G, u, shade(wood, 0.88)); sbWall(F, t - r, e - 0.02 - 2 * r, t + r, e - 0.02 - 2 * r, 0, -1, SB_G, u, shade(wood, 0.82)); }); }
      if (o.rail && i && last > 0 && !out && !(last < skip[1] && t > skip[0])) erhFine(K, () => { sbQ(F, last + r, t - r, e - 0.08, SB_G + 0.8, SB_G + 0.9, wood); sbQ(F, last + r, t - r, e - 0.09, SB_G + 0.2, SB_G + 0.72, shade(wood, 0.82)); sbWall(F, last + r, e - 0.1, t - r, e - 0.1, 0, -1, SB_G + 0.2, SB_G + 0.9, shade(wood, 0.76)); }); last = out ? -9 : t;
    }
  }
  erhHang(K, t0, t1, -(back + front) / 2, y - 0.46); K.no.push({ t0: a, t1: z, n0: front - 0.1, n1: back, y0: y - 0.62, y1: y + 0.06 });
}
// The door, with a lantern beside it, a timber over a recessed one, and the path to it.
function erhDoor(K: ErhKit, frame = K.b.trim, lintel = K.wood) {
  erhFlush(K); erhGaps(K); for (const m of K.masses) if (m.mark !== undefined && erhPorched(K, m.t0, m.t1, m.n0)) erhWash(K, m.mark, m.mark + 6);
  const { b, s, E } = K, m = s.mark(), stone = lerpColor(b.wall, 0xe8dcc4, 0.45); if (!E) { sbEntry(b, K.F, K.door, "plain", SB_G + 3); return; }
  if (!K.D) drawEntry(s, b, { stone, wood: frame, wall: shade(b.wall, 0.82) }); else lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
  const G = erhAt(K, K.D), L = E.lane; erhFine(K, () => {
    if (K.D) { sbFlat(K.F, K.door - L, K.door + L, 0.002 - K.D, b.n0 - 0.05, SB_G + 0.022, stone); sbQ(G, K.door - L, K.door + L, 0.05, E.top + 0.02, E.top + 0.24, lintel); sbFlat(G, K.door - L, K.door + L, 0, 0.05, E.top + 0.02, shade(lintel, 0.7), -1); }
    const t = K.door + (K.left ? -1 : 1) * (E.keep[1] - b.door + 0.17), y = SB_G + 1.75; if (t < 0.3 || t > K.w - 0.3 || K.masses.some((q) => q.t0 < t + 0.2 && q.t1 > t - 0.2 && q.n0 < K.D - 0.03)) return;
    if (!K.masses.some((q) => q.t0 < t - 0.2 && q.t1 > t + 0.2 && Math.abs(q.n0 - K.D) < 0.03 && q.y0 < 1)) return; sbQ(G, t - 0.12, t + 0.12, 0.046, y, y + 0.42, ERH_CREAM, ERH_LAMP); sbQ(G, t - 0.16, t + 0.16, 0.046, y + 0.42, y + 0.5, K.wood);
  });
}

// ---- walls, gates and yards --------------------------------------------------------------------------
// A free wall over t0..t1 from o1 back to o0, up to y1.
function erhWall(K: ErhKit, F: SbFace, t0: number, t1: number, o0: number, o1: number, y1: number, c: number, y0 = SB_G) {
  if (t1 - t0 < 0.15) return; sbQ(F, t0, t1, o1, y0, y1, c); sbFlat(F, t0, t1, o0, o1, y1, shade(c, 1.08));
  erhFine(K, () => { sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.9)); sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.94)); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.94)); });
}
// A wall over t0..t1 with one opening a0..a1 through it, arched by `rise` or (0) square under a timber. Its front is at `o` and it is `th` thick.
function erhGate(K: ErhKit, F: SbFace, t0: number, t1: number, a0: number, a1: number, ys: number, rise: number, y1: number, o: number, th: number, c: number) {
  if (a0 - t0 > 0.02) sbQ(F, t0, a0, o, SB_G, y1, c); if (t1 - a1 > 0.02) sbQ(F, a1, t1, o, SB_G, y1, c); if (rise) sbArch(F, a0, a1, ys, rise, y1, o, c); else sbQ(F, a0, a1, o, ys, y1, c);
  sbFlat(F, t0, t1, o - th, o, y1, shade(c, 1.08)); for (const [t, h] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, o - th, t, o, h, 0, SB_G, y1, shade(c, 0.94));
  erhFine(K, () => {
    sbWall(F, a0, o - th, a0, o, 1, 0, SB_G, ys + rise * 0.4, shade(c, 0.86)); sbWall(F, a1, o - th, a1, o, -1, 0, SB_G, ys + rise * 0.4, shade(c, 0.86)); if (!rise) { sbFlat(F, a0, a1, o - th, o, ys, shade(c, 0.6), -1); sbQ(F, a0 - 0.2, a1 + 0.2, o + 0.03, ys, ys + 0.24, K.wood); }
    if (a0 - t0 > 0.02) sbWall(F, t0, o - th, a0, o - th, 0, -1, SB_G, y1, shade(c, 0.9)); if (t1 - a1 > 0.02) sbWall(F, a1, o - th, t1, o - th, 0, -1, SB_G, y1, shade(c, 0.9)); sbWall(F, a0, o - th, a1, o - th, 0, -1, ys + rise, y1, shade(c, 0.9));
  });
}
// A thick brow of earth or timber, `th` deep with its top at y, from `back` in out to `front`. `slat` lines its underside with slats of that colour.
function erhBrow(K: ErhKit, p0: number, p1: number, back: number, front: number, y: number, th: number, c: number, slat?: number) {
  const [a, z] = erhT(K, p0, p1), F = K.F, t0 = a + 0.02, t1 = z - 0.02; sbQ(F, t0, t1, -front, y - th, y, c); sbFlat(F, t0, t1, -back, -front, y, shade(c, 1.06)); sbFlat(F, t0, t1, -back, -front, y - th, shade(slat ?? c, 0.66), -1); for (const [t, h] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, -back, t, -front, h, 0, y - th, y, shade(c, 0.94));
  if (slat !== undefined) erhFine(K, () => { const n = sbRound((t1 - t0) / 0.7, 2, 14), e = (t1 - t0) / n; for (let i = 0; i < n; i++) sbFlat(F, t0 + e * (i + 0.2), t0 + e * (i + 0.7), -back + 0.02, -front - 0.12, y - th - 0.014, shade(slat, 1.15), -1); });
  erhHang(K, t0, t1, -(back + front) / 2, y - th - 0.02); K.no.push({ t0: a, t1: z, n0: front - 0.1, n1: back, y0: y - th - 0.1, y1: y + 0.06 });
}
// A sloped buttress `w` wide at p, from the wall at `set`, `out` proud at its foot, up to y1. None where something already stands.
function erhButtress(K: ErhKit, p: number, w: number, set: number, out: number, y1: number, c: number) {
  const F = erhAt(K, set), t = erhX(K, p), a = t - w / 2, z = t + w / 2; out = Math.min(out, F.low - 0.03); if (out < 0.15 || a < 0.02 || z > K.w - 0.02 || K.no.some((B) => B.t0 < z && B.t1 > a && B.n0 < set - 0.06 && B.n1 > set - 0.06)) return;
  sbSlope(F, [a, out, SB_G], [z, out, SB_G], [z, 0.02, y1], [a, 0.02, y1], [0, 1, 0.3], shade(c, 1.03)); for (const [u, h] of [[a, -1], [z, 1]] as const) sbTri(F, [u, 0, SB_G], [u, out, SB_G], [u, 0, y1], [h, 0, 0], shade(c, 0.92)); K.no.push({ t0: a, t1: z, n0: set - out, n1: set, y0: SB_G, y1 });
}
// A chimney at p and n that stands on the highest roof there, or on a pitched one at `foot`. None where it would hang over a roof's edge.
function erhChimney(K: ErhKit, p: number, n: number, h: number, c: number, w = 0.8, foot?: number) {
  const F = K.F, t = erhX(K, p), a = t - w / 2, z = t + w / 2, S = K.masses.filter((m) => !m.round && m.t0 < z && m.t1 > a && m.n0 < n + w && m.n1 > n).sort((u, v) => v.y1 - u.y1)[0], e = 0.12; if (!S || (foot === undefined && (S.t0 > a - 0.3 || S.t1 < z + 0.3 || S.n0 > n - 0.3 || S.n1 < n + w + 0.3))) return; const y0 = foot ?? S.y1 - 0.55, y = y0 + h; for (const [k, o] of [[1, -n], [-1, -n - w]] as const) sbWall(F, a, o, z, o, 0, k, y0, y, c); for (const [u, k] of [[a, -1], [z, 1]] as const) sbWall(F, u, -n - w, u, -n, k, 0, y0, y, shade(c, 0.94)); sbFlat(F, a, z, -n - w, -n, y, shade(c, 1.05));
  erhFine(K, () => { sbQ(F, a + e, z - e, -n - 0.1, y, y + 0.32, shade(c, 0.9)); sbWall(F, a + e, -n - w + 0.1, z - e, -n - w + 0.1, 0, -1, y, y + 0.32, shade(c, 0.86)); sbFlat(F, a + e, z - e, -n - w + 0.1, -n - 0.1, y + 0.32, 0x3a2c24); for (const [u, k] of [[a + e, -1], [z - e, 1]] as const) sbWall(F, u, -n - w + 0.1, u, -n - 0.1, k, 0, y, y + 0.32, shade(c, 0.86)); });
}
// A pole ladder at t against a wall at `o`, from y0 to y1.
function erhLadder(K: ErhKit, F: SbFace, t: number, o: number, y0: number, y1: number) {
  erhFine(K, () => { const w = 0.27, r = 0.05, e = o + 0.44, top = y1 + 0.75, at = (y: number) => e + (o + 0.08 - e) * (y - y0) / (y1 - y0), c = shade(K.wood, 1.25);
    for (const k of [-1, 1]) { const x = t + k * w; sbSlope(F, [x - r, e, y0], [x + r, e, y0], [x + r, at(top), top], [x - r, at(top), top], [0, 1, 0.2], c); for (const h of [-1, 1]) sbSlope(F, [x + h * r, e - 0.08, y0], [x + h * r, e, y0], [x + h * r, at(top), top], [x + h * r, at(top) - 0.08, top], [h, 0, 0], shade(c, 0.85)); }
    for (let i = 0; i < 6; i++) { const y = y0 + (y1 - y0) * (i + 0.6) / 6; sbQ(F, t - w, t + w, at(y) - 0.012, y - 0.045, y + 0.045, c); } });
}
// A round mud oven on the ground or a roof.
const erhOven = (K: ErhKit, p: number, n: number, y: number, r: number) => erhFine(K, () => { const t = erhX(K, p); ercDome(K.b, K.s, K.R.a0 + t, K.R.n0 + n, y - 0.05, r, r * 0.95, shade(K.b.wall, 0.95), shade(K.b.wall, 0.9), 6); sbQ(K.F, t - r * 0.3, t + r * 0.3, -n + r + 0.01, y, y + r * 0.5, 0x4a3022); });
// What stands in the strip before the house: a low wall (0), poles (1), a stepped wall with gate posts (2), or pots and plants alone (3).
function erhYard(K: ErhKit, kind: number, plants = 3) {
  const { b, w, F, M } = K, n0 = b.n0, L = (K.E?.lane ?? 0.9) + 0.22; if (n0 < 0.7) return; const o = n0 - 0.08, runs: [number, number][] = [[0.02, K.door - L], [K.door + L, w - 0.02]], c = shade(b.wall, 0.97), walled = kind < 3 && n0 > 0.95;
  if (walled) for (const [i, [a, z]] of runs.entries()) {
    if (z - a < 0.5) continue; const h = 0.85 + 0.3 * M(61); if (kind === 1) { erhFine(K, () => ercFence(F, a, z, o - 0.02, SB_G, 1.25, K.wood)); continue; }
    if (kind === 0) { erhWall(K, F, a, z, o - 0.3, o, SB_G + h, c); continue; }
    const g = Math.min(0.55, (z - a) * 0.4), [p, q] = i ? [a + g, z] : [a, z - g]; erhWall(K, F, p, q, o - 0.3, o - 0.02, SB_G + h, c); erhWall(K, F, i ? a : z - g, i ? a + g : z, o - 0.36, o, SB_G + h + 0.6, c);
  }
  erhPlants(K, plants, walled ? 0.55 : 0.2);
}
// Plants of a dry garden, pots and boulders before the house, `edge` m or more from the pavement, where nothing stands.
function erhPlants(K: ErhKit, count: number, edge: number, kinds: readonly number[] = [0, 3, 1, 0, 2]) {
  const { b, w, M } = K, L = (K.E?.lane ?? 0.9) + 1.05, deep = b.n0 - edge; if (deep < 0.5) return;
  erhFine(K, () => { for (let i = 0; i < count; i++) {
    const t = 0.7 + (w - 1.4) * (i + 0.15 + 0.7 * M(70 + i)) / count, kd = kinds[Math.floor(M(90 + i) * kinds.length)], big = Math.min(1, deep * 0.6), n = -deep + Math.max(kd === 2 ? 0.6 : Math.max(0.35, 0.95 * big - edge), deep * 0.6 * M(80 + i)), h = kd === 2 ? 2.1 + M(95 + i) : (kd === 3 ? 0.75 : 0.85) * big;   // (n: in from the front line, so below 0)
    if (Math.abs(t - K.door) < L || [...K.masses, ...K.no].some((m) => m.y0 < 1 && m.y1 > 0.5 && m.n0 > -8 && m.t0 < t + 0.45 && m.t1 > t - 0.45 && m.n0 < n + 0.5)) continue; oacPlant(b, K.s, b.a0 + t, b.n0 + n, SB_G, h, kd, b.model + i * 7);
  } });
}

// ---- crisp solids and rammed earth -------------------------------------------------------------------
// A sloped quad with an aux tag: a lamp, a glow, or (with `v`) a tile at one place.
function erhTag(F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag: number, ay = 0) {
  const P = [p, q, r, v].map((k) => { const [x, z] = sbPt(F, k[0], k[1]); return [x, k[2], z] as const; }), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]), f: [number, number, number] = [H[0] - O[0], h[2], H[1] - O[1]];
  F.s.aux.set(0.5, ay, tag); F.s.tri(...P[0], ...P[1], ...P[2], c, f, true); F.s.tri(...P[0], ...P[2], ...P[3], c, f, true); F.s.aux.set(0, 0, -1);
}
// The layers of a rammed-earth house: the foot of each, its colour and how it wavers. Light from lamps at the wall's foot grazes the lowest after dark (ERH_GRAZE: facade.ts floodlights a wall of this tile from its foot).
interface ErhLayer { y: number; c: number; k: number; in: number; h: number; c2: number }
const ERH_GRAZE = FACADE_PALE_GLASS + FACADE.BLANK, ERH_EARTHS = [0xf4dcae, 0xe2ac6c, 0xd98c6a, 0xb65c3a, 0xeac08c, 0xc8744c, 0xf0ccaa];
function erhLayers(K: ErhKit): ErhLayer[] {
  const { M, b } = K, L: ErhLayer[] = [], base = K.Mi(140, 7), ink = (c: number) => lerpColor(b.wall, ERH_EARTHS[c % 7], 0.72); let y = SB_G - 1, last = -1;
  for (let i = 0; y < SB_G + 11; i++) {
    let c = (base + i * 3 + Math.floor(M(150 + i) * 2)) % 7; if (c === last) c = (c + 1) % 7; last = c; const h = 0.72 + 0.42 * M(160 + i); L.push({ y, c: ink(c), k: M(170 + i) * 6.3, in: h * (0.3 + 0.25 * M(180 + i)), h: 0.13 + 0.2 * M(190 + i), c2: ink(c + 2 + Math.floor(M(200 + i) * 3)) }); y = i ? y + h : SB_G + 0.5 + 0.3 * M(160);
  }
  return L;
}
// How high a layer's foot is at a place on the lot (a from its left end, n from the front line). Every wall asks here, so the layers meet at the corners.
const erhWave = (l: ErhLayer, a: number, n: number) => l.y + 0.1 * Math.sin(a * 0.62 + l.k) + 0.06 * Math.sin(a * 1.31 - n * 0.9 + l.k * 2) + 0.05 * Math.sin(n * 0.7 + l.k * 3);
// The layers on a face over a..z and y0..y1, at `o`. Wide ones fill the wall, and close by each has a narrower one of another earth in it, over a dark seam.
function erhStrata(K: ErhKit, L: ErhLayer[], F: SbFace, a: number, z: number, y0: number, y1: number, o = 0, step = 3.5, seams = true) {
  if (z - a < 0.02 || y1 - y0 < 0.02) return; const n = Math.max(1, Math.round((z - a) / step)), at = (l: ErhLayer, t: number) => erhWave(l, F.a + F.da * t + F.oa * o - K.b.a0, F.n + F.dn * t + F.on * o - K.b.n0), lim = (y: number) => Math.max(y0, Math.min(y1, y));
  for (let i = 0; i < n; i++) {
    const t0 = a + (z - a) * i / n, t1 = a + (z - a) * (i + 1) / n;
    for (let j = 0; j < L.length; j++) {
      const l = L[j], u = L[j + 1], p = lim(j ? at(l, t0) : -9), q = lim(j ? at(l, t1) : -9), r = u ? lim(at(u, t1)) : y1, v = u ? lim(at(u, t0)) : y1; if (v - p < 0.002 && r - q < 0.002) continue;
      erhTag(F, [t0, o, p], [t1, o, q], [t1, o, r], [t0, o, v], [0, 1, 0], l.c, ERH_GRAZE, Math.max(0.01, (l.y + 0.2 - SB_G) / 1.25));
    }
    if (seams) erhFine(K, () => { for (let j = 0; j < L.length; j++) {
      const l = L[j], put = (up: number, h: number, c: number, e: number) => { const p = lim(at(l, t0) + up), q = lim(at(l, t1) + up), r = lim(at(l, t1) + up + h), v = lim(at(l, t0) + up + h); if (v - p > 0.012 || r - q > 0.012) erhTag(F, [t0, o + e, p], [t1, o + e, q], [t1, o + e, r], [t0, o + e, v], [0, 1, 0], c, ERH_GRAZE, Math.max(0.01, (l.y + 0.3 - SB_G) / 1.25)); };
      const e = j % 2 ? 0.013 : 0.017; if (j) { put(l.in, l.h, l.c2, e); if (j % 2) put(l.in - 0.06, 0.06, shade(l.c, 0.8), e); }   // (Two seams that meet lie at two depths.)
    } });
  }
}
// An opening through a solid's front: from p to p, from y to y, its glass `dep` back. `lamp` lights all of it after dark, `bar` is the lintel over it, and `door` leaves it open to a door.
interface ErhHole { p0: number; p1: number; y0: number; y1: number; dep?: number; lamp?: boolean; bar?: number; light?: number; open?: boolean; frame?: boolean }
interface ErhSolid { y0?: number; c?: number; L?: ErhLayer[] | null; holes?: ErhHole[]; sides?: ErhHole | null; faces?: number[]; lid?: number; frame?: number; roofed?: boolean }   // (`roofed`: a pitched roof lies on it)
// Glass over a..z of a face, `n` lights across.
function erhGlass(K: ErhKit, F: SbFace, a: number, z: number, o: number, y0: number, y1: number, lamp = false, fr = 0x4a4038, pitch = 1.5) {
  if (z - a < 0.1) return; const n = Math.max(1, Math.ceil((z - a) / pitch - 0.15)), m = Math.max(1, Math.ceil((y1 - y0) / 2.4 - 0.15)), g = Math.ceil(n / 2);
  if (lamp) sbQ(F, a, z, o, y0, y1, ERH_NIGHT, ERH_LAMP); else for (let i = 0; i < g; i++) for (let j = 0; j < m; j++) sbPic(F, a + (z - a) * i / g, a + (z - a) * (i + 1) / g, o, y0 + (y1 - y0) * j / m, y0 + (y1 - y0) * (j + 1) / m, ERH_PANE, 0xffffff, K.cell++, j);
  // (A lit pane keeps its bars afar, so no broad face of light has none.)
  const bars = (from: number, to: number) => { for (let i = from; i < to; i++) { const t = a + (z - a) * i / n; sbQ(F, Math.max(a, t - 0.045), Math.min(z, t + 0.045), o + 0.014, y0, y1, fr); } }; if (lamp) bars(1, n); erhFine(K, () => { bars(0, lamp ? 1 : n); bars(n, n + 1); for (let j = 1; j < m; j++) { const y = y0 + (y1 - y0) * j / m; sbQ(F, a, z, o + 0.028, y - 0.045, y + 0.045, fr); } });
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
        const w = [0.4, 0.62, 0.5][(i + j + f) % 3], t = a + l * (j + 0.5 + 0.2 * (K.M(400 + i * 7 + j) - 0.5)) / n; sbPic(F, t - w + 0.12, t + w, 0.028, y, y + 0.83, ERH_PANE, 0xffffff, K.cell++); erhFine(K, () => { sbQ(F, t - w, t + w, 0.028, y + 0.83, y + 0.95, shade(m.c, 0.5)); sbQ(F, t - w, t - w + 0.12, 0.028, y, y + 0.83, shade(m.c, 0.62)); });
        const e = q === 1 ? m.t0 : m.t1; K.no.push({ t0: e - 0.1, t1: e + 0.1, n0: t - w, n1: t + w, y0: y, y1: y + 0.95 });
      } }
    }
  }
}
const erhFlush = (K: ErhKit) => { for (const f of K.later) f(); K.later.length = 0; };
// A solid with sharp edges over p0..p1 and n0..n1 up to y1, in plaster of one colour or (`L`) in layers, with real openings through its front and through its sides on a street.
function erhSolid(K: ErhKit, p0: number, p1: number, n0: number, n1: number, y1: number, o: ErhSolid = {}): ErhMass {
  const { b, s } = K, [t0, t1] = erhT(K, p0, p1), c = o.c ?? b.wall, y0 = o.y0 ?? SB_G; [n0, y1] = erhClear(K, t0, t1, n0, n1, y0, y1); const m: ErhMass = { t0, t1, n0, n1, y0, y1, c }, fr = o.frame ?? K.wood; K.masses.push(m); erhTop(K, y1);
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
      if (h.y0 > y0 + 0.03 || !h.open) erhFine(K, () => sbFlat(F, u, v, e, 0, h.y0 + (h.y0 < y0 + 0.03 ? 0.012 : 0), shade(c, 1.04))); sbFlat(F, u, v, e, 0, h.y1, shade(dk, 0.75), -1); if (u > a + 0.02) sbWall(F, u, e, u, 0, 1, 0, h.y0, h.y1, dk); if (v < z - 0.02) sbWall(F, v, e, v, 0, -1, 0, h.y0, h.y1, dk);
      if (!h.open) erhGlass(K, F, u, v, e, h.y0, h.y1, h.lamp, fr, h.light);
      if (h.bar !== undefined) { const [k0, k1] = [Math.max(a + 0.02, u - 0.35), Math.min(z - 0.02, v + 0.35)]; sbQ(F, k0, k1, 0.03, h.y1, h.y1 + 0.2, h.bar); erhFine(K, () => { sbFlat(F, k0, k1, 0, 0.03, h.y1 + 0.2, shade(h.bar!, 1.2)); sbFlat(F, k0, k1, 0, 0.03, h.y1, shade(h.bar!, 0.6), -1); }); }
      if (h.frame && !h.open) erhFine(K, () => { const x = Math.min(0.24, F.low - 0.02), w = 0.09, k = h.bar ?? fr; for (const [g, i] of [[u, 1], [v - w, 0]] as const) { sbQ(F, g, g + w, x, h.y0, h.y1, k); sbWall(F, i ? g : g + w, e, i ? g : g + w, x, i ? -1 : 1, 0, h.y0, h.y1, shade(k, 0.9)); sbWall(F, i ? g + w : g, e, i ? g + w : g, x, i ? 1 : -1, 0, h.y0, h.y1, shade(k, 0.7)); } for (const [g, i] of [[h.y0, 0], [h.y1 - w, 1]] as const) { sbQ(F, u + w, v - w, x, g, g + w, k); sbFlat(F, u + w, v - w, e, x, i ? g : g + w, shade(k, 0.8), i ? -1 : 1); } sbFlat(F, u, v, 0, x, h.y1 - 0.001, shade(k, 1.15)); });
    }
    skin(at, z, y0, y1);
  }
  // (Its top: a worn edge of its own colour round the roof.)
  const F = K.F, top = o.L ? o.L[(o.L.length >> 1)].c : c; if (o.roofed) { sbFlat(F, t0 + 0.04, t1 - 0.04, -n1 + 0.04, -n0 - 0.04, y1 - 0.06, shade(top, 0.8)); return; }
  // (The edge is left out where a storey stands on it: a sliver of it beside that storey's wall would draw as a dashed line.)
  let R: [number, number, number, number][] = [[t0, t1, n0, n1]]; for (const B of K.masses) if (B !== m && !B.round && B.y0 > 1 && B.y0 < y1 - 0.03 && B.y1 > y1 + 0.3 && B.t0 < t1 && B.t1 > t0 && B.n0 < n1 && B.n1 > n0) { const u0 = B.t0 < t0 + 0.06 ? t0 : B.t0 + 0.03, u1 = B.t1 > t1 - 0.06 ? t1 : B.t1 - 0.03, v0 = B.n0 + 0.03, v1 = B.n1 > n1 - 0.06 ? n1 : B.n1 - 0.03; R = R.flatMap(([a, z, p, q]): [number, number, number, number][] => { const e = Math.max(a, u0), f = Math.min(z, u1), g = Math.max(p, v0), h = Math.min(q, v1); return e >= f || g >= h ? [[a, z, p, q]] : [[a, z, p, g], [a, z, h, q], [a, e, g, h], [f, z, g, h]]; }).filter(([a, z, p, q]) => z - a > 0.001 && q - p > 0.001); }
  for (const [a, z, p, q] of R) sbFlat(F, a, z, -q, -p, y1, shade(top, 1.06)); if (t1 - t0 > 1.4 && n1 - n0 > 1.4) erhFine(K, () => sbFlat(F, t0 + 0.4, t1 - 0.4, -n1 + 0.4, -n0 - 0.4, y1 + 0.014, o.lid ?? K.lid));
  });
  return m;
}
// Upright slats over p0..p1 at `n` in, from y0 to y1, on the front.
function erhSlats(K: ErhKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number, every = 0.46, fill = 0.48) {
  const [t0, t1] = erhT(K, p0, p1), F = K.F, k = sbRound((t1 - t0) / every, 2, 24), e = (t1 - t0) / k; if (t1 - t0 < 0.3) return; const put = (i: number) => sbQ(F, t0 + e * (i + 0.5 - fill / 2), t0 + e * (i + 0.5 + fill / 2), -n, y0, y1, i % 3 ? c : shade(c, 1.12)); for (let i = 0; i < k; i += 2) put(i);
  erhFine(K, () => { for (let i = 1; i < k; i += 2) put(i); for (let i = 0; i < k; i++) for (const q of [-1, 1]) { const t = t0 + e * (i + 0.5 + q * fill / 2); sbWall(F, t, -n - 0.09, t, -n, q, 0, y0, y1, shade(c, 0.76)); } });
}
// A square post at p, `n` in, under a roof at y. None in the way in to the door.
function erhPost(K: ErhKit, p: number, n: number, y: number, c: number, r = 0.1) { const t = erhX(K, p), [a, z] = erhLane(K, r + 0.14); if ((t > a && t < z) || t < r + 0.02 || t > K.w - r - 0.02) return; const F = K.F; sbQ(F, t - r, t + r, -n, SB_G, y, c); erhFine(K, () => { for (const q of [-1, 1]) sbWall(F, t + q * r, -n - 2 * r, t + q * r, -n, q, 0, SB_G, y, shade(c, 0.8)); }); }

// A house of rammed earth: thick walls in hand-laid layers that slide past each other, glass from floor to beam in their shade, rusted steel and warm timber. The model picks one of ten.
const erhRammed: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.9, soft: 0.05, low: true }), { M, Mi, w, d, da, db, D, py, y1 } = K, k = Mi(3, 10), L = erhLayers(K), two = b.floors > 1, T = two ? 2.9 : 0, rust = lerpColor(b.trim, 0xa4532c, 0.72), slat = lerpColor(b.trim, 0xc07c44, 0.75), plain = lerpColor(b.wall, 0xf8ecd6, 0.55), lamp = M(20) < 0.6, back = d - 0.05, yb = py - 0.36, G = SB_G + 0.05, set = D || 1.7;
  // Solids of layers and of plaster; a room of glass behind a porch; the door's wall; and a roof over p0..p1 from the front of the rooms to `f`.
  const ram = (p0: number, p1: number, n0: number, top: number, o: ErhSolid & { n1?: number } = {}) => erhSolid(K, p0, p1, n0, o.n1 ?? ((o.y0 ?? 0) > 1 ? back + 0.02 : back - 0.005 * (K.masses.length + 1)), top, { L, frame: rust, sides: { p0: 0, p1: 1.5, y0: SB_G + 0.7, y1: SB_G + 2.59 - 0.02 * (K.masses.length % 5), bar: rust }, ...o });
  const mud = (p0: number, p1: number, n0: number, top: number, o: ErhSolid & { n1?: number } = {}) => ram(p0, p1, n0, top, { L: null, c: plain, ...o });
  const room = (p0: number, p1: number, n0: number, top: number, o: { y0?: number; ye?: number; lamp?: boolean } = {}) => { if (p1 - p0 < 0.3) return; mud(p0, p1, n0, top, { y0: o.y0 }); const [a, z] = erhT(K, p0, p1); erhGlass(K, erhAt(K, n0), a + 0.08, z - 0.08, 0.02, (o.y0 ?? G - 0.05) + 0.05, o.ye ?? top - 0.4, o.lamp ?? lamp, rust, 1.6); };
  const door = (p0 = da, p1 = db, top = y1 - 0.05, r = true, c = plain) => { if (r) ram(p0, p1, D, top); else mud(p0, p1, D, top, { c }); };
  const roof = (p0: number, p1: number, n1: number, f: number, y = py, th = 0.34, c = rust) => erhBrow(K, p0, p1, n1, f, y, th, c, slat), upper = (p0: number, p1: number, n0: number, y0: number, top: number, o: ErhSolid = {}) => ram(Math.max(0.02, p0), Math.min(w - 0.02, p1), n0, top, { y0, sides: { p0: 0, p1: 1.6, y0: y0 + 0.8, y1: y0 + 2.2, bar: rust }, ...o });
  const small = db < w;
  // An opening for a wall that has none of its own: a slot, or a low square under a lintel.
  const one = (p0: number, p1: number, sq: boolean): ErhSolid => { const l = p1 - p0; if (l < 2) return {}; const p = p0 + l * 0.42, q = sq ? Math.min(1.5, l * 0.36) : 0.5; return { holes: [{ p0: p, p1: p + q, y0: SB_G + (sq ? 0.95 : 0.5), y1: SB_G + (sq ? 2.35 : 2.9), bar: sq ? rust : undefined }] }; };
  if (k === 0) {   // two thick walls of different heights with a tall slot of light between them
    const c = da * 0.62, g = Math.min(0.75, da * 0.2); ram(0, c - g, 0, y1 + 0.75 + T, { holes: [{ p0: c * 0.16, p1: c * 0.16 + 0.55, y0: SB_G + 0.6, y1: y1 - 0.4 }] }); room(c - g - 0.04, c + 0.04, 1.1, y1 + 0.35 + T, { ye: y1 + 0.2 + T, lamp: true }); ram(c, da, 0.55, y1 + 0.1, one(c, da, true)); door(); if (D) roof(da, db, D, 0.2); if (small) ram(db, w, 1.05, y1 + 0.45, { holes: [{ p0: db + (w - db) * 0.25, p1: w - (w - db) * 0.2, y0: SB_G + 0.9, y1: SB_G + 2.6, bar: rust }] }); if (two) upper(c, w, 2.6, y1 - 0.3, y1 + 2.5, { L: null, c: plain, holes: [{ p0: c + 0.8, p1: w - 1, y0: y1 + 0.55, y1: y1 + 2, dep: 0.5 }] });
  } else if (k === 1) {   // one long wall that runs out past a glass room, under a deep slatted porch
    const e = Math.max(1.2, da * 0.34); ram(0, e, 0, y1 + 0.55, { holes: [{ p0: e * 0.36, p1: e * 0.36 + 0.5, y0: SB_G + 0.5, y1: SB_G + 2.9 }] }); room(e - 0.03, da, set + 0.25, y1 - 0.03); door(da, db, y1 + 0.02); if (small) { room(db, w, set + 0.25, y1 - 0.03); ram(w - 0.55, w, 0.3, y1 + 0.35, { n1: d * 0.6, sides: null }); } roof(e, small ? w - 0.55 : w, set + 0.25, 0.05); for (let i = 1; i < 4; i++) erhPost(K, e + (w - e) * i / 4, 0.16, yb, rust, 0.07); if (two) upper(e * 0.6, w * 0.8, 2.7, y1 - 0.4, y1 + 2.6, { holes: [{ p0: e + 0.6, p1: w * 0.8 - 0.7, y0: y1 + 0.5, y1: y1 + 2, bar: rust }] });
  } else if (k === 2) {   // thick fins of earth that stand out between bays of glass, under one timber roof
    const n = sbRound((da - 0.5) / 2.3, 1, 4), f = 0.5, x = set + 0.1; for (let i = 0; i < n; i++) { const p = (da - f) * i / n; ram(p, p + f, 0.1, py - 0.02, { n1: x + 0.6, sides: null, faces: [0, 1, 2] }); } ram(da - f, da, 0.02, py - 0.02, { n1: x + 0.6, sides: null, faces: [0, 1, 2] }); room(0, da, x + 0.12, y1 - 0.2, { ye: yb }); if (small) { room(db, w, x + 0.12, y1 - 0.2, { ye: yb }); ram(w - f, w, 0.06, py - 0.02, { n1: x + 0.6, sides: null, faces: [0, 1, 2] }); } door(da, db, y1 - 0.1); roof(0, w, x + 0.1, 0.03, py + 0.02, 0.4, slat); if (two) upper(w * 0.12, w * 0.7, 2.4, y1 - 0.25, y1 + 2.7, { holes: [{ p0: w * 0.12 + 0.7, p1: w * 0.12 + 1.3, y0: y1 + 0.3, y1: y1 + 2.3 }, { p0: w * 0.36, p1: w * 0.7 - 0.6, y0: y1 + 0.5, y1: y1 + 1.9, bar: rust }] });
  } else if (k === 3) {   // a tower of earth with one deep square window, and a low wing of glass
    const c = Math.max(1.3, Math.min(da * 0.7, 4.6)), h = y1 + 1.9 + T, q = Math.min(1.9, c * 0.55), m = c * 0.5; ram(0, c, 0, h, { holes: [{ p0: m - q / 2, p1: m + q / 2, y0: SB_G + 1, y1: SB_G + 1 + q, dep: 0.6, bar: rust, frame: true, lamp }], n1: d * 0.62, sides: { p0: 0, p1: 0.7, y0: SB_G + 1, y1: h - 0.9 } }); if (da - c > 0.4) room(c - 0.03, da, set + 0.1, y1 - 0.08); door(da, db, y1 + 0.04, false); if (small) ram(db, w, 0.35, y1 + 0.15, one(db, w, false)); roof(c, db, set + 0.1, 0.08); if (two) mud(c - 0.03, w - 0.4, 3, y1 + 2.5, { y0: y1 - 0.3, holes: [{ p0: c + 0.6, p1: w - 1.2, y0: y1 + 0.45, y1: y1 + 2 }] });
  } else if (k === 4) {   // a window from wall to wall under one long steel beam, held between two blocks
    const e = Math.max(0.6, da * 0.17), g = Math.max(0.5, da * 0.14); ram(0, da, 0.02, y1 + 0.35, { holes: [{ p0: e, p1: da - g, y0: SB_G + 0.35, y1: yb, dep: 0.85, bar: rust, lamp, light: 1.7 }] }); door(da, db, y1 - 0.1, false, shade(rust, 1.1)); if (small) ram(db, w, 0.4, y1 + 0.85, { holes: [{ p0: db + (w - db) * 0.4, p1: db + (w - db) * 0.4 + 0.45, y0: SB_G + 0.4, y1: y1 + 0.2 }] }); if (D) roof(da, db, D, 0.03); if (two) { mud(w * 0.2, w * 0.9, 1.6, y1 + 2.9, { y0: y1 - 0.2, holes: [{ p0: w * 0.2 + 0.6, p1: w * 0.62, y0: y1 + 0.7, y1: y1 + 2.4, lamp: false }] }); erhSlats(K, w * 0.66, w * 0.87, 1.55, y1 + 0.5, y1 + 2.7, slat); }
  } else if (k === 5) {   // a base of earth across the lot, and a lantern of glass and timber on it
    const q = Math.min(2.2, da * 0.5); ram(0, da, 0, y1 - 0.02, { holes: [{ p0: da * 0.2, p1: da * 0.2 + q, y0: SB_G + 0.9, y1: SB_G + 2.7, bar: slat }, { p0: da * 0.2 + q + 0.7, p1: da * 0.2 + q + 1.15, y0: SB_G + 0.3, y1: SB_G + 2.7 }].filter((h) => h.p1 < da - 0.4) }); door(da, db, y1 - 0.16, false); if (small) ram(db, w, 0.5, y1 + 0.4, one(db, w, false)); if (D) roof(da, db, D, 0.03, py - 0.02); const a = 0.6, z = w * 0.72, h = two ? 2.7 : 1.35; mud(a, z, 1.5, y1 + h, { y0: y1 - 0.3, c: slat }); const [u, v] = erhT(K, a, z); erhGlass(K, erhAt(K, 1.5), u + 0.1, v - 0.1, 0.02, y1 + 0.05, y1 + h - 0.12, true, slat, 1.4); erhSlats(K, a + (z - a) * 0.55, z - 0.1, 1.38, y1 + 0.02, y1 + h - 0.05, slat); erhBrow(K, a - 0.3, z + 0.4, d - 0.01, 0.7, y1 + h + 0.36, 0.36, rust, slat); { const [p, q] = erhT(K, a - 0.3, z + 0.4); sbWall(K.F, p + 0.02, 0.01 - d, q - 0.02, 0.01 - d, 0, -1, y1 + h, y1 + h + 0.36, shade(rust, 0.9)); }
  } else if (k === 6) {   // walls that step up from one end to the other, each farther back than the last
    const n = da > 6 ? 3 : 2; for (let i = 0; i < n; i++) { const p0 = da * i / n - (i ? 0.35 : 0), p1 = da * (i + 1) / n; ram(p0, p1, (n - 1 - i) * 0.62 + 0.04, y1 - 0.35 + (n - 1 - i) * 0.62 + (i === 0 ? T : 0), { holes: [i % 2 ? { p0: p0 + (p1 - p0) * 0.45, p1: p1 - 0.45, y0: SB_G + 0.05, y1: yb - 0.2, bar: rust, lamp } : { p0: p0 + (p1 - p0) * 0.32, p1: p0 + (p1 - p0) * 0.32 + 0.5, y0: SB_G + 0.6, y1: yb }] }); } door(da, db, y1 + 0.13); if (small) ram(db, w, 0.3, y1 + 0.75, one(db, w, true)); if (D) roof(da, db, D, 0.06); if (two) mud(da * 0.4, w - 0.1, 2.9, y1 + 2.55, { y0: y1 - 0.5, holes: [{ p0: da * 0.4 + 0.8, p1: w - 1.2, y0: y1 + 0.75, y1: y1 + 2.1 }] });
  } else if (k === 7) {   // a wall that sweeps in a curve to the door
    const r = Math.min(3, da * 0.62, d * 0.3), n = 5, top = y1 + 0.5, c = r; ram(c, da, 0, top, { holes: [{ p0: c + (da - c) * 0.3, p1: Math.max(c + (da - c) * 0.3 + 0.5, da - 0.6), y0: SB_G + 0.5, y1: yb, bar: rust, dep: 0.6, lamp }] }); ram(0.02, c + 0.2, r - 0.02, top - 0.02, { faces: [1, 2, 3], sides: null });
    for (let i = 0; i < n; i++) { const P = (j: number): [number, number] => { const q = Math.PI / 2 * j / n; return [erhX(K, c - Math.sin(q) * (r - 0.02)), -r + Math.cos(q) * r]; }, [t0, o0] = P(i), [t1, o1] = P(i + 1), F = K.F, len = Math.hypot(t1 - t0, o1 - o0); for (let j = 0; j < L.length; j++) { const at = (l: ErhLayer, t: number, e: number) => Math.max(SB_G, Math.min(top, erhWave(l, t, -e))), l = L[j], u = L[j + 1], p = j ? at(l, t0, o0) : SB_G, q = j ? at(l, t1, o1) : SB_G, v = u ? at(u, t1, o1) : top, x = u ? at(u, t0, o0) : top; if (x - p < 0.002 && v - q < 0.002) continue; erhTag(F, [t0, o0, p], [t1, o1, q], [t1, o1, v], [t0, o0, x], [(o0 - o1) / len * (K.left ? -1 : 1), Math.abs(t1 - t0) / len, 0], l.c, ERH_GRAZE, Math.max(0.01, (l.y + 0.2 - SB_G) / 1.25)); } sbTri(F, [erhX(K, c), -r, top], [t0, o0, top], [t1, o1, top], [0, 0, 1], shade(L[5].c, 1.06)); }
    door(da, db, y1 + 0.02); if (D) roof(da, small ? w : db, set, 0.03); if (small) room(db, w, set + 0.1, y1 - 0.1); if (two) upper(w * 0.35, w - 0.4, 2.6, y1 - 0.3, y1 + 2.6, { L: null, c: plain, holes: [{ p0: w * 0.35 + 0.8, p1: w - 1.3, y0: y1 + 0.8, y1: y1 + 2.1, bar: rust }] });
  } else if (k === 8) {   // one great block with a frame of rusted steel pushed through it, and slots
    const m = da * 0.56, q = Math.min(2.4, da * 0.42), h = y1 + 0.9 + T; ram(0, da, 0, h, { holes: [{ p0: m * 0.3, p1: m * 0.3 + 0.38, y0: SB_G + 0.5, y1: h - 0.7 }, { p0: m * 0.3 + 0.9, p1: m * 0.3 + 1.28, y0: SB_G + 1.2, y1: h - 0.7 }, { p0: Math.max(m * 0.3 + 1.7, da - q - 0.5), p1: da - 0.5, y0: SB_G + 0.6, y1: SB_G + 0.6 + q, bar: rust, frame: true, dep: 0.5, lamp }].filter((v) => v.p1 < da - 0.3 && v.p1 - v.p0 > 0.3) }); door(da, db, y1 - 0.1, false, rust); if (small) ram(db, w, 0.7, y1 + 0.25, { holes: [{ p0: db + (w - db) * 0.3, p1: w - (w - db) * 0.25, y0: SB_G + 1.3, y1: SB_G + 2.1, bar: rust }] }); if (D) roof(da, db, D, 0.03, py, 0.4);
  } else {   // two blocks and a glass hall between them behind a slatted screen, with a long brow over all
    const a = Math.max(1.3, da * 0.3), z = small && w - db > 1.5 ? db : w; ram(0, a, 0.12, y1 + 0.35, { holes: [{ p0: a * 0.3, p1: a * 0.3 + 0.5, y0: SB_G + 1, y1: SB_G + 2.9 }] }); room(a - 0.03, da, set + 0.15, y1 + 0.05 + (two ? 0 : 0.55), { ye: yb }); door(da, db, y1 - 0.06); if (z < w) ram(z, w, 0.5, y1 + 0.75 + T, one(z, w, true)); else if (small) mud(db, w, set + 0.15, y1 - 0.14); roof(a, z, set + 0.15, 0.02, py, 0.36, slat); if (da - a > 1.6) { erhSlats(K, a + (da - a) * 0.12, a + (da - a) * 0.56, 0.12, SB_G + 0.1, yb, slat); } erhPost(K, da - 0.2, 0.14, yb, rust, 0.07); if (two) upper(0.4, w * 0.6, 2.3, y1 - 0.2, y1 + 2.6, { holes: [{ p0: 1.1, p1: w * 0.6 - 0.8, y0: y1 + 0.7, y1: y1 + 2, bar: rust }] });
  }
  erhDoor(K, rust, rust);
  // The dry garden, behind a low wall of the same earth.
  const n0 = b.n0, Q = (K.E?.lane ?? 0.9) + 0.3; if (n0 > 1.2 && M(30) < 0.7) { const [a, z] = K.left ? [0.05, K.door - Q] : [K.door + Q, w - 0.05], o = n0 - 0.1, top = SB_G + 0.55 + 0.35 * M(31), cut = K.left ? z - (z - a) * 0.12 : a + (z - a) * 0.12, [p, q] = K.left ? [a, cut] : [cut, z]; erhStrata(K, L, erhAt(K, -o), p, q, SB_G, top, 0, 3); sbFlat(K.F, p, q, o - 0.4, o, top, shade(L[4].c, 1.06)); erhFine(K, () => { for (const [t, h] of [[p, -1], [q, 1]] as const) sbWall(K.F, t, o - 0.4, t, o, h, 0, SB_G, top, L[2].c); sbWall(K.F, p, o - 0.4, q, o - 0.4, 0, -1, SB_G, top, L[2].c); }); }
  erhPlants(K, 3, n0 > 1.2 ? 0.6 : 0.2, [0, 4, 2, 0, 4, 1]);
};

// ---- the types ---------------------------------------------------------------------------------------
const ERH_TINY: ErhLook = { w: 0.66, h: 0.78, sill: 1.1, pitch: 2.7, loose: 0.45 };
// The oldest houses: rooms of mud piled in steps back from the street, with ladders between the roofs. The model picks the heap's shape.
const erhPueblo: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.65, soft: 0.3 }), { M, Mi, w, d, y1 } = K, k = Mi(3, 8), hi = (j: number) => erhHi(K, j), c = b.wall, c2 = shade(c, 1.05), c3 = lerpColor(c, 0xe8c89c, 0.35), T = b.floors > 1 ? hi(1) - y1 : 0.9;
  const lad = (m: ErhMass | null, at = 0.3) => { if (m && m.y1 - m.y0 > 1.2) { const t = m.t0 + (m.t1 - m.t0) * at; erhLadder(K, erhAt(K, m.n0), t, 0, m.y0 + 0.42, m.y1); K.no.push({ t0: t - 0.3, t1: t + 0.3, n0: m.n0 - 0.7, n1: m.n0, y0: m.y0, y1: m.y1 }); } };
  let porch: ErhSpan | null = null;
  if (k === 0) { porch = erhFront(K, { outer: [0, 0.35], inner: [0.6, -0.1], small: [1, 0.2], tone: [c, c2, c3] }).porch; const u = erhUp(K, 0, w * 0.64, 2.3, hi(1), { c: c2 }); erhUp(K, 0, w * 0.36, 4.7, hi(2), { c }); lad(u, K.left ? 0.8 : 0.2); }
  else if (k === 1) { porch = erhFront(K, { outer: [1.1, -0.1], inner: [0.45, 0.15], small: [1.1, -0.05], tone: [c3, c, c3] }).porch; const u = erhUp(K, w * 0.15, w * 0.85, 2.4, hi(1), { c: c2 }); erhUp(K, w * 0.3, w * 0.7, 4.5, hi(2), { c: c3 }); lad(u, 0.2); }
  else if (k === 2) { porch = erhFront(K, { outer: [0, T], small: [0.05, T * 0.55], porch: true, cut: 0.62, tone: [c, c3, c2] }).porch; erhUp(K, 0, w * 0.4, 2.8, hi(2), { c: c2 }); }
  else if (k === 3) { porch = erhFront(K, { outer: [0.4, 0], inner: [0, 0.1], small: [0.4, 0.05], tone: [c, c, c2] }).porch; const u = erhUp(K, 0, w, 2.6, hi(1), { c: c3 }); lad(u, 0.25); if (d > 8) erhUp(K, w * 0.3, w, 5, hi(2), { c }); }
  else if (k === 4) { porch = erhFront(K, { outer: [0.9, 0.55], inner: [0, -0.2], small: [1.5, 0.75], tone: [c2, c, c3], cut: 0.45 }).porch; const u = erhUp(K, w * 0.3, w * 0.78, 3.4, hi(1), { c }); lad(u, 0.75); }
  else if (k === 5) { porch = erhFront(K, { outer: [0, 0.4], small: "porch", porch: true, cut: 0.5, tone: [c2, c, c] }).porch; const u = erhUp(K, 0, w * 0.7, 2.2, hi(1), { c }); lad(u, K.left ? 0.85 : 0.15); }
  else if (k === 6) { const r = Math.min(1.7, w * 0.17, d * 0.3); porch = erhFront(K, { outer: [r * 0.9, 0.1], inner: [0.3, 0], small: [0.7, 0.4], tone: [c2, c, c3] }).porch; if (K.da > 2 * r + 0.3) erhDrum(K, r + 0.02, r + 0.02, r, SB_G, y1 + T * 0.75, c, 8, 0.9); erhUp(K, w * 0.32, w, 2.6, hi(1), { c: c3 }); }
  else { porch = erhFront(K, { outer: [1.4, T], inner: [0.2, 0], small: [0, 0.3], tone: [c3, c, c2], cut: 0.55 }).porch; const u = erhUp(K, w * 0.5, w, 3.2, hi(1) - 0.35, { c }); lad(u, 0.3); erhUp(K, 0, w * 0.42, 4.4, hi(2), { c: c2 }); }
  if (porch) erhPorch(K, porch.p0, porch.p1, porch.set, 0, K.py, { bays: porch.p1 - porch.p0 > 3.4 ? undefined : 1 });
  erhLight(K, { ...ERH_TINY, lintel: M(6) < 0.5 ? K.wood : undefined }); erhBeams(K); erhDoor(K); erhYard(K, [0, 3, 3, 1][Mi(60, 4)], 3); if (b.n0 > 1.9 && K.da > 2.6) erhOven(K, 1.3, -b.n0 * 0.45, SB_G, 0.6);
};

// The merchants' houses: long earth walls with crisp brick copings, white porches, shutters and pedimented windows.
const erhTerritorial: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 3, soft: 0.05 }), { M, Mi, w } = K, k = Mi(3, 8), hi = (j: number) => erhHi(K, j), two = b.floors > 1, T = two ? K.fh : 0, white = lerpColor(b.trim, 0xffffff, 0.75), brick = lerpColor(0xa85a3c, b.accent, 0.12), c2 = shade(b.wall, 1.04);
  const gal = (p: ErhSpan | null, rail = false) => { if (p) erhPorch(K, p.p0, p.p1, p.set, 0, K.py, { white, rail, bays: sbRound((p.p1 - p.p0) / 1.9, 1, 7) }); };
  if (k === 0) { gal(erhFront(K, { cut: 0, porch: true, small: "porch", inner: [1.9, 0] }).porch, true); if (two) erhUp(K, w * 0.12, w * 0.88, 2.7, hi(1), { c: c2 }); }
  else if (k === 1) { gal(erhFront(K, { outer: [0, 0.5], small: [0, 0.5], porch: true, cut: 0.6 }).porch); if (two) erhUp(K, 0, w, 3, hi(1), { c: c2 }); }
  else if (k === 2) { gal(erhFront(K, { outer: [0.1, 0], cut: 1, small: [0.1, 0], door: 0.55 }).porch); if (two) erhUp(K, 0, w * 0.6, 2, hi(1), { c: c2 }); }
  else if (k === 3) gal(erhFront(K, { outer: [0, 0.35 + T], small: "porch", porch: true, cut: 0.5 }).porch, true);
  else if (k === 4) gal(erhFront(K, { outer: [0.12, T], cut: 1, small: [0.12, T], door: T + 0.4 }).porch);
  else if (k === 5) gal(erhFront(K, { cut: 0, porch: true, small: [0, 0.6 + T], inner: [1.9, 0] }).porch);
  else if (k === 6) { gal(erhFront(K, { outer: [0.9, -0.1], inner: [0.15, 0.35], small: [0.9, -0.1], door: 0.45, cut: 0.55 }).porch); if (two) erhUp(K, w * 0.25, w * 0.75, 2.2, hi(1), { c: c2 }); }
  else gal(erhFront(K, { outer: [0.7, T], small: [0, 0.2], porch: true, cut: 0.42 }).porch, true);
  erhCoping(K, brick, 2 + Mi(8, 2));
  erhLight(K, { w: 0.92, h: 1.5, sill: 0.8, pitch: 2.5, crop: SB_SASH, fr: white, pediment: M(10) < 0.6 ? white : undefined, shutter: M(9) < 0.55 ? b.accent : undefined });
  if (M(11) < 0.6) erhChimney(K, w * (M(12) < 0.5 ? 0.22 : 0.78), 4.6, 1.9, brick, 0.7);
  erhDoor(K, white); erhYard(K, [3, 0, 3][Mi(60, 3)], 3);
};

// A hipped roof of metal over p0..p1 and n0..n1 from its eaves at y up `h`, `ov` over the walls where it may, its top drawn in to a ridge. `cut` takes the front corner
// at one end off, `f` along the front eave and `s` along the side one, where a tower stands through it.
function erhHip(K: ErhKit, p0: number, p1: number, n0: number, n1: number, y: number, h: number, ov: number, c: number, edge: number, cut?: { end: number; t: number; n: number }) {
  const [a, z] = erhT(K, p0, p1), f = K.b.flank, e0 = a < 0.05 && f[0] !== "street" ? 0.004 - a : -ov, e1 = z > K.w - 0.05 && f[1] !== "street" ? K.w - 0.004 - z : ov, t0 = a + e0, t1 = z + e1, o0 = -n0 + ov, o1 = -Math.min(n1 + 0.2, K.d - 0.01), F = K.F, D = o0 - o1, W = t1 - t0, i = Math.min(D, W) / 2, u = y + 0.17;
  const B: SbP3[] = [[t0, o0, u], [t1, o0, u], [t1, o1, u], [t0, o1, u]], R: [SbP3, SbP3] = W > D ? [[t0 + i, (o0 + o1) / 2, u + h], [t1 - i, (o0 + o1) / 2, u + h]] : [[(t0 + t1) / 2, o0 - i, u + h], [(t0 + t1) / 2, o1 + i, u + h]], dk = shade(c, 0.93);
  if (cut) {
    const e = cut.end, u0 = e ? t1 : t0, k = e ? -1 : 1, cf = (cut.t - u0) * k, cs = o0 + cut.n, x = cf * cs / (cf + cs), C1: SbP3 = [cut.t, o0, u], C2: SbP3 = [u0, -cut.n, u], T: SbP3 = [u0 + k * x, o0 - x, u + h * x / i], [near, far] = e ? [B[2], B[3]] : [B[3], B[2]], front = e ? B[0] : B[1], wide = W > D, Rn = wide ? R[e] : R[0], Rf = wide ? R[1 - e] : R[1];
    const fan = (P: SbP3[], g: SbP3, col: number) => { for (let j = 1; j + 1 < P.length; j++) sbTri(F, P[0], P[j], P[j + 1], g, col); };
    fan(wide ? [C1, front, Rf, Rn, T] : [C1, front, Rn, T], [0, 1, 1], c); fan(wide ? [C2, T, Rn, near] : [C2, T, Rn, Rf, near], [-k, 0, 1], dk); if (wide) { sbSlope(F, B[2], B[3], R[0], R[1], [0, -1, 1], c); sbTri(F, front, far, Rf, [k, 0, 1], dk); } else { sbTri(F, B[2], B[3], R[1], [0, -1, 1], c); sbSlope(F, front, far, R[1], R[0], [k, 0, 1], dk); }
    sbQ(F, Math.min(cut.t, front[0]), Math.max(cut.t, front[0]), o0, y, u, edge); sbWall(F, u0, o1, u0, -cut.n, -k, 0, y, u, edge); sbWall(F, front[0], o1, front[0], o0, k, 0, y, u, edge);
    erhFine(K, () => { sbWall(F, t0, o1, t1, o1, 0, -1, y, u, edge); sbFlat(F, Math.min(cut.t, front[0]), Math.max(cut.t, front[0]), o1, o0, y, shade(edge, 0.72), -1); sbFlat(F, Math.min(u0, cut.t), Math.max(u0, cut.t), o1, -cut.n, y, shade(edge, 0.72), -1); }); return;
  }
  if (W > D) { sbSlope(F, B[0], B[1], R[1], R[0], [0, 1, 1], c); sbSlope(F, B[2], B[3], R[0], R[1], [0, -1, 1], c); sbTri(F, B[1], B[2], R[1], [1, 0, 1], dk); sbTri(F, B[3], B[0], R[0], [-1, 0, 1], dk); }
  else { sbTri(F, B[0], B[1], R[0], [0, 1, 1], c); sbTri(F, B[2], B[3], R[1], [0, -1, 1], c); sbSlope(F, B[1], B[2], R[1], R[0], [1, 0, 1], dk); sbSlope(F, B[3], B[0], R[0], R[1], [-1, 0, 1], dk); }
  sbQ(F, t0, t1, o0, y, u, edge); for (const [t, q] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, o1, t, o0, q, 0, y - 0.03, u, edge); erhFine(K, () => { sbWall(F, t0, o1, t1, o1, 0, -1, y, u, edge); sbFlat(F, t0, t1, o1, o0, y, shade(edge, 0.72), -1); });
}
// A gabled metal roof with its ridge along the front (`side`) or in from it, and the gables' walls.
function erhGable(K: ErhKit, p0: number, p1: number, n0: number, n1: number, y: number, h: number, ov: number, c: number, edge: number, wall: number, side: boolean) {
  const [a, z] = erhT(K, p0, p1), F = K.F, f = K.b.flank, e0 = a < 0.05 ? (f[0] === "street" ? -ov : 0.004 - a) : -ov, e1 = z > K.w - 0.05 ? (f[1] === "street" ? ov : K.w - 0.004 - z) : ov, th = 0.16;
  if (!side) { const m = (a + z) / 2, s = h / (z - a) * 2, L: [number, number][] = [[a + e0, y + e0 * s], [m, y + h], [z + e1, y - e1 * s]]; oacPlate(F, L, -n1 - 0.004, -n0 + ov, th, c, edge, shade(edge, 0.75)); for (const [o, q] of [[-n0, 1], [-n1, -1]] as const) { const k = q > 0 ? wall : shade(wall, 0.97); sbWall(F, a, o, z, o, 0, q, y - 0.08, y, k); sbTri(F, [a, o, y], [z, o, y], [m, o, y + h + 0.02], [0, q, 0], k); } return; }
  const m = -(n0 + n1) / 2, s = h / (n1 - n0) * 2, o0 = -n0 + ov, y0 = y - ov * s, t0 = a + e0, t1 = z + e1, u = y + h; for (const q of [0, th]) { const up = q ? 1 : -1, k = q ? c : shade(edge, 0.75); sbSlope(F, [t0, o0, y0 + q], [t1, o0, y0 + q], [t1, m, u + q], [t0, m, u + q], [0, up, up], k); if (q) sbSlope(F, [t0, -n1, y + q], [t1, -n1, y + q], [t1, m, u + q], [t0, m, u + q], [0, -up, up], k); }
  sbQ(F, t0, t1, o0, y0, y0 + th, edge); for (const [t, q, g] of [[t0, -1, a], [t1, 1, z]] as const) { sbSlope(F, [t, o0, y0], [t, m, u], [t, m, u + th], [t, o0, y0 + th], [q, 0, 0], edge); sbSlope(F, [t, -n1, y], [t, m, u], [t, m, u + th], [t, -n1, y + th], [q, 0, 0], edge); sbTri(F, [g, -n0, y - 0.05], [g, -n1, y - 0.05], [g, m, u + 0.02], [q, 0, 0], shade(wall, 0.97)); }
}
// A lean-to roof over a porch: from y1 at the wall `back` in down to y at `front`, on white posts.
function erhShed(K: ErhKit, p0: number, p1: number, back: number, front: number, y: number, y1: number, c: number, white: number, rail: boolean) {
  const [a, z] = erhT(K, p0, p1), t0 = a + 0.02, t1 = z - 0.02, F = K.F, o = -front, i = -back; sbSlope(F, [t0, o, y], [t1, o, y], [t1, i, y1], [t0, i, y1], [0, 1, 1], c); erhFine(K, () => sbSlope(F, [t0, o - 0.02, y - 0.04], [t1, o - 0.02, y - 0.04], [t1, i, y1 - 0.04], [t0, i, y1 - 0.04], [0, -1, -1], shade(white, 0.75))); sbQ(F, t0, t1, o, y - 0.26, y, white); erhFine(K, () => sbWall(F, t0, o - 0.025, t1, o - 0.025, 0, -1, y - 0.26, y - 0.05, shade(white, 0.78))); for (const [t, q] of [[t0, -1], [t1, 1]] as const) sbTri(F, [t, o, y - 0.05], [t, i, y - 0.05], [t, i, y1], [q, 0, 0], shade(white, 0.9));
  const n = sbRound((t1 - t0) / 1.9, 1, 6), [l0, l1] = erhLane(K, 0.24); let last = -9;
  for (let j = 0; j <= n; j++) { const t = t0 + 0.1 + (t1 - t0 - 0.2) * j / n, out = t > l0 && t < l1; if (!out) { sbQ(F, t - 0.08, t + 0.08, o - 0.02, SB_G, y - 0.26, white); erhFine(K, () => { sbWall(F, t - 0.08, o - 0.18, t + 0.08, o - 0.18, 0, -1, SB_G, y - 0.26, shade(white, 0.8)); for (const q of [-1, 1]) { sbWall(F, t + q * 0.08, o - 0.18, t + q * 0.08, o - 0.02, q, 0, SB_G, y - 0.26, shade(white, 0.85)); if (t + q * 0.42 > t0 && t + q * 0.42 < t1) sbTri(F, [t + q * 0.08, o - 0.03, y - 0.26], [t + q * 0.42, o - 0.03, y - 0.26], [t + q * 0.08, o - 0.03, y - 0.62], [0, 1, 0], white); } }); } if (rail && last > 0 && !out && !(last < l1 && t > l0)) erhFine(K, () => { for (const q of [1, -1]) sbWall(F, last + 0.08, o - 0.11 + q * 0.01, t - 0.08, o - 0.11 + q * 0.01, 0, q, SB_G + 0.15, SB_G + 0.85, shade(white, q > 0 ? 0.88 : 0.8)); }); last = out ? -9 : t; }
  erhHang(K, t0, t1, (o + i) / 2, y - 0.1); K.no.push({ t0: a, t1: z, n0: front - 0.1, n1: back, y0: y - 0.2, y1: y1 + 0.05 });
}
// A sleeping porch: panes between white bars over a boarded rail, on a mass's front face.
function erhScreen(K: ErhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, white: number, rail: number) {
  if (t1 - t0 < 0.7) return; sbQ(F, t0, t1, o, y0, y0 + 0.75, rail); const n = sbRound((t1 - t0) / 1.15, 1, 9), e = (t1 - t0) / n; for (let i = 0; i < n; i++) sbPic(F, t0 + e * i, t0 + e * (i + 1), o, y0 + 0.75, y1, ERH_PANE, 0xffffff, K.cell++);
  erhFine(K, () => { for (let i = 0; i <= n; i++) sbQ(F, Math.max(t0, t0 + e * i - 0.06), Math.min(t1, t0 + e * i + 0.06), o + 0.014, y0 + 0.75, y1, white); sbQ(F, t0, t1, o + 0.028, y0 + 0.7, y0 + 0.82, white); });
}
// The bathing season's cottages and boarding houses: painted boards or plaster under a low metal roof, with a porch and a glazed sleeping porch. The model picks the roof.
const erhCottage: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.9, soft: 0.04 }), { M, Mi, w, d, da, db, D, F } = K, k = Mi(3, 8), n = b.floors, white = lerpColor(b.trim, 0xffffff, 0.7), c = b.wall, tin = b.roof, py = K.py + 0.1, y1 = Math.max(SB_LOW + 0.05, py + 0.55), Y = y1 + (n - 1) * K.fh, dn = d - 0.06, rail = lerpColor(c, white, 0.5), set = D || 0;
  const box = (p0: number, p1: number, n0: number, top: number, n1 = dn, o: ErhSolid = {}) => erhSolid(K, p0, p1, n0, n1, top, { c, roofed: true, ...o });
  // The porch: along the front where the door stands back, or a glazed one beside the door.
  const porch = (p0: number, p1: number) => { if (D) erhShed(K, p0, p1, D, 0, py, py + 0.5, tin, white, M(8) < 0.6); };
  const glaze = (m: ErhMass, f: number, p0: number, p1: number) => { const [t0, t1] = erhT(K, p0, p1), y = f ? y1 + (f - 1) * K.fh + 0.05 : SB_G; erhScreen(K, erhAt(K, m.n0), t0, t1, 0.02, y, y + 2.55, white, rail); K.no.push({ t0, t1, n0: m.n0 - 0.3, n1: m.n0, y0: y - 0.05, y1: y + 2.7 }); };
  if (k === 0) { const m = box(0, w, set, Y); porch(0, w); if (n > 1) glaze(m, 1, w * 0.12, w * 0.88); else if (!D && da > 1.5) glaze(m, 0, 0.25, da - 0.2); erhHip(K, 0, w, set, dn, Y, 1.5, 0.5, tin, white); }
  else if (k === 1) { const m = box(0, w, set, Y); porch(0, w); if (n > 1) glaze(m, 1, w * 0.2, w * 0.8); erhGable(K, 0, w, set, dn, Y, Math.min(2.6, w * 0.24), 0.45, tin, white, c, false); erhFine(K, () => { const t = w / 2, G = erhAt(K, set), y = Y + 0.35; sbQ(G, t - 0.45, t + 0.45, 0.016, y, y + 1, white); sbQ(G, t - 0.33, t + 0.33, 0.03, y + 0.1, y + 0.9, 0x4a5a5c); }); }
  else if (k === 2) { const m = box(0, w, set, Y); porch(0, w); if (n > 1) glaze(m, 1, 0.3, w * 0.55); else if (!D && da > 1.5) glaze(m, 0, 0.25, da - 0.2); erhGable(K, 0, w, set, dn, Y, 1.7, 0.4, tin, white, c, true); const q = erhX(K, w * 0.5), g = Math.min(1.5, w * 0.18); const L: [number, number][] = [[q - g, Y + 0.12], [q, Y + 1.35], [q + g, Y + 0.12]]; oacPlate(F, L, -set - (dn - set) * 0.42, -set + 0.3, 0.14, tin, white, null); oacUnder(F, L, Y - 0.05, -set + 0.05, rail); }
  else if (k === 3) { const e = da > 3 ? Math.min(da - 0.2, Math.max(2.8, da * 0.62)) : da > 0.2 ? da : w; box(0.02, e, 0, Y + 0.12); if (e < w) { box(e - 0.03, w, D || 0.35, Y, dn - 0.004); if (!D) box(da, db, 0, Y - 0.1, 1); } if (e < w) porch(e, w); const m = K.masses[0]; glaze(m, n > 1 ? 1 : 0, 0.35, e - 0.3); erhGable(K, 0.02, e, 0, dn, Y + 0.12, e * 0.32, 0.4, tin, white, c, false); if (e < w) erhHip(K, e, w, D, dn, Y, 1.3, 0.3, tin, white); }
  else if (k === 4) { const m = box(0, w, set, Y); porch(da > 2 ? da * 0.5 : 0, w); if (da > 2 && D) { const u = box(0.004, da * 0.5, 0.05, y1 - 0.2 + (n - 1) * K.fh, D + 0.1); for (let f = 0; f < n; f++) glaze(u, f, 0.12, da * 0.5 - 0.1); } else glaze(m, n - 1, 0.3, n > 1 ? w - 0.3 : da - 0.2); erhHip(K, 0, w, set && da <= 2 ? set : 0, dn, Y, 1.25, 0.45, tin, white); }
  else if (k === 5) { box(0, w, set, Y); porch(0, w); if (n > 1) glaze(K.masses[0], 1, 0.3, w * 0.42); erhHip(K, 0, w, set, dn, Y, 1.1, 0.5, tin, white); const q = Math.min(3.2, w * 0.36), a = w / 2 - q / 2, m0 = (set + dn) / 2 - 1.3, y = Y + 0.65; const u = box(a, a + q, m0, y + 1.25, m0 + 2.6, { y0: y, c: rail }); const [t0, t1] = erhT(K, a, a + q); erhScreen(K, erhAt(K, m0), t0 + 0.15, t1 - 0.15, 0.02, y + 0.05, y + 1.15, white, rail); u.blank = true; erhHip(K, a, a + q, m0, m0 + 2.6, y + 1.25, 0.8, 0.3, tin, white); }
  else if (k === 6) { const r = Math.min(1.6, w * 0.16, da * 0.42), at = set; if (D || r <= 0.75) box(0, w, set, Y); else { box(0, 2 * r + 0.2, r * 1.5, Y - 0.02); box(2 * r + 0.2, w, 0, Y, dn - 0.004); } if (r > 0.75) { /* The turret stands half out of the main wall, and its wall shows all round over the main roof where that is highest beside it. */ const x = erhX(K, r + 0.02), nn = Math.max(r + 0.06, at), top = Y + 0.17 + 2.8 * (nn + r - set + 0.12) / Math.min(w, dn - set) + 0.55; erhDrum(K, r + 0.02, nn, r, SB_G, top, rail); const P = (i: number): SbP3 => { const q = Math.PI * 2 * (i + 0.5) / 8; return [x + Math.sin(q) * (r + 0.08), -nn + Math.cos(q) * (r + 0.05), top - 0.05]; }; for (let i = 0; i < 8; i++) { const q = Math.PI * 2 * (i + 1) / 8; sbTri(F, P(i), P(i + 1), [x, -nn, top + 1.7], [Math.sin(q), Math.cos(q), 0.6], shade(tin, i % 2 ? 1 : 0.92)); } for (let f = 0; f < n; f++) for (const i of [-1, 0, 1]) { const q = Math.PI / 4 * i, e = r * Math.cos(Math.PI / 8) + 0.02, g = r * 0.3, y = f ? y1 + (f - 1) * K.fh + 0.8 : SB_G + 0.9, cx = x + Math.sin(q) * e, co = -nn + Math.cos(q) * e, dx = Math.cos(q) * g, dy = -Math.sin(q) * g; sbWall(F, cx - dx, co - dy, cx + dx, co + dy, Math.sin(q), Math.cos(q), y, y + 1.4, 0xffffff, SB_SASH[0], K.cell++ + SB_SASH[1] / 128, (SB_SASH[3] - SB_SASH[1]) / 128, 1 - SB_SASH[4] / 128, (SB_SASH[4] - SB_SASH[2]) / 128); } } porch(r > 0.75 ? 2 * r + 0.15 : 0, w); const x = erhX(K, r + 0.02), nn = Math.max(r + 0.06, at), rise = nn - set + 0.12, half = Math.sqrt(Math.max(0, (r * 0.93) ** 2 - rise * rise)); erhHip(K, 0, w, set, dn, Y, 1.4, r > 0.75 ? 0.12 : 0.4, tin, white, r > 0.75 ? { end: K.left ? 0 : 1, t: x + (K.left ? 1 : -1) * half, n: nn } : undefined); }
  else { const m = box(0, w, set, Y); if (D && n > 1) { erhPorch(K, 0, w, D, 0, y1 - 0.1, { white, rail: true, bays: sbRound(w / 2, 2, 6) }); const G = F, u = Y - 0.1; const nn = sbRound(w / 2, 2, 6); sbQ(G, 0.02, w - 0.02, -0.02, u - 0.3, u, white); for (let i = 0; i <= nn; i++) { const t = 0.13 + (w - 0.26) * i / nn; sbQ(G, t - 0.08, t + 0.08, -0.04, y1 - 0.1, u - 0.3, white); erhFine(K, () => { for (const [p, q, h] of [[t - 0.08, t - 0.08, -1], [t + 0.08, t + 0.08, 1], [t - 0.08, t + 0.08, 0]] as const) sbWall(G, p, -0.18, q, h ? -0.04 : -0.18, h, h ? 0 : -1, y1 - 0.1, u - 0.3, shade(white, 0.85)); }); }
    erhFine(K, () => { sbQ(G, 0.1, w - 0.1, -0.1, y1 - 0.05, y1 + 0.75, rail); sbWall(G, 0.1, -0.12, w - 0.1, -0.12, 0, -1, y1 - 0.05, y1 + 0.75, shade(rail, 0.85)); sbWall(G, 0.02, -0.04, w - 0.02, -0.04, 0, -1, u - 0.3, u, shade(white, 0.8)); }); K.no.push({ t0: 0, t1: w, n0: -0.1, n1: D, y0: u - 0.4, y1: u + 0.2 }); erhHip(K, 0, w, 0, dn, Y, 1.5, 0.4, tin, white); } else { porch(0, w); glaze(m, n - 1, n > 1 ? w * 0.3 : 0.25, n > 1 ? w - 0.3 : da - 0.2); erhGable(K, 0, w, set, dn, Y, 1.5, 0.45, tin, white, c, true); } }
  erhLight(K, { w: 0.9, h: 1.5, sill: 0.8, pitch: 2.4, crop: SB_SASH, fr: white, shutter: M(9) < 0.4 ? b.accent : undefined }); if (M(11) < 0.6) erhChimney(K, w * 0.8, dn * 0.55, 1.7, lerpColor(0xa85a3c, b.wall, 0.25), 0.6, Y + 0.5);
  erhDoor(K, white); erhYard(K, 3, 4);
};

// A stair of earth up a wall at `set`, from the ground at p0 to a landing at p1, inside a stepped parapet.
function erhStair(K: ErhKit, p0: number, p1: number, set: number, wide: number, y1: number, c: number) {
  const F = erhAt(K, set), n = 5, e = (p1 - p0) / n, o = Math.min(wide, set + K.b.n0 - 0.1); if (o < 0.5) return;
  for (let i = 0; i < n; i++) { const [t0, t1] = erhT(K, p0 + e * i, p0 + e * (i + 1)), y = SB_G + (y1 - SB_G) * (i + 1) / n, up = K.left ? -1 : 1, x = up < 0 ? t0 : t1; sbQ(F, t0, t1, o, SB_G, y, c); sbFlat(F, t0, t1, 0, o, y, shade(c, 1.08)); sbWall(F, x, 0, x, o, up, 0, y - (y1 - SB_G) / n, y, shade(c, 0.94)); }
  const [a, z] = erhT(K, p0, p1), end = K.left ? z : a; sbWall(F, end, 0, end, o, K.left ? 1 : -1, 0, SB_G, y1, shade(c, 0.94)); K.no.push({ t0: a, t1: z, n0: set - o, n1: set, y0: SB_G, y1 });
}
// The houses of the Earth Law, the commonest of the town: the pueblo's steps and the mission's curves in one architect's hand. The model picks one of eleven.
const erhRevival: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.75, soft: 0.26 }), { M, Mi, w, d, da, db, y1, D } = K, k = Mi(3, 11), hi = (j: number) => erhHi(K, j), two = b.floors > 1, T = two ? K.fh : 0, c = b.wall, c2 = shade(c, 1.05), c3 = lerpColor(c, 0xf4e0c0, 0.3);
  let L: ErhLook = { w: 0.95, h: 1.15, sill: 1, pitch: 2.8, loose: 0.2, lintel: M(6) < 0.6 ? K.wood : undefined }, beams = true, yard = [2, 0, 3, 3][Mi(60, 4)];
  const gal = (p: ErhSpan | null, bays?: number) => { if (p) erhPorch(K, p.p0, p.p1, p.set, 0, K.py, { bays: bays ?? (p.p1 - p.p0 > 3.6 ? undefined : 1) }); };
  if (k === 0) { gal(erhFront(K, { outer: [0, 0.45], inner: [0.6, -0.1], small: [0.9, 0.2], tone: [c, c2, c] }).porch); erhUp(K, 0, w * 0.6, 2.2, hi(1), { c: c2 }); if (two) erhUp(K, 0, w * 0.33, 4.4, hi(2), { c }); }
  else if (k === 1) {   // a round fireplace tower beside the door
    gal(erhFront(K, { outer: [1.05, 0], cut: 1, small: [0.4, 0.4], tone: [c, c, c3] }).porch); const r = Math.min(0.85, da * 0.24), p = da > 4 ? da * 0.62 : da - r - 0.5; if (p - r > 0.3) { erhDrum(K, p, r + 0.12, r, SB_G, y1 + 1.35 + T, c2, 8, 0.74); erhFine(K, () => { const t = erhX(K, p); sbFlat(K.F, t - 0.24, t + 0.24, -r - 0.36, -r + 0.12, y1 + 1.364 + T, 0x3a2c24); }); } if (two) erhUp(K, 0, w * 0.7, 2.8, hi(1), { c: c3 });
  } else if (k === 2) { gal(erhFront(K, { outer: [0, 0.55 + (two ? T : 0)], small: [0.1, 0.75], porch: true, cut: 0.5, tone: [c, c2, c] }).porch); if (two) erhUp(K, da * 0.4, w, 3.4, hi(1) - 0.4, { c: c2 }); }
  else if (k === 3) {   // a walled court with an arched gate
    const q = erhFront(K, { outer: [0, 0.3], small: [0, 0.6], porch: true, cut: 0.55, tone: [c, c2, c] }), F = K.F, l = erhLane(K, 0.16), ys = K.ky - 0.3, top = y1 - 0.25;
    if (D && q.porch) { const [a, z] = erhT(K, q.porch.p0, q.porch.p1), g: [number, number] = [Math.max(a + 0.12, l[0]), Math.min(z - 0.12, l[1])]; if (a > 0.05 || z < w - 0.05) erhGate(K, F, a + 0.015, z - 0.015, g[0], g[1], ys - 0.25, 0.45, top - 0.2, -0.06, 0.45, c2); else erhGate(K, F, 0.015, w - 0.015, g[0], g[1], ys - 0.25, 0.45, top - 0.2, -0.06, 0.45, c2); K.no.push({ t0: a, t1: z, n0: 0.05, n1: 0.5, y0: 0, y1: top - 0.2 }); erhLit(K, F, K.door, -0.8, ys + 0.1); }
    else { gal(q.porch); if (b.n0 > 1.7) { const o = b.n0 - 0.08, a = Math.max(0.03, l[0] - 0.75), z = Math.min(w - 0.03, l[1] + 0.75); erhGate(K, F, a, z, Math.max(a + 0.05, l[0]), Math.min(z - 0.05, l[1]), K.ky - 0.35, 0.55, K.ky + 0.75, o, 0.5, c2); for (const [u, v] of [[0.03, a], [z, w - 0.03]]) erhWall(K, F, u + 0.0, v, o - 0.42, o - 0.06, SB_G + 1.55, c); yard = -1; } }
    if (two) erhUp(K, 0, w * 0.55, 2.4, hi(1), { c: c2 });
  } else if (k === 4) {   // a roof terrace under poles, with a stair of earth up to it
    const e = Math.min(da, Math.max(3, da * 0.75)); gal(erhFront(K, { outer: [1.15, 0], cut: 1, small: [0.35, 0.2], tone: [c, c, c2] }).porch); if (da > 3.2) erhStair(K, da - e + 0.35, da - 0.25, 1.15, 1, y1 - 0.12, c2); erhUp(K, w * 0.45, w, 2.6, y1 + (two ? T : 1.5), { c: c2 }); const F = K.F, y = y1 + 1.75, [t0, t1] = erhT(K, 0.55, w * 0.45); if (t1 - t0 > 1.8) { const o = -1.65, g = -Math.min(5.2, d - 2.2); for (const t of [t0 + 0.1, t1 - 0.25]) for (const e of [o, g]) { sbQ(F, t - 0.08, t + 0.08, e, y1 - 0.45, y, K.wood); erhFine(K, () => { for (const q of [-1, 1]) sbWall(F, t + q * 0.08, e - 0.16, t + q * 0.08, e, q, 0, y1 - 0.45, y, shade(K.wood, 0.8)); sbWall(F, t - 0.08, e - 0.16, t + 0.08, e - 0.16, 0, -1, y1 - 0.45, y, shade(K.wood, 0.75)); }); } for (const e of [o, g]) { sbQ(F, t0 - 0.15, t1 + 0.1, e + 0.02, y, y + 0.2, K.wood); sbWall(F, t0 - 0.15, e, t1 + 0.1, e, 0, -1, y, y + 0.2, shade(K.wood, 0.75)); } const n = sbRound((t1 - t0) / 0.6, 3, 8); for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; sbFlat(F, t - 0.07, t + 0.07, g - 0.15, o + 0.25, y + 0.34, shade(K.wood, 1.2)); sbQ(F, t - 0.07, t + 0.07, o + 0.25, y + 0.2, y + 0.34, K.wood); erhFine(K, () => { sbFlat(F, t - 0.07, t + 0.07, g - 0.15, o + 0.25, y + 0.2, shade(K.wood, 0.7), -1); for (const q of [-1, 1]) sbWall(F, t + q * 0.07, g - 0.15, t + q * 0.07, o + 0.25, q, 0, y + 0.2, y + 0.34, shade(K.wood, 0.8)); }); } }
  } else if (k === 5) {   // a porch cut out of the corner, with one thick post
    const e = Math.max(2.4, da * 0.55); if (da > 4) { const f = Math.min(2.3, d * 0.25), S = erhRow(K, [{ p0: 0, p1: e, set: f, y1: y1 + 0.1, c }, { p0: e, p1: da, set: 0.05, y1: y1 + 0.35, c: c2 }, { p0: da, p1: db, set: D, y1: y1 - 0.05, c, door: true }, { p0: db, p1: w, set: 0.35, y1: y1 + 0.15, c }]); void S; const h = K.py + 0.05; erhBrow(K, 0, e + 0.1, f, 0.12, h, 0.62, c); const t = erhX(K, 0.42), F = K.F, r = 0.34; for (let i = 0; i < 6; i++) { const q = Math.PI / 3 * i, v = q + Math.PI / 3; sbSlope(F, [t + Math.sin(q) * r, -0.5 + Math.cos(q) * r, SB_G], [t + Math.sin(v) * r, -0.5 + Math.cos(v) * r, SB_G], [t + Math.sin(v) * r * 0.86, -0.5 + Math.cos(v) * r * 0.86, h - 0.62], [t + Math.sin(q) * r * 0.86, -0.5 + Math.cos(q) * r * 0.86, h - 0.62], [Math.sin(q + 0.5), Math.cos(q + 0.5), 0], shade(c, i % 2 ? 1.03 : 0.97)); } if (D) erhPorch(K, da, db, D, 0, K.py, { bays: 1 }); } else gal(erhFront(K, { outer: [0.6, 0.4], small: "porch", porch: true, cut: 0.6 }).porch); if (two) erhUp(K, w * 0.25, w * 0.9, 2.9, hi(1), { c: c2 }); else erhUp(K, w * 0.45, w * 0.8, 3.4, hi(1), { c: c2 });
  } else if (k === 6) {   // the end of the house is one big curve
    const r = Math.min(2.6, da * 0.42, d * 0.24); if (r > 1) { gal(erhFront(K, { outer: [r * 0.95, 0.05], cut: Math.min(0.9, (r + 0.3) / da), inner: [0.02, 0.15], small: [0.6, -0.1], tone: [c2, c2, c] }).porch); erhDrum(K, r + 0.02, r + 0.04, r, SB_G, y1 + 0.4 + T * 0.9, c2, 12); const F = K.F, x = erhX(K, r + 0.02); for (const i of [-1, 0]) { const q = Math.PI / 6 * i * (K.left ? 1 : -1), e = r * Math.cos(Math.PI / 12) + 0.03, g = 0.36, cx = x + Math.sin(q) * e, co = -r - 0.04 + Math.cos(q) * e; for (let f = 0; f < b.floors; f++) sbWall(F, cx - Math.cos(q) * g, co + Math.sin(q) * g, cx + Math.cos(q) * g, co - Math.sin(q) * g, Math.sin(q), Math.cos(q), SB_G + 1 + f * 2.9, SB_G + 2.3 + f * 2.9, 0xffffff, ERH_CASE[0], K.cell++ + ERH_CASE[1] / 128, (ERH_CASE[3] - ERH_CASE[1]) / 128, 1 - ERH_CASE[4] / 128, (ERH_CASE[4] - ERH_CASE[2]) / 128); } } else gal(erhFront(K, { outer: [0.5, 0.3], small: [0, 0.5] }).porch); if (two) erhUp(K, w * 0.3, w, 2.6, hi(1), { c });
  } else if (k === 7) {   // a mission gable over the door, with a bell on some
    const e = da > 2.4 ? da - 1 : da, z = w - db > 1.8 ? db + 0.8 : db, dh = 0.25; if (D) { const q = erhFront(K, { outer: [0.4, 0], cut: 1, small: [0.4, 0], door: dh }); gal(q.porch); } else erhRow(K, [{ p0: 0, p1: e, set: 0.5, y1, c }, { p0: e, p1: z, set: 0, y1: y1 + dh, c: c2, door: true }, { p0: z, p1: w, set: 0.5, y1: y1 + 0.02, c }]); const m = K.masses.find((v) => v.t0 < K.door && v.t1 > K.door)!, F = erhAt(K, m.n0), [t0, t1] = [m.t0 + 0.05, m.t1 - 0.05], bell = M(7) < 0.55; ercGable(F, bell ? ercSteps(t0, t1, y1 + dh + 0.1, 0.55, 2, 0.5) : ercCurve(t0, t1, y1 + dh + 0.12, Math.min(1.7, (t1 - t0) * 0.42)), y1 + dh - 0.5, 0.016, c2, 0.36); if (bell) { const q = (t0 + t1) / 2; ercBells(F, q - 0.62, q + 0.62, y1 + dh + 0.65, 1.5, 1, -0.02, c2, undefined, 0.3); } else erhFine(K, () => { const q = (t0 + t1) / 2, y = y1 + dh + 0.35; for (let i = 0; i < 6; i++) { const v = Math.PI / 3 * i; sbTri(F, [q, 0.03, y], [q + Math.sin(v) * 0.26, 0.03, y + Math.cos(v) * 0.26], [q + Math.sin(v + Math.PI / 3) * 0.26, 0.03, y + Math.cos(v + Math.PI / 3) * 0.26], [0, 1, 0], shade(b.accent, 0.9)); } }); if (two) erhUp(K, 0, w, 3, hi(1), { c }); L = { ...L, arch: true, lintel: undefined, w: 0.85, h: 1.05 };
  } else if (k === 8) {   // the long low one, with buttresses
    gal(erhFront(K, { outer: [0.55, -0.12], cut: 1, small: [0.55, -0.12], door: 0.2 }).porch); for (const p of [0.45, da * 0.5, da - 0.45, w - 0.45]) if (p < da || p > db + 0.3) erhButtress(K, p, 0.7, 0.55, 0.85, y1 - 0.7, c2); if (two) erhUp(K, w * 0.05, w * 0.5, 2.6, hi(1), { c: c3 }); erhChimney(K, w * 0.72, 4, 1.4, c2, 1); L = { ...L, pitch: 2.4 };
  } else if (k === 9) {   // a balcony of timber on beam ends, or a stepped gable over a long porch
    if (two) { gal(erhFront(K, { outer: [0.02, T], cut: 1, small: [0.6, 0.1] }).porch); const m = K.masses[0], y = y1 - 0.35, F = erhAt(K, 0.02), o = Math.min(0.84, F.high - 0.02), [t0, t1] = [m.t0 + (m.t1 - m.t0) * 0.14, m.t1 - (m.t1 - m.t0) * 0.14]; if (t1 - t0 > 1.4 && y > SB_LOW + 0.2) { sbQ(F, t0, t1, o, y - 0.16, y, K.wood); sbFlat(F, t0, t1, 0, o, y, shade(K.wood, 1.2)); sbFlat(F, t0, t1, 0, o, y - 0.16, shade(K.wood, 0.7), -1); sbQ(F, t0, t1, o - 0.02, y + 0.12, y + 0.86, shade(K.wood, 1.15)); sbQ(F, t0 - 0.1, t1 + 0.1, o, y + 2.15, y + 2.4, K.wood); sbFlat(F, t0 - 0.1, t1 + 0.1, 0, o, y + 2.4, shade(c, 0.95)); sbFlat(F, t0 - 0.1, t1 + 0.1, 0, o, y + 2.15, shade(K.wood, 0.65), -1); const n = sbRound((t1 - t0) / 1.8, 1, 4); for (let i = 0; i <= n; i++) { const t = t0 + 0.08 + (t1 - t0 - 0.16) * i / n; sbQ(F, t - 0.07, t + 0.07, o + 0.013, y, y + 2.15, K.wood); } erhFine(K, () => { for (const [t, h] of [[t0, -1], [t1, 1]] as const) { sbWall(F, t, 0, t, o, h, 0, y - 0.16, y + 0.86, shade(K.wood, 0.9)); sbWall(F, t + h * 0.1, 0, t + h * 0.1, o, h, 0, y + 2.15, y + 2.4, shade(K.wood, 0.9)); } }); const ys = y + 0.02; for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; sbQ(F, t - 0.42, t + 0.42, 0.02, ys, ys + 2, b.accent); erhFine(K, () => sbPic(F, t - 0.32, t + 0.32, 0.034, ys + 0.3, ys + 1.85, ERH_CASE, 0xffffff, K.cell++, 1)); } K.no.push({ t0: t0 - 0.1, t1: t1 + 0.1, n0: -1, n1: 0.02, y0: y - 0.3, y1: y + 2.5 }); } erhUp(K, m.t0, w, 3, hi(1) - 0.5, { c: c2 }); }
    else { const q = erhFront(K, { outer: [0.05, 0.1], porch: true, cut: 0.35, small: "porch" }); gal(q.porch); const m = K.masses[0], F = erhAt(K, m.n0); if (m.t1 - m.t0 > 1.5) ercGable(F, ercSteps(m.t0 + 0.05, m.t1 - 0.05, m.y1 + 0.06, 0.8, 2, 0.4), m.y1 - 0.4, 0.016, m.c, 0.36); erhUp(K, w * 0.4, w * 0.75, 3, hi(1), { c: c2 }); }
  } else {   // an arcade of earth in front of the rooms
    const q = erhFront(K, { outer: [0.05, 0.5], porch: true, cut: 0.4, small: "porch", tone: [c2, c, c] }).porch; if (q && !D) gal(q); else if (q) { const [a, z] = erhT(K, q.p0, q.p1), l = erhLane(K, 0.13), F = K.F, ys = K.ky - 0.45, top = y1 - 0.12, runs: [number, number, number, number][] = []; const lo = Math.max(a + 0.2, l[0]), hi2 = Math.min(z - 0.2, l[1]); const cutAt = (u: number, v: number) => { const n = Math.floor((v - u) / 2.3); for (let i = 0; i < n; i++) { const e = (v - u) / n; runs.push([u + e * i, u + e * (i + 1), u + e * i + 0.32, u + e * (i + 1) - 0.32]); } return n; }; const e0 = lo - 0.3, e1 = hi2 + 0.3, n0 = e0 - a > 2.3, n1 = z - e1 > 2.3; if (n0) cutAt(a + 0.015, e0); runs.push([n0 ? e0 : a + 0.015, n1 ? e1 : z - 0.015, lo, hi2]); if (n1) cutAt(e1, z - 0.015); for (const [u, v, g, h] of runs) { sbQ(F, u, g, -0.08, SB_G, top, c2); sbQ(F, h, v, -0.08, SB_G, top, c2); sbArch(F, g, h, ys - 0.1, 0.5, top, -0.08, c2); erhFine(K, () => { sbWall(F, g, -0.45, g, -0.08, 1, 0, SB_G, ys + 0.1, shade(c2, 0.84)); sbWall(F, h, -0.45, h, -0.08, -1, 0, SB_G, ys + 0.1, shade(c2, 0.84)); }); } sbFlat(F, a + 0.015, z - 0.015, -D, -0.08, top, shade(c2, 1.06)); erhFine(K, () => sbFlat(F, a + 0.015, z - 0.015, -D, -0.45, top - 0.25, shade(c, 0.72), -1)); for (const [t, h] of [[a + 0.015, -1], [z - 0.015, 1]] as const) { sbWall(F, t, -D, t, -0.08, h, 0, SB_G, top, shade(c2, 0.95)); sbWall(F, t - h * 0.02, -D, t - h * 0.02, -0.1, -h, 0, SB_G, top - 0.25, shade(c, 0.86)); } erhLit(K, F, K.door, -D / 2, top - 0.26); K.no.push({ t0: a, t1: z, n0: -0.1, n1: D, y0: ys + 0.15, y1: top + 0.05 }); } if (two) erhUp(K, w * 0.2, w, 2.8, hi(1), { c: c2 });
  }
  if (M(12) < 0.45 && k !== 1 && k !== 8) erhChimney(K, w * (0.25 + 0.5 * M(13)), Math.min(6, d - 2.5), 1.45, c2, 0.8);
  if (k === 7 || k === 10) beams = M(14) < 0.3; erhLight(K, L); if (beams) erhBeams(K); erhDoor(K); if (yard >= 0) erhYard(K, yard, 3);
};

// Joined flats: a row of rooms of different heights, or rooms round courts open to the street, each with a painted door of its own. The model picks how they stand.
const erhCourt: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.75, soft: 0.24 }), { M, Mi, w, d, da, db, y1, D, F } = K, k = Mi(3, 8), two = b.floors > 1, T = two ? K.fh : 0, tones = [b.wall, shade(b.wall, 1.05), lerpColor(b.wall, 0xf6e2c0, 0.4), shade(b.wall, 0.94)], paint = [b.accent, b.trim, 0x2a7f98, 0xc8502c, 0xe0a030].map((q) => (q === 0xffffff ? 0x1f8f8c : q)), deep = Math.min(5.2, d - 6.5);
  // Each pattern is a round of [how far back, how much taller]. A set of 9 is a court.
  const P: [number, number][] = ([[[0, 0], [0.5, 0.6], [0.15, -0.2], [0.8, 0.3]], [[0, 0.35], [9, 0], [0.1, 0.1]], [[0.7, 0.1], [0, 0.45 + T], [0.7, -0.1]], [[0, T], [0.9, 0], [0.3, T * 0.98 - 0.3]], [[0, 0.2], [9, T ? T * 0.6 : 0.4], [0, 0.5 + T], [9, 0]], [[1.8, 0], [1.8, 0.02], [0, 0.6 + T]], [[0, 0.55], [0.55, 0.25], [1.1, -0.05]], [[0.3, 0.5 + T], [9, 0.1], [0.3, 0]]] as [number, number][][])[k];
  const segs: ErhPart[] = []; let i = Mi(5, 3); const lay = (p0: number, p1: number, turn: boolean) => { const l = p1 - p0; if (l < 0.05) return; const n = l < 3.4 ? 1 : sbRound(l / (w > 30 ? 6.2 : 5), 1, 5), e = l / n; for (let j = 0; j < n; j++) { const v = P[(i + (turn ? n - 1 - j : j)) % P.length], court = v[0] === 9 && l > 7 && j > 0 && j < n - (turn ? 0 : 1) || (v[0] === 9 && n > 1 && (turn ? j > 0 : j < n - 1) && j > 0); segs.push({ p0: p0 + e * j, p1: p0 + e * (j + 1), set: v[0] === 9 ? (court ? deep : 0.6) : v[0], y1: y1 + v[1], c: tones[(j + i) % 4] }); } i += n; };
  lay(0, da, true); segs.push({ p0: da, p1: db, set: D, y1: y1 + 0.1, c: tones[1], door: true }); lay(db, w, false); const S = erhRow(K, segs);
  if (D) erhPorch(K, da, db, D, 0, K.py, { bays: 1 });
  if (two && (k === 0 || k === 6 || k === 1)) { erhUp(K, w * 0.06, w * 0.38, 2.6, y1 + T, { c: tones[2] }); erhUp(K, w * 0.55, w * 0.9, 3, y1 + T - 0.4, { c: tones[0] }); }
  if (two && k === 5) erhUp(K, w * 0.1, w * 0.7, 3.4, y1 + T, { c: tones[2] });
  // The other flats' doors, some under small porches, and low walls that close the courts.
  let porches = 0; S.forEach((m, j) => { if (m.t0 < K.door && m.t1 > K.door) return; const l = erhFree(K, m, 0, SB_G, SB_G + 2.6, 0.35).filter(([a, z]) => z - a > 1.5).sort((u, v) => v[1] - v[0] - u[1] + u[0])[0]; if (!l) return;
    const t = l[0] + (l[1] - l[0]) * (j % 2 ? 0.28 : 0.72), x = Math.max(l[0] + 0.6, Math.min(l[1] - 0.6, t)), G = erhAt(K, m.n0), col = paint[(j + Mi(9, 5)) % 5]; sbQ(G, x - 0.47, x + 0.47, 0.03, SB_G, SB_G + 2.15, col); erhFine(K, () => { sbQ(G, x - 0.6, x + 0.6, 0.015, SB_G, SB_G + 2.28, shade(m.c, 0.62)); sbQ(G, x - 0.24, x + 0.24, 0.045, SB_G + 1.35, SB_G + 1.8, 0x3a4a50); sbQ(G, x + 0.72, x + 0.9, 0.03, SB_G + 1.8, SB_G + 2.15, ERH_CREAM, ERH_LAMP); }); K.no.push({ t0: x - 0.7, t1: x + 0.95, n0: m.n0 - 0.2, n1: m.n0 + 0.02, y0: 0, y1: SB_G + 2.4 });
    if (m.n0 > 0.6 && porches < 3 && m.n0 < 2.5) { porches++; const p0 = Math.max(l[0] - 0.1, x - 1.3), p1 = Math.min(l[1] + 0.1, x + 1.3); erhBrow(K, erhT(K, p0, p1)[0], erhT(K, p0, p1)[1], m.n0, Math.max(0.05, m.n0 - 1.1), SB_G + 2.95, 0.24, K.wood); for (const u of [p0 + 0.14, p1 - 0.14]) { const o = -Math.max(0.05, m.n0 - 1.1) - 0.04; sbQ(F, u - 0.08, u + 0.08, o, SB_G, SB_G + 2.71, K.wood); erhFine(K, () => { for (const q of [-1, 1]) sbWall(F, u + q * 0.08, o - 0.16, u + q * 0.08, o, q, 0, SB_G, SB_G + 2.71, shade(K.wood, 0.8)); }); } }
    if (m.n0 > 3) { const a = m.t0 + 0.5, z = m.t1 - 0.5; if (k === 4) { const g = (a + z) / 2; erhGate(K, F, a - 0.08, z + 0.08, g - 0.75, g + 0.75, SB_G + 2, 0.6, SB_G + 3.1, -0.3, 0.4, m.c); } else for (const [u, v] of [[a - 0.08, (a + z) / 2 - 0.9], [(a + z) / 2 + 0.9, z + 0.08]]) erhWall(K, F, u, v, -0.6, -0.26, SB_G + 1, m.c); erhFine(K, () => { for (const u of [a + 0.6, z - 0.6]) if (Math.abs(u - K.door) > 2) oacPlant(b, s, b.a0 + u, b.n0 + 1.7, SB_G, 1.1, u < K.door ? 0 : 3, b.model + j); }); } });
  erhLight(K, { w: 0.95, h: 1.15, sill: 1, pitch: 3, loose: 0.2, lintel: M(6) < 0.5 ? K.wood : undefined }); if (M(14) < 0.75) erhBeams(K, K.wood, undefined, 1.4); erhDoor(K); erhYard(K, 3, sbRound(w / 5, 3, 6));
};

// Low modern houses under the law: a long wall, wide windows at its corners, a deep porch under a thick brow, and a carport. The model picks their order.
const erhRanch: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { soft: 0.14, low: true }), { M, Mi, w, d, da, db, D, py, y1 } = K, k = Mi(3, 8), c = b.wall, c2 = lerpColor(c, 0xf4e4c8, 0.45), stone = lerpColor(c, 0xa8785a, 0.55), wood = lerpColor(b.trim, 0x8a5a38, 0.7), set = D || 1.8, F = K.F, brow = 0.42;
  const big = (p0: number, p1: number, n: number, y0 = SB_G + 0.85, yb = SB_G + 2.45) => { const [a, z] = erhT(K, p0, p1); if (z - a < 0.8) return; const G = erhAt(K, n); sbPic(G, a, z, 0.03, y0, yb, ERH_PANE, 0xffffff, K.cell++); erhFine(K, () => { sbQ(G, a - 0.1, z + 0.1, 0.015, y0 - 0.1, yb + 0.1, b.trim); sbQ(G, Math.max(0.02, a - 0.2), Math.min(w - 0.02, z + 0.2), 0.06, yb + 0.1, yb + 0.3, wood); }); K.no.push({ t0: a - 0.2, t1: z + 0.2, n0: n - 0.1, n1: n + 0.02, y0: SB_G, y1: yb + 0.4 }); };
  const piers = (ps: number[], n: number, y: number, r = 0.26, col = c) => { for (const p of ps) { const t = erhX(K, p), [a, z] = erhLane(K, r + 0.14); if ((t > a && t < z) || t - r < 0.01 || t + r > w - 0.01) continue; sbQ(F, t - r, t + r, -n, SB_G, y, col); erhFine(K, () => { for (const q of [-1, 1]) sbWall(F, t + q * r, -n - 2 * r, t + q * r, -n, q, 0, SB_G, y, shade(col, 0.88)); sbWall(F, t - r, -n - 2 * r, t + r, -n - 2 * r, 0, -1, SB_G, y, shade(col, 0.82)); }); } };
  if (k === 0) { const e = da * 0.55; erhRow(K, [{ p0: 0, p1: e, set: 0.1, y1: y1 + 0.2, c }, { p0: e, p1: db, set, y1, c: c2, door: true }, { p0: db, p1: w, set: 0.6, y1: y1 - 0.15, c }].map((q) => (D || !q.door ? q : { ...q, p0: da, set: 0 })).concat(D ? [] : [{ p0: e, p1: da, set: 1.8, y1: y1 + 0.02, c: c2 }])
      .sort((u, v) => u.p0 - v.p0)); big(0.12, Math.min(2.6, e - 0.4), 0.1); erhBrow(K, e, D ? db : da, set, 0.04, py, brow, wood); if (D || da - e > 2.5) piers([e + (db - e) * 0.42], 0.14, py - brow, 0.1, wood); big(e + 0.5, da - 0.35, set); }
  else if (k === 1) {   // a carport at the end
    const e = da > 5.6 ? Math.min(3.4, da * 0.5) : 0; erhRow(K, [{ p0: 0, p1: e, set: Math.min(5, d - 3), y1: y1 - 0.2, c: c2 }, { p0: e, p1: da, set: 0.3, y1: y1 + 0.12, c }, { p0: da, p1: db, set: D, y1: y1 + 0.0, c, door: true }, { p0: db, p1: w, set: 0.5, y1: y1 + 0.25, c }]); if (e) { erhBrow(K, 0, e + 0.15, Math.min(5, d - 3), 0.1, py + 0.05, 0.46, c); piers([0.42], 0.2, py - 0.41, 0.34, stone); const [a, z] = erhT(K, 0.1, e - 0.1), G = erhAt(K, Math.min(5, d - 3)); erhFine(K, () => { sbFlat(F, a, z, -Math.min(5, d - 3) + 0.02, b.n0 - 0.05, SB_G + 0.02, 0xd8c4a4); sbQ(G, a + 0.6, a + 1.6, 0.03, SB_G, SB_G + 2.1, b.accent); }); K.no.push({ t0: a, t1: z, n0: -9, n1: 5.1, y0: 0, y1: SB_G + 2.7 }); } big(e + (da - e) * 0.2, da - (da - e) * 0.2, 0.3); if (D) erhBrow(K, da, db, D, 0.02, py, brow, wood);
  } else if (k === 2) { const e = da * 0.5; const q = erhFront(K, { outer: [0, 0.35], porch: true, cut: 0.5, small: "porch", door: -0.05, tone: [c, c2, c2] }).porch; big(e * 0.16, e * 0.84, 0, SB_G + 0.5, SB_G + 2.6); if (q) { erhBrow(K, q.p0, q.p1, q.set, 0.06, py, 0.34, wood); piers([q.p0 + (q.p1 - q.p0) * 0.36, q.p0 + (q.p1 - q.p0) * 0.7, q.p1 - 0.3], 0.16, py - 0.34, 0.1, wood); } }
  else if (k === 3) { const q = erhFront(K, { outer: [0.5, -0.2], inner: [0.1, 0.1], cut: 0.45, small: [0.7, 0], door: 0.2, tone: [c2, c, c2] }).porch; if (q) erhBrow(K, q.p0, q.p1, q.set, 0.03, py, brow, wood); const u = erhUp(K, w * 0.28, w * 0.72, 2.6, y1 + 1.15, { c: c2, r: 0.1 }); if (u) { const G = erhAt(K, u.n0); for (let i = 0, n = 4; i < n; i++) { const e = (u.t1 - u.t0 - 0.6) / n, t = u.t0 + 0.3 + e * i; sbQ(G, t + 0.1, t + e - 0.1, 0.02, y1 + 0.18, y1 + 0.68, ERH_NIGHT, ERH_LAMP); } } big(da * 0.5, da - 0.5, 0.1); }
  else if (k === 4) {   // a tall chimney wall of stone through the front
    const p = Math.max(1.1, da * 0.42), h = y1 + 1.35; const q = erhFront(K, { outer: [0.55, 0], cut: 1, small: [0.55, 0.05], door: -0.1, tone: [c, c, c2] }).porch; if (da > 2.6) { erhSolid(K, p - 0.75, p + 0.75, 0.1, 2.6, h, { c: stone, L: null }).blank = true; const [t0, t1] = erhT(K, p - 0.75, p + 0.75); sbQ(erhAt(K, 0.1), t0, t1, 0.014, SB_G, h, stone, FACADE.VICT_PLAIN + 64, 0, 1, 0, 1.4); big(p + 1.05, da - 0.35, 0.55); big(0.25, p - 1.05, 0.55); } if (q) erhBrow(K, q.p0, q.p1, q.set, 0.03, py, brow, wood);
  } else if (k === 5) {   // a court behind a screen of timber
    const q = erhFront(K, { outer: [0, 0.15], porch: true, cut: 0.4, small: [0.2, 0.3], tone: [c, c2, c] }).porch; if (q) { erhBrow(K, q.p0, q.p1, q.set, 0.06, py, 0.36, wood); const p1 = D ? Math.min(q.p1, da - 0.15) : q.p1; if (p1 - q.p0 > 1.2) erhSlats(K, q.p0 + 0.05, p1 - 0.25, 0.14, SB_G + 0.05, py - 0.36, wood, 0.42, 0.42); } big(0.4, Math.min(3, da * 0.4 - 0.4), 0);
  } else if (k === 6) { const q = erhFront(K, { outer: [0.05, 0.4], cut: 0.62, inner: [1.3, -0.2], small: [0.3, 0.1], tone: [c, 0, c] .map((v) => v || c2) }).porch; const e = da * 0.62; big(e + 0.15, da - 0.15, 1.3, SB_G + 0.1, SB_G + 2.7); big(0.3, 1.9, 0.05, SB_G + 1.5, SB_G + 2.4); if (q) erhBrow(K, q.p0, q.p1, q.set, 0.03, py, brow, wood); erhChimney(K, e * 0.6, 3, 1.5, stone, 1.1); }
  else { const r = Math.min(1.5, da * 0.3), q = erhFront(K, { outer: [r * 0.9, 0], cut: Math.min(0.8, (r + 0.4) / Math.max(1, da)), inner: [0.05, 0], small: "porch", porch: true, tone: [c, c2, c2] }).porch; if (da > 2 * r + 0.4) erhDrum(K, r + 0.02, r + 0.03, r, SB_G, y1 + 0.3, c, 10); if (q) { erhBrow(K, q.p0, q.p1, q.set, 0.05, py, 0.42, c); piers([q.p1 - 0.45, q.p0 + 0.5], 0.12, py - 0.42, 0.24, c); } }
  erhLight(K, { w: 1.9, h: 0.95, sill: 1.35, pitch: 3.6, crop: ERH_PANE, lintel: wood }); if (M(14) < 0.35) erhBeams(K, wood, (m) => m.n0 < 1, 1.5); erhDoor(K, b.trim, wood); erhYard(K, [0, 3, 3][Mi(60, 3)], 4);
};

// Sloped glass over p0..p1 from a low wall `f` in, `y0` tall, up to y1 on a wall `n` in, between two cheeks of earth.
function erhSlope(K: ErhKit, p0: number, p1: number, f: number, n: number, y0: number, y1: number, c: number, bar: number) {
  const [a, z] = erhT(K, p0, p1), F = K.F, q = 0.24, t0 = a + q, t1 = z - q, k = sbRound((t1 - t0) / 1.15, 1, 8), lean: SbP3 = [0, 1, 0.8]; sbQ(F, t0, t1, -f, SB_G, y0, c); sbFlat(F, t0, t1, -f - 0.12, -f, y0, shade(c, 1.06));
  const P = (t: number, o: number, y: number) => { const [x, v] = sbPt(F, t, o); return [x, y, v] as const; }, lo = -f - 0.12, hi = -n, A = P(t0, lo, y0), B = P(t1, lo, y0), C = P(t1, hi, y1), E = P(t0, hi, y1), u = [B[0] - A[0], B[2] - A[2]], v = [E[0] - A[0], E[2] - A[2]], up = u[1] * v[0] - u[0] * v[1] > 0, g = Math.ceil(k / 2), mix = (p: readonly number[], q: readonly number[], f: number) => p.map((x, i) => x + (q[i] - x) * f);
  for (let i = 0; i < g; i++) {
    const [p0, p1, p2, p3] = [mix(A, B, i / g), mix(A, B, (i + 1) / g), mix(E, C, (i + 1) / g), mix(E, C, i / g)], m = K.s.mark(), c = K.cell++, L = ERH_PANE; if (up) K.s.quad(p0, p1, p2, p3, 0xffffff, L[0], (L[3] - L[1]) / 128, (L[4] - L[2]) / 128); else K.s.quad(p1, p0, p3, p2, 0xffffff, L[0], (L[3] - L[1]) / 128, (L[4] - L[2]) / 128);
    const X = K.s.view().aux; if (X) for (let j = m; j < K.s.mark(); j++) { X[j * 3] += c + L[1] / 128; X[j * 3 + 1] += 1 - L[4] / 128; }
  }
  erhFine(K, () => { const e = 0.03; for (let i = 0; i <= k; i++) { const t = Math.max(t0 + 0.05, Math.min(t1 - 0.05, t0 + (t1 - t0) * i / k)); sbSlope(F, [t - 0.05, lo + e, y0 + e], [t + 0.05, lo + e, y0 + e], [t + 0.05, hi + e, y1 + e], [t - 0.05, hi + e, y1 + e], lean, bar); } const m = (lo + hi) / 2, y = (y0 + y1) / 2; sbSlope(F, [t0, m + 0.06, y - 0.03], [t1, m + 0.06, y - 0.03], [t1, m - 0.02, y + 0.07], [t0, m - 0.02, y + 0.07], lean, bar); });
  for (const [u0, u1, h] of [[a, t0, -1], [t1, z, 1]] as const) { sbQ(F, u0, u1, -f + 0.1, SB_G, y0 + 0.22, c); sbSlope(F, [u0, -f + 0.1, y0 + 0.22], [u1, -f + 0.1, y0 + 0.22], [u1, hi, y1 + 0.24], [u0, hi, y1 + 0.24], lean, shade(c, 1.06)); for (const [t, g] of [[u0, -1], [u1, 1]] as const) { if (g !== h) { erhFine(K, () => { sbSlope(F, [t, -f + 0.1, y0], [t, -f + 0.1, y0 + 0.22], [t, hi, y1 + 0.24], [t, hi, y1], [g, 0, 0], shade(c, 0.86)); }); continue; } sbSlope(F, [t, hi, SB_G], [t, -f + 0.1, SB_G], [t, -f + 0.1, y0 + 0.22], [t, hi, y1 + 0.24], [g, 0, 0], shade(c, 0.94)); } }
  K.no.push({ t0: a, t1: z, n0: f - 0.2, n1: n + 0.02, y0: SB_G, y1: y1 + 0.3 });
}
// Bottles set in a wall: round ends of coloured glass that shine after dark, over a..z and y0..y1 of a face.
const erhBottles = (K: ErhKit, F: SbFace, a: number, z: number, y0: number, y1: number, o: number) => erhFine(K, () => { const n = sbRound((z - a) / 0.42, 2, 8), m = sbRound((y1 - y0) / 0.42, 2, 4), C = [0x2f9f6a, 0x3a86c8, 0xe0a030, 0xc85a34, 0x8ad0c0]; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = Math.floor(K.M(300 + i * 5 + j) * 7); if (k > 5) continue; const t = a + (z - a) * (i + (j % 2 ? 0.75 : 0.4)) / n, y = y0 + (y1 - y0) * (j + 0.5) / m, r = 0.11; sbQ(F, t - r, t + r, o + 0.014, y - r, y + r, C[k % 5], ERH_GLOW); } });
// The sun builders' houses: earth on the north, and sloped glass, buttresses, drums of water and curves to the sun. The model picks one of eight.
const erhSun: SbDraw = (b, _g, s, rnd) => {
  const wooden = b.mat === "wood", K = erhStart(b, s, rnd, { fh: 2.8, soft: 0.24, low: true }), { M, Mi, w, d, da, db, D, py, y1, F } = K, k = Mi(3, 8), two = b.floors > 1, T = two ? K.fh : 0, hi = y1 + T, bark = wooden ? b.wall : lerpColor(b.trim, 0x9a683e, 0.75), c = wooden ? 0xe4b48c : b.wall, c2 = shade(c, 1.06), bar = lerpColor(b.trim, 0x7a5232, 0.6), e = da > 1.5 ? da : w;
  const cover = (p: ErhSpan | null, col = bark) => { if (p && D) erhBrow(K, p.p0, p.p1, p.set, 0.04, py, 0.34, col); }, f = 0.12;
  const row = (outer: readonly [number, number], small: readonly [number, number], door = 0, cut = 1, inner = outer) => erhFront(K, { outer, inner, cut, small, door, tone: [c, c, c2] }), pale = { c: bark, r: 0.05 };
  if (k === 0) { cover(row([1.75, 0.15 + T], [0.5, -0.1]).porch); if (da > 1.9) erhSlope(K, 0.05, da - 0.1, f, 1.75, SB_G + 0.55, y1 - 0.35 + T * 0.6, c2, bar); }
  else if (k === 1) {   // fat buttresses with glass between
    cover(row([0.95, 0.2], [0.95, -0.15], 0.3).porch); const n = sbRound(da / 2.4, 1, 4), G = erhAt(K, K.masses[0].n0); for (let i = 0; i <= n; i++) erhButtress(K, 0.4 + (da - 0.75) * i / n, 0.6, K.masses[0].n0, 0.95, y1 - 0.35, c2); for (let i = 0; i < n; i++) { const [a, z] = erhT(K, 0.75 + (da - 0.75) * i / n, 0.05 + (da - 0.75) * (i + 1) / n); erhGlass(K, G, a + 0.08, z - 0.08, 0.02, SB_G + 0.5, SB_G + 2.6, M(20) < 0.4, bar, 1.2); } K.no.push({ ...erhSpanBox(K, 0, da), n0: 0, n1: K.masses[0].n0 + 0.02, y0: 0, y1: SB_G + 2.7 }); erhUp(K, 0, w * 0.75, 2.4, two ? hi : y1 + 1, { ...pale, c: c2 });
  } else if (k === 2) {   // a drum of earth, and glass that leans on it
    const r = Math.min(2.1, da * 0.3, d * 0.22); cover(row([1.7, 0], [0.4, 0.2]).porch); if (r > 0.9) { erhDrum(K, r + 0.03, r + 0.05, r, SB_G, hi + 0.75, c2, 10, 0.92); if (da - 2 * r > 1.7) erhSlope(K, 2 * r + 0.1, da - 0.1, f, 1.7, SB_G + 0.6, y1 - 0.45, c, bar); const x = erhX(K, r + 0.03), q = r * 0.955; erhBottles(K, F, x - q * 0.24, x + q * 0.24, SB_G + 1.1, SB_G + 2.7, -r - 0.05 + q); } if (two) erhUp(K, w * 0.4, w, 2.7, hi - 0.2, { c });
  } else if (k === 3) {   // a long wall with bottles in it that sweeps up at one end
    cover(row([0.1, 0.1], [0.7, 0], -0.05).porch); const G = erhAt(K, K.masses[0].n0), [t0, t1] = erhT(K, 0.05, Math.max(1.5, da - 0.05)), h = 1.5 + T * 0.4, line: [number, number][] = [1, 0.62, 0.36, 0.16, 0.04, 0].map((v, i): [number, number] => [t0 + (t1 - t0) * (K.left ? i : 5 - i) / 5, y1 + 0.16 + h * v]); if (!K.left) line.reverse(); if (da > 1.6) { ercGable(G, line, y1 - 0.5, 0.016, c, 0.4); sbWall(G, K.left ? t0 : t1, -0.384, K.left ? t0 : t1, 0.016, K.left ? -1 : 1, 0, y1 - 0.5, y1 + 0.16 + h, shade(c, 0.95)); const [a, z] = erhT(K, da * 0.1, da * 0.45); erhBottles(K, G, a, z, SB_G + 0.9, SB_G + 2.5, 0); K.no.push({ t0: a - 0.1, t1: z + 0.1, n0: 0, n1: K.masses[0].n0 + 0.02, y0: 0, y1: SB_G + 2.8 }); } erhUp(K, w * 0.3, w * 0.95, 2.5, two ? hi : y1 + 0.95, { ...pale });
  } else if (k === 4) {   // drums of water stacked behind glass
    cover(row([0.75, 0.3], [0.2, -0.1], 0).porch); const G = erhAt(K, K.masses[0].n0), a0 = 0.5, a1 = Math.max(a0 + 1, da - 0.5); if (da > 2) { const [a, z] = erhT(K, a0, a1), n = sbRound((z - a) / 0.62, 2, 10), g = (z - a) / n; sbQ(G, a, z, 0.02, SB_G + 0.3, SB_G + 2.65, 0x2c3a40); erhFine(K, () => { for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const t = a + g * (i + 0.5), y = SB_G + 0.3 + 2.35 * (j + 0.5) / 4, r = 0.25; if (j > 0 && j < 3 || i % 2) { const col = [b.accent, 0x2a5f78, 0xb8502c][(i + j) % 3]; for (let v = 0; v < 6; v += 2) { const P = (q: number): SbP3 => [t + Math.cos(Math.PI / 3 * q) * r, 0.034, y + Math.sin(Math.PI / 3 * q) * r]; sbTri(G, [t, 0.034, y], P(v), P(v + 1), [0, 1, 0], col); sbTri(G, [t, 0.034, y], P(v + 1), P(v + 2), [0, 1, 0], shade(col, 0.86)); } } } for (let i = 0; i <= n; i += 2) sbQ(G, a + g * i - 0.05, a + g * i + 0.05, 0.05, SB_G + 0.3, SB_G + 2.65, bar); sbQ(G, a - 0.1, z + 0.1, 0.08, SB_G + 2.65, SB_G + 2.88, bar); }); K.no.push({ t0: a - 0.2, t1: z + 0.2, n0: 0, n1: K.masses[0].n0 + 0.02, y0: 0, y1: SB_G + 3 }); } erhUp(K, 0, w * 0.55, 2.2, two ? hi : y1 + 1.2, { ...pale, c: c2 });
  } else if (k === 5) {   // a house half buried: banks of earth up to its roof, and scoops for light
    cover(row([1.2, -0.15], [1.2, -0.15], 0.25).porch); const bank = lerpColor(c, 0x9aa860, 0.55); for (const [p, q] of [[0.05, da], [db, w - 0.05]]) if (q - p > 1) { const [a, z] = erhT(K, p, q), n = K.masses.find((m) => m.t0 < (a + z) / 2 && m.t1 > (a + z) / 2)!.n0, y = SB_G + 1.35, G = F; sbSlope(G, [a, -0.05, SB_G], [z, -0.05, SB_G], [z, -n, y], [a, -n, y], [0, 1, 0.7], bank); for (const [t, h] of [[a, -1], [z, 1]] as const) sbTri(G, [t, -0.05, SB_G], [t, -n, SB_G], [t, -n, y], [h, 0, 0], shade(bank, 0.85)); K.no.push({ t0: a, t1: z, n0: 0, n1: n + 0.02, y0: 0, y1: y + 0.05 }); } /* Each scoop stands on one roof, clear of the parapets between the rooms. */ const on = K.masses.filter((m) => !m.round && m.t1 - m.t0 > 1.9).flatMap((m) => { const l = m.t1 - m.t0 - 0.7, c = l > 6 ? 2 : 1, r = Math.min(1.7, l / c * 0.4); return Array.from({ length: c }, (_, i) => { const x = m.t0 + 0.35 + l * (i + 0.5) / c; return [x - r, x + r] as const; }); }); for (const [i, [a, z]] of on.entries()) { const y0 = y1 - 0.75, h = y1 + 0.95, n = 2.6 + 0.02 * i, back = Math.min(d - 0.5, 6); sbQ(F, a, z, -n, y0, h, c2); erhGlass(K, F, a + 0.12, z - 0.12, -n + 0.02, y1 - 0.05, h - 0.18, true, bar, 1.3); sbSlope(F, [a, -n, h], [z, -n, h], [z, -back, y0], [a, -back, y0], [0, -0.3, 1], shade(c2, 1.03)); for (const [t, g] of [[a, -1], [z, 1]] as const) sbTri(F, [t, -n, y0], [t, -n, h], [t, -back, y0], [g, 0, 0], shade(c2, 0.92)); } if (two) erhUp(K, w * 0.1, w * 0.6, 6.4, hi, { c });
  } else if (k === 6) {   // a tall middle of leaning glass between two low wings
    const x = Math.min(da, Math.max(2.6, da * 0.62)), q = row([0.3, -0.05], [0.55, 0.05], 0, x < da - 1.3 ? 1 - x / da : 0.0001, [1.9, 0.9 + T]); cover(q.porch); const p0 = q.cut; if (da - p0 > 1.8) erhSlope(K, p0 + 0.06, da - 0.08, 0.08, K.masses[p0 > 0 ? 1 : 0].n0, SB_G + 0.45, y1 + 0.35 + T * 0.75, c2, bar);
  } else {   // sheds of boards tipped to the sun on walls of earth
    cover(row([0.5, -0.1], [0.2, -0.2], -0.05).porch); const y0 = y1 - 0.62, h = 1.75 + T, p1 = w * 0.62, [a, z] = erhT(K, 0.4, p1), n = 1.72, bk = d - 1, lo = y1 + 0.3; sbQ(F, a, z, -n, y0, y1 + h, bark); erhGlass(K, F, a + 0.2, z - 0.2, -n + 0.02, y1 + 0.12, y1 + h - 0.25, M(20) < 0.5, shade(bark, 0.7), 1.3); sbSlope(F, [a - 0.1, -n + 0.35, y1 + h + 0.12], [z + 0.1, -n + 0.35, y1 + h + 0.12], [z + 0.1, -bk, lo + 0.1], [a - 0.1, -bk, lo + 0.1], [0, -0.3, 1], shade(b.roof, 0.9)); sbQ(F, a - 0.1, z + 0.1, -n + 0.35, y1 + h - 0.1, y1 + h + 0.12, bar); sbFlat(F, a - 0.1, z + 0.1, -n, -n + 0.35, y1 + h - 0.1, shade(bar, 0.7), -1); for (const [t, g] of [[a, -1], [z, 1]] as const) { sbSlope(F, [t, -n, y0], [t, -n, y1 + h + 0.05], [t, -bk, lo + 0.08], [t, -bk, y0], [g, 0, 0], shade(bark, 0.9)); sbSlope(F, [t + g * 0.1, -n + 0.35, y1 + h + 0.12], [t + g * 0.1, -n + 0.35, y1 + h - 0.1], [t + g * 0.1, -bk, lo - 0.1], [t + g * 0.1, -bk, lo + 0.1], [g, 0, 0], bar); } sbWall(F, a - 0.1, -bk, z + 0.1, -bk, 0, -1, lo - 0.1, lo + 0.1, bar); sbWall(F, a, -bk + 0.01, z, -bk + 0.01, 0, -1, y0, lo, bark); erhTop(K, y1 + h); for (const p of [0.5, da - 0.5]) erhButtress(K, p, 0.6, 0.5, 0.7, y1 - 0.8, c2);
  }
  erhLight(K, { w: 1.15, h: 1.05, sill: 1.15, pitch: 3, crop: ERH_PANE, lintel: bark, fr: bar }); if (M(14) < 0.4 && k !== 5) erhBeams(K, bark, undefined, 1.4); erhDoor(K, b.trim, bark); erhYard(K, [3, 3, 0][Mi(60, 3)], 4);
};
const erhSpanBox = (K: ErhKit, p0: number, p1: number) => { const [t0, t1] = erhT(K, p0, p1); return { t0, t1 }; };

// New houses of plain plastered cubes, with deep slots of light and one great square of glass. The model picks one of nine.
const erhSlot: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.95, soft: 0.05, low: true }), { M, Mi, w, d, da, db, D, py, y1 } = K, k = Mi(3, 9), up = b.floors - 1, T = up * 2.95, hi = y1 + T, c = b.wall, c2 = lerpColor(c, 0xfaf0e0, 0.45), c3 = shade(c, 0.88), rust = lerpColor(b.trim, 0xa4532c, 0.55), wood = lerpColor(b.trim, 0xa86c3c, 0.7), lamp = M(20) < 0.5, back = d - 0.05, small = db < w, G = SB_G;
  const cube = (p0: number, p1: number, n0: number, top: number, o: ErhSolid & { n1?: number } = {}) => erhSolid(K, p0, p1, n0, o.n1 ?? ((o.y0 ?? 0) > 1 ? back + 0.02 : back - 0.005 * (K.masses.length + 1)), top, { c, frame: rust, sides: { p0: 0, p1: 1.3, y0: (o.y0 ?? G) + 0.9, y1: (o.y0 ?? G) + 2.4, dep: 0.5 }, ...o }), hole = (p0: number, p1: number, y0: number, yb: number, o: Partial<ErhHole> = {}): ErhHole => ({ p0, p1, y0, y1: yb, dep: 0.55, ...o });
  const slots = (p0: number, p1: number, n: number, y0: number, yb: number, sw = 0.4) => Array.from({ length: n }, (_, i) => { const p = p0 + (p1 - p0) * (i + 0.5) / n; return hole(p - sw / 2, p + sw / 2, y0, yb); }), door = (top = y1 - 0.08, col = c2, p0 = da, p1 = db) => cube(p0, p1, D, top, { c: col, sides: null }), cap = (col = rust, th = 0.34) => { if (D) erhBrow(K, da, db, D, 0.03, py, th, col); }, loft = (p0: number, p1: number, n0: number, y0: number, top: number, o: ErhSolid = {}) => cube(Math.max(0.02, p0), Math.min(w - 0.02, p1), n0, top, { y0, ...o });
  const wee = (set: number, top: number, col = c) => { if (small) cube(db, w, set, top, { c: col, holes: w - db > 1.6 ? [hole(db + (w - db) * 0.35, db + (w - db) * 0.35 + 0.42, G + 0.6, Math.min(top - 0.6, G + 2.8))] : [] }); };
  if (k === 0) { const n = sbRound(da / 1.5, 1, 5); cube(0, da, 0, hi + 0.3, { holes: Array.from({ length: n }, (_, i) => { const p = da * (i + 0.5) / n; return hole(p - 0.2, p + 0.2, G + 0.4 + 0.5 * M(40 + i), hi - 0.4 - 1.1 * M(45 + i)); }) }); door(); cap(); wee(0.6, y1 + 0.4, c2); if (up) loft(da - 0.4, w, 2.4, y1 - 0.3, hi - 0.1, { c: c2, holes: [hole(da + 0.5, w - 0.8, y1 + 0.5, y1 + 2, { lamp })] }); }
  else if (k === 1) { const q = Math.min(3, da * 0.6), m = da * 0.52; cube(0, da, 0, hi + 0.2, { holes: [hole(m - q / 2, m + q / 2, G + 0.5, G + 0.5 + Math.min(q, 2.75), { dep: 0.8, bar: rust, lamp, frame: M(5) < 0.5 }), ...(up ? slots(da * 0.2, da * 0.8, 3, y1 + 0.5, hi - 0.6, 0.5) : [])] }); door(y1 - 0.2, rust); cap(); wee(0.45, y1 + 0.55); }
  else if (k === 2) {   // a cube slid out over a lower one
    cube(0, da, 0.9, y1 - 0.05, { c: c3, holes: [hole(da * 0.15, da * 0.85, G + 0.3, G + 2.6, { lamp, light: 1.6 })] }); door(y1 - 0.12); if (small) wee(1.1, y1 - 0.2, c3); const x0 = 0.05, x1 = Math.min(w - 0.05, Math.max(w * 0.62, 3.4)), h = up ? hi : y1 + 1.5, q = K.no.some((v) => v.y1 > y1) ? 0.9 : 0.25; loft(x0, x1, q, y1 - 0.06, h + 0.1, { c: c2, holes: up ? [hole(x0 + 0.5, x0 + 0.95, y1 + 0.5, h - 0.4), hole(x0 + 1.5, x1 - 0.5, y1 + 0.7, y1 + 2.2, { bar: wood })] : [hole(x0 + 0.5, x1 - 0.5, y1 + 0.4, y1 + 0.95)] }); const [t0, t1] = erhT(K, x0, x1); sbFlat(K.F, t0, t1, -0.9, -q, y1 - 0.06, shade(c2, 0.62), -1); cap();
  } else if (k === 3) {   // timber slats over half the front
    cube(0, da * 0.48, 0.05, hi + 0.35, { holes: slots(da * 0.1, da * 0.42, 2, G + 0.5, hi - 0.7) }); cube(da * 0.48, da, 0.5, hi - 0.1, { c: c2, sides: null }); const [a, z] = erhT(K, da * 0.48, da), H = erhAt(K, 0.5); if (z - a > 0.8) { erhGlass(K, H, a + 0.05, z - 0.05, 0.02, G + 0.1, hi - 0.4, lamp, rust, 1.4); erhSlats(K, da * 0.5, da - 0.05, 0.16, G + 0.1, hi - 0.35, wood, 0.44, 0.42); erhFine(K, () => { for (const y of [G + 0.1, hi - 0.5]) sbQ(K.F, a + 0.05, z - 0.05, -0.2, y, y + 0.15, shade(wood, 0.8)); }); } door(y1 - 0.02, c); cap(wood); wee(0.3, y1 + 0.2);
  } else if (k === 4) {   // a portal frame of steel round a deep porch
    const e = Math.max(1.2, da * 0.36); cube(0, e, 0.35, hi + 0.5, { holes: slots(e * 0.25, e * 0.75, 1, G + 0.7, hi - 0.4, 0.45) }); const x = (D || 1.5) + 0.1; cube(e, da, x, y1 - 0.05, { c: c2, sides: null }); const [a, z] = erhT(K, e, da); erhGlass(K, erhAt(K, x), a + 0.1, z - 0.1, 0.02, G + 0.05, y1 - 0.5, lamp, rust, 1.6); door(y1 - 0.12); wee(0.5, y1 + 0.25); erhBrow(K, e, D ? db : da, x, 0.08, py, 0.3, rust); erhPost(K, e + 0.16, 0.08, py - 0.3, rust, 0.13); if (D) erhPost(K, db - 0.16, 0.08, py - 0.3, rust, 0.1); else erhPost(K, da - 0.16, 0.08, py - 0.3, rust, 0.13); if (up) loft(e - 0.5, w * 0.92, 2.7, y1 - 0.3, hi, { c, holes: [hole(e + 0.4, w * 0.6, y1 + 0.5, y1 + 2.1)] });
  } else if (k === 5) {   // three cubes, each lower than the last
    const n = da > 5 ? 2 : 1; cube(0, da / n, 0.05, hi + 0.7, { holes: [hole(da / n * 0.3, da / n * 0.3 + 1, G + 0.9, G + 1.9, { bar: rust }), ...slots(da / n * 0.55, da / n * 0.95, 1, G + 0.6, hi - 0.2)] }); if (n > 1) cube(da / 2, da, 0.65, y1 + 0.35 + T * 0.45, { c: c2, holes: [hole(da * 0.62, da * 0.88, G + 0.4, G + 2.5, { lamp })] }); door(y1 - 0.05, c3); cap(); wee(1, y1 - 0.25);
  } else if (k === 6) {   // the door in the cleft between two great blocks
    cube(0, da, 0, hi + 0.8, { holes: [hole(da * 0.62, da * 0.62 + 0.45, G + 0.5, hi), hole(da * 0.16, da * 0.16 + Math.min(1.3, da * 0.3), hi - 1.6 + (up ? 0 : 0.35), hi - 0.3 + (up ? 0 : 0.35), { bar: rust })] }); door(y1 - 0.15, wood); cap(rust, 0.24); if (small) cube(db, w, 0.25, hi + 0.35 - (up ? 1 : 0), { c: c2, holes: slots(db, w, 1, G + 1.2, hi - 0.9) });
  } else if (k === 7) {   // one long slot from end to end
    cube(0, da, 0, y1 + 0.25, { holes: [hole(0.5, da - 0.5, G + 1.35, G + 2.3, { dep: 0.7, lamp, light: 1.7 })] }); door(y1 + 0.05, c); cap(c3, 0.4); wee(0.35, y1 + 0.55); if (up) loft(w * 0.14, w * 0.8, 1.9, y1 - 0.2, hi + 0.15, { c: c2, holes: [hole(w * 0.14 + 0.5, w * 0.8 - 0.5, y1 + 1, y1 + 1.85, { dep: 0.7, light: 1.7 })] }); else loft(w * 0.55, w * 0.55 + 2.3, 3, y1 - 0.2, y1 + 1.2, { c: c2 });
  } else {   // a wall before the house, with a square cut through it to a court
    const x = 2.1; if (da > 3) { cube(0, da, 0, y1 - 0.35, { n1: 0.35, faces: [0, 1, 2, 3], sides: null, holes: [hole(da * 0.22, da * 0.78, G + 0.7, G + 2.6, { open: true, dep: 0.35 })] }); cube(0.03, da, x, hi + 0.15, { c: c2, holes: [hole(da * 0.1, da * 0.6, G + 0.2, G + 2.6, { lamp }), ...(up ? slots(da * 0.1, da * 0.9, 3, y1 + 0.5, hi - 0.4, 0.5) : [])] }); erhFine(K, () => oacPlant(b, s, b.a0 + erhX(K, da * 0.6), b.n0 + 1.2, G, 2.3, 2, b.model)); } else cube(0, da, 0.3, hi + 0.15, { holes: slots(0, da, 1, G + 0.5, hi - 0.6) }); door(y1 + 0.05, c); cap(); wee(0.2, hi + 0.4);
  }
  erhDoor(K, rust, rust); erhYard(K, [0, 3, 3][Mi(60, 3)], 4);
};

// Flats as a heap of cubes that step back from floor to floor, with decks on the roofs below and stairs outside. The model picks the heap.
const erhCubes: SbDraw = (b, _g, s, rnd) => {
  const K = erhStart(b, s, rnd, { fh: 2.95, soft: 0.05, low: true }), { M, Mi, w, d, da, db, D, py, y1 } = K, k = Mi(3, 8), n = b.floors, fh = 2.95, cs = [b.wall, lerpColor(b.wall, 0xfaf0e0, 0.4), shade(b.wall, 0.9), lerpColor(b.wall, 0xd07a50, 0.35)], wood = lerpColor(b.trim, 0x9a6438, 0.7), y = (f: number) => (f ? y1 + (f - 1) * fh : SB_G), F = K.F, newer = b.year > 1995, max = w > 30 ? 13 : 10;
  const win = (p0: number, p1: number, f: number, v: number): ErhHole[] => { const l = p1 - p0, base = y(f) + 0.04; if (l < 1.6) return []; const m = l > 6.4 ? 2 : 1, e = l / m; return Array.from({ length: m }, (_, i) => { const g = (v + i) % 3, a = p0 + e * i, ww = Math.min(e - 0.9, g === 0 ? 2.6 : g === 1 ? 1.5 : 0.6); return { p0: a + (e - ww) * (g === 1 ? 0.35 : 0.5), p1: a + (e - ww) * (g === 1 ? 0.35 : 0.5) + ww, y0: base + (g === 1 ? 0.8 : 0.1) + (f ? 0 : 0.3), y1: base + 2.3 + (g === 2 ? 0.2 : 0), dep: 0.6, lamp: M(300 + v * 3 + i) < 0.3, bar: g === 1 ? wood : undefined }; }); };
  let made = 0; const cube = (p0: number, p1: number, set: number, f0: number, f1: number, v: number, lift = 0, o: ErhSolid = {}) => { if (p1 - p0 < 0.4 || made >= max) return null; made++; const top = y(f1) + lift + 0.05 * (made % 4), hs: ErhHole[] = []; for (let f = f0; f < f1; f++) hs.push(...win(p0 + 0.15, p1 - 0.15, f, v + f * 2)); const one = hs.length && f1 - f0 > 1 ? hs.filter((h) => h.y0 < y(f0) + 1.2) : hs; const m = erhSolid(K, p0, p1, set, f0 ? d - 0.055 + 0.01 * f0 + 0.002 * made : d - 0.05 - 0.005 * made, top, { c: cs[v % 4], y0: f0 ? y(f0) - 0.12 : SB_G, frame: wood, holes: one, sides: { p0: 0, p1: 1.4, y0: y(f0) + 0.95, y1: y(f0) + 2.35, dep: 0.5 }, ...o });
    if (f1 - f0 > 1) { const G = erhAt(K, set); for (let f = f0 + 1; f < f1; f++) for (const h of win(p0 + 0.15, p1 - 0.15, f, v + f * 2)) { const [a, z] = erhT(K, h.p0, h.p1); sbPic(G, a, z, 0.02, h.y0, h.y1, ERH_PANE, 0xffffff, K.cell++); erhFine(K, () => { sbQ(G, a, z, 0.034, h.y1 - 0.26, h.y1, shade(cs[v % 4], 0.5)); sbQ(G, a, a + 0.16, 0.034, h.y0, h.y1 - 0.26, shade(cs[v % 4], 0.62)); sbQ(G, a - 0.1, z + 0.1, 0.05, h.y0 - 0.12, h.y0, shade(cs[v % 4], 1.1)); }); } } return m; };
  // A rail of timber round a deck on a roof at y, along its front edge.
  const deck = (p0: number, p1: number, set: number, yy: number) => { const [a, z] = erhT(K, p0 + 0.15, p1 - 0.15); if (z - a < 1.2) return; sbQ(F, a, z, -set - 0.12, yy + 0.25, yy + 0.95, wood); erhFine(K, () => { sbWall(F, a, -set - 0.15, z, -set - 0.15, 0, -1, yy + 0.25, yy + 0.95, shade(wood, 0.8)); const m = sbRound((z - a) / 1.6, 1, 6); for (let i = 0; i <= m; i++) { const t = a + 0.05 + (z - a - 0.1) * i / m; sbQ(F, t - 0.05, t + 0.05, -set - 0.1, yy, yy + 1.02, shade(wood, 0.75)); } }); };
  // The ground floor: cubes either side of the door, and a stair of earth up the first to its deck where there is a yard for it.
  const g = (p0: number, p1: number, turn: number) => { const l = p1 - p0; if (l < 0.05) return; const m = l < 4.6 ? 1 : sbRound(l / 7, 1, 3), e = l / m; for (let i = 0; i < m; i++) { const set = [0, 0.7, 0.3, 1.1][(i + turn + Mi(5, 4)) % 4]; const st = !turn && !i && e > 4.4 && b.n0 > 1.5 && M(33) < 0.6; cube(p0 + e * i, p0 + e * (i + 1), set, 0, 1, i + turn, 0, st ? { holes: win(3.7, e - 0.1, 0, 1) } : {}); if (st) erhStair(K, 0.25, 3.55, K.masses[K.masses.length - 1].n0, 1, y1 - 0.05, cs[2]); if (n > 1 && M(30 + i + turn) < 0.6) deck(p0 + e * i, p0 + e * (i + 1), set, y1 + 0.1); } };
  g(0, da, 0); made++; erhSolid(K, da, db, D, d - 0.06, y1 - 0.03, { c: cs[3], sides: null }); g(db, w, 1); if (D) erhBrow(K, da, db, D, 0.03, py, 0.34, newer ? lerpColor(b.trim, 0xa4532c, 0.6) : wood);
  // The floors over it. Each is [from, to (of the width), first floor, last floor, how far back].
  const H: [number, number, number, number, number][] = ([[[0, 0.7, 1, 2, 2], [0.05, 0.42, 2, 3, 3.6], [0.1, 0.3, 3, 4, 5]], [[0.1, 0.9, 1, 2, 2.2], [0.25, 0.75, 2, 3, 3.6], [0.38, 0.62, 3, 4, 5]], [[0, 0.32, 1, 3, 1.7], [0.32, 1, 1, 2, 3], [0.6, 0.9, 2, 4, 4.2]], [[0.45, 1, 1, 2, 1.8], [0, 0.45, 1, 2, 3.2], [0.62, 1, 2, 4, 3.4], [0.1, 0.5, 2, 3, 5]], [[0, 0.36, 1, 2, 1.9], [0.36, 0.64, 1, 3, 2.5], [0.64, 1, 1, 2, 1.7], [0.28, 0.72, 2, 4, 5]], [[0, 0.5, 1, 4, 2.4], [0.5, 0.78, 1, 3, 3.2], [0.78, 1, 1, 2, 2]], [[0.2, 1, 1, 2, 2.6], [0, 0.35, 1, 2, 1.8], [0.5, 1, 2, 3, 3.8], [0.7, 0.96, 3, 4, 5.2]], [[0, 0.4, 1, 2, 1.8], [0.4, 0.7, 1, 3, 2.8], [0.7, 1, 1, 4, 2.1]]] as [number, number, number, number, number][][])[k];
  H.forEach(([a, z, f0, f1, set], i) => { f1 = Math.min(n, f1); if (f0 >= n) return; const p0 = Math.max(0.015 + 0.005 * i, w * a), p1 = Math.min(w - 0.015 - 0.005 * i, w * z), q = Math.min(set, d - 4), x = Math.max(q, D ? D + 0.15 : 0); cube(p0, p1, x, f0, f1, i + 1, 0.12 * (i % 3)); if (f1 < n && M(50 + i) < 0.7) deck(p0, p1, x, y(f1) + 0.12 * (i % 3) + 0.15); });
  erhDoor(K, wood, wood); erhYard(K, [0, 3, 3][Mi(60, 3)], sbRound(w / 5, 3, 6));
};

const ERH_OLD: { e: number[]; w: number }[] = [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.recess, 0, 0, 1.9], w: 4 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 2, 0, 1.7], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 0.8 }];
const ERH_NEW: { e: number[]; w: number }[] = [{ e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.recess, 3, 0, 1.6], w: 4 }, { e: [ENTRY.flush, 1], w: 1.5 }, { e: [ENTRY.recess, 1, 0, 1.8], w: 3 }];
export const EARTHHOUSE_TYPES: Record<string, BuildingType> = {
  pueblohouse: { draw: erhPueblo, years: [1790, 1912], width: [7, 18], depth: [8, 14], floors: [1, 3], mats: ["stucco"], corner: "may", entries: ERH_OLD, done: [] },
  territorialhouse: { draw: erhTerritorial, years: [1846, 1905], width: [8, 18], depth: [9, 14], floors: [1, 2], mats: ["stucco"], corner: "may", entries: ERH_OLD, done: [] },
  springcottage: { draw: erhCottage, years: [1882, 1914], width: [7, 14], depth: [9, 13], floors: [1, 2], mats: ["wood", "stucco"], corner: "may", entries: [{ e: [ENTRY.recess, 2, 0, 2], w: 4 }, { e: [ENTRY.recess, 0, 0, 1.8], w: 3 }, { e: [ENTRY.recess, 5, 0, 2], w: 1.5 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 1.5 }, { e: [ENTRY.flush, 2], w: 1.5 }], done: [] },
  revivalhouse: { draw: erhRevival, years: [1913, 1946], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["stucco"], corner: "may", entries: ERH_OLD, done: [] },
  courthouses: { draw: erhCourt, years: [1915, 1968], width: [14, 42], depth: [12, 15], floors: [1, 2], mats: ["stucco"], corner: "may", entries: ERH_OLD, done: [] },
  ranchadobe: { draw: erhRanch, years: [1947, 1972], width: [9, 19], depth: [9, 14], floors: [1, 1], mats: ["stucco", "stone"], corner: "may", entries: ERH_NEW, done: [] },
  sunhouse: { draw: erhSun, years: [1970, 1991], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["stucco", "wood"], corner: "may", entries: ERH_NEW, done: [] },
  slothouse: { draw: erhSlot, years: [1990, 2023], width: [7, 19], depth: [9, 14], floors: [1, 3], mats: ["stucco", "stone"], corner: "may", entries: ERH_NEW, done: [] },
  rammedhouse: { draw: erhRammed, years: [1988, 2023], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["stone", "stucco"], corner: "may", entries: ERH_NEW, done: [] },
  terracecubes: { draw: erhCubes, years: [1974, 2023], width: [12, 42], depth: [12, 15], floors: [2, 4], mats: ["stucco", "stone"], corner: "may", mid: true, entries: ERH_NEW, done: [] },
};
