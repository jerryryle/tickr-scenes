// The arch: a gatehouse that looks far off is as small as it looks. The truck drives out of it as small as the gate is, goes in and out among the people of a busy street, and turns
// through a little arch in the foot of a house into a street of its own size. marvel-arch-way.ts explains how, marvel-arch-set.ts draws what stands still and marvel-arch-folk.ts what moves.
import * as THREE from "three@0.187.0";
import type { ArchKey } from "./marvel-arch-way.ts";
import type { MarvelLook, MarvelMaker } from "./marvel-show.ts";
import { CS, CT, setCityStyle } from "../palette.ts";
import { STYLES } from "../styles.ts";
import { archLife } from "./marvel-arch-folk.ts";
import { ARCH_CAST, ARCH_CORNERS, ARCH_GRASS, ARCH_SHADE, archAfter, archHouse, archLittle, archShadow, archTown } from "./marvel-arch-set.ts";
import { ARCH_AX, ARCH_BEND, ARCH_DOOR, ARCH_EX, ARCH_EYE_Y, ARCH_EYE_Z, ARCH_FROM, ARCH_FRONT, ARCH_LAST, ARCH_OVER, ARCH_S, ARCH_STREET, ARCH_TS, ARCH_WAY, ARCH_X, MARVEL_ARCH_WAY, archAt, archClamp, archEase, archMix, archPlace, archS, archThrough, archTo, archWayY } from "./marvel-arch-way.ts";

// ---- The take ----
// The way in, round the bend to the gate, and past the truck.
const ARCH_KEYS: ArchKey[] = [[-2, -34, 12.6, 24.6, 0, 0, 17, 49], [0, -18.5, 11.2, 23.2, 15, 0, 12.5, 48], [2.6, -14.5, 9.6, 17, 19, 0, 6.6, 47], [5.4, -11, 5, 7, 16, 0, 2.2, 46], [7.4, -6, 1.15, 1.1, 5, 0.95, 0.1, 41], [ARCH_TS, ARCH_EX, ARCH_EYE_Y, ARCH_EYE_Z, 3, 0.8, 0, 40], [9.5, -3.2, 0.72, 1, 3, 0.6, 0, 43], [10.3, -1.9, 0.9, 1.9, 3, 0.75, 0, 54], [11.1, -1, 1.15, 1.6, 3, 0.8, 0, 60], [12.5, -0.5, 1.2, 0.3, 3, 0.5, 0, 60]];
// The camera behind the truck: at the place along the truck's way where the camera is, how high it is and how far to the left of the way, how far behind the truck's rear axle, the height it looks at 2.4 m ahead of the axle, and the lens.
const ARCH_RIDE: ArchKey[] = (() => { const x = archS, A = ARCH_DOOR; return ([[x(3), 1.2, 0.5, 1.6, 0.75, 59], [x(-0.6), 1.2, 0.25, 2, 0.7, 59], [x(-2.4), 0.7, 0.1, 2.1, 0.6, 58], [x(-4.4), 0.45, 0.1, 2.1, 0.55, 58], [x(-6.8), 0.42, 0.3, 2.3, 0.55, 58], [x(-8.6), 0.48, 0.9, 2.6, 0.6, 60], [x(-11.4), 0.5, 1.05, 2.6, 0.6, 62], [x(-13.4), 0.42, 0.3, 2.1, 0.55, 60], [x(-16), 0.42, 0, 1.85, 0.55, 60], [x(-18), 1.1, 0, 2.1, 0.6, 60], [x(-20), 1.15, 0, 2.1, 0.6, 60], [x(-22), 0.45, 0, 1.8, 0.6, 60], [x(-27.5), 0.42, 0, 1.8, 0.6, 60], [x(-30), 0.42, 0, 2.5, 0.6, 60], [x(-32.8), 0.42, 0, 2.6, 0.6, 60], [x(-35), 0.42, 0, 2.2, 0.58, 58], [x(-36.8), 0.43, 0, 2.1, 0.58, 57], [x(-38.4), 0.42, -0.2, 1.85, 0.55, 58], [x(-39.6), 0.42, 0, 2.1, 0.55, 57], [x(-41.8), 0.42, 0, 2.2, 0.55, 57], [x(-43.6), 0.42, 0, 2.3, 0.55, 57], [x(-46), 0.42, 0, 2.1, 0.58, 58], [x(-47.9), 0.45, 0, 1.95, 0.62, 60], [ARCH_BEND + 0.8, 0.45, 0.05, 2.1, 0.58, 58], [ARCH_BEND + 3, 0.45, 0.1, 2.2, 0.58, 57], [ARCH_BEND + 5, 0.9, 0.1, 2.3, 0.55, 56], [A - 4.4, 0.95, 0, 2.3, 0.55, 54], [A - 2.4, 0.55, 0, 2, 0.5, 52], [A - 0.6, 0.55, 0, 1.9, 0.45, 48], [A + 1.2, 0.55, 0, 1.9, 0.42, 47], [A + 2.6, 1.4, 0, 2.7, 0.35, 48], [A + 4.4, 1.85, 0, 3.4, 0.3, 49], [A + 12, 1.9, 0, 3.6, 0.3, 49]] as const).map(([d, y, l, b, a, f]): ArchKey => [d, y, l, b, a, f, 0, 0]); })();
const ARCH_BEHIND = [10.8, 2];   // s: when the camera begins to follow the small truck, and for how long it goes over to that
// Puts the camera's place and the point it looks at at time t into `eye` and `aim`, and gives its lens.
const archEyeTmp = new THREE.Vector3(), archAimTmp = new THREE.Vector3();
export function archShoot(t: number, eye: THREE.Vector3, aim: THREE.Vector3): number {
  let fov: number;
  const A = archThrough(ARCH_KEYS, t), d = archAt(t), [mx, mz] = ARCH_WAY.at(d + 0.35), q = archEase((t - 8.7) / 1.5);
  eye.set(A[0], A[1], A[2]); aim.set(archMix(A[3], mx, q), archMix(A[4], 0.62, q), archMix(A[5], mz, q)); fov = A[6];
  const w = archEase((t - ARCH_BEHIND[0]) / ARCH_BEHIND[1]); if (w > 0) {
    // (How far the camera is behind the truck depends on where the camera is, so the two are found together.)
    let e = d - 1.9; for (let i = 0; i < 12; i++) e = d - archThrough(ARCH_RIDE, e)[2]; const K = archThrough(ARCH_RIDE, e), [x, z] = ARCH_WAY.at(e), [u, v] = ARCH_WAY.at(e + 0.3), l = Math.hypot(u - x, v - z), nx = (v - z) / l, nz = -(u - x) / l, [ax, az] = ARCH_WAY.at(d + 2.4), y = archWayY(x, z);
    eye.lerp(archEyeTmp.set(x + nx * K[1], y + K[0], z + nz * K[1]), w); aim.lerp(archAimTmp.set(ax, y + K[3], az), w); fov = archMix(fov, K[4], w);
  }
  return fov;
}

// ---- The show ----
// The gatehouse, its street and the houses are drawn as the Victorian city's are, whatever style the town is being built in meanwhile.
function* archStyled<T>(parts: Generator<void, T, void>): Generator<void, T, void> {
  for (;;) { const [style, build] = [CS, CT]; setCityStyle(STYLES.victorian, null); const r = parts.next(); if (style) setCityStyle(style, build); if (r.done) return r.value; yield; }
}
const ARCH_AFTER = ARCH_X + 60;                              // m along the marvel: from where the town behind the little arch is drawn. Nearer than that its ground would lie over the busy street, which is lower
const archOpen = (a: number) => archAt(a) > ARCH_BEND - 8;   // whether the street behind the little arch can be seen through it
const ARCH_HID = (() => { const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let a = ARCH_TS; while (archShoot(a, eye, aim), eye.z > -ARCH_FRONT - 0.6) a += 0.05; return a; })();   // when the camera is in the passage, and sees neither the busy street nor the ground beside the next one
const archSmall = (a: number) => a >= ARCH_TS - 1e-6;
export const marvelArch: MarvelMaker = function* (mats) {
  const root = new THREE.Group(), set = new THREE.Group(), big = new THREE.Group(); root.add(set); set.add(big);
  const town = yield* archStyled(archTown(mats)), little = yield* archStyled((function* () { return archLittle(mats); })()); yield;
  const house = archHouse(mats, town.setts), life = archLife(mats); yield;
  const after = yield* archStyled(archAfter(mats, town)), dark = archShadow(ARCH_CORNERS), ink = ARCH_SHADE.clone(); dark.mesh.material = ink;
  big.add(town.root, little, life.root); set.add(house); root.add(after, dark.mesh);
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), at = new THREE.Vector3(), white = new THREE.Color(0xdfe6ec), pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, rolled: 0, speed: 0 };
  // The set where it stands at its clock `a` (marvel-arch-way.ts archTo).
  const place = (a: number) => { const small = archSmall(a); archTo(small, 0, 0, 0, set.position); set.rotation.y = small ? -Math.PI / 2 : 0; set.scale.setScalar(small ? 1 / ARCH_S : 1); set.updateMatrix(); set.updateWorldMatrix(true, false); };
  const out = (a: number) => archEase((archAt(a) - ARCH_DOOR) / (ARCH_LAST - ARCH_DOOR));   // how far the truck is through the passage, in whose shade it goes from the set's light to the town's
  return {
    way: MARVEL_ARCH_WAY, root,
    frame(t, truck, from, sky) {
      const a = t + ARCH_FROM, dull = Math.max(sky.wet, sky.snow); place(a);
      eye.copy(from).applyMatrix4(at4.copy(set.matrix).invert());
      const inside = !archSmall(a) || eye.z > ARCH_STREET - 0.05; set.visible = inside && t <= MARVEL_ARCH_WAY.secs; big.visible = !archSmall(a) || eye.z > -ARCH_FRONT; if (set.visible && big.visible) life.frame(a, eye);
      town.back.visible = a < 12; town.across.visible = t >= 0;   // (where the town still stands before that)
      after.visible = archSmall(a) && archOpen(a);
      ARCH_SHADE.opacity = archMix(0.38, 0.12, sky.night) * (1 - 0.7 * dull); ink.opacity = ARCH_SHADE.opacity * archEase((t - 0.5) / 2.5) * (1 - out(a)); dark.mesh.visible = ink.opacity > 0.002;
      if (dark.mesh.visible) { dark.turn(truck.yaw + (archSmall(a) ? Math.PI / 2 : 0)); dark.mesh.position.set(truck.x, truck.y, truck.z); dark.mesh.rotation.set(truck.roll, truck.yaw, truck.pitch, "YZX"); }
      town.grass.color.setHex(ARCH_GRASS).lerp(white, sky.snow);
    },
    // The town's level ground would lie over the hollow, so the town is hidden as soon as the set fills the picture, which it does from the start. The street behind the little arch
    // is in the quarter that the marvel leads to, so the town is that one from when it can be seen.
    town: (t) => { const a = t + ARCH_FROM, past = archOpen(a); return a < ARCH_HID ? { shown: past, past, from: ARCH_AFTER } : { shown: true, past: true }; },
    camera(t, look) {
      const a = t + ARCH_FROM, small = archSmall(a), big1 = small ? 1 / ARCH_S : 1, w = archEase((a + 3.2) / 2.2) * (1 - archEase((a - ARCH_OVER - 1.2) / 3.4));
      look.fov = archShoot(a, eye, aim); look.fog = small ? archMix(1, ARCH_S, archEase((-ARCH_FRONT + 1.6 - eye.z) / 3)) / ARCH_S : 1;
      archTo(small, eye.x, eye.y, eye.z, look.eye); archTo(small, aim.x, aim.y, aim.z, look.aim); look.near = archMix(0.3, 0.05, archEase((a - 6) / 1.5)) * big1;
      // (It stays as far from the truck as it was in the street, though the truck slows down once it is out.)
      if (a > ARCH_OVER) { const P = archPlace(archAt(a)); archTo(true, P.x, P.y, P.z, at); MARVEL_ARCH_WAY.pose(Math.min(t, MARVEL_ARCH_WAY.secs), pose); for (const v of [look.eye, look.aim]) { v.x += pose.x - at.x; v.z += pose.z - at.z; } }
      archSun(small, archEase((a + 3.2) / 2.2) * (1 - out(a)), look);
      return w;
    },
    dispose() {
      const own = new Set<THREE.Material>([ink]);
      root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; if (o instanceof THREE.BatchedMesh) o.dispose(); else o.geometry.dispose(); const m = o.material as THREE.Material; if (m !== mats.solid && m !== mats.facade && m !== ARCH_SHADE) own.add(m); });
      for (const m of own) { (m as THREE.MeshLambertMaterial).map?.dispose(); m.dispose(); }
    },
  };
};
const at4 = new THREE.Matrix4();
// The set's painted shadows are for one sun, which turns with the set.
const archSun = (small: boolean, k: number, look: MarvelLook) => { const [x, z] = [-ARCH_CAST[0], -ARCH_CAST[1]]; (small ? look.sun.set(-z, 1, x) : look.sun.set(x, 1, z)).normalize().multiplyScalar(k); };
