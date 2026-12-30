// The helpers of the surreal town's two stops (svtksun.ts, svstops.ts): the driver's walk along a way, their stance in a frame, and the cast of
// the stop on the plain. They pose the scene's own driver (character.ts, crew.ts), since the crew's planner has streets of its own to walk.
// Every pose is a function of the stop's time.
import * as THREE from "three@0.187.0";
import { Crew } from "../../src/crew.ts";
import { restPose } from "../../src/character.ts";
import type { BodyPose, Character } from "../../src/character.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import type { ViewCtx } from "./subject.ts";

export type SvtkV3 = THREE.Vector3;
export const svtkV = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const svtkEase = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);
export const svtkLerp = THREE.MathUtils.lerp;
// How far along a walk of `len` m that lasts `T` s the walker is at `t`: an even pace, eased over the first
// `e0` and the last `e1` seconds (0: already walking, or walking on).
export function svtkWalked(t: number, len: number, T: number, e0: number, e1: number): number {
  const v = len / (T - e0 / 2 - e1 / 2), q = THREE.MathUtils.clamp(t, 0, T);
  if (q < e0) return v * q * q / (2 * e0);
  if (q > T - e1) return len - v * (T - q) * (T - q) / (2 * e1);
  return v * (q - e0 / 2);
}

// ---- a stop --------------------------------------------------------------------------------------
// The cast of a stop: the driver and the hand truck as the scene's Crew builds them, and a box truck at
// the origin (its rear axle there, its nose to +x). `added` holds what a normal stop has not got, for the
// count of triangles and draw calls the clip logs.
export interface SvtkStop { root: THREE.Group; added: THREE.Group; mat: THREE.MeshLambertMaterial; driver: Character; handTruck: THREE.Group; truck: Truck; kit: TruckKit; pose: BodyPose; shade(i: number, at: SvtkV3, up: SvtkV3, r: number, k: number): void; begin(t: number): void }
export function svtkStop(ctx: ViewCtx, countAt = 1): SvtkStop {
  const root = new THREE.Group(), added = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  root.add(added);
  const crew = new Crew(root as unknown as THREE.Scene, mat), kit = new TruckKit(), truck = new Truck(kit, "box16", null);
  root.add(truck.root); truck.follow(0, 0, 0, 0, 0);
  // Soft round shadows on whatever surface the driver and the load stand on.
  const blob = new THREE.CircleGeometry(1, 16); const shades = [0, 1].map(() => { const m = new THREE.Mesh(blob, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })); root.add(m); m.visible = false; return m; });
  let painted = false, logged = false;
  return {
    root, added, mat, driver: crew.driver, handTruck: (crew as unknown as { tools: { handTruck: THREE.Group } }).tools.handTruck, truck, kit, pose: restPose(),
    shade(i, at, up, r, k) { const m = shades[i]; m.visible = k > 0.01; m.position.copy(at).addScaledVector(up, 0.012); m.quaternion.setFromUnitVectors(svtkV(0, 0, 1), up); m.scale.setScalar(r); (m.material as THREE.MeshBasicMaterial).opacity = 0.3 * k; },
    begin(t) {
      if (!painted) { painted = true; kit.paintLiveries(); }   // (once the board's canvas class is known: tools/view.ts)
      const sun = ctx.scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight); sun?.position.set(-45, 60, -40);   // (on the house fronts)
      truck.update(0, t);
      if (t > countAt && !logged) {
        // (The last frame drawn, and what this delivery adds to a stop.)
        logged = true; let tris = 0, calls = 0;
        added.traverseVisible((o) => { const g = (o as THREE.Mesh).geometry; if (g) { calls++; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
        const i = ctx.renderer.info; console.log(`svtk: the frame has ${i.render.triangles} triangles, ${i.render.calls} draw calls and ${i.programs?.length} programs; this delivery adds ${tris} triangles in ${calls} meshes`);
      }
    },
  };
}

// ---- walking on any surface ----------------------------------------------------------------------
// The driver stood in a frame: feet at `at`, facing `F`, their head towards `U`.
const svtkM = new THREE.Matrix4();
export function svtkPlace(o: THREE.Object3D, at: SvtkV3, F: SvtkV3, U: SvtkV3) {
  o.position.copy(at); o.quaternion.setFromRotationMatrix(svtkM.makeBasis(F, U, svtkV().crossVectors(F, U)));
}
// A walk along a way: a cycle of two steps covers SVTK_STRIDE m, and each foot stands still on its own
// print for SVTK_STAND of it and swings to the next. `print(a, side)` is the point of the surface a print
// at `a` m along stands on. `still` (0..1) brings the feet in under the body at `a`, to stand.
const SVTK_STRIDE = 1.3, SVTK_STAND = 0.58;
export function svtkFeet(ch: Character, P: BodyPose, a: number, U: SvtkV3, print: (a: number, side: number) => SvtkV3, still = 0) {
  [["L", 0, -0.1], ["R", 0.5, 0.1]].forEach(([side, o, lat]) => {
    const n = a / SVTK_STRIDE - (o as number), k = Math.round(n), u = n - k, h = SVTK_STAND / 2, at = (j: number) => print((j + (o as number)) * SVTK_STRIDE, lat as number);
    let foot: SvtkV3, lift = 0;
    if (Math.abs(u) <= h) foot = at(k);
    else { const v = u > 0 ? (u - h) / (1 - 2 * h) : (u + 1 - h) / (1 - 2 * h), j = u > 0 ? k : k - 1; foot = at(j).lerp(at(j + 1), v * v * (3 - 2 * v)); lift = Math.sin(Math.PI * v); }
    if (still > 0) { foot.lerp(print(a, lat as number), still); lift *= 1 - still; }
    ch.step(side as "L" | "R", foot.addScaledVector(U, 0.11 * lift), P);
  });
}
// The body over the feet as it walks: the hips lowest with the legs spread, the free arm swinging.
export function svtkBody(P: BodyPose, a: number, still = 0) {
  const s = Math.sin(a / SVTK_STRIDE * Math.PI * 2);
  Object.assign(P, restPose());
  P.drop = 0.03 + 0.045 * s * s * (1 - still); P.bend = -0.04 * (1 - still);
  P.shLP = -0.4 * s * (1 - still); P.shRP = 0.4 * s * (1 - still); P.elL = P.elR = 0.3;
}
// A way over the ground: a smooth curve through points, with the surface's height under it.
export function svtkWay(pts: [number, number][], ground: (x: number, z: number) => number) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => svtkV(x, 0, z)), false, "centripetal"); c.arcLengthDivisions = 400;
  const len = c.getLength(), P = svtkV(), T = svtkV();
  // (On past either end in a straight line, for the feet's prints.)
  const at = (a: number, lat = 0, flat = false) => {
    const u = THREE.MathUtils.clamp(a / len, 0, 1); c.getPointAt(u, P); c.getTangentAt(u, T); P.addScaledVector(T, a - u * len);
    const r = svtkV(P.x - T.z * lat, 0, P.z + T.x * lat); if (!flat) r.y = ground(r.x, r.z); return r;
  };
  return { len, at, dir: (a: number) => { c.getTangentAt(THREE.MathUtils.clamp(a / len, 0, 1), T); return T.clone(); } };
}
export const SVTK_UP = svtkV(0, 1, 0);
// The driver walking a way at `a`, the height of their feet evened out over kerbs and ramps.
export function svtkStroll(S: Pick<SvtkStop, "driver" | "pose">, way: ReturnType<typeof svtkWay>, a: number, still = 0) {
  const D = S.driver, P = S.pose, at = way.at(a); at.y = 0; for (let k = -2; k <= 2; k++) at.y += way.at(a + k * 0.12).y / 5;
  svtkBody(P, a, still); svtkPlace(D.root, at, way.dir(a), SVTK_UP); D.root.visible = true; D.apply(P); svtkFeet(D, P, a, SVTK_UP, way.at, still); D.apply(P);
  return at;
}
// Both hands on a load's sides, `half` out from its middle at height `y` in its own frame.
