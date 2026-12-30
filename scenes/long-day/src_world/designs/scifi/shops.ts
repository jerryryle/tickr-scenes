// Overpost's shops and offices, set 5 of the city's buildings. They are its brightest streets: the walls are plain hull, and the light is in a few
// large places, such as a lit passage, a wall of text or the underside of a saucer. The guide to the kit is at the top of scifi.ts.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBeam, poCollar, poDark, poDisc, poFin, poFine, poFrame, poGon, poGrow, poLid, poLit, poMix, poMove, poNeon, poNeonBar, poNeonEdge, poNeonFrame, poNeonRing, poOn, poPanel, poPipe, poRect, poRound, poRoundAt, poSaucer, poScale, poSignBoard, poStar, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAntennas, poAwning, poBladeSign, poCore, poDish, poEntrance, poFlapDoor, poFoot, poFootDrum, poFootLegs, poHoop, poLot, poNameBoard, poPad, poRoundel, poShop, poShopRow, poWord } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";
import { plPuff, plSlide, plTurn } from "../../../src/city-scifi/moving.ts";

// ---- what several of them use ----
const POS_WIN = (pattern: number) => poTile(pattern, PO_TRIM.hull);
const posLoud = (L: PoLot) => L.c2 === PO_C.accentA || L.c2 === PO_C.accentB;
// The second hull. A lot whose second paint is one of the two bright accents wears it on one part alone (posPop), and so does without it here.
const posSecond = (L: PoLot) => (posLoud(L) || L.c2 === L.c ? PO_C.hullMid : L.c2);
// A hull of another hue than its first: violet beside teal, and teal beside the rest.
const posOther = (L: PoLot) => ((L.c >> 8 & 255) > (L.c & 255) * 0.85 ? PO_C.lilac : PO_C.hull);
const posPop = (L: PoLot, plain: number) => (posLoud(L) ? L.c2 : plain);
// Which way a building leans: 1 to the right, -1 to the left.
const posHand = (L: PoLot) => (L.M(1) < 0.5 ? 1 : -1);
// The side of a small lot that is open to a street, 1 for its right and -1 for its left. Nothing may stand out on the other, nor behind.
const posOpen = (L: PoLot) => (L.shut(1) ? -1 : L.shut(3) ? 1 : posHand(L));
// One puff of steam after another out of (x, y, z).
const posSteamer = (s: Batch, x: number, y: number, z: number, r: number, phase: number) => { for (const k of [0, 0.5]) plPuff(s, [1.6, 7, 0.6], 8, () => s.ico(x, y, z, r, 0xe8f2fa, 0.85), (phase + k) % 1); };

// A word in neon on a dark plate that stands by itself and reads from the front and from behind, its foot at y in poAt's frame. The plate is 0.83 h a letter and
// 0.7 h more wide, and 1.8 h high. 16 triangles, and the letters twice, which are about 12 each.
const posBoard = (s: Batch, word: string, y: number, h: number, c: number, rim: number) => {
  const w = word.length * h * 0.833 + h * 0.7, H = h * 1.8; poLit(s, "own", () => s.box(0, y + H / 2, 0, w + 0.4, H + 0.4, 0.5, rim));
  for (const k of [0, 1]) poAt(s, 0, y, 0, k * Math.PI, () => { poPanel(s, 0, 0, w, H, PO_C.hullDark, -1, 0.29); poWord(s, word, 0, h * 0.4, h, c, 0.35); });
};

// ---- great lots ----
// Going Up, the Department Store: each notice moved its front door up by a deck, so it added a step of shop for each and went on after the last. The
// steps go round a glass lift shaft, and the sign on the shaft says where the next one will be.
const posStairStore = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 1.5 * PO_FLOOR, m = posHand(L), n = 5, top = L.h - 3, each = (top - y1 - 3) / n, c2 = posSecond(L), part = Math.PI * 2 / n, turn = (i: number) => m * (i * part - 0.5), up = (i: number) => y1 + 3 + (i + 1) * each, t = Math.min(7.6, each + 1), low = m > 0 ? 0 : 4, SH = poTile(PO.SHOP, L.neonT);
  poFoot(s, L, poRect(L.w, L.d, 5), y1, c2, L.c);
  // The shaft: old plate low down, and the glass of the lift over it, with the sign on top.
  poTurn(s, 0, 0, y1, [[9.4, 0, c2], [6.4, 4, c2, PO.HULL], [5.6, up(1) - t - y1, c2, PO.HULL], [3.7, up(1) - y1, c2, PO.BLANK], [3.6, top + 4 - y1, PO_C.hullDark, POS_WIN(PO.CURTAIN)]], 8);
  poTurn(s, 0, 0, top + 4, [[3.6, 0, posPop(L, c2)], [4.6, 0.6], [4.6, 1.8], [0.4, 2.6, c2, PO.RIBS]], 8); poAt(s, 0, top + 6.6, 0, 0, () => posBoard(s, "UP", 0, 3.6, PO_C.neonC, L.neon));
  for (let i = 0; i < n; i++) {
    const g = turn(i), r = 12 + i * 0.8, y = up(i), R: PoRing = [[0, 0], ...[-0.5, -0.17, 0.17, 0.5].map((q) => [Math.sin(g + q * part) * r, Math.cos(g + q * part) * r] as const)], I: PoRing = R.map(([x, z]) => [x * 0.8, z * 0.8] as const), c = i % 2 ? posOther(L) : L.c, y0 = y - t;
    // (A step hangs out from the shaft. All of the side that looks down on the step below is shop window, and the rest is plain but for its top floor.)
    poLid(s, I, y0, poDark(c, 0.45), true); poWalls(s, I, R, y0, y0 + 1.6, poDark(c, 0.6), PO.BLANK, 99, 99); poWalls(s, R, R, y0 + 1.6, y, c, SH, 2.6, 2.7, [low]); poWalls(s, R, R, y0 + 1.6, y, c, PO.HULL, PO_BAY, PO_FLOOR, [4 - low]);
    poWalls(s, R, R, y0 + 1.6, y - 3.2, c, PO.HULL, PO_BAY, PO_FLOOR, [1, 2, 3]); poWalls(s, R, R, y - 3.2, y, c, SH, 2.6, 3.2, [1, 2, 3]); poNeonEdge(s, R, y - 0.7, 1, L.neon); poLid(s, R, y, poDark(L.roof, 0.8), false, PO.PAVE);
    poFine(s, () => poBeam(s, [Math.sin(g) * 3, y0 - 5, Math.cos(g) * 3], [Math.sin(g) * r * 0.66, y0 + 0.2, Math.cos(g) * r * 0.66], 1, PO_C.hullMid));
    if (i === 1 || i === 3) { const q = r + 1; poPad(s, Math.sin(g) * q, y0 + 2.4, Math.cos(g) * q, 3.4, PO_C.hull, PO_C.neonC, 1.8, 8); }
  }
  const g = turn(0); plSlide(s, [0, Math.min(6, each), 0], 14, () => poLit(s, "own", () => s.box(Math.sin(g) * 3.8, up(1) + 2, Math.cos(g) * 3.8, 2.4, 3, 2.4, PO_C.lamp, g)));
});
// The Covered Street: a street of shops would not be built over, so the block was built round it. Two office towers stand on either side of the passage, and
// a saucer joins them high up, where neither can see into the other.
const posArcade = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const m = L.door > 1 ? -1 : posHand(L), yb = 13.6, H = L.h - yb, c2 = posSecond(L), p0 = 3.2, p1 = 9.8, pc = (p0 + p1) / 2, wide = p1 - p0, X = L.w / 2, Z = L.d / 2, SH = poTile(PO.SHOP, L.neonT), k0 = Math.floor(L.M(70) * 8);
  // The two blocks beside the passage, their outer walls leaning in over the walkway. (`pts` is the one on the right, and a left one is its mirror.)
  const block = (k: number, u0: number, u1: number): PoRing => { const c = 4, P: [number, number][] = [[u0, Z], [u1 - c, Z], [u1, Z - c], [u1, c - Z], [u1 - c, -Z], [u0, -Z]]; return k > 0 ? P : P.map(([x, z]): [number, number] => [-x, z]).reverse(); };
  for (const [k, u0, u1, c] of [[-m, -p0, X, L.c], [m, p1, X, c2]]) {
    const R = block(k, u0, u1), T = R.map(([x, z]) => [x * k > u1 - 5 ? x - k * 1.4 : x, z * 0.93] as const), f = k > 0 ? 0 : 4, w = u1 - u0 - 4, mid = k * (u0 + w / 2), out = [0, 1, 2, 3, 4];
    poWalls(s, R, R, 0, 4.6, c, PO.HULL, PO_BAY, PO_FLOOR, out); poWalls(s, R, T, 4.6, yb, c, PO.HULL, PO_BAY, PO_FLOOR, out); poNeonEdge(s, R, 4.1, 0.5, L.neon, out);
    poWalls(s, R, R, 0.4, 9.2, poDark(c, 0.8), poTile(PO.SHOP, k > 0 ? PO_TRIM.neonA : PO_TRIM.neonB), 2.8, 2.9, [5]); poWalls(s, R, R, 9.2, yb, poDark(c, 0.7), PO.BLANK, 99, 99, [5]);
    poOn(s, R, f, 0, 0, (l) => { if (k === m) { poPanel(s, 0, 0.6, l - 0.8, 2.6, c, SH, 0.05, 1, 2); return; } poNeonFrame(s, L.door - mid, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door - mid, 0, c, L.trim, c2, 0, L.neon)); poShopRow(s, 0.3 - l / 2, l / 2 - 0.3, 0, L.door - mid, (i) => k0 + i * 3, c, c2, L.neonT); });
    poOn(s, R, 4 - f, 0, 0, (l) => poPanel(s, 0, 0.6, l - 1.4, 2.6, c, SH, 0.05, Math.max(1, Math.round(l / 2.2)), 2)); poOn(s, R, 2, 0, 0, (l) => { poPanel(s, 0, 0.6, l - 2, 2.6, c, SH, 0.05, Math.round(l / 2.2), 2); poFine(s, () => poShop(s, 0, 0, 5.4, 3.4, k0 + 2 + k, c, c2)); });
  }
  // The roof over them, the lit ceiling of the passage, its tubes, and the frame at each end.
  poLid(s, poRect(L.w - 2.8, L.d * 0.93, 4), yb, poDark(L.roof, 0.8), false, PO.PAVE);
  s.boxFaces(0b110000, m * pc, yb - 1.1, 0, wide, 2.2, L.d * 0.94, PO_C.hullDark); poLit(s, "own", () => { s.poly([[m * pc + wide / 2, yb - 2.2, Z * 0.94], [m * pc - wide / 2, yb - 2.2, Z * 0.94], [m * pc - wide / 2, yb - 2.2, -Z * 0.94], [m * pc + wide / 2, yb - 2.2, -Z * 0.94]], null, poMix(L.neon, PO_C.hullDark, 0.45)); });
  poLit(s, "own", () => poLid(s, poRect(1.6, L.d - 1, 0, m * pc, 0), 0.05, poMix(L.neon, PO_C.hullDark, 0.3)));
  for (const u of [-1.6, 1.6]) poFine(s, () => poPipe(s, [[m * pc + u, yb - 3.2, Z * 0.92], [m * pc + u, yb - 3.2, -Z * 0.92]], 0.75, PO_C.steel, PO_C.hull));
  for (const k of [0, 1]) poAt(s, 0, 0, 0, k * Math.PI, () => { const x = (k ? -m : m) * pc; poNeonFrame(s, x, 0, wide - 1, yb - 2.4, 0.7, L.neon, Z + 0.06); const sign = () => poAt(s, x, 0, Z * 0.95, 0, () => posBoard(s, "OPEN", yb - 1.4, 2.2, PO_C.neonC, L.neon)); if (k) poFine(s, sign); else sign(); });
  // The towers, and what joins them.
  const ax = -m * 7.2, bx = m * 9.8, hb = H * 0.66, ribbon = POS_WIN(PO.RIBBON);
  // (The taller has a second bulge, which was added when the first was full.)
  poTurn(s, ax, -1, yb, [[6, 0, poDark(L.c, 0.7), PO.HULL], [8.8, H * 0.16, L.c, PO.HULL], [8.8, H * 0.36, L.c, ribbon], [5, H * 0.52, L.c, PO.HULL], [7.4, H * 0.64, L.c, PO.HULL], [7, H * 0.84, L.c, ribbon], [2.4, H, L.c, PO.RIBS]], 12); poNeonRing(s, ax, yb + H * 0.16, -1, 8.8, 0.6, L.neon); poNeonRing(s, ax, yb + H * 0.64, -1, 7.4, 0.6, L.neon);
  poTurn(s, bx, 1, yb, [[4.4, 0, poDark(c2, 0.7), PO.HULL], [6, hb * 0.3, c2, PO.HULL], [5.8, hb * 0.66, c2, POS_WIN(PO.SLIT)], [3, hb, c2, PO.HULL]], 10);
  poSaucer(s, m * 5.4, 0, yb + hb * 0.88, 10.6, 6.6, 3, posPop(L, PO_C.hull), POS_WIN(PO.PORT), L.neon, 12, L.roof);
  poAntennas(s, ax, L.h - 0.6, -1, H * 0.12 + 5, PO_C.steel, m); poFine(s, () => poDish(s, m * 8, yb + hb * 0.88 + 5.4, 1, 2.8, m * 0.8, 0.7, PO_C.steel));
});
// The SOUP™ offices: the firm that owns the word lives in the pressure vessel it started with. A newer and smaller one is plugged into its side, and the
// offices are the lit band round the middle.
const posTin = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, m = posHand(L), c2 = posSecond(L), x = -m * 3.4, y0 = y1 + 1.6, h = L.h - 3 - y0, r = 9.2, yc = y0 + h * 0.5, bh = 7.6, hull = PO.RIBS;
  poFootLegs(s, L, y1, c2, L.c);
  poTurn(s, x, 0, y0, [[2.4, 0, poDark(L.c, 0.6)], [6.6, 1.2, poDark(L.c, 0.6), PO.HULL], [r, 4.6, L.c, PO.HULL], [r, h * 0.5 - bh / 2, L.c, hull]], 10);
  poTurn(s, x, 0, yc + bh / 2, [[r, 0, L.c], [r, h * 0.5 - bh / 2 - 5, L.c, hull], [6.8, h * 0.5 - bh / 2 - 1.4, L.c, PO.HULL], [2.4, h * 0.5 - bh / 2, L.c, PO.HULL]], 10);
  // The band of offices, which stands out all the way round, and the word.
  poTurn(s, x, 0, yc - bh / 2, [[r, 0, PO_C.hullDark], [r + 1.4, 0.8, PO_C.hullDark], [r + 1.4, bh - 0.8, PO_C.hullDark, POS_WIN(PO.CURTAIN)], [r, bh, PO_C.hullDark, PO.BLANK]], 10);
  for (const k of [-1, 1]) poNeonRing(s, x, yc + k * (bh / 2 - 0.5), 0, r + 1.4, 0.55, L.neon, 10);
  for (const k of [-1, 1]) poAt(s, x, yc - 3.3, k * (r + 1.9), 0, () => posBoard(s, "SOUP", 0, 3.6, PO_C.neonC, L.neon));
  // (A gauge of light on each side shows how full it is.)
  for (const k of [-1, 1]) poFine(s, () => poRoundAt(s, x, 0, r * 0.97, y0 + 5, k * m * 1.05 + (k > 0 ? 0 : Math.PI), () => { const lo = h * 0.5 - bh / 2 - 5.6; s.boxOpen(5, 0, lo / 2, 0.2, 2.2, lo, 0.5, PO_C.hullDark); poNeonBar(s, 0, 0.5, 1.2, lo - 1, L.neon, 0.5); }));
  poFine(s, () => poTurn(s, x, 0, yc + bh / 2 + (h * 0.5 - bh / 2 - 5) * 0.5, [[r + 0.05, 0, L.c], [r + 0.05, 3, L.c, POS_WIN(PO.CAPSULE)]], 10, 3));
  poFine(s, () => { for (const q of [0.2, 0.8]) poCollar(s, x, 0, y0 + h * q, r, 0.6, 1.3, c2, 10); });
  // The cage: four masts that lean in and are tied by a hoop round the shoulder.
  const yt = L.h - 6.4; for (const i of [-1, 1]) for (const k of [-1, 1]) poBeam(s, [i * 13.4, y1, k * 13.4], [x + i * 6.6, yt + (i === m ? 6 : 0), k * 6.6], 1.3, PO_C.hullMid);
  poFine(s, () => poCollar(s, x, 0, yt - 2.6, 9, 0.9, 1.6, posPop(L, c2), 10));
  // The second vessel, the pipe that feeds it, and the valve and the gauge.
  const vx = m * 11.4, vh = Math.max(11, h * 0.34), vy = y0 + h * 0.5 - bh / 2 - vh * 0.62; poTurn(s, vx, 1.5, vy, [[0.6, 0, poDark(c2, 0.6)], [3.8, 1.6, poDark(c2, 0.6)], [4.8, 4, c2, PO.HULL], [4.8, vh - 4, c2, POS_WIN(PO.RIBBON)], [3.6, vh - 1.4, c2], [0.6, vh, c2]], 8);
  s.boxFaces(0b111100, m * 6, vy + vh * 0.45, 1.5, 6, 3, 3, PO_C.hullMid); poFine(s, () => poPipe(s, [[vx, vy + vh - 0.6, 1.5], [vx, vy + vh + 4.6, 1.5], [vx - m * 6, vy + vh + 6.4, 1.5]], 0.9, PO_C.steel, PO_C.hullDark));
  poRoundAt(s, x, 0, r * 0.97, y0 + h * 0.23, m * 0.3, () => { poFine(s, () => { poRoundel(s, 0, 0, 2.2, PO_C.hullDark, PO_C.steel, poTile(PO.DIAL, L.neonT), 0.5); poBeam(s, [-4, 1, -0.6], [-4, 1, 1.4], 0.5, PO_C.steel); poAt(s, -4, 1, 1.2, 0, () => poHoop(s, 0, 0, 1, 0.35, 0.4, PO_C.warn, 8)); }); });
  poAntennas(s, x, L.h - 3.2, 0, 7, PO_C.steel, m);
});
// The Claims Office: one whole block of floors was slid out of the tower to look for the ground's receipt. Closing it again would be giving up.
const posCabinet = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, m = posHand(L), H = L.h - y1, c2 = posSecond(L), bh = Math.min(4 * PO_FLOOR, H * 0.32), yc = y1 + H * 0.5, R = poGon(8, 11.4), T = poGon(8, 10.4), win = POS_WIN(PO.DASH), out = 7.6;
  poFootDrum(s, L, 15, 13, y1, c2, L.c);
  poWalls(s, poGon(8, 12.6), R, y1, y1 + 3, poDark(L.c, 0.6), PO.BLANK); poWalls(s, R, R, y1 + 3, yc, L.c, PO.HULL); poLid(s, R, yc, PO_C.hullDark);
  // The hole, whose back is the bare core, and the floors over it.
  const C = poGon(8, 6.4, -m * 1.5, 0), y2 = yc + bh; poWalls(s, C, C, yc, y2, PO_C.dark, PO.CONDUIT); poLid(s, R, y2, PO_C.hullDark, true); poWalls(s, R, T, y2, L.h, L.c, win, 4.4); poLid(s, T, L.h, poDark(L.roof, 0.8)); poNeonEdge(s, R, y2, 0.6, L.neon); poNeonEdge(s, R, yc - 0.6, 0.6, L.neon);
  // The block that is out: its windows are all lit, its underside is a lamp, and it stands on two rails with a ram on each.
  const B = poMove(poScale(R, 0.97), m * out, 0), by = yc + 0.9, bt = y2 - 0.8, c = posPop(L, posOther(L)), face = m > 0 ? 1 : 7;
  poWalls(s, B, B, by, bt, c, POS_WIN(PO.CURTAIN), 2.8, 3.4); poLid(s, B, bt, poDark(c, 0.6)); poLit(s, "lamp", () => poLid(s, B, by, poMix(L.neon, PO_C.lamp, 0.35), true)); poNeonEdge(s, B, by, 1.1, L.neon);
  for (const k of [-1, 1]) { s.box(m * 8.4, yc + 0.45, k * 5.2, 14, 0.9, 1.3, PO_C.steel); poBeam(s, [m * 9.2, yc - 6.4, k * 4.4], [m * 15.4, yc, k * 5.2], 1.1, PO_C.hullMid); }
  poOn(s, B, 0, by + bh * 0.42, 0, () => poNameBoard(s, "PENDING", 0, 0, 1.3, PO_C.neonC, L.neon, 0.4)); poOn(s, B, face * 2 % 8, by + bh * 0.42, 0, () => poNameBoard(s, "PENDING", 0, 0, 1.3, PO_C.neonC, L.neon, 0.4));
  // The heat fins, on the side that the block left.
  for (const [i, q] of [1, 0.7, 0.45].entries()) poFin(s, -m * 3, L.h - 9, 0, -m * (Math.PI / 2 + (i - 1) * 0.8), [[7, 0], [10.4, 3], [10.4, 9 + 9 * q], [7, 9 + 5 * q]], 0.8, c2, i === 1 ? L.neon : 0);
  poTurn(s, m * 3.4, 0, L.h, [[4.6, 0, c2], [4.2, 3.4, c2, PO.VENT], [2, 4.4, c2, PO.BLANK], [0.1, 4.6]], 8); poAntennas(s, m * 3.4, L.h + 4.4, 0, 8, PO_C.steel, m);
});
// The Market: stalls were cleared off the walkways for the ships, so they went up a mast and left out the walls. Three floors of them hang under one shell, each
// larger than the one below, since the best pitches are the ones that a ship reaches first.
const posMarket = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const m = posHand(L), c2 = posSecond(L), y1 = 7.6, ys = L.h - 4.4, F = (ys - y1) / 3, SH = [PO_TRIM.neonB, PO_TRIM.neonA, PO_TRIM.neonC], floor = (i: number) => { const w = 22.5 + i * 5.4, x = m * (i - 1) * 1.1; return poRound(w, w, 7.5, x, 0); };
  poFootDrum(s, L, 11, 5, y1 - 1.6, c2, L.c);
  for (let i = 0; i < 3; i++) {
    const R = floor(i), y = y1 + i * F, w = 22.5 + i * 5.4, x = m * (i - 1) * 1.1, I = poRound(w - 8.4, w - 8.4, 4, x, 0);
    poWalls(s, poGrow(R, -1.6), R, y - 1.1, y - 0.1, poDark(L.c, 0.6), PO.BLANK); poLid(s, poGrow(R, -1.6), y - 1.1, poDark(L.c, 0.5), true); poNeonEdge(s, R, y - 0.1, 1, L.neon); poLid(s, R, y + 0.9, poDark(PO_C.hull, 0.7), false, PO.PAVE);
    poWalls(s, I, I, y + 0.9, y + F - 1.1, L.c, poTile(PO.SHOP, SH[i]), 2.8, 2.7); if (i === 2) poLid(s, I, y + F - 1.1, PO_C.hullDark);
    // (A few stalls out on the deck.)
    poFine(s, () => { for (const [k, g] of [0.5, 2.1, 3.9, 5.3].entries()) poRoundAt(s, x, 0, w * 0.41, y + 0.9, g + i, () => { poLit(s, "own", () => s.box(0, 1, 0, 2.6, 1.1, 1.1, [PO_C.neonB, PO_C.neonA, PO_C.lamp][(k + i) % 3])); s.box(0, 2.5, 0, 3.2, 0.2, 2, k % 2 ? L.c : c2); }); });
  }
  // The shell, which opens upwards and is tipped a little to shed the rain, the mast through it, and the cables that hold the floors.
  const n0 = s.mark(); poTurn(s, 0, 0, ys, [[10.4, -1.4, PO_C.hullDark], [12.4, 0.6, PO_C.hullDark, PO.BLANK], [17.4, 3.4, PO_C.hullMid, PO.RIBS], [17.4, 4.4, PO_C.hullMid, PO.BLANK], [11, 1.8, PO_C.hullMid, PO.RIBS], [2, 1.2, PO_C.hullMid, PO.RIBS]], 12); s.liftFrom(n0, 0, (x) => m * x * 0.075);
  poTurn(s, 0, 0, y1 - 1.6, [[2.2, 0, posPop(L, c2)], [1.5, L.h + 8 - y1, posPop(L, c2)], [0.1, L.h + 9 - y1]], 8); poNeonRing(s, 0, L.h + 5, 0, 1.6, 0.5, L.neon, 8);
  for (let i = 0; i < 6; i++) { const g = (i + 0.5) / 6 * Math.PI * 2, u = Math.sin(g), v = Math.cos(g), k = m * u * 16 * 0.075; poBeam(s, [0, L.h + 7, 0], [u * 16.4, ys + 4 + k, v * 16.4], 0.3, PO_C.steel); poFine(s, () => poBeam(s, [u * 16.2, ys + 3 + k, v * 16.2], [u * 10.4 - m * 1.1, y1, v * 10.4], 0.34, PO_C.steel)); }
  poAt(s, 0, y1 + F * 2 + 2.2, 0, 0, () => { for (const k of [0, 1]) poAt(s, m * 1.1, 0, 0, k * Math.PI, () => poFine(s, () => poNameBoard(s, "SALE", 0, -0.6, Math.min(2.6, F * 0.32), PO_C.neonC, L.neon, 13))); });
});

// ---- slabs ----
// The Bank: a ship was blown into the last one in 2737. This one hangs its strongroom out in front, where everyone can keep an eye on it.
const posBank = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 5.4, m = posHand(L), c2 = posSecond(L), r = 6.6, x = m * 8.4, y = L.h - r, ball = PO_C.brass, hx = -m * 6.6, hh = Math.max(6.4, (L.h - y1) * 0.46);
  poFoot(s, L, poRect(L.w, L.d, 2.4), y1, c2, L.c);
  // The hall, whose front slopes back.
  const A = poRect(15.6, 12, 0, hx, -0.6), T: PoRing = [[A[0][0] + 1, A[0][1] - 6], [A[1][0] - 1, A[1][1] - 6], [A[2][0] - 1, A[2][1] + 0.6], [A[3][0] + 1, A[3][1] + 0.6]];
  poWalls(s, A, T, y1, y1 + hh, L.c, PO.HULL, PO_BAY, PO_FLOOR, [1, 2, 3]); poWalls(s, A, T, y1, y1 + hh, L.c, POS_WIN(PO.RIBBON), PO_BAY, 3.2, [0]); poLid(s, T, y1 + hh, poDark(L.roof, 0.8)); poNeonEdge(s, T, y1 + hh - 0.5, 0.5, L.neon);
  poAt(s, hx, y1 + hh, -3.4, 0, () => posBoard(s, "BANK", 0.2, 2.7, PO_C.neonC, L.neon));
  // The strongroom.
  poTurn(s, x, 0, y - r, [[0.1, 0, poDark(ball, 0.7)], [r * 0.6, r * 0.2, poDark(ball, 0.75)], [r * 0.92, r * 0.6, ball], [r, r, ball, PO.HULL], [r * 0.92, r * 1.4, ball, PO.HULL], [r * 0.6, r * 1.8, ball], [0.1, r * 2, ball]], 12);
  poRoundAt(s, x, 0, r * 0.86, y, m * 0.12, () => {
    poHoop(s, 0, 0, 3.1, 1.1, 1.2, PO_C.hullDark, 12); poDisc(s, 0, 0, 3.1, PO_C.hullMid, PO.BLANK, 0.9, 12); for (const g of [0, 1, 2]) s.boxR(0, 0, 1.05, 5.8, 0.8, 0.5, PO_C.steel, 0, 0, g * Math.PI / 3 + 0.3); poLit(s, "own", () => poHoop(s, 0, 0, 3.1, 0.75, 1.34, L.neon, 12));
    plTurn(s, [0, 0, 1.6], "z", -6, () => poLit(s, "own", () => { for (const g of [0, 0.34, 0.68]) { const p = (a: number, q: number) => [Math.cos(a) * q, Math.sin(a) * q, 1.42]; s.poly([p(g, 3), p(g, 3.95), p(g + 0.34, 3.95), p(g + 0.34, 3)], null, poMix(PO_C.lamp, 0xffffff, 0.6)); } }));
  });
  poFine(s, () => { for (const q of [-1, 1]) poCollar(s, x, 0, y + q * 3.3 - 0.7, r * 0.86, 0.5, 1.4, PO_C.hullDark, 12); });
  // The four clamps: an arm out from a turntable, an elbow, and a claw on the steel.
  poTurn(s, x, 0, y1, [[5.4, 0, PO_C.hullMid], [4.6, 1, PO_C.hullMid], [2.6, 1.6]], 8);
  for (const i of [-1, 1]) for (const k of [-1, 1]) {
    const e: PoP3 = [x + i * 6.6, Math.max(y1 + 2.4, y - 6.4), k * 5.8], t: PoP3 = [x + i * 4.9, y + 0.8, k * 4.5], c = posPop(L, L.c);
    poBeam(s, [x + i * 3.2, y1 + 0.4, k * 3.2], e, 1.7, c); poBeam(s, e, t, 1.4, c); s.box(e[0], e[1], e[2], 2.1, 2.1, 2.1, PO_C.hullDark, 0.78); poFine(s, () => s.box(t[0], t[1], t[2], 2.2, 2.6, 2.2, PO_C.hullDark, 0.78));
  }
  poAntennas(s, hx - m * 5, y1 + hh, -3.6, 9, PO_C.steel, m);
});
// The Mutual Assurance: it leans on its short neighbour, which is insured with it. The ram was added by the neighbour.
const posLean = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 5.4, m = posHand(L), H = L.h - y1, c2 = posSecond(L), D = Math.min(13, H * 0.17), w = 11.4, d = 9.6, x0 = -m * 9, at = (q: number) => poRect(w, d, 1.6, x0 + m * D * q, 0), y = (q: number) => y1 + H * q, xc = (q: number) => x0 + m * D * q;
  poFoot(s, L, poRect(L.w, L.d, 2.4), y1, c2, L.c);
  for (const [q0, q1, t] of [[0, 0.3, PO.HULL], [0.3, 0.86, POS_WIN(PO.RIBBON)], [0.86, 1, PO.HULL]]) poWalls(s, at(q0), at(q1), y(q0), y(q1), L.c, t, 2.8);
  poLid(s, at(1), L.h, poDark(L.roof, 0.8));
  // The line of light on the edge that hangs over, from the deck to the top, front and back, and round the top.
  for (const k of [-1, 1]) poNeon(s, [[xc(0) + m * (w / 2 - 0.4), y1, k * (d / 2 - 0.4)], [xc(1) + m * (w / 2 - 0.4), L.h + 0.3, k * (d / 2 - 0.4)]], 1.5, L.neon); poNeonEdge(s, at(1), L.h - 0.9, 0.9, L.neon);
  // The neighbour, the collar that holds the two together, and the ram.
  const hd = Math.max(13, H * 0.36), nx = m * 9.6; poTurn(s, nx, 0, y1, [[6.8, 0, c2], [6, 2, c2, PO.HULL], [6, hd - 2.4, c2, POS_WIN(PO.CAPSULE)], [4.6, hd, c2, PO.RIBS], [0.1, hd + 0.4, c2]], 10);
  const qc = 0.26, cx = (xc(qc) - m * w / 2 + nx + m * 6) / 2, cw = Math.abs(nx + m * 6 - xc(qc) + m * w / 2) + 1.6, K = poRound(cw, 14, 5, cx, 0), yk = y(qc), kc = posPop(L, PO_C.hullMid); poWalls(s, K, K, yk - 1.3, yk + 1.3, kc, PO.BLANK); poLid(s, K, yk + 1.3, poDark(kc, 0.8)); poLid(s, K, yk - 1.3, poDark(kc, 0.5), true);
  const qr = 0.66, f: PoP3 = [nx + m * 0.6, y1 + hd - 0.4, 0], t: PoP3 = [xc(qr) + m * (w / 2 - 0.6), y(qr), 0], mid: PoP3 = [f[0] + (t[0] - f[0]) * 0.55, f[1] + (t[1] - f[1]) * 0.55, 0];
  poBeam(s, f, mid, 3.4, PO_C.hullMid); poBeam(s, mid, t, 2, PO_C.steel); poFine(s, () => { s.box(f[0], f[1] + 0.6, 0, 4.6, 1.6, 4.6, PO_C.hullDark); s.box(t[0], t[1], 0, 1.2, 4.4, 4.4, PO_C.hullDark); });
  // The sign on top, the one thing about it that is upright.
  poAt(s, xc(1), L.h, 0, 0, () => posBoard(s, "FINE", 0.2, 2.6, PO_C.neonC, L.neon));
  poAntennas(s, xc(1) - m * 3.4, L.h, -2.4, 11, PO_C.steel, m);
});
// The Minutes: the council's proceedings go up the front of it as they are read out. Offices are let behind, between the lines.
const posTypist = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, m = posHand(L), c2 = posSecond(L), x = -m * 5.2, w = 18, r = w / 2, ys = y1 + 1.4, yt = L.h + 1.5, z0 = 5, z1 = 7, bh = (L.h - y1) * 0.78;
  poFootLegs(s, L, y1, c2, L.c);
  // The screen: a plate with round ends, lines of text all over its front and a tube of light round its edge.
  const N = 8, P: [number, number][] = []; for (const [cy, a0] of [[yt - r, 0], [ys + r, Math.PI]]) for (let i = 0; i <= N; i++) { const a = a0 + i / N * Math.PI; P.push([x + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  const n = P.length, I = P.map(([u, v]) => [x + (u - x) * 0.93, v + (v > (ys + yt) / 2 ? -0.6 : 0.6)]);
  s.poly(I.map(([u, v]) => [u, v, z1]), I.map(([u, v]) => [u / 7 + 50, v / 6]), PO_C.dark, poTile(PO.SCREEN, L.neonT)); s.poly([...P].reverse().map(([u, v]) => [u, v, z0]), [...P].reverse().map(([u, v]) => [u / PO_BAY + 50, v / PO_FLOOR]), poDark(L.c, 0.7), PO.HULL);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], q = P[j], u = I[i], v = I[j]; s.poly([[a[0], a[1], z1], [a[0], a[1], z0], [q[0], q[1], z0], [q[0], q[1], z1]], null, L.c); poLit(s, "own", () => s.poly([[u[0], u[1], z1], [a[0], a[1], z1], [q[0], q[1], z1], [v[0], v[1], z1]], null, L.neon)); }
  // The printing head, on its rail across the foot.
  s.box(x, ys + 5.2, z1 + 0.2, w - 2.4, 0.5, 0.4, PO_C.steel); poAt(s, x - 5, ys + 5.2, z1 + 0.3, 0, () => plSlide(s, [10, 0, 0], 6, () => { s.box(0, 0, 0.1, 3, 2.2, 0.8, posPop(L, PO_C.hull)); poLit(s, "own", () => s.box(0, 1.3, 0.1, 3, 0.5, 0.7, 0xffffff)); }));
  // The offices behind it.
  const B = poRound(20, 10, 4.6, m * 5.2, -2.7), T = poRound(16, 9, 4.2, m * 3.6, -2.7); poWalls(s, poGrow(B, -1.6), B, y1, y1 + 3, poDark(L.c, 0.6), PO.BLANK); poWalls(s, B, T, y1 + 3, y1 + bh, L.c, POS_WIN(PO.CAPSULE)); poLid(s, T, y1 + bh, poDark(L.roof, 0.8)); poNeonEdge(s, T, y1 + bh - 0.9, 0.9, L.neon);
  for (const q of [0.3, 0.86]) s.box(x, y1 + bh * q, 3.2, 8, 2.4, 4.6, PO_C.hullMid);
  poTurn(s, m * 8, -2.6, y1 + bh, [[3.6, 0, c2], [3.6, 3.6, c2, PO.VENT], [1.6, 4.8, c2, PO.RIBS], [0.1, 5]], 8); poDish(s, m * 2.4, y1 + bh, -3.4, 3, m * 0.6, 0.8, PO_C.steel, 2);
});
// The Beacon: the shop was told to leave a light on for the collection ship, and asked how big. The light has a gallery
// on top of it, for watching out for the ship.
const posLamp = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const m = posHand(L), c2 = posSecond(L), tx = -m * 10.8, lx = m * 4.4, lz = 1.2, y1 = 5.6, hh = Math.max(14.4, L.h * 0.42), yl = hh + 7.4, r = 9.6, glow = poMix(PO_C.lamp, 0xffffff, 0.35), c = posPop(L, posOther(L));
  poFootDrum(s, L, 6.1, 5.8, y1, c2, L.c);
  // Its own lower half: a round store, a drum beside it, and the light that falls on their roofs.
  poTurn(s, m * 3.4, 0, y1 - 0.1, [[5.4, 0, poDark(L.c, 0.6)], [7.6, 1.6, L.c, PO.HULL], [7.2, hh - y1, L.c, POS_WIN(PO.RIBBON)]], 12); poNeonRing(s, m * 3.4, hh - 0.6, 0, 7.2, 0.6, L.neon); poLit(s, "own", () => poLid(s, poGon(12, 7.2, m * 3.4, 0), hh, poMix(L.c, PO_C.lamp, 0.55)));
  poTurn(s, m * 12.2, 0.6, 0, [[4.4, 0, c2], [4.4, 3.6, c2, poTile(PO.SHOP, L.neonT)], [4, hh * 0.6, c2, PO.HULL]], 10); poLit(s, "own", () => poLid(s, poGon(10, 4, m * 12.2, 0.6), hh * 0.6, poMix(c2, PO_C.lamp, 0.4)));
  // The tower, which goes on up past the arm to a head of its own.
  poTurn(s, tx, 0, 0, [[5.6, 0, c2], [4.8, L.h * 0.2, c2, PO.HULL], [4.4, yl - 1, c2, PO.HULL], [4.4, L.h - 7, c2, POS_WIN(PO.SLIT)], [6, L.h - 4.6, L.c, PO.BLANK], [6, L.h - 1, L.c, POS_WIN(PO.PORT)], [3, L.h, L.c, PO.RIBS], [0.1, L.h + 0.2]], 10); poNeonRing(s, tx, L.h - 4.4, 0, 6, 0.55, L.neon, 10);
  // The arm, as deep as a storey, and the strut that holds it.
  s.box((tx + lx) / 2 - m * 2, yl + 3.4, 0.4, Math.abs(lx - tx) - 4, 3, 4.2, PO_C.hullMid); for (const k of [-1, 1]) poBeam(s, [tx + m * 3.4, yl + 13, k * 1.6], [lx - m * 1, yl + 5, lz + k * 2.4], 0.9, PO_C.steel); poFine(s, () => poCollar(s, tx, 0, yl + 1.6, 4.4, 0.8, 3.6, PO_C.hullDark, 10));
  // The housing: a gallery with windows all round it, and nothing under it but light.
  poTurn(s, lx, lz, yl, [[r * 0.9, 0.3, PO_C.hullDark, -1], [r, 0, PO_C.hullDark], [r, 1.3, c], [r * 0.9, 4.2, c, POS_WIN(PO.CURTAIN)], [r * 0.84, 4.8, c, PO.BLANK], [2.4, 5.8, poDark(c, 0.8), PO.RIBS], [0.1, 5.8]], 12, 2.9); poNeonRing(s, lx, yl + 0.65, lz, r, 0.65, L.neon);
  poLit(s, "always", () => { poTurn(s, lx, lz, yl, [[0.1, -1.7, 0xffffff, -1], [3, -1.1, 0xffffff], [r * 0.9, 0.3, glow]], 12); });
  poAntennas(s, tx, L.h, 0, 8, PO_C.steel, m);
});

// ---- small lots ----
// Hot Wet Dinner: a canteen in a deep saucer at the end of its own stalk, up which a lit pipe brings the goods straight from the main. It is named after all it sells, and is
// careful about the word.
const posLadle = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const k = posOpen(L), c2 = posSecond(L), H = L.h, x = k * 1, z = 1, yb = H - 9.6, r = 8, pc = posPop(L, L.c);
  poFootDrum(s, L, 5.4, 4, 5, c2, L.c);
  const S: PoP3[] = [[-k * 5.7, 0, -5.7], [-k * 6.3, H * 0.24, -6.1], [-k * 6, H * 0.44, -5.6], [-k * 4.2, yb - 4.4, -3.8], [-k * 1, yb - 1.4, -0.8], [x, yb + 1.6, z]];
  s.skin(S, (i) => [2.3, 1.7, 1.5, 1.5, 1.7, 2.6][i], () => L.c, 8); poNeon(s, S.slice(0, 5).map((p, i): PoP3 => [p[0] + k * [2.5, 1.9, 1.7, 1.4, 1.2][i], p[1] + (i < 3 ? 0 : -1.6), p[2] + 0.6]), 0.9, L.neon);
  // The bowl, with its windows under the rim, and its flat roof with three vents.
  poTurn(s, x, z, yb, [[2, 0, poDark(L.c, 0.6)], [5.6, 1.1, poDark(L.c, 0.6), PO.HULL], [r - 0.6, 3.9, pc, PO.HULL], [r, 6.6, pc, POS_WIN(PO.CURTAIN)]], 12, 2.7); poNeonRing(s, x, yb + 7.2, z, r, 0.65, L.neon); poTurn(s, x, z, yb, [[r, 7.8, L.c], [r - 1.2, 8.4, L.c], [2, 9, PO_C.hullDark, PO.RIBS], [0.1, 9]], 12);
  for (const [i, [u, v, h]] of [[-2.6, -1, 3.2], [1, -3, 4.6], [2.8, 0.6, 2.4]].entries()) { poTurn(s, x + u, z + v, yb + 8, [[1.1, 0, c2], [0.9, h, c2], [1.2, h + 0.5, PO_C.steel]], 8); if (i < 2) posSteamer(s, x + u, yb + 9.4 + h, z + v, 1.1, i * 0.27 + L.M(5)); }
  for (const g of [0, 1]) poAt(s, x, yb + 8.6, z + 1.6 - g * 3.2, g * Math.PI, () => { s.boxOpen(5, 0, 1.7, -0.1, 8, 3.2, 0.2, PO_C.hullDark); poSignBoard(s, 0, 0.25, 7.6, "noodle", 0.04); });
});
// The Sublets: each shopkeeper let the roof to the next. The rent is paid upwards, and the noise comes down.
const posStack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 4.8, m = posHand(L), n = 4, e = (L.h - y1 - 0.6) / n, c2 = posSecond(L), C = [L.c, PO_C.hull, c2, L.c], T = [PO_TRIM.neonA, PO_TRIM.neonB, PO_TRIM.neonC, PO_TRIM.neonA], a = L.M(4) * 6.28, at = (i: number): [number, number] => [Math.sin(a + m * i * 2.3) * 1.5, Math.cos(a + m * i * 2.3) * 1.5];
  poFootDrum(s, L, 5.9, 5.4, y1, c2, L.c);
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i), y = y1 + i * e, r = [6, 5.5, 6, 5][i], c = i === 2 ? posPop(L, C[i]) : C[i];
    poTurn(s, x, z, y, [[r * 0.72, 0, poDark(c, 0.6)], [r, 1, poDark(c, 0.6), PO.BLANK], [r - 0.3, e - 0.7, c, poTile(PO.SHOP, T[i])]], 10, 2.6, 2.8); poNeonRing(s, x, y + 1, z, r, 0.32, L.neon, 10);
    poTurn(s, x, z, y, [[r + 0.4, e - 0.7, c, PO.BLANK], [r + 0.4, e]], 10); poLid(s, poGon(10, r + 0.4, x, z), y + e, poDark(L.roof, 0.8), false, PO.PAVE); poFine(s, () => poLid(s, poGon(10, r + 0.4, x, z), y + e - 0.7, poDark(c, 0.5), true));
  }
  // The stair, a ribbon that winds up the outside.
  const N = 20, rise = L.h - y1 - e * 0.6, p = (i: number, r: number, d = 0): PoP3 => { const g = a + 1 - m * i / N * Math.PI * 4; return [Math.sin(g) * r, y1 + i / N * rise + d, Math.cos(g) * r]; };
  for (let i = 0; i < N; i++) { const Q = [p(i, 6.5), p(i, 7.8), p(i + 1, 7.8), p(i + 1, 6.5)], E = [p(i, 7.8), p(i + 1, 7.8), p(i + 1, 7.8, 0.8), p(i, 7.8, 0.8)], f = m > 0 ? Q : [...Q].reverse(); poFine(s, () => { s.poly([...f].reverse(), null, PO_C.hullDark); s.poly(f, null, PO_C.steel); s.poly(m > 0 ? [...E].reverse() : E, null, PO_C.steel); }); s.poly(m > 0 ? E : [...E].reverse(), null, PO_C.steel); }
  const [x, z] = at(3); poAt(s, x, L.h - 0.6, z, 0, () => posBoard(s, "TO LET", 0.2, 1.5, PO_C.neonC, L.neon)); poAntennas(s, x - m * 2, L.h - 0.6, z - 2, 6, PO_C.steel, m);
});
// The Helmet Shop: two narrow towers under one very wide saucer, which was put up to keep the ships' wash off the customers' hair.
const posHats = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const k = posOpen(L), c2 = posSecond(L), r = 9.1, x = k * 1.4, z = 1.4, y = L.h - 6.6, ax = -k * 3, bx = k * 3.4, SH = poTile(PO.SHOP, L.neonT);
  // The foot: a low block with the entrance and a window to each side.
  const R = poRect(15.6, 11, 2, 0, 2.3), y1 = 5; poWalls(s, R, R, 0, y1 - 0.5, c2, PO.HULL); poNeonEdge(s, R, y1 - 1, 0.5, L.neon); poWalls(s, R, poGrow(R, -0.8), y1 - 0.5, y1, c2, PO.BLANK); poLid(s, poGrow(R, -0.8), y1, poDark(L.roof, 0.8), false, PO.PAVE);
  poOn(s, R, 0, 0, 0, (l) => { const w = (l - 5.6) / 2; for (const q of [-1, 1]) poPanel(s, q * (l + 5.2) / 4 + L.door, 0.6, w, 2.6, c2, SH, 0.05, 1, 2); poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c2, L.trim, L.c, 0, L.neon)); });
  for (const i of [2, 6]) poOn(s, R, i, 0, 0, () => { poPanel(s, 0, 0.6, 5.6, 2.8, c2, SH, 0.05, 3, 2); });
  // The two towers. The taller comes out through the saucer.
  poTurn(s, ax, -1, 0, [[4.2, 0, L.c], [3.6, y1 + 2, L.c, PO.HULL], [3.5, (y1 + y) / 2, L.c, PO.HULL], [3.5, L.h + 4, L.c, POS_WIN(PO.RIBBON)], [2.2, L.h + 5.4, L.c, PO.RIBS], [0.1, L.h + 5.6]], 8); poTurn(s, bx, 1.4, y1, [[3.2, 0, c2], [2.8, y + 2 - y1, c2, POS_WIN(PO.SLIT)]], 8);
  // The saucer, tipped, with a floor of showrooms on its back, a ring of light under it and three spokes to its rim.
  const n0 = s.mark(), c = posPop(L, L.c);
  poTurn(s, x, z, y, [[r * 0.98, 0.4, PO_C.hullDark, -1], [r, 0.7]], 12); poNeonRing(s, x, y + 1.3, z, r, 0.62, L.neon); poTurn(s, x, z, y, [[r, 1.9, c], [r * 0.9, 2.7, c, PO.HULL], [r * 0.7, 3, c, PO.HULL], [r * 0.66, 6, PO_C.hullDark, POS_WIN(PO.CURTAIN)], [r * 0.72, 6.1, c, PO.BLANK], [r * 0.72, 6.9, c, PO.BLANK], [0.1, 7.2, poDark(L.roof, 0.8), PO.RIBS]], 12); poNeonRing(s, x, y + 6.5, z, r * 0.72, 0.3, L.neon);
  poTurn(s, x, z, y, [[2, 1.6, PO_C.hullDark, PO.HULL], [r * 0.52, 0.9, PO_C.hullDark, PO.HULL]], 12); poLit(s, "lamp", () => poTurn(s, x, z, y, [[r * 0.52, 0.9, poMix(L.neon, PO_C.lamp, 0.5), -1], [r * 0.9, 0.5]], 12)); poTurn(s, x, z, y, [[r * 0.9, 0.5, PO_C.hullDark, -1], [r * 0.98, 0.4]], 12);
  s.liftFrom(n0, 0, (u, v) => (u - x) * k * 0.09 + (v - z) * 0.07);
  for (const [u, v, g] of [[ax, -1, -k * 0.5], [bx, 1.4, k * 1.3], [bx, 1.4, k * 0.2]]) { const e = [x + Math.sin(g) * r * 0.72, z + Math.cos(g) * r * 0.72]; poBeam(s, [u + Math.sin(g) * 2, y - 7, v + Math.cos(g) * 2], [e[0], y + 0.6 + (e[0] - x) * k * 0.09 + (e[1] - z) * 0.07, e[1]], 0.6, PO_C.steel); }
  poAt(s, ax, y1 + 2.4, 2.3, 0, () => poBladeSign(s, "LIDS", 0, 0, Math.min(2.2, (y - y1 - 6) / 5.4), PO_C.neonC, L.neon, 0.5));
  poAntennas(s, ax, L.h + 5.4, -1, 5, PO_C.steel, k);
});
// The Time Shop: a long head on a narrow tower, with a dial on its front, and a hatch beside it from which an arm brings a lit pod out over the street. The pod
// says when.
const posCuckoo = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 5.4, k = posOpen(L), c2 = posSecond(L), yh = L.h - 11.6, yt = L.h - 1.4, sx = -k * 2.4, W = 16.2, D = 10.6, hx = k * 2.5, H = poRect(W, D, 2.4, hx, 0.4), c = posPop(L, L.c), side = k > 0 ? 2 : 6;
  poFoot(s, L, poRect(L.w, L.d, 2.4), y1, c2, L.c);
  poTurn(s, sx, 0, y1, [[5.4, 0, c2], [4, 3, c2, PO.HULL], [3.6, yh + 1 - y1, c2, PO.HULL]], 8);
  for (const g of [0.35 * k, k * Math.PI / 2 + 0.4 * k]) poRoundAt(s, sx, 0, 3.72, y1 + 3.6, g, () => poNeonBar(s, 0, 0, 1, yh - y1 - 4.4, L.neon, 0.16));
  // The strut under the long end, the head with its line of light, and the smaller floor on its short end.
  poBeam(s, [sx + k * 2.6, yh - 6.6, 0], [hx + k * 4.6, yh + 1, 0], 1.6, PO_C.hullMid);
  poWalls(s, poScale(H, 0.76, 0, 0.62), H, yh, yh + 2.4, poDark(c, 0.6), PO.BLANK); poLid(s, poScale(H, 0.76, 0, 0.62), yh, poDark(c, 0.45), true); poWalls(s, H, H, yh + 2.4, yt - 2.4, c, PO.BLANK); poNeonEdge(s, H, yh + 2.2, 1, L.neon); const T = poScale(H, 0.86, 0, 0.8); poWalls(s, H, T, yt - 2.4, yt, c, POS_WIN(PO.RIBBON), PO_BAY, 2.4); poLid(s, T, yt, poDark(L.roof, 0.8));
  poTurn(s, sx + k * 0.6, 0, yt, [[3.4, 0, c2], [3.4, 2.6, c2, POS_WIN(PO.PORT)], [2, 3.8, c2, PO.RIBS], [0.1, 4]], 8); poAntennas(s, sx + k * 0.6, yt + 3.8, 0, 7, PO_C.steel, k);
  // The dial, on the front over the shaft, and lines of the hour in other places down the end that faces along the street.
  poOn(s, H, 0, yh + 6.2, sx - hx + k * 0.4, () => poRoundel(s, 0, 0, 2.7, PO_C.hullDark, PO_C.steel, poTile(PO.DIAL, L.neonT), 0.3));
  poOn(s, H, side, yh + 3.7, 0, () => poPanel(s, 0, 0, 4.6, 5, PO_C.dark, poTile(PO.SCREEN, L.neonT), 0.1, 1, 1.1));
  // The hatch beside the dial, the arm and the pod.
  poAt(s, hx + k * 3.6, yh + 5.9, 0.4 + D / 2, 0, () => {
    poPanel(s, 0, -2, 5, 4, PO_C.dark, -1, 0.06); poNeonFrame(s, 0, -2, 5, 4, 0.36, L.neon, 0.1);
    plSlide(s, [0, 0, 3.4], 9, () => { for (const q of [-1.3, 1.3]) s.box(q, 0, -1.4, 0.5, 0.7, 4.4, PO_C.steel); s.box(0, 0, 0.4, 4.4, 3, 2.4, PO_C.hullDark); poLit(s, "own", () => { for (const q of [-1, 1]) { s.box(0, q * 1.55, 0.4, 4.6, 0.3, 2.6, L.neon); s.poly(q > 0 ? [[2.24, -1.3, 1.5], [2.24, -1.3, -0.7], [2.24, 1.3, -0.7], [2.24, 1.3, 1.5]] : [[-2.24, -1.3, -0.7], [-2.24, -1.3, 1.5], [-2.24, 1.3, 1.5], [-2.24, 1.3, -0.7]], null, PO_C.lamp); } }); poWord(s, "SOON", 0, -0.65, 1.25, PO_C.neonC, 1.64); }, L.M(6));
  });
});
// The Term Lease: an office tower let on terms that turned out to be different higher up. It turns by a third on the way.
const posTwist = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, m = posHand(L), H = L.h - 5 - y1, c2 = posSecond(L), n = 8, top = y1 + H, R = (q: number) => [4, 4.8, 5.7, 6.5, 7, 6.8, 5.9, 4.6, 3.5][Math.round(q * 8)], ring = (q: number, e = 0) => poGon(6, R(q) + e, 0, 0, m * q * Math.PI * 2 / 3);
  poFootLegs(s, L, y1, c2, L.c);
  for (let i = 0; i < n; i++) { const q = i / n, t = (i + 1) / n; poWalls(s, ring(q), ring(t), y1 + H * q, y1 + H * t, i < 2 ? poDark(L.c, 0.8) : L.c, i > 1 && i < 6 ? POS_WIN(PO.RIBBON) : PO.HULL, 3.6); }
  poLid(s, ring(1), top, poDark(L.roof, 0.8));
  // Its ribs, which close over the reactor on its roof. One is a tube of light, and goes on past the others.
  for (let i = 0; i < 6; i++) {
    const P = Array.from({ length: n + 1 }, (_, j): PoP3 => { const [x, z] = ring(j / n, 0.15)[i]; return [x, y1 + H * j / n, z]; }), e = P[n];
    if (i === 0) { poNeon(s, [...P, [e[0], top + 5, e[2]], [e[0] * 0.3, top + 11, e[2] * 0.3]], 1.5, L.neon); poLit(s, "always", () => s.box(e[0] * 0.3, top + 11.3, e[2] * 0.3, 0.8, 0.8, 0.8, PO_C.warn)); }
    else { const rib = () => s.skin([...P, [e[0], top + 4, e[2]], [e[0] * 0.5, top + 7, e[2] * 0.5]], () => 0.7, () => (i === 3 ? posPop(L, c2) : c2), 3); if (i % 2) rib(); else poFine(s, rib); }
  }
  poCore(s, 0, top, 0, 2.5, 5.6, PO_C.core, PO_C.hullDark, 0, 8);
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

// ---- retired ----
// posFront and the helpers above it are the first town's shop fronts. office.ts still draws them, and all of this goes when it does not.
const POS_BALL: [number, number][] = [[0, 0], [0.76, 0.15], [1, 0.5], [0.76, 0.85], [0, 1]];
const POS_SHOP = poTile(PO.SHOP, PO_TRIM.cream), posMod = (i: number, n: number) => ((i % n) + n) % n;
const posRoll = (s: Batch, x: number, y: number, z: number, r: number, w: number, c: number, seg = 10) => s.cyl(x, y, z, r, w, c, seg, 0, Math.PI / 2);
function posLadder(s: Batch, a: PoP3, b: PoP3, w: number, c: number) {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.75));
  for (const k of [-0.5, 0.5]) poBeam(s, [a[0] + k * w, a[1], a[2]], [b[0] + k * w, b[1], b[2]], 0.13, c);
  poFine(s, () => { for (let i = 1; i < n; i++) { const q = i / n; s.boxFaces(0b010100, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, w, 0.1, 0.1, c); } });
}
function posSteam(s: Batch, x: number, y: number, z: number, h: number, r: number) { for (let i = 0; i < 3; i++) s.ico(x + (i % 2 - 0.5) * r * 1.4, y + h * (0.14 + i * 0.33), z, r * (2 - i * 0.45), 0xfff6e4, 0.85, i); }
function posTopHat(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, band: number, seg = 12) {
  const B = poGon(seg, r, x, z), C = poGon(seg, r * 0.6, x, z), T = poGon(seg, r * 0.7, x, z), q = r * 0.09, C1 = poScale(C, 1.04);
  poWalls(s, B, B, y, y + q, poDark(c, 1.2), PO.BLANK); poLid(s, B, y + q, c); poLid(s, B, y, poDark(c, 0.6), true);
  poLit(s, "own", () => poWalls(s, C1, C1, y + q, y + q + h * 0.24, band, -1)); poLid(s, C1, y + q + h * 0.24, band); poWalls(s, C, T, y + q, y + q + h, c, PO.BLANK); poLid(s, T, y + q + h, poDark(c, 1.35));
}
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
