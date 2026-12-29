// Overpost's public buildings: what belongs to everybody. Each has one idea, told by its outline, and the reason for it in the town's history. The kit they are drawn with is scifi.ts and src/kit/scifi.ts.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBand, poBeam, poBlock, poDark, poDisc, poFine, poGon, poGrow, poLedge, poLid, poLit, poMix, poMove, poOn, poPanel, poRect, poRound, poScale, poStar, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import { plHammer, plPuff, plSwing, plTurn } from "../../../src/city-scifi/moving.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poBalcony, poBell, poBush, poClock, poCowl, poEntrance, poEye, poFlag, poFlapDoor, poFlowers, poGable, poHip, poHoop, poLot, poRailing, poRoundel, poShopRow, poSkylight, poStampOut, poTubTree, poVault, poWallLamp, poWax } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

const POP_ROOF = 0xcdb890, POP_PAPER = 0xf6e9c8, POP_WATER = 0x7ccfc4, POP_EARTH = 0x7a5238, POP_LAWN = 0x86a85a, POP_GLASS = 0xc4e4d0, POP_SKIN = 0xe0a880;

// ---- pieces ----
// A solid between two rings of points in space, `lo` under `hi`, each anticlockwise seen from above: a slab that may tilt any way.
function popSolid(s: Batch, lo: readonly PoP3[], hi: readonly PoP3[], c: number, top: number, tile: number = PO.BLANK, bay = PO_BAY, floor = PO_FLOOR) {
  const n = lo.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = lo[i], B = lo[j], C = hi[j], D = hi[i], U = Math.max(1, Math.round(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / bay)), V = Math.max(1, Math.round(Math.hypot(A[0] - D[0], A[1] - D[1], A[2] - D[2]) / floor));
    s.poly([A, B, C, D], [[i * 3, 0], [i * 3 + U, 0], [i * 3 + U, V], [i * 3, V]], c, tile);
  }
  s.poly(hi, null, top); s.poly([...lo].reverse(), null, poDark(c, 0.5));
}
// A box w by h by d whose foot's middle is at (x, y, z), leaning to its right by `lean` radians about that point.
function popLean(s: Batch, x: number, y: number, z: number, w: number, h: number, d: number, lean: number, c: number, tile: number) {
  const p = Math.cos(lean), q = Math.sin(lean), R = poRect(w, d), at = (v: number) => R.map(([a, b]) => [x + a * p + v * q, y - a * q + v * p, z + b] as PoP3);
  popSolid(s, at(0), at(h), c, poDark(c, 0.9), tile);
}
// A loose sheet, w by l, from p along `dir` (a yaw) and falling by `fall` radians, seen from both sides.
function popSheet(s: Batch, p: PoP3, w: number, l: number, dir: number, fall: number, c: number) {
  poAt(s, p[0], p[1], p[2], dir, () => {
    const z = Math.cos(fall) * l, y = -Math.sin(fall) * l, a = w / 2, P = [[-a, 0, 0], [-a, y * 0.5 + 0.3, z * 0.55], [a, y * 0.5 + 0.3, z * 0.55], [a, 0, 0]], Q = [[-a, y * 0.5 + 0.3, z * 0.55], [-a, y, z], [a, y, z], [a, y * 0.5 + 0.3, z * 0.55]];
    for (const F of [P, Q]) { s.poly(F, null, c); s.poly([...F].reverse(), null, poDark(c, 0.62)); }
  });
}
// A clock that keeps only a pale dial from afar, and a flag that is left out there.
function popDial(s: Batch, r: number, o = 0.35) { poDisc(s, 0, 0, r, PO_C.cream, poTile(PO.CLOCK, PO_TRIM.white), o - 0.12, 8); poFine(s, () => poClock(s, 0, 0, r, PO_C.brass, o)); }
// A lamp r across its middle, which shines after dark. (Three sides, and a top that only the near see.)
function popLamp(s: Batch, x: number, y: number, z: number, r: number) { poLit(s, "lamp", () => { s.skin([[x, y - r, z], [x, y + r, z]], (i) => r * (i ? 0.95 : 1.2), () => PO_C.lamp, 3); poFine(s, () => s.boxFaces(0b000100, x, y + r * 0.5, z, r, r, r, PO_C.lamp)); }); }
const popFlag = (s: Batch, x: number, y: number, z: number, h: number, yaw: number) => poFine(s, () => poFlag(s, x, y, z, h, yaw));
// A person who stands still, 1.7 m high, in a coat of colour c.
function popFolk(s: Batch, x: number, y: number, z: number, c: number) { s.cone(x, y + 0.65, z, 0.42, 1.3, c, 5); s.boxOpen(3, x, y + 1.42, z, 0.42, 0.46, 0.42, POP_SKIN, 0.5); }
// The ground floor that these buildings have on a full lot: a glazed base with an entrance in front, arches round it, and with `shops` a row of them.
function popBase(s: Batch, L: PoLot, R: PoRing, h: number, c: number, shops: number) {
  poWalls(s, R, R, 0, 1.1, poDark(c, 0.8), PO.GLAZE); poWalls(s, R, R, 1.1, h, c, poTile(PO.ARCH, PO_TRIM.cream), 4.2, 6); poLedge(s, R, h - 0.4, 0.7, 0.8, L.trim); poLid(s, R, h + 0.02, 0xdcc8a0, false, poTile(PO.PAVE, PO_TRIM.tan));
  poOn(s, R, 0, 0, 0, (l) => poFine(s, () => { poEntrance(s, L.door, 0, c, L.trim, c === PO_C.red ? PO_C.teal : PO_C.red); if (shops) poShopRow(s, -l / 2 + 0.6, l / 2 - 0.6, 0, L.door, (i) => (i * 5 + Math.floor(L.M(3) * 13)) % 14, L.c, L.c2); }));
  poFine(s, () => { for (let i = 1; i < R.length; i += 2) poOn(s, R, i, 4.4, 0, () => poWallLamp(s, 0, 0)); });
}
// What stands on such a ground floor's roof, which a ship at a stop looks out over: bushes in boxes round its edge, and people of whom the first
// wears `coat`.
function popTerrace(s: Batch, L: PoLot, y: number, coat: number) {
  poFine(s, () => { for (const [i, x, z] of [[0, -8, 14.6], [1, 8, 14.6], [2, 14.6, 5], [3, 14.6, -7], [4, -14.6, 5], [5, -14.6, -7], [6, 0, -14.6]]) { s.boxOpen(3, x, y + 0.45, z, i < 2 || i > 5 ? 3.6 : 1.2, 0.9, i < 2 || i > 5 ? 1.2 : 3.6, i % 2 ? L.c2 : L.trim); s.ico(x, y + 1.4, z, 1.1, i % 3 ? PO_C.leaf : PO_C.apricot, 0.8, i); }
    for (let i = 0; i < 5; i++) popFolk(s, (L.M(70 + i) - 0.5) * 24, y, 12.6 - (i % 2), i % 2 ? [PO_C.ink, PO_C.saffron][i >> 1] : coat); });
}
// A broad tree: a trunk and three clouds of leaves.
function popTree(s: Batch, x: number, y: number, z: number, h: number, c: number, k: number) {
  s.skin([[x, y, z], [x + 0.3, y + h * 0.3, z], [x, y + h * 0.6, z]], (i) => h * (0.05 - i * 0.012), () => 0x7a5a40, 5);
  s.ico(x, y + h * 0.68, z, h * 0.34, c, 0.85, k); poFine(s, () => { s.ico(x + h * 0.24, y + h * 0.56, z + h * 0.1, h * 0.22, poDark(c, 0.88), 0.9, k + 1); s.ico(x - h * 0.2, y + h * 0.6, z - h * 0.12, h * 0.24, poMix(c, 0xffffff, 0.1), 0.9, k + 2); });
}

// ---- the town hall ----
// A small town hall with its paperwork on top of it. The council has kept three copies of every form since the Doorstep Order of 1903, and
// in 1958 it ran out of upstairs.
const popHall = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, base = poRect(33.2, 33.2, 3), y1 = 2 * F, body = poRect(27, 27, 2.4), y2 = 5.5 * F, H = y2 - y1;
  popBase(s, L, base, y1, L.c2, 0);
  poWalls(s, body, body, y1, y2, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, body, y2 - 0.2, 1.1, 1.3, L.trim); poLid(s, body, y2 + 1.1, POP_ROOF);
  for (const i of [0, 2, 4, 6]) poOn(s, body, i, y1, 0, () => {
    if (i % 4 === 0) for (let k = 0; k < 6; k++) s.tubeSeg((k - 2.5) * 3.5, H / 2, 1.5, 0.66, H - 0.4, L.trim, 5);
    s.poly([[-10.4, H + 1.1, 1.7], [10.4, H + 1.1, 1.7], [0, H + 5.6, 1.7]], null, L.trim); s.poly([[-7.6, H + 1.5, 1.8], [7.6, H + 1.5, 1.8], [0, H + 4.8, 1.8]], null, L.c2); if (i % 4 === 0) poFine(s, () => poWax(s, 0, H + 2.7, 1.1, 1.9));
  });
  // The heaps: slabs of paper, each laid on the last a little askew, with a coloured folder or a red tape here and there.
  const heap = (x: number, z: number, w: number, d: number, n: number, k: number, lean: number) => {
    let y = y2 + 1.1, dx = 0; const each = (L.h - y2 - 4) / 13;
    for (let i = 0; i < n; i++) {
      const h = each * (0.65 + L.M(k + i) * 0.7), g = 1.04 - i / n * 0.16, R = poRect(w * (g + (L.M(k + i + 20) - 0.5) * 0.2), d * (g + (L.M(k + i + 40) - 0.5) * 0.2), 0, x + dx, z + (L.M(k + i + 60) - 0.5) * 1.4), T = poScale(R, 1, (L.M(k + i + 80) - 0.5) * 0.5), q = Math.floor(L.M(k + i + 100) * 8), c = q === 0 ? PO_C.apricot : q === 1 ? PO_C.mint : q === 2 ? PO_C.kraft : i % 2 ? POP_PAPER : 0xe2cfa4;
      poFine(s, () => poLid(s, T, y, poDark(c, 0.55), true)); poWalls(s, T, T, y, y + h * 0.94, c, PO.BLANK); poLid(s, T, y + h * 0.94, POP_PAPER);
      const red = q > 5, O = poGrow(T, 0.08); const tape = () => poWalls(s, O, O, y + h * 0.38, y + h * 0.38 + (red ? 0.5 : h * 0.14), red ? PO_C.red : poDark(c, 0.78), PO.BLANK); if (red) tape(); else poFine(s, tape);
      if (i % 3 === 1) poFine(s, () => popSheet(s, [x + dx + (i % 2 ? 1 : -1) * w * 0.3, y + h, z + d * 0.4], 2.6, 3.4, L.M(k + i) - 0.5, 0.9, 0xfff6e0));
      y += h; dx += lean * h + (L.M(k + i + 120) - 0.5) * 0.5;
    }
    return y;
  };
  const t = heap(m * 6.2, -5.4, 13.4, 14, 13, 200, m * 0.02); heap(-m * 7, -5.6, 11.6, 13, 8, 400, -m * 0.05); heap(m * 7, 7.6, 11, 9.4, 4, 600, 0.03);
  popFlag(s, m * 6.2, t, -5.4, 5, 0.4);
  // The hall's own clock tower, up to its neck in them.
  const T = poGon(8, 3.9, -m * 4.4, 5.4), t1 = y2 + (L.h - y2) * 0.72; poWalls(s, T, T, y2, t1 - 7, L.c, poTile(PO.PORT, PO_TRIM.cream)); poLedge(s, T, t1 - 7.2, 0.5, 0.7, L.trim); poWalls(s, T, T, t1 - 6.5, t1, L.c2, PO.GLAZE); for (const i of [0, 4]) poOn(s, T, i, t1 - 3.3, 0, () => popDial(s, 1.8)); poBell(s, T, t1, 6, L.roof);
  // What has slid off: a drift of it over the corner away from the door.
  for (let i = 0; i < 7; i++) {
    const g = i / 6, W = poRect(6.4 - g * 1.6, 4.6), at = (o: number) => W.map(([a, c]) => [-m * 11 + a * 0.6 + c * 0.4 * m, y2 + 1.4 + o - g * (H - 0.4) - c * 0.42, 12.4 + g * 1.6 + c * 0.6 + o * 0.5] as PoP3);
    popSolid(s, at(-0.7), at(0), i % 3 === 1 ? PO_C.mint : i % 3 ? 0xe2cfa4 : POP_PAPER, i % 3 === 1 ? PO_C.mint : POP_PAPER);
  }
});

// ---- the school ----
// A schoolhouse on legs, with its playground swinging underneath. The Order moved front doors up a floor every year, and in 1909 the
// headmistress had the whole school jacked up at once, so as not to be interrupted again.
const popSchool = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, base = poRect(33.2, 16, 1.5), y0 = F * 1.35, y1 = L.h - 4.4 * F, S = poRect(27, 11.4), O = poGrow(S, 1.2), y2 = y1 + 2.2 * F, H = y1 - y0, bx = -m * 6;
  poBlock(s, base, base, 0, y0, L.c2, poTile(PO.ARCH, PO_TRIM.cream), 0xe0a878, 4.2, y0); poLedge(s, base, y0 - 0.3, 0.6, 0.6, L.trim);
  poOn(s, base, 0, 0, 0, (l) => poFine(s, () => { poEntrance(s, L.door, 0, L.c2, L.trim, L.c); poShopRow(s, -l / 2, l / 2, 0, L.door, (i) => [8, 13, 0, 4, 9][(i + Math.floor(L.M(2) * 5)) % 5], L.c, PO_C.saffron); }));
  poOn(s, base, 4, 0, 0, () => poFine(s, () => { for (const x of [-10, 0, 10]) poFlapDoor(s, x, 0, 3, 3.4, x ? L.c : PO_C.teal, L.trim); }));
  // Its legs, splayed and braced.
  for (const x of [-1, 1]) for (const z of [-1, 1]) { poBeam(s, [x * 14.4, y0, z * 6], [x * 10.4, y1 + 0.3, z * 4.4], 0.95, L.trim); poFine(s, () => s.box(x * 14.4, y0 + 0.4, z * 6, 2, 0.8, 2, L.c2)); }
  for (const x of [-1, 1]) for (const k of [-1, 1]) poBeam(s, [x * 14, y0 + H * 0.12, k * 5.8], [x * 11, y0 + H * 0.85, -k * 4.6], 0.4, L.trim);
  for (const z of [-1, 1]) poBeam(s, [-12.8, y0 + H * 0.4, z * 5.3], [12.8, y0 + H * 0.4, z * 5.3], 0.5, L.trim);
  // The schoolhouse.
  poLid(s, O, y1, poDark(L.trim, 0.55), true); poWalls(s, O, O, y1, y1 + 0.7, L.trim, PO.BLANK); poLid(s, O, y1 + 0.7, POP_ROOF);
  poWalls(s, S, S, y1 + 0.7, y2, L.c, poTile(PO.SASH, PO_TRIM.cream)); poGable(s, 0, 0, 27, 11.4, y2, 6, L.roof, L.c, false, 1);
  poFine(s, () => { const e = poGrow(S, 1.1); poRailing(s, [...e, e[0]].map(([x, z]) => [x, y1 + 0.7, z] as PoP3), L.trim, 6); });
  for (const i of [1, 3]) poOn(s, S, i, y2 + 2.2, 0, () => poFine(s, () => poEye(s, 0, 0, 1.3, L.trim)));
  const T = poRect(4.4, 4.4, 0, bx), t = y2 + 8.2; poWalls(s, T, T, y2 + 2, t, L.c, PO.GLAZE); poLedge(s, T, t - 0.2, 0.4, 0.5, L.trim); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(bx + x * 1.8, t + 1.6, z * 1.8, 0.5, 2.8, 0.5, L.trim); s.cone(bx, t + 1.7, 0, 1.2, 1.8, PO_C.brass, 8); poHip(s, T, t + 3, 5.5, 0.03, L.roof, 0.7); popFlag(s, bx, t + 8, 0, 3.4, 0.7);
  for (const i of [0, 2]) poOn(s, T, i, t - 2.6, 0, () => popDial(s, 1.4));
  // The way down at playtime: a slide round a pole.
  const sx = m * 6.4, n = 18, turns = Math.max(1.5, Math.round(H / 6.5) + 0.5), P = (i: number, r: number, up: number): PoP3 => { const g = i / n * turns * 2 * Math.PI + Math.PI / 2; return [sx + Math.cos(g) * r, y1 + 0.4 + up - (H - 0.9) * i / n, Math.sin(g) * r]; };
  s.tubeSeg(sx, (y0 + y1) / 2, 0, 0.35, H, L.trim, 6);
  for (let i = 0; i < n; i++) { const a = P(i, 1.5, 0), c = P(i, 3.9, 0), d = P(i + 1, 3.9, 0), e = P(i + 1, 1.5, 0), C = P(i, 3.9, 0.9), D = P(i + 1, 3.9, 0.9); s.poly([a, e, d, c], null, PO_C.saffron); s.poly([c, d, e, a], null, poDark(PO_C.saffron, 0.6)); s.poly([c, C, D, d], null, PO_C.red); s.poly([d, D, C, c], null, poDark(PO_C.red, 0.7)); }
  // Swings on long ropes.
  for (let i = 0; i < 3; i++) { const x = -m * (2.2 + i * 3.6), y = y0 + 2; poFine(s, () => plSwing(s, [x, y1, 0], "x", 0.3, 3.4 + i * 0.4, () => { for (const k of [-0.6, 0.6]) poBeam(s, [x + k, y1, 0], [x + k, y, 0], 0.16, L.trim); s.box(x, y, 0, 1.7, 0.24, 0.8, PO_C.red); popFolk(s, x, y + 0.1, 0, [PO_C.teal, PO_C.apricot, PO_C.plum][i]); }, L.M(50 + i))); }
  poFine(s, () => { poRailing(s, [[-16, y0 + 0.4, 7.6], [16, y0 + 0.4, 7.6]], L.trim, 3); for (let i = 0; i < 4; i++) popFolk(s, -m * (3 + i * 2.7), y0, 5 - i * 3, [PO_C.saffron, PO_C.ink, PO_C.red, PO_C.teal][i]); });
});

// ---- the hospital ----
// The Infirmary broke its own middle in 1931, when a tube came in through the wrong window, and it has been its own best patient since. It is
// bandaged, propped on a crutch, and has its temperature taken.
const popInfirmary = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, base = poRect(33.2, 33.2, 4), y1 = 2 * F, R = poRect(18, 20, 3, -m * 5.4), yk = Math.round(L.h * 0.44 / F) * F, y9 = L.h, K = poMove(R, m * 1.5, 0), top = poMove(poScale(R, 1.12), m * 12.5, 0), x0 = K[0][0], wall = PO_C.cream;
  popBase(s, L, base, y1, L.c, 1);
  const at = (q: number): PoRing => K.map(([x, z], i) => [x + (top[i][0] - x) * q, z + (top[i][1] - z) * q] as const);
  poWalls(s, R, K, y1, yk, L.c, poTile(PO.SASH, PO_TRIM.cream)); poWalls(s, K, top, yk, y9, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, top, y9 - 0.3, 0.8, 1.2, L.trim); poLid(s, top, y9 + 0.8, POP_ROOF);
  popTerrace(s, L, y1, 0xfff6e0);   // (Patients, in their gowns.)
  // Bandages: bands that climb as they go round.
  const wrap = (q: number, y: number, h: number, tilt: number, o: number, c: number) => { const E = poGrow(at(q), o), A = E.map(([x, z]) => [x, y + (x - x0) * tilt, z] as PoP3), B = E.map(([x, z]) => [x, y + h + (x - x0) * tilt, z] as PoP3); popSolid(s, A, B, c, poDark(c, 0.9)); };
  wrap(0, yk - 5.4, 3.2, 0.12, 0.7, wall); wrap(0.03, yk - 0.6, 3.2, -0.16, 1.4, 0xfff6e0); wrap(0.12, yk + 1.6, 3.2, 0.14, 0.9, wall); wrap(0.68, yk + (y9 - yk) * 0.7, 2.4, -0.2, 0.7, wall);
  popSheet(s, [K[5][0] - 1, yk + 1, -10.6], 2.6, 7, Math.PI + 0.3, 1.1, 0xfff6e0);
  // A crossed sticking plaster, high on the front and back.
  for (const i of [0, 4]) poOn(s, at(0.42), i, yk + (y9 - yk) * 0.4, 0, () => { for (const k of [-1, 1]) s.boxR(0, 0, 0.15, 11.5, 3, 0.9 + k * 0.12, 0xe8b088, 0, 0, k * 0.75); s.box(0, 0, 0.4, 2.7, 2.7, 0.8, 0xfff0d0); });
  // The crutch, under its arm.
  const cx = m * 13.6, ct = yk + (y9 - yk) * 0.6, px = m * 14, yl = y1 + (ct - y1) * 0.36;
  for (const z of [-1, 1]) poBeam(s, [cx, yl - 1, z * 0.5], [px, ct, z * 5], 1.2, PO_C.kraft); poBeam(s, [cx + m * 0.4, y1, 0], [cx, yl, 0], 1.7, PO_C.kraft); s.box(cx, y1 + 0.5, 0, 3.4, 1, 3.4, PO_C.dark); poBeam(s, [px, y1 + (ct - y1) * 0.68, -3], [px, y1 + (ct - y1) * 0.68, 3], 0.9, PO_C.red);
  s.box(px, ct + 0.6, 0, 3.6, 2, 13, PO_C.red);
  // The thermometer, in the angle of its back. It has a slight fever.
  const tx = -m * 14.6, ta = y1 + 4, tb = L.h * 0.9; s.tubeSeg(tx, (ta + tb) / 2, -3, 1.3, tb - ta, 0xfff6e0, 8); s.ico(tx, ta - 0.6, -3, 2.7, PO_C.red); s.ico(tx, tb, -3, 1.3, 0xfff6e0); s.tubeSeg(tx, (ta + tb * 0.72) / 2, -3, 1.42, tb * 0.72 - ta, PO_C.red, 8); poFine(s, () => { for (let i = 0; i < 6; i++) s.box(tx, ta + (tb - ta) * (0.3 + i * 0.11), -3, i % 2 ? 3 : 3.8, 0.4, 0.8, PO_C.ink); });
  const ax = m * 7; poSkylight(s, ax, y9 + 0.8, 0, 8, 7, L.trim); popFlag(s, ax - m * 7, y9 + 0.8, 6, 5, 0.3); poFine(s, () => poCowl(s, ax + m * 6, y9 + 0.8, -6, 1, 3.6, L.c2, 0.5));
  poOn(s, base, 4, 0, 0, () => poFine(s, () => { for (const k of [-5, 5]) poFlapDoor(s, k, 0, 5, 4.6, PO_C.red, L.trim); }));
});

// ---- the museum ----
// The Museum of the Front Door. By 1925 every family had moved its front door up 22 times and could not bear to throw the old ones out. The
// museum keeps them in its walls, and it is always a little open.
const popDoors = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, y1 = 2 * F, base = poRect(33.2, 33.2, 2), z0 = 2.4, B = poRect(31, 19, 0, 0, z0 - 9.5), yt = L.h - 9, W = 15, y2 = y1 + 1.2, H = yt - y2 - 1.6, red = L.c2, D = [PO_C.red, PO_C.saffron, PO_C.ink, PO_C.teal, PO_C.plum, PO_C.apricot];
  popBase(s, L, base, y1, L.c, 0);
  poWalls(s, B, B, y1, yt, L.c, poTile(PO.WALLED, PO_TRIM.cream), 3.4, 5.2); poLid(s, B, yt, POP_ROOF); poLedge(s, B, yt - 0.4, 0.8, 1, L.trim);
  // Real doors among the walled-up ones, each with a step that nobody can reach.
  for (const i of [1, 2, 3]) poOn(s, B, i, y1, 0, (l) => { const n = Math.floor(l / 6), v = Math.floor((yt - y1 - 5) / 6.4); for (let j = 0; j < v; j++) for (let k = 0; k < n; k++) if (L.M(300 + i * 50 + j * 9 + k) < 0.62) { const x = ((k + 0.5) / n - 0.5) * (l - 1) + (j % 2 - 0.5) * 1.6, y = 1 + j * 6.4; poPanel(s, x, y, 2.6, 4.4, D[Math.floor(L.M(500 + i * 50 + j * 9 + k) * 5.99)], poTile(PO.FLAP, PO_TRIM.cream), 0.16); poFine(s, () => { s.boxOpen(5, x, y - 0.25, 0.5, 3.6, 0.45, 1, L.trim); }); } });
  poAt(s, 0, 0, z0, 0, () => {
    // The great doorway: warm light inside, a frame, and a fanlight that stands above the roof.
    s.boxOpen(5, 0, y2 - 0.6, 3, W + 6, 1.2, 6, L.trim); poLit(s, "own", () => { poPanel(s, 0, y2, W, H, 0xe09a48, -1, 0.1); poPanel(s, 0, y2, W * 0.55, H * 0.75, 0xf4c070, -1, 0.2); });
    for (const k of [-1, 1]) { const x = k * (W / 2 + 1.4); s.boxOpen(5, x, y2 + H / 2, 0.9, 2.8, H, 1.8, L.trim); s.box(x, y2 + H + 0.8, 1, 3.8, 1.8, 2.8, L.trim); s.box(x, y2 + 0.9, 1.1, 3.6, 1.8, 2.6, L.trim); }
    s.boxOpen(5, 0, y2 + H + 0.8, 0.9, W + 1, 1.6, 2, L.trim);
    const N = 10, r = W / 2 + 2.8, q = r - 2.6, yf = y2 + H + 1.6, V = (i: number, k: number, z: number) => [Math.cos(i / N * Math.PI) * k, yf + Math.sin(i / N * Math.PI) * k, z];
    for (let i = 0; i < N; i++) {
      s.poly([V(i, q, 1.6), V(i, r, 1.6), V(i + 1, r, 1.6), V(i + 1, q, 1.6)], null, L.trim); s.poly([V(i, r, 1.6), V(i, r, -4), V(i + 1, r, -4), V(i + 1, r, 1.6)], null, poDark(L.trim, 0.86)); s.poly([V(i + 1, r, -4), V(i, r, -4), [0, yf, -4]], null, L.c);
      poLit(s, "own", () => s.poly([[0, yf, 0.86], V(i, q, 0.86), V(i + 1, q, 0.86)], null, i % 2 ? PO_C.saffron : PO_C.apricot)); if (i) poFine(s, () => poBeam(s, V(i, 1.4, 1.2) as PoP3, V(i, q, 1.2) as PoP3, 0.34, L.trim));
    }
    // Its door, ajar.
    const w = W * 0.97, h = H - 0.2; poAt(s, -m * W / 2, y2, 1.2, m > 0 ? -0.72 : Math.PI + 0.72, () => {
      s.box(w / 2, h / 2, 0, w, h, 0.9, red);
      for (const k of [1, -1]) poAt(s, w / 2, 0, k * 0.45, k > 0 ? 0 : Math.PI, () => {
        for (const x of [-1, 1]) for (const [y, p] of [[0.06, 0.24], [0.62, 0.32]]) { poPanel(s, x * w * 0.23, h * y, w * 0.34, h * p, poDark(red, 0.62), -1, 0.06); poFine(s, () => s.boxOpen(5, x * w * 0.23, h * (y + p / 2), 0.2, w * 0.26, h * p * 0.84, 0.4, red)); }
        s.boxOpen(5, 0, h * 0.46, 0.3, w * 0.5, 2.6, 0.6, PO_C.brass); poFine(s, () => s.box(0, h * 0.46, 0.5, w * 0.4, 1, 0.6, PO_C.dark)); s.ico(k * w * 0.41, h * 0.45, 0.9, 0.95, PO_C.brass);
      });
    });
  });
  // The mat, and the morning's milk.
  s.box(0, y1 + 0.25, 13, 13, 0.5, 5.4, PO_C.kraft); poFine(s, () => { for (let i = 0; i < 6; i++) s.boxTop((i - 2.5) * 2, y1 + 0.53, 13, 0.7, 0.1, 4.4, PO_C.plum); });
  for (const k of [0, 1]) { const x = m * (13.4 - k * 3.6), z = 11.4 + k * 1.6; s.skin([[x, y1, z], [x, y1 + 4.6, z], [x, y1 + 6, z], [x, y1 + 7.4, z], [x, y1 + 7.6, z]], (i) => [1.5, 1.5, 0.8, 0.8, 1][i], () => 0xfff6e0, 6); s.cyl(x, y1 + 7.8, z, 1, 0.7, k ? PO_C.red : PO_C.saffron, 6); }
  poFine(s, () => { poCowl(s, 11, yt, -12, 0.9, 3, L.c2, 2.4); poCowl(s, -11, yt, -12, 0.9, 3.6, L.c2, 3.6); });
});

// ---- the church ----
// Saint Osbert's-in-Transit. When the town moved up, half its people wished to go on facing the old street and half the sky, so the church was
// built once each way up. The lower lamp is lit for anyone still down there.
const popSteeples = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, turn = L.M(1) < 0.5, base = poRect(16, 16, 2), y0 = 1.6 * F, yc = y0 + (L.h - y0) * 0.5, dn = yc - y0 - 1.6, N = poRect(8.8, 14), nh = Math.min(7.6, dn * 0.27), gh = nh * 0.8;
  poBlock(s, base, base, 0, y0, L.c2, PO.GLAZE, POP_ROOF); poLedge(s, base, y0 - 0.3, 0.6, 0.7, L.trim);
  poOn(s, base, 0, 0, 0, () => poFine(s, () => { poEntrance(s, L.door, 0, L.c2, L.trim, L.c); for (const k of [-5, 5]) if (Math.abs(k - L.door) > 3.6) poFlapDoor(s, k, 0, 1.8, 3, L.c, L.trim); }));
  for (const i of [2, 4, 6]) poOn(s, base, i, 0, 0, () => { for (const k of [-1, 0, 1]) poPanel(s, k * 3.7, 1, 2.2, 3.6, L.c2, poTile(PO.ARCH, PO_TRIM.saffron), 0.06, 1, 1); });
  // Half of it, upwards (k 1) or downwards (k -1), `reach` m long.
  const half = (k: number, reach: number) => {
    const Y = (v: number) => yc + k * v, W = (lo: PoRing, hi: PoRing, a: number, z: number, c: number, tile: number, bay = PO_BAY, fl = PO_FLOOR) => { if (k > 0) poWalls(s, lo, hi, Y(a), Y(z), c, tile, bay, fl); else poWalls(s, hi, lo, Y(z), Y(a), c, tile, bay, fl); };
    W(N, N, 0.5, nh, L.c, poTile(PO.ARCH, PO_TRIM.cream), 2.8, nh);
    // (The nave's gable, with its ridge along z.)
    for (const q of [-1, 1]) {
      const on = q * k > 0, E = [[q * 5.3, Y(nh - 0.6), 7.8], [q * 5.3, Y(nh - 0.6), -7.8], [0, Y(nh + gh), -7.8], [0, Y(nh + gh), 7.8]], G = [[-4.4, Y(nh), q * 7], [4.4, Y(nh), q * 7], [0, Y(nh + gh), q * 7]], uv = [[0, 0], [5, 0], [5, 3], [0, 3]];
      s.poly(on ? E : [...E].reverse(), on ? uv : [...uv].reverse(), L.roof, PO.SCALE); const U = E.map((p) => [p[0] * 0.98, p[1] - k * 0.12, p[2]]); s.poly(on ? U.reverse() : U, null, poDark(L.roof, 0.5)); s.poly(on ? G : [...G].reverse(), null, L.c);
      poAt(s, 0, Y(nh * 0.95), q * 7, q > 0 ? 0 : Math.PI, () => { poPanel(s, 0, -1.6, 3.2, 3.2, L.trim, poTile(PO.GRID, PO_TRIM.saffron), 0.05, 1, 1); poFine(s, () => poHoop(s, 0, 0, 2, 0.5, 0.4, L.trim, 10)); });
    }
    const tz = turn ? 0 : 4.2, T = poRect(5, 5, 0, 0, tz), T2 = poGrow(T, 0.5), z = reach * 0.6, O = poGrow(T, 0.9);
    W(T, T, nh + gh * 0.35, z, L.c, poTile(PO.SASH, PO_TRIM.cream), 2.5); W(T2, T2, z - 4.6, z - 3.9, L.trim, PO.BLANK); W(T2, T2, z - 0.4, z + 0.4, L.trim, PO.BLANK);
    for (const i of [0, 2]) poOn(s, T, i, Y(z - 2.1), 0, () => poFine(s, () => poRoundel(s, 0, 0, 1.5, PO_C.wax, PO_C.brass, undefined, 0.34)));
    poLid(s, O, Y(z + 0.4), poDark(L.roof, 0.6), k > 0); W(O, poScale(O, 0.03), z + 0.4, reach - 1, L.roof, PO.SCALE);
    if (k > 0) { s.ico(0, Y(reach - 0.6), tz, 0.6, PO_C.brass); popFlag(s, 0, Y(reach - 1), tz, 3.4, 0.5); } else poLit(s, "lamp", () => s.ico(0, Y(reach - 0.4), tz, 1.2, PO_C.lamp));
  };
  half(1, L.h - yc); half(-1, dn);
  // What it hangs between: four thin posts, and a walk round its middle.
  for (const x of [-7.1, 7.1]) for (const z of [-7, 7]) { s.skin([[x, y0, z], [x, yc + 3.4, z]], () => 0.42, () => L.trim, 6); poFine(s, () => { s.ico(x, yc + 4.4, z, 0.7, PO_C.brass); s.box(x, y0 + 0.5, z, 1.5, 1, 1.5, L.c2); }); }
  const C = poRect(15.6, 15.4, 2); poWalls(s, C, C, yc - 0.6, yc + 0.6, L.trim, PO.BLANK); poLid(s, C, yc + 0.6, POP_ROOF); poLid(s, C, yc - 0.6, poDark(L.trim, 0.55), true);
  poFine(s, () => { const e = poGrow(C, -0.3); poRailing(s, [...e, e[0]].map(([x, z]) => [x, yc + 0.6, z] as PoP3), PO_C.brass, 3); popFolk(s, 6.6, yc + 0.6, 6, PO_C.plum); popFolk(s, -5.4, yc + 0.6, 6.4, PO_C.teal); });
});

// ---- the baths ----
// The Municipal Plunge. In 1934 the pool was ordered in feet and delivered in yards. It was too late to send it back, so it sticks out.
const popBaths = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, y1 = 1.7 * F, base = poRect(33.2, 33.2, 3), yh = L.h * 0.56, H = poRect(33.2, 12, 1.6, 0, -10.4), px = -m * 7.2, hp = 5, yp = yh + 0.8, yw = yp + hp;
  popBase(s, L, base, y1, L.c2, 1);
  poWalls(s, H, H, y1, yh, L.c, poTile(PO.ARCH, PO_TRIM.cream), 4, 5.4); poBand(s, H, yh - 2.4, 1.5, PO_C.teal, poTile(PO.ZIGZAG, PO_TRIM.cream)); poLedge(s, H, yh - 0.3, 0.6, 0.8, L.trim); poLid(s, H, yh + 0.5, POP_ROOF); poVault(s, m * 8.4, -10.4, 14.6, 10.6, yh + 0.5, 6, PO_C.cream, poTile(PO.GRID, PO_TRIM.cream), true);
  // The pool: a long glass trough on top of the bath house that runs out over the street, full to the brim.
  const T = poRect(16.4, 35.4, 0, px, 1.7), U = poScale(T, 0.96);
  poLit(s, "own", () => poLid(s, U, yp, POP_WATER, true)); poWalls(s, U, T, yp, yp + 0.8, L.trim, PO.BLANK); poWalls(s, T, T, yp + 0.8, yw - 0.6, POP_WATER, poTile(PO.GRID, PO_TRIM.mint), 2.4, 3.6); poLedge(s, T, yw - 0.6, 0.4, 0.8, L.trim); poLit(s, "own", () => poLid(s, poGrow(T, -0.7), yw + 0.22, POP_WATER));
  poFine(s, () => { for (let i = 0; i < 4; i++) s.boxTop(px + (i - 1.5) * 3.6, yw + 0.2, 1.7, 0.3, 0.12, 33, i % 2 ? PO_C.red : L.trim); });
  for (const x of [-1, 1]) { poBeam(s, [px + x * 4, y1, -2], [px + x * 6.4, yp + 0.4, 11], 1.4, L.c); poFine(s, () => s.box(px + x * 4, y1 + 0.5, -2, 2.6, 1, 2.6, L.trim)); }
  // Bathers, with their rings.
  poFine(s, () => { for (let i = 0; i < 6; i++) { const x = px + (L.M(40 + i) - 0.5) * 11, z = 16 - i * 5, y = yw + 0.35; s.cyl(x, y, z, 1.2, 0.5, [PO_C.red, PO_C.saffron, PO_C.plum, PO_C.apricot][i % 4], 8); s.ico(x, y + 0.6, z, 0.55, POP_SKIN); } });
  // It has never stopped overflowing.
  const wx = px + m * 8.6, bw = poGon(8, 3.4, wx + m * 2, 1), W = [[wx, yw, 2.4], [wx, yw, -0.4], [wx + m * 1.8, y1, -0.8], [wx + m * 1.8, y1, 2.8]]; s.poly(W, null, 0xd8f0e4); s.poly([...W].reverse(), null, 0xd8f0e4); poWalls(s, bw, bw, y1, y1 + 0.7, L.trim, PO.BLANK); poLid(s, bw, y1 + 0.7, 0xd8f0e4);
  // The diving tower, whose top board is for show.
  const tx = m * 12, tz = 6, D = poRound(5, 5, 1.6, tx, tz), t1 = L.h + 9; poWalls(s, D, D, y1, t1, L.c, poTile(PO.PORT, PO_TRIM.cream)); poLid(s, D, t1, POP_ROOF); poBand(s, D, t1 - 3, 2.2, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.cream)); poHip(s, D, t1 + 3, 3, 0.04, L.roof, 1); for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box(tx + i * 1.7, t1 + 1.5, tz + k * 1.7, 0.3, 3, 0.3, L.trim);
  for (const [k, y] of [[0, yw + 3.6], [1, (yw + t1) / 2 + 1], [2, t1]]) { const l = 7 + k * 1.6, x = tx - m * (2.2 + l / 2); s.box(x, y, tz, l, 0.6, 2.2, L.trim); poFine(s, () => { poBeam(s, [tx - m * 2.2, y - 2, tz], [x, y - 0.2, tz], 0.4, L.trim); for (const q of [-1, 1]) s.box(x + m * l * 0.2, y + 1.1, tz + q, l * 0.6, 0.1, 0.1, PO_C.brass); if (k === 2) popFolk(s, tx - m * (1.8 + l), y + 0.3, tz, PO_C.red); }); }
  // Its boiler's chimney, and the steam.
  const Q = poGon(8, 1.7, m * 14, -14), q = poScale(Q, 0.72); poWalls(s, Q, q, yh, L.h + 3, PO_C.brick, PO.BRICK); poLedge(s, q, L.h + 2.4, 0.4, 0.8, L.trim); poLid(s, q, L.h + 3.1, PO_C.dark);
  for (let i = 0; i < 3; i++) plPuff(s, [-m * 2, 8, 2], 7, () => s.ico(m * 14, L.h + 4.4, -14, 1.9, 0xfff6e0, 0.85, i), i / 3 + L.M(60));
});

// ---- the theatre ----
// The Second Delivery. Its first play in 1911 was a letter read aloud. The walkways had no room for a queue, so it was built with no front wall.
// The masks were posted to it together, and one had a bad journey.
const popTheatre = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, y1 = 1.7 * F, base = poRect(33.2, 33.2, 3), H = L.h * 0.52, yb = y1 + H, B = poRect(33.2, 17, 0, 0, -8.1), W = 23, red = 0xc4342c, z0 = 0.4, ys = y1 + 1.6;
  popBase(s, L, base, y1, L.c2, 0);
  poWalls(s, B, B, y1, L.h, L.c, poTile(PO.PORT, PO_TRIM.cream), 4, 4.8, [1, 2, 3]); poWalls(s, B, B, yb + 2, L.h, L.c, PO.GLAZE, PO_BAY, PO_FLOOR, [0]); poLid(s, B, L.h, POP_ROOF); poLedge(s, B, L.h - 0.4, 0.9, 1.2, L.trim); poBand(s, B, L.h - 3.2, 2.2, PO_C.saffron, poTile(PO.ZIGZAG, PO_TRIM.red));
  // The arch round the stage, with boxes in its sides.
  for (const k of [-1, 1]) { s.box(k * (W / 2 + 2.4), y1 + H / 2, z0 + 3.6, 4.8, H, 7.36, L.c); s.box(k * (W / 2 + 0.5), y1 + H / 2, z0 + 7.5, 1.08, H + 0.08, 0.6, PO_C.saffron); poAt(s, k * (W / 2 + 3), y1, z0 + 7.3, 0, () => { for (const q of [0.12, 0.5]) { const y = H * q + 1; poPanel(s, 0, y, 2.8, 4, PO_C.plum, poTile(PO.ARCH, PO_TRIM.saffron), 0.06, 1, 1); poFine(s, () => { poBalcony(s, 0, y, 3.6, 1.6, L.trim, PO_C.brass, true); popFolk(s, 0, y, 0.9, q > 0.3 ? PO_C.plum : PO_C.teal); }); } }); }
  s.box(0, yb + 1.4, z0 + 3.6, W + 9.7, 3.4, 7.4, L.c); s.box(0, yb + 0.1, z0 + 7.5, W + 2, 1, 0.6, PO_C.saffron); s.box(0, yb + 3.3, z0 + 3.6, W + 11, 0.8, 8.8, L.trim);
  // The stage and its scene: a paper sea by moonlight, and a letter putting out on it.
  s.box(0, y1 + 0.8, z0 + 5.5, W, 1.6, 11, 0x9a6038); poAt(s, 0, 0, z0, 0, () => {
    poLit(s, "own", () => {
      poPanel(s, 0, ys, W, H - 1.6, 0x3a5a9a, -1, 0.1); poDisc(s, m * 5, y1 + H * 0.66, 2.6, 0xfff0c0, -1, 0.3);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 8; k++) { const X = (j: number) => (j / 8 - 0.5) * W, Y = (j: number) => ys + (2 - i) * 1.4 + 1.4 + ((j + i) % 2 ? 1.2 : 0), z = 1.6 + i * 1.9; s.poly([[X(k), ys, z], [X(k + 1), ys, z], [X(k + 1), Y(k + 1), z], [X(k), Y(k), z]], null, [0x2f7f8a, 0x4a9a98, 0x8ac8b8][i]); }
      const x = -m * 3, y = y1 + 5, z = 2.6; s.poly([[x - 3.6, y + 1.6, z], [x - 2, y - 0.6, z], [x + 2, y - 0.6, z], [x + 3.6, y + 1.6, z]], null, 0xfff6e0); s.poly([[x - 0.3, y + 1.8, z], [x + 3.2, y + 2.2, z], [x - 0.3, y + 6.8, z]], null, PO_C.red); s.box(x - 0.4, y + 3.6, z, 0.24, 6, 0.2, PO_C.kraft);
    });
    poLit(s, "lamp", () => poFine(s, () => { for (let i = 0; i < 7; i++) s.box((i - 3) * 3, y1 + 1.8, 10.7, 0.9, 0.5, 0.5, PO_C.lamp); }));
  });
  // The curtains, drawn back in folds and tied, under a swagged valance.
  for (const k of [-1, 1]) poAt(s, k * W / 2, ys, z0 + 6.6, 0, () => { const n = 7, w = [4.2, 2.6, 8.4], Y = [0, 0.32, 1], h = H - 1.6, P = (i: number, v: number) => [-k * i / n * w[v], Y[v] * h, i % 2 * 0.8]; for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { const Q = [P(i, v), P(i + 1, v), P(i + 1, v + 1), P(i, v + 1)]; s.poly(k < 0 ? Q : Q.reverse(), null, i % 2 ? red : poDark(red, 0.78)); } s.box(-k * 1.3, 0.32 * h, 0.5, 3.4, 0.7, 1.2, PO_C.saffron); });
  for (let i = 0; i < 5; i++) poAt(s, (i - 2) * W / 5, yb - 0.2, z0 + 7.5, 0, () => { const a = W / 10; for (const [r, c, o] of [[4, PO_C.saffron, 0], [3.4, i % 2 ? red : 0xd8443a, 0.12]]) s.poly([[-a, 0, o], [-a * 0.7, -r * 0.62, o], [0, -r, o], [a * 0.7, -r * 0.62, o], [a, 0, o]], null, c); });
  // The two masks on its roof. They face both ways.
  for (const k of [-1, 1]) {
    const glad = k === m, x = k * 7.8, y = L.h + (glad ? 6.6 : 5), r = 6.4, tilt = k * (glad ? 0.1 : 0.32), c = glad ? PO_C.saffron : POP_PAPER, n = 14;
    for (const f of [1, -1]) poAt(s, x, y, -1.6, f > 0 ? 0 : Math.PI, () => {
      // (`shape` lays points on the mask's tilt, mirrored on its back, and keeps them anticlockwise.)
      const shape = (P: readonly (readonly number[])[], cx: number, cy: number, col: number, o: number) => { const at = (u: number, v: number) => [(u * Math.cos(tilt) - v * Math.sin(tilt)) * f, u * Math.sin(tilt) + v * Math.cos(tilt)], [mx, my] = at(cx, cy), Q = P.map(([u, v]) => { const [a, d] = at(u, v); return [a - mx, d - my] as [number, number]; }); poStar(s, mx, my, f > 0 ? Q : Q.reverse(), col, o); };
      const E = Array.from({ length: n }, (_, i) => { const g = (i + 0.5) / n * Math.PI * 2; return [Math.cos(g) * r * (Math.sin(g) < 0 ? 0.86 : 1), Math.sin(g) * r * 1.12]; }); poLit(s, "own", () => shape(E, 0, 0, poMix(c, PO_C.apricot, 0.2), 0.9));
      if (f > 0) { const ct = Math.cos(tilt), st = Math.sin(tilt), R = E.map(([u, v]) => [u * ct - v * st, u * st + v * ct]); for (let i = 0; i < n; i++) { const A = R[i], D = R[(i + 1) % n]; s.poly([[A[0], A[1], 0.9], [A[0], A[1], -0.9], [D[0], D[1], -0.9], [D[0], D[1], 0.9]], null, poDark(c, 0.7)); } }
      for (const e of [-1, 1]) { const a = e * 2.7; shape([[-1.6, 0.2], [-0.7, -0.6], [0.8, -0.6], [1.6, 0.2], [0.7, 1], [-0.7, 1]].map(([u, v]) => [a + u, 1.7 + v - (glad ? 0 : u * e * 0.5)]), a, 1.8, PO_C.dark, 1.0); }
      shape(glad ? [[-3.8, -0.9], [-2.6, -3.9], [0, -5], [2.6, -3.9], [3.8, -0.9], [1.9, -2.2], [0, -2.6], [-1.9, -2.2]] : [[-3.4, -4.8], [-1.9, -4.6], [0, -3.8], [1.9, -4.6], [3.4, -4.8], [2.3, -2.6], [0, -1.8], [-2.3, -2.6]], 0, glad ? -3.6 : -2.9, PO_C.dark, 1.0);
    });
    s.box(x, L.h + 0.6, -1.6, 2.4, 3, 1.4, L.trim);
  }
  poOn(s, B, 2, y1, 0, () => { poFlapDoor(s, 0, 0, 7, 11, PO_C.plum, L.trim); poStampOut(s, 9, 12, 3.4, 4.2, PO_C.ink, "moon"); });
  for (const i of [1, 3]) poOn(s, B, i, y1, 0, () => { const R = poRect(4.8, 0.3); poFine(s, () => { for (const x of [-4, 4]) poAt(s, x, H * 0.4, 0.3, 0, () => { poWalls(s, R, R, 0, 7, L.trim, PO.BLANK); poPanel(s, 0, 0.4, 4.2, 6.2, x > 0 ? PO_C.red : PO_C.ink, -1, 0.2); poDisc(s, 0, 4, 1.5, x > 0 ? PO_C.saffron : POP_PAPER, -1, 0.25, 10); s.box(0, 1.2, 0.25, 3, 0.7, 0.1, L.trim); }); }); });
});

// ---- the library ----
// The Overdue Library. Since 1958 most words have had owners, and the ones in here are the last that may be borrowed free. The big book at the end
// has been leaning since somebody took out the one beside it.
const popLibrary = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, y1 = 1.6 * F, base = poRect(33.2, 16), ym = y1 + Math.round((L.h - y1) * 0.46 / F) * F, wood = 0x8a4a34, dw = 12.4;
  poBlock(s, base, base, 0, y1, wood, PO.GLAZE, wood); poLedge(s, base, y1 - 0.5, 0.7, 1, L.trim);
  poOn(s, base, 0, 0, 0, () => poFine(s, () => { poEntrance(s, L.door, 0, wood, L.trim, L.c); poShopRow(s, -16, 16, 0, L.door, (i) => [8, 3, 9, 1][(i + Math.floor(L.M(2) * 4)) % 4], L.c, L.c2); })); poOn(s, base, 2, 0, 0, () => poFine(s, () => poShopRow(s, -8, 8, 0, null, (i) => [3, 8, 0][i % 3], L.c2, L.c)));
  for (const i of [1, 3]) poOn(s, base, i, 0, 0, () => { for (const x of [-4.8, 0, 4.8]) poPanel(s, x, 0.8, 3, 3.8, wood, poTile(PO.ARCH, PO_TRIM.cream), 0.06, 1, 1); });
  const K = [L.c, L.c2, L.roof, PO_C.kraft, PO_C.plum, PO_C.green, PO_C.brick, PO_C.ink], tiles = [PO.SASH, PO.SLOT, PO.PORT, PO.PIGEON, PO.RIBBON];
  // A fat book stood on a shelf: its round spine to the street, its pages showing on top, bands and a title. Every other one has windows.
  const book = (x: number, y: number, w: number, h: number, k: number) => {
    const c = K[k % 8], R = poRound(w - 0.3, dw, 1.6, x, 0), O = poGrow(R, 0.2), gilt = k % 3 ? L.trim : PO_C.saffron;
    poWalls(s, R, R, y, y + h, c, k % 2 ? PO.GLAZE : poTile([PO.SASH, PO.PORT, PO.PIGEON, PO.ARCH][Math.floor(k / 2) % 4], PO_TRIM.cream)); poLid(s, R, y + h, poDark(c, 0.8)); poFine(s, () => poWalls(s, poRect(w * 0.74, dw - 2, 0, x, -1.4), poRect(w * 0.74, dw - 2, 0, x, -1.4), y + h, y + h + 0.05, POP_PAPER, PO.BLANK)); poLid(s, poRect(w * 0.74, dw - 2, 0, x, -1.4), y + h + 0.06, POP_PAPER);
    for (const q of [0.06, 0.13, 0.84]) { const n = s.mark(); poWalls(s, O, O, y + h * q, y + h * q + 0.9, gilt, PO.BLANK, 99, 9, [1, 2, 3, 7, 8, 9]); if (q === 0.13) s.fineFrom(n); }
    for (const z of [-1, 1]) if (k % 2) { s.box(x, y + h * 0.56, z * dw / 2, w * 0.66, h * 0.24, 0.5, gilt); for (const q of [0.5, 0.57]) s.boxFaces(z > 0 ? 0b010000 : 0b100000, x, y + h * (q + 0.02), z * (dw / 2 + 0.1), w * (0.94 - q), 0.8, 0.5, poDark(c, 0.6)); }
    if (k % 4 === 1) s.box(x + w * 0.2, y - 1.2, dw / 2 + 2, 1.1, 4, 0.2, PO_C.red);
  };
  const row = (x0: number, x1: number, y: number, hi: number, k0: number, lo: number, n: number) => { const W = Array.from({ length: n }, (_, i) => 0.75 + L.M(k0 + i) * 0.6), all = W.reduce((a, c) => a + c, 0), k = Math.floor(L.M(k0 + 40) * 8); let x = x0; for (let i = 0; i < n; i++) { const w = W[i] / all * (x1 - x0); book(x + w / 2, y, w, hi * (lo + ((i * 2 + Math.floor(L.M(k0 + 30) * 3)) % 3) / 2 * (0.94 - lo)), k + i); x += w; } };
  // The lower shelf in its case, and the upper with nothing over it.
  row(-14.8, 14.8, y1 + 0.5, ym - y1 - 1, 60, 0.74, 5); for (const x of [-15.8, 15.8]) { const E = poRect(1.6, 14.6, 0, x), I = poRect(2, 10.4, 0, x); poWalls(s, E, E, y1, ym, wood, PO.GLAZE); poWalls(s, I, I, y1 + 1.6, ym - 1.6, L.c2, poTile(PO.SASH, PO_TRIM.cream)); poLid(s, I, ym - 1.6, wood); }
  s.box(0, ym + 0.2, 0, 33.3, 1.4, 15.4, wood); poLedge(s, poRect(33.2, 15.4), ym + 0.2, 0.4, 0.5, L.trim); const yu = ym + 0.9, hu = L.h - yu;
  row(m > 0 ? -15.8 : -1, m > 0 ? 1 : 15.8, yu, hu * 1.06, 100, 0.66, 2); popLean(s, m * 10, yu + 1, 0, 6.6, hu * 0.74, dw - 1, -m * 0.34, L.c2, poTile(PO.SASH, PO_TRIM.cream));
  // The end of the shelf: a book lying flat, with a cup of tea on it.
  s.box(m * 14.9, yu + 0.7, 0, 3.4, 1.4, 10, PO_C.kraft); poFine(s, () => { s.cyl(m * 14.9, yu + 2.4, 1, 1.3, 2, L.trim, 8); poHoop(s, m * 14.9 + 1.7, yu + 2.4, 0.4, 0.24, 1.2, L.trim, 8); });
  // Its ladder, on a rail.
  const lx = -m * 9, lt = ym + 0.8; for (const q of [-0.9, 0.9]) poBeam(s, [lx + q, y1 + 0.6, 8.2], [lx + q, lt, 8], 0.34, L.trim); poFine(s, () => { for (let i = 0; i < 12; i++) { const y = y1 + 2 + i * 1.7; if (y < lt - 1) s.box(lx, y, 8.1, 1.8, 0.2, 0.2, L.trim); } popFolk(s, lx, (y1 + lt) / 2, 8.5, PO_C.saffron); });
});

// ---- landmark: the Ten Past Four Clock ----
// The town's lost deeds go by at ten past four. The clock marks that minute in red, and since 1926 it has shown no other time, so that nobody
// can miss them twice.
const popClock = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = 2 * F, base = poRect(33.2, 33.2, 6), r = 13, z = 3, yc = L.h - 4, foot = poRect(19, 17, 3), waist = poScale(foot, 0.72), neck = poRect(9.4, 9, 1.6), y3 = yc - r - 1, y2 = y1 + (y3 - y1) * 0.3;
  popBase(s, L, base, y1, L.c2, 1);
  // The case, like a long clock's: wide at the foot, with a window for its pendulum.
  poWalls(s, foot, foot, y1, y1 + F, L.trim, PO.GLAZE); poLedge(s, foot, y1 + F - 0.2, 0.6, 0.7, L.trim); poWalls(s, foot, waist, y1 + F, y2, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, waist, y2 - 0.2, 0.7, 0.9, L.trim); poWalls(s, waist, neck, y2, y3, L.c, poTile(PO.PIGEON, PO_TRIM.cream));
  for (const i of [0, 4]) poOn(s, neck, i, y2 + 3, 0, () => { const h = (y3 - y2) * 0.8; s.boxOpen(5, 0, h / 2, 1.3, 5.4, h, 2.8, L.c2); poLit(s, "own", () => poPanel(s, 0, 0.7, 3.8, h - 1.4, 0xe09a48, -1, 2.74)); plSwing(s, [0, h * 0.94, 2.9], "z", 0.045, 4, () => { s.box(0, h * 0.58, 2.9, 0.35, h * 0.7, 0.2, PO_C.dark); poDisc(s, 0, h * 0.23, 1.5, 0xf2b632, -1, 3.1, 10); }); });
  poWalls(s, neck, poRect(16, 7, 1.6), y3 - 5, y3 + 3, L.trim, PO.BLANK);
  // The dial, on both sides of a drum.
  const N = 24, P = (q: number, i: number, w: number) => [Math.cos(i / N * 2 * Math.PI) * q, yc + Math.sin(i / N * 2 * Math.PI) * q, w];
  for (let i = 0; i < N; i++) {
    s.poly([P(r, i, z), P(r, i, -z), P(r, i + 1, -z), P(r, i + 1, z)], null, i % 2 ? L.c : L.c2);
    for (const w of [1, -1]) { const a = w * (z + 0.5), d = w * (z - 1.2), A = [P(r - 1.8, i, a), P(r + 0.7, i, a), P(r + 0.7, i + 1, a), P(r - 1.8, i + 1, a)], D = [P(r + 0.7, i, a), P(r + 0.7, i, d), P(r + 0.7, i + 1, d), P(r + 0.7, i + 1, a)]; s.poly(w > 0 ? A : A.reverse(), null, PO_C.brass); poFine(s, () => s.poly(w > 0 ? D : D.reverse(), null, poDark(PO_C.brass, 0.8))); }
  }
  for (const k of [0, Math.PI]) poAt(s, 0, yc, 0, k, () => {
    const q = r - 1.7; poLit(s, "own", () => { poDisc(s, 0, 0, r - 1.6, 0xf6d692, -1, z + 0.2, N); s.poly([[0, 0, z + 0.26], [Math.sin(1.3) * q, Math.cos(1.3) * q, z + 0.26], [Math.sin(1.047) * q * 1.01, Math.cos(1.047) * q * 1.01, z + 0.26], [Math.sin(0.79) * q, Math.cos(0.79) * q, z + 0.26]], null, PO_C.red); });
    for (let i = 0; i < 12; i++) { const g = i / 6 * Math.PI, big = i % 3 ? 0.7 : 1; const p = Math.sin(g), c = Math.cos(g), w = 0.6 * big, a = r - 2, d = a - 2.6 * big; s.poly([[p * d - c * w, c * d + p * w, z + 0.4], [p * d + c * w, c * d - p * w, z + 0.4], [p * a + c * w, c * a - p * w, z + 0.4], [p * a - c * w, c * a + p * w, z + 0.4]], null, i === 2 ? PO_C.cream : PO_C.ink); }
    const hand = (g: number, l: number, w: number, o: number) => s.poly([[-Math.cos(g) * w, Math.sin(g) * w, o], [-Math.sin(g) * 2, -Math.cos(g) * 2, o], [Math.cos(g) * w, -Math.sin(g) * w, o], [Math.sin(g) * l, Math.cos(g) * l, o]], null, PO_C.ink);
    hand(Math.PI / 3, r - 2.6, 1.4, z + 0.9); hand(25 / 36 * Math.PI, r - 6, 1.9, z + 0.7); poDisc(s, 0, 0, 1.2, PO_C.brass, -1, z + 1.1, 8);
  });
  // The deeds' own tube, all round the dial, and a brass model of their capsule that goes round in it for ever.
  const U = Array.from({ length: 25 }, (_, i) => { const g = i / 12 * Math.PI; return [Math.cos(g) * (r + 2.7), yc + Math.sin(g) * (r + 2.7), 0]; }); s.skin(U, () => 1.3, (i) => (i % 4 === 0 ? PO_C.red : i % 4 === 1 ? L.trim : POP_GLASS), 6);
  plTurn(s, [0, yc, 0], "z", -40, () => { s.skin([-0.2, -0.12, 0.12, 0.2].map((k) => [Math.sin(k) * (r + 2.7), yc + Math.cos(k) * (r + 2.7), 0]), (i) => (i % 3 ? 2.1 : 0.7), () => PO_C.brass, 8); poLit(s, "lamp", () => s.ico(Math.sin(0.21) * (r + 2.7), yc + Math.cos(0.21) * (r + 2.7), 0, 0.9, PO_C.lamp)); }, L.M(8));
  popFlag(s, 0, yc + r + 4.4, 0, 6, 0.5); poFine(s, () => { for (const [x, w] of [[-13, 11], [13, 11], [13, -11], [-13, -11]]) poTubTree(s, x, y1 + 0.4, w, 3.6, L.trim); });
});

// ---- landmark: the Great Bend ----
// In 1938 three tube companies met at the same corner and none would give way. Nobody has been lost in the knot for long, and people come on
// Sundays to watch their relations go round again.
const popBend = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = 2 * F, base = poRect(33.2, 33.2, 5), R = 5.5, yc = L.h - 12, y2 = yc - 21, foot = poGon(8, 11), neck = poGon(8, 4.4), G = poGon(8, 10.4), N = 40, turn = L.M(1) * 1.2 - 0.6;
  popBase(s, L, base, y1, L.c, 1);
  popTerrace(s, L, y1, PO_C.red);
  // The pylon, and the gallery on it.
  poWalls(s, foot, neck, y1, y2, L.c, poTile(PO.PORT, PO_TRIM.cream)); poWalls(s, neck, G, y2, y2 + 2.6, L.trim, PO.BLANK); poLid(s, G, y2 + 2.6, POP_ROOF); poLedge(s, G, y2 + 2.2, 0.4, 0.6, L.c2);
  poFine(s, () => { const e = poGrow(G, 0.2); poRailing(s, [...e, e[0]].map(([x, z]) => [x, y2 + 2.7, z] as PoP3), PO_C.brass, 2.4); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + 0.4; popFolk(s, Math.cos(a) * 8.4, y2 + 2.6, Math.sin(a) * 8.4, [PO_C.red, PO_C.ink, PO_C.saffron, PO_C.plum, PO_C.teal][i % 5]); } });
  // The knot, which goes over and under itself three times, with collars.
  const P = Array.from({ length: N + 1 }, (_, i): PoP3 => { const t = i / N * 2 * Math.PI, x = (Math.sin(t) + 2 * Math.sin(2 * t)) * R, y = (Math.cos(t) - 2 * Math.cos(2 * t)) * R; return [x * Math.cos(turn) - y * Math.sin(turn), yc + x * Math.sin(turn) + y * Math.cos(turn), -Math.sin(3 * t) * 4.4]; });
  s.skin(P, () => 2.1, () => POP_GLASS, 7);
  for (let i = 0; i < N; i += 4) {
    const a = P[i], c = P[i + 1], ring = (us: number[], r: (j: number) => number) => s.skin(us.map((u) => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u]), r, () => (i % 8 ? L.trim : PO_C.red), 7);
    ring([0.1, 0.8], () => 2.75); poFine(s, () => { ring([0.08, 0.1], (j) => (j ? 2.75 : 2)); ring([0.8, 0.82], (j) => (j ? 2 : 2.75)); }); popLamp(s, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 3, (a[2] + c[2]) / 2, 0.65);
  }
  // (Those going round, seen through the glass.)
  poFine(s, () => { for (let i = 2; i < N; i += 4) popFolk(s, P[i][0], P[i][1] - 0.8, P[i][2] + (i % 2 ? 1.75 : -1.75), [PO_C.red, PO_C.ink, PO_C.plum, PO_C.saffron][i % 4]); });
  // What holds it: a post to its lowest loop, and an arm to either side.
  const near = (x: number, y: number) => P.reduce((a, c) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? c : a), P[0]), low = near(0, y2);
  poBeam(s, [0, y2 + 2.6, 0], low, 2.4, L.c2); for (const x of [-1, 1]) poBeam(s, [x * 3, y2 + 2.4, 0], near(x * 13, yc - 6), 1.2, L.c2);
  // Where the companies came in.
  for (const [i, q] of [[0, 0.24], [2, 0.4], [4, 0.2], [6, 0.5]]) poOn(s, poScale(foot, 1 - 0.6 * q), i, y1 + (y2 - y1) * q, 0, () => { s.tubeSeg(0, 0, 1.6, 2, 5, POP_GLASS, 8, Math.PI / 2); poAt(s, 0, 0, 3.8, 0, () => { poHoop(s, 0, 0, 2, 0.7, 0.6, PO_C.red, 8); poLit(s, "own", () => poDisc(s, 0, 0, 2.1, 0xd08a48, -1, 0.1, 8)); }); });
});

// ---- landmark: the Tethered Allotments ----
// Soil counts as ground, and ground may not be touched, so in 1932 the vegetable growers had theirs lifted. It wanders off if nobody holds it, and
// marrows grown in it are judged by how far they pull.
const popAllotments = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, y1 = 1.4 * F, base = poRect(33.2, 33.2, 4), yi = L.h * 0.62, n = 11, I = Array.from({ length: n }, (_, i) => { const g = Math.PI / 2 - i / n * 2 * Math.PI, q = 0.88 + L.M(20 + i) * 0.16; return [Math.cos(g) * 16.6 * q, Math.sin(g) * 13.6 * q] as const; }), J = poGrow(I, -0.5);
  popBase(s, L, base, y1, L.c, 1);
  // The clod: turf, then earth that comes to two points, with roots.
  const E = poScale(I, 0.8), G = poMove(poScale(I, 0.4), -m * 3.4, 1), T = poMove(poScale(I, 0.06), -m * 4.4, 1.4);
  poWalls(s, J, I, yi - 1.4, yi, PO_C.leaf, PO.LEAF); poLid(s, I, yi, 0x8aa84e); poWalls(s, E, J, yi - 4.2, yi - 1.4, POP_EARTH, PO.BLANK); poWalls(s, G, E, yi - 8.4, yi - 4.2, poDark(POP_EARTH, 0.86), PO.BLANK); poWalls(s, T, G, yi - 13, yi - 8.4, poDark(POP_EARTH, 0.7), PO.BLANK); s.cone(m * 7.4, yi - 7.6, -2, 4.6, 7, poDark(POP_EARTH, 0.8), 7, Math.PI);
  poFine(s, () => { for (let i = 0; i < 6; i++) { const g = i * 1.1 + 0.4, x = Math.cos(g) * (5 + i), z = Math.sin(g) * (4 + i * 0.8); s.skin([[x, yi - 4.6, z], [x + 0.6, yi - 8, z + 0.3], [x - 0.3, yi - 10 - (i % 3) * 1.6, z]], (k) => 0.42 - k * 0.18, () => 0xc8a070, 4); } });
  s.cone(m * 2, yi - 7.6, 6, 0.9, 5, PO_C.red, 7, Math.PI); s.cone(m * 9, yi - 6, 5, 1, 5.6, PO_C.apricot, 7, Math.PI);   // (A radish and a carrot, seen from beneath.)
  // The beds in rows, a shed, a glasshouse, the prize marrow and a scarecrow.
  for (let i = 0; i < 5; i++) { const z = 8 - i * 3.4, w = 17 - Math.abs(i - 2) * 2.4, x = -m * 2.6, c = [PO_C.leaf, 0x9ab84e, PO_C.red, 0x4f8a5a, PO_C.saffron][(i + Math.floor(L.M(5) * 5)) % 5], k = Math.round(w / 1.9), tall = c === PO_C.leaf; s.boxOpen(3, x, yi + 0.3, z, w, 0.6, 2, POP_EARTH); poLid(s, poRect(w - 0.5, 1.3, 0, x, z), yi + 0.75, c); poFine(s, () => { for (let j = 0; j < k; j++) s.ico(x + ((j + 0.5) / k - 0.5) * w, yi + (tall ? 1.4 : 1), z, 0.78, j % 4 === 3 ? PO_C.leaf : c, tall ? 1.6 : 1, j); }); }
  poAt(s, m * 11, yi, -2.6, -m * 0.3, () => { const R = poRect(5, 4.4); poWalls(s, R, R, 0, 3.6, PO_C.red, poTile(PO.HOME, PO_TRIM.cream), 5, 3.6); poGable(s, 0, 0, 5, 4.4, 3.6, 2.4, L.roof, PO_C.red); s.tubeSeg(1.6, 5.8, 0, 0.3, 2.4, PO_C.iron, 6); });
  poVault(s, m * 9.4, 4.6, 5.4, 4.4, yi + 0.1, 3, PO_C.cream, poTile(PO.GRID, PO_TRIM.cream)); s.skin([[-m * 13.4, yi + 1.2, 1.6], [-m * 12.6, yi + 1.4, 0.6], [-m * 10.6, yi + 1.6, -1.4], [-m * 8.6, yi + 1.4, -3], [-m * 8, yi + 1.3, -3.4]], (i) => [0.2, 1.3, 1.6, 1.2, 0.2][i], (i) => (i % 2 ? 0x4f8a3a : 0x7fae4a), 6);
  const cx = -m * 11.4; poBeam(s, [cx, yi, 5], [cx, yi + 4.6, 5], 0.3, PO_C.kraft); poBeam(s, [cx - 1.8, yi + 3.4, 5], [cx + 1.8, yi + 3.4, 5], 0.26, PO_C.kraft); s.cone(cx, yi + 2.7, 5, 1, 2.4, PO_C.plum, 6); s.ico(cx, yi + 4.7, 5, 0.7, PO_C.kraft); s.cone(cx, yi + 5.6, 5, 1, 1.2, PO_C.saffron, 6);
  poFine(s, () => { popFolk(s, m * 7, yi, 1, PO_C.teal); popFolk(s, -m * 4, yi, 9.9, PO_C.apricot); popFolk(s, m * 2, yi, -8, PO_C.ink); });
  // What holds it up, and what holds it down.
  const V = [[0.12, -1.35], [0.35, -1.05], [0.8, -0.55], [1, 0], [0.86, 0.5], [0.5, 0.86], [0.02, 1]], B: readonly (readonly number[])[] = [[-m * 9, L.h - 2, -5, 6, L.c], [m * 8.4, L.h - 7, 4, 4.8, L.c2], [m, L.h + 5, 0, 4.2, PO_C.red]];
  for (const [x, y, z, r, c] of B) { poLit(s, "own", () => s.skin(V.map(([, v]) => [x, y + v * r * 1.08, z]), (i) => V[i][0] * r, (i) => (i === 2 || i === 4 ? L.trim : c), 7)); for (const k of [-1, 1]) poBeam(s, [x, y - r * 1.4, z], [x * 1.05 + k * 3.4, yi, z * 1.1 + k * 1.5], 0.24, L.trim); }
  for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const p: PoP3 = [x * 13, y1 + 1.4, z * 13], q: PoP3 = [x * 11.6, yi - 1, z * 8.2]; poBeam(s, p, q, 0.36, L.trim); poFine(s, () => { poBeam(s, [p[0] * 0.86, p[1], p[2]], q, 0.32, L.trim); s.cyl(x * 12, y1 + 1.4, p[2], 1.3, 3.4, L.c2, 8, 0, Math.PI / 2); }); s.boxFaces(0b110111, x * 12, y1 + 1.4, p[2], 3.3, 1.8, 1.8, L.c2); s.box(x * 12, y1 + 0.6, p[2], 4.2, 1.2, 1.2, PO_C.iron); }
  for (let i = 0; i < n; i += 2) popLamp(s, I[i][0], yi + 1.2, I[i][1], 0.6);
  // The rope ladder up.
  for (const k of [-1, 1]) poBeam(s, [-m * 3 + k * 1.2, y1, 12.8], [-m * 3 + k * 1.2, yi, 12.4], 0.18, L.trim); poFine(s, () => { for (let i = 0; i < 10; i++) s.box(-m * 3, y1 + 0.8 + i / 9 * (yi - y1 - 2), 12.7, 2.4, 0.24, 0.5, PO_C.kraft); for (let i = 0; i < 4; i++) poBush(s, (i - 1.5) * 5, y1, -4 + i % 2 * 5, 1.3, i % 2 ? PO_C.leaf : PO_C.green); });
});

// ---- the court ----
// The Court of Unsolicited Mail tries billboards. A billboard has a right to be delivered but none to be believed, and the gavel had to be a size
// that a billboard would notice.
const popCourt = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, base = poRect(16, 16, 1.4), y1 = 1.6 * F, y2 = L.h - 10, S = poRect(12.6, 12.6, 1), wood = 0xa8522e, g = 0.95;
  poBlock(s, base, base, 0, y1, L.c2, poTile(PO.ARCH, PO_TRIM.cream), POP_ROOF, 4.2, y1); poLedge(s, base, y1 - 0.3, 0.6, 0.7, L.trim); poOn(s, base, 0, 0, 0, () => poFine(s, () => { poEntrance(s, L.door, 0, L.c2, L.trim, L.c); poShopRow(s, -7.6, 7.6, 0, L.door, () => 3, L.c, L.c2); })); for (const i of [2, 4, 6]) poOn(s, base, i, 0, 0, () => poFine(s, () => poShopRow(s, -6.6, 6.6, 0, null, (k) => [3, 8, 0][(k + i / 2) % 3], L.c, L.c2)));
  // A temple of justice, as far as the lot allows: steps, tall columns and a gable on every side.
  poWalls(s, S, S, y1, y2, L.c, poTile(PO.ARCH, PO_TRIM.cream), 3.6, 7.2); poBlock(s, poRect(15.4, 15.4), poRect(14.4, 14.4), y1, y1 + 1.4, L.trim, PO.BLANK, L.trim); poWalls(s, poRect(15, 15), poRect(15, 15), y2 - 7.4, y2 - 5.8, L.trim, PO.BLANK); poLid(s, poRect(15, 15), y2 - 5.8, L.trim); poLid(s, poRect(15, 15), y2 - 7.4, poDark(L.trim, 0.55), true);
  for (const i of [0, 2, 4, 6]) poOn(s, S, i, y1, 0, () => { for (let k = 0; k < 4; k++) s.tubeSeg((k - 1.5) * 4.2, (y2 - y1 - 6) / 2, 0.7, 0.62, y2 - y1 - 8, L.trim, 5); const H = y2 - y1 - 5.8; s.poly([[-7.5, H, 1.2], [7.5, H, 1.2], [0, H + 4.6, 1.2]], null, L.trim); s.poly([[-5.4, H + 0.4, 1.3], [5.4, H + 0.4, 1.3], [0, H + 3.7, 1.3]], null, L.c2); poFine(s, () => poAt(s, 0, H + 1.7, 0, 0, () => poRoundel(s, 0, 0, 1.2, PO_C.wax, PO_C.brass, poTile(PO.POSTMARK, PO_TRIM.cream), 1.4))); });
  // The block that the gavel comes down on.
  const Q = poGon(12, 9.2), Z = poScale(Q, 0.9); poLid(s, Q, y2, poDark(PO_C.kraft, 0.5), true); poWalls(s, Q, Q, y2, y2 + 1.7, 0x9a5a38, PO.BLANK); poWalls(s, Q, Z, y2 + 1.7, y2 + 2.5, 0xb87048, PO.BLANK); poLid(s, Z, y2 + 2.5, 0xb87048);
  // The gavel: it hangs over the block, comes down on it and is drawn slowly up again.
  const at = (u: number, v: number): PoP3 => [m * (Math.cos(g) * u - Math.sin(g) * v - 1.6), y2 + 15.6 + Math.sin(g) * u + Math.cos(g) * v, 0], V = [-7.2, -7.1, -5, -4.9, 4.9, 5, 7.1, 7.2];
  plHammer(s, [0, -5, 0], 7, () => { s.skin(V.map((v) => at(0, v)), (i) => [0.1, 4.9, 4.9, 4, 4, 4.9, 4.9, 0.1][i], (i) => (i === 2 || i === 4 ? PO_C.brass : wood), 10); s.skin([3, 13, 15, 19, 20.6].map((u) => at(u, 0)), (i) => [1.15, 1.1, 1.45, 1.7, 0.1][i], (i) => (i === 1 ? PO_C.brass : wood), 6); }, L.M(7));
});

// ---- the parks ----
// A lawn over a whole lot, with a low wall, and a gatehouse for the door.
function popLawn(s: Batch, L: PoLot, h: number) {
  const R = poRect(33.2, 33.2, 4), O = poGrow(R, 0.05), g = poRect(5.6, 4, 0, L.door, 14.7); poWalls(s, R, R, 0, h, L.c, PO.GLAZE); poWalls(s, O, O, h - 0.9, h - 0.1, L.trim, PO.BLANK); poLid(s, R, h, POP_LAWN);
  poBlock(s, g, g, 0, 5.4, L.c2, PO.GLAZE, POP_ROOF); poHip(s, g, 5.4, 3, 0.05, L.roof, 0.7); poAt(s, 0, 0, 16.7, 0, () => poFine(s, () => poEntrance(s, L.door, 0, L.c2, L.trim, PO_C.red)));
}
// The Weighed Garden. In 1926 the parks were charged for as parcels, by weight, so the garden is kept on the scales. An old elm is winning.
const popGarden = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, y0 = 1.2, H = 23, tilt = m * 0.28, z0 = -3, brass = PO_C.brass, P = poGon(8, 3.6, 0, z0), X = (k: number) => k * 11 * Math.cos(tilt), Y = (k: number) => H + 1 - k * 11 * Math.sin(tilt);
  popLawn(s, L, y0);
  // The scales: a foot, a pillar and a beam.
  poBlock(s, P, poScale(P, 0.8), y0, y0 + 1.6, L.trim, PO.BLANK, L.trim); s.skin([[0, y0 + 1.6, z0], [0, y0 + 2.6, z0], [0, y0 + 9, z0], [0, H - 1.4, z0], [0, H, z0]], (i) => [1.9, 1, 0.8, 0.8, 1.3][i], (i) => (i % 3 ? brass : PO_C.red), 8); s.ico(0, H + 2.8, z0, 1, brass);
  for (const k of [0, Math.PI]) poAt(s, 0, H - 3.4, z0, k, () => popDial(s, 2, 0.9)); s.skin([-1, -0.5, 0, 0.5, 1].map((k, i) => [X(k), Y(k) + (i === 2 ? 0.8 : i % 4 ? 0.7 : 0), z0]), (i) => [0.5, 0.7, 1.05, 0.7, 0.5][i], () => brass, 6);
  // Its two pans, with a garden in each.
  for (const k of [-1, 1]) {
    const x = X(k), y = Y(k), py = y - 11.5, heavy = k === m, c = heavy ? L.c : L.c2, O = poGon(8, 5.7, x, z0), U = poGon(8, 3.4, x, z0); s.ico(x, y, z0, 0.8, PO_C.red);
    poWalls(s, U, O, py - 2, py, c, poTile(PO.ZIGZAG, PO_TRIM.cream), 2.4, 4); poLid(s, U, py - 2, poDark(c, 0.5), true); poLedge(s, O, py, 0.25, 0.5, brass); poLid(s, O, py + 0.3, POP_LAWN); for (const [a, d] of poGon(4, 5.2, x, z0)) poBeam(s, [a, py + 0.4, d], [x, y - 0.3, z0], 0.22, brass);
    if (heavy) { popTree(s, x, py, z0, 9, PO_C.leaf, 1); poFine(s, () => { s.box(x + 2, py + 0.9, z0 + 3.4, 2.2, 0.2, 0.7, PO_C.kraft); popFolk(s, x - 2.6, py + 0.3, z0 + 3, PO_C.plum); }); } else { poFine(s, () => { for (let i = 0; i < 6; i++) s.ico(x + Math.cos(i) * 3.6, py + 0.8, z0 + Math.sin(i) * 3.6, 0.9, [PO_C.red, PO_C.saffron, PO_C.apricot][i % 3], 0.8, i); }); popTree(s, x, py, z0, 4.6, PO_C.apricot, 3); }
    for (let i = 0; i < 4; i++) popLamp(s, x + Math.cos(i * 1.57 + 0.4) * 5.9, py + 1.2, z0 + Math.sin(i * 1.57 + 0.4) * 5.9, 0.45);
    for (let i = 0; i < 6; i++) { const g = i * 1.05 + k, a = x + Math.cos(g) * 5.5, d = z0 + Math.sin(g) * 5.5, vine = () => s.skin([[a, py + 0.3, d], [a * 1.01, py - 1.6, d], [a, py - 2.8 - i % 3 * 1.2, d]], (j) => 0.7 - j * 0.28, () => (i % 2 ? PO_C.leaf : PO_C.green), 3); if (i % 2) vine(); else poFine(s, vine); }
  }
  // The ground under it: paths, and trees at the corners.
  poLid(s, poRect(3.4, 12.6, 0, L.door, 7), y0 + 0.04, 0xe0c898); poLid(s, poGon(12, 6.6, 0, z0), y0 + 0.06, 0xe0c898);
  for (const [x, z, h, c] of [[-13, -12.4, 7.4, PO_C.leaf], [13, -12.6, 6.2, PO_C.apricot], [13.4, 11, 6.6, PO_C.green], [-13.4, 11.4, 5.4, PO_C.leaf]]) popTree(s, x, y0, z, h, c, x);
  poFine(s, () => { for (let i = 0; i < 6; i++) poBush(s, -8 + i * 3.2, y0, -14, 1, i % 2 ? PO_C.green : PO_C.apricot); });
});
// The Boating Deck. The old town's pond was brought up a bucket at a time in 1912 by people who missed it. Its boats are folded from letters that
// came back.
const popPond = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, y0 = 1.3, n = 14, W = Array.from({ length: n }, (_, i) => { const g = Math.PI / 2 - i / n * 2 * Math.PI, q = 0.86 + L.M(30 + i) * 0.2; return [Math.cos(g) * 13.6 * q, Math.sin(g) * 10 * q - 4] as const; });
  popLawn(s, L, y0); poLid(s, poGrow(W, 0.9), y0 + 0.03, 0xe0c898); poLit(s, "own", () => poLid(s, W, y0 + 0.09, POP_WATER));
  // The bandstand on its island.
  const x = m * 3.4, z = -5, I = poGon(10, 6, x, z), S = poGon(8, 4.6, x, z), A = poGrow(S, 0.95); poBlock(s, I, poScale(I, 0.92), y0, y0 + 0.5, POP_LAWN, PO.BLANK, POP_LAWN); poBlock(s, S, S, y0 + 0.5, y0 + 1.7, L.c, poTile(PO.ZIGZAG, PO_TRIM.cream), 0xd8b080); for (const [a, d] of poScale(S, 0.9)) s.tubeSeg(a, y0 + 3.8, d, 0.24, 4.2, L.trim, 5);
  poWalls(s, A, A, y0 + 5.3, y0 + 6, L.trim, poTile(PO.STRIPE, PO_TRIM.red)); poBell(s, S, y0 + 5.9, 5.6, L.roof, 0.9); poLit(s, "lamp", () => s.ico(x, y0 + 5.1, z, 0.6, PO_C.lamp));
  poFine(s, () => { for (let i = 0; i < 4; i++) { const g = i * 1.4 + 0.5; popFolk(s, x + Math.cos(g) * 2.6, y0 + 1.7, z + Math.sin(g) * 2.6, PO_C.red); s.cone(x + Math.cos(g) * 3.2, y0 + 2.8, z + Math.sin(g) * 3.2, 0.42, 0.8, PO_C.brass, 6, 1.2, -g); } });
  // A humped bridge to it.
  const B = Array.from({ length: 7 }, (_, i) => [x, y0 + 0.4 + Math.sin(i / 6 * Math.PI) * 1.7, 0.4 + i * 1.2]); for (let i = 0; i < 6; i++) { const a = B[i], c = B[i + 1]; s.poly([[a[0] + 1.2, a[1], a[2]], [a[0] - 1.2, a[1], a[2]], [c[0] - 1.2, c[1], c[2]], [c[0] + 1.2, c[1], c[2]]], null, L.trim); poFine(s, () => { for (const k of [-1.2, 1.2]) poBeam(s, [x + k, a[1] + 0.45, a[2]], [x + k, c[1] + 0.45, c[2]], 0.6, L.c); }); }
  // A willow that leans over the water, and its friends.
  const wx = -m * 10.4, wz = -10.4, wt = wx + m * 2; s.skin([[wx, y0, wz], [wx + m * 0.5, y0 + 4, wz + 0.4], [wt, y0 + 7.6, wz + 1.4]], (i) => 0.9 - i * 0.22, () => 0x7a5a40, 6); s.ico(wt, y0 + 8.4, wz + 1.6, 4.2, 0x8fae52, 0.62); for (let i = 0; i < 10; i++) { const g = i / 5 * Math.PI, p = Math.cos(g), q = Math.sin(g), a = wt + p * 3.9, d = wz + 1.6 + q * 3.9; s.skin([[a, y0 + 8.8, d], [a + p * 0.9, y0 + 6, d + q * 0.9], [a + p, y0 + 2 + i % 3 * 0.8, d + q]], (j) => [1.3, 1, 0.12][j], () => (i % 2 ? 0x8fae52 : 0x7a9a44), 4); }
  for (let i = 0; i < n; i += 3) popLamp(s, W[i][0] * 1.08, y0 + 1.5, W[i][1] * 1.08, 0.5);
  popTree(s, m * 13.4, y0, -13, 6.4, PO_C.apricot, 2); popTree(s, m * 13.6, y0, 10.6, 7.2, PO_C.leaf, 4); popTree(s, -m * 13.4, y0, 11.4, 5.6, PO_C.green, 5);
  // Letters that came back, folded and afloat, and ducks with right of way.
  for (let i = 0; i < 4; i++) { const g = i * 1.5 + L.M(9) * 3; poAt(s, -m * 4.4 + Math.cos(g) * 4.6, y0 + 0.1, -4 + Math.sin(g) * 5, g, () => { const c = i === 1 ? PO_C.red : 0xfff6e0; for (const k of [1, -1]) { const Q = [[-1.7, 1, 0.1], [-0.9, 0, 0.5 * k], [0.9, 0, 0.5 * k], [1.7, 1, 0.1]], V = [[-0.7, 0.6, 0.1 * k], [0.7, 0.6, 0.1 * k], [0, 2.2, 0]]; s.poly(k > 0 ? Q : Q.reverse(), null, c); s.poly(k > 0 ? V : V.reverse(), null, poDark(c, 0.9)); } }); }
  poFine(s, () => { for (let i = 0; i < 4; i++) { const a = -m * (6.6 - i * 1.1), d = 1.6 + i * 0.4, k = i ? 0.6 : 1; s.ico(a, y0 + 0.4 * k, d, 0.6 * k, i ? PO_C.saffron : 0xfff6e0, 0.7); s.ico(a + m * 0.5 * k, y0 + k, d, 0.3 * k, i ? PO_C.saffron : PO_C.green); } for (let i = 0; i < 3; i++) { const a = m * (i * 8 - 9); s.box(a, y0 + 0.6, 11.6, 2.4, 0.2, 0.8, PO_C.kraft); s.box(a, y0 + 1.1, 12, 2.4, 0.8, 0.15, PO_C.kraft); } });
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
