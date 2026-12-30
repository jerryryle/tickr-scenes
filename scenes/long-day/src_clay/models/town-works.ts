import type { V2, V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, block, circle, facing, hoop, lathe, loft, outline, puck, rect, slab, smooth, tube, turnX, turnY, turnZ, type Outline, type Shape } from "../tool/shapes";
import { door, shop, spot, spread, TURN, wall, win, type Side } from "./kit";
import { C } from "./palette";

// The rest of the works: the Presses mould, mill, cut and store, and Brownend uses what is left.

/** Adds what `draw` makes after moving it as a whole. */
function onto(m: Model, move: (s: Shape) => Shape, draw: (t: Model) => void): void {
  const t = new Model(m.tag, m.budget, m.seed);
  draw(t);
  for (const p of t.pieces) { const s = move(p.s); m.pieces.push({ ...p, s, b: s.b, against: p.against && move(p.against) }); }
}
/** A wide door that rolls up: a fat frame and a stack of flat coils. */
function dock(m: Model, u: number, out: number, w: number, h: number, color: number, frame: number, n = 5): void {
  const put = spot(0, u, h / 2, out), flat = (g: number) => rect(w + g * 2, h + g * 2, 0.06, { bend: [1, 0] }), s = h / n;
  m.add(put(facing(loft(flat(0.11), [[0, -0.2], [0, 0.07], [0.04, 0.12]], { bottom: false, far: [[0, -0.2], [0, 0.1]] }))), frame, { lumps: 0.4 });
  m.add(put(facing(loft(flat(0), [[0, 0.05], [0, 0.14]], { bottom: false }))), color, { lumps: 0.2 });
  for (let i = 0; i < n; i++) m.add(put(tube([[0.05 - w / 2, (i + 0.5) * s - h / 2, 0.12], [w / 2 - 0.05, (i + 0.5) * s - h / 2, 0.12]], s * 0.46, s * 0.46, { sides: [6, 4] })), color, { only: "near", lumps: 0.3 });
}
/** Lays what stands on the origin along x, its middle at the place. */
const lying = (s: Shape, x: number, y: number, z: number): Shape => at(turnZ(s, -Math.PI / 2), x, y, z);

function pinWorks(): Model {
  const m = new Model("building", [2500, 500], 360), w = 3.36, h = 1.45, d = 1.86, f = d / 2, clay = C.clay, y = h + 0.62, z = -0.12;
  m.add(wall(w, h, d, 0.2, [0.3, 0.8, 1.2], [4, 2]), clay, { lumps: 1.4 });
  // Two fat cheeks hold the pin off the roof.
  for (const s of [-1, 1]) m.add(at(turnY(facing(loft(outline([[0.76, -0.3], [0.66, 0.2], [0.42, 0.62], [-0.42, 0.62], [-0.66, 0.2], [-0.76, -0.3]], 0.12), [[0.05, -0.14], [0, -0.08], [0, 0.08], [0.05, 0.14]], { far: [[0, -0.14], [0, 0.14]] })), Math.PI / 2), s * 1.4, h, z), C.biscuit, { lumps: 0.6 });
  m.add(lying(lathe([[0.54, -1.26], [0.62, -1.16], [0.64, -0.6], [0.62, 0], [0.64, 0.6], [0.62, 1.16], [0.54, 1.26]], { n: [16, 10], far: [[0.62, -1.26], [0.62, 1.26]] }), 0, y, z), C.crust, { lumps: 0.6 });
  for (const s of [-1, 1]) {
    m.add(lying(lathe([[0.3, -0.1], [0.3, 0.1]], { n: [12, 8] }), s * 1.52, y, z), C.crust, { lumps: 0.3 });
    m.add(at(turnZ(lathe([[0.15, 0], [0.16, 0.12], [0.24, 0.26], [0.23, 0.44], [0.12, 0.54]], { n: [10, 6], far: [[0.16, 0], [0.24, 0.26], [0.23, 0.44], [0.12, 0.54]], bottom: false }), -s * Math.PI / 2), s * 1.525, y, z), C.cobalt, { lumps: 0.3 });
  }
  // The sheet that it is rolling comes out from under it, hangs over the front and curls at the hem.
  m.add(block(0, h + 0.06, 0.48, 2.4, 0.15, 1.2, 0.05), C.sky, { lumps: 0.6 }).add(block(0, h - 0.06, f + 0.16, 2.4, 0.36, 0.13, 0.05), C.sky, { lumps: 0.4 });
  m.add(tube([[-1.22, 1.2, f + 0.2], [-0.4, 1.16, f + 0.21], [0.4, 1.2, f + 0.21], [1.22, 1.16, f + 0.2]], 0.13, 0.13, { sides: [7, 4], every: 3 }), C.sky, { lumps: 0.4 });
  door(m, 0.42, f, C.mustard, { wall: clay });
  dock(m, -0.75, f, 1.1, 0.9, C.cobalt, C.cream);
  win(m, "front", 1.2, 0.58, f, { w: 0.46, h: 0.42, pane: C.lamp, wall: clay });
  for (const s of ["left", "right"] as const) for (const u of [-0.4, 0.4]) win(m, s, u, 0.8, w / 2, { wall: clay });
  for (const x of [-1.05, 1.05]) win(m, "back", x, 0.8, f, { wall: clay }); door(m, 0, f, C.cobalt, { side: "back", arch: false, wall: clay });
  m.warp = hand(2.7, { belly: 0.03, lean: [0.05, 0], seed: 361, wander: 0.1 });
  m.body = [3.25, 1.4, 1.7];
  return m;
}

function pressRow(): Model {
  const m = new Model("building", [3000, 700], 363), h = 1.32, d = 1.52, f = d / 2, clay = C.cream, us = [-0.5, -1.5, 0.5, 1.5];
  const hump = (g: number): Outline => outline([[0.5, -0.1], [0.5, h + g], [0.36 + g * 0.6, h + 0.42 + g], [0.14, h + 0.62 + g], [-0.14, h + 0.62 + g], [-0.36 - g * 0.6, h + 0.42 + g], [-0.5, h + g], [-0.5, -0.1]], 0.07);
  // Every house came out of the one mould, so all four are the same to the last dent. The second one's door is the first made, and is the one recorded.
  for (const u of us) {
    m.add(at(facing(loft(hump(0), [[0.03, -f], [0, 0.04 - f], [0, 0], [0, f - 0.04], [0.03, f]], { far: [[0, -f], [0, f]] })), u, 0, 0), clay, { lumps: 0 });
    m.add(at(facing(loft({ ...hump(0.1), ring: (inset, far) => hump(0.1).ring(inset, far).map(([x, y]): V2 => [x, Math.max(y, h - 0.02)]) }, [[0.02, 0.1 - f], [0, 0.14 - f], [0, f - 0.14], [0.02, f - 0.1]], { far: [[0, 0.1 - f], [0, f - 0.1]] })), u, 0, 0), C.clay, { lumps: 0 });
    door(m, u - 0.17, f, C.tomato, { w: 0.4, frame: C.biscuit, wall: clay });
    // The letterbox hangs with its round top at the bottom, and its flag points at the ground.
    m.add(at(facing(loft(outline([[0.105, 0.16], [-0.105, 0.16], [-0.105, -0.06], [-0.05, -0.17], [0.05, -0.17], [0.105, -0.06]], 0.02), [[0, 0], [0, 0.13], [0.02, 0.16]], { bottom: false, far: [[0, 0], [0, 0.15]] })), u + 0.27, 0.62, f), C.cobalt, { lumps: 0 });
    m.add(block(u + 0.27, 0.56, f + 0.16, 0.15, 0.045, 0.03, 0.01), C.cream, { only: "near", lumps: 0 }).add(block(u + 0.27, 0.42, f + 0.08, 0.07, 0.14, 0.05, 0.012), C.mustard, { lumps: 0, only: "near" });
    winPressed(m, 0, u, 1.36, f, u === -0.5 || u === 1.5 ? C.lamp : C.pane); winPressed(m, Math.PI, -u, 1.2, f, u === 0.5 ? C.lamp : C.pane);
    m.add(at(lathe([[0.13, 0], [0.12, 0.3], [0.17, 0.34], [0.17, 0.44], [0.12, 0.46]], { n: [8, 4], bottom: false, far: [[0.13, 0], [0.15, 0.46]] }), u + 0.02, h + 0.58, -0.3), C.biscuit, { lumps: 0.3 });
  }
  // The seams run up the front, over the valleys of the roof and down the back.
  for (const x of [-1, 0, 1]) m.add(at(slab(0.17, h + 0.32, d + 0.2, 0.06, { edge: 0.06, bottom: false, rows: [0.5], bend: [1, 0] }), x, -0.1, 0), C.mustard, { lumps: 0.5 });
  // The two halves of the mould met at the ends of the row, and left a seam there too.
  for (const s of [-1, 1]) m.add(at(slab(0.16, h + 0.3, 0.17, 0.06, { edge: 0.06, bottom: false, bend: [1, 0] }), s * 1.985, -0.1, 0), C.mustard, { lumps: 0.5 });
  win(m, "left", 0.4, 0.9, 1.97, { frame: C.biscuit, w: 0.34, sill: false }); win(m, "right", -0.4, 0.9, 1.97, { frame: C.biscuit, w: 0.34, sill: false });
  m.warp = hand(2.4, { lean: [0.02, 0], seed: 364, wander: 0.08 });
  m.body = [3.8, 1.3, 1.4];
  return m;
}
/** A window as the mould makes it: every one is the same, with nothing left to the hand. */
function winPressed(m: Model, turn: number, u: number, y: number, out: number, pane: number): void {
  const put = spot(turn, u, y, out), glow = pane === C.lamp, o = (g: number) => rect(0.34 + g * 2, 0.4 + g * 2, 0.07, { bend: [1, 0] });
  m.add(put(facing(loft(o(0.08), [[0, -0.1], [0.012, 0.085], [0.065, 0.075], [0.08, 0.02]], { hollow: "open", far: [[0, -0.1], [0, 0.08], [0.08, 0.08]] }))), C.biscuit, { lumps: 0 });
  m.add(put(facing(loft(o(0.01), [[0, 0.035]], { bottom: false }))), pane, { glow, lumps: 0 });
  m.add(put(block(0, -0.29, 0.08, 0.6, 0.11, 0.15, 0.03)), C.biscuit, { only: "near", lumps: 0 });
}

/** The three biscuit cutters, each about R from its middle to its edge. */
const star = (R: number): V2[] => Array.from({ length: 10 }, (_, i): V2 => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = R * (i % 2 ? 0.55 : 1.08); return [Math.cos(a) * r, Math.sin(a) * r]; });
const heart = (R: number): V2[] => ([[0, 0.5], [-0.28, 0.86], [-0.68, 0.86], [-0.98, 0.5], [-0.92, 0.05], [-0.5, -0.5], [0, -0.98], [0.5, -0.5], [0.92, 0.05], [0.98, 0.5], [0.68, 0.86], [0.28, 0.86]] as V2[]).map(([x, y]): V2 => [x * R, y * R]);
const flower = (R: number): V2[] => Array.from({ length: 15 }, (_, i): V2 => { const a = Math.PI / 2 + ((Math.floor(i / 3) + [-0.27, 0.27, 0.5][i % 3]) / 5) * Math.PI * 2, r = R * (i % 3 === 2 ? 0.58 : 1.03); return [Math.cos(a) * r, Math.sin(a) * r]; });

/** An outline whose insets make the whole shape smaller, so that its thin points keep their place. */
const sized = (pts: (R: number) => V2[], R: number): Outline => ({ ...outline(pts(R), 0.07), ring: (inset, far) => outline(pts(R - inset), 0.07).ring(0, far) });

function cutterDepot(): Model {
  const m = new Model("building", [2500, 500], 366), w = 3.9, h = 1.62, d = 1.92, f = 0.92, clay = C.biscuit;
  m.add(at(slab(w, h + 0.1, d, 0.13, { bottom: false, edge: 0.14, rows: [0.4, 0.9, 1.4], cuts: [5, 2], bend: [2, 0] }), 0, -0.1, f - d / 2), clay, { lumps: 1.2 });
  m.add(at(hoop(w + 0.04, d + 0.04, h, 0.13, 0.13), 0, 0, f - d / 2), C.clay);
  door(m, -1.62, f, C.tomato, { wall: clay });
  dock(m, -0.9, f, 0.68, 0.94, C.mustard, C.cream);
  // Each hole keeps the cutter's own edge round it. Two have the light on inside, and one is shut.
  const cut = (x: number, y: number, pts: (R: number) => V2[], R: number, tin: number, leaf: number, glow: boolean) => {
    const o = sized((r) => pts(r).map(([a, b]): V2 => [a, b * 1.22]), R);
    m.add(at(facing(loft(o, [[0, -0.1], [0, 0.14], [0.08, 0.17], [0.1, 0.05]], { hollow: "open" })), x, y, f), tin, { lumps: 0, only: "near" }).add(at(facing(loft(o, [[0, -0.1], [0, 0.15]], { bottom: false })), x, y, f), tin, { lumps: 0, only: "far" });
    m.add(at(facing(loft(o, [[0.09, 0.06]], { bottom: false, top: 0.08 })), x, y, f), leaf, { glow, lumps: 0, only: "near" }).add(at(facing(loft(o, [[0.1, 0.16]], { bottom: false })), x, y, f), leaf, { glow, lumps: 0, only: "far" });
  };
  cut(-0.08, 0.64, star, 0.44, C.cobalt, C.lamp, true); cut(0.72, 0.7, heart, 0.42, C.pink, C.tomato, false); cut(1.48, 0.68, flower, 0.4, C.violet, C.lamp, true);
  m.add(block(0.7, 0.08, f + 0.13, 2.32, 0.24, 0.36, 0.06), C.cream, { lumps: 0.5 });
  // What was cut out of the wall was too good to waste, so it was iced and stood on the roof.
  const biscuit = (x: number, pts: (R: number) => V2[], R: number, ice: number, lean: number) => {
    const y = h + R * 0.92, move = (s: Shape) => at(turnZ(s, lean), x, y, f - 0.42);
    m.add(move(facing(loft(outline(pts(R), 0.09), [[0.04, -0.13], [0, -0.08], [0, 0.08], [0.04, 0.13]], { far: [[0, -0.13], [0, 0.13]] }))), C.bread, { lumps: 0.3 });
    m.add(move(facing(loft(outline(pts(R * 0.8), 0.07), [[0, 0.1], [0.03, 0.18]], { bottom: false, far: [[0, 0.16]] }))), ice, { lumps: 0 });
  };
  biscuit(-0.98, star, 0.62, C.butter, 0.1); biscuit(0.26, heart, 0.62, C.pink, -0.06); biscuit(1.42, flower, 0.58, C.white, 0.05);
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.9, w / 2, { wall: clay, sill: false });
  for (const x of [-1.2, 1.2]) win(m, "back", x, 0.9, d - f, {}); door(m, 0, d - f, C.cobalt, { side: "back", arch: false, wall: clay });
  m.warp = hand(2.8, { belly: 0.03, lean: [0.03, 0], seed: 367, wander: 0.08 });
  m.body = [3.7, 1.5, 1.6];
  return m;
}

function slipTanks(): Model {
  const m = new Model("building", [3000, 700], 369), R = 0.62;
  const tank = (x: number, h: number, clay: number, slip: number, seed: number) => {
    const roll = m.dice(seed), side = (y: number) => R * (0.96 + 0.07 * Math.sin((Math.PI * y) / h));
    m.add(at(lathe([[side(0), -0.1], [side(0.35), 0.35], [side(h * 0.5), h * 0.5], [side(h * 0.8), h * 0.8], [side(h), h]], { n: [16, 8], bottom: false, far: [[side(0), -0.1], [side(h * 0.5) + 0.02, h * 0.5], [side(h), h]] }), x, 0, 0), clay, { lumps: 0.8 });
    // The slip came over the top, and stopped in fat drops.
    m.add(at(lathe([[side(h) - 0.02, h - 0.12], [side(h) + 0.08, h - 0.06], [side(h) + 0.07, h + 0.08], [0.46, h + 0.24], [0.2, h + 0.31]], { n: [16, 8], bottom: false, far: [[side(h) + 0.08, h - 0.1], [side(h) + 0.08, h + 0.08], [0.2, h + 0.31]] }), x, 0, 0), slip, { lumps: 0.6 });
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 + roll() * 0.3) / n) * Math.PI * 2, low = h * (0.72 - (i % 2 ? 0.42 : 0.12) * (0.6 + roll() * 0.6)), path = [h + 0.02, (h + low) / 2, low].map((y): V3 => { const r = side(y) - 0.01; return [x + Math.sin(a) * r, y, Math.cos(a) * r]; });
      if (Math.abs(x + Math.sin(a) * R) < 1.2 && Math.abs(Math.cos(a)) < 0.3) continue;   // (it would run down inside the next tank)
      m.add(tube([path[0], path[1], path[2]], 0.19, (t) => (t < 0.7 ? 0.19 - 0.12 * t : 0.13), { sides: [7, 3], every: 2 }), slip, { lumps: 0.3 });
      m.add(ball(...path[2], 0.15, 0.19, 0.13, [7, 4]), slip, { lumps: 0, only: "near" });
    }
    m.add(at(lathe([[0.19, -0.1], [0.19, 0.05], [0.14, 0.1]], { n: [9, 4], bottom: false, far: [[0.2, -0.1], [0.18, 0.09]] }), x, h + 0.34, 0), C.mustard, { lumps: 0.3, only: "near" });
  };
  tank(-1.14, 2.05, C.clay, C.cream, 1); tank(0, 2.5, C.cream, C.tomato, 2); tank(1.14, 2.2, C.biscuit, C.cobalt, 3);
  // The office stands against the last tank, under a roof like a folded cloth.
  const x = 0.96, w = 1.4, h = 1.12, f = 1.08, d = 0.95, clay = C.clay;
  m.add(at(wall(w, h, d, 0.14, [0.3, 0.75], [2, 1]), x, 0, f - d / 2), clay, { lumps: 1 });
  m.add(at(turnX(slab(w + 0.2, 0.17, d + 0.2, 0.1, { edge: 0.06, cuts: [2, 1] }), 0.14), x, h + 0.02, f - d / 2 + 0.03), C.sky, { lumps: 0.8 });
  door(m, x - 0.36, f, C.mustard, { wall: clay }); win(m, "front", x + 0.28, 0.6, f, { w: 0.36, h: 0.42, pane: C.lamp, wall: clay });
  win(m, "right", -f + d / 2, 0.62, x + w / 2, { w: 0.34, h: 0.4, wall: clay });
  // A valve stands by the pavement, on the pipe that the barges pump into.
  m.add(tube(smooth([[-1.75, 0.2, 0.86], [-1.2, 0.22, 0.88], [-0.5, 0.2, 0.86], [-0.08, 0.2, 0.8], [0.1, 0.22, 0.5]], 2), 0.12, 0.12, { sides: [7, 3], every: 4 }), C.pink, { lumps: 0.4 });
  for (const v of [-1.5, -0.6]) m.add(at(facing(lathe([[0.16, -0.05], [0.19, -0.02], [0.19, 0.02], [0.16, 0.05]], { n: [10, 5], far: [[0.19, -0.05], [0.19, 0.05]] })), v, 0.42, 0.88), C.tomato, { lumps: 0.2 }).add(tube([[v, 0.2, 0.86], [v, 0.42, 0.86]], 0.06, 0.06, { sides: [5, 3] }), C.cream, { lumps: 0, only: "near" });
  for (const [t, y] of [[-0.05, 1.0]] as const) onto(m, (s) => at(s, t, 0, 0), (k) => { win(k, "back", 0, y, R + 0.02, { w: 0.34, h: 0.36, arch: true, sill: false }); });
  m.warp = hand(2.8, { belly: 0, lean: [-0.05, 0], seed: 370, wander: 0.1 });
  m.body = [3.3, 1.9, 0.3];
  return m;
}

/** Flat flecks of other clay pressed on a wall, at places along it and up it. */
function flecks(m: Model, side: Side, out: number, spots: V2[]): void {
  const hues = [C.tomato, C.mustard, C.sky, C.pink, C.cream, C.cobalt, C.orange, C.lilac];
  for (const [u, y] of spots) {
    const roll = m.dice(u, y, TURN[side]), r = 0.1 + roll() * 0.05;
    m.add(spot(TURN[side], u, y, out, roll() * 3)(facing(loft(circle(r, 6, 4), [[0, -0.08], [r * 0.35, 0.045]], { bottom: false, far: [[-0.02, 0.05]] }))), hues[Math.floor(roll() * hues.length)], { lumps: 0 });
  }
}

function wedgeWorks(): Model {
  const m = new Model("building", [2500, 500], 372), w = 3.72, h = 1.35, d = 1.92, f = d / 2, clay = C.brown;
  m.add(at(slab(w, h + 0.1, d, 0.22, { bottom: false, edge: 0.14, rows: [0.4, 0.85, 1.2], cuts: [4, 2], bend: [2, 0] }), 0, -0.1, 0), clay, { lumps: 1.6 }).add(at(slab(w + 0.08, 0.2, d + 0.1, 0.24, { edge: 0.08, cuts: [3, 2], bend: [2, 0] }), 0, h - 0.06, 0), C.mud, { lumps: 1.2 });
  // The table, and on it the lump that has air in it.
  const t = h + 0.62, x = -0.75;
  for (const [a, b] of [[-0.6, -0.42], [0.6, -0.42], [-0.6, 0.42], [0.6, 0.42]]) m.add(tube([[x + a, h, b], [x + a, t, b]], 0.13, 0.13, { sides: [6, 3] }), C.tomato, { lumps: 0.3 });
  m.add(at(slab(1.75, 0.2, 1.25, 0.14, { edge: 0.06, cuts: [2, 1], bend: [2, 0] }), x, t - 0.08, 0), C.cream, { lumps: 0.8 });
  m.add(ball(x - 0.05, t + 0.32, 0, 0.62, 0.36, 0.48, [12, 6]), C.lilac, { lumps: 1.6 });
  for (const [a, b, c] of [[-0.42, 0.42, 0.28], [-0.05, 0.3, 0.46], [0.38, 0.42, 0.28]]) m.add(ball(x + a, t + b, c, 0.1, 0.1, 0.1, [7, 4]), C.plum, { lumps: 0, only: "near" });
  // The arm: a rolled sleeve on the roof, an elbow in the air and an open hand on its way down.
  m.add(tube([[1.3, h, 0], [1.42, h + 0.55, 0], [1.46, h + 1.0, 0]], 0.42, 0.36, { sides: [10, 6], every: 1 }), C.cobalt, { lumps: 0.8 });
  m.add(at(turnZ(puck(0.45, 0.2, 0.07, [12, 7]), -0.05), 1.46, h + 1.05, 0), C.sky, { lumps: 0.4 });
  m.add(tube(smooth([[1.46, h + 0.9, 0], [1.46, h + 1.45, 0], [1.22, h + 1.86, 0], [0.66, h + 2.0, 0], [-0.04, h + 1.8, 0]], 2), 0.3, 0.19, { sides: [9, 5], every: 2 }), C.coral, { lumps: 0.8 });
  const palm = (s: Shape) => at(turnZ(s, 0.2), -0.36, h + 1.72, 0);
  m.add(palm(block(0, 0, 0, 0.84, 0.24, 0.78, 0.1)), C.coral, { lumps: 0.8 });
  for (const [z, l] of [[-0.31, 0.44], [-0.1, 0.56], [0.11, 0.54], [0.31, 0.4]]) m.add(palm(tube([[-0.34, 0, z], [-0.42 - l, -0.04, z * 1.18]], 0.115, 0.105, { sides: [7, 4] })), C.coral, { lumps: 0.3 });
  m.add(palm(tube([[0.12, 0, 0.3], [-0.12, -0.02, 0.68]], 0.125, 0.11, { sides: [7, 4] })), C.coral, { lumps: 0.3 });
  dock(m, -0.95, f, 1.15, 0.94, C.mustard, C.cream);
  door(m, 0.28, f, C.tomato, { wall: clay }); shop(m, 1.18, 0.66, f, 0.72, 0.46, C.sky, clay);
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.75, w / 2 + 0.01, { frame: C.sky, w: 0.46, wall: clay, sill: false });
  win(m, "back", 0.9, 0.75, f, { frame: C.sky, w: 0.46, wall: clay }); door(m, -0.4, f, C.mustard, { side: "back", arch: false, wall: clay });
  flecks(m, "front", f, [[-1.68, 0.95], [-1.68, 0.3], [-0.15, 1.1], [0.72, 1.12], [1.66, 1.08], [0.72, 0.22], [1.5, 0.2]]);
  flecks(m, "left", w / 2 - 0.02, [[-0.65, 1.0], [-0.6, 0.35], [0.6, 0.6]]); flecks(m, "right", w / 2 - 0.02, [[0.65, 1.0], [0.6, 0.35], [-0.6, 0.6]]); flecks(m, "back", f, [[-1.4, 0.4], [-1.0, 1.05], [0.2, 0.9], [1.6, 0.95], [1.4, 0.25]]);
  m.warp = hand(3.4, { belly: 0.04, lean: [0.04, 0], seed: 373, wander: 0.1 });
  m.body = [3.6, 1.35, 1.8];
  return m;
}

function rerollFlats(): Model {
  const m = new Model("building", [2500, 500], 375), w = 1.96, d = 1.62, f = d / 2;
  // Five storeys, each a piece of some other building that was put down not quite square on the last.
  const floors: [number, number, number, number, number][] = [[0, 0.98, C.mud, 0, 0], [0.92, 1.7, C.butter, -0.05, 0.05], [1.64, 2.52, C.cobalt, 0.05, -0.04], [2.46, 3.18, C.coral, -0.07, 0.06], [3.12, 3.8, C.lilac, 0.04, -0.03]];
  const floor = (i: number, draw: (t: Model, clay: number) => void) => { const [, , clay, x, a] = floors[i]; onto(m, (s) => at(turnY(s, a), x, 0, 0), (t) => draw(t, clay)); };
  floors.forEach(([lo, hi], i) => floor(i, (t, clay) => t.add(at(slab(w - (i % 2) * 0.1, hi - lo + (i ? 0 : 0.1), d - (i % 2) * 0.06, 0.2, { edge: 0.1, rows: [(hi - lo) * 0.5], cuts: [2, 1], bend: [2, 0], ...(!i && { bottom: false as const }) }), 0, i ? lo : -0.1, 0), clay, { lumps: 1.2 })));
  door(m, -0.5, f, C.tomato, { wall: C.mud }); shop(m, 0.32, 0.55, f, 0.7, 0.46, C.cream, C.mud);
  floor(1, (t) => { for (const x of [-0.42, 0.42]) win(t, "front", x, 1.24, f - 0.03, { arch: true, w: 0.32, h: 0.36, frame: C.tomato, sill: false }); });
  // Half of a shop's sign runs round the waist, and stops where the shop was cut.
  floor(2, (t) => {
    t.add(block(0.26, 1.72, f + 0.02, 1.62, 0.4, 0.26, 0.07), C.tomato, { lumps: 0.5 }).add(block(w / 2 - 0.02, 1.72, 0.12, 0.26, 0.4, 1.6, 0.07), C.tomato, { lumps: 0.5 });
    // (BAKERY, from its third letter on)
    const letters: V2[][][] = [[[[-0.09, 0.13], [-0.09, -0.13]], [[0.1, 0.13], [-0.07, 0], [0.1, -0.13]]], [[[0.09, 0.12], [-0.08, 0.12], [-0.08, -0.12], [0.09, -0.12]], [[-0.08, 0], [0.06, 0]]],
      [[[-0.09, -0.13], [-0.09, 0.12], [0.09, 0.09], [0.07, 0], [-0.07, -0.01], [0.1, -0.13]]], [[[-0.1, 0.13], [0, 0], [0.1, 0.13]], [[0, 0], [0, -0.13]]]];
    letters.forEach((l, i) => l.forEach((path) => t.add(at(tube(path.map(([x, y]): V3 => [x, y, 0]), 0.04, 0.04, { sides: [3, 3], every: 1 }), -0.26 + i * 0.38, 1.72, f + 0.16), C.butter, { lumps: 0, glow: true, only: "near" })));
    for (const x of spread(4, 0.38)) t.add(at(facing(loft(rect(0.2, 0.22, 0.03, { bend: [0, 0] }), [[0, 0]], { bottom: false })), x + 0.31, 1.72, f + 0.165), C.butter, { glow: true, lumps: 0, only: "far" });
  });
  // The front door of 1850 is still in its house, which is now the third floor, and still has its step.
  onto(m, (s) => at(turnY(s, floors[2][4]), floors[2][3], 0, 0), (t) => {
    onto(t, (s) => at(s, 0, 1.66, 0), (k) => door(k, -0.62, f, C.mustard, { w: 0.36, h: 0.66 }));
    t.add(block(-0.62, 1.62, f + 0.1, 0.62, 0.13, 0.34, 0.04), C.cream, { lumps: 0.4 });
    win(t, "front", 0.36, 2.2, f, { w: 0.62, h: 0.32, pane: C.lamp });
  });
  floor(3, (t, clay) => { win(t, "front", -0.42, 2.82, f - 0.03, { w: 0.34, h: 0.38, frame: C.sky, wall: clay }); t.add(at(facing(puck(0.29, 0.16, 0.04, [12, 6])), 0.42, 2.82, f - 0.02), C.sky, { lumps: 0.3 }).add(at(facing(puck(0.18, 0.1, 0.02, [10, 6])), 0.42, 2.82, f + 0.03), C.lamp, { glow: true, lumps: 0 }); });
  floor(4, (t) => { for (const x of [-0.42, 0.42]) win(t, "front", x, 3.46, f, { w: 0.32, h: 0.34, frame: C.plum, sill: false }); });
  // The end of a gable, its chimney, and the curl of wire that the law asks for.
  m.add(at(turnZ(facing(loft(outline([[0.55, -0.2], [0.55, 0.05], [0, 0.6], [-0.55, 0.05], [-0.55, -0.2]], 0.08), [[0.04, -0.6], [0, -0.54], [0, 0.54], [0.04, 0.6]], { far: [[0, -0.6], [0, 0.6]] })), 0.08), -0.25, 3.86, 0), C.orange, { lumps: 0.8 });
  m.add(at(lathe([[0.17, -0.31], [0.17, 0.26], [0.12, 0.31]], { n: [8, 4], bottom: false, far: [[0.17, -0.31], [0.16, 0.31]] }), 0.55, 4.05, -0.3), C.clay, { lumps: 0.4 });
  m.add(tube(Array.from({ length: 15 }, (_, i): V3 => { const t = i / 14, a = t * 9, r = 0.05 + 0.17 * (1 - t); return i ? [0.6 + Math.cos(a) * r, 3.95 + t * 0.62, 0.3 + Math.sin(a) * r] : [0.6, 3.7, 0.3]; }), 0.045, 0.045, { sides: [4, 3] }), C.ink, { lumps: 0 });
  for (const s of ["left", "right"] as const) { win(m, s, 0, 1.24 + (s === "right" ? 0.95 : 0), w / 2 + (s === "right" ? 0.03 : -0.02), { w: 0.4, sill: false }); win(m, s, 0.1, 2.82, w / 2 - (s === "right" ? 0.13 : 0), { w: 0.36, h: 0.4, frame: C.sky, sill: false }); }
  door(m, 0.5, f, C.cobalt, { side: "back", arch: false, wall: C.mud }); win(m, "back", -0.35, 2.1, f, { w: 0.44 });
  floor(4, (t) => { win(t, "back", 0.35, 3.46, f, { w: 0.34, h: 0.36, frame: C.plum, sill: false }); });
  m.warp = hand(4.4, { belly: 0.03, lean: [0.12, 0], twist: 0.03, seed: 376, wander: 0.13 });
  m.body = [1.7, 3.7, 1.4];
  return m;
}

export const buildings: Record<string, () => Model> = { pinWorks, pressRow, cutterDepot, slipTanks, wedgeWorks, rerollFlats };
