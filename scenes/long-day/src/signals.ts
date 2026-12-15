// Traffic signals. Every signalled intersection cycles through its phases (one per pair of
// opposite approaches, citygraph.ts), each green for SIG_GREEN, yellow for SIG_YELLOW, then all
// red for the rest of its SIG_SLOT, with its own offset (a hash of its key), so a light's state is
// a pure function of journey time: the driving code asks signalState() and the lamps compute the
// same thing in their vertex shader. Lamps (signallamps.ts) are ordinary geometry in each chunk's lamp batch,
// tagged with (offset, phase, phases, colour); nothing is updated per frame except uniforms. On
// the old grid (two phases): east-west green from 0 to 10 s, yellow to 12.5, all red to 13, then
// north-south the same, a 26 s cycle.
import { hash2 } from "./rng.ts";
import { CURB_H } from "./grid.ts";
import type { CityGraph, CNode } from "./citygraph.ts";
import { inPoly, polyDist, sidewalkCorner } from "./citygraph.ts";
import { STOP_BACK, Path, LANE_KERB, LANE_INNER } from "./route.ts";
import { SPECS } from "./truckspec.ts";

export const SIG_GREEN = 10, SIG_YELLOW = 2.5;
export const SIG_SLOT = 13;
export const SIGNAL_CYCLE = 2 * SIG_SLOT;            // a two-phase intersection's cycle
export const SIGNAL_WRAP = 12 * SIG_SLOT;                   // what the lamps' time wraps at: a whole number of cycles of 2, 3 or 4 phases
export type SignalColor = "green" | "yellow" | "red";
export const signalCycle = (n: CNode) => Math.max(2, n.phases) * SIG_SLOT;
export function signalOffset(n: CNode, seed: number) {
  const k = n.sigKey, C = signalCycle(n);
  return k ? (hash2(k[0], k[1], seed, 0x51c) * C + k[2]) % C : hash2(n.kx, n.kz, seed, 0x51c) * C;
}
// Lights too close together to stop between (the street between them shorter than a bus and a
// little: one stopped at the far light has its tail in the near junction, traffic.ts redBeyond)
// work as one: the far one's phase for that street green with the near one's, both ways along it,
// as one controller runs them. (Apart, each with its own offset, their greens may never meet, and
// a car waits through two lights' cycles at the first, its queue behind it.) Only lights of as many
// phases: their cycles must be the same length to keep in step. Linked in a chain
// from the first of each, each keyed by that one's key, its offset on by the phases between.
// Whether light a's phase pa and light b's phase pb are green together, always: lights of as many
// phases whose offsets differ by the phases between (linkSignals lines a short street's two ends up
// so). Two lights merely in one chain aren't: a third short street between two of them isn't lined up.
export function signalsInStep(a: CNode, pa: number, b: CNode, pb: number, seed: number) {
  if (a === b || a.phases !== b.phases || (!a.sigKey && !b.sigKey)) return false;
  const C = signalCycle(a), d = ((signalOffset(b, seed) - signalOffset(a, seed) - (pb - pa) * SIG_SLOT) % C + C) % C;
  return d < 1e-6 || C - d < 1e-6;
}
const LINK_ROOM = 18;   // m: the most clear street between the two junctions' mouths for which they are linked
export function linkSignals(G: CityGraph) {
  for (const N of G.nodes) if (N.control === "signal") delete N.sigKey;
  const root = new Map<number, [number, number, number]>();   // node -> its chain's first key, and seconds on from it
  for (const A of G.nodes) {
    if (A.control !== "signal") continue;
    for (const [ai, a] of A.arms.entries()) {
      const st = G.streets[a.street], B = G.nodes[a.end === 0 ? st.n1 : st.n0];
      if (B === A || B.control !== "signal" || B.phases !== A.phases || !st.inCity || st.ring) continue;
      const bi = B.arms.findIndex((b) => b.street === a.street && b.end !== a.end);
      if (bi < 0 || st.len - a.mouth - B.arms[bi].mouth > LINK_ROOM) continue;
      if (root.has(B.id)) continue;   // (B already in a chain, or the first of one: left as it is)
      const rA = root.get(A.id) ?? [A.kx, A.kz, 0];
      root.set(A.id, rA);
      const k: [number, number, number] = [rA[0], rA[1], rA[2] + (B.phaseOf[bi] - A.phaseOf[ai]) * SIG_SLOT + signalCycle(A) * 4];
      root.set(B.id, k); B.sigKey = k;
    }
  }
}
// The colour of `phase` at node n with no priority request, `t` seconds into its cycle.
function cycleColor(n: CNode, phase: number, time: number, seed: number): [SignalColor, number] {
  const t = (time + signalOffset(n, seed)) % signalCycle(n), slot = Math.floor(t / SIG_SLOT), w = t - slot * SIG_SLOT;
  return slot !== phase ? ["red", w] : w < SIG_GREEN ? ["green", w] : w < SIG_GREEN + SIG_YELLOW ? ["yellow", w] : ["red", w];
}

// Signal priority for the truck: as it comes up to a red light, the light usually changes for it
// (the other phases go yellow, then red, and the truck's way turns green), so it waits at only
// some of the reds a fixed cycle would give it. The journey decides (a function of its state, so
// it replays the same), and its requests (JourneyState.preempt) are passed to everyone who reads a
// light: the cross traffic, the pedestrians and the lamps (signallamps.ts setSignalPreempt).
// `ext`: the truck's green is held (it would have turned yellow before the truck got there).
// (x, z): the node's centre, for the lamps.
// `from`: the phase that was showing green or yellow when it was asked for (it goes yellow, then
// red; every other phase stays red). An `ext` request has none.
export interface SignalPreempt { node: number; x: number; z: number; phase: number; p0: number; p1: number; from?: number; ext?: boolean }
export const PREEMPT_CHANCE = 0.8;
export const PREEMPT_MAX = 3;            // requests held at once (the next lights come up fast)
export const PREEMPT_CLEAR = 5;   // s from a priority request to the truck's green: 2.5 s yellow, 2.5 s all-red
// The request in force at this node at `time`, if any.
const preemptAt = (prs: SignalPreempt[] | null, node: number, time: number) => prs?.find((p) => p.node === node && time >= p.p0 && time < p.p1 + 3) ?? null;
export function preemptState(prs: SignalPreempt[] | null, node: number, phase: number, time: number): SignalColor | null {
  const pr = preemptAt(prs, node, time);
  if (!pr) return null;
  if (pr.ext) return phase === pr.phase ? (time < pr.p1 ? "green" : time < pr.p1 + 2.5 ? "yellow" : "red") : "red";
  // (The truck's own phase turns green PREEMPT_CLEAR after the request: the others' yellow, then
  // an all-red while what crossed on the yellow clears the junction.)
  if (phase === pr.phase) return time < pr.p0 + PREEMPT_CLEAR ? "red" : time < pr.p1 ? "green" : time < pr.p1 + 2.5 ? "yellow" : "red";
  return time < pr.p0 + 2.5 && phase === pr.from ? "yellow" : "red";
}

export function signalState(n: CNode, phase: number, time: number, seed: number, pr: SignalPreempt[] | null): SignalColor {
  if (n.control !== "signal") return "green";
  const o = preemptState(pr, n.id, phase, time);
  if (o) return o;
  return cycleColor(n, phase, time, seed)[0];
}

// Seconds until this approach next turns green (0 if green now).
export function signalWait(n: CNode, phase: number, time: number, seed: number): number {
  if (n.control !== "signal") return 0;
  const C = signalCycle(n), t = (time + signalOffset(n, seed)) % C, start = phase * SIG_SLOT;
  if (t >= start && t < start + SIG_GREEN) return 0;
  return ((start - t) % C + C) % C;
}

// Seconds of green left for this approach (0 unless green now), with the truck's priority
// requests `pr` taken into account when given (as signalState does).
export function signalGreenLeft(n: CNode, phase: number, time: number, seed: number, pr: SignalPreempt[] | null = null): number {
  if (n.control !== "signal") return Infinity;
  const q = preemptAt(pr, n.id, time);
  if (q) return preemptState([q], n.id, phase, time) === "green" ? q.p1 - time : 0;
  const [c, w] = cycleColor(n, phase, time, seed);
  return c === "green" ? SIG_GREEN - w : 0;
}
// A cycle number for hashing decisions per pass of the lights.
export const signalCycleIndex = (n: CNode, time: number) => Math.floor(time / signalCycle(n));
// An all-way stop's sign posts, by approach (arm index): on the right-hand sidewalk STOP_POST_IN
// in from the kerb, just short of the stop line; or, where a way through the junction passes too near (a
// street bending on across it, its kerb lane over the corner), the nearest spot along the sidewalk
// that is clear of it, from in on the corner to a little past where it would stand, and only then
// further out. Where none is, it stays put (tests: counted in `misses.none`). Memoised (the graph
// doesn't change once built); with `misses`, worked out afresh.
export const STOP_POST_REACH = STOP_BACK - 0.9 + 1.2;   // m from the mouth: a little past where it stands
export const STOP_PLATE = 0.375;             // m: half the sign's width, across the street, at 2.15 m
// m: a stop post in from the kerb, toward the sidewalk's back: its sign clear of what overhangs the
// kerb (the box truck's nose, swung out in a lane change up to the stop: up to 0.94 m over it), and
// behind the line of street trees, 1.4 m in (city.ts), clear of the building line by a little.
const STOP_POST_IN = 2.3;
const STOP_POSTS = new WeakMap<CityGraph, Map<number, Map<number, [number, number]>>>();
export function stopSignPosts(G: CityGraph, n: CNode, misses: { none: number; paths: number } | null = null): Map<number, [number, number]> {
  let byNode = STOP_POSTS.get(G);
  if (!byNode) STOP_POSTS.set(G, byNode = new Map());
  const hit = byNode.get(n.id);
  if (hit && !misses) return hit;
  const out = new Map<number, [number, number]>();
  if (n.control === "stop") {
    const clear = junctionTraffic(G, n, misses, STOP_POST_CLEAR), corners = n.arms.map((_, j) => sidewalkCorner(G, n, j).pts);
    n.arms.forEach((arm, i) => {
      const st = G.streets[arm.street];
      if (!st.inCity) return;
      const ux = Math.cos(arm.h), uz = -Math.sin(arm.h), rx = -uz, rz = ux, side = st.half - st.kerb + STOP_POST_IN;
      const at = (t: number): [number, number] => [n.x + ux * t - rx * side, n.z + uz * t - rz * side];
      const t0 = arm.mouth + STOP_BACK - 0.9;
      let t = NaN;
      // (On the sidewalk: past the mouth, or in on the corner before it, the plate's width in from its kerb.)
      const onWalk = (c: number) => c >= arm.mouth + 0.3 || corners.some((q) => { const [x, z] = at(c); return inPoly(q, x, z) && polyDist(q, x, z) >= STOP_PLATE; });
      // (Not past the street's far mouth, into the next junction; and clear of its traffic too, on a
      // street short enough that its turns reach back along this one.)
      const end = G.nodes[arm.end === 0 ? st.n1 : st.n0], farMouth = end.arms.find((b) => b.street === arm.street && b.end !== arm.end)?.mouth ?? 0, last = st.len - farMouth - 0.3;
      // (Its traffic only where it is near enough to reach back here: swept when first asked.)
      let farClear: ((x: number, z: number) => boolean) | null | undefined = end !== n && end.arms.length >= 2 && Math.hypot(end.x - n.x, end.z - n.z) < 40 ? undefined : null;
      const farOk = (x: number, z: number) => { if (farClear === undefined) farClear = junctionTraffic(G, end, null, STOP_POST_CLEAR); return !farClear || farClear(x, z); };
      const ok = (c: number) => c <= last && clear(...at(c)) && farOk(...at(c));
      for (let d = 0; d <= STOP_BACK + 4 && Number.isNaN(t); d += 0.25)
        for (const c of [t0 - d, t0 + d]) if (c > 0 && c <= arm.mouth + STOP_POST_REACH && onWalk(c) && ok(c)) { t = c; break; }
      // (Failing that, further out along the sidewalk, as near as will do: where a street bends on
      // across the junction, its curve can run over this corner's sidewalk for a dozen metres.)
      for (let c = arm.mouth + STOP_POST_REACH; Number.isNaN(t) && c <= t0 + 12; c += 0.25) if (ok(c)) t = c;
      if (Number.isNaN(t)) { if (misses) misses.none++; t = t0; }
      out.set(i, at(t));
    });
  }
  byNode.set(n.id, out);
  return out;
}

// Where node n's signal poles stand (world x, z), one per approach (arm i): on the far right
// corner of the intersection for the traffic coming in along it (heading h), and how far to the
// right of that street's centre line it stands, which its mast arm reaches back over.
// Always on a sidewalk, never where a vehicle drives: clear of every roadway there by POLE_CLEAR
// (signalPoleOk) and of every way through the junction by POLE_PATH_CLEAR, its heads over a
// roadway and its arm clear of the blocks. Where the corner is a plain one, 1.4 m in from the
// backs of the sidewalks; where the street bends on across the junction, or none carries straight
// on (the stem of a T, a skewed junction), where the line 1.4 m in from this street's right
// sidewalk's back, carried on across, comes up onto the sidewalk on the far side; failing that, on
// the sidewalk of the way straight on (or the arms nearest it) just past its mouth; and last on
// the near side, before the junction. An approach with nowhere for its pole has no signal (none
// in the test's towns).
export interface SignalPole { i: number; px: number; pz: number; h: number; toCentre: number }
const POLE_CLEAR = 0.6;    // m: the least from a pole's axis to a roadway's edge (the kerb's face)
// m: the least from a pole's axis to the line a vehicle drives along: half the widest of the
// traffic (a bus or a box truck, 2.5 m), the pole's radius, and a little.
export const POLE_PATH_CLEAR = 2.5 / 2 + 0.16 + 0.1;
// m: from a path's centre line to a stop post's axis: a signal pole's clearance, the sign's half
// width for the pole's radius (the sign hangs at a bus's or a box truck's side).
export const STOP_POST_CLEAR = POLE_PATH_CLEAR - 0.16 + STOP_PLATE;
const ARM_MAX = 13;   // m: a mast arm's longest reach, but where nothing shorter will do
// Whether a post at (x, z) is clear of every way vehicles drive through node n: from each
// approach, each move, from either lane, a tractor-trailer's wide rights too, kept POLE_PATH_CLEAR
// from the line of a vehicle's body along each path near the junction. (A street bending on across it is driven as one
// smooth curve, whose kerb lane cuts over the inside corner's kerb a little: no post there.)
// (Not kept: what is placed by it, signalPoles and stopSignPosts, is.) `misses.paths`: ways a
// path couldn't be made for. `clearance`: from the path's centre line to the post's axis.
const BODY_BACK = 11.5 / 2;   // m: half the longest of the traffic, a bus, behind its path's point
// m: the truck's nose ahead of its rear axle (truckspec.ts truckExtents), the longest of its models.
// (Asked for at first use: SPECS may not be set yet while this module loads.)
let bodyFront = NaN;
const BODY_FRONT_OF = () => Number.isNaN(bodyFront) ? (bodyFront = Math.max(...Object.values(SPECS).map((s) => s.noseFront)) + 0.05) : bodyFront;
export function junctionTraffic(G: CityGraph, n: CNode, misses: { paths: number } | null = null, clearance = POLE_PATH_CLEAR): (x: number, z: number) => boolean {
  const A = n.arms, R = 4 * Math.max(...A.map((a) => Math.max(a.mouth, G.streets[a.street].half))) + 10;
  const driven: number[] = [], q = { x: 0, z: 0, h: 0, k: 0 }, front = BODY_FRONT_OF();
  for (const arm of A) {
    const d = arm.street * 2 + (arm.end ^ 1);
    if (!G.streets[arm.street].inCity || !G.drivable(d)) continue;
    for (const mv of G.movesFrom(d)) {
      if (!G.streets[mv.to >> 1].inCity) continue;
      for (const lane of [LANE_KERB, LANE_INNER]) for (const wide of [false, true]) {
        // (A wide left is left out: its trailer keeps clear of the posts by tools/tractorsweep.ts.)
        if (wide && mv.move === "L") continue;
        let path: Path;
        try { path = new Path(G, { d, before: Math.min(30, G.faceLen(d) / 2), edges: [mv.to], after: Math.min(30, G.faceLen(mv.to) / 2), lane, wide }); }
        catch { if (misses) misses.paths++; continue; }
        // (Each metre along it, the body's length on its heading there: from half a bus behind,
        // traffic being centred on its path, to the truck's nose ahead, the truck's path being its
        // rear axle's. A long body's ends swing out of a bend: no post where they do.)
        // (And the path itself, metre to metre: round a tight turn it bows out past the bodies.)
        let px = NaN, pz = NaN;
        for (let s = 0; s <= path.length; s += 1) {
          path.eval(s, q);
          const near = Math.hypot(q.x - n.x, q.z - n.z) < R, fx = Math.cos(q.h), fz = -Math.sin(q.h);
          if (near) driven.push(q.x - fx * BODY_BACK, q.z - fz * BODY_BACK, q.x + fx * front, q.z + fz * front);
          if (near && !Number.isNaN(px)) driven.push(px, pz, q.x, q.z);
          px = q.x; pz = q.z;
        }
      }
    }
  }
  const clear = (x: number, z: number) => {
    for (let k = 0; k < driven.length; k += 4) {
      const ax = driven[k], az = driven[k + 1], dx = driven[k + 2] - ax, dz = driven[k + 3] - az, L = dx * dx + dz * dz;
      const t = L > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < clearance) return false;
    }
    return true;
  };
  return clear;
}
// (None but at a signalled node. Tests: `misses` counts approaches left without a pole, and ways
// through it a path couldn't be made for; given, the poles are worked out afresh.) Memoised: the
// graph doesn't change once built.
const POLES = new WeakMap<CityGraph, Map<number, SignalPole[]>>();
// A city file's signal poles and stop-sign posts (cityfile.ts), node by node, in place of placing
// them: what signalPoles and stopSignPosts give for that graph from then on (but when a test asks
// for the rule's own, with `misses`).
export function presetJunctionPosts(G: CityGraph, poles: Map<number, SignalPole[]>, stops: Map<number, Map<number, [number, number]>>) {
  POLES.set(G, poles); STOP_POSTS.set(G, stops);
}
export function signalPoles(G: CityGraph, n: CNode, misses: { none: number; paths: number } | null = null): SignalPole[] {
  let byNode = POLES.get(G);
  if (!byNode) POLES.set(G, byNode = new Map());
  const hit = byNode.get(n.id);
  if (hit && !misses) return hit;
  const out: SignalPole[] = [], A = n.arms;
  if (n.control !== "signal") return out;
  // The streets round here: this node's, and those at their far ends (a junction just along).
  const near = new Set<number>();
  for (const a of A) { near.add(a.street); const st = G.streets[a.street]; for (const e of [st.n0, st.n1]) for (const b of G.nodes[e].arms) near.add(b.street); }
  const pt = (j: number, t: number, o: number): [number, number] => { const h = A[j].h; return [n.x + Math.cos(h) * t + Math.sin(h) * o, n.z - Math.sin(h) * t + Math.cos(h) * o]; };
  // (The sidewalk corners, as city.ts buildNode lays them.)
  const corners = A.map((_, j) => sidewalkCorner(G, n, j).pts);
  // On a sidewalk: in one of the junction's corners, or along an arm's own sidewalk past its mouth.
  const onSidewalk = (x: number, z: number) => {
    if (corners.some((c) => inPoly(c, x, z))) return true;
    return A.some((a, j) => {
      const st = G.streets[a.street], h = a.h, dx = x - n.x, dz = z - n.z;
      const t = dx * Math.cos(h) - dz * Math.sin(h), o = Math.abs(dx * Math.sin(h) + dz * Math.cos(h));
      return t >= A[j].mouth && t <= A[j].mouth + 15 && o >= st.half - st.kerb && o <= st.half;
    });
  };
  const clearOfTraffic = junctionTraffic(G, n, misses);
  const blocks = G.blocks.filter((b) => Math.hypot(b.cx - n.x, b.cz - n.z) < 200);
  const inBlock = (x: number, z: number) => blocks.some((b) => inPoly(b.poly, x, z) && polyDist(b.poly, x, z) > 0.1);
  // (Not past an arm's street's far mouth, at the next junction along: where the street is short.)
  const lastOf = A.map((a) => { const st = G.streets[a.street], e = G.nodes[a.end === 0 ? st.n1 : st.n0]; return st.len - (e.arms.find((b) => b.street === a.street && b.end !== a.end)?.mouth ?? 0); });
  const pastFar = (x: number, z: number) => A.some((a, j) => {
    const st = G.streets[a.street], dx = x - n.x, dz = z - n.z, t = dx * Math.cos(a.h) - dz * Math.sin(a.h), o = Math.abs(dx * Math.sin(a.h) + dz * Math.cos(a.h));
    return o <= st.half && t > lastOf[j];
  });
  const ok = (x: number, z: number) => onSidewalk(x, z) && !pastFar(x, z) && signalPoleOk(G, near, x, z) && clearOfTraffic(x, z);
  A.forEach((arm, i) => {
    const st = G.streets[arm.street];
    if (!st.inCity && st.gate < 0) return;
    // The traffic coming in along this arm heads h; its right is r.
    const h = arm.h + Math.PI, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
    const side = st.half - 1.4;
    // The arm straight ahead, if any.
    const off = (j: number) => Math.abs(Math.atan2(Math.sin(A[j].h - h), Math.cos(A[j].h - h)));
    const ahead = A.map((_, j) => j).filter((j) => j !== i).sort((a, b) => off(a) - off(b));
    const S = ahead.length && off(ahead[0]) < Math.PI / 4 ? ahead[0] : -1;
    const cands: [number, number][] = [];
    // A plain corner: 1.4 m in from the backs of both sidewalks, just short of the far mouth.
    const far = S >= 0 ? A[S].mouth : arm.mouth;
    cands.push([n.x + fx * (far - 1.4) + rx * side, n.z + fz * (far - 1.4) + rz * side]);
    if (S >= 0) cands.push(pt(S, A[S].mouth - 1.4, G.streets[A[S].street].half - 1.4));
    // Along the line `side` to the right, out across the junction: 1.4 m up onto the sidewalk
    // past where it first comes up onto it (beyond the junction's middle).
    let t0 = NaN;
    for (let t = 0; t < 4 * Math.max(far, st.half) + 10; t += 0.1) {
      const x = n.x + fx * t + rx * side, z = n.z + fz * t + rz * side;
      if (onSidewalk(x, z) && signalPoleOk(G, near, x, z)) { if (Number.isNaN(t0)) t0 = t; }
      else if (!Number.isNaN(t0)) { if (t - t0 < 1) t0 = NaN; else break; }
      if (!Number.isNaN(t0) && t - t0 >= 1.4) break;
    }
    if (!Number.isNaN(t0)) for (const d of [1.4, 1, 0.6, 0.3]) cands.push([n.x + fx * (t0 + d) + rx * side, n.z + fz * (t0 + d) + rz * side]);
    // The sidewalk of the way straight on (or of the arms nearest it), on the right, just past its mouth.
    for (const J of ahead) { const sj = G.streets[A[J].street]; for (const d of [0.5, 1.5, 3, 4.5, 6]) cands.push(pt(J, A[J].mouth + d, sj.half - 1.4)); }
    // Last, the near side: on this street's own sidewalk, between its stop line and the junction.
    for (const d of [1, 2.5, 4]) cands.push(pt(i, arm.mouth + d, -side));
    // (Where the junction is a wide one, its mouths far out: in on the corner, nearer its middle.)
    for (let t = arm.mouth; t > 0; t -= 1) cands.push(pt(i, t, -side));
    // (Its arm reaches back over this street's lanes, to the traffic's left, from where it stands:
    // that far right of the centre line, carried on; so right of them, past the kerb lane.)
    const toCentre = ([x, z]: [number, number]) => (x - n.x) * rx + (z - n.z) * rz;
    // (And its heads, over this street's lanes carried on, over this junction's roadway: not over
    // the corner, nor out over the next junction's.)
    const own = A.map((a) => a.street);
    // (Where nowhere else will do, a head may hang up to `past` beyond the kerb: on a street that
    // bends across the junction, its kerb lane carried on runs out over the far corner.)
    const overRoad = (x: number, z: number, past: number) => !signalPoleOk(G, own, x, z, past);
    const headsOver = (p: [number, number], past: number) => [1.5, 4.5].every((l) => overRoad(p[0] - rx * (toCentre(p) - l), p[1] - rz * (toCentre(p) - l), past));
    // (A mast arm longer than ARM_MAX only where nowhere nearer will do.)
    // (Nor its arm out over a block, through whatever is built there.)
    const armClear = (p: [number, number]) => { for (let d = 0, L = toCentre(p) + 0.4; d <= L; d += 0.5) if (inBlock(p[0] - rx * d, p[1] - rz * d)) return false; return true; };
    const fits = (p: [number, number], past = 0) => toCentre(p) >= st.half - st.kerb && ok(p[0], p[1]) && headsOver(p, past) && armClear(p);
    const c = cands.find((p) => toCentre(p) <= ARM_MAX && fits(p)) ?? cands.find((p) => fits(p)) ?? cands.find((p) => fits(p, 1));
    if (!c) { if (misses) misses.none++; return; }
    out.push({ i, px: c[0], pz: c[1], h, toCentre: toCentre(c) });
  });
  byNode.set(n.id, out);
  return out;
}
// constableSpot gives where a Victorian junction's constable stands, for buildSignals. He stands on
// one of its pavement corners, as near the junction's middle as he can while keeping CONSTABLE_KERB
// in from the kerb's face and CONSTABLE_CLEAR from the lines of the vehicles' bodies through the
// junction, as junctionTraffic traces those lines. His feet are at y. Every vehicle's way through
// the junction crosses its middle, so he cannot stand there. The spot is memoised for each graph
// and node.
const CONSTABLE_KERB = 0.5;
// (CONSTABLE_CLEAR is half the widest of the traffic, 2.5 m, and his reach with his arm out level, in metres.)
const CONSTABLE_CLEAR = 2.5 / 2 + 0.7;
const SPOTS = new WeakMap<CityGraph, Map<number, { x: number; z: number; y: number }>>();
export function constableSpot(G: CityGraph, n: CNode): { x: number; z: number; y: number } {
  let byNode = SPOTS.get(G);
  if (!byNode) SPOTS.set(G, byNode = new Map());
  const hit = byNode.get(n.id);
  if (hit) return hit;
  // (The points of a 0.25 m grid on the corners are tried nearest first, since the traffic test costs the most.)
  const clear = junctionTraffic(G, n, null, CONSTABLE_CLEAR), own = n.arms.map((a) => a.street), cands: [number, number, number][] = [];
  n.arms.forEach((_, j) => {
    const poly = sidewalkCorner(G, n, j).pts;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let x = x0; x <= x1; x += 0.25) for (let z = z0; z <= z1; z += 0.25)
      if (inPoly(poly, x, z) && signalPoleOk(G, own, x, z, CONSTABLE_KERB)) cands.push([Math.hypot(x - n.x, z - n.z), x, z]);
  });
  cands.sort((a, b) => a[0] - b[0]);
  const c = cands.find(([, x, z]) => clear(x, z)), spot = c ? { x: c[1], z: c[2], y: CURB_H } : { x: n.x, z: n.z, y: 0 };
  byNode.set(n.id, spot);
  return spot;
}
// Whether a pole at (x, z) is clear of the roadways of the streets `near` by `clear`.
export function signalPoleOk(G: CityGraph, near: Iterable<number>, x: number, z: number, clear = POLE_CLEAR) {
  for (const id of near) {
    const st = G.streets[id], [s] = G.toStreet(id, x, z), p = G.streetPt(id, s, 0);
    if (Math.hypot(x - p.x, z - p.z) < st.half - st.kerb + clear) return false;
  }
  return true;
}

