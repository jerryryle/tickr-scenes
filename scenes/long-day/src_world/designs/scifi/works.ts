// Overpost's works: the buildings that make things. Each is one big object from a desk, a
// kitchen or a post room, grown to the size of a building, with rooms in it. The kit and its guide are in scifi.ts.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { plBreathe, plHammer, plPuff, plSlide, plTurn } from "../../../src/city-scifi/moving.ts";
import { PO_BAY, PO_FLOOR, poAt, poBand, poBeam, poBlock, poDark, poDisc, poFine, poFrame, poGon, poGrow, poLedge, poLid, poLit, poMix, poMove, poOn, poPanel, poRect, poRound, poScale, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAwning, poBalcony, poCowl, poEntrance, poFlag, poHip, poHoist, poHoop, poLot, poParcel, poRiser, poRoundel, poShop, poStampOut, poTubTree, poVault } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

// ---- pieces ----
const POW_ROOF = 0xcdb890, POW_GLASS = 0xa8d8c0, POW_DOUGH = 0xf3d98a, POW_GLUE = 0xfaf0d8, POW_SOUP = 0xe8843a, POW_SHIP_WHITE = 0xf4f4f0, POW_RYDER = 0xce1126;
// Letters as strokes [x0, y0, x1, y1] on a grid 4 wide and 6 high, two triangles a stroke.
const POW_GLYPH: Record<string, number[][]> = {
  S: [[0, 5, 4, 6], [0, 3.5, 1, 5], [0, 2.5, 4, 3.5], [3, 1, 4, 2.5], [0, 0, 4, 1]], O: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 5, 3, 6], [1, 0, 3, 1]], U: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 0, 3, 1]],
  P: [[0, 0, 1, 6], [1, 5, 4, 6], [3, 3.5, 4, 5], [1, 2.5, 4, 3.5]], N: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 3.4, 1.8, 5], [1.6, 2.2, 2.4, 3.9], [2.2, 1, 3, 2.7]], T: [[0, 5, 4, 6], [1.5, 0, 2.5, 5]],
  R: [[0, 0, 1, 6], [1, 5, 3.4, 6], [3, 3.4, 4, 5.2], [1, 2.5, 3.4, 3.5], [2, 1.4, 3, 2.5], [2.9, 0, 4, 1.5]], Y: [[0, 3.4, 1, 6], [3, 3.4, 4, 6], [0, 2.6, 4, 3.4], [1.5, 0, 2.5, 2.6]], D: [[0, 0, 1, 6], [1, 5, 3.4, 6], [3, 1, 4, 5], [1, 0, 3.4, 1]],
  E: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 2.6, 3.4, 3.5], [1, 0, 4, 1]], G: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 0, 4, 1], [3, 1, 4, 3.2], [2, 2.3, 3, 3.2]], L: [[0, 0, 1, 6], [1, 0, 4, 1]],
};
// A word in those letters, lit after dark, h high on a wall, its middle at x and its foot at y, `o` m off it. A letter and its gap are 0.83 h wide.
function powWord(s: Batch, word: string, x: number, y: number, h: number, c: number, o: number) {
  const u = h / 6;
  poLit(s, "own", () => { for (let i = 0; i < word.length; i++) { const q = x + (i - word.length / 2) * 5 * u + u / 2; for (const [a, b, e, f] of POW_GLYPH[word[i]] ?? []) poPanel(s, q + (a + e) / 2 * u, y + b * u, (e - a) * u, (f - b) * u, c, -1, o); } });
}
// A turned shape about the line from `p` along `v` (a length of 1): `prof` is [how far along, radius] pairs, always onwards. `col` paints each length.
function powTurn(s: Batch, p: PoP3, v: PoP3, prof: readonly (readonly [number, number])[], col: (i: number) => number, seg = 12) {
  s.skin(prof.map(([t]) => [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t]), (i) => prof[i][1], col, seg);
}
// A flat disc of radius r round p that faces along v (a length of 1, not straight up or down).
function powCap(s: Batch, p: PoP3, v: PoP3, r: number, c: number, seg = 12) {
  const l = Math.hypot(v[0], v[2]), a = [v[2] / l, 0, -v[0] / l], b = [v[1] * a[2] - v[2] * a[1], v[2] * a[0] - v[0] * a[2], v[0] * a[1] - v[1] * a[0]];
  s.poly(Array.from({ length: seg }, (_, i) => { const g = i / seg * Math.PI * 2, m = Math.cos(g) * r, n = Math.sin(g) * r; return [p[0] + a[0] * m + b[0] * n, p[1] + a[1] * m + b[1] * n, p[2] + a[2] * m + b[2] * n]; }), null, c);
}
// A soft ball, squashed by `sy`: clouds, steam and knobs.
const POW_BALL: [number, number][] = [[0, 0], [0.62, 0.11], [0.98, 0.4], [0.9, 0.72], [0.5, 0.94], [0, 1]];
const powBall = (s: Batch, x: number, y: number, z: number, r: number, c: number, sy = 1, seg = 8) => s.lathe("powball", POW_BALL, x, y - r * sy, z, r, r * sy * 2, c, seg);
// A ring of rope round (x, y, z), tipped by `tip` towards `way`, rx and rz its half widths.
function powLoop(s: Batch, x: number, y: number, z: number, rx: number, rz: number, tip: number, way: number, t: number, c: number, n = 14, seg = 4) {
  s.skin(Array.from({ length: n + 1 }, (_, i) => { const g = i / n * Math.PI * 2, u = Math.cos(g), v = Math.sin(g); return [x + u * rx, y + tip * (u * Math.cos(way) + v * Math.sin(way)), z + v * rz]; }), () => t, () => c, seg);
}
// The ground floor's openings along a wall from x0 to x1, one to about 5.5 m, that leave the delivery door at `door` clear: a works has
// hatches, louvres and tall windows where a shop has goods. A wall that faces the next lot has `flat` ones.
function powFronts(s: Batch, x0: number, x1: number, door: number | null, pick: number, h: number, c: number, c2: number, flat = false) {
  const one = (x: number, w: number, k: number) => {
    if (flat) poPanel(s, x, 0.7, w, h - 1.6, c2, poTile(PO.LOUVRE, PO_TRIM.cream), 0.05);
    else if (k === 0) { poPanel(s, x, 0, w, h - 0.6, c2, poTile(PO.FLAP, PO_TRIM.cream), 0.08); poFine(s, () => poFrame(s, x, 0, w, h - 0.6, 0.35, 0.4, PO_C.cream, false)); }
    else if (k === 1) { poPanel(s, x, 0.7, w, h - 1.3, PO_C.cream, poTile(PO.GRID, PO_TRIM.cream), 0.08, 2, 1); poFine(s, () => poFrame(s, x, 0.7, w, h - 1.3, 0.3, 0.35, c2)); }
    else if (k === 2) { poPanel(s, x, 0.7, w, h - 1.6, c2, poTile(PO.LOUVRE, PO_TRIM.cream), 0.3); poFine(s, () => poAwning(s, x, h - 0.4, w + 0.4, 1.3, c2)); }
    else if (k === 3) { poPanel(s, x, 0, w * 0.94, h - 0.7, PO_C.cream, poTile(PO.SHOP, PO_TRIM.cream), 0.07, 2, 2); s.boxOpen(5, x, h - 0.35, 0.35, w + 0.3, 0.6, 0.7, c2); poFine(s, () => poParcel(s, x + w * 0.2, 0, 1.0, 1.2, PO_C.kraft, 0.3)); }
    else poFine(s, () => poShop(s, x, 0, w, 3.4, [4, 8, 6, 11][(pick + Math.round(Math.abs(x))) % 4], c, c2));
  };
  const run = (a: number, b: number, i0: number) => { const n = Math.floor((b - a) / 5); for (let i = 0; i < n; i++) { const w = (b - a) / n; one(a + (i + 0.5) * w, w - 1.3, (pick + (i0 + i) * 3) % 5); } return n; };
  if (door === null) run(x0, x1, 0); else run(door + 2.7, x1, run(x0, door - 2.7, 0));
}
// A works' ground floor on ring R up to y1: walls, a ledge, a lid, its openings on all four sides and the delivery entrance in front.
function powFoot(s: Batch, L: PoLot, R: PoRing, y1: number, c: number, c2: number) {
  poWalls(s, R, R, 0, y1, c, PO.GLAZE); poLedge(s, R, y1 - 0.3, 0.7, 0.8, L.trim); poLid(s, R, y1 + 0.02, POW_ROOF);
  const h = Math.min(4.4, y1 - 0.5);
  for (let k = 0; k < 4; k++) poOn(s, R, k * 2, 0, 0, (l) => { powFronts(s, -l / 2 + 0.6, l / 2 - 0.6, k ? null : L.door, Math.floor(L.M(40 + k) * 5), h, c, c2, L.shut(k)); if (!k) poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, c2)); });
}
// A parked ship, `top` over a belly of colour `c`, 9.4 m long, its nose to +z and its belly's foot at y. About 90 triangles, 56 from afar.
export function powShip(s: Batch, x: number, y: number, z: number, yaw: number, top: number, c: number) {
  poAt(s, x, y, z, yaw, () => {
    s.skin([[0, 1.85, -4.3], [0, 1.85, 2.2], [0, 1.45, 4.8]], (i) => [1.2, 1.3, 0.05][i], () => top, 4); s.boxFaces(0b010100, 0, 2.7, 2.5, 1.4, 0.8, 1.55, PO_C.ink); s.skin([[0, 1.2, -4.1], [0, 1.2, 4.1]], (i) => (i ? 0.3 : 1.42), () => c, 4);
    poFine(s, () => { s.skin([[0, 1.7, -4.4], [0, 1.75, -4.1], [0, 1.75, 2.4], [0, 1.6, 4.1], [0, 1.4, 5]], (i) => [0.9, 1.45, 1.5, 1.0, 0.05][i], () => top, 5);
    s.skin([[0, 1.3, -4.2], [0, 1.3, 2.4], [0, 1.25, 4.2]], (i) => [1.4, 1.43, 0.3][i], () => c, 4);
    s.boxOpen(5, 0, 2.75, 2.5, 1.5, 0.8, 1.6, PO_C.ink); for (const q of [-1, 1]) s.box(q * 1.45, 1.6, -2.6, 0.8, 0.24, 1.8, c); });
  });
}

// ---- great lots ----
// The Bureau of Mild Weather. The town left the ground's climate behind when it moved up, so it makes its own and must tie each batch down.
const powWeather = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.4, R = poRound(L.w, L.d, 5), B = poRound(L.w - 5, L.d - 5, 7), T = poScale(B, 0.86), h = L.h, m = L.M(1) < 0.5 ? 1 : -1, flats = [2, 5, 8, 11];
  poWalls(s, R, R, 0, y1, L.c2, PO.GLAZE); poLedge(s, R, y1 - 0.3, 0.7, 0.8, L.trim); poLid(s, R, y1 + 0.02, POW_ROOF);
  for (let k = 0; k < 4; k++) poOn(s, R, flats[k], 0, 0, (l) => { powFronts(s, -l / 2, l / 2, k ? null : L.door, k + Math.floor(L.M(4) * 5), 4.2, L.c2, L.c, L.shut(k)); if (!k) poFine(s, () => poEntrance(s, L.door, 0, L.c2, L.trim, PO_C.red)); });
  poBlock(s, B, T, y1, h, L.c, poTile(PO.PORT, PO_TRIM.cream), POW_ROOF); poLedge(s, T, h - 0.5, 1.2, 1.1, L.trim); poBand(s, T, h - 3, 2, PO_C.teal, poTile(PO.ZIGZAG, PO_TRIM.cream));
  // The basin that catches the rain.
  const P = poGon(10, 6.5), Q = poGon(10, 8.5); poWalls(s, P, Q, h, h + 2.4, L.c2, PO.GLAZE); poLid(s, poGon(10, 8), h + 2.45, 0x6fa8b8); poFine(s, () => { poLedge(s, Q, h + 2.2, 0.3, 0.5, L.trim); });
  // The cloud: flat and grey below, piled up above, and straining to one side.
  const cx = m * 2, cy = h + 13.5, white = 0xfdf6e4, grey = 0x9fb0b8;
  const balls = [[0, -1.6, 0, 11.5, grey, 0.42], [-9, -0.6, 1.5, 6.6, grey, 0.62], [9.4, -0.6, -1, 7, grey, 0.6], [-7.5, 1.4, -2, 7.4, white, 0.86], [1.5, 3.6, 0.5, 9, white, 0.86], [9, 1.8, 1.5, 6.6, white, 0.9], [-1, 0.8, 6.5, 7, white, 0.75], [2, 1, -7, 7, white, 0.75], [6, 7.6, -1.5, 5.4, white, 0.95]], sky = s.mark();
  for (const [x, y, z, r, c, k] of balls) { if (c === grey) poLit(s, "dim", () => powBall(s, cx + m * x, cy + y, z, r, c, k, 8)); else powBall(s, cx + m * x, cy + y, z, r, c, k, 8); }
  for (const [x, y, z, r, , k] of balls) s.dropInside(sky, cx + m * x, cy + y, z, r, k);   // (What no eye can reach, inside another ball.)
  // Its lightning is on a string: it drops at once and is wound slowly back in.
  plHammer(s, [0, -7.4, 0], 9, () => poLit(s, "own", () => { const x = cx + m * 6.4, y = cy - 3.4, Z = 1.6; for (const [a, q, e, f] of [[0, 3.4, 1.8, -0.2], [1.8, 0.2, -0.6, -0.4], [-0.6, -0.2, 0.9, -4.2]]) for (const k of [-1, 1]) { const P = [[x + a - 0.8, y + q, Z + 5], [x + e - 0.6, y + f, Z + 5], [x + e + 0.6, y + f, Z + 5], [x + a + 0.8, y + q, Z + 5]]; s.poly(k > 0 ? P : [...P].reverse(), null, PO_C.saffron); } }), L.M(6));
  // Its ropes and their winches, and two straps over it like a parcel's string.
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { poBeam(s, [x * 12, h + 0.6, z * 12], [cx + x * 9.5, cy - 1.4, z * 6.4], 0.42, PO_C.red); s.boxFaces(0b110011, x * 12, h + 1.1, z * 12, 1.3, 1.3, 1.3, PO_C.brass); poFine(s, () => s.cyl(x * 12, h + 1.1, z * 12, 0.9, 1.6, PO_C.brass, 8, 0, Math.PI / 2)); }
  for (const [q, y] of [[-6.5, 8.1], [6, 13.1]]) { const x = cx + m * q; s.skin([[cx + m * q * 1.35, h + 1, 12.4], [x, cy - 0.4, 9.6], [x, cy + y * 0.62, 6.6], [x, cy + y * 0.94, 2.6], [x, cy + y * 0.98, -2.4], [x, cy + y * 0.7, -7.2], [x, cy - 0.4, -9.8], [cx + m * q * 1.35, h + 1, -12.4]], () => 0.42, () => PO_C.red, 4); }
  for (const k of [0, 1, 2]) plPuff(s, [0, -7, 0], 1.6, () => { for (let i = 0; i < 3; i++) { const g = i * 2.1 + k, q = 1.6 + i * 1.3, y = h + 9.6 + (i * 3.7) % 1.6; poBeam(s, [Math.cos(g) * q, y, Math.sin(g) * q], [Math.cos(g) * q, y + 2.4, Math.sin(g) * q], 0.34, 0x5a9ac0); } }, k / 3, 0.3);
  for (const k of [0, 2]) poOn(s, B, flats[k], y1, 0, () => { poBalcony(s, -m * 5, F, 7, 1.8, L.trim); poRoundel(s, m * 5, Math.max(4, (h - y1) * 0.5), 2.6, PO_C.ink); });
  poOn(s, B, flats[1], y1, 0, () => poRiser(s, 3, 0.1, Math.max(3, h - y1 - 4), 0.7, PO_C.teal));
});
// The SOUP™ works. It bought the word in 1958, so it puts the word on every side, under the tureen the whole firm is run from.
const powSoup = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, R = poRect(L.w, L.d, 3), h = L.h, m = L.M(1) < 0.5 ? 1 : -1, B = poRect(L.w - 4, L.d - 4, 3), T = poScale(B, 0.92), sign = h - 8.4;
  powFoot(s, L, R, y1, L.c2, L.c);
  poWalls(s, B, T, y1, h, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLid(s, T, h, POW_ROOF); poLedge(s, T, h - 0.3, 1, 1, L.trim);
  // The word, on a belt round the top.
  const G = poGrow(T, 0.9); poWalls(s, G, G, sign - 0.8, h - 1.1, PO_C.cream, PO.BLANK); poLid(s, G, sign - 0.8, poDark(PO_C.cream, 0.5), true); poLid(s, G, h - 1.1, PO_C.cream);
  for (const i of [0, 2, 4, 6]) poOn(s, G, i, sign, 0, () => { powWord(s, "SOUP", -2.1, 0, 5.2, PO_C.red, 0.08); for (const [x, y, w, k] of [[7.4, 4.6, 2, 0.6], [7.4, 2.7, 0.6, 1.9], [9.1, 2.7, 0.6, 2.5], [11.1, 2.7, 0.6, 2.5], [10.1, 3.7, 0.7, 1.1]]) poLit(s, "own", () => poPanel(s, x, y, w, k, PO_C.red, -1, 0.08)); });
  // The tureen on its cradle, tipped to a corner of the street.
  const t = 0.62, a = 0.9, v: PoP3 = [m * Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)], p: PoP3 = [-m * 3.4, h + 2.2, -4], at = (q: number): PoP3 => [p[0] + v[0] * q, p[1] + v[1] * q, p[2] + v[2] * q];
  powTurn(s, p, v, [[-1, 5.6], [0.2, 4.6], [0.9, 4.8], [2.6, 8.6], [5, 11], [6, 11.5], [8, 11.7], [10, 11.2], [10.3, 12.4], [11.3, 12.4], [11.4, 11.4]], (i) => (i < 2 ? PO_C.ink : i === 5 ? PO_C.red : i > 6 ? PO_C.ink : PO_C.cream), 12);
  poLit(s, "own", () => powCap(s, at(11.2), v, 11.6, POW_SOUP, 14)); for (const [x, z, r] of [[-4, 3, 1.6], [3, 5, 1.2], [2, -4, 1.9], [-3, -5, 1.1]]) { const q = at(11.3); poFine(s, () => s.ico(q[0] + x, q[1] - (v[0] * x + v[2] * z) / v[1], q[2] + z, r, r > 1.5 ? PO_C.red : PO_C.leaf, 0.7)); }
  for (const k of [-1, 1]) { const w: PoP3 = [v[2] / Math.sin(t) * k, 0, -v[0] / Math.sin(t) * k], q = at(6.5), e = (o: number, u: number): PoP3 => [q[0] + w[0] * o + v[0] * u, q[1] + v[1] * u, q[2] + w[2] * o + v[2] * u]; s.skin([e(11, -2.6), e(14, -2.2), e(15, 0.4), e(14, 2.8), e(11, 3)], () => 0.85, () => PO_C.ink, 4); }
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) poBeam(s, [x * 9 + p[0] * 0.3, h, z * 9], [p[0] + x * 4, h + (x === m || z > 0 ? 3.6 : 7.5), p[2] + z * 4], 0.9, L.c2);
  for (const k of [0, 1, 2]) plPuff(s, [m * 3, 12, 2], 8, () => { const q = at(12); s.ico(q[0] + (k - 1) * 4, q[1] + 1.5, q[2] + (k % 2) * 4 - 1, 2.8, 0xfff4dc, 0.9); }, k / 3 + L.M(8) / 3);
  // Its lid hangs from a mast behind it.
  const hx = -m * 11, hz = -11, lx = hx + m * 8.4, lz = hz + 7.5, ly = h + 20.6; poBeam(s, [hx, h, hz], [hx, h + 27, hz], 1.3, L.c2); poBeam(s, [hx - m, h + 26.4, hz - 1], [hx + m * 10, h + 27.6, hz + 9], 0.9, L.c2);
  poBeam(s, [lx, ly + 5.4, lz], [lx, h + 27.4, lz], 0.3, PO_C.dark); powTurn(s, [lx, ly, lz], [0, 1, 0], [[-0.6, 7.8], [0.2, 7.8], [2.6, 5.8], [3.8, 2], [4.2, 0.8], [4.8, 1.5], [5.6, 0.02]], (i) => (i === 0 || i > 3 ? PO_C.ink : PO_C.cream), 12); poLid(s, poGon(12, 7.8, lx, lz), ly - 0.6, poDark(PO_C.cream, 0.6), true);
  for (const i of [0, 4]) poOn(s, B, i, y1, 0, () => { if (h - y1 > 20) { poBalcony(s, -5, F * 2, 8, 1.8, L.trim); poBalcony(s, 6, F * 3, 8, 1.8, L.trim); } });
  poOn(s, B, 2, y1, 0, () => { poRiser(s, -4, 0.1, sign - y1 - 2, 0.9, PO_C.apricot); poRiser(s, -1.6, 0.1, sign - y1 - 4, 0.6, PO_C.teal); });
});
// Second Wind, the bellows. It sells used draughts, and pumps the air that moves people through the tubes.
const powBellows = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, R = poRect(L.w, L.d, 3), h = L.h, m = L.M(1) < 0.5 ? 1 : -1, out = poRect(L.w - 2, L.d - 4, 7), inn = poScale(out, 0.7), y0 = y1 + 2.4, n = Math.max(3, Math.round((h - 2.6 - y0) / 7.2)), each = (h - 2.6 - y0) / n, lean = (y: number) => -m * 3 * ((y - y0) / (h - y0)) ** 1.6;
  powFoot(s, L, R, y1, L.c2, L.c);
  const foot = poGrow(out, 0.8); poBlock(s, foot, foot, y1, y0, L.trim, PO.BLANK, L.trim);
  const pleat = (i: number, tile: number) => {
    const a = y0 + i * each, q = a + each * 0.5, z = a + each, A = poMove(inn, lean(a), 0), Q = poMove(out, lean(q), 0), Z = poMove(inn, lean(z), 0);
    poWalls(s, A, Q, a, q - 0.5, poDark(L.c, 0.72), PO.BLANK); poWalls(s, Q, Q, q - 0.5, q + 0.5, PO_C.cream, PO.BLANK); poWalls(s, Q, Z, q + 0.5, z, L.c, tile, PO_BAY, each * 0.6);
  };
  for (let i = 0; i + 1 < n; i++) pleat(i, poTile(PO.SLOT, PO_TRIM.cream));
  // Nobody lives in the top pleat, which breathes, and carries the top board with the strap to pull it by.
  const beat = L.M(6), tx = lean(h), top = poMove(foot, tx, 0); plBreathe(s, [0, h - 2.6 - each, 0], "y", 0.45, 6, () => pleat(n - 1, PO.BLANK), beat);
  plSlide(s, [0, 0.45 * each, 0], 6, () => {
    poWalls(s, top, top, h - 2.6, h, L.trim, PO.BLANK); poLid(s, top, h - 2.6, poDark(L.trim, 0.5), true); poLid(s, top, h, L.c2); poWalls(s, poGrow(top, 0.05), poGrow(top, 0.05), h - 1.9, h - 0.8, PO_C.red, PO.BLANK);
    s.skin([[tx - 8, h - 0.3, 0], [tx - 7.4, h + 4.6, 0], [tx - 3, h + 7, 0], [tx + 3, h + 7, 0], [tx + 7.4, h + 4.6, 0], [tx + 8, h - 0.3, 0]], () => 1.35, () => L.c2, 4);
  }, beat);
  // The nozzle climbs one side and blows over the street.
  const nx = m * (L.w / 2 - 2.6), ny = Math.max(17, y1 + (h - y1) * 0.62);
  s.skin([[nx, y1 - 0.2, 8], [nx, ny - 4, 8], [nx + m * 0.4, ny - 1.4, 8.8], [nx + m * 0.6, ny, 11.4], [nx + m * 0.6, ny + 0.3, 14], [nx + m * 0.6, ny + 0.5, 18.6]], (i) => [2.2, 2.2, 2.2, 2.1, 1.9, 3.6][i], (i) => (i === 4 ? PO_C.brass : PO_C.teal), 10);
  powCap(s, [nx + m * 0.6, ny + 0.5, 18.4], [0, 0, 1], 3.4, PO_C.dark); poLit(s, "own", () => powCap(s, [nx + m * 0.6, ny + 0.5, 18.5], [0, 0, 1], 2.2, PO_C.saffron));
  poFine(s, () => { for (const y of [y1 + 3, y1 + 7]) powTurn(s, [nx, y, 8], [0, 1, 0], [[0, 2.2], [0.05, 2.75], [0.9, 2.75], [0.95, 2.2]], () => PO_C.brass, 10); });
});
// The Ryder depot. A yard needed ground, so the ships are kept on shelves.
const powDepot = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.6, R = poRect(L.w, L.d, 3), m = L.M(1) < 0.5 ? 1 : -1, each = 7.4, n = Math.max(2, Math.min(4, Math.round((L.h - y1 - 9) / each))), S = poRect(L.w - 1, L.d - 1, 4), top = y1 + n * each;
  powFoot(s, L, R, y1, POW_SHIP_WHITE, POW_RYDER);
  const core = poRect(13, 13, 2); poWalls(s, core, core, y1, top + 9, PO_C.cream, poTile(PO.RIBBON, PO_TRIM.red)); poLid(s, core, top + 9, POW_ROOF); poLedge(s, core, top + 8.6, 0.8, 0.9, POW_RYDER);
  for (let i = 1; i <= n; i++) { const y = y1 + i * each; poWalls(s, S, S, y - 0.9, y, POW_RYDER, poTile(i % 2 ? PO.AIRMAIL : PO.BLANK, PO_TRIM.cream), 2, 1); poLid(s, S, y - 0.9, 0x9a8a78, true); poLid(s, S, y, 0xe0cda4); }
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) poBeam(s, [x * 12.6, y1, z * 12.6], [x * 12.6, top - 0.5, z * 12.6], 1.1, PO_C.ink);
  // The ships, their noses out over the street above where a ship hovers at the door, with a few shelves left bare.
  for (let i = 0; i <= n; i++) for (let k = 0; k < 4; k++) for (const q of [-1, 1]) {
    const y = y1 + i * each + 0.1, u = L.M(60 + i * 8 + k * 2 + (q > 0 ? 1 : 0)); if (u < (k === 2 ? 0.85 : n < 4 ? 0.3 : i ? 0.6 : 0.8)) continue;
    const yaw = k * Math.PI / 2, a = q * 5.3, o = y > 15 ? 13.2 : 10.4; powShip(s, Math.sin(yaw) * o + Math.cos(yaw) * a, y, Math.cos(yaw) * o - Math.sin(yaw) * a, yaw, POW_SHIP_WHITE, POW_RYDER);
  }
  // The sign, on the roof, both ways along the street.
  poAt(s, 0, top + 9.8, 0, 0, () => { s.box(0, 4, 0, 27, 8, 1.6, POW_RYDER); s.box(0, 8.2, 0, 28, 0.6, 2.2, POW_SHIP_WHITE); s.box(0, -0.2, 0, 28, 0.6, 2.2, POW_SHIP_WHITE); });
  for (const k of [0, Math.PI]) poAt(s, 0, top + 9.8, 0, k, () => powWord(s, "RYDER", 0, 1.4, 5.2, POW_SHIP_WHITE, 0.9));
  for (const i of [2, 6]) poOn(s, core, i, top + 0.6, 0, () => { poPanel(s, 0, 0, 9, 5, POW_RYDER, -1, 0.1); powWord(s, "RYDER", 0, 1.6, 1.9, POW_SHIP_WHITE, 0.16); });
  poHoist(s, m * 11, top, 11, m * Math.PI / 4, 5, 5, PO_C.ink);
});
// The Lunar Dumb Waiter. Somebody sent up for a cheese in 1931, and the rope has not come to an end yet.
const powWaiter = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, R = poRect(L.w, L.d, 5), h = L.h, B = poRect(L.w - 6, L.d - 6, 4), T = poScale(B, 0.7), wy = h + 15, r = 6.6, m = L.M(1) < 0.5 ? 1 : -1;
  powFoot(s, L, R, y1, L.c2, L.c);
  poWalls(s, B, T, y1, h, L.c, poTile(PO.ARCH, PO_TRIM.cream), 4, 4.4); poLid(s, T, h, POW_ROOF); poLedge(s, T, h - 0.4, 1.2, 1.1, L.trim);
  // The great serving hatch, open on the street.
  poOn(s, T, 0, h - 9.4, 0, () => { s.boxOpen(5, 0, 3.6, 0.7, 11, 8.4, 2.6, L.c2); poLit(s, "lamp", () => poPanel(s, 0, 0.6, 8.4, 6, PO_C.lamp, -1, 2.04)); poFrame(s, 0, 0.6, 8.4, 6, 0.7, 2.6, L.trim); poPanel(s, 0, 4.4, 8.4, 2.2, PO_C.red, poTile(PO.LOUVRE, PO_TRIM.cream), 2.2); });
  // The headframe: four legs that lean together under the wheel.
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) poBeam(s, [x * 10, h, z * 8], [x * 1.6, wy + 0.4, z * 1.9], 1.2, PO_C.red);
  for (const q of [0.35, 0.68]) { const x = 10 - 8.4 * q, z = 8 - 6.1 * q, y = h + 15.4 * q; for (const k of [-1, 1]) { poBeam(s, [-x, y, k * z], [x, y, k * z], 0.7, PO_C.cream); poBeam(s, [k * x, y, -z], [k * x, y, z], 0.7, PO_C.cream); } }
  // The wheel, its spokes and the rope, which goes up out of sight.
  plTurn(s, [0, wy, 0], "z", -16 * m, () => {
    s.skin(Array.from({ length: 15 }, (_, i) => [Math.cos(i / 14 * Math.PI * 2) * r, wy + Math.sin(i / 14 * Math.PI * 2) * r, 0]), () => 0.75, () => (L.c === PO_C.saffron ? PO_C.ink : PO_C.saffron), 4);
    for (let i = 0; i < 4; i++) { const g = i * Math.PI / 4, x = Math.cos(g) * r, y = Math.sin(g) * r; poBeam(s, [-x, wy - y, 0], [x, wy + y, 0], 0.45, PO_C.cream); }
  });
  s.cyl(0, wy, 0, 1.3, 4.4, PO_C.brass, 6, Math.PI / 2);
  poBeam(s, [m * r, wy, 0], [m * r, wy + 170, 0], 0.5, PO_C.cream); poBeam(s, [-m * r, wy, 0], [-m * 5, h, 0], 0.5, PO_C.cream);
  // The waiter itself on its way up, with the moon on its doors.
  const cy = wy + 10; plSlide(s, [0, 20, 0], 24, () => poAt(s, m * r, cy, 0, 0, () => {
    const C = poRect(6, 5), E = poGrow(C, 0.5); for (const [lo, hi, c] of [[0, 0.6, PO_C.cream], [6.6, 7.3, PO_C.cream]]) poBlock(s, E, E, lo, hi, c, PO.BLANK, c); poWalls(s, C, C, 0.6, 6.6, PO_C.ink, PO.BLANK); poWalls(s, E, poScale(E, 0.05), 7.3, 10, PO_C.red, PO.BLANK);
    for (const k of [0, 2]) poOn(s, C, k, 3.6, 0, () => { poLit(s, "own", () => poDisc(s, 0, 0, 2, PO_C.saffron, -1, 0.08, 10)); poDisc(s, 0.9, 0.5, 1.6, PO_C.ink, -1, 0.14, 10); });
  }), L.M(3));
  poOn(s, B, 4, y1, 0, () => { poBalcony(s, 0, F, 10, 1.8, L.trim); poRiser(s, 9, 0.1, 12, 0.7, PO_C.teal); }); poOn(s, B, 2, y1, 0, () => poRiser(s, -6, 0.1, 14, 0.6, PO_C.brick));
});

// ---- slabs ----
// The glue works. The town is held up by brackets and good faith, and the good faith is made here.
const powGlueworks = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, R = poRect(L.w, L.d, 2), y1 = F * 1.4, px = m * (L.w / 2 - 8.2), h = L.h, P = (r: number) => poGon(12, r, px, 0), sx = -m * 8, W = 15.5, y2 = y1 + F * Math.max(1, Math.min(3, Math.round(L.floors / 4)));
  powFoot(s, L, R, y1, L.c2, L.c);
  // The pot, its label, and what ran down it.
  const yn = h - 5; poWalls(s, P(8), P(7.2), y1, yn, L.c, poTile(PO.PORT, PO_TRIM.cream)); poWalls(s, P(7.2), P(5.4), yn, yn + 1.8, L.c, PO.BLANK); poWalls(s, P(5.4), P(5.4), yn + 1.8, yn + 3.2, L.trim, PO.BLANK);
  poLid(s, P(7.4), yn + 3.2, poDark(L.trim, 0.5), true); poWalls(s, P(7.4), P(7.4), yn + 3.2, h, L.trim, PO.BLANK); poLid(s, P(7.4), h, L.trim); poLit(s, "dim", () => poLid(s, P(6.6), h + 0.06, POW_GLUE));
  for (const k of [0, Math.PI]) poAt(s, px, Math.max(y1 + 1.6, (y1 + yn) / 2 - 3.6), 0, k, () => { s.boxOpen(5, 0, 3, 7.2, 11, 6, 1.6, PO_C.cream); poPanel(s, 0, 0.3, 10.4, 5.4, PO_C.red, -1, 8.04); poPanel(s, 0, 0.7, 9.6, 4.6, PO_C.cream, -1, 8.08); powWord(s, "GLUE", 0, 1.6, 2.7, PO_C.ink, 8.14); });
  for (let i = 0; i < 7; i++) { const g = i * 0.9 + L.M(5) * 2, q = 7.5, l = 2 + (i * 2.7) % 6.5, x = px + Math.cos(g) * q, z = Math.sin(g) * q; poLit(s, "dim", () => s.skin([[px + Math.cos(g) * 6, h + 0.1, Math.sin(g) * 6], [x, h - 0.1, z], [x, h - l, z], [x, h - l - 1.5, z], [x, h - l - 2, z]], (j) => [1.1, 0.95, 0.6, 0.95, 0.02][j], () => POW_GLUE, 4)); }
  // The brush leans in it and out over the sheds.
  powTurn(s, [px + m * 2.4, h - 1, 0], [-m * 0.5, 0.866, 0], [[0, 3], [5, 2.7], [5.1, 3.1], [9, 2.4], [9.1, 1.5], [12, 1.1], [18, 1.5], [22, 1.7], [23.6, 0.9], [23.7, 0.02]], (i) => (i < 1 ? 0x6a4a3a : i < 4 ? PO_C.brass : L.c2), 8);
  // The sheds, with saw-tooth roofs.
  const Q = poRect(W, L.d - 2, 0, sx), z = L.d / 2 - 1, Y = y2 + 4.2; poWalls(s, Q, Q, y1, y2, L.c2, poTile(PO.ARCH, PO_TRIM.cream), 3.9, F);
  const flip = (p: number[][]) => (m > 0 ? p : [...p].reverse());
  for (let i = 0; i < 3; i++) {
    const a = sx - m * W / 2 + m * i * W / 3, e = a + m * W / 3, uv = [[0, 0], [5, 0], [5, 2], [0, 2]];
    s.poly(flip([[a, y2, z], [e, y2, z], [a, Y, z]]), null, L.c); s.poly(flip([[e, y2, -z], [a, y2, -z], [a, Y, -z]]), null, L.c);
    s.poly(flip([[a, y2, -z], [a, y2, z], [a, Y, z], [a, Y, -z]]), uv, PO_C.cream, poTile(PO.GRID, PO_TRIM.cream)); s.poly(flip([[e, y2, z], [e, y2, -z], [a, Y, -z], [a, Y, z]]), uv, L.roof, PO.SCALE);
  }
});
// Tun & Daughters, the tube works. Glass for people is bent here, and the daughters try each bend for size.
const powTubeworks = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, R = poRect(L.w, L.d, 2), y1 = F * 1.4, h = Math.max(y1 + F * 2, L.h - 14), B = poRect(L.w - 3, L.d - 3), r = 5.4, cy = h + 7.4, turns = 4, N = 10;
  powFoot(s, L, R, y1, L.c2, L.c);
  poBlock(s, B, B, y1, h, L.c, poTile(PO.RIBBON, PO_TRIM.cream), POW_ROOF); poLedge(s, B, h - 0.4, 0.7, 1, L.trim);
  // The coil, lying along the roof in three cradles. One end climbs away and the other goes in at the roof.
  const at = (i: number): PoP3 => { const g = i / N * Math.PI * 2 + Math.PI; return [-m * 12 + m * 23 * i / (turns * N), cy - Math.sin(g) * r, Math.cos(g) * r]; };
  poLit(s, "own", () => s.skin([[-m * 13.6, h - 0.5, -r], ...Array.from({ length: turns * N + 1 }, (_, i) => at(i)), [m * 11.4, cy + 6, -r], [m * 11.4, cy + 13, -r]], () => 1.15, (i) => (i % N === 3 || i === turns * N + 1 ? PO_C.red : i % N === 4 ? PO_C.cream : i % 2 ? POW_GLASS : 0xbfe6d0), 5));
  powTurn(s, [m * 11.4, cy + 12, -r], [0, 1, 0], [[0, 1.8], [1.4, 1.8], [1.45, 0.02]], () => PO_C.red, 6);
  for (const x of [-10, 0, 10]) for (const k of [-1, 1]) { poBeam(s, [x, h, k * 5.6], [x, h + 5, k * 4.4], 0.9, L.c2); poFine(s, () => s.box(x, h + 0.5, k * 3, 1, 1, 5, L.c2)); }
  // Straight lengths stacked end-on to the street.
  for (const k of [0, 2]) poOn(s, B, k, h - 6.6, m * (k ? -8 : 8), () => { for (const [x, y] of [[-3.2, 0], [0, 0], [3.2, 0], [-1.6, 2.75], [1.6, 2.75]]) { poDisc(s, x, y + 1.6, 1.55, PO_C.red, -1, 0.9, 8); poDisc(s, x, y + 1.6, 0.95, POW_GLASS, -1, 1.05, 8); poFine(s, () => poHoop(s, x, y + 1.6, 1.15, 0.4, 1.2, PO_C.red, 10)); } });
  poOn(s, B, 0, y1, -m * 11, () => poStampOut(s, 0, Math.max(9.5, h - y1 - 3), 2.8, 3.4, PO_C.ink, "ladder"));
});
// The Second-Class Choir, a power house. Its chimneys were told in 1911 to smoke in turn, and took it up as singing.
const powChoir = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, R = poRect(L.w, L.d, 2), y1 = F * 1.4, y2 = y1 + F * Math.max(2, Math.round(L.floors * 0.24)), n = 7, B = poRect(L.w - 2, L.d - 3), beat = Math.floor(L.M(2) * n);
  powFoot(s, L, R, y1, L.c2, L.c);
  poWalls(s, B, B, y1, y2, L.c, poTile(PO.ARCH, PO_TRIM.cream), 4.2, y2 - y1); poLedge(s, B, y2 - 0.3, 0.6, 0.8, L.trim); poLid(s, B, y2, POW_ROOF);
  for (const k of [-1, 0, 1]) poVault(s, k * 10.2, 3.2, 9.6, 6.2, y2 + 0.2, 3.4, L.c2, PO.SCALE);
  for (let i = 0; i < n; i++) {
    const x = m * (-13.6 + i * 4.5), H = L.h - i * (L.h - y2 - 6.5) / (n - 0.4), r = 1.95 - i * 0.07, P = (q: number) => poGon(8, q, x, -3.4), c = i % 2 ? L.c : L.c2, sing = (i + beat) % n;
    poWalls(s, P(r * 1.25), P(r), y2, H - 1.8, c, PO.GLAZE); poLit(s, "dim", () => powTurn(s, [x, H - 1.8, -3.4], [0, 1, 0], [[0, r], [0.9, r * 1.45], [1.8, r * 1.45]], () => PO_C.cream, 8)); poLid(s, P(r * 1.4), H, PO_C.dark);
    // (A mouth, wide when it is this one's turn, and its eyes.)
    for (const k of [0, Math.PI]) poAt(s, x, H - 5.4, -3.4, k, () => poDisc(s, 0, 0, sing < 2 ? 1.1 : 0.7, PO_C.dark, -1, r * 0.99 + 0.08, 5));
    for (const k of [0, Math.PI]) poFine(s, () => poAt(s, x, H - 5.4, -3.4, k, () => { const o = r * 0.99 + 0.06; poDisc(s, 0, 0, sing < 2 ? 1.15 : 0.7, PO_C.dark, -1, o, 8); for (const e of [-1, 1]) { poLit(s, "own", () => poPanel(s, e * 0.75, 1.7, 0.95, 1.2, PO_C.lamp, -1, o)); poPanel(s, e * 0.75 + m * 0.15, 1.8, 0.45, 0.6, PO_C.dark, -1, o + 0.04); } }));
    // (Two puffs a chimney, and each chimney's a seventh of the tune after its neighbour's.)
    for (const j of i % 2 ? [0] : [0, 1]) plPuff(s, [m * 2.5, 9, -1], 7, () => s.ico(x, H + 1.4, -3.4, 2.4 - j * 0.6, j ? 0xe4d8c4 : 0xfff4dc, 0.85), (sing / n + j * 0.16) % 1, 0.9);
  }
});
// Stamp & Sons, makers and menders of billboards. New ones are stood in a rack to dry, since one laid flat takes off.
const POW_POSTERS: [number, number][] = [[7, PO_C.red], [11, PO_C.teal], [8, PO_C.ink], [5, PO_C.saffron], [10, PO_C.plum]];   // (each one's picture, by its number in PO_ICON, and its colour)
const powRack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, R = poRect(L.w, L.d, 2), y1 = F * 1.4, h = Math.max(y1 + F * 2, L.h - 15.5), B = poRect(L.w - 2, L.d - 2, 3), gone = Math.floor(L.M(7) * 8), W = 12.4, z = W / 2;
  powFoot(s, L, R, y1, L.c2, L.c);
  poBlock(s, B, B, y1, h, L.c, poTile(PO.GRID, PO_TRIM.cream), POW_ROOF, 5, F); poLedge(s, B, h - 0.4, 0.8, 1.2, L.trim);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 6.4, [u, c] = POW_POSTERS[(i + Math.floor(L.M(3) * 5)) % 5], H = 13 + (i % 2) * 1.6;
    if (i === gone) { poHoist(s, x, h, 0, m > 0 ? 0 : Math.PI, 8.4, 3, PO_C.iron); continue; }   // (One is out for delivery.)
    const mid = (y: number) => x + m * 1.3 * y / H, P = (q: number, y: number, e: number) => [mid(y) + q * 0.5, h + 0.9 + y, e], a = u & 1, d = u >> 1 & 1;
    for (const q of [-1, 1]) {
      const e = q * z, k = e * 0.8, g = q * 1.12;
      poLit(s, "dim", () => s.poly([P(q, 0, e * 1.06), P(q, 0, -e * 1.06), P(q, H + 0.6, -e * 1.06), P(q, H + 0.6, e * 1.06)], null, PO_C.cream));
      s.poly([P(g, H * 0.1, k), P(g, H * 0.1, -k), P(g, H * 0.9, -k), P(g, H * 0.9, k)], [[a, d], [a + 1, d], [a + 1, d + 1], [a, d + 1]], c, poTile(PO.ICONS + (u >> 2), PO_TRIM.cream));
    }
    poFine(s, () => { for (let t = 0; t < 4; t++) { const y = (t + 0.5) * H / 4; s.boxFaces(0b110111, mid(H), h + 0.9 + H + 0.4, -z + (t + 0.5) * W / 4, 1, 1, 1.7, PO_C.cream); for (const q of [-1, 1]) s.boxFaces(0b001111, mid(y), h + 0.9 + y, q * (z + 0.4), 1, 1.8, 1, PO_C.cream); } });
  }
  // The rack's hoops, between the boards.
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 6.2; s.skin([[x, h - 0.2, 7], [x, h + 6, 7], [x, h + 8, 5], [x, h + 8, -5], [x, h + 6, -7], [x, h - 0.2, -7]], () => 0.4, () => PO_C.brass, 3); }
  poOn(s, B, 0, y1, m * 8, () => poRoundel(s, 0, Math.max(3.6, (h - y1) / 2), 2.5, PO_C.wax)); poOn(s, B, 4, y1, 0, () => poBalcony(s, 0, F, 10, 1.2, L.trim));
});
// Quite Frankly, who service franking lasers. Nobody has ever bought a small one, so the sign on the roof is a sample.
const powLasers = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, R = poRect(L.w, L.d, 2), y1 = F * 1.4, h = Math.max(y1 + F, L.h - 13), B = poRect(L.w - 2, L.d - 2.4, 4), T = poScale(B, 0.84), x0 = -m * 6;
  powFoot(s, L, R, y1, L.c2, L.c);
  poWalls(s, B, T, y1, h, L.c, poTile(PO.DRAWER, PO_TRIM.cream)); poLid(s, T, h, POW_ROOF); poLedge(s, T, h - 0.4, 0.8, 1, L.trim);
  // The turret and its yoke.
  const D = poGon(12, 6.6, x0, 0), E = poGon(12, 5.4, x0, 0); poWalls(s, D, E, h, h + 3, L.c2, poTile(PO.PORT, PO_TRIM.cream)); poLid(s, E, h + 3, L.trim);
  for (const k of [-1, 1]) { const lo = poRect(5, 1.3, 0, x0, k * 4.6), hi = poRect(2.4, 1.3, 0, x0, k * 4.6); poBlock(s, lo, hi, h + 2.6, h + 9.4, PO_C.ink, PO.BLANK, PO_C.ink); poFine(s, () => s.cyl(x0, h + 7.4, k * 5.4, 1.2, 0.6, PO_C.brass, 10, Math.PI / 2)); }
  // The barrel, drawn out like a telescope, with a postmark's rings for a muzzle.
  const t = 0.3 + L.M(4) * 0.18, v: PoP3 = [m * Math.cos(t), Math.sin(t), 0], p: PoP3 = [x0 - v[0] * 9, h + 7.4 - v[1] * 9, 0], barrel = L.c === PO_C.red ? PO_C.saffron : PO_C.red;
  powTurn(s, p, v, [[-1.8, 0.02], [-1.2, 1.4], [0, 1.6], [0.1, 3.4], [1, 4], [13, 4], [13.1, 4.5], [14.2, 4.5], [14.3, 3.2], [20, 3.2], [20.1, 3.6], [21, 3.6], [21.1, 2.4], [25.6, 2.4], [25.8, 2.9]], (i) => (i < 2 || i === 5 || i === 6 || i === 9 || i === 10 || i > 13 ? PO_C.brass : i === 7 || i === 8 ? PO_C.cream : barrel), 10);
  poLit(s, "own", () => powTurn(s, p, v, [[25.8, 2.9], [28.4, 4.4], [29.2, 4.4], [29.3, 3.7]], () => PO_C.brass, 12));
  const e = (q: number): PoP3 => [p[0] + v[0] * q, p[1] + v[1] * q, 0]; powCap(s, e(29.1), v, 4, PO_C.dark, 12); poLit(s, "lamp", () => powCap(s, e(29.2), v, 2.6, PO_C.apricot, 10)); powCap(s, e(29.3), v, 1.3, PO_C.cream, 8);
  for (const k of [0, 4]) poOn(s, B, k, y1, 0, () => poBalcony(s, -m * 8, F, 7, 1.2, L.trim));
  poFlag(s, -m * 12, h, -4, 5, 0.4);
});

// The paper mill. Every form here is filled in three times, so the mill runs all night and the roll on its roof never gets smaller.
const powPapermill = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, R = poRect(L.w, L.d, 2), y1 = F * 1.4, h = Math.max(y1 + F * 2, L.h - 15), B = poRect(L.w - 2.4, L.d - 2.6, 1.5), rx = -m * 8.6, ry = h + 8, r = 6.8, paper = 0xfaf0d8, z = 5;
  powFoot(s, L, R, y1, L.c2, L.c);
  poBlock(s, B, B, y1, h, L.c, poTile(PO.PIGEON, PO_TRIM.cream), POW_ROOF); poLedge(s, B, h - 0.4, 0.7, 1, L.trim);
  // The roll, on two stands, with the turns of its paper at each end.
  for (const k of [-1, 1]) for (const q of [-1, 1]) poBeam(s, [rx + q * 5, h, k * 6.7], [rx, ry, k * 6.7], 1, L.c2);
  s.cyl(rx, ry, 0, 1.3, 14.8, PO_C.brass, 8, Math.PI / 2);
  plTurn(s, [rx, ry, 0], "z", 20 * m, () => {
    powTurn(s, [rx, ry, -z - 0.6], [0, 0, 1], [[0, r], [z * 2 + 1.2, r]], () => paper, 16);
    for (const k of [0, Math.PI]) poAt(s, rx, ry, 0, k, () => { const o = z + 0.6; poDisc(s, 0, 0, r, paper, -1, o, 16); poDisc(s, 0, 0, 5.4, 0xd8c49a, -1, o + 0.05, 14); poDisc(s, 0, 0, 4.5, paper, -1, o + 0.1, 12); poDisc(s, 0, 0, 2.6, PO_C.red, -1, o + 0.15, 10); poPanel(s, 0, 2.6, 0.7, r - 2.6, 0xb89a6a, -1, o + 0.2); });
  });
  // The paper, up and down over its rollers to a pile of forms: a white copy, a pink one and a yellow one.
  const W = [[rx + m * 1.5, ry + r - 0.2], [m * 0.4, h + 13.4], [m * 3.4, h + 2.6], [m * 6.4, h + 13.4], [m * 9.4, h + 2.6], [m * 12.6, h + 8.4]];
  for (let i = 0; i + 1 < W.length; i++) {
    const [ax, ay] = W[i], [ex, ey] = W[i + 1], l = Math.hypot(ex - ax, ey - ay), nx = -(ey - ay) / l * 0.3, ny = (ex - ax) / l * 0.3, c = i % 2 ? paper : poDark(paper, 0.93);
    const P = (x: number, y: number, k: number, q: number) => [x + nx * k, y + ny * k, i % 2 ? q : q * 0.99], quad = (p: number[][]) => poLit(s, i % 2 ? "own" : "dim", () => s.poly(m > 0 ? p : [...p].reverse(), null, c));
    quad([P(ax, ay, 1, z), P(ex, ey, 1, z), P(ex, ey, 1, -z), P(ax, ay, 1, -z)]); quad([P(ax, ay, -1, -z), P(ex, ey, -1, -z), P(ex, ey, -1, z), P(ax, ay, -1, z)]);
    quad([P(ax, ay, -1, z), P(ex, ey, -1, z), P(ex, ey, 1, z), P(ax, ay, 1, z)]); quad([P(ax, ay, 1, -z), P(ex, ey, 1, -z), P(ex, ey, -1, -z), P(ax, ay, -1, -z)]);
    if (i + 2 < W.length) { const up = i % 2 ? 1 : -1; s.cyl(ex, ey + up * 1.2, 0, 1.3, z * 2 + 2.4, i % 2 ? PO_C.brass : PO_C.red, 6, Math.PI / 2); for (const k of [-1, 1]) poBeam(s, [ex, h, k * 6.6], [ex, ey + up * 1.2 + 0.6, k * 6.6], 0.7, L.c2); }
  }
  for (let i = 0; i < 6; i++) { const Q = poRect(3.4, 9 + (i % 2) * 0.6, 0, m * 12.8); poBlock(s, Q, Q, h + i * 1.25, h + (i + 1) * 1.25, [paper, 0xe89a8a, PO_C.saffron][i % 3], PO.BLANK, paper); }
  poLit(s, "lamp", () => { for (const x of [0.4, 6.4]) s.box(m * x, h + 15, z + 1.4, 0.9, 0.7, 0.9, PO_C.lamp); });
  poOn(s, B, 0, y1, -m * 9, () => poRoundel(s, 0, Math.max(3.4, (h - y1) / 2), 2.4, PO_C.ink)); poOn(s, B, 4, y1, 0, () => poBalcony(s, 0, F, 9, 1.2, L.trim));
});

// ---- small lots ----
// The coffee mill. Beans jammed the tubes in 1924, so the town's coffee has been ground before it is posted ever since.
const powCoffeemill = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.35, R = poRect(L.w, L.d, 1.5), h = L.h - 6.4, y2 = y1 + Math.max(2, Math.round((h - y1) * 0.5 / F)) * F, B = poRect(L.w - 1.4, L.d - 1.4, 1), T = poRect(L.w - 3, L.d - 3, 1), G = (q: number) => poGon(12, q), m = L.M(1) < 0.5 ? 1 : -1;
  powFoot(s, L, R, y1, L.c2, L.c);
  // The box, with a drawer for the coffee on two sides.
  poWalls(s, B, T, y1, y2, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, T, y2 - 0.3, 0.8, 1, L.trim); poLid(s, T, y2 + 0.4, POW_ROOF);
  for (const k of [0, 4]) poOn(s, B, k, y1 + 0.4, 0, () => { s.boxOpen(5, 0, 2.5, 0.8, 9.4, 5, 2, L.c2); poPanel(s, 0, 0.6, 8.4, 3.8, L.trim, poTile(PO.DRAWER, PO_TRIM.red), 1.84, 1, 1); poFine(s, () => s.cyl(0, 2.5, 2.3, 0.7, 0.9, PO_C.brass, 8, Math.PI / 2)); });
  // The hopper, open at the top and full of beans.
  poWalls(s, G(4.6), G(3.4), y2 + 0.4, y2 + 2.4, PO_C.brass, PO.GLAZE); poWalls(s, G(3.4), G(6.4), y2 + 2.4, y2 + 2.4 + (h - y2 - 2.4) * 0.45, L.c2, poTile(PO.PORT, PO_TRIM.cream), 2.4, F); poWalls(s, G(6.4), G(7.4), y2 + 2.4 + (h - y2 - 2.4) * 0.45, h, L.c2, poTile(PO.PORT, PO_TRIM.cream), 2.4, F);
  poLedge(s, G(7.4), h - 0.4, 0.5, 0.9, L.trim); poLid(s, G(7.2), h - 0.2, 0x5a3424);
  for (let i = 0; i < 7; i++) { const g = i * 2.4, q = 1.8 + i * 0.6; poFine(s, () => s.ico(Math.cos(g) * q, h, Math.sin(g) * q, 1.3, i % 2 ? 0x7a4a30 : 0x6a3e2a, 0.7)); }
  // The crank goes round over them.
  s.cyl(0, h + 1.4, 0, 0.8, 3.6, PO_C.brass, 8);
  plTurn(s, [0, h, 0], "y", 14 * m, () => {
    s.skin([[0, h + 2.6, 0], [1.2, h + 4.2, 0], [4, h + 4.8, 0], [7.4, h + 3.4, 0]], (i) => [0.7, 0.6, 0.6, 0.6][i], () => PO_C.brass, 5);
    s.cyl(7.2, h + 4.2, 0, 0.5, 2, PO_C.ink, 6); poLit(s, "own", () => s.ico(7.2, h + 5.4, 0, 1.5, L.c === PO_C.red ? PO_C.saffron : PO_C.red, 0.8));
  }, L.M(5));
  poOn(s, B, 2, y1, 0, () => { if (y2 - y1 > 9) poBalcony(s, 0, F, 6, 1.6, L.trim); });
});
// The string mill. All the town's parcels are tied with one length of string, and this is the rest of it.
const powStringmill = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.35, R = poRect(L.w, L.d, 1.5), r = 8.6, h = L.h, cy = h - r, y2 = Math.max(y1 + F, cy - 5.4), B = poRect(L.w - 3, L.d - 3, 2), C = poRect(L.w - 0.4, L.d - 0.4, 3), line = L.c === PO_C.cream ? PO_C.red : L.c, dark = poDark(line, 0.7), light = poMix(line, 0xffffff, 0.35), m = L.M(1) < 0.5 ? 1 : -1;
  powFoot(s, L, R, y1, L.c2, line);
  poWalls(s, B, B, y1, y2 - 1.6, L.c2, poTile(PO.PIGEON, PO_TRIM.cream)); poWalls(s, B, C, y2 - 1.6, y2, L.trim, PO.BLANK); poWalls(s, C, C, y2, y2 + 1.4, L.trim, poTile(PO.ZIGZAG, PO_TRIM.red), 2, 1.4); poLid(s, C, y2 + 1.4, POW_ROOF);
  // The ball, and the last few turns of string round it, each its own way.
  s.lathe("powstring", [[0, 0], [0.5, 0.067], [0.8, 0.2], [0.98, 0.4], [1, 0.55], [0.87, 0.75], [0.6, 0.9], [0.25, 0.985], [0, 1]], 0, cy - r, 0, r, r * 2, line, 14);
  for (let i = 0; i < 5; i++) {
    const g = i * 1.9 + L.M(4) * 3, t = [0.3, 1.1, 0.75, 1.4, 0.55][i], a = [Math.cos(g) * Math.sin(t), Math.cos(t), Math.sin(g) * Math.sin(t)], u = [Math.sin(g), 0, -Math.cos(g)], w = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
    for (let q = 0; q < 3; q++) {
      const at = (o: number, f: number) => { const e = Math.sqrt(r * r - o * o) + 0.16 + i * 0.03, c = Math.cos(f) * e, d = Math.sin(f) * e; return [a[0] * o + u[0] * c + w[0] * d, cy + a[1] * o + u[1] * c + w[1] * d, a[2] * o + u[2] * c + w[2] * d]; }, o = (q - 1) * 1.3 + (i % 3 - 1) * 1.8;
      for (let j = 0; j < 12; j++) { const f = j / 12 * Math.PI * 2, k = (j + 1) / 12 * Math.PI * 2; const put = () => s.poly([at(o + 0.4, f), at(o - 0.4, f), at(o - 0.4, k), at(o + 0.4, k)], null, q % 2 ? light : dark); if (q % 2) poLit(s, "own", put); else if (i < 3) put(); else poFine(s, put); }
    }
  }
  // Its loose end goes over the edge to a parcel.
  s.skin([[m * 4.5, cy + 6.8, 3], [m * 7.6, cy + 3.4, 4.4], [m * 8.9, cy - 2, 5], [m * 8.8, y2 - 3, 5]], () => 0.3, () => dark, 4); poParcel(s, m * 8.4, y2 - 5.4, 5, 2.6, PO_C.kraft, 0.2);
  poOn(s, B, 0, y1, 0, () => { if (y2 - y1 > 9) poBalcony(s, m * 2, F, 5, 1.6, L.trim); });
});
// The ink tanks. Ink will not flow uphill, so when the town went up a floor the ink went up first.
const powInktanks = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.35, R = poRect(L.w, L.d, 1.5), n = L.floors > 12 ? 3 : 2, H = (L.h - y1) / n, m = L.M(1) < 0.5 ? 1 : -1, a = 6.9, INK = [PO_C.ink, PO_C.red, PO_C.teal, PO_C.saffron, PO_C.plum], k0 = Math.floor(L.M(2) * 5), S = poRect(a * 2 + 1.4, a * 2 + 1.4);
  powFoot(s, L, R, y1, L.c2, L.c);
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) poBeam(s, [x * a, y1, z * a], [x * a, L.h, z * a], 1, L.c);
  for (let i = 1; i <= n; i++) {
    const y = y1 + i * H, c = INK[(k0 + i) % 5], t = H - 2.6, w = 5.9; poWalls(s, S, S, y - 1.2, y, L.trim, PO.BLANK); poLid(s, S, y - 1.2, 0x9a8a78, true); poLid(s, S, y, POW_ROOF);
    // (A tank hangs by its neck under each floor, and drips into the one below.)
    poLit(s, "own", () => powTurn(s, [0, y - 1.1, 0], [0, -1, 0], [[0, 2], [1.5, 2.7], [t * 0.3, w], [t * 0.36, w + 0.2], [t * 0.46, w + 0.2], [t * 0.62, w * 0.86], [t * 0.82, 1.7], [t, 0.8], [t + 0.01, 0.02]], (j) => (j < 2 ? PO_C.brass : j === 3 ? PO_C.cream : j > 5 ? PO_C.brass : c), 9));
    for (const q of [-1, 1]) poBeam(s, [q * a, y - H + 0.2, -a], [q * a, y - 1.2, a], 0.45, L.c);
  }
  // The lift tower at a corner, with the clerk's office on top.
  const T = poRect(4.6, 4.6, 0.8, m * 5.4, -5.4), O = poRect(9, 9, 1.4, m * 3, -3); poWalls(s, T, T, y1, L.h, L.c2, poTile(PO.GRID, PO_TRIM.cream), 2.3, F); poWalls(s, O, O, L.h, L.h + F, L.c2, poTile(PO.HOME, PO_TRIM.cream)); poHip(s, O, L.h + F, 3.6, 0.4, L.roof, 0.8); poCowl(s, m * 3, L.h + F + 3.4, -3, 0.8, 3, PO_C.teal, m * 0.7);
  for (let i = 1; i <= n; i++) for (const q of [-1, 1]) poLit(s, "lamp", () => s.box(q * 5.4, y1 + i * H - 1.6, 5.4, 0.8, 0.7, 0.8, PO_C.lamp));
  poFine(s, () => poTubTree(s, -m * 4, L.h, 4, 3.6, PO_C.red));
});
// The Noodle Main. It sells Hot Wet Dinner, and says on every side what it is not.
const powNoodle = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.8, R = poRect(L.w, L.d, 3), h = L.h, m = L.M(1) < 0.5 ? 1 : -1, yh = h - 16.5, box = (w: number, d = 6.4) => poRect(w, d, 1);
  powFoot(s, L, R, y1, L.c2, L.c);
  for (const i of [0, 2, 4, 6]) poOn(s, R, i, 4.55, 0, () => poFine(s, () => { s.boxOpen(5, 0, 0.85, 0.35, 10, 1.6, 0.6, PO_C.cream); powWord(s, "NOT", -2.6, 0.27, 1.15, PO_C.red, 0.7); powWord(s, "SOUP", 1.7, 0.27, 1.15, PO_C.ink, 0.7); }));
  // The fork: a painted handle with rooms in it, and cream shoulders and tines.
  const tin = PO_C.cream; poWalls(s, box(10.5, 9), box(7), y1, y1 + 4.5, L.c, PO.GLAZE); poWalls(s, box(7), box(6), y1 + 4.5, yh - 4, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, box(6), yh - 4.6, 0.4, 0.9, PO_C.brass);
  poWalls(s, box(5.6, 5), box(15.6, 4.2), yh - 4, yh, tin, PO.BLANK); poBlock(s, box(15.6, 4.2), box(16, 4), yh, yh + 3.2, tin, PO.BLANK, tin);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 4.7, A = poRect(1.9, 3.2, 0.4, x), M = poRect(1.6, 2.4, 0.3, x), Z = poRect(0.5, 0.8, 0.1, x); poWalls(s, A, M, yh + 3.2, h - 2.6, tin, PO.BLANK); poWalls(s, M, Z, h - 2.6, h, tin, PO.BLANK); }
  // The noodles wound round it, with ends that hang down.
  for (let i = 0; i < 5; i++) { const u = i / 4, w = 0.8 + 0.26 * Math.sin((0.1 + u * 0.8) * Math.PI); poLit(s, i % 2 ? "own" : "dim", () => powLoop(s, 0, yh - 0.6 + u * 7.2, 0, 8.8 * w, 6.2 * w, 1.1 + (i * 0.7) % 1.2, i * 2.1 + L.M(4) * 3, 1 + i * 0.08, i % 3 === 1 ? 0xd9a93f : i % 3 ? POW_DOUGH : 0xf0c65a, 11, 3)); }
  for (let i = 0; i < 6; i++) { const g = i * 1.05 + 0.4, x = Math.cos(g) * 7.6, z = Math.sin(g) * 5.6, l = 4 + (i * 3.3) % 7; const hang = () => s.skin([[x, yh + 1, z], [x * 1.05, yh - l * 0.4, z * 1.05], [x * 0.98 + m * 0.5, yh - l, z]], () => 0.45, () => (i % 2 ? POW_DOUGH : 0xd9a93f), 3); if (l > 6) hang(); else poFine(s, hang); }
  for (const k of [0, 1]) plPuff(s, [m * 2, 9, 0], 7, () => s.ico(k * 5 - 2.5, h - 5, 3.4, 1.8, 0xfff4dc, 0.9), k / 2 + L.M(8) / 2);
  poCowl(s, 5.6, y1, -5.6, 0.8, 3.4, PO_C.teal, 2.3); poCowl(s, -5.6, y1, -5.6, 0.8, 2.6, PO_C.teal, -2.3);
});

const POW_GREAT = { years: [1, 99] as [number, number], width: [33.2, 33.2] as [number, number], depth: [33.2, 33.2] as [number, number], mats: ["tile" as const], corner: "may" as const };
const POW_SLAB = { ...POW_GREAT, depth: [16, 16] as [number, number] }, POW_SMALL = { ...POW_SLAB, width: [16, 16] as [number, number] };
export const SCIFIWORKS_TYPES: Record<string, BuildingType> = {
  powWeather: { ...POW_GREAT, draw: powWeather, floors: [4, 9] },
  powSoup: { ...POW_GREAT, draw: powSoup, floors: [7, 15] },
  powBellows: { ...POW_GREAT, draw: powBellows, floors: [11, 22] },
  powDepot: { ...POW_GREAT, draw: powDepot, floors: [8, 15] },
  powWaiter: { ...POW_GREAT, draw: powWaiter, floors: [6, 12] },
  powGlueworks: { ...POW_SLAB, draw: powGlueworks, floors: [6, 11] },
  powTubeworks: { ...POW_SLAB, draw: powTubeworks, floors: [8, 14] },
  powPapermill: { ...POW_SLAB, draw: powPapermill, floors: [7, 14] },
  powChoir: { ...POW_SLAB, draw: powChoir, floors: [9, 17] },
  powRack: { ...POW_SLAB, draw: powRack, floors: [8, 14] },
  powLasers: { ...POW_SLAB, draw: powLasers, floors: [7, 12] },
  powCoffeemill: { ...POW_SMALL, draw: powCoffeemill, floors: [9, 15] },
  powStringmill: { ...POW_SMALL, draw: powStringmill, floors: [7, 12] },
  powInktanks: { ...POW_SMALL, draw: powInktanks, floors: [9, 16] },
  powNoodle: { ...POW_SMALL, draw: powNoodle, floors: [11, 19] },
};
