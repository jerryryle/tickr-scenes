import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { SEA_REACH } from "./outline.ts";
import { drain } from "./slices.ts";
import type { Steps } from "./slices.ts";
import type { CityPlan } from "./cityplan.ts";
import { SEA_COLOR } from "./city.ts";
import { SEA_Y } from "./citykit.ts";
import { SEA_ALONG } from "./sealife.ts";

// The sea off a coastal or port town (outline.ts): one surface under the whole town at the
// water's level, from the shore's deepest bay out; the land and the beach lie over it. It reaches
// as far as anyone sees, out past the fog (a few hundred metres) and along the coast a good way
// past the town, by the country road's last stretch in (country.ts coastShift).
// (In 30 m tiles: the fog is by distance from each vertex (engine.ts), blended across each
// triangle, so one with corners kilometres off would be fog all over.)
// (The next city's, built ahead a few pieces at a time: prepareNextCity.)
const SEA_TILE = 30, SEA_OUT = 720;
// How far the fog lets the sea be seen off a town on it (Engine.seaFar).
export const SEA_FAR = 650;
export class TownSea {
  private mesh: THREE.Mesh | null = null;
  // (The next city's, built ahead a few pieces at a time: prepare.)
  private next: { seed: number; job: Steps<THREE.Mesh | null>; mesh?: THREE.Mesh | null } | null = null;
  constructor(private readonly world: THREE.Object3D, private readonly surface: THREE.Material) {}
  // The city's sea, in place of the last city's: taken from what prepare built ahead, or built now.
  build(plan: CityPlan) {
    if (this.mesh) { this.world.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    const ahead = this.next?.seed === plan.seed ? this.next : null;
    this.next = null;
    const m = ahead ? (ahead.mesh !== undefined ? ahead.mesh : drain(ahead.job)) : drain(seaSteps(plan, this.surface));
    if (m) { this.mesh = m; this.world.add(m); }
  }
  // One piece of the next city's sea, built ahead; true once it is all built and this call built none.
  prepare(plan: CityPlan) {
    if (this.next?.seed !== plan.seed) this.next = { seed: plan.seed, job: seaSteps(plan, this.surface) };
    if (this.next.mesh === undefined) { const r = this.next.job.next(); if (r.done) this.next.mesh = r.value; return false; }
    return true;
  }
}
function* seaSteps(plan: CityPlan, surface: THREE.Material): Steps<THREE.Mesh | null> {
  const O = plan.outline, d0 = O.shoreDeepest, deep = d0 === null ? null : d0 + SEA_REACH + 10;   // (under the land the sea reaches round: outline.ts seaward)
  if (O.sea === null || deep === null) return null;
  const s = O.sea, b = new Batch(), y = SEA_Y;
  const x0 = s === 0 ? O.X1 - deep : s === 2 ? O.X0 - SEA_OUT : O.X0 - SEA_ALONG, x1 = s === 0 ? O.X1 + SEA_OUT : s === 2 ? O.X0 + deep : O.X1 + SEA_ALONG;
  const z0 = s === 1 ? O.Z0 - SEA_OUT : s === 3 ? O.Z1 - deep : O.Z0 - SEA_ALONG, z1 = s === 1 ? O.Z0 + deep : s === 3 ? O.Z1 + SEA_OUT : O.Z1 + SEA_ALONG;
  // (Only tiles with sea in them: under the land, where the town isn't built out past the fog,
  // the sea seen on through it (sealife.ts farFog) would show inland.)
  // (On one grid, each tile once where the two regions overlap.)
  const done = new Set<string>();
  const tiles = function* (x0: number, x1: number, z0: number, z1: number): Steps<void> {
    for (let x = Math.floor(x0 / SEA_TILE) * SEA_TILE; x < x1; x += SEA_TILE) {
      yield;
      for (let z = Math.floor(z0 / SEA_TILE) * SEA_TILE; z < z1; z += SEA_TILE) {
        const xe = x + SEA_TILE, ze = z + SEA_TILE, key = `${x},${z}`;
        if (done.has(key)) continue;
        done.add(key);
        if (![[x, z], [xe, z], [x, ze], [xe, ze], [(x + xe) / 2, (z + ze) / 2]].some(([px, pz]) => O.seaward(px, pz))) continue;
        b.tri(x, y, z, xe, y, z, xe, y, ze, SEA_COLOR); b.tri(x, y, z, xe, y, ze, x, y, ze, SEA_COLOR);
      }
    }
  };
  yield* tiles(x0, x1, z0, z1);
  // (And round the shore's bend in towards the road in, outside the town: outline.ts.)
  const bend = O.bendSea(SEA_ALONG);
  if (bend) yield* tiles(...bend);
  return b.build(surface)!;
}
