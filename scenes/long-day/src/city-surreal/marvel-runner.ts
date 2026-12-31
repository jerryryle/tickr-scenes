// How a marvel's show (marvel-show.ts) is played in a scene: the truck put where the marvel's pose has it, and the marvel's own camera blended with
// the scene's. Both are given in the marvel's frame, whose own place in the world is `frame`.
import * as THREE from "three@0.187.0";
import type { MarvelLook, MarvelShow } from "./marvel-show.ts";
import type { MarvelPose } from "./marvels.ts";

// Puts a truck, whose rear axle is at the origin of `rig` and which faces its x, where `p` has it.
export function placeMarvelTruck(rig: THREE.Object3D, p: MarvelPose) { rig.position.set(p.x, p.y, p.z); rig.rotation.set(p.roll, p.yaw, p.pitch, "YZX"); rig.scale.setScalar(p.scale); }

const mrMix = (a: number, b: number, u: number) => a + (b - a) * u;
export class MarvelCamera {
  readonly look: MarvelLook = { eye: new THREE.Vector3(), aim: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fov: 50, near: 0.3, fog: 1 };
  weight = 0;   // how much of the picture the marvel's camera has
  fog = 1;      // how many times as far off the fog is as in the town
  private d = new THREE.Vector3(); private a = new THREE.Vector3(); private e = new THREE.Vector3(); private u = new THREE.Vector3();
  // Moves `cam`, which stands where the scene has it, to where it is `t` seconds into the show. It turns about the point that the marvel's camera looks at.
  blend(cam: THREE.PerspectiveCamera, show: MarvelShow, t: number, frame?: THREE.Matrix4) {
    const L = this.look; L.up.set(0, 1, 0); L.fov = cam.fov; L.near = cam.near; L.fog = 1;
    const w = this.weight = Math.min(1, Math.max(0, show.camera(t, L)));
    this.fog = Math.exp(mrMix(0, Math.log(L.fog), w));
    if (w <= 0) return;
    this.e.copy(L.eye); this.a.copy(L.aim); this.u.copy(L.up);
    if (frame) { this.e.applyMatrix4(frame); this.a.applyMatrix4(frame); this.u.transformDirection(frame); }
    this.d.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(cam.position.distanceTo(this.a)).add(cam.position);
    cam.position.lerp(this.e, w); this.d.lerp(this.a, w); cam.up.set(0, 1, 0).lerp(this.u, w).normalize(); cam.lookAt(this.d);
    cam.fov = mrMix(cam.fov, L.fov, w); cam.near = mrMix(cam.near, L.near, w);
  }
}
