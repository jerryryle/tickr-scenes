// People: the recurring driver and dock workers, as blocky pixel-art figures on a simple joint
// rig. The driver is deliberately gender-neutral: a navy Ryder work jacket with the red and
// yellow chest patch, work trousers, boots, gloves and a cap, a plain face and a medium build.
// Workers wear grey with an orange vest and a yellow hard hat.
//
// The figure faces +x with its feet at the origin (so root yaw follows the truck's heading
// convention). Limbs swing about z: positive brings a limb forward. Poses are flat records of
// joint angles so they can be blended.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { PFG_CREW_HIP_Z, PFG_CREW_SHOULDER_Z, pfgCrewForearm, pfgCrewHead, pfgCrewPelvis, pfgCrewShin, pfgCrewBoot, pfgCrewThigh, pfgCrewTorso, pfgCrewUpperArm } from "./city-popup/popup-figures.ts";
import type { PfgCrewLook } from "./city-popup/popup-figures.ts";

export interface BodyPose {
  bend: number;     // torso pitch, negative leans forward
  twist: number;    // torso yaw
  lean: number;     // the torso rolls this far, positive to the body's left
  headP: number; headY: number;
  shLP: number; shLR: number; elL: number;   // left shoulder pitch, roll (out from the body), elbow
  shRP: number; shRR: number; elR: number;
  hipL: number; knL: number; hipR: number; knR: number;   // knee negative bends
  sideL: number; sideR: number;   // each leg swung out to the side (hip roll: positive, the foot to the left)
  drop: number;     // hips lowered (crouch, sitting), metres
  list: number;     // the pelvis tilted, its left side up (hip roll), the torso staying
  hipY: number; sway: number;     // the hips and legs turned from the way the body faces, the torso staying (yaw)
}
const POSE_KEYS = ["bend", "twist", "lean", "headP", "headY", "shLP", "shLR", "elL", "shRP", "shRR", "elR", "hipL", "knL", "hipR", "knR", "sideL", "sideR", "drop", "list", "hipY", "sway"] as const;
export const restPose = (): BodyPose => ({ bend: 0, twist: 0, lean: 0, headP: 0, headY: 0, shLP: 0, shLR: 0.06, elL: 0.15, shRP: 0, shRR: 0.06, elR: 0.15, hipL: 0, knL: 0, hipR: 0, knR: 0, sideL: 0, sideR: 0, drop: 0, list: 0, hipY: 0, sway: 0 });
export function blendPose(a: BodyPose, b: BodyPose, t: number, out: BodyPose = restPose()): BodyPose {
  for (const k of POSE_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

export const HIP_Y = 0.92;
export const CHARACTER_HIP_Y = HIP_Y;
// The rig's limbs: shoulder to elbow, elbow to the middle of the glove; hip to knee, knee to the sole.
export const ARM_U = 0.29, ARM_F = 0.32, LEG_U = 0.43, LEG_L = 0.495;
export const SOLE_TOE = 0.17, SOLE_HEEL = 0.08;   // the boot's ends, ahead of the ankle and behind it (m)
export const ANKLE_H = 0.08, SHIN = LEG_L - ANKLE_H;
const ANKLE_MOST = 0.5, TIPTOE = -1.05;   // the ankle above the sole; knee to ankle (m); how far a shin leans over its foot, and a foot stands up on its toe (rad)
// The ankle from the middle of the sole's place on the ground (ahead, up), the boot turned `pitch` about its heel (toe up) or its toe.
export function ankleAt(pitch: number, slope = 0): [number, number] {
  const X = pitch < 0 ? SOLE_TOE : -SOLE_HEEL, c = Math.cos(pitch), s = Math.sin(pitch), a = X - X * c - ANKLE_H * s, u = ANKLE_H * c - X * s, C = Math.cos(slope), S = Math.sin(slope);
  return [a * C - u * S, a * S + u * C];
}
export const SHOULDER_Y = 0.5;   // the shoulders above the hips, along the torso

// A point (x forward, y up, z right, from the shoulder) brought into the arm's plane: the roll
// that turns the plane out (s = 1 left, -1 right: out is -z on the left) to contain it, within
// [lo, hi], and the point's coordinates in the plane (forward, and along the arm's hanging line).
function limbPlane(x: number, y: number, z: number, s: number, lo: number, hi: number): [number, number, number] {
  const below = Math.atan2(-s * z, -y);
  if (below >= lo && below <= hi) return [below, x, Math.hypot(y, z)];
  const above = Math.atan2(s * z, y), th = THREE.MathUtils.clamp(Math.abs(above - THREE.MathUtils.clamp(above, lo, hi)) < Math.abs(below - THREE.MathUtils.clamp(below, lo, hi)) ? above : below, lo, hi);
  return [th, x, -y * Math.cos(th) - s * z * Math.sin(th)];
}
// Two segments a, b from the root to a point (fwd, down) in their plane: the root's angle from
// hanging straight down (positive forward) and the middle joint's (bend +1: folding forward, an
// elbow; -1: back, a knee), and how far short the point is when out of reach.
function twoBone(fwd: number, dn: number, a: number, b: number, bend: 1 | -1): [number, number, number] {
  const d0 = Math.hypot(fwd, dn), d = THREE.MathUtils.clamp(d0, Math.abs(a - b) + 1e-3, (a + b) * 0.999);
  const beta = Math.atan2(fwd, dn);
  const joint = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const base = beta - bend * Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  return [base, bend * joint, Math.max(0, d0 - (a + b))];
}

// The body lowered and leaning so the hands reach a point `h` above the feet and `ahead` of them:
// bent at the hips and knees for anything low, leaning for anything far (`lean`: added, as into a
// push). Sets the torso, the drop and (to be planted again by Character.step) the legs.
export function stoopFor(P: BodyPose, h: number, ahead: number, o: { lean?: number } = {}): BodyPose {
  const k = THREE.MathUtils.clamp((1.18 - h) / 0.9, 0, 1);
  const bend = -0.06 - 0.72 * k - THREE.MathUtils.clamp((ahead - 0.5) * 0.9, 0, 0.45) * (1 - k) + (o.lean ?? 0);
  const drop = 0.4 * k * k + 0.08 * k;
  P.bend = bend; P.drop = Math.min(0.5, drop);
  P.hipL = P.hipR = 0.4 * k; P.knL = P.knR = -0.8 * k;
  P.headP = THREE.MathUtils.clamp(-bend * 0.45 + 0.05, -0.2, 0.55);
  return P;
}

// Two segments a, b from the root to a point v, the middle joint out to the side `pole` points to
// (an elbow down and back, a knee ahead): the root's turn, for a limb that hangs down -y and folds
// towards +x (bend 1, an elbow) or -x (-1, a knee), and the middle joint's angle.
const LIMB_X = new THREE.Vector3(), LIMB_Y = new THREE.Vector3(), LIMB_Z = new THREE.Vector3(), LIMB_N = new THREE.Vector3(), LIMB_M = new THREE.Matrix4();
function limb(v: THREE.Vector3, pole: THREE.Vector3, a: number, b: number, bend: 1 | -1, q: THREE.Quaternion): number {
  const d0 = v.length(), d = THREE.MathUtils.clamp(d0, Math.abs(a - b) + 1e-3, (a + b) * 0.999);
  const n = LIMB_N.copy(v).divideScalar(d0 || 1), side = LIMB_X.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
  const A = Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), c = Math.cos(A), s = Math.sin(A);
  LIMB_Y.copy(n).multiplyScalar(-c).addScaledVector(side, -s);
  LIMB_X.multiplyScalar(-bend * c).addScaledVector(n, bend * s);
  q.setFromRotationMatrix(LIMB_M.makeBasis(LIMB_X, LIMB_Y, LIMB_Z.crossVectors(LIMB_X, LIMB_Y)));
  return bend * (Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)));
}

interface Look { jacket: number; trousers: number; boots: number; gloves: number; skin: number; hat: number; hatPatch: number; vest: number; hardHat: boolean }
export const DRIVER_LOOK: Look = { jacket: 0x23365e, trousers: 0x3b3f46, boots: 0x2b241e, gloves: 0xb08a58, skin: 0xb5815f, hat: 0x23365e, hatPatch: 0xce1126, vest: 0xd8f22a, hardHat: false };
export const WORKER_LOOK: Look = { jacket: 0x6b6f75, trousers: 0x34383e, boots: 0x3a2e22, gloves: 0x8a8f55, skin: 0x8a5a3c, hat: 0xf2c200, hatPatch: 0xf2c200, vest: 0xff7a1a, hardHat: true };

// The crew's period dress (Character.period), worn in the Victorian city and on the road into it:
// a carman's collarless shirt, a waistcoat, a neckerchief, trousers and boots, under a bowler or a
// flat cap. The driver drives the van from its open box in all weathers, so he wears a fustian
// jacket open over the waistcoat, as carriers' vanmen did. The mate works in shirtsleeves rolled
// to the elbow and a leather apron.
interface PeriodLook { shirt: number; waistcoat: number; neck: number; trousers: number; boots: number; hat: number; bowler: boolean; apron?: number; jacket?: number }
export const CARTER_DRIVER: PeriodLook = { shirt: 0xe6e0d0, waistcoat: 0x3a3026, neck: 0xa82a2a, trousers: 0x3a3630, boots: 0x2a201a, hat: 0x1e1c1a, bowler: true, jacket: 0x8c7a56 };
export const CARTER_MATE: PeriodLook = { shirt: 0xd4cebe, waistcoat: 0x4a4a42, neck: 0x2a4a7a, trousers: 0x3a3a36, boots: 0x2a201a, hat: 0x4a4238, bowler: false, apron: 0x7a5434 };

// The crew's whimsy dress (Character.whimsy), worn in the whimsy city and on the road while
// its land has crept more than half in: the Ryder colours in the town's idiom. The driver wears a
// long-tailed navy coat with gold buttons over a cream front, a tall bending stovepipe striped red
// and cream with a gold band, a striped scarf, white cartoon gloves and long upturned shoes. The
// mate wears a striped jumper, knee breeches, long stockings and a knitted cap with a tassel and a
// pompom, its brim in Ryder red.
interface WhimsyLook {
  coat: number; front: number; trousers: number; shoes: number; hands: number; hat: number; hat2: number; band: number;
  scarf?: [number, number];   // a scarf's two stripes (the driver)
  stockings?: number;         // the mate's breeches stop at the knee over these
  stovepipe: boolean;         // a stovepipe, or a knitted cap with a tassel
}
export const WHIMSY_DRIVER: WhimsyLook = { coat: 0x2b3f8a, front: 0xfff3dc, trousers: 0x4a3a6a, shoes: 0xce1126, hands: 0xfffdf4, hat: 0xce1126, hat2: 0xfff3dc, band: 0xf2c200, scarf: [0xf2c200, 0x2b3f8a], stovepipe: true };
export const WHIMSY_MATE: WhimsyLook = { coat: 0xe8333a, front: 0xfff3dc, trousers: 0xf2c230, shoes: 0x6a3a9a, hands: 0x8a5a3c, hat: 0x1fb5b0, hat2: 0xff7fb5, band: 0xce1126, stockings: 0x5fd3a0, stovepipe: false };
// The whimsy crew's walk is bouncier (walkPose): crew.ts sets this with the dress.
export const CREW_GAIT = { whimsy: false };
// These are the whimsy driver's stovepipe tiers (Character.hatBend). The HAT_TIER constants give
// each tier's size, and HAT_TIERS gives each joint as (x, y, angle) in the frame of the joint below
// it (the first in the head's). The joints are worked out from the hat as drawn whole, where tier i
// is centred at (-0.011 i², 0.4 + 0.1 i) in the head's frame and tipped back by 0.06 + 0.05 i.
// HAT_BEND is how far each joint bends at a full bend, forward or back.
const HAT_TIER_W = 0.2, HAT_TIER_H = 0.105, HAT_TIER_D = 0.19, HAT_BEND = 0.4;
const HAT_TIERS: [number, number, number][] = (() => {
  const r: [number, number, number][] = [];
  let px = 0, py = 0, pa = 0;
  for (let i = 0; i < 6; i++) {
    const a = 0.06 + 0.05 * i, x = -0.011 * i * i + Math.sin(a) * HAT_TIER_H / 2, y = 0.4 + 0.1 * i - Math.cos(a) * HAT_TIER_H / 2;
    const dx = x - px, dy = y - py, c = Math.cos(pa), s = Math.sin(pa);
    r.push([dx * c + dy * s, -dx * s + dy * c, a - pa]);
    px = x; py = y; pa = a;
  }
  return r;
})();
// A long shoe whose toe curls up (the ankle's frame: the sole at -ANKLE_H).
function whimsyShoe(b: Batch, c: number) {
  b.box(0.06, -0.04, 0, 0.3, 0.08, 0.14, c);
  b.boxR(0.24, -0.015, 0, 0.12, 0.06, 0.12, c, 0, 0, 0.5);
  b.ico(0.28, 0.025, 0, 0.035, c);
}

// The crew's sketch dress (Character.sketch), worn in the sketch city: drawn for line from
// scratch, paper with every edge inked, as a pen draws a figure, so it keeps its outline against
// anything it stands in front of. The driver wears a zipped jacket and a peaked cap over dark
// trousers; the mate a striped jumper and a beret.
interface SketchCrewLook { beret: boolean; jumper: boolean; darkLegs: boolean }
export const SK_DRIVER: SketchCrewLook = { beret: false, jumper: false, darkLegs: true };
export const SK_MATE: SketchCrewLook = { beret: true, jumper: true, darkLegs: false };
const CK_PAPER = 0xd8d2c0, CK_INK = 0x1e1e24, CK_LINE = 0.024;
// A box, and when it is paper its four edges along y inked (they read as its outline from any side).
function ckBox(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
  b.box(x, y, z, w, h, d, c);
  if (c === CK_PAPER) for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * w / 2, y, z + sz * d / 2, CK_LINE, h, CK_LINE, CK_INK);
}
// A band of ink round a box at height y (a belt, a hem, a stripe).
const ckBand = (b: Batch, x: number, y: number, z: number, w: number, d: number, t = CK_LINE) => b.box(x, y, z, w + 0.02, t, d + 0.02, CK_INK);   // (proud of the hand's box too, which is a cm wider than the sleeve)

export class Character {
  readonly root = new THREE.Group();
  private hips = new THREE.Group(); private torso = new THREE.Group(); private head = new THREE.Group();
  private shL = new THREE.Group(); private shR = new THREE.Group(); private elL = new THREE.Group(); private elR = new THREE.Group();
  private hipL = new THREE.Group(); private hipR = new THREE.Group(); private knL = new THREE.Group(); private knR = new THREE.Group(); private ftL = new THREE.Group(); private ftR = new THREE.Group();
  readonly handL = new THREE.Object3D(); readonly handR = new THREE.Object3D();
  private vest: THREE.Mesh;
  readonly headMeshes: THREE.Object3D[] = [];
  // Each part is built in every dress the character has (modern, period, whimsy, sketch, pop-up),
  // and `dress` shows one set.
  private dressed: [THREE.Mesh[], THREE.Mesh[], THREE.Mesh[], THREE.Mesh[], THREE.Mesh[], THREE.Mesh[]] = [[], [], [], [], [], []];
  private headOf = new Set<THREE.Object3D>();
  private shown = { dress: 0, head: true, vest: false };
  // Lift the modern dress's cap `up` m off the head (as the driver of a flown town rides a pad: crewbarge.ts).
  private capUp = 0;
  liftCap(up: number) {
    if (up === this.capUp) return;
    const p = (this.headMeshes[0] as THREE.Mesh).geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) - this.capUp > 0.2645) p.setY(i, p.getY(i) + up - this.capUp);
    p.needsUpdate = true; this.capUp = up;
  }
  private hatJoints: THREE.Group[] = [];   // (these are the stovepipe's tiers' joints, bottom first: HAT_TIERS)

  constructor(material: THREE.Material, look: Look, vest = false, pl: PeriodLook | null = null, sl: WhimsyLook | null = null, kl: SketchCrewLook | null = null, pf: PfgCrewLook | null = null) {
    // A part in the modern dress, and in the period and whimsy dresses when there are those
    // (each its own builder, or the modern one).
    const moulds: (() => void)[] = []; this.mould = () => { for (const f of moulds) f(); this.mould = null; };
    const part = (parent: THREE.Object3D, build: (b: Batch) => void, period: ((b: Batch, p: PeriodLook) => void) | null = null, whimsy: ((b: Batch, s: WhimsyLook) => void) | null = null,
      sketch: ((b: Batch, k: SketchCrewLook) => void) | null = null, popup: ((b: Batch, f: PfgCrewLook) => void) | null = null) => {
      const b = new Batch(); build(b);
      const m = b.build(material)!; parent.add(m); this.dressed[0].push(m);
      moulds.push(() => { const c = new Batch(); c.soft = true; build(c); const n = c.build(material)!; n.visible = false; n.castShadow = m.castShadow; parent.add(n); this.dressed[5].push(n); if (parent === this.head) this.headOf.add(n); });
      const extra = (i: 1 | 2 | 3 | 4, f: (c: Batch) => void) => { const c = new Batch(); f(c); const n = c.build(material)!; n.visible = false; parent.add(n); this.dressed[i].push(n); if (parent === this.head) this.headOf.add(n); };
      if (pl) extra(1, (c) => (period ?? build)(c, pl));
      if (sl) extra(2, (c) => (whimsy ?? build)(c, sl));
      if (kl && sketch) extra(3, (c) => sketch(c, kl));
      if (pf && popup) extra(4, (c) => popup(c, pf));
      return m;
    };
    this.root.add(this.hips);
    this.hips.position.y = HIP_Y;
    // Pelvis and torso.
    part(this.hips, (b) => b.box(0, 0.02, 0, 0.22, 0.18, 0.34, look.trousers), (b, p) => {
      b.box(0, 0.02, 0, 0.22, 0.18, 0.34, p.trousers);
      if (p.jacket !== undefined) b.box(0, -0.02, 0, 0.27, 0.2, 0.43, p.jacket);   // the jacket's skirt, over the seat
    }, (b, s) => {
      b.box(0, 0.02, 0, 0.22, 0.18, 0.34, s.trousers);
      if (s.stovepipe) { b.box(0, 0.0, 0, 0.27, 0.16, 0.43, s.coat); b.boxR(-0.15, -0.26, 0, 0.04, 0.46, 0.3, s.coat, 0, 0, -0.12); }   // the coat's skirt, and its tails behind
      else b.box(0, 0.06, 0, 0.27, 0.1, 0.42, s.coat);                  // the jumper's hem
    }, (b, k) => ckBox(b, 0, 0.02, 0, 0.22, 0.18, 0.34, k.darkLegs ? CK_INK : CK_PAPER), pfgCrewPelvis);
    this.hips.add(this.torso);
    part(this.torso, (b) => {
      b.box(0, 0.3, 0, 0.24, 0.52, 0.4, look.jacket);
      b.box(0, 0.07, 0, 0.25, 0.06, 0.41, 0x2a2a2a);                  // belt
      b.box(0.121, 0.42, -0.1, 0.01, 0.06, 0.07, 0xce1126);            // chest patch, red and yellow
      b.box(0.121, 0.385, -0.1, 0.01, 0.02, 0.07, 0xf2c200);
      b.box(0.121, 0.3, 0, 0.01, 0.4, 0.02, 0x1b2a49);                 // zip
    }, (b, p) => {
      b.box(0, 0.3, 0, 0.24, 0.52, 0.4, p.shirt);
      if (p.jacket !== undefined) {
        // The jacket to the shoulders, open down the front on the shirt and the waistcoat.
        b.box(0, 0.3, 0, 0.26, 0.53, 0.42, p.jacket);
        b.box(0.131, 0.49, 0, 0.01, 0.1, 0.12, p.shirt);
        b.box(0.131, 0.28, 0, 0.01, 0.34, 0.16, p.waistcoat);
      } else b.box(0, 0.28, 0, 0.26, 0.4, 0.42, p.waistcoat);
      const wf = p.jacket !== undefined ? 0.137 : 0.132;               // the waistcoat's buttons and watch chain
      for (const y of [0.18, 0.28, 0.38]) b.box(wf, y, 0, 0.01, 0.025, 0.025, 0x1a1612);
      b.box(wf, 0.24, -0.05, 0.01, 0.015, 0.07, 0xc8a040);
      b.box(0.01, 0.565, 0, 0.17, 0.07, 0.19, p.neck);                 // the neckerchief, knotted at the front
      b.box(0.1, 0.52, 0, 0.05, 0.07, 0.06, p.neck);
      if (p.apron !== undefined) b.box(0.14, 0.12, 0, 0.02, 0.66, 0.34, p.apron);   // a leather apron
    }, (b, s) => {
      if (s.scarf) {
        // The coat, open on a cream front with two rows of gold buttons, and the striped scarf
        // round the neck, one end down the front and one flying out behind.
        b.box(0, 0.3, 0, 0.26, 0.53, 0.42, s.coat);
        b.box(0.131, 0.3, 0, 0.01, 0.44, 0.14, s.front);
        for (const y of [0.16, 0.27, 0.38]) for (const z of [-0.1, 0.1]) b.box(0.136, y, z, 0.012, 0.035, 0.035, 0xf2c200);
        b.box(0.01, 0.56, 0, 0.2, 0.08, 0.3, s.scarf[0]);
        for (let i = 0; i < 4; i++) b.box(0.14, 0.47 - i * 0.08, -0.12, 0.02, 0.08, 0.09, s.scarf[i % 2]);
        for (let i = 0; i < 4; i++) b.boxR(-0.15 - i * 0.07, 0.53 - i * 0.04, 0.1, 0.08, 0.035, 0.09, s.scarf[(i + 1) % 2], 0, 0, 0.5);
      } else {
        // A jumper in broad stripes, a roll collar.
        for (let i = 0; i < 5; i++) b.box(0, 0.1 + i * 0.105, 0, 0.25, 0.105, 0.41, i % 2 ? s.front : s.coat);
        b.box(0, 0.565, 0, 0.18, 0.06, 0.22, s.coat);
      }
    }, (b, k) => {
      // The jacket or the jumper: paper outlined, a belt, the zip and a pocket, or the jumper's stripes.
      ckBox(b, 0, 0.3, 0, 0.24, 0.52, 0.4, CK_PAPER);
      ckBand(b, 0, 0.56, 0, 0.24, 0.4); ckBand(b, 0, 0.05, 0, 0.24, 0.4, 0.05);
      if (k.jumper) for (const y of [0.18, 0.3, 0.42]) ckBand(b, 0, y, 0, 0.24, 0.4, 0.03);
      else { b.box(0.122, 0.3, 0, 0.01, 0.46, CK_LINE, CK_INK); for (const y of [0.3, 0.42]) b.box(0.122, y, -0.12, 0.01, CK_LINE, 0.1, CK_INK); b.box(0.122, 0.36, -0.07, 0.01, 0.12, CK_LINE, CK_INK); }   // (the zip; a pocket)
      b.box(0.02, 0.575, 0, 0.16, 0.05, 0.22, CK_INK);   // (the collar)
    }, pfgCrewTorso);
    {
      const b = new Batch();
      b.box(0, 0.33, 0, 0.26, 0.38, 0.42, look.vest);
      b.box(0, 0.24, 0, 0.265, 0.035, 0.425, 0xd8d8d8);                // reflective bands
      b.box(0, 0.4, 0, 0.265, 0.035, 0.425, 0xd8d8d8);
      this.vest = b.build(material)!; this.torso.add(this.vest);
    }
    this.vestOn = vest;
    // Head: a plain face (two eyes) under a cap or hard hat, or in period dress a bowler or flat
    // cap, or in whimsy dress a stovepipe or a tasselled cap.
    this.torso.add(this.head);
    this.head.position.y = 0.56;
    const face = (b: Batch) => {
      b.box(0, 0.06, 0, 0.1, 0.08, 0.1, look.skin);                   // neck
      b.box(0, 0.17, 0, 0.22, 0.24, 0.21, look.skin);
      for (const z of [-0.05, 0.05]) b.box(0.111, 0.18, z, 0.01, 0.03, 0.03, 0x1a1a1a);
    };
    this.headMeshes.push(part(this.head, (b) => {
      face(b);
      if (look.hardHat) {
        b.box(0, 0.31, 0, 0.25, 0.08, 0.24, look.hat);
        b.box(0, 0.275, 0, 0.29, 0.02, 0.28, look.hat);
      } else {
        b.box(-0.005, 0.305, 0, 0.235, 0.07, 0.225, look.hat);
        b.box(0.15, 0.275, 0, 0.11, 0.02, 0.2, look.hat);              // brim
        b.box(0.114, 0.31, 0, 0.01, 0.04, 0.06, look.hatPatch);
      }
    }, (b, p) => {
      face(b);
      if (p.bowler) { b.box(0, 0.286, 0, 0.3, 0.02, 0.29, p.hat); b.box(-0.005, 0.347, 0, 0.23, 0.11, 0.22, p.hat); b.box(-0.005, 0.412, 0, 0.17, 0.04, 0.16, p.hat); }
      else { b.box(0.005, 0.316, 0, 0.25, 0.062, 0.24, p.hat); b.box(0.15, 0.289, 0, 0.11, 0.02, 0.21, p.hat); }
    }, (b, s) => {
      face(b);
      if (s.stovepipe) {
        // This draws the brim and the band; the striped tiers above them are the hat's chain of joints (HAT_TIERS).
        b.box(0, 0.29, 0, 0.36, 0.025, 0.34, s.hat);
        b.box(0, 0.33, 0, 0.215, 0.06, 0.205, s.band);
      } else {
        // The cap, its brim, and a long tassel drooping back to a pompom.
        b.box(-0.005, 0.32, 0, 0.235, 0.1, 0.225, s.hat);
        b.box(-0.005, 0.28, 0, 0.245, 0.04, 0.235, s.band);
        b.boxR(-0.09, 0.47, 0, 0.05, 0.26, 0.05, s.hat, 0, 0, 0.55);
        b.ico(-0.18, 0.59, 0, 0.075, s.hat2);
      }
    }, (b, k) => {
      // A paper face outlined, its eyes and a nose drawn, the neck; a peaked cap or a beret in ink.
      ckBox(b, 0, 0.06, 0, 0.1, 0.08, 0.1, CK_PAPER);
      ckBox(b, 0, 0.17, 0, 0.22, 0.24, 0.21, CK_PAPER);
      for (const z of [-0.05, 0.05]) b.box(0.111, 0.19, z, 0.01, 0.03, 0.025, CK_INK);
      b.box(0.112, 0.13, 0, 0.01, 0.06, 0.02, CK_INK); b.box(0.112, 0.085, 0, 0.01, 0.015, 0.07, CK_INK);
      if (k.beret) { b.boxR(-0.01, 0.31, 0.02, 0.28, 0.06, 0.27, CK_INK, 0.15, 0, -0.1); b.box(-0.01, 0.35, 0.02, 0.03, 0.04, 0.03, CK_INK); }
      else { b.box(-0.005, 0.305, 0, 0.235, 0.07, 0.225, CK_INK); b.box(0.15, 0.275, 0, 0.11, 0.02, 0.2, CK_INK); }
    }, pfgCrewHead));
    // The stovepipe's six striped tiers lean further back the higher they stand. They are built as a
    // chain of joints (HAT_TIERS), each tier pivoting on the middle of its bottom, so that the hat
    // can bend under a roof (hatBend).
    if (sl?.stovepipe) {
      let parent: THREE.Object3D = this.head;
      for (let i = 0; i < HAT_TIERS.length; i++) {
        const j = new THREE.Group(), b = new Batch(), [x, y] = HAT_TIERS[i];
        j.position.set(x, y, 0); j.rotation.z = HAT_TIERS[i][2];
        b.box(0, HAT_TIER_H / 2, 0, HAT_TIER_W, HAT_TIER_H, HAT_TIER_D, i % 2 ? sl.hat2 : sl.hat);
        const m = b.build(material)!; m.visible = false; j.add(m); this.dressed[2].push(m); this.headOf.add(m);
        parent.add(j); this.hatJoints.push(j); parent = j;
      }
    }
    // Arms: in period dress the hands are bare, and the jacket's sleeves reach the wrist or the
    // shirtsleeves are rolled to the elbow; in whimsy dress the sleeves reach the wrist.
    for (const [sh, el, hand, z] of [[this.shL, this.elL, this.handL, -0.25], [this.shR, this.elR, this.handR, 0.25]] as const) {
      this.torso.add(sh); sh.position.set(0, 0.5, z);
      part(sh, (b) => b.box(0, -0.14, 0, 0.11, 0.3, 0.11, look.jacket), (b, p) => b.box(0, -0.14, 0, 0.115, 0.3, 0.115, p.jacket ?? p.shirt), (b, s) => b.box(0, -0.14, 0, 0.115, 0.3, 0.115, s.coat),
        (b) => ckBox(b, 0, -0.14, 0, 0.11, 0.3, 0.11, CK_PAPER), pfgCrewUpperArm);
      sh.add(el); el.position.y = -0.29;
      part(el, (b) => { b.box(0, -0.13, 0, 0.1, 0.27, 0.1, look.jacket); b.box(0, -0.31, 0, 0.11, 0.1, 0.12, look.gloves); },
        (b, p) => {
          if (p.jacket !== undefined) b.box(0, -0.125, 0, 0.105, 0.27, 0.105, p.jacket);
          else { b.box(0, -0.04, 0, 0.115, 0.08, 0.115, p.shirt); b.box(0, -0.155, 0, 0.09, 0.2, 0.09, look.skin); }
          b.box(0, -0.31, 0, 0.1, 0.1, 0.11, look.skin);
        },
        (b, s) => { b.box(0, -0.125, 0, 0.105, 0.27, 0.105, s.coat); b.box(0, -0.245, 0, 0.12, 0.04, 0.12, s.front); b.box(0, -0.31, 0, 0.115, 0.11, 0.125, s.hands); },
        (b) => { ckBox(b, 0, -0.13, 0, 0.1, 0.27, 0.1, CK_PAPER); ckBand(b, 0, -0.255, 0, 0.1, 0.1); ckBox(b, 0, -0.31, 0, 0.1, 0.1, 0.11, CK_PAPER); }, pfgCrewForearm);
      el.add(hand); hand.position.y = -0.32;
    }
    // Legs: in period dress, ankle boots; in whimsy dress long shoes curling up at the toe (and
    // the mate's stockings below the knee).
    for (const [hp, kn, ft, z] of [[this.hipL, this.knL, this.ftL, -0.1], [this.hipR, this.knR, this.ftR, 0.1]] as const) {
      this.hips.add(hp); hp.position.set(0, 0, z);
      part(hp, (b) => b.box(0, -0.21, 0, 0.15, 0.43, 0.15, look.trousers), (b, p) => b.box(0, -0.21, 0, 0.15, 0.43, 0.15, p.trousers), (b, s) => b.box(0, -0.21, 0, 0.15, 0.43, 0.15, s.trousers),
        (b, k) => ckBox(b, 0, -0.21, 0, 0.15, 0.43, 0.15, k.darkLegs ? CK_INK : CK_PAPER), pfgCrewThigh);
      hp.add(kn); kn.position.y = -0.43;
      part(kn, (b) => { b.box(0, -0.2, 0, 0.13, 0.4, 0.13, look.trousers); },
        (b, p) => { b.box(0, -0.2, 0, 0.13, 0.4, 0.13, p.trousers); b.box(0, -0.36, 0, 0.145, 0.12, 0.145, p.boots); },
        (b, s) => {
          if (s.stockings !== undefined) { b.box(0, -0.05, 0, 0.145, 0.1, 0.145, s.trousers); b.box(0, -0.25, 0, 0.12, 0.38, 0.12, s.stockings); }
          else b.box(0, -0.2, 0, 0.13, 0.4, 0.13, s.trousers);
        },
        (b, k) => { ckBox(b, 0, -0.2, 0, 0.13, 0.4, 0.13, k.darkLegs ? CK_INK : CK_PAPER); }, pfgCrewShin);
      kn.add(ft); ft.position.y = -SHIN;
      const boot = (c: number) => (b: Batch) => b.box(0.045, -0.04, 0, 0.25, 0.08, 0.14, c);
      part(ft, boot(look.boots), (b, p) => boot(p.boots)(b), (b, s) => whimsyShoe(b, s.shoes), boot(CK_INK), pfgCrewBoot);
    }
  }

  // The dress: the period, whimsy, sketch or pop-up one (when the character has it), or the
  // modern one. Only what is drawn changes, and the rig and its motion are the same in all, except
  // that in the pop-up dress the shoulders and hips come in to the card layers the arms and legs are
  // pinned in (city-popup/popup-figures.ts), so the reaches solve for the joints as drawn.
  set period(v: boolean) { this.setDress(v ? 1 : this.shown.dress === 1 ? 0 : this.shown.dress); }
  get period() { return this.shown.dress === 1; }
  set whimsy(v: boolean) { this.setDress(v ? 2 : this.shown.dress === 2 ? 0 : this.shown.dress); }
  get whimsy() { return this.shown.dress === 2; }
  set sketch(v: boolean) { this.setDress(v ? 3 : this.shown.dress === 3 ? 0 : this.shown.dress); }
  get sketch() { return this.shown.dress === 3; }
  set popup(v: boolean) { this.setDress(v ? 4 : this.shown.dress === 4 ? 0 : this.shown.dress); }
  get popup() { return this.shown.dress === 4; }
  // The modern dress in clay, its boxes soft-edged: made the first time it is worn.
  set clay(v: boolean) { if (v && !this.dressed[5].length) this.mould?.(); this.setDress(v ? 5 : this.shown.dress === 5 ? 0 : this.shown.dress); }
  get clay() { return this.shown.dress === 5; }
  private mould: (() => void) | null = null;
  private setDress(i: number) {
    if (i === this.shown.dress || (i > 0 && !this.dressed[i].length)) return;
    this.shown.dress = i; this.show();
    const sh = i === 4 ? PFG_CREW_SHOULDER_Z : 0.25, hp = i === 4 ? PFG_CREW_HIP_Z : 0.1;
    this.shL.position.z = -sh; this.shR.position.z = sh; this.hipL.position.z = -hp; this.hipR.position.z = hp;
  }
  private show() {
    const { dress, head, vest } = this.shown;
    for (const [i, set] of this.dressed.entries()) for (const m of set) m.visible = i === dress && (head || !(this.headOf.has(m) || this.headMeshes.includes(m)));
    this.vest.visible = vest && dress === 0;   // (no hi-vis on a carter, nor in the whimsy)
  }

  // ---- reaching (two-bone IK) -----------------------------------------------------------------
  // The arm solved so the hand is at a world point, as near as it reaches, for the body as posed
  // (apply) and placed. The arm goes from where the pose has it to the solution by `w` (0 leaves
  // it, 1 reaches), so a hand can go to something and let go of it smoothly. The elbow keeps
  // behind a hanging arm, under one held out and ahead of one held up, and a little out from the
  // body, wherever the hand goes, so it never flips from one side to the other.
  private ikV = new THREE.Vector3(); private ikM = new THREE.Matrix4(); private ikP = new THREE.Vector3(); private ikQ = new THREE.Quaternion(); private readonly ikQ2 = new THREE.Quaternion();
  reach(side: "L" | "R", target: THREE.Vector3, w = 1) {
    if (w <= 0) return;
    const sh = side === "L" ? this.shL : this.shR, el = side === "L" ? this.elL : this.elR, s = side === "L" ? 1 : -1;
    this.root.updateMatrixWorld(true);
    const v = this.ikV.copy(target).applyMatrix4(this.ikM.copy(this.torso.matrixWorld).invert()).sub(sh.position), d = v.length() || 1;
    const bend = limb(v, this.ikP.set(v.y / d, -v.x / d - 0.3, -0.3 * s), ARM_U, ARM_F, 1, this.ikQ);
    sh.quaternion.slerp(this.ikQ, w); el.rotation.z += (bend - el.rotation.z) * w;
  }
  // The leg stood on a world point, the foot pointing `yaw` (the world's), the knee over it: its toe
  // up by `pitch`, on its heel, or down, on its toe, on ground that rises `slope` ahead of it. The
  // heel comes up as far as it must where the shin would lean further over the foot than an ankle
  // bends (a crouch), and where a leg behind the body would otherwise be too short.
  private ikE = new THREE.Euler(0, 0, 0, "YZX");
  stand(side: "L" | "R", target: THREE.Vector3, yaw: number, pitch = 0, slope = 0) {
    const hp = side === "L" ? this.hipL : this.hipR, kn = side === "L" ? this.knL : this.knR, ft = side === "L" ? this.ftL : this.ftR;
    this.root.updateMatrixWorld(true);
    const inv = this.ikM.copy(this.hips.matrixWorld).invert(), fx = Math.cos(yaw), fz = -Math.sin(yaw);
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = ankleAt(pitch, slope), v = this.ikV.copy(target); v.x += fx * ax; v.y += ay; v.z += fz * ax; v.applyMatrix4(inv).sub(hp.position);
      kn.rotation.z = limb(v, this.ikP.set(fx, 0.15, fz).transformDirection(inv), LEG_U, SHIN, -1, hp.quaternion);
      hp.updateMatrixWorld(true);
      const m = kn.matrixWorld.elements, over = Math.atan2(m[4] * fx + m[6] * fz, m[5]) + pitch + slope - ANKLE_MOST;
      const short = v.length() - 0.998 * (LEG_U + SHIN), behind = (target.x - hp.matrixWorld.elements[12]) * fx + (target.z - hp.matrixWorld.elements[14]) * fz < 0;
      const p = Math.max(Math.min(pitch, TIPTOE), over > 0.01 ? pitch - over : short > 0 && behind ? pitch - 8 * short : pitch);
      if (p === pitch) break;
      pitch = p;
    }
    ft.quaternion.setFromRotationMatrix(kn.matrixWorld).invert().multiply(this.ikQ.setFromEuler(this.ikE.set(0, yaw, pitch + slope)));
  }
  // The foot turned flat, pointing the way `yaw` faces, `w` of the way from in line with the shin.
  level(side: "L" | "R", yaw: number, w: number) {
    const kn = side === "L" ? this.knL : this.knR, ft = side === "L" ? this.ftL : this.ftR;
    this.root.updateMatrixWorld(true);
    ft.quaternion.slerp(this.ikQ.setFromRotationMatrix(kn.matrixWorld).invert().multiply(this.ikQ2.setFromEuler(this.ikE.set(0, yaw, 0))), w);
  }
  // The leg puts the sole on a world point (feet on the steps of a cab, a kerb). With `out`, the
  // leg also swings out to the side (sideL, sideR) to bring the point into its plane, as an arm
  // turns out to reach (a leg lifted over a wall); without it, the leg keeps the pose's sideways
  // swing.
  step(side: "L" | "R", target: THREE.Vector3, p: BodyPose, w = 1, out = false): number {
    if (w <= 0) return 0;
    const hp = side === "L" ? this.hipL : this.hipR;
    this.root.updateMatrixWorld(true);
    const v = this.ikV.copy(target).applyMatrix4(this.ikM.copy(this.hips.matrixWorld).invert()).sub(hp.position);
    // (A leg swings out further than it swings in across the other: positive is to the left.)
    const [roll, fwd, dn] = out ? limbPlane(v.x, v.y, v.z, 1, side === "L" ? -0.4 : -1.3, side === "L" ? 1.3 : 0.4) : [0, v.x, -v.y];
    const [a1, a2, miss] = twoBone(fwd, dn, LEG_U, LEG_L, -1);
    const kH = side === "L" ? "hipL" : "hipR", kK = side === "L" ? "knL" : "knR", kS = side === "L" ? "sideL" : "sideR";
    p[kH] += (a1 - p[kH]) * w; p[kK] += (a2 - p[kK]) * w;
    if (out) { p[kS] += (roll - p[kS]) * w; hp.rotation.x = p[kS]; }
    hp.rotation.z = p[kH]; (side === "L" ? this.knL : this.knR).rotation.z = p[kK];
    return miss;
  }

  // The boot turned on its ankle, toe up, from square to the shin (rad). (apply() puts it square.)
  setAnkle(side: "L" | "R", r: number) { (side === "L" ? this.ftL : this.ftR).rotation.set(0, 0, r); }
  // The sole of a leg (the point step() puts where it's asked), in the world, as posed.
  sole(side: "L" | "R", out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return out.set(0, -ANKLE_H, 0).applyMatrix4((side === "L" ? this.ftL : this.ftR).matrixWorld);
  }

  get headNode(): THREE.Object3D { return this.head; }
  // stovepipe says whether the character wears the stovepipe now. hatBend bends it by k, from -1 to
  // 1: 0 is as drawn, and 1 (or -1) bends each joint HAT_BEND further forward (or back).
  // hatCorners gives the eight corners of each of its tiers in the world as bent now (the
  // character's world matrices must be up to date).
  get stovepipe() { return this.hatJoints.length > 0 && this.shown.dress === 2; }
  hatBend(k: number) {
    for (let i = 0; i < this.hatJoints.length; i++) this.hatJoints[i].rotation.z = HAT_TIERS[i][2] - k * HAT_BEND;
    this.hatJoints[0]?.updateMatrixWorld(true);
  }
  hatCorners(out: THREE.Vector3[]): THREE.Vector3[] {
    let n = 0;
    for (const j of this.hatJoints) for (const x of [-0.5, 0.5]) for (const y of [0, 1]) for (const z of [-0.5, 0.5])
      (out[n++] ??= new THREE.Vector3()).set(x * HAT_TIER_W, y * HAT_TIER_H, z * HAT_TIER_D).applyMatrix4(j.matrixWorld);
    out.length = n;
    return out;
  }
  set vestOn(v: boolean) { this.shown.vest = v; this.vest.visible = v && this.shown.dress === 0; }
  // The legs spread apart (radians, each thigh out to its own side) and the shins turned back
  // under (knee): astride a horse. apply() leaves both.
  setLegSpread(r: number, knee = 0) { this.hipL.rotation.x = r; this.hipR.rotation.x = -r; this.knL.rotation.x = -knee; this.knR.rotation.x = knee; }
  set headVisible(v: boolean) {
    if (v === this.shown.head) return;
    this.shown.head = v;
    if (this.dressed[1].length || this.dressed[2].length) this.show(); else for (const m of this.headMeshes) m.visible = v;
  }

  apply(p: BodyPose) {
    this.hips.position.y = HIP_Y - p.drop;
    this.hips.rotation.set(p.list, p.hipY, 0, "YXZ"); this.hips.position.x = p.sway * Math.sin(p.hipY); this.hips.position.z = p.sway * Math.cos(p.hipY);
    this.torso.rotation.set(-p.lean - p.list, p.twist - p.hipY, p.bend);
    this.head.rotation.set(0, p.headY, p.headP);
    this.shL.rotation.set(p.shLR, 0, p.shLP, "XZY"); this.elL.rotation.z = p.elL;
    this.shR.rotation.set(-p.shRR, 0, p.shRP, "XZY"); this.elR.rotation.z = p.elR;
    this.hipL.rotation.set(p.sideL, 0, p.hipL); this.knL.rotation.z = p.knL;
    this.hipR.rotation.set(p.sideR, 0, p.hipR); this.knR.rotation.z = p.knR; this.ftL.rotation.set(0, 0, 0); this.ftR.rotation.set(0, 0, 0);
  }
}

// ---- poses ----------------------------------------------------------------------------------
// Walking: phase in cycles (one cycle = two steps), counting up walking forwards and down walking
// backwards. `arms` false leaves the arms to an upper-body pose (carrying, pushing). Each knee
// bends while its leg swings forward (the foot lifted to come through) and is straight while the
// leg swings back, the foot planted under the body as it passes over; run backwards, the foot is
// lifted as the leg reaches back, and planted as the body backs over it.
// The hips are lowest at contact, the legs spread widest (walkDrop). In the whimsy city
// (CREW_GAIT) the walk is a springy one: a deep bob, the knees lifted high, the arms pumping with
// the elbows bent, the body dipping forward onto each step and the head nodding back after it.
export function walkPose(phase: number, out: BodyPose, arms = true, stride = 1): BodyPose {
  const s = Math.sin(phase * Math.PI * 2), c = Math.cos(phase * Math.PI * 2), wh = CREW_GAIT.whimsy, s2 = s * s * stride;
  const knee = wh ? 1.1 : 0.7, swing = wh ? 0.65 : 0.4, elbow = wh ? 0.5 : 0.3;
  out.hipL = 0.45 * s * stride; out.hipR = -0.45 * s * stride;
  out.knL = -Math.max(0, c) * knee * stride - 0.05; out.knR = -Math.max(0, -c) * knee * stride - 0.05;
  out.drop = walkDrop(phase, stride);
  out.bend = wh ? -0.04 - 0.06 * s2 : -0.04;
  if (wh) out.headP = 0.08 * s2;
  if (arms) { out.shLP = -swing * s * stride; out.shRP = swing * s * stride; out.elL = elbow + 0.15 * Math.max(0, -s); out.elR = elbow + 0.15 * Math.max(0, s); }
  return out;
}
// The body above the legs over a planned step (crewsteps.ts feetAt), added to a standing pose. th: the
// cycle, 0 with the left leg swinging through, a quarter on with it landed ahead. The chest turns
// against the hips and the head against the chest, so the face stays ahead; the elbows fold after
// the arms swing. Everything goes to nothing with the steps' size.
export interface BodyGait { phase: number; swing: number; go: number; settle: number; pitch: number; bank: number; look: number }
export function walkBody(w: BodyGait, P: BodyPose) {
  const th = w.phase * Math.PI * 2, wh = CREW_GAIT.whimsy, a = w.swing, g = w.go, arm = wh ? 0.65 : 0.42, el = wh ? 0.35 : 0.2;
  const tw = 0.09 * g * Math.sin(th - 0.25), swung = Math.sin(th - 0.2), fold = Math.sin(th - 0.7);
  P.list = -0.07 * a * Math.cos(th + 0.5);
  P.lean += w.bank; P.twist += tw;
  P.bend += w.pitch - (wh ? 0.06 * a * Math.sin(th) ** 2 : 0);
  P.headY += w.look - tw; P.headP -= 0.8 * w.pitch;
  P.shLP += -1.04 * arm * g * swung + w.settle; P.shRP += 0.96 * arm * g * swung - 0.7 * w.settle;
  P.elL += el * (a - g * fold); P.elR += el * (a + g * fold);
}
// How far walkPose lowers the hips at `phase`.
export function walkDrop(phase: number, stride = 1) {
  const s = Math.sin(phase * Math.PI * 2);
  return 0.02 + (CREW_GAIT.whimsy ? 0.08 : 0.025) * s * s * stride;
}
// Walking a cycle covers this much ground (m, two steps): walkPose's planted foot keeps still.
export const STRIDE = 1.6;
export function idlePose(t: number, out: BodyPose): BodyPose {
  Object.assign(out, restPose());
  out.bend = 0.015 * Math.sin(t * 1.7);   // breathing
  out.headY = 0.15 * Math.sin(t * 0.37);
  return out;
}
// Upper-body overrides, applied on top of a walk or idle.
export function carryArms(out: BodyPose): BodyPose { out.shLP = 1.0; out.shRP = 1.0; out.elL = 1.15; out.elR = 1.15; out.shLR = out.shRR = 0.1; out.bend = 0.04; return out; }
export function pushArms(out: BodyPose): BodyPose { out.shLP = 0.85; out.shRP = 0.85; out.elL = 0.35; out.elR = 0.35; out.shLR = out.shRR = 0.12; out.bend = -0.22; return out; }
export function lowArms(out: BodyPose): BodyPose { out.shLP = 0.55; out.shRP = 0.55; out.elL = 0.25; out.elR = 0.25; out.bend = -0.45; out.drop += 0.06; return out; }
export function liftArms(out: BodyPose): BodyPose { out.shLP = 0.25; out.shRP = 0.25; out.elL = 0.45; out.elR = 0.45; out.shLR = out.shRR = 0.25; return out; }
export function seatedPose(out: BodyPose, steer = 0): BodyPose {
  Object.assign(out, restPose());
  out.hipL = out.hipR = 1.45; out.knL = out.knR = -1.45; out.drop = 0;
  out.shLP = out.shRP = 1.05; out.elL = out.elR = 0.55;
  out.twist = steer * 0.25; out.shLP += steer * 0.3; out.shRP -= steer * 0.3;
  return out;
}
// Signalling with the hands, `k` of the way into it: "come", the hands out ahead at the waist and drawn back up
// towards the shoulders, or "down", a hand out flat ahead and pressed down. Each is a slow beat (SIGNAL_BEAT) made mostly at the
// elbow, quick one way and easy on the way back. `hold` keeps the hands up and still: stop.
const SIGNAL_BEAT = 1.5;   // s
export function signalPose(way: "come" | "down", both: boolean, t: number, k: number, out: BodyPose, hold = 0): BodyPose {
  const u = t / SIGNAL_BEAT - Math.floor(t / SIGNAL_BEAT), beat = THREE.MathUtils.smoothstep(u, 0, 0.4) * (1 - THREE.MathUtils.smoothstep(u, 0.5, 1)), b = beat + (1 - beat) * hold;
  const sh = way === "come" ? 0.85 + 0.3 * b : 1.4 - 0.45 * b, el = way === "come" ? 0.6 + 1.15 * b : 0.4 - 0.2 * b;
  out.shRP += (sh - out.shRP) * k; out.elR += (el - out.elR) * k; out.shRR += (0.16 - out.shRR) * k;
  if (both) { out.shLP += (sh - out.shLP) * k; out.elL += (el - out.elL) * k; out.shLR += (0.16 - out.shLR) * k; }
  return out;
}
// A goodbye, t into it: a hand up by the head, rocked three times, and down again.
export function wavePose(t: number, out: BodyPose): BodyPose {
  const k = THREE.MathUtils.smoothstep(t, 0, 0.7) * (1 - THREE.MathUtils.smoothstep(t, 2.6, 3.4)), rock = 0.2 + 0.16 * Math.sin((t - 0.6) * 2 * Math.PI / 0.8);
  out.shRP += (1.45 - out.shRP) * k; out.elR += (1.35 - out.elR) * k; out.shRR += (rock - out.shRR) * k;
  return out;
}
