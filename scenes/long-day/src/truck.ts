// The Ryder trucks: five models built from boxes and cylinders, with animated wheels, lights,
// doors, ramp, lift gate, articulating trailer, exhaust and a dashboard interior.
//
// Frame: the truck faces +x, +y is up, +z is the passenger (right) side, so the driver sits at
// -z. The origin is the rear axle centre on the ground (the tandem centre on the tractor), which
// suits bicycle-model steering. Units are metres. Static paint, liner and interior parts are
// merged into one vertex-coloured mesh; only moving parts and lights are separate meshes.
import type { Hull } from "./flight.ts";
import * as THREE from "three@0.187.0";
import { applySketchTone, skEdges, skFadeInkMaterial } from "./sketch.ts";
import { buildSketchTrailer, buildSketchTruck, sketchWheelGeometry } from "./city-sketch/sketch-truck.ts";
// (The sketch truck's wheel, shared by every truck: made the first time one is wanted.)
const TRUCK_SKETCH_WHEEL: { geo: THREE.BufferGeometry | null } = { geo: null };
// How far the sketch has reached when the truck's body gives way to the sketch's (Truck.sketchLines).
const SK_TRUCK_SWAP = 0.85;
import { applyCraftPaper } from "./city-popup/popup-craft.ts";
import { buildPopupRamp, buildPopupTrailer, buildPopupTruck, popupWheelGeometry, ptkCabDoorMaterial, ptkRearMaterial } from "./city-popup/popup-truck.ts";
// (The pop-up truck's card wheel, shared by every truck: made the first time one is wanted.)
const TRUCK_POPUP_WHEEL: { geo: THREE.BufferGeometry | null } = { geo: null };
// How far the pop-up town has reached when the truck folds into its card body (Truck.popupCard).
const PTK_SWAP = 0.5;
// How far a card box's flaps fold down at a stop, in radians (a little short of flat against its
// walls), and how far open the rear door is when they are down (Truck.update).
const PTK_FOLD = 3.05, PTK_FOLD_BY = 0.5;
import { canBakeTextures, makeCanvas } from "./canvas.ts";
import { Batch, keepMaterialWarm, keepWarm, quadGeometry } from "./geom.ts";
import type { Quad } from "./geom.ts";
import { loadFields, saveFields } from "./snap.ts";
import { WIPE_CUT, WIPE_GLOW, WIPE_SHIP, WIPE_TRUCK, applyDriverSpot, applyWipe } from "./cutaway.ts";
import type { CutBox } from "./cutaway.ts";
import { applyLampLight } from "./atmosphere.ts";
import type { Ground } from "./ground.ts";
import { PuffSystem } from "./puffs.ts";
import { faceNormals, regionAt, toonCuts, toonRound, toonSlice } from "./toontruck.ts";
import type { ToonRegion } from "./toontruck.ts";
import { sunLights } from "./city-surreal/marvel-sun-light.ts";
import { CC, HorseTeam, drayParts, rearLamp, seatParts, spokedWheel, teamGear, vanTrim } from "./carriage.ts";
import { teamLayout } from "./truckspec.ts";
import { HORSE_COATS } from "./horse.ts";
import { RYDER_ASPECT, paintRyderLogo } from "./logos.ts";
import { drain } from "./slices.ts";
import type { Steps } from "./slices.ts";
import { HouseLeaves } from "./housedoor.ts";
import type { HouseDoor } from "./housedoor.ts";
import { LIVERIES, LIVERY_NAMES, sharpMipmaps } from "./livery.ts";
import { LEGS_IN, Ship, foldWheel, morphRing, morphSquash, ringSize, shipNose, shipPilot, shipTail } from "./ship.ts";
import { buildClayTruck, clayWheel, type ClayTruck } from "./city-putty/putty-truck.ts";
import { BARGE_SPEC, SHIP_SPECS } from "./city-scifi/ship-specs.ts";
import type { ShipPose } from "./ship.ts";
import type { ShipSpec } from "./city-scifi/ship-specs.ts";
import type { LiveryName } from "./livery.ts";
import { GATE_CTL_OUT, GATE_CTL_Y, GATE_FLAP, GATE_GAP, GATE_LEN, LEAF_HANDLE_Y, LEAF_OPEN, SPECS, TRAILER, TRUCK_MODELS, UNDERRIDE_Y, truckLayout } from "./truckspec.ts";
import type { CargoSpec, TruckModel, TruckSpec } from "./truckspec.ts";


// (shapeSteps takes a step at least every this many vertices plus one of a part: a power of two less one.)
const STEP_VERTS = 16383;
// (Steps of a look made ahead (Truck.lookAhead) taken a frame: about 2 ms of a few hundred.)
const LOOK_AHEAD_STEPS = 4;

const TC = {
  white: 0xf4f4f0, frame: 0x1c1c1f, chrome: 0xb9bdc3, black: 0x121214, grille: 0x2b2d31,
  tire: 0x1b1b1b, rim: 0xc8ccd2, hub: 0x6e7278, plywood: 0xa9845a, deck: 0x5e4f3e, alu: 0xa7acb2,
  seat: 0x2c2f36, dash: 0x25272b, cabin: 0x8c9097, reefer: 0xd9dadc, skirt: 0x8d9298, mud: 0x0e0e0e,
  tank: 0xc2c6cc, step: 0x2a2a2a, wood: 0x7a5a3a, frost: 0xdcecff, mat: 0x1a1a1a, doorIn: 0xc4c8cc,
  skin: 0xd8a47f, cup: 0xe8dcc0, lid: 0x3a2a20, tree: 0x2fbf4f, paper: 0xf2f2ea, red: 0xce1126,
};
// What of a truck's painted parts a clay truck keeps (truck.ts clayBody): all but its painted outside and what stands ahead of its
// windscreen. The chassis under its cab is drawn in to stay behind the clay.
const CLAY_KNEAD = 0.014;   // how much of the town's reach the change takes, either side of a half: about 0.35 s of driving
const CLAY_CEILING = 0.24;   // m: how far under a box's top its lining and its light end, clear of the thumb dents in the roof
const CLAY_DROPS = new Set<number>([TC.white, TC.reefer, TC.wood, TC.chrome, TC.grille, TC.step, TC.skirt, TC.mud, TC.tank, TC.alu, TC.black, TC.cabin]);
function clayInside(g: THREE.BufferGeometry, cab: TruckSpec | null, top: number): THREE.BufferGeometry | null {
  const P = g.getAttribute("position") as THREE.BufferAttribute, C = g.getAttribute("color") as THREE.BufferAttribute, ids = primIds(g), out = new Set<number>(), keep: number[] = [];
  const prim = (i: number) => (g.userData.prims || g.getAttribute("aPrim") ? ids[i] : Math.floor(i / 36));   // (a box wall's batch keeps no starts, and is all boxes)
  for (let i = 0; i < P.count; i++) if ((cab && P.getX(i) > cab.cabFront + 0.02) || CLAY_DROPS.has(tcOf(C, i))) out.add(prim(i));
  for (let i = 0; i < P.count; i++) if (!out.has(prim(i))) keep.push(i);
  if (!keep.length) return null;
  const n = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) {
    const a = g.getAttribute(k) as THREE.BufferAttribute, to = new Float32Array(keep.length * a.itemSize);
    keep.forEach((i, o) => { for (let q = 0; q < a.itemSize; q++) to[o * a.itemSize + q] = a.getComponent(i, q); });
    n.setAttribute(k, new THREE.BufferAttribute(to, a.itemSize));
  }
  const Y = n.getAttribute("position") as THREE.BufferAttribute;
  keep.forEach((i, o) => { if (Y.getY(o) > top - CLAY_CEILING && tcOf(C, i) === TC.plywood) Y.setY(o, top - CLAY_CEILING); });   // (the box's lining, under the rounded roof)
  if (cab) {
    const Q = n.getAttribute("position") as THREE.BufferAttribute, x1 = cab.cabFront - 0.35, z1 = cab.cabHW - 0.3;
    keep.forEach((i, o) => { if (tcOf(C, i) === TC.frame && Q.getX(o) > cab.frontAxle - 1.6 && Q.getY(o) < cab.cabFloor + 0.02) Q.setXYZ(o, Math.min(Q.getX(o), x1), Q.getY(o), THREE.MathUtils.clamp(Q.getZ(o), -z1, z1)); });
  }
  return n;
}
// The Ryder logo on clay, printed on it: the livery's picture multiplies what is behind it, so its white is the clay's own colour.
let clayLogo: THREE.MeshBasicMaterial | null = null;
function clayLogoMaterial(l: THREE.MeshLambertMaterial) {
  if (clayLogo) return clayLogo;
  const m = new THREE.MeshBasicMaterial({ map: l.map, blending: THREE.MultiplyBlending, transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, toneMapped: false });
  m.color.setScalar(1.12); applyDriverSpot(m);   // (Its white is a little under full.)
  return clayLogo = m;
}

// A Batch that notes where each primitive it emits starts, so the carriage can cut down or drop
// each box of a merged mesh on its own (makeCarriage): built, its geometry's userData.prims holds
// the starts (and a toon's slicing carries them on as the aPrim attribute: primIds).
class PartBatch extends Batch {
  private starts: number[] = [];
  box(...a: Parameters<Batch["box"]>) { this.starts.push(this.vertexCount); super.box(...a); }
  boxR(...a: Parameters<Batch["boxR"]>) { this.starts.push(this.vertexCount); super.boxR(...a); }
  cyl(...a: Parameters<Batch["cyl"]>) { this.starts.push(this.vertexCount); super.cyl(...a); }
  cone(...a: Parameters<Batch["cone"]>) { this.starts.push(this.vertexCount); super.cone(...a); }
  prim() { this.starts.push(this.vertexCount); }   // (a primitive drawn from triangles: tri)
  build(material: THREE.Material) {
    const starts = this.starts, m = super.build(material);
    this.starts = [];
    if (m) m.geometry.userData.prims = Int32Array.from(starts);
    return m;
  }
}
// Each vertex's primitive (0 for a geometry not built by a PartBatch: it counts as one).
function primIds(g: THREE.BufferGeometry): ArrayLike<number> {
  const a = g.getAttribute("aPrim") as THREE.BufferAttribute | undefined;
  if (a) return a.array;
  const n = g.getAttribute("position").count, out = new Float32Array(n), S = g.userData.prims as Int32Array | undefined;
  if (S) for (let k = 0; k < S.length; k++) out.fill(k, S[k], k + 1 < S.length ? S[k + 1] : n);
  return out;
}
// (Before a toon's slicing replaces a geometry: its primitives go with it as an attribute.)
function keepPrims(g: THREE.BufferGeometry) {
  if (g.userData.prims && !g.getAttribute("aPrim")) g.setAttribute("aPrim", new THREE.BufferAttribute(primIds(g) as Float32Array, 1));
}

// The roll-up door's pull strap: how far outside the door plane it hangs, and the height above
// the street its end hangs at when the door is fully open.
export const STRAP_X = 0.04, STRAP_END = 1.7;
const STRAP_COLOR = 0xff6a13, STRAP_GLOW = 0xb04a10;
export interface DoorGeom { x: number; floor: number; open: number; lv: number; strap: number }


// The exhaust's puffs (puffs.ts PuffSystem.emit), in the truck's frame: launched at `vel` (a pipe's
// blow out sideways from its tip, briskly enough to stay clear of the box as it swings through a
// turn, forwards or backing into a bay; test/exhaust.ts), a light idle trickle or bigger, darker
// ones under acceleration (or braking in reverse).
export const PUFF_VEL = { pipe: [-0.3, 0.25, 3.6], stack: [-0.6, 1.1, 0] } as const;
export const PUFF_IDLE = { color: 0x8e8e90, size: 0.26, life: 1.2 }, PUFF_HARD = { color: 0x4c4c4e, size: 0.42, life: 1.6 };
const PUFF_CLAY = { idle: 0xc4bbae, hard: 0x8c837c, rate: 5, rise: 1.1 };   // a clay truck's: their colours, how many a second under acceleration, few enough that each lump shows, and how much faster they rise (m/s)
// Where a pipe's puffs leave it, in the truck's frame: just past its tip (PIPE_MOUTH), the pipe
// running out under the bed, ahead of the rear wheels, to a tip just past the bed's side.
export const PIPE_MOUTH = 0.03;
const HORN_R0 = 0.3, HORN_LEN = 0.6, HORN_W = 0.16;   // m: the horn lines' start out from their fan's origin (past the truck), their length and width (honk)
const HULL_MID = 1.8;            // m: the middle of a flying truck's body, which it banks and pitches about
const FLATBED_LOAD_TOP = 3.3;   // m: as high as a flatbed's load stands above its deck (a box body's roof)
// m: a day cab's side extenders, back from its cab's back, and its stacks behind the cab: how far
// back, their radius, out to either side, and up to (buildTractorExtras; hornBoxes clears them)
const EXTENDER_LEN = 0.25, STACK_BACK = 0.14, STACK_R = 0.075, STACK_Z = 1.0, STACK_TOP = 4.05;
export function pipeMouth(s: TruckSpec): [number, number, number] {
  return [Math.max(...s.rearAxles) + s.wheelR + 0.5, 0.45, (s.cargo ? s.cargo.hw : s.cabHW) + 0.03 + PIPE_MOUTH];
}

// The cab's dome light fills a box that stops CAB_DOME_IN (m) inside the cab's shell, and each face is
// tested against it CAB_DOME_OFF (m) nearer the cab's middle, along the axes it faces (cabLight). The
// walls and the door are 0.07 thick and the dashboard starts 0.08 in, so the walls' inner faces and
// the dashboard are lit, and the edges round the door and the windows are not. A cartoon cab's
// rounded wall, facing 45 degrees off, still moves in by 0.014.
const CAB_DOME_IN = 0.073, CAB_DOME_OFF = 0.02;

// The pieces each roll-up door slat is cut into across the door (layoutSlats).
const SLAT_COLS = 12;
// m: the trailer's upper coupler plate, which turns and pitches on the fifth wheel (poseTrailer), and
// how far a trailer axle rides up or down on its springs (standOn).
export const KINGPIN_Y = TRAILER.floor - 0.18;
const AXLE_TRAVEL = 0.1;

// Shared across every truck: materials, livery textures, the unit wheel geometry.
export class TruckKit {
  paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  // The same paint for the instanced parts (the wheels, the spokes, a team's horses). three.js picks
  // a material's program again whenever the material moves between an instanced and a plain mesh,
  // which one shared material did twice a frame.
  paintInstanced = new THREE.MeshLambertMaterial({ vertexColors: true });
  livery = {} as Record<LiveryName, THREE.MeshLambertMaterial>;
  // The rear doors carry the livery outside and are plain inside. doorInside is the face turned
  // into the box, which a trailer's swing doors also show lying open against its side. A roll-up
  // door's inside, slatInside, takes neither the dome light nor the lamp pools, which lit it as
  // bright as a lamp once it was rolled up under the roof.
  doorInside: THREE.MeshLambertMaterial;
  slatInside: THREE.MeshLambertMaterial;
  wheelGeo: THREE.BufferGeometry;
  private liveriesPainted = false;
  constructor() {
    // (Each texture's canvas comes with paintLiveries, on the first frame.)
    for (const name of LIVERY_NAMES) {
      const tex = new THREE.Texture();
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      this.livery[name] = sharpMipmaps(new THREE.MeshLambertMaterial({ map: tex }));
    }
    this.doorInside = new THREE.MeshLambertMaterial({ color: TC.doorIn, side: THREE.BackSide });
    this.slatInside = new THREE.MeshLambertMaterial({ color: TC.doorIn, side: THREE.BackSide });
    for (const m of [this.paint, this.paintInstanced, this.doorInside, ...Object.values(this.livery)]) { applyDriverSpot(m); applyLampLight(m); }   // cutaway.ts, atmosphere.ts
    applyDriverSpot(this.slatInside);
    for (const m of [this.paint, this.paintInstanced, this.doorInside, this.slatInside, ...Object.values(this.livery)]) sunLights(m);   // (the sun that the driver takes in Otherwise: city-surreal/marvel-sun-light.ts)
    for (const m of [this.paint, this.paintInstanced, this.doorInside, this.slatInside, ...Object.values(this.livery)]) { applySketchTone(m); applyCraftPaper(m); if (m !== this.paintInstanced) applyWipe(m, WIPE_TRUCK, m === this.paint); }   // (the wheels, which the ship has too, are never cut) (in the sketch city: sketch.ts; in the pop-up town: city-popup/popup-craft.ts)
    // Unit wheel (radius 1, real width), axis along z; scaled per truck by the instance matrix.
    const w = new Batch();
    w.cyl(0, 0, 0, 1, 0.28, TC.tire, 14, Math.PI / 2);
    w.cyl(0, 0, 0, 0.62, 0.3, TC.rim, 12, Math.PI / 2);
    w.cyl(0, 0, 0, 0.24, 0.33, TC.hub, 8, Math.PI / 2);
    for (let k = 0; k < 4; k++) { // lug blocks on both faces, so rotation reads on the wall
      const a = k * Math.PI / 2;
      w.box(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0, 0.13, 0.13, 0.34, TC.hub);
    }
    this.wheelGeo = w.build(this.paint)!.geometry;
    this.wheelGeo.userData.shared = true;
  }
  // Paint the liveries into their textures, once canvases exist (canvas.ts): the scene calls this
  // on its first frame, before the first render.
  paintLiveries() {
    this.paintSwoops();
    if (this.liveriesPainted || !canBakeTextures()) return;
    for (const name of LIVERY_NAMES) {
      const [w, h, lx, ly, lh] = LIVERIES[name], { canvas, g } = makeCanvas(w, h);
      g.fillStyle = "#" + TC.white.toString(16).padStart(6, "0"); g.fillRect(0, 0, w, h);
      paintRyderLogo(g, lx, ly, lh);
      const tex = this.livery[name].map!;
      tex.image = canvas; tex.needsUpdate = true;
    }
    this.liveriesPainted = true;
  }
  // The atomic truck's liveries (Truck.applyLivery): each panel's Ryder livery as it always is, with
  // an aqua swoop over it along the panel's foot that sweeps up at the far end, clear of the logo.
  // The swoop is drawn in along its length as the truck turns atomic, from the panel's left edge,
  // in ATOMIC_SWOOP_STEPS steps, each a material shared by every truck at that step (so the baked
  // trucks still share them). Each draws the livery's own texture with the swoop's over it
  // (applySwoop). The swoops' textures are painted once canvases exist (paintSwoops, from
  // paintLiveries too).
  private swoopTex = {} as Record<LiveryName, THREE.Texture>;
  private swoopMats = new Map<string, THREE.MeshLambertMaterial>();
  private swoopsPainted = false;
  swoopLivery(name: LiveryName, step: number) {
    const key = `${name}/${step}`;
    let m = this.swoopMats.get(key);
    if (m) return m;
    const tex = this.swoopTexture(name);
    m = sharpMipmaps(new THREE.MeshLambertMaterial({ map: this.livery[name].map }));
    applySwoop(m, tex, step / ATOMIC_SWOOP_STEPS);
    applyDriverSpot(m); applyLampLight(m); applySketchTone(m); applyCraftPaper(m);
    this.swoopMats.set(key, m);
    this.paintSwoops();
    return m;
  }
  // A livery's swoop texture, made at first use and painted once there are any (paintSwoops).
  private swoopTexture(name: LiveryName) {
    let tex = this.swoopTex[name];
    if (!tex) { tex = this.swoopTex[name] = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
    return tex;
  }
  private paintSwoops() {
    if (this.swoopsPainted || !canBakeTextures() || !Object.keys(this.swoopTex).length) return;
    this.swoopsPainted = true;
    const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
    for (const name of LIVERY_NAMES) {
      const [w, h, lx, ly, lh] = LIVERIES[name], { canvas, g } = makeCanvas(w, h);
      // (The swoop keeps clear of the logo by a margin: along the panel's foot below it, sweeping up
      // the far end only beyond its right edge.)
      const mg = 0.06 * h, right = lx + lh * RYDER_ASPECT + mg, top = Math.max(0.8 * h, ly + lh + mg), bot = Math.min(h, top + 0.1 * h);
      const x0 = Math.max(right, 0.68 * w), up = x0 > 0.9 * w ? top : 0.25 * h;   // (no room past the logo: level to the end)
      g.clearRect(0, 0, w, h);
      g.beginPath(); g.moveTo(0, top); g.lineTo(x0, top); g.quadraticCurveTo(w - 0.1 * (w - x0), top, w, up);
      g.lineTo(w, up + (bot - top)); g.quadraticCurveTo(w - 0.1 * (w - x0), bot, x0, bot); g.lineTo(0, bot); g.closePath();
      g.fillStyle = hex(ATOMIC_FIN); g.fill();
      const tex = this.swoopTexture(name);
      tex.image = canvas; tex.needsUpdate = true;
    }
  }
  // On the first frame, after paintLiveries (longday.ts): the liveries sent to the GPU, and the
  // materials only another truck shows (a parked one's doors, a van's, the baked trucks' glass, which
  // the truck's own glass doesn't warm where it is a cartoon or a carriage, and their wheels, which the
  // truck draws in instances and a baked truck does not: fleet.ts) kept warm (geom.ts keepWarm).
  warm(r: THREE.WebGLRenderer, parent: THREE.Object3D) {
    for (const m of Object.values(this.livery)) if (m.map?.image) r.initTexture(m.map);
    for (const m of [this.doorInside, this.slatInside, this.vanPaint, Object.values(this.livery)[0], glassMaterial(), this.paintInstanced, this.swoopLivery(LIVERY_NAMES[0], ATOMIC_SWOOP_STEPS)]) keepMaterialWarm(parent, m);
  }
  // The carriages' spoked wheel (carriage.ts spokedWheel) and the plain paint of a van's back doors,
  // made the first time a truck is a carriage.
  private spoke: THREE.BufferGeometry | null = null;
  get spokeGeo() {
    if (!this.spoke) { const b = new Batch(); spokedWheel(b); this.spoke = b.build(this.paint)!.geometry; this.spoke.userData.shared = true; }
    return this.spoke;
  }
  private van: THREE.MeshLambertMaterial | null = null;
  get vanPaint() {
    if (!this.van) { this.van = new THREE.MeshLambertMaterial({ color: CC.van }); applyDriverSpot(this.van); applyLampLight(this.van); }
    return this.van;
  }
}

const HEAD_TOON_OFF = new THREE.Color();
class LightSet {
  readonly mats = {
    head: new THREE.MeshBasicMaterial({ color: 0x77776a, vertexColors: true }),   // (Its parts are white but for a carriage's rear lamp's side window, carriage.ts rearLamp.)
    tail: new THREE.MeshBasicMaterial({ color: 0x4a0606 }),
    reverse: new THREE.MeshBasicMaterial({ color: 0x5a5a5a }),
    sigL: new THREE.MeshBasicMaterial({ color: 0x5a3a00 }),
    sigR: new THREE.MeshBasicMaterial({ color: 0x5a3a00 }),
    clrA: new THREE.MeshBasicMaterial({ color: 0x5a3a00 }),
    clrR: new THREE.MeshBasicMaterial({ color: 0x3a0505 }),
    gauge: new THREE.MeshBasicMaterial({ color: 0x9fb4c8 }),
  };
  constructor() { for (const m of Object.values(this.mats)) applyWipe(m, WIPE_TRUCK); }
  // `toon` says how cartoonish the truck is. Its big round headlamps are cream when off. `carriage`
  // says how much it is a carriage: its lamps burn a warm yellow, and are a dull brass when out. Its
  // one oil lamp behind (carriage.ts rearLamp, its lens on the tail material, the truck's own tail
  // lamps dropped) burns a deep warm red with the others, is dark ruby when out, and has no brake
  // light. A carriage's lit lamps look `flame` of their full brightness, as Truck.flame sets it. The
  // colour is scaled by flame^2.2, since the screen shows a colour's linear value through that gamma.
  set(head: boolean, brake: boolean, reverse: boolean, sigL: boolean, sigR: boolean, toon: number, carriage: number, flame = 1) {
    const m = this.mats, lin = flame ** 2.2;
    if (head) m.head.color.setHex(0xfffff0).lerp(HEAD_TOON_OFF.setHex(CC.lampOn), carriage).multiplyScalar(1 + (lin - 1) * carriage);
    else m.head.color.setHex(0x77776a).lerp(HEAD_TOON_OFF.setHex(0xfff3c8), toon).lerp(HEAD_TOON_OFF.setHex(CC.lampOff), carriage);
    m.tail.color.setHex(carriage >= 0.5 ? (head ? CC.rubyOn : CC.rubyOff) : brake ? 0xff2020 : head ? 0xa01010 : 0x4a0606);
    if (carriage >= 0.5 && head) m.tail.color.multiplyScalar(lin);
    m.reverse.color.setHex(reverse ? 0xffffff : 0x5a5a5a);
    m.sigL.color.setHex(sigL ? 0xffaa00 : 0x5a3a00);
    m.sigR.color.setHex(sigR ? 0xffaa00 : 0x5a3a00);
    m.clrA.color.setHex(head ? 0xffaa00 : 0x5a3a00);
    m.clrR.color.setHex(head ? 0xdd1010 : 0x3a0505);
    m.gauge.color.setHex(head ? 0xbfe6ff : 0x9fb4c8);
  }
}
// FLAME sets a carriage's oil lamps' flicker (Truck.flicker). `waver` is how far their flame always
// wavers and `gutter` how far it gutters at most, as shares of full brightness. `ride` is how much of
// the gutter the ride shakes out of it at `fast` m/s and over. `hard` is the vertical acceleration
// that makes a full jolt, in m/s^2. `settle` is how many seconds a jolt takes to die away.
const FLAME = { waver: 0.15, gutter: 0.75, ride: 0.7, fast: 8, hard: 0.8, settle: 0.35 };
type LightKey = Exclude<keyof LightSet["mats"], "gauge">;
const BRAKE_LAMP_HOLD = 0.5;   // s: how long the brake lamps stay on past the last of its braking
const LIGHT_KEYS: LightKey[] = ["head", "tail", "reverse", "sigL", "sigR", "clrA", "clrR"];

interface WheelSlot { x: number; z: number; steer: boolean; trailer: boolean; r: number }
// A part of a mesh the cartoon grows from nothing or shrinks to nothing (makeToon): its vertices
// from `start`, `count` of them, and its middle.
interface ToonPart { start: number; count: number; c: THREE.Vector3 }


type TruckSave = { f: Record<string, unknown>; x: number; z: number; y: number; pitch: number };
// The straps over a load (each truck its own: it glows with the truck's headlights). One kept
// warm in the scene from the start (keepStrapsWarm; geom.ts keepWarm): the first load strapped
// down would otherwise draw them for the first time.
// The windows' see-through tint (every truck's own; the parked and traffic trucks' baked glass
// shares one: fleet.ts).
const RING_CLEAR = 0.45;   // m from the plane that parts a truck from its ship to the ring of light
function glassMaterial() { const m = new THREE.MeshBasicMaterial({ color: 0x1d2a3a, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); applyWipe(m, WIPE_TRUCK); return m; }
function strapMaterial() { const m = new THREE.MeshLambertMaterial({ color: STRAP_COLOR }); applyDriverSpot(m); applyLampLight(m); return m; }
export function keepStrapsWarm(scene: THREE.Object3D) { const b = new Batch(), m = strapMaterial(); b.box(0, 0, 0, 1, 1, 1, 0xffffff); keepWarm(scene, b.build(m)!.geometry, m); }

// ---- The whimsy's cartoon look ------------------------------------------------------------
// In and near the whimsy city (CountryRoad.themeAt) every truck goes cartoonish, by `toon`
// (0..1): soft and chunky, its cab, hood, box or trailer rounded off at their edges and puffed
// out (toontruck.ts), its hood shorter, big round headlamps on its nose, its tyres fat on pink
// rims, its trim in the whimsy's colours (frame and grille plum, chrome gold, tank mint), its
// ride bouncier and its puffs little pastel clouds. The box's back is rounded at its edges like
// the rest, its doors and lamps with it, but the middle of the back, the floor, the wheels and the
// crew's places stay where they are, so it docks, loads and swaps the same. It is built as morph
// targets (makeToon), so it fades in and out continuously.
const TOON_TRIM: [number, number][] = [
  [TC.frame, 0x5a2a7a], [TC.mud, 0x3a1a5a], [TC.chrome, 0xffc94a], [TC.tank, 0x6fe0e8], [TC.grille, 0x6a3a8a],
  [TC.step, 0x5a2a7a], [TC.black, 0x3a1a5a], [TC.skirt, 0xff7fb5], [TC.alu, 0xf3e07a],
];
const TOON_RIM = 0xff7fb5, TOON_PUFFS = [0xffb8de, 0xd9b8ff, 0xb8f0e0, 0xfff0a8];
const TOON_HOOD = 0.7, TOON_CAB = 1.2;   // (These are the hood's length and the cab's height, as a cartoon's.)
// toonRegions gives the shells a model's cartoon rounds off, in the truck's frame (x forward from the rear axle).
// The rear frame, its lamps and a trailer's doors stand up to REAR_REACH behind a box's end, and
// they round with the box's profile.
const REAR_REACH = 0.15;
function toonRegions(s: TruckSpec): ToonRegion[] {
  const R: ToonRegion[] = [];
  const conv = s.cab !== "cabover";
  R.push({ x0: s.cabBack, x1: s.cabFront, y0: s.cabFloor - 0.1, y1: s.cabTop + 0.06, hw: s.cabHW, top: 1.0, bottom: 0, front: 0.7, back: 0.55, side: 0.75,
    frontFrom: conv ? s.hoodTop : undefined, pillow: 0.09 });
  if (conv) R.push({ x0: s.cabFront, x1: s.noseFront + 0.12, y0: 0.3, y1: s.hoodTop, hw: s.cabHW + 0.08, top: 0.72, bottom: 0.18, front: 0.72, back: 0, side: 0.55, pillow: 0.09 });
  const c = s.cargo;
  if (c?.kind === "box") R.push({ x0: c.x0, x1: c.x1, y0: c.floor - 0.12, y1: c.top, hw: c.hw, top: 0.9, bottom: 0, front: 1.0, back: 0, side: 0.8, pillow: 0.08, reach: REAR_REACH });
  return R;
}
// ---- The Victorian city's carriages ---------------------------------------------------------------
// In and near the Victorian city (CountryRoad.themeAt) every truck becomes a horse-drawn carriage,
// by `carriage` (0..1), built as morph targets the first time it is wanted (makeCarriage). Its cab is
// cut down to an open seat: the roof, glass, hood and modern trim shrink away, and what stays (the
// cab's sides to its belt line, the floor to the dashboard, the steps and grab handles the crew climb
// by, the driver's door) takes the carriage's colours (CARRIAGE_RECOLOR). The box, its floor, back,
// doors, ramp and lift gate stay where they are, so loading and the dome lights are untouched; its
// livery shrinks away from a painted body. carriage.ts grows the rest: the seat, lamps, panelling,
// wheels and the team.
const CARRIAGE_RECOLOR: [number, number][] = [
  [TC.white, CC.van], [TC.frame, CC.woodDark], [TC.alu, CC.wood], [TC.chrome, CC.brass], [TC.black, CC.woodDark], [TC.step, CC.woodDark], [TC.hub, CC.woodDark],
];
const TC_COLORS = Object.values(TC).map((h) => [new THREE.Color(h), h] as const);
// The truck colour (TC) a vertex has, or -1.
function tcOf(C: THREE.BufferAttribute | undefined, i: number) {
  if (!C) return -1;
  for (const [c, h] of TC_COLORS) if (Math.abs(c.r - C.getX(i)) + Math.abs(c.g - C.getY(i)) + Math.abs(c.b - C.getZ(i)) < 2e-3) return h;
  return -1;
}
// A primitive's box in the truck's (or trailer's) frame.
interface PrimBox { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
// What the carriage does to a primitive: keep it as it is (clipped to x <= X and y <= Y, Infinity
// for neither) or drop it (null: it shrinks to its middle).
type CarriageCut = [number, number] | null;
const KEEP: CarriageCut = [Infinity, Infinity];

// ---- The fair town's atomic truck -----------------------------------------------------------------
// In and near the fair town (CountryRoad.themeAt) every truck turns into an atomic-age truck, by
// `atomic` (0..1), built as morph targets as the cartoon is (makeAtomic). Its cab rounds into a
// bubble, glass and all; a hood rounds into a bullet nose; the front edges of its box or trailer
// round off; its trim takes the fair's colours (ATOMIC_TRIM) and its rims turn aqua. Tail fins sweep
// up out of the roof's edges towards the back of its box or trailer, skirts cover its rear wheels,
// and a gold rocket stands on a hood (atomicParts). An aqua swoop is drawn in along its liveries
// (TruckKit.swoopLivery). The box's back stays square and nothing stands behind it, so it docks and
// loads the same.
const ATOMIC_TRIM: [number, number][] = [
  [TC.frame, 0x2a3440], [TC.mud, 0x1c2228], [TC.chrome, 0xeef2f6], [TC.tank, 0xeef2f6], [TC.grille, 0xeef2f6],
  [TC.step, 0x2a3440], [TC.black, 0x22282e], [TC.skirt, 0x6ec8c4], [TC.alu, 0xf4f4f0],
];
// The atomic cab's and hood's roundings (atomicRegions): the cab's as fractions of its height, the
// hood's in metres. Larger ones fold the door's edge, the mirrors and the hood into creases.
const ATOMIC_CAB = { top: 0.55, front: 0.5, side: 0.45 }, ATOMIC_HOOD = { top: 0.35, bottom: 0.2, front: 0.45, side: 0.35 };
const ATOMIC_STRIPS = [0, 0.2, 0.4, 0.6, 0.8];   // (where its bands are cut, finer than the cartoon's: toonCuts)
const ROCKET = 0.45, ROCKET_PITCH = 0.2;   // the hood rocket's length nose to tail (m), and how far its nose points up (rad): atomicParts
// The hood rocket's profile, tail to nose: [along it, as a fraction of its length; its radius, as a
// fraction of the widest]. A chrome ring at the tail, a long swelling body, an ogive nose.
const ROCKET_PROFILE: [number, number][] = [[0, 0.5], [0.05, 0.62], [0.06, 0.7], [0.2, 0.92], [0.38, 1], [0.55, 0.96], [0.7, 0.82], [0.82, 0.6], [0.91, 0.36], [0.97, 0.14], [1, 0]];
const ATOMIC_RIM = 0x6ec8c4, ATOMIC_FIN = 0x6ec8c4, ATOMIC_GOLD = 0xe0b450, ATOMIC_CORAL = 0xf08a6e;   // (aqua trim, the rocket's gold, the fins' lamps' coral)
// The tail fins (atomicParts). A fin's section, outer side first: [in from the body's side (m), up
// (a fraction of its height)]. Its outer face rises from the upper half of the roof's rounded edge,
// above the livery, and its inner face sweeps down onto the roof in a concave flank. FIN_BANDS
// colours the faces between those points: white with an aqua cap on the outer face and the crest.
const FIN_SECTION: [number, number][] = [[0.12, 0], [0.13, 0.6], [0.15, 1], [0.3, 1], [0.34, 0.6], [0.42, 0.25], [0.65, 0]];
const FIN_BANDS = [TC.white, ATOMIC_FIN, ATOMIC_FIN, TC.white, TC.white, TC.white];
// A fin's height at its back (m), on a 16 ft box, a longer box and a trailer; how
// steeply it rises towards the back (its height goes as this power of the way along it); how far
// behind the body's front it starts (m: past the front's rounding, atomicRegions).
const FIN_H = { short: 0.7, long: 0.8, trailer: 0.85 }, FIN_RISE = 2.2, FIN_FRONT = 0.9;
// The fin's end cap: how far its aqua bevel draws the outline in, and how far inside that the
// lamp's lens stands (m).
const FIN_CAP = { bevel: 0.045, lens: 0.035 };
// The swoop is drawn in over `atomic` from ATOMIC_SWOOP_FROM to ATOMIC_SWOOP_TO, in ATOMIC_SWOOP_STEPS
// steps (TruckKit.swoopLivery).
const ATOMIC_SWOOP_STEPS = 16, ATOMIC_SWOOP_FROM = 0.15, ATOMIC_SWOOP_TO = 0.85;
// applySwoop draws the swoop's texture `tex` over the material's map, as far along the panel from its
// left edge as `reveal` (0..1) says, its front edge a soft fifth of the panel.
function applySwoop(mat: THREE.MeshLambertMaterial, tex: THREE.Texture, reveal: number) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.swoopMap = { value: tex }; shader.uniforms.swoopReveal = { value: reveal };
    shader.fragmentShader = shader.fragmentShader.replace("void main() {", "uniform sampler2D swoopMap;\nuniform float swoopReveal;\nvoid main() {")
      .replace("#include <color_fragment>", `#include <color_fragment>
  #ifdef USE_MAP
    vec4 sw = texture2D( swoopMap, vMapUv );
    diffuseColor.rgb = mix( diffuseColor.rgb, sw.rgb, sw.a * clamp( ( swoopReveal * 1.2 - vMapUv.x ) / 0.2, 0.0, 1.0 ) );
  #endif`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|swoop";
  return mat;
}
// atomicRegions gives the shells the atomic truck rounds off, as toonRegions does the cartoon's:
// the cab's top and front by most of its height, so the windscreen bends back over it.
function atomicRegions(s: TruckSpec): ToonRegion[] {
  const R: ToonRegion[] = [], conv = s.cab !== "cabover", h = s.cabTop - s.cabFloor;
  R.push({ x0: s.cabBack, x1: s.cabFront, y0: s.cabFloor - 0.1, y1: s.cabTop + 0.06, hw: s.cabHW, top: ATOMIC_CAB.top * h, bottom: 0, front: ATOMIC_CAB.front * h, back: 0.3, side: ATOMIC_CAB.side,
    frontFrom: conv ? s.hoodTop : s.cabFloor + 0.6, pillow: 0.02 });
  if (conv) R.push({ x0: s.cabFront, x1: s.noseFront + 0.12, y0: 0.3, y1: s.hoodTop, hw: s.cabHW + 0.08, ...ATOMIC_HOOD, back: 0, pillow: 0.02 });
  const c = s.cargo;
  if (c?.kind === "box") R.push({ x0: c.x0, x1: c.x1, y0: c.floor - 0.12, y1: c.top, hw: c.hw, top: 0.4, bottom: 0, front: 0.9, back: 0, side: 0.4, pillow: 0, reach: REAR_REACH });
  return R;
}
const ATOMIC_TRAILER: ToonRegion[] = [{ x0: TRAILER.rear, x1: TRAILER.front, y0: 1.25 - 0.12, y1: 4.1, hw: 1.3, top: 0.4, bottom: 0, front: 0.9, back: 0, side: 0.4, pillow: 0, reach: REAR_REACH }];
// A look made as morph targets (morphLook): the cartoon or the atomic truck. `warp` moves a point
// of the truck's frame (or the trailer's) to where the look has it; `keep` holds a vertex in place
// (raised by `lift`); `trim` recolours; `out` collects each mesh and its morph target's index.
interface LookSpec {
  tag: "toon" | "atomic";
  warp: (p: THREE.Vector3, trailer: boolean) => THREE.Vector3;
  keep: (v: THREE.Vector3, C: THREE.BufferAttribute | undefined, i: number, trailer: boolean) => boolean;
  lift: number;
  trim: [number, number][];
  out: [THREE.Mesh, number][];
}

// A look's keep for the reefer's fridge unit, over the cab: it holds its place (a vertex of its
// colours just in front of the box's top).
function fridgeKeep(s: TruckSpec, fridge: THREE.Color[]) {
  const cg = s.cargo;
  return (v: THREE.Vector3, C: THREE.BufferAttribute | undefined, i: number, trailer: boolean) =>
    !trailer && !!cg && s.reefer === true && v.x > cg.x1 - 0.01 && v.x < cg.x1 + 0.5 && v.y > cg.top - 1.0 && !!C && fridge.some((u) => Math.abs(u.r - C.getX(i)) + Math.abs(u.g - C.getY(i)) + Math.abs(u.b - C.getZ(i)) < 2e-3);
}
const TRAILER_REGION: ToonRegion[] = [{ x0: TRAILER.rear, x1: TRAILER.front, y0: 1.25 - 0.12, y1: 4.1, hw: 1.3, top: 0.95, bottom: 0, front: 1.2, back: 0, side: 0.85, pillow: 0.08, reach: REAR_REACH }];

// (These are cabPlace's scratch rows, per axis: where each rounded band starts, its radius, the point,
// and how far into its band the point is.)
const PLACE_ST = [0, 0, 0], PLACE_RD = [0, 0, 0], PLACE_AM = [0, 0, 0], PLACE_D = [0, 0, 0];
export class Truck {
  readonly spec: TruckSpec;
  readonly root = new THREE.Group();   // world pose
  readonly body = new THREE.Group();   // suspension bob and pitch
  readonly anchors = {
    driverEye: new THREE.Object3D(), passengerEye: new THREE.Object3D(), tablet: new THREE.Object3D(),
    cabDoorGround: new THREE.Object3D(), rearGround: new THREE.Object3D(), cargoSill: new THREE.Object3D(),
  };
  // Motion state (drive() integrates it; phase 4 may set it directly).
  speed = 0; accel = 0; steer = 0; distance = 0; heading = 0;
  // Controls.
  hazards = false; signal: -1 | 0 | 1 = 0; engineOn = true; reversing = false;
  // Headlights (and with them the tail and marker lamps' glow): set per frame by the scene, after
  // the ticks that update the truck, so a change shows at once rather than at the next update.
  private head = false;
  get headlights() { return this.head; }
  set headlights(on: boolean) { if (on !== this.head) { this.head = on; this.applyLights(0); } }
  rearDoor = 0; ramp = 0; liftgate = 0; liftgateDrop = 0; cabDoor = 0; trailerLeafL = 0; trailerLeafR = 0;   // (the swing doors: 0 shut .. 1 round against the side, LEAF_OPEN)
  trailerYaw = 0;
  hull: Hull | null = null;   // (flying: how its body is drawn, flight.ts Hull. Its root stays where it is)
  ship: ShipPose | null = null;   // (in a flown town, and on the road by it: how it stands as the ship it turns into, ship.ts. A truck is one with a body for it)
  private shipBody: Ship | null = null; private barge: Ship | null = null;   // (a tractor's trailer is a ship of its own: the barge)
  private ownParts = new Map<THREE.Object3D, THREE.Object3D[]>();   // (its body's own parts, and its trailer's, while a ship stands in for them: poseShip)
  trailerPitch = 0;   // (the trailer's pitch off the tractor's, about its kingpin: standOn)
  trailerRoll = 0;    // (the trailer's roll about its length that holds it level across: standOn)
  trailerLift = [0, 0];   // (each trailer axle's lift on its springs, in TRAILER.axles' order: standOn)
  interiorView = false;
  private boxParent: THREE.Object3D | null = null; private boxSpec: CargoSpec | null = null;
  private ivTmp = new THREE.Vector3(); private ivTmp2 = new THREE.Vector3();
  cutaway = false;                     // hide the box's street-side wall (camera interior cutaway)
  private nearWall: THREE.Group | null = null;

  private lights = new LightSet();
  private glass = glassMaterial();
  private wheels: THREE.InstancedMesh;
  // toon is how cartoonish the truck is (0..1; see toonWarp), and the scene sets it each frame; toonMeshes
  // holds the meshes with a cartoon shape to morph to.
  toon = 0;
  private toonShown = 0;
  private toonMade = false;
  private toonMeshes: [THREE.Mesh, number][] = [];
  // atomic is how much the truck is the fair town's atomic truck (0..1; see makeAtomic), and the
  // scene sets it each frame; atomicMeshes holds each mesh with an atomic shape and its target's index.
  atomic = 0;
  private atomicShown = 0;
  private atomicMade = false;
  private atomicMeshes: [THREE.Mesh, number][] = [];
  private atomicR: ToonRegion[];   // (the shells the atomic truck rounds off: atomicRegions)
  private liveryMeshes: [THREE.Mesh, LiveryName][] = [];   // (the panels the atomic livery swaps onto: applyLivery)
  private liveryStep = 0;
  // The parts are cut into strips for the looks that bend them (sliceParts): cut says for which
  // ([cartoon, atomic]), null while they are as built. unsliced holds each cut part's geometry as built.
  private cut: [boolean, boolean] | null = null;
  private unsliced: [THREE.Mesh, THREE.BufferGeometry][] = [];
  // In the sketch city the truck is drawn in ink (sketchLines): each of its parts' creased edges, a
  // child of the part, so it swings with a door or a ramp. Its paint is toned by the kit (sketch.ts
  // applySketchTone). sketchInk holds the lines, made the first time they are wanted.
  private sketchInk: THREE.LineSegments[] | null = null;
  private sketchInked = false; private sketchShown = false;
  private sketchHidden: THREE.Object3D[] = [];   // (its own body's parts the sketch body stands in for)
  private sketchParts: THREE.Object3D[] = [];    // (the sketch body, and its trailer's)
  private sketchNear: THREE.Group | null = null; // (the sketch box's street-side wall)
  // In the pop-up town the truck is a card truck (popupCard), made the first time it is wanted:
  // popupHidden holds its own body's parts the card body stands in for, popupParts the card body and
  // its trailer's, popupNear the card box's street-side wall, popupFlaps the box's side flaps.
  private popupShown = false;
  private popupHidden: THREE.Object3D[] | null = null;
  private popupParts: THREE.Object3D[] = [];
  private popupNear: THREE.Group | null = null;
  private popupFlaps: THREE.Group[] = [];
  // The crew's places in the cab as each look moves them (lookAnchor, poseAnchors).
  private lookAnchors: { a: THREE.Object3D; p0: THREE.Vector3; toon: THREE.Vector3 | null; atomic: THREE.Vector3 | null }[] = [];
  private toonCol = new THREE.Color();
  private toonR: ToonRegion[];   // (the shells the cartoon rounds off: toonRegions)
  private windKey: THREE.Object3D | null = null;   // (the cartoon's wind-up key on its roof: toonKey)
  // carriage is how much the truck is a horse-drawn carriage (0..1; see makeCarriage), and the scene
  // sets it each frame; carriageMeshes holds each mesh with a carriage to morph to and the index of
  // that morph target. `hitched`: a parked fleet's carriage stands without its team, its shafts down.
  carriage = 0;
  hitched = true;
  private carriageShown = 0;
  private carriageMade = false;
  private carriageMeshes: [THREE.Mesh, number][] = [];
  private spokes: THREE.InstancedMesh | null = null;
  private team: { root: THREE.Group; shafts: THREE.Group; harness: THREE.Object3D; horses: HorseTeam; base: THREE.Matrix4; tilt: number } | null = null;
  private rearOuter: THREE.Mesh[] = [];   // (the back doors' outsides: liveried, or painted on a carriage)
  private wheelSlots: WheelSlot[] = [];
  private driverDoor = new THREE.Group();
  private rampGroup: THREE.Group | null = null;
  private liftGroup: THREE.Group | null = null;
  private liftFlap: THREE.Group | null = null;
  private trailer: THREE.Group | null = null;
  private trailerBody: THREE.Group | null = null;
  private trailerLeaves: THREE.Group[] = [];
  private slats: { geo: THREE.BufferGeometry; n: number; x: number; floor: number; track: number; open: number; halfW: number; last: number;
    lastToon: number; lastAtomic: number; strap: THREE.Mesh; strapLen: number; region: ToonRegion | null; atomicRegion: ToonRegion | null } | null = null;
  private wheelPivot = new THREE.Group();
  private steeringWheel: THREE.Mesh | null = null;
  private needle = new THREE.Group();
  private bobbleHead = new THREE.Group();
  private freshener = new THREE.Group();
  private bob = { x: 0, z: 0, vx: 0, vz: 0 };
  private tabletMat = new THREE.MeshBasicMaterial({ map: placeholderTexture() });
  private strapMat = strapMaterial();
  private tabletCanvas: { canvas: any; g: CanvasRenderingContext2D } | null = null;
  readonly exhaust: THREE.Vector3[] = [];   // (These are the exhaust's mouths in the body's frame. tools/run/views.ts films them.)
  private puffTimer = 0;
  private time = 0;
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();
  private v3 = new THREE.Vector3(); private s3 = new THREE.Vector3(); private tm = new THREE.Matrix4();
  private puffVel = new THREE.Vector3(); private puffVel2 = new THREE.Color();   // (scratch: PuffSystem.emit copies it)

  constructor(private kit: TruckKit, readonly model: TruckModel, private puffs: PuffSystem | null = null) {
    this.spec = SPECS[model];
    const s = this.spec;
    this.toonR = toonRegions(s);
    this.atomicR = atomicRegions(s);
    this.root.add(this.body);
    const paint = new PartBatch();
    const lights = this.lightBatches();
    const glass: Quad[] = [];
    const decals: Quad[] = [];

    this.buildChassis(paint, lights);
    this.buildCab(paint, lights, glass, decals);
    this.buildInterior(paint);
    if (s.cargo?.kind === "box") this.buildBox(paint, lights, s.cargo, this.body, s.reefer ?? false);
    if (s.cargo?.kind === "flatbed") this.buildFlatbed(paint, lights, s.cargo);
    if (s.cab === "daycab") this.buildTractorExtras(paint, lights);
    if (s.loader === "ramp" && s.cargo) this.buildRamp(s.cargo);
    if (s.loader === "liftgate" && s.cargo) this.buildLiftgate(paint, s.cargo);

    this.body.add(paint.build(kit.paint)!);
    this.addLights(this.body, lights);
    if (glass.length) this.body.add(new THREE.Mesh(quadGeometry(glass), this.glass));
    if (decals.length) this.body.add(new THREE.Mesh(quadGeometry(decals), kit.livery.liveryCabDoor));
    if (s.fifthWheel !== undefined) this.buildTrailer(s.fifthWheel);

    // Wheels: one instanced mesh in root space (they don't bob with the body).
    for (const x of [s.frontAxle]) for (const z of [-s.frontZ, s.frontZ]) this.wheelSlots.push({ x, z, steer: true, trailer: false, r: s.wheelR });
    for (const x of s.rearAxles) for (const z of [-s.rearZ - 0.17, -s.rearZ + 0.17, s.rearZ - 0.17, s.rearZ + 0.17])
      this.wheelSlots.push({ x, z, steer: false, trailer: false, r: s.wheelR });
    if (this.trailer) for (const x of TRAILER.axles) for (const z of [-TRAILER.rearZ - 0.17, -TRAILER.rearZ + 0.17, TRAILER.rearZ - 0.17, TRAILER.rearZ + 0.17])
      this.wheelSlots.push({ x, z, steer: false, trailer: true, r: TRAILER.wheelR });
    this.wheels = new THREE.InstancedMesh(kit.wheelGeo, kit.paintInstanced, this.wheelSlots.length);
    this.wheels.frustumCulled = false;
    this.root.add(this.wheels);
    for (const a of Object.values(this.anchors)) this.body.add(a);
    this.update(0);
  }

  // The boxes the camera's cutaway sees the truck through (cutaway.ts): the truck whole, or a
  // tractor's cab and its trailer apart, so the trailer's swing through a turn is followed.
  private cutBoxList: CutBox[] | null = null;
  get cutBoxes(): readonly CutBox[] {
    if (this.cutBoxList) return this.cutBoxList;
    const s = this.spec, c = s.cargo;
    if (this.trailer) {
      this.cutBoxList = [
        { obj: this.body, x0: -1.5, x1: this.frontX, y0: 0, y1: s.exhaust === "stack" ? STACK_TOP + 0.05 : s.cabTop, hw: s.cabHW },   // (up to the stacks' tops)
        { obj: this.trailer, x0: TRAILER.rear, x1: TRAILER.front, y0: 0, y1: TRAILER.top, hw: TRAILER.hw },
      ];
    } else {
      // (A flatbed's load stands above its deck: as high as a box body's roof.)
      const top = Math.max(s.cabTop, c ? (c.kind === "flatbed" ? FLATBED_LOAD_TOP : c.top) : 0);
      this.cutBoxList = [{ obj: this.body, x0: this.rearX, x1: this.frontX, y0: 0, y1: top, hw: Math.max(s.cabHW, c?.hw ?? 0) }];
    }
    return this.cutBoxList;
  }

  // Overall extents along x (for parking and docking), including a trailer when straight.
  get frontX() { return this.spec.noseFront + 0.05; }
  get rearX() { return this.trailer ? (this.spec.fifthWheel ?? 0) + TRAILER.rear : this.spec.cargo ? this.spec.cargo.x0 - 0.1 : -1.4; }
  get wheelbase() { return this.spec.frontAxle; }

  // The road's height under the rear axle and its grade (out of town: country.ts hills).
  setGrade(y: number, grade: number) { this.root.position.y = y; this.root.rotation.z = Math.atan(grade); }
  // The truck stood at height y under its rear axle and pitched to `grade` (setGrade), its trailer
  // pitched about its kingpin's plate (KINGPIN_Y) so that the middle of its tandem stands on
  // `ground` (a hill town's, ground.ts) where its yaw (trailerYaw) has swung it, and each of its two
  // axles lifted on its springs to the ground under it (trailerLift). With no ground, or a flat
  // one, the trailer keeps the tractor's pitch, as on the country road's hills.
  //
  // A trailer point X along it from the kingpin, at the road (y 0), stands at height
  // y + (fw + u cos(yaw)) sin t + (k (1 - cos p) + X sin p) cos t, with u = X cos p + k sin p, t the
  // tractor's pitch and k the plate's height. For the tandem's middle (X = -Lk) that height is the
  // ground's when A sin p + B cos p = -C, which is solved in closed form. At a level stop t and the
  // ground's offset are 0, so p is exactly 0. The trailer is then rolled so that it stands level
  // across where the tractor's pitch would tip it (trailerRoll, poseTrailer). The middle's ground is
  // read first where it stands unpitched and then where the first solve's pitch puts it, which is
  // solved a second time. Each axle's lift takes up the difference with the vertical curve's own
  // bend (test/hills.ts check 13 and its turns at the steepest connector).
  standOn(y: number, grade: number, ground: Ground | null) {
    this.setGrade(y, grade);
    this.trailerPitch = this.trailerRoll = this.trailerLift[0] = this.trailerLift[1] = 0;
    if (!this.trailer || !ground || ground.flat) return;
    const fw = this.spec.fifthWheel ?? 0, Lk = TRAILER.kingpinToAxles, k = KINGPIN_Y, h = this.heading, th = h + this.trailerYaw, P = this.root.position;
    let off = ground.at(P.x + Math.cos(h) * fw - Math.cos(th) * Lk, P.z - Math.sin(h) * fw + Math.sin(th) * Lk) - y;
    const t = Math.atan(grade), st = Math.sin(t), ct = Math.cos(t), cy = Math.cos(this.trailerYaw);
    if (st === 0 && off === 0) return;
    const A = Lk * ct - k * cy * st, B = Lk * cy * st + k * ct, R = Math.hypot(A, B), phi = Math.atan2(B, A);
    this.trailerPitch = Math.asin(THREE.MathUtils.clamp(-(off - fw * st - k * ct) / R, -1, 1)) - phi;
    this.trailerRoll = Math.atan(grade * Math.sin(this.trailerYaw));
    this.poseTrailer(); this.root.updateMatrix();
    // (Solved again with the ground where the pitched middle stands: pitching moves it along the
    // street by up to a few centimetres, enough on a steep vertical curve to put it 3 cm off.)
    const m = this.v3.set(-Lk, 0, 0).applyMatrix4(this.trailer.matrix).applyMatrix4(this.root.matrix);
    off = ground.at(m.x, m.z) - y;
    this.trailerPitch = Math.asin(THREE.MathUtils.clamp(-(off - fw * st - k * ct) / R, -1, 1)) - phi;
    this.poseTrailer(); this.root.updateMatrix();
    for (let i = 0; i < 2; i++) {
      const v = this.v3.set(TRAILER.axles[i], 0, 0).applyMatrix4(this.trailer.matrix).applyMatrix4(this.root.matrix);
      this.trailerLift[i] = THREE.MathUtils.clamp(ground.at(v.x, v.z) - v.y, -AXLE_TRAVEL, AXLE_TRAVEL);
    }
  }
  // The trailer turned to its yaw, rolled about its length and pitched about the plate it turns
  // on, KINGPIN_Y over the fifth wheel, so the kingpin stays on the fifth wheel (update; the hill
  // test). Its rotation's order is YXZ (buildTrailer).
  poseTrailer() {
    const T = this.trailer!, fw = this.spec.fifthWheel ?? 0;
    T.rotation.set(this.trailerRoll, this.trailerYaw, this.trailerPitch);
    const v = this.v3.set(0, KINGPIN_Y, 0).applyEuler(T.rotation);
    T.position.set(fw - v.x, KINGPIN_Y - v.y, -v.z);
    T.updateMatrix();
  }

  setPose(x: number, z: number, heading: number) {
    this.root.position.set(x, this.root.position.y, z); this.heading = heading; this.root.rotation.y = heading;
  }

  // Bicycle-model integration from speed and steer (positive steer turns left).
  drive(dt: number) {
    const d = this.speed * dt;
    const x0 = this.root.position.x, z0 = this.root.position.z, h0 = this.heading;
    this.distance += d;
    this.heading += (d / this.spec.frontAxle) * Math.tan(this.steer);
    this.root.position.x += Math.cos(this.heading) * d;
    this.root.position.z -= Math.sin(this.heading) * d;
    this.root.rotation.y = this.heading;
    this.hitch(x0, z0, h0);
  }

  // The trailer from the tractor's move since (x0, z0, h0): its axles are dragged (or pushed)
  // along the line to the kingpin, so through a turn they cut inside the tractor's path and the
  // trailer swings in behind it (a tractrix), rather than turning rigidly with the cab.
  private hitch(x0: number, z0: number, h0: number) {
    if (!this.trailer) return;
    const fw = this.spec.fifthWheel ?? 0, Lk = TRAILER.kingpinToAxles;
    const th0 = h0 + this.trailerYaw;
    // Old kingpin and trailer axles, then the new kingpin (world x/z; heading h points along (cos h, -sin h)).
    const kx0 = x0 + Math.cos(h0) * fw, kz0 = z0 - Math.sin(h0) * fw;
    const ax = kx0 - Math.cos(th0) * Lk, az = kz0 + Math.sin(th0) * Lk;
    const kx = this.root.position.x + Math.cos(this.heading) * fw, kz = this.root.position.z - Math.sin(this.heading) * fw;
    const th = Math.atan2(-(kz - az), kx - ax);
    const yaw = Math.atan2(Math.sin(th - this.heading), Math.cos(th - this.heading));
    this.trailerYaw = THREE.MathUtils.clamp(yaw, -1.4, 1.4);
  }

  // Where the load sits: the trailer's body for a tractor (its frame starts at the fifth wheel),
  // otherwise the truck body. `offsetX` converts rear-axle-frame x to the parent's frame.
  get bedParent(): { parent: THREE.Object3D; offsetX: number } {
    return this.trailerBody ? { parent: this.trailerBody, offsetX: -(this.spec.fifthWheel ?? 0) } : { parent: this.body, offsetX: 0 };
  }

  // Path following (journey simulation): the rear axle is placed on the path and steering is
  // derived from the path's curvature, so the wheels, body roll and trailer behave as if driven.
  // `d` is the signed distance moved this step (negative when reversing).
  follow(x: number, z: number, heading: number, curvature: number, d: number) {
    const x0 = this.root.position.x, z0 = this.root.position.z, h0 = this.heading;
    this.distance += d;
    this.steer = THREE.MathUtils.clamp(Math.atan(curvature * this.spec.frontAxle), -0.75, 0.75);
    this.setPose(x, z, heading);
    if (d !== 0) this.hitch(x0, z0, h0);
  }

  private unbraked = 0;   // s since it last braked or stood
  private applyLights(dt: number) {
    const blink = (this.time % 0.7) < 0.35;
    // (Slowing the way it rolls, which in reverse is accelerating along its nose. The lamps come on
    // for a firm slowing and stay on BRAKE_LAMP_HOLD s past the last of it, or until it pulls away.)
    const slowing = this.speed < -0.05 ? this.accel : -this.accel;
    if (Math.abs(this.speed) < 0.05 || slowing > 0.8 || (slowing > 0.2 && this.unbraked < BRAKE_LAMP_HOLD)) this.unbraked = 0;
    else this.unbraked = slowing < -0.8 ? BRAKE_LAMP_HOLD : this.unbraked + dt;
    const brake = this.engineOn && this.unbraked < BRAKE_LAMP_HOLD;
    this.strapMat.emissive.setHex(this.head ? STRAP_GLOW : 0x000000);
    this.lights.set(this.head, brake, this.reversing,
      (this.signal === -1 || this.hazards) && blink, (this.signal === 1 || this.hazards) && blink, this.toon, this.carriage, this.flame);
  }

  // A carriage's oil lamps flicker. Their flame always wavers a little, by FLAME.waver. It also
  // gutters as the ride shakes it, dimming by up to FLAME.gutter. It gutters more the faster the truck
  // goes, up to FLAME.fast, and fully for a moment after a jolt. A jolt is where the road's slope
  // changes under the truck (setGrade). Its strength is the vertical acceleration as a share of
  // FLAME.hard, and it dies away over FLAME.settle seconds. `flame` is the lamps' brightness as seen
  // now, 1 being full. LightSet.set and the glow ahead of the team (longday.ts) take it.
  flame = 1;
  private lampGrade = NaN; private jolt = 0;
  private flicker(dt: number) {
    if (!(dt > 0)) return;
    const v = Math.abs(this.speed), g = Math.tan(this.root.rotation.z);
    const ay = Number.isNaN(this.lampGrade) ? 0 : v * Math.abs(g - this.lampGrade) / dt;   // (It is v^2 times the slope's change per metre.)
    this.lampGrade = g;
    this.jolt = Math.min(1, Math.max(this.jolt * Math.exp(-dt / FLAME.settle), ay / FLAME.hard));
    const shake = Math.max(this.jolt, FLAME.ride * Math.min(v / FLAME.fast, 1));
    const t = this.time, waver = 0.5 + 0.25 * Math.sin(t * 7.3) + 0.15 * Math.sin(t * 13.1 + 1.7) + 0.1 * Math.sin(t * 23.9 + 0.4);
    const gutter = 0.5 + 0.3 * Math.sin(t * 31.7) + 0.2 * Math.sin(t * 47.3 + 2.1);
    this.flame = 1 - FLAME.waver * waver - FLAME.gutter * shake * gutter;
  }

  // The moving parts' state (longday.ts: preview snapshots and part-ticks); the meshes follow from it.
  private static SAVED = ["speed", "accel", "steer", "distance", "heading", "hazards", "signal", "engineOn", "reversing", "unbraked", "rearDoor", "ramp", "liftgate", "liftgateDrop",
    "cabDoor", "trailerLeafL", "trailerLeafR", "trailerYaw", "trailerPitch", "trailerRoll", "trailerLift", "interiorView", "cutaway", "bob", "puffTimer", "time"] as const;
  // (`into`: an earlier save, of this truck or another, filled again in place.)
  save(into?: TruckSave): TruckSave {
    const s = into ?? { f: {}, x: 0, z: 0, y: 0, pitch: 0 };
    s.f = saveFields(this, Truck.SAVED, [], s.f); s.x = this.root.position.x; s.z = this.root.position.z; s.y = this.root.position.y; s.pitch = this.root.rotation.z;
    return s;
  }
  load(s: TruckSave) { loadFields(this, s.f); this.lampGrade = NaN; this.jolt = 0; this.setPose(s.x, s.z, this.heading); this.root.position.y = s.y; this.root.rotation.z = s.pitch; this.update(0, this.time); }

  // Free GPU resources (truck swaps). Shared kit geometry and materials are kept.
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o: any) => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose(); });
    for (const m of Object.values(this.lights.mats)) m.dispose();
    this.glass.dispose();
    this.tabletMat.map?.dispose(); this.tabletMat.dispose();
    this.strapMat.dispose(); this.shipBody?.dispose(); this.barge?.dispose();
    for (const o of [...this.ownParts.values()].flat()) o.traverse((q: any) => { if (q.geometry && !q.geometry.userData?.shared) q.geometry.dispose(); });
    this.horn?.traverse((o: any) => o.material?.dispose());
  }

  // The horn (journey.ts honking): Tickr has no sound, so a cartoon's horn lines burst out from
  // the front corners of the cab with each blast, three short pale yellow strokes a side fanned
  // out up, level and down. They are drawn flat to the camera (sprites, placed as each is drawn:
  // hornFan, hornStroke), out across the picture from past the whole truck's outline, so they
  // never cross the cab, its box or its trailer, and read the same from any angle. `blast`:
  // seconds into the blast sounding, or -1.
  private horn: THREE.Group | null = null;
  private hornBlast = 0;
  honk(blast: number) {
    if (blast < 0) { if (this.horn) this.horn.visible = false; return; }
    if (!this.horn) {
      const g = new THREE.Group();
      for (const sz of [-1, 1]) for (const k of [-1, 0, 1]) {
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xfff0a0, fog: false, depthWrite: false }));
        m.frustumCulled = false; m.userData = { sz, k }; m.geometry.userData.shared = true;   // (three's one sprite geometry: not this truck's to dispose)
        m.onBeforeRender = (r, _s, cam) => this.hornStroke(m, r.info.render.frame, cam);
        g.add(m);
      }
      this.horn = g; this.body.add(g);
    }
    this.horn.visible = true; this.hornBlast = blast;
  }
  // (One stroke, `k` -1, 0, 1 down to up, on side `sz`, from its side's fan (hornFan) in the
  // render `frame` (three's count of renders); the strokes start HORN_R0 m out from the fan's
  // origin and move on out with the blast, lengthening quickly to HORN_LEN.)
  private hornStroke(m: THREE.Sprite, frame: number, cam: THREE.Camera) {
    const { sz, k } = m.userData, F = this.hornFan(sz, frame, cam);
    // (Hidden by its size: drawn now, it is too late to leave it out, and left out it is not asked again.)
    if (!F.show) { m.scale.set(0, 0, 1); m.updateMatrixWorld(); return; }
    const a = F.u + k * 0.7, b = this.hornBlast;
    const len = HORN_LEN * (k === 0 ? 1.15 : 1) * Math.min(1, 0.3 + b / 0.1), r = HORN_R0 + b * 1.1 + len / 2;
    // (In view space, then back to the body's frame, the sprite's parent.)
    this.hornE.set(F.x + Math.cos(a) * r, F.y + Math.sin(a) * r, F.z).applyMatrix4(cam.matrixWorld);
    m.position.copy(this.hornE).applyMatrix4(this.hornInv.copy(this.body.matrixWorld).invert());
    m.scale.set(len, HORN_W, 1); m.material.rotation = a;
    m.updateMatrixWorld();
  }
  // (A side's fan, worked out once a render for its three strokes: shown only from a front corner
  // on the cab's outline as the camera sees it, the front facing the camera and that side not, or
  // that side and not the front (with the front facing it, a side seen nearly edge on counts as
  // not; from behind, backing into a bay, any side turned its way does). It points out across the
  // picture, `u`, between sideways from the middle of the front, seen head on, and on ahead of the
  // nose, seen from the side; its origin, in view space at the corner's depth, is out that way past
  // the whole truck (hornBoxes), not just the corner: a box or trailer behind the cab, wider and
  // taller, stands out past it seen from a front quarter. None with the camera right up against
  // the truck, any of these points at or behind it: no way across.)
  private hornFans = [-1, 1].map(() => ({ frame: -1, cam: null as THREE.Camera | null, show: false, u: 0, x: 0, y: 0, z: 0 }));
  private hornFan(sz: number, frame: number, cam: THREE.Camera) {
    const F = this.hornFans[sz > 0 ? 1 : 0];
    if (F.frame === frame && F.cam === cam) return F;
    F.frame = frame; F.cam = cam; F.show = false;
    const s = this.spec, mw = this.body.matrixWorld, V = cam.matrixWorldInverse, y = s.hoodTop + 0.35;
    const P = this.v3.set(s.noseFront + 0.1, y, sz * s.cabHW).applyMatrix4(mw);
    const toCam = this.hornC.setFromMatrixPosition(cam.matrixWorld).sub(P).normalize();
    const f = this.hornN.set(1, 0, 0).transformDirection(mw).dot(toCam), side = this.hornN.set(0, 0, sz).transformDirection(mw).dot(toCam) > (f > 0 ? 0.35 : 0);
    if ((f > 0) === side) return F;
    // (Across the picture, in view space less perspective: out from the middle of the front, and
    // from 2 m back along the cab's middle to the front's.)
    const p = P.applyMatrix4(V), n = this.hornD.set(s.noseFront + 0.1, y, 0).applyMatrix4(mw).applyMatrix4(V), bk = this.hornN.set(s.noseFront - 1.9, y, 0).applyMatrix4(mw).applyMatrix4(V);
    if (Math.max(p.z, n.z, bk.z) > -0.1) return F;
    const px = p.x / -p.z, py = p.y / -p.z, nx = n.x / -n.z, ny = n.y / -n.z;
    const lx = px - nx, ly = py - ny, fx = nx - bk.x / -bk.z, fy = ny - bk.y / -bk.z;
    const ll = Math.hypot(lx, ly) || 1, fl = Math.hypot(fx, fy) || 1, w = Math.min(1, Math.max(0, f));
    const u = Math.atan2(ly / ll * w + fy / fl * (1 - w), lx / ll * w + fx / fl * (1 - w)), ux = Math.cos(u), uy = Math.sin(u);
    let out = 0;
    const E = this.hornE;
    for (const c of this.hornBoxes) for (let i = 0; i < 8; i++) {
      E.set(i & 1 ? c.x1 : c.x0, i & 2 ? c.y1 : c.y0, i & 4 ? c.hw : -c.hw).applyMatrix4(c.obj.matrixWorld).applyMatrix4(V);
      if (E.z > -0.1) return F;
      out = Math.max(out, (E.x / -E.z - px) * ux + (E.y / -E.z - py) * uy);
    }
    out *= -p.z;   // (across the picture to metres at the corner's depth)
    F.show = true; F.u = u; F.x = p.x + ux * out; F.y = p.y + uy * out; F.z = p.z;
    return F;
  }
  // (The truck's parts, as boxes in their own frames, for the horn to clear: the cab, its hood,
  // a tractor's extenders and stacks behind its cab, and the box or flatbed's load, or the
  // trailer. Closer than cutBoxes, whose one box for a box truck stands the body's roof out over
  // the hood.)
  private hornBoxList: CutBox[] | null = null;
  private get hornBoxes(): CutBox[] {
    if (this.hornBoxList) return this.hornBoxList;
    const s = this.spec, c = s.cargo, L: CutBox[] = [
      { obj: this.body, x0: s.cabBack, x1: s.cabFront, y0: 0, y1: s.cabTop, hw: s.cabHW },
      { obj: this.body, x0: s.cabFront, x1: this.frontX, y0: 0, y1: s.hoodTop, hw: s.cabHW },
    ];
    if (s.cab === "daycab") L.push({ obj: this.body, x0: s.cabBack - Math.max(EXTENDER_LEN, STACK_BACK + STACK_R), x1: s.cabBack, y0: 0, y1: STACK_TOP, hw: Math.max(s.cabHW, STACK_Z + STACK_R) });
    if (c) L.push({ obj: this.body, x0: c.x0, x1: c.x1, y0: 0, y1: c.kind === "flatbed" ? FLATBED_LOAD_TOP : c.top, hw: c.hw });
    if (this.trailer) L.push({ obj: this.trailer, x0: TRAILER.rear, x1: TRAILER.front, y0: 0, y1: TRAILER.top, hw: TRAILER.hw });
    return this.hornBoxList = L;
  }
  private hornD = new THREE.Vector3(); private hornC = new THREE.Vector3(); private hornN = new THREE.Vector3(); private hornInv = new THREE.Matrix4(); private hornE = new THREE.Vector3();

  // Air-brake hiss when parking.
  hiss() {
    if (!this.puffs || this.carriage >= 0.5 || this.shipShown) return;
    this.root.updateMatrixWorld();
    for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) {
      this.v3.set(0.6 + k * 0.4, 0.45, sz * 1.0).applyMatrix4(this.root.matrixWorld);
      const vel = new THREE.Vector3(0, 0.4, sz * 1.2).applyQuaternion(this.root.quaternion);
      this.puffs.emit(this.v3, vel, 0xf0f0f0, 0.22, 0.9, this.clayShown ? "clay" : this.toon >= 0.5 ? "cloud" : "cube", sz * (k + 1));
    }
  }

  // Back to how a new truck shows what its saved fields leave out (longday.ts: a truck brought back
  // into use): headlights off, the dash tablet blank.
  resetLooks() {
    this.headlights = false;
    if (this.tabletCanvas) { this.tabletMat.map?.dispose(); this.tabletMat.map = placeholderTexture(); this.tabletCanvas = null; }
  }

  // Dash tablet: shown once 2D canvases are available (from the first render frame on the board).
  // `head` is its red bar ("Pick up"), `stop` the name of where the truck is going, on two lines when
  // one is too short for it, and `what` the line under them ("2 mattresses").
  setTablet(head: string, stop: string, what: string) {
    if (!canBakeTextures()) return false;
    const W = 160, H = 104, PAD = 5, ROOM = W - 2 * PAD;
    if (!this.tabletCanvas) {
      this.tabletCanvas = makeCanvas(W, H);
      const tex = new THREE.CanvasTexture(this.tabletCanvas.canvas);
      // (It is seen at about half its size, so it keeps three.js's mipmaps.)
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      this.tabletMat.map?.dispose();   // (the blank placeholder)
      this.tabletMat.map = tex;
    }
    const { g } = this.tabletCanvas;
    const font = (size: number) => { g.font = `bold ${size}px sans-serif`; }, width = (s: string) => g.measureText(s).width;
    // One line of lettering, shrunk to fit as far as 14 pixels and then cut short.
    const line = (text: string, y: number, size: number) => {
      for (font(size); size > 14 && width(text) > ROOM; font(--size));
      g.fillText(fitText(g, text, ROOM), PAD, y);
    };
    g.fillStyle = "#06142b"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#ce1126"; g.fillRect(0, 0, W, 27);
    g.fillStyle = "#ffffff"; g.textBaseline = "middle"; line(head.toUpperCase(), 14, 21);
    const name = stop.toUpperCase(), words = name.split(" ");
    font(21);
    if (words.length < 2 || width(name) <= ROOM) line(name, 51, 24);
    else {
      // (It breaks at the space that leaves the longer line shortest.)
      const breaks = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
      const longer = (b: string[]) => Math.max(width(b[0]), width(b[1]));
      const [top, under] = breaks.reduce((best, b) => (longer(b) < longer(best) ? b : best));
      line(top, 40, 21); line(under, 62, 21);
    }
    g.fillStyle = "#ffd23a"; line(what.toUpperCase(), 88, 22);
    this.tabletMat.map!.needsUpdate = true;
    return true;
  }

  // `time` (journey time, when given) keeps the blinkers in step after a scrub.
  update(dt: number, time?: number) {
    this.time = time ?? this.time + dt;
    const s = this.spec;
    // (The cartoon is made the first time it is wanted: most trucks never meet a whimsy city.)
    // (Looks being made ahead are finished first if this frame wants them or any look not yet made:
    // lookAhead.)
    // (A hidden truck's wait: longday.ts keeps a second truck out of sight until they are made.)
    if (this.root.visible && this.looksPending) {
      if (this.ahead) this.stepAhead(Infinity);
      if (this.looksPending) drain(this.shapeSteps());
    }
    // Wheels (trailer pose first, so its wheels use this frame's articulation).
    let i = 0;
    if (this.trailer) this.poseTrailer();
    const tmat = this.trailer ? this.trailer.matrix : null;
    // (Cartoon tyres are a little bigger and much fatter, and a dual pair spreads to fit.)
    // (A carriage's tyres thin away to nothing, and its spoked wheels show through.)
    const K = this.toon, KC = this.carriage, R = 1 + 0.08 * K, fat = (1 + 0.6 * K) * (1 - KC), spread = 0.08 * K;
    for (const w of this.wheelSlots) {
      const r = w.r * R, dual = w.steer ? 0 : Math.sign(Math.abs(w.z) - (w.trailer ? TRAILER.rearZ : s.rearZ)) * Math.sign(w.z) * spread;
      this.e.set(0, w.steer ? this.steer : 0, -this.distance / r);
      this.q.setFromEuler(this.e);
      this.m4.compose(this.v3.set(w.x, r + this.axleLift(w), this.clayShown && !w.steer ? Math.sign(w.z) * (w.trailer ? TRAILER.rearZ : s.rearZ) : w.z + dual), this.q,
        this.clayShown ? this.s3.setScalar(1).multiplyScalar(!w.steer && Math.abs(w.z) < (w.trailer ? TRAILER.rearZ : s.rearZ) ? 0 : 1).multiplyScalar(r) : this.s3.set(r, r, fat));   // (One wide clay wheel stands for a pair.)
      if (w.trailer && tmat) this.m4.premultiply(tmat);
      this.wheels.setMatrixAt(i++, this.m4);
    }
    this.wheels.instanceMatrix.needsUpdate = true;
    this.wheels.visible = KC < 1;
    if (this.spokes) this.poseSpokes(tmat);
    if (KC !== this.carriageShown) {
      this.carriageShown = KC;
      for (const [m, i] of this.carriageMeshes) m.morphTargetInfluences![i] = KC;
      for (const m of this.rearOuter) m.material = KC >= 0.5 ? this.kit.vanPaint : this.kit.livery.liveryRear;
      this.strapMat.color.setHex(STRAP_COLOR).lerp(this.puffVel2.setHex(CC.leather), KC);
    }
    if (this.team) this.poseTeam();
    const KA = this.atomic;
    if (K !== this.toonShown || KA !== this.atomicShown) {
      if (K !== this.toonShown) for (const [m, i] of this.toonMeshes) m.morphTargetInfluences![i] = K;
      if (KA !== this.atomicShown) for (const [m, i] of this.atomicMeshes) m.morphTargetInfluences![i] = KA;
      this.toonShown = K; this.atomicShown = KA;
      this.toonCol.setHex(0xffffff).lerp(this.puffVel2.setHex(TOON_RIM), K).lerp(this.puffVel2.setHex(ATOMIC_RIM), KA);
      for (let j = 0; j < this.wheelSlots.length; j++) this.wheels.setColorAt(j, this.toonCol);
      this.wheels.instanceColor!.needsUpdate = true;
      this.poseAnchors();
      this.applyLivery();
    }

    // Suspension: a little bounce with speed, pitch with acceleration (nose dips when braking). A cartoon
    // pitches through the bobblehead's spring (below), so it squats and dives further and overshoots as it
    // settles, and its body squashes as it pulls away and stretches as it stops.
    const moving = Math.min(Math.abs(this.speed) / 6, 1) * (1 + 2.5 * K);   // (a cartoon's ride is bouncier)
    this.body.position.y = 0.025 * moving * Math.sin(this.distance * 1.9) + 0.012 * moving * Math.sin(this.distance * 4.3);
    const pitchMax = 0.012 * (1 + 4 * K);
    this.body.rotation.z = THREE.MathUtils.clamp(THREE.MathUtils.lerp(this.accel * 0.0025, -this.bob.x * 0.06 * (1 + 2 * K), K), -pitchMax, pitchMax);
    const squash = 1 - 0.05 * K * THREE.MathUtils.clamp(this.accel / 3, -1, 1);
    this.body.scale.set(1 + (1 - squash) * 0.5, squash, 1);
    if (this.claySquash !== 1 || this.trailerBody?.scale.y !== 1) { const q = this.claySquash, w = 1 / Math.sqrt(q); this.body.scale.multiply(this.s3.set(1, q, w)); this.trailerBody?.scale.set(1, q, w); }
    if (this.windKey) {
      // (It turns with the road gone by, and on slowly and smoothly while the truck stands.)
      this.windKey.visible = K > 0.01 && KC < 0.99; this.windKey.scale.setScalar(Math.max(K, 0.01));
      this.windKey.rotation.y = this.distance * 1.2 + this.time * 0.6;
    }
    // Roll away from the turn (a left turn leans the body toward +z).
    this.body.rotation.x = THREE.MathUtils.clamp(this.speed * this.speed * Math.tan(this.steer) / s.frontAxle * 0.004, -0.02, 0.02);

    // (Flying, it banks about its own middle, HULL_MID up. A tractor and its trailer do as one, once they are ships, and
    // pitch and turn less for their length: poseShip carries the trailer with it.)
    const H = this.hull, B = this.body;
    B.position.x = B.position.z = B.rotation.y = 0;
    const long = this.trailer ? 0.5 : 1;
    if (H && H.over > 0 && (!this.trailer || this.shipShown)) {
      const c = this.v3.set((this.rearX + this.frontX) / 2, HULL_MID, 0);
      B.rotation.x += H.bank; B.rotation.y = H.yaw * long; B.rotation.z += H.pitch * long;
      B.scale.x *= 1 + H.stretch; B.scale.y *= 1 - 0.7 * H.stretch;
      B.position.add(c); B.position.y += H.heave;
      B.position.sub(c.multiply(B.scale).applyEuler(B.rotation));
    }

    this.poseShip();

    this.flicker(dt);
    this.applyLights(dt);

    // Moving parts.
    this.poseDoors();
    if (this.rampGroup && s.cargo) {
      const a = THREE.MathUtils.clamp(this.ramp / 0.65, 0, 1), b = THREE.MathUtils.clamp((this.ramp - 0.65) / 0.35, 0, 1);
      const len = this.rampGroup.userData.len as number, pivotY = s.cargo.floor - 0.16;
      this.rampGroup.position.set(s.cargo.x0 + len * (1 - ease(a)), pivotY, 0);
      this.rampGroup.rotation.z = Math.asin(Math.min(1, (pivotY - 0.02) / len)) * ease(b);
    }
    if (this.liftGroup && s.cargo) {
      const a = THREE.MathUtils.clamp(this.liftgate / 0.6, 0, 1), b = THREE.MathUtils.clamp((this.liftgate - 0.6) / 0.4, 0, 1);
      // (Stowed low enough that the deck, its brackets and the folded end slide out under the tail
      // lamps and the frame rails.)
      const len = GATE_LEN - GATE_FLAP - GATE_GAP, stowY = s.cargo.floor - 0.5;
      const y = stowY + (s.cargo.floor - stowY) * ease(b);
      this.liftGroup.position.set(s.cargo.x0 + len * (1 - ease(a)) - GATE_GAP * ease(a), y + (0.06 - y) * ease(this.liftgateDrop), 0);
      // (The flip-over end swings down and out from under the deck once it is clear of the body,
      // before the deck rises; folded back under it last of all.)
      if (this.liftFlap) this.liftFlap.rotation.z = Math.PI * (1 - ease((this.liftgate - 0.4) / 0.2));
    }
    if (this.trailer) {
      // (Each leaf as far round as the crew has it: ~260 degrees folds it back against the side.)
      if (this.trailerLeaves.length === 2) { this.trailerLeaves[0].rotation.y = this.trailerLeafR * LEAF_OPEN; this.trailerLeaves[1].rotation.y = -this.trailerLeafL * LEAF_OPEN; }
      if (this.trailerBody) this.trailerBody.position.y = this.body.position.y * 0.6;
    }
    // (A card box's flaps fold down as its rear door, or a trailer's first leaf, opens: popupCard.)
    if (this.popupShown && this.popupFlaps.length) {
      const open = this.backOpen;
      const a = PTK_FOLD * ease(THREE.MathUtils.clamp(open / PTK_FOLD_BY, 0, 1));
      for (const f of this.popupFlaps) f.rotation.x = f.userData.side * a;
    }

    // Interior: speedometer, steering wheel, bobblehead and air freshener on springs.
    this.needle.rotation.x = -THREE.MathUtils.clamp(Math.abs(this.speed) / 30, 0, 1) * 4.2;
    if (this.steeringWheel) this.steeringWheel.rotation.z = this.steer * 14;
    const lateral = this.speed * this.speed * Math.tan(this.steer) / s.frontAxle;
    if (dt > 0) {
      const n = Math.max(1, Math.ceil(dt * 30 - 1e-6)), h = Math.min(dt, 0.2) / n, b = this.bob;
      for (let i = 0; i < n; i++) {
        b.vx += (-60 * b.x - 6 * b.vx - this.accel * 2.5) * h; b.x += b.vx * h;
        b.vz += (-60 * b.z - 6 * b.vz + lateral * 2.5) * h; b.z += b.vz * h;
      }
    }
    this.bobbleHead.rotation.set(THREE.MathUtils.clamp(this.bob.z * 0.2, -0.5, 0.5), 0, THREE.MathUtils.clamp(-this.bob.x * 0.2, -0.5, 0.5));
    this.freshener.rotation.set(THREE.MathUtils.clamp(this.bob.z * 0.35, -0.8, 0.8), 0, THREE.MathUtils.clamp(-this.bob.x * 0.35, -0.8, 0.8));
    this.glass.opacity = this.interiorView ? 0.22 : 0.72;
    this.applySketchNear();

    // Exhaust: a light idle trickle, darker and faster under acceleration.
    if (this.puffs && this.engineOn && dt > 0 && KC < 0.98 && !this.shipShown) {
      const hard = (this.speed < -0.05 ? -this.accel : this.accel) > 0.3;
      this.puffTimer -= dt * (hard ? (this.clayShown ? PUFF_CLAY.rate : 11) : 2.2);
      if (this.puffTimer <= 0) {
        this.puffTimer += 1;
        this.root.updateMatrixWorld();
        for (const p of this.exhaust) {
          this.v3.copy(p).applyMatrix4(this.body.matrixWorld);
          const vel = this.puffVel.fromArray(PUFF_VEL[s.exhaust]).applyQuaternion(this.root.quaternion), k = hard ? PUFF_HARD : PUFF_IDLE;
          if (this.clayShown) vel.y += PUFF_CLAY.rise;
          // (The cartoon's puffs are pastel clouds, their colours by turns. A clay truck's are lumps of clay in the greys of smoke.)
          const round = this.clayShown ? 1 : K;
          const col = this.clayShown ? (hard ? PUFF_CLAY.hard : PUFF_CLAY.idle) : round > 0 ? this.toonCol.setHex(k.color).lerp(this.puffVel2.setHex(TOON_PUFFS[Math.floor(this.time * 5) % TOON_PUFFS.length]), round).getHex() : k.color;
          this.puffs.emit(this.v3, vel, col, k.size * (this.clayShown ? 1.5 + 0.35 * Math.sin(this.time * 37) : 1 + 0.6 * round) * (1 - KC), k.life, this.clayShown ? "clay" : round >= 0.5 ? "cloud" : "cube", this.time * 5);   // (a carriage's fade away with it)
        }
      }
    }
  }

  // The ships it turns into, its own and its trailer's (the barge), are made ahead of that: one that is wanted, or all
  // that are left with `all`. Says whether it made one. poseShip makes them itself where nobody has, as after a jump.
  makeShips(all = false): boolean {
    const make = (spec: ShipSpec) => { const S = new Ship(spec, this.kit.livery.liverySide26, this.kit.paint); S.root.matrixAutoUpdate = S.root.visible = false; S.setNight(this.shipNight); this.root.add(S.root); return S; };
    if (!this.shipBody) this.shipBody = make(SHIP_SPECS[this.model]);
    else if (this.trailer && !this.barge) this.barge = make(BARGE_SPEC);
    else return false;
    if (all) this.makeShips(true);
    return true;
  }
  get shipsPending() { return !this.shipBody || (!!this.trailer && !this.barge); }
  // Their meshes, whose programs a town needs before its first ship shows (longday.ts readyItems).
  get shipMeshes(): THREE.Object3D[] { this.makeShips(true); return [this.shipBody, this.barge].flatMap((S) => S?.root.children.filter((o) => (o as THREE.Mesh).isMesh) ?? []); }

  // The truck as the ship (ship.ts). As the ring of light sweeps from its nose to its tail, both stand in one place, and
  // the ring's plane parts them: the ship shows on the nose's side of it and the truck on the tail's, and the other way
  // round on the way back. The body's parts are taken off it while the ship stands in for them,
  // so they keep what else shows and hides them. (A view from inside the cab has the truck's.)
  private get shipShown() { return !!this.ship && this.ship.morph > 0 && !this.interiorView && (this.ship.back ? morphRing(this.model, this.ship.morph, true) > shipTail(this.model) : morphRing(this.model, this.ship.morph, false) < shipNose(this.model)); }
  private poseShip() {
    const P = this.ship, B = this.body, shown = this.shipShown && !(this.shipsPending && !this.root.visible), T = this.trailer;
    if (P && P.morph > 0) {
      const q = morphSquash(P.morph), wide = 1 / Math.sqrt(q);   // (about the ground under its middle)
      B.scale.x *= wide; B.scale.y *= q; B.scale.z *= wide; B.position.x += (shipNose(this.model) + shipTail(this.model)) / 2 * (1 - wide);
    }
    const F = this.shipF.compose(B.position, B.quaternion, B.scale);   // (how it all has moved, its wheels too, which fold as they go)
    if (P && P.morph > 0) this.wheelSlots.forEach((w, i) => {
      this.wheels.getMatrixAt(i, this.m4);
      if (P.gear > 0) {
        const M = foldWheel(this.shipM, w.trailer ? BARGE_SPEC.legs : SHIP_SPECS[this.model].legs, P.gear, Math.sign(w.z));
        if (w.trailer) { M.premultiply(T!.matrix); this.m4.premultiply(this.shipT.copy(T!.matrix).invert()); }
        this.m4.premultiply(M);
      }
      this.wheels.setMatrixAt(i, this.m4.premultiply(F));
    });
    if (!shown) {
      this.wipe(false);
      for (const S of [this.shipBody, this.barge]) if (S) S.root.visible = false;
      for (const host of [...this.ownParts.keys()]) this.giveBack(host);
      if (T && !this.trailerBody!.matrixAutoUpdate) { this.trailerBody!.matrixAutoUpdate = true; this.trailerBody!.updateMatrix(); }
      if (T && P && P.morph > 0) this.carryTrailer(F);
      return;
    }
    this.makeShips(true);
    const back = P!.back, at = this.ringAt, lift = P!.petal > 0 ? 0 : Math.max(this.rearDoor, this.trailerLeafL, this.trailerLeafR), tail = shipTail(this.model), nose = shipNose(this.model);
    const whole = back ? at >= nose : at <= tail;   // (all ship)
    // One ship in place of what is under `host`, whose frame is `frame`.
    const change = (S: Ship, host: THREE.Object3D, frame: THREE.Matrix4) => {
      S.root.visible = true; S.root.matrix.copy(frame); S.root.matrixWorldNeedsUpdate = true;
      S.pose(P!, this.time, this.cutaway, lift, frame);
      if (whole) this.takeOff(host); else this.giveBack(host);
    };
    change(this.shipBody!, B, F);
    // (The ring is drawn with the ship, a little to its side of the plane, which would cut it.)
    this.shipBody!.sweep(at + (back ? -RING_CLEAR : RING_CLEAR), ringSize(P!.morph), P!.morph * 9);
    if (T) { change(this.barge!, this.trailerBody!, this.shipT.copy(F).multiply(T.matrix)); this.carryTrailer(F); }
    this.wipe(!whole, F, at, tail, nose);
    if (P!.gear >= LEGS_IN) this.wheels.visible = false;
  }
  // The ring's plane, which parts the truck from its ship (cutaway.ts), `at` metres along it.
  private wiping = false;
  private wipe(on: boolean, F?: THREE.Matrix4, at = 0, tail = 0, nose = 0) {
    if (!on && !this.wiping) return;   // (another truck's, it may be)
    this.wiping = on; if (!on) { WIPE_TRUCK.at.value.w = WIPE_SHIP.at.value.w = 0; return; }
    this.root.updateWorldMatrix(true, false);
    const W = this.shipM.multiplyMatrices(this.root.matrixWorld, F!), v = this.wipeV, back = this.ship!.back;
    v.set(at, 2.05, 0).applyMatrix4(W); WIPE_TRUCK.at.value.set(v.x, v.y, v.z, back ? WIPE_CUT : WIPE_GLOW); WIPE_SHIP.at.value.set(v.x, v.y, v.z, back ? WIPE_GLOW : WIPE_CUT);
    v.setFromMatrixColumn(W, 0).normalize();
    const ahead = 1.25 * (nose - at) + 3, behind = 1.25 * (at - tail) + 3;   // (to past its ends, crouching and so longer as it is)
    WIPE_SHIP.dir.value.set(v.x, v.y, v.z, ahead); WIPE_TRUCK.dir.value.set(-v.x, -v.y, -v.z, behind);
    if (!back) { WIPE_SHIP.dir.value.set(-v.x, -v.y, -v.z, behind); WIPE_TRUCK.dir.value.set(v.x, v.y, v.z, ahead); }
  }
  private wipeV = new THREE.Vector3();
  private get ringAt() { return morphRing(this.model, this.ship!.morph, this.ship!.back); }
  // Whose seat the driver is seen in while it changes: the ring passes the ship's and the truck's at different moments. Null for neither.
  get seatShown(): "ship" | "truck" | null {
    const at = this.ringAt, side = this.ship!.back ? -1 : 1;
    return side * (shipPilot(this.model).x - at) > 0.4 ? "ship" : side * (at - truckLayout(this.model).seat.x) > 0.4 ? "truck" : null;
  }
  // Its trailer's own body, moved as `F` moves the truck.
  private carryTrailer(F: THREE.Matrix4) {
    const T = this.trailer!.matrix, K = this.trailerBody!;
    K.matrixAutoUpdate = false; K.matrix.copy(T).invert().multiply(F).multiply(T); K.matrixWorldNeedsUpdate = true;
  }
  private takeOff(host: THREE.Object3D) {
    if (this.ownParts.has(host)) return;
    const keep = new Set<THREE.Object3D | null>([...Object.values(this.anchors), this.horn]), own = host.children.filter((o) => !keep.has(o));
    this.ownParts.set(host, own); host.remove(...own);
  }
  private giveBack(host: THREE.Object3D) { const own = this.ownParts.get(host); if (own) { host.add(...own); this.ownParts.delete(host); } }
  // Where the mouth of the ship's gun is and which way it points, in the truck's frame (as update last had it); false
  // while the truck is not wholly a ship.
  muzzle(at: THREE.Vector3, dir: THREE.Vector3): boolean {
    const F = this.shipMoved;
    if (!F || !this.shipBody!.mouth(at, dir, this.ship!)) return false;
    at.applyMatrix4(F); dir.transformDirection(F);
    return true;
  }
  private shipF = new THREE.Matrix4(); private shipT = new THREE.Matrix4();
  private shipM = new THREE.Matrix4(); private shipNight = 0;
  // How the ship's hull has moved from its place as it flies and hovers, in the truck's frame (as update last had
  // it): null while it is not wholly the ship. `changing` is while it is partly one.
  get shipMoved(): THREE.Matrix4 | null { return this.shipShown && this.ownParts.size > (this.trailer ? 1 : 0) ? this.shipBody!.root.matrix : null; }
  // How its body has moved while it has a ship's pose, squashed as it changes: what the driver in its cab moves with.
  get squashed(): THREE.Matrix4 { return this.shipF; }
  get changing() { return this.shipShown && !this.shipMoved; }
  // How much of a ship's own lights are on, 0 to 1: set per frame by the scene, as headlights is.
  get nightLights() { return this.shipNight; }
  set nightLights(k: number) { if (k !== this.shipNight) { this.shipNight = k; this.shipBody?.setNight(k); this.barge?.setNight(k); } }

  // shapeSteps makes the cartoon, the atomic truck and the carriage as far as `toon`, `atomic` and
  // `carriage` want them, a part of the truck at a step (FleetBaker builds its templates over
  // several frames with it); update makes them at once. Each is a morph target on every mesh it
  // changes, relative (it holds the change), worked out in the frame of the truck (or its trailer)
  // with the parts as they were built (the driver's door shut, the trailer straight). Before the
  // cartoon or the atomic truck, the parts are cut into strips across that look's curving bands
  // (sliceParts); the carriage needs no cut. A look the parts are not cut for, once a look is made,
  // undoes them all (unmake) and makes them again on parts cut for every one, since slicing
  // replaces a geometry and its morph targets with it. (Each leaves out the roll-up door's slats,
  // rebuilt as they move, and kit geometry shared between trucks.)
  *shapeSteps(wantToon = this.toon > 0, wantAtomic = this.atomic > 0, wantCarriage = this.carriage > 0): Steps<void> {
    let toon = wantToon && !this.toonMade, atomic = wantAtomic && !this.atomicMade, carriage = wantCarriage && !this.carriageMade;
    if (this.needsRecut(toon, atomic)) {
      toon = wantToon || this.toonMade; atomic = wantAtomic || this.atomicMade; carriage = wantCarriage || this.carriageMade;
      this.unmake();
    }
    if ((toon || atomic) && !this.cut) { this.cut = [toon, atomic]; yield* this.sliceParts(toon, atomic); }
    if (toon) { this.toonMade = true; yield* this.makeToon(); }
    if (atomic) { this.atomicMade = true; yield* this.makeAtomic(); }
    if (carriage) { this.carriageMade = true; yield* this.makeCarriage(); }
  }
  // Whether a look this frame wants is not made yet, or still being made ahead (update would
  // finish it at once).
  get looksPending() {
    const A = this.ahead ? this.aheadLooks : null;
    return (this.toon > 0 && (!this.toonMade || !!A?.[0])) || (this.atomic > 0 && (!this.atomicMade || !!A?.[1])) || (this.carriage > 0 && (!this.carriageMade || !!A?.[2]));
  }
  // lookAhead makes the looks wanted soon (the cartoon, the atomic truck, the carriage) a few steps
  // a frame (LOOK_AHEAD_STEPS) before update wants them, so neither the making nor the compiling of
  // the shaders their morph targets need lands in one frame. The making carries on across frames
  // in the pose it began in (aheadPose: each part's position, rotation and scale, as built), and
  // the truck is put back as it was after each frame's steps. (The rotations are kept as Euler
  // angles: setPose turns the truck by its y angle alone, which a round trip through a quaternion
  // can leave as x and z at pi, the truck upside down.)
  private ahead: Steps<void> | null = null;
  private aheadLooks: [boolean, boolean, boolean] = [false, false, false];
  private aheadPose: { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Euler; s: THREE.Vector3; p1: THREE.Vector3; q1: THREE.Euler; s1: THREE.Vector3 }[] = [];
  // With no look shown or wanted soon, the looks made are undone (unmake), so a truck out of a
  // themed land draws its parts as built. A look the parts must be cut again for waits while a look
  // made on them still shows: update then makes them all at once.
  lookAhead(toon: boolean, atomic: boolean, carriage: boolean) {
    if (this.ownParts.size) return;   // (a ship has the parts off: they wait until it is a truck again)
    const shown = this.toon > 0 || this.atomic > 0 || this.carriage > 0;
    if (!this.ahead && !toon && !atomic && !carriage && !shown && this.made) this.unmake();
    if (!this.ahead && ((toon && !this.toonMade) || (atomic && !this.atomicMade) || (carriage && !this.carriageMade)) && !(shown && this.needsRecut(toon && !this.toonMade, atomic && !this.atomicMade))) {
      this.aheadPose.length = 0;
      this.root.traverse((o) => { this.aheadPose.push({ o, p: new THREE.Vector3(), q: new THREE.Euler(), s: new THREE.Vector3(), p1: new THREE.Vector3(), q1: new THREE.Euler(), s1: new THREE.Vector3() }); });
      for (const P of this.aheadPose) { P.p1.copy(P.o.position); P.q1.copy(P.o.rotation); P.s1.copy(P.o.scale); }
      this.asBuilt();
      for (const P of this.aheadPose) { P.p.copy(P.o.position); P.q.copy(P.o.rotation); P.s.copy(P.o.scale); P.o.position.copy(P.p1); P.o.rotation.copy(P.q1); P.o.scale.copy(P.s1); }
      this.root.updateMatrixWorld(true);
      this.ahead = this.shapeSteps(toon, atomic, carriage); this.aheadLooks = [toon, atomic, carriage];
    }
    if (this.ahead) this.stepAhead(LOOK_AHEAD_STEPS);
  }
  private stepAhead(n: number) {
    for (const P of this.aheadPose) { P.p1.copy(P.o.position); P.q1.copy(P.o.rotation); P.s1.copy(P.o.scale); P.o.position.copy(P.p); P.o.rotation.copy(P.q); P.o.scale.copy(P.s); }
    this.root.updateMatrixWorld(true);
    // (Stopping after a step that gave a mesh a morph layout not drawn before: the truck's next
    // draw compiles a program for it, so a frame compiles about one, not a whole truck's.)
    for (let i = 0; i < n; i++) {
      newMorphKind = false;
      if (this.ahead!.next().done) { this.ahead = null; break; }
      if (newMorphKind && n !== Infinity) break;
    }
    for (const P of this.aheadPose) { P.o.position.copy(P.p1); P.o.rotation.copy(P.q1); P.o.scale.copy(P.s1); }
    this.root.updateMatrixWorld(true);
    if (!this.ahead) this.aheadPose.length = 0;
  }
  // (The truck as it was built, for the looks to be worked out on: update() sets it back after.)
  private asBuilt() {
    this.driverDoor.rotation.y = 0;
    if (this.trailer) { this.trailer.rotation.set(0, 0, 0); this.trailer.position.set(this.spec.fifthWheel ?? 0, 0, 0); }
    for (const l of this.trailerLeaves) l.rotation.y = 0;
    this.root.updateMatrixWorld(true);
  }
  // The truck's parts as the cartoon and the carriage visit them: each under the body, and whether it
  // is on the trailer, then the trailer's own when it hangs elsewhere.
  private shapeParts(): [THREE.Object3D, boolean][] {
    const out: [THREE.Object3D, boolean][] = [];
    this.body.traverse((o) => { out.push([o, !!this.trailer && isUnder(o, this.trailer)]); });
    if (this.trailer && !isUnder(this.trailer, this.body)) this.trailer.traverse((o) => { out.push([o, true]); });
    return out;
  }
  private get made() { return this.toonMade || this.atomicMade || this.carriageMade; }
  // Whether making the cartoon (toon) or the atomic truck (atomic) needs the parts cut again: they
  // are cut for other looks, or a look is made on them as built.
  private needsRecut(toon: boolean, atomic: boolean) {
    if (!toon && !atomic) return false;
    return this.cut ? (toon && !this.cut[0]) || (atomic && !this.cut[1]) : this.made;
  }
  // unmake undoes every look made: each cut part gets its geometry as built back, a part morphed as
  // built gets a copy of its geometry without the morph targets, and what the looks grew (the parts
  // they mark with userData.look, the carriage's spoked wheels and team) is taken off.
  private unmake() {
    for (const [m, g] of this.unsliced) { m.geometry.dispose(); m.geometry = g; }
    this.unsliced = [];
    const plain = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
    for (const [m] of [...this.toonMeshes, ...this.atomicMeshes, ...this.carriageMeshes]) {
      if (m.userData.look) continue;
      const g = m.geometry;
      if (Object.keys(g.morphAttributes).length) {
        // (A fresh geometry: the renderer keeps a geometry's morph targets in a texture until it is disposed.)
        let c = plain.get(g);
        if (!c) {
          c = new THREE.BufferGeometry();
          for (const [n, a] of Object.entries(g.attributes)) c.setAttribute(n, a);
          c.setIndex(g.index); c.groups = g.groups.map((q) => ({ ...q })); c.userData = g.userData; c.computeBoundingSphere();
          plain.set(g, c);
        }
        m.geometry = c;
      }
      m.morphTargetInfluences = undefined; m.morphTargetDictionary = undefined;
    }
    for (const g of plain.keys()) g.dispose();
    const grown: THREE.Object3D[] = [];
    this.root.traverse((o) => { if (o.userData.look && !grown.some((q) => isUnder(o, q))) grown.push(o); });
    for (const o of grown) {
      o.removeFromParent();
      o.traverse((q: any) => {
        if (q.isInstancedMesh) q.dispose();
        if (q.isMesh && !q.geometry.userData?.shared && q.geometry !== this.kit.spokeGeo) q.geometry.dispose();
      });
    }
    for (const e of this.lookAnchors) e.a.position.copy(e.p0);
    this.toonMeshes = []; this.atomicMeshes = []; this.carriageMeshes = []; this.liveryMeshes = []; this.lookAnchors = [];
    this.windKey = null; this.spokes = null; this.team = null;
    this.toonMade = this.atomicMade = this.carriageMade = false; this.cut = null;
    this.toonShown = this.atomicShown = this.carriageShown = 0; this.liveryStep = 0;
  }
  // sliceParts cuts each part near a shell into strips across the bands that curve, the cartoon's
  // (toon) or the atomic truck's (atomic) or both (toonSlice), so the looks can bend them, and
  // carries its primitives on (keepPrims) for the carriage.
  private *sliceParts(toon: boolean, atomic: boolean): Steps<void> {
    this.asBuilt();
    const invB = new THREE.Matrix4().copy(this.body.matrixWorld).invert(), invT = this.trailer ? new THREE.Matrix4().copy(this.trailer.matrixWorld).invert() : null;
    const M = new THREE.Matrix4();
    const pairs = (trailer: boolean) => trailer ? [[TRAILER_REGION[0], ATOMIC_TRAILER[0]]] : this.toonR.map((R, i) => [R, this.atomicR[i]]);
    for (const [o, trailer] of this.shapeParts()) {
      const m = o as any;
      if (!m.isMesh || m.isInstancedMesh || m.geometry.userData?.shared || m.geometry === this.slats?.geo || m === this.slats?.strap) continue;
      if (m.userData.toonGrow || m.userData.toonShrink) continue;   // (its vertex ranges stay as built)
      M.multiplyMatrices(trailer ? invT! : invB, m.matrixWorld);
      keepPrims(m.geometry);
      for (const [R, RA] of pairs(trailer)) {
        // (The parts near the cartoon's shell, unless only the atomic truck's is wanted.)
        const c0 = toon ? toonCuts(R) : [[], [], []], c1 = atomic ? toonCuts(RA, ATOMIC_STRIPS) : [[], [], []], K = toon ? R : RA;
        for (const axis of [0, 1, 2] as const) {
          const P0 = m.geometry.getAttribute("position") as THREE.BufferAttribute;
          const sliced = yield* toonSlice(m.geometry, (i, out) => out.fromBufferAttribute(P0, i).applyMatrix4(M), axis, [...c0[axis], ...c1[axis]],
            (c) => c.x > K.x0 - 0.1 && c.x < K.x1 + 0.1 && c.y > K.y0 - 0.1 && c.y < K.y1 + 0.3 && Math.abs(c.z) < K.hw + 0.3);
          if (sliced.getAttribute("position").count !== P0.count) {
            const built = this.unsliced.find(([q]) => q === m);
            if (built) m.geometry.dispose(); else this.unsliced.push([m, m.geometry]);
            m.geometry = sliced;
          } else if (sliced !== m.geometry) sliced.dispose();
          yield;
        }
      }
      yield;
    }
  }
  // morphLook puts a look (LookSpec) as a morph target on every mesh it changes: every vertex goes
  // where its warp puts it, the normals are worked out afresh, and the trim's colours change. A
  // part another look grew is left alone, as is one this look grew in its own shape; a part this
  // look grows from nothing (userData.toonGrow) moves whole as its middle does.
  private *morphLook(L: LookSpec): Steps<void> {
    this.asBuilt();
    const invB = new THREE.Matrix4().copy(this.body.matrixWorld).invert(), invT = this.trailer ? new THREE.Matrix4().copy(this.trailer.matrixWorld).invert() : null;
    const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
    const trim = L.trim.map(([a, b]) => [new THREE.Color(a), new THREE.Color(b)] as const);
    const visit = function* (this: Truck, o: any, trailer: boolean): Steps<void> {
      if (!o.isMesh || o.isInstancedMesh || o.geometry.userData?.shared || o.geometry === this.slats?.geo || o === this.slats?.strap) return;
      const grow: ToonPart[] | undefined = o.userData.toonGrow, shrink: ToonPart[] | undefined = o.userData.toonShrink;
      if (o.userData.look && (o.userData.look !== L.tag || (!grow && !shrink))) return;
      M.multiplyMatrices(trailer ? invT! : invB, o.matrixWorld); Mi.copy(M).invert();
      const g = o.geometry as THREE.BufferGeometry, P = g.getAttribute("position") as THREE.BufferAttribute, C = g.getAttribute("color") as THREE.BufferAttribute | undefined;
      const N = g.getAttribute("normal") as THREE.BufferAttribute | undefined;
      const full = new Float32Array(P.count * 3);
      let moved = false;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        const x = v.x, y = v.y, z = v.z;
        v.applyMatrix4(M);
        if (!L.keep(v, C, i, trailer)) L.warp(v, trailer); else v.y += L.lift;
        v.applyMatrix4(Mi);
        full[i * 3] = v.x; full[i * 3 + 1] = v.y; full[i * 3 + 2] = v.z;
        if (Math.abs(v.x - x) + Math.abs(v.y - y) + Math.abs(v.z - z) > 1e-5) moved = true;
        if ((i & STEP_VERTS) === STEP_VERTS) yield;
      }
      // (A part grown from nothing moves whole, as its middle does, and grows from nothing there.)
      if (grow) for (const e of grow) {
        w.copy(e.c).applyMatrix4(M); L.warp(w, trailer); w.applyMatrix4(Mi).sub(e.c);
        for (let i = e.start; i < e.start + e.count; i++) {
          full[i * 3] = P.getX(i) + w.x; full[i * 3 + 1] = P.getY(i) + w.y; full[i * 3 + 2] = P.getZ(i) + w.z;
          P.setXYZ(i, e.c.x, e.c.y, e.c.z);
        }
        P.needsUpdate = true; moved = true;
      }
      // (The truck's own headlamps shrink away to their middles in the cartoon, whose own lamps take
      // their place. On the atomic truck each moves whole, as its middle does.)
      if (shrink) for (const e of shrink) {
        w.copy(e.c).applyMatrix4(M); L.warp(w, trailer); w.applyMatrix4(Mi);
        if (L.tag !== "toon") w.sub(e.c);
        for (let i = e.start; i < e.start + e.count; i++) {
          if (L.tag === "toon") { full[i * 3] = w.x; full[i * 3 + 1] = w.y; full[i * 3 + 2] = w.z; }
          else { full[i * 3] = P.getX(i) + w.x; full[i * 3 + 1] = P.getY(i) + w.y; full[i * 3 + 2] = P.getZ(i) + w.z; }
        }
        moved = true;
      }
      const pos = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { pos[i * 3] = full[i * 3] - P.getX(i); pos[i * 3 + 1] = full[i * 3 + 1] - P.getY(i); pos[i * 3 + 2] = full[i * 3 + 2] - P.getZ(i); if ((i & STEP_VERTS) === STEP_VERTS) yield; }
      yield;
      let nrm: Float32Array | null = null;
      if (N && moved && !g.index) {
        const fn = faceNormals(full, N.array, new Float32Array(N.count * 3));
        nrm = new Float32Array(N.count * 3);
        for (let i = 0; i < nrm.length; i++) nrm[i] = fn[i] - N.array[i];
      }
      yield;
      let col: Float32Array | null = null, recol = false;
      if (C) {
        col = new Float32Array(C.count * 3);
        for (let i = 0; i < C.count; i++) {
          const r = C.getX(i), gg = C.getY(i), b = C.getZ(i);
          const hit = trim.find(([a]) => Math.abs(a.r - r) + Math.abs(a.g - gg) + Math.abs(a.b - b) < 2e-3);
          if (hit) { recol = true; col[i * 3] = hit[1].r - r; col[i * 3 + 1] = hit[1].g - gg; col[i * 3 + 2] = hit[1].b - b; }
          if ((i & STEP_VERTS) === STEP_VERTS) yield;
        }
      }
      if (!moved && !recol) return;
      L.out.push([o, addMorph(o, pos, recol ? col : null, nrm)]);
    };
    for (const [o, trailer] of this.shapeParts()) { yield* visit.call(this, o, trailer); if ((o as THREE.Mesh).isMesh) yield; }
  }
  // The crew's places in the cab (its eyes, the tablet) as a look moves them, and posed as far as
  // each look is shown.
  private lookAnchor(look: "toon" | "atomic", warp: (p: THREE.Vector3) => THREE.Vector3) {
    for (const a of [this.anchors.driverEye, this.anchors.passengerEye, this.anchors.tablet]) {
      let e = this.lookAnchors.find((q) => q.a === a);
      if (!e) this.lookAnchors.push(e = { a, p0: a.position.clone(), toon: null, atomic: null });
      e[look] = warp(e.p0.clone());
    }
  }
  private poseAnchors() {
    for (const e of this.lookAnchors) {
      e.a.position.copy(e.p0);
      if (e.toon) e.a.position.addScaledVector(this.ivTmp.subVectors(e.toon, e.p0), this.toon);
      if (e.atomic) e.a.position.addScaledVector(this.ivTmp.subVectors(e.atomic, e.p0), this.atomic);
    }
  }
  // makeToon makes the cartoon (morphLook): every vertex goes where the rounded shell puts it
  // (toonRound), the cab taller and the hood shorter after; the trim takes the whimsy's colours.
  // The reefer's fridge unit, over the cab, keeps its place, rising with the roof; the headlamps
  // (toonEyes) grow from nothing; the wind-up key stands on the roof (toonKey).
  private *makeToon(): Steps<void> {
    this.toonEyes();
    const s = this.spec, bodyRegions = this.toonR;
    const fridge = [TC.reefer, TC.grille, TC.black].map((h) => new THREE.Color(h));
    // (The cab and hood get taller, and the hood gets shorter.)
    // (The lift blends in behind the cab's back, so what spans it, a day cab's side extenders, stays straight.)
    const cabFrom = s.cargo ? s.cargo.x1 + 0.03 : s.cabBack - 0.3;
    const cabShape = (p: THREE.Vector3) => {
      if (p.y > s.cabFloor) p.y = s.cabFloor + (p.y - s.cabFloor) * (1 + (TOON_CAB - 1) * THREE.MathUtils.smoothstep(p.x, cabFrom, s.cabBack));
      if (s.cab !== "cabover" && p.x > s.cabFront) p.x = s.cabFront + (p.x - s.cabFront) * TOON_HOOD;
    };
    const warp = (p: THREE.Vector3, trailer: boolean) => {
      const R = regionAt(trailer ? TRAILER_REGION : bodyRegions, p);
      if (R) toonRound(R, p);
      if (!trailer) cabShape(p);
      return p;
    };
    yield* this.morphLook({ tag: "toon", warp, keep: fridgeKeep(s, fridge), lift: (TOON_CAB - 1) * (s.cabTop - s.cabFloor), trim: TOON_TRIM, out: this.toonMeshes });
    this.lookAnchor("toon", (p) => warp(p, false));
    this.toonKey();   // (after the parts are morphed: the key keeps its own shape)
    this.rimColours();
    this.toonShown = -1;
  }
  // makeAtomic makes the atomic truck (morphLook): every vertex goes where the atomic shells put it
  // (atomicRegions, toonRound), and the trim takes the fair's colours; the reefer's fridge unit keeps
  // its place. Then its own parts grow (atomicParts) and its livery panels are noted (applyLivery).
  private *makeAtomic(): Steps<void> {
    const s = this.spec, fridge = [TC.reefer, TC.grille, TC.black].map((h) => new THREE.Color(h));
    // (The sun visor, standing out over the windscreen, folds back into the bubble. A tractor's roof
    // fairing and the tops of its side extenders fold down into the cab, under its roof.)
    const tractor = s.fifthWheel !== undefined;
    const warp = (p: THREE.Vector3, trailer: boolean) => {
      if (!trailer && p.x > s.cabFront && p.y > s.cabTop - 0.5 && Math.abs(p.z) < s.cabHW) p.x = s.cabFront - 0.05;
      if (!trailer && tractor && p.y > s.cabTop + 0.065 && p.x > s.cabBack - EXTENDER_LEN - 0.05 && p.x < s.cabFront - 0.3 && Math.abs(p.z) < s.cabHW + 0.01) p.y = s.cabTop - 0.03;
      const R = regionAt(trailer ? ATOMIC_TRAILER : this.atomicR, p); if (R) toonRound(R, p); return p;
    };
    yield* this.morphLook({ tag: "atomic", warp, keep: fridgeKeep(s, fridge), lift: 0, trim: ATOMIC_TRIM, out: this.atomicMeshes });
    this.lookAnchor("atomic", (p) => warp(p, false));
    yield;
    this.atomicParts(warp);
    this.rimColours();
    const livery = new Map<THREE.Material, LiveryName>(LIVERY_NAMES.map((n) => [this.kit.livery[n], n]));
    this.root.traverse((o) => { if (o instanceof THREE.Mesh && livery.has(o.material as THREE.Material)) this.liveryMeshes.push([o, livery.get(o.material as THREE.Material)!]); });
    this.atomicShown = -1;
  }
  // atomicParts grows the atomic truck's own parts, each in the atomic shape (`warp` finds where its
  // shell's surface is): tail fins swept up out of the roof's edges at the back of a box or trailer,
  // skirts over the rear wheels, and a gold rocket with aqua fins on a hood.
  private atomicParts(warp: (p: THREE.Vector3, trailer: boolean) => THREE.Vector3) {
    const s = this.spec, c = s.cargo, box = c?.kind === "box", B = new PartBatch(), Bt = new PartBatch(), L = new PartBatch(), Lt = new PartBatch(), p = new THREE.Vector3();
    // (Each fin is the body's side carried up past the roof. It is lofted along the roof's edge from
    // xf, where it is a bead on the rounded edge, back to FIN_CAP.bevel short of xb, just inside the
    // body's back, rising as it goes to H there. Its section is FIN_SECTION, and it narrows to a
    // quarter of that width at the front. Its end cap closes it at xb: an aqua bevel all round, drawn
    // in from the fin's outline, and inside it a white face with a coral lamp lens across its top.)
    const fin = (b: PartBatch, lamp: PartBatch, xb: number, xf: number, y: number, hw: number, k: number, H: number, trailer: boolean) => {
      const N = 12, st: [number, number, number][][] = [], tEnd = 1 - FIN_CAP.bevel / (xf - xb);
      const hAt = (t: number) => Math.max(0.01, H * Math.pow(t, FIN_RISE));
      const zOf = (off: number, t: number) => k * (hw - (FIN_SECTION[0][0] + (off - FIN_SECTION[0][0]) * (0.25 + 0.75 * t)));
      for (let i = 0; i <= N; i++) {
        const t = i / N * tEnd, x = xf + (xb - xf) * t, base = warp(p.set(x, y, zOf(0.14, t)), trailer).y;
        // (The root's points sit just under the roof, wherever the shell puts it; the rest stand on the crest's base.)
        st.push(FIN_SECTION.map(([off, v]) => [x, v === 0 ? warp(p.set(x, y, zOf(off, t)), trailer).y - 0.02 : base + v * hAt(t), zOf(off, t)]));
      }
      b.prim();
      for (let i = 0; i < N; i++) for (let j = 0; j + 1 < FIN_SECTION.length; j++) {
        const A = st[i][j], Bq = st[i][j + 1], C = st[i + 1][j + 1], D = st[i + 1][j], o: [number, number, number] = [0, k * (A[2] - Bq[2]), k * (Bq[1] - A[1])];
        b.tri(...A, ...Bq, ...C, FIN_BANDS[j], o); b.tri(...A, ...C, ...D, FIN_BANDS[j], o);
      }
      // (The end cap. Its outline is the last section's, drawn in by `d` towards the section's middle,
      // at xb; the root's points move only sideways, so the cap stands on the roof.)
      const E = st[N], cy = E.reduce((a, q) => a + q[1], 0) / E.length, cz = E.reduce((a, q) => a + q[2], 0) / E.length;
      const inset = (q: [number, number, number], d: number, x: number, root: boolean): [number, number, number] => {
        const dy = root ? 0 : cy - q[1], dz = cz - q[2], l = Math.max(1e-6, Math.hypot(dy, dz));
        return [x, q[1] + dy / l * d, q[2] + dz / l * d];
      };
      const ring = E.map((q, j) => inset(q, FIN_CAP.bevel, xb, FIN_SECTION[j][1] === 0));
      for (let j = 0; j + 1 < E.length; j++) {
        const oy = (E[j][1] + E[j + 1][1]) / 2 - cy, oz = (E[j][2] + E[j + 1][2]) / 2 - cz, l = Math.hypot(oy, oz) || 1, o: [number, number, number] = [-1, oy / l, oz / l];
        b.tri(...E[j], ...E[j + 1], ...ring[j + 1], ATOMIC_FIN, o); b.tri(...E[j], ...ring[j + 1], ...ring[j], ATOMIC_FIN, o);
      }
      const mid: [number, number, number] = [xb, cy, cz];
      for (let j = 0; j < ring.length; j++) b.tri(...mid, ...ring[j], ...ring[(j + 1) % ring.length], TC.white, [-1, 0, 0]);   // (the last closes it along the roof)
      // (The lens: the cap's outline above three fifths of its height, drawn in again, a few
      // millimetres proud of the face. It is a primitive of the tail lamps' mesh, its low point at
      // the fin's root by a degenerate triangle, so it rises as the fin does.)
      const lens = [1, 2, 3, 4].map((j) => inset(ring[j], FIN_CAP.lens, xb - 0.004, false));
      lamp.prim();
      lamp.tri(...lens[0], ...lens[1], ...lens[2], ATOMIC_CORAL, [-1, 0, 0]); lamp.tri(...lens[0], ...lens[2], ...lens[3], ATOMIC_CORAL, [-1, 0, 0]);
      lamp.tri(xb, E[0][1], E[0][2], xb, E[0][1], E[0][2], xb, E[0][1], E[0][2], ATOMIC_CORAL, [-1, 0, 0]);
    };
    const fins = (b: PartBatch, lamp: PartBatch, xb: number, xf: number, top: number, hw: number, H: number, trailer: boolean) => { for (const k of [-1, 1]) fin(b, lamp, xb, xf, top, hw, k, H, trailer); };
    // (The fins start behind the box's or trailer's rounded front, FIN_FRONT back from it. A flatbed
    // has none: with no body behind its cab for them to grow from, they would stand on the cab's
    // bubble as add-ons.)
    if (this.trailer) fins(Bt, Lt, TRAILER.rear + 0.02, TRAILER.front - FIN_FRONT, TRAILER.top, TRAILER.hw, FIN_H.trailer, true);
    else if (box) fins(B, L, c!.x0 + 0.02, c!.x1 - FIN_FRONT, c!.top, c!.hw, c!.x1 - c!.x0 > 6 ? FIN_H.long : FIN_H.short, false);
    // (A skirt on each side over the rear wheels, as wide as them and from just under the body's
    // side, clear of its livery, down to a little over their axles. It stands a little proud of the
    // side, outside the tyres; its lower corners are rounded, and an aqua strip runs round its foot.
    // It unfolds from the middle of its top. The mudflaps behind and the exhaust ahead stay clear.)
    const skirt = (parent: THREE.Object3D, xa: number, xb: number, top: number, bot: number, z: number) => {
      const b = new PartBatch(), sz = Math.sign(z), rr = Math.min(0.3, (top - bot) * 0.6), M = 4, zi = z - sz * 0.05, zs = z + sz * 0.004;
      const outline: [number, number][] = [[xb, top]];
      for (let i = 0; i <= M; i++) { const f = Math.PI / 2 * i / M; outline.push([xb - rr + rr * Math.cos(f), bot + rr - rr * Math.sin(f)]); }
      for (let i = 0; i <= M; i++) { const f = Math.PI / 2 * i / M; outline.push([xa + rr - rr * Math.sin(f), bot + rr - rr * Math.cos(f)]); }
      outline.push([xa, top], [xb, top]);
      const cx = (xa + xb) / 2, cy = (top + bot) / 2, low = bot + rr + 0.01;
      // (A point of the outline drawn in 0.1 m towards the middle: the strip's inner edge.)
      const inset = ([x, y]: [number, number]): [number, number] => { const k = 0.1 / Math.max(0.1, Math.hypot(x - cx, y - cy)); return [x + (cx - x) * k, y + (cy - y) * k]; };
      b.prim();
      for (let i = 0; i + 1 < outline.length; i++) {
        const [ax, ay] = outline[i], [bx, by] = outline[i + 1], foot = ay < low && by < low, edge: [number, number, number] = [ay - by, bx - ax, 0];
        b.tri(cx, cy, z, ax, ay, z, bx, by, z, TC.white, [0, 0, sz]);
        b.tri(ax, ay, z, bx, by, z, bx, by, zi, foot ? ATOMIC_FIN : TC.white, edge); b.tri(ax, ay, z, bx, by, zi, ax, ay, zi, foot ? ATOMIC_FIN : TC.white, edge);
        if (!foot) continue;
        const [ix, iy] = inset(outline[i]), [jx, jy] = inset(outline[i + 1]);
        b.tri(ax, ay, zs, bx, by, zs, jx, jy, zs, ATOMIC_FIN, [0, 0, sz]); b.tri(ax, ay, zs, jx, jy, zs, ix, iy, zs, ATOMIC_FIN, [0, 0, sz]);
      }
      this.growMesh(b.build(this.kit.paint), parent, this.atomicMeshes, "atomic", new THREE.Vector3(cx, top, z));
    };
    if (this.trailerBody) for (const k of [-1, 1]) skirt(this.trailerBody, Math.min(...TRAILER.axles) - 0.62, Math.max(...TRAILER.axles) + 0.62, TRAILER.floor - 0.125, TRAILER.wheelR, k * (TRAILER.hw + 0.03));
    else if (c) for (const k of [-1, 1]) skirt(this.body, Math.min(...s.rearAxles) - s.wheelR - 0.05, Math.max(...s.rearAxles) + s.wheelR + 0.12, c.floor - 0.125, s.wheelR + 0.04, k * (c.hw + 0.03));
    const Br = new PartBatch();
    let foot: THREE.Vector3 | null = null;   // (where the rocket's stand meets the hood: it grows from there)
    // (The rocket on a hood: a slender gold body turned on a lathe (ROCKET_PROFILE), its pointed
    // nose ahead and a little up, a chrome ring at its tail, three swept aqua fins whose tips trail
    // past it, on a chrome swan-neck stand that curves up to it from the hood: a hood ornament,
    // ROCKET metres long.)
    if (s.cab !== "cabover") {
      // (The hood's top, sloping down 0.2 m from the cab to the nose (buildCab), where the look puts it.)
      const hood = (x: number) => warp(p.set(x, s.hoodTop - 0.2 * (x - s.cabFront) / (s.noseFront - s.cabFront), 0), false).y;
      const L = ROCKET, R = 0.1 * L, fr = 0.2 * L, th = ROCKET_PITCH, ux = Math.cos(th), uy = Math.sin(th), nx = -uy, ny = ux;
      // (Its tail, placed so that it and the fins' tips clear the hood.)
      const tx = s.noseFront - 0.2 - L * ux;
      const ty = Math.max(hood(tx - 0.1), hood(tx + L * ux)) + 0.04 + R + fr * 0.5;
      // (A point given along the rocket from its tail, a, and out from its axis, r up and z across.)
      const at = (a: number, r: number, z: number): [number, number, number] => [tx + ux * a + nx * r, ty + uy * a + ny * r, z];
      const ring = (a: number, r: number, f: number) => at(a, r * Math.sin(f), r * Math.cos(f));
      const N = 12, P = ROCKET_PROFILE;
      Br.prim();
      for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < N; j++) {
        const f0 = j * 2 * Math.PI / N, f1 = (j + 1) * 2 * Math.PI / N, fm = (f0 + f1) / 2, col = i === 0 ? TC.chrome : ATOMIC_GOLD;
        const out: [number, number, number] = [nx * Math.sin(fm), ny * Math.sin(fm), Math.cos(fm)];
        const [a0, r0] = P[i], [a1, r1] = P[i + 1];
        const A = ring(a0 * L, r0 * R, f0), Bq = ring(a0 * L, r0 * R, f1), C = ring(a1 * L, r1 * R, f1), D = ring(a1 * L, r1 * R, f0);
        Br.tri(...A, ...Bq, ...C, col, out);
        if (r1 > 0) Br.tri(...A, ...C, ...D, col, out);
      }
      for (let j = 0; j < N; j++) {   // (the tail's end, a dark nozzle)
        const f0 = j * 2 * Math.PI / N, f1 = (j + 1) * 2 * Math.PI / N, r = P[0][1] * R;
        Br.tri(...at(-0.005, 0, 0), ...ring(0, r, f0), ...ring(0, r, f1), TC.black, [-ux, -uy, 0]);
      }
      // (Each fin swept back from its root along the body, its leading edge curving out to a tip past
      // the tail and its trailing edge curving in, drawn on both faces.)
      const rootF = 0.46 * L, rootB = 0.06 * L, tipA = -0.1 * L, tipR = R + fr;
      const q = (t: number, p0: number, p1: number, p2: number) => (1 - t) * (1 - t) * p0 + 2 * t * (1 - t) * p1 + t * t * p2;
      for (let k = 0; k < 3; k++) {
        const f = Math.PI / 2 + k * 2 * Math.PI / 3, cr = Math.sin(f), cz = Math.cos(f), n: [number, number, number] = [-nx * cz, -ny * cz, cr];
        const S = 6, lead: [number, number][] = [], trail: [number, number][] = [];
        for (let i = 0; i <= S; i++) {
          const t = i / S;
          lead.push([q(t, rootF, 0.08 * L, tipA), q(t, R * 0.85, tipR * 0.95, tipR)]);
          trail.push([q(t, rootB, -0.02 * L, tipA), q(t, R * 0.85, R + fr * 0.3, tipR)]);
        }
        Br.prim();
        for (const sd of [-1, 1]) {
          const o = 0.004 * sd, pt = ([a, r]: [number, number]) => at(a, cr * r - cz * o, cz * r + cr * o);
          for (let i = 0; i < S; i++) {
            Br.tri(...pt(lead[i]), ...pt(trail[i]), ...pt(trail[i + 1]), ATOMIC_FIN, [n[0] * sd, n[1] * sd, n[2] * sd]);
            if (i + 1 < S) Br.tri(...pt(lead[i]), ...pt(trail[i + 1]), ...pt(lead[i + 1]), ATOMIC_FIN, [n[0] * sd, n[1] * sd, n[2] * sd]);
          }
        }
      }
      // (The stand: a chrome bar curving from a foot on the hood, behind, up and forward to the
      // rocket's belly, in short straight pieces along the curve.)
      const [bx, by] = at(0.62 * L, -R * 0.8, 0), ax = bx - 0.13, ay = hood(ax);
      Br.cyl(ax, ay + 0.01, 0, 0.03, 0.02, TC.chrome, 8);
      foot = new THREE.Vector3(ax, ay, 0);
      let px = ax, py = ay;
      for (let i = 1; i <= 6; i++) {
        const t = i / 6, qx = q(t, ax, ax, bx), qy = q(t, ay, by, by);
        Br.boxR((px + qx) / 2, (py + qy) / 2, 0, Math.hypot(qx - px, qy - py) + 0.01, 0.018, 0.018, TC.chrome, 0, 0, Math.atan2(qy - py, qx - px));
        px = qx; py = qy;
      }
    }
    // (The fins rise from the roof they stand on; the rocket grows from its stand's foot.)
    this.growMesh(B.build(this.kit.paint), this.body, this.atomicMeshes, "atomic", "rise");
    this.growMesh(L.build(this.lights.mats.tail), this.body, this.atomicMeshes, "atomic", "rise");
    if (foot) this.growMesh(Br.build(this.kit.paint), this.body, this.atomicMeshes, "atomic", foot);
    if (this.trailerBody) { this.growMesh(Bt.build(this.kit.paint), this.trailerBody, this.atomicMeshes, "atomic", "rise"); this.growMesh(Lt.build(this.lights.mats.tail), this.trailerBody, this.atomicMeshes, "atomic", "rise"); }
  }
  // (The wheels' instance colours, tinted for a look's rims, stay white until a look is made.)
  private rimColours() {
    if (this.wheels.instanceColor) return;
    for (let j = 0; j < this.wheelSlots.length; j++) this.wheels.setColorAt(j, this.toonCol.setHex(0xffffff));
  }
  // applyLivery puts the atomic truck's liveries (TruckKit.swoopLivery) on its panels, the swoop
  // drawn in as far as `atomic` has come, and the plain livery before it starts; a back door painted as a
  // carriage's or drawn in crayon is left.
  private applyLivery() {
    const t = THREE.MathUtils.clamp((this.atomic - ATOMIC_SWOOP_FROM) / (ATOMIC_SWOOP_TO - ATOMIC_SWOOP_FROM), 0, 1);
    const step = Math.ceil(t * ATOMIC_SWOOP_STEPS);
    if (step === this.liveryStep || !this.liveryMeshes.length) return;
    this.liveryStep = step;
    for (const [m, name] of this.liveryMeshes) {
      if (this.carriage >= 0.5 && this.rearOuter.includes(m)) continue;
      if (this.popupShown && (this.rearOuter.includes(m) || name === "liveryCabDoor")) continue;
      m.material = step > 0 ? this.kit.swoopLivery(name, step) : this.kit.livery[name];
    }
  }
  // toonKey builds the cartoon's wind-up key, a gold shaft and a two-lobed bow standing on the roof near
  // its back (the box's, the trailer's, or the cab's on a flatbed), where the cartoon's rounded roof is
  // (toonRound). It grows with `toon` and turns as the truck goes (update).
  private toonKey() {
    const s = this.spec, c = s.cargo, box = c && c.kind === "box", b = new PartBatch();
    // (The shaft runs up through a collar into a neck plate and a round boss, and the lobes grow
    // out of the boss, so the bow is one piece with the shaft.)
    b.cyl(0, 0.32, 0, 0.09, 0.64, 0xffc94a, 8); b.cyl(0, 0.1, 0, 0.22, 0.16, 0x6a3a8a, 10);
    b.cyl(0, 0.5, 0, 0.14, 0.07, 0xffc94a, 10);
    b.box(0, 0.74, 0, 0.22, 0.34, 0.12, 0xffc94a); b.cyl(0, 0.86, 0, 0.17, 0.13, 0xffc94a, 12, Math.PI / 2);
    for (const x of [-0.42, 0.42]) { b.cyl(x, 0.86, 0, 0.38, 0.1, 0xffc94a, 14, Math.PI / 2); b.cyl(x, 0.86, 0, 0.17, 0.12, 0x6a3a8a, 10, Math.PI / 2); }
    const key = b.build(this.kit.paint)!, host = this.trailer ?? this.body;
    key.userData.look = "toon";
    const p = this.trailer ? new THREE.Vector3(TRAILER.rear + 1.4, TRAILER.top, 0) : box ? new THREE.Vector3(c!.x0 + 1.0, c!.top, 0) : new THREE.Vector3(s.cabBack + 0.5, s.cabTop, 0);
    const R = regionAt(this.trailer ? TRAILER_REGION : this.toonR, p);
    if (R) toonRound(R, p);
    if (!this.trailer && !box) p.y = s.cabFloor + (p.y - s.cabFloor) * TOON_CAB;
    key.position.set(p.x, p.y - 0.04, p.z); key.visible = false;
    host.add(key); this.windKey = key;
  }
  // toonEyes builds the cartoon's big round headlamps, a gold rim round a lens either side of its
  // nose, whole, and then shrinks them to their middles: the cartoon grows them. The lenses are the
  // headlamps' own (lit with them, cream when off: LightSet), and the truck's own lamps shrink away.
  private toonEyes() {
    const s = this.spec, P = new PartBatch(), Ln = new PartBatch(), grow: ToonPart[] = [], lens: ToonPart[] = [];
    const conv = s.cab !== "cabover";
    // (On a hood they stand proud on its front corners; on a cab-over's face they sit low in its corners.)
    const x = conv ? s.noseFront - 0.3 : s.cabFront + 0.05, y = conv ? s.hoodTop - 0.02 : s.cabFloor + 0.34, r = conv ? 0.4 : 0.34;
    for (const z of [-1, 1]) {
      const zc = z * (s.cabHW - (conv ? 0.42 : 0.38));
      const p0 = P.view().count; P.cyl(x, y, zc, r, 0.12, TC.chrome, 14, 0, Math.PI / 2);
      grow.push({ start: p0, count: P.view().count - p0, c: new THREE.Vector3(x, y, zc) });
      const l0 = Ln.view().count; Ln.cyl(x + 0.03, y, zc, r * 0.78, 0.12, 0xffffff, 14, 0, Math.PI / 2);
      lens.push({ start: l0, count: Ln.view().count - l0, c: new THREE.Vector3(x + 0.03, y, zc) });
    }
    const pm = P.build(this.kit.paint)!, lm = Ln.build(this.lights.mats.head)!;
    pm.userData.toonGrow = grow; lm.userData.toonGrow = lens; pm.userData.look = lm.userData.look = "toon";
    this.body.add(pm, lm);
  }

  // makeCarriage puts the carriage as a morph target on every mesh of the truck that changes (after
  // the toon's, which it makes first: the toon's slicing replaces geometry), cuts and recolours each
  // primitive as carriageCut says, worked out in the frame of the truck (or its trailer) as it was
  // built, and grows the carriage's own parts (carriage.ts), its spoked wheels and its team. (It
  // leaves out the roll-up door's slats, rebuilt as they move, whose outside is repainted instead,
  // and kit geometry shared between trucks.)
  private *makeCarriage(): Steps<void> {
    this.asBuilt();
    const s = this.spec, T = teamLayout(s), kit = this.kit;
    const invB = new THREE.Matrix4().copy(this.body.matrixWorld).invert(), invT = this.trailer ? new THREE.Matrix4().copy(this.trailer.matrixWorld).invert() : null;
    const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color();
    const lit = new Set<THREE.Material>([...Object.values(this.lights.mats), this.glass, this.tabletMat, ...Object.values(kit.livery)]);
    const recolor = CARRIAGE_RECOLOR.map(([a, b]) => [a, new THREE.Color(b)] as const);
    const visit = function* (this: Truck, o: any, trailer: boolean): Steps<void> {
      if (!o.isMesh || o.isInstancedMesh || o.geometry.userData?.shared || o.geometry === this.slats?.geo || o === this.slats?.strap) return;
      if (o.userData.look) return;   // (a part another look grew)
      if (o.material === kit.livery.liveryRear || o.material === kit.doorInside) return;   // (a trailer's doors: repainted, update)
      const kind = lit.has(o.material) ? "drop" : isUnder(o, this.driverDoor) ? "door"
        : (this.rampGroup && isUnder(o, this.rampGroup)) || (this.liftGroup && isUnder(o, this.liftGroup)) ? "loader" : "paint";
      M.multiplyMatrices(trailer ? invT! : invB, o.matrixWorld); Mi.copy(M).invert();
      const g = o.geometry as THREE.BufferGeometry, P = g.getAttribute("position") as THREE.BufferAttribute, C = g.getAttribute("color") as THREE.BufferAttribute | undefined;
      const ids = primIds(g), n = P.count;
      let np = 0; for (let i = 0; i < n; i++) np = Math.max(np, ids[i] + 1);
      const bb: PrimBox[] = Array.from({ length: np }, () => ({ x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity }));
      const first = new Int32Array(np).fill(-1);
      for (let i = 0; i < n; i++) {
        const k = ids[i], b = bb[k]; v.fromBufferAttribute(P, i).applyMatrix4(M);
        b.x0 = Math.min(b.x0, v.x); b.y0 = Math.min(b.y0, v.y); b.z0 = Math.min(b.z0, v.z); b.x1 = Math.max(b.x1, v.x); b.y1 = Math.max(b.y1, v.y); b.z1 = Math.max(b.z1, v.z);
        if (first[k] < 0) first[k] = i;
        if ((i & STEP_VERTS) === STEP_VERTS) yield;
      }
      yield;
      const cut = bb.map((b, k) => {
        const c = kind === "drop" ? null : kind === "loader" ? KEEP : this.carriageCut(kind, trailer, b, tcOf(C, first[k]));
        return c && (b.x0 > c[0] - 1e-3 || b.y0 > c[1] - 1e-3) ? null : c;   // (nothing left of it under its cut)
      });
      const pos = new Float32Array(n * 3), cd = C ? new Float32Array(n * 3) : null;
      let changed = false;
      for (let i = 0; i < n; i++) {
        const k = ids[i], c = cut[k], b = bb[k];
        if (c) { v.fromBufferAttribute(P, i).applyMatrix4(M); v.x = Math.min(v.x, c[0]); v.y = Math.min(v.y, c[1]); }
        else v.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
        v.applyMatrix4(Mi);
        pos[i * 3] = v.x - P.getX(i); pos[i * 3 + 1] = v.y - P.getY(i); pos[i * 3 + 2] = v.z - P.getZ(i);
        if (Math.abs(pos[i * 3]) + Math.abs(pos[i * 3 + 1]) + Math.abs(pos[i * 3 + 2]) > 1e-5) changed = true;
        if (cd && c) {
          const h = tcOf(C, i), to = recolor.find(([a]) => a === h);
          if (to) { col.copy(to[1]); cd[i * 3] = col.r - C!.getX(i); cd[i * 3 + 1] = col.g - C!.getY(i); cd[i * 3 + 2] = col.b - C!.getZ(i); changed = true; }
        }
        if ((i & STEP_VERTS) === STEP_VERTS) yield;
      }
      if (changed) this.carriageMeshes.push([o, addMorph(o, pos, cd)]);
    };
    for (const [o, trailer] of this.shapeParts()) { yield* visit.call(this, o, trailer); if ((o as THREE.Mesh).isMesh) yield; }

    // The grown parts: in the truck's frame the seat, lamps and a box's panelling (its street side
    // with the wall the cutaway hides), and in the trailer's a pantechnicon's.
    const belt = s.cabFloor + (s.cab === "cabover" ? 0.92 : 0.88);
    const B = new PartBatch(), Bs = new PartBatch(), head = new PartBatch(), tail = new PartBatch();
    seatParts(B, head, s, T, belt);
    const c = s.cargo, canopy = c ? Math.max(0, s.cabFront - 1.0 - c.x1) : 0;
    if (c?.kind === "box") { vanTrim(B, Bs, c, "RYDER & CO.", s.reefer ? "PURE ICE" : "CARRIERS", canopy); rearLamp(B, tail, head, c.x0 - 0.1, c.floor + 0.42, -(c.hw - 0.16)); }
    if (c?.kind === "flatbed") { drayParts(B, c); rearLamp(B, tail, head, c.x0 - 0.08, c.floor + 0.05, -(c.hw - 0.16)); }
    if (T.pivot > T.dash) for (const z of [-1, 1]) B.span(T.dash - 0.3, s.frameTop - 0.24, z * 0.36, T.pivot + 0.12, s.frameTop, z * 0.48, CC.woodDark);   // (the perch on to the forecarriage)
    // The cab's steps (kept for the climb: buildCab) hang from the floor on iron straps, two a side,
    // since the tank and boxes they were bolted to are gone.
    for (const z of [-1, 1]) for (const x of [s.cabFront - 0.07 - s.doorLen + 0.2, s.cabFront - 0.37])
      B.span(x - 0.025, 0.48, z * (s.cabHW + 0.02), x + 0.025, s.cabFloor - 0.1, z * (s.cabHW + 0.06), CC.iron);
    if (s.fifthWheel !== undefined) B.cyl(s.fifthWheel, s.frameTop + 0.08, 0, 0.62, 0.16, CC.woodDark, 12);   // (the trailer's turntable)
    this.growMesh(B.build(kit.paint), this.body);
    yield;
    this.growMesh(Bs.build(kit.paint), this.nearWall && !this.trailer ? this.nearWall : this.body);
    this.growMesh(head.build(this.lights.mats.head), this.body);
    yield;
    if (this.trailerBody) {
      const t = TRAILER, tc = { x0: t.rear, x1: t.front, floor: t.floor, top: t.top, hw: t.hw }, Bt = new PartBatch(), Bts = new PartBatch(), tl = new PartBatch(), tg = new PartBatch();
      vanTrim(Bt, Bts, tc, "RYDER & CO.", "PANTECHNICON", 0);
      rearLamp(Bt, tl, tg, t.rear - 0.12, t.floor + 0.42, -(t.hw - 0.16));
      this.growMesh(Bt.build(kit.paint), this.trailerBody);
      this.growMesh(Bts.build(kit.paint), this.nearWall ?? this.trailerBody);
      this.growMesh(tl.build(this.lights.mats.tail), this.trailerBody);
      this.growMesh(tg.build(this.lights.mats.head), this.trailerBody);
    } else this.growMesh(tail.build(this.lights.mats.tail), this.body);

    yield;
    // The spoked wheels, in the truck's wheels' slots (poseSpokes).
    this.spokes = new THREE.InstancedMesh(kit.spokeGeo, kit.paintInstanced, this.wheelSlots.length);
    this.spokes.frustumCulled = false; this.spokes.userData.look = "carriage";
    this.root.add(this.spokes);

    // The team: its axle bed, shafts or pole and harness, and the horses, turning with the front
    // wheels about the front axle (poseTeam).
    const lay = truckLayout(this.model), A = new PartBatch(), Sh = new PartBatch(), H = new PartBatch();
    teamGear(A, Sh, H, s, T, [lay.seat.x + 0.42 - T.pivot, lay.seat.y + 0.3, -0.42]);
    const root = new THREE.Group(), shafts = new THREE.Group(), harness = H.build(kit.paint)!;
    root.position.set(T.pivot, 0, 0);
    const sm = Sh.build(kit.paint)!; sm.position.set(-T.rear[0], -T.rear[1], 0); shafts.position.set(T.rear[0], T.rear[1], 0); shafts.add(sm);
    root.add(A.build(kit.paint)!, shafts, harness);
    const horses = new HorseTeam(kit.paintInstanced, HORSE_COATS[[2, 0, 3, 0, 1][TRUCK_MODELS.indexOf(this.model)]], T.horses.length);
    root.add(...horses.meshes);
    root.userData.look = "carriage";
    this.root.add(root);
    // (Unhitched, the shafts or pole tip forward about their back ends until their tips touch the ground.)
    const len = Math.hypot(T.tip[0] - T.rear[0], T.tip[1] - T.rear[1]);
    const tilt = Math.atan2(T.tip[1] - T.rear[1], T.tip[0] - T.rear[0]) + Math.asin(THREE.MathUtils.clamp((T.rear[1] - 0.04) / len, -1, 1));
    this.team = { root, shafts, harness, horses, base: new THREE.Matrix4(), tilt };
    this.carriageShown = -1;
  }
  // growMesh adds a grown part's mesh to `parent`, each primitive shrunk to its middle, to grow from
  // nothing with a look (a morph target, in `out`): the carriage's unless given.
  // (`from` "rise": each primitive flattened down to its lowest point instead, so it grows up from
  // what it stands on; a point: the whole mesh grows from there.)
  private growMesh(m: THREE.Mesh | null, parent: THREE.Object3D, out = this.carriageMeshes, look = "carriage", from: "rise" | THREE.Vector3 | null = null) {
    if (!m) return;
    const g = m.geometry, P = g.getAttribute("position") as THREE.BufferAttribute, ids = primIds(g), n = P.count;
    let np = 0; for (let i = 0; i < n; i++) np = Math.max(np, ids[i] + 1);
    const mid = new Float32Array(np * 3), cnt = new Float32Array(np), low = new Float32Array(np).fill(Infinity);
    for (let i = 0; i < n; i++) { const k = ids[i]; mid[k * 3] += P.getX(i); mid[k * 3 + 1] += P.getY(i); mid[k * 3 + 2] += P.getZ(i); cnt[k]++; low[k] = Math.min(low[k], P.getY(i)); }
    const d = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = ids[i];
      const x = from === "rise" ? P.getX(i) : from ? from.x : mid[k * 3] / cnt[k], y = from === "rise" ? low[k] : from ? from.y : mid[k * 3 + 1] / cnt[k], z = from === "rise" ? P.getZ(i) : from ? from.z : mid[k * 3 + 2] / cnt[k];
      d[i * 3] = P.getX(i) - x; d[i * 3 + 1] = P.getY(i) - y; d[i * 3 + 2] = P.getZ(i) - z;
      P.setXYZ(i, x, y, z);
    }
    m.frustumCulled = false; m.userData.look = look;
    out.push([m, addMorph(m, d, null)]);
    parent.add(m);
  }
  // carriageCut says what becomes of a primitive (its box b, its colour h, a TC colour or -1) of the
  // truck's paint or its driver's door (kind), in the truck's frame or its trailer's.
  private carriageCut(kind: "paint" | "door", trailer: boolean, b: PrimBox, h: number): CarriageCut {
    const s = this.spec, T = teamLayout(s), c = s.cargo, belt = s.cabFloor + (s.cab === "cabover" ? 0.92 : 0.88);
    const mid = b.z0 < -0.3 && b.z1 > 0.3;   // (it spans the middle: a floor, a front or back wall)
    if (h === TC.step) return KEEP;
    if (kind === "door") return h === TC.white ? (b.y0 > belt - 0.2 ? null : [Infinity, belt]) : h === TC.black ? KEEP : null;
    if (trailer) {
      // A trailer drops its skirts, landing gear and kingpin.
      if (h === TC.skirt || (h === TC.chrome && b.x1 < 0.1 && b.x0 > -0.1)) return null;
      if (h === TC.frame && !mid && b.x0 > -2.2 && b.x1 < -1.7) return null;
      return KEEP;
    }
    if (c && b.x0 >= c.x0 - 0.3 && b.x1 <= c.x1 + 0.06 && b.y0 >= c.floor - 0.36) return KEEP;   // (the box or deck)
    if (b.x0 >= s.cabBack - 0.35 && b.y0 >= s.cabFloor - 0.15) {
      // The cab: its sides to the belt line, its floor and back wall to the dashboard, and the grab
      // handles; the rest (roof, glass frames, hood, fenders, mirrors, the interior) goes.
      if (h === TC.chrome) return b.x0 >= s.cabBack && b.x1 <= s.cabFront && b.y1 <= belt + 0.4 ? KEEP : null;
      if (h !== TC.white && h !== TC.frame) return null;
      if (h === TC.white && (b.x0 > s.cabFront - 0.05 || b.y0 > belt - 0.2 || Math.max(-b.z0, b.z1) > s.cabHW + 0.01)) return null;
      return [mid ? T.dash : s.cabFront, belt];
    }
    // The chassis: its rails cut back to the dashboard, its cross members; no tank, battery box,
    // mudflaps, exhaust, bumper, fenders or fifth wheel.
    if (h === TC.frame) return b.z1 < -0.5 ? null : b.x1 - b.x0 > 2 ? [T.dash, Infinity] : KEEP;
    if (h === TC.black) return b.y0 >= 2 * s.wheelR - 0.05 || b.x0 > T.dash ? null : KEEP;
    if (h === TC.tank || h === TC.mud || h === TC.chrome || h === TC.alu || h === TC.white || h === TC.grille) return null;
    return KEEP;
  }
  // The spoked wheels: one to a side at each axle (a dual pair's outer one, moved in to the pair's
  // middle; the inner one left out), the front ones smaller, growing out of the tyres with the carriage.
  // A tandem keeps one axle, the tractor's forward one and the trailer's back one, so a pantechnicon
  // stands on wheels at its two ends.
  private axleLift(w: WheelSlot) { return !w.trailer ? 0 : this.trailerLift[w.x === TRAILER.axles[0] ? 0 : 1]; }
  private poseSpokes(tmat: THREE.Matrix4 | null) {
    const s = this.spec, T = teamLayout(s), KC = this.carriage;
    let i = 0;
    for (const w of this.wheelSlots) {
      const base = w.trailer ? TRAILER.rearZ : s.rearZ;
      const unused = (!w.steer && Math.abs(w.z) < base) || (w.trailer ? w.x !== Math.min(...TRAILER.axles) : !w.steer && w.x !== Math.max(...s.rearAxles));
      const r = w.steer ? w.r * T.front : w.trailer ? TRAILER.floor / 2 - 0.025 : w.r * T.back, z = w.steer ? w.z : Math.sign(w.z) * base;
      this.e.set(0, w.steer ? this.steer : 0, -this.distance / r);
      this.q.setFromEuler(this.e);
      this.m4.compose(this.v3.set(w.x, r + this.axleLift(w), z), this.q, unused ? this.s3.set(0, 0, 0) : this.s3.set(r, r, KC));
      if (w.trailer && tmat) this.m4.premultiply(tmat);
      this.spokes!.setMatrixAt(i++, this.m4);
    }
    this.spokes!.instanceMatrix.needsUpdate = true;
    this.spokes!.visible = KC > 0;
  }
  // The team turns with the front wheels and grows from the front axle with the carriage; the horses
  // walk on as far as the truck has come (horse.ts poseHorse), at its speed, scaled to their size.
  private poseTeam() {
    const t = this.team!, T = teamLayout(this.spec), KC = this.carriage;
    t.root.visible = KC > 0;
    if (!t.root.visible) return;
    t.root.rotation.y = this.steer;
    t.root.scale.setScalar(Math.max(KC, 1e-3));
    t.shafts.rotation.z = this.hitched ? 0 : -t.tilt;
    t.harness.visible = this.hitched; t.horses.visible = this.hitched;
    if (!this.hitched) return;
    const sc = T.scale, seed0 = TRUCK_MODELS.indexOf(this.model) * 0.31;
    T.horses.forEach(([x, z], j) => {
      t.base.makeScale(sc, sc, sc).setPosition(x - T.pivot, 0, z);
      t.horses.pose(j, t.base, this.distance / sc, this.speed / sc, this.time, seed0 + j * 0.53);
    });
    t.horses.commit();
  }

  // ---- construction --------------------------------------------------------------------------

  private lightBatches(): Record<LightKey, Batch> {
    const r = {} as Record<LightKey, Batch>;
    for (const k of LIGHT_KEYS) r[k] = new PartBatch();
    return r;
  }
  private addLights(parent: THREE.Object3D, lights: Record<LightKey, Batch>) {
    for (const k of LIGHT_KEYS) {
      const m = lights[k].build(this.lights.mats[k]);
      if (!m) continue;
      if (k === "head") m.userData.toonShrink = this.headLamps;
      parent.add(m);
    }
  }
  // A headlamp, a box from (x0, y0, z0) to (x1, y1, z1); the cartoon shrinks it away to its middle
  // (its own big round lamps light up in its place: toonEyes).
  private headLamps: ToonPart[] = [];
  private headLamp(B: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const start = B.view().count;
    B.span(x0, y0, z0, x1, y1, z1);
    this.headLamps.push({ start, count: B.view().count - start, c: new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2) });
  }

  private buildChassis(P: Batch, L: Record<LightKey, Batch>) {
    const s = this.spec, ft = s.frameTop;
    const rear = s.cargo ? s.cargo.x0 + 0.1 : -1.35;
    for (const z of [-1, 1]) P.span(rear, ft - 0.24, z * 0.36, s.noseFront - 0.15, ft, z * 0.48, TC.frame); // rails
    for (let x = rear + 0.3; x < s.cabBack; x += 1.1) P.span(x, ft - 0.2, -0.36, x + 0.08, ft - 0.04, 0.36, TC.frame);
    // Fuel tank (passenger side) and battery box (driver side), between the axles.
    const tx = Math.min(s.cabBack, s.frontAxle - 0.9) - 0.6;
    P.cyl(tx, ft - 0.36, 0.86, 0.25, 1.0, TC.tank, 10, 0, Math.PI / 2);
    // (Under the box's floor plate: on a box16 the floor is lower than its top would be, and its top lay in the deck's plane.)
    P.span(tx - 0.45, 0.38, -1.08, tx + 0.35, Math.min(0.86, (s.cargo?.floor ?? 1) - 0.13), -0.62, TC.frame);
    // Mudflaps behind the rear wheels.
    const mx = Math.min(...s.rearAxles) - s.wheelR - 0.12;
    for (const z of [-1, 1]) P.span(mx - 0.03, 0.18, z * 0.72, mx + 0.01, 0.9, z * 1.18, TC.mud);
    // Exhaust.
    // (Out to a tip past the bed's side, so the puffs, which blow out sideways, then rise and swell,
    // clear the floor and the wall instead of coming up through them.)
    if (s.exhaust === "pipe") {
      const [px, py, pz] = pipeMouth(s), end = pz - PIPE_MOUTH;
      P.cyl(px, py, end - 0.2, 0.05, 0.4, TC.chrome, 6, Math.PI / 2);
      this.exhaust.push(new THREE.Vector3(px, py, pz));
    }
    if (!s.cargo && s.cab === "daycab") { // tractor tail lights on the frame end
      for (const z of [-1, 1]) {
        L.tail.span(rear - 0.06, ft - 0.2, z * 0.62, rear, ft - 0.05, z * 0.9);
        (z < 0 ? L.sigL : L.sigR).span(rear - 0.06, ft - 0.2, z * 0.92, rear, ft - 0.05, z * 1.05);
      }
    }
  }

  // The truck as the sketch city draws it, `reach` of the way (0: not at all, 1: wholly; longday.ts:
  // on the road in, as far as the town has reached). It morphs in two steps. As soon as the sketch
  // begins, every part's creased edges are inked, fading in by SK.fade (sketch.ts skFadeInkMaterial)
  // while the kit tones its paint towards paper (applySketchTone). At SK_TRUCK_SWAP, when the truck
  // already reads as paper and ink, its body gives way to one built from scratch for line
  // (city-sketch/sketch-truck.ts), its glass with it, its wheels drawn so; its moving parts (the
  // doors, the ramp, the lift gate) stay, inked. Its liveries stay throughout, the Ryder logo as it is
  // everywhere else, drawn in the sketch's tones; the box's street side carries its own over to the
  // sketch's wall. All made the first time they are wanted.
  sketchLines(reach: number) {
    const inked = reach > 0, on = reach >= SK_TRUCK_SWAP;
    if (inked === this.sketchInked && on === this.sketchShown) return;
    this.sketchInked = inked; this.sketchShown = on;
    if (inked && !this.sketchInk) {
      const kit = this.kit, own = new Set<THREE.Material>([kit.paint, this.glass]);
      for (const parent of [this.body, this.trailerBody]) if (parent) for (const o of parent.children) if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && own.has(o.material as THREE.Material) && !this.clayIn.includes(o)) this.sketchHidden.push(o);   // (not the clay truck's: clayBody shows and hides those)
      // (The ink: every mesh's but the glass's, the liveries' flat panels' and the lamps'. The hidden
      // body's goes with it at the swap.)
      this.sketchInk = [];
      const skip = new Set<THREE.Material>([this.glass, kit.doorInside, kit.slatInside, ...Object.values(kit.livery), ...Object.values(this.lights.mats)]);
      const parts: THREE.Mesh[] = [];
      this.root.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !skip.has(o.material as THREE.Material)) parts.push(o); });
      for (const m of parts) { const e = skEdges(m.geometry); if (!e) continue; const l = new THREE.LineSegments(e, skFadeInkMaterial()); m.add(l); this.sketchInk.push(l); }
      const sk = buildSketchTruck(this.spec);
      this.body.add(sk.body); this.sketchParts.push(sk.body);
      if (sk.near) { this.body.add(sk.near); this.sketchNear = sk.near; }
      if (this.trailerBody) { const tr = buildSketchTrailer(TRAILER); this.trailerBody.add(tr.body, tr.near); this.sketchParts.push(tr.body); this.sketchNear = tr.near; }
      if (this.nearWall) {
        this.sketchHidden.push(this.nearWall);
        const side = new Set<THREE.Material>([kit.livery.liverySide16, kit.livery.liverySide26, kit.livery.liverySideTrailer]);
        for (const o of this.nearWall.children) if (o instanceof THREE.Mesh && side.has(o.material as THREE.Material)) this.sketchNear?.add(new THREE.Mesh(o.geometry, o.material));
      }
    }
    for (const l of this.sketchInk ?? []) l.visible = inked;
    for (const o of this.sketchHidden) o.visible = !on;
    for (const o of this.sketchParts) o.visible = on;
    this.applyWheelLook();
    this.applySketchNear();
  }
  // The truck as the pop-up town folds it, once `reach` (0..1; longday.ts: on the road in, as far as the
  // town has reached) passes PTK_SWAP: its body gives way to one of card (city-popup/popup-truck.ts),
  // its box's side liveries with it (its glass stays, in the card cab's window holes), its wheels card discs, its walk ramp lolly sticks.
  // Its other moving parts (the doors, the lift gate) and its lamps stay. The card truck carries the
  // Ryder livery drawn in crayon on its flaps, back doors and cab doors, and its flaps fold down as the rear
  // door opens (update).
  popupCard(reach: number) {
    const on = reach >= PTK_SWAP;
    if (on === this.popupShown) return;
    this.popupShown = on;
    if (on && !this.popupHidden) {
      const kit = this.kit, own = new Set<THREE.Material>([kit.paint, kit.livery.liverySide16, kit.livery.liverySide26, kit.livery.liverySideTrailer]);
      this.popupHidden = [];
      for (const parent of [this.body, this.trailerBody]) if (parent) for (const o of parent.children) if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && own.has(o.material as THREE.Material) && !this.clayIn.includes(o)) this.popupHidden.push(o);
      if (this.nearWall) this.popupHidden.push(this.nearWall);
      const pc = buildPopupTruck(this.spec, kit.paint);
      this.body.add(pc.body); this.popupParts.push(pc.body); this.popupFlaps.push(...pc.flaps);
      if (pc.near) { this.body.add(pc.near); this.popupNear = pc.near; }
      if (this.trailerBody) {
        const tr = buildPopupTrailer(TRAILER, kit.paint);
        this.trailerBody.add(tr.body, tr.near!); this.popupParts.push(tr.body); this.popupNear = tr.near; this.popupFlaps.push(...tr.flaps);
      }
      // (The walk ramp: lolly sticks in place of the metal one.)
      if (this.rampGroup) { const r = buildPopupRamp(this.rampGroup.userData.len, kit.paint); this.popupHidden.push(this.rampGroup.children[0]); this.rampGroup.add(r); this.popupParts.push(r); }
    }
    for (const o of this.popupHidden ?? []) o.visible = !on;
    for (const o of this.popupParts) o.visible = on;
    // (The back doors and the cab doors take the crayon livery.)
    if (this.carriage < 0.5) for (const m of this.rearOuter) m.material = on ? ptkRearMaterial() : this.kit.livery.liveryRear;
    const cabDoor = on ? ptkCabDoorMaterial() : this.kit.livery.liveryCabDoor;
    for (const o of [...this.body.children, ...this.driverDoor.children]) if (o instanceof THREE.Mesh && (o.material === this.kit.livery.liveryCabDoor || o.material === ptkCabDoorMaterial())) o.material = cabDoor;
    this.applyWheelLook();
    this.applySketchNear();
  }
  // The truck in Kneadham's clay (city-putty/putty-truck.ts), once `reach` (0..1; longday.ts: on the road in, as far as the town
  // has reached) passes a half: its outside gives way to a sculpted one, and its frame, its insides and its back doors stay.
  // Round then it stretches a little, slams down flat like a ball of clay and springs back past its height (claySquash). `baked` is for a truck that is flattened
  // (fleet.ts): the level of its models, its lamps in its paint, and with no logo if it is another firm's.
  private clay: ClayTruck | null = null; private clayShown = false; private clayHid: THREE.Object3D[] = []; private clayIn: THREE.Object3D[] = [];
  claySquash = 1;   // (how tall it is, of its own height: the driver in its cab is squashed with it, crew.ts ride)
  clayBody(reach: number, baked?: { level: number; plain: boolean }) {
    const on = reach >= 0.5, near = Math.abs(reach - 0.5) / CLAY_KNEAD;
    this.claySquash = near < 1 ? 1 - 0.55 * Math.cos(1.5 * Math.PI * near) * (1 - near) ** 2 : 1;
    if (on === this.clayShown) return;
    this.clayShown = on;
    if (on && !this.clay) {
      const kit = this.kit, L = this.lights.mats, P = kit.paint, logo = clayLogoMaterial(kit.livery.liverySide26);
      const C = this.clay = buildClayTruck(this.model, baked ? { paint: P, logo: baked.plain ? null : logo, head: P, tail: P, sigL: P, sigR: P } : { paint: P, logo, ...L }, baked?.level);
      this.clayLevel = baked?.level ?? 0;
      const own = new Set<THREE.Material>([this.glass, ...LIGHT_KEYS.map((k) => L[k]), ...Object.values(kit.livery)]);
      for (const host of [this.body, this.driverDoor, this.nearWall, this.trailerBody]) for (const o of [...host?.children ?? []]) {
        if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || this.rearOuter.includes(o)) continue;
        if (own.has(o.material as THREE.Material)) this.clayHid.push(o);
        else if (o.material === P) {
          this.clayHid.push(o);
          const g = clayInside(o.geometry, host === this.body ? this.spec : null, this.boxSpec?.top ?? Infinity);
          if (g) { const m = new THREE.Mesh(g, P); this.clayIn.push(m); host!.add(m); }
        }
      }
      const add = (host: THREE.Object3D | null, parts: THREE.Mesh[]) => { if (host && parts.length) { host.add(...parts); this.clayIn.push(...parts); } };
      add(this.body, C.body); add(this.driverDoor, C.door.map((m) => (m.position.set(0, 0, 0), m)));
      add(this.trailerBody, C.trailer); add(this.nearWall, [...C.near, ...C.trailerNear]);
      if (this.rampGroup && C.ramp) { this.clayHid.push(this.rampGroup.children[0]); add(this.rampGroup, [C.ramp]); }
      if (this.liftGroup && this.liftFlap && C.gate) {
        const [deck, flap] = C.gate;
        flap.scale.x = (GATE_FLAP - 0.005) / (GATE_LEN - GATE_FLAP - GATE_GAP); flap.position.y = 0.085;
        this.clayHid.push(this.liftGroup.children[0], this.liftFlap.children[0]); add(this.liftGroup, [deck]); add(this.liftFlap, [flap]);
      }
    }
    for (const o of this.clayHid) o.visible = !on;
    for (const o of this.clayIn) o.visible = on;
    this.applyWheelLook();
  }
  private clayLevel = 0;
  // The wheels as the look has them: drawn in the sketch city, card in the pop-up town.
  private applyWheelLook() {
    const kit = this.kit;
    this.wheels.geometry = this.clayShown ? clayWheel(this.clayLevel) : this.sketchShown ? (TRUCK_SKETCH_WHEEL.geo ??= sketchWheelGeometry(kit.paint))
      : this.popupShown ? (TRUCK_POPUP_WHEEL.geo ??= popupWheelGeometry(kit.paint)) : kit.wheelGeo;
  }
  // The box's street-side walls: its own, the sketch's and the card body's, by the look and the
  // camera's cutaway.
  private applySketchNear() {
    if (this.nearWall) this.nearWall.visible = !this.cutaway && !this.sketchShown && !this.popupShown;
    if (this.sketchNear) this.sketchNear.visible = !this.cutaway && this.sketchShown;
    if (this.popupNear) this.popupNear.visible = !this.cutaway && this.popupShown;
  }
  // backOpen is how far the cargo box's back is open, 0 to 1: its roll-up door, or the wider open of a
  // trailer's two leaves.
  get backOpen() { return this.shipShown ? Math.max(this.ship!.petal, this.rearDoor, this.trailerLeafL, this.trailerLeafR) : this.trailer ? Math.max(this.trailerLeafL, this.trailerLeafR) : this.rearDoor; }
  // The dome lights inside the cargo box and the cab (atmosphere.ts INTERIOR_LIGHT): for each, the
  // inside of the box in world space as (centre, yaw) and (half sizes, on), then the cartoon's
  // shape of it (domeShape), then the body's scale. Only the faces inside a box catch its light, so
  // the outside of the truck stays as it is.
  // cargoLight sets the cargo box's light and cabLight the cab's, which at a swap may be another
  // truck's (longday.ts).
  cargoLight(out: THREE.Vector4[], on: boolean) {
    const c = this.boxSpec, ib = this.toonR.findIndex((R) => R.x0 === c?.x0);
    if (c && this.boxParent) this.domeBox(out, 0, this.boxParent, c.x0 + 0.12, c.x1 - 0.07,   // starts behind the closed rear door (x0 + 0.09), which is one sheet
       c.floor - 0.01, c.top - (this.clayShown ? CLAY_CEILING - 0.01 : 0.07), c.hw - 0.06, on, this.trailer ? this.domeRegion(TRAILER_REGION[0], ATOMIC_TRAILER[0]) : ib >= 0 ? this.domeRegion(this.toonR[ib], this.atomicR[ib]) : null, 1, 0); else out[1].w = 0;
  }
  // The cab's light stays off the edges round its door and windows (CAB_DOME_IN): lit, they were
  // strips a centimetre wide, which sparkled as the view moved.
  cabLight(out: THREE.Vector4[], on: boolean) {
    const s = this.spec;
    this.domeBox(out, 7, this.body, s.cabBack + CAB_DOME_IN, s.cabFront - CAB_DOME_IN, s.cabFloor - 0.01, s.cabTop - CAB_DOME_IN, s.cabHW - CAB_DOME_IN, on && this.carriage < 0.5, this.domeRegion(this.toonR[0], this.atomicR[0]), 1 + (TOON_CAB - 1) * this.toon, CAB_DOME_OFF);   // (a carriage's seat is open)
  }
  // (The cartoon's region while it shows, else the atomic truck's in its place: toonR and atomicR
  // pair up.)
  private domeRegion(toon: ToonRegion | null, atomic: ToonRegion | null) { return this.toon > 0 ? toon : atomic; }
  private domeBox(out: THREE.Vector4[], i: number, parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, hw: number, on: boolean, R: ToonRegion | null, stretch: number, off: number) {
    parent.updateWorldMatrix(true, false);
    const c = this.ivTmp.set((x0 + x1) / 2, (y0 + y1) / 2, 0).applyMatrix4(parent.matrixWorld);
    const f = this.ivTmp2.set(1, 0, 0).transformDirection(parent.matrixWorld);
    const yaw = Math.atan2(-f.z, f.x), pitch = Math.atan2(f.y, Math.hypot(f.x, f.z));
    out[i].set(c.x, c.y, c.z, yaw);
    // (w: off 0, on 2 + the body's pitch, so the box tilts with it up a ramp: atmosphere.ts.)
    out[i + 1].set((x1 - x0) / 2, (y1 - y0) / 2, hw, on ? 2 + pitch : 0);
    out[i + 5].set(Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
    // (A cartoon's body squashes and stretches as it pulls away and stops: update.)
    const e = parent.matrixWorld.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]);
    // (Its roll, as a hovering ship sways: the sine of its turn about its own length, from how far its z axis points down.)
    out[i + 6].set(sx, sy, off, THREE.MathUtils.clamp(-e[9] / (Math.hypot(e[8], e[9], e[10]) * Math.cos(pitch)), -1, 1));
    this.domeShape(out, i + 2, (x0 + x1) / 2, (y0 + y1) / 2, R, stretch);
    // (The square of a radius holding all the box can light, so the shader passes over the rest
    // of the frame at once: the cartoon stretches the box up by X.y and puffs it out by up to
    // X.z, 0.6 X.z upwards; its rounding only pulls the lit space in.)
    const H = out[i + 1], X = out[i + 4], puff = Math.abs(X.z);
    X.w = 1.01 * Math.max(1, sx, sy) ** 2 * (H.x ** 2 + (H.y * (1 + 2 * Math.max(1, X.y) * (1 + 0.6 * puff))) ** 2 + (H.z * (1 + puff)) ** 2) + 0.01;
  }
  // cabInverse writes the inverse of the body's world matrix into `m`, which cabPlace takes.
  cabInverse(m: THREE.Matrix4): THREE.Matrix4 {
    this.body.updateWorldMatrix(true, false);
    return m.copy(this.body.matrixWorld).invert();
  }
  // cabPlace says where a world point is in the cab's inside, as it was built. The inside is a box of
  // its own, a little larger than the one the dome light fills (cabLight). The body's frame and its
  // squash and stretch are undone (by `inv`,
  // from cabInverse), then the cartoon's or the atomic truck's rounding (domeShape; atmosphere.ts
  // domeLit undoes them in the same order). The point comes back measured from the box's middle (p
  // itself, changed), and the box's half sizes go in `half`, so the point is inside when each of its
  // coordinates is within its half size.
  cabPlace(p: THREE.Vector3, half: THREE.Vector3, inv: THREE.Matrix4): THREE.Vector3 {
    const s = this.spec, toon = this.toon > 0, R = toon ? this.toonR[0] : this.atomicR[0], k = toon ? this.toon : this.atomic;
    const x0 = s.cabBack + 0.06, x1 = s.cabFront - 0.03, y0 = s.cabFloor - 0.01, y1 = s.cabTop - 0.06, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    half.set((x1 - x0) / 2, (y1 - y0) / 2, s.cabHW - 0.06);
    const m = p.applyMatrix4(inv).sub(this.ivTmp.set(cx, cy, 0)), H = half;
    m.y = (m.y + H.y) / (1 + (TOON_CAB - 1) * this.toon) - H.y;
    if (k <= 0) return m;
    const bx = 1 - Math.min(m.x * m.x / (H.x * H.x), 1), by = 1 - Math.min(m.y * m.y / (H.y * H.y), 1), bz = 1 - Math.min(m.z * m.z / (H.z * H.z), 1);
    m.z /= 1 + R.pillow * k * bx * by;
    m.y = (m.y + H.y) / (1 + 0.6 * R.pillow * k * bx * bz) - H.y;
    // (The rounding's bands start where domeShape has them, its radii shrunk by `k` as the morph does.)
    const st = PLACE_ST, rd = PLACE_RD, am = PLACE_AM, d = PLACE_D;
    const fr = R.frontFrom === undefined ? 1 : THREE.MathUtils.smoothstep(m.y, R.frontFrom - cy - 0.05, R.frontFrom - cy + 0.25);
    st[0] = m.x > 0 ? R.x1 - R.front * k - cx : cx - R.x0 - R.back * k; st[1] = R.y1 - R.top * k - cy; st[2] = R.hw - R.side * k;
    rd[0] = (m.x > 0 ? R.front * fr : R.back) * k; rd[1] = R.top * k; rd[2] = R.side * k;
    am[0] = Math.abs(m.x); am[1] = m.y; am[2] = Math.abs(m.z);
    for (let i = 0; i < 3; i++) d[i] = rd[i] > 1e-3 ? Math.max(am[i] - st[i], 0) / rd[i] : 0;
    const dm = Math.max(d[0], d[1], d[2]);
    if (dm > 0) {
      const l = Math.hypot(d[0], d[1], d[2]);
      for (let i = 0; i < 3; i++) if (d[i] > 1e-6) am[i] = st[i] + d[i] * (l / dm) * rd[i];
      m.set(Math.sign(m.x) * am[0], am[1], Math.sign(m.z) * am[2]);
    }
    return m;
  }
  // domeShape writes a dome-lit box's cartoon shape, by `toon`, into out[i..i+2], or the atomic
  // truck's, by `atomic`, while the cartoon is not showing. It is measured from the box's middle
  // (cx, cy): where each rounded band of its shell's region R starts (top, side, front, back), each
  // band's radius, then the height above which the front is rounded, how far the cab
  // is stretched up (stretch) and how much it is puffed out. The shader undoes the cartoon before it
  // tests the box (atmosphere.ts), so what the rounding pulls in past the box's walls, the shell
  // and the door's posts, stays out of the light.
  private domeShape(out: THREE.Vector4[], i: number, cx: number, cy: number, R: ToonRegion | null, stretch: number) {
    const k = R ? this.toon > 0 ? this.toon : this.atomic : 0;
    if (!R || k <= 0) { out[i].set(0, 0, 0, 0); out[i + 1].set(0, 0, 0, 0); out[i + 2].set(-1e3, 1, 0, 0); return; }
    out[i].set(R.y1 - R.top * k - cy, R.hw - R.side * k, R.x1 - R.front * k - cx, cx - R.x0 - R.back * k);
    out[i + 1].set(R.top * k, R.side * k, R.front * k, R.back * k);
    out[i + 2].set(R.frontFrom === undefined ? -1e3 : R.frontFrom - cy, stretch, R.pillow * k, 0);
  }

  private buildCab(P: Batch, L: Record<LightKey, Batch>, glass: Quad[], decals: Quad[]) {
    const s = this.spec, xb = s.cabBack, xf = s.cabFront, xn = s.noseFront, yf = s.cabFloor, yt = s.cabTop, hw = s.cabHW;
    const conventional = s.cab !== "cabover";
    const belt = yf + (conventional ? 0.88 : 0.92), winTop = yt - 0.16;
    const yh = conventional ? s.hoodTop : belt - 0.12;     // windshield sill
    const dxf = xf - 0.07, dxb = dxf - s.doorLen;
    P.span(xb, yf - 0.1, -hw, xf, yf, hw, TC.frame);                 // cab floor
    P.span(xb, yf, -hw, xb + 0.07, yt, hw, TC.white);                // back wall
    P.span(xb, yt - 0.07, -hw, xf, yt, hw, TC.white);                // roof
    P.span(xf - 0.07, yf, -hw, xf, yh, hw, TC.white);                // front below the windshield
    for (const z of [-1, 1]) P.span(xf - 0.07, yh, z * hw, xf, yt, z * (hw - 0.11), TC.white); // A-pillars
    P.span(xf - 0.07, winTop, -hw, xf, yt, hw, TC.white);            // windshield header
    glass.push({ x: xf - 0.035, y: (yh + winTop) / 2, z: 0, w: 2 * (hw - 0.11), h: winTop - yh, rotY: Math.PI / 2 });
    for (const z of [-1, 1]) {
      const zo = z * hw, zi = z * (hw - 0.07);
      P.span(xb + 0.07, yf, zo, dxb, yt - 0.07, zi, TC.white);       // rear quarter and B-pillar
      if (z > 0) { // passenger door: static
        P.span(dxb, yf, zo, dxf, belt, zi, TC.white);
        P.span(dxb, winTop, zo, dxf, yt - 0.07, zi, TC.white);
        P.span(dxf - 0.06, belt, zo, dxf, winTop, zi, TC.white);
        glass.push({ x: (dxb + dxf - 0.06) / 2, y: (belt + winTop) / 2, z: z * (hw - 0.035), w: dxf - 0.06 - dxb, h: winTop - belt });
        decals.push({ x: (dxb + dxf) / 2, y: (yf + belt) / 2, z: zo + 0.004, w: dxf - dxb, h: belt - yf });
      }
      // Steps and mirrors.
      P.span(dxb + 0.15, 0.5, z * (hw - 0.05), dxf - 0.25, 0.57, z * (hw + 0.16), TC.step);
      P.span(dxb + 0.15, yf - 0.32, z * (hw - 0.05), dxf - 0.25, yf - 0.25, z * (hw + 0.12), TC.step);
      // Grab handles for climbing in: one outside on the pillar behind the door, one just inside the
      // door opening on the pillar ahead of it (crew.ts cabGeom).
      P.span(dxb - 0.1, yf + 0.12, z * (hw + 0.035), dxb - 0.06, belt + 0.32, z * (hw + 0.075), TC.chrome);
      for (const y of [yf + 0.14, belt + 0.3]) P.span(dxb - 0.1, y - 0.02, zo, dxb - 0.06, y + 0.02, z * (hw + 0.075), TC.chrome);
      P.span(dxf - 0.07, yf + 0.3, z * (hw - 0.14), dxf - 0.03, belt + 0.25, z * (hw - 0.1), TC.chrome);
      P.span(xf - 0.2, belt + 0.38, zo, xf - 0.12, belt + 0.43, z * (hw + 0.24), TC.black);
      P.span(xf - 0.25, belt + 0.12, z * (hw + 0.2), xf - 0.11, belt + 0.62, z * (hw + 0.32), TC.black);
    }
    for (const z of [-0.3, 0, 0.3]) L.clrA.box(xf - 0.1, yt + 0.03, z, 0.08, 0.07, 0.12);   // (sunk 5 mm into the roof: on it, their feet lay in the roof cap's plane) // cab marker lights (taller than the roof cap)

    // Driver door (hinged at its front edge, swings out to -z).
    const D = new PartBatch(), dl = s.doorLen;
    D.span(-dl, yf, 0, 0, belt, 0.07, TC.white);
    D.span(-dl, winTop, 0, 0, yt - 0.07, 0.07, TC.white);
    D.span(-0.06, belt, 0, 0, winTop, 0.07, TC.white);
    D.span(-dl, belt, 0, -dl + 0.06, winTop, 0.07, TC.white);
    D.span(-dl + 0.05, yf + 0.05, 0.07, -0.05, belt, 0.09, TC.cabin);   // inner trim
    D.span(-dl + 0.12, belt - 0.15, -0.02, -dl + 0.3, belt - 0.1, 0, TC.black); // handle
    this.driverDoor.add(D.build(this.kit.paint)!);
    this.driverDoor.add(new THREE.Mesh(quadGeometry([{ x: -(dl - 0.06) / 2 - 0.06, y: (belt + winTop) / 2, z: 0.035, w: dl - 0.12, h: winTop - belt, rotY: Math.PI }]), this.glass));
    this.driverDoor.add(new THREE.Mesh(quadGeometry([{ x: -dl / 2, y: (yf + belt) / 2, z: -0.004, w: dl, h: belt - yf, rotY: Math.PI }]), this.kit.livery.liveryCabDoor));
    this.driverDoor.position.set(dxf, 0, -hw);
    this.body.add(this.driverDoor);

    // Roof cap and a sun visor over the windshield; wipers at its base.
    P.span(xb + 0.12, yt, -hw + 0.14, xf - 0.12, yt + 0.06, hw - 0.14, TC.white);
    P.span(xf - 0.04, winTop + 0.02, -hw + 0.06, xf + 0.14, winTop + 0.07, hw - 0.06, TC.black);
    for (const z of [-0.45, 0.35]) P.boxR(xf + 0.01, yh + 0.12, z, 0.03, 0.03, 0.62, TC.black, 0.35, 0, 0);
    const R2 = 2 * s.wheelR, fa = s.frontAxle;
    if (conventional) {
      // Hood: nearly as wide as the cab, its top sloping down to the grille.
      const hH = hw - 0.1, hl = xn - xf, drop = 0.2, nose = xn - 0.1;
      P.span(xf, 0.7, -hH, nose - 0.12, yh - drop - 0.06, hH, TC.white);
      P.boxR(xf + hl / 2 - 0.05, yh - drop / 2 - 0.1, 0, hl + 0.04, 0.2, 2 * hH, TC.white, 0, 0, -Math.atan(drop / hl));
      // Grille: a chrome surround, dark mesh recessed behind it, horizontal bars.
      const gy0 = 0.78, gy1 = yh - drop - 0.1, gz = 0.62;
      P.span(nose - 0.1, gy0, -gz + 0.06, nose - 0.04, gy1, gz - 0.06, TC.grille);
      P.span(nose - 0.06, gy1 - 0.05, -gz, nose + 0.02, gy1 + 0.04, gz, TC.chrome);
      P.span(nose - 0.06, gy0 - 0.04, -gz, nose + 0.02, gy0 + 0.04, gz, TC.chrome);
      for (const z of [-1, 1]) P.span(nose - 0.06, gy0, z * (gz - 0.06), nose + 0.02, gy1, z * gz, TC.chrome);
      for (let k = 1; k < 4; k++) { const y = gy0 + (gy1 - gy0) * k / 4; P.span(nose - 0.07, y - 0.015, -gz + 0.07, nose - 0.02, y + 0.015, gz - 0.07, TC.alu); }
      for (const z of [-1, 1]) {
        // Fender: a flare over the wheel and a corner running forward to the nose, carrying the
        // headlamp and the turn signal; a black liner in the wheel well.
        const zo = z * (hw + 0.08), zi = z * (hH - 0.32);
        P.span(fa - 0.72, R2 + 0.04, zi, fa + 0.6, R2 + 0.2, zo, TC.white);
        P.boxR(fa - 0.84, R2 - 0.12, (zi + zo) / 2, 0.36, 0.14, Math.abs(zo - zi), TC.white, 0, 0, 0.9);
        P.span(fa + 0.5, 0.7, zi, nose, R2 + 0.2, zo * 0.99, TC.white);
        P.span(nose - 0.3, R2 + 0.2, z * gz, nose - 0.04, yh - drop - 0.06, z * (hH - 0.02), TC.white);   // beside the grille
        P.span(fa - 0.7, R2 - 0.1, z * (hw - 0.45), fa + 0.5, R2 + 0.04, z * (hw - 0.05), TC.mud);
        this.headLamp(L.head, nose - 0.02, R2 - 0.08, z * (hH - 0.22), nose + 0.01, R2 + 0.1, z * (hH + 0.05));
        (z < 0 ? L.sigL : L.sigR).span(nose - 0.03, R2 - 0.08, z * (hH + 0.07), nose + 0.01, R2 + 0.1, z * (hw + 0.06));   // proud of the fender
      }
      // Bumper tight under the nose, a black valance below it.
      P.span(nose - 0.04, 0.44, -hw + 0.02, nose + 0.1, 0.7, hw - 0.02, TC.chrome);
      P.span(nose - 0.12, 0.3, -hw + 0.12, nose + 0.04, 0.44, hw - 0.12, TC.black);
    } else {
      // Cab-over face: a dark grille band with chrome slats, lamps in the corners, a wrapped bumper.
      P.span(xf - 0.02, yf + 0.12, -0.78, xf + 0.02, belt - 0.28, 0.78, TC.grille);
      for (let k = 0; k < 3; k++) { const y = yf + 0.2 + k * ((belt - 0.4 - yf - 0.2) / 2); P.span(xf + 0.003, y - 0.02, -0.74, xf + 0.035, y + 0.02, 0.74, TC.chrome); }
      for (const z of [-1, 1]) {
        P.span(xf - 0.02, yf + 0.12, z * 0.78, xf + 0.02, belt - 0.28, z * (hw - 0.02), TC.white);
        this.headLamp(L.head, xf, yf + 0.16, z * (hw - 0.36), xf + 0.04, yf + 0.36, z * (hw - 0.08));
        (z < 0 ? L.sigL : L.sigR).span(xf - 0.2, yf + 0.16, z * (hw - 0.02), xf - 0.02, yf + 0.36, z * (hw + 0.01));
        // Wheel arch: a white flare over a black liner.
        P.span(fa - 0.62, R2 + 0.03, z * (hw - 0.3), fa + 0.62, R2 + 0.16, z * (hw + 0.03), TC.white);
        P.span(fa - 0.6, R2 - 0.15, z * (hw - 0.4), fa + 0.6, R2 + 0.03, z * (hw - 0.05), TC.mud);
      }
      P.span(xf, 0.42, -hw + 0.04, xf + 0.12, 0.66, hw - 0.04, TC.chrome);
      for (const z of [-1, 1]) P.span(xf - 0.3, 0.42, z * (hw - 0.04), xf + 0.06, 0.66, z * (hw + 0.02), TC.black);   // bumper ends
    }

    this.anchors.driverEye.position.set(xf - 1.25, yf + 1.22, -0.55);
    this.anchors.passengerEye.position.set(xf - 1.25, yf + 1.22, 0.55);
    this.anchors.cabDoorGround.position.set(dxb - 0.3, 0, -(hw + 0.45));   // (truckExtents doorX, doorZ)
  }

  private buildInterior(P: Batch) {
    const s = this.spec, xb = s.cabBack, xf = s.cabFront, yf = s.cabFloor, yt = s.cabTop, hw = s.cabHW;
    const belt = yf + (s.cab === "cabover" ? 0.92 : 0.88), yd = belt - 0.05, winTop = yt - 0.16;
    P.span(xb + 0.09, yf, -hw + 0.07, xf - 0.07, yf + 0.01, hw - 0.09, TC.mat);                 // floor mat, clear of the trims
    P.span(xb + 0.07, yf, -hw + 0.07, xb + 0.09, yt - 0.07, hw - 0.07, TC.cabin);      // back wall trim
    P.span(xb + 0.07, yt - 0.09, -hw + 0.07, xf - 0.07, yt - 0.07, hw - 0.07, TC.cabin); // headliner
    P.span(xb + 0.07, yf, hw - 0.09, xf - 0.07, belt, hw - 0.07, TC.cabin);              // passenger side trim
    P.span(xf - 0.66, yd - 0.42, -hw + 0.08, xf - 0.075, yd, hw - 0.08, TC.dash);          // dashboard
    P.span(xf - 0.72, yd, -0.88, xf - 0.46, yd + 0.11, -0.22, TC.dash);                   // gauge hood
    P.span(xf - 1.42, yf + 0.01, -0.18, xf - 0.66, yf + 0.44, 0.18, TC.dash);                    // console
    for (const z of [-1, 1]) {                                                            // seats
      P.span(xf - 1.48, yf + 0.36, z * 0.25, xf - 0.96, yf + 0.5, z * 0.86, TC.seat);
      P.span(xf - 1.53, yf + 0.5, z * 0.27, xf - 1.4, yf + 1.22, z * 0.84, TC.seat);
      P.span(xf - 1.53, yf + 1.26, z * 0.38, xf - 1.43, yf + 1.46, z * 0.72, TC.seat);
      P.span(xf - 0.36, winTop - 0.05, z * 0.18, xf - 0.1, winTop, z * 0.94, TC.cabin);   // sun visors
    }
    // Coffee cup, clipboard, rear-view mirror.
    P.cyl(xf - 0.95, yf + 0.51, 0.0, 0.045, 0.13, TC.cup, 8);
    P.cyl(xf - 0.95, yf + 0.585, 0.0, 0.048, 0.02, TC.lid, 8);
    P.span(xf - 1.35, yf + 0.5, 0.35, xf - 1.05, yf + 0.52, 0.62, TC.wood);
    P.span(xf - 1.32, yf + 0.52, 0.38, xf - 1.08, yf + 0.53, 0.59, TC.paper);
    P.span(xf - 0.16, winTop - 0.12, -0.14, xf - 0.11, winTop - 0.05, 0.14, TC.black);
    P.span(xf - 0.14, winTop - 0.05, -0.01, xf - 0.12, winTop, 0.01, TC.black);

    // Gauges (lit) and speedometer needle.
    const G = new Batch();
    for (const z of [-0.68, -0.42]) G.cyl(xf - 0.715, yd + 0.02, z, 0.085, 0.02, 0xffffff, 12, 0, Math.PI / 2);   // faces 5 mm proud of the hood
    this.body.add(G.build(this.lights.mats.gauge)!);
    const N = new Batch(); N.span(-0.006, 0, -0.004, 0.006, 0.07, 0.004, TC.red);
    this.needle.add(N.build(this.kit.paint)!);
    this.needle.position.set(xf - 0.725, yd + 0.02, -0.68);
    this.body.add(this.needle);

    // Steering wheel: a ring of short segments, three spokes, a red hub.
    const W = new Batch();
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      W.boxR(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0.1, 0.035, 0.035, TC.black, 0, 0, a + Math.PI / 2);
    }
    for (const a of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) W.boxR(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, 0.2, 0.03, 0.025, TC.black, 0, 0, a);
    W.cyl(0, 0, 0, 0.055, 0.04, TC.red, 10, Math.PI / 2);
    this.steeringWheel = W.build(this.kit.paint)!;
    this.wheelPivot.add(this.steeringWheel);
    this.wheelPivot.position.set(xf - 0.92, yd + 0.02, -0.55);
    this.wheelPivot.rotation.set(-0.5, -Math.PI / 2, 0, "YXZ"); // face the driver (-x), top tilted toward the dash
    this.body.add(this.wheelPivot);
    P.boxR(xf - 0.78, yd - 0.06, -0.55, 0.32, 0.07, 0.07, TC.black, 0, 0, -0.5);          // column

    // Tablet on a dash mount, angled toward the driver. It stands far enough over that the gauge hood hides none of it from
    // the driver's eye.
    const tablet = new THREE.Group();
    const T = new Batch(); T.span(0.005, -0.145, -0.215, 0.03, 0.145, 0.215, TC.black);
    tablet.add(T.build(this.kit.paint)!);
    tablet.add(new THREE.Mesh(quadGeometry([{ x: 0, y: 0, z: 0, w: 0.4, h: 0.26, rotY: -Math.PI / 2 }]), this.tabletMat));
    tablet.position.set(xf - 0.6, yd + 0.2, 0.08);
    tablet.rotation.z = -0.3;
    this.body.add(tablet);
    P.span(xf - 0.6, yd, 0.07, xf - 0.56, yd + 0.08, 0.09, TC.black);
    this.anchors.tablet.position.copy(tablet.position);

    // Bobblehead on the dash (passenger side) and a pine-tree air freshener on the mirror.
    const BB = new Batch();
    BB.cyl(0, 0.05, 0, 0.03, 0.1, 0x2050c0, 6);
    this.body.add(BB.build(this.kit.paint)!.translateX(xf - 0.3).translateY(yd).translateZ(0.72));
    const H = new Batch(); H.box(0, 0.045, 0, 0.07, 0.07, 0.07, TC.skin); H.box(0, 0.088, 0, 0.075, 0.02, 0.075, TC.red);
    this.bobbleHead.add(H.build(this.kit.paint)!);
    this.bobbleHead.position.set(xf - 0.3, yd + 0.1, 0.72);
    this.body.add(this.bobbleHead);
    const F = new Batch(); F.span(-0.002, -0.06, -0.002, 0.002, 0, 0.002, TC.paper); F.cone(0, -0.11, 0, 0.035, 0.09, TC.tree, 4);
    this.freshener.add(F.build(this.kit.paint)!);
    this.freshener.position.set(xf - 0.135, winTop - 0.12, 0.08);
    this.body.add(this.freshener);
  }

  private buildBox(P: Batch, L: Record<LightKey, Batch>, c: CargoSpec, parent: THREE.Object3D, reefer: boolean, swing = false) {
    const { x0, x1, floor: yfl, top: yt, hw } = c;
    this.boxParent = parent; this.boxSpec = c;
    // (Parts that meet are kept off each other's planes: faces sharing a plane flicker.)
    P.span(x0 + 0.02, yfl - 0.12, -hw + 0.06, x1, yfl, hw - 0.06, TC.frame);    // floor plate, inside the walls (2 cm in from the back, where a stowed ramp ends)
    // The street-side (left) wall is its own group so the camera's interior cutaway can hide it.
    const W = new Batch();
    for (const z of [-1, 1]) (z < 0 ? W : P).span(x0, yfl - 0.12, z * (hw - 0.05), x1, yt, z * hw, TC.white);
    P.span(x0, yt - 0.06, -hw, x1, yt, hw, TC.white);                           // roof
    P.span(x1 - 0.06, yfl, -hw, x1, yt, hw, TC.white);                          // front wall
    for (const z of [-1, 1]) P.span(x0 - 0.04, yfl - 0.13, z * (hw - 0.12), x0 + 0.06, yt, z * hw, TC.white); // rear posts (a cm below the floor plate's underside)
    P.span(x0 - 0.04, yt - 0.28, -hw, x0 + 0.06, yt, hw, TC.white);             // rear header
    P.span(x0 - 0.055, yfl - 0.13, -hw + 0.125, x0 + 0.06, yfl + 0.02, hw - 0.125, TC.alu);   // rear sill, between the posts (its foot and back off the floor plate's and the doors' planes)
    for (let x = x0 + 0.3; x < x1; x += 0.6) P.span(x, yfl - 0.3, -hw + 0.06, x + 0.08, yfl - 0.12, hw - 0.06, TC.frame);
    // Under-ride guard.
    P.span(x0 + 0.05, 0.42, -hw + 0.12, x0 + 0.16, 0.58, hw - 0.12, TC.black);
    for (const z of [-1, 1]) P.span(x0 + 0.08, 0.58, z * (hw - 0.45), x0 + 0.14, yfl - 0.3, z * (hw - 0.35), TC.black);
    // Interior liner, floor and E-track.
    for (const z of [-1, 1]) {
      const B = z < 0 ? W : P;
      B.span(x0 + 0.06, yfl, z * (hw - 0.07), x1 - 0.06, yt - 0.06, z * (hw - 0.05), TC.plywood);
      for (const y of [yfl + 0.9, yfl + 1.6]) B.span(x0 + 0.1, y, z * (hw - 0.075), x1 - 0.1, y + 0.08, z * (hw - 0.07), TC.frame);
    }
    P.span(x0 + 0.06, yt - 0.08, -hw + 0.07, x1 - 0.06, yt - 0.06, hw - 0.07, TC.plywood);
    P.span(x1 - 0.08, yfl + 0.012, -hw + 0.07, x1 - 0.06, yt - 0.06, hw - 0.07, TC.plywood);   // (standing on the deck, which stops at its face)
    P.span(x0 + 0.02, yfl, -hw + 0.07, x1 - 0.08, yfl + 0.012, hw - 0.07, TC.deck);
    if (reefer) {
      P.span(x1, yt - 0.96, -0.85, x1 + 0.42, yt - 0.05, 0.85, TC.reefer);   // (its foot a cm into the cab's roof, under the roof cap's)
      P.span(x1 + 0.42, yt - 0.85, -0.7, x1 + 0.44, yt - 0.15, 0.7, TC.grille);
      for (const z of [-0.35, 0.35]) P.cyl(x1 + 0.445, yt - 0.5, z, 0.22, 0.01, TC.black, 10, 0, Math.PI / 2);
      for (const z of [-1, 1]) P.span(x0 + 0.06, yfl + 0.02, z * (hw - 0.13), x0 + 0.08, yt - 0.29, z * (hw - 0.11), TC.frost);
      P.span(x0 + 0.06, yt - 0.31, -hw + 0.12, x0 + 0.08, yt - 0.29, hw - 0.12, TC.frost);
    }
    // Lights.
    for (const z of [-1, 1]) {
      L.tail.span(x0 - 0.07, yfl - 0.36, z * (hw - 0.32), x0, yfl - 0.16, z * (hw - 0.06));
      L.reverse.span(x0 - 0.07, yfl - 0.36, z * (hw - 0.46), x0, yfl - 0.16, z * (hw - 0.34));
      (z < 0 ? L.sigL : L.sigR).span(x0 - 0.07, yfl - 0.36, z * (hw - 0.62), x0, yfl - 0.16, z * (hw - 0.48));
      L.clrA.box(x1 + 0.01, yt - 0.1, z * (hw - 0.05), 0.06, 0.08, 0.08);   // (all of it within toonNear of the box, which takes it round the corner whole)
      L.clrR.box(x0 - 0.06, yt - 0.12, z * (hw - 0.06), 0.06, 0.08, 0.08);
      L.clrA.box(x1 - 0.25, yfl + 0.02, z * (hw + 0.01), 0.12, 0.07, 0.03);
      L.clrR.box(x0 + 0.25, yfl + 0.02, z * (hw + 0.01), 0.12, 0.07, 0.03);
    }
    for (const z of [-0.25, 0, 0.25]) L.clrR.box(x0 - 0.06, yt - 0.14, z, 0.06, 0.07, 0.1);
    // Side livery.
    const sideH = yt - (yfl - 0.12), sideY = (yt + yfl - 0.12) / 2;
    parent.add(new THREE.Mesh(quadGeometry([{ x: (x0 + x1) / 2, y: sideY, z: hw + 0.004, w: x1 - x0, h: sideH }]), this.kit.livery[c.livery]));
    const near = new THREE.Group();
    near.add(W.build(this.kit.paint)!);
    near.add(new THREE.Mesh(quadGeometry([{ x: (x0 + x1) / 2, y: sideY, z: -hw - 0.004, w: x1 - x0, h: sideH, rotY: Math.PI }]), this.kit.livery[c.livery]));
    parent.add(near);
    this.nearWall = near;
    const openH = (yt - 0.28) - yfl;   // (truckLayout's doorTop - floor)
    if (swing) {
      // Two leaves hinged at the rear corners; each carries half of the rear livery.
      const wl = hw - 0.04;
      for (const side of [1, -1]) {
        const leaf = new THREE.Group();
        // In the leaf's own frame (origin at the hinge): x along the trailer, z across it.
        const geo = quadGeometry([{ x: -0.045, y: yfl + openH / 2, z: side > 0 ? -wl / 2 : wl / 2, w: wl, h: openH, rotY: -Math.PI / 2,
          u0: side > 0 ? 0.5 : 0, u1: side > 0 ? 1 : 0.5 }]);
        const outer = new THREE.Mesh(geo, this.kit.livery.liveryRear);
        leaf.add(outer, new THREE.Mesh(geo, this.kit.doorInside));
        this.rearOuter.push(outer);
        const frame = new Batch(); frame.span(-0.04, yfl, side > 0 ? -wl : 0, 0, yfl + openH, side > 0 ? 0 : wl, TC.white);
        // Two lock rods down its face, each with its handle low down, swung in towards the hinge
        // (the crew lifts them: chores.ts leafAt), and their keepers top and bottom.
        for (const f of [0.42, 0.82]) {
          const z = -side * wl * f;
          // (The rod 7 mm off the door's face, its keepers 3: each face in a plane of its own.)
          frame.span(-0.085, yfl - 0.04, z - 0.022, -0.052, yfl + openH + 0.03, z + 0.022, TC.chrome);
          const hz0 = Math.min(z, z + side * 0.3), hz1 = Math.max(z, z + side * 0.3);
          frame.span(-0.11, LEAF_HANDLE_Y - 0.03, hz0, -0.08, LEAF_HANDLE_Y + 0.03, hz1, TC.chrome);
          for (const y of [yfl + 0.06, yfl + openH - 0.06]) frame.span(-0.1, y - 0.04, z - 0.05, -0.048, y + 0.04, z + 0.05, TC.frame);
        }
        leaf.add(frame.build(this.kit.paint)!);
        leaf.position.set(x0 - 0.02, 0, side * (hw - 0.02));
        parent.add(leaf);
        this.trailerLeaves.push(leaf);
      }
    } else {
      // (Each slat is cut into SLAT_COLS pieces across, so the cartoon can bend it round the box's corners.)
      const n = 10, m = SLAT_COLS, geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * m * 18), 3));
      const uv = new Float32Array(n * m * 12);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const v0 = i / n, v1 = (i + 1) / n, u0 = j / m, u1 = (j + 1) / m;
        uv.set([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], (i * m + j) * 12);
      }
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * m * 18), 3));
      const outer = new THREE.Mesh(geo, this.kit.livery.liveryRear);
      const inner = new THREE.Mesh(geo, this.kit.slatInside);
      parent.add(outer, inner); this.slatMeshes = [outer, inner];
      this.rearOuter.push(outer);
      // The pull strap: a webbing strip hanging from the middle of the door's bottom edge, just
      // outside it, long enough that its end is in reach from the street when the door is up.
      // Below the floor it is folded over the sill (hidden), so it is only seen once the door opens.
      const strapLen = Math.max(0.6, yfl + openH - STRAP_END);
      // Safety orange with a reflective weave: it shows against the dark street and the lit bed
      // alike, glowing faintly once the lights are on.
      const SB = new Batch();
      SB.span(-0.006, -1, -0.04, 0.006, 0, 0.04, 0xffffff);
      const strap = SB.build(this.strapMat)!;
      parent.add(strap);
      this.slats = { geo, n, x: x0 + 0.09, floor: yfl, track: yt - 0.12, open: openH, halfW: hw - 0.12, last: NaN, lastToon: NaN, lastAtomic: NaN, strap, strapLen,
        region: this.toonR.find((R) => R.x0 === x0) ?? null, atomicRegion: this.atomicR.find((R) => R.x0 === x0) ?? null };
      this.layoutSlats(0);
    }
    this.anchors.rearGround.position.set(x0 - 0.9, 0, 0);
    this.anchors.cargoSill.position.set(x0 + 0.2, yfl, 0);
  }

  // The roll-up door in the truck frame: the plane of the closed door (x), and its bottom edge's
  // height when open by f: floor + min(f * open, lv) (above lv the slats run forward under the
  // roof). Null for bodies without one.
  // `strap`: how far the pull strap hangs below that edge, at STRAP_X behind the door plane.
  doorGeom(): DoorGeom | null {
    const S = this.slats;
    return S ? { x: S.x, floor: S.floor, open: S.open, lv: S.track - S.floor, strap: S.strapLen } : null;
  }

  // The house's front door on the truck's back in place of its shutter, which the crew set each frame (housedoor.ts), or null.
  houseDoor: HouseDoor | null = null;
  private houseLeaves: HouseLeaves | null = null; private houseWas = false; private slatMeshes: THREE.Mesh[] = [];
  private poseHouseDoor() {
    const H = this.houseDoor, S = this.slats, shut = H ? H.shut ?? 1 - this.rearDoor : 0;
    if (this.houseLeaves) this.houseLeaves.root.visible = !!H;
    // (The shutter keeps out of the way of leaves that open in its place.)
    for (const m of this.slatMeshes) m.visible = !H || H.shut !== null || shut > 0.999;
    if (!H || !S) return;
    if (this.houseLeaves?.panel !== H.panel) {
      this.houseLeaves?.dispose(); const L = this.houseLeaves = new HouseLeaves(S.halfW + 0.04, S.track - S.floor + 0.02, H.panel, this.kit.paint);
      L.root.position.set(S.x - 0.03, S.floor, 0); this.body.add(L.root);
    }
    this.houseLeaves.pose(shut, H.gone); S.strap.visible = false;
  }

  // The cab's door and the roll-up door where `cabDoor` and `rearDoor` have them.
  poseDoors() {
    this.driverDoor.rotation.y = -1.25 * ease(this.cabDoor);
    if (this.slats && (Math.abs(this.slats.last - this.rearDoor) > 1e-4 || this.slats.lastToon !== this.toon || this.slats.lastAtomic !== this.atomic || this.houseWas)) this.layoutSlats(this.rearDoor);
    if (this.houseDoor || this.houseWas) this.poseHouseDoor();
    this.houseWas = !!this.houseDoor;
  }

  // Roll-up door: slats ride a track up the door opening, then forward under the roof. In the
  // cartoon (toon) each point goes as far towards where the rounded box has it (toonRound) as the
  // rest of the truck's morph does. The box's back is not rounded, so the door stays flat and only
  // its top corners come in to fit the rounded frame, and rolled up it follows the roof. Its normals
  // are worked out from its faces: up under the roof they face down into the box.
  private layoutSlats(f: number) {
    const S = this.slats!, K = this.toon, R = K > 0 ? S.region : null, KA = this.atomic, RA = KA > 0 ? S.atomicRegion : null; S.last = f; S.lastToon = K; S.lastAtomic = KA;
    const pos = S.geo.attributes.position.array as Float32Array, P = this.v3, Q = this.s3;
    const h = S.open / S.n, lv = S.track - S.floor, m = SLAT_COLS;
    const pt = (s: number): [number, number] => (s <= lv ? [S.x, S.floor + s] : [S.x + (s - lv), S.track]);
    let o = 0;
    const put = (x: number, y: number, z: number) => {
      P.set(x, y, z);
      if (R && regionAt([R], P)) P.lerp(toonRound(R, Q.copy(P)), K);
      else if (RA && regionAt([RA], P)) P.lerp(toonRound(RA, Q.copy(P)), KA);
      pos[o++] = P.x; pos[o++] = P.y; pos[o++] = P.z;
    };
    for (let i = 0; i < S.n; i++) {
      const [xa, ya] = pt(i * h + f * S.open), [xb, yb] = pt((i + 1) * h + f * S.open);
      for (let j = 0; j < m; j++) {
        const z0 = S.halfW * (2 * j / m - 1), z1 = S.halfW * (2 * (j + 1) / m - 1);
        put(xa, ya, z0); put(xa, ya, z1); put(xb, yb, z1); put(xa, ya, z0); put(xb, yb, z1); put(xb, yb, z0);
      }
    }
    const N = S.geo.attributes.normal as THREE.BufferAttribute;
    faceNormals(pos, N.array, N.array as Float32Array);
    S.geo.attributes.position.needsUpdate = true; N.needsUpdate = true;
    S.geo.computeBoundingSphere();
    // The strap hangs straight down from the bottom edge (the driver's hands hold it on that line).
    const edge = S.floor + Math.min(f * S.open, lv), hang = Math.min(S.strapLen, edge - S.floor);
    S.strap.visible = hang > 0.02;
    S.strap.position.set(S.x - STRAP_X, edge, 0);
    S.strap.scale.y = Math.max(hang, 0.001);
  }

  private buildFlatbed(P: Batch, L: Record<LightKey, Batch>, c: CargoSpec) {
    const { x0, x1, floor: yfl, hw } = c;
    P.span(x0, yfl - 0.15, -hw, x1, yfl, hw, TC.wood);
    for (const z of [-1, 1]) {
      P.span(x0 - 0.02, yfl - 0.2, z * (hw - 0.03), x1 + 0.02, yfl - 0.02, z * (hw + 0.03), TC.black);
      for (let x = x0 + 0.3; x < x1; x += 0.6) P.span(x, yfl - 0.24, z * (hw + 0.02), x + 0.07, yfl - 0.02, z * (hw + 0.06), TC.black);
      P.span(x1 - 0.1, yfl, z * (hw - 0.12), x1 - 0.02, yfl + 1.55, z * (hw - 0.04), TC.black);
    }
    for (let y = yfl + 0.3; y < yfl + 1.6; y += 0.3) P.span(x1 - 0.1, y, -hw + 0.04, x1 - 0.02, y + 0.06, hw - 0.04, TC.black);
    for (let x = x0 + 0.3; x < x1; x += 0.6) P.span(x, yfl - 0.34, -hw + 0.1, x + 0.08, yfl - 0.15, hw - 0.1, TC.frame);
    for (const z of [-1, 1]) {
      L.tail.span(x0 - 0.06, yfl - 0.22, z * (hw - 0.32), x0, yfl - 0.05, z * (hw - 0.06));
      L.reverse.span(x0 - 0.06, yfl - 0.22, z * (hw - 0.46), x0, yfl - 0.05, z * (hw - 0.34));
      (z < 0 ? L.sigL : L.sigR).span(x0 - 0.06, yfl - 0.22, z * (hw - 0.62), x0, yfl - 0.05, z * (hw - 0.48));
    }
    P.span(x0 + 0.05, 0.42, -hw + 0.12, x0 + 0.16, 0.58, hw - 0.12, TC.black);
    this.anchors.rearGround.position.set(x0 - 0.9, 0, 0);
    this.anchors.cargoSill.position.set(x0 + 0.4, yfl, 0);
  }

  private buildTractorExtras(P: Batch, L: Record<LightKey, Batch>) {
    const s = this.spec, xb = s.cabBack, xf = s.cabFront, yt = s.cabTop, hw = s.cabHW, ft = s.frameTop;
    // Roof fairing: a smooth ramp from the windshield header up to the trailer's height.
    const ax = xf - 0.15, ay = yt + 0.04, bx = xb + 0.05, by = yt + 0.82;
    const len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
    P.boxR((ax + bx) / 2, (ay + by) / 2 - 0.04, 0, len, 0.08, 2 * hw - 0.16, TC.white, 0, 0, ang);
    P.span(xb, yt, -hw + 0.1, xb + 0.4, by, hw - 0.1, TC.white);                       // its back
    for (let k = 0; k < 4; k++) {                                                        // sides, filled under the ramp
      const x0 = bx + (ax - bx) * k / 4, x1 = bx + (ax - bx) * (k + 1) / 4, top = by + (ay - by) * (k + 0.5) / 4;
      P.span(Math.min(x0, x1), yt, -hw + 0.1, Math.max(x0, x1), top, hw - 0.1, TC.white);
    }
    for (const z of [-1, 1]) {
      P.span(xb - EXTENDER_LEN, s.cabFloor, z * (hw - 0.03), xb, yt + 0.75, z * hw, TC.white); // side extenders
      P.cyl(xb - STACK_BACK, (ft + STACK_TOP) / 2, z * STACK_Z, STACK_R, STACK_TOP - ft, TC.chrome, 8); // stacks
      P.span(xb - 0.24, ft + 0.6, z * 0.93, xb - 0.2, ft + 1.6, z * 1.07, TC.chrome);   // heat shields
      P.span(-1.15, 2 * s.wheelR + 0.04, z * 0.72, 1.15, 2 * s.wheelR + 0.1, z * 1.28, TC.black); // quarter fenders
      this.exhaust.push(new THREE.Vector3(xb - 0.14, 4.1, z * 1.0));
    }
    const fw = s.fifthWheel ?? 0;
    P.span(fw - 0.6, ft, -0.95, fw + 0.6, ft + 0.14, 0.95, TC.black);
    P.span(fw - 0.62, ft + 0.14, -0.1, fw + 0.1, ft + 0.15, 0.1, TC.frame);
    P.span(xb - 1.2, ft, -0.5, xb - 0.3, ft + 0.05, 0.5, TC.alu);
    void L;
  }

  private buildRamp(c: CargoSpec) {
    const len = c.floor > 1 ? 3.6 : 3.0;
    const R = new Batch();
    R.span(-len, -0.04, -0.45, 0, 0, 0.45, TC.alu);
    for (const z of [-1, 1]) R.span(-len, 0, z * 0.45, 0, 0.07, z * 0.39, TC.chrome);
    for (let x = -len + 0.15; x < -0.1; x += 0.3) R.span(x, 0, -0.39, x + 0.05, 0.012, 0.39, TC.hub);
    this.rampGroup = new THREE.Group();
    this.rampGroup.add(R.build(this.kit.paint)!);
    this.rampGroup.userData.len = len;
    this.body.add(this.rampGroup);
  }

  private buildLiftgate(P: Batch, c: CargoSpec) {
    for (const z of [-1, 1]) P.span(c.x0 - 0.03, GATE_CTL_Y - 0.1, z * (c.hw - 0.01), c.x0 + 0.05, GATE_CTL_Y + 0.1, z * (c.hw + GATE_CTL_OUT), TC.black);
    const G = new Batch(), len = GATE_LEN - GATE_FLAP - GATE_GAP;
    G.span(-len, -0.085, -c.hw + 0.15, 0, -0.005, c.hw - 0.15, TC.alu);   // (5 mm off the planes of the chassis it folds under)
    for (let x = -len + 0.1; x < -0.05; x += 0.2) G.span(x, 0, -c.hw + 0.18, x + 0.06, 0.01, c.hw - 0.18, TC.hub);
    for (const z of [-1, 1]) G.span(-0.08, -0.08, z * (c.hw - 0.2), -0.005, 0.12, z * (c.hw - 0.12), TC.black);
    this.liftGroup = new THREE.Group();
    this.liftGroup.add(G.build(this.kit.paint)!);
    // The flip-over end: hinged at the deck's outer bottom edge (5 mm off its end), level with it
    // when out and folded flat under it when stowed.
    const F = new Batch(), f = GATE_FLAP - 0.005;
    F.span(-f, 0, -c.hw + 0.15, 0, 0.08, c.hw - 0.15, TC.alu);
    for (let x = -f + 0.08; x < -0.05; x += 0.2) F.span(x, 0.085, -c.hw + 0.18, x + 0.06, 0.095, c.hw - 0.18, TC.hub);
    this.liftFlap = new THREE.Group();
    this.liftFlap.position.set(-len - 0.005, -0.085, 0);
    this.liftFlap.rotation.z = Math.PI;
    this.liftFlap.add(F.build(this.kit.paint)!);
    this.liftGroup.add(this.liftFlap);
    this.body.add(this.liftGroup);
  }

  private buildTrailer(fifthWheel: number) {
    const t = TRAILER, P = new PartBatch(), L = this.lightBatches();
    this.trailer = new THREE.Group();
    this.trailer.position.set(fifthWheel, 0, 0);
    this.trailer.rotation.order = "YXZ";   // (turned, then rolled about its length, then pitched: poseTrailer)
    this.trailerBody = new THREE.Group();
    this.trailer.add(this.trailerBody);
    const c: CargoSpec = { kind: "box", x0: t.rear, x1: t.front, floor: t.floor, top: t.top, hw: t.hw, livery: "liverySideTrailer" };
    this.buildBox(P, L, c, this.trailerBody, false, true);
    // Landing gear, upper coupler, skirts, sliding tandem.
    for (const z of [-1, 1]) {
      P.span(-2.0, 0.28, z * 0.55, -1.86, t.floor - 0.1, z * 0.66, TC.frame);
      P.span(-2.08, 0.2, z * 0.5, -1.78, 0.28, z * 0.72, TC.frame);
      P.span(-3.4, 0.48, z * (t.hw - 0.05), t.axles[0] + 1, t.floor - 0.12, z * (t.hw - 0.02), TC.skirt);   // (The skirt stops a metre short of the tandem.)
      P.span(t.axles[1] - 0.65, 0.62, z * 0.5, t.axles[0] + 0.6, t.floor - 0.12, z * 0.6, TC.frame);   // (The tandem's slider runs past its axles.)
    }
    P.span(-0.58, t.floor - 0.18, -0.9, t.front, t.floor - 0.12, 0.9, TC.frame);   // (its front just behind the fifth wheel's)
    P.span(-0.05, t.floor - 0.3, -0.05, 0.05, t.floor - 0.18, 0.05, TC.chrome);   // kingpin
    // The underride guard under its back, a little out behind the doors: a bar across on two
    // struts down from the frame (the crew steps on it, its top UNDERRIDE_Y, climbing in).
    P.span(t.rear - 0.27, UNDERRIDE_Y - 0.13, -(t.hw - 0.14), t.rear - 0.13, UNDERRIDE_Y, t.hw - 0.14, TC.frame);
    for (const z of [-0.72, 0.72]) {
      P.span(t.rear - 0.24, UNDERRIDE_Y, z - 0.05, t.rear - 0.16, t.floor - 0.4, z + 0.05, TC.frame);   // (strut up, and back in under the floor)
      P.span(t.rear - 0.24, t.floor - 0.4, z - 0.05, t.rear + 0.3, t.floor - 0.3, z + 0.05, TC.frame);
    }
    this.trailerBody.add(P.build(this.kit.paint)!);
    this.addLights(this.trailerBody, L);
    this.root.add(this.trailer);
    this.anchors.rearGround.position.set(fifthWheel + t.rear - 0.9, 0, 0);
    this.anchors.cargoSill.position.set(fifthWheel + t.rear + 0.2, t.floor, 0);
  }
}

export function ease(x: number) { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); }
function placeholderTexture() {
  const t = new THREE.DataTexture(new Uint8Array([6, 20, 43, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
function fitText(g: CanvasRenderingContext2D, text: string, max: number) {
  let s = text;
  while (s.length > 1 && g.measureText(s).width > max) s = s.slice(0, -1);
  return s === text ? s : s.slice(0, -1) + "…";
}
// The morph layouts given out so far (a mesh's materials and its count of each kind of morph
// target, which pick its program), and whether the last step gave out a new one (stepAhead).
const morphKinds = new Set<string>();
let newMorphKind = false;
// addMorph puts relative position (and colour) deltas on a mesh as one more morph target, after any
// it has (zero normals and colours for it where the others have those), and gives its index.
function addMorph(o: THREE.Mesh, pos: Float32Array, col: Float32Array | null, nrm: Float32Array | null = null) {
  const g = o.geometry, M = g.morphAttributes, n = M.position?.length ?? 0, zero = () => new THREE.BufferAttribute(new Float32Array(pos.length), 3);
  (M.position ??= []).push(new THREE.BufferAttribute(pos, 3));
  if (nrm || M.normal) {
    if (!M.normal) M.normal = Array.from({ length: n }, zero);
    M.normal.push(nrm ? new THREE.BufferAttribute(nrm, 3) : zero());
  }
  if (col || M.color) {
    if (!M.color) M.color = Array.from({ length: n }, zero);
    M.color.push(col ? new THREE.BufferAttribute(col, 3) : zero());
  }
  g.morphTargetsRelative = true;
  g.computeBoundingSphere(); if (g.boundingSphere) g.boundingSphere.radius += 1;
  const was = o.morphTargetInfluences?.slice() ?? [];
  o.updateMorphTargets();
  was.forEach((w, i) => { o.morphTargetInfluences![i] = w; });
  o.morphTargetInfluences![n] = 0;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const kind = `${mats.map((m) => m.id).join(",")}|${n + 1}|${M.normal ? 1 : 0}${M.color ? 1 : 0}|${Object.keys(g.attributes).join("+")}|${(o as any).isInstancedMesh ? 1 : 0}`;
  if (!morphKinds.has(kind)) { morphKinds.add(kind); newMorphKind = true; }
  return n;
}
function isUnder(o: THREE.Object3D, p: THREE.Object3D) { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q === p) return true; return false; }
