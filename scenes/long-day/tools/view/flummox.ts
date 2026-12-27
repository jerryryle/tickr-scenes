// The viewer's subject for the Flummox (src/city-whimsy/whimsy-landmark-flummox.ts), asleep on a field with two grey
// boxes 10 m tall behind it for scale.
//   make view VIDEO=1 VIEW='flummox cam=south secs=12'
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { FlummoxFx } from "../../src/city-whimsy/whimsy-landmark-flummox.ts";
import { flummoxGround } from "../../src_world/designs/themes/whimsy-landmark-flummox.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

// (The Kite Meadow's corners [x, z] in its own frame, and how far inside its edge a point lies.)
const FLV_MEADOW = [[-49, -13], [-5, -28], [13, -13], [41, -18], [42, 28], [-6, 22], [-41, 8]];
const flvInside = (x: number, z: number) => {
  let d = Infinity, inside = false;
  FLV_MEADOW.forEach(([bx, bz], i) => {
    const [ax, az] = FLV_MEADOW[(i + 6) % 7], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
    if (az > z !== bz > z && x < ax + dx * (z - az) / dz) inside = !inside;
  });
  return inside ? d : -d;
};
export const SUBJECTS_FLUMMOX: Record<string, Subject> = {
  flummox: {
    about: "the Flummox asleep in its meadow: cam=se face east south nw north above, t= the moment of its breath, ground=1 shows the circles it covers",
    make(ctx, p) {
      const root = new THREE.Group(), fx = new FlummoxFx(root, ctx.mats.solid, ctx.mats.facade()), b = new Batch(), size = new THREE.Box3(), v = new THREE.Vector3(), ground = flummoxGround();
      let out = 0, far = "";
      let near = [Infinity, 0, 0, 0];
      fx.place(0, 0);
      root.updateMatrixWorld(true);
      for (const o of fx.group.children) if (o instanceof THREE.Mesh) {
        const q = new THREE.Box3().setFromObject(o); size.union(q);
        const at = o.geometry.attributes.position; near = [Infinity, 0, 0, 0];
        for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld); const e = flvInside(v.x, v.z); if (e < near[0]) near = [e, v.x, v.y, v.z]; if (v.y < 3.5 && !ground.some((c) => Math.hypot(v.x - c.x, v.z - c.z) < c.r)) { out++; far = `${v.x.toFixed(1)}, ${v.z.toFixed(1)}`; } }
        ctx.sys.log(`flummox: ${near[0].toFixed(1)} m inside the meadow at the nearest, ${near.slice(1).map((q) => q.toFixed(1))}: piece of ${o.geometry.attributes.position.count / 3} triangles, x ${q.min.x.toFixed(1)} to ${q.max.x.toFixed(1)}, y ${q.min.y.toFixed(1)} to ${q.max.y.toFixed(1)}, z ${q.min.z.toFixed(1)} to ${q.max.z.toFixed(1)}`);
      }
      ctx.sys.log(`flummox: in all ${fx.group.children.reduce((s, o) => s + (o as THREE.Mesh).geometry.attributes.position.count / 3, 0)} triangles in ${fx.group.children.length} draws, x ${size.min.x.toFixed(1)} to ${size.max.x.toFixed(1)}, y to ${size.max.y.toFixed(1)}, z ${size.min.z.toFixed(1)} to ${size.max.z.toFixed(1)}`);
      ctx.sys.log(`flummox: ${out} low corners outside its ground circles ${far}`);
      if (num(p, "ground", 0)) for (const c of ground) b.cyl(c.x, 0.05, c.z, c.r, 0.1, 0xd83a9a, 24);
      b.box(-44, 5, -46, 12, 10, 10, 0x999999); b.box(34, 5, -44, 14, 10, 10, 0x999999);
      for (let i = 1; i < 6; i++) { const [q, m, n] = [FLV_MEADOW[0], FLV_MEADOW[i], FLV_MEADOW[i + 1]]; b.tri(q[0], 0.02, q[1], m[0], 0.02, m[1], n[0], 0.02, n[1], 0x92d85c); }   // (the whimsy's grass)
      root.add(b.build(ctx.mats.solid)!);
      return { root, focus: new THREE.Vector3(0, 6, 0), size: 45, frame: (t) => fx.update(t), views: {
        se: { eye: [54, 6, 45], at: [8, 6.5, 0], fov: 34 }, face: { eye: [47, 4, 39], at: [22, 6.5, 6], fov: 38 }, east: { eye: [66, 5, 2], at: [10, 6.5, 0], fov: 34 },
        south: { eye: [2, 6, 56], at: [0, 6.5, 0], fov: 38 }, sw: { eye: [-56, 6, 42], at: [-4, 6.5, 0], fov: 34 }, nw: { eye: [-62, 6, -40], at: [-10, 6, -2], fov: 34 }, north: { eye: [-14, 5, -52], at: [-8, 6, 0], fov: 38 },
        above: { eye: [0, 75, 60], at: [0, 0, 0], fov: 34 },
      } };
    },
  },
};
