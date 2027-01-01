// Where the driver can walk up a wall in Otherwise with the hand truck (surreal-stops.ts "wall"): a front that one building draws, nearly flat and tall
// enough for the door up there and the house round it, with nothing on it or on the fronts beside it to hide the climb from the stop's camera. It
// runs the city's builder, so the scene passes it to the journey as a probe (cityprobes.ts DriverProbes climb).
import type { CityPlan } from "../cityplan.ts";
import type { Building } from "../streetbuild.ts";
import { seedOf } from "../contents.ts";
import { Batch } from "../geom.ts";
import { mulberry32 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { OW_KIND, owTracks } from "../kit/surreal.ts";
import { drawDesign } from "../streetbuild.ts";
import { WALL_EYE } from "./surreal-stops.ts";

const CLIMB_WIDE = 0.75, CLIMB_HOUSE = 1.45;            // m: half the width of the path up the wall, and of the house at its top
const CLIMB_FROM = 3.8, CLIMB_TOP = 7.6;                // m: the heights between which the house stands
const CLIMB_FLAT = 0.4;                                 // m: how uneven the wall may be under them
const CLIMB_STEP = 0.35, CLIMB_BODY = 0.9;              // m: how far apart the wall is felt, and how far out from it the driver's middle is
// A building's triangles, three corners each: along the front, up, and in from the pavement. `swept` is the room that each of its moving parts takes up as it goes through its loop, in the same three.
type ClimbRoom = { a0: number; a1: number; y0: number; y1: number; n0: number };
type ClimbFront = { a0: number; a1: number; tris: Float64Array; swept: ClimbRoom[] };
const CLIMB_FRONTS = new WeakMap<object, ClimbFront>();
function climbFront(r: Building): ClimbFront {
  let F = CLIMB_FRONTS.get(r); if (F) return F;
  const s = new Batch(), b: Building = { ...r, shop: r.shop ?? 0, done: r.done ?? [] }; drawDesign(b, new Batch(), s, mulberry32(seedOf(r as never)));
  const parts = s.takeMoving().filter((p) => p.kind === OW_KIND), P = s.view().pos, N = s.mark() * 3, [ox, oz] = frontPt(b.side, 0, 0), [ax, az] = frontPt(b.side, 1, 0), [nx, nz] = frontPt(b.side, 0, 1), tris = new Float64Array(N);
  const along = (x: number, z: number) => (x - ox) * (ax - ox) + (z - oz) * (az - oz), inward = (x: number, z: number) => (x - ox) * (nx - ox) + (z - oz) * (nz - oz);
  for (let i = 0; i < N; i += 3) { tris[i] = along(P[i], P[i + 2]); tris[i + 1] = P[i + 1]; tris[i + 2] = inward(P[i], P[i + 2]); }
  // (Each part's own box, put into every fourth frame of its track as surreal-moving.ts puts the part.)
  const T = owTracks(), swept = parts.map((p): ClimbRoom => {
    const t = T[Math.floor(p.amount / 16)], from = (p.amount % 16) * t.frames, [dx, , dz] = p.dir, wide = Math.hypot(dx, dz), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], R: ClimbRoom = { a0: Infinity, a1: -Infinity, y0: Infinity, y1: -Infinity, n0: Infinity };
    for (let i = 9; i < p.pos.length; i += 3) { const x = p.pos[i] - p.at[0], z = p.pos[i + 2] - p.at[2]; [(dx * x + dz * z) / (wide * wide), p.pos[i + 1] - p.at[1], (dx * z - dz * x) / wide].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); }
    for (let f = 0; f < t.frames; f += 4) for (let c = 0; c < 8; c++) {
      const D = t.data, d = (from + f) * 12, q = [0, 1, 2].map((k) => (c >> k & 1 ? hi : lo)[k]), [x, y, z] = [0, 4, 8].map((k) => D[d + k] * q[0] + D[d + k + 1] * q[1] + D[d + k + 2] * q[2] + D[d + k + 3]);
      const X = p.at[0] + dx * x - dz / wide * z, Z = p.at[2] + dz * x + dx / wide * z, a = along(X, Z);
      R.a0 = Math.min(R.a0, a); R.a1 = Math.max(R.a1, a); R.y0 = Math.min(R.y0, p.at[1] + y); R.y1 = Math.max(R.y1, p.at[1] + y); R.n0 = Math.min(R.n0, inward(X, Z));
    }
    return R;
  });
  CLIMB_FRONTS.set(r, F = { a0: b.a0, a1: b.a1, tris, swept }); return F;
}
// How far in from the pavement a level look straight at the fronts meets them, at `a` along and `y` up: Infinity where it meets none.
function climbDepth(fronts: readonly ClimbFront[], a: number, y: number): number {
  let best = Infinity;
  for (const { tris: T } of fronts) for (let i = 0; i < T.length; i += 9) {
    const a0 = T[i], y0 = T[i + 1], a1 = T[i + 3], y1 = T[i + 4], a2 = T[i + 6], y2 = T[i + 7];
    if ((a0 < a && a1 < a && a2 < a) || (a0 > a && a1 > a && a2 > a) || (y0 < y && y1 < y && y2 < y) || (y0 > y && y1 > y && y2 > y)) continue;
    const den = (y1 - y2) * (a0 - a2) + (a2 - a1) * (y0 - y2); if (Math.abs(den) < 1e-9) continue;
    const k = ((y1 - y2) * (a - a2) + (a2 - a1) * (y - y2)) / den, l = ((y2 - y0) * (a - a2) + (a0 - a2) * (y - y2)) / den, m = 1 - k - l;
    if (Math.min(k, l, m) >= 0) best = Math.min(best, k * T[i + 2] + l * T[i + 5] + m * T[i + 8]);
  }
  return best;
}
// How far in from the pavement's back the wall stands at `a` along side `side` of a block, taken at what stands out of it the most, or null where it is no wall to walk up.
export function climbWall(plan: CityPlan, bx: number, bz: number, side: number, a: number): number | null {
  const blk = plan.blockOf(bx, bz), rows = blk && plan.contents?.blocks.get(blk.id); if (!rows) return null;
  const near = (rows as unknown as (Building & { k: string })[]).filter((r) => r.k === "bldg" && r.side === side && r.a1 > a - WALL_EYE.back && r.a0 < a + CLIMB_HOUSE);
  if (!near.some((r) => r.a0 <= a - CLIMB_HOUSE && r.a1 >= a + CLIMB_HOUSE)) return null;
  const fronts = near.map(climbFront); let least = Infinity, most = -Infinity;
  for (let y = 0.4; y < CLIMB_TOP; y += CLIMB_STEP) {
    const half = y < CLIMB_FROM ? CLIMB_WIDE : CLIMB_HOUSE;
    for (let u = -half; u <= half + 0.01; u += half / 3) { const n = climbDepth(fronts, a + u, y); least = Math.min(least, n); most = Math.max(most, n); if (most - least > CLIMB_FLAT) return null; }
  }
  // (Nor may anything that moves come out of the wall there, or between it and the camera.)
  if (fronts.some((f) => f.swept.some((q) => q.a1 > a - WALL_EYE.back && q.a0 < a + CLIMB_HOUSE && q.y0 < CLIMB_TOP && q.n0 < least + CLIMB_FLAT))) return null;
  // (From the camera to the driver at each height, nothing on a front may come between.)
  for (let y = 0.8; y < CLIMB_FROM + 0.6; y += CLIMB_STEP) for (let k = 0.05; k < 0.95; k += 0.06) {
    const n = least - (WALL_EYE.out + (CLIMB_BODY - WALL_EYE.out) * k);
    if (climbDepth(fronts, a - WALL_EYE.back * (1 - k), WALL_EYE.up + (y - WALL_EYE.up) * k) < n) return null;
  }
  return least;
}
