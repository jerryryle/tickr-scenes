// The two stops of the surreal town's continuous drive (svdrive.ts): the sun on the plain (svtksun.ts), and the one ordinary delivery, in the
// houses' street. Nothing impossible happens in the delivery itself. The driver comes round from the cab, opens the shutter, carries a parcel over
// the pavement to a front door, leaves it on the step, rings and goes back.
// Both are functions of `s`, the seconds since the truck came to a stand (svroute.ts).
import * as THREE from "three@0.187.0";
import { Character, DRIVER_LOOK, restPose } from "../../src/character.ts";
import type { BodyPose } from "../../src/character.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { LAMPS_ON, NIGHT_GLOW } from "../../src/nightlight.ts";
import type { Truck } from "../../src/truck.ts";
import type { ShotSpec } from "./spec.ts";
import type { ViewCtx } from "./subject.ts";
import { SVGR_SHADE } from "./svground.ts";
import { SVRT_DELIVERY, SVRT_KERB } from "./svroute.ts";
import { SVTK_UP, svtkEase, svtkPlace, svtkStroll, svtkV, svtkWalked, svtkWay } from "./svtk.ts";
import type { SvtkV3 } from "./svtk.ts";
import { svtkSun } from "./svtksun.ts";

export interface SvspStop { root: THREE.Object3D; frame(s: number): void; camera(cam: THREE.PerspectiveCamera, s: number): void }

// The sun. It brings its own ground, sky, truck and driver, so whoever shows it hides everything else but the elephants, and it sets the scene's lights each frame.
// The night's glow is off throughout, whatever the drive has it at, since the picture was made without it.
export function svspSun(ctx: ViewCtx): SvspStop {
  const shot = { params: {} } as ShotSpec, b = svtkSun.make(ctx, shot.params);
  return { root: b.root, frame(s) { ctx.night.value = LAMPS_ON.value = NIGHT_GLOW.value = 0; b.frame!(s, shot); }, camera(cam, s) { b.camera!(cam, shot, s); } };
}

// ---- the delivery --------------------------------------------------------------------------------
// The door is the plain terrace's (svhouses.ts, block B, right): the middle of its leaf, the front edge and top of its one step, and its bell.
const SVSP_DOOR = { x: 60.2, front: 9.4, step: 9.05, top: CURB_H + 0.17 }, SVSP_BELL = [59.56, 1.5, 9.33];
// Seconds: the driver sets out from the cab at `out` and is at the tail by `tail`; the shutter goes up from `lift` to `open`; the parcel is taken at
// `take`; the walk to the door is from `go` to `door`; the parcel is on the step at `down`; the bell is rung at `ring`; the walk back is from `back`
// to `home`; the shutter comes down from `pull` to `shut`; and the driver is off to the cab at `off`. The stop
// lasts SVRT_DELIVERY.secs (svroute.ts).
const SVSP_T = { out: 0.7, tail: 2.9, lift: 3.2, open: 4.1, take: 4.75, go: 5.05, door: 8.2, down: 8.95, up: 9.3, ring: 9.75, back: 10.15, home: 13.0, pull: 13.35, shut: 14.3, off: 14.55, gone: 16.4 };
const SVSP_BOX = [0.33, 0.3, 0.42];   // m: the parcel, from front to back, its height, and across
// The camera holds from `held` to `free`, and takes `ease` seconds to come and to go.
const SVSP_CAM = { eye: [52.9, 2.5, 5.5], at: [60.2, 1.45, 6.6], fov: 36, ease: 3.6, held: 0.8, free: 16.4 };

export function svspDelivery(ctx: ViewCtx, truck: Truck): SvspStop {
  const root = new THREE.Group(), mat = ctx.mats.solid, D = new Character(mat, DRIVER_LOOK), P = restPose(), S = { driver: D, pose: P }, T = SVSP_T; root.add(D.root);
  const flat = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16).rotateX(-Math.PI / 2), SVGR_SHADE); root.add(flat);
  const parcel = new THREE.Group(), pb = new Batch(), [pl, ph, pw] = SVSP_BOX; pb.box(0, ph / 2, 0, pl, ph, pw, 0xb08c5c); pb.box(0, ph / 2, 0, pl + 0.008, ph + 0.008, 0.06, 0xd8c8a4); parcel.add(pb.build(mat)!); root.add(parcel);
  // The rest of the round's load, in the truck's own frame.
  const load = new Batch(); for (const [x, z, y, l, h, w, c] of [[0.6, -0.65, 0, 0.6, 0.5, 0.6, 0xa9855a], [0.65, -0.62, 0.5, 0.45, 0.34, 0.45, 0xb89668], [0.5, 0.7, 0, 0.7, 0.62, 0.5, 0x9c7a50], [1.5, 0, 0, 0.8, 0.9, 1.1, 0xb08c5c], [1.45, 0.05, 0.9, 0.5, 0.4, 0.6, 0xa9855a]]) load.box(x, 0.86 + y + h / 2, z, l, h, w, c);
  const bed = load.build(mat)!; truck.root.add(bed);
  const geom = truck.doorGeom()!, X = SVRT_DELIVERY.x, Z = SVRT_KERB, REAR = X + geom.x, floor = geom.floor;
  const TAIL: [number, number] = [REAR - 0.62, Z - 0.1], STAND: [number, number] = [SVSP_DOOR.x - 0.12, SVSP_DOOR.step - 0.42], CAB: [number, number] = [X + 2.3, Z - 1.68];
  const ground = (_x: number, z: number) => z > 6 ? CURB_H : 0;
  const come = svtkWay([CAB, [REAR + 0.5, Z - 1.68], [REAR - 0.55, Z - 1.3], TAIL], ground), away = svtkWay([TAIL, [REAR - 0.75, Z - 1.1], [REAR + 0.4, Z - 1.68], CAB], ground);
  const go = svtkWay([TAIL, [REAR - 0.85, Z + 0.5], [REAR - 0.75, 6.0], [SVSP_DOOR.x - 0.5, 7.5], STAND], ground), back = svtkWay([STAND, [SVSP_DOOR.x - 0.95, 7.6], [REAR - 1.0, 6.0], [REAR - 1.0, Z + 0.45], TAIL], ground);
  for (const [n, w] of [["go", go], ["back", back]] as const) { let near = 9; for (let k = 0; k * 0.65 < w.len; k++) near = Math.min(near, Math.abs(w.at(k * 0.65, k % 2 ? 0.1 : -0.1).z - 6)); ctx.sys.log(`svstops: ${n} ${w.len.toFixed(2)} m, its footprint nearest the kerb's edge ${near.toFixed(2)} m from it`); }
  const IN = svtkV(1, 0, 0), TO = svtkV(0, 0, 1);
  const turnTo = (a: SvtkV3, c: SvtkV3, k: number) => { const y0 = Math.atan2(-a.z, a.x); let d = Math.atan2(-c.z, c.x) - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); return svtkV(Math.cos(y0 + d * k), 0, -Math.sin(y0 + d * k)); };
  // The driver stood at (x, z), facing F, with the feet beside each other.
  const stand = ([x, z]: [number, number], F: SvtkV3, o: Partial<BodyPose> = {}) => {
    const at = svtkV(x, ground(x, z), z); Object.assign(P, restPose(), o); P.drop += 0.03; svtkPlace(D.root, at, F, SVTK_UP); D.apply(P);
    for (const [e, l] of [["L", -0.1], ["R", 0.1]] as const) D.step(e, at.clone().addScaledVector(svtkV(-F.z, 0, F.x), l), P); D.apply(P); return at;
  };
  // A walk along a way between two times. The first and last steps bring the feet together, and the body turns from `f0` and to `f1` in them.
  const walk = (s: number, way: ReturnType<typeof svtkWay>, a: number, b: number, e0 = 0.35, e1 = 0.4) => svtkStroll(S, way, svtkWalked(s - a, way.len, b - a, e0, e1), Math.max(e0 ? 1 - svtkEase(s, a, a + 0.3) : 0, e1 ? svtkEase(s, b - 0.35, b) : 0));
  const hands = (half: number, w: number) => { parcel.updateMatrixWorld(true); D.reach("L", parcel.localToWorld(svtkV(0, 0.1, -half)), P, w); D.reach("R", parcel.localToWorld(svtkV(0, 0.1, half)), P, w); D.apply(P); };
  const strap = (up: number, w: number) => { D.reach("L", svtkV(REAR - 0.06, Math.min(1.95, floor + 0.1 + Math.min(up * geom.open, geom.lv)), Z), P, w); D.apply(P); };
  const eye = svtkV(...(SVSP_CAM.eye as [number, number, number])), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, svtkV(...(SVSP_CAM.at as [number, number, number])), SVTK_UP));
  const bedded = svtkV(REAR + 0.24, floor + 0.01, Z - 0.1), left = svtkV(SVSP_DOOR.x - 0.12, SVSP_DOOR.top, SVSP_DOOR.step + 0.175), across = new THREE.Quaternion().setFromAxisAngle(SVTK_UP, -Math.PI / 2);
  return {
    root,
    frame(s) {
      const up = s < 9 ? svtkEase(s, T.lift, T.open) : 1 - svtkEase(s, T.pull, T.shut); truck.rearDoor = up; truck.cabDoor = svtkEase(s, 0.1, T.out) * (1 - svtkEase(s, 1.2, 1.9)) + svtkEase(s, 15.3, 15.8) * (1 - svtkEase(s, 16.05, 16.45)); bed.visible = up > 0;
      let at = svtkV();
      if (s < T.tail) at = walk(s, come, T.out, T.tail, 0);
      else if (s < T.go) {
        const low = Math.sin(Math.PI * svtkEase(s, T.open + 0.1, T.go)); at = stand(TAIL, turnTo(turnTo(come.dir(come.len), IN, svtkEase(s, T.tail, T.tail + 0.3)), go.dir(0), svtkEase(s, T.take + 0.05, T.go)), { bend: -0.35 * low, drop: 0.05 * low });
        strap(up, svtkEase(s, T.tail, T.lift) * (1 - svtkEase(s, T.open, T.open + 0.25)));
      } else if (s < T.door) at = walk(s, go, T.go, T.door);
      else if (s < T.back) {
        // Down to the step with the parcel, up again, and the bell.
        const low = svtkEase(s, T.door, T.down) * (1 - svtkEase(s, T.down, T.up)), ring = svtkEase(s, T.up - 0.1, T.ring - 0.1) * (1 - svtkEase(s, T.ring + 0.05, T.back - 0.05));
        at = stand(STAND, turnTo(turnTo(go.dir(go.len), TO, svtkEase(s, T.door, T.door + 0.3)), back.dir(0), svtkEase(s, T.ring + 0.1, T.back)), { bend: -0.95 * low - 0.22 * ring, drop: 0.3 * low, headP: 0.1 * ring });
        D.reach("L", svtkV(...(SVSP_BELL as [number, number, number])), P, ring); D.apply(P);
      } else if (s < T.home) at = walk(s, back, T.back, T.home);
      else if (s < T.off) { at = stand(TAIL, turnTo(turnTo(back.dir(back.len), IN, svtkEase(s, T.home, T.home + 0.3)), away.dir(0), svtkEase(s, T.shut + 0.02, T.off)), { bend: -0.25 * (1 - up), drop: 0.1 * (1 - up) }); strap(up, svtkEase(s, T.home + 0.1, T.pull) * (1 - svtkEase(s, T.shut, T.off))); }
      else at = walk(s, away, T.off, T.gone, 0.35, 0);
      D.root.visible = s > T.out && s < T.gone;
      // The parcel: on the bed, in the arms, and on the step from then on.
      D.root.updateMatrixWorld(true); const carry = D.root.localToWorld(svtkV(0.4, 0.98 - P.drop, 0)), got = svtkEase(s, T.take - 0.15, T.go), put = svtkEase(s, T.door + 0.05, T.down);
      parcel.visible = s > T.lift; parcel.position.copy(bedded).lerp(carry, got).lerp(left, put); parcel.quaternion.identity().slerp(D.root.quaternion, got).slerp(across, put);
      hands(pw / 2 + 0.02, svtkEase(s, T.open + 0.15, T.take - 0.15) * (1 - svtkEase(s, T.down, T.down + 0.2)));
      flat.visible = D.root.visible; flat.position.set(at.x, ground(at.x, at.z) + 0.02, at.z);
    },
    // The camera eases from where it is, which is the follow camera's place, to its own and back. It starts before the truck stands.
    camera(cam, s) {
      const C = SVSP_CAM, k = svtkEase(s, C.held - C.ease, C.held) * (1 - svtkEase(s, C.free, C.free + C.ease)); if (!k) return;
      cam.position.lerp(eye, k); cam.quaternion.slerp(turn, k); cam.fov += (C.fov - cam.fov) * k;
    },
  };
}
