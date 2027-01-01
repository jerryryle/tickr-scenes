// Footsteps, planned from the path someone will walk before it is walked: the driver's at a stop
// (crewpath.ts) and between trucks, and the worker's who shares a long load (crew.ts). Each
// foot is put down once and stays exactly there until it is lifted for its next step, whichever way
// the driver goes: ahead, back, round the wheels of a hand truck or turning on the spot. crew.ts
// solves the legs to the feet (Character.stand).
//
// A move is a stretch of the path between two stands. It is divided into whole steps, the feet
// taking turns: a foot lands where it will be a little behind its hip half way through the next step,
// so the body passes over it, and the last two bring the feet together where the driver stops. The
// pelvis follows the chest round a turn a little late, and turns part of the way towards a
// side-step. A foot points midway through what the pelvis turns while it is down, so the turning is
// done in the air, and more turn takes more steps. What is left across the hips is stepped out and
// closed up: a foot never lands across the other, nor swings through it (FEET_APART).
//
// The foot lands on its heel, lies flat while the body passes over it, and leaves from its toe
// (pitchAt). The hips are highest over the standing foot and lowest with both feet down (hipDip).
import { wrapYaw } from "./crewmotion.ts";
import { ankleAt, HIP_Y } from "./character.ts";
import * as THREE from "three@0.187.0";

// The way someone goes, `rate` samples a second: where they are (truck frame) and the way they face;
// and with the footsteps planned along it.
export interface WalkedPath { rate: number; x: Float32Array; z: Float32Array; yaw: Float32Array }
export interface SteppedPath extends WalkedPath { feet: CrewSteps }

// A foot on the ground: its place (truck frame) and the way it points.
export interface Plant { x: number; z: number; yaw: number }
// A step, from t0 to t1: `foot` (0 left, 1 right) goes from one plant to the next while the other
// stays at `other`. swing0 and swing1 are how far the arms swing at its start and end (0..1).
// go0 and go1 are the same, less than 0 backwards and 0 sideways. `pelvis` is the way the hips face half
// way through. Until the next step begins, the driver stands on `to` and `other`.
interface Footstep { t0: number; t1: number; foot: 0 | 1; from: Plant; to: Plant; other: Plant; swing0: number; swing1: number; go0: number; go1: number; pelvis: number; leave: number; land0: Landing; land1: Landing }
// A footfall: how far ahead of the body the foot lands along the way it goes (m), the foot's pitch then, and the share of a step both feet are down after it.
// back, tip: how far behind the body the other foot is then as it leaves, and its pitch.
interface Landing { far: number; pitch: number; back: number; tip: number; down: number }
// hips: how far the hips are turned from the way the driver faces, a sample each of the path's.
// pitch, bank, look: the trunk leaned back (rad), and to the left, and the head turned to the left, for
// how they speed up, curve and are about to turn.
export interface CrewSteps { steps: Footstep[]; hips: Float32Array; pitch: Float32Array; bank: Float32Array; look: Float32Array }
export interface BootAt { x: number; z: number; yaw: number; lift: number; held: number; pitch: number; k: number; from: Plant; to: Plant; slope: number }

const BEHIND = 0.05;           // walking, each foot is put down this much further back for each m/s: a leg trails further than it leads (s)
const FOOT_OUT = 0.09;         // each foot this far out from the middle (m)
const SWAY = 0.022, HIP_ROLL = 0.10;   // (feetAt)
const FULL_STEP = 0.8;         // a step whose arms swing in full (m)
const AT_REST = { far: 0, pitch: 0, back: 0, tip: 0, down: 0.1 };
const STEP_TURN = 1.05;        // turning on the spot, a step each this far round (rad)
const STEP_LEAST = 0.24;       // no step is quicker than this (s)
const STEP_MOST = 0.6;         // nor any slower: almost standing, the foot waits first, and the last step of a move is over sooner (s)
const HIPS_ASIDE = 0.45;       // the hips turned at most this far from the chest towards a side-step (rad)
const HIPS_ROUND = 1.05;       // and this far into the way they go round what they hold (a hand truck's wheels), to walk round it (rad)
const HIPS_LAG = 6;            // and following it round a turn over this many samples
const TOE_OUT = 0.09, HIP_IN = 0.4, HIP_OUT = 0.75;   // a foot points this far out, and is planted no further in or out from the hips than this while it is down (rad)
const LOOK_LEAD = 12;         // the head turns to the way they will face this many samples on
const FEET_APART = 0.15;            // the feet kept at least this far apart across the hips (m)
const LEG_LONG = 0.838;        // a leg almost straight, hip to ankle (m)
const QUICKEST = 3.4;          // no more steps a second than this
const LEAD_FAR = 0.42, TRAIL_FAR = 0.5, REACH_TRIES = 6;   // (planSteps) a foot on the ground is no further ahead of the hips than the first, nor behind than the second (m)
const STAND_RATE = 0.35;            // fewer steps a second than this is standing
const MOVE_GAP = 0.25, MOVE_PAD = 0.15;  // moves this close (s) are one; and a move's steps may start this early and end this late, into a stand

// A box average over r samples either side.
function averaged(a: Float32Array, r: number): Float32Array {
  const n = a.length, out = new Float32Array(n);
  let sum = 0, lo = 0, hi = -1;
  for (let i = 0; i < n; i++) {
    while (hi < Math.min(n - 1, i + r)) sum += a[++hi];
    while (lo < i - r) sum -= a[lo++];
    out[i] = sum / (hi - lo + 1);
  }
  return out;
}

// Eases a track in place where `on`, over up to r samples either side: fewer near an end of that
// stretch, so it still meets what is there.
export function easeTrack(a: Float32Array, on: boolean[], r: number) {
  const b = a.slice(), n = a.length, room = new Int16Array(n);
  for (let i = 0; i < n; i++) room[i] = on[i] ? Math.min(r, i ? room[i - 1] + 1 : 0) : 0;
  for (let i = n - 1; i >= 0; i--) {
    room[i] = on[i] ? Math.min(room[i], i < n - 1 ? room[i + 1] + 1 : 0) : 0;
    let sum = 0;
    for (let k = -room[i]; k <= room[i]; k++) sum += b[i + k];
    a[i] = sum / (2 * room[i] + 1);
  }
}
// How long a step is, walked straight ahead at v (m/s).
export const strideAt = (v: number) => THREE.MathUtils.clamp(0.68 * Math.pow(v / 1.25, 0.4), 0.3, 0.78);
// `cuts`: times (s) at which the driver stands with their feet together whatever the path does (into
// and out of a chore that places the feet itself, a climb).
// `short`: how much shorter the steps are at a sample (0..1: down a ramp), 1 where it says nothing.
// `settle`: moves where a foot is to be put down, to where it can be (a stoop's treads).
// `marks`: samples, in order, at which a foot is to land (either side of the truck's sill), the steps
// between them a little longer or shorter for it.
export function planSteps(P: WalkedPath, cuts: number[], short: (i: number) => number = () => 1, settle: (p: { x: number; z: number }) => void = () => {}, marks: number[] = []): CrewSteps {
  const n = P.x.length, dt = 1 / P.rate, W = 6;
  // A jump (turned round out of sight inside a doorway) starts the steps afresh.
  const jump = new Uint8Array(n), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
  for (let i = 1; i < n; i++) if (Math.abs(wrapYaw(P.yaw[i] - P.yaw[i - 1])) > 0.8 || Math.hypot(P.x[i] - P.x[i - 1], P.z[i] - P.z[i - 1]) > 0.35) jump[i] = 1;
  for (const t of cuts) jump[clamp(Math.round(t * P.rate), 1, n - 1)] = 1;
  // How fast the driver goes along and across the way they face, and turns. (face: P.yaw, unwrapped.)
  const along = new Float32Array(n), across = new Float32Array(n), turn = new Float32Array(n), face = new Float32Array(n);
  face[0] = P.yaw[0];
  for (let i = 1; i < n; i++) {
    const d = wrapYaw(P.yaw[i] - P.yaw[i - 1]); face[i] = face[i - 1] + d;
    if (Math.abs(d) > 0.8) continue;
    const dx = (P.x[i] - P.x[i - 1]) / dt, dz = (P.z[i] - P.z[i - 1]) / dt, c = Math.cos(P.yaw[i]), s = Math.sin(P.yaw[i]);
    along[i] = dx * c - dz * s; across[i] = dx * s + dz * c; turn[i] = d / dt;
  }
  const fw = averaged(along, W), rt = averaged(across, W), tn = averaged(turn, W);
  // The hips: a little behind the chest in a turn, and towards a side-step, most at 45 degrees and
  // nothing straight ahead, straight back or square across; not while they turn, when the turn itself is
  // what makes the way go sideways. But going round something held out in front, at least 0.35 to 0.55 m
  // off, they turn into the way they go and walk round it.
  const want = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const way = Math.atan2(rt[i], fw[i]), v = Math.hypot(fw[i], rt[i]), w = Math.abs(tn[i]);
    const aside = -HIPS_ASIDE * Math.sin(2 * way) * ss(v, 0.1, 0.45) * (1 - ss(w, 0.5, 1.6));
    const round = ss(Math.abs(rt[i]), 0.2, 0.5) * ss(w, 0.2, 0.5) * ss(v / Math.max(w, 0.01), 0.35, 0.55) * (1 - ss(Math.abs(way), 1.9, 2.3));
    want[i] = aside + (-clamp(way, -HIPS_ROUND, HIPS_ROUND) - aside) * round;
  }
  const hips = averaged(averaged(want, 8), 6);
  for (let i = 0, lo = 0, sum = 0; i < n; i++) {
    if (jump[i]) { lo = i; sum = 0; }
    sum += face[i]; if (i - lo > HIPS_LAG) sum -= face[lo++];
    hips[i] += sum / (i - lo + 1) - face[i];
  }
  // The way the hips face at a sample or between two.
  const pel = (k: number) => { const q = clamp(k, 0, n - 1), a = Math.floor(q), b = Math.min(n - 1, a + 1), f = jump[b] ? 0 : q - a; return face[a] + hips[a] + (face[b] + hips[b] - face[a] - hips[a]) * f; };
  // Steps a second at each sample: longer steps the faster they go, shorter ones backwards and across.
  const rate = new Float32Array(n), dist = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = Math.hypot(along[i], across[i]), ahead = v > 1e-6 ? Math.cos(Math.atan2(across[i], along[i]) + hips[i]) : 1;   // (as the hips face)
    const len = strideAt(v) * (ahead > 0 ? 0.42 + 0.58 * ahead : 0.42 - 0.4 * ahead);
    rate[i] = Math.min(QUICKEST, Math.hypot(v / (len * short(i)), tn[i] / STEP_TURN));
    dist[i] = (i ? dist[i - 1] : 0) + v * dt;
  }
  const home = (i: number, foot: 0 | 1, walking = 0): Plant => {
    const k = THREE.MathUtils.clamp(i, 0, n - 1), a = Math.floor(k), b = Math.min(n - 1, a + 1), f = jump[b] ? 0 : k - a;
    const yaw = pel(k), o = foot ? FOOT_OUT : -FOOT_OUT, l = 0.02 - walking * BEHIND * clamp(fw[a], -1.6, 1.6);
    return { x: P.x[a] + (P.x[b] - P.x[a]) * f + Math.sin(yaw) * o + Math.cos(yaw) * l, z: P.z[a] + (P.z[b] - P.z[a]) * f + Math.cos(yaw) * o - Math.sin(yaw) * l, yaw: yaw - (foot ? 1 : -1) * TOE_OUT };
  };
  // The way a foot points that is down over samples i0 to i1: midway through what the hips turn
  // meanwhile, toed out, and as far as the hip allows at either end.
  const point = (i0: number, i1: number, foot: 0 | 1) => {
    const s = foot ? -1 : 1; let lo = Infinity, hi = -Infinity;
    for (let k = 0; k <= 4; k++) { const q = s * pel(i0 + (i1 - i0) * k / 4); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    const least = hi - HIP_IN, most = lo + HIP_OUT;
    return s * (least > most ? (least + most) / 2 : clamp((lo + hi) / 2 + TOE_OUT, least, most));
  };
  const steps: Footstep[] = [];
  const feet: [Plant, Plant] = [home(0, 0), home(0, 1)];
  const stand = (i: number) => { feet[0] = home(i, 0); feet[1] = home(i, 1); steps.push({ t0: i * dt, t1: i * dt, foot: 0, from: feet[0], to: feet[0], other: feet[1], swing0: 0, swing1: 0, go0: 0, go1: 0, pelvis: pel(i), leave: 0, land0: AT_REST, land1: AT_REST }); };
  stand(0);
  let last: 0 | 1 = 1;
  // One move, over samples i0..i1: planned again with more steps wherever a foot is left out of a
  // leg's reach (LEAD_FAR, TRAIL_FAR), as where the driver speeds up out of a turn.
  const move = (i0: number, i1: number) => {
    const from = steps.length, was: [Plant, Plant] = [feet[0], feet[1]], first = last;
    for (let k = 0; ; k++) {
      tryMove(i0, i1);
      if (k === REACH_TRIES || !stretched(from, i1)) return;
      steps.length = from; feet[0] = was[0]; feet[1] = was[1]; last = first;
    }
  };
  // Raises the rate of steps where those from `from` on leave a foot out of reach; whether any did.
  const stretched = (from: number, i1: number) => {
    let any = false;
    for (const s of steps.slice(from)) {
      const a = Math.ceil(s.t0 / dt), b = Math.min(i1, Math.floor(s.t1 / dt));
      let most = 1;
      for (let i = a; i <= b; i++) {
        const u = (i * dt - s.t0) / Math.max(1e-3, s.t1 - s.t0), c = Math.cos(face[i] + hips[i]), n = Math.sin(face[i] + hips[i]);
        for (const p of [s.other, u < 0.2 ? s.from : u > 0.8 ? s.to : s.other]) {
          const dx = p.x - P.x[i], dz = p.z - P.z[i], along = dx * c - dz * n, side = Math.max(0, Math.abs(dx * n + dz * c) - FOOT_OUT);
          most = Math.max(most, Math.hypot(along / (along > 0 ? LEAD_FAR : TRAIL_FAR), side / LEAD_FAR));
        }
      }
      if (most < 1.05) continue;
      for (let i = Math.max(1, a - 3); i <= Math.min(n - 1, b + 3); i++) if (rate[i] < QUICKEST) { rate[i] = Math.min(QUICKEST, rate[i] * Math.min(1.4, most)); any = true; }
    }
    return any;
  };
  const tryMove = (i0: number, i1: number) => {
    const at = new Float32Array(i1 - i0 + 1);   // (how many steps' worth has gone by; a little for the time alone, so a held moment has its place)
    for (let i = i0 + 1; i <= i1; i++) at[i - i0] = at[i - i0 - 1] + (rate[i] + 0.05) * dt;
    const total = at[i1 - i0], secs = (i1 - i0) * dt;
    const room = Math.floor(secs / STEP_LEAST) - 1;
    // (Whole steps up to each mark, and from the last one on: knots [steps, their worth in `at`].)
    const knots = [[0, 0]], knot = (v: number) => { const [n, w] = knots[knots.length - 1]; knots.push([n + Math.max(1, Math.round(v - w)), v]); };
    for (const m of marks) if (m > i0 && m < i1 && at[m - i0] - knots[knots.length - 1][1] > 0.6 && total - at[m - i0] > 0.6) knot(at[m - i0]);
    knot(total);
    if (knots[knots.length - 1][0] > room) knots.splice(0, knots.length, [0, 0], [Math.max(1, Math.min(Math.round(total), room)), total]);
    const last1 = knots[knots.length - 1]; let units = last1[0];
    const when = (s: number) => {   // (the sample where s units have gone by)
      let j = 1; while (j < knots.length - 1 && knots[j][0] < s) j++;
      const [n0, w0] = knots[j - 1], [n1, w1] = knots[j], v = w0 + (w1 - w0) * clamp((s - n0) / (n1 - n0), 0, 1);
      let lo = 0, hi = i1 - i0;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] < v) lo = m; else hi = m; }
      return i0 + lo + (at[hi] > at[lo] ? THREE.MathUtils.clamp((v - at[lo]) / (at[hi] - at[lo]), 0, 1) : 0);
    };
    // The foot on the side they go or turn to sets off, or the feet take turns.
    const m = when(Math.min(1, units)), a = home(i0, 0), b = home(m, 0), y0 = pel(i0), c = Math.cos(y0), s = Math.sin(y0);
    const right = (b.x - a.x) * s + (b.z - a.z) * c - 0.3 * (pel(when(Math.min(2, units))) - y0);
    let land0: Landing = AT_REST, foot: 0 | 1 = Math.abs(right) > 0.08 ? (right > 0 ? 1 : 0) : last ? 0 : 1, swing = 0, go = 0;
    // (Coming to a stop sideways, the foot on the far side closes up last: a step more or less for that.)
    const p1 = home(i1, 0), p0 = home(when(Math.max(0, units - 1.5)), 0), y1 = pel(i1), aside = (p1.x - p0.x) * Math.sin(y1) + (p1.z - p0.z) * Math.cos(y1);
    if (Math.abs(aside) > 0.12 && (foot + units) % 2 === (aside > 0 ? 1 : 0)) last1[0] = units += units < room || units - knots[knots.length - 2][0] < 2 ? 1 : -1;
    const count = units + 1;
    for (let k = 0; k < count; k++) {
      const end = k === count - 1, b0 = when(k === 0 ? 0 : k - 0.5), b1 = when(end ? units : k + 0.5), most = STEP_MOST * P.rate, t0 = end ? b0 : Math.max(b0, b1 - most), t1 = end ? Math.min(b1, b0 + most) : b1, at1 = when(k + 1), to = home(at1, foot, 1), from = feet[foot];
      to.yaw = point(t1, when(k + 1.5), foot);
      stepClear(to, feet[1 - foot], pel(t1), foot, 1); stepClear(to, feet[1 - foot], pel(at1), foot, 1);
      settle(to);
      const ahead = dist[Math.round(when(k + 1))] - dist[Math.round(when(Math.max(0, k - 1)))];
      const down = shareDown((t1 - t0) * dt), hip = home(t1 - down * (t1 - t0), foot), off1 = home(Math.min(i1, t1 + down * (t1 - t0)), foot ? 0 : 1), hip0 = home(t0 + down * (t1 - t0), foot), inFront = (p: Plant, q: Plant) => (p.x - q.x) * Math.cos(p.yaw) - (p.z - q.z) * Math.sin(p.yaw);
      // (Its pitch as it leaves and as it lands: on the toe behind the body, on the heel ahead of it.)
      const rock = (d: number) => d < 0 ? GAIT_TOE * Math.max(-1, d / 0.42) : GAIT_HEEL * Math.min(1, d / 0.36);
      const leave = rock(inFront(from, hip0)), land1 = { far: Math.hypot(to.x - hip.x, to.z - hip.z), pitch: rock(inFront(to, hip)), back: Math.hypot(feet[1 - foot].x - off1.x, feet[1 - foot].z - off1.z), tip: rock(inFront(feet[1 - foot], off1)), down };
      const next = k === count - 1 ? 0 : Math.min(1, ahead / 2 / FULL_STEP);
      const p = Math.round(when(Math.max(0, k - 1))), q = Math.round(at1), h = pel(q), dx = P.x[q] - P.x[p], dz = P.z[q] - P.z[p];
      const goes = next * clamp((dx * Math.cos(h) - dz * Math.sin(h)) / Math.max(0.05, Math.hypot(dx, dz)), -1, 1);
      steps.push({ t0: t0 * dt, t1: t1 * dt, foot, from, to, other: feet[1 - foot], swing0: swing, swing1: next, go0: go, go1: goes, pelvis: pel((t0 + t1) / 2), leave, land0, land1 }); land0 = land1;
      feet[foot] = to; last = foot; swing = next; go = goes; foot = foot ? 0 : 1;
    }
  };
  let i = 1;
  while (i < n) {
    if (jump[i]) { stand(i); i++; continue; }
    if (rate[i] < STAND_RATE) { i++; continue; }
    let end = i;
    for (let j = i; j < n && !jump[j] && j - end <= MOVE_GAP * P.rate; j++) if (rate[j] >= STAND_RATE) end = j;
    let i0 = i - 1, i1 = end;
    const prev = steps[steps.length - 1];
    for (let k = 0; k < MOVE_PAD * P.rate && i0 > 0 && !jump[i0] && (i0 - 1) * dt >= prev.t1; k++) i0--;
    for (let k = 0; k < MOVE_PAD * P.rate && i1 < n - 1 && !jump[i1 + 1]; k++) i1++;
    if (dist[i1] - dist[i0] > 0.03 || Math.abs(pel(i1) - pel(i0)) > 0.08 || end - i > 10) move(i0, i1);
    i = i1 + 1;
  }
  // The trunk: into a start and back from a stop, a little ahead of it, forward with speed, and into a
  // curve; the head to the way they will be facing LOOK_LEAD on. (None of it across a jump.)
  const pitch = new Float32Array(n), bank = new Float32Array(n), look = new Float32Array(n), end = new Int32Array(n);
  for (let i = n - 1, c = n; i >= 0; i--) { end[i] = c - 1; if (jump[i]) c = i; }
  for (let i = 0, from = 0; i < n; i++) {
    if (jump[i]) from = i;
    const a = Math.max(from, i - 2), b = Math.min(end[i], i + 8), acc = b > a ? (fw[b] - fw[a]) / ((b - a) * dt) : 0;
    pitch[i] = clamp(-0.05 * acc, -0.11, 0.07) - 0.025 * Math.max(0, fw[i]);
    bank[i] = clamp(0.07 * fw[i] * tn[i], -0.09, 0.09);
    look[i] = 0.6 * Math.tanh((face[Math.min(end[i], i + LOOK_LEAD)] - face[i]) / 0.6);
  }
  const eased = (a: Float32Array) => averaged(averaged(a, 3), 3);
  return { steps, hips, pitch: eased(pitch), bank: eased(bank), look: eased(look) };
}
export const bootAt = (): BootAt => ({ x: 0, z: 0, yaw: 0, lift: 0, held: 1, pitch: 0, k: 1, from: { x: 0, z: 0, yaw: 0 }, to: { x: 0, z: 0, yaw: 0 }, slope: 0 });

// How far the hips, facing `h`, are lowered for a leg to reach a foot whose sole's middle is at (dx,
// `up`, dz) from the ground under them, pointing `yaw` and pitched `pitch` on ground sloping `slope`.
export function reachLow(dx: number, dz: number, h: number, f: { yaw: number; pitch: number }, slope: number, foot: 0 | 1, up = 0): number {
  const out = foot ? 0.1 : -0.1, [ax, ay] = ankleAt(f.pitch, slope);
  const x = dx - Math.sin(h) * out + Math.cos(f.yaw) * ax, z = dz - Math.cos(h) * out - Math.sin(f.yaw) * ax;
  return HIP_Y - up - ay - Math.sqrt(Math.max(0.2, LEG_LONG * LEG_LONG - x * x - z * z));
}
// How far the hips are lowered `u` of the way through a step: as far as each footfall needs, and evenly
// between them, highest over the standing foot. rise0, rise1: how much higher the ground is at the
// standing plant than at the one the other foot left, and at the one it goes to than at the standing one.
export function hipDip(s: Footstep, u: number, rise0: number, rise1: number): number {
  const L = u < 0.5 ? s.land0 : s.land1, up = (0.5 + L.down) * (u < 0.5 ? rise0 : rise1);
  const short = (far: number, pitch: number, up: number) => { const [ax, ay] = ankleAt(pitch), x = far - Math.abs(ax); return HIP_Y - up - ay - Math.sqrt(LEG_LONG * LEG_LONG - Math.min(0.5, x * x)); };
  // (A foot landing on its toe soon has its heel down.)
  const need = softMax(short(L.far, L.pitch < 0 ? 0.4 * L.pitch : L.pitch, up), short(L.back, L.tip, -up));
  // (Going down, the standing knee gives a little all the way.)
  const give = 0.35 * Math.max(0, -rise0 - (rise1 - rise0) * u), c = Math.cos(Math.PI * u) ** 2;
  return give + Math.max(0, need - give) * c / Math.cos(Math.PI * L.down) ** 2;
}
// Two feet's needs as one, without a corner where the greater changes over.
const softMax = (a: number, b: number, k = 0.008) => Math.max(a, b) + k * Math.log(1 + Math.exp(-Math.abs(a - b) / k));
// The foot of step n's pitch (toe up positive) at time t, from its heel's rise in the step before to
// its sole flat after landing. Backwards, the same run the other way.
const GAIT_TOE = 0.9, GAIT_HEEL = 0.32, HEEL_RISE = 0.34, GAIT_ROLL = 0.14;
const gaitEase = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
const shareDown = (T: number) => Math.max(0.08, Math.min(0.2, 0.12 + 0.3 * (T - 0.5)));   // of a step, at each end, with both feet down
function pitchAt(S: CrewSteps, n: number, t: number): number {
  const s = S.steps[n], T = s.t1 - s.t0; if (T <= 0) return 0;
  const prev = S.steps[n - 1], next = S.steps[n + 1], a = shareDown(T) * T, off = s.t0 + a, on = s.t1 - a, sw = on - off;
  const [p0, p1] = [s.leave, s.land1.pitch], heel = 0.5, toe = 0.75;
  const joined = (q: Footstep | undefined) => !!q && q.t1 > q.t0, lead = joined(prev) && prev.t1 > s.t0 - 1e-4 ? HEEL_RISE * (prev.t1 - prev.t0) : 0, trail = joined(next) && next.t0 < s.t1 + 1e-4 ? HEEL_RISE * (next.t1 - next.t0) : 0.1;
  const w0 = p0 < 0 ? a + lead : a, w1 = p1 < 0 ? a + trail : GAIT_ROLL * T + 0.02, x = (t - off) / sw;
  if (t < off) return p0 * gaitEase(Math.pow(Math.max(0, 1 - (off - t) / w0), 1.7));
  if (t > on) return p1 * gaitEase(Math.pow(Math.max(0, 1 - (t - on) / w1), 1.7));
  return p0 * (1 - gaitEase(x / (p0 < 0 ? toe : heel))) + p1 * (1 - gaitEase((1 - x) / (p1 < 0 ? toe : heel)));
}

// Moves a foot out to its own side of the other, across hips facing `yaw`, where it is nearer than
// FEET_APART or over on the wrong side; `w` of the way. Less and less where one is a step ahead of the
// other: round a curve the one behind is across from it without being in its way.
function stepClear(f: { x: number; z: number }, o: { x: number; z: number }, yaw: number, foot: 0 | 1, w: number) {
  const s = foot ? 1 : -1, rx = Math.sin(yaw) * s, rz = Math.cos(yaw) * s, dx = f.x - o.x, dz = f.z - o.z;
  const along = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)), short = FEET_APART * (1 - THREE.MathUtils.smoothstep(along, 0.2, 0.5)) - (dx * rx + dz * rz);
  if (short > 0) { f.x += rx * short * w; f.z += rz * short * w; }
}

// The feet at time t: where each is, how high it is lifted, how firmly it is on the ground (held,
// 0..1), and how far it is (k) from the plant it left to the one it goes to; and the walk cycle's
// phase (character.ts walkPose) and how far the arms swing.
// sway: how far the body is over the foot it stands on, to the right (m); roll: how far the hips go
// round with the swinging leg, to the left (rad); go: how far the arms swing, less than 0 backwards;
// settle: their last swing after a stop (rad); u: how far through the step.
export function feetAt(S: CrewSteps, t: number, out: [BootAt, BootAt]): { phase: number; swing: number; go: number; settle: number; sway: number; roll: number; u: number; step: Footstep } {
  let lo = 0, hi = S.steps.length;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S.steps[m].t0 <= t) lo = m; else hi = m; }
  const s = S.steps[lo], u = s.t1 > s.t0 ? THREE.MathUtils.clamp((t - s.t0) / (s.t1 - s.t0), 0, 1) : 1;
  // (Both feet are down for the first and last of a step.)
  const d = shareDown(s.t1 - s.t0), v = THREE.MathUtils.clamp((u - d) / (1 - 2 * d), 0, 1), k = v * v * (3 - 2 * v), far = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
  const f = out[s.foot], o = out[1 - s.foot];
  f.x = s.from.x + (s.to.x - s.from.x) * k; f.z = s.from.z + (s.to.z - s.from.z) * k; f.yaw = s.from.yaw + wrapYaw(s.to.yaw - s.from.yaw) * k;
  // (Round the other foot, not through it.)
  if (v > 0 && v < 1) stepClear(f, s.other, s.pelvis, s.foot, Math.min(1, 3 * Math.sin(Math.PI * v)));
  // (Picked up quickly behind and let down gently ahead.)
  f.lift = Math.sin(Math.PI * Math.pow(v, 0.6)) * Math.min(1, far / 0.3) * 0.05; f.pitch = pitchAt(S, lo, t); f.held = v <= 0 || v >= 1 ? 1 : Math.max(1 - THREE.MathUtils.smoothstep(v, 0, 0.3), THREE.MathUtils.smoothstep(v, 0.6, 1)); f.k = k; f.from = s.from; f.to = s.to;
  o.x = s.other.x; o.z = s.other.z; o.yaw = s.other.yaw; o.lift = 0; o.held = 1; o.pitch = (lo && S.steps[lo - 1].foot !== s.foot ? pitchAt(S, lo - 1, t) : 0) + (S.steps[lo + 1]?.foot !== s.foot && S.steps[lo + 1]?.t0 < s.t1 + 1e-4 ? pitchAt(S, lo + 1, t) : 0); o.k = 1; o.from = o.to = s.other;
  const swing = s.swing0 + (s.swing1 - s.swing0) * u, go = s.go0 + (s.go1 - s.go0) * u, sg = s.foot ? -1 : 1, mid = Math.sin(Math.PI * u);
  // (Stopped, the arms swing on once more, dying away, and are still by the next step.)
  const past = t - s.t1, left = lo + 1 < S.steps.length ? S.steps[lo + 1].t0 - t : 9;
  const settle = past > 0 && past < 1.2 ? sg * 0.16 * s.go0 * Math.sin(past * 6) * Math.exp(-3.2 * past) * THREE.MathUtils.smoothstep(left, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(past, 0.8, 1.2)) : 0;
  return { phase: (s.foot ? 0.25 : -0.25) + 0.5 * u, swing, go, settle, sway: sg * SWAY * mid * (mid + (1 - mid) * Math.min(1, 2 * swing)), roll: sg * HIP_ROLL * Math.cos(Math.PI * u) * go, u, step: s };
}
// One of the plan's tracks (hips, pitch, bank, look) at time t.
export function trackAt(a: Float32Array, rate: number, t: number): number {
  const f = Math.max(0, t * rate), i = Math.min(a.length - 2, Math.floor(f));
  return a[i] + (a[i + 1] - a[i]) * Math.min(1, f - i);
}
