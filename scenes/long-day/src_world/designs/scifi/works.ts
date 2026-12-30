// Overpost's works: the buildings that make what a city off the ground runs out of. Each shows its trade in its machinery, and the moving
// parts are drawn in moving.ts's calls. The kit and its guide are in scifi.ts.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { plHammer, plPuff, plSlide, plSwing, plTurn } from "../../../src/city-scifi/moving.ts";
import { PO_FLOOR, poAt, poBeam, poCollar, poDark, poFin, poFine, poFrame, poGlassDome, poGon, poGrow, poIcon, poLid, poLit, poMix, poNeonBar, poNeonEdge, poNeonFrame, poNeonRing, poOn, poPanel, poPipe, poRect, poRound, poStar, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoP3, PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAntennas, poEntrance, poFoot, poFootDrum, poFootLegs, poLot, poNameBoard } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";

// ---- pieces ----
// A lot whose second colour is one of the palette's two accents has a dark hull in its place, since the accent goes on one part of a building at most.
const powLot = (b: Building, s: Batch, draw: (L: PoLot) => void) => poLot(b, s, (L) => draw(L.c2 === PO_C.accentA || L.c2 === PO_C.accentB ? { ...L, c2: PO_C.hullMid } : L));
const POW_FIRE = poMix(PO_C.accentA, PO_C.core, 0.35);   // the light of a furnace
// A turned shape about the line from `p` along `v` (a length of 1): `prof` is [how far along, radius] pairs, always onwards. `col` paints each length.
function powTurn(s: Batch, p: PoP3, v: PoP3, prof: readonly (readonly [number, number])[], col: (i: number) => number, seg = 12) {
  s.skin(prof.map(([t]) => [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t]), (i) => prof[i][1], col, seg);
}
// A panel that is seen from both sides, in poAt's frame.
const powSheet = (s: Batch, w: number, y0: number, y1: number, c: number) => { const a = w / 2; s.poly([[-a, y0, 0], [a, y0, 0], [a, y1, 0], [-a, y1, 0]], null, c); s.poly([[a, y0, 0], [-a, y0, 0], [-a, y1, 0], [a, y1, 0]], null, c); };
// The yard, a works' foot on ring R up to h (at most 5.5): a plinth with hatches and vents where the shops would be, and beside the delivery entrance one tall bay
// that stands open on the light of the furnace. 330 triangles, 100 from afar.
function powFoot(s: Batch, L: PoLot, R: PoRing, h: number, c: number = L.c2, c2: number = L.c) {
  const q = R.length === 8 ? 2 : 1, I = poGrow(R, -1.4), y = h - 1.1, H = y - 0.9, pick = Math.floor(L.M(70) * 4);
  poWalls(s, R, R, 0, y, c, PO.HULL); poWalls(s, R, I, y, h, poDark(c, 0.8), PO.BLANK); poNeonEdge(s, R, y - 0.5, 0.5, L.neon); poLid(s, I, h, poDark(L.roof, 0.8), false, PO.PAVE);
  const row = (a: number, b: number, bay: boolean, k0: number) => {
    const n = Math.floor((b - a) / 4.6), w = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * w, W = Math.min(w - 1, 4.4);
      if (bay && i === n >> 1) { poLit(s, "own", () => poPanel(s, x, 0, W, H, POW_FIRE, -1, 0.05)); poFrame(s, x, 0, W, H, 0.35, 0.5, c2, false); poFine(s, () => { for (const u of [-0.17, 0.17]) s.boxOpen(5, x + u * W, H / 2, 0.15, 0.25, H, 0.3, PO_C.hullDark); }); }
      else if ((k0 + i) % 2) poPanel(s, x, 0, W, H, c2, poTile(PO.HATCH, L.neonT), 0.05, 1, 1);
      else poPanel(s, x, 0.8, W, H - 1.2, c, PO.VENT, 0.05, 2, 1);
    }
  };
  poOn(s, R, 0, 0, 0, (l) => {
    poNeonFrame(s, L.door, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, c2, 0, L.neon));
    row(0.5 - l / 2, L.door - 2.6, L.door > 0, pick); row(L.door + 2.6, l / 2 - 0.5, L.door <= 0, pick + 1);
  });
  for (const i of [1, 2, 3]) poOn(s, R, i * q, 0, 0, (l) => row(0.8 - l / 2, l / 2 - 0.8, false, pick + i));
}
// The porch of a works whose own walls come down to the deck: a plain box 8 m wide from z out to the lot's front with the delivery entrance in it.
function powPorch(s: Batch, L: PoLot, z: number, h: number, c: number, c2: number) {
  const x = Math.max(4 - L.w / 2, Math.min(L.w / 2 - 4, L.door)), d = L.d / 2 - z, R = poRect(8, d, 0, x, z + d / 2);
  poWalls(s, R, R, 0, h, c, PO.HULL, 2.8, PO_FLOOR, [0, 1, 3]); poLid(s, R, h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, h - 0.55, 0.55, L.neon, [0, 1, 3]);
  poOn(s, R, 0, 0, 0, () => { poNeonFrame(s, L.door - x, 0, 1.6, 2.6, 0.22, L.neon, 0.05); poFine(s, () => poEntrance(s, L.door - x, 0, c, L.trim, c2, 0, L.neon)); });
}
// Steam out of a stack's mouth: one puff.
const powSteam = (s: Batch, x: number, y: number, z: number, r: number, m: number, secs: number, phase: number) => plPuff(s, [m * 2, 7, 0], secs, () => s.ico(x, y, z, r, PO_C.white, 0.85), phase, 0.9);
const POW_HULL = [[1, 0.5], [1.22, 1.35], [1, 2.75], [-1, 2.75], [-1.22, 1.35], [-1, 0.5]];   // a freighter's cross-section, from its right foot round over its roof
// A parked freighter, `top` over a band in `c`: a hull with a windscreen and a blunt nose, two thrusters and a fin. It is 9.5 m long and 3.3 wide, its
// nose to +z and its foot half a metre over y. 94 triangles, 38 from afar.
export function powShip(s: Batch, x: number, y: number, z: number, yaw: number, top: number, c: number) {
  poAt(s, x, y, z, yaw, () => {
    // Its cross-sections from the tail to the nose: [z, how wide, how high, how far up].
    const R = [[-4, 1, 1, 0], [1.5, 1, 1, 0], [3.3, 0.84, 0.66, 0.2], [4.9, 0.4, 0.34, 0.5]].map(([k, w, h, u]) => POW_HULL.map(([px, py]) => [px * w, py * h + u, k]));
    // (Each length has a band along its foot in the second colour. The windscreen wraps round the second.)
    for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) s.poly([R[k + 1][i], R[k][i], R[k][i + 1], R[k + 1][i + 1]], null, i === 0 || i === 4 ? c : k === 1 ? PO_C.dark : top);
    s.poly(R[3], null, top); s.poly(R[0].slice().reverse(), null, PO_C.dark);
    poFine(s, () => {
      for (const k of [-1, 1]) {
        s.skin([[k * 1.2, 1.35, -4.6], [k * 1.2, 1.35, -3.9], [k * 1.2, 1.35, -1.6]], (i) => [0.34, 0.46, 0.3][i], () => c, 6);
        poLit(s, "own", () => s.boxFaces(0b100000, k * 1.2, 1.35, -4.55, 0.55, 0.55, 0.2, PO_C.neonB));
      }
      s.poly([[0.1, 2.7, -3.9], [0.1, 4.3, -4.6], [0.1, 4.3, -3.8], [0.1, 2.7, -2.2]].reverse(), null, c); s.poly([[-0.1, 2.7, -3.9], [-0.1, 4.3, -4.6], [-0.1, 4.3, -3.8], [-0.1, 2.7, -2.2]], null, c);
    });
  });
}

// ---- great lots ----
// The Bureau of Mild Weather. The town left the ground's climate behind when it moved up, so it makes its own: three condensers wring the damp out of the air,
// and each batch is kept under glass until it has calmed down.
const POW_CLOUD: [number, number][] = [[0, 0], [0.8, 0.16], [1, 0.5], [0.7, 0.86], [0, 1]];
const powWeather = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.4, H = L.h, m = L.M(1) < 0.5 ? 1 : -1, yd = Math.max(y1 + 5, H * 0.5), r = 9.4, blue = PO_C.neonB;
  poFoot(s, L, poRect(L.w, L.d, 3), y1);
  // The chamber: a drum on ribs, and the glass over it with this week's cloud in it.
  poTurn(s, 0, 0, y1, [[12, 0, L.c, PO.HULL], [r + 1, yd - y1, L.c, poTile(PO.DASH, PO_TRIM.hull)]], 12); poNeonRing(s, 0, yd - 0.8, 0, r + 1, 0.8, blue);
  poLid(s, poGon(12, r + 1), yd, PO_C.hullDark, false, PO.PAVE);
  poGlassDome(s, 0, 0, yd + 0.2, r, 13.5, 0x2a5f8a, PO_C.steel, () => {
    for (const [x, y, z, q, c, k] of [[0, 6.2, 0, 6.4, 0xb4c4d8, 0.62], [-3, 7.2, 1, 3.8, 0xe8f2fa, 0.8], [2.8, 7.4, -1, 4.2, 0xe8f2fa, 0.8]]) { const ball = () => s.lathe("powcloud", POW_CLOUD, x, y - q * k, z, q, q * k * 2, c, 8); if (x === 0) ball(); else poFine(s, () => s.ico(x, y, z, q * 1.08, c, k)); }
    // (Its lightning runs down into the floor and is wound slowly back up.)
    plHammer(s, [0, -3.4, 0], 7, () => poLit(s, "always", () => { for (const k of [0, Math.PI]) poAt(s, 0, 0, 0, k + 0.6, () => { for (const [a, q, e, f] of [[-0.9, 5.4, 0.9, 3.4], [0.9, 3.9, -0.7, 2.6], [-0.7, 3, 0.5, 0]]) s.poly([[a - 0.4, q, 0], [e - 0.4, f, 0], [e + 0.4, f, 0], [a + 0.4, q, 0]], null, 0xfff2a0); }); }), L.M(6));
    poCollar(s, 0, 0, 0, 2.4, 0.8, 1.2, PO_C.hullMid, 10);
  }, 4, 10);
  // The vane on top of it, and the condensers, no two of a height, each with a ring of its own light at its mouth.
  poAntennas(s, 0, yd + 13.6, 0, 7, PO_C.steel, m);
  const T = [[-1, 1, 0.62], [-1, -1, 1.2], [1, -1, 0.86]];
  T.forEach(([x, z, q], i) => {
    const X = x * m * 11.4, Z = z * 11.4, h = Math.max(9, (H + 6 - y1) * q), w = 4.9;
    poTurn(s, X, Z, y1, [[w, 0, L.c2, PO.RIBS], [w * 0.64, h * 0.62, L.c2, PO.RIBS], [w * 0.82, h, PO_C.hull, PO.BLANK]], 8);
    poNeonRing(s, X, y1 + h - 0.6, Z, w * 0.82, 0.6, blue, 8); poLit(s, "own", () => poLid(s, poGon(8, w * 0.82, X, Z), y1 + h - 0.1, poDark(blue, 0.6)));
    if (i === 1) for (const k of [0, 0.5]) plPuff(s, [2, 8, 0], 9, () => s.ico(X, y1 + h + 1.4, Z, 1.9, 0xe8f2fa, 0.7), k, 0.9);
    // (The pipe that brings its water in.)
    const g = Math.atan2(-X, -Z); poPipe(s, [[X + Math.sin(g) * 3, y1 + 2.6, Z + Math.cos(g) * 3], [X + Math.sin(g) * 6.4, y1 + 2.6, Z + Math.cos(g) * 6.4]], 1, PO_C.steel);
  });
});
// The SOUP™ works. Five pressure cookers feed one vat, which was hung out over them on a gantry when the lot was full. The firm bought the word, so it uses it.
const powSoup = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const y1 = 5.4, m = L.M(1) < 0.5 ? 1 : -1, H = L.h - y1, lean = 0.2, v: PoP3 = [m * Math.sin(lean), Math.cos(lean), 0], p: PoP3 = [-m * 3.2, y1, 0], r = 7.4, T = H - 1, at = (q: number): PoP3 => [p[0] + v[0] * q, p[1] + v[1] * q, 0];
  powFoot(s, L, poRect(L.w, L.d, 4), y1, PO_C.hullMid);
  // The vat: a plain foot, a lit gallery, the body, and its lid.
  const D = T - 5.2; powTurn(s, p, v, [[0, 4.6], [T * 0.36, r], [D, r]], (i) => (i ? L.c : poDark(L.c, 0.62)));
  // (The cap is a pressure vessel's: a bolted flange, ribs, two valves, and the main that takes the SOUP™ away.)
  powTurn(s, p, v, [[D, r + 0.7], [D + 1.3, r + 0.7], [D + 3.6, r * 0.8], [D + 5.2, r * 0.2]], (i) => (i ? L.c : PO_C.hullMid));
  const cap = (g: number, q: number, w: number): PoP3 => [p[0] + v[0] * q + Math.cos(g) * w * v[1], p[1] + v[1] * q - Math.cos(g) * w * v[0], Math.sin(g) * w], main = at(D + 7);
  poFine(s, () => { for (let i = 0; i < 6; i++) { const g = (i + 0.5) * Math.PI / 3; s.skin([cap(g, D + 1.1, r + 0.7), cap(g, D + 3.7, r * 0.82), cap(g, D + 5.3, r * 0.2)], () => 0.42, () => PO_C.hullMid, 4); } for (const g of [0.1, 2.2]) { const o = cap(g, D + 3.6, r * 0.62), u = cap(g, D + 6.6, r * 0.62); poBeam(s, o, u, 1.1, PO_C.steel); s.box(u[0], u[1], u[2], 2.2, 0.6, 2.2, PO_C.warn); } });
  s.skin([at(D + 4.6), main, [-m * 9.4, main[1] - 0.4, 6.4], [-m * 12.6, main[1] - 4, 8.6], [-m * 12.6, y1, 8.6]], () => 1.15, () => PO_C.accentA, 5);
  poLit(s, "own", () => powTurn(s, p, v, [[D - 1.1, r + 0.8], [D + 0.05, r + 0.8]], () => L.neon));
  poFine(s, () => { for (const q of [0.36, 0.56]) powTurn(s, p, v, [[T * q - 0.4, r - 0.3], [T * q - 0.3, r + 0.35], [T * q + 0.4, r + 0.35], [T * q + 0.5, r - 0.1]], () => PO_C.hullMid); });
  // The gantry that it leans on, and its gauge of light.
  for (const k of [-1, 1]) { const q = at(T * 0.66); poBeam(s, [m * 15.4, y1, k * 2.2], [q[0] + m * 5.4, q[1], k * 4.4], 1.5, PO_C.hullMid); }
  const g = (q: number, o: number): PoP3 => { const e = at(T * q); return [e[0] + m * (r + o) * Math.cos(lean), e[1] - Math.sin(lean) * (r + o), 0]; };
  poFine(s, () => poBeam(s, g(0.4, 0.2), g((D - 1.6) / T, 0.2), 1.6, PO_C.hullDark)); poLit(s, "own", () => poBeam(s, g(0.42, 0.8), g(0.42 + ((D - 2) / T - 0.42) * (0.4 + L.M(5) * 0.6), 0.8), 0.9, PO_C.core));
  // The word, before it and behind.
  const e = at(T * 0.56), bh = Math.min(3.5, T * 0.13); for (const k of [0, Math.PI]) { const sign = () => poAt(s, e[0], e[1] - bh * 0.9, k ? -r - 0.4 : r + 0.4, k, () => { poNameBoard(s, "SOUP™", 0, 0, bh, L.neon, L.neon, 0.8); poFine(s, () => { for (const u of [-1, 1]) s.box(u * bh * 0.7, bh * 0.9, -1, 0.8, 0.8, 2.4, PO_C.steel); }); }); if (k) poFine(s, sign); else sign(); }
  // The cookers, close round it, each with its own pipe up into it.
  for (let i = 0; i < 5; i++) {
    const a = m * (Math.PI / 2 + 0.72 + i * 1.21), x = Math.sin(a) * 11.3, z = Math.cos(a) * 11.3, R = [4.6, 4, 4.7, 4.2, 4.6][i], h = Math.max(6.5, H * [0.34, 0.46, 0.4, 0.3, 0.42][i]), c = [PO_C.hull, L.c, PO_C.hullMid, PO_C.hull, L.c][i];
    poTurn(s, x, z, y1, [[R, 0, c], [R, h * 0.66, c, poTile(i % 2 ? PO.HULL : PO.PORT, PO_TRIM.hull)], [R * 0.62, h * 0.92, c, PO.RIBS], [0, h, c]], 8, PO_FLOOR, 3.4);
    poFine(s, () => poCollar(s, x, z, y1 + h * 0.62, R, 0.4, 0.8, PO_C.steel, 8));
    const u = at(h + 3.4), pipe = () => s.skin([[x, y1 + h - 0.6, z], [x, y1 + h + 2.4, z], [u[0], u[1] + 0.4, u[2]]], () => 0.7, () => PO_C.steel, 4); poFine(s, pipe);
    if (i === 1) for (const k of [0, 0.5]) powSteam(s, x + 1.8, y1 + h + 0.6, z, 1.5, m, 7, k);
  }
});
// Second Wind. It pumps the air that moves people through the tubes. The ribs of its three bellows slide apart on the guide masts and show the lit core inside.
const powBellows = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, y1 = 8.5, y2 = y1 + PO_FLOOR * Math.max(2, Math.round(L.floors * 0.2)), up = 5.6, secs = 9, beat = L.M(6), y3 = L.h - 6.4 - up, gap = 0.45, each = (y3 - y2 - 0.6) / 6, Y = Math.max(16, y2 + (y3 - y2) * 0.42);
  poFootDrum(s, L, 15, 12, y1);
  // The pump house.
  poTurn(s, 0, 0, y1, [[11.6, 0, PO_C.hullMid], [10.8, y2 - y1 - 0.9, PO_C.hullMid, poTile(PO.RIBBON, PO_TRIM.hull)], [12.2, y2 - y1, PO_C.hullDark, PO.BLANK]], 12); poLid(s, poGon(12, 12.2), y2, PO_C.hullDark);
  // The bellows: six ribs, two to a drum, round a core that is drawn out with the cap.
  poLit(s, "own", () => poTurn(s, 0, 0, y2, [[7.4, 0, PO_C.core, -1], [7.4, y3 - y2 - 0.4]], 8));
  plSlide(s, [0, up, 0], secs, () => poLit(s, "own", () => poTurn(s, 0, 0, y2 + up + 0.4, [[7.1, 0, PO_C.core, -1], [7.1, y3 - y2 - up - 0.4]], 8)), beat);
  for (let i = 0; i < 6; i++) {
    const d = i >> 1, r = [11.4, 10.2, 11][d], y = y2 + 0.4 + i * each, c = d === 1 ? PO_C.hullMid : L.c;
    plSlide(s, [0, up * (i + 0.5) / 6.5, 0], secs, () => poTurn(s, 0, 0, y, [[r - 2.6, 0, poDark(c, 0.7), -1], [r, (each - gap) * 0.5, poDark(c, 0.7), -1], [r - 2.6, each - gap, c, -1]], 10), beat);
  }
  // The cap, with its arms out to the masts, and the exhaust off to one side.
  plSlide(s, [0, up, 0], secs, () => {
    poTurn(s, 0, 0, y3, [[7, 0, PO_C.hullDark, -1], [12, 0.9, PO_C.hullDark], [12, 2.3, PO_C.hullDark], [0, 4.7, L.c]], 12); poNeonRing(s, 0, y3 + 1.6, 0, 12, 0.6, L.neon);
    for (const k of [-1, 1]) s.boxR(0, y3 + 1.5, 0, 33.4, 1.3, 1.5, PO_C.hullMid, 0, k * Math.PI / 4, 0);
    poTurn(s, m * 4.6, -2.4, y3 + 2.6, [[2.6, 0, PO_C.steel, -1], [2.8, 4.6]], 8); poLid(s, poGon(8, 2.7, m * 4.6, -2.4), y3 + 7.1, PO_C.dark);
  }, beat);
  // (Each mast is as high as the cap goes, and some a good deal higher.)
  for (const [x, z, h] of [[1, 1, 1.5], [-1, 1, 3.4], [1, -1, 5], [-1, -1, 9]]) { const X = x * m * 11.8, Z = z * 11.8, T = y3 + up + 2.4 + h; poBeam(s, [X, 0, Z], [X, T, Z], 1.5, PO_C.hullDark); poFine(s, () => poLit(s, "always", () => s.boxFaces(0b110111, X, T + 0.4, Z, 0.9, 0.9, 0.9, PO_C.warn))); poFine(s, () => s.box(X, T * 0.5, Z, 2.1, 1.2, 2.1, PO_C.steel)); }
  // The intake: a horn from the drum's shoulder that gapes at the sky.
  const X = m * 12.8, n = 8, h: PoP3[] = [[m * 10, 6.4, 0], [X + m, 8.6, 0], [X + m * 1.6, Y - 3, 0], [X + m * 2, Y, 0], [X + m * 2.8, Y + 3.8, 0]];
  s.skin(h, (i) => [1.5, 1.8, 1.4, 1.9, 3.9][i], () => PO_C.hullMid, n); const a = 0.33; poFine(s, () => s.skin([[h[4][0], h[4][1], 0], [h[4][0] - m * Math.sin(a) * 1.4, h[4][1] - Math.cos(a) * 1.4, 0]], (i) => (i ? 0.02 : 3.9), () => PO_C.dark, n));
});
// The Ryder depot. A yard needs ground, so the ships are kept on shelves: long hangars stacked crosswise, open at the ends, with a lift tower in the corner.
const powDepot = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const y1 = 5.4, m = L.M(1) < 0.5 ? 1 : -1, n = Math.max(3, Math.min(5, Math.round((L.h - y1 - 4) / 7))), each = (L.h - y1 - 4) / n, W = 11.6, C = [L.c, PO_C.hull, PO_C.hullMid];
  powFoot(s, L, poRect(L.w, L.d, 3), y1, PO_C.hullMid);
  for (let i = 0; i < n; i++) {
    const y = y1 + i * each, D = 27, high = y > 15, off = (high ? 2.6 : 1.2) * (L.M(20 + i) < 0.5 ? 1 : -1), c = C[(i + Math.floor(L.M(9) * 3)) % 3], h = each - 0.9, R = poRect(W, D, 0, 0, off);
    poAt(s, 0, y, 0, i % 2 ? m * Math.PI / 2 : 0, () => {
      poFine(s, () => s.boxFaces(0b110011, 0, 0.45, off, W - 2, 0.9, D - 3, PO_C.hullDark)); poLid(s, R, 0.9, poDark(c, 0.45), true); poWalls(s, R, R, 0.9, each, c, poTile(i % 2 ? PO.HULL : PO.DASH, PO_TRIM.hull), 2.8, PO_FLOOR, [1, 3]); poLid(s, R, each, poDark(L.roof, 0.9), false, PO.PAVE);
      // The ends: a berth, a lit cave with a ship in it, or a closed hatch.
      for (const k of [1, -1]) poAt(s, 0, 0.9, off + k * D / 2, k > 0 ? 0 : Math.PI, () => {
        const open = k * off > 0 || L.M(40 + i) < 0.35, a = W / 2;
        if (!open) { poPanel(s, 0, 0, W, h, c, PO.BLANK, 0); poPanel(s, 0, 0.5, W - 1.4, h - 1, c, poTile(PO.HATCH, L.neonT), 0.06, 2, 1); return; }
        const z = -6, t = 0.7; poLit(s, "own", () => { s.poly([[-a, 0, z], [a, 0, z], [a, h, z], [-a, h, z]], null, POW_FIRE); });
        poLit(s, "dim", () => { for (const q of [1, -1]) s.poly(q > 0 ? [[a - t, 0, z], [a - t, 0, 0], [a - t, h, 0], [a - t, h, z]] : [[t - a, 0, 0], [t - a, 0, z], [t - a, h, z], [t - a, h, 0]], null, PO_C.hullMid); s.poly([[-a, 0.1, 0], [a, 0.1, 0], [a, 0.1, z], [-a, 0.1, z]], null, PO_C.hullMid); });
        poFine(s, () => { for (const q of [-1, 1]) poPanel(s, q * (a - t / 2), 0, t, h, c, -1, 0); poPanel(s, 0, h - 1, W, 1, c, -1, 0.01); }); poNeonBar(s, 0, -0.8, W, 0.7, L.neon, 0.05);
        const u = high ? Math.min(4.6, 19.3 - Math.abs(off) - D / 2) : 1.2; if (k * off > 0) powShip(s, (i % 2 ? 1 : -1) * 1, 0.4, u - 4.9, 0, PO_C.white, PO_C.accentA);
      });
    });
  }
  // The lift tower, and the arm that swings a load across.
  const X = m * 10.4, Z = -10.4, T = L.h + 3; poTurn(s, X, Z, y1, [[4, 0, PO_C.hullMid], [3.5, T - y1, PO_C.hullMid, poTile(PO.SLIT, PO_TRIM.hull)], [4.9, T - y1 + 1.4, L.c, PO.BLANK], [4.9, T - y1 + 4.6, L.c, poTile(PO.CURTAIN, PO_TRIM.hull)]], 8); poLid(s, poGon(8, 4.9, X, Z), T + 4.6, L.roof);
  plSwing(s, [X, T + 6, Z], "y", 0.35, 24, () => { const e: PoP3 = [X - m * 13, T + 8, Z + 13]; poBeam(s, [X + m * 3.4, T + 7.2, Z - 3.4], e, 1, PO_C.steel); poBeam(s, [X, T + 4.4, Z], [X, T + 8.4, Z], 1.8, PO_C.hullDark); poFine(s, () => poBeam(s, e, [e[0], e[1] - 2.4, e[2]], 0.3, PO_C.dark)); s.box(e[0], e[1] - 3.4, e[2], 4.4, 2.4, 2.6, PO_C.kraft); });
  for (const k of [0, Math.PI]) { const sign = () => poAt(s, -m * 2, L.h, k ? 1 : 2, k, () => poNameBoard(s, "RYDER", 0, 0, 2.6, L.neon, L.neon, 0.5)); if (k) poFine(s, sign); else sign(); }
});
// The Moon Dock. Somebody sent up to the moon for a cheese in 2931, and the cable has not come to an end yet.
const powWaiter = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, h = Math.max(13, L.h * 0.56), r = 6.4, wx = -m * 5, wy = h + 1.8, cx = wx + m * r, far = 170;
  poTurn(s, 0, 0, 0, [[14.4, 0, PO_C.hullMid], [15.8, h * 0.4, PO_C.hullMid, PO.HULL], [15.8, h * 0.4 + 3.6, PO_C.hullMid, poTile(PO.RIBBON, PO_TRIM.hull)], [13.6, h * 0.86, L.c, PO.HULL], [13.6, h, L.c, PO.BLANK]], 14); poLid(s, poGon(14, 13.6), h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonRing(s, 0, h * 0.4 + 4.2, 0, 15.4, 0.6, L.neon, 14);
  powPorch(s, L, 10, 5, PO_C.hullMid, L.c); for (const [a, q] of [[1.2, 0], [-1.2, 1], [Math.PI, 0], [2.3, 1], [-2.3, 0]]) poAt(s, Math.sin(a) * 14.3, 0, Math.cos(a) * 14.3, a, () => { if (q) { poLit(s, "own", () => poPanel(s, 0, 0.2, 4.6, 3.6, POW_FIRE, -1, 0.3)); poFrame(s, 0, 0.2, 4.6, 3.6, 0.4, 0.8, L.c, false); } else poPanel(s, 0, 0.2, 4.6, 4, L.c, poTile(PO.HATCH, L.neonT), 0.3, 1, 1); });
  // The slot, between two thick cheeks, with light coming up out of it, and the winding wheel in it.
  poLit(s, "own", () => poLid(s, poRect(17, 2.8, 0, wx + m), h + 0.06, POW_FIRE));
  for (const k of [-1, 1]) { const A = poRect(17, 3, 0, wx + m, k * 3.1), B = poRect(9, 3, 0, wx + m, k * 3.1); poWalls(s, A, B, h, h + 4.2, PO_C.hullMid, PO.BLANK); poLid(s, B, h + 4.2, PO_C.hullDark); }
  plTurn(s, [wx, wy, 0], "z", -14 * m, () => {
    s.skin(Array.from({ length: 13 }, (_, i) => [wx + Math.cos(i / 12 * Math.PI * 2) * (r - 0.3), wy + Math.sin(i / 12 * Math.PI * 2) * (r - 0.3), 0]), () => 0.8, () => PO_C.steel, 4);
    for (let i = 0; i < 3; i++) { const g = i * Math.PI / 3, x = Math.cos(g) * (r - 0.6), y = Math.sin(g) * (r - 0.6); poBeam(s, [wx - x, wy - y, 0], [wx + x, wy + y, 0], 0.7, L.c); }
  });
  // The cable, and the three fins that hold it at three heights.
  poBeam(s, [cx, wy, 0], [cx, wy + far, 0], 0.9, PO_C.steel);
  for (const [g, q] of [[0, 1], [1.9, 0.66], [-1.9, 0.42]]) { const T = Math.max(8, (L.h - h) * 1.15 + 4) * (0.4 + q), y = h - 0.4; poFin(s, cx, y, 0, m * (Math.PI / 2) + g, [[5.4, 0], [11.6, 0], [1.9, T], [0.4, T], [0.4, T - 4]], 1.5, q === 1 ? L.c : L.c2, q === 1 ? L.neon : 0); s.box(cx, y + T - 1.4, 0, 2.6, 1.6, 2.6, PO_C.hullDark); }
  for (let i = 3; i * 10 < far; i++) { const lamp = () => poLit(s, "always", () => s.boxFaces(0b110011, cx, h + i * 10, 0, 1.7, 1.1, 1.7, i % 2 ? PO_C.warn : PO_C.core)); if (i % 2) poFine(s, lamp); else lamp(); }
  // The pod on its way up, over the highest fin.
  const y = h + Math.max(8, (L.h - h) * 1.15 + 4) * 1.4 + 3; plSlide(s, [0, 22, 0], 26, () => { poTurn(s, cx, 0, y, [[0.6, 0, PO_C.hullDark, -1], [2.7, 1.4], [2.7, 4.8, PO_C.white], [0.6, 6.6, PO_C.hullDark]], 8); poNeonRing(s, cx, y + 1.8, 0, 2.7, 0.3, L.neon, 8); }, L.M(3));
});

// ---- slabs ----
// The Sealant Works. The hulls are held together by welds and good faith, and the good faith is made here.
const powGlueworks = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const y1 = 5.2, m = L.M(1) < 0.5 ? 1 : -1, H = L.h - y1 - 5.4, V: [number, number, number, number][] = [[-9.8, 5.6, 1, L.c], [-1, 4, 0.62, PO_C.hull], [6.2, 3.6, 0.84, L.c], [12.2, 2.9, 0.46, PO_C.hull]], glue = PO_C.core, yc = L.h - 2.4;
  powFoot(s, L, poRect(L.w, L.d, 2), y1, PO_C.hullMid);
  V.forEach(([u, r, q, c], i) => {
    const x = m * u, h = Math.max(4.4, H * q), n = i ? 8 : 12, y = y1 + h; poTurn(s, x, 0, y1, [[r * 0.86, 0, c], [r, h * 0.3, c, PO.HULL], [r, h - 1.2, c, i ? PO.HULL : poTile(PO.PORT, PO_TRIM.hull)], [r + 0.5, h, PO_C.hullMid, PO.BLANK]], n);
    poLit(s, "own", () => poLid(s, poGon(n, r + 0.1, x, 0), y - 0.06, glue)); poNeonRing(s, x, y1 + h * 0.3, 0, r, 0.35, glue, n); if (h > 9) poFine(s, () => poNeonRing(s, x, y1 + h * 0.65, 0, r, 0.25, glue, n));
    if (i) { const w = V[i - 1], a = Math.min(h, Math.max(4.4, H * w[2])) * 0.7 + y1; poFine(s, () => poPipe(s, [[m * w[0], a, 3], [x, a, 2.4]], 0.6, PO_C.steel, 0)); }
  });
  // The arm that stirs the largest.
  const X = m * V[0][0], Y = y1 + Math.max(4.4, H); plTurn(s, [X, Y, 0], "y", 11 * m, () => { s.cyl(X, Y + 1, 0, 0.7, 2.4, PO_C.hullDark, 6); s.box(X, Y + 1.7, 0, 8.4, 0.7, 0.9, PO_C.accentB); for (const k of [-1, 1]) s.boxFaces(0b110011, X + k * 3.4, Y + 0.7, 0, 1.6, 1.8, 0.4, PO_C.accentB); });
  // The crane: two rails on two pairs of legs that go on past the end of the lot, with a hook out there and the vats' light on its underside.
  const x0 = -m * 15.6, x1 = m * 19, w = Math.abs(x1 - x0);
  for (const k of [-1, 1]) { s.box((x0 + x1) / 2, yc, k * 6.9, w, 1.7, 1, PO_C.hullMid); poLit(s, "own", () => s.boxFaces(k > 0 ? 0b010000 : 0b100000, (x0 + x1) / 2, yc, k * 6.95, w, 0.9, 1.06, L.neon)); poLit(s, "dim", () => s.boxFaces(0b001000, (x0 + x1) / 2, yc - 0.03, k * 6.9, w, 1.7, 1, glue)); for (const x of [-13.4, 9.6]) poBeam(s, [m * x, y1 - 1.2, k * 6.9], [m * x, yc, k * 6.9], 1.1, PO_C.hullMid); }
  const T = m * 16.6; s.box(T, yc + 1.4, 0, 4, 1.5, 14.6, L.c); poBeam(s, [T, yc + 0.8, 0], [T, yc - 4.4, 0], 0.3, PO_C.dark); s.box(T, yc - 5.6, 0, 3, 2.6, 3.6, PO_C.kraft); poFine(s, () => { s.box(T, yc + 3, 3, 2.6, 2, 3, L.c2); poLit(s, "lamp", () => s.boxFaces(0b010011, T, yc + 3.2, 3.02, 2.64, 1, 3, PO_C.lamp)); });
});
// Tun & Daughters, the tube works. Glass for people is bent here, and the daughters try each bend for size.
const powTubeworks = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const F = PO_FLOOR, m = L.M(1) < 0.5 ? 1 : -1, y1 = 5.2, r = 5.9, h = Math.max(y1 + F * 2.4, L.h - 13.6), cy = h + r + 0.6, R = poRound(31, 14, 6.6), N = 8, turns = 3, hot = poMix(L.neon, PO_C.white, 0.35);
  powFoot(s, L, poRect(L.w, L.d, 2), y1);
  const a = y1 + (h - y1) * 0.4, tall = h - y1 > 20;
  if (tall) { poWalls(s, R, R, y1, a, L.c, PO.HULL); poWalls(s, R, R, a, a + F * 2, PO_C.hullMid, poTile(PO.RIBBON, PO_TRIM.hull)); poWalls(s, R, R, a + F * 2, h - F - 0.6, L.c, PO.HULL); poFine(s, () => poNeonEdge(s, R, a - 0.3, 0.5, L.neon)); } else poWalls(s, R, R, y1, h - F - 0.6, L.c, PO.HULL);
  poWalls(s, R, R, h - F - 0.6, h - 0.6, L.c, poTile(PO.CAPSULE, PO_TRIM.hull)); poWalls(s, R, poGrow(R, 0.7), h - 0.6, h, PO_C.hullMid, PO.BLANK); poLid(s, poGrow(R, 0.7), h, poDark(L.roof, 0.8), false, PO.PAVE);
  // The furnace's slit, up the whole of the front.
  for (const k of [0, Math.PI]) poAt(s, -m * 5.4, y1, 0, k, () => { poLit(s, "own", () => poPanel(s, 0, 0.5, 2.2, h - y1 - 1.2, POW_FIRE, -1, 7.1)); if (!k) poFine(s, () => poAt(s, 0, 0, 7, 0, () => poFrame(s, 0, 0.5, 2.2, h - y1 - 1.2, 0.7, 0.9, PO_C.hullDark, false))); });
  // The coil. One end comes up out of the roof and the other goes over the edge of it.
  const at = (i: number): PoP3 => { const g = i / N * Math.PI * 2; return [m * (-5.6 + 19 * i / (turns * N)), cy - Math.cos(g) * r, Math.sin(g) * r]; };
  poLit(s, "own", () => s.skin([[-m * 7.4, h - 0.6, -0.6], ...Array.from({ length: turns * N + 1 }, (_, i) => at(i)), [m * 15.4, h - 0.8, 0]], () => 1.1, (i) => (i % 2 ? hot : L.neon), 4));
  for (const x of [-4.2, 4, 12]) poFine(s, () => { for (const k of [-1, 1]) poBeam(s, [m * x, h, k * 6.8], [m * x, cy - 1.8, k * 5.8], 1, PO_C.hullDark); s.box(m * x, h + 0.5, 0, 1.2, 1, 13, PO_C.hullDark); });
  // The chimneys.
  for (const [x, z, q, t] of [[-12.4, 1.8, 1, 2.5], [-8.6, -3.2, 0.62, 1.9]]) { const H = (L.h + 2 - h) * q; poTurn(s, m * x, z, h, [[t * 1.2, 0, PO_C.hullMid], [t * 0.8, H - 1.8, PO_C.hullMid, PO.RIBS], [t * 1.15, H, PO_C.hullDark, PO.BLANK]], 8); poLit(s, "own", () => poLid(s, poGon(8, t * 1.1, m * x, z), h + H - 0.1, POW_FIRE)); for (const k of q === 1 ? [0, 0.5] : []) powSteam(s, m * x, h + H + 1, z, t * 0.8, -m, 8, k); }
});
// Leans what `f` draws towards +x by `a` radians about the point (x, y).
function powTilt(s: Batch, x: number, y: number, a: number, f: () => void) {
  const n0 = s.mark(); f();
  const { pos, nrm } = s as unknown as Record<"pos" | "nrm", Float32Array>, c = Math.cos(a), q = Math.sin(a), n1 = s.mark() * 3;
  for (let o = n0 * 3; o < n1; o += 3) { const u = pos[o] - x, v = pos[o + 1] - y, i = nrm[o], j = nrm[o + 1]; pos[o] = x + u * c + v * q; pos[o + 1] = y - u * q + v * c; nrm[o] = i * c + j * q; nrm[o + 1] = j * c - i * q; }
}
// A hoop of light on ring R that swells out of nothing at y, goes `by` m up (or down) and is gone.
const powHoop = (s: Batch, R: PoRing, y: number, by: number, c: number, secs: number, phase: number) => plPuff(s, [0, by, 0], secs, () => poLit(s, "always", () => { poWalls(s, R, R, y, y + 0.5, c, -1, 999, 999); const I = R.slice().reverse(); poWalls(s, I, I, y, y + 0.5, c, -1, 999, 999); }), phase, 0.15);
// The Hover Works makes and mends the lifters that keep the town up. Its floors stand on nothing but what is made on them. (A moving part is drawn whole at any distance, so each has few triangles.)
const powChoir = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, y1 = 5.2, n = 3, each = (L.h - y1 - 1) / n, t = Math.min(12, each * 0.66), glow = poMix(L.neon, PO_C.white, 0.5), W = [15.8, 12.8, 14.6], X = [0, 3, -1.6], C = [L.c, PO_C.hull, L.c2], oval = (w: number, d: number, x: number) => poGon(10, w, x, 0, 0, d);
  powFoot(s, L, poRect(L.w, L.d, 2), y1, PO_C.hullMid);
  // The emitter, let into the roof of the ground hall.
  const E = oval(12.6, 6.6, 0); poWalls(s, E, poGrow(E, 0.6), y1, y1 + 1.5, PO_C.hullDark, PO.BLANK); poFine(s, () => poWalls(s, poGrow(E, 0.6), poGrow(E, -0.9), y1 + 1.5, y1 + 1.6, PO_C.steel, PO.BLANK)); poLit(s, "always", () => poLid(s, poGrow(E, 0.4), y1 + 1.55, glow));
  for (let i = 0; i < n; i++) {
    const y = y1 + 3.6 + i * each, w = W[i], x = X[i] * m, D = 7.9, R = oval(w, D, x), G = oval(w - 0.7, D - 0.5, x), K = oval(w * 0.52, D * 0.5, x), P = oval(w * 0.66, D * 0.6, x), c = C[i], a = t * 0.26, e = t * 0.8, ill = i === 1, lamp = ill ? PO_C.warn : L.neon;
    plSlide(s, [0, 1.3, 0], 17 + i * 4, () => powTilt(s, x, y + t / 2, ill ? m * 0.1 : 0, () => {
      // One floor: a keel with the lifter in it, a rim of light, a band of windows and a low roof. (The middle one's lifter is being mended.)
      poLit(s, "always", () => poLid(s, K, y, ill ? PO_C.warn : glow, true)); poWalls(s, K, R, y, y + a, poDark(c, 0.62), -1); poLit(s, "own", () => poWalls(s, R, R, y + a, y + a + 1, lamp, -1));
      poWalls(s, R, G, y + a + 1, y + e, c, -1); poWalls(s, G, P, y + e, y + t, poDark(c, 0.85), -1); poLid(s, P, y + t, L.roof);
      const hw = Math.min(3.6, e - a - 2.2), yw = y + (a + 1 + e - hw) / 2, lit = [poMix(PO_C.dark, PO_C.neonB, 0.5), poMix(PO_C.dark, PO_C.lamp, 0.55), poMix(PO_C.dark, PO_C.neonB, 0.36)];
      for (let k = 0; k < 10; k++) poOn(s, G, k, yw, 0, (l) => poLit(s, "own", () => { for (const q of [-1, 1]) if ((k * 2 + q + i) % 8 !== 1) poPanel(s, q * l * 0.23, 0, l * 0.38, hw, lit[Math.floor(L.M(100 + i * 40 + k * 2 + q) * 3) % 3], -1, 0.7); }));
      // (On the top one, the bridge that watches the rest.)
      if (i === n - 1) { const V = poRect(8, 5, 0, x - m * 3), U = poRect(5.6, 3.4, 0, x - m * 3); poLit(s, "own", () => poWalls(s, V, U, y + t - 0.1, y + t + 2.4, poMix(PO_C.dark, PO_C.lamp, 0.6), -1)); poLid(s, U, y + t + 2.4, L.roof); }
    }), L.M(10 + i));
    // What it stands on.
    const from = i ? y - each + t + 1.6 : y1 + 1.8; powHoop(s, poGon(8, w * 0.44, x, 0, 0, 3.8), from, Math.max(1.2, y - from - 0.4), ill ? PO_C.warn : glow, 5, 0.3 * i);
  }
});
// Hoarding & Sons, makers and menders of billboards. One that is left unclamped takes off, and the plates behind them show which ones were.
const POW_POSTERS = ["rocket", "bowl", "planet", "robot", "fish", "eye"] as const;
const powRack = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, y1 = 7.2, e = (L.h - y1) / 3, t = 0.9, bh = Math.min(e - 1.6, 9), bw = 11, k0 = Math.floor(L.M(3) * 6), X = -m * 12.4, mid = m * 3.6, plate = poMix(PO_C.steel, PO_C.hullDark, 0.5);
  poFootLegs(s, L, y1);
  // The workshop, a round tower at one end that all the decks are hung on, with its lookout on top.
  poTurn(s, X, 0, y1, [[4.7, 0, L.c, PO.HULL], [4.2, L.h - y1 - 1, L.c, poTile(PO.CAPSULE, PO_TRIM.hull)], [6.2, L.h - y1 + 1.4, poDark(L.c, 0.6), PO.BLANK], [6.2, L.h - y1 + 4.6, L.c, poTile(PO.RIBBON, PO_TRIM.hull)], [1.4, L.h - y1 + 6, L.roof, PO.RIBS]], 10); poNeonRing(s, X, L.h + 1.8, 0, 6.2, 0.6, L.neon, 10); poAntennas(s, X, L.h + 5.6, 0, 6, PO_C.steel, m);
  // The decks, open to the front. The top one has no roof.
  for (const i of [1, 2]) { const y = y1 + i * e, R = poRect(25, 14.6, 0, mid); poWalls(s, R, R, y - t, y, L.c, PO.BLANK, 99, 99); poLid(s, R, y - t, PO_C.hullDark, true); poLid(s, R, y, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, R, y - t + 0.05, 0.8, L.neon); }
  for (const z of [-6.6, 6.6]) for (const x of [m * 15.2, m * 3.2]) poBeam(s, [x, y1, z], [x, y1 + 2 * e, z], 1.2, PO_C.hullMid);
  // (A board in poAt's frame, its foot's middle at the origin, in two clamps, with the two engines that it flies on.)
  const board = (k: number, both: boolean) => {
    s.box(0, bh / 2 + 0.6, 0, bw, bh, 0.9, PO_C.hullDark); const q = Math.min(bh - 1, 6), yq = 0.6 + (bh - q) / 2, n = [PO_TRIM.neonA, PO_TRIM.neonB, PO_TRIM.neonC][k % 3], N = [PO_C.neonA, PO_C.neonB, PO_C.neonC][k % 3];
    for (const g of both ? [0, Math.PI] : [0]) poAt(s, 0, yq, 0, g, () => { poIcon(s, POW_POSTERS[k % 6], q / 2 - bw / 2 + 0.4, 0, q, PO_C.hullDark, n, 0.5); poPanel(s, q / 2 + 0.1, q * 0.1, bw - q - 1.2, q * 0.8, PO_C.hullDark, poTile(PO.SCREEN, n), 0.5, 1, 1); poNeonFrame(s, 0, 0.6 - yq + 0.4, bw - 0.7, bh - 0.8, 0.32, N, 0.49); });
    for (const u of [-1, 1]) { s.box(u * bw * 0.3, 0.6, 0, 1.7, 1.6, 2.8, PO_C.accentB); poFine(s, () => { s.box(u * bw * 0.3, bh + 0.7, 0, 1.4, 1, 2, PO_C.accentB); s.cyl(u * bw * 0.5, bh * 0.4, 0, 0.6, 2.6, PO_C.steel, 6); }); }
  };
  for (let i = 0; i < 3; i++) for (const k of [-1, 1]) {
    const x = mid + k * m * 5.9, y = y1 + i * e, none = k > 0 && i !== 1;   // (Two have gone: one from the lowest deck and one from the top.)
    // The blast plate, leaning back, with the burn of the board that went.
    if (i < 2 || k > 0) poAt(s, x, y, -6.2, 0, () => {
      const a = 5.8, H = e - (i === 2 ? 0 : t) - 0.2; s.poly([[-a, 0, 1], [a, 0, 1], [a, H, 0], [-a, H, 0]], null, plate); s.poly([[a, 0, -0.2], [-a, 0, -0.2], [-a, H, -0.2], [a, H, -0.2]], [[0, 0], [4, 0], [4, 2], [0, 2]], PO_C.hullMid, i % 2 ? PO.VENT : PO.HULL);
      const burn = (r: number, c: number, o: number) => poStar(s, 0, H * 0.46, Array.from({ length: 12 }, (_, j) => { const g = j / 12 * Math.PI * 2, w = r * (0.86 + 0.14 * Math.sin(j * 2.3)); return [Math.cos(g) * w * 1.4, Math.sin(g) * w] as [number, number]; }), c, o);
      if (none) { burn(H * 0.42, PO_C.dark, 1.02); poLit(s, "dim", () => burn(H * 0.13, POW_FIRE, 1.08)); }
    });
    if (none || (i === 2 && k > 0)) continue;
    const slid = i === 2; poAt(s, slid ? mid + m * 1 : x, y, slid ? 6 : 0.6, slid ? m * 0.95 : m * 0.14 * k, () => board(k0 + i * 2 + (k > 0 ? 1 : 0), slid));
  }
});
// Quite Frankly, who service refusal lasers. Nobody has ever bought a small one, so the sign on the roof is a sample.
const powLasers = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, y1 = 5.4, h = Math.max(y1 + 5, L.h - 11), px = -m * 4, py = h + 7.8, fin = poMix(PO_C.steel, PO_C.hullDark, 0.25), A = poRect(31, 14.2, 3), B = poRect(28.6, 12.6, 3);
  poFoot(s, L, poRect(L.w, L.d, 2), y1, PO_C.hullMid);
  poWalls(s, A, B, y1, h, L.c, poTile(PO.RIBBON, PO_TRIM.hull)); poLid(s, B, h, poDark(L.roof, 0.8), false, PO.PAVE); poNeonEdge(s, B, h - 1, 1, L.neon);
  // The turret and its two cheeks.
  poTurn(s, px, 0, h, [[5.6, 0, PO_C.hullMid], [4.4, 3.4, PO_C.hullMid, PO.HULL]], 10); poLid(s, poGon(10, 4.4, px, 0), h + 3.4, PO_C.hullDark);
  for (const k of [-1, 1]) { const lo = poRect(5.4, 1.1, 0, px, k * 3.7), hi = poRect(2.6, 1.1, 0, px, k * 3.7); poWalls(s, lo, hi, h + 3, py + 1.6, PO_C.hullDark, PO.BLANK); poLid(s, hi, py + 1.6, PO_C.hullDark); }
  // The laser.
  plSwing(s, [px, py, 0], "z", 0.055, 20, () => {
    const p: PoP3 = [px, py, 0], v: PoP3 = [m, 0, 0];
    powTurn(s, p, v, [[-10.6, 0.02], [-10, 2], [-6.4, 2.9], [4.4, 2.9], [5.8, 1.7], [20.4, 1.4], [20.8, 2.3], [22.8, 2.3]], (i) => (i < 1 || i > 5 ? PO_C.steel : i < 3 ? PO_C.accentB : i === 3 ? PO_C.hullDark : PO_C.steel), 10);
    poLit(s, "own", () => { for (const q of [6.6, 10, 13.4, 16.8]) powTurn(s, p, v, [[q, 2.3], [q + 1, 2.3]], () => L.neon, 8); });
    poLit(s, "always", () => powTurn(s, p, v, [[22.4, 2.28], [22.5, 0.02]], () => PO_C.white, 10));
  }, L.M(4));
  // The cooling fins: a low bank before it and a high one behind.
  for (let i = 0; i < 6; i++) { const x = px + m * (5.4 + i * 2.5); poFin(s, x, h, 2.9, 0, [[0, 0], [3, 0], [2.4, 3], [0, 3.6]], 0.7, fin); if (i < 5) poFin(s, x, h, -2.9, Math.PI, [[0, 0], [3.1, 0], [3.1, 10.4 - i], [0.6, 11.6 - i]], 0.8, fin); }
  poAntennas(s, -m * 12.4, h, -4.8, 7, PO_C.steel, m);
});
// The Forms Mill. The city tried to do without forms for an afternoon in 2733. The mill has run all night ever since.
const powPapermill = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.M(1) < 0.5 ? 1 : -1, r = 6.2, hT = L.h - r, X = -m * 2.6, B = poRect(25, 10.4, 1.2, 0, -0.6), W = 14.4, a = X - W / 2, e = X + W / 2, tile = poTile(PO.SCREEN, L.neonT), y0 = 5.4, z0 = -0.6, U = 4;
  // The box, which comes down to the deck, with its skirt.
  poWalls(s, B, B, 0, hT - 1, L.c, PO.HULL, 2.8, PO_FLOOR, [1, 3, 5, 7]); poWalls(s, B, B, 0, hT - 1, L.c, poTile(PO.DASH, PO_TRIM.hull), 2.8, PO_FLOOR, [0, 2, 4, 6]); poLid(s, B, hT - 1, PO_C.hullDark);
  const K = poRect(L.w - 2, 13.6, 2, 0, -0.6); poWalls(s, K, K, 0, 4.2, L.c2, poTile(PO.HATCH, L.neonT), 4.4, 4.2); poWalls(s, K, poGrow(B, 0.1), 4.2, 6.4, poDark(L.c2, 0.8), PO.BLANK); powPorch(s, L, 5, 4.8, L.c2, L.c);
  // The great roller under the top of the sheet, and the two that stick out lower down.
  const roll = (y: number, q: number, l: number, secs: number, x: number) => plTurn(s, [0, y, z0], "x", secs, () => {
    s.cyl(x, y, z0, q, l, poMix(PO_C.steel, PO_C.hullDark, q > 4 ? 0.35 : 0), q > 4 ? 14 : 8, 0, Math.PI / 2); for (const k of [-1, 1]) { s.boxFaces(k > 0 ? 0b111101 : 0b111110, x + k * (l / 2 + 0.2), y, z0, 0.5, q * 1.7, q * 0.42, PO_C.hullDark); poLit(s, "own", () => s.boxFaces(k > 0 ? 1 : 2, x + k * (l / 2 + 0.25), y + q * 0.6, z0, 0.5, q * 0.34, q * 0.34, L.neon)); }
  });
  roll(hT, r - 0.25, 25, -16, m * 1.4); roll(6.4 + (hT - 6.4) * 0.62, 2.1, 31.4, 6, 0); roll(6.4 + (hT - 6.4) * 0.26, 2.1, 31.4, 6, 0);
  // The sheet: up the front, over, and down behind.
  const V = Math.max(2, Math.round((hT - y0) / 3.6)); s.poly([[a, y0, z0 + r], [e, y0, z0 + r], [e, hT, z0 + r], [a, hT, z0 + r]], [[0, 0], [U, 0], [U, V], [0, V]], PO_C.hullDark, tile); s.poly([[a, hT, z0 - r], [e, hT, z0 - r], [e, y0, z0 - r], [a, y0, z0 - r]], [[0, V], [U, V], [U, 0], [0, 0]], PO_C.hullDark, tile);
  for (let i = 0; i < 6; i++) { const f = i / 6 * Math.PI, g = (i + 1) / 6 * Math.PI, P = (x: number, q: number) => [x, hT + Math.sin(q) * r, z0 + Math.cos(q) * r]; s.poly([P(a, f), P(e, f), P(e, g), P(a, g)], [[0, i], [U, i], [U, i + 1], [0, i + 1]], PO_C.hullDark, tile); }
  // (Its two edges are neon, and it comes out of a slot in the skirt.)
  poLit(s, "own", () => { for (const x of [a, e]) s.skin([[x, y0, z0 + r], [x, hT, z0 + r], ...[1, 2, 3, 4, 5].map((i) => [x, hT + Math.sin(i / 6 * Math.PI) * r, z0 + Math.cos(i / 6 * Math.PI) * r]), [x, hT, z0 - r], [x, y0, z0 - r]], () => 0.42, () => L.neon, 3); });
  s.box(X, y0, z0, W + 1.6, 1.3, r * 2 + 1.1, PO_C.hullMid);
  // The dust pipe, up the other end and well over the roof.
  const px = -m * 14, H = L.h + 5 - 4.2; poTurn(s, px, -5, 4.2, [[2, 0, L.c], [1.5, H - 3, L.c, PO.RIBS], [2.3, H - 1.6, PO_C.hullDark, PO.BLANK], [2.3, H, PO_C.hullDark]], 8); poLid(s, poGon(8, 2.2, px, -5), 4.1 + H, PO_C.dark); poNeonRing(s, px, 4.2 + H - 0.7, -5, 2.3, 0.4, L.neon, 8); for (const k of [0, 0.5]) powSteam(s, px, 5.4 + H, -5, 1.5, m, 8, k);
  // The foreman's cabin, hung on the end wall between the rollers where there is room.
  if (hT > 34) poTurn(s, m * 12.6, z0, 6.4 + (hT - 6.4) * 0.44 - 2.7, [[0.6, 0, poDark(L.c, 0.6)], [2.9, 1.4, poDark(L.c, 0.6), PO.BLANK], [2.9, 4.4, L.c, poTile(PO.PORT, PO_TRIM.hull)], [0.6, 5.4, L.roof, PO.BLANK]], 8);
});

// ---- small lots ----
// The Night Fuel Works. A night without coffee grounded the city in 2751, and coffee has been classed as fuel ever since.
const powCoffeemill = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const m = L.shut(1) ? -1 : 1, y1 = 7, X = m * 3.5, r = 4.2, hy = L.h - 12.4, up = hy + 5.4, bean = poMix(PO_C.dark, PO_C.accentA, 0.24), yb = Math.max(y1, hy - 17), K = poRect(6.8, 11, 1.4, -m * 3.8, -0.6);
  poFootDrum(s, L, 7.3, 6.8, y1);
  // The plant: a plain block on one side of the lot, with the control floor on top of it and its vents.
  poWalls(s, poRect(5.6, 9, 1.2, -m * 3.4, -0.6), K, y1 - 0.6, y1 + 1.6, poDark(L.c, 0.6), PO.BLANK); const mid = y1 + (L.h - y1) * 0.36, M = mid + PO_FLOOR * 2;
  if (yb > y1) { poWalls(s, K, K, y1 + 1.6, mid, L.c, PO.HULL); poWalls(s, K, K, mid, M, PO_C.hullMid, poTile(PO.CAPSULE, PO_TRIM.hull)); poWalls(s, K, K, M, L.h - PO_FLOOR, L.c, PO.HULL); } else poWalls(s, K, K, y1 + 1.6, L.h - PO_FLOOR, L.c, PO.HULL);
  poWalls(s, K, K, L.h - PO_FLOOR, L.h, L.c, poTile(PO.RIBBON, PO_TRIM.hull)); poLid(s, K, L.h, L.roof); poNeonEdge(s, K, L.h - PO_FLOOR - 0.8, 0.8, L.neon);
  for (const [z, h] of [[-3.6, 3.4], [-0.4, 5]]) { poTurn(s, -m * 4.4, z, L.h - 0.1, [[1.3, 0, PO_C.hullMid], [1.1, h, PO_C.hullMid, PO.RIBS]], 8); poLid(s, poGon(8, 1.1, -m * 4.4, z), L.h + h - 0.1, PO_C.dark); }
  poFine(s, () => { const e = m > 0 ? 6 : 2; poOn(s, K, 0, 0, 0, () => { for (let y = y1 + 6; y < L.h - 7; y += PO_FLOOR * 2) poPanel(s, 0, y, 2.4, 2.4, L.c, poTile(PO.PORT, PO_TRIM.hull), 0.06, 1, 1); }); poOn(s, K, e, 0, 0, () => poPipe(s, [[2.6, y1 + 1.6, 0.6], [2.6, L.h - 5, 0.6]], 0.5, PO_C.steel, PO_C.hullMid)); poAntennas(s, -m * 2.4, L.h, 3, 6, PO_C.steel, m); });
  // (In a tall plant the mill and the hopper stand on a platform of their own.)
  if (yb > y1) { const P = poRect(8.4, 10.4, 0, m * 3.6); poWalls(s, P, P, yb - 1.2, yb, PO_C.hullMid, PO.BLANK, 99, 99); poLid(s, P, yb - 1.2, PO_C.hullDark, true); poLid(s, P, yb, PO_C.hullDark); poTurn(s, X, 0, y1, [[2.6, 0, PO_C.hullMid], [2.1, (yb - y1) * 0.8, PO_C.hullMid, PO.HULL], [3.8, yb - y1 - 1.1, PO_C.hullMid, PO.BLANK]], 8); }
  // The hopper, held out from the block in a square frame: beans to two thirds, and clear above them.
  for (const k of [-1, 1]) { poBeam(s, [X + m * 3.6, yb - 0.2, k * 4.2], [X + m * 3.6, up + 0.5, k * 4.2], 0.9, PO_C.hullMid); s.box(m * 3.2, up, k * 4.2, 8.6, 1, 0.9, PO_C.hullMid); } s.box(X + m * 3.6, up, 0, 0.9, 1, 8.4, PO_C.hullMid);
  poLit(s, "dim", () => poTurn(s, X, 0, hy, [[1, 0, poMix(bean, PO_C.accentA, 0.5), -1], [r * 0.9, 2.8, poMix(bean, PO_C.accentA, 0.45)], [r, 5.4, poMix(bean, PO_C.accentA, 0.12)]], 10)); poLid(s, poGon(10, r, X, 0), up, bean);
  poGlassDome(s, X, 0, up + 0.2, r - 0.1, 3.6, PO_C.glass, PO_C.steel, () => poFine(s, () => { for (let i = 0; i < 3; i++) s.ico(Math.sin(i * 2.1) * 1.9, 0.1, Math.cos(i * 2.1) * 1.9, 1.3, i % 2 ? bean : poMix(bean, PO_C.accentA, 0.12), 0.5, i); }), 4, 10);
  poLit(s, "own", () => poTurn(s, X, 0, hy - 0.7, [[1.5, 0, L.neon, -1], [1.5, 0.8]], 8));
  // The chute, down to the mill, where the grinder turns in a red light.
  const c = yb + 5.6; poTurn(s, X, 0, c, [[3.2, 0, L.c], [3.2, 1.2, L.c, PO.BLANK], [0.9, 2.4, L.c, PO.BLANK], [0.9, hy - c, PO_C.steel, PO.BLANK]], 8); poTurn(s, X, 0, yb, [[3.4, 0, PO_C.hullMid], [3.2, 1.4, PO_C.hullMid, PO.BLANK]], 8); poLid(s, poGon(8, 3.2, X, 0), yb + 1.4, PO_C.hullDark);
  poLit(s, "always", () => poTurn(s, X, 0, yb + 1.4, [[1.2, 0, PO_C.warn, -1], [1.2, 4.2]], 6)); poFine(s, () => { for (const k of [0, 1, 2]) { const g = k * Math.PI * 2 / 3 + 0.5; poBeam(s, [X + Math.sin(g) * 2.9, yb + 1.2, Math.cos(g) * 2.9], [X + Math.sin(g) * 2.9, c + 0.2, Math.cos(g) * 2.9], 0.5, PO_C.hullMid); } });
  plTurn(s, [X, yb, 0], "y", 7 * m, () => { for (const [y, g] of [[2.3, 0], [4, 0.8]]) for (const k of [0, 1]) s.box(X, yb + y, 0, 4.6, 0.7, 0.9, PO_C.steel, g + k * Math.PI / 2); });
  // The day's tank, hung on the front of the block.
  const ty = Math.max(y1 + 8, hy - 1); poFine(s, () => poTurn(s, -m * 4, 6.2, ty, [[0.5, 0, PO_C.hullMid], [1.6, 0.9, PO_C.hullMid, PO.BLANK], [1.6, 5.4, PO_C.hullMid, PO.RIBS], [0.3, 6.3, PO_C.hullMid, PO.BLANK]], 8));
});
// The Tether Works. It spins the tethers that stop a hovering thing from wandering off.
const powStringmill = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const y1 = 5.2, m = L.shut(1) ? -1 : 1, r = 4.5, cy = L.h - 6.4, z = 2.8, yb = cy - 3.2, B = poRect(12.4, 13, 2), T = poRect(10.4, 11, 2, 0, -0.4), x0 = m * 1.2, D = 15.4, K = poRect(10.4, 5, 1.6, 0, -4.1), G = poGrow(K, 0.8);
  powFoot(s, L, poRect(L.w, L.d, 1.5), y1);
  // The mill, and behind the spindle its winding house, which is higher.
  poWalls(s, B, T, y1, yb, L.c, poTile(PO.PORT, PO_TRIM.hull)); poLid(s, T, yb, PO_C.hullDark);
  poWalls(s, K, K, yb, L.h - 3.4, L.c, PO.HULL); poWalls(s, K, G, L.h - 3.4, L.h - 2.4, poDark(L.c, 0.6), PO.BLANK); poWalls(s, G, G, L.h - 2.4, L.h + 1.2, L.c, poTile(PO.CURTAIN, PO_TRIM.hull)); poLid(s, G, L.h + 1.2, L.roof); poAntennas(s, -m * 3, L.h + 1.2, -4.2, 6, PO_C.steel, m);
  // Its two bearings, thick jaws that close over the axle.
  for (const k of [-1, 1]) { const lo = poRect(1.5, 7.6, 0, k * 3.9, 2), hi = poRect(1.5, 3, 0, k * 3.9, z); poWalls(s, lo, hi, yb - 0.2, cy + 4.3, PO_C.hullMid, PO.BLANK); poLid(s, hi, cy + 4.3, PO_C.hullMid); }
  // The spindle: wound with cable between the jaws, and out past the walls on both sides to a flywheel with a ring of light.
  plTurn(s, [0, cy, z], "x", 9, () => {
    const p: PoP3 = [x0 - D / 2, cy, z], v: PoP3 = [1, 0, 0]; powTurn(s, p, v, [[1, 1.7], [D - 1, 1.7]], () => PO_C.hullDark, 6); powTurn(s, p, v, [[D / 2 - x0 - 3, 3.1], [D / 2 - x0, 3.5], [D / 2 - x0 + 3, 3.1]], () => PO_C.steel, 8);
    for (const k of [0, 1]) {
      const x = x0 - D / 2 + (k ? D : 0), o = k ? 1 : -1, q = k ? D - 1.1 : 0; powTurn(s, p, v, [[q, r], [q + 1.1, r]], () => PO_C.hullDark, 12);
      const ring = (at: number, a: number, w: number, c: number, side: number) => { const O = (g: number, e: number) => [at, cy + Math.cos(g) * e, z - Math.sin(g) * e * side]; for (let i = 0; i < 12; i++) { const f = i / 12 * Math.PI * 2, g = (i + 1) / 12 * Math.PI * 2; s.poly(w > 0 ? [O(g, a), O(f, a), O(f, w), O(g, w)] : [O(g, a), O(f, a), O(f, 0)], null, c); } };
      poLit(s, "own", () => ring(x + o * 0.02, r, r - 1.2, L.neon, o)); ring(x, r - 1.2, 0, PO_C.hullDark, o); poFine(s, () => ring(x - o * 1.12, r, 0, PO_C.hullDark, -o));
      s.box(x + o * 0.16, cy, z, 0.3, 6, 1, PO_C.steel); s.box(x + o * 0.16, cy, z, 0.3, 1, 6, PO_C.steel);
    }
  }, L.M(3));
  // The cables, off the front of it and down the face into the yard.
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 1.3, put = () => s.skin([[x, cy, z + 3.3], [x * 1.4, yb - 0.6, 6.4], [x * 1.4, y1 + 0.4, 6.9]], () => 0.28, () => PO_C.cream, 3); if (i % 3) poFine(s, put); else put(); }
  s.box(0, y1 + 0.5, 6, 8, 1.2, 1.8, PO_C.hullDark);
});
// The Coolant Works. The reactors need coolant, and it is easier to lift it once and let it fall.
const powInktanks = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const y1 = 7, m = L.M(1) < 0.5 ? 1 : -1, top = L.h - 4, r = 3.9, o = 4.05, n = 4, D = Math.min(7.4, 3.6 + L.h * 0.055), each = (top - D - y1 - 2) / (n - 1), cool = poMix(PO_C.neonB, PO_C.white, 0.5), a = Math.floor(L.M(4) * 4) * Math.PI / 2 + Math.PI / 4;
  poFootDrum(s, L, 7.3, 5.2, y1);
  poTurn(s, 0, 0, y1, [[4, 0, PO_C.hullMid], [3.1, 4, PO_C.hullMid, PO.HULL], [2.8, top - y1, PO_C.hullMid, PO.HULL]], 8);
  for (let i = 0; i < n; i++) {
    const g = a + m * i * Math.PI / 2, x = Math.sin(g) * o, z = Math.cos(g) * o, y = y1 + 1.6 + i * each, c = i % 2 ? PO_C.hull : L.c;
    poTurn(s, x, z, y, [[1, 0, poDark(c, 0.6)], [r, 1.7, poDark(c, 0.6), PO.BLANK], [r, D - 0.6, c, poTile(PO.PORT, PO_TRIM.hull)], [r + 0.3, D, PO_C.steel, PO.BLANK]], 10, 2.7, 2.4);
    poLit(s, "own", () => poLid(s, poGon(10, r - 0.1, x, z), y + D - 0.05, cool));
    // The fall into the next one down, off this one's lip.
    const f = g - m * Math.PI / 4, d = y - each + D - 0.1; if (i) poAt(s, Math.sin(f) * 5.2, 0, Math.cos(f) * 5.2, f + Math.PI / 2, () => { poLit(s, "own", () => powSheet(s, 2.9, d, y + D, cool)); poFine(s, () => s.box(0, y + D - 0.1, 0, 3.5, 0.8, 1.2, PO_C.steel)); });
    poFine(s, () => poCollar(s, 0, 0, y + 1, 2.9, 0.6, 1.2, PO_C.hullDark, 8));
  }
  // The pump that lifts it, over the shaft, and its spout into the highest.
  poTurn(s, 0, 0, top - 0.6, [[2.4, 0, PO_C.hullMid], [4, 1.4, PO_C.hullMid, PO.BLANK], [4, 3.6, PO_C.hullMid, poTile(PO.PORT, PO_TRIM.hull)], [1.6, 4.8, L.roof, PO.RIBS]], 10); const g = a + m * (n - 1) * Math.PI / 2, x = Math.sin(g), z = Math.cos(g);
  poLit(s, "own", () => { for (const k of [0, Math.PI / 2]) poAt(s, x * 4.7, 0, z * 4.7, g + k, () => powSheet(s, 1.2, top - 0.1, top + 1.4, cool)); }); s.box(x * 4.2, top + 1.8, z * 4.2, 1.8, 0.9, 1.8, PO_C.steel, g);
  poAntennas(s, 0, L.h, 0, 6, PO_C.steel, m);
});
// The Noodle Main. It supplies the city with Hot Wet Dinner by pipe.
const powNoodle = (b: Building, _g: Batch, s: Batch) => powLot(b, s, (L) => {
  const y1 = 8, m = L.M(1) < 0.5 ? 1 : -1, h = L.h - 3, y2 = y1 + 4.4, H = h - y2, R = 5.4, wide = 0.66;
  poFootLegs(s, L, y1, PO_C.hullMid);
  // The die, held up over the deck and hot, with what has just come out of it.
  for (const k of [0, 1, 2]) { const g = k * Math.PI * 2 / 3 + 0.4; poBeam(s, [Math.sin(g) * 5, y1, Math.cos(g) * 5], [Math.sin(g) * 2.4, y2 + 1, Math.cos(g) * 2.4], 0.9, PO_C.hullMid); }
  poLit(s, "own", () => { poTurn(s, 0, 0, y1, [[1.1, 0, POW_FIRE, -1], [1.1, y2 - y1]], 6); poTurn(s, 0, 0, y2 - 0.9, [[1.6, 0, POW_FIRE, -1], [2.7, 0.9]], 10); });
  // The extruder, widest at two thirds of its height.
  poTurn(s, 0, 0, y2, [[2.8, 0, PO_C.hullMid], [3, H * 0.24, PO_C.hullMid, PO.RIBS], [R, H * (wide - 0.1), L.c, poTile(PO.CAPSULE, PO_TRIM.hull)], [R, H * (wide + 0.12), L.c, poTile(PO.RIBBON, PO_TRIM.hull)], [2.5, H * 0.92, L.c, PO.HULL], [3.2, H, PO_C.hullDark, PO.BLANK]], 12); poNeonRing(s, 0, y2 + H * (wide - 0.1), 0, R, 0.6, L.neon); poLid(s, poGon(12, 3), h - 0.1, PO_C.dark);
  // The mains: four, from four levels, each bent over and down to the deck.
  for (let i = 0; i < 4; i++) {
    const g = Math.PI / 4 + i * Math.PI / 2 + (i % 2) * 0.12, y = y2 + H * [0.3, 0.78, 0.46, 0.62][m > 0 ? i : 3 - i], q = 8.4, X = Math.sin(g), Z = Math.cos(g), p = 1.05;
    s.skin([[X * 2, y - 0.4, Z * 2], [X * (q - 1.6), y + 1.2, Z * (q - 1.6)], [X * q, y - 0.6, Z * q], [X * q, y1 - 0.3, Z * q]], () => p, () => PO_C.accentB, 6);
    poNeonRing(s, X * q, y1 + (y - y1) * 0.5, Z * q, p, 0.4, L.neon, 6); poFine(s, () => { for (const u of [0.2, 0.8]) poNeonRing(s, X * q, y1 + (y - y1) * u, Z * q, p, 0.25, L.neon, 6); poCollar(s, X * q, Z * q, y1, p, 0.5, 0.9, PO_C.hullDark, 6); });
  }
  for (const k of [0, 0.33, 0.67]) powSteam(s, 0, h + 1.4, 0, 2.1, m, 7, k + L.M(8) / 3);
  poFine(s, () => poAntennas(s, -m * 2.6, y2 + H * 0.86, -1.6, H * 0.2 + 4, PO_C.steel, m));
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
