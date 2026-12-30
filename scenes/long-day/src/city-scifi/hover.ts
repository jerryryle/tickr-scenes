// The hover vehicles of a flown town, which has no wheels in it. Each is a rig (whimsyvehicles.ts WhimsyRig) that hangs
// over its lane, bobs, and banks in its turns.
//   ptLoaf:   the runabout, a teardrop with two fins and a bubble over its driver.
//   ptVan:    the freight van, a container on skids with a lit label on each side.
//   ptTaxi:   a yellow taxi, a flat saucer with a lit hoop on its roof.
//   ptMoped:  a courier on two fans, with a rack of lit canisters.
//   ptSofa:   a sofa that has drifted off with its owner asleep on it.
//   ptBus:    a bus, a tube with a glass nose and a commuter at each porthole.
//   ptNoodle: a noodle bar under a saucer, with its vat on top.
//   ptBarge:  a freight barge with a load of containers.
// Those at the town's level 0 are in its traffic (traffic.ts), which obeys the signals and gives way. The rest are in
// background streams far under and over it (eachStream), which nothing else ever meets, so they are only drawn.
//
// The parts are a design, in src_world/designs/scifi/scifi-movers.ts.
import type * as THREE from "three@0.187.0";
import { hash2 } from "../rng.ts";
import { FLOWN_LANES } from "../flight.ts";
import { landmarkDesign } from "../designs.ts";
import type { VehicleParts } from "../designs.ts";
import type { CityPlan } from "../cityplan.ts";
import { HOVER_KINDS, rigKind } from "../vehiclekinds.ts";
import { rigAt } from "../whimsyvehicles.ts";
import type { RigState, WhimsyRig } from "../whimsyvehicles.ts";

export const scifiMovers = () => landmarkDesign<VehicleParts>("scifi-movers").parts();

const HOVER_LEAN = 1.7;   // how much further than a balanced turn a vehicle banks
let hoverMade: WhimsyRig[] | null = null;
export function hoverRigs(): WhimsyRig[] {
  if (hoverMade) return hoverMade;
  const parts = scifiMovers();
  // A body hanging in the air: `bob` m up and down, its nose and its sides moving a little too, and banked by its turn, `lean` radians at most.
  const hang = (s: RigState & { k?: number }, out: THREE.Matrix4, bob: number, lean: number) => {
    const w = s.t * 1.9 + s.seed * 5, bank = Math.tanh(-(s.k ?? 0) * s.v * s.v / 9.8 * HOVER_LEAN / lean) * lean;
    rigAt(out, 0, bob * (Math.sin(w) + 0.4 * Math.sin(1.7 * w + 1)), 0, bank + 0.16 * bob * Math.sin(0.8 * w + 2), 0, 0.12 * bob * Math.sin(0.63 * w));
  };
  const plain = (id: string, bob: number, lean: number): WhimsyRig => ({ ...rigKind(id), parts: parts[id], tintAll: true, pose: (s, out) => hang(s, out[0], bob, lean) });
  const on = (out: THREE.Matrix4[], i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => rigAt(out[i], x, y, z, rx, ry, rz).premultiply(out[0]);
  hoverMade = [
    plain("ptLoaf", 0.11, 0.42), plain("ptVan", 0.09, 0.32), plain("ptTaxi", 0.1, 0.4), plain("ptBus", 0.06, 0.14), plain("ptNoodle", 0.08, 0.2), plain("ptBarge", 0.07, 0.16),
    { ...rigKind("ptMoped"), parts: parts.ptMoped, tintAll: true, pose(s, out) { hang(s, out[0], 0.13, 0.55); on(out, 1, 0.72, 0.8, 0, 0, s.t * 23 + s.seed); on(out, 2, -0.72, 0.8, 0, 0, -s.t * 23 - s.seed); } },
    // (Its owner's head goes back and forth with his breath.)
    { ...rigKind("ptSofa"), parts: parts.ptSofa, tintAll: true, pose(s, out) { hang(s, out[0], 0.2, 0.3); on(out, 1, -0.72, 1.52, 0.12, 0, 0, 0.12 * Math.sin(s.t * 1.6 + s.seed)); } },
  ];
  for (const r of hoverMade) r.far = parts[`${r.id}Far`][0];
  return hoverMade;
}

// ---- the background streams ----------------------------------------------------------------------
// A stream goes round and round a row of blocks, keeping to the right as the traffic does, so that each street with
// blocks on both sides has a stream each way. Those round the rows that run along x are at STREAM_AT, and those round
// the rows that run along z STREAM_STEP further from the lanes, so that no two cross at one height.
const STREAM_AT = [-28, 44], STREAM_STEP = 5;   // m over the lanes
const STREAM_LANE = 0.5 * FLOWN_LANES + 2.5, STREAM_TURN = 7;   // m from the middle of the street, and the radius of its corners
const STREAM_LINES = [115, 210], STREAM_NEXT = 15, STREAM_V = [8, 12];   // m from one line of two or three vehicles to the next, under the lanes and over them, m between two in a line, and m/s
const STREAM_REACH = [130, 105], STREAM_GROW = 25;   // m from the camera, under the lanes and over them, where the mist has them, and over how far they come out of it
const STREAM_KINDS: [string, number][] = [["ptLoaf", 3.2], ["ptVan", 2.4], ["ptTaxi", 1.6], ["ptMoped", 1.1], ["ptBarge", 1], ["ptBus", 0.9]];
export interface Stream { x0: number; z0: number; x1: number; z1: number; y: number; length: number; n: number; v: number; id: number; reach: number }
// (size: 1, or less as it comes out of the mist.)
interface StreamCar { key: number; id: string; size: number; x: number; y: number; z: number; h: number; k: number; v: number; seed: number; color: number }

const BLOCK_SIDE = 60;   // m: a flown town's blocks, middle of street to middle of street
export function streamsOf(plan: CityPlan): Stream[] {
  const G = plan.graph, out: Stream[] = [], half = BLOCK_SIDE / 2 - STREAM_LANE, lanes = plan.flown!.lanes;
  for (const alongX of [true, false]) {
    const rows = new Map<number, number[]>();
    for (const b of G.blocks) { const [u, r] = alongX ? [b.cx, b.cz] : [b.cz, b.cx], key = Math.round(r); const l = rows.get(key); if (l) l.push(u); else rows.set(key, [u]); }
    for (const [r, us] of rows) {
      us.sort((a, b) => a - b);
      for (let i = 0; i < us.length;) {
        let j = i; while (j + 1 < us.length && us[j + 1] - us[j] < BLOCK_SIDE + 5) j++;
        const u0 = us[i] - half, u1 = us[j] + half; i = j + 1;
        for (const at of STREAM_AT) {
          const id = out.length, length = 2 * (u1 - u0) + 4 * half - (8 - 2 * Math.PI) * STREAM_TURN, y = lanes + at + (alongX ? 0 : STREAM_STEP * Math.sign(at));
          out.push({ ...(alongX ? { x0: u0, x1: u1, z0: r - half, z1: r + half } : { x0: r - half, x1: r + half, z0: u0, z1: u1 }), y, length, n: Math.max(1, Math.floor(length / STREAM_LINES[at < 0 ? 0 : 1])), v: STREAM_V[0] + (STREAM_V[1] - STREAM_V[0]) * hash2(id, plan.seed, 0x5712), id, reach: STREAM_REACH[at < 0 ? 0 : 1] });
        }
      }
    }
  }
  return out;
}
// The room its vehicles take up round its line, with their bobbing and leaning (m).
export const STREAM_BOX = { half: 1.7, low: -0.9, high: 4.6 };
// Where a stream is `s` metres round it: from its corner at x0, z0 along +x, then +z, -x and -z, turning right.
export function streamAt<P extends { x: number; z: number; h: number; k: number }>(S: Stream, s: number, out: P): P {
  const R = STREAM_TURN, arc = R * Math.PI / 2, X = S.x1 - S.x0, Z = S.z1 - S.z0; let side = 0;
  for (;; side++) { const L = (side % 2 ? Z : X) - 2 * R + arc; if (s < L || side === 3) break; s -= L; }
  const L = (side % 2 ? Z : X) - 2 * R, turn = Math.max(0, s - L) / R, f = R + Math.min(s, L) + R * Math.sin(turn), g = R * (1 - Math.cos(turn));
  if (side === 0) { out.x = S.x0 + f; out.z = S.z0 + g; } else if (side === 1) { out.x = S.x1 - g; out.z = S.z0 + f; } else if (side === 2) { out.x = S.x1 - f; out.z = S.z1 - g; } else { out.x = S.x0 + g; out.z = S.z1 - f; }
  out.h = -side * Math.PI / 2 - turn; out.k = turn > 0 ? -1 / R : 0;
  return out;
}
const streamCar: StreamCar = { key: 0, id: "", size: 1, x: 0, y: 0, z: 0, h: 0, k: 0, v: 0, seed: 0, color: 0 };
// The vehicles of the streams near `eye` at time t, each given to `put`. (The one object is used for all of them.)
export function eachStream(streams: readonly Stream[], t: number, eye: { x: number; z: number }, put: (c: StreamCar) => void) {
  const total = STREAM_KINDS.reduce((a, k) => a + k[1], 0);
  for (const S of streams) {
    const out = Math.max(S.x0 - eye.x, eye.x - S.x1, S.z0 - eye.z, eye.z - S.z1);
    if (out > S.reach) continue;
    for (let i = 0; i < 3 * S.n; i++) {
      const line = Math.floor(i / 3), h = (k: number) => hash2(S.id * 1000 + i, k, 0x57ea), of = (k: number) => hash2(S.id * 1000 + line, k, 0x11e5);
      if (i % 3 === 2 && of(0) < 0.5) continue;
      const s = ((line + 0.45 * of(1)) * S.length / S.n + (i % 3) * STREAM_NEXT + S.v * t) % S.length;
      const { x, z } = streamAt(S, s, streamCar);
      const size = Math.min(1, (S.reach - Math.hypot(x - eye.x, z - eye.z)) / STREAM_GROW);
      if (size <= 0) continue;
      let w = h(2) * total, kind = STREAM_KINDS[0][0];
      for (const [id, k] of STREAM_KINDS) if ((w -= k) < 0) { kind = id; break; }
      const tints = HOVER_KINDS.find((o) => o.id === kind)!.colors;
      streamCar.key = -1 - (S.id * 1000 + i); streamCar.id = kind; streamCar.size = size; streamCar.y = S.y + 1.2 * (h(3) - 0.5); streamCar.v = S.v; streamCar.seed = 40 * h(4); streamCar.color = tints[Math.floor(h(5) * tints.length)];
      put(streamCar);
    }
  }
}
