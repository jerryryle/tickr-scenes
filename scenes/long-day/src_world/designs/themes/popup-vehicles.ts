// The pop-up town's vehicles, as they are built: the rigid parts of each, made once. How they move, and what
// each one is, is in src/city-popup/popup-vehicles.ts.
import { Batch } from "../../../src/geom.ts";
import { headLamp, tailLamp } from "../../../src/cars.ts";
import { ppEdgeOf, PCF_STICK } from "../../../src/city-popup/popup-craft.ts";
import { ppTriCard } from "../../../src/city-popup/popup-kit.ts";
import { KG } from "../../../src/city-popup/popup-palette.ts";
import { BUS_J, BUS_N, BUS_R, TK_R, TK_HIP, TK_BB, TK_TH, TK_SH, LW_TOP, LW_Z, UM_X, UM_Y } from "../../../src/city-popup/popup-vehicles.ts";
import type { VehicleParts } from "../../../src/designs.ts";

// (All in one closure, so that its names are its own when the modules are joined.)
export const POPUP_VEHICLES_SET: VehicleParts = { parts: () => {
  type Build = (b: Batch) => void;
  const W = 0xffffff, E = 0.035;   // (white paper, which takes the vehicle's tint; a carton's cut edge drawn 35 mm wide, so it reads at the board's size)
  // (The child's packet of paper, popup-collage.ts KG; a window's pale blue paper, a parcel's brown.)
  const INK = KG.black, GLASS = 0xa8e0f7, BRASS = 0xffd02a, SKIN = 0xf3b88e, CREAM = KG.white;
  const RED = KG.red, TEAL = KG.green, BLUE = KG.blue, MUSTARD = KG.yellow, NAVY = KG.purple, GREEN = KG.green;
  const KRAFT = 0xc89a64, LEAD = KG.black, PINK = KG.pink, MINT = KG.lime, SKY = KG.sky, ORANGE = KG.orange;

  // A carton from (x0, y0, z0) to (x1, y1, z1) in `col`, its cut edge along each of its twelve edges.
  function carton(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: number) {
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2, l = x1 - x0, h = y1 - y0, w = z1 - z0, EDGE = ppEdgeOf(col);
    b.box(x, y, z, l, h, w, col);
    for (const yy of [y0, y1]) for (const zz of [z0, z1]) b.box(x, yy, zz, l + E, E, E, EDGE);
    for (const yy of [y0, y1]) for (const xx of [x0, x1]) b.box(xx, yy, z, E, E, w + E, EDGE);
    for (const xx of [x0, x1]) for (const zz of [z0, z1]) b.box(xx, y, zz, E, h, E, EDGE);
  }
  // A flat card w x h in the side's plane (thin in z) at (x, y, z), turned rz about z: its faces in
  // `col`, its thickness its cut edge.
  function sideCard(b: Batch, x: number, y: number, z: number, w: number, h: number, col: number, rz = 0, t = 0.03) {
    const n0 = b.mark();
    b.boxR(x, y, z, w, h, t, col, 0, 0, rz);
    b.recolorFrom(n0, (_nx, _ny, nz) => Math.abs(nz) > 0.9 ? null : ppEdgeOf(col));
  }
  // A window on each side at ±z: a square of pale blue paper ringed in fat black crayon.
  function windows(b: Batch, x: number, y: number, z: number, w: number, h: number) {
    for (const s of [-1, 1]) {
      b.box(x, y, s * z, w + 0.16, h + 0.16, 0.02, INK);
      b.box(x, y, s * (z + 0.006), w - 0.04, h - 0.04, 0.02, GLASS);
    }
  }
  // A pane on a front or back at x (thin in x), w across z and h tall: the same crayon-ringed paper.
  function pane(b: Batch, x: number, y: number, w: number, h: number, dir: number) {
    b.box(x, y, 0, 0.02, h + 0.16, w + 0.16, INK);
    b.box(x + dir * 0.006, y, 0, 0.02, h - 0.04, w - 0.04, GLASS);
  }
  // A round card disc r across, t thick, about the z axis at (x, y, z): faces in `col`, rim its cut edge.
  function disc(b: Batch, x: number, y: number, z: number, r: number, t: number, col: number, seg = 14) {
    const n0 = b.mark();
    b.cyl(x, y, z, r, t, col, seg, Math.PI / 2);
    b.recolorFrom(n0, (_nx, _ny, nz) => Math.abs(nz) > 0.9 ? null : ppEdgeOf(col));
  }
  // A card wheel about the z axis at z, r across: a dark disc with its dyed rim, a cream cross
  // printed on its faces (it shows the wheel turning) and a brass split pin through its middle.
  const wheelAt = (b: Batch, r: number, z: number, t = 0.08) => {
    // (A black paper circle with a white one glued on, off its middle so the wheel shows turning.)
    disc(b, 0, 0, z, r * 1.08, t, 0x2a2630, 12);
    b.cyl(0, r * 0.35, z, r * 0.28, t + 0.05, 0xfbf8f0, 8, Math.PI / 2);
  };
  const wheel = (r: number, t = 0.08): Build => (b) => wheelAt(b, r, 0, t);
  const pair = (r: number, track: number, t = 0.08): Build => (b) => { for (const s of [-1, 1]) wheelAt(b, r, s * track / 2, t); };

  // A flat rider's parts, cut from card and jointed with brass brads (all thin in z, seen side on).
  const brad = (b: Batch, x: number, y: number, z: number) => b.cyl(x, y, z, 0.035, 0.07, BRASS, 6, Math.PI / 2);
  // The torso, head and arm, its hips at (x, y), leaning `lean` forward, its hand at (hx, hy).
  function flatRider(b: Batch, x: number, y: number, lean: number, hx: number, hy: number, coat: number, cap: number) {
    const sx = x + Math.sin(lean) * 0.55, sy = y + Math.cos(lean) * 0.55;
    sideCard(b, (x + sx) / 2, (y + sy) / 2, 0, 0.3, 0.62, coat, -lean, 0.06);
    disc(b, sx + 0.04, sy + 0.2, 0, 0.14, 0.05, SKIN, 12);
    sideCard(b, sx + 0.06, sy + 0.33, 0, 0.32, 0.08, cap, 0, 0.06);
    sideCard(b, sx + 0.02, sy + 0.38, 0, 0.22, 0.1, cap, 0, 0.06);
    b.box(sx + 0.13, sy + 0.22, 0, 0.04, 0.04, 0.07, INK);   // (an eye on each face)
    const ax = (sx + hx) / 2, ay = (sy + hy) / 2, al = Math.hypot(hx - sx, hy - sy);
    sideCard(b, ax, ay, 0.06, al + 0.08, 0.09, coat, Math.atan2(hy - sy, hx - sx), 0.04);
    brad(b, sx, sy, 0.06); brad(b, x, y, 0.05);
  }
  // A thigh or a shin, hanging from the origin `len` long; the shin has its boot.
  const limb = (len: number, col: number, boot: boolean): Build => (b) => {
    sideCard(b, 0, -len / 2, 0, 0.11, len + 0.06, col, 0, 0.04);
    brad(b, 0, 0, 0);
    if (boot) sideCard(b, 0.06, -len, 0, 0.2, 0.08, INK, 0, 0.05);
  };

  // ---- the paper car -----------------------------------------------------------------------------
  // A box with a smaller box glued on top, its windscreen and back window sloping down to the body,
  // a crayon-ringed window either side of the cabin, a round white paper headlamp on each corner.
  const sedan: Build[] = [(b) => {
      carton(b, -2.15, 0.36, -0.86, 2.15, 1.05, 0.86, W);
      carton(b, -1.05, 1.05, -0.76, 0.75, 1.72, 0.76, W);
      // (Its windscreen and rear glass slope from the roof to the body, triangles of card either side.)
      for (const s of [-1, 1]) {
        ppTriCard(b, [0.75, 1.05, s * 0.74], [1.4, 1.05, s * 0.74], [0.75, 1.72, s * 0.74], 0.03, W);
        ppTriCard(b, [-1.05, 1.05, s * 0.74], [-1.5, 1.05, s * 0.74], [-1.05, 1.72, s * 0.74], 0.03, W);
      }
      const ws = Math.atan2(0.67, 0.65), rs = Math.atan2(0.67, 0.45);
      b.boxR(1.075, 1.385, 0, 0.93, 0.03, 1.44, INK, 0, 0, -ws); b.boxR(1.09, 1.39, 0, 0.75, 0.03, 1.28, GLASS, 0, 0, -ws);
      b.boxR(-1.275, 1.385, 0, 0.8, 0.03, 1.44, INK, 0, 0, rs); b.boxR(-1.285, 1.39, 0, 0.62, 0.03, 1.28, GLASS, 0, 0, rs);
      windows(b, -0.58, 1.39, 0.77, 0.66, 0.42); windows(b, 0.27, 1.39, 0.77, 0.7, 0.42);
      for (const s of [-1, 1]) {
        // A fat crayon line where the door is, and a round knob.
        b.box(-0.2, 0.72, s * 0.865, 0.07, 0.6, 0.01, INK);
        disc(b, 0.15, 0.85, s * 0.87, 0.07, 0.01, INK, 8);
        headLamp(b, 2.16, 0.82, s * 0.56, 0.03, 0.22, 0.3); tailLamp(b, -2.16, 0.82, s * 0.6, 0.03, 0.18, 0.26);
      }
      b.box(2.16, 0.5, 0, 0.03, 0.14, 1.5, INK);   // (the bumpers, black paper strips)
      b.box(-2.16, 0.5, 0, 0.03, 0.14, 1.5, INK);
    }, pair(0.38, 1.62), pair(0.38, 1.62)];
  const busHalf = (front: boolean): Build => (b) => {
    const x0 = front ? BUS_J : -5.7, x1 = front ? 5.7 : -BUS_J;
    carton(b, x0, 0.42, -1.22, x1, 3.0, 1.22, 0xffd02a);
    for (const s of [-1, 1]) {
      b.box((x0 + x1) / 2, 1.18, s * 1.232, x1 - x0 - 0.1, 0.22, 0.012, RED);   // (a red paper stripe under the windows)
      for (let x = x0 + 0.35; x + 0.95 <= x1 - (front ? 1.0 : 0.2); x += 1.15) windows(b, x + 0.45, 2.0, 1.226, 0.86, 0.9);
      if (front) { b.box(x1 - 0.55, 1.5, s * 1.232, 0.8, 2.15, 0.012, INK); b.box(x1 - 0.55, 1.5, s * 1.238, 0.6, 1.95, 0.012, GLASS); }   // (the door)
    }
    if (front) {
      pane(b, x1 + 0.01, 2.05, 2.0, 1.0, 1);
      for (const s of [-1, 1]) headLamp(b, x1 + 0.02, 0.85, s * 0.85, 0.03, 0.26, 0.34);
      b.box(x1 + 0.02, 0.6, 0, 0.03, 0.16, 2.3, INK);
    } else {
      pane(b, x0 - 0.01, 2.1, 1.7, 0.8, -1);
      for (const s of [-1, 1]) tailLamp(b, x0 - 0.02, 0.9, s * 0.9, 0.03, 0.2, 0.26);
    }
  };
  const bus: Build[] = [busHalf(true), busHalf(false),
      ...Array.from({ length: BUS_N }, (_, i): Build => (b) => i % 2
        ? carton(b, -0.08, 0.75, -1.06, 0.08, 2.75, 1.06, RED)
        : carton(b, -0.06, 0.55, -1.2, 0.06, 2.95, 1.2, CREAM)),
      pair(BUS_R, 2.1, 0.12), pair(BUS_R, 2.1, 0.12), pair(BUS_R, 2.1, 0.12)];

  // ---- the paper-boat taxi -----------------------------------------------------------------------
  // The hull's sides flare out from a narrow keel; its folded hat stands up in the middle as a sail,
  // with a porthole and the taxi's sign on top; a band of checks runs along each side.
  const BT_BL = 1.45, BT_TL = 2.15, BT_Y0 = 0.56, BT_Y1 = 1.4, BT_Z0 = 0.58, BT_Z1 = 0.86;
  const boat: Build[] = [(b) => {
      for (const s of [-1, 1]) {
        const p = [-BT_BL, BT_Y0, s * BT_Z0], q = [BT_BL, BT_Y0, s * BT_Z0], r = [BT_TL, BT_Y1, s * BT_Z1], u = [-BT_TL, BT_Y1, s * BT_Z1];
        ppTriCard(b, p, q, r, 0.03, W); ppTriCard(b, p, r, u, 0.03, W);
        // (Each end folded in: a card from the keel's end up to the two top corners.)
        const e0 = [s * BT_BL, BT_Y0, -BT_Z0], e1 = [s * BT_BL, BT_Y0, BT_Z0], e2 = [s * BT_TL, BT_Y1, BT_Z1], e3 = [s * BT_TL, BT_Y1, -BT_Z1];
        ppTriCard(b, e0, e1, e2, 0.03, W); ppTriCard(b, e0, e2, e3, 0.03, W);
        // A band of checks along the side, on the card's slope.
        const tilt = Math.atan2(BT_Z1 - BT_Z0, BT_Y1 - BT_Y0);
        for (let i = 0; i < 12; i++) {
          const x = -1.65 + i * 0.3, y = 1.18, zz = BT_Z0 + (BT_Z1 - BT_Z0) * (y - BT_Y0) / (BT_Y1 - BT_Y0) + 0.025;
          b.boxR(x, y, s * zz, 0.3, 0.13, 0.01, i % 2 ? INK : CREAM, s * tilt, 0, 0);
        }
      }
      b.box(0, BT_Y0 + 0.02, 0, 2 * BT_BL, 0.04, 2 * BT_Z0, BLUE);   // (its keel)
      // The sail: the hat's two layers, a porthole through them, the sign on its peak.
      for (const z of [-0.05, 0.05]) ppTriCard(b, [-1.5, BT_Y1 - 0.25, z], [1.5, BT_Y1 - 0.25, z], [0, 2.6, z], 0.03, W);
      for (const s of [-1, 1]) { disc(b, 0.1, 1.72, s * 0.08, 0.33, 0.02, INK, 14); disc(b, 0.1, 1.72, s * 0.09, 0.24, 0.02, GLASS, 14); }
      // (The taxi's sign on its peak: a red paper star.)
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / 5; ppTriCard(b, [0, 2.75, s * 0.06], [Math.cos(a + 2.5) * 0.14, 2.75 + Math.sin(a + 2.5) * 0.14, s * 0.06], [Math.cos(a) * 0.36, 2.75 + Math.sin(a) * 0.36, s * 0.06], 0.02, RED); }
      for (const s of [-1, 1]) { headLamp(b, BT_TL - 0.05, 1.2, s * 0.55, 0.03, 0.14, 0.2); tailLamp(b, -BT_TL + 0.05, 1.2, s * 0.55, 0.03, 0.12, 0.18); }
    }, pair(0.3, 1.2), pair(0.3, 1.2)];
  const trike: Build[] = [(b) => {
      carton(b, 0.2, 0.42, -0.5, 1.15, 1.1, 0.5, W);
      for (const s of [-1, 1]) disc(b, 0.68, 0.78, s * 0.515, 0.22, 0.01, MUSTARD, 10);   // (a yellow paper circle on each side)
      carton(b, 0.35, 1.1, -0.3, 0.8, 1.32, 0.3, KRAFT);   // (a parcel on the lid)
      const bar = (x0: number, y0: number, x1: number, y1: number) => b.boxR((x0 + x1) / 2, (y0 + y1) / 2, 0, Math.hypot(x1 - x0, y1 - y0) + 0.05, 0.05, 0.05, LEAD, 0, 0, Math.atan2(y1 - y0, x1 - x0));
      bar(-0.85, TK_R, TK_BB[0], TK_BB[1]); bar(TK_BB[0], TK_BB[1], 0.2, 0.55); bar(TK_BB[0], TK_BB[1], -0.55, 0.92); bar(-0.85, TK_R, -0.55, 0.92);
      bar(0.2, 0.9, -0.05, 1.18); b.box(-0.05, 1.18, 0, 0.05, 0.05, 0.6, LEAD);
      sideCard(b, -0.57, 0.95, 0, 0.3, 0.07, INK, 0, 0.14);   // (the saddle)
      flatRider(b, TK_HIP[0], TK_HIP[1], 0.3, -0.05, 1.18, NAVY, RED);
      headLamp(b, 1.16, 0.95, 0, 0.03, 0.12, 0.16); tailLamp(b, -0.92, 0.7, 0, 0.03, 0.08, 0.1);
    }, pair(TK_R, 0.86, 0.06), wheel(TK_R, 0.06), limb(TK_TH, NAVY, false), limb(TK_SH, NAVY, true), limb(TK_TH, NAVY, false), limb(TK_SH, NAVY, true)];
  const LW_COLS = [RED, ORANGE, PINK, MUSTARD];
  const lanternRow: Build = (b) => {
    b.box(-0.6, 0, 0, 3.3, 0.025, 0.025, INK);
    for (let i = 0; i < 4; i++) {
      const x = -1.8 + i * 0.8, col = LW_COLS[i];
      b.box(x, -0.1, 0, 0.02, 0.2, 0.02, INK);
      b.cyl(x, -0.22, 0, 0.09, 0.05, LEAD, 8);
      b.aux.set(0, 0, -3); b.lathe("pcarLantern", [[0.5, 0], [0.85, 0.15], [1, 0.5], [0.85, 0.85], [0.5, 1]], x, -0.62, 0, 0.21, 0.38, col, 10); b.aux.set(0, 0, -1);
      b.cyl(x, -0.62 + 0.38 * 0.5, 0, 0.21 + 0.008, 0.05, INK, 10);   // (a crayon band round its middle)
      b.cyl(x, -0.65, 0, 0.09, 0.05, LEAD, 8);
      b.box(x, -0.74, 0, 0.02, 0.14, 0.02, RED);   // (a tassel)
    }
  };
  const lantern: Build[] = [(b) => {
      carton(b, 1.2, 0.42, -0.9, 2.3, 1.95, 0.9, W);
      pane(b, 2.31, 1.5, 1.3, 0.45, 1);
      windows(b, 1.75, 1.5, 0.906, 0.6, 0.45);
      carton(b, -2.3, 0.42, -0.9, 1.2, 0.72, 0.9, W);
      for (const s of [-1, 1]) carton(b, -2.3, 0.72, s * 0.9 - 0.04, 1.2, 0.95, s * 0.9 + 0.04, MUSTARD);
      carton(b, -1.3, 0.72, -0.5, 0.4, 1.05, 0.5, KRAFT);   // (the bench)
      for (const x of [-2.2, 1.1]) for (const s of [-1, 1]) carton(b, x - 0.05, 0.72, s * LW_Z - 0.05, x + 0.05, LW_TOP + 0.08, s * LW_Z + 0.05, PCF_STICK);   // (lolly sticks)
      for (const s of [-1, 1]) { headLamp(b, 2.31, 0.85, s * 0.65, 0.03, 0.16, 0.22); tailLamp(b, -2.31, 0.6, s * 0.7, 0.03, 0.12, 0.18); }
    }, pair(0.38, 1.62), pair(0.38, 1.62), lanternRow, lanternRow];

  // ---- the paper lorry ---------------------------------------------------------------------------
  // A cab and a flatbed piled with stacks of coloured construction paper, each stack a few thick
  // sheets of loud colours, a little askew, tied round with a black crayon string.
  function bundle(b: Batch, x: number, y: number, len: number, wid: number, n: number, cols: number[]) {
    for (let k = 0; k < n; k++) carton(b, x - len / 2 + (k % 2 ? 0.06 : -0.06), y + k * 0.16, -wid / 2 + (k % 3) * 0.04, x + len / 2 + (k % 2 ? 0.06 : -0.06), y + k * 0.16 + 0.15, wid / 2 - (k % 3) * 0.04, cols[k % cols.length]);
    const h = n * 0.16 + 0.01;
    b.box(x, y + h / 2, 0, 0.1, h + 0.02, wid + 0.03, INK); b.box(x, y + h + 0.005, 0, 0.1, 0.03, wid + 0.03, INK);
  }
  const lorry: Build[] = [(b) => {
      carton(b, 2.0, 0.55, -1.1, 3.45, 2.6, 1.1, W);
      pane(b, 3.46, 1.95, 1.7, 0.66, 1);
      windows(b, 2.7, 1.95, 1.106, 0.8, 0.62);
      carton(b, 1.88, 2.6, -1.0, 2.6, 2.75, 1.0, MUSTARD);   // (a yellow strip over the cab)
      carton(b, -3.45, 0.85, -1.12, 1.95, 1.05, 1.12, LEAD);
      bundle(b, -2.35, 1.05, 2.0, 2.0, 4, [RED, MUSTARD, TEAL, SKY]);
      bundle(b, -0.1, 1.05, 2.0, 2.0, 4, [PINK, BLUE, ORANGE, MINT]);
      bundle(b, -1.25, 1.71, 2.2, 1.8, 3, [NAVY, MUSTARD, RED]);
      for (const s of [-1, 1]) { headLamp(b, 3.46, 0.95, s * 0.8, 0.03, 0.2, 0.28); tailLamp(b, -3.46, 0.95, s * 0.85, 0.03, 0.14, 0.24); }
      b.box(3.46, 0.7, 0, 0.03, 0.16, 2.1, INK);
    }, pair(0.5, 2.0, 0.12), pair(0.5, 2.0, 0.12)];
  const UM_R = 1.35, UM_N = 10;
  const umbrella: Build[] = [(b) => {
      carton(b, -1.35, 0.4, -0.62, 0.45, 1.2, 0.62, W);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) disc(b, -1.05 + i * 0.6, 0.8, s * 0.627, 0.17, 0.01, [RED, MUSTARD, BLUE][i], 10);   // (paper dots)
      carton(b, -1.45, 1.2, -0.7, 0.55, 1.28, 0.7, CREAM);   // (its counter top)
      b.box(UM_X, 1.28 + (UM_Y - 1.28) / 2, 0, 0.06, UM_Y - 1.28, 0.06, LEAD);
      const bar = (x0: number, y0: number, x1: number, y1: number) => b.boxR((x0 + x1) / 2, (y0 + y1) / 2, 0, Math.hypot(x1 - x0, y1 - y0) + 0.05, 0.06, 0.06, LEAD, 0, 0, Math.atan2(y1 - y0, x1 - x0));
      bar(0.45, 0.6, 1.15, 0.3); bar(1.15, 0.3, 1.0, 1.15); b.box(1.0, 1.15, 0, 0.05, 0.05, 0.6, LEAD);
      sideCard(b, 0.62, 0.95, 0, 0.34, 0.08, INK, 0, 0.3);   // (the seat)
      flatRider(b, 0.62, 1.0, 0.15, 1.0, 1.15, GREEN, MUSTARD);
      sideCard(b, 0.75, 0.68, 0.12, 0.42, 0.1, GREEN, 0.4, 0.05); sideCard(b, 0.93, 0.48, 0.12, 0.1, 0.4, GREEN, 0, 0.05); sideCard(b, 1.0, 0.3, 0.12, 0.2, 0.07, INK, 0, 0.05);   // (a leg, at rest on the footboard)
      headLamp(b, 1.2, 0.55, 0, 0.03, 0.12, 0.14);
      for (const s of [-1, 1]) tailLamp(b, -1.36, 0.8, s * 0.45, 0.03, 0.1, 0.14);
    }, wheel(0.3, 0.07), pair(0.3, 1.36, 0.07), (b) => {
      // The canopy, its pole's top at the origin: gores in red and cream from the tip to the rim,
      // and a scalloped valance hanging from the rim.
      for (let i = 0; i < UM_N; i++) {
        const a0 = i / UM_N * Math.PI * 2, a1 = (i + 1) / UM_N * Math.PI * 2, col = i % 2 ? RED : MUSTARD;
        const p = [Math.cos(a0) * UM_R, -0.45, Math.sin(a0) * UM_R], q = [Math.cos(a1) * UM_R, -0.45, Math.sin(a1) * UM_R];
        ppTriCard(b, [0, 0.12, 0], q, p, 0.025, col);
        const m = (a0 + a1) / 2, rr = UM_R * Math.cos(Math.PI / UM_N);
        ppTriCard(b, p, q, [Math.cos(m) * rr, -0.68, Math.sin(m) * rr], 0.025, col);
      }
      b.cyl(0, 0.17, 0, 0.05, 0.12, BRASS, 6);
    }];

  return { sedan, bus, boat, trike, lantern, lorry, umbrella };
} };
