// What Overpost's buildings stand on: a block's deck with its edge, railing and furniture, the older layers of the town that hang below it
// down to the old streets, and the rings of light over the junctions.
//
// The recipe scifiDeck draws in its block's frame, 60 m square with the deck's middle at (39, 39), and y 0 is the block's base (the
// deck's top is CURB_H over it). Nothing reaches out past the deck's edge, since a ship passes 0.3 m from it.
import type { Batch } from "../../../src/geom.ts";
import type { Drawer, Recipe } from "../../../src/contents.ts";
import { PK } from "../../../src/cityprobes.ts";
import { PO_LOOK } from "../../../src/city-scifi/scifi-palette.ts";
import { PO, PO_PAINTS, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import { DECK_CORNER, DECK_FROM } from "../../../src/flight.ts";
import { CURB_H } from "../../../src/grid.ts";
import { PO_BAY, poAt, poBeam, poDark, poFine, poGon, poGrow, poIcon, poLedge, poLid, poLit, poMix, poOldSign, poOn, poPanel, poRect, poScale, poSide, poWalls } from "../../../src/kit/scifi.ts";
import type { PoRing } from "../../../src/kit/scifi.ts";
import { hash2 } from "../../../src/rng.ts";
import { PO_C, poBracket, poBush, poFlapDoor, poParcel, poRiser, poRoundel, poTubTree } from "./scifi.ts";

const PD_FRONT = 16.6;   // m from the deck's middle to the buildings' fronts
const PD_UNDER = 0.03;   // m the kerb lies lower than the deck, so that the paving over it does not flicker from afar
const PD_MID = 39, PD_W = 60 - 2 * DECK_FROM;
// The side of a street face (shapes.ts FRONT_NODE) as a side of a ring with cut corners. A place `a` along the face is PD_HALF - a to the right on it.
const PD_SIDE = [4, 0, 6, 2], PD_HALF = 30;
// The looks of a deck's edge: its band's colour, its pattern and trim, and its paving's two colours.
const PD_LOOKS: [number, number, number, number][] = [
  [PO_C.teal, PO.BLANK, PO_LOOK.paves[0], PO_TRIM.stone], [PO_C.ink, PO.BLANK, PO_LOOK.paves[1], PO_TRIM.stone],
  [PO_C.saffron, poTile(PO.STRIPE, PO_TRIM.dark), PO_LOOK.paves[2], PO_TRIM.stone], [PO_C.plum, PO.BLANK, PO_LOOK.paves[3], PO_TRIM.stone], [PO_C.brick, PO.BLANK, PO_LOOK.paves[4], PO_TRIM.stone],
];
// The old layers' walls, dulled by their years.
const PD_OLD = PO_LOOK.old;

const pdDeck: Drawer = (R: Recipe, _g: Batch, s: Batch) => {
  const down = R.down as number, look = R.look as number, gaps = R.gaps as number[][], doors = R.doors as number[][], yard = (R.yard ?? null) as number[] | null, M = (k: number) => hash2(look, k, 0x51, 0x77);
  const [band, pattern, pave, mark] = PD_LOOKS[Math.floor(M(1) * PD_LOOKS.length)], cream = PO_C.cream;
  poAt(s, PD_MID, 0, PD_MID, 0, () => {
    const E = poRect(PD_W, PD_W, DECK_CORNER), I = poGrow(E, -2.2), T = CURB_H;
    // The deck: paving with a cream kerb, a lip, a painted band, and a soffit that slopes in to the layers below.
    // (A dock's yard, [side, a0, a1, how far in from the street's edge], is a hole in the paving: its own design lays its floor.)
    if (yard) pdRound(s, yard, T, cream, pave, poTile(PO.PAVE, mark)); else {
      // (The shops and the lamps light the walkway, most of all along the buildings' front.)
      const n0 = s.mark(), tile = poTile(PO.PAVE, mark), P = poGrow(E, -0.55), Q = poRect(PD_FRONT * 2, PD_FRONT * 2, 1); poLid(s, E, T - PD_UNDER, cream, false, PO.BLANK); poLid(s, Q, T + 0.012, pave, false, tile);
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, F = [P[i], P[j], Q[j], Q[i]]; s.poly(F.map(([x, z]) => [x, T + 0.012, z]), F.map(([x, z]) => [x / PO_BAY, -z / PO_BAY]), pave, tile); }
      s.footBy(n0, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < PD_FRONT + 0.1 ? 15 : 8);
    }
    poWalls(s, E, E, T - 0.4, yard ? 0 : T - PD_UNDER, cream, PO.BLANK); poWalls(s, poGrow(E, -0.12), poGrow(E, -0.12), T - 1.7, T - 0.4, band, pattern, 1.3, 1.3); poLit(s, "always", () => poWalls(s, E, E, T - 2, T - 1.7, PO_LOOK.lips[Math.round((R.level as number) / 14) % 4], -7)); poWalls(s, I, E, T - 3.6, T - 2, poDark(PO_C.ink, 0.8), PO.BLANK);
    for (let q = 0; q < 4; q++) pdSide(s, E, q, T, [...gaps, ...(yard ? [yard] : [])].filter((g) => g[0] === q), doors.filter((d) => d[0] === q).map((d) => d[1]), (k) => M(20 + q * 20 + k), band);
    pdLayers(s, I, -down, T - 3.4, M);
  });
};
// The deck's top round a dock's yard, in the frame of the yard's side: what lies behind it and to its left and right, with their lips over y 0.
const pdRound = (s: Batch, [side, a0, a1, n]: number[], y: number, kerb: number, pave: number, tile: number) => poAt(s, 0, 0, 0, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][side], () => {
  const z = PD_HALF - 8.96 - n, x0 = PD_HALF - a1, x1 = PD_HALF - a0;
  for (const [e, up, c, t] of [[0, -PD_UNDER, kerb, -1], [0.55, 0.012, pave, tile]]) {
    const H = PD_W / 2 - e, K = H - DECK_CORNER + e * 0.4, parts: PoRing[] = [[[-H, z], [H, z], [H, -K], [K, -H], [-K, -H], [-H, -K]], [[-K, H], [x0, H], [x0, z], [-H, z], [-H, K]], [[x1, H], [K, H], [H, K], [H, z], [x1, z]]];
    for (const P of parts) poLid(s, P, y + up, c, false, t);
    if (!e) { const lip = (P: PoRing, only: number[]) => poWalls(s, P, P, 0, y - PD_UNDER, c, PO.BLANK, 9, 9, only); lip(parts[0], [0, 1, 2, 3, 4, 5]); lip(parts[1], [0, 1, 3, 4]); lip(parts[2], [0, 1, 2, 4]); }
  }
});
// One side of the deck: its railing with its gaps, and what stands on the walkway inside it.
const pdSide = (s: Batch, E: PoRing, q: number, y: number, gaps: number[][], doors: number[], M: (k: number) => number, band: number) => {
  const i = PD_SIDE[q], half = PD_W / 2 - DECK_CORNER, cuts = gaps.map(([, a, b]) => [Math.max(-half, PD_HALF - Math.max(a, b)), Math.min(half, PD_HALF - Math.min(a, b))]).sort((a, b) => a[0] - b[0]);
  const clear = (x: number, r: number) => cuts.every(([a, b]) => x + r < a || x - r > b) && doors.every((d) => Math.abs(PD_HALF - d - x) > r + 4);
  poOn(s, E, i, y, 0, () => {
    let from = -half;
    for (const [a, b] of [...cuts, [half, half]]) {
      if (a - from > 1) { const a0 = from; poAt(s, 0, 0, -0.3, 0, () => pdRail(s, a0, a)); }
      // (A gap's ends have a painted post each, with a lamp on it, so a ship's crew sees where to come in.)
      if (b > a) poFine(s, () => { for (const x of [a, b]) { s.boxOpen(3, x, 0.6, -0.355, 0.34, 1.2, 0.34, PO_C.red); poLit(s, "lamp", () => s.ico(x, 1.35, -0.355, 0.24, PO_C.lamp)); } });
      from = b;
    }
  });
  const [ex, ez, yaw] = poSide(E, i), at = (x: number, z: number): [number, number] => [ex + Math.cos(yaw) * x + Math.sin(yaw) * z, ez - Math.sin(yaw) * x + Math.cos(yaw) * z];
  const put = (x: number, z: number, r: number, kind: number, draw: () => void) => { if (!clear(x, r)) return; const [px, pz] = at(x, z); pavementObstacle(PD_MID + px, PD_MID + pz, r, kind); poAt(s, px, y, pz, yaw, draw); };
  // (A lamp at each end, and a few things to sit on, post into and look at.)
  for (const x of [-half + 1.2, half - 1.2]) put(x, -1.05, 0.35, PK.lamp, () => { const [px, pz] = at(x, -1.6); pdLamp(s); DC.lampSites.push(PD_MID + px, y + 4.1, PD_MID + pz); });
  const x1 = -9 + M(1) * 5, x2 = 5 + M(2) * 5;
  put(x1, -1.1, 0.9, PK.bench, () => poFine(s, () => pdBench(s, band))); put(x1 + 2.3, -1.05, 0.5, PK.mailbox, () => poFine(s, () => pdPillar(s)));
  if (M(3) < 0.6) put(x2, -1.2, 0.9, PK.tree, () => poTubTree(s, 0, 0, 0, 3.4, PO_C.cream, M(4) < 0.5 ? PO_C.leaf : PO_LOOK.grown)); else put(x2, -1.15, 1.6, PK.tree, () => poFine(s, () => pdBed(s, M(4))));
  if (M(5) < 0.45) put(x2 + 3.4, -1.1, 0.7, PK.trash, () => poFine(s, () => { poParcel(s, 0, 0, 0, 1, PO_C.kraft, M(6)); poParcel(s, 0.1, 0.7, 0, 0.7, PO_C.stone, M(7) * 2); }));
};
const pdRail = (s: Batch, a: number, b: number) => {
  const m = (a + b) / 2, w = b - a, n = Math.max(1, Math.round(w / 2));
  s.boxOpen(3, m, 1.06, 0, w, 0.16, 0.18, PO_C.brass); poPanel(s, m, 0.12, w, 0.34, PO_C.cream, -1, 0); poAt(s, 0, 0, 0, Math.PI, () => poPanel(s, -m, 0.12, w, 0.34, PO_C.cream, -1, 0));
  poFine(s, () => { for (let k = 0; k <= n; k++) s.boxFaces(0b110011, a + w * k / n, 0.52, 0, 0.13, 1.04, 0.13, PO_C.ink); });
};
// A walkway's lamp: a post with a crook, and a lamp under a teal hat like a postman's.
const pdLamp = (s: Batch) => { poLit(s, "lamp", () => s.ico(0, 3.95, -0.55, 0.36, PO_C.lamp)); poFine(s, () => { s.cone(0, 4.42, -0.55, 0.62, 0.5, PO_C.teal, 8); s.boxOpen(3, 0, 0.25, 0, 0.5, 0.5, 0.5, PO_C.ink); s.boxFaces(0b110011, 0, 2.3, 0, 0.2, 4.6, 0.2, PO_C.ink); s.box(0, 4.6, -0.3, 0.16, 0.16, 0.8, PO_C.brass); }); };
const pdBench = (s: Batch, c: number) => { s.boxOpen(3, 0, 0.48, 0, 1.9, 0.14, 0.6, c); s.box(0, 0.95, 0.28, 1.9, 0.5, 0.1, c); for (const k of [-0.7, 0.7]) s.boxFaces(0b110011, k, 0.22, 0, 0.14, 0.44, 0.5, PO_C.ink); };
// A pillar box: round, red, with a mouth, and a cap with a brass knob.
const pdPillar = (s: Batch) => { s.tubeSeg(0, 0.7, 0, 0.42, 1.4, PO_C.red, 10); s.tubeSeg(0, 0.12, 0, 0.5, 0.24, PO_C.dark, 10); s.cone(0, 1.6, 0, 0.56, 0.42, PO_C.red, 10); poFine(s, () => { s.ico(0, 1.86, 0, 0.12, PO_C.brass); for (const k of [0, Math.PI]) poAt(s, 0, 0, 0, k, () => { poPanel(s, 0, 1.08, 0.5, 0.12, PO_C.dark, -1, 0.44); poPanel(s, 0, 0.6, 0.4, 0.3, PO_C.cream, -1, 0.44); }); }); };
const pdBed = (s: Batch, u: number) => { s.boxOpen(3, 0, 0.3, 0, 2.8, 0.6, 0.9, PO_C.cream); for (let i = 0; i < 4; i++) poBush(s, -1.05 + i * 0.7, 0.5, 0, 0.5, i % 2 ? PO_C.leaf : u < 0.5 ? PO_C.saffron : PO_C.apricot); };

// The shops that moved up in 1903 and left their names on the wall (names on the signs' sheet).
const PD_GONE = ["stampsons", "tailor", "ground", "grocer", "tun", "ladders", "belljar", "doorstep", "hotel", "gravity"];
const PD_WASH = PO_LOOK.traffic;
// Two flats where people still live: a balcony each with its plants, and a line of washing from one to the other.
const pdHomes = (s: Batch, M: (k: number) => number) => {
  for (const [k, x] of [-4.8, 4.8].entries()) { s.box(x, 4.2, 0.55, 2.8, 1, 1.1, PO_PAINTS[Math.floor(M(k) * PO_PAINTS.length)]); s.ico(x + M(4 + k) - 0.5, 4.85, 0.6, 0.5, M(6 + k) < 0.5 ? PO_C.leaf : PO_C.apricot, 0.8, x); }
  poBeam(s, [-3.4, 6.7, 0.7], [3.4, 6.7, 0.7], 0.07, PO_C.cream);
  for (let j = 0; j < 6; j++) { const w = 0.6 + 0.35 * M(12 + j), d = 0.9 + 0.8 * M(20 + j); poPanel(s, -2.8 + j * 1.1, 6.7 - d, w, d, PD_WASH[Math.floor(M(28 + j) * PD_WASH.length)], -1, 0.7); }
};
const pdPigeon = (s: Batch, x: number, k: number) => { const q = k % 2 ? 0.2 : -0.2; s.boxOpen(3, x, 0.3, 0.6, 0.55, 0.32, 0.32, k % 2 ? PO_C.brass : PO_C.stone); s.boxOpen(3, x + q, 0.58, 0.6, 0.2, 0.28, 0.2, PO_C.ink); };

// The smallest size from k up for the layer under layer A, as a share of `top`, at which its walls keep 5 cm from the plane of A's ledge (1.15 m out).
// `last`: the old town's walls, which are as wide as `top`, keep clear of its own ledge too.
const pdFar = (R: PoRing, i: number) => { const [x, z] = poSide(R, i); return Math.hypot(x, z); };
const pdClear = (top: PoRing, A: PoRing, k: number, last: boolean): number => ([0, 1].some((i) => Math.abs(pdFar(top, i) * k - pdFar(A, i) - 1.15) < 0.05 || last && Math.abs(pdFar(top, i) * (1 - k) - 1.15) < 0.05) ? pdClear(top, A, k + 0.001, last) : k);

// The older layers: under this deck are the ones that were the top before it, each 7 to 10 m high and wider or narrower than the next, down to
// the old town's streets. A row of front doors bricked up runs round each at the height where its street was.
const pdLayers = (s: Batch, top: PoRing, y0: number, y1: number, M: (k: number) => number) => {
  const n = Math.max(1, Math.round((y1 - y0 - 6) / 8.5)), h = (y1 - y0 - 6) / n, n0 = s.mark();
  let R: PoRing = poScale(top, 0.97);
  for (let i = 0; i < n; i++) {
    const hi = y1 - i * h, lo = hi - h, wall = PD_OLD[Math.floor(M(200 + i) * PD_OLD.length)], street = lo + 3.6, kind = Math.floor(M(210 + i) * 3), trim = i % 2 ? PO_TRIM.stone : PO_TRIM.tan, A = R, m0 = s.mark();
    poWalls(s, A, A, lo, street, wall, poTile(i % 3 === 1 ? PO.BOARDED : PO.WALLED, trim), 4.2, 3.6); poWalls(s, A, A, street, hi, poMix(wall, PO_LOOK.metal, 0.2), poTile(PO.OLD, trim), 3.2, 3.2);
    s.footFrom(m0, lo, hi + h, 13, PO.BLANK);   // (lit from the streets below)
    // (Each layer stands on the lip of the pavement it had.)
    const next = poScale(top, pdClear(top, A, 0.9 + 0.13 * M(220 + i), i === n - 2)); poLedge(s, poGrow(A, 0.05), lo - 0.5, 1.1, 0.55, poMix(wall, PO_LOOK.metal, 0.4)); poLid(s, poGrow(A, 0.05), lo - 0.5, PO_C.dark, true); poLid(s, next, lo - 0.45, poDark(PO_LOOK.pave, 0.6));
    // (What was left on the old walls.)
    const side = Math.floor(M(230 + i) * 4) * 2, big = Math.min(16, (h - 4.2) * 8 / 3), name = (k: number) => PD_GONE[Math.floor((M(261) + i * 0.29 + k * 0.5) * PD_GONE.length) % PD_GONE.length], up = poMix(wall, PO_LOOK.metal, 0.2);
    poOn(s, A, side, lo, (M(270 + i) - 0.5) * 14, () => poOldSign(s, 0, 3.7, big, name(0), up));
    if (M(280 + i) < 0.6) poOn(s, A, (side + 4) % 8, lo, 7.5, () => poOldSign(s, 0, 3.7, big, name(1), up));
    poFine(s, () => { poOn(s, A, (side + 2) % 8, lo, -6, () => pdHomes(s, (j) => M(300 + i * 40 + j))); if (i % 2) poOn(s, A, side, lo, 0, () => { for (let j = 0; j < 3; j++) pdPigeon(s, -9 + j * 1.1 + M(290 + i + j) * 0.4, j); }); });
    poOn(s, A, (side + 4) % 8, lo, -7, () => { if (kind === 0) poRoundel(s, 0, 5.6, 1.7, PO_C.brick, PO_C.stone); else if (kind === 1) { s.boxOpen(5, 0, 5.4, 0.1, 5, 3, 0.2, poDark(PO_C.teal, 0.75)); poLit(s, "own", () => poPanel(s, 0, 4.1, 4.4, 2.6, PO_C.saffron, -1, 0.25)); poIcon(s, M(250 + i) < 0.5 ? "umbrella" : "fish", 0, 4.1, 2.6, poDark(PO_C.teal, 0.75), PO_TRIM.saffron, 0.29); } else poFlapDoor(s, 0, 4.2, 2.2, 2.4, PO_C.brick, PO_C.stone); });
    poFine(s, () => { poOn(s, A, (side + 2) % 8, lo, 7, () => { poRiser(s, 0, 0.2, h - 0.6, 0.35, PO_C.brick, 0); poRiser(s, 1.2, 0.2, h * 0.7, 0.22, PO_C.teal, 0); }); poOn(s, A, (side + 4) % 8, lo, -6, () => poLit(s, "dim", () => { for (const x of [-4, 5]) s.box(x, 3.9, 0.25, 0.3, 0.4, 0.4, PO_LOOK.glow); })); });
    R = next;
  }
  // The struts that carry the deck, three to a side.
  for (const i of [0, 2, 4, 6]) poOn(s, poScale(top, 0.97), i, y1, 0, () => poFine(s, () => { for (const x of [-11, 0, 11]) poBracket(s, x, 0.1, 1.7, 3.4, 0.7, PO_C.brick); }));
  // The old town: shops still lit along a pavement, and its lamps.
  const yb = y0 + 6, m1 = s.mark();
  poWalls(s, top, top, y0, y0 + 3.8, PO_LOOK.old[3], poTile(PO.SHOP, PO_TRIM.tan), 4.4, 3.8); poWalls(s, top, top, y0 + 3.8, yb, PO_LOOK.old[3], PO.BRICK); poLid(s, top, yb, PO_LOOK.grime); poLedge(s, top, y0 + 3.7, 0.9, 0.5, PO_LOOK.metal);
  s.footFrom(m1, y0, y0 + 9, 15, PO.BLANK); s.shadeFrom(n0, y0, y1, 0.62, 0.95);
  const W = poRect(PD_W, PD_W, 4); poLid(s, W, y0 + 0.12, poDark(PO_LOOK.pave, 0.7));
  for (const i of [0, 2, 4, 6]) poOn(s, W, i, y0, 0, () => { for (const x of [-12, 4]) { s.boxFaces(0b110011, x, 2.2, -0.8, 0.22, 4.4, 0.22, PO_C.iron); poLit(s, "lamp", () => { s.ico(x, 4.7, -0.8, 0.62, PO_C.lamp); }); poLit(s, "own", () => poLid(s, poGon(10, 4.6, x, -0.4, 0, 3), 0.16, poDark(PO_LOOK.glow, 0.6))); } });
};

// A small ring of lamps that floats over the middle of a junction, PD_OVER m over the height y its traffic flies at: it takes the place of signals.
const PD_OVER = 9;
const pdRing: Drawer = (R: Recipe, _g: Batch, s: Batch) => {
  const x = R.x as number, y = R.y as number, z = R.z as number, r = (R.r as number) * 0.4, N = 8, at = (i: number): [number, number, number] => { const g = i / N * Math.PI * 2; return [x + Math.cos(g) * r, y + PD_OVER, z + Math.sin(g) * r]; };
  s.skin(Array.from({ length: N + 1 }, (_, i) => at(i)), () => 0.09, () => PO_C.brass, 4);
  // (Every other lamp is a red one: the four ways in.)
  for (let i = 0; i < N; i++) { const p = at(i), red = i % 2 === 0; s.aux.set(0, 0, -7); s.ico(p[0], p[1], p[2], red ? 0.42 : 0.28, red ? PO_LOOK.neonA : PO_LOOK.neonB); s.aux.set(0, 0, -1); }
};
export const SCIFI_DRAWS: Partial<Record<string, Drawer>> = { scifiDeck: pdDeck, scifiRing: pdRing };
