// Overpost's kit: what its buildings are made of. The city is a freight port a thousand years on, so its walls are pressed hull, its
// windows are ports, capsules and ribbons, and its fittings are pods, collars, fins, dishes, reactors and neon.
//
// GUIDE FOR DESIGNERS
//
// 1. A building is a type in a table `<NAME>_TYPES` (at the foot of scifi/examples.ts there is one to copy), listed in designs/all.ts.
//    Its `draw` is `(b, _g, s) => poLot(b, s, (L) => { ... })`. In L's frame x runs along the front, +z points OUT to the street the
//    building fronts, y 0 is the top of the deck, and (0, 0) is the middle of the lot. The front of the lot is at z = L.d / 2.
// 2. Lots (w by d): great 33.2 x 33.2, slab 33.2 x 16, small 16 x 16. The floors are 3.6 m (PO_FLOOR). L.h is the height asked for.
//    From 5 m up a building may reach out over the walkway by up to 3 m, but never within 6 m to either side of a door (L.door) under
//    14 m up, where a ship hovers. L.shut(q) says which sides face a neighbour 1.2 m away, where nothing may stand out. Every side is
//    seen from a ship, and so are the roof and the underside of whatever hangs: design them all.
// 3. The OUTLINE comes first. It should be known as science fiction in black silhouette, be lumpy rather than symmetrical, and show that it grew
//    in stages: an old plain shaft, collars on it, and newer parts hung from them. It is a building whose trade shows in its machinery. It is
//    never a giant object, and it has no pitched roof, arch, awning, pennant, brick or clock face.
// 4. Round parts are turned: poTurn(s, x, z, y, [[radius, height, colour, tile], ...]) goes up the outside from step to step, and poShape has
//    ready outlines. poSaucer, poCollar, poPod, poFin, poGlassDome, poRingHouse, poCore, poPad, poDish, poAntennas and poStalk are the parts.
//    Flat parts go from one ring to another: poRect(w, d, cut), poRound(w, d, r), poGon(sides, r), shaped by poScale(R, k, turn), poGrow(R, e)
//    and poMove(R, dx, dz), then poWalls, poBlock and poLid.
// 5. The foot holds the delivery entrance and the shops, and there are three: poFoot (a plinth with a row of shops), poFootDrum (a lit drum with a
//    porch) and poFootLegs (a deck on four raked legs over an open floor). Take the one that your plan names, so that a street mixes them, or draw
//    your own with poEntrance(s, L.door, 0, ...) in the front wall's frame. The entrance is a solid wall 4.6 m wide with a door 1.6 x 2.6 m,
//    and nothing may stand in front of it.
// 6. Windows are painted by the wall's tile: poTile(pattern, trim) with the patterns of PO and trims of PO_TRIM (src/city-scifi/scifi-tiles.ts).
//    They come whole, one to about 2.8 m (pass `bay` and `floor` for others), and light up by themselves after dark. HULL, RIBS, BLANK and VENT have
//    none. A pattern's neon lines take the trim's colour, so CONDUIT, CIRCUIT, HABITAT, SHOP and DOOR want L.neonT, and the others PO_TRIM.hull.
//    Give the windows to one or two parts of the building and leave the others plain.
// 7. Pieces for a wall are drawn in a frame of their own on it: poOn(s, ring, side, y, along, () => { ... }), poAt(s, x, y, z, yaw, ...) or, on a
//    turned part, poRoundAt(s, x, z, r, y, yaw, ...). There x runs right, y up and z out of the wall. Side 0 of a ring is its front, or for a ring
//    with cut corners sides 0, 2, 4 and 6 are its front, right, back and left.
// 8. Neon: one building has one colour, L.neon (as a trim, L.neonT). Landing pads alone are always neonC. One line of it is the main one, on the
//    building's widest edge, and is at least 1 m high (poNeonRing's t is half of that), so that it is still seen 100 m off. The rest are few and
//    thin. poLit(s, how, ...) lights other things: "lamp" and "own" after dark, "always" by day too, which is for reactors and warning lights.
// 9. Colours: L.c is the main hull, L.c2 the second, L.roof the roof's, L.trim the trim's. PO_C has the bare hull in three depths, steel, dome glass
//    and the neons. Use the names and never a number. L.M(k) is a number from 0 to 1 that differs from one model of the type to the next.
// 10. Budget: 1,500 triangles a building on average, and 600 of them from afar. A turned step is 2 n for n sides (12 for a big part, 10 or 8 for a
//    small one), a wall's side 2, a box 12, a saucer 10 n, a pod 18. Wrap what is small in poFine(s, () => { ... }), and it is left out past
//    110 m. The parts that make the outline stay out of poFine.
// 11. poLot gives a flat plain wall over 8 m wide one large piece by itself (a neon picture, a cargo hatch, a conduit or a vent), so leave it plain.
// 12. Look at it: make scifisheet TYPES=poHeroGreat,poHeroSlab puts each type on a picture by day, from behind and above, and at night, with its
//    triangles near and far in list.txt. A design file holds only imports, types, functions and constants: no `new`, `switch`, `class`,
//    regular expressions or `try` (docs/building-tables.md), and no name may be used twice in the whole scene, so give yours a prefix.
//
//   const pxTeaHouse = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
//     const y1 = 8, m = L.M(1) < 0.5 ? 1 : -1;
//     poFootLegs(s, L, y1);
//     poTurn(s, 0, 0, y1, [[3, 0, L.c2, PO.HULL], [2.4, L.h - y1 - 7, L.c2, poTile(PO.CONDUIT, L.neonT)]], 8);
//     poSaucer(s, m * 1.6, 0, L.h - 8, 7.4, 7, 2.6, L.c, poTile(PO.PORT, PO_TRIM.hull), L.neon);
//     poAntennas(s, 0, L.h - 1.2, 0, 6, PO_C.steel, m);
//   });
import type { Batch } from "../../../src/geom.ts";
import { BLOCK, CURB_H } from "../../../src/grid.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import type { PO_ICON } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBareWalls, poBeam, poCollar, poDark, poDisc, poFine, poFrame, poGon, poGrow, poIcon, poLedge, poLid, poLit, poMix, poNeonBar, poNeonEdge, poNeonFrame, poNeonRing, poOn, poPanel, poPipe, poRect, poRoundAt, poScale, poStar, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import { hash2 } from "../../../src/rng.ts";
import { FRONT_NODE, FWD, frontPt } from "../../../src/shapes.ts";
import type { Building } from "../../../src/streetbuild.ts";

export const PO_C = { red: 0xe4572e, saffron: 0xf2b632, ink: 0x27406b, teal: 0x3f7f86, brick: 0xc2483a, plum: 0x7a3550, apricot: 0xe88a4a, cream: 0xf0dfb8, brass: 0xc99a3b,
  green: 0x5f8a52, mint: 0xa8d0b8, kraft: 0xc89a6a, stone: 0xb5a07c, iron: 0x3a3a48, dark: 0x2a2433, lamp: 0xffe0a0, leaf: 0x6f9a4a, wax: 0xa8242c,
  // The science fiction set: bare hull in three depths, fittings, dome glass, the four neons (PO_TRIM has the same four), a reactor's core and a warning light.
  hull: 0x8f97a8, hullMid: 0x626b82, hullDark: 0x3b4258, steel: 0xb9c2cf, glass: 0x2f8794, neonA: 0xff2f92, neonB: 0x22e6ea, neonC: 0xffa01e, neonD: 0x9dff3c, core: 0xc8fff2, warn: 0xff4a3a };
// A building's own neon, as a colour and as a trim: mostly the first two.
const PO_NEONS = [PO_C.neonA, PO_C.neonB, PO_C.neonC, PO_C.neonB, PO_C.neonA, PO_C.neonD], PO_NEON_TRIMS = [PO_TRIM.neonA, PO_TRIM.neonB, PO_TRIM.neonC, PO_TRIM.neonB, PO_TRIM.neonA, PO_TRIM.neonD];

// What a great plain wall is given (poBareWalls finds them): one large quiet thing, a stretch w by h m being free for it. `kind` is a neon picture on a dark
// plate, a cargo hatch behind hazard stripes, a run of conduit, or a vent.
const PO_PICTURES = ["letter", "cup", "robot", "atom", "fish", "saucer", "rocket", "bowl", "planet", "bolt", "eye", "pod"] as const;
const poWallPiece = (s: Batch, w: number, h: number, c: number, kind: number, pick: number) => {
  const dark = poDark(c, 0.55), n = PO_NEON_TRIMS[pick % 6];
  if (kind === 0) {          // the picture, with its frame of neon
    const k = Math.min(h - 1.8, w * 0.5, 6); s.boxOpen(5, 0, h / 2, 0.15, k + 0.7, k + 0.7, 0.3, PO_C.hullDark); poIcon(s, PO_PICTURES[pick], 0, (h - k) / 2, k, 0, n, 0.33); poNeonFrame(s, 0, (h - k) / 2, k, k, 0.22, PO_NEONS[pick % 6], 0.34);
  } else if (kind === 1) {   // the hatch
    const H = Math.min(h - 2, 5.6), W = Math.min(w - 2, 5.6); poPanel(s, 0, 0.6, W + 1.2, H + 1, PO_C.neonC, PO.HAZARD, 0.06, 4, 3); poPanel(s, 0, 1.1, W, H, c, poTile(PO.HATCH, n), 0.1, 1, 1);
  } else if (kind === 2) {   // the conduit, off to one side
    const x = (pick % 2 ? 1 : -1) * w * 0.26; poPanel(s, x, 0, 2.8, h, dark, poTile(PO.CONDUIT, n), 0.08, 2, h / PO_FLOOR); s.boxOpen(5, x, h * 0.5, 0.45, 3.3, 1.5, 0.9, dark);
  } else {                   // the vent
    const W = Math.min(w - 3, 8.4), H = Math.min(h * 0.46, 4.2); s.boxOpen(5, 0, h * 0.5, 0.2, W + 0.6, H + 0.6, 0.4, dark); poPanel(s, 0, h * 0.5 - H / 2, W, H, c, PO.VENT, 0.43, Math.round(W / 2.8), Math.max(1, Math.round(H / 2.1)));
  }
};

export interface PoLot {
  s: Batch; b: Building; w: number; d: number; floors: number; h: number;
  door: number;   // the delivery door's place along the front (x)
  c: number; c2: number; trim: number; accent: number; roof: number;
  neon: number; neonT: number;   // its own neon, as a colour and as a trim for poTile
  M: (k: number) => number;
  shut: (q: number) => boolean;   // whether its front, right, back or left (q 0 to 3) faces the lot 1.2 m behind it or beside it, where nothing may stand out
}
export function poLot(b: Building, s: Batch, draw: (L: PoLot) => void) {
  const n0 = s.mark(), mid = (b.a0 + b.a1) / 2, [ox, oz] = frontPt(b.side, mid, b.n0 + b.d / 2), [fx, fz] = FWD[FRONT_NODE[b.side][2]];
  const right = mid > BLOCK / 2, small = b.a1 - b.a0 < 20;
  draw({ s, b, shut: (q) => (q === 2 ? b.d < 20 : q > 0 && small && right === (q === 1)), w: b.a1 - b.a0, d: b.d, floors: b.floors, h: b.floors * PO_FLOOR, door: mid - b.door, c: b.wall, c2: b.accent, trim: b.trim, accent: b.accent, roof: b.roof, neon: PO_NEONS[Math.floor(hash2(b.model, 3, 0xf4, 0x37) * 6)], neonT: PO_NEON_TRIMS[Math.floor(hash2(b.model, 3, 0xf4, 0x37) * 6)], M: (k) => hash2(b.model, k, 0xf1, 0x33) });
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
// A delivery entrance: a solid wall 4.6 m wide with a pair of sliding doors 1.6 x 2.6 m in its middle, neon round the opening, a flat canopy with light under
// it, and two marker lamps. `y` is its doorstep, at any height; above the deck it has a landing `step` m deep under it. The crews' door stands in the same opening.
export function poEntrance(s: Batch, x: number, y: number, c: number, trim: number, door: number = PO_C.red, step = 0, neon: number = PO_C.neonB) {
  const W = 0.8, H = 2.6, o = 0.34, full = 2.3, top = 4.3, d = poDark(c, 0.5);
  for (const k of [-1, 1]) s.boxOpen(5, x + k * (W + full) / 2, y + top / 2, o / 2, full - W, top, o, d);
  s.boxOpen(5, x, y + (H + top) / 2, o / 2, 2 * W, top - H, o, d);
  poPanel(s, x, y, 2 * W, H, door, poTile(PO.DOOR, PO_TRIM.white), 0.08);
  poLit(s, "own", () => { for (const k of [-1, 1]) s.boxOpen(5, x + k * (W + 0.13), y + H / 2, o + 0.06, 0.24, H - 0.06, 0.12, neon); s.boxOpen(5, x, y + H + 0.1, o + 0.06, 2 * W + 0.5, 0.24, 0.12, neon); });
  poFine(s, () => {
  for (const k of [-1, 1]) s.poly([[x + k * full - 0.14, y, o + 0.02], [x + k * full + 0.14, y, o + 0.02], [x + k * full + 0.14, y + top, o + 0.02], [x + k * full - 0.14, y + top, o + 0.02]], null, trim);
  // (The canopy: a wedge, thin at its edge, whose underside is a lamp.)
  const A = 2.2, z = 1.75, u = y + 3.35; s.poly([[x - A, u + 0.12, z], [x + A, u + 0.12, z], [x + A, u + 0.75, o], [x - A, u + 0.75, o]], null, trim); s.poly([[x - A, u, z], [x + A, u, z], [x + A, u + 0.12, z], [x - A, u + 0.12, z]], null, poDark(trim, 0.7));
  poLit(s, "lamp", () => s.poly([[x + A, u, z], [x - A, u, z], [x - A, u, o], [x + A, u, o]], null, PO_C.lamp));
  for (const k of [-1, 1]) s.poly(k > 0 ? [[x + A, u, z], [x + A, u, o], [x + A, u + 0.75, o], [x + A, u + 0.12, z]] : [[x - A, u, o], [x - A, u, z], [x - A, u + 0.12, z], [x - A, u + 0.75, o]], null, poDark(trim, 0.6));
  for (const k of [-1, 1]) poPanel(s, x + k * 1.75, y + 1.2, 0.7, 1.4, PO_C.hullDark, poTile(PO.SCREEN, PO_TRIM.neonC), o + 0.03, 1, 1);
  });
  if (step > 0) { s.box(x, y - 0.2, step / 2, 2 * full + 0.4, 0.4, step, trim); poFine(s, () => poNeonBar(s, x, y - 0.34, 2 * full, 0.22, neon, step + 0.03)); for (const k of [-1, 1]) poBracket(s, x + k * 1.6, y - 0.4, step * 0.85, 1.4, 0.4, poDark(trim, 0.6)); }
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
// A round screen of radius r standing off the wall: a radar's rings in the trim of `tile`.
export function poRoundel(s: Batch, x: number, y: number, r: number, c: number, rim: number = PO_C.steel, tile: number = poTile(PO.DIAL, PO_TRIM.neonB), o = 0.3) { poDisc(s, x, y, r, c, tile, o); poHoop(s, x, y, r, r * 0.12, o + 0.1, rim); }
export function poClock(s: Batch, x: number, y: number, r: number, rim: number = PO_C.steel, o = 0.35) { poRoundel(s, x, y, r, PO_C.hullDark, rim, poTile(PO.DIAL, PO_TRIM.neonC), o); }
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
// A balcony or a small landing w wide and `out` m deep, its floor at y, on two struts, with neon along its edge and a railing (`solid`: a parapet in `c`).
export function poBalcony(s: Batch, x: number, y: number, w: number, out: number, c: number, rail: number = PO_C.steel, solid = false, neon: number = PO_C.neonB) {
  s.boxOpen(5, x, y - 0.2, out / 2, w, 0.4, out, c); poNeonBar(s, x, y - 0.32, w - 0.3, 0.2, neon, out + 0.03); poFine(s, () => { for (const k of [-1, 1]) poBracket(s, x + k * (w / 2 - 0.4), y - 0.4, out * 0.8, 1.1, 0.35, poDark(c, 0.6)); });
  if (solid) { s.boxOpen(5, x, y + 0.5, out - 0.1, w, 1, 0.2, c); for (const k of [-1, 1]) s.box(x + k * (w / 2 - 0.1), y + 0.5, out / 2, 0.2, 1, out, c); return; }
  poFine(s, () => poRailing(s, [[x - w / 2, y, 0], [x - w / 2, y, out], [x + w / 2, y, out], [x + w / 2, y, 0]], rail));
}
// A railing 1 m high through `pts` at its foot: a rail over a sheet of tinted glass. 16 triangles a length.
export function poRailing(s: Batch, pts: readonly PoP3[], c: number = PO_C.steel, step = 99) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / step)), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, Q = [[a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]], [b[0], b[1] + 0.82, b[2]], [a[0], a[1] + 0.82, a[2]]];
    s.box(mx, a[1] + 1.02, mz, l + 0.1, 0.14, 0.16, c, yaw); s.poly(Q, null, PO_C.glass); s.poly([...Q].reverse(), null, PO_C.glass);
    for (let k = 1; k < n; k++) s.boxFaces(0b110011, a[0] + (b[0] - a[0]) * k / n, a[1] + 0.5, a[2] + (b[2] - a[2]) * k / n, 0.1, 1, 0.1, c);
  }
}
// A canopy w wide over a shop, its top at y, `out` m deep: a flat blade in c with a line of neon along its edge. (`trim` and `round` are what its striped
// forerunner took, and count for nothing.)
export function poAwning(s: Batch, x: number, y: number, w: number, out: number, c: number, _trim: number = PO_TRIM.white, _round = false, neon: number = PO_C.neonB) {
  const a = w / 2, u = y - 0.35;
  s.poly([[x - a, u, out], [x + a, u, out], [x + a, y, 0], [x - a, y, 0]], null, c); s.poly([[x + a, u - 0.2, out], [x - a, u - 0.2, out], [x - a, y - 0.5, 0], [x + a, y - 0.5, 0]], null, poDark(c, 0.45));
  for (const k of [-1, 1]) s.poly(k > 0 ? [[x + a, u - 0.2, out], [x + a, y - 0.5, 0], [x + a, y, 0], [x + a, u, out]] : [[x - a, y - 0.5, 0], [x - a, u - 0.2, out], [x - a, u, out], [x - a, y, 0]], null, poDark(c, 0.7));
  poNeonBar(s, x, u - 0.2, w, 0.22, neon, out + 0.01);
}
// A window box w wide with flowers. (It is fine.)
export function poFlowers(s: Batch, x: number, y: number, w: number, c: number, box: number = PO_C.kraft) {
  const n = Math.max(2, Math.round(w / 1.1));
  poFine(s, () => { s.boxOpen(5, x, y + 0.2, 0.3, w, 0.4, 0.6, box); for (let i = 0; i < n; i++) s.ico(x + ((i + 0.5) / n - 0.5) * w, y + 0.55, 0.32, 0.5, i % 2 ? PO_C.leaf : c, 0.8, i); });
}
// A lamp on a wall: an upright bar of light in a dark holder, its middle at (x, y).
export function poWallLamp(s: Batch, x: number, y: number, _out = 0.9) { s.boxOpen(5, x, y, 0.14, 0.5, 2.2, 0.28, PO_C.hullDark); poLit(s, "lamp", () => s.boxOpen(5, x, y, 0.32, 0.24, 1.8, 0.1, PO_C.lamp)); }
// A pipe up a wall from y0 to y1 with steel collars, `r` thick, going into the wall at both ends.
export function poRiser(s: Batch, x: number, y0: number, y1: number, r: number, c: number, band: number = PO_C.steel) { const o = r * 1.6; poPipe(s, [[x, y0, -0.1], [x, y0 + 0.02, o], [x, y1, o], [x, y1 + 0.02, -0.1]], r, c, band); }
// Where a people tube goes into a wall: a collar with a hole 3.2 m across in it, its middle at (x, y). The tube ends 0.3 m out from the wall.
export function poTubeCollar(s: Batch, x: number, y: number, c: number, r = 1.6, neon: number = PO_C.neonB) {
  poHoop(s, x, y, r + 0.12, 0.62, 0.7, c, 14); poLit(s, "own", () => poHoop(s, x, y, r - 0.02, 0.2, 0.86, neon, 14)); poLit(s, "dim", () => poDisc(s, x, y, r + 0.14, 0x8a6a48, -1, 0.06, 14));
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
// A mast h high with a red light on it that burns all day. (It has the name of the flag that stood here.)
export function poFlag(s: Batch, x: number, y: number, z: number, h: number, _yaw = 0, c: number = PO_C.steel) { poBeam(s, [x, y, z], [x, y + h, z], 0.2, c); poLit(s, "always", () => s.boxOpen(3, x, y + h + 0.2, z, 0.5, 0.5, 0.5, PO_C.warn)); }
// A cluster of three masts of different heights with cross rods, about h high. 90 triangles, 18 from afar.
export function poAntennas(s: Batch, x: number, y: number, z: number, h: number, c: number = PO_C.steel, k = 1) {
  const M = [[0, 0, 1, 0.34], [k * 0.9, 0.5, 0.66, 0.24], [-k * 0.7, -0.6, 0.45, 0.24]];
  M.forEach(([u, v, q, t], i) => { const mast = () => { poBeam(s, [x + u, y, z + v], [x + u, y + h * q, z + v], t, c); if (i < 2) poLit(s, "always", () => s.boxOpen(3, x + u, y + h * q + 0.2, z + v, 0.6 - i * 0.1, 0.6 - i * 0.1, 0.6 - i * 0.1, PO_C.warn)); }; if (i) poFine(s, mast); else mast(); poFine(s, () => { for (const e of i ? [0.7] : [0.55, 0.72, 0.86]) s.box(x + u, y + h * q * e, z + v, (1.3 - e) * h * 0.24 + 0.5, 0.12, 0.12, c, i); }); });
}
// A dish r across to its rim on a post `post` high, turned to `yaw` and tipped up by `tip` radians, a light at its focus. 80 triangles, 54 from afar.
export function poDish(s: Batch, x: number, y: number, z: number, r: number, yaw: number, tip: number, c: number, post = r * 0.7, light: number = PO_C.warn) {
  poBeam(s, [x, y, z], [x, y + post, z], r * 0.22, PO_C.hullDark);
  poAt(s, x, y + post, z, yaw, () => {
    const C = Math.cos(tip), S = Math.sin(tip), N = 12, at = (u: number, v: number, w: number): number[] => [u, v * C + w * S, w * C - v * S], rim = Array.from({ length: N }, (_, i) => { const g = i / N * Math.PI * 2; return at(Math.cos(g) * r, Math.sin(g) * r, r * 0.42); }), mid = Array.from({ length: N }, (_, i) => { const g = i / N * Math.PI * 2; return at(Math.cos(g) * r * 0.6, Math.sin(g) * r * 0.6, r * 0.13); });
    s.poly(mid, null, poDark(c, 0.82)); for (let i = 0; i < N; i++) { const j = (i + 1) % N; s.poly([mid[i], rim[i], rim[j], mid[j]], null, c); s.poly([at(0, 0, -r * 0.12), rim[j], rim[i]], null, poDark(c, 0.62)); }
    const f = at(0, 0, r * 0.95); poBeam(s, at(0, 0, r * 0.1) as PoP3, f as PoP3, 0.16, PO_C.hullDark); poFine(s, () => poLit(s, "always", () => s.ico(f[0], f[1], f[2], Math.max(0.3, r * 0.1), light)));
  });
}
// A reactor: a column of light r across and h high that swells in its middle, held by a ring at its foot, its top and its waist and by `bars` uprights. It glows a little by day. 190
// triangles, 64 from afar.
export function poCore(s: Batch, x: number, y: number, z: number, r: number, h: number, light: number, cage: number, bars = 3, n = 8) {
  poLit(s, "always", () => poTurn(s, x, z, y, [[r * 0.55, 0, light, -1], [r * 0.86, h * 0.2, poMix(light, 0xffffff, 0.25)], [r * 0.86, h * 0.8, poMix(light, 0xffffff, 0.45)], [r * 0.55, h, light]], n));
  poCollar(s, x, z, y + h * 0.46, r * 0.84, r * 0.32, h * 0.1, cage, n);
  poFine(s, () => { for (const q of [0, 0.9]) poCollar(s, x, z, y + h * q, r * 0.6, r * 0.56, h * 0.1, cage, n); for (let i = 0; i < bars; i++) { const g = (i + 0.5) / bars * Math.PI * 2; poBeam(s, [x + Math.cos(g) * r * 1.14, y, z + Math.sin(g) * r * 1.14], [x + Math.cos(g) * r * 1.14, y + h, z + Math.sin(g) * r * 1.14], r * 0.12, cage); } });
}
// A landing pad r across to its rim: a disc on a cone, neon round its edge and a mark on its top. Its top is at y, and `stem` is the depth of its cone. 110 triangles, 48 from afar.
export function poPad(s: Batch, x: number, y: number, z: number, r: number, c: number, neon: number, stem = r * 0.5, n = 10) {
  poTurn(s, x, z, y, [[r * 0.2, -0.8 - stem], [r, -0.8, poDark(c, 0.55), PO.BLANK]], n); poLid(s, poGon(n, r, x, z), y, poDark(c, 0.62), false, PO.PAVE); poNeonRing(s, x, y - 0.4, z, r, 0.4, neon, n);
  poFine(s, () => { const o = poGon(n, r * 0.7, x, z), i = poGon(n, r * 0.58, x, z); for (let k = 0; k < n; k++) { const j = (k + 1) % n; s.poly([o[k], o[j], i[j], i[k]].map(([u, v]) => [u, y + 0.03, v]), null, PO_C.steel); } for (const [w, d, u] of [[0.7, 0.22, 0], [0.22, 0.8, -0.24], [0.22, 0.8, 0.24]]) s.boxTop(x + u * r, y + 0.03, z, w * r, 0.02, d * r, PO_C.steel); });
}
// A post that carries something wide: a shaft from r0 at y0 to r1 at y1 with a collar at each end. 100 triangles.
export function poStalk(s: Batch, x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: number, n = 10) { poTurn(s, x, z, y0, [[r0, 0, c], [r1, y1 - y0, c, PO.HULL]], n); for (const [y, r] of [[y0, r0], [y1 - 0.9, r1]]) poCollar(s, x, z, y, r, 0.4, 0.9, poDark(c, 0.7), n); }
// A clipped bush, a tree in a tub, a bed of green.
export function poBush(s: Batch, x: number, y: number, z: number, r: number, c: number = PO_C.leaf) { s.ico(x, y + r * 0.7, z, r, c, 0.9, x); }
export function poTubTree(s: Batch, x: number, y: number, z: number, h: number, tub: number, leaf: number = PO_C.leaf) { const R = poGon(6, 0.7, x, z), Q = poGon(6, 0.9, x, z); poWalls(s, R, Q, y, y + 0.9, tub, PO.BLANK); poLid(s, Q, y + 0.86, 0x5a4030); poFine(s, () => poBeam(s, [x, y + 0.8, z], [x, y + h * 0.6, z], 0.2, 0x7a5a40)); s.ico(x, y + h * 0.72, z, h * 0.26, leaf, 1.05, z); s.ico(x + h * 0.1, y + h * 0.92, z + 0.1, h * 0.17, poMix(leaf, 0xffffff, 0.12), 1, x); }
// A skylight: a small ridge of glass that glows after dark.
export function poSkylight(s: Batch, x: number, y: number, z: number, w: number, d: number, c: number = PO_C.cream) { poWalls(s, poRect(w, d, 0, x, z), poRect(w, d, 0, x, z), y, y + 0.5, c, PO.BLANK); poWalls(s, poRect(w, d, 0, x, z), poRect(w, 0.1, 0, x, z), y + 0.5, y + 0.5 + d * 0.4, c, poTile(PO.GRID, PO_TRIM.cream), 2.2, 2.2); }

// ---- lettering ----
// Letters as bars [x0, y0, x1, y1] on a grid 4 wide and 6 high, two triangles a bar.
const PO_GLYPH: Record<string, readonly (readonly number[])[]> = {
  A: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 5, 3, 6], [1, 2.4, 3, 3.3]], B: [[0, 0, 1, 6], [1, 5, 3.4, 6], [1, 2.5, 3.4, 3.5], [1, 0, 3.4, 1], [3, 0.6, 4, 2.7], [3, 3.3, 4, 5.4]], C: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 0, 4, 1]], D: [[0, 0, 1, 6], [1, 5, 3.4, 6], [1, 0, 3.4, 1], [3, 0.8, 4, 5.2]],
  E: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 2.5, 3.4, 3.5], [1, 0, 4, 1]], F: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 2.5, 3.4, 3.5]], G: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 0, 4, 1], [3, 1, 4, 3.2], [2, 2.3, 3, 3.2]], H: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 2.5, 3, 3.5]], I: [[1.5, 0, 2.5, 6]],
  K: [[0, 0, 1, 6], [1, 2.5, 2.4, 3.5], [2.2, 3.3, 3.2, 4.8], [3, 4.6, 4, 6], [2.2, 1.2, 3.2, 2.7], [3, 0, 4, 1.4]], L: [[0, 0, 1, 6], [1, 0, 4, 1]], M: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 4, 1.6, 5.6], [1.6, 3, 2.4, 4.6], [2.4, 4, 3, 5.6]], N: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 3.4, 1.8, 5], [1.6, 2.2, 2.4, 3.9], [2.2, 1, 3, 2.7]],
  O: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 5, 3, 6], [1, 0, 3, 1]], P: [[0, 0, 1, 6], [1, 5, 4, 6], [3, 3.5, 4, 5], [1, 2.5, 4, 3.5]], R: [[0, 0, 1, 6], [1, 5, 3.4, 6], [3, 3.4, 4, 5.2], [1, 2.5, 3.4, 3.5], [2, 1.4, 3, 2.5], [2.9, 0, 4, 1.5]], S: [[0, 5, 4, 6], [0, 3.5, 1, 5], [0, 2.5, 4, 3.5], [3, 1, 4, 2.5], [0, 0, 4, 1]],
  T: [[0, 5, 4, 6], [1.5, 0, 2.5, 5]], U: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 0, 3, 1]], V: [[0, 2, 1, 6], [3, 2, 4, 6], [0.7, 0.8, 1.7, 2.2], [2.3, 0.8, 3.3, 2.2], [1.4, 0, 2.6, 1]], W: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 0, 3, 1], [1.6, 1, 2.4, 3.4]], X: [[0, 0, 1, 2.2], [3, 0, 4, 2.2], [0, 3.8, 1, 6], [3, 3.8, 4, 6], [1, 2, 3, 4]], Y: [[0, 3.4, 1, 6], [3, 3.4, 4, 6], [0, 2.6, 4, 3.4], [1.5, 0, 2.5, 2.6]], Z: [[0, 5, 4, 6], [0, 0, 4, 1], [2.4, 3.4, 3.6, 5], [1.3, 2.2, 2.7, 3.6], [0.4, 1, 1.6, 2.4]],
};
// A word in neon on a wall (poAt's frame), h high, its middle at x and its foot at y, `o` m off it. A letter and its gap are 0.83 h wide.
export function poWord(s: Batch, word: string, x: number, y: number, h: number, c: number, o = 0.12) {
  const u = h / 6; poLit(s, "own", () => { for (let i = 0; i < word.length; i++) { const q = x + (i - word.length / 2) * 5 * u + u / 2; for (const [a, b, e, f] of PO_GLYPH[word[i]] ?? []) poPanel(s, q + (a + e) / 2 * u, y + b * u, (e - a) * u, (f - b) * u, c, -1, o); } });
}
// The same on a dark board with a frame of neon: a name to be read from the end of the street. The board is 0.83 h a letter and h more wide, and 1.9 h high.
export function poNameBoard(s: Batch, word: string, x: number, y: number, h: number, c: number, frame: number = c, o = 0.5) {
  const w = word.length * h * 0.833 + h * 0.7, H = h * 1.8; s.boxOpen(5, x, y + H / 2, o / 2, w, H, o, PO_C.hullDark); poWord(s, word, x, y + h * 0.4, h, c, o + 0.06); poNeonFrame(s, x, y + 0.1, w - 0.2, H - 0.2, 0.16, frame, o + 0.04);
}
// The same standing out from the wall edge on, its letters one over another, read by those who fly along the street. (x, y) is its foot at the wall.
export function poBladeSign(s: Batch, word: string, x: number, y: number, h: number, c: number, frame: number = c, off = 0.6) {
  const H = word.length * h * 1.2 + h * 0.6, w = h * 1.3; s.box(x, y + H / 2, off + w / 2, 0.4, H, w, PO_C.hullDark); for (const q of [0.15, 0.85]) s.box(x, y + H * q, off / 2, 0.22, 0.4, off, PO_C.steel);
  for (const k of [1, -1]) poAt(s, x + k * 0.2, y, off + w / 2, k * Math.PI / 2, () => { poFine(s, () => { for (let i = 0; i < word.length; i++) poWord(s, word[i], 0, H - h * 0.3 - (i + 1) * h * 1.2 + h * 0.2, h, c, 0.05); }); });
  poLit(s, "own", () => s.box(x, y + H / 2, off + w + 0.1, 0.5, H + 0.2, 0.2, frame));
}

// ---- shops ----
// A shop front of kind k (any whole number: there are eight), w wide and h high (about 5 x 3.4), its foot at (x, y). c is its hull, c2 its canopy or door.
//   0 a window under a canopy   1 a great porthole   2 a counter in a hatch   3 a row of lit capsules   4 a screen over a window   5 a glass bubble   6 a shipping
//   container with its side up   7 a window that leans out over a strip of light
export function poShop(s: Batch, x: number, y: number, w: number, h: number, k: number, c: number, c2: number) {
  const q8 = ((k % 8) + 8) % 8, a = w / 2, n = PO_NEONS[(k * 5 + 1) % 6], nt = PO_NEON_TRIMS[(k * 5 + 1) % 6], SH = poTile(PO.SHOP, nt), d = poDark(c, 0.55);
  const door = (at: number, o = 0.08) => poPanel(s, at, y, 1.2, 2.4, c2, poTile(PO.DOOR, nt), o), window = (at: number, ww: number, y0 = 0.5, hh = h - 1.1, o = 0.07) => poPanel(s, at, y + y0, ww, hh, c, SH, o, Math.max(1, Math.round(ww / 1.7)), 2), wall = (o: number) => s.boxOpen(5, x, y + h / 2, o / 2, w, h, o, d);
  if (q8 === 0) { window(x - 0.7, w - 1.6); door(x + a - 0.75); poAwning(s, x, y + h + 0.2, w, 1.4, c2, 0, false, n); }
  else if (q8 === 1) { const r = Math.min(a - 0.7, h / 2 - 0.15); wall(0.3); poAt(s, 0, 0, 0.3, 0, () => { poDisc(s, x - 0.65, y + h / 2, r, c, SH, 0.04); poHoop(s, x - 0.65, y + h / 2, r, 0.3, 0.4, PO_C.steel, 12); poLit(s, "own", () => poHoop(s, x - 0.65, y + h / 2, r + 0.3, 0.16, 0.3, n, 12)); door(x + a - 0.68); }); }
  else if (q8 === 2) { wall(0.2); s.boxOpen(5, x, y + 0.55, 0.6, w, 1.1, 0.8, c); s.box(x, y + 1.17, 0.65, w + 0.3, 0.14, 1.2, PO_C.steel); window(x, w - 0.5, 1.3, h - 1.7, 0.24); s.boxR(x, y + h + 0.1, 0.95, w, 0.14, 1.7, c2, -0.3, 0, 0); poNeonBar(s, x, y + 0.86, w - 0.3, 0.18, n, 1.02); for (const u of [-0.3, 0.3]) s.cyl(x + u * w, y + 0.4, 1.7, 0.28, 0.8, PO_C.hullDark, 6); }
  else if (q8 === 3) { wall(0.24); const m = Math.max(2, Math.floor((w - 1.4) / 1.25)); for (let i = 0; i < m; i++) { const at = x - a + 0.75 + i * 1.25; poLit(s, "own", () => s.lathe("poCap", [[0.8, 0], [1, 0.12], [1, 0.8], [0.6, 0.96], [0, 1]], at, y + 0.5, 0.42, 0.45, h - 1.1, i % 2 ? n : poMix(n, 0xffffff, 0.4), 6)); s.boxOpen(5, at, y + 0.25, 0.5, 1.1, 0.5, 0.9, c); } door(x + a - 0.68, 0.28); s.boxOpen(5, x, y + h - 0.1, 0.6, w, 0.5, 1.2, c2); }
  else if (q8 === 4) { window(x - 0.7, w - 1.6, 0.4, h - 1.7); door(x + a - 0.75); s.boxR(x, y + h + 0.5, 0.75, w, 1.9, 0.3, PO_C.hullDark, 0.2, 0, 0); poAt(s, 0, y + h - 0.35, 0.72, 0, () => { const T = poTile(PO.SCREEN, nt), z = (v: number) => 0.2 + v * 0.2; s.poly([[x - a + 0.2, 0, z(0)], [x + a - 0.2, 0, z(0)], [x + a - 0.2, 1.7, z(1.7)], [x - a + 0.2, 1.7, z(1.7)]], [[0, 0], [w / 3, 0], [w / 3, 0.75], [0, 0.75]], c, T); }); }
  else if (q8 === 5) { wall(0.2); door(x + a - 0.68, 0.24); const r = a - 0.7, B = poGon(12, r, x - 0.65, 0.15), T = poGon(12, r * 0.6, x - 0.65, 0.15), K = [10, 11, 0, 1, 2], e = Math.min(1, 1.6 / r), F = (R: PoRing): PoRing => R.map(([u, v]) => [u, 0.15 + (v - 0.15) * e] as const), G = poTile(PO.CURTAIN, PO_TRIM.hull); poWalls(s, F(B), F(B), y, y + 0.7, c, PO.BLANK, 9, 9, K); poWalls(s, F(B), F(B), y + 0.7, y + h * 0.66, c, G, 1.4, 1.8, K); poWalls(s, F(B), F(T), y + h * 0.66, y + h, c, G, 1.4, 1.8, K); poLid(s, F(T), y + h, c2); poLit(s, "own", () => poWalls(s, poGrow(F(B), 0.05), poGrow(F(B), 0.05), y + 0.5, y + 0.75, n, -1, 9, 9, K)); }
  else if (q8 === 6) { s.boxOpen(5, x, y + 0.3, 0.7, w, 0.6, 1.4, d); for (const u of [-1, 1]) s.boxOpen(5, x + u * (a - 0.35), y + h / 2, 0.7, 0.7, h, 1.4, c2); window(x, w - 1.4, 0.6, h - 1.2, 0.2); s.boxOpen(5, x, y + h - 0.25, 0.7, w, 0.5, 1.4, c2); s.boxR(x, y + h + 0.35, 2.0, w - 1.2, 0.16, 1.7, c2, -0.35, 0, 0); for (const u of [-1, 1]) poPanel(s, x + u * (a - 0.35), y, 0.7, h, c2, poTile(PO.CRATE, nt), 1.42, 0.5, 2); poNeonBar(s, x, y + h - 0.38, w - 1.5, 0.2, n, 1.43); }
  else { s.boxOpen(5, x, y + 0.35, 0.2, w, 0.7, 0.4, d); poNeonBar(s, x, y + 0.45, w - 0.2, 0.22, n, 0.42); s.poly([[x - a, y + 0.7, 0.3], [x + a - 1.4, y + 0.7, 0.3], [x + a - 1.4, y + h - 0.2, 1.4], [x - a, y + h - 0.2, 1.4]], [[0, 0], [Math.round(w / 1.8), 0], [Math.round(w / 1.8), 2], [0, 2]], c, SH); s.poly([[x + a - 1.4, y + 0.7, 0.3], [x + a - 1.4, y + 0.7, 0], [x + a - 1.4, y + h - 0.2, 0], [x + a - 1.4, y + h - 0.2, 1.4]], null, d); s.poly([[x - a, y + 0.7, 0], [x - a, y + 0.7, 0.3], [x - a, y + h - 0.2, 1.4], [x - a, y + h - 0.2, 0]], null, d); s.boxOpen(5, x, y + h, 0.8, w, 0.4, 1.6, c2); door(x + a - 0.68); }
}
// A row of shops along a wall from x0 to x1 that leaves the delivery door at `door` clear, each about 7 m wide: one with a shape of its own (`pick(i)`
// gives its kind) next to one that is only a lit window under a canopy, so that a row costs about 400 triangles and has quiet places. A line of neon in `neon` runs over all of them.
export function poShopRow(s: Batch, x0: number, x1: number, y: number, door: number | null, pick: (i: number) => number, c: number, c2: number, neonT: number = PO_TRIM.neonB) {
  const run = (a: number, b: number, i0: number) => {
    const n = Math.max(1, Math.floor((b - a) / 6.2)), w = (b - a) / n; if (b - a < 3.6) return 0;
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * w, k = i0 + i, W = Math.min(w - 0.8, 6.4);
      // (From afar every shop is a lit window.)
      if (k % 2 === 0) { poPanel(s, x, y + 0.6, W * 0.6, 1.8, c2, poTile(PO.SHOP, neonT), 0.04, 2, 2); poFine(s, () => poShop(s, x, y, W, 3.4, pick(k), c, c2)); continue; }
      poPanel(s, x, y + 0.5, W, 2.4, c2, poTile(PO.SHOP, neonT), 0.07, Math.max(1, Math.round(W / 2)), 2); poFine(s, () => s.boxOpen(5, x, y + 3.15, 0.5, W + 0.2, 0.3, 1, poDark(c2, 0.7)));
    }
    return n;
  };
  if (door === null) run(x0, x1, 0); else run(door + 2.7, x1, run(x0, door - 2.7, 0));
}
// What most buildings stand on: walls on ring R (poRect's, square or with its corners cut) that go straight up for 4.5 m and lean in from there to a deck at h, with neon where they
// bend, and windows in the lean if it is a storey high. In front are the delivery entrance and a row of shops. Each other side has a long lit window with one shop in its middle, or a
// window alone where it faces the next lot. The deck is 1.4 m in from R all round. 900 triangles, 130 from afar.
export function poFoot(s: Batch, L: PoLot, R: PoRing, h: number, c: number = L.c2, c2: number = L.c, seed = 0) {
  const q = R.length === 8 ? 2 : 1, k0 = Math.floor(L.M(70) * 8) + seed, SH = poTile(PO.SHOP, L.neonT), I = poGrow(R, -1.4), y = Math.min(4.5, h - 0.8);
  poWalls(s, R, R, 0, y, c, PO.HULL); poWalls(s, R, I, y, h, h - y > 2 ? c : poDark(c, 0.8), h - y > 2 ? poTile(PO.RIBBON, PO_TRIM.hull) : PO.BLANK); poNeonEdge(s, R, y - 0.55, 0.55, L.neon); poLid(s, I, h, poDark(L.roof, 0.8), false, PO.PAVE);
  poOn(s, R, 0, 0, 0, (l) => { poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, c2, 0, L.neon)); poShopRow(s, 0.4 - l / 2, l / 2 - 0.4, 0, L.door, (i) => k0 + i * 3, c, c2, L.neonT); });
  for (const i of [1, 2, 3]) poOn(s, R, i * q, 0, 0, (l) => {
    if (L.shut(i)) { poPanel(s, 0, 0.6, l - 2, 2.4, c, SH, 0.05, Math.max(1, Math.round(l / 1.9)), 2); return; }
    const w = Math.min(5.6, l - 1), e = (l - w) / 2 - 0.9; if (e > 1.5) for (const k of [-1, 1]) poPanel(s, k * (w + e + 0.6) / 2, 0.6, e, 2.4, c, SH, 0.05, Math.max(1, Math.round(e / 1.9)), 2);
    poPanel(s, 0, 0.6, w * 0.7, 2.2, c, SH, 0.04, 2, 2); poFine(s, () => poShop(s, 0, 0, w, 3.4, k0 + 1 + i * 2, c, c2));
  });
}
// The porch that a foot of another shape puts at the lot's front for the delivery entrance: a plain box 8 m wide from z back to the front, h high, its door in it.
const poPorch = (s: Batch, L: PoLot, z: number, h: number, c: number, c2: number) => {
  const x = Math.max(-L.w / 2 + 4, Math.min(L.w / 2 - 4, L.door)), d = L.d / 2 - z, R = poRect(8, d, 0, x, z + d / 2);
  poWalls(s, R, R, 0, h, c, PO.HULL, PO_BAY, PO_FLOOR, [0, 1, 3]); poLid(s, R, h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, h - 0.55, 0.55, L.neon, [0, 1, 3]);
  poOn(s, R, 0, 0, 0, () => { poNeonFrame(s, L.door - x, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door - x, 0, c, L.trim, c2, 0, L.neon)); });
};
// The second foot: a drum r across to its wall, a lit window all the way round it, drawn in above to `r1` at h, with a porch for the door and a shop to either side of it. Its corners of
// the lot are left open. 700 triangles, 90 from afar.
export function poFootDrum(s: Batch, L: PoLot, r: number, r1: number, h: number, c: number = L.c2, c2: number = L.c, seed = 0) {
  const k0 = Math.floor(L.M(70) * 8) + seed; poTurn(s, 0, 0, 0, [[r, 0, c], [r, 3.8, c, poTile(PO.SHOP, L.neonT)], [r1, h, c, PO.HULL]], 12, 3.8, 3.4); poLid(s, poGon(12, r1), h, poDark(L.roof, 0.8), false, PO.PAVE); poPorch(s, L, r * 0.6, 5, c, c2);
  poFine(s, () => { for (const [i, g] of [[0, 1.05], [1, -1.05], [2, Math.PI - 0.52]]) if (Math.abs(Math.sin(g) * r - L.door) > 7 || i === 2) poRoundAt(s, 0, 0, r * 0.966, 0, g, () => poShop(s, 0, 0, 4.6, 3.4, k0 + i * 3, c, c2)); });
}
// The third foot: a deck at h held off the ground by four raked legs, with the walkway going on under it round a small lit lobby. Neon runs round the deck's edge. 330 triangles, 100 from afar.
export function poFootLegs(s: Batch, L: PoLot, h: number, c: number = L.c2, c2: number = L.c) {
  const R = poRect(L.w, L.d, 2), I = poGrow(R, -1.6), t = 2.2, X = L.w / 2 - 1.6, Z = L.d / 2 - 1.6, w = L.w * 0.42, d = L.d * 0.42, B = poRect(w, d, 0);
  poWalls(s, I, R, h - t, h - 0.7, poDark(c, 0.6), PO.BLANK); poWalls(s, R, R, h - 0.7, h, c, PO.BLANK); poNeonEdge(s, R, h - 0.7, 0.6, L.neon); poLid(s, R, h, poDark(L.roof, 0.8), false, PO.PAVE); poLid(s, I, h - t, poDark(c, 0.45), true);
  for (const i of [-1, 1]) for (const k of [-1, 1]) poBeam(s, [i * X, 0, k * Z], [i * X * 0.62, h - t + 0.2, k * Z * 0.62], Math.max(1.5, Math.min(L.w, L.d) * 0.085), c);
  poWalls(s, B, B, 0, h - t, c, poTile(PO.SHOP, L.neonT), 3.4, h - t); poPorch(s, L, d / 2 - 0.1, 4.6, c, c2);
  poFine(s, () => { for (const i of [-1, 1]) poLit(s, "lamp", () => poLid(s, poRect(1.4, 1.4, 0, i * (w / 2 + 2.4), 0), h - t - 0.05, PO_C.lamp, true)); });
}
// A building bent into an upright ring, in poAt's frame: its middle at (0, 0), `r` out to its rim, `bore` its hole's radius, `deep` through. Its faces wear `tile`, its rim `rim`, and
// neon runs round the hole in front and behind. 12 n triangles.
export function poRingHouse(s: Batch, r: number, bore: number, deep: number, c: number, tile: number, rim: number, neon: number, n = 14) {
  const z = deep / 2, P = (q: number, g: number, d: number) => [Math.cos(g) * q, Math.sin(g) * q, d], U = Math.max(1, Math.round(2 * r * Math.sin(Math.PI / n) / PO_BAY)), V = Math.max(1, Math.round((r - bore) / PO_FLOOR)), D = Math.max(1, Math.round(deep / PO_BAY)), b = bore + 0.9, dark = poDark(c, 0.4);
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, g = (i + 1) / n * Math.PI * 2, u = i * 5;
    // (The faces, the rim, and the hole's lining.)
    s.poly([P(b, a, z), P(r, a, z), P(r, g, z), P(b, g, z)], [[u + U, 0], [u + U, V], [u, V], [u, 0]], c, tile); s.poly([P(r, a, -z), P(b, a, -z), P(b, g, -z), P(r, g, -z)], [[u + U, V], [u + U, 0], [u, 0], [u, V]], c, tile);
    s.poly([P(r, a, z), P(r, a, -z), P(r, g, -z), P(r, g, z)], [[0, u], [D, u], [D, u + 1], [0, u + 1]], poDark(c, 0.86), rim); s.poly([P(bore, a, -z), P(bore, a, z), P(bore, g, z), P(bore, g, -z)], null, dark);
  }
  poLit(s, "own", () => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, g = (i + 1) / n * Math.PI * 2; s.poly([P(bore, a, z), P(b, a, z), P(b, g, z), P(bore, g, z)], null, neon); s.poly([P(b, a, -z), P(bore, a, -z), P(bore, g, -z), P(b, g, -z)], null, neon); } });
}
