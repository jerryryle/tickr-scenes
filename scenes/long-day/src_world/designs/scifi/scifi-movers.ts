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
  const PAINT = 0xffffff, { accentA: ORANGE, accentB: YELLOW, ink: INK, teal: TEAL, plum: PLUM, apricot: BLUE, lilac: LILAC, cream: CREAM, brass: METAL, steel: STEEL, white: PAPER, dark: DARK, kraft: CARGO, glass: GLASS, lamp: LAMP, neonA: PINK, neonB: AQUA, neonC: LIME } = PO_LOOK.c;
  const SKIN = 0xe6b48c, SKIN2 = 0xa06a44, HAIR = 0x3a261c, NOODLE = PO_LOOK.windows[1];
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
    const face = (p: number[], q: number[], r: number[], c: number, out: [number, number, number]) => { for (const s of [1, -1]) b.tri(p[0], p[1], s * p[2], q[0], q[1], s * q[2], r[0], r[1], s * r[2], c, [out[0], out[1], s * out[2]], true); };
    for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < 6; k++) {
      const p = R[i][k], q = R[i][k + 1], p2 = R[i + 1][k], q2 = R[i + 1][k + 1], o: [number, number, number] = [0, k === 0 ? -1 : k === 5 ? 1 : k === 1 ? -0.7 : k === 4 ? 0.7 : 0, k === 0 || k === 5 ? 0.01 : 1];
      // (Coming to an end, a face looks that way too.)
      o[0] = Math.sign(p[2] + q[2] - p2[2] - q2[2]) * 0.2;
      face(p, q, q2, col[k], o); face(p, q2, p2, col[k], o);
    }
    for (const [r, d] of [[R[0], -1], [R[R.length - 1], 1]] as const) for (let k = 1; k + 1 < r.length; k++) face(r[0], r[k], r[k + 1], ends, [d, 0, 0]);
  }
  // The light that a vehicle hangs on: a strip along under each side, `z` from the middle, from x0 to x1.
  const glowStrips = (b: Batch, x0: number, x1: number, y: number, z: number, c: number, h = 0.12) => tagged(b, LIT, () => { for (const s of [-1, 1]) b.box((x0 + x1) / 2, y, s * z, x1 - x0, h, 0.16, c); });
  const lamps = (b: Batch, xf: number, xr: number, y: number, z: number, s = 0.2) => { for (const k of [-1, 1]) { headLamp(b, xf, y, k * z, 0.08, s, s * 1.3); tailLamp(b, xr, y, k * z, 0.08, s, s * 1.5); } };
  // An engine that points back, its end at (x, y, z): a dark drum with a disc of light in it.
  const engine = (b: Batch, x: number, y: number, z: number, r: number, c: number, len = 0.3) => { b.cyl(x + len / 2, y, z, r, len, DARK, 10, 0, Math.PI / 2); tagged(b, LIT, () => b.cyl(x, y, z, r * 0.72, 0.06, c, 10, 0, Math.PI / 2)); };
  // A bubble of dark glass, r across and h up from its foot, on a steel collar, with a bright streak where the sky is in it. Somebody's head and
  // shoulders show against its light.
  function bubble(b: Batch, x: number, y: number, z: number, r: number, h: number) {
    tagged(b, WARM, () => b.lathe("ptBubble", [[0.94, 0], [1, 0.2], [0.93, 0.5], [0.7, 0.8], [0.36, 0.96], [0, 1]], x, y, z, r, h, GLASS, 12));
    b.tubeSeg(x, y + 0.02, z, r * 1.03, 0.12, STEEL, 12); b.boxR(x - r * 0.3, y + h * 0.88, z, r * 0.5, 0.05, r * 0.7, PAPER, 0, 0, 0.35);
    const w = 2 * r; b.box(x, y + h * 0.5, z, 0.3, 0.3, w * 0.965, INK); b.box(x, y + h * 0.18, z, 0.5, 0.26, w * 1.015, INK);
  }
  // A fin on each side at `z`: a flat plate whose outline is the points [x, y] of P, leaning out by `lean` for each metre it stands over the first of them.
  function fins(b: Batch, P: readonly (readonly [number, number])[], z: number, c: number, lean = 0, thick = 0.09, sides: readonly number[] = [-1, 1]) {
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cy = P.reduce((a, p) => a + p[1], 0) / P.length;
    for (const s of sides) {
      const at = (i: number, o: number): [number, number, number] => { const [x, y] = P[i % P.length]; return [x, y, s * (z + lean * (y - P[0][1])) + o * thick / 2]; };
      for (const o of [-1, 1]) for (let i = 1; i + 1 < P.length; i++) b.tri(...at(0, o), ...at(i, o), ...at(i + 1, o), c, [0, 0, o], true);
      for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], n: [number, number, number] = [(P[i][0] + q[0]) / 2 - cx, (P[i][1] + q[1]) / 2 - cy, 0]; b.tri(...at(i, -1), ...at(i, 1), ...at(i + 1, 1), c, n, true); b.tri(...at(i, -1), ...at(i + 1, 1), ...at(i + 1, -1), c, n, true); }
    }
  }
  // A lit hoop that lies flat, its foot at y.
  const hoop = (b: Batch, x: number, y: number, z: number, r: number, h: number, c: number, seg = 12) => tagged(b, LIT, () => b.lathe("ptHoop", [[0.76, 0], [1, 0], [1, 1], [0.76, 1], [0.76, 0]], x, y, z, r, h, c, seg));
  // A disc on a side that looks along z towards `s`.
  const disc = (b: Batch, x: number, y: number, z: number, s: number, r: number, c: number, n = 10) => b.poly(Array.from({ length: n }, (_, i) => { const a = s * i / n * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }), null, c);
  // A container that lies along x, its edges cut off, with a dark band round each end and a lit label on each side.
  function container(b: Batch, x0: number, x1: number, y0: number, y1: number, w: number, c: number, lit: number) {
    hull(b, [[x0, w - 0.12, y0 + 0.12, y1 - 0.12], [x0 + 0.14, w, y0, y1], [x1 - 0.14, w, y0, y1], [x1, w - 0.12, y0 + 0.12, y1 - 0.12]], y0, 0.2, c, c, c, DARK);
    for (const x of [x0 + 0.26, x1 - 0.26]) b.box(x, (y0 + y1) / 2, 0, 0.12, y1 - y0 - 0.34, 2 * w + 0.05, DARK);
    tagged(b, LIT, () => b.box((x0 + x1) / 2 + 0.1, (y0 + y1) / 2 + 0.05, 0, (x1 - x0) * 0.36, (y1 - y0) * 0.34, 2 * w + 0.05, lit));
  }
  // An address label tied on, seen from both sides.
  const label = (b: Batch, x: number, y: number, z: number, w = 0.36, h = 0.25) => { for (const s of [-1, 1]) { b.box(x, y, s * z, w, h, 0.02, PAPER); b.box(x - w * 0.1, y + h * 0.12, s * (z + 0.012), w * 0.55, h * 0.16, 0.01, INK); b.box(x - w * 0.1, y - h * 0.2, s * (z + 0.012), w * 0.55, h * 0.16, 0.01, INK); b.box(x + w * 0.35, y + h * 0.18, s * (z + 0.012), w * 0.18, h * 0.32, 0.01, ORANGE); } };
  // The driver of an open vehicle, sitting with the hips at (x, y, z), in a round helmet.
  function driver(b: Batch, x: number, y: number, z: number, coat: number, helmet: number) {
    b.box(x, y + 0.3, z, 0.36, 0.62, 0.5, coat); b.box(x + 0.26, y + 0.05, z, 0.5, 0.18, 0.36, INK); b.box(x + 0.5, y - 0.14, z, 0.16, 0.44, 0.34, INK);
    for (const s of [-1, 1]) b.boxR(x + 0.3, y + 0.34, z + s * 0.27, 0.5, 0.13, 0.13, coat, 0, 0, -0.2);
    b.lathe("ptHelmet", [[0.6, 0], [1, 0.3], [0.92, 0.7], [0.5, 0.95], [0, 1]], x + 0.02, y + 0.62, z, 0.31, 0.58, helmet, 8); b.box(x + 0.2, y + 0.9, z, 0.24, 0.19, 0.42, DARK);
  }

  // ---- the vehicles ----------------------------------------------------------------------------
  // The runabout is a teardrop with a bubble for its driver, two swept fins and an engine between them.
  const loaf: Build[] = [(b) => {
    b.pod("ptTear", [[0.42, 0], [0.7, 0.07], [0.93, 0.25], [1, 0.5], [0.92, 0.74], [0.62, 0.92], [0, 1]], -1.8, 1.14, 0, 3.72, 0.58, 0.87, PAINT, 12);
    b.box(-0.1, 0.62, 0, 2.5, 0.16, 1.1, DARK); glowStrips(b, -1.2, 1.0, 0.54, 0.5, AQUA);
    bubble(b, 0.35, 1.52, 0, 0.68, 0.98);
    fins(b, [[-0.55, 1.45], [-1.6, 1.2], [-2.0, 2.45], [-1.7, 2.5]], 0.5, CREAM, 0.28); engine(b, -1.95, 1.18, 0, 0.36, AQUA);
    for (const s of [-1, 1]) { headLamp(b, 1.55, 1.14, s * 0.4, 0.12, 0.2, 0.26); tailLamp(b, -1.86, 2.42, s * 0.79, 0.34, 0.16, 0.16); }
  }];
  // The freight van is one long container on two skids, with a low nose that is mostly windscreen.
  const van: Build[] = [(b) => {
    hull(b, [[-2.5, 0.8, 0.95, 2.4], [-2.3, 1.0, 0.75, 2.62], [0.7, 1.0, 0.75, 2.62], [0.95, 0.86, 0.85, 2.46]], 1.2, 0.36, PAINT, PAINT, PAINT, DARK);
    hull(b, [[0.8, 0.94, 0.7, 1.95], [1.5, 0.92, 0.7, 1.9], [2.25, 0.8, 0.72, 1.3], [2.52, 0.55, 0.8, 1.12]], 1.05, 0.26, PAINT, PAINT, PAINT);
    tagged(b, WARM, () => hull(b, [[1.2, 0.965, 1.32, 2.12], [1.62, 0.92, 1.3, 2.02], [2.24, 0.74, 1.24, 1.42]], 1.3, 0.2, GLASS, GLASS, GLASS));
    for (const x of [-1.95, 0.4]) hull(b, [[x - 0.09, 1.04, 0.72, 2.66], [x + 0.09, 1.04, 0.72, 2.66]], 1.2, 0.37, DARK, DARK, DARK);
    tagged(b, LIT, () => b.box(-0.78, 1.78, 0, 1.4, 0.66, 2.05, LAMP)); for (const [x, w] of [[-1.25, 0.16], [-1.0, 0.07], [-0.82, 0.16], [-0.58, 0.07], [-0.36, 0.2]]) b.box(x, 1.78, 0, w, 0.42, 2.09, INK);   // (its label, a block of bars)
    for (const s of [-1, 1]) b.pod("ptSkid", [[0.7, 0], [1, 0.08], [1, 0.85], [0, 1]], -2.3, 0.6, s * 0.74, 4.3, 0.2, 0.24, DARK, 6);
    glowStrips(b, -1.9, 1.5, 0.42, 0.74, LIME);
    b.box(-2.52, 1.66, 0, 0.08, 1.0, 1.1, STEEL); for (const s of [-1, 1]) { tailLamp(b, -2.54, 1.66, s * 0.72, 0.1, 0.9, 0.16); headLamp(b, 2.42, 0.96, s * 0.42, 0.1, 0.2, 0.3); }
  }];
  // The taxi is a flat saucer of a car with a band of squares round it, and a lit hoop over its bubble that says it is for hire.
  const taxi: Build[] = [(b) => {
    b.pod("ptDisc", [[0, 0], [0.5, 0.05], [0.84, 0.22], [1, 0.5], [0.84, 0.78], [0.5, 0.95], [0, 1]], -2.2, 1.14, 0, 4.4, 0.48, 0.9, YELLOW, 12);
    for (let i = 0; i < 8; i++) { const x = -1.68 + i * 0.48, r = i === 0 || i === 7 ? 0.6 : i === 1 || i === 6 ? 0.8 : i === 2 || i === 5 ? 0.89 : 0.92; b.box(x, 1.07 + (i % 2) * 0.15, 0, 0.3, 0.15, 2 * r, INK); }
    b.box(-0.05, 0.62, 0, 2.6, 0.14, 1.1, DARK); glowStrips(b, -1.25, 1.15, 0.54, 0.5, PINK);
    bubble(b, -0.1, 1.5, 0, 0.76, 0.98);
    hoop(b, -0.1, 2.86, 0, 0.8, 0.18, PINK); for (const s of [-1, 1]) b.boxR(-0.35, 2.5, s * 0.56, 0.08, 0.86, 0.08, STEEL, 0, 0, 0.1);
    fins(b, [[-1.15, 1.42], [-1.8, 1.2], [-2.2, 1.85], [-2.0, 1.95]], 0.34, YELLOW, 0.5); lamps(b, 1.95, -2.02, 1.14, 0.3, 0.2);
  }];
  // The hoverbike is a spear with a fan at each end, and a courier with three canisters on it.
  const moped: Build[] = [(b) => {
    for (const x of [0.72, -0.72]) { b.tubeSeg(x, 0.78, 0, 0.36, 0.2, PAINT, 10); b.tubeSeg(x, 0.78, 0, 0.3, 0.18, DARK, 10); hoop(b, x, 0.6, 0, 0.35, 0.09, AQUA, 8); }
    b.pod("ptSpear", [[0.5, 0], [1, 0.15], [1, 0.6], [0, 1]], -0.95, 1.04, 0, 1.95, 0.17, 0.2, PAINT, 6); b.boxR(0.42, 1.36, 0, 0.1, 0.62, 0.2, PAINT, 0, 0, 0.35); b.box(0.36, 1.66, 0, 0.08, 0.08, 0.72, METAL);
    fins(b, [[-0.55, 1.1], [-0.98, 1.05], [-1.06, 1.6], [-0.9, 1.62]], 0, PAINT, 0, 0.08, [1]);
    driver(b, -0.24, 1.2, 0, INK, YELLOW);
    b.box(-0.6, 1.56, 0, 0.3, 0.5, 0.72, CARGO); for (const z of [-0.23, 0, 0.23]) { tagged(b, LIT, () => b.box(-0.6, 1.92, z, 0.16, 0.26, 0.16, LIME)); b.box(-0.6, 2.07, z, 0.18, 0.06, 0.18, DARK); }
    headLamp(b, 0.82, 1.12, 0, 0.12, 0.18, 0.2); tailLamp(b, -1.0, 1.1, 0, 0.08, 0.16, 0.26);
  }, (b) => { for (const a of [0, Math.PI / 2]) b.box(0, 0, 0, 0.56, 0.03, 0.09, STEEL, a); }, (b) => { for (const a of [0, Math.PI / 2]) b.box(0, 0, 0, 0.56, 0.03, 0.09, STEEL, a); }];
  // The sofa has drifted off on its hover sled with its owner asleep on it, its engine still running and its reading lamp still on. Its back is
  // lower than the sleeper, who shows over it from behind.
  const sofa: Build[] = [(b) => {
    b.pod("ptSkid", [[0.7, 0], [1, 0.08], [1, 0.85], [0, 1]], -1.22, 0.7, 0.02, 2.5, 0.17, 0.56, STEEL, 8); hoop(b, 0, 0.44, 0.02, 0.6, 0.13, AQUA, 10); headLamp(b, 1.14, 0.7, 0.02, 0.1, 0.16, 0.3);
    for (const z of [-0.3, 0.34]) engine(b, -1.3, 0.72, z, 0.2, AQUA, 0.2);
    b.box(0, 0.98, 0.05, 2.1, 0.26, 1.0, PAINT); b.boxR(0, 1.24, -0.46, 2.0, 0.42, 0.2, PAINT, -0.12, 0, 0); b.cyl(0, 1.46, -0.5, 0.13, 2.1, CREAM, 8, 0, Math.PI / 2);
    for (const x of [-0.5, 0, 0.5]) b.box(x, 1.22, -0.575, 0.06, 0.4, 0.05, INK);
    for (const s of [-1, 1]) { b.box(s * 1.08, 1.12, 0.03, 0.2, 0.4, 1.0, PAINT); b.cyl(s * 1.1, 1.34, 0.03, 0.17, 1.1, CREAM, 8, Math.PI / 2); }
    fins(b, [[-0.75, 0.92], [-1.2, 0.85], [-1.33, 1.6], [-1.16, 1.62]], 0.6, YELLOW);
    b.box(-0.1, 1.36, 0.08, 1.2, 0.5, 0.6, LILAC); b.box(0.22, 1.42, 0.08, 0.14, 0.42, 0.62, YELLOW); b.box(0.62, 1.32, 0.08, 0.5, 0.34, 0.5, LILAC); b.box(0.92, 1.52, 0.08, 0.16, 0.42, 0.42, INK);   // (asleep under a blanket, feet up)
    b.box(-0.8, 1.3, 0.1, 0.36, 0.2, 0.6, PAPER);
    b.boxR(-1.17, 2.0, -0.3, 0.07, 1.2, 0.07, METAL, 0, 0, 0.06); b.boxR(-1.06, 2.64, -0.3, 0.42, 0.07, 0.07, METAL, 0, 0, 0.35); tagged(b, LIT, () => b.ico(-0.84, 2.6, -0.3, 0.2, LAMP));
  }, (b) => { b.ico(0, 0, 0, 0.23, SKIN, 1); b.cone(-0.22, 0.2, 0, 0.21, 0.46, PINK, 7, 0, 0, 0.9); b.ico(-0.42, 0.36, 0, 0.1, PAPER); }];
  // The bus is a tube with a glass nose, round portholes with a commuter in each, a lit sign along its back and an engine on each side of its tail.
  const bus: Build[] = [(b) => {
    b.pod("ptBus", [[0.4, 0], [0.8, 0.02], [1, 0.08], [1, 0.9], [0.93, 1]], -5.55, 1.98, 0, 10.1, 1.3, 1.16, PAINT, 14);
    tagged(b, WARM, () => b.pod("ptNose", [[0.98, 0], [0.9, 0.35], [0.66, 0.7], [0.34, 0.92], [0, 1]], 4.5, 1.98, 0, 1.24, 1.16, 1.04, GLASS, 14)); b.cyl(4.55, 1.98, 0, 1.0, 0.14, STEEL, 14, 0, Math.PI / 2); b.box(5.0, 1.62, 0, 0.36, 0.7, 1.6, INK);
    b.box(-0.4, 0.78, 0, 9.0, 0.32, 1.5, DARK); glowStrips(b, -4.6, 3.8, 0.62, 0.74, AQUA, 0.16);
    b.box(-0.45, 1.3, 0, 9.0, 0.16, 2.13, CREAM);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const x = -4.0 + i * 1.28, z = s * 1.2;
      b.tubeSeg(x, 2.2, s * 1.1, 0.5, 0.2, STEEL, 10, Math.PI / 2); tagged(b, WARM, () => disc(b, x, 2.2, z - s * 0.02, s, 0.48, GLASS));
      if ((i * 5 + (s > 0 ? 1 : 0)) % 7 < 5) { b.poly([[x - s * 0.27, 1.82, z], [x + s * 0.27, 1.82, z], [x + s * 0.16, 2.1, z], [x - s * 0.16, 2.1, z]], null, [INK, PLUM, TEAL][i % 3]); disc(b, x, 2.26, z + s * 0.01, s, 0.18, i % 3 ? SKIN : SKIN2, 6); }
    }
    fins(b, [[-3.4, 3.2], [-5.0, 3.0], [-5.7, 3.7], [-5.2, 3.7]], 0, YELLOW, 0, 0.16, [1]); for (const s of [-1, 1]) engine(b, -5.68, 1.5, s * 0.62, 0.36, AQUA, 1.0);
    b.box(0.2, 3.34, 0, 5.4, 0.3, 0.5, DARK); tagged(b, LIT, () => { b.box(0.2, 3.36, 0, 5.0, 0.16, 0.54, LIME); b.box(2.92, 3.36, 0, 0.06, 0.2, 0.4, LIME); });
    for (const s of [-1, 1]) { tailLamp(b, -5.6, 2.36, s * 0.5, 0.1, 0.3, 0.44); headLamp(b, 5.3, 1.24, s * 0.62, 0.14, 0.24, 0.34); }
  }];
  // The noodle bar is a counter under a saucer, with the vat on top of the saucer and a bent flue that steams.
  const noodle: Build[] = [(b) => {
    b.pod("ptDisc", [[0, 0], [0.5, 0.05], [0.84, 0.22], [1, 0.5], [0.84, 0.78], [0.5, 0.95], [0, 1]], -2.6, 1.06, 0, 5.2, 0.5, 0.98, PAINT, 12); b.box(-0.3, 0.52, 0, 3.0, 0.14, 1.1, DARK); glowStrips(b, -1.6, 1.0, 0.44, 0.5, AQUA);
    b.box(-0.5, 1.56, 0, 2.9, 0.12, 2.0, STEEL); tagged(b, WARM, () => b.cyl(-0.5, 2.04, 0, 0.6, 0.86, GLASS, 10)); for (const s of [-1, 1]) b.box(-0.5, 1.95, s * 0.56, 0.4, 0.62, 0.12, PAPER);
    hoop(b, -0.5, 2.42, 0, 1.04, 0.14, PINK, 14); b.lathe("ptCanopy", [[1, 0], [0.92, 0.35], [0.55, 0.8], [0, 1]], -0.5, 2.54, 0, 1.05, 0.42, ORANGE, 14);
    b.cyl(-0.5, 3.12, 0, 0.5, 0.56, STEEL, 10); tagged(b, LIT, () => b.cyl(-0.5, 3.12, 0, 0.52, 0.26, NOODLE, 10)); b.lathe("ptBubble", [[0.94, 0], [1, 0.2], [0.93, 0.5], [0.7, 0.8], [0.36, 0.96], [0, 1]], -0.5, 3.4, 0, 0.5, 0.32, STEEL, 10);
    b.cyl(-1.12, 3.1, 0, 0.12, 0.9, METAL, 8); b.boxR(-1.24, 3.6, 0, 0.44, 0.22, 0.22, METAL, 0, 0, -0.5); for (const [x, y, r] of [[-1.55, 3.86, 0.2], [-1.86, 4.06, 0.26]]) b.ico(x, y, 0, r, PAPER, 0.85);
    for (const x of [-1.75, 0.75]) for (const s of [-1, 1]) { b.box(x, 1.72, s * 0.72, 0.16, 0.22, 0.16, INK); tagged(b, LIT, () => b.box(x, 1.9, s * 0.72, 0.22, 0.16, 0.22, LIME)); }
    driver(b, 1.35, 1.32, 0, PAPER, YELLOW); b.boxR(1.98, 1.62, 0, 0.08, 0.5, 1.1, GLASS, 0, 0, 0.6);
    lamps(b, 2.42, -2.45, 1.06, 0.26);
  }];
  // The barge is a tray of containers behind a bubble, on two long engines.
  const barge: Build[] = [(b) => {
    hull(b, [[-3.9, 0.9, 0.92, 1.24], [-3.6, 1.16, 0.84, 1.28], [2.9, 1.16, 0.84, 1.28], [3.95, 0.6, 0.94, 1.24]], 1.0, 0.12, PAINT, PAINT, METAL);
    for (const s of [-1, 1]) { b.pod("ptSkid", [[0.7, 0], [1, 0.08], [1, 0.85], [0, 1]], -3.7, 0.72, s * 0.78, 6.4, 0.26, 0.32, DARK, 8); tagged(b, LIT, () => b.cyl(-3.74, 0.72, s * 0.78, 0.2, 0.08, LIME, 8, 0, Math.PI / 2)); }
    glowStrips(b, -3.0, 2.0, 0.48, 0.78, LIME);
    hull(b, [[1.75, 0.8, 1.28, 1.75], [2.0, 0.88, 1.28, 1.86], [3.0, 0.84, 1.26, 1.8], [3.6, 0.5, 1.24, 1.4]], 1.3, 0.2, PAINT, PAINT, PAINT); bubble(b, 2.45, 1.8, 0, 0.74, 0.92);
    container(b, -3.7, -2.0, 1.3, 2.7, 1.0, TEAL, LIME); container(b, -1.85, -0.15, 1.3, 2.3, 1.05, YELLOW, PINK); container(b, 0.0, 1.5, 1.3, 2.9, 1.0, BLUE, LIME); container(b, -1.65, -0.45, 2.33, 3.25, 0.8, LILAC, PINK);
    for (const s of [-1, 1]) { tailLamp(b, -3.93, 1.1, s * 0.55, 0.1, 0.22, 0.6); headLamp(b, 3.72, 1.1, s * 0.4, 0.12, 0.2, 0.3); }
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
  // (The light under it, as a line along each side.)
  const farGlow = (b: Batch, x0: number, x1: number, y: number, z: number, c: number) => { for (const s of [-1, 1]) plate(b, x0, x1, y - 0.1, y + 0.1, s * z, s * z, c, [0, 0, s], LIT); };
  // (A body or a bubble with a slanting nose and tail: from x0 to x1 at its foot, and from x2 to x3 at its top.)
  const wedge = (b: Batch, x0: number, x1: number, x2: number, x3: number, y0: number, y1: number, w: number, c: number, tag = 0) => tagged(b, tag || plain, () => fins(b, [[x0, y0], [x1, y0], [x3, y1], [x2, y1]], 0, c, 0, 2 * w, [1]));
  const far: Record<string, Build> = {
    ptLoaf: (b) => { wedge(b, -1.8, 1.85, -1.5, 1.0, 0.75, 1.6, 0.74, PAINT); wedge(b, -0.3, 1.0, 0.0, 0.7, 1.6, 2.45, 0.56, GLASS, WARM); fins(b, [[-0.6, 1.4], [-1.6, 1.3], [-2.0, 2.45]], 0, CREAM, 0, 1.2, [1]); farGlow(b, -1.2, 1.0, 0.62, 0.76, AQUA); farLamps(b, 1.86, -1.84, 1.1, 0.5); },
    ptVan: (b) => { block(b, -2.5, 0.95, 0.75, 2.6, 1, PAINT); wedge(b, 0.95, 2.5, 0.95, 1.6, 0.72, 2.0, 0.9, PAINT); tagged(b, LIT, () => b.box(-0.78, 1.78, 0, 1.4, 0.66, 2.05, LAMP)); farGlow(b, -2.0, 1.5, 0.56, 0.98, LIME); farLamps(b, 2.54, -2.54, 0.95, 0.75); },
    ptTaxi: (b) => { wedge(b, -1.4, 1.4, -2.1, 2.1, 0.7, 1.15, 0.8, YELLOW); wedge(b, -2.1, 2.1, -1.2, 1.2, 1.15, 1.6, 0.8, YELLOW); wedge(b, -0.8, 0.6, -0.5, 0.3, 1.6, 2.45, 0.62, GLASS, WARM); tagged(b, LIT, () => b.box(-0.1, 2.95, 0, 1.5, 0.18, 1.4, PINK)); farLamps(b, 2.12, -2.12, 1.14, 0.5); },
    ptMoped: (b) => { block(b, -1.05, 1.05, 0.68, 1.1, 0.24, PAINT); block(b, -0.45, 0.05, 1.1, 2.35, 0.28, YELLOW); tagged(b, LIT, () => b.box(-0.62, 1.9, 0, 0.26, 0.36, 0.62, LIME)); farLamps(b, 1.09, -1.09, 0.9, 0.16); },
    ptSofa: (b) => { block(b, -1.25, 1.25, 0.6, 1.35, 0.55, PAINT); b.box(0, 1.5, 0.05, 1.7, 0.3, 0.5, LILAC); tagged(b, LIT, () => b.box(-0.9, 2.6, -0.3, 0.4, 0.36, 0.4, LAMP)); },
    ptBus: (b) => { block(b, -5.6, 4.6, 0.75, 3.25, 1.1, PAINT); wedge(b, 4.6, 5.6, 4.6, 5.0, 1.0, 3.0, 1.0, GLASS, WARM); for (const s of [-1, 1]) plate(b, -4.5, 4.2, 1.8, 2.6, s * 1.14, s * 1.14, GLASS, [0, 0, s], WARM); farGlow(b, -4.6, 3.8, 0.72, 1.14, AQUA); plate(b, -5.62, -5.62, 2.1, 2.5, -0.9, 0.9, 0xd83020, [-1, 0, 0], LIT); },
    ptNoodle: (b) => { block(b, -2.5, 2.5, 0.65, 1.55, 0.85, PAINT); wedge(b, -1.6, 0.6, -1.0, 0.0, 2.45, 2.95, 1, ORANGE); tagged(b, LIT, () => b.box(-0.5, 3.15, 0, 0.9, 0.5, 0.9, NOODLE)); farLamps(b, 2.54, -2.54, 1.05, 0.5); },
    ptBarge: (b) => { block(b, -3.9, 3.9, 0.6, 1.28, 1.05, PAINT); wedge(b, 1.7, 3.3, 2.0, 2.9, 1.28, 2.6, 0.72, GLASS, WARM); block(b, -3.7, 1.5, 1.28, 2.6, 0.95, TEAL); farGlow(b, -3.0, 2.0, 0.7, 1.08, LIME); farLamps(b, 3.94, -3.94, 1.0, 0.8); },
  };

  // ---- the riders ------------------------------------------------------------------------------
  // The tray everybody sits on, of brass with a turned-up rim. FLOOR is its upper side.
  const FLOOR = -0.94;
  const tray = (b: Batch, half = 0.86) => { b.box(0, FLOOR - 0.05, 0, 2 * half, 0.1, 1.3, METAL); for (const s of [-1, 1]) { b.box(0, FLOOR + 0.04, s * 0.66, 2 * half, 0.16, 0.07, METAL); b.box(s * half, FLOOR + 0.04, 0, 0.07, 0.16, 1.34, METAL); } };
  // A commuter sitting on a cushion, in a coat of the tint, from the feet to the neck.
  function sitting(b: Batch, trousers: number, cushion: number) {
    tray(b); b.box(-0.3, FLOOR + 0.13, 0, 0.72, 0.24, 0.86, cushion);
    b.boxR(-0.32, -0.28, 0, 0.56, 0.98, 0.8, PAINT, 0, 0, -0.06); b.box(-0.34, 0.24, 0, 0.36, 0.14, 0.56, PAINT);
    for (const s of [-1, 1]) { b.box(0.16, -0.6, s * 0.2, 0.74, 0.27, 0.28, trousers); b.boxR(0.52, -0.76, s * 0.2, 0.25, 0.34, 0.22, trousers, 0, 0, 0.2); b.box(0.62, -0.88, s * 0.2, 0.36, 0.14, 0.26, DARK); }
    label(b, -0.36, -0.1, 0.415);
  }
  // A head about its neck, looking along +x.
  function head(b: Batch, skin: number, hair: number) { b.box(0, 0.05, 0, 0.2, 0.14, 0.22, skin); b.ico(0.04, 0.32, 0, 0.32, skin, 1.05); b.box(0.36, 0.28, 0, 0.12, 0.12, 0.12, skin); b.box(-0.12, 0.36, 0, 0.32, 0.36, 0.56, hair); for (const s of [-1, 1]) b.box(0.3, 0.38, s * 0.13, 0.06, 0.09, 0.07, DARK); }
  const helmet = (b: Batch, c: number) => { b.lathe("ptRiderHelmet", [[1, 0], [0.98, 0.45], [0.7, 0.85], [0, 1]], -0.03, 0.3, 0, 0.4, 0.42, c, 10); b.tubeSeg(-0.03, 0.34, 0, 0.42, 0.08, DARK, 10); };
  // (Arms reach from the shoulders, the origin, forward to the hands at x = reach.)
  const arms = (b: Batch, reach: number, drop: number) => { for (const s of [-1, 1]) { b.boxR(reach / 2, -drop / 2, s * 0.44, Math.hypot(reach, drop), 0.2, 0.18, PAINT, 0, 0, -Math.atan2(drop, reach)); b.ico(reach, -drop, s * 0.42, 0.11, SKIN); } };

  const reader: Build[] = [(b) => sitting(b, INK, ORANGE), (b) => { head(b, SKIN, HAIR); b.box(-0.02, 0.56, 0, 0.56, 0.16, 0.58, INK); tagged(b, LIT, () => b.box(0.3, 0.52, 0, 0.12, 0.09, 0.5, AQUA)); }, (b) => {
    // (The slate, as wide as the arms reach, its page on both sides.)
    arms(b, 0.6, 0.22); b.boxR(0.74, 0.06, 0, 0.06, 0.74, 1.0, DARK, 0, 0, 0.15); tagged(b, LIT, () => b.boxR(0.74, 0.06, 0, 0.09, 0.62, 0.88, AQUA, 0, 0, 0.15));
    for (const [y, w] of [[0.24, 0.6], [0.08, 0.68], [-0.08, 0.4]]) b.boxR(0.74 - (y - 0.06) * 0.15, y, 0, 0.12, 0.07, w, INK, 0, 0, 0.15);
  }];
  const waiter: Build[] = [(b) => { sitting(b, DARK, TEAL); b.box(0.2, -0.32, 0, 0.6, 0.34, 0.5, CARGO); b.box(0.2, -0.32, 0, 0.62, 0.08, 0.52, DARK); tagged(b, LIT, () => b.box(0.2, -0.24, 0, 0.2, 0.12, 0.53, LIME)); }, (b) => { head(b, SKIN2, HAIR); helmet(b, ORANGE); }, (b) => { arms(b, 0.44, 0.06); tagged(b, LIT, () => b.box(0.36, 0.0, 0.54, 0.16, 0.24, 0.06, LIME)); }];
  const eater: Build[] = [(b) => { sitting(b, PLUM, YELLOW); b.box(0.0, -0.18, 0, 0.1, 0.56, 0.5, PAPER); }, (b) => { head(b, SKIN, ORANGE); b.ico(-0.2, 0.62, 0, 0.2, ORANGE); }, (b) => {
    // (A sandwich as long as an arm.)
    arms(b, 0.56, 0.1); for (const [y, h, c] of [[0.065, 0.12, 0xd89a4c], [-0.025, 0.06, 0x6f9c3a], [-0.09, 0.07, ORANGE], [-0.1825, 0.115, 0xd89a4c]] as const) b.box(0.62, y, 0, 0.36, h, h === 0.06 ? 0.92 : 0.84, c);
  }];
  // Asleep on his back, a nightcap on, with a large Z coming off him.
  const sleeper: Build[] = [(b) => {
    tray(b, 0.94); b.box(-0.7, FLOOR + 0.16, 0, 0.42, 0.26, 0.8, PAPER); b.box(0.22, FLOOR + 0.26, 0, 1.3, 0.5, 0.86, PAINT); b.box(-0.36, FLOOR + 0.32, 0, 0.18, 0.44, 0.9, CREAM);
    for (const x of [0.05, 0.5]) b.box(x, FLOOR + 0.27, 0, 0.14, 0.52, 0.9, YELLOW); for (const s of [-1, 1]) b.box(0.82, FLOOR + 0.52, s * 0.18, 0.16, 0.34, 0.2, PLUM);
    label(b, 0.72, FLOOR + 0.26, 0.445, 0.28, 0.22);
  }, (b) => { b.ico(0, 0, 0, 0.29, SKIN, 1); b.box(0.02, 0.3, 0, 0.12, 0.12, 0.12, SKIN); b.cone(-0.16, 0.26, 0, 0.27, 0.66, ORANGE, 8, 0, 0, 0.75); b.ico(-0.42, 0.5, 0, 0.12, PAPER); b.box(0.12, 0.2, 0, 0.1, 0.1, 0.5, INK); },
  (b) => tagged(b, LIT, () => { b.box(0, 0.2, 0, 0.5, 0.11, 0.1, PAPER); b.box(0, -0.2, 0, 0.5, 0.11, 0.1, PAPER); b.boxR(0, 0, 0, 0.56, 0.11, 0.1, PAPER, 0, 0, 0.7); })];
  // A dog, sitting up, his ears back in the draught.
  const dog: Build[] = [(b) => {
    tray(b); const COAT = 0xb8743a, WHITE = 0xfff1dc;
    b.boxR(-0.22, -0.42, 0, 0.62, 1.02, 0.6, COAT, 0, 0, -0.42); b.box(0.12, -0.38, 0, 0.2, 0.56, 0.4, WHITE); b.box(-0.42, -0.74, 0, 0.66, 0.4, 0.76, COAT);
    for (const s of [-1, 1]) { b.box(0.26, -0.62, s * 0.18, 0.2, 0.64, 0.2, COAT); b.box(0.33, -0.88, s * 0.18, 0.3, 0.14, 0.22, WHITE); b.box(-0.1, -0.87, s * 0.34, 0.42, 0.16, 0.2, WHITE); }
    b.boxR(0.1, 0.05, 0, 0.5, 0.14, 0.52, ORANGE, 0, 0, -0.4); label(b, 0.0, -0.16, 0.33, 0.32, 0.24);
  }, (b) => { const COAT = 0xb8743a, WHITE = 0xfff1dc; b.box(0.06, 0.26, 0, 0.54, 0.52, 0.54, COAT); b.box(0.44, 0.16, 0, 0.42, 0.28, 0.34, WHITE); b.box(0.66, 0.28, 0, 0.12, 0.13, 0.16, DARK); b.box(0.5, -0.04, 0.02, 0.2, 0.2, 0.16, 0xf08080); for (const s of [-1, 1]) b.box(0.32, 0.36, s * 0.16, 0.06, 0.12, 0.09, DARK); },
  (b) => { for (const s of [-1, 1]) b.boxR(-0.24, 0, s * 0.33, 0.56, 0.24, 0.1, 0x7a4522, 0, 0, 0); }, (b) => b.boxR(-0.24, 0.12, 0, 0.56, 0.15, 0.15, 0xb8743a, 0, 0, -0.5)];
  // The intake robot, a squat steel drum with one large eye and one small one. A capsule goes in and out of its lit slot as it thinks.
  const robot: Build[] = [(b) => {
    tray(b); b.cyl(0, FLOOR + 0.1, 0, 0.5, 0.18, DARK, 12); b.cyl(0, -0.46, 0, 0.64, 0.62, STEEL, 12); b.cyl(0, -0.68, 0, 0.66, 0.12, ORANGE, 12); b.cyl(0, -0.04, 0, 0.58, 0.24, DARK, 12); b.lathe("ptLid", [[1, 0], [1, 0.6], [0.8, 0.86], [0.4, 1], [0, 1]], 0, 0.08, 0, 0.64, 0.5, STEEL, 12);
    b.cyl(-0.1, 0.72, 0.2, 0.04, 0.36, DARK, 6);
    for (const [z, y, d] of [[-0.2, 0.33, 0.28], [0.22, 0.25, 0.14]]) { b.box(0.58, y, z, 0.12, d + 0.1, d + 0.1, DARK); tagged(b, LIT, () => b.box(0.63, y, z, 0.05, d, d, LAMP)); b.box(0.66, y, z, 0.02, d * 0.45, d * 0.45, DARK); }
    tagged(b, LIT, () => { b.box(0.46, -0.02, 0, 0.24, 0.13, 0.7, AQUA); b.ico(-0.1, 0.92, 0.2, 0.1, PINK); });
  }, (b) => { tagged(b, LIT, () => b.box(0.06, -0.04, 0, 0.34, 0.13, 0.34, LIME)); b.box(0.18, -0.04, 0, 0.06, 0.15, 0.36, DARK); }, (b) => { for (const s of [-1, 1]) { b.boxR(0.2, -0.26, s * 0.7, 0.52, 0.14, 0.14, METAL, 0, 0, -0.6); b.ico(0.42, -0.42, s * 0.68, 0.14, DARK); } }];
  // A large passenger, who fits the tube as a cork fits a bottle, with a small cup of tea.
  const large: Build[] = [(b) => {
    tray(b); b.lathe("ptLarge", [[0.5, 0], [0.84, 0.12], [1, 0.36], [0.98, 0.56], [0.74, 0.82], [0.34, 1]], -0.02, FLOOR, 0, 0.98, 1.72, PAINT, 12);
    for (const s of [-1, 1]) { b.box(0.66, -0.84, s * 0.3, 0.4, 0.18, 0.28, DARK); b.box(0.12, 0.02, s * 0.93, 0.5, 0.34, 0.03, PAPER); b.box(0.06, 0.06, s * 0.95, 0.26, 0.06, 0.02, INK); b.box(0.06, -0.06, s * 0.95, 0.26, 0.06, 0.02, INK); b.box(0.3, 0.08, s * 0.95, 0.09, 0.12, 0.02, ORANGE); }
    for (const y of [-0.3, 0, 0.3]) b.ico(0.94 - 0.2 * Math.abs(y - 0.1), y, 0, 0.07, METAL);
  }, (b) => { b.ico(0, 0, 0, 0.29, SKIN, 0.95); b.box(0.28, -0.06, 0, 0.1, 0.09, 0.46, HAIR); b.box(0.32, 0.02, 0, 0.1, 0.1, 0.1, SKIN); b.cyl(-0.02, 0.22, 0, 0.36, 0.06, ORANGE, 10); b.cyl(-0.02, 0.27, 0, 0.22, 0.06, ORANGE, 10); for (const s of [-1, 1]) b.box(0.25, 0.08, s * 0.12, 0.06, 0.07, 0.06, DARK); },
  (b) => { b.boxR(0, 0, 0.42, 0.4, 0.2, 0.2, PAINT, 0, 0.5, 0.2); b.ico(0.18, 0.06, 0.3, 0.1, SKIN); b.cyl(0.26, 0.14, 0.26, 0.1, 0.14, PAPER, 8); }];
  // A visitor from elsewhere, who is three spheres and has paid three fares.
  const visitor: Build[] = [(b) => { tray(b); b.lathe("ptBall", [[0, 0], [0.6, 0.2], [1, 0.5], [0.6, 0.8], [0, 1]], 0, FLOOR, 0, 0.5, 0.86, LILAC, 10); label(b, 0, -0.52, 0.5); b.ico(0.42, -0.48, 0, 0.12, PAPER); b.box(0.52, -0.48, 0, 0.06, 0.1, 0.1, DARK); },
    (b) => { b.lathe("ptBall", [[0, 0], [0.6, 0.2], [1, 0.5], [0.6, 0.8], [0, 1]], 0, -0.36, 0, 0.42, 0.72, TEAL, 10); label(b, 0, 0, 0.42, 0.32, 0.22); b.ico(0.34, 0.02, 0, 0.12, PAPER); b.box(0.44, 0.02, 0, 0.06, 0.1, 0.1, DARK); },
    (b) => { b.lathe("ptBall", [[0, 0], [0.6, 0.2], [1, 0.5], [0.6, 0.8], [0, 1]], 0, -0.29, 0, 0.34, 0.58, YELLOW, 10); label(b, 0, -0.02, 0.34, 0.26, 0.18); b.ico(0.27, 0.02, 0, 0.11, PAPER); b.box(0.36, 0.02, 0, 0.06, 0.09, 0.09, DARK); b.cyl(0, 0.27, 0, 0.3, 0.06, ORANGE, 8); b.cyl(0, 0.33, 0, 0.17, 0.07, ORANGE, 8); }];

  // ---- the small freight --------------------------------------------------------------------------------
  const parcel: Build[] = [(b) => { b.box(0, 0, 0, 0.46, 0.27, 0.33, PAINT); b.box(0, 0, 0, 0.4, 0.33, 0.28, PAINT); b.box(0, 0, 0, 0.48, 0.07, 0.35, DARK); tagged(b, LIT, () => b.box(0, 0, 0, 0.18, 0.13, 0.36, LIME)); }];
  const capsule: Build[] = [(b) => { tagged(b, LIT, () => b.cyl(0, 0, 0, 0.19, 0.44, LIME, 8, 0, Math.PI / 2)); for (const s of [-1, 1]) b.cyl(s * 0.26, 0, 0, 0.212, 0.12, DARK, 8, 0, Math.PI / 2); }];
  const stick: Build[] = [(b) => { b.boxR(0, 0, 0, 0.9, 0.1, 0.1, METAL, 0, 0, 0.12); b.boxR(0.18, 0.1, 0, 0.28, 0.07, 0.07, METAL, 0, 0, 0.8); b.box(-0.2, 0, 0, 0.16, 0.2, 0.16, PAPER); }];

  return { ...Object.fromEntries(Object.entries(far).map(([id, draw]) => [`${id}Far`, [draw]])), ptLoaf: loaf, ptVan: van, ptTaxi: taxi, ptMoped: moped, ptSofa: sofa, ptBus: bus, ptNoodle: noodle, ptBarge: barge,
    ptReader: inTube(reader), ptWaiter: inTube(waiter), ptEater: inTube(eater), ptSleeper: inTube(sleeper), ptDog: inTube(dog), ptRobot: inTube(robot), ptLarge: inTube(large), ptVisitor: inTube(visitor), ptParcel: inTube(parcel), ptCapsule: inTube(capsule), ptStick: inTube(stick) };
} };
