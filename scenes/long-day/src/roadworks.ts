// The machines parked in a country road's construction zone (countryworld.ts, piece
// "construction"): a single-drum road roller and a crawler excavator. Each is built once, in its
// own frame (nose along +x, up +y, its middle on the ground at the origin), and stamped into a
// segment's batch where it stands, as parkedCar (cars.ts) stamps a parked car.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { mulberry32 } from "./rng.ts";

const RW_YEL = 0xf2b705, RW_YEL_DK = 0xc98f04, RW_DARK = 0x2a2b2e, RW_STEEL = 0x6a6f75, RW_TIRE = 0x1c1c1c, RW_GLASS = 0x8fb0c4, RW_CHROME = 0xc8ccd0;

// A straight bar in the model's x-y plane, from (x0, y0) to (x1, y1) at z: `t` thick across its
// length and `w` wide in z.
function bar(b: Batch, x0: number, y0: number, x1: number, y1: number, z: number, t: number, w: number, color: number) {
  b.boxR((x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(x1 - x0, y1 - y0), t, w, color, 0, 0, Math.atan2(y1 - y0, x1 - x0));
}
// A pin through a joint, along z.
function pin(b: Batch, x: number, y: number, z: number, r: number, w: number) { b.cyl(x, y, z, r, w, RW_DARK, 8, Math.PI / 2); }
// A hydraulic ram from (x0, y0) to (x1, y1): its dark barrel the first 60%, its chrome rod the rest.
function ram(b: Batch, x0: number, y0: number, x1: number, y1: number, z: number, r: number) {
  const xm = x0 + (x1 - x0) * 0.6, ym = y0 + (y1 - y0) * 0.6;
  bar(b, x0, y0, xm, ym, z, r * 2, r * 2, RW_DARK); bar(b, xm, ym, x1, y1, z, r * 1.1, r * 1.1, RW_CHROME);
}

// The stockpile: a heap of dug earth, two mounds run together, clods of it half sunk in its slopes
// and spilled round its foot, and beside it a steeper cone of grey gravel, its stones showing.
// About 11 m long and 2.6 m high.
const RW_MOUND = [[1, 0], [0.9, 0.18], [0.72, 0.5], [0.5, 0.78], [0.26, 0.95], [0, 1]] as const;
const RW_CONE = [[1, 0], [0.78, 0.26], [0.42, 0.68], [0.12, 0.96], [0, 1]] as const;
// A heap's height at r out from its middle, read off its profile (R its radius, H its height).
function rwRise(prof: readonly (readonly [number, number])[], r: number, R: number, H: number) {
  const u = Math.min(1, r / R);
  for (let k = 1; k < prof.length; k++) {
    const [r0, h0] = prof[k - 1], [r1, h1] = prof[k];
    if (u <= r0 && u >= r1) return H * (h0 + (h1 - h0) * (r0 - u) / (r0 - r1));
  }
  return 0;
}
function stockpile(b: Batch) {
  const rnd = mulberry32(0x5170c);
  // Each heap: where, its radius and height, its profile and colour, how many stones lie on it,
  // their sizes and their colours.
  const heaps: [number, number, number, number, typeof RW_MOUND | typeof RW_CONE, number, number, number, number[]][] = [
    [0, 0, 4.2, 2.6, RW_MOUND, 0x8a6a4a, 14, 0.3, [0x7c5e42, 0x947456, 0x735740]],
    [3.4, 0.8, 3.1, 1.9, RW_MOUND, 0x846446, 9, 0.3, [0x7c5e42, 0x947456, 0x735740]],
    [-5.9, -2.0, 2.3, 1.8, RW_CONE, 0x8d8a84, 60, 0.1, [0x77746e, 0xa3a09a, 0x6a6862, 0x96918a]],
  ];
  for (const [x, z, R, H, prof, c, n, size, shades] of heaps) {
    b.lathe(prof === RW_CONE ? "rwCone" : "rwMound", prof, x, 0, z, R, H, c, 14);
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, r = R * Math.sqrt(0.05 + rnd() * 0.9), cr = size * (0.6 + rnd() * 0.8);
      b.ico(x + Math.cos(a) * r, rwRise(prof, r, R, H) - cr * 0.25, z + Math.sin(a) * r, cr, shades[k % shades.length], 0.6, rnd() * 6);
    }
  }
  // Clods spilled round the earth's foot.
  for (let k = 0; k < 10; k++) {
    const a = rnd() * Math.PI * 2, r = 4.3 + rnd() * 1.2, cr = 0.14 + rnd() * 0.14;
    b.ico(1.2 + Math.cos(a) * r * 1.25, 0, Math.sin(a) * r * 0.8, cr, [0x7c5e42, 0x8a6a4a, 0x735740][k % 3], 0.6, rnd() * 6);
  }
}

// The roller: a smooth steel drum in a yellow yoke up front, articulated to the engine frame on
// two big tyres behind, the operator's cab with its rollover frame over the joint. About 5.8 m
// long, 2.3 m wide and 3.1 m tall.
function roller(b: Batch) {
  // The drum and its yoke: side plates, a crossbar over the top, a scraper bar ahead of the drum.
  b.cyl(1.95, 0.76, 0, 0.76, 2.05, RW_STEEL, 16, Math.PI / 2);
  for (const z of [-1, 1]) { b.cyl(1.95, 0.76, z * 1.04, 0.3, 0.06, RW_DARK, 10, Math.PI / 2); b.box(1.95, 1.3, z * 1.12, 1.3, 0.6, 0.12, RW_YEL); }
  b.box(1.95, 1.66, 0, 1.0, 0.24, 2.36, RW_YEL); b.box(2.55, 1.45, 0, 0.5, 0.36, 2.36, RW_YEL);
  b.box(2.82, 0.55, 0, 0.06, 0.12, 2.0, RW_DARK);
  // The articulation joint, low between the yoke and the frame.
  b.box(0.9, 0.95, 0, 0.6, 0.45, 0.7, RW_DARK); pin(b, 0.9, 1.0, 0, 0.12, 0.9);
  // The engine frame and hood, a vent along its top, the rear grille, the exhaust stack.
  b.box(-1.3, 1.0, 0, 2.7, 0.5, 1.5, RW_DARK);
  b.box(-1.3, 1.65, 0, 2.7, 0.85, 1.9, RW_YEL); b.box(-1.25, 2.1, 0, 2.4, 0.06, 1.7, RW_YEL_DK);
  b.box(-1.5, 2.15, 0, 1.0, 0.04, 1.2, RW_DARK);
  b.box(-2.66, 1.6, 0, 0.04, 0.6, 1.5, RW_DARK);
  b.cyl(-0.6, 2.5, -0.6, 0.06, 0.8, 0x4a4d52, 6);
  // The rear tyres on yellow hubs, with fenders over them.
  for (const z of [-1, 1]) {
    b.cyl(-1.3, 0.78, z * 0.95, 0.78, 0.55, RW_TIRE, 14, Math.PI / 2); b.cyl(-1.3, 0.78, z * 0.96, 0.36, 0.57, RW_YEL, 10, Math.PI / 2);
    b.box(-1.3, 1.62, z * 0.95, 1.8, 0.08, 0.62, RW_YEL);
  }
  // The operator's platform and steps, the cab: four posts, glass all round, a roof, a beacon.
  b.box(0.15, 1.98, 0, 1.5, 0.1, 2.1, RW_DARK);
  for (const z of [-1, 1]) for (const y of [0.85, 1.4]) b.box(0.35, y, z * 1.05, 0.4, 0.05, 0.25, RW_DARK);
  for (const x of [-0.45, 0.75]) for (const z of [-0.85, 0.85]) b.box(x, 2.7, z, 0.08, 1.4, 0.08, RW_DARK);
  for (const x of [-0.45, 0.75]) b.box(x, 2.68, 0, 0.03, 1.15, 1.62, RW_GLASS);
  for (const z of [-0.85, 0.85]) b.box(0.15, 2.68, z, 1.12, 1.15, 0.03, RW_GLASS);
  b.box(0.15, 3.45, 0, 1.5, 0.14, 1.95, RW_YEL); b.box(0.15, 3.54, 0, 1.3, 0.05, 1.75, RW_YEL_DK);
  b.box(0.0, 2.25, 0, 0.5, 0.12, 0.5, RW_DARK); b.box(-0.22, 2.55, 0, 0.1, 0.55, 0.5, RW_DARK);
  b.cyl(-0.35, 3.62, 0.6, 0.09, 0.14, 0xff8a00, 8);
}

// The excavator's undercarriage: two tracks on their frames round the car body and the slewing
// ring. 4.5 m long, 2.9 m across the tracks.
function crawler(b: Batch) {
  for (const z of [-1, 1]) {
    const zt = z * 1.15;
    b.box(0, 0.5, zt, 3.6, 0.84, 0.62, RW_DARK);
    for (const x of [-1.8, 1.8]) b.cyl(x, 0.5, zt, 0.42, 0.62, RW_DARK, 12, Math.PI / 2);
    for (const x of [-1.8, 1.8]) b.cyl(x, 0.5, zt + z * 0.02, 0.26, 0.64, 0x4a4d52, 8, Math.PI / 2);
    for (let k = 0; k < 4; k++) b.cyl(-1.05 + k * 0.7, 0.22, zt + z * 0.02, 0.13, 0.64, 0x4a4d52, 8, Math.PI / 2);
    b.box(0, 0.62, zt + z * 0.32, 3.2, 0.3, 0.04, 0x3a3c40);
  }
  b.box(0, 0.75, 0, 1.6, 0.45, 1.7, 0x3a3c40);
  b.cyl(0, 1.08, 0, 0.95, 0.22, RW_DARK, 14);
}
// Its upper works, turned on the ring: the house with its rounded counterweight behind, the
// engine cover, the cab on the left front, and the boom, arm and bucket reaching forward and down
// to the ground, each joint pinned and each driven by its ram.
function upperWorks(b: Batch) {
  // House and counterweight.
  b.box(-0.35, 1.68, 0, 2.7, 0.95, 2.5, RW_YEL);
  b.box(-1.85, 1.62, 0, 0.6, 0.85, 2.5, RW_YEL); b.cyl(-1.75, 1.62, 0, 1.25, 0.85, RW_YEL, 16); b.box(-2.0, 1.25, 0, 0.9, 0.1, 2.52, RW_DARK);
  b.box(-0.95, 2.22, -0.45, 1.5, 0.14, 1.5, RW_YEL_DK);
  b.box(-0.95, 1.7, -1.26, 1.1, 0.5, 0.03, RW_DARK);   // engine grille
  b.cyl(-0.5, 2.6, -0.75, 0.07, 0.7, 0x4a4d52, 6);
  for (const x of [-1.6, -0.3]) b.box(x, 2.55, -1.18, 0.05, 0.6, 0.05, RW_YEL_DK);
  b.box(-0.95, 2.85, -1.18, 1.35, 0.05, 0.05, RW_YEL_DK);   // handrail
  // The cab: its frame, glass on the front and side, a roof.
  b.box(0.35, 2.95, 0.68, 1.5, 1.6, 0.95, RW_DARK);
  b.box(1.105, 2.98, 0.68, 0.03, 1.3, 0.8, RW_GLASS); b.box(0.4, 3.08, 1.16, 1.25, 1.1, 0.03, RW_GLASS);
  b.box(0.35, 3.8, 0.68, 1.6, 0.1, 1.0, RW_YEL);
  // The boom: from the house's front, bent at its knee, a ram either side under it.
  const B0 = [0.95, 1.95], BK = [3.0, 4.35], B1 = [4.65, 3.95];
  bar(b, B0[0], B0[1], BK[0], BK[1], -0.2, 0.62, 0.55, RW_YEL); bar(b, BK[0], BK[1], B1[0], B1[1], -0.2, 0.55, 0.5, RW_YEL);
  pin(b, B0[0], B0[1], -0.2, 0.16, 0.7);
  for (const z of [-0.58, 0.18]) ram(b, 1.35, 1.35, 2.35, 3.15, z, 0.11);
  // The arm (the stick), a little past the boom's tip above it, down to the bucket; its ram along
  // the top of the boom.
  const A0 = [4.45, 4.55], A1 = [5.3, 1.5];
  bar(b, A0[0], A0[1], A1[0], A1[1], -0.2, 0.42, 0.4, RW_YEL);
  pin(b, B1[0], B1[1], -0.2, 0.14, 0.6);
  ram(b, 2.4, 4.6, A0[0], A0[1] + 0.05, -0.2, 0.1);
  ram(b, 4.75, 3.6, 5.45, 2.1, -0.2, 0.08);   // the bucket's ram, down the arm's front
  pin(b, A1[0], A1[1], -0.2, 0.12, 0.6);
  // The bucket, its mouth down on the ground: back, floor, sides and teeth.
  const z0 = -0.2, BW = 1.0;
  bar(b, A1[0] - 0.05, A1[1] + 0.05, 5.0, 0.35, z0, 0.1, BW, RW_DARK);
  bar(b, 5.0, 0.35, 5.85, 0.12, z0, 0.1, BW, RW_DARK);
  for (const s of [-1, 1]) b.boxR(5.38, 0.75, z0 + s * (BW / 2 - 0.03), 0.95, 0.85, 0.05, RW_DARK, 0, 0, -0.35);
  for (let k = 0; k < 5; k++) b.cone(5.95, 0.1, z0 - 0.4 + k * 0.2, 0.06, 0.22, RW_STEEL, 4, 0, 0, -Math.PI / 2 - 0.25);
}

const rwModels = new Map<string, BatchModel>();
function rwModel(key: string, build: (b: Batch) => void): BatchModel {
  let m = rwModels.get(key);
  if (!m) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; build(t); BATCH.dry = dry;
    m = t.take(); rwModels.set(key, m);
  }
  return m;
}
// A roller standing at (x, z) on the ground under b's dy, its drum toward `yaw` (as Batch.box's rotY).
export function roadRoller(b: Batch, x: number, z: number, yaw: number) { b.stamp(rwModel("roller", roller), x, 0, z, yaw, 0xffffff, false); }
// A stockpile at (x, z), its length along `yaw`.
export function roadStockpile(b: Batch, x: number, z: number, yaw: number) { b.stamp(rwModel("stockpile", stockpile), x, 0, z, yaw, 0xffffff, false); }
// An excavator at (x, z), its tracks along `yaw` and its upper works turned `slew` further.
export function excavator(b: Batch, x: number, z: number, yaw: number, slew: number) {
  b.stamp(rwModel("crawler", crawler), x, 0, z, yaw, 0xffffff, false);
  b.stamp(rwModel("upper", upperWorks), x, 0, z, yaw + slew, 0xffffff, false);
}
