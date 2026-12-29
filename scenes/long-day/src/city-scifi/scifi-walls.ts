// Overpost's one building material. A wall is a quad or polygon of a Batch whose aAux is (u, v, tile): u counts
// bays and v floors, and the tile is a pattern and a trim (scifi-tiles.ts poTile). The patterns are layers of one
// array texture, painted here in numbers at the start: the red channel is how much of the wall's own colour a
// texel shows, green how much trim, alpha how much brass, and what is left is dark glass, whose light after dark
// is in blue. So one layer serves every pair of colours, and it repeats and minifies without seams.
//
// Pieces with aAux.z below 0 are plain, and shine after dark by the tags every city's do (facade.ts): -2 a
// lamp, -5 a dim lamp, -6 in their own colour. -7 shines in its own colour by day too. -8 is a painted sign, (u, v) its place on
// the signs' sheet (poSignBoard), and -9 is one painted on the bricks long ago (poOldSign).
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
const pwWall = (k = 1): PwInk => [k, 0, 0, 0], pwTrim = (k = 1): PwInk => [0, k, 0, 0], pwBrass = (k = 1): PwInk => [0, 0, 0, k], pwGlass = (light = 1): PwInk => [0, 0, light, 0];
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
// A house number on a cream plate, its foot's middle at (x, y).
const PW_DIGITS: Record<string, string> = { 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111" };
function pwNumber(l: PwLayer, x: number, y: number, n: number) {
  const t = String(n), w = t.length * 8; l.fill(x - w / 2 - 2, y, w + 3, 14, pwTrim(1));
  [...t].forEach((d, i) => { for (let k = 0; k < 15; k++) if (PW_DIGITS[d][k] === "1") l.fill(x - w / 2 + i * 8 + (k % 3) * 2, y + 10 - Math.floor(k / 3) * 2, 2, 2, pwGlass(0)); });
}
// (It stops after each layer, for pwAhead.)
function* pwPaint(): Generator<void, Uint8Array> {
  const data = new Uint8Array(PW_N * PW_N * 4 * PO_LAYERS), R = mulberry32(0x9057);
  const L = (i: number) => new PwLayer(data, i);
  const cells = (l: PwLayer, draw: (x: number, y: number, k: number) => void) => { for (let k = 0; k < 4; k++) draw((k & 1) * PW_C, (k >> 1) * PW_C, k); };
  // Glazed tiles 16 texels square, each a little lighter or darker, under every window.
  const glaze = (l: PwLayer) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { l.fill(i * 16, j * 16, 16, 16, pwWall(0.8)); l.fill(i * 16, j * 16, 15, 15, pwWall(0.92 + 0.08 * R())); } };
  // A room seen through a window from (x, y): its light, brighter at the top, with something on the sill in some.
  const room = (l: PwLayer, x: number, y: number, w: number, h: number, k: number) => {
    l.fill(x, y, w, h, pwGlass(0.72)); l.fill(x, y + h * 0.45, w, h * 0.55, pwGlass(1));
    if (k === 1) { l.fill(x, y, w * 0.24, h, pwTrim(0.55)); l.fill(x + w * 0.78, y, w * 0.22, h, pwTrim(0.55)); }
    else if (k === 2) { l.fill(x, y + h * 0.62, w, h * 0.38, pwTrim(0.62)); }
    else if (k === 3) { l.fill(x + w * 0.35, y, w * 0.3, h * 0.16, pwBrass(0.7)); l.disc(x + w * 0.5, y + h * 0.3, w * 0.24, pwGlass(0.05)); }
  };
  L(PO.BLANK).fill(0, 0, PW_N, PW_N, pwWall()); yield;
  glaze(L(PO.GLAZE)); yield;
  const brick = (l: PwLayer, k = 1) => { for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const x = i * 16 + (j & 1) * 8; l.fill(x, j * 8, 16, 8, pwWall(0.66 * k)); l.fill(x, j * 8, 15, 7, pwWall((0.78 + 0.22 * R()) * k)); } };
  brick(L(PO.BRICK)); yield;
  { const l = L(PO.SCALE); l.fill(0, 0, PW_N, PW_N, pwWall(0.62)); for (let j = 8; j >= -1; j--) for (let i = -1; i < 9; i++) { const x = i * 16 + (j & 1) * 8 + 8; l.disc(x, j * 16 + 14, 8.4, pwWall(0.55), 15); l.disc(x, j * 16 + 15, 7.4, pwWall(0.82 + 0.18 * R()), 13.5); } yield; }
  { const l = L(PO.PAVE); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { l.fill(i * 32, j * 32, 32, 32, pwWall(0.72)); l.fill(i * 32 + 1, j * 32 + 1, 30, 30, (i + j) % 2 ? pwWall(0.98) : pwTrim(0.9)); } yield; }
  { const l = L(PO.LEAF); l.fill(0, 0, PW_N, PW_N, pwWall(0.6)); for (let i = 0; i < 150; i++) l.disc(R() * PW_N, R() * PW_N, 4 + 5 * R(), pwWall(0.55 + 0.45 * R())); yield; }
  { const l = L(PO.STRIPE); l.fill(0, 0, PW_N, PW_N, pwWall()); for (let i = 0; i < 4; i++) l.fill(i * 32, 0, 16, PW_N, pwTrim()); yield; }
  { const l = L(PO.ZIGZAG); l.fill(0, 0, PW_N, PW_N, pwWall(0.9)); l.fill(0, 0, PW_N, PW_N, pwTrim(), (x, y) => Math.abs((x % 32) - 16) / 16 > (y % 64) / 64); yield; }
  // (Slanting stripes: the wall's red, the trim, the dark blue of the glass.)
  { const l = L(PO.AIRMAIL); l.fill(0, 0, PW_N, PW_N, pwTrim()); const on = (a: number) => (x: number, y: number) => { const q = (((x + y * 0.5) % 64) + 64) % 64; return q >= a && q < a + 19; }; l.fill(0, 0, PW_N, PW_N, pwWall(), on(0)); l.fill(0, 0, PW_N, PW_N, pwGlass(0), on(32)); yield; }
  { // (Pigeonholes, two by two to a bay and floor, in the wall's colour, many of them with letters in them.)
    const l = L(PO.PIGEON); l.fill(0, 0, PW_N, PW_N, pwWall(0.95));
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      if (i === 0) yield;   // (four steps: it is the longest to paint)
      const x = i * 32 + 4, y = j * 32 + 4, k = Math.floor(R() * 4); l.fill(x - 2, y - 2, 28, 28, pwTrim()); l.fill(x + 1, y + 1, 22, 22, pwGlass(0.9)); l.fill(x + 1, y + 18, 22, 5, pwGlass(0.3));
      if (k === 1) { l.poly([[x + 3, y + 1], [x + 9, y + 1], [x + 14, y + 16], [x + 9, y + 17]], pwTrim(0.95)); l.poly([[x + 11, y + 1], [x + 17, y + 1], [x + 19, y + 13], [x + 14, y + 14]], pwBrass(0.9)); }
      else if (k === 2) for (let q = 0; q < 3; q++) l.fill(x + 3 + q, y + 1 + q * 4, 17, 3, q === 1 ? pwBrass(0.9) : pwTrim(0.95));
    }
    yield;
  }
  { const l = L(PO.PORT); glaze(l); cells(l, (x, y, k) => { l.disc(x + 32, y + 32, 23, pwTrim()); l.disc(x + 32, y + 32, 20, pwBrass()); l.disc(x + 32, y + 32, 15.5, pwGlass(1)); if (k === 1) l.fill(x + 16, y + 16, 32, 10, pwGlass(0.2), (u, v) => (u - x - 32) ** 2 + (v - y - 32) ** 2 < 230); if (k === 2) { l.fill(x + 31, y + 17, 3, 30, pwBrass(0.8)); l.fill(x + 17, y + 31, 30, 3, pwBrass(0.8)); } }); yield; }
  { const l = L(PO.SASH); glaze(l); cells(l, (x, y, k) => { l.fill(x + 15, y + 5, 34, 54, pwTrim()); l.fill(x + 11, y + 4, 42, 5, pwTrim(0.86)); room(l, x + 19, y + 10, 26, 45, k); l.fill(x + 19, y + 32, 26, 3, pwTrim(0.9)); l.fill(x + 31, y + 35, 2, 20, pwTrim(0.9)); }); yield; }
  { const l = L(PO.ARCH); glaze(l); cells(l, (x, y, k) => { l.arch(x + 12, y + 4, 40, 57, pwTrim()); l.arch(x + 17, y + 8, 30, 48, pwGlass(1)); if (k === 1) l.fill(x + 17, y + 8, 7, 34, pwTrim(0.55)); if (k === 3) l.disc(x + 32, y + 14, 7, pwGlass(0.05), 10); l.fill(x + 31, y + 8, 2, 48, pwTrim(0.9)); l.fill(x + 17, y + 36, 30, 3, pwTrim(0.9)); l.fill(x + 9, y + 3, 46, 5, pwTrim(0.82)); }); yield; }
  { const l = L(PO.RIBBON); glaze(l); cells(l, (x, y, k) => { l.fill(x, y + 14, PW_C, 36, pwTrim()); room(l, x, y + 18, 31, 28, k); room(l, x + 33, y + 18, 31, 28, 3 - k); }); yield; }
  { const l = L(PO.GRID); l.fill(0, 0, PW_N, PW_N, pwTrim()); cells(l, (x, y) => { l.fill(x, y, PW_C, 5, pwWall(0.9)); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) l.fill(x + i * 16 + 1, y + 7 + j * 14, 13, 12, pwGlass(0.7 + 0.3 * R())); }); yield; }
  { const l = L(PO.HOME); glaze(l); cells(l, (x, y, k) => { l.fill(x + 18, y + 16, 28, 38, pwTrim()); room(l, x + 21, y + 19, 22, 32, k); l.fill(x + 31, y + 19, 2, 32, pwTrim(0.9)); for (const q of [9, 47]) { l.fill(x + q, y + 16, 8, 38, pwTrim(0.6)); for (let j = 0; j < 6; j++) l.fill(x + q + 1, y + 19 + j * 6, 6, 2, pwTrim(0.35)); } l.fill(x + 14, y + 7, 36, 8, pwBrass(0.55)); if (k !== 2) for (let i = 0; i < 5; i++) l.disc(x + 18 + i * 7, y + 16 + (i & 1) * 2, 4, i & 1 ? pwTrim(0.95) : pwBrass(0.9)); }); yield; }
  { const l = L(PO.LOUVRE); l.fill(0, 0, PW_N, PW_N, pwGlass(0.5)); for (let j = 0; j < 16; j++) { l.fill(0, j * 8 + 2, PW_N, 6, pwWall(0.75)); l.fill(0, j * 8 + 5, PW_N, 3, pwWall(1)); } for (const x of [0, 64]) l.fill(x, 0, 5, PW_N, pwTrim(0.9)); yield; }
  { const l = L(PO.SLOT); glaze(l); cells(l, (x, y) => { for (const q of [4, 36]) for (const v of [8, 38]) { l.fill(x + q, y + v, 24, 14, pwBrass()); l.fill(x + q + 3, y + v + 3, 18, 6, pwGlass(1)); l.fill(x + q + 5, y + v + 16, 14, 5, pwTrim()); } }); yield; }
  { const l = L(PO.DRAWER); cells(l, (x, y) => { l.fill(x, y, PW_C, PW_C, pwGlass(0)); l.fill(x + 1, y + 3, PW_C - 2, PW_C - 4, pwWall(0.8)); l.fill(x + 3, y + 6, PW_C - 6, PW_C - 9, pwWall(1)); l.fill(x + 18, y + 34, 28, 15, pwBrass()); l.fill(x + 20, y + 36, 24, 11, pwTrim()); l.fill(x + 23, y + 41, 16, 2, pwGlass(0)); l.fill(x + 20, y + 16, 24, 6, pwBrass()); l.fill(x + 22, y + 14, 20, 3, pwGlass(0)); }); yield; }
  { const l = L(PO.OLD); brick(l); cells(l, (x, y, k) => { l.fill(x + 17, y + 12, 30, 40, pwTrim(0.7)); l.fill(x + 20, y + 15, 24, 34, k === 2 ? pwWall(0.5) : pwGlass(0.6)); l.fill(x + 20, y + 31, 24, 3, pwTrim(0.6)); l.fill(x + 14, y + 9, 36, 4, pwTrim(0.55)); }); yield; }
  { const l = L(PO.WALLED); brick(l); cells(l, (x, y, k) => { l.arch(x + 13, y, 38, 60, pwTrim(0.85)); l.arch(x + 18, y, 28, 53, pwWall(0.5)); for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) l.fill(x + 19 + i * 9 + (j & 1) * 3, y + 1 + j * 7, 8, 6, pwWall(0.6 + 0.15 * R()), (u, v) => u < x + 45 && v < y + 46); l.fill(x + 24, y + 17, 16, 7, pwTrim(0.95)); l.fill(x + 27, y + 19, 10, 2, pwGlass(0)); pwNumber(l, x + 32, y + 33, [7, 48, 3, 26][k]); }); yield; }
  { const l = L(PO.BOARDED); brick(l); cells(l, (x, y) => { l.fill(x + 3, y + 4, 58, 44, pwTrim(0.7)); l.fill(x + 6, y + 7, 52, 34, pwGlass(0.25)); l.poly([[x + 4, y + 10], [x + 8, y + 5], [x + 60, y + 36], [x + 56, y + 41]], pwBrass(0.55)); l.poly([[x + 4, y + 36], [x + 8, y + 41], [x + 60, y + 14], [x + 56, y + 9]], pwBrass(0.45)); l.fill(x + 3, y + 50, 58, 10, pwTrim(0.9)); }); yield; }
  { // (A shop's window: a bright room, a shelf of goods, a transom.)
    const l = L(PO.SHOP); l.fill(0, 0, PW_N, PW_N, pwTrim()); l.fill(4, 5, 120, 118, pwGlass(0.8)); l.fill(4, 50, 120, 73, pwGlass(1)); l.fill(4, 22, 120, 4, pwBrass(0.7));
    for (let i = 0; i < 6; i++) { const x = 9 + i * 19, h = 12 + Math.floor(R() * 24), k = i % 3; if (k === 0) l.fill(x, 26, 13, h, pwWall(0.8)); else if (k === 1) { l.disc(x + 7, 34, 8, pwBrass(0.8)); l.fill(x + 4, 41, 6, 6, pwBrass(0.6)); } else l.poly([[x, 26], [x + 14, 26], [x + 7, 26 + h]], pwTrim(0.5)); }
    for (let i = 0; i < 9; i++) l.fill(8 + i * 13, 7, 9, 4 + Math.floor(R() * 10), i & 1 ? pwWall(0.6) : pwTrim(0.45));
    l.fill(0, 92, PW_N, 4, pwTrim()); for (const x of [40, 84]) l.fill(x, 92, 3, 36, pwTrim());
    yield;
  }
  { const l = L(PO.FLAP); l.fill(0, 0, PW_N, PW_N, pwWall(0.75)); l.fill(8, 5, 112, 118, pwWall(1)); l.fill(16, 54, 96, 30, pwBrass()); l.fill(24, 62, 80, 13, pwGlass(0.6)); l.fill(24, 72, 80, 4, pwBrass(0.7)); l.fill(18, 12, 92, 32, pwWall(0.8)); l.fill(18, 94, 92, 20, pwWall(0.8)); yield; }
  { const l = L(PO.PARCEL); l.fill(0, 0, PW_N, PW_N, pwWall(0.94)); l.fill(0, 0, PW_N, 2, pwWall(0.6)); l.fill(58, 0, 9, PW_N, pwTrim(0.75)); l.fill(0, 58, PW_N, 9, pwTrim(0.75)); l.disc(62, 62, 11, pwTrim(0.95)); l.poly([[76, 78], [118, 84], [115, 110], [73, 104]], pwTrim()); for (let i = 0; i < 3; i++) l.poly([[80, 84 + i * 6], [108, 88 + i * 6], [108, 90 + i * 6], [80, 86 + i * 6]], pwGlass(0)); l.fill(10, 84, 26, 32, pwTrim()); l.fill(13, 87, 20, 26, pwBrass(0.8)); yield; }
  { const l = L(PO.POSTMARK); l.fill(0, 0, PW_N, PW_N, pwTrim()); l.disc(64, 64, 58, pwWall()); l.disc(64, 64, 51, pwTrim()); l.disc(64, 64, 37, pwWall()); l.disc(64, 64, 33, pwTrim()); for (const y of [54, 68]) l.fill(38, y, 52, 7, pwWall()); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; l.disc(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44, 4, pwWall()); } yield; }
  { const l = L(PO.CLOCK); l.fill(0, 0, PW_N, PW_N, pwBrass()); l.disc(64, 64, 56, pwTrim()); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; l.disc(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46, i % 3 ? 4 : 7, pwGlass(0)); } l.poly([[60, 58], [68, 58], [66, 104], [62, 104]], pwGlass(0)); l.poly([[58, 62], [62, 56], [94, 74], [91, 80]], pwGlass(0)); l.disc(64, 64, 7, pwBrass()); yield; }
  yield* pwIcons((i) => L(PO.ICONS + Math.floor(i / 4)), (i) => [(i & 1) * PW_C, (i >> 1 & 1) * PW_C]);
  { const l = L(PO.TEETH); l.fill(0, 0, PW_N, PW_N, pwTrim()); for (let i = 0; i < 4; i++) for (const y of [0, 64]) l.disc(i * 32 + 16, y, 9, pwGlass(0)); yield; }
  return data;
}
// The shop signs' pictures: each is trim on the wall's colour, big and plain.
function* pwIcons(on: (i: number) => PwLayer, at: (i: number) => number[]): Generator<void> {
  const T = pwTrim(), W = pwWall(), B = pwBrass(), draw: ((l: PwLayer, x: number, y: number) => void)[] = [
    (l, x, y) => { l.fill(x + 8, y + 16, 48, 32, T); l.poly([[x + 8, y + 48], [x + 56, y + 48], [x + 32, y + 27]], W); l.poly([[x + 12, y + 48], [x + 52, y + 48], [x + 32, y + 31]], T); },
    (l, x, y) => { l.disc(x + 48, y + 32, 9, T); l.disc(x + 48, y + 32, 5, W); l.fill(x + 12, y + 18, 34, 26, T); l.fill(x + 8, y + 11, 44, 5, T); l.fill(x + 20, y + 49, 4, 8, T); l.fill(x + 32, y + 49, 4, 8, T); },
    (l, x, y) => { l.fill(x + 7, y + 16, 50, 7, T); l.fill(x + 17, y + 22, 30, 28, T); l.fill(x + 17, y + 25, 30, 6, B); },
    (l, x, y) => { l.disc(x + 18, y + 32, 13, T); l.disc(x + 18, y + 32, 6, W); l.fill(x + 28, y + 29, 30, 7, T); l.fill(x + 46, y + 18, 5, 12, T); l.fill(x + 53, y + 18, 5, 12, T); },
    (l, x, y) => { l.disc(x + 28, y + 32, 20, T, 12); l.poly([[x + 42, y + 32], [x + 58, y + 46], [x + 58, y + 18]], T); l.disc(x + 17, y + 35, 3, W); },
    (l, x, y) => { l.disc(x + 32, y + 30, 25, T, 24); l.fill(x, y, 64, 30, W); l.fill(x + 30, y + 10, 4, 24, T); l.fill(x + 24, y + 8, 10, 4, T); },
    (l, x, y) => { l.poly([[x + 12, y + 8], [x + 18, y + 8], [x + 28, y + 56], [x + 23, y + 56]], T); l.poly([[x + 40, y + 8], [x + 46, y + 8], [x + 52, y + 56], [x + 47, y + 56]], T); for (let i = 0; i < 4; i++) l.fill(x + 16 + i * 3, y + 15 + i * 10, 30, 4, T); },
    (l, x, y) => { l.disc(x + 32, y + 34, 25, T, 22); l.fill(x, y + 34, 64, 30, W); l.fill(x + 6, y + 32, 52, 4, T); l.poly([[x + 36, y + 36], [x + 40, y + 36], [x + 56, y + 58], [x + 52, y + 60]], T); l.fill(x + 20, y + 41, 3, 12, T); l.fill(x + 28, y + 41, 3, 14, T); },
    (l, x, y) => { l.disc(x + 30, y + 32, 24, T); l.disc(x + 41, y + 37, 20, W); l.disc(x + 48, y + 46, 3, T); },
    (l, x, y) => { l.disc(x + 18, y + 16, 9, T); l.disc(x + 18, y + 16, 4, W); l.disc(x + 46, y + 16, 9, T); l.disc(x + 46, y + 16, 4, W); l.poly([[x + 19, y + 22], [x + 25, y + 20], [x + 48, y + 56], [x + 42, y + 56]], T); l.poly([[x + 45, y + 22], [x + 39, y + 20], [x + 16, y + 56], [x + 22, y + 56]], T); },
    (l, x, y) => { l.fill(x + 18, y + 14, 18, 42, T); l.fill(x + 18, y + 12, 36, 14, T); l.fill(x + 14, y + 7, 42, 5, B); },
    (l, x, y) => { l.fill(x + 6, y + 12, 5, 38, T); l.fill(x + 6, y + 18, 52, 12, T); l.fill(x + 53, y + 12, 5, 24, T); l.disc(x + 20, y + 35, 8, B, 5); },
  ];
  for (const [i, d] of draw.entries()) { const l = on(i), [x, y] = at(i); l.fill(x, y, PW_C, PW_C, W); d(l, x, y); if (i % 4 === 3) yield; }
}

// How often a room of each window pattern is lit after dark, and how brightly it shows its light by day.
const pwLit = (i: number) => (i === PO.SHOP ? [1, 0.5] : i === PO.PIGEON ? [0.72, 0.04] : i === PO.LOUVRE ? [0.5, 0] : i === PO.OLD ? [0.58, 0.7] : i === PO.WALLED || i === PO.BOARDED || i === PO.FLAP ? [0, 0] : [0.5, 0]);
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
varying vec2 vScifiUv; flat varying float vScifiTile; flat varying vec3 vScifiTrim; flat varying vec3 vScifiRoom; varying float vScifiFoot;
const vec3 PO_TRIMS[${trims.length}] = vec3[](${trims.join(", ")});
const vec2 PO_LIT[${PO_LAYERS}] = vec2[](${Array.from({ length: PO_LAYERS }, (_, i) => `vec2(${pwLit(i).map(pwF).join(", ")})`).join(", ")});`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vScifiUv = aAux.xy;
  vScifiFoot = max(0.0, floor(aAux.z / 1024.0)) / 15.0;   // (geom.ts footFrom)
  { int id = int(floor(aAux.z + 0.5)); if (id > 0) id = id % 1024; vScifiTile = id < 0 ? float(id) : float(id % 64);
    vScifiTrim = id < 0 ? vec3(0.0) : PO_TRIMS[(id / 64) % ${trims.length}];
    // (A tile past the patterns is another city's, drawn plain.)
    if (id >= 0 && id % 64 >= ${PO_LAYERS}) vScifiTile = float(${PO.GLAZE});
    // (A window's surround leans to its wall's colour, so that a big wall stays one colour and its outline leads.)
    if (vScifiTile > ${PO.PIGEON}.5 && vScifiTile < ${PO.WALLED}.5) vScifiTrim = mix(vScifiTrim, vColor.rgb, 0.45);
    vScifiRoom = id < 0 ? vec3(0.0) : vec3(PO_LIT[int(vScifiTile)], dot(floor(normal * 9.0 + 0.5), vec3(7.1, 0.0, 3.7)) + vScifiTile * 1.7 + modelMatrix[3].x * 0.31 + modelMatrix[3].z * 0.17); }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
precision highp sampler2DArray;
varying vec2 vScifiUv; flat varying float vScifiTile; flat varying vec3 vScifiTrim; flat varying vec3 vScifiRoom; varying float vScifiFoot;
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
    diffuseColor.rgb = vColor.rgb * poT.r + vScifiTrim * poT.g + ${scpGlsl(PO_LOOK.metal)} * poT.a + glass * poGlass;
    // (Under the decks each old door keeps the paint it had, and so does each shop's board, most windows have shutters and a box of flowers, and somebody is in behind one in four.)
    float home = 1.0;
    if (vScifiTile > ${PO.OLD - 1}.5 && vScifiTile < ${PO.BOARDED}.5) {
      vec3 paint = mix(PO_PAINTS[int(r2 * 5.99)], vColor.rgb, 0.2); vec2 q = abs(inb - vec2(0.5, 0.0));
      if (vScifiTile < ${PO.OLD}.5) {
        home = step(0.76, r1); float crisp = 1.0 - smoothstep(0.03, 0.09, max(length(dFdx(vScifiUv)), length(dFdy(vScifiUv))));   // (gone before a flower is smaller than a pixel)
        diffuseColor.rgb = mix(diffuseColor.rgb, paint * 0.9, (1.0 - 0.6 * poFar) * step(0.262, q.x) * step(q.x, 0.40) * step(0.19, inb.y) * step(inb.y, 0.81) * step(0.55, fract(r2 * 13.0)));
        vec2 leaf = floor(inb * vec2(13.0, 15.0)); float bud = fract(sin(dot(leaf + cell, vec2(41.3, 17.7))) * 9341.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(${scpGlsl(PO_LOOK.grown)}, mix(${scpGlsl(PO_LOOK.accentA)}, ${scpGlsl(PO_LOOK.accentB)}, step(0.5, fract(r1 * 7.0))), mix(0.3, step(0.6, bud), crisp)), step(q.x, 0.27) * step(0.085, inb.y) * step(inb.y, 0.215) * step(0.45, fract(r1 * 29.0)));
      } else if (vScifiTile < ${PO.WALLED}.5) {
        float in1 = step(q.x, 0.22) * max(step(inb.y, 0.61), step(length(vec2(q.x, inb.y - 0.61)), 0.22)); diffuseColor.rgb += (paint * 1.35 - vColor.rgb) * poT.r * in1;
      } else diffuseColor.rgb = mix(diffuseColor.rgb, paint * poT.g, step(0.77, inb.y) * step(0.1, poT.g));
    }
    vec3 lamp = PO_ROOMS[r2 < 0.45 ? 0 : r2 < 0.78 ? 1 : r2 < 0.9 ? 2 : 3];
    float on = mix(step(1.0 - vScifiRoom.x, r1), vScifiRoom.x, poFar) * (vScifiRoom.x > 0.6 ? 1.5 : 0.85);
    totalEmissiveRadiance += lamp * poT.b * (uNight * on * (0.75 + 0.5 * fract(r2 * 7.0)) + (1.0 - uNight) * vScifiRoom.y * home * 0.9);
    // (After dark a lamp burns over about half of the old doors, and lights the bricks round it, and here and there an old shop's board is still lit.)
    if (vScifiTile > ${PO.WALLED - 1}.5 && vScifiTile < ${PO.BOARDED}.5) {
      vec2 off = (inb - vec2(0.5, 0.80)) * vec2(4.2, 3.6); off.y *= off.y > 0.0 ? 2.4 : 0.75; float door = step(vScifiTile, ${PO.WALLED}.5), d2 = dot(off, off);
      poGlow += uNight * door * step(0.35, r1) * (diffuseColor.rgb * PO_ROOMS[1] * 1.7 * exp(-d2 * 0.7) + PO_ROOMS[1] * (1.0 - smoothstep(0.03, 0.08, d2)));
      poGlow += uNight * (1.0 - door) * step(0.6, r1) * (poT.g * PO_LIPS[2] * step(0.77, inb.y) + diffuseColor.rgb * PO_LIPS[2] * 0.9 * smoothstep(0.1, 0.77, inb.y));
    }
    // (And the neon of its deck lights a wall's foot, each of the four levels in a colour of its own, 14 m apart from 42 m up.)
    vec3 neon = PO_LIPS[int(clamp(floor((vScifiAt.y - 40.0) / 14.0), 0.0, 3.0))];
    poGlow += (diffuseColor.rgb * mix(PO_LAMP, neon, 0.6) * 0.7 + neon * 0.03) * (uNight * vScifiFoot * vScifiFoot);
  } else {
    diffuseColor.rgb *= vColor.rgb;
    // (A shop's name painted on the bricks in 1903, before it moved up: what is left of the paint shows the brick through it.)
    if (vScifiTile < -8.5) { vec3 sign = texture2D(uSigns, vScifiUv).rgb; float worn = texture(uScifi, vec3(vScifiUv * vec2(10.0, 6.0), ${PO.BRICK}.0)).r; sign = mix(sign, vec3(dot(sign, vec3(0.3, 0.6, 0.1))), 0.25); diffuseColor.rgb = mix(diffuseColor.rgb, sign * 0.78, 0.45 + 0.4 * worn) * (0.35 + 0.65 * worn); totalEmissiveRadiance += diffuseColor.rgb * PO_ROOMS[1] * 0.22 * uNight; }
    else if (vScifiTile < -7.5) { vec3 sign = texture2D(uSigns, vScifiUv).rgb; diffuseColor.rgb = sign; totalEmissiveRadiance += sign * (0.12 + 0.8 * uNight); }
    else if (vScifiTile < -6.5) totalEmissiveRadiance += diffuseColor.rgb * (0.55 + 0.75 * uNight);
    else if (vScifiTile < -5.5) totalEmissiveRadiance += diffuseColor.rgb * uNight;
    else if (vScifiTile < -4.5) totalEmissiveRadiance += uNight * PO_ROOMS[1] * 1.05;
    else if (vScifiTile < -1.5) totalEmissiveRadiance += uNight * PO_LAMP * 1.3;
  }
  // (After dark light rises from the canyon: strong at the old streets, gone 20 m over the lanes, and most on what faces down.)
  { float rise = 1.0 - smoothstep(0.0, 62.0, vScifiAt.y); poGlow += (diffuseColor.rgb * 1.3 + 0.02) * PO_RISING * (uNight * rise * rise * (0.75 - 0.45 * dot(normalize(vNormal), viewMatrix[1].xyz))); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  // (Glaze: a wall seen along its length takes the sky's colour, and glass a little more of it.)
  { float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    totalEmissiveRadiance += poWall * uGlint * (edge * edge * edge * (0.10 + 0.12 * poGlass)) * (1.0 - 0.8 * uNight); }`)
      // (The air's own light in the shade: a little of its tint, and more of the wall's own colour, so that glaze stays clean there.)
      .replace("#include <opaque_fragment>", `{ vec3 sunlit = reflectedLight.directDiffuse; float dim = 1.0 - smoothstep(0.0, 0.35, max(sunlit.r, max(sunlit.g, sunlit.b)));
    // (The old layers' shade takes the sky's low edge by day.)
    float aged = (1.0 - uNight) * max(step(${PO.OLD - 1}.5, vScifiTile) * step(vScifiTile, ${PO.BOARDED}.5), step(vScifiTile, -8.5));
    outgoingLight += (mix(uShade, dot(uShade, vec3(0.33)) * 1.3 * uGlint, 0.85 * aged) + diffuseColor.rgb * uShadeK * (1.0 + 0.8 * aged)) * dim * (1.0 - 0.6 * poGlass * (1.0 - uNight));
    // (Where lamps' pools add up after dark, paving goes no brighter than its own colour, and a wall to about half of that.)
    if (vScifiTile > -1.5) { vec3 most = diffuseColor.rgb * mix(0.55, 0.95, smoothstep(0.5, 0.9, abs(dot(normalize(vNormal), viewMatrix[1].xyz)))); outgoingLight = mix(outgoingLight, min(outgoingLight, most), uNight * (1.0 - poGlass)); }
    outgoingLight += poGlow; }
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "scifi-walls-v19";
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
