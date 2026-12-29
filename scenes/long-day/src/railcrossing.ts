// A railroad crossing on the country drive (countryworld.ts, piece "rail"): the track square across
// the road, its gates, crossbucks and flashers aside (countryworld.ts draws those). Over the
// roadway and its shoulders the track runs through dark crossing panels, weathered near the road's
// own asphalt, laid flush with its rail heads, each rail with its flangeway beside it, the road ramping up onto them and down
// again either side; off the road it lies on its ties on a ballast bed with sloping shoulders,
// its rails on tie plates at the same height straight on out of the panels. On each approach,
// the RXR markings and a round advance warning sign; by the track, the signals' bungalow. Built
// once in its own frame (+x along the road, +z along the track, y 0 the road's top at the
// crossing's middle) and stamped into a segment's batch, as parkedCar (cars.ts) stamps a parked
// car.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";

export const RAIL_TOP = 0.12;   // the rails' heads above the road (the train stands on them)
const RX_GAUGE = 0.72, RX_ZONE = 6.6, RX_RAMP = 5.0;   // half the gauge; the panels' reach either side of the road's middle; the road's ramps onto them
const RX_RAIL = 0x6a5a4a, RX_HEAD = 0xa8acb0, RX_TIE = 0x4a3a2c, RX_BALLAST = 0x8a8478, RX_PANEL = 0x4a4a4c, RX_DARK = 0x1a1a1a, RX_WHITE = 0xe8e8e0, RX_MAST = 0xc8ccd0;

// A blocky R painted on the road at (x, z), read by a driver going +x (dir 1) or -x (dir -1).
function rxR(b: Batch, x: number, z: number, dir: number) {
  const P = (a: number, c: number): [number, number] => [x + dir * a, z - dir * c];   // (a along the way, c to the driver's right)
  const box = (a: number, c: number, la: number, lc: number, rot = 0) => { const [px, pz] = P(a, c); b.boxR(px, 0.007, pz, la, 0.01, lc, RX_WHITE, 0, rot * dir, 0); };
  box(0, -0.3, 2.0, 0.18);          // the stem
  box(0.92, 0, 0.18, 0.6);          // the bowl's top
  box(0.3, 0, 0.18, 0.6);           // its bottom
  box(0.61, 0.3, 0.7, 0.18);        // its right side
  box(-0.4, 0.1, 1.1, 0.18, -0.45); // the leg
}

function rxCrossing(b: Batch, half: number) {
  const L = 200;   // the track's reach either side of the road
  // Over the road: the concrete panels (field panels outside the rails, the gauge panel between),
  // the flangeways, the rail heads flush with them, the panels' joints.
  const top = RAIL_TOP;
  for (const s of [-1, 1]) {
    b.box(s * 1.28, top / 2, 0, 0.94, top, 2 * RX_ZONE, RX_PANEL);
    b.box(s * (RX_GAUGE - 0.07), top - 0.015, 0, 0.07, 0.03, 2 * RX_ZONE, RX_DARK);   // the flangeway, inside the rail
    b.box(s * RX_GAUGE, top + 0.004, 0, 0.07, 0.012, 2 * RX_ZONE, RX_HEAD);
  }
  b.box(0, top / 2, 0, 2 * (RX_GAUGE - 0.105), top, 2 * RX_ZONE, RX_PANEL);
  for (let z = -RX_ZONE + 2.2; z < RX_ZONE; z += 2.2) b.box(0, top + 0.002, z, 3.5, 0.004, 0.03, 0x404042);   // (faint joints)
  // The road up onto them and down again: asphalt ramps across its width and shoulders.
  // (Asphalt over the carriageway, gravel over the shoulders, as the road itself.)
  for (const s of [-1, 1]) {
    const rx = s * (1.75 + RX_RAMP / 2), rz = -s * Math.atan2(top, RX_RAMP);
    b.boxR(rx, top / 2 - 0.05, 0, RX_RAMP + 0.02, 0.1, 2 * half, 0x34353a, 0, 0, rz);
    for (const e of [-1, 1]) b.boxR(rx, top / 2 - 0.052, e * (half + RX_ZONE) / 2, RX_RAMP + 0.02, 0.1, RX_ZONE - half, 0x7a776c, 0, 0, rz);
  }
  // Off the road, each way: the ballast bed and its shoulders, the ties, the tie plates, the rails.
  for (const s of [-1, 1]) {
    const z0 = s * RX_ZONE, z1 = s * L, zm = (z0 + z1) / 2, len = L - RX_ZONE;
    b.box(0, top - 0.37, zm, 3.6, 0.32, len, RX_BALLAST);   // (its top a little under the ties' tops: they show)
    for (const e of [-1, 1]) b.boxR(e * 2.4, top - 0.47, zm, 1.6, 0.12, len - 0.04, 0x7e786c, 0, 0, -e * 0.2);
    for (let z = RX_ZONE + 0.35; z < L; z += 0.6) b.box(0, top - 0.22, s * z, 2.6, 0.15, 0.23, RX_TIE);
    for (const e of [-1, 1]) {
      b.box(e * RX_GAUGE, top - 0.065, zm, 0.07, 0.11, len, RX_RAIL); b.box(e * RX_GAUGE, top - 0.005, zm, 0.075, 0.012, len, RX_HEAD);
      b.box(e * RX_GAUGE, top - 0.135, zm, 0.16, 0.02, len, RX_RAIL);   // its foot, on the plates
    }
  }
  // The RXR markings on each approach, before the stop line, and the advance warning signs.
  for (const dir of [1, -1]) {
    const x = -dir * 32, z = dir * 1.85;
    for (const k of [-1, 1]) b.boxR(x, 0.007, z, 5.2, 0.01, 0.35, RX_WHITE, 0, k * 0.55, 0);
    rxR(b, x - dir * 0.4, z + dir * 1.15, dir); rxR(b, x - dir * 0.4, z - dir * 1.15, dir);
    const sx = -dir * 110, sz = dir * (half + 2.6);
    b.cyl(sx, 1.3, sz, 0.05, 2.6, 0x8d9296, 6);
    b.cyl(sx - dir * 0.06, 2.75, sz, 0.62, 0.04, 0xf2c200, 16, 0, Math.PI / 2);   // the disc, to the oncoming traffic
    for (const k of [-1, 1]) b.boxR(sx - dir * 0.09, 2.75, sz, 0.02, 1.0, 0.1, RX_DARK, k * 0.785, 0, 0);
    for (const k of [-1, 1]) b.box(sx - dir * 0.09, 2.75 + 0.33, sz + k * 0.3, 0.02, 0.18, 0.1, RX_DARK);   // (the R's, small)
  }
  // The signal masts, one each way at the road's edge beside the track: a silver mast, its
  // crossbuck up top facing the traffic and a bell above it, a cross-arm with two round flashers
  // on black backplates under hoods (countryworld.ts lights the lamps in front of them), the
  // gate's mechanism housing (its arm is countryworld.ts's) and a junction box at its foot.
  for (const [ds, sd] of [[-7, 1], [7, -1]] as const) {
    const x = ds, z = sd * 6.6, face = -Math.sign(ds);   // (face: the side the traffic comes from, along x)
    b.box(x, 0.15, z, 0.6, 0.3, 0.6, 0x9c9a92);   // the footing
    b.cyl(x, 2.3, z, 0.09, 4.6, RX_MAST, 8);
    for (const k of [-1, 1]) {
      b.boxR(x + face * 0.06, 3.95, z, 0.04, 0.26, 1.8, RX_WHITE, k * 0.7, 0, 0);
      b.boxR(x + face * 0.085, 3.95, z, 0.01, 0.07, 1.3, 0x2a2a2a, k * 0.7, 0, 0);   // (its lettering, at this size a line)
    }
    b.cyl(x, 4.75, z, 0.16, 0.18, 0x2a2a2a, 10); b.cyl(x, 4.66, z, 0.03, 0.12, RX_MAST, 4);   // the bell
    const lx = x - Math.sign(ds) * 0.9;
    b.box((x + lx) / 2, 2.6, z, Math.abs(lx - x) + 0.1, 0.08, 0.08, RX_MAST);
    b.box(lx, 2.6, z, 0.08, 0.08, 0.9, RX_MAST);
    for (const k of [-0.3, 0.3]) {
      b.cyl(lx - face * 0.07, 2.6, z + k * sd, 0.27, 0.04, 0x111111, 14, 0, Math.PI / 2);   // the backplate
      b.boxR(lx + face * 0.08, 2.79, z + k * sd, 0.26, 0.03, 0.34, 0x111111, 0, 0, face * 0.25);   // the hood
    }
    b.box(x, 1.1, sd * 6.2, 0.55, 1.0, 0.5, 0x7a7f86); b.box(x, 1.65, sd * 6.2, 0.6, 0.1, 0.55, 0x5a5f66);   // the gate's mechanism
    b.box(x + 0.4, 0.45, z + sd * 0.2, 0.35, 0.6, 0.3, 0x8d9296);   // the junction box
    b.box(x + face * 0.1, 1.9, z, 0.02, 0.25, 0.35, 0x1f4f9f);   // the blue emergency notice
  }
  // The signals' bungalow by the track, with its antenna.
  b.box(7.5, 1.2, 9.5, 2.4, 2.4, 2.0, 0xb8bcc0); b.box(7.5, 2.48, 9.5, 2.6, 0.16, 2.2, 0x8d9296);
  b.box(6.28, 1.0, 9.5, 0.04, 1.9, 0.9, 0x7a7f86); b.cyl(8.2, 3.6, 10.1, 0.04, 2.2, 0x8d9296, 4);
}

const rxModels = new Map<number, BatchModel>();
// The crossing at (x, z), the road's middle there, on the ground under b's dy, turned `yaw` (+x along
// the road); `half` is the road's half width there (its asphalt's edge), for the signs.
export function railCrossing(b: Batch, x: number, z: number, yaw: number, half: number) {
  const key = Math.round(half * 10);
  let m = rxModels.get(key);
  if (!m) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; rxCrossing(t, half); BATCH.dry = dry;
    m = t.take(); rxModels.set(key, m);
  }
  b.stamp(m, x, 0, z, yaw, 0xffffff, false);
}
