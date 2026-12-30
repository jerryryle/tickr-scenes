// The house of three gravities (tools/view/svdland.ts): a limestone hall open to the street like a doll's house, where down is
// the floor for some people, a side wall for others and the ceiling for the rest.
//
// The hall's four long surfaces (its floor, right wall, ceiling and left wall) are all furnished alike. Each has a
// door at its foot, a flight along the back wall to a raised door, a table and a tree, built once in the surface's
// own terms (svdlhPut) and turned to it. A stair fills each corner at 45 degrees with a rise as long as its tread.
// What is a tread to people on one surface is a riser to people on the next, so a walker climbs it from one
// down into the other. The people walk by footfalls (SvdlhFall): each foot is planted in the middle of a tread or
// on the floor, stays there until the other foot has landed, and swings to the footfall after it. Every tread takes the
// colour of the surface it is level with, which tells whose stair it is.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import type { ViewCtx } from "./subject.ts";

const SVDLH_W = 7, SVDLH_H = 5.25, SVDLH_D = 7;   // m: half the hall's width, half its height, and its depth
const SVDLH_STEPS = 8, SVDLH_STEP = 0.32;        // a corner stair's steps, and each one's rise and tread (m)
const SVDLH_CORNER = SVDLH_STEPS * SVDLH_STEP;
const SVDLH_FRONT = -1.95, SVDLH_BACK = -6.2;     // z of the walkers' lane over the corner stairs, and of the flights on the back wall
const SVDLH_RISE = 0.25, SVDLH_TREAD = 0.4, SVDLH_FLIGHT = 7;   // a back wall flight's steps
const SVDLH_UP = SVDLH_RISE * SVDLH_FLIGHT, SVDLH_DOOR = -3.1, SVDLH_HIGH = 2.2;   // m: the raised door's sill, and where the two doors stand along a surface
// The surfaces in order round the hall: the way along each, its up, and its distance and half length from the middle.
const SVDLH_FACES = [
  { ax: 1, ay: 0, ux: 0, uy: 1, off: SVDLH_H, half: SVDLH_W, ink: 0xc9925c },    // the floor
  { ax: 0, ay: 1, ux: -1, uy: 0, off: SVDLH_W, half: SVDLH_H, ink: 0x7f8a94 },   // the right wall
  { ax: -1, ay: 0, ux: 0, uy: -1, off: SVDLH_H, half: SVDLH_W, ink: 0x8d6a5e },  // the ceiling
  { ax: 0, ay: -1, ux: 1, uy: 0, off: SVDLH_W, half: SVDLH_H, ink: 0x7f8a94 },   // the left wall
] as const;
const SVDLH_TABLE = -4.6;   // z of the tables, between the lanes over the corner stairs and the flights
const SVDLH_PLASTER = 0xe9dfc8, SVDLH_TRIM = 0xf6f0e0, SVDLH_DARK = 0x2a2624, SVDLH_WOOD = 0x6a4630;

// A place on surface f: s along it from its middle, h over it, in the hall's own x and y.
const svdlhX = (f: number, s: number, h: number) => { const F = SVDLH_FACES[f]; return F.ax * s + F.ux * (h - F.off); };
const svdlhY = (f: number, s: number, h: number) => { const F = SVDLH_FACES[f]; return F.ay * s + F.uy * (h - F.off); };
// A box on surface f, from its corners in the surface's terms.
function svdlhPut(b: Batch, f: number, s0: number, h0: number, z0: number, s1: number, h1: number, z1: number, color: number) {
  b.span(svdlhX(f, s0, h0), svdlhY(f, s0, h0), z0, svdlhX(f, s1, h1), svdlhY(f, s1, h1), z1, color);
}
// A flat four-sided face from its corners in surface f's terms (s, h, z), facing the way n points in those terms.
function svdlhFace(b: Batch, f: number, ps: [number, number, number][], n: [number, number, number], color: number) {
  const F = SVDLH_FACES[f], P = ps.map(([s, h, z]) => [svdlhX(f, s, h), svdlhY(f, s, h), z] as const), N = [F.ax * n[0] + F.ux * n[1], F.ay * n[0] + F.uy * n[1], n[2]] as const;
  for (let i = 1; i + 1 < P.length; i++) b.tri(...P[0], ...P[i], ...P[i + 1], color, N);
}
// A stair on surface f from s0 on: n steps, the last `last` m deep, between z0 and z1. Its treads and risers take the pale
// colour of the surface each is level with. Its faces share their corners, since a corner in the middle of another
// face's edge lets a dotted line of the background through.
function svdlhSteps(b: Batch, f: number, s0: number, tread: number, rise: number, n: number, last: number, z0: number, z1: number, side: number) {
  const tint = (g: number) => new THREE.Color(SVDLH_FACES[g % 4].ink).lerp(new THREE.Color(SVDLH_TRIM), 0.45).getHex(), top = tint(f), riser = tint(f + 1), end = tint(f + 3);
  for (let i = 0; i < n; i++) {
    const a = s0 + tread * i, c = a + (i === n - 1 ? last : tread), h = rise * (i + 1), g = rise * i;
    svdlhFace(b, f, [[a, h, z0], [a, h, z1], [c, h, z1], [c, h, z0]], [0, 1, 0], top); svdlhFace(b, f, [[a, g, z0], [a, g, z1], [a, h, z1], [a, h, z0]], [-1, 0, 0], riser);
    for (const z of [z0, z1]) svdlhFace(b, f, [[c, 0, z], ...(i ? [[a, 0, z]] : []), [a, g, z], [a, h, z], [c, h, z]] as [number, number, number][], [0, 0, z === z1 ? 1 : -1], side);
  }
  const c = s0 + tread * (n - 1) + last; svdlhFace(b, f, [[c, 0, z0], [c, 0, z1], [c, rise * n, z1], [c, rise * n, z0]], [1, 0, 0], end);
}
// The hall's inside, lit once and for all by a lamp in its middle, since it is drawn unlit.
function svdlhInside(): THREE.BufferGeometry {
  const b = new Batch(), W = SVDLH_W, H = SVDLH_H, D = SVDLH_D;
  // (The surfaces are laid in 2 m tiles so that the lamp's light can fall off across them.)
  for (let f = 0; f < 4; f++) {
    const F = SVDLH_FACES[f], n = Math.round(F.half), w = F.half / n;
    for (let i = -n; i < n; i++) for (let j = 0; j < 4; j++) svdlhFace(b, f, [[i * w, 0, -j * D / 4], [(i + 1) * w, 0, -j * D / 4], [(i + 1) * w, 0, -(j + 1) * D / 4], [i * w, 0, -(j + 1) * D / 4]], [0, 1, 0], (i + j) % 2 ? F.ink : new THREE.Color(F.ink).multiplyScalar(0.86).getHex());
  }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const x = -W + i * 2, y = -H + j * 2.1, P = [[x, y], [x + 2, y], [x + 2, y + 2.1], [x, y + 2.1]]; for (const k of [1, 2]) b.tri(P[0][0], P[0][1], -D, P[k][0], P[k][1], -D, P[k + 1][0], P[k + 1][1], -D, 0xc9b48e, [0, 0, 1]); }
  for (let f = 0; f < 4; f++) {
    const F = SVDLH_FACES[f], S = F.half, g = (f + 1) % 4;
    // The stair up out of this surface's end and onto the next.
    svdlhSteps(b, f, S - SVDLH_CORNER, SVDLH_STEP, SVDLH_STEP, SVDLH_STEPS, SVDLH_STEP, SVDLH_FRONT - 1, SVDLH_FRONT + 1, new THREE.Color(SVDLH_PLASTER).multiplyScalar(0.8).getHex());
    // The flight along the back wall with its landing, and the two doors.
    svdlhSteps(b, f, SVDLH_HIGH - 0.8 - SVDLH_TREAD * SVDLH_FLIGHT, SVDLH_TREAD, SVDLH_RISE, SVDLH_FLIGHT, SVDLH_TREAD + 1.6, SVDLH_BACK - 0.75, SVDLH_BACK + 0.75, new THREE.Color(SVDLH_PLASTER).multiplyScalar(0.72).getHex());
    for (const [s, h] of [[SVDLH_DOOR, 0], [SVDLH_HIGH, SVDLH_UP]]) {
      svdlhPut(b, f, s - 0.75, h, -D, s + 0.75, h + 2.35, -D + 0.12, SVDLH_TRIM); svdlhPut(b, f, s - 0.55, h, -D, s + 0.55, h + 2.15, -D + 0.16, SVDLH_DARK);
    }
    // A table and two stools, and a tree in a pot.
    const t = -0.2, z = SVDLH_TABLE;
    svdlhPut(b, f, t - 0.7, 0.72, z - 0.45, t + 0.7, 0.82, z + 0.45, SVDLH_WOOD); svdlhPut(b, f, t - 0.1, 0, z - 0.1, t + 0.1, 0.72, z + 0.1, SVDLH_WOOD);
    for (const k of [-1, 1]) svdlhPut(b, f, t + k * 1.1 - 0.2, 0, z - 0.2, t + k * 1.1 + 0.2, 0.45, z + 0.2, SVDLH_WOOD);
    const p = -SVDLH_HIGH + (g % 2 ? 0.2 : -1), turn = Math.atan2(-F.ux, F.uy);
    svdlhPut(b, f, p - 0.3, 0, -3.7, p + 0.3, 0.5, -3.1, 0xb9573a);
    b.cone(svdlhX(f, p, 1.45), svdlhY(f, p, 1.45), -3.4, 0.55, 1.9, 0x3d6b45, 7, 0, 0, turn);
  }
  const g = b.build(new THREE.MeshBasicMaterial())!.geometry, P = g.getAttribute("position"), N = g.getAttribute("normal"), C = g.getAttribute("color"), to = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let v = 0; v < P.count; v++) {
    to.set(-P.getX(v), -P.getY(v), -2.2 - P.getZ(v)); const d = to.length(); nn.fromBufferAttribute(N, v);
    const k = 0.46 + 0.62 * Math.max(0, nn.dot(to) / d) * Math.min(1, 6 / d) + 0.1 * Math.max(0, nn.z);
    C.setXYZ(v, C.getX(v) * k, C.getY(v) * k, C.getZ(v) * k);
  }
  return g;
}
// The building round the hall, in pale limestone: plain side walls with tall windows, a deep frame to the open front with a
// pilaster at each side, a cornice, and an attic storey set back over it. Its foot is at y = 0 and its open front in the plane z = 0.
function svdlhOutside(b: Batch, y: number) {
  const W = SVDLH_W, H = SVDLH_H, D = SVDLH_D, stone = 0xbdb49e, pale = 0xd6cdb6, shade = 0x8f8772, bronze = 0x4a4234, x1 = W + 0.7, y1 = y + H + 0.6, back = -D - 0.7;
  b.span(-x1, 0, back, -W - 0.12, y1, 0, stone); b.span(W + 0.12, 0, back, x1, y1, 0, stone);
  b.span(-W - 0.12, 0, back, W + 0.12, y1, -D - 0.12, stone); b.span(-W - 0.12, y + H + 0.12, -D - 0.12, W + 0.12, y1, 0, stone);
  b.span(-W - 0.12, 0, -D - 0.12, W + 0.12, y - H - 0.12, 0, shade);
  for (const k of [-1, 1]) {
    b.span(k * W, 0, 0, k * (x1 + 0.15), y1, 0.35, pale); b.span(k * (W - 0.06), 0, 0.3, k * (x1 + 0.3), 0.7, 0.55, shade); b.span(k * (W - 0.06), y1 - 0.5, 0.3, k * (x1 + 0.3), y1, 0.55, pale);
  }
  b.span(-W, y + H, 0, W, y1, 0.35, pale); b.span(-x1 - 0.2, 0, 0, x1 + 0.2, y - H, 0.4, shade); b.span(-3, 0, 0.4, 3, (y - H) / 2, 0.8, shade);
  b.span(-x1 - 0.35, y1, back - 0.3, x1 + 0.35, y1 + 0.4, 0.75, pale); b.span(-x1 + 0.4, y1 + 0.4, back + 0.5, x1 - 0.4, y1 + 1.5, -0.6, stone); b.span(-x1 + 0.2, y1 + 1.5, back + 0.3, x1 - 0.2, y1 + 1.75, -0.4, bronze);
  // (Its side windows are as high as two storeys, and light after dark.)
  for (const k of [-1, 1]) for (const u of [-1.7, -3.85, -6]) { b.span(k * x1, 1.1, u - 0.72, k * (x1 + 0.1), 9.7, u + 0.72, pale); b.aux.set(0, 0, -2); b.span(k * x1, 1.4, u - 0.48, k * (x1 + 0.14), 9.4, u + 0.48, 0x3b4043); b.aux.set(0, 0, -1); for (const v of [4, 6.7]) b.span(k * x1, v, u - 0.48, k * (x1 + 0.18), v + 0.16, u + 0.48, bronze); }
}

// One footfall: the middle of the sole, the way up from the surface it is on, the way it points, the hip's height over it,
// and how far the walker's down has turned from surface f's to the next one's (radians).
interface SvdlhFall { x: number; y: number; z: number; ux: number; uy: number; ax: number; ay: number; az: number; hip: number; bx: number; by: number }
const SVDLH_PACE = 0.5, SVDLH_HOLD = 1.2;   // s between footfalls; how many of those a foot stays planted for (the other lands at 1)
const SVDLH_HIP = 0.95, SVDLH_THIGH = 0.45, SVDLH_SHIN = 0.45, SVDLH_ANKLE = 0.08, SVDLH_APART = 0.11;   // m: the hip's height, the leg's bones, the ankle's height, and a foot's distance from the middle
const SVDLH_SOLE = 0.26, SVDLH_STRIDE = 0.58;   // m: a shoe's length, and the stride on the flat
const svdlhFall = (f: number, s: number, h: number, z: number, hip: number, along = 1, out = 0): SvdlhFall => { const F = SVDLH_FACES[f]; return { x: svdlhX(f, s, h), y: svdlhY(f, s, h), z, ux: F.ux, uy: F.uy, ax: F.ax * along, ay: F.ay * along, az: out, hip, bx: F.ux, by: F.uy }; };
// The front lane at z: once round the hall over the corner stairs. The lower half of a stair is climbed on the treads
// of the surface it leaves and the upper half on the treads of the next, and the body leans from one down to the other.
function svdlhRound(z: number): SvdlhFall[] {
  const out: SvdlhFall[] = [], N = SVDLH_STEPS, t = SVDLH_STEP;
  for (let f = 0; f < 4; f++) {
    const g = (f + 1) % 4, F = SVDLH_FACES[f], G = SVDLH_FACES[g], a = -F.half + t * (N - 0.5), b = -a, n = Math.round((b - a) / SVDLH_STRIDE);
    for (let i = 1; i < n; i++) out.push(svdlhFall(f, a + (b - a) * i / n, 0, z, SVDLH_HIP));
    for (let i = 0; i < N; i++) {
      const p = i < N / 2 ? svdlhFall(f, F.half - t * (N - i - 0.5), t * (i + 1), z, SVDLH_HIP) : svdlhFall(g, -G.half + t * (i + 0.5), t * (N - i), z, SVDLH_HIP);
      const k = svdlhEase((i + 0.5) / N) * Math.PI / 2; p.bx = F.ux * Math.cos(k) + G.ux * Math.sin(k); p.by = F.uy * Math.cos(k) + G.uy * Math.sin(k); out.push(p);
    }
  }
  return out;
}
// The back lane on surface f: out of the door at its foot, up the flight a tread to a footfall, and in at the raised door.
function svdlhClimb(f: number): SvdlhFall[] {
  const z = SVDLH_BACK, d = SVDLH_DOOR, e = SVDLH_HIGH, u = SVDLH_UP, foot = SVDLH_HIGH - 0.8 - SVDLH_TREAD * SVDLH_FLIGHT, H = SVDLH_HIP;
  return [svdlhFall(f, d, 0, z - 1.35, H, 0, 1), svdlhFall(f, d, 0, z - 0.8, H, 0, 1), svdlhFall(f, d + 0.15, 0, z - 0.3, H, 0.7, 0.7), svdlhFall(f, d + 0.6, 0, z, H), svdlhFall(f, d + 1.2, 0, z, H),
    ...Array.from({ length: SVDLH_FLIGHT }, (_, i) => svdlhFall(f, foot + SVDLH_TREAD * (i + 0.5), SVDLH_RISE * (i + 1), z, SVDLH_HIP)),
    svdlhFall(f, e - 0.5, u, z, H), svdlhFall(f, e - 0.08, u, z - 0.25, H, 0.7, -0.7), svdlhFall(f, e, u, z - 0.8, H, 0, -1), svdlhFall(f, e, u, z - 1.35, H, 0, -1)];
}
const svdlhEase = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
// The same lane walked the other way.
const svdlhBackward = (lane: SvdlhFall[]) => lane.map((p) => ({ ...p, ax: -p.ax, ay: -p.ay, az: -p.az })).reverse();

// The solid boxes of the stairs in the hall's frame, which a swinging foot has to clear.
type SvdlhBox = [number, number, number, number, number, number];
function svdlhStairs(): SvdlhBox[] {
  const out: SvdlhBox[] = [], add = (f: number, s0: number, h0: number, z0: number, s1: number, h1: number, z1: number) => { const x = [svdlhX(f, s0, h0), svdlhX(f, s1, h1)], y = [svdlhY(f, s0, h0), svdlhY(f, s1, h1)]; out.push([Math.min(...x), Math.min(...y), z0, Math.max(...x), Math.max(...y), z1]); };
  for (let f = 0; f < 4; f++) {
    const S = SVDLH_FACES[f].half, s0 = SVDLH_HIGH - 0.8 - SVDLH_TREAD * SVDLH_FLIGHT; add(f, -S, -1, -SVDLH_D, S, 0, 0);
    for (let i = 0; i < SVDLH_STEPS; i++) add(f, S - SVDLH_STEP * (SVDLH_STEPS - i), 0, SVDLH_FRONT - 1, S, SVDLH_STEP * (i + 1), SVDLH_FRONT + 1);
    for (let i = 0; i < SVDLH_FLIGHT; i++) add(f, s0 + SVDLH_TREAD * i, 0, SVDLH_BACK - 0.75, SVDLH_HIGH + 0.8, SVDLH_RISE * (i + 1), SVDLH_BACK + 0.75);
  }
  return out;
}
const svdlhInto = (B: SvdlhBox, x: number, y: number, z: number) => Math.min(x - B[0], B[3] - x, y - B[1], B[4] - y, z - B[2], B[5] - z);   // how far inside a box a point is (m; under 0 outside)

// A pose: where each part's own frame stands. `sole` is the foot's place, with its way on (X), up (U) and across (Z).
interface SvdlhSole { p: THREE.Vector3; X: THREE.Vector3; U: THREE.Vector3; Z: THREE.Vector3 }
const svdlhSole = (): SvdlhSole => ({ p: new THREE.Vector3(), X: new THREE.Vector3(), U: new THREE.Vector3(), Z: new THREE.Vector3() });
// Someone walking a lane. A lane with `period` over its length leaves them out of sight for the rest of it.
class SvdlhWalk {
  private lift: number[] = []; private a = svdlhSole(); private b = svdlhSole();
  readonly foot = [svdlhSole(), svdlhSole()]; readonly hip = svdlhSole(); planted = [true, true]; seen = true;
  private lane: SvdlhFall[];
  constructor(lane: SvdlhFall[], readonly period: number, readonly start: number, solids: SvdlhBox[]) {
    this.lane = lane.map((p) => ({ ...p }));
    // Each swing is lifted by as little as clears the steps by 3 cm, found here once.
    for (let n = 0; n < period; n++) {
      let lift = 0.07;
      for (; lift < 0.6; lift += 0.03) { this.lift[n] = lift; if (this.clear(n, solids) > 0.03) break; }
    }
    // Where a leg would not reach its foot, on a stair and beside one, the hip is lowered over the footfalls about it.
    for (let more = true, tries = 0; more && tries < 80; tries++) {
      more = false; const low = new Set<SvdlhFall>();
      for (let beat = 0; beat < period; beat += 0.1) { this.pose((beat - start) * SVDLH_PACE); if (this.seen && this.reach() > SVDLH_THIGH + SVDLH_SHIN - 0.01) { const n = Math.floor(beat - SVDLH_HOLD / 2 + 0.5); for (const i of [-1, 0, 1]) low.add(this.at(n + i)); more = true; } }
      for (const p of low) p.hip -= 0.01;
    }
  }
  private at(n: number): SvdlhFall { const L = this.lane, m = ((n % this.period) + this.period) % this.period; return this.period === L.length ? L[m] : L[m < L.length ? m : m - L.length < (this.period - L.length) / 2 ? L.length - 1 : 0]; }
  private plant(n: number, out: SvdlhSole) {
    const p = this.at(n), side = n & 1 ? SVDLH_APART : -SVDLH_APART; out.X.set(p.ax, p.ay, p.az).normalize(); out.U.set(p.ux, p.uy, 0); out.Z.crossVectors(out.X, out.U); out.p.set(p.x, p.y, p.z).addScaledVector(out.Z, side);
  }
  // The foot a share t of the way from footfall n to the one after next. It goes up before it goes on, or on before down.
  private swing(n: number, t: number, out: SvdlhSole) {
    const { a, b } = this; this.plant(n, a); this.plant(n + 2, b); const m = ((n % this.period) + this.period) % this.period;
    const U = out.U.copy(a.U).add(b.U).normalize(), d = out.X.subVectors(b.p, a.p), c = d.dot(U), on = c > 0.02 ? svdlhEase((t - 0.15) / 0.85) : c < -0.02 ? svdlhEase(t / 0.85) : svdlhEase(t), up = c > 0 ? svdlhEase(t * 2.2) : 1 - svdlhEase((1 - t) * 2.2);
    out.p.copy(a.p).addScaledVector(d, on).addScaledVector(U, c * (up - on) + this.lift[m] * Math.sin(Math.PI * t));
    const k = svdlhEase((t - 0.15) / 0.7); out.U.copy(a.U).lerp(b.U, k).normalize(); out.X.copy(a.X).lerp(b.X, k); out.X.addScaledVector(out.U, -out.X.dot(out.U)).normalize(); out.Z.crossVectors(out.X, out.U);
  }
  private clear(n: number, solids: SvdlhBox[]) {
    const o = this.b0, q = new THREE.Vector3(); let least = 1;
    for (let t = 0.2; t < 0.85; t += 0.05) { this.swing(n, t, o); for (const x of [-0.5, 0, 0.5]) for (const z of [-0.05, 0.05]) { q.copy(o.p).addScaledVector(o.X, x * SVDLH_SOLE).addScaledVector(o.Z, z); for (const B of solids) least = Math.min(least, -svdlhInto(B, q.x, q.y, q.z)); } }
    return least;
  }
  private b0 = svdlhSole();
  // The longer of the two ways from a hip joint to its ankle (m).
  reach() { const H = this.hip; return Math.max(...this.foot.map((f, k) => this.b0.p.copy(H.p).addScaledVector(H.Z, k ? SVDLH_APART : -SVDLH_APART).addScaledVector(f.U, -SVDLH_ANKLE).addScaledVector(f.X, 0.05).distanceTo(f.p))); }
  pose(time: number) {
    const beat = this.start + time / SVDLH_PACE;
    for (const side of [0, 1]) { const n = Math.floor((beat - side) / 2) * 2 + side, t = beat - n; this.planted[side] = t <= SVDLH_HOLD; if (this.planted[side]) this.plant(n, this.foot[side]); else this.swing(n, (t - SVDLH_HOLD) / (2 - SVDLH_HOLD), this.foot[side]); }
    // The hip goes over the footfalls along a smooth curve (a quadratic B-spline), over each at the middle of its stance.
    const w = beat - SVDLH_HOLD / 2 + 0.5, n = Math.floor(w), k = w - n, H = this.hip, W = [(1 - k) * (1 - k) / 2, 0.5 + k - k * k, k * k / 2]; let hip = 0; H.p.set(0, 0, 0); H.X.set(0, 0, 0); H.U.set(0, 0, 0);
    W.forEach((q, i) => { const p = this.at(n - 1 + i); H.p.x += p.x * q; H.p.y += p.y * q; H.p.z += p.z * q; H.X.x += p.ax * q; H.X.y += p.ay * q; H.X.z += p.az * q; H.U.x += p.bx * q; H.U.y += p.by * q; hip += p.hip * q; });
    H.U.normalize(); H.X.addScaledVector(H.U, -H.X.dot(H.U)).normalize(); H.Z.crossVectors(H.X, H.U); H.p.addScaledVector(H.U, hip); this.seen = H.p.z > -SVDLH_D - 0.35;
  }
}
// Someone's parts, each a block: its size (forward, up, across) and its colour. The first six are the legs' bones and shoes, left and
// right, and the rest stand on the hip, `at` its middle's height over it.
const SVDLH_BODY: { size: [number, number, number]; at: [number, number]; ink: "coat" | "legs" | "skin" | "hair" | "shoe" }[] = [
  ...[0, 1].flatMap(() => [{ size: [0.19, SVDLH_THIGH + 0.06, 0.18], at: [0, 0], ink: "legs" }, { size: [0.15, SVDLH_SHIN + 0.04, 0.15], at: [0, 0], ink: "legs" }, { size: [SVDLH_SOLE, 0.09, 0.12], at: [0, 0], ink: "shoe" }] as const),
  { size: [0.32, 0.66, 0.48], at: [0, 0.26], ink: "coat" }, { size: [0.26, 0.26, 0.24], at: [0.02, 0.71], ink: "skin" }, { size: [0.3, 0.1, 0.28], at: [-0.02, 0.86], ink: "hair" },
] as { size: [number, number, number]; at: [number, number]; ink: "coat" | "legs" | "skin" | "hair" | "shoe" }[];
// Everyone in the hall: five go round it one way in the front lane and two the other way behind them, two keep to each
// surface's flight, both going the same way, and one stands at each table. All of it repeats every 40 s.
function svdlhPeople(): SvdlhWalk[] {
  const out: SvdlhWalk[] = [], solids = svdlhStairs(), on = svdlhRound(SVDLH_FRONT + 0.4), back = svdlhBackward(svdlhRound(SVDLH_FRONT - 0.4)), R = on.length;
  for (let i = 0; i < 5; i++) out.push(new SvdlhWalk(on, R, i * R / 5 + i * 0.37, solids));
  for (let i = 0; i < 2; i++) out.push(new SvdlhWalk(back, R, i * R / 2 + 5.6 + i * 0.4, solids));
  for (let f = 0; f < 4; f++) { const lane = f % 2 ? svdlhBackward(svdlhClimb(f)) : svdlhClimb(f); for (const k of [0, 1]) out.push(new SvdlhWalk(lane, R / 4, f * 2.7 + k * R / 8, solids)); }
  return out;
}

// The whole building, its foot at y = 0 and its open front in the plane z = 0 facing +z, and its people at a time in seconds.
export function svdlhBuild(ctx: ViewCtx): { root: THREE.Group; frame(t: number): void } {
  const root = new THREE.Group(), y = 0.8 + SVDLH_H, sh = new Batch(); svdlhOutside(sh, y); root.add(sh.build(ctx.mats.solid)!);
  const plain = new THREE.MeshBasicMaterial({ vertexColors: true }), hall = new THREE.Mesh(svdlhInside(), plain); hall.position.set(0, y, 0); root.add(hall);
  // The light that falls out of the open front after dark: a pale pool on the ground before it.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; void main() { float a = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * vUv.y * vUv.y; gl_FragColor = vec4(vec3(0.62, 0.42, 0.2) * a, 1.0); }",
  }));
  glow.scale.set(19, 7, 1); glow.position.set(0, 0.05, 3.9); glow.rotation.x = -Math.PI / 2; root.add(glow);
  const walkers = svdlhPeople(), NB = SVDLH_BODY.length, count = walkers.length + 4, box = new THREE.BoxGeometry(1, 1, 1), bn = box.getAttribute("normal"), bc = new Float32Array(bn.count * 3);
  for (let v = 0; v < bn.count; v++) bc.fill(bn.getY(v) > 0.5 ? 1 : bn.getX(v) > 0.5 ? 0.92 : 0.76, v * 3, v * 3 + 3);
  box.setAttribute("color", new THREE.BufferAttribute(bc, 3));
  const people = new THREE.InstancedMesh(box, plain, count * NB); people.frustumCulled = false; hall.add(people);
  const coats = [0x22242a, 0x5a2a28, 0x2c2e34, 0x24324a, 0x3a3d44, 0x22242a], cc = new THREE.Color();
  for (let i = 0; i < count; i++) SVDLH_BODY.forEach((b, j) => people.setColorAt(i * NB + j, cc.setHex(b.ink === "coat" ? coats[i % 6] : b.ink === "legs" ? 0x2c2c34 : b.ink === "skin" ? [0xd9a57c, 0x9a6440, 0xe8c09a][i % 3] : 0x17130f)));
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), O = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3();
  const put = (i: number, j: number, X: THREE.Vector3, U: THREE.Vector3, Z: THREE.Vector3, p: THREE.Vector3) => people.setMatrixAt(i * NB + j, M.makeBasis(X, U, Z).setPosition(p).scale(S.set(...SVDLH_BODY[j].size)));
  // One block along a bone from a to b, facing as near to `to` as it can.
  const bone = (i: number, j: number, a: THREE.Vector3, b: THREE.Vector3, Z: THREE.Vector3) => { const U = B.subVectors(a, b).normalize(); X.crossVectors(U, Z).normalize(); put(i, j, X, U, O.crossVectors(X, U), a.clone().add(b).multiplyScalar(0.5)); };
  const figure = (i: number, hip: SvdlhSole, feet: SvdlhSole[]) => {
    feet.forEach((f, k) => {
      // (The knee bends forward, as far as the leg's two bones need.)
      const h = hip.p.clone().addScaledVector(hip.Z, k ? SVDLH_APART : -SVDLH_APART), an = f.p.clone().addScaledVector(f.U, SVDLH_ANKLE).addScaledVector(f.X, -0.05), d = an.clone().sub(h), l = Math.min(d.length(), SVDLH_THIGH + SVDLH_SHIN - 1e-4), D = d.normalize(), c = (l * l + SVDLH_THIGH ** 2 - SVDLH_SHIN ** 2) / (2 * l), out = Math.sqrt(Math.max(0, SVDLH_THIGH ** 2 - c * c)), F = hip.X.clone().addScaledVector(D, -hip.X.dot(D)).normalize(), knee = h.clone().addScaledVector(D, c).addScaledVector(F, out);
      bone(i, k * 3, h, knee, hip.Z); bone(i, k * 3 + 1, knee, an, hip.Z); put(i, k * 3 + 2, f.X, f.U, f.Z, A.copy(f.p).addScaledVector(f.U, SVDLH_BODY[2].size[1] / 2));
    });
    for (let j = 6; j < NB; j++) put(i, j, hip.X, hip.U, hip.Z, A.copy(hip.p).addScaledVector(hip.X, SVDLH_BODY[j].at[0]).addScaledVector(hip.U, SVDLH_BODY[j].at[1]));
  };
  const gone = new THREE.Matrix4().makeScale(0, 0, 0);
  // Someone stands at each surface's table, facing it.
  for (let f = 0; f < 4; f++) {
    const p = svdlhFall(f, 1.9 - (f % 2) * 0.2, 0, SVDLH_TABLE, SVDLH_HIP, -1), at = (h: number, side: number) => { const o = svdlhSole(); o.X.set(p.ax, p.ay, 0); o.U.set(p.ux, p.uy, 0); o.Z.crossVectors(o.X, o.U); o.p.set(p.x, p.y, p.z).addScaledVector(o.U, h).addScaledVector(o.Z, side); return o; };
    figure(walkers.length + f, at(SVDLH_HIP + 0.01, 0), [at(0, -SVDLH_APART), at(0, SVDLH_APART)]);
  }
  return { root, frame(t) {
    const night = ctx.night.value; plain.color.setRGB(1 + 0.12 * night, 1 - 0.02 * night, 1 - 0.24 * night); glow.visible = night > 0;
    walkers.forEach((w, i) => { w.pose(t); if (w.seen) figure(i, w.hip, w.foot); else for (let j = 0; j < NB; j++) people.setMatrixAt(i * NB + j, gone); });
    people.instanceMatrix.needsUpdate = true;
  } };
}
