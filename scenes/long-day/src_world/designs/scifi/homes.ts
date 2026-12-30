// Overpost's homes: where people live in a city that grew upwards while its ground was let to somebody else (docs/histories/overpost.md).
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_LOOK } from "../../../src/city-scifi/scifi-palette.ts";
import { PO_BAY, PO_FLOOR, poAt, poBeam, poBlock, poCollar, poDark, poDisc, poFin, poFine, poGlassDome, poGon, poLid, poLit, poMix, poNeon, poNeonBar, poNeonEdge, poNeonFrame, poNeonRing, poOn, poPanel, poPipe, poPod, poRect, poRoundAt, poSaucer, poStar, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing, PoTurnStep } from "../../../src/kit/scifi.ts";
import { plSlide, plSwing } from "../../../src/city-scifi/moving.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAntennas, poBush, poCore, poEntrance, poFoot, poFootDrum, poFootLegs, poHoop, poLot, poPad, poRingHouse } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

// ---- pieces that several homes share ----
// A home's hulls: its own (L.c), a second and a third that differ from it. A lot whose second paint is one of the two bright accents wears that on one part alone (pohPop).
const pohLoud = (L: PoLot) => L.c2 === PO_C.accentA || L.c2 === PO_C.accentB;
const pohSecond = (L: PoLot) => (!pohLoud(L) && L.c2 !== L.c ? L.c2 : L.c === PO_C.hull ? PO_C.plum : PO_C.hull);
const pohThird = (L: PoLot) => { const d = pohSecond(L); return [PO_C.apricot, PO_C.lilac, PO_C.hull].find((k) => k !== L.c && k !== d) ?? PO_C.hullMid; };
const pohPop = (L: PoLot, c: number) => (pohLoud(L) ? L.c2 : c);
const pohSign = (L: PoLot) => (L.M(1) < 0.5 ? 1 : -1);
// The side (1 right, -1 left) on which a small lot has a street, or room to spare.
const pohOpen = (L: PoLot) => (L.shut(1) ? -1 : 1);

// A shape turned round the z axis of poAt's frame, in n sides: from each [radius, z, colour, tile] to the next, z growing towards the front. `caps` closes its ends, the front one with
// one window of `port` across it if that is given. 2 n triangles a step. A tile goes on the sides that face left and right, or on all of them with `all`.
type PohRollStep = readonly [r: number, z: number, c?: number, tile?: number];
function pohRoll(s: Batch, P: readonly PohRollStep[], n: number, port = -1, all = false, caps = true) {
  let c = P[0][2] ?? PO_C.hull, tile = P[0][3] ?? -1; const c0 = c, at = (r: number, i: number, z: number): number[] => { const g = (i + 0.5) / n * Math.PI * 2; return [Math.cos(g) * r, Math.sin(g) * r, z]; };
  for (let k = 1; k < P.length; k++) {
    const [r0, a] = P[k - 1], [r1, b] = P[k], U = Math.max(1, Math.round(Math.hypot(b - a, r1 - r0) / 2.6)); c = P[k][2] ?? c; tile = P[k][3] ?? tile;
    for (let i = 0; i < n; i++) {
      const side = Math.abs(Math.cos((i + 1) / n * Math.PI * 2)) > 0.6, Q = [at(r0, i, a), at(r0, i + 1, a), at(r1, i + 1, b), at(r1, i, b)], w = [[i * 5, 0], [i * 5, 1], [i * 5 + U, 1], [i * 5 + U, 0]], t = tile >= 0 && (all || side) ? tile : -1;
      if (r1 < 0.02) s.poly(Q.slice(0, 3), t < 0 ? null : w.slice(0, 3), c, t); else s.poly(Q, t < 0 ? null : w, c, t);
    }
  }
  if (!caps) return;
  const [f, zf] = P[P.length - 1], [q, zq] = P[0], ring = Array.from({ length: n }, (_, i) => i);
  if (f > 0.02) s.poly(ring.map((i) => at(f, i, zf)), port < 0 ? null : ring.map((i) => { const p = at(0.5, i, 0); return [p[0] + 0.5, p[1] + 0.5]; }), c, port);
  if (q > 0.02) s.poly(ring.map((i) => at(q, n - 1 - i, zq)), null, poDark(c0, 0.6));
}
// The end of a barrel r across, z in front: a wall of eight sides with one round window. `k` is a number of its own, for its light.
function pohPort(s: Batch, r: number, z: number, c: number, k: number) { const g = Array.from({ length: 8 }, (_, i) => { const q = (i + 0.5) / 4 * Math.PI; return [Math.cos(q), Math.sin(q)]; }); s.poly(g.map(([u, v]) => [u * r, v * r, z]), g.map(([u, v]) => [k + 0.5 + u / 2, k * 3 + 0.5 + v / 2]), c, poTile(PO.PORT, PO_TRIM.hull)); }
// An old round-nosed ship that somebody lives in, `len` long and 2 r across, its middle at (0, 0) and its nose to the front. 86 triangles, 78 from afar.
function pohShip(s: Batch, r: number, len: number, c: number, c2: number) {
  const b = -len / 2, e = len / 2;
  pohRoll(s, [[r * 0.7, b, c], [r, e - len * 0.32, c, poTile(PO.PORT, PO_TRIM.hull)], [r * 0.62, e - len * 0.08, c2, PO.BLANK], [r * 0.2, e, c2]], 8);
  poFine(s, () => poLit(s, "always", () => poAt(s, 0, 0, b - 0.05, Math.PI, () => poDisc(s, 0, 0, r * 0.42, PO_C.core, -1, 0, 6))));
  poFin(s, 0, r * 0.8, b + len * 0.3, Math.PI, [[0, 0], [len * 0.27, 0.2], [len * 0.33, r * 1.1], [len * 0.2, r * 1.1]], 0.4, c2);
  // (The windscreen, a band across its brow, and the lit cabins behind it.)
  const on = (g: number, z: number): PoP3 => { const u = (z - b) / (len * 0.68), q = 1.03 * r * (z < e - len * 0.32 ? 0.7 + 0.3 * u : 1 - 0.38 * (z - e + len * 0.32) / (len * 0.24)); return [Math.cos(g) * q, Math.sin(g) * q, z]; }, pane = (i: number, z0: number, z1: number) => { const g = (i + 0.5) / 8 * Math.PI * 2, h = (i + 1.5) / 8 * Math.PI * 2; s.poly([on(g, z0), on(h, z0), on(h, z1), on(g, z1)], null, PO_C.lamp); };
  poLit(s, "lamp", () => { for (const i of [0, 1, 2]) pane(i, e - len * 0.27, e - len * 0.14); poFine(s, () => { for (const i of [3, 7]) pane(i, e - len * 0.5, e - len * 0.36); }); });
}
// The delivery entrance in ring R's front wall, and a low hall round it h high: lit windows (SHOP) or hatches (`tile`) on every side. 60 triangles from afar.
function pohBase(s: Batch, L: PoLot, R: PoRing, h: number, c: number, c2: number, tile: number = poTile(PO.SHOP, L.neonT)) {
  const q = R.length === 8 ? 2 : 1;
  poWalls(s, R, R, 0, h, c, PO.HULL); poLid(s, R, h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, h - 0.7, 0.45, L.neon);
  for (const i of [1, 2, 3]) poOn(s, R, i * q, 0, 0, (l) => poPanel(s, 0, 0.7, l - 2, 2.4, c, tile, 0.05, Math.max(1, Math.round(l / 1.9)), 2));
  poOn(s, R, 0, 0, 0, (l) => {
    poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, c2, 0, L.neon));
    for (const k of [-1, 1]) { const a = k * L.door + 2.9, w = l / 2 - 0.7 - a; if (w > 2) poPanel(s, k * (a + w / 2), 0.7, w, 2.4, c, tile, 0.05, Math.max(1, Math.round(w / 1.9)), 2); }
  });
}

// ---- small lots ----
// The First Tenants: the first of them hung one cabin under the Stowage Rule, and the neighbours had bolts too. No two came off the same ship.
const pohStack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 6.4, H = L.h, o = pohOpen(L), sx = -o * 0.9, sz = -1, c2 = pohSecond(L), c3 = pohThird(L), n = 6, tall = H > 42, y2 = tall ? y1 + (H - y1) * 0.24 : y1, K = tall ? 1.24 : 1, step = (H - y2 - 11 * K) / (n - 1), win = PO_LOOK.windows;
  poFootDrum(s, L, 7.6, 4.6, y1, c2, L.c);
  // (A tall one stands on the stump of an older tower.)
  if (tall) { poTurn(s, sx, sz, y1 - 0.4, [[5.4, 0, c2, PO.HULL], [4.6, y2 - y1 - 1, c2, poTile(PO.SLIT, PO_TRIM.hull)], [5.2, y2 - y1 - 0.6, poDark(c2, 0.7), PO.BLANK], [5.2, y2 - y1 + 0.4]], 10); poLid(s, poGon(10, 5.2, sx, sz), y2, poDark(L.roof, 0.8), false, PO.PAVE); }
  poTurn(s, sx, sz, y2 - 0.4, [[3.6 * K, 0, c2, PO.HULL], [1.7, 3, c2], [1.6, H - y2 + 1.4, PO_C.hullDark, poTile(PO.CONDUIT, L.neonT)]], 8);
  for (let i = 0; i < n; i++) {
    const big = i === n - 1, g = big ? o * 0.55 : o * (2.5 + i * 2.3), y = y2 + 2.2 + i * step, k = big ? 5 : i, c = big ? L.c : [c3, pohPop(L, c2), L.c, PO_C.hullMid, c3][k];
    poRoundAt(s, sx, sz, 1.6, y, g, () => {
      // (Each one's own window, in the light its owner likes.)
      const pane = (yy: number, z: number, w: number, h: number) => poLit(s, "own", () => poPanel(s, 0, yy * K, w * K, h * K, win[(i * 3 + 1) % 4], -1, z * K)), P = (p: readonly PoTurnStep[]) => p.map((q): PoTurnStep => [q[0] * K, q[1] * K, q[2], q[3]]), z = 2.6 * K;
      if (k === 0) { poTurn(s, 0, z, 0, P([[1.6, 0, c], [2.7, 1.1, poDark(c, 0.6)], [2.7, 4, c, poTile(PO.PORT, PO_TRIM.hull)], [1.4, 5, c, PO.BLANK]]), 8); poLid(s, poGon(8, 1.4 * K, 0, z), 5 * K, poDark(c, 0.8)); }
      else if (k === 1) { poPod(s, 0, 0, 5 * K, 4.4 * K, 5 * K, c, PO.HULL, 0); pane(1.8, 5.06, 2.6, 1.5); }
      else if (k === 2) poAt(s, 0, z, 0, 0, () => { pohRoll(s, [[1.4 * K, -0.5, c], [2.3 * K, 0.6, c], [2.3 * K, 5 * K, c, PO.RIBS], [1.7 * K, 6 * K, c, PO.BLANK]], 8); pane(-0.8, 6.06, 1.8, 1.6); });
      else if (k === 3) poTurn(s, 0, z, 0, P([[1.2, 0, c], [2.6, 1.6, poDark(c, 0.7)], [2.6, 3.2, c, poTile(PO.RIBBON, PO_TRIM.hull)], [1.2, 4.8, c, PO.BLANK], [0, 5.1]]), 8);
      else if (k === 4) { poTurn(s, 0, z, 0, P([[2.5, 0, c], [2.7, 5.6, c, PO.HULL]]), 6); poLid(s, poGon(6, 2.7 * K, 0, z), 5.6 * K, poDark(c, 0.8)); poLid(s, poGon(6, 2.5 * K, 0, z), 0, poDark(c, 0.5), true); pane(2.6, 4.98, 1.9, 2.2); }
      else { const q = 4.4 * K; poTurn(s, 0, q, 0, P([[1.8, 0, c], [4.6, 2.2, poDark(c, 0.62), PO.HULL], [4.6, 5.6, c, poTile(PO.HABITAT, L.neonT)], [3.4, 7.4, c, PO.HULL]]), 10, 3.4); poLid(s, poGon(10, 3.4 * K, 0, q), 7.4 * K, poDark(c, 0.8), false, PO.PAVE); poNeonRing(s, 0, 2.4 * K, q, 4.5 * K, 0.5 * K, L.neon, 10); }
    });
    if (!big) poFine(s, () => { poCollar(s, sx, sz, y + 1.6, 1.7, 0.5, 1.6, PO_C.steel, 8); poRoundAt(s, sx, sz, 1.6, y, g, () => poPipe(s, [[1.3, 4, 2], [1.6, 6, 1.6], [0.6, 6.4, -0.6]], 0.25, PO_C.steel)); });
  }
  poAntennas(s, sx, H - 0.4, sz, 6, PO_C.steel, o);
});
// The First Doorstep (a landmark): one house that has moved its front door up whenever a notice came, and thrown none of the old ones away.
const pohFirst = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 4.6, H = L.h, o = pohOpen(L), W = 8.6, c2 = pohSecond(L), c3 = pohThird(L), yc = H - 9, n = Math.max(5, Math.round((yc - y1) / 6.4)), f = (yc - y1) / n, z0 = -1.2, cx = o * 0.8;
  pohBase(s, L, poRect(L.w, L.d, 1.4), y1, c2, L.c);
  // The house, a patch at a time: the oldest plate at the foot, and every length of it a little out of true.
  const at = (i: number) => (i < 0 ? -o * 1.6 : i >= n - 1 ? cx : (L.M(20 + i) - 0.5) * 2.2), C = [PO_C.hullMid, c2, L.c, L.c, c3, L.c, c2, L.c];
  for (let i = 0; i < n; i++) {
    const w = W - (i % 3) * 0.7, d = W + 0.6 - (i % 2) * 0.8, x = at(i), y = y1 + i * f, R = poRect(w, d, 0, x, z0), c = C[i % 8];
    poWalls(s, R, R, y, y + f, c, i < 2 ? poTile(PO.SEALED, PO_TRIM.hullDark) : PO.HULL, PO_BAY, PO_FLOOR, [1, 2, 3]); poWalls(s, R, R, y, y + f, c, PO.HULL, PO_BAY, PO_FLOOR, [0]); poLid(s, R, y + f, poDark(c, 0.7));
    if (i > 1 && i % 2 === 0) poOn(s, R, o > 0 ? 1 : 3, y, 0, () => poPanel(s, 0, f * 0.3, 5, 2, c, poTile(PO.RIBBON, PO_TRIM.hull), 0.06, 2, 1));
    // Its old front doors, each with a lamp that has been left on. The lower, the older and the dimmer.
    const q = (i + 1) / n, dx = x + (i % 2 ? 0.7 : -0.7);
    poAt(s, dx, y + f * 0.46, z0 + d / 2, 0, () => {
      pohRoll(s, [[2, 0, poMix(PO_C.hullDark, PO_C.steel, 0.15 + 0.6 * q)], [1.8, 1.5]], 8, -1, false, false); poDisc(s, 0, 0, 1.8, i === n - 1 ? pohPop(L, PO_C.steel) : poMix(PO_C.hullDark, PO_C.steel, 0.3 + 0.7 * q), poTile(PO.IRIS, PO_TRIM.hull), 1.5, 8);
      poNeonBar(s, 0, 2.15, 3, 0.6, poMix(PO_C.hullDark, L.neon, 0.2 + 0.8 * q), 0.6);
    });
  }
  // The cabin at the top, and the newest door on its jack.
  const lo = poRect(W, W, 1, cx, z0), hi = poRect(13.4, 12.6, 2.6, cx, z0 + 0.4), up = poRect(10.6, 9.6, 2.2, cx, z0 + 0.4);
  poWalls(s, lo, hi, yc, yc + 2.4, poDark(L.c, 0.6), PO.BLANK); poWalls(s, hi, hi, yc + 2.4, yc + 6.4, L.c, poTile(PO.CAPSULE, PO_TRIM.hull), PO_BAY, 4); poWalls(s, hi, up, yc + 6.4, H, L.c, PO.RIBS); poLid(s, up, H, poDark(L.c, 0.7)); poNeonEdge(s, hi, yc + 2.2, 0.9, L.neon);
  poAt(s, cx, yc - f * 0.1, z0 + W / 2, 0, () => { s.box(0, -0.2, 1.7, 5.2, 0.4, 3.4, PO_C.steel); poFine(s, () => { for (const k of [-1, 1]) { poBeam(s, [k * 1.8, -4.6, 0.3], [k * 1.8, -0.4, 2.6], 0.45, PO_C.steel); poBeam(s, [k * 1.8, -4.6, 0.3], [k * 1.8, -2.4, 1.5], 0.8, PO_C.hullDark); } }); });
  // (An aerial that has been moved as often as the door.)
  const ax = cx - o * 3.4, az = z0 - 2; s.skin([[ax, H - 0.2, az], [ax + o * 0.9, H + 3, az], [ax - o * 0.4, H + 5.4, az], [ax + o * 0.5, H + 9, az]], (i) => 0.34 - i * 0.05, () => PO_C.steel, 4);
  poLit(s, "always", () => s.boxOpen(3, ax + o * 0.5, H + 9.1, az, 0.6, 0.6, 0.6, PO_C.warn)); poFine(s, () => { for (const [y, w] of [[3, 3], [5.4, 2.2]]) s.box(ax, H + y, az, w, 0.14, 0.14, PO_C.steel); });
});
// The Cradles: a boarding house whose rooms are sent on when the lodgers move, so there is always a place or two standing empty.
const pohPosted = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.6, H = L.h, o = pohOpen(L), T = H - 4, a = 6.7, span = T - y1, c2 = pohSecond(L), c3 = pohThird(L), frame = PO_C.hullDark;
  poFootLegs(s, L, y1, c2, L.c);
  for (const i of [-1, 1]) for (const k of [-1, 1]) {
    poBeam(s, [i * a, y1, k * a], [i * a, T, k * a], 1.1, frame);
    poLit(s, "own", () => { for (const [yaw, u] of [[k > 0 ? 0 : Math.PI, 0], [i * Math.PI / 2, 1]] as const) poAt(s, i * (a + u * 0.56), y1, k * (a + (1 - u) * 0.56), yaw, () => poPanel(s, 0, 0.4, 0.5, span - 0.6, L.neon, -1, 0.02)); });
  }
  const bar = (y: number) => { for (const k of [-1, 1]) { s.boxFaces(0b111100, 0, y, k * a, 2 * a, 0.8, 0.8, frame); s.boxFaces(0b001111, k * a, y, 0, 0.8, 0.8, 2 * a, frame); } };
  bar(T - 0.3); bar(y1 + span * 0.42); poFine(s, () => { bar(y1 + span * 0.2); bar(y1 + span * 0.66); });
  // The rooms: where each stands up the frame, its middle, its size, its paint and its windows.
  const rooms = span > 40 ? [[0.01, -0.6, 0.4, 11, 11.4, 6, 0], [0.16, 2.4, -0.8, 8.4, 9, 5, 1], [0.31, -1.6, 2, 10, 11.6, 6.4, 2], [0.5, 1.8, -1.4, 9, 9.6, 5, 3], [0.635, 0.6, 1.8, 12, 12, 6.4, 0], [0.85, -2, -1.6, 8.2, 8.6, 5, 1]] : [[0.01, -0.8, 0.4, 10.6, 11, 5.4, 0], [0.235, 2.4, -1, 8.2, 9.4, 4.8, 1], [0.44, 0.4, 2, 12.2, 11.8, 5.8, 2], [0.7, -2, -1.6, 8, 8.6, 5, 3]];
  for (const [q, x, z, w, d, h, i] of rooms) {
    const R = poRect(w, d, 1.5, o * x, z), y = y1 + 0.6 + q * span, c = [c3, L.c, pohPop(L, L.c), c2][i];
    poWalls(s, R, R, y, y + h, c, poTile([PO.PORT, PO.HABITAT, PO.RIBBON, PO.HABITAT][i], i % 2 ? L.neonT : PO_TRIM.hull), PO_BAY, h); poLid(s, R, y + h, poDark(c, 0.75)); poLid(s, R, y, poDark(c, 0.45), true);
    poFine(s, () => { for (const k of [-1, 1]) for (const e of [-1, 1]) poBeam(s, [o * x + k * (w / 2 - 1), y + 0.6, z + e * (d / 2 - 1)], [k * a, y - 0.4, e * a], 0.5, PO_C.steel); });
  }
  // The crane, with somebody's room on its way to another address.
  const mx = -o * 2.6, mz = -2.6; s.box(mx, T + 0.3, mz, 5, 1, 5, PO_C.hullMid); poBeam(s, [mx, T, mz], [mx, T + 7, mz], 1.3, PO_C.steel);
  plSwing(s, [mx, T + 7, mz], "y", 0.34, 40, () => poAt(s, mx, T + 7, mz, o * 0.5, () => {
    s.box(0, 0.4, 3.6, 0.9, 1, 15, L.trim); s.box(0, -0.4, -3.4, 2.4, 2.2, 2.2, PO_C.hullDark); poBeam(s, [0, 0, 9.4], [0, -2.4, 9.4], 0.24, PO_C.dark);
    s.box(0, -4.6, 9.4, 4.6, 4.2, 4.4, c3); poLit(s, "own", () => { for (const y of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) poAt(s, 0, 0, 9.4, y, () => poPanel(s, 0, -5.2, 2.6, 1.5, PO_LOOK.windows[1], -1, 2.34)); });
  }), L.M(8));
  poLit(s, "always", () => s.boxOpen(3, mx, T + 8.4, mz, 0.7, 0.7, 0.7, PO_C.warn));
});
// The Bunkhouse: the freighter crews were pensioned off with a bunk for life, and let the ones they did not need.
const pohDove = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 1.5, H = L.h, o = pohOpen(L), x = o * 0.9, z = 0.9, c2 = pohSecond(L), c3 = pohThird(L), yb = H - 13.4, r = 4.7;
  poFoot(s, L, poRect(L.w, L.d, 1.4), y1, c2, L.c);
  poTurn(s, x, z, y1, [[6.6, 0, c2, PO.HULL], [r, 3.4, c2], [r, yb - y1, L.c, poTile(PO.SLIT, PO_TRIM.hull)], [r + 0.6, H - y1 - 1.2, PO_C.hullDark, PO.VENT]], 10);
  // Two rings of bunks: a barrel each, with one round port at its end.
  for (const [ring, n, y, out, w] of [[0, 8, yb + 2.4, 2.7, 1.95], [1, 9, yb + 7.6, 3.9, 2.25]]) for (let i = 0; i < n; i++) {
    const g = (i + ring * 0.5) / n * Math.PI * 2 + 0.2, c = ring === 0 && i === 3 ? pohPop(L, c3) : ring ? L.c : c3;
    poRoundAt(s, x, z, r - 0.5, y, g, () => { pohRoll(s, [[w, 0, poDark(c, 0.86)], [w * 0.92, out + 0.5, poDark(c, 0.86)]], 8, -1, false, false); pohPort(s, w * 0.92, out + 0.5, c, ring * 11 + i); if ((i + ring) % 3) poLit(s, "lamp", () => poDisc(s, 0, 0, w * 0.45, PO_LOOK.windows[(i * 5 + ring) % 7 === 0 ? 3 : i % 2], -1, out + 0.56, 5)); });
  }
  poTurn(s, x, z, H - 2.6, [[r, 0, c2], [8.4, 0.5, poDark(c2, 0.6)], [8.4, 2, c2, PO.HULL]], 12); poLid(s, poGon(12, 8.4, x, z), H - 0.6, poDark(L.roof, 0.8), false, PO.PAVE); poNeonRing(s, x, H - 1.4, z, 8.4, 0.5, L.neon);
  // (On the flat top are the heat exchanger and somebody's deckchair pitch.)
  poFine(s, () => { poTurn(s, x - o * 2.6, z - 2.4, H - 0.7, [[2.4, 0, PO_C.hullMid], [2.4, 2.6, PO_C.hullMid, PO.VENT], [1.7, 3.4, PO_C.hullMid, PO.BLANK]], 8); poLid(s, poGon(8, 1.7, x - o * 2.6, z - 2.4), H + 2.7, PO_C.dark); }); poAntennas(s, x + o * 3, H - 0.6, z - 3, 6, PO_C.steel, o); poFine(s, () => { for (const k of [0, 1]) poBush(s, x + o * (1 + k * 3), H - 0.6, z + 4.4 - k * 1.6, 1); });
});
// This Side Up: it was made in an orbital yard, where there is no down, and it was put up the way the crate stood.
const pohUpside = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const H = L.h, o = pohOpen(L), x = o * 0.9, z = 0.9, c2 = pohSecond(L), c3 = pohThird(L), px = Math.max(-3.6, Math.min(3.6, L.door)), P = poRect(8, 7, 0, px, 4.5), top = H - 1.6;
  // The foot, which was to have been the nose, and the porch that somebody put to it.
  poTurn(s, x, z, 0, [[3.2, 0, c2], [3.2, 5.2, c2, PO.HULL], [4.5, 9, c2, PO.HULL], [7.2, top - 7.6, L.c, poTile(PO.RIBBON, PO_TRIM.hull)], [9, top - 3.4, L.c, poTile(PO.PORT, PO_TRIM.hull)], [9, top, L.c, PO.HULL]], 12);
  poWalls(s, P, P, 0, 4.8, c2, PO.HULL); poLid(s, P, 4.8, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, P, 4.1, 0.45, L.neon, [0, 1, 3]);
  poOn(s, P, 0, 0, L.door - px, () => { poNeonFrame(s, 0, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, 0, 0, c2, L.trim, L.c, 0, L.neon)); }); for (const i of [1, 3]) poOn(s, P, i, 0, 0, () => poPanel(s, 0, 0.7, 5, 2.4, c2, poTile(PO.SHOP, L.neonT), 0.05, 2, 2));
  poNeonRing(s, x, top - 3.2, z, 8.95, 0.55, L.neon);
  // The roof fins, which hang to the deck and hold it up by accident.
  for (const [i, g] of [-2.45, 2.45, Math.PI / 2 * o, -Math.PI / 2 * o].entries()) { const far = i === 3 ? 6.6 : i === 2 ? 7.2 : 8; poFin(s, x, 0, z, g, [[3, 8.4], [far - 1.4, 0], [far, 0], [6.8, top - 8.4], [5.4, top - 9.4]], 0.9, pohPop(L, c3), 0); }
  // The roof: the thruster that was to have been underneath.
  poLid(s, poGon(12, 9, x, z), top, poDark(L.roof, 0.8), false, PO.PAVE);
  poTurn(s, x, z, top, [[4, 0, PO_C.hullMid], [3.4, 1.4, PO_C.hullMid, PO.RIBS], [5.4, 4.6, PO_C.hullMid, PO.RIBS], [5, 4.6, PO_C.steel, PO.BLANK]], 12); poLit(s, "own", () => poTurn(s, x, z, top, [[5, 4.6, L.neon, -1], [3.4, 2.6, L.neon]], 12)); poLit(s, "always", () => poLid(s, poGon(12, 3.4, x, z), top + 2.6, PO_C.core));
  poFine(s, () => { for (const g of [0.8, 2.4, 4, 5.6]) poRoundAt(s, x, z, 7, top, g, () => { s.boxOpen(5, 0, 0.6, 0, 1.2, 1.2, 1.2, PO_C.steel); poBeam(s, [0, 1, 0], [0, 3, -2.6], 0.3, PO_C.steel); }); });
  // The arrow, which was right when it was painted.
  poRoundAt(s, x, z, 8.5, top - 7.5, 0, () => { s.boxOpen(5, 0, 1, 0.35, 4.4, 6.2, 0.7, PO_C.hullDark); poLit(s, "own", () => poStar(s, 0, 0.9, [[0.6, 2.5], [-0.6, 2.5], [-0.6, -0.1], [-1.7, -0.1], [0, -2.5], [1.7, -0.1], [0.6, -0.1]], L.neon, 0.78)); });
});

// ---- slabs ----
// The Two Heirs: they could not agree about a notice, so one half of the house went up without the other. They share a reactor.
const pohHalf = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 1.5, H = L.h, m = pohSign(L), c2 = pohSecond(L), gap = 2.5, rx = 11.4, rz = 7.4, lift = 4 * PO_FLOOR, y0 = y1 + 1.6, e = H - y0 - lift, N = 6, S = [[0.5, 0], [1, 0.16], [1, 0.74], [0.8, 0.9], [0.34, 1]];
  poFoot(s, L, poRect(L.w, L.d, 2), y1, c2, L.c);
  const lit = poMix(L.c, PO_C.core, 0.55);
  for (const k of [-1, 1]) {
    const y = k === m ? y0 + lift : y0, c = k === m ? L.c : pohPop(L, pohThird(L)), at = (j: number, q: number, v: number): PoP3 => { const g = (j / N - 0.5) * Math.PI; return [k * (gap + Math.cos(g) * rx * q), y + v * e, Math.sin(g) * rz * q]; };
    poTurn(s, k * 7, 0, y1, [[4.6, 0, c2, PO.HULL], [3.4, y - y1 + e * 0.1, c2]], 8);
    for (let i = 0; i + 1 < S.length; i++) {
      const [q0, v0] = S[i], [q1, v1] = S[i + 1], V = Math.max(1, Math.round(Math.hypot((v1 - v0) * e, (q1 - q0) * rx) / PO_FLOOR)), win = i === 1;
      for (let j = 0; j < N; j++) { const a = k > 0 ? j + 1 : j, d = k > 0 ? j : j + 1, U = win ? 2 : 1, u = j * 5 + (k > 0 ? 40 : 0); s.poly([at(a, q0, v0), at(d, q0, v0), at(d, q1, v1), at(a, q1, v1)], [[u, i * 9], [u + U, i * 9], [u + U, i * 9 + V], [u, i * 9 + V]], i ? c : poDark(c, 0.6), win ? poTile(PO.CAPSULE, PO_TRIM.hull) : i === 2 ? PO.RIBS : PO.HULL); }
      // (The cut, which the reactor lights.)
      const z = (q: number, w: number, v: number): PoP3 => [k * gap, y + v * e, w * rz * q], F = [z(q0, -1, v0), z(q0, 1, v0), z(q1, 1, v1), z(q1, -1, v1)], G = k > 0 ? F : [F[1], F[0], F[3], F[2]];
      if (win) { poLit(s, "dim", () => s.poly(G, null, lit)); poFine(s, () => { for (let f = 1; f < V; f++) s.box(k * (gap + 0.1), y + (v0 + (v1 - v0) * f / V) * e, 0, 0.5, 0.5, 2 * rz, poDark(c, 0.55)); }); } else s.poly(G, null, poDark(c, 0.7));
    }
    s.poly(k > 0 ? [at(N, 0.34, 1), ...[5, 4, 3, 2, 1].map((j) => at(j, 0.34, 1)), at(0, 0.34, 1)] : [0, 1, 2, 3, 4, 5, 6].map((j) => at(j, 0.34, 1)), null, poDark(c, 0.8));
    for (const w of [-1, 1]) poNeon(s, S.map(([q, v]) => [k * (gap + 0.1), y + v * e, w * rz * q]), 0.75, L.neon, 3);
  }
  // The reactor in the gap, half way up what the two have in common, and the bridges.
  const lo = y0 + lift, hi = y0 + e, yc = Math.max(lo - 1, (lo + hi) / 2 - 5);
  poCore(s, 0, yc, 0, 2.1, 10, PO_C.core, PO_C.hullDark); for (const q of [0.12, 0.88]) s.box(0, yc + 10 * q, 0, 5.4, 1.1, 2.2, PO_C.hullDark);
  for (const [y, x, w] of [[y0 + lift * 0.6, m * 1.1, 7.8], [Math.min(hi - e * 0.2, yc + 15), 0, 6]]) { s.box(x, y, 0, w, 2.8, 3, PO_C.hullMid); for (const g of [0, Math.PI]) poAt(s, x, y, 0, g, () => poNeonBar(s, 0, -1.1, w - 1, 0.5, L.neon, 1.56)); }
  poAntennas(s, m * 5, H - 0.4, 0, 7, PO_C.steel, m);
});
// The Loop: it was made to spin in orbit and was delivered here by mistake. It does not spin, and the upper half have adapted.
const pohLoop = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.6, H = L.h, m = pohSign(L), r = Math.min(16.8, (H - y1 - 4) / 2), bore = r - 6, deep = 9, yc = H - r - 2, c2 = pohSecond(L), c3 = pohThird(L);
  poFootLegs(s, L, y1, c2, L.c);
  // The cradle, higher on one side.
  const hold = [[-0.42, m, 12], [-1.0, -m, 9]].map(([g, k, x]) => ({ a: k > 0 ? g : Math.PI - g, k, x }));
  for (const { a, k, x } of hold) for (const z of [-3, 3]) { const p = [Math.cos(a) * (r + 0.8), yc + Math.sin(a) * (r + 0.8)]; s.skin([[k * x, y1 - 0.2, z * 1.3], [k * Math.max(x, Math.abs(p[0]) - 1), y1 + (p[1] - y1) * 0.5, z * 1.2], [p[0], p[1], z]], (i) => 1.9 - i * 0.3, () => PO_C.hullMid, 4); }
  s.skin([[-m * 2, y1, -5.6], [-m * 2, yc - r + 1, -5.6]], () => 0.9, () => PO_C.steel, 6);
  if (yc - r - y1 > 14) poSaucer(s, -m * 1.4, -2.4, y1 + (yc - r - y1) * 0.46, 6.6, 5.6, 1.6, c2, poTile(PO.PORT, PO_TRIM.hull), 0, 8);   // (halfway up a long lift)
  poAt(s, 0, yc, 0, 0, () => {
    poRingHouse(s, r, bore, deep, L.c, poTile(PO.PORT, PO_TRIM.hull), PO.HULL, L.neon);
    // A block on the rim (from q0 to q1 out, w along it and d through), or a lamp in the bore. Its foot is towards the middle.
    const P = (g: number, q: number, u: number, z: number): PoP3 => [Math.cos(g) * q - Math.sin(g) * u, Math.sin(g) * q + Math.cos(g) * u, z];
    const block = (g: number, q0: number, q1: number, w: number, d: number, c: number, tile: number) => {
      const a = w / 2, z = d / 2, uv = (n: number) => [[g * 9, 0], [g * 9 + n, 0], [g * 9 + n, 1], [g * 9, 1]], U = Math.max(1, Math.round(w / PO_BAY)), D = Math.max(1, Math.round(d / PO_BAY));
      s.poly([P(g, q0, a, z), P(g, q0, -a, z), P(g, q1, -a, z), P(g, q1, a, z)], uv(U), c, tile); s.poly([P(g, q0, -a, -z), P(g, q0, a, -z), P(g, q1, a, -z), P(g, q1, -a, -z)], uv(U), c, tile);
      s.poly([P(g, q0, -a, z), P(g, q0, -a, -z), P(g, q1, -a, -z), P(g, q1, -a, z)], uv(D), c, tile); s.poly([P(g, q0, a, -z), P(g, q0, a, z), P(g, q1, a, z), P(g, q1, a, -z)], uv(D), c, tile); s.poly([P(g, q1, a, z), P(g, q1, -a, z), P(g, q1, -a, -z), P(g, q1, a, -z)], null, poDark(c, 0.8));
    };
    for (const { a } of hold) block(a, r - 1, r + 1.4, 5, deep + 1.4, PO_C.hullDark, PO.BLANK);
    // Houses that were added outside, once it was clear that it would stay where it was.
    for (const [g, w, h, i] of [[Math.PI / 2 + m * 0.12, 7.4, 4, 0], [Math.PI / 2 - m * 0.62, 5.2, 3, 1], [Math.PI / 2 + m * 0.98, 5.6, 5.4, 2]]) block(g, r - 0.8, r + h, w, 7 - i, i === 1 ? pohPop(L, c3) : i ? c2 : c3, poTile(PO.HABITAT, L.neonT));
    // The two thrusters that were to have spun it.
    for (const g of [Math.PI / 2 - m * 1.42, Math.PI / 2 + m * 1.95]) { const T = (u: number) => P(g, r + 1.5, u * m, 0); s.skin([T(-2.01), T(-2), T(1.4), T(3.4)], (i) => [0.01, 1, 1.1, 1.9][i], () => PO_C.steel, 8); poLit(s, "own", () => s.skin([T(3.4), T(3.42)], (i) => (i ? 0.01 : 1.9), () => L.neon, 8)); }
    poLit(s, "lamp", () => { for (let i = 0; i < 14; i++) { const g = (i + 0.5) / 14 * Math.PI * 2, q = bore * 0.975 - 0.12; s.poly([P(g, q, -0.7, -2.6), P(g, q, -0.7, 2.6), P(g, q, 0.7, 2.6), P(g, q, 0.7, -2.6)], null, PO_C.lamp); } });
  });
});
// The Leaning Pair: neither landlord would give way over the boundary, and now neither can leave.
const pohProp = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 5, H = L.h, m = pohSign(L), c2 = pohSecond(L), c3 = pohThird(L), yx = y1 + (H - y1) * 0.64, foot = 10.6, w = 7.4, d = 6.2, r = 8.4;
  pohBase(s, L, poRect(L.w, L.d, 2), y1, c2, L.c);
  for (const [k, z, top, c, tile] of [[m, 3.6, H - 6, L.c, poTile(PO.RIBBON, PO_TRIM.hull)], [-m, -3.6, H, c3, poTile(PO.CAPSULE, PO_TRIM.hull)]]) {
    const x = (y: number) => k * foot * (yx - y) / (yx - y1), R = (y: number, g = 0) => poRect(w + g, d + g, 1.2, x(y), z), mid = y1 + (yx - y1) * 0.34, cap = top - 3.4;
    poWalls(s, R(y1, 2.4), R(mid), y1 - 0.1, mid, poDark(c, 0.8), PO.HULL); poWalls(s, R(mid), R(cap), mid, cap, c, tile, 3); poWalls(s, R(cap), R(top, -1.6), cap, top, c2, PO.HULL); poLid(s, R(top, -1.6), top, poDark(c2, 0.7));
    // (Its one line of light, up the edge that leans out.)
    const q = -k * (w / 2 - 0.5), f = z > 0 ? 1 : -1; poNeon(s, [[x(mid) + q, mid, z + f * (d / 2 + 0.1)], [x(cap) + q, cap, z + f * (d / 2 + 0.1)]], 0.75, L.neon); poAntennas(s, x(top), top - 0.1, z, k === m ? 5 : 8, PO_C.steel, k);
  }
  // The hangar that holds them, and that they hold.
  poAt(s, 0, yx, 0, 0, () => {
    const c = pohPop(L, PO_C.hullMid), n = 12;
    pohRoll(s, [[r * 0.7, -7.9, PO_C.hullMid], [r, -6.6, PO_C.hullMid], [r, 9.4, PO_C.hullMid, PO.BLANK], [r * 0.82, 10, c]], n, -1, true, false); poAt(s, 0, 0, -7.9, Math.PI, () => poDisc(s, 0, 0, r * 0.7, PO_C.hullDark, poTile(PO.HATCH, L.neonT), 0, 12));
    pohRoll(s, [[r, -2.4, PO_C.steel], [r + 1.1, -2, PO_C.steel], [r + 1.1, 2, PO_C.steel], [r, 2.4, PO_C.steel]], n, -1, false, false);
    // (Its mouth is closed but for one wide low bay, in three lit doors, with a landing in front.)
    poDisc(s, 0, 0, r * 0.82, poDark(PO_C.hullMid, 0.85), PO.BLANK, 9.4, 12); poLit(s, "own", () => { for (const k of [-1, 0, 1]) poPanel(s, k * 3.5, -2, 3, 4.4, PO_LOOK.windows[1], -1, 9.5); poHoop(s, 0, 0, r * 0.84, 0.7, 10.08, L.neon, 12); });
    s.box(0, -2.4, 9.6, 11, 0.6, 2.6, PO_C.steel); poPanel(s, 0, -4.1, 8, 1.3, PO_C.neonC, PO.HAZARD, 9.5, 6, 1);
    poFine(s, () => { for (const g of [0.78, 2.36, 3.93, 5.5]) s.box(Math.cos(g) * (r + 1), Math.sin(g) * (r + 1), 0, 2, 2, 2.6, PO_C.hullDark, 0); });
  });
});
// The Berths: the touring club was told to put its wheels away, and put away everything else with them.
const pohCaravan = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 5, H = L.h, m = pohSign(L), c2 = pohSecond(L), c3 = pohThird(L), n = H > 41 ? 4 : 3, each = (H - y1 - 2) / n, C = [L.c, c3, pohPop(L, L.c), c2, c3, L.c];
  pohBase(s, L, poRect(L.w, L.d, 2), y1, PO_C.hullDark, L.c, poTile(PO.HATCH, L.neonT));
  const R = poRect(4.6, 8, 1, 0, -2); poWalls(s, R, R, y1, H, c2, poTile(PO.CONDUIT, L.neonT)); poLid(s, R, H, poDark(c2, 0.7));
  let k0 = 0; const free = n > 3 ? [1, 2, 5, 6 + Math.floor(L.M(6) * 1.99)] : [L.M(5) < 0.5 ? 1 : 0, L.M(6) < 0.5 ? 3 : 4];
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
    const y = y1 + 0.9 + i * each + (k === m ? each * 0.36 : 0), x = k * 9.4, j = i * 2 + (k > 0 ? 1 : 0), low = y < 14.5 && Math.abs(x - L.door) < 11, out = low ? 0 : 1.4 + L.M(30 + j) * 1.3;
    if (y > H - 4) continue;
    // The berth: a shelf from the spine, with a line of light along its edge.
    s.boxOpen(k > 0 ? 1 : 0, k * 8.8, y - 0.45, -0.4, 13.6, 0.9, 14, PO_C.hullMid); poAt(s, k * 8.8, y - 0.7, 6.6, 0, () => poNeonBar(s, 0, 0, 13.2, 0.6, L.neon)); poAt(s, k * 15.6, y - 0.7, -0.4, k * Math.PI / 2, () => poNeonBar(s, 0, 0, 13.6, 0.6, L.neon));
    poBeam(s, [k * 2.2, y - 4, -3], [k * 10, y - 0.8, -3], 0.9, PO_C.hullDark);
    if (free.includes(j)) { poFine(s, () => { s.box(k * 6, y + 1, -5, 1.6, 2, 1.6, PO_C.steel); }); continue; }
    const r = 2.9 + (j % 3) * 0.3; poAt(s, x, y + r + 0.7, out - 0.2, 0, () => pohShip(s, r, 14.6, C[k0 % 6], [PO_C.steel, L.trim, PO_C.hullMid][k0 % 3])); k0++;
    poFine(s, () => { for (const z of [-3, 3]) s.box(x, y + 0.6, z, 3.4, 1.2, 1, PO_C.hullDark); poPipe(s, [[k * 2.2, y + 5, -3], [k * 4, y + 5, -3.4], [k * 6.6, y + 3, -4]], 0.35, PO_C.steel); });
  }
  // On the spine, the club's own room and its fuel.
  poTurn(s, 0, -1.6, H - 0.6, [[2, 0, L.c], [5, 1.6, poDark(L.c, 0.6)], [5, 4, L.c, poTile(PO.RIBBON, PO_TRIM.hull)], [3.4, 5.4, L.c, PO.BLANK]], 8); poLid(s, poGon(8, 3.4, 0, -1.6), H + 4.8, poDark(L.c, 0.75)); poAntennas(s, m * 1.6, H + 4.6, -2, 6, PO_C.steel, m);
});
// The Cells: flats are let as sockets. When a tenant leaves, the flat goes too, and the wind has the use of the hole.
const pohHoles = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.4, H = L.h, m = pohSign(L), c2 = pohSecond(L), c3 = pohThird(L), nx = 6, rows = Math.max(5, Math.round((H - y1) / 5.2)), F = (H - y1) / rows, T = 5.6, X = 15.6;
  poFootDrum(s, L, 7.6, 6.6, y1, c2, L.c);
  // The wall bows away from the street. Column i goes from edge i to edge i + 1, and stands as high as its own tenants have built.
  const edge = (i: number, f: number): [number, number] => { const x = (i / nx - 0.5) * 2 * X, k = x / X; return [x * (f > 0 ? 0.97 : 1.03), -4.6 + 6.4 * k * k + f * T / 2]; }, tall = Array.from({ length: nx }, (_, i) => rows - (i === (m > 0 ? 0 : 5) ? 2 : i === (m > 0 ? 1 : 4) ? 1 : 0)), foot = (i: number) => (i < 1 || i > 4 ? 1 : 0);
  const gone = [[m > 0 ? 1 : 4, 0.6], [m > 0 ? 4 : 1, 0.8], [m > 0 ? 3 : 2, 0.36], [m > 0 ? 5 : 0, 0.5]].map(([i, q]) => [i, Math.max(1, Math.min(tall[i] - 2, Math.floor(q * rows)))]), tile = poTile(PO.PORT, PO_TRIM.hull);
  for (let i = 0; i < nx; i++) {
    const c = i === (m > 0 ? 2 : 3) ? c3 : L.c, hole = gone.find((g) => g[0] === i);
    for (const f of [1, -1]) {
      const a = f > 0 ? edge(i, f) : edge(i + 1, f), d = f > 0 ? edge(i + 1, f) : edge(i, f), run = (r0: number, r1: number) => { if (r1 > r0) s.poly([[a[0], y1 + r0 * F, a[1]], [d[0], y1 + r0 * F, d[1]], [d[0], y1 + r1 * F, d[1]], [a[0], y1 + r1 * F, a[1]]], [[i * 5, r0], [i * 5 + 1, r0], [i * 5 + 1, r1], [i * 5, r1]], c, tile); };
      if (!hole) { run(foot(i), tall[i]); continue; }
      const h = hole[1], ya = y1 + h * F, P = (u: number, v: number) => [a[0] + (d[0] - a[0]) * u, ya + v * F, a[1] + (d[1] - a[1]) * u]; run(foot(i), h); run(h + 1, tall[i]);
      // (What is left of the square round an eight-sided hole, a line of light round it, and half of its lining.)
      const O: [number, number][] = [[0.3, 0], [0.7, 0], [1, 0.3], [1, 0.7], [0.7, 1], [0.3, 1], [0, 0.7], [0, 0.3]];
      for (const [p, q, t] of [[7, 0, [0, 0]], [1, 2, [1, 0]], [3, 4, [1, 1]], [5, 6, [0, 1]]] as [number, number, [number, number]][]) s.poly([P(t[0], t[1]), P(O[q][0], O[q][1]), P(O[p][0], O[p][1])], null, c);
      const nz = f * 0.12, line = (p: [number, number]) => { const w = P(0.5 + (p[0] - 0.5) * 0.98, 0.5 + (p[1] - 0.5) * 0.98); return [w[0], w[1], w[2] + nz]; }, inn = (p: [number, number]) => { const w = P(0.5 + (p[0] - 0.5) * 0.76, 0.5 + (p[1] - 0.5) * 0.76); return [w[0], w[1], w[2] + nz]; };
      poLit(s, "own", () => { for (let j = 0; j < 8; j++) { const p = O[j], q = O[(j + 1) % 8]; s.poly([line(p), line(q), inn(q), inn(p)], null, L.neon); } });
      if (f > 0) { const e0 = edge(i, -1), e1 = edge(i + 1, -1), B = (u: number, v: number) => [e0[0] + (e1[0] - e0[0]) * u, ya + v * F, e0[1] + (e1[1] - e0[1]) * u]; for (let j = 0; j < 8; j++) { const p = O[j], q = O[(j + 1) % 8]; s.poly([P(p[0], p[1]), B(p[0], p[1]), B(q[0], q[1]), P(q[0], q[1])], null, poDark(c, j === 0 ? 0.8 : 0.5)); } }
    }
    const top = y1 + tall[i] * F, bot = y1 + foot(i) * F, A = edge(i, 1), B = edge(i + 1, 1), D = edge(i + 1, -1), E = edge(i, -1), flat = [A, B, D, E]; poLid(s, flat, top, poDark(c, 0.7)); poLid(s, flat, bot, poDark(c, 0.45), true);
    // (The cheeks, where a column stands higher than the next.)
    for (const [k, p, q] of [[i - 1, E, A], [i + 1, B, D]] as const) { const y = k < 0 || k >= nx ? bot : y1 + tall[k] * F; if (y < top - 0.1) poWalls(s, [p, q], [p, q], y, top, poDark(c, 0.9), PO.HULL, PO_BAY, PO_FLOOR, [0]); }
    // Newer cells that stand out of their sockets.
    for (let r = 1; r < tall[i]; r++) if (L.M(100 + i * 16 + r) < 0.2 && !(hole && hole[1] === r) && r > foot(i)) for (const f of L.M(300 + i * 16 + r) < 0.7 ? [1] : [-1]) { const a = edge(i, f), d = edge(i + 1, f), yaw = f > 0 ? Math.atan2(-(d[1] - a[1]), d[0] - a[0]) : Math.atan2(d[1] - a[1], -(d[0] - a[0])); poFine(s, () => poAt(s, (a[0] + d[0]) / 2, y1 + (r + 0.5) * F, (a[1] + d[1]) / 2, yaw, () => pohRoll(s, [[2.3, -0.3, c3], [2.3, 0.9, c3], [1.9, 1.3, r % 3 ? c3 : pohPop(L, c3)]], 8, tile))); }
  }
  for (const k of [-1, 1]) poBeam(s, [k * 4.6, y1 - 0.6, -3.4], [k * 12, y1 + F + 0.4, -1.6], 1.6, c2);
  // The loader, on its rail up the higher end.
  const q = m > 0 ? nx : 0, e = edge(q, 0), rx = e[0] + m * 0.7, hy = y1 + tall[m > 0 ? nx - 1 : 0] * F; poBeam(s, [rx, y1 + F, e[1]], [rx, hy + 3, e[1]], 0.9, PO_C.steel);
  plSlide(s, [0, -(hy - y1 - F - 6), 0], 48, () => { s.box(rx + m * 0.8, hy - 1, e[1], 2.2, 4, 4.4, PO_C.hullDark); poLit(s, "own", () => { for (const g of [0, Math.PI]) poAt(s, rx + m * 0.8, hy - 1, e[1], g, () => poPanel(s, 0, -0.4, 1.4, 1.4, PO_LOOK.windows[0], -1, 2.24)); }); }, L.M(8));
  poAntennas(s, -m * 3, H - 0.2, -4, 7, PO_C.steel, m);
});

// ---- great lots ----
// The Dome Village: the council charged for the width of a foundation, and for nothing above it.
const pohVillage = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 7.6, H = L.h, m = pohSign(L), c2 = pohSecond(L), c3 = pohThird(L), tx = m * 4.6, tz = -1, cx = -m * 1, R = 18, yf = H - 11.4, yc = yf - 9.4, len = yc - y1;
  poFootDrum(s, L, 15.2, 11.4, y1, c2, L.c);
  poTurn(s, tx, tz, y1 - 0.4, [[7.6, 0, c2, PO.HULL], [4.4, Math.min(8, len * 0.4), c2], [4, len + 6, c2, poTile(PO.SLIT, PO_TRIM.hull)]], 10);
  // (The first saucer, which was thought to be wide enough.)
  poSaucer(s, tx + m * 1.4, tz + 1, y1 + len * 0.36, 8.2, 6, 4, c3, poTile(PO.PORT, PO_TRIM.hull), 0, 10);
  poRoundAt(s, tx, tz, 4.1, y1 + len * 0.86, -m * 1.1, () => poPod(s, 0, 0, 3.4, 4.6, 2.4, pohPop(L, L.c), poTile(PO.CURTAIN, PO_TRIM.hull), L.neon, 1));
  // The great one, and what lives on it.
  poTurn(s, cx, 0, yc, [[5.6, 0, L.c], [11.4, 3.2, poDark(L.c, 0.55), PO.HULL], [R, 7, poDark(L.c, 0.68), PO.HULL], [R, 9.4, L.c, poTile(PO.RIBBON, PO_TRIM.hull)]], 12); poLid(s, poGon(5, 6, cx, 0), yc + 0.05, poDark(L.c, 0.4), true); poNeonRing(s, cx, yf - 2.5, 0, R, 0.65, L.neon, 12);
  poLid(s, poGon(12, R, cx, 0), yf, poDark(L.roof, 0.85), false, PO.PAVE); poLid(s, poGon(10, 14.4, cx, 0), yf + 0.12, PO_C.leaf, false, PO.LEAF);
  poGlassDome(s, cx, 0, yf + 0.1, 14.6, 11.2, PO_C.glass, PO_C.steel, () => {
    for (const [x, z, r, h, i] of [[-6.6, 4.2, 3.6, 4, 0], [1.6, 7.4, 3, 3.7, 1], [7.4, 0.8, 3.6, 6.4, 2], [-0.4, -1.8, 3, 7.6, 3], [-5.6, -6.6, 3.8, 4.2, 4]]) poTurn(s, m * x, z, 0, [[r * 0.86, 0, PO_C.hullDark], [r, h * 0.72, i === 2 ? pohPop(L, c3) : i % 2 ? L.trim : c3, poTile(PO.RIBBON, PO_TRIM.hullDark)], [r * 0.7, h * 0.96, i === 0 ? PO_C.steel : poDark(L.c, 0.75), PO.BLANK], [0, h]], 8);
    poFine(s, () => { poBush(s, m * 5, 0, -5.4, 1.9); poBush(s, -m * 3, 0, 9, 1.4); });
  }, 6, 10);
  poAntennas(s, cx + m * 15.8, yf, -4, 8, PO_C.steel, m);
});
// The Terraces: the trees were planted first, and the Wash Rule had them roofed. The terraces were built to look at them.
const pohValley = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 1.5, H = L.h, m = pohSign(L), c2 = pohSecond(L), c3 = pohThird(L), n = H > 50 ? 4 : 3, t = (H - y1) / n, D = 29.6;
  poFoot(s, L, poRect(L.w, L.d, 2), y1, c2, L.c);
  for (const k of [-1, 1]) {
    const hi = k === m, N = hi ? n : n - 1, c = hi ? L.c : c3, wide = 10.8 / n;
    for (let i = 0; i < N; i++) {
      // (Each step leans over the gap, and stands back from the one below it on the outside.)
      const a0 = 7.4 - i * 1.4, o0 = 16 - i * wide, dp = D - i * 3, ring = (a: number, o: number): PoRing => { const q = 3 - i * 0.5, z = dp / 2, P: PoRing = [[a, z], [o - q, z], [o, z - q], [o, q - z], [o - q, -z], [a, -z]]; return k > 0 ? P : P.map(([u, v]) => [-u, -v] as const); }, lo = ring(a0, o0), up = ring(a0 - 1.4, o0 - 1.4), y = y1 + i * t;
      poWalls(s, lo, up, y, y + t, c, poTile(PO.HABITAT, L.neonT), PO_BAY, PO_FLOOR, [2, 5]); poWalls(s, lo, up, y, y + t, c, PO.HULL, PO_BAY, PO_FLOOR, [0, 1, 3, 4]); poLid(s, up, y + t, poDark(L.roof, 0.85), false, PO.PAVE); poNeonEdge(s, up, y + t - 0.6, 0.55, L.neon);
      if (i < N - 1) poFine(s, () => s.boxFaces(0b110101, k * (o0 - 2.1), y + t + 0.5, 0, 1, 1, dp - 8, PO_C.leaf));
    }
    const o = 16 - (N - 1) * wide - 1.4, a = 7.4 - N * 1.4, x = k * (o + a) / 2, y = y1 + N * t;
    if (hi) { poTurn(s, x, -5, y, [[2.7, 0, c2], [2.7, 4.4, c2, PO.VENT], [1.8, 5.6, c2, PO.BLANK]], 8); poLid(s, poGon(8, 1.8, x, -5), y + 5.6, PO_C.dark); poAntennas(s, x, y, 5, 9, PO_C.steel, m); } else poPad(s, x, y + 1.4, 5, 4.2, pohPop(L, PO_C.hullMid), PO_C.neonC, 0.6);
  }
  // The trees, on a floor that shines, under their roof.
  poLit(s, "own", () => poLid(s, poRect(14.4, D, 0), y1 + 0.3, poMix(PO_C.leaf, PO_C.neonC, 0.2)));
  for (const [i, z] of [9.4, 0.6, -8.6].entries()) { const h = 6.8 + (i % 2) * 1.6; poFine(s, () => poBeam(s, [(i - 1) * 1.1, y1, z], [(i - 1) * 1.1, y1 + h * 0.6, z], 0.6, PO_C.wood)); s.ico((i - 1) * 1.1, y1 + h * 0.72, z, h * 0.42, PO_C.leaf, 0.85, i); }
  const M = 6, yv = y1 + 6, V = Array.from({ length: M + 1 }, (_, i) => { const g = i / M * Math.PI; return [Math.cos(g) * 6.5, yv + Math.sin(g) * 5]; }), zv = D / 2 - 0.4;
  poLit(s, "own", () => { for (let i = 0; i < M; i++) { const p = V[i], q = V[i + 1]; s.poly([[p[0], p[1], -zv], [p[0], p[1], zv], [q[0], q[1], zv], [q[0], q[1], -zv]], null, poMix(PO_C.glass, 0xffffff, 0.06 * i)); } });
  for (const z of [-zv, zv]) s.skin(V.map((p): PoP3 => [p[0], p[1], z]), () => 0.4, () => PO_C.steel, 3); poFine(s, () => { for (const z of [-9, -3, 3, 9]) s.skin(V.map((p): PoP3 => [p[0], p[1], z]), () => 0.17, () => PO_C.steel, 3); });
  // Three pipes, for a change of air between neighbours.
  for (const [y, z, r] of [[t * 1.5, 7, 0.9], [t * 1.72, -2, 0.65], [t * 1.36, -9, 0.9]]) poPipe(s, [[-6, y1 + y, z], [-1.6, y1 + y + 1.6, z], [1.6, y1 + y + 1.6, z], [6, y1 + y, z]], r, L.trim);
});
// The Sliding Terraces: a landlord named Tun ran out of floor and let the floors out by the hour. The mornings are fully booked.
const pohDrawers = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, H = L.h, m = pohSign(L), c2 = pohSecond(L), n = Math.round((H - y1) / 8), each = (H - y1 - 1.4) / n, th = each - 2.7, S = poRect(12, 12, 2);
  poFootLegs(s, L, y1, c2, L.c);
  poWalls(s, S, S, y1, H + 1.6, PO_C.hullDark, poTile(PO.CONDUIT, L.neonT)); poLid(s, S, H + 1.6, PO_C.dark);
  const way = [[1, 0.24], [-0.3, 1], [-1, 0.1], [0.2, -1], [0.9, 0.5], [-0.7, 0.6], [0.5, -0.8]], mate = (L.c >> 8 & 255) > (L.c & 255) * 0.9 ? PO_C.lilac : PO_C.hull;   // (a violet beside a teal, or a teal beside a violet or a blue)
  for (let i = 0; i < n; i++) {
    const k = (i + Math.floor(L.M(3) * 2)) % 7, out = 3.2 + (i * 7 % 3) * 0.9, dx = m * way[k][0] * out, dz = way[k][1] * out, w = 23.6 - (i % 3) * 1.8, d = 22.4 - (i % 2) * 2, y = y1 + 2.7 + i * each, R = poRect(w, d, 2.6, dx, dz), B = poRect(w - 1.6, d - 1.6, 2.2, dx, dz), c = i === 1 ? pohPop(L, mate) : i % 2 ? mate : L.c, q = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 6) : dz > 0 ? 0 : 4;
    poLid(s, B, y - 0.6, poDark(c, 0.4), true); poWalls(s, B, R, y - 0.6, y, poDark(c, 0.6), PO.BLANK); poWalls(s, R, R, y, y + th, c, i % 3 === 1 ? poTile(PO.HABITAT, L.neonT) : poTile(PO.RIBBON, PO_TRIM.hull), PO_BAY, th > 5.6 ? 3 : th); poLid(s, R, y + th, poDark(c, 0.62), false, PO.PAVE);
    // The strip under the end that is out, along its edge and below it, and the rails it came out on.
    poNeonEdge(s, R, y + 0.05, 0.8, L.neon, [q]);
    poOn(s, B, q, y - 0.66, 0, (l) => { poLit(s, "own", () => s.poly([[-l * 0.42, 0, -2.2], [l * 0.42, 0, -2.2], [l * 0.42, 0, -0.9], [-l * 0.42, 0, -0.9]], null, L.neon)); poFine(s, () => { for (const e of [-1, 1]) s.box(e * l * 0.3, -0.35, -5, 0.6, 0.7, 9, PO_C.steel); }); });
    // One terrace is on its way out, or in.
    if (i === 2) poOn(s, R, q, y + 1.1, 0, (l) => plSlide(s, [0, 0, 3.4], 36, () => { const u = l * 0.6; s.box(0, 0, -1.9, u, 0.7, 4, PO_C.hullMid); for (const e of [-1, 1]) s.box(e * (u / 2 - 0.1), 0.8, -1.9, 0.2, 0.9, 4, PO_C.steel); s.box(0, 0.8, 0, u, 0.9, 0.2, PO_C.steel); poNeonBar(s, 0, -0.35, u, 0.5, L.neon, 0.14); }, L.M(9)));
  }
  poTurn(s, m * 5.4, -4, H - 0.1, [[3.4, 0, L.c], [3.4, 4.2, L.c, poTile(PO.PORT, PO_TRIM.hull)], [2, 5.6, L.c, PO.RIBS]], 8); poLid(s, poGon(8, 2, m * 5.4, -4), H + 5.5, poDark(L.c, 0.7)); poAntennas(s, -m * 1, H + 1.5, 0, 8, PO_C.steel, m); poFine(s, () => { for (const k of [0, 1, 2]) poBush(s, -m * (4 + k * 2.2), H - 1.4, 6 - k, 1.2); });
});

// Plug Row: flats that come by post, each one a pod that its owner has bolted to the shaft one step up from the last. The garden on top is under glass, and
// whoever holds number 1 has the only key.
const pohSpiral = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = PO_FLOOR * 1.5, m = L.M(1) < 0.5 ? 1 : -1, top = L.h - 5, per = 5, step = 5.8, rows = (top - y1 - 8) / step, n = Math.max(per, Math.min(20, Math.floor(rows * per))), r = 6.6, C = [L.c, PO_C.hull, L.c, L.c2, L.c, PO_C.hull, L.c2];
  poFoot(s, L, poRect(L.w, L.d, 5), y1, pohSecond(L));
  poTurn(s, 0, 0, y1, [[10.5, 0, L.roof, PO.HULL], [r, 4.4, L.roof], [r, top - y1, poDark(L.roof, 0.8), poTile(PO.CONDUIT, L.neonT)]], 12);
  // (Every so often a place stands empty, and its socket is all there is to see.)
  for (let i = 0; i < n; i++) {
    const g = m * (i / per) * Math.PI * 2 + 0.45, y = y1 + 4.2 + (i / n) * (top - y1 - 9.4), gone = i > 3 && L.M(30 + i) < 0.12;
    poRoundAt(s, 0, 0, r, y, g, () => { if (gone) { poPanel(s, 0, 0.6, 3.6, 3.6, PO_C.hullDark, poTile(PO.HATCH, PO_TRIM.neonC), 0.5, 1, 1); return; } poPod(s, 0, 0, 5.6, 4.7, 5.2 + (i % 3) * 0.7, C[i % 7], poTile(i % 3 === 1 ? PO.PORT : PO.HABITAT, i % 4 === 2 ? PO_TRIM.neonC : L.neonT), i % 2 ? 0 : L.neon, 1); });
  }
  // The garden.
  poTurn(s, 0, 0, top - 5.4, [[r, 0], [10.6, 4, L.c, PO.HULL]], 12); poNeonRing(s, 0, top - 0.7, 0, 10.2, 0.7, L.neon);
  poLid(s, poGon(12, 10.6), top, PO_C.leaf, false, PO.LEAF);
  poGlassDome(s, 0, 0, top, 10.2, 8.6, PO_C.glass, PO_C.steel, () => { for (const [x, z, h] of [[-3.4, 1.2, 6.8], [3.2, -1.4, 7.6]]) { poFine(s, () => poBeam(s, [x, 0, z], [x, h * 0.6, z], 0.5, 0x6a5040)); s.ico(x, h * 0.72, z, h * 0.34, PO_C.leaf, 0.8, x); } }, 5, 10);
  poAntennas(s, 0, top + 8.5, 0, 5, PO_C.steel, m);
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
  pohLuggage: { draw: pohVillage, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [15, 22] },
  pohDrawers: { draw: pohDrawers, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 19] },
  pohValley: { draw: pohValley, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [10, 17] },
  pohVillage: { draw: pohVillage, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 21] },
  pohSpiral: { draw: pohSpiral, ...POH_LIVED, width: [33.2, 33.2], depth: [33.2, 33.2], floors: [13, 22] },
};
