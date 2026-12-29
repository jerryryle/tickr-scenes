// Overpost's homes: where people live in a city that grew upwards because its deeds were lost in the post (docs/histories/overpost.md).
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBand, poBeam, poBlock, poDark, poDisc, poFine, poGon, poGrow, poIcon, poLedge, poLid, poLit, poMix, poMove, poOn, poPanel, poPipe, poRect, poRound, poScale, poStar, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import { plPuff, plSlide, plSwing } from "../../../src/city-scifi/moving.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poBush, poEntrance, poEye, poFlag, poGable, poHip, poHoop, poLot, poParcel, poRiser, poRoundel, poShopRow, poTubTree } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

// ---- pieces that several homes share ----
const POH_HUES = [PO_C.red, PO_C.saffron, PO_C.teal, PO_C.cream, PO_C.apricot, PO_C.ink, PO_C.brick, PO_C.plum], POH_ROOFS = [PO_C.teal, PO_C.brick, PO_C.plum, PO_C.ink, PO_C.red], POH_WASH = [0xfff6e0, PO_C.red, 0xfff6e0, PO_C.saffron, PO_C.mint, 0xfff6e0, PO_C.apricot, PO_C.teal];
const POH_EARTH = 0x7a5238, POH_LAWN = 0x7fae4e, POH_WOOD = 0x9a6a42, POH_ROAD = 0x5a5866, POH_FLOOR = 0xcdb890;
const pohHue = (L: PoLot, k: number) => POH_HUES[Math.floor(L.M(k) * 7.99)];
// The same, but never the building's own tile.
const pohOther = (L: PoLot, k: number) => { const c = pohHue(L, k); return c === L.c ? (c === PO_C.cream ? PO_C.teal : PO_C.cream) : c; };
const pohRoof = (L: PoLot, k: number) => POH_ROOFS[Math.floor(L.M(k) * 4.99)];

// A **way** places a piece's own point (x right, y up, z out) in the lot, turned any way up: a house may lie on its side.
type PohWay = (x: number, y: number, z: number) => PoP3;
const pohWay = (o: PoP3, X: PoP3, Y: PoP3, Z: PoP3): PohWay => (x, y, z) => [o[0] + x * X[0] + y * Y[0] + z * Z[0], o[1] + x * X[1] + y * Y[1] + z * Z[1], o[2] + x * X[2] + y * Y[2] + z * Z[2]];
const pohStand = (x: number, y: number, z: number, yaw = 0): PohWay => { const c = Math.cos(yaw), q = Math.sin(yaw); return pohWay([x, y, z], [c, 0, -q], [0, 1, 0], [q, 0, c]); };
function pohFace(s: Batch, T: PohWay, P: readonly PoP3[], U: number, V: number, c: number, tile = -1, u0 = 0) {
  s.poly(P.map((p) => T(p[0], p[1], p[2])), P.length === 4 ? [[u0, 0], [u0 + U, 0], [u0 + U, V], [u0, V]] : [[u0, 0], [u0 + U, 0], [u0 + U / 2, V]], c, tile);
}
// A box whose foot is at y, without its underside.
function pohBox(s: Batch, T: PohWay, x: number, y: number, z: number, w: number, h: number, d: number, c: number, top = c) {
  const a = x - w / 2, b = x + w / 2, m = z - d / 2, n = z + d / 2, t = y + h;
  pohFace(s, T, [[a, y, n], [b, y, n], [b, t, n], [a, t, n]], 1, 1, c); pohFace(s, T, [[b, y, m], [a, y, m], [a, t, m], [b, t, m]], 1, 1, c);
  pohFace(s, T, [[b, y, n], [b, y, m], [b, t, m], [b, t, n]], 1, 1, c); pohFace(s, T, [[a, y, m], [a, y, n], [a, t, n], [a, t, m]], 1, 1, c); pohFace(s, T, [[a, t, n], [b, t, n], [b, t, m], [a, t, m]], 1, 1, top);
}
// A little house w wide and d deep, h to its eaves and rh more to its ridge, which runs along x. Its front door is in its front, z = d / 2. `n` is a
// number of its own, for its lights and its chimney's side. About 40 triangles.
function pohHouse(s: Batch, T: PohWay, w: number, d: number, h: number, rh: number, wall: number, roof: number, door: number, n: number, bay = PO_BAY) {
  const a = w / 2, b = d / 2, e = 0.55, g = a + 0.4, f = h - rh * e / b, r = h + rh, U = Math.max(1, Math.round(w / bay)), W = Math.max(1, Math.round(d / bay)), V = Math.max(1, Math.round(h / 3.4)), H = poTile(PO.HOME, wall === PO_C.cream ? PO_TRIM.brick : PO_TRIM.cream), u = n * 8, R = Math.round(w / PO_BAY), k = n % 2 ? 1 : -1;
  pohFace(s, T, [[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], U, V, wall, H, u); pohFace(s, T, [[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]], U, V, wall, H, u + 3);
  pohFace(s, T, [[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]], W, V, wall, H, u + 5); pohFace(s, T, [[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]], W, V, wall, H, u + 6);
  pohFace(s, T, [[a, h, b], [a, h, -b], [a, r, 0]], 2, 1, wall, PO.GLAZE); pohFace(s, T, [[-a, h, -b], [-a, h, b], [-a, r, 0]], 2, 1, wall, PO.GLAZE);
  for (const q of [1, -1]) { const P: PoP3[] = [[-g * q, f, (b + e) * q], [g * q, f, (b + e) * q], [g * q, r, 0], [-g * q, r, 0]]; pohFace(s, T, P, R, 2, roof, PO.SCALE); poFine(s, () => pohFace(s, T, [P[1], P[0], P[3], P[2]], 1, 1, poDark(roof, 0.45))); }
  poFine(s, () => { pohFace(s, T, [[-0.95, 0, b + 0.07], [0.95, 0, b + 0.07], [0.95, 2.75, b + 0.07], [-0.95, 2.75, b + 0.07]], 1, 1, PO_C.cream); pohFace(s, T, [[-0.65, 0, b + 0.12], [0.65, 0, b + 0.12], [0.65, 2.45, b + 0.12], [-0.65, 2.45, b + 0.12]], 1, 1, door); });
  pohBox(s, T, k * a * 0.55, h + rh * 0.25, -b * 0.3, 1.1, rh * 0.75 + 1.3, 1.1, PO_C.brick, PO_C.dark);
}
// A round window of one room, in panes. (The kit's disc shows a tile's four rooms, a quarter of each.)
function pohRound(s: Batch, x: number, y: number, r: number, c: number, n: number) { const P = Array.from({ length: 8 }, (_, i) => { const g = (i + 0.5) / 4 * Math.PI; return [x + Math.cos(g) * r, y + Math.sin(g) * r, 0.1]; }); s.poly(P, P.map((p) => [n + 0.5 + (p[0] - x) / r * 0.49, 0.55 + (p[1] - y) / r * 0.42]), c, poTile(PO.GRID, PO_TRIM.brass)); }
// A picket fence round a ring at y, with nothing in side `gate`.
function pohFence(s: Batch, R: PoRing, y: number, c: number = PO_C.cream, gate = -1, h = 1.05) {
  for (let i = 0; i < R.length; i++) {
    if (i === gate) continue;
    const p = R[i], q = R[(i + 1) % R.length], U = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2)), A = [p[0], y, p[1]], B = [q[0], y, q[1]], C = [q[0], y + h, q[1]], D = [p[0], y + h, p[1]], S = poTile(PO.STRIPE, PO_TRIM.green), uv = [[0, 0], [U, 0], [U, 1], [0, 1]];
    s.poly([A, B, C, D], uv, c, S); s.poly([B, A, D, C], uv, c, S);
  }
}
// A lawn on a lump of earth that somebody has lifted out whole: its top is at y.
function pohTurf(s: Batch, R: PoRing, y: number, deep: number, k = 0.8) { const F = poScale(R, k); poWalls(s, F, R, y - deep, y - 0.35, POH_EARTH, PO.BLANK); poWalls(s, R, R, y - 0.35, y, POH_LAWN, PO.LEAF); poLid(s, R, y, POH_LAWN); poLid(s, F, y - deep, poDark(POH_EARTH, 0.6), true); }
// A line of washing from a to b: n pieces of it, each seen from both sides, and big enough to read from the street.
function pohWash(s: Batch, a: PoP3, b: PoP3, n: number, k: number, size = 1) { poFine(s, () => pohHang(s, a, b, n, k, size)); }
function pohHang(s: Batch, a: PoP3, b: PoP3, n: number, k: number, size: number) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), sag = l * 0.07, ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l, at = (q: number): PoP3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - sag * 4 * q * (1 - q), a[2] + (b[2] - a[2]) * q];
  s.skin([a, at(0.33), at(0.67), b], () => 0.085, () => PO_C.cream, 3);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.8) / (n + 0.6)), j = (i * 3 + k) % 8, w = Math.min(l / (n + 0.6) * 0.42, (j % 3 === 0 ? 1.1 : 0.7) * size), h = (j % 3 === 0 ? 1.7 : j % 3 === 1 ? 2.3 : 1.3) * size, c = POH_WASH[j];
    const p = (u: number, v: number): PoP3 => [x + ux * u, y - v, z + uz * u], P = j % 3 === 1 ? [p(-w, h), p(w, h), p(w * 0.7, 0), p(-w * 0.7, 0)] : [p(-w, h), p(w, h), p(w, 0), p(-w, 0)];
    s.poly(P, null, c); s.poly([P[1], P[0], P[3], P[2]], null, poDark(c, 0.92));
  }
}
// The one window that is not like the others: somebody in every building has a lamp of another colour.
function pohOdd(s: Batch, x: number, y: number, c: number = 0x8fe8c0, w = 1.7, h = 2.1, o = 0.07) { poPanel(s, x, y - 0.25, w + 0.5, h + 0.5, PO_C.cream, -1, o); poLit(s, "own", () => poPanel(s, x, y, w, h, c, -1, o + 0.05)); }
const pohFlag = (s: Batch, x: number, y: number, z: number, h: number, yaw: number) => { poBeam(s, [x, y, z], [x, y + h, z], 0.25, PO_C.cream); poFine(s, () => poFlag(s, x, y, z, h, yaw)); };
// Letterboxes on a wall, one for each flat.
function pohBoxes(s: Batch, x: number, y: number, w: number, h: number, c: number) { poPanel(s, x, y, w, h, c, poTile(PO.SLOT, PO_TRIM.cream), 0.07, Math.max(1, Math.round(w / 2.4)), Math.max(1, Math.round(h / 2.4))); }
// A balcony with a parapet, and one with a box of flowers along it.
function pohLedge(s: Batch, x: number, y: number, w: number, out: number, c: number, bloom = 0) {
  s.boxOpen(5, x, y + 0.35, out / 2, w, 1.3, out, c); if (!bloom) return;
  poFine(s, () => { s.boxFaces(0b010100, x, y + 1.25, out - 0.39, w - 0.4, 0.7, 0.7, PO_C.leaf); for (const k of [-0.3, 0, 0.3]) s.boxFaces(0b010100, x + k * w, y + 1.4, out - 0.3, w * 0.14, 0.8, 0.8, bloom); });
}
// A lamp `w` across that shines after dark, and a string of n of them from a to b that hangs in the middle. Each home's idea is lit by its own.
function pohLamp(s: Batch, x: number, y: number, z: number, w = 0.8) { poLit(s, "dim", () => { s.skin([[x, y - w / 2, z], [x, y + w / 2, z]], (i) => w * (i ? 0.55 : 0.68), () => PO_C.lamp, 3); poFine(s, () => s.boxFaces(0b000100, x, y, z, w * 0.6, w, w * 0.6, PO_C.lamp)); }); }
function pohString(s: Batch, a: PoP3, b: PoP3, n: number, w = 0.7) { const sag = Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.1; for (let i = 0; i < n; i++) { const q = (i + 0.5) / n; pohLamp(s, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - sag * 4 * q * (1 - q), a[2] + (b[2] - a[2]) * q, w); } }
// Smoke from a chimney whose mouth is at (x, y, z).
function pohSmoke(s: Batch, x: number, y: number, z: number, phase: number) { for (const k of [0, 0.33, 0.67]) plPuff(s, [2.2, 6.5, 0], 7, () => s.ico(x, y + 0.6, z, 1.1, 0xfff6e0, 0.9, k * 5), (phase + k) % 1); }
// The ground floor that most of them stand on, with the delivery entrance, letterboxes beside it and a ledge round it.
function pohFoot(s: Batch, L: PoLot, R: PoRing, y: number, c: number, door: number, roof = POH_FLOOR) {
  const n = R.length > 4 ? 2 : 1;
  poWalls(s, R, R, 0, y, c, poTile(PO.ARCH, PO_TRIM.cream), 3.4, 4.4, R.map((_, i) => i).filter((i) => i)); poWalls(s, R, R, 0, y, c, n === 2 && L.w > 20 ? poTile(PO.ARCH, PO_TRIM.cream) : PO.GLAZE, n === 2 && L.w > 20 ? 3.4 : PO_BAY, n === 2 && L.w > 20 ? 4.4 : PO_FLOOR, [0]); poLid(s, R, y, roof); poLedge(s, R, y - 0.35, 0.6, 0.7, L.trim);
  poFine(s, () => poOn(s, R, 0, 0, 0, () => { poEntrance(s, L.door, 0, c, L.trim, door); if (n === 2 && L.w > 20) poShopRow(s, -L.w / 2 + 2.6, L.w / 2 - 2.6, 0, L.door, (i) => (i * 5 + Math.floor(L.M(2) * 13)) % 14, L.c2, door); else for (const k of [-1, 1]) pohBoxes(s, L.door + k * 4.4, 0.9, 2.6, 2.6, c); }));
}
// A front door in the sky with a landing `step` m deep for a ship to deliver to.
function pohSky(s: Batch, x: number, y: number, c: number, door: number, step = 3) { s.box(x, y - 0.3, step / 2, 5.4, 0.6, step, PO_C.cream); poFine(s, () => poEntrance(s, x, y, c, PO_C.cream, door, 0)); }

// ---- small lots ----
// Next Door, Upstairs: when the Doorstep Order came, these neighbours each lifted house, garden and fence on top of the last one.
const pohStack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, n = Math.max(3, Math.round((L.h - y0) / 8.6)), step = (L.h - y0) / n, side = L.M(1) < 0.5 ? 1 : -1;
  pohFoot(s, L, poRect(15, L.d, 1.2), y0, L.c, L.c2);
  for (let i = 0; i < n; i++) {
    const y = y0 + 1.5 + i * step, k = (i % 2 ? 1 : -1) * side, tall = step > 8.8 && i % 3 === 1, w = 13.4 - (i % 3) * 1.1, d = 13.6 - (i % 2) * 1.4, x = i ? k * (1 + L.M(20 + i) * 0.7) : 0, z = i ? (L.M(30 + i) - 0.5) * 1.6 : 0, R = poRect(w, d, 0, x, z), h = tall ? 5.2 : 3.3, rh = step - 1.4 - h, wall = POH_HUES[(i * 3 + Math.floor(L.M(4) * 8)) % 8], hw = 8.2 + L.M(40 + i) * 1.2, turn = i % 3 === 2 ? Math.PI / 2 : 0;
    pohTurf(s, R, y, 1.4, 0.72); pohFence(s, poGrow(R, -0.15), y, PO_C.cream);
    pohHouse(s, pohStand(x - k * 1.6, y, z - 0.8, turn), hw, turn ? 8.4 : 7.4, h, rh, wall, POH_ROOFS[(i * 2 + Math.floor(L.M(5) * 5)) % 5], POH_HUES[(i * 3 + 2) % 8], i + Math.floor(L.M(6) * 9));
    const tx = x + k * (w / 2 - 1.7);
    if (i % 2 === 0) { poBeam(s, [tx, y, z + 2], [tx, y + 2.6, z + 2], 0.35, POH_WOOD); s.ico(tx, y + 3.6, z + 2, 1.9, PO_C.leaf, 1.1, i); } else pohWash(s, [tx, y + 2.9, z + d / 2 - 0.4], [tx, y + 2.9, z - d / 2 + 0.4], 4, i, 0.9);
    if (i < n - 1) for (const q of [-1, 1]) { const nx = (i % 2 ? -1 : 1) * side * 1.8; poBeam(s, [x + q * (w / 2 - 0.7), y, z - d / 2 + 0.7], [nx + q * 4.6, y + step - 1.3, z - 3.6], 0.4, POH_WOOD); }
    pohLamp(s, x - k * (w / 2 - 0.6), y + 1.4, z + d / 2 - 0.5, 0.9); if (i === n - 1) pohSmoke(s, x - k * 1.6, y + h + rh + 1.6, z - 1.6, L.M(7));
    if (i === 1) poAt(s, x - k * 1.6, y, z - 0.8, turn, () => poAt(s, 0, 0, (turn ? 8.4 : 7.4) / 2, 0, () => pohOdd(s, hw * 0.32, 1)));
  }
});
// The First Doorstep (a landmark): one house that has moved its front door up a floor every year since 1903, and thrown none of the old ones away.
const pohFirst = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.4, F = 5, W = 9.6, D = 10.4, n = Math.floor((L.h - y0 - 5) / F), y1 = y0 + n * F + 1.2, R = poRect(W, D), m = L.M(1) < 0.5 ? 1 : -1, wall = L.c === PO_C.cream ? PO_C.apricot : L.c, paint = poTile(PO.HOME, wall === PO_C.saffron ? PO_TRIM.brick : PO_TRIM.cream);
  pohFoot(s, L, poRect(L.w, L.d, 1.2), y0, PO_C.brick, PO_C.red);
  // (The lowest third is the old brick, with its doors walled up.)
  const q = y0 + Math.floor(n * 0.34) * F; poWalls(s, R, R, y0, q, PO_C.brick, poTile(PO.WALLED, PO_TRIM.stone), PO_BAY, F, [1, 3]); poWalls(s, R, R, y0, q, PO_C.brick, PO.BRICK, PO_BAY, F, [0, 2]);
  poWalls(s, R, R, q, y1, wall, paint, PO_BAY, PO_FLOOR, [1, 3]); poWalls(s, R, R, q, y1, wall, PO.GLAZE, PO_BAY, PO_FLOOR, [0, 2]); poLedge(s, R, q - 0.2, 0.25, 0.5, L.trim);
  poGable(s, 0, 0, W, D, y1, 7.6, L.roof, wall, true, 1.3);
  for (const [i, yaw] of [[0, 0], [1, Math.PI]]) poAt(s, 0, 0, 0, yaw, () => poAt(s, 0, 0, D / 2, 0, () => {
    for (let j = 0; j < n; j++) {
      const k = (j + i) % 2 ? 1 : -1, y = y0 + j * F, x = k * 2.7, c = [PO_C.red, PO_C.teal, PO_C.saffron, PO_C.plum, PO_C.cream, PO_C.apricot, PO_C.ink][(j * 3 + i + Math.floor(L.M(3) * 7)) % 7];
      if (j) { s.boxFaces(0b010111, k * 4.6, y - 0.35, 1.3, 7.4, 0.7, 2.6, L.trim); poFine(s, () => s.boxFaces(0b101000, k * 4.6, y - 0.35, 1.3, 7.4, 0.7, 2.6, L.trim)); }
      poPanel(s, x, y, 3.2, 4, c === PO_C.cream ? PO_C.brick : PO_C.cream, -1, 0.07); poPanel(s, x, y, 2.4, 3.5, c, poTile(PO.FLAP, PO_TRIM.cream), 0.13); pohLamp(s, k * 7.8, y + (j ? 0.45 : 2.8), 2.1, 0.9);
      // (Its porch, which is a roof of its own that points out over the step.)
      s.poly([[x - 2.1, y + 3.7, 2.4], [x, y + 4.7, 2.4], [x, y + 4.7, 0], [x - 2.1, y + 3.7, 0]], null, L.roof); s.poly([[x, y + 4.7, 2.4], [x + 2.1, y + 3.7, 2.4], [x + 2.1, y + 3.7, 0], [x, y + 4.7, 0]], null, L.roof); s.poly([[x - 2.1, y + 3.7, 2.4], [x + 2.1, y + 3.7, 2.4], [x, y + 4.7, 2.4]], null, c);
      if (j < n - 1) s.skin([[x + k * 0.6, y + 0.1, 1.9], [-x - k * 0.2, y + F - 0.3, 1.9]], () => 0.5, () => L.trim, 3);
      if (j % 3 === 1) poFine(s, () => poBush(s, k * 7.4, y, 1.5, 0.8));
    }
    poDisc(s, 0, y1 + 2.2, 1.7, L.trim, -1, 0.04, 8); poFine(s, () => poEye(s, 0, y1 + 2.2, 1.5, L.trim));
  }));
  // (Its chimney has climbed with it, a bend for every change of mind.)
  const cx = m * (W / 2 + 0.8), wob = (k: number) => (L.M(50 + k) - 0.5) * 1.2; s.skin([[cx, y0, -2], [cx + wob(0), y0 + (y1 - y0) * 0.4, -2], [cx - wob(1), y0 + (y1 - y0) * 0.75, -2], [cx, y1 + 7, -2], [cx + m * 0.9, y1 + 11, -2]], (i) => 1.75 - i * 0.16, () => PO_C.brick, 4);
  s.box(cx + m * 0.9, y1 + 11, -2, 2.6, 0.7, 2.6, L.trim); s.cyl(cx + m * 0.9, y1 + 12, -2, 0.55, 1.4, PO_C.apricot, 6); pohSmoke(s, cx + m * 0.9, y1 + 12.8, -2, L.M(7));
  poAt(s, -m * W / 2, 0, 0, -m * Math.PI / 2, () => { pohOdd(s, 0, q + 4); pohSky(s, 0, y0 + Math.round(n * 0.68) * F, wall, PO_C.teal, 2.8); });
  pohFlag(s, 0, y1 + 7.4, D / 2, 4.5, 0.4);
});
// The Forwarding Address: a boarding house whose rooms are posted on when their lodgers move, so some of its places are always empty.
const pohPosted = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, H = 5.4, P = 7.4, n = Math.floor((L.h - y0 - 2) / P), top = y0 + n * P + 2, C = poGon(8, 2.7), R = (w: number, z: number, d: number) => poRect(w, d, 0, 0, z);
  pohFoot(s, L, poRect(L.w, L.d, 1.2), y0, L.c, L.c2); poBlock(s, C, C, y0, top, PO_C.cream, poTile(PO.GRID, PO_TRIM.teal), L.trim, 2.2, 2.4);
  let last = -1;
  for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) {
    const y = y0 + 0.9 + i * P + (q % 2) * 3.2, r = L.M(20 + i * 4 + q), full = r > 0.36, c = POH_HUES[(i * 3 + q * 5 + Math.floor(r * 3)) % 8];
    if (y + H > top + 3) continue;
    poAt(s, 0, y, 0, q * Math.PI / 2, () => {
      // (The cradle: two arms, and a lip that a room is hooked over.)
      const arms = () => { for (const k of [-1, 1]) poBeam(s, [k * 1.6, -0.3, 1.8], [k * 1.6, -0.3, 7.4], 0.5, PO_C.iron); }; if (full) poFine(s, arms); else arms(); poFine(s, () => s.boxOpen(5, 0, -0.15, 7.4, 4.4, 0.8, 0.4, PO_C.brass));
      if (!full) { if (last < 0) last = q; poPanel(s, 0, 0, 3, 3.6, PO_C.dark, poTile(PO.POSTMARK, PO_TRIM.red), 2.62); return; }
      const w = 5.1 + r * 0.7, d = 4.8 + (r * 7 % 1) * 1.2; poBlock(s, R(w, 2.4 + d / 2, d), R(w, 2.4 + d / 2, d), 0, H - 1, c, poTile(PO.HOME, c === PO_C.cream ? PO_TRIM.brick : PO_TRIM.cream), poDark(c, 0.8), 2.4, 4.4); poLid(s, R(w, 2.4 + d / 2, d), 0, poDark(c, 0.5), true);
      poAt(s, 0, 0, 2.4 + d, 0, () => { if ((i + q) % 3 === 0) { poPanel(s, 0, 0.6, 2.9, 3.2, PO_C.cream, -1, 0.06); poIcon(s, (["letter", "bed", "cup", "moon"] as const)[(i + q) % 4], 0, 0.9, 2.5, poDark(c === PO_C.cream ? PO_C.red : c, 0.9), 0, 0.1); } else if ((i + q) % 3 === 1 && y > 14 && q % 2 === 0) pohLedge(s, 0, 0, w - 1, 1.3, L.trim); });
      poFine(s, () => s.boxOpen(3, 0, H - 0.75, 2.4 + d / 2, w * 0.42, 0.5, d * 0.5, L.trim)); if (q % 2 === 0) pohLamp(s, w / 2 - 0.5, 3.6, 2.7 + d, 0.8);
    });
  }
  // The crane on its roof, which reaches out over the street and not over the neighbours, with somebody's room on its way to another address.
  const yaw = (L.M(9) - 0.5) * 0.4 - Math.PI / 2; poHip(s, C, top, 2, 0.4, L.roof, 0.7);
  poAt(s, 0, top + 8.4, 0, yaw, () => {
    poBeam(s, [0, -6.8, 0], [0, 5, 0], 0.9, PO_C.brick); poBeam(s, [-4, 4.4, 0], [8.9, 5.6, 0], 0.6, PO_C.brick); poBeam(s, [0, 8, 0], [8.4, 5.6, 0], 0.22, PO_C.iron); poBeam(s, [0, 8, 0], [-4, 4.4, 0], 0.22, PO_C.iron); poBeam(s, [0, 5, 0], [0, 8, 0], 0.5, PO_C.brick); s.box(-4, 3.8, 0, 2, 2, 1.8, PO_C.iron);
    plSwing(s, [8.2, 5.5, 0], "z", 0.07, 6, () => {
      poBeam(s, [8.2, 5.5, 0], [8.2, 1.2, 0], 0.16, PO_C.dark); for (const k of [-1, 1]) poBeam(s, [8.2, 1.6, 0], [8.2 + k * 2.2, -0.6, 0], 0.14, PO_C.dark);
      s.box(8.2, -2.8, 0, 5.2, 4.4, 5.4, PO_C.saffron); for (const f of [0, Math.PI]) poAt(s, 8.2, -3, 0, f, () => poAt(s, 0, 0, 2.7, 0, () => { poPanel(s, -0.7, -1.4, 3, 1.9, PO_C.cream, -1, 0.1); poPanel(s, -1, -0.3, 1.8, 0.28, PO_C.ink, -1, 0.14); poPanel(s, -1.2, -0.9, 1.4, 0.28, PO_C.ink, -1, 0.14); poLit(s, "lamp", () => poPanel(s, 1.5, 0.2, 1.4, 1.6, PO_C.teal, -1, 0.1)); }));
    }, L.M(8));
  });
});
// The Pigeons' Rest: the last letter pigeons were pensioned off in 1881 with a loft for life, and let out the rooms they did not need.
const pohDove = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, W = 15.4, D = 13, y2 = Math.round(L.h * 0.5), y3 = L.h - 5, P = poRect(6, 6, 1.2), Q = poRect(W, D), m = L.M(1) < 0.5 ? 1 : -1;
  pohFoot(s, L, poRect(L.w, L.d, 1.2), y0, L.c2, L.c);
  poWalls(s, P, P, y0, y2, L.trim, poTile(PO.PORT, PO_TRIM.teal), 3, 3.6); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poBeam(s, [x * 2.4, y2 - 8, z * 2.4], [x * 6.4, y2 - 0.2, z * 5.2], 0.9, POH_WOOD);
  poLid(s, Q, y2, poDark(POH_WOOD, 0.7), true); poWalls(s, Q, Q, y2, y3, L.c, PO.GLAZE); poLedge(s, Q, y2 - 0.5, 0.7, 1, L.trim); poGable(s, 0, 0, W, D, y3, 8.4, L.roof, L.c, true, 1.5);
  const rows = Math.max(2, Math.floor((y3 - y2) / 5.4)), gap = (y3 - y2) / rows;
  const bird = (x: number, y: number, z: number, k: number, c: number) => { s.ico(x, y + 1, z, 1.15, c, 0.85, k); s.ico(x + k * 0.75, y + 2, z, 0.62, poMix(c, PO_C.teal, 0.35)); poFine(s, () => s.box(x - k * 1.3, y + 1.1, z, 1.3, 0.35, 0.8, poDark(c, 0.75))); poFine(s, () => s.box(x + k * 1.45, y + 1.95, z, 0.5, 0.24, 0.3, PO_C.saffron)); };
  for (const [i, yaw] of [[0, 0], [1, Math.PI / 2], [2, Math.PI], [3, -Math.PI / 2]]) poAt(s, 0, 0, 0, yaw, () => poAt(s, 0, 0, (i % 2 ? W : D) / 2, 0, () => {
    const nx = i % 2 ? 2 : 3, w = i % 2 ? D : W;
    for (let r = 0; r < rows; r++) for (let q = 0; q < nx; q++) {
      const x = ((q + 0.5) / nx - 0.5) * (w - 1), y = y2 + (r + 0.55) * gap;
      if (i === 0 && r === 0 && q === 1) { pohSky(s, x, y2 + 0.4, L.c, L.c2, 3.6); continue; }
      poDisc(s, x, y, 1.85, L.trim, -1, 0.06, 8); pohRound(s, x, y, 1.45, L.c, q * 7 + r * 3 + i); poFine(s, () => poBeam(s, [x, y - 2, 0], [x, y - 2, 2.2], 0.45, POH_WOOD));
      if ((r * 5 + q * 3 + i) % 11 === 4 && i !== 0) bird(x, y - 1.9, 1.7, q ? 1 : -1, 0xe8e0d8);
    }
    if (i % 2 === 0) { poLit(s, "lamp", () => poDisc(s, 0, y3 + 2.6, 1.9, PO_C.lamp, -1, 0.1, 10)); poFine(s, () => { poHoop(s, 0, y3 + 2.6, 1.9, 0.5, 0.5, L.trim, 10); }); poPanel(s, 0, y3 + 0.7, 0.5, 3.8, L.trim, -1, 0.3); poPanel(s, 0, y3 + 2.35, 3.8, 0.5, L.trim, -1, 0.3); if (i === 0) bird(m * 5, y2 + 0.55 * gap - 1.6, 1.8, -m, 0xe8e0d8); }
  }));
  bird(0, y3 + 8.3, D / 2 - 1, m, 0xe8e0d8); bird(0, y3 + 8.3, D / 2 - 5, -m, 0xc8c0c8); poAt(s, 0, y0 + 8, 3, 0, () => pohOdd(s, 0, 0));
  pohWash(s, [-m * 3, y0 + 9, 2], [-m * 7, y0 + 4, 6], 3, 2); poTubTree(s, -m * 6, y0, 5.5, 4.4, PO_C.red);
});
// This Way Up: the plans came back from the copyist marked with an arrow, and the builders did as the arrow said.
const pohUpside = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.4, top = L.h, W = 14.6, D = 12.6, rh = 7.4, h = top - 1.4 - rh - y0 + 0.8, m = L.M(1) < 0.5 ? 1 : -1, wall = L.c;
  pohFoot(s, L, poRect(L.w, L.d, 1.2), y0, L.c2, L.c);
  // (The house as it was drawn, turned over: its ridge runs in from the street, so its gable shows.)
  const V = pohWay([0, top - 1.4, 0], [0, 0, 1], [0, -1, 0], [1, 0, 0]); pohHouse(s, V, D, W, h, rh, wall, L.roof, L.c2, 4 + Math.floor(L.M(2) * 5), 4.2);
  for (const k of [-1, 1]) for (const z of [-4, 4]) poBeam(s, [k * 5.6, y0, z], [k * 4.4, y0 + 4.6, z], 0.7, POH_WOOD);
  // Its front wall's door and windows, the wrong way up, and the arrow.
  for (const k of [1, -1]) { const X = pohWay([0, top - 1.4, k * (D / 2 + 0.06)], [-k, 0, 0], [0, -1, 0], [0, 0, k]); pohFace(s, X, [[-2, 0, 0], [2, 0, 0], [2, 5, 0], [-2, 5, 0]], 1, 1, PO_C.cream); pohFace(s, X, [[-1.4, 0, 0.06], [1.4, 0, 0.06], [1.4, 4.4, 0.06], [-1.4, 4.4, 0.06]], 2, 2, L.c2, poTile(PO.FLAP, PO_TRIM.cream));
    pohFace(s, X, [[-3, 5.1, 1.6], [3, 5.1, 1.6], [3, 6.6, 0], [-3, 6.6, 0]], 1, 1, L.roof); pohFace(s, X, [[3, 5.1, 1.6], [-3, 5.1, 1.6], [-3, 6.6, 0], [3, 6.6, 0]], 1, 1, L.roof); }
  for (const k of [0, 1]) poAt(s, 0, 0, 0, k * Math.PI, () => { for (const q of [-1, 1]) pohLamp(s, q * 2.7, top - 6.2, D / 2 + 0.6, 0.9); poLit(s, "own", () => poAt(s, 0, y0 + 3.6, D / 2, 0, () => poStar(s, 0, 0, [[-0.45, -1.6], [0.45, -1.6], [0.45, 0.5], [1.4, 0.5], [0, 2.1], [-1.4, 0.5], [-0.45, 0.5]], PO_C.lamp, 0.12))); });
  // The garden it stands under, right way up, where the ships come.
  const R = poRect(16.6, 15); pohTurf(s, R, top, 1.4, 0.94); pohFence(s, poGrow(R, -0.2), top); s.box(m * 4.6, top + 0.06, 4, 2.2, 0.12, 7, 0xe8d0a0);
  pohHouse(s, pohStand(-m * 4.6, top, -3.6, m * 0.2), 5.4, 4.6, 2.8, 2.2, pohOther(L, 7), pohRoof(L, 8), PO_C.red, 3); poBeam(s, [m * 4.6, top, -3.6], [m * 4.6, top + 3.4, -3.6], 0.5, POH_WOOD); s.ico(m * 4.6, top + 4.9, -3.6, 2.7, PO_C.leaf, 1.05, 1); pohWash(s, [m * 4.6, top + 3, -3.4], [-m * 7, top + 3, 5.6], 4, 3); poBeam(s, [-m * 7, top, 5.6], [-m * 7, top + 3.2, 5.6], 0.25, PO_C.cream);
  // (Its chimneys hang down, and one has been made into a prop.)
  s.box(m * 6, y0 + 1.6, -2, 1.7, 3.2, 1.7, PO_C.brick);
  poAt(s, 0, 0, D / 2, 0, () => pohOdd(s, m * 5.2, top - 9));
});

// ---- slabs ----
// Half Each: two heirs could not prove whose house it was without its deeds, so it was sawn down the middle, and each half went up as it pleased.
const pohHalf = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, D = 13.6, W = 12.6, gap = 1.7, fl = L.floors > 14 ? 4 : 3, e = fl * F, rh = 8.6, hi = L.h - rh - e, drop = Math.min(hi - y0 - 2, (2.6 + L.M(2) * 1.4) * F), wall = L.c, tile = poTile(PO.SASH, wall === PO_C.cream || wall === PO_C.saffron ? PO_TRIM.brick : PO_TRIM.cream);
  pohFoot(s, L, poRect(L.w, L.d, 1.4), y0, L.c2, L.c);
  for (const k of [-1, 1]) {
    // (`k` is the way the half lies from the saw cut. The front of a half that lies left is the back of one that lies right, turned round.)
    const y = k === m ? hi : hi - drop, x = k * (gap + W / 2), P = poRect(8.4, 9.4, 1.4, x), c = k === m ? PO_C.cream : pohOther(L, 5) === PO_C.cream ? PO_C.teal : pohOther(L, 5);
    if (y > y0 + 1) { poWalls(s, P, P, y0, y, c, poTile(PO.PORT, c === PO_C.cream ? PO_TRIM.teal : PO_TRIM.cream), 4.2); poWalls(s, P, poRect(W, D, 1.4, x), y - 2.6, y, POH_WOOD, PO.BLANK); }
    const a = k * gap, o = k * (gap + W), top = y + e, U = 4, Q: [number, number][] = [[o, y], [a, y], [a, top + rh], [o, top]], uv = (p: readonly number[]) => [Math.abs(p[0] - a) / W * U + 20, (p[1] - y) / F];
    poLid(s, poRect(W + 0.8, D + 0.8, 0, x), y + 0.05, poDark(POH_WOOD, 0.6), true); poLedge(s, poRect(W, D, 0, x), y, 0.5, 0.7, L.trim);
    for (const z of [1, -1]) {
      const face = (E: [number, number][], T: number) => { const R = k * z < 0 ? E : [...E].reverse(); s.poly(R.map((p) => [p[0], p[1], z * D / 2]), R.map(uv), wall, T); };
      face([Q[0], Q[1], [a, top], Q[3]], tile); face([[a, top], Q[2], Q[3]], PO.GLAZE);
      // Half a front door on each, and half a round window under the ridge.
      poAt(s, 0, y, 0, z > 0 ? 0 : Math.PI, () => { const f = z * k; poPanel(s, f * (gap + 0.9), 0.7, 1.8, 3.6, PO_C.cream, -1, D / 2 + 0.06); poPanel(s, f * (gap + 0.65), 0.7, 1.3, 3.1, L.c2 === PO_C.cream ? PO_C.red : L.c2, -1, D / 2 + 0.12); s.box(f * (gap + 1.2), 0.45, D / 2 + 0.9, 2.4, 0.5, 1.8, L.trim); const H = Array.from({ length: 7 }, (_, i) => { const g = i / 6 * Math.PI - Math.PI / 2; return [f * (gap + Math.cos(g) * 1.9), e + 3 + Math.sin(g) * 1.9, D / 2 + 0.1]; }); poLit(s, "lamp", () => s.poly(f > 0 ? H : H.reverse(), null, PO_C.lamp)); });
    }
    // The outer wall and the roof's half.
    const n = (p: number[][], U2: number, V2: number, c2: number, T: number) => { const R = k > 0 ? p : [p[1], p[0], p[3], p[2]]; s.poly(R, [[0, 0], [U2, 0], [U2, V2], [0, V2]], c2, T); }, z = D / 2, g = z + 0.9;
    n([[o, y, z], [o, y, -z], [o, top, -z], [o, top, z]], 4, fl, wall, tile);
    const over = 1, dy = rh * over / W, r = [[o + k * over, top - dy + 0.2, g], [o + k * over, top - dy + 0.2, -g], [a, top + rh + 0.2, -g], [a, top + rh + 0.2, g]]; n(r, 7, 5, L.roof, PO.SCALE); n([r[1], r[0], r[3], r[2]], 1, 1, poDark(L.roof, 0.45), PO.BLANK);
    // The saw cut: every room as it was, with its own paper and its lamp still on.
    poAt(s, a, y, 0, -k * Math.PI / 2, () => {
      const papers = [PO_C.saffron, PO_C.mint, PO_C.apricot, 0xd98a86, PO_C.teal, 0xf4e2b0];
      s.poly([[-z, 0, 0], [z, 0, 0], [z, e, 0], [-z, e, 0]], null, L.trim); s.poly([[-z, e, 0], [z, e, 0], [z, e + rh, 0], [-z, e + rh, 0]], null, L.trim);
      for (let j = 0; j <= fl + 1; j++) for (const q of [-1, 1]) {
        const i = j * 2 + (q > 0 ? 1 : 0) + (k > 0 ? 3 : 0), c2 = papers[(i * 5 + Math.floor(L.M(6) * 6)) % 6], u = q * z / 2, w = z - 0.7, on = (i * 7 + Math.floor(L.M(7) * 5)) % 5 !== 0; if (on) poLit(s, "dim", () => poPanel(s, u, j * F + 0.35, w, F - 0.7, c2, -1, 0.08)); else poPanel(s, u, j * F + 0.35, w, F - 0.7, poDark(c2, 0.92), -1, 0.05);
        poFine(s, () => { const h = i % 4; if (h === 0) { s.box(u, j * F + 0.95, 0.2, 3, 0.8, 0.3, PO_C.brick); s.box(u - 1.3, j * F + 1.5, 0.2, 0.4, 1.5, 0.3, PO_C.brick); } else if (h === 1) { s.box(u + 1, j * F + 1.2, 0.2, 1.4, 1.7, 0.3, PO_C.plum); } else if (h === 2) { s.box(u, j * F + 1, 0.2, 2, 0.25, 0.3, POH_WOOD); s.box(u, j * F + 0.7, 0.2, 0.3, 0.7, 0.3, POH_WOOD); } else poPanel(s, u, j * F + 1.6, 1.5, 1.1, PO_C.ink, -1, 0.12); });
      }
      // (Half of the chimney.)
      s.box(z * 0.45, e + rh + 0.6, -0.85, 2, 5, 1.6, PO_C.brick, 0); s.box(z * 0.45, e + rh + 3.2, -0.8, 2.6, 0.6, 2, L.trim);
    });
    if (k === m) pohSmoke(s, a + k * 0.8, top + rh + 3.6, k * z * 0.45, L.M(8));
    if (y > y0 + 12) poAt(s, x, y0 + Math.round((y - y0) * 0.5 / F) * F, 4.7, 0, () => pohSky(s, 0, 0, c, PO_C.red, 3));
  }
  // They still share a washing line, and one tree each.
  pohWash(s, [m * (gap + 0.4), hi - 1, 3], [-m * (gap + W * 0.55), hi - drop + e + rh * 0.5, 3], 3, 2, 1); for (const k of [-1, 1]) { poTubTree(s, k * 14, y0, 5.6, 4.6, PO_C.red); }
  poAt(s, -m * (gap + W / 2 + 3), hi - drop, D / 2, 0, () => pohOdd(s, 0, F + 0.8));
});
// Vertical Avenue: the street refused to lose its houses, its lamps or its hedges when it had to go up, so it went up whole, over the top and down again.
const pohLoop = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, A = 8.2, D = 14.6, z1 = D / 2, yT = L.h - A - 2, len = yT - y0, arc = Math.PI * A, all = 2 * len + arc, N = 8, m = L.M(1) < 0.5 ? 1 : -1;
  pohFoot(s, L, poRect(L.w, L.d, 1.4), y0, L.c, L.c2);
  // The way that a thing stands on the street, `at` m along it.
  const way = (at: number, z: number, turn: number): PohWay => {
    const g = at < len ? 0 : at > len + arc ? Math.PI : (at - len) / A, ox = Math.cos(g) * A, oy = at < len ? y0 + at : at > len + arc ? yT - (at - len - arc) : yT + Math.sin(g) * A, X: PoP3 = [-Math.sin(g), Math.cos(g), 0], Y: PoP3 = [Math.cos(g), Math.sin(g), 0], Z: PoP3 = [0, 0, 1];
    // (X runs on along the street, Y out from the wall, and Z is their cross product's other way round, so X is turned back.)
    const B: PoP3 = [-X[0], -X[1], 0]; return pohWay([ox, oy, z], turn ? [X[0], X[1], 0] : B, Y, turn ? [0, 0, -1] : Z);
  };
  // Its two faces, with flats behind them, and the street itself.
  const edge: [number, number][] = [[A, y0], [A, yT]]; for (let i = 1; i < N; i++) edge.push([Math.cos(i / N * Math.PI) * A, yT + Math.sin(i / N * Math.PI) * A]); edge.push([-A, yT], [-A, y0]);
  const uv = (p: readonly number[]) => [p[0] / 4.1 + 30, (p[1] - y0) / PO_FLOOR], W = poTile(PO.SASH, PO_TRIM.cream), low = [edge[0], edge[1], edge[edge.length - 2], edge[edge.length - 1]], high = edge.slice(1, -1);
  for (const k of [1, -1]) for (const [E, q] of [[low, W], [high, PO.GLAZE]] as const) { const P = k > 0 ? E : [...E].reverse(); s.poly(P.map((p) => [p[0], p[1], k * z1]), P.map(uv), L.c, q); }
  for (let i = 0; i + 1 < edge.length; i++) {
    const p = edge[i], q = edge[i + 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), strip = (za: number, zb: number, c: number, o: number, tile = -1) => { const nx = (q[1] - p[1]) / l * o, ny = (p[0] - q[0]) / l * o; s.poly([[p[0] + nx, p[1] + ny, zb], [p[0] + nx, p[1] + ny, za], [q[0] + nx, q[1] + ny, za], [q[0] + nx, q[1] + ny, zb]], [[0, 0], [1, 0], [1, l / 3], [0, l / 3]], c, tile); };
    strip(-z1, z1, POH_LAWN, 0, PO.LEAF); strip(-2.3, 2.3, 0xe8d8b8, 0.06); strip(-1.6, 1.6, POH_ROAD, 0.12);
    for (const k of [1, -1]) poBeam(s, [p[0], p[1], k * z1], [q[0], q[1], k * z1], 0.8, L.trim);
  }
  for (let q = 2.5; q < all - 1; q += 4.4) { const T = way(q, 0, 0); poFine(s, () => pohFace(s, T, [[-0.9, 0.18, 0.22], [0.9, 0.18, 0.22], [0.9, 0.18, -0.22], [-0.9, 0.18, -0.22]], 1, 1, PO_C.cream)); }
  // Its houses, both sides of the road, and between them lamps and trees.
  const n = Math.round((all - 4) / 10), pitch = (all - 4) / n;
  for (let i = 0; i < n; i++) for (const k of [1, -1]) {
    const at = 2 + (i + 0.5) * pitch, r = L.M(20 + i * 2 + (k > 0 ? 1 : 0)), z = k * 4.7;
    if (r < 0.09) { const T = way(at, z, k > 0 ? 1 : 0); for (const x of [-2, 1.6]) { const p = T(x, 1.6, 0); s.ico(p[0], p[1], p[2], 1.8, PO_C.leaf, 1, i); } continue; }
    pohHouse(s, way(at, z, k > 0 ? 1 : 0), 5.8 + r, 4.6, r > 0.66 ? 3.9 : 3, 2.3, POH_HUES[(i * 3 + (k > 0 ? 0 : 4) + Math.floor(L.M(4) * 8)) % 8], POH_ROOFS[(i * 2 + (k > 0 ? 0 : 1)) % 5], POH_HUES[(i + 3) % 8], i * 2 + (k > 0 ? 1 : 0));
    if (i < n - 1) { const T = way(at + pitch / 2, k * 2.6, 0), p = T(0, 0, 0), q = T(0, 4.2, 0), e = T(0, 4.2, -k * 1.2); if ((i + (k > 0 ? 1 : 0)) % 2) { poFine(s, () => poBeam(s, p, q, 0.3, PO_C.iron)); pohLamp(s, e[0], e[1], e[2], 1.1); } else { const c = way(at + pitch / 2, k * 5.4, 0)(0, 1.2, 0); poFine(s, () => s.ico(c[0], c[1], c[2], 1.35, PO_C.leaf, 1, i)); } }
  }
  // Somebody's car, parked with its brake on.
  const V = way(m > 0 ? len * 0.42 : all - len * 0.42, 0.9, 0); pohBox(s, V, 0, 0.5, 0, 4, 1, 1.7, PO_C.saffron); pohBox(s, V, 0.2, 1.5, 0, 2.1, 0.9, 1.5, PO_C.cream);
  for (const k of [0, 1]) poAt(s, 0, 0, 0, k * Math.PI, () => poAt(s, 0, 0, z1, 0, () => { poDisc(s, 0, yT + 1, 4.2, PO_C.brass, -1, 0.1, 10); poFine(s, () => poRoundel(s, 0, yT + 1, 3.8, PO_C.wax)); poDisc(s, 0, yT + 1, 3.75, PO_C.wax, poTile(PO.POSTMARK, PO_TRIM.cream), 0.24, 10); pohOdd(s, 2.7, y0 + 2 * PO_FLOOR + 0.8); if (!k) pohSky(s, -m * 2.7, y0 + Math.round(len * 0.6 / PO_FLOOR) * PO_FLOOR, L.c, L.c2, 3.4); }));
});
// The Two Landlords: neither would give way over the boundary, so both leaned on it, and now neither can leave.
const pohProp = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, m = L.M(1) < 0.5 ? 1 : -1, F = PO_FLOOR, hA = Math.round((L.h - y0) / F) * F, hB = Math.round((L.h - y0) * (0.74 + L.M(2) * 0.1) / F) * F, W = 9.6, D = 13, cB = pohOther(L, 3);
  pohFoot(s, L, poRect(L.w, L.d, 1.4), y0, L.c2, L.c);
  // (They meet at the height of the lower one's roof, with a parcel wedged between them.)
  const kB = 7.6 / hB, kA = 7.8 / hB, xA = (y: number) => -m * (12.4 - (y - y0) * kA), xB = (y: number) => m * (12.4 - (y - y0) * kB), A = poRect(W, D, 1.6), B = poRect(W, D - 1.5);
  const at = (R: PoRing, x: number) => poMove(R, x, 0), yA = y0 + hA, yB = y0 + hB, tA = poTile(PO.SASH, L.c === PO_C.cream ? PO_TRIM.brick : PO_TRIM.cream), tB = poTile(PO.PORT, cB === PO_C.cream ? PO_TRIM.teal : PO_TRIM.cream);
  poWalls(s, at(A, xA(y0)), at(A, xA(yA)), y0, yA, L.c, tA, 3.6); poWalls(s, at(B, xB(y0)), at(B, xB(yB)), y0, yB, cB, tB, 4.2);
  poLedge(s, at(A, xA(yA)), yA - 0.2, 0.8, 0.9, L.trim); poHip(s, at(A, xA(yA)), yA + 0.6, 8, 0.05, L.roof, 1.1);
  poLid(s, at(B, xB(yB)), yB, POH_LAWN); poLedge(s, at(B, xB(yB)), yB - 0.5, 0.5, 0.7, L.trim); pohFence(s, at(B, xB(yB)), yB + 0.2); pohHouse(s, pohStand(xB(yB) + m * 1.4, yB, -1.5), 6.6, 5.4, 3.2, 2.8, pohHue(L, 9), pohRoof(L, 8), PO_C.red, 5); poTubTree(s, xB(yB) - m * 3, yB, 3.8, 5, PO_C.red);
  const yP = y0 + hB * 0.72, gx = (xA(yP) + xB(yP)) / 2; poParcel(s, gx, yP, 0, Math.abs(xA(yP) - xB(yP)) - W + 1.4, PO_C.kraft, 0, 5, 8);
  // Buttresses, bands, and what goes on between them: washing, and one bridge that both claim.
  for (const y of [0.33, 0.66]) { const q = y0 + Math.round(hA * y / F) * F; poBand(s, at(A, xA(q + 0.8)), q - 0.1, 1.8, y < 0.5 ? L.c2 : PO_C.red, poTile(y < 0.5 ? PO.ZIGZAG : PO.AIRMAIL, PO_TRIM.cream)); }
  for (const z of [-4, 4]) { poBeam(s, [-m * 16, y0, z], [xA(y0 + hA * 0.36) - m * 5, y0 + hA * 0.36, z], 0.9, POH_WOOD); poBeam(s, [m * 16, y0, z], [xB(y0 + hB * 0.36) + m * 5, y0 + hB * 0.36, z], 0.9, POH_WOOD); }
  for (let i = 0; i < 4; i++) { const y = y0 + hB * (0.14 + i * 0.14), z = [4.6, -4.2, 2, -1][i]; pohWash(s, [xA(y) + m * 4.7, y, z], [xB(y) - m * 4.7, y + 0.8, z], 4 - (i >> 1), i * 3 + 1, 1.1); if (i % 2 === 0) pohString(s, [xA(y) + m * 4.7, y + 3, 5.4], [xB(y) - m * 4.7, y + 3, 5.4], 5 - i, 0.8); }
  const y6 = y0 + hB * 0.5; s.box((xA(y6) + xB(y6)) / 2, y6 - 0.2, -2, Math.abs(xA(y6) - xB(y6)) - 9, 0.5, 2.6, L.trim);
  for (const [q, side, c, d] of [[0.55, 0, L.c, L.c2], [0.3, 1, cB, L.c]]) { const y = y0 + Math.round((side ? hB : hA) * q / F) * F; for (const k of [0, 1]) poAt(s, 0, 0, 0, k * Math.PI, () => { const x = (k ? -1 : 1) * (side ? xB(y) : xA(y)); poAt(s, x, y, (side ? D - 1.5 : D) / 2, 0, () => { if (k === side) pohSky(s, 0, 0, c, d, 3); else { pohLedge(s, 0, 0, 7, 1.8, L.trim, PO_C.red); } }); }); }
  poAt(s, xB(y0 + 3 * F), y0 + 3 * F, (D - 1.5) / 2, 0, () => pohOdd(s, 1.4, 0.8)); pohFlag(s, xA(yA), yA + 8.2, 0, 5, 0.5);
});
// Pitches Free: when wheels had to be put away, the caravan club put away the ground instead and kept the caravans, one to a shelf.
const pohCaravan = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, P = 6.6, m = L.M(1) < 0.5 ? 1 : -1, all = Math.max(3, Math.floor((L.h - y0) / P)), rows = [all, Math.max(2, all - 1 - Math.floor(L.M(2) * 2)), Math.max(1, Math.round(all * 0.45))], B = 10.4;
  pohFoot(s, L, poRect(L.w, L.d, 1.4), y0, L.c, L.c2);
  const X = (i: number) => m * (i - 1.5) * B;
  for (let i = 0; i < 4; i++) { const h = Math.max(i < 3 ? rows[i] : 0, i ? rows[i - 1] : 0) * P + 1.4; for (const z of [-6, 6]) poBeam(s, [X(i), y0, z], [X(i), y0 + h, z], 0.75, PO_C.brick); poBeam(s, [X(i), y0 + h - 0.5, -6], [X(i), y0 + h - 0.5, 6], 0.5, PO_C.brick); }
  // A van is an outline with rounded corners, seen from its side: x along it, and 5.6 m from side to side.
  const van = (w: number, h: number, c: number, c2: number, k: number) => {   // (k 0: the one that swings, which has no tiles)
    const a = w / 2, q = 1.15, E: [number, number][] = [[-a, 0.9], [-a + 0.5, 0.45], [a - 0.5, 0.45], [a, 0.9], [a + 0.25, h - q - 0.5], [a - q * 0.4, h - 0.4], [a - q * 1.3, h], [-a + q * 1.3, h], [-a + q * 0.4, h - 0.4], [-a - 0.25, h - q - 0.5]], z = 2.9;
    s.poly(E.map((p) => [p[0], p[1], z]), null, c); s.poly([...E].reverse().map((p) => [p[0], p[1], -z]), null, c);
    for (let i = 0; i < E.length; i++) { const p = E[i], r = E[(i + 1) % E.length], side = () => s.poly([[p[0], p[1], -z], [r[0], r[1], -z], [r[0], r[1], z], [p[0], p[1], z]], null, i > 4 && i < 8 ? poMix(c, 0xffffff, 0.3) : c); if (i > 2 || !k) side(); else poFine(s, side); }
    for (const yaw of [0, Math.PI]) poAt(s, 0, 0, 0, yaw, () => poAt(s, 0, 0, z, 0, () => { poPanel(s, 0, 1.05, w + 0.1, 0.8, c2, -1, 0.05); poPanel(s, -a * 0.42, 1.95, w * 0.46, 1.8, PO_C.cream, -1, 0.06); { const lit = () => poPanel(s, -a * 0.42, 2.15, w * 0.4, 1.4, PO_C.ink, -1, 0.1); if ((k + (yaw ? 1 : 0)) % 3) poLit(s, "dim", lit); else lit(); } poFine(s, () => { poPanel(s, -a * 0.42, 2.15, 0.25, 1.4, PO_C.cream, -1, 0.13); poPanel(s, -a * 0.42 - w * 0.16, 2.15, w * 0.08, 1.4, c2, -1, 0.13); }); poPanel(s, a * 0.5, 0.6, 1.35, 2.7, c2, -1, 0.09); poFine(s, () => poDisc(s, -a * 0.1, 0.5, 0.75, PO_C.dark, -1, 0.12, 8)); if ((k + (yaw ? 1 : 0)) % 2 && k > 0) { const e = 2.7; s.poly([[-a * 0.95, 3.0, e], [a * 0.2, 3.0, e], [a * 0.2, 4, 0.05], [-a * 0.95, 4, 0.05]], [[0, 0], [3, 0], [3, 1], [0, 1]], c2, poTile(PO.STRIPE, PO_TRIM.cream)); s.poly([[a * 0.2, 2.98, e], [-a * 0.95, 2.98, e], [-a * 0.95, 3.98, 0.05], [a * 0.2, 3.98, 0.05]], null, poDark(c2, 0.55)); } }));
  };
  for (let i = 0; i < 3; i++) for (let j = 0; j < rows[i]; j++) {
    const y = y0 + j * P, x = (X(i) + X(i + 1)) / 2, r = L.M(20 + i * 9 + j), top = j === rows[i] - 1, c = POH_HUES[(i * 5 + j * 3 + Math.floor(L.M(4) * 8)) % 8], c2 = c === PO_C.cream || c === PO_C.saffron ? PO_C.brick : c === PO_C.red || c === PO_C.brick ? PO_C.cream : PO_C.saffron, z = (j + i) % 2 ? 2 : -2;
    if (j) s.box(x, y - 0.25, 0, B + 0.3, 0.5 + i % 2 * 0.08, 13.4 + i % 2 * 0.08, top || r < 0.16 ? L.trim : poDark(L.trim, 0.85));
    if (r < 0.16 && !top) { pohWash(s, [X(i), y + 5, 4], [X(i + 1), y + 5, 4], 5, j + i, 1.2); poBush(s, x + 2, y, -2, 1.1); continue; }
    poAt(s, x + (i === 1 ? 0 : (i ? 1 : -1) * m * (r > 0.6 ? 2.6 : 0.3)), y, z, (r - 0.5) * 0.12, () => van(8.4 + r * 0.8, 4.7, c, c2, i + j + 1));
    if (z < 0 && (i + j) % 2 === 0) poFine(s, () => { poBush(s, x - 3, y, 5.4, 0.8); poBush(s, x + 3.6, y, 5.4, 0.7); });
  }
  // The crane that parks them, with one on its hook.
  const cx = X(1), ch = y0 + rows[0] * P + 1.4; poBeam(s, [cx, ch, 0], [cx, ch + 7, 0], 1, PO_C.saffron); poBeam(s, [cx - m * 6, ch + 6, 0], [cx + m * 17, ch + 6.6, 0], 0.8, PO_C.saffron); poBeam(s, [cx, ch + 9, 0], [cx + m * 16, ch + 6.8, 0], 0.22, PO_C.iron); poBeam(s, [cx, ch + 9, 0], [cx - m * 6, ch + 6.2, 0], 0.22, PO_C.iron); poBeam(s, [cx, ch + 7, 0], [cx, ch + 9.2, 0], 0.6, PO_C.saffron); s.box(cx - m * 5.6, ch + 4.8, 0, 2.4, 2.4, 2.4, PO_C.brick);
  const hx = cx + m * 15.6, hy = Math.max(ch - 8, y0 + rows[2] * P + 6); plSwing(s, [hx, ch + 6.4, 0], "z", 0.06, 7, () => { poBeam(s, [hx, ch + 6.4, 0], [hx, hy + 6, 0], 0.18, PO_C.dark); for (const k of [-1, 1]) poBeam(s, [hx, hy + 6.4, 0], [hx + k * 3, hy + 4.4, 0], 0.16, PO_C.dark); poAt(s, hx, hy, 0, 0.3, () => van(8, 4.7, PO_C.cream, PO_C.red, 0)); }, L.M(8));
  pohFlag(s, X(0), y0 + rows[0] * P + 1.4, -6, 5, 0.6);
});
// Numbers 1 to 94: flats let as pigeonholes, each with its own door and letterbox. Where a tenant has moved out, the wind has moved in.
const pohHoles = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, B = 5.5, H = 5.4, nx = 6, ny = Math.max(5, Math.round((L.h - y0) / H)), D = 8, m = L.M(1) < 0.5 ? 1 : -1, t = 0.8;
  pohFoot(s, L, poRect(L.w, L.d, 1.4), y0, L.c, L.c2);
  // How high each column has got: a broken stair, so that its top edge is not a line.
  const top = Array.from({ length: nx }, (_, i) => { const q = m > 0 ? i : nx - 1 - i; return ny - [2, 0, 0, 1, 3, 4][q] + (q === 5 && L.M(2) > 0.5 ? 1 : 0); }), X = (i: number) => (i - nx / 2) * B, is = (i: number, j: number) => i >= 0 && i < nx && j >= 0 && j < Math.max(2, top[i]), open = (i: number, j: number) => j > 0 && j < top[i] - 1 && L.M(30 + i * 13 + j) < 0.24;
  const frame = L.c;
  for (let i = 0; i <= nx; i++) { const h = Math.max(i < nx ? Math.max(2, top[i]) : 0, i ? Math.max(2, top[i - 1]) : 0) * H; s.boxOpen(3, X(i), y0 + h / 2 + t / 2, 0, t, h + t, D, frame); }
  for (let i = 0; i < nx; i++) for (let j = 0; j <= Math.max(2, top[i]); j++) { s.boxFaces(0b110100, X(i) + B / 2, y0 + j * H, 0, B - t, t, D, frame); poFine(s, () => s.boxFaces(0b001000, X(i) + B / 2, y0 + j * H, 0, B - t, t, D, frame)); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < Math.max(2, top[i]); j++) {
    if (open(i, j)) { if (L.M(90 + i * 7 + j) < 0.5) pohWash(s, [X(i) + 0.4, y0 + j * H + 4.4, 2], [X(i + 1) - 0.4, y0 + j * H + 4.4, 2], 3, i + j, 0.95); continue; }
    const v = L.M(200 + i * 13 + j), c = v < 0.72 && frame !== PO_C.cream ? PO_C.cream : pohOther(L, 300 + i * 13 + j), z = [2.4, 3.7, 1.4][(i * 2 + j) % 3], x = X(i) + B / 2, y = y0 + j * H + t / 2, h = H - t, w = B - t;
    for (const k of [0, 1]) poAt(s, x, y, 0, k * Math.PI, () => { poPanel(s, 0, 0, w, h, c, PO.GLAZE, z, 2, 2); poPanel(s, -1.2, 0.05, 1.5, 3, i % 2 ? PO_C.red : PO_C.ink, poTile(PO.FLAP, PO_TRIM.cream), z + 0.08); if (v * 7 % 1 < 0.45) { poPanel(s, 1.05, 1, 2.1, 2.3, PO_C.brick, -1, z + 0.06); poLit(s, "dim", () => poPanel(s, 1.05, 1.25, 1.7, 1.8, 0x8a7a68, -1, z + 0.1)); poFine(s, () => { poPanel(s, 1.05, 1.25, 0.2, 1.8, PO_C.cream, -1, z + 0.13); poPanel(s, 1.05, 2.15, 1.7, 0.2, PO_C.cream, -1, z + 0.13); }); } else poPanel(s, 1.05, 0.9, 2.1, 2.4, c, poTile(PO.SASH, PO_TRIM.brick), z + 0.06, 1, 1); if (z < 3 && (i + j + k) % 3 === 0) poFine(s, () => s.boxFaces(0b110100, 0, 0.5, D / 2 - 0.2, w, 1, 0.2, L.c2)); });
  }
  // (Its ends, where each column's side is seen.)
  for (let i = 0; i <= nx; i++) { const l = i ? Math.max(2, top[i - 1]) : 0, q = i < nx ? Math.max(2, top[i]) : 0, k = l > q ? 1 : -1, lo = Math.min(l, q) * H, hi = Math.max(l, q) * H; if (hi > lo) poAt(s, X(i) + k * (t / 2 + 0.05), y0 + lo + 0.8, 0, k * Math.PI / 2, () => poPanel(s, 0, 0, D - 1, hi - lo - 0.6, frame, poTile(PO.SASH, frame === PO_C.cream ? PO_TRIM.brick : PO_TRIM.cream), 0, 2, Math.max(1, Math.round((hi - lo) / PO_FLOOR)))); }
  // A name on it: number 47 is somebody's front door in the sky, and a stamp hangs off one end.
  const dj = Math.max(3, Math.floor(ny * 0.55)), di = m > 0 ? 2 : 3; poAt(s, X(di) + B / 2, y0 + dj * H + 0.3, D / 2, 0, () => pohSky(s, 0, 0, L.c, PO_C.red, 3));
  poAt(s, X(m > 0 ? 1 : 4) + B / 2, y0 + 3 * H, D / 2 - 0.1, 0, () => pohOdd(s, 0, 1.2, 0x8fe8c0, 3, 2.8));
  for (let i = 0; i < nx; i++) { const y = y0 + Math.max(2, top[i]) * H + 0.3; if (i % 2 === (m > 0 ? 0 : 1)) { poFine(s, () => poBush(s, X(i) + B / 2 - 0.8, y, 2, 1.3)); poBush(s, X(i) + B / 2 + 0.9, y, -1.6, 1.6); } else if (is(i, 0)) pohWash(s, [X(i) + 0.3, y + 2.8, 3], [X(i + 1) - 0.3, y + 2.8, 3], 3, i, 1); }
  const h1 = m > 0 ? 1 : 4; pohHouse(s, pohStand(X(h1) + B / 2, y0 + top[h1] * H + 0.3, -1.05), 5.4, 6, 3.2, 2.8, L.c2, L.roof, PO_C.red, 2); pohFlag(s, X(m > 0 ? 3 : 3), y0 + ny * H + 0.3, 4, 5, 0.4);
});

// ---- great lots ----
// The Grand Portmanteau: a hotel for people between addresses, built of the luggage that never caught up with its owners, on the porter's own trolley.
const pohLuggage = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 7.6, h = L.h - y0 - 3, F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, h1 = Math.round(h * 0.36 / F) * F, h2 = Math.round(h * 0.2 / F) * F, h3 = Math.max(3 * F, Math.round(h * 0.36 / F) * F), tan = 0xb87a48, base = poRect(L.w, L.d, 4);
  // The trolley, with its wheels at the corners.
  poWalls(s, base, base, 0, 5.2, L.c2, PO.GLAZE); poWalls(s, base, base, 5.2, 7, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.cream), 1.8, 1.8); poLedge(s, base, 6.8, 0.9, 0.8, PO_C.brass); poLid(s, base, y0, PO_C.wax);
  poFine(s, () => poOn(s, base, 0, 0, 0, () => { poEntrance(s, L.door, 0, L.c2, L.trim, L.c); poShopRow(s, -12.6, 12.6, 0, L.door, (i) => (i * 3 + Math.floor(L.M(2) * 13)) % 14, L.c, PO_C.red); }));
  for (const i of [2, 4, 6]) poOn(s, base, i, 0, 0, () => { for (const k of [-1, 1]) { poDisc(s, k * 9, 2.7, 2.6, PO_C.dark, -1, 0.78, 8); poFine(s, () => { s.cyl(k * 9, 2.7, 0.3, 2.6, 1, PO_C.dark, 10, Math.PI / 2); poDisc(s, k * 9, 2.7, 1.5, PO_C.cream, -1, 0.84, 8); poDisc(s, k * 9, 2.7, 0.7, PO_C.red, -1, 0.9, 6); }); } poPanel(s, 0, 0.6, 9, 3.8, L.c2, poTile(PO.ARCH, PO_TRIM.cream), 0.05, 3, 1); });
  // A case: w along the street, d deep, with straps, corners and a handle on top.
  const box = (w: number, d: number, hh: number, c: number, strap: number, tile: number, lid: number) => {
    const R = poRound(w, d, 1.8); poWalls(s, R, R, 0, lid, c, tile); poWalls(s, R, R, lid, hh, c, PO.GLAZE); poLid(s, R, hh, poMix(c, 0xffffff, 0.12)); poWalls(s, poGrow(R, 0.25), poGrow(R, 0.25), lid, lid + 0.9, strap, PO.BLANK);
    for (const k of [-1, 1]) { s.box(k * w * 0.3, hh / 2, 0, 1.3, hh + 0.5, d + 0.6, strap); poFine(s, () => { for (const q of [0, Math.PI]) poAt(s, 0, 0, 0, q, () => s.boxOpen(5, k * w * 0.3, lid + 0.4, d / 2 + 0.4, 2, 1.8, 0.4, PO_C.brass)); }); }
  };
  const handle = (w: number, y: number, r: number, c: number) => s.skin([[-w / 2, y - 0.3, 0], [-w / 2, y + 2, 0], [-w * 0.3, y + 3, 0], [w * 0.3, y + 3, 0], [w / 2, y + 2, 0], [w / 2, y - 0.3, 0]], () => r, () => c, 4);
  // Labels from everywhere they have been.
  const label = (x: number, y: number, k: number, r: number) => { const c = [PO_C.red, PO_C.ink, PO_C.plum, PO_C.teal][k % 4]; if (k % 3 === 0) { poDisc(s, x, y, r * 1.1, PO_C.cream, -1, 0.3, 10); poDisc(s, x, y, r, c, poTile(PO.POSTMARK, PO_TRIM.cream), 0.34, 10); } else { poPanel(s, x, y - r * 1.2, r * 2, r * 2.4, PO_C.cream, -1, 0.3); poPanel(s, x, y - r, r * 1.7, r * 2, c, -1, 0.34); poIcon(s, (["moon", "umbrella", "bed", "ladder"] as const)[k % 4], x, y - r * 0.8, r * 1.6, c, 0, 0.38); } };
  const T = (p: number) => poTile(p, PO_TRIM.cream);
  poAt(s, 0, y0, 0, 0, () => box(25, 21, h1, L.c, tan, T(PO.HOME), Math.round(h1 * 0.68 / F) * F - 0.4));
  poAt(s, -m * 0.8, y0 + h1, 0.4, m * 0.13, () => { box(21, 17, h2, L.c === PO_C.cream ? PO_C.teal : PO_C.cream, PO_C.brick, poTile(PO.PORT, PO_TRIM.brick), h2 * 0.5 - 0.4); poAt(s, 0, h2 * 0.5, 8.7, 0, () => poPipe(s, [[-3, 0, 0], [-2.6, 0, 1.7], [2.6, 0, 1.7], [3, 0, 0]], 0.5, PO_C.brick, PO_C.brass)); });
  poAt(s, -m * 3.4, y0 + h1 + h2, -0.4, -m * 0.09, () => { box(14, 9.4, h3, L.c2 === PO_C.cream ? PO_C.plum : L.c2, tan, T(PO.SASH), Math.round(h3 * 0.5 / F) * F - 0.4); handle(6, h3, 0.7, tan); poAt(s, 0, 0, 4.8, 0, () => label(0, h3 * 0.72, m > 0 ? 6 : 4, 2.6)); });
  // A soft bag beside it, gathered at its mouth.
  poAt(s, m * 6.8, y0 + h1 + h2, 0.8, 0.3 * m, () => { const G = poRound(7, 7.4, 2.4), hb = h3 * 0.45, U = poScale(G, 0.94, 0, 0.22); poWalls(s, G, G, 0, hb * 0.55, PO_C.saffron, poTile(PO.HOME, PO_TRIM.brick)); poWalls(s, G, U, hb * 0.55, hb, PO_C.saffron, PO.GLAZE); poLedge(s, U, hb - 0.1, 0.3, 0.7, PO_C.brass); handle(3.6, hb, 0.42, PO_C.brick); });
  poAt(s, 0, y0, 10.5, 0, () => { label(-m * 0.6, h1 * 0.5, 2, 3); label(m * 10, h1 * 0.4, 3, 1.6); pohLedge(s, 0, h1 - F * 1 + 0.2, 6, 1.8, L.trim); });
  for (const q of [-1, 1]) poAt(s, q * 12.5, y0, 0, q * Math.PI / 2, () => { label(q * 1.4, h1 * 0.45, q > 0 ? 4 : 3, 3.2); pohOdd(s, -q * 6.6, F + 0.8); });
  poAt(s, 0, y0, -10.5, Math.PI, () => { label(0, h1 * 0.45, 5, 3.2); poRiser(s, 10, 0, h1 - 1, 0.5, PO_C.teal); });
  poAt(s, -m * 0.8 - m * 5, y0 + h1, 9, 0, () => poFine(s, () => { poBush(s, 0, 0, 0.8, 0.7); })); poAt(s, m * 9.5, y0, 10.6, 0, () => pohSky(s, 0, h1 - 0.1, L.c, L.c2, 3));
  // The trolley's hoops, which cross over everything.
  const top = L.h + 5, X = 15.4, Z = 14.6, yS = top - 13; for (const k of [-1, 1]) { const P: PoP3[] = []; for (let i = 0; i <= 6; i++) { const g = i / 6 * Math.PI; P.push([Math.cos(g) * X, yS + Math.sin(g) * 12, Math.cos(g) * Z * k]); } s.skin([[X, y0, Z * k], ...P, [-X, y0, -Z * k]], () => 0.8, () => PO_C.brass, 4); for (const g of [[X, y0 + 6, Z * k], [X, (y0 + yS) / 2 + 2, Z * k], ...P, [-X, (y0 + yS) / 2 + 2, -Z * k], [-X, y0 + 6, -Z * k]]) if (k > 0 || Math.abs(g[0]) > 1) pohLamp(s, g[0] * 1.06, g[1] + (g[1] > yS + 1 ? 1.1 : 0), g[2] * 1.06, 1.3); }
  s.ico(0, top + 0.3, 0, 1.5, PO_C.brass); pohFlag(s, 0, top + 1.2, 0, 5, 0.5);
});
// Tun's Tallboy: a landlord who ran out of floor space sold drawers, and nobody has got one of them to shut since.
const pohDrawers = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 9.4, F = PO_FLOOR, W = 27, D = 20, m = L.M(1) < 0.5 ? 1 : -1, n = Math.max(3, Math.round((L.h * 0.8 - y1) / 6.6)), H = 6.6, y2 = y1 + n * H + 0.8, R = poRect(W, D), wood = L.c, dark = poDark(L.c, 0.72);
  // The hall under it, and its four bowed legs.
  const hall = poRect(15, 23, 1.4, 0, 5.1); poWalls(s, hall, hall, 0, 5.4, L.c2, poTile(PO.ARCH, PO_TRIM.cream), 3.2, 5.2, [1, 2, 3, 4, 5, 6, 7]); poWalls(s, hall, hall, 0, 5.4, L.c2, PO.GLAZE, PO_BAY, PO_FLOOR, [0]); poLid(s, hall, 5.4, POH_FLOOR); poLedge(s, hall, 5, 0.6, 0.7, L.trim); poFine(s, () => poOn(s, hall, 0, 0, 0, () => { poEntrance(s, L.door, 0, L.c2, L.trim, L.c); for (const k of [-1, 1]) pohBoxes(s, L.door + k * 4.2, 0.9, 2.4, 2.6, L.c2); }));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = (o: number, y: number): PoP3 => [x * (W / 2 - 1.2 + o), y, z * (D / 2 - 1.2 + o)]; s.skin([p(1.5, 0), p(1.3, 0.9), p(-0.4, 3.4), p(0.4, 6.4), p(-0.2, y1 + 0.2)], (i) => [1.7, 1.3, 1, 1.9, 2.3][i], () => dark, 4); }
  poWalls(s, R, R, y1, y2, wood, PO.GLAZE, PO_BAY, PO_FLOOR, [1, 3]); poWalls(s, R, R, y1, y2, dark, PO.GLAZE, PO_BAY, F, [0, 2]); poLid(s, R, y1, poDark(wood, 0.4), true); poLedge(s, R, y1 - 0.6, 0.8, 1.2, L.trim); poLid(s, R, y2, wood); poLedge(s, R, y2 - 0.3, 1.2, 1.2, L.trim);
  // The drawers, front and back. The rows are split in different places, and each drawer is out by its own amount.
  let sky = false;
  for (const f of [0, 1]) poAt(s, 0, 0, 0, f * Math.PI, () => {
    for (let j = 0; j < n; j++) {
      const cut = [0.5, 1, 0.36, 0.64][(j + Math.floor(L.M(3) * 4) + f) % 4], y = y1 + 0.7 + j * H, h = H - 1;
      for (const q of cut === 1 ? [0] : [0, 1]) {
        const w = (W - 1.6) * (cut === 1 ? 1 : q ? 1 - cut : cut) - 0.5, x = cut === 1 ? 0 : q ? W / 2 - 0.8 - w / 2 - 0.2 : -W / 2 + 0.8 + w / 2 + 0.2, r = L.M(20 + j * 5 + q * 2 + f * 60), o = y < 14 ? 0.5 : r < 0.42 ? 0.6 : r < 0.7 ? 3 + r * 2 : 6 + r * 2, c = r < 0.5 ? wood : r < 0.75 ? L.c2 : pohHue(L, 40 + j * 2 + q), S = poRect(w, o, 0, x, D / 2 + o / 2), t = poTile(PO.HOME, c === PO_C.cream || c === PO_C.saffron ? PO_TRIM.brick : PO_TRIM.cream);
        poWalls(s, S, S, y, y + h, c, t, 3.4, h, [0]); s.boxFaces(0b010100, x, y + h - 0.1, D / 2 + o - 0.1, w + 0.3, 0.6, 0.6, L.trim); poFine(s, () => s.boxFaces(0b100011, x, y + h - 0.1, D / 2 + o - 0.1, w + 0.3, 0.6, 0.6, L.trim)); poWalls(s, S, S, y, y + h, poDark(c, 0.85), PO.GLAZE, 2.8, h, [1, 3]); poLid(s, S, y, poDark(c, 0.45), true);
        poAt(s, x, y, D / 2 + o, 0, () => { poFine(s, () => { for (const k of w > 10 ? [-1, 1] : [0]) { s.boxOpen(5, k * w * 0.28, h * 0.5, 0.5, 1.9, 1.9, 1, PO_C.brass); } }); });
        // (One of them is still being tried: it slides out with its lamps on, and in again. What moves has no tiles.)
        if (!f && j === n - 1 && !q) plSlide(s, [0, 0, 5], 18, () => { const zf = D / 2 + 0.7, k1 = D / 2 - 2; s.box(x, y + h / 2, (zf + k1) / 2, w - 0.5, h - 0.6, zf - k1, L.c2); s.box(x, y + h - 0.3, zf, w + 0.1, 0.7, 0.8, L.trim); for (const k of [-1, 1]) { s.box(x + k * w * 0.16, y + h * 0.45, zf + 0.4, 1.5, 1.5, 0.9, PO_C.brass); poLit(s, "lamp", () => poPanel(s, x + k * w * 0.35, y + 1.2, 1.9, 2.8, PO_C.lamp, -1, zf + 0.06)); } }, L.M(9));
        // An open drawer has a garden in it, or its washing hangs over the side.
        if (o > 2) { poLid(s, poGrow(S, -0.5), y + h - 0.7, r < 0.85 ? POH_LAWN : 0x68b8c0); poFine(s, () => pohFence(s, poGrow(S, -0.05), y + h - 0.7, c, 2, 0.9)); if (o > 5) { pohString(s, [x - w / 2 + 0.6, y + h + 0.9, D / 2 + o - 0.4], [x + w / 2 - 0.6, y + h + 0.9, D / 2 + o - 0.4], Math.round(w / 4), 0.85); poFine(s, () => poBush(s, x - w * 0.3, y + h - 0.7, D / 2 + o * 0.6, 1.2)); pohWash(s, [x - w * 0.1, y + h + 2.2, D / 2 + o - 1], [x + w * 0.42, y + h + 2.2, D / 2 + o - 1], 3, j + q); poFine(s, () => { for (const k of [-0.1, 0.42]) poBeam(s, [x + w * k, y + h - 0.7, D / 2 + o - 1], [x + w * k, y + h + 2.4, D / 2 + o - 1], 0.22, PO_C.cream); }); } }
        if (!f && !sky && o > 5 && y > 14 && j < n - 1) { sky = true; poAt(s, x, y, D / 2 + o, 0, () => pohSky(s, 0, 0.1, c, PO_C.red, 1.4)); }
      }
    }
  });
  poOn(s, R, 1, y1, 0, () => { pohOdd(s, 3.6, H + 0.9); poRiser(s, -7, 0, n * H * 0.7, 0.55, PO_C.teal); pohLedge(s, 0, 2 * H, 8, 2.4, L.trim, PO_C.red); }); poOn(s, R, 3, y1, 0, () => { pohLedge(s, 2, H, 8, 2.4, L.trim); poRoundel(s, -3, n * H * 0.7, 2.6, PO_C.wax); });
  // Its looking glass, tipped back between two posts, a jewel box and a candle.
  const gx = m * 3.6, yM = y2 + 9.6; for (const k of [-1, 1]) { poBeam(s, [gx + k * 7.6, y2, -3], [gx + k * 7.6, yM + 1.4, -3], 0.9, dark); s.ico(gx + k * 7.6, yM + 2.2, -3, 1.05, PO_C.brass); }
  for (const f of [0, 1]) poAt(s, gx, yM, -3, f * Math.PI, () => { const E = (r: number, z: number, i: number): PoP3 => { const g = i / 12 * Math.PI * 2, v = Math.sin(g) * r * 1.22; return [Math.cos(g) * r, v, z - (f ? -1 : 1) * v * 0.16]; }; for (let i = 0; i < 12; i++) { s.poly([E(5.6, 0.7, i), E(7, 0.7, i), E(7, 0.7, i + 1), E(5.6, 0.7, i + 1)], null, L.trim); s.poly([E(7, -0.7, i), E(7, -0.7, i + 1), E(7, 0.7, i + 1), E(7, 0.7, i)], null, wood); } const P = Array.from({ length: 12 }, (_, i) => E(5.65, 0.5, i)); s.poly(P, P.map((p) => [p[0] / 2.8 + 8, p[1] / 2.8 + 8]), f ? wood : 0xbfe0d0, f ? poTile(PO.HOME, PO_TRIM.cream) : -1); });
  poAt(s, -m * 9, y2 + 0.9, 3, 0, () => { const J = poRect(7, 6); poWalls(s, J, J, 0, 3.4, L.c2, poTile(PO.HOME, PO_TRIM.cream)); poGable(s, 0, 0, 7, 6, 3.4, 3, L.roof, L.c2); pohFlag(s, 2, 6, 0, 4, 0.5); }); poTubTree(s, m * 10.5, y2 + 0.9, 6, 5.5, PO_C.red);
});
// Washday Gardens: two rows of neighbours who used to talk over the back fence kept level with one another all the way up.
const pohValley = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, F = PO_FLOOR, n = 5, m = L.M(1) < 0.5 ? 1 : -1, tall = Math.max(6, Math.round((L.h - y0) / F)), hh = [tall, Math.round(tall * (0.62 + L.M(2) * 0.16))], A = L.w / 2, D = L.d - 3, tops: number[][] = [];
  pohFoot(s, L, poRect(L.w, L.d, 3), y0, L.c2, L.c); poLid(s, poRect(9, 30), y0 + 0.05, POH_LAWN);
  for (const k of [0, 1]) {
    const f = k ? m : -m, c = k ? pohOther(L, 4) : L.c, t = poTile(PO.HOME, c === PO_C.cream || c === PO_C.saffron ? PO_TRIM.brick : PO_TRIM.cream), up: number[] = [];
    let y = y0;
    for (let i = 0; i < n; i++) {
      const x0 = 4.2 + i * 2.35, y1 = y0 + Math.max(i + 1, Math.round(hh[k] * [0.13, 0.31, 0.52, 0.76, 1][i])) * F, w = A - x0 - 0.4, d = D - i * 2.6, R = poRect(w, d, 0, f * (x0 + w / 2), -i * 0.6), rim = 0.4;
      poWalls(s, R, R, y, y1, i % 2 ? poMix(c, PO_C.cream, 0.18) : c, i === 4 ? PO.GLAZE : t, 3.4); { const O = poGrow(R, rim); poWalls(s, O, O, y1 - 0.7, y1, L.trim, PO.BLANK); poLid(s, O, y1, POH_LAWN); } up.push(y1);
      // (A hedge along the terrace's inner edge, and trees on it.)
      s.boxOpen(3, f * (x0 + 0.35), y1 + 0.75, -i * 0.6, 0.7, 1.1, d - 0.4, PO_C.leaf); if (i < n - 1) for (let q = i % 2; q < 2 - (i + k) % 2; q++) poFine(s, () => s.ico(f * (x0 + 1.4), y1 + 1.5, (q - 0.5) * d * 0.6 + (i % 2) * 4 - 1, 1.5, q ? 0x86a850 : PO_C.leaf, 1.15, i));
      y = y1;
    }
    tops.push(up);
    // (Its top tier has no windows to the outside, but a stamp painted on it as high as it goes.)
    { const g = 4.2 + 4 * 2.35, w = A - g - 0.4, d = D - 10.4, S = poRect(w, d, 0, f * (g + w / 2), -2.4), hs = up[4] - up[3], q = Math.min(hs - 2.4, 9); const mark = (v: number) => { poPanel(s, 0, (hs - q) / 2, v, q, PO_C.cream, -1, 0.06); poPanel(s, 0, (hs - q) / 2 + 0.5, v - 1, q - 1, c === PO_C.ink ? PO_C.red : PO_C.ink, -1, 0.1); const e = Math.min(v, q) - 1.6; poIcon(s, k ? "umbrella" : "bed", 0, hs / 2 - e / 2, e, c === PO_C.ink ? PO_C.red : PO_C.ink, 0, 0.14); }; if (q > 2.5) { poOn(s, S, f > 0 ? 1 : 3, up[3], 0, () => mark(q * 0.85)); poOn(s, S, 0, up[3], 0, () => mark(Math.min(w - 0.8, q * 0.85))); } }
    // The outer side: pipes, balconies one over another, and a stair tower at the back.
    const O = poRect(1, D, 0, f * (A - 0.9)); poOn(s, O, f > 0 ? 1 : 3, y0, 0, () => { poRiser(s, 9, 0, (up[2] - y0), 0.55, PO_C.teal); for (let i = 1; i < 4; i++) { pohLedge(s, i % 2 ? 2 : -4, Math.round((up[3] - y0) * i / 4 / F) * F, 7, 1.9, L.trim); } pohOdd(s, -1.4, 2 * F + 0.8); });
    const ht = up[n - 1], cx = f * (A - 3.4); if (k) { pohHouse(s, pohStand(cx, ht, -1.6, Math.PI / 2), 9, 5.6, 3.4, 3, pohHue(L, 11), pohRoof(L, 12), PO_C.red, 7); } else { const T = poGon(8, 3, cx, -8); poWalls(s, T, T, y0, ht + 7, L.c2, poTile(PO.PORT, PO_TRIM.cream), 2.6); poLedge(s, T, ht + 6.8, 0.5, 0.7, L.trim); poHip(s, T, ht + 7.4, 6, 0.04, L.roof, 0.7); pohFlag(s, cx, ht + 13, -8, 4, 0.5); }
  }
  // Washing across the gap, at every terrace that has one opposite.
  const [p, q] = tops; for (let i = 0; i < 7; i++) { const j = Math.min(3, Math.floor(i / 2)), y = q[j] + 2.8, a = p.findIndex((v) => v >= y - 1.2), xa = 4.2 + Math.max(0, a) * 2.35, xb = 4.2 + j * 2.35 + 0.5; (i % 2 ? pohWash : pohHang)(s, [-m * xa, y + 0.6, [11, -4, 7, -9, 3, -6, 9][i]], [m * xb, y, [11, -4, 7, -9, 3, -6, 9][i]], 4 + j, i * 3, 1.3); if (i % 2) pohString(s, [-m * xa, y + 3, [0, 1, 0, -5, 0, 10][i]], [m * xb, y + 3, [0, 1, 0, -5, 0, 10][i]], 4 + j, 0.85); }
  // The court below: a bridge over it, and the oldest tree.
  poBeam(s, [0, y0, -8], [0, y0 + 5, -8], 1.1, POH_WOOD); s.ico(0, y0 + 7, -8, 3.4, PO_C.leaf, 1, 1); s.ico(1.6, y0 + 9, -7, 2.2, 0x86a850, 1, 2);
  poAt(s, m * (A - 5), 0, D / 2 - 4 * 1.3 - 0, 0, () => pohSky(s, 0, tops[1][3], L.c, PO_C.red, 3));
});
// Upper Green: the council taxed the size of a doormat and nothing above it, so the village kept a small one and spread out over it.
const pohVillage = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, F = PO_FLOOR, n = 5, top = Math.round((L.h - 6) / F) * F, m = L.M(1) < 0.5 ? 1 : -1, base = poRect(21, L.d, 3), r = [6.4, 8.4, 11, 14, 17.4], cs = [L.c, L.c2, L.c, pohOther(L, 3), L.c], part = [0.38, 0.55, 0.7, 0.85, 1];
  pohFoot(s, L, base, y0, L.c2, L.c);
  let y = y0;
  for (let i = 0; i < n; i++) {
    const y1 = y0 + Math.round((top - y0) * part[i] / F) * F, R = poGon(10, r[i]), c = cs[i], P = i ? poGon(10, r[i - 1]) : R;
    if (i) { poWalls(s, P, R, y - 1.6, y, poDark(c, 0.8), poTile(PO.STRIPE, PO_TRIM.cream), 2.8, 3.6); }
    poWalls(s, R, R, y, y1, c, poTile([PO.GLAZE, PO.HOME, PO.GLAZE, PO.HOME, PO.ARCH][i], c === PO_C.cream || c === PO_C.saffron ? PO_TRIM.brick : PO_TRIM.cream), 2.9); y = y1;
  }
  const G = poGon(10, r[4] + 0.8); poWalls(s, poGon(10, r[4]), G, top, top + 1, POH_EARTH, PO.BLANK); poLid(s, G, top + 1, POH_LAWN); pohFence(s, poGrow(G, -0.2), top + 1); const yG = top + 1; for (let i = 0; i < 10; i++) { const [x, z] = G[i]; pohLamp(s, x, yG + 1.7, z, 1.1); } for (let i = 0; i < 5; i++) { const g = i * 1.257 + 0.5; poLit(s, "lamp", () => s.boxFaces(0b110011, m * 2 + Math.sin(g) * 5.5, yG + 1.2, -2 + Math.cos(g) * 5.5, 0.9, 2.4, 0.9, PO_C.lamp)); }
  // The village: cottages round the edge, facing in to the green, and its hall with a steeple.
  const cots = 7; for (let i = 0; i < cots; i++) { const g = (i + 0.5 + L.M(5) * 0.6) / cots * Math.PI * 2, x = Math.sin(g) * 12.4, z = Math.cos(g) * 12.4, t = L.M(20 + i); if (t < 0.12) { s.ico(x, yG + 3.4, z, 2.8, PO_C.leaf, 1.1, i); continue; } pohHouse(s, pohStand(x, yG, z, g + (i % 3 ? Math.PI : Math.PI / 2)), 7 + t, 5.8, t > 0.6 ? 5.6 : 3.4, 3, POH_HUES[(i * 3 + Math.floor(L.M(6) * 8)) % 8], POH_ROOFS[(i * 2 + 1) % 5], POH_HUES[(i + 2) % 8], i); }
  const K = poRect(5, 5, 0, m * 2, -2), hK = 12; poWalls(s, K, K, yG, yG + hK, PO_C.cream, poTile(PO.ARCH, PO_TRIM.brick), 2.5, 4); poHip(s, K, yG + hK, 8.5, 0.03, L.roof, 0.7); for (const i of [0, 1, 2, 3]) poFine(s, () => poOn(s, K, i, yG + hK - 2.4, 0, () => poPanel(s, 0, -1.4, 2.8, 2.8, PO_C.cream, poTile(PO.CLOCK, PO_TRIM.white), 0.1))); pohFlag(s, m * 2, yG + hK + 8.4, -2, 3.6, 0.5);
  poBeam(s, [-m * 4, yG, 3], [-m * 4, yG + 3, 3], 0.6, POH_WOOD); s.ico(-m * 4, yG + 5, 3, 2.9, 0x86a850, 1, 3); pohWash(s, [-m * 4, yG + 2.8, 3], [m * 7, yG + 2.8, 6], 4, 2);
  // Its roots and pipes go down the stalk, and a lift for the milk.
  for (const [g, rr, c] of [[0.9, 0.6, PO_C.teal], [2.4, 0.45, PO_C.brick], [4.3, 0.7, PO_C.teal]]) poAt(s, 0, 0, 0, g, () => poAt(s, 0, 0, 6.3, 0, () => poRiser(s, 0, y0, y0 + (top - y0) * 0.36, rr, c)));
  const R2 = poGon(10, r[2]), R3 = poGon(10, r[4]), yM = y0 + Math.round((top - y0) * part[1] / F) * F, yN = y0 + Math.round((top - y0) * part[3] / F) * F; poOn(s, R2, 0, yM, 0, () => pohSky(s, 0, 0, L.c, PO_C.red, 3.4)); poOn(s, R3, 3, yN, 0, () => pohOdd(s, 0, 0.9, 0x8fe8c0, 2, 2.2)); for (const i of [1, 5, 8]) poOn(s, R3, i, yN, 0, () => { pohLedge(s, 0, 0, 7, 1.5, L.trim, PO_C.red); });
});
// Upstairs Row: a terrace that moved its front doors up one at a time, and so has never had two of them level.
const pohSpiral = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 4.6, m = L.M(1) < 0.5 ? 1 : -1, top = L.h - 6, per = 10, turns = Math.max(1.6, (top - y0 - 5) / 15), n = Math.round(turns * per), r = (q: number) => 12.4 - 5.6 * q, F = PO_FLOOR;
  pohFoot(s, L, poRect(L.w, L.d, 4), y0, L.c2, L.c);
  // (The drum that they climb narrows with them.)
  const N = 3; for (let i = 0; i < N; i++) { const a = poGon(per, r(i / N) - 1.6), c = poGon(per, r((i + 1) / N) - 1.6); poWalls(s, a, c, y0 + (top - y0) * i / N, y0 + (top - y0) * (i + 1) / N, L.c, PO.GLAZE); }
  for (let i = 0; i < n; i++) {
    const q = i / n, g = m * i / per * Math.PI * 2 + 0.3, R = r(q), y = y0 + 1.2 + (top - y0 - 7) * q, w = 2 * R * Math.tan(Math.PI / per) + 0.9, d = 5.2, h = 4.6, c = POH_HUES[(i * 3 + Math.floor(i / per) + Math.floor(L.M(4) * 8)) % 8], rf = POH_ROOFS[(i + Math.floor(i / 5)) % 5], T = pohStand(Math.sin(g) * R, y, Math.cos(g) * R, g), a = w / 2, o = 2.7, H = poTile(PO.HOME, c === PO_C.cream || c === PO_C.saffron ? PO_TRIM.brick : PO_TRIM.cream);
    // (A house of the row: its gable to the street, its sides, a roof that runs back, a corbel under it, a door with a step, and a chimney.)
    pohFace(s, T, [[-a, 0, o], [a, 0, o], [a, h, o], [-a, h, o]], 2, 1, c, H, i * 4); pohFace(s, T, [[-a, h, o], [a, h, o], [0, h + 3.4, o]], 2, 1, c, PO.GLAZE);
    pohFace(s, T, [[a, 0, o], [a, 0, o - d], [a, h, o - d], [a, h, o]], 2, 1, c, H, i * 4 + 9); pohFace(s, T, [[-a, 0, o - d], [-a, 0, o], [-a, h, o], [-a, h, o - d]], 2, 1, c, H, i * 4 + 6);
    pohFace(s, T, [[a + 0.3, h - 0.3, o + 0.6], [a + 0.3, h - 0.3, o - d], [0, h + 3.5, o - d], [0, h + 3.5, o + 0.6]], 2, 1, rf, PO.SCALE); pohFace(s, T, [[-a - 0.3, h - 0.3, o - d], [-a - 0.3, h - 0.3, o + 0.6], [0, h + 3.5, o + 0.6], [0, h + 3.5, o - d]], 2, 1, rf, PO.SCALE);
    pohFace(s, T, [[-a, -2.8, o - 4], [a, -2.8, o - 4], [a, 0, o + 1.5], [-a, 0, o + 1.5]], 2, 1, poDark(L.c2, 0.8), PO.GLAZE); pohFace(s, T, [[-a, 0, o + 1.5], [a, 0, o + 1.5], [a, 0, o], [-a, 0, o]], 1, 1, L.trim); poFine(s, () => { for (const k of [-1, 1]) pohFace(s, T, k > 0 ? [[a, -2.8, o - 4], [a, 0, o - 4], [a, 0, o + 1.5]] : [[-a, -2.8, o - 4], [-a, 0, o + 1.5], [-a, 0, o - 4]], 1, 1, poDark(L.c2, 0.65));
    pohFace(s, T, [[-0.8, 0, o + 0.08], [0.8, 0, o + 0.08], [0.8, 2.6, o + 0.08], [-0.8, 2.6, o + 0.08]], 2, 2, POH_HUES[(i * 5 + 1) % 8] === c ? PO_C.ink : POH_HUES[(i * 5 + 1) % 8], poTile(PO.FLAP, PO_TRIM.cream)); });
    { const p = T(a * 0.72, 2.3, o + 1.1); pohLamp(s, p[0], p[1], p[2], 0.85); }
    if (i % 3 === 1) pohBox(s, T, a * 0.6, h + 1, -0.6, 1, 3.4, 1, PO_C.brick, PO_C.dark);
  }
  // On top, the last to move: number 1, with the only garden.
  const R = poGon(per, 7.4); pohTurf(s, R, top + 0.8, 1.8, 0.75); pohFence(s, poGrow(R, -0.2), top + 0.8); pohHouse(s, pohStand(-m * 0.8, top + 0.8, -0.6, 0.35), 8.6, 7, 6, 4.2, PO_C.cream, PO_C.red, PO_C.teal, 6); pohFlag(s, m * 5, top + 0.8, 2.4, 6, 0.5); pohWash(s, [m * 5, top + 3.8, 2.4], [-m * 3, top + 3.8, 5.4], 4, 1);
  for (const [x, z] of [[-13.4, 13], [13.4, 13], [13.4, -13], [-13.4, -13]]) poFine(s, () => poTubTree(s, x, y0 + 0.1, z, 4.6, PO_C.red));
});

const POH_LIVED: Pick<BuildingType, "years" | "mats" | "corner"> = { years: [1, 99], mats: ["tile"], corner: "may" };
export const SCIFIHOME_TYPES: Record<string, BuildingType> = {
  pohStack: { draw: pohStack, ...POH_LIVED, width: [16, 16], depth: [16, 16], floors: [9, 18] },
  pohFirst: { draw: pohFirst, ...POH_LIVED, width: [16, 16], depth: [16, 16], floors: [13, 20] },
  pohPosted: { draw: pohPosted, ...POH_LIVED, width: [16, 16], depth: [16, 16], floors: [11, 18] },
  pohDove: { draw: pohDove, ...POH_LIVED, width: [16, 16], depth: [16, 16], floors: [9, 14] },
  pohUpside: { draw: pohUpside, ...POH_LIVED, width: [16, 16], depth: [16, 16], floors: [7, 9] },
  pohHalf: { draw: pohHalf, ...POH_LIVED, width: [33.2, 33.2], depth: [16, 16], floors: [11, 18] },
  pohLoop: { draw: pohLoop, ...POH_LIVED, width: [33.2, 33.2], depth: [16, 16], floors: [12, 20] },
  pohProp: { draw: pohProp, ...POH_LIVED, width: [33.2, 33.2], depth: [16, 16], floors: [14, 24] },
  pohCaravan: { draw: pohCaravan, ...POH_LIVED, width: [33.2, 33.2], depth: [16, 16], floors: [8, 14] },
  pohHoles: { draw: pohHoles, ...POH_LIVED, width: [33.2, 33.2], depth: [16, 16], floors: [10, 15] },
  pohLuggage: { draw: pohLuggage, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [15, 22] },
  pohDrawers: { draw: pohDrawers, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 19] },
  pohValley: { draw: pohValley, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [10, 17] },
  pohVillage: { draw: pohVillage, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 21] },
  pohSpiral: { draw: pohSpiral, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 22] },
};
