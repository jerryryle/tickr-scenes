// The moments and the counts of make glance (tools/glance.ts), inside its test render: `glance=<n>`
// in a run spec shows n moments spread over the first visit, each held GLANCE_HOLD s, and logs a
// GLANCE line for each with what was drawn and how many pixels each kind of the city's own things
// covers.
//
// The pixels are an estimate. A thing is taken as the box round it: 45 points through the box are
// looked for in the frame and behind what stands in the way (occlusion.ts), and the box's square on
// the screen counts by the share of them that can be seen, times GLANCE_FILL for what a box holds of air.
import * as THREE from "three@0.187.0";
import { CITY_DRESS } from "../../src/citydress.ts";
import { isOwn } from "../../src/citylooks.ts";
import { DRAW, drawTrim, seedOf, CITY_TRIM, WALLS } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { Batch } from "../../src/geom.ts";
import type { Bounds3 } from "../../src/geom.ts";
import { OCCLUSION } from "../../src/occlusion.ts";
import type { SceneParts } from "../../src/parts.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { newJourney } from "../../src/simrun.ts";
import type { RunSetup } from "../../src/simrun.ts";

export const GLANCE_HOLD = 0.25;   // s of the render to a moment
const GLANCE_VIEW = 150, GLANCE_FILL = 0.6;   // m: past this a chunk is lost in the haze; and as above

// n journey times of visit 0 while the truck is in town, one at random in each n-th of them, as the
// visit plays with this setup.
export function glanceMoments(setup: RunSetup, n: number): number[] {
  const { journey: j } = newJourney(setup, 0), town: number[] = [];
  for (let i = 0; i < 20000 && j.st.city === 0; i++) { j.step(); if (i % 10 === 9 && j.st.mode !== "country" && j.st.mode !== "inbound") town.push((i + 1) / 10); }
  return Array.from({ length: n }, (_, k) => town[Math.floor((k + hash2(setup.cfg.seed, k, 0, 0x61a)) / n * town.length)]);
}

export class GlanceLog {
  private last = -1; private shown = -1;
  private readonly view = new THREE.Matrix4(); private readonly m = new THREE.Matrix4(); private readonly v = new THREE.Vector3(); private readonly a = new THREE.Vector3();
  private readonly boxes = new Map<Recipe, Bounds3 | null>();
  constructor(private readonly at: number[], private readonly log: (line: string) => void) {}
  time = (t: number) => this.at[Math.min(this.at.length - 1, Math.floor(t / GLANCE_HOLD + 1e-6))];
  // The box round what the city draws at a recipe, in the recipe's frame: all of its own one, or its
  // trim on a stock one. (The chunk's cap on trim is not looked at, so a full chunk's counts too.)
  private boxOf(r: Recipe, own: boolean, city: string): Bounds3 | null {
    let b = this.boxes.get(r);
    if (b === undefined) {
      const g = new Batch(), s = new Batch();
      WALLS.at = null;
      DRAW[r.k](r, g, s, mulberry32(seedOf(r)));
      if (own) b = s.boundsFrom(0) ?? g.boundsFrom(0);
      else { const n0 = s.mark(); CITY_TRIM.used = 0; drawTrim(CITY_DRESS[city].trim![r.k], r, g, s, 0); b = s.boundsFrom(n0); }
      this.boxes.set(r, b);
    }
    return b;
  }
  // The pixels a box covers from the camera: `b` in the frame at (x, y, z) turned by rot.
  private pixels(eye: THREE.Vector3, b: Bounds3, x: number, y: number, z: number, rot: number, w: number, h: number, far: number): number {
    const c = Math.cos(rot), sn = Math.sin(rot), mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, cx = x + c * mx + sn * mz, cz = z - sn * mx + c * mz, r = Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2;
    if (Math.hypot(cx - eye.x, cz - eye.z) - r > far) return 0;
    let n = 0, x0 = 1, x1 = -1, y0 = 1, y1 = -1;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
      const u = b.x0 + (b.x1 - b.x0) * i / 4, t = b.z0 + (b.z1 - b.z0) * k / 2;
      this.a.set(x + c * u + sn * t, y + b.y0 + (b.y1 - b.y0) * j / 2, z - sn * u + c * t);
      if (this.v.copy(this.a).applyMatrix4(this.view).z > -0.5) continue;
      const p = this.v.copy(this.a).applyMatrix4(this.m);
      x0 = Math.min(x0, Math.max(-1, p.x)); x1 = Math.max(x1, Math.min(1, p.x)); y0 = Math.min(y0, Math.max(-1, p.y)); y1 = Math.max(y1, Math.min(1, p.y));
      if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && OCCLUSION.blocked(eye, this.a, [], Math.min(8, 2 + 2 * r)) < 0.3) n++;
    }
    return x1 > x0 && y1 > y0 ? (x1 - x0) / 2 * w * (y1 - y0) / 2 * h * (n / 45) * GLANCE_FILL : 0;
  }
  frame(S: SceneParts, t: number) {
    const i = this.at.indexOf(t);
    if (i === this.last) return;
    // (A moment is counted on its second frame. The first draws what is drawn once for the GPU's sake:
    // the warm-up's specks, and one chunk behind the buildings (chunkcull.ts), which playing on to the
    // moment without a frame drawn has left unsent.)
    if (i !== this.shown) { this.shown = i; for (const c of S.streamer.chunks.values()) c.obj.userData.sent = true; return; }
    this.last = i;
    const { engine, journey, director } = S, cam = engine.camera, eye = cam.position, { calls, triangles: tris } = engine.renderer.info.render, plan = journey.plan, city = plan.style.city ?? "";
    this.view.copy(cam.matrixWorldInverse); this.m.multiplyMatrices(cam.projectionMatrix, this.view);
    const px: Record<string, number> = {}, w = engine.sys.width, h = engine.sys.height;
    // (Each kind by its largest single piece: many too small to read do not add up to one.)
    const see = (k: string, n: number) => { if (n > 20 && n > (px[k] ?? 0)) px[k] = Math.round(n); };
    const D = CITY_DRESS[city], trim = D?.trim ?? {};
    if (plan.contents && city && !director.interior) for (const [key, l] of [...[...plan.contents.blocks.values()].map((l) => ["", l] as const), ...plan.contents.tiles]) for (const r of l) {
      const own = isOwn(plan.style, r.k), lamp = r.k === "lamp" && !!D?.lamp;
      // (A stock piece of a tile may have no frame of its own: it is in its tile's.)
      const at = r.at ?? (key ? [...key.split(",").map((v) => Number(v) * BLOCK), 0] : null);
      if (!at || (!own && !lamp && !trim[r.k]) || Math.hypot(at[0] - eye.x, at[1] - eye.z) > GLANCE_VIEW + 90) continue;
      const b = this.boxOf(r, own || lamp, city);
      if (b) see(own || lamp ? r.k : `${r.k} trim`, this.pixels(eye, b, at[0], plan.ground.at(at[0], at[1]), at[1], at[2], w, h, GLANCE_VIEW));
    }
    if (!director.interior) S.cityMovers.drawn(eye, (k, x, y, z, r, far) => see(k, this.pixels(eye, { x0: -r * 0.7, x1: r * 0.7, y0: -r * 0.7, y1: r * 0.7, z0: -r * 0.7, z1: r * 0.7 }, x, y, z, 0, w, h, far)));
    this.log("GLANCE " + JSON.stringify({ i, t, mode: journey.st.mode, shot: director.interior ? "cab" : `${director.beat}/${director.variant}`, calls, tris, px }));
  }
}
