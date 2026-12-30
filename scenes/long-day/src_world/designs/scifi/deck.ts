// What Overpost's buildings stand on: a block's deck with its edge, railing and furniture, the gutted freighters stacked under it
// down to the old streets, and the rings of light over the junctions.
//
// The recipe scifiDeck draws in its block's frame, 60 m square with the deck's middle at (39, 39), and y 0 is the block's base (the
// deck's top is CURB_H over it). Nothing reaches out past the deck's edge, since a ship passes 0.3 m from it.
import type { Batch } from "../../../src/geom.ts";
import type { Drawer, Recipe } from "../../../src/contents.ts";
import { PK } from "../../../src/cityprobes.ts";
import { PO_LOOK } from "../../../src/city-scifi/scifi-palette.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import { DECK_CORNER, DECK_FROM } from "../../../src/flight.ts";
import { CURB_H } from "../../../src/grid.ts";
import { PO_BAY, poAt, poDark, poDisc, poFine, poGon, poGrow, poIcon, poLid, poLit, poMix, poNeonFrame, poOldSign, poOn, poPanel, poPipe, poRect, poSide, poWalls } from "../../../src/kit/scifi.ts";
import type { PoRing } from "../../../src/kit/scifi.ts";
import { hash2 } from "../../../src/rng.ts";
import { PO_C, poParcel } from "./scifi.ts";

const PD_FRONT = 16.6;   // m from the deck's middle to the buildings' fronts
const PD_UNDER = 0.03;   // m the kerb lies lower than the deck, so that the paving over it does not flicker from afar
const PD_MID = 39, PD_W = 60 - 2 * DECK_FROM;
// The side of a street face (shapes.ts FRONT_NODE) as a side of a ring with cut corners. A place `a` along the face is PD_HALF - a to the right on it.
const PD_SIDE = [4, 0, 6, 2], PD_HALF = 30;
// The looks of a deck's edge: its plate's colour and its paving's.
const PD_LOOKS: [number, number][] = [[PO_C.teal, PO_LOOK.paves[0]], [PO_C.hullMid, PO_LOOK.paves[1]], [PO_C.hullDark, PO_LOOK.paves[2]], [PO_C.plum, PO_LOOK.paves[3]], [PO_C.brick, PO_LOOK.paves[4]]];

const pdDeck: Drawer = (R: Recipe, _g: Batch, s: Batch) => {
  const down = R.down as number, look = R.look as number, gaps = R.gaps as number[][], doors = R.doors as number[][], yard = (R.yard ?? null) as number[] | null, M = (k: number) => hash2(look, k, 0x51, 0x77);
  // (The edge's neon is the colour that scifi-walls.ts throws on the walls from a deck of this height.)
  const [plate, pave] = PD_LOOKS[Math.floor(M(1) * PD_LOOKS.length)], kerb = PO_C.stone, neon = PO_LOOK.lips[Math.max(0, Math.round((R.level as number) / 14))];
  poAt(s, PD_MID, 0, PD_MID, 0, () => {
    const E = poRect(PD_W, PD_W, DECK_CORNER), I = poGrow(E, -2.2), B = poGrow(E, -0.12), T = CURB_H, tile = poTile(PO.PAVE, PO_TRIM.hull);
    // The deck: deck plates with a kerb, and under it a hull's rim: a blank lip, a deep band of plate, a line of neon, and a soffit that slopes in.
    // (A dock's yard, [side, a0, a1, how far in from the street's edge], is a hole in the paving: its own design lays its floor.)
    if (yard) pdRound(s, yard, T, kerb, pave, tile); else {
      // (The shops and the lamps light the walkway, most of all along the buildings' front.)
      const n0 = s.mark(), P = poGrow(E, -0.55), Q = poRect(PD_FRONT * 2, PD_FRONT * 2, 1); poLid(s, E, T - PD_UNDER, kerb, false, PO.BLANK); poLid(s, Q, T + 0.012, pave, false, tile);
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, F = [P[i], P[j], Q[j], Q[i]]; s.poly(F.map(([x, z]) => [x, T + 0.012, z]), F.map(([x, z]) => [x / PO_BAY, -z / PO_BAY]), pave, tile); }
      s.footBy(n0, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < PD_FRONT + 0.1 ? 15 : 8);
    }
    poWalls(s, E, E, T - 0.4, yard ? 0 : T - PD_UNDER, kerb, PO.BLANK); poWalls(s, B, B, T - 1.9, T - 0.4, plate, PO.HULL, 4.5, 3);
    poLit(s, "always", () => poWalls(s, E, E, T - 2.5, T - 1.9, neon, -7)); poWalls(s, I, E, T - PD_SOFFIT, T - 2.5, poDark(PO_C.hullDark, 0.8), PO.BLANK); poLid(s, I, T - PD_SOFFIT, poDark(PO_C.hullDark, 0.55), true);
    for (let q = 0; q < 4; q++) pdSide(s, E, q, T, [...gaps, ...(yard ? [yard] : [])].filter((g) => g[0] === q), doors.filter((d) => d[0] === q).map((d) => d[1]), (k) => M(20 + q * 20 + k), neon);
    pdStack(s, I, E, -down, T - PD_SOFFIT, M);
  });
};
const PD_SOFFIT = 3.2;   // m from the deck's top down to the foot of its rim, where the hulls begin. (A tube 5 m under the deck passes just under it.)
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
const pdSide = (s: Batch, E: PoRing, q: number, y: number, gaps: number[][], doors: number[], M: (k: number) => number, neon: number) => {
  const i = PD_SIDE[q], half = PD_W / 2 - DECK_CORNER, cuts = gaps.map(([, a, b]) => [Math.max(-half, PD_HALF - Math.max(a, b)), Math.min(half, PD_HALF - Math.min(a, b))]).sort((a, b) => a[0] - b[0]);
  const clear = (x: number, r: number) => cuts.every(([a, b]) => x + r < a || x - r > b) && doors.every((d) => Math.abs(PD_HALF - d - x) > r + 4);
  poOn(s, E, i, y, 0, () => {
    let from = -half;
    for (const [a, b] of [...cuts, [half, half]]) {
      if (a - from > 1) { const a0 = from; poAt(s, 0, 0, -0.3, 0, () => pdRail(s, a0, a, neon)); }
      // (A gap has a short run of hazard stripes on the plate under it and a marker at each end, a dark blade with an upright line of light in it, so that a ship's crew sees where to come in.)
      if (b > a) { poPanel(s, (a + b) / 2, -1.86, b - a, 0.6, poDark(PO_C.saffron, 0.8), PO.HAZARD, -0.06, Math.round((b - a) / 0.8), 0.75); poFine(s, () => { for (const x of [a, b]) { s.boxOpen(3, x, 0.7, -0.355, 0.36, 1.4, 0.16, PO_C.hullDark); poLit(s, "always", () => s.boxOpen(3, x, 0.78, -0.355, 0.12, 1.0, 0.22, PO_C.neonC)); } }); }
      from = b;
    }
  });
  const [ex, ez, yaw] = poSide(E, i), at = (x: number, z: number): [number, number] => [ex + Math.cos(yaw) * x + Math.sin(yaw) * z, ez - Math.sin(yaw) * x + Math.cos(yaw) * z];
  const put = (x: number, z: number, r: number, kind: number, draw: () => void) => { if (!clear(x, r)) return; const [px, pz] = at(x, z); pavementObstacle(PD_MID + px, PD_MID + pz, r, kind); poAt(s, px, y, pz, yaw, draw); };
  // (A lamp at each end, and a few things to sit on, collect from and look at.)
  for (const x of [-half + 1.2, half - 1.2]) put(x, -1.05, 0.35, PK.lamp, () => { const [px, pz] = at(x, -1.6); pdLamp(s); DC.lampSites.push(PD_MID + px, y + 4.1, PD_MID + pz); });
  const x1 = -9 + M(1) * 5, x2 = 5 + M(2) * 5;
  put(x1, -1.1, 0.9, PK.bench, () => poFine(s, () => pdBench(s))); put(x1 + 2.3, -1.05, 0.5, PK.mailbox, () => poFine(s, () => pdLocker(s, neon)));
  if (M(3) < 0.6) put(x2, -1.2, 0.9, PK.tree, () => pdBubble(s, M(4) < 0.5 ? PO_C.leaf : PO_LOOK.grown)); else put(x2, -1.15, 1.6, PK.tree, () => poFine(s, () => pdBed(s)));
  if (M(5) < 0.45) put(x2 + 3.4, -1.1, 0.7, PK.trash, () => poFine(s, () => { poParcel(s, 0, 0, 0, 1, PO_C.kraft, M(6)); poParcel(s, 0.1, 0.7, 0, 0.7, PO_C.stone, M(7) * 2); }));
};
// The railing: a solid low plate with a lit line along its top.
const pdRail = (s: Batch, a: number, b: number, neon: number) => {
  const m = (a + b) / 2, w = b - a;
  poPanel(s, m, 0.06, w, 0.84, PO_C.hullMid, -1, 0.05); poFine(s, () => poAt(s, 0, 0, 0, Math.PI, () => poPanel(s, -m, 0.06, w, 0.84, PO_C.hullMid, -1, 0.05))); poLit(s, "own", () => s.boxFaces(0b110100, m, 0.98, 0, w, 0.16, 0.16, neon));
};
// A walkway's lamp: a thin post with a flat lit blade that points in over the walkway.
const pdLamp = (s: Batch) => { poLit(s, "lamp", () => s.boxFaces(0b1011, 0, 3.98, -0.6, 0.6, 0.14, 1.7, PO_C.lamp)); poFine(s, () => { s.boxOpen(3, 0, 4.12, -0.55, 0.66, 0.14, 1.9, PO_C.hullDark); s.boxFaces(0b110011, 0, 2.05, 0, 0.18, 4.1, 0.18, PO_C.hullDark); }); };
const pdBench = (s: Batch) => { s.box(0, 0.5, 0, 1.9, 0.16, 0.62, PO_C.steel); s.boxFaces(0b110011, 0, 0.21, 0, 0.6, 0.42, 0.36, PO_C.hullDark); };
// A parcel locker with a lit panel on both of its faces.
const pdLocker = (s: Batch, neon: number) => { s.boxOpen(3, 0, 0.85, 0, 0.9, 1.7, 0.6, PO_C.hullMid); for (const k of [0, Math.PI]) poAt(s, 0, 0, 0, k, () => { poPanel(s, 0, 0.12, 0.76, 0.9, PO_C.steel, poTile(PO.HATCH, PO_TRIM.neonB), 0.32); poLit(s, "own", () => poPanel(s, 0, 1.2, 0.66, 0.34, neon, -1, 0.32)); }); };
// One small tree under a clear bubble, whose glass is drawn from within, as poGlassDome's is.
const pdBubble = (s: Batch, leaf: number) => {
  const R = poGon(8, 0.86), H = poGon(8, 0.95), K = poGon(8, 0.62);
  poFine(s, () => { s.ico(0, 1.7, 0, 0.62, leaf, 1.25, 0); poWalls(s, R, R, 0, 0.6, PO_C.steel, PO.BLANK, 9, 9); poLid(s, R, 0.6, poDark(PO_LOOK.grown, 0.6)); poLit(s, "own", () => { const g = PO_C.glass; for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, V = (P: PoRing, k: number, h: number) => [P[k][0], h, P[k][1]]; s.poly([V(R, j, 0.6), V(R, i, 0.6), V(H, i, 1.8), V(H, j, 1.8)], null, g); s.poly([V(H, j, 1.8), V(H, i, 1.8), V(K, i, 2.7), V(K, j, 2.7)], null, g); } }); });
};
const pdBed = (s: Batch) => { s.boxOpen(3, 0, 0.3, 0, 2.8, 0.6, 0.9, PO_C.hullMid); s.boxOpen(3, 0, 0.85, 0, 2.5, 0.6, 0.66, PO_C.leaf); };

// ---- the hulls under a deck ----
// Under each deck lie the old freighters that were hauled in one after another, on the roofs of the old town. A hull is drawn in a frame where its
// nose points to +z, turned to one of the four streets, so that a street sees one hull's flank, the next one's engines and the next one's bows. Tall hulls and
// low ones take turns. A tall one is wide and carries the large things, and a low one is narrower, stained and nearly bare.
const PD_IN = 1.3;        // m that a hull draws in over its belly
const PD_NECK = 0.7;      // m between one hull and the next, where a dark collar joins them
const PD_FLOOR = 6;       // m from the old streets up to the old town's roofs
// How deep under its deck each hull's keel is, by the deck's height over the old streets. The town's tubes go into these walls 5, 19 and 33 m under a deck
// (overposttubes.ts OT_GAPS), so there is an upright belly at each of those that a deck of that height has a tube at. The keels between vary a little.
const PD_FEET: Record<number, readonly number[]> = { 28: [14.8, 22], 42: [15.5, 21.4, 30.4, 36], 56: [15.5, 22, 34.4, 40.2, 50], 70: [15.5, 22, 36.8, 42.6, 57.6, 64] };
// A hull's outline in plan: `a` to each side, `f` to its nose and `r` to its stern, with its corners cut off by `n` in front and by 2 m behind. Its sides are 0 the
// nose, 2 the right flank, 4 the stern and 6 the left flank.
const pdPlan = (a: number, f: number, r: number, n: number): PoRing => [[n - a, f], [a - n, f], [a, f - n], [a, 2 - r], [a - 2, -r], [2 - a, -r], [-a, 2 - r], [-a, f - n]];
const PD_SHOPS = ["stampsons", "tailor", "grocer", "tun", "ladders", "belljar", "hotel", "gravity"];   // names on the signs' sheet
const PD_NEON_PICTURES = ["fish", "bowl", "planet", "rocket", "bolt", "cup"] as const;
const pdStack = (s: Batch, top: PoRing, E: PoRing, y0: number, y1: number, M: (k: number) => number) => {
  const yb = y0 + PD_FLOOR, feet = PD_FEET[-y0], n = feet.length, set = Math.max(0, (-y0 - 42) / 7), n0 = s.mark();
  // (The plate is bare hull with what is left of a shipping line's paint in it, another line's in a deeper one. With every step down it is darker and has more of the canyon's green dirt.)
  const paint = Math.floor(M(201) * 3), turn = Math.floor(M(202) * 4), C = poRect(29.4, 29.4); let hi = y1;
  for (let i = 0; i < n; i++) {
    const lo = -feet[i] + (i < set || i === n - 1 ? 0 : (M(210 + i) - 0.5) * 2.4), T = i % 2 === 0, top0 = i ? hi - PD_NECK : hi, deep = i / (n - 1), line = poMix(PO_LOOK.old[paint], PO_LOOK.old[(paint + 1 + (i >> 1)) % 3], i > 1 ? 0.6 : 0), c = poMix(T ? poMix(PO_C.hullMid, line, 0.85) : poMix(PO_C.hullDark, PO_LOOK.grime, 0.7), poDark(PO_LOOK.glow, 0.45), i ? 0.2 + 0.4 * deep : 0), t = i >> 1;
    // (Light from inside leaks out under a tall hull.)
    const neck = (c0: number) => poWalls(s, C, C, hi - PD_NECK, hi, c0, -1, 9, 9); if (!T) poLit(s, "own", () => neck(poDark(PO_LOOK.glow, 0.5))); else if (i) neck(poDark(PO_C.hullDark, 0.5));
    poAt(s, 0, lo, 0, (turn + i + t) * Math.PI / 2, () => pdHull(s, top0 - lo, T, t, c, (k) => M(300 + i * 40 + k), deep, i < set));
    hi = lo;
  }
  s.footFrom(n0, y0, y0 + 26, 8, PO.BLANK); s.shadeFrom(n0, y0, y1, 0.42, 1.06);   // (lit from the streets below)
  // The struts that carry the rim: four thick raked fins to a side, two of them side by side in the middle, clear of the tubes.
  poFine(s, () => { for (const i of [0, 2, 4, 6]) poOn(s, E, i, y1, 0, () => { for (const x of [-14.6, -1.2, 1.2, 14.6]) pdStrut(s, x, poDark(PO_C.hullMid, 0.8)); }); });
  // The old town: a landing field's shops, still lit along their pavement, under freight doors, and its lamps.
  const m1 = s.mark(), W = poRect(PD_W, PD_W, 4), old = poMix(PO_C.hullMid, PO_LOOK.grime, 0.4);
  poWalls(s, top, top, y0, y0 + 3.8, old, poTile(PO.SHOP, PO_TRIM.neonB), 4.4, 3.8); poWalls(s, top, top, y0 + 3.8, yb, old, PO.HULL, 4.4, 4.4); poLid(s, top, yb, poDark(PO_C.hullDark, 0.6));
  s.footFrom(m1, y0, y0 + 9, 15, PO.BLANK); s.shadeFrom(m1, y0, y1, 0.62, 0.95);
  poLid(s, W, y0 + 0.12, poDark(PO_LOOK.pave, 0.7));
  for (const i of [0, 2, 4, 6]) poOn(s, W, i, y0, 0, () => { for (const x of [-12, 4]) { poFine(s, () => s.boxFaces(0b110011, x, 2.2, -0.8, 0.22, 4.4, 0.22, PO_C.iron)); poLit(s, "lamp", () => s.boxFaces(0b110100, x, 4.6, -0.8, 1.7, 0.5, 0.9, PO_C.lamp)); poLit(s, "own", () => poLid(s, poGon(6, 4.6, x, -0.4, 0, 3), 0.16, poDark(PO_LOOK.glow, 0.6))); } });
};
const pdStrut = (s: Batch, x: number, c: number) => {
  const a = x - 0.45, b = x + 0.45, P = (u: number) => [[u, -4.6, -3.6], [u, -3.4, -2.6], [u, 0.55, -0.5], [u, 0, -2.4]];
  const A = P(a), B = P(b); s.poly([A[0], A[1], A[2], A[3]], null, poDark(c, 0.8)); s.poly([B[3], B[2], B[1], B[0]], null, poDark(c, 0.8)); s.poly([A[1], B[1], B[2], A[2]], null, c); s.poly([A[0], B[0], B[1], A[1]], null, poDark(c, 0.6));
};
// One hull h high, its keel at y 0. `T`: a tall one, the t-th of its stack from the top. `deep` is 0 for the highest hull and 1 for the lowest.
const pdHull = (s: Batch, h: number, T: boolean, t: number, c: number, M: (k: number) => number, deep: number, tubes: boolean) => {
  const high = deep === 0, a = high ? 18.04 : tubes ? 19.1 : T ? 18.9 + 0.5 * M(0) : 16.8 + 0.5 * M(0), B = high ? pdPlan(a, a, a, 4) : pdPlan(a, a + (tubes ? 0 : 0.2), a - (T && !tubes ? 1 : 0), tubes || !T ? 4 : 6.5), y = T ? 1.8 : 1.1, g = h - y - (high ? 0 : T ? 1.5 : 0.9), tile = T && t < 1 ? PO.HULL : PO.GRIME, up = poMix(c, PO_LOOK.metal, 0.16), z = T && !high ? Math.min(3.4, g * 0.45) : 0;
  const K = poGrow(B, -1.7), U = poGrow(B, -PD_IN), bay = T ? (t < 1 ? 5.2 : 13) : 9, row = T ? (t < 1 ? 5.2 : 7) : 4.5;
  // (After dark the light from the canyon shines on its keel, more of it lower down.)
  poLit(s, "own", () => poWalls(s, K, B, 0, y, poMix(poDark(c, 0.4), PO_LOOK.glow, 0.22 + 0.45 * deep), -1, 9, 9)); poWalls(s, B, B, y + z, y + g, c, tile, bay, row);
  // (On a tall hull down in the canyon it climbs on up a stained strake at the waterline, and fades.)
  if (z) { const n = s.mark(); poLit(s, "own", () => poWalls(s, B, B, y, y + z, poMix(poDark(c, 0.55), PO_LOOK.glow, 0.2 + 0.4 * deep), -1, 9, 9)); s.shadeFrom(n, y, y + z, 1, 0.3); }
  if (!high) { poWalls(s, B, U, y + g, h, up, tile, bay, row); poLid(s, U, h, poDark(c, 0.8)); } poFine(s, () => poLid(s, K, 0, poDark(c, 0.35), true));
  const ribs = (len: number, at: readonly number[]) => { for (const x of at) if (Math.abs(x) < len / 2 && (high || !tubes || Math.abs(x) > 12.5)) pdRib(s, x, high ? h - 4.4 : h, y, high ? g - 4.8 : g, up, high ? -0.1 : -PD_IN); };
  if (!T) {
    // A low hull: ribs, a short run of ports on each flank, two bays with their shutters down in some, a few small lights in its bows, and a long slot across its stern.
    for (const [i, k] of [[6, -1], [2, 1]]) poOn(s, B, i, 0, 0, (l) => { poFine(s, () => ribs(l, [-l / 2 + 0.6, l / 2 - 0.6])); pdPorts(s, k * l / 4, y + g / 2 - 1.3, 3, c); if (M(1 + i) >= 0.4) pdPorts(s, -k * l / 4, y + g / 2 - 1.3, 2, c); else poPanel(s, -k * l / 4, y + 0.2, 8, g - 0.4, c, poTile(PO.OLDBAY, PO_TRIM.hull), 0.06, 2, 1); });
    poOn(s, B, 4, 0, 0, () => poPanel(s, 0, y + g * 0.28, 24, g * 0.44, PO_C.dark, poTile(PO.VENT, 0), 0.06, 8, 1)); poOn(s, B, 0, 0, 0, () => poPanel(s, 0, y, 22, g, c, PO.DASH, 0.06, 6, 1));
    // (Two thick pipes on a flank cross from the hull above to the one below, where no tube goes in.)
    if (tubes) return;
    const e = M(8) < 0.5 ? 1 : -1, p = M(9) < 0.5 ? -9.4 : 7.4, foot = deep < 1 ? -2.4 : 0; for (const [z, q] of [[p, 0.8], [p + 2, 0.55]]) poPipe(s, [[e * (a + 0.15), foot, z], [e * (a + 0.15), h + PD_NECK + 1.6, z]], q, poMix(PO_LOOK.metal, PO_LOOK.grime, 0.35), 0, 6);
    return;
  }
  // A tall hull. What it carries is in a strip f high along the middle of its belly, or along the foot of it in a hull with room over that, as the highest has, where tubes go in under the rim. Its right flank carries what the last street left on it: the notices about the ground and the doorsteps by turns, so that every stack has both.
  const f = Math.min(g, 6.4), roomy = g - f > 2.8, v = roomy ? y : y + (g - f) / 2, sign = Math.min(16, (f - 0.2) * 8 / 3), low = v + (f - sign * 3 / 8) / 2, note = (t + (M(2) < 0.5 ? 1 : 0)) % 2 ? "ground" : "doorstep";
  // Beside or over that, each side has a small group of ports or two where people live.
  if (roomy) for (const [i, x, m] of [[2, -7, 3], [2, 8, 2], [6, 6, 3], [6, -9, 2], [4, -6, 3], [0, 5, 3]]) poOn(s, B, i, v + f + 0.5, 0, () => pdPorts(s, x, 0, m, c));
  else for (const [i, x] of [[2, 10.4], [2, -10.4], ...(t % 2 ? [[6, 9.6]] : [])]) poOn(s, B, i, v + f / 2 - 1.3, 0, () => pdPorts(s, x, 0, 2, c));
  poOn(s, B, 2, 0, 0, (l) => { ribs(l, [-l / 2 + 0.6, -sign / 2 - 1.2, sign / 2 + 1.2, l / 2 - 0.6]); poOldSign(s, 0, low, sign, note, up); pdSignLamps(s, sign, low + sign * 3 / 8); });
  // Its left flank has its number and the airlock that was a front door once, or a shop's name.
  poOn(s, B, 6, 0, 0, (l) => {
    if (t % 2) { ribs(l, [-l / 2 + 0.6, l / 2 - 0.6]); poOldSign(s, -2, low, sign, PD_SHOPS[Math.floor(M(3) * PD_SHOPS.length)], up); return; }
    ribs(l, [-l / 2 + 0.6, 0, l / 2 - 0.6]); const k = Math.min(5.2, f); pdNumber(s, -l / 4, v + f / 2 - 2.5, 5, Math.floor(M(4) * 90) + 10, poMix(c, PO_LOOK.pale, 0.5)); poPanel(s, l / 4, v, k, k, c, poTile(PO.SEALED, PO_TRIM.hull), 0.08, 1, 1);
  });
  // Its stern has the engines, cut off flush: three bells, or one great one off to one side. (A pair would look like a face.) Somebody may live in one of three.
  const m = M(5) < 0.7 && (high || !tubes) ? 3 : 1, r = Math.min(h * 0.42, m === 3 ? 3 : high ? 3.4 : 3.9), home = m === 3 && M(6) < 0.6 ? Math.floor(M(7) * 3) : -1; poOn(s, B, 4, 0, 0, () => { for (let i = 0; i < m; i++) pdBell(s, m === 1 ? 4.5 : (i - 1) * r * 2.4, v + f / 2, r, i === home); });
  // Its nose has a cargo door behind hazard stripes, the bridge's window, or an old neon sign.
  const kind = Math.floor(M(10) * 3); if (kind === 1) { const O = poGrow(B, 0.06); poWalls(s, O, O, v + f * 0.4, v + f * 0.84, up, poTile(PO.RIBBON, PO_TRIM.hull), 3.2, 3.2, [7, 0, 1]); return; }
  poOn(s, B, 0, 0, 0, () => {
    if (kind === 0) { poPanel(s, 0, v, 13, f, PO_C.saffron, PO.HAZARD, 0.06, 8, 4); poPanel(s, 0, v, 10.6, f - 1, up, poTile(PO.DOOR, PO_TRIM.hullDark), 0.12); }
    else { const w = f, i = Math.floor(M(11) * PD_NEON_PICTURES.length); poPanel(s, 0, v, w + 0.8, f, PO_C.dark, -1, 0.06); poIcon(s, PD_NEON_PICTURES[i], 0, v + 0.4, w - 0.8, 0, i % 2 ? PO_TRIM.neonA : PO_TRIM.neonB, 0.1); poFine(s, () => poNeonFrame(s, 0, v + 0.3, w, f - 0.6, 0.24, i % 2 ? PO_C.neonA : PO_C.neonB, 0.14)); }
  });
};
// A rib of a hull whose belly is g high from y up, 0.5 m proud of it and running in to its keel and its top.
const pdRib = (s: Batch, x: number, h: number, y: number, g: number, c: number, q: number) => {
  const o = 0.5, w = 0.45, a = x - w, b = x + w, e = poDark(c, 0.7); poPanel(s, x, y, 2 * w, g, c, -1, o);
  // (Its cheeks stop at the hull's plate: one that ran on inside would make the tubes' layout take the hull for open air.)
  const cheeks = (z0: number, p0: number, y0: number, y1: number, p1: number, z1: number) => { s.poly([[a, y0, p0], [a, y0, z0], [a, y1, z1], [a, y1, p1]], null, e); s.poly([[b, y1, p1], [b, y1, z1], [b, y0, z0], [b, y0, p0]], null, e); };
  cheeks(o, 0, y, y + g, 0, o); poFine(s, () => { s.poly([[a, 0, -1.7], [a, y, o], [a, y, 0]], null, e); s.poly([[b, y, 0], [b, y, o], [b, 0, -1.7]], null, e); s.poly([[a, y + g, 0], [a, y + g, o], [a, h, q]], null, e); s.poly([[b, h, q], [b, y + g, o], [b, y + g, 0]], null, e); });
  poFine(s, () => { s.poly([[a, y + g, o], [b, y + g, o], [b, h, q], [a, h, q]], null, c); s.poly([[a, 0, -1.7], [b, 0, -1.7], [b, y, o], [a, y, o]], null, e); });
};
// A group of n ports, its foot's middle at (x, y).
const pdPorts = (s: Batch, x: number, y: number, n: number, c: number) => poPanel(s, x, y, 2.8 * n, 2.6, c, poTile(PO.OLD, PO_TRIM.hull), 0.06, n, 1);
// An engine's bell of radius r in the stern, its lip 1 m out, dark inside or with somebody's light in it.
const pdBell = (s: Batch, x: number, y: number, r: number, lit: boolean) => {
  const N = 8, P = (q: number, i: number, z: number) => { const g = i / N * Math.PI * 2; return [x + Math.cos(g) * q, y + Math.sin(g) * q, z]; }, c = poMix(PO_LOOK.metal, PO_LOOK.grime, 0.45);
  for (let i = 0; i < N; i++) { const j = i + 1; s.poly([P(r * 0.4, i, 0.1), P(r * 0.86, i, 1), P(r * 0.86, j, 1), P(r * 0.4, j, 0.1)], null, poDark(c, 0.4)); poFine(s, () => { s.poly([P(r * 0.86, i, 1.01), P(r, i, 1), P(r, j, 1), P(r * 0.86, j, 1.01)], null, c); s.poly([P(r, i, -1.6), P(r, j, -1.6), P(r, j, 1), P(r, i, 1)], null, poDark(c, 0.75)); }); }
  if (lit) poLit(s, "dim", () => poDisc(s, x, y, r * 0.42, poDark(PO_LOOK.glow, 0.5), -1, 0.12, 8)); else poDisc(s, x, y, r * 0.42, PO_C.dark, -1, 0.12, 8);
};
// Two lamps over an old sign w wide whose top is at y.
const pdSignLamps = (s: Batch, w: number, y: number) => poFine(s, () => { for (const k of [-0.28, 0.28]) poLit(s, "lamp", () => s.box(k * w, y + 0.25, 0.45, 1.6, 0.2, 0.3, PO_C.lamp)); });
// A hull's number in bars, h high, its foot's middle at (x, y): each figure is on a grid 4 wide and 6 high.
const PD_FIGURES: readonly (readonly (readonly number[])[])[] = [
  [[0, 0, 1, 6], [3, 0, 4, 6], [1, 5, 3, 6], [1, 0, 3, 1]], [[1.5, 0, 2.5, 6]], [[0, 5, 4, 6], [3, 3.5, 4, 5], [0, 2.5, 4, 3.5], [0, 1, 1, 2.5], [0, 0, 4, 1]], [[3, 0, 4, 6], [0, 5, 3, 6], [0.6, 2.5, 3, 3.5], [0, 0, 3, 1]], [[3, 0, 4, 6], [0, 2.4, 1, 6], [1, 2.4, 3, 3.4]],
  [[0, 5, 4, 6], [0, 3.5, 1, 5], [0, 2.5, 4, 3.5], [3, 1, 4, 2.5], [0, 0, 4, 1]], [[0, 0, 1, 6], [1, 5, 4, 6], [1, 2.5, 4, 3.5], [3, 1, 4, 2.5], [1, 0, 4, 1]], [[0, 5, 4, 6], [3, 0, 4, 5]], [[0, 0, 1, 6], [3, 0, 4, 6], [1, 5, 3, 6], [1, 2.5, 3, 3.5], [1, 0, 3, 1]], [[3, 0, 4, 6], [0, 3, 1, 6], [1, 5, 3, 6], [1, 2.5, 3, 3.5]],
];
const pdNumber = (s: Batch, x: number, y: number, h: number, n: number, c: number) => { const u = h / 6; for (const [i, d] of [Math.floor(n / 10), n % 10].entries()) for (const [a, b, e, f] of PD_FIGURES[d]) poPanel(s, x + (i * 5 - 4.5 + (a + e) / 2) * u, y + b * u, (e - a) * u, (f - b) * u, c, -1, 0.06); };

// A flat hoop that floats over the middle of a junction, PD_OVER m over the height y its traffic flies at, with lamps on it: it takes the place of signals.
const PD_OVER = 9;
const pdRing: Drawer = (R: Recipe, _g: Batch, s: Batch) => {
  const x = R.x as number, y = (R.y as number) + PD_OVER, z = R.z as number, r = (R.r as number) * 0.4, N = 8, H = poGon(N, r + 0.2, x, z), K = poGon(N, r - 0.4, x, z), c = PO_C.hullDark;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, V = (P: PoRing, k: number, h: number) => [P[k][0], y + h, P[k][1]];
    s.poly([V(H, i, -0.3), V(H, j, -0.3), V(H, j, 0.3), V(H, i, 0.3)], null, c); s.poly([V(K, j, -0.3), V(K, i, -0.3), V(K, i, 0.3), V(K, j, 0.3)], null, c); s.poly([V(H, i, 0.3), V(H, j, 0.3), V(K, j, 0.3), V(K, i, 0.3)], null, poMix(c, PO_C.steel, 0.3)); s.poly([V(H, j, -0.3), V(H, i, -0.3), V(K, i, -0.3), V(K, j, -0.3)], null, poDark(c, 0.6));
  }
  // (Every other lamp is a red one: the four ways in.)
  for (let i = 0; i < N; i++) { const g = i / N * Math.PI * 2, red = i % 2 === 0, k = red ? 0.42 : 0.28; poLit(s, "always", () => s.ico(x + Math.cos(g) * r, y, z + Math.sin(g) * r, k, red ? PO_LOOK.neonA : PO_LOOK.neonB)); }
};
export const SCIFI_DRAWS: Partial<Record<string, Drawer>> = { scifiDeck: pdDeck, scifiRing: pdRing };
