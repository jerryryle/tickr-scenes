// Houses and small flats on street fronts (streetbuild.ts), as a hilly West Coast port built them from the
// 1870s on, and the lots left empty among them (`yard`).
//
// A drawer works in faces. A face (ShFace) is one wall of the building seen from outside it: `t` runs along
// it, `o` out of it, `y` up. The street front is the face shFront gives, and a flank the face shFlank
// gives, so one set of pieces (windows, bays, cornices) goes on either, and on a bay's canted sides too. A kit (ShKit) is
// what the pieces share: the building's batches, colours and storeys.
//
// What stands out over the pavement keeps to shOut's limits: nothing over it below 3.6 m, and at most
// 0.9 m above that.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Entry, EntryInk } from "./streetdoors.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, besides, standClear } from "./streetdoors.ts";
import { hash2 } from "./rng.ts";
import { CURB_H } from "./grid.ts";
import { FACE_OF, frontRect } from "./citykit.ts";
import { frontPt } from "./shapes.ts";
import { lerpColor, shade } from "./colour.ts";
import { facadeBox } from "./facade.ts";
import type { FacadeBand } from "./facade.ts";
import { FACADE, FACADE_KINDS } from "./facadetiles.ts";

type ShP3 = [number, number, number];
interface ShFace { pt: (t: number, o: number) => [number, number]; len: number; back: boolean; out: ShP3 }
function shFaceOf(pt: ShFace["pt"], len: number): ShFace {
  const [x0, z0] = pt(0, 0), [x1, z1] = pt(1, 0), [ox, oz] = pt(0, 1);
  // (Batch.wall faces (-dz, dx) of its run: `back` says that a run along +t would face inwards.)
  return { pt, len, back: -(z1 - z0) * (ox - x0) + (x1 - x0) * (oz - z0) < 0, out: [ox - x0, 0, oz - z0] };
}
const shFront = (b: Building) => shFaceOf((t, o) => frontPt(b.side, b.a0 + t, b.n0 - o), b.a1 - b.a0);
const shFlank = (b: Building, i: number) => shFaceOf((t, o) => frontPt(b.side, i ? b.a1 + o : b.a0 - o, b.n0 + t), b.d);
// The face along a line on face F from (ta, oa) to (tb, ob), its own t = 0 at the first: a bay's front or cheek.
function shSeg(F: ShFace, ta: number, oa: number, tb: number, ob: number): ShFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L;
  return shFaceOf((t, o) => F.pt(ta + ct * t - co * o, oa + co * t + ct * o), L);
}

interface ShKit {
  b: Building; g: Batch; s: Batch; rnd: Rand; F: ShFace; w: number; door: number;   // `door`: the front door's middle on the front face
  y: number[]; top: number;                 // each storey's floor (the ground floor's is up its entrance's steps), then the top of the walls
  E: Entry | null; k0: number; k1: number;  // its entrance (streetdoors.ts), if it has one of its own, and the stretch of the front that takes
  C: { t0: number; t1: number; y1: number; d: number } | null;   // the opening of a recessed entrance
  W: number; T: number; S: number;          // the wall's, the trim's and the blank sides' colours
  m: (salt: number, n: number) => number;   // the model's choice of n
  p: (salt: number, odds: number) => boolean;
  room: number; win: number;                // tells this house's lit rooms from its neighbours', and counts its windows
  drives: [number, number][];               // the stretches before its garage doors, which the front garden keeps open
  plain: boolean;                           // its front was redone: aluminium windows and no ornament
  sides: number[];                          // its flanks on a street
}
const shHas = (K: ShKit, what: string) => K.b.done.includes(what);
// How far a piece whose underside is `y` above the kerb may stand out from the front.
const shOut = (K: ShKit, want: number, y: number) => Math.min(want, y >= CURB_H + 3.6 ? K.b.n0 + 0.88 : Math.max(0, K.b.n0 - 0.07));

// ---- the pieces ------------------------------------------------------------------------------
function shPl(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, tile = -1, u0 = 0, uL = 0, v0 = 0, vL = 0) {
  const [p, q] = F.back ? [F.pt(t1, o), F.pt(t0, o)] : [F.pt(t0, o), F.pt(t1, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, tile, u0, uL, v0, vL);
}
const shAt = (F: ShFace, t: number, o: number, y: number): ShP3 => { const [x, z] = F.pt(t, o); return [x, y, z]; };
function shQuad(s: Batch, a: ShP3, b: ShP3, c: ShP3, d: ShP3, col: number, face: ShP3 = [0, 1, 0]) {
  s.tri(...a, ...b, ...c, col, face); s.tri(...a, ...c, ...d, col, face);
}
const SH_DOWN: ShP3 = [0, -1, 0];
// A plain back at o, for what shows from behind: it looks the other way than shPl's.
function shRear(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) {
  const [p, q] = F.back ? [F.pt(t0, o), F.pt(t1, o)] : [F.pt(t1, o), F.pt(t0, o)];
  s.wall(p[0], p[1], q[0], q[1], y0, y1, c, -1, 0, 0, 0, 0);
}
// A box against face F, from o0 to o1 out of it, without its back. One that stands free goes without its foot instead, and one behind
// a wall's surface without its front.
function shBox(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, open: "back" | "foot" | "front" = "back") {
  const [ax, az] = F.pt(t0, o0), [bx, bz] = F.pt(t1, o1), [ox, , oz] = F.out;
  const back = Math.abs(ox) > Math.abs(oz) ? (ox > 0 ? 1 : 0) : oz > 0 ? 5 : 4;
  s.boxOpen(open === "foot" ? 3 : open === "front" ? back ^ 1 : back, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, Math.abs(bx - ax), y1 - y0, Math.abs(bz - az), c);
}
// A level polygon over face F.
function shFlat(s: Batch, F: ShFace, pts: readonly (readonly [number, number])[], y: number, c: number, face: ShP3 = [0, 1, 0]) {
  const P = pts.map(([t, o]) => shAt(F, t, o, y));
  for (let i = 1; i + 1 < P.length; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, face);
}

// A wall's surface: a strip of a tile of its material with no window in it, repeated only where it can be.
// (Its boards and courses are counted up from `yb`.)
function shSkin(s: Batch, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, mat: Material, yb = y0) {
  const L = (t1 - t0) / 3.4, H = (y1 - y0) / 3.4, V = (y0 - yb) / 3.4, v = (k: number, n: number) => k + FACADE_KINDS * n;
  if (mat === "wood") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 0), 0.02, 0.26, V, H);
  else if (mat === "shingle") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.SIDING, 3), 0.02, 0.13, V, H);
  else if (mat === "brick") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.VICT_PLAIN, 0), 0, L, V, H);
  else if (mat === "metal") shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.INDUSTRIAL, 0), 0, L, 0.05, 0.6);
  else shPl(s, F, t0, t1, y0, y1, o, c, v(FACADE.BLANK, mat === "concrete" ? 1 : 0), 0, L, V, H);
}

// A stretch of the front wall, drawn round the opening of a recessed entrance.
function shRound(C: ShKit["C"], t0: number, t1: number, y0: number, y1: number, draw: (t0: number, t1: number, y0: number) => void) {
  if (!C) { draw(t0, t1, y0); return; }
  draw(t0, C.t0, y0); draw(C.t1, t1, y0);
  if (y1 > C.y1) draw(C.t0, C.t1, C.y1);
}

// The opening as a facing laid on the wall leaves it: a little smaller, over the wall's cut edge.
const shLapped = (C: ShKit["C"]) => C && { ...C, t0: C.t0 + 0.012, t1: C.t1 - 0.012, y1: C.y1 - 0.012 };

// Glass, as crops of the tiles' window panes: [tile, x, y, w, h] in the tile's pixels, y from its top. Which of a
// kind's crops a window shows is its tenant's (blinds, curtains).
type ShCrop = readonly [number, number, number, number, number];
const SH_V = FACADE_KINDS;
const SH_GLASS: Record<string, readonly ShCrop[]> = {
  sash: [[FACADE.SIDING, 46, 28, 36, 52], [FACADE.BRICK, 42, 30, 44, 62], [FACADE.VICT_SASH, 44, 24, 40, 74], [FACADE.VICT_SASH + SH_V, 44, 24, 40, 74]],
  lite: [[FACADE.RESIDENTIAL, 44, 24, 40, 60], [FACADE.RESIDENTIAL + SH_V, 44, 24, 40, 60], [FACADE.RESIDENTIAL + 2 * SH_V, 44, 24, 40, 60]],
  pane: [[FACADE.APARTMENT, 70, 22, 38, 48], [FACADE.APARTMENT + 2 * SH_V, 70, 22, 38, 48], [FACADE.SIDING + 2 * SH_V, 48, 22, 32, 66]],
  slide: [[FACADE.SIDING + SH_V, 36, 26, 56, 52], [FACADE.PUNCHED + 3 * SH_V, 36, 24, 56, 64], [FACADE.BRICK + 3 * SH_V, 42, 26, 44, 66]],
};
type ShGlass = "sash" | "lite" | "pane" | "slide";
function shGlass(K: ShKit, F: ShFace, t0: number, t1: number, y0: number, y1: number, o: number, kind: ShGlass) {
  const C = SH_GLASS[kind], [tile, x, y, w, h] = C[Math.floor(K.rnd() * C.length)], u = x / 128, uL = w / 128;
  shPl(K.s, F, t0, t1, y0, y1, o, 0xffffff, tile, K.room + K.win++ + u, uL, Math.floor(y0 / 2.5) + (128 - y - h) / 128, h / 128);
}
interface ShWin { kind?: ShGlass; frame?: number; c?: number; hood?: 0 | 1 | 2; keep?: boolean }
// A window with its middle at t, w by h of glass over its sill at y, in a frame that is a flat border of trim. Its hood is
// none, a moulding (1) or a pediment (2).
function shWin(K: ShKit, F: ShFace, t: number, y: number, w: number, h: number, q: ShWin = {}) {
  const f = K.plain ? 0.07 : q.frame ?? 0.14, kind = K.plain && q.kind !== "pane" ? "slide" : q.kind ?? "sash", c = K.plain ? 0xc4c6c4 : q.c ?? K.T;
  if (shHas(K, "bricked") && !q.keep && hash2(K.b.model, K.win, 77, 5) < 0.3) { K.win++; shPl(K.s, F, t - w / 2, t + w / 2, y, y + h, 0.02, shade(K.W, 0.8)); return; }
  shPl(K.s, F, t - w / 2 - f, t + w / 2 + f, y - f * 1.3, y + h + f, 0.02, c);
  shGlass(K, F, t - w / 2, t + w / 2, y, y + h, 0.035, kind);
  if (!q.hood || K.plain) return;
  const y1 = y + h + f, e = w / 2 + f + 0.08, d = F === K.F ? shOut(K, 0.2, y1) : 0.2;
  if (q.hood === 1) shBox(K.s, F, t - e, t + e, y1, y1 + 0.2, 0, d, c);
  else {
    const P = [shAt(F, t - e, d, y1 + 0.06), shAt(F, t + e, d, y1 + 0.06), shAt(F, t, d, y1 + 0.5)];
    K.s.tri(...P[0], ...P[1], ...P[2], c, F.out);
    shQuad(K.s, P[0], P[2], shAt(F, t, 0, y1 + 0.5), shAt(F, t - e, 0, y1 + 0.06), c); shQuad(K.s, P[1], P[2], shAt(F, t, 0, y1 + 0.5), shAt(F, t + e, 0, y1 + 0.06), c);
  }
}
// n windows spread evenly over t0..t1.
function shRow(K: ShKit, F: ShFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: ShWin = {}) {
  for (let i = 0; i < n; i++) shWin(K, F, t0 + ((t1 - t0) * (i + 0.5)) / n, y, w, h, q);
}

// A cornice across t0..t1 with its top at y, h deep and `proj` out, the shadow it throws on the wall under it, and n
// brackets.
function shCornice(K: ShKit, F: ShFace, t0: number, t1: number, y: number, h: number, proj: number, c: number, n = 0) {
  const { s } = K;
  shBox(s, F, t0, t1, y - h, y, 0, proj, c); shRear(s, F, t0, t1, y - h, y, 0.005, shade(c, 0.8));   // (its back shows over a parapet and past a corner)
  shPl(s, F, t0, t1, y - h - 0.3, y - h, 0.012, shade(K.W, 0.72));
  const m = s.mark(), bh = 0.65, w = 0.16, d = proj * 0.8;
  for (let i = 0; i < n; i++) {
    const t = t0 + 0.12 + ((t1 - t0 - 0.24 - w) * i) / (n - 1), A = shAt(F, t, d, y - h), B = shAt(F, t + w, d, y - h), C = shAt(F, t + w, 0.02, y - h - bh), D = shAt(F, t, 0.02, y - h - bh);
    shQuad(s, A, B, C, D, c, F.out);
    s.tri(...A, ...D, ...shAt(F, t, 0.02, y - h), shade(c, 0.8), [-1, 0, -1]); s.tri(...B, ...C, ...shAt(F, t + w, 0.02, y - h), shade(c, 0.8), [1, 0, 1]);
  }
  s.fineFrom(m);
}
// A front wall carried up over the roof by h: its street face is the wall's own.
function shParapet(K: ShKit, F: ShFace, t0: number, t1: number, y0: number, h: number, c: number, mat = K.b.mat) {
  shSkin(K.s, F, t0, t1, y0, y0 + h, 0, c, mat);
  shBox(K.s, F, t0 + 0.01, t1 - 0.01, y0 - 0.02, y0 + h - 0.01, -0.3, -0.02, shade(c, 0.85), "front");
}

interface ShStorey { y: number; h: number }   // a sill and the glass over it
interface ShBay { shape?: "cant" | "square" | "bow"; c?: number; kind?: ShGlass; panes?: number; cap?: number; frame?: number; base?: number; y1: number }
// A bay across t0..t1 of face F, `out` proud, from y0 to q.y1, with a window on each of its faces for each storey in
// `at`. `cap` is the colour of its own flat roof (left out where a cornice covers it), `base` of its underside.
function shBay(K: ShKit, F: ShFace, t0: number, t1: number, out: number, y0: number, at: readonly ShStorey[], q: ShBay) {
  const { s } = K, w = t1 - t0, shape = q.shape ?? "cant", c = q.c ?? K.W, y1 = q.y1;
  const k = shape === "cant" ? Math.min(out * 0.8, w * 0.24) : 0;
  const pts: [number, number][] = shape === "bow" ? [[t0, 0], [t0 + w * 0.09, out * 0.6], [t0 + w * 0.3, out], [t1 - w * 0.3, out], [t1 - w * 0.09, out * 0.6], [t1, 0]]
    : [[t0, 0], [t0 + k, out], [t1 - k, out], [t1, 0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const G = shSeg(F, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]), mid = i === (pts.length - 2) / 2, f = q.frame ?? 0.1;
    if (G.len < 0.05) continue;
    shSkin(s, G, 0, G.len, y0, y1, 0, mid ? c : shade(c, 0.88), K.plain ? "stucco" : K.b.mat);
    if (shape === "square" && !mid) continue;
    const n = mid ? q.panes ?? (G.len > 1.9 ? 2 : 1) : 1, cw = G.len / n;
    if (cw - 2 * f > 0.24) for (const e of at) for (let j = 0; j < n; j++) shWin(K, G, cw * (j + 0.5), e.y, cw - 2 * f - 0.14, e.h, { kind: q.kind, frame: f, keep: true });
  }
  shFlat(s, F, pts, y0, q.base ?? shade(c, 0.55), SH_DOWN);
  if (y0 > CURB_H + 1) shPl(s, F, t0, t1, K.E && F === K.F ? Math.max(y0 - 0.35, K.E.top + 0.56) : y0 - 0.35, y0, 0.016, shade(c, 0.68));   // (the shadow it throws on the wall)
  if (q.cap !== undefined) shFlat(s, F, pts, y1, q.cap);
}
// The sills and heights of the windows of storeys i to j-1.
const shLevels = (K: ShKit, i: number, j: number, sill: number, h: number): ShStorey[] => K.y.slice(i, j).map((y) => ({ y: y + sill, h }));

// How far the wall beside the front door is free, on its left and its right: `off` from its middle, or clear of its entrance.
const shL = (K: ShKit, off: number) => (K.E ? Math.min(K.door - off, K.k0 - 0.15) : K.door - off);
const shR = (K: ShKit, off: number) => (K.E ? Math.max(K.door + off, K.k1 + 0.15) : K.door + off);
// Whether what stands across t0..t1 of the front is clear of the entrance.
const shClear = (K: ShKit, t0: number, t1: number) => t1 <= K.k0 || t0 >= K.k1;
// The front door, at the wall: its leaf, a light over it, and its frame of trim, `wide` for a pair. A house with an entrance of
// its own has that in its place, in `ink`.
function shDoor(K: ShKit, q: { t?: number; h?: number; light?: number; w?: number; c?: number; arch?: number; dark?: boolean; ink?: EntryInk } = {}) {
  if (K.E && q.t === undefined) { drawEntry(K.s, K.b, { wood: K.plain ? 0xc4c6c4 : q.dark ? shade(K.T, 0.5) : K.T, ...q.ink }); return; }
  const { s, F } = K, t = q.t ?? K.door, w = q.w ?? 1.05, h = q.h ?? 2.2, l = q.light ?? 0.45, f = K.plain ? 0.08 : 0.16, y = CURB_H, c = q.c ?? K.b.accent;
  if (q.arch !== undefined) shPl(s, F, t - w / 2 - 0.45, t + w / 2 + 0.45, y, y + h + l + 0.5, 0.012, q.arch);
  shPl(s, F, t - w / 2 - f, t + w / 2 + f, y, y + h + l + f + (l ? 0.06 : 0), 0.022, K.plain ? 0xc4c6c4 : q.dark ? shade(K.T, 0.5) : K.T);
  shPl(s, F, t - w / 2, t + w / 2, y, y + h, 0.034, c);
  if (l) shGlass(K, F, t - w / 2, t + w / 2, y + h + 0.07, y + h + l + 0.06, 0.034, "pane");
  const m = s.mark();
  shGlass(K, F, t - w * 0.26, t + w * 0.26, y + h * 0.52, y + h * 0.88, 0.046, "pane");
  s.fineFrom(m);
}
// A narrow window `off` from the front door on its `dir` side, where the wall has room for it.
function shBeside(K: ShKit, dir: 1 | -1, off: number, y: number, w: number, h: number, q: ShWin = {}) {
  if (K.E) off = Math.max(off, (dir > 0 ? K.k1 - K.door : K.door - K.k0) + w / 2 + 0.2);
  const t = Math.max(w / 2 + 0.25, Math.min(K.w - w / 2 - 0.25, K.door + dir * off));
  if (K.E && !shClear(K, t - w / 2 - 0.15, t + w / 2 + 0.15)) return;
  if (Math.abs(t - K.door) > w / 2 + 0.95) shWin(K, K.F, t, y, w, h, q);
}
// A garage door, w by h, its middle at t: boards or panels in colour c.
function shGarage(K: ShKit, t: number, w: number, h: number, c: number, lit = false) {
  const { s, F } = K, y = CURB_H; K.drives.push([Math.max(0.02, t - w / 2 - 0.15), Math.min(K.w - 0.02, t + w / 2 + 0.15)]);
  shPl(s, F, t - w / 2 - 0.12, t + w / 2 + 0.12, y, y + h + 0.12, 0.014, shade(K.plain ? K.W : K.T, 0.8));
  shPl(s, F, t - w / 2, t + w / 2, y, y + h, 0.026, c, FACADE.SIDING + 2 * FACADE_KINDS, 0.02, 0.26, 0, 0.75);
  shPl(s, F, t - w / 2, t + w / 2, y + h - 0.16, y + h, 0.034, shade(c, 0.45));   // (the lintel's shadow)
  if (lit) shGlass(K, F, t - w / 2 + 0.15, t + w / 2 - 0.15, y + h - 0.62, y + h - 0.26, 0.034, "pane");
}
// Where a garage door w wide, or else a narrow one, fits on the ground floor clear of the front door: its middle and
// width, or null.
function shGarageAt(K: ShKit, w: number): [number, number] | null {
  const l = w / 2 + 0.25, r = K.w - w / 2 - 0.25, d = Math.max(2.2, w / 2 + 0.8);
  const best = K.door - l > r - K.door ? l : r;
  return (K.E ? shClear(K, best - w / 2 - 0.2, best + w / 2 + 0.2) : Math.abs(best - K.door) >= d) && l <= r ? [best, w] : w > 2.1 ? shGarageAt(K, 2.1) : null;
}
// The rest of the ground floor beside the front door: a garage door where the house has one, and windows of w by h over a
// sill at y in what is left of the wider side, and of the other where one fits.
function shGround(K: ShKit, q: { garage?: boolean; gc?: number; gw?: number; gh?: number; w: number; h: number; sill: number; max?: number; win?: ShWin; ends?: number }) {
  const e = q.ends ?? 0.3, [g, w] = (q.garage || shHas(K, "garage") ? shGarageAt(K, q.gw ?? 2.5) : null) ?? [null, 0];
  const spans: [number, number][] = [[e, shL(K, 0.95)], [shR(K, 0.95), K.w - e]];
  for (const [t0, t1] of spans) {
    let a = t0, b = t1;
    if (g !== null && g > t0 && g < t1) {
      shGarage(K, g, w, q.gh ?? 2.3, q.gc ?? lerpColor(K.T, K.W, 0.3), K.p(41, 0.4));
      if (g - t0 > t1 - g) b = g - w / 2 - 0.3; else a = g + w / 2 + 0.3;
    }
    const n = Math.min(q.max ?? 2, Math.floor((b - a + 0.25) / (q.w + 0.5)));
    if (n > 0) shRow(K, K.F, a, b, n, K.y[0] + q.sill, q.w, q.h, q.win);
    else if (b - a > 0.75) shWin(K, K.F, (a + b) / 2, K.y[0] + q.sill, b - a - 0.4, q.h, q.win);
  }
}

// ---- roofs --------------------------------------------------------------------------------------
// A gable roof over t0..t1 of face F, its ridge running back from it, its eaves at y and its ridge h higher. It starts
// `over` out from the face and ends at o1 (below 0), where its ridge stops `lean` short, so that its back slopes too. Its front triangle
// is in `fill`, its verge boards in `trim`.
function shGable(K: ShKit, F: ShFace, t0: number, t1: number, y: number, h: number, over: number, o1: number, roof: number, trim: number, fill: number, o = 0, lean = 0) {
  const { s } = K, tm = (t0 + t1) / 2, up = F.out, b = Math.min(0.3, h * 0.2), P = (t: number, oo: number, yy: number) => shAt(F, t, oo, yy);
  s.tri(...P(t0, o + 0.005, y), ...P(t1, o + 0.005, y), ...P(tm, o + 0.005, y + h), fill, up);
  s.tri(...P(t0, o1, y), ...P(t1, o1, y), ...P(tm, o1 + lean, y + h), lean ? roof : shade(K.S, 0.95), [-up[0], 0, -up[2]]);
  for (const t of [t0, t1]) {
    shQuad(s, P(t, over, y), P(tm, over, y + h), P(tm, o1 + lean - 0.02, y + h), P(t, o1 - 0.02, y), roof);
    shQuad(s, P(t, over + 0.005, y - b * 0.2), P(tm, over + 0.005, y + h), P(tm, over + 0.005, y + h - b * 1.4), P(t + Math.sign(tm - t) * b * 0.8, over + 0.005, y - b * 0.2), trim, up);
    if (over - o > 0.15) shQuad(s, P(t, over, y - 0.02), P(tm, over, y + h - 0.02), P(tm, o, y + h - 0.02), P(t, o, y - 0.02), shade(trim, 0.6), SH_DOWN);
  }
}
// A hipped roof over the whole house, from `over` before its front to its back, its eaves at y. They hang over a side street, and stop
// at the line of a neighbour's lot.
function shHip(K: ShKit, y: number, h: number, over: number, roof: number, trim: number, side = 0.25) {
  const { s, F, w } = K, d = K.b.d, r = Math.min(w / 2, d / 2) * 0.9, P = (t: number, o: number, yy: number) => shAt(F, t, o, yy);
  const e0 = K.b.flank[0] === "street" ? -side : 0, e1 = K.b.flank[1] === "street" ? w + side : w, fy = 0.2;
  const A = P(e0, over, y + fy), B = P(e1, over, y + fy), C = P(e1, -d, y + fy), D = P(e0, -d, y + fy), R0 = P(w / 2, over - r, y + fy + h), R1 = P(w / 2, -d + r, y + fy + h);
  s.tri(...A, ...B, ...R0, roof); s.tri(...C, ...D, ...R1, roof); shQuad(s, A, R0, R1, D, roof); shQuad(s, B, R0, R1, C, roof);
  shPl(s, F, e0, e1, y, y + fy, over, trim);
  shFlat(s, F, [[e0, 0], [e1, 0], [e1, over], [e0, over]], y, shade(trim, 0.55), SH_DOWN);
  for (const [e, i] of [[e0, 0], [e1, 1]] as const) shQuad(s, P(e, over, y), P(e, over, y + fy), P(e, -d, y + fy), P(e, -d, y), trim, shFlank(K.b, i).out);
  shRear(s, F, e0, e1, y, y + fy, -d, trim);
  for (const i of K.sides) shFlat(s, F, i ? [[w, -d], [e1, -d], [e1, 0], [w, 0]] : [[e0, -d], [0, -d], [0, 0], [e0, 0]], y, shade(trim, 0.55), SH_DOWN);
}
// A lean-to roof over t0..t1 of the front, from y0 at its edge, o0 out, up to y1 at o1, with its open ends closed.
function shLeanTo(K: ShKit, t0: number, t1: number, o0: number, y0: number, o1: number, y1: number, roof: number) {
  const { s, F } = K;
  shQuad(s, shAt(F, t0, o0, y0), shAt(F, t1, o0, y0), shAt(F, t1, o1, y1), shAt(F, t0, o1, y1), roof);
  for (const [t, i] of [[t0, 0], [t1, 1]] as const) s.tri(...shAt(F, t, o0, y0), ...shAt(F, t, o1, y0), ...shAt(F, t, o1, y1), K.T, shFlank(K.b, i).out);
}
// A dormer on a front slope: a window under a small gable `rise` high, its face at `o`, its foot at y.
function shDormer(K: ShKit, t: number, w: number, y: number, h: number, o: number, deep: number, roof: number, rise: number) {
  const { s, F } = K, a = t - w / 2, b = t + w / 2;
  shPl(s, F, a, b, y, y + h, o, K.W);
  shWin(K, shSeg(F, a, o, b, o), w / 2, y + 0.3, w - 0.55, h - 0.5);
  for (const [e, i] of [[a, 0], [b, 1]] as const) shQuad(s, shAt(F, e, o, y), shAt(F, e, o, y + h), shAt(F, e, o - deep, y + h), shAt(F, e, o - deep, y), shade(K.W, 0.85), shFlank(K.b, i).out);
  shGable(K, F, a - 0.15, b + 0.15, y + h, rise, o + 0.18, o - deep, roof, K.T, K.W, o);
}
// A flat roof's covering, and what stands on it: a skylight or a vent or two.
function shRoof(K: ShKit, y = K.top, o0 = 0) {
  const { s, F, w, rnd } = K, d = K.b.d, m = s.mark();
  shFlat(s, F, [[0, o0 - 0.01], [w, o0 - 0.01], [w, -d], [0, -d]], y - 0.004, K.b.roof);   // (out to the walls and a hair under their tops, which leaves no slit along its edge)
  const f = s.mark();
  for (let i = Math.floor(rnd() * 3); i > 0; i--) {
    const t = w * (0.15 + 0.3 * i), e = t + 0.4 + rnd() * 0.7, h = 0.35 + rnd() * 0.5, o = -d * (0.55 + 0.3 * rnd()) - 0.5, c = rnd() < 0.5 ? 0x8d9296 : 0x6d5a4c;
    if (!shHas(K, "solar")) shBox(s, F, t, e, y, y + h, o, -d * 0.5, c, "foot");   // (the panels take their place)
  }
  s.fineFrom(f); return m;
}

// ---- what owners have done since -------------------------------------------------------------------
// The edge of a thin roof slab from y to y1 over t0..t1, back from o0 to o1: its two ends and its back.
function shEdge(K: ShKit, t0: number, t1: number, o0: number, o1: number, y: number, y1: number, c: number) {
  for (const [t, i] of [[t0, 0], [t1, 1]] as const) shQuad(K.s, shAt(K.F, t, o0, y), shAt(K.F, t, o0, y1), shAt(K.F, t, o1, y1), shAt(K.F, t, o1, y), c, shFlank(K.b, i).out);
  shRear(K.s, K.F, t0, t1, y, y1, o1, c);
}
// A floor added on top, `back` in from the front, from y up by h. `over` is how high over y the old roof before it reaches at t: its
// windows stand clear of that, and one with no room left is not made.
function shAdded(K: ShKit, y: number, h: number, back: number, over: (t: number) => number = () => 0) {
  const { s, b, F, w } = K, c = [0x4c5358, 0xd9d6cc, 0x8a6a4c, K.W][K.m(61, 4)], e = 0.25, front = -back;
  const r = frontRect(b.side, b.a0 + e, b.a1 - e, b.n0 + back, b.n0 + b.d - 0.4);
  facadeBox(s, r.x0, r.z0, r.x1, r.z1, y, [{ tile: -1, floors: 1, floorH: h }], shade(c, 0.95));
  const G = shSeg(F, e, front, w - e, front), dark = 0x2e3236, n = Math.max(2, Math.round(G.len / 1.7)), p = (G.len - 0.7) / n;
  for (let i = 0; i < n; i++) {
    const t0 = 0.3 + p * i + (i ? 0.05 : 0), t1 = 0.35 + p * (i + 1) + (i < n - 1 ? 0 : 0.05), sill = Math.max(0.35, h - 2.25, ...[t0, (t0 + t1) / 2, t1].map((t) => over(e + t) + 0.25));
    if (h - 0.25 - sill < 0.6) { K.win++; K.rnd(); continue; }
    shPl(s, G, t0, t1, y + sill, y + h - 0.25, 0.02, dark); shGlass(K, G, 0.38 + p * i, 0.32 + p * (i + 1), y + sill + 0.08, y + h - 0.33, 0.035, "pane");
  }
  shFlat(s, F, [[0.05, front + 0.6], [w - 0.05, front + 0.6], [w - 0.05, 0.35 - b.d], [0.05, 0.35 - b.d]], y + h + 0.2, K.b.roof);
  shPl(s, F, 0.05, w - 0.05, y + h, y + h + 0.2, front + 0.6, dark); shEdge(K, 0.05, w - 0.05, front + 0.6, 0.35 - b.d, y + h, y + h + 0.2, dark);
  shFlat(s, F, [[0.05, front + 0.6], [w - 0.05, front + 0.6], [w - 0.05, front], [0.05, front]], y + h, 0x6c6a64, SH_DOWN);
}
// How high a gable or a hipped roof h high stands over its eaves at t of the front, `back` behind its edge where it is hipped.
const shOver = (K: ShKit, h: number, back = 99) => (t: number) => h * Math.max(0, Math.min(1 - Math.abs((2 * t) / K.w - 1), back / (Math.min(K.w, K.b.d) * 0.45)));
// A deck on a flat roof at y, behind the front, with its rail, a table's parasol or planters.
function shDeck(K: ShKit, y: number, o0: number, deep: number) {
  const { s, F, w } = K, m = s.mark(), glass = K.p(63, 0.5);
  shFlat(s, F, [[0.3, o0], [w - 0.3, o0], [w - 0.3, o0 - deep], [0.3, o0 - deep]], y + 0.14, 0x9a7a58);
  for (const draw of [shPl, shRear]) {
    draw(s, F, 0.3, w - 0.3, y + 1.05, y + 1.17, o0, glass ? 0xb8bcbe : 0x3a3430);
    for (let i = 0; i < 4; i++) { const t = 0.3 + ((w - 0.68) * i) / 3; draw(s, F, t, t + 0.08, y, y + 1.05, o0, glass ? 0xb8bcbe : 0x3a3430); }
  }
  { const t = 0.9 + K.rnd() * (w - 2.2); shBox(s, F, t, t + 0.7, y + 0.14, y + 0.6, o0 - 0.8, o0 - 0.25, 0x6a4a34, "foot"); s.ico(...shAt(F, t + 0.35, o0 - 0.5, y + 0.95), 0.5, 0x4c7a40); }
  s.fineFrom(m);
}
// Solar panels: on a flat roof at y two tilted rows, or flat on a slope whose foot and top are given.
function shSolar(K: ShKit, y: number, slope?: [ShP3, ShP3, ShP3, ShP3]) {
  const { s, F, w } = K, c = 0x1d2b48;
  if (slope) {
    const [a, b, e, f] = slope, mix = (u: number, v: number): ShP3 => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (f[i] * (1 - u) + e[i] * u) * v + (i === 1 ? 0.1 : 0)) as ShP3;
    for (const u of [0.1, 0.37]) shQuad(s, mix(u, 0.25), mix(u + 0.25, 0.25), mix(u + 0.25, 0.85), mix(u, 0.85), c);
    return;
  }
  for (const o of [-K.b.d * 0.6, -K.b.d * 0.6 - 2.2]) {
    const P = (t: number, oo: number, yy: number) => shAt(F, t, oo, yy);
    shQuad(s, P(0.8, o, y + 0.2), P(w - 0.8, o, y + 0.2), P(w - 0.8, o - 1.4, y + 0.95), P(0.8, o - 1.4, y + 0.95), c);
    shQuad(s, P(0.8, o - 1.4, y), P(w - 0.8, o - 1.4, y), P(w - 0.8, o - 1.4, y + 0.95), P(0.8, o - 1.4, y + 0.95), 0x8d9296, [-F.out[0], 0, -F.out[2]]);
  }
}
// A canvas awning over a window whose head is at y.
function shAwning(K: ShKit, F: ShFace, t: number, w: number, y: number, c: number) {
  const out = shOut(K, 0.75, y - 0.55), { s } = K;
  if (out < 0.35) return;
  const a = t - w / 2, b = t + w / 2, A = shAt(F, a, 0.05, y + 0.15), B = shAt(F, b, 0.05, y + 0.15), C = shAt(F, b, out, y - 0.35), D = shAt(F, a, out, y - 0.35);
  shQuad(s, A, B, C, D, c); shPl(s, F, a, b, y - 0.55, y - 0.35, out, shade(c, 0.82));
  s.tri(...A, ...D, ...shAt(F, a, 0.05, y - 0.35), shade(c, 0.7), shFlank(K.b, 0).out); s.tri(...B, ...C, ...shAt(F, b, 0.05, y - 0.35), shade(c, 0.7), shFlank(K.b, 1).out);
}
// The flat-roofed types' changes on top.
function shOnTop(K: ShKit, y = K.top, o0 = 0) {
  const st = shHas(K, "storey");
  if (st) shAdded(K, y, 2.85, Math.min(3.4, K.b.d * 0.3) - o0);
  if (shHas(K, "deck")) shDeck(K, y, o0 - 0.5, st ? 2.4 : 4);
  if (shHas(K, "solar")) shSolar(K, st ? y + 3.05 : y);
}

// ---- the kit --------------------------------------------------------------------------------------
// It starts a house: works out its storeys (`hs`, each one's height), and draws its solid body and its walls' surface.
// `tone` is how near the wall's colour its trim is painted (0 the trim's own, 1 the wall's).
function shStart(b: Building, g: Batch, s: Batch, rnd: Rand, hs: number[], q: { tone?: number; mat?: Material; tile?: number; low?: number; upto?: number; o?: number; course?: boolean } = {}): ShKit {
  const F = shFront(b), y = [CURB_H], h01 = (k: number) => hash2(b.model, k, 0x5e11, 9);
  hs = hs.map((h) => h * (0.95 + 0.1 * h01(91)));   // (no two builders' storeys are of one height)
  // (Its entrance's steps lift the ground floor, which is high enough for the entrance whatever its storeys are.)
  const E = entryOf(b), rise = E ? E.steps * SE_RISER : 0, cut = entryCut(b);
  if (E) hs[0] = Math.max(hs[0] + rise, E.top + (E.kind === ENTRY.porch ? 0.87 : 0.67) - CURB_H);
  for (const h of hs) y.push(y[y.length - 1] + h);
  const top = y[y.length - 1], plain = b.done.includes("reface"), W = b.wall, mat = plain ? "stucco" as const : q.mat ?? b.mat;
  const S = [shade(W, 0.86), lerpColor(W, 0xa39e94, 0.6), lerpColor(W, 0x8b857c, 0.45)][Math.floor(h01(90) * 3)];
  const K: ShKit = { b, g, s, rnd, F, w: b.a1 - b.a0, door: b.door - b.a0, y, top, W, E, k0: E ? E.keep[0] - b.a0 : 0, k1: E ? E.keep[1] - b.a0 : 0,
    C: cut && { t0: cut.a0 - b.a0, t1: cut.a1 - b.a0, y1: cut.y1, d: cut.d }, T: lerpColor(b.trim, W, q.tone ?? 0), S, m: (k, n) => Math.floor(h01(k) * n), p: (k, o) => h01(k) < o,
    room: Math.floor(rnd() * 90), win: 0, drives: [], plain, sides: ([0, 1] as const).filter((i) => b.flank[i] === "street") };
  // (The body stands 3 cm behind the faces that carry a surface of their own.)
  const a0 = b.a0 + (b.flank[0] === "street" ? 0.03 : 0), a1 = b.a1 - (b.flank[1] === "street" ? 0.03 : 0), nb = cut ? b.n0 + cut.d + 0.02 : b.n0 + 0.03, r = frontRect(b.side, a0, a1, nb, b.n0 + b.d);
  // (Its back, and a side on a gap, show the stock tiles' windows. facadeBox's sides are +z, +x, -z, -x.)
  const N = [[0, 1], [1, 0], [0, -1], [-1, 0]], sideOf = (f: ShFace) => N.findIndex(([x, z]) => x * f.out[0] + z * f.out[2] > 0.5), tile = q.tile ?? (b.mat === "wood" || b.mat === "shingle" ? FACADE.SIDING : FACADE.PUNCHED);
  const tiles = [tile, tile, tile, tile]; tiles[FACE_OF[b.side]] = -1;
  for (const i of [0, 1] as const) if (b.flank[i] !== "gap") tiles[sideOf(shFlank(b, i))] = -1;
  const bands: FacadeBand[] = hs[0] === hs[hs.length - 1] ? [{ tile: tiles, floors: hs.length, floorH: hs[0] }] : [{ tile: tiles, floors: 1, floorH: hs[0] }, { tile: tiles, floors: hs.length - 1, floorH: (top - y[1]) / (hs.length - 1) }];
  facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, bands, S);
  // (A recessed entrance leaves the body behind it, and a part on each side of it.)
  if (cut) for (const [p, e] of [[a0, cut.a0], [cut.a1, a1]]) { const f = frontRect(b.side, p, e, b.n0 + 0.03, nb); facadeBox(s, f.x0, f.z0, f.x1, f.z1, CURB_H, [{ tile: -1, floors: 1, floorH: top - CURB_H }], S); }
  shRound(K.C, 0, K.w, CURB_H, top, (t0, t1, yy) => shSkin(s, F, t0, t1, yy, top, 0, W, mat, CURB_H));
  for (const i of K.sides) shSkin(s, shFlank(b, i), 0, b.d, y[0], top, 0, W, mat);
  // (The 3 cm between a surface and the body show from behind: past the front beside a gap or a lower neighbour, and at a flank's far end.)
  for (const i of [0, 1] as const) if (b.flank[i] === "street") shRear(s, F, i ? K.w - 0.03 : 0, i ? K.w : 0.03, CURB_H, top, -b.d, S); else { const G = shFlank(b, i); shPl(s, G, 0, 0.03, CURB_H, top, 0, S); }
  y[0] += rise;
  if (rise > 0.3 && q.course !== false) {   // (the base under a raised ground floor)
    const c = lerpColor(shade(W, 0.8), 0x8d857a, 0.4), y1 = y[0] - 0.05;
    for (const [t0, t1] of [[0, K.k0], [K.k1, K.w]]) shPl(s, F, t0, t1, CURB_H, y1, 0.02, c);
    for (const i of K.sides) shPl(s, shFlank(b, i), 0, b.d, CURB_H, y1, 0.02, c);
  }
  return K;
}
const shStoreys = (n: number, ground: number, up: number) => Array.from({ length: n }, (_, i) => (i ? up : ground));
// Windows up a flank on a street, w by h over their sills, about every `every` m, clear of the corner by `from`.
function shSideWindows(K: ShKit, i: number, every: number, w: number, h: number, sill: number, q: ShWin = {}, from = 0.6, j0 = 0) {
  const G = shFlank(K.b, i), n = Math.max(1, Math.round((K.b.d - from - 0.6) / every));
  for (let f = j0; f + 1 < K.y.length; f++) shRow(K, G, from, K.b.d - 0.6, n, K.y[f] + sill, w, h, q);
}
// The front garden of a house set back from the pavement: grass, a path to the door, and by model a low wall, a
// hedge or pickets along it, open at the path and before a garage, and clear of a bay `bay` out.
function shGarden(K: ShKit, bay = 0) {
  const { g, s, F, w, rnd } = K, n0 = K.b.n0, y = CURB_H;
  if (n0 < 1.2) return;
  const o = n0 - 0.05, P = (t0: number, t1: number, o0: number, o1: number, yy: number, c: number) => shFlat(g, F, [[t0, o0], [t1, o0], [t1, o1], [t0, o1]], yy, c);
  const grass = [0x6f8a4e, 0x7d8f52, 0x8a8a5a][K.m(70, 3)], E = K.E, side = E?.kind === ENTRY.side, p0 = Math.max(0.02, side ? K.k0 : K.door - (E ? E.lane : 0.7)), p1 = Math.min(w - 0.02, side ? K.k1 : K.door + (E ? E.lane : 0.7));
  // (Side by side at one height, under the top of the doorstep that doors.ts lays.)
  for (const [e0, e1] of [[0.02, p0], [p1, w - 0.02]]) {
    for (const [t0, t1] of besides(e0, e1, K.drives)) P(t0, t1, 0.01, o, y + 0.02, grass);
    for (const [t0, t1] of K.drives) if (Math.min(t1, e1) > Math.max(t0, e0)) P(Math.max(t0, e0), Math.min(t1, e1), 0.01, o, y + 0.02, 0xa8a49a);
  }
  if (!E || side || n0 - E.out <= 0.4) P(p0, p1, 0.01, o, y + 0.02, 0xb9b2a4);   // (else drawEntry lays the path)
  const kind = K.m(71, 4), f0 = s.mark();
  for (const [t0, t1] of [[0.05, E ? Math.min(K.door - 1.18, K.k0 - 0.1) : K.door - 1.18], [E ? Math.max(K.door + 1.18, K.k1 + 0.1) : K.door + 1.18, w - 0.05]]) {
    if (t1 - t0 < 0.3) continue;
    const left = besides(t0, t1, K.drives);
    for (const [a, e] of left) {
      if (e - a < (K.drives.length ? 1.6 : 0.3)) continue;   // (no stub beside a drive)
      if (kind === 0) shBox(s, F, a, e, y, y + 0.55, o - 0.3, o - 0.05, 0xa9a396, "foot");
      else if (kind === 1) shBox(s, F, a, e, y, y + 0.95, Math.max(o - 0.6, bay), o - 0.08, 0x3f6238, "foot");
      else if (kind === 2) shPl(s, F, a, e, y, y + 0.9, o - 0.1, lerpColor(K.T, 0xffffff, 0.2), FACADE.INDUSTRIAL, 0, (e - a) / 1.6, 0.1, 0.3), shRear(s, F, a, e, y, y + 0.9, o - 0.1, lerpColor(K.T, 0x9a948a, 0.3));
    }
    for (let i = rnd() < 0.7 ? 1 : 2; i > 0; i--) {
      const r = 0.4 + rnd() * 0.35, t = t0 + r + rnd() * Math.max(0, t1 - t0 - 2 * r);
      if (t1 - t0 <= 2 * r) continue;
      const c = [0x4c7440, 0x6b8a48, 0x7a5a74, 0x3e5f3c][Math.floor(rnd() * 4)], turn = rnd() * 3, at = standClear(t, r, left);
      if (at !== null) s.ico(...shAt(F, at, Math.min(0.75, o - r - 0.2), y + r * 0.7), r, c, 0.9, turn);
    }
  }
  s.fineFrom(f0);
}

// ---- the types -----------------------------------------------------------------------------------
type ShDraw = BuildingType["draw"];

// The width of a bay `e` in from one end of the front: `bw`, or as much narrower, to a point, as clears the entrance.
function shBayW(K: ShKit, bw: number, left: boolean, e: number) {
  const room = K.E ? (left ? shL(K, 1.1) : K.w - shR(K, 1.1)) - e - 0.02 : bw;
  return room >= 1.9 && room < bw ? room : bw;
}

// A flat-fronted Victorian row house: tall windows in two or three columns, some of them in a slanted bay, under a deep
// bracketed cornice on a wall that hides the roof.
const shItalianate: ShDraw = (b, g, s, rnd) => {
  const K = shStart(b, g, s, rnd, shStoreys(b.floors, 3.85, 3.55), { tone: [0, 0.35, 0.7][Math.floor(hash2(b.model, 1, 3, 3) * 3)] }), { F, w, y, top } = K, n = b.floors;
  const lay = K.m(10, 4), hood = ([1, 2, 1, 0] as const)[K.m(11, 4)], ph = 0.75 + 0.35 * K.m(12, 3), wide = w > 6.6;   // (lay: 0 flat, 1 and 2 a bay to one side, 3 a bay with the door's column blank over it)
  const cols = wide ? 3 : 2, ww = K.p(13, 0.5) ? 0.95 : 1.1, wh = 2.15, proj = Math.min(0.75, b.n0 + 0.85);
  const left = lay === 1 || (lay === 3 && K.door > w / 2), bayW = shBayW(K, Math.min(3, w * 0.5), left, 0.3), bt = left ? 0.3 : w - 0.3 - bayW;
  shDoor(K, { h: 2.45, light: 0.6, arch: lerpColor(K.T, K.W, 0.4), ink: { hood: K.p(80, 0.6) } });
  const ground = lay !== 0 && b.n0 > 0.55 && (left ? bt + bayW < shL(K, 1.1) : bt > shR(K, 1.1));
  if (!ground) shGround(K, { w: 0.95, h: 1.95, sill: 1.05, max: 2, win: { hood: K.p(14, 0.5) ? 1 : 0 } });
  else shBeside(K, left ? 1 : -1, 1.5, y[0] + 1.05, 0.7, 1.95);
  if (!lay) for (let i = 1; i < n; i++) shRow(K, F, 0.25, w - 0.25, cols, y[i] + 0.75, ww, wh, { hood: K.plain ? 0 : i === n - 1 && hood === 2 ? 1 : hood });
  else {
    const y0 = ground ? CURB_H : y[1] - 0.05, out = shOut(K, 0.75, y0);
    shBay(K, F, bt, bt + bayW, out, y0, shLevels(K, ground ? 0 : 1, n, 0.8, 2.05), { y1: top - 0.35, panes: bayW > 2.7 ? 2 : 1, cap: K.plain ? b.roof : undefined });
    if (!K.plain) for (let i = ground ? 0 : 1; i < n; i++) if (i) shBand(K, bt, bt + bayW, out, y[i] - 0.05, 0.22);
    const c0 = left ? bt + bayW : 0.2, c1 = left ? w - 0.2 : bt;
    for (let i = 1; i < n; i++) shRow(K, F, c0, c1, c1 - c0 > 3 ? 2 : 1, y[i] + 0.75, ww, wh, { hood: hood === 2 ? 1 : hood });
  }
  // The false front, its cornice at the head of it, and a stepped or pedimented crest on some.
  const full = K.plain ? 0.5 : ph;
  shParapet(K, F, 0, w, top, full, K.W, K.plain ? "stucco" : b.mat);
  if (K.plain) shBox(s, F, 0.01, w - 0.01, top + full - 0.15, top + full + 0.03, 0, 0.06, 0xb9b6ac);
  else {
    shCornice(K, F, 0.01, w - 0.01, top + ph + 0.12, 0.34, proj, K.T, 4 + 2 * K.m(15, 2) + (wide ? 1 : 0));
    shPl(s, F, 0.02, w - 0.02, top - 0.32, top - 0.14, 0.015, K.T);
    if (K.p(16, 0.3)) { const c = w / 2, e = w * 0.2, yy = top + ph + 0.12; s.tri(...shAt(F, c - e, proj - 0.15, yy), ...shAt(F, c + e, proj - 0.15, yy), ...shAt(F, c, proj - 0.15, yy + 0.8), K.T, F.out); s.tri(...shAt(F, c - e, -0.19, yy), ...shAt(F, c + e, -0.19, yy), ...shAt(F, c, -0.19, yy + 0.8), shade(K.T, 0.8), [-F.out[0], 0, -F.out[2]]); shQuad(s, shAt(F, c - e, proj - 0.15, yy), shAt(F, c, proj - 0.15, yy + 0.8), shAt(F, c, -0.2, yy + 0.8), shAt(F, c - e, -0.2, yy), shade(K.T, 0.85)); shQuad(s, shAt(F, c + e, proj - 0.15, yy), shAt(F, c, proj - 0.15, yy + 0.8), shAt(F, c, -0.2, yy + 0.8), shAt(F, c + e, -0.2, yy), shade(K.T, 0.85)); }
  }
  for (const i of K.sides) {
    shSideWindows(K, i, 4.4, 0.95, 2.05, 0.85, { hood: 0 }, 1);
    const G = shFlank(b, i); if (!K.plain) { shParapet(K, G, 0.32, b.d, top, ph, K.W); shCornice(K, G, -proj + 0.02, b.d, top + ph + 0.11, 0.32, 0.45, K.T); }
  }
  shRoof(K); shOnTop(K);
};
// A moulding round a slanted bay (shBay's "cant") at y, h high.
function shBand(K: ShKit, t0: number, t1: number, out: number, y: number, h: number, c = K.T, F = K.F) {
  const k = Math.min(out * 0.8, (t1 - t0) * 0.24), P: [number, number][] = [[t0, 0], [t0 + k, out], [t1 - k, out], [t1, 0]];
  for (let i = 0; i < 3; i++) { const G = shSeg(F, ...P[i], ...P[i + 1]); shPl(K.s, G, 0, G.len, y, y + h, 0.04, c); }
}
// A turret with its middle at (t, o) on the front face, from y0 to y1, eight sided, a window on each side in sight
// for each storey in `at`, under a pointed roof h high.
function shTurret(K: ShKit, t: number, o: number, R: number, y0: number, y1: number, h: number, at: readonly ShStorey[], c: number) {
  const { s, F } = K, step = Math.PI / 4;
  for (let i = 0; i < 8; i++) {
    const p = (k: number): [number, number] => [t - R * Math.cos((k + 0.5) * step), o + R * Math.sin((k + 0.5) * step)], a = p(i - 1), d = p(i);
    if ((a[1] + d[1]) / 2 < 0.02 && (a[0] + d[0]) / 2 > 0.02 && (a[0] + d[0]) / 2 < K.w - 0.02) continue;   // (inside the house)
    const G = shSeg(F, a[0], a[1], d[0], d[1]);
    shSkin(s, G, 0, G.len, y0, y1 + 0.02, 0, c, K.b.mat);
    shPl(s, G, 0, G.len, y1 - 0.3, y1, 0.02, K.T);
    // (A side that runs into the house has no window, and no window reaches under the turret's foot.)
    const free = [a, d].every(([u, v]) => v > 0.05 || u < -0.05 || u > K.w + 0.05);
    if (!K.plain || i % 2) for (const e of at) { const y = Math.max(e.y, y0 + 0.2); if (free) shWin(K, G, G.len / 2, y, G.len - 0.5, e.y + e.h - y, { frame: 0.1, keep: true }); else { K.win++; K.rnd(); } }
  }
  const [x, z] = F.pt(t, o), rot = Math.PI / 8;
  s.cone(x, y1 + h / 2, z, R + 0.24, h, K.b.roof, 8, 0, rot);
  if (y0 > CURB_H + 1) s.cone(x, y0 - 0.55, z, R / Math.cos(rot) * 0.99, 1.1, shade(c, 0.75), 8, Math.PI, rot);
}

// Whether a house may put its own porch before its front door: over an entrance at the pavement's level that is no porch itself.
const shOwnPorch = (K: ShKit) => !K.E || (!K.E.steps && (K.E.kind === ENTRY.flush || K.E.kind === ENTRY.recess));

// A late Victorian house under a steep roof: a shingled gable to the street over a bay, or a hipped roof with a smaller gable to one side
// and, on some, a turret at the other.
const shQueenAnne: ShDraw = (b, g, s, rnd) => {
  const K = shStart(b, g, s, rnd, shStoreys(b.floors, 3.75, 3.25), { tone: hash2(b.model, 2, 3, 3) < 0.35 ? 0.5 : 0 }), { F, w, y, top } = K, n = b.floors;
  const street = K.sides.length > 0, turret = street || K.p(20, 0.3), hip = turret || K.p(21, 0.35), left = street ? K.sides[0] === 1 : K.door > w / 2 !== K.p(22, 0.2);   // (left: the bay's side; a turret stands at the other)
  const fill = K.plain ? shade(K.W, 0.94) : [shade(K.W, 0.72), lerpColor(K.W, b.accent, 0.4), lerpColor(K.W, K.T, 0.5), lerpColor(b.accent, 0x8a8478, 0.45)][K.m(23, 4)];
  const bw = shBayW(K, Math.min(3.3, w * 0.42), left, 0.35), bt = left ? 0.35 : w - 0.35 - bw, up = y[0] + 3.62;
  shDoor(K, { h: 2.4, light: 0.4, ink: { hood: K.p(80, 0.5) } });
  // The bay, from the ground where the house stands back and the door is clear of it.
  const clear = left ? bt + bw < shL(K, 1.1) : bt > shR(K, 1.1), low = b.n0 > 0.5 && clear, y0 = low ? CURB_H : up, square = K.p(24, 0.3), out = shOut(K, square ? 0.6 : 0.8, y0), gable = Math.max(0.35, Math.min(out + 0.3, b.n0 + 0.85));
  if (!low) shGround(K, { w: 1, h: 1.75, sill: 1.05, max: 2 });
  shBay(K, F, bt, bt + bw, out, y0, shLevels(K, low ? 0 : 1, n, 0.75, 1.85), { shape: square ? "square" : "cant", y1: top - (hip ? 0 : 0.02), panes: 2, cap: hip ? undefined : b.roof });
  if (!K.plain && !square) for (let i = 1; i < n; i++) shBand(K, bt, bt + bw, out, Math.max(y[i], y0) - 0.02, 0.4, fill);
  if (!K.plain) shPl(s, F, 0.01, w - 0.01, y[1] - 0.12, y[1] + 0.16, 0.014, K.T);   // (the band between the storeys)
  const o0 = left ? bt + bw + 0.1 : 0.2, o1 = left ? w - 0.2 : bt - 0.1, R = Math.min(1.55, w * 0.2), tt = left ? w - (street ? 0.75 : R + 0.27) : street ? 0.75 : R + 0.27;
  if (turret) {
    const o = Math.min(0.75, b.n0 + 0.6) - R * 0.92, t0 = low && n < 3 && b.n0 > 0.9 && (K.E ? shClear(K, tt - R - 0.15, tt + R + 0.15) : Math.abs(tt - K.door) > R + 1.1) ? CURB_H : up + 1.15;
    shTurret(K, tt, o, R, t0, top + 0.7, 3 + K.m(25, 3) * 0.6, shLevels(K, t0 > 1 ? 1 : 0, n, 1.05, 1.75), K.p(26, 0.4) ? fill : K.W);
  } else for (let i = 1; i < n; i++) shRow(K, F, o0, o1, o1 - o0 > 3.2 ? 2 : 1, y[i] + 0.8, 1, 1.8, { hood: K.p(27, 0.4) ? 1 : 0 });
  if (low) shBeside(K, left ? 1 : -1, 1.45, y[0] + 1.3, 0.6, 1.4, { kind: "lite" });
  // A porch roof on posts across the door's side, where the house stands back far enough for one, and its entrance has no steps or porch.
  const po = Math.min(1.5, b.n0 - 0.08);
  if (po > 0.7 && clear && shOwnPorch(K)) {
    const a = left ? Math.max(o0, K.door - 1.35) : 0.05, d = left ? w - 0.05 : Math.min(o1, K.door + 1.35), yy = CURB_H + 3.02;
    shBox(s, F, a, d, yy, yy + 0.25, 0, po, K.T); shLeanTo(K, a, d, po + 0.03, yy + 0.25, 0.01, yy + 0.62, b.roof);
    for (const t of [a + 0.06, d - 0.2]) if (K.E ? shClear(K, t, t + 0.14) : Math.abs(t + 0.07 - K.door) > 1.2) shBox(s, F, t, t + 0.14, CURB_H, yy, po - 0.18, po - 0.04, K.T, "foot");
  }
  // The roofs.
  const steep = 0.5 + 0.09 * K.m(28, 3), ph = w * steep * (n > 2 ? 0.85 : 1);
  if (hip) {
    shHip(K, top, Math.min(3.4, w * 0.42), Math.min(turret ? 0.1 : 0.35, b.n0 + 0.8), b.roof, K.T, turret ? 0.1 : 0.25);   // (its corner stays inside a turret)
    const gw = bw + 0.6, gt = left ? 0.05 : w - 0.05 - gw, gh = gw * 0.62;
    shGable(K, F, gt, gt + gw, top + 0.1, gh, gable, -gw * 0.75, b.roof, K.T, fill, out, gh); shFlat(s, F, [[gt, 0], [gt + gw, 0], [gt + gw, out], [gt, out]], top + 0.09, shade(K.T, 0.55), SH_DOWN);
    shWin(K, shSeg(F, gt, out, gt + gw, out), gw / 2, top + 0.45, 0.7, 0.85, { kind: "lite" });
  } else {
    shGable(K, F, 0, w, top, ph, gable, -b.d, b.roof, K.T, fill);
    // (`fit`: the height of a window over a sill at y whose group reaches e to each side of the ridge, `h` or what the slopes leave.)
    const lit = K.m(29, 3), fit = (y: number, e: number, h: number) => Math.min(h, ph * (1 - (2 * (e + 0.15)) / w) - y - 0.14);
    if (lit === 0) shRow(K, F, w / 2 - 1.1, w / 2 + 1.1, 2, top + 0.7, 0.75, fit(0.7, 1.07, 1.35));
    else if (lit === 1) shRow(K, F, w / 2 - 1.35, w / 2 + 1.35, 3, top + 0.55, 0.62, fit(0.55, 1.35, 1.15));
    else { const h = fit(0.7, 0.72, 1.6), y = 0.84 + h, e = (w / 2) * (1 - (y + 0.3) / ph); shWin(K, F, w / 2, top + 0.7, 1.15, h, { kind: "lite" }); if (!K.plain && e > 0.8) shPl(s, F, w / 2 - e, w / 2 + e, top + y, top + y + 0.15, 0.02, K.T); }
    { const e = 0.03 + (0.24 * w) / (2 * ph); shPl(s, F, e, w - e, top - 0.02, top + 0.24, 0.04, K.T); }   // (inside the slopes' feet)
    if (shHas(K, "solar")) shSolar(K, 0, [shAt(F, w, -2, top), shAt(F, w, -b.d, top), shAt(F, w / 2, -b.d, top + ph), shAt(F, w / 2, -2, top + ph)]);
  }
  for (const i of K.sides) shSideWindows(K, i, 4.6, 1, 1.75, 0.85, {}, 2.4);
  if (shHas(K, "storey")) { const h = hip ? Math.min(3.4, w * 0.42) + 0.2 : ph, back = Math.min(4.2, b.d * 0.35); shAdded(K, top, Math.max(2.8, h + 0.1), back, shOver(K, h, hip ? back : 99)); }
  shGarden(K, low ? out + 0.05 : 0);
};

// A small house of one or two storeys, low under a broad roof: hipped, a wide gable to the street, or a gable along it with a dormer.
const shCottage: ShDraw = (b, g, s, rnd) => {
  const K = shStart(b, g, s, rnd, shStoreys(b.floors, 3.35, 2.75), { tone: hash2(b.model, 3, 3, 3) < 0.4 ? 0.4 : 0 }), { F, w, y, top } = K, n = b.floors, roof = K.m(30, 3), d = b.d, over = Math.min(0.75, b.n0 - 0.02 + (top > CURB_H + 3.7 ? 0.8 : 0));
  const bungalow = b.year > 1908, fill = K.plain ? shade(K.W, 0.93) : K.p(31, 0.5) ? shade(K.W, 0.78) : K.W;
  shDoor(K, { h: 2.1, light: bungalow ? 0 : 0.35 });
  const wide = bungalow || K.p(32, 0.4), q: ShWin = { kind: bungalow ? "lite" : "sash", frame: 0.15 };
  const po = Math.min(2, b.n0 - 0.5), porch = po > 0.9 && shOwnPorch(K), low = n === 1, gar = shHas(K, "garage") ? shGarageAt(K, 2.3) : null;
  // The ground floor: a group of three on the wider side of the door, a single one on the other.
  const L = K.door > w / 2, a0 = L ? 0.35 : shR(K, 0.95), a1 = L ? shL(K, 0.95) : w - 0.35, sill = 0.85;
  if (gar) shGround(K, { w: 1, h: 1.4, sill, garage: true, gw: 2.3, gh: 2.15, win: q });
  else {
    const c0 = L ? shR(K, 0.85) : 0.25, c1 = L ? w - 0.25 : shL(K, 0.85), even = K.E && c1 - c0 > (a1 - a0) * 0.7;   // (a door near the middle: both sides are alike)
    for (const [p0, p1] of even ? [[a0, a1], [L ? c0 : 0.35, L ? w - 0.35 : c1]] : [[a0, a1]]) if (wide && p1 - p0 > 2.2) { const gw = Math.min(3, p1 - p0 - 0.2), m = (p0 + p1) / 2; shWin(K, F, m, y[0] + sill, gw * 0.46, 1.5, { kind: "pane", frame: 0.12 }); for (const e of [-1, 1]) shWin(K, F, m + e * gw * 0.39, y[0] + sill, gw * 0.2, 1.5, { ...q, frame: 0.12 }); }
    else shRow(K, F, p0, p1, p1 - p0 > 2.6 ? 2 : 1, y[0] + sill, 0.95, 1.6, q);
    if (!even && c1 - c0 > 0.9) shWin(K, F, (c0 + c1) / 2, y[0] + sill + 0.1, Math.min(0.95, c1 - c0 - 0.35), 1.4, q);
  }
  for (let i = 1; i < n; i++) shRow(K, F, 0.4, w - 0.4, w > 7.6 ? 3 : 2, y[i] + (porch ? 0.95 : 0.75), K.p(33, 0.5) ? 1.3 : 0.95, 1.4, q);
  // The porch: a roof on two stout posts, in front of the wall where the house stands back. A one-storey house's is under its eaves, and
  // a taller one's stays below the windows over it.
  const yy = low ? Math.min(CURB_H + 3.02, top - 0.425) : CURB_H + 3.02, pw = K.p(34, 0.5) && !gar ? w - 0.3 : Math.min(w - 0.3, 3.6);
  if (porch) {
    const pa = pw > w - 0.5 ? 0.15 : K.E ? Math.max(0.15, Math.min(w - 0.15 - pw, K.door - pw / 2)) : L ? w - 0.15 - pw : 0.15, pb = pa + pw, gabled = n === 1 ? false : K.p(35, 0.6);
    shBox(s, F, pa, pb, yy, yy + 0.22, 0, po, K.T);
    if (gabled) shGable(K, F, pa - 0.1, pb + 0.1, yy + 0.22, Math.min(pw * 0.2, y[1] + 0.7 - yy - 0.22), po + 0.15, 0, b.roof, K.T, fill, po);
    else if (!low || roof) shLeanTo(K, pa - 0.1, pb + 0.1, po + 0.12, yy + 0.23, low && roof === 2 ? over : 0.01, low ? top + (roof === 2 ? 0.02 : -0.04) : yy + 0.7, b.roof);
    for (const t of [pa + 0.05, pb - 0.4]) if ((!gar || Math.abs(t + 0.17 - gar[0]) > gar[1] / 2 + 0.25) && (K.E ? shClear(K, t, t + 0.35) : Math.abs(t + 0.17 - K.door) > 1.3)) { shBox(s, F, t, t + 0.35, CURB_H, CURB_H + 1.15, po - 0.42, po - 0.07, bungalow ? 0x9a8a78 : K.T, "foot"); shBox(s, F, t + 0.08, t + 0.27, CURB_H + 1.15, yy, po - 0.34, po - 0.15, K.T, "foot"); }
  }
  const st = shHas(K, "storey"), back = Math.min(3.4, d * 0.35), hh = roof === 0 ? w * (0.24 + 0.05 * K.m(36, 3)) : roof === 1 ? w * (0.25 + 0.06 * K.m(36, 3)) : Math.min(3.2, d * 0.3);
  if (roof === 0) shHip(K, top, hh, over, b.roof, K.T);
  else if (roof === 1) {
    const h = hh;
    shGable(K, F, 0, w, top, h, over, -d, b.roof, K.T, fill);
    { const ww = bungalow ? 1.5 : 0.8; shWin(K, F, w / 2, top + 0.35, ww, Math.min(1, h * 0.42, h * (1 - (ww + 0.4) / w) - 0.45), { kind: "lite", frame: 0.1 }); }
    if (shHas(K, "solar")) shSolar(K, 0, [shAt(F, w, -2, top), shAt(F, w, -d, top), shAt(F, w / 2, -d, top + h), shAt(F, w / 2, -2, top + h)]);
  } else {
    // The ridge runs along the street; its slopes fall to the front and the back.
    const h = hh, P = (t: number, o: number, yo: number) => shAt(F, t, o, yo), e = 0, m = -d * 0.5;
    shQuad(s, P(e, over, top), P(w - e, over, top), P(w - e, m, top + h), P(e, m, top + h), b.roof); shQuad(s, P(e, -d, top), P(w - e, -d, top), P(w - e, m, top + h), P(e, m, top + h), b.roof);
    for (const i of [0, 1] as const) { const t = i ? w - e : e; s.tri(...P(t, over, top), ...P(t, -d, top), ...P(t, m, top + h + 0.03), b.flank[i] === "street" ? fill : K.S, shFlank(b, i).out); }
    shPl(s, F, e, w - e, top - 0.2, top + 0.02, over, K.T); shFlat(s, F, [[e, 0], [w - e, 0], [w - e, over], [e, over]], top - 0.19, shade(K.T, 0.55), SH_DOWN);
    const dw = K.p(37, 0.5) ? 2.6 : 1.7, rise = Math.max(0.2, Math.min(dw * 0.4, h - 2.05));   // (its ridge runs back into the slope)
    if (!st) shDormer(K, K.p(38, 0.5) ? w / 2 : L ? w * 0.33 : w * 0.67, dw, top + 0.55, 1.35, -0.55, ((1.9 + rise) / h) * (d / 2 + over) - over - 0.5, b.roof, rise);
    if (shHas(K, "solar")) shSolar(K, 0, [P(0, -d, top), P(w, -d, top), P(w, m, top + h), P(0, m, top + h)]);   // (on the back slope, clear of the dormer)
  }
  if (st) { const at = roof === 2 ? (hh * (back + over)) / (d / 2 + over) : 0; shAdded(K, top, Math.max(3, hh + 0.15 + (roof ? 0 : 0.2)), back, roof === 2 ? () => at : shOver(K, hh + (roof ? 0 : 0.2), roof ? 99 : back + over)); }
  if (shHas(K, "awning") && !shHas(K, "garage") && !porch) shAwning(K, F, (a0 + a1) / 2, Math.min(3, a1 - a0 - 0.5), y[0] + sill + 1.75, b.accent);
  for (const i of K.sides) shSideWindows(K, i, 3.4, 1, 1.35, 0.95, q, 1);
  if (K.p(39, 0.5)) { const c = s.mark(), t = K.p(40, 0.5) ? 0.5 : w - 1.1; shBox(s, F, t, t + 0.6, top, top + (roof === 2 ? 3.6 : w * 0.3 + 0.6), -d * 0.55, -d * 0.5, 0x8a5a48, "foot"); s.fineFrom(c); }
  shGarden(K);
};

// A stack of three or four flats from after 1900: a broad bay to each side from the second storey up, under one deep
// plain cornice, over an entry with a door for each flat.
const shEdwardian: ShDraw = (b, g, s, rnd) => {
  const K = shStart(b, g, s, rnd, shStoreys(b.floors, 3.65, 3.1), { tone: [0, 0.3, 0.85][Math.floor(hash2(b.model, 4, 3, 3) * 3)] }), { F, w, y, top } = K, n = b.floors;
  const lay = K.m(10, 5), shape = (["cant", K.sides.length || n > 3 ? "cant" : "bow", "cant", "square"] as const)[K.m(11, 4)], y0 = y[0] + 3.62, out = shOut(K, 0.85, y0), base = K.p(12, 0.45) ? lerpColor(K.W, 0x8d857a, 0.45) : K.p(12, 0.7) ? shade(K.W, 0.82) : K.W;
  const at = shLevels(K, 1, n, 0.75, 1.75), y1 = top + 0.06, kind: ShGlass = "sash";
  // The base storey in a colour of its own, with the doors and a garage or shopfront-sized windows.
  if (!K.plain) { shRound(shLapped(K.C), 0.01, w - 0.01, CURB_H, y[1] - 0.05, (t0, t1, yy) => shPl(s, F, t0, t1, yy, y[1] - 0.05, 0.008, base)); shPl(s, F, 0.01, w - 0.01, y[1] - 0.1, y[1] + 0.12, 0.03, K.T); }
  const recess = shade(base, 0.42), other = K.door > w / 2 ? K.door - 2.25 : K.door + 2.25, pair = K.p(13, 0.55) && (!K.E || (!K.E.steps && shClear(K, other - 0.85, other + 0.85))) && other > 0.9 && other < w - 0.9;
  if (!K.E) shPl(s, F, Math.max(0.15, K.door - 0.95), Math.min(w - 0.15, K.door + 0.95), CURB_H, CURB_H + 2.95, 0.012, recess);
  shDoor(K, { h: 2.15, light: 0.4, ink: { hood: K.p(80, 0.4), wall: shade(base, 0.78) } });
  if (pair) { shPl(s, F, other - 0.8, other + 0.8, CURB_H, CURB_H + 2.95, 0.012, recess); shDoor(K, { t: other, h: 2.15, light: 0.4, c: K.p(19, 0.5) ? b.accent : [0x5b3c2a, 0x2c3a34, 0xb9ab8c][K.m(20, 3)] }); const f = other < K.door ? [0.3, other - 0.95] : [other + 0.95, w - 0.3]; if (f[1] - f[0] > 1) shWin(K, F, (f[0] + f[1]) / 2, y[0] + 1.1, Math.min(1.5, f[1] - f[0] - 0.5), 1.4);
    if (K.E) { const e = other < K.door ? [shR(K, 0.95), w - 0.3] : [0.3, shL(K, 0.95)]; if (e[1] - e[0] > 1) shWin(K, F, (e[0] + e[1]) / 2, y[0] + 1.1, Math.min(1.5, e[1] - e[0] - 0.5), 1.4); } }
  else shGround(K, { w: 1.1, h: 1.5, sill: 1.1, max: 2, garage: K.p(14, 0.3) });
  const bw = Math.min(2.9, (w - 1.1) / 2);
  if (lay <= 2) {   // a bay to each side, and a slot of small windows between them
    for (const t of [0.22, w - 0.22 - bw]) shBay(K, F, t, t + bw, out, y0, at, { shape, y1, kind, panes: shape === "square" ? 2 : bw > 2.6 && lay === 1 ? 2 : 1 });
    if (w - 0.44 - 2 * bw > 0.9) for (let i = 1; i < n; i++) shWin(K, F, w / 2, y[i] + 1.1, 0.55, 1.1, { kind: "lite", frame: 0.1 });
  } else if (lay === 3) {   // one bay, the other side flat
    const left = K.p(15, 0.5), t = left ? 0.25 : w - 0.25 - bw - 0.4;
    shBay(K, F, t, t + bw + 0.4, out, y0, at, { shape, y1, kind, panes: 2 });
    for (let i = 1; i < n; i++) shRow(K, F, left ? t + bw + 0.4 : 0.2, left ? w - 0.2 : t, 2, y[i] + 0.75, 0.85, 1.75);
  } else {   // one broad bay in the middle
    const e = w * 0.24;
    shBay(K, F, e, w - e, out, y0, at, { shape: shape === "square" ? "cant" : shape, y1, kind, panes: 3 });
    for (let i = 1; i < n; i++) for (const t of [e / 2 + 0.05, w - e / 2 - 0.05]) shWin(K, F, t, y[i] + 0.75, 0.8, 1.75);
  }
  if (!K.plain && K.p(16, 0.5)) for (let i = 2; i < n; i++) if (shape === "cant" && lay <= 2) for (const t of [0.22, w - 0.22 - bw]) shBand(K, t, t + bw, out, y[i] - 0.05, 0.3);
  // The deep cornice covers the bays' heads.
  const proj = Math.min(out + 0.2, b.n0 + 0.89), ph = 0.5 + 0.15 * K.m(17, 3);
  shParapet(K, F, 0, w, top, ph, K.plain ? K.W : K.T, "stucco");
  if (K.plain) shBox(s, F, 0.01, w - 0.01, top + 0.06, top + 0.22, 0, proj, shade(K.W, 0.9));
  else { shBox(s, F, 0.01, w - 0.01, top + 0.05, top + 0.42, 0, proj, K.T); shFlat(s, F, [[0.02, 0.02], [w - 0.02, 0.02], [w - 0.02, proj - 0.02], [0.02, proj - 0.02]], top + 0.04, shade(K.T, 0.5), SH_DOWN); if (K.p(18, 0.4)) { const m = s.mark(); for (let i = 0; i < 9; i++) { const t = 0.2 + ((w - 0.6) * i) / 8; shPl(s, F, t, t + 0.2, top - 0.12, top + 0.05, out + 0.05, K.T); } s.fineFrom(m); } }
  for (const i of K.sides) {
    const G = shFlank(b, i), c = b.d * 0.3;
    shBay(K, G, c - 1.35, c + 1.35, 0.6, y0, at, { shape: "cant", y1, kind });
    for (let j = 1; j < n; j++) shRow(K, G, c + 1.6, b.d - 0.4, b.d > 14 ? 2 : 1, y[j] + 0.75, 1, 1.75);
    shPl(s, G, 0, b.d, CURB_H, y[1] - 0.05, 0.008, base); shRow(K, G, 0.8, b.d - 0.8, 2, y[0] + 1.3, 1.1, 1.3);
    shParapet(K, G, 0.32, b.d, top, ph - 0.02, K.T, "stucco"); shBox(s, G, 0.01 - proj, b.d, top + 0.06, top + 0.41, 0, 0.8, K.T);
  }
  shRoof(K); shOnTop(K);
};

// A stucco house of the 1920s and 30s over its garage: one main floor behind a broad window, and a parapet that differs from house to
// house: a strip of tiled roof, steps, a curve, a small gable, or the bands of the moderne.
const shMarina: ShDraw = (b, g, s, rnd) => {
  const K = shStart(b, g, s, rnd, shStoreys(b.floors, 3.05, 3.15), { tone: hash2(b.model, 5, 3, 3) < 0.65 ? 0.6 : 0.1 }), { F, w, y, top } = K, n = b.floors, cap = K.m(10, 6), modern = cap === 5;
  const clay = [0xa9583a, 0xb56a44, 0x94492f][K.m(11, 3)], L = K.door > w / 2, win = K.m(12, 4), wrought = 0x2c2a28;
  if (!K.E) shPl(s, F, Math.max(0.1, K.door - 0.9), Math.min(w - 0.1, K.door + 0.9), CURB_H, CURB_H + 2.75, 0.012, shade(K.W, K.p(13, 0.5) ? 0.5 : 0.8));
  shDoor(K, { h: 2.1, light: 0, w: 1, ink: { hood: !modern && K.p(80, 0.4), wall: shade(K.W, 0.8) } });
  shGround(K, { garage: true, gc: [lerpColor(K.W, 0x6a5240, 0.75), lerpColor(b.accent, K.W, 0.35), lerpColor(K.W, 0xffffff, 0.4), shade(K.W, 0.7)][K.m(14, 4)], gw: 2.6, gh: 2.2, w: 0.7, h: 0.9, sill: 1.35, max: 1 });
  // The main floor: the broad window over the garage, and a small one over the door.
  const bw = Math.min(3.9, w * 0.5), bt = L ? 0.4 : w - 0.4 - bw, frame = modern ? 0.09 : 0.13;
  for (let i = 1; i < n; i++) {
    const yo = y[i] + 0.7, h = 1.7, out = shOut(K, 0.65, y[i] + 0.15);
    if (win <= 1 && out > 0.25) shBay(K, F, bt, bt + bw, out, y[i] + 0.15, [{ y: yo, h }], { shape: win ? "bow" : "cant", y1: y[i + 1] - 0.35, cap: cap === 0 ? clay : shade(K.W, 0.7), kind: "lite", frame: 0.09, panes: 2 });
    else if (win === 2 || win < 2) { const m = bt + bw / 2; shWin(K, F, m, yo, bw * 0.46, h, { kind: "pane", frame }); for (const e of [-1, 1]) shWin(K, F, m + e * bw * 0.4, yo, bw * 0.2, h, { kind: "lite", frame }); }
    else shRow(K, F, bt, bt + bw, 3, yo - 0.1, bw / 3 - 0.45, h + 0.15, { kind: "lite", frame: 0.1, c: K.T });
    const c = L ? (bt + bw + w) / 2 : bt / 2, sw = K.p(15, 0.5) ? 0.8 : 1.25;
    shWin(K, F, c, y[i] + 0.8, sw, 1.5, { kind: "lite", frame });
    if (i === 1 && K.p(16, 0.45) && !K.plain && shOut(K, 0.5, y[i]) > 0.2) { const o = shOut(K, 0.5, y[i]), m = s.mark(); shBox(s, F, c - sw / 2 - 0.3, c + sw / 2 + 0.3, y[i] + 0.32, y[i] + 0.42, 0, o, wrought); shPl(s, F, c - sw / 2 - 0.3, c + sw / 2 + 0.3, y[i] + 1.1, y[i] + 1.18, o, wrought); for (let k = 0; k < 6; k++) { const t = c - sw / 2 - 0.28 + ((sw + 0.5) * k) / 5; shPl(s, F, t, t + 0.05, y[i] + 0.42, y[i] + 1.1, o, wrought); } s.fineFrom(m); }
    if (shHas(K, "awning") && i === n - 1) { shAwning(K, F, c, sw + 0.4, y[i] + 2.4, b.accent); if (win > 1 || out <= 0.25) shAwning(K, F, bt + bw / 2, bw, y[i] + 2.5, b.accent); }
  }
  // The parapets.
  const ph = 0.55, P = (t: number, o: number, yy: number) => shAt(F, t, o, yy), C = K.W;
  const coping = (t0: number, t1: number, yy: number, h: number, o0: number, o1: number, c: number) => { shBox(s, F, t0, t1, yy, yy + h, o0, o1, c); shRear(s, F, t0, t1, yy, yy + h, o0, shade(c, 0.85)); };   // (a coping, whose back shows over the roof)
  if (K.plain) shParapet(K, F, 0, w, top, ph, C, "stucco");
  else if (cap === 0) {   // a strip of tiled roof across the front
    const o = shOut(K, 0.6, top); shParapet(K, F, 0, w, top, 0.9, C);
    shQuad(s, P(0.02, o, top - 0.05), P(w - 0.02, o, top - 0.05), P(w - 0.02, -0.02, top + 0.95), P(0.02, -0.02, top + 0.95), clay); shFlat(s, F, [[0.02, 0], [w - 0.02, 0], [w - 0.02, o], [0.02, o]], top - 0.06, shade(clay, 0.45), SH_DOWN);
    shRear(s, F, 0.02, w - 0.02, top + 0.8, top + 0.95, -0.025, clay); shPl(s, F, 0.02, w - 0.02, top - 0.16, top - 0.04, o - 0.01, shade(clay, 0.75));
    for (const [t, i] of [[0.02, 0], [w - 0.02, 1]] as const) s.tri(...P(t, o, top - 0.05), ...P(t, 0, top - 0.05), ...P(t, 0, top + 0.93), C, shFlank(b, i).out);
  } else if (cap === 1) {   // steps up to the middle
    shParapet(K, F, 0, w, top, 0.4, C); for (const [e, h] of [[0.2, 0.8], [0.34, 1.15]]) { shBox(s, F, w * e, w * (1 - e), top + 0.38, top + h, -0.28, 0.005 + e * 0.02, C, "foot"); coping(w * e - 0.05, w * (1 - e) + 0.05, top + h, 0.1, -0.3, 0.07, K.T); }
    for (const [a, d] of [[0.02, w * 0.2], [w * 0.8, w - 0.02]]) coping(a, d, top + 0.4, 0.1, -0.3, 0.07, K.T);
  } else if (cap === 2) {   // a curved gable
    shParapet(K, F, 0, w, top, 0.35, C);
    const N = 6, A = (k: number, f = 1): [number, number] => [w / 2 - Math.cos((k / N) * Math.PI) * w * 0.32 * f, top + 0.35 + Math.sin((k / N) * Math.PI) * 1.05 * f], rearAt = (k: number): [number, number, number] => [A(k)[0], -0.29, A(k)[1]];
    for (let k = 0; k < N; k++) { const [a, ya] = A(k), [c, yc] = A(k + 1); s.tri(...P(w / 2, 0, top + 0.35), ...P(a, 0, ya), ...P(c, 0, yc), shade(C, 0.96), F.out); shQuad(s, P(a, 0.1, ya), P(c, 0.1, yc), P(c, -0.3, yc + 0.0), P(a, -0.3, ya), K.T); const [a2, y2] = A(k, 0.87), [c2, z2] = A(k + 1, 0.87); shQuad(s, P(a, 0.1, ya), P(c, 0.1, yc), P(c2, 0.1, z2), P(a2, 0.1, y2), K.T, F.out); if (k) s.tri(...P(...rearAt(0)), ...P(...rearAt(k)), ...P(...rearAt(k + 1)), shade(C, 0.8), [-F.out[0], 0, -F.out[2]]); }
    for (const [a, d] of [[0.02, w * 0.18], [w * 0.82, w - 0.02]]) coping(a, d, top + 0.35, 0.1, -0.3, 0.07, K.T);
  } else if (cap === 3) {   // a small tiled gable over the broad window, a plain parapet beside it
    shParapet(K, F, 0, w, top, 0.4, C); const e = 0.3, o = Math.min(0.35, shOut(K, 0.35, top)), g0 = L ? 0.02 : bt - e, g1 = L ? bt + bw + e : w - 0.02;
    shGable(K, F, g0, g1, top + 0.4, bw * 0.36, o, -3, clay, K.T, C, 0.02);
    for (const [t, i] of [[g0, 0], [g1, 1]] as const) shQuad(s, P(t, -0.3, top), P(t, -0.3, top + 0.4), P(t, -3, top + 0.4), P(t, -3, top), shade(C, 0.85), shFlank(b, i).out); shRear(s, F, g0, g1, top, top + 0.4, -3, shade(C, 0.8));
    coping(L ? bt + bw + e : 0.02, L ? w - 0.02 : bt - e, top + 0.4, 0.12, -0.3, 0.08, clay);
  } else if (cap === 4) {   // a plain wall with a tiled coping over the middle
    shParapet(K, F, 0, w, top, 0.75, C); coping(0.02, w - 0.02, top + 0.74, 0.16, -0.32, 0.12, clay); shPl(s, F, w * 0.36, w * 0.64, top - 0.12, top + 0.45, 0.02, shade(C, 0.78));
  } else {   // the moderne: bands along the wall's head and a fin over the door
    shParapet(K, F, 0, w, top, 0.7, C); for (const k of [0, 1, 2]) shPl(s, F, 0.01, w - 0.01, top - 0.05 + k * 0.24, top + 0.05 + k * 0.24, 0.05, k === 1 ? b.accent : K.T);
    const c = L ? w - 0.75 : 0.75; shBox(s, F, c - 0.2, c + 0.2, y[n - 1] + 2.5, top + 1.0, -0.25, Math.min(0.25, shOut(K, 0.25, 9)), lerpColor(K.T, K.W, 0.4)); shRear(s, F, c - 0.2, c + 0.2, top - 0.05, top + 1.0, -0.31, lerpColor(K.T, K.W, 0.3));
  }
  for (const i of K.sides) { shSideWindows(K, i, 3.6, 1.1, 1.35, 0.95, { kind: "lite" }, 1, 1); shParapet(K, shFlank(b, i), 0.32, b.d, top, 0.4, C, "stucco"); }
  shRoof(K); shOnTop(K);
};

// Stucco flats of the 1950s to 70s: low storeys of aluminium windows over carports or garage doors, with the stairs or the balconies
// on show.
const shStuccoBox: ShDraw = (b, g, s, rnd) => {
  const K = shStart(b, g, s, rnd, shStoreys(b.floors, 2.75, 2.65), { tone: 0.4, course: false }), { F, w, y, top } = K, n = b.floors, alu = 0xc9cbc8, look = K.m(10, 4), y0 = y[1];
  // The ground floor under the flats' overhang: open carports between posts, or a row of garage doors.
  const port = K.p(11, 0.55), dark = shade(K.W, 0.22), span: [number, number][] = [[0.25, shL(K, 1.15)], [shR(K, 1.15), w - 0.25]], gc = [0xd6d2c6, 0x8f7f6a, 0x9fb0b0, shade(K.W, 0.8)][K.m(12, 4)];
  for (const [t0, t1] of span) {
    const k = Math.floor((t1 - t0 + 0.2) / 2.45); if (k < 1) { if (t1 - t0 > 1) shWin(K, F, (t0 + t1) / 2, y[0] + 1.2, t1 - t0 - 0.6, 0.9, { kind: "slide", frame: 0.06, c: alu }); continue; }
    const cw = (t1 - t0) / k;
    if (port) {
      s.fade(...(F.back ? [shAt(F, t1, 0.012, CURB_H), shAt(F, t0, 0.012, CURB_H)] : [shAt(F, t0, 0.012, CURB_H), shAt(F, t1, 0.012, CURB_H)]) as [ShP3, ShP3], ...(F.back ? [shAt(F, t0, 0.012, y0 - 0.35), shAt(F, t1, 0.012, y0 - 0.35)] : [shAt(F, t1, 0.012, y0 - 0.35), shAt(F, t0, 0.012, y0 - 0.35)]) as [ShP3, ShP3], shade(K.W, 0.42), dark);
      for (let i = 0; i < k; i++) {
        if (i) shPl(s, F, t0 + i * cw - 0.08, t0 + i * cw + 0.08, CURB_H, y0 - 0.35, 0.024, K.T);
        if (rnd() < 0.6) { const c = [0x8a2f2a, 0x2f4a6a, 0xb8bab8, 0x3a3d40, 0x6d7a5a][Math.floor(rnd() * 5)], m = t0 + (i + 0.5) * cw, q = s.mark(); shPl(s, F, m - 0.82, m + 0.82, CURB_H + 0.3, CURB_H + 0.95, 0.02, c); shPl(s, F, m - 0.62, m + 0.62, CURB_H + 0.95, CURB_H + 1.42, 0.02, 0x242c34); shPl(s, F, m - 0.8, m - 0.55, CURB_H + 0.7, CURB_H + 0.85, 0.03, 0xa02020); shPl(s, F, m + 0.55, m + 0.8, CURB_H + 0.7, CURB_H + 0.85, 0.03, 0xa02020); s.fineFrom(q); }
      }
    } else for (let i = 0; i < k; i++) if (K.E || Math.abs(t0 + (i + 0.5) * cw - K.door) > 2.2) shGarage(K, t0 + (i + 0.5) * cw, cw - 0.25, 2.1, gc);
  }
  shDoor(K, { h: 2.1, light: 0, w: 1.0, ink: { hood: K.p(80, 0.4) } });
  // The flats.
  const cols = Math.max(2, Math.round(w / 3.7)), cw = (w - 0.4) / cols, panel = [shade(K.W, 0.72), lerpColor(b.accent, K.W, 0.4), lerpColor(K.W, 0x6e5f4c, 0.6), K.T][K.m(13, 4)], bal = look === 1 ? K.m(14, cols) : -1;
  if (look === 2) for (let c = 0; c < cols; c++) if (c % 2 === K.m(15, 2)) shPl(s, F, 0.2 + c * cw + 0.15, 0.2 + (c + 1) * cw - 0.15, y0 + 0.12, top - 0.12, 0.012, panel);   // (coloured panels up some columns)
  for (let i = 1; i < n; i++) {
    if (look === 3) shPl(s, F, 0.02, w - 0.02, y[i] + 0.82, y[i] + 2.2, 0.012, panel);   // (each floor's windows in one dark band)
    for (let c = 0; c < cols; c++) {
      const t = 0.2 + (c + 0.5) * cw, big = (c + K.m(16, 2)) % 2 === 0;
      if (bal === c || (look === 1 && cols > 3 && c === cols - 1 - bal)) {   // a balcony before a glass door
        const o = i === 1 && Math.abs(t - K.door) < cw / 2 + 1.1 ? 0 : shOut(K, 0.95, y[i] - 0.12);
        shWin(K, F, t, y[i] + 0.15, Math.min(2.2, cw - 0.7), 2, { kind: "slide", frame: 0.07, c: alu });
        if (o > 0.3) { shBox(s, F, t - cw / 2 + 0.12, t + cw / 2 - 0.12, y[i] - 0.12, y[i] + 0.06, 0, o, K.T); for (const [G, L] of [[F, 0], [shSeg(F, t - cw / 2 + 0.12, 0, t - cw / 2 + 0.12, o - 0.02), o - 0.02], [shSeg(F, t + cw / 2 - 0.12, o - 0.02, t + cw / 2 - 0.12, 0), o - 0.02]] as const) { const [p0, p1, q] = L ? [0, L, 0] : [t - cw / 2 + 0.12, t + cw / 2 - 0.12, o - 0.02]; shPl(s, G, p0, p1, y[i] + 0.06, y[i] + 1.05, q, panel); shRear(s, G, p0, p1, y[i] + 0.06, y[i] + 1.05, q - 0.01, shade(panel, 0.8)); } }
        else { shPl(s, F, t - cw / 2 + 0.2, t + cw / 2 - 0.2, y[i] + 0.12, y[i] + 1.05, 0.045, panel); }
      } else shWin(K, F, t, y[i] + (big ? 0.85 : 1.1), big ? Math.min(2.4, cw - 0.9) : Math.min(1.2, cw - 1), big ? 1.3 : 1.05, { kind: "slide", frame: 0.06, c: alu });
      if (shHas(K, "awning") && big && bal !== c && i === n - 1) shAwning(K, F, t, Math.min(2.6, cw - 0.6), y[i] + 2.25, b.accent);
    }
  }
  // The lip the flats end in over the cars, and the roof's thin edge.
  { const c = look === 3 ? panel : shade(K.W, 0.88), yl = y0 - 0.35; for (const [t0, t1, yy] of K.E ? [[0.01, K.k0, yl], [K.k0, K.k1, y0 - 0.12], [K.k1, w - 0.01, yl]] : [[0.01, w - 0.01, yl]]) shPl(s, F, t0, t1, yy, y0 - 0.02, 0.03, c); }   // (thin over an entrance)
  const eave = Math.min(K.p(17, 0.5) ? 0.55 : 0.12, b.n0 + 0.85); shBox(s, F, 0.01, w - 0.01, top - 0.02, top + 0.26, -0.3, eave, K.p(18, 0.5) ? K.T : shade(K.b.roof, 0.8)); shRear(s, F, 0.01, w - 0.01, top - 0.02, top + 0.26, -0.3, shade(K.b.roof, 0.7)); if (eave > 0.3) shPl(s, F, 0.01, w - 0.01, top - 0.3, top - 0.02, 0.024, shade(K.W, 0.7));
  if (look === 0 && !K.plain) { const c = 0.2 + cw * (K.p(19, 0.5) ? 1 : cols - 1), m = s.mark(); for (const k of [0, 1]) shBox(s, F, c - 0.35 + k * 0.4, c - 0.05 + k * 0.4, top - 0.95, top - 0.45, 0, 0.06, K.T); s.fineFrom(m); }
  for (const i of K.sides) {
    const G = shFlank(b, i), step = (b.d - 1) / 3;
    shSideWindows(K, i, 4, 1.8, 1.2, 0.95, { kind: "slide", frame: 0.06, c: alu }, 0.8, 1);
    for (let f = 1; f < n; f++) shPl(s, G, 0.02, b.d - 0.02, y[f] - 0.1, y[f] + 0.08, 0.03, K.T);
    shPl(s, G, 0.6, 0.6 + step * 2, CURB_H, y0 - 0.35, 0.012, dark); shBox(s, G, 0.01 - eave, b.d, top - 0.03, top + 0.25, -0.3, 0.12, shade(K.b.roof, 0.8)); shRear(s, G, 0.3, b.d, top - 0.03, top + 0.25, -0.3, shade(K.b.roof, 0.7));
  }
  if (b.flank.includes("gap") && !K.sides.length) {   // the stair to the flats, up the side over the gap
    const i = b.flank[0] === "gap" ? 0 : 1, G = shFlank(b, i);
    for (let f = 1; f < n; f++) shPl(s, G, 0.3, b.d - 0.5, y[f] + 0.0, y[f] + 0.16, 0.03, K.T);
  }
  shRoof(K); shOnTop(K);
};

// A house or flats of the last few decades: a box of one material hung out over a plain base, broad windows set off from each other, by
// model a balcony cut into it or a top floor set back behind a terrace.
const shInfill: ShDraw = (b, g, s, rnd) => {
  const back = hash2(b.model, 6, 3, 3) < 0.45 && b.floors > 3, n = b.floors - (back ? 1 : 0), K = shStart(b, g, s, rnd, shStoreys(n, 3.2, 3), { tile: -1 }), { F, w, y, top } = K, dark = K.p(9, 0.7) ? 0x2b2f33 : 0x6a6f72;
  const look = K.m(10, 4), left = K.p(11, 0.5), second = [0x8c623e, 0x3e4448, 0xd8d5cb, 0x5d6b66, 0xa8764a, 0x74787a][K.m(12, 6)], sm: Material = second === 0x8c623e || second === 0xa8764a ? "wood" : second === 0x3e4448 || second === 0x74787a ? "metal" : "stucco", y0 = y[0] + 3.62;
  const q: ShWin = { kind: "pane", frame: 0.08, c: dark, keep: true };
  // The base: dark or timber, with a flush garage door, the front door and a slot of glass.
  const base = K.p(13, 0.5) ? second : 0x55585a; shRound(shLapped(K.C), 0.01, w - 0.01, CURB_H, y[1] - 0.05, (t0, t1, yy) => shSkin(s, F, t0, t1, yy, y[1] - 0.05, 0.004, base, K.p(13, 0.5) ? sm : "concrete", CURB_H));
  shDoor(K, { h: 2.4, light: 0, w: 1.1, c: b.accent, dark: true, ink: { stone: 0xa8a69e, wall: shade(base, 0.6), hood: K.p(80, 0.4) } });
  shGround(K, { garage: K.p(14, 0.65), gc: shade(base, 1.25), gw: 2.7, gh: 2.4, w: 1.4, h: 1.9, sill: 0.4, max: 1, win: q });
  if (look <= 1) {   // a box hung over the pavement, to one side or across all but a slot
    const bw = look ? w - 1.5 : Math.max(2.8, w * 0.58), bt = left ? 0.08 : w - 0.08 - bw, out = shOut(K, 0.8, y0), y1 = top - (K.p(15, 0.5) ? 0.02 : 1.0), c = second, G = shSeg(F, bt, out, bt + bw, out);
    shSkin(s, G, 0, bw, y0, y1, 0, c, sm); for (const [t, i] of [[bt, 0], [bt + bw, 1]] as const) shQuad(s, shAt(F, t, 0, y0), shAt(F, t, out, y0), shAt(F, t, out, y1), shAt(F, t, 0, y1), shade(c, 0.8), shFlank(b, i).out);
    shFlat(s, F, [[bt, 0], [bt + bw, 0], [bt + bw, out], [bt, out]], y0, shade(c, 0.5), SH_DOWN); shFlat(s, F, [[bt, 0], [bt + bw, 0], [bt + bw, out], [bt, out]], y1, shade(c, 0.9));
    for (let i = 1; i < n; i++) { const h = Math.min(2.15, y1 - y[i] - 0.65), sh = (i + K.m(16, 2)) % 2, ww = bw * (sh ? 0.55 : 0.8); if (h > 0.8) { const m = sh ? (K.p(17, 0.5) ? ww / 2 + 0.3 : bw - ww / 2 - 0.3) : bw / 2; shWin(K, G, m, y[i] + 0.6, ww, h, q); shPl(s, G, m + (sh ? 0 : ww * 0.2) - 0.04, m + (sh ? 0 : ww * 0.2) + 0.04, y[i] + 0.6, y[i] + 0.6 + h, 0.05, dark); } }
    const c0 = left ? bt + bw : 0.1, c1 = left ? w - 0.1 : bt;
    for (let i = 1; i < n; i++) if (c1 - c0 > 0.9) shWin(K, F, (c0 + c1) / 2, y[i] + 0.45, Math.min(1.7, c1 - c0 - 0.5), 2.2, q);
  } else if (look === 2) {   // a frame round two or three storeys of glass and balconies
    const f = 0.35, o = shOut(K, 0.4, y0);
    shPl(s, F, f, w - f, y0 + 0.2, top - 0.3, 0.012, shade(dark, 0.8));
    shBox(s, F, 0.02, w - 0.02, y0, y0 + 0.25, 0, o, K.T); shBox(s, F, 0.02, w - 0.02, top - 0.3, top - 0.02, 0, o, K.T); for (const t of [0.02, w - 0.02 - f]) shBox(s, F, t, t + f, y0 + 0.25, top - 0.3, 0, o, K.T);
    const split = left ? 0.6 : 0.4;
    for (let i = 1; i < n; i++) {
      const yb = Math.max(y[i] + 0.15, y0 + 0.3), yt = Math.min(y[i + 1] - 0.2, top - 0.35), m = f + (w - 2 * f) * split;
      shGlass(K, F, f + 0.1, m - 0.05, yb, yt, 0.03, "pane"); shGlass(K, F, m + 0.05, w - f - 0.1, yb, yt, 0.03, "pane");
      shPl(s, F, left ? f : m, left ? m : w - f, yb, yb + 0.9, o * 0.7 + 0.04, [second, 0x9fb4bc][K.m(18, 2)]);
    }
  } else {   // flush windows of different sizes, scattered, on panels of two materials
    const cut = w * (left ? 0.38 : 0.62); shSkin(s, F, left ? 0.01 : cut, left ? cut : w - 0.01, y[1], top, 0.01, second, sm);
    for (let i = 1; i < n; i++) {
      const j = (i + K.m(16, 3)) % 3, big = left ? [cut, w] : [0, cut], small = left ? [0, cut] : [cut, w], bw = (big[1] - big[0]) * [0.72, 0.5, 0.6][j], bc = j === 1 ? big[0] + bw / 2 + 0.35 : j === 2 ? big[1] - bw / 2 - 0.35 : (big[0] + big[1]) / 2;
      shWin(K, F, bc, y[i] + [0.45, 0.2, 0.8][j], bw, [2, 2.35, 1.5][j], q); shPl(s, F, bc + bw * 0.12, bc + bw * 0.12 + 0.08, y[i] + [0.45, 0.2, 0.8][j], y[i] + [2.45, 2.55, 2.3][j], 0.05, dark);
      shWin(K, F, (small[0] + small[1]) / 2 + (j - 1) * 0.3, y[i] + [0.3, 1.1, 0.5][j], [0.7, 1.2, 0.9][j], [2.2, 0.8, 1.7][j], q);
      if (j === 1) { shPl(s, F, bc - bw / 2, bc + bw / 2, y[i] + 0.2, y[i] + 1.15, 0.08, 0x9fb4bc); }
    }
  }
  const ph = back ? 0.35 : 0.25 + 0.3 * K.m(19, 2);
  shParapet(K, F, 0, w, top, ph, look === 3 ? K.W : look === 2 ? K.T : K.W); shBox(s, F, 0.01, w - 0.01, top + ph - 0.02, top + ph + 0.08, -0.32, 0.05, dark); shRear(s, F, 0.01, w - 0.01, top + ph - 0.02, top + ph + 0.08, -0.32, dark);
  if (back) {   // the top floor, set back
    const e = 0.02, bk = 2.2, r = frontRect(b.side, b.a0 + e, b.a1 - e, b.n0 + bk, b.n0 + b.d - 0.02), h = 2.9, c = shade(second, 0.95), G = shSeg(F, 0.3, -bk, w - 0.3, -bk), o = -bk + 0.7;
    facadeBox(s, r.x0, r.z0, r.x1, r.z1, top - 0.1, [{ tile: -1, floors: 1, floorH: h + 0.1 }], c);   // (its foot inside the walls below)
    shPl(s, G, 0.1, G.len - 0.1, top + 0.15, top + h - 0.35, 0.02, dark); for (const [u, v] of [[0.03, 0.5], [0.52, 0.97]]) shGlass(K, G, G.len * u, G.len * v, top + 0.2, top + h - 0.42, 0.035, "pane");
    shFlat(s, F, [[0.03, o], [w - 0.03, o], [w - 0.03, -b.d], [0.03, -b.d]], top + h + 0.18, b.roof); shPl(s, F, 0.03, w - 0.03, top + h, top + h + 0.18, o, dark); shEdge(K, 0.03, w - 0.03, o, -b.d, top + h - 0.05, top + h + 0.18, dark); shFlat(s, F, [[0.03, o], [w - 0.03, o], [w - 0.03, -bk], [0.03, -bk]], top + h, 0x7a6a58, SH_DOWN);
    shPl(s, F, 0.2, w - 0.2, top + 0.45, top + 1.05, -0.15, 0x9fb4bc); shRear(s, F, 0.2, w - 0.2, top + 0.45, top + 1.05, -0.16, 0x8da2aa);
    shFlat(s, F, [[0.01, -0.31], [w - 0.01, -0.31], [w - 0.01, -bk], [0.01, -bk]], top + 0.02, 0x9a7a58);
    if (shHas(K, "solar")) shSolar(K, top + h + 0.2);
  } else { shRoof(K); shOnTop(K); }
  for (const i of K.sides) { const G = shFlank(b, i); shSkin(s, G, 0.01, b.d, CURB_H, y[1] - 0.05, 0.008, base, "concrete"); for (let f = 1; f < n; f++) { const j = (f + K.m(16, 3)) % 2; shWin(K, G, b.d * (j ? 0.3 : 0.22), y[f] + 0.5, j ? 3.2 : 2, 2, q); shWin(K, G, b.d * (j ? 0.7 : 0.62), y[f] + (j ? 1.1 : 0.4), j ? 1.4 : 2.8, j ? 0.9 : 2.1, q); } shBox(s, G, 0.3, b.d, top - 0.02, top + ph, -0.3, 0.03, K.W); shRear(s, G, 0.3, b.d, top - 0.02, top + ph, -0.3, shade(K.W, 0.8)); }
};

// An empty lot: a fenced garden, beds that neighbours share, or a paved yard behind a gate.
const shYard: ShDraw = (b, g, s, rnd) => {
  const F = shFront(b), w = b.a1 - b.a0, d = b.d, kind = b.model % 3, y = CURB_H, wood = [0x8a6a4c, 0x7a6e60, 0x9a7a54][Math.floor(b.model / 3) % 3];
  const flat = (t0: number, t1: number, o0: number, o1: number, yy: number, c: number) => shFlat(g, F, [[t0, o0], [t1, o0], [t1, o1], [t0, o1]], yy, c);
  flat(0.02, w - 0.02, -0.02, -d, y + 0.02, [0x6f8a4e, 0x8d7d60, 0x5a5c5e][kind]);
  const fence = (h: number, c: number, gate: number, gc: number, tile: number = FACADE.INDUSTRIAL) => {   // its gate at `gate`
    const gw = Math.min(w - 0.8, kind === 2 ? 3 : 1.2), a = Math.max(0.3, Math.min(w - 0.3 - gw, gate - gw / 2));
    for (const [t0, t1, col, hh] of [[0.05, a, c, h], [a, a + gw, gc, h - 0.1], [a + gw, w - 0.05, c, h]] as const) if (t1 - t0 > 0.05) for (const [G, o] of [[F, -0.15], [shSeg(F, w, -0.21, 0, -0.21), 0]] as const) shPl(s, G, G === F ? t0 : w - t1, G === F ? t1 : w - t0, y, y + hh, o, col, tile, 0, (t1 - t0) / 2.2, 0.1, 0.4);
    const m = s.mark(); for (const t of [0.05, a - 0.1, a + gw, w - 0.17]) shBox(s, F, Math.max(0.03, t), Math.max(0.03, t) + 0.12, y, y + h + 0.12, -0.26, -0.1, shade(c, 0.75)); s.fineFrom(m);
  };
  const bush = (t: number, o: number, r: number, c: number, yy = y) => s.ico(...shAt(F, t, o, yy + r * 0.7), r, c, 0.9, rnd() * 3);
  if (kind === 0) {
    fence(1.7, wood, w * 0.3, shade(wood, 0.8));
    for (let i = 0; i < 3; i++) bush(0.8 + rnd() * Math.max(0, w - 1.6), -1.2 - rnd() * (d - 3) * 0.5, 0.5 + rnd() * 0.3, [0x4c7440, 0x7a5a74, 0x6b8a48][i]);
    const r = Math.min(2, w * 0.36), [x, z] = F.pt(w * 0.55, -Math.min(d - r - 0.2, 4.2)); s.cyl(x, y + 1.5, z, 0.16, 3, 0x6a5240, 5); s.ico(x, y + 3.3 + r * 0.4, z, r, 0x55803f, 0.85, rnd() * 3); s.ico(x + r * 0.3, y + 4.4 + r * 0.4, z - r * 0.2, r * 0.6, 0x6a9450, 0.9, rnd() * 3);
  } else if (kind === 1) {
    fence(1.05, wood, w * 0.5, 0x4f7a52, FACADE.WHIMSY_PICKET);
    const rows = Math.max(1, Math.min(3, Math.floor((d - 3) / 2.6))), cols = w > 8 ? 3 : w > 5 ? 2 : 1, cw = (w - 0.8) / cols;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const t0 = 0.4 + j * cw + 0.25, t1 = 0.4 + (j + 1) * cw - 0.25, o = -1.4 - i * 2.6, green = [0x4f7f3c, 0x7da048, 0x3f6a3a, 0xa8843c][Math.floor(rnd() * 4)];
      shBox(s, F, t0, t1, y, y + 0.5, o - 1.4, o, wood); shBox(s, F, t0 + 0.1, t1 - 0.1, y + 0.4, y + 0.7 + rnd() * 0.5, o - 1.3, o - 0.15, green);
    }
    if (d > 7) { const t = w > 5 ? w - 2.6 : 0.5, o = -d + 0.3; shBox(s, F, t, t + 2.1, y, y + 2.1, o, o + 1.7, 0x7d8f92); shQuad(s, shAt(F, t - 0.15, o + 1.95, y + 2.1), shAt(F, t + 2.25, o + 1.95, y + 2.1), shAt(F, t + 2.25, o - 0.1, y + 2.7), shAt(F, t - 0.15, o - 0.1, y + 2.7), 0x5a5048); }
    if (w > 6) for (let i = 0; i < 4; i++) { const c = s.mark(); s.cone(...shAt(F, 1 + i * 0.55, -d + 1.2, y + 1.1), 0.25, 2.2, 0x55803f, 4); s.fineFrom(c); }
  } else {
    fence(2.1, 0x7c8488, w * 0.5, 0x5a6266);
    flat(w * 0.2, w * 0.45, -2, -4.5, y + 0.03, 0x4c4e50);
    if (w > 5) { const c = [0x8a2f2a, 0xc9c6bc, 0x2f5a6a][Math.floor(rnd() * 3)], t = w * 0.5 - 0.95; if (d > 8) { shBox(s, F, t, t + 1.9, y + 0.3, y + 1.0, -7.4, -2.9, c); shBox(s, F, t + 0.12, t + 1.78, y + 1.0, y + 1.9, -7.2, -4, 0x2a3036); shBox(s, F, t + 0.1, t + 1.8, y + 1.9, y + 1.98, -7.2, -4, c); } }
    for (let i = 0; i < 2; i++) bush(0.6 + rnd() * (w - 1.2), -d + 0.8, 0.45, 0x7f8a4a);
  }
};

export const HOUSE_TYPES: Record<string, BuildingType> = {
  italianate: { draw: shItalianate, years: [1870, 1895], width: [5, 7.5], depth: [11, 17], floors: [2, 3], mats: ["wood"], done: ["storey", "reface", "garage", "bricked", "solar", "deck"],
    entries: [{ e: [2, 2, 4, 0.8], w: 3 }, { e: [2, 3, 3, 0.6], w: 3 }, { e: [1, 3], w: 2 }, { e: [1, 2], w: 2 }, { e: [3, 2, 1, 0.9], w: 2 }, { e: [2, 5, 4, 0.9], w: 1 }, { e: [4, 2, 3, 1.2], w: 1 }, { e: [5, 2, 5], w: 0.4 }] },
  queenanne: { draw: shQueenAnne, years: [1885, 1908], width: [6, 9], depth: [11, 16], floors: [2, 3], mats: ["wood", "shingle"], done: ["storey", "reface", "garage", "bricked", "solar"], mid: true,
    entries: [{ e: [4, 2, 3, 1.4], w: 3 }, { e: [4, 0, 2, 1.2], w: 2 }, { e: [1, 2], w: 3 }, { e: [2, 2, 3, 0.8], w: 2 }, { e: [2, 3, 2, 0.6], w: 2 }, { e: [3, 2, 1, 0.9], w: 1 }, { e: [5, 3, 4], w: 0.3 }] },
  cottage: { draw: shCottage, years: [1890, 1928], width: [6, 10], depth: [8, 13], floors: [1, 2], mats: ["wood", "shingle", "stucco"], done: ["storey", "reface", "garage", "awning", "solar"], mid: true,
    entries: [{ e: [1, 0], w: 3 }, { e: [1, 3], w: 2 }, { e: [4, 0, 2, 1.2], w: 3 }, { e: [4, 2, 1, 1.0], w: 2 }, { e: [2, 0, 2, 0.7], w: 2 }, { e: [2, 3, 3, 0.9], w: 1 }, { e: [3, 0, 1, 0.8], w: 1 }] },
  edwardian: { draw: shEdwardian, years: [1904, 1922], width: [7, 9], depth: [12, 18], floors: [3, 4], mats: ["wood", "stucco", "shingle"], done: ["storey", "reface", "garage", "bricked", "solar", "deck"], mid: true,
    entries: [{ e: [3, 2, 1, 1.0], w: 3 }, { e: [3, 0, 2, 1.1], w: 2 }, { e: [1, 2], w: 2 }, { e: [1, 3], w: 2 }, { e: [2, 2, 3, 0.7], w: 2 }, { e: [2, 0, 2, 0.6], w: 1 }, { e: [3, 5, 1, 1.2], w: 1 }, { e: [4, 4, 1, 1.0], w: 0.4, y: [1912, 1922] }] },
  marina: { draw: shMarina, years: [1922, 1942], width: [7, 8.5], depth: [12, 17], floors: [2, 3], mats: ["stucco"], done: ["storey", "reface", "awning", "solar", "deck"],
    entries: [{ e: [1, 3], w: 3 }, { e: [3, 3, 1, 0.9], w: 3 }, { e: [1, 0], w: 2 }, { e: [3, 0, 0, 0.8], w: 2 }, { e: [2, 3, 2, 0.6], w: 2 }, { e: [2, 0, 1, 0.5], w: 1 }] },
  stuccobox: { draw: shStuccoBox, years: [1950, 1975], width: [7.5, 16], depth: [12, 20], floors: [2, 4], mats: ["stucco"], done: ["storey", "awning", "solar", "deck"], mid: true,
    entries: [{ e: [1, 3], w: 3 }, { e: [1, 1], w: 2 }, { e: [3, 1, 0, 1.0], w: 2 }, { e: [3, 4, 0, 1.2], w: 2, y: [1958, 1975] }, { e: [2, 0, 1, 0.9], w: 1 }, { e: [4, 1, 0, 1.2], w: 1 }] },
  infill: { draw: shInfill, years: [1988, 2024], width: [5.5, 11], depth: [11, 17], floors: [3, 4], mats: ["stucco", "metal", "wood", "concrete"], done: ["solar", "deck"], mid: true,
    entries: [{ e: [1, 3], w: 3 }, { e: [3, 1, 0, 1.1], w: 3 }, { e: [1, 1], w: 2 }, { e: [2, 1, 2, 0.8], w: 1 }, { e: [2, 3, 3, 0.7], w: 1 }, { e: [3, 4, 0, 1.2], w: 1 }] },
  yard: { draw: shYard, years: [1870, 2024], width: [4, 14], depth: [8, 16], floors: [0, 0], mats: ["wood"], corner: "may", done: [] },
};
