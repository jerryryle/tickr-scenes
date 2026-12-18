// The moments and the counts of make glance (tools/glance.ts), inside its test render: `glance=<n>`
// in a run spec shows n moments spread over the first visit, each held GLANCE_HOLD s, and logs a
// GLANCE line for each with what was drawn and what of the city's own was in view.
import * as THREE from "three@0.187.0";
import { OWN_CITIES } from "../../src/citylooks.ts";
import { OCCLUSION } from "../../src/occlusion.ts";
import type { SceneParts } from "../../src/parts.ts";
import { newJourney } from "../../src/simrun.ts";
import type { RunSetup } from "../../src/simrun.ts";
import { hash2 } from "../../src/rng.ts";

export const GLANCE_HOLD = 0.25;   // s of the render to a moment
const GLANCE_NEAR = 60;            // m: near the camera
const GLANCE_VIEW = 130;           // m: as far as a thing on the ground counts as seen

// n journey times of visit 0 while the truck is in town, one at random in each n-th of them, as the
// visit plays with this setup.
export function glanceMoments(setup: RunSetup, n: number): number[] {
  const { journey: j } = newJourney(setup, 0), town: number[] = [];
  for (let i = 0; i < 20000 && j.st.city === 0; i++) { j.step(); if (i % 10 === 9 && j.st.mode !== "country" && j.st.mode !== "inbound") town.push((i + 1) / 10); }
  return Array.from({ length: n }, (_, k) => town[Math.floor((k + hash2(setup.cfg.seed, k, 0, 0x61a)) / n * town.length)]);
}

export class GlanceLog {
  private last = -1;
  private readonly f = new THREE.Frustum(); private readonly m = new THREE.Matrix4(); private readonly a = new THREE.Vector3(); private readonly s = new THREE.Sphere();
  constructor(private readonly at: number[], private readonly log: (line: string) => void) {}
  time = (t: number) => this.at[Math.min(this.at.length - 1, Math.floor(t / GLANCE_HOLD + 1e-6))];
  frame(S: SceneParts, t: number) {
    const i = this.at.indexOf(t);
    if (i === this.last) return;
    this.last = i;
    const { engine, journey, director } = S, cam = engine.camera, eye = cam.position, ri = engine.renderer.info.render, plan = journey.plan, pre = OWN_CITIES[plan.style.city ?? ""]?.prefix;
    this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const view: Record<string, number> = {}, near: Record<string, number> = {};
    const seen = (k: string, x: number, y: number, z: number, r: number, far: number) => {
      const d = Math.hypot(x - eye.x, z - eye.z);
      if (d - r < GLANCE_NEAR) near[k] = (near[k] ?? 0) + 1;
      if (d > far || !this.f.intersectsSphere(this.s.set(this.a.set(x, y, z), Math.min(r, 2)))) return;
      if (OCCLUSION.blocked(eye, this.a, [], 4 + r) < 0.5) view[k] = (view[k] ?? 0) + 1;
    };
    if (plan.contents && pre) for (const l of [...plan.contents.blocks.values(), ...plan.contents.tiles.values()]) for (const r of l) {
      if (!r.at || !r.k.startsWith(pre) || !/^[A-Z]/.test(r.k.slice(pre.length))) continue;
      // (A recipe is seen if a point of its frame's column is: at 2 m or, over a roof, at its top.)
      const [x, z] = r.at, g = plan.ground.at(x, z), top = Math.max(2, OCCLUSION.heightAt(x, z) - g), was = view[r.k] ?? 0;
      seen(r.k, x, g + 2, z, 2, GLANCE_VIEW);
      if ((view[r.k] ?? 0) === was && top > 5) { near[r.k] = (near[r.k] ?? 1) - 1; seen(r.k, x, g + top, z, 2, GLANCE_VIEW); }
    }
    S.cityMovers.drawn(eye, (k, x, y, z, r, far) => seen(k, x, y, z, r, far));
    for (const k in near) if (!near[k]) delete near[k];
    this.log("GLANCE " + JSON.stringify({ i, t, mode: journey.st.mode, shot: director.interior ? "cab" : `${director.beat}/${director.variant}`, calls: ri.calls, tris: ri.triangles, view, near }));
  }
}
