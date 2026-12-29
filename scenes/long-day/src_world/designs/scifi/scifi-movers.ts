// Overpost's hover vehicles and the riders of its people tubes, as they are built: the rigid parts of each, made
// once. How they move, and what each one is, is in src/city-scifi/hover.ts and src/city-scifi/riders.ts.
//
// A vehicle faces +x with its origin on the lane under its middle, and hangs over it. A rider faces +x with its
// origin on the tube's middle line, and keeps inside the glass less its margin (tubes.ts, test/tuberiders.ts).
import { PO_LOOK } from "../../../src/city-scifi/scifi-palette.ts";
import { Batch } from "../../../src/geom.ts";
import { headLamp, tailLamp } from "../../../src/cars.ts";
import type { VehicleParts } from "../../../src/designs.ts";

// (All in one closure, so that its names are its own when the modules are joined.)
export const SCIFI_MOVERS_SET: VehicleParts = { parts: () => {
  type Build = (b: Batch) => void;
  const PAINT = 0xffffff, { red: VERMILION, saffron: SAFFRON, ink: INK, teal: TEAL, plum: PLUM, apricot: APRICOT, cream: CREAM, brass: BRASS, white: PAPER, dark: DARK, kraft: KRAFT, wood: STRING } = PO_LOOK.c;
  const PANE = PO_LOOK.hullDark, SKIN = 0xe6b48c, SKIN2 = 0xa06a44, HAIR = 0x3a261c, AMBER = PO_LOOK.neonB;   // (AMBER: the light in a hover pad)
  // The tags for the night (trafficview.ts applyRigParts): LIT shines in its own colour, and WARM is a lit window.
  const LIT = -8, WARM = -9, LAMPLIT = -10;
  let plain = -1;
  const tagged = (b: Batch, tag: number, f: () => void) => { b.aux.set(0, 0, tag); f(); b.aux.set(0, 0, plain); };
  // (What rides in a tube is lit by its collars after dark.)
  const inTube = (parts: Build[]): Build[] => parts.map((f) => (b) => { plain = LAMPLIT; tagged(b, LAMPLIT, () => f(b)); plain = -1; b.aux.set(0, 0, -1); });

  // ---- shared pieces ---------------------------------------------------------------------------
  // A long body with its edges cut off, through sections [x, half width, foot, top], in three colours: its lower
  // sides, its upper sides from the height `belt` up, and its top. `cut` is how much is cut off its edges.
  function hull(b: Batch, secs: [number, number, number, number][], belt: number, cut: number, low: number, high: number, top: number, ends = high) {
    const ring = ([x, w, y0, y1]: [number, number, number, number]) => {
      const c = Math.min(cut, w * 0.7, (y1 - y0) * 0.4), m = Math.min(y1 - c, Math.max(y0 + c, belt));
      return [[0, y0], [w - c, y0], [w, y0 + c], [w, m], [w, y1 - c], [w - c, y1], [0, y1]].map(([z, y]) => [x, y, z]);
    };
    const R = secs.map(ring), col = [PO_LOOK.hullDark, low, low, high, top, top];
    const face = (p: number[], q: number[], r: number[], c: number, out: [number, number, number]) => { for (const s of [1, -1]) b.tri(p[0], p[1], s * p[2], q[0], q[1], s * q[2], r[0], r[1], s * r[2], c, [out[0], out[1], s * out[2]]); };
    for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < 6; k++) {
      const p = R[i][k], q = R[i][k + 1], p2 = R[i + 1][k], q2 = R[i + 1][k + 1], o: [number, number, number] = [0, k === 0 ? -1 : k === 5 ? 1 : k === 1 ? -0.7 : k === 4 ? 0.7 : 0, k === 0 || k === 5 ? 0.01 : 1];
      // (Coming to an end, a face looks that way too.)
      o[0] = Math.sign(p[2] + q[2] - p2[2] - q2[2]) * 0.2;
      face(p, q, q2, col[k], o); face(p, q2, p2, col[k], o);
    }
    for (const [r, d] of [[R[0], -1], [R[R.length - 1], 1]] as const) for (let k = 1; k + 1 < r.length; k++) face(r[0], r[k], r[k + 1], ends, [d, 0, 0]);
  }
  // A hover pad under a body: a brass collar with a light in it.
  const pad = (b: Batch, x: number, y: number, z: number, r: number) => { b.tubeSeg(x, y, z, r, 0.16, BRASS, 8); tagged(b, LIT, () => b.cyl(x, y + 0.02, z, r * 0.86, 0.06, AMBER, 8)); };
  const lamps = (b: Batch, xf: number, xr: number, y: number, z: number, s = 0.2) => { for (const k of [-1, 1]) { headLamp(b, xf, y, k * z, 0.08, s, s * 1.3); tailLamp(b, xr, y, k * z, 0.08, s, s * 1.2); } };
  // The town's airmail stripe along both sides, in slanting bars of red, cream and blue.
  const airmail = (b: Batch, x0: number, x1: number, y: number, z: number, h: number, n: number) => { const w = (x1 - x0) / n; for (let i = 0; i < n; i++) for (const s of [-1, 1]) b.boxR(x0 + (i + 0.5) * w, y, s * z, w * 0.72, h, 0.03, [VERMILION, PAPER, INK, PAPER][i % 4], 0, 0, 0.35); };
  // A letter on a side at z: a paper oblong with its flap folded and a seal.
  function letter(b: Batch, x: number, y: number, z: number, w: number, h: number) {
    const o = Math.sign(z);
    b.box(x, y, z, w, h, 0.03, PAPER);
    for (const s of [-1, 1]) b.boxR(x + s * w * 0.235, y + h * 0.2, z + o * 0.025, Math.hypot(w / 2, h * 0.5), 0.07, 0.02, KRAFT, 0, 0, s * Math.atan2(h * 0.5, w / 2));
    b.box(x, y - h * 0.06, z + o * 0.04, h * 0.26, h * 0.26, 0.03, VERMILION);
  }
  // An address label tied on, seen from both sides.
  const label = (b: Batch, x: number, y: number, z: number, w = 0.36, h = 0.25) => { for (const s of [-1, 1]) { b.box(x, y, s * z, w, h, 0.02, PAPER); b.box(x - w * 0.1, y + h * 0.12, s * (z + 0.012), w * 0.55, h * 0.16, 0.01, INK); b.box(x - w * 0.1, y - h * 0.2, s * (z + 0.012), w * 0.55, h * 0.16, 0.01, INK); b.box(x + w * 0.35, y + h * 0.18, s * (z + 0.012), w * 0.18, h * 0.32, 0.01, VERMILION); } };
  // The driver of an open vehicle, sitting with his hips at (x, y, z).
  function driver(b: Batch, x: number, y: number, z: number, coat: number, cap: number) {
    b.box(x, y + 0.3, z, 0.36, 0.62, 0.5, coat); b.box(x + 0.26, y + 0.05, z, 0.5, 0.18, 0.36, INK); b.box(x + 0.5, y - 0.14, z, 0.16, 0.44, 0.34, INK);
    for (const s of [-1, 1]) b.boxR(x + 0.3, y + 0.34, z + s * 0.27, 0.5, 0.13, 0.13, coat, 0, 0, -0.2);
    b.ico(x + 0.04, y + 0.82, z, 0.23, SKIN, 1.1); b.cyl(x + 0.02, y + 1.0, z, 0.24, 0.14, cap, 8); b.box(x + 0.24, y + 0.95, z, 0.22, 0.05, 0.34, cap);
  }
  const headIn = (b: Batch, x: number, y: number, z: number, k: number) => { b.ico(x, y, z, 0.2, k % 3 ? SKIN : SKIN2, 1.15); b.cyl(x - 0.02, y + 0.17, z, 0.2, 0.12, [HAIR, VERMILION, INK, SAFFRON][k % 4], 6); };

  // ---- the vehicles ----------------------------------------------------------------------------
  // The runabout is a pillar box that lies on its back and flies: a barrel with a domed nose, a slot and a plate of times on
  // it, and its driver under a glass lid.
  const loaf: Build[] = [(b) => {
    b.pod("ptBarrel", [[0.62, 0], [0.9, 0.04], [0.94, 0.1], [0.94, 0.8], [0.8, 0.91], [0.42, 0.985], [0, 1]], -1.95, 1.3, 0, 3.85, 0.92, 0.88, PAINT, 12); b.cyl(-1.95, 1.3, 0, 0.56, 0.06, DARK, 12, 0, Math.PI / 2);
    for (const x of [-1.62, 1.06]) b.cyl(x, 1.3, 0, 0.89, 0.2, CREAM, 12, 0, Math.PI / 2);
    b.box(1.76, 1.46, 0, 0.3, 0.17, 0.8, DARK); b.box(1.7, 1.62, 0, 0.42, 0.09, 0.9, CREAM);   // (the slot, under its lip)
    for (const s of [-1, 1]) { b.box(-0.9, 1.3, s * 0.84, 0.7, 0.62, 0.05, PAPER); for (const y of [1.44, 1.3, 1.16]) b.box(-0.9, y, s * 0.88, 0.5, 0.06, 0.02, INK); }
    headIn(b, 0.05, 2.28, 0, 1); b.box(0.05, 2.02, 0, 0.36, 0.3, 0.52, INK);
    tagged(b, WARM, () => { b.boxR(0.62, 2.28, 0, 0.06, 0.62, 0.98, PANE, 0, 0, 0.45); b.box(-0.5, 2.28, 0, 0.06, 0.5, 0.98, PANE); });
    b.box(0.0, 2.6, 0, 1.2, 0.1, 1.08, PAINT); for (const x of [-0.5, 0.52]) for (const s of [-1, 1]) b.box(x, 2.3, s * 0.48, 0.1, 0.6, 0.07, CREAM);
    pad(b, 0.95, 0.42, 0, 0.44); pad(b, -1.05, 0.42, 0, 0.44); lamps(b, 1.62, -1.96, 1.12, 0.46);
  }];
  // The post van is a parcel with a cab: a tall box, string round it, and a letter on each side.
  const van: Build[] = [(b) => {
    hull(b, [[-2.5, 0.9, 0.6, 2.5], [-2.3, 1.0, 0.5, 2.62], [0.9, 1.0, 0.5, 2.62], [1.05, 0.96, 0.5, 2.4]], 1.0, 0.18, CREAM, PAINT, PAINT);
    hull(b, [[1.0, 0.95, 0.5, 2.05], [1.75, 0.92, 0.52, 1.95], [2.3, 0.86, 0.56, 1.3], [2.55, 0.7, 0.7, 1.12]], 1.0, 0.18, CREAM, PAINT, PAINT);
    tagged(b, WARM, () => { b.boxR(2.02, 1.66, 0, 0.09, 0.74, 1.5, PANE, 0, 0, 0.72); for (const s of [-1, 1]) b.box(1.42, 1.58, s * 0.94, 0.62, 0.5, 0.05, PANE); });
    for (const s of [-1, 1]) letter(b, -0.75, 1.78, s * 1.02, 1.75, 1.05);
    airmail(b, -2.3, 1.0, 1.02, 1.015, 0.17, 12);
    b.box(-2.53, 1.6, 0, 0.06, 1.3, 1.4, CREAM); b.box(-2.57, 1.72, 0, 0.05, 0.18, 1.1, DARK); b.box(-2.6, 1.88, 0, 0.07, 0.12, 1.2, BRASS);
    pad(b, 1.4, 0.44, 0, 0.6); pad(b, -1.6, 0.44, 0, 0.6); lamps(b, 2.54, -2.55, 0.92, 0.66);
  }];
  // The taxi is saffron, with a band of ink and cream squares and a lit stamp on its roof.
  const taxi: Build[] = [(b) => {
    hull(b, [[-2.2, 0.66, 0.74, 1.6], [-1.85, 0.88, 0.52, 1.8], [0.8, 0.9, 0.5, 1.74], [1.75, 0.82, 0.54, 1.42], [2.2, 0.6, 0.72, 1.16]], 0.86, 0.26, CREAM, SAFFRON, SAFFRON);
    tagged(b, WARM, () => hull(b, [[-1.85, 0.56, 1.6, 2.05], [-1.5, 0.76, 1.6, 2.4], [0.3, 0.76, 1.6, 2.4], [1.0, 0.62, 1.55, 1.8]], 1.6, 0.26, PANE, PANE, PANE));
    b.box(-0.6, 2.42, 0, 1.7, 0.12, 1.1, SAFFRON); for (const x of [-1.5, -0.6, 0.3]) for (const s of [-1, 1]) b.box(x, 1.95, s * 0.755, 0.14, 0.62, 0.06, SAFFRON);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.box(-1.75 + i * 0.4, 1.12 + (i % 2) * 0.2, s * 0.905, 0.4, 0.2, 0.03, INK);
    for (let i = 0; i < 5; i++) b.box(-1.08 + i * 0.24, 2.94, 0, 0.13, 0.82, 0.14, PAPER);   // (the stamp's perforated edge)
    tagged(b, LIT, () => b.box(-0.6, 2.94, 0, 1.14, 0.66, 0.2, PAPER)); for (const s of [-1, 1]) { b.box(-0.6, 3.05, s * 0.11, 0.6, 0.15, 0.02, VERMILION); b.box(-0.6, 2.87, s * 0.11, 0.17, 0.36, 0.02, VERMILION); }
    pad(b, 1.1, 0.44, 0, 0.48); pad(b, -1.3, 0.44, 0, 0.48); lamps(b, 2.12, -2.18, 1.0, 0.5, 0.24);
  }];
  // The moped has a fan at each end, and its rider a satchel of letters.
  const moped: Build[] = [(b) => {
    for (const x of [0.72, -0.72]) { b.tubeSeg(x, 0.78, 0, 0.36, 0.2, PAINT, 10); b.tubeSeg(x, 0.78, 0, 0.3, 0.18, DARK, 10); }
    b.box(-0.05, 0.94, 0, 1.1, 0.18, 0.3, PAINT); b.box(-0.3, 1.14, 0, 0.62, 0.24, 0.32, PAINT); b.boxR(0.5, 1.3, 0, 0.12, 0.8, 0.26, PAINT, 0, 0, 0.3); b.box(0.42, 1.66, 0, 0.08, 0.08, 0.72, BRASS);
    driver(b, -0.24, 1.26, 0, VERMILION, INK);
    b.box(-0.68, 1.62, 0, 0.42, 0.52, 0.7, KRAFT); b.box(-0.68, 1.92, 0, 0.3, 0.2, 0.52, PAPER); b.box(-0.9, 1.6, 0, 0.03, 0.2, 0.2, CREAM);
    headLamp(b, 0.7, 1.5, 0, 0.12, 0.2, 0.22); tailLamp(b, -1.02, 0.82, 0, 0.06, 0.12, 0.2);
  }, (b) => { for (const a of [0, Math.PI / 2]) b.box(0, 0, 0, 0.56, 0.03, 0.09, BRASS, a); }, (b) => { for (const a of [0, Math.PI / 2]) b.box(0, 0, 0, 0.56, 0.03, 0.09, BRASS, a); }];
  // The sofa has drifted off with its owner asleep on it, and its reading lamp still on.
  const sofa: Build[] = [(b) => {
    b.box(0, 0.86, 0.05, 2.3, 0.34, 1.05, PAINT); b.box(0, 1.34, -0.42, 2.3, 0.9, 0.3, PAINT); for (const s of [-1, 1]) { b.box(s * 1.12, 1.12, 0.05, 0.28, 0.6, 1.1, PAINT); b.cyl(s * 1.12, 1.44, 0.05, 0.19, 1.12, PAINT, 8, Math.PI / 2); }
    for (const x of [-0.5, 0.5]) b.box(x, 1.1, 0.1, 0.94, 0.16, 0.86, CREAM);
    for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.45]) b.cyl(x, 0.6, z, 0.07, 0.2, BRASS, 6);
    pad(b, 0, 0.62, 0.05, 0.42);
    b.box(-0.1, 1.33, 0.12, 1.2, 0.34, 0.6, TEAL); b.box(0.62, 1.28, 0.12, 0.5, 0.22, 0.5, INK); b.box(0.88, 1.36, 0.12, 0.16, 0.34, 0.46, PLUM);   // (asleep under a blanket, feet out)
    b.box(-0.78, 1.3, 0.12, 0.4, 0.16, 0.56, PAPER);
    b.cyl(-1.12, 1.9, -0.3, 0.04, 1.4, BRASS, 6); tagged(b, LIT, () => b.cone(-1.0, 2.6, -0.3, 0.34, 0.42, SAFFRON, 8));
    tailLamp(b, -1.27, 1.0, 0.05, 0.04, 0.14, 0.4);
  }, (b) => { b.ico(0, 0, 0, 0.23, SKIN, 1); b.cone(-0.26, 0.1, 0, 0.2, 0.46, VERMILION, 7, 0, 0, 1.2); b.ico(-0.5, 0.18, 0, 0.09, PAPER); }];
  // The bus is a wall of pigeonholes with a commuter in each.
  const bus: Build[] = [(b) => {
    hull(b, [[-5.75, 0.95, 0.85, 3.2], [-5.3, 1.2, 0.6, 3.42], [4.6, 1.2, 0.6, 3.42], [5.35, 1.14, 0.66, 3.2], [5.75, 0.85, 0.85, 2.7]], 1.35, 0.3, CREAM, PAINT, CREAM, PAINT);
    airmail(b, -5.1, 4.5, 1.36, 1.215, 0.2, 22);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
      const x = -4.6 + i * 1.17;
      b.box(x, 2.38, s * 1.205, 0.98, 1.08, 0.04, CREAM); tagged(b, WARM, () => b.box(x, 2.38, s * 1.225, 0.78, 0.88, 0.05, PANE));
      if ((i * 5 + (s > 0 ? 1 : 0)) % 7 < 4) { b.box(x, 2.115, s * 1.26, 0.46, 0.33, 0.03, [INK, VERMILION, PLUM, TEAL][i % 4]); b.box(x, 2.44, s * 1.26, 0.28, 0.32, 0.03, i % 3 ? SKIN : SKIN2); b.box(x, 2.65, s * 1.26, 0.34, 0.1, 0.03, [HAIR, SAFFRON, INK][i % 3]); }
    }
    tagged(b, WARM, () => { b.boxR(5.42, 2.4, 0, 0.1, 1.05, 1.8, PANE, 0, 0, 0.3); for (const s of [-1, 1]) b.box(4.85, 2.38, s * 1.2, 0.7, 0.88, 0.05, PANE); });
    b.box(4.95, 3.5, 0, 0.22, 0.42, 1.7, INK); tagged(b, LIT, () => b.box(5.08, 3.5, 0, 0.05, 0.24, 1.4, SAFFRON));
    for (const x of [-3.2, 0.2]) { b.box(x, 3.5, 0, 1.5, 0.22, 1.3, VERMILION); b.box(x, 3.64, 0, 0.9, 0.14, 0.7, BRASS); }
    for (const x of [-4.1, -0.3, 3.5]) pad(b, x, 0.53, 0, 0.72); lamps(b, 5.62, -5.66, 1.2, 0.78, 0.26);
  }];
  // The noodle cart is a counter under a striped awning, with a bowl as wide as itself on top.
  const noodle: Build[] = [(b) => {
    hull(b, [[-2.6, 0.8, 0.7, 1.4], [-2.3, 0.98, 0.52, 1.5], [2.1, 0.98, 0.52, 1.5], [2.6, 0.7, 0.7, 1.35]], 0.9, 0.2, CREAM, PAINT, KRAFT);
    b.box(-0.5, 1.56, 0, 3.7, 0.1, 2.0, BRASS); tagged(b, WARM, () => b.box(-0.5, 1.95, 0, 3.0, 0.62, 1.1, 0x6a4a34));
    for (const x of [-2.2, 1.2]) for (const s of [-1, 1]) b.box(x, 2.05, s * 0.85, 0.09, 0.98, 0.09, BRASS);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.boxR(-2.24 + i * 0.5, 2.58, s * 0.72, 0.5, 0.07, 0.72, i % 2 ? PAPER : VERMILION, s * 0.42, 0, 0);
    b.lathe("ptBowl", [[0.35, 0], [0.45, 0.08], [0.85, 0.5], [1, 1], [0.9, 1]], -0.5, 2.68, 0, 0.98, 0.78, TEAL, 12);
    b.cyl(-0.5, 3.36, 0, 0.88, 0.1, 0xf6d78a, 12); for (let i = 0; i < 7; i++) b.ico(-0.5 + 0.5 * Math.cos(i * 2.4), 3.46, 0.5 * Math.sin(i * 2.4), 0.26, i % 3 ? 0xf6d78a : 0xe0a850, 0.5);
    for (const z of [-0.1, 0.12]) b.boxR(0.15, 3.85, z, 0.09, 1.5, 0.09, VERMILION, 0, 0, -0.85);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box(-1.9 + i * 0.75, 1.5 - 0.42, s * 1.0, 0.34, 0.34, 0.03, i % 2 ? SAFFRON : PAPER);
    driver(b, 1.6, 1.32, 0, PAPER, PAPER);
    pad(b, 1.4, 0.46, 0, 0.55); pad(b, -1.6, 0.46, 0, 0.55); lamps(b, 2.59, -2.59, 1.05, 0.66);
  }];
  // The barge is a tray of parcels behind a small cab.
  const barge: Build[] = [(b) => {
    hull(b, [[-4.0, 0.95, 0.8, 1.2], [-3.7, 1.18, 0.6, 1.25], [3.3, 1.18, 0.6, 1.25], [4.0, 0.85, 0.75, 1.2]], 0.9, 0.16, CREAM, PAINT, KRAFT);
    airmail(b, -3.6, 3.2, 1.06, 1.19, 0.18, 18);
    hull(b, [[2.0, 0.85, 1.2, 2.5], [2.9, 0.85, 1.2, 2.5], [3.5, 0.7, 1.2, 1.7]], 1.7, 0.16, PAINT, PAINT, CREAM);
    tagged(b, WARM, () => { b.boxR(3.24, 2.08, 0, 0.08, 0.66, 1.3, PANE, 0, 0, 0.62); for (const s of [-1, 1]) b.box(2.5, 2.05, s * 0.86, 0.66, 0.5, 0.04, PANE); });
    // (Its parcels, each tied with string both ways.)
    const parcel = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, s: number, rot = 0) => { b.box(x, y + h / 2, z, w, h, d, c, rot); b.box(x, y + h / 2, z, 0.1, h + 0.05, d + 0.05, s, rot); b.box(x, y + h / 2, z, w + 0.05, h + 0.05, 0.1, s, rot); };
    parcel(-2.9, 1.26, 0.1, 1.4, 1.5, 1.7, KRAFT, STRING); parcel(-1.2, 1.26, -0.35, 1.5, 1.05, 1.2, TEAL, PAPER, 0.08); parcel(-1.3, 1.26, 0.68, 1.1, 0.8, 0.7, SAFFRON, VERMILION);
    parcel(0.6, 1.26, 0, 1.6, 1.85, 1.6, VERMILION, PAPER, -0.05); parcel(-1.3, 2.32, -0.2, 1.0, 0.75, 0.95, PAPER, VERMILION, 0.3); parcel(-2.8, 2.78, 0, 0.8, 0.6, 0.9, APRICOT, INK, -0.2);
    for (const s of [-1, 1]) letter(b, 0.6, 2.2, s * 0.84, 0.8, 0.5);
    for (const x of [-2.7, 0, 2.6]) pad(b, x, 0.53, 0, 0.66); lamps(b, 3.99, -3.99, 1.0, 0.75, 0.22);
  }];

  // ---- the vehicles from 80 m or more ------------------------------------------------------------
  // Each is 28 to 44 triangles: its outline in a few boxes, its colour, its lit windows and its lamps.
  const block = (b: Batch, x0: number, x1: number, y0: number, y1: number, w: number, c: number, tag = 0) => { const put = () => b.box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, 2 * w, c); if (tag) tagged(b, tag, put); else put(); };
  // (A flat oblong, seen from the side d: along x or z, or from under it.)
  const plate = (b: Batch, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, d: [number, number, number], tag: number) => tagged(b, tag || plain, () => {
    const P = d[1] ? [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] : d[0] ? [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]] : [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]];
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) b.tri(P[i][0], P[i][1], P[i][2], P[j][0], P[j][1], P[j][2], P[k][0], P[k][1], P[k][2], c, d);
  });
  const farLamps = (b: Batch, xf: number, xr: number, y: number, w: number) => { plate(b, xf, xf, y - 0.2, y + 0.2, -w, w, PAPER, [1, 0, 0], LIT); plate(b, xr, xr, y - 0.16, y + 0.16, -w, w, 0xd83020, [-1, 0, 0], LIT); };
  const farPads = (b: Batch, y: number, r: number, ...xs: number[]) => { for (const x of xs) plate(b, x - r, x + r, y, y, -r, r, AMBER, [0, -1, 0], LIT); };
  const far: Record<string, Build> = {
    ptLoaf: (b) => { block(b, -1.95, 1.8, 0.5, 2.1, 0.74, PAINT); block(b, -0.55, 0.65, 2.1, 2.65, 0.52, PANE, WARM); farPads(b, 0.45, 0.4, 0.95, -1.05); farLamps(b, 1.84, -1.99, 1.12, 0.55); },
    ptVan: (b) => { block(b, -2.5, 1, 0.5, 2.6, 1, PAINT); block(b, 1, 2.5, 0.52, 1.8, 0.9, PAINT); for (const s of [-1, 1]) plate(b, -1.62, 0.12, 1.25, 2.3, s * 1.04, s * 1.04, PAPER, [0, 0, s], 0); farPads(b, 0.45, 0.5, 1.4, -1.6); farLamps(b, 2.54, -2.54, 0.95, 0.75); },
    ptTaxi: (b) => { block(b, -2.2, 2.1, 0.55, 1.6, 0.86, SAFFRON); block(b, -1.7, 0.7, 1.6, 2.45, 0.7, PANE, WARM); block(b, -1.15, -0.05, 2.5, 3.3, 0.12, PAPER, LIT); farPads(b, 0.45, 0.42, 1.1, -1.3); farLamps(b, 2.14, -2.24, 1.0, 0.6); },
    ptMoped: (b) => { block(b, -1.05, 1.05, 0.68, 1.1, 0.24, PAINT); block(b, -0.45, 0.05, 1.1, 2.45, 0.28, VERMILION); block(b, -0.9, -0.47, 1.36, 2.0, 0.35, KRAFT); farLamps(b, 1.09, -1.09, 0.9, 0.16); },
    ptSofa: (b) => { block(b, -1.25, 1.25, 0.65, 1.4, 0.55, PAINT); b.box(0, 1.55, -0.42, 2.3, 0.5, 0.3, PAINT); tagged(b, LIT, () => b.box(-1.0, 2.6, -0.3, 0.5, 0.36, 0.5, SAFFRON)); },
    ptBus: (b) => { block(b, -5.7, 5.55, 0.62, 3.4, 1.2, PAINT); for (const s of [-1, 1]) plate(b, -5.1, 5.1, 1.95, 2.8, s * 1.24, s * 1.24, PANE, [0, 0, s], WARM); farPads(b, 0.55, 0.6, -4.1, -0.3, 3.5); farLamps(b, 5.6, -5.75, 1.25, 0.95); },
    ptNoodle: (b) => { block(b, -2.6, 2.6, 0.55, 1.5, 0.9, PAINT); block(b, -2.45, 1.45, 2.4, 2.75, 1, VERMILION); block(b, -1.35, 0.35, 2.75, 3.4, 0.8, TEAL); farLamps(b, 2.64, -2.64, 1.05, 0.7); },
    ptBarge: (b) => { block(b, -4, 3.9, 0.6, 1.25, 1.1, PAINT); block(b, 2, 3.4, 1.25, 2.4, 0.8, PAINT); block(b, -3.5, 1.4, 1.25, 2.7, 0.78, KRAFT); farLamps(b, 3.94, -4.04, 1.0, 0.8); },
  };

  // ---- the riders ------------------------------------------------------------------------------
  // The tray everybody sits on, of brass with a turned-up rim. FLOOR is its upper side.
  const FLOOR = -0.94;
  const tray = (b: Batch, half = 0.86) => { b.box(0, FLOOR - 0.05, 0, 2 * half, 0.1, 1.3, BRASS); for (const s of [-1, 1]) { b.box(0, FLOOR + 0.04, s * 0.66, 2 * half, 0.16, 0.07, BRASS); b.box(s * half, FLOOR + 0.04, 0, 0.07, 0.16, 1.34, BRASS); } };
  // A commuter sitting on a cushion, in a coat of the tint, from the feet to the neck.
  function sitting(b: Batch, trousers: number, cushion: number) {
    tray(b); b.box(-0.3, FLOOR + 0.13, 0, 0.72, 0.24, 0.86, cushion);
    b.boxR(-0.32, -0.28, 0, 0.56, 0.98, 0.8, PAINT, 0, 0, -0.06); b.box(-0.34, 0.24, 0, 0.36, 0.14, 0.56, PAINT);
    for (const s of [-1, 1]) { b.box(0.16, -0.6, s * 0.2, 0.74, 0.27, 0.28, trousers); b.boxR(0.52, -0.76, s * 0.2, 0.25, 0.34, 0.22, trousers, 0, 0, 0.2); b.box(0.62, -0.88, s * 0.2, 0.36, 0.14, 0.26, DARK); }
    label(b, -0.36, -0.1, 0.415);
  }
  // A head about its neck, looking along +x.
  function head(b: Batch, skin: number, hair: number) { b.box(0, 0.05, 0, 0.2, 0.14, 0.22, skin); b.ico(0.04, 0.32, 0, 0.32, skin, 1.05); b.box(0.36, 0.28, 0, 0.12, 0.12, 0.12, skin); b.box(-0.12, 0.36, 0, 0.32, 0.36, 0.56, hair); for (const s of [-1, 1]) b.box(0.3, 0.38, s * 0.13, 0.06, 0.09, 0.07, DARK); }
  const bowler = (b: Batch, c: number) => { b.cyl(0, 0.56, 0, 0.4, 0.07, c, 10); b.lathe("ptBowler", [[1, 0], [0.98, 0.5], [0.7, 0.88], [0, 1]], 0, 0.58, 0, 0.29, 0.3, c, 10); b.cyl(0, 0.62, 0, 0.3, 0.07, CREAM, 10); };
  // (Arms reach from the shoulders, the origin, forward to the hands at x = reach.)
  const arms = (b: Batch, reach: number, drop: number) => { for (const s of [-1, 1]) { b.boxR(reach / 2, -drop / 2, s * 0.44, Math.hypot(reach, drop), 0.2, 0.18, PAINT, 0, 0, -Math.atan2(drop, reach)); b.ico(reach, -drop, s * 0.42, 0.11, SKIN); } };

  const reader: Build[] = [(b) => sitting(b, INK, VERMILION), (b) => { head(b, SKIN, HAIR); b.box(0, 0.58, 0, 0.62, 0.12, 0.6, INK); b.box(0.34, 0.55, 0, 0.26, 0.06, 0.5, INK); }, (b) => {
    arms(b, 0.6, 0.22);
    // (The newspaper, open in a V, its headline and picture on the outside.)
    for (const s of [-1, 1]) {
      const turn = s * 0.72, c = Math.cos(turn), n = Math.sin(turn), on = (u: number, y: number, o: number, w: number, h: number, col: number) => b.box(0.84 - Math.abs(n) * u - c * 0, y, s * c * u + s * o, 0.03, h, w, col, -turn);
      on(0.27, 0.02, 0, 0.54, 0.86, PAPER); on(0.27, 0.32, 0.03, 0.42, 0.12, DARK); on(0.27, 0.02, 0.03, 0.36, 0.3, VERMILION); on(0.27, -0.24, 0.03, 0.42, 0.07, DARK);
    }
  }];
  const waiter: Build[] = [(b) => { sitting(b, DARK, TEAL); b.box(0.2, -0.32, 0, 0.6, 0.34, 0.5, STRING); b.box(0.2, -0.13, 0, 0.2, 0.08, 0.1, BRASS); }, (b) => { head(b, SKIN2, HAIR); bowler(b, DARK); }, (b) => { arms(b, 0.44, 0.06); b.box(0.36, 0.0, 0.54, 0.14, 0.24, 0.06, SAFFRON); }];
  const eater: Build[] = [(b) => { sitting(b, PLUM, SAFFRON); b.box(0.0, -0.18, 0, 0.1, 0.56, 0.5, PAPER); }, (b) => { head(b, SKIN, VERMILION); b.ico(-0.2, 0.62, 0, 0.2, VERMILION); }, (b) => {
    // (A sandwich as long as an arm.)
    arms(b, 0.56, 0.1); for (const [y, h, c] of [[0.065, 0.12, 0xd89a4c], [-0.025, 0.06, 0x6f9c3a], [-0.09, 0.07, VERMILION], [-0.1825, 0.115, 0xd89a4c]] as const) b.box(0.62, y, 0, 0.36, h, h === 0.06 ? 0.92 : 0.84, c);
  }];
  // Asleep on his back, a nightcap on, with a large Z coming off him.
  const sleeper: Build[] = [(b) => {
    tray(b, 0.94); b.box(-0.7, FLOOR + 0.16, 0, 0.42, 0.26, 0.8, PAPER); b.box(0.22, FLOOR + 0.26, 0, 1.3, 0.5, 0.86, PAINT); b.box(-0.36, FLOOR + 0.32, 0, 0.18, 0.44, 0.9, CREAM);
    for (const x of [0.05, 0.5]) b.box(x, FLOOR + 0.27, 0, 0.14, 0.52, 0.9, SAFFRON); for (const s of [-1, 1]) b.box(0.82, FLOOR + 0.52, s * 0.18, 0.16, 0.34, 0.2, PLUM);
    label(b, 0.72, FLOOR + 0.26, 0.445, 0.28, 0.22);
  }, (b) => { b.ico(0, 0, 0, 0.29, SKIN, 1); b.box(0.02, 0.3, 0, 0.12, 0.12, 0.12, SKIN); b.cone(-0.16, 0.26, 0, 0.27, 0.66, VERMILION, 8, 0, 0, 0.75); b.ico(-0.42, 0.5, 0, 0.12, PAPER); b.box(0.12, 0.2, 0, 0.1, 0.1, 0.5, INK); },
  (b) => tagged(b, LIT, () => { b.box(0, 0.2, 0, 0.5, 0.11, 0.1, PAPER); b.box(0, -0.2, 0, 0.5, 0.11, 0.1, PAPER); b.boxR(0, 0, 0, 0.56, 0.11, 0.1, PAPER, 0, 0, 0.7); })];
  // A dog, sitting up, his ears back in the draught.
  const dog: Build[] = [(b) => {
    tray(b); const COAT = 0xb8743a, WHITE = 0xfff1dc;
    b.boxR(-0.22, -0.42, 0, 0.62, 1.02, 0.6, COAT, 0, 0, -0.42); b.box(0.12, -0.38, 0, 0.2, 0.56, 0.4, WHITE); b.box(-0.42, -0.74, 0, 0.66, 0.4, 0.76, COAT);
    for (const s of [-1, 1]) { b.box(0.26, -0.62, s * 0.18, 0.2, 0.64, 0.2, COAT); b.box(0.33, -0.88, s * 0.18, 0.3, 0.14, 0.22, WHITE); b.box(-0.1, -0.87, s * 0.34, 0.42, 0.16, 0.2, WHITE); }
    b.boxR(0.1, 0.05, 0, 0.5, 0.14, 0.52, VERMILION, 0, 0, -0.4); label(b, 0.0, -0.16, 0.33, 0.32, 0.24);
  }, (b) => { const COAT = 0xb8743a, WHITE = 0xfff1dc; b.box(0.06, 0.26, 0, 0.54, 0.52, 0.54, COAT); b.box(0.44, 0.16, 0, 0.42, 0.28, 0.34, WHITE); b.box(0.66, 0.28, 0, 0.12, 0.13, 0.16, DARK); b.box(0.5, -0.04, 0.02, 0.2, 0.2, 0.16, 0xf08080); for (const s of [-1, 1]) b.box(0.32, 0.36, s * 0.16, 0.06, 0.12, 0.09, DARK); },
  (b) => { for (const s of [-1, 1]) b.boxR(-0.24, 0, s * 0.33, 0.56, 0.24, 0.1, 0x7a4522, 0, 0, 0); }, (b) => b.boxR(-0.24, 0.12, 0, 0.56, 0.15, 0.15, 0xb8743a, 0, 0, -0.5)];
  // A robot who is a pillar box. A letter goes in and out of its slot as it thinks.
  const robot: Build[] = [(b) => {
    tray(b); b.cyl(0, FLOOR + 0.12, 0, 0.52, 0.22, DARK, 12); b.cyl(0, -0.2, 0, 0.47, 1.1, VERMILION, 12); b.cyl(0, 0.38, 0, 0.55, 0.12, VERMILION, 12); b.lathe("ptDome", [[1, 0], [0.86, 0.55], [0.5, 0.9], [0, 1]], 0, 0.44, 0, 0.5, 0.26, VERMILION, 12);
    b.cyl(0, 0.82, 0, 0.04, 0.34, BRASS, 6); b.box(0.44, 0.02, 0, 0.12, 0.12, 0.5, DARK);
    for (const s of [-1, 1]) { b.box(0.05, -0.3, s * 0.47, 0.42, 0.44, 0.03, CREAM); b.box(0.05, -0.24, s * 0.49, 0.28, 0.06, 0.02, INK); b.box(0.05, -0.36, s * 0.49, 0.28, 0.06, 0.02, INK); }
    tagged(b, LIT, () => { for (const s of [-1, 1]) b.cyl(0.42, 0.22, s * 0.19, 0.1, 0.12, AMBER, 8, 0, Math.PI / 2); b.ico(0, 1.04, 0, 0.1, AMBER); });
  }, (b) => { b.box(0, 0, 0, 0.36, 0.04, 0.4, PAPER); b.box(0.1, 0.03, 0.1, 0.1, 0.02, 0.1, INK); }, (b) => { for (const s of [-1, 1]) { b.boxR(0.2, -0.16, s * 0.6, 0.52, 0.14, 0.14, BRASS, 0, 0, -0.6); b.ico(0.42, -0.32, s * 0.58, 0.14, DARK); } }];
  // A large passenger, who fits the tube as a cork fits a bottle, with a small cup of tea.
  const large: Build[] = [(b) => {
    tray(b); b.lathe("ptLarge", [[0.5, 0], [0.84, 0.12], [1, 0.36], [0.98, 0.56], [0.74, 0.82], [0.34, 1]], -0.02, FLOOR, 0, 0.98, 1.72, PAINT, 12);
    for (const s of [-1, 1]) { b.box(0.66, -0.84, s * 0.3, 0.4, 0.18, 0.28, DARK); b.box(0.12, 0.02, s * 0.93, 0.5, 0.34, 0.03, PAPER); b.box(0.06, 0.06, s * 0.95, 0.26, 0.06, 0.02, INK); b.box(0.06, -0.06, s * 0.95, 0.26, 0.06, 0.02, INK); b.box(0.3, 0.08, s * 0.95, 0.09, 0.12, 0.02, VERMILION); }
    for (const y of [-0.3, 0, 0.3]) b.ico(0.94 - 0.2 * Math.abs(y - 0.1), y, 0, 0.07, BRASS);
  }, (b) => { b.ico(0, 0, 0, 0.29, SKIN, 0.95); b.box(0.28, -0.06, 0, 0.1, 0.09, 0.46, HAIR); b.box(0.32, 0.02, 0, 0.1, 0.1, 0.1, SKIN); b.cyl(-0.02, 0.23, 0, 0.36, 0.05, INK, 10); b.cyl(-0.02, 0.31, 0, 0.2, 0.14, INK, 10); for (const s of [-1, 1]) b.box(0.25, 0.08, s * 0.12, 0.06, 0.07, 0.06, DARK); },
  (b) => { b.boxR(0, 0, 0.42, 0.4, 0.2, 0.2, PAINT, 0, 0.5, 0.2); b.ico(0.18, 0.06, 0.3, 0.1, SKIN); b.cyl(0.26, 0.14, 0.26, 0.1, 0.14, PAPER, 8); }];
  // A visitor from elsewhere, who is three spheres and has paid three fares.
  const visitor: Build[] = [(b) => { tray(b); b.lathe("ptBall", [[0, 0], [0.6, 0.2], [1, 0.5], [0.6, 0.8], [0, 1]], 0, FLOOR, 0, 0.5, 0.86, 0xb58ad0, 10); label(b, 0, -0.52, 0.5); b.ico(0.42, -0.48, 0, 0.12, PAPER); b.box(0.52, -0.48, 0, 0.06, 0.1, 0.1, DARK); },
    (b) => { b.lathe("ptBall", [[0, 0], [0.6, 0.2], [1, 0.5], [0.6, 0.8], [0, 1]], 0, -0.36, 0, 0.42, 0.72, 0x7fc8a0, 10); label(b, 0, 0, 0.42, 0.32, 0.22); b.ico(0.34, 0.02, 0, 0.12, PAPER); b.box(0.44, 0.02, 0, 0.06, 0.1, 0.1, DARK); },
    (b) => { b.lathe("ptBall", [[0, 0], [0.6, 0.2], [1, 0.5], [0.6, 0.8], [0, 1]], 0, -0.29, 0, 0.34, 0.58, 0xf0a060, 10); label(b, 0, -0.02, 0.34, 0.26, 0.18); b.ico(0.27, 0.02, 0, 0.11, PAPER); b.box(0.36, 0.02, 0, 0.06, 0.09, 0.09, DARK); b.cyl(0, 0.27, 0, 0.3, 0.05, INK, 8); b.cyl(0, 0.36, 0, 0.17, 0.16, INK, 8); }];

  // ---- the post --------------------------------------------------------------------------------
  const parcel: Build[] = [(b) => { b.box(0, 0, 0, 0.48, 0.33, 0.33, PAINT); b.box(0, 0, 0, 0.07, 0.35, 0.35, PAPER); b.box(0, 0, 0, 0.5, 0.35, 0.07, PAPER); }];
  const capsule: Build[] = [(b) => { b.cyl(0, 0, 0, 0.19, 0.54, PAPER, 8, 0, Math.PI / 2); for (const s of [-1, 1]) b.cyl(s * 0.26, 0, 0, 0.212, 0.12, VERMILION, 8, 0, Math.PI / 2); }];
  const stick: Build[] = [(b) => { b.boxR(0, 0, 0, 0.9, 0.1, 0.1, STRING, 0, 0, 0.12); b.boxR(0.18, 0.1, 0, 0.28, 0.07, 0.07, STRING, 0, 0, 0.8); b.box(-0.2, 0, 0, 0.16, 0.2, 0.16, PAPER); }];

  return { ...Object.fromEntries(Object.entries(far).map(([id, draw]) => [`${id}Far`, [draw]])), ptLoaf: loaf, ptVan: van, ptTaxi: taxi, ptMoped: moped, ptSofa: sofa, ptBus: bus, ptNoodle: noodle, ptBarge: barge,
    ptReader: inTube(reader), ptWaiter: inTube(waiter), ptEater: inTube(eater), ptSleeper: inTube(sleeper), ptDog: inTube(dog), ptRobot: inTube(robot), ptLarge: inTube(large), ptVisitor: inTube(visitor), ptParcel: inTube(parcel), ptCapsule: inTube(capsule), ptStick: inTube(stick) };
} };
