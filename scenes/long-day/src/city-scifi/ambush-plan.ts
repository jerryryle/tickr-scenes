// Where a flown town's billboard ambushes go on (docs/long-day-cities.md, "Its ambushes"): each is settled as the route of
// its leg is made (planAmbush, from journey.ts), from the visit's seed and the route. ambush.ts draws them. The
// two are apart because the journey is planned without any drawing code (make headless).
import type { FlownTown } from "../flight.ts";
import type { CityGraph } from "../citygraph.ts";
import type { Path, Pose } from "../route.ts";
import { hash3 } from "../rng.ts";

// How often: the share of the legs with room for an ambush that have one, and the share once a visit has had one, the most in a visit, the least time
// between two (s), and the share of them that are one of the variations.
export const AMBUSH = { rate: 1, again: 0.9, most: 6, apart: 55, odd: 1 / 3 };
export type AmbushKind = "shot" | "sorry" | "nested" | "leaves" | "other";
const AMB_ODD: AmbushKind[] = ["sorry", "nested", "leaves", "other"];
// A test render's (tools/run.ts `ambush`): every place with room from `from` seconds on has one, of this kind.
export const AMBUSH_TEST: { kind: AmbushKind | null; from: number } = { kind: null, from: 0 };

// An ambush on a leg: its clock starts with the ship `s0` metres along the route, (x, z) is the middle of the junction,
// `h` the ship's heading, `y` its height, `lat` how far right of the street's middle it flies, and `side` which
// side the billboard comes from (-1 the left). Where the ship climbs or dives there, `rise` is how high over `y` its way is each AMB_RISE m, from AMB_LEAD + AMB_BEFORE
// short of the middle on (ambRise). With `drop` the billboard comes from above (1) or below (-1), and from no side street (skirmish.ts, gateAmbush). `drift` is
// how far to the right the ship has moved over by the end.
export interface AmbushPlan { s0: number; x: number; z: number; h: number; y: number; lat: number; side: -1 | 1; kind: AmbushKind; seed: number; rise?: number[]; drop?: 1 | -1; drift?: number }
// What a visit has had of them.
export interface AmbushCount { city: number; n: number; at: number }

export const AMB_V = 11;                                // m/s: a ship's speed on a straight (journey.ts VMAX)
export const AMB_LEAD = 32, AMB_BEFORE = 8, AMB_AFTER = 32;   // m: how far short of the junction it starts, and the straight needed before that and past the junction, where the ship is as it ends
const AMB_OVER = 10, AMB_UNDER = 13;            // m: how far it must be over the lanes, or under them, for their traffic and lamps to be out of the picture
const AMB_START = 30, AMB_END = 24;              // m: from the leg's start, gathering speed, and to its end, braking

const AMB_GATE = 4;    // m: how far in from the town's edge the one on the way in starts

const AMB_RISE = 4;   // m
// How high the ship's way is over the plan's `y`, x m past the middle of the junction.
export function ambRise(p: AmbushPlan, x: number): number {
  const R = p.rise; if (!R) return 0;
  const u = Math.min(R.length - 1.001, Math.max(0, (x + AMB_LEAD + AMB_BEFORE) / AMB_RISE)), i = Math.floor(u);
  return R[i] + (R[i + 1] - R[i]) * (u - i);
}

// The ambush of a leg `P` that begins at time `now`, or null. (Its straight goes through one junction, straight
// on: with blocks 60 m apart there is no other, and the billboard needs a side street to come from.) `gate`: the leg
// comes in at the town's gate, and has the one on the way in.
export function planAmbush(P: Path, G: CityGraph, F: FlownTown, seed: number, leg: number, now: number, had: AmbushCount, gate: boolean): AmbushPlan | null {
  const test = AMBUSH_TEST.kind, first = gate && !test ? gateAmbush(P, G, F, seed, leg) : null;
  if (first) return first;
  if (!test && (had.n >= AMBUSH.most || hash3(leg, 1, 0, seed, 0xa3b5) >= (had.n ? AMBUSH.again : AMBUSH.rate))) return null;
  const p: Pose = { x: 0, z: 0, h: 0, k: 0 }, q: Pose = { x: 0, z: 0, h: 0, k: 0 }, found: AmbushPlan[] = [];
  // (The junctions it goes straight over, in order. The path's own, Path.nodes, leaves out those it passes over or under.)
  const E = P.route.edges;
  for (let i = 1, s1 = 0; i < E.length; i++) {
    const node = G.nodes[G.dedgeTo(E[i - 1])], near = (s: number) => { P.peek(s, p); return Math.hypot(p.x - node.x, p.z - node.z) < 14; };
    while (s1 < P.length && !near(s1)) s1 += 4;
    if (Math.cos(G.dedgeStartH(E[i]) - G.dedgeEndH(E[i - 1])) < 0.999) continue;
    const fx = Math.cos(p.h), fz = -Math.sin(p.h), mid = s1 + (node.x - p.x) * fx + (node.z - p.z) * fz;
    const s0 = mid - AMB_LEAD, a = s0 - AMB_BEFORE, b = mid + AMB_AFTER;
    if (a < P.dockOut + AMB_START || b > P.length - AMB_END) continue;
    const t = now + s0 / AMB_V;
    if (test ? t < AMBUSH_TEST.from : t < had.at + AMBUSH.apart) continue;
    const y = P.yAt(a), lat = (p.x - node.x) * -fz + (p.z - node.z) * fx;
    let ok = true, lo = y, hi = y;
    for (let s = a; s <= b && ok; s += 3) {
      P.peek(s, q);
      const over = P.overTraffic(s), ys = P.yAt(s); lo = Math.min(lo, ys); hi = Math.max(hi, ys);
      ok = (over >= AMB_OVER || over <= -AMB_UNDER) && Math.hypot(q.x - p.x - fx * (s - s1), q.z - p.z - fz * (s - s1)) < 0.3;
    }
    if (!ok || ambHung(G, F, node.x, node.z, fx, fz, (d) => P.yAt(Math.min(b, Math.max(a, mid + d))) - F.lanes)) continue;
    const rise = hi - lo < 0.05 ? undefined : Array.from({ length: Math.ceil((b - a) / AMB_RISE) + 2 }, (_, i) => P.yAt(a + i * AMB_RISE) - y);
    // (Out of the left, which crosses the most of the picture, unless there is no street there.)
    const has = (k: number) => node.arms.some((A) => Math.abs(Math.cos(A.h) * fx - Math.sin(A.h) * fz) < 0.3 && Math.sign(-Math.cos(A.h) * fz - Math.sin(A.h) * fx) === k);
    const side = has(-1) && (!has(1) || hash3(leg, node.id, 2, seed, 0xa3b5) < 0.7) ? -1 : has(1) ? 1 : 0;
    if (!side) continue;
    const pick = test ?? (hash3(leg, node.id, 3, seed, 0xa3b5) < AMBUSH.odd ? AMB_ODD[Math.floor(hash3(leg, node.id, 4, seed, 0xa3b5) * AMB_ODD.length)] : "shot"), kind = pick === "other" && !has(-1) ? "shot" : pick;   // (the other ship comes out of the street on the left)
    found.push({ s0, x: node.x, z: node.z, h: p.h, y, lat, side, kind, seed: Math.floor(hash3(leg, node.id, 5, seed, 0xa3b5) * 1e9), rise });
  }
  return found.length ? found[test ? 0 : Math.floor(hash3(leg, 6, 0, seed, 0xa3b5) * found.length)] : null;
}
// The one on the way in, which every visit has: a plain shot, so that whoever watches knows what the other explosions are. It is on
// the gate's street and over its first junction. The billboard drops from above, or rises where something hangs over the street, and the ship
// may be at the height of the lanes. Null where the street bends.
function gateAmbush(P: Path, G: CityGraph, F: FlownTown, seed: number, leg: number): AmbushPlan | null {
  const p: Pose = { x: 0, z: 0, h: 0, k: 0 }, q: Pose = { x: 0, z: 0, h: 0, k: 0 }, s0 = AMB_GATE, node = G.nodes[G.dedgeTo(P.route.d)];
  P.peek(s0, p);
  const fx = Math.cos(p.h), fz = -Math.sin(p.h), lat = (p.x - node.x) * -fz + (p.z - node.z) * fx, y = P.yAt(s0), end = s0 + AMB_LEAD + AMB_AFTER;
  // (It may begin to change lanes behind the blast, so there only its heading counts.)
  if (P.length < end) return null;
  for (let s = s0; s <= end; s += 3) { P.peek(s, q); if (Math.cos(q.h - p.h) < 0.95 || s < s0 + AMB_LEAD + 12 && Math.abs((q.x - p.x) * -fz + (q.z - p.z) * fx) >= 0.3) return null; }
  const drift = (q.x - p.x) * -fz + (q.z - p.z) * fx;
  const x = p.x + fx * AMB_LEAD + fz * lat, z = p.z + fz * AMB_LEAD - fx * lat, at = (i: number) => P.yAt(Math.max(0, s0 - AMB_BEFORE + i * AMB_RISE)) - y;
  const rise = Array.from({ length: (AMB_BEFORE + AMB_LEAD + AMB_AFTER) / AMB_RISE + 2 }, (_, i) => at(i));
  const over = F.hanging.some((H) => {
    const st = G.streets[H.street], n = G.nodes[st.n1], L = Math.hypot(n.x - st.x0, n.z - st.z0), u = (H.a0 + H.a1) / 2 / L;
    const dx = st.x0 + (n.x - st.x0) * u - x, dz = st.z0 + (n.z - st.z0) * u - z;
    return H.y1 > y - F.lanes && Math.abs(-dx * fz + dz * fx) < 12 && Math.abs(dx * fx + dz * fz) < AMB_LEAD;
  });
  return { s0, x, z, h: p.h, y, lat, side: hash3(leg, node.id, 2, seed, 0xa3b5) < 0.5 ? -1 : 1, kind: "shot", seed: Math.floor(hash3(leg, node.id, 5, seed, 0xa3b5) * 1e9), rise: rise.some((r) => Math.abs(r) > 0.05) ? rise : undefined, drop: over ? -1 : 1, drift };
}
// Whether anything hangs over the streets where an ambush goes on, `way(d)` m over the lanes d m past the junction: along the ship's street, or the side street.
export function ambHung(G: CityGraph, F: FlownTown, x: number, z: number, fx: number, fz: number, way: (d: number) => number): boolean {
  return F.hanging.some((H) => {
    const st = G.streets[H.street], n = G.nodes[st.n1], L = Math.hypot(n.x - st.x0, n.z - st.z0), u = (H.a0 + H.a1) / 2 / L;
    const dx = st.x0 + (n.x - st.x0) * u - x, dz = st.z0 + (n.z - st.z0) * u - z, a = dx * fx + dz * fz, c = Math.abs(-dx * fz + dz * fx), y = way(a);
    if (H.y1 < y - 7 || H.y0 > y + 13) return false;
    return (c < 12 && a > -AMB_LEAD - 14 && a < AMB_AFTER + 10) || (c < 46 && Math.abs(a) < 12);
  });
}
