// A truck stop beside the country drive (countryworld.ts, piece "truckstop"), on its lot
// (country.ts piecePaving), of one of the chains in TS_BRANDS, whose colours it wears and whose
// name its signs carry; Ryder keeps a rental counter at each, its trucks at the back. Along the lot's front the apron's parking lane stays clear (the truck
// changes there); behind it a diesel canopy over three fuel lanes; the travel centre, a store and
// diner under the chain's fascia, with car bays before it and a picnic patch beside it; truck parking
// in angled stalls behind; a truck wash at the far end; light poles over it all. Built once in its
// own frame (+x along the road from the piece's s, +z out from the lot's front edge), once for
// each chain, and stamped into a segment's batch, as parkedCar (cars.ts) stamps a parked car. (The trucks parked in its
// stalls are the fleet's: countryworld.ts truckStopStalls places them.)
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { parkedCar } from "./cars.ts";

// The chains: their name, their colours (main and accent, as numbers and as the signs' CSS), and
// whether a big board out front tells drivers to eat here and get gas.
export interface TsBrand { name: string; main: number; accent: number; bg: string; fg: string; ad: boolean }
export const TS_BRANDS: TsBrand[] = [
  { name: "HEARTS", main: 0xd4202a, accent: 0xf2c200, bg: "#f2c200", fg: "#c8102e", ad: false },
  { name: "FLYING K", main: 0xc8102e, accent: 0x1f3f8a, bg: "#c8102e", fg: "#ffffff", ad: true },
  { name: "PILOT ERROR", main: 0x1e1e22, accent: 0xf2c200, bg: "#1e1e22", fg: "#f2c200", ad: false },
  { name: "TBA TRAVEL CENTER", main: 0x1f5fa8, accent: 0xd02a2a, bg: "#1f5fa8", fg: "#ffffff", ad: false },
  { name: "PETRO-ISH", main: 0x2e7d32, accent: 0xf2c200, bg: "#2e7d32", fg: "#ffffff", ad: false },
  { name: "BUC-EYE'S", main: 0xf2c200, accent: 0xc8102e, bg: "#c8102e", fg: "#f2c200", ad: false },
  { name: "SAP BROS.", main: 0x7a3f1e, accent: 0xe8a33a, bg: "#7a3f1e", fg: "#f2ede0", ad: true },
  { name: "LITTLE AMERICANA", main: 0x2a4a8a, accent: 0xb22234, bg: "#f2ede0", fg: "#2a4a8a", ad: false },
];
const TS_WHITE = 0xf2f2ee, TS_CREAM = 0xe8e2d6, TS_STEEL = 0x8d9296, TS_DARK = 0x2a3440, TS_LINE = 0xe8e8e0, TS_CURB = 0xcfcdc5, TS_YELLOW = 0xf2c200;
// The truck parking's angled stalls: their first stall's x, their step along, their z from the
// lot's front to their back, their slant (rad off square to the road) and how many.
export const TS_STALLS = { x0: -108, step: 7, z0: 22, z1: 44, slant: 0.5, n: 12 };

// A truck pump at (x, z) on an island's top (y), serving both sides.
function tsPump(b: Batch, x: number, y: number, z: number, main: number) {
  b.box(x, y + 1.0, z, 1.2, 2.0, 0.7, TS_WHITE); b.box(x, y + 1.84, z, 1.22, 0.3, 0.72, main);   // (its band's top under the pump's)
  for (const s of [-1, 1]) { b.box(x, y + 1.35, z + s * 0.36, 0.7, 0.35, 0.01, TS_DARK); b.box(x + 0.4, y + 0.9, z + s * 0.37, 0.1, 0.3, 0.04, 0x1a1a1a); }
}
function tsStop(b: Batch, B: TsBrand) {
  const TS_RED = B.main, TS_ACCENT = B.accent;
  // The diesel canopy, 32 m by 18, 6.2 high, over three islands along the fuel lanes.
  const cx = 20, cz = 20;
  b.box(cx, 0.012, cz, 36, 0.01, 20, 0x9c9a92);   // its concrete
  for (const iz of [cz - 6, cz, cz + 6]) {
    b.box(cx, 0.12, iz, 22, 0.22, 1.6, TS_CURB);
    for (const dx of [-7, 0, 7]) tsPump(b, cx + dx, 0.23, iz, TS_RED);
    for (const dx of [-11.4, 11.4]) b.cyl(cx + dx, 0.6, iz, 0.15, 1.0, TS_YELLOW, 8);
    for (const dx of [-3.5, 3.5]) b.box(cx + dx, 0.75, iz, 0.4, 1.0, 0.4, TS_RED);   // the DEF dispensers
  }
  for (const dx of [-12, 0, 12]) for (const dz of [-6, 6]) b.box(cx + dx, 3.1, cz + dz, 0.6, 6.2, 0.6, 0xdedbd0);
  b.box(cx, 6.6, cz, 32, 0.8, 18, TS_WHITE);
  b.box(cx, 6.5, cz, 32.04, 0.4, 18.04, TS_RED); b.box(cx, 6.85, cz, 32.06, 0.1, 18.06, TS_ACCENT);
  for (const dx of [-12, -6, 0, 6, 12]) for (const dz of [-6, 0, 6]) b.box(cx + dx, 6.18, cz + dz, 2, 0.04, 1.2, 0xfaf6dc);
  // The fuel lanes' lines and arrows on the way in.
  for (const dz of [-3, 3, 9, -9]) b.box(cx, 0.018, cz + dz, 30, 0.01, 0.14, TS_LINE);
  // The travel centre: store and diner, 26 m by 12, under a Ryder fascia, glass along its front.
  const sx = 70, sz = 30, sw = 26, sd = 12, fz = sz - sd / 2;
  b.box(sx, 2.8, sz, sw, 5.6, sd, TS_CREAM);
  b.box(sx, 0.325, sz, sw + 0.04, 0.75, sd + 0.04, 0x8a4a3a);   // (its foot a little below the walls': flush, they flicker)
  b.box(sx, 5.9, sz, sw + 0.12, 0.6, sd + 0.12, TS_CREAM);
  b.box(sx, 4.9, fz - 0.05, sw, 1.0, 0.1, TS_RED); b.box(sx, 4.35, fz - 0.06, sw, 0.1, 0.1, TS_ACCENT);
  b.box(sx, 2.2, fz - 0.03, sw - 2, 2.8, 0.04, TS_DARK);
  for (let k = 0; k <= 12; k++) b.box(sx - (sw - 2) / 2 + k * (sw - 2) / 12, 2.2, fz - 0.06, 0.12, 2.8, 0.04, TS_STEEL);
  b.box(sx, 3.65, fz - 0.06, sw - 2, 0.12, 0.04, TS_STEEL);
  // Its entrance vestibule, the diner's awning at one end, and units on the roof.
  b.box(sx - 3, 1.8, fz - 1.2, 4.4, 3.6, 2.4, TS_CREAM); b.box(sx - 3, 1.5, fz - 2.42, 2.4, 2.8, 0.04, 0x3a4652); b.box(sx - 3, 3.75, fz - 1.2, 4.6, 0.3, 2.6, TS_RED);
  for (let k = 0; k < 6; k++) b.boxR(sx + 6 + k * 1.1, 3.6, fz - 0.8, 1.1, 0.06, 1.6, k % 2 ? TS_ACCENT : TS_RED, 0.3, 0, 0);
  for (const dx of [-8, -2, 4, 9]) { b.box(sx + dx, 6.6, sz + 1, 2.0, 0.8, 1.6, 0xb8bcc0); b.cyl(sx + dx, 7.02, sz + 1, 0.5, 0.04, 0x5a5f66, 10); }
  // Car bays before it, wheel stops, a few cars; the picnic patch beside it, its tables, a bin.
  for (let k = 0; k <= 8; k++) b.box(sx - 11.2 + k * 2.8, 0.018, fz - 3.4, 0.12, 0.01, 5, TS_LINE);
  for (let k = 0; k < 8; k++) b.box(sx - 9.8 + k * 2.8, 0.09, fz - 1.4, 1.6, 0.16, 0.25, TS_CURB);
  parkedCar(b, "suv", sx - 4.2, 0, fz - 3.6, -Math.PI / 2, 0x2e7d4f); parkedCar(b, "sedan", sx + 3.8, 0, fz - 3.6, -Math.PI / 2, 0xe8e8e8); parkedCar(b, "pickup", sx + 9.4, 0, fz - 3.6, -Math.PI / 2, 0x1f4fa0);
  b.box(sx + 19, 0.03, sz, 10, 0.06, 12, 0x5f8f3a);
  for (const [dx, dz] of [[-2.5, -2.5], [2.5, -2.5], [0, 2.5]]) {
    b.box(sx + 19 + dx, 0.75, sz + dz, 1.8, 0.06, 0.8, 0x8a6a48);
    for (const s of [-1, 1]) b.box(sx + 19 + dx, 0.45, sz + dz + s * 0.7, 1.8, 0.05, 0.3, 0x8a6a48);
    for (const s of [-1, 1]) b.box(sx + 19 + dx + s * 0.7, 0.37, sz + dz, 0.08, 0.74, 1.6, 0x6a5038);
  }
  b.cyl(sx + 14.5, 0.5, sz + 5, 0.3, 1.0, 0x3a3e44, 8);
  // The truck parking: angled stalls, their lines and the curb along their backs.
  const T = TS_STALLS, len = (T.z1 - T.z0) / Math.cos(T.slant);
  for (let k = 0; k <= T.n; k++) {
    const x = T.x0 + k * T.step;
    b.boxR(x + (T.z1 - T.z0) / 2 * Math.tan(T.slant), 0.018, (T.z0 + T.z1) / 2, 0.16, 0.01, len, TS_LINE, 0, T.slant, 0);
  }
  b.box(T.x0 + T.n * T.step / 2 + (T.z1 - T.z0) * Math.tan(T.slant) / 2, 0.1, T.z1 + 0.5, T.n * T.step + 6, 0.2, 0.4, TS_CURB);
  // A dumpster and the air and water post by the stalls; the truck wash at the far end.
  b.box(-6, 0.8, 47, 3.2, 1.6, 1.8, 0x2e5a3a); b.box(-6, 1.65, 47, 3.3, 0.1, 1.9, 0x24482e);
  b.box(-12, 0.8, 21, 0.5, 1.6, 0.5, TS_RED);
  const wx = 128, wz = 34;
  b.box(wx, 3.3, wz - 5.5, 30, 6.6, 0.3, 0xd8d4ca); b.box(wx, 3.3, wz + 5.5, 30, 6.6, 0.3, 0xd8d4ca);
  b.box(wx, 6.75, wz, 30.4, 0.3, 11.4, 0x6a737c);
  for (const s of [-1, 1]) {   // (both long walls: a red band, clerestory windows under it, ribs down them)
    b.box(wx, 6.2, wz + s * 5.7, 30, 0.8, 0.06, TS_RED);
    for (let k = 0; k < 8; k++) b.box(wx - 12.25 + k * 3.5, 4.9, wz + s * 5.69, 2.4, 0.9, 0.04, TS_DARK);
    for (let k = 0; k <= 10; k++) b.box(wx - 15 + k * 3, 2.6, wz + s * 5.7, 0.14, 5.2, 0.08, 0xc4c0b6);
  }
  for (const dx of [-15, 15]) b.box(wx + dx, 5.9, wz, 0.3, 1.4, 11, 0xd8d4ca);   // (open at both ends below its headers)
  for (const dx of [-10, -3, 4]) { b.box(wx + dx, 3, wz - 3.5, 0.3, 4, 0.3, 0x3a6a9a); b.box(wx + dx, 3, wz + 3.5, 0.3, 4, 0.3, 0x3a6a9a); b.box(wx + dx, 5, wz, 0.3, 0.3, 7, 0x3a6a9a); }   // the brush gantries
  b.box(wx, 0.012, wz, 30, 0.01, 10.6, 0x4a5058);
  // Tall light poles over the lot.
  for (const [x, z] of [[-90, 50], [-40, 50], [0, 12], [48, 12], [100, 50], [110, 14]]) { b.cyl(x, 6, z, 0.16, 12, 0x5a5f66, 6); b.box(x, 12.05, z, 0.6, 0.22, 2.4, 0x5a5f66); b.box(x, 11.93, z, 0.44, 0.02, 1.6, 0xfaf6dc); }
}

const tsModels = new Map<number, BatchModel>();
// The truck stop of chain TS_BRANDS[brand] at (x, z) (the road at the piece's s, out at the lot's
// front edge) on the ground under b's dy, turned `yaw` (+x along the road, +z away from it).
export function truckStop(b: Batch, x: number, z: number, yaw: number, brand: number) {
  let m = tsModels.get(brand);
  if (!m) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; tsStop(t, TS_BRANDS[brand]); BATCH.dry = dry;
    m = t.take(); tsModels.set(brand, m);
  }
  b.stamp(m, x, 0, z, yaw, 0xffffff, false);
}
