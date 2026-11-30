// A covered bridge on the country drive (countryworld.ts, piece "bridge"), over its river's
// channel (country.ts RIVER_*). It stands on stone abutments with wing walls along the banks, its
// timber floor beams over the water; red board siding with white-trimmed windows and a band of
// daylight under its eaves, its Town lattice trusses dark inside; a plank deck through it; a
// shingled gable roof overhanging its sides and its portals; at each end a portal with its gable,
// a clearance board over the opening, white corner posts and lanterns. Built once in its own frame
// (+x along the road, +z across it, y 0 the road's top at the river's middle) and stamped into a
// segment's batch, as parkedCar (cars.ts) stamps a parked car.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { RIVER_BED, RIVER_DROP } from "./country.ts";

const CB_RED = 0xa83a2a, CB_RED_DK = 0x8e2c22, CB_WHITE = 0xf2ede0, CB_ROOF = 0x4a4f57, CB_ROOF_DK = 0x3e4249, CB_TIMBER = 0x5a4030, CB_INSIDE = 0x2a2020, CB_LATTICE = 0x4a3428, CB_PLANK = 0x7a5a3a;
const CB_STONE = [0x8a8478, 0x7a756a, 0x969082];
// Half its span (portal to portal), half its width (side to side), its walls' height, its roof's pitch.
const CB_HALF = 16, CB_W = 4.85, CB_WALL = 4.6, CB_PITCH = 0.38;

function cbBridge(b: Batch) {
  const H = CB_HALF, W = CB_W, bed = -RIVER_DROP;
  // The abutments at each end, in courses of stone, and their wing walls out along the banks.
  for (const s of [-1, 1]) {
    const ax = s * (RIVER_BED + 3.6);   // (at the water's edge, where the bank falls to it)
    for (let k = 0, y = bed; y < -0.3; k++, y += 0.45) b.box(ax + s * 0.6, y + 0.22, 0, 3.2, 0.45, 2 * W + 1.4, CB_STONE[k % 3]);
    for (const e of [-1, 1]) for (let k = 0, y = bed; y < -0.3; k++, y += 0.45) b.boxR(ax + s * 1.2, y + 0.25, e * (W + 2.2), 0.8, 0.45, 3.2, CB_STONE[(k + 1) % 3], 0, s * e * 0.5, 0);
  }
  // Its floor beams across the channel, and the plank deck through it over the road.
  for (const z of [-3.6, -1.2, 1.2, 3.6]) b.box(0, -0.42, z, 2 * H, 0.5, 0.36, CB_TIMBER);
  b.box(0, -0.12, 0, 2 * H, 0.12, 2 * W, CB_TIMBER);
  b.box(0, 0.012, 0, 2 * H - 0.2, 0.02, 2 * W - 0.6, CB_PLANK);
  for (let x = -H + 0.3; x < H; x += 0.6) b.box(x, 0.024, 0, 0.04, 0.004, 2 * W - 0.6, 0x5e4430);
  for (const e of [-1, 1]) b.box(0, 0.2, e * (W - 0.55), 2 * H - 0.2, 0.3, 0.25, CB_TIMBER);   // the wheel guards
  // Each side: its sill, its board siding (dark inside) up to the daylight band under the eaves,
  // its windows, and the lattice inside.
  for (const e of [-1, 1]) {
    const z = e * W;
    b.box(0, 0.25, z, 2 * H + 0.4, 0.5, 0.45, CB_TIMBER);
    b.box(0, 0.5 + (CB_WALL - 0.9) / 2, z, 2 * H, CB_WALL - 0.9, 0.12, CB_RED);
    b.box(0, 0.5 + (CB_WALL - 0.9) / 2, z - e * 0.08, 2 * H, CB_WALL - 0.9, 0.04, CB_INSIDE);
    for (let x = -H + 0.25; x < H; x += 0.5) b.box(x, 0.5 + (CB_WALL - 0.9) / 2, z + e * 0.065, 0.04, CB_WALL - 0.9, 0.01, CB_RED_DK);
    b.box(0, CB_WALL - 0.2, z, 2 * H, 0.4, 0.06, CB_INSIDE);   // the daylight band, dark (the lattice in it)
    for (let x = -H + 1; x < H - 0.5; x += 1.4) for (const k of [-1, 1]) b.boxR(x, CB_WALL - 0.2, z + e * 0.035, 0.08, 0.55, 0.02, CB_LATTICE, 0, 0, k * 0.8);
    for (let x = -H + 4; x < H - 3; x += 6) {
      b.box(x, 2.6, z + e * 0.07, 1.3, 1.0, 0.02, CB_WHITE); b.box(x, 2.6, z + e * 0.08, 1.1, 0.8, 0.02, CB_INSIDE);
    }
    for (let x = -H + 0.8; x < H; x += 1.5) for (const k of [-1, 1]) b.boxR(x, 2.2, z - e * 0.12, 0.12, 3.6, 0.06, CB_LATTICE, 0, 0, k * 0.78);   // the Town lattice, inside
  }
  // The ceiling, dark; the roof's two slopes over the eaves and past the portals, its shingle
  // courses, the ridge cap, and the fascia along its eaves.
  b.box(0, CB_WALL - 0.02, 0, 2 * H, 0.04, 2 * W, CB_INSIDE);
  const ow = W + 0.7, run = ow / Math.cos(CB_PITCH), rise = ow * Math.tan(CB_PITCH);
  for (const e of [-1, 1]) {
    b.boxR(0, CB_WALL + rise / 2, e * ow / 2, 2 * H + 1.4, 0.14, run, CB_ROOF, e * CB_PITCH, 0, 0);
    for (let k = 1; k < 7; k++) { const f = k / 7; b.boxR(0, CB_WALL + rise * (1 - f) + 0.08, e * ow * f, 2 * H + 1.42, 0.03, 0.08, CB_ROOF_DK, e * CB_PITCH, 0, 0); }
    b.box(0, CB_WALL - 0.08, e * ow, 2 * H + 1.4, 0.22, 0.06, CB_WHITE);
  }
  b.box(0, CB_WALL + rise + 0.06, 0, 2 * H + 1.5, 0.16, 0.4, CB_ROOF_DK);
  // The portals: a gable over the opening, its trim up the roof's edge, a clearance board, the
  // corner posts, lanterns either side of the way in.
  for (const s of [-1, 1]) {
    const x = s * H;
    b.box(x, CB_WALL - 0.15, 0, 0.14, 0.7, 2 * W, CB_RED);
    // (The gable, in ten steps up under the roof's slopes.)
    for (let k = 0; k < 10; k++) { const f = k / 10, wz = W * (1 - f), y0 = CB_WALL + 0.2 + rise * W / ow * f, y1 = CB_WALL + 0.2 + rise * W / ow * (f + 0.1); b.box(x, (y0 + y1) / 2, 0, 0.12, y1 - y0 + 0.02, 2 * wz, CB_RED); }
    for (const e of [-1, 1]) b.boxR(x + s * 0.72, CB_WALL + rise / 2 + 0.05, e * ow / 2, 0.08, 0.22, run + 0.1, CB_WHITE, e * CB_PITCH, 0, 0);
    b.box(x + s * 0.08, CB_WALL - 0.12, 0, 0.04, 0.5, 3.4, CB_WHITE); b.box(x + s * 0.1, CB_WALL - 0.12, 0, 0.02, 0.1, 2.6, 0x2a2a2a);
    for (const e of [-1, 1]) {
      b.box(x + s * 0.04, (CB_WALL - 0.4) / 2 + 0.3, e * (W - 0.32), 0.3, CB_WALL - 0.4, 0.6, CB_WHITE);   // (inside the header's side and the sill's end)
      b.box(x + s * 0.3, 2.9, e * (W - 0.3), 0.22, 0.34, 0.22, 0x1a1a1a); b.box(x + s * 0.3, 2.9, e * (W - 0.3), 0.16, 0.24, 0.24, 0xf2d27a);
    }
  }
}

let cbModel: BatchModel | null = null;
// The bridge at (x, z), the road's middle over the river, on the ground under b's dy, turned `yaw`
// (+x along the road).
export function coveredBridge(b: Batch, x: number, z: number, yaw: number) {
  if (!cbModel) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; cbBridge(t); BATCH.dry = dry;
    cbModel = t.take();
  }
  b.stamp(cbModel, x, 0, z, yaw, 0xffffff, false);
}
