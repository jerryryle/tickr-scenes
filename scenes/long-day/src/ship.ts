// The ships that Ryder's trucks are in a flown town (docs/long-day-cities.md, "Its vehicles"): how one stands at any moment (ShipPose), and
// its body (Ship), which truck.ts draws in place of the truck's own. Each model's shape is in city-scifi/ship-specs.ts. A
// ship's cargo bed is the truck's, so the crew's work in it is the same. A tractor's trailer is a ship of its own, the barge.
import * as THREE from "three@0.187.0";
import { SHIP_BELT, SHIP_RIDGE, hullAt, hullK, shipBelly, shipClamp01, shipEased } from "./city-scifi/ship-hulls.ts";
import type { SHIP_P3, ShipForm } from "./city-scifi/ship-hulls.ts";
import { ROAD_CLIMB_FAR, ROAD_CLIMB_NEAR, TUBE_AT, roadClimb } from "./flight.ts";
import type { Journey } from "./journey.ts";
import { Batch } from "./geom.ts";
import { FIFTH_WHEEL, TRAILER, irisOut, petalTurn, tailLong } from "./truckspec.ts";
import type { TruckModel } from "./truckspec.ts";
import { sharpMipmaps } from "./livery.ts";
import { WIPE_SHIP, applyDriverSpot, applyWipe } from "./cutaway.ts";
import { applyLampLight } from "./atmosphere.ts";
import { applySketchTone } from "./sketch.ts";
import { applyCraftPaper } from "./city-popup/popup-craft.ts";
import { applyScifiShade } from "./city-scifi/scifi-air.ts";
import { SHIP_AMBER, SHIP_BRASS, SHIP_COLD, SHIP_CREAM, SHIP_DARK, SHIP_DECK, SHIP_PLY, SHIP_RED, SHIP_STEEL, SHIP_WELL, SHIP_WHITE, ShipRig, shipBand, shipCap, shipSheet, shipSkin, shipSteps, shipTurned } from "./city-scifi/ship-shape.ts";
import type { ShipPart } from "./city-scifi/ship-shape.ts";
import { SHIP_SPECS } from "./city-scifi/ship-specs.ts";
import type { ShipBed, ShipSpec } from "./city-scifi/ship-specs.ts";
import { ShipGun } from "./city-scifi/ship-laser.ts";

// ---- how it stands -----------------------------------------------------------------------------
// Every share is 0 to 1. The drive sets the first four (flyShip), and the crew's work the rest (Journey.shipCrew).
export interface ShipPose {
  morph: number;     // from the truck to the ship
  back: boolean;     // it is on its way out of town, where it changes back into the truck
  gear: number;      // its wheels: 0 down, 1 folded away behind their doors
  wings: number;     // 0 folded against its sides, as at every stop, 1 spread
  thrust: number;    // its engines' flames
  petal: number;     // its tail door: 0 shut, 0.5 level, 1 let down as the ramp
  iris: number;      // its opening, once level: 0 a plain leaf, 1 the ring round the delivery tube
  tube: number;      // the delivery tube: the share of tubeLen that is let down
  tubeLen: number;   // m
  // (An ambush drives these three: flyShip leaves them at 0.)
  laser: number;     // the gun: 0 under its shut hatch, 1 up with its barrel run out (city-scifi/ship-laser.ts)
  kick: number;      // its recoil: 1 at the shot, falling back to 0
  aim: number;       // rad: how far its barrel is tipped up
}
export const parkedShip = (): ShipPose => ({ morph: 1, back: false, gear: 0, wings: 0, thrust: 0, petal: 0, iris: 0, tube: 0, tubeLen: 0, laser: 0, kick: 0, aim: 0 });

// m: how far short of its lift-off the truck begins and ends its change into the ship, how far past the
// lift-off its wheels begin and end folding, and how far from a stop its wings are folded and spread.
const MORPH_FROM = 110, MORPH_TO = 50, GEAR_FROM = 45, GEAR_TO = 100, WINGS_IN = 9, WINGS_OUT = 26;
// The part of a ship's pose that its drive sets, worked out from where the journey has it and how fast it goes.
export function flyShip(P: ShipPose, j: Journey): ShipPose {
  const st = j.st, r = j.country, H = j.flight();
  let climb = 0;
  P.morph = P.gear = P.wings = P.thrust = P.laser = P.kick = P.aim = 0; P.back = false;
  if (r) {
    // (`d` is the metres from a flown town's gate. On the way out the same things happen in reverse, but for the ring of light: morphRing.)
    const end = (lanes: number | undefined, d: number, dir: number) => {
      if (!lanes) return;
      const m = shipClamp01((ROAD_CLIMB_FAR + MORPH_FROM - d) / (MORPH_FROM - MORPH_TO));
      if (m <= P.morph) return;
      P.morph = m; P.back = dir < 0; P.gear = shipClamp01((ROAD_CLIMB_FAR - GEAR_FROM - d) / (GEAR_TO - GEAR_FROM)); P.wings = shipEased(m, 0.72, 1);
      climb = d < ROAD_CLIMB_FAR && d > ROAD_CLIMB_NEAR ? dir * (roadClimb(lanes, d - 1) - roadClimb(lanes, d + 1)) / 2 : 0;
      P.thrust = shipEased(d, ROAD_CLIMB_FAR + MORPH_TO, ROAD_CLIMB_FAR + 0.3 * MORPH_TO);
    };
    end(r.inp.fromLanes, j.countryS, -1); end(r.inp.toLanes, r.gateS - j.countryS, 1);
  } else if (j.plan.flown) {
    P.morph = P.gear = P.thrust = 1;
    // (At rest at a stop its wings are folded. A stop to leave town is no stop, and has no end: st.stopS.)
    const s = st.s - (1 - j.alpha) * j.lastStep;
    // (Its first path in town starts at the gate, which is no stop; on the first tick it has no path yet.)
    const gate = st.stopsDone === st.city * 1000;
    if (st.mode === "drive") P.wings = gate && !j.path ? 1 : shipEased(Math.min(gate ? Infinity : s, st.stopS - s), WINGS_IN, WINGS_OUT);
    else P.thrust = 0;
  }
  // (Its flames are long as it springs away, climbs or gathers speed, and short as it brakes or hangs still.)
  P.thrust *= shipClamp01(0.1 + 0.32 * Math.min(1, st.v / 13) + 0.28 * Math.max(-0.7, Math.min(1, j.accel / 1.5)) + 2.2 * climb + 0.6 * H.spring);
  return P;
}

// The truck's own patches (truck.ts TruckKit), and Overpost's shade by day and the light off its decks by night
// (applyScifiShade). That makes a program of its own, compiled before a ship is seen (longday.ts readyItems).
// The night's lamps light it by `lamps` in place of their full strength: its paint is brightened already (setNight),
// and in a street lamp's full light it flashed white.
function shipPaint(m: THREE.MeshLambertMaterial, lamps: { value: number }) {
  applyDriverSpot(m); applyLampLight(m); applySketchTone(m); applyCraftPaper(m); applyScifiShade(m);
  const patch = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => { patch(shader, renderer); shader.uniforms.uLampLightOn = lamps; };
  applyWipe(m, WIPE_SHIP, !m.map);
  return m;
}
const SHIP_LAMPLIGHT = 0.16;
// Its lights, which the driver's spot opens as it does the wall they are on.
function shipLight() { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); applyDriverSpot(m); applyWipe(m, WIPE_SHIP); return m; }
function shipGlass() { const m = new THREE.MeshBasicMaterial({ color: 0xdff2f2, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); applyWipe(m, WIPE_SHIP); return m; }
// A ship's materials, or those all the light ships in the traffic share (fleet.ts). `logo` is the livery its logo is part of.
export class ShipCoats {
  private lamplight = { value: 0 };
  readonly paint = shipPaint(new THREE.MeshLambertMaterial({ vertexColors: true }), this.lamplight);
  readonly always = shipLight();   // (the engines, the pads and the ring of light)
  readonly lamps = shipLight();    // (its windows and running lights, dim by day)
  readonly logo: THREE.MeshLambertMaterial;
  constructor(logo: THREE.MeshLambertMaterial) { this.logo = shipPaint(sharpMipmaps(new THREE.MeshLambertMaterial({ map: logo.map })), this.lamplight); this.setNight(0); }
  // `k`, from 0 to 1: how dark it is. The paint is made brighter, as floodlights would make it.
  setNight(k: number) {
    this.lamplight.value = SHIP_LAMPLIGHT * k;
    this.lamps.color.setRGB(0.05 + 1.1 * k, 0.1 + 1.0 * k, 0.3 + 0.75 * k);   // (a dark blue by day, as glass is)
    this.paint.color.setScalar(1 + 0.7 * k); this.paint.emissive.setRGB(0.03 * k, 0.031 * k, 0.04 * k);
    this.logo.color.copy(this.paint.color); this.logo.emissive.copy(this.paint.emissive);
  }
  dispose() { for (const m of [this.paint, this.logo, this.always, this.lamps]) m.dispose(); }
}

// ---- its shape ---------------------------------------------------------------------------------
const TUBE_R = 1.5, HOLE_R = 1.44, RING_R = 1.68;   // the delivery tube's radius, and the hole and rim of the level petal round it
const COCKPIT = 0x252d42;
const shipStern = (S: ShipSpec) => S.hulls[0].tail, shipBow = (S: ShipSpec) => S.hulls[S.hulls.length - 1].nose1;
// Where the nose, and the back end, of the whole of a model's ship are in the truck's frame, its barge's with it.
export const shipNose = (m: TruckModel) => shipBow(SHIP_SPECS[m]), shipTail = (m: TruckModel) => (m === "tractor" ? FIFTH_WHEEL + TRAILER.rear : shipStern(SHIP_SPECS[m]));
// Where a model's pilot's hips are, in the truck's frame.
export const shipPilot = (m: TruckModel) => SHIP_SPECS[m].head!.pilot;

// The part of the box's livery that is the logo, and its height for its width.
export const SHIP_LOGO = { uv: [185 / 1024, 1 - 252 / 350, 838 / 1024, 1 - 70 / 350], shape: 1.6 / 5.75 };
// The foot of the cockpit's window at x, as the point round the hull's section it is at.
export const visorK = (H: NonNullable<ShipSpec["head"]>, x: number, grow: number) => { const v = shipClamp01((x - H.visor + grow) / (H.long + 2 * grow)); return SHIP_RIDGE - (6.0 + 2 * grow) * Math.sin(Math.PI * v ** 0.8) ** 0.62; };
// One side of a nose, its window with a brass rim, and the cockpit behind it. (The skin stops at the window's foot.)
function noseSide(b: Batch, F: ShipForm, H: NonNullable<ShipSpec["head"]>, side: number) {
  const v0 = H.visor, v1 = v0 + H.long, back = v0 - 0.1, foot = (x: number) => visorK(H, x, 0), all = () => SHIP_RIDGE;
  const xs = [...new Set([...noseX(F), ...shipSteps(v0, v1, 14)])].sort((p, q) => p - q);
  shipSkin(b, F, xs, () => 0, () => SHIP_BELT, SHIP_BELT, side, 0, () => SHIP_RED); shipSkin(b, F, xs, () => SHIP_BELT, foot, SHIP_RIDGE - SHIP_BELT, side, 0, () => SHIP_WHITE);
  shipSkin(b, F, shipSteps(back, F.nose1 - 0.08 * (F.nose1 - F.nose0), 9), () => 0, foot, 6, side, -0.05, () => COCKPIT, true);
  shipSheet(b, [shipSteps(0, all(), all()).map((k) => hullAt(F, back, k, side, -0.04)), shipSteps(0, all(), all()).map(() => [back, H.pilot.y - 0.1, 0] as SHIP_P3)], () => 0x3a4258, side > 0);
  shipSkin(b, F, shipSteps(v0 - 0.06, v1 + 0.06, 14), (x) => visorK(H, x, 0.06), foot, 1, side, 0.012, () => SHIP_BRASS);
}
// The nose's stations, closer together towards its tip.
const noseX = (F: ShipForm) => shipSteps(0, Math.PI / 2, 12).map((a) => F.nose0 + (F.nose1 - F.nose0) * Math.sin(a));
const straightX = (F: ShipForm) => shipSteps(F.tail, F.nose0, Math.max(1, Math.round((F.nose0 - F.tail) / 1.9)));

// One side of the straight part of a length of hull, with the cap round the hold's doorway if the bed is in it.
function hullSide(b: Batch, F: ShipForm, bed: ShipBed | null, side: number) {
  shipSkin(b, F, straightX(F), () => 0, () => SHIP_RIDGE, SHIP_RIDGE, side, 0, (_, j) => (F.red || j < SHIP_BELT ? SHIP_RED : SHIP_WHITE));
  if (!bed) return;
  const rim = (k: number): SHIP_P3 => { const [, y, zz] = hullAt(F, F.tail, k, side); return [F.tail, Math.min(bed.top - 0.12, Math.max(bed.floor, y)), side * Math.min(bed.hw - 0.13, Math.abs(zz))]; };
  shipSheet(b, [shipSteps(0, SHIP_RIDGE, SHIP_RIDGE).map((k) => hullAt(F, F.tail, k, side)), shipSteps(0, SHIP_RIDGE, SHIP_RIDGE).map(rim)], (_, j) => (j < SHIP_BELT ? SHIP_RED : SHIP_WHITE), side < 0);
}
function engineDrum(b: Batch, S: ShipSpec, side: number) {
  const { y, z, x0, x1, r } = S.engine!, q = r / 0.44;
  shipTurned(b, y, side * z, ([[x1 + 0.34, 0], [x1 + 0.28, 0.16], [x1 + 0.12, 0.27], [x1, 0.31], [x1 - 0.02, 0.4], [x1 + 0.05, 0.43], [x1 - 0.12, 0.44], [x1 - 0.3, 0.42], [x1 - 0.55, 0.41], [x0 + 0.42, 0.39], [x0 + 0.4, 0.43], [x0 + 0.2, 0.44], [x0, 0.41], [x0, 0.34], [x0 + 0.15, 0.3], [x0 + 0.15, 0]] as [number, number][]).map(([x, w]) => [x, w * q]),
    (i) => (i < 4 ? SHIP_RED : i < 7 ? SHIP_BRASS : i === 7 ? SHIP_RED : i < 9 ? SHIP_WHITE : i < 13 ? SHIP_BRASS : SHIP_DARK), 12, S.bed ? S.bed.hw - 0.02 : undefined);   // (cut off flat at the wall of the hold)
}

// One side's half of the hold's lining: its wall and half its roof.
function holdSide(b: Batch, B: ShipBed, side: number) {
  const z = side * (B.hw - 0.07), top = B.top - 0.1;
  shipSheet(b, [[[B.x0, B.floor, z], [B.x1, B.floor, z]], [[B.x0, top, z], [B.x1, top, z]]], () => SHIP_PLY, side > 0);
  shipSheet(b, [[[B.x0, top, z], [B.x1, top, z]], [[B.x0, top, 0], [B.x1, top, 0]]], () => SHIP_PLY, side > 0);
  for (const y of [B.floor + 0.9, B.floor + 1.6]) b.span(B.x0 + 0.1, y, side * (B.hw - 0.1), B.x1 - 0.1, y + 0.08, side * (B.hw - 0.072), SHIP_DARK);
}

// The petal, in its own frame: `s` out from its hinge, z across, and its walking face up at height 0. `iris` (0 to 1) opens
// it from a plain leaf, `leaf` long and `hw` half wide, into the ring round the tube, whose axis is `axis` out.
const LEAF_SEG = 32;
function petal(b: Batch, iris: number, leaf: number, hw: number, axis: number) {
  const mid = irisOut(leaf, axis, 0), at = irisOut(leaf, axis, iris);
  const ray = (a: number): [number, number] => {
    const c = Math.cos(a), d = Math.sin(a), hinge = (from: number) => (c < 0 ? -from / c : Infinity);
    const flat = Math.min(hinge(mid), c > 0 ? (leaf - mid) / c : Infinity, hw / Math.max(1e-6, Math.abs(d)));
    const ring = c < 0 && Math.abs(axis * d / c) < hw + 0.03 ? hinge(axis) : RING_R;
    return [HOLE_R * iris, flat + (ring - flat) * iris];
  };
  const T = 0.09, as = shipSteps(0, 2 * Math.PI, LEAF_SEG), row = (f: (a: number) => [number, number]) => as.map((a) => { const [r, y] = f(a); return [at + r * Math.cos(a), y, r * Math.sin(a)] as SHIP_P3; });
  const edge = (q: number, y: number) => row((a) => { const [r0, r1] = ray(a); return [r0 + (r1 - r0) * q, y]; });
  shipSheet(b, [edge(0, 0), edge(0.86, 0)], () => SHIP_CREAM); shipSheet(b, [edge(0.86, 0), edge(1, 0)], () => SHIP_BRASS);
  shipSheet(b, [edge(1, 0), edge(1, -T)], () => SHIP_BRASS);
  shipSheet(b, [edge(1, -T), edge(0.88, -T)], () => SHIP_RED); shipSheet(b, [edge(0.88, -T), edge(0, -T)], () => SHIP_WHITE);
  shipSheet(b, [edge(0, -T), edge(0, 0)], () => SHIP_BRASS);
}

const VAPOUR = 12;   // how many puffs of cold there are at once
const TUBE_BANDS = 8, BAND_GAP = 1.6;   // how many bands the tube's glass has at most, and m between them
const BAND_IN = 0.36;   // m down the tube: where a band is hidden inside the collar
const RING_AT = 0.24, RING_BY = 0.64;   // the shares of the morph over which the ring of light sweeps back along the truck
// How tall the truck, and then the ship, is `m` through the morph: it crouches, holds while the ring sweeps
// it, and springs up past its height and settles.
export function morphSquash(m: number): number {
  const v = shipClamp01((m - RING_BY) / (1 - RING_BY)), low = 0.3 * shipEased(m, 0.02, 0.2);
  return m >= 1 ? 1 : m < RING_BY ? 1 - low + 0.05 * Math.sin(m * 90) * shipEased(m, 0.08, 0.2) * (1 - shipEased(m, 0.2, 0.3)) : 1 - 0.3 * (1 - v) * Math.exp(-1.6 * v) * Math.cos(9.5 * v);
}
// Where the ring is along a truck of the model, `m` through the morph. It sweeps from the nose to the tail both ways, and
// what is on the nose's side of it is what the truck changes into: the ship, or on the way `back` the truck.
export const morphRing = (model: TruckModel, m: number, back: boolean) => { const a = shipNose(model) + 0.5, b = shipTail(model) - 0.7, k = shipEased(m, RING_AT, RING_BY); return a + (b - a) * (back ? 1 - k : k); };

export const ringSize = (m: number) => shipEased(m, RING_AT, RING_AT + 0.05) * (1 - shipEased(m, RING_BY - 0.05, RING_BY + 0.02));

export class Ship {
  readonly root = new THREE.Group();
  private coats: ShipCoats;
  private glass = shipGlass();
  private hull: THREE.Mesh; private hullFar: number;
  private hold: THREE.Mesh | null = null; private holdFar = 0;   // (in the truck's own paint, which the night does not brighten. Drawn at a stop alone)
  private marks: THREE.Mesh; private marksFar: number; private tailMark: { at: number; pos: Float32Array } | null = null;
  private tube: THREE.Mesh | null = null; private window: THREE.Mesh | null = null;
  private solid = new ShipRig(); private glow = new ShipRig(); private lit = new ShipRig();
  private wings: { side: number; wing: ShipPart; tip: ShipPart; lamp: ShipPart }[] = [];
  private gears: { x: number; side: number; door: ShipPart; leg: ShipPart; hinge: SHIP_P3 }[] = [];
  private tail: { leaf: ShipPart; shapes: [Float32Array, Float32Array][]; long: number; axis: number } | null = null;
  private vapour: ShipPart[] = [];   // (puffs of cold, off the Cryo ship's tanks)
  private flames: { side: number; out: ShipPart; core: ShipPart }[] = [];
  private ring: ShipPart; private collar: ShipPart | null = null; private bands: ShipPart[] = []; private nearLit: ShipPart | null = null; private farLit: ShipPart; private pads: ShipPart; private belts: ShipPart[];
  private gun: ShipGun | null = null;
  private m = new THREE.Matrix4(); private m2 = new THREE.Matrix4(); private petalM = new THREE.Matrix4(); private iris = 0;

  constructor(readonly spec: ShipSpec, logo: THREE.MeshLambertMaterial, hold: THREE.Material) {
    const C = this.coats = new ShipCoats(logo);
    const { hulls, bed, head } = spec, b = new Batch(), stern = hulls[0], bow = hulls[hulls.length - 1], S = this.solid, G = this.glow, L = this.lit;
    const formAt = (x: number) => [...hulls].reverse().find((F) => F.tail <= x) ?? stern;
    hulls.forEach((F, i) => {
      hullSide(b, F, i ? null : bed, 1); if (i || !bed) hullSide(b, F, null, -1);
      if (i || !bed) shipCap(b, F, F.tail, -1, (j) => (F.red || j < SHIP_BELT ? SHIP_RED : SHIP_WHITE));
    });
    if (head) {
      for (const s of [1, -1]) noseSide(b, bow, head, s);
      const { x, y } = head.pilot;
      b.span(x - 0.3, y - 1, -0.3, x + 0.3, y - 0.1, 0.3, 0x5a2a24); b.span(x - 0.42, y - 0.2, -0.28, x - 0.26, y + 0.5, 0.28, 0x7a3a30); b.span(x + 0.6, y - 0.8, -head.desk, x + 0.9, y - 0.1, head.desk, 0x4a5268);
    } else shipCap(b, bow, bow.nose1, 1, (j) => (j < SHIP_BELT ? SHIP_RED : SHIP_WHITE));
    for (const x of spec.pads) { const y = shipBelly(formAt(x), x); b.cyl(x, y - 0.05, 0, spec.padR, 0.12, SHIP_BRASS, 12); }
    for (const s of [-1, 1]) {
      // (The rim and the dark of the laser's hatch, and the wells the wheels fold into, dark behind their doors.)
      if (spec.hatch) { const [h0, h1] = spec.hatch; shipSkin(b, bow, shipSteps(h0, h1, 2), () => 10.6, () => SHIP_RIDGE, 3, s, 0.012, () => SHIP_STEEL); shipSkin(b, bow, shipSteps(h0 + 0.1, h1 - 0.1, 2), () => 10.75, () => SHIP_RIDGE, 3, s, 0.02, () => SHIP_WELL); }
      for (const x of spec.axles) shipSkin(b, formAt(x), shipSteps(x - 0.62, x + 0.62, 4), () => 1.0, () => 3.4, 4, s, 0.006, () => SHIP_WELL);
      if (spec.engine) engineDrum(b, spec, s);
    }
    spec.extra?.(b);
    this.hullFar = b.view().count;
    if (bed) hullSide(b, stern, bed, -1);   // (last, so the camera's cutaway can leave it out)
    this.hull = b.build(C.paint)!; this.hull.frustumCulled = false;
    if (bed) {
      // (The floor's end stands 3 cm in from the rim round the doorway, which is in the plane of the hold's back: in one plane they
      // would flicker. A sheet carries its top out to the rim.)
      b.span(bed.x0 + 0.03, bed.floor - 0.1, -bed.hw + 0.03, bed.x1, bed.floor, bed.hw - 0.03, SHIP_DECK);
      shipSheet(b, [bed.x0, bed.x0 + 0.03].map((x) => [[x, bed.floor, -bed.hw + 0.03], [x, bed.floor, bed.hw - 0.03]] as SHIP_P3[]), () => SHIP_DECK, true);
      b.span(bed.x1 - 0.06, bed.floor, -bed.hw + 0.03, bed.x1, bed.top - 0.1, bed.hw - 0.03, SHIP_PLY);
      holdSide(b, bed, 1); this.holdFar = b.view().count; holdSide(b, bed, -1);
      this.hold = b.build(hold)!; this.hold.frustumCulled = false; this.root.add(this.hold);
    }

    // The logo on both sides, laid on the hull's skin, and on the tail (or on the back of a pod), each the middle of the box's livery.
    const [u0, v0, u1, v1] = SHIP_LOGO.uv, SHAPE = SHIP_LOGO.shape, pos: number[] = [], nrm: number[] = [], uv: number[] = [];
    const mark = (at: (u: number, v: number) => [SHIP_P3, SHIP_P3], rows: number) => {   // (u and v from 0 to 1, right and up as it is read)
      for (let i = 0; i < rows; i++) for (const [u, v] of [[0, i], [1, i], [1, i + 1], [0, i], [1, i + 1], [0, i + 1]]) { const [p, n] = at(u, v / rows); pos.push(...p); nrm.push(...n); uv.push(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v / rows); }
    };
    const side = (s: number) => {
      const { x, y, w, z } = spec.logo, F = formAt(x), h = w * SHAPE;
      mark((u, v) => { const px = x + s * (u - 0.5) * w, py = y + (v - 0.5) * h; if (z) return [[px, py, s * z], [0, 0, s]]; const k = hullK(F, x, py), a = hullAt(F, x, k - 0.02, s), c = hullAt(F, x, k + 0.02, s), t = Math.hypot(c[1] - a[1], c[2] - a[2]); return [[px, py, hullAt(F, px, k, s)[2] + s * 0.008], [0, -s * (c[2] - a[2]) / t, s * (c[1] - a[1]) / t]]; }, 6);
    };
    side(1);
    const B = spec.back, tailAt = pos.length, tw = bed ? Math.min(2, 2 * (bed.hw - 0.27)) : B?.w ?? 0;
    if (bed || B) mark((u, v) => [B && !bed ? [B.x, B.y + (v - 0.5) * tw * 0.2785, (u - 0.5) * tw] : [(u - 0.5) * tw, (v - 0.5) * tw * 0.2785, 0], [-1, 0, 0]], 1);
    this.marksFar = pos.length / 3; side(-1);
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); mg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    this.marks = new THREE.Mesh(mg, C.logo); this.marks.frustumCulled = false;
    if (bed) this.tailMark = { at: tailAt / 3, pos: new Float32Array(pos.slice(tailAt, tailAt + 18)) };

    for (const side of [1, -1]) {
      // (Each in the frame of its own hinge, out along +z on the right and -z on the left. Its root is open.)
      const fin = (b: Batch, len: number, x0: number, x1: number, t0: number, t1: number, thick: number, color: number) =>
        { const c = (x: number, z: number, y: number): SHIP_P3 => [x, y, side * z], a = [c(x0, 0, thick), c(x1, 0, thick), c(t1, len, thick * 0.6), c(t0, len, thick * 0.6)], d = a.map(([x, y, z]) => [x, -y, z] as SHIP_P3); const f = (p: SHIP_P3[], flip: boolean) => shipSheet(b, [[p[0], p[1]], [p[3], p[2]]], () => color, flip); f(a, side > 0); f(d, side < 0); for (let i = 1; i < 4; i++) { const j = (i + 1) % 4; f([a[i], a[j], d[j], d[i]], side < 0); } };
      if (spec.wing) {
        const wing = S.add((b) => fin(b, 1.25, -2.3, -0.95, -2.35, -1.45, 0.09, SHIP_WHITE)), tip = S.add((b) => fin(b, 0.62, -2.4, -1.42, -2.55, -1.9, 0.075, SHIP_RED));
        this.wings.push({ side, wing, tip, lamp: L.add((b) => b.box(-2.25, 0, side * 0.62, 0.5, 0.13, 0.1, side > 0 ? 0xfff0c0 : 0xffc860)) });
      }
      for (const x of spec.axles) { const F = formAt(x); this.gears.push({ x, side, hinge: hullAt(F, x, 3.35, side),
        door: S.add((b) => { shipSkin(b, F, shipSteps(x - 0.6, x + 0.6, 2), () => 1.05, () => 3.35, 2, side, 0.022, () => SHIP_RED); shipSkin(b, F, shipSteps(x - 0.6, x + 0.6, 2), () => 1.05, () => 3.35, 2, side, 0, () => SHIP_STEEL, true); }),
        leg: S.add((b) => { b.box(0, -0.2, 0, 0.16, 0.5, 0.14, SHIP_STEEL); b.cyl(0, -0.45, 0, 0.09, 0.5, SHIP_STEEL, 6, Math.PI / 2); b.boxR(0.28, -0.18, 0, 0.09, 0.6, 0.09, SHIP_BRASS, 0, 0, -0.75); }) }); }
      if (spec.engine) this.flames.push({ side, out: G.add((b) => b.cone(-0.5, 0, 0, 0.33, 1, 0xff8a2a, 10, 0, 0, Math.PI / 2)), core: G.add((b) => b.cone(-0.5, 0, 0, 0.19, 1, 0xffe08a, 8, 0, 0, Math.PI / 2)) });
    }
    if (bed) {
      const long = tailLong(bed), hw = Math.min(1.17, bed.hw - 0.1), axis = spec.tube ? bed.x0 - TUBE_AT : 0.63 * long;
      this.tail = { long, axis, leaf: S.add((b) => petal(b, 0, long, hw, axis)), shapes: (spec.tube ? [0, 1] : [0]).map((k) => { const b = new Batch(); petal(b, k, long, hw, axis); const t = b.take(); return [t.pos, t.nrm] as [Float32Array, Float32Array]; }) };
    }
    this.pads = G.add((b) => {
      for (const x of spec.pads) { const y = shipBelly(formAt(x), x), r = spec.padR; b.cyl(x, y - 0.12, 0, r - 0.08, 0.05, 0xffc060, 12); }
      if (spec.engine) for (const s of [-1, 1]) b.cyl(spec.engine.x0 + 0.1, spec.engine.y, s * spec.engine.z, 0.7 * spec.engine.r, 0.04, SHIP_AMBER, 10, 0, Math.PI / 2);
    });
    this.belts = [1, -1].map((s) => G.add((b) => { for (const F of hulls) shipSkin(b, F, [...straightX(F), ...(F.nose1 > F.nose0 ? noseX(F).slice(1, 11) : [])], () => SHIP_BELT + 0.02, () => SHIP_BELT + 0.2 * (spec.cold ? 2.2 : 1), 1, s, 0.012, () => (spec.cold ? SHIP_COLD : SHIP_AMBER)); }));
    if (spec.cold) for (let i = 0; i < VAPOUR; i++) this.vapour.push(G.add((b) => { b.ico(0, 0, 0, 1, i % 3 ? 0xeaf6fa : 0xcfe8f2); }));
    this.ring = G.add((b) => { shipSheet(b, shipSteps(0, 2 * Math.PI, 6).map((a) => shipSteps(0, 2 * Math.PI, 30).map((t) => { const r = 2.75 + 0.16 * Math.cos(a); return [0.16 * Math.sin(a), r * Math.cos(t), r * Math.sin(t)] as SHIP_P3; })), (i) => (i % 4 < 2 ? 0xffd070 : 0xffa030));
      for (let i = 0; i < 10; i++) { const t = i * Math.PI / 5, r = 2.35 + 0.95 * (i % 2); b.boxR(0.4 * Math.sin(i * 2.4), r * Math.cos(t), r * Math.sin(t), 0.2, 0.2, 0.2, i % 2 ? 0xffffff : 0xffe08a, 0.6 + t, 0.7, 0.6); } });
    // (What is seldom shown comes last in each mesh: ShipRig.put.)
    const hatch = spec.hatch, lids = hatch ? [1, -1].map((s) => S.add((b) => { for (const inside of [false, true]) shipSkin(b, bow, shipSteps(hatch[0] + 0.1, hatch[1] - 0.1, 2), () => 10.75, () => SHIP_RIDGE, 3, s, inside ? 0.022 : 0.03, () => (inside ? SHIP_STEEL : SHIP_WHITE), inside); })) : [];
    if (spec.tube) {
      this.collar = S.add((b) => { shipBand(b, 0, -0.34, -0.1, TUBE_R - 0.02, RING_R, SHIP_CREAM); shipBand(b, 0, -0.42, -0.34, TUBE_R - 0.02, RING_R + 0.05, SHIP_RED); });
      for (let i = 0; i < TUBE_BANDS; i++) this.bands.push(S.add((b) => shipBand(b, 0, 0, i ? 0.13 : 0.26, TUBE_R - 0.02, TUBE_R + (i ? 0.05 : 0.09), i % 2 ? SHIP_CREAM : SHIP_RED)));
    }
    if (hatch) { const x = (hatch[0] + hatch[1]) / 2, h = hullAt(bow, x, 10.75, 1); this.gun = new ShipGun(S, G, x, bow.roof, lids, [h[1], h[2]]); }
    // Its lit windows: a row high on each side, a running light along each shoulder, and
    // its headlights. The line over the belly's red is gold by day and a light by night.
    const windows = (s: number) => (b: Batch) => {
      const { x, n } = spec.windows, F = bed ? stern : bow;
      for (let i = 0; i < n; i++) shipSkin(b, F, [x + i * 0.6, x + 0.38 + i * 0.6], () => 7.2, () => 7.95, 2, s, 0.012, () => 0xffd890);
      shipSkin(b, F, straightX(F), () => 9.35, () => 9.9, 1, s, 0.012, () => 0xffe6b0);
    };
    this.farLit = L.add((b) => { windows(1)(b); if (!bed) windows(-1)(b);
      for (const s of [-1, 1]) b.box(stern.tail - 0.02, stern.belly + 0.23, s * 0.73 * stern.side, 0.05, 0.14, 0.34, 0xff3020);
      if (head) for (const s of [1, -1]) shipSkin(b, bow, shipSteps(bow.nose0 + 0.77 * (bow.nose1 - bow.nose0), bow.nose0 + 0.865 * (bow.nose1 - bow.nose0), 3), () => 5.1, () => 6.2, 2, s, 0.03, () => 0xffffff); });
    if (bed) this.nearLit = L.add(windows(-1));
    if (spec.tube) this.tube = this.makeTube();
    // (The cockpit's window: clear, tinted a little, with a slanting streak of light on each side.)
    if (head) {
      const pane: number[] = [], tint: number[] = [];
      for (const s of [1, -1]) {
        const xs = shipSteps(head.visor, head.visor + head.long, 14), grid = xs.map((x) => shipSteps(visorK(head, x, 0), SHIP_RIDGE, 6).map((k) => hullAt(bow, x, k, s, 0.028)));
        for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) { const streak = i === 3; for (const [p, q] of [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]]) { pane.push(...grid[p][q]); tint.push(...(streak ? [0.55, 0.75, 0.95, 0.34] : [0.06, 0.15, 0.3, 0.27])); } }
      }
      this.window = new THREE.Mesh(new THREE.BufferGeometry(), this.glass); this.window.frustumCulled = false;
      this.window.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pane, 3)); this.window.geometry.setAttribute("color", new THREE.Float32BufferAttribute(tint, 4));
    }
    this.root.add(this.hull, S.done(C.paint), G.done(C.always), L.done(C.lamps), this.marks);
    if (this.window) this.root.add(this.window);
    if (this.tube) this.root.add(this.tube);
    this.setNight(0);
  }
  private makeTube() {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R, TUBE_R, 1, 32, 1, true), this.glass); tube.frustumCulled = false; tube.visible = false; tube.matrixAutoUpdate = false;
    // (Clear in the middle, so the rider is seen, and bright only towards the two edges the camera sees: each
    // point's alpha goes by its angle, and the tube is turned about itself to face whatever camera draws it.)
    const tp = tube.geometry.attributes.position, alpha = new Float32Array(tp.count * 4).fill(1);
    for (let i = 0; i < tp.count; i++) alpha[i * 4 + 3] = 0.035 + 0.5 * Math.abs(tp.getX(i) / TUBE_R) ** 6;
    tube.geometry.setAttribute("color", new THREE.BufferAttribute(alpha, 4));
    tube.geometry.deleteAttribute("normal"); tube.geometry.deleteAttribute("uv");   // (it has the window's attributes, so that one program draws both)
    tube.onBeforeRender = (_r, _s, cam) => {
      const M = tube.matrixWorld, e = M.elements, c = cam.matrixWorld.elements, x = c[12] - e[12], z = c[14] - e[14], n = Math.hypot(x, z) || 1, k = Math.hypot(e[0], e[1], e[2]);
      e[0] = z / n * k; e[1] = 0; e[2] = -x / n * k; e[8] = x / n * k; e[9] = 0; e[10] = z / n * k;
    };
    return tube;
  }

  // How much of the night's lights are on, 0 to 1.
  setNight(k: number) { this.coats.setNight(k); this.glass.color.setHex(0xdff2f2).multiplyScalar(1 - 0.55 * k); }

  // Draw it as P has it at time t. `cut` leaves out the wall on its left, for the camera. At a
  // loading dock, whose platform is in the petal's way, its tail opens upwards instead, `lift` of the way.
  // `float` is how the hull has moved as it hovers, in the truck's frame. The foot of its tube stays
  // where it stands, so the tube stretches and leans. The ramp keeps its length: it turns about its hinge, and its foot slides on the stage.
  pose(P: ShipPose, t: number, cut: boolean, lift = 0, float = SHIP_STILL) {
    const back = this.back.copy(float).invert();
    const { m, m2, solid: S, glow: G, lit: L, spec } = this, place = (x: number, y: number, z: number, rx = 0, sx = 1, sy = 1, sz = 1) => m.makeRotationX(rx).setPosition(x, y, z).multiply(m2.makeScale(sx, sy, sz));
    this.hull.geometry.setDrawRange(0, cut ? this.hullFar : Infinity); this.marks.geometry.setDrawRange(0, cut && spec.bed ? this.marksFar : Infinity);
    if (this.hold) { this.hold.visible = P.morph === 1 && (P.thrust === 0 || P.petal > 0); this.hold.geometry.setDrawRange(0, cut ? this.holdFar : Infinity); }
    // The wings swing out past their places and back, each with its red tip turning up as it goes.
    const out = P.wings + 0.35 * Math.sin(Math.PI * P.wings) * P.wings * P.wings, born = shipEased(P.morph, 0.62, 0.8);
    for (const { side, wing, tip, lamp } of this.wings) {
      if (born <= 0 || (cut && side < 0)) { S.hide(wing); S.hide(tip); L.hide(lamp); continue; }
      const up = 1.53 - 1.45 * out, turn = 1.3 * out, { x, y, z, k } = spec.wing!;
      place(x, y, side * z, -side * up, k, k, k * born); S.put(wing, m);
      m.multiply(m2.makeRotationX(-side * turn).setPosition(0, 0, side * 1.24)); S.put(tip, m); L.put(lamp, m);
    }
    // The wheels' legs (truck.ts turns the wheels with them: foldWheel) and their doors.
    for (const { x, side, door, leg, hinge: h } of this.gears) {
      if (P.gear >= LEGS_IN) S.hide(leg); else S.put(leg, place(x, spec.legs.y, side * spec.legs.z, side * legTurn(P.gear)));
      const a = 1.75 * (1 - shipEased(P.gear, LEGS_IN - 0.08, 1));
      m.makeTranslation(0, h[1], h[2]).multiply(m2.makeRotationX(-side * a)).multiply(m2.makeTranslation(0, -h[1], -h[2])); S.put(door, m);
    }
    this.gun?.pose(P.laser, P.kick, P.aim);
    if (this.tail) this.poseTail(P, lift, back, place);
    // Its lights. A flame flickers, and is longer and thinner the harder the engine pushes.
    if (this.nearLit) { if (cut) L.hide(this.nearLit); else L.put(this.nearLit, m.identity()); }
    L.put(this.farLit, m.identity()); G.put(this.pads, m.identity()); G.put(this.belts[0], m.identity()); if (cut && spec.bed) G.hide(this.belts[1]); else G.put(this.belts[1], m.identity());
    // (Each puff leaves a tank's back end, swells as it falls behind and sinks, and shrinks away: faster under way.)
    this.vapour.forEach((p, i) => {
      const u = (t * 0.55 + i / VAPOUR) % 1, s = i % 2 ? 1 : -1, r = (cut && s < 0 ? 0 : born) * 0.34 * Math.sin(Math.PI * u ** 0.6) * (0.8 + 0.2 * Math.sin(i * 2.4));
      if (r < 0.02) G.hide(p); else G.put(p, place(spec.cold! - (0.5 + 3.4 * P.thrust) * u, 4.45 - 1.1 * u * u + 0.12 * Math.sin(i * 1.7), s * (0.66 + 0.5 * u), 0, r, r, r));
    });
    for (const { side, out: o, core } of this.flames) {
      const f = P.thrust * (1 + 0.14 * Math.sin(t * 41 + side) + 0.1 * Math.sin(t * 67 + 2 * side));
      if (f < 0.03 || (cut && side < 0)) { G.hide(o); G.hide(core); continue; }
      const E = spec.engine!, q = E.r / 0.44, w = q * Math.min(1.1, 0.55 + 0.8 * P.thrust), long = f * E.flame;
      G.put(o, place(E.x0 + 0.06, E.y, side * E.z, 0, 3.4 * long, w, w)); G.put(core, place(E.x0 + 0.05, E.y, side * E.z, 0, 1.7 * long, w, w));
    }
  }
  // The tail petal, and the tube under it.
  private poseTail(P: ShipPose, lift: number, back: THREE.Matrix4, place: (x: number, y: number, z: number, rx?: number, sx?: number, sy?: number, sz?: number) => THREE.Matrix4) {
    const { m, solid: S, spec } = this, T = this.tail!, bed = spec.bed!, TAIL = bed.x0, SILL = bed.floor, LEAF = T.long;
    const deep = P.tube * P.tubeLen, iris = this.tube ? P.iris : 0;
    if (iris !== this.iris) {
      const [[p0, n0], [p1, n1]] = T.shapes; this.iris = iris;
      for (let i = 0; i < p0.length; i++) { T.leaf.pos[i] = p0[i] + (p1[i] - p0[i]) * iris; T.leaf.nrm[i] = n0[i] + (n1[i] - n0[i]) * iris; }
      S.write(T.leaf);
    }
    const down = Math.max(0, P.petal * 2 - 1), low = shipEased(down, 0, 1);
    const toe = this.v.set(TAIL - Math.sqrt(LEAF * LEAF - SILL * SILL), 0, 0).applyMatrix4(back), drop = SILL - toe.y;
    const a = petalTurn(P.petal) + Math.asin(Math.min(1, drop / LEAF)) * low;
    // (Shut, its walking face is to the front and its length up. It turns back and down about its hinge.)
    const c = Math.cos(a), s = Math.sin(a), long = 1 - 0.97 * lift;
    this.petalM.set(-s * long, c, 0, TAIL - 0.005, c * long, s, 0, SILL + LEAF * 0.97 * lift, toe.z / LEAF * low, 0, -1, 0, 0, 0, 0, 1);
    S.put(T.leaf, this.petalM);
    const { at: mark, pos: flat } = this.tailMark!, M = this.marks.geometry.attributes.position as THREE.BufferAttribute, N = this.marks.geometry.attributes.normal as THREE.BufferAttribute, v = this.v, logo = 1 - shipEased(iris, 0, 0.35);   // (its logo shrinks away as it opens)
    for (let i = 0; i < 6; i++) { v.set(LEAF - 0.75 + flat[i * 3 + 1] * logo, -0.1, -flat[i * 3] * logo).applyMatrix4(this.petalM); M.setXYZ(mark + i, v.x, v.y, v.z); N.setXYZ(mark + i, -c, -s, 0); }
    M.needsUpdate = N.needsUpdate = true;
    const { tube, collar } = this;
    if (!tube || !collar) return;
    // (The collar grows from the middle of the tail's underside, and turns with it.)
    if (iris > 0) S.put(collar, m.makeTranslation(irisOut(LEAF, T.axis, iris), 0, 0).premultiply(this.petalM).multiply(this.m2.makeScale(iris, iris, iris))); else S.hide(collar);
    tube.visible = deep > 0.05;
    // (Its axis, from the ship down: where a point `d` metres down it is.)
    const end = this.end.set(TUBE_AT, SILL - deep, 0), w = P.tubeLen > 0 ? 1 - P.tube : 1;
    end.lerp(this.v.copy(end).applyMatrix4(back), 1 - w);
    const lean = (d: number): SHIP_P3 => { const f = deep > 0 ? d / deep : 0; return [TUBE_AT + (end.x - TUBE_AT) * f, SILL + (end.y - SILL) * f, end.z * f]; };
    if (tube.visible) { const [x, y, z] = lean(deep / 2); tube.matrix.set(1, TUBE_AT - end.x, 0, x, 0, SILL - end.y, 0, y, 0, -end.z, 1, z, 0, 0, 0, 1); tube.matrixWorldNeedsUpdate = true; }
    // (A band comes out of the collar, and goes back up into it, out of sight there. The first is there as the glass sets off.)
    this.bands.forEach((b, i) => { const d = i ? deep - i * BAND_GAP : Math.max(deep, BAND_IN); if (deep > 0 && d >= BAND_IN) S.put(b, place(...lean(d))); else S.hide(b); });
  }
  // Where the gun's mouth is and which way it points, in the ship's own frame; false on a ship with none.
  mouth(at: THREE.Vector3, dir: THREE.Vector3, P: ShipPose) { if (this.gun) this.gun.mouth(at, dir, P.laser, P.kick, P.aim); return !!this.gun; }
  // The ring of light, `at` metres along the ship and turned by `turn`, `size` of it (0 hides it).
  sweep(at: number, size: number, turn: number) { if (size > 0) this.glow.put(this.ring, this.m.makeRotationX(turn).setPosition(at, 2.05, 0).multiply(this.m2.makeScale(1, size, size))); else this.glow.hide(this.ring); }
  dispose() { this.coats.dispose(); this.glass.dispose(); }
  private v = new THREE.Vector3(); private end = new THREE.Vector3(); private back = new THREE.Matrix4();
}
const SHIP_STILL = new THREE.Matrix4();
// ---- its wheels --------------------------------------------------------------------------------
// They are the truck's. Each pair's leg turns in about its pivot (ShipSpec's `legs`) until it is flat in
// the belly, which it is LEGS_IN of the way through the fold, and then its door shuts.
export const LEGS_IN = 0.68;
const legTurn = (gear: number) => Math.PI / 2 * shipEased(gear, 0, LEGS_IN);
// The turn of the wheels on one side as they fold, applied in the ship's frame. They draw in to fit the well.
export function foldWheel(out: THREE.Matrix4, legs: ShipSpec["legs"], gear: number, side: number): THREE.Matrix4 {
  const k = 1 - 0.45 * shipEased(gear, 0.25, LEGS_IN);
  return out.makeRotationX(side * legTurn(gear)).scale(FOLD_V.setScalar(k)).setPosition(0, legs.y, side * legs.z).multiply(FOLD_M.makeTranslation(0, -legs.y, -side * legs.z));
}
const FOLD_V = new THREE.Vector3(), FOLD_M = new THREE.Matrix4();
