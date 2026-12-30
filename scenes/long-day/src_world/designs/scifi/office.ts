// Overpost's post office family: where its letters are sorted, stored, weighed, stamped and lost.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBand, poBeam, poDark, poDisc, poFine, poFrame, poGrow, poGon, poIcon, poLedge, poLid, poLit, poMix, poMove, poOn, poPanel, poRect, poRound, poScale, poWalls } from "../../../src/kit/scifi.ts";
import type { PoRing } from "../../../src/kit/scifi.ts";
import { plSlide, plTurn } from "../../../src/city-scifi/moving.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAwning, poBalcony, poBrackets, poClock, poCowl, poEntrance, poFlag, poFlapDoor, poFlowers, poGable, poHip, poHoop, poLot, poParcel, poRoundel, poShopRow, poStampOut, poTank, poTeeth, poTubTree, poTubeCollar, poWax } from "./scifi.ts";
import type { PoLot } from "./scifi.ts";
import { posFront } from "./shops.ts";

const POO_FLAT = 0xcdb890;
type PooTurn = readonly [y: number, r: number, c: number, tile: number];

// A turned shape round (x, z): walls from each [y, r] to the next, in the next one's colour and tile. Two at one height make a flat ring.
const pooTurned = (s: Batch, x: number, z: number, sides: number, P: readonly PooTurn[], bay = PO_BAY) => {
  for (let i = 1; i < P.length; i++) poWalls(s, poGon(sides, P[i - 1][1], x, z), poGon(sides, P[i][1], x, z), P[i - 1][0], P[i][0], P[i][2], P[i][3], bay);
};
// A square duct w wide (in the wall's plane) and d deep (z) through `pts` [x, y], mitred at its bends.
const pooDuct = (s: Batch, pts: readonly (readonly [number, number])[], w: number, d: number, c: number, tile: number, inner: number = c) => {
  const n = pts.length, dir = (i: number) => { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, e = w / 2, z = d / 2;
  const side = pts.map((p, i) => { const t = dir(Math.max(0, i - 1)), u = dir(Math.min(n - 2, i)), k = e / Math.max(0.3, 1 + t[0] * u[0] + t[1] * u[1]), nx = -(t[1] + u[1]) * k, ny = (t[0] + u[0]) * k; return [p[0] + nx, p[1] + ny, p[0] - nx, p[1] - ny]; });
  const U = Math.max(1, Math.round(w / PO_BAY)), Z = Math.max(1, Math.round(d / PO_BAY));
  let v = 0;
  for (let i = 0; i + 1 < n; i++) {
    const [lx, ly, rx, ry] = side[i], [mx, my, qx, qy] = side[i + 1], V = Math.max(1, Math.round(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / PO_FLOOR)), t = [[0, v], [U, v], [U, v + V], [0, v + V]], q = [[0, v], [Z, v], [Z, v + V], [0, v + V]];
    s.poly([[lx, ly, z], [rx, ry, z], [qx, qy, z], [mx, my, z]], t, c, tile);
    s.poly([[rx, ry, -z], [lx, ly, -z], [mx, my, -z], [qx, qy, -z]], t, c, tile);
    s.poly([[lx, ly, -z], [lx, ly, z], [mx, my, z], [mx, my, -z]], q, inner, tile);
    s.poly([[rx, ry, z], [rx, ry, -z], [qx, qy, -z], [qx, qy, z]], q, inner, tile);
    v += V;
  }
};
// The foot most of these stand on, h high: shops along the front, painted ones with an awning on the other sides, and the entrance. `both` puts
// one of the shops family's fronts on each side of the entrance, and otherwise there is one on its right.
const pooFoot = (s: Batch, L: PoLot, R: PoRing, h: number, c: number, c2: number, door: number, seed: number, both = false) => {
  poWalls(s, R, R, 0, h, c, PO.GLAZE); poLedge(s, R, h - 0.4, 0.8, 0.8, L.trim); poLid(s, R, h + 0.02, POO_FLAT);
  const n4 = R.length === 12 ? 3 : 2, k0 = seed + Math.floor(L.M(90) * 15);
  // (Where the rest of the building has little to spare, the four fronts of more than 200 triangles are left to others.)
  const pick = (k: number) => (both ? k : [0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 13][k % 11]);
  poOn(s, R, R.length === 12 ? 2 : 0, 0, 0, (l) => {
    poPanel(s, L.door, 0, 1.6, 2.6, door, -1, 0.04); poFine(s, () => poEntrance(s, L.door, 0, c, L.trim, door));
    pooRow(s, 0.2 - l / 2, L.door - 2.5, k0, c2, door, both, pick); pooRow(s, L.door + 2.5, l / 2 - 0.2, k0 + 4, door, c2, true, pick);
  });
  for (const k of [1, 2, 3]) poOn(s, R, (k * n4 + (n4 === 3 ? 2 : 0)) % R.length, 0, 0, (l) => { const w = l - 1, n = Math.max(2, Math.round(w / 1.8)); poPanel(s, 0, 0.5, w, 2.8, k === 2 ? door : c2, poTile(PO.SHOP, PO_TRIM.cream), 0.08, n, 2); if (!L.shut(k)) poFine(s, () => poAwning(s, 0, 3.9, w, 1.3, k === 2 ? c2 : door)); });
  // The cut corners have a window, or a poster where there is no room for one.
  if (n4 === 2) for (const k of [1, 3, 5, 7]) poOn(s, R, k, 0, 0, (l) => { if (l > 3) poPanel(s, 0, 0.5, l - 0.7, 2.8, c2, poTile(PO.SHOP, PO_TRIM.cream), 0.08, Math.round(l / 1.8), 2); else if (l > 1.6) poFine(s, () => { poPanel(s, 0, 0.8, l - 0.4, 2.2, PO_C.cream, -1, 0.05); poIcon(s, k % 4 === 1 ? "letter" : "key", 0, 1.1, l - 0.7, k % 4 === 1 ? PO_C.red : PO_C.teal, 0, 0.09); }); });
};
// Shops along a wall from x0 to x1, about 6 m each: the shops family's fronts, turn about with a lit window under an awning. A lit window is
// all that is left of either from afar. The first has a front if `front`.
const pooRow = (s: Batch, x0: number, x1: number, k0: number, c: number, c2: number, front: boolean, pick: (k: number) => number) => {
  const n = Math.max(1, Math.round((x1 - x0) / 6)), w = (x1 - x0) / n; if (w < 2) return;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w, W = w - 0.6; poPanel(s, x, 0.5, W - 0.2, 2.6, c, poTile(PO.SHOP, PO_TRIM.cream), 0.05, Math.max(1, Math.round(W / 1.8)), 2);
    poFine(s, () => { if (front && i % 2 === 0) posFront(s, x, 0, Math.min(5.4, W), pick(k0 + i * 4), c, c2); else { s.boxOpen(5, x, 0.25, 0.1, W, 0.5, 0.2, c2); poAwning(s, x, 3.3, W, 1.3, c2); } });
  }
};
// A hoop of trim round a turned shape, cheaper than a ledge.
const pooHoop = (s: Batch, sides: number, r: number, x: number, z: number, y: number, h: number, c: number) => pooTurned(s, x, z, sides, [[y, r, 0, 0], [y + h * 0.3, r + 0.4, c, PO.BLANK], [y + h, r + 0.4, c, PO.BLANK], [y + h, r, c, PO.BLANK]]);
// Half the models of a type that looks its best from the front show that side to the side streets: all since mark n0 turns a quarter.
const pooQuarter = (s: Batch, n0: number, L: PoLot) => { if (L.M(60) < 0.5) s.transformFrom(n0, { ox: 0, oz: 0, rot: Math.PI / 2 }); };
const pooFloors = (y: number) => Math.max(1, Math.round(y / PO_FLOOR)) * PO_FLOOR;

// The Letter Silos, great: undelivered letters are kept by the ton, as grain is, since the 1902 capsule left the town cautious.
const pooSilos = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 6, r = 7.4, q = 8.3, m = L.M(1) < 0.5 ? 1 : -1, H = [1, 0.74, 0.55, 0.86], C = [L.c, PO_C.cream, L.c2, L.c], at = [[-m, -1], [m, -1], [m, 1], [-m, 1]];
  pooFoot(s, L, poRect(L.w, L.d, 3), y0, L.c2, L.c, PO_C.red, 1);
  for (let i = 0; i < 4; i++) {
    const x = at[i][0] * q, z = at[i][1] * q, c = C[i], y1 = y0 + 8.5, top = Math.max(y1 + 9, L.h * (H[i] + (L.M(4 + i) - 0.5) * 0.12)), W = PO_TRIM.cream;
    for (const [j, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poBeam(s, [x + j * 5.6, y0, z + k * 5.6], [x + j * 4.6, y1 + 0.6, z + k * 4.6], 1, L.trim);
    pooTurned(s, x, z, 8, [[y0 + 2.4, 1.5, c, 0], [y1, r, poDark(c, 0.8), PO.GLAZE], [top, r, c, PO.GLAZE]]);
    const G = poGon(8, r, x, z); poBand(s, G, y1 + (top - y1) * 0.5, 2.6, PO_C.red, poTile(PO.AIRMAIL, W));
    const R = poGon(8, r + 0.05, x, z); poWalls(s, R, R, top - PO_FLOOR, top, c, poTile(PO.PORT, W));
    poFine(s, () => {
      poWalls(s, R, R, y1, y1 + PO_FLOOR, c, poTile(PO.PIGEON, W));
      pooTurned(s, x, z, 8, [[y0 + 1.4, 1.3, c, 0], [y0 + 2.6, 1.3, PO_C.iron, PO.BLANK]]); poBand(s, poGon(8, r + 0.25, x, z), y1 - 0.2, 1, L.trim, PO.BLANK);
    });
    poHip(s, G, top, 3.8, 0.22, L.roof, 0.5); if (i === 2) poFine(s, () => poCowl(s, x, top + 3.6, z, 0.9, 3.2, PO_C.teal, i * 1.7));
    poAt(s, x, y1 + (top - y1) * 0.75, z, at[i][1] > 0 ? 0 : Math.PI, () => poFine(s, () => poAt(s, 0, 0, r * 0.95, 0, () => poDisc(s, 0, 0, 2.6, i % 2 ? PO_C.wax : PO_C.ink, poTile(PO.POSTMARK, PO_TRIM.cream), 0.1, 10))));
  }
  // The conveyor that fills them: a windowed gallery sloping from the lowest silo up to the tallest, with a head house.
  const hi = L.h * 0.98 + 4, X = -m * q, a = L.h * 0.6;
  poAt(s, X, hi, -q, 0, () => { const R = poRect(6.5, 6.5); poWalls(s, R, R, 0, 5.4, L.c2, poTile(PO.SASH, PO_TRIM.cream)); poGable(s, 0, 0, 6.5, 6.5, 5.4, 3.2, L.roof, L.c2, m > 0); poFlag(s, 0, 8.4, 0, 4.5, 0.4); });
  poAt(s, 0, 0, -q, 0, () => pooDuct(s, [[m * (q + 3), a], [-m * q, hi + 2.4]], 3.2, 3.4, L.trim, poTile(PO.PORT, PO_TRIM.red)));
});

// The Pigeonhole Wall, slab: the first six offices' sorting rack, scaled up a hundred times when it filled. Some holes are let as rooms.
const pooRack = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, ch = 7.2, n = Math.max(4, Math.round((L.h - y0) / ch)), N = 5, w = 6.3, D = 11.5, f = Math.floor(L.M(1) * 5), rows = [0, 1, 2, 3, 4].map((i) => Math.max(2, n - [1, 0, 2, 3, 2][(i + f) % 5])), x0 = -N * w / 2;
  pooFoot(s, L, poRect(L.w, L.d, 1.5), y0, L.c, L.c2, PO_C.red, 4);
  const paint = [L.c2, PO_C.saffron, PO_C.teal, PO_C.brick, PO_C.apricot, PO_C.ink], rail = (x: number, y: number) => poFine(s, () => s.boxFaces(0b110100, x, y + 0.8, D / 2 - 0.3, w - 0.9, 1, 0.2, L.trim));
  for (let i = 0; i <= N; i++) { const h = Math.max(i ? rows[i - 1] : 0, i < N ? rows[i] : 0) * ch + 0.5; s.box(x0 + i * w, y0 + h / 2, 0, 0.9, h, D, L.c); }
  for (let i = 0; i < N; i++) for (let j = 0; j <= rows[i]; j++) {
    const x = x0 + (i + 0.5) * w, y = y0 + j * ch, k = L.M(20 + i * 17 + j);
    if (j) { s.boxFaces(0b110100, x, y, 0, w - 0.9, 0.7, D, L.trim); poFine(s, () => s.boxFaces(0b001000, x, y, 0, w - 0.9, 0.7, D, L.trim)); }
    if (j === rows[i]) { if (i === f) poTubTree(s, x, y + 0.3, 1, 4, L.c2); else if (i % 2) rail(x, y); }
    else if (k < 0.24) { if (k < 0.12 && j < 5) poFine(s, () => poParcel(s, x, y + 0.3, 1, 4.2, PO_C.kraft, 0.3, 3.4)); }
    else {
      const c = paint[Math.floor(L.M(200 + i * 17 + j) * 5.99)];
      if (k < (j < 5 ? 0.4 : 0.3)) poFine(s, () => { for (let t = 0; t < 2; t++) s.boxR(x - 1.2 + t * 1.8, y + 3, 0, 0.8, 5.2 - t % 2 * 1.2, 8.4 - t, t % 2 ? PO_C.cream : poMix(c, 0xffffff, 0.35), 0, 0, 0.09); });
      else {
        const back = k > 0.72 ? 1.6 : 0.6, R = poRect(w - 0.9, D - back * 2, 0, x); poWalls(s, R, R, y + 0.3, y + ch - 0.3, c, poTile(k > 0.62 ? PO.SASH : PO.HOME, PO_TRIM.cream), PO_BAY, PO_FLOOR, [0, 2]);
        if (back > 1 && j < 5) rail(x, y);
      }
    }
  }
  const g = rows.indexOf(Math.max(...rows)), gx = x0 + (g + 0.5) * w; poFlag(s, gx - 1.5, y0 + rows[g] * ch, -2, 6, 0.7);
  for (const i of [0, N]) { const e = i ? N - 1 : 0; poAt(s, x0 + i * w + (i ? 0.45 : -0.45), y0 + rows[e] * ch * 0.7, 0, i ? Math.PI / 2 : -Math.PI / 2, () => { poPanel(s, 0, -3.4, 5.8, 6.8, i ? PO_C.ink : PO_C.red, -1, 0.33); poFine(s, () => { s.boxOpen(5, 0, 0, 0.15, 7, 8, 0.3, PO_C.cream); poIcon(s, i ? "key" : "letter", 0, -2.4, 4.8, i ? PO_C.ink : PO_C.red, 0, 0.36); }); }); }
});

// The Rubber Stamp, small: the Franking Office of 1989, where stamps are cancelled by the only method the voters thought of.
const pooHandstamp = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, B = poRound(16.2, 16.2, 3), y1 = y0 + pooFloors(L.h * 0.24), y2 = y1 + 3.4, k = L.h - y2, c = L.c2, wood = L.c, kr = 5.2 + L.M(1);
  pooFoot(s, L, poRect(L.w, L.d, 1.2), y0, PO_C.teal, L.c2, PO_C.red, 7, true);
  poLid(s, B, y0 + 1, PO_C.dark, true); poWalls(s, B, B, y0 + 1, y0 + 2.6, PO_C.dark, PO.BLANK); poFine(s, () => poWalls(s, poRect(13, 13), poRect(13, 13), y0, y0 + 1, PO_C.iron, PO.BLANK));
  poWalls(s, B, B, y0 + 2.6, y1, c, poTile(PO.SASH, W)); poLedge(s, B, y1 - 0.4, 0.5, 0.9, L.trim); poWalls(s, B, poScale(B, 0.45), y1 + 0.5, y2, c, PO.SCALE);
  // (The turned handle: a collar, a waist, and the knob.)
  const light = poMix(wood, 0xffffff, 0.14), S = poTile(PO.SASH, W);
  pooTurned(s, 0, 0, 10, [[y2 - 1.4, 5.4, wood, 0], [y2 + 1.4, 5.4, PO_C.brass, PO.BLANK], [y2 + 1.4, 3.9, PO_C.brass, PO.BLANK], [y2 + k * 0.24, 3.3, wood, S], [y2 + k * 0.55, kr * 0.92, wood, S], [y2 + k * 0.78, kr + 0.6, wood, S], [y2 + k * 0.9, kr * 0.86, light, PO.GLAZE], [y2 + k * 0.97, kr * 0.5, light, PO.GLAZE], [y2 + k, 0.3, light, PO.GLAZE]]);
  for (const i of [2, 5, 8, 11]) poOn(s, B, i, y0 + (y1 - y0) * 0.56, 0, () => { const q = Math.min(4.6, (y1 - y0) * 0.4); poDisc(s, 0, 0.6, q, i % 2 ? PO_C.red : PO_C.wax, poTile(PO.POSTMARK, PO_TRIM.cream), 0.3); poFine(s, () => poHoop(s, 0, 0.6, q, q * 0.12, 0.4, L.trim)); });
});

// The Dead Letter Vault, great and low: letters nobody could deliver are locked up here, twice, because the key to the first lock was posted.
const pooPadlock = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, open = L.M(1) < 0.5, m = L.M(2) < 0.5 ? 1 : -1, bh = pooFloors(L.h * 0.5), y1 = y0 + bh, B = poRect(26, 26, 4), T = poRect(24, 24, 4), a = 8, kh = Math.min(5, bh * 0.24);
  pooFoot(s, L, poRect(L.w, L.d, 3), y0, L.c2, L.c, PO_C.red, 2);
  poWalls(s, B, B, y0, y1 - 2, L.c, poTile(PO.SLOT, W)); poFine(s, () => poLedge(s, B, y0 + 0.4, 0.5, 1.2, L.trim)); poWalls(s, B, T, y1 - 2, y1, L.c, PO.GLAZE); poLid(s, T, y1, L.trim); poLedge(s, B, y1 - 2.4, 0.5, 0.8, L.trim);
  // The shackles, one across the other, with their windows. The upper one is sometimes open, its short end hanging over its socket.
  for (const q of [0, 1]) poAt(s, 0, y1, 0, q * Math.PI / 2, () => {
    const up = q ? 0 : 5.6, short = up > 0 && open, sy = Math.max(2, L.h - y1 - a - 8) + up, P: [number, number][] = [[-m * a, short ? 4.5 : 0]], w = q ? 4.2 : 4.6;
    for (let i = 0; i <= 8; i++) { const g = Math.PI * (1 - i / 8); P.push([m * Math.cos(g) * a, sy + Math.sin(g) * a]); }
    P.push([m * a, 0]);
    pooDuct(s, m > 0 ? P : [...P].reverse(), w, w + 0.6, PO_C.cream, poTile(PO.PORT, PO_TRIM.brass), poDark(PO_C.cream, 0.86));
    for (const k of [-1, 1]) { const R = poRect(6.8, 7.2, 1, k * a); poFine(s, () => { poWalls(s, R, R, 0, 1.6, PO_C.brass, PO.BLANK); poLid(s, R, 1.6, short && k === -m ? PO_C.dark : PO_C.brass); }); }
    if (short) poLid(s, poRect(w, w + 0.6, 0, -m * a), 4.5, PO_C.iron, true);
  });
  for (const i of [0, 2, 4, 6]) poOn(s, B, i, y0 + bh * 0.5, 0, () => {
    poDisc(s, 0, 0, kh * 1.45, PO_C.brass, -1, 0.3, 14); poDisc(s, 0, kh * 0.35, kh * 0.52, PO_C.dark, -1, 0.42); s.poly([[-kh * 0.62, -kh, 0.42], [kh * 0.62, -kh, 0.42], [kh * 0.24, kh * 0.4, 0.42], [-kh * 0.24, kh * 0.4, 0.42]], null, PO_C.dark);
    poFine(s, () => { poHoop(s, 0, 0, kh * 1.45, 0.6, 0.6, L.trim, 14); for (const x of [-7.6, 7.6]) for (const y of [-1, 1]) s.ico(x, y * bh * 0.36, 0.1, 0.75, PO_C.brass); });
  });
});

// The Quill Office, great: the postmistress Philippa Quill signed for every parcel until 1902. Her pen is still in the ink, and let by the floor.
const pooQuill = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, m = L.M(1) < 0.5 ? 1 : -1, bh = Math.min(26, pooFloors(L.h * 0.24)), y1 = y0 + bh, pen = L.M(2) < 0.6 ? PO_C.cream : L.c2, H = L.h - y1, dk = poDark(pen, 0.82);
  pooFoot(s, L, poRect(L.w, L.d, 5), y0, L.c2, L.c, PO_C.saffron, 6);
  // The bottle: a square shoulder, a short neck and a thick lip, with the ink's level told by its windows.
  const B = poRect(27, 27, 5), N = poRect(13, 13, 3.8), P = poRect(17, 17, 5);
  poWalls(s, B, B, y0, y1 - 5, L.c, poTile(PO.ARCH, W), 3.4, 3.6); poLedge(s, B, y1 - 5.4, 0.5, 0.9, L.trim); poWalls(s, B, N, y1 - 4.5, y1 - 1, L.c, PO.SCALE); poWalls(s, N, N, y1 - 1, y1 + 1.6, L.c, PO.GLAZE); poLid(s, P, y1 + 1.6, poDark(L.trim, 0.6), true); poWalls(s, P, P, y1 + 1.6, y1 + 3.8, L.trim, PO.GLAZE); poLid(s, P, y1 + 3.8, PO_C.ink);
  for (const i of [0, 2, 4, 6]) poOn(s, B, i, y0 + (bh - 5) * 0.5, 0, () => { const w = 13, h = Math.min(11, bh * 0.5); s.boxOpen(5, 0, 0, 0.25, w, h, 0.5, PO_C.cream); poFrame(s, 0, -h / 2, w, h, 0.5, 0.7, PO_C.red); poIcon(s, i % 4 ? "letter" : "key", 0, -h * 0.42, h * 0.84, PO_C.ink, 0, 0.55); });
  // The pen: two vanes across each other on a leaning shaft, so that it is a feather from every street. At `q` of its length a vane is l m
  // wide to one side of the shaft and r to the other, with a split where a barb has parted.
  poAt(s, 0, y1, 0, m * Math.PI / 4, () => {
    const at = (q: number) => [(-4 + 15 * q * q + 2 * q) * m, 1 + (H + 2) * q], V = [[0.2, 0.8, 0.8], [0.32, 6.4, 5], [0.48, 8.6, 7], [0.48, 5.4, 7], [0.64, 8.4, 7.6], [0.64, 8.4, 4.6], [0.8, 6.8, 6.6], [0.92, 3.6, 3.8], [1, 0.3, 0.3]], z = 1.1;
    for (const cross of [false, true]) for (let i = 0; i + 1 < V.length; i++) {
      const [q0, l0, r0] = V[i], [q1, l1, r1] = V[i + 1]; if (q1 - q0 < 0.001) continue;
      const [x0, ya] = at(q0), [x1, yb] = at(q1), n = Math.max(1, Math.round((yb - ya) / PO_FLOOR)), P = (x: number, y: number, a: number, o: number) => (cross ? [x + o * m, y, -a * m] : [x + a, y, o]);
      for (const k of [1, -1]) {
        const E = [[x0, ya, -l0], [x0, ya, r0], [x1, yb, r1], [x1, yb, -l1]], F = k * (cross ? m : 1) > 0 ? E : [E[1], E[0], E[3], E[2]];
        s.poly(F.map((e) => P(e[0], e[1], e[2], k * z * (cross ? m : 1) * (cross ? m : 1))), F.map((e, a) => [k * e[2] / PO_BAY + 20, a < 2 ? i * 9 : i * 9 + n]), k > 0 ? pen : poMix(pen, 0xffffff, 0.12), poTile(PO.SASH, PO_TRIM.red));
        const a0 = k > 0 ? r0 : -l0, a1 = k > 0 ? r1 : -l1, G = [P(x0, ya, a0, z), P(x0, ya, a0, -z), P(x1, yb, a1, -z), P(x1, yb, a1, z)]; s.poly(k > 0 ? G : [...G].reverse(), null, dk);
      }
    }
    for (let i = 0; i < 6; i++) { const [xa, ya] = at(i / 6), [xb, yb] = at((i + 1) / 6); poBeam(s, [xa, ya, 0], [xb, yb, 0], 3.4 - i * 0.3, PO_C.brass); }
  });
  poFine(s, () => { for (const i of [1, 7]) poOn(s, B, i, y0 + 7.2, 0, () => poBalcony(s, 0, 0, 4.5, 1.8, L.trim)); poParcel(s, 12, y0, 13.6, 2.4, PO_C.kraft, 0.4); });
});

// The Wrong Turning, great: the office at the junction where the deeds went astray in 1902, built round the pipe that nobody dares touch.
const pooWrong = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, T = poTile(PO.PORT, PO_TRIM.cream), m = L.M(1) < 0.5 ? 1 : -1, e = L.M(4) < 0.5 ? 1 : -1, w = 8.8, X = 10.4, c = 3.2, h = L.h - y0, ya = y0 + h * 0.2 + 2, yb = y0 + h * 0.46, yc = y0 + h * 0.72, x2 = L.M(3) < 0.5 ? -X : 0;
  pooFoot(s, L, poRect(L.w, L.d, 2), y0, L.c2, L.c, PO_C.saffron, 9);
  // It goes across, then back into the block, then across again, so that it is crooked from every street.
  const turn = (u0: number, u1: number, from: number, y: number, to: number, k: number): [number, number][] => { const g = Math.sign(u1 - u0) * c; return ([[u0, from], [u0, y - c], [u0 + g, y], [u1 - g, y], [u1, y + c], [u1, to]] as [number, number][]).map((p) => [p[0] * k, p[1]]); };
  poAt(s, 0, 0, -e * X, 0, () => pooDuct(s, turn(-X, X, y0, ya, (ya + yb) / 2, m), w, w, L.c, T));
  poAt(s, m * X, 0, 0, -Math.PI / 2, () => pooDuct(s, turn(-X, X, (ya + yb) / 2, yb, (yb + yc) / 2, e), w, w, L.c, T));
  poAt(s, 0, 0, e * X, 0, () => pooDuct(s, turn(X, x2, (yb + yc) / 2, yc, L.h, m), w, w, L.c, T));
  // Its collars, as a tube has, and its open end with a letter stuck in it.
  const collar = (x: number, y: number, z: number, way: number) => { const ring = (o: number, t: number, k: number) => { const d = (i: number) => (way === i ? t : w + 1.2); s.box(x + (way === 0 ? o : 0), y + (way === 1 ? o : 0), z + (way === 2 ? o : 0), d(0), d(1), d(2), k); }; ring(0, 1.3, PO_C.red); for (const o of [-1.03, 1.03]) ring(o, 0.74, PO_C.cream); };
  collar(0, ya, -e * X, 0); collar(m * X, (ya + yb) / 2, -e * X, 1); collar(m * X, yb, 0, 2); collar(m * X, (yb + yc) / 2, e * X, 1); collar(m * (X + x2) / 2, yc, e * X, 0); collar(m * x2, L.h - 1, e * X, 1);
  poLid(s, poRect(w - 1, w - 1, 0, m * x2, e * X), L.h + 0.6, PO_C.dark); poAt(s, m * x2, L.h - 2, e * X, 0.7, () => { s.boxR(0, 4, 0, 6.4, 9, 0.7, PO_C.cream, 0, 0, m * 0.2); for (const k of [0, Math.PI]) poAt(s, -m, 5.4, 0, k, () => poWax(s, 0, 0, 1.4, 0.45)); });
  // What holds it up: trestles under its two corners.
  const leg = (z: number, top: number) => { for (const k of [-3, 3]) poBeam(s, [m * X + k, y0, z], [m * X + k, top, z], 1, L.trim); for (let y = y0 + 2; y + 6 < top; y += 9) poBeam(s, [m * X - 3, y, z], [m * X + 3, Math.min(top, y + 6), z], 0.5, L.trim); };
  leg(-e * X, ya - w / 2 + 1.6); leg(e * X, yb - w / 2 + 1.6);
  poTank(s, -m * (X - 1), ya + w / 2 - 0.2, -e * X, 1.9, 2.8, PO_C.kraft, L.roof);
  poFine(s, () => { poTubTree(s, -m * 8, y0, e * 9, 3.6, L.c); for (const k of [m]) poAt(s, m * X, (yb + yc) / 2 - 7, e * X, k * Math.PI / 2, () => poAt(s, 0, 0, w / 2, 0, () => poStampOut(s, 0, 0, 3, 3.6, PO_C.ink, "key"))); });
});

// The String Reserve, great and low: the town's parcel string on one reel. Every parcel in Overpost is tied to it, some still on both ends.
const pooReel = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, r = (L.h - y0) / 2, cy = y0 + r, D = 11 + L.M(1) * 3, hub = r * 0.72, N = 16, str = L.M(2) < 0.5 ? PO_C.kraft : PO_C.cream, z = D / 2, t = 2.6, P = (g: number, q: number, zz: number) => [Math.cos(g) * q, cy + Math.sin(g) * q, zz];
  pooFoot(s, L, poRect(L.w, L.d, 2), y0, L.c2, L.c, PO_C.red, 3);
  const n0 = s.mark();
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, e = (i + 1) / N * Math.PI * 2;
    s.poly([P(a, hub, z), P(a, hub, -z), P(e, hub, -z), P(e, hub, z)], [[0, i], [6, i], [6, i + 1], [0, i + 1]], str, poTile(PO.STRIPE, PO_TRIM.tan));
    for (const k of [1, -1]) {
      const o = k * (z + t), n = k * z, p = o + k * 0.7, f = (A: number[][], uv: number[][] | null, c: number, tile = -1) => { if (k > 0) s.poly(A, uv, c, tile); else s.poly([...A].reverse(), uv ? [...uv].reverse() : null, c, tile); };
      f([P(a, r, o), P(a, r, n), P(e, r, n), P(e, r, o)], null, L.trim);
      f([P(e, hub, n), P(e, r, n), P(a, r, n), P(a, hub, n)], null, poDark(L.c, 0.8));
      f([P(a, r * 0.42, o), P(a, r * 0.94, o), P(e, r * 0.94, o), P(e, r * 0.42, o)], [[i * 2, 0], [i * 2, 3], [i * 2 + 2, 3], [i * 2 + 2, 0]], L.c, poTile(PO.PORT, W));
      f([P(a, r * 0.94, o), P(a, r, o), P(e, r, o), P(e, r * 0.94, o)], null, L.trim);
      poFine(s, () => { f([P(a, r * 0.3, p), P(a, r * 0.42, p), P(e, r * 0.42, p), P(e, r * 0.3, p)], null, PO_C.brass);
      f([P(a, r * 0.42, p), P(a, r * 0.42, o), P(e, r * 0.42, o), P(e, r * 0.42, p)], null, poDark(PO_C.brass, 0.7)); });
    }
  }
  for (const k of [0, Math.PI]) poAt(s, 0, cy, 0, k, () => poAt(s, 0, 0, z + t, 0, () => { poDisc(s, 0, 0, r * 0.42, PO_C.brass, -1, 0.1); poDisc(s, 0, 0, r * 0.3, PO_C.wax, poTile(PO.POSTMARK, W), 0.5); poFine(s, () => poHoop(s, 0, 0, r * 0.3, r * 0.036, 0.8, PO_C.brass)); }));
  // The chocks it stands on, and the loose end with a parcel on it.
  for (const k of [-1, 1]) for (const j of [-1, 1]) { const x = k * r * 0.62; poBeam(s, [x + k * 5, y0, j * (z + t / 2)], [x, y0 + r * 0.3, j * (z + t / 2)], 2.2, PO_C.teal); poBeam(s, [x, y0 + 0.5, j * (z + t / 2)], [x + k * 5, y0 + 0.5, j * (z + t / 2)], 1.4, PO_C.teal); }
  const g = L.M(3) < 0.5 ? 1 : -1; poBeam(s, [g * hub * 0.99, cy, 0], [g * (hub + 2.2), y0 + r * 0.32 + 2, 0], 0.45, str); poParcel(s, g * (hub + 2.2), y0 + r * 0.32 - 1, 0, 4, PO_C.apricot, 0.3);
  s.box(0, cy + r + 0.1, 0, 5, 0.3, D + 5, POO_FLAT); const R = poRect(4.6, 5); poWalls(s, R, R, cy + r + 0.2, cy + r + 3.2, L.c2, poTile(PO.HOME, W)); poHip(s, R, cy + r + 3.2, 2.4, 0.1, L.roof); poFlag(s, 0, cy + r + 5.4, 0, 4, 0.5);
  pooQuarter(s, n0, L);
});

// The Second Post, slab: a letter rack. Each envelope was a district's post until the districts moved up a floor and changed address.
const pooEnvelopes = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, N = 5, C = [PO_C.cream, L.c, 0xe8c890, L.c2, 0xf6e6c4], m = L.M(1) < 0.5 ? 1 : -1, H = [0.62, 0.98, 0.74, 0.86, 0.5], D = 14;
  pooFoot(s, L, poRect(L.w, L.d, 1.5), y0, L.c2, L.c, PO_C.red, 5, true);
  for (let i = 0; i < N; i++) {
    const k = m > 0 ? i : N - 1 - i, w = 3.5, x = (i - 2) * 6.4 - m, h = (L.h - y0) * (H[k] + (L.M(5 + i) - 0.5) * 0.14), lean = m * (1.2 + L.M(12 + i) * 1.6) * (h / 40 + 0.4), dd = D - (i % 2) * 1.6, zz = dd / 2, lo = poRect(w, dd, 0, x), hi = poMove(lo, lean, 0), c = C[i], y1 = y0 + h, flap = i % 2 === 0;
    poWalls(s, lo, hi, y0, y1, c, poTile(PO.SASH, flap ? PO_TRIM.red : W), PO_BAY, PO_FLOOR, [0, 2]); poWalls(s, lo, hi, y0, y1, c, PO.GLAZE, PO_BAY, PO_FLOOR, [1, 3]); poLid(s, hi, y1, poDark(c, 0.8));
    // (Open flaps stand up in a point. Closed ones are folded down each face, with a seal.)
    for (const e of [1, -1]) {
      const at = (q: number) => x + lean * q + e * (w / 2 + 0.12), tip = 1 - 6.6 / h, X = x + lean + e * 0.35;
      if (flap) s.poly([[X, y1, zz * e], [X, y1, -zz * e], [X + lean * 0.12, y1 + 6.2, 0]], null, poMix(c, 0xffffff, 0.2));
      else { s.poly([[at(1), y1, zz * e], [at(tip), y1 - 6.6, 0], [at(1), y1, -zz * e]], null, poMix(c, PO_C.dark, 0.2)); poAt(s, at(tip), y1 - 6, 0, e * Math.PI / 2, () => poWax(s, 0, 0, 1.3, 0.25)); }
      const py = Math.round(h * 0.55); poAt(s, x + lean * py / h + e * (w / 2 + 0.56), y0 + py, 0, e * Math.PI / 2, () => { for (const q of [0, 1, 2]) poPanel(s, -1, -q * 1.7 - 1, 6 - q * 1.4, 0.7, PO_C.ink, -1, 0); poFine(s, () => { const k = i % 2 ? PO_C.ink : PO_C.red; poPanel(s, zz - 2.4, 1.1, 3.2, 3.8, 0xfff6e0, -1, 0.02); poPanel(s, zz - 2.4, 1.4, 2.6, 3.2, k, -1, 0.06); poIcon(s, i % 2 ? "moon" : "cup", zz - 2.4, 1.8, 2.3, k, 0, 0.1); }); });
    }
    if (flap) { const q = poRect(1.6, dd - 3, 0, x + lean); poWalls(s, q, q, y1, y1 + 3.4, i === 2 ? PO_C.apricot : PO_C.cream, poTile(PO.HOME, PO_TRIM.red)); poLid(s, q, y1 + 3.4, PO_C.cream); }
  }
  for (const z of [-7.4, 7.4]) { for (const y of [1.6, 7.5]) poBeam(s, [-16.2, y0 + y, z], [16.2, y0 + y, z], 0.7, PO_C.brass); for (const x of [-16.1, 16.1]) poBeam(s, [x, y0, z], [x, y0 + 9.5, z], 0.9, PO_C.brass); }
});

// The Triplicate Office, slab: a form has a top copy and two carbons, and so does the office that receives it. The last is hard to read.
const pooTriplicate = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, m = L.M(1) < 0.5 ? 1 : -1, wd = 7, kind = Math.floor(L.M(2) * 2.99), y1 = L.h - 7;
  pooFoot(s, L, poRect(L.w, L.d, 1.5), y0, L.c, L.c2, PO_C.red, 8);
  for (let i = 0; i < 3; i++) {
    const f = [0, 0.45, 0.78][i], F = (c: number) => poMix(c, 0xe8dcc0, f), R = poRect(wd, 10.5, 1), n = poRect(wd * 0.62, 8, 0.8), h = y1 - y0 - i * 0.6;
    poAt(s, m * (i - 1) * 11, y0, 0, i === 2 ? m * 0.09 : 0, () => {
      poWalls(s, R, R, 0, h, F(L.c), poTile(kind === 0 ? PO.SASH : kind === 1 ? PO.ARCH : PO.RIBBON, W)); poBand(s, poGrow(R, 0.2), h * 0.66, 0.9, F(L.trim), PO.BLANK); poLedge(s, R, h - 0.4, 0.8, 1, F(L.trim)); poLid(s, R, h + 0.6, F(POO_FLAT));
      poWalls(s, n, n, h + 0.6, h + 4.2, F(L.c2), PO.GLAZE); poHip(s, n, h + 4.2, 7, 0.03, F(L.roof), 0.7); poFine(s, () => { poOn(s, n, 0, h + 2.4, 0, () => poClock(s, 0, 0, 1.6, F(PO_C.brass))); poOn(s, n, 4, h + 2.4, 0, () => poDisc(s, 0, 0, 1.7, F(PO_C.cream), poTile(PO.CLOCK, PO_TRIM.white), 0.1, 10)); });
      s.box(-wd * 0.36, h + 2.8, -3, 1.3, 4.5, 1.6, F(L.c)); poBand(s, R, h * 0.3, 2, F(PO_C.red), poTile(PO.AIRMAIL, W));
      poFine(s, () => { for (const k of [0, 4]) poOn(s, R, k, h * 0.5, 0, () => { if (!k) poBalcony(s, 0, 0, 5, 1.6, F(L.trim), F(PO_C.brass), true); poDisc(s, 0, h * 0.34, 1.9, F(PO_C.wax), poTile(PO.POSTMARK, PO_TRIM.cream), 0.1, 10); }); });
    });
  }
  poBeam(s, [-11, y0 + (y1 - y0) * 0.44, 0], [11, y0 + (y1 - y0) * 0.44, 0], 3.2, L.trim);
});

// A slide with parcels on it, `turns` times round (x, z) from y1 down to y0, from r0 [inside, outside] at its foot to r1 at its top.
const pooSlide = (s: Batch, x: number, z: number, y0: number, y1: number, turns: number, dir: number, r0: readonly [number, number], r1: readonly [number, number], c: number, c2: number, seed: number) => {
  const N = 10, n = turns * N, quad = (A: number[][], k: number) => s.poly(dir > 0 ? [...A].reverse() : A, null, k);
  const P = (i: number, k: number, up: number) => { const q = i / n, g = dir * (i / N * Math.PI * 2) + 0.9, r = r0[k] + (r1[k] - r0[k]) * q; return [x + Math.cos(g) * r, y0 + (y1 - y0) * q + up, z + Math.sin(g) * r]; };
  for (let i = 0; i < n; i++) {
    const j = i + 1, k = Math.floor(i / 2) % 2 ? c2 : c;
    quad([P(j, 0, 0), P(j, 1, 0), P(i, 1, 0), P(i, 0, 0)], PO_C.saffron); poFine(s, () => { quad([P(i, 0, -0.5), P(i, 1, -0.5), P(j, 1, -0.5), P(j, 0, -0.5)], poDark(PO_C.saffron, 0.55)); });
    quad([P(j, 1, 0), P(j, 1, 1.3), P(i, 1, 1.3), P(i, 1, 0)], poDark(k, 0.75));
    quad([P(i, 1, -0.5), P(i, 1, 1.3), P(j, 1, 1.3), P(j, 1, -0.5)], k);
  }
  for (let i = 0; i <= turns; i++) { const at = Math.floor(n * (0.06 + 0.86 * (i + (seed * 7 + i * 0.37) % 1 * 0.6) / (turns + 1))), p = P(at, 0, 0.1), q = P(at, 1, 0.1); poParcel(s, p[0] * 0.4 + q[0] * 0.6, p[1], p[2] * 0.4 + q[2] * 0.6, 2, [PO_C.kraft, PO_C.cream, PO_C.apricot][i % 3], at); }
};
// The Helter-Skelter Exchange, small: parcels once waited a week for the stairs to be free. The slide was meant to be temporary.
const pooHelter = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, dir = L.M(1) < 0.5 ? 1 : -1, y1 = L.h - 9, turns = Math.max(2, Math.round((y1 - y0) / 9.5)), C = poGon(10, 4.4), T = poGon(10, 2.9);
  pooFoot(s, L, poRound(L.w, L.d, 1.4), y0, L.c2, L.c, PO_C.saffron, 10, true);
  poWalls(s, C, T, y0, y1, L.c, poTile(PO.PORT, W));
  pooSlide(s, 0, 0, y0 + 1.2, y1 - 0.8, turns, dir, [4.1, 7.9], [2.7, 5.4], L.c2, L.trim, L.M(20));
  const K = poGon(10, 5.6), E = poGon(10, 6.8); poWalls(s, T, K, y1 - 2, y1, L.trim, PO.BLANK); poWalls(s, K, K, y1, y1 + 3.6, L.c, poTile(PO.ARCH, W), 3.2); poLedge(s, K, y1 + 3.4, 0.5, 0.6, L.trim);
  for (let i = 0; i < 10; i++) poWalls(s, E, poGon(10, 0.3), y1 + 4, L.h + 1.5, i % 2 ? L.trim : L.c2, PO.GLAZE, 9, 9, [i]);
  poLid(s, E, y1 + 4, poDark(L.c2, 0.5), true); poFlag(s, 0, L.h + 1.2, 0, 4.5, 0.3);
});

// The Spike, small: bills the city means to pay, put on a spike in 1958 and since rented out by the sheet.
const pooSpike = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, C = [PO_C.cream, 0xf0b8a0, 0xf2d478, 0xa8cdb8, L.c], n = Math.max(5, Math.round((L.h - y0) / 6.4)), K = poGon(8, 2.5), each = (L.h - y0 - 3) / n, W = PO_TRIM.cream;
  pooFoot(s, L, poRect(L.w, L.d, 3), y0, L.c, L.c2, PO_C.red, 11);
  pooTurned(s, 0, 0, 12, [[y0, 6, 0, 0], [y0 + 1.6, 5.4, L.c2, PO.GLAZE], [y0 + 1.6, 2.5, L.trim, PO.BLANK]]); poWalls(s, K, K, y0 + 1.6, L.h - 4, PO_C.teal, poTile(PO.GRID, W));
  pooTurned(s, 0, 0, 8, [[L.h - 4, 2.5, 0, 0], [L.h - 1, 0.8, PO_C.brass, PO.BLANK], [L.h + 9, 0.08, PO_C.brass, PO.BLANK]]);
  for (let i = 0; i < n; i++) {
    const big = 1 - 0.25 * i / n, y = y0 + 3 + each * (i + (L.M(50 + i) - 0.5) * 0.3), low = y < 14.5 ? 0.8 : 1, w = (10.5 + L.M(10 + i) * 4.5) * big * low, d = (10 + L.M(30 + i) * 4) * big * low, c = C[(i + Math.floor(L.M(3) * 5)) % 5], h = 3;
    poAt(s, (L.M(70 + i) - 0.5) * 2 * low, y, (L.M(80 + i) - 0.5) * 2 * low, (L.M(60 + i) - 0.5) * 0.8, () => {
      const R = poRect(w, d); poLid(s, R, 0, poDark(c, 0.55), true); poWalls(s, R, R, 0, h, c, poTile(PO.RIBBON, i % 2 ? PO_TRIM.red : PO_TRIM.ink)); poLid(s, R, h, c);
      // (The bill's lines can be read from above, and a red stamp says how late it is.)
      poAt(s, 0, h + 0.1, 0, 0, () => { for (const q of [0, 1, 2]) { const x = -w * 0.12, z = d * (0.3 - q * 0.17), a = w * (0.28 - q * 0.04); s.poly([[x - a, 0, z + 0.4], [x + a, 0, z + 0.4], [x + a, 0, z - 0.4], [x - a, 0, z - 0.4]], null, PO_C.ink); } });
      poFine(s, () => { if (i % 2) poOn(s, R, i % 4, 0, w * 0.2, () => poBalcony(s, 0, 0.3, 4, 1.5, L.trim)); else poOn(s, R, (i / 2) % 4, h * 0.5, -w * 0.22, () => { poDisc(s, 0, 0, 1.7, PO_C.wax, poTile(PO.POSTMARK, W), 0.2, 10); }); });
    });
  }
});

// The Pillar, small: the last pillar box in town grew a floor each time the Doorstep Order moved the pavement. A letter is stuck in it.
const pooPillar = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, c = L.M(1) < 0.7 ? PO_C.red : L.c, r = 7.3, top = L.h - 5, S = 12, sy = y0 + (top - y0) * 0.78;
  pooFoot(s, L, poRect(L.w, L.d, 3), y0, PO_C.ink, L.c2, c, 12);
  pooTurned(s, 0, 0, S, [[y0, 7.9, 0, 0], [y0 + 2.4, 7.9, PO_C.dark, PO.BLANK], [y0 + 2.4, r, L.trim, PO.BLANK], [sy - 3.6, r, c, poTile(PO.PORT, W)], [top, r, c, PO.GLAZE], [top + 0.5, 8.7, poDark(c, 0.7), PO.BLANK], [top + 2.6, 8.9, c, PO.BLANK], [top + 3.8, 7.2, c, PO.SCALE], [L.h, 1, c, PO.SCALE]]);
  poFine(s, () => poTeeth(s, poGon(S, 8.95), top + 0.2, L.trim, 0.9, 1.1, 0.3)); pooHoop(s, S, r, 0, 0, sy - 3.8, 0.8, L.trim); s.ico(0, L.h + 0.4, 0, 0.9, PO_C.brass);
  // The slots, a letter in the front one, and the plate of collection times.
  for (const k of [0, Math.PI]) poAt(s, 0, sy, 0, k, () => {
    s.box(0, 1.6, r - 0.4, 10.4, 1, 3.4, L.trim); s.box(0, -1.9, r - 0.4, 10.4, 0.8, 2.6, L.trim); s.box(0, -0.15, r - 0.95, 9, 2.7, 2.1, PO_C.dark);
    if (!k || L.M(4) < 0.5) { const q = L.M(5) < 0.5 ? 1 : -1; s.boxR(q * 0.7, -0.5, r + 1.8, 7, 0.55, 6.4, PO_C.cream, 0.24, 0, q * 0.06); s.boxR(q * 0.7 + 2.2, -0.62, r + 2.9, 1.7, 0.3, 2, PO_C.red, 0.24, 0, q * 0.06); }
  });
  for (const k of [0, Math.PI]) poAt(s, 0, y0 + 4 + (sy - y0) * 0.4, 0, k, () => poAt(s, 0, 0, r * 0.985, 0, () => { s.boxOpen(5, 0, 0, 0.2, 5.4, 7, 0.4, PO_C.cream); for (const q of [0, 1, 2, 3]) poPanel(s, 0, 2 - q * 1.4, 4, 0.55, q ? PO_C.ink : PO_C.red, -1, 0.44); }));
  for (const k of [1, -1]) poAt(s, 0, y0 + 8 + L.M(7) * 6, 0, k * Math.PI / 2, () => poFine(s, () => poAt(s, 0, 0, r * 0.95, 0, () => { poBalcony(s, 0, 0, 5, 2, L.trim); poFlowers(s, 0, 0, 3.6, PO_C.saffron); })));
});

// The Mailbag Hoist, small: the night mail was hauled up as the pavements rose, and one bag was so heavy that a department moved in.
const pooMailbag = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y0 = 5.4, W = PO_TRIM.cream, m = L.M(1) < 0.5 ? 1 : -1, bag = L.M(2) < 0.6 ? 0xd8b080 : PO_C.cream, x = m * 1.6, z = 1, h = L.h - y0, R = 6.3, len = Math.min(24, h * 0.5), by = Math.max(12.6, y0 + 3 + (h - len - 14) * (0.3 + L.M(3) * 0.4)), M = poRect(4.6, 4.6, 0.6, -m * 5.4, -5.4), arm = L.h - 3, dk = poDark(bag, 0.86);
  pooFoot(s, L, poRect(L.w, L.d, 1.2), y0, L.c, L.c2, PO_C.saffron, 13, true);
  poWalls(s, M, M, y0, L.h, L.c, poTile(PO.SASH, W)); poLedge(s, M, L.h - 0.3, 0.6, 0.8, L.trim); poHip(s, M, L.h + 0.5, 5, 0.04, L.roof, 0.7);
  // The jib with its stay, wheel and rope.
  poBeam(s, [-m * 8, arm, -8], [x + m * 2.4, arm, z + 2.4], 1.5, L.c2); poBeam(s, [-m * 5.4, L.h + 4.6, -5.4], [x, arm + 0.6, z], 0.35, PO_C.brass); poBeam(s, [-m * 5, arm - 9, -5], [x - m * 2.6, arm - 0.6, z - 2.6], 0.8, L.c2);
  poAt(s, x, arm, z, m * Math.PI / 4, () => { for (const k of [0, Math.PI]) poAt(s, 0, 0, 0, k, () => { poDisc(s, 0, 0, 1.9, PO_C.brass, -1, 1.1); poFine(s, () => poHoop(s, 0, 0, 1.9, 0.4, 1.3, L.trim)); }); });
  poBeam(s, [x, by + len * 0.78, z], [x, arm, z], 0.55, PO_C.red);
  // The bag: a full belly with rooms in it, tied at the neck.
  poLid(s, poGon(12, R * 0.6, x, z), by, dk, true);
  pooTurned(s, x, z, 12, [[by, R * 0.6, 0, 0], [by + len * 0.09, R * 1.02, dk, PO.BLANK], [by + len * 0.3, R * 1.14, bag, poTile(PO.PORT, PO_TRIM.red)], [by + len * 0.5, R, bag, poTile(PO.PORT, PO_TRIM.red)], [by + len * 0.66, R * 0.66, bag, PO.BLANK], [by + len * 0.76, R * 0.24, dk, PO.BLANK], [by + len * 0.81, R * 0.24, PO_C.red, PO.BLANK], [by + len * 0.92, R * 0.62, bag, PO.BLANK], [by + len * 0.86, 0.5, PO_C.dark, PO.BLANK]]);
  poFine(s, () => poLedge(s, poGon(12, R * 0.24, x, z), by + len * 0.77, 0.5, 0.7, PO_C.red));
  for (const k of [0, 1, 2, 3]) poAt(s, x, by + len * 0.36, z, k * Math.PI / 2, () => poAt(s, 0, 0, R * 1.1, 0, () => { if (k % 2) poFine(s, () => poRoundel(s, 0, 0.4, 2.5, PO_C.ink)); else { s.boxOpen(5, 0, 0.3, 0.1, 5.4, 5, 0.5, PO_C.red); poPanel(s, 0, -1.6, 4.2, 3.8, PO_C.cream, poTile(PO.FLAP, PO_TRIM.red), 0.4); } }));
  // (A small parcel rides up and down the mast's own line all day, in case the big one ever comes down.)
  plSlide(s, [0, h * 0.62, 0], 16, () => { const px = -m * 5.4, pz = -1.4; s.box(px, y0 + 1.7, pz, 2.6, 2, 2.4, PO_C.apricot); s.box(px, y0 + 1.7, pz, 0.5, 2.1, 2.5, PO_C.cream); s.box(px, y0 + 1.7, pz, 2.7, 2.1, 0.5, PO_C.cream); s.box(px, y0 + 3, pz, 1, 0.6, 1.6, PO_C.ink); }, L.M(8));
  poBeam(s, [-m * 5.4, y0, -1.4], [-m * 5.4, y0 + h * 0.8, -1.4], 0.3, PO_C.brass); poBeam(s, [-m * 5.4, y0 + h * 0.8, -1], [-m * 5.4, y0 + h * 0.8, -4], 0.5, L.c2);
  s.box(x, (by + y0) / 2, z, 0.3, by - y0, 0.3, PO_C.brass); for (const [i, k] of [[1, 5], [3.2, 5.6], [2, 3]]) poParcel(s, m * i - 1, y0, k, 2, i > 2 ? PO_C.kraft : PO_C.apricot, i);
});

// ---- the Grand Sorting Hall ----
// One pipe of the hall's organ: a pointed foot, a lit mouth under a lip on the side that faces `yaw`, rooms above, and a red trumpet at the top.
const pooOrganPipe = (s: Batch, x: number, z: number, r: number, y0: number, y1: number, c: number, yaw: number, mouth: boolean) => {
  const S = 12, m = y0 + 6 + r * 2.6, W = PO_TRIM.cream, f = r * 1.27, n = Math.max(1, Math.round((y1 - 9 - m) / 18)), step = (y1 - 9 - m) / n;
  // (Below m the pipes close a ring, so the sides that face its middle are never seen.)
  const G = (q: number) => poGon(S, q, x, z), out = Array.from({ length: S }, (_, i) => i).filter((i) => { const A = G(r)[i], B = G(r)[(i + 1) % S]; return (A[0] + B[0] - 2 * x) * x + (A[1] + B[1] - 2 * z) * z > -0.35 * 2 * r * Math.hypot(x, z); });
  poWalls(s, G(r * 0.5), G(r), y0, y0 + 5, poDark(c, 0.85), PO.GLAZE, PO_BAY, PO_FLOOR, out); poWalls(s, G(r), G(r), y0 + 5, m, c, PO.GLAZE, PO_BAY, PO_FLOOR, out); poWalls(s, G(r), G(r), m, y1 - 9, c, poTile(PO.PORT, W));
  poFine(s, () => { for (let i = 0; i < n; i++) pooHoop(s, S, r, x, z, m + i * step - 0.7, 1.4, PO_C.cream); }); poBand(s, G(r + 0.3), y1 - 9.7, 1.6, PO_C.cream, PO.BLANK);
  poLit(s, "own", () => pooTurned(s, x, z, S, [[y1 - 8, r, 0, 0], [y1 - 4, r * 1.06, PO_C.red, -1], [y1 - 1, f, PO_C.red, -1]]));
  poFine(s, () => pooTurned(s, x, z, S, [[y1 - 1, f, 0, 0], [y1, f, PO_C.brass, -1], [y1, f - 0.9, PO_C.brass, -1]]));
  poLit(s, "own", () => { poFine(s, () => pooTurned(s, x, z, S, [[y1, f - 0.9, 0, 0], [y1 - 2.4, r * 0.95, 0xf08a3c, -1]])); poLid(s, poGon(S, r * 1.1, x, z), y1 - 2.4, PO_C.lamp); });
  if (mouth) poAt(s, x, y0 + 5, z, yaw, () => poAt(s, 0, 0, r * 0.98, 0, () => {
    const a = r * 0.66; poLit(s, "own", () => poPanel(s, 0, 0.6, a * 2, r * 0.9, PO_C.lamp, -1, 0.1)); poFine(s, () => s.box(0, 0.3, 0.3, a * 2 + 0.8, 0.8, 1, PO_C.cream));
    s.poly([[-a - 0.3, r * 0.95, 0.9], [a + 0.3, r * 0.95, 0.9], [0, r * 2.5, 0.08]], null, PO_C.cream); poFine(s, () => s.poly([[a + 0.3, r * 0.95, 0.9], [-a - 0.3, r * 0.95, 0.9], [-a, r * 0.95, 0], [a, r * 0.95, 0]], null, PO_C.brass));
  }));
};
// The hall itself, on a block of its own: the 1874 sorting office, which adds a taller pipe to its organ each time the town grows out of the
// last. Its dock yard (x -1 to 21, z over 7) is left open up to 14 m, and works.ts draws the dock in it.
const pooHall = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const W = PO_TRIM.cream, A = L.w / 2, y1 = 14, y2 = 20.4, K = PO_C.brick, cream = PO_C.cream, ink = PO_C.ink, main = poRect(2 * A, A + 6.6, 0, 0, (6.6 - A) / 2), wing = poRect(A - 1.4, A - 6.6, 0, -(A + 1.4) / 2, (A + 6.6) / 2), top = poRect(2 * A + 3, 2 * A + 3, 6);
  // The old office: tall arches on a plinth, with the wing that holds the public door.
  for (const [R, only] of [[main, [0, 1, 2, 3]], [wing, [0, 1, 3]]] as const) { poWalls(s, R, R, 0, 2, ink, PO.GLAZE, PO_BAY, PO_FLOOR, only); poWalls(s, R, R, 2, y1, K, poTile(PO.ARCH, W), 4.2, 6, only); }
  // The sorting floor, which hangs out over the yard and the walkways all round.
  poLid(s, top, y1, poDark(cream, 0.5), true); poWalls(s, top, top, y1, y1 + 1.8, PO_C.red, poTile(PO.AIRMAIL, W), 1.8, 1.8); poWalls(s, top, top, y1 + 1.8, y2 - 0.6, ink, poTile(PO.PIGEON, W)); poLedge(s, top, y2 - 0.7, 0.7, 0.9, cream); poLid(s, top, y2 + 0.18, POO_FLAT);
  poFine(s, () => poBrackets(s, main, y1, 1.4, 2.6, cream, 5.5));
  // The public door is a letter slot that forty people can walk through abreast.
  poAt(s, -(A + 1.4) / 2, 0, A, 0, () => { poPanel(s, 0, 0.4, 9.6, 9, PO_C.dark, -1, 0.05); poPanel(s, 0, 4.4, 9.6, 5, PO_C.red, poTile(PO.FLAP, W), 0.5); poFrame(s, 0, 0.4, 9.6, 9, 1.1, 1.1, cream, false); poFine(s, () => { s.box(0, 0.2, 1, 12, 0.4, 2, cream); poAt(s, 0, 0, 0.05, 0, () => { for (const k of [-3, -1, 1, 3]) poFlapDoor(s, k, 0.4, 1.4, 3, PO_C.saffron, cream); }); poIcon(s, "letter", 0, 10.6, 2.8, K, 0, 0.5); }); });
  // An entrance and shops at the back, doors on landings a storey up at the sides, and the mouths that take in the city's tubes.
  poOn(s, main, 2, 0, 0, () => { poFine(s, () => { poEntrance(s, 0, 0, K, cream, PO_C.saffron); poShopRow(s, -15, 15, 0, 0, (i) => (i * 5 + 6) % 14, PO_C.teal, PO_C.saffron); }); poFine(s, () => { for (const x of [-9, 9]) poTubeCollar(s, x, 9.4, PO_C.red); }); });
  poAt(s, -A, 0, 0, -Math.PI / 2, () => { poFine(s, () => { poEntrance(s, 8, 7.2, K, cream, PO_C.teal, 2.6); poShopRow(s, -15, 15, 0, null, (i) => (i * 3 + 1) % 14, PO_C.saffron, PO_C.teal); }); poFine(s, () => poTubeCollar(s, -7, 9.4, PO_C.red)); });
  poAt(s, A, 0, -5, Math.PI / 2, () => { poFine(s, () => { poEntrance(s, 6.5, 7.2, K, cream, PO_C.saffron, 2.6); poShopRow(s, -11, 11, 0, null, (i) => (i * 7 + 3) % 14, PO_C.teal, PO_C.red); }); poFine(s, () => poTubeCollar(s, -4, 9.4, PO_C.red)); });
  // The organ: six pipes that touch, going round the block and up like a stair, from the front left to the tallest beside it.
  const q = 11.6, r = 6.2, H = [44, 54, 68, 84, 105, 111.6];
  for (let i = 0; i < 6; i++) { const g = (i * 60 - 30) * Math.PI / 180; pooOrganPipe(s, Math.sin(g) * q, Math.cos(g) * q, r, y2, H[i] * L.h / 111.6, i % 2 ? PO_C.saffron : 0xf6c654, g, i > 1); }
  // The letters go up the tallest pipe and down the one behind it for ever, since nobody has found a third way out: a wheel of them, whose
  // lower half is inside the two pipes.
  poAt(s, -8.7, L.h - 4, -5.02, Math.PI / 3, () => { for (const [k, n] of [[0, 4], [1, 4]]) plTurn(s, [0, 0, 0], "z", -14, () => { for (let i = 0; i < n; i++) { const g = (i + k / 2) / n * Math.PI * 2, x = Math.cos(g) * 10, y = Math.sin(g) * 10, c = (i + k) % 3 ? 0xfff6e0 : PO_C.apricot; const card = (w: number, h: number, o: number, k: number) => s.poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const a = u * w * Math.sign(o) / 2, d = v * h / 2; return [x + a * Math.cos(g) - d * Math.sin(g), y + a * Math.sin(g) + d * Math.cos(g), o]; }), null, k);
    for (const o of [0.2, -0.2]) { poLit(s, "own", () => card(4.4, 6.6, o, c)); card(1.6, 1.6, o * 1.5, PO_C.wax); } } }); });
  // The clock, on both ends of the hall. It has run fast since 1881, to give the staff something to aim at.
  for (const k of [0, 1]) poAt(s, 0, 31, 0, k * Math.PI, () => poAt(s, 0, 0, 17, 0, () => {
    const R = 9.4; pooFaceRim(s, R, 1.3, -3.4, 0.5); poLit(s, "own", () => poDisc(s, 0, 0, R, 0xfff0cc, -1, 0.1, 16));
    for (let i = 0; i < 12; i++) { const g = i * Math.PI / 6, l = R - (i % 3 ? 1.9 : 3), e = i % 3 ? 0.35 : 0.55, P = (o: number, q: number) => [Math.sin(g) * q + Math.cos(g) * o, Math.cos(g) * q - Math.sin(g) * o, 0.2]; s.poly([P(-e, l), P(e, l), P(e, R - 0.6), P(-e, R - 0.6)], null, ink); }
    plTurn(s, [0, 0, 0], "z", -720, () => s.boxR(1.9, 1.1, 0.5, 1.2, 5.6, 0.3, ink, 0, 0, -Math.PI / 3)); plTurn(s, [0, 0, 0], "z", -60, () => { s.box(0, 3.3, 0.8, 0.8, 8.8, 0.3, PO_C.red); }, 0, 60);
  }));
});
const pooFaceRim = (s: Batch, r: number, t: number, z0: number, z1: number) => { const n = 16, P = (g: number, q: number, z: number) => [Math.cos(g) * q, Math.sin(g) * q, z]; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, e = (i + 1.5) / n * Math.PI * 2; s.poly([P(a, r, z1), P(a, r + t, z1), P(e, r + t, z1), P(e, r, z1)], null, PO_C.brass); s.poly([P(a, r + t, z1), P(a, r + t, z0), P(e, r + t, z0), P(e, r + t, z1)], null, PO_C.red); } };

export const SCIFIOFFICE_TYPES: Record<string, BuildingType> = {
  poSortingHall: { draw: pooHall, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [31, 31], mats: ["tile"], corner: "may" },
  pooSilos: { draw: pooSilos, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [14, 24], mats: ["tile"], corner: "may" },
  pooPadlock: { draw: pooPadlock, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [11, 16], mats: ["tile"], corner: "may" },
  pooQuill: { draw: pooQuill, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [15, 24], mats: ["tile"], corner: "may" },
  pooWrong: { draw: pooWrong, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [16, 28], mats: ["tile"], corner: "may" },
  pooReel: { draw: pooReel, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [9, 11], mats: ["tile"], corner: "may" },
  pooRack: { draw: pooRack, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [13, 24], mats: ["tile"], corner: "may" },
  pooEnvelopes: { draw: pooEnvelopes, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [9, 15], mats: ["tile"], corner: "may" },
  pooTriplicate: { draw: pooTriplicate, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [11, 17], mats: ["tile"], corner: "may" },
  pooHandstamp: { draw: pooHandstamp, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 16], mats: ["tile"], corner: "may" },
  pooHelter: { draw: pooHelter, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 18], mats: ["tile"], corner: "may" },
  pooSpike: { draw: pooSpike, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [10, 18], mats: ["tile"], corner: "may" },
  pooPillar: { draw: pooPillar, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 15], mats: ["tile"], corner: "may" },
  pooMailbag: { draw: pooMailbag, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [11, 17], mats: ["tile"], corner: "may" },
};
