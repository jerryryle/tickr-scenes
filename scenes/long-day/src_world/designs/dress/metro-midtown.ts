// Midtown's own drawing (docs/long-day-cities.md, "Midtown"): its theatres, lamps, docks, the curtains
// and chorus lines over its streets, and its giant stage props. Every top-level name starts with "mid",
// "MID" or "Mid", since the build joins all modules in one scope.
import type { CityDress } from "../../../src/citydress.ts";
import { moverBeam } from "../../../src/citymovers.ts";
import { FACE_OF, frontRect } from "../../../src/citykit.ts";
import type { Recipe, Trim } from "../../../src/contents.ts";
import { DC, overhead, pavementObstacle } from "../../../src/decor.ts";
import { panelTile } from "../../../src/facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../../../src/facilities.ts";
import type { DockLayout } from "../../../src/facilities.ts";
import type { Batch } from "../../../src/geom.ts";
import { BLOCK, CURB_H } from "../../../src/grid.ts";
import { hash2 } from "../../../src/rng.ts";
import { GARAGE_H } from "../../../src/route.ts";
import { frontPt } from "../../../src/shapes.ts";
import type { Rect } from "../../../src/shapes.ts";
import { dressRecipes, dressSnow } from "../../../src/kit/dress.ts";
import type { MidPt, MidWall } from "../../../src/city-metro/midtown-dress.ts";
import { MID_BOARD, MID_CREAM, MID_DEEP, MID_DRAPES, MID_E, MID_GATE_Y, MID_GLOW, MID_GOLD, MID_HIP, MID_HOUSES, MID_HUB, MID_INK, MID_MQ1, MID_PIC, MID_PROP_MID, MID_RED, MID_STAR, MID_T, MID_WARM, midGlobe, midNew, midPhase, midPose1, midPose2 } from "../../../src/city-metro/midtown-dress.ts";

// ---- pictures and lettering ---------------------------------------------------------------------
const MID_ART_OF = [0, 1, 2, 0, 3, 1, 0, 2, 1, 3];   // (the windows' turns along a street)
// A prop left standing on a lawn or at a yard's edge, with its feet in a box.
function midProp(R: any, _g: Batch, s: Batch) {
  const w = midNew(s, -1.65, 0, 1, 0, 3.3);
  for (const q of [w, w.back()]) { q.fig(1.65, CURB_H + 0.3, 1, 0.06, R.v); q.slab(0.5, 2.8, CURB_H - 0.1, CURB_H + 0.4, 0.3, MID_BOARD[R.v % 3], MID_T | MID_E); }
}
// A low stage on open ground for three of the chorus (MID_DRESS.movers), its edge set with bulbs.
function midTrio(_R: any, _g: Batch, s: Batch) {
  const w = midNew(s, -3.6, 0, 1, 0, 7.2);
  for (const q of [w, w.back()]) { q.slab(0, 7.2, CURB_H - 0.1, MID_STAGE_Y, 0.6, MID_RED, MID_T | MID_E); q.bulbs(0.1, 7.1, 0.6, 0.63, 1, 0.16); }
}
function midWall(s: Batch, r: Rect, side: number): MidWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return midNew(s, ax, az, (bx - ax) / len, (bz - az) / len, len);
}
// A star lying flat, r from its middle to a point.
function midFlatStar(b: Batch, x: number, y: number, z: number, r: number, turn: number, c: number) {
  const cs = Math.cos(turn) * r, sn = Math.sin(turn) * r, P = (p: number[], i: number): MidPt => [x + p[i] * cs + p[i + 1] * sn, y, z + p[i] * sn - p[i + 1] * cs];
  for (const p of MID_STAR) b.tri(...P(p, 0), ...P(p, 2), ...P(p, 4), c, [0, 1, 0]);
}
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function midSpans(u0: number, u1: number, cuts: number[][]) {
  const out: [number, number][] = [];
  let a = u0;
  for (const [m, h] of [...cuts].sort((p, q) => p[0] - q[0])) { if (m + h <= a || m - h >= u1) continue; if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  if (u1 - a > 0.4) out.push([a, u1]);
  return out;
}
const midClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);
// What a building of shows has on its street front (tools/streetshows.ts lists one for each). The front runs along the frame's x with the street
// at -z. `kind`: 0 a playhouse and 2 a tower over a theatre have art in every other window of the ground floor, clear of the doors, a marquee and an
// upright sign, and the tower's has a screen over them. 1 is an old house let as a wall for signs.
const midShowWall = (s: Batch, w: number) => midNew(s, w / 2, 0, -1, 0, w);
function midShow(R: any, _g: Batch, s: Batch) {
  const L = R.w, w = midShowWall(s, L), v = R.v, h = v * 7 % 60, top = CURB_H + R.top, y = CURB_H + MID_MQ1 + 0.95;
  if (R.kind === 1) {
    const hh = top - y;
    if (v % 3 === 0 && L > 7.4) w.board(L / 2, Math.min(L * 0.4 - 0.3, hh * 0.84), y + Math.max(0, hh - L * 0.476) * 0.6, y + Math.max(0, hh - L * 0.476) * 0.6 + Math.min(hh, (L * 0.8 - 0.6) / 1.68), [0, 0, 256, 152], panelTile("metro-midtown", "video", v % 4));
    else if (v % 3 === 1 || L < 8.5) { const k = Math.min(hh, L * 1.3); w.board(L / 2, k * 0.28, y, y + k, MID_PIC.poster[v % 6]); }
    else { const k = Math.min(hh, L * 0.66); for (const e of [-1, 1]) w.board(L / 2 + e * k * 0.36, k * 0.28, y, y + k, MID_PIC.poster[(v + e + 6) % 6]); }
    return;
  }
  const doors: number[][] = [], posts = ((R.b ?? []) as number[]).map((u) => [u, 0.35]); for (let i = 0; i < R.d.length; i += 2) doors.push([R.d[i], R.d[i + 1]]);
  const n = Math.max(1, Math.round(L / (R.kind ? 5 : 3.4))), b = L / n, z = Math.min(1.3, b * 0.35), long = L > 15 && h % 3 ? 6.2 : L, mid = doors[0][0];
  for (const [a, e] of midSpans(0, L, doors.map(([u, q]) => [u, q + 0.35]))) w.slab(a, e, CURB_H, CURB_H + 0.5, 0.08, MID_INK, MID_T);
  for (let i = h % 2, j = 0; i < n; i += 2) { const u = (i + 0.45) * b; if (midClear(u, z * 1.1 + 0.25, doors)) { w.art(u, CURB_H + 0.62, z, MID_ART_OF[(h + j) % 10], v + h + j, 0.06); j++; } }
  w.marquee(midSpans(Math.max(0.25, mid - long), Math.min(L - 0.25, mid + long), posts), v, R.t);
  if (R.sign !== undefined) w.upright(R.sign, CURB_H + MID_MQ1 + 0.5, Math.min(top - 0.8, CURB_H + 15), v + h);
  if (R.kind === 2) { const hh = Math.min(6.6, top - y - 0.8); if (hh > 2 && hh * 1.68 < L - 5) w.board(L / 2, hh * 0.84, y, y + hh, [0, 0, 256, 152], panelTile("metro-midtown", "video", (v + h) % 4)); }
}

// ---- docks and garages --------------------------------------------------------------------------
const MID_CRATES = ["SCENERY", "COSTUMES", "PROPS", "LIGHTS", "STAGE DOOR", "ORCHESTRA"];
// A dock where the theatres' stores come in: a curtain on one of its doors, and a word on a band over them.
function midDock(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W = frontRect(side, L.a0, L.a1, L.wall, 39.5), w = midWall(s, W, FACE_OF[side]);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  // (The door is one no truck stands before, unless docksite.ts buildDockSite leaves that part open, by this same number.)
  const n = L.bays.length, spare = (used[0] + 3) % n, i = used.includes(spare) || hash2(Math.floor(L.look * 1e6), spare, 0x77, 0) < 0.18 ? used[0] : spare;
  // (A used door's star lies under the dark that covers the door from the floor up as it rises, 14 cm out: dockfx.ts.)
  const u = U(L.bays[i]), o = i === used[0] ? 0.115 : 0.122, y0 = P + 0.06, yt = P + H - 0.12;
  w.folds(u - dw + 0.04, u + dw - 0.04, y0, yt, o, v + i, 0.42); w.star(u, (y0 + yt) / 2, Math.min(dw, H / 2) * 0.62, o + 0.02);
  const S = L.deep ? dockSign(L, DC.fac) : null, y1 = P + H + 1.15, spans = midSpans(0.1, w.len - 0.1, S ? [[U(S.a), 5.3]] : []);
  if (t.top <= y1 + 1.6 || !spans.length) return;
  for (const [a, b] of spans) w.q(a, b, y1, y1 + 1.5, 0.09, MID_BOARD[v % 3]);
  const [a, b] = spans.reduce((p, q) => (q[1] - q[0] > p[1] - p[0] ? q : p)), word = MID_CRATES[v % 6], h = Math.min(0.85, (b - a - 0.8) / word.length / 0.74);
  if (h > 0.4) w.word(word, (a + b) / 2, y1 + 0.75 - h / 2, h, 0.13, MID_CREAM);
}
// A garage's stair tower has a poster either side of its door and a prop on top.
function midGarage(R: any, _g: Batch, s: Batch, rnd: () => number) {
  const H = GARAGE_H, v = Math.floor(rnd() * 60), w = midWall(s, frontRect(R.side, 29.5, 35.5, 40.2, 41.97), FACE_OF[R.side]);
  for (const u of [1.25, 4.75]) w.poster(u, H + 0.35, 2.5, v + u, 0.06);
  w.crest(3, H + 3.6, v);
}

// ---- streets ------------------------------------------------------------------------------------
function midByTheatre(x: number, z: number) {
  const plan = DC.plan;
  if (!plan?.contents) return false;
  let l = MID_HOUSES.get(plan);
  if (!l) MID_HOUSES.set(plan, l = dressRecipes(plan, "midShow").filter((r) => r.kind !== 1).map((r) => { const [ox, oz, a] = r.at!, h = (r.w as number) / 2, c = Math.abs(Math.cos(a)) * h, q = Math.abs(Math.sin(a)) * h; return [ox - c, oz - q, ox + c, oz + q]; }));
  return l.some(([x0, z0, x1, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < 7);
}
function midLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  pavementObstacle(x, z, 0.23);
  const d = Math.hypot(hx - x, hz - z) || 1, nx = (hx - x) / d, nz = (hz - z) / d, i = Math.floor(hash2(Math.round(x * 7), Math.round(z * 7), 0, 0x91) * 6);
  s.tubeSeg(x, CURB_H + 0.35, z, 0.23, 0.7, MID_GOLD, 5); s.tubeSeg(x, 3.5, z, 0.1, 6.3, 0x24202a, 4);
  s.aux.set(0, 0, MID_WARM); midGlobe(s, x, 6.95, z, 0.42); for (const k of [-1, 1]) midGlobe(s, x - nz * k * 0.75, 6.2, z + nx * k * 0.75, 0.34); s.aux.set(0, 0, -1);
  s.tubeSeg(x, 6, z, 0.05, 1.7, 0x24202a, 3, Math.abs(nx) > 0.7 ? Math.PI / 2 : 0, Math.abs(nx) > 0.7 ? 0 : Math.PI / 2);
  if (midByTheatre(DC.cx * BLOCK + x, DC.cz * BLOCK + z)) for (const k of [-1, 1]) midNew(s, x, z, -nz * k, nx * k, 1).pic(-0.74, 0.74, 3.5, 5.9, 0.1, MID_PIC.poster[(i + k + 1) % 6]);
}
// A star laid in the middle of a junction, inside the crossings and clear of every painted line.
function midStar(R: any, g: Batch) {
  const c = [0x54283a, 0x3a2c52, 0x23443f][R.v % 3], P = (i: number): MidPt => [MID_HUB[i % 24] * 4.3, 0.022, MID_HUB[i % 24 + 1] * 4.3];
  for (let i = 0; i < 24; i += 2) g.tri(0, 0.022, 0, ...P(i), ...P(i + 2), c);
  midFlatStar(g, 0, 0.044, 0, 4, 0, 0xd9a42e);
}
// A red carpet from a door to the kerb, with gold edges. (None under snow.)
function midCarpet(R: any, g: Batch) {
  if (dressSnow()) return;
  const w = R.w, len = R.len, y = CURB_H + 0.057, at = (x0: number, x1: number, h: number, c: number) => g.quad([x0, h, 0], [x1, h, 0], [x1, h, -len], [x0, h, -len], c, -1);
  at(-w / 2, w / 2, y, 0xc01f28); for (const k of [-1, 1]) at(k * (w / 2 - 0.12) - 0.06, k * (w / 2 - 0.12) + 0.06, y + 0.022, MID_GOLD);
}

// ---- over the streets ---------------------------------------------------------------------------
const MID_SHOUT = ["DOORS OPEN", "TONIGHT", "HATS OFF", "HOORAY", "CURTAIN UP"];
// What stands on the pavements under a gate: a column's foot each side, with a poster on each face.
function midGate(R: any, _g: Batch, s: Batch) {
  const half = R.half, v = R.v;
  for (const z of [-half, half]) {
    pavementObstacle(0, z, 0.75);
    s.box(0, 0.45, z, 1.5, 0.9, 1.5, MID_GOLD); s.box(0, 2.15, z, 1.28, 2.5, 1.28, MID_DRAPES[v % 3][1]); s.box(0, 3.57, z, 1.44, 0.35, 1.44, MID_GOLD);
    for (let i = 0; i < 4; i++) midWall(s, { x0: -0.64, x1: 0.64, z0: z - 0.64, z1: z + 0.64 }, i).pic(0.04, 1.24, 1.1, 3.3, 0.03, MID_PIC.poster[(v + i) % 6]);
  }
  overhead(-1.2, 0.8 - half, 1.2, half - 0.8);
}
// The rest of it, over the roofs, is a landmark, which no tile holds: a tile with a piece 20 m up would be drawn
// behind every roof between. It faces along the street both ways; `lit` draws only what shines, a little proud.
// Kind 0 is a theatre's curtain, 1 the boards the chorus kicks on, and 2 a prop some 19 m tall.
function midOver(b: Batch, R: any, lit: boolean) {
  const half = R.half, v = R.v, kind = R.kind, Y = MID_GATE_Y, L = half * 2, c = MID_DRAPES[v % 3], e = lit ? 0.08 : 0, o = (kind ? 1.12 : 0.5) + e;
  if (!lit) { for (const z of [-half, half]) b.box(0, Y / 2 + 1.87, z, 0.9, Y - 3.74, 0.9, 0x2b2430); b.box(0, kind ? Y + 0.6 : Y + 5.9, 0, kind ? 2.2 : 0.9, kind ? 1.2 : 2.3, L + 3.8, kind ? MID_DEEP : MID_INK); }
  for (const k of [-1, 1]) {
    const w = midNew(b, 0, k * half, 0, -k, L);
    for (const h of kind ? [0.85] : [4.8, 6.8]) w.q(-1.85, L + 1.85, Y + h, Y + h + 0.3, o, MID_GOLD);
    if (kind === 2) w.fig(half, Y + 1.2, 5.5, 0.4 + e * 2, v, -1);
    if (kind) { if (lit) for (let i = 0; i < 9; i++) w.q((i + 0.22) * L / 9, (i + 0.78) * L / 9, Y + 0.2, Y + 0.7, 1.2, 0xffe9a8); continue; }
    // (The valance hangs in scallops, and its tails over the pavements, 1.9 m out from each post.)
    for (let i = -2; i < 10; i++) {
      const tail = i < 0 || i > 7, q = tail ? 0.95 : L / 8, u = i > 7 ? L + (i - 8) * q : i * q, lo = tail ? 7.5 + (i % 2) : Y + 1.5;
      w.q(u, u + q, lo, Y + 4.8, 0.3 + e, c[i & 1]); w.shape(u + q / 2, lo, q / 2, 0.3 + e, [-1, 0, -0.6, -1, 0, -1.5, 0.6, -1, 1, 0], i & 1 ? MID_GOLD : c[0], -1);
    }
    w.word(MID_SHOUT[v % 5], half, Y + 5.35, 1.25, o, MID_CREAM, -1);
  }
}

// ---- the chorus line ----------------------------------------------------------------------------
// A dancer about 5 m tall in a top hat and tails, facing along x, her kicking leg a copy of its own. Both are
// solid, since the truck drives past them and stops beside them. Her hips are MID_HIP either side of her middle.
const MID_CHORUS_STEP = 3.2, MID_STAGE_Y = 0.9;
const midBoxes = (b: Batch, l: number[][]) => { b.aux.set(0, 0, -6); for (const [x, y, w, h, d, c, z = 0] of l) b.box(x, y, z, d, h, w, c); };   // (x ahead, y, wide, high, deep, colour, along the line)
const midDancer = (b: Batch) => midBoxes(b, [
  [0, 1.2, 0.34, 2.4, 0.36, 0xffc9a0, MID_HIP], [0.05, 0.24, 0.46, 0.48, 0.5, MID_RED, MID_HIP], [0, 3.05, 0.92, 1.7, 0.6, MID_RED], [0, 3.62, 2.7, 0.26, 0.24, MID_GOLD],
  [0, 4.28, 0.72, 0.78, 0.66, 0xffc9a0], [0, 4.7, 1.24, 0.14, 1.1, MID_GOLD], [0, 5.08, 0.76, 0.66, 0.7, MID_GOLD],
  ...[-0.17, 0.17].map((z) => [0.33, 4.42, 0.13, 0.17, 0.06, MID_INK, z]), [0.33, 4.1, 0.34, 0.1, 0.06, MID_RED],   // (her eyes and mouth)
]);
const midLeg = (b: Batch) => midBoxes(b, [[0.34, -1, 0.34, 2, 0.34, 0xffc9a0], [0.4, -2.15, 0.46, 0.5, 0.46, MID_RED]]);   // (it hangs from its hip at the origin and swings about x, ahead of the next one's arm)

// ---- the searchlights ---------------------------------------------------------------------------
// A searchlight's drum about its middle, its lens up +y.
function midDrum(b: Batch) {
  b.cyl(0, 0, 0, 1.1, 1.9, 0x3a3640, 10); b.cyl(0, 0.95, 0, 1.25, 0.3, MID_GOLD, 10);
  b.aux.set(0, 0, MID_GLOW); b.cyl(0, 1.1, 0, 1, 0.1, 0xfff4d8, 10); b.aux.set(0, 0, -1);
}
export const MID_DRESS: CityDress = {
  draws: { midShow, midStar, midCarpet, midGate, midProp, midTrio, midGarage, midSpot: () => {} },
  trim: { dock: midDock },
  lamp: midLamp,
  markReach: 1400,
  marks: (plan) => dressRecipes(plan, "midGate").map((r, i) => ({ name: `${["curtain", "chorus", "prop"][r.kind as number]} ${r.v} ${i}`, at: r.at!, draw: (b) => midOver(b, r, false), lights: (b) => midOver(b, r, true), ...(r.kind === 2 ? { spot: { y0: MID_GATE_Y + 1.1, mid: MID_PROP_MID, phase: midPhase(r.at![0], r.at![1]) } } : {}) })),
  movers: (plan) => {
    const G = dressRecipes(plan, "midGate"), line = (r: Recipe, n: number, turn: number, y: number, size: number) => Array.from({ length: n }, (_, j) => {
      const [x, z, a] = r.at!, rot = a + turn, u = (j - (n - 1) / 2) * MID_CHORUS_STEP * size; return { j, x: x + Math.sin(rot) * u, z: z + Math.cos(rot) * u, yaw: rot, y, size };
    });
    const C = [...G.filter((r) => r.kind === 1).flatMap((r) => line(r, 5, 0, MID_GATE_Y + 1.6, 1)), ...dressRecipes(plan, "midTrio").flatMap((r) => line(r, 3, Math.PI / 2, MID_STAGE_Y, 0.75))];
    const L = dressRecipes(plan, "midSpot");
    // (The line bobs together, and the kick runs along it.)
    return [
      ...[midDancer, midLeg].map((draw, leg) => ({ n: C.length, reach: 200, draw, pose: midPose1(C, leg) })),
      // The searchlights on the roofs, which follow their spots over the giant props.
      { n: L.length, reach: 300, draw: midDrum, pose: midPose2(L) },
      { n: L.length, reach: 500, beam: true, draw: (b) => moverBeam(b, 95, 0.8, 11, 0xfff0d0), pose: midPose2(L) },
    ];
  },
  // A low skyline of dark roofs with a few windows lit, all the way round.
  backdrop(b, B) {
    B.fog(); B.ridge(14, 26, 0x4a3f68, B.R + 250);
    for (let i = 0; i < 64; i++) {
      const a = (i + B.rnd() * 0.6) / 64 * Math.PI * 2, [x, z] = B.at(a, B.R + 60 + B.rnd() * 120), h = 24 + B.rnd() * 34, w = 34 + B.rnd() * 34, cs = Math.cos(a), sn = Math.sin(a);
      b.box(x, h / 2, z, w * 0.6, h, w, B.haze([0x6a3440, 0x4a3f68, 0x3f5560, 0x7a4a38][i % 4], 0.35), -a);
      for (let k = 0; k < 4; k++) { const u = (B.rnd() - 0.5) * w * 0.7, y = 6 + B.rnd() * (h - 14), e = w * 0.3 + 1, P = (q: number, v: number): MidPt => [x - cs * e - sn * q, v, z - sn * e + cs * q]; B.glow.fade(P(u - 3, y), P(u + 3, y), P(u + 3, y + 4), P(u - 3, y + 4), 0xa8742c, 0xa8742c); }
    }
  },
};
