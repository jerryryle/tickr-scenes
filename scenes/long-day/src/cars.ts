// The car models every car in Long Day is drawn with: ambient traffic (traffic.ts), oncoming cars
// in the country (countryworld.ts), freeway traffic (freeway.ts), and parked cars in parking lots,
// the garage and on and around the ferry. Use these rather than building cars in place.
//
// A car is x forward, its origin on the ground at its middle. The body above the wheel arches is
// lofted through cross-sections along its length (a sloped hood, raked glass, a roof drawn in from
// the sides, rounded ends), flat-shaded; under it a lower body cut away over the wheels, bumpers,
// lamps and plates. Paint is pure white unless given, so a car can be painted later: Batch.stamp
// and an instanced car's material (applyPaintTint) repaint only the pure white, and glass, tyres,
// wheels, lamps and trim keep their own colours.
import * as THREE from "three@0.187.0";
import { Batch, BATCH, keepWarm, markInstances, packGeometry } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { PARKED_SEEN } from "./parkedcull.ts";
import { CAR_SIZE } from "./vehiclekinds.ts";
import type { CarKind } from "./vehiclekinds.ts";

export const GLASS = 0x26313d, TYRE = 0x161616;
const GLASS_TOP = 0x33455a;   // windscreen and rear glass, catching the sky
const TRIM = 0x23262b, CHROME = 0xb8bcc0, PLASTIC = 0x2b2d31, WELL = 0x0e0f11, PLATE = 0xe6e4da;

// Lamps tagged for the night glow (applyLampGlow): aux.z -3 headlamps, -4 tail lamps. Parked cars
// are built with `lit` off: their lamps are just coloured.
let LIT = true;
export function headLamp(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number) {
  if (LIT) b.aux.set(0, 0, -3);
  b.box(x, y, z, w, h, d, 0xfff4d0); b.aux.set(0, 0, -1);
}
export function tailLamp(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number) {
  if (LIT) b.aux.set(0, 0, -4);
  b.box(x, y, z, w, h, d, 0xc01818); b.aux.set(0, 0, -1);
}

export const CAR_KINDS: CarKind[] = ["sedan", "hatch", "wagon", "suv", "pickup", "van"];
export const CAR_PAINTS = [0xb22222, 0x1f4fa0, 0xe8e8e8, 0x222428, 0x7a7f86, 0xd4a017, 0x2e7d4f, 0x8a3fa0, 0xe8e0d0, 0x5a2a1a, 0x3a8ac8, 0xc8ccd0];

// A cross-section of the upper body at `x`: half-widths and heights of the body's side at the
// bottom (wl, at the arch tops), the belt line (wb, yb) and the top edge (wt, yt); the roof (or
// hood, or trunk lid) is drawn in a little from the top edge. `seg` paints the stretch from here
// to the next section: b body, g side glass under the roof, w / r windscreen / rear glass (side
// glass too), p a pillar.
type Section = [x: number, wl: number, wb: number, yb: number, wt: number, yt: number, seg: string];
interface CarSpec {
  len: number; width: number;
  r: number; wheelIn: number; clear: number;   // wheel radius, axle in from each end, the body's bottom
  sections: Section[];
  extra?: (b: Batch, s: CarSpec, paint: number) => void;
}

const F = (L: number) => L / 2;
export const CAR_SPECS: Record<CarKind, CarSpec> = {
  sedan: { ...CAR_SIZE.sedan, r: 0.33, wheelIn: 0.92, clear: 0.27, sections: ((f) => [
    [-f, 0.84, 0.80, 0.86, 0.70, 0.90, "b"], [-f + 0.15, 0.89, 0.88, 0.93, 0.78, 0.98, "b"],
    [-f + 0.85, 0.90, 0.90, 0.95, 0.80, 1.00, "r"], [-f + 1.42, 0.90, 0.90, 0.96, 0.70, 1.42, "g"],
    [-0.12, 0.90, 0.90, 0.96, 0.69, 1.45, "p"], [-0.02, 0.90, 0.90, 0.96, 0.69, 1.45, "g"],
    [0.55, 0.90, 0.90, 0.96, 0.70, 1.42, "w"], [f - 1.12, 0.90, 0.90, 0.95, 0.80, 1.00, "b"],
    [f - 0.15, 0.89, 0.87, 0.88, 0.76, 0.91, "b"], [f, 0.84, 0.80, 0.82, 0.68, 0.84, "b"],
  ] as Section[])(F(4.6)) },
  hatch: { ...CAR_SIZE.hatch, r: 0.32, wheelIn: 0.75, clear: 0.27, sections: ((f) => [
    [-f, 0.83, 0.80, 0.88, 0.70, 0.95, "b"], [-f + 0.08, 0.86, 0.85, 0.94, 0.75, 1.00, "r"],
    [-f + 0.32, 0.875, 0.87, 0.96, 0.69, 1.46, "g"], [-0.32, 0.875, 0.87, 0.96, 0.68, 1.50, "p"],
    [-0.22, 0.875, 0.87, 0.96, 0.68, 1.50, "g"], [0.32, 0.875, 0.87, 0.96, 0.69, 1.47, "w"],
    [f - 0.98, 0.875, 0.87, 0.95, 0.78, 1.00, "b"], [f - 0.14, 0.86, 0.85, 0.88, 0.74, 0.90, "b"],
    [f, 0.82, 0.78, 0.82, 0.66, 0.84, "b"],
  ] as Section[])(F(4.0)) },
  wagon: { ...CAR_SIZE.wagon, r: 0.33, wheelIn: 0.92, clear: 0.27, sections: ((f) => [
    [-f, 0.84, 0.81, 0.88, 0.71, 0.96, "b"], [-f + 0.1, 0.88, 0.87, 0.94, 0.75, 1.02, "r"],
    [-f + 0.38, 0.90, 0.90, 0.96, 0.70, 1.44, "g"], [-0.95, 0.90, 0.90, 0.96, 0.69, 1.46, "p"],
    [-0.85, 0.90, 0.90, 0.96, 0.69, 1.46, "g"], [-0.12, 0.90, 0.90, 0.96, 0.69, 1.47, "p"],
    [-0.02, 0.90, 0.90, 0.96, 0.69, 1.47, "g"], [0.58, 0.90, 0.90, 0.96, 0.70, 1.44, "w"],
    [f - 1.12, 0.90, 0.90, 0.95, 0.80, 1.00, "b"], [f - 0.15, 0.89, 0.87, 0.88, 0.76, 0.91, "b"],
    [f, 0.84, 0.80, 0.82, 0.68, 0.84, "b"],
  ] as Section[])(F(4.7)) },
  suv: { ...CAR_SIZE.suv, r: 0.38, wheelIn: 0.95, clear: 0.32, sections: ((f) => [
    [-f, 0.93, 0.92, 1.00, 0.82, 1.10, "b"], [-f + 0.1, 0.965, 0.96, 1.06, 0.86, 1.16, "r"],
    [-f + 0.3, 0.975, 0.97, 1.08, 0.80, 1.76, "g"], [-0.95, 0.975, 0.97, 1.08, 0.79, 1.79, "p"],
    [-0.83, 0.975, 0.97, 1.08, 0.79, 1.79, "g"], [-0.14, 0.975, 0.97, 1.08, 0.79, 1.80, "p"],
    [-0.02, 0.975, 0.97, 1.08, 0.79, 1.80, "g"], [0.72, 0.975, 0.97, 1.08, 0.80, 1.76, "w"],
    [f - 1.15, 0.975, 0.97, 1.07, 0.88, 1.17, "b"], [f - 0.12, 0.96, 0.95, 1.02, 0.84, 1.09, "b"],
    [f, 0.92, 0.90, 0.98, 0.80, 1.01, "b"],
  ] as Section[])(F(4.8)), extra: (b) => {
    for (const z of [-0.7, 0.7]) b.box(-0.55, 1.84, z, 2.3, 0.06, 0.06, TRIM);   // roof rails
  } },
  pickup: { ...CAR_SIZE.pickup, r: 0.38, wheelIn: 1.05, clear: 0.32, sections: ((f) => [
    [-0.62, 1.0, 1.0, 1.04, 0.84, 1.80, "p"], [-0.50, 1.0, 1.0, 1.04, 0.83, 1.83, "g"],
    [0.10, 1.0, 1.0, 1.04, 0.83, 1.83, "p"], [0.20, 1.0, 1.0, 1.04, 0.83, 1.83, "g"],
    [0.66, 1.0, 1.0, 1.04, 0.84, 1.80, "w"], [f - 1.3, 1.0, 1.0, 1.04, 0.92, 1.13, "b"],
    [f - 0.12, 0.99, 0.98, 1.00, 0.90, 1.05, "b"], [f, 0.95, 0.93, 0.96, 0.84, 0.99, "b"],
  ] as Section[])(F(5.4)), extra: (b, s, P) => {
    const f = s.len / 2, y0 = 2 * s.r + 0.02, top = 1.3, bx0 = -f, bx1 = -0.66;
    b.box(-0.635, 1.48, 0, 0.04, 0.32, 1.3, GLASS);                              // the cab's back window
    for (const z of [-1, 1]) b.box((bx0 + bx1) / 2, (y0 + top) / 2, z * 0.955, bx1 - bx0, top - y0, 0.09, P);   // bed sides
    b.box(bx0 + 0.05, (y0 + top) / 2, 0, 0.1, top - y0, 1.82, P);                  // tailgate
    b.box(bx1 - 0.03, (y0 + top) / 2, 0, 0.06, top - y0, 1.82, P);                 // the bed's front wall
    b.box((bx0 + bx1) / 2, y0 + 0.04, 0, bx1 - bx0 - 0.1, 0.04, 1.82, 0x2a2a2a);  // the bed's floor
    for (const z of [-1, 1]) b.box((bx0 + bx1) / 2, top + 0.015, z * 0.955, bx1 - bx0, 0.03, 0.11, TRIM);   // bed rail caps
    b.box(bx0 - 0.005, top - 0.12, 0, 0.01, 0.06, 0.5, TRIM);                      // tailgate handle
  } },
  van: { ...CAR_SIZE.van, r: 0.36, wheelIn: 0.95, clear: 0.3, sections: ((f) => [
    [-f, 0.99, 0.99, 1.10, 0.95, 2.02, "b"], [-f + 0.08, 1.0, 1.0, 1.10, 0.96, 2.07, "b"],
    [f - 1.55, 1.0, 1.0, 1.10, 0.96, 2.07, "g"], [f - 0.95, 1.0, 1.0, 1.10, 0.94, 1.97, "w"],
    [f - 0.36, 1.0, 1.0, 1.08, 0.92, 1.22, "b"], [f - 0.08, 0.99, 0.98, 1.03, 0.90, 1.11, "b"],
    [f, 0.95, 0.93, 0.98, 0.84, 1.03, "b"],
  ] as Section[])(F(5.6)), extra: (b, s) => {
    const f = s.len / 2;
    for (const z of [-1, 1]) { b.box(f - 1.6, 1.15, z * 1.004, 0.02, 1.7, 0.01, TRIM); b.box(0.3, 1.25, z * 1.004, 0.02, 1.5, 0.01, TRIM); b.box(-0.9, 1.9, z * 1.004, 2.2, 0.02, 0.01, TRIM); }
    b.box(-f - 0.004, 1.3, 0, 0.01, 1.4, 0.02, TRIM);                              // the rear doors' split
    for (const z of [-0.45, 0.45]) b.box(-f - 0.004, 1.65, z, 0.01, 0.5, 0.7, GLASS);   // rear door windows
  } },
};

// The upper body, lofted through `sec`, from the arch tops (y0) up, with end caps.
function loft(b: Batch, sec: Section[], y0: number, paint: number) {
  const ring = (s: Section): [number, number][] => {
    const [, wl, wb, yb, wt, yt] = s, wr = Math.max(0.05, wt - (yt - yb > 0.2 ? 0.07 : 0.14)), yr = yt + (yt - yb > 0.2 ? 0.015 : 0.03);
    return [[wl, y0], [wb, yb], [wt, yt], [wr, yr], [-wr, yr], [-wt, yt], [-wb, yb], [-wl, y0]];
  };
  const axisY = y0 + 0.15;
  for (let i = 0; i + 1 < sec.length; i++) {
    const a = ring(sec[i]), c = ring(sec[i + 1]), xa = sec[i][0], xc = sec[i + 1][0], seg = sec[i][6];
    for (let k = 0; k + 1 < a.length; k++) {
      // bands: 0 / 6 lower sides, 1 / 5 upper sides, 2 / 4 roof edges, 3 the top
      const band = Math.min(k, 6 - k);
      const color = band === 0 || band === 2 ? paint
        : band === 1 ? (seg === "g" || seg === "w" || seg === "r" ? GLASS : paint)
        : (seg === "w" || seg === "r" ? GLASS_TOP : paint);
      const p = a[k], q = a[k + 1], u = c[k], v = c[k + 1];
      const mz = (p[0] + q[0] + u[0] + v[0]) / 4, my = (p[1] + q[1] + u[1] + v[1]) / 4;
      const face: [number, number, number] = band === 3 ? [0, 1, 0] : [0, my - axisY, mz];
      b.tri(xa, p[1], p[0], xa, q[1], q[0], xc, v[1], v[0], color, face);
      b.tri(xa, p[1], p[0], xc, v[1], v[0], xc, u[1], u[0], color, face);
    }
  }
  // End caps: fans from the middle of each end's section.
  for (const [s, dir] of [[sec[0], -1], [sec[sec.length - 1], 1]] as const) {
    const r = ring(s), x = s[0], cy = (y0 + s[5]) / 2;
    for (let k = 0; k < r.length; k++) {
      const p = r[k], q = r[(k + 1) % r.length];
      b.tri(x, cy, 0, x, p[1], p[0], x, q[1], q[0], paint, [dir, 0, 0]);
    }
  }
}

// The lower body under the loft: cut away over open arches with the tyres in them, bumpers,
// grille, lamps and plates.
function lower(b: Batch, s: CarSpec, paint: number) {
  const L = s.len, W = s.width, f = L / 2, r = s.r, y0 = 2 * r + 0.02, yr = s.clear;
  const wf = f - s.wheelIn, wr = -f + s.wheelIn, arch = r + 0.07, hw = W / 2;
  const first = s.sections[0];
  const xr = first[0];   // where the loft starts (a pickup's at the cab)
  const piece = (x0: number, x1: number, w: number) => b.box((x0 + x1) / 2, (yr + y0) / 2, 0, x1 - x0, y0 - yr, w, paint);
  piece(wf + arch, f - 0.15, W); piece(f - 0.15, f, W - 0.12);
  piece(wr + arch, wf - arch, W);
  piece(-f + 0.15, wr - arch, W); piece(-f, -f + 0.15, W - 0.12);
  for (const x of [wf, wr]) for (const z of [-1, 1]) {
    b.box(x, y0 - 0.12, z * (hw - 0.25), arch * 2, 0.26, 0.4, WELL);                     // the well, in shadow
    b.cyl(x, r, z * (hw - 0.14), r, 0.2, TYRE, LITE ? 8 : 12, Math.PI / 2);   // (The tyre stands just proud of the well: shared planes flicker.)
    b.cyl(x, r, z * (hw - 0.045), r * 0.58, 0.02, CHROME, LITE ? 6 : 10, Math.PI / 2);   // (This is the wheel.)
    if (!LITE) b.cyl(x, r, z * (hw - 0.04), r * 0.2, 0.02, TRIM, 6, Math.PI / 2);        // (This is the hub cap.)
  }
  for (const z of [-1, 1]) b.box(0, yr + 0.055, z * (hw + 0.004), wf - wr - 2 * arch, 0.09, 0.01, PLASTIC);   // sills
  // (Sills and bumpers stop short of the body's underside: shared planes flicker.)
  // Front: bumper and air dam, grille between the headlamps, plate.
  b.box(f - 0.03, yr + 0.1, 0, 0.1, 0.16, W - 0.16, PLASTIC);
  b.box(f + 0.004, y0 - 0.07, 0, 0.01, 0.14, W * 0.4, TRIM);
  b.box(f + 0.006, yr + 0.3, 0, 0.01, 0.11, 0.42, PLATE);
  for (const z of [-1, 1]) headLamp(b, f + 0.006, y0 - 0.02, z * (hw - 0.27), 0.02, 0.13, 0.36);
  // Rear: bumper, plate, tail lamps wrapping round the corners.
  b.box(-f + 0.03, yr + 0.08, 0, 0.1, 0.12, W - 0.16, PLASTIC);
  b.box(-f - 0.006, yr + 0.3, 0, 0.01, 0.11, 0.42, PLATE);
  const ty = Math.min(xr > -f + 0.5 ? y0 + 0.2 : first[3] - 0.05, y0 + 0.25);
  for (const z of [-1, 1]) {
    tailLamp(b, -f - 0.006, ty, z * (hw - 0.22), 0.02, 0.15, 0.34);
    tailLamp(b, -f + 0.1, ty, z * (hw - 0.065), 0.12, 0.15, 0.02);
  }
  // Mirrors at the foot of the windscreen, and door shut lines.
  const ws = s.sections.find((q) => q[6] === "w")!;
  for (const z of [-1, 1]) {
    b.box(ws[0] + 0.12, ws[3] + 0.09, z * (ws[2] + 0.07), 0.12, 0.11, 0.14, paint);
    if (LITE) continue;   // (A parked car leaves out its door shut lines.)
    b.box(ws[0] + 0.04, (yr + 0.1 + ws[3]) / 2, z * (hw + 0.004), 0.02, ws[3] - yr - 0.12, 0.01, TRIM);
    for (const p of s.sections) if (p[6] === "p" && p !== first) b.box(p[0] + 0.05, (yr + 0.1 + p[3]) / 2, z * (hw + 0.004), 0.02, p[3] - yr - 0.12, 0.01, TRIM);
  }
}

// Has instanceColor repaint only the pure-white vertices of `mat`'s instanced meshes, as
// Batch.stamp does, and leave every other vertex its own colour. (Three.js multiplies every
// vertex by instanceColor, which paints a car's wheels, plates and lamps too.)
export function applyPaintTint(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <color_vertex>", `#include <color_vertex>
#if defined( USE_INSTANCING_COLOR ) && defined( USE_COLOR )
  if (any(lessThan(color.rgb, vec3(0.999)))) vColor.rgb = color.rgb;
#endif`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|painttint-v1";
}

// carModel builds one car of `kind` at the origin into `b`. With `lit`, its lamps are tagged for the
// night glow. With `lite`, it is built with fewer triangles for a parked car (LITE: plainer wheels,
// no hub caps or door shut lines).
let LITE = false;
export function carModel(b: Batch, kind: CarKind, paint = 0xffffff, lit = true, lite = false) {
  const s = CAR_SPECS[kind];
  LIT = lit; LITE = lite;
  lower(b, s, paint);
  loft(b, s.sections, 2 * s.r + 0.02, paint);
  s.extra?.(b, s, paint);
  LIT = true; LITE = false;
}

// A car's geometry for an InstancedMesh, painted white for instanceColor (applyPaintTint).
export function carGeometry(kind: CarKind, material: THREE.Material): THREE.BufferGeometry {
  const b = new Batch(); carModel(b, kind);
  return b.build(material)!.geometry;
}

// A parked car's model: lamps unlit, built light, and without the sixth of its triangles that cannot
// be seen from anywhere (parkedcull.ts).
export function parkedModel(kind: CarKind, all = false): BatchModel {
  const t = new Batch(); carModel(t, kind, 0xffffff, false, true);
  return t.take(all ? undefined : (i) => ((parseInt(PARKED_SEEN[kind][1][i >> 2], 16) >> (i & 3)) & 1) === 1);
}
// parkedCar bakes a parked car into a static batch: `x, y, z` the middle of it on the ground,
// `yaw` its heading (its nose along +x turned by yaw, as Batch.box's rotY).
const parkedModels = new Map<CarKind, BatchModel>();
export function parkedCar(b: Batch, kind: CarKind, x: number, y: number, z: number, yaw: number, paint: number) {
  let m = parkedModels.get(kind);
  if (!m) {
    // (Built for real even in a dry run: a probe build can be the first to ask, and the model is kept.)
    const dry = BATCH.dry;
    BATCH.dry = false; m = parkedModel(kind); BATCH.dry = dry;
    parkedModels.set(kind, m);
  }
  b.stamp(m, x, y, z, yaw, paint, false);
}

// A kind and a paint for a parked or passing car from a hash in [0, 1): mostly sedans and
// hatchbacks, then wagons and SUVs, a few pickups and vans. `big` false leaves out the long
// ones (pickups and vans), for bays sized for cars.
export function carKindAt(h: number, big = true): CarKind {
  const w: [CarKind, number][] = [["sedan", 5], ["hatch", 4], ["wagon", 2], ["suv", 3], ["pickup", big ? 1.5 : 0], ["van", big ? 1 : 0]];
  let t = h * w.reduce((a, [, x]) => a + x, 0);
  for (const [k, x] of w) { if (t < x) return k; t -= x; }
  return "sedan";
}
export const carPaintAt = (h: number) => CAR_PAINTS[Math.min(CAR_PAINTS.length - 1, Math.floor(h * CAR_PAINTS.length))];

// Cars drawn as InstancedMeshes, one per kind: begin() each frame, add() each car, end().
export class CarFleet {
  private meshes = new Map<CarKind, THREE.InstancedMesh>();
  private col = new THREE.Color();
  constructor(parent: THREE.Object3D, material: THREE.Material, cap: number, kinds: CarKind[] = CAR_KINDS) {
    for (const k of kinds) {
      const m = new THREE.InstancedMesh(packGeometry(carGeometry(k, material)), material, cap);
      m.count = 0; m.frustumCulled = false;
      for (let i = 0; i < cap; i++) m.setColorAt(i, this.col.set(0xffffff));
      parent.add(m); this.meshes.set(k, m);
    }
  }
  begin() { for (const m of this.meshes.values()) m.count = 0; }
  // Its material and instanced layout kept warm under `parent` (geom.ts keepWarm): every kind
  // shares them, so one speck does for all.
  keepWarm(parent: THREE.Object3D) { const m = this.meshes.values().next().value!; keepWarm(parent, m.geometry, m.material as THREE.Material, true); }
  add(kind: CarKind, matrix: THREE.Matrix4, paint: number) {
    const m = this.meshes.get(kind) ?? this.meshes.values().next().value!;
    if (m.count >= m.instanceMatrix.count) return;
    m.setMatrixAt(m.count, matrix); m.setColorAt(m.count, this.col.set(paint)); m.count++;
  }
  end() {
    for (const m of this.meshes.values()) markInstances(m);
  }
}

// The ice cream truck (traffic.ts), 5.8 x 2.1 m: a step van lofted like the cars. A tall box behind
// a lower cab with a raked windscreen; a cream band with icing drips along the top of the box; on
// the kerb side (+z) a serving window with a counter, a striped awning and a menu board; a painted
// cone on the street side; amber lamps and a caution plate at the back; on the roof a speaker and
// a giant cone.
const ICE_CREAM: CarSpec = { len: 5.8, width: 2.1, r: 0.38, wheelIn: 1.0, clear: 0.32, sections: ((f) => [
  [-f, 1.0, 1.0, 1.45, 1.0, 2.5, "b"], [-f + 0.08, 1.05, 1.05, 1.45, 1.05, 2.56, "b"],
  [0.62, 1.05, 1.05, 1.45, 1.05, 2.56, "b"], [0.72, 1.05, 1.05, 1.45, 0.98, 2.36, "p"],
  [0.84, 1.05, 1.05, 1.45, 0.98, 2.36, "g"], [1.55, 1.05, 1.05, 1.45, 0.97, 2.32, "w"],
  [2.15, 1.05, 1.04, 1.25, 0.99, 1.34, "b"], [f - 0.12, 1.03, 1.0, 1.17, 0.95, 1.24, "b"],
  [f, 0.98, 0.94, 1.1, 0.88, 1.15, "b"],
] as Section[])(F(5.8)) };
export function iceCreamTruck(b: Batch, paint = 0xf490b8) {
  const s = ICE_CREAM, f = s.len / 2, BX0 = -f + 0.08, BX1 = 0.62, Z = 1.058;   // the box's straight sides; decals 8 mm proud of them
  const CREAM = 0xfff4e0, MINT = 0x8fe0c4, CONE = 0xd99a4e, CHOC = 0x6a3a1e, STEEL = 0xc8ccd0;
  lower(b, s, paint);
  loft(b, s.sections, 2 * s.r + 0.02, paint);
  for (const k of [-1, 1]) {
    // Icing along the top of the box, dripping.
    b.box((BX0 + BX1) / 2, 2.4, k * Z, BX1 - BX0, 0.3, 0.012, CREAM);
    for (let x = BX0 + 0.14, i = 0; x < BX1 - 0.1; x += 0.27, i++) { const h = [0.12, 0.26, 0.08, 0.2, 0.32, 0.1, 0.18][i % 7]; b.box(x, 2.25 - h / 2, k * Z, 0.13, h, 0.012, CREAM); }
    b.box(0, 1.0, k * Z, s.len - 0.7, 0.08, 0.012, CREAM);            // a stripe along the body
  }
  // Kerb side: the serving window (a sliding pane, the shop lit behind), counter, awning and its valance.
  const wx0 = -1.75, wx1 = 0.15, wm = (wx0 + wx1) / 2, ww = wx1 - wx0;
  b.box(wm, 1.73, Z, ww + 0.1, 0.84, 0.012, TRIM);
  b.box(wm + ww / 4, 1.73, Z + 0.005, ww / 2 - 0.04, 0.74, 0.012, 0xffe7b0);
  b.box(wm - ww / 4, 1.73, Z + 0.005, ww / 2 - 0.04, 0.74, 0.012, 0x7fb8cc);
  b.box(wm, 1.3, Z + 0.11, ww + 0.1, 0.05, 0.22, STEEL);
  const tilt = 0.35, aw = 0.56, n = 9, sw = (ww + 0.2) / n;
  for (let i = 0; i < n; i++) {
    const x = wx0 - 0.1 + sw * (i + 0.5), c = i % 2 ? CREAM : MINT;
    b.boxR(x, 2.25 - aw / 2 * Math.sin(tilt), Z + aw / 2 * Math.cos(tilt), sw, 0.04, aw, c, tilt, 0, 0);
    b.box(x, 2.25 - aw * Math.sin(tilt) - 0.06, Z + aw * Math.cos(tilt), sw, 0.12, 0.02, c);
  }
  // Menu board behind the window: scoops in rows.
  b.box(-2.3, 1.7, Z, 0.7, 0.72, 0.012, CREAM);
  [0xf27aa8, CHOC, MINT, 0xf2d24a, 0xd94c86, CREAM - 0x101010].forEach((c, i) => b.box(-2.48 + (i % 2) * 0.36, 1.9 - Math.floor(i / 2) * 0.22, Z + 0.006, 0.12, 0.12, 0.012, c));
  // Street side: a painted cone, two scoops and a cherry (over the icing's drips).
  const cx = -1.0, dz = -Z - 0.002;
  b.tri(cx - 0.24, 1.56, dz, cx + 0.24, 1.56, dz, cx, 1.06, dz, CONE, [0, 0, -1]);
  // (The top scoop 4 mm out from the bottom one, which it overlaps: shared planes flicker.)
  for (const [y, c, o] of [[1.66, MINT, 0], [1.95, CHOC, 0.004]] as [number, number, number][]) { b.box(cx, y, dz - 0.002 - o, 0.52, 0.28, 0.012, c); b.box(cx, y, dz - 0.004 - o, 0.38, 0.4, 0.012, c); }
  b.box(cx, 2.2, dz - 0.01, 0.1, 0.1, 0.012, 0xd0202a);
  // Back: window, caution plate, amber lamps up at the corners.
  b.box(-f - 0.006, 2.08, 0, 0.012, 0.42, 0.9, GLASS);
  b.box(-f - 0.006, 1.6, 0, 0.012, 0.3, 1.3, 0x222222); b.box(-f - 0.012, 1.6, 0, 0.012, 0.24, 1.24, 0xf2c200);
  for (const z of [-0.78, 0.78]) b.box(-f - 0.01, 2.4, z, 0.04, 0.12, 0.18, 0xffa020);
  // Front: a chrome grille over the slot between the headlamps.
  b.box(f + 0.004, 0.95, 0, 0.012, 0.24, 0.86, CHROME); b.box(f + 0.008, 0.95, 0, 0.012, 0.16, 0.78, TRIM);
  // Roof: a speaker horn at the front, the giant cone (point down on a stand) with its scoop and cherry.
  const ry = 2.575;
  b.box(0.3, ry + 0.06, 0, 0.16, 0.12, 0.16, STEEL); b.cyl(0.4, ry + 0.18, 0, 0.05, 0.2, STEEL, 6, 0, -Math.PI / 2); b.cyl(0.52, ry + 0.18, 0, 0.13, 0.06, STEEL, 8, 0, -Math.PI / 2);
  b.cyl(-1.0, ry + 0.08, 0, 0.12, 0.16, STEEL, 8);
  b.cone(-1.0, ry + 0.6, 0, 0.4, 0.9, CONE, 8, Math.PI);
  b.ico(-1.0, ry + 1.15, 0, 0.44, CREAM, 0.85); b.ico(-1.0, ry + 1.57, 0, 0.1, 0xd0202a);
}

// ---- the bus and the cable car (traffic.ts), x forward, origin on the ground at the middle ---------
// Bodies are painted white so instanceColor tints them; glass, tyres and trim stay dark.
function wheels(b: Batch, L: number, W: number, r = 0.33, front = 0.32, rear = 0.32) {
  // Set 5 cm inside the body's sides: flush, the tyre's face and the body fought over the same
  // pixels where they overlap and shimmered.
  for (const x of [L / 2 - L * front * 0.5 - 0.35, -L / 2 + L * rear * 0.5 + 0.35]) for (const z of [-W / 2 + 0.17, W / 2 - 0.17])
    b.cyl(x, r, z, r, 0.24, TYRE, 10, Math.PI / 2);
}
function lamps(b: Batch, L: number, W: number, y: number) {
  for (const z of [-W / 2 + 0.25, W / 2 - 0.25]) { headLamp(b, L / 2 + 0.01, y, z, 0.04, 0.14, 0.3); tailLamp(b, -L / 2 - 0.01, y, z, 0.04, 0.14, 0.3); }
}
// (Cars, pickups and vans are cars.ts's models.)
// City bus, 11.5 m low-floor: a two-tone body, a band of side windows split by pillars, the
// doors on the kerb side (+z), a big windscreen under a lit destination sign, roof pods.
export function busBody(b: Batch) {
  const L = 11.5, W = 2.5, H = 3.05, F = L / 2, R = -L / 2;
  const BODY = 0xf2f2ee, BLUE = 0x1f5fa8, SKIRT = 0x2a2d33, PILLAR = 0x1c2128;
  b.box(0, 0.62, 0, L, 0.7, W, SKIRT);                                     // skirt with the wheel wells
  b.box(0, 1.25, 0, L, 0.55, W, BLUE);                                     // livery band (up to the body's foot, not into it: shared planes flicker)
  b.box(-0.2, 2.25, 0, L - 0.4, 1.45, W, BODY);                            // upper body
  b.box(0.15, 2.18, 0, L - 2.0, 1.0, W + 0.02, GLASS);                     // side windows
  for (let x = R + 1.6; x < F - 1.2; x += 1.45) b.box(x, 2.18, 0, 0.14, 1.02, W + 0.04, PILLAR);
  b.box(0, 2.95, 0, L - 0.5, 0.18, W - 0.1, BODY);                         // roof, rounded in by a step
  b.box(-1.0, 3.18, 0, 3.4, 0.3, 1.8, 0xd8dad6); b.box(R + 1.4, 3.15, 0, 1.6, 0.25, 1.6, 0xd8dad6);   // AC and battery pods
  // Front: windscreen, destination sign, bumper, lamps.
  b.box(F - 0.055, 1.95, 0, 0.12, 1.45, W - 0.18, GLASS);   // (5 mm proud of the livery band: shared planes flicker)
  b.box(F - 0.04, 2.83, 0, 0.1, 0.28, W - 0.5, 0x101010); b.box(F + 0.005, 2.83, 0, 0.02, 0.16, W - 0.8, 0xffb000);
  b.box(F - 0.05, 0.5, 0, 0.14, 0.32, W + 0.02, 0x1a1a1a);   // bumper (wrapping a cm round the skirt's sides: shared planes flicker)
  for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) headLamp(b, F + 0.01, 0.95, z, 0.04, 0.16, 0.34);
  // Rear: engine grille, tail lamps.
  b.box(R + 0.03, 1.3, 0, 0.08, 0.5, W - 0.5, 0x3a3d42);
  for (const z of [-W / 2 + 0.25, W / 2 - 0.25]) tailLamp(b, R - 0.01, 1.0, z, 0.04, 0.4, 0.22);
  // Doors on the kerb side: glass leaves in dark frames.
  for (const x of [F - 1.1, -0.6]) { b.box(x, 1.6, W / 2 + 0.02, 1.2, 2.2, 0.04, PILLAR); b.box(x, 1.65, W / 2 + 0.04, 0.5, 1.95, 0.02, GLASS); b.box(x + 0.27, 1.65, W / 2 + 0.04, 0.04, 1.95, 0.03, PILLAR); b.box(x - 0.27, 1.65, W / 2 + 0.04, 0.5, 1.95, 0.02, GLASS); }
  // Wheels, set into the wells.
  for (const x of [F - 2.4, R + 2.7]) for (const z of [-W / 2 + 0.2, W / 2 - 0.2]) { b.box(x, 0.62, z * 1.02, 1.25, 0.72, 0.1, 0x111214); b.cyl(x, 0.5, z, 0.5, 0.32, TYRE, 12, Math.PI / 2); b.cyl(x, 0.5, z * 1.03, 0.28, 0.32, 0x8d9296, 8, Math.PI / 2); }
}
// San Francisco style cable car: maroon below with gold lines, a cream closed saloon with a grid
// of small windows in the middle, open bench sections at both ends with brass poles, and a long
// roof with a raised clerestory.
export function cableCarBody(b: Batch) {
  const L = 8.4, W = 2.4, F = L / 2, MAROON = 0x7a1e22, CREAM = 0xf0e3c4, GOLD = 0xd4af37, WOOD = 0x8a5a34, BRASS = 0xc9a24a;
  b.box(0, 0.45, 0, L - 1.0, 0.3, 1.6, 0x1c1c1c);                          // trucks under the floor
  b.box(0, 0.7, 0, L, 0.2, W, 0x5a3a24);                                   // floor
  b.box(0, 1.05, 0, L, 0.5, W, MAROON);                                    // lower body
  for (const y of [0.85, 1.25]) b.box(0, y, 0, L + 0.02, 0.05, W + 0.02, GOLD);
  // The saloon: cream walls and small windows.
  const S = 4.2;
  b.box(0, 1.95, 0, S, 1.3, W - 0.1, CREAM);
  for (let i = 0; i < 6; i++) b.box(-S / 2 + 0.38 + i * 0.69, 2.0, 0, 0.5, 0.75, W - 0.06, GLASS);
  for (const k of [-1, 1]) b.box(k * (S / 2 + 0.02), 2.0, 0, 0.04, 0.8, 1.1, GLASS);       // end windows
  // Open ends: outward-facing benches along each side and brass grab poles.
  for (const k of [-1, 1]) {
    const x0 = k * (S / 2 + (F - S / 2) / 2);
    for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) { b.box(x0, 1.45, z, F - S / 2 - 0.3, 0.1, 0.45, WOOD); b.box(x0, 1.7, z * 0.75, F - S / 2 - 0.3, 0.45, 0.06, WOOD); }
    for (const z of [-W / 2 + 0.05, W / 2 - 0.05]) for (const dx of [0.2, F - S / 2 - 0.15]) b.box(k * (S / 2 + dx), 2.05, z, 0.05, 1.5, 0.05, BRASS);
    b.box(k * (F - 0.1), 1.9, 0, 0.2, 1.2, 0.9, MAROON);                 // end dash with the headlamp
    headLamp(b, k * (F + 0.01), 2.1, 0, 0.03, 0.22, 0.22);
  }
  // Roof: full length, then the clerestory with its little windows, number boards at the ends.
  b.box(0, 2.82, 0, L + 0.2, 0.12, W + 0.25, MAROON);
  b.box(0, 2.98, 0, L - 1.2, 0.22, W * 0.55, CREAM);
  for (let i = 0; i < 8; i++) b.box(-L / 2 + 1.0 + i * 0.88, 2.98, 0, 0.45, 0.12, W * 0.56, GLASS);
  b.box(0, 3.12, 0, L - 1.0, 0.06, W * 0.6, MAROON);
  for (const k of [-1, 1]) b.box(k * (F - 0.2), 3.1, 0, 0.06, 0.3, 0.8, 0x101010);
  for (const x of [-L / 2 + 1.3, L / 2 - 1.3]) for (const z of [-0.65, 0.65]) b.cyl(x, 0.32, z, 0.32, 0.16, TYRE, 10, Math.PI / 2);
}
