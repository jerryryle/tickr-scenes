// Overpost's one building material. A wall is a quad or polygon of a Batch whose aAux is (u, v, tile): u counts
// bays and v floors, and the tile is a pattern and a trim (scifi-tiles.ts poTile). The patterns are layers of one
// array texture, painted here in numbers at the start: the red channel is how much of the wall's own colour a
// texel shows, green how much trim, alpha how much neon (the trim's own colour, which shines after dark), and what is left
// is dark glass, whose light after dark is in blue. So one layer serves every pair of colours, and it repeats and minifies without seams.
//
// Pieces with aAux.z below 0 are plain, and shine after dark by the tags every city's do (facade.ts): -2 a
// lamp, -5 a dim lamp, -6 in their own colour. -7 shines in its own colour by day too. -8 is a painted sign, (u, v) its place on
// the signs' sheet (poSignBoard), and -9 is one painted on the old plate long ago (poOldSign).
import * as THREE from "three@0.187.0";
import { applyCutaway, applyDriverSpot } from "../cutaway.ts";
import { applyExactFog } from "../engine.ts";
import { applyLampLight } from "../atmosphere.ts";
import { NIGHT_GLOW } from "../nightlight.ts";
import { mulberry32 } from "../rng.ts";
import { applyScifiMist, PO_SHADE, PO_SHADE_K } from "./scifi-air.ts";
import { PO_LOOK, scpGlsl } from "./scifi-palette.ts";
import { PO, PO_LAYERS, PO_PAINTS, PO_TRIM_COLOURS } from "./scifi-tiles.ts";

const PW_N = 128, PW_C = 64;   // texels: a layer, and the cell of one bay and floor
type PwInk = readonly [number, number, number, number];
const pwWall = (k = 1): PwInk => [k, 0, 0, 0], pwTrim = (k = 1): PwInk => [0, k, 0, 0], pwNeon = (k = 1): PwInk => [0, 0, 0, k], pwGlass = (light = 1): PwInk => [0, 0, light, 0];
// (x runs right and y up from a cell's lower left corner.)
class PwLayer {
  private at: number; private data: Uint8Array;
  constructor(data: Uint8Array, layer: number) { this.data = data; this.at = layer * PW_N * PW_N * 4; }
  fill(x0: number, y0: number, w: number, h: number, ink: PwInk, inside: (x: number, y: number) => boolean = () => true) {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(PW_N, y0 + h); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(PW_N, x0 + w); x++) if (inside(x + 0.5, y + 0.5)) for (let c = 0; c < 4; c++) this.data[this.at + (y * PW_N + x) * 4 + c] = Math.round(255 * ink[c]);
  }
  disc(x: number, y: number, r: number, ink: PwInk, ry = r) { this.fill(x - r, y - ry, 2 * r + 1, 2 * ry + 1, ink, (u, v) => ((u - x) / r) ** 2 + ((v - y) / ry) ** 2 <= 1); }
  poly(p: readonly (readonly [number, number])[], ink: PwInk) {
    this.fill(0, 0, PW_N, PW_N, ink, (u, v) => { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > v) !== (p[j][1] > v) && u < (p[j][0] - p[i][0]) * (v - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; });
  }
  arch(x: number, y: number, w: number, h: number, ink: PwInk) { const r = w / 2; this.fill(x, y, w, h, ink, (u, v) => v < y + h - r || (u - x - r) ** 2 + (v - y - h + r) ** 2 <= r * r); }
}
// A number stencilled on a plate, its foot's middle at (x, y).
const PW_DIGITS: Record<string, string> = { 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111" };
function pwNumber(l: PwLayer, x: number, y: number, n: number, ink: PwInk) {
  const t = String(n), w = t.length * 8;
  [...t].forEach((d, i) => { for (let k = 0; k < 15; k++) if (PW_DIGITS[d][k] === "1") l.fill(x - w / 2 + i * 8 + (k % 3) * 2, y + 10 - Math.floor(k / 3) * 2, 2, 2, ink); });
}
// (It stops after each layer, for pwAhead.)
function* pwPaint(): Generator<void, Uint8Array> {
  const data = new Uint8Array(PW_N * PW_N * 4 * PO_LAYERS), R = mulberry32(0x9057);
  const L = (i: number) => new PwLayer(data, i);
  const cells = (l: PwLayer, draw: (x: number, y: number, k: number) => void) => { for (let k = 0; k < 4; k++) draw((k & 1) * PW_C, (k >> 1) * PW_C, k); };
  // A w by h box with its corners rounded to r.
  const round = (l: PwLayer, x: number, y: number, w: number, h: number, r: number, ink: PwInk) => l.fill(x, y, w, h, ink, (u, v) => { const p = Math.max(x + r - u, u - x - w + r, 0), q = Math.max(y + r - v, v - y - h + r, 0); return p * p + q * q <= r * r; });
  // One plate, a little lighter or darker than the next, with a dark seam along two of its edges and a light one inside it.
  const plate = (l: PwLayer, x: number, y: number, w: number, h: number, k = 1, seam = 0.7) => { const t = (0.93 + 0.05 * R()) * k; l.fill(x, y, w, h, pwWall(seam * k)); l.fill(x, y + 2, w - 2, h - 2, pwWall(t)); l.fill(x, y + h - 2, w - 2, 2, pwWall(Math.min(1, t + 0.05 * k))); };
  // The hull under every window: two plates to a floor, seldom of a size.
  const hull = (l: PwLayer) => { plate(l, 0, 0, 128, 64); plate(l, 0, 64, 80, 64); plate(l, 80, 64, 48, 64); };
  // The old plate: small, dark, and streaked where the rain ran down it.
  const grime = (l: PwLayer) => { for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) plate(l, i * 48 + (j & 1) * 24, j * 32, 48, 32, 0.82, 0.55);
    for (let i = 0; i < 18; i++) { const x = Math.floor(R() * 124), y = R() * 90, h = 20 + 50 * R(), k = 0.52 + 0.2 * R(); l.fill(x, y, 2 + 3 * R(), h, pwWall(k)); } };
  // A room seen through a window from (x, y): its light, brighter at the top, with a blind down in some and somebody's plant in others.
  const room = (l: PwLayer, x: number, y: number, w: number, h: number, k: number, r = 0) => {
    round(l, x, y, w, h, r, pwGlass(0.72)); l.fill(x, y + h * 0.45, w, h * 0.55 - r, pwGlass(1));
    if (k === 2) for (let q = 0; q < 3; q++) l.fill(x + 1, y + h * 0.6 + q * h * 0.12, w - 2, 2, pwWall(0.55));
    else if (k === 3) l.fill(x + w * 0.3, y + 1, w * 0.4, h * 0.3, pwGlass(0.1));
  };
  L(PO.BLANK).fill(0, 0, PW_N, PW_N, pwWall()); yield;
  hull(L(PO.HULL)); yield;
  grime(L(PO.GRIME)); yield;
  { const l = L(PO.RIBS); for (let i = 0; i < 4; i++) { l.fill(i * 32, 0, 32, PW_N, pwWall(0.9)); l.fill(i * 32, 0, 4, PW_N, pwWall(0.58)); l.fill(i * 32 + 4, 0, 5, PW_N, pwWall(1)); } for (const y of [0, 64]) l.fill(0, y, PW_N, 2, pwWall(0.7)); yield; }
  { const l = L(PO.PAVE); cells(l, (x, y, k) => { plate(l, x, y, 64, 64, 1, 0.66); if (k === 1) for (let q = 0; q < 6; q++) l.fill(x + 14, y + 14 + q * 6, 34, 3, pwWall(0.55)); if (k === 2) { l.fill(x + 6, y + 30, 50, 3, pwTrim(0.9)); } }); yield; }
  { const l = L(PO.LEAF); l.fill(0, 0, PW_N, PW_N, pwWall(0.6)); for (let i = 0; i < 150; i++) l.disc(R() * PW_N, R() * PW_N, 4 + 5 * R(), pwWall(0.55 + 0.45 * R())); yield; }
  { const l = L(PO.HAZARD); l.fill(0, 0, PW_N, PW_N, pwWall()); l.fill(0, 0, PW_N, PW_N, pwGlass(0), (x, y) => (((x + y) % 64) + 64) % 64 < 32); yield; }
  { // (Traces that turn at right angles, each from a pad to a pad, some of them neon.)
    const l = L(PO.CIRCUIT); hull(l); const run = (p: number[][], w: number, ink: PwInk) => { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]]; l.fill(Math.min(a[0], b[0]) - w / 2, Math.min(a[1], b[1]) - w / 2, Math.abs(a[0] - b[0]) + w, Math.abs(a[1] - b[1]) + w, ink); } };
    for (const [y, u] of [[10, 34], [74, 98]]) { run([[0, y], [u, y], [u, y + 30], [128, y + 30]], 9, pwWall(0.6)); run([[0, y], [u, y], [u, y + 30], [128, y + 30]], 5, pwNeon()); run([[0, y + 30], [u - 20, y + 30], [u - 20, y + 46], [128, y + 46]], 7, pwWall(0.62)); l.fill(u + 14, y + 4, 16, 14, pwTrim(0.8)); }
    yield; }
  { const l = L(PO.CONDUIT); l.fill(0, 0, PW_N, PW_N, pwWall(0.45)); const pipe = (x: number, w: number, k: number) => { for (let i = 0; i < w; i++) l.fill(x + i, 0, 1, PW_N, pwWall(k * (0.55 + 0.45 * Math.sin((i + 0.5) / w * Math.PI)))); };
    pipe(4, 26, 1); pipe(34, 14, 0.85); pipe(66, 18, 0.95); pipe(88, 24, 1); l.fill(54, 0, 5, PW_N, pwNeon()); l.fill(117, 0, 5, PW_N, pwNeon()); for (const y of [16, 80]) { l.fill(0, y, PW_N, 9, pwWall(0.62)); l.fill(0, y + 6, PW_N, 3, pwTrim(0.85)); } yield; }
  { // (Four columns of cells, every other one half a cell up.)
    const l = L(PO.HEX); l.fill(0, 0, PW_N, PW_N, pwWall(0.96)); const hex = (cx: number, cy: number, r: number, ink: PwInk) => l.fill(cx - r, cy - r, 2 * r + 1, 2 * r + 1, ink, (u, v) => { const p = Math.abs(u - cx), q = Math.abs(v - cy); return q <= r * 0.866 && p * 0.866 + q * 0.5 <= r * 0.866; });
    for (let i = 0; i < 4; i++) { if (i === 2) yield; for (let j = -1; j < 4; j++) { const cx = i * 32 + 16, cy = j * 32 + (i & 1) * 16 + 16, b = [1, 0.35, 0.85, 0.12][((i * 5 + ((j + 4) % 4) * 3) % 7) % 4]; for (const wrap of [0, 128]) { hex(cx, cy + wrap, 17, pwWall(0.52)); hex(cx, cy + wrap, 14, pwGlass(b)); } } }
    yield; }
  { const l = L(PO.PORT); hull(l); cells(l, (x, y, k) => { l.disc(x + 32, y + 32, 23, pwWall(0.55)); l.disc(x + 32, y + 33, 20, pwTrim()); l.disc(x + 32, y + 32, 16.5, pwGlass(1)); if (k === 1) l.fill(x + 16, y + 16, 32, 11, pwGlass(0.2), (u, v) => (u - x - 32) ** 2 + (v - y - 32) ** 2 < 260); if (k === 2) l.fill(x + 15, y + 31, 34, 3, pwWall(0.5)); }); yield; }
  { const l = L(PO.CAPSULE); hull(l); cells(l, (x, y, k) => { round(l, x + 15, y + 4, 34, 57, 17, pwWall(0.55)); round(l, x + 17, y + 6, 30, 53, 15, pwTrim()); room(l, x + 21, y + 10, 22, 45, k, 11); }); yield; }
  { const l = L(PO.SLIT); hull(l); cells(l, (x, y, k) => { for (const q of [10, 38]) { l.fill(x + q, y + 3, 16, 58, pwWall(0.5)); l.fill(x + q + 4, y + 5, 8, 54, pwGlass(k === 3 && q > 20 ? 0.25 : 1)); } }); yield; }
  { const l = L(PO.RIBBON); hull(l); cells(l, (x, y, k) => { l.fill(x, y + 12, PW_C, 38, pwWall(0.5)); l.fill(x, y + 46, PW_C, 4, pwTrim()); room(l, x, y + 17, 31, 27, k); room(l, x + 33, y + 17, 31, 27, 3 - k); }); yield; }
  { const l = L(PO.CURTAIN); l.fill(0, 0, PW_N, PW_N, pwTrim(0.8)); cells(l, (x, y) => { l.fill(x, y, PW_C, 6, pwWall(0.8)); for (let i = 0; i < 2; i++) { l.fill(x + i * 32 + 1, y + 8, 29, 34, pwGlass(0.6 + 0.4 * R())); l.fill(x + i * 32 + 1, y + 44, 29, 19, pwGlass(0.25 + 0.4 * R())); } }); yield; }
  { // (A flat's recess: its window, its door, and a neon lamp along the top of it.)
    const l = L(PO.HABITAT); hull(l); cells(l, (x, y, k) => { round(l, x + 4, y + 6, 56, 52, 8, pwWall(0.42)); const m = k & 1 ? 20 : 0; round(l, x + 8 + m, y + 14, 30, 34, 5, pwTrim()); room(l, x + 11 + m, y + 17, 24, 28, k, 3); l.fill(x + (m ? 10 : 42), y + 8, 12, 32, pwWall(0.72)); l.fill(x + (m ? 13 : 45), y + 28, 6, 7, pwGlass(1)); l.fill(x + 10, y + 52, 44, 4, pwNeon()); l.fill(x + 4, y + 2, 56, 6, pwTrim(0.85)); }); yield; }
  { const l = L(PO.VENT); l.fill(0, 0, PW_N, PW_N, pwWall(0.7)); cells(l, (x, y) => { l.fill(x + 3, y + 3, 58, 58, pwGlass(0.4)); for (let j = 0; j < 6; j++) { l.fill(x + 3, y + 5 + j * 10, 58, 6, pwWall(0.72)); l.fill(x + 3, y + 9 + j * 10, 58, 3, pwWall(0.98)); } }); yield; }
  { // (A few small lights and no windows: how a wall of a hundred rooms looks when nobody troubled to line them up.)
    const l = L(PO.DASH); hull(l); const D = [[10, 12, 14, 5], [42, 40, 6, 12], [84, 24, 16, 5], [104, 8, 6, 12], [22, 84, 6, 12], [40, 104, 16, 5], [92, 90, 14, 5], [112, 110, 6, 10], [66, 72, 10, 5]]; for (const [x, y, w, h] of D) { l.fill(x - 2, y - 2, w + 4, h + 4, pwWall(0.5)); l.fill(x, y, w, h, pwGlass(1)); } yield; }
  { const l = L(PO.HATCH); hull(l); cells(l, (x, y, k) => { round(l, x + 4, y + 4, 56, 56, 9, pwWall(0.5)); round(l, x + 7, y + 7, 50, 50, 7, pwWall(0.86)); l.fill(x + 30, y + 7, 4, 50, pwWall(0.55)); for (const q of [16, 28, 40]) l.fill(x + 11, y + q, 42, 3, pwWall(0.68)); l.fill(x + 38, y + 48, 12, 4, k === 2 ? pwTrim(0.6) : pwNeon()); }); yield; }
  { const l = L(PO.OLD); grime(l); cells(l, (x, y, k) => { round(l, x + 11, y + 12, 42, 34, 9, pwWall(0.36)); round(l, x + 14, y + 15, 36, 28, 7, pwTrim(0.6)); round(l, x + 17, y + 18, 30, 22, 5, k === 2 ? pwWall(0.45) : pwGlass(0.8)); if (k === 1) l.fill(x + 17, y + 28, 30, 3, pwTrim(0.5)); l.fill(x, y + 54, PW_C, 6, pwWall(0.5)); l.fill(x, y + 57, PW_C, 2, pwWall(0.9)); }); yield; }
  { const l = L(PO.SEALED); grime(l); cells(l, (x, y, k) => { const oct = (e: number, ink: PwInk) => { const a = x + 5 + e, b = x + 59 - e, f = y + 4 + e, g = y + 50 - e, q = 13 - e * 0.4; l.poly([[a + q, f], [b - q, f], [b, f + q], [b, g - q], [b - q, g], [a + q, g], [a, g - q], [a, f + q]], ink); }; oct(0, pwWall(0.34)); oct(5, pwTrim(0.85));
    l.fill(x + 10, y + 17, 44, 5, pwWall(0.45)); for (const q of [4, 50]) l.fill(x + q, y + 13, 10, 13, pwWall(0.34)); pwNumber(l, x + 32, y + 30, [7, 48, 3, 26][k], pwWall(0.3)); }); yield; }
  { const l = L(PO.OLDBAY); grime(l); cells(l, (x, y, k) => { l.fill(x + 2, y + 2, 60, 46, pwWall(0.36)); l.fill(x + 6, y + 4, 52, 40, pwGlass(0.3)); const h = [16, 30, 22, 36][k]; l.fill(x + 6, y + 44 - h, 52, h, pwWall(0.62)); for (let q = 0; q < h; q += 6) l.fill(x + 6, y + 44 - q, 52, 2, pwWall(0.42)); l.fill(x + 5, y + 51, 54, 10, pwTrim(0.95)); }); yield; }
  { // (A shop's window: a bright room behind one pane with round corners, goods in glass cases, and neon over it.)
    const l = L(PO.SHOP); l.fill(0, 0, PW_N, PW_N, pwWall(0.6)); l.fill(3, 116, 122, 8, pwNeon()); round(l, 4, 6, 120, 104, 16, pwGlass(0.8)); l.fill(4, 50, 120, 44, pwGlass(1));
    for (let i = 0; i < 4; i++) { const x = 12 + i * 28; l.fill(x, 8, 20, 12, pwWall(0.5)); const k = i & 1; if (k) { l.disc(x + 10, 34, 9, pwTrim(0.7)); l.fill(x + 5, 20, 10, 6, pwWall(0.5)); } else { round(l, x + 2, 20, 16, 30, 7, pwNeon(0.55)); } } l.fill(4, 68, 120, 3, pwWall(0.6)); for (let i = 0; i < 7; i++) l.fill(10 + i * 16, 71, 9, 5 + Math.floor(R() * 10), i & 1 ? pwWall(0.7) : pwTrim(0.6));
    yield;
  }
  { // (Two sliding leaves with a slanting step in the seam between them, a window in each, and a neon line round them.)
    const l = L(PO.DOOR); l.fill(0, 0, PW_N, PW_N, pwNeon()); l.fill(7, 0, 114, 121, pwWall(0.5)); l.fill(10, 0, 108, 118, pwWall(1)); l.fill(10, 0, 108, 118, pwWall(0.8), (x, y) => x > (y < 46 ? 52 : y > 70 ? 76 : 52 + (y - 46))); l.fill(0, 0, PW_N, 118, pwGlass(0), (x, y) => Math.abs(x - (y < 46 ? 52 : y > 70 ? 76 : 52 + (y - 46))) < 2);
    round(l, 22, 74, 34, 24, 8, pwGlass(0.6)); round(l, 84, 74, 26, 24, 8, pwGlass(0.6)); for (let i = 0; i < 5; i++) l.poly([[12 + i * 22, 4], [22 + i * 22, 4], [32 + i * 22, 18], [22 + i * 22, 18]], pwTrim(0.9)); yield; }
  { const l = L(PO.CRATE); l.fill(0, 0, PW_N, PW_N, pwWall(0.6)); for (let i = 0; i < 8; i++) { l.fill(6 + i * 15, 8, 9, 112, pwWall(0.96)); l.fill(15 + i * 15, 8, 3, 112, pwWall(0.78)); } l.fill(20, 44, 88, 40, pwWall(0.96)); l.fill(26, 52, 40, 24, pwTrim()); pwNumber(l, 88, 58, 48, pwGlass(0)); for (const x of [2, 114]) for (const y of [2, 114]) l.fill(x, y, 12, 12, pwWall(0.42)); yield; }
  { const l = L(PO.DIAL); l.fill(0, 0, PW_N, PW_N, pwWall(0.4)); l.disc(64, 64, 61, pwNeon()); l.disc(64, 64, 56, pwGlass(0.05)); for (const r of [40, 21]) { l.disc(64, 64, r, pwNeon(0.8)); l.disc(64, 64, r - 4, pwGlass(0.05)); } l.fill(62, 8, 4, 112, pwNeon(0.5)); l.fill(8, 62, 112, 4, pwNeon(0.5)); l.poly([[64, 64], [106, 100], [92, 112]], pwNeon(0.9)); l.disc(40, 82, 6, pwNeon()); l.disc(82, 42, 5, pwNeon()); yield; }
  { // (Eight blades that turn about a round light.)
    const l = L(PO.IRIS); l.fill(0, 0, PW_N, PW_N, pwWall(0.45)); l.fill(0, 0, PW_N, PW_N, pwWall(1), (x, y) => { const r = Math.hypot(x - 64, y - 64), a = Math.atan2(y - 64, x - 64) / Math.PI * 4 - r * 0.02; return r < 60 && a - Math.floor(a) > 0.12; }); l.fill(0, 0, PW_N, PW_N, pwWall(0.74), (x, y) => { const r = Math.hypot(x - 64, y - 64), a = Math.atan2(y - 64, x - 64) / Math.PI * 4 - r * 0.02; return r < 60 && a - Math.floor(a) > 0.62; });
    l.disc(64, 64, 25, pwNeon()); l.disc(64, 64, 19, pwGlass(1)); yield; }
  yield* pwIcons((i) => L(PO.ICONS + Math.floor(i / 4)), (i) => [(i & 1) * PW_C, (i >> 1 & 1) * PW_C]);
  { // (Lines of glyphs, as wide as they come, on a dark screen.)
    const l = L(PO.SCREEN); l.fill(0, 0, PW_N, PW_N, pwGlass(0)); for (let j = 0; j < 8; j++) { let x = 6; const end = 50 + 70 * R(); while (x < end) { const w = 4 + Math.floor(R() * 9); l.fill(x, j * 16 + 4, w, 9, pwNeon(j % 3 === 1 ? 0.45 : 1)); if (w > 7) l.fill(x + 3, j * 16 + 7, w - 6, 3, pwGlass(0)); x += w + 4; } } yield; }
  return data;
}
// The signs' pictures: each is neon on a dark plate, big and plain.
function* pwIcons(on: (i: number) => PwLayer, at: (i: number) => number[]): Generator<void> {
  const T = pwNeon(), W = pwGlass(0), ring = (l: PwLayer, x: number, y: number, rx: number, ry: number, turn: number, t: number) => l.fill(x - 30, y - 30, 60, 60, T, (u, v) => { const c = Math.cos(turn), s = Math.sin(turn), p = (u - x) * c + (v - y) * s, q = (v - y) * c - (u - x) * s, k = Math.hypot(p / rx, q / ry); return Math.abs(k - 1) * ry < t; });
  const draw: ((l: PwLayer, x: number, y: number) => void)[] = [
    // (a container, with a band round it and a label of barcode)
    (l, x, y) => { l.fill(x + 8, y + 14, 48, 36, T); l.fill(x + 13, y + 9, 38, 46, T); l.fill(x + 8, y + 37, 48, 4, W); l.fill(x + 19, y + 17, 26, 14, W); for (const [q, w] of [[21, 4], [27, 2], [31, 5], [38, 2], [41, 2]]) l.fill(x + q, y + 19, w, 10, T); },
    (l, x, y) => { l.disc(x + 48, y + 32, 9, T); l.disc(x + 48, y + 32, 5, W); l.fill(x + 12, y + 18, 34, 26, T); l.fill(x + 8, y + 11, 44, 5, T); l.fill(x + 20, y + 49, 4, 8, T); l.fill(x + 32, y + 49, 4, 8, T); },
    // (a robot's head)
    (l, x, y) => { l.fill(x + 13, y + 12, 38, 32, T); l.disc(x + 24, y + 31, 5, W); l.disc(x + 40, y + 31, 5, W); l.fill(x + 21, y + 17, 22, 4, W); l.fill(x + 30, y + 44, 4, 8, T); l.disc(x + 32, y + 54, 5, T); l.fill(x + 7, y + 22, 4, 13, T); l.fill(x + 53, y + 22, 4, 13, T); },
    // (an atom)
    (l, x, y) => { for (let i = 0; i < 3; i++) ring(l, x + 32, y + 32, 26, 10, i * Math.PI / 3, 1.9); l.disc(x + 32, y + 32, 6, T); },
    (l, x, y) => { l.disc(x + 28, y + 32, 20, T, 12); l.poly([[x + 42, y + 32], [x + 58, y + 46], [x + 58, y + 18]], T); l.disc(x + 17, y + 35, 4, W); l.fill(x + 27, y + 43, 3, 12, T); l.disc(x + 28, y + 55, 4, T); },
    // (a flying saucer)
    (l, x, y) => { l.disc(x + 32, y + 36, 13, T, 14); l.fill(x + 10, y + 34, 44, 3, W); l.disc(x + 32, y + 30, 27, T, 7.5); for (const q of [16, 32, 48]) l.disc(x + q, y + 30, 3, W); l.poly([[x + 24, y + 20], [x + 40, y + 20], [x + 47, y + 6], [x + 17, y + 6]], pwNeon(0.45)); },
    // (a rocket)
    (l, x, y) => { l.disc(x + 32, y + 34, 11, T, 25); l.fill(x + 18, y + 6, 28, 11, W); l.poly([[x + 23, y + 34], [x + 11, y + 14], [x + 23, y + 18]], T); l.poly([[x + 41, y + 34], [x + 53, y + 14], [x + 41, y + 18]], T); l.disc(x + 32, y + 39, 5, W); l.poly([[x + 26, y + 14], [x + 38, y + 14], [x + 32, y + 3]], T); },
    (l, x, y) => { l.disc(x + 32, y + 34, 25, T, 22); l.fill(x, y + 34, 64, 30, W); l.fill(x + 6, y + 32, 52, 4, T); l.poly([[x + 36, y + 36], [x + 40, y + 36], [x + 56, y + 58], [x + 52, y + 60]], T); l.fill(x + 20, y + 41, 3, 12, T); l.fill(x + 28, y + 41, 3, 14, T); },
    // (a planet with its ring)
    (l, x, y) => { const over = (u: number, v: number) => (v - y - 32) * Math.cos(0.4) - (u - x - 32) * Math.sin(0.4) > 0, X = x + 32, Y = y + 32; l.disc(X, Y, 16, T); ring(l, X, Y, 29, 9, 0.4, 2.4); l.fill(x, y, 64, 64, W, (u, v) => over(u, v) && (u - X) ** 2 + (v - Y) ** 2 < 361); l.fill(x, y, 64, 64, T, (u, v) => over(u, v) && (u - X) ** 2 + (v - Y) ** 2 < 256); l.fill(x, y, 64, 64, W, (u, v) => { const p = (u - X) * Math.cos(0.4) + (v - Y) * Math.sin(0.4), q = (v - Y) * Math.cos(0.4) - (u - X) * Math.sin(0.4), k = Math.hypot(p / 24, q / 5.5); return q <= 0 && k < 1 && k > 0.62 && p * p + q * q < 256; }); },
    (l, x, y) => { l.poly([[x + 36, y + 60], [x + 14, y + 28], [x + 29, y + 28], [x + 25, y + 4], [x + 50, y + 38], [x + 34, y + 38]], T); },
    // (an eye)
    (l, x, y) => { l.poly([[x + 4, y + 32], [x + 20, y + 47], [x + 44, y + 47], [x + 60, y + 32], [x + 44, y + 17], [x + 20, y + 17]], T); l.disc(x + 32, y + 32, 11, W); l.disc(x + 32, y + 32, 6, T); },
    // (a sleeper's pod)
    (l, x, y) => { l.disc(x + 18, y + 32, 14, T); l.disc(x + 46, y + 32, 14, T); l.fill(x + 18, y + 18, 28, 28, T); l.fill(x + 14, y + 26, 34, 5, W); l.disc(x + 18, y + 34, 5, W); },
  ];
  for (const [i, d] of draw.entries()) { const l = on(i), [x, y] = at(i); l.fill(x, y, PW_C, PW_C, W); d(l, x, y); if (i % 4 === 3) yield; }
}

// How often a room of each window pattern is lit after dark, and how brightly it shows its light by day.
const pwLit = (i: number) => (i === PO.SHOP ? [1, 0.5] : i === PO.HEX || i === PO.CURTAIN ? [0.62, 0.03] : i === PO.SLIT ? [0.8, 0.1] : i === PO.DASH ? [0.85, 0.12] : i === PO.VENT ? [0.4, 0] : i === PO.OLD ? [0.58, 0.7] : i === PO.SEALED || i === PO.OLDBAY || i === PO.DOOR ? [0, 0] : i === PO.IRIS ? [1, 0.7] : [0.5, 0]);
// The colour of the sky in the glass and on the glaze (scifi-air.ts sets it with the hour).
export const PO_GLINT = { value: new THREE.Color(PO_LOOK.day[1]) };
// The painted signs' sheet (scifi-signs.ts scifiSignTexture), a plain cream pixel until the theme has it painted (scifi-theme.ts).
export const PO_SIGNS = { value: (() => { const t = new THREE.DataTexture(new Uint8Array([240, 223, 184, 255]), 1, 1); t.needsUpdate = true; return t; })() };
let pwTexture: THREE.DataArrayTexture | null = null, pwWork: ReturnType<typeof pwPaint> | null = null, pwData: Uint8Array | null = null;
// Paints the next layer of the patterns, on the road before the town. Answers whether there was one to paint.
export function pwAhead(): boolean {
  if (pwData) return false;
  const r = (pwWork ??= pwPaint()).next();
  if (r.done) pwData = r.value;
  return true;
}
function pwPatterns(): THREE.DataArrayTexture {
  if (pwTexture) return pwTexture;
  while (pwAhead());   // (what is left of them: all, for a start in the town)
  const t = new THREE.DataArrayTexture(pwData!, PW_N, PW_N, PO_LAYERS);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return pwTexture = t;
}
const pwF = (v: number) => (Number.isInteger(v) ? v + ".0" : String(v));
function pwMaterial(): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), uScifi = { value: null as THREE.Texture | null };
  mat.onBeforeCompile = (sh) => {
    uScifi.value = pwPatterns();
    Object.assign(sh.uniforms, { uScifi, uNight: NIGHT_GLOW, uGlint: PO_GLINT, uShade: PO_SHADE, uShadeK: PO_SHADE_K, uSigns: PO_SIGNS });
    const trims = PO_TRIM_COLOURS.map((h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 aAux;
varying vec2 vScifiUv; flat varying float vScifiTile; flat varying vec3 vScifiTrim, vScifiNeon; flat varying vec3 vScifiRoom; varying float vScifiFoot;
const vec3 PO_TRIMS[${trims.length}] = vec3[](${trims.join(", ")});
const vec2 PO_LIT[${PO_LAYERS}] = vec2[](${Array.from({ length: PO_LAYERS }, (_, i) => `vec2(${pwLit(i).map(pwF).join(", ")})`).join(", ")});`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vScifiUv = aAux.xy;
  vScifiFoot = max(0.0, floor(aAux.z / 1024.0)) / 15.0;   // (geom.ts footFrom)
  { int id = int(floor(aAux.z + 0.5)); if (id > 0) id = id % 1024; vScifiTile = id < 0 ? float(id) : float(id % 64);
    vScifiTrim = id < 0 ? vec3(0.0) : PO_TRIMS[(id / 64) % ${trims.length}];
    vScifiNeon = vScifiTrim;
    // (A tile past the patterns is another city's, drawn plain.)
    if (id >= 0 && id % 64 >= ${PO_LAYERS}) vScifiTile = float(${PO.HULL});
    // (A window's surround leans to its wall's colour, so that a big wall stays one colour and its outline leads.)
    if (vScifiTile > ${PO.HEX - 1}.5 && vScifiTile < ${PO.SEALED}.5) vScifiTrim = mix(vScifiTrim, vColor.rgb, 0.45);
    vScifiRoom = id < 0 ? vec3(0.0) : vec3(PO_LIT[int(vScifiTile)], dot(floor(normal * 9.0 + 0.5), vec3(7.1, 0.0, 3.7)) + vScifiTile * 1.7 + modelMatrix[3].x * 0.31 + modelMatrix[3].z * 0.17); }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
precision highp sampler2DArray;
varying vec2 vScifiUv; flat varying float vScifiTile; flat varying vec3 vScifiTrim, vScifiNeon; flat varying vec3 vScifiRoom; varying float vScifiFoot;
uniform sampler2DArray uScifi; uniform sampler2D uSigns; const vec3 PO_PAINTS[6] = vec3[](${PO_PAINTS.map((h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; }).join(", ")});
uniform float uNight; uniform vec3 uGlint, uShade; uniform float uShadeK;
const vec3 PO_ROOMS[4] = vec3[](${PO_LOOK.windows.map(scpGlsl).join(", ")}), PO_LIPS[4] = vec3[](${PO_LOOK.lips.map(scpGlsl).join(", ")}), PO_RISING = ${scpGlsl(PO_LOOK.glow)}, PO_LAMP = ${scpGlsl(PO_LOOK.lamp)};`)
      .replace("#include <color_fragment>", `
  float poWall = step(-0.5, vScifiTile), poGlass = 0.0; vec3 poGlow = vec3(0.0);   // (poGlow: light of its own that the cap on lamps' light leaves alone)
  vec4 poT = texture(uScifi, vec3(vScifiUv * 0.5, max(vScifiTile, 0.0)));
  float poFar = smoothstep(0.35, 0.9, max(length(dFdx(vScifiUv)), length(dFdy(vScifiUv))));   // (a bay of a pixel or so: its rooms go to their average)
  if (poWall > 0.5) {
    poGlass = clamp(1.0 - poT.r - poT.g - poT.a, 0.0, 1.0);
    vec2 cell = floor(vScifiUv) + vScifiRoom.z;
    float r1 = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), r2 = fract(r1 * 57.31 + 0.13);
    vec2 inb = fract(vScifiUv);
    float band = 1.0 - smoothstep(0.10, 0.16, abs(inb.x + inb.y * 0.6 - 0.35 - 0.9 * r2));
    vec3 glass = mix(${scpGlsl(PO_LOOK.glass)}, vColor.rgb * vec3(0.09, 0.12, 0.17) + uGlint * 0.01, 1.0 - uNight) * (0.75 + 0.6 * r2) + uGlint * band * 0.05 * step(0.45, r1) * (1.0 - poFar);
    diffuseColor.rgb = vColor.rgb * poT.r + vScifiTrim * poT.g + vScifiNeon * poT.a + glass * poGlass;
    poGlow += vScifiNeon * poT.a * uNight;
    // (Under the decks each old airlock keeps the paint it had, and so does each old bay's sign, and somebody is in behind one port in four.)
    float home = 1.0;
    if (vScifiTile > ${PO.OLD - 1}.5 && vScifiTile < ${PO.OLDBAY}.5) {
      vec3 paint = mix(PO_PAINTS[int(r2 * 5.99)], vColor.rgb, 0.2);
      if (vScifiTile < ${PO.OLD}.5) home = step(0.76, r1);
      else if (vScifiTile < ${PO.SEALED}.5) diffuseColor.rgb = mix(diffuseColor.rgb, paint * poT.g, step(0.1, poT.g));
      else diffuseColor.rgb = mix(diffuseColor.rgb, paint * poT.g, step(0.77, inb.y) * step(0.1, poT.g));
    }
    vec3 lamp = PO_ROOMS[r2 < 0.45 ? 0 : r2 < 0.78 ? 1 : r2 < 0.9 ? 2 : 3];
    float on = mix(step(1.0 - vScifiRoom.x, r1), vScifiRoom.x, poFar) * (vScifiRoom.x > 0.6 ? 1.5 : 0.85);
    totalEmissiveRadiance += lamp * poT.b * (uNight * on * (0.75 + 0.5 * fract(r2 * 7.0)) + (1.0 - uNight) * vScifiRoom.y * home * 0.9);
    // (After dark a lamp burns over about half of the old airlocks, and lights the plate round it, and here and there an old bay's sign still shines in its own colour.)
    if (vScifiTile > ${PO.SEALED - 1}.5 && vScifiTile < ${PO.OLDBAY}.5) {
      vec2 off = (inb - vec2(0.5, 0.80)) * vec2(4.2, 3.6); off.y *= off.y > 0.0 ? 2.4 : 0.75; float door = step(vScifiTile, ${PO.SEALED}.5), d2 = dot(off, off);
      poGlow += uNight * door * step(0.35, r1) * (diffuseColor.rgb * PO_ROOMS[1] * 1.7 * exp(-d2 * 0.7) + PO_ROOMS[1] * (1.0 - smoothstep(0.03, 0.08, d2)));
      poGlow += uNight * (1.0 - door) * step(0.6, r1) * (diffuseColor.rgb * 1.6 * step(0.77, inb.y) + diffuseColor.rgb * PO_LIPS[2] * 0.9 * smoothstep(0.1, 0.77, inb.y));
    }
    // (And the neon of its deck lights a wall's foot, each of the four levels in a colour of its own, 14 m apart from 42 m up.)
    vec3 neon = PO_LIPS[int(clamp(floor((vScifiAt.y - 40.0) / 14.0), 0.0, 3.0))];
    poGlow += (diffuseColor.rgb * mix(PO_LAMP, neon, 0.6) * 0.7 + neon * 0.03) * (uNight * vScifiFoot * vScifiFoot);
  } else {
    diffuseColor.rgb *= vColor.rgb;
    // (A shop's name painted on the old plate before it moved up: what is left of the paint shows the plate through it.)
    if (vScifiTile < -8.5) { vec3 sign = texture2D(uSigns, vScifiUv).rgb; float worn = texture(uScifi, vec3(vScifiUv * vec2(10.0, 6.0), ${PO.GRIME}.0)).r; sign = mix(sign, vec3(dot(sign, vec3(0.3, 0.6, 0.1))), 0.25); diffuseColor.rgb = mix(diffuseColor.rgb, sign * 0.78, 0.45 + 0.4 * worn) * (0.35 + 0.65 * worn); totalEmissiveRadiance += diffuseColor.rgb * PO_ROOMS[1] * 0.22 * uNight; }
    else if (vScifiTile < -7.5) { vec3 sign = texture2D(uSigns, vScifiUv).rgb; diffuseColor.rgb = sign; totalEmissiveRadiance += sign * (0.12 + 0.8 * uNight); }
    else if (vScifiTile < -6.5) totalEmissiveRadiance += diffuseColor.rgb * (0.55 + 0.75 * uNight);
    else if (vScifiTile < -5.5) totalEmissiveRadiance += diffuseColor.rgb * uNight;
    else if (vScifiTile < -4.5) totalEmissiveRadiance += uNight * PO_ROOMS[1] * 1.05;
    else if (vScifiTile < -1.5) totalEmissiveRadiance += uNight * PO_LAMP * 1.3;
  }
  // (After dark light rises from the canyon: strong at the old streets, gone 20 m over the lanes, and most on what faces down.)
  { float rise = 1.0 - smoothstep(0.0, 62.0, vScifiAt.y); poGlow += (diffuseColor.rgb * 1.3 + 0.02) * PO_RISING * (uNight * rise * rise * (0.75 - 0.45 * dot(normalize(vNormal), viewMatrix[1].xyz))); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  // (Plate: a wall seen along its length takes the sky's colour, and glass a little more of it.)
  { float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    totalEmissiveRadiance += poWall * uGlint * (edge * edge * edge * (0.10 + 0.12 * poGlass)) * (1.0 - 0.8 * uNight); }`)
      // (The air's own light in the shade: a little of its tint, and more of the wall's own colour, so that glaze stays clean there.)
      .replace("#include <opaque_fragment>", `{ vec3 sunlit = reflectedLight.directDiffuse; float dim = 1.0 - smoothstep(0.0, 0.35, max(sunlit.r, max(sunlit.g, sunlit.b)));
    // (The old layers' shade takes the sky's low edge by day.)
    float aged = (1.0 - uNight) * max(step(${PO.OLD - 1}.5, vScifiTile) * step(vScifiTile, ${PO.OLDBAY}.5), step(vScifiTile, -8.5));
    outgoingLight += (mix(uShade, dot(uShade, vec3(0.33)) * 1.3 * uGlint, 0.85 * aged) + diffuseColor.rgb * uShadeK * (1.0 + 0.8 * aged)) * dim * (1.0 - 0.6 * poGlass * (1.0 - uNight));
    // (Where lamps' pools add up after dark, paving goes no brighter than its own colour, and a wall to about half of that.)
    if (vScifiTile > -1.5) { vec3 most = diffuseColor.rgb * mix(0.55, 0.95, smoothstep(0.5, 0.9, abs(dot(normalize(vNormal), viewMatrix[1].xyz)))); outgoingLight = mix(outgoingLight, min(outgoingLight, most), uNight * (1.0 - poGlass)); }
    outgoingLight += poGlow; }
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "scifi-walls-v20";
  return mat;
}
// The city's materials: `solid` for all that stands, cut away in front of the ship, the same without the cutaway for what is nowhere
// near it (longday.ts pickBuildings), and `ground`.
const PW_FINE = 55;   // m: small parts are left out from here (geom.ts build), nearer than elsewhere, since the haze is thick and the view is full
let pwMade: { solid: THREE.Material; ground: THREE.Material } | null = null;
export function scifiMaterials(): { solid: THREE.Material; ground: THREE.Material } {
  if (pwMade) return pwMade;
  const make = (cut: boolean) => { const m = pwMaterial(); if (cut) { applyCutaway(m); applyDriverSpot(m); } applyLampLight(m); applyExactFog(m); applyScifiMist(m); if (!cut) m.defines = { DOME_FREE: "" }; return m; };
  const solid = make(true), free = make(false);
  solid.userData.free = free; free.userData.whole = solid; solid.userData.fineFar = free.userData.fineFar = PW_FINE;
  return pwMade = { solid, ground: free };
}
