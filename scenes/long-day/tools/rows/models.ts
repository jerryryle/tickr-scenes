// Hashes every cargo model (cargomodels.ts), the themed cities' vehicles (each part and a few poses), and every roadside
// attraction and other piece that stands by the country roads (src_world/designs/). It prints the hashes as JSON on
// one line, in the form tools/rows/draw.ts gives its buildings, which tools/rows/same.ts --models compares.
//
//   node models.mjs
//   (built without src_world/designs/all.ts it draws from the tables, whose asset is in the folder ROWS_DIR, or build/world)
import * as THREE from "three@0.187.0";
import { PACKED_DESIGNS } from "../../build/world/designs-packed.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { attractionDesigns, hasDesigns } from "../../src/designs.ts";
import { Batch } from "../../src/geom.ts";
import { whimsyRigs } from "../../src/whimsyvehicles.ts";
import { vicRigs } from "../../src/city-victorian/victorian-vehicles.ts";
import { fairParkedCar, fairRigs } from "../../src/city-fair/fair-vehicles.ts";
import { pcarRigs } from "../../src/city-popup/popup-vehicles.ts";
import { skRigs } from "../../src/city-sketch/sketch-vehicles.ts";
import type { RigState } from "../../src/whimsyvehicles.ts";
import { useRows } from "../../src/rows.ts";
import { mulberry32 } from "../../src/rng.ts";
import { coveredBridge, excavator, farmstead, gasStation, hayBale, roadRoller, roadStockpile, weighStation } from "../../src/roadside.ts";
import { TS_BRANDS, truckStop } from "../../src/truckstop.ts";
import { pylonTower } from "../../src/pylon.ts";
import { fruitStand, orchardTree } from "../../src/fruitstand.ts";

{
  const proc = (globalThis as any).process, { createHash } = proc.getBuiltinModule("node:crypto"), out: [string, number, string][] = [];
  if (!hasDesigns()) useRows(PACKED_DESIGNS, new Uint8Array(proc.getBuiltinModule("node:fs").readFileSync(`${proc.env.ROWS_DIR ?? "build/world"}/${PACKED_DESIGNS.asset}`)));
  const own = (name: string, draw: (b: Batch) => void, rest: unknown = null) => {
    const b = new Batch() as any, h = createHash("sha1"); draw(b); for (const k of ["pos", "nrm", "col", "auxArr"]) h.update(new Uint8Array(b[k].slice(0, b.n * 3).buffer));
    h.update(JSON.stringify([rest, b.n, b.fine, b.bare, b.auxUsed])); out.push([name, b.mark(), h.digest("hex")]);
  };
  for (const [id, m] of Object.entries(CARGO_MODELS)) for (let v = 0; v < 12; v++) {
    const { build, loose, legs, ...rest } = m;
    own(`cargo ${id}`, (b) => build(b, 1, 2, 3, v), [rest, legs && { ...legs, color: legs.color(v) }]); own(`cargo ${id}`, (b) => build(b, 1, 2, 3, v, true));
    for (let k = 0; k < (loose?.n ?? 0); k++) own(`cargo ${id}`, (b) => loose!.build(b, k, v), loose!.at(k));
  }
  for (const A of attractionDesigns()) own(`attraction ${A.name}`, A.draw);
  for (const [name, draw] of Object.entries({ gasStation, weighStation, coveredBridge, pylonTower, roadRoller, roadStockpile })) own(name, (b) => draw(b, 1, 2, 0.3));
  for (let v = 0; v < TS_BRANDS.length; v++) own(`truckStop ${v}`, (b) => truckStop(b, 1, 2, 0.3, v));
  for (let v = 0; v < 4; v++) {   // (the seed or the variant)
    own(`fruitStand ${v}`, (b) => fruitStand(b, 1, 2, 0.3, v)); own(`orchardTree ${v}`, (b) => orchardTree(b, 1, 2, v, 7 + v, 0x6a4a30));
    own(`hayBale ${v}`, (b) => hayBale(b, 1, 2, 0.3, v)); own(`excavator ${v}`, (b) => excavator(b, 1, 2, 0.3, v / 2));
    for (const period of [false, true]) own(`farmstead ${v} ${period}`, (b) => farmstead(b, 1, 2, 0.3, mulberry32(v), period));
  }
  for (const { id, parts, pose, ...rest } of [...whimsyRigs(), ...vicRigs(), ...fairRigs(), ...pcarRigs(), ...skRigs()]) {
    // (A pose at a stand, and at speeds and turns along the way.)
    const posed = Array.from({ length: 8 }, (_, k) => { const out = parts.map(() => new THREE.Matrix4()); pose({ odo: k * 3.7, v: k * 1.3, t: k * 0.9, seed: k, k: k * 0.01 } as RigState, out); return out.map((m) => m.elements); });
    parts.forEach((part, i) => own(`vehicle ${id} ${i}`, part, i ? null : [rest, posed]));
  }
  for (const h of [0.1, 0.7, 0.9]) own(`parked ${h}`, (b) => fairParkedCar(b, h, 1, 2, 3, 0.3, 0x3f7fb8));
  proc.stdout.write(JSON.stringify(out) + "\n");
}
