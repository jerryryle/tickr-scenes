// The truck as the sketch city draws it (truck.ts Truck.sketchLines), built from scratch for line:
// paper bodies with their edges inked, the cab's glass spotted black with glints across it, the
// wheels black tyres on paper hubs. The Ryder logo is the truck's own livery (truck.ts sketchLines). Every model is built
// from its own measurements (truckspec.ts SPECS, TRAILER), so its lamps, doors, ramp and lift gate,
// which the truck keeps, sit on it where they sat on the truck it replaces. Each part is in the
// truck's frame (x forward from the rear axle, y up, z across, the street side at -z); the box's
// street-side wall is a group of its own, for the camera's cutaway.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { InkBatch, skFillMaterial, skInkMaterial } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";

// What truck.ts tells the builder of a model: its cab, chassis and cargo's measurements.
export interface SkTruckSpec {
  cab: "conventional" | "cabover" | "daycab"; wheelR: number; frontAxle: number; rearAxles: number[];
  cabBack: number; cabFront: number; noseFront: number; cabFloor: number; cabTop: number; hoodTop: number; frameTop: number; cabHW: number; doorLen: number;
  cargo: { kind: "box" | "flatbed"; x0: number; x1: number; floor: number; top: number; hw: number } | null;
  reefer?: boolean; fifthWheel?: number; exhaust: "stack" | "pipe";
}
export interface SkBox { x0: number; x1: number; floor: number; top: number; hw: number }

const TKP = SK_PAPER, TKK = SK_INK;
// A paper block from (x0, y0, z0) to (x1, y1, z1), its edges inked.
function tkBlock(f: Batch, k: InkBatch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, over = 0.08) {
  f.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, TKP);
  k.box(x0, y0, z0, x1, y1, z1, over);
}
// A flat pane on a face: across x at z (side) or across z at x (front), solid ink.
function tkPaneSide(f: Batch, x0: number, x1: number, y0: number, y1: number, z: number) { f.box((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, 0.01, TKK); }
function tkPaneFront(f: Batch, x: number, y0: number, y1: number, z0: number, z1: number) { f.box(x, (y0 + y1) / 2, (z0 + z1) / 2, 0.01, y1 - y0, z1 - z0, TKK); }
// A glint across black glass: a short paper stroke, as chalk on it.
function tkGlint(f: Batch, x: number, y: number, z: number, len: number, side: boolean) {
  if (side) f.boxR(x, y, z, len, 0.035, 0.012, TKP, 0, 0, 0.9); else f.boxR(x, y, z, 0.012, 0.035, len, TKP, 0.9, 0, 0);
}
// A ring (or arc from a0 to a1) round (x, y) in the plane z.
function tkArc(k: InkBatch, x: number, y: number, z: number, r: number, a0 = 0, a1 = Math.PI * 2, n = 14) {
  const pts: number[][] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); }
  k.poly(pts);
}
// A cargo box from its measurements: its floor, roof, front and far walls, the rear frame round the
// door, the under-ride guard, bands and posts drawn round its outside (the livery goes over its sides:
// truck.ts sketchLines), the E-track inside. The street-side wall goes in `near`.
export function skCargoBox(f: Batch, k: InkBatch, nf: Batch, nk: InkBatch, c: SkBox, reefer: boolean) {
  const { x0, x1, floor, top, hw } = c, yb = floor - 0.12;
  tkBlock(f, k, x0 + 0.02, yb, -hw + 0.04, x1, floor, hw - 0.04, 0.12);   // (2 cm in from the back: a ramp stowed under it ends there)
  tkBlock(f, k, x0, top - 0.06, -hw, x1, top, hw, 0.15);
  tkBlock(f, k, x1 - 0.06, floor, -hw, x1, top, hw, 0.1);
  tkBlock(f, k, x0, yb, hw - 0.05, x1, top, hw, 0.15);
  tkBlock(nf, nk, x0, yb, -hw, x1, top, -hw + 0.05, 0.15);
  for (const z of [-1, 1]) tkBlock(f, k, x0 - 0.04, yb, z * (hw - 0.12), x0 + 0.06, top, z * hw, 0.05);
  tkBlock(f, k, x0 - 0.04, top - 0.28, -hw, x0 + 0.06, top, hw, 0.05);
  tkBlock(f, k, x0 + 0.05, 0.42, -hw + 0.12, x0 + 0.16, 0.58, hw - 0.12, 0.05);
  for (const z of [-1, 1]) k.seg(x0 + 0.11, 0.58, z * (hw - 0.4), x0 + 0.11, yb - 0.1, z * (hw - 0.4));
  // Outside: a band low and high, posts ticked at the rails; inside, the E-track.
  for (const [side, kk, z] of [[1, k, hw + 0.006], [-1, nk, -hw - 0.006]] as const) {
    for (const y of [yb + 0.22, top - 0.22]) kk.seg(x0 + 0.05, y, z, x1 - 0.05, y, z, 0.05);
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.2) { kk.seg(x, yb, z, x, yb + 0.22, z); kk.seg(x, top - 0.22, z, x, top, z); }
    for (const y of [floor + 0.9, floor + 1.6]) kk.seg(x0 + 0.1, y, z - side * 0.06, x1 - 0.1, y, z - side * 0.06);
  }
  for (let z = -hw + 0.3; z < hw - 0.1; z += 0.3) k.seg(x0 + 0.1, floor + 0.005, z, x1 - 0.1, floor + 0.005, z);
  if (reefer) {
    tkBlock(f, k, x1, top - 0.95, -0.85, x1 + 0.42, top - 0.05, 0.85, 0.05);
    for (let y = top - 0.85; y < top - 0.15; y += 0.12) k.seg(x1 + 0.425, y, -0.7, x1 + 0.425, y, 0.7);
  }
}

// The truck's body, from its spec: the chassis, the cab and its glass, mirrors and steps, the hood
// on a conventional, the box or the flatbed. Fills and ink, and the box's street-side wall apart.
export function buildSketchTruck(s: SkTruckSpec): { body: THREE.Group; near: THREE.Group | null } {
  const f = new Batch(), k = new InkBatch(), nf = new Batch(), nk = new InkBatch(), c = s.cargo;
  const hw = s.cabHW, belt = s.cabFloor + (s.cabTop - s.cabFloor) * 0.5;
  // The chassis: two rails, a fuel tank on the street side, the bumper.
  const xr0 = c ? c.x0 + 0.2 : -1.4, xr1 = s.noseFront - 0.15;
  for (const z of [-0.42, 0.3]) tkBlock(f, k, xr0, s.frameTop - 0.22, z, xr1, s.frameTop, z + 0.12, 0.05);   // (inside the stowed ramp's sides at 0.45)
  { const xt0 = s.frontAxle * 0.45, xt1 = xt0 + 1.0, zt = -(hw - 0.28);
    f.cyl((xt0 + xt1) / 2, 0.68, zt, 0.26, xt1 - xt0, TKP, 12, 0, Math.PI / 2);
    k.seg(xt0, 0.94, zt, xt1, 0.94, zt); k.seg(xt0, 0.42, zt, xt1, 0.42, zt);
    for (const x of [xt0, xt1]) { const pts: number[][] = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([x, 0.68 + Math.sin(a) * 0.26, zt + Math.cos(a) * 0.26]); } k.poly(pts); }
    for (const x of [xt0 + 0.25, xt1 - 0.25]) { const pts: number[][] = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); pts.push([x, 0.68 + Math.sin(a) * 0.27, zt - Math.cos(a) * 0.27]); } k.poly(pts); } }
  tkBlock(f, k, s.noseFront - 0.15, 0.4, -hw, s.noseFront + 0.08, 0.72, hw, 0.06);
  // The cab, and a conventional's hood before it with its grille and round lamps.
  const cabY0 = s.cabFloor - 0.3;
  // (Its street side 2 cm in behind the driver's door, which the truck keeps: their faces in one plane flickered.)
  tkBlock(f, k, s.cabBack, cabY0, -hw + 0.02, s.cabFront, s.cabTop, hw, 0.12);
  if (s.cab !== "cabover") {
    const hz = hw - 0.12, hx1 = s.noseFront - 0.05;
    tkBlock(f, k, s.cabFront, s.frameTop, -hz, hx1, s.hoodTop, hz, 0.1);
    for (let y = s.frameTop + 0.2; y < s.hoodTop - 0.12; y += 0.12) k.seg(hx1 + 0.005, y, -hz + 0.35, hx1 + 0.005, y, hz - 0.35);
    k.poly([[hx1 + 0.006, s.frameTop + 0.15, -hz + 0.3], [hx1 + 0.006, s.hoodTop - 0.08, -hz + 0.3], [hx1 + 0.006, s.hoodTop - 0.08, hz - 0.3], [hx1 + 0.006, s.frameTop + 0.15, hz - 0.3]], true);
    for (const z of [-1, 1]) { const pts: number[][] = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([hx1 + 0.01, s.hoodTop - 0.4 + Math.sin(a) * 0.14, z * (hz - 0.15) + Math.cos(a) * 0.14]); } k.poly(pts); }
    // The fenders' arcs over the front wheels, on the hood's sides.
    for (const z of [-hz - 0.01, hz + 0.01]) tkArc(k, s.frontAxle, s.wheelR, z, s.wheelR + 0.14, 0.1, Math.PI - 0.1, 10);
  } else for (const z of [-hw - 0.01, hw + 0.01]) tkArc(k, s.frontAxle, s.wheelR, z, s.wheelR + 0.14, 0.1, Math.PI - 0.1, 10);
  // The glass: the windscreen across the cab's front, the kerb side's window (the driver's door
  // carries its own), spotted black with glints; the kerb side's door drawn, its handle.
  const wy0 = belt, wy1 = s.cabTop - 0.12, wx = s.cabFront + 0.006;
  tkPaneFront(f, wx, wy0, wy1, -hw + 0.1, hw - 0.1);
  tkGlint(f, wx + 0.005, (wy0 + wy1) / 2 + 0.1, 0.3, 0.45, false); tkGlint(f, wx + 0.005, (wy0 + wy1) / 2 - 0.05, 0.55, 0.3, false);
  const dx1 = s.cabFront - 0.12, dx0 = dx1 - s.doorLen;
  tkPaneSide(f, dx0 + 0.12, dx1 - 0.08, wy0, wy1, hw + 0.006);
  tkGlint(f, (dx0 + dx1) / 2 + 0.1, (wy0 + wy1) / 2, hw + 0.012, 0.35, true);
  k.poly([[dx0, cabY0 + 0.05, hw + 0.008], [dx0, s.cabTop - 0.06, hw + 0.008], [dx1, s.cabTop - 0.06, hw + 0.008], [dx1, cabY0 + 0.05, hw + 0.008]], true);
  k.seg(dx0 + 0.12, belt - 0.15, hw + 0.01, dx0 + 0.32, belt - 0.15, hw + 0.01);
  // Mirrors on their arms, steps under the doors.
  for (const z of [-1, 1]) {
    const mx = s.cabFront - 0.1, my = belt + 0.15;
    k.poly([[mx, my, z * hw], [mx + 0.05, my + 0.1, z * (hw + 0.3)], [mx + 0.05, my + 0.5, z * (hw + 0.32)]]);
    f.box(mx + 0.05, my + 0.45, z * (hw + 0.34), 0.06, 0.38, 0.16, TKK);
    tkBlock(f, k, dx0 + 0.15, cabY0 - 0.35, z * hw - 0.25 * Math.max(0, z), dx0 + 0.65, cabY0 - 0.3, z * hw + 0.25 * Math.max(0, -z), 0.03);
  }
  // The exhaust: a pipe out under the bed, or a tractor's two stacks behind its cab.
  if (s.exhaust === "stack") for (const z of [-1, 1]) {
    const x = s.cabBack - 0.14, zz = z * 1.0;
    f.cyl(x, (s.frameTop + 4.05) / 2, zz, 0.075, 4.05 - s.frameTop, TKP, 8);
    k.seg(x - 0.075, s.frameTop, zz, x - 0.075, 4.05, zz); k.seg(x + 0.075, s.frameTop, zz, x + 0.075, 4.05, zz);
    f.cyl(x, 4.06, zz, 0.085, 0.04, TKK, 8);
  }
  // The cargo.
  if (c?.kind === "box") {
    skCargoBox(f, k, nf, nk, c, !!s.reefer);
    for (const x of s.rearAxles) for (const z of [-c.hw - 0.01, c.hw + 0.01]) tkArc(k, x, s.wheelR, z, s.wheelR + 0.16, 0.1, Math.PI - 0.1, 10);
  } else if (c?.kind === "flatbed") {
    const { x0, x1, floor, hw: bw } = c;
    tkBlock(f, k, x0, floor - 0.15, -bw, x1, floor, bw, 0.12);
    for (let z = -bw + 0.25; z < bw - 0.1; z += 0.25) k.seg(x0 + 0.05, floor + 0.004, z, x1 - 0.15, floor + 0.004, z);
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.8) for (const z of [-bw - 0.005, bw + 0.005]) k.seg(x, floor - 0.15, z, x, floor, z);
    tkBlock(f, k, x1 - 0.12, floor, -bw + 0.05, x1, floor + 1.3, bw - 0.05, 0.06);
    for (let y = floor + 0.25; y < floor + 1.25; y += 0.25) k.seg(x1 - 0.13, y, -bw + 0.1, x1 - 0.13, y, bw - 0.1);
  } else if (s.fifthWheel !== undefined) {
    f.box(s.fifthWheel, s.frameTop + 0.08, 0, 1.1, 0.16, 1.1, TKK);
  }
  const body = new THREE.Group(), near = c?.kind === "box" ? new THREE.Group() : null;
  const add = (g: THREE.Group, fb: Batch, kb: InkBatch) => { const m = fb.build(skFillMaterial()); if (m) g.add(m); const l = kb.build(skInkMaterial()); if (l) g.add(l); };
  add(body, f, k); if (near) add(near, nf, nk);
  return { body, near };
}
// A trailer's box (truckspec.ts TRAILER), in the trailer's frame: the box, its landing gear and skirts.
export function buildSketchTrailer(t: { rear: number; front: number; floor: number; top: number; hw: number; axles: number[]; wheelR: number }): { body: THREE.Group; near: THREE.Group } {
  const f = new Batch(), k = new InkBatch(), nf = new Batch(), nk = new InkBatch();
  skCargoBox(f, k, nf, nk, { x0: t.rear, x1: t.front, floor: t.floor, top: t.top, hw: t.hw }, false);
  for (const z of [-0.6, 0.6]) { k.seg(-2.0, 0.2, z, -2.0, t.floor - 0.1, z); k.seg(-1.85, 0.2, z, -1.85, t.floor - 0.1, z); f.box(-1.93, 0.24, z, 0.3, 0.08, 0.22, TKK); }
  for (const z of [-1, 1]) tkBlock(f, k, -3.4, 0.48, z * (t.hw - 0.05), t.axles[0] + 1, t.floor - 0.12, z * (t.hw - 0.02), 0.06);
  for (const x of t.axles) for (const z of [-t.hw - 0.01, t.hw + 0.01]) tkArc(k, x, t.wheelR, z, t.wheelR + 0.16, 0.1, Math.PI - 0.1, 10);
  const body = new THREE.Group(), near = new THREE.Group();
  for (const [g, fb, kb] of [[body, f, k], [near, nf, nk]] as const) { const m = fb.build(skFillMaterial()); if (m) g.add(m); const l = kb.build(skInkMaterial()); if (l) g.add(l); }
  return { body, near };
}
// The sketch truck's wheel, as truck.ts's unit wheel (radius 1, axis along z, scaled by each
// instance): a black tyre, a paper hub with five spokes and its nut drawn on both faces.
// (Shared by every truck, so marked shared: Truck.dispose leaves it be.)
export function sketchWheelGeometry(material: THREE.Material): THREE.BufferGeometry {
  const w = new Batch();
  w.cyl(0, 0, 0, 1, 0.28, TKK, 16, Math.PI / 2);
  w.cyl(0, 0, 0, 0.58, 0.3, TKP, 12, Math.PI / 2);
  for (const z of [-0.155, 0.155]) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; w.boxR(Math.cos(a) * 0.36, Math.sin(a) * 0.36, z, 0.42, 0.05, 0.01, TKK, 0, 0, a); }
    w.cyl(0, 0, z, 0.12, 0.012, TKK, 8, Math.PI / 2);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; w.boxR(Math.cos(a) * 0.58, Math.sin(a) * 0.58, z, 0.24, 0.035, 0.01, TKK, 0, 0, a + Math.PI / 2); }
  }
  const g = w.build(material)!.geometry; g.userData.shared = true;
  return g;
}
