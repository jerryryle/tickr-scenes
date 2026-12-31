// Where the truck is in the arch (marvel-arch.ts): the arch that is big enough from where the truck stands.
//
// The truck drives down an ordinary street into a hollow, round a bend at its foot, and up to an arch in a gatehouse that looks far off. It drives out of the
// arch as small as it looked, into a busy street of ordinary size, goes in and out among the people there, and turns through a little arch in the foot of a
// house. The street behind that is its own size.
//
// The set has coordinates of its own, in metres of the busy street, and a clock `a` of its own, which is the marvel's clock less ARCH_FROM. The exchange is at ARCH_TS:
// the truck becomes ARCH_S times as large and as far from the eye, which leaves its picture as it was. The ground behind the gate falls away in one plane, and the eye is on that
// plane at ARCH_TS, so the small truck's wheels stand on the same ground as the large one's did. From there on it is a small truck that drives on the real
// ground at ARCH_S times the speed, and nothing changes its size again.
//
// In the marvel's frame the truck keeps its size, and the set changes its own at the exchange (archTo): before it, the set is as large as the town, with the road into the
// hollow on the marvel's street, and after it the set is 1 / ARCH_S times as large and turned a quarter, with the street behind the little arch on the marvel's street.
import * as THREE from "three@0.187.0";
import type { MarvelPose, MarvelWay } from "./marvels.ts";
import { CURB_H } from "../grid.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";

export const archClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const archMix = (a: number, b: number, u: number) => a + (b - a) * u;
export const archEase = (v: number) => { const c = archClamp(v); return c * c * c * (c * (6 * c - 15) + 10); };
// ---- Ways ----
// A smooth way through points [x, z], and the place `d` metres along it. Before its first point and past its last it goes straight on.
export interface ArchWay { long: number; at(d: number): [x: number, z: number]; near(x: number, z: number): number }
// The point a share `u` of the way through the points on a centripetal Catmull-Rom curve. (It is three.js's CatmullRomCurve3, which the journey may not load.)
function archCurve(pts: [number, number][], u: number): { x: number; z: number } {
  const last = pts.length - 1, i = Math.min(last - 1, Math.floor(u * last)), w = u * last - i, p1 = pts[i], p2 = pts[i + 1];
  const past = (a: [number, number], b: [number, number]): [number, number] => [2 * a[0] - b[0], 2 * a[1] - b[1]], p0 = i > 0 ? pts[i - 1] : past(pts[0], pts[1]), p3 = i + 2 <= last ? pts[i + 2] : past(pts[last], pts[last - 1]);
  const gap = (a: [number, number], b: [number, number]) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])), d1 = gap(p1, p2), d0 = gap(p0, p1), d2 = gap(p2, p3);
  const at = (c: 0 | 1) => {
    const a = p1[c], b = p2[c], m = ((a - p0[c]) / d0 - (b - p0[c]) / (d0 + d1) + (b - a) / d1) * d1, k = ((b - a) / d1 - (p3[c] - a) / (d1 + d2) + (p3[c] - b) / d2) * d1;
    return a + w * (m + w * (-3 * a + 3 * b - 2 * m - k + w * (2 * a - 2 * b + m + k)));
  };
  return { x: at(0), z: at(1) };
}
export function archWayOf(pts: [number, number][]): ArchWay {
  const n = Math.max(1200, pts.length * 12), P = Array.from({ length: n + 1 }, (_, i) => archCurve(pts, i / n)), D = [0]; for (let i = 1; i <= n; i++) D.push(D[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  return {
    long: D[n], near(x, z) { let b = 0, m = Infinity; P.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < m) { m = q; b = i; } }); return D[b]; },
    at(d) { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= d) a = m; else b = m; } const u = (d - D[a]) / (D[b] - D[a]), p = P[a], q = P[b]; return [p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u]; },
  };
}
// ---- The camera ----
// A camera's place at time t, as offsets from a point that moves along the road, and the point it looks at, as offsets too.
export type ArchKey = [t: number, ex: number, ey: number, ez: number, ax: number, ay: number, az: number, fov: number];
// The keys' values at time t, on a smooth curve that never goes past a key (a monotone cubic).
export function archThrough(K: ArchKey[], t: number): number[] {
  let i = 0; while (i + 2 < K.length && t >= K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0], u = archClamp((t - K[i][0]) / h);
  const slope = (j: number, c: number) => { if (j <= 0 || j >= K.length - 1) return 0; const a = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  return [1, 2, 3, 4, 5, 6, 7].map((c) => { const a = K[i][c], b = K[i + 1][c]; return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i, c) - u * slope(i + 1, c)); });
}
export const ARCH_S = 0.17, ARCH_V = 10, ARCH_TS = 8.6;                 // the scale of the little street and the little truck; m/s, the truck at full size; s, the exchange
export const ARCH_EX = -4.2, ARCH_REAR = 2.13, ARCH_LANE = 2.7;         // m, at the exchange: the eye's x, the small truck's rear axle's x, and how far the large one is right of the road's middle
export const ARCH_M = 0.13, ARCH_LIP = 1.1, ARCH_FLAT = 37, ARCH_LOW = 47, ARCH_UP = 80, ARCH_END = 94;   // the hollow: its slope, and the x where it starts to fall, to level out, is level, is up again, and where the next street is
export const ARCH_BX = 40, ARCH_BR = 11, ARCH_ROAD = 5, ARCH_WALK = 8.2, ARCH_FRONT = 8.6, ARCH_WEST = -150;    // m: the bend's start and radius, half the road, the pavement's edge, the houses' fronts, and how far the road goes back
export const ARCH_AX = -53, ARCH_BEND_R = 4.4, ARCH_DEEP = 1.3;          // m: the x of the arch in the house's foot, the radius of the turn towards it, and the depth of the passage
export const ARCH_EYE_Y = ARCH_M * (ARCH_LIP - ARCH_EX), ARCH_EYE_Z = ARCH_S * ARCH_LANE / (1 - ARCH_S);
export const ARCH_STREET = -ARCH_FRONT - ARCH_DEEP;                     // the z where the street of the truck's own size begins

export const archFloor = (x: number): number => {
  const fall = (u: number) => u <= ARCH_LIP ? 0 : u <= ARCH_FLAT ? -ARCH_M * (u - ARCH_LIP) : -ARCH_M * (ARCH_FLAT - ARCH_LIP) - ARCH_M * ((u - ARCH_FLAT) - (u - ARCH_FLAT) ** 2 / (2 * (ARCH_LOW - ARCH_FLAT)));
  if (x <= ARCH_LOW) return fall(x); const u = Math.min(1, (x - ARCH_LOW) / (ARCH_UP - ARCH_LOW)); return fall(ARCH_LOW) * (1 - u * u * (3 - 2 * u));
};
// ---- The bend and the full-size street ----
// The place `s` metres along the road's middle and `o` metres to its right: out at z = 22, round the bottom of the hollow, and home at z = 0.
export const ARCH_ARC = Math.PI * ARCH_BR, ARCH_LEG = ARCH_BX - ARCH_WEST;
export function archRoad(s: number, o: number): [x: number, z: number] {
  if (s <= ARCH_LEG) return [ARCH_WEST + s, ARCH_BR * 2 + o]; const q = s - ARCH_LEG; if (q >= ARCH_ARC) return [ARCH_BX - (q - ARCH_ARC), -o];
  const a = q / ARCH_BR; return [ARCH_BX + Math.sin(a) * (ARCH_BR + o), ARCH_BR + Math.cos(a) * (ARCH_BR + o)];
}
export const ARCH_RAMP0 = 3.9;   // the ramp's foot, m from the road's middle
// The ground that the small truck drives on.
export const archWayY = (x: number, z: number) => z < -ARCH_RAMP0 ? CURB_H * archClamp((-z - ARCH_RAMP0) / (ARCH_ROAD - ARCH_RAMP0)) : archFloor(x);
// ---- The small truck's way ----
// Its rear axle's way: out of the gate, down the road from knot to knot [x, z], which are the middles of its gentle swings, then round to the right and through the arch into its own street.
export const ARCH_KNOTS = [[-3, 0], [-14.2, 3.1], [-16, 3.1], [-22.6, 2.1], [-33.4, 2.1], [-41.5, 0.4], [ARCH_AX + ARCH_BEND_R, 1.1]];
export const archLane = (x: number) => { let i = 0; while (i + 2 < ARCH_KNOTS.length && x < ARCH_KNOTS[i + 1][0]) i++; const [a, u] = ARCH_KNOTS[i], [b, v] = ARCH_KNOTS[i + 1], q = archClamp((x - a) / (b - a)); return u + (v - u) * (0.5 - 0.5 * Math.cos(Math.PI * q)); };
const ARCH_OVER_TO = 5.5;   // m: how far past the passage it has gone over to the kerb lane
export const ARCH_WAY = (() => {
  const P: [number, number][] = [], r = ARCH_BEND_R, X = ARCH_AX; for (let x = 12; x > X + r + 0.1; x -= 0.5) P.push([x, archLane(x)]); const z0 = 1.1;
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; P.push([X + r - Math.sin(a) * r, z0 - r + Math.cos(a) * r]); } for (let z = z0 - r - 0.4; z > -34; z -= 0.5) P.push([X + MARVEL_LANE * ARCH_S * archEase((ARCH_STREET - 0.8 - z) / ARCH_OVER_TO), z]); return archWayOf(P);
})();
export const archOn = (way: ArchWay, x: number, z: number) => { const d = way.near(x, z); return d + way.at(d)[0] - x; };   // (exactly how far along a way that runs in -x there it is)
export const ARCH_D0 = archOn(ARCH_WAY, ARCH_REAR, 0), archS = (x: number) => ARCH_WAY.near(x, archLane(x)), ARCH_BEND = archS(ARCH_AX + ARCH_BEND_R), ARCH_DOOR = ARCH_WAY.near(ARCH_AX, -ARCH_FRONT);   // (`archS`: how far along it is at x in the road; ARCH_BEND and ARCH_DOOR: the same for the turn and for the house's front)
// Its speed (m/s): as at the exchange, faster once it is in the street, and a little slower for the turn.
export const ARCH_FAST = 2.7, ARCH_SLOW = 2.15, archSpeed = (t: number, d: number) => archMix(archMix(ARCH_V * ARCH_S, ARCH_FAST, archEase((t - 10) / 3.6)), ARCH_SLOW, archEase((d - ARCH_BEND + 7) / 7));
export const ARCH_GONE = (() => { const D = [ARCH_D0], h = 1 / 120; for (let i = 0; i < 45 * 120; i++) D.push(D[i] + archSpeed(ARCH_TS + i * h, D[i]) * h); return D; })();
export const archAt = (t: number) => { if (t <= ARCH_TS) return ARCH_D0 + ARCH_V * ARCH_S * (t - ARCH_TS); const u = Math.min(ARCH_GONE.length - 1.001, (t - ARCH_TS) * 120), i = Math.floor(u); return archMix(ARCH_GONE[i], ARCH_GONE[i + 1], u - i); };
export const archWhen = (d: number) => { let a = 0, b = ARCH_GONE.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ARCH_GONE[m] <= d) a = m; else b = m; } return ARCH_TS + (a + (d - ARCH_GONE[a]) / (ARCH_GONE[b] - ARCH_GONE[a])) / 120; };
export const ARCH_NOSE = 5.24 * ARCH_S, ARCH_TAIL = 1.8 * ARCH_S;
// Where the small truck is with its rear axle `d` along its way.
export function archPlace(d: number) { const k = ARCH_S, [x, z] = ARCH_WAY.at(d), [bx, bz] = ARCH_WAY.at(d - 0.6 * k), [fx, fz] = ARCH_WAY.at(d + 2.4 * k), l = Math.hypot(fx - bx, fz - bz), hx = (fx - bx) / l, hz = (fz - bz) / l, y = archWayY(x, z); return { x, y, z, hx, hz, yaw: Math.atan2(-hz, hx), rise: archWayY(x + hx * 4 * k, z + hz * 4 * k) - y }; }

// ---- The marvel's own street ----
export const ARCH_FROM = -7;                                   // the set's clock when the marvel begins
const ARCH_LENGTH = 360, ARCH_X0 = MARVEL_MOUTH - ARCH_WEST;   // m: the street's length, and the marvel's x of the set's x = 0 before the exchange
export const ARCH_X = 220;                                     // m: the marvel's x where the passage of the little arch ends
export const ARCH_LAST = ARCH_WAY.near(ARCH_AX, ARCH_STREET), ARCH_OVER = archWhen(ARCH_LAST);   // how far along its way the truck is when its rear axle leaves that passage, and when that is
const ARCH_ON = 4.8, ARCH_OUT = 10.5, ARCH_CALM = 2;           // s: how long the marvel lasts from there; m/s, the truck's speed at its end; s, how long it takes to slow to that
// From the set's place (x, y, z) to the marvel's.
export function archTo(small: boolean, x: number, y: number, z: number, out: THREE.Vector3) {
  return small ? out.set(ARCH_X + (ARCH_STREET - z) / ARCH_S, (y - CURB_H) / ARCH_S, (x - ARCH_AX) / ARCH_S) : out.set(ARCH_X0 + x, y, z - ARCH_BR * 2);
}
// The full-size truck's way into the hollow and round the bend. It comes in the town's kerb lane, and goes over to the lane of the narrower road round the bend.
const archComing = archWayOf(Array.from({ length: 290 }, (_, i): [number, number] => archRoad(i * 1.5, archMix(MARVEL_LANE, ARCH_LANE, archEase((i * 1.5 - 87) / 50)))));
const ARCH_COME0 = archOn(archComing, (ARCH_REAR - ARCH_EX) / ARCH_S + ARCH_EX, -ARCH_LANE);   // how far along that way it is at the exchange
const ARCH_FASTEST = (archAt(ARCH_OVER + 0.05) - archAt(ARCH_OVER - 0.05)) / 0.1 / ARCH_S;    // m/s: its speed as it leaves the passage
// How far it has gone, `u` seconds after it left the passage.
const archOnward = (u: number) => { const c = archClamp(u / ARCH_CALM); return ARCH_FASTEST * u + (ARCH_OUT - ARCH_FASTEST) * (ARCH_CALM * (c ** 6 - 3 * c ** 5 + 2.5 * c ** 4) + Math.max(0, u - ARCH_CALM)); };
const archTmp = new THREE.Vector3();
function archPose(t: number, o: MarvelPose): MarvelPose {
  const a = t + ARCH_FROM, small = a >= ARCH_TS - 1e-6; let hx: number, hz: number;
  if (!small) {
    const d = ARCH_COME0 + ARCH_V * (a - ARCH_TS), [x, z] = archComing.at(d), [bx, bz] = archComing.at(d - 0.6), [fx, fz] = archComing.at(d + 2.4), l = Math.hypot(fx - bx, fz - bz), y = archFloor(x);
    hx = (fx - bx) / l; hz = (fz - bz) / l; archTo(false, x, y, z, archTmp); o.yaw = Math.atan2(-hz, hx); o.pitch = Math.atan2(archFloor(x + hx * 4) - y, 4); o.rolled = ARCH_V * t; o.speed = ARCH_V;
  } else {
    const past = a - ARCH_OVER, d = past < 0 ? archAt(a) : ARCH_LAST + ARCH_S * archOnward(past), P = archPlace(d);
    archTo(true, P.x, P.y, P.z, archTmp); o.yaw = Math.atan2(-P.hx, -P.hz); o.pitch = Math.atan2(P.rise, 4 * ARCH_S); o.rolled = ARCH_V * (ARCH_TS - ARCH_FROM) + (d - ARCH_D0) / ARCH_S;
    o.speed = past < 0 ? (archAt(a + 0.05) - archAt(a - 0.05)) / 0.1 / ARCH_S : archMix(ARCH_FASTEST, ARCH_OUT, archEase(past / ARCH_CALM));
  }
  o.x = archTmp.x; o.y = archTmp.y; o.z = archTmp.z; o.roll = 0; o.scale = 1; return o;
}
// The marvel's x where it is `u` seconds after it left the passage. (It goes over to the kerb lane there, so it gets a little less far than it drives.)
const archBeyond = (u: number) => ARCH_X + (ARCH_STREET - ARCH_WAY.at(ARCH_LAST + ARCH_S * archOnward(u))[1]) / ARCH_S;
const ARCH_SECS = ARCH_OVER - ARCH_FROM + ARCH_ON, ARCH_TO = archBeyond(ARCH_ON), ARCH_AT0 = ARCH_X0 + archComing.at(ARCH_COME0 + ARCH_V * (ARCH_FROM - ARCH_TS))[0];
// While the follow camera has the picture, at both ends, the journey holds the truck to be where it is drawn. In between it goes from T1 to T2 at a pace of its own, with the same speed at both.
const ARCH_T1 = 6.2, ARCH_T2 = ARCH_SECS - ARCH_ON + 1, ARCH_X1 = ARCH_AT0 + ARCH_V * ARCH_T1, ARCH_X2 = archBeyond(1), ARCH_V2 = (archBeyond(1.05) - archBeyond(0.95)) / 0.1;
function archAlong(t: number): number {
  if (t <= ARCH_T1) return ARCH_AT0 + ARCH_V * t;
  if (t >= ARCH_T2) return archBeyond(t - ARCH_SECS + ARCH_ON);
  const L = ARCH_T2 - ARCH_T1, u = (t - ARCH_T1) / L, n = 15, base = (q: number) => L * (ARCH_V * (1 - (1 - q) ** n) + ARCH_V2 * q ** n) / n;
  return ARCH_X1 + base(u) + (ARCH_X2 - ARCH_X1 - base(1)) * u * u * (3 - 2 * u);
}
export const MARVEL_ARCH_WAY: MarvelWay = { id: "arch", length: ARCH_LENGTH, from: ARCH_AT0, to: ARCH_TO, secs: ARCH_SECS, along: archAlong, pose: archPose };
