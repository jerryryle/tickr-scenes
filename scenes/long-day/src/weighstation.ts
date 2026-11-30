// A weigh station's buildings and fittings beside the country drive (countryworld.ts, piece
// "weigh"), by its lane (country.ts piecePaving, WEIGH_N out). The scale is edged in steel with its
// load cells' boxes along it, guide rails either side of the lane through it, and a stop bar ahead
// of the signal; the scale house looks over it through a long window, its door up steps under a
// porch, a mast and an air unit on it; a walk and a curb, a flagpole, a pad with two police
// cruisers parked on it, and floodlights. Built once in its own frame (+x along the road from the piece's s, +z out
// from the centre line) and stamped into a segment's batch, as parkedCar (cars.ts) stamps a
// parked car. (The scale's pad and its signal are countryworld.ts's.)
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { parkedCar } from "./cars.ts";
import { WEIGH_LIGHT, WEIGH_N, WEIGH_SCALE } from "./country.ts";

const WS_WALL = 0xe8e2d6, WS_TRIM = 0x2e5a3a, WS_ROOF = 0x5b6470, WS_GLASS = 0x2a3440, WS_STEEL = 0x8d9296, WS_CONCRETE = 0x9c9a92, WS_LINE = 0xe8e8e0;

// A police cruiser parked nose to the lane at (x, z): black, its front doors white, a light bar
// (red and blue) across its roof.
const WS_ROOF_Y = { sedan: 1.45, suv: 1.8 }, WS_HALF_W = { sedan: 0.9, suv: 0.98 };
function wsCruiser(b: Batch, kind: "sedan" | "suv", x: number, z: number) {
  parkedCar(b, kind, x, 0, z, Math.PI / 2, 0x1e1e22);
  // (Its nose to -z: its side across x, its length along z.)
  for (const s of [-1, 1]) b.box(x + s * (WS_HALF_W[kind] + 0.012), 0.92, z - 0.45, 0.02, 0.42, 1.0, 0xf2f2ee);
  const y = WS_ROOF_Y[kind] + 0.06;
  b.box(x, y, z + 0.1, 1.3, 0.1, 0.3, 0x2a2a2a);
  b.box(x - 0.36, y + 0.06, z + 0.1, 0.5, 0.1, 0.26, 0xd02020); b.box(x + 0.36, y + 0.06, z + 0.1, 0.5, 0.1, 0.26, 0x2050d0);
}
function wsStation(b: Batch) {
  const N = WEIGH_N, [a0, a1] = WEIGH_SCALE, sc = (a0 + a1) / 2, sl = a1 - a0;
  // The scale's steel edges and load-cell boxes; guide rails along the lane through it.
  for (const s of [-1, 1]) {
    b.box(sc, 0.04, N + s * 1.75, sl, 0.04, 0.12, 0x5a5f66);
    for (let k = 0; k < 4; k++) b.box(a0 + 3 + k * (sl - 6) / 3, 0.1, N + s * 2.05, 0.5, 0.2, 0.3, 0x3a3e44);
    for (let x = a0 - 12; x <= a1 + 2; x += 2) b.box(x, 0.45, N + s * 2.9, 0.12, 0.9, 0.12, 0xf2c200);
    b.box((a0 - 12 + a1 + 2) / 2, 0.82, N + s * 2.9, a1 + 2 - (a0 - 12), 0.14, 0.1, WS_STEEL);
  }
  b.box(WEIGH_LIGHT - 1.5, 0.02, N, 0.5, 0.01, 6.4, WS_LINE);   // the stop bar
  for (let x = 72; x < 126; x += 6) b.box(x + 1.5, 0.018, N - 3.1, 3, 0.01, 0.14, WS_LINE);   // the lane's inner edge, dashed
  // The scale house: on its plinth, its long window toward the scale, its door on its far end up
  // steps under a porch, its roof overhanging, a mast and dish and an air unit behind it.
  const hx = sc, hz = 22.5, hw = 10, hd = 6, fz = hz - hd / 2;
  b.box(hx, 0.2, hz, hw + 0.6, 0.4, hd + 0.6, WS_CONCRETE);
  b.box(hx, 2.1, hz, hw, 3.4, hd, WS_WALL);
  b.box(hx, 0.55, hz, hw + 0.04, 0.3, hd + 0.04, WS_TRIM);
  b.box(hx, 2.35, fz - 0.03, hw - 2, 1.3, 0.04, WS_GLASS);
  for (let k = 0; k <= 5; k++) b.box(hx - (hw - 2) / 2 + k * (hw - 2) / 5, 2.35, fz - 0.06, 0.1, 1.4, 0.05, WS_TRIM);
  for (const y of [1.65, 3.05]) b.box(hx, y, fz - 0.06, hw - 1.9, 0.1, 0.05, WS_TRIM);
  b.box(hx, 3.95, hz, hw + 1.4, 0.3, hd + 1.4, WS_ROOF); b.box(hx, 3.8, hz, hw + 1.44, 0.12, hd + 1.44, WS_TRIM);
  const dx = hx + hw / 2;
  b.box(dx + 0.03, 1.5, hz + 1, 0.06, 2.2, 1.0, 0x6a4a32);
  for (let k = 0; k < 3; k++) b.box(dx + 0.4 + k * 0.3, 0.1 + k * 0.13, hz + 1, 0.3, 0.2 + k * 0.26, 1.4, WS_CONCRETE);
  b.box(dx + 0.8, 2.85, hz + 1, 1.8, 0.1, 2.0, WS_ROOF);
  for (const s of [-1, 1]) b.box(dx + 1.6, 1.4, hz + 1 + s * 0.9, 0.08, 2.8, 0.08, WS_STEEL);
  b.box(hx - 2, 1.0, hz + hd / 2 + 0.6, 1.4, 1.2, 0.9, 0xb8bcc0);
  b.cyl(hx + 3, 6, hz + 2, 0.06, 4.2, WS_STEEL, 5); b.cyl(hx + 3, 4.6, hz + 2.2, 0.45, 0.08, 0xe8e8e0, 10, Math.PI / 2 - 0.4);
  // The walk from the lane to the door, the curb along the lane's edge, the flagpole and its flag.
  b.box(dx + 2.2, 0.03, (N + 3.5 + hz) / 2, 1.6, 0.06, hz - (N + 3.5), WS_CONCRETE);
  b.box(sc - 12, 0.08, N + 3.6, 36, 0.16, 0.25, 0xcfcdc5);   // (up to the pad's drive)
  const px = hx - hw / 2 - 3, pz = fz - 0.5;
  b.cyl(px, 4.5, pz, 0.06, 9, 0xd8d8d0, 5); b.ico(px, 9.05, pz, 0.12, 0xd4af37);
  for (let k = 0; k < 7; k++) b.box(px + 0.95, 8.6 - k * 0.13, pz, 1.8, 0.13, 0.02, k % 2 ? 0xf2f2ee : 0xb22234);
  b.box(px + 0.5, 8.4 + 0.13 * 2, pz + 0.005, 0.8, 0.52, 0.02, 0x2a3a6a);
  // The pad past the house, and the police cruisers parked on it.
  b.box(hx + 15, 0.02, hz, 12, 0.04, 9, WS_CONCRETE); b.box(hx + 15, 0.02, (N + 3.4 + hz - 4.5) / 2, 7, 0.04, hz - 4.5 - (N + 3.4) + 0.2, WS_CONCRETE);   // (and its drive off the lane)
  for (let k = 0; k <= 3; k++) b.box(hx + 10.5 + k * 3, 0.045, hz + 1, 0.12, 0.01, 5, WS_LINE);
  wsCruiser(b, "suv", hx + 12, hz + 1); wsCruiser(b, "sedan", hx + 18, hz + 1);
  // Floodlights over the lane.
  for (const x of [a0 - 20, a1 + 18]) { b.cyl(x, 5.5, N + 4.4, 0.14, 11, 0x5a5f66, 6); b.boxR(x, 11, N + 3.2, 0.5, 0.2, 2.6, 0x5a5f66, 0, 0, 0); b.box(x, 10.88, N + 2.4, 0.4, 0.02, 1.0, 0xfaf6dc); }
}

let wsModel: BatchModel | null = null;
// The station's buildings and fittings at (x, z) (the road's centre line at the piece's s) on the
// ground under b's dy, turned `yaw` (+x along the road, +z out to the lane's side).
export function weighStation(b: Batch, x: number, z: number, yaw: number) {
  if (!wsModel) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; wsStation(t); BATCH.dry = dry;
    wsModel = t.take();
  }
  b.stamp(wsModel, x, 0, z, yaw, 0xffffff, false);
}
