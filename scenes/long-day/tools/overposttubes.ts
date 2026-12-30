// Lays out Overpost's people tubes and freight pipes (docs/long-day-cities.md; src/city-scifi/tubes.ts) round its blocks and
// buildings, for tools/overposttown.ts. It gives the same tubes for the same town.
//
// A line comes out of a building, or over the street from the one across, goes along one side of a street over the
// walkway for two to four blocks and into another building. It goes up and down as it passes from block to block.
// Some lines have a branch over the street, and some a freight pipe under them. A bridge is a short tube straight over a
// street. Every tube keeps these rules:
// 1. Over a street's lanes it is in one of the gaps between the heights ships fly at (OT_GAPS).
// 2. Along a walkway it is higher over the deck than a ship at a tube stop, and further in than a ship in the kerb lane.
// 3. Over a street it is OT_DOOR or more along it from every door where a ship would hover at its height.
// 4. It is OT_APART or more from every other tube but the one it joins, touches nothing in the town, and each end of it
//    stops in a socket at the first wall it meets (tubeSockets).
import type { TownSolid, TownWalls } from "./townsolid.ts";
import type { TubePlace, TubeRun } from "../src/city-scifi/tubes.ts";
import { COLLAR_R, GLASS_R, PIPE_COLLAR_R, PIPE_R, SOCKET_R, TubeLine } from "../src/city-scifi/tubes.ts";
import { frontPt } from "../src/shapes.ts";
import { recipeOf } from "../src/contents.ts";
import type { RecipeRow } from "../src/contents.ts";
import { hash2 } from "../src/rng.ts";

type OtPoint = [x: number, y: number, z: number];
export interface TubeTown { seed: number; blocks: readonly { k: [number, number] }[]; levels: readonly number[]; closed: ReadonlySet<number>; adrift: ReadonlySet<number>; doors: readonly OtDoor[][]; solid: TownWalls; room?: TownSolid; lanes: number }   // (adrift: the blocks with a building in OT_ADRIFT. room: the air kept clear for ships at the tube stops, tools/flownstands.ts)
// A door in the world's plan.
export interface OtDoor { x: number; z: number }

const OT_GAPS = [-5, 9, 23, 37];     // m over the lanes: the middle of a tube over a street
const OT_N = 11, OT_IN = 9;         // m: from the middle of a street to a tube along it, and how far from there a wall may be
const OT_ENDS = [18, 42, 20, 40, 22, 38, 24, 36, 26, 34, 28, 32, 30];   // m along a block's side: where a tube goes into it, the first that suits
// What a line tries in turn, until nothing is in its way: how high it goes over its deck (m), and which of the places that suit its ends.
const OT_TRIES = [16, 18, 14].flatMap((up) => [0, 1, 2].map((nth) => [up, nth]));
const OT_TURN = 4.6;                 // m: the least radius a line turns into its own building with
const OT_LIP = 0.6, OT_SILL = 0.4, OT_SLOPE = 1.7;   // m: how far a socket stands out from its wall, how far the glass goes into it, and how much nearer one side of it a wall may be than the other
const OT_FLAT = 0.12, OT_SHORT = 1.2;   // m: how much nearer than its middle a wall may be at a socket's sides, and how far short of OT_TURN, to be a first choice (ends)
const OT_SLANT = 8;                  // m: how much further along its street one end of a bridge is than the other, at most
const OT_CLIMB = 9.5;                // m: the most it rises or falls between a block and the street by it
const OT_RAMP = 16, OT_CORNER = 10;  // m: the length of a rise or fall, and how far from the middle of a crossing street it ends
const OT_PIPE = 2.5, OT_APART = 4.2; // m: how far under a line its freight pipe is, or over it where there is no room under it, and tubes' middles from each other
const OT_DOOR = 20, OT_HOVERS = 9;   // m (a ship at a tube stop hovers with its middle this high over the deck)
const OT_ADRIFT = new Set(["powChoir"]);   // the buildings whose floors move, so that no tube ends in one
const OT_LINES = 0.27, OT_BRIDGES = 0.3;  // how many lines and bridges there are to a block
const OT_BRANCH = 0.6, OT_POST = 0.85;     // the share of lines with a branch, where there is room for one, and with a freight pipe

// A town as its tubes are laid in it. The blocks with a dock have no tube by them.
export function tubeTown(solid: TownWalls, lanes: number, seed: number, blocks: readonly { k: [number, number]; doors?: readonly { side: number; a: number; n: number }[] }[], levels: readonly number[], rows: Record<number, readonly unknown[]>): TubeTown {
  const closed = new Set(blocks.flatMap((_, i) => (rows[i] ?? []).some((row) => (recipeOf(row as RecipeRow) as { k: string }).k === "dock") ? [i] : []));
  const adrift = new Set(blocks.flatMap((_, i) => (rows[i] ?? []).some((row) => OT_ADRIFT.has((recipeOf(row as RecipeRow) as { type?: string }).type ?? "")) ? [i] : []));
  const doors = blocks.map((b) => (b.doors ?? []).map((d) => { const [x, z] = frontPt(d.side, d.a, d.n); return { x: x + b.k[0] * 60, z: z + b.k[1] * 60 }; }));
  return { seed, blocks, levels, closed, adrift, doors, solid, lanes };
}

const otSpot = (): TubePlace => ({ x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 });
// Where the glass of a run (without `ends` yet) is cut and its sockets go. From its middle, nine lines go along it each way:
// its middle line, and eight as far out as its sockets. Each stops at the first wall in its way, and the socket reaches from
// OT_LIP before the first of them to OT_SILL past the last. It is null when a line meets nothing, when the walls it meets are
// further apart than a socket hides (at a corner, or a sign), when there is no room in a building behind them, or when
// something else touches the tube on its way. `joined` is for a branch, whose first end is on another tube.
export function tubeSockets(at: TubeRun["at"], post: boolean, walls: TownWalls, lanes: number, joined = false): TubeRun["ends"] | null {
  const L = new TubeLine({ at, post }, lanes), q = otSpot(), R = post ? SOCKET_R * PIPE_R / GLASS_R : SOCKET_R, r = (post ? PIPE_COLLAR_R : COLLAR_R) + 0.15;
  const rim = (s: number) => { L.at(s, q); const f = Math.hypot(q.tx, q.tz) || 1, z = [-q.tz / f, 0, q.tx / f], y = [-q.ty * z[2], f, q.ty * z[0]]; return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const c = k ? R * Math.cos(k * Math.PI / 4) : 0, d = k ? R * Math.sin(k * Math.PI / 4) : 0; return [q.x + z[0] * c + y[0] * d, q.y + y[1] * d, q.z + z[2] * c + y[2] * d]; }); };
  const cut: [number, number][] = [];
  for (const way of [-1, 1]) {
    if (joined && way < 0) { cut.push([0, 0]); continue; }
    const met: (number | null)[] = Array(9).fill(null); let s = joined ? COLLAR_R + 0.5 : L.length / 2, was = rim(s);
    for (; way < 0 ? s > 0 : s < L.length; ) {
      const to = Math.min(L.length, Math.max(0, s + way * 0.5)), now = rim(to);
      was.forEach((p, k) => { if (met[k] === null) { const d = walls.first(p, now[k]); if (d !== null) met[k] = s + way * Math.min(d, 0.5); } });
      was = now; s = to; if (met.every((m) => m !== null)) break;
    }
    if (met.some((m) => m === null)) return null;
    const near = way < 0 ? Math.max(...met as number[]) : Math.min(...met as number[]), far = way < 0 ? Math.min(...met as number[]) : Math.max(...met as number[]);
    if (Math.abs(near - far) > OT_SLOPE * (post ? PIPE_R / GLASS_R : 1)) return null;
    const end = far + way * OT_SILL; if (end < 0 || end > L.length) return null;
    L.at(end, q); if (!walls.inside(q.x, q.y, q.z)) return null;
    for (let d = L.length / 2; way < 0 ? d > near + 1.5 : d < near - 1.5; d += way * 0.7) { if (joined && d < 2.5) continue; L.at(d, q); if (walls(q.x - r, q.y - r, q.z - r, q.x + r, q.y + r, q.z + r)) return null; }
    cut.push([end, Math.abs(end - near) + (post ? 0.5 : OT_LIP)]);
  }
  const cm = (v: number) => Math.round(v * 100) / 100;
  return [cm(cut[0][0]), cm(cut[0][1]), cm(cut[1][0]), cm(cut[1][1])];
}
// Whether tube L is clear of `solid`, but for the 8 m at each of its ends.
function tubeFree(L: TubeLine, solid: TownSolid): boolean {
  const q = otSpot(), r = (L.run.post ? PIPE_COLLAR_R : COLLAR_R) + 0.15;
  for (let s = 8; s < L.length - 8; s += 0.7) { L.at(s, q); if (solid(q.x - r, q.y - r, q.z - r, q.x + r, q.y + r, q.z + r)) return false; }
  return true;
}

export function overpostTubes(T: TubeTown): TubeRun[] {
  const byKey = new Map(T.blocks.map((b, i) => [b.k.join(), i])), out: TubeRun[] = [], points: OtPoint[][] = [], used = new Set<string>();
  const samples = (run: TubeRun): OtPoint[] => { const L = new TubeLine(run), q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }; return Array.from({ length: Math.floor(L.length) + 1 }, (_, s) => { L.at(s, q); return [q.x, q.y, q.z] as OtPoint; }); };
  const clear = (P: OtPoint[]) => points.every((Q) => Math.hypot(Q[0][0] - P[0][0], Q[0][2] - P[0][2]) > 700 || P.every((p) => Q.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > OT_APART)));
  // The run with its sockets, or null when it doesn't fit.
  const fitted = (at: OtPoint[], post = false, joined = false): TubeRun | null => {
    if (T.room && !tubeFree(new TubeLine({ at, post }, T.lanes), T.room)) return null;
    const ends = tubeSockets(at, post, T.solid, T.lanes, joined);
      return ends ? { at, ends, ...(post ? { post } : {}) } : null;
  };
  const add = (run: TubeRun, P: OtPoint[]) => { out.push(run); points.push(P); };

  // Every side of a row of blocks as a street it could go along: `along` is the axis, `side` the side of the row (its street
  // is at -1 or +1 of it), and u is how far along the axis a point is, from the middle of the street before block k.
  interface Way { alongX: boolean; side: number; k: number; row: number; at: number }
  const block = (w: Way, j: number, over = 0) => byKey.get(w.alongX ? `${w.k + j},${w.row + over}` : `${w.row + over},${w.k + j}`);
  const place = (w: Way, u: number, n: number, y: number): OtPoint => {   // (n: from the middle of the street, towards the row)
    const along = w.k * 60 + 9 + u, mid = w.row * 60 + (w.side < 0 ? 9 : 69), across = mid - w.side * n;
    return w.alongX ? [along, y, across] : [across, y, along];
  };
  // Whether a tube may go over the street of w at u and height y.
  const crosses = (w: Way, j: number, u: number, y: number) => {
    const [x, , z] = place(w, u, 0, y);
    return [0, w.side].every((o) => { const i = block(w, j, o); return i === undefined || Math.abs(T.levels[i] + OT_HOVERS - y) > 4 || T.doors[i].every((d) => Math.abs(w.alongX ? d.x - x : d.z - z) >= OT_DOOR || Math.abs(w.alongX ? d.z - z : d.x - x) > 15); });
  };
  // The places where a tube at height y can go into the block at j of w, over the street from it with `over`: where along it, and how far from the middle of the street.
  const holds = new Map<string, [u: number, n: number, poor: number][]>();
  const ends = (w: Way, j: number, y: number, over: boolean) => {
    const i = block(w, j, over ? w.side : 0), id = `${w.alongX}|${w.side}|${w.row}|${w.k + j}|${y}|${over}`, had = holds.get(id); if (had) return had;
    const list: [number, number, number][] = [], poor: [number, number, number][] = [];
    if (i === undefined || T.closed.has(i) || (T.adrift.has(i) && y > T.levels[i])) { holds.set(id, list); return list; }
    for (const u of OT_ENDS) {
      if (over && !crosses(w, j, u, y)) continue;
      // (From over the walkway, in towards the building.)
      const y0 = T.lanes + y, dir = over ? -1 : 1, from = place(w, u, dir * OT_N, y0), wall = T.solid.first(from, place(w, u, dir * (OT_N + OT_IN), y0));
      if (wall === null) continue;
      const [x, , z] = place(w, u, dir * (OT_N + wall + OT_SILL), y0); if (!T.solid.inside(x, y0, z)) continue;
      // (A flat wall without a drainpipe comes first, and one that a turn into it is square to.)
      const flat = [[-1.8, 0], [1.8, 0], [0, -1.8], [0, 1.8]].every(([a, b]) => { const d = T.solid.first(place(w, u + a, dir * OT_N, y0 + b), place(w, u + a, dir * (OT_N + OT_IN), y0 + b)); return d !== null && Math.abs(d - wall) < OT_FLAT; });
      const good = flat && (over || wall > OT_TURN - OT_SHORT); (good ? list : poor).push([u, dir * (OT_N + Math.max(over ? 0 : OT_TURN, wall + 1.8)), good ? 0 : 1]);
    }
    list.push(...poor); holds.set(id, list); return list;
  };
  const ways: Way[] = [];
  T.blocks.forEach((b, i) => { for (const alongX of [true, false]) for (const side of [-1, 1]) ways.push({ alongX, side, k: b.k[alongX ? 0 : 1], row: b.k[alongX ? 1 : 0], at: hash2(i, (alongX ? 2 : 0) + (side + 1) / 2, T.seed, 0x70be) }); });
  ways.sort((a, b) => a.at - b.at);
  const street = (w: Way, j: number) => `${w.alongX}|${w.side < 0 ? w.row : w.row + 1}|${w.k + j}`;
  const gapOf = (level: number) => OT_GAPS[(level + 14) / 14 + 1];   // (the first gap high enough over a deck)

  const lines = Math.round(OT_LINES * T.blocks.length), bridges = Math.round(OT_BRIDGES * T.blocks.length);
  // (Each way is tried at every length, its own first. The first tries leave a block between lines along the same side of a street.)
  for (const [w, go] of OT_TRIES.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]).flatMap((go) => ways.map((w): [Way, number] => [w, go]))) {
    if (out.filter((r) => !r.post && r.at.length > 3).length >= lines) break;
    const r = (salt: number) => hash2(Math.floor(w.at * 1e9), salt + 40 * go, 0x11e), many = 2 + (Math.floor(3 * hash2(Math.floor(w.at * 1e9), 0, 0x11e)) + go) % 3;
    const [up0, nth] = OT_TRIES[Math.floor(go / 3)], row = Array.from({ length: many }, (_, j) => block(w, j));
    if (row.some((i) => i === undefined || T.closed.has(i)) || [...(go < 3 ? [-1, many] : []), ...row.keys()].some((j) => used.has(street(w, j)))) continue;
    // Its ends: into its own row, or over the street, which one of them does when it can. The branch leaves a block of its own.
    const level = row.map((i) => T.levels[i!]), h: number[] = level.map((l) => l + up0), turns = [0, many - 1].map((j, e) => {
      // (Its first end is in the block's first half, and its last in the second.)
      const far = gapOf(level[j]), at = (over: boolean, y: number) => ends(w, j, y, over).filter(([u]) => e ? u >= 30 : u <= 30)[nth];
      const over = far === undefined ? undefined : at(true, far), own = at(false, h[j]), across = !!over && (!own || r(1 + e) < 0.55), to = across ? over : own;
      return to && { j, across, u: 60 * j + to[0], n: to[1] };
    });
    if (!turns[0] || !turns[1]) continue;
    for (const e of turns) if (e!.across) h[e.j] = gapOf(level[e.j]);
    const over: number[] = [];   // (its height over each street it crosses)
    for (let j = 0; j + 1 < many; j++) over.push([...OT_GAPS].sort((a, b) => Math.abs(a - h[j]) + Math.abs(a - h[j + 1]) - Math.abs(b - h[j]) - Math.abs(b - h[j + 1]) || (r(5 + j) < 0.5 ? a - b : b - a))[0]);
    if (over.some((y, j) => Math.abs(y - h[j]) > OT_CLIMB || Math.abs(y - h[j + 1]) > OT_CLIMB)) continue;
    const at: OtPoint[] = [place(w, turns[0].u, turns[0].n, h[0]), place(w, turns[0].u, OT_N, h[0])];
    over.forEach((y, j) => {
      const u = 60 * (j + 1), up = Math.abs(y - h[j]) > 0.1, down = Math.abs(y - h[j + 1]) > 0.1;
      if (up) at.push(place(w, u - OT_CORNER - OT_RAMP, OT_N, h[j]), place(w, u - OT_CORNER, OT_N, y));
      if (down) at.push(place(w, u + OT_CORNER, OT_N, y), place(w, u + OT_CORNER + OT_RAMP, OT_N, h[j + 1]));
    });
    at.push(place(w, turns[1].u, OT_N, h[many - 1]), place(w, turns[1].u, turns[1].n, h[many - 1]));
    const P = samples({ at }), run = clear(P) ? fitted(at) : null;
    if (!run) continue;
    add(run, P); for (let j = 0; j < many; j++) used.add(street(w, j));
    for (const off of r(9) < OT_POST ? [-OT_PIPE, OT_PIPE] : []) { const post = fitted(at.map(([x, y, z]): OtPoint => [x, y + off, z]), true); if (post) { add(post, samples(post)); break; } }
    // (A branch over the street, where the line is at a gap's height for all of a block.)
    if (r(10) < OT_BRANCH) for (let j = 0; j < many; j++) for (const [u, n] of ends(w, j, h[j], true)) {
      const y = h[j];
      if (!OT_GAPS.includes(y) || u < turns[0].u + 6 - 60 * j || u > turns[1].u - 6 - 60 * j || (over[j - 1] ?? y) !== y || (over[j] ?? y) !== y) continue;
      const to = [place(w, 60 * j + u, OT_N, y), place(w, 60 * j + u, n, y)], B = samples({ at: to }), b = !used.has(`${street(w, j)}|branch`) && clear(B.slice(6)) ? fitted(to, false, true) : null;
      if (!b) continue;
      used.add(`${street(w, j)}|branch`); add(b, B); j = many; break;
    }
  }
  let made = 0;
  for (const w of [...ways].reverse()) {
    if (made >= bridges) break;
    if (used.has(street(w, 0))) continue;
    for (const y of OT_GAPS) for (const [u, n] of ends(w, 0, y, true)) {
      const own = ends(w, 0, y, false).reduce<[number, number, number] | undefined>((a, e) => Math.abs(e[0] - u) <= OT_SLANT && crosses(w, 0, e[0], y) && (!a || 100 * e[2] + Math.abs(e[0] - u) < 100 * a[2] + Math.abs(a[0] - u)) ? e : a, undefined);
      if (!own || used.has(street(w, 0))) continue;
      // (It leaves each wall square, and slants between.)
      const at = [place(w, own[0], own[1], y), ...(own[0] === u ? [] : [place(w, own[0], OT_N, y), place(w, u, -OT_N, y)]), place(w, u, n, y)], P = samples({ at }), run = clear(P) ? fitted(at) : null;
      if (run) { add(run, P); used.add(street(w, 0)); made++; }
    }
  }
  return out;
}
