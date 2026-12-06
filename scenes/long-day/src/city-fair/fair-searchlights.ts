// Futura's searchlights: after dark four beams sweep slowly over the sky from the corners of the
// fairground's podium roof (fair-landmark-fairground.ts). Each beam is an open cone of additive
// light, bright at its lamp and fading towards its far end, posed from the time alone, so scrubbing
// replays it. The beams show by the night's depth and the fair's reach (fair-theme.ts). The lamps
// stand in the world; the beams are drawn in the backdrop's pass (backdrop.ts), whose far plane
// reaches past the view distance, placed each frame about its camera, so a beam shows over the
// roofs from anywhere in town and the nearer buildings draw over it.
// The globe's fountains are posed here too, from the time alone: two rings of jets round the pool,
// rising and falling in turn, day and night.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import type { CityPlan } from "../cityplan.ts";
import type { DockLayout } from "../facilities.ts";
import { DOCK_PLATFORM, dockDoorH } from "../facilities.ts";
import { FAIRGROUND } from "./fair-landmark-fairground.ts";

// A beam's length and its radius at the far end (m), how bright it is at full night, and each
// beam's sweep: its speed (rad/s) and how far from upright it leans, between the two tilts.
const SL = { len: 320, far: 14, peak: 0.45, speed: [0.21, -0.17, 0.15, -0.24], tilt: [0.25, 0.6] };

export class FairSearchlights {
  private group = new THREE.Group();
  private beams: THREE.Mesh[] = [];
  private bases: THREE.Vector3[] = [];
  private v = new THREE.Vector3();
  private mat = new THREE.MeshBasicMaterial({ color: 0xc8dcff, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  private geo: THREE.BufferGeometry;
  private jets: THREE.Mesh[] = [];

  constructor(private readonly world: THREE.Object3D, private readonly back: THREE.Object3D, private readonly solid: THREE.Material) {
    world.add(this.group);
    // (The cone stands on its lamp at the origin and points up y; its far end is dark, so under
    // additive blending the beam fades out along its length.)
    const g = new THREE.CylinderGeometry(SL.far, 0.8, SL.len, 16, 1, true);
    g.translate(0, SL.len / 2, 0);
    const pos = g.getAttribute("position"), col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) col.fill(pos.getY(i) > 1 ? 0.04 : 1, i * 3, i * 3 + 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.geo = g;
  }

  // The plan's searchlights, at the fairground's podium corners (none outside Futura).
  build(plan: CityPlan, layout: (bx: number, bz: number) => DockLayout | null) {
    for (const o of [...this.group.children]) { this.group.remove(o); (o as THREE.Mesh).geometry.dispose(); }
    for (const m of this.beams) this.back.remove(m);
    this.beams = []; this.bases = []; this.jets = [];
    const id = plan.worksBlock;
    if (id < 0 || plan.style.theme?.id !== "fair") return;
    const Bk = plan.graph.blocks[id], L = layout(Bk.kx, Bk.kz);
    if (!L || !Bk.anchor) return;
    const G = plan.graph, face = Bk.anchor.face, delta = Bk.anchor.delta, H = FAIRGROUND.hall;
    const at = (a: number, n: number) => { const p = G.facePt(face, a + delta, n); return [p.x, p.z]; };
    const y = FAIRGROUND.y0 + DOCK_PLATFORM + dockDoorH(L) + H.above + 0.6, a0 = L.a0 - H.over + 1.2, a1 = L.a1 + H.over - 1.2, n0 = L.wall + 1.2, n1 = H.back - 1.2;
    const lamps = new Batch();
    for (const [a, n] of [[a0, n0], [a1, n0], [a0, n1], [a1, n1]]) {
      const [x, z] = at(a, n);
      lamps.cyl(x, y + 0.3, z, 0.6, 0.6, 0x3a3e44, 10); lamps.cyl(x, y + 0.62, z, 0.5, 0.05, 0xfff4d8, 10);
      const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; m.visible = false;
      this.back.add(m); this.beams.push(m); this.bases.push(new THREE.Vector3(x, y + 0.65, z));
    }
    const lm = lamps.build(this.solid); if (lm) this.group.add(lm);
    // (The jets: alternate ones in each of two meshes about the pool's centre, each jet a thin plume
    // standing on the water, scaled up and down by update.)
    const Gl = FAIRGROUND.globe, [gx, gz] = at(Gl.a, Gl.n);
    for (let half = 0; half < 2; half++) {
      const b = new Batch();
      for (let k = half; k < Gl.jets; k += 2) {
        const t = k / Gl.jets * Math.PI * 2, r = Gl.pool - 1.4;
        b.cone(Math.cos(t) * r, Gl.jetH / 2, Math.sin(t) * r, 0.3, Gl.jetH, 0xeaf6fa, 6);
      }
      const m = b.build(this.solid);
      if (m) { m.position.set(gx, FAIRGROUND.y0 + 0.5, gz); this.group.add(m); this.jets.push(m); }
    }
  }

  // The beams at time t, as bright as `k` (0 to 1) makes them, about the main camera at `cam`.
  update(t: number, k: number, cam: THREE.Vector3) {
    this.jets.forEach((m, i) => { m.scale.y = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * Math.PI)); });
    const on = k > 0.02;
    this.mat.opacity = SL.peak * k;
    this.beams.forEach((m, i) => {
      m.visible = on;
      if (!on) return;
      this.world.localToWorld(this.v.copy(this.bases[i]));
      m.position.set(this.v.x - cam.x, this.v.y, this.v.z - cam.z);
      const az = i * 1.7 + t * SL.speed[i], tilt = SL.tilt[0] + (SL.tilt[1] - SL.tilt[0]) * (0.5 + 0.5 * Math.sin(t * 0.13 + i * 2.1));
      m.rotation.set(Math.sin(az) * tilt, 0, Math.cos(az) * tilt, "YXZ");
    });
  }
}
