// Overpost's shops and offices: what sells things and what shuffles paper. Each building is shaped like the thing it deals in, and
// posFront draws fifteen shop fronts, one for each kind of trade, that stand along the foot of all of them.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import type { PO_ICON } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBand, poBeam, poBlock, poDark, poDisc, poFine, poFrame, poGon, poGrow, poIcon, poLedge, poLid, poLit, poMix, poMove, poOn, poPanel, poRect, poRound, poScale, poSignBoard, poStar, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAwning, poBush, poClock, poCowl, poEntrance, poFlag, poFlapDoor, poGable, poHip, poHoop, poLot, poParcel, poRoundel, poSkylight, poTank, poTeeth, poVault } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";
import { plHammer, plPuff, plSlide, plSwing } from "../../../src/city-scifi/moving.ts";

const POS_BALL: [number, number][] = [[0, 0], [0.76, 0.15], [1, 0.5], [0.76, 0.85], [0, 1]];
const POS_LID = 0xcdb890, POS_SHOP = poTile(PO.SHOP, PO_TRIM.cream), posMod = (i: number, n: number) => ((i % n) + n) % n;

// ---- shapes the kit has no piece for ----
// A profile of [x, y] corners (convex) pushed from z0 to z1: its two faces in c with `tile`, its edges in `edge`.
function posPrism(s: Batch, pts: readonly (readonly [number, number])[], z0: number, z1: number, c: number, tile: number, edge: number, edgeTile: number = PO.GLAZE) {
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const P = area < 0 ? [...pts].reverse() : pts, Q = [...P].reverse(), uv = (p: readonly [number, number]) => [p[0] / PO_BAY + 50, p[1] / PO_FLOOR];
  s.poly(P.map((p) => [p[0], p[1], z1]), P.map(uv), c, tile); s.poly(Q.map((p) => [p[0], p[1], z0]), Q.map(uv), c, tile);
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / PO_FLOOR)), u = Math.max(1, Math.round((z1 - z0) / PO_BAY));
    s.poly([[a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]], [[0, 0], [u, 0], [u, l], [0, l]], edge, edgeTile);
  }
}
// A round box or barrel lying along x: r in radius, w long, its middle at (x, y, z).
const posRoll = (s: Batch, x: number, y: number, z: number, r: number, w: number, c: number, seg = 10) => s.cyl(x, y, z, r, w, c, seg, 0, Math.PI / 2);
// A ladder from a to b, w wide.
function posLadder(s: Batch, a: PoP3, b: PoP3, w: number, c: number) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.75));
  for (const k of [-0.5, 0.5]) poBeam(s, [a[0] + k * w, a[1], a[2]], [b[0] + k * w, b[1], b[2]], 0.13, c);
  poFine(s, () => { for (let i = 1; i < n; i++) { const q = i / n; s.boxFaces(0b010100, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, w, 0.1, 0.1, c); } });
}
// An open umbrella, r across to its ribs, its stick's foot at (x, y, z) and h long, in two colours.
function posUmbrella(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, c2: number, stick = 0.3) {
  poBeam(s, [x, y, z], [x, y + h + r * 0.12, z], stick, PO_C.brass);
  const O = poGon(8, r, x, z), M = poGon(8, r * 0.66, x, z), T = poGon(8, 0.1, x, z), y0 = y + h - r * 0.5;
  for (let i = 0; i < 8; i++) { const q = i % 2 ? c2 : c; poWalls(s, O, M, y0, y0 + r * 0.32, q, PO.BLANK, 9, 9, [i]); poWalls(s, M, T, y0 + r * 0.32, y0 + r * 0.5, q, PO.BLANK, 9, 9, [i]); }
  poLid(s, O, y0 - 0.01, poDark(c, 0.45), true);
}
// Steam that hangs over a cup: three soft balls of it, each smaller than the one below, up to h m from (x, y, z).
function posSteam(s: Batch, x: number, y: number, z: number, h: number, r: number) { for (let i = 0; i < 3; i++) s.ico(x + (i % 2 - 0.5) * r * 1.4, y + h * (0.14 + i * 0.33), z, r * (2 - i * 0.45), 0xfff6e4, 0.85, i); }
// Steam that keeps coming: three puffs, one after another, that climb h m from (x, y, z).
function posPuffs(s: Batch, x: number, y: number, z: number, h: number, r: number, phase: number) { for (let i = 0; i < 3; i++) plPuff(s, [h * 0.15, h, 0], 7, () => s.ico(x, y, z, r, 0xfff6e4, 0.9, i), (phase + i / 3) % 1); }
// A top hat r across its brim, its brim at y.
function posTopHat(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, band: number, seg = 12) {
  const B = poGon(seg, r, x, z), C = poGon(seg, r * 0.6, x, z), T = poGon(seg, r * 0.7, x, z), q = r * 0.09, C1 = poScale(C, 1.04);
  poWalls(s, B, B, y, y + q, poDark(c, 1.2), PO.BLANK); poLid(s, B, y + q, c); poLid(s, B, y, poDark(c, 0.6), true);
  poLit(s, "own", () => poWalls(s, C1, C1, y + q, y + q + h * 0.24, band, -1)); poLid(s, C1, y + q + h * 0.24, band); poWalls(s, C, T, y + q, y + q + h, c, PO.BLANK); poLid(s, T, y + q + h, poDark(c, 1.35));
}
// What a shop calls itself: its painted sign (scifi-signs.ts), w across, on a board that stands o m off the wall.
function posName(s: Batch, x: number, y: number, w: number, name: string, o = 0.3) { s.boxOpen(5, x, y + w * 3 / 16, o / 2, w + 0.2, w * 3 / 8 + 0.2, o, PO_C.cream); poSignBoard(s, x, y, w, name, o + 0.03); }

// ---- the shop fronts ----
// A shop front of kind k (posMod 15), about w wide and 4 high, its foot at (x, y) in a wall's frame. Each has the shape of what it sells:
//   0 a dinner jacket (the robot tailor)    1 a door up a ladder (ladders)       2 crates under a moon (the off-world grocer)   3 a bell jar with a tree in it (the nursery)
//   4 a shop upside down (gravity)          5 a wall of front doors (doors)      6 lamps like planets (lamps)                    7 a box in a box in a box (boxes)
//   8 a drum and flying shirts (laundry)    9 a teacup with a window (the café)  10 an armchair (furniture)                      11 slots under a locked tin (SOUP™)
//   12 a door under a hat (hats)            13 a strongroom door ajar (savings)  14 a brass barrel over the door (lasers)
export function posFront(s: Batch, x: number, y: number, w: number, k: number, c: number, c2: number) {
  const a = w / 2, h = 4, cream = PO_C.cream, box = (px: number, py: number, pz: number, bw: number, bh: number, bd: number, bc: number) => s.boxOpen(5, px, py, pz, bw, bh, bd, bc);
  const door = (at: number, dc: number, up = 0, z = 0.22) => poAt(s, at, up, z, 0, () => poFlapDoor(s, 0, 0, 1.05, 2.25, dc, cream)), win = (at: number, y0: number, ww: number, hh: number, o = 0.07, wc = c) => poPanel(s, at, y0, ww, hh, wc, POS_SHOP, o, Math.max(1, Math.round(ww / 1.6)), 2);
  const T: ((s: Batch) => void)[] = [
    () => {
      const d = PO_C.ink, l = poMix(d, 0xffffff, 0.22), V: [number, number][] = [[0, 0.5], [a * 0.52, h], [-a * 0.52, h]];
      box(0, h / 2, 0.18, w, h, 0.36, d); s.poly(V.map((p) => [p[0], p[1], 0.4]), V.map((p) => [p[0] / a * 1.6 + 1, p[1] / h * 2]), cream, POS_SHOP);
      s.poly([[0, 0.5, 0.52], [-a * 0.52, h, 0.52], [-a * 0.86, h * 0.72, 0.52], [-a * 0.6, h * 0.6, 0.52]], null, l); s.poly([[0, 0.5, 0.52], [a * 0.6, h * 0.6, 0.52], [a * 0.86, h * 0.72, 0.52], [a * 0.52, h, 0.52]], null, l);
      poLit(s, "own", () => { for (const q of [-1, 1]) { const B = [[0, h - 0.35, 0.75], [q * 1.25, h - 1.05, 0.75], [q * 1.25, h + 0.35, 0.75]]; s.poly(q > 0 ? B : B.reverse(), null, PO_C.red); } });
      box(0, h - 0.35, 0.5, 0.5, 0.6, 0.7, poDark(PO_C.red, 0.75)); s.poly([[-a * 0.8, 1.9, 0.42], [-a * 0.45, 1.9, 0.42], [-a * 0.5, 2.5, 0.42], [-a * 0.7, 2.3, 0.42]], null, PO_C.saffron);
      door(a * 0.68, PO_C.red, 0, 0.4); posName(s, -Math.min(a * 0.52, a - 1.09), 0.95, 1.9, "tailor", 0.56); for (const q of [0.3, 0.75]) poDisc(s, 0.12, q, 0.17, PO_C.brass, -1, 0.42, 6);
    },
    () => {
      box(0, h / 2, 0.12, w, h, 0.24, c); win(-a * 0.42, 0.7, w * 0.48, 2.3, 0.28); door(a * 0.5, c2, 2.7, 0.26); box(a * 0.5, 2.6, 0.5, 1.8, 0.2, 1, cream);
      posLadder(s, [a * 0.5, 0, 1.39], [a * 0.5, 2.7, 0.99], 0.8, PO_C.saffron); posLadder(s, [-a * 0.75, 0, 1.4], [-a * 0.55, 7.6, 0.4], 0.85, PO_C.red); posLadder(s, [-a * 0.2, 0, 1.2], [-a * 0.32, 4.9, 0.4], 0.75, PO_C.kraft); posName(s, -a * 0.3, h - 1.0, 2.7, "ladders", 0.38);
    },
    () => {
      win(-0.6, 0.4, w - 1.5, 2.5); door(a - 0.65, c2); poAwning(s, 0, 3.4, w, 1.4, PO_C.green, PO_TRIM.cream, true);
      for (let i = 0; i < 3; i++) { const at = -a + 0.65 + i * 1.15; if (at > a - 1.8) break; s.boxR(at, 0.62, 0.85, 1.05, 0.5, 0.9, PO_C.kraft, 0.35, 0, 0); for (const q of [0]) s.ico(at + q, 1.0, 0.85, 0.48, [PO_C.plum, PO_C.saffron, PO_C.mint][i], 1, i + q); }
      poLit(s, "own", () => s.lathe("posMoon", POS_BALL, -a * 0.25, 3.5, 0.75, 1.15, 2.3, 0xffe49a, 9)); for (const [u, v, r] of [[-0.3, 1.45, 0.24], [0.35, 1.0, 0.18], [0.15, 1.75, 0.15]]) poDisc(s, -a * 0.25 + u, 3.5 + v, r, 0xd0a04a, -1, 1.86, 6); posName(s, a * 0.58, 3.65, 2.1, "grocer", 0.6);
    },
    () => {
      const r = a * 0.88, H = 4.6, G = poGon(8, r * 1.08, 0, 0.25, 0, r * 0.52); poLit(s, "dim", () => poPanel(s, 0, 0, w, h + 0.4, 0xb9dcc0, -1, 0.08)); poWalls(s, G, G, 0, 0.6, c, PO.BLANK, 9, 9, [6, 7, 0, 1, 2]); poLid(s, G, 0.6, 0x6a4a34);
      for (let i = 0; i < 5; i++) { const g = i / 4 * Math.PI, X = Math.cos(g), Z = Math.sin(g) * 0.42; s.skin([[X * r, 0.6, 0.25 + Z * r], [X * r, H * 0.62, 0.25 + Z * r], [X * r * 0.72, H * 0.88, 0.25 + Z * r * 0.72], [0, H, 0.25]], () => 0.09, () => cream, 3); }
      poBeam(s, [0, 0.6, 0.7], [0, 2.2, 0.7], 0.28, 0x7a5a40); s.ico(0, 2.6, 0.75, 1.05, PO_C.leaf, 1); s.ico(0.35, 3.35, 0.7, 0.65, poMix(PO_C.leaf, 0xffffff, 0.2), 1, 1); s.ico(0, H + 0.2, 0.25, 0.32, PO_C.brass); poAt(s, 0, 0.02, 0.27 + r * 0.52 * Math.cos(Math.PI / 8), 0, () => posName(s, 0, 0.05, 1.7, "belljar", 0.2));
    },
    () => {
      box(0, h / 2, 0.12, w + 0.06, h, 0.24, c); win(-0.6, 1.35, w - 1.8, 2.3, 0.28); door(a - 0.75, c2, h - 2.3);
      for (const f of [0, 1]) { const P = [[-a, 0.75, 0.25], [a, 0.75, 0.25], [a, 1.5, 1.45], [-a, 1.5, 1.45]], U = [[0, 0], [5, 0], [5, 1], [0, 1]]; s.poly(f ? [...P].reverse() : P, f ? null : U, f ? poDark(c2, 1) : c2, f ? -1 : poTile(PO.STRIPE, PO_TRIM.cream)); }
      s.poly([[-a, 1.5, 1.46], [a, 1.5, 1.46], [a, 1.85, 1.46], [-a, 1.85, 1.46]], [[0, 0], [5, 0], [5, 0.3], [0, 0.3]], c2, poTile(PO.STRIPE, PO_TRIM.cream));
      // (Its sign's picture is upside down too, and a chair stands on the underside of its cornice.)
      box(0, 0.365, 0.2, w, 0.78, 0.4, c2); posName(s, 0.7, 0.05, 1.8, "gravity", 0.45); s.poly([[-1.75, -0.05, 0.42], [-0.85, -0.05, 0.42], [-0.85, 0.85, 0.42], [-1.75, 0.85, 0.42]], [[1, 1], [0, 1], [0, 0], [1, 0]], c2, poTile(PO.ICONS, PO_TRIM.cream));
      box(0, h + 0.2, 0.7, w + 0.4, 0.3, 1.4, cream); s.box(-a * 0.5, h - 0.65, 0.95, 0.8, 0.12, 0.7, PO_C.kraft); s.box(-a * 0.5 - 0.35, h - 1.1, 0.95, 0.1, 0.8, 0.7, PO_C.kraft); for (const q of [-0.3, 0.3]) s.boxFaces(0b110011, -a * 0.5 + q, h - 0.3, 1.15, 0.09, 0.6, 0.09, PO_C.kraft);
    },
    () => {
      box(0, h / 2 + 0.2, 0.1, w, h + 0.4, 0.2, c); const n = 3, q = w / n, C = [PO_C.red, PO_C.saffron, PO_C.teal, PO_C.plum, PO_C.apricot, PO_C.mint];
      for (let i = 0; i < 6; i++) { const at = -a + (i % 3 + 0.5) * q, up = i > 2 ? 2.35 : 0.12, H = i > 2 ? 1.85 : 2.1, W = q * (0.62 + 0.14 * posMod(i * 7, 3) / 2); box(at, up + H / 2, 0.24, Math.min(W + 0.24, q - 0.08), H + 0.2, 0.3, cream); poPanel(s, at, up, W, H, C[posMod(i * 5 + 1, 6)], i % 2 ? poTile(PO.FLAP, PO_TRIM.cream) : -1, 0.43); poDisc(s, at + W * 0.32, up + H * 0.46, 0.11, PO_C.brass, -1, 0.5, 6); }
      box(0, 2.3, 0.45, w + 0.06, 0.12, 0.9, PO_C.brass); box(0, h + 0.6, 0.3, w + 0.3, 0.4, 0.6, c2);
    },
    () => {
      box(0, h / 2, 0.1, w, h, 0.2, PO_C.ink); win(-0.6, 0.6, w - 1.9, 1.6, 0.24, PO_C.ink); door(a - 0.7, c2); poBeam(s, [-a, h + 0.1, 0.9], [a, h + 0.1, 0.9], 0.18, PO_C.brass);
      const P = [[-0.78, 0.85, 0.5, 0xf2b632], [-0.32, 1.6, 0.74, 0xe88a4a], [0.12, 0.7, 0.36, 0xe4572e], [0.42, 1.25, 0.5, 0xa8d8c0], [0.82, 0.75, 0.4, 0xffe9b0]];
      for (const [u, d, r, q] of P) { poBeam(s, [u * a, h + 0.1, 0.9], [u * a, h - d + r * 0.8, 0.9], 0.07, PO_C.brass); poLit(s, "always", () => s.lathe("posMoon", POS_BALL, u * a, h - d - r, 0.9, r, 2 * r, q, 6)); }
      const S = poGon(10, 1.25, -0.32 * a, 0.9); poLid(s, S, h - 1.5, cream); poLid(s, S, h - 1.54, PO_C.apricot, true);
    },
    () => {
      const K = [0xb9824e, 0xe4572e, 0xf2b632]; for (let i = 0; i < 3; i++) { const q = 1 - i * 0.25; poFrame(s, 0, h * (1 - q) * 0.36, w * q - 0.5, h * q, 0.25, 1.3 - i * 0.4, K[i], i > 0); poPanel(s, 0, h * (1 - q) * 0.36, w * q - 0.5, h * q, poDark(K[i], 0.55), -1, 0.08 + i * 0.03); }
      win(0, h * 0.2, w * 0.4, h * 0.42, 0.18, PO_C.ink); const e = 1.3, A = a, flap = (P: number[][]) => { s.poly(P, null, 0xd8a468); s.poly([...P].reverse(), null, 0x9a6a3c); };
      flap([[-A, h + 0.2, e], [A, h + 0.2, e], [A * 0.9, h + 1.7, e - 0.5], [-A * 0.9, h + 1.7, e - 0.5]]); for (const k of [-1, 1]) flap([[k * A, 0.1, e], [k * A, h + 0.2, e], [k * (A + 0.8), h - 0.2, e - 0.3], [k * (A + 0.8), 0.5, e - 0.3]]);
      poAt(s, 0, h + 0.75, 1.12, 0, () => { poPanel(s, -a * 0.45, -0.4, 1.3, 0.8, 0xfff0d0, -1, 0.1); poPanel(s, a * 0.4, -0.45, 0.9, 0.9, PO_C.red, -1, 0.13); });
    },
    () => {
      const at = -a * 0.22, r = Math.min(1.5, a * 0.66); box(0, h / 2, 0.12, w, h, 0.24, cream); poPanel(s, 0, 0, w, 0.5, PO_C.teal, -1, 0.26); poDisc(s, at, 1.95, r, PO_C.teal, POS_SHOP, 0.28); poHoop(s, at, 1.95, r, 0.3, 0.55, PO_C.teal, 12); door(a - 0.65, c2, 0, 0.3);
      const S: [number, number][] = [[-0.38, -0.7], [0.38, -0.7], [0.36, 0.1], [0.75, -0.12], [0.95, 0.25], [0.4, 0.7], [-0.4, 0.7], [-0.95, 0.25], [-0.75, -0.12], [-0.36, 0.1]];
      const F: [number, number, number, number, number][] = [[-0.7, 3.7, 0.9, 0.4, PO_C.red], [0.1, 4.7, 1.1, -0.35, PO_C.saffron], [-0.5, 5.9, 0.95, 0.25, PO_C.teal], [0.45, 6.8, 0.8, -0.5, 0xfff6e4]];
      for (const [u, v, k0, g, q] of F) { const P = S.map(([p, t]) => [(p * Math.cos(g) - t * Math.sin(g)) * k0, (p * Math.sin(g) + t * Math.cos(g)) * k0] as [number, number]); poStar(s, u * a, v, P, q, 0.8 + v * 0.04); poStar(s, u * a, v, [...P].reverse(), poDark(q, 0.7), 0.78 + v * 0.04); }
      box(0, 0.13, 0.8, w * 0.7, 0.24, 1.1, PO_C.iron);
    },
    () => {
      const O = poGon(10, a * 0.5, -a * 0.16, 0.2, 0, a * 0.3), M = poGon(10, a * 0.78, -a * 0.16, 0.2, 0, a * 0.46), t = 3.3, K = [8, 9, 0, 1, 2]; box(0, h / 2 + 0.3, 0.1, w, h + 0.6, 0.2, c); poWalls(s, O, M, 0.35, 1.2, cream, PO.BLANK, 9, 9, K); poWalls(s, M, poScale(M, 1.08), 1.2, t - 0.5, cream, POS_SHOP, 0.8, 0.9, K); poWalls(s, poScale(M, 1.12), poScale(M, 1.12), t - 0.5, t, c2, PO.BLANK, 9, 9, K); poLid(s, poScale(M, 1.12), t, 0x8a4a28);
      poWalls(s, poGon(10, a * 0.95, 0, 0.1, 0, a * 0.55), poGon(10, a * 0.95, 0, 0.1, 0, a * 0.55), 0, 0.3, c2, PO.BLANK, 9, 9, K); poLid(s, poGon(10, a * 0.95, 0, 0.1, 0, a * 0.55), 0.3, c2); poHoop(s, a * 0.76, 2.0, 0.5, 0.25, 0.7, cream, 9);
      posSteam(s, -a * 0.4, t, 1.1, 2.3, 0.24); posSteam(s, -a * 0.05, t, 1.1, 2.6, 0.24); posName(s, Math.min(a * 0.5, a - 1.16), 3.5, 2, "lounge", 0.3);
    },
    () => {
      box(0, h * 0.62, 0.3, w * 0.86, h * 1.1, 0.6, c); posRoll(s, 0, h * 1.17, 0.35, 0.62, w * 0.86 + 0.05, c, 9); win(0, 1.6, w * 0.6, 2.2, 0.62, c); box(0, 0.8, 0.73, w * 0.7, 1.4, 1.46, poDark(c, 0.8)); s.box(0, 1.6, 0.8, w * 0.66, 0.35, 1.6, poMix(c, 0xffffff, 0.2));
      for (const q of [-1, 1]) { box(q * a * 0.82, 1.0, 0.75, 0.75, 1.9, 1.5, c); s.cyl(q * a * 0.82, 2.0, 0.78, 0.52, 1.6, poMix(c, 0xffffff, 0.12), 9, Math.PI / 2); poDisc(s, q * a * 0.82, 2.0, 0.34, c2, -1, 1.6, 8); poDisc(s, q * a * 0.32, h * 1.17, 0.16, c2, -1, 0.99, 6); }
      poPanel(s, 0, 0.1, 1.3, 1.15, PO_C.cream, poTile(PO.FLAP, PO_TRIM.cream), 1.53);
    },
    () => {
      box(0, h / 2, 0.15, w, h, 0.3, PO_C.wax); poPanel(s, 0, 1.0, w - 0.5, 1.9, PO_C.wax, poTile(PO.SLOT, PO_TRIM.cream), 0.33, Math.round(w / 1.6), 1); box(0, 0.85, 0.6, w + 0.06, 0.16, 1.2, PO_C.brass); box(0, h - 0.7, 0.8, w + 0.2, 0.28, 1.6, cream);
      const G = poGon(10, 1.05, 0, 0.85), g1 = poGrow(G, 0.12), y0 = h - 0.55; poWalls(s, G, G, y0, y0 + 2.5, cream, PO.BLANK); poWalls(s, poGrow(G, 0.03), poGrow(G, 0.03), y0 + 0.45, y0 + 2.0, PO_C.red, PO.BLANK); poLid(s, g1, y0 + 2.6, 0xd8c8a0); poWalls(s, g1, g1, y0 + 2.35, y0 + 2.6, 0xc8b48c, PO.BLANK);
      poAt(s, 0, y0 + 1.2, 1.95, 0, () => { box(0, -0.3, 0.1, 0.95, 0.75, 0.3, PO_C.brass); poHoop(s, 0, 0.12, 0.26, 0.13, 0.2, PO_C.iron, 8); poPanel(s, 0, -0.5, 0.16, 0.4, PO_C.dark, -1, 0.27); });
    },
    () => {
      box(0, 1.54, 0.1, w, 3.08, 0.2, c); win(-a * 0.55, 0.6, w * 0.36, 2.1, 0.24); win(a * 0.55, 0.6, w * 0.36, 2.1, 0.24); door(0, c2); poAt(s, 0, 3.05, 0.35, 0, () => posTopHat(s, 0, 0, 0, a * 0.98, 2.45, 0x3a2a3c, PO_C.red, 10));
      poBeam(s, [a * 0.55, 3.6, 0.7], [a * 0.95, 6.1, 0.9], 0.26, PO_C.saffron);
    },
    () => {
      const r = Math.min(1.5, a * 0.68); box(0, h / 2, 0.2, w, h, 0.4, PO_C.ink); for (const q of [-1, 1]) box(q * (a - 0.3), h / 2, 0.4, 0.5, h - 0.04, 0.8, cream); box(0, h + 0.2, 0.45, w + 0.4, 0.5, 0.9, cream);
      poLit(s, "lamp", () => poDisc(s, -0.2, 1.8, r, 0xf6d890, -1, 0.42)); poHoop(s, -0.2, 1.8, r, 0.26, 0.62, PO_C.brass, 12);
      poAt(s, -0.2 + r, 1.8, 0.65, -0.95, () => { poDisc(s, -r, 0, r, 0xb9a070, -1, 0.27); poHoop(s, -r, 0, r * 0.97, 0.08, 0.3, PO_C.brass, 12); for (let i = 0; i < 3; i++) s.boxR(-r, 0, 0.42, r * 1.3, 0.14, 0.14, PO_C.red, 0, 0, i / 3 * Math.PI); }); poPanel(s, 0, 0, 1.6, 0.25, cream, -1, 0.7);
    },
    () => {
      box(0, h / 2, 0.12, w, h, 0.24, PO_C.ink); win(-0.6, 1.05, w - 1.9, 2, 0.28, PO_C.red); door(a - 0.7, PO_C.red); posName(s, -0.7, 0.05, 2.3, "lasers", 0.4); const Q = [[-0.95, 3.5], [-0.9, 3.52], [-0.5, 3.8], [-0.3, 3.95], [0.35, 4.4], [0.4, 4.42], [0.85, 4.75], [0.95, 4.82], [1.02, 4.86]];
      s.skin(Q.map(([u, v]) => [u * a, v, 0.95]), (i) => [0.05, 0.75, 0.8, 0.55, 0.5, 0.72, 0.5, 0.95, 0.8][i], (i) => (i === 4 || i === 6 ? PO_C.red : i < 2 ? PO_C.brass : 0xd8ae52), 7);
      for (const u of [-0.55, 0.25]) box(u * a, 3.45, 0.7, 0.4, 0.9, 0.9, PO_C.iron); poLit(s, "always", () => { s.ico(1.03 * a, 4.88, 0.95, 0.62, 0xffe49a); poAt(s, a * 1.05, 5.0, 1.25, 0, () => poStar(s, 0, 0, Array.from({ length: 12 }, (_, i) => { const g = i / 12 * Math.PI * 2, r = i % 2 ? 0.4 : 1.15; return [Math.cos(g) * r, Math.sin(g) * r] as [number, number]; }), 0xfff0b0)); });
    },
  ];
  poAt(s, x, y, 0, 0, () => T[posMod(k, 15)](s));
}
// Fronts along a wall from x0 to x1, each about 5.4 m wide, that leave the delivery door at `door` clear. The first is of kind k0 and each
// next one five on, so that neighbours never look alike.
function posRow(s: Batch, x0: number, x1: number, door: number | null, k0: number, c: number, c2: number) {
  let i = 0; const run = (a: number, b: number) => { const n = Math.max(1, Math.round((b - a) / 5.4)), w = (b - a) / n; poPanel(s, (a + b) / 2, 0.5, b - a - 0.8, 2.9, i % 2 ? c : c2, POS_SHOP, 0.04, Math.max(1, Math.round((b - a) / 1.8)), 2); poFine(s, () => { for (let q = 0; q < n; q++, i++) posFront(s, a + (q + 0.5) * w, 0, Math.min(5.4, w - 0.7), k0 + i * 4, i % 2 ? c : c2, i % 2 ? c2 : c); }); };
  if (door === null) run(x0, x1); else { run(x0, door - 2.6); run(door + 2.6, x1); }
}
// The other sides' shops: a long lit window under one awning, with a front in its middle. 60 triangles and the front.
function posSide(s: Batch, len: number, k: number, c: number, c2: number, front = true, shut = false) {
  if (shut) { poPanel(s, 0, 0.6, len - 1.6, 2.5, c, POS_SHOP, 0.05, Math.max(1, Math.round(len / 1.8)), 2); return; }   // (It faces the next lot.)
  const a = len / 2 - 0.8, w = front ? a - 2.8 : 2 * a; if (front) poPanel(s, 0, 0.5, 4.6, 2.9, c, POS_SHOP, 0.04, 2, 2);
  for (const q of front ? [-1, 1] : [0]) { const x = q * (a + 2.8) / 2; poPanel(s, x, 0.6, w, 2.5, c, POS_SHOP, 0.07, Math.max(1, Math.round(w / 1.8)), 2); poFine(s, () => poAwning(s, x, 3.7, w + 0.3, 1.4, q < 0 ? c : c2)); }
  if (front) poFine(s, () => posFront(s, 0, 0, 4.6, k, c, c2));
}
// A building's foot: walls h high on ring R, the delivery entrance and a row of fronts on its front, shops on its other sides.
function posFoot(s: Batch, L: PoLot, R: PoRing, h: number, c: number, fronts = [0, 1, 0]) {
  const cut = R.length === 8, e = cut ? 2 : 1, k = Math.floor(L.M(41) * 15);
  poBlock(s, R, R, 0, h, c, PO.GLAZE, POS_LID); poLedge(s, R, h - 0.4, 0.7, 0.8, L.trim);
  poOn(s, R, 0, 0, 0, (l) => { poPanel(s, L.door, 0, 1.6, 2.6, PO_C.red, -1, 0.04); poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, c === PO_C.red || c === PO_C.brick ? PO_C.teal : PO_C.red)); posRow(s, -l / 2 + 0.2, l / 2 - 0.2, L.door, k, L.c, L.c2); });
  for (let i = 1; i < 4; i++) poOn(s, R, i * e, 0, 0, (l) => posSide(s, l, k + 2 + i * 3, i === 2 ? L.c2 : L.c, PO_C.teal, fronts[i - 1] > 0, L.shut(i)));
}

// ---- great lots ----
// Going Up, the department store: the Doorstep Order moved its front door up a floor every year, so it added a floor of shop for each and an
// escalator up the outside. It is a staircase, with a carrier bag on its top step.
const posStairStore = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.5 * PO_FLOOR, n = 5, m = L.M(1) < 0.5 ? 1 : -1, W = L.w - 2, D = L.d - 5, run = W / n, H = Math.max(2, Math.round((L.h - y1) / PO_FLOOR / n)) * PO_FLOOR, z = -1.2, X = (q: number) => m * (q - W / 2);
  posFoot(s, L, poRect(L.w, L.d, 3), y1, L.c2);
  for (let i = 0; i < n; i++) {
    const w = W - i * run, R = poRect(w, D, 0, X(w / 2), z), y = y1 + i * H; poWalls(s, R, R, y, y + H, i % 2 ? poMix(L.c, 0xffffff, 0.1) : L.c, poTile(i ? PO.ARCH : PO.RIBBON, PO_TRIM.cream), 3.2); poLid(s, R, y + H, POS_LID); poLedge(s, R, y + H - 0.4, 0.5, 0.9, L.trim);
    if (i < n - 1) { const bx = X(w - run * 0.45); poFine(s, () => { poBush(s, bx, y + H + 0.5, z + D / 2 - 1.4, 1, L.c2); }); poParcel(s, bx, y + H + 0.5, z - D / 2 + 3.4, 2.4, [PO_C.kraft, L.c2, PO_C.apricot][i % 3], i); }
  }
  // The escalator: a long glazed box that touches the edge of every step.
  const t0: [number, number] = [X(W + 0.6), y1 + 0.6], t1: [number, number] = [X(run * 0.7), y1 + n * H + 2.2], Z = z + D / 2 - 6, up = 3.6, g = poTile(PO.GRID, PO_TRIM.cream);
  posPrism(s, [t0, t1, [t1[0], t1[1] + up], [t0[0], t0[1] + up]], Z - 1.9, Z + 1.9, PO_C.red, g, PO_C.red, poTile(PO.STRIPE, PO_TRIM.cream));
  for (const q of [0, 1]) { const p = q ? t1 : t0; s.box(p[0], p[1] + up / 2 - 0.2, Z, 2.4, up + 1.68, 5, PO_C.red); }
  // The bag, and a banner down the tall end.
  const top = y1 + n * H, bx = X(run * 0.75), B = poRect(6.4, 4.4, 0, bx, z - 5.5), B1 = poRect(7.2, 5, 0, bx, z - 5.5); poBlock(s, B, B1, top + 0.4, top + 8, L.c2, PO.BLANK, 0x5a3a30);
  for (const k of [-1, 1]) s.skin([[bx - 1.7, top + 7.4, z - 5.5 + k * 2.3], [bx - 1.5, top + 10.2, z - 5.5 + k * 2], [bx + 1.5, top + 10.2, z - 5.5 + k * 2], [bx + 1.7, top + 7.4, z - 5.5 + k * 2.3]], () => 0.28, () => PO_C.cream, 5);
  poOn(s, B1, 0, top + 1.6, 0, () => poRoundel(s, 0, 2.6, 1.9, PO_C.wax)); poOn(s, B1, 2, top + 1.6, 0, () => poRoundel(s, 0, 2.6, 1.9, PO_C.wax));
  const E = poRect(W, D, 0, 0, z); poOn(s, E, m > 0 ? 3 : 1, y1, 0, () => { for (const k of [-1, 1]) { poPanel(s, k * 7.5, 4, 3.6, n * H - 7, L.c2, poTile(PO.STRIPE, PO_TRIM.cream), 0.3, 3, 1); s.box(k * 7.5, n * H - 2.8, 0.4, 4.4, 0.4, 0.7, PO_C.brass); } poClock(s, 0, n * H * 0.72, 3, PO_C.brass, 0.44); });
});
// The Everything Market: when stalls were banned from the walkways it took its stalls indoors and left out the walls. Three open floors stand
// under one striped vault, or under three small ones.
const posMarket = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, R = poRect(L.w, L.d, 3), three = L.M(1) < 0.4, across = L.M(2) < 0.5, vh = three ? 6.2 : 12, F = Math.max(4.6, (L.h - y1 - vh) / 3), I = poRect(L.w - 8, L.d - 8, 2), C = [PO_C.red, PO_C.saffron, PO_C.teal, PO_C.apricot, PO_C.plum];
  posFoot(s, L, R, y1, L.c2);
  for (let i = 0; i < 3; i++) {
    const y = y1 + 0.4 + i * F; poWalls(s, I, I, y, y + F, L.c, POS_SHOP, 2.2, F / 2); poLid(s, R, y + F - 0.5, poDark(L.trim, 0.6), true); poWalls(s, R, R, y + F - 0.5, y + F + 0.3, L.trim, PO.BLANK); poFine(s, () => poLedge(s, R, y + F - 0.5, 0.5, 0.8, L.trim)); poLid(s, R, y + F + 0.3, POS_LID);
    for (const j of [0, 2, 4, 6]) poOn(s, R, j, y, 0, (l) => {
      const v = posMod(i * 3 + j + Math.floor(L.M(5) * 5), 5), open = j === 0 && i < 2 ? 1 : 0, w = l / 2 - 0.9;
      for (let q = 0; q < 2; q++) { const x = (q - 0.5) * l / 2; poAt(s, 0, 0, open ? -2 : -0.6, 0, () => { poAwning(s, x, F - 1, w, 1.8, C[(v + q) % 5]); s.boxFaces(0b10100, x, 0.6, -0.4, w * 0.9, 1.2, 1.2, C[(v + q + 2) % 5]); s.boxFaces(0b10100, x, 1.4, -0.45, w * 0.8, 0.55, 0.8, C[(v + 1 + q) % 5]); poFine(s, () => { for (let h = 0; h < 3; h++) s.boxFaces(0b10111, x + (h - 1) * w * 0.29, 1.4, -0.4, w * 0.24, 0.6, 0.9, C[(v + h + q) % 5]); }); }); }
    });
  }
  for (const [x, z] of R) s.boxFaces(0b110011, x * 0.95, y1 + F * 1.5, z * 0.95, 1, 3 * F, 1, L.c);
  const yt = y1 + 0.4 + 3 * F + 0.2, st = poTile(PO.STRIPE, PO_TRIM.cream), W = L.w + 1.4;
  if (three) for (const k of [-1, 0, 1]) { const w = W / 3 - 0.2; if (across) poVault(s, k * W / 3, 0, w, W, yt, vh, k ? PO_C.red : PO_C.teal, st, true); else poVault(s, 0, k * W / 3, W, w, yt, vh, k ? PO_C.red : PO_C.teal, st); }
  else {
    poVault(s, 0, 0, W, W, yt, vh, PO_C.red, st, across);
    // (A fan of glass in each end, and a lantern along the ridge.)
    for (const k of [0, 1]) poAt(s, 0, yt, 0, (across ? 0 : Math.PI / 2) + k * Math.PI, () => { const P = Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * Math.PI) * W * 0.4, Math.sin(i / 8 * Math.PI) * vh * 0.8 + 0.4]); s.poly(P.map((p) => [p[0], p[1], W / 2 + 0.15]), P.map((p) => [p[0] / 2.4 + 20, p[1] / 2.4]), PO_C.cream, poTile(PO.GRID, PO_TRIM.cream)); poAt(s, 0, 0, W / 2 + 0.15, 0, () => poClock(s, 0, 3.8, 2.5)); });
    poAt(s, 0, yt + vh - 0.5, 0, across ? 0 : Math.PI / 2, () => { poWalls(s, poRect(4, W * 0.7), poRect(4, W * 0.7), 0, 2, L.trim, poTile(PO.GRID, PO_TRIM.cream), 2, 2); poGable(s, 0, 0, 4, W * 0.7, 2, 1.6, PO_C.teal, L.trim, true); });
  }
  for (const k of [-1, 1]) poFlag(s, k * W * 0.36, yt + (three ? vh : vh * 0.6), 0, 6, k);
});
// The Short Cut: a street of shops went on through this block and would not be built over, so the block was built round it, a floor above the
// walkway. One leg is an office and the other is another, and they do not speak.
const posArcade = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 2 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, D = 21, a = 15, g = 6.2, H = Math.round((L.h - y1) / PO_FLOOR) * PO_FLOOR, up = H * 0.62, spring = up - g, tl = poTile(PO.SASH, PO_TRIM.cream), Z = D / 2, tall = y1 + H + 2 * PO_FLOOR, low = y1 + H - PO_FLOOR;
  posFoot(s, L, poRect(L.w, L.d, 3), y1, L.c2);
  // Its legs, the inside of each lined with shops.
  for (const k of [-1, 1]) { const R = poRect(a - g, D, 0, k * (a + g) / 2), c = k === m ? L.c : poMix(L.c, L.c2, 0.0), top = k === m ? tall : low; poWalls(s, R, R, y1, y1 + spring, c, tl, PO_BAY, PO_FLOOR, [0, k > 0 ? 1 : 3, 2]); poWalls(s, R, R, y1, y1 + spring, L.trim, POS_SHOP, 2.4, 2.6, [k > 0 ? 3 : 1]); const Q = poRect(a - 3.1, D, 0, k * (a + 3.1) / 2); poWalls(s, R, R, y1 + spring, top, c, tl, PO_BAY, PO_FLOOR, [0, k > 0 ? 1 : 3, 2]); poLid(s, Q, top, POS_LID); }
  // The arch, in eight flats, and the wall over it.
  const N = 8, A = Array.from({ length: N + 1 }, (_, i): [number, number] => [-Math.cos(i / N * Math.PI) * g, y1 + spring + Math.sin(i / N * Math.PI) * g]);
  for (let i = 0; i < N; i++) {
    const p = A[i], q = A[i + 1], P = [p, q, [q[0], low], [p[0], low]] as [number, number][], uv = P.map((v) => [v[0] / PO_BAY + 40, v[1] / PO_FLOOR]);
    s.poly(P.map((v) => [v[0], v[1], Z]), uv, L.c, PO.GLAZE); s.poly([...P].reverse().map((v) => [v[0], v[1], -Z]), [...uv].reverse(), L.c, PO.GLAZE); s.poly([[p[0], p[1], -Z], [q[0], q[1], -Z], [q[0], q[1], Z], [p[0], p[1], Z]], [[0, i], [0, i + 1], [7, i + 1], [7, i]], L.c2, poTile(PO.STRIPE, PO_TRIM.cream));
    for (const k of [1, -1]) { const o = (v: [number, number]): [number, number] => { const cx = v[0], cy = v[1] - y1 - spring, r = Math.hypot(cx, cy); return [cx / r * (g + 1.3), y1 + spring + cy / r * (g + 1.3)]; }, P2 = [[p[0], p[1]], [q[0], q[1]], o(q), o(p)]; s.poly((k > 0 ? P2 : [...P2].reverse()).map((v) => [v[0], v[1], k * (Z + 0.35)]), null, L.trim); }
  }
  poLid(s, poRect(2 * g, D), low, POS_LID); const T = poRect(a - g, D, 0, m * (a + g) / 2); poWalls(s, T, T, low, tall, L.c, tl, PO_BAY, PO_FLOOR, [m > 0 ? 3 : 1]); poLedge(s, T, tall - 0.3, 0.8, 0.8, L.trim); poHip(s, T, tall + 0.4, 6.5, 0.2, L.roof);
  const V = poRect(a + g, D, 0, -m * (a - g) / 2); poTeeth(s, V, low, L.trim, 1.3, 1, 0.5);
  // Things across the arch: two footbridges, awnings and lamps on a string.
  for (const [q, z] of [[0.3, 4], [0.58, -4]]) { s.box(0, y1 + spring * q, z, 2 * g, 0.5, 2.6, PO_C.brass); s.box(0, y1 + spring * q + 0.9, z, 2 * g, 1.3, 2.4, L.c2); }
  for (const k of [-1, 1]) poAt(s, k * g, y1, 0, -k * Math.PI / 2, () => { for (const q of [0.12, 0.42]) poAwning(s, 0, spring * q + 3, D - 3, 1.6, q < 0.2 ? PO_C.red : PO_C.saffron); });
  poLit(s, "lamp", () => { for (let i = 0; i < 5; i++) s.ico(0, y1 + spring + 2.6 - Math.sin((i + 0.5) / 5 * Math.PI) * 1.6, (i - 2) * 4, 0.75, PO_C.lamp); });
  for (const k of [0, Math.PI]) poAt(s, 0, 0, 0, k, () => poAt(s, 0, 0, Z, 0, () => { poClock(s, 0, (y1 + up + low) / 2 + 0.4, Math.min(3, (low - y1 - up) * 0.36)); poPanel(s, (k ? -1 : 1) * m * (a + g) / 2, tall - 5.6, a - g - 1, 2, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.cream), 0.1, 4, 1); }));
  poTank(s, -m * (a - 3), low, -5, 1.7, 2.6, PO_C.kraft, PO_C.teal); poSkylight(s, -m * 3, low, 3, 8, 5);
});
// SOUP™ House: the firm that owns the word lives in a tin of it, opened in 1958 and never finished. The padlock is for the word.
const posTin = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, r = 14.2, G = poGon(14, r), top = L.h, H = top - y1, red = L.M(1) < 0.7 ? PO_C.red : PO_C.teal, tin = 0xd8c49a, sp = (L.M(2) - 0.5) * 1.2;
  posFoot(s, L, poRect(L.w, L.d, 5), y1, PO_C.wax);
  poWalls(s, G, G, y1, top, tin, poTile(PO.PORT, PO_TRIM.cream)); poFine(s, () => { for (const q of [0.09, 0.91]) poLedge(s, G, y1 + H * q + 0.3, 0.45, 0.8, tin); }); poFine(s, () => poLedge(s, G, y1 + 0.2, 0.7, 1.2, tin)); poLedge(s, G, top - 0.9, 0.9, 1.2, 0xe8d8b0);
  // The label: a band of red with a cream one round its middle.
  const P = poGrow(G, 0.12), y2 = y1 + H * 0.17, y3 = y1 + H * 0.85; poWalls(s, P, P, y2, y3, red, poTile(PO.PORT, PO_TRIM.cream), 2.9); const Q = poGrow(G, 0.2); poWalls(s, Q, Q, y2 + (y3 - y2) * 0.36, y2 + (y3 - y2) * 0.64, PO_C.cream, poTile(PO.RIBBON, PO_TRIM.saffron)); poFine(s, () => { for (const q of [y2, y3 - 1.4]) poBand(s, Q, q, 1.4, PO_C.saffron, poTile(PO.ZIGZAG, PO_TRIM.cream)); });
  for (const g of [0, 1, 2, 3]) poAt(s, 0, (y2 + y3) / 2, 0, g * Math.PI / 2 + 0.0, () => poAt(s, 0, 0, r + 0.1, 0, () => {
    if (g % 2) { poDisc(s, 0, 0, 5, PO_C.wax, -1, 0.2); poFine(s, () => poRoundel(s, 0, 0, 5, PO_C.wax, PO_C.brass, -1)); poIcon(s, "bowl", 0, -3.6, 7.2, PO_C.wax, 0, 0.44); return; }
    // (The padlock.)
    s.boxOpen(5, 0, -1.6, 0.9, 8, 6.6, 1.8, PO_C.brass); s.skin([[-2.5, 1.5, 0.9], [-2.5, 4.4, 0.9], [-1.3, 6, 0.9], [1.3, 6, 0.9], [2.5, 4.4, 0.9], [2.5, 1.5, 0.9]], () => 0.62, () => PO_C.iron, 4); poDisc(s, 0, -1.0, 1.05, PO_C.dark, -1, 1.85, 8); poPanel(s, 0, -3.6, 0.9, 2.4, PO_C.dark, -1, 1.85);
  }));
  // The soup, the lid standing up on its hinge, and the spoon.
  poLid(s, G, top - 0.6, 0xc8642a); const t = 1.12, back = L.M(3) < 0.5 ? 0.5 : -0.6; poFine(s, () => { for (let i = 0; i < 3; i++) s.ico([-5, 4, 1][i], top - 0.3, [3, 5, -4][i], 2, [PO_C.saffron, PO_C.leaf, PO_C.red][i], 0.5, i); });
  poAt(s, 0, top + 0.2, 0, back, () => {
    const at = (g: number, k: number, o: number) => { const u = r * k * Math.cos(g), v = r + r * k * Math.sin(g); return [u, v * Math.sin(t) + o * Math.cos(t), -r + v * Math.cos(t) - o * Math.sin(t)]; }, n = 14, ring = (k: number, o: number) => Array.from({ length: n }, (_, i) => at(i / n * Math.PI * 2, k, o));
    // (ring's corners run so that a face looks to the side where o is less than 0. The rim is curled: thicker than the lid, and a little wider.)
    const face = (k: number, o: number, q: number) => s.poly(o < 0 ? ring(k, o) : [...ring(k, o)].reverse(), null, q), T1 = 0xe8d8b0;
    face(1.04, -0.3, 0xd8c498); face(1.04, 0.3, 0xe0cfa2); face(0.74, -0.4, PO_C.wax); face(0.68, -0.46, T1); face(0.74, 0.4, 0xb09a68); face(0.68, 0.46, T1);
    for (let i = 0; i < n; i++) {
      const g = i / n * Math.PI * 2, f = (i + 1) / n * Math.PI * 2, C: [number, number][] = [[0.92, -0.35], [0.95, -0.95], [1.05, -0.6], [1.05, 0.6], [0.95, 0.95], [0.92, 0.35]];
      const lip = (j: number) => { const [k0, o0] = C[j], [k1, o1] = C[j + 1]; s.poly([at(g, k0, o0), at(g, k1, o1), at(f, k1, o1), at(f, k0, o0)], null, j === 2 ? 0xc9a868 : T1); };
      lip(2); poFine(s, () => { for (const j of [0, 1, 3, 4]) lip(j); });
    }
    // (A bowl on its inside, which is the firm's mark, and a ring to pull on its outside.)
    const mark = (pts: number[][]) => s.poly(pts.map(([u, v]) => at(Math.atan2(v, u), Math.hypot(u, v), -0.52)), null, PO_C.wax);
    mark([[0.4, 0.08], [-0.4, 0.08], [-0.28, -0.2], [0, -0.32], [0.28, -0.2]]); for (const x of [-0.2, 0.1]) mark([[x - 0.04, 0.15], [x + 0.05, 0.15], [x + 0.13, 0.46], [x + 0.04, 0.46]]);
    poFine(s, () => { s.skin(Array.from({ length: 11 }, (_, i) => { const g = i / 10 * Math.PI * 2, u = Math.cos(g) * 0.24, v = 0.36 + Math.sin(g) * 0.3; return at(Math.atan2(v, u), Math.hypot(u, v), 1.1 + Math.sin(g) * 0.7); }), () => 0.55, () => PO_C.brass, 5); poLit(s, "dim", () => s.poly([...Array.from({ length: 8 }, (_, i) => { const g = i / 8 * Math.PI * 2, u = Math.cos(g) * 0.08, v = 0.04 + Math.sin(g) * 0.08; return at(Math.atan2(v, u), Math.hypot(u, v), 0.6); })].reverse(), null, PO_C.brass)); });
  });
  s.skin([[4 + sp, top - 1, 6], [6.5 + sp * 3, top + 9, 7.5], [8 + sp * 5, top + 14.5, 8.4], [8.6 + sp * 6, top + 17, 8.8]], (i) => [0.7, 0.6, 1.0, 0.7][i], () => PO_C.brass, 6); s.ico(8.6 + sp * 6, top + 17, 8.8, 1.3, PO_C.brass, 1.3);
  posPuffs(s, -4, top + 1, 2, 11, 1.8, L.M(7));
});
// A filing drawer that slides in and out, in plain colours, as what moves has to be: its foot at y, h high and w wide, 3.4 m out from z.
function posDrawer(s: Batch, y: number, h: number, w: number, z: number, c: number) {
  s.boxOpen(5, 0, y + h / 2, z + 1.7, w, h, 3.4, c); poAt(s, 0, y, z + 3.4, 0, () => {
    s.boxOpen(5, 0, h * 0.68, 0.3, 11, h * 0.38, 0.6, PO_C.brass); poPanel(s, 0, h * 0.51, 10.2, h * 0.34, 0xfff0d0, -1, 0.64); poPanel(s, -1.6, h * 0.73, 5, h * 0.06, PO_C.ink, -1, 0.68); poPanel(s, -0.6, h * 0.6, 7, h * 0.06, PO_C.ink, -1, 0.68); poPanel(s, 3.4, h * 0.72, 2, h * 0.1, PO_C.red, -1, 0.68); s.box(0, h * 0.26, 1.1, 8, 0.9, 0.9, PO_C.brass);
    poLit(s, "lamp", () => { for (const k of [-1, 1]) for (const q of [0.12, 0.42, 0.72]) poPanel(s, k * 8.6, h * q, 3.4, h * 0.13, PO_C.dark, -1, 0.05); });
  });
}
// Pending: the office that keeps the town's paper has been a cabinet since 1904. Somebody opened a drawer to look for the land deeds and has
// not closed it, because that would be giving up.
const posCabinet = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  // (Two models in three have their drawers on a side, where the next street sees them against the sky.)
  const yaw = [0, 1, -1][Math.floor(L.M(6) * 2.99)] * Math.PI / 2;
  const y1 = 1.4 * PO_FLOOR, W = 25, D = 21, z0 = -L.d / 2 + 1 + D / 2, n = L.floors > 15 ? 4 : 3, H = (L.h - y1) / n, R = poRect(W, D, 0, 0, z0), open = 1 + Math.floor(L.M(1) * (n - 1.01)), half = posMod(open + 1 + Math.floor(L.M(2) * (n - 1)), n), fz = z0 + D / 2, C = [L.c2, PO_C.saffron, PO_C.mint, PO_C.apricot, PO_C.cream];
  posFoot(s, L, poRect(L.w, L.d, 3), y1, L.c2);
  poAt(s, 0, 0, 0, yaw, () => {
  poWalls(s, R, R, y1, L.h, L.c, poTile(PO.RIBBON, PO_TRIM.cream), PO_BAY, PO_FLOOR, [1, 2, 3]); poWalls(s, R, R, y1, L.h, poDark(L.c, 0.35), PO.BLANK, 9, 9, [0]); poLid(s, R, L.h, poMix(L.c, 0xffffff, 0.15)); poLedge(s, R, L.h - 0.6, 0.7, 1.2, L.c);
  for (let i = 0; i < n; i++) {
    const y = y1 + i * H + 0.6, h = H - 1.2;
    if (i === half) { plSlide(s, [0, 0, -2.6], 11, () => posDrawer(s, y, h, W - 1.8, fz, poMix(L.c, 0xffffff, 0.08)), L.M(8)); continue; }
    const out = i === open ? 9.4 : 0.7, w = W - 1.8, c = i === open ? poMix(L.c, 0xffffff, 0.14) : L.c, Q = poRect(w, out, 0, 0, fz + out / 2);
    poLid(s, Q, y, poDark(L.c, 0.45), true); poWalls(s, Q, Q, y, y + h, c, poTile(PO.RIBBON, PO_TRIM.cream), 2.6, 3.6, [0]); poWalls(s, Q, Q, y, y + h * (out > 1 ? 0.8 : 1), c, PO.GLAZE, PO_BAY, PO_FLOOR, [1, 3]);
    poLid(s, Q, y + h * (out > 1 ? 0.62 : 1), out > 1 ? poDark(L.c, 0.45) : c);
    // (Its front, with a card in a holder and a pull.)
    poAt(s, 0, y, fz + out, 0, () => { s.boxOpen(5, 0, h * 0.68, 0.3, 11, h * 0.38, 0.6, PO_C.brass); poPanel(s, 0, h * 0.51, 10.2, h * 0.34, 0xfff0d0, -1, 0.64); s.box(0, h * 0.26, 1.3, 8, 0.9, 0.9, PO_C.brass); { poPanel(s, -1.6, h * 0.73, 5, h * 0.06, PO_C.ink, -1, 0.68); poPanel(s, -0.6, h * 0.6, 7, h * 0.06, PO_C.ink, -1, 0.68); poPanel(s, 3.4, h * 0.72, 2, h * 0.1, PO_C.red, -1, 0.68); } poFine(s, () => { for (const k of [-1, 1]) s.box(k * 3.5, h * 0.26, 0.6, 0.8, 0.8, 1.2, PO_C.brass); }); });
    if (out > 1) { s.box(0, y + h - 0.2, fz + out - 0.45, w + 0.08, 0.4, 0.98, poMix(L.c, 0xffffff, 0.3)); poWalls(s, poRect(w, 0.9, 0, 0, fz + out - 0.45), poRect(w, 0.9, 0, 0, fz + out - 0.45), y + h * 0.62, y + h, c, PO.GLAZE, 9, 9, [2]); }
    if (out > 5) for (let j = 0; j < 6; j++) { const z = fz + 0.8 + j * 1.35, k = posMod(j * 5 + 1, 3) - 1, up = h * (0.92 + 0.1 * posMod(j * 3, 4) / 2), c1 = C[j % 5]; s.boxFaces(0b110111, 0, y + (h * 0.5 + up) / 2, z, w - 1.6, up - h * 0.5, 0.35, c1); poFine(s, () => { s.box(k * 6.5, y + up + 0.7, z, 5, 1.5, 0.35, c1); poAt(s, k * 6.5, y + up + 0.3, z, 0, () => poPanel(s, 0, 0, 3.6, 0.7, 0xfff6e4, -1, 0.2)); }); }
  }
  // On top: a plant that thrives on neglect, a tray of papers, a cup.
  const q = L.M(4) < 0.5 ? 1 : -1; poAt(s, q * 7, L.h + 0.5, z0 - 2, 0, () => { poBlock(s, poGon(8, 2.2), poGon(8, 3), 0, 4, PO_C.brick, PO.BLANK, 0x5a4030); for (let i = 0; i < 7; i++) { const g = i * 0.9 + 0.3, u = 4.6 + posMod(i * 3, 4) * 0.4; s.skin([[0, 3.8, 0], [Math.cos(g) * u * 0.45, 8.5, Math.sin(g) * u * 0.45], [Math.cos(g) * u, 8 - i % 3, Math.sin(g) * u]], (k) => [0.35, 0.95, 0.08][k], () => (i % 2 ? PO_C.leaf : PO_C.green), 4); } });
  poAt(s, -q * 6, L.h + 0.6, z0, q * 0.15, () => { for (let i = 0; i < 4; i++) s.box((i % 2) * 0.7 - 0.3, 0.5 + i * 0.9, (i % 3) * 0.5, 8.6, 0.8, 11, i % 2 ? 0xfff0d0 : poDark(0xfff0d0, 0.92), (i % 3 - 1) * 0.08); s.box(-1, 4, 0, 2.6, 0.8, 11.6, PO_C.red); });
  });
});

// ---- slabs ----
// The Penny Strong: the bank lost its vault to a wrong turning in 1902, so now it is one. The coin on the roof is the first deposit, and is
// still going in.
const posBank = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, B = poRound(L.w - 1, L.d - 1.2, 3.4), y2 = y1 + 1.8, H = L.h - y2, c = L.M(2) < 0.5 ? PO_C.ink : PO_C.teal, r = Math.min(H * 0.38, 8), x = -m * 5, y = y2 + H * 0.5, coin = 6.4;
  posFoot(s, L, poRect(L.w, L.d, 2), y1, L.c2, [0, 1, 0]);
  for (const [i, k] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) poWalls(s, poGon(6, 1.6, i * 13, k * 5), poGon(6, 2.2, i * 13, k * 5), y1, y2 + 0.1, PO_C.brass, PO.BLANK);
  poLid(s, B, y2, poDark(c, 0.4), true); poWalls(s, B, B, y2, L.h, c, PO.GLAZE); poLid(s, B, L.h, poMix(c, 0xffffff, 0.12)); poLedge(s, B, L.h - 2.2, 0.6, 2.2, poMix(c, 0xffffff, 0.16)); poFine(s, () => poLedge(s, B, y2, 0.6, 2.2, poMix(c, 0xffffff, 0.16)));
  for (const i of [2, 5, 8, 11]) poOn(s, B, i, y2, 0, (l) => { if (i !== 2) poPanel(s, 0, 3.2, l * 0.8, H - 6.4, c, poTile(PO.SLOT, PO_TRIM.cream), 0.05, Math.max(1, Math.round(l * 0.8 / 3)), Math.max(1, Math.round((H - 6.4) / 3.6))); });
  // The door of the vault, with its wheel, its hinges and its dial.
  poAt(s, 0, 0, (L.d - 1.2) / 2, 0, () => {
    poDisc(s, x, y, r, poDark(PO_C.brass, 0.72), -1, 0.4, 20); poHoop(s, x, y, r, r * 0.16, 1.1, PO_C.cream, 16); poDisc(s, x, y, r * 0.62, L.c, -1, 0.7, 16); poFine(s, () => { poHoop(s, x, y, r * 0.62, r * 0.13, 1.0, PO_C.brass, 16); poHoop(s, x, y, r * 0.3, r * 0.07, 1.9, PO_C.red, 10); });
    for (let i = 0; i < 3; i++) s.boxR(x, y, 1.5, r * 1.15, 0.5, 0.5, PO_C.red, 0, 0, i / 3 * Math.PI + 0.3); poFine(s, () => { for (let i = 0; i < 12; i++) { const g = (i + 0.5) / 12 * Math.PI * 2; s.boxOpen(5, x + Math.cos(g) * r * 0.87, y + Math.sin(g) * r * 0.87, 0.55, 0.7, 0.7, 0.5, PO_C.brass); } });
    poFine(s, () => { for (const k of [-1, 1]) s.boxOpen(5, x - m * (r * 1.12 + 0.8), y + k * r * 0.5, 0.7, 2.6, 1.8, 1.4, PO_C.brass); });
    poClock(s, m * 9.5, y + 2.4, 2.3); s.boxOpen(5, m * 9.5, y - 2.6, 0.4, 5, 2.4, 0.8, PO_C.brass); poFine(s, () => { for (let i = 0; i < 4; i++) poPanel(s, m * 9.5 + (i - 1.5) * 1.1, y - 3.3, 0.85, 1.4, PO_C.dark, -1, 0.84); });
  });
  // The coin in its slot.
  const cx = m * 3 * (L.M(3) + 0.4), up = L.h + coin * (0.25 + 0.5 * L.M(4)); s.box(cx, L.h + 0.25, 0, coin * 2 + 2.4, 0.5, 4, PO_C.brass); s.box(cx, L.h + 0.4, 0, coin * 2 + 0.6, 0.4, 2.2, PO_C.dark);
  for (const k of [0, Math.PI]) poAt(s, cx, up, 0, k, () => { poLit(s, "own", () => poDisc(s, 0, 0, coin, PO_C.saffron, -1, 0.8, 18)); poDisc(s, 0, 0, coin * 0.8, PO_C.wax, poTile(PO.POSTMARK, PO_TRIM.saffron), 0.86, 18); }); s.cyl(cx, up, 0, coin, 1.5, PO_C.brass, 18, Math.PI / 2);
});
// Mutual & Leaning: an insurance office that leans on its neighbour, which is insured with it. An umbrella keeps the rain off, and another keeps
// the rain off that.
const posLean = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, H = L.h - y1, h2 = Math.round(H * (0.42 + 0.1 * L.M(2)) / PO_FLOOR) * PO_FLOOR, w1 = 12, w2 = 12.5, x1 = -m * (L.w / 2 - w1 / 2 - 0.6), x2 = m * (L.w / 2 - w2 / 2 - 0.4), gap = m * (x2 - x1) - w1 / 2 - w2 / 2, slope = (gap - 0.7) / (h2 - 1.4), D = L.d - 3, dx = m * slope * H;
  posFoot(s, L, poRect(L.w, L.d, 2), y1, PO_C.plum, [0, 1, 0]);
  // The neighbour: short, square and tired of it.
  const N = poRect(w2, D + 1, 1.6, x2); poWalls(s, N, N, y1, y1 + h2, L.c2, poTile(PO.HOME, PO_TRIM.cream)); poLid(s, N, y1 + h2, POS_LID); poLedge(s, N, y1 + h2 - 0.5, 0.7, 1.2, L.trim); poTank(s, x2 + m * 2.5, y1 + h2 + 0.6, -3, 1.6, 2.4, PO_C.kraft, PO_C.teal); poCowl(s, x2 + m * 3, y1 + h2, 4, 0.7, 2.6, PO_C.teal, 0.5);
  // The office, and a cushion where it rests.
  const A = poRect(w1, D, 0, x1), n = 3; for (let i = 0; i < n; i++) { const p = poMove(A, dx * i / n, 0), q = poMove(A, dx * (i + 1) / n, 0), ya = y1 + H * i / n, yb = y1 + H * (i + 1) / n; poWalls(s, p, q, ya, yb, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, q, yb - 0.9, 0.4, 0.9, i === n - 1 ? L.trim : L.c2); }
  const T = poMove(A, dx, 0); poLid(s, T, L.h, POS_LID); s.ico(m * (m * x2 - w2 / 2 - 0.2), y1 + h2 - 1.2, 0, 2.1, PO_C.red, 1.15, 0.4); s.ico(m * (m * x2 - w2 / 2 - 0.2), y1 + h2 - 1, 4, 1.7, PO_C.saffron, 1.1, 1);
  // (Props at its other side, put there by a cautious underwriter.)
  for (const z of [-4, 4]) poBeam(s, [x1 - m * (w1 / 2 + 0.2), y1 + 0.4, z], [x1 + dx * 0.3 - m * w1 / 2, y1 + H * 0.3, z], 0.7, PO_C.kraft);
  // The umbrellas.
  const tx = x1 + dx; posUmbrella(s, tx, L.h, 0, 6.6, 7.5, PO_C.red, PO_C.cream, 0.5); posUmbrella(s, tx, L.h + 6, 0, 9.4, 10, L.c === PO_C.ink ? PO_C.teal : PO_C.ink, PO_C.saffron, 0.5);
  poOn(s, A, 0, y1 + H * 0.5, 0, () => poAt(s, dx * 0.5, 0, 0, 0, () => poRoundel(s, 0, 0, 3.4, PO_C.wax, PO_C.brass, -1, 0.4))); poAt(s, x1 + dx * 0.5, y1 + H * 0.5, D / 2, 0, () => poIcon(s, "umbrella", 0, -2.4, 4.8, PO_C.wax, 0, 0.54));
});
// Carbon & Copy: the typists' bureau. Its paper is the only sheet long enough for the council's minutes, and offices are let between the lines.
const posTypist = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.35 * PO_FLOOR, W = L.w - 2, c = L.c === PO_C.cream ? PO_C.teal : L.c, z1 = L.d / 2 - 0.4, rows = 3, run = 3.1, rise = 2.7, yb = y1 + rows * rise + 4.6, zb = z1 - rows * run, pw = 15.5 + 3 * L.M(2), px = (L.M(1) - 0.5) * 13, ry = yb + 1.4, rz = zb - 2.4;
  posFoot(s, L, poRect(L.w, L.d, 2), y1, L.c2, [0, 1, 0]);
  // The keys, on three terraces.
  for (let i = 0; i < rows; i++) {
    const Z = z1 - i * run, y = y1 + i * rise, R = poRect(W, Z + L.d / 2 - 0.6, 0, 0, (Z - L.d / 2 + 0.6) / 2); poWalls(s, R, R, y, y + rise, c, PO.GLAZE, PO_BAY, PO_FLOOR, [0, 1, 3]); poLid(s, R, y + rise, poMix(c, 0x000000, 0.25));
    const n = 8 - i % 2; for (let k = 0; k < n; k++) { const G = poGon(6, 1.36, (k - (n - 1) / 2) * 3.7, Z - run / 2 + 0.1); const cap = (sides: number[]) => poWalls(s, G, G, y + rise, y + rise + 1.5, k === (i * 3 + 1) % n ? PO_C.red : PO_C.cream, PO.BLANK, PO_BAY, PO_FLOOR, sides); cap([0, 1, 5]); poFine(s, () => cap([2, 3, 4])); poLit(s, "own", () => poLid(s, G, y + rise + 1.5, k === (i * 3 + 1) % n ? 0xf08060 : 0xfff0cc)); }
  }
  // Its body, the roller, and its two knobs.
  const y0 = y1 + rows * rise, bd = zb + L.d / 2 - 0.6, B = poRect(W, bd, 1.4, 0, zb - bd / 2); poWalls(s, B, B, y0, yb, c, poTile(PO.RIBBON, PO_TRIM.cream)); poLid(s, B, yb, poMix(c, 0xffffff, 0.12)); poLedge(s, B, yb - 0.5, 0.4, 0.8, PO_C.brass); poWalls(s, poRect(W, bd, 0, 0, zb - bd / 2), poRect(W, bd, 0, 0, zb - bd / 2), y1, y0, c, poTile(PO.RIBBON, PO_TRIM.cream), PO_BAY, PO_FLOOR, [2]);
  posRoll(s, px * 0.3, ry + 0.8, rz, 2, W - 2, PO_C.dark, 12); for (const k of [-1, 1]) { posRoll(s, px * 0.3 + k * (W / 2 - 0.3), ry + 0.8, rz, 2.7, 1.7, PO_C.brass, 10); } s.skin([[px * 0.3 - W / 2 + 0.6, ry + 0.8, rz + 1], [px * 0.3 - W / 2 + 0.2, ry + 4.8, rz + 3.2]], () => 0.4, () => PO_C.brass, 5);
  // The sheet: an office three metres thick, whose top curls over backwards.
  const S = poRect(pw, 3.2, 0, px, rz), top = L.h - 3; poWalls(s, S, S, ry, top, 0xfff0d0, poTile(PO.RIBBON, PO_TRIM.white), 3.2, 3.6);
  const K = [[0, 0], [-0.5, 2], [-2, 3.6], [-4.2, 4.2], [-6, 3.4]]; for (let i = 0; i < 4; i++) { const [a0, h0] = K[i], [a1, h1] = K[i + 1], t = (q: number) => 1.6 - q * 0.34, l = px - pw / 2, r = px + pw / 2; s.poly([[l, top + h0, rz + a0 + t(i)], [r, top + h0, rz + a0 + t(i)], [r, top + h1, rz + a1 + t(i + 1)], [l, top + h1, rz + a1 + t(i + 1)]], null, 0xfff0d0); s.poly([[r, top + h0 - i * 0.1, rz + a0 - t(i)], [l, top + h0 - i * 0.1, rz + a0 - t(i)], [l, top + h1 - i * 0.3, rz + a1 - t(i + 1)], [r, top + h1 - i * 0.3, rz + a1 - t(i + 1)]], null, 0xd8c8a4); for (const k of [-1, 1]) { const x = k < 0 ? l : r, P = [[x, top + h0, rz + a0 + t(i)], [x, top + h0 - i * 0.1, rz + a0 - t(i)], [x, top + h1 - i * 0.3, rz + a1 - t(i + 1)], [x, top + h1, rz + a1 + t(i + 1)]]; s.poly(k > 0 ? P : P.reverse(), null, 0xe8d8b4); } }
  // (What has been typed: a letterhead, a red stamp and the bail that holds the sheet.)
  for (const k of [0, Math.PI]) poAt(s, px, 0, rz, k, () => poAt(s, 0, 0, 1.6, 0, () => { poPanel(s, 0, top - 3.4, pw * 0.8, 2.2, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.white), 0.1, 8, 1); poRoundel(s, pw * 0.27, top - 8.6, 3, PO_C.wax, PO_C.wax); })); s.box(px * 0.3, ry + 3.6, rz + 2, W - 5, 0.5, 0.5, PO_C.brass);
});
// Small Worlds, the lamp shop: it was told to leave a light on for the land deeds, and asked how big. Offices are in the arms, and the sales floor
// is in the shade.
const posLamp = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, top = L.h, c = L.c, A: [number, number] = [-m * 6.5, y1 + 3.4], B: [number, number] = [-m * (12.6 - 2 * L.M(2)), y1 + (top - y1) * (0.52 + 0.12 * L.M(3))], E: [number, number] = [m * 6.4, top], red = L.c === PO_C.red || L.c === PO_C.brick ? PO_C.saffron : PO_C.red;
  posFoot(s, L, poRect(L.w, L.d, 2), y1, L.c2, [0, 1, 0]);
  const G = poGon(12, 7.4, -m * 6.5); poWalls(s, G, poScale(G, 0.86), y1, y1 + 2.6, red, PO.BLANK); poLid(s, poScale(G, 0.86), y1 + 2.6, poMix(red, 0xffffff, 0.15));
  // Its arms: each a long box whose windows run along it, with a spring beside it and a knuckle at each end.
  const limb = (p: [number, number], q: [number, number], w: number, d: number) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [-u[1] * w, u[0] * w], V = Math.round(l / 3.4), P = [[p[0] - n[0], p[1] - n[1]], [p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]], [q[0] - n[0], q[1] - n[1]]], U = [[0, 0], [1, 0], [1, V], [0, V]], t = poTile(PO.PORT, PO_TRIM.cream);
    // (P runs clockwise seen from the front.)
    s.poly([...P].reverse().map((v) => [v[0], v[1], d]), [...U].reverse(), c, t); s.poly(P.map((v) => [v[0], v[1], -d]), U, c, t);
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const a = P[i], e = P[j]; s.poly([[a[0], a[1], -d], [a[0], a[1], d], [e[0], e[1], d], [e[0], e[1], -d]], i % 2 ? [[0, 0], [2, 0], [2, V], [0, V]] : null, c, i % 2 ? t : -1); }
    for (const z of [-1, 1]) poBeam(s, [p[0] + n[0] * 1.9, p[1] + n[1] * 1.9 + 1, z * d * 0.6], [q[0] + n[0] * 1.9, q[1] + n[1] * 1.9, z * d * 0.6], 0.5, PO_C.brass);
  };
  limb(A, B, 1.7, 2.6); limb(B, E, 1.6, 2.2); for (const [p, r] of [[A, 2.6], [B, 3], [E, 2.4]] as const) { s.cyl(p[0], p[1], 0, r, 6.6, PO_C.brass, 12, Math.PI / 2); for (const k of [0, Math.PI]) poAt(s, p[0], p[1], 0, k, () => poDisc(s, 0, 0, r * 0.6, red, -1, 3.36, 10)); }
  // The shade, lit from inside, over the shoppers.
  const sx = m * 8.2, y2 = top - 2.6, S = (r: number) => poGon(14, r, sx); s.cyl(sx, top - 0.6, 0, 1.5, 4, PO_C.brass, 8); poWalls(s, S(3.2), S(2.4), y2 - 1.4, y2, red, PO.BLANK); poLid(s, S(2.4), y2, poDark(red, 0.8)); poWalls(s, S(6.4), S(3.2), y2 - 6.4, y2 - 1.4, red, poTile(PO.PORT, PO_TRIM.cream), 3.6, 5); poWalls(s, S(7.8), S(6.4), y2 - 8.4, y2 - 6.4, red, PO.BLANK); poLit(s, "own", () => poWalls(s, S(7.95), S(7.95), y2 - 9.1, y2 - 8.3, L.trim, -1));
  poLit(s, "always", () => { poLid(s, S(7.8), y2 - 8.8, 0xffd890, true); s.lathe("posMoon", POS_BALL, sx, y2 - 12, 0, 2.9, 5.6, 0xfff0c0, 10); });
  // (Its light on the roof below: the roof's own colour by day, and lit after dark.)
  poLit(s, "own", () => poLid(s, poGon(14, 7.4, sx), y1 + 0.07, POS_LID)); poLit(s, "lamp", () => poLid(s, poGon(14, 4.6, sx), y1 + 0.13, POS_LID));
  poBeam(s, [sx + m * 5.4, y2 - 8.8, 3], [sx + m * 5.4, y2 - 14.5, 3], 0.18, PO_C.brass); s.ico(sx + m * 5.4, y2 - 14.8, 3, 0.7, red);
});

// ---- small lots ----
// Hot Wet Dinner: its first cook was sent a soup ladle in the post, at the wrong size. It is named after all it sells, and is careful about the word.
const posLadle = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, top = L.h, y2 = y1 + 0.8, r = 7.6, cx = m * 0.9, G = (k: number) => poGon(12, r * k, cx, 0), c = L.c, yb = y2 + 7.4;
  posFoot(s, L, poRect(L.w, L.d, 1.2), y1, L.c2, [0, 1, 0]); poWalls(s, G(0.5), G(0.42), y1, y2 + 0.2, PO_C.brass, PO.BLANK);
  poWalls(s, G(0.42), G(0.78), y2, y2 + 2.2, c, PO.BLANK); poWalls(s, G(0.78), G(1), y2 + 2.2, yb - 1, c, POS_SHOP, 2.6, 2.7); poWalls(s, G(1), G(1.03), yb - 1, yb, c, PO.BLANK); poLedge(s, G(1.03), yb - 0.5, 0.4, 0.9, L.trim); poLid(s, G(1.03), yb, 0xc8782e);
  // Dinner: noodles, an egg, and chopsticks to tie a van to.
  poFine(s, () => { for (let i = 0; i < 4; i++) { const g = i * 1.5 + 0.4, u = cx + Math.cos(g) * 2.8, v = Math.sin(g) * 2.8; s.skin([[u - 2, yb, v], [u - 1, yb + 1, v + 1], [u + 1, yb + 1.1, v - 1], [u + 2, yb, v]], () => 0.36, () => 0xffe08a, 4); } });
  s.ico(cx + m * 2.6, yb + 0.1, 3, 1.9, 0xfff6e4, 0.45); s.ico(cx + m * 2.6, yb + 0.7, 3, 0.9, PO_C.saffron, 0.5); for (const z of [-1.2, 0.8]) poBeam(s, [cx - m * 1, yb - 0.6, z], [cx + m * 9, yb + 10.5, z - 2.4], 0.6, PO_C.red);
  posPuffs(s, cx - 1, yb + 0.6, -3, 9, 1.2, L.M(7));
  // The handle, which is the lift, and the hook it hangs on nothing by.
  const hx = cx - m * (r + 0.1), P: [number, number][] = [[hx + m * 0.6, yb - 3], [hx - m * 0.7, yb + 3], [hx - m * 0.2, top - 7], [hx + m * 0.3, top], [hx + m * 2.4, top + 3.6], [hx + m * 5.8, top + 3.8], [hx + m * 7.6, top + 0.8], [hx + m * 7.2, top - 1.4]], t = [0.8, 1.35, 1.5, 1.4, 1.1, 0.95, 0.8, 0.6];
  for (let i = 0; i + 1 < P.length; i++) { const n = (q: number) => { const e = P[Math.max(0, q - 1)], f = P[Math.min(P.length - 1, q + 1)], l = Math.hypot(f[0] - e[0], f[1] - e[1]); return [-(f[1] - e[1]) / l * t[q], (f[0] - e[0]) / l * t[q]]; }, p = P[i], q = P[i + 1], u = n(i), v = n(i + 1), w = 2; posPrism(s, [[p[0] + u[0], p[1] + u[1]], [q[0] + v[0], q[1] + v[1]], [q[0] - v[0], q[1] - v[1]], [p[0] - u[0], p[1] - u[1]]], -w, w, c, i === 1 ? PO.GLAZE : PO.BLANK, i === 1 ? c : poMix(c, 0xffffff, 0.12), i === 1 ? poTile(PO.PORT, PO_TRIM.cream) : PO.BLANK); }
  for (const k of [0, Math.PI]) poAt(s, hx - m * 0.4, top - 4, 0, k, () => poRoundel(s, 0, 0, 1.15, PO_C.wax, PO_C.brass, poTile(PO.POSTMARK, PO_TRIM.cream), 2.05));
});
// Shop on Shop: each shopkeeper let the roof to the next. The rent is paid upwards, and the noise comes down.
const posStack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.35 * PO_FLOOR, n = Math.max(3, Math.min(6, Math.round((L.h - y1) / 6.6))), H = (L.h - y1) / n, C = [L.c, PO_C.saffron, L.c2, PO_C.teal, PO_C.apricot, PO_C.plum], k0 = Math.floor(L.M(3) * 15);
  posFoot(s, L, poRect(L.w, L.d, 1.2), y1, L.c2, [0, 1, 0]);
  let y = y1 + 0.4;
  for (let i = 0; i < n; i++) {
    const w = [13.4, 9, 14.4, 8.6, 13, 8.4][i] - L.M(10 + i) * 0.8, d = [12, 13.4, 10.4, 12, 9.4, 9][i], x = (posMod(i + Math.floor(L.M(20) * 2), 2) ? 1 : -1) * (0.3 + 0.2 * L.M(21 + i)) * (18 - w), z = (L.M(30 + i) - 0.5) * 2.4, R = poRect(w, d, 0, x, z), c = C[(i + Math.floor(L.M(4) * 6)) % 6], h = H - 0.5, last = i === n - 1;
    poBlock(s, R, R, y, y + h, c, PO.GLAZE, POS_LID); poLedge(s, R, y + h - 0.3, 1.0, 0.6, i % 2 ? L.trim : PO_C.brass);
    for (const e of [0, 1, 2, 3]) poOn(s, R, e, y, 0, (l) => poPanel(s, 0, 0.7, l - 3, 2.6, c, POS_SHOP, 0.04, 3, 2));
    for (const e of [0, 1, 2, 3]) poOn(s, R, e, y, 0, (l) => poPanel(s, 0, 3.4, l - 2.4, 0.8, C[(i + (e % 2 ? e : e || i % 2 === 0 ? 2 : 3)) % 6], -1, 0.06));   // (From afar, its awnings.)
    poFine(s, () => {
    poOn(s, R, 0, y, 0, () => { if (n > 4 && i % 2) poAwning(s, 0, 4.1, w - 1.4, 1.5, C[(i + 3) % 6]); else posFront(s, 0, 0, w * 0.52, k0 + i * 4, C[(i + 2) % 6], C[(i + 4) % 6]); }); poOn(s, R, 2, y, 0, () => { poFlapDoor(s, w / 2 - 1.0, 0, 1.1, 2.3, C[(i + 2) % 6], PO_C.cream); poAwning(s, 0, 4.1, w - 0.6, 1.5, C[(i + 2) % 6], PO_TRIM.cream, i % 2 > 0); });
    for (const e of [1, 3]) poOn(s, R, e, y, 0, () => { poAwning(s, 0, 4, d - 2.4, 1.3, C[(i + e) % 6]); });
    if (!last) poOn(s, R, i % 2 ? 3 : 1, y, -d / 2 + 0.8, () => posLadder(s, [0, 0.2, 1.4], [0, h + 1.4, 0.5], 0.8, PO_C.cream));
    });
    y += h + 0.5; if (last) { const f = L.M(5); if (f < 0.5) poGable(s, x, z, w, d, y - 0.3, 4.6, L.roof, c, f < 0.25, 0.9); else poVault(s, x, z, w + 0.6, d + 0.6, y - 0.3, 4.4, PO_C.red, poTile(PO.STRIPE, PO_TRIM.cream), f < 0.75); poCowl(s, x + w * 0.3, y - 0.4, z - d * 0.3, 0.7, 6, PO_C.teal, 1); }
  }
});
// Brim & Sons: the hatter's stock came by tube and was never unpacked, so customers go in at the lid. The hat on top is a size 900.
const posHats = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.35 * PO_FLOOR, n = 3, th = 8.6, H = (L.h - y1 - th * 0.6) / n, K = [L.c, L.c2, PO_C.cream, PO_C.plum], T = [PO_TRIM.cream, PO_TRIM.white, PO_TRIM.rose];
  posFoot(s, L, poRect(L.w, L.d, 1.2), y1, PO_C.plum, [0, 1, 0]);
  let y = y1 + 0.4, x = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const r = [8.2, 6.8, 5.4][i], G0 = poGon(12, r, x, z), B = poGrow(G0, 0.5), h = H, c = K[i], lift = i === 1 ? 0.12 : 0;
    poWalls(s, G0, G0, y, y + h * 0.24, c, poTile(PO.STRIPE, T[i]), 1.4); poWalls(s, G0, G0, y + h * 0.24, y + h * 0.7, c, poTile(PO.PORT, PO_TRIM.cream), 3.4, h * 0.46); poLid(s, B, y + h * 0.7, poDark(c, 0.5), true); poWalls(s, B, poMove(B, 0, 0), y + h * 0.7, y + h, i === 1 ? PO_C.red : poMix(c, 0xffffff, 0.12), PO.BLANK); poLid(s, B, y + h, i === 1 ? PO_C.red : poMix(c, 0xffffff, 0.2));
    // (A ribbon down each side, with a bow at the front.)
    for (const g of [0, 1, 2, 3]) poAt(s, x, y, z, g * Math.PI / 2, () => s.boxOpen(5, 0, h / 2, r * 0.97 + 0.4, 1.3, h + 0.1, 0.5, i % 2 ? PO_C.saffron : PO_C.red));
    poAt(s, x, y + h * 0.84, z + r + 0.2, 0, () => { for (const k of [-1, 1]) { const P = [[0, 0, 0.6], [k * 2.6, -1.2, 0.9], [k * 2.6, 1.3, 0.9]]; s.poly(k > 0 ? P : P.reverse(), null, i % 2 ? PO_C.saffron : PO_C.red); } s.box(0, 0, 0.5, 0.9, 1, 0.8, poDark(i % 2 ? PO_C.saffron : PO_C.red, 0.8)); });
    y += h + lift; x = (L.M(10 + i) - 0.5) * 3.2; z = (L.M(20 + i) - 0.5) * 2.4;
  }
  posTopHat(s, x * 0.5, y, z * 0.5, 7.6, th, PO_C.ink, PO_C.red, 12); poBeam(s, [x * 0.5 + 4.2, y + 1.6, 2], [x * 0.5 + 8, y + th + 4, 1], 0.9, PO_C.saffron);
});
// Tock & Daughters, the clockmaker's: a cuckoo clock that hangs on a tower. Two fir cones are its weights, its pendulum swings below it, and its cuckoo
// comes out on a spring to say what time it nearly is. The weights and the pendulum stay over the shop's own roof, clear of the street and of the ship.
const posCuckoo = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.35 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, yb = y1 + Math.max(9.4, (L.h - y1) * 0.38), rest = L.h + 2 - yb, yw = yb + rest * 0.42, yr = L.h + 2, a = 5.6, k = (yr - yw) / a, e = 7.9, ye = yr - k * e, zf = 6, zb = -7.2, wood = 0x8a5638, c = L.c === PO_C.cream ? PO_C.saffron : L.c, roof = L.roof === c ? PO_C.teal : L.roof;
  const T = poTile(PO.SASH, PO_TRIM.cream);
  posFoot(s, L, poRect(L.w, L.d, 1.2), y1, L.c2 === PO_C.cream ? PO_C.brick : L.c2, [0, 1, 0]);
  // The tower it hangs on, and its brackets.
  const S = poRect(8, 6.6, 1, 0, -3.6); poWalls(s, S, S, y1, yb, L.c2, T); poFine(s, () => poLedge(s, S, y1, 0.7, 0.4, L.trim));
  for (const q of [-1, 1]) poBeam(s, [q * 3.2, yb - 5, -0.4], [q * 3.2, yb - 0.2, 4.6], 0.8, wood);
  // The chalet.
  posPrism(s, [[-a, yb], [a, yb], [a, yw], [0, yr], [-a, yw]], zb, zf, c, T, c, T); poLid(s, poRect(2 * a + 1, zf - zb + 1, 0, 0, (zf + zb) / 2), yb - 0.06, poDark(wood, 0.7), true);
  poLedge(s, poRect(2 * a, zf - zb, 0, 0, (zf + zb) / 2), yb, 0.8, 0.6, wood);
  for (const q of [-1, 1]) {
    const quad = (y: number, z0: number, z1: number) => [[0, yr + y, z1], [q * e, ye + y, z1], [q * e, ye + y, z0], [0, yr + y, z0]], turn = (P: number[][]) => (q > 0 ? P : [...P].reverse()), z0 = zb - 0.6, z1 = zf + 1.5;
    s.poly(turn(quad(0.9, z0, z1)), turn([[0, 0], [0, 4], [6, 4], [6, 0]]), roof, PO.SCALE); s.poly(turn(quad(0.1, z0, z1)).reverse(), null, poDark(wood, 0.6));
    for (const [z, f] of [[z1, 1], [z0, -1]]) { const P = turn([[0, yr - 0.5, z], [q * e, ye - 0.5, z], [q * e, ye + 0.9, z], [0, yr + 0.9, z]]); s.poly(f > 0 ? P : P.reverse(), null, L.trim); }
    s.poly(turn([[q * e, ye + 0.1, z1], [q * e, ye + 0.1, z0], [q * e, ye + 0.9, z0], [q * e, ye + 0.9, z1]]), null, L.trim);
  }
  // Carved leaves: a fan on its peak, more down its bargeboards, and an apron under the dial.
  const leaf = (x: number, y: number, g: number, l: number, z: number, q: number) => { const P = [[0, 0], [0.3, -0.27], [0.65, -0.24], [1, 0], [0.65, 0.24], [0.3, 0.27]].map(([u, v]) => [x + (Math.cos(g) * u - Math.sin(g) * v) * l, y + (Math.sin(g) * u + Math.cos(g) * v) * l, z]); s.poly(P, null, q); poFine(s, () => s.poly(P.map((p) => [p[0], p[1], z - 0.3]).reverse(), null, poDark(q, 0.6))); };
  const G = [PO_C.green, PO_C.leaf], zl = zf + 1.75;
  [0.35, 0.95, 1.57, 2.19, 2.79].forEach((g, i) => leaf(0, yr - 0.5, g, i === 2 ? 4 : 3.6, zl + i % 2 * 0.1, G[i % 2]));
  for (const q of [-1, 1]) for (const t of [0.4, 0.72, 1]) leaf(q * e * t, yr + (ye - yr) * t + 0.2, q > 0 ? -0.5 : Math.PI + 0.5, 2.6, zl, G[t === 0.72 ? 1 : 0]);
  [-2.75, -2.15, -1.57, -0.99, -0.39].forEach((g, i) => leaf(0, yb + 0.9, g, i === 2 ? 3 : 3.8, zf + 0.75 + i % 2 * 0.1, G[i % 2]));
  // Its dial, and over it the cuckoo's door, with the cuckoo behind it.
  const r = Math.min(3.7, (yw - yb) * 0.55), yc = yb + 1.3 + r, yd = yc + r + 1; poAt(s, 0, 0, zf, 0, () => {
    poClock(s, 0, yc, r, PO_C.brass, 0.5); poPanel(s, 0, yd, 2.8, 3.4, PO_C.dark, -1, 0.12); poFrame(s, 0, yd, 2.8, 3.4, 0.4, 0.6, L.trim);
    for (const q of [-1, 1]) { const P = [[q * 1.4, yd, 0.5], [q * 3, yd, 1.5], [q * 3, yd + 3.4, 1.5], [q * 1.4, yd + 3.4, 0.5]]; s.poly(q > 0 ? P : [...P].reverse(), null, PO_C.red); s.poly(q > 0 ? [...P].reverse() : P, null, poDark(PO_C.red, 0.6)); }
    plHammer(s, [0, 0, 5], 16, () => {
      const y = yd + 1.5, z = -2.4, B = L.accent === PO_C.cream ? PO_C.teal : PO_C.saffron; s.ico(0, y, z, 1.15, B, 0.95, 1); s.ico(0, y + 1.05, z + 0.75, 0.75, B, 1, 2); s.skin([[0, y + 1, z + 1.3], [0, y + 0.95, z + 2.3]], (i) => (i ? 0.03 : 0.34), () => PO_C.red, 4);
      s.box(0, y - 1.15, z - 1.2, 0.5, 0.3, 4.4, PO_C.brass); for (const q of [-1, 1]) { s.box(q * 0.45, y + 1.3, z + 1.3, 0.28, 0.28, 0.2, PO_C.ink); s.poly(q > 0 ? [[1.1, y + 0.3, z + 0.4], [1.9, y + 0.9, z - 1.4], [1, y - 0.5, z - 0.8]] : [[-1, y - 0.5, z - 0.8], [-1.9, y + 0.9, z - 1.4], [-1.1, y + 0.3, z + 0.4]], null, PO_C.ink); }
    }, L.M(6));
  });
  // The weights on their chains, one of them nearly wound down, and the pendulum.
  const drop = yb - y1;
  for (const [x, y] of [[m * 4.6, y1 + 1], [-m * 4.6, y1 + drop * 0.42]]) {
    poBeam(s, [x, y + 4, 3.6], [x, yb, 3.6], 0.26, PO_C.brass);
    s.skin([[x, y, 3.6], [x, y + 0.9, 3.6], [x, y + 1.1, 3.6], [x, y + 2.3, 3.6], [x, y + 2.5, 3.6], [x, y + 4.2, 3.6]], (i) => [0.15, 1.3, 0.95, 1.5, 1.1, 0.2][i], (i) => (i % 2 ? 0xa86a40 : wood), 6);
  }
  plSwing(s, [0, yb, 4.6], "z", 0.24, 6, () => { const l = drop * 0.62; s.box(0, yb - l / 2, 4.6, 0.36, l, 0.2, PO_C.brass); poAt(s, 0, yb - l, 4.6, 0, () => { poLit(s, "own", () => poDisc(s, 0, 0, 1.6, PO_C.saffron, -1, 0.2, 10)); s.cyl(0, 0, 0, 1.7, 0.3, PO_C.brass, 10, Math.PI / 2, 0); }); }, L.M(5));
  s.box(m * 3.6, yr - k * 3.6 + 1.6, -4, 1.7, 5, 1.7, PO_C.brick); s.box(m * 3.6, yr - k * 3.6 + 4.2, -4, 2.2, 0.5, 2.2, L.trim);
});
// The Small Print: a contract office, let on terms that turned out to be different higher up.
const posTwist = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.4 * PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, n = Math.max(7, Math.round(L.floors / 2)), H = (L.h - y1) / n, turn = m * n * (0.24 + 0.08 * L.M(2)), S = poRect(12.4, 12.4), at = (q: number) => poScale(S, 1.02 - 0.42 * Math.sin(q * Math.PI * 0.62), turn * q, 0.82 - 0.3 * Math.sin(q * Math.PI * 0.62));
  posFoot(s, L, poRect(L.w, L.d, 1.2), y1, L.c2, [0, 1, 0]);
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), y = y1 + i * H; for (let e = 0; e < 4; e++) poWalls(s, p, q, y, y + H, e % 2 ? L.c2 : L.c, poTile(PO.SASH, PO_TRIM.cream), 2.6, PO_FLOOR, [e]); }
  const T = at(1); poLid(s, T, L.h, POS_LID); poWalls(s, poScale(T, 0.94), poScale(T, 0.5, m * 0.5), L.h + 0.1, L.h + 4, L.roof, PO.SCALE); poWalls(s, poScale(T, 0.5, m * 0.5), poScale(T, 0.03, m * 1.2), L.h + 4, L.h + 11, L.roof, PO.SCALE); s.ico(0, L.h + 11.2, 0, 0.7, PO_C.brass);
});

export const SCIFISHOP_TYPES: Record<string, BuildingType> = {
  posStairStore: { draw: posStairStore, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [11, 17], mats: ["tile"], corner: "may" },
  posMarket: { draw: posMarket, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [9, 12], mats: ["tile"], corner: "may" },
  posArcade: { draw: posArcade, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [15, 26], mats: ["tile"], corner: "may" },
  posTin: { draw: posTin, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [11, 20], mats: ["tile"], corner: "may" },
  posCabinet: { draw: posCabinet, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [12, 24], mats: ["tile"], corner: "may" },
  posBank: { draw: posBank, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [6, 9], mats: ["tile"], corner: "may" },
  posLean: { draw: posLean, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [14, 24], mats: ["tile"], corner: "may" },
  posTypist: { draw: posTypist, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [12, 20], mats: ["tile"], corner: "may" },
  posLamp: { draw: posLamp, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [10, 15], mats: ["tile"], corner: "may" },
  posLadle: { draw: posLadle, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 14], mats: ["tile"], corner: "may" },
  posStack: { draw: posStack, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [7, 12], mats: ["tile"], corner: "may" },
  posHats: { draw: posHats, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [8, 12], mats: ["tile"], corner: "may" },
  posCuckoo: { draw: posCuckoo, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 14], mats: ["tile"], corner: "may" },
  posTwist: { draw: posTwist, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [15, 26], mats: ["tile"], corner: "may" },
};
