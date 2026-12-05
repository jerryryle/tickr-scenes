// A city's monorail: one white beam high over the pavement of the streets its city file tags
// "monorail" (Futura's, a loop round the town), on T-pylons standing on that pavement, and trains
// running round it one way.
//   The way: the tagged streets make one closed loop, each node on it joining exactly two of them.
//   The beam keeps MONO.off metres to the right of the way the trains run, over the pavement and
//   clear of the road. Where the loop turns at a junction, the beam leaves each street's straight
//   MONO.trim metres from the junction's centre and curves across the corner to the next street's.
//   The pylons: the street builder stands them on the beam's pavement along each street's
//   straight (citystreets.ts buildStreet, feat.mono), clear of what else stands there, as it does
//   an elevated line's bents.
//   The stations: STATION.count of them round the loop, the first on the straight nearest the
//   town's landmark (CityPlan.worksBlock) and the rest spread evenly round from it, each on a straight
//   long enough to hold one. A station's platform reaches out over the road from the beam, under a
//   canopy, and a covered footbridge crosses the rest of the road at platform height to a glass lift
//   tower on the far pavement. The street builder draws a station with its street (monorailStation),
//   and the trains stop at each for STATION.dwell seconds. Between stations they slow for the
//   corners (timetable).
//   The beam and the trains: Monorail draws the beam in pieces of a few hundred metres (so the
//   camera leaves out the ones behind it) and moves the trains by journey time, so a scrub finds
//   them where they were.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { angleDiff } from "./citygraph.ts";
import type { CityGraph } from "./citygraph.ts";
import type { CityPlan } from "./cityplan.ts";

// MONO holds the monorail's sizes: the beam's offset from the street's centre line, its top, width
// and depth; how far from a junction's centre a turn leaves the straight; the pylons' spacing; the
// trains' top speed, their acceleration and braking, and the most sideways acceleration a curve may
// give them (all in metres and seconds); and their number, cars and the cars' pitch.
export const MONO = { off: 6.5, top: 10, beamW: 0.9, beamH: 1.2, trim: 14, pitch: 22, speed: 14, accel: 0.8, lateral: 1.0, trains: 6, cars: 3, carPitch: 6.9 };
// STATION holds the stations' sizes: the platform's length, how many round the loop, the trains'
// stop at each in seconds, and how far the platform reaches out from the beam's centre.
export const STATION = { len: 26, count: 6, dwell: 20, reach: 3.9 };
const MONO_WHITE = 0xf8f6f0, MONO_AQUA = 0x6ec8c4, MONO_GOLD = 0xe0b450, MONO_STEP = 4, MONO_PIECE = 240;
// (The deck's top and depth: level with the cars' floors.)
const MONO_DECK = MONO.top + 0.2, MONO_DECK_H = 0.35, MONO_CANOPY = 13.3;

// A tagged street's part of the way: the way it is run (1 from n0 to n1, -1 back), the stretch of
// it, in its own s from n0, where the beam runs straight over its pavement, the distance round the
// way where that straight starts, and its station's stretch in s, if it has one.
export interface MonoStreet { dir: 1 | -1; s0: number; s1: number; w0: number; station: [number, number] | null }
// The way: the beam's centre line as a closed polyline, the distance along it at each point, its
// length, each tagged street's part, its stations' middles as distances round it (in order), the
// time a train takes round it, stops included, and its timetable: where a train's middle is (ks,
// distance round from the first station) at each time (kt) through a lap.
export interface MonoWay { pts: [number, number][]; cum: number[]; len: number; streets: Map<number, MonoStreet>; stations: number[]; lap: number; kt: Float64Array; ks: Float64Array }

const WAYS = new WeakMap<CityGraph, MonoWay | null>();
// The city's monorail way, or null where no streets are tagged or they make no single loop.
export function monorailWay(plan: CityPlan): MonoWay | null {
  const G = plan.graph;
  if (WAYS.has(G)) return WAYS.get(G)!;
  const wb = G.streets.some((st) => st.tags.monorail) ? plan.worksBlock : -1, B = wb >= 0 ? G.blocks[wb] : null;
  const way = walkWay(G, B ? [B.cx, B.cz] : null);
  WAYS.set(G, way);
  return way;
}

function walkWay(G: CityGraph, anchor: [number, number] | null): MonoWay | null {
  const tagged = G.streets.filter((st) => st.tags.monorail);
  if (tagged.length < 3) return null;
  const arms = new Map<number, number[]>();
  for (const st of tagged) for (const n of [st.n0, st.n1]) arms.set(n, [...(arms.get(n) ?? []), st.id]);
  if ([...arms.values()].some((l) => l.length !== 2)) return null;
  // (The loop in order: each street and the way it is run, from the lowest-numbered street's n0.)
  const order: { id: number; dir: 1 | -1 }[] = [];
  let id = tagged[0].id, at = G.streets[id].n0;
  do {
    const st = G.streets[id], dir: 1 | -1 = st.n0 === at ? 1 : -1;
    order.push({ id, dir });
    at = dir === 1 ? st.n1 : st.n0;
    id = arms.get(at)!.find((k) => k !== id)!;
  } while (id !== tagged[0].id && order.length <= tagged.length);
  if (order.length !== tagged.length) return null;
  // (The heading the way leaves street o by, and enters it by.)
  const hEnd = (o: { id: number; dir: 1 | -1 }) => o.dir === 1 ? G.dedgeEndH(o.id * 2) : G.dedgeEndH(o.id * 2 + 1);
  const hStart = (o: { id: number; dir: 1 | -1 }) => o.dir === 1 ? G.dedgeStartH(o.id * 2) : G.dedgeStartH(o.id * 2 + 1);
  const turns = order.map((o, i) => Math.abs(angleDiff(hStart(order[(i + 1) % order.length]) - hEnd(o))) > 0.05);
  const streets = new Map<number, MonoStreet>(), pts: [number, number][] = [], first = new Map<number, number>();
  // (A point o metres to the right of the way at distance u along street o's run.)
  const at2 = (o: { id: number; dir: 1 | -1 }, u: number): [number, number] => {
    const st = G.streets[o.id], p = G.streetPt(o.id, o.dir === 1 ? u : st.len - u, o.dir * MONO.off);
    return [p.x, p.z];
  };
  order.forEach((o, i) => {
    const st = G.streets[o.id], prevTurn = turns[(i + order.length - 1) % order.length], T = Math.min(MONO.trim, st.len / 2 - 1);
    const u0 = prevTurn ? T : 0, u1 = turns[i] ? st.len - T : st.len;
    streets.set(o.id, o.dir === 1 ? { dir: 1, s0: u0, s1: u1, w0: 0, station: null } : { dir: -1, s0: st.len - u1, s1: st.len - u0, w0: 0, station: null });
    // The straight (or arc) along this street.
    const n = st.k === 0 ? 1 : Math.max(1, Math.ceil((u1 - u0) / MONO_STEP));
    for (let k = 0; k <= n; k++) {
      const p = at2(o, u0 + (u1 - u0) * k / n);
      const q = pts[pts.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) pts.push(p);
      if (k === 0) first.set(o.id, pts.length - 1);
    }
    // The curve across the corner to the next street's straight: a cubic from this street's end to
    // the next's start, leaving and arriving along each.
    if (turns[i]) {
      const nx = order[(i + 1) % order.length], Tn = Math.min(MONO.trim, G.streets[nx.id].len / 2 - 1);
      const [ax, az] = at2(o, u1), [bx, bz] = at2(nx, Tn), ha = hEnd(o), hb = hStart(nx);
      const c = Math.hypot(bx - ax, bz - az) * 0.55;
      const p1: [number, number] = [ax + Math.cos(ha) * c, az - Math.sin(ha) * c], p2: [number, number] = [bx - Math.cos(hb) * c, bz + Math.sin(hb) * c];
      const N = 10;
      for (let k = 1; k < N; k++) {
        const t = k / N, m = 1 - t;
        pts.push([m * m * m * ax + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * bx, m * m * m * az + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * bz]);
      }
    }
  });
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i % pts.length]; cum.push(cum[i - 1] + Math.hypot(bx - ax, bz - az)); }
  const len = cum[pts.length];
  for (const [id, m] of streets) m.w0 = cum[first.get(id)!];
  // The stations: on the straights long enough to hold one (a few metres to spare at each end),
  // each in the middle of its straight; the first nearest the anchor, the rest nearest an even
  // spacing round from it, none on a straight already taken.
  const cands = [...streets].filter(([, m]) => m.s1 - m.s0 >= STATION.len + 8).map(([id, m]) => ({ id, m, w: m.w0 + (m.s1 - m.s0) / 2 }));
  const stations: number[] = [];
  if (cands.length) {
    const mid = (c: typeof cands[number]) => G.streetPt(c.id, (c.m.s0 + c.m.s1) / 2, 0);
    const firstC = anchor ? cands.reduce((a, c) => (Math.hypot(mid(c).x - anchor[0], mid(c).z - anchor[1]) < Math.hypot(mid(a).x - anchor[0], mid(a).z - anchor[1]) ? c : a)) : cands[0];
    const taken = new Set<number>([firstC.id]), circ = (a: number, b: number) => { const d = Math.abs(a - b) % len; return Math.min(d, len - d); };
    for (let j = 1; j < STATION.count; j++) {
      const target = firstC.w + j * len / STATION.count, free = cands.filter((c) => !taken.has(c.id));
      if (!free.length) break;
      taken.add(free.reduce((a, c) => (circ(c.w, target) < circ(a.w, target) ? c : a)).id);
    }
    for (const c of cands) if (taken.has(c.id)) {
      const sc = (c.m.s0 + c.m.s1) / 2;
      c.m.station = [sc - STATION.len / 2, sc + STATION.len / 2];
      stations.push(c.w);
    }
    stations.sort((a, b) => a - b);
  }
  const W = { pts, cum, len, streets, stations, lap: 0, kt: new Float64Array(0), ks: new Float64Array(0) };
  timetable(W);
  return W;
}

// The way's timetable, a metre at a time round the loop. The speed limit at each point is MONO.speed,
// or less where the beam anywhere under the train curves so sharply that a faster train would feel
// more than MONO.lateral sideways (its curvature measured over 20 m of beam). A train stops at each
// station and keeps to the limits, speeding up and braking at MONO.accel: a pass forward from the
// stops caps its speed by how fast it can have got up to it, and a pass back by how soon it must
// brake. The time across each metre follows from its speeds at either end; at a station the train
// stands for STATION.dwell seconds.
function timetable(W: MonoWay) {
  const N = Math.max(8, Math.round(W.len)), ds = W.len / N, at = (i: number) => (((i % N) + N) % N);
  const head = (a: number, b: number) => { const [ax, az] = wayPt(W, a), [bx, bz] = wayPt(W, b); return Math.atan2(-(bz - az), bx - ax); };
  const raw = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const s = i * ds, k = Math.abs(angleDiff(head(s, s + 10) - head(s - 10, s))) / 10;
    raw[i] = Math.min(MONO.speed, Math.sqrt(MONO.lateral / Math.max(k, 1e-6)));
  }
  // (The train's whole length must keep to a curve's limit while any of it is on the curve.)
  const half = Math.ceil(MONO.cars * MONO.carPitch / 2 / ds), v = new Float64Array(N), stop = new Uint8Array(N);
  for (let i = 0; i < N; i++) { let m = MONO.speed; for (let j = -half; j <= half; j++) m = Math.min(m, raw[at(i + j)]); v[i] = m; }
  for (const s of W.stations) stop[at(Math.round(s / ds))] = 1;
  // (Starting from a stop, or with none from the slowest point; a second time round settles a loop
  // with no stops.)
  let i0 = stop.indexOf(1);
  if (i0 < 0) { i0 = 0; for (let i = 1; i < N; i++) if (v[i] < v[i0]) i0 = i; }
  const a2 = 2 * MONO.accel * ds;
  for (let n = 0; n < 2 * N; n++) { const i = at(i0 + n), j = at(i + 1); if (stop[i]) v[i] = 0; v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + a2)); }
  for (let n = 0; n < 2 * N; n++) { const i = at(i0 - n), j = at(i - 1); if (stop[i]) v[i] = 0; v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + a2)); }
  for (let i = 0; i < N; i++) if (stop[i]) v[i] = 0;
  const kt: number[] = [], ks: number[] = [];
  let time = 0;
  for (let n = 0; n < N; n++) {
    const i = at(i0 + n), j = at(i + 1), s = (i0 + n) * ds;
    if (stop[i]) { kt.push(time); ks.push(s); time += STATION.dwell; }
    kt.push(time); ks.push(s);
    time += 2 * ds / Math.max(v[i] + v[j], 0.05);
  }
  kt.push(time); ks.push((i0 + N) * ds);
  W.kt = Float64Array.from(kt); W.ks = Float64Array.from(ks); W.lap = time;
}

// Where a train's middle is round the way at time t, from the timetable.
function trainAt(W: MonoWay, t: number): number {
  t = ((t % W.lap) + W.lap) % W.lap;
  let lo = 0, hi = W.kt.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (W.kt[m] <= t) lo = m; else hi = m - 1; }
  const f = (t - W.kt[lo]) / (W.kt[lo + 1] - W.kt[lo] || 1);
  return W.ks[lo] + (W.ks[lo + 1] - W.ks[lo]) * f;
}

// The point at distance s round the way (wrapping).
function wayPt(W: MonoWay, s: number): [number, number] {
  s = ((s % W.len) + W.len) % W.len;
  let lo = 0, hi = W.pts.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (W.cum[m] <= s) lo = m; else hi = m - 1; }
  const [ax, az] = W.pts[lo], [bx, bz] = W.pts[(lo + 1) % W.pts.length], f = (s - W.cum[lo]) / (W.cum[lo + 1] - W.cum[lo] || 1);
  return [ax + (bx - ax) * f, az + (bz - az) * f];
}

// A T-pylon at (x, z), its feet at y0, under the beam: a white column and a crosshead across the
// beam, (ax, az) the way across the street towards the road. Under a station (`reach` > 0) the
// crosshead reaches that far out over the road on a brace, and a post on its end holds up the
// platform's deck.
export function monorailPylon(s: Batch, x: number, z: number, y0: number, ax: number, az: number, reach = 0) {
  const head = MONO.top - MONO.beamH, yaw = Math.atan2(-az, ax), r = Math.max(1.2, reach);
  s.cyl(x, y0 + 0.15, z, 0.55, 0.3, MONO_WHITE, 10);
  s.cyl(x, (y0 + head - 0.5) / 2, z, 0.3, head - 0.5 - y0, MONO_WHITE, 10);
  const c = (r - 1.2) / 2;
  s.box(x + ax * c, head - 0.25, z + az * c, r + 1.2, 0.5, 0.7, MONO_WHITE, yaw);
  s.box(x + ax * c, head - 0.52, z + az * c, r + 0.8, 0.06, 0.72, MONO_AQUA, yaw);
  if (reach > 0) {
    // (The brace from the column up to the crosshead's far end, and the post from there to the deck.)
    const u0 = 0.3, y0b = head - 3.2, u1 = reach * 0.75, y1b = head - 0.5, L = Math.hypot(u1 - u0, y1b - y0b), m = (u0 + u1) / 2;
    s.boxR(x + ax * m, (y0b + y1b) / 2, z + az * m, L, 0.26, 0.3, MONO_WHITE, 0, yaw, Math.atan2(y1b - y0b, u1 - u0));
    s.box(x + ax * (reach - 0.4), (head + MONO_DECK - MONO_DECK_H) / 2, z + az * (reach - 0.4), 0.3, MONO_DECK - MONO_DECK_H - head + 0.05, 0.3, MONO_WHITE, yaw);
  }
}

// A station on a street (citystreets.ts buildStreet), in the street's frame (along x on axis 0,
// along z on axis 1): the platform from a0 to a1 along, reaching out over the road from the beam
// at `ac` across, `out` (1 or -1) the way across to the road; its canopy over the platform and the
// train; and, when the far pavement has room (tower: its spot along and across, or null), the lift
// tower there and the footbridge over to it. It returns the lamps' spots (x, y, z, ...).
export function monorailStation(s: Batch, axis: 0 | 1, ac: number, out: 1 | -1, a0: number, a1: number, tower: [number, number] | null): number[] {
  const P = (al: number, u: number): [number, number] => (axis === 0 ? [al, ac + out * u] : [ac + out * u, al]);
  // (A box from al0 to al1 along and from u0 to u1 out from the beam, from y0 to y1.)
  const box = (al0: number, al1: number, u0: number, u1: number, y0: number, y1: number, color: number) => {
    const [x, z] = P((al0 + al1) / 2, (u0 + u1) / 2), w = al1 - al0, d = Math.abs(u1 - u0);
    s.box(x, (y0 + y1) / 2, z, axis === 0 ? w : d, y1 - y0, axis === 0 ? d : w, color);
  };
  const R = STATION.reach, bt = tower ? tower[0] : NaN, lamps: number[] = [];
  // The deck, its gold fascia, and a glass rail along its road side (open where the footbridge meets it).
  box(a0, a1, 1.22, R, MONO_DECK - MONO_DECK_H, MONO_DECK, 0xe6ecef);
  box(a0, a1, R - 0.02, R + 0.04, MONO_DECK - MONO_DECK_H - 0.02, MONO_DECK - 0.1, MONO_GOLD);
  const rail = tower ? [[a0 + 0.3, bt - 1.25], [bt + 1.25, a1 - 0.3]] : [[a0 + 0.3, a1 - 0.3]];
  for (const [r0, r1] of rail) if (r1 - r0 > 0.2) box(r0, r1, R - 0.12, R - 0.07, MONO_DECK, MONO_DECK + 1.05, 0x9fd8d6);
  // The canopy on three posts at the platform's road edge: a white slab out over the train, a gold
  // edge along the road side and lamps under it.
  for (const al of [a0 + 1, (a0 + a1) / 2, a1 - 1]) { const [x, z] = P(al, R - 0.35); s.cyl(x, (MONO_DECK + MONO_CANOPY) / 2, z, 0.12, MONO_CANOPY - MONO_DECK, MONO_WHITE, 8); }
  box(a0 - 0.6, a1 + 0.6, -1.7, R + 0.4, MONO_CANOPY, MONO_CANOPY + 0.22, MONO_WHITE);
  box(a0 - 0.6, a1 + 0.6, R + 0.38, R + 0.46, MONO_CANOPY - 0.15, MONO_CANOPY + 0.4, MONO_GOLD);
  s.aux.set(0, 0, -2);
  for (const al of [a0 + 4, (a0 + a1) / 2, a1 - 4]) { box(al - 1.5, al + 1.5, R - 1.6, R - 1.2, MONO_CANOPY - 0.06, MONO_CANOPY, 0xfff0c0); const [x, z] = P(al, R - 1.4); lamps.push(x, MONO_CANOPY - 0.3, z); }
  s.aux.set(0, 0, -1);
  if (!tower) return lamps;
  // The footbridge: a deck from the platform to the tower, glass sides and a white roof.
  const far = Math.abs(tower[1] - ac) - 0.7;
  box(bt - 1.2, bt + 1.2, R, far, MONO_DECK - MONO_DECK_H, MONO_DECK, 0xe6ecef);
  for (const e of [-1, 1]) box(bt + e * 1.15 - 0.03, bt + e * 1.15 + 0.03, R, far, MONO_DECK, MONO_DECK + 1.1, 0x9fd8d6);
  box(bt - 1.35, bt + 1.35, R - 0.2, far + 0.2, MONO_DECK + 2.3, MONO_DECK + 2.45, MONO_WHITE);
  // The tower: a glass drum in white rings, lit from inside after dark, under a gold dome and a ball.
  const [tx, tz] = axis === 0 ? [bt, tower[1]] : [tower[1], bt], top = MONO_DECK + 2.6;
  s.cyl(tx, 0.4, tz, 0.95, 0.5, MONO_WHITE, 14);
  s.aux.set(0, 0, -6); s.cyl(tx, (0.6 + top) / 2, tz, 0.75, top - 0.6, 0x8fd0cc, 14); s.aux.set(0, 0, -1);
  for (let y = 0.6; y < top; y += 2.6) s.cyl(tx, y, tz, 0.79, 0.16, MONO_WHITE, 14);
  s.cyl(tx, top + 0.15, tz, 0.95, 0.3, MONO_WHITE, 14);
  s.lathe("monoDome", [[1, 0], [0.9, 0.4], [0.6, 0.8], [0, 1]], tx, top + 0.3, tz, 0.85, 0.9, MONO_GOLD, 12);
  s.ico(tx, top + 1.5, tz, 0.22, MONO_GOLD);
  return lamps;
}

// Car i of a train running along +x, its origin under the middle of its floor on the beam's top:
// a white pod, closed at both ends, with a streamlined nose on the first car (+x) and the last (-x),
// a band of windows each side that lights after dark, an aqua skirt straddling the beam, and a dark
// gangway at its back end to the next car.
function monorailCar(b: Batch, i: number) {
  const L = MONO.carPitch - 0.4, R = 1.2, y = 1.05;
  const nose: readonly (readonly [number, number])[] = [[0, 0], [0.82, 0.002], [0.97, 0.05], [1, 0.12], [1, 0.62], [0.93, 0.78], [0.72, 0.9], [0.4, 0.97], [0, 1]];
  const plain: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0.002], [0.97, 0.04], [1, 0.1], [1, 0.9], [0.97, 0.96], [0.8, 0.998], [0, 1]];
  if (i === 0) b.lathe("monoNose", nose, -L / 2, y, 0, R, L, MONO_WHITE, 16, 0, 0, -Math.PI / 2);
  else if (i === MONO.cars - 1) b.lathe("monoNose", nose, L / 2, y, 0, R, L, MONO_WHITE, 16, 0, 0, Math.PI / 2);
  else b.lathe("monoPlain", plain, -L / 2, y, 0, R, L, MONO_WHITE, 16, 0, 0, -Math.PI / 2);
  b.aux.set(0, 0, -2);
  for (const z of [-1, 1]) b.box(i === 0 ? -0.3 : i === MONO.cars - 1 ? 0.3 : 0, y + 0.3, z * (R - 0.08), L - 2.2, 0.55, 0.2, 0x9fd8d6);
  b.aux.set(0, 0, -1);
  for (const z of [-1, 1]) b.box(0, y - 1.15, z * (MONO.beamW / 2 + 0.12), L - 1.6, 0.8, 0.12, MONO_AQUA);
  b.box(0, y - 0.95, 0, L - 1.2, 0.2, MONO.beamW + 0.36, MONO_AQUA);
  if (i < MONO.cars - 1) b.box(-(L / 2 + 0.1), y, 0, 0.45, 1.7, 1.5, 0x2a2d33);
}

// Where a train's cars are, from its middle s round the way: the first car's front on the beam, and
// each car's back where the beam is a car's pitch (a straight line) behind its front, the next car's
// front there too. Coupled so, the cars keep their spacing through a curve. Each car is the middle
// of its front and back, facing from one to the other.
function carPoses(W: MonoWay, s: number, out: { x: number; z: number; h: number }[]) {
  const P = MONO.carPitch;
  let sf = s + P * MONO.cars / 2, [fx, fz] = wayPt(W, sf);
  for (let i = 0; i < MONO.cars; i++) {
    // (The back's distance round the way: a chord of P is no longer than its arc, and through these
    // curves no shorter than half of it.)
    let lo = sf - 2 * P, hi = sf - P;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, [x, z] = wayPt(W, m); if (Math.hypot(x - fx, z - fz) > P) lo = m; else hi = m; }
    const [bx, bz] = wayPt(W, hi);
    out[i] = { x: (fx + bx) / 2, z: (fz + bz) / 2, h: Math.atan2(-(fz - bz), fx - bx) };
    sf = hi; fx = bx; fz = bz;
  }
}

export class Monorail {
  private beam = new THREE.Group();
  private trains: THREE.Mesh[][] = [];
  private G: CityGraph | null = null;
  private way: MonoWay | null = null;
  private trainS: number[] = [];
  private poses: { x: number; z: number; h: number }[] = [];   // (where each train's middle is round the way: test renders follow one)

  constructor(world: THREE.Object3D, scene: THREE.Object3D, private material: THREE.Material) {
    world.add(this.beam);
    const b = new Batch();
    const cars = Array.from({ length: MONO.cars }, (_, i) => { monorailCar(b, i); return b.build(material)!.geometry; });
    for (let k = 0; k < MONO.trains; k++) this.trains.push(cars.map((g) => { const m = new THREE.Mesh(g, material); m.visible = false; scene.add(m); return m; }));
  }

  // The plan's monorail, drawn the first time the plan is shown; the trains where they are at
  // journey time `time`.
  update(time: number, plan: CityPlan) {
    if (plan.graph !== this.G) {
      this.G = plan.graph;
      this.way = monorailWay(plan);
      for (const m of [...this.beam.children]) { this.beam.remove(m); (m as THREE.Mesh).geometry.dispose(); }
      if (this.way) this.drawBeam(this.way);
    }
    const W = this.way;
    this.trains.forEach((train, k) => {
      const sMid = W ? trainAt(W, time + k * W.lap / MONO.trains) : 0;
      this.trainS[k] = sMid;
      if (W) carPoses(W, sMid, this.poses);
      train.forEach((car, i) => {
        car.visible = !!W;
        if (!W) return;
        const C = this.poses[i];
        car.position.set(C.x, MONO.top, C.z);
        car.rotation.set(0, C.h, 0);
      });
    });
  }

  // (Test renders: the beam's centre line `ahead` metres on from train k's middle, and its heading;
  // the way's station i.)
  station(i: number): { x: number; z: number; h: number } | null {
    const W = this.way, s = W?.stations[i];
    if (!W || s === undefined) return null;
    const [ax, az] = wayPt(W, s - 4), [bx, bz] = wayPt(W, s + 4);
    return { x: (ax + bx) / 2, z: (az + bz) / 2, h: Math.atan2(-(bz - az), bx - ax) };
  }
  trainPose(k: number, ahead = 0): { x: number; z: number; h: number } | null {
    const W = this.way;
    if (!W || this.trainS[k] === undefined) return null;
    const s = this.trainS[k] + ahead, [ax, az] = wayPt(W, s - 4), [bx, bz] = wayPt(W, s + 4);
    return { x: (ax + bx) / 2, z: (az + bz) / 2, h: Math.atan2(-(bz - az), bx - ax) };
  }

  // The beam: a box along each piece of the way (a little long, so the pieces close up round a
  // curve's outside), with an aqua line along each side under its top that glows after dark.
  private drawBeam(W: MonoWay) {
    let b = new Batch(), from = 0;
    const flush = () => { const m = b.build(this.material); if (m) this.beam.add(m); b = new Batch(); };
    for (let i = 0; i < W.pts.length; i++) {
      const [ax, az] = W.pts[i], [bx, bz] = W.pts[(i + 1) % W.pts.length], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.01) continue;
      const yaw = Math.atan2(-(bz - az), bx - ax), x = (ax + bx) / 2, z = (az + bz) / 2, ext = L + 0.12;
      b.box(x, MONO.top - MONO.beamH / 2, z, ext, MONO.beamH, MONO.beamW, MONO_WHITE, yaw);
      b.aux.set(0, 0, -6); b.box(x, MONO.top - 0.3, z, ext, 0.14, MONO.beamW + 0.04, MONO_AQUA, yaw); b.aux.set(0, 0, -1);
      if (W.cum[i + 1] - from > MONO_PIECE) { flush(); from = W.cum[i + 1]; }
    }
    flush();
  }
}
