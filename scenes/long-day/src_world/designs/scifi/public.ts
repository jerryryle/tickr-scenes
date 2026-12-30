// Overpost's public buildings: what belongs to everybody. There are one to four of each in the town, so each has an outline that no other building shares,
// and the reason for it is in the town's history. The kit they are drawn with is scifi.ts and src/kit/scifi.ts.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBeam, poBlock, poDark, poDisc, poFine, poGlassDome, poGon, poGrow, poLid, poLit, poMix, poNeonBar, poNeonEdge, poNeonFrame, poNeonRing, poOn, poPanel, poPipe, poPod, poRect, poRoundAt, poSaucer, poScale, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import { plPuff, plSlide, plSwing, plTurn } from "../../../src/city-scifi/moving.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAntennas, poBush, poDish, poEntrance, poFlag, poFoot, poFootDrum, poFootLegs, poHoop, poLot, poNameBoard, poPad, poParcel, poWord } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

const POP_EARTH = poMix(PO_C.accentA, PO_C.dark, 0.55), POP_LAWN = poDark(PO_C.leaf, 0.8), POP_WATER = poMix(PO_C.neonB, PO_C.glass, 0.45), POP_BARK = poMix(PO_C.accentA, PO_C.dark, 0.55), POP_STEAM = poMix(PO_C.white, PO_C.neonB, 0.12);

// ---- pieces ----
const popWin = (pattern: number) => poTile(pattern, PO_TRIM.hull);
// A lot whose second colour is one of the palette's two accents has a dark hull in its place, since a whole shaft of orange makes a toy of a tower.
const popLot = (b: Building, s: Batch, draw: (L: PoLot) => void) => poLot(b, s, (L) => draw(L.c2 === PO_C.accentA || L.c2 === PO_C.accentB ? { ...L, c2: PO_C.hullMid } : L));
const popSide = (L: PoLot) => (L.M(1) < 0.5 ? 1 : -1);   // the side that a building's odd part is on: 1 its right, -1 its left
// Leans what `f` draws towards +x by `a` radians about the point (x, y).
function popTilt(s: Batch, x: number, y: number, a: number, f: () => void) {
  const n0 = s.mark(); f();
  const { pos, nrm } = s as unknown as Record<"pos" | "nrm", Float32Array>, c = Math.cos(a), q = Math.sin(a), n1 = s.mark() * 3;
  for (let o = n0 * 3; o < n1; o += 3) { const u = pos[o] - x, v = pos[o + 1] - y, i = nrm[o], j = nrm[o + 1]; pos[o] = x + u * c + v * q; pos[o + 1] = y - u * q + v * c; nrm[o] = i * c + j * q; nrm[o + 1] = j * c - i * q; }
}
// The delivery entrance in a plain block of its own, `w` wide and `h` high, that runs from z out to the lot's front. `foot` is how high the plate is that it stands on.
function popPorch(s: Batch, L: PoLot, z: number, h: number, c: number, c2: number, foot = 0, w = 8) {
  const k = L.w / 2 - w / 2, x = Math.max(-k, Math.min(k, L.door)), d = L.d / 2 - z, R = poRect(w, d, 0, x, z + d / 2);
  poWalls(s, R, R, foot, h, c, PO.HULL); poLid(s, R, h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, h - 0.55, 0.55, L.neon);
  poOn(s, R, 0, 0, 0, () => popDoor(s, L, L.door - x, c, c2));
}
const popDoor = (s: Batch, L: PoLot, x: number, c: number, c2: number) => { poNeonFrame(s, x, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, x, 0, c, L.trim, c2, 0, L.neon)); };
// A tree: a trunk and a crown, with two more clouds of leaves that only the near see.
function popTree(s: Batch, x: number, y: number, z: number, h: number, c: number = PO_C.leaf) {
  s.skin([[x, y, z], [x + h * 0.03, y + h * 0.6, z]], (i) => h * (0.06 - i * 0.02), () => POP_BARK, 4); s.ico(x, y + h * 0.7, z, h * 0.32, c, 0.85, x);
  poFine(s, () => { s.ico(x + h * 0.24, y + h * 0.58, z + h * 0.1, h * 0.21, poDark(c, 0.86), 0.9, z); s.ico(x - h * 0.2, y + h * 0.6, z - h * 0.12, h * 0.23, poMix(c, PO_C.white, 0.12), 0.9, x + 1); });
}

// ---- the Town Hall ----
// The council keeps three copies of every form. The record stores were built round its chamber as they filled, and the newest goes over the top of it.
const popHall = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 2 * PO_FLOOR, H = L.h, U = H - y1, m = popSide(L), r = 10, yc = y1 + U * 0.34, yd = yc + 9.4, dark = poDark(L.c2, 0.66);
  poFoot(s, L, poRect(L.w, L.d, 4), y1);
  // The chamber on its stem: a cup, a gallery of windows, and a dome with the council's benches in it.
  poTurn(s, 0, 0, y1, [[5.4, 0, L.c, PO.HULL], [3.4, (yc - y1) * 0.8, L.c], [r, yc + 5 - y1, poDark(L.c, 0.62)], [r + 1, yd - y1, L.c, popWin(PO.CURTAIN)]], 10); poNeonRing(s, 0, yc + 5, 0, r, 0.8, L.neon, 10);
  poGlassDome(s, 0, 0, yd, r, 9.6, poMix(PO_C.lamp, PO_C.glass, 0.35), PO_C.steel, () => {
    poFine(s, () => poTurn(s, 0, 0, 0, [[8.4, 0, PO_C.hullDark, PO.BLANK], [8.4, 2.6], [5.6, 2.6, PO_C.hullMid], [5.6, 1.2, PO_C.hullDark]], 8)); poLit(s, "always", () => s.ico(0, 5.4, 0, 1.7, PO_C.core));
  }, 5, 10);
  // The stores, whose arms hold the chamber: [which corner, how high, how wide]. The two tallest have a newer head that reaches in over the dome.
  const T: [number, number, number, number, number, number][] = [[-1, 1, 0.3, 8.4, L.c2, PO.HATCH], [1, 1, 0.62, 7.6, PO_C.hullMid, PO.VENT], [-1, -1, 0.84, 8.2, L.c2, PO.HATCH], [1, -1, 1, 8.8, dark, PO.HATCH]];
  T.forEach(([i, k, q, w, c, tile], n) => {
    const X = i * m * 11.6, Z = k * 11.6, y = y1 + U * q, R = poRect(w, w, 1.6, X, Z), yh = n > 1 ? y - 7 : y;
    poWalls(s, R, R, y1, yh, c, poTile(tile, L.neonT)); if (n) poBeam(s, [X * 0.9, yc + 9, Z * 0.9], [X * 0.55, yc + 6.4, Z * 0.55], 2.6, PO_C.hullMid); if (n < 2) { poLid(s, R, y, poDark(c, 0.8)); poNeonEdge(s, R, y - 1, 0.5, L.neon); return; }
    const G = poRect(w + 5, w + 5, 1.6, X * 0.76, Z * 0.76), P = poGrow(G, -1.2);
    poWalls(s, R, G, yh, yh + 1.2, poDark(L.c, 0.5), PO.BLANK); poLid(s, G, yh + 1.19, poDark(L.c, 0.45), true);
    poBlock(s, G, P, yh + 1.2, y, L.c, popWin(PO.RIBBON), L.roof); poNeonEdge(s, G, yh + 1.2, 0.7, L.neon);
  });
  // The air pipes that take a form from store to store.
  const p = m * 14.8, ya = y1 + U * 0.46, yb = y1 + U * 0.66; poPipe(s, [[p, y1, 13.6], [p, ya, 13.6], [p, ya + 3, 9], [p, ya + 3, -8]], 0.9, PO_C.steel, PO_C.hullDark, 5); poFine(s, () => poPipe(s, [[m * 7, yb, -14.6], [0, yb + 2.4, -14.6], [-m * 7, yb, -14.6]], 0.9, PO_C.steel, 0, 5));
  poAntennas(s, m * 12, H, -11, 9, PO_C.steel, m);
  poAt(s, -m * 11.6, y1 + U * 0.13, 15.8, 0, () => poNameBoard(s, "FORMS", 0, 0, 1.9, L.neon));
});

// ---- the Robot Hospital ----
// A freighter came in at the wrong window. The tower was braced where it stood, with its own patients' splints, and has been its own best patient since.
const popInfirmary = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 8, H = L.h, m = popSide(L), r = 7.6, ym = y1 + (H - y1) * 0.5, a = Math.min(0.3, 9 / (ym - y1)), l1 = (ym - y1) / Math.cos(a), x0 = -m * 5, xm = x0 + m * Math.sin(a) * l1, l2 = (H - ym) / Math.cos(a), W = popWin(PO.CAPSULE), dark = poDark(L.c, 0.6);
  poFootDrum(s, L, 15.4, 12, y1);
  const band = (y: number) => { poTurn(s, xm, 0, ym + y, [[r, -1.7], [r + 1.7, -1, PO_C.hull, PO.BLANK], [r + 1.7, 1], [r, 1.7]], 12); poNeonRing(s, xm, ym + y, 0, r + 1.7, 0.75, L.neon); };
  popTilt(s, x0, y1, m * a, () => poTurn(s, x0, 0, y1, [[r + 1.6, -2, L.c2, PO.HULL], [r, l1 * 0.2, L.c2, PO.HULL], [r, l1 + 0.4, L.c, W]], 12));
  popTilt(s, xm, ym, m * a, () => band(-5.6)); band(0);
  popTilt(s, xm, ym, -m * a * 1.1, () => {
    poTurn(s, xm, 0, ym, [[r, -0.4], [r, l2 * 0.66, L.c, W], [r * 0.84, l2 * 0.84, L.c2, PO.RIBS], [r * 0.45, l2 * 0.96, L.c2, PO.RIBS], [0, l2, L.c2]], 12); band(5.6);
    poAntennas(s, xm, ym + l2 - 0.4, 0, 9, PO_C.steel, m);
    // The cross.
    poAt(s, xm, ym + l2 * 0.32 + 4, r - 0.5, 0, () => { s.boxOpen(5, 0, 3.6, 0.5, 8, 8, 1, PO_C.hullDark); poNeonBar(s, 0, 0.5, 2.2, 6.2, L.neon, 1.04); poNeonBar(s, 0, 2.5, 6.2, 2.2, L.neon, 1.08); });
  });
  // The ambulances' pad on the shoulder of the bend.
  const px = xm + m * (r + 3), py = ym + 2.6; poPad(s, px, py, 0, 4.4, PO_C.hull, PO_C.neonC, 1.6); s.box(xm + m * r, py - 1, 0, 7, 1.6, 3, PO_C.hullMid); poBeam(s, [xm + m * (r - 1), py - 10, 0], [px + m, py - 1.6, 0], 1.3, PO_C.hullMid);
  // The arm that is still at work on it.
  const ax = xm - m * (r + 2.6), ay = ym + 6.2; poFine(s, () => s.box(ax, ay, 2.4, 2.2, 2.6, 3, PO_C.hullDark));
  plSwing(s, [ax, ay, 2.4], "z", 0.24, 14, () => { poBeam(s, [ax, ay, 2.4], [ax - m * 3.6, ay + 7, 2.4], 1.3, PO_C.accentA); poBeam(s, [ax - m * 3.6, ay + 7, 2.4], [ax + m * 0.6, ay + 11, 2.4], 0.9, PO_C.accentA); poLit(s, "always", () => s.box(ax + m * 0.8, ay + 11.2, 2.4, 1, 1, 1, PO_C.core)); }, L.M(6));
});

// ---- the Tethered Allotments ----
// The growers had their plots up on lifters, to mend the drains, on the day that the ground was sold. The earth is still there, and wanders off if nobody holds it.
const popAllotments = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const H = L.h, ys = H - 5, m = popSide(L), ph = H * 0.33, B = poRect(L.w, L.d, 8), light = L.neon;
  poBlock(s, B, B, 0, 0.7, PO_C.hullMid, PO.BLANK, poDark(L.roof, 0.8)); poNeonEdge(s, B, 0.3, 0.4, light);
  // The pump house, with the door, and the hose that waters the plots.
  poTurn(s, 0, 0, 0, [[11, 0, L.c2], [11, 4.4, L.c2, poTile(PO.SHOP, L.neonT)], [8, 6.6, L.c2, PO.HULL], [6.8, ph - 3, L.c, poTile(PO.CONDUIT, L.neonT)], [7.8, ph - 2.6, L.c2, PO.BLANK], [7.8, ph - 1], [2, ph, L.roof, PO.RIBS]], 10); popPorch(s, L, 7, 5, L.c2, L.c, 0.7);
  poPipe(s, [[0, ph - 0.4, 0], [0, ph + 2, 0], [m * 2.6, ph + (ys - ph) * 0.3, 1], [-m * 0.6, ys - 9, 0.6]], 0.9, PO_C.steel, PO_C.hullDark, 5);
  for (const i of [-1, 1]) for (const k of [-1, 1]) { s.boxOpen(3, i * 12.6, 2.2, k * 12.6, 4, 3, 4, L.c, Math.PI / 4); poFine(s, () => popWinchLamp(s, i * 12.6, 3.9, k * 12.6, PO_C.neonC)); }
  // The earth, and all that is on it, rides up and down by a metre.
  plSlide(s, [0, 1, 0], 24, () => {
    const n = 10, ring = (r: number, j: number, x = 0) => poGon(n, r).map(([a, d], i) => { const q = 0.88 + L.M(20 + j * 11 + i) * 0.22; return [x + a * q, d * q] as const; }), A = ring(14.2, 0), C = ring(14.6, 1), D = ring(9.6, 2, m), E = ring(4.6, 3, m * 2), T = poGon(n, 0.8, m * 2.4, 0.6);
    const at = (R: PoRing, y: number, S: PoRing, z: number, c: number) => poWalls(s, R, S, y, z, c, PO.BLANK);
    poLid(s, A, ys, POP_LAWN); at(C, ys - 2.4, A, ys, poDark(POP_LAWN, 0.7)); at(D, ys - 6.4, C, ys - 2.4, POP_EARTH); at(E, ys - 9.6, D, ys - 6.4, poDark(POP_EARTH, 0.8)); at(T, ys - 13, E, ys - 9.6, poDark(POP_EARTH, 0.6));
    for (let i = 0; i < 6; i++) { const f = () => s.boxOpen(3, -m * 1.6, ys + 0.5, i * 2.5 - 6.4, 13 - Math.abs(i - 2.5) * 1.6, 1, 1.3, i % 3 === 1 ? PO_C.accentB : i % 2 ? PO_C.leaf : poDark(PO_C.leaf, 0.6)); if (i === 3) f(); else poFine(s, f); }
    popTree(s, m * 8, ys, -5, 7.4); poTurn(s, m * 8.4, 3.6, ys, [[2.6, 0, L.c, -1], [2.6, 2.2, PO_C.lamp], [0, 4, L.c]], 6); poFine(s, () => poNeonRing(s, m * 8.4, ys + 2.4, 3.6, 2.6, 0.25, light, 8));
    // The three lifters, no two alike, and the cables.
    for (const [g, r] of [[m * 0.62, 3.9], [m * 2.75, 4.6], [m * 4.6, 3.2]]) {
      const x = Math.sin(g) * 14.2, z = Math.cos(g) * 14.2, t = r * 1.5; poTurn(s, x, z, ys - 3, [[r * 0.72, -t, L.c, -1], [r, -t * 0.5, L.c], [r, t * 0.5, L.c], [r * 0.24, t * 1.1, L.c2]], 8); poFine(s, () => poLid(s, poGon(8, r * 0.24, x, z), ys - 3 + t * 1.1, L.c2));
      poNeonRing(s, x, ys - 3 - t * 0.5, z, r, 0.6, light, 8); poLit(s, "always", () => poLid(s, poGon(8, r * 0.7, x, z), ys - 3 - t + 0.05, poMix(light, PO_C.white, 0.35), true));
    }
    for (const i of [-1, 1]) for (const k of [-1, 1]) s.skin([[i * 9, ys - 3.4, k * 9], [i * 12.6, 2, k * 12.6]], () => 0.34, () => PO_C.steel, 3);
  }, L.M(7));
});
const popWinchLamp = (s: Batch, x: number, y: number, z: number, c: number) => poLit(s, "always", () => s.boxOpen(3, x, y, z, 1, 0.5, 1, c));

// What a park stands on: a low plate with lawn on it, and the door in a gatehouse at the front.
function popPark(s: Batch, L: PoLot, y: number) {
  const R = poRect(L.w, L.d, 7); poWalls(s, R, R, 0, y, PO_C.hullMid, PO.BLANK); poNeonEdge(s, R, y - 0.5, 0.4, L.neon); poLid(s, R, y, POP_LAWN); popPorch(s, L, 11.4, 4.6, L.c2, L.c, y);
  poFine(s, () => poLid(s, poRect(3, 9, 0, L.door, 7), y + 0.03, poDark(L.roof, 1.2)));
}
// ---- the Balanced Gardens ----
// Parks are charged by weight, so there are two and they have to balance. An elm is winning.
const popGarden = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const m = popSide(L), y0 = 1.2, yb = 21, z = -3, X = [m * 9.4, -m * 12.2], Y = [17.4, 23.6], R = [7.2, 5];
  popPark(s, L, y0);
  // The mast, in the house of the scales.
  poTurn(s, 0, z, y0, [[6.6, 0, L.c2], [6.6, 4, L.c2, poTile(PO.SHOP, L.neonT)], [3, 6, L.c2, PO.HULL], [1.9, yb - y0 - 1, L.c, PO.HULL]], 8); for (const k of [-1, 1]) poFine(s, () => poBeam(s, [k * 1, 8, z], [k * 5, y0 + 3, z - 4], 0.7, PO_C.hullMid));
  // The beam and the two gardens, which tip.
  plSwing(s, [0, yb, z], "z", 0.045, 26, () => {
    s.skin([[X[0], Y[0], z], [X[0] * 0.5, yb - 0.6, z], [0, yb + 0.4, z], [X[1] * 0.5, yb + 1.8, z], [X[1], Y[1], z]], (i) => [0.9, 1.4, 1.9, 1.2, 0.8][i], () => PO_C.hull, 6);
    s.skin([-3.4, -3.39, 3.39, 3.4].map((k) => [0, yb + 0.2, z + k]), (i) => (i % 3 ? 2.9 : 0.1), () => PO_C.accentA, 8); for (const k of [0, Math.PI]) poAt(s, 0, yb + 0.2, z, k, () => poLit(s, "own", () => poDisc(s, 0, 0, 1.6, L.neon, -1, 3.5, 6)));
    for (const i of [0, 1]) {
      const x = X[i], y = Y[i] + 1.4, r = R[i], c = i ? L.c2 : L.c;
      poTurn(s, x, z, y, [[0.6, -5.4 + i * 1.6, PO_C.hullDark, -1], [r * 0.5, -3.6 + i, poDark(c, 0.6)], [r + 0.4, -0.6, c], [r + 0.4, 0.2]], 10); poNeonRing(s, x, y - 0.2, z, r + 0.4, 0.55, L.neon, 10); poLit(s, "own", () => poLid(s, poGon(10, r, x, z), y + 0.24, poMix(POP_LAWN, PO_C.lamp, 0.25)));
      poGlassDome(s, x, z, y + 0.2, r, r * (i ? 1.15 : 1.35), PO_C.glass, PO_C.steel, () => { if (i) for (const [u, v] of [[-2, 1], [2, 0.6], [0.2, -2]]) { const bush = () => s.ico(u, 1.2, v, 1.4, u > 1 ? PO_C.accentB : PO_C.leaf, 1, u); if (u < 0) bush(); else poFine(s, bush); } else popTree(s, 0, 0, 0, 8.6); }, 5, 10);
    }
  }, L.M(5));
  popTree(s, m * 12.4, y0, -12, 6); poFine(s, () => { s.ico(-m * 11.6, y0 + 2.6, 9.6, 1.7, PO_C.leaf, 0.9); poBeam(s, [-m * 11.6, y0, 9.6], [-m * 11.6, y0 + 2, 9.6], 0.4, POP_BARK); for (let i = 0; i < 5; i++) poBush(s, -8 + i * 4, y0, -14, 1); });
});
// ---- the Pond ----
// People missed the old town's pond, and bought another from a town in the present. The freighters on it are toys, and are never late.
const popPond = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const m = popSide(L), y0 = 1, z = -3.4, r = 13, y = y0 + 2.6, n = 12, g0 = m * 0.4;
  popPark(s, L, y0);
  poTurn(s, 0, z, y0, [[r - 2, 0, L.c2, PO.HULL], [r, 2, L.c2], [r, 3.2, L.c], [r - 1.6, 3.2], [r - 2, 2.6, L.c]], n); poLit(s, "own", () => poLid(s, poGon(n, r - 1.9, 0, z), y, POP_WATER)); poNeonRing(s, 0, y0 + 2.8, z, r, 0.5, L.neon, n);
  // The half dome: glass on both sides, and a neon edge from the ground over the top and down again.
  const P: [number, number][] = [[1, 0], [0.97, 0.3], [0.82, 0.6], [0.54, 0.86], [0.12, 1]], h = 15, D = (g: number, k: number): PoP3 => [Math.sin(g) * P[k][0] * (r - 0.2), y0 + 3.2 + P[k][1] * h, z + Math.cos(g) * P[k][0] * (r - 0.2)], N = 7, G = (i: number) => g0 + Math.PI * (0.5 + i / N);
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const Q = [D(G(i), k), D(G(i + 1), k), D(G(i + 1), k + 1), D(G(i), k + 1)]; s.poly(Q, [[i * 2, k], [i * 2 + 2, k], [i * 2 + 2, k + 1], [i * 2, k + 1]], poMix(PO_C.glass, L.c, 0.4), popWin(PO.CURTAIN)); poLit(s, "own", () => s.poly([...Q].reverse(), null, poMix(poDark(PO_C.glass, 0.62 + k * 0.1), PO_C.hullDark, i % 2 * 0.2))); }
  for (const g of [G(0), G(N)]) poLit(s, "own", () => s.skin(P.map((_, k) => D(g, k)), () => 0.6, () => L.neon, 3)); poTurn(s, 0, z, y0 + 2.8 + h, [[2.2, 0, PO_C.hull, PO.BLANK], [2.2, 0.9], [0.3, 1.5]], 8); poFine(s, () => poFlag(s, 0, y0 + h + 4, z, 4));
  // The toys go round an island with a light on it.
  poTurn(s, 0, z, y - 0.4, [[2.6, 0, PO_C.hullMid, PO.BLANK], [2, 1, PO_C.hullMid], [0.9, 1.1], [0.7, 4, L.c]], 8); poLit(s, "lamp", () => s.ico(0, y + 4.2, z, 0.9, PO_C.lamp));
  plTurn(s, [0, y, z], "y", m * 90, () => { for (let i = 0; i < 3; i++) { const g = i * 2.1, c = [PO_C.accentA, L.c, PO_C.accentB][i]; poAt(s, Math.sin(g) * 7.4, y, z + Math.cos(g) * 7.4, g + Math.PI / 2, () => { s.skin([[0, 0.3, -2.4], [0, 0.6, -1.8], [0, 0.6, 1.4], [0, 0.9, 2.8]], (k) => [0.7, 1.05, 1.05, 0.1][k], () => c, 5); s.boxOpen(3, 0, 1.6, 0.4, 1.3, 0.8, 1.8, PO_C.hullDark); poFine(s, () => s.boxOpen(3, 0, 1.9, -1.4, 1.2, 1.4, 1, PO_C.white)); }); } }, L.M(8));
  popTree(s, -m * 13, y0, 11, 5.4);
});

// ---- the Arrivals Tower ----
// It gives the day on which the ground will be collected. It has said Tuesday since 2736.
const popClock = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 2 * PO_FLOOR, H = L.h, U = H - y1, m = popSide(L), n = 18, yr = y1 + U * 0.76, x = m * 4.8, r = 14, h = 8;
  poFoot(s, L, poRect(L.w, L.d, 5), y1);
  poTurn(s, 0, 0, y1, [[5, 0, PO_C.hullDark, PO.HULL], [3, U * 0.2, PO_C.hullDark, PO.HULL], [2.6, U * 0.93, PO_C.hullDark, poTile(PO.CONDUIT, L.neonT)], [0.6, U * 0.97]], 8); poFlag(s, 0, y1 + U * 0.96, 0, H * 0.1 + 5);
  // The three blades: [which way, how high, how wide at the foot and near the top, colour, windows].
  const B: [number, number, number, number, number, number][] = [[m * 1.5, 1, 15, 8.4, L.c, popWin(PO.RIBBON)], [m * 3.7, 0.72, 15, 8.6, L.c2, PO.HULL], [m * 5.7, 0.46, 15, 10, PO_C.hull, popWin(PO.PORT)]];
  for (const [g, q, w, v, c, tile] of B) poAt(s, 0, 0, 0, g, () => {
    const t = 1.7, k = (e: number, a: number): PoRing => [[-a, e], [a, e], [a, 0], [-a, 0]], y2 = y1 + U * q - 9, y3 = y1 + U * q;
    poWalls(s, k(w, t), k(v, t * 0.8), y1, y2, c, tile, PO_BAY, PO_FLOOR, [0, 1, 3]); poWalls(s, k(v, t * 0.8), k(1.2, t * 0.6), y2, y3, poDark(c, 0.8), PO.HULL, PO_BAY, PO_FLOOR, [0, 1, 3]);
    if (q === 1) poLit(s, "own", () => poWalls(s, k(w + 0.1, 0.5), k(v + 0.1, 0.5), y1, y2, L.neon, -1, 99, 99, [0]));
  });
  // The ring, on its spokes, with the word on it twice.
  for (const g of [0.6, 4.5]) poBeam(s, [0, yr + h / 2 - 1, 0], [x + Math.sin(g) * (r - 1), yr + h / 2, Math.cos(g) * (r - 1)], 1.1, PO_C.hullMid);
  plTurn(s, [x, yr, 0], "y", 120, () => {
    poTurn(s, x, 0, yr, [[r - 1, 0, PO_C.hullDark, -1], [r, 0], [r, h], [r - 1, h, PO_C.hullMid], [r - 1, 0]], n); for (const v of [0.2, h - 0.2]) poNeonRing(s, x, yr + v, 0, r, 0.45, L.neon, n);
    for (const o of [0, Math.PI]) for (let i = 0; i < 7; i++) poRoundAt(s, x, 0, r, yr + 1.2, o + (i - 3) * 0.35, () => poWord(s, "TUESDAY"[i], 0, 0, 5.6, PO_C.lamp, 0.12));
  }, L.M(8));
  poAt(s, L.door, y1 + 0.2, 13.2, 0, () => poNameBoard(s, "ARRIVALS", 0, 0, 1.7, L.neon));
});

// ---- the Treble Bend ----
// Three tube companies met here and none would give way. Each has its own colour, and none has given way about that.
const popBend = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 8, H = L.h, yg = H - 8.6, U = yg - y1, m = popSide(L), C = [PO_C.neonA, PO_C.neonB, PO_C.neonC], t = 2.1, gx = -m * 2.4;
  poFootLegs(s, L, y1);
  poTurn(s, 0, 0, y1, [[8, 0, L.c2, PO.HULL], [4.4, U * 0.22, L.c2, PO.HULL], [3.4, U + 1, L.c2, popWin(PO.DASH)]], 6);
  poSaucer(s, gx, 0, yg, 12.4, 8, 3.6, L.c, popWin(PO.CURTAIN), L.neon, 9, L.roof); poAntennas(s, gx + m * 3, H - 1.4, 0, 9, PO_C.steel, m);
  // The first and the last wander round the pylon and rise. The middle one goes round it once on the level, and its capsules with it: the others bow out where they pass it, to leave the capsules room.
  const yl = y1 + U * 0.52, rl = 8.2, T: [number, number, number, number, number][] = [[m * 1.2, 0.2, 0.62, 1.1, 1], [m * 3.9, 0.5, 0, 1, -1], [m * 2.9, 0.82, -0.5, 1.05, 1]];
  T.forEach(([g, q, up, turns, way], i) => {
    const n = 8, at = (e: number, r: number, y: number): PoP3 => [Math.sin(e) * r, y, Math.cos(e) * r], g1 = g + way * m * (0.5 + turns * Math.PI * 2), P: PoP3[] = [at(g, 17.4, y1 + U * q), at(g + way * m * 0.12, 13, y1 + U * q)];
    for (let k = 0; k <= n; k++) { const e = g + way * m * (0.5 + k / n * turns * Math.PI * 2); const y = y1 + U * (q + up * k / n) + Math.sin(k * 0.9 + i * 2) * 1.8, r = 9.4 + Math.sin(k * 0.8 + i) * 3, bow = Math.max(0, Math.min(1, 1.6 - Math.abs(y - yl) / 8)); P.push(i === 1 ? at(e, rl, yl) : at(e, r + (15 - r) * bow, y)); }
    P.push(at(g1 + way * m * 0.38, 13, P[P.length - 1][1]), at(g1 + way * m * 0.5, 17.4, P[P.length - 1][1]));
    poLit(s, "own", () => s.skin(P, () => t, (k) => poDark(C[i], k % 2 ? 0.62 : 0.74), 5));
    for (const [e, y] of [[g, P[0][1]], [g1 + way * m * 0.5, P[P.length - 1][1]]]) poAt(s, Math.sin(e) * 17, y, Math.cos(e) * 17, e, () => { poFine(s, () => s.skin([[0, 0, -1], [0, 0, 1]], () => t + 0.8, () => PO_C.hull, 8)); poLit(s, "own", () => poDisc(s, 0, 0, t + 0.6, poMix(C[i], PO_C.white, 0.3), -1, 1, 6)); });
    poFine(s, () => { for (const k of [4, 7, 9]) { const p = P[k]; poBeam(s, [p[0] * 0.25, p[1] - 2, p[2] * 0.25], p, 0.7, PO_C.hullMid); } });
  });
  plTurn(s, [0, yl, 0], "y", 16, () => { for (const o of [0, 2.4]) poFine(s, () => s.skin([-0.34, -0.26, 0.26, 0.34].map((k) => [Math.sin(k + o) * rl, yl, Math.cos(k + o) * rl]), (k) => (k % 3 ? t + 0.6 : 0.8), () => PO_C.hullDark, 6)); poLit(s, "always", () => { for (const o of [0]) s.skin([-0.12, 0.12].map((k) => [Math.sin(k + o) * (rl + 0.1), yl, Math.cos(k + o) * (rl + 0.1)]), () => t + 0.8, () => PO_C.core, 6); }); }, L.M(8));
});

// ---- the Family Airlocks ----
// By 2736 every family had six front doors and could not bear to scrap them. They are all here, round one that was too large for anybody.
const popDoors = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const F = PO_FLOOR, H = L.h, m = popSide(L), y = 6, yt = Math.max(22, H * 0.5), h = yt - y, a = 7.5, zf = 11.4, zb = -16.2, S = poTile(PO.SEALED, L.neonT), B = poRect(L.w, L.d, 4), p = poMix(PO_C.lamp, PO_C.accentA, 0.12);
  poWalls(s, B, B, 0, y, L.c2, PO.BLANK, 9, 9, [0]); poWalls(s, B, B, 0, 4.4, L.c2, poTile(PO.SHOP, L.neonT), 3.6, 4.4, [1, 2, 3, 4, 5, 6, 7]); poWalls(s, B, B, 4.4, y, poDark(L.c2, 0.7), PO.BLANK, 9, 9, [1, 2, 3, 4, 5, 6, 7]); poLid(s, B, y, poDark(L.roof, 0.8), false, PO.PAVE);
  poOn(s, B, 0, 0, 0, () => popDoor(s, L, L.door, L.c2, L.c));
  // The two halves of the house, one taller, with the family's old doors on their ends and the rooms at the top of them.
  for (const k of [m, -m]) {
    const w = 16.2 - a, c = k === m ? L.c : L.c2, top = k === m ? H : Math.max(yt + 9, H * 0.72), y2 = top - F * (k === m ? 4 : 2), R = poRect(w, zf - zb, 1.6, k * (a + w / 2), (zf + zb) / 2), G = poRect(w + 2.4, zf - zb + 1.4, 1.6, k * (a + w / 2 + 1.2), (zf + zb) / 2), out = k > 0 ? 2 : 6;
    poWalls(s, R, R, y, y2, c, S, 4.2, 7.4, [0, 4]); poWalls(s, R, R, y, y2, c, PO.RIBS, PO_BAY, F, [1, 2, 3, 5, 6, 7]); poWalls(s, R, G, y2, y2 + 1, poDark(c, 0.6), PO.BLANK); poBlock(s, G, G, y2 + 1, top, c, popWin(PO.CAPSULE), L.roof); poNeonEdge(s, G, y2 + 1, 0.6, L.neon);
    // (A docking collar on its outer side, from when a ship could still come home to one of these.)
    poOn(s, R, out, y + (y2 - y) * 0.52, k * m * 5, () => { const q = 4.2; s.skin([[0, 0, -0.2], [0, 0, 1.4], [0, 0, 1.5], [0, 0, 2.8]], (i) => (i < 2 ? q : q * 0.8), () => PO_C.hull, 10); poDisc(s, 0, 0, q * 0.8, PO_C.hullMid, poTile(PO.HATCH, L.neonT), 2.7, 10); poLit(s, "own", () => poHoop(s, 0, 0, q * 0.62, 0.5, 2.8, L.neon, 10)); });
    // (The dock's side of it, which is lit from end to end.)
    poLit(s, "own", () => { const Q = [[k * (a - 0.1), y, zf + 0.2], [k * (a - 0.1), y, zb], [k * (a - 0.1), yt, zb], [k * (a - 0.1), yt, zf + 0.2]]; s.poly(k < 0 ? Q : Q.reverse(), null, poDark(p, k > 0 ? 0.86 : 0.74)); });
  }
  // The dock goes right through between them, under a bridge.
  const T = poRect(2 * a + 0.4, zf - zb - 3, 0, 0, (zf + zb) / 2); poBlock(s, T, T, yt, yt + 3.6, PO_C.hullMid, popWin(PO.RIBBON), poDark(L.roof, 0.8)); poPad(s, 0, yt + 5, 11.6, 5.6, PO_C.hull, PO_C.neonC, 0.8, 8); poLit(s, "own", () => { poLid(s, T, yt, poDark(p, 0.6), true); poLid(s, poRect(2 * a, zf - zb, 0, 0, (zf + zb) / 2), y + 0.04, poDark(p, 0.66)); });
  s.box(0, yt - 3, -3, 2 * a, 1.2, 1.6, PO_C.hullDark); s.box(m * 1.2, yt - 6, -3, 0.5, 5.4, 0.5, PO_C.hullDark); poParcel(s, m * 1.2, yt - 11, -3, 4, PO_C.accentA, 0.2); poFine(s, () => { poParcel(s, -3.4, y, -8, 4.4, L.c2, 0.3); poParcel(s, 3, y, -5, 3.4, PO_C.hullMid, -0.2); poParcel(s, -3.2, y + 3.1, -8, 3.2, PO_C.hull, 0); });
  // The great door: a frame that stands out from the house, and in it two leaves, half open, whose teeth fit each other.
  const zo = 16.3, zm = (zf + zo) / 2, W = 2.8; for (const k of [-1, 1]) s.box(k * (a + W / 2), y + (h + W) / 2, zm, W, h + W, zo - zf + 1, PO_C.hull); s.box(0, yt + W / 2, zm, 2 * a, W, zo - zf + 1, PO_C.hull);
  poAt(s, 0, 0, zo + 0.5, 0, () => poNeonFrame(s, 0, y, 2 * a, h, 0.9, L.neon, 0.06)); poAt(s, 0, 0, zb, Math.PI, () => poNeonFrame(s, 0, y, 2 * a, h, 0.8, L.neon, 0.1));
  for (const k of [-1, 1]) {
    const w = 3.3, x = k * (a - w / 2), n = 4; s.box(x, y + h / 2, zm, w, h, 2.2, PO_C.hullMid); poAt(s, 0, 0, zm + 1.1, 0, () => poPanel(s, x + k * 0.3, y + 1, w - 1.2, h - 2, PO_C.hull, poTile(PO.HATCH, L.neonT), 0.06, 1, Math.round(h / 4)));
    for (let i = 0; i < n; i++) { const v = y + (i * 2 + (k > 0 ? 0.5 : 1.5)) * h / (2 * n), x1 = k * (a - w - 0.8); s.boxOpen(k > 0 ? 0 : 1, x1, v, zm, 1.6, h / (2 * n), 2, PO_C.dark); poPanel(s, x1, v - h / (4 * n), 1.6, h / (2 * n), PO_C.accentB, PO.HAZARD, zm + 1.06, 1, 2); }
  }
  poAntennas(s, m * 12, H, -6, 9, PO_C.steel, m); poFine(s, () => poDish(s, 0, yt + 3.6, -6, 3, m * 0.8, 0.6, PO_C.steel));
});

// ---- the Red Light Theatre ----
// The walkway had no room for a queue, so the audience was moved to the lanes. A performance is as long as a red light.
const popTheatre = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 7.6, U = L.h - y1, m = popSide(L), t = 0.9;
  poFootDrum(s, L, 15.4, 12.6, y1 - 1);
  // A hood's outline [across, up], from its right foot over the top to its left, for a hood w wide and h high whose middle is at x.
  const N = 6, O = (x: number, w: number, h: number): [number, number][] => { const P = [[0.5, 0], [0.5, 0.42], [0.36, 0.8], [0.1, 1], [-0.2, 0.95], [-0.42, 0.66], [-0.5, 0]].map(([u, v]) => [x + m * u * w, y1 + v * h] as [number, number]); return m > 0 ? P : P.reverse(); };
  // Each: [middle, width, height, back, front].
  const K: [number, number, number, number, number][] = [[0, 32.6, 1, 4, 16.2], [-m * 1.4, 25, 0.74, -5, 6.4], [-m * 2.6, 17.6, 0.5, -13.4, -2.4]], back = poMix(PO_C.hullDark, L.neon, 0.4);
  K.forEach(([x, w, q, z0, z1], i) => {
    const A = O(x, w, U * q), B = O(x, w - 2 * t, U * q - t), c = i === 1 ? L.c2 : L.c, inner = poMix(PO_C.hullDark, L.neon, 0.1 + i * 0.12);
    for (let k = 0; k < N; k++) {
      const p = A[k], n = A[k + 1], u = B[k], v = B[k + 1], V = Math.max(1, Math.round(Math.hypot(p[0] - n[0], p[1] - n[1]) / PO_FLOOR));
      s.poly([[p[0], p[1], z1], [p[0], p[1], z0], [n[0], n[1], z0], [n[0], n[1], z1]], [[0, k * 5], [4, k * 5], [4, k * 5 + V], [0, k * 5 + V]], c, k === 0 || k === N - 1 ? popWin(PO.PORT) : PO.RIBS);
      poLit(s, "own", () => { s.poly([[u[0], u[1], z0], [u[0], u[1], z1], [v[0], v[1], z1], [v[0], v[1], z0]], null, inner); s.poly([[p[0], p[1], z1], [n[0], n[1], z1], [v[0], v[1], z1], [u[0], u[1], z1]], null, L.neon); });
      // (The step in to the next hood, seen from the street and from behind.)
      if (i < 2) { const M = O(K[i + 1][0], K[i + 1][1], U * K[i + 1][2]), e = M[k], f = M[k + 1]; s.poly([[p[0], p[1], z0], [n[0], n[1], z0], [f[0], f[1], z0], [e[0], e[1], z0]], null, poDark(PO_C.hullMid, 0.7)); s.poly([[e[0], e[1], z0], [f[0], f[1], z0], [n[0], n[1], z0], [p[0], p[1], z0]], null, poDark(c, 0.6)); }
    }
    if (i === 2) { poLit(s, "own", () => s.poly(B.map(([u, v]) => [u, v, z0 + 0.4]), null, back)); s.poly([...A].reverse().map(([u, v]) => [u, v, z0]), null, poDark(c, 0.7)); }
    s.box(x, y1 - 0.6, (z0 + z1) / 2, w, 1.2, z1 - z0, PO_C.hullMid);
  });
  poNeonBar(s, 0, y1 - 0.9, 32, 0.7, L.neon, 16.26);
  // The stage goes round, and the play with it: a moon on one side and a sun on the other.
  const sz = 1.4, sx = -m * 1.4; poLit(s, "own", () => poTurn(s, sx, sz, y1, [[8.4, 0, PO_C.lamp, -1], [8.4, 1.1, PO_C.lamp], [0, 1.12, poMix(PO_C.lamp, PO_C.accentA, 0.25)]], 12));
  plTurn(s, [sx, y1, sz], "y", 40, () => {
    s.box(sx, y1 + 4.2, sz, 12, 6.2, 0.7, PO_C.hullDark);
    for (const [k, c, x, y] of [[0, PO_C.core, 2.4, 4.9], [Math.PI, PO_C.accentA, -1.6, 4.4]]) poAt(s, sx, y1, sz, k, () => poLit(s, "own", () => { poPanel(s, 0, 1.4, 11.4, 5.6, k ? PO_C.neonB : PO_C.neonA, -1, 0.4); poDisc(s, x, y, 1.7, c, -1, 0.5, 8); s.poly([[-5.6, 1.4, 0.55], [5.6, 1.4, 0.55], [3, 3.4, 0.55], [-2, 2.6, 0.55]], null, PO_C.hullDark); s.cone(-x, 2.6, 3, 0.7, 2.6, k ? PO_C.accentB : PO_C.white, 5); s.cone(-x + 2.2, 2.4, 3.4, 0.6, 2.2, PO_C.accentA, 5); }));
  }, L.M(8));
  // The house where the scenery is kept, behind it, and the red lights that a performance lasts for.
  const tx = m * 9.6, tz = -10, Q = poRect(10, 10, 2, tx, tz); poBlock(s, Q, poScale(Q, 0.86), y1 - 1, L.h * 0.9, L.c2, popWin(PO.RIBBON), L.roof); poAntennas(s, tx, L.h * 0.9, tz, 8, PO_C.steel, m);
  poLit(s, "always", () => { for (const k of [-1, 0, 1]) s.boxOpen(3, m * 3.2 * 0.6 + k * 2.6, L.h + 0.6, 14, 1.5, 1.5, 1.5, PO_C.warn); });
});

// ---- the Metric Baths ----
// The pool was ordered in feet and delivered in metres.
const popBaths = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 2 * PO_FLOOR, H = L.h, m = popSide(L), x = m * 10.6, w = 9.4, yp = Math.max(15.2, H * 0.48), hp = 4.6, za = -13, zb = 19.1;
  poFoot(s, L, poRect(L.w, L.d, 4), y1);
  // The bath house: a wide drum, a narrower one on it, off to one side, and the cold tank lying across the roof.
  const ax = -m * 5.4, az = -3.6, y2 = y1 + (H - y1) * 0.56, bx = ax - m * 1.8;
  poTurn(s, ax, az, y1, [[11, 0, poDark(L.c, 0.7), PO.HULL], [10.4, 3, L.c, PO.HULL], [10.4, y2 - y1, L.c, popWin(PO.PORT)], [11.4, y2 - y1 + 0.4, poDark(L.c, 0.6), PO.BLANK], [11.4, y2 - y1 + 1.6, L.c], [6, y2 - y1 + 2.4, L.roof, PO.RIBS]], 12); poNeonRing(s, ax, y2 + 1, az, 11.4, 0.7, L.neon);
  poTurn(s, bx, az, y2 + 1.6, [[6.6, 0, L.c2], [6.6, H - 4 - y2, L.c2, popWin(PO.CURTAIN)], [7.4, H - 3.4 - y2, poDark(L.c2, 0.6), PO.BLANK], [7.4, H - 2.4 - y2], [0, H - 1.8 - y2, L.roof, PO.RIBS]], 8);
  s.skin([-6.6, -5.4, 5.4, 6.6].map((k) => [bx + m * 2 + k * 0.4, H + 1.6, az + k]), (i) => (i % 3 ? 2.3 : 0.6), (i) => (i === 1 ? PO_C.hull : poDark(PO_C.hull, 0.7)), 7);
  // The warm bath, by itself under glass, and the block that the pool rests on.
  const wx = -m * 9.2, wz = 10.4; poTurn(s, wx, wz, y1, [[4.2, 0, L.c2, PO.HULL], [5.8, 3, L.c2], [5.8, 4.4]], 8); poNeonRing(s, wx, y1 + 3.6, wz, 5.8, 0.4, L.neon, 8); poGlassDome(s, wx, wz, y1 + 4.4, 5.6, 5.4, poMix(PO_C.glass, PO_C.lamp, 0.3), PO_C.steel, () => poLit(s, "own", () => poLid(s, poGon(8, 5), 0.4, POP_WATER)), 4, 8);
  const Q = poRect(9.4, 11, 1.6, x, -9); poWalls(s, Q, Q, y1, yp, L.c2, popWin(PO.DASH));
  // The pool: water behind glass on every side, held in a frame, and lit from within.
  const R = poRect(w, zb - za, 0, x, (za + zb) / 2), pale = poMix(POP_WATER, PO_C.white, 0.3); poLit(s, "own", () => { poWalls(s, R, R, yp, yp + hp, POP_WATER, -1); poLid(s, R, yp + hp - 0.3, pale); poLid(s, R, yp, poDark(POP_WATER, 0.86), true); for (const k of [-1, 1]) poLid(s, poRect(0.4, zb - za - 2, 0, x + k * 1.6, (za + zb) / 2), yp + hp - 0.26, PO_C.hullMid); });
  for (const k of [-1, 1]) for (const v of [0, hp]) s.boxOpen(5, x + k * w / 2, yp + v, (za + zb) / 2, 0.8, 0.8, zb - za, PO_C.hull); for (const v of [0, hp]) s.box(x, yp + v, zb, w, 0.8, 0.8, PO_C.hull);
  poFine(s, () => { for (let i = 0; i < 3; i++) for (const k of [-1, 1]) s.box(x + k * w / 2, yp + hp / 2, za + (i + 0.5) * (zb - za) / 3, 0.5, hp, 0.6, PO_C.hull); for (const [u, v] of [[-1.8, 4], [1.6, 12], [0.4, -5]]) { s.box(x + u, yp + hp - 0.1, v, 0.6, 0.4, 1.8, PO_C.accentA); s.box(x + u, yp + hp, v + 1.2, 0.6, 0.5, 0.5, PO_C.steel); } });
  poBeam(s, [x, y1, 4], [x, yp, 12], 1.8, PO_C.hullMid);
  // The boilers' two pipes, which bend away from the bathers.
  for (const [d, h, k] of [[-14.4, H * 0.84, 0], [-10.6, H * 0.68, 1]]) { const a = m * 3.8 + k * m * 1.4, pipe = () => s.skin([[a, y1, d], [a, h - 2, d], [a + m * 0.8, h - 0.4, d], [a + m * 3, h, d], [a + m * 3.01, h, d]], (i) => [1.5, 1.5, 1.5, 1.8, 1.2][i], () => PO_C.hullMid, 6); if (k) poFine(s, pipe); else pipe(); plPuff(s, [m * 5, 6, 0], 8, () => s.ico(a + m * 4.4, h, d, 2, POP_STEAM, 0.8), k * 0.5 + L.M(8) * 0.4); }
  poAt(s, ax, y2 - 5.4, az + 10.1, 0, () => poFine(s, () => poNameBoard(s, "BATHS", 0, 0, 1.9, L.neon)));
});

// ---- the Overdue Library ----
// Most words have owners now, and the ones in here are the last that may be borrowed free. The end stack has leaned since somebody brought one back.
const popLibrary = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 2 * PO_FLOOR, U = L.h - y1, m = popSide(L), a = Math.min(0.13, 4.8 / (U * 0.76)), n0 = Math.floor(L.M(4) * 5);
  poFoot(s, L, poRect(L.w, L.d, 2), y1);
  // The stacks: [middle, width, depth, height, colour, whether its seams show].
  const K: [number, number, number, number, number, number][] = [[-12.6, 4.6, 11, 0.62, L.c, 1], [-7.4, 4.8, 13, 0.9, PO_C.hullMid, 0], [-2.3, 4.4, 10, 0.74, L.c2, 1], [2.7, 4.8, 13, 1, L.c, 0], [7.4, 3.8, 11, 0.5, PO_C.hullMid, 1]];
  const stack = (x: number, w: number, d: number, h: number, c: number, lit: number) => {
    const R = poRect(w, d, 0.8, x), k = poDark(c, 0.72); poBlock(s, R, R, y1, y1 + h - 2.2, k, PO.RIBS, k); const seam = (i: number) => poNeonEdge(s, R, y1 + h * (0.16 + 0.72 * L.M(40 + i * 7 + Math.floor(w * 5) + n0)), 0.45, L.neon); if (!lit) seam(0); poFine(s, () => { for (let i = 1; i < 3 + lit; i++) seam(i); }); const G = poGrow(R, 0.45); poWalls(s, G, G, y1 + h - 2.2, y1 + h, poDark(c, 0.5), PO.VENT); poLid(s, G, y1 + h, L.roof); poFine(s, () => poLid(s, G, y1 + h - 2.2, PO_C.dark, true)); if (lit) poNeonEdge(s, G, y1 + h - 2.4, 0.6, L.neon);
  };
  for (const [x, w, d, q, c, lit] of K) stack(m * x, w, d, U * q, c, lit);
  popTilt(s, m * 11.4, y1, m * a, () => stack(m * 11.6, 4.8, 12, U * 0.76, L.c2, 1)); poBeam(s, [m * 15.4, y1 - 0.4, 0], [m * (13.6 + U * 0.32 * Math.sin(a)), y1 + U * 0.3, 0], 1.7, PO_C.accentA);
  // The reading arm on its rail, which rests on the two tallest.
  const xa = -m * 7.4, xb = m * 2.7, yr = L.h + 2.6; s.box((xa + xb) / 2 - m * 1, yr, 0, 14.4, 1, 1.4, PO_C.steel); s.box(xa, y1 + U * 0.95 + 1.1, 0, 1.4, U * 0.1 + 2, 1.4, PO_C.steel); s.box(xb, L.h + 1, 0, 1.4, 2.4, 1.4, PO_C.steel);
  plSlide(s, [m * 6.4, 0, 0], 30, () => { const x = xa + m * 1.6; s.box(x, yr, 0, 2.4, 2, 3.4, PO_C.hullDark); poBeam(s, [x, yr, 1.4], [x, yr + 0.6, 8.6], 0.9, PO_C.steel); poBeam(s, [x, yr + 0.6, 8.4], [x, yr - 9, 8.4], 0.7, PO_C.steel); poLit(s, "always", () => s.box(x, yr - 9.4, 8.4, 1.6, 1.4, 1.6, L.neon)); }, L.M(6));
  // The reading room, hung on the front where there is light.
  poAt(s, -m * 4.8, y1 + Math.min(12, U * 0.2), 5.6, 0, () => poPod(s, 0, 0, 10.4, 6.4, 4.4, L.c, popWin(PO.CURTAIN), L.neon, 1.4)); poFlag(s, m * 2.7, yr, -3, 8);
});

// ---- the Risen School ----
// The headmistress had it raised all at once, so as not to be interrupted every four years. The infants' house is lower, for those who are still growing.
const popSchool = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 6.2, H = L.h, m = popSide(L), S: [number, number, number, number, number, number][] = [[-m * 8, 7.8, H - 12, 12, L.c, L.c2], [m * 9.4, 6.2, y1 + (H - y1) * 0.26, 9, L.c2, L.c]];
  poFootLegs(s, L, y1);
  S.forEach(([x, r, y, h, c, c2], i) => {
    // The infants play under glass on top of theirs. The big house has a second one on it, set off to a side.
    if (i) { poTurn(s, x, 0, y, [[1.4, -1.6, PO_C.hullDark, PO.HULL], [r * 0.6, 0, poDark(c, 0.6)], [r, 1.8, poDark(c, 0.6)], [r, 5, c, popWin(PO.PORT)]], 9, 3.2, 2.2); poNeonRing(s, x, y + 1.7, 0, r, 0.7, L.neon, 9); poLid(s, poGon(9, r, x), y + 5.02, POP_LAWN); poGlassDome(s, x, 0, y + 5, r - 0.2, 5.2, PO_C.glass, PO_C.steel, () => { poFine(s, () => s.ico(m * 2, 1.3, -1.6, 1.6, PO_C.leaf)); poFine(s, () => s.ico(-m * 2.4, 1, 1, 1.2, PO_C.accentB)); }, 5, 9); }
    else { poSaucer(s, x, 0, y, r + 0.2, 7.4, 1.6, c, popWin(PO.PORT), L.neon, 10, c2); const u = x - m * 1.5; poTurn(s, u, 0, y + 6, [[4.4, 0, c2], [4.8, 3.6, c2, popWin(PO.CURTAIN)], [5.4, 3.8, poDark(c, 0.6), PO.BLANK], [0, h - 6, c, PO.RIBS]], 8); }
    poTurn(s, x, 0, y1, [[1.5, 0, PO_C.hullDark, poTile(PO.CONDUIT, L.neonT)], [1.4, y - 1.6 - y1]], 6);
    // (Three legs, on which it was raised all at once.)
    const n = i ? 2 : 4, f = r * 0.92, e = r * 0.56;
    for (let k = 0; k < 3; k++) {
      const g = k * Math.PI * 2 / 3 + (i ? 0.5 : 0) * m, at = (v: number): PoP3 => { const q = f + (e - f) * v; return [x + Math.sin(g) * q, y1 + (y + 1.6 - y1) * v, Math.cos(g) * q]; };
      s.skin([at(0), at(1)], (v) => 1.2 - v * 0.5, () => PO_C.hull, 5); poFine(s, () => { for (let v = 0; v < n; v++) s.skin([at(v / n), at((v + 0.42) / n)], () => 1.55 - v * 0.14, () => PO_C.hullMid, 5); });
    }
  });
  // The slide from the big house to the small one, once round on the way.
  const ya = S[0][2] + 3, yb = S[1][2] + 5.6, P = Array.from({ length: 9 }, (_, i): PoP3 => { const q = i / 8, g = m * (Math.PI * 0.5 - q * Math.PI * 2); return i < 1 ? [-m * 2, ya, 0] : i > 7 ? [m * 4.2, yb - 1.8, 0] : [m * (1.7 + q * 0.6) + Math.sin(g) * 2.2, ya + (yb - ya) * q, Math.cos(g) * 4]; }); s.skin(P, () => 1.25, (i) => (i % 2 ? PO_C.accentA : poDark(PO_C.accentA, 0.84)), 5);
  poAntennas(s, S[0][0], H - 0.4, 0, 8, PO_C.steel, m); poFine(s, () => poDish(s, S[0][0] + m * 5.6, S[0][2] + 5.4, -2, 1.8, m * 0.6, 0.5, PO_C.steel));
  // The play net, slung under the big one, with a lamp at each corner.
  const yn = y1 + (S[0][2] - y1) * 0.5, x0 = S[0][0], B = 5.2, V = (i: number, k: number): PoP3 => [x0 + (i / 2 - 1) * B, yn - (1 - (i / 2 - 1) ** 2) * (1 - (k / 2 - 1) ** 2) * 2.2, (k / 2 - 1) * B];
  poFine(s, () => { for (let i = 0; i <= 4; i += 2) for (let k = 0; k < 4; k++) { s.skin([V(i, k), V(i, k + 1)], () => 0.14, () => PO_C.accentB, 3); s.skin([V(k, i), V(k + 1, i)], () => 0.14, () => PO_C.accentB, 3); } }); poLit(s, "lamp", () => { for (const [i, k] of [[0, 0], [4, 0], [4, 4], [0, 4]]) { const p = V(i, k); s.boxOpen(3, p[0], p[1] + 0.3, p[2], 0.9, 0.9, 0.9, PO_C.lamp); } });
});

// ---- the Chapel of Both Ways ----
// Half the people wished to go on facing the old street and half the sky. The lower lamp is lit for anyone who is still down there.
const popSteeples = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const H = L.h, m = popSide(L), yc = H * 0.54, r = 6.8, h = 10, up = H * 0.46, dn = yc - 7.4;
  const B = poRect(L.w, L.d, 3); poWalls(s, B, B, 0, 0.6, PO_C.hullMid, PO.BLANK); poLid(s, B, 0.6, poDark(L.roof, 0.8), false, PO.PAVE); popPorch(s, L, -5, 5, L.c2, L.c, 0.6, 9); poFine(s, () => { for (const q of [1, 3]) { const R = poRect(9, 13, 0, Math.max(-3.5, Math.min(3.5, L.door)), 1.5); poOn(s, R, q, 0.8, 0, () => poPanel(s, 0, 0, 9, 2.4, L.c2, poTile(PO.SHOP, L.neonT), 0.05, 5, 2)); } });
  // The posts, no two of a height, and the arms that hold the chapel off them.
  [[-1, 1, 0.62], [1, 1, 0.76], [1, -1, 0.68], [-1, -1, 0.88]].forEach(([i, k, q], n) => {
    const X = i * m * 6.8, Z = k * 6.8, c = n % 2 ? L.c : L.c2, R = poRect(2.2, 2.2, 0, X, Z); poWalls(s, R, poRect(1.5, 1.5, 0, X, Z), 0.6, H * q, c, PO.HULL, 9); s.box(X, H * q + 0.5, Z, 2.4, 1.6, 2.4, PO_C.hullDark);
    poBeam(s, [X, yc + 2.6 - (n % 2) * 4, Z], [X * 0.5, yc + 1 - (n % 2) * 2, Z * 0.5], 1.1, PO_C.hullMid); if (n === 3) poLit(s, "own", () => s.boxFaces(0b110011, X * 1.13, H * q * 0.5 + 3, Z * 1.13, 0.6, H * q - 7, 0.6, L.neon)); if (n === 1) poPipe(s, [[X, 0.6, Z * 0.86], [X, H * q * 0.9, Z * 0.88]], 0.4, PO_C.steel, 0, 4);
  });
  // The chapel, with an aerial up and an aerial down.
  poTurn(s, 0, 0, yc, [[0.2, -dn, PO_C.steel, PO.BLANK], [1.2, -dn * 0.6, PO_C.steel], [2, -h * 0.86, poDark(L.c, 0.7)], [r, -h * 0.42, poDark(L.c, 0.62), PO.RIBS], [r, h * 0.42, L.c, popWin(PO.SLIT)], [2, h * 0.86, L.c2, PO.RIBS], [1.2, up * 0.6, PO_C.steel, PO.BLANK], [0.2, up]], 8, h * 0.84, 4.2); poNeonRing(s, 0, yc - h * 0.42, 0, r, 0.65, L.neon, 8);
  for (const [y, q] of [[up * 0.48, 3], [up * 0.6, 2.4], [up * 0.74, 1.7], [-dn * 0.56, 2.7], [-dn * 0.74, 1.9]]) { poTurn(s, 0, 0, yc + y, [[q, 0, PO_C.hull, -1], [q, 0.5], [0.2, 0.7]], 6); poFine(s, () => poLid(s, poGon(6, q), yc + y, PO_C.hullDark, true)); }
  poLit(s, "always", () => { s.ico(0, yc + up + 0.5, 0, 0.8, PO_C.core); s.ico(0, yc - dn, 0, 0.9, PO_C.warn); });
});

// ---- the Court of Unsolicited Freight ----
// The horn calls for order. It had to be a size that a billboard would notice.
const popCourt = (b: Building, _g: Batch, s: Batch) => popLot(b, s, (L) => {
  const y1 = 7, H = L.h, m = L.shut(1) ? -1 : L.shut(3) ? 1 : popSide(L), g = m * 0.95, x = -Math.sin(g) * 1.5, z = -Math.cos(g) * 1.5, r = 6.4, yc = H - 13.5, n = 10, hy = 7;
  poFootDrum(s, L, 6.4, 5.2, y1);
  poTurn(s, x, z, y1 - 0.4, [[5, 0, L.c2, PO.HULL], [3.8, (yc - y1) * 0.4, L.c2, PO.HULL], [3.8, yc - y1 + 0.6, L.c2, PO.HULL]], 8);
  poTurn(s, x, z, yc, [[3, 0], [r, 3.6, poDark(L.c, 0.62), PO.HULL], [r + 0.2, 9.4, L.c, popWin(PO.SLIT)], [r * 0.8, 11.6, L.c2, PO.RIBS], [r * 0.3, 13.2, L.c2, PO.RIBS], [0, 13.4]], 12, 5.8); poNeonRing(s, x, yc + 3.6, z, r, 0.7, L.neon); poAntennas(s, x - m * 2, H - 1, z, 7, PO_C.steel, m);
  // The horn: two flares on a driver, with a red light in its throat.
  poAt(s, x, yc + hy, z, g, () => {
    const F: [number, number][] = [[4.6, 2.6], [6.6, 2.6], [6.7, 1.7], [7.8, 2.2], [9.8, 4.8], [11, 5.3]], P = (q: number, i: number, d: number) => { const e = i / n * Math.PI * 2; return [Math.cos(e) * q, Math.sin(e) * q, d]; };
    s.skin(F.map(([d]) => [0, 0, d]), (i) => F[i][1], (i) => (i < 2 ? PO_C.hullDark : PO_C.accentA), n);
    for (let i = 0; i < n; i++) { poLit(s, "own", () => { s.poly([P(5.3, i, 11), P(5.3, i + 1, 11), P(4.6, i + 1, 11), P(4.6, i, 11)], null, L.neon); s.poly([P(4.6, i, 11), P(4.6, i + 1, 11), P(1.8, i + 1, 7.8), P(1.8, i, 7.8)], null, poMix(PO_C.warn, PO_C.dark, 0.3)); }); }
    poLit(s, "always", () => poDisc(s, 0, 0, 1.8, poMix(PO_C.warn, PO_C.white, 0.3), -1, 7.8, n)); poBeam(s, [0, -7.4, 2.4], [0, -2.2, 8], 0.9, PO_C.hullMid);
  });
  // The jury, on the other side, where it is quieter.
  poRoundAt(s, x, z, 3.6, y1 + (yc - y1) * 0.46, g + 2.6, () => poPod(s, 0, 0, 5, 4.4, 2.6, L.c, popWin(PO.CAPSULE), 0, 1));
  poAt(s, L.door, 5, 6.4, 0, () => poNameBoard(s, "ORDER", 0, 0, 1.9, L.neon));
});

export const SCIFIPUBLIC_TYPES: Record<string, BuildingType> = {
  popHall: { draw: popHall, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [14, 20], mats: ["tile"], corner: "may" },
  popSchool: { draw: popSchool, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [9, 13], mats: ["tile"], corner: "may" },
  popInfirmary: { draw: popInfirmary, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [16, 24], mats: ["tile"], corner: "may" },
  popDoors: { draw: popDoors, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [12, 17], mats: ["tile"], corner: "may" },
  popSteeples: { draw: popSteeples, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [18, 25], mats: ["tile"], corner: "may" },
  popBaths: { draw: popBaths, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [9, 12], mats: ["tile"], corner: "may" },
  popTheatre: { draw: popTheatre, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [10, 13], mats: ["tile"], corner: "may" },
  popLibrary: { draw: popLibrary, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [14, 22], mats: ["tile"], corner: "may" },
  popCourt: { draw: popCourt, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 15], mats: ["tile"], corner: "may" },
  popClock: { draw: popClock, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [24, 30], mats: ["tile"], corner: "may" },
  popBend: { draw: popBend, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [18, 24], mats: ["tile"], corner: "may" },
  popAllotments: { draw: popAllotments, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 17], mats: ["tile"], corner: "may" },
  popGarden: { draw: popGarden, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [1, 3], mats: ["tile"], corner: "may" },
  popPond: { draw: popPond, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [1, 3], mats: ["tile"], corner: "may" },
};
