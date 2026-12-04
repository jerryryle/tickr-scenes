// The sketch city's own vehicles (README.md, "Source"), drawn for line. Each is
// a rig as the storybook's and the Victorian city's are (storyvehicles.ts): rigid parts built once (x
// forward, y up, the rig's origin on the ground at its middle) and posed from how far it has come,
// how fast it goes and the time. Traffic draws each part of every one of a kind as one instanced
// mesh, so a rig's ink can't be a line batch: its lines are thin strokes of ink in its fills, and the
// pass draws its outline (sketch.ts). Its fills are paper and ink only, and the movers' material
// draws them flat in the sketch city (applySketchTone).
//   sedan:     a rounded little saloon, its windows framed and glinting.
//   van:       a delivery van, its trade lettered along its side.
//   newsvan:   the Gazette's van, a bundle of papers on its roof rack.
//   tanker:    the ink works' tanker, a drop of ink drawn on its tank.
//   rolls:     a lorry carrying paper rolls on its bed.
//   motorbike: a rider crouched over the tank of a motorcycle.
//   scooter:   a rider sitting up on a scooter.
//   bicycle:   a delivery bicycle with its basket, its rider pedalling.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { headLamp, tailLamp } from "../cars.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";
import type { VicRig } from "../city-victorian/victorian-vehicles.ts";

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
let skRigsMade: VicRig[] | null = null;
export function skRigs(): VicRig[] { return skRigsMade ??= makeSkRigs(); }

function makeSkRigs(): VicRig[] {
  type P3 = readonly [number, number, number];
  type Build = (b: Batch) => void;
  const TAU = Math.PI * 2, P = SK_PAPER, K = SK_INK, W = 0.035;
  // A stroke of ink from p to q, `w` thick.
  function stroke(b: Batch, p: P3, q: P3, w = W) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], len = Math.hypot(dx, dy, dz);
    b.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, len + w, w, w, K, 0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)));
  }
  // A line through the points, on the side at z.
  const line = (b: Batch, pts: [number, number][], z: number, w = W) => { for (let i = 0; i + 1 < pts.length; i++) stroke(b, [pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], w); };
  // A paper box from (x0, y0, z0) to (x1, y1, z1), each side's outline inked on both its long sides.
  function box(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    b.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, P);
    for (const z of [z0 - 0.01, z1 + 0.01]) line(b, [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], z);
    for (const [x, y] of [[x0, y1], [x1, y1]] as const) stroke(b, [x, y + 0.01, z0], [x, y + 0.01, z1]);
  }
  // A window on the side at z: its frame, a glint across it.
  const win = (b: Batch, pts: [number, number][], z: number) => { line(b, [...pts, pts[0]], z, 0.03); const [a, c] = [pts[0], pts[2]]; stroke(b, [a[0] + (c[0] - a[0]) * 0.55, a[1] + (c[1] - a[1]) * 0.75, z], [a[0] + (c[0] - a[0]) * 0.75, a[1] + (c[1] - a[1]) * 0.35, z], 0.025); };
  // Squiggled lettering along the side at z from x0, `len` long, `h` tall.
  function letters(b: Batch, x0: number, y: number, z: number, len: number, h: number) {
    let x = x0, k = 0;
    const pts: [number, number][] = [[x, y]];
    while (x < x0 + len) { const tall = (k * 7) % 5 === 1 ? 1 : 0.55, w = 0.1 + ((k * 3) % 4) * 0.025; pts.push([x + w * 0.4, y + tall * h], [x + w, y + 0.08 * h]); x += w; k++; if (k % 6 === 5) { line(b, pts.splice(0), z, 0.025); x += 0.2; pts.push([x, y]); } }
    if (pts.length > 1) line(b, pts, z, 0.025);
  }
  // A wheel about the z axis, `r` across, `w` wide: a black tyre, a paper hub with spokes drawn
  // round it (they turn with it).
  const wheel = (r: number, w: number, spokes = 3): Build => (b) => {
    b.cyl(0, 0, 0, r, w, K, 14, Math.PI / 2);
    b.cyl(0, 0, 0, r * 0.55, w + 0.02, P, 10, Math.PI / 2);
    for (const z of [-w / 2 - 0.02, w / 2 + 0.02]) for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; stroke(b, [Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, z], [Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, z], 0.03); }
  };
  // A pair of wheels `track` apart on one axle.
  const pair = (r: number, w: number, track: number): Build => (b) => { for (const s of [-1, 1]) { const m = b.mark(); wheel(r, w)(b); b.transformFrom(m, { ox: 0, oz: s * track / 2, rot: 0 }); } };
  // A bicycle wheel: an inked rim and its spokes.
  const thin = (r: number): Build => (b) => {
    for (let i = 0; i < 16; i++) { const a0 = i / 16 * TAU, a1 = (i + 1) / 16 * TAU; stroke(b, [Math.cos(a0) * r, Math.sin(a0) * r, 0], [Math.cos(a1) * r, Math.sin(a1) * r, 0], 0.04); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; stroke(b, [Math.cos(a) * r, Math.sin(a) * r, 0], [-Math.cos(a) * r, -Math.sin(a) * r, 0], 0.012); }
  };
  // A rider, sitting with hips at (x, y), leaning `lean` forward: a paper coat outlined, a head, a
  // flat cap, arms to the bars at (hx, hy); legs are the rig's own parts where they pedal.
  function rider(b: Batch, x: number, y: number, lean: number, hx: number, hy: number, legs = true) {
    const sx = x + Math.sin(lean) * 0.55, sy = y + Math.cos(lean) * 0.55;
    b.boxR((x + sx) / 2, (y + sy) / 2, 0, 0.28, 0.6, 0.36, P, 0, 0, -lean);
    for (const z of [-0.19, 0.19]) { stroke(b, [x - 0.12, y, z], [sx - 0.12, sy, z]); stroke(b, [x + 0.12, y, z], [sx + 0.12, sy, z]); }
    b.ico(sx + 0.04, sy + 0.18, 0, 0.11, P, 1.1); b.cyl(sx + 0.03, sy + 0.27, 0, 0.12, 0.05, K, 8); b.box(sx + 0.14, sy + 0.25, 0, 0.12, 0.02, 0.18, K);
    for (const z of [-0.2, 0.2]) { stroke(b, [sx, sy - 0.05, z], [(sx + hx) / 2, (sy + hy) / 2 - 0.1, z], 0.08); stroke(b, [(sx + hx) / 2, (sy + hy) / 2 - 0.1, z], [hx, hy, z], 0.07); }
    if (legs) for (const z of [-0.12, 0.12]) { stroke(b, [x, y, z], [x + 0.42, y - 0.08, z], 0.11); stroke(b, [x + 0.42, y - 0.08, z], [x + 0.38, y - 0.5, z], 0.09); b.box(x + 0.44, y - 0.53, z, 0.2, 0.06, 0.1, K); }
  }
  const qq = new THREE.Quaternion(), ee = new THREE.Euler(), vv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const at = (out: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => out.compose(vv.set(x, y, z), qq.setFromEuler(ee.set(rx, ry, rz)), one);
  const bob = (st: { t: number; seed: number; v: number }, k = 0.012) => k * Math.min(1, st.v / 3) * Math.sin(st.t * 9 + st.seed);

  // A four-wheeled vehicle's pose: its body (part 0) riding a little, its axles (parts 1 and 2) rolling.
  const fourWheel = (xF: number, xR: number, r: number) => (st: { odo: number; v: number; t: number; seed: number }, out: THREE.Matrix4[]) => {
    at(out[0], 0, bob(st), 0); at(out[1], xF, r, 0, 0, 0, -st.odo / r); at(out[2], xR, r, 0, 0, 0, -st.odo / r);
  };

  // ---- the sedan ---------------------------------------------------------------------------------
  const sedan: VicRig = {
    id: "skSedan", len: 4.2, width: 1.7, vmax: 11, cap: 12, colors: [P],
    parts: [(b) => {
      box(b, -2.05, 0.35, -0.82, 2.05, 0.95, 0.82);
      // (The cabin: a rounded roof over framed windows, its front and back sloped.)
      b.box(-0.2, 1.25, 0, 2.0, 0.6, 1.5, P);
      for (const z of [-0.76, 0.76]) { line(b, [[-1.4, 0.95], [-1.15, 1.55], [0.85, 1.55], [1.2, 0.95]], z); win(b, [[-1.05, 1.0], [-0.25, 1.0], [-0.25, 1.48], [-0.9, 1.48]], z); win(b, [[-0.1, 1.0], [0.85, 1.0], [0.7, 1.48], [-0.1, 1.48]], z); stroke(b, [-2.05, 0.6, z * 1.08], [2.05, 0.6, z * 1.08], 0.03); stroke(b, [-0.3, 0.4, z * 1.08], [-0.3, 0.95, z * 1.08], 0.03); }
      for (const z of [-0.55, 0.55]) { headLamp(b, 2.06, 0.75, z, 0.04, 0.16, 0.22); tailLamp(b, -2.06, 0.75, z, 0.04, 0.12, 0.2); }
      stroke(b, [2.08, 0.45, -0.8], [2.08, 0.45, 0.8], 0.06); stroke(b, [-2.08, 0.45, -0.8], [-2.08, 0.45, 0.8], 0.06);
    }, pair(0.34, 0.2, 1.5), pair(0.34, 0.2, 1.5)],
    pose: fourWheel(1.35, -1.35, 0.34),
  };
  // ---- the delivery van, the newspaper van --------------------------------------------------------
  const vanBody = (b: Batch, news: boolean) => {
    box(b, -2.4, 0.4, -0.95, 1.2, 2.3, 0.95);
    box(b, 1.2, 0.4, -0.95, 2.5, 1.45, 0.95);
    b.box(1.6, 1.85, 0, 0.8, 0.9, 1.8, P);
    for (const z of [-0.96, 0.96]) { win(b, [[1.3, 1.5], [2.05, 1.5], [1.65, 2.25], [1.3, 2.25]], z); letters(b, -2.1, 1.3, z * 1.01, 2.9, 0.42); stroke(b, [-2.4, 1.05, z * 1.01], [1.2, 1.05, z * 1.01], 0.03); }
    for (const z of [-0.65, 0.65]) { headLamp(b, 2.51, 0.95, z, 0.04, 0.18, 0.24); tailLamp(b, -2.41, 0.9, z, 0.04, 0.16, 0.2); }
    if (news) {
      for (const x of [-2.1, -0.6, 0.9]) stroke(b, [x, 2.3, -0.9], [x, 2.5, -0.9]);
      stroke(b, [-2.2, 2.5, -0.9], [1.0, 2.5, -0.9]); stroke(b, [-2.2, 2.5, 0.9], [1.0, 2.5, 0.9]);
      box(b, -1.8, 2.5, -0.7, 0.4, 3.05, 0.7); for (const x of [-1.2, -0.4]) stroke(b, [x, 3.06, -0.7], [x, 3.06, 0.7]);
      for (let i = 0; i < 4; i++) stroke(b, [-1.75 + i * 0.5, 2.9, -0.71], [-1.45 + i * 0.5, 2.9, -0.71], 0.025);
    }
  };
  const van: VicRig = { id: "skVan", len: 4.9, width: 1.9, vmax: 10, cap: 6, colors: [P], parts: [(b) => vanBody(b, false), pair(0.38, 0.22, 1.7), pair(0.38, 0.22, 1.7)], pose: fourWheel(1.7, -1.6, 0.38) };
  const newsvan: VicRig = { id: "skNewsVan", len: 4.9, width: 1.9, vmax: 10, cap: 3, colors: [P], parts: [(b) => vanBody(b, true), pair(0.38, 0.22, 1.7), pair(0.38, 0.22, 1.7)], pose: fourWheel(1.7, -1.6, 0.38) };
  // ---- the ink tanker, the paper-roll lorry ---------------------------------------------------------
  const lorryCab = (b: Batch) => {
    box(b, 1.9, 0.5, -1.1, 3.4, 2.6, 1.1);
    for (const z of [-1.11, 1.11]) { win(b, [[2.4, 1.6], [3.25, 1.6], [3.25, 2.4], [2.4, 2.4]], z); stroke(b, [2.2, 0.6, z], [2.2, 1.5, z], 0.03); }
    for (const [p, q] of [[[3.41, 1.6, -0.9], [3.41, 1.6, 0.9]], [[3.41, 2.4, -0.9], [3.41, 2.4, 0.9]], [[3.41, 1.6, -0.9], [3.41, 2.4, -0.9]], [[3.41, 1.6, 0.9], [3.41, 2.4, 0.9]], [[3.42, 2.2, 0.2], [3.42, 1.8, 0.6]]] as [P3, P3][]) stroke(b, p, q, 0.03);   // (the windscreen)
    for (const z of [-0.8, 0.8]) headLamp(b, 3.41, 0.95, z, 0.04, 0.2, 0.26);
    box(b, -3.4, 0.6, -1.0, 1.9, 0.9, 1.0);
    for (const z of [-0.8, 0.8]) tailLamp(b, -3.41, 0.8, z, 0.04, 0.16, 0.22);
  };
  const tanker: VicRig = {
    id: "skTanker", len: 7.0, width: 2.2, vmax: 8, cap: 2, colors: [P],
    parts: [(b) => {
      lorryCab(b);
      b.cyl(-0.8, 1.75, 0, 0.95, 4.8, P, 16, 0, Math.PI / 2);
      for (const x of [-3.2, 1.6]) { for (let i = 0; i < 16; i++) { const a0 = i / 16 * TAU, a1 = (i + 1) / 16 * TAU; stroke(b, [x, 1.75 + Math.sin(a0) * 0.96, Math.cos(a0) * 0.96], [x, 1.75 + Math.sin(a1) * 0.96, Math.cos(a1) * 0.96]); } }
      for (const z of [-0.97, 0.97]) {
        stroke(b, [-3.2, 2.7, z * 0.2], [1.6, 2.7, z * 0.2]); stroke(b, [-3.2, 0.8, z * 0.2], [1.6, 0.8, z * 0.2]);
        for (const x of [-2.0, 0.4]) stroke(b, [x, 0.85, z], [x, 2.65, z], 0.03);
        // (A drop of ink, the works' mark, drawn on its side.)
        const pts: [number, number][] = [[-0.8, 2.25]]; for (let i = 0; i <= 10; i++) { const a = Math.PI * 1.25 + i / 10 * Math.PI * 1.5; pts.push([-0.8 + Math.cos(a) * 0.32, 1.65 + Math.sin(a) * 0.32]); } pts.push([-0.8, 2.25]);
        line(b, pts, z * 1.0, 0.03); b.box(-0.8, 1.62, z * 0.99, 0.4, 0.4, 0.02, K);
      }
    }, pair(0.5, 0.3, 2.02), pair(0.5, 0.3, 2.02)],   // (the wheels' outer faces 6 cm out from the cab's sides: in their plane they flickered)
    pose: fourWheel(2.6, -2.2, 0.5),
  };
  const rolls: VicRig = {
    id: "skRolls", len: 7.0, width: 2.2, vmax: 8, cap: 2, colors: [P],
    parts: [(b) => {
      lorryCab(b);
      box(b, -3.4, 0.95, -1.05, 1.8, 1.15, 1.05);
      for (const x of [-2.6, -1.3, 0.0, 1.2]) {
        b.cyl(x, 1.75, 0, 0.6, 1.9, P, 14, Math.PI / 2);
        for (const z of [-0.96, 0.96]) { for (let i = 0; i < 14; i++) { const a0 = i / 14 * TAU, a1 = (i + 1) / 14 * TAU; stroke(b, [x + Math.cos(a0) * 0.6, 1.75 + Math.sin(a0) * 0.6, z], [x + Math.cos(a1) * 0.6, 1.75 + Math.sin(a1) * 0.6, z], 0.03); } for (let i = 0; i < 8; i++) { const a0 = i * 0.9, a1 = a0 + 0.9, r0 = 0.1 + i * 0.055, r1 = r0 + 0.055; stroke(b, [x + Math.cos(a0) * r0, 1.75 + Math.sin(a0) * r0, z], [x + Math.cos(a1) * r1, 1.75 + Math.sin(a1) * r1, z], 0.022); } }
        stroke(b, [x, 2.36, -0.95], [x, 2.36, 0.95]);
      }
      stroke(b, [-3.3, 2.4, -1.0], [1.7, 1.2, -1.0], 0.04); stroke(b, [-3.3, 2.4, 1.0], [1.7, 1.2, 1.0], 0.04);   // (its straps)
    }, pair(0.5, 0.3, 2.02), pair(0.5, 0.3, 2.02)],
    pose: fourWheel(2.6, -2.2, 0.5),
  };
  // ---- two wheels ------------------------------------------------------------------------------------
  const motorbike: VicRig = {
    id: "skMotorbike", len: 2.1, width: 0.8, vmax: 13, cap: 3, colors: [P],
    parts: [(b) => {
      b.box(0.05, 0.85, 0, 0.9, 0.3, 0.34, P); line(b, [[-0.4, 0.7], [0.5, 0.7], [0.55, 1.0], [-0.35, 1.0], [-0.4, 0.7]], 0.18); line(b, [[-0.4, 0.7], [0.5, 0.7], [0.55, 1.0], [-0.35, 1.0], [-0.4, 0.7]], -0.18);
      b.ico(0.25, 1.05, 0, 0.24, P, 0.7);
      stroke(b, [0.75, 0.38, 0], [0.55, 1.15, 0], 0.06); stroke(b, [0.55, 1.15, -0.3], [0.55, 1.15, 0.3], 0.05);
      stroke(b, [-0.75, 0.38, 0], [-0.2, 0.75, 0], 0.06); stroke(b, [-0.3, 0.45, 0.18], [0.3, 0.45, 0.18], 0.08);
      headLamp(b, 0.66, 1.0, 0, 0.06, 0.14, 0.14); tailLamp(b, -0.78, 0.9, 0, 0.04, 0.1, 0.1);
      // (Its rider, crouched over the tank, knees in.)
      rider(b, -0.25, 1.05, 0.95, 0.52, 1.15);
    }, wheel(0.36, 0.14, 4), wheel(0.36, 0.14, 4)],
    pose(st, out) { at(out[0], 0, bob(st, 0.01), 0, 0.02 * Math.sin(st.t * 1.3 + st.seed)); at(out[1], 0.75, 0.36, 0, 0, 0, -st.odo / 0.36); at(out[2], -0.75, 0.36, 0, 0, 0, -st.odo / 0.36); },
  };
  const scooter: VicRig = {
    id: "skScooter", len: 1.8, width: 0.7, vmax: 9, cap: 3, colors: [P],
    parts: [(b) => {
      box(b, -0.65, 0.3, -0.2, -0.05, 0.75, 0.2); b.box(-0.35, 0.82, 0, 0.6, 0.1, 0.3, K);
      b.box(0.15, 0.3, 0, 0.6, 0.06, 0.3, P); stroke(b, [-0.05, 0.33, 0.16], [0.45, 0.33, 0.16]);
      box(b, 0.45, 0.3, -0.18, 0.6, 1.0, 0.18); stroke(b, [0.55, 1.0, 0], [0.5, 1.15, 0], 0.05); stroke(b, [0.5, 1.15, -0.3], [0.5, 1.15, 0.3], 0.04);
      headLamp(b, 0.61, 0.9, 0, 0.04, 0.1, 0.12); tailLamp(b, -0.66, 0.6, 0, 0.03, 0.08, 0.1);
      rider(b, -0.4, 0.9, 0.15, 0.48, 1.12, false);
      for (const z of [-0.12, 0.12]) { stroke(b, [-0.4, 0.9, z], [0.05, 0.85, z], 0.11); stroke(b, [0.05, 0.85, z], [0.15, 0.4, z], 0.09); b.box(0.2, 0.36, z, 0.2, 0.06, 0.1, K); }
    }, wheel(0.22, 0.1, 3), wheel(0.22, 0.1, 3)],
    pose(st, out) { at(out[0], 0, bob(st, 0.008), 0, 0.03 * Math.sin(st.t * 1.1 + st.seed)); at(out[1], 0.62, 0.22, 0, 0, 0, -st.odo / 0.22); at(out[2], -0.6, 0.22, 0, 0, 0, -st.odo / 0.22); },
  };
  // The delivery bicycle: its frame, its basket of parcels over the front wheel, its rider's legs
  // pedalling (each a thigh and a shin, posed to its pedal as the penny-farthing's are).
  const BK_R = 0.34, BK_HIP: [number, number] = [-0.25, 1.0], BK_BB: [number, number] = [0.0, 0.32], BK_CRANK = 0.17, BK_TH = 0.44, BK_SH = 0.44;
  const bicycle: VicRig = {
    id: "skBicycle", len: 1.8, width: 0.6, vmax: 5, cap: 4, colors: [P],
    parts: [(b) => {
      line(b, [[-0.6, BK_R], [BK_BB[0], BK_BB[1]], [0.45, 0.85], [-0.28, 0.9], [BK_BB[0], BK_BB[1]]], 0, 0.04); line(b, [[-0.6, BK_R], [-0.28, 0.9]], 0, 0.04);
      stroke(b, [0.6, BK_R, 0], [0.45, 0.85, 0], 0.04); stroke(b, [0.45, 0.85, 0], [0.4, 1.05, 0], 0.04); stroke(b, [0.4, 1.05, -0.25], [0.4, 1.05, 0.25], 0.035);
      b.box(-0.27, 0.96, 0, 0.24, 0.05, 0.12, K);
      box(b, 0.55, 0.8, -0.22, 0.95, 1.1, 0.22); for (const x of [0.65, 0.75, 0.85]) for (const z of [-0.23, 0.23]) stroke(b, [x, 0.8, z], [x, 1.1, z], 0.02);
      box(b, 0.6, 1.1, -0.15, 0.85, 1.3, 0.12);
      rider(b, BK_HIP[0], BK_HIP[1], 0.35, 0.4, 1.05, false);
    }, thin(BK_R), thin(BK_R), ...[0, 1].flatMap(() => [(b: Batch) => stroke(b, [0, 0, 0], [0, -BK_TH, 0], 0.11), (b: Batch) => { stroke(b, [0, 0, 0], [0, -BK_SH, 0], 0.09); b.box(0.06, -BK_SH, 0, 0.2, 0.06, 0.1, K); }])],
    pose(st, out) {
      at(out[0], 0, 0, 0, 0.03 * Math.sin(st.t * 1.1 + st.seed));
      at(out[1], 0.6, BK_R, 0, 0, 0, -st.odo / BK_R); at(out[2], -0.6, BK_R, 0, 0, 0, -st.odo / BK_R);
      const turn = -st.odo / BK_R * 0.5;
      for (const [k, side, ph] of [[3, -1, 0], [5, 1, Math.PI]] as const) {
        const px = BK_BB[0] + Math.cos(turn + ph) * BK_CRANK, py = BK_BB[1] + Math.sin(turn + ph) * BK_CRANK;
        let dx = px - BK_HIP[0], dy = py - BK_HIP[1]; const d = Math.min(Math.hypot(dx, dy), BK_TH + BK_SH - 1e-3);
        const a0 = Math.atan2(dy, dx), al = Math.acos(THREE.MathUtils.clamp((BK_TH ** 2 + d * d - BK_SH ** 2) / (2 * BK_TH * d), -1, 1));
        const kx = BK_HIP[0] + Math.cos(a0 + al) * BK_TH, ky = BK_HIP[1] + Math.sin(a0 + al) * BK_TH;
        at(out[k], BK_HIP[0], BK_HIP[1], side * 0.11, 0, 0, Math.atan2(kx - BK_HIP[0], -(ky - BK_HIP[1])));
        dx = px - kx; dy = py - ky;
        at(out[k + 1], kx, ky, side * 0.12, 0, 0, Math.atan2(dx, -dy));
      }
    },
  };
  return [sedan, van, newsvan, tanker, rolls, motorbike, scooter, bicycle];
}
