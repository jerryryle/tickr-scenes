// Building types: the houses and flats of Palm Vista, a low desert resort of roofs (docs/long-day-histories.md, tools/streethistory.ts).
//
// They are put together from the faces and boxes of streetblocks.ts and the bent roofs, pierced blocks, stone and plants of streetoasis.ts. A front is cut into
// **bays** (OahBay), each a box of its own that stands on the front line or some way behind it, filled with glass, stone, pierced blocks or a carport.
// The entrance's bay is one of them. Over the bays lies the roof, which is one thin sheet or a few, and the wall under a bent roof is filled up to it (oahFill).
//
// A building whose entrance is a recess (streetdoors.ts) has that bay standing back by the recess's depth, under the roof or a porch on the front line.
//
// What stays past Batch.fineFrom's distance is the boxes, the glass, the stone, the screens without their holes, and the whole roof.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import { oacArc, oacBreeze, oacFolds, oacPlant, oacPlate, oacStone } from "./streetoasis.ts";
import { SB_CASE, SB_G, SB_GLASS, SB_GLASS4, SB_LOW, SB_OVER, SB_TILE, SB_TWO, sbArch, sbBody, sbEntry, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbPic, sbPlain, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";

const OAH_DARK = 0x35506a, OAH_FRENCH: SbCrop = [FACADE.VICT_GRAND, 46, 28, 86, 102];
const OAH_SIDE = sbVar(FACADE.PUNCHED, 2);   // the windows of a modern side on a gap and of a back
type OahLine = readonly (readonly [t: number, y: number])[];

interface OahKit {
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
const oahLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
function oahStart(b: Building, s: Batch, rnd: Rand): OahKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), door = b.door - b.a0, k = E?.keep ?? [b.door - 0.8, b.door + 0.8], red = (b.roof >> 16 & 255) - (b.roof & 255) > 70;
  const pale = (c: number, k: number) => (oahLum(c) > 0.72 ? c : lerpColor(c, 0xfbf7ec, k));
  return { b, s, M, Mi, R, F, w: F.L, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), E, door, D: E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, k0: k[0] - b.a0, k1: k[1] - b.a0, ky: E ? E.top + 0.57 : SB_G + 3.03, left: door > F.L / 2,
    white: lerpColor(pale(b.trim, 0.8), 0xfdfaf2, 0.6), top: red ? lerpColor(b.wall, 0xfbf7ec, 0.75) : pale(b.roof, 0.65), stone: b.mat === "stone" ? b.wall : lerpColor(b.wall, [0xb98a64, 0xc79a78, 0xa98468][Mi(97, 3)], 0.72), wood: lerpColor(b.trim, 0x8a5c3a, oahLum(b.trim) > 0.6 ? 0.85 : 0.4), clay: red ? b.roof : lerpColor(b.roof, SB_TILE, 0.85) };
}

// ---- after dark (facade.ts, aux.z) --------------------------------------------------------------------
// A face with OAH_NEON for its tile shines in its own colour after dark, and one with OAH_LAMP is a warm lamp then.
const OAH_NEON = -6, OAH_LAMP = -2, OAH_CREAM = 0xffe2b0, OAH_NEONS = [0xf2583c, 0x10a3a6, 0xf8c42c, 0xff7f9f, 0x4fb4ea];
// sbSlope and sbTri with such a tag (none: -1).
function oahLitTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag: number) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), R = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const oahLit = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag: number) => { oahLitTri(F, p, q, r, h, c, tag); oahLitTri(F, p, r, v, h, c, tag); };
// A lantern either side of the door, or at one side.
function oahLamps(K: OahKit, both: boolean) {
  const G = sbFace(K.b, K.s, { ...K.R, n0: K.R.n0 + K.D }, 0); oahFine(K, () => { for (const [i, t] of [K.k0 - 0.18, K.k1 + 0.18].entries()) if ((both || i === (K.left ? 0 : 1)) && t > 0.2 && t < K.w - 0.2) { sbQ(G, t - 0.12, t + 0.12, 0.045, SB_G + 1.8, SB_G + 2.2, OAH_CREAM, OAH_LAMP); sbQ(G, t - 0.15, t + 0.15, 0.045, SB_G + 2.2, SB_G + 2.27, K.wood); } });
}

// ---- pieces ------------------------------------------------------------------------------------------
const oahFine = (K: OahKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const oahIn = (R: SbRect, n0: number, a0 = 0, a1 = 0, n1 = 0): SbRect => ({ a0: R.a0 + a0, a1: R.a1 - a1, n0: R.n0 + n0, n1: R.n1 - n1 });
// The face of the stretch t0..t1 of the front, `set` m behind the front line. Its own t starts at t0.
function oahFace(K: OahKit, t0: number, t1: number, set = 0): SbFace {
  const F = sbFace(K.b, K.s, { ...K.R, a0: K.R.a0 + t0, a1: K.R.a0 + t1, n0: K.R.n0 + set }, 0); F.c0 = F.c0 && t0 < 0.01; F.c1 = F.c1 && t1 > K.w - 0.01; return F;
}
const oahClip = (F: SbFace, y: number, o: number) => Math.min(o, y >= SB_LOW ? F.high : Math.max(0.03, F.low - 0.01));
// A free-standing piece over t0..t1, from o0 out to o1. `parts`: "f" front, "b" back, "l" and "r" its ends ("e" both), "t" top, "u" underside.
// Those in `far` stay afar. It keeps inside the lot at a neighbour's end, and off the pavement below SB_LOW.
function oahBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, parts = "fet", far = "f") {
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
const oahLid = (F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, c: number) => { sbFlat(F, t0, t1, o0, o1, y - 0.004, c); };   // (a hair under the walls' tops, so that its edge draws no line along them)
// A solid box over R, whose own walls show, with a flat top in `lid` (none: left open, under a roof). A box that stands on the ground has no windows on a side
// inside the lot, where the next box may stand against it, and a box too low for windows has none.
function oahBody(K: OahKit, R: SbRect, y0: number, y1: number, c: number, lid: number | null = null, floors = 1, win: number = K.b.year < 1946 ? FACADE.RESIDENTIAL : OAH_SIDE) {
  const plain: number[] = []; if (y0 < SB_G + 0.1) { if (R.a0 > K.b.a0 + 0.05) plain.push(1); if (R.a1 < K.b.a1 - 0.05) plain.push(2); }
  sbBody(K.b, K.s, R, y0, y1, c, plain, 0, y1 - y0 < 1 ? -1 : win, floors); if (lid !== null) { const F = sbFace(K.b, K.s, R, 0); oahLid(F, 0, F.L, R.n0 - R.n1, 0, y1, lid); }
}
// A skin of a wall's tile (stone, or boards) on t0..t1.
const oahSkin = (F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, o = 0.014) => sbQ(F, t0, t1, o, y0, y1, c, sbPlain("stone"), 0, Math.max(1, Math.round((t1 - t0) / 3.4)), 0, (y1 - y0) / 3.2);
// The same on the entrance's bay, whose face starts at t0 of the front: round the door's stretch of it.
function oahDoorSkin(K: OahKit, F: SbFace, t0: number, y1: number, c: number) {
  const a = K.k0 - t0, z = K.k1 - t0, L = F.L - 0.012; if (a > 0.05) oahSkin(F, 0.012, a, SB_G, y1, c); if (L - z > 0.05) oahSkin(F, z, L, SB_G, y1, c); if (y1 - K.ky > 0.05) oahSkin(F, Math.max(0.012, a), Math.min(L, z), K.ky, y1, c);
}
// A wall of glass, `n` lights across, and its pale bars.
function oahGlass(K: OahKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c = K.white, pitch = 1.5, warm = false) {
  const n = sbRound((t1 - t0) / pitch, 1); if (warm) sbQ(F, t0, t1, o, y0, y1, OAH_DARK, OAH_LAMP); else sbQ(F, t0, t1, o, y0, y1, 0xffffff, (K.b.model & 1 ? SB_GLASS4 : SB_GLASS)[0], K.cell++, Math.max(1, n >> 1), 24 / 128, 104 / 128);
  oahFine(K, () => { for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, Math.max(t0, t - 0.05), Math.min(t1, t + 0.05), o + 0.014, y0, y1, c); } });
}
// A window in a painted frame, with a round head (`round`), shutters in `sh`, a sill, or a timber over it in `lintel`.
interface OahWin { crop?: SbCrop; fr?: number; round?: boolean; sh?: number; lintel?: number; o?: number; far?: boolean }
function oahWin(K: OahKit, F: SbFace, t: number, y: number, w: number, h: number, q: OahWin = {}) {
  const a = t - w / 2, z = t + w / 2, o = q.o ?? 0, fr = q.fr ?? K.white, n = 6, fan = (r: number, e: number, c: number) => { for (let i = 1; i < n; i++) { const p = (j: number) => [t - Math.cos(Math.PI * j / n) * r, e, y + h + Math.sin(Math.PI * j / n) * r] as const; sbTri(F, [t, e, y + h], p(i - 1), p(i), [0, 1, 0], c); if (i === n - 1) sbTri(F, [t, e, y + h], p(i), p(n), [0, 1, 0], c); } };
  sbPic(F, a, z, o + 0.028, y, y + h, q.crop ?? SB_CASE, 0xffffff, K.cell++, Math.floor(y / 2.7)); if (q.round) fan(w / 2, o + 0.028, OAH_DARK);
  oahFine(K, () => {
    sbQ(F, a - 0.1, z + 0.1, o + 0.014, y - 0.1, y + h + (q.round ? 0 : 0.1), fr); if (q.round) fan(w / 2 + 0.1, o + 0.014, fr);
    if (q.sh !== undefined) for (const e of [a - 0.12 - w * 0.4, z + 0.12]) if (e > 0.02 && e + w * 0.4 < F.L - 0.02) sbQ(F, e, e + w * 0.4, o + 0.03, y - 0.05, y + h + 0.05, q.sh);
    if (q.lintel !== undefined) oahBox(F, a - 0.25, z + 0.25, y + h + 0.1, y + h + 0.3, 0, o + 0.05, q.lintel, "fu");
  });
}
// The windows of a side on a street, `n0` m from its front end on: wide low ones with a panel of stone or pierced blocks between (modern), or small ones in painted frames.
function oahSides(K: OahKit, y1: number, start: number | ((q: number) => number), kind: "wide" | "small" | "round", fr: number, floors = 1, fh = 3) {
  for (const q of K.fr) if (q) {
    const from = typeof start === "number" ? start : start(q), S = sbFace(K.b, K.s, K.R, q), n = sbRound((S.L - from - 0.6) / (kind === "wide" ? 4 : 3), 2), p = (S.L - from - 0.6) / n;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const m = from + p * (i + 0.5), y = SB_G + f * fh; if (y + 2.6 > y1 + 0.3) continue;
      if (kind === "wide") { if (!f && i === 1 && K.b.year < 1975) { const e = K.s.mark(); oacBreeze(S, m - p * 0.4, m + p * 0.4, SB_G + 0.05, Math.min(y1 - 0.15, y + 2.7), 0.015, K.white, shade(K.b.wall, 0.62), K.Mi(96, 3), 0.75); K.s.fineFrom(e + 6); } else { sbPic(S, m - p * 0.36, m + p * 0.36, 0.028, y + (i ? 1.2 : 0.4), y + 2.5, SB_TWO, 0xffffff, K.cell++, f); oahFine(K, () => sbQ(S, m - p * 0.36 - 0.1, m + p * 0.36 + 0.1, 0.014, y + (i ? 1.1 : 0.3), y + 2.6, fr)); } }
      else oahWin(K, S, m, y + (f ? 0.8 : 1), kind === "round" ? 1.1 : 0.95, 1.25, { fr, round: kind === "round" && !f });
    }
  }
}
// The entrance: its door, and a path to it.
function oahEntry(K: OahKit, wall: number, frame: number, head: 0 | 1 | 2 = 0) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, 0xe6dac6, 0.6);
  if (!E) { sbEntry(b, F, K.door, "plain", SB_G + 3); return; }
  if (!K.D) { drawEntry(s, b, { stone, wood: frame, wall: shade(wall, 0.86), head, headC: K.white }); s.fineFrom(m + 30); return; }
  lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
  oahFine(K, () => sbFlat(F, K.door - E.lane, K.door + E.lane, 0.002, b.n0 - 0.05, SB_G + 0.022, stone));
}
// Where posts stand over t0..t1, about `pitch` apart and `pw` wide: one at each end, and none in the way in to the door.
function oahPosts(K: OahKit, t0: number, t1: number, pitch: number, pw: number): [number, number][] {
  const g = (K.E?.lane ?? 0.9) + 0.23 + pw / 2, n = sbRound((t1 - t0 - pw) / pitch, 1), out: [number, number][] = []; let last = -9;
  for (let i = 0; i <= n; i++) {
    let m = t0 + pw / 2 + (t1 - t0 - pw) * i / n; if (Math.abs(m - K.door) < g) m = i === 0 || (i < n && m < K.door) ? K.door - g : K.door + g;
    if (m < t0 + pw / 2 - 0.001 || m > t1 - pw / 2 + 0.001 || m - last < pw + 0.5) continue; out.push([m - pw / 2, m + pw / 2]); last = m;
  }
  return out;
}
// A cut across the front near `u` of its width, clear of the entrance.
function oahCut(K: OahKit, u: number, room = 0.2) {
  const t = K.w * u, a = K.k0 - room, z = K.k1 + room; return t <= a || t >= z ? t : t < K.door && a > 1.4 || K.w - z < 1.4 ? a : z;
}

// The front's bays, from left to right. `kind` is what fills one.
type OahKind = "glass" | "stone" | "breeze" | "wall" | "strip" | "boards" | "car" | "door";
interface OahBay { t0: number; t1: number; set: number; kind: OahKind }
// The entrance's bay, and what `pick` gives for the runs beside it: `big` for the wider run, which is cut in two where it is long.
function oahBays(K: OahKit, big: readonly [OahKind, number][], small: readonly [OahKind, number][], cut = 0.5, room = 0.25): OahBay[] {
  let a = K.k0 - room, z = K.k1 + room; if (a < 1.1) a = 0; if (K.w - z < 1.1) z = K.w;
  const out: OahBay[] = [], run = (t0: number, t1: number, set: readonly [OahKind, number][], out0: boolean) => {   // (`out0`: its outer end is at t0)
    const L = t1 - t0; if (L < 0.02) return; const n = L > 5.4 ? Math.min(2, set.length) : 1, c = n === 2 ? (out0 ? t1 - L * cut : t0 + L * cut) : 0, near = set[0], far = set[1] ?? near;
    const put = (p: number, q: number, [kind, s]: readonly [OahKind, number]) => { if (kind === "car" && q - p < 2.7) { kind = "wall"; s = 0; } out.push({ t0: p, t1: q, set: s, kind }); };
    if (n === 1) put(t0, t1, near); else if (out0) { put(t0, c, far); put(c, t1, near); } else { put(t0, c, near); put(c, t1, far); }
  };
  run(0, a, K.left ? big : small, true); out.push({ t0: a, t1: z, set: K.D, kind: "door" }); run(z, K.w, K.left ? small : big, false); return out;
}
// The bays' boxes up to y1, and their fronts. `c` is the walls' colour, and `dc` the entrance's bay's.
function oahDrawBays(K: OahKit, bays: readonly OahBay[], y1: number, c: number, dc = c, o: { hole?: number; holes?: number; frame?: number; lid?: number | null; stone?: boolean } = {}) {
  const { s } = K, fr = o.frame ?? K.white;
  for (const B of bays) {
    const st = B.kind === "stone", col = st ? K.stone : B.kind === "door" ? dc : B.kind === "car" ? shade(c, 0.86) : c; oahBody(K, oahIn(K.R, B.set, B.t0, K.w - B.t1), SB_G, y1, col);
    if (o.lid !== undefined && o.lid !== null) oahLid(K.F, B.t0, B.t1, -K.d, -B.set, y1, o.lid);
    const G = oahFace(K, B.t0, B.t1, B.set), L = G.L;
    if (st) oahSkin(G, 0.012, L - 0.012, SB_G, y1, K.stone);
    else if (B.kind === "door") { if (o.stone) oahDoorSkin(K, G, B.t0, y1, dc); }
    else if (B.kind === "glass") oahGlass(K, G, 0.1, L - 0.1, 0.02, SB_G + 0.08, y1 - 0.12, fr);
    else if (B.kind === "strip") { sbPic(G, 0.25, L - 0.25, 0.028, y1 - 1.1, y1 - 0.2, SB_TWO, 0xffffff, K.cell++); oahFine(K, () => sbQ(G, 0.15, L - 0.15, 0.014, y1 - 1.2, y1 - 0.1, fr)); }
    else if (B.kind === "wall") { const ww = Math.min(L - 0.7, 2.4); if (ww > 0.6) oahWin(K, G, L / 2, SB_G + 0.95, ww, 1.4, { crop: SB_TWO, fr }); }
    else if (B.kind === "breeze") { const m = s.mark(); oacBreeze(G, 0.02, L - 0.02, SB_G + 0.02, y1 - 0.02, 0.02, K.white, o.hole ?? shade(K.b.wall, 0.66), o.holes ?? K.Mi(96, 3), 0.72); s.fineFrom(m + 6); }
    else if (B.kind === "boards") oahFine(K, () => { const n = sbRound(L / 0.42, 3); for (let i = 1; i < n; i++) sbQ(G, L * i / n - 0.03, L * i / n + 0.03, 0.014, SB_G, y1, shade(c, 0.84)); });
    else if (B.kind === "car") {
      sbQ(G, 0.02, L - 0.02, 0.014, SB_G, y1, shade(c, 0.66)); oahFine(K, () => { const e = B.t0 < 0.1 ? 0.2 : L - 1.2; sbQ(G, e, e + 1, 0.03, SB_G, SB_G + 2.1, K.b.accent); sbFlat(oahFace(K, B.t0, B.t1), 0.05, L - 0.05, -B.set, K.b.n0 - 0.05, SB_G + 0.02, 0xcfc4b2); });
      for (const e of B.t0 < 0.1 ? [0.06] : B.t1 > K.w - 0.1 ? [L - 0.2] : []) oahBox(oahFace(K, B.t0, B.t1), e, e + 0.14, SB_G, y1, -0.2, -0.06, K.white, "fe");
    }
  }
}
// The wall between the bays' flat top y0 and a bent roof's underside: in front at `o`, at both sides and at the back. Glass (`c` left out) has pale bars.
function oahFill(K: OahKit, line: OahLine, y0: number, o: number, c?: number, th = 0.02, line2: OahLine = line) {
  // (Where it stands behind the bays' own walls it starts a little under their top.)
  const { F, d } = K, low = y0 - 0.04, col = c ?? OAH_DARK; if (o < -0.02) o -= 0.004;   // (a hair behind a bay that is set back as far as the fill)
  const wall = (P: OahLine, e: number, h: number, q: number, yb: number, tag = -1) => {
    for (let i = 1; i < P.length; i++) { const [a, p] = P[i - 1], [z, r] = P[i], u = Math.max(y0, p + th), v = Math.max(y0, r + th); if (u > y0 + 0.01) oahLitTri(F, [a, e, yb], [z, e, v], [a, e, u], [0, h, 0], q, tag); if (v > y0 + 0.01) oahLitTri(F, [a, e, yb], [z, e, yb], [z, e, v], [0, h, 0], q, tag); }
  };
  wall(line, o, 1, col, o < -0.02 ? low : y0, K.warm && c === undefined ? OAH_LAMP : -1); const side = c ?? K.b.wall;
  const at = (t: number) => { for (let i = 1; i < line.length; i++) if (t <= line[i][0]) { const [a, p] = line[i - 1], [z, r] = line[i]; return p + (r - p) * (t - a) / (z - a); } return line[line.length - 1][1]; }, n = sbRound(K.w / 1.6, 3, 16);
  if (c === undefined && !K.warm) {   // the panes that a lit room shows in: the largest upright ones that fit under the roof
    const pane = (a: number, z: number, y: number) => { if (z - a > 0.5 && y - y0 > 0.4) sbPic(F, a, z, o + 0.014, y0, y, K.b.model & 1 ? SB_GLASS4 : SB_GLASS, 0xffffff, K.cell++); };
    let from = 0; for (let i = 1; i < line.length; i++) {   // (Each rise and fall of the roof is one of its own.)
      if (i < line.length - 1 && !(line[i][1] <= line[i - 1][1] && line[i][1] < line[i + 1][1])) continue;
      const P = line.slice(from, i + 1), a = Math.max(0.05, P[0][0]), z = Math.min(K.w - 0.05, line[i][0]), pk = Math.max(...P.map((p) => p[1])); from = i;
      if (z - a < 5) { const y = y0 + (pk - y0) * 0.55, m = 24, S = Array.from({ length: m + 1 }, (_, j) => a + (z - a) * j / m).filter((t) => at(t) >= y); if (S.length) pane(S[0], S[S.length - 1], y); }
      else for (let j = 0; j < n; j++) { const u = Math.max(a, K.w * j / n), v = Math.min(z, K.w * (j + 1) / n); if (v > u) pane(u, v, Math.min(at(u), at(v), ...P.filter((p) => p[0] > u && p[0] < v).map((p) => p[1]))); }
    }
  }
  for (const [i, k] of [[0, -1], [line.length - 1, 1]] as const) { const [t, y] = line[i], [, y2] = line2[i], e = Math.max(0.008, Math.min(K.w - 0.008, t - k * 0.004)); if (Math.max(y, y2) > y0 + 0.03) sbSlope(F, [e, o, low], [e, -d + 0.008, low], [e, -d + 0.008, Math.max(y0, y2 + th)], [e, o, Math.max(y0, y + th)], [k, 0, 0], side); }
  oahFine(K, () => {
    wall(line2, -d + 0.008, -1, side, low);
    if (c === undefined) { for (let i = 1; i < n; i++) { const t = K.w * i / n, y = at(t); if (y > y0 + 0.25) sbQ(F, t - 0.05, t + 0.05, o + 0.028, y0, y, K.white); } sbQ(F, 0.03, K.w - 0.03, o + 0.042, y0 + 0.012, y0 + 0.13, K.white); }
  });
}
// A thin roof bent along the front, its underside at `line`, standing `out` over the front as far as it may. Its ends pass a street side by `out` too.
function oahRoof(K: OahKit, line: OahLine, out: number, th = 0.22, o: { back?: number; under?: number; top?: number; edge?: number } = {}) {
  const y = Math.min(...line.map((p) => p[1])), F = K.F, P = line.map(([t, v]): [number, number] => [t, v]);
  for (const [i, j, k] of [[0, 1, 0], [P.length - 1, P.length - 2, 1]] as const) { const e = k ? K.w - P[i][0] : P[i][0]; if (e > 0.05) continue; const inner = k ? K.R.a1 < K.b.a1 - 0.05 : K.R.a0 > K.b.a0 + 0.05, g = K.b.flank[k] === "street" && y >= SB_LOW ? Math.min(out, SB_OVER - 0.05) : inner ? 0 : -0.004, to = k ? K.w + g : -g; P[i] = [to, P[i][1] + (P[i][1] - P[j][1]) / (P[i][0] - P[j][0]) * (to - P[i][0])]; }
  if (K.neon !== undefined) { oahSheet(K, P, P, o.back ?? -K.d, out, th, o.under, o.top); return; }
  oacPlate(F, P, o.back ?? -K.d, oahClip(F, y, out), th, o.top ?? K.top, o.edge ?? K.white, o.under ?? shade(K.white, 0.86));
}
// A thin sheet whose line along the front differs from its line at the back (points at the same t), from `back` out to `out`.
function oahSheet(K: OahKit, front: OahLine, rear: OahLine, back: number, out: number, th: number, under = shade(K.white, 0.86), top = K.top) {
  const F = K.F, e = K.white, y = Math.min(...front.map((p) => p[1])); out = oahClip(F, y, out);
  for (let i = 1; i < front.length; i++) {
    const [a, p] = front[i - 1], [z, q] = front[i], r = rear[i - 1][1], v = rear[i][1];
    sbSlope(F, [a, out, p + th], [z, out, q + th], [z, back, v + th], [a, back, r + th], [0, 0, 1], top); oahLit(F, [a, out, p], [z, out, q], [z, out, q + th], [a, out, p + th], [0, 1, 0], K.neon ?? e, K.neon === undefined ? -1 : OAH_NEON);
    sbSlope(F, [a, out, p], [z, out, q], [z, back, v], [a, back, r], [0, 0, -1], under); oahFine(K, () => sbSlope(F, [a, back, r], [z, back, v], [z, back, v + th], [a, back, r + th], [0, -1, 0], e));
  }
  for (const [i, k] of [[0, -1], [front.length - 1, 1]] as const) { const [t, p] = front[i], r = rear[i][1]; oahLit(F, [t, back, r], [t, out, p], [t, out, p + th], [t, back, r + th], [k, 0, 0], K.neon ?? e, K.neon === undefined ? -1 : OAH_NEON); }
}
// A flat slab over R at y, `ov` over the front and over a side on a street.
function oahSlab(K: OahKit, R: SbRect, y: number, th: number, ov: number, c = K.white, top = K.top, side = 0) {
  const F = sbFace(K.b, K.s, R, 0), o = oahClip(F, y, ov), e = (k: 0 | 1) => { const at = k ? K.R.a1 - R.a1 : R.a0 - K.R.a0; return at > 0.05 ? Math.min(at - 0.013, side) : K.b.flank[k] === "street" && y >= SB_LOW ? Math.min(ov, SB_OVER - 0.05) : -0.004; }, a = -e(0), z = F.L + e(1), n = R.n0 - R.n1;
  const e2 = K.neon ?? c, g = K.neon === undefined ? -1 : OAH_NEON; sbFlat(F, a, z, n, o, y + th, top); sbQ(F, a, z, o, y, y + th, e2, g); sbWall(F, a, n, a, o, -1, 0, y, y + th, e2, g); sbWall(F, z, n, z, o, 1, 0, y, y + th, e2, g); sbFlat(F, a, z, n, o, y, shade(c, 0.84), -1); oahFine(K, () => sbWall(F, a, n, z, n, 0, -1, y, y + th, c));
}
// A pitched roof on R from y, h high: hipped, with its gable to the street ("gable") or its eave ("eave"), or one slope down to the street ("shed").
// `ridge` is how far back an eave roof's ridge stands, and `wall` the gables' colour. An end with a length in `into` stops against a taller part of the house,
// and its ridge runs on by that length into the roof there.
function oahPitch(K: OahKit, R: SbRect, y: number, h: number, kind: "hip" | "gable" | "eave" | "shed", ov: number, c: number, wall: number, o: { ridge?: number; tiles?: boolean; edge?: number; back?: number; into?: readonly (number | undefined)[] } = {}) {
  const { b, s } = K, F = sbFace(b, s, R, 0), W = F.L, D = R.n1 - R.n0, out = oahClip(F, y, ov), edge = o.edge ?? shade(c, 0.78), n = -D, rr = -D * (o.ridge ?? 0.5), t = 0.14;
  const e = (k: 0 | 1) => { const at = k ? K.R.a1 - R.a1 : R.a0 - K.R.a0; return at > 0.05 ? (o.into?.[k] !== undefined ? 0 : Math.min(at - 0.013, 0.35, ov)) : b.flank[k] === "street" && y >= SB_LOW ? Math.min(ov, SB_OVER - 0.05) : -0.004; }, a = -e(0), z = W + e(1), m = (a + z) / 2, y0 = y + t, yr = y0 + h;
  if (kind === "gable") {
    sbSlope(F, [a, out, y0], [m, out, yr], [m, n, yr], [a, n, y0], [-1, 0, 1], c); sbSlope(F, [z, out, y0], [m, out, yr], [m, n, yr], [z, n, y0], [1, 0, 1], c);
    sbTri(F, [0.013, 0, y], [W - 0.013, 0, y], [W / 2, 0, yr - 0.1], [0, 1, 0], wall); oahFine(K, () => { sbTri(F, [a, n, y0], [z, n, y0], [m, n, yr], [0, -1, 0], wall); sbWall(F, 0.013, n, W - 0.013, n, 0, -1, y, y0, wall); for (const [x, w, k] of [[a, 0.013, -1], [z, W - 0.013, 1]] as const) sbSlope(F, [x, 0, y0 - 0.01], [x, n, y0 - 0.01], [w, n, y], [w, 0, y], [k, 0, -0.1], shade(wall, 0.8)); });
    for (const x of [a, z]) { sbSlope(F, [x, out, y0 - 0.2], [m, out, yr - 0.2], [m, out, yr], [x, out, y0], [0, 1, 0], edge); if (out > 0.1) sbSlope(F, [x, 0, y0 - 0.2], [m, 0, yr - 0.2], [m, out, yr - 0.2], [x, out, y0 - 0.2], [x === a ? 1 : -1, 0, -1], shade(edge, 0.8)); }
  } else {
    const top = kind === "shed" ? n : rr, i = kind === "hip" ? Math.min((z - a) * 0.42, D * 0.45) : 0;
    sbSlope(F, [a, out, y0], [z, out, y0], [z - i, top, yr], [a + i, top, yr], [0, 1, 1], c); if (kind !== "shed") sbSlope(F, [a, n, y0], [z, n, y0], [z - i, top, yr], [a + i, top, yr], [0, -1, 1], c); else oahFine(K, () => sbQ({ ...F, on: -F.on, oa: -F.oa }, a, z, D, y, yr, wall));
    for (const [x, k] of [[a, -1], [z, 1]] as const) if (i) sbTri(F, [x, out, y0], [x, n, y0], [x - k * i, top, yr], [k, 0, 1], shade(c, 0.94)); else {
      sbTri(F, [x, out, y0], [x, n, y0], [x, top, yr], [k, 0, 0], wall); const run = o.into?.[k < 0 ? 0 : 1] ?? 0; if (run < 0.05) continue;
      const u = Math.min(0.75 / (out - top), 0.5), p: SbP3 = [x, out + (top - out) * u, y0 + h * u], q: SbP3 = [x + k * run, top, yr]; sbTri(F, p, [x, top, yr], q, [0, 1, 1], c); if (kind !== "shed") sbTri(F, [x, n, y0], [x, top, yr], q, [0, -1, 1], c);
    }
    sbQ(F, a, z, out, y, y0, edge); if (out > 0.1) sbFlat(F, a, z, 0, out, y, shade(edge, 0.7), -1); for (const [x, k] of [[a, -1], [z, 1]] as const) { const lap = x > -0.02 && x < W + 0.02 ? 0.03 : 0, in1 = i ? 0.006 : 0.004, w = lap ? Math.max(in1, Math.min(W - in1, x)) : x; sbWall(F, w, n, w, out, k, 0, y - lap, i ? y0 : y0 + lap / 2, i ? edge : wall); }   // (An end that is flush with the wall laps it, so that the joint does not show.)
    oahFine(K, () => { if (kind !== "shed") sbWall(F, a, n + 0.004, z, n + 0.004, 0, -1, y - 0.03, y0, shade(edge, 0.92)); if (a < -0.02) sbFlat(F, a, 0.013, n, 0, y, shade(edge, 0.7), -1); if (z > W + 0.02) sbFlat(F, W - 0.013, z, n, 0, y, shade(edge, 0.7), -1); });
    if (o.tiles) oahFine(K, () => { const q = sbRound((z - a) / 0.75, 3, 14); for (let j = 0; j < q; j++) { const u = (j + 0.5) / q, x = a + (z - a) * u, x2 = a + i + (z - a - 2 * i) * u; sbSlope(F, [x - 0.1, out, y0 + 0.012], [x + 0.1, out, y0 + 0.012], [x2 + 0.1, top, yr + 0.012], [x2 - 0.1, top, yr + 0.012], [0, 1, 1], shade(c, 0.86)); } });
  }
}
// A parapet by its outline, points (t, y) from left to right, over yb: its front at the face, `th` thick. Two points at one t are a step.
function oahCrest(K: OahKit, F: SbFace, P: OahLine, yb: number, c: number, th = 0.4) {
  const cap = shade(c, 1.07);
  for (let i = 1; i < P.length; i++) { const [a, p] = P[i - 1], [z, q] = P[i]; if (z - a > 0.01) { sbSlope(F, [a, 0, yb], [z, 0, yb], [z, 0, q], [a, 0, p], [0, 1, 0], c); sbSlope(F, [a, -th, p], [z, -th, q], [z, 0, q], [a, 0, p], [0, 0, 1], cap); } else sbWall(F, a, -th, a, 0, q > p ? -1 : 1, 0, Math.min(p, q), Math.max(p, q), cap); }
  oahFine(K, () => { for (let i = 1; i < P.length; i++) { const [a, p] = P[i - 1], [z, q] = P[i]; if (z - a > 0.01) sbSlope(F, [a, -th, yb], [z, -th, yb], [z, -th, q], [a, -th, p], [0, -1, 0], shade(c, 0.92)); } for (const [[t, y], k] of [[P[0], -1], [P[P.length - 1], 1]] as const) sbWall(F, t, -th, t, 0, k, 0, yb, y, c); });
}
// The parapets along a box's sides and back, `h` over y.
const oahRim = (K: OahKit, R: SbRect, y: number, h: number, c: number, from = 0.4) => { for (const q of [1, 2]) { const S = sbFace(K.b, K.s, R, q); sbQ(S, from, S.L, 0, y, y + h, c); sbFlat(S, from, S.L, -0.3, 0, y + h, shade(c, 1.05)); oahFine(K, () => sbWall(S, from, -0.3, S.L, -0.3, 0, -1, y, y + h, shade(c, 0.9))); } oahFine(K, () => { const S = sbFace(K.b, K.s, R, 3); sbQ(S, 0, S.L, 0, y, y + h, c); sbWall(S, 0, -0.02, S.L, -0.02, 0, -1, y, y + h, shade(c, 0.9)); }); };
// An outline over t0..t1 with its corners rounded by r, at y.
const oahSoft = (t0: number, t1: number, y: number, r: number): [number, number][] => [[t0, y - r], [t0 + r * 0.3, y - r * 0.3], [t0 + r, y], [t1 - r, y], [t1 - r * 0.3, y - r * 0.3], [t1, y - r]];
// The ends of beams through a wall at y.
const oahBeams = (K: OahKit, F: SbFace, t0: number, t1: number, y: number, c = K.wood, every = 1.1, out = 0.4) => oahFine(K, () => { const n = sbRound((t1 - t0) / every, 2); for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; oahBox(F, t - 0.09, t + 0.09, y, y + 0.18, 0, out, c, "fu"); } });
// A dry garden before the front: a few plants and boulders, clear of the way in and of the stretches in `not`.
function oahGarden(K: OahKit, n: number, not: readonly (readonly [number, number])[] = [], tall = true) {
  const { b, s, M } = K, deep = b.n0; if (deep < 1.1) return; const l = (K.E?.lane ?? 0.8) + 0.2;
  oahFine(K, () => { let room = 100; for (let i = 0; i < n; i++) {   // (`room`: triangles left for it)
    const t = K.w * (i + 0.2 + 0.6 * M(60 + i)) / n, k = [0, 4, 3, 1, 2, 0, 4][Math.floor(M(70 + i) * 7)], kind = k === 2 && room < 50 || k === 3 && room < 40 ? 0 : k, h = kind === 2 ? (tall ? 2.2 + M(80 + i) : 1.1) : kind === 4 ? 0.7 : 0.75 + 0.35 * M(80 + i), r = kind === 2 ? h * 0.28 : h * 0.95, at = r + 0.05 + (deep - 2 * r - 0.1) * M(90 + i);
    if (Math.abs(t - K.door) < l + r || t < r || t > K.w - r || deep < 2 * r + 0.1 || not.some(([a, z]) => t > a - r && t < z + r)) continue; oacPlant(b, s, b.a0 + t, at, SB_G, h, kind, b.model + i); room -= [7, 20, 50, 40, 20][kind]; if (room < 0) return;
  } });
}
const oahCars = (bays: readonly OahBay[]) => bays.filter((B) => B.kind === "car").map((B) => [B.t0, B.t1] as const);
// The back of an sbArch at 0, `dp` behind it, and the underside of its curve where the arch is thick.
const oahArchBack = (K: OahKit, F: SbFace, t0: number, t1: number, ys: number, rise: number, yt: number, dp: number, c: number, n: number) => oahFine(K, () => {
  const at = (i: number, o: number) => [(t0 + t1) / 2 - Math.cos(Math.PI * i / n) * (t1 - t0) / 2, o, ys + Math.sin(Math.PI * i / n) * rise] as const, q = shade(c, 0.92);
  for (let i = 0; i < n; i++) { const p = at(i, -dp), r = at(i + 1, -dp), g = Math.PI * (i + 0.5) / n; sbSlope(F, p, r, [r[0], -dp, yt], [p[0], -dp, yt], [0, -1, 0], q); if (dp > 0.05) sbSlope(F, p, r, at(i + 1, 0), at(i, 0), [Math.cos(g), 0, -Math.sin(g)], q); }
});
// A covered way on the front line over t0..t1, `D` deep, its beam from yh to y1: posts of wood, or arches in the wall's own colour.
function oahPorch(K: OahKit, t0: number, t1: number, D: number, yh: number, y1: number, c: number, o: { arch?: boolean; pw?: number; pitch?: number; post?: number; round?: boolean; corbel?: boolean; ceil?: number } = {}) {
  const F = K.F, pw = o.pw ?? 0.24, P = oahPosts(K, t0 + 0.013, t1 - 0.013, o.pitch ?? 2.6, pw), post = o.post ?? c;
  sbFlat(F, t0 + 0.013, t1 - 0.013, -D, 0, y1 - 0.02, o.ceil ?? shade(c, 0.7), -1); oahFine(K, () => sbFlat(F, t0 + 0.013, t1 - 0.013, -D, -0.002, SB_G + 0.012, 0xcdb99c));
  for (const [a, z] of P) {
    if (o.round) { const [x, zz] = sbPt(F, (a + z) / 2, -pw / 2 - 0.02); K.s.tubeSeg(x, (SB_G + yh) / 2, zz, pw / 2, yh - SB_G, post, 6); } else { oahBox(F, a, z, SB_G, yh, -pw, 0, post, "f"); oahFine(K, () => oahBox(F, a, z, SB_G, o.arch ? y1 - 0.02 : yh, -pw, 0, post, "eb", "eb")); }
    if (o.corbel) oahFine(K, () => oahBox(F, a - 0.35, z + 0.35, yh - 0.2, yh, -pw + 0.02, -0.02, post, "feu"));
  }
  if (!o.arch) { oahBox(F, t0, t1, yh, y1, -0.3, 0, c, "fube", "fu"); return; }
  const Q: [number, number][] = [[t0 + 0.013, t0 + 0.013], ...P, [t1 - 0.013, t1 - 0.013]]; for (const [a, z] of P) sbQ(F, a, z, 0, yh, y1, c);
  for (let i = 1; i < Q.length; i++) { const a = Q[i - 1][1], z = Q[i][0], L = z - a; if (L < 0.05) continue; let rise = Math.min(L / 2, 1.1), ys = Math.min(Math.max(yh, SB_G + 1.9), y1 - 0.15 - rise);
    if (K.E && K.door > a && K.door < z) { const u = Math.min(0.98, (Math.abs(K.door - (a + z) / 2) + K.E.lane) / (L / 2)); for (let j = 0; j < 12 && ys + rise * Math.sqrt(1 - u * u) < K.E.top + 0.12; j++) { rise *= 0.82; ys = y1 - 0.15 - rise; } }   // (The arch before the door is flat enough to clear the way in.)
    if (L < 0.8) { sbQ(F, a, z, 0, yh, y1, c); oahFine(K, () => sbWall(F, a, -0.02, z, -0.02, 0, -1, yh, y1, shade(c, 0.92))); continue; } sbArch(F, a, z, ys, rise, y1, 0, c, L > 2.4 ? 6 : 4); oahArchBack(K, F, a, z, ys, rise, y1, 0.02, c, L > 2.4 ? 6 : 4); }
}

// ---- the types ----------------------------------------------------------------------------------------
// An adobe house: thick sand or rose walls under a soft parapet, beam ends, small windows in painted frames. Its model picks how its blocks step, and a porch.
const oahAdobe: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, w, D } = K, k = Mi(3, 6), c = b.wall, h1 = Math.max(K.ky + 0.35, SB_G + 3.3 + M(1) * 0.3), paint = oahLum(b.accent) > 0.75 ? shade(b.accent, 0.8) : b.accent, two = b.floors > 1;
  // The blocks: [from, to, their height over h1, how far back]. The entrance's is the one it falls in.
  const u = 0.36 + M(2) * 0.1, flip = !K.left, near = flip ? 1 - u : u, L: [number, number, number, number][] = [];
  const x1 = oahCut(K, near), wide = w > 9.5;
  if (k === 0 || !wide && k === 2) L.push([0, x1, flip ? 0.75 : -0.05, 0], [x1, w, flip ? -0.05 : 0.75, 0]);
  else if (k === 1) L.push([0, w, 0.25, 0]);
  else if (k === 2) { const p = oahCut(K, 0.27), q = Math.max(p + 2, oahCut(K, 0.73)); L.push([0, p, 0, 0], [p, Math.min(w, q), 0.95, 0]); if (q < w - 0.1) L.push([q, w, 0.2, 0]); }
  else if (k === 3) L.push([0, w, 0.45, 0]);
  else if (k === 4) { const p = oahCut(K, flip ? 0.4 : 0.3), q = Math.max(p + 1.8, oahCut(K, flip ? 0.7 : 0.6)); L.push([0, p, flip ? 1.3 : 0, 0], [p, Math.min(q, w), 0.65, 0]); if (q < w - 0.1) L.push([q, w, flip ? 0 : 1.3, 0]); }
  else L.push([0, x1, 0.1, 0], [x1, w, 0.1, 0]);
  const inDoor = (B: readonly number[]) => K.door > B[0] && K.door < B[1], thin = k === 5 || k === 1;
  L.forEach((B) => { if (inDoor(B)) B[3] = D; else if (!D && k !== 1) B[3] = k === 5 ? 1.3 : 0.35 + 0.25 * M(7); });
  if (k === 1 || k === 3) L[0][3] = D;
  L.forEach(([a, z, up, set], i) => {
    const y = h1 + up, Q = oahIn(R, set, a, w - z), G = oahFace(K, a, z, set), P = z - a, r = 0.42, door = inDoor([a, z]);
    oahBody(K, Q, SB_G, y, c, shade(c, 0.9)); const line = k === 3 ? [[0, 0.95], [0.5, 1.05], [0.9, 0.7], [P * 0.3, 0.42], [P * 0.7, 0.42], [P - 0.9, 0.7], [P - 0.5, 1.05], [P, 0.95]].map(([t, v]): [number, number] => [t, y + v]) : k === 1 ? [[0, 0.25], [0.4, 0.5], [P * 0.24, 0.55], [P * 0.34, 0.85], [P * 0.5, 1], [P * 0.66, 0.85], [P * 0.76, 0.55], [P - 0.4, 0.5], [P, 0.25]].map(([t, v]): [number, number] => [t, y + v]) : oahSoft(0, P, y + 0.5, r);
    oahCrest(K, G, line, y, c, 0.45); oahRim(K, Q, y, 0.3, c, 0.45);
    if (y - 0.3 > K.ky && !(D && door) && !(two && i === 0 && k !== 1)) oahBeams(K, G, 0.4, P - 0.4, Math.max(y - 0.35, K.ky + 0.02), K.wood, 1.05 + M(8) * 0.4);
    // (Windows clear of the entrance.)
    for (const [p, q] of door ? [[0, K.k0 - a - 0.25], [K.k1 - a + 0.25, P]] : [[0, P]]) { const n = Math.floor((q - p) / 2.3), g = Math.max(1, n); if (q - p > 1.5) for (let j = 0; j < g; j++) oahWin(K, G, p + (q - p) * (j + 0.5) / g, SB_G + 1.05, thin ? 1.05 : 0.9, 1.15, { fr: paint, lintel: M(9) < 0.6 ? K.wood : undefined }); }
  });
  if (D) {   // the porch over the entrance's block, or all along
    const B = L.find(inDoor)!, a = B[0], z = B[1], y1 = Math.max(SB_G + 2.95, (K.E?.top ?? 2.5) + 0.42); oahPorch(K, a, z, D, y1 - 0.3, y1, K.wood, { corbel: true, pitch: 2.3 + M(10), pw: 0.24, ceil: shade(K.wood, 0.8) });
    oahBox(K.F, a, z, y1, y1 + 0.42, -0.35, -0.02, c, "febt", "ft"); sbFlat(K.F, a + 0.013, z - 0.013, -D, -0.35, y1 + 0.05, shade(c, 0.9)); oahBeams(K, K.F, a + 0.2, z - 0.2, y1 + 0.04, K.wood, 0.9, 0.22);
  } else if (b.n0 >= 2.1) {   // or one standing in the forecourt
    const t0 = Math.max(0.1, K.k0 - 1.2 - M(11) * 2), t1 = Math.min(w - 0.1, K.k1 + 1.2 + M(12) * 2), o = Math.min(b.n0 - 0.3, 1.9), y = K.ky + 0.03; for (const [a, z] of oahPosts(K, t0, t1, 2.4, 0.2)) oahBox(K.F, a, z, SB_G, y, o - 0.25, o - 0.05, K.wood, "feb"); oahBox(K.F, t0 - 0.05, t1 + 0.05, y, y + 0.2, 0, o, K.wood, "fetu", "ftu");
  } else if (k === 1 || k === 3) for (const e of [0.013, w - 0.75]) { const F = K.F, o = Math.min(0.32, Math.max(0.03, F.low - 0.02)); if (e > K.k1 + 0.1 || e + 0.75 < K.k0 - 0.1) { sbSlope(F, [e, o, SB_G], [e + 0.737, o, SB_G], [e + 0.65, 0, h1 - 0.4], [e + 0.1, 0, h1 - 0.4], [0, 1, 0.2], c); for (const [t, q, d] of [[e, e + 0.1, -1], [e + 0.737, e + 0.65, 1]]) sbTri(F, [t, 0, SB_G], [t, o, SB_G], [q, 0, h1 - 0.4], [d, 0, 0], c); } }   // buttresses
  if (two) {   // an upper room, back from the front, with a ladder up to its roof
    const all = k === 1 || k === 3, a = all ? w * 0.12 : flip ? w * 0.34 : 0, z = all ? w * 0.88 : flip ? w : w * 0.66, y = h1 + (all ? 0.4 : 0.35), set = Math.max(D, 0.5) + 1.7, Q = oahIn(R, set, a, w - z, 0.6), G = sbFace(b, s, Q, 0), P = z - a, top = y + 2.7;
    oahBody(K, Q, y - 0.6, y + 0.5, c, null, 1, -1); oahBody(K, Q, y + 0.5, top, c, shade(c, 0.9)); oahCrest(K, G, oahSoft(0, P, top + 0.45, 0.4), top, c);   // (Its windows start over the parapets round it.) oahRim(K, Q, top, 0.28, c); oahBeams(K, G, 0.3, P - 0.3, top - 0.3, K.wood, 1.2); const n = sbRound(P / 2.6, 1, 3); for (let i = 0; i < n; i++) oahWin(K, G, P * (i + 0.5) / n, y + 0.75, 0.95, 1.2, { fr: paint });
    oahFine(K, () => { const t = P * (flip ? 0.12 : 0.88), o0 = 0.9; for (const e of [-0.22, 0.22]) sbSlope(G, [t + e - 0.04, o0, y], [t + e + 0.04, o0, y], [t + e + 0.04, 0.06, top + 0.9], [t + e - 0.04, 0.06, top + 0.9], [0, 1, 0], K.wood); for (let i = 1; i < 7; i++) { const f = i / 7; sbQ(G, t - 0.2, t + 0.2, o0 + (0.06 - o0) * f + 0.01, y + (top + 0.9 - y) * f, y + (top + 0.9 - y) * f + 0.07, K.wood); } });
  }
  if (M(50) < 0.5) oahLamps(K, M(51) < 0.5); oahSides(K, h1, D + 0.8, "small", paint); oahEntry(K, c, paint); oahGarden(K, sbRound(w / 2.6, 3, 5));
};

// A date grower's bungalow: a wide low roof over a veranda, walls of boards or stone. Its model picks the roof and where the veranda and a sleeping porch are.
const oahDateranch: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, d, D } = K, k = Mi(3, 6), stone = b.mat === "stone", c = b.wall, tr = K.white, fore = !D && b.n0 >= 2.2, y1 = K.ky + (fore ? 0.2 : 0.06), roof = b.roof, h = 1.5 + M(1) * 0.5 + w * 0.03;
  const bays = oahBays(K, [["wall", D], ["wall", D]], [["wall", D]], 0.5), wing = k === 4 ? bays.filter((B) => B.kind !== "door").sort((p, q) => q.t1 - q.t0 - p.t1 + p.t0)[0] : undefined; if (wing) wing.set = D ? Math.max(0, D - 1.6) : 0;
  for (const B of bays) {
    const G = oahFace(K, B.t0, B.t1, B.set), L = G.L; oahBody(K, oahIn(R, B.set, B.t0, w - B.t1), SB_G, y1, c); if (stone) { if (B.kind === "door") oahDoorSkin(K, G, B.t0, y1, c); else oahSkin(G, 0.012, L - 0.012, SB_G, y1, c); } else if (B.kind !== "door") oahFine(K, () => { for (let y = SB_G + 0.55; y < y1 - 0.2; y += 0.5) sbQ(G, 0, L, 0.008, y, y + 0.05, shade(c, 0.86)); });
    if (B.kind === "door") continue; const n = sbRound(L / 2.7, 1, 3); for (let i = 0; i < n; i++) oahWin(K, G, L * (i + 0.5) / n, SB_G + 0.95, Math.min(1.5, L / n - 0.5), 1.35, { fr: tr, o: 0.014 });
  }
  // The roofs. A veranda in the forecourt has a lower one of its own.
  const ov = 0.7, post = stone || M(4) < 0.4 ? K.wood : tr, pw = 0.2, lift = fore ? 0.45 : 0, porch = (o: number) => { for (const [a, z] of oahPosts(K, 0.05, w - 0.05, 2.7 + M(5), M(6) < 0.45 ? 0.44 : pw)) { const m = (a + z) / 2; if (M(6) < 0.45) oahBox(F, a, z, SB_G, SB_G + 0.95, o - 0.47, o - 0.02, K.stone, "febt", "f"); oahBox(F, m - pw / 2, m + pw / 2, SB_G, y1 - 0.15, o - 0.35, o - 0.14, post, "feb", "f"); } };
  if (D) oahPorch(K, 0, w, D, y1 - 0.22, y1, post, { pw, pitch: 2.6 + M(5), post, corbel: M(6) < 0.4, ceil: shade(K.wood, 0.85) });
  if (fore) { const o = Math.min(b.n0 - 0.15, 2.3); porch(o); oahBox(F, 0, w, y1 - 0.15, y1, o - 0.35, o - 0.14, post, "fu"); sbSlope(F, [0.015, o, y1], [w - 0.015, o, y1], [w - 0.015, 0, y1 + lift + 0.12], [0.015, 0, y1 + lift + 0.12], [0, 0.3, 1], shade(roof, 1.05)); sbSlope(F, [0.015, o, y1 - 0.012], [w - 0.015, o, y1 - 0.012], [w - 0.015, 0, y1 + lift], [0.015, 0, y1 + lift], [0, -0.3, -1], shade(K.wood, 0.8)); sbQ(F, 0.015, w - 0.015, o + 0.012, y1 - 0.02, y1 + 0.14, tr); for (const [t, e] of [[0.02, -1], [w - 0.02, 1]]) sbTri(F, [t, 0, y1], [t, o, y1], [t, 0, y1 + lift + 0.1], [e, 0, 0], c); for (const q of [0, 1, 2, 3]) if (q !== 3 || lift) { const S = sbFace(b, s, R, q); sbQ(S, 0, S.L, 0.004, y1 - 0.04, y1 + lift, c); } }
  const y = y1 + lift, R2 = R, dd = R.n1 - R.n0, eave = oahClip(F, y, ov), up = (n: number) => (n + eave) / (dd * 0.45 + eave) * h;   // `up` is how far the eave roof has risen n metres behind the front.
  if (k === 0) oahPitch(K, R2, y, h, "hip", ov, roof, c, { tiles: true, edge: tr });
  else if (k === 1) { oahPitch(K, R2, y, Math.min(2.6, w * 0.2), "gable", ov, roof, c, { edge: tr }); const t = w / 2, q = Math.min(2.6, w * 0.2); oahFine(K, () => { for (let i = -3; i < 4; i++) sbQ(F, t + i * 0.32 - 0.1, t + i * 0.32 + 0.1, 0.014, y + 0.35, y + Math.min(q * 0.62, 1.1), i % 2 ? tr : shade(c, 0.6)); }); }
  else if (k === 2 || k === 4) oahPitch(K, R2, y, h, "eave", ov, roof, c, { tiles: true, edge: tr, ridge: 0.45 });
  else if (k === 3) oahPitch(K, R2, y, h * 0.72, "hip", ov, roof, c, { edge: tr });
  else { const x = Math.max(D, 1.5), up = 0.55; oahPitch(K, { ...R, n1: R.n0 + x - 0.03 }, y, up, "shed", ov, roof, c, { edge: tr }); oahPitch(K, oahIn(R, x), y + up * 0.8, h + 0.5, "hip", 0.02, shade(roof, 0.94), c, { tiles: true, edge: tr }); for (const q of [1, 2, 3]) { const S = sbFace(b, s, oahIn(R, x), q); sbQ(S, 0, S.L, 0.006, y - 0.04, y + up * 0.8, c); } }
  if (wing) { const Q = oahIn(R, wing.set, wing.t0, w - wing.t1, d * 0.4), G = oahFace(K, wing.t0, wing.t1, wing.set), hh = Math.min(1.9, G.L * 0.32, h * 0.88); Q.n1 = Math.min(Q.n1, R.n0 + (hh + 0.02) / h * (dd * 0.45 + eave) - eave + 0.03); oahPitch(K, Q, y + 0.02, hh, "gable", ov, shade(roof, 1.04), c, { edge: tr }); oahWin(K, G, G.L / 2, y + 0.45, 0.7, Math.max(0.3, hh * 0.35), { fr: tr }); }
  if (k === 2) {   // A long dormer clear of the chimney, whose own roof ends at the ridge.
    const a = w * (K.left ? 0.24 : 0.4), z = a + w * 0.36, Q = { ...oahIn(R, 0.9, a, w - z), n1: R.n0 + dd * 0.45 - 0.02 }, top = y + h - 0.27, G = sbFace(b, s, Q, 0);
    oahBody(K, Q, y, top, c, null, 1, -1); oahGlass(K, G, 0.2, G.L - 0.2, 0.02, y + up(0.9) + 0.28, top - 0.08, tr, 0.9); oahPitch(K, Q, top, 0.25, "shed", 0.4, roof, c, { edge: tr });
  }
  if (k === 3 || (k === 0 && w > 12 && M(7) < 0.5)) {   // a sleeping porch above, all screens
    const e = w * (0.24 + 0.06 * M(8)), Q = oahIn(R, d * 0.28, e, e, d * 0.26), yb = y + 0.3, top = yb + 2.9, G = sbFace(b, s, Q, 0); oahBody(K, Q, yb, top, c); oahGlass(K, G, 0.15, G.L - 0.15, 0.02, top - 1.45, top - 0.15, tr, 1); for (const q of [1, 2]) { const S = sbFace(b, s, Q, q); sbQ(S, 0.2, S.L - 0.2, 0.02, top - 1.45, top - 0.15, 0xffffff, SB_GLASS4[0], 3, 2, 24 / 128, 104 / 128); } oahPitch(K, Q, top, 0.95, "hip", 0.5, roof, c, { edge: tr });
  }
  const ct = K.left ? w * 0.12 : w * 0.88, H = y + h + 0.5; oahChimney(K, ct, d * 0.45, y, H, K.stone);
  if (M(50) < 0.5) oahLamps(K, M(51) < 0.5); oahSides(K, y1, D + 0.8, "small", tr); oahEntry(K, c, tr); if (!fore) oahGarden(K, sbRound(w / 2.5, 3, 5), [], false);
};
// A stack through the roof, `n` m behind the front.
const oahChimney = (K: OahKit, t: number, n: number, y0: number, y1: number, c: number, w = 0.95) => { const r = (e: number, y: number, z: number, q: number) => { const F = sbFace(K.b, K.s, { a0: K.R.a0 + t - w / 2 - e, a1: K.R.a0 + t + w / 2 + e, n0: K.R.n0 + n - e, n1: K.R.n0 + n + 0.7 + e }, 0), L = F.L, D = -0.7 - 2 * e; sbQ(F, 0, L, 0, y, z, q); sbWall(F, 0, D, 0, 0, -1, 0, y, z, q); sbWall(F, L, D, L, 0, 1, 0, y, z, q); sbWall(F, 0, D, L, D, 0, -1, y, z, shade(q, 0.94)); sbFlat(F, 0, L, D, 0, z, shade(q, 1.06)); if (e) sbFlat(F, 0, L, D, 0, y, shade(q, 0.8), -1); }; r(0, y0, y1, c); oahFine(K, () => r(0.09, y1, y1 + 0.16, shade(c, 0.9))); };

// A white Spanish house: blocks of different heights under low clay-tile roofs, an arched window, a tower, a balcony, a court behind a wall. Its model picks
// how the blocks stand, and which is the tower.
const oahSpanish: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, d, D } = K, k = Mi(3, 7), c = b.wall, clay = K.clay, two = b.floors > 1, h1 = K.ky + 0.12 + M(1) * 0.25, h2 = SB_G + 6.1, iron = K.wood, sh = M(2) < 0.5 ? (oahLum(b.accent) > 0.7 ? shade(b.accent, 0.8) : b.accent) : undefined;
  interface Block { t0: number; t1: number; set: number; y: number; roof: "gable" | "eave" | "hip" | "flat" | "shed" | "tower" | "round" }
  const L: Block[] = [], L1 = K.left, room = 0.3, at = (u: number) => oahCut(K, L1 ? 1 - u : u, room), put = (p: number, q: number, y: number, roof: Block["roof"], set = 0) => { const t0 = L1 ? q : p, t1 = L1 ? p : q; if (Math.abs(t1 - t0) > 0.9) L.push({ t0: Math.min(t0, t1), t1: Math.max(t0, t1), set, y, roof }); }, e0 = L1 ? w : 0, e1 = L1 ? 0 : w;
  // (The blocks go from the end near the entrance to the far one.)
  const hi = two ? h2 : h1 + 0.75, x = at(0.42), back = 1.1 + M(5) * 0.5;
  if (k === 0) { put(e0, x, h1, "eave", 0); put(x, e1, two ? h2 : h1 + 0.5, "gable", 0.3); }
  else if (k === 1) { const tw = Math.min(3.4, w * 0.3), p = L1 ? x - tw : x + tw; put(e0, x, two ? h2 : h1, "eave", 0); put(x, p, (two ? h2 : h1) + 1.5, "round", 0); put(p, e1, h1, "gable", back); }
  else if (k === 2) { const tw = Math.min(3, w * 0.28), p = L1 ? x - tw : x + tw; put(e0, x, h1, "shed", 0); put(x, p, (two ? h2 : h1) + 1.9, "tower", 0); put(p, e1, two ? h2 : h1 + 0.3, "eave", back); }
  else if (k === 3) { const p = at(0.8); put(e0, p, h1, "hip", 0); put(p, e1, hi, "flat", 0.4); }
  else if (k === 4) { put(e0, x, hi + 0.2, two ? "hip" : "flat", 0); put(x, e1, h1, "shed", back); }
  else if (k === 5) { put(e0, x, h1 + 0.1, "gable", 0); put(x, e1, two ? h2 : h1 + 0.4, "hip", 3.2); }
  else { const p = at(0.36), q = at(0.7); put(e0, p, h1, "flat", 0); put(p, q, hi, "gable", 0.35); if (Math.abs(q - e1) > 1.2) put(q, e1, h1, "shed", back); else L[L.length - 1][L1 ? "t0" : "t1"] = e1; }
  const inDoor = (B: Block) => K.door > B.t0 && K.door < B.t1; let arched = false;
  for (const B of L) {
    const door = inDoor(B); if (door) { B.set = D; if (B.roof === "round") B.roof = "tower"; } const P = B.t1 - B.t0, Q = oahIn(R, B.set, B.t0, w - B.t1), G = oahFace(K, B.t0, B.t1, B.set), y = B.y, up = y > SB_G + 5.4, deep = D && door ? D : 0;
    // (A block over an arcade keeps its upper wall on the front line.)
    const T = { ...R, a0: Q.a0, a1: Q.a1, n0: R.n0 + (deep ? 0 : B.set) }, U = oahFace(K, B.t0, B.t1, deep ? 0 : B.set), yp = Math.max(K.ky + 0.1, SB_G + 2.95);
    if (B.roof === "round") {   // a drum of seven faces
      const r = P / 2, m = B.t0 + r, n = 7, p = (i: number): [number, number] => [m - Math.cos(Math.PI * i / n) * r, -r - 0.02 + Math.sin(Math.PI * i / n) * r]; oahBody(K, { ...Q, n0: Q.n0 + r }, SB_G, y, c, shade(c, 0.9)); const yr = y + r * 0.95;
      for (let i = 0; i < n; i++) { const [a, o] = p(i), [z, v] = p(i + 1), g = Math.PI * (i + 0.5) / n; sbWall(F, a, o, z, v, -Math.cos(g), Math.sin(g), SB_G, y, c); const q = (t: number, u: number, f: number): [number, number] => [m + (t - m) * f, -r + (u + r) * f]; const [a2, o2] = q(a, o, 1.12), [z2, v2] = q(z, v, 1.12); const lim = (t: number) => Math.max(0.015, Math.min(w - 0.015, t)); sbTri(F, [lim(a2), o2, y], [lim(z2), v2, y], [m, -r, yr], [-Math.cos(g), Math.sin(g), 1], shade(clay, i % 2 ? 0.95 : 1.03)); }
      sbTri(F, [B.t0, -r, y], [B.t1, -r, y], [m, -r, yr], [0, -1, 0], clay); sbTri(F, [B.t0, -r, y], [B.t0, -2 * r, y], [m, -r, yr], [-1, 0, 1], clay); sbTri(F, [B.t1, -r, y], [B.t1, -2 * r, y], [m, -r, yr], [1, 0, 1], clay); sbTri(F, [B.t0, -2 * r, y], [B.t1, -2 * r, y], [m, -r, yr], [0, -1, 1], clay);
      const V = { ...F, t0: 0 } as SbFace, pw = 0.62, [a, o] = p(3), [z] = p(4); V.n = F.n - o; for (const v of [SB_G + 1, y - 1.75]) oahWin(K, V, (a + z) / 2, v, Math.min(pw, (z - a) * 0.7), 1.15, { round: true, crop: OAH_FRENCH, fr: shade(c, 0.86) }); oahSides(K, h1, D + 2, "round", iron); continue;
    }
    oahBody(K, Q, SB_G, deep ? yp : y, c); if (deep) { oahBody(K, T, yp, y, c); oahPorch(K, B.t0, B.t1, D, SB_G + 2.1, yp, c, { arch: true, pw: 0.42, pitch: 2.5, ceil: K.wood }); }
    const run = door ? [[0, K.k0 - B.t0 - 0.2], [K.k1 - B.t0 + 0.2, P]] : [[0, P]];
    for (const [a, z] of run) {
      if (z - a < 1.3) continue; const n = sbRound((z - a) / 2.8, 1, 4), big = !arched && !door && z - a > 2.4 && (B.roof === "gable" || L.every((q) => q.roof !== "gable")), m = (a + z) / 2;
      if (big) { arched = true; const ww = Math.min(2.5, (z - a) * 0.62); oahWin(K, G, m, SB_G + 0.55, ww, 1.35, { round: true, fr: shade(c, 0.88), crop: SB_CASE }); }
      else for (let i = 0; i < n; i++) oahWin(K, G, a + (z - a) * (i + 0.5) / n, SB_G + 0.95, Math.min(1, (z - a) / n - 0.5), 1.25, { fr: iron, sh: (z - a) / n > 2.4 ? sh : undefined, crop: OAH_FRENCH, round: n > 1 && M(6) < 0.35 });
    }
    if (up) {
      const n = sbRound(P / 2.5, 1, 4), bal = !(B.roof === "tower") && P > 2.6; for (let i = 0; i < n; i++) oahWin(K, U, P * (i + 0.5) / n, SB_G + (bal ? 3.35 : 3.75), 1, bal ? 1.95 : 1.4, { fr: iron, sh, crop: OAH_FRENCH });
      if (bal) { const a = P * 0.08, z = P * 0.92, yb = SB_G + 3.18, o = oahClip(U, yb, 1), yy = yb; if (o > 0.3 && yb > K.ky) { oahBox(U, a, z, yy, yy + 0.16, 0, o, iron, "fetu", "fu"); oahFine(K, () => { oahBox(U, a, z, yy + 1, yy + 1.08, o - 0.08, o, iron, "ft"); const g = sbRound((z - a) / 0.5, 4); for (let i = 0; i <= g; i++) sbQ(U, a + (z - a - 0.05) * i / g, a + 0.05 + (z - a - 0.05) * i / g, o - 0.03, yy + 0.16, yy + 1, iron); }); } }
    }
    if (B.roof === "tower") { const m = P / 2, w2 = Math.min(1, P * 0.36); for (const q of [0, 1, 2]) { const S = q ? sbFace(b, s, { ...T, n1: T.n0 + P }, q) : U; oahWin(K, S, m, y - 1.75, w2, 0.85, { round: true, fr: shade(c, 0.86), crop: OAH_FRENCH }); } if (y - 2.4 > K.ky) oahBox(U, 0, P, y - 2.25, y - 2.1, 0, 0.07, shade(c, 0.88), "f"); }
    if (B.roof === "flat") { oahCrest(K, U, k === 6 ? oahSoft(0, P, y + 0.55, 0.3) : [[0, y + 0.5], [P, y + 0.5]], y, c, 0.35); oahRim(K, T, y, 0.35, c, 0.35); oahLid(U, 0, P, T.n0 - T.n1, 0, y, shade(c, 0.9)); if (k !== 6) oahBox(U, 0, P, y + 0.5, y + 0.64, -0.42, 0.1, clay, "ftu", "ft"); }
    else if (B.roof === "tower") oahPitch(K, { ...T, n1: T.n0 + P }, y, P * 0.3, "hip", 0.4, clay, c, { tiles: true }), oahLid(U, 0, P, T.n0 - T.n1, -P + 0.1, y, shade(c, 0.9));
    else {   // (A roof beside a taller part stops against its wall, and stays under its roof or runs into its gable's slope.)
      const rise = (q: number) => Math.min(1.5, q * 0.2) + 0.15, tall = ([0, 1] as const).map((e) => L.find((q) => q.y > y + 0.05 && Math.abs(e ? q.t0 - B.t1 : q.t1 - B.t0) < 0.01)); let h = B.roof === "gable" ? rise(P) : B.roof === "shed" ? 1.25 : Math.min(1.7, 0.7 + P * 0.09);
      for (const q of tall) if (q && B.roof !== "gable" && (q.roof !== "gable" || B.roof === "shed")) h = Math.min(h, Math.max(0.5, q.y - y - 0.04));
      const into = tall.map((q) => { if (!q) return undefined; const half = (q.t1 - q.t0) / 2; return q.roof === "gable" && B.roof === "eave" && h > q.y - y ? Math.min(half - 0.05, (h - q.y + y) / rise(half * 2) * (half + 0.35) - 0.2) : 0; });
      oahPitch(K, T, y, h, B.roof, 0.45, clay, c, { tiles: true, ridge: 0.42, into });
    }
    if (B.roof === "gable") oahFine(K, () => { for (const u of [-0.24, 0, 0.24]) sbQ(U, P / 2 + u - 0.07, P / 2 + u + 0.07, 0.014, y + 0.3, y + 0.5, shade(c, 0.5)); });
    // A court wall on the front line before a block that stands back, with an arch in it.
    if (!door && B.set > 0.9) { const yw = SB_G + 1.75 + M(9) * 0.3, a = B.t0 + 0.02, z = B.t1 - 0.02, m = (a + z) / 2, gate = z - a > 3 ? 0.6 : 0; for (const [p, q] of gate ? [[a, m - gate], [m + gate, z]] : [[a, z]]) oahBox(F, p, q, SB_G, yw, -0.3, 0, c, "ftbe", "ft"); if (gate) { oahBox(F, m - gate - 0.35, m - gate, yw, yw + 0.8, -0.3, 0, c, "ftbe", "f"); oahBox(F, m + gate, m + gate + 0.35, yw, yw + 0.8, -0.3, 0, c, "ftbe", "f"); sbArch(F, m - gate, m + gate, yw + 0.05, gate, yw + 0.8, 0, c, 5); oahArchBack(K, F, m - gate, m + gate, yw + 0.05, gate, yw + 0.8, 0.3, c, 5); oahBox(F, m - gate - 0.45, m + gate + 0.45, yw + 0.8, yw + 0.95, -0.4, 0.02, clay, "ftbe", "ft"); } if (B.set > 2.5) oahFine(K, () => oacPlant(b, s, b.a0 + a + (z - a) * 0.22, b.n0 + B.set * 0.5, SB_G, 2.8, 2, b.model)); }
  }
  if (M(10) < 0.5) oahChimney(K, L1 ? w * 0.2 : w * 0.8, d * 0.5, h1, Math.max(...L.map((B) => (B.roof === "tower" || B.roof === "round" ? 0 : B.y))) + 2, c, 0.8);
  if (M(50) < 0.5) oahLamps(K, M(51) < 0.5); oahSides(K, h1, (q) => Math.max(D + 1, ...L.filter((B) => (q === 1 ? B.t0 < 0.1 : B.t1 > w - 0.1)).map((B) => B.set + 0.3)), "round", iron); oahEntry(K, c, iron, !D && M(11) < 0.6 ? 2 : 0); oahGarden(K, sbRound(w / 2.8, 3, 5));
};

// The town's great type: one simple plan under many roofs. Its model picks the roof, and where the carport, the stone, the pierced screen and the glass stand.
const OAH_BIG: readonly (readonly [OahKind, number][])[] = [[["glass", 1.1], ["stone", 0]], [["glass", 1.1], ["car", 5.2]], [["glass", 1], ["breeze", 0]], [["breeze", 0], ["glass", 1.2]], [["strip", 0.3], ["car", 5.2]], [["stone", 0], ["glass", 1.2]], [["glass", 1.2], ["wall", 0.2]], [["breeze", 0], ["car", 5.2]]];
const OAH_SMALL: readonly (readonly [OahKind, number][])[] = [[["stone", 0]], [["breeze", 0]], [["glass", 1.1]], [["car", 5.2]], [["boards", 0.2]], [["wall", 0.2]]];
const oahRoofhouse: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, d, D } = K, k = Mi(3, 14), c = b.wall, H = Math.max(K.ky + 0.03, SB_G + 2.95), L1 = K.left, gp = -Math.max(1.1, D), out = 1.3, night = M(50);
  if (night < 0.45) K.neon = M(51) < 0.5 && oahLum(b.accent) > 0.35 ? b.accent : OAH_NEONS[Mi(52, 5)]; else if (night < 0.8) K.warm = true;
  const big = OAH_BIG[Mi(4, 8)], bays = oahBays(K, big, OAH_SMALL[big.some(([q]) => q === "car") ? [0, 1, 2, 4, 5][Mi(5, 5)] : Mi(5, 6)], 0.38 + M(6) * 0.2), dc = [K.white, lerpColor(K.wood, 0xffffff, 0.2), K.stone, c][Mi(7, 4)], from = L1 ? 0 : K.k1 + 0.25, to = L1 ? K.k0 - 0.25 : w, room = to - from;
  let use = bays, clear = false;
  if (k === 8 && room > 3.6 && b.flank[L1 ? 0 : 1] !== "street") {   // a steep A over glass, beside a low flat roof (On a street corner its roof would stand where the side wall is, so a house there takes a plain gable.)
    const W2 = Math.min(room, 6.4), a = L1 ? 0.02 : w - W2, z = a + W2, m = (a + z) / 2, foot = SB_G + 0.35, pk = SB_G + 4.6 + W2 * 0.22, line: [number, number][] = [[a, foot], [m, pk], [z - 0.02, foot]]; use = bays.map((B) => ({ ...B })).filter((B) => (L1 ? (B.t0 = Math.max(B.t0, z)) : (B.t1 = Math.min(B.t1, a))) >= 0 && B.t1 - B.t0 > 0.05); clear = true;
    oahSheet(K, line, line, -d, Math.max(0.03, F.low - 0.02), 0.26, shade(K.wood, 0.95)); for (const [e, h, q] of [[-0.9, 1, OAH_DARK], [-d + 0.05, -1, c]] as const) oahLitTri(F, [a + 0.1, e, foot], [z - 0.1, e, foot], [m, e, pk - 0.05], [0, h, 0], q, h > 0 && K.warm ? OAH_LAMP : -1);
    const ih = (pk - foot) * 0.4; sbQ(F, m - W2 * 0.27, m + W2 * 0.27, -0.88, SB_G + 0.1, foot + ih, 0xffffff, SB_GLASS4[0], K.cell, 2, 24 / 128, 104 / 128); oahFine(K, () => { for (const u of [-0.27, 0, 0.27]) sbQ(F, m + W2 * u - 0.06, m + W2 * u + 0.06, -0.86, SB_G, foot + (pk - foot) * (1 - Math.abs(u) * 2) - 0.1, K.white); sbQ(F, a + 0.7, z - 0.7, -0.85, foot + ih, foot + ih + 0.14, K.white); });
    oahSlab(K, oahIn(R, 0, L1 ? z - 0.35 : 0, L1 ? 0 : w - a - 0.35), H, 0.28, out);
  }
  oahDrawBays(K, use, H, c, dc, { stone: dc === K.stone, lid: k === 7 || clear ? null : shade(K.white, 0.8) });
  const P = (l: [number, number][]) => (L1 ? l.map(([u, y]): [number, number] => [w * u, y]) : l.map(([u, y]): [number, number] => [w * (1 - u), y]).reverse()), e = H + 0.1, glassy = M(8) < 0.7 ? undefined : c;
  let line: [number, number][] | null = null, th = 0.24;   // (Its high side is over the wider run.)
  if (k === 0) line = P([[0, e + 1.35 + M(9) * 0.5], [0.55 + M(10) * 0.18, e], [1, e + 0.75 + M(11) * 0.5]]);
  else if (k === 1) line = P([[0, e], [0.42 + M(9) * 0.14, e + 1 + w * 0.06], [1, e]]);
  else if (k === 2) line = oacFolds(0, w, e, 0.95 + M(9) * 0.3, sbRound(w / 3.3, 3, 5));
  else if (k === 3) { const n = sbRound(w / 3.8, 3, 4), ds = 3; line = []; for (let i = 0; i < n; i++) { const A = oacArc(w * i / n, w * (i + 1) / n, e, 1.05, ds); line.push(...(i ? A.slice(1) : A)); } }
  else if (k === 4) line = P([[0, e + 1.9 + M(9) * 0.5], [1, e]]);
  else if (k === 6) line = P([0, 0.12, 0.28, 0.46, 0.7, 1].map((u): [number, number] => [u, e + 2.7 * (1 - u) ** 2.6]));
  else if (k === 12) { const n = 8, q = M(9) < 0.5 ? 1 : -1; line = Array.from({ length: n + 1 }, (_, i): [number, number] => [w * i / n, e + 0.62 + q * 0.6 * Math.sin(Math.PI * 2 * i / n * (w > 14 ? 1.5 : 1))]); }
  else if (k === 13) { const t = Math.max(1.8, Math.min(w - 1.8, K.door)), g = 1.7; line = [[0, e], [t - g, e], [t, e + 2.2], [t + g, e], [w, e]]; if (t - g < 0.3) line = [[0, e], [t, e + 2.2], [t + g, e], [w, e]]; else if (t + g > w - 0.3) line = [[0, e], [t - g, e], [t, e + 2.2], [w, e]]; }
  if (line) { oahRoof(K, line, out, th); oahFill(K, line, H, gp, glassy); }
  // (The ceiling of a bay that stands further back than the wall over it.)
  const ceil = (a: number, z: number) => oahFine(K, () => { for (const B of use) if (B.set > 0.05 - gp && Math.min(z, B.t1) - Math.max(a, B.t0) > 0.05) sbFlat(F, Math.max(a, B.t0), Math.min(z, B.t1), -B.set, gp, H, shade(K.white, 0.76), -1); }); if (line || (k === 8 && !clear) || k === 9 || k === 11) ceil(0.03, w - 0.03);
  if (k === 5) {   // a flat roof with a glazed box raised through it
    oahSlab(K, R, H, 0.26, out); const a = w * (0.16 + M(9) * 0.14), z = a + w * (0.4 + M(10) * 0.14), Q = oahIn(R, 1.7, a, w - z, 1.5), G = sbFace(b, s, Q, 0), y = H + 0.26; oahBody(K, Q, y, y + 1.15, c); oahGlass(K, G, 0.1, G.L - 0.1, 0.02, y + 0.12, y + 1.1, K.white, 1.4, K.warm); oahSlab(K, Q, y + 1.15, 0.22, 1.2, K.white, K.top, 0.9);
  } else if (k === 7) {   // a tent: a low brim and a steep peak in the middle
    const n = Math.min(w, d) * 0.16, y = e + 0.75, pk = e + 3.1 + M(9) * 0.6, o = oahClip(F, H, out), a = K.b.flank[0] === "street" ? 0 : 0.015, z = w - a, m = w * (0.42 + M(10) * 0.16), q = -d * 0.42, C: [number, number, number][] = [[a, o, H + 0.05], [z, o, H + 0.05], [z, -d, H + 0.05], [a, -d, H + 0.05]], I: [number, number, number][] = [[m - n, q + n, y], [m + n, q + n, y], [m + n, q - n, y], [m - n, q - n, y]], hs: [number, number, number][] = [[0, 1, 1], [1, 0, 1], [0, -1, 1], [-1, 0, 1]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, up = (p: [number, number, number]): [number, number, number] => [p[0], p[1], p[2] + 0.2]; sbSlope(F, up(C[i]), up(C[j]), I[j], I[i], hs[i], i % 2 ? shade(K.top, 0.95) : K.top); oahLitTri(F, I[i], I[j], [m, q, pk], hs[i], K.warm ? OAH_CREAM : i % 2 ? shade(K.white, 0.95) : K.white, K.warm ? OAH_NEON : -1); oahLit(F, C[i], C[j], up(C[j]), up(C[i]), hs[i], K.neon ?? K.white, K.neon === undefined ? -1 : OAH_NEON); } sbFlat(F, a, z, -d, o, H + 0.05, shade(K.white, 0.84), -1);
    const [x, zz] = sbPt(F, m, q); oahFine(K, () => { s.tubeSeg(x, pk + 0.45, zz, 0.05, 1.1, b.accent, 4); s.ico(x, pk + 1.05, zz, 0.2, b.accent); for (const [i, u, v] of [[0, 0.3, 0.3], [0, 0.7, 0.7], [1, 0.5, 0.5]]) { if (i) continue; const t = C[0][0] + (C[1][0] - C[0][0]) * u, t2 = I[0][0] + (I[1][0] - I[0][0]) * v; sbSlope(F, [t - 0.12, o, H + 0.27], [t + 0.12, o, H + 0.27], [t2 + 0.06, I[0][1], y + 0.02], [t2 - 0.06, I[0][1], y + 0.02], [0, 1, 1], b.accent); } });
  } else if (k === 8 && !clear) { const l = P([[0, e], [0.5, e + 2.6], [1, e]]); oahRoof(K, l, 0.8, th); oahFill(K, l, H, gp); }
  else if (k === 9 || k === 11) {   // a plate tipped up to the street, or a saddle
    const hi = 1.5 + M(9) * 0.4, f: [number, number][] = k === 9 ? [[0.015, e + hi], [w - 0.015, e + hi]] : [0.015, w * 0.25, w * 0.5, w * 0.75, w - 0.015].map((t, i): [number, number] => [t, e + [1.7, 0.5, 0.05, 0.5, 1.7][i]]), r: [number, number][] = f.map(([t], i): [number, number] => [t, k === 9 ? e : e + [0.1, 0.8, 1.1, 0.8, 0.1][i]]); oahSheet(K, f, r, -d, out, th, k === 9 ? K.wood : undefined);
    const o1 = oahClip(F, Math.min(...f.map((p) => p[1])), out), q = (o1 - gp) / (o1 + d), g: [number, number][] = [], g2: [number, number][] = [];
    f.forEach(([t, v], i) => {   // (`g`: the roof's underside over the wall at gp, with a point where each stretch's two triangles meet.)
      g.push([t, v + (r[i][1] - v) * q]); g2.push(r[i]); if (i === f.length - 1) return; const t2 = t + (f[i + 1][0] - t) * q; g.push([t2, v + (r[i + 1][1] - v) * q]); g2.push([t2, r[i][1] + (r[i + 1][1] - r[i][1]) * q]);
    });
    oahFill(K, g, H, gp, k === 9 ? undefined : glassy, 0.02, g2);
    if (k === 9) oahFine(K, () => { const n = sbRound(w / 2.4, 3, 7), o = o1 - 0.12, under = (q: number) => e + hi * (q + d) / (o1 + d) + 0.01; for (let i = 0; i <= n; i++) { const t = 0.15 + (w - 0.3) * i / n; for (const x of [-1, 1]) sbSlope(F, [t + x * 0.07, gp, under(gp) - 0.3], [t + x * 0.07, o, under(o) - 0.2], [t + x * 0.07, o, under(o)], [t + x * 0.07, gp, under(gp)], [x, 0, 0], shade(K.wood, 0.9)); sbQ(F, t - 0.07, t + 0.07, o, under(o) - 0.2, under(o), shade(K.wood, 0.9)); } });
  } else if (k === 10) {   // two flat roofs at different heights, one over the other
    const x = oahCut(K, L1 ? 0.56 : 0.44), up = 1.15 + M(9) * 0.4, A = L1 ? oahIn(R, 0, x, 0) : oahIn(R, 0, 0, w - x), B = L1 ? oahIn(R, 0.6, 0, w - x) : oahIn(R, 0.6, x, 0); oahSlab(K, A, H, 0.26, out); const G = sbFace(b, s, { ...B, n0: R.n0 - gp }, 0); oahBody(K, { ...B, n0: R.n0 - gp }, H, H + up, c); ceil(L1 ? 0 : x + out, L1 ? x - out : w); oahGlass(K, G, 0.15, G.L - 0.15, 0.02, H + 0.3, H + up - 0.02, K.white, 1.5, K.warm); oahSlab(K, B, H + up, 0.26, out + 0.4, K.white, K.top, 1.6);
  }
  if (M(12) < 0.45 && k !== 7 && k !== 13 && !clear) {   // a slab of stone through the roof beside the entrance
    const ww = 1.15 + M(13) * 0.5, a = L1 ? K.k0 - 0.35 - ww : K.k1 + 0.35; if (a > 0.3 && a + ww < w - 0.3) { const at = (t: number) => { if (!line) return H + 1.6; for (let i = 1; i < line.length; i++) if (t <= line[i][0]) return line[i - 1][1] + (line[i][1] - line[i - 1][1]) * (t - line[i - 1][0]) / (line[i][0] - line[i - 1][0]); return e; }; oacStone(F, a, a + ww, SB_G, Math.max(at(a), at(a + ww), H + 0.9) + 0.75, 0.024, -1.4, K.stone); oahFine(K, () => sbWall(F, a, -1.4, a + ww, -1.4, 0, -1, H, Math.max(at(a), at(a + ww), H + 0.9) + 0.75, shade(K.stone, 0.92))); }
  }
  // (A side wall starts behind the bay at its end, which stands furthest back at a carport.)
  oahSides(K, H, (q) => Math.max(1.6, D + 0.6, ...use.filter((B) => (q === 1 ? B.t0 < 0.1 : B.t1 > w - 0.1)).map((B) => B.set + 0.3)), "wide", K.white); oahEntry(K, dc, K.white); oahGarden(K, sbRound(w / 2.4, 4, 6), oahCars(bays));
};

// A part of the lot as a lot of its own, t0..t1 of the front and n0..n1 behind the front line, for the pieces above.
function oahSub(K: OahKit, t0: number, t1: number, n0: number, n1: number): OahKit {
  const R = { a0: K.R.a0 + t0, a1: K.R.a0 + t1, n0: K.R.n0 + n0, n1: K.R.n0 + n1 }, b = { ...K.b, flank: [t0 < 0.01 ? K.b.flank[0] : "party", t1 > K.w - 0.01 ? K.b.flank[1] : "party"] as Building["flank"] }, F = sbFace(b, K.s, R, 0);
  return { ...K, b, R, F, w: t1 - t0, d: n1 - n0, door: K.door - t0, k0: K.k0 - t0, k1: K.k1 - t0, fr: sbFronts(b) };
}
// One of the thin roofs over a part of the lot whose walls end at y: a slab (0), a butterfly (1), folds (2), vaults (3), one slope (4), a low gable (5) or a wave (6).
function oahTop(K: OahKit, kind: number, y: number, out: number, wall?: number, big = 1, gp = 0) {
  const { w } = K, e = y + 0.06, up = K.left ? 1 : 0; if (kind === 0) { oahSlab(K, K.R, y, 0.24, out); return; }
  let L: [number, number][];
  if (kind === 1) { const v = w * (0.38 + 0.24 * K.M(40)); L = [[0, e + 1.1 * big], [v, e], [w, e + 1.1 * big]]; } else if (kind === 2) L = oacFolds(0, w, e, 0.95 * big, sbRound(w / 3.4, w < 7 ? 1 : 2, 7));
  else if (kind === 3) { const n = sbRound(w / 4.2, 1, 5); L = []; for (let i = 0; i < n; i++) { const A = oacArc(w * i / n, w * (i + 1) / n, e, 1.05 * big, n > 2 ? 3 : 4); L.push(...(i ? A.slice(1) : A)); } }
  else if (kind === 4) L = up ? [[0, e + 1.5 * big], [w, e]] : [[0, e], [w, e + 1.5 * big]]; else if (kind === 5) L = [[0, e], [w * 0.5, e + (0.6 + w * 0.07) * big], [w, e]];
  else { const n = 8; L = Array.from({ length: n + 1 }, (_, i) => [w * i / n, e + 0.55 * big * (1 + Math.sin(Math.PI * 2 * i / n * (w > 18 ? 2 : 1) + up * Math.PI))]); }
  oahRoof(K, L, out, 0.22); oahFill(K, L, y, gp, wall);
}
// Thin round posts at the front of a free ground floor.
const oahStilts = (K: OahKit, t0: number, t1: number, y1: number, pitch: number, c: number, r = 0.09, o = -0.25, y0 = SB_G) => { for (const [a, z] of oahPosts(K, t0, t1, pitch, 0.3)) { const [x, zz] = sbPt(K.F, (a + z) / 2, o); K.s.tubeSeg(x, (y0 + y1) / 2, zz, r, y1 - y0, c, 5); } };
// A rail of a balcony at the front `o`, from t0 to t1 on y: a panel, or bars.
function oahRail(K: OahKit, F: SbFace, t0: number, t1: number, y: number, o: number, kind: number, c: number, h = 0.95) {
  if (kind === 0) { oahBox(F, t0, t1, y, y + h, o - 0.09, o, c, "ftb"); return; }
  oahFine(K, () => { oahBox(F, t0, t1, y + h - 0.08, y + h, o - 0.06, o, c, "ft"); const n = sbRound((t1 - t0) / (kind === 1 ? 0.6 : 1.1), 3, 10); for (let i = 0; i < n; i++) { const a = t0 + (t1 - t0) * i / n, z = t0 + (t1 - t0) * (i + 1) / n; if (kind === 1) sbQ(F, (a + z) / 2 - 0.03, (a + z) / 2 + 0.03, o - 0.02, y, y + h - 0.08, c); else { const q = i % 2 ? [y + 0.05, y + h - 0.12] : [y + h - 0.12, y + 0.05]; sbSlope(F, [a, o - 0.02, q[0]], [z, o - 0.02, q[1]], [z, o - 0.02, q[1] + 0.07], [a, o - 0.02, q[0] + 0.07], [0, 1, 0], c); } } });
}
// A wall of glass or of windows up `floors` storeys, as one tiled sheet, and its floor bands.
function oahTiled(K: OahKit, F: SbFace, t0: number, t1: number, o: number, y0: number, fh: number, floors: number, tile: number, pitch: number, c = 0xffffff, band?: number) {
  const n = sbRound((t1 - t0) / pitch, 1); sbQ(F, t0, t1, o, y0, y0 + fh * floors, c, tile, K.cell, n, 0, floors); K.cell += 3; if (band !== undefined) for (let f = 0; f <= floors; f++) oahBox(F, t0, t1, y0 + fh * f - 0.13, y0 + fh * f + 0.13, 0, o + 0.08, band, "ftu", "f");
}
// The windows of a side on a street up a tall building, a strip to a column, `from` m behind the front, some of them behind panels in the colours of `screens`.
function oahStrips(K: OahKit, y0: number, fh: number, floors: number, c: number, from = 0.6, screens?: readonly number[]) {
  for (const q of K.fr) if (q) { const S = sbFace(K.b, K.s, K.R, q), n = sbRound((S.L - from - 0.5) / 3.6, 2), p = (S.L - from - 0.5) / n; for (let i = 0; i < n; i++) { const m = from + p * (i + 0.5); sbQ(S, m - p * 0.34, m + p * 0.34, 0.02, y0, y0 + fh * floors, c, sbVar(FACADE.PUNCHED, 2), K.cell + i + 14 / 128, 100 / 128, 0, floors); if (screens) for (let f = 0; f < floors; f++) if ((i + f) % 2) sbQ(S, m - p * 0.42, m + p * 0.06, 0.05, y0 + fh * f + 0.3, y0 + fh * (f + 1) - 0.25, screens[(i + f * 2) % screens.length]); } }
}

// A patio house, turned inward: a wall to the street with a bright door in it, a court behind the wall, and a thin flat roof or a steel frame over both. Its model picks the wall.
const oahPatio: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, D } = K, k = Mi(3, 8), c = b.wall, back = Math.max(D + 0.9, 2.4 + M(1) * 1.2), over = [0, 2, 4, 7].includes(k), yr = Math.max(SB_LOW + 0.04, K.ky + 0.1) + (over ? 0.1 : 0), yw = k === 2 ? yr - 0.75 : SB_G + 2.15 + M(2) * 0.35, dc = [K.white, lerpColor(b.accent, K.white, 0.3), K.stone, K.wood][Mi(4, 4)], a = K.k0 - 0.25 < 1 ? 0 : K.k0 - 0.25, z = w - K.k1 - 0.25 < 1 ? w : K.k1 + 0.25, yd = K.ky + 0.08, H = oahIn(R, back);
  oahBody(K, H, SB_G, yr, c); K.warm = M(50) < 0.35; const B = sbFace(b, s, { ...H, n0: H.n0 - 0.01 }, 0), yg = yr - (K.warm ? 0.75 : 0.1); oahGlass(K, B, 0.3, w - 0.3, 0.01, SB_G + 0.1, yg, K.white, 1.7); if (K.warm) sbQ(B, 0.3, w - 0.3, 0.01, yg, yr - 0.1, OAH_DARK, OAH_LAMP);
  oahBody(K, oahIn(R, D, a, w - z, K.d - back), SB_G, yd, dc, shade(dc, 0.95)); if (dc === K.stone) oahDoorSkin(K, oahFace(K, a, z, D), a, yd, dc);
  if (D) { for (const [t, e] of [[a, 1], [z, -1]]) if (t > 0.1 && t < w - 0.1) oahBox(F, t - (e < 0 ? 0.16 : 0), t + (e > 0 ? 0.16 : 0), SB_G, yd, -D, 0, dc, "fe", "fe"); oahBox(F, a, z, yd, yd + 0.18, -D, 0, dc, "ftu", "ftu"); }
  for (const q of [0, 1] as const) { const S = sbFace(b, s, R, q + 1); const end = q ? z > w - 0.1 : a < 0.1; oahBox(S, 0.012, end ? D : back, SB_G, yw - 0.015, -0.2, -0.032, c, "fbt", "fb"); }
  const runs = ([[0.013, a], [z, w - 0.013]] as const).filter(([p, q]) => q - p > 0.3), cols = [b.accent, K.white, lerpColor(b.accent, c, 0.6), shade(c, 0.88)];
  runs.forEach(([p, q], ri) => {
    const L = q - p, col = k === 1 ? K.stone : c, plain = () => oahBox(F, p, q, SB_G, yw, -0.2, 0, col, "ftbe", "ft");
    if (k === 0 || k === 6) {   // panels of pierced blocks between piers
      const n = sbRound(L / 2.6, 1), g = L / n; oahBox(F, p, q, yw, yw + 0.12, -0.185, -0.015, K.white, "ftb", "f"); oahFine(K, () => sbWall(F, p, -0.18, q, -0.18, 0, -1, SB_G, yw, c)); for (let i = 0; i < n; i++) { const m = s.mark(); oacBreeze(F, p + g * i + 0.13, p + g * (i + 1) - 0.13, SB_G + 0.1, yw, -0.06, K.white, shade(c, 0.62), Mi(96, 3), 0.66 + (n > 3 ? 0.24 : 0)); s.fineFrom(m + 6); } for (let i = 0; i <= n; i++) oahBox(F, Math.max(p, p + g * i - 0.13), Math.min(q, p + g * i + 0.13), SB_G, yw + (k ? 0.3 : 0), -0.2, 0, c, "fet");
    } else if (k === 1) { plain(); oahSkin(F, p, q, SB_G, yw, col); }
    else if (k === 2) { const n = sbRound(L / 1.25, 2), g = L / n; oahFine(K, () => sbWall(F, p, -0.12, q, -0.12, 0, -1, SB_G, yr, c)); for (let i = 0; i < n; i++) sbQ(F, p + g * i, p + g * (i + 1), -0.1, SB_G, yw, cols[Math.floor(M(20 + i + ri * 9) * 4)]); if (K.warm) sbQ(F, p, q, -0.1, yw, yr, OAH_DARK, OAH_LAMP); else sbPic(F, p, q, -0.1, yw, yr, SB_TWO, 0xffffff, K.cell++); for (let i = 0; i <= n; i++) oahBox(F, Math.max(p, p + g * i - 0.05), Math.min(q, p + g * i + 0.05), SB_G, yr, -0.1, 0.02, K.white, "fe"); }
    else if (k === 3) { plain(); const n = sbRound(L / 1.5, 1); oahFine(K, () => { for (let i = 1; i < n; i++) sbQ(F, p + L * i / n - 0.03, p + L * i / n + 0.03, 0.014, SB_G, yw, shade(c, 0.85)); }); }
    else if (k === 4) { const n = 2 * sbRound(L / 2.6, 1), g = L / n; for (let i = 0; i < n; i++) { const o0 = i % 2 ? -0.75 : -0.012, o1 = i % 2 ? -0.012 : -0.75, l = i % 2 ? c : K.white; sbWall(F, p + g * i, o0, p + g * (i + 1), o1, 0, 1, SB_G, yw + 0.4, l); oahFine(K, () => sbWall(F, p + g * i, o0 - 0.05, p + g * (i + 1), o1 - 0.05, 0, -1, SB_G, yw + 0.4, shade(l, 0.92))); } }
    else if (k === 5) {   // a round opening in a plain wall, with a cactus behind it
      if (L < 3.4) { plain(); return; } const m = p + L * (K.left ? 0.45 : 0.55), r = 0.98, y = SB_G + 1.22, n = 10, yt = yw + 0.25, at = (i: number) => { const g = Math.PI * 2 * i / n - Math.PI / 2; return [m + Math.cos(g) * r, y + Math.sin(g) * r] as const; }; for (const [u, v] of [[p, m - r], [m + r, q]]) oahBox(F, u, v, SB_G, yt, -0.2, 0, c, "ftb", "ft"); oahFine(K, () => sbFlat(F, m - r, m + r, -0.2, 0, yt, c));
      for (let i = 0; i < n; i++) { const [u, v] = at(i), [u2, v2] = at(i + 1), ye = i < n / 4 || i >= n * 3 / 4 ? SB_G : yt; sbSlope(F, [u, 0, v], [u2, 0, v2], [u2, 0, ye], [u, 0, ye], [0, 1, 0], c); const g = Math.PI * 2 * (i + 0.5) / n - Math.PI / 2; oahFine(K, () => sbSlope(F, [u, 0, v], [u2, 0, v2], [u2, -0.2, v2], [u, -0.2, v], [-Math.cos(g), 0, -Math.sin(g)], b.accent)); } oahFine(K, () => oacPlant(b, s, b.a0 + m, b.n0 + 1.2, SB_G, 1.9, 2, b.model));
    } else { const n = sbRound(L / 0.9, 3), g = L / n; for (let i = 0; i < n; i++) oahBox(F, p + g * i, p + g * (i + 0.86), SB_G, SB_G + 2.3 + 0.75 * Math.sin((i + ri * 3) * 0.9 + M(5) * 6), -0.16, i % 2 ? -0.05 : 0, i % 4 === 1 ? cols[2] : c, "ftb", "f"); }   // boards of different heights
  });
  // The roof: over it all, or behind the court with a steel frame in front.
  if (over) { oahSlab(K, R, yr, 0.26, 1.2); oahStilts(K, 0.1, w - 0.1, yr, 3.6, K.white, 0.06, -0.45); if (k === 4) { oahTop(oahSub(K, w * 0.25, w * 0.75, back + 0.6, K.d - 2), 2, yr + 0.26, 0.7, undefined, 0.9); } }
  else {
    if (k === 6) { const g = oahSub(K, 0, w, back, K.d); oahTop(g, 5, yr, 1, undefined, 1, 0.01); } else oahSlab(K, H, yr, 0.26, k === 5 ? 1.4 : 0.9);
    const y = yr + (k === 6 ? -0.2 : 0.02), n = sbRound(w / (k === 3 ? 3.2 : 4.5), 2), ends = (D ? [a, a + 0.16, z - 0.16, z] : []).concat(runs.flatMap(([p, q]) => { const m = k === 6 ? sbRound((q - p) / 2.6, 1) : 1; return Array.from({ length: m + 1 }, (_, i) => p + (q - p) * i / m).flatMap((e) => (k === 6 ? [Math.max(p, e - 0.13), Math.min(q, e + 0.13)] : [e])); }));
    // (A post between the ends moves away from the door until neither of its sides lies in the plane of a wall's or a pier's end.)
    const xs = oahPosts(K, 0.02, w - 0.02, w / n, 0.1).map(([p, q]): [number, number] => { const e = (p + q) / 2 < K.door ? -0.016 : 0.016; let v = 0; if (p > 0.1 && q < w - 0.1) for (let i = 0; i < 6 && ends.some((h) => Math.abs(p + v - h) < 0.012 || Math.abs(q + v - h) < 0.012); i++) v += e; return [p + v, q + v]; });
    if (k !== 5) { for (const [p, q] of xs) { oahBox(F, p, q, SB_G, y, -0.13, -0.01, K.white, "feb"); oahBox(F, p, q, y, y + 0.18, -back + (k === 6 ? 0 : 0.95), -0.012, K.white, "fetu", "et"); } oahBox(F, 0, w, y, y + 0.2, -0.14, 0, K.white, "ftub", "fb"); }
    if (k === 3) oahFine(K, () => { for (const u of [0.35, 0.7]) oahBox(F, 0, w, y + 0.18, y + 0.22, -back * u - 0.06, -back * u + 0.06, K.white, "ftu"); }); if (k === 1) oahChimney(K, K.left ? w * 0.18 : w * 0.82, back + 0.8, yr, yr + 1.5, K.stone, 1.4);
  }
  oahFine(K, () => { for (const [p, q] of runs) if (q - p > 2.4 && k !== 5 && (q - p > w * 0.4 || k > 4)) oacPlant(b, s, b.a0 + p + Math.max(1, Math.min(q - p - 1, (q - p) * 0.35)), b.n0 + back * 0.55, SB_G, 3 + M(30), 2, b.model); });
  oahSides(K, yr - 0.4, back + 0.4, "wide", K.white); oahEntry(K, dc, K.white); oahGarden(K, sbRound(w / 2.8, 3, 5), [], false);
};

// Small flats round garden courts open to the street. The year and the model pick a Spanish manner, a plain modern one, or wings under thin bent roofs.
const oahCourt: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, w, d, D } = K, old = b.year < 1946, k = Mi(3, old ? 3 : 7), c = b.wall, two = b.floors > 1, fh = 2.95, y1 = Math.max(K.ky + 0.06, SB_G + fh), top = y1 + (b.floors - 1) * fh, cd = Math.min(d - 5.5, 6 + M(1) * 1.6), span = old && k < 2, fr = span ? K.wood : K.white;
  // The entrance's wing, then a court and a wing (or two of each) either side.
  const wings: [number, number][] = [], courts: [number, number][] = [], dw = Math.max(4.4, K.k1 - K.k0 + 1.4) / 2; let a = K.door - dw, z = K.door + dw; if (a < 4.6) a = 0; if (w - z < 4.6) z = w; if (z - a > w - 4.4) { if (K.left) a = Math.min(K.k0 - 0.4, w - z + 5); else z = Math.max(K.k1 + 0.4, a + Math.min(z, w - 5)); if (K.left) a = Math.max(a, 4.6); }
  wings.push([a, z]); for (const [p, q, e] of [[0, a, -1], [z, w, 1]] as const) { const L = q - p; if (L < 1) continue; const n = L > 19 ? 2 : 1, g = L / n; for (let i = 0; i < n; i++) { const ww = g < 7.4 ? 0 : Math.min(5.6, g * (0.3 + M(4) * 0.08)), u = e > 0 ? z + g * i : a - g * i; courts.push(e > 0 ? [u, u + g - ww] : [u - g + ww, u]); if (ww) wings.push(e > 0 ? [u + g - ww, u + g] : [u - g, u - g + ww]); } }
  const A = oahSub(K, 0, w, cd, d), clay = K.clay, roofOf = [0, 1, 2, 3, 5, 0, 4][k];
  oahBody(K, A.R, SB_G, top, c); if (span) oahPitch(A, A.R, top, 1.5, "eave", 0.5, clay, c, { tiles: true, ridge: 0.4 }); else if (old) { oahRim(K, A.R, top, 0.5, c, 0); const G = A.F; sbQ(G, 0, w, 0, top, top + 0.5, c); oahBox(G, 0, w, top + 0.5, top + 0.62, -0.3, 0.12, K.white, "ftu", "f"); sbWall(G, 0.02, -0.3, w - 0.02, -0.3, 0, -1, top - 0.05, top + 0.62, shade(c, 0.9)); oahLid(G, 0, w, cd - d, 0, top, K.top); } else oahSlab(A, A.R, top, 0.24, 1);
  for (const [p, q] of courts) {   // the flats at the back of a court: a door and a window each, and a gallery to the upper ones
    const G = A.F, n = sbRound((q - p) / 3.4, 1), g = (q - p) / n; for (let f = 0; f < b.floors; f++) for (let i = 0; i < n; i++) { const t = p + g * i, y = f ? y1 + (f - 1) * fh : SB_G; oahFine(K, () => sbQ(G, t + g * 0.1, t + g * 0.1 + 0.9, 0.02, y + 0.05, y + 2.15, b.accent)); oahWin(K, G, t + g * 0.68, y + 0.9, g * 0.42, 1.3, { fr, crop: span ? OAH_FRENCH : SB_TWO }); }
    if (two) { oahBox(G, p, q, y1 - 0.1, y1 + 0.08, 0, 1.15, fr, "ftu", "fu"); oahRail(K, G, p, q, y1 + 0.08, 1.15, old ? 1 : [0, 2, 1][Mi(5, 3)], !old && Mi(5, 3) === 0 ? lerpColor(b.accent, K.white, 0.35) : fr); }
    // The garden, and a low wall or an arch to the street.
    const m = (p + q) / 2, L = q - p; oahFine(K, () => { sbFlat(K.F, p + 0.02, q - 0.02, -cd + 0.02, -0.02, SB_G + 0.018, 0xd9c29a); sbFlat(K.F, m - 0.7, m + 0.7, -cd + 0.05, -0.02, SB_G + 0.03, 0xf0e4d0); for (const [e, kk, h] of [[-0.3, 2, 3.2], [0.27, 0, 1.2]] as const) if (L > 4 && (kk === 0 || courts.length < 3 || (p > w / 2) === K.left)) oacPlant(b, s, b.a0 + m + L * e, b.n0 + cd * (kk === 2 ? 0.55 : 0.3), SB_G, h, kk, b.model + kk); });
    const yw = SB_G + 0.85; for (const [u, v] of [[p, m - 1], [m + 1, q]]) if (v - u > 0.4) { oahBox(K.F, u, v, SB_G, yw, -0.2, 0, !old && Mi(6, 2) ? K.stone : c, "ftbe", "f"); } if (span && L > 3.4) { for (const e of [m - 1.35, m + 0.95]) oahBox(K.F, e, e + 0.4, SB_G, SB_G + 3, -0.4, 0, c, "feb", "f"); sbArch(K.F, m - 0.95, m + 0.95, SB_G + 2, 0.95, SB_G + 3.25, 0, c, 6); oahArchBack(K, K.F, m - 0.95, m + 0.95, SB_G + 2, 0.95, SB_G + 3.25, 0.4, c, 6); oahBox(K.F, m - 1.55, m + 1.55, SB_G + 3.25, SB_G + 3.4, -0.45, 0.1, clay, "ftbe", "ft"); oahBox(K.F, m - 1.35, m - 0.95, SB_G + 3, SB_G + 3.25, -0.4, 0, c, "fbl"); oahBox(K.F, m + 0.95, m + 1.35, SB_G + 3, SB_G + 3.25, -0.4, 0, c, "fbr"); }
  }
  wings.forEach(([p, q], wi) => {
    const own = wi === 0, W = oahSub(K, p, q, 0, cd), L = q - p, set = own ? D : 0, low = oahIn(W.R, set), G = oahFace(K, p, q), B = oahFace(K, p, q, set), pc = !old && M(7) < 0.4 ? (wi % 2 ? lerpColor(b.accent, K.white, 0.5) : c) : c;
    if (set) { oahBody(K, low, SB_G, y1, pc); if (two) oahBody(K, W.R, y1, top, pc); if (old) oahPorch(K, p, q, D, SB_G + 2.1, y1, c, { arch: true, pw: 0.4, pitch: 2.4 }); else { if (!two) oahBox(K.F, p, q, y1 - 0.22, y1, -0.25, 0, K.white, "fub", "f"); oahStilts(K, p + 0.05, q - 0.05, y1 - (two ? 0 : 0.22), 2.8, K.white, 0.07); sbFlat(K.F, p + 0.02, q - 0.02, -D, 0, y1 - 0.02, shade(K.white, 0.8), -1); } } else oahBody(K, W.R, SB_G, top, pc);
    // The wing's front: a window either side of the door, or one of three panels on a wing without it.
    if (own) for (const [u, v] of [[0, K.k0 - p - 0.25], [K.k1 - p + 0.25, L]]) { if (v - u > 1.3) oahWin(K, B, (u + v) / 2, SB_G + 0.95, Math.min(1.7, v - u - 0.5), 1.35, { fr, crop: span ? OAH_FRENCH : SB_TWO }); }
    else if (span) oahWin(K, G, L / 2, SB_G + 0.8, Math.min(1.7, L * 0.4), 1.25, { round: true, fr: shade(c, 0.86) });
    else { const v = Mi(8, 3), y2 = SB_G + 2.7; if (v === 0) oahWin(K, G, L / 2, SB_G + 0.9, L * 0.55, 1.4, { fr, crop: SB_TWO }); else if (v === 1) { const m = s.mark(); oacBreeze(G, L * 0.12, L * 0.88, SB_G + 0.05, y2, 0.02, K.white, shade(b.wall, 0.64), Mi(96, 3), 0.75); s.fineFrom(m + 6); } else { oahSkin(G, 0.013, L * 0.45, SB_G, y1, K.stone); oahWin(K, G, L * 0.74, SB_G + 0.9, L * 0.4, 1.4, { fr, crop: SB_TWO }); } }
    for (let f = 1; f < b.floors; f++) { const y = y1 + (f - 1) * fh, n = L > 7 ? 2 : 1; for (let i = 0; i < n; i++) oahWin(K, G, L * (i + 0.5) / n, y + 0.85, Math.min(span ? 1.2 : 2.6, L / n * 0.6), 1.4, { fr, crop: span ? OAH_FRENCH : SB_TWO, sh: span ? b.accent : undefined }); if (span && L > 3) { const o = oahClip(G, y, 0.75); oahBox(G, L * 0.18, L * 0.82, y, y + 0.14, 0, o, fr, "ftue", "f"); oahRail(K, G, L * 0.18, L * 0.82, y + 0.14, o, 1, fr, 0.85); } }
    // (The side walls on the court.)
    for (const e of [1, 2]) if (e === 1 ? p > 0.1 : q < w - 0.1) { const S = sbFace(b, s, { ...W.R, n0: W.R.n0 + set }, e); S.c0 = false; for (let f = 0; f < b.floors; f++) oahWin(K, S, S.L * 0.5, (f ? y1 + (f - 1) * fh : SB_G) + 0.9, 1.5, 1.3, { fr, crop: SB_TWO }); }
    if (span) oahPitch(W, W.R, top, k === 1 ? 1.2 : Math.min(1.7, 0.4 + L * 0.2), k === 1 ? "hip" : "gable", 0.45, clay, c, { tiles: k === 1 }); else if (old) { const G2 = W.F; oahRim(W, W.R, top, 0.6, pc, 0.35); oahCrest(K, G2, wi % 2 ? [[0, top + 0.6], [L, top + 0.6]] : [[0, top + 0.6], [L * 0.3, top + 0.6], [L * 0.3, top + 1], [L * 0.7, top + 1], [L * 0.7, top + 0.6], [L, top + 0.6]], top, pc, 0.35); oahLid(G2, 0, L, -cd, 0, top, K.top); oahFine(K, () => { for (const u of [0.25, 0.45]) sbQ(G2, 0.02, L - 0.02, 0.014, top + u - 0.05, top + u + 0.03, b.accent); }); }
    else oahTop(W, k === 5 ? (wi % 2 ? 4 : 0) : roofOf, top + (k === 5 ? 0.5 * (1 - wi % 2) : 0), 1, M(9) < 0.6 ? undefined : pc, 0.95), k === 5 && !(wi % 2) && oahBody(K, W.R, top, top + 0.5, pc);
  });
  oahSides(K, top, (q) => (courts.some(([p, v]) => (q === 1 ? p < 0.1 : v > w - 0.1)) ? cd + 0.4 : cd * 0.2 + D + 0.4), span ? "round" : "wide", fr, b.floors, fh); if (M(50) < 0.5) oahLamps(K, M(51) < 0.5); oahEntry(K, c, fr, span && !D ? 2 : 0); oahGarden(K, sbRound(w / 3.4, 3, 7), courts, false);
};

// Flats on stilts over a shaded car port. The model picks the composition of the upper front, and the roof over it.
const oahStilt: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, D } = K, k = Mi(3, 8), c = b.wall, up = b.floors - 1, fh = 2.9, y1 = Math.max(K.ky + 0.04, k > 2 && k !== 5 && b.n0 < 1 ? SB_LOW + 0.03 : SB_G + 2.9), top = y1 + up * fh, deep = 5.4, ac = b.accent, mid = lerpColor(ac, K.white, 0.45), L1 = K.left, y = (f: number) => y1 + fh * f;
  // The ground: the back wall in shade, the entrance's own box, a store room of stone or pierced blocks at the far end, and the stilts.
  const a = Math.max(0, K.k0 - 0.5), z = Math.min(w, K.k1 + 0.5), dc = [K.stone, K.white, mid][Mi(4, 3)], back = oahIn(R, deep), E0 = a < 0.8 ? 0 : a, E1 = z > w - 0.8 ? w : z; oahBody(K, back, SB_G, y1, shade(c, 0.72)); { const lit = M(50) < 0.75, q = lit ? OAH_CREAM : shade(K.white, 0.72), u = y1 - 0.01; oahLit(F, [0.012, -deep, u], [w - 0.012, -deep, u], [w - 0.012, 0, u], [0.012, 0, u], [0, 0, -1], q, lit ? OAH_LAMP : -1); } oahFine(K, () => sbFlat(F, 0.02, w - 0.02, -deep, b.n0 - 0.05, SB_G + 0.012, 0xc9beac));
  oahBody(K, { ...oahIn(R, D, E0, w - E1), n1: back.n0 }, SB_G, y1, dc); if (dc === K.stone) oahDoorSkin(K, oahFace(K, E0, E1, D), E0, y1, dc);
  const s0 = L1 ? 0 : w - Math.min(3.2, w * 0.18), s1 = s0 + Math.min(3.2, w * 0.18); { const G = oahFace(K, s0, s1, 0.5), m = s.mark(); oahBody(K, { ...oahIn(R, 0.5, s0, w - s1), n1: back.n0 }, SB_G, y1, c); if (M(5) < 0.5) { oacBreeze(G, 0.1, G.L - 0.1, SB_G + 0.05, y1 - 0.1, 0.02, K.white, shade(c, 0.62), Mi(96, 3), 0.7); s.fineFrom(m + 30); } else oahSkin(G, 0.012, G.L - 0.012, SB_G, y1, K.stone); }
  // (A lit ceiling is above the eye from the lane, and the back wall under it shines in its own colour between the two boxes.)
  if (M(50) < 0.75) { const B = sbFace(b, s, back, 0), lo = L1 ? s1 : 0.02, hi = L1 ? w - 0.02 : s0; for (const [p, q] of [[lo, Math.min(E0, hi)], [Math.max(E1, lo), hi]]) if (q - p > 0.3) sbQ(B, p, q, 0.014, SB_G + 0.03, y1 - 0.02, lerpColor(shade(c, 0.72), OAH_CREAM, 0.3), OAH_NEON); }
  oahStilts(K, L1 ? s1 : 0.05, L1 ? w - 0.05 : s0, y1, 3.4 + M(6), K.white, 0.08);
  oahBody(K, R, y1, top, c, null, up); oahBox(F, 0, w, y1 - 0.02, y1 + 0.24, 0, 0.1, K.white, "ftu", "f");
  const win = (p: number, q: number, f: number, h = 1.35) => oahWin(K, F, (p + q) / 2, y(f) + 0.85, q - p, h, { crop: SB_TWO, fr: K.white }), bz = (p: number, q: number, ya: number, yb: number, e = 0.9, o = 0.03) => { const m = s.mark(); oacBreeze(F, p, q, ya, yb, o, K.white, shade(c, 0.62), Mi(96, 3), e); s.fineFrom(m + 6); };
  const rows = (p: number, q: number) => { for (let f = 0; f < up; f++) { const n = sbRound((q - p) / 3.6, 1), g = (q - p) / n; for (let i = 0; i < n; i++) win(p + g * (i + 0.16), p + g * (i + 0.84), f); } };
  let roof = [0, 0, 1, 4, 2, 1, 0, 3][k]; if (M(7) < 0.35) roof = [4, 5, 0, 6, 0, 2, 5, 6][k];
  if (k === 0) {   // a blank wall with a star on it, and windows beside
    const p = L1 ? 0 : w * 0.56, q = L1 ? w * 0.44 : w, m = (p + q) / 2, my = (y1 + top) / 2, r = Math.min((q - p) * 0.4, (top - y1) * 0.42); sbQ(F, p + 0.02, q - 0.02, 0.014, y1 + 0.24, top, mid); for (let i = 0; i < 8; i++) { const g = Math.PI * i / 4 + 0.2, l = i % 2 ? r * 0.62 : r, x = Math.cos(g), v = Math.sin(g), e = r * 0.09; sbTri(F, [m - v * e, 0.04 + (i % 2) * 0.012, my + x * e], [m + v * e, 0.04 + (i % 2) * 0.012, my - x * e], [m + x * l, 0.04 + (i % 2) * 0.012, my + v * l], [0, 1, 0], i % 2 ? 0xf4c23c : K.white); } rows(L1 ? q + 0.2 : 0.2, L1 ? w - 0.2 : p - 0.2);
  } else if (k === 1) {   // blocks of colour in a white frame
    const n = sbRound(w / 2.6, 4, 9), g = w / n; for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) { const j = (i * 2 + f * 3 + b.model) % 5; if (j < 3) sbPic(F, g * i, g * (i + 1), 0.02, y(f) + 0.1, y(f + 1), SB_TWO, 0xffffff, K.cell + i, f); else sbQ(F, g * i, g * (i + 1), 0.02, y(f) + 0.1, y(f + 1), j === 3 ? ac : mid); } oahFine(K, () => { for (let i = 1; i < n; i++) oahBox(F, g * i - 0.07, g * i + 0.07, y1 + 0.24, top, 0, 0.12, K.white, "fe"); }); for (let f = 1; f < up; f++) oahBox(F, 0, w, y(f) - 0.02, y(f) + 0.18, 0, 0.13, K.white, "ftu");
  } else if (k === 2) { const p = w * 0.3, q = w * 0.7; bz(p, q, y1 + 0.24, top + 0.02, 1); rows(0.2, p - 0.2); rows(q + 0.2, w - 0.2); oahBox(F, p - 0.16, p, y1, top, 0, 0.3, K.white, "fe"); oahBox(F, q, q + 0.16, y1, top, 0, 0.3, K.white, "fe"); }   // a pierced panel over the stair
  else if (k === 3) { const n = sbRound(w / 1.7, 6, 12), g = w / n; oahTiled(K, F, 0.1, w - 0.1, 0.02, y1 + 0.1, fh, up, SB_TWO[0], 3.4, 0xffffff); for (let i = 0; i <= n; i++) oahBox(F, Math.min(w - 0.15, Math.max(0.013, g * i - 0.06)), Math.min(w - 0.013, Math.max(0.14, g * i + 0.06)), y1, top + 0.02, 0, Math.min(0.75, F.high), i % 3 === 1 ? ac : K.white, "fe"); }   // fins
  else if (k === 4 || k === 7) {   // balconies, with walls of colour between
    const o = oahClip(F, y1, 1.1), n = sbRound(w / 4.4, 2, 6), g = w / n; oahTiled(K, F, 0.1, w - 0.1, 0.02, y1 + 0.1, fh, up, SB_GLASS4[0], 3.4, 0xffffff); for (let f = 0; f < up; f++) { oahBox(F, 0, w, y(f) - 0.02, y(f) + 0.18, 0, o, K.white, "ftu", "fu"); oahRail(K, F, 0.05, w - 0.05, y(f) + 0.18, o - 0.02, k === 4 ? 0 : 2, k === 4 ? c : K.white, 0.85); } for (let i = 0; i <= n; i++) oahBox(F, Math.max(0.013, Math.min(w - 0.16, g * i - 0.07)), Math.min(w - 0.013, Math.max(0.16, g * i + 0.07)), y1 + 0.18, top + 0.02, 0, o - 0.12, [ac, mid, K.white][i % 3], "fe");
  } else if (k === 5) {   // diamonds across a band between the windows
    const p = L1 ? w * 0.62 : 0.2, q = L1 ? w - 0.2 : w * 0.38; rows(p, q); const u = L1 ? 0.3 : w * 0.42, v = L1 ? w * 0.58 : w - 0.3, n = sbRound((v - u) / 1.5, 3, 7), g = (v - u) / n, m2 = up > 1 ? 4 : 2, h = (top - y1 - 0.4) / m2; sbQ(F, u, v, 0.014, y1 + 0.24, top, K.white); for (let i = 0; i < n; i++) for (let j = 0; j < m2; j++) { const x = u + g * (i + 0.5), yy = y1 + 0.32 + h * (j + 0.5), col = [ac, c, mid][(i + j * 2) % 3], e = 0.028; sbTri(F, [x - g * 0.48, e, yy], [x + g * 0.48, e, yy], [x, e, yy + h * 0.48], [0, 1, 0], col); sbTri(F, [x - g * 0.48, e, yy], [x + g * 0.48, e, yy], [x, e, yy - h * 0.48], [0, 1, 0], col); }
  } else {   // a long picture frame round ribbons of glass
    const p = w * 0.05, q = w * 0.95, o = Math.min(0.8, F.high); for (let f = 0; f < up; f++) { sbQ(F, p, q, 0.02, y(f) + 0.35, y(f) + 1, mid); sbQ(F, p, q, 0.02, y(f) + 1, y(f) + 2.5, 0xffffff, SB_TWO[0], K.cell++, sbRound((q - p) / 3, 2), 34 / 128, 84 / 128); } oahBox(F, p - 0.16, q + 0.16, y1 + 0.1, y1 + 0.32, 0, o, ac, "ftue", "fte"); oahBox(F, p - 0.16, q + 0.16, top - 0.42, top - 0.2, 0, o, ac, "ftue", "fue"); for (const t of [p - 0.16, q]) oahBox(F, t, t + 0.16, y1 + 0.32, top - 0.42, 0, o, ac, "fe", "fe");
  }
  oahTop(K, roof, top, 1.2, roof === 4 || M(8) < 0.5 ? c : undefined, 1.15); oahStrips(K, y1, fh, up, c); oahEntry(K, dc, K.white); oahGarden(K, 2, [[0, w]]);
};

// Terraced flats of the convention years, earth-coloured, each storey standing back over the one below. The model picks arches, vaulted tops, sloped walls between the
// flats, flats shifted in and out, soft adobe parapets, or a brow of tiles to each terrace.
const oahTerrace: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, d, D } = K, k = Mi(3, 6), c = b.wall, n = b.floors, fh = 2.95, y1 = Math.max(K.ky + 0.08, SB_G + 3), step = Math.min(k === 3 ? 1.1 : 1.9, (d - 5) / Math.max(1, n - 1)), y = (f: number) => (f ? y1 + fh * (f - 1) : SB_G), top = y(n), u = sbRound(w / (4.3 + M(1) * 0.8), 2, 7), g = w / u, dark = shade(c, 0.8), brow = K.wood, set = (f: number) => (f ? step * f : D), clay = K.clay;
  const clear = (a: number, z: number) => z < K.k0 - 0.1 || a > K.k1 + 0.1;
  for (let f = 0; f < n; f++) {
    const rec = 0.9, arch = (k === 0 || (k === 1 && f === n - 1)), x = set(f), Q = oahIn(R, f ? x + rec : D || 0.012), G = sbFace(b, s, { ...R, n0: R.n0 + x }, 0), B = sbFace(b, s, Q, 0), h = y(f + 1) - y(f);
    const shift = (i: number) => (k === 3 && f ? ((i + f) % 2 ? 1.5 : 0) : 0);
    if (!f) {
      oahBody(K, Q, SB_G, y1, c, shade(c, 0.9)); if (D) { if (k === 0 || k === 1) oahPorch(K, 0, w, D, SB_G + 2.1, y1, c, { arch: true, pw: 0.55, pitch: g * 0.8 }); else { oahPorch(K, 0, w, D, y1 - 0.45, y1, c, { pw: 0.4, pitch: g }); } sbFlat(F, 0.012, w - 0.012, -D, 0, y1 + 0.005, shade(c, 0.95)); }
      for (let i = 0; i < u; i++) { const ww = Math.min(2.2, g * 0.55), m = g * (i + 0.5); if (clear(m - ww / 2 - 0.15, m + ww / 2 + 0.15)) oahWin(K, B, m, SB_G + 0.7, ww, 1.6, { crop: SB_TWO, fr: brow }); }
    } else {
      oahBody(K, Q, y(f), y(f + 1), k === 0 ? shade(c, 0.86) : c, shade(c, 0.9)); oahTiled(K, B, 0.4, w - 0.4, 0.02, y(f), h, 1, SB_GLASS4[0], 3.4);
      for (let i = 0; i <= u; i++) if (k !== 3) oahBox(G, Math.max(0.013, g * i - 0.17), Math.min(w - 0.013, g * i + 0.17), y(f), y(f + 1) - (arch ? 0 : 0.35), -rec, 0, c, "fe");
      if (arch) for (let i = 0; i < u; i++) { const a = g * i + 0.17, z = g * (i + 1) - 0.17, r = Math.min((z - a) / 2, 1.25); const yb = y(f + 1) - 0.24; sbQ(G, a, z, 0, yb, y(f + 1), c); oahFine(K, () => sbArch(G, a, z, yb - r - 0.01, r, yb, 0, c, 4)); }
      else if (k !== 3) oahBox(G, 0, w, y(f + 1) - 0.35, y(f + 1), -rec, 0, k === 5 ? brow : c, "fu", "fu");
      if (k === 3) for (let i = 0; i < u; i++) if (!shift(i)) { const P = { ...oahIn(R, x, g * i + 0.02, w - g * (i + 1) + 0.02), n1: Q.n0 + 0.3 }, H = sbFace(b, s, P, 0); H.c0 = H.c1 = false; oahBody(K, P, y(f), y(f + 1) - 0.1, i % 3 === 1 ? shade(c, 1.08) : c, shade(c, 0.95)); oahWin(K, H, H.L / 2, y(f) + 0.75, H.L * 0.62, 1.55, { crop: SB_TWO, fr: brow }); }
      if (k !== 3) sbFlat(G, 0.013, w - 0.013, -rec - 0.15, 0, y(f + 1) + 0.005, shade(c, 0.95));   // (It laps over the roof of the rooms behind.)
      // The parapet of the terrace below, with plants along it.
      const T = sbFace(b, s, { ...R, n0: R.n0 + (f > 1 ? set(f - 1) : 0) }, 0), py = y(f), ph = 0.8;
      if (k === 4) { const m = w > 24 ? u - u % 2 : 2 * u; oahCrest(K, T, Array.from({ length: m + 1 }, (_, i): [number, number] => [w * i / m, py + (i % 2 ? 1.05 : 0.6)]), py, c, 0.3); } else if (k === 5) { const e = oahClip(T, py - 0.07, 0.5); sbSlope(T, [0.015, e, py - 0.05], [w - 0.015, e, py - 0.05], [w - 0.015, -0.4, py + 0.75], [0.015, -0.4, py + 0.75], [0, 1, 1], clay); sbFlat(T, 0.015, w - 0.015, -0.1, e, py - 0.06, brow, -1); oahFine(K, () => { sbWall(T, 0.015, -0.4, w - 0.015, -0.4, 0, -1, py, py + 0.75, c); const q = sbRound(w / 1.6, 6, 18); for (let i = 1; i < q; i++) { const t = w * i / q; sbSlope(T, [t - 0.08, e, py - 0.035], [t + 0.08, e, py - 0.035], [t + 0.08, -0.4, py + 0.765], [t - 0.08, -0.4, py + 0.765], [0, 1, 1], shade(clay, 0.86)); } }); }
      else oahBox(T, 0, w, py, py + ph, -0.24, 0, k === 0 ? shade(c, 1.05) : c, "ftb", "ft");
      oahFine(K, () => { for (let i = 0; i < u; i++) if (M(20 + i + f * 7) < 0.45) { const m = g * (i + 0.3 + 0.4 * M(50 + i)), q = [0x7f9a5c, 0x9ab46a, 0xe0408a][(i + f) % 3]; for (const [e, l, h] of [[-0.45, 0.6, 0.5], [0.2, 0.75, 0.75], [0.7, 0.5, 0.4]]) sbTri(T, [m + e - l, -0.2 - l, py + ph - 0.1], [m + e + l, -0.2 - l, py + ph - 0.1], [m + e + 0.1, -0.2 - l, py + ph + h], [0, 1, 0], shade(q, 0.9 + l * 0.2)), sbTri(T, [m + e - l, -0.2 - l, py + ph - 0.1], [m + e + l, -0.2 - l, py + ph - 0.1], [m + e, -0.2 - l, py], [0, 1, 0], shade(q, 0.8)), sbSlope(T, [m + e - l, -0.215 - l, py + ph - 0.1], [m + e + 0.1, -0.215 - l, py + ph + h], [m + e + l, -0.215 - l, py + ph - 0.1], [m + e, -0.215 - l, py], [0, -1, 0], shade(q, 0.85)); } });
    }
    // The ends of the storey on a street or over a lower neighbour are the boxes' own walls.
  }
  const x = set(n - 1), A = oahSub(K, 0, w, n > 1 ? x : 0, d);
  if (k === 1) { const L: [number, number][] = []; for (let i = 0; i < u; i++) { const P = oacArc(g * i, g * (i + 1), top + 0.02, Math.min(1.6, g * 0.36), u > 5 ? 3 : 4); L.push(...(i ? P.slice(1) : P)); } oahRoof(A, L, 0.35, 0.26, { top: shade(c, 1.06), edge: shade(c, 1.08), under: dark }); oahFill(A, L, top, 0, c); }
  else if (k === 5) oahPitch(A, A.R, top, 1.5, "eave", 0.5, clay, c, { tiles: true, ridge: 0.35, edge: brow });
  else { oahRim(A, A.R, top, 0.55, c, 0); if (k === 4) { oahCrest(K, A.F, oahSoft(0, w, top + 1, 0.5), top, c, 0.35); oahBeams(K, A.F, 0.4, w - 0.4, top - 0.3, brow, 1.3); } else if (k === 3) { for (let i = 0; i < u; i++) oahBox(A.F, g * i, g * (i + 1), top - 0.1, top + (i % 2 ? 0.45 : 1.1), -1.6, i % 2 ? -0.4 : 0, i % 2 ? shade(c, 1.06) : c, "fetbu", "fetb"); } else oahBox(A.F, 0, w, top - 0.06, top + 0.6, -0.3, 0.02, shade(c, 1.05), "ftb", "ftb"); }
  if (k === 2) for (let i = 0; i <= u; i++) {   // walls between the flats that slope from the roof to the ground
    const a = Math.max(0.013, Math.min(w - 0.42, g * i - 0.2)), z = a + 0.4, low = !clear(a, z) || D > 0, f0 = low ? y1 : SB_G + 0.02, o0 = low ? 0.02 : Math.max(0.03, Math.min(F.low - 0.05, 0.5)), o1 = -x - 0.2, yt = top + 0.75;
    sbSlope(F, [a, o0, f0], [z, o0, f0], [z, o1, yt], [a, o1, yt], [0, 1, 0.5], shade(c, 1.07)); for (const [t, e] of [[a, -1], [z, 1]]) sbTri(F, [t, o0, f0], [t, o1 - 0.4, f0], [t, o1, yt], [e, 0, 0], c); oahFine(K, () => sbSlope(F, [a, o1 - 0.4, f0], [z, o1 - 0.4, f0], [z, o1, yt], [a, o1, yt], [0, -1, 0], c));
  }
  if (k === 4) { const t = K.left ? w * 0.2 : w * 0.8, r = 1.5, [xx, zz] = sbPt(F, t, -x - 0.6); s.tubeSeg(xx, (y1 + top + 1.7) / 2, zz, r, top + 1.7 - y1, shade(c, 1.05), 8); s.cone(xx, top + 1.7 + 0.25, zz, r, 0.5, shade(c, 0.94), 8); }   // a round stair
  oahSides(K, y1, D + 0.8, "small", brow); for (let f = 1; f < n; f++) for (const q of K.fr) if (q) { const S = sbFace(b, s, oahIn(R, set(f) + 1), q); for (let i = 0; i < 2; i++) oahWin(K, S, S.L * (0.3 + i * 0.4), y(f) + 0.85, 1.3, 1.35, { crop: SB_TWO, fr: brow }); }
  oahEntry(K, c, brow); oahGarden(K, sbRound(w / 3.4, 3, 7));
};

// Bands of rammed earth over t0..t1 of a face.
const oahEarth = (K: OahKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number) => oahFine(K, () => { let y = y0 + 0.2; for (let i = 0; y < y1 - 0.3 && i < 12; i++) { const h = 0.16 + 0.3 * K.M(100 + i); sbQ(F, t0, t1, 0.013, y, Math.min(y1, y + h), lerpColor(c, [0x9a5a3a, 0xf2e0c0, 0xb87a50][i % 3], 0.3)); y += h + 0.2 + 0.4 * K.M(120 + i); } });
// A new desert house: walls of rammed earth, boxes of rusted steel, big glass and a thin roof. The model picks how they are stacked.
const oahDune: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, d, D } = K, k = Mi(3, 7), n = b.floors, up = n - 1, metal = b.mat === "metal", earth = b.mat === "stone" ? b.wall : lerpColor(metal ? 0xd8b48c : b.wall, 0xc99a70, 0.55), rust = metal ? b.wall : lerpColor(b.accent, 0xa8603a, 0.8), white = b.mat === "stucco" ? b.wall : K.white, fh = 3, y1 = Math.max(K.ky + 0.08, SB_G + 3.05), top = y1 + up * fh, L1 = K.left, y = (f: number) => (f ? y1 + fh * (f - 1) : SB_G);
  const glass = (t0: number, t1: number, x: number, ya: number, yb: number) => { const G = oahFace(K, t0, t1, x), g = Math.max(1, Math.round((yb - ya) / fh)); if (g > 1) oahTiled(K, G, 0.05, G.L - 0.05, 0.02, ya, (yb - ya) / g, g, SB_GLASS4[0], 3, 0xffffff, rust); else oahGlass(K, G, 0.05, G.L - 0.05, 0.02, ya + 0.08, yb - 0.05, rust, 1.8); };
  const wall = (t0: number, t1: number, x: number, ya: number, yb: number, c = earth, lid = true, n1 = 0) => { oahBody(K, oahIn(R, x, t0, w - t1, n1), ya, yb, c, lid ? shade(c, 0.95) : null); if (c !== earth) return; const G = oahFace(K, t0, t1, x), door = ya < K.ky && K.door > t0 && K.door < t1; for (const [p, q] of door ? [[0.01, K.k0 - t0], [K.k1 - t0, t1 - t0 - 0.01]] : [[0.01, t1 - t0 - 0.01]]) if (q - p > 0.05) oahEarth(K, G, p, q, ya, yb, c); };
  const da = K.k0 - 0.3 < 1 ? 0 : K.k0 - 0.3, dz = w - K.k1 - 0.3 < 1 ? w : K.k1 + 0.3, far = (u: number) => (L1 ? [0, da * u] : [w - (w - dz) * u, w]) as [number, number], rest = (u: number) => (L1 ? [da * u, da] : [dz, w - (w - dz) * u]) as [number, number], o = Math.min(F.high, 0.85);
  const slab = (yy: number, R2 = R, out = 1.3, c = K.white) => oahSlab(K, R2, yy, 0.2, out, c, K.top, 0.6), ground = (dc: number, p: number, gx = 1.4) => { wall(da, dz, D, SB_G, y1, dc); const [f0, f1] = far(p), [r0, r1] = rest(p); if (f1 - f0 > 0.1) wall(f0, f1, 0, SB_G, y1); if (r1 - r0 > 0.1) { wall(r0, r1, gx, SB_G, y1, white); glass(r0, r1, gx, SB_G, y1); } const [q0, q1] = L1 ? [dz, w] : [0, da]; if (q1 - q0 > 0.1) wall(q0, q1, 0.3, SB_G, y1, dc === earth ? white : earth); };
  K.warm = M(50) < 0.5;
  if (k === 0) {   // a roof that floats over it all on a strip of glass
    ground(earth, 0.45); const t2 = top; if (up) { const x = L1 ? [0, w * 0.68] : [w * 0.32, w]; wall(x[0], x[1], 0.8, y1, t2, white); glass(x[0] + 0.4, x[1] - 0.4, 0.8, y1 + 0.2, t2); } const S = up ? oahIn(R, 1.6, L1 ? 0.6 : w * 0.32 + 0.6, L1 ? w * 0.32 + 0.6 : 0.6, 0.8) : oahIn(R, 1.6, 0.6, 0.6, 0.8), G = sbFace(b, s, S, 0); oahBody(K, S, t2, t2 + 0.65, white); oahGlass(K, G, 0.05, G.L - 0.05, 0.02, t2 + 0.03, t2 + 0.63, rust, 2, K.warm); slab(t2 + 0.65, up ? oahIn(R, 0.2, L1 ? 0 : w * 0.3, L1 ? w * 0.3 : 0) : R, 1.6); if (up) oahSlab(K, oahIn(R, 0, 0, 0, 0.02), y1, 0.16, 0.5, rust, K.top); else oahStilts(K, 0.2, w - 0.2, t2 + 0.65, w, rust, 0.07, -0.15);
  } else if (k === 1) {   // a box of rusted steel pushed out over the ground floor, or standing on it at one end
    ground(earth, 0.5); const yb = y1, h = up ? top - y1 : 1.5, [p, q] = L1 ? [0, Math.max(w * 0.6, 4)] : [Math.min(w * 0.4, w - 4), w]; const Q = oahSub(K, p, q, 0, d * 0.8), x = up ? 0 : 1.2, B = oahIn(Q.R, x), G = sbFace(Q.b, s, B, 0); oahBody(K, B, yb, yb + h + 0.2, rust); sbFlat(G, 0, q - p, B.n0 - B.n1, 0, yb + h + 0.2, shade(rust, 0.9)); oahFine(K, () => sbFlat(G, 0, q - p, B.n0 - B.n1, 0, yb, shade(rust, 0.7), -1)); const e = up ? o : 0.4; for (const [t, tt] of [[0, 0.2], [q - p - 0.2, q - p]]) oahBox(G, t, tt, yb, yb + h + 0.2, 0, e, rust, "fe", "fe"); oahBox(G, 0.2, q - p - 0.2, yb, yb + 0.2, 0, e, rust, "ftu", "ftu"); oahBox(G, 0.2, q - p - 0.2, yb + h, yb + h + 0.2, 0, e, rust, "ftu", "ftu"); if (up > 1) oahTiled(K, G, 0.2, q - p - 0.2, 0.02, yb + 0.2, (h - 0.2) / up, up, SB_GLASS4[0], 3); else oahGlass(K, G, 0.2, q - p - 0.2, 0.02, yb + 0.2, yb + h, shade(rust, 0.8), 1.8); const [u, v] = L1 ? [q, w] : [0, p]; if (v - u > 0.3) oahSlab(K, oahIn(R, 0, u, w - v), y1, 0.2, 1);
  } else if (k === 2) {   // two tall walls of earth with glass between
    const tw = Math.min(2.6, w * 0.17), t2 = top + 0.9, p: [number, number] = [0, Math.min(tw, da > 0.2 ? da : tw)], q: [number, number] = [w - tw, w]; const free = ([u, v]: [number, number]) => v < K.k0 - 0.1 || u > K.k1 + 0.1, pa = free(p) ? p[1] : 0.03, qa = free(q) ? q[0] : w - 0.03, gx = Math.max(D, 1.6) + 0.5; wall(pa, qa, gx, SB_G, top, white, true, 0.03); glass(pa + 0.07, qa - 0.07, gx, SB_G, top); if (K.warm) sbQ(oahFace(K, pa + 0.12, qa - 0.12, gx), 0, qa - pa - 0.24, 0.12, top - 0.2, top - 0.02, OAH_CREAM, OAH_LAMP); wall(Math.max(da + 0.01, 0.045), Math.min(dz - 0.01, w - 0.045), D, SB_G, y1, rust, up > 0, 0.045); for (const [i, [u, v]] of [p, q].entries()) if (free([u, v])) wall(u + (i ? 0 : 0.012), v - (i ? 0.012 : 0), i === (L1 ? 0 : 1) ? 0 : 0.9, SB_G, i === (L1 ? 0 : 1) ? t2 + 0.6 : t2); oahSlab(K, oahIn(R, 0.35, pa, w - qa, 0.03), top, 0.2, 1.2, K.white, K.top);   // (The roof lies between the walls, which pass it.)
  } else if (k === 3 || k === 6) {   // one steel roof tipped or folded over walls of earth, or sheds of different heights in a row
    if (k === 6) { const m = w > 12 ? 3 : 2, cut = Array.from({ length: m + 1 }, (_, i) => (i === 0 ? 0 : i === m ? w : oahCut(K, i / m, 0.3))); for (let i = 0; i < m; i++) { const [u, v] = [cut[i], cut[i + 1]]; if (v - u < 0.6) continue; const door = K.door > u && K.door < v, x = door ? D : [0.9, 0, 1.4][(i + Mi(5, 3)) % 3], yy = y1 + Math.max(0, up - (i + Mi(5, 2)) % 2) * fh, W = oahSub(K, u, v, x, d), c = [earth, white, rust][(i + Mi(6, 3)) % 3]; wall(u, v, x, SB_G, yy, c, false); const line: [number, number][] = i % 2 ? [[0, yy + 1.7], [v - u, yy + 0.1]] : [[0, yy + 0.1], [v - u, yy + 1.7]]; oahRoof(W, line, 0.5, 0.18, { top: c === rust ? K.top : rust, edge: c === rust ? K.white : rust }); oahFill(W, line, yy, 0, c); if (door) { for (const [e, z] of [[0, K.k0 - u - 0.2], [K.k1 - u + 0.2, v - u]]) if (z - e > 0.9) oahGlass(K, W.F, e + 0.15, z - 0.15, 0.02, SB_G + 0.1, y1 - 0.4, K.white); } else oahGlass(K, W.F, (v - u) * 0.14, (v - u) * 0.86, 0.03, SB_G + 0.1, y1 - 0.4, K.white); for (let f = 1; y(f) < yy - 0.5; f++) oahGlass(K, W.F, (v - u) * 0.14, (v - u) * 0.86, 0.03, y(f) + 0.5, y(f) + 2.4, K.white); } }
    else { ground(white, 0.6); if (up) { wall(0, w, 0.9, y1, top, white, false); glass(w * 0.12, w * 0.88, 0.9, y1 + 0.2, top); } const v = L1 ? 0.36 : 0.64, e = top + 0.08, line: [number, number][] = M(7) < 0.5 ? [[0, L1 ? e + 1.9 : e], [w, L1 ? e : e + 1.9]] : [[0, e + 0.9 + (L1 ? 0.6 : 0)], [w * (1 - v), e], [w, e + 0.9 + (L1 ? 0 : 0.6)]]; oahRoof(K, line, 1.6, 0.18, { top: rust, edge: rust, under: K.wood }); oahFill(K, line, top, up ? -0.9 : -1.4); }
  } else if (k === 4) {   // boxes shifted over each other
    ground(earth, 0.6); const cs = [white, rust, earth]; for (let f = 1; f < Math.max(2, n); f++) { const l = f % 2 === (L1 ? 1 : 0), p = l ? 0 : w * 0.24, q = l ? w * 0.76 : w, h = up ? fh : 1.35, x = f % 2 ? (up ? 0 : 1.5) : 1.5, yy = y1 + fh * (f - 1), c = cs[(f + Mi(5, 2)) % 3]; wall(p, q, x, yy, yy + h, c); const G = oahFace(K, p, q, x); oahFine(K, () => sbFlat(G, 0, q - p, x - d, 0, yy + 0.02, shade(c, 0.7), -1)); const e = l ? 0.5 : (q - p) * 0.35; if (up) { oahGlass(K, G, e, e + (q - p) * 0.55, 0.03, yy + 0.35, yy + h - 0.45, K.white, 1.8); oahBox(G, e - 0.15, e + (q - p) * 0.55 + 0.15, yy + h - 0.45, yy + h - 0.3, 0, 0.6, K.white, "fetu", "f"); } else oahGlass(K, G, 0.2, q - p - 0.2, 0.02, yy + 0.25, yy + h - 0.2, K.white, 1.8); oahSlab(K, oahIn(R, x, p, w - q), yy + h, 0.16, 0.5, K.white, K.top, 0.4); }
  } else {   // a ribbon of steel up one end, over and down
    ground(earth, 0.35); const t2 = top + 0.35, [p, q] = L1 ? [0.013, w - 0.013] : [0.013, w - 0.013], tk = 0.32, side = L1 ? p : q - tk; if (up) { wall(0.4, w - 0.4, 1, y1, top, white); glass(0.5, w - 0.5, 1, y1 + 0.05, top); } const lim = oahClip(F, SB_LOW + 1, 1) - 0.01, G = F; oahBox(G, p, q, t2, t2 + tk, -d + 0.02, lim, rust, "fetub", "fetu"); oahBox(G, side, side + tk, y1, t2, -d + 0.02, lim, rust, "feb", "fe"); if (K.k0 - 0.1 > side + tk || K.k1 + 0.1 < side) oahBox(G, side, side + tk, SB_G, y1, -d + 0.02, Math.min(lim, Math.max(0.02, F.low - 0.05)), rust, "feb", "fe"); const e = L1 ? w * 0.55 : 0.013; oahBox(G, e, e + w * 0.45 - 0.02, y1, y1 + tk, -1.2, lim, rust, "fetu", "fetu"); const H = oahIn(R, 1.2, 0.5, 0.5, 0.5); oahBody(K, H, top, t2, white);
  }
  { const all = k === 2 || k === 3; oahSides(K, all ? top : y1, D + 1.8, "wide", rust, all ? n : 1, fh); } oahEntry(K, k === 2 ? rust : earth, rust); oahGarden(K, sbRound(w / 2.6, 3, 5));
};

// New flats behind sliding pierced screens, under a shaped roof. The model picks the screens' order and the roof.
const oahLoft: SbDraw = (b, _g, s, rnd) => {
  const K = oahStart(b, s, rnd), { M, Mi, R, F, w, d, D } = K, k = Mi(3, 7), c = b.wall, fh = 3.05, y1 = Math.max(K.ky + 0.1, SB_G + 3.6), up = b.floors - 1, top = y1 + up * fh, u = sbRound(w / 4, 3, 8), g = w / u, y = (f: number) => y1 + fh * f, rec = 1.3, scr = b.mat === "metal" ? b.wall : lerpColor(b.accent, 0xd8a070, 0.45), pale = lerpColor(c, K.white, 0.6), body = b.mat === "metal" ? K.white : c;
  // The ground floor: glass and stone, a little back, and the entrance.
  const gx = D || 0; oahBody(K, oahIn(R, gx), SB_G, y1, K.stone); const G0 = oahFace(K, 0, w, gx); oahDoorSkin(K, G0, 0, y1, K.stone); for (const [a, z] of [[0.4, K.k0 - 0.3], [K.k1 + 0.3, w - 0.4]]) if (z - a > 1.2) { const m = z - a > 7 ? (K.left ? z - (z - a) * 0.6 : a + (z - a) * 0.6) : 0; oahGlass(K, G0, K.left && m ? m : a, !K.left && m ? m : z, 0.03, SB_G + 0.1, y1 - 0.4, K.white, 1.9); } if (gx) { sbFlat(F, 0.012, w - 0.012, -gx, 0, y1 - 0.012, K.wood, -1); oahStilts(K, 0.1, w - 0.1, y1, g * 1.5, K.white, 0.12); }
  // A panel of screen, with its slots or holes.
  const lit = M(50) < 0.5, slots = M(5) < 0.5, panel = (a: number, z: number, f: number, o: number, col: number, h = 1) => {
    const ya = y(f) + 0.2, yb = y(f + h) - 0.16, n = slots ? 3 : 2, e = (z - a) / n; sbQ(F, a, z, o, ya, yb, lit && col === pale ? lerpColor(pale, OAH_CREAM, 0.6) : col, lit && col === pale ? OAH_NEON : -1);
    oahFine(K, () => { for (let i = 0; i < n; i++) { if (slots) { sbQ(F, a + e * (i + 0.3), a + e * (i + 0.7), o + 0.014, ya + 0.25, yb - 0.25, shade(col, 0.66)); continue; } const x = a + e * (i + 0.5), yy = ya + (yb - ya) * (i % 2 ? 0.66 : 0.34), r = e * 0.4; for (const q of [1.5, -1.5]) sbTri(F, [x - r, o + 0.014, yy], [x + r, o + 0.014, yy], [x, o + 0.014, yy + r * q], [0, 1, 0], shade(col, 0.62)); } });
  };
  const B = oahIn(R, rec); let T = K, roofY = top;
  oahBody(K, B, y1, top, body, null, up); const H = sbFace(b, s, B, 0); oahTiled(K, H, 0.1, w - 0.1, 0.02, y1, fh, up, SB_GLASS4[0], 3.6);
  if (k === 0 || k === 4) oahLid(H, 0, w, B.n0 - B.n1, 0, top, shade(body, 0.9)); else for (const q of [1, 2, 3]) { const S = sbFace(b, s, B, q); sbQ(S, 0, S.L, 0, top, top + 0.16, body); }   // (The roof's own walls start at the top of the last floor's slab.)
  for (const q of [0, 1] as const) { const t = q ? w - 0.25 : 0.013; oahBox(F, t, t + 0.237, y1, top, -rec, 0, body, q ? "fl" : "fr", q ? "fl" : "fr"); sbWall(F, q ? w : 0, -rec, q ? w : 0, 0, q ? 1 : -1, 0, y1, top, body); }
  for (let f = 0; f <= up; f++) oahBox(F, 0, w, y(f) - 0.14, y(f) + 0.16, -rec, 0.02, k === 4 ? body : K.white, "ftu", "fu");
  { const e = k === 4 ? body : K.white; for (const [t, x] of [[0.013, -1], [w - 0.013, 1]] as const) sbWall(F, t, -rec, t, 0.02, x, 0, top - 0.02, top + 0.16, e); if (k === 0 || k === 4) sbWall(F, 0.013, -rec, w - 0.013, -rec, 0, -1, top - 0.05, top + 0.16, shade(e, 0.92)); }   // (The top slab's ends, and its back over the flat roof.)
  if (k === 0 || k === 3 || k === 5) { for (let f = 0; f < up; f++) for (let i = 0; i < u; i++) { const r = M(20 + f * 11 + i), at = k === 0 ? ((i + f) % 2 ? 0.04 : 0.46) : r * 0.45; if (k !== 0 && r > 0.8) continue; panel(g * i + g * at + 0.06, g * i + g * (at + 0.5), f, -0.06, k === 5 && (i + f) % 3 === 0 ? lerpColor(b.accent, K.white, 0.2) : (i + f) % 4 === 0 ? pale : scr); } }
  else if (k === 1) { for (let i = 0; i < u; i++) { if (i % 2) panel(g * i + 0.05, g * (i + 1) - 0.05, 0, -0.06, i % 4 === 1 ? scr : pale, up); else for (let f = 0; f < up; f++) oahRail(K, F, g * i + 0.05, g * (i + 1) - 0.05, y(f) + 0.16, -0.06, 0, pale, 0.9); } }
  else if (k === 2) { for (let f = 0; f < up; f++) { const n = 2 * u; for (let i = 0; i < n; i++) { const h = 0.85 + 0.55 * Math.sin(Math.PI * 2 * i / n * 1.5 + f * 1.1), o = 0.03; sbQ(F, w * i / n + 0.03, w * (i + 0.86) / n, o, y(f) + 0.16, y(f) + 0.16 + h, i % 2 ? scr : shade(scr, 1.12)); } } }
  else if (k === 4) { for (let f = 0; f < up; f++) for (let i = 0; i < u; i++) { if ((i + f) % 2) { oahRail(K, F, g * i + 0.13, g * (i + 1) - 0.13, y(f) + 0.16, -0.1, 0, pale, 0.85); continue; } const o = Math.min(0.55, F.high), a = g * i + 0.12, z = g * (i + 1) - 0.12, ya = y(f) + 0.02, yb = y(f + 1) - 0.02, fc = (i + f * 2) % 3 ? scr : K.white; for (const [p, q] of [[a, a + 0.15], [z - 0.15, z]]) oahBox(F, p, q, ya, yb, -rec, o, fc, "fe"); oahBox(F, a + 0.15, z - 0.15, ya, ya + 0.16, 0.03, o, fc, "fu"); oahBox(F, a + 0.15, z - 0.15, yb - 0.16, yb, 0.03, o, fc, "ft"); } }
  else { for (let f = 0; f < up; f++) for (let i = 0; i < u; i++) { const e = (i + f * 1) / (u + up) * 2.2 % 1; if (Math.abs(e - 0.5) < 0.34) panel(g * i + 0.04, g * (i + 1) - 0.04, f, -0.06, Math.abs(e - 0.5) < 0.15 ? scr : pale); else oahRail(K, F, g * i + 0.04, g * (i + 1) - 0.04, y(f) + 0.16, -0.06, 1, K.white); } }
  // The roof: over a strip of glass, or straight on the walls.
  if (k === 0 || k === 4) { const Q = oahIn(R, 2.4, k ? w * 0.1 : 1, k ? w * 0.3 : 1, 1), G = sbFace(b, s, Q, 0), h = k ? 2.6 : 0.9; oahBody(K, Q, top, top + h, pale); oahGlass(K, G, 0.1, G.L - 0.1, 0.02, top + 0.18, top + h - 0.05, K.white, 2); if (k) oahRail(K, F, 0.05, w - 0.05, top + 0.16, -0.06, 0, body, 0.85); roofY = top + h; T = k ? oahSub(K, w * 0.05, w * 0.75, 1.2, d) : K; oahTop(T, 0, roofY, 1.6); if (!k) oahStilts({ ...K, E: null, door: -9 }, 0.1, w - 0.1, roofY, g * 2, K.white, 0.08, -0.2, top); else { const G2 = sbFace(b, s, T.R, 0); oahFine(K, () => { for (const t of [0.3, G2.L - 0.3]) { const [x, zz] = sbPt(G2, t, 0.1); s.tubeSeg(x, top + h / 2, zz, 0.07, h, K.white, 4); } }); } }
  else oahTop(K, [0, 1, 6, 3, 0, 2, 4][k], top + 0.16, 1.2, k === 3 ? pale : undefined, k === 2 ? 1.9 : k === 1 ? 1.7 : 1.5, -rec + 0.03);
  oahStrips(K, y1, fh, up, body, rec + 0.4, [scr, pale, scr]); oahSides(K, y1, gx + 1, "wide", K.white); oahEntry(K, K.stone, K.white); oahGarden(K, sbRound(w / 3.4, 3, 6));
};

export const OASISHOUSE_TYPES: Record<string, BuildingType> = {
  adobehouse: { draw: oahAdobe, years: [1884, 1930], width: [7, 16], depth: [8, 13], floors: [1, 2], mats: ["stucco"], corner: "may",
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.recess, 0, 0, 2], w: 4 }, { e: [ENTRY.recess, 2, 0, 1.7], w: 2 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 0.8 }], done: [] },
  dateranch: { draw: oahDateranch, years: [1900, 1938], width: [8, 18], depth: [9, 13], floors: [1, 1], mats: ["wood", "stone"], corner: "may",
    entries: [{ e: [ENTRY.recess, 0, 0, 2.2], w: 4 }, { e: [ENTRY.recess, 2, 0, 1.8], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.flush, 0], w: 1.5 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 0.8 }], done: [] },
  spanishhouse: { draw: oahSpanish, years: [1919, 1941], width: [8, 18], depth: [9, 14], floors: [1, 2], mats: ["stucco"], corner: "may",
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.recess, 0, 0, 2], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 1.8], w: 1.5 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 1 }], done: [] },
  roofhouse: { draw: oahRoofhouse, years: [1947, 1966], width: [9, 19], depth: [9, 14], floors: [1, 1], mats: ["stucco", "stone", "wood"], corner: "may",
    entries: [{ e: [ENTRY.flush, 3], w: 4 }, { e: [ENTRY.recess, 3, 0, 1.6], w: 3 }, { e: [ENTRY.recess, 1, 0, 2], w: 1.5 }, { e: [ENTRY.flush, 1], w: 1.5 }, { e: [ENTRY.flush, 5], w: 1 }], done: [] },
  patiohome: { draw: oahPatio, years: [1950, 1972], width: [9, 19], depth: [10, 14], floors: [1, 1], mats: ["stucco", "stone", "concrete"], corner: "may",
    entries: [{ e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.recess, 3, 0, 1.4], w: 2.5 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 5, 0, 1.6], w: 1 }, { e: [ENTRY.flush, 1], w: 1 }], done: [] },
  courtflats: { draw: oahCourt, years: [1934, 1972], width: [14, 42], depth: [12, 15], floors: [1, 2], mats: ["stucco"], corner: "may",
    entries: [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.recess, 2, 0, 1.7], w: 3 }, { e: [ENTRY.recess, 5, 0, 1.6], w: 1 }], done: [] },
  stiltflats: { draw: oahStilt, years: [1954, 1972], width: [12, 28], depth: [11, 15], floors: [2, 3], mats: ["stucco", "concrete"], corner: "may",
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 1, 0, 1.8], w: 3 }, { e: [ENTRY.recess, 4, 0, 2.2], w: 2 }, { e: [ENTRY.flush, 4], w: 1.5 }], done: [] },
  terracehomes: { draw: oahTerrace, years: [1968, 1988], width: [14, 42], depth: [12, 15], floors: [2, 4], mats: ["stucco", "concrete"], corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 2], w: 2.5 }, { e: [ENTRY.recess, 1, 0, 1.8], w: 3 }, { e: [ENTRY.recess, 5, 0, 2], w: 2 }, { e: [ENTRY.flush, 5], w: 1.5 }], done: [] },
  dunehouse: { draw: oahDune, years: [1990, 2023], width: [7, 19], depth: [9, 14], floors: [1, 3], mats: ["stone", "stucco", "metal"], corner: "may",
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.recess, 1, 0, 1.5], w: 2 }, { e: [ENTRY.recess, 3, 0, 1.4], w: 2 }], done: [] },
  screenloft: { draw: oahLoft, years: [1998, 2023], width: [12, 42], depth: [12, 15], floors: [3, 5], mats: ["metal", "stucco", "glass"], corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.8], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 1, 0, 1.6], w: 1.5 }], done: [] },
};
