// Futura's traffic is the World's Fair's concept cars: long, low and wide, wheels tucked under
// skirts, fins that grow out of the rear fenders, glass blended into the body and a jet intake for a
// nose. Each is a rig in the whimsy's shape (whimsyvehicles.ts WhimsyRig): rigid parts built once
// and posed from odo, v, t and seed alone.
//   fBubble: a turbine coupe under a glass bubble whose spine runs back between twin fins.
//   fFinned: an open dream car with the tallest fins, its two seats behind a wraparound screen.
//   fSedan:  a family sedan under a panoramic glass greenhouse with a pale roof, its fins modest.
//   fMicro:  a three-wheeled teardrop runabout, nearly all glass on top, two wheels in front.
//   fTram:   the fair's open sightseeing tram, a streamlined tub of benches behind a bubble cab.
// Every body is one lofted shell (`shell`), its cross-sections laid along x: the fins, the canopy, the
// open cockpit and the wheel arches are all bends in those sections, so the body reads as one form.
// Part 0's pure white takes each car's tint; its ivory sweep and chrome keep their own colours.
// Only the tram's benches carry people: a head under a car's low glass would stand through it.
//
// The parts are a design, in src_world/designs/themes/fair-vehicles.ts.
import * as THREE from "three@0.187.0";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { FAIR_TINTS, rigKind } from "../vehiclekinds.ts";
import type { VicRig } from "../city-victorian/victorian-vehicles.ts";
import { rigAxles } from "../whimsyvehicles.ts";
import { landmarkDesign } from "../designs.ts";
import type { VehicleParts } from "../designs.ts";

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
const fairParts = (lite = false) => landmarkDesign<VehicleParts>("fair-vehicles").parts(lite);
let fairRigsMade: VicRig[] | null = null;
export function fairRigs(): VicRig[] { return fairRigsMade ??= makeFairRigs(); }

function makeFairRigs(): VicRig[] {
  const parts = fairParts();

  // A car's pose: its body riding a little on its springs, its axles rolling (rigAxles).
  const axles = (xF: number, rF: number, xR: number, rR: number, k = 0.03) => rigAxles(xF, rF, xR, rR, k, 7);
  const bubble: VicRig = {
    ...rigKind("fBubble"),
    parts: parts.bubble,
    pose: axles(1.6, 0.31, -1.6, 0.31),
  };
  const finned: VicRig = {
    ...rigKind("fFinned"),
    parts: parts.finned,
    pose: axles(1.8, 0.31, -1.75, 0.31),
  };
  const sedan: VicRig = {
    ...rigKind("fSedan"),
    parts: parts.sedan,
    pose: axles(1.5, 0.32, -1.55, 0.32),
  };
  const micro: VicRig = {
    ...rigKind("fMicro"),
    parts: parts.micro,
    pose: axles(0.85, 0.26, -1.0, 0.24),
  };
  const tram: VicRig = {
    ...rigKind("fTram"),
    parts: parts.tram,
    pose: axles(2.6, 0.3, -2.9, 0.3, 0.006),
  };

  return [bubble, finned, sedan, micro, tram];
}

// fairParkedCar parks a concept car: the family sedan most often, then the bubble coupe and the teardrop
// runabout, as `h` in [0, 1) picks (the open dream car is too long for a bay). Each is its rig's
// parts posed at rest and baked once into one model; part 0's pure white takes `paint`, as a moving
// one's takes its tint. `yaw` turns its nose from +x, as Batch.stamp's rotY. It is built light
// (`lite`: no underside, plainer wheels, simpler arches), as a parked car is seen.
const fairParked = new Map<number, BatchModel>();
export function fairParkedCar(b: Batch, h: number, x: number, y: number, z: number, yaw: number, paint: number) {
  const k = h < 0.55 ? 2 : h < 0.8 ? 0 : 3;
  let m = fairParked.get(k);
  if (!m) {
    const rig = fairRigs()[k], out = rig.parts.map(() => new THREE.Matrix4()), t = new Batch(), p = new THREE.Vector3(), nm = new THREE.Matrix3();
    rig.pose({ odo: 0, v: 0, t: 0, seed: 0 }, out);
    const models = fairParts(true)[["bubble", "", "sedan", "micro"][k]].map((part, i) => {
      // (The model is built for real even in a dry run, as parkedCar's is: cars.ts.)
      const dry = BATCH.dry; BATCH.dry = false; part(t); BATCH.dry = dry;
      const pm = t.take(); nm.getNormalMatrix(out[i]);
      for (let o = 0; o < pm.count * 3; o += 3) {
        p.set(pm.pos[o], pm.pos[o + 1], pm.pos[o + 2]).applyMatrix4(out[i]); pm.pos[o] = p.x; pm.pos[o + 1] = p.y; pm.pos[o + 2] = p.z;
        p.set(pm.nrm[o], pm.nrm[o + 1], pm.nrm[o + 2]).applyMatrix3(nm).normalize(); pm.nrm[o] = p.x; pm.nrm[o + 1] = p.y; pm.nrm[o + 2] = p.z;
        if (i > 0 && pm.col[o] === 1 && pm.col[o + 1] === 1 && pm.col[o + 2] === 1) pm.col.fill(0.999, o, o + 3);   // (only the body takes the paint)
      }
      return pm;
    });
    const n = models.reduce((s, q) => s + q.count, 0), cat = (f: (q: BatchModel) => Float32Array) => { const a = new Float32Array(n * 3); let o = 0; for (const q of models) { a.set(f(q), o); o += q.count * 3; } return a; };
    m = { pos: cat((q) => q.pos), nrm: cat((q) => q.nrm), col: cat((q) => q.col), aux: null, count: n };
    fairParked.set(k, m);
  }
  b.stamp(m, x, y, z, yaw, paint, false);
}
// fairParkCar parks a car in the fair town's car park (city.ts DRAW.carPark's `park`). Its bay's
// index and its baked colour pick which concept car it is and its tint.
export function fairParkCar(b: Batch, bay: number, x: number, y: number, z: number, yaw: number, paint: number) {
  fairParkedCar(b, (bay * 0.618034 + paint * 1e-7) % 1, x, y, z, yaw, FAIR_TINTS[(bay * 5 + (paint & 7)) % FAIR_TINTS.length]);
}
