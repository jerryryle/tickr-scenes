// Building types: the houses and flats of Empire Point (tools/streettowns.ts).
//
// The walls and boxes are streetblocks.ts's, on its faces (SbFace). What tells one of these buildings from the next is its **head**, the
// crest its front ends in (phHead), and its massing, so both of them come from the building's model. A front is either flat, with panes on it (phPane),
// or stands in piers before recessed columns of windows (phBays).
//
// What is under about 0.6 m, a pixel of the board at Batch.fineFrom's distance, is behind it. The walls, the glass, the piers' fronts and
// the heads' fronts are not. On a flat front the wall is at o = 0, bands up to 0.016, window frames at 0.022, glass at 0.034 and sills from 0.028.
import type { Building, BuildingType, Material } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbEntry, SbFace, SbFill, SbP3, SbRect, SbWin } from "./streetblocks.ts";
import { SNOW } from "./climate.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { FACADE } from "./facadetiles.ts";
import { avBase } from "./streetavenues.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import {
  SB_CASE, SB_FOUR, SB_G, SB_GLASS, SB_GLASS4, SB_IRON, SB_LOW, SB_TWO, sbArch, sbBar, sbBehind, sbBlock, sbBody, sbCutWall, sbEntry, sbFace, sbFlat, sbFronts, sbGround,
  sbLot, sbModel, sbPic, sbPlain, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbSlope, sbStrip, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const PH_GLOW = -6;   // (the tile that shines after dark in the quad's own colour)
const PH_PANE = 0x2c3b52;
const PH_STEEL: SbCrop = [FACADE.VICT_MILL, 34, 48, 94, 100];   // panes of small steel lights
const phLum = (c: number) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;

interface PhKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; D: number; fr: number[]; E: Entry | null;
  keep: [number, number, number];   // the stretch of the front (t) and the height the entrance takes
  floor: number;                    // the ground floor's own floor, at the door's sill
  cell: number; frame: number;      // the next window's room, and the window frames' colour
  pier: number; dark: number;       // the colours of the piers and of what lies between them
  lit: number;                      // the colour of the head's lit line, or -1
}
function phStart(b: Building, s: Batch, rnd: Rand, lit = false): PhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), D = b.door - b.a0, pale = phLum(b.wall) > 120;
  const keep: PhKit["keep"] = E ? [Math.min(E.keep[0], b.door - E.lane - 0.13) - b.a0, Math.max(E.keep[1], b.door + E.lane + 0.13) - b.a0, E.top + 0.56] : [D - 0.9, D + 0.9, SB_G + 3];
  const pier = M(64) < 0.45 ? b.wall : Math.abs(phLum(b.trim) - phLum(b.wall)) > 45 ? b.trim : shade(b.wall, pale ? 1.06 : 1.5);
  const dark = [shade(b.wall, pale ? 0.62 : 0.72), lerpColor(b.accent, b.wall, 0.25), pale ? 0x3a3f49 : lerpColor(b.wall, 0xf2ead6, 0.75)][Mi(65, 3)];
  return { b, s, rnd, M, Mi, R, F, w: F.L, D, fr: sbFronts(b), E, keep, floor: E ? E.sill : SB_G + 0.02, cell: Math.floor(rnd() * 40), frame: [b.trim, 0x2e3036, 0xefe6d2][Mi(66, 3)], pier, dark, lit: lit && M(67) < 0.55 ? lerpColor(b.accent, 0xffe9b0, 0.35) : -1 };
}
const phFine = (s: Batch, draw: () => void) => { const m = s.mark(); draw(); s.fineFrom(m); };
// How high a ground floor of `h` has to be over this entrance.
const phY1 = (K: PhKit, h: number) => Math.max(SB_G + h, (K.E ? K.E.top : SB_G + 2.6) + 0.75);

// ---- pieces ----------------------------------------------------------------------------------------------
// The face along a line on F from (ta, oa) to (tb, ob).
function phSeg(F: SbFace, ta: number, oa: number, tb: number, ob: number): SbFace {
  const L = Math.hypot(tb - ta, ob - oa), ct = (tb - ta) / L, co = (ob - oa) / L, m = Math.max(oa, ob);
  return { ...F, a: F.a + F.da * ta + F.oa * oa, n: F.n + F.dn * ta + F.on * oa, da: F.da * ct + F.oa * co, dn: F.dn * ct + F.on * co, oa: F.oa * ct - F.da * co, on: F.on * ct - F.dn * co, L, low: F.low - m, high: F.high - m, c0: false, c1: false };
}
// sbBar of which only a front over 0.5 m each way is seen from afar.
function phBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f");
  const n = Math.min(t1 - t0, y1 - y0) < 0.5 ? m : F.s.mark(), rest = parts.replace("f", ""); if (rest) sbBar(F, t0, t1, y0, y1, out, c, back, rest); F.s.fineFrom(n);
}
// A wall in the texture of what it is made of, in upright strips that keep inside the tile's edges, where the atlas's next tile would show.
function phSkin(F: SbFace, y0: number, y1: number, c: number, mat: Material, o = 0, t0 = 0, t1 = F.L) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const n = Math.ceil((t1 - t0) / 6), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbPlain(mat), 0.06, Math.min(0.88, w / 3.7), y0 / 3.4, (y1 - y0) / 3.4);
}
// Half an ellipse standing on y, and a disc.
function phFan(F: SbFace, t: number, y: number, r: number, h: number, o: number, c: number, n = 4) {
  const P = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * h]; for (let i = 1; i < n; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
function phDisc(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8) {
  const P = (i: number): SbP3 => [t + Math.cos(2 * Math.PI * (i + 0.5) / n) * r, o, y + Math.sin(2 * Math.PI * (i + 0.5) / n) * r]; for (let i = 1; i < n - 1; i++) sbTri(F, P(0), P(i), P(i + 1), [0, 1, 0], c);
}
function phPorthole(F: SbFace, t: number, y: number, r: number, ring: number) { phFine(F.s, () => phDisc(F, t, y, r + 0.14, 0.022, ring)); phDisc(F, t, y, r, 0.034, PH_PANE); }
// The panes of a brickmaker's house: sashes, or casements of small lights.
const PH_SASH: SbCrop[] = [[FACADE.VICT_SASH, 44, 24, 84, 98], [FACADE.BRICK, 42, 30, 86, 92], [sbVar(FACADE.VICT_SASH, 2), 48, 24, 80, 96]], PH_LEAD: SbCrop[] = [[sbVar(FACADE.VICT_GRAND, 1), 50, 30, 80, 102]];
// A window on a wall. `head`: over it nothing (0), a lintel (1) or a low arch (2).
interface PhPane { head?: number; hc?: number; frame?: number; sill?: boolean; shut?: number }
function phPane(K: PhKit, F: SbFace, t: number, y: number, w: number, h: number, crop: SbCrop, q: PhPane = {}) {
  const a = t - w / 2, e = t + w / 2, f = 0.08, hc = q.hc ?? K.b.trim, y2 = y + h + f; sbPic(F, a, e, 0.034, y, y + h, crop, 0xffffff, K.cell++, Math.floor(y / 3));
  phFine(F.s, () => {
    sbQ(F, a - f, e + f, 0.022, y - f, y2, q.frame ?? K.frame); if (q.sill !== false) sbQ(F, a - 0.2, e + 0.2, 0.028, y - f - 0.17, y - f, hc);
    if (q.head === 1) sbQ(F, a - 0.2, e + 0.2, 0.028, y2, y2 + 0.28, hc); if (q.head === 2) phFan(F, t, y2, w / 2 + 0.18, Math.min(0.45, w * 0.32), 0.028, hc);
    if (q.shut !== undefined) for (const x of [a - f - 0.42, e + f + 0.02]) sbQ(F, x, x + 0.4, 0.03, y - 0.04, y + h + 0.04, q.shut);
  });
}
const phRow = (K: PhKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, crop: SbCrop, q: PhPane = {}) => { const p = (t1 - t0) / n; if (q.shut !== undefined && p < w + 1.05) q = { ...q, shut: undefined }; for (let i = 0; i < n; i++) phPane(K, F, t0 + p * (i + 0.5), y, Math.min(w, p - 0.35), h, crop, q); };
// The stretches of the ground floor beside the entrance that have room for a window.
const phRooms = (K: PhKit, e = 0.35, min = 1.05, w = K.w) => ([[e, K.keep[0] - 0.2], [K.keep[1] + 0.2, w - e]] as [number, number][]).filter(([a, c]) => c - a > min);

// A shaped parapet or a gable: the wall over y0 under the outline `pts` ([t, y] from left to right; two points at one t are a step), edged in `cope`.
type PhPts = readonly (readonly [t: number, y: number])[];
function phCrest(F: SbFace, pts: PhPts, y0: number, c: number, cope: number, th = 0.4, o = 0.012) {
  const s = F.s;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, h0] = pts[i], [t1, h1] = pts[i + 1];
    if (t1 - t0 < 0.02) { if (Math.abs(h1 - h0) > 0.01) phFine(s, () => sbWall(F, t0, -th, t0, o, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(c, 0.86))); continue; }
    sbSlope(F, [t0, o, y0], [t1, o, y0], [t1, o, h1], [t0, o, h0], [0, 1, 0], c);
    phFine(s, () => {
      sbSlope(F, [t0, o + 0.07, h0 - 0.18], [t1, o + 0.07, h1 - 0.18], [t1, o + 0.07, h1], [t0, o + 0.07, h0], [0, 1, 0], cope); sbSlope(F, [t0, o + 0.07, h0], [t1, o + 0.07, h1], [t1, -th, h1], [t0, -th, h0], [0, 0, 1], shade(cope, 1.05));
      sbSlope(F, [t0, -th, y0], [t1, -th, y0], [t1, -th, h1], [t0, -th, h0], [0, -1, 0], shade(c, 0.8));
    });
  }
  const a = pts[0], z = pts[pts.length - 1]; phFine(s, () => { if (a[1] > y0 + 0.02) sbWall(F, a[0], -th, a[0], o, -1, 0, y0, a[1], shade(c, 0.86)); if (z[1] > y0 + 0.02) sbWall(F, z[0], -th, z[0], o, 1, 0, y0, z[1], shade(c, 0.86)); });
}
// Outlines for it by their left halves, each point a share of the width and of the height.
type PhShape = "steep" | "broad" | "bell" | "cut" | "neck" | "raised" | "steps" | "arc" | "low";
const PH_HALF: Record<PhShape, PhPts> = {
  steep: [[0, 0.1], [0.09, 0.1], [0.09, 0.28], [0.18, 0.28], [0.18, 0.46], [0.27, 0.46], [0.27, 0.64], [0.36, 0.64], [0.36, 0.82], [0.43, 0.82], [0.43, 1], [0.5, 1]],
  broad: [[0, 0.32], [0.16, 0.32], [0.16, 0.68], [0.33, 0.68], [0.33, 1], [0.5, 1]], bell: [[0, 0.16], [0.09, 0.2], [0.18, 0.36], [0.24, 0.6], [0.31, 0.76], [0.5, 1]],
  cut: [[0, 0.14], [0.06, 0.14], [0.34, 0.84], [0.34, 1], [0.5, 1]], neck: [[0, 0.16], [0.13, 0.16], [0.22, 0.42], [0.25, 0.8], [0.5, 1]], raised: [[0, 0.42], [0.2, 0.42], [0.27, 1], [0.5, 1]],
  steps: [[0, 0.24], [0.13, 0.24], [0.13, 0.56], [0.27, 0.56], [0.27, 1], [0.5, 1]], arc: [[0, 0.1], [0.07, 0.5], [0.2, 0.83], [0.35, 0.97], [0.5, 1]], low: [[0, 0.5], [0.33, 0.5], [0.33, 1], [0.5, 1]],
};
function phShape(k: PhShape, t0: number, t1: number, y: number, h: number): [number, number][] {
  const P = PH_HALF[k], at = (u: number, v: number): [number, number] => [t0 + (t1 - t0) * u, y + h * v], side = P.slice(0, -1), level = P[P.length - 1][1] === side[side.length - 1][1];   // (a level top is one piece)
  return [...(level ? side : P).map(([u, v]) => at(u, v)), ...side.slice().reverse().map(([u, v]) => at(1 - u, v))];
}

// ---- heads -----------------------------------------------------------------------------------------------
// The head of a front over t0..t1, standing `h` high on the wall's top at y, in colour c with `ac` laid in it.
type PhHead = "fan" | "steps" | "chevrons" | "fins" | "panel" | "arch" | "stair";
function phHead(K: PhKit, F: SbFace, kind: PhHead, t0: number, t1: number, y: number, h: number, c: number, ac: number) {
  const s = F.s, w = t1 - t0, m = (t0 + t1) / 2, th = 0.45, glow = (a: number, e: number, y0: number, o: number) => { if (K.lit >= 0) sbQ(F, a, e, o, y0, y0 + 0.16, K.lit, PH_GLOW); };
  if (kind === "fan") {   // rays that stand from a middle on the wall's top
    const n = 7, r = w / 2, P = (i: number, o: number, f = 1): SbP3 => [m - Math.cos(Math.PI * i / n) * r * f, o, y + Math.sin(Math.PI * i / n) * h * f];
    for (let i = 0; i < n; i++) sbTri(F, [m, 0.03, y], P(i, 0.03), P(i + 1, 0.03), [0, 1, 0], i % 2 ? c : ac);
    phFan(F, m, y, r * 0.3, h * 0.3, 0.05, phMix(ac, c), 4);
    phFine(s, () => { for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n; sbTri(F, [m, -th, y], P(i, -th), P(i + 1, -th), [0, -1, 0], shade(c, 0.8)); sbSlope(F, P(i, 0.03), P(i + 1, 0.03), P(i + 1, -th), P(i, -th), [-Math.cos(a), 0, Math.sin(a)], shade(c, 1.05)); } });
    glow(m - r, m + r, y - 0.22, 0.05);
  } else if (kind === "steps") {
    phCrest(F, phShape("steps", t0, t1, y, h), y, c, K.b.trim, th); sbQ(F, m - w * 0.17, m + w * 0.17, 0.026, y + h * 0.12, y + h * 0.78, ac); phFine(s, () => { for (const k of [-0.11, 0, 0.11]) sbQ(F, m + w * k - 0.08, m + w * k + 0.08, 0.04, y + h * 0.12, y + h * 0.78, c); }); glow(m - w * 0.23, m + w * 0.23, y + h * 0.86, 0.095);
  } else if (kind === "chevrons") {   // a saw of teeth, with a chevron laid in each
    const n = w > 7 ? 4 : 3, p = w / n, pts: [number, number][] = [[t0, y + h * 0.4]]; for (let i = 0; i < n; i++) pts.push([t0 + p * (i + 0.5), y + h], [t0 + p * (i + 1), y + h * 0.4]);
    phCrest(F, pts, y, c, K.b.trim, th); const d = Math.min(h * 0.3, 0.42);
    for (let i = 0; i < n; i++) for (const k of [0, 1]) { const x = (f: number) => t0 + p * (i + (k ? 1 - f : f)); sbSlope(F, [x(0.04), 0.026, y - d], [x(0.5), 0.026, y + h * 0.6 - d], [x(0.5), 0.026, y + h * 0.6], [x(0.04), 0.026, y], [0, 1, 0], ac); }
  } else if (kind === "fins") {   // slim fins that rise from the wall, the highest in the middle
    const n = w > 6 ? 7 : 5; for (let i = 0; i < n; i++) { const t = t0 + 0.2 + (w - 0.4) * i / (n - 1), f = 1 - Math.abs(i - (n - 1) / 2) / (n - 1) * 1.3, fw = 0.19; sbQ(F, t - fw, t + fw, 0.23, y - 0.42, y + h * f, i % 2 ? ac : c); phFine(s, () => { sbBar(F, t - fw, t + fw, y - 0.42, y + h * f, 0.23, i % 2 ? ac : c, -th, "etu"); sbWall(F, t - fw, -th, t + fw, -th, 0, -1, y, y + h * f, shade(c, 0.8)); }); }
    glow(t0 + 0.4, t1 - 0.4, y + 0.12, 0.1);
  } else if (kind === "arch") {
    phCrest(F, phShape("arc", t0, t1, y, h), y, c, K.b.trim, th); phFan(F, m, y, w * 0.33, h * 0.7, 0.026, ac, 5); phFan(F, m, y, w * 0.2, h * 0.43, 0.04, c, 4); if (K.lit >= 0) phFan(F, m, y, w * 0.08, h * 0.2, 0.054, K.lit, 3);
  } else if (kind === "stair") {   // steps that climb to one end
    const k = K.M(68) < 0.5, at = (u: number): number => (k ? t0 + w * u : t1 - w * u), P: [number, number][] = [[at(0), y + h * 0.25], [at(0.35), y + h * 0.25], [at(0.35), y + h * 0.6], [at(0.68), y + h * 0.6], [at(0.68), y + h], [at(1), y + h]];
    phCrest(F, k ? P : P.reverse(), y, c, K.b.trim, th); const [a, e] = [at(0.75), at(0.93)].sort((p, q) => p - q); sbQ(F, a, e, 0.026, y - 0.3, y + h * 0.72, ac);
  } else {   // a plain cap with a panel let into it
    phCrest(F, [[t0, y + h * 0.6], [t1, y + h * 0.6]], y, c, K.b.trim, th); const e = w * 0.3, dn = Math.min(h * 0.35, 0.42); phBar(F, m - e, m + e, y - dn, y + h * 0.42, 0.06, ac, 0, "fetu");
    phFine(s, () => { for (let i = -2; i <= 2; i++) sbQ(F, m + e * i * 0.36 - 0.07, m + e * i * 0.36 + 0.07, 0.075, y - dn * 0.8, y + h * 0.35, c); }); glow(t0 + 0.3, t1 - 0.3, y + h * 0.46, 0.09);
  }
}
const phMix = (a: number, c: number) => lerpColor(a, c, 0.5);

// ---- walls -----------------------------------------------------------------------------------------------
// Columns of windows for tall recessed bays: a tile, the pixels it takes, and how wide it is drawn (m).
const PH_WINS: SbWin[] = [[FACADE.DECO, 34, 94, 1.7], [sbVar(FACADE.DECO, 2), 26, 102, 2.3], [FACADE.OFFICE, 2, 126, 3.4], [sbVar(FACADE.OFFICE, 2), 2, 126, 3.4], [sbVar(FACADE.OFFICE, 3), 2, 126, 3.4], [sbVar(FACADE.PUNCHED, 3), 28, 100, 2.3]];
const PH_FLAT: SbWin[] = [[FACADE.PUNCHED, 34, 94, 1.8], [sbVar(FACADE.PUNCHED, 2), 14, 114, 3], [sbVar(FACADE.PUNCHED, 3), 28, 100, 2.2], [sbVar(FACADE.PUNCHED, 1), 40, 88, 1.45]];
const phEven = (t0: number, t1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => t0 + (t1 - t0) * i / n);
// Storeys of windows recessed by `rec` between piers `pw` wide on the edges e (`end` wide at the first and the last), under a band `hd` tall.
interface PhBays { y0: number; fh: number; n: number; e: number[]; pw: number; end: number; rec: number; win: SbWin; pc: number; sp: number; hd: number; po?: number; hc?: number; pt?: (i: number) => number }
function phBays(K: PhKit, F: SbFace, Q: PhBays) {
  const k = Q.e.length - 1, y1 = Q.y0 + Q.fh * Q.n, top = y1 + Q.hd, po = Q.po ?? 0, a0 = Q.e[0], a1 = Q.e[k], cell = K.cell; K.cell += k;
  for (let i = 0; i < k; i++) { const t0 = i ? Q.e[i] + Q.pw / 2 : a0 + Q.end, t1 = i < k - 1 ? Q.e[i + 1] - Q.pw / 2 : a1 - Q.end, m = Math.max(1, Math.round((t1 - t0) / Q.win[3])); for (let j = 0; j < m; j++) sbStrip(F, t0 + (t1 - t0) * j / m, t0 + (t1 - t0) * (j + 1) / m, -Q.rec + 0.02, Q.y0, Q.fh, Q.n, Q.win[0], Q.win[1], Q.win[2], Q.sp, cell + i * 3 + j); }
  for (let i = 0; i <= k; i++) {
    const t0 = i === 0 ? a0 : i === k ? a1 - Q.end : Q.e[i] - Q.pw / 2, t1 = i === 0 ? a0 + Q.end : i === k ? a1 : Q.e[i] + Q.pw / 2, end = i === 0 || i === k, o = end ? 0 : po, up = Q.pt?.(i) ?? 0.03;
    if (end) phSkin(F, Q.y0, top, Q.pc, K.b.mat, 0, t0, t1); else sbQ(F, t0, t1, o, Q.y0, o > 0.02 ? top + up : y1, Q.pc);
    phFine(F.s, () => { if (i || !F.c0) sbWall(F, t0 + (i ? 0 : 0.004), -Q.rec - 0.08, t0 + (i ? 0 : 0.004), o, -1, 0, Q.y0, o > 0.02 ? top + up : end ? top : y1, shade(Q.pc, 0.8)); if (i < k || !F.c1) sbWall(F, t1 - (i < k ? 0 : 0.004), -Q.rec - 0.08, t1 - (i < k ? 0 : 0.004), o, 1, 0, Q.y0, o > 0.02 ? top + up : end ? top : y1, i === k && F.which % 3 ? shade(K.b.wall, 0.88) : shade(Q.pc, 0.8)); if (o > 0.02) { sbFlat(F, t0, t1, -0.4, o, top + up, shade(Q.pc, 1.05)); if (up > 0.1) sbWall(F, t0, -0.4, t1, -0.4, 0, -1, top, top + up, shade(Q.pc, 0.8)); } });
  }
  sbQ(F, a0 + Q.end, a1 - Q.end, 0, y1, top, Q.hc ?? Q.pc); phFine(F.s, () => { sbFlat(F, a0 + Q.end, a1 - Q.end, -Q.rec, 0, y1, shade(Q.pc, 0.55), -1); sbFlat(F, F.which % 3 ? Math.max(a0, Q.rec + 0.1) : a0, a1, -Q.rec - 0.08, 0, Q.y0, shade(Q.pc, 0.9)); });
}
// Columns of windows on a flat wall.
function phCols(K: PhKit, F: SbFace, t0: number, t1: number, n: number, y0: number, fh: number, floors: number, win: SbWin, c: number, o = 0.02) {
  const p = (t1 - t0) / n; for (let i = 0; i < n; i++) { const w = Math.min(win[3], p * 0.94), m = t0 + p * (i + 0.5); sbStrip(F, m - w / 2, m + w / 2, o, y0, fh, floors, win[0], win[1], win[2], c, K.cell++); }
}
// A flat roof on R at y inside a parapet `ph` tall along its sides and its back, and along its front too with `front`: a head stands there otherwise.
function phRoof(K: PhKit, R: SbRect, y: number, ph: number, c: number, front = false, in0 = 0) {   // (`in0`: how far back from the front its sheet starts)
  sbRoof(K.b, K.s, in0 ? { ...R, n0: R.n0 + in0 } : R, y, 0, c); if (!ph) return; const cap = shade(c, 0.86);
  for (const k of [1, 2, 3]) { const F = sbFace(K.b, K.s, R, k), e = k === 3 ? 0.03 : 0.48, z = k === 3 ? F.L - 0.03 : F.L, o = -0.028; phFine(K.s, () => { sbQ(F, e, z, o, y, y + ph, c); sbWall(F, e, o - 0.22, z, o - 0.22, 0, -1, y, y + ph, shade(c, 0.8)); sbFlat(F, e, z, o - 0.22, o, y + ph - (k === 3 ? 0.012 : 0), cap); }); }
  if (front) { const F = sbFace(K.b, K.s, R, 0); sbQ(F, 0, F.L, 0, y, y + ph, c); phFine(K.s, () => { sbWall(F, 0, -0.25, F.L, -0.25, 0, -1, y, y + ph, shade(c, 0.8)); sbFlat(F, 0, F.L, -0.25, 0, y + ph, cap); for (const [t, d] of [[0, -1], [F.L, 1]] as const) sbWall(F, t, -0.47, t, 0, d, 0, y, y + ph, c); }); }
}
// The front door. From afar it is its leaf and frame, which drawEntry draws first (30 vertices).
function phDoor(K: PhKit, stone: number, head: 0 | 1 | 2, hood = false, y1 = SB_G + 3.4) {
  const { b, s } = K; if (K.E) { const m = s.mark(); drawEntry(s, b, { stone, wood: K.frame === 0x2e3036 ? b.accent : K.frame, wall: shade(stone, 0.72), head, headC: stone, hood }); s.fineFrom(m + 30); }
  else sbEntry(b, K.F, Math.max(1.12, Math.min(K.w - 1.12, K.D)), head ? "stone" : "plain", y1);
}
// A house's ground floor: its box, the wall with the way in through it, windows in the rooms beside the door, and a plinth. `sides`: windows on a street's side too.
interface PhGround { y1: number; c: number; mat: Material; crop: SbCrop; ww: number; wh: number; sill?: number; q?: PhPane; stone: number; head: 0 | 1 | 2; hood?: boolean }
function phGround(K: PhKit, Q: PhGround) {
  const { b, s, R, F } = K; sbGround(b, s, R, SB_G, Q.y1, Q.c, K.fr, 0.06, FACADE.BRICK); sbCutWall(b, F, 0, F.L, SB_G, Q.y1, Q.c, Q.mat);
  const y = K.floor + (Q.sill ?? 0.75), h = Math.min(Q.wh, Q.y1 - y - 0.45); for (const [a, e] of phRooms(K)) phRow(K, F, a, e, Math.max(1, Math.floor((e - a) / (Q.ww + 0.5))), y, Q.ww, h, Q.crop, Q.q);
  for (const q of K.fr) if (q) { const G = sbFace(b, s, R, q); phSkin(G, SB_G, Q.y1, Q.c, Q.mat); const n = 2 * Math.floor(G.L / 7) + 1; phRow(K, G, 0.8, G.L - 0.8, n, y, Q.ww, h, Q.crop, Q.q); }
  phDoor(K, Q.stone, Q.head, Q.hood, Q.y1);
}
// The ground before a house: a low wall and a bed of green.
function phGarden(K: PhKit, c: number) {
  const { b, s, F } = K, o = b.n0 - 0.06; if (b.n0 < 0.7) return;
  phFine(s, () => { for (const [t0, t1] of [[0.03, K.keep[0] - 0.05], [K.keep[1] + 0.05, F.L - 0.03]]) if (t1 - t0 > 0.5) {
    sbFlat(F, t0, t1, 0.02, o - 0.2, SB_G + 0.015, 0x55703f); sbBlock(b, s, F.a + t0, F.a + t1, b.n0 - o, b.n0 - o + 0.2, SB_G, SB_G + 0.55, c); if (K.M(62) < 0.6) sbBlock(b, s, F.a + t0 + 0.15, F.a + t1 - 0.15, b.n0 - o + 0.24, b.n0 - o + 0.6, SB_G, SB_G + 0.8, 0x43683a);
  } });
}
// A ground floor of piers and openings (avBase) on every front, for flats and shops, with a plain band over it.
function phShops(K: PhKit, y1: number, c: number, rec: number, entry: SbEntry, fill: SbFill, pitch = 3.6) {
  const { s, R } = K, b = K.E ? K.b : { ...K.b, door: Math.max(R.a0 + 1.4, Math.min(R.a1 - 1.4, K.b.door)) }, shop = b.shop > 0, base = y1 < SB_LOW + 0.7 ? { ...b, done: b.done.filter((v) => v !== "awning") } : b;   // (Over so low a floor an awning would reach up into the balconies.)
  sbGround(b, s, R, SB_G, y1, b.wall, K.fr, rec + 0.06, FACADE.PUNCHED);
  for (const q of K.fr) avBase(base, sbFace(b, s, R, q), { y1, head: y1 - SB_G - (shop ? 0.85 : 0.65), pitch: shop ? 3.8 : pitch, pier: 0.5, rec, c, entry, sign: shop, hw: 1.5, fill: () => (shop ? (K.M(69) < 0.5 ? "shop" : "tall") : fill) });
  const F = sbFace(b, s, R, 0); for (const [on, t, h] of [[F.c0, 0, -1], [F.c1, F.L, 1]] as const) if (!on) sbWall(F, t, -rec - 0.06, t, -rec, h, 0, SB_G, y1, c);   // (the end of the box's wall, up to the shop front's)
}

// ---- curves ----------------------------------------------------------------------------------------------
// A line of points (t, o) along a face, from left to right as the viewer sees it.
type PhPath = readonly (readonly [t: number, o: number])[];
const phArc = (ct: number, co: number, rx: number, ry: number, from: number, to: number, n: number): PhPath => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [ct - Math.cos(a) * rx, co + Math.sin(a) * ry] as const; });
// A wall along a path: its colour, or `n` storeys of a tile whose windows run on from piece to piece.
function phRun(F: SbFace, P: PhPath, y0: number, y1: number, c: number, tile = -1, n = 1, cell = 0) {
  for (let i = 0; i + 1 < P.length; i++) { const [a, p] = P[i], [z, q] = P[i + 1], L = Math.hypot(z - a, q - p); sbWall(F, a, p, z, q, p - q, z - a, y0, y1, c, tile, cell + i * 0.5, Math.max(1, Math.round(L / 1.7)) * 0.5, 0, n); }
}
// A band along a path, `proj` out from it, its corners mitred.
function phBand(F: SbFace, P: PhPath, y0: number, y1: number, proj: number, c: number, lids = true, back = 0) {
  const n = P.length - 1, N = P.slice(1).map(([t, o], i) => { const L = Math.hypot(t - P[i][0], o - P[i][1]); return [(P[i][1] - o) / L, (t - P[i][0]) / L]; });
  const off = (d: number) => P.map(([t, o], i): [number, number] => { const [a, e] = N[Math.max(0, i - 1)], [f, g] = N[Math.min(n - 1, i)], k = d / (1 + a * f + e * g), x = t + (a + f) * k; return [i === 0 && F.c0 && t < 0.01 ? -d : i === n && F.c1 && t > F.L - 0.01 && o > -0.01 ? F.L + d : Math.max(F.c0 ? -9 : 0.012, Math.min(F.c1 ? F.L + 9 : F.L - 0.012, x)), o + (e + g) * k]; });
  const Q = off(proj), B = back ? off(-back) : P;
  for (let i = 0; i < n; i++) sbWall(F, ...Q[i], ...Q[i + 1], N[i][0], N[i][1], y0, y1, c);
  if (lids) phFine(F.s, () => { for (let i = 0; i < n; i++) { sbSlope(F, [...Q[i], y1], [...Q[i + 1], y1], [...B[i + 1], y1], [...B[i], y1], [0, 0, 1], shade(c, 1.05)); sbSlope(F, [...Q[i], y0], [...Q[i + 1], y0], [...P[i + 1], y0], [...P[i], y0], [0, 0, -1], shade(c, 0.6)); } if (back) for (const i of [0, n]) if (P[i][1] < -2.5) sbWall(F, ...Q[i], ...P[i], 0, -1, y0, y1, shade(c, 0.85)); });   // (its end at the back of the building)
}
// A level sheet from a point to a path.
const phLid = (F: SbFace, P: PhPath, t: number, o: number, y: number, c: number, up = 1) => { for (let i = 0; i + 1 < P.length; i++) sbTri(F, [t, o, y], [...P[i], y], [...P[i + 1], y], [0, 0, up], c); };
// A pipe rail along a path.
function phRail(F: SbFace, P: PhPath, y: number, c: number) {
  phFine(F.s, () => { for (let i = 0; i + 1 < P.length; i++) { const [a, p] = P[i], [z, q] = P[i + 1]; const u = p - q, v = z - a, l = Math.hypot(u, v), e = v / l * 0.07, g = -u / l * 0.07; for (const d of [1, -1]) { for (const h of [0.45, 0.9]) sbWall(F, a, p, z, q, u * d, v * d, y + h - 0.05, y + h + 0.03, c); sbWall(F, a, p, a + e, p + g, u * d, v * d, y, y + 0.9, c); if (i + 2 === P.length) sbWall(F, z - e, q - g, z, q, u * d, v * d, y, y + 0.9, c); } } });
}
// A half-round balcony, its slab and its solid front.
function phBalcony(F: SbFace, t: number, r: number, out: number, y: number, c: number, round: boolean, h = 0.95) {
  out = Math.min(out, F.high - 0.03); y = Math.max(y, SB_LOW + 0.01); const P: PhPath = round ? phArc(t, 0, r, out, 0, Math.PI, 4) : [[t - r, 0], [t - r + 0.1, out * 0.6], [t - r + 0.6, out], [t + r - 0.6, out], [t + r - 0.1, out * 0.6], [t + r, 0]]; phRun(F, P, y, y + h, c);
  phFine(F.s, () => { phLid(F, P, t, 0, y, shade(c, 0.6), -1); phLid(F, P, t, 0, y + 0.12, shade(c, 0.85)); for (let i = 0; i + 1 < P.length; i++) { const [a, p] = P[i], [z, q] = P[i + 1]; sbWall(F, a, p, z, q, q - p, a - z, y + 0.12, y + h, shade(c, 0.8)); } });
}

// ---- the types ---------------------------------------------------------------------------------------------
// A brickmaker's row house. Its model picks the gable's outline, the windows' rhythm, and stone bands, blind arches, shutters or a column of
// loading doors.
const phStepGable: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd), { M, Mi, F, w, R } = K, y1 = phY1(K, 3.3), fh = 2.95 + M(1) * 0.2, up = b.floors - 1, top = y1 + up * fh + 0.2, form = Mi(2, 6), deco = Mi(3, 4), shape = (["steep", "broad", "bell", "cut", "neck", "raised"] as const)[form];
  const stone = Math.abs(phLum(b.trim) - phLum(b.wall)) > 45 ? b.trim : phLum(b.wall) > 120 ? shade(b.wall, 0.66) : 0xe6dabd, crop = Mi(4, 2) ? PH_LEAD[0] : PH_SASH[Mi(5, 3)], n = w < 6 ? 2 : [2, 3, 3][Mi(6, 3)], shut = M(7) < 0.35 ? lerpColor(b.accent, 0x2c2f36, 0.25) : undefined, low = M(8) < 0.3 ? shade(b.wall, 0.8) : b.wall;
  phGround(K, { y1, c: low, mat: b.mat, crop, ww: 1.05, wh: 1.85, q: { head: deco === 1 ? 2 : 1, hc: stone, shut }, stone, head: deco === 1 ? 2 : 1 });
  sbBody(b, s, R, y1, top, b.wall, K.fr, 0.06, FACADE.BRICK, up);
  for (const q of K.fr) {
    const G = sbFace(b, s, R, q); phSkin(G, y1, top, b.wall, b.mat);
    if (q) { for (let f = 0; f < up; f++) phRow(K, G, 0.6, G.L - 0.6, 3, y1 + fh * f + 0.7, 1.05, 1.8, crop, { hc: stone, head: 1 }); phBar(G, 0, G.L, top - 0.14, top + 0.14, 0.2, stone, 0, "fetub"); }
  }
  const load = deco === 3 && n === 3 && up > 1, p = (w - 0.5) / n, ww = Math.min(1.1, p - 0.4), h = shape === "raised" ? 1.7 : w * (shape === "steep" ? 0.66 : shape === "neck" ? 0.7 : 0.56), m = w / 2;
  if (deco === 2) for (let i = 0; i < n; i++) { const t = 0.25 + p * (i + 0.5), r = p / 2 - 0.12, yt = y1 + up * fh - 0.45; sbQ(F, t - r, t + r, 0.012, y1 + 0.35, yt, shade(b.wall, 0.8)); phFine(s, () => phFan(F, t, yt, r, Math.min(r, 0.5), 0.012, shade(b.wall, 0.8))); }   // each column of windows in a tall blind arch
  for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) {
    const t = 0.25 + p * (i + 0.5), y = y1 + fh * f + 0.62;
    if (load && i === 1) { sbPic(F, t - 0.7, t + 0.7, 0.03, y - 0.4, y + 2, [sbVar(FACADE.VICT_WAREHOUSE, b.model % 3), 31, 20, 97, 124], 0xffffff); phBar(F, t - 0.8, t + 0.8, y - 0.55, y - 0.42, 0.24, stone); } else phPane(K, F, t, y, ww, f === up - 1 && up > 1 ? 1.6 : 1.85, crop, { head: deco === 1 ? 2 : deco === 2 ? 0 : 1, hc: stone, shut: shut !== undefined && ww + 1 < p ? shut : undefined });
  }
  if (deco === 0) for (let f = 0; f < up; f++) for (const v of [0.32, 1.42]) { const y = y1 + fh * f + v; sbQ(F, 0.02, w - 0.02, 0.012, y, y + 0.2, stone); }   // courses of stone
  phBar(F, 0, w, y1 - 0.12, y1 + 0.12, 0.08, stone, 0, "ftu");
  // The gable, its small windows and the roof behind it.
  const pts = phShape(shape, 0.015, w - 0.015, top, h); phCrest(F, pts, top, b.wall, stone);
  if (shape === "raised") { phBar(F, 0, w, top - 0.12, top + 0.14, 0.24, stone, 0, "ftu"); phRoof(K, sbBehind(b, R, 0.01), top, 0, b.wall); for (const q of [1, 2]) { const G = sbFace(b, s, R, q); phFine(s, () => sbBar(G, 0.4, G.L, top, top + 0.45, 0, b.wall, -0.25, "ftb")); } if (w > 6.3) sbRoofTop(b, s, R, top, rnd, { units: 1 }); if (M(9) < 0.6) { const c = deco === 0 ? stone : b.accent; sbQ(F, m - w * 0.17, m + w * 0.17, 0.03, top + h * 0.35, top + h * 0.72, c); } }
  else {
    const hr = h * ({ steep: 0.82, broad: 0.86, bell: 0.82, cut: 0.92, neck: 0.36, raised: 0 } as const)[shape], back = -b.d, e = 0, r0 = -0.38;
    for (const k of [0, 1]) { const x = k ? w - e : e; sbSlope(F, [x, r0, top], [x, back, top], [m, back, top + hr], [m, r0, top + hr], [k ? 1 : -1, 0, 1], b.roof); } sbTri(F, [e, back, top], [w - e, back, top], [m, back, top + hr + 0.03], [0, -1, 0], shade(b.wall, 0.85));
    const wy = top + h * 0.2; if (shape === "neck" || shape === "cut" || M(9) < 0.5) phPane(K, F, m, wy, 0.95, Math.min(1.5, h * 0.4), crop, { head: 2, hc: stone }); else { for (const k of [-0.13, 0.13]) phPane(K, F, m + w * k, wy, 0.8, 1.15, crop, { head: 1, hc: stone }); if (h > 3.6) phPorthole(F, m, top + h * 0.72, 0.28, stone); }
    if (load) phBar(F, m - 0.09, m + 0.09, top + h * 0.8, top + h * 0.8 + 0.2, 0.85, 0x3a3230);   // the hoist's beam
    if (deco === 0) for (const v of [0.12, 0.46]) { const y = top + h * v - 0.1, inset = pts.find(([, q]) => q > y + 0.4)?.[0] ?? m; if (v < 0.4 || shape !== "bell") phFine(s, () => sbQ(F, inset + 0.1, w - inset - 0.1, 0.028, y, y + 0.18, stone)); }
    if (M(10) < 0.6) { const a = M(11) < 0.5 ? R.a0 + 0.05 : R.a1 - 0.85, n0 = R.n0 + b.d * 0.55; sbBlock(b, s, a, a + 0.8, n0, n0 + 1, top, top + Math.max(1.4, hr * 0.75), shade(b.wall, 0.8)); }
  }
  phGarden(K, stone);
};

// A narrow deco house. Its model picks one, two, three or four columns of windows between piers, a flat wall with a stair's slot, or a
// folded bay, and the head over them.
const phJazz: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd, true), { M, Mi, F, w, R, pier } = K, y1 = phY1(K, 3.6), fh = 3.05 + M(1) * 0.15, form = Mi(2, 6), up = b.floors - 1, set = up > 1 && form < 4 && M(3) < 0.4 ? 1 : 0, n = up - set, hd = 0.55 + M(4) * 0.4, yw = y1 + n * fh, top = yw + hd, rec = 0.3, ac = b.accent;
  const head = ([["fan", "arch", "fan"], ["steps", "panel"], ["chevrons", "steps"], ["fins", "chevrons"], ["stair", "panel"], ["chevrons", "fan"]] as const)[form][Mi(5, form ? 2 : 3)] as PhHead, low = [b.wall, shade(b.wall, 0.75), pier][Mi(6, 3)], win = PH_WINS[[[2, 4, 3], [0, 1, 0], [1, 2, 5], [0, 0, 0], [2, 3, 4], [2, 3, 4]][form][Mi(7, 3)]], flat = form > 3;
  phGround(K, { y1, c: low, mat: b.mat, crop: [PH_STEEL, SB_CASE, SB_TWO][Mi(8, 3)], ww: 1.9, wh: 1.7, stone: flat || M(9) < 0.5 ? b.trim : ac, head: M(10) < 0.6 ? 1 : 0, hood: true });
  sbBody(b, s, R, y1, top, b.wall, K.fr, flat ? 0.06 : rec + 0.06, FACADE.BRICK, n); phBar(F, 0, w, y1 - 0.14, y1 + 0.1, 0.12, b.trim, 0, "ftu");
  for (const q of K.fr) if (q) { const G = sbFace(b, s, R, q); if (flat) { phSkin(G, y1, top, b.wall, b.mat); phCols(K, G, 0.6, G.L - 0.6, 3, y1, fh, n, PH_FLAT[0], b.wall); } else phBays(K, G, { y0: y1, fh, n, e: phEven(0, G.L, 4), pw: 0.9, end: 1, rec, win: PH_WINS[0], pc: b.wall, sp: K.dark, hd }); phCrest(G, set ? [[0.1, top + 0.45], [1.85, top + 0.45]] : phShape("low", 0.1, G.L - 0.015, top, 0.9), top, b.wall, b.trim); }
  let h = 1.5 + M(11) * 0.7, t0 = 0.015, t1 = w - 0.015;
  if (!flat) {
    const e = [phEven(0, w, 1), phEven(0, w, 3), phEven(0, w, 2), phEven(0, w, w < 6.4 ? 4 : 5)][form], end = [w * (0.17 + M(12) * 0.05), 0.55, 0.6, 0.4][form], big = form === 1 && M(13) < 0.5 ? 0.16 : form === 2 ? 0.2 : form === 3 ? 0.14 : 0;
    phBays(K, F, { y0: y1, fh, n, e, pw: [0, 0.6, 0.85, 0.3][form], end, rec, win, pc: pier, sp: K.dark, hd, po: big, hc: M(14) < 0.5 ? b.wall : pier, pt: (i) => (form === 2 && i === 1 ? h + 0.7 : 0.03) });
    if (form === 0) { t0 = end * (head === "fan" ? 0.8 : 0.3); t1 = w - t0; h = Math.min(h + 0.6, (t1 - t0) * 0.5); if (M(15) < 0.6) for (const x of [end * 0.5, w - end * 0.5]) phFine(s, () => { for (const d of [-0.2, 0.05]) sbQ(F, x + d, x + d + 0.12, 0.014, y1 + 0.6, yw, shade(pier, 0.75)); }); }
  } else {
    phSkin(F, y1, top, b.wall, b.mat);
    if (form === 4) {   // a stair's slot of glass on one side, broad windows on the other
      const k = K.D < w / 2 ? 0 : 1, sw = 1.25, a = k ? w - 0.5 - sw : 0.5, r0 = k ? 0.45 : a + sw + 0.5, r1 = k ? a - 0.5 : w - 0.45; phBar(F, a - 0.22, a + sw + 0.22, y1 + 0.1, yw + 0.3, 0.1, ac, 0, "fet"); for (let f = 0; f < n; f++) sbPic(F, a, a + sw, 0.115, y1 + fh * f + 0.35, y1 + fh * (f + 1) + 0.3, PH_STEEL, 0xffffff, f, f);
      for (let f = 0; f < n; f++) { phPane(K, F, (r0 + r1) / 2, y1 + fh * f + 0.8, r1 - r0 - 0.2, 1.65, SB_FOUR, { sill: false }); phBar(F, r0 - 0.1, r1 + 0.1, y1 + fh * f + 0.5, y1 + fh * f + 0.68, 0.14, b.trim); }
    } else {   // a bay folded like a book, under a cap of its own
      const bw = Math.min(3.9, w - 1.6), o = Math.min(0.75, F.high - 0.05), a = (w - bw) / 2, P: PhPath = [[a, 0], [w / 2, o], [w - a, 0]]; phRun(F, P, y1 + 0.1, yw + 0.35, pier); phFine(s, () => phLid(F, P, w / 2, 0, y1 + 0.1, shade(pier, 0.55), -1)); phLid(F, P, w / 2, 0, yw + 0.35, b.trim);
      for (const [i, G] of [phSeg(F, a, 0, w / 2, o), phSeg(F, w / 2, o, w - a, 0)].entries()) for (let f = 0; f < n; f++) { const y = y1 + fh * f; sbPic(G, 0.18, G.L - 0.14, 0.02, y + 0.85, y + 2.6, SB_CASE, 0xffffff, K.cell + i + f, f); phFine(s, () => sbQ(G, 0.1, G.L - 0.06, 0.02, y + 0.3, y + 0.62, ac)); }
      if (w - bw > 2.6) for (const x of [a / 2, w - a / 2]) phCols(K, F, x - 0.6, x + 0.6, 1, y1, fh, n, PH_WINS[0], b.wall);
    }
  }
  phHead(K, F, head, t0, t1, top, h, form === 3 || M(16) < 0.5 ? pier : b.wall, ac);
  if (set) {   // the top storey stands back from the street under the Sky Law
    const T = { ...R, n0: R.n0 + 1.9 }, y2 = top + fh, G = sbFace(b, s, T, 0); sbBody(b, s, T, top, y2, b.wall, [0], 0.06, FACADE.BRICK); sbQ(G, 0, G.L, 0, top, y2, b.wall); sbPic(G, 0.7, w - 0.7, 0.02, top + 0.5, y2 - 0.5, SB_FOUR, 0xffffff, K.cell); phBar(G, 0, G.L, y2 - 0.1, y2 + 0.3, 0.15, pier, -0.47, "fetub"); for (const q of K.fr) if (q) phCols(K, sbFace(b, s, T, q), 0.6, b.d - 2.5, 2, top, fh, 1, PH_FLAT[0], b.wall); sbFlat(F, 0, w, -1.9, 0, top - 0.004, b.roof); phRoof(K, T, y2, 0.3, b.wall); sbRoofTop(b, s, T, y2, rnd);
  } else { phRoof(K, R, top, flat ? 0.4 : 0.42, b.wall); sbRoofTop(b, s, R, top, rnd, { units: 1 }); }
  phGarden(K, low);
};

// A streamlined house. Its model picks a rounded end in ribbons of glass, a half-round bow beside a slab tower, a flat front with portholes
// and a corner window, or a rounded end whose top storey is a ship's bridge on a deck.
const phStream: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd), { M, Mi, F, w, D, R, fr } = K, y1 = phY1(K, 3.3), fh = 3, up = b.floors - 1, top = y1 + up * fh + 0.35, band = Math.abs(phLum(b.trim) - phLum(b.wall)) > 40 ? b.trim : b.accent;
  const room = (k: number) => (k ? w - K.keep[1] : K.keep[0]) - 0.15, end = fr.includes(1) !== fr.includes(2) && room(fr.includes(2) ? 1 : 0) > 1.3 ? (fr.includes(2) ? 1 : 0) : room(1) > room(0) ? 1 : 0, r = Math.min(room(end), 1.7 + M(1) * 1.7, w * 0.45, b.d * 0.3), form = r < 1.25 ? 2 : Mi(2, 4);
  const tile = sbVar(FACADE.RIBBON, Mi(3, 4)), low = M(4) < 0.4 ? shade(b.wall, 0.72) : M(4) < 0.7 ? lerpColor(b.accent, b.wall, 0.3) : b.wall, cell = K.cell, street = fr.includes(end + 1), x = (t: number) => (end ? t : w - t);   // (x: from a t counted towards the curve)
  const order = (P: PhPath): PhPath => (end ? P : P.map(([t, o]) => [w - t, o] as const).reverse());
  let flat = w, P: PhPath = [[0, 0], [w, 0]], deck: SbRect = R, back = 0;
  if (form === 2) { sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.06); sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up); }
  else {
    // The curve stands before two boxes: one behind it over the whole lot, and one beside it.
    const bow = form === 1; back = bow ? 1.15 : r; flat = bow ? Math.max(end ? K.keep[1] : w - K.keep[0], 0) + 0.15 : w - r;
    if (bow) flat = Math.max(flat, w * 0.3); const L = w - flat, C: PhPath = bow ? phArc(flat + L / 2, -back, L / 2 - 0.05, back, 0, Math.PI, 6) : phArc(w - r, -r, r, r, Math.PI / 2, Math.PI, 4);
    P = order(bow ? C : [[0, 0], ...C]); const S: SbRect = end ? { ...R, a1: R.a0 + flat, n1: R.n0 + back } : { ...R, a0: R.a1 - flat, n1: R.n0 + back }, B: SbRect = { ...R, n0: R.n0 + back }, own = fr.filter((q) => q !== end + 1);
    const deep = K.E?.kind === ENTRY.recess ? K.E.n - b.n0 + 0.16 : 0, yb = form === 3 ? top - fh : top; sbGround(b, s, { ...S, n1: R.n0 + Math.max(back, deep) }, SB_G, y1, b.wall, own, 0.06); sbBody(b, s, S, y1, yb, b.wall, own, 0.06); sbBody(b, s, B, SB_G, yb, b.wall, fr, 0.06, FACADE.PUNCHED, b.floors); deck = B;
  }
  const n = form === 3 ? up - 1 : up, yt = form === 3 ? top - fh : top, G = phSeg(F, x(0) < x(flat) ? 0 : w - flat, 0, x(0) < x(flat) ? flat : w, 0); G.c0 = F.c0 && (end === 1 || form === 2); G.c1 = F.c1 && (end === 0 || form === 2);
  // The ground floor: a wall with the door through it, and a band of windows round the curve.
  sbCutWall(b, F, end ? 0 : w - flat, end ? flat : w, SB_G, y1, low, b.mat); const curve = form === 2 ? null : form === 1 ? P : end ? P.slice(1) : P.slice(0, -1);
  if (curve) phRun(F, curve, SB_G, y1, low, tile, 1, cell);
  const rooms: [number, number][] = [[(end ? 0 : w - flat) + 0.35, K.keep[0] - 0.2], [K.keep[1] + 0.2, (end ? flat : w) - 0.35]]; for (const [a, e] of rooms) if (e - a > 0.9) { if (e - a < 1.4 || (form === 2 && M(5) < 0.6)) phPorthole(F, (a + e) / 2, K.floor + 1.75, 0.42, band); else phPane(K, F, (a + e) / 2, K.floor + 0.95, Math.min(3.4, e - a - 0.2), 1.4, SB_FOUR, { sill: false }); }
  phDoor(K, band, 0, true, y1);
  if (form === 1 || form === 2) {
    // A plain slab of wall over the door, taller than the rest.
    const a = form === 1 ? (end ? 0 : w - flat) : (D < 1.6 ? 0 : D > w - 1.6 ? w - 2.4 : D - 1.2), e = form === 1 ? a + flat : a + 2.4, rise = 0.6 + M(6) * 2.2;
    if (form === 1) {
      phSkin(F, y1, yt, b.wall, b.mat, 0, a, e); phCrest(F, [[a + 0.015, yt + rise], [e - 0.015, yt + rise]], yt, b.wall, band, back); if (flat > 3.4) phCols(K, F, a + 0.4, e - 0.4, flat > 5.6 ? 2 : 1, y1, fh, n, PH_FLAT[1], b.wall); else for (let f = 0; f < n; f++) phPorthole(F, (a + e) / 2, y1 + fh * f + 1.6, 0.5, band);
      phRun(F, P, y1, yt, b.wall, tile, n, cell + 2); phLid(F, P, flat + (end ? (w - flat) / 2 : -flat + (w - flat) / 2), -back, yt, b.roof);
      for (let f = 0; f <= n; f++) phBand(F, P, y1 + f * fh - 0.14, y1 + f * fh + 0.14, 0.12, band); phRail(F, P, yt, 0xdfe3e2);
      const j = end ? flat : w - flat; phFine(s, () => sbWall(F, j, -0.06, j, 0, end ? 1 : -1, 0, SB_G, yt, shade(b.wall, 0.86)));
    } else {
      phSkin(F, y1, yt, b.wall, b.mat); const k = D < w / 2, g0 = k ? e + 0.4 : 0, g1 = k ? w : a - 0.4, cw = Math.min(3.4, g1 - g0);
      for (let f = 0; f < n; f++) { const y = y1 + fh * f; if (cw > 1.2) sbPic(F, k ? w - cw : 0.02, k ? w - 0.02 : cw, 0.03, y + 0.9, y + 2.35, SB_FOUR, 0xffffff, cell + f, f); const q0 = k ? g0 : g0 + cw, q1 = k ? g1 - cw : g1; if (q1 - q0 > 1.5) phPorthole(F, (q0 + q1) / 2, y + 1.6, 0.48, band); for (const v of [0.62, 2.5]) if (g1 - g0 > 0.6) phBar(F, k ? g0 : 0, k ? w : g1, y + v, y + v + 0.14, 0.12, band); }
      phBar(F, a, e, y1 + 0.1, yt + rise, 0.24, M(7) < 0.5 ? b.wall : lerpColor(b.accent, b.wall, 0.15), -0.4, "fet"); phFine(s, () => sbWall(F, a < 0.02 && F.c0 ? -0.24 : a, -0.4, e > w - 0.02 && F.c1 ? w + 0.24 : e, -0.4, 0, -1, y1 + 0.1, yt + rise, shade(b.wall, 0.8))); sbPic(F, (a + e) / 2 - 0.55, (a + e) / 2 + 0.55, 0.26, y1 + 0.7, yt - 0.2, PH_STEEL, 0xffffff, cell); phRail(F, k ? [[e + 0.1, -0.3], [w - 0.1, -0.3]] : [[0.1, -0.3], [a - 0.1, -0.3]], yt + 0.02, 0xdfe3e2);
    }
  } else {
    phRun(F, P, y1, yt, b.wall, tile, n, cell + 2); phLid(F, end ? P.slice(1) : P.slice(0, -1), end ? w - r : r, -r, yt, b.roof); const c = M(8) < 0.5;
    for (let f = 0; f <= n; f++) { const y = y1 + fh * f - (f === n && f ? 0.35 : 0); if (c) phBand(F, P, y - (f ? 0.3 : 0.14), y + 0.35, 0.14, band); else for (const v of f ? [-0.2, 0.12] : [-0.1, 0.18]) phFine(s, () => phBand(F, P, y + v, y + v + 0.14, 0.1, band)); }
    if (street) { const S = sbFace(b, s, R, end + 1), T = phSeg(S, r, 0, S.L, 0); T.c1 = false; phSkin(T, SB_G, y1, low, b.mat); phRow(K, T, 0.5, T.L - 0.5, 3, SB_G + 1.15, 2, 1.4, SB_FOUR, { sill: false }); if (n) phRun(T, [[0, 0], [T.L, 0]], y1, yt, b.wall, tile, n, cell + 5); for (let f = 0; f <= n; f++) { const y = y1 + fh * f - (f === n && f ? 0.35 : 0); if (c) phBar(T, 0.02, T.L, y - (f ? 0.3 : 0.14), y + 0.35, 0.14, band); else for (const v of f ? [-0.2, 0.12] : [-0.1, 0.18]) phBar(T, 0.02, T.L, y + v, y + v + 0.14, 0.1, band); } }
    const inner: PhPath = order([[0.1, -0.15], [w - r, -0.15], ...phArc(w - r, -r, r - 0.15, r - 0.15, Math.PI / 2, Math.PI, 4).slice(1)]); phRail(F, inner, yt, 0xdfe3e2);
    if (form === 3) {   // the bridge: a glazed storey back from the edge, rounded at the same end
      const o = -1.7, r2 = Math.min(r, w * 0.3), q = 0.35, B: PhPath = order([[0.02, o], [w - q - r2, o], ...phArc(w - q - r2, o - r2, r2, r2, Math.PI / 2, Math.PI, 3).slice(1), [w - q, -b.d + 0.4]]); phRun(F, B, yt, top, b.wall, tile, 1, cell + 9); phBand(F, B, top - 0.12, top + 0.22, 0.4, band, true, 0.02);
      const A: SbRect = end ? { a0: R.a0 + 0.02, a1: R.a1 - q - r2, n0: R.n0 - o, n1: R.n1 - 0.4 } : { a0: R.a0 + q + r2, a1: R.a1 - 0.02, n0: R.n0 - o, n1: R.n1 - 0.4 }; sbBody(b, s, A, yt, top, b.wall, [0], 0.06, FACADE.PUNCHED); phLid(F, B, x(0.02), -b.d + 0.4, top + 0.213, b.roof);
      phFine(s, () => { const z = -b.d + 0.4; sbWall(F, x(w - q - r2), z, x(w - q), z, 0, -1, yt, top, b.wall); sbWall(F, x(0.02), z, x(w - q), z, 0, -1, top, top + 0.213, b.wall); sbWall(F, x(0.02), z, x(0.02), o, end ? -1 : 1, 0, top, top + 0.213, b.wall); });
      phBar(F, x(w * 0.25) - 0.3, x(w * 0.25) + 0.3, yt, top + 1.5, o - 0.6, b.wall, o - 1.6, "fetb");
    }
  }
  for (const q of fr) if (q && !(street && q === end + 1 && form !== 1 && form !== 2)) { const S = sbFace(b, s, R, q), t0 = form === 1 && q === end + 1 ? back : 0, T = phSeg(S, t0, 0, S.L, 0); T.c0 = t0 === 0; phSkin(T, SB_G, y1, low, b.mat); phRow(K, T, 0.5, T.L - 0.5, 3, SB_G + 1.15, 2, 1.4, SB_FOUR, { sill: false }); if (n) phRun(T, [[0, 0], [T.L, 0]], y1, yt, b.wall, tile, n, cell + 5); phBar(T, 0, T.L, yt - 0.14, yt + 0.14, 0.12, band); }
  if (form !== 2 && form !== 1) { sbFlat(F, end ? 0 : r, end ? w - r : w, -r, 0, yt - 0.004, b.roof); }
  if (form === 3) sbFlat(F, 0, w, -b.d, -r, yt - 0.004, b.roof); else { phRoof(K, deck, yt, form === 2 ? 0.35 : 0, b.wall, true); sbRoofTop(b, s, deck, yt, rnd, { units: 1 }); }
};

// Openings through a flat wall at o = 0: y1 is the crown, `rise` how much of its height is an arch. The glass lies `deep` behind.
interface PhHole { t0: number; t1: number; y0: number; y1: number; rise: number; crop: SbCrop; nx: number; ny: number }
function phHoles(K: PhKit, F: SbFace, y0: number, y1: number, l: PhHole[], c: number, mat: Material, deep: number) {
  let at = 0; const rv = shade(c, 0.7);
  for (const h of l) {
    const ys = h.y1 - h.rise, w = (h.t1 - h.t0) / h.nx, v = (h.y1 - h.y0) / h.ny; for (let i = 0; i < h.nx; i++) for (let j = 0; j < h.ny; j++) sbPic(F, h.t0 + w * i, h.t0 + w * (i + 1), -deep, h.y0 + v * j, h.y0 + v * (j + 1), h.crop, 0xffffff, K.cell);
    K.cell++;
    phFine(F.s, () => { phSkin(F, y0, y1, c, mat, 0, at, h.t0); phSkin(F, y0, h.y0, c, mat, 0, h.t0, h.t1); phSkin(F, h.y1, y1, c, mat, 0, h.t0, h.t1); if (h.rise) sbArch(F, h.t0, h.t1, ys, h.rise, h.y1, 0, c, 6); else sbFlat(F, h.t0, h.t1, -deep, 0, h.y1, shade(rv, 0.8), -1); sbWall(F, h.t0, -deep, h.t0, 0, 1, 0, h.y0, ys, rv); sbWall(F, h.t1, -deep, h.t1, 0, -1, 0, h.y0, ys, rv); sbFlat(F, h.t0, h.t1, -deep, 0, h.y0, shade(c, 1.1)); });
    at = h.t1;
  }
  phFine(F.s, () => { phSkin(F, y0, y1, c, mat, 0, at, F.L); if (!F.c0) sbWall(F, 0.004, -deep - 0.07, 0.004, 0, -1, 0, y0, y1, rv); if (!F.c1) sbWall(F, F.L - 0.004, -deep - 0.07, F.L - 0.004, 0, 1, 0, y0, y1, rv); });
}
// An artists' house: a double-height studio over a low ground floor. Its model picks the studio's window, which is a square grid, a great arch, a
// skylight that leans back into the roof, a glazed bay or tall slots between piers.
const phStudio: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd), { M, Mi, F, w, R, fr } = K, y1 = phY1(K, 2.9), form = Mi(1, 5), attic = b.floors > 3 ? 1 : 0, sh = 5.5 + M(2) * 0.5, ys = y1 + sh, top = ys + attic * 2.9 + 0.35, deep = 0.32, two = w > 8.8, stone = M(3) < 0.5 ? b.trim : shade(b.wall, 0.75), low = M(4) < 0.4 ? shade(b.wall, 0.78) : b.wall;
  phGround(K, { y1, c: low, mat: b.mat, crop: [SB_CASE, PH_STEEL][Mi(5, 2)], ww: 1.5, wh: 1.45, sill: 0.8, q: { sill: false }, stone, head: Mi(6, 2) as 0 | 1, hood: true });
  const lean = form === 2, yb = lean ? y1 + 2.6 : top; sbBody(b, s, R, y1, yb, b.wall, fr, deep + 0.06, FACADE.BRICK, lean ? 1 : 2); phBar(F, 0, w, y1 - 0.12, y1 + 0.13, 0.1, stone, 0, "ftu");
  for (const q of fr) if (q) { const G = sbFace(b, s, R, q); phSkin(G, y1, yb, b.wall, b.mat); phCols(K, G, 0.6, G.L - 0.6, 3, y1, (yb - y1) / (lean ? 1 : 2 + attic), lean ? 1 : 2 + attic, PH_FLAT[0], b.wall); }
  const small = (y: number, h: number) => { const n = sbRound(w / 2.6, 2, 4); for (let i = 0; i < n; i++) { const t = w * (i + 0.5) / n; phPane(K, F, t, y, 1.3, h, SB_CASE, { hc: stone, head: 0 }); } };
  if (form === 0 || form === 1) {
    const arch = form === 1, side = !two && w > 7 && !arch, l: PhHole[] = [], y0 = y1 + 0.75, yt = y1 + sh - 0.35, cols = two ? 2 : 1, mw = side ? w * 0.56 : (w - 1.5 - (cols - 1) * 0.9) / cols, sx = M(7) < 0.5;
    for (let i = 0; i < cols; i++) { const a = side ? (sx ? w - 0.75 - mw : 0.75) : 0.75 + i * (mw + 0.9), r = arch ? Math.min(mw / 2, sh * 0.42) : 0; l.push({ t0: a, t1: a + mw, y0, y1: yt, rise: r, crop: PH_STEEL, nx: mw > 3.6 ? 2 : 1, ny: 2 }); }
    if (side) { const a = sx ? 0.6 : w - 0.6 - 1.1; l.push({ t0: a, t1: a + 1.1, y0: y0 + 0.2, y1: yt, rise: 0, crop: PH_STEEL, nx: 1, ny: 3 }); l.sort((p, q) => p.t0 - q.t0); }
    phHoles(K, F, y1, top, l, b.wall, b.mat, deep);
    for (const h of l) phBar(F, h.t0 - 0.15, h.t1 + 0.15, h.y0 - 0.24, h.y0, 0.16, stone); if (attic) small(ys + 0.65, 1.35); else if (arch) phFine(s, () => { for (const h of l) sbQ(F, (h.t0 + h.t1) / 2 - 0.2, (h.t0 + h.t1) / 2 + 0.2, 0.03, h.y1 - 0.1, h.y1 + 0.55, b.accent); });
    if (arch) { phBar(F, 0, w, top - 0.1, top + 0.25, 0.3, stone); phCrest(F, phShape(M(8) < 0.5 ? "raised" : "low", 0.015, w - 0.015, top + 0.25, 1.1), top, b.wall, stone); }
    else if (side) { const a = sx ? w - 0.015 - w * 0.62 : 0.015 + w * 0.62, hi = top + 1.5, lo = top + 0.5; phCrest(F, sx ? [[0.015, lo], [a, lo], [a, hi], [w - 0.015, hi]] : [[0.015, hi], [a, hi], [a, lo], [w - 0.015, lo]], top, b.wall, stone); const m = sx ? w - 0.8 : 0.8; phBar(F, m - 0.35, m + 0.35, top - 0.6, top + 1.9, 0.12, b.accent, 0, "fet"); phFine(s, () => sbWall(F, m - 0.35, 0, m + 0.35, 0, 0, -1, top + 0.5, top + 1.9, shade(b.accent, 0.85))); }
    else phHead(K, F, M(8) < 0.5 ? "steps" : "chevrons", 0.015, w - 0.015, top, 1.3, b.wall, b.accent);
    phRoof(K, R, top, 0.4, b.wall); sbRoofTop(b, s, R, top, rnd, { units: 1 });
  } else if (lean) {
    // Glass that stands up from the first floor and then leans back to the ridge, between stepped side walls.
    const h1 = 2.6, run = 3.2, yr = top + 0.6, e = 0.35, n = two ? 4 : 3, W: SbRect = { ...R, n0: R.n0 + run }; phSkin(F, y1, y1 + 0.6, b.wall, b.mat); for (const t of [0, w - e]) phSkin(F, y1 + 0.6, yb, b.wall, b.mat, 0, t, t + e);
    for (let i = 0; i < n; i++) sbPic(F, e + (w - 2 * e) * i / n, e + (w - 2 * e) * (i + 1) / n, -deep, y1 + 0.6, y1 + h1, PH_STEEL, 0xffffff, K.cell + i); phFine(s, () => { sbFlat(F, e, w - e, -deep, 0, y1 + 0.6, shade(b.wall, 1.1)); for (const [t, d] of [[e, 1], [w - e, -1]] as const) sbWall(F, t, -deep, t, 0, d, 0, y1 + 0.6, yb, shade(b.wall, 0.7)); });
    const pt = (t: number, o: number, y: number) => { const [x, z] = sbPt(F, t, o); return [x, y, z]; }, A = pt(e, -deep, yb), B = pt(w - e, -deep, yb), C = pt(w - e, -run, yr), Z = pt(e, -run, yr), nz = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); if (nz < 0) s.quad(A, B, C, Z, 0xffffff, sbVar(FACADE.CURTAIN, 1), n, 2); else s.quad(B, A, Z, C, 0xffffff, sbVar(FACADE.CURTAIN, 1), n, 2);
    sbBody(b, s, W, yb, yr, b.wall, [], 0.06, FACADE.BRICK, 1 + attic);
    for (const [t0, t1, d] of [[0.012, e, 1], [w - e, w - 0.012, -1]] as const) {   // (the side walls step back with the glass)
      const m = 3; for (let i = 0; i < m; i++) { const o0 = -run * i / m, o1 = i === m - 1 ? -run - 0.01 : -run * (i + 1) / m, y = yb + (yr - yb) * (i + 1) / m + 0.35; sbQ(F, t0, t1, i ? o0 : 0, i ? yb + (yr - yb) * i / m + 0.35 : yb, y, b.wall); phFine(s, () => sbFlat(F, t0, t1, o1, i ? o0 : 0, y, stone)); for (const [t, k] of [[t0, -1], [t1, 1]] as const) { const q = () => sbWall(F, t, o0, t, o1, k, 0, yb, y, shade(b.wall, 0.86)); if (k === -d) q(); else phFine(s, q); } }
      if (!(d > 0 ? F.c0 : F.c1)) { const t = d > 0 ? t0 : t1; sbWall(F, t, -deep - 0.06, t, 0, -d, 0, y1, yb, shade(b.wall, 0.86)); }
      sbWall(F, t0, -run - 0.01, t1, -run - 0.01, 0, -1, yr, yr + 0.35, shade(b.wall, 0.8));
    }
    phRoof(K, W, yr, 0, b.wall); phFine(s, () => sbBar(sbFace(b, s, W, 0), 0.4, w - 0.4, yr - 0.1, yr + 0.3, 0.14, stone, -0.2, "fetub")); sbRoofTop(b, s, W, yr, rnd, { units: 1 });
  } else {
    const hi = form === 3, m = hi ? (two ? 2 : 1) : 0;
    if (hi) {   // glazed bays two storeys tall
      phHoles(K, F, y1, top, [], b.wall, b.mat, deep); const cant = M(7) < 0.5;
      for (let i = 0; i < m; i++) {
        const bw = Math.min(3.8, w / m - 1), t = w * (i + 0.5) / m, k = cant ? 0.75 : 0.02, o = Math.min(0.78, F.high - 0.05), P: PhPath = [[t - bw / 2, 0], [t - bw / 2 + k, o], [t + bw / 2 - k, o], [t + bw / 2, 0]], ya = Math.max(y1 + 0.25, SB_LOW + 0.02), ye = ys - 0.1, sp = lerpColor(b.accent, b.wall, 0.2);
        for (let j = 0; j < 3; j++) { const G = phSeg(F, ...P[j], ...P[j + 1]); sbQ(G, 0, G.L, 0, ya, ye, sp); const u = Math.min(0.1, G.L * 0.12); if (j === 1 || G.L > 0.75) for (const f of [0, 1]) sbPic(G, u, G.L - u, 0.02, ya + 0.65 + f * (ye - ya - 0.8) / 2, ya + 0.6 + (f + 1) * (ye - ya - 0.8) / 2, PH_STEEL, 0xffffff, K.cell + j); }
        phBand(F, P, ye, ye + 0.3, 0.06, stone, true); phLid(F, P, t, 0, ye + 0.3, b.roof); phFine(s, () => phLid(F, P, t, 0, ya, shade(sp, 0.55), -1));
      }
      if (attic) small(ys + 0.7, 1.3); phCrest(F, phShape(M(8) < 0.5 ? "low" : "steps", 0.015, w - 0.015, top, 1.5), top, b.wall, stone); if (M(8) >= 0.5) sbQ(F, w * 0.36, w * 0.64, 0.026, top + 0.3, top + 1.1, b.accent);
    } else {    // slots of glass between piers that rise past the roof
      const n = two ? 4 : 3, e = phEven(0, w, n); phBays(K, F, { y0: y1, fh: (top - 0.5 - y1) / (attic ? 3 : 2), n: attic ? 3 : 2, e, pw: 0.55, end: 0.6, rec: deep, win: [FACADE.CURTAIN, 0, 64, 3], pc: K.pier, sp: 0xffffff, hd: 0.5, po: 0.16, pt: (i) => (i % 2 ? 1.5 : 0.9) }); const yb2 = Math.max(y1 + 0.55, SB_LOW + 0.02); phBar(F, 0.6, w - 0.6, yb2, yb2 + 0.75, 0.6, b.accent, -0.02);
      phRail(F, [[0.63, 0.57], [w - 0.63, 0.57]], yb2 + 0.4, SB_IRON);
    }
    phRoof(K, R, top, 0.4, b.wall); sbRoofTop(b, s, R, top, rnd, { units: 1 });
  }
  if (!lean) for (const q of fr) if (q) { const G = sbFace(b, s, R, q); phCrest(G, [[0.02, top + 0.45], [G.L - 0.02, top + 0.45]], top, b.wall, stone, 0.3); }
  phGarden(K, low);
};

// Flats for the sun. The model picks a tall stair window between half-round balconies, a court cut in the front, corner windows with a stepped
// middle, balconies that climb across the front, or two round bows.
const phSunFlats: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd), { M, Mi, w, D, R, fr } = K, shop = b.shop > 0, y1 = phY1(K, shop ? 4.2 : 3.75), fh = 2.95 + M(1) * 0.15, up = b.floors - 1, top = y1 + up * fh + 0.25, form = Mi(2, 5) === 1 && w < 14 ? 4 : Mi(2, 5), F = K.F, band = Math.abs(phLum(b.trim) - phLum(b.wall)) > 40 ? b.trim : b.accent;
  const win = PH_FLAT[Mi(3, 4)], low = M(4) < 0.5 ? shade(b.wall, 0.74) : b.wall, ribbon = sbVar(FACADE.RIBBON, Mi(5, 4)), balc = M(6) < 0.4 ? band : M(6) < 0.7 ? shade(b.wall, 1.06) : lerpColor(b.accent, b.wall, 0.2), cell = K.cell, columns = (G: SbFace, t0: number, t1: number) => { if (t1 - t0 > 1.3) phCols(K, G, t0, t1, sbRound((t1 - t0) / Math.max(2.7, win[3] + 0.7), 1), y1, fh, up, win, b.wall); };
  phShops(K, y1, low, 0.26, "deco", "window", 3.2);
  const court = form === 1, cw = court ? Math.max(4, w * 0.3) : 0, cd = 4 + M(7) * 1.5, c0 = court ? (M(8) < 0.6 || w < 17 ? (w - cw) / 2 : w * 0.22) : 0;
  if (court) {
    const P = [{ ...R, a1: R.a0 + c0, n1: R.n0 + cd }, { ...R, a0: R.a0 + c0 + cw, n1: R.n0 + cd }], B = { ...R, n0: R.n0 + cd }; sbBody(b, s, B, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up); sbFlat(F, c0, c0 + cw, -cd, 0, y1 - 0.004, b.roof);
    const G = sbFace(b, s, B, 0); sbQ(G, c0, c0 + cw, 0, y1, top, shade(b.wall, 0.9)); phCols(K, G, c0 + 0.3, c0 + cw - 0.3, sbRound(cw / 2.6, 1), y1, fh, up, win, shade(b.wall, 0.9)); const kinds: PhHead[] = M(9) < 0.5 ? ["steps", "steps"] : ["stair", "stair"];
    P.forEach((q, i) => {
      sbBody(b, s, q, y1, top, b.wall, [0, ...(fr.includes(i + 1) ? [i + 1] : [])]); const I = sbFace(b, s, q, 2 - i); phCols(K, { ...I, which: 3 }, 0.2, I.L - 0.2, 1, y1, fh, up, PH_FLAT[0], b.wall, 0.02);
      const W = sbFace(b, s, q, 0); W.c0 = i === 0 && F.c0; W.c1 = i === 1 && F.c1; phSkin(W, y1, top, b.wall, b.mat); columns(W, 0.4, W.L - 0.4); phHead(K, W, kinds[i], 0.015, W.L - 0.015, top, 1.6, b.wall, b.accent); phRoof(K, q, top, 0.45, b.wall);
      for (let f = 0; f < up; f++) if (W.L > 3) phBalcony(W, i ? 1.15 : W.L - 1.15, 1.05, 0.8, y1 + fh * f - 0.05, balc, M(10) < 0.6);
    });
    phBar(F, c0, c0 + cw, y1 - 0.1, y1 + 0.75, 0.04, band, -0.25, "fetub"); phRoof(K, B, top, 0.4, b.wall);
  } else {
    sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up);
    phSkin(F, y1, top, b.wall, b.mat);
    if (form === 0) {   // the stair climbs over the door
      const sw = 2.7, t = Math.max(sw / 2 + 0.6, Math.min(w - sw / 2 - 0.6, D)), a = t - sw / 2, e = t + sw / 2, tc = M(9) < 0.5 ? band : lerpColor(b.accent, b.wall, 0.15), hi = top + 1.7; phBar(F, a, e, y1 + 0.1, hi, 0.3, tc, -0.6, "fet"); phFine(s, () => sbWall(F, a, -0.6, e, -0.6, 0, -1, top, hi, shade(tc, 0.8)));
      for (let f = 0; f < up; f++) sbPic(F, t - 0.8, t + 0.8, 0.32, y1 + 0.5 + fh * f, y1 + 0.5 + fh * (f + 1) + (f < up - 1 ? 0 : -0.45), PH_STEEL, 0xffffff, cell + f, f); phFine(s, () => { for (const k of [0.35, 0.65]) phBar(F, a - 0.02, e + 0.02, top + 1.7 * k, top + 1.7 * k + 0.12, 0.36, b.trim); });
      for (const [p, q, k] of [[0.3, a - 0.2, 1], [e + 0.2, w - 0.3, 0]] as const) { const L = q - p; if (L < 1.6) continue; const bay = Math.min(3.2, L), t0 = k ? p : q - bay; sbTiled(F, t0 + 0.1, t0 + bay - 0.1, 0.02, y1, fh, up, sbVar(FACADE.OFFICE, Mi(5, 4)), b.wall, 1, cell); if (L > 4.4) columns(F, k ? p + bay : p, k ? q : q - bay); for (let f = 0; f < up; f++) phBalcony(F, t0 + bay / 2, bay / 2 - 0.1, 0.8, y1 + fh * f - 0.05, balc, M(10) < 0.65); }
      for (const [p, q] of [[0, a], [e, w]]) if (q - p > 0.6) phBar(F, p, q, top, top + 0.55, 0.12, b.trim, -0.47, "fetub");
    } else if (form === 2) {   // glass at the corners, and a stepped middle
      const e = Math.min(3.4, w * 0.27); for (const [p, q] of [[0.02, e], [w - e, w - 0.02]]) phRun(F, [[p, 0.02], [q, 0.02]], y1, y1 + up * fh, b.wall, ribbon, up, cell); for (let f = 0; f <= up; f++) for (const [p, q] of [[0, e], [w - e, w]]) phBar(F, p, q, y1 + fh * f - 0.17, y1 + fh * f + 0.2, 0.2, band);
      const m0 = e + 0.25, m1 = w - e - 0.25, n = sbRound((m1 - m0) / 2.4, 2); phCols(K, F, m0, m1, n, y1, fh, up, PH_WINS[Mi(9, 2)], shade(b.wall, 0.86)); for (let i = 0; i <= n; i++) { const t = m0 + (m1 - m0) * i / n; phFine(s, () => sbBar(F, t - 0.16, t + 0.16, y1 + 0.1, top, 0.2, K.pier, 0, "fe")); }
      phHead(K, F, M(10) < 0.5 ? "steps" : "fins", m0, m1, top, 1.8, b.wall, b.accent); for (const [p, q] of [[0, m0], [m1, w]]) phBar(F, p, q, top, top + 0.45, 0.1, b.wall, -0.47, "fetub");
    } else if (form === 3) {   // long balconies that step across the front floor by floor
      const n = sbRound(w / 3, 3), p = w / n, len = Math.max(1, Math.floor(n / 2)), flip = M(9) < 0.5, zig = M(10) < 0.5; phCols(K, F, 0, w, n, y1, fh, up, PH_FLAT[1], b.wall);
      for (let f = 0; f < up; f++) { const k = zig ? (f % 2 ? n - len : 0) : Math.round((n - len) * f / Math.max(1, up - 1)), i = flip ? n - len - k : k, y = y1 + fh * f - 0.05; phBalcony(F, p * (i + len / 2), p * len / 2 - 0.12, 0.82, y, f % 2 && M(11) < 0.4 ? band : balc, false); }
      const x = p * Math.round(n * (flip ? 0.36 : 0.64));   // (the pylon stands between two columns of windows)
      phCrest(F, flip ? [[0.015, top + 1.7], [x, top + 1.7], [x, top + 0.6], [w - 0.015, top + 0.6]] : [[0.015, top + 0.6], [x, top + 0.6], [x, top + 1.7], [w - 0.015, top + 1.7]], top, b.wall, band); phBar(F, x - 0.22, x + 0.22, y1 + 0.1, top + 2.6, 0.45, band, -0.45, "fet"); phFine(s, () => sbWall(F, x - 0.22, -0.45, x + 0.22, -0.45, 0, -1, top, top + 2.6, shade(band, 0.8)));
    } else {   // round bows that end in drums over the roof
      const m = w > 17 ? 3 : w > 12.5 ? 2 : 1, bw = Math.min(4.2, w / m - 2), o = Math.min(0.82, F.high - 0.15), drum = 0.9 + M(9) * 0.8;
      for (let i = 0; i < m; i++) { const t = w * (i + 0.5) / m, P = phArc(t, 0, bw / 2, o, 0, Math.PI, 5), ye = top + drum, B = phArc(t, 0, bw / 2, 1.4, 0, Math.PI, 4).map(([x, y]) => [x, -y] as const); phRun(F, P, y1 + 0.02, y1 + up * fh, b.wall, ribbon, up, cell + i * 3); phRun(F, P, y1 + up * fh, ye, b.wall); for (let f = 0; f <= up; f++) phFine(s, () => phBand(F, P, y1 + fh * f - (f ? 0.1 : -0.02), y1 + fh * f + 0.18, 0.06, band, false)); phFine(s, () => phLid(F, P, t, 0, y1 + 0.02, shade(b.wall, 0.55), -1)); phLid(F, [...P, ...B.slice().reverse().slice(1)], t, 0, ye, band); phFine(s, () => { for (let j = 0; j + 1 < B.length; j++) sbWall(F, ...B[j], ...B[j + 1], (B[j][0] + B[j + 1][0]) / 2 - t, -1, top, ye, shade(b.wall, 0.8)); }); }
      const g = w / m - bw; for (let i = 0; i <= m; i++) { const p = i ? w * i / m - g / 2 : 0.1, q = i < m ? w * i / m + g / 2 : w - 0.1; if (q - p > 1.3) phCols(K, F, p, q, i && i < m && q - p > 3.6 ? 2 : 1, y1, fh, up, PH_FLAT[3], b.wall); } for (let i = 0; i <= m; i++) { const p = i ? w * i / m - g / 2 + 0.02 : 0, q = i < m ? w * i / m + g / 2 - 0.02 : w; phBar(F, p, q, top, top + 0.5, 0.08, b.wall, -0.47, "fetub"); }
    }
    phRoof(K, R, top, 0.4, b.wall);
  }
  for (const q of fr) if (q) { const G = sbFace(b, s, R, q); phSkin(G, y1, top, b.wall, b.mat); phRun(G, [[0.02, 0.02], [3, 0.02]], y1, y1 + up * fh, b.wall, ribbon, up, cell); columns(G, 3.4, G.L - 0.4); for (let f = 1; f < up; f += 2) phBalcony(G, G.L * 0.62, 1.3, 0.8, y1 + fh * f - 0.05, balc, true); phCrest(G, [[0.47, top + 0.55], [G.L - 0.02, top + 0.55]], top, b.wall, b.trim, 0.3); }
  phBar(F, 0, w, y1 - 0.3, y1 - 0.06, 0.1, band, 0, "ftu"); sbRoofTop(b, s, court ? { ...R, n0: R.n0 + cd } : R, top, rnd, { house: true, units: 1 });
};

// ---- the big apartment houses ------------------------------------------------------------------------------
// One block of a stepped apartment house, `n` storeys from y0. `style`: ribs over the whole front (0), ribs in the middle between plain ends (1), piers
// two bays apart (2), or a flat wall with banded corner windows (3).
function phTier(K: PhKit, P: SbRect, y0: number, n: number, fh: number, style: number, win: SbWin): number {
  const { b, s, R } = K, hd = 0.5, top = y0 + n * fh + hd, rec = 0.28, open = [0, ...([1, 2] as const).filter((q) => b.flank[q - 1] === "street" || (q === 1 ? P.a0 - R.a0 : R.a1 - P.a1) > 0.9)];
  sbBody(b, s, P, y0, top, b.wall, open, rec + 0.06, FACADE.PUNCHED, n);
  for (const q of open) {
    const F = sbFace(b, s, P, q), L = F.L; F.c0 = q ? true : open.includes(1); F.c1 = !q && open.includes(2);
    if (q && b.flank[q - 1] !== "street") { sbTiled(F, 0.02, L, 0, y0, fh, n, FACADE.PUNCHED, shade(b.wall, 0.94), sbRound(L / 3.2, 1), K.cell); sbQ(F, 0.02, L, 0, y0 + n * fh, top, shade(b.wall, 0.94)); continue; }
    if (q && y0 > SB_G + 9) { sbTiled(F, 0.02, L, 0, y0, fh, n, sbVar(FACADE.DECO, win === PH_WINS[1] ? 2 : 0), K.dark, sbRound(L / 3, 1), K.cell); for (const t of [0.02, L - 0.9]) phBar(F, t, t + 0.88, y0, top, 0.1, K.pier, 0, "fe"); sbQ(F, 0.02, L, 0.012, y0 + n * fh, top, b.wall); continue; }   // (a street's side, over its lowest storeys)
    const st = L < 5 ? 0 : style, pw = 0.42;
    if (st === 0 || st === 2) { const k = sbRound(L / (st ? 5.2 : win[3] + 0.6), st || q ? 2 : 3, q ? 4 : st ? 7 : 8); phBays(K, F, { y0, fh, n, e: phEven(0, L, k), pw: st ? 0.7 : pw, end: st ? 0.9 : 0.65, rec, win, pc: K.pier, sp: K.dark, hd, hc: b.wall, po: st ? 0.12 : 0 }); }
    else if (st === 1) { const e = L * 0.24, k = sbRound((L - 2 * e) / (win[3] + 0.6), 2, 6), I = phSeg(F, e, 0, L - e, 0); for (const [p, r] of [[0, e], [L - e, L]]) { phSkin(F, y0, top, b.wall, b.mat, 0, p, r); phCols(K, F, p + 0.3, r - 0.3, sbRound(e / 3, 1, 2), y0, fh, n, PH_FLAT[0], b.wall); phFine(s, () => { const t = p ? L - 0.016 : 0.016; if (p ? !F.c1 : !F.c0) sbWall(F, t, -rec - 0.08, t, 0, p ? 1 : -1, 0, y0, top, b.wall); }); } phBays(K, I, { y0, fh, n, e: phEven(0, I.L, k), pw, end: 0.4, rec, win, pc: K.pier, sp: K.dark, hd, po: 0.1 }); }
    else { const e = Math.min(3.4, L * 0.22), k = sbRound((L - 2 * e) / 3.4, 1, 8); phSkin(F, y0, top, b.wall, b.mat); for (const [p, r] of [[0.02, e], [L - e, L - 0.02]]) phRun(F, [[p, 0.02], [r, 0.02]], y0, y0 + n * fh, b.wall, sbVar(FACADE.RIBBON, K.Mi(41, 4)), n, K.cell); phCols(K, F, e + 0.2, L - e - 0.2, k, y0, fh, n, PH_FLAT[1], b.wall); for (const t of [e + 0.02, L - e - 0.52]) phBar(F, t, t + 0.5, y0, top, 0.14, K.pier, 0, "fe"); phFine(s, () => { for (const [t, d, on] of [[0.004, -1, F.c0], [L - 0.004, 1, F.c1]] as const) if (!on) sbWall(F, t, -rec - 0.08, t, 0, d, 0, y0, top, b.wall); }); }
  }
  phRoof(K, P, top, 0.5, b.wall, true); return top;
}
// A big apartment house under the Sky Law: its top storeys step back in terraces. Its model picks one shoulder, two shoulders, a tower in the
// middle, a pair of towers, or a front that steps back whole.
const phTerraces: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd, true), { M, Mi, w, R } = K, shop = b.shop > 0, y1 = phY1(K, shop ? 4.6 : 4.3), up = b.floors - 1, fh = Math.min(3, 44 / up), pick = Mi(1, 5), form = w < 17 && (pick === 1 || pick === 3) ? (pick === 1 ? 0 : 4) : pick, style = Mi(2, 4), win = PH_WINS[[0, 1, 1, 0][Mi(3, 4)]], ac = b.accent, hh = 2.2 + M(4) * 1.2;
  const lot = R.n1 - R.n0, back = (k: number, a0 = 0, a1 = w, n1 = 0): SbRect => ({ a0: R.a0 + a0, a1: R.a0 + a1, n0: R.n0 + k, n1: R.n1 - n1 }), heads: PhHead[] = [["steps", "fins", "chevrons"], ["steps", "stair", "arch"], ["fan", "fins", "steps"], ["steps", "panel", "fins"], ["chevrons", "arch", "steps"]][form] as PhHead[], head = heads[Mi(5, 3)], hc = M(6) < 0.5 ? K.pier : b.wall;
  phShops(K, y1, M(7) < 0.5 ? K.pier : shade(b.wall, 0.72), 0.3, "deco", M(8) < 0.5 ? "tall" : "window", 4.2); for (const q of K.fr) phBar(sbFace(b, s, R, q), 0, q ? lot : w, y1 - 0.16, y1 + 0.16, 0.17, b.trim, 0, "ftu");
  const crown = (P: SbRect, y: number, kind: PhHead, h: number, part = 1) => { const G = sbFace(b, s, P, 0), L = Math.min(G.L * part, kind === "steps" ? 18 : 13); G.c0 = G.c1 = false; phHead(K, G, kind, (G.L - L) / 2 + 0.015, (G.L + L) / 2 - 0.015, y + 0.02, h, hc, ac); }, lawn = (P: SbRect, y: number, n1: number) => { if (P.a1 - P.a0 > 3) phFine(s, () => { const l = (P.a1 - P.a0) * 0.32; for (const a of [P.a0 + 0.6, P.a1 - 0.6 - l]) sbBlock(b, s, a, a + l, P.n0 + 0.45, Math.min(n1 - 0.2, P.n0 + 1.1), y, y + 1.05, 0x4d7a40); }); };
  let T: SbRect, y: number;
  if (form === 0) {   // one shoulder
    const k = M(9) < 0.5, c = w * (0.36 + M(10) * 0.12), f = Math.max(2, Math.round(up * (0.5 + M(11) * 0.15))), S = k ? back(0, 0, c) : back(0, w - c), H = k ? back(0, c) : back(0, 0, w - c); const g = Math.max(1, Math.round(up * 0.18)); let ya = phTier(K, S, y1, f, fh, 3, win); crown(S, ya, M(12) < 0.5 ? "stair" : "panel", 1.5); if (up - f > 3) { const S2 = { ...S, n0: S.n0 + 2.6 }; lawn(S, ya, S2.n0); ya = phTier(K, S2, ya, 1, fh, 0, win); }
    y = phTier(K, H, y1, up - g, fh, style, win); T = { ...H, n0: H.n0 + 2 }; lawn(H, y, T.n0); y = phTier(K, T, y, g, fh, 0, win); crown(T, y, head, hh);
  } else if (form === 1) {   // two shoulders either side of a taller middle
    const c = w * (0.24 + M(10) * 0.05), f = Math.max(2, Math.round(up * (0.55 + M(11) * 0.18))), g = up > 8 ? 2 : 1; for (const S of [back(0, 0, c), back(0, w - c)]) { const ya = phTier(K, S, y1, f, fh, 3, win); crown(S, ya, "steps", 1.3); }
    const H = back(M(12) < 0.5 ? 0 : 0.7, c, w - c); if (H.n0 > R.n0) phFine(s, () => sbFlat(K.F, c, w - c, -0.72, 0, y1 + 0.14, b.roof)); y = phTier(K, H, y1, up - g, fh, style === 3 ? 0 : style, win); T = { ...H, a0: H.a0 + 1.3, a1: H.a1 - 1.3, n0: H.n0 + 1.6 }; y = phTier(K, T, y, g, fh, 0, win); crown(T, y, head, hh, 0.8);
  } else if (form === 2) {   // a base, and a tower in the middle that steps in twice
    const f = Math.max(2, Math.round(up * 0.5)), g = Math.max(1, Math.round((up - f) * 0.4)), B = back(0); y = phTier(K, B, y1, f, fh, style, win); const i = w * (0.12 + M(10) * 0.06), A = back(1.8, i, w - i, 1.5); lawn(B, y, A.n0); y = phTier(K, A, y, up - f - g, fh, style === 3 ? 1 : 0, win); const j = (A.a1 - A.a0) * 0.17; T = { a0: A.a0 + j, a1: A.a1 - j, n0: A.n0 + 1.4, n1: A.n1 - 1.4 }; y = phTier(K, T, y, g, fh, 0, win); crown(T, y, head, hh + 0.6);
  } else if (form === 3) {   // two towers over a lower middle
    const f = Math.max(2, Math.round(up * (0.5 + M(10) * 0.12))), c = w * (0.29 + M(11) * 0.05), B = back(0), l = phTier(K, B, y1, f, fh, style, win); lawn({ ...B, a0: R.a0 + c, a1: R.a1 - c }, l, R.n0 + 2); y = l; T = B;
    for (const S of [back(1.3, 0, c, 1), back(1.3, w - c, w, 1)]) { let q = phTier(K, S, l, up - f - (up > 8 ? 1 : 0), fh, 0, win), U = S; if (up > 8) { U = { a0: S.a0 + 1, a1: S.a1 - 1, n0: S.n0 + 1.2, n1: S.n1 - 1.2 }; q = phTier(K, U, q, 1, fh, 0, win); } crown(U, q, head, hh); y = q; T = U; }
    const G = sbFace(b, s, B, 0); G.c0 = G.c1 = false; phCrest(G, phShape("low", c + 0.1, w - c - 0.1, l, 1.4), l, hc, b.trim); if (w > 24) { const H = back(5, c, w - c, 3); phTier(K, H, l, Math.max(1, Math.floor((up - f) / 2)), fh, 0, win); }
  } else {   // the whole front steps back, two storeys at a time
    const m = up > 9 ? 3 : 2, f = Math.max(2, up - m * (up > 11 ? 2 : 1) - (up > 7 ? 1 : 0)); let P = back(0), left = up - f; y = phTier(K, P, y1, f, fh, style, win); if (M(12) < 0.6) crown(P, y, "panel", 1.2, 0.4);
    for (let i = 0; i < m && left > 0; i++) { const n = i === m - 1 ? left : Math.max(1, Math.round(left / (m - i))), e = K.b.flank.map((q) => (q === "street" ? 1.2 : i || w > 20 ? 1 : 0)), N: SbRect = { a0: P.a0 + e[0], a1: P.a1 - e[1], n0: P.n0 + 2.1, n1: P.n1 }; lawn(P, y, N.n0); P = N; y = phTier(K, P, y, n, fh, i % 2 ? 0 : 3, win); left -= n; } T = P; crown(P, y, head, hh, M(13) < 0.5 ? 0.6 : 1);
  }
  sbRoofTop(b, s, T, y, rnd, { house: true, units: 1 });
};

// ---- low flats round a garden --------------------------------------------------------------------------------
// Low flats of the years after the first war. The model picks a court open to the street, a gatehouse whose arch leads in to one, or a pair of gables,
// and with each the shape of what stands over the roof line.
const phMews: SbDraw = (b, g, s, rnd) => {
  const K = phStart(b, s, rnd), { M, Mi, F, w, D, R, fr } = K, y1 = phY1(K, 3.2), fh = 2.95, up = b.floors - 1, top = y1 + up * fh + 0.15, stone = Math.abs(phLum(b.trim) - phLum(b.wall)) > 45 ? b.trim : shade(b.wall, 0.7), crop = M(1) < 0.5 ? PH_LEAD[0] : SB_CASE, shut = M(2) < 0.35 ? b.accent : undefined, shape = (["steep", "broad", "bell", "arc", "steps", "raised"] as const)[Mi(3, 6)];
  const cd = Math.min(5.5, b.d - 8), side = D < w / 2 ? 1 : 0, clear = side ? w - K.keep[1] : K.keep[0], cw = Math.min(w * 0.42, clear - 3.4), pick = Mi(4, 5), open = pick < 2 && cw > 4, form = open ? 0 : pick === 2 || (pick < 2 && M(5) < 0.4) ? 1 : 2;
  const c0 = open ? (side ? Math.max(K.keep[1] + 0.7, w * 0.56 - cw / 2) : Math.min(K.keep[0] - 0.7, w * 0.44 + cw / 2) - cw) : 0, c1 = c0 + cw;
  const windows = (G: SbFace, t0: number, t1: number, ground: boolean, big = false) => { const n = sbRound((t1 - t0) / (big ? 3.4 : 2.9), 1); if (t1 - t0 < 1.2) return; for (let f = ground ? 0 : 1; f <= up; f++) phRow(K, G, t0, t1, n, f ? y1 + fh * (f - 1) + 0.75 : K.floor + 0.8, big ? 2 : 1.25, f ? 1.6 : 1.7, big ? PH_STEEL : crop, { hc: stone, head: 1, shut: shut !== undefined && (t1 - t0) / n > 2.6 && !big ? shut : undefined }); };
  const gable = (G: SbFace, t0: number, t1: number, deep: number, h: number, k: PhShape) => {   // a shaped gable and the pitched roof behind it
    phCrest(G, phShape(k, t0 + 0.015, t1 - 0.015, top, h), top, b.wall, stone); const m = (t0 + t1) / 2, hr = h * ({ steep: 0.82, broad: 0.86, bell: 0.82, arc: 0.95, steps: 0.8, raised: 0.7, cut: 0.9, neck: 0.36, low: 0.6 } as const)[k];
    for (const d of [0, 1]) { const x = d ? t1 : t0; sbSlope(G, [x, -0.38, top], [x, -deep, top], [m, -deep, top + hr], [m, -0.38, top + hr], [d ? 1 : -1, 0, 1], b.roof); } sbTri(G, [t0, -deep, top], [t1, -deep, top], [m, -deep, top + hr + 0.03], [0, -1, 0], shade(b.wall, 0.85)); phPorthole(G, m, top + h * 0.42, 0.36, stone);
  };
  if (open) sbBody(b, s, { ...R, n0: R.n0 + cd }, SB_G, y1, b.wall, fr, 0.06, FACADE.PUNCHED); else sbGround(b, s, R, SB_G, y1, b.wall, fr, 0.06, FACADE.PUNCHED);
  if (open) {
    const B = { ...R, n0: R.n0 + cd }, G = sbFace(b, s, B, 0); sbBody(b, s, B, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up); phSkin(G, SB_G, top, b.wall, b.mat, 0, c0, c1); windows(G, c0 + 0.2, c1 - 0.2, true); phBar(G, c0, c1, top - 0.1, top + 0.5, 0.2, stone, -0.2, "fetub"); phRoof(K, B, top, 0.4, b.wall);
    for (const [i, a, e] of [[0, 0, c0], [1, c1, w]] as const) { if (e - a < 0.5) continue; const P: SbRect = { ...R, a0: R.a0 + a, a1: R.a0 + e, n1: R.n0 + cd }, W = sbFace(b, s, P, 0), I = sbFace(b, s, P, 2 - i), sk = [0, 2 - i, ...(fr.includes(i + 1) ? [i + 1] : [])], own = D > a && D < e, m0 = own ? K.keep[0] - a : 0; W.c0 = i === 1 || F.c0; W.c1 = i === 0 || F.c1; if (own) sbGround(b, s, P, SB_G, y1, b.wall, sk, 0.06); else sbBody(b, s, P, SB_G, y1, b.wall, sk); sbBody(b, s, P, y1, top, b.wall, sk);
      phSkin(I, SB_G, top, shade(b.wall, 0.95), b.mat); phFine(s, () => windows({ ...I, which: 3 }, 0.4, I.L - 0.4, true)); phSkin(W, y1, top, b.wall, b.mat); if (own) { sbCutWall(b, W, 0, W.L, SB_G, y1, b.wall, b.mat); for (const [p, q] of [[0.3, m0 - 0.2], [K.keep[1] - a + 0.2, W.L - 0.3]]) if (q - p > 1.1) phRow(K, W, p, q, Math.max(1, Math.floor((q - p) / 2.4)), K.floor + 0.8, 1.25, 1.7, crop, { hc: stone, head: 1 }); } else phSkin(W, SB_G, y1, b.wall, b.mat); windows(W, 0.4, W.L - 0.4, !own);
      gable(W, 0, W.L, cd + 1, Math.min(3.6, W.L * 0.42), shape); }
    const r = frontRect(b.side, R.a0 + c0, R.a0 + c1, R.n0 + 0.01, R.n0 + cd), m = (c0 + c1) / 2, p = frontRect(b.side, R.a0 + m - 0.8, R.a0 + m + 0.8, R.n0 + 0.01, R.n0 + cd); g.boxTop((r.x0 + r.x1) / 2, SB_G + 0.01, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.02, r.z1 - r.z0, 0x5f8a4a); g.boxTop((p.x0 + p.x1) / 2, SB_G + 0.03, (p.z0 + p.z1) / 2, p.x1 - p.x0, 0.02, p.z1 - p.z0, 0xc9b48c);
    phFine(s, () => { for (const [a, e] of [[c0 + 0.02, m - 1.1], [m + 1.1, c1 - 0.02]]) sbBlock(b, s, R.a0 + a, R.a0 + e, R.n0 + 0.03, R.n0 + 0.3, SB_G, SB_G + 0.8, stone); for (const k of [-1, 1]) { sbBlock(b, s, R.a0 + m + k * 1 - 0.2, R.a0 + m + k * 1 + 0.2, R.n0 + 0.02, R.n0 + 0.42, SB_G, SB_G + 1.7, b.wall); const [x, z] = sbPt(F, m + k * cw * 0.3, -cd * 0.6); s.lathe("column", [[0.55, 0], [1, 0.22], [0.86, 0.62], [0, 1]], x, SB_G, z, 0.6, 3.4, 0x2f6a4a, 5); } });
  } else {
    sbBody(b, s, R, y1, top, b.wall, fr, 0.06, FACADE.PUNCHED, up); phSkin(F, y1, top, b.wall, b.mat); sbCutWall(b, F, 0, w, SB_G, y1, b.wall, b.mat); let gt0 = -9, gt1 = -9;
    if (form === 1) {
      // The gatehouse, taller than its ranges, stands over the arch in the wider room beside the door, or over the door itself where neither is wide enough.
      const gw = Math.min(6.4, w * 0.4), wide = clear - 0.3 > 3.1, t = wide ? Math.max(side ? K.keep[1] + 1.9 : gw / 2, Math.min(side ? w - gw / 2 : K.keep[0] - 1.9, w / 2)) : D, a = Math.max(0.02, t - gw / 2), e = Math.min(w - 0.02, a + gw), rise = 1.6 + M(6), aw = 1.45, yh = y1 + (up > 1 ? 1.5 : 0.35), k = M(7) < 0.5 ? K.pier : b.wall, tiled = M(13) < 0.55; gt0 = a; gt1 = e;
      phBar(F, a, e, y1 + 0.02, top + 0.02, 0.12, k, 0, "fe"); const G = phSeg(F, a, 0.108, e, 0.108); phCrest(G, phShape(shape === "steep" || shape === "bell" ? "steps" : shape, 0, G.L, top + 0.02, rise + 0.7), top + 0.02, k, stone, tiled ? 1.6 : 0.9);
      if (wide) { sbQ(F, t - aw - 0.35, t + aw + 0.35, 0.014, SB_G, y1 - 0.02, k); sbQ(F, t - aw, t + aw, 0.03, SB_G, y1 - 0.9, 0x1f2429); phFan(F, t, y1 - 0.9, aw, 0.8, 0.03, 0x1f2429, 5); phFine(s, () => { sbQ(F, t - aw, t + aw, 0.042, SB_G + 1.5, SB_G + 1.6, SB_IRON); for (let i = 0; i <= 8; i++) { const x = t - aw + 2 * aw * i / 8 - 0.03; sbQ(F, x, x + 0.06, 0.042, SB_G, SB_G + 2.2, b.accent); } }); gt0 = Math.min(a, t - aw - 0.35); gt1 = Math.max(e, t + aw + 0.35); }
      sbPic(F, (a + e) / 2 - 1, (a + e) / 2 + 1, 0.135, yh + 0.45, top - 0.4, PH_STEEL, 0xffffff, K.cell); sbQ(G, G.L / 2 - 0.7, G.L / 2 + 0.7, 0.03, top + 0.35, top + 0.3 + rise * 0.7, b.accent);
      for (const [p, q] of [[0.3, Math.min(a, gt0) - 0.15], [Math.max(e, gt1) + 0.15, w - 0.3]]) for (const [u, v] of [[p, Math.min(q, K.keep[0] - 0.2)], [Math.max(p, K.keep[1] + 0.2), q]]) if (v - u > 1.1) phRow(K, F, u, v, Math.max(1, Math.floor((v - u) / 2.4)), K.floor + 0.8, 1.25, 1.7, crop, { hc: stone, head: 1 });
      for (const [p, q] of [[0.3, a - 0.15], [e + 0.15, w - 0.3]]) windows(F, p, q, false); for (const [p, q] of [[0, a - 0.02], [e + 0.02, w]]) if (q - p > 0.5) { if (tiled) phBar(F, p, q, top - 0.12, top + 0.1, 0.3, stone, -0.05); else phBar(F, p, q, top, top + 0.55, 0.14, stone, -0.47, "fetub"); }
      if (tiled) {   // a pitched roof with its ridge along the street
        const z = -b.d / 2, yr = top + 2.7; sbSlope(F, [0.01, 0.1, top + 0.1], [w - 0.01, 0.1, top + 0.1], [w - 0.01, z, yr], [0.01, z, yr], [0, 1, 1], b.roof); sbSlope(F, [0.01, -b.d, top + 0.1], [w - 0.01, -b.d, top + 0.1], [w - 0.01, z, yr], [0.01, z, yr], [0, -1, 1], b.roof); sbWall(F, 0.01, -b.d, w - 0.01, -b.d, 0, -1, top, top + 0.1, b.wall); for (const [t, d] of [[0.012, -1], [w - 0.012, 1]] as const) { sbWall(F, t, 0.1, t, -b.d, d, 0, top - 0.1, top + 0.1, b.wall); sbTri(F, [t, 0.1, top + 0.1], [t, -b.d, top + 0.1], [t, z, yr], [d, 0, 0], b.wall); }   // (closed right up to the roof)
      } else phRoof(K, R, top, 0.4, b.wall);
    } else {   // gables at the ends, or three of them, with a flat-topped range between
      const m = w > 21 && M(6) < 0.6 ? 3 : 2, gw = Math.min(7.5, w * (m === 3 ? 0.27 : 0.38)), a = Array.from({ length: m }, (_, i) => (w - gw) * i / (m - 1)), big = M(7) < 0.5; a.forEach((t) => { const T = phSeg(F, t, 0, t + gw, 0); T.c0 = F.c0 && t === 0; T.c1 = F.c1 && t > w - gw - 0.01; gable(T, 0, gw, b.d, gw * 0.5, shape === "raised" ? "cut" : shape === "steps" ? "broad" : shape); windows(F, t + 0.4, t + gw - 0.4, false, big); });
      for (let i = 0; i + 1 < m; i++) { windows(F, a[i] + gw, a[i + 1], false); phBar(F, a[i] + gw, a[i + 1], top - 0.06, top + 0.5, 0.16, stone, -0.25, "ftub"); sbFlat(F, a[i] + gw - 0.05, Math.min(w, a[i + 1] + 0.05), -b.d, 0, top - 0.004, b.roof); } for (const [p, q] of phRooms(K)) phRow(K, F, p, q, Math.max(1, Math.round((q - p) / 2.8)), K.floor + 0.8, 1.25, 1.7, crop, { hc: stone, head: 1 });
    }
    phBar(F, 0, gt0 > 0 && form === 1 ? gt0 : w, y1 - 0.02, y1 + 0.16, 0.05, stone, 0, "ftu"); if (form === 1 && gt1 < w) phBar(F, gt1, w, y1 - 0.02, y1 + 0.16, 0.05, stone, 0, "ftu");
  }
  phDoor(K, stone, 1, false, y1);
  for (const q of fr) if (q) { const G = sbFace(b, s, open ? { ...R, n0: R.n0 } : R, q); phSkin(G, SB_G, top, b.wall, b.mat); windows(G, 0.5, G.L - 0.5, true); phBar(G, 0.5, G.L, top - 0.06, form === 1 && M(13) < 0.55 ? top + 0.08 : top + 0.5, 0.1, stone, -0.2, form === 1 && M(13) < 0.55 ? "ftu" : "ftub"); }
  phGardenOff(K, stone, open ? [c0, c1] : null);
};
// phGarden for a front with a court in it from c[0] to c[1].
function phGardenOff(K: PhKit, c: number, cut: readonly number[] | null) { if (!cut) { phGarden(K, c); return; } const l = cut[0] > K.keep[1]; phGarden({ ...K, F: phSeg(K.F, l ? 0 : cut[1], 0, l ? cut[0] : K.w, 0), keep: [K.keep[0] - (l ? 0 : cut[1]), K.keep[1] - (l ? 0 : cut[1]), K.keep[2]] }, c); }

// ---- new houses under the Crest Law -----------------------------------------------------------------------------
// New houses and flats. The model picks upright planes that step up to one side, fins of rising height before glass, a folded metal top, framed balconies under
// a stepped head, or one deep frame round the whole front.
const phInfill: SbDraw = (b, _g, s, rnd) => {
  const K = phStart(b, s, rnd), { M, Mi, F, w, R, fr } = K, shop = b.shop > 0, y1 = phY1(K, shop ? 4.3 : 3.7), fh = 3.05, up = b.floors - 1, form = [0, 2, 3, 0, 4, 2, 1, 3, 4][Mi(1, 9)], rec = 0.45, pale = phLum(b.wall) > 120, two = [b.accent, pale ? 0x3f444d : 0xece2cc, b.trim][Mi(2, 3)], glass = [SB_GLASS, SB_TWO, SB_FOUR, SB_GLASS4][Mi(3, 4)], top = y1 + up * fh + 0.4, cell = K.cell, metal = pale ? 0x3f444d : lerpColor(b.accent, 0x3f444d, 0.4);
  phShops(K, y1, [shade(b.wall, 0.75), two, b.wall][Mi(4, 3)], 0.26, "glass", "lobby"); const fold = form === 2, yb = fold ? top - fh : top, n = fold ? up - 1 : up; sbBody(b, s, R, y1, yb, b.wall, fr, rec + 0.06, FACADE.PUNCHED, n);
  const panes = (G: SbFace, t0: number, t1: number, o: number, k: number, y0: number, floors: number, tall: boolean, stag = 0) => { const p = (t1 - t0) / k; for (let f = 0; f < floors; f++) for (let i = 0; i < k; i++) { const e = stag ? p * ((i + f) % 2 ? 0.08 : 0.26) : p * 0.1; sbPic(G, t0 + p * i + e, t0 + p * (i + 1) - (stag ? p * 0.34 - e : e), o, y0 + fh * f + (tall ? 0.25 : 0.75), y0 + fh * (f + 1) - 0.4, glass, 0xffffff, cell + i, f); } };
  const ends = (y: number, o: number, c: number) => phFine(s, () => { if (!F.c0) sbWall(F, 0.004, -rec - 0.08, 0.004, o, -1, 0, y1, y, shade(c, 0.85)); if (!F.c1) sbWall(F, w - 0.004, -rec - 0.08, w - 0.004, o, 1, 0, y1, y, shade(c, 0.85)); });
  for (const q of fr) if (q) { const G = sbFace(b, s, R, q); phSkin(G, y1, yb, b.wall, b.mat); if (n) panes(G, 0.4, G.L - 0.4, 0.02, sbRound(G.L / 3.4, 2), y1, n, false, 1); phCrest(G, [[0.5, yb + 0.45], [G.L * 0.5, yb + 0.45], [G.L * 0.5, yb + 1], [G.L - 0.02, yb + 1]], yb, b.wall, two, 0.3); }
  if (form < 2) phFine(s, () => { sbFlat(F, 0.012, w - 0.012, -rec - 0.08, 0, y1 + 0.01, shade(b.wall, 0.8)); if (form) sbFlat(F, 0.012, w - 0.012, -rec - 0.08, 0, top, shade(b.wall, 0.55), -1); if (F.c0) sbWall(F, 0.012, -rec, 0.012, -0.012, 1, 0, y1, top, shade(b.wall, 0.8)); if (F.c1) sbWall(F, w - 0.012, -rec, w - 0.012, -0.012, -1, 0, y1, top, shade(b.wall, 0.8)); });   // (the inner face of a side street's wall, before a front that stands back)
  if (form === 0) {   // planes side by side, each deeper and lower than the last
    const m = w > 9 ? 4 : 3, flip = M(5) < 0.5, mid = M(6) < 0.4 && m === 3, cs = [b.wall, two, shade(b.wall, 0.86), b.wall]; for (let i = 0; i < m; i++) {
      const j = flip ? m - 1 - i : i, a = w * i / m, e = w * (i + 1) / m, lv = mid ? (i === 1 ? 2 : 0) : j, o = -0.36 + 0.36 * lv / (mid ? 2 : m - 1), y = top + 0.35 + lv * 0.75, G = phSeg(F, a, o, e, o), c = cs[lv]; phSkin(G, y1, top, c, b.mat); phCrest(G, [[0, y], [G.L, y]], top, c, shade(c, 0.8), 0.6 + o, 0); phFine(s, () => { for (const [t, d] of [[a, -1], [e, 1]] as const) if (!(d < 0 && !i && F.c0) && !(d > 0 && i === m - 1 && F.c1)) sbWall(F, t - d * 0.004, -rec - 0.08, t - d * 0.004, o, d, 0, y1, top, shade(c, 0.82)); });
      panes(G, 0.12, G.L - 0.12, 0.02, 1, y1, up, true, 0); if (lv === (mid ? 2 : m - 1)) sbQ(G, G.L * 0.3, G.L * 0.7, 0.03, top + 0.1, y - 0.35, b.trim === c ? b.accent : b.trim); }
  } else if (form === 1) {   // fins before a wall of glass
    const k = sbRound(w / 1.8, 4, 8), curve = Mi(5, 3); sbTiled(F, 0.02, w - 0.02, -rec + 0.02, y1, fh, up, sbVar(FACADE.CURTAIN, [0, 3, 1][Mi(6, 3)]), 0xffffff, sbRound(w / 3, 1), cell); sbQ(F, 0.02, w - 0.02, -rec + 0.02, top - 0.4, top, two); for (let f = 1; f <= up; f++) phFine(s, () => sbBar(F, 0.02, w - 0.02, y1 + fh * f - 0.16, y1 + fh * f + 0.1, -0.12, two, -rec, "ftu"));
    for (let i = 0; i <= k; i++) { const u = i / k, h = curve === 0 ? 0.5 + 2.4 * Math.sin(Math.PI * u) : curve === 1 ? 0.5 + 2.4 * u : 0.5 + 2.4 * Math.abs(2 * u - 1), t = 0.15 + (w - 0.3) * u, c = M(7) < 0.5 ? b.wall : b.trim; sbQ(F, t - 0.13, t + 0.13, 0, y1, top + h, c); phFine(s, () => { for (const d of [-1, 1]) sbWall(F, t + 0.13 * d, -rec - 0.08, t + 0.13 * d, 0, d, 0, y1, top + h, shade(c, 0.8)); sbWall(F, t - 0.13, -rec, t + 0.13, -rec, 0, -1, top, top + h, shade(c, 0.75)); sbFlat(F, t - 0.13, t + 0.13, -rec, 0, top + h, c); }); }
  } else if (fold) {   // a top storey of folded metal over a plain wall
    phSkin(F, y1, yb, b.wall, b.mat); ends(yb, 0, b.wall); const m = w > 10 ? 3 : w > 7 ? 2 : 1, k = m; if (n) panes(F, 0.2, w - 0.2, 0.02, w > 9 ? 3 : 2, y1, n, false, M(6) < 0.6 ? 1 : 0); const p = w / k, saw = M(5) < 0.5, hi = 2.5, lo = 1.5, sbk = b.d * 0.9;
    for (let i = 0; i < k; i++) {
      const a = p * i + (i ? 0 : 0.012), e = p * (i + 1) - (i < k - 1 ? 0 : 0.012), r = saw ? e : (a + e) / 2, L: [number, number][] = [[a, yb + (saw ? lo : lo + 0.2)], [r, yb + lo + hi], [e, yb + (saw ? lo : lo + 0.2)]];
      for (let j = 0; j < 2; j++) { const [t0, h0] = L[j], [t1, h1] = L[j + 1]; if (t1 - t0 > 0.05) { sbSlope(F, [t0, 0.03, yb], [t1, 0.03, yb], [t1, 0.03, h1], [t0, 0.03, h0], [0, 1, 0], metal); sbSlope(F, [t0, 0.03, h0], [t1, 0.03, h1], [t1, -sbk, h1], [t0, -sbk, h0], [(h0 - h1) / (t1 - t0), 0, 1], shade(metal, 1.15)); sbSlope(F, [t0, -sbk, yb], [t1, -sbk, yb], [t1, -sbk, h1], [t0, -sbk, h0], [0, -1, 0], shade(metal, 0.8)); } else sbWall(F, e, 0.03, e, -sbk, 1, 0, h1, h0, shade(metal, 0.9)); }
      sbPic(F, a + p * 0.16, e - p * 0.16, 0.045, yb + 0.4, yb + lo + 0.1, glass, 0xffffff, cell + i);
    }
    for (const [t, d] of [[0.012, -1], [w - 0.012, 1]] as const) sbWall(F, t, -sbk, t, 0.03, d, 0, yb, yb + lo + (saw ? 0 : 0.2), shade(metal, 0.85));
  } else if (form === 3) {   // a stack of framed balconies beside plain wall
    phSkin(F, y1, top, b.wall, b.mat); ends(top, 0, b.wall); const k = M(5) < 0.5, bw = Math.min(4.4, w * 0.5), a = k ? 0.35 : w - 0.35 - bw, o = Math.min(0.85, F.high - 0.05), r0 = k ? a + bw + 0.3 : 0.3, r1 = k ? w - 0.3 : a - 0.3; panes(F, r0, r1, 0.02, r1 - r0 > 4.6 ? 2 : 1, y1, up, M(6) < 0.5, M(7) < 0.5 ? 1 : 0);
    for (let f = 0; f < up; f++) { const y = y1 + fh * f; sbPic(F, a + 0.2, a + bw - 0.2, 0.02, y + 0.15, y + fh - 0.4, SB_GLASS, 0xffffff, cell + 5, f); phBar(F, a, a + bw, y + 0.02, y + (f % 2 ? 0.3 : 1.1), o - 0.04, f % 2 ? two : b.accent, 0, "fetu"); if (f % 2) phRail(F, [[a, o - 0.06], [a + bw, o - 0.06]], y + 0.25, SB_IRON); } for (const t of [a - 0.12, a + bw]) phBar(F, t, t + 0.12, y1 + 0.02, top + 0.7, o, two, 0, "fet"); phBar(F, a - 0.12, a + bw + 0.12, top + 0.7, top + 0.95, o, two, -0.3);
    phCrest(F, k ? [[0.015, top + 1.9], [w * 0.4, top + 1.9], [w * 0.4, top + 1.2], [w * 0.72, top + 1.2], [w * 0.72, top + 0.5], [w - 0.015, top + 0.5]] : [[0.015, top + 0.5], [w * 0.28, top + 0.5], [w * 0.28, top + 1.2], [w * 0.6, top + 1.2], [w * 0.6, top + 1.9], [w - 0.015, top + 1.9]], top, b.wall, two);
  } else {   // a frame round the front, and nested steps over it
    const e = 0.55, c = M(5) < 0.5 ? b.trim : b.wall, k = sbRound(w / 3, 2, 4); for (const t of [0, w - e]) phSkin(F, y1, top, c, b.mat, 0, t, t + e); sbQ(F, e, w - e, 0, top - 0.55, top, c); ends(top, 0, c); phFine(s, () => { sbFlat(F, e, w - e, -rec, 0, top - 0.55, shade(c, 0.55), -1); sbWall(F, e, -rec, e, 0, 1, 0, y1, top - 0.55, shade(c, 0.75)); sbWall(F, w - e, -rec, w - e, 0, -1, 0, y1, top - 0.55, shade(c, 0.75)); sbFlat(F, e, w - e, -rec, 0, y1, shade(c, 0.8)); });
    const p = (w - 2 * e) / k; for (let i = 0; i < k; i++) sbStrip(F, e + p * i, e + p * (i + 1), -rec + 0.02, y1, (top - 0.55 - y1) / up, up, sbVar(FACADE.OFFICE, [0, 2, 1, 3][Mi(6, 4)]), 2, 126, two, cell + i); for (let i = 1; i < k; i++) phFine(s, () => sbBar(F, e + p * i - 0.12, e + p * i + 0.12, y1, top - 0.55, -0.1, c, -rec, "fe"));
    phHead(K, F, (["steps", "chevrons", "arch"] as const)[Mi(7, 3)], w > 9 ? w * 0.18 : 0.015, w > 9 ? w * 0.82 : w - 0.015, top, 1.9, c, b.accent);
  }
  if (!fold) { phRoof(K, R, top, 0.4, b.wall, false, form ? 0 : 0.38); sbRoofTop(b, s, R, top, rnd, { units: 1 }); } else sbFlat(F, 0, w, -b.d, 0, yb - 0.004, b.roof);
};

const PH_TYPES: Record<string, BuildingType> = {
  stepgable: { draw: phStepGable, years: [1898, 1920], width: [5.4, 7.6], depth: [9, 14], floors: [2, 4], mats: ["brick"], shop: "never", corner: "may",
    entries: [{ e: [ENTRY.stoop, 0, 2, 0.4], w: 3 }, { e: [ENTRY.stoop, 2, 3, 0.4], w: 2 }, { e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, { e: [ENTRY.recess, 2, 1, 0.8], w: 2 }, { e: [ENTRY.stoop, 0, 4, 0.4], w: 1 }] },
  jazzrow: { draw: phJazz, years: [1923, 1938], width: [5.4, 8.5], depth: [10, 14.6], floors: [2, 4], mats: ["brick", "stone", "stucco"], shop: "never", corner: "may",
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.recess, 3, 1, 0.8], w: 3 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 2 }, { e: [ENTRY.recess, 0, 0, 0.8], w: 1 }], done: ["solar", "deck"] },
  streamhouse: { draw: phStream, years: [1933, 1950], width: [6, 11], depth: [10, 15], floors: [2, 3], mats: ["stucco", "concrete", "tile"], shop: "never", corner: "may",
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.recess, 1, 0, 0.7], w: 2 }, { e: [ENTRY.stoop, 3, 1, 0.4], w: 2 }], done: ["solar"] },
  studiohouse: { draw: phStudio, years: [1924, 1940], width: [6, 11], depth: [11, 15], floors: [3, 4], corner: "never", mats: ["brick", "stucco"], shop: "never", 
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.recess, 3, 0, 0.8], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 2 }], done: ["solar", "deck"] },
  sunflats: { draw: phSunFlats, years: [1927, 1945], width: [11, 26], depth: [13, 20], floors: [4, 6], mats: ["brick", "stucco"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 3 }, { e: [ENTRY.recess, 4, 1, 1], w: 2 }], done: ["awning", "solar", "deck"] },
  terraceflats: { draw: phTerraces, years: [1924, 1941], width: [13, 40], depth: [13, 21], floors: [7, 15], mats: ["brick", "stone"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 3 }, { e: [ENTRY.recess, 4, 1, 1.1], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }], done: ["awning"] },
  mews: { draw: phMews, years: [1919, 1936], width: [12, 30], depth: [14, 20], floors: [2, 3], mats: ["brick", "stucco"], shop: "never", corner: "may",
    entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 2 }, { e: [ENTRY.recess, 0, 1, 0.8], w: 2 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }] },
  crestinfill: { draw: phInfill, years: [1981, 2023], width: [5.4, 15], depth: [10, 17], floors: [3, 6], mats: ["brick", "stone", "metal", "glass"], shop: "may", corner: "may",
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 0], w: 1 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 3 }, { e: [ENTRY.stoop, 1, 1, 0.4], w: 1 }], done: ["awning", "solar", "deck"] },
};
// (Under a snowy sky the roofs, some of them pitched, are a little white.)
export const DECOHOUSE_TYPES: Record<string, BuildingType> = Object.fromEntries(Object.entries(PH_TYPES).map(([k, T]) => [k, { ...T, draw: (b, g, s, rnd) => T.draw(DC.plan?.climate?.snowCover ? { ...b, roof: lerpColor(b.roof, SNOW, 0.42) } : b, g, s, rnd) } satisfies BuildingType]));
