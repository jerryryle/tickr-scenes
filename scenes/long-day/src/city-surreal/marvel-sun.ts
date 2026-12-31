// `sun`: the plain of `plain` (marvel-plain.ts) in the evening. The driver stops, lifts the low sun off the horizon at the size it looks, shuts it in the
// truck and drives on, and light leaks round the shut door until the marvel ends. When it is night already, the driver takes the moon.
//
// The camera goes down beside the driver as the truck comes to rest, and back up behind it as it leaves, with no cut. The sun sinks along the way there and
// its light passes from the scene's own to the term of marvel-sun-light.ts, so that ground, elephants and light are the same before, during and after.
// Beside the driver the disc is scaled about the camera, so its picture is the same 1000 m away and in the hands.
import * as THREE from "three@0.187.0";
import type { BodyPose } from "../character.ts";
import type { Truck } from "../truck.ts";
import type { TruckModel } from "../truckspec.ts";
import type { LensLook } from "./marvel-lens.ts";
import type { MarvelMaker, MarvelShow } from "./marvel-show.ts";
import type { PlainPass, PlainScene } from "./marvel-plain.ts";
import { Character, DRIVER_LOOK, restPose } from "../character.ts";
import { Batch } from "../geom.ts";
import { truckLayout } from "../truckspec.ts";
import { LensLight, lensEase, lensMix, lensSoft, lensUnit } from "./marvel-lens.ts";
import { PLAIN_NIGHT, PLAIN_SUN, PlainStage, plainCamera, plainLight, plainNow, plainTown } from "./marvel-plain.ts";
import { SUN_BACK, SUN_BARS, SUN_LIT, sunGlow, sunLights, sunLightsGround } from "./marvel-sun-light.ts";
import { SUN_AT, SUN_BEFORE, SUN_GO, SUN_OPEN, SUN_SECS, SUN_SHUT, SUN_STOP, sunDrive, sunWay } from "./marvel-sun-way.ts";
import { MARVEL_LANE } from "./marvels.ts";

// The show with what it does to the truck itself: the runner calls `truck` after the truck's own update, and before `camera` and `frame`.
export interface MarvelTruckShow extends MarvelShow { truck(t: number, truck: Truck): boolean }

type SunV = THREE.Vector3;
const sunV = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SUN_UP = sunV(0, 1, 0);
const sunEase = (x: number, a: number, b: number) => lensSoft((x - a) / (b - a));
const SUN_R = 0.32, SUN_K = 180, SUN_D = 5.5;   // m: its radius in the hands; how many times larger and farther off it is on the horizon; how far from the camera it is in the hands
const SUN_REAR = truckLayout("box16").bedRear - 1;   // the bed's rear in the stop's frame, whatever the truck
// Seconds, from when the door is open: the driver stands, reaches and closes the hands on it at `take`. The pull starts as they close, at `grip`, and
// has it at the chest by `down`. It is carried from `walk` to `tail`, is on the bed by `set` and slid in by `slid`. The shutter comes down from `pull` to `shut`.
// The driver leaves at `off`. The sky and the light have no times of their own, and follow where the sun is.
const SUN_T = { stand: 1.9, reach: 2.3, take: 3.0, grip: 2.95, down: 4.05, walk: 4.15, tail: 6.05, set: 6.95, slid: 7.75, over: 8.05, pull: 9.15, shut: 10.95, off: 11.5, go: SUN_GO - SUN_STOP - SUN_BEFORE };
const SUN_SINKS = [5.6, SUN_STOP - 0.6];   // s: when the sun goes down to the horizon
const SUN_EYE = sunV(-9.5, 1.45, 2.35), SUN_AIM = sunV(0, 1.3, 1.75), SUN_FOV = 34;
// Its angle for a truck whose doorway is `top` m high at the top: a taller truck needs a wider one, and the eye must stay where the sun is lined up.
const sunFov = (top: number) => 2 * Math.atan(Math.tan(SUN_FOV * Math.PI / 360) * Math.max(1, (top - SUN_EYE.y) / 1.8)) * 180 / Math.PI;
const SUN_HOLD = sunV(SUN_EYE.x + SUN_D, SUN_EYE.y + SUN_R + 0.01, 2.5);   // where it is in the hands as the pull begins, with its foot on the horizon
const SUN_LOW = SUN_HOLD.clone().sub(SUN_EYE).normalize();
const SUN_EVENING: LensLook = { low: 0xeabb8a, high: 0x64808e, haze: 0xe2b283, sun: 0xffcf94, sunK: 2.6, sky: 0xd8c6b0, ground: 0x9c7a50, skyK: 2.0 };
const SUN_MOONSET: LensLook = { low: 0x4a5f86, high: 0x1a2546, haze: 0x405377, sun: 0x9db4e0, sunK: 0.6, sky: 0x7f98d0, ground: 0x333a54, skyK: 0.85 };
const SUN_GONE: LensLook = { ...PLAIN_NIGHT, skyK: 0.8 };
const SUN_PASS: PlainPass = { open: SUN_OPEN, shut: SUN_SHUT, drive: sunDrive, aside: 46 };
// The camera beside the driver, which stands still until the sun is at the truck and then draws back and up, to give the light on the ground room.
function sunSeen(q: number) { const k = sunEase(q, SUN_T.tail - 0.4, SUN_T.over + 0.6); return sunV(SUN_EYE.x - 0.9 * k, SUN_EYE.y + 0.9 * k, SUN_EYE.z); }
const sunBeside = (t: number) => lensEase((t - SUN_STOP + 1.3) / 1.9) - lensEase((t - SUN_GO + 0.2) / 2.1);

// ---- the driver's walk ----
// How far along a walk of `len` m that lasts `T` s the driver is: an even pace, eased over the first `e0` and the last `e1` seconds (0: already walking, or walking on).
function sunWalked(t: number, len: number, T: number, e0: number, e1: number): number {
  const v = len / (T - e0 / 2 - e1 / 2), q = Math.max(0, Math.min(T, t));
  return q < e0 ? v * q * q / (2 * e0) : q > T - e1 ? len - v * (T - q) * (T - q) / (2 * e1) : v * (q - e0 / 2);
}
// A smooth way over the ground through points, which goes on past either end in a straight line, for the feet's prints.
function sunPath(pts: [number, number][]) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => sunV(x, 0, z)), false, "centripetal"); c.arcLengthDivisions = 400; const len = c.getLength(), P = sunV(), T = sunV();
  return {
    len, dir: (a: number) => c.getTangentAt(lensUnit(a / len), sunV()),
    at: (a: number, lat = 0) => { const u = lensUnit(a / len); c.getPointAt(u, P); c.getTangentAt(u, T); P.addScaledVector(T, a - u * len); return sunV(P.x - T.z * lat, 0, P.z + T.x * lat); },
  };
}
type SunPath = ReturnType<typeof sunPath>;
const SUN_STRIDE = 1.3, SUN_FOOT = 0.58;   // m: two steps; the share of them that a foot stands
const SUN_BONES = ["torso", "head", "shL", "shR", "elL", "elR", "handL", "handR", "hipL", "hipR", "knL", "knR"] as const;
// The driver, placed and posed in the stop's frame. (A Character reaches for places in the world.)
class SunDriver {
  readonly body: Character; readonly pose: BodyPose = restPose(); private readonly M = new THREE.Matrix4();
  constructor(readonly frame: THREE.Object3D, mat: THREE.Material) { this.body = new Character(mat, DRIVER_LOOK); frame.add(this.body.root); this.body.root.traverse((o) => { o.renderOrder = 2; }); }
  get root() { return this.body.root; }
  world(v: SunV) { return v.clone().applyMatrix4(this.frame.matrixWorld); }
  local(v: SunV) { return this.frame.worldToLocal(v); }
  put(at: SunV, F: SunV) { this.root.position.copy(at); this.root.quaternion.setFromRotationMatrix(this.M.makeBasis(F, SUN_UP, sunV().crossVectors(F, SUN_UP))); this.root.visible = true; this.body.apply(this.pose); }
  step(e: "L" | "R", at: SunV) { this.body.step(e, this.world(at), this.pose); }
  reach(e: "L" | "R", at: SunV, w: number) { this.body.reach(e, this.world(at), this.pose, w); }
  from(x: number, y: number, z: number) { this.root.updateMatrix(); return sunV(x, y, z).applyMatrix4(this.root.matrix); }   // a place given from the driver's feet
  // Stood at q and facing F, with the feet where `foot` has them.
  stand(q: SunV, F: SunV, bend: number, drop: number, head: number, foot = (_e: "L" | "R", l: number) => q.clone().addScaledVector(sunV(-F.z, 0, F.x), l)) {
    const P = Object.assign(this.pose, restPose()); P.bend = bend; P.drop = 0.03 + drop; P.headP = head; this.put(q, F); this.step("L", foot("L", -0.12)); this.step("R", foot("R", 0.12)); this.body.apply(P);
  }
  // Walking a way at `a` m along it, facing F. `still` (0 to 1) brings the feet in under the body.
  walk(way: SunPath, a: number, still: number, F = way.dir(a), head = 0) {
    const s = Math.sin(a / SUN_STRIDE * Math.PI * 2), P = Object.assign(this.pose, restPose()), go = 1 - still;
    P.drop = 0.03 + 0.045 * s * s * go; P.bend = -0.04 * go; P.shLP = -0.4 * s * go; P.shRP = 0.4 * s * go; P.elL = P.elR = 0.3; P.headP = head; this.put(way.at(a), F);
    for (const [e, o, lat] of [["L", 0, -0.1], ["R", 0.5, 0.1]] as const) {
      const n = a / SUN_STRIDE - o, k = Math.round(n), u = n - k, h = SUN_FOOT / 2, print = (j: number) => way.at((j + o) * SUN_STRIDE, lat); let foot = print(k), lift = 0;
      if (Math.abs(u) > h) { const v = u > 0 ? (u - h) / (1 - 2 * h) : (u + 1 - h) / (1 - 2 * h), j = u > 0 ? k : k - 1; foot = print(j).lerp(print(j + 1), lensSoft(v)); lift = Math.sin(Math.PI * v); }
      if (still > 0) { foot.lerp(way.at(a, lat), still); lift *= go; } this.step(e, foot.addScaledVector(SUN_UP, 0.11 * lift));
    }
    this.body.apply(P);
  }
  // The bars that throw the driver's shadow, from joint to joint.
  bars(out: THREE.Vector4[]) {
    const rig = this.body as unknown as Record<(typeof SUN_BONES)[number], THREE.Object3D>, on = this.root.visible, J = (n: (typeof SUN_BONES)[number]) => this.local(rig[n].getWorldPosition(sunV()));
    if (!on) { for (let i = 0; i < SUN_BARS; i++) out[i * 2].w = 0; return; }
    const bar = (i: number, a: SunV, b: SunV, w: number) => { out[i * 2].set(a.x, a.y, a.z, w); out[i * 2 + 1].set(b.x, b.y, b.z, 0); };
    this.root.updateMatrixWorld(true); const shL = J("shL"), shR = J("shR"), neck = shL.clone().add(shR).multiplyScalar(0.5), hips = J("hipL").add(J("hipR")).multiplyScalar(0.5), up = neck.clone().sub(hips).normalize(), head = J("head");
    bar(0, hips, neck.clone().addScaledVector(up, -0.1), 0.17); bar(1, shL, shR, 0.09); bar(2, head.clone().addScaledVector(up, 0.08), head.clone().addScaledVector(up, 0.2), 0.12);
    (["L", "R"] as const).forEach((e, i) => {
      const el = J(`el${e}`), kn = J(`kn${e}`), foot = this.local(this.body.sole(e, sunV())); foot.y += 0.05;
      bar(3 + i * 4, i ? shR : shL, el, 0.055); bar(4 + i * 4, el, J(`hand${e}`), 0.05); bar(5 + i * 4, J(`hip${e}`), kn, 0.085); bar(6 + i * 4, kn, foot, 0.07);
    });
  }
}
function sunTurn(a: SunV, c: SunV, k: number) { const y0 = Math.atan2(-a.z, a.x), d = Math.atan2(-c.z, c.x) - y0, y = y0 + Math.atan2(Math.sin(d), Math.cos(d)) * k; return sunV(Math.cos(y), 0, -Math.sin(y)); }

// The truck's rear door and bed, in the truck's own frame.
interface SunBox { model: TruckModel; x: number; floor: number; open: number; high: number; half: number; dx: number; front: number; cab: number }
function sunBox(model: TruckModel, door: { x: number; floor: number; open: number; lv: number }): SunBox {
  const L = truckLayout(model); return { model, x: door.x, floor: door.floor, open: door.open, high: door.lv, half: L.hw - 0.12, dx: SUN_REAR - L.bedRear, front: L.bedFront, cab: L.front };
}

// ---- the show ----
export const sunShow: MarvelMaker = function* (mats, seed) {
  const s = seed % 2 ? 1 : -1, stage = yield* PlainStage.make(mats, seed, sunWay, SUN_PASS, [[118, -27 * s], [282, -21]]), T = SUN_T, U = SUN_LIT;
  // (The ground is one sheet on another, all in one material's program, which is a long one.)
  stage.ground.forEach((m, i) => { const mat = m.material as THREE.MeshLambertMaterial; mat.transparent = true; m.renderOrder = i ? -1 : -2; if (i < 2) sunLightsGround(mat); }); sunLightsGround(stage.ground[2].material as THREE.Material);
  yield;
  const stop = new THREE.Group(), skin = new THREE.MeshLambertMaterial({ vertexColors: true }); sunLights(skin); stage.far.add(stop); const driver = new SunDriver(stop, skin), P = driver.pose;
  const ink = new THREE.Color(), glowInk = sunV(), rimInk = sunV(), face = new THREE.MeshBasicMaterial({ fog: false }), sun = new THREE.Group(), glow = sunGlow(SUN_R * 7, SUN_R * 7, glowInk, SUN_R); glow.mesh.position.z = -0.01; sun.add(new THREE.Mesh(new THREE.CircleGeometry(SUN_R, 40), face), glow.mesh); stop.add(sun);
  // The headlights' pool on the plain, once it is dark.
  const beam = (() => {
    const pos: number[] = [], col: number[] = [], at = (i: number, j: number) => { const u = i / 8, v = j / 4 - 1, k = 0.5 * Math.max(0, 1 - v * v) ** 2.5 * Math.min(1, u * 5) ** 2 * (1 - u) ** 2; pos.push(5 + 24 * u, 0.09, v * (2.6 + u * 3.2)); col.push(k, k * 0.76, k * 0.42); };
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) at(i + a, j + b);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.renderOrder = 3; stop.add(m); return m;
  })();
  // What is fitted to the truck's door: the light round it, and a seal over the slit between the posts and the shutter, where the lit bed would show in slivers thinner than a pixel.
  let box: SunBox = sunBox("box16", { x: -1.7, floor: 0.85, open: 2.1, lv: 2.4 }), fitted = false; const edges = new THREE.Vector4(), fit = new THREE.Group(); let ring: ReturnType<typeof sunGlow> | null = null, seal: THREE.Mesh | null = null; stop.add(fit);
  const unfit = () => { for (const m of [ring?.mesh, seal]) if (m) { fit.remove(m); m.geometry.dispose(); if (m !== seal) (m.material as THREE.Material).dispose(); } ring = seal = null; };
  const refit = (truck: Truck) => {
    const door = truck.doorGeom(); if (!door || (fitted && box.model === truck.model)) return;
    unfit(); box = sunBox(truck.model, door); fitted = true; const H = box.half, tall = box.high - 0.2, x0 = box.x - 0.03, x1 = box.x + 0.02, lid = box.floor + box.open, paint = 0xf4f4f0, b = new Batch(); edges.set(H, 0, tall / 2, -tall / 2);
    // (It is drawn after the truck and before the driver without a depth test: the posts' inner sides are seen so nearly edge-on that their depth would break up the lines.)
    ring = sunGlow(2 * H + 1.3, tall + 1.3, rimInk, 0, edges); Object.assign(ring.mesh.material, { transparent: false, depthTest: false }); ring.mesh.renderOrder = 1; ring.mesh.rotation.y = -Math.PI / 2; ring.mesh.position.set(box.x - 0.13, box.floor + tall / 2, 0);
    for (const z of [-1, 1]) b.span(x0, box.floor, z > 0 ? H - 0.004 : -H - 0.05, x1, lid + 0.06, z > 0 ? H + 0.05 : 0.004 - H, paint);
    b.span(x0, lid - 0.004, -H, x1, lid + 0.06, H, paint); b.span(x0, box.floor, -H, x1, box.floor + 0.018, H, paint); seal = b.build(skin)!; fit.add(ring.mesh, seal);
  };
  // The ways: round from the cab to the door, to the sun, back to the truck, across to the door's strap, and away to the cab.
  const L = truckLayout("box16"), STAND = sunV(SUN_HOLD.x - 0.33, 0, SUN_HOLD.z + 0.47), SETS = sunV(SUN_REAR - 0.62, 0, 0.98), TAIL = sunV(SUN_REAR - 0.66, 0, 0.42), facing = sunV(0.74, 0, -0.67).normalize(), aside = sunV(-0.38, 0, -0.92).normalize(), ahead = sunV(0.98, 0, -0.2).normalize();
  const round = sunPath([[0.4, -1.75], [SUN_REAR + 0.3, -1.75], [SUN_REAR - 0.5, -1.3], [SUN_REAR - 0.75, -0.4], [-3.45, 0.4]]), come = sunPath([[-3.45, 0.4], [-3.85, 0.75], [-4.25, 1.45], [-4.45, 2.3], [STAND.x, STAND.z]]), back = sunPath([[STAND.x, STAND.z], [-4.15, 2.3], [-3.7, 1.6], [SETS.x, SETS.z]]);
  const over = sunPath([[SETS.x, SETS.z], [SETS.x - 0.15, 0.7], [TAIL.x, TAIL.z]]), away = sunPath([[TAIL.x, TAIL.z], [TAIL.x - 0.25, -0.5], [TAIL.x, -1.5], [SUN_REAR + 0.6, -1.75], [3, -1.8]]);
  const shutAt = (q: number) => (q < T.pull ? 1 - sunEase(q, -0.95, -0.2) : sunEase(q, T.pull, T.shut));   // how far down the shutter is: the driver sends it up on arriving
  const pulled = (q: number) => sunEase(q, T.grip, T.down), farAt = (q: number) => Math.max(0, 1 - pulled(q) / 0.75) ** 1.5;   // how far through the pull it is; 1 on the horizon and 0 once it is within reach
  const drive = (q: number) => {   // the driver at q seconds from when the door is open
    const pull = pulled(q);
    if (q < -SUN_BEFORE + 0.3 || q > T.go - 0.1) { driver.root.visible = false; return; }
    if (q < -1.1) { const e = SUN_BEFORE - 1.4; driver.walk(round, sunWalked(q + SUN_BEFORE - 0.3, round.len, e, 0, 0.3), sunEase(q, -1.4, -1.1)); return; }
    if (q < 0) driver.stand(round.at(round.len), sunTurn(sunTurn(round.dir(round.len), ahead, sunEase(q, -1.1, -0.8)), come.dir(0), sunEase(q, -0.25, 0.02)), 0, 0, 0.1);
    else if (q < T.stand) driver.walk(come, sunWalked(q, come.len, T.stand, 0.35, 0.5), Math.max(1 - sunEase(q, 0, 0.3), sunEase(q, T.stand - 0.45, T.stand)));
    else if (q < T.tail) {
      // (The turn from the sun to the truck begins in the pull and ends in the first step of the walk, and the feet step round under it: right, left, right, left.)
      const turned = sunEase(q, T.grip + 0.1, T.walk + 0.4), steps = { L: [3.45, 3.92], R: [3.22, 3.7] }, F = sunTurn(facing, aside, turned);
      const foot = (e: "L" | "R", l: number) => { const [a, b] = steps[e], u = sunEase(q, a, a + 0.24), v = sunEase(q, b, b + 0.22), W = sunTurn(facing, back.dir(0), 0.5 * (u + v)); return STAND.clone().addScaledVector(sunV(-W.z, 0, W.x), l).add(sunV(0, 0.07 * (Math.sin(Math.PI * u) + Math.sin(Math.PI * v)), 0)); };
      if (q < T.walk) driver.stand(STAND, sunTurn(come.dir(come.len), F, sunEase(q, T.stand, T.stand + 0.4)), 0.04 * (1 - pull) - 0.08 * sunEase(q, T.reach, T.take) * (1 - pull), 0, 0.1 * sunEase(q, T.stand, T.reach) * (1 - pull) - 0.1 * pull, q < T.grip ? undefined : foot);
      else driver.walk(back, sunWalked(q - T.walk, back.len, T.tail - T.walk, 0.4, 0.5), 1 - sunEase(q, T.walk, T.walk + 0.35) * (1 - sunEase(q, T.tail - 0.45, T.tail)), F, -0.1);
    } else if (q < T.over) { const lean = sunEase(q, T.tail + 0.1, T.set) * (1 - sunEase(q, T.slid - 0.1, T.over)); driver.stand(SETS, sunTurn(aside, sunV(0.72, 0, -0.69), sunEase(q, T.tail, T.set)), -0.4 * lean, 0.04 * lean, 0.15 * lean); }
    else if (q < T.over + 0.7) driver.walk(over, sunWalked(q - T.over, over.len, 0.7, 0.2, 0.25), Math.max(1 - sunEase(q, T.over, T.over + 0.2), sunEase(q, T.over + 0.45, T.over + 0.7)));
    else if (q < T.off) { const low = sunEase(q, T.pull, T.shut) * (1 - sunEase(q, T.shut, T.off - 0.1)); driver.stand(TAIL, sunTurn(sunTurn(over.dir(over.len), sunV(0.95, 0, -0.3), sunEase(q, T.over + 0.6, T.over + 1)), away.dir(0), sunEase(q, T.shut + 0.1, T.off)), -0.25 * low, 0.14 * low, 0); }
    else { const a = sunWalked(q - T.off, away.len, T.go - T.off - 0.2, 0.4, 0); driver.walk(away, a, 1 - sunEase(q, T.off, T.off + 0.35)); if (a > away.len - 0.6) driver.root.visible = false; }
  };
  const HOLD_UP = SUN_HOLD.clone().add(sunV(-0.1, 0.8, -0.06)), DECK = sunV(SUN_REAR + 0.42, L.floor + SUN_R, 0.35), IN = sunV(SUN_REAR + 0.75, L.floor + SUN_R, 0);
  const at = sunV(), picture = sunV(), eye = sunV(), toSun = sunV(), light = new LensLight(), evening = new LensLight();
  const scene: PlainScene = { sky: { night: 0, wet: 0, snow: 0 }, look: light, sun: toSun, disc: toSun, discK: 1, stars: 0, tone: 1, deep: 1, also: new THREE.Color(0), truckShade: true };
  const show: MarvelTruckShow = {
    way: sunWay, root: stage.root,
    truck(t, truck) {
      const q = t - SUN_STOP - SUN_BEFORE; refit(truck); truck.rearDoor = 1 - shutAt(q); if (t > SUN_GO - 0.6 && plainNow(SUN_PASS, t).k > 0.5) truck.headlights = true;
      return q >= 0.3 - SUN_BEFORE && q <= T.go - 0.1;
    },
    frame(t, truck, from, sky) {
      const n = plainNow(SUN_PASS, t), q = t - SUN_STOP - SUN_BEFORE, X = SUN_AT - box.dx, driven = truck.rolled + sunWay.from, gone = driven - SUN_AT, cloud = Math.max(sky.wet, sky.snow), { night } = sky;
      const sink = lensSoft((t - SUN_SINKS[0]) / (SUN_SINKS[1] - SUN_SINKS[0])), far = farAt(q), pull = pulled(q), after = sunEase(t, SUN_GO - 0.2, SUN_GO + 2), shut = q < T.pull ? 0 : shutAt(q), near = q > T.grip;
      // The light of the plain: its own, then the evening's as the sun sinks, then the dark once it is out of the sky.
      evening.set(SUN_EVENING).mix(SUN_MOONSET, night); plainLight(light, sky); const own = 0.55 * cloud * (1 - night), u = sink * (1 - own);
      for (const c of ["low", "high", "haze", "sun", "sky", "ground"] as const) light[c].lerp(evening[c], u); light.sunK += (evening.sunK - light.sunK) * u; light.skyK += (evening.skyK - light.skyK) * u; light.mix(SUN_GONE, 1 - far); light.sunK *= Math.max(1 - sink, after);
      toSun.copy(PLAIN_SUN); if (near) toSun.copy(PLAIN_SUN); else if (sink > 0) toSun.lerp(SUN_LOW, sink).normalize();
      stage.dome.discSize.value = lensMix(62 / 1300, Math.atan(SUN_R / SUN_D), sink); stage.dome.discInk.value.setHex(0xfff6da).lerp(ink.setHex(0xe6ecf8), night);
      const beside = sink >= 1; scene.sky = sky; scene.discK = beside ? 0 : 1 - 0.85 * cloud * (1 - sink); scene.stars = (1 - cloud) * Math.max(night * (1 - 0.5 * sink * (1 - after)), sunEase(q, T.pull + 0.5, T.shut)); scene.tone = lensMix(1, 0.45, sink * (1 - after)); scene.deep = 1 - 0.55 * cloud;
      // (Its light comes in on the open ground as the scene's own goes. From then on the ground shades the truck itself.)
      const strong = 0.62 * sink * lensMix(1, 0.4, night * far) * (1 - 0.5 * cloud * far); scene.truckShade = t < SUN_STOP; scene.also.setRGB(1, 0.7, 0.42).lerp(ink.setRGB(0.5, 0.66, 1), night).multiplyScalar(near ? 0 : 0.57 * strong); scene.also.r *= 0.67; scene.also.g *= 0.61; scene.also.b *= 0.47;
      stage.root.updateWorldMatrix(true, false); stage.frame(t, truck, from, scene);
      SUN_BACK.value.copy(light.low).convertLinearToSRGB();
      if (n.k <= 0) { stop.visible = false; U.uSunR.value.set(0, 1); return; }
      // The stop's frame, and the driver in it.
      stop.visible = true; stop.position.set(X, 0, MARVEL_LANE); stop.updateWorldMatrix(true, false); U.uSunIn.value.copy(stop.matrixWorld).invert(); eye.set(from.x + driven - truck.x - X, from.y, from.z - MARVEL_LANE);
      drive(q);
      // The sun. In the pull its picture goes a little up from the horizon and then down to the chest, and it comes in along the line of sight: it is k times as far from the camera as that picture.
      const k = SUN_K ** far, carry = () => driver.from(0.47, 1.1 - P.drop, 0), seen = near ? SUN_EYE : eye;
      if (q < T.tail) { picture.copy(SUN_HOLD).multiplyScalar((1 - pull) ** 2).addScaledVector(HOLD_UP, 2 * pull * (1 - pull)); if (pull > 0) picture.addScaledVector(carry(), pull * pull); at.copy(picture).sub(SUN_EYE); if (!beside) at.copy(toSun).multiplyScalar(SUN_D); at.multiplyScalar(k).add(seen); }
      else if (q < T.over) { const d = sunEase(q, T.tail + 0.1, T.set); at.copy(carry()).lerp(DECK, d).lerp(IN, sunEase(q, T.set, T.slid)); if (q < T.set) at.y += 0.12 * Math.sin(Math.PI * d); picture.copy(at); }
      else at.copy(IN);
      at.x += gone; sun.visible = beside && shut < 1; sun.position.copy(at); sun.scale.setScalar(k); sun.lookAt(from.x + driven - truck.x, from.y, from.z); sun.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, at, SUN_UP));
      face.color.setHex(0xfff3c8).lerp(ink.setHex(0xdfe8fb), night); glowInk.set(1, 0.5, 0.16).lerp(rimInk.set(0.42, 0.6, 1), night); rimInk.set(1, 0.5, 0.13).lerp(at.clone().set(0.42, 0.6, 1), night); glow.at.value = lensMix(0.9, 0.42, far) * lensSoft((t - SUN_SINKS[1]) / 1.2);
      // Its light, which is softened while it passes close along the truck's side.
      const soft = 1.9, wide = soft * (1 + 1.6 * sunEase(far, 0, 0.15) * (1 - sunEase(far, 0.3, 0.8))), leaves = 1 - sunEase(t, SUN_SECS - 2, SUN_SECS), door = box.x + box.dx + gone;
      U.uSun.value.copy(at); U.uSunR.value.set(sink > 0 ? k * k * SUN_D ** 2 * (SUN_D ** 2 + wide * wide) / (SUN_D ** 2 + soft * soft) : 0, (k * wide) ** 2);
      U.uSunCol.value.set(1, lensMix(0.62, 0.7, far), lensMix(0.3, 0.42, far)).lerp(picture.clone().set(0.5, 0.66, 1), night).multiplyScalar(strong);
      U.uSunBox.value.set(door - 0.05, box.half, box.floor, box.floor + Math.min((1 - shutAt(q)) * box.open, box.high)); U.uSunBoxB.value.set(box.front + box.dx + gone, box.floor + box.high, box.cab + box.dx + gone, 0.55 * SUN_R * k);
      U.uSunInside.value = far > 0 ? 0 : sunEase(at.x - gone, box.x + box.dx - 0.3, box.x + box.dx + 0.4) * (1 - sunEase(Math.abs(at.z), 1.2, 1.8)); U.uSunLeak.value = sunEase(shut, 0.6, 1) * leaves;
      fit.position.x = beam.position.x = box.dx + gone; fit.visible = t > SUN_STOP - 2; beam.visible = t > SUN_GO - 0.6; (beam.material as THREE.MeshBasicMaterial).opacity = n.k;
      if (ring) { ring.mesh.visible = shut > 0 && leaves > 0; ring.at.value = leaves; edges.y = U.uSunBox.value.w - ring.mesh.position.y; }
      if (!driver.root.visible) { driver.bars(U.uSunBar.value); return; }
      // The hands: under its two sides from the grasp to the bed, and the left on the door's strap as the door goes up and comes down.
      const holds = sunEase(q, T.reach, T.take) * (1 - sunEase(q, T.slid - 0.25, T.slid + 0.1)), strap = Math.max(sunEase(q, -1.2, -0.95) * (1 - sunEase(q, -0.25, 0)), sunEase(q, T.pull - 0.4, T.pull) * (1 - sunEase(q, T.shut, T.shut + 0.25)));
      if (holds > 0) {
        const F = sunV(1, 0, 0).applyQuaternion(driver.root.quaternion), high = 4 * pull * (1 - pull), side = sunV(0, 0, 1).lerp(sunV(-F.z, 0, F.x), pull).normalize(), wide = 0.27 + 0.03 * pull + 0.12 * (1 - sunEase(q, T.take - 0.4, T.take));
        // (At the grasp the right is a little lower and nearer the middle, where the head does not hide it, and under the sun when it is highest, clear of the head.)
        for (const [e, l] of [["L", -1], ["R", 1]] as const) driver.reach(e, picture.clone().addScaledVector(side, l * (wide - (l > 0 ? 0.08 * (1 - pull) + 0.15 * high : 0))).add(sunV(l > 0 ? 0.22 * pull - 0.03 : -0.03, (l > 0 ? 0.03 * high : 0) + lensMix(l > 0 ? -0.27 : -0.2, -0.1, pull), 0)), holds);
      }
      if (strap > 0) driver.reach("L", sunV(box.x + box.dx - 0.06, Math.min(1.95, U.uSunBox.value.w + 0.08), 0.02), strap);
      driver.body.apply(P); driver.bars(U.uSunBar.value);
    },
    town: (t) => plainTown(SUN_PASS, t),
    camera(t, look) {
      const x = sunWay.along(t), k = plainCamera(plainNow(SUN_PASS, t), x, look), c = sunBeside(t); if (c <= 0) return k;
      const slid = x - sunDrive(t) + SUN_AT - box.dx, e = sunSeen(t - SUN_STOP - SUN_BEFORE), up = 0.1 * (e.y - SUN_EYE.y);   // (from the stop's frame to the marvel's)
      look.eye.lerp(e.add(sunV(slid, 0, MARVEL_LANE)), c); look.aim.lerp(SUN_AIM.clone().add(sunV(slid, up, MARVEL_LANE)), c); look.fov = lensMix(look.fov, sunFov(box.floor + box.high), c); return k;
    },
    dispose() { U.uSunR.value.set(0, 1); unfit(); stop.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); stage.dispose(); },
  };
  return show;
};
