// A flown town (docs/long-day-cities.md, "How a flown town is laid out"): its trucks fly its streets,
// which are lanes through the air. A town whose file has `flown` (cityfile.ts) is one, and every
// other town is driven as it is without this module.
//
// Its land and its old streets are drawn at 0, as any town's are. Its street graph's traffic keeps to
// one height over them, `lanes`, which is the town's level 0. Each block has a deck, at its own height
// over the lanes, and what stands in the block stands on the deck. The truck climbs or dives from the
// level of one stop to the level of the next on the way there (planClimb), and Path.yAt answers its
// height.
//
// The town is therefore raised over its land, and the land is not sunk under it. The roads, the
// countryside and the next town then stay at the heights they have everywhere else.
import { FLAT } from "./ground.ts";
import type { Ground } from "./ground.ts";
import type { CBlock, CityGraph } from "./citygraph.ts";
import { BLOCK, STREET } from "./grid.ts";
import { drain, type Steps } from "./slices.ts";
import { CLEAR_LANES, LANE_KERB, Path, planRoute, smooth, smoothD } from "./route.ts";
import type { Climb, ClimbOn, Goal, Pose, Route } from "./route.ts";
import type { Overhead } from "./occlusion.ts";
import type { TruckModel } from "./truckspec.ts";
import type { TubeRun } from "./city-scifi/tubes.ts";

// What hangs in the air over a street: from `a0` to `a1` metres along it from its first node, from
// `n0` to `n1` metres across (to the right of its centre line, looking that way), and from `y0` up to
// `y1` over the lanes.
export interface Hanging { street: number; a0: number; a1: number; n0: number; n1: number; y0: number; y1: number }
export interface FlownTown {
  lanes: number;         // m: how far the lanes are over the land
  grade: number;         // the steepest a truck climbs or dives (rise over run)
  levels: number[];      // each block's deck over the lanes, in the order of the file's blocks
  tubes?: TubeRun[];     // its people tubes and freight pipes (city-scifi/tubes.ts), which `hanging` has too (tubeHanging)
  stops?: number[];      // the sides of its blocks (dedges) where a ship can hover at a tube stop and fly in and out (tools/flownstands.ts)
  ramps?: number[];      // the sides of its blocks that a ship can fly to and from at deck height, for a ramp stop
  fronts?: number[][];   // where something at body height stands out from a deck's buildings over its walkway: [side, a0, a1, how far in from the deck's edge it comes, ...] (tools/overposttown.ts)
  cranes?: number[];     // those of them where a sky crane has room (tools/cranestops.ts); it goes to no others
  hanging: Hanging[];    // (Its streets are named by their places in the file, by which the graph numbers them.)
}

// How far in from the edge of its deck the nearest shop front comes, on side f of a block from a0 to a1 m along it: DECK_WALL, just out
// from the buildings' walls, where there is only a wall.
export const DECK_WALL = 3.95;
const frontsBySide = new WeakMap<FlownTown, Map<number, number[]>>();
export function frontAt(F: FlownTown, f: number, a0: number, a1: number): number {
  let by = frontsBySide.get(F); if (!by) frontsBySide.set(F, by = new Map((F.fronts ?? []).map((row) => [row[0], row])));
  const row = by.get(f); let n = DECK_WALL;
  if (row) for (let k = 1; k < row.length; k += 3) if (row[k] < a1 && row[k + 1] > a0) n = Math.min(n, row[k + 2]);
  return n;
}

const CLIMB_AFTER = 15, LEVEL_BEFORE = 20;   // m: how far past its last stop a truck begins to climb, and how far short of the next it is level
const CLIMB_PEAK = smoothD(0.5);        // a climb's steepest grade over its average (route.ts smooth)
export const HANGING_CLEAR = 1;      // m: how near what hangs over a street a climbing truck may come
// A tube stop: how far over its block's deck the truck hovers, and how far in from the deck's edge the middle
// of the truck, and so of its tube, is (m).
export const HOVER = 7, TUBE_IN = 1.8;
export const TUBE_AT = -4.3, TUBE_ROOM = 1.7;   // m: where the tube is along the truck from its rear axle, and how far round it people keep out
// How far from its middle a flown town's street the decks begin, and how much is cut off a deck's corners, both
// ways (m): a ship with its wings folded, 1.95 m each side of its middle, passes 0.3 m from an edge in the kerb
// lane, and as far from a corner in a right turn. (A street's `half` less its `kerb` is to be DECK_FROM.)
export const DECK_CORNER = 3;
export const FLOWN_LANES = 4.6;   // m: between a flown town's lanes, so that a ship with its wings out clears a bus beside it by 0.53 m
export const kerbLaneOf = (flown: boolean, gap = 3) => flown ? 1.5 * FLOWN_LANES : 1.5 + gap;   // m: a town's kerb lane, from the middle of its street
export const DECK_SIDE = 2.3, DECK_FROM = kerbLaneOf(true) + DECK_SIDE;
export const TUBE_SIDE = DECK_SIDE + TUBE_IN;   // m: how far to the right of its lane it hovers there
// How far ahead of a stop's door the truck's rear axle stops (m): at a tube stop, where a ship lets its tail down as the ramp, and
// at the deck where it does not (the barge, whose robots need the room, and the sled).
export const TUBE_DOOR = 9, RAMP_DOOR = 8.6, DECK_DOOR = 10;
export const doorAhead = (truck: TruckModel, tube: boolean) => (tube ? TUBE_DOOR : truck === "tractor" || truck === "flatbed" ? DECK_DOOR : RAMP_DOOR);
const HULL_H = 4.2; export const HULL_HW = 1.3;   // m: the tallest truck's height, and half its width
export const SHIP_HW = 1.95;   // m: half the widest ship's width, its wings folded (docs/long-day-cities.md)

// The lanes, as the ground traffic rides.
export const laneGround = (y: number): Ground => ({ ...FLAT, flat: false, peak: y, at: () => y, street: () => y, streetAt: () => y, node: () => y, face: () => y, blockBase: () => y });
// The decks, as the ground that people, doors and docks stand on. A point off the blocks is on the
// deck of the block whose pavement it is on, and `none` where there is no deck by it.
export function deckGround(G: CityGraph, deck: readonly number[], none: number): Ground {
  const of = (b: number) => (b >= 0 ? deck[b] : none), side = (BLOCK - STREET) / 2, near = new Map<number, CBlock>();
  // (Looked up a great many times a second by the camera's sight lines: a town's blocks are squares on the grid, each looked
  // up by the middle of its square, and the ground within 5 m of one is its own.)
  for (const B of G.blocks) near.set(Math.floor(B.cx / BLOCK) * 8192 + Math.floor(B.cz / BLOCK), B);
  const at = (x: number, z: number) => {
    const B = near.get(Math.floor((x - STREET / 2) / BLOCK) * 8192 + Math.floor((z - STREET / 2) / BLOCK));
    if (!B) return none;
    const dx = Math.max(0, Math.abs(x - B.cx) - side), dz = Math.max(0, Math.abs(z - B.cz) - side);
    return dx * dx + dz * dz <= 25 ? deck[B.id] : none;
  };
  return { ...FLAT, flat: false, peak: Math.max(...deck), at, face: (f) => of(G.faceBlock[f]), blockBase: of };
}

// What hangs near each square of HANG_CELL m of a town, within a truck's reach of it: made once for a town.
const HANG_CELL = 30, HANG_REACH = 26, hangCells = new WeakMap<readonly Hanging[], Map<string, Hanging[]>>();
export function hangNear(G: CityGraph, hanging: readonly Hanging[], x: number, z: number): readonly Hanging[] {
  let M = hangCells.get(hanging);
  if (!M) {
    hangCells.set(hanging, M = new Map());
    for (const H of hanging) {
      const st = G.streets[H.street], b = G.nodes[st.n1], L = Math.hypot(b.x - st.x0, b.z - st.z0), dx = (b.x - st.x0) / L, dz = (b.z - st.z0) / L, keys = new Set<string>(), n = Math.ceil((H.a1 - H.a0) / 20) || 1;
      for (let i = 0; i <= n; i++) for (const w of [H.n0, 0, H.n1]) {
        const a = H.a0 + (H.a1 - H.a0) * i / n, px = st.x0 + dx * a - dz * w, pz = st.z0 + dz * a + dx * w;
        for (let cx = Math.floor((px - HANG_REACH) / HANG_CELL); cx * HANG_CELL <= px + HANG_REACH; cx++) for (let cz = Math.floor((pz - HANG_REACH) / HANG_CELL); cz * HANG_CELL <= pz + HANG_REACH; cz++) keys.add(`${cx},${cz}`);
      }
      for (const k of keys) { const l = M.get(k); if (l) l.push(H); else M.set(k, [H]); }
    }
  }
  return M.get(`${Math.floor(x / HANG_CELL)},${Math.floor(z / HANG_CELL)}`) ?? [];
}
// What hangs over the streets over or under a truck standing at (p.x, p.z) on heading p.h, or within HANGING_CLEAR of
// it to the side: four numbers for each piece, on each side of the truck. They are the first and last metre of the
// truck's length that is so near it, ahead of its rear axle, and the piece's y0 and y1 over the lanes. Null for nothing.
function overhangs(G: CityGraph, hanging: readonly Hanging[], p: { x: number; z: number; h: number }, front: number, rear: number): number[] | null {
  const fx = Math.cos(p.h), fz = -Math.sin(p.h); let out: number[] | null = null;
  for (const H of hangNear(G, hanging, p.x, p.z)) {
    const S = G.streets[H.street], c = Math.cos(S.h0), q = Math.sin(S.h0), ds = fx * c - fz * q, dn = fx * q + fz * c;
    for (const w of [-HULL_HW, HULL_HW]) {
      const dx = p.x - fz * w - S.x0, dz = p.z + fx * w - S.z0, s0 = dx * c - dz * q, n0 = dx * q + dz * c, na = n0 + dn * rear, nb = n0 + dn * front;
      if (Math.max(na, nb) < H.n0 - HANGING_CLEAR || Math.min(na, nb) > H.n1 + HANGING_CLEAR) continue;
      let u0 = NaN, u1 = NaN;
      for (let a = rear; a <= front + 0.99; a++) {
        const u = Math.min(a, front), s = Math.min(S.len, Math.max(0, s0 + ds * u)), n = n0 + dn * u;
        if (s < H.a0 - HANGING_CLEAR || s > H.a1 + HANGING_CLEAR || n < H.n0 - HANGING_CLEAR || n > H.n1 + HANGING_CLEAR) continue;
        if (u0 !== u0) u0 = u;
        u1 = u;
      }
      if (u0 === u0) (out ??= []).push(u0, u1, H.y0, H.y1);
    }
  }
  return out;
}
// Whether a truck there, its rear axle at height y (over the lanes) and its body pitched by `grade`, is `room` m or more
// from all of it in height. (A piece and that much round it is far taller than its body climbs in a metre.)
function overClear(O: readonly number[], y: number, grade: number, room = HANGING_CLEAR): boolean {
  for (let i = 0; i < O.length; i += 4) { const a = grade * O[i], b = grade * O[i + 1]; if (O[i + 2] - y - Math.max(a, b) - HULL_H < room && y + Math.min(a, b) - O[i + 3] < room) return false; }
  return true;
}
// Where a truck there comes nearest to any of it: the metres between them in height, or Infinity.
export function hangGap(G: CityGraph, hanging: readonly Hanging[], p: { x: number; z: number; h: number }, y: number, grade: number, front: number, rear: number): number {
  const O = overhangs(G, hanging, p, front, rear) ?? []; let gap = Infinity;
  for (let i = 0; i < O.length; i += 4) for (let a = O[i]; a <= O[i + 1] + 0.99; a++) { const u = Math.min(a, O[i + 1]); gap = Math.min(gap, Math.max(O[i + 2] - y - grade * u - HULL_H, y + grade * u - O[i + 3])); }
  return gap;
}

// A route that is level at height y all the way.
export const levelFlight = (F: FlownTown, y: number): Climb => ({ s0: 0, s1: 0, y0: y, y1: y, lanes: F.lanes });
// Heights a ship may cruise at, over the lanes: those of the decks, where it passes under the tubes, and some between them.
const DECKS = [-14, 0, 14, 28], CRUISE = [...DECKS, 7, 11, 18, 21, 25, 32];
// What a metre at a height costs: for each side of the street, 1 where the camera, CAM_UP over the ship, is below the deck
// there or more than SEEN_UP over it; among the traffic of the lanes, AMONG; at a deck's height, nearer to something hanging than
// HANGING_CLEAR but TIGHT_CLEAR or more from it, TIGHT. And what a climb costs beside, so that it is level for a while.
const CAM_UP = 4, SEEN_UP = 15, AMONG = 0.5, TIGHT = 60, TIGHT_CLEAR = 0.3, CLIMB_COST = 35;
const DIP_OVER = 620, DIP_ONE_IN = 3, DIP_LEN = 80, DIP_GAIN = 4;   // m: how long a leg is to dip under the decks on its way, one leg in how many does, for how long, and what a metre there is worth to it
const JOIN_FRONT = 14, JOIN_REAR = 6;   // m: how far ahead of the truck and behind it is to be street where it comes into the lanes
const climbRun = (F: FlownTown, dy: number) => CLIMB_PEAK * Math.abs(dy) / F.grade;
// Where on its route a truck climbs and dives from height y0 to y1 (over the land), each over as short a run as the
// town's grade allows: by way of the heights that cost it least in all, so that its camera goes along among the
// walkways and the shops. `level`: how far short of the route's end its manoeuvre at the stop begins, before which it
// is level. Null where the route has no room for it, or something hangs in its way.
export const planClimb = (...a: Parameters<typeof climbSteps>): Climb | null => drain(climbSteps(...a));
function* climbSteps(G: CityGraph, F: FlownTown, route: Route, y0: number, y1: number, front: number, rear: number, level = 0): Steps<Climb | null> {
  const P = new Path(G, { ...route, climb: undefined }), n = Math.floor(P.length), pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  const from = P.dockOut + CLIMB_AFTER + (route.sideOut ? 5 : 0), to = P.length - level - LEVEL_BEFORE, step = n > 600 ? 10 : 5, N = Math.floor((to - from) / step);
  // (What hangs at each metre of the way, looked up as it is asked for, and the metres where something does, in order.)
  const over: (number[] | null | undefined)[] = [], hung = (s: number) => { const O = over[s]; return O === undefined ? (over[s] = overhangs(G, F.hanging, P.eval(s, pose), front, rear)) : O; };
  const flat = (a: number, b: number, y: number) => { for (let s = Math.max(0, Math.ceil(a)); s < b && s <= n; s++) { const O = hung(s); if (O && !overClear(O, y, 0)) return false; } return true; };
  const a0 = y0 - F.lanes, a1 = y1 - F.lanes, ys = [...new Set([a0, a1, ...CRUISE])];
  // (Where it stands off a deck with its tube down it has to be clear of all that hangs, before it goes and once it is there.)
  if (route.sideOut && !flat(0, from, a0) || route.hover && !flat(to, n + 1, a1)) return null;
  if (N < 0) return y0 === y1 ? levelFlight(F, y0) : null;
  // (The decks on either side, by the metre.)
  const decks: number[][] = [], lens = [route.before, ...route.edges.map((d) => G.streets[d >> 1].len)];
  [route.d, ...route.edges].forEach((d, k) => { const by = [d, d ^ 1].map((f) => G.faceBlock[f]).filter((b) => b >= 0).map((b) => F.levels[b]); for (let m = 0; m < lens[k]; m++) decks.push(by); });
  const dip = n > DIP_OVER && n % DIP_ONE_IN === 0 ? n / 2 : Infinity, tight = ys.map((y) => (DECKS.includes(y) ? TIGHT : Infinity));
  const cost = (s: number, h: number) => {
    const y = ys[h]; let c = Math.abs(y) <= CLEAR_LANES ? AMONG : 0;
    for (const d of decks[Math.min(decks.length - 1, Math.floor(s))]) if (y + CAM_UP < d || y + CAM_UP > d + SEEN_UP) c++;
    if (y === DECKS[0] && Math.abs(s - dip) < DIP_LEN / 2) c -= DIP_GAIN;
    const O = hung(Math.floor(s));
    return !O || overClear(O, y, 0) ? c : overClear(O, y, 0, TIGHT_CLEAR) ? c + tight[h] : Infinity;
  };
  // (A climb from one height to another, the same wherever it begins: how long it is, how many steps with the level after
  // it, its height and grade at each whole metre of the way, and the metre at which it comes in among the lanes' traffic, or -1.)
  const part = Math.ceil(from) - from, hops = ys.map((a) => ys.map((b) => {
    if (a === b) return null;
    const run = climbRun(F, b - a), steps = Math.ceil((run + (b === a1 ? 0 : LEVEL_BEFORE)) / step), Y: number[] = [], Q: number[] = [], y = (q: number) => a + (b - a) * smooth(Math.min(1, Math.max(0, q / run)));
    for (let q = part; q < steps * step; q++) { Y.push(y(q)); Q.push((y(q + 5) - y(q)) / 5); }
    let join = -1;
    for (let q = 1; q <= run && join < 0; q++) if (Math.abs(y(q)) <= CLEAR_LANES && Math.abs(y(q - 1)) > CLEAR_LANES) join = q;
    return { run, steps, Y, Q, join };
  }));
  // (Where it comes into the lanes' traffic from over or under it, its body is clear of every junction: there
  // it would come down among vehicles turning, which wait for it as it waits for them.)
  const apart = (s: number) => { for (const J of P.nodes) if (s + JOIN_FRONT > J.sLine && s - JOIN_REAR < J.sOut) return false; return true; };
  // (The least it costs to be level at each height at each step of the way, and the climb it came there by.)
  const best = Array.from({ length: N + 1 }, () => new Float64Array(ys.length).fill(Infinity)), by: ({ i: number; h: number; s0: number; s1: number } | null)[][] = best.map(() => ys.map(() => null));
  best[0][0] = 0;
  for (let i = 0; i <= N; i++, yield) for (let h = 0; h < ys.length; h++) {
    const b = best[i][h], s = from + i * step;
    if (b === Infinity) continue;
    if (i < N) { let c = 0; for (let q = 0; q < step; q += 2) c += 2 * cost(s + q, h); if (b + c < best[i + 1][h]) { best[i + 1][h] = b + c; by[i + 1][h] = by[i][h]; } }
    climbs: for (let g = 0; g < ys.length; g++) {
      const H = hops[h][g];
      if (!H || i + H.steps > N) continue;
      const to2 = i + H.steps, c = b + CLIMB_COST + H.run;
      if (c >= best[to2][g] || H.join >= 0 && !apart(s + H.join)) continue;
      for (let k = 0, m = Math.ceil(s); k < H.Y.length && m <= n; k++, m++) { const O = hung(m); if (O && !overClear(O, H.Y[k], H.Q[k])) continue climbs; }
      best[to2][g] = c; by[to2][g] = { i, h, s0: s, s1: s + H.run };
    }
  }
  let h = ys.indexOf(a1), hop = by[N][h], next: ClimbOn | undefined;
  if (best[N][h] === Infinity) return null;
  while (hop) { next = { s0: hop.s0, s1: hop.s1, y1: F.lanes + ys[h], then: next }; h = hop.h; hop = by[hop.i][h]; }
  return next ? { ...next, y0, lanes: F.lanes } : levelFlight(F, y0);
}
// The route to fly to one of `goals`, with its climb, a piece at a time (Journey.flyAhead): `route`, the shortest, where it
// has room for the climb, and else a longer way that has (throughEnds). Null where there is none.
export function* flightSteps(G: CityGraph, F: FlownTown, route: Route, goals: Goal[], y0: number, y1: number, front: number, rear: number, level: number,
  ok: (d: number) => boolean, move: ((d: number, e: number) => boolean) | null): Steps<Route | null> {
  const climb = yield* climbSteps(G, F, route, y0, y1, front, rear, level);
  if (climb) return { ...route, climb };
  return yield* throughEnds(G, F, route, goals, y0, y1, front, rear, level, ok, move);
}
// A longer way, where the shortest has no room for the climb, as where a tube stop has but one clear way in or out: by the first
// two streets it can fly out by, and the last two it can fly in by, and the shortest way between them.
function* throughEnds(G: CityGraph, F: FlownTown, route: Route, goals: Goal[], y0: number, y1: number, front: number, rear: number, level: number,
  ok: (d: number) => boolean, move: ((d: number, e: number) => boolean) | null): Steps<Route | null> {
  const len = (d: number) => G.streets[d >> 1].len, may = (d: number, e: number) => (ok(e) || goals.some((g) => g.d === e)) && (!move || move(d, e)), out = route.sideOut ? y0 - HOVER : y0, into = route.hover ? y1 - HOVER : y1;
  const next = (d: number) => G.movesFrom(d).filter((m) => may(d, m.to)), last = (e: number, straight = false) => G.streets.flatMap((_, k) => [k * 2, k * 2 + 1]).filter((d) => ok(d) && G.dedgeTo(d) === G.dedgeFrom(e) && next(d).some((m) => m.to === e && (!straight || m.move === "S")));
  const outs: number[][] = [], ins: { q: number; p: number; g: Goal }[] = [];
  for (const m of next(route.d)) for (const n of next(m.to)) { yield; const e = [m.to, n.to]; if (y0 === out || (yield* climbSteps(G, F, { ...route, edges: e, after: Math.min(48, len(e[1]) - 8), hover: undefined, sideIn: undefined }, y0, out, front, rear))) outs.push(e); }
  for (const g of goals) for (const p of last(g.d, g.straight)) for (const q of last(p)) { yield; if (y1 === into || (yield* climbSteps(G, F, { d: q, before: len(q) - 12, edges: [p, g.d], after: g.after, nose: route.nose, tail: route.tail, hover: route.hover, sideIn: route.sideIn }, into, y1, front, rear))) ins.push({ q, p, g }); }
  const found: { r: Route; long: number }[] = [];
  for (const e of outs) for (const { q, p, g } of ins) {
    yield;
    const mid = e[1] === q ? [] : planRoute(G, e[1], len(e[1]), [{ d: q, after: 0 }], 6000, ok, move)?.edges;
    if (!mid) continue;
    const edges = [...e, ...mid, p, g.d];
    found.push({ r: { ...route, edges, after: g.after }, long: edges.reduce((a, d) => a + len(d), 0) });
  }
  for (const { r } of found.sort((a, b) => a.long - b.long)) { const climb = yield* climbSteps(G, F, r, y0, y1, front, rear, level); if (climb) return { ...r, climb }; }
  return null;
}
// The goals of a kerb stop in a flown town: the truck a little past the door on each face (`doorA`: how far along
// the face it is, or null; `ahead`: doorAhead), so that who comes out of its tail, or down its tube, comes out just short of the door. It is at one of the sides `only`.
export function flownGoals(G: CityGraph, goals: Goal[], doorA: (d: number) => number | null, ahead: number, front: number, only?: readonly number[]): Goal[] {
  return goals.filter((g) => !only || only.includes(g.d)).map((g) => {
    const a = doorA(g.d);
    return a === null ? g : { ...g, after: Math.min(a + ahead, G.faceA1(g.d) - 2 - front) };
  });
}
// The climb from the road up to a flown town's lanes, on the drive in, and down from them on the drive
// out, by how far the truck is from the town's gate (m).
export const ROAD_CLIMB_NEAR = 80, ROAD_CLIMB_FAR = 460;
export function roadClimb(lanes: number, d: number): number {
  const u = Math.min(1, Math.max(0, (ROAD_CLIMB_FAR - d) / (ROAD_CLIMB_FAR - ROAD_CLIMB_NEAR)));
  return lanes * u * u * u * (10 + u * (6 * u - 15));
}

// How much a flying truck and its camera act up, as a cartoon's would: raise an amount for more of it, 0
// for none. (Angles in radians, lengths in metres.)
export const ANTICS = {
  crouch: 0.13, dip: 0.45,         // before a climb the nose goes down and the hull sinks; before a dive, the other way
  kick: 0.2,                       // then the nose goes this far past the slope
  over: 0.13,                      // and past level as it levels off, rocking as it settles
  bank: 0.42, gain: 2.8,           // the most it banks, and how much sooner than a balanced turn would have it
  rear: 0.09, brake: 0.07,         // nose up as it hops away, and down as it stops
  stretch: 0.12,                   // longer and lower as it springs away, shorter and taller as it crouches (a share of its length)
  bob: 0.09, sway: 0.028, nod: 0.013, turn: 0.015, every: 3.1,   // hovering: up and down, its roll, pitch and yaw, and s a bob
  sag: 0.07, squash: 0.01, sags: 7.5, slow: 3.6,   // and how far it sinks now and then, how much longer and lower it is then, s from one to the next, and s down and up again
  floatLock: 0.12,                 // how many times all that while an airlock's collar holds it
  floatTube: 2.6, floatRamp: 1.7,  // and how many times all that while it stands off a deck with its tube or its ramp down
  lag: 0.3, swing: 1.5,            // the camera behind: left this share further back by a pull-away or a kick, and swung this wide by a full bank
  lean: 0.45, whip: 0.2,           // the camera leans this share of the bank, and is this late (of half a frame) to follow a kick
};
// The way a truck's hull is drawn as it flies (Journey.flight): how high it is over the land, its bank
// (less than 0 to the left), its pitch over its path's slope (nose up), its yaw off its heading, how far it is lifted, how much it is
// stretched; and `spring`, how hard it is springing away (0 to 1), and `jolt`, how far a kick has thrown it up
// (or down) ahead of its camera (-1 to 1). It is all worked out from where the truck is and the time, and none
// of it moves the truck's place, its doors or the ground its crew walk on: truck.ts moves the body alone.
export interface Hull { over: number; bank: number; pitch: number; yaw: number; heave: number; stretch: number; spring: number; jolt: number }
export const stillHull = (): Hull => ({ over: 0, bank: 0, pitch: 0, yaw: 0, heave: 0, stretch: 0, spring: 0, jolt: 0 });
const BANK_SPAN = 5, BANK_LEAD = 3;       // m each way along its path that its bank is taken over, and how far ahead of the turn it is
const HOVER_EASE = 12;                    // m from a stop over which its hover and its bank settle
const REAR_FROM = 3, REAR_LEN = 14, BRAKE_LEN = 9;   // m: where a pull-away's rear begins and how long it is, and how far from a stop it brakes
const SETTLE_RATE = 1.7, SETTLE_FADE = 1.5;        // radians a second and a second's decay: how it comes level once stopped
const hullPose: Pose = { x: 0, z: 0, h: 0, k: 0 };
const eased = (x: number, a: number, b: number) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));
const hoverShare = (d: number) => Math.min(1, Math.max(0, d / HOVER_EASE));
// The bank that balances the turn at `s` on a path at speed v, the turn averaged over the path round it.
function bankAt(P: Path, s: number, v: number): number {
  const h = (d: number) => P.peek(s + BANK_LEAD + d, hullPose).h;
  let turn = 0;
  for (const d of [-BANK_SPAN, -BANK_SPAN / 2, 0, BANK_SPAN / 2, BANK_SPAN]) { const a = h(d + 3) - h(d - 3); turn += Math.atan2(Math.sin(a), Math.cos(a)) / 30; }
  return ANTICS.bank ? -ANTICS.bank * Math.tanh(ANTICS.gain * v * v * turn / (9.8 * ANTICS.bank)) : 0;
}
// A climb (dir 1) or dive (-1) from s0 to s1 along the way, as it is acted: a crouch and a hold, the kick
// and a hold, then over and settling as it levels off. `w` is the metres the crouch or the kick takes.
function actClimb(H: Hull, s: number, s0: number, s1: number, dir: number, w: number, amount = 1) {
  const d = (s - s0) / w - 0.2 * (s1 - s0) / w, e = (s - s0) / w - 0.85 * (s1 - s0) / w;
  const crouch = eased(d, -1.4, -0.8) * (1 - eased(d, -0.2, 0.15));
  const kick = eased(d, -0.2, 0.3) * (1 - 0.6 * eased(d, 1.1, 2.1)) * (1 - eased(e, -0.7, -0.1));
  const over = eased(e, -0.6, 0) * (e < 0 ? 1 : Math.cos(Math.PI * 2 * e / 1.1) * Math.exp(-1.5 * e)), thrown = (x: number) => (x > 0 && x < 1 ? Math.sin(Math.PI * x) * (1 - 1.6 * x) * 1.6 : 0);
  const spring = eased(d, -0.2, 0.2) * (1 - eased(d, 0.5, 1.6)), A = ANTICS, k = dir * amount;
  H.pitch += k * (A.kick * kick - A.crouch * crouch - A.over * over);
  H.heave += k * A.dip * (0.5 * spring - crouch);
  H.stretch += amount * A.stretch * (spring - crouch);
  H.spring = Math.max(H.spring, spring); H.jolt += k * (thrown((d + 0.2) / 1.9) - 0.6 * thrown((e + 0.6) / 1.9));
}
// The hull of a truck s metres along a town's path at speed v, `ends` whether it stops at the end of it.
export function hullOnPath(H: Hull, P: Path, s: number, v: number, ends: boolean): Hull {
  const c = P.route.climb, rear = eased(s, REAR_FROM, REAR_FROM + 0.3 * REAR_LEN) * (1 - eased(s, REAR_FROM + 0.45 * REAR_LEN, REAR_FROM + REAR_LEN)), left = P.length - s;
  H.bank = bankAt(P, s, v) * eased(hoverShare(Math.min(s, left)), 0, 1);
  H.pitch = ANTICS.rear * rear - ANTICS.brake * eased(left, BRAKE_LEN, ends ? 1.5 : 5) * (ends ? 1 : eased(left, 0, 4));
  H.jolt = 0;
  H.heave = 4.5 * ANTICS.rear * rear + 2.5 * HULL_HW * H.bank * H.bank;   // (its low end and its low side keep their height over a deck)
  H.stretch = ANTICS.stretch * rear; H.spring = rear;
  if (c && c.s1 > c.s0) actClimb(H, s, c.s0, c.s1, Math.sign(c.y1 - c.y0), 9);
  for (let t = c?.then, y = c?.y1 ?? 0; t; y = t.y1, t = t.then) actClimb(H, s, t.s0, t.s1, Math.sign(t.y1 - y), 9);
  return H;
}
// The hull on the road in or out, climbing from the road or down to it, d metres from the town's gate.
export function hullOnRoad(H: Hull, d: number, lanes: number, inward: boolean) {
  H.over += roadClimb(lanes, d);
  const low = eased(roadClimb(lanes, d), 0.5, 4);
  if (inward) actClimb(H, -d, -ROAD_CLIMB_FAR, -ROAD_CLIMB_NEAR, 1, 16, low); else actClimb(H, d, ROAD_CLIMB_NEAR, ROAD_CLIMB_FAR, -1, 16, low);
}
// A truck stopped t seconds ago, coming level from its braking: from rest, and once a little past it.
export function hullRock(H: Hull, t: number) { H.pitch = -ANTICS.brake * (Math.cos(SETTLE_RATE * t) + SETTLE_FADE / SETTLE_RATE * Math.sin(SETTLE_RATE * t)) * Math.exp(-SETTLE_FADE * t); }
// Its hover at time t, `k` of it. Each way it moves has two waves, and no two keep time with each other. Now and
// then it sinks a little, longer and lower, and comes up again, as slowly as it bobs. (Quicker, it looks as if something heavy fell into it.)
export function hover(H: Hull, t: number, k: number) {
  const A = ANTICS, w = 2 * Math.PI * t / A.every, wave = (a: number, b: number, at: number) => 0.65 * Math.sin(w * a + at) + 0.35 * Math.sin(w * b + 2 * at);
  const n = Math.floor(t / A.sags), u = Math.max(0, t - A.sags * n - 1 - Math.sin(2.4 * n));   // (s since its last one began, a little early or late)
  const sink = k * (u < A.slow ? Math.sin(Math.PI * u / A.slow) ** 2 : 0);
  H.heave += k * A.bob * wave(1, 0.43, 0) - A.sag * sink; H.bank += k * A.sway * wave(0.61, 1.27, 1.1);
  H.pitch += k * A.nod * wave(0.77, 0.34, 2.3); H.yaw += k * A.turn * wave(0.47, 0.89, 4);
  H.stretch += A.squash * sink;
}
export const hoverBy = (d: number) => eased(hoverShare(d), 0, 1);

// Whether the line from a to b goes through a deck, or comes within `near` metres over or under one at a.
// (The decks are ground, which the camera's map leaves out.)
interface AirSpot { x: number; y: number; z: number }
export function deckAcross(decks: Ground, a: AirSpot, b: AirSpot, near = 0): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  let last = 0, over = 0;
  for (let i = 0; i <= n; i++) {
    const u = i / Math.max(1, n), H = decks.at(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u), d = a.y + (b.y - a.y) * u - H;
    if (H > 0 && ((i === 0 && Math.abs(d) < near) || (H === last && d > 0 !== over > 0))) return true;
    last = H; over = d;
  }
  return false;
}
// The middle of a town's blocks.
const mids = new WeakMap<CityGraph, { x: number; z: number }>();
export function townMiddle(G: CityGraph): { x: number; z: number } {
  let m = mids.get(G);
  if (!m) { const n = G.blocks.length || 1; mids.set(G, m = { x: G.blocks.reduce((s, b) => s + b.cx / n, 0), z: G.blocks.reduce((s, b) => s + b.cz / n, 0) }); }
  return m;
}

// What the camera's map takes as hanging in a flown town's tile (occlusion.ts): all of it but the
// signals over its junctions, which a camera may look through.
export function flownOverhead(G: CityGraph, cx: number, cz: number, size: number): Overhead[] {
  const out: Overhead[] = [], x0 = cx * size, z0 = cz * size;
  for (const n of G.nodes) if (n.x > x0 - 14 && n.x < x0 + size + 14 && n.z > z0 - 14 && n.z < z0 + size + 14) out.push({ x0: n.x - x0 - 13, z0: n.z - z0 - 13, x1: n.x - x0 + 13, z1: n.z - z0 + 13, open: true });
  return [...out, { x0: -size, z0: -size, x1: 2 * size, z1: 2 * size, open: false }];
}
