// Overpost's kit: what its buildings are made of. The city is what a post office grew into, so its walls are glazed tile, its windows
// pigeonholes and portholes, and its fittings brass, string and stamps.
//
// GUIDE FOR DESIGNERS
//
// 1. A building is a type in a table `<NAME>_TYPES` (at the foot of scifi/examples.ts there is one to copy), listed in designs/all.ts.
//    Its `draw` is `(b, _g, s) => poLot(b, s, (L) => { ... })`. In L's frame x runs along the front, +z points OUT to the street the
//    building fronts, y 0 is the top of the deck, and (0, 0) is the middle of the lot. The front wall stands at z = L.d / 2.
// 2. Lots (w by d): great 33.2 x 33.2, slab 33.2 x 16, small 16 x 16. The floors are 3.6 m (PO_FLOOR). L.h is the height asked for.
//    From 5 m up a building may reach out over the walkway by up to 3 m, but never within 6 m to either side of a door (L.door) under
//    14 m up, where a ship hovers. Every side is seen from a ship, and so is the roof: design them all.
// 3. A **ring** is a footprint: poRect(w, d, cut), poRound(w, d, r), poGon(sides, r). Shape it with poScale(R, k, turn), poGrow(R, e) and
//    poMove(R, dx, dz). Walls go from one ring to another with as many corners, so a wall may taper, lean, twist or overhang:
//      poBlock(s, lo, hi, y0, y1, colour, poTile(PO.SASH, PO_TRIM.cream), roofColour)     walls and a lid
//      poWalls(...)  walls alone     poLid(s, R, y, colour)  a flat top     poLedge(s, R, y, out, high, colour)  a ledge round it
//      poBand(s, R, y, high, PO_C.red, poTile(PO.AIRMAIL))  a painted band     poHoleWall(...)  a slab with a round hole through it
// 4. Windows are painted by the wall's tile: poTile(pattern, trim) with the patterns of PO and trims of PO_TRIM (src/city-scifi/scifi-tiles.ts).
//    They come whole, one to about 2.8 m (pass `bay` and `floor` for others), and light up by themselves after dark.
//    Keep big walls quiet: windows on two or three sides or in strips, and plain PO.GLAZE elsewhere, so that the outline and one or two large
//    features lead. A quiet wall beside a busy one gives depth.
// 5. Pieces for a wall are drawn in a frame of their own on it: poOn(s, ring, side, y, along, () => { ... }) or poAt(s, x, y, z, yaw, ...).
//    There x runs right, y up and z out of the wall. Side 0 of a ring is its front, or for a ring with cut corners sides 0, 2, 4 and 6
//    are its front, right, back and left. poSignBoard(s, x, y, w, name) is a painted sign of scifi-adverts.ts SCIFI_SIGNS. All the pieces below that take (s, x, y, ...) are drawn in such a frame.
// 6. Every building draws its own delivery entrance: poEntrance(s, L.door, 0, ...) in the front wall's frame, and more on other sides or higher
//    up if it wants. It is a solid wall 4.6 m wide with a door 1.6 x 2.6 m, and nothing may stand in front of it.
// 7. Teeth, shops, railings, brackets and flowers leave themselves out from afar. Budget: 1,500 triangles a building on average, 600 of them left from afar. A wall's side is 2, a ledge's 6, a box 12, a pipe's length 12.
//    Wrap small things in poFine(s, () => { ... }), and they are left out past 110 m. Spend on the outline first.
// 8. Colours: L.c is the main tile, L.trim the trim's colour, L.c2 the second colour, L.roof the roof's. PO_C has them by name. Brass is
//    for small fittings. L.M(k) is a number from 0 to 1 that differs from one model of the type to the next. Use it for choices.
// 9. Walls: a plain stretch over 8 m wide is given one large piece by poLot itself (an old advert, a stamp, a ladder or a pipe), so leave it
//    plain and do not fill it.
// 10. Look at it: make scifisheet TYPES=poHeroGreat,poHeroSlab puts each type on a picture by day, from behind and above, and at night, with its
//    triangles near and far in the log. A design file holds only imports, types, functions and constants: no `new`, `switch`, `class`,
//    regular expressions or `try` (docs/building-tables.md), and no name may be used twice in the whole scene, so give yours a prefix.
//
//   const pxTeaHouse = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
//     const R = poRect(L.w - 2, L.d - 2, 2.5), top = poScale(R, 0.8);
//     poBlock(s, R, R, 0, PO_FLOOR, L.c2, PO.GLAZE, L.roof);
//     poWalls(s, R, top, PO_FLOOR, L.h, L.c, poTile(PO.PORT, PO_TRIM.cream));
//     poHip(s, top, L.h, 4, 0.3, L.roof); poLedge(s, top, L.h - 0.3, 0.6, 0.6, L.trim);
//     poOn(s, R, 0, 0, 0, () => { poEntrance(s, L.door, 0, L.c2, L.trim); poShop(s, 7, 0, 4, 3, 5, L.c, L.accent); });
//   });
import type { Batch } from "../../../src/geom.ts";
import { BLOCK, CURB_H } from "../../../src/grid.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import type { PO_ICON } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBareWalls, poBeam, poDark, poDisc, poFine, poFrame, poGon, poGrow, poIcon, poLedge, poLid, poLit, poMix, poOn, poPanel, poPipe, poRect, poRound, poScale, poSide, poStar, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import { hash2 } from "../../../src/rng.ts";
import { FRONT_NODE, FWD, frontPt } from "../../../src/shapes.ts";
import type { Building } from "../../../src/streetbuild.ts";

export const PO_C = { red: 0xe4572e, saffron: 0xf2b632, ink: 0x27406b, teal: 0x3f7f86, brick: 0xc2483a, plum: 0x7a3550, apricot: 0xe88a4a, cream: 0xf0dfb8, brass: 0xc99a3b,
  green: 0x5f8a52, mint: 0xa8d0b8, kraft: 0xc89a6a, stone: 0xb5a07c, iron: 0x3a3a48, dark: 0x2a2433, lamp: 0xffe0a0, leaf: 0x6f9a4a, wax: 0xa8242c };

// What a great plain wall is given (poBareWalls finds them): one large thing, a stretch w by h m being free for it. `kind` is an old advert painted
// on the wall and faded, a stamp, a ladder to a hatch, or a pipe with sorting boxes on it.
const PO_PICTURES = ["letter", "cup", "hat", "key", "fish", "umbrella", "ladder", "bowl", "moon", "shears", "boot", "bed"] as const;
const poWallPiece = (s: Batch, w: number, h: number, c: number, kind: number, pick: number) => {
  const pale = (c >> 16 & 255) + (c >> 8 & 255) + (c & 255) > 480, other = pale ? [PO_C.teal, PO_C.brick, PO_C.ink][pick % 3] : [PO_C.cream, PO_C.saffron, PO_C.mint][pick % 3], icon = PO_PICTURES[pick];
  if (kind === 0) {          // the advert: a field in the paint's colour, worn into the wall's, a picture and what is left of two lines of lettering
    const W = Math.min(w - 1.4, 11), H = Math.min(h - 1.6, 7.5), y = (h - H) / 2, a = poMix(c, other, 0.5), d = poMix(c, other, 0.14), k = Math.min(H * 0.86, W * 0.5);
    poPanel(s, 0, y, W, H, a); poFine(s, () => { poPanel(s, 0, y + 0.3, W - 0.6, H - 0.6, d, -1, 0.08); poPanel(s, 0, y + 0.5, W - 1, H - 1, a, -1, 0.11); poIcon(s, icon, -W / 2 + k / 2 + 0.6, y + (H - k) / 2, k, a, pale ? PO_TRIM.cream : PO_TRIM.ink, 0.14);
    [[0.62, 0.9, 0.4], [0.4, 0.5, 0.3], [0.24, 0.5, 0.36]].forEach(([q, t, l]) => poPanel(s, W * 0.24, y + H * q, W * l, t, d, -1, 0.17)); });
  } else if (kind === 1) {   // the stamp
    const H = Math.min(h - 1.4, 7.5), W = Math.min(w - 2, H * 0.8); poStamp(s, 0, h / 2, W, H, pale ? other : PO_C.brick, icon);
  } else if (kind === 2) {   // the ladder
    const H = h - 1.2, x = pick % 2 ? 1.4 : -1.4; poFine(s, () => { for (const e of [-0.55, 0.55]) s.boxOpen(3, x + e, H / 2, 0.3, 0.16, H, 0.16, PO_C.brass);
    for (let i = 1; i * 0.8 < H; i++) s.boxFaces(0b010100, x, i * 0.8, 0.3, 1.1, 0.14, 0.12, PO_C.brass); });
    poPanel(s, x, H - 3.2, 2.6, 3, poDark(other, 0.8), -1, 0.08); poPanel(s, x, H - 2.9, 2, 2.4, other, -1, 0.12); poDisc(s, x - 0.6, H - 1.7, 0.16, PO_C.brass, -1, 0.16, 6);
    const r = Math.min(2, h * 0.22); poRoundel(s, -x * 2.1, h * 0.55, r, other, PO_C.cream);
  } else {                   // the pipe, with its boxes
    const x = pick % 2 ? w * 0.18 : -w * 0.18; poRiser(s, x, 0.1, h - 0.4, 0.5, other); poRiser(s, x + 1.3, 0.1, h * 0.62, 0.3, PO_C.brass);
    [0.24, 0.58].forEach((q, i) => { s.boxOpen(5, x, h * q, 0.7 - i * 0.025, 3.6 - i * 0.1, 2.4, 1.4 - i * 0.05, i ? PO_C.brick : other); poFine(s, () => { poPanel(s, x, h * q + 0.1, 2.6, 0.4, PO_C.dark, -1, 1.44); poPanel(s, x, h * q - 0.8, 1.6, 0.6, PO_C.cream, -1, 1.44); }); });
  }
};

export interface PoLot {
  s: Batch; b: Building; w: number; d: number; floors: number; h: number;
  door: number;   // the delivery door's place along the front (x)
  c: number; c2: number; trim: number; accent: number; roof: number;
  M: (k: number) => number;
  shut: (q: number) => boolean;   // whether its front, right, back or left (q 0 to 3) faces the lot 1.2 m behind it or beside it, where nothing may stand out
}
export function poLot(b: Building, s: Batch, draw: (L: PoLot) => void) {
  const n0 = s.mark(), mid = (b.a0 + b.a1) / 2, [ox, oz] = frontPt(b.side, mid, b.n0 + b.d / 2), [fx, fz] = FWD[FRONT_NODE[b.side][2]];
  const right = mid > BLOCK / 2, small = b.a1 - b.a0 < 20;
  draw({ s, b, shut: (q) => (q === 2 ? b.d < 20 : q > 0 && small && right === (q === 1)), w: b.a1 - b.a0, d: b.d, floors: b.floors, h: b.floors * PO_FLOOR, door: mid - b.door, c: b.wall, c2: b.accent, trim: b.trim, accent: b.accent, roof: b.roof, M: (k) => hash2(b.model, k, 0xf1, 0x33) });
  poBareWalls(s, n0, (w, h, c, i) => poWallPiece(s, w, h, c, Math.floor(hash2(b.model, i, 0xf7, 0x35) * 4 + i) % 4, Math.floor(hash2(b.model, i, 0xf8, 0x36) * 12)));
  s.footFrom(n0, 0, 16, 15, PO.BLANK); s.shadeFrom(n0, 0, b.floors * PO_FLOOR, 0.84, 1.06);   // (lighter as it climbs out of the canyon)
  s.liftFrom(n0, CURB_H); s.transformFrom(n0, { ox, oz, rot: Math.atan2(fz, -fx) });
}

// ---- roofs, on a ring at height y ----
// A roof that slopes in on every side to k of the ring (0.02: a point) h m higher, with an eave. Tiled in scales.
export function poHip(s: Batch, R: PoRing, y: number, h: number, k: number, c: number, eave = 0.5) {
  const E = poGrow(R, eave), T = poScale(E, k);
  poLid(s, E, y, poDark(c, 0.5), true); poWalls(s, E, T, y, y + h, c, PO.SCALE, PO_BAY, PO_BAY);
  if (k > 0.05) poLid(s, T, y + h, poDark(c, 0.85));
}
// A bell-shaped roof in three slopes, with a brass ball on it.
export function poBell(s: Batch, R: PoRing, y: number, h: number, c: number, eave = 0.6) {
  const E = poGrow(R, eave), A = poScale(E, 0.86), B = poScale(E, 0.5), T = poScale(E, 0.06);
  poLid(s, E, y, poDark(c, 0.5), true);
  poWalls(s, E, A, y, y + h * 0.14, c, PO.SCALE, PO_BAY, PO_BAY); poWalls(s, A, B, y + h * 0.14, y + h * 0.58, c, PO.SCALE, PO_BAY, PO_BAY); poWalls(s, B, T, y + h * 0.58, y + h, c, PO.SCALE, PO_BAY, PO_BAY);
  const [x, z] = poMiddle(R); poFine(s, () => s.ico(x, y + h + 0.35, z, 0.5, PO_C.brass));
}
export const poMiddle = (R: PoRing): [number, number] => { let x = 0, z = 0; for (const p of R) { x += p[0]; z += p[1]; } return [x / R.length, z / R.length]; };
// A gable over a w by d box round (x, z), its ridge along x (or along z, `across`), its ends in the wall's colour.
export function poGable(s: Batch, x: number, z: number, w: number, d: number, y: number, h: number, c: number, wall: number, across = false, eave = 0.5) {
  poAt(s, x, y, z, across ? Math.PI / 2 : 0, () => {
    const a = (across ? d : w) / 2, b = (across ? w : d) / 2, e = b + eave, f = -h * eave / b, U = Math.max(1, Math.round(2 * a / PO_BAY)), V = Math.max(1, Math.round(Math.hypot(b, h) / PO_BAY)), g = a + eave * 0.6;
    for (const k of [1, -1]) {
      s.poly([[-g * k, f, e * k], [g * k, f, e * k], [g * k, h, 0], [-g * k, h, 0]], [[0, 0], [U, 0], [U, V], [0, V]], c, PO.SCALE);
      s.poly([[g * k, f, e * k], [-g * k, f, e * k], [-g * k, h - 0.02, 0], [g * k, h - 0.02, 0]], null, poDark(c, 0.45));
      s.poly([[a * k, 0, b * k], [a * k, 0, -b * k], [a * k, h, 0]], [[0, 0], [b, 0], [b / 2, h / 2]], wall, PO.GLAZE);
    }
  });
}
// A half-barrel vault over a w by d box round (x, z), its ridge along x (or z). PO.GRID tiles make it a glasshouse.
export function poVault(s: Batch, x: number, z: number, w: number, d: number, y: number, h: number, c: number, tile: number, across = false) {
  poAt(s, x, y, z, across ? Math.PI / 2 : 0, () => {
    const a = (across ? d : w) / 2, b = (across ? w : d) / 2, N = 8, U = Math.max(1, Math.round(2 * a / PO_BAY)), P = Array.from({ length: N + 1 }, (_, i) => [Math.cos(i / N * Math.PI) * b, Math.sin(i / N * Math.PI) * h]);
    for (let i = 0; i < N; i++) s.poly([[-a, P[i][1], P[i][0]], [a, P[i][1], P[i][0]], [a, P[i + 1][1], P[i + 1][0]], [-a, P[i + 1][1], P[i + 1][0]]], [[0, i], [U, i], [U, i + 1], [0, i + 1]], c, tile);
    for (const k of [1, -1]) { const Q = P.map((p) => [k * a, p[1], p[0] * k]); s.poly(Q, Q.map((p) => [p[2] / PO_BAY + 20, p[1] / PO_BAY]), c, tile); }
  });
}

// ---- edges ----
// Teeth along the top of a ring at y, as a stamp's edge has: blocks w m wide and as far apart. 10 triangles a tooth.
export function poTeeth(s: Batch, R: PoRing, y: number, c: number, w = 1.2, h = 0.9, deep = 0.45) {
  for (let i = 0; i < R.length; i++) poOn(s, R, i, y, 0, (l) => poFine(s, () => {
    const n = Math.floor((l + w * 0.4) / (2 * w)); if (n < 1) return;
    for (let k = 0; k < n; k++) s.boxOpen(3, ((k + 0.5) / n - 0.5) * l, h / 2, -deep / 2 + 0.02, w, h, deep, c);
  }));
}
// Brackets under a ledge or an overhang round a ring, their tops at y, one to about `step` m. 8 triangles each.
export function poBrackets(s: Batch, R: PoRing, y: number, out: number, h: number, c: number, step = 3) {
  for (let i = 0; i < R.length; i++) poOn(s, R, i, y, 0, (l) => { const n = Math.floor(l / step); for (let k = 0; k < n; k++) poBracket(s, ((k + 0.5) / n - 0.5) * l, 0, out, h, 0.4, c); });
}
export function poBracket(s: Batch, x: number, y: number, out: number, h: number, w: number, c: number) {
  const a = x - w / 2, b = x + w / 2;
  s.poly([[a, y - h, 0], [b, y - h, 0], [b, y, out], [a, y, out]], null, c);
  s.poly([[b, y - h, 0], [b, y, 0], [b, y, out]], null, poDark(c, 0.85)); s.poly([[a, y - h, 0], [a, y, out], [a, y, 0]], null, poDark(c, 0.85));
}

// ---- pieces on a wall: (x, y) is the middle of a piece's foot unless it says otherwise ----
// A delivery entrance: a solid wall 4.6 m wide with a framed door 1.6 x 2.6 m in its middle, a canopy, a lamp and a postmark over it. `y` is its
// doorstep, at any height; above the deck it has a landing `step` m deep under it. The crews' door stands in the same opening.
export function poEntrance(s: Batch, x: number, y: number, c: number, trim: number, door: number = PO_C.red, step = 0) {
  const W = 0.8, H = 2.6, o = 0.34, full = 2.3, top = 4.3;
  for (const k of [-1, 1]) s.boxOpen(5, x + k * (W + full) / 2, y + top / 2, o / 2, full - W, top, o, c);
  s.boxOpen(5, x, y + (H + top) / 2, o / 2, 2 * W, top - H, o, c);
  poPanel(s, x, y, 2 * W, H, door, poTile(PO.FLAP, PO_TRIM.cream), 0.08);
  poFine(s, () => {
  poFrame(s, x, y + 0.02, 2 * W - 0.04, H - 0.04, 0.28, o + 0.14, trim, false);   // (2 cm inside the opening, so that its inner sides hide the wall's, and its feet as far off the wall's foot.)
  s.box(x, y + top + 0.12, o / 2 + 0.05, 2 * full + 0.4, 0.3, o + 0.3, trim);
  // (The canopy: a striped slope on two brackets.)
  s.poly([[x - 1.9, y + 3.0, 1.75], [x + 1.9, y + 3.0, 1.75], [x + 1.9, y + 3.5, o], [x - 1.9, y + 3.5, o]], [[0, 0], [3, 0], [3, 1], [0, 1]], door, poTile(PO.STRIPE, PO_TRIM.cream));
  s.poly([[x + 1.9, y + 2.98, 1.75], [x - 1.9, y + 2.98, 1.75], [x - 1.9, y + 3.48, o], [x + 1.9, y + 3.48, o]], null, poDark(trim, 0.6));
  s.poly([[x - 1.9, y + 2.72, 1.76], [x + 1.9, y + 2.72, 1.76], [x + 1.9, y + 3.0, 1.76], [x - 1.9, y + 3.0, 1.76]], [[0, 0], [3, 0], [3, 0.3], [0, 0.3]], door, poTile(PO.STRIPE, PO_TRIM.cream));
  poLit(s, "lamp", () => { for (const k of [-1, 1]) s.box(x + k * 1.65, y + 2.35, o + 0.16, 0.26, 0.42, 0.26, PO_C.lamp); });
  });
  if (step > 0) { s.box(x, y - 0.2, step / 2, 2 * full + 0.4, 0.4, step, trim); for (const k of [-1, 1]) poBracket(s, x + k * 1.6, y - 0.4, step * 0.85, 1.4, 0.4, poDark(trim, 0.8)); }
}
// A letter-flap door by itself, w by h, painted in `c`: a way in for people, a hatch, or a whole wall that is one big flap.
export function poFlapDoor(s: Batch, x: number, y: number, w: number, h: number, c: number, trim: number) { poPanel(s, x, y, w, h, c, poTile(PO.FLAP, PO_TRIM.cream), 0.06); poFrame(s, x, y, w, h, w * 0.11, 0.3, trim, false); }
// A round window of radius r (its middle at (x, y)), in a collar. 40 triangles.
export function poEye(s: Batch, x: number, y: number, r: number, frame: number, tile: number = PO.GRID) { poDisc(s, x, y, r, frame, tile, 0.08); poHoop(s, x, y, r, r * 0.22, 0.4, frame); }
// A hoop round (x, y) that stands `deep` m off the wall: r its inside, t its thickness.
export function poHoop(s: Batch, x: number, y: number, r: number, t: number, deep: number, c: number, seg = 12) {
  for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, P = (q: number, g: number, z: number) => [x + Math.cos(g) * q, y + Math.sin(g) * q, z], R = r + t;
    s.poly([P(r, a, deep), P(R, a, deep), P(R, b, deep), P(r, b, deep)], null, c); poFine(s, () => s.poly([P(R, a, 0), P(R, b, 0), P(R, b, deep), P(R, a, deep)], null, poDark(c, 0.8)));
  }
}
// A disc sign of radius r standing off the wall: a postmark, or with PO.CLOCK a clock (which glows after dark).
export function poRoundel(s: Batch, x: number, y: number, r: number, c: number, rim: number = PO_C.brass, tile: number = poTile(PO.POSTMARK, PO_TRIM.cream), o = 0.3) { poDisc(s, x, y, r, c, tile, o); poHoop(s, x, y, r, r * 0.12, o + 0.1, rim); }
export function poClock(s: Batch, x: number, y: number, r: number, rim: number = PO_C.brass, o = 0.35) { poHoop(s, x, y, r, r * 0.14, o + 0.12, rim); poLit(s, "own", () => poDisc(s, x, y, r, 0xfff0cc, -1, o - 0.05)); poDisc(s, x, y, r * 0.99, PO_C.cream, poTile(PO.CLOCK, PO_TRIM.white), o); }
// A sign in the shape of a stamp, w by h, its edge toothed, with a shop sign's picture (PO_ICON) on it. (x, y) is its middle.
export function poStamp(s: Batch, x: number, y: number, w: number, h: number, c: number, icon: keyof typeof PO_ICON, paper: number = PO_C.cream, o = 0.25) {
  const pts: [number, number][] = [], n = Math.max(3, Math.round(w / 0.45)), m = Math.max(3, Math.round(h / 0.45)), t = 0.16, a = w / 2, b = h / 2;
  const edge = (k: number, ax: number, ay: number, bx: number, by: number, inx: number, iny: number) => { for (let i = 0; i < k * 2; i++) { const q = i / (k * 2), u = i % 2 * t; pts.push([ax + (bx - ax) * q + inx * u, ay + (by - ay) * q + iny * u]); } };
  edge(n, -a, -b, a, -b, 0, 1); edge(m, a, -b, a, b, -1, 0); edge(n, a, b, -a, b, 0, -1); edge(m, -a, b, -a, -b, 1, 0);
  s.boxOpen(5, x, y, o / 2 - 0.03, w * 0.9, h * 0.9, o, poDark(paper, 0.7)); poPanel(s, x, y - h / 2, w * 0.96, h * 0.96, paper, -1, o - 0.01); poFine(s, () => poStar(s, x, y, pts, paper, o));
  const k = Math.min(w, h) * 0.76; poPanel(s, x, y - h * 0.41, w * 0.8, h * 0.82, c, -1, o + 0.03); poFine(s, () => poIcon(s, icon, x, y - k / 2, k, c, 0, o + 0.06));
}
// The same standing out from the wall on an arm, seen by those who fly along the street. (x, y) is where the arm meets the wall.
export function poStampOut(s: Batch, x: number, y: number, w: number, h: number, c: number, icon: keyof typeof PO_ICON) {
  poBeam(s, [x, y, 0], [x, y, w + 0.5], 0.16, PO_C.iron);
  for (const k of [1, -1]) poAt(s, x, y - h / 2 - 0.1, w / 2 + 0.4, k * Math.PI / 2, () => poStamp(s, 0, 0, w, h, c, icon, PO_C.cream, 0.1));
}
// An envelope's face w by h, its flap down and a wax seal on it: a sign, a gable or a whole shop's front.
export function poEnvelope(s: Batch, x: number, y: number, w: number, h: number, c: number = PO_C.cream, o = 0.2) {
  const a = w / 2, d = poDark(c, 0.62), z = o + 0.04;
  s.boxOpen(5, x, y + h / 2, o / 2, w, h, o, c);
  s.poly([[x - a, y + h, z], [x, y + h * 0.4, z], [x + a, y + h, z]], null, d); s.poly([[x - a * 0.9, y + h, z + 0.05], [x, y + h * 0.47, z + 0.05], [x + a * 0.9, y + h, z + 0.05]], null, poMix(c, 0xffffff, 0.25));
  poWax(s, x, y + h * 0.47, h * 0.12, z + 0.1);
}
export function poWax(s: Batch, x: number, y: number, r: number, o = 0.1, c: number = PO_C.wax) { poStar(s, x, y, Array.from({ length: 14 }, (_, i) => { const g = i / 14 * Math.PI * 2, q = r * (i % 2 ? 0.88 : 1.12); return [Math.cos(g) * q, Math.sin(g) * q] as [number, number]; }), c, o); poDisc(s, x, y, r * 0.62, poDark(c, 1.25), -1, o + 0.05, 8); }
// A balcony w wide and `out` m deep, its floor at y, on two brackets, with a railing (`solid`: a parapet in `c`).
export function poBalcony(s: Batch, x: number, y: number, w: number, out: number, c: number, rail: number = PO_C.brass, solid = false) {
  s.boxOpen(5, x, y - 0.16, out / 2, w, 0.32, out, c); poFine(s, () => { for (const k of [-1, 1]) poBracket(s, x + k * (w / 2 - 0.4), y - 0.3, out * 0.8, 1.1, 0.35, poDark(c, 0.8)); });
  if (solid) { s.boxOpen(5, x, y + 0.5, out - 0.1, w, 1, 0.2, c); for (const k of [-1, 1]) s.box(x + k * (w / 2 - 0.1), y + 0.5, out / 2, 0.2, 1, out, c); return; }
  poFine(s, () => poRailing(s, [[x - w / 2, y, 0], [x - w / 2, y, out], [x + w / 2, y, out], [x + w / 2, y, 0]], rail));
}
// A railing 1 m high through `pts` at its foot: a rail, a lower rail and posts.
export function poRailing(s: Batch, pts: readonly PoP3[], c: number = PO_C.brass, step = 1.6) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / step)), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
    s.box(mx, a[1] + 1.02, mz, l + 0.1, 0.12, 0.14, c, yaw); s.box(mx, a[1] + 0.5, mz, l, 0.07, 0.07, c, yaw);
    for (let k = 0; k <= n; k++) if (k || !i) s.boxFaces(0b110011, a[0] + (b[0] - a[0]) * k / n, a[1] + 0.5, a[2] + (b[2] - a[2]) * k / n, 0.1, 1, 0.1, c);
  }
}
// An awning w wide over a shop, its top at y, `out` m deep, in stripes of c and the trim. A round one is a quarter barrel.
export function poAwning(s: Batch, x: number, y: number, w: number, out: number, c: number, trim: number = PO_TRIM.cream, round = false) {
  const a = w / 2, U = Math.max(2, Math.round(w / 1.4)), P = round ? [[0, 0], [out * 0.5, -0.14], [out * 0.87, -0.5], [out, -1.05]] : [[0, 0], [out, -0.75]], V = P.length - 1, T = poTile(PO.STRIPE, trim), e = P[V];
  for (let i = 0; i < V; i++) s.poly([[x - a, y + P[i + 1][1], P[i + 1][0]], [x + a, y + P[i + 1][1], P[i + 1][0]], [x + a, y + P[i][1], P[i][0]], [x - a, y + P[i][1], P[i][0]]], [[0, 0], [U, 0], [U, 1], [0, 1]], c, T);
  s.poly([[x - a, y + e[1] - 0.35, out], [x + a, y + e[1] - 0.35, out], [x + a, y + e[1], out], [x - a, y + e[1], out]], [[0, 0], [U, 0], [U, 0.3], [0, 0.3]], c, T);
  s.poly([[x + a, y + e[1], out], [x - a, y + e[1], out], [x - a, y - 0.02, 0], [x + a, y - 0.02, 0]], null, poDark(c, 0.5));
}
// A window box w wide with flowers. (It is fine.)
export function poFlowers(s: Batch, x: number, y: number, w: number, c: number, box: number = PO_C.kraft) {
  const n = Math.max(2, Math.round(w / 1.1));
  poFine(s, () => { s.boxOpen(5, x, y + 0.2, 0.3, w, 0.4, 0.6, box); for (let i = 0; i < n; i++) s.ico(x + ((i + 0.5) / n - 0.5) * w, y + 0.55, 0.32, 0.5, i % 2 ? PO_C.leaf : c, 0.8, i); });
}
// A lamp on a bracket, its foot at the wall.
export function poWallLamp(s: Batch, x: number, y: number, out = 0.9) { poBeam(s, [x, y, 0], [x, y + 0.25, out], 0.1, PO_C.brass); s.cone(x, y + 0.2, out, 0.42, 0.34, PO_C.teal, 8); poLit(s, "lamp", () => s.ico(x, y - 0.08, out, 0.26, PO_C.lamp)); }
// A pipe up a wall from y0 to y1 with brass collars, `r` thick, going into the wall at both ends.
export function poRiser(s: Batch, x: number, y0: number, y1: number, r: number, c: number, band: number = PO_C.brass) { const o = r * 1.6; poPipe(s, [[x, y0, -0.1], [x, y0 + 0.02, o], [x, y1, o], [x, y1 + 0.02, -0.1]], r, c, band); }
// Where a people tube goes into a wall: a collar with a hole 3.2 m across in it, its middle at (x, y). The tube ends 0.3 m out from the wall.
export function poTubeCollar(s: Batch, x: number, y: number, c: number, r = 1.6) {
  poHoop(s, x, y, r + 0.12, 0.62, 0.7, c, 14); poHoop(s, x, y, r - 0.02, 0.2, 0.86, PO_C.brass, 14); poLit(s, "dim", () => poDisc(s, x, y, r + 0.14, 0x8a6a48, -1, 0.06, 14));
  poFine(s, () => { for (let i = 0; i < 7; i++) { const g = i / 7 * Math.PI * 2; s.box(x + Math.cos(g) * (r + 0.43), y + Math.sin(g) * (r + 0.43), 0.72, 0.18, 0.18, 0.16, PO_C.brass, 0); } });
}

// ---- things that stand on a roof or a deck, their foot at (x, y, z) ----
// A parcel w wide in paper c, tied with string, turned by `yaw`.
export function poParcel(s: Batch, x: number, y: number, z: number, w: number, c: number, yaw = 0, h = w * 0.7, d = w * 0.8) {
  poAt(s, x, y, z, yaw, () => { poWalls(s, poRect(w, d), poRect(w, d), 0, h, c, poTile(PO.PARCEL, PO_TRIM.cream), w / 2, h / 2); s.poly([[-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h, -d / 2], [-w / 2, h, -d / 2]], [[0, 0], [2, 0], [2, 2], [0, 2]], c, poTile(PO.PARCEL, PO_TRIM.cream)); });
}
// A cowl that turns its mouth to the street, r across: the Pneumatic Post's own chimney pot.
export function poCowl(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, yaw = 0) {
  poAt(s, x, y, z, yaw, () => { poPipe(s, [[0, 0, 0], [0, h - r, 0], [0, h - r * 0.3, r * 0.4], [0, h, r * 1.5]], r * 0.7, c, 0, 8); s.skin([[0, h - 0.02, r * 1.4], [0, h + r * 0.2, r * 2]], (i) => (i ? r * 1.35 : r * 0.72), () => PO_C.brass, 8); poAt(s, 0, h + r * 0.12, r * 1.75, 0, () => poDisc(s, 0, 0, r * 0.95, PO_C.dark, -1, 0, 8)); });
}
// A water barrel on legs.
export function poTank(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, roof: number) {
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.boxFaces(0b110011, x + i * r * 0.62, y + 0.9, z + j * r * 0.62, 0.22, 1.8, 0.22, PO_C.iron);
  const R = poGon(8, r, x, z); poWalls(s, R, R, y + 1.8, y + 1.8 + h, c, PO.BLANK); poFine(s, () => { for (const q of [0.2, 0.7]) poWalls(s, poGrow(R, 0.06), poGrow(R, 0.06), y + 1.8 + h * q, y + 1.8 + h * q + 0.22, PO_C.brass, PO.BLANK); }); poHip(s, R, y + 1.8 + h, r * 0.8, 0.04, roof, 0.25);
}
// A crane's arm over the edge, its foot at (x, y, z), with a parcel on its line `drop` m down.
export function poHoist(s: Batch, x: number, y: number, z: number, yaw: number, out: number, drop: number, c: number) {
  poAt(s, x, y, z, yaw, () => { poBeam(s, [0, 0, 0], [0, 3, 0], 0.4, c); poBeam(s, [0, 2.8, -0.8], [0, 3.1, out], 0.34, c); poFine(s, () => { poBeam(s, [0, 1.2, 0], [0, 3, out * 0.55], 0.22, c); poBeam(s, [0, 3.1, out - 0.1], [0, 3.1 - drop, out - 0.1], 0.08, PO_C.dark); }); poParcel(s, 0, 3.1 - drop - 1.4, out - 0.1, 1.8, PO_C.kraft, 0.4); });
}
// A flagpole h high with a pennant in airmail stripes.
export function poFlag(s: Batch, x: number, y: number, z: number, h: number, yaw = 0, c: number = PO_C.red) {
  poBeam(s, [x, y, z], [x, y + h, z], 0.18, PO_C.cream); poFine(s, () => s.ico(x, y + h + 0.1, z, 0.24, PO_C.brass));
  for (const k of [0, Math.PI]) poAt(s, x, y + h - 1.7, z, yaw + k, () => { const q = k ? -1 : 1, P = [[0, 0, 0.02], [q * 3.2, 0.55, 0.02], [q * 3.2, 1.0, 0.02], [0, 1.6, 0.02]]; s.poly(q > 0 ? P : [...P].reverse(), (q > 0 ? P : [...P].reverse()).map((p) => [Math.abs(p[0]) * 0.8, p[1] * 0.6]), c, poTile(PO.AIRMAIL, PO_TRIM.cream)); });
}
// A clipped bush, a tree in a tub, a bed of green.
export function poBush(s: Batch, x: number, y: number, z: number, r: number, c: number = PO_C.leaf) { s.ico(x, y + r * 0.7, z, r, c, 0.9, x); }
export function poTubTree(s: Batch, x: number, y: number, z: number, h: number, tub: number, leaf: number = PO_C.leaf) { const R = poGon(6, 0.7, x, z), Q = poGon(6, 0.9, x, z); poWalls(s, R, Q, y, y + 0.9, tub, PO.BLANK); poLid(s, Q, y + 0.86, 0x5a4030); poFine(s, () => poBeam(s, [x, y + 0.8, z], [x, y + h * 0.6, z], 0.2, 0x7a5a40)); s.ico(x, y + h * 0.72, z, h * 0.26, leaf, 1.05, z); s.ico(x + h * 0.1, y + h * 0.92, z + 0.1, h * 0.17, poMix(leaf, 0xffffff, 0.12), 1, x); }
// A skylight: a small ridge of glass that glows after dark.
export function poSkylight(s: Batch, x: number, y: number, z: number, w: number, d: number, c: number = PO_C.cream) { poWalls(s, poRect(w, d, 0, x, z), poRect(w, d, 0, x, z), y, y + 0.5, c, PO.BLANK); poWalls(s, poRect(w, d, 0, x, z), poRect(w, 0.1, 0, x, z), y + 0.5, y + 0.5 + d * 0.4, c, poTile(PO.GRID, PO_TRIM.cream), 2.2, 2.2); }

// ---- shops ----
// A shop front of kind k (0 to 13), w wide and h high (about 5 x 3.4), its foot at (x, y). c is its woodwork, c2 its awning or sign. Each
// kind has a shape of its own, told from the street before its sign is read:
//   0 awning and window    1 bow window       2 moon window        3 arcade of arches    4 hatch with a counter   5 teacup over the door   6 parcel stack
//   7 envelope front       8 pigeonhole case  9 clock over a door  10 glasshouse        11 barrel vault          12 umbrella              13 tall sign and slot door
export function poShop(s: Batch, x: number, y: number, w: number, h: number, k: number, c: number, c2: number) {
  const SH = poTile(PO.SHOP, PO_TRIM.cream), nw = Math.max(1, Math.round(w / 3)), a = w / 2, cream = PO_C.cream;
  const door = (at: number, dc: number) => poPanel(s, at, y, 1.2, 2.4, dc, poTile(PO.FLAP, PO_TRIM.cream), 0.08), window = (at: number, ww: number, y0 = 0.5, hh = h - 1.3) => poPanel(s, at, y + y0, ww, hh, c, SH, 0.07, Math.max(1, Math.round(ww / 1.5)), 2), board = (bc: number, icon: keyof typeof PO_ICON) => { s.boxOpen(5, x, y + h - 0.35, 0.2, w, 0.7, 0.4, bc); poIcon(s, icon, x, y + h - 0.75, 0.9, bc, 0, 0.44); };
  if (k === 0) { s.boxOpen(5, x, y + 0.25, 0.12, w, 0.5, 0.24, c); window(x - 0.7, w - 1.6); door(x + a - 0.75, c2); board(c, "hat"); poAwning(s, x, y + h - 0.7, w, 1.5, c2); }
  else if (k === 1) {
    const B: PoRing = [[x - a, 0], [x - a * 0.55, 1.2], [x + a * 0.55, 1.2], [x + a, 0]]; const L = (y0: number, y1: number, col: number, t: number) => { for (let i = 0; i < 3; i++) { const [px, pz, yaw, l] = poSide(B, i); poAt(s, px, y + y0, pz, yaw, () => poPanel(s, 0, 0, l, y1 - y0, col, t, 0, i === 1 ? 2 * nw : 1, t === SH ? 2 : 1)); } };
    L(0, 0.7, c, PO.BLANK); L(0.7, h - 0.7, c, SH); L(h - 0.7, h - 0.2, c2, PO.BLANK); poAt(s, x, y + h - 0.2, 0, 0, () => { const e = a * 0.55; s.poly([[-e, 0, 1.2], [e, 0, 1.2], [e, 0.9, 0], [-e, 0.9, 0]], null, c2); s.poly([[-a, 0, 0], [-e, 0, 1.2], [-e, 0.9, 0]], null, c2); s.poly([[e, 0, 1.2], [a, 0, 0], [e, 0.9, 0]], null, c2); }); poStampOut(s, x + a + 0.1, y + h + 0.6, 1.5, 1.8, c2, "umbrella");
  } else if (k === 2) { const r = Math.min(a, h / 2) - 0.25; s.boxOpen(5, x, y + h / 2, 0.1, w, h, 0.2, c); poAt(s, 0, 0, 0.2, 0, () => { poDisc(s, x, y + h / 2, r, c, SH, 0.04); poHoop(s, x, y + h / 2, r, 0.35, 0.5, c2, 14); poIcon(s, "moon", x + a - 0.6, y + h - 1.2, 1, c2); }); }
  else if (k === 3) { const n = Math.max(2, Math.round(w / 2)), q = w / n; for (let i = 0; i < n; i++) { const at = x - a + (i + 0.5) * q; poPanel(s, at, y + 0.1, q - 0.5, h - 0.9, cream, poTile(PO.SHOP, PO_TRIM.cream), 0.07, 1, 2); poStar(s, at, y + h - 1.25, [[-q / 2 + 0.2, 0], [q / 2 - 0.2, 0], [q * 0.32, 0.55], [0, 0.85], [-q * 0.32, 0.55]], c2, 0.2); } for (let i = 0; i <= n; i++) s.boxOpen(5, x - a + i * q, y + h / 2 - 0.2, 0.2, 0.42, h - 0.4, 0.4, c); s.boxOpen(5, x, y + h - 0.15, 0.25, w + 0.4, 0.3, 0.5, c2); }
  else if (k === 4) { s.boxOpen(5, x, y + 0.55, 0.45, w, 1.1, 0.9, c); s.box(x, y + 1.17, 0.55, w + 0.3, 0.14, 1.2, cream); window(x, w - 0.3, 1.25, h - 1.9); s.boxR(x, y + h - 0.35, 0.85, w, 0.14, 1.7, c2, -0.25, 0, 0); for (const q of [-1, 1]) poBeam(s, [x + q * (a - 0.15), y + 1.4, 0.1], [x + q * (a - 0.15), y + h - 0.4, 1.5], 0.09, PO_C.brass); poIcon(s, "bowl", x, y + 0.1, 0.9, c, 0, 0.94); }
  else if (k === 5) { window(x - 0.7, w - 1.6); door(x + a - 0.75, c2); s.boxOpen(5, x, y + h - 0.4, 0.3, w, 0.35, 0.6, c); poAt(s, x - a * 0.2, y + h - 0.2, 0.9, 0, () => { const O = poGon(8, 0.7), T = poGon(8, 1.25); poWalls(s, O, T, 0.1, 1.5, cream, PO.BLANK); poLid(s, poGon(8, 1.1), 1.35, 0x8a4a28); poLid(s, poGon(8, 1.6), 0.14, c2); poHoop(s, 1.45, 0.85, 0.28, 0.16, 0.2, cream, 8); }); }
  else if (k === 6) { door(x, c2); const P: [number, number, number, number][] = [[-a + 0.85, 0, 1.6, PO_C.kraft], [a - 0.8, 0, 1.5, 0xb98a5a], [-a + 0.9, 1.15, 1.35, 0xd8b080], [a - 0.75, 1.08, 1.2, PO_C.apricot], [-a + 0.8, 2.12, 1, PO_C.kraft], [a - 0.7, 1.95, 0.9, 0xd8b080]]; P.forEach(([px, py, pw, pc], i) => poParcel(s, x + px, y + py, 0.7, pw, pc, (i % 3 - 1) * 0.14)); s.boxOpen(5, x, y + h - 0.35, 0.2, w, 0.7, 0.4, c); poIcon(s, "letter", x, y + h - 0.85, 1.1, c, 0, 0.44); }
  else if (k === 7) { poEnvelope(s, x, y + 2.2, w, h - 1.2, cream, 0.42); window(x - 0.9, w - 2, 0.4, 1.7); door(x + a - 0.8, c2); }
  else if (k === 8) { s.boxOpen(5, x, y + h / 2, 0.35, w, h, 0.7, c); poPanel(s, x - 0.6, y + 0.6, w - 1.7, h - 1.1, c2, poTile(PO.PIGEON, PO_TRIM.cream), 0.74, Math.max(2, Math.round(w / 1.4)), 2); poAt(s, 0, 0, 0.7, 0, () => door(x + a - 0.65, c2)); s.box(x, y + h + 0.1, 0.4, w + 0.4, 0.3, 1.0, cream); }
  else if (k === 9) { door(x, c); window(x - a / 2 - 0.4, a - 1); window(x + a / 2 + 0.4, a - 1); s.boxOpen(5, x, y + h - 0.65, 0.25, w, 0.3, 0.5, c); s.poly([[x - 1.6, y + h - 0.5, 0.4], [x + 1.6, y + h - 0.5, 0.4], [x, y + h + 1.9, 0.4]], null, c2); poClock(s, x, y + h + 0.3, 0.75, PO_C.brass, 0.7); }
  else if (k === 10) { const B: PoRing = [[x - a, 1.3], [x + a, 1.3], [x + a, 0], [x - a, 0]], T: PoRing = [[x - a, 0.05], [x + a, 0.05], [x + a, 0], [x - a, 0]], G = poTile(PO.GRID, PO_TRIM.cream); poWalls(s, B, B, y, y + 0.6, c, PO.BLANK, PO_BAY, 3.6, [0, 1, 3]); poWalls(s, B, B, y + 0.6, y + h - 0.9, cream, G, 1.6, 1.6, [0, 1, 3]); poWalls(s, B, T, y + h - 0.9, y + h, cream, G, 1.6, 1.6, [0, 1, 3]); for (let i = 0; i < 3; i++) poBush(s, x + (i - 1) * a * 0.55, y + 0.4, 1.3, 0.34, i === 1 ? c2 : PO_C.leaf); }
  else if (k === 11) { poAt(s, x, y, 0, 0, () => { const N = 8, P = Array.from({ length: N + 1 }, (_, i) => [Math.cos(i / N * Math.PI) * a, 1.2 + Math.sin(i / N * Math.PI) * (h - 1.2)]); for (let i = 0; i < N; i++) s.poly([[P[i][0], P[i][1], 1.2], [P[i][0], P[i][1], 0], [P[i + 1][0], P[i + 1][1], 0], [P[i + 1][0], P[i + 1][1], 1.2]], [[i, 0], [i, 1], [i + 1, 1], [i + 1, 0]], c, poTile(PO.STRIPE, PO_TRIM.cream)); for (const q of [-1, 1]) s.box(q * (a - 0.12), 0.6, 0.6, 0.24, 1.2, 1.2, c); const Q = [[-a, 0], [a, 0], ...P]; s.poly(Q.map((p) => [p[0], p[1], 0.3]), Q.map((p) => [p[0] / 1.5 + 1, p[1] / h * 2]), c2, SH); }); }
  else if (k === 12) { window(x - 0.7, w - 1.6); door(x + a - 0.75, c); poAt(s, x, y + h - 0.6, 1.3, 0, () => { poBeam(s, [0, 0.6 - h, 0], [0, 1.2, 0], 0.14, PO_C.brass); const O = poGon(8, 2.3), T = poGon(8, 0.15); for (let i = 0; i < 8; i++) poWalls(s, O, T, 0, 1.1, i % 2 ? cream : c2, PO.BLANK, 9, 9, [i]); poLid(s, O, -0.01, poDark(c2, 0.5), true); }); }
  else { s.boxOpen(5, x, y + h / 2, 0.15, w, h, 0.3, c); poAt(s, 0, 0, 0.3, 0, () => { poPanel(s, x - a * 0.3, y + 0.5, w * 0.55, h - 1, c, poTile(PO.SLOT, PO_TRIM.cream), 0.05, 2, 1); door(x + a * 0.6, c2); }); s.boxOpen(5, x - a + 0.55, y + h + 1.2, 0.7, 1.16, 5, 1.4, c2); for (let i = 0; i < 3; i++) poIcon(s, i === 0 ? "boot" : i === 1 ? "key" : "shears", x - a + 0.55, y + h - 0.9 + i * 1.5, 1.05, c2, 0, 1.44); }
}
// A row of shops along a wall from x0 to x1 that leaves the delivery door at `door` clear, each about 7 m wide: one with a shape of its own (`pick(i)`
// gives its kind) next to one that is only a lit window and an awning, so that a row costs about 400 triangles and has quiet places.
export function poShopRow(s: Batch, x0: number, x1: number, y: number, door: number | null, pick: (i: number) => number, c: number, c2: number) {
  const run = (a: number, b: number, i0: number) => {
    const n = Math.max(1, Math.floor((b - a) / 6.2)), w = (b - a) / n; if (b - a < 3.6) return 0;
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * w, k = i0 + i, W = Math.min(w - 0.8, 6.4);
      // (From afar every shop is a lit window.)
      if (k % 2 === 0) { poPanel(s, x, y + 0.6, W * 0.6, 1.8, c2, poTile(PO.SHOP, PO_TRIM.cream), 0.04, 2, 2); poFine(s, () => poShop(s, x, y, W, 3.4, pick(k), c, c2)); continue; }
      poPanel(s, x, y + 0.5, W, 2.4, c2, poTile(PO.SHOP, PO_TRIM.cream), 0.07, Math.max(1, Math.round(W / 2)), 2); s.boxOpen(5, x, y + 0.25, 0.1, W, 0.5, 0.2, c2); poAwning(s, x, y + 3.3, W, 1.3, c2);
    }
    return n;
  };
  if (door === null) run(x0, x1, 0); else run(door + 2.7, x1, run(x0, door - 2.7, 0));
}
