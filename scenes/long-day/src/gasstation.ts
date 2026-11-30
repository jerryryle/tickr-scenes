// A gas station beside the country drive (countryworld.ts, piece "gas"), on its forecourt lot
// (country.ts piecePaving). A canopy on four columns, lit beneath, stands over a concrete pad with
// two pump islands; the shop beyond has a glass storefront under its fascia, an ice chest, a
// propane cage and a drinks machine out front, units on its roof and parking bays before it;
// there are an air machine, light poles and a couple of cars. It is built once in its own frame
// (+x along the road, +z away from it, the origin at the middle of the lot's front edge) and
// stamped into a segment's batch, as parkedCar (cars.ts) stamps a parked car.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { parkedCar } from "./cars.ts";

const GS_BLUE = 0x1f6fb2, GS_RED = 0xc0392b, GS_WHITE = 0xf2f2ee, GS_CREAM = 0xe8e2d6, GS_STEEL = 0x8d9296, GS_DARK = 0x2a3440, GS_CONCRETE = 0x9c9a92, GS_CURB = 0xcfcdc5;
// Where things stand, in the model's frame: the canopy's middle (x, z), the shop's (x, z) and its
// size (along, across).
const GS_CANOPY: [number, number] = [-15, 6.5], GS_SHOP: [number, number] = [20, 14], GS_SHOP_SIZE: [number, number] = [14, 7.96];

// A pump at (x, z) on its island's top (y), serving both sides (its faces toward -z and +z).
function gsPump(b: Batch, x: number, y: number, z: number) {
  b.box(x, y + 0.85, z, 0.95, 1.7, 0.55, GS_WHITE);
  b.box(x, y + 1.62, z, 0.97, 0.18, 0.57, GS_BLUE);   // its brand band
  b.box(x, y + 0.25, z, 0.97, 0.12, 0.57, GS_RED);
  for (const s of [-1, 1]) {
    b.box(x, y + 1.2, z + s * 0.28, 0.6, 0.3, 0.01, GS_DARK);   // the display
    b.box(x - 0.25, y + 0.8, z + s * 0.28, 0.08, 0.22, 0.03, 0x1a1a1a);   // a nozzle in its holster
    b.box(x + 0.25, y + 0.8, z + s * 0.28, 0.08, 0.22, 0.03, 0x1a1a1a);
    b.boxR(x - 0.36, y + 0.55, z + s * 0.32, 0.03, 0.7, 0.03, 0x1a1a1a, s * 0.2, 0, 0.15);   // its hose
  }
}

function gsStation(b: Batch) {
  const [cx, cz] = GS_CANOPY;
  // The concrete pad under the canopy, and the two pump islands on it, bollards at their ends.
  b.box(cx, 0.012, cz, 26, 0.01, 13, GS_CONCRETE);
  for (const iz of [cz - 2.6, cz + 2.6]) {
    b.box(cx, 0.1, iz, 9, 0.18, 1.3, GS_CURB);
    for (const dx of [-2.2, 2.2]) gsPump(b, cx + dx, 0.19, iz);
    for (const dx of [-4.2, 4.2]) b.cyl(cx + dx, 0.6, iz, 0.12, 1.0, 0xf2c200, 8);
    b.box(cx, 0.55, iz, 0.6, 0.7, 0.5, 0x5a5f66);   // a bin between the pumps
  }
  // The canopy on four columns: its deck, the fascia's brand bands, the lights underneath.
  for (const dx of [-7, 7]) for (const dz of [-2.6, 2.6]) b.box(cx + dx, 2.45, cz + dz, 0.45, 4.9, 0.45, 0xdedbd0);
  b.box(cx, 5.25, cz, 22, 0.7, 11, GS_WHITE);
  b.box(cx, 5.15, cz, 22.04, 0.32, 11.04, GS_BLUE);
  b.box(cx, 5.42, cz, 22.06, 0.08, 11.06, GS_RED);
  for (const dx of [-7.5, -2.5, 2.5, 7.5]) for (const dz of [-3, 3]) b.box(cx + dx, 4.88, cz + dz, 1.6, 0.04, 1.0, 0xfaf6dc);
  // The shop: walls on a brick plinth, a parapet, the fascia over its glass storefront, a door.
  const [sx, sz] = GS_SHOP, [sw, sd] = GS_SHOP_SIZE, fz = sz - sd / 2;
  b.box(sx, 2.2, sz, sw, 4.4, sd, GS_CREAM);
  b.box(sx, 0.3, sz, sw + 0.04, 0.6, sd + 0.04, 0x9a4a3a);
  b.box(sx, 4.65, sz, sw + 0.1, 0.5, sd + 0.1, GS_CREAM);
  b.box(sx, 3.9, fz - 0.04, sw, 0.8, 0.08, GS_BLUE); b.box(sx, 3.45, fz - 0.05, sw, 0.1, 0.08, GS_RED);
  b.box(sx, 1.85, fz - 0.02, sw - 1.2, 2.3, 0.04, GS_DARK);   // the storefront's glass
  for (let k = 0; k <= 6; k++) b.box(sx - (sw - 1.2) / 2 + k * (sw - 1.2) / 6, 1.85, fz - 0.05, 0.1, 2.3, 0.04, GS_STEEL);
  b.box(sx, 3.0, fz - 0.05, sw - 1.2, 0.1, 0.04, GS_STEEL);
  b.box(sx - 3.1, 1.35, fz - 0.06, 1.6, 2.5, 0.04, 0x3a4652); b.box(sx - 3.1, 1.35, fz - 0.08, 0.06, 2.4, 0.03, GS_STEEL);   // the door
  // On its roof, two units; out front, the ice chest, the propane cage, a drinks machine, bins.
  for (const dx of [-3, 3]) { b.box(sx + dx, 5.25, sz + 1, 1.8, 0.7, 1.4, 0xb8bcc0); b.cyl(sx + dx, 5.62, sz + 1, 0.45, 0.04, 0x5a5f66, 10); }
  b.box(sx + 5.2, 0.6, fz - 0.6, 2.0, 1.2, 0.9, GS_WHITE); b.box(sx + 5.2, 0.85, fz - 1.06, 1.6, 0.4, 0.02, 0x3a8ac8);   // ICE
  b.box(sx - 5.6, 0.85, fz - 0.6, 1.4, 1.7, 0.9, GS_STEEL);   // the propane cage
  for (let k = 0; k < 3; k++) b.cyl(sx - 6.0 + k * 0.4, 0.4, fz - 0.6, 0.15, 0.6, 0xe8e8e0, 8);
  b.box(sx + 2.4, 0.95, fz - 0.4, 1.0, 1.9, 0.7, GS_RED); b.box(sx + 2.4, 1.2, fz - 0.76, 0.7, 1.0, 0.02, 0xe8e8e0);   // the drinks machine
  b.cyl(sx - 1.5, 0.5, fz - 0.6, 0.3, 1.0, 0x3a3e44, 8);
  // The parking bays before the shop, white lines and wheel stops.
  for (let k = 0; k <= 4; k++) b.box(sx - 5.6 + k * 2.8, 0.013, fz - 3.2, 0.12, 0.01, 4.8, GS_WHITE);
  for (let k = 0; k < 4; k++) b.box(sx - 4.2 + k * 2.8, 0.08, fz - 1.3, 1.6, 0.14, 0.25, 0xcfcdc5);
  // The air machine, and light poles at the lot's back corners.
  b.box(46, 0.7, 2.5, 0.6, 1.4, 0.5, GS_RED); b.box(46, 1.25, 2.24, 0.4, 0.3, 0.02, GS_DARK);
  for (const x of [-48, 48]) { b.cyl(x, 4, 15.5, 0.12, 8, 0x5a5f66, 6); b.box(x, 8.05, 14.9, 0.5, 0.18, 1.4, 0x5a5f66); b.box(x, 7.95, 14.5, 0.36, 0.02, 0.6, 0xfaf6dc); }
  // A car at the pumps, another in a bay.
  parkedCar(b, "sedan", cx + 2.2, 0.0, cz - 4.4, 0, 0x1f4fa0);
  parkedCar(b, "pickup", sx + 2.8, 0.0, fz - 3.4, -Math.PI / 2, 0xb22222);
}

let gsModel: BatchModel | null = null;
// The station at (x, z) on the ground under b's dy, turned `yaw` (+x along the road, +z away from it).
export function gasStation(b: Batch, x: number, z: number, yaw: number) {
  if (!gsModel) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; gsStation(t); BATCH.dry = dry;
    gsModel = t.take();
  }
  b.stamp(gsModel, x, 0, z, yaw, 0xffffff, false);
}
