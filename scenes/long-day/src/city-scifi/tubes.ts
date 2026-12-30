// The people tubes of a flown town (docs/long-day-cities.md, "How a flown town is laid out"): where they run, and who is where in them at
// a moment. The town's file gives the points a tube goes through (flight.ts FlownTown.tubes). This
// module rounds its corners, works out what of the streets it hangs over, and sends its riders along
// it. tubeview.ts draws them. All of it is a function of the town and the time, so a scrubbed frame
// shows the same riders.
//
// Everybody in a tube goes at the same speed, one way, from its first point to its last. The whole tube
// slows to a stand now and then, as a queue does.
import { hash2 } from "../rng.ts";
import type { Hanging } from "../flight.ts";

// A tube through the points `at`, in the town file's x and z with y over the lanes, all on its middle line.
// Its points go on into the buildings at its ends. `ends` is where its glass is cut there: how far along it the glass begins,
// just inside the wall, and how long the socket is that it comes out of, then the same for where it stops. A socket of 0
// is an end on another tube's middle line, where a joint is drawn. `post` marks a thin pipe for freight.
export interface TubeRun { at: [x: number, y: number, z: number][]; ends?: [from: number, socket: number, to: number, socket: number]; post?: boolean }

// The glass has eight sides, one of them flat underfoot. These are the distances from its middle to its sides (m).
export const GLASS_R = 1.42, PIPE_R = 0.4;
// The distance from the middle to the outside of the collars, half the length of the drum over a joint, and to the outside of the socket in a wall.
export const COLLAR_R = 1.6, PIPE_COLLAR_R = 0.48, JOINT_HALF = 2.2, SOCKET_R = 1.9;
export const SOCKET_BACK = 0.2;   // how far into a socket its dark back is, as a share of the socket's length
export const RIDER_CLEAR = 0.1;   // m: nothing in a tube comes nearer to its glass (test/tuberiders.ts)
const TUBE_BEND = 9, PIPE_BEND = 6;     // m: how gently they turn
const RING_ANGLE = 0.16, RING_LEN = 24;   // the most a length of glass turns (radians), and how long it is at most (m)

export interface TubePlace { x: number; y: number; z: number; tx: number; ty: number; tz: number }   // (a point on the middle line, and the way on)
type TubeP3 = [number, number, number];
const tubeLess = (a: TubeP3, b: TubeP3): TubeP3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], tubeDot = (a: TubeP3, b: TubeP3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const tubeOn = (p: TubeP3, d: TubeP3, k: number): TubeP3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const tubeUnit = (a: TubeP3): TubeP3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// A piece of a tube's middle line from s0 on: straight from p along u, or an arc of radius r that begins at p along u and turns towards n.
interface TubePiece { s0: number; len: number; p: TubeP3; u: TubeP3; n: TubeP3; r: number }
export class TubeLine {
  readonly length: number;
  readonly pieces: TubePiece[] = [];
  readonly rings: number[] = [];     // where along it the glass has its corners (m)
  readonly mouths: [number, number]; // how far from each end the socket or the joint reaches
  private readonly from: number;
  readonly mid: TubeP3; readonly reach: number;   // a ball round all of it
  constructor(readonly run: TubeRun, lift = 0) {
    const P = run.at.map(([x, y, z]): TubeP3 => [x, y + lift, z]), bend = run.post ? PIPE_BEND : TUBE_BEND;
    let s = 0, from = P[0];
    const put = (len: number, p: TubeP3, u: TubeP3, n: TubeP3, r: number) => { if (len > 1e-6) { this.pieces.push({ s0: s, len, p, u, n, r }); s += len; } };
    for (let i = 1; i < P.length; i++) {
      const u = tubeUnit(tubeLess(P[i], P[i - 1]));
      if (i === P.length - 1) { put(Math.hypot(...tubeLess(P[i], from)), from, u, u, 0); break; }
      const w = tubeUnit(tubeLess(P[i + 1], P[i])), c = Math.min(1, Math.max(-1, tubeDot(u, w))), turn = Math.acos(c);
      if (turn < 1e-3) continue;
      const share = (j: number, end: boolean) => Math.hypot(...tubeLess(P[j], P[j - 1])) * (end ? 1 : 0.5);
      const cut = Math.min(bend * Math.tan(turn / 2), share(i, i === 1), share(i + 1, i + 1 === P.length - 1)), r = cut / Math.tan(turn / 2);
      const p = tubeOn(P[i], u, -cut);
      put(Math.hypot(...tubeLess(p, from)), from, u, u, 0);
      put(r * turn, p, u, tubeUnit(tubeOn(w, u, -c)), r);
      from = tubeOn(P[i], w, cut);
    }
    const E = run.ends, lo0 = E ? E[0] : 0, hi0 = E ? Math.min(s, E[2]) : s;
    this.from = lo0; this.length = hi0 - lo0; this.mouths = E ? [E[1] || COLLAR_R, E[3] || COLLAR_R] : [0, 0];
    this.rings.push(0);
    for (const q of this.pieces) { const n = Math.max(1, Math.ceil(q.r ? q.len / q.r / RING_ANGLE : q.len / RING_LEN)); for (let k = 0; k < n; k++) { const at = q.s0 + q.len * k / n - lo0; if (at > 0.01 && at < this.length - 0.01) this.rings.push(at); } }
    this.rings.push(this.length);
    const lo: TubeP3 = [Infinity, Infinity, Infinity], hi: TubeP3 = [-Infinity, -Infinity, -Infinity];
    for (const p of P) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    this.mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    this.reach = Math.hypot(...tubeLess(hi, lo)) / 2 + 2;
  }
  at(s: number, out: TubePlace): TubePlace {
    const Q = this.pieces; s += this.from;
    let i = 0; while (i + 1 < Q.length && s >= Q[i + 1].s0) i++;
    const { s0, p, u, n, r } = Q[i], d = s - s0;
    const a = r ? d / r : 0, f = r ? r * Math.sin(a) : d, g = r ? r * (1 - Math.cos(a)) : 0, c = r ? Math.cos(a) : 1, k = r ? Math.sin(a) : 0;
    out.x = p[0] + u[0] * f + n[0] * g; out.y = p[1] + u[1] * f + n[1] * g; out.z = p[2] + u[2] * f + n[2] * g;
    out.tx = u[0] * c + n[0] * k; out.ty = u[1] * c + n[1] * k; out.tz = u[2] * c + n[2] * k;
    return out;
  }
}

// What the tubes put over the streets, as boxes for the planner that keeps climbing trucks clear of them (flight.ts).
// `streets` and `nodes` are the town file's.
export function tubeHanging(runs: readonly TubeRun[], streets: readonly { a: number; b: number }[], nodes: readonly { id: number; x: number; z: number }[]): Hanging[] {
  const out: Hanging[] = [], at = new Map(nodes.map((n) => [n.id, n])), q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }, OVER = 13.5, BOX = 5;
  for (const run of runs) {
    const L = new TubeLine(run), m = run.post ? PIPE_COLLAR_R : COLLAR_R;
    streets.forEach((st, street) => {
      const a = at.get(st.a)!, b = at.get(st.b)!, len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      let H: Hanging | null = null;
      for (let s = 0; s <= L.length + 0.99; s++) {
        L.at(Math.min(s, L.length), q);
        const u = (q.x - a.x) * dx + (q.z - a.z) * dz, n = (q.z - a.z) * dx - (q.x - a.x) * dz;
        if (u < -m || u > len + m || Math.abs(n) > OVER) { H = null; continue; }
        const w: Hanging | null = H && { street, a0: Math.min(H.a0, u - m), a1: Math.max(H.a1, u + m), n0: Math.min(H.n0, n - m), n1: Math.max(H.n1, n + m), y0: Math.min(H.y0, q.y - m), y1: Math.max(H.y1, q.y + m) };
        // (A box is long one way at most, so that a tube that turns or dives does not fill the street with one.)
        if (w && w.y1 - w.y0 < BOX && (w.a1 - w.a0 < BOX || w.n1 - w.n0 < BOX)) Object.assign(H!, w);
        else out.push(H = { street, a0: u - m, a1: u + m, n0: n - m, n1: n + m, y0: q.y - m, y1: q.y + m });
      }
    });
  }
  return out;
}

// Where other tubes' ends meet the middle line of tube i: how far along it (m).
export function tubeJoints(lines: readonly TubeLine[], i: number): number[] {
  const out: number[] = [], q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }, B = lines[i];
  lines.forEach((A, j) => {
    if (j === i || !!A.run.post !== !!B.run.post || Math.hypot(A.mid[0] - B.mid[0], A.mid[1] - B.mid[1], A.mid[2] - B.mid[2]) > A.reach + B.reach) return;
    for (const e of [0, A.length]) {
      const { x, y, z } = A.at(e, q); let best = 1, at = -1;
      if (Math.hypot(x - B.mid[0], y - B.mid[1], z - B.mid[2]) > B.reach) continue;
      for (let s = 0; s <= B.length; s += 0.5) { B.at(s, q); const d = Math.hypot(q.x - x, q.y - y, q.z - z); if (d < best) { best = d; at = s; } }
      if (at > 1 && at < B.length - 1) out.push(at);
    }
  });
  return out;
}

// ---- who is in them ------------------------------------------------------------------------------
// The riders, by the names of their models (riders.ts), and how often each comes along. A large passenger is followed by a queue.
export const RIDER_ODDS: [id: string, weight: number][] = [["ptReader", 2.4], ["ptWaiter", 1.5], ["ptEater", 1.8], ["ptSleeper", 1.5], ["ptDog", 1.5], ["ptRobot", 1.5], ["ptVisitor", 1], ["ptLarge", 1.1]];
export const POST_ODDS: [id: string, weight: number][] = [["ptParcel", 3], ["ptCapsule", 3], ["ptStick", 0.6]];
const QUEUE = ["ptWaiter", "ptReader", "ptWaiter"], QUEUE_FIRST = 2.7, QUEUE_NEXT = 2.3;   // m
const FLIPPED = 0.3;         // the share of readers who travel upside down
const EMPTY = 0.15;          // the share of places nobody is in
const RIDER_GAP = 21, PIPE_GAP = 13;        // m from one place to the next
export const RIDER_V = 5, PIPE_V = 9;       // m/s
const WAIT_EVERY = 31, WAIT = 3.4;   // s from one stand to the next, and how much time each takes up
export const RIDER_HALF = 1.2, POST_HALF = 0.5;   // m: more than the longest of them reaches from its middle, in a tube and in a freight pipe (test/tuberiders.ts)
const BACK_HIDES = 0.4;   // m: how far past a socket's back a rider's body is drawn, so that the end of it doesn't show in front of the back in a bend
// (`back` and `front` are how far behind and ahead of its middle a rider is drawn, in m: less than its length where it goes through the back of a socket.)
export interface TubeGuest { id: string; s: number; back: number; front: number; flip: boolean; seed: number }

// How far a tube's riders have come by time t (m).
function tubeFlow(line: TubeLine, id: number, t: number): number {
  const v = (line.run.post ? PIPE_V : RIDER_V) * (0.88 + 0.24 * hash2(id, 1, 0x7b)), at = t + 97 * hash2(id, 2, 0x7b);
  if (line.run.post) return v * at;
  const n = Math.floor(at / WAIT_EVERY), u = Math.min(1, Math.max(0, (at - n * WAIT_EVERY - 12) / (1.5 * WAIT)));
  return v * (at - WAIT * (n + u * u * (3 - 2 * u)));
}
function riderDrawn(odds: [string, number][], r: number): string {
  let k = r * odds.reduce((a, o) => a + o[1], 0);
  for (const [id, w] of odds) if ((k -= w) < 0) return id;
  return odds[0][0];
}
// Where the backs of a tube's sockets are along it. A rider goes through a back at its full size, and what is past it isn't
// drawn, since some of the walls that tubes go into are thinner than a rider is long. An end without a socket is
// in the middle of a joint's drum, which hides a rider whose own middle is there: its back is put half a rider further on.
function tubeBacks(line: TubeLine, half: number): [first: number, last: number] {
  const E = line.run.ends, back = (socket: number) => socket ? socket * (1 - SOCKET_BACK) : half;
  return [back(E ? E[1] : 0), line.length - back(E ? E[3] : 0)];
}
// Who is in tube `id` at time t, each given to `put`. (The one object is used for all of them.)
const tubeGuest: TubeGuest = { id: "", s: 0, back: 0, front: 0, flip: false, seed: 0 };
export function tubeGuests(line: TubeLine, id: number, t: number, put: (g: TubeGuest) => void) {
  const post = !!line.run.post, gap = post ? PIPE_GAP : RIDER_GAP, came = tubeFlow(line, id, t), half = post ? POST_HALF : RIDER_HALF, [first, last] = tubeBacks(line, half), from = first - half, to = last + half, tail = QUEUE_FIRST + QUEUE_NEXT * QUEUE.length;
  const show = (who: string, s: number, seed: number, flip: boolean) => { if (s < from || s > to) return; tubeGuest.back = s - first + BACK_HIDES; tubeGuest.front = last - s + BACK_HIDES; tubeGuest.id = who; tubeGuest.s = s; tubeGuest.seed = seed; tubeGuest.flip = flip; put(tubeGuest); };
  for (let n = Math.floor((came - to - tail) / gap); n <= (came - from) / gap; n++) {
    const h = (k: number) => hash2(n, id, 0x7be + k);
    if (h(0) < EMPTY) continue;
    const s = came - (n + 0.35 * h(1)) * gap, who = riderDrawn(post ? POST_ODDS : RIDER_ODDS, h(2)), seed = 1000 * h(3);
    show(who, s, seed, who === "ptReader" && h(4) < FLIPPED);
    if (who === "ptLarge") QUEUE.forEach((q, i) => show(q, s - QUEUE_FIRST - QUEUE_NEXT * i, seed + 7.3 * (i + 1), false));
  }
}
