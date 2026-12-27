// What the oasis style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/oasis/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { lerpColor, shade } from "../colour.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE } from "../facadetiles.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { SB_CASE, SB_G, SB_GLASS, SB_LOW, SB_OVER, SB_TILE, SB_TWO, sbBody, sbEntry, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbOldShop, sbPic, sbQ, sbRound, sbShopGlass, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryOf } from "../streetdoors.ts";
import { KIT_SHINE, kitFine, kitLight } from "./kit.ts";
import { shopOutSome } from "./shop.ts";

const OAC_LEAF = [0x7f9a5c, 0x9ab46a, 0x5f8a58, 0xa8b88a], OAC_BLOOM = [0xe0408a, 0xf07a3c, 0xf4c23c, 0xd84a5a];
const oacR = (v: number, k: number) => hash2(Math.round(v * 41), k, 0x6f, 0x0ac5);
// The points of an arc from t0 to t1 with its ends at y and its crown `rise` higher (or lower, below 0), for oacPlate.
export const oacArc = (t0: number, t1: number, y: number, rise: number, n = 6): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const k = i / n * 2 - 1; return [t0 + (t1 - t0) * i / n, y + rise * (1 - k * k)]; });
// The points of n folds from t0 to t1, between y and y + rise.
export const oacFolds = (t0: number, t1: number, y: number, rise: number, n: number): [number, number][] => Array.from({ length: 2 * n + 1 }, (_, i) => [t0 + (t1 - t0) * i / (2 * n), y + (i % 2) * rise]);
// A wall of pierced blocks over t0..t1 and y0..y1 at `o`: its wall in c, and its holes in `hole` a hair before it, of one of three shapes (diamonds, squares in
// a ring of wall, or triangles). 2 triangles a hole and `every` m a block.
export function oacBreeze(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, hole: number, kind: number, every = 0.8) {
  const n = Math.max(1, Math.round((t1 - t0) / every)), m = Math.max(1, Math.round((y1 - y0) / every)), w = (t1 - t0) / n, h = (y1 - y0) / m, e = o + 0.015;
  sbQ(F, t0, t1, o, y0, y1, c);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = t0 + (i + 0.5) * w, b = y0 + (j + 0.5) * h, x = w * 0.4, y = h * 0.4;
    if (kind % 3 === 0) { sbTri(F, [a - x, e, b], [a, e, b - y], [a + x, e, b], [0, 1, 0], hole); sbTri(F, [a - x, e, b], [a + x, e, b], [a, e, b + y], [0, 1, 0], hole); }
    else if (kind % 3 === 1) sbQ(F, a - x * 0.8, a + x * 0.8, e, b - y * 0.8, b + y * 0.8, hole);
    else { const k = (i + j) % 2 ? 1 : -1; sbTri(F, [a - x, e, b - k * y], [a + x, e, b - k * y], [a, e, b + k * y], [0, 1, 0], hole); }
  }
}
// A plant of a dry garden at (a, n) of the building's side, on y: an agave (0), a barrel cactus (1), a tall cactus with arms (2), a flowering bush (3) or a pale
// boulder (4). `h` is its height. About 40 triangles for a bush and 50 for a tall cactus.
export function oacPlant(b: Building, s: Batch, a: number, n: number, y: number, h: number, kind: number, v: number) {
  const [x, z] = frontPt(b.side, a, n), c = OAC_LEAF[Math.floor(oacR(v, 1) * 4)], turn = oacR(v, 2) * 6;
  if (kind === 0) for (let i = 0; i < 7; i++) {
    const r = turn + i * 0.9, q = h * 0.85, p = r + 1.57, w = h * 0.16, dx = Math.cos(r), dz = Math.sin(r);
    s.tri(x + Math.cos(p) * w, y, z + Math.sin(p) * w, x - Math.cos(p) * w, y, z - Math.sin(p) * w, x + dx * q, y + h * (0.6 + 0.4 * (i % 2)), z + dz * q, shade(c, 0.9 + 0.2 * (i % 2)), [-dx, 1, -dz], true);
  }
  else if (kind === 1) s.ico(x, y + h * 0.45, z, h * 0.5, shade(c, 0.9), 1, v);
  else if (kind === 2) {
    const g = shade(OAC_LEAF[2], 0.92 + 0.16 * oacR(v, 3)), r = h * 0.07; s.tubeSeg(x, y + h / 2, z, r, h, g, 5);
    for (const [k, at, up] of [[1, 0.42, 0.36], [-1, 0.56, 0.28]]) { const dx = Math.cos(turn) * k * h * 0.17, dz = Math.sin(turn) * k * h * 0.17; s.box(x + dx / 2, y + h * at, z + dz / 2, Math.abs(dx) + r, r * 1.5, Math.abs(dz) + r, g); s.tubeSeg(x + dx, y + h * (at + up / 2), z + dz, r * 0.8, h * up, g, 4); }
  }
  else if (kind === 3) { s.ico(x, y + h * 0.42, z, h * 0.52, c, 0.85, v); s.ico(x + h * 0.1, y + h * 0.7, z + h * 0.1, h * 0.36, OAC_BLOOM[Math.floor(oacR(v, 4) * 4)], 0.7, v + 1); }
  else s.ico(x, y + h * 0.3, z, h * 0.62, [0xe0c4a0, 0xd0ae8c, 0xeadcc4][Math.floor(oacR(v, 5) * 3)], 0.62, v);
}
export const OAH_DARK = 0x35506a;
const OAH_SIDE = sbVar(FACADE.PUNCHED, 2);   // the windows of a modern side on a gap and of a back
export interface OahKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; fr: number[]; cell: number;
  E: Entry | null; door: number;      // the entrance, and its middle on the front's face
  D: number;                          // how far back it stands
  k0: number; k1: number; ky: number; // the stretch of the front it takes, and the height up to which nothing else stands on the wall there
  left: boolean;                      // whether there is more room to the left of it
  white: number; top: number; stone: number; wood: number; clay: number;   // thin roofs' edges, their tops, rough stone, timber and roof tiles
  neon?: number;                      // the colour a thin roof's edge shines in after dark (none: it stays white)
  warm?: boolean;                     // whether the glass right under the roof is lit from end to end after dark
}
export function oahStart(b: Building, s: Batch, rnd: Rand): OahKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), door = b.door - b.a0, k = E?.keep ?? [b.door - 0.8, b.door + 0.8], red = (b.roof >> 16 & 255) - (b.roof & 255) > 70;
  const pale = (c: number, k: number) => (kitLight(c) > 0.72 ? c : lerpColor(c, 0xfbf7ec, k));
  return { b, s, M, Mi, R, F, w: F.L, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), E, door, D: E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, k0: k[0] - b.a0, k1: k[1] - b.a0, ky: E ? E.top + 0.57 : SB_G + 3.03, left: door > F.L / 2,
    white: lerpColor(pale(b.trim, 0.8), 0xfdfaf2, 0.6), top: red ? lerpColor(b.wall, 0xfbf7ec, 0.75) : pale(b.roof, 0.65), stone: b.mat === "stone" ? b.wall : lerpColor(b.wall, [0xb98a64, 0xc79a78, 0xa98468][Mi(97, 3)], 0.72), wood: lerpColor(b.trim, 0x8a5c3a, kitLight(b.trim) > 0.6 ? 0.85 : 0.4), clay: red ? b.roof : lerpColor(b.roof, SB_TILE, 0.85) };
}

// ---- pieces ------------------------------------------------------------------------------------------
export const oahIn = (R: SbRect, n0: number, a0 = 0, a1 = 0, n1 = 0): SbRect => ({ a0: R.a0 + a0, a1: R.a1 - a1, n0: R.n0 + n0, n1: R.n1 - n1 });
// The face of the stretch t0..t1 of the front, `set` m behind the front line. Its own t starts at t0.
export function oahFace(K: OahKit, t0: number, t1: number, set = 0): SbFace {
  const F = sbFace(K.b, K.s, { ...K.R, a0: K.R.a0 + t0, a1: K.R.a0 + t1, n0: K.R.n0 + set }, 0); F.c0 = F.c0 && t0 < 0.01; F.c1 = F.c1 && t1 > K.w - 0.01; return F;
}
export const oahClip = (F: SbFace, y: number, o: number) => Math.min(o, y >= SB_LOW ? F.high : Math.max(0.03, F.low - 0.01));
// A free-standing piece over t0..t1, from o0 out to o1. `parts`: "f" front, "b" back, "l" and "r" its ends ("e" both), "t" top, "u" underside.
// Those in `far` stay afar. It keeps inside the lot at a neighbour's end, and off the pavement below SB_LOW.
export function oahBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, parts = "fet", far = "f") {
  o1 = oahClip(F, y0, o1); if (F.which === 0) { t0 = Math.max(0.013, t0); t1 = Math.min(F.L - 0.013, t1); } if (t1 - t0 < 0.02 || y1 - y0 < 0.01 || o1 - o0 < 0.01) return;
  const put = (p: string) => {
    if (p === "f") sbQ(F, t0, t1, o1, y0, y1, c); else if (p === "b") sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.92));
    else if (p === "l") sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); else if (p === "r") sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c);
    else sbFlat(F, t0, t1, o0, o1, p === "t" ? y1 : y0, p === "t" ? c : shade(c, 0.82), p === "t" ? 1 : -1);
  };
  const all = [...parts.replace("e", "lr")], keep = far.replace("e", "lr"); for (const p of all) if (keep.includes(p)) put(p);
  const m = F.s.mark(); for (const p of all) if (!keep.includes(p)) put(p); F.s.fineFrom(m);
}
// A flat roof between walls whose tops are at y: a little inside their planes and under their tops, so that no edge of it shows along a wall.
export const oahLid = (F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, c: number) => { sbFlat(F, t0, t1, o0, o1, y - 0.004, c); };   // (a hair under the walls' tops, so that its edge draws no line along them)
// A solid box over R, whose own walls show, with a flat top in `lid` (none: left open, under a roof). A box that stands on the ground has no windows on a side
// inside the lot, where the next box may stand against it, and a box too low for windows has none.
export function oahBody(K: OahKit, R: SbRect, y0: number, y1: number, c: number, lid: number | null = null, floors = 1, win: number = K.b.year < 1946 ? FACADE.RESIDENTIAL : OAH_SIDE) {
  const plain: number[] = []; if (y0 < SB_G + 0.1) { if (R.a0 > K.b.a0 + 0.05) plain.push(1); if (R.a1 < K.b.a1 - 0.05) plain.push(2); }
  sbBody(K.b, K.s, R, y0, y1, c, plain, 0, y1 - y0 < 1 ? -1 : win, floors); if (lid !== null) { const F = sbFace(K.b, K.s, R, 0); oahLid(F, 0, F.L, R.n0 - R.n1, 0, y1, lid); }
}
// A window in a painted frame, with a round head (`round`), shutters in `sh`, a sill, or a timber over it in `lintel`.
interface OahWin { crop?: SbCrop; fr?: number; round?: boolean; sh?: number; lintel?: number; o?: number; far?: boolean }
export function oahWin(K: OahKit, F: SbFace, t: number, y: number, w: number, h: number, q: OahWin = {}) {
  const a = t - w / 2, z = t + w / 2, o = q.o ?? 0, fr = q.fr ?? K.white, n = 6, fan = (r: number, e: number, c: number) => { for (let i = 1; i < n; i++) { const p = (j: number) => [t - Math.cos(Math.PI * j / n) * r, e, y + h + Math.sin(Math.PI * j / n) * r] as const; sbTri(F, [t, e, y + h], p(i - 1), p(i), [0, 1, 0], c); if (i === n - 1) sbTri(F, [t, e, y + h], p(i), p(n), [0, 1, 0], c); } };
  sbPic(F, a, z, o + 0.028, y, y + h, q.crop ?? SB_CASE, 0xffffff, K.cell++, Math.floor(y / 2.7)); if (q.round) fan(w / 2, o + 0.028, OAH_DARK);
  kitFine(K, () => {
    sbQ(F, a - 0.1, z + 0.1, o + 0.014, y - 0.1, y + h + (q.round ? 0 : 0.1), fr); if (q.round) fan(w / 2 + 0.1, o + 0.014, fr);
    if (q.sh !== undefined) for (const e of [a - 0.12 - w * 0.4, z + 0.12]) if (e > 0.02 && e + w * 0.4 < F.L - 0.02) sbQ(F, e, e + w * 0.4, o + 0.03, y - 0.05, y + h + 0.05, q.sh);
    if (q.lintel !== undefined) oahBox(F, a - 0.25, z + 0.25, y + h + 0.1, y + h + 0.3, 0, o + 0.05, q.lintel, "fu");
  });
}
// The windows of a side on a street, `n0` m from its front end on: wide low ones with a panel of stone or pierced blocks between (modern), or small ones in painted frames.
export function oahSides(K: OahKit, y1: number, start: number | ((q: number) => number), kind: "wide" | "small" | "round", fr: number, floors = 1, fh = 3) {
  for (const q of K.fr) if (q) {
    const from = typeof start === "number" ? start : start(q), S = sbFace(K.b, K.s, K.R, q), n = sbRound((S.L - from - 0.6) / (kind === "wide" ? 4 : 3), 2), p = (S.L - from - 0.6) / n;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const m = from + p * (i + 0.5), y = SB_G + f * fh; if (y + 2.6 > y1 + 0.3) continue;
      if (kind === "wide") { if (!f && i === 1 && K.b.year < 1975) { const e = K.s.mark(); oacBreeze(S, m - p * 0.4, m + p * 0.4, SB_G + 0.05, Math.min(y1 - 0.15, y + 2.7), 0.015, K.white, shade(K.b.wall, 0.62), K.Mi(96, 3), 0.75); K.s.fineFrom(e + 6); } else { sbPic(S, m - p * 0.36, m + p * 0.36, 0.028, y + (i ? 1.2 : 0.4), y + 2.5, SB_TWO, 0xffffff, K.cell++, f); kitFine(K, () => sbQ(S, m - p * 0.36 - 0.1, m + p * 0.36 + 0.1, 0.014, y + (i ? 1.1 : 0.3), y + 2.6, fr)); } }
      else oahWin(K, S, m, y + (f ? 0.8 : 1), kind === "round" ? 1.1 : 0.95, 1.25, { fr, round: kind === "round" && !f });
    }
  }
}
// The entrance: its door, and a path to it.
export function oahEntry(K: OahKit, wall: number, frame: number, head: 0 | 1 | 2 = 0) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, 0xe6dac6, 0.6);
  if (!E) { sbEntry(b, F, K.door, "plain", SB_G + 3); return; }
  if (!K.D) { drawEntry(s, b, { stone, wood: frame, wall: shade(wall, 0.86), head, headC: K.white }); s.fineFrom(m + 30); return; }
  lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
  kitFine(K, () => sbFlat(F, K.door - E.lane, K.door + E.lane, 0.002, b.n0 - 0.05, SB_G + 0.022, stone));
}
// A dry garden before the front: a few plants and boulders, clear of the way in and of the stretches in `not`.
export function oahGarden(K: OahKit, n: number, not: readonly (readonly [number, number])[] = [], tall = true) {
  const { b, s, M } = K, deep = b.n0; if (deep < 1.1) return; const l = (K.E?.lane ?? 0.8) + 0.2;
  kitFine(K, () => { let room = 100; for (let i = 0; i < n; i++) {   // (`room`: triangles left for it)
    const t = K.w * (i + 0.2 + 0.6 * M(60 + i)) / n, k = [0, 4, 3, 1, 2, 0, 4][Math.floor(M(70 + i) * 7)], kind = k === 2 && room < 50 || k === 3 && room < 40 ? 0 : k, h = kind === 2 ? (tall ? 2.2 + M(80 + i) : 1.1) : kind === 4 ? 0.7 : 0.75 + 0.35 * M(80 + i), r = kind === 2 ? h * 0.28 : h * 0.95, at = r + 0.05 + (deep - 2 * r - 0.1) * M(90 + i);
    if (Math.abs(t - K.door) < l + r || t < r || t > K.w - r || deep < 2 * r + 0.1 || not.some(([a, z]) => t > a - r && t < z + r)) continue; oacPlant(b, s, b.a0 + t, at, SB_G, h, kind, b.model + i); room -= [7, 20, 50, 40, 20][kind]; if (room < 0) return;
  } });
}
export const OAS_CREAM = 0xffe2b0;
export const OAS_LAMP = -2;   // (facade.ts, aux.z: a face that shines in its own colour after dark, and one that is a warm lamp)
export type OasLine = [number, number][];   // [along the front, height] from left to right
export interface OasKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; L: number; d: number; fr: number[]; E: Entry | null; cell: number;
  t: number;       // the door's middle on the front
  k0: number; k1: number;   // the stretch of the front the entrance takes
  D: number;       // how deep the covered way is, or 0
  right: boolean;  // whether the longer stretch of front lies to the right of the door
  line: number | null;   // the colour its roof's edge shines in after dark, or null
  glow: boolean;         // whether lamps wash the underside of its roof or canopy
  hi: number; wood: number; stone: number; tile: number; lid: number;   // the pale trim, and the colours of its timber, its rough stone, its roof tiles and its flat roofs
}

// ---- pieces --------------------------------------------------------------------------------------------
// What fn draws in plain colour shines after dark (`tag`), all but its first `skip` vertices, or stays as it is without a tag. (The kits' triangles
// do not carry the batch's own tag, so the vertices are tagged once they are written.)
export function oasLit(s: Batch, tag: number | null, fn: () => void, skip = 0) {
  const m = s.mark() + skip; fn(); const A = tag === null ? null : s.view().aux; if (A) for (let i = m; i < s.mark(); i++) if (A[i * 3 + 2] === -1) A[i * 3 + 2] = tag!;
}
// A bar `out` proud of `back`, of which only the front and the top stay afar. `rear` draws its back, for one that rises over the roof behind it. It turns a street corner, and its ends stay inside the lot elsewhere.
export function oasBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, far = true, line: number | null = null, glow = false, rear = back < 0, other?: number) {
  const m = F.s.mark(); out = shopOutSome(F, y0, out); if (out - back < 0.01) return;
  // (Round a corner the front's bar stops a hair short of the side's front, which covers its end, and the side's has no end there.)
  // (`other` is how far the bar round the corner stands out, where that differs. A front's bar hangs no further over the side street than anything else.)
  const past = F.which ? Math.max(out, other ?? 0) : out, turn = Math.min(other ?? out, SB_OVER - 0.02) - 0.014, e0 = !(F.which && F.c0 && t0 < 0.02), e1 = !(F.which && F.c1 && t1 > F.L - 0.02);
  if (t0 < 0.02) t0 = F.c0 ? (F.which ? -past : -turn) : 0.015; if (t1 > F.L - 0.02) t1 = F.c1 ? F.L + (F.which ? past : turn) : F.L - 0.015;
  sbQ(F, t0, t1, out, y0, y1, line ?? c, line === null ? -1 : KIT_SHINE); if (out - back > 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 0.98)); if (glow) oasLit(F.s, OAS_LAMP, () => sbFlat(F, t0, t1, back, out, y0, OAS_CREAM, -1)); const n = far ? F.s.mark() : m;
  if (out - back <= 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 1.02)); if (!glow) sbFlat(F, t0, t1, back, out, y0, shade(c, 0.74), -1);
  if (e0) sbWall(F, t0, back, t0, out, -1, 0, y0, y1, shade(c, 0.95)); if (e1) sbWall(F, t1, back, t1, out, 1, 0, y0, y1, shade(c, 0.95)); if (rear) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.9)); F.s.fineFrom(n);
}
// A skin of boards or of stone.
export const oasBoards = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) => sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
export const oasRock = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) => { const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0.06, 0.86, y0 / 3.4, (y1 - y0) / 3.4); };
export function oasSkin(K: OasKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, o = 0) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  if (K.b.mat === "wood") oasBoards(F, t0, t1, y0, y1, o, c); else if (K.b.mat === "stone") oasRock(F, t0, t1, y0, y1, o, c); else sbQ(F, t0, t1, o, y0, y1, c);
}
// One sheet of glass, its lights about `every` m wide.
export const oasGlass = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, cell: number, every = 2.2) => sbQ(F, t0, t1, o, y0, y1, 0xffffff, SB_GLASS[0], cell, Math.max(1, Math.round((t1 - t0) / every)), 1 - 104 / 128, 104 / 128);

// ---- roofs -----------------------------------------------------------------------------------------------
export type OasShape = "flat" | "tilt" | "butterfly" | "gable" | "folds" | "vaults" | "arc" | "swoop" | "wave" | "wings" | "tent" | "saw";
// The line of a roof from t0 to t1 between y and y + rise: `n` folds, vaults, waves or teeth.
export function oasShape(kind: OasShape, t0: number, t1: number, y: number, rise: number, n = 1, flip = false, at = 0.5): OasLine {
  const W = t1 - t0, run = (m: number, f: (u: number) => number): OasLine => Array.from({ length: m + 1 }, (_, i) => { const u = i / m; return [t0 + W * u, y + rise * f(flip ? 1 - u : u)]; }), knee = flip ? 1 - at : at;
  switch (kind) {
    case "flat": return [[t0, y], [t1, y]];
    case "tilt": return run(1, (u) => u);
    case "butterfly": return [[t0, y + rise * (flip ? 0.6 : 1)], [t0 + W * knee, y], [t1, y + rise * (flip ? 1 : 0.6)]];
    case "gable": return [[t0, y], [t0 + W * knee, y + rise], [t1, y]];
    case "folds": return oacFolds(t0, t1, y, rise, n);
    case "vaults": return Array.from({ length: n }, (_, i) => oacArc(t0 + W * i / n, t0 + W * (i + 1) / n, y, rise, n > 3 ? 4 : 6).slice(i ? 1 : 0)).flat();
    case "arc": return oacArc(t0, t1, y, rise, 8);
    case "swoop": return run(7, (u) => u ** 2.4);
    case "wave": return run(n * 6, (u) => 0.5 - 0.5 * Math.cos(u * n * 2 * Math.PI + 0.5));
    case "wings": return run(8, (u) => Math.abs(u - knee) ** 1.7 / Math.max(knee, 1 - knee) ** 1.7);
    case "tent": return run(8, (u) => (1 - Math.abs(2 * u - 1)) ** 1.7);
    case "saw": return Array.from({ length: n }, (_, i): OasLine => { const a = t0 + W * i / n, z = t0 + W * (i + 1) / n - 0.03; return flip ? [[a, y + rise], [z, y]] : [[a, y], [z, y + rise]]; }).flat();
  }
}

// ---- storeys -----------------------------------------------------------------------------------------------
export type OasFill = "shop" | "old" | "glass" | "window" | "deep" | "roll" | "slide" | "wall";
export function oasFill(K: OasKit, F: SbFace, fill: OasFill, t0: number, t1: number, y0: number, yh: number, o: number, c: number, i: number) {
  const { b, cell, hi } = K, m = (t0 + t1) / 2, w = t1 - t0;
  if (fill === "shop") sbPic(F, t0, t1, o, y0, yh, sbShopGlass(b.shop + (i >> 1)), 0xffffff, cell + i);
  else if (fill === "old") sbPic(F, t0, t1, o, y0, yh, sbOldShop(b.shop + i), lerpColor(hi, b.accent, 0.25), cell + i);
  else if (fill === "glass") oasGlass(F, t0, t1, y0, yh, o, cell + i);
  else if (fill === "slide" || fill === "roll") {   // a big door of boards on a rail, or one that rolls up
    sbQ(F, t0, t1, o, y0, yh, fill === "slide" ? (i % 2 ? shade(b.accent, 0.9) : b.accent) : lerpColor(b.accent, hi, i % 2 ? 0.55 : 0.15));
    kitFine(F, () => { const C = shade(b.accent, 0.72); if (fill === "roll") for (let y = y0 + 0.5; y < yh - 0.2; y += 0.55) sbQ(F, t0, t1, o + 0.012, y, y + 0.07, lerpColor(C, hi, 0.2)); else { sbQ(F, m - 0.04, m + 0.04, o + 0.012, y0, yh, C); for (const [a, z] of [[t0, m], [m, t1]]) sbSlope(F, [a + 0.05, o + 0.012, y0 + 0.1], [a + 0.2, o + 0.012, y0 + 0.1], [z - 0.05, o + 0.012, yh - 0.1], [z - 0.2, o + 0.012, yh - 0.1], [0, 1, 0], C); } });
  } else {
    sbQ(F, t0, t1, o, y0, yh, c); if (fill === "wall" || w < 0.9) return;
    const h = Math.min(w / 2 - 0.15, fill === "deep" ? 0.62 : 1.3), a = y0 + (fill === "deep" ? 1.05 : 0.85), z = Math.min(yh - 0.2, y0 + 2.6);
    sbQ(F, m - h - 0.12, m + h + 0.12, o + 0.012, a - 0.12, z + 0.12, fill === "deep" ? b.accent : hi); sbPic(F, m - h, m + h, o + 0.024, a, z, fill === "deep" ? SB_CASE : SB_TWO, 0xffffff, cell + i);
  }
}
export type OasPost = "pier" | "timber" | "slim" | "flare" | "round";
// A post under a beam or an arch, from y0 to y1 with its front at `o`.
export function oasPost(F: SbFace, t: number, w: number, y0: number, y1: number, kind: OasPost, c: number, o = 0) {
  if (kind === "flare") {   // a stem that opens to a wide head
    const P = [[0.3, 0], [0.22, 0.4], [0.42, 0.75], [1, 1]] as const, h = y1 - y0;
    for (let i = 1; i < 4; i++) { const [a, p] = P[i - 1], [b, q] = P[i]; sbSlope(F, [t - w * a, o, y0 + h * p], [t + w * a, o, y0 + h * p], [t + w * b, o, y0 + h * q], [t - w * b, o, y0 + h * q], [0, 1, 0], c); kitFine(F, () => { for (const d of [-1, 1]) sbSlope(F, [t + d * w * a, o, y0 + h * p], [t + d * w * b, o, y0 + h * q], [t + d * w * b, o - 0.3, y0 + h * q], [t + d * w * a, o - 0.3, y0 + h * p], [d, 0, -0.5], shade(c, 0.86)); sbSlope(F, [t - w * a, o - 0.3, y0 + h * p], [t + w * a, o - 0.3, y0 + h * p], [t + w * b, o - 0.3, y0 + h * q], [t - w * b, o - 0.3, y0 + h * q], [0, -1, 0], shade(c, 0.8)); }); }
    return;
  }
  const h = w / 2, deep = kind === "pier" ? 0.36 : w; sbQ(F, t - h, t + h, o, y0, y1, c);
  kitFine(F, () => { sbWall(F, t - h, o - deep, t - h, o, -1, 0, y0, y1, shade(c, 0.92)); sbWall(F, t + h, o - deep, t + h, o, 1, 0, y0, y1, shade(c, 0.92)); sbWall(F, t - h, o - deep, t + h, o - deep, 0, -1, y0, y1, shade(c, 0.86)); if (kind === "timber") { const e = Math.min(0.55, w * 2.6); sbQ(F, t - e, t + e, o + 0.012, y1 - 0.2, y1, shade(c, 0.9)); } });
}
