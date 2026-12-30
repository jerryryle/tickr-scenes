// The billboard ambushes of a flown town's other vehicles (docs/long-day-cities.md, "Its ambushes"): a billboard drops
// or rises in front of a vehicle that the camera sees, and the vehicle shoots it.
//
// The time is cut into turns of SKIRMISH.every seconds, and each has one at a moment drawn from its hash, if the picture has a vehicle with
// room for it then. The billboard, the shot and the fireball are ambush.ts AmbStage's, at SKIRMISH.size of the ship's. Their frame
// goes along with the vehicle until the hit and stays where that was, and the vehicle itself drives on as if nothing were there.
import * as THREE from "three@0.187.0";
import type { CityPlan } from "../cityplan.ts";
import { Batch } from "../geom.ts";
import { OCCLUSION } from "../occlusion.ts";
import { hash2 } from "../rng.ts";
import { AMB_BEATS, ambEase, ambPop, ambShip, ambSign, AmbStage } from "./ambush.ts";
import type { AmbushPlan } from "./ambush-plan.ts";
import { hoverRigs } from "./hover.ts";
import { scifiAdvertNames } from "./scifi-signs.ts";
import { GUN_BODY, GUN_DARK, GUN_LIT, GUN_PALE, GUN_RED } from "./ship-laser.ts";

// `every` is how long a turn is (s), `look` for how long of it one may begin, `size` how large it is to the ship's, and `near` and `far` how far from the camera it is (m).
export const SKIRMISH = { every: 8, look: 7, size: 0.8, near: 18, far: 125 };
const SK_FORE = 8;                    // how much further forward in the ambush's frame the vehicle is than the ship would be
const SK_CLEAR = 13, SK_ROOM = 20;    // m: from the ship, and in front of the vehicle with no other in its way
const SK_BESIDE = 26;                 // m
const SK_DROP = 18;                   // m of open air that the billboard needs over or under its place

// A vehicle in the air (trafficview.ts): its middle, its heading and its speed.
export interface Flyer { key: number; id: string; x: number; y: number; z: number; h: number; v: number }
const roofs = new Map<string, number>();
function roofOf(id: string): number | undefined {
  if (!roofs.size) for (const r of hoverRigs()) { const b = new Batch(); r.parts[0](b); const m = b.take(); let y = 0; for (let i = 0; i < m.count; i++) y = Math.max(y, m.pos[i * 3 + 1]); roofs.set(r.id, y); }
  return roofs.get(id);
}

// One of them. Its gun is the ship's in small: a dark barrel with bright coils on a drum, that comes up through the vehicle's roof.
class SkirmishStage extends AmbStage {
  key: number | null = null;
  private gun: THREE.Mesh; private ball = new THREE.Sphere(new THREE.Vector3(), 28); private muzzle = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    super(scene, 1);
    const b = new Batch();
    b.cyl(0, 0.5, 0, 0.5, 1.1, GUN_DARK, 8); b.cyl(-0.3, 1.35, 0, 0.62, 1.5, GUN_BODY, 10, 0, Math.PI / 2); b.cyl(0.55, 1.35, 0, 0.68, 0.24, GUN_PALE, 10, 0, Math.PI / 2);
    b.box(-0.35, 1.35, 0, 1.0, 0.4, 1.34, GUN_RED);   // (its red bar, through the drum from side to side)
    b.cyl(1.5, 1.35, 0, 0.34, 2.0, GUN_DARK, 8, 0, Math.PI / 2); for (const x of [1.0, 1.45, 1.9]) b.cyl(x, 1.35, 0, 0.44, 0.2, GUN_LIT, 10, 0, Math.PI / 2); b.cyl(2.6, 1.35, 0, 0.66, 0.35, GUN_PALE, 10, 0, Math.PI / 2);
    this.gun = b.build(this.metal)!; this.gun.frustumCulled = false; this.root.add(this.gun);
  }
  private at = { x: 0, y: 0, z: 0, h: 0, v: 0 }; private roof = 0; private from = 0; private last = 0; private plan!: AmbushPlan;
  // Whether it is still going on at time t.
  on(t: number) { return this.key !== null && t >= this.from && t < this.from + AMB_BEATS.shot.end; }
  take(f: Flyer, t: number, seed: number, drop: 1 | -1) {
    this.key = f.key; this.from = this.last = t; this.roof = roofOf(f.id)! / SKIRMISH.size;
    this.plan = { s0: 0, x: 0, z: 0, h: 0, y: 0, lat: 0, side: seed % 2 ? 1 : -1, kind: "shot", seed, drop };
    this.throwDice(seed);
  }
  // How far its billboard is from `p`.
  off(p: THREE.Vector3) { return this.ball.center.distanceTo(p); }
  drop() { this.key = null; this.root.visible = false; }
  draw(cam: THREE.Camera, view: THREE.Frustum, night: number, time: number, flyers: readonly Flyer[], n: number, flood: (x: number, y: number, z: number, w: number) => void) {
    const p = this.plan, t = time - this.from, B = AMB_BEATS.shot, q = t - B.fire, [one] = this.signs, k = SKIRMISH.size, at = this.at, R = this.root;
    // (One that has gone out of the traffic is taken to go straight on.)
    let f: Flyer | undefined; for (let i = 0; i < n && !f; i++) if (flyers[i].key === this.key) f = flyers[i];
    if (f) { at.x = f.x; at.y = f.y; at.z = f.z; at.h = f.h; at.v = f.v; }
    else { at.x += Math.cos(at.h) * at.v * (time - this.last); at.z -= Math.sin(at.h) * at.v * (time - this.last); }
    this.last = time;
    // The vehicle is at x in the frame, which is put behind it up to the hit.
    if (q < 0 || !R.visible) { const x = (ambShip(Math.min(t, B.fire)) + SK_FORE) * k; R.position.set(at.x - x * Math.cos(at.h), at.y, at.z + x * Math.sin(at.h)); R.rotation.y = at.h; R.scale.setScalar(k); }
    R.visible = true;
    const inv = this.begin(cam, night);
    this.ball.center.set(ambShip(Math.min(t, B.fire)) + 23, 3, 0).applyMatrix4(R.matrixWorld);
    for (const m of R.children) m.layers.set(view.intersectsSphere(this.ball) ? 0 : 31);
    const all = scifiAdvertNames(); one.picture(all[p.seed % all.length]);
    // The gun, on the vehicle's roof.
    const up = ambPop(t - B.gun, 9, 6) * (1 - ambEase(t, B.fold - 0.4, B.fold)), kick = q > 0 ? Math.exp(-6 * q) : 0, turn = at.h - R.rotation.y;
    const g = this.v.set(at.x, at.y, at.z).applyMatrix4(inv);
    this.gun.visible = up > 0.02; this.gun.scale.setScalar(Math.max(0.05, up)); this.gun.rotation.set(0, turn, 0.16 * kick);
    this.gun.position.set(g.x - 1.1 * kick * Math.cos(turn), g.y + this.roof - 1.4 * (1 - up) - 0.15, g.z + 1.1 * kick * Math.sin(turn));
    one.shown = q < 2.6;
    if (q < 0) { this.stand(one, ambSign(p, t, false, this.sp), t); this.trail(p, t); }
    else {
      this.hit.setFromMatrixPosition(this.setBoard(ambSign(p, B.fire, false, this.sp)));
      this.scatter(one, q, true); this.blast(this.hit, q, 0.95, 1, false);
      if (q < 0.9) { this.v.copy(this.hit).applyMatrix4(R.matrixWorld); flood(this.v.x, this.v.y + 3, this.v.z, 2 * (1 - q / 0.9) ** 1.5); }
    }
    this.shoot(this.muzzle.copy(this.gun.position).add(this.v.set(2.9 * Math.cos(turn), 1.35, -2.9 * Math.sin(turn))), t, [[B.fire, this.hit, 0.8]]);
    this.lumps.done(); this.glow.done();
  }
}

export class Skirmishes {
  private stages: SkirmishStage[]; private turn = -1; private last = -1;
  private view = new THREE.Frustum(); private m = new THREE.Matrix4(); private was = new THREE.Vector3(); private go = new THREE.Vector3(); private p = new THREE.Vector3(); private e = new THREE.Vector3(); private then = new THREE.Vector3();
  // (Two, since one may begin before the last turn's is over.)
  constructor(scene: THREE.Scene) { this.stages = [new SkirmishStage(scene), new SkirmishStage(scene)]; }
  // Draws those of time t in the town `plan` (null: none), among the first n of `flyers`. None begins near the ship, or while it is `busy` with its own.
  draw(cam: THREE.Camera, night: number, t: number, plan: CityPlan | null, flyers: readonly Flyer[], n: number, ship: THREE.Vector3, busy: boolean, flood: (x: number, y: number, z: number, w: number) => void) {
    const dt = t - this.last, jump = dt < 0 || dt > 0.5; this.last = t;
    if (!plan?.flown || jump) { for (const s of this.stages) s.drop(); this.turn = -1; }
    if (!plan?.flown) return;
    this.go.subVectors(cam.position, this.was).divideScalar(Math.max(dt, 1e-3)); this.was.copy(cam.position);
    // (At a cut, one that the new camera is right beside is dropped.)
    if (jump || this.go.length() > 40) { this.go.setScalar(0); for (const s of this.stages) if (s.key !== null && s.off(cam.position) < SK_BESIDE) s.drop(); }
    this.view.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const s of this.stages) if (s.key !== null && !s.on(t)) s.drop();
    const turn = Math.floor(t / SKIRMISH.every), into = t - turn * SKIRMISH.every - (SKIRMISH.every - SKIRMISH.look) * hash2(turn, 1, plan.seed), free = this.stages.find((s) => s.key === null);
    if (!busy && free && turn !== this.turn && into >= 0 && into < SKIRMISH.look && this.begin(cam, flyers, n, ship, t, free, Math.floor(hash2(turn, 2, plan.seed) * 1e9))) this.turn = turn;
    for (const s of this.stages) if (s.key !== null) s.draw(cam, this.view, night, t, flyers, n, flood);
  }
  // Begins one with the vehicle that is best placed in the picture, now and when it will be shot. Answers whether there was one.
  private begin(cam: THREE.Camera, flyers: readonly Flyer[], n: number, ship: THREE.Vector3, t: number, stage: SkirmishStage, seed: number): boolean {
    const { p, e } = this, able: { f: Flyer; score: number }[] = [];
    for (let i = 0; i < n; i++) {
      const f = flyers[i], fx = Math.cos(f.h), fz = -Math.sin(f.h);
      if (f.v < 3 || roofOf(f.id) === undefined || this.stages.some((s) => s.key === f.key)) continue;
      let worst = 0;
      for (const s of [0.8, AMB_BEATS.shot.fire]) {
        // (Where the billboard will be, from where the camera will be.)
        p.set(f.x + fx * (f.v * s + 7), f.y + 3, f.z + fz * (f.v * s + 7)).addScaledVector(this.go, -s);
        const d = p.distanceTo(cam.position); if (d < SKIRMISH.near || d > SKIRMISH.far) { worst = 9; break; }
        p.project(cam); worst = Math.max(worst, Math.abs(p.z) > 1 ? 9 : 0, Math.abs(p.x) / (s < 1 ? 1.4 : 0.9), Math.abs(p.y) / (s < 1 ? 1.4 : 0.85), 0.4 + 0.5 * d / SKIRMISH.far);
      }
      if (worst < 1) able.push({ f, score: worst });
    }
    able.sort((a, b) => a.score - b.score);
    for (const { f } of able.slice(0, 8)) {
      const fx = Math.cos(f.h), fz = -Math.sin(f.h);
      p.set(f.x + fx * 12, f.y + 3, f.z + fz * 12);
      if (p.distanceTo(ship) < SK_CLEAR) continue;
      let ahead = false;
      for (let i = 0; i < n && !ahead; i++) { const o = flyers[i], dx = o.x - f.x, dz = o.z - f.z, a = dx * fx + dz * fz; ahead = o !== f && a > 0 && a < SK_ROOM && Math.abs(dx * fz - dz * fx) < 3 && Math.abs(o.y - f.y) < 8; }
      if (ahead || OCCLUSION.blocked(cam.position, p, [], 4) > 0.3) continue;
      // (Nor may anything stand between them when it is shot, from where the camera will be then.)
      const s = AMB_BEATS.shot.fire; e.set(p.x + fx * f.v * s, p.y, p.z + fz * f.v * s);
      if (OCCLUSION.blocked(this.then.copy(cam.position).addScaledVector(this.go, s), e, [], 4) > 0.3) continue;
      const open = ([1, -1] as const).filter((up) => OCCLUSION.blocked(p, e.set(p.x, p.y + up * SK_DROP, p.z), [], 0, 0) === 0);
      if (!open.length) continue;
      stage.take(f, t, seed, open[seed % open.length]); return true;
    }
    return false;
  }
}
