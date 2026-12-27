// What stands by the country roads and is built once: each piece is a model in its own frame, built when the first one
// is seen and stamped into a segment's batch where it stands, as parkedCar (cars.ts) stamps a parked car. How each is
// built is a design (src_world/designs/shared/roadside.ts).
import { Batch, BATCH } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { roadsideDesign } from "./designs.ts";

const ROADSIDE_MODELS = new Map<string, BatchModel>();
// The model of design `name`, of the variant that `v` gives.
export function roadsideModel(name: string, ...v: number[]): BatchModel {
  const key = [name, ...v].join("/");
  let m = ROADSIDE_MODELS.get(key);
  if (!m) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; roadsideDesign(name)(t, ...v); BATCH.dry = dry;
    m = t.take(); ROADSIDE_MODELS.set(key, m);
  }
  return m;
}

// The station at (x, z) on the ground under b's dy, turned `yaw` (+x along the road, +z away from it).
export function gasStation(b: Batch, x: number, z: number, yaw: number) {
  b.stamp(roadsideModel("gasStation"), x, 0, z, yaw, 0xffffff, false);
}

// The station's buildings and fittings at (x, z) (the road's centre line at the piece's s) on the
// ground under b's dy, turned `yaw` (+x along the road, +z out to the lane's side).
export function weighStation(b: Batch, x: number, z: number, yaw: number) {
  b.stamp(roadsideModel("weighStation"), x, 0, z, yaw, 0xffffff, false);
}

// The bridge at (x, z), the road's middle over the river, on the ground under b's dy, turned `yaw`
// (+x along the road).
export function coveredBridge(b: Batch, x: number, z: number, yaw: number) {
  b.stamp(roadsideModel("coveredBridge"), x, 0, z, yaw, 0xffffff, false);
}

// A round bale at (x, z) on the ground under b's dy, its axis turned `yaw` (`r` round, `len` long);
// seed picks one of a few bales' straw.
export function hayBale(b: Batch, x: number, z: number, yaw: number, seed: number, r = 0.7, len = 1.2) {
  const s = Math.abs(Math.floor(seed)) % 4;
  b.stamp(roadsideModel("bale", r, len, s), x, 0, z, yaw, 0xffffff, false);
}

// The farmstead at (x, z), its frame turned `h` (+x along the road), on the ground under b's dy:
// the barn at its middle, the silo beside it, the shed (most farms have one) behind, and four bales
// (or two haystacks, `period`) out in front. `rnd` places them.
export function farmstead(b: Batch, x: number, z: number, h: number, rnd: () => number, period = false) {
  const c = Math.cos(h), sn = Math.sin(h);
  const at = (a: number, n: number): [number, number] => [x + c * a + sn * n, z - sn * a + c * n];
  b.stamp(roadsideModel("barn"), x, 0, z, h, 0xffffff, false);
  if (!period) { const [sx, sz] = at(9.4, 1.5); b.stamp(roadsideModel("silo"), sx, 0, sz, h, 0xffffff, false); }
  if (rnd() < 0.7) { const [sx, sz] = at(-14, -4); b.stamp(roadsideModel("shed", period ? 1 : 0), sx, 0, sz, h, 0xffffff, false); }
  for (let k = 0; k < 4; k++) {
    const [bx, bz] = at(-4 + k * 3.2, 10 + rnd() * 6);
    if (period) { if (k % 2 === 0) b.stamp(roadsideModel("haystack", k), bx, 0, bz, h + k, 0xffffff, false); }
    else hayBale(b, bx, bz, h + Math.PI / 2 + (k - 1.5) * 0.15, k);
  }
}

// A roller standing at (x, z) on the ground under b's dy, its drum toward `yaw` (as Batch.box's rotY).
export function roadRoller(b: Batch, x: number, z: number, yaw: number) { b.stamp(roadsideModel("roller"), x, 0, z, yaw, 0xffffff, false); }

// A stockpile at (x, z), its length along `yaw`.
export function roadStockpile(b: Batch, x: number, z: number, yaw: number) { b.stamp(roadsideModel("stockpile"), x, 0, z, yaw, 0xffffff, false); }

// An excavator at (x, z), its tracks along `yaw` and its upper works turned `slew` further.
export function excavator(b: Batch, x: number, z: number, yaw: number, slew: number) {
  b.stamp(roadsideModel("crawler"), x, 0, z, yaw, 0xffffff, false);
  b.stamp(roadsideModel("upperWorks"), x, 0, z, yaw + slew, 0xffffff, false);
}
