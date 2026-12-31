// The crew's motion off the clock (crew.ts Crew): how the driver climbs in and out of the cab and
// the bed, works the cab door, the ramp and the lift gate, reaches, crouches and takes up the hand
// tools, as pure functions of the chore and its progress; and how the whimsy driver's stovepipe
// bends to stay inside a cab (fitStovepipe). The measures the crew is posed by are here too.
import { leavesPushed } from "./housedoor.ts";
import { ARM_U, CHARACTER_HIP_Y, Character, HIP_Y, LEG_L, LEG_U, SHOULDER_Y, blendPose } from "./character.ts";
import type { BodyPose } from "./character.ts";
import { CARGO_BY_ID } from "./cargo.ts";
import type { Chore, ToolRest, YLeg } from "./chores.ts";
import { DOOR_OPEN, DOOR_REACH, FL_MID, HT_LEAD, JACK_LEAD, STAGE_AHEAD, STRAP_PULL, STYLE, WELL_AT, WELL_OVER, fvec, stageGap, strapPulls, teamSpan, wellParts } from "./chores.ts";
import type { DoorGeom } from "./truck.ts";
import type { TruckLayout, TruckModel } from "./truckspec.ts";
import type { Hold } from "./crewpath.ts";
import { Truck, ease } from "./truck.ts";
import { SPECS, UNDERRIDE_Y, truckLayout } from "./truckspec.ts";
import { ARM_F } from "./character.ts";
import * as THREE from "three@0.187.0";
// fitStovepipe bends the whimsy driver's stovepipe (Character.hatBend) just as far as it must
// so that none of it pokes out of a cab it is in. The hat is in a cab when its band is, and then a
// tier's corner pokes out when it is outside the cab (Truck.cabPlace), unless it is out past the
// cab's side, through the driver's door. The forward bends are tried from none outwards, then the
// back ones (FIT_BENDS), so the hat flips from one way to the other only when no forward bend fits.
// The first bend that keeps every corner in is narrowed by halving towards the next bend nearer
// none; when none does, the one that pokes out least is kept.
const FIT_BENDS = [0, ...Array.from({ length: 10 }, (_, i) => (i + 1) / 10), ...Array.from({ length: 10 }, (_, i) => -(i + 1) / 10)];
const fitP = new THREE.Vector3(), fitH = new THREE.Vector3(), fitCorners: THREE.Vector3[] = [];
const fitInv: THREE.Matrix4[] = [];
export function fitStovepipe(d: Character, trucks: readonly (Truck | null)[]) {
  if (!d.stovepipe) return;
  d.root.updateWorldMatrix(true, true);
  d.hatBend(0);
  const out = (m: THREE.Vector3) => Math.max(Math.abs(m.x) - fitH.x, Math.abs(m.y) - fitH.y, Math.abs(m.z) - fitH.z);
  const cabs: [Truck, THREE.Matrix4][] = [];
  for (const t of trucks) {
    if (!t) continue;
    const inv = t.cabInverse(fitInv[cabs.length] ??= new THREE.Matrix4());
    if (out(t.cabPlace(fitP.set(0, 0.33, 0).applyMatrix4(d.headNode.matrixWorld), fitH, inv)) <= 0) cabs.push([t, inv]);
  }
  if (!cabs.length) return;
  // (pokes gives how far the hat pokes out when bent by k: its worst corner's distance out of the cab.)
  const pokes = (k: number) => {
    d.hatBend(k);
    let w = 0;
    for (const c of d.hatCorners(fitCorners)) for (const [t, inv] of cabs) { const m = t.cabPlace(fitP.copy(c), fitH, inv); if (m.z >= -fitH.z) w = Math.max(w, out(m)); }
    return w;
  };
  let best = 0, least = Infinity;
  for (const k of FIT_BENDS) {
    const w = pokes(k);
    if (w <= 0) {
      let lo = k - Math.sign(k) * 0.1, hi = k;   // (lo is the next bend towards none, which was tried already and pokes out)
      if (k !== 0) for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2; if (pokes(m) > 0) lo = m; else hi = m; }
      best = hi; break;
    }
    if (w < least) { least = w; best = k; }
  }
  d.hatBend(best);
}

// ---- the cab door and steps -------------------------------------------------------------------
// The driver's door and the climb into the cab, in the truck's frame (truck.ts buildCab): the door
// hinged at its front edge (dxf, -hw) and swinging out, the two steps below it, the grab handle
// outside on the pillar behind the door and the one just inside the opening ahead of it.
type CV3 = [number, number, number];
export function cabGeom(model: TruckModel) {
  const s = SPECS[model], yf = s.cabFloor, hw = s.cabHW, dl = s.doorLen, dxf = s.cabFront - 0.07, dxb = dxf - dl;
  const belt = yf + (s.cab !== "cabover" ? 0.88 : 0.92);
  return { yf, hw, dl, dxf, dxb, belt, stepX: (dxb + 0.15 + dxf - 0.25) / 2, lower: 0.57, upper: yf - 0.25 };
}
type CabGeom = ReturnType<typeof cabGeom>;
const DOOR_SWING = 1.25;   // Truck.cabDoor 1: the door this far open (rad)
// A point on the door (its own frame: x back from the hinge (negative), y up, z in) when it is
// open by `c` (Truck.cabDoor).
function doorPt(g: CabGeom, c: number, lx: number, ly: number, lz: number): CV3 {
  const th = -DOOR_SWING * ease(c), co = Math.cos(th), si = Math.sin(th);
  return [g.dxf + lx * co + lz * si, ly, -g.hw - lx * si + lz * co];
}
// Where a hand holds: the door's outside handle ("out"), its inside pull ("in") or its rear edge
// ("edge": round the edge while it is open, slipping to the outside beside it as it shuts), or a grab handle
// at a height ("barF" inside ahead of the door, "barR" outside behind it).
type CabHold = "out" | "in" | "edge" | ["barF" | "barR", number];
export function cabGrip(g: CabGeom, h: CabHold, door: number): CV3 {
  if (h === "out") return doorPt(g, door, -g.dl + 0.21, g.belt - 0.125, -0.05);
  if (h === "in") return doorPt(g, door, -g.dl + 0.3, g.belt - 0.2, 0.13);
  if (h === "edge") { const k = THREE.MathUtils.smoothstep(DOOR_SWING * ease(door), 0.1, 0.7); return doorPt(g, door, -g.dl + 0.1 - 0.14 * k, g.yf + 0.3, -0.07 * (1 - k)); }
  return h[0] === "barF" ? [g.dxf - 0.05, h[1], -g.hw + 0.12] : [g.dxb - 0.08, h[1], -g.hw - 0.055];
}
// The door open by c, the angle back: c for an angle (rad).
const doorFor = (th: number) => { const k = THREE.MathUtils.clamp(th / DOOR_SWING, 0, 1); let c = k; for (let i = 0; i < 6; i++) c -= (ease(c) - k) / Math.max(0.05, 6 * c * (1 - c)); return THREE.MathUtils.clamp(c, 0, 1); };
// A key of the climb, at nominal time t (s): the feet's point (x, y, z, yaw: truck frame), how far
// into the seated pose, a lean forward (negative) and a duck (m) and twist of the body, the door,
// whether the door swings free into this key (slowing, or shut: slamming), each foot's place
// (null: on the ground under the hips) and each hand's hold (null: free).
interface ClimbKey { t: number; root: [number, number, number, number]; seat: number; lean: number; duck: number; twist: number; door: number; swing?: boolean;
  lf: CV3 | null; rf: CV3 | null; lh: CabHold | null; rh: CabHold | null }
const ck = (t: number, root: ClimbKey["root"], o: Partial<ClimbKey> = {}): ClimbKey => ({ t, root, seat: 0, lean: 0, duck: 0, twist: 0, door: 0, lf: null, rf: null, lh: null, rh: null, ...o });
// The places the climb goes through.
function cabSpots(g: CabGeom, L: TruckLayout) {
  const face = (from: CV3, to: CV3) => Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
  const G: CV3 = [g.dxb - 0.3, 0, -g.hw - 0.45];     // truckExtents doorX, doorZ
  const IN = -Math.PI / 2;                        // facing the cab
  const X = g.stepX;
  return {
    G, yawOut: face(G, cabGrip(g, "out", 0)),
    B: [X, 0, -g.hw - 0.42] as CV3, IN,
    S1: [X, g.lower - 0.03, -g.hw - 0.24] as CV3, S2: [X, g.upper - 0.03, -g.hw - 0.14] as CV3, S3: [X - 0.05, g.yf, -g.hw + 0.22] as CV3,
    seat: [L.seat.x, L.seat.y - CHARACTER_HIP_Y, L.seat.z] as CV3,
    lowL: [X + 0.11, g.lower, -g.hw - 0.08] as CV3, lowR: [X - 0.11, g.lower, -g.hw - 0.08] as CV3,
    upL: [X + 0.11, g.upper, -g.hw - 0.05] as CV3, upR: [X - 0.11, g.upper, -g.hw - 0.05] as CV3,
    flL: [X + 0.08, g.yf, -g.hw + 0.25] as CV3, flR: [X - 0.12, g.yf, -g.hw + 0.25] as CV3,
    inR: [X - 0.2, g.yf, -g.hw + 0.4] as CV3,
    midL: [X + 0.11, 0.32, -g.hw - 0.3] as CV3,
  };
}
const CLIMB_OPEN = 0.75;   // the door held open this far while the driver climbs in (Truck.cabDoor); climbing down it is flung wide
function climbInKeys(g: CabGeom, L: TruckLayout): ClimbKey[] {
  const S = cabSpots(g, L), y = g.yf, open = CLIMB_OPEN;
  const at = (p: CV3, yaw: number): ClimbKey["root"] => [p[0], p[1], p[2], yaw];
  return [
    ck(0, at(S.G, S.yawOut)),
    ck(0.4, at(S.G, S.yawOut), { rh: "out", lean: -0.24, twist: 0.35 }),
    ck(0.8, at(S.G, S.yawOut), { rh: "out", door: 0.24, lean: -0.08, twist: 0.15 }),
    ck(1.5, at([(S.G[0] + S.B[0]) / 2, 0, (S.G[2] + S.B[2]) / 2], -1.0), { door: open, swing: true }),
    ck(2.15, at(S.B, S.IN), { door: open, lh: "in", rh: ["barR", y + 0.45] }),
    ck(2.45, at(S.B, S.IN), { door: open, lh: "in", rh: ["barR", y + 0.45], rf: S.lowR, lean: -0.12 }),
    // The left hand brings the door in behind them as they go up.
    ck(2.95, at(S.S1, S.IN), { door: open, lh: "in", rh: ["barR", y + 0.7], rf: S.lowR, lf: S.midL }),
    ck(3.35, at(S.S2, S.IN), { door: doorFor(0.62), lh: "in", rh: ["barR", y + 0.8], rf: S.lowR, lf: S.upL, duck: 0.05, lean: -0.1 }),
    ck(3.7, at([S.S3[0], g.yf - 0.12, S.S3[2] - 0.2], S.IN), { door: doorFor(0.6), lh: "in", rh: ["barR", y + 0.85], rf: S.flR, lf: S.upL, duck: 0.25, lean: -0.25 }),
    ck(4.1, at(S.S3, -0.8), { door: doorFor(0.45), lh: "in", rf: S.inR, lf: S.flL, duck: 0.34, lean: -0.4, twist: 0.2 }),
    ck(4.7, at(S.seat, 0), { seat: 1, door: 0.12, lh: "in", lean: -0.3, twist: 0.2 }),
    ck(5.0, at(S.seat, 0), { seat: 1, door: 0, swing: true }),
  ];
}
// away: to walk off back along the truck, turning that way once the door is shut.
function climbOutKeys(g: CabGeom, L: TruckLayout, away: boolean): ClimbKey[] {
  const S = cabSpots(g, L), y = g.yf;
  const at = (p: CV3, yaw: number): ClimbKey["root"] => [p[0], p[1], p[2], yaw];
  return [
    ck(0, at(S.seat, 0), { seat: 1 }),
    ck(0.35, at(S.seat, 0), { seat: 1, lh: "in", lean: -0.3, twist: 0.2 }),
    ck(0.7, at(S.seat, 0), { seat: 1, lh: "in", lean: -0.4, twist: 0.1, door: 0.25 }),
    ck(1.35, at(S.S3, -0.5), { door: 1, swing: true, rf: S.inR, lf: S.flL, duck: 0.2, lean: -0.3, twist: 0.2 }),
    ck(1.8, at(S.S3, S.IN), { door: 1, lh: ["barF", y + 0.88], rh: ["barR", y + 0.95], rf: S.flR, lf: S.flL, duck: 0.18, lean: -0.15 }),
    // Down facing the cab, a foot past the other each time, and the knees giving as they land.
    ck(2.2, at([S.S2[0], g.upper + 0.05, S.S2[2]], S.IN), { door: 1, lh: ["barF", y + 0.88], rh: ["barR", y + 0.9], rf: S.upR, lf: S.flL, duck: 0.05 }),
    ck(2.6, at(S.S1, S.IN), { door: 1, lh: ["barF", y + 0.75], rh: ["barR", y + 0.7], rf: S.upR, lf: S.lowL }),
    ck(3.0, at([S.B[0], 0.08, S.B[2]], S.IN), { door: 1, lh: ["barF", y + 0.55], rh: ["barR", y + 0.45], rf: [S.B[0] - 0.1, 0, S.B[2]], lf: S.lowL, duck: 0.08 }),
    ck(3.3, at(S.B, S.IN), { door: 1, lh: ["barF", y + 0.45], rh: ["barR", y + 0.35], duck: 0.06 }),
    // Back out past the door's edge, facing it: the left hand takes the edge, brings it round in front
    // of them and pushes it shut, and only then do they turn to go.
    ck(3.7, [S.B[0] - 0.16, 0, S.B[2] - 0.1, -1.25], { door: 1, rh: ["barR", y + 0.3] }),
    ck(4.2, [g.dxf - g.dl + 0.05, 0, -g.hw - 0.72, -0.8], { door: 1, lh: "edge", twist: 0.2 }),
    ck(4.7, [g.dxf - g.dl - 0.22, 0, -g.hw - 0.62, -0.8], { door: doorFor(0.6), lh: "edge", twist: 0.1 }),
    ck(5.2, at(S.G, -1.05), { door: 0, lh: "edge" }),
    ck(5.6, at(S.G, away ? -2.1 : -1.3)),
  ];
}
// A truck model's climb keys, worked out once. away: down, to walk off along the truck.
const CLIMB_CACHE = new Map<string, ClimbKey[]>();
export function climbKeys(model: TruckModel, up: boolean, away = false) {
  const k = model + (up ? "|in" : away ? "|away" : "|out");
  let keys = CLIMB_CACHE.get(k);
  if (!keys) { const g = cabGeom(model), L = truckLayout(model); keys = up ? climbInKeys(g, L) : climbOutKeys(g, L, away); CLIMB_CACHE.set(k, keys); }
  return keys;
}
// Where a climb has the driver at u of it (truck frame x, y, z, yaw): through each key without
// stopping there where they go on the same way, and never past one.
export function climbRoot(keys: ClimbKey[], u: number): ClimbKey["root"] {
  const T = u * keys[keys.length - 1].t;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= T) i++;
  const len = keys[i + 1].t - keys[i].t, f = THREE.MathUtils.clamp((T - keys[i].t) / len, 0, 1);
  const pace = (k: number, j: number) => k < 0 || k > keys.length - 2 ? 0 : (j === 3 ? wrapYaw(keys[k + 1].root[3] - keys[k].root[3]) : keys[k + 1].root[j] - keys[k].root[j]) / (keys[k + 1].t - keys[k].t);
  const through = (p: number, q: number) => p * q > 0 ? 2 * p * q / (p + q) : 0;
  return keys[i].root.map((a, j) => {
    const v = pace(i, j);
    return a + len * (v * ease(f) + through(pace(i - 1, j), v) * f * (1 - f) ** 2 - through(v, pace(i + 1, j)) * f * f * (1 - f));
  }) as ClimbKey["root"];
}
// Whether both feet are on the ground from one key to the next; and the times in a climb of `len`
// where they leave it or come down to it.
export const onGround = (a: ClimbKey, b: ClimbKey) => !a.lf && !a.rf && !b.lf && !b.rf && !a.seat && !b.seat && a.root[1] === 0 && b.root[1] === 0;
export function climbCuts(keys: ClimbKey[], len: number): number[] {
  const k = len / keys[keys.length - 1].t;
  return keys.slice(1, -1).filter((q, i) => onGround(keys[i], q) !== onGround(q, keys[i + 2])).map((q) => q.t * k);
}
// Whether the driver goes back along the truck once down from the cab (else on past its nose).
export const walksAway = (plan: Chore[]) => { const w = plan[plan.findIndex((c) => c.kind === "climbDown") + 1]; return !!w?.a && w.b![0] < w.a[0]; };
// The cab door during a climb (the keys' own), for Truck.cabDoor.
const CLIMB_G = cabGeom("box26"), CLIMB_L = truckLayout("box26");
const CLIMB_KEYS = { in: climbInKeys(CLIMB_G, CLIMB_L), out: climbOutKeys(CLIMB_G, CLIMB_L, false), away: climbOutKeys(CLIMB_G, CLIMB_L, true) };
export function climbDoor(t: number, len: number, up: boolean, away = false) {
  const keys = up ? CLIMB_KEYS.in : away ? CLIMB_KEYS.away : CLIMB_KEYS.out, T = t * keys[keys.length - 1].t / len;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= T) i++;
  return doorBlend(keys[i], keys[i + 1], THREE.MathUtils.clamp((T - keys[i].t) / (keys[i + 1].t - keys[i].t), 0, 1));
}
// The door between two keys: worked by hand (eased), or swinging free: flung open, slowing to a
// stop, or swung shut, faster and faster till it slams.
export function doorBlend(A: ClimbKey, B: ClimbKey, f: number) {
  const k = !B.swing ? ease(f) : B.door > A.door ? 1 - (1 - f) * (1 - f) : f * f;
  return A.door + (B.door - A.door) * k;
}
// Climbing up into a trailer at its back (bedClimb), as keys: `t` (0..1 of the climb), where the
// body stands (x, ground under it, z), how far it leans and crouches, and the feet and hands (null: a foot planted under the body, a hand free).
type BedV3 = [number, number, number];
interface BedKey { t: number; root: BedV3; lean: number; duck: number; lf: BedV3 | null; rf: BedV3 | null; lh: BedV3 | null; rh: BedV3 | null }
export function bedClimbKeys(L: TruckLayout, z0: number): BedKey[] {
  // (Nothing of them past the back's edge below the floor's height: the hips stay behind it till
  // they are up over it, and the foot on the guard comes back out from under it before it goes up.)
  const R = L.bedRear, F = L.floor, G = UNDERRIDE_Y;
  const edge = (dz: number, dx = 0.14): BedV3 => [R + dx, F + 0.07, z0 + dz];   // (a glove's middle: resting on the floor)
  const guard: BedV3 = [R - 0.2, G, z0 + 0.12];   // (on the guard's bar, truck.ts)
  return [
    { t: 0, root: [R - 0.6, 0, z0], lean: 0, duck: 0, lf: null, rf: null, lh: null, rh: null },
    // Hands up over the floor's edge, and down on it.
    { t: 0.08, root: [R - 0.62, 0, z0], lean: -0.06, duck: 0, lf: null, rf: null, lh: [R - 0.06, F + 0.3, z0 - 0.24], rh: [R - 0.06, F + 0.3, z0 + 0.24] },
    // (Stood back far enough that the arms reach out straight to it, the elbows not dipping under it.)
    { t: 0.14, root: [R - 0.62, 0, z0], lean: -0.12, duck: 0, lf: null, rf: null, lh: edge(-0.24, 0.08), rh: edge(0.24, 0.08) },
    // A foot up on the underride guard: lifted over its bar from behind, then down on it.
    { t: 0.24, root: [R - 0.56, 0.06, z0], lean: -0.17, duck: 0.06, lf: [R - 0.6, 0, z0 - 0.12], rf: [R - 0.47, G + 0.17, z0 + 0.12], lh: edge(-0.24, 0.08), rh: edge(0.24, 0.08) },
    { t: 0.32, root: [R - 0.5, 0.18, z0], lean: -0.22, duck: 0.12, lf: [R - 0.6, 0, z0 - 0.12], rf: guard, lh: edge(-0.24, 0.08), rh: edge(0.24, 0.08) },
    // Up onto it, pulling on the hands, the other foot off the road.
    { t: 0.5, root: [R - 0.4, G, z0], lean: -0.28, duck: 0.02, lf: [R - 0.52, G + 0.05, z0 - 0.12], rf: guard, lh: edge(-0.24, 0.24), rh: edge(0.24, 0.24) },
    // That foot up behind the edge, then onto the floor.
    { t: 0.6, root: [R - 0.46, 0.7, z0], lean: -0.36, duck: 0.12, lf: [R - 0.16, F + 0.16, z0 - 0.12], rf: guard, lh: edge(-0.25, 0.3), rh: edge(0.25, 0.3) },
    // (Feet on the floor a few centimetres up: with no ankle, a shin leant forward tips the heel down.)
    { t: 0.68, root: [R - 0.34, 0.8, z0], lean: -0.45, duck: 0.16, lf: [R + 0.46, F + 0.04, z0 - 0.12], rf: guard, lh: edge(-0.26, 0.42), rh: edge(0.26, 0.42) },
    // Weight on it; the guard foot back out from under the floor, then up behind the edge.
    { t: 0.74, root: [R - 0.3, 0.9, z0], lean: -0.48, duck: 0.2, lf: [R + 0.46, F + 0.04, z0 - 0.12], rf: [R - 0.36, G + 0.15, z0 + 0.12], lh: edge(-0.26, 0.42), rh: edge(0.26, 0.42) },
    { t: 0.8, root: [R - 0.12, 0.98, z0], lean: -0.5, duck: 0.26, lf: [R + 0.46, F + 0.04, z0 - 0.12], rf: [R - 0.14, F + 0.14, z0 + 0.12], lh: edge(-0.26, 0.42), rh: edge(0.26, 0.42) },
    // Over the edge onto the floor, crouched.
    // (Not crouched so low that a shin, tipped well forward, tips the shoe's heel into the floor.)
    { t: 0.9, root: [R + 0.32, F, z0], lean: -0.25, duck: 0.08, lf: [R + 0.46, F + 0.04, z0 - 0.12], rf: [R + 0.4, F + 0.04, z0 + 0.12], lh: null, rh: null },
    { t: 1, root: [R + 0.5, F, z0], lean: 0, duck: 0, lf: null, rf: null, lh: null, rh: null },
  ];
}
// Where the climb has the driver at progress u of it (truck frame), for the stop's path.
export function bedClimbAt(L: TruckLayout, c: Chore, u: number): { x: number; y: number; z: number } {
  const keys = bedClimbKeys(L, c.a?.[2] ?? 0), T = c.kind === "bedUp" ? u : 1 - u;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t <= T) i++;
  const A = keys[i], B = keys[i + 1], e = ease(THREE.MathUtils.clamp((T - A.t) / (B.t - A.t), 0, 1));
  return { x: A.root[0] + (B.root[0] - A.root[0]) * e, y: A.root[1] + (B.root[1] - A.root[1]) * e, z: A.root[2] + (B.root[2] - A.root[2]) * e };
}
// Where the climb leaves the driver on the ground (climbDown's end, climbUp's start), facing.
export function cabGround(model: TruckModel, up: boolean, away = false): [number, number, number, number] {
  const keys = climbKeys(model, up, away), k = up ? keys[0] : keys[keys.length - 1];
  return k.root;
}

export const wrapYaw = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function springStepCrew(x: number, v: number, target: number, omega: number, dt: number): [number, number] {
  const c1 = x - target, c2 = v + omega * c1, e = Math.exp(-omega * dt);
  return [target + (c1 + c2 * dt) * e, (c2 - omega * (c1 + c2 * dt)) * e];
}


// Walking round what's held (Chore.round): it stays at the middle of a..b (cx, cz), `r` from
// either end, turning about itself; the driver goes half way round it, facing it, from a to b
// (by the kerb side, +z: behind the truck that is the parking lane, out of the traffic), at that
// distance along the way and no further out to the side than the bed's walls allow when in it,
// or ROUND_SIDE behind the truck.
export function roundAt(L: TruckLayout, c: Chore, u: number) {
  const a = c.a!, b = c.b!, cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2, r = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2;
  const ux = (a[0] - cx) / (r || 1), uz = (a[2] - cz) / (r || 1);
  const inBed = cx >= L.bedRear && a[1] > 0.3, side = c.roundStill ?? Math.min(r, inBed ? L.hw - 0.35 : c.tool === "palletJack" ? ROUND_SIDE_JACK : ROUND_SIDE);   // (round a crate that stays put: along its side)
  const th = Math.PI * ease(u), vx = -uz, vz = ux;
  const sgn = vz >= 0 ? 1 : -1;   // (round by the kerb side, +z)
  // (Round a crate that stays put: out to its side early, then along it, round its corners rather
  // than across them; smoothly, at a walk.)
  const ca = Math.cos(th), s1 = Math.min(1, 1.6 * Math.sin(th)), sa = c.roundStill ? 1 - (1 - s1) * (1 - s1) : Math.sin(th);
  const x = cx + ux * r * ca + vx * sgn * side * sa, z = cz + uz * r * ca + vz * sgn * side * sa;
  return { x, z, yaw: Math.atan2(-(cz - z), cx - x), cx, cz, r };
}

// ---- opening and closing up -------------------------------------------------------------------
// The walk ramp's travel (Truck.ramp: 0 stowed, 0.65 slid out, 1 set down) over a rampOut chore:
// grab, slide it out, lower its end to the ground, let go. rampIn plays the same backwards.
export function rampControl(kind: "rampOut" | "rampIn", u: number) {
  const v = kind === "rampOut" ? u : 1 - u;
  if (v < 0.1) return 0;
  // (Even here: Truck and rampTip ease each of the two moves.)
  if (v < 0.6) return 0.65 * (v - 0.1) / 0.5;
  return 0.65 + 0.35 * Math.min(1, (v - 0.6) / 0.23);
}
// Where the ramp's end is for a ramp value (truck frame x, y), as Truck lays the ramp out.
export function rampTip(L: TruckLayout, r: number): [number, number] {
  const len = L.floor > 1 ? 3.6 : 3.0, pivotY = L.floor - 0.16;
  const a = THREE.MathUtils.clamp(r / 0.65, 0, 1), b = THREE.MathUtils.clamp((r - 0.65) / 0.35, 0, 1);
  const th = Math.asin(Math.min(1, (pivotY - 0.02) / len)) * ease(b), hinge = L.bedRear + len * (1 - ease(a));
  return [hinge - len * Math.cos(th), pivotY - len * Math.sin(th) + 0.03];
}
// The legs bent for the hips lowered by `drop` (feet under them), as added to standing: hip, knee.
// Climbing over a load (Chore.over): this much of the climb at each end is getting up onto it
// or down off it.
export const CLIMB_UP = 0.16;
// wellClimb places a walk into an open load and out of it (Chore.well, a hot tub) as it goes on
// (u). It gives how far along it the driver is (s, m) and how high above the floor while walking,
// or, at a wall, which wall and how far into climbing over it (wellMove). The driver walks up to
// its wall, climbs over it (WELL_OVER s, chores.ts), walks across its floor, climbs over its far
// wall and walks on, at WELL_WALK (the parts: chores.ts wellParts).
// (WELL_SIDE is how far aside of the walk's line the driver sits on the rim of a wall climbed from
// or to a walk's end, clear of that handle.)
const WELL_SIDE = 0.38;
// (A WellClimb is a wall's climb: t s into it, the wall's middle m along the walk, whether it is
// into the load (from outside) or out, how far aside the rim is sat on, and where the driver stands
// outside, d from the wall's middle as wellMove has it.)
type WellClimb = { t: number; m: number; enter: boolean; aside: number; out: number };
export function wellClimb(c: Chore, u: number): { s: number; y: number; walking: boolean; climb: WellClimb | null } {
  const W = c.well!, D = Math.abs(c.b![0] - c.a![0]) || 1, { parts, o1, o2, m1, m2, way } = wellParts(c.a![0], c.b![0], W);
  const v = way / Math.max(0.1, c.len - 2 * WELL_OVER);   // (the walking pace is WELL_WALK, chores.ts climbOver)
  let t = u * c.len;
  for (const [s0, s1, h, m] of parts) {
    const over = !Number.isNaN(m), T = over ? WELL_OVER : (s1 - s0) / v;
    if (t > T) { t -= T; continue; }
    if (!over) return { s: s0 + (s1 - s0) * (T > 0 ? Math.min(1, t / T) : 1), y: h, walking: s1 > s0, climb: null };
    const enter = m === m1, aside = (enter ? o1 === 0 : o2 === D) ? WELL_SIDE : 0;
    return { s: m, y: h, walking: false, climb: { t, m, enter, aside, out: enter ? o1 - m1 : o2 - m2 } };
  }
  return { s: D, y: 0, walking: false, climb: null };
}
// wellMove takes the driver over a wall (wellClimb) as a person gets into a hot tub and out of one:
// they sit on its rim and turn round on it, and lift a leg over at a time. The driver turns round
// to put their back to the wall, puts their hands on the rim behind them and sits up onto it (from
// outside, a hop: the rim is above the hips), turns a quarter to their left lifting the left leg
// over it, a quarter more lifting the right leg over, and gets down on the far side (inside,
// standing up off the rim onto the feet; outside, sliding off it and dropping the last bit), then
// steps back to the walk's line. Each foot and hand is placed on a surface (the floor either side,
// the benches, the rim) and kept there until it lifts, so nothing slides; a foot that reaches no
// floor (sat on the rim, outside) hangs. Its tracks are keyed in seconds through the climb
// (WELL_OVER, chores.ts, is its length), and each track's keys [t, ...values] are eased through
// (keyed). They are in the wall's frame, where d is along the walk from the wall's middle, a is
// along the wall (the way the driver faces turned to their right) and h is above the bed's floor.
// (The tracks are hip, the [d, a, h] of the hips' middle; rot, how far the driver is turned right
// from the way on; body, the bend, lean, headP and headY; the feet, the [d, a, h] of the sole; and
// the hands, the [d, a, h, w] of the glove's middle, where w runs from 0, the hand hanging, to 1,
// the hand holding there.)
type Keys = number[][];
type WellMove = { hip: Keys; rot: Keys; body: Keys; footL: Keys; footR: Keys; handL: Keys; handR: Keys };
const BOOT = 0.07;   // (a boot is twice this wide)
const wellMoves = new Map<string, WellMove>();
export function wellMove(W: NonNullable<Chore["well"]>, top: number, enter: boolean, A: number, out: number): WellMove {
  const key = `${enter}|${A}|${out}|${top}|${W.floor}|${W.bench}|${W.footwell}`, had = wellMoves.get(key);
  if (had) return had;
  // These give the floor's height inside at `a` (on a bench, or between them), and either side of
  // the wall, the one the driver comes from (near) and the one they go to (far). They also give the
  // height of a foot set down there, or hanging from the rim where that is out of reach of a leg
  // (it hangs this far below the seat).
  const inside = (a: number) => Math.abs(a) + BOOT < W.footwell ? W.floor : W.bench;
  const near = (a: number) => enter ? 0 : inside(a), far = (a: number) => enter ? inside(a) : 0;
  const seat = top + 0.08, grip = top + GLOVE, hang = seat - 0.68;
  const foot = (h: number) => h >= seat - 0.85 ? h : hang;
  // (As is where the driver stands with their back to the wall; inside, that is between the
  // benches.)
  const As = enter ? A : Math.min(A, W.footwell - 0.1 - BOOT - 0.02);
  const d0 = enter ? out : -WELL_AT, d1 = enter ? WELL_AT : out, h0 = near(0) + HIP_Y, h1 = far(0) + HIP_Y;
  // (go appends to a track: it holds its last key until t0, then goes on through `via` to the last
  // at t1.)
  const go = (k: Keys, t0: number, t1: number, ...via: number[][]) => {
    const last = k[k.length - 1];
    if (t0 > last[0] + 1e-6) k.push([t0, ...last.slice(1)]);
    via.forEach((p, i) => k.push([t0 + (t1 - t0) * (i + 1) / via.length, ...p]));
  };
  // (step lifts a foot between where it was and where it goes.)
  const step = (k: Keys, t0: number, t1: number, to: number[], lift = 0.1) => {
    const p = k[k.length - 1];
    go(k, t0, t1, [(p[1] + to[0]) / 2, (p[2] + to[1]) / 2, Math.max(p[3], to[2]) + lift], to);
  };
  const hip: Keys = [[0, d0, 0, h0]], footL: Keys = [[0, d0, -0.1, near(-0.1)]], footR: Keys = [[0, d0, 0.1, near(0.1)]];
  const handL: Keys = [[0, -0.02, A + 0.22, grip, 0]], handR: Keys = [[0, -0.02, A - 0.22, grip, 0]];
  const PI = Math.PI;
  const rot: Keys = [[0, 0], [0.9, PI], [2.3, PI], [3.1, PI / 2], [3.2, PI / 2], [4.0, 0]];
  // The driver turns round to the right in three steps, back to the wall.
  const md = (d0 - 0.3) / 2, ma = As * 0.7;
  go(hip, 0, 0.9, [md, ma, h0 - 0.02], [-0.3, As, h0]);
  step(footR, 0, 0.3, [md - 0.1, ma, near(ma)]);
  go(footL, 0.3, 0.6, [-0.22, (As - 0.1) / 2 + 0.05, near(0) + 0.1], [-0.3, As + 0.1, near(As + 0.1)]);
  step(footR, 0.6, 0.9, [-0.3, As - 0.1, near(As - 0.1)]);
  // The hands go back onto the rim, and the driver gets up onto it. From outside they crouch and
  // hop up, the feet left hanging; from inside they sit back and down onto it, the feet where they
  // stood.
  go(handL, 0.9, 1.3, [-0.02, A + 0.22, grip, 1]); go(handR, 0.9, 1.3, [-0.02, A - 0.22, grip, 1]);
  const keys = (k: Keys, ...ks: number[][]) => { for (const q of ks) k.push(q); };
  if (enter) {
    keys(hip, [1.25, -0.3, A, h0 - 0.06], [1.5, -0.29, A, h0 - 0.12], [1.8, -0.2, A, seat + 0.06], [2.1, -0.03, A, seat]);
    for (const [k, s] of [[footL, 1], [footR, -1]] as const) go(k, 1.62, 2.2, [-0.34, A + s * 0.12, 0.25], [-0.3, A + s * 0.12, seat - 0.62]);
  } else keys(hip, [1.3, -0.3, As, h0 - 0.06], [1.8, -0.15, (As + A) / 2, seat - 0.02], [2.1, -0.03, A, seat]);
  // The driver makes a quarter turn to the left on the rim, moves the left hand behind beside the
  // right, and lifts the left leg up and over the rim to the far side.
  go(handL, 2.3, 2.55, [0.3, A + 0.05, top + 0.26, 0.5], [0.06, A - 0.26, grip, 1]);
  go(handR, 2.4, 2.55, [-0.08, A - 0.24, grip, 1]);
  go(footL, 2.45, 3.1, [-0.36, A + 0.28, 0.85], [0, A + 0.36, top + 0.24], [0.34, A + 0.12, foot(far(A + 0.12))]);
  step(footR, 2.5, 3.1, [-0.36, A + 0.06, foot(near(A + 0.06))]);
  // They turn a quarter more, the right leg going up and over too and the left foot stepping across
  // to make room; then the right hand goes round behind to the right.
  step(footL, 3.2, 3.5, [0.36, A - 0.15, foot(far(A - 0.15))]);
  go(footR, 3.25, 4.0, [-0.38, A + 0.28, 0.9], [0.02, A + 0.36, top + 0.24], [0.36, A + 0.15, foot(far(A + 0.15))]);
  go(handR, 3.7, 4.0, [-0.3, A, top + 0.26, 0.5], [-0.02, A + 0.24, grip, 1]);
  // They get down off it: the weight goes forward onto the feet (hanging ones drop onto the floor),
  // the hands let go, and they step back to the walk's line, the left foot first.
  const drop = foot(far(0)) === hang, hOff = Math.min(seat + 0.01, h1);
  keys(hip, [4.0, -0.03, A, seat], [4.15, 0.03, A, seat + 0.01], [4.5, 0.28, A - 0.03, hOff], [4.65, 0.33, A - 0.03, hOff - (drop ? 0.12 : 0)], [5.0, 0.4, A * 0.4, h1 - 0.03], [WELL_OVER, d1, 0, h1]);
  if (drop) for (const [k, s] of [[footL, -1], [footR, 1]] as const) go(k, 4.15, 4.5, [0.4, A + s * 0.15, far(A + s * 0.15)]);
  step(footL, 4.7, 5.0, [d1, -0.1, far(-0.1)]);
  step(footR, 5.05, WELL_OVER, [d1, 0.1, far(0.1)]);
  go(handL, 4.4, 4.75, [0.06, A - 0.26, grip, 0]); go(handR, 4.4, 4.75, [-0.02, A + 0.24, grip, 0]);
  const body: Keys = [[0, 0, 0, 0, 0], [0.9, 0, 0, 0.2, 0], [1.4, -0.25, 0, 0.25, 0], [1.8, -0.12, 0, 0.2, 0], [2.1, 0.05, 0, 0.2, 0], [2.3, 0.05, 0, 0.2, 0],
    [2.7, 0.18, -0.22, 0.3, 0.45], [3.1, 0.02, 0, 0.25, 0.2], [3.5, 0.18, 0.22, 0.3, 0.3], [4.0, 0, 0, 0.35, 0],
    [4.35, -0.4, 0, 0.35, 0], [4.7, -0.25, 0, 0.25, 0], [5.0, -0.1, 0, 0.1, 0], [WELL_OVER, -0.04, 0, 0, 0]];
  const m = { hip, rot, body, footL, footR, handL, handR };
  wellMoves.set(key, m);
  return m;
}
// keyed gives a track's values at t (out), eased through its keys. A cubic runs through each key,
// its slope there the mean of the two either side, and it is flat at a key that holds or turns back
// (no overshoot), and at the ends.
export function keyed(k: Keys, t: number, out: number[]): number[] {
  let i = 0;
  while (i < k.length - 2 && k[i + 1][0] <= t) i++;
  const a = k[i], b = k[i + 1] ?? a, h = b[0] - a[0], s = h > 0 ? THREE.MathUtils.clamp((t - a[0]) / h, 0, 1) : 1;
  const slope = (j: number, n: number) => {
    if (j <= 0 || j >= k.length - 1) return 0;
    const l = (k[j][n] - k[j - 1][n]) / (k[j][0] - k[j - 1][0]), r = (k[j + 1][n] - k[j][n]) / (k[j + 1][0] - k[j][0]);
    return l * r <= 0 ? 0 : Math.sign(l) * Math.min((Math.abs(l) + Math.abs(r)) / 2, 3 * Math.abs(l), 3 * Math.abs(r));
  };
  const s2 = s * s, s3 = s2 * s;
  for (let n = 1; n < a.length; n++) out[n - 1] = (2 * s3 - 3 * s2 + 1) * a[n] + (s3 - 2 * s2 + s) * h * slope(i, n) + (3 * s2 - 2 * s3) * b[n] + (s3 - s2) * h * slope(i + 1, n);
  return out;
}
// The hips are this far down on hands and knees (m).
const CRAWL_DROP = 0.45;
// On hands and knees, k of the way down to it (1: crawling), the knees and hands taking turns
// by `phase` (strides).
export function crawlPose(P: BodyPose, phase: number, k: number) {
  const s = Math.sin(phase * Math.PI * 2) * 0.25;
  // (Torso level, arms hanging straight down from it to the hands, thighs straight down to the
  // knees, shins back along the top, head up to look ahead.)
  const crawl: BodyPose = { bend: -1.35, twist: 0, lean: 0, headP: 0.9, headY: 0,
    shLP: 1.35 + s, shLR: 0.1, elL: 0.05, shRP: 1.35 - s, shRR: 0.1, elR: 0.05,
    hipL: 0.15 - s, knL: -1.55, hipR: 0.15 + s, knR: -1.55, sideL: 0, sideR: 0, drop: CRAWL_DROP, list: 0, hipY: 0, sway: 0 };
  blendPose(P, crawl, k, P);
}
export function crouchLegs(drop: number): [number, number] {
  const leg = (D: number): [number, number] => {
    const d = THREE.MathUtils.clamp(D, 0.3, LEG_U + LEG_L - 0.002);
    return [Math.acos(THREE.MathUtils.clamp((LEG_U * LEG_U + d * d - LEG_L * LEG_L) / (2 * LEG_U * d), -1, 1)),
      -(Math.PI - Math.acos(THREE.MathUtils.clamp((LEG_U * LEG_U + LEG_L * LEG_L - d * d) / (2 * LEG_U * LEG_L), -1, 1)))];
  };
  const [h0, k0] = leg(HIP_Y), [h1, k1] = leg(HIP_Y - Math.max(0, drop));
  return [h1 - h0, k1 - k0];
}
// The hand truck (its own frame: the axle at the origin): wheel radius, the handle's middle,
// the nose plate's underside; its wheels this far ahead of the driver's feet, and its handle at
// these heights above them, empty and loaded.
// A grip's point is the middle of the glove: this far off the surface it holds (half a glove).
export const GLOVE = 0.06;
// A load waiting on the pavement at a doorless stop: this far in front of the fetch spot.
// (A pallet jack's, where its forks hold it: wheeled to its place and set down, not stepped back
// from.)
export const stageAhead = (tool: string | null | undefined) => tool === "palletJack" ? JACK_LEAD + 0.77 : STAGE_AHEAD;
// Where trip k's load waits (truck frame, relative to the ground: x, y, z, yaw) in front of a
// doorless fetch spot, as it is held there (on the hand truck's nose plate stood upright, on the
// pallet jack's forks, on its dolly, on its rim, set down from the arms), trips side by side across.
// (`pickup`: a team lift's is turned to point at the driver, as teamLoad holds it on a pickup; a
// drop's points away from them.)
export function stageLocal(cargo: string, size: number[], at: number[], face: number, k: number, pickup = false): [number, number, number, number] {
  const [l, hh, w] = size, h = CARGO_BY_ID.get(cargo)!.handling, tool = STYLE[h].tool;
  // (A team lift's: from the driver at its end along the way they face, as it is held: chores.ts
  // teamRow.)
  if (h === "teamLift") { const r = teamSpan(l) / 2; return [at[0] + Math.cos(face) * r, 0, at[2] - Math.sin(face) * r, face + (pickup ? Math.PI : 0)]; }
  const across = !tool && h !== "push" && h !== "roll" && l > 0.6 && w >= 0.3;
  const side = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * stageGap(cargo, size);   // (as chores.ts facilityFor)
  const ahead = stageAhead(tool);
  const x = at[0] + Math.cos(face) * ahead + Math.sin(face) * side, z = at[2] - Math.sin(face) * ahead + Math.cos(face) * side;
  return [x, h === "roll" ? hh / 2 : 0, z, face + (across ? Math.PI / 2 : 0)];
}
// Walking round what's held, it is blended over to where it is turned (and back) this briskly: 1
// over the whole walk round, more sooner.
export const ROUND_BLEND = 1.2;
// Walking round what's held behind the truck, the driver goes no further out to the side than this.
const ROUND_SIDE = 1.0;
// Or round a pallet jack, its pallet's corners swinging out as it turns about its middle (m).
const ROUND_SIDE_JACK = 1.25;
// A team lift's worker, walking in along the kerb at a stop with no door, sets off this long after
// the truck stops (s).
export const WALK_IN_AFTER = 2;
// In the driver's footsteps they settle to the load's length from them over this long from taking
// hold (s), and never go faster than this (m/s).
export const MATE_SETTLE = 0.6, MATE_V = 2.4;
// They ease into a turn, a corner, a start or a stop over this many samples of their way either side
// (crewsteps.ts easeTrack), and waiting, turn to the driver once they are this far off to one side (rad).
// With a load set down in the bed, they turn round for up to this long before they set off (s).
export const MATE_EASE = 8, MATE_WATCH = 0.6, MATE_ROUND = 0.6;
// How long before a lift in the bed the worker is at the load's far end (s): time to turn to it.
export const MATE_SET = 0.5;
// A gesture while waiting is taken up and let go of over this long (s).
export const GESTURE_EASE = 0.7;
// A dock's worker turns from waving the truck in (s), walks to the forklift at this pace on average (m/s)
// and steps up into its seat (s).
export const FORK_TURN = 1.2, FORK_WALK = 1.2, FORK_SIT = 1.2;
// A load carried in the arms has its top no higher than this above the feet (below the chin).
export const CARRY_TOP = 1.36;
// A wide one, held from underneath, is carried with its bottom at CARRY_UNDER, or with its top at
// CARRY_FACE (the face) if it is too tall for that. The hands hold a tall one by its sides at
// CARRY_HANDS, where the driver reaches it standing up.
export const CARRY_UNDER = 0.9, CARRY_FACE = 1.6, CARRY_HANDS = 0.95;
// Points of the driver's head (in its frame: its middle, its face, its crown), kept out of loads.
export const HEAD_POINTS: [number, number][] = [[0, 0.17], [0.11, 0.17], [-0.11, 0.17], [0, 0.3], [0.11, 0.29], [0.08, 0.06], [-0.1, 0.06]];
export const HT_WHEEL = 0.13, HT_GRIP: [number, number] = [0.02, 1.19], HT_PLATE = -0.115, HT_HANDS = 1.12, HT_HANDS_LOADED = 1.04;
// Turning with it in hand (crewpath.ts Hold): loaded, about the load more and slower.
export const handTruckHold = (loaded: boolean): Hold => loaded ? { lead: HT_LEAD, pivot: 0.8, omega: 2.6, rate: 1.7, wheels: true } : { lead: HT_LEAD, pivot: 0.5, omega: 4, rate: 3.2, wheels: true };
// How far it is stood up from the hands at a stow, at progress u (`down`: to set its load down), and how
// far the driver steps in to its wheels as it is (m), so its handle stays within reach.
export const handTruckUp = (u: number, down: boolean) => down ? THREE.MathUtils.smoothstep(u, 0.1, 0.48) * (1 - THREE.MathUtils.smoothstep(u, 0.62, 0.92)) : THREE.MathUtils.smoothstep(u, 0.08, 0.38) * (1 - THREE.MathUtils.smoothstep(u, 0.52, 0.9));
export const HT_STEP_IN = 0.42;
// What a load on it keeps clear of: the driver's face and chest, this far ahead of the feet
// (leaning into the push, hunched), up to the top of the head this high above them.
// The walk ramp's low end, this far (m) from its foot, is low enough to step across.
export const RAMP_LIP = 0.6;
export const HT_BODY = 0.5, HT_HEAD_TOP = 1.85, HT_HAND_AHEAD = 0.45;
// A fetch turned round inside a doorway (Chore.flip): the walk in takes this much of it, and the
// walk out as much; the driver, and all they hold, are out of sight from FLIP_HIDE to 1 - FLIP_HIDE.
export const FLIP_IN = 0.38, FLIP_HIDE = 0.4;
// (A team lift's worker comes out of the doorway after a drop this far behind the driver.)
export const MATE_TRAIL = 0.8;
// (And steps down off a walk ramp's side over this far past it (m).)
export const RAMP_STEP = 0.45;
// (How far in, of the way, at u.)
// (`fin`, `fout`: walked in already going, from the move before, or walked on out into the next:
// not eased from or to a stand there, but from (or to) going at `sIn` (`sOut`) of the depth over
// the walk in's time, to a stand inside.)
export const flipDepth = (u: number, fin = false, fout = false, sIn = 1, sOut = 1) => {
  const on = (x: number, s: number) => s * x + (3 - 2 * s) * x * x + (s - 2) * x * x * x;   // (from going at slope s, to a stand)
  if (u < FLIP_IN) { const x = u / FLIP_IN; return fin ? on(x, sIn) : THREE.MathUtils.smoothstep(x, 0, 1); }
  if (u > 1 - FLIP_IN) { const x = (1 - u) / FLIP_IN; return fout ? on(x, sOut) : THREE.MathUtils.smoothstep(x, 0, 1); }
  return 1;
};
// The driver stands on the bed's floor only this far in from its walls (ground).
export const DRIVER_INSET = 0.08;
// Hunched behind a tall load on it: the hips this much lower, the back bent and the head bowed
// this much more (rad).
export const HUNCH_DROP = 0.12, HUNCH_BEND = 0.14, HUNCH_HEAD = 0.18;
// How far out of the box the driver is (m, behind its back or beside it) when they start to raise
// the trophy over their head, and when it is right up (carryLoad).
export const TROPHY_RAISE = [0.6, 1.4] as const;
// Sacks carried on the back (carryLoad), and how far forward the body stoops under them (rad).
export const BACK_CARRY = new Set(["coalSacks"]), BACK_BEND = -0.45;
// The pallet jack: its fork rollers ahead of the steering wheel, its handle's length and pivot,
// the steering wheel ahead of the driver's feet and the handle's height above them.
export const JACK_FORKS = [-0.25, 0.25];   // the pallet jack's forks, either side of its middle

export const JACK_TIP = 1.32, JACK_HANDLE = 1.0, JACK_PIVOT: [number, number] = [-0.04, 0.2];
// The jack's handle: its grip this far in front of the driver's middle (m); and how far it tips
// back from upright, as the sine of its angle, from folded up to drawn right back.
export const JACK_HAND_AHEAD = 0.4, JACK_UPRIGHT = 0.1, JACK_TIPPED = 0.95;
// Taking a tool from its rest: where the driver goes (from the stand to close by it, to grip its
// handle; back a step as it is tipped into the hands, to where it's held as carried; back to the
// stand), at progress u of the chore (toolPut: the same, backwards).
export function toolTake(r: ToolRest, tool: "handTruck" | "palletJack", stand: [number, number, number], u: number) {
  const lead = tool === "handTruck" ? HT_LEAD : JACK_LEAD, close = tool === "handTruck" ? 0.72 : 0.62;
  const psi = Math.atan2(-(r.at[2] - stand[2]), r.at[0] - stand[0]);   // facing it from the stand
  const fx = Math.cos(psi), fz = -Math.sin(psi);
  const near = [r.at[0] - fx * close, r.at[2] - fz * close], held = [r.at[0] - fx * lead, r.at[2] - fz * lead];
  const k = toolTakeK(u), go = THREE.MathUtils.smoothstep(u, 0.0, 0.3), back = THREE.MathUtils.smoothstep(u, 0.66, 1.0);
  let x = stand[0] + (near[0] - stand[0]) * go, z = stand[2] + (near[1] - stand[2]) * go;
  x += (held[0] - near[0]) * k.carry; z += (held[1] - near[1]) * k.carry;
  x += (stand[0] - held[0]) * back; z += (stand[2] - held[1]) * back;
  return { x, z, yaw: u < 0.7 ? psi : 0 };
}
// Taking a tool: how firmly it's held (hands reaching for it) and how far from its rest into the
// hands (tipped back as the driver steps back with it).
export function toolTakeK(u: number) { return { grip: THREE.MathUtils.smoothstep(u, 0.18, 0.36), carry: THREE.MathUtils.smoothstep(u, 0.4, 0.64) }; }
// The roll-up door's opening (Truck.rearDoor) over doorOpen: bend to the handle, lift it to the
// chest, push it up overhead. doorClose: reach up, pull it down to the chest, bend and push it shut.
export function doorControl(kind: "doorOpen" | "doorClose", u: number) {
  if (kind === "doorOpen") return u < 0.22 ? 0 : u < 0.55 ? 0.3 * THREE.MathUtils.smoothstep(u, 0.22, 0.55) : 0.3 + 0.7 * THREE.MathUtils.smoothstep(u, 0.55, 0.85);
  return u < 0.15 ? 1 : u < 0.55 ? 1 - 0.7 * THREE.MathUtils.smoothstep(u, 0.15, 0.55) : 0.3 * (1 - THREE.MathUtils.smoothstep(u, 0.55, 0.85));
}
// Arm lengths of the Character rig (shoulder to elbow, elbow to the hand), and its shoulder
// height above the hips.
const ARM_UPPER = ARM_U, ARM_FORE = ARM_F, SHOULDER_UP = SHOULDER_Y;   // (character.ts)
// Both hands at a point `dx` ahead of the feet and `h` above them: crouching and leaning for
// low points, then the two arm segments solved to reach it (as far as they go). Options: `hR`
// puts the right hand at its own height (hand over hand), `crouch` bends the knees that much
// more (metres), and `narrow` (0..1) brings the hands in from shoulder width to meet in the middle.
function reachPose(dx: number, h: number, P: BodyPose, o: { hR?: number; crouch?: number; narrow?: number } = {}): BodyPose {
  const hR = o.hR ?? h, crouch = o.crouch ?? 0, narrow = o.narrow ?? 0, hm = (h + hR) / 2;
  const k = THREE.MathUtils.clamp((1.1 - hm) / 0.85, 0, 1), up = THREE.MathUtils.clamp((Math.max(h, hR) - 1.6) / 0.4, 0, 1);
  let b = -0.1 - 0.8 * k + 0.12 * up, drop = 0.45 * k + crouch;
  // The face no nearer the door than the hands (the cap's brim leads the head): lean less and
  // crouch more for a low reach.
  const brim = (bb: number) => 0.205 * Math.cos(bb) + 0.835 * Math.sin(-bb);
  if (brim(b) > dx - 0.02) {
    const b0 = b;
    let lo = b0, hi = 0.15;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (brim(m) > dx - 0.02) lo = m; else hi = m; }
    b = hi; drop = Math.min(0.62, drop + SHOULDER_UP * (Math.cos(b) - Math.cos(b0)) * 1.15);
  }
  P.bend = b; P.drop = drop;
  P.hipL = P.hipR = 1.0 * k + 2.2 * crouch; P.knL = P.knR = -1.4 * k - 3.1 * crouch;
  const sx = -SHOULDER_UP * Math.sin(b), sy = HIP_Y - P.drop + SHOULDER_UP * Math.cos(b), vx = dx - sx;
  // One arm: rolled in about the shoulder (towards the middle, the way the hand points: up or
  // down), then its two segments solved in that rolled plane for the height that roll leaves.
  const arm = (hh: number): [number, number, number] => {
    const vy = hh - sy;
    const inward = Math.sign(vy) * Math.min(0.6, Math.atan2(0.2, Math.max(Math.abs(vy), 0.01)));
    const roll = 0.1 * (1 - narrow) + inward * narrow, vr = vy / Math.cos(roll);
    const d = THREE.MathUtils.clamp(Math.hypot(vx, vr), 0.05, (ARM_UPPER + ARM_FORE) * 0.995);
    const at = Math.atan2(vx, -vr);
    const el = Math.PI - Math.acos(THREE.MathUtils.clamp((ARM_UPPER ** 2 + ARM_FORE ** 2 - d * d) / (2 * ARM_UPPER * ARM_FORE), -1, 1));
    const a1 = at - Math.acos(THREE.MathUtils.clamp((ARM_UPPER ** 2 + d * d - ARM_FORE ** 2) / (2 * ARM_UPPER * d), -1, 1));
    return [a1 - b, el, roll];
  };
  [P.shLP, P.elL, P.shLR] = arm(h);
  [P.shRP, P.elR, P.shRR] = arm(hR);
  P.headP = THREE.MathUtils.clamp(0.6 * Math.atan2(hm - sy, Math.max(0.2, vx)), -0.5, 0.6);
  return P;
}
// Stepping up to the roll-up door (and back) takes this long.
export const DOOR_STEP = 0.35, DOOR_TURN = 1;   // (and turns this far as they step back, rad)
// One door chore `t` seconds in (of `len`), the driver's feet at (fx, fy) in the truck frame: sets
// the pose and returns the door's opening.
// Opening: reach down to the handle, lift it to the chest, push it up overhead, brace, and give it
// one last shove: it leaves the hands at their speed and coasts up to its stop.
// Closing: reach up for the strap hanging from the door, pull it down hand over hand until the
// door's edge is in reach, take that and pull it down to the chest, bend and push it shut.
export function doorMotion(kind: "doorOpen" | "doorClose", t: number, len: number, fx: number, fy: number, g: DoorGeom, P: BodyPose): number {
  const rest = { ...P };
  const dx = g.x - fx - 0.06;                                   // hands just in front of the slats
  const low = Math.max(0.05, g.floor - fy), chest = 1.25;       // hand heights above the feet
  const edgeTop = g.floor + Math.min(g.open, g.lv) - fy;        // the edge, fully open
  const top = Math.min(DOOR_REACH, edgeTop);
  const fOf = (edge: number) => THREE.MathUtils.clamp((edge + fy - g.floor) / g.open, 0, 1);
  const seg = (v: number, v0: number, v1: number) => ease((v - v0) / (v1 - v0));
  const reachTo = (h: number, w: number, o?: Parameters<typeof reachPose>[3]) => blendPose(rest, reachPose(dx, h, { ...rest }, o), w, P);
  if (kind === "doorOpen") {
    const s = t * DOOR_OPEN / len;                              // on the nominal timeline
    const push = Math.max(chest, top - 0.2), brace = push - 0.06, dip = 0.07;
    if (s < 0.85) { reachTo(low, seg(s, 0, 0.85)); return 0; }
    if (s < 2.3) {
      const h = s < 1.7 ? low + (chest - low) * seg(s, 0.85, 1.7) : chest + (push - chest) * seg(s, 1.7, 2.3);
      reachTo(h, 1); return fOf(h);
    }
    if (s < 2.55) { const k = seg(s, 2.3, 2.55), h = push - 0.06 * k; reachTo(h, 1, { crouch: dip * k }); return fOf(h); }
    const SHOVE = 0.18;
    if (s < 2.55 + SHOVE) {                                     // accelerating all the way: the hands drive it
      const q = (s - 2.55) / SHOVE, h = brace + (top - brace) * q * q;
      reachTo(h, 1, { crouch: dip * (1 - q) }); return fOf(h);
    }
    // Let go at the top of the shove, moving at v: the arms follow through and drop, the door
    // runs on up, slowing, to its stop (or simply stops, if the hands took it all the way).
    const v = 2 * (top - brace) / SHOVE, D = edgeTop - top, s0 = 2.55 + SHOVE;
    reachTo(top, 1 - seg(s, s0 + 0.1, s0 + 0.65));
    if (D < 0.01) return fOf(top);
    const tc = THREE.MathUtils.clamp(1.5 * D / v, 0.45, 0.9), q = Math.min(1, (s - s0) / tc);
    const m0 = Math.min(v * tc, 2.5 * D), q2 = q * q, q3 = q2 * q;
    return fOf(top + m0 * (q3 - 2 * q2 + q) + D * (3 * q2 - 2 * q3));
  }
  const pulls = strapPulls(edgeTop, g.floor - fy), n = pulls.n, hi = Math.max(pulls.hi, edgeTop - g.strap), sp = pulls.each;
  const reach = pulls.reach, t0 = 0.5, tS = t0 + n * STRAP_PULL, tE = tS + 0.3, tC = tE + 0.6, tL = tC + 0.8;
  if (n && t < t0) { reachTo(hi, seg(t, 0, t0), { narrow: 1 }); return 1; }
  if (n && t < tS) {
    // Pull i: one hand draws the strap down from overhead while the other slides up it to take
    // the next pull (the first pull with both hands starting together up top).
    const i = Math.min(n - 1, Math.floor((t - t0) / STRAP_PULL)), q = seg(t - t0 - i * STRAP_PULL, 0, STRAP_PULL);
    const pull = hi - sp * q, free = i === 0 ? hi : hi - sp * (1 - q);
    const [hL, hR] = i % 2 ? [pull, free] : [free, pull];
    reachTo(hL, 1, { hR, narrow: 1, crouch: 0.04 * Math.sin(Math.PI * q) });
    return fOf(edgeTop - sp * (i + q));
  }
  if (t < tE) {
    // Off the strap and onto the door's edge, now in reach (straight there when it always was).
    const k = seg(t, tS, tE);
    if (!n) { reachTo(reach, seg(t, 0, tE)); return 1; }
    const last = n - 1, [l0, r0] = last % 2 ? [hi - sp, hi] : [hi, hi - sp];
    reachTo(l0 + (reach - l0) * k, 1, { hR: r0 + (reach - r0) * k, narrow: 1 - k });
    return fOf(reach);
  }
  if (t < tC) { const h = reach + (chest - reach) * seg(t, tE, tC); reachTo(h, 1); return fOf(h); }
  if (t < tL) { const h = chest + (low - chest) * seg(t, tC, tL); reachTo(h, 1); return fOf(h); }
  reachTo(low, 1 - seg(t, tL, tL + 0.75)); return 0;
}

// The same for the house's door that the truck may have instead (housedoor.ts): its two leaves are pushed in at their edges, and swing on
// against the bed's walls. Closing, they swing back out to the hands, which draw them shut.
export function leavesMotion(kind: "doorOpen" | "doorClose", t: number, len: number, fx: number, fy: number, g: DoorGeom, P: BodyPose): number {
  const rest = { ...P }, dx = g.x - fx - 0.06, h = THREE.MathUtils.clamp(g.floor + 0.95 - fy, 1, 1.5), PUSH = 0.3, W = 1, u = t / len;
  const seg = (v0: number, v1: number) => ease((u - v0) / (v1 - v0)), open = kind === "doorOpen";
  // (How far in the hands are, and the leaves' edges, which leave them near PUSH.)
  const hands = PUSH * (open ? seg(0.2, 0.55) : 1 - seg(0.5, 0.8)), edge = open ? Math.max(hands, W * seg(0.35, 0.95)) : u < 0.5 ? W - (W - PUSH) * seg(0.05, 0.5) : hands;
  blendPose(rest, reachPose(dx + hands, h, { ...rest }, { narrow: 0.6 }), open ? seg(0, 0.2) * (1 - seg(0.55, 0.8)) : seg(0.1, 0.45) * (1 - seg(0.82, 1)), P);
  return 1 - leavesPushed(edge, W);
}

// (The worker's way of going across the load, chores.ts mateTurn, judged over MATE_LOOK s either side.)
export const MATE_LOOK = 0.2;
// (An animal led in the driver's footsteps walks them smoothed over this far (m) either side of it, crew.ts walkHerd.)
export const HERD_LOOK = 0.8;
// A team lift: each end of the load held this high above its carrier's feet (TEAM_CLEAR, chores.ts:
// how far from them).
export const TEAM_HANDS = 0.92;
// Or at the shoulder (chores.ts HIGH_CARRY): its bottom over the bins and benches.
export const TEAM_SHOULDER = 1.22;
// A forklift at a trailer's back stops its fork heels this far behind it, its mast (0.3 m behind
// them) clear of the underride guard (truck.ts, out to 0.27 m behind).
export const FORK_GUARD = 0.62;
// A flatbed's forklift from a front door raises its load to the deck over this distance (m) before
// any of it is over the deck (worker).
export const FORK_RISE = 1.2;
// And handing a pallet over there, its tines in the pallet's fork pockets this far up from its foot.
export const HAND_POCKET = 0.06;

// The forklift at time t into a trip: heel, yaw, fork height, its middle's z, and whether the
// bundle has been taken and given yet.
export function legsAt(legs: YLeg[], t: number) {
  let t0 = 0, took = false, gave = false;
  for (const g of legs) {
    if (t >= t0 + g.d) { t0 += g.d; if (g.ev === "take") took = true; if (g.ev === "give") gave = true; continue; }
    const u = THREE.MathUtils.clamp((t - t0) / g.d, 0, 1), e = ease(u), fy = g.f0 + (g.f1 - g.f0) * THREE.MathUtils.smoothstep(u, 0, 1);
    let x = g.a.x, z = g.a.z, yaw = g.a.yaw;
    if (g.kind === "line") { x = g.a.x + (g.b.x - g.a.x) * e; z = g.a.z + (g.b.z - g.a.z) * e; }
    else if (g.kind === "spin" || g.kind === "turn") {
      // Round its middle (a turn also moves its middle along, from a's to b's).
      const [ax, az] = fvec(g.a.yaw), [bx, bz] = fvec(g.b.yaw);
      const c0x = g.a.x - ax * FL_MID, c0z = g.a.z - az * FL_MID, c1x = g.b.x - bx * FL_MID, c1z = g.b.z - bz * FL_MID;
      const cx = g.kind === "turn" ? c0x + (c1x - c0x) * e : c0x, cz = g.kind === "turn" ? c0z + (c1z - c0z) * e : c0z;
      yaw = g.a.yaw + (g.b.yaw - g.a.yaw) * e; const [gx, gz] = fvec(yaw); x = cx + gx * FL_MID; z = cz + gz * FL_MID;
    } else if (g.kind === "curve") {
      // A cubic from a to b leaving and arriving along each one's heading (the way it moves:
      // backwards, reversing), forks along its tangent or against it.
      const sg = g.rev ? -1 : 1, [ax, az] = fvec(g.a.yaw), [bx, bz] = fvec(g.b.yaw);
      const k = THREE.MathUtils.clamp(0.45 * Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z), 0.5, 2.2), w = 1 - e;
      const p1x = g.a.x + sg * ax * k, p1z = g.a.z + sg * az * k, p2x = g.b.x - sg * bx * k, p2z = g.b.z - sg * bz * k;
      x = w * w * w * g.a.x + 3 * w * w * e * p1x + 3 * w * e * e * p2x + e * e * e * g.b.x;
      z = w * w * w * g.a.z + 3 * w * w * e * p1z + 3 * w * e * e * p2z + e * e * e * g.b.z;
      const dx = 3 * w * w * (p1x - g.a.x) + 6 * w * e * (p2x - p1x) + 3 * e * e * (g.b.x - p2x);
      const dz = 3 * w * w * (p1z - g.a.z) + 6 * w * e * (p2z - p1z) + 3 * e * e * (g.b.z - p2z);
      yaw = Math.hypot(dx, dz) < 1e-6 ? g.a.yaw : g.rev ? Math.atan2(dz, -dx) : Math.atan2(-dz, dx);
    } else if (g.kind === "s") {
      // A cubic from a to b leaving and arriving along z, forks along its tangent (or against it, reversing).
      const k = Math.abs(g.b.z - g.a.z) * 0.5, m = Math.sign(g.b.z - g.a.z) || 1;
      const p1x = g.a.x, p1z = g.a.z + m * k, p2x = g.b.x, p2z = g.b.z - m * k, w = 1 - e;
      x = w * w * w * g.a.x + 3 * w * w * e * p1x + 3 * w * e * e * p2x + e * e * e * g.b.x;
      z = w * w * w * g.a.z + 3 * w * w * e * p1z + 3 * w * e * e * p2z + e * e * e * g.b.z;
      const dx = 3 * w * w * (p1x - g.a.x) + 6 * w * e * (p2x - p1x) + 3 * e * e * (g.b.x - p2x);
      const dz = 3 * w * w * (p1z - g.a.z) + 6 * w * e * (p2z - p1z) + 3 * e * e * (g.b.z - p2z);
      yaw = Math.hypot(dx, dz) < 1e-6 ? g.a.yaw : g.rev ? Math.atan2(dz, -dx) : Math.atan2(-dz, dx);
    }
    return { x, z, yaw, fy, cz: z - fvec(yaw)[1] * FL_MID, took, gave };
  }
  const g = legs[legs.length - 1], last = g.b;
  return { x: last.x, z: last.z, yaw: last.yaw, fy: g.f1, cz: last.z - fvec(last.yaw)[1] * FL_MID, took, gave };
}
