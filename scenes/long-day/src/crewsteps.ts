// Footsteps, planned from the path someone will walk before it is walked: the driver's at a stop
// (crewpath.ts) and between trucks, and the worker's who shares a long load (crew.ts). Each
// foot is put down once and stays exactly there until it is lifted for its next step, whichever way
// the driver goes: ahead, back, round the wheels of a hand truck or turning on the spot. crew.ts
// solves the legs to the feet (Character.stand).
//
// A move is a stretch of the path between two stands. It is divided into whole steps, the feet
// taking turns: a foot lands where it will be under its hip half way through the next step, so the
// body passes over it, and the last two bring the feet together where the driver stops. Going
// sideways, the hips turn part of the way towards where the driver goes while the chest keeps facing
// what they hold, and what is left across the hips is stepped out and closed up: a foot never lands
// across the other, nor swings through it (FEET_APART).
import { wrapYaw } from "./crewmotion.ts";
import { HIP_Y } from "./character.ts";
import * as THREE from "three@0.187.0";

// The way someone goes, `rate` samples a second: where they are (truck frame) and the way they face;
// and with the footsteps planned along it.
export interface WalkedPath { rate: number; x: Float32Array; z: Float32Array; yaw: Float32Array }
export interface SteppedPath extends WalkedPath { feet: CrewSteps }

// A foot on the ground: its place (truck frame) and the way it points.
export interface Plant { x: number; z: number; yaw: number }
// A step, from t0 to t1: `foot` (0 left, 1 right) goes from one plant to the next while the other
// stays at `other`. swing0 and swing1 are how far the arms swing at its start and end (0..1).
// Until the next step begins, the driver stands on `to` and `other`.
interface Footstep { t0: number; t1: number; foot: 0 | 1; from: Plant; to: Plant; other: Plant; swing0: number; swing1: number }
// hips: how far the hips are turned from the way the driver faces, a sample each of the path's.
// low: how far the hips are lowered for the legs to reach the feet on level ground (m).
export interface CrewSteps { steps: Footstep[]; hips: Float32Array; low: Float32Array }
export interface BootAt { x: number; z: number; yaw: number; lift: number; held: number; k: number; from: Plant; to: Plant }

const FOOT_OUT = 0.09;         // each foot this far out from the middle (m)
const SWAY = 0.025, HIP_ROLL = 0.13;   // (feetAt)
const FULL_STEP = 0.8;         // a step whose arms swing in full (m)
const TURN_STEP = 0.65;        // turning on the spot, a step each this far round (rad)
const HIPS_MOST = 0.75;        // the hips turned no further than this from the chest (rad)
const FEET_APART = 0.13;            // the feet kept at least this far apart across the hips (m)
const LEG_LONG = 0.92;         // a leg held almost straight, hip to sole (m)
const QUICKEST = 3.4;          // no more steps a second than this
const STAND_RATE = 0.12;            // fewer steps a second than this is standing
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
// `cuts`: times (s) at which the driver stands with their feet together whatever the path does (into
// and out of a chore that places the feet itself, a climb).
export function planSteps(P: WalkedPath, cuts: number[]): CrewSteps {
  const n = P.x.length, dt = 1 / P.rate, W = 6;
  // A jump (turned round out of sight inside a doorway) starts the steps afresh.
  const jump = new Uint8Array(n);
  for (let i = 1; i < n; i++) if (Math.abs(wrapYaw(P.yaw[i] - P.yaw[i - 1])) > 0.8 || Math.hypot(P.x[i] - P.x[i - 1], P.z[i] - P.z[i - 1]) > 0.35) jump[i] = 1;
  for (const t of cuts) jump[THREE.MathUtils.clamp(Math.round(t * P.rate), 1, n - 1)] = 1;
  // How fast the driver goes along and across the way they face, and turns.
  const along = new Float32Array(n), across = new Float32Array(n), turn = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    if (Math.abs(wrapYaw(P.yaw[i] - P.yaw[i - 1])) > 0.8) continue;
    const dx = (P.x[i] - P.x[i - 1]) / dt, dz = (P.z[i] - P.z[i - 1]) / dt, c = Math.cos(P.yaw[i]), s = Math.sin(P.yaw[i]);
    along[i] = dx * c - dz * s; across[i] = dx * s + dz * c; turn[i] = wrapYaw(P.yaw[i] - P.yaw[i - 1]) / dt;
  }
  const fw = averaged(along, W), rt = averaged(across, W), tn = averaged(turn, W);
  // The hips: towards the way they go, or square to it backwards, whichever is nearer (and as
  // before when it is square across).
  const want = new Float32Array(n);
  let back = false;
  for (let i = 0; i < n; i++) {
    const v = Math.hypot(fw[i], rt[i]);
    if (v < 0.05) { back = false; continue; }
    if (back ? fw[i] > 0.1 * v : fw[i] < -0.35 * v) back = !back;
    const a = back ? Math.atan2(rt[i], -fw[i]) : Math.atan2(-rt[i], fw[i]);
    want[i] = THREE.MathUtils.clamp(a, -HIPS_MOST, HIPS_MOST) * THREE.MathUtils.smoothstep(v, 0.1, 0.45);
  }
  const hips = averaged(averaged(want, 5), 4);
  // Steps a second at each sample: longer steps the faster they go, shorter ones backwards and across.
  const rate = new Float32Array(n), dist = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = Math.hypot(along[i], across[i]), ahead = v > 1e-6 ? along[i] / v : 1;
    const len = THREE.MathUtils.clamp(0.3 + 0.3 * v, 0.3, 0.78) * (ahead > 0 ? 0.65 + 0.35 * ahead : 0.65 - 0.05 * ahead);
    rate[i] = Math.min(QUICKEST, Math.hypot(v / len, tn[i] / TURN_STEP));
    dist[i] = (i ? dist[i - 1] : 0) + v * dt;
  }
  const home = (i: number, foot: 0 | 1): Plant => {
    const k = THREE.MathUtils.clamp(i, 0, n - 1), a = Math.floor(k), b = Math.min(n - 1, a + 1), f = jump[b] ? 0 : k - a;
    const yaw = P.yaw[a] + wrapYaw(P.yaw[b] - P.yaw[a]) * f + hips[a] + (hips[b] - hips[a]) * f, o = foot ? FOOT_OUT : -FOOT_OUT;
    return { x: P.x[a] + (P.x[b] - P.x[a]) * f + Math.sin(yaw) * o + Math.cos(yaw) * 0.02, z: P.z[a] + (P.z[b] - P.z[a]) * f + Math.cos(yaw) * o - Math.sin(yaw) * 0.02, yaw };
  };
  const steps: Footstep[] = [], low = new Float32Array(n);
  const feet: [Plant, Plant] = [home(0, 0), home(0, 1)];
  const stand = (i: number) => { feet[0] = home(i, 0); feet[1] = home(i, 1); steps.push({ t0: i * dt, t1: i * dt, foot: 0, from: feet[0], to: feet[0], other: feet[1], swing0: 0, swing1: 0 }); };
  stand(0);
  let last: 0 | 1 = 1;
  // One move, over samples i0..i1.
  const move = (i0: number, i1: number) => {
    const at = new Float32Array(i1 - i0 + 1);   // (how many steps' worth has gone by; a little for the time alone, so a held moment has its place)
    for (let i = i0 + 1; i <= i1; i++) at[i - i0] = at[i - i0 - 1] + (rate[i] + 0.2) * dt;
    const total = at[i1 - i0], secs = (i1 - i0) * dt;
    const units = Math.max(1, Math.min(Math.round(total), Math.floor(secs / 0.22) - 1)), count = units + 1;
    const when = (s: number) => {   // (the sample where s units have gone by)
      const v = THREE.MathUtils.clamp(s / units, 0, 1) * total;
      let lo = 0, hi = i1 - i0;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] < v) lo = m; else hi = m; }
      return i0 + lo + (at[hi] > at[lo] ? THREE.MathUtils.clamp((v - at[lo]) / (at[hi] - at[lo]), 0, 1) : 0);
    };
    // The foot on the side they go or turn to sets off, or the feet take turns.
    const m = when(Math.min(1, units)), a = home(i0, 0), b = home(m, 0), c = Math.cos(a.yaw), s = Math.sin(a.yaw);
    const right = (b.x - a.x) * s + (b.z - a.z) * c - 0.3 * wrapYaw(b.yaw - a.yaw);
    let foot: 0 | 1 = Math.abs(right) > 0.08 ? (right > 0 ? 1 : 0) : last ? 0 : 1, swing = 0;
    for (let k = 0; k < count; k++) {
      const t0 = when(k === 0 ? 0 : k - 0.5), t1 = when(k === count - 1 ? units : k + 0.5), at1 = when(k + 1), to = home(at1, foot), from = feet[foot];
      stepClear(to, feet[1 - foot], to.yaw, foot, 1);
      const ahead = dist[Math.round(when(k + 1))] - dist[Math.round(when(Math.max(0, k - 1)))];
      const next = k === count - 1 ? 0 : Math.min(1, ahead / 2 / FULL_STEP);
      steps.push({ t0: t0 * dt, t1: t1 * dt, foot, from, to, other: feet[1 - foot], swing0: swing, swing1: next });
      feet[foot] = to; last = foot; swing = next; foot = foot ? 0 : 1;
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
    if (dist[i1] - dist[i0] > 0.03 || Math.abs(wrapYaw(P.yaw[i1] - P.yaw[i0])) > 0.08 || end - i > 10) move(i0, i1);
    i = i1 + 1;
  }
  // The hips' height: as low as the legs need at each moment, from a few samples ahead of the need
  // and smoothly, so the body rises and sinks a little with each step and never drops onto it.
  const S = { steps, hips, low }, at: [BootAt, BootAt] = [bootAt(), bootAt()], need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    feetAt(S, i * dt, at);
    const h = P.yaw[i] + hips[i];
    at.forEach((f, k) => { need[i] = Math.max(need[i], f.held * reachLow(f.x - P.x[i], f.z - P.z[i], h, f.yaw, k as 0 | 1)); });
  }
  const most = need.map((_, i) => Math.max(...need.subarray(Math.max(0, i - 2), i + 3)));
  low.set(averaged(averaged(most, 2), 1));
  return S;
}
export const bootAt = (): BootAt => ({ x: 0, z: 0, yaw: 0, lift: 0, held: 1, k: 1, from: { x: 0, z: 0, yaw: 0 }, to: { x: 0, z: 0, yaw: 0 } });

// How far the hips, facing `h`, are lowered for a leg to reach a foot at (dx, dz) from under them,
// pointing `yaw`, `up` higher than the ground they stand over. (The heel is up behind and the toe up
// ahead: Character.stand.)
export function reachLow(dx: number, dz: number, h: number, yaw: number, foot: 0 | 1, up = 0): number {
  const out = foot ? 0.1 : -0.1, x = dx - Math.sin(h) * out, z = dz - Math.cos(h) * out, far = Math.hypot(x, z);
  const heel = x * Math.cos(yaw) - z * Math.sin(yaw) < 0 ? 0.22 * far : 0.1 * far;
  return HIP_Y - up - heel - Math.sqrt(Math.max(0.3, LEG_LONG * LEG_LONG - far * far));
}

// Moves a foot out to its own side of the other, across hips facing `yaw`, where it is nearer than
// FEET_APART or over on the wrong side; `w` of the way.
function stepClear(f: { x: number; z: number }, o: { x: number; z: number }, yaw: number, foot: 0 | 1, w: number) {
  const s = foot ? 1 : -1, rx = Math.sin(yaw) * s, rz = Math.cos(yaw) * s, short = FEET_APART - ((f.x - o.x) * rx + (f.z - o.z) * rz);
  if (short > 0) { f.x += rx * short * w; f.z += rz * short * w; }
}

// The feet at time t: where each is, how high it is lifted, how firmly it is on the ground (held,
// 0..1), and how far it is (k) from the plant it left to the one it goes to; and the walk cycle's
// phase (character.ts walkPose) and how far the arms swing.
// sway: how far the body is over the foot it stands on, to the right (m); roll: how far the hips go
// round with the swinging leg, to the left (rad).
export function feetAt(S: CrewSteps, t: number, out: [BootAt, BootAt]): { phase: number; swing: number; sway: number; roll: number } {
  let lo = 0, hi = S.steps.length;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S.steps[m].t0 <= t) lo = m; else hi = m; }
  const s = S.steps[lo], u = s.t1 > s.t0 ? THREE.MathUtils.clamp((t - s.t0) / (s.t1 - s.t0), 0, 1) : 1;
  // (Both feet are down for the first and last of a step.)
  const v = THREE.MathUtils.clamp((u - 0.1) / 0.8, 0, 1), k = v * v * (3 - 2 * v), far = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
  const f = out[s.foot], o = out[1 - s.foot];
  f.x = s.from.x + (s.to.x - s.from.x) * k; f.z = s.from.z + (s.to.z - s.from.z) * k; f.yaw = s.from.yaw + wrapYaw(s.to.yaw - s.from.yaw) * k;
  // (Round the other foot, not through it.)
  if (v > 0 && v < 1) stepClear(f, s.other, f.yaw, s.foot, Math.min(1, 3 * Math.sin(Math.PI * v)));
  // (Picked up quickly behind and let down gently ahead.)
  f.lift = Math.sin(Math.PI * Math.pow(v, 0.75)) * (0.035 + 0.065 * Math.min(1, far / 0.9)); f.held = v <= 0 || v >= 1 ? 1 : Math.max(1 - THREE.MathUtils.smoothstep(v, 0, 0.3), THREE.MathUtils.smoothstep(v, 0.55, 1)); f.k = k; f.from = s.from; f.to = s.to;
  o.x = s.other.x; o.z = s.other.z; o.yaw = s.other.yaw; o.lift = 0; o.held = 1; o.k = 1; o.from = o.to = s.other;
  const swing = s.swing0 + (s.swing1 - s.swing0) * u, sg = s.foot ? -1 : 1;
  return { phase: (s.foot ? 0.25 : -0.25) + 0.5 * u, swing, sway: sg * SWAY * Math.sin(Math.PI * u) ** 2, roll: sg * HIP_ROLL * Math.cos(Math.PI * u) * swing };
}
// One of the plan's tracks (hips, low) at time t.
export function trackAt(a: Float32Array, rate: number, t: number): number {
  const f = Math.max(0, t * rate), i = Math.min(a.length - 2, Math.floor(f));
  return a[i] + (a[i + 1] - a[i]) * Math.min(1, f - i);
}
