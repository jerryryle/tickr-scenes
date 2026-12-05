// Futura's traffic is the World's Fair's concept cars: streamlined, finned and glass-topped, every
// one of them on its wheels and driven by an engine of its day. Each is a rig in the storybook's
// shape (storyvehicles.ts StoryRig): rigid parts built once and posed from odo, v, t and seed alone.
//   fBubble: a turbine coupe under a glass bubble, twin fins and a turbine's nozzle behind.
//   fFinned: an open dream car, two aboard behind a wraparound screen, tall fins over its tail.
//   fSedan:  a family sedan under a panoramic glass roof with a pale cap.
//   fMicro:  a three-wheeled teardrop runabout, two wheels in front and one behind.
//   fTram:   the fair's open sightseeing tram, visitors on its benches under a striped canopy.
// Their bodies are Batch.pod's turned shapes laid along x; part 0's pure white takes each car's tint.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { rigKind } from "../vehiclekinds.ts";
import { headLamp, tailLamp } from "../cars.ts";
import type { VicRig } from "../city-victorian/victorian-vehicles.ts";
import type { RigState } from "../storyvehicles.ts";

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
let fairRigsMade: VicRig[] | null = null;
export function fairRigs(): VicRig[] { return fairRigsMade ??= makeFairRigs(); }

function makeFairRigs(): VicRig[] {
  type Build = (b: Batch) => void;
  const PAINT = 0xffffff, TYRE = 0x1c1d20, WALL = 0xeeebe2, CHROME = 0xdfe4ea, CHROME_D = 0x9aa2aa, GLASS = 0x4f86aa, GLASS_D = 0x2c3e50;
  const SEAT = 0xc8423a, IVORY = 0xf4f1e8, GOLD = 0xe0b450, SKIN = 0xe0b08a, SKIN2 = 0xb07850, HAIR = 0x3a2a1e, NOZZLE = 0x202224;
  const COATS = [0x3f7fb8, 0xf08a6e, 0x6ec8c4, 0xe0b450, 0xf2b0bc, 0x5a6a7a, 0xf4f1e8];

  // The bodies' profiles, [radius, height] from the tail (0) to the nose (1).
  const COUPE: [number, number][] = [[0, 0], [0.62, 0], [0.86, 0.05], [0.97, 0.16], [1, 0.38], [0.99, 0.62], [0.93, 0.8], [0.8, 0.91], [0.55, 0.98], [0, 1]];
  const SEDAN: [number, number][] = [[0, 0], [0.7, 0], [0.92, 0.04], [0.99, 0.14], [1, 0.4], [1, 0.7], [0.96, 0.85], [0.84, 0.95], [0.6, 0.995], [0, 1]];
  const BUBBLE: [number, number][] = [[0, 0], [0.5, 0.04], [0.8, 0.16], [0.97, 0.36], [1, 0.55], [0.94, 0.74], [0.76, 0.9], [0.44, 0.98], [0, 1]];
  const TEAR: [number, number][] = [[0, 0], [0.22, 0.04], [0.48, 0.16], [0.72, 0.32], [0.9, 0.5], [0.99, 0.68], [0.97, 0.82], [0.84, 0.93], [0.56, 0.99], [0, 1]];
  const NOSE: [number, number][] = [[0, 0], [0.9, 0], [1, 0.2], [0.98, 0.5], [0.85, 0.78], [0.55, 0.95], [0, 1]];

  // A pair of whitewall wheels `track` apart on one axle, a spinner on each hub so they read as rolling.
  const pair = (r: number, w: number, track: number): Build => (b) => { for (const s of [-1, 1]) wheelAt(b, r, w, s * track / 2, s); };
  const single = (r: number, w: number): Build => (b) => { wheelAt(b, r, w, 0, 1); wheelAt(b, r, 0, 0, -1); };
  function wheelAt(b: Batch, r: number, w: number, z: number, s: number) {
    if (w > 0) b.cyl(0, 0, z, r, w, TYRE, 14, Math.PI / 2);
    const f = z + s * (w / 2 + 0.004);
    b.cyl(0, 0, f, r * 0.74, 0.012, WALL, 14, Math.PI / 2);
    b.cyl(0, 0, f + s * 0.01, r * 0.46, 0.03, CHROME, 12, Math.PI / 2);
    b.box(0, 0, f + s * 0.03, r * 0.72, 0.05, 0.025, CHROME_D);
  }
  // A seated figure from the waist up at (x, y, z): a coat, a head and a crop of hair.
  function sitter(b: Batch, x: number, y: number, z: number, k: number) {
    b.box(x, y + 0.22, z, 0.26, 0.44, 0.4, COATS[k % COATS.length]);
    b.ico(x + 0.02, y + 0.58, z, 0.12, k % 3 === 2 ? SKIN2 : SKIN, 1.15);
    b.ico(x - 0.02, y + 0.65, z, 0.115, k % 4 === 1 ? GOLD : HAIR, 0.8);
  }
  // A fin, a thin swept plate along x: its root from x0 to x1 at height y0 and its tip `h` above,
  // raked back `rake` (m) and canted out `cant` (rad).
  function fin(b: Batch, x0: number, x1: number, y0: number, z: number, h: number, rake: number, cant: number, col: number) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n, len = (x1 - x0) * (1 - 0.75 * a), back = x0 - rake * a;
      b.boxR(back + len / 2, y0 + h * a, z + Math.sin(cant) * h * a, len, h / n + 0.01, 0.05, col, cant, 0, 0);
    }
  }

  const qq = new THREE.Quaternion(), ee = new THREE.Euler(), vv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const at = (out: THREE.Matrix4, x: number, y: number, z: number, rz = 0) => out.compose(vv.set(x, y, z), qq.setFromEuler(ee.set(0, 0, rz)), one);
  // A car's pose: its body (part 0) riding a little on its springs, its axles (parts 1 and 2) rolling.
  const axles = (xF: number, rF: number, xR: number, rR: number, k = 0.01) => (st: RigState, out: THREE.Matrix4[]) => {
    at(out[0], 0, k * Math.min(1, st.v / 3) * Math.sin(st.t * 7 + st.seed), 0);
    at(out[1], xF, rF, 0, -st.odo / rF); at(out[2], xR, rR, 0, -st.odo / rR);
  };

  // ---- the turbine bubble-top --------------------------------------------------------------------
  const bubble: VicRig = {
    ...rigKind("fBubble"),
    parts: [(b) => {
      b.pod("fairCoupe", COUPE, -2.6, 0.58, 0, 5.2, 0.36, 0.92, PAINT);
      b.pod("fairBubble", BUBBLE, -1.0, 0.82, 0, 2.1, 0.44, 0.64, GLASS);
      b.ico(0.15, 1.04, 0.3, 0.12, SKIN, 1.15); b.ico(0.11, 1.1, 0.3, 0.115, HAIR, 0.8);
      for (const s of [-1, 1]) {
        fin(b, -2.55, -1.4, 0.72, s * 0.62, 0.55, 0.35, s * 0.12, PAINT);
        b.box(-1.95, 0.64, s * 0.9, 2.9, 0.04, 0.04, CHROME);   // (the side spear)
        headLamp(b, 2.38, 0.62, s * 0.42, 0.06, 0.1, 0.2);
        tailLamp(b, -2.56, 0.66, s * 0.48, 0.05, 0.08, 0.22);
      }
      b.cyl(-2.62, 0.6, 0, 0.2, 0.12, CHROME, 14, 0, Math.PI / 2);   // (the turbine's nozzle)
      b.cyl(-2.66, 0.6, 0, 0.15, 0.06, NOZZLE, 14, 0, Math.PI / 2);
      b.box(2.46, 0.44, 0, 0.06, 0.06, 1.2, CHROME);   // (the front bumper)
    }, pair(0.33, 0.2, 1.56), pair(0.33, 0.2, 1.56)],
    pose: axles(1.55, 0.33, -1.6, 0.33),
  };

  // ---- the finned dream car -----------------------------------------------------------------------
  const finned: VicRig = {
    ...rigKind("fFinned"),
    parts: [(b) => {
      b.pod("fairCoupe", COUPE, -2.8, 0.56, 0, 5.6, 0.33, 0.98, PAINT);
      b.box(-0.35, 0.84, 0, 1.7, 0.1, 1.36, SEAT);   // (the cockpit)
      for (const z of [-0.36, 0.36]) b.box(-0.75, 0.98, z, 0.18, 0.36, 0.5, SEAT);
      sitter(b, -0.45, 0.8, 0.36, 0); sitter(b, -0.45, 0.8, -0.36, 1);
      b.boxR(0.62, 1.02, 0, 0.04, 0.34, 1.34, GLASS, 0, 0, 0.55);   // (the wraparound screen)
      for (const s of [-1, 1]) {
        b.boxR(0.42, 1.0, s * 0.7, 0.4, 0.3, 0.04, GLASS, 0, s * 0.35, 0);
        b.pod("fairTear", TEAR, -2.3, 0.88, s * 0.38, 1.3, 0.15, 0.17, PAINT);   // (a headrest fairing behind each seat)
        fin(b, -2.85, -1.0, 0.7, s * 0.82, 0.62, 0.55, s * 0.05, PAINT);
        b.cone(-3.0, 1.18, s * 0.86, 0.06, 0.24, 0xc01818, 10, 0, 0, Math.PI / 2);
        tailLamp(b, -2.86, 0.66, s * 0.62, 0.05, 0.08, 0.2);
        headLamp(b, 2.6, 0.58, s * 0.46, 0.06, 0.1, 0.18);
      }
      b.cyl(2.78, 0.56, 0, 0.17, 0.08, CHROME, 14, 0, Math.PI / 2);   // (the nose's intake ring)
      b.cyl(2.8, 0.56, 0, 0.12, 0.06, NOZZLE, 14, 0, Math.PI / 2);
      b.box(-0.2, 0.64, 0, 4.8, 0.03, 2.0, CHROME);   // (the chrome belt round it)
    }, pair(0.33, 0.2, 1.62), pair(0.33, 0.2, 1.62)],
    pose: axles(1.75, 0.33, -1.7, 0.33),
  };

  // ---- the glass-roofed sedan ---------------------------------------------------------------------
  const sedan: VicRig = {
    ...rigKind("fSedan"),
    parts: [(b) => {
      b.pod("fairSedan", SEDAN, -2.5, 0.6, 0, 5.0, 0.38, 0.94, PAINT);
      b.pod("fairBubble", BUBBLE, -1.35, 0.9, 0, 2.6, 0.34, 0.78, GLASS);
      b.pod("fairBubble", BUBBLE, -1.2, 1.17, 0, 2.1, 0.1, 0.6, IVORY);   // (the roof)
      sitter(b, 0.15, 0.56, 0.34, 2); sitter(b, 0.15, 0.56, -0.34, 3); sitter(b, -0.85, 0.56, 0.3, 4);
      for (const s of [-1, 1]) {
        fin(b, -2.45, -1.6, 0.8, s * 0.72, 0.28, 0.2, s * 0.1, PAINT);
        b.box(-0.2, 0.52, s * 0.93, 4.2, 0.06, 0.03, CHROME);
        b.box(-1.6, 0.45, s * 0.86, 0.9, 0.24, 0.05, PAINT);   // (the rear wheel's skirt)
        headLamp(b, 2.4, 0.66, s * 0.5, 0.06, 0.12, 0.22);
        tailLamp(b, -2.46, 0.72, s * 0.56, 0.05, 0.1, 0.24);
      }
      b.box(2.48, 0.44, 0, 0.08, 0.08, 1.5, CHROME); b.box(-2.5, 0.46, 0, 0.08, 0.08, 1.5, CHROME);
    }, pair(0.34, 0.2, 1.6), pair(0.34, 0.2, 1.6)],
    pose: axles(1.5, 0.34, -1.6, 0.34),
  };

  // ---- the three-wheeled teardrop -----------------------------------------------------------------
  const micro: VicRig = {
    ...rigKind("fMicro"),
    parts: [(b) => {
      b.pod("fairTear", TEAR, -1.5, 0.72, 0, 3.0, 0.5, 0.72, PAINT);
      b.pod("fairBubble", BUBBLE, -0.15, 0.92, 0, 1.5, 0.42, 0.6, GLASS);
      b.ico(0.4, 1.0, 0, 0.12, SKIN, 1.15); b.ico(0.36, 1.07, 0, 0.115, HAIR, 0.8);
      b.box(0.3, 0.42, 0, 1.6, 0.04, 1.36, CHROME);   // (the rubbing strake)
      for (const s of [-1, 1]) headLamp(b, 1.42, 0.62, s * 0.34, 0.05, 0.1, 0.16);
      tailLamp(b, -1.46, 0.72, 0, 0.05, 0.1, 0.16);
    }, pair(0.27, 0.16, 1.24), single(0.25, 0.14)],
    pose: axles(0.8, 0.27, -1.05, 0.25),
  };

  // ---- the sightseeing tram ----------------------------------------------------------------------
  const tram: VicRig = {
    ...rigKind("fTram"),
    parts: [(b) => {
      b.box(-0.5, 0.5, 0, 6.6, 0.3, 2.1, IVORY);   // (the deck)
      b.box(-0.5, 0.4, 0, 6.6, 0.12, 2.12, PAINT);   // (its valance)
      b.pod("fairNose", NOSE, 2.2, 0.62, 0, 1.1, 0.34, 1.06, PAINT);   // (the driver's rounded cab)
      b.pod("fairBubble", BUBBLE, 2.1, 0.95, 0.4, 1.0, 0.5, 0.42, GLASS);
      sitter(b, 2.45, 0.8, 0.4, 6);
      for (let r = 0; r < 4; r++) {
        const x = 1.6 - r * 1.35;
        b.box(x - 0.2, 0.78, 0, 0.5, 0.26, 1.9, SEAT); b.box(x - 0.42, 1.05, 0, 0.08, 0.5, 1.9, SEAT);
        for (const z of [-0.5, 0.5]) sitter(b, x - 0.15, 0.88, z, r * 2 + (z > 0 ? 1 : 0));
      }
      for (const x of [2.4, -3.6]) for (const s of [-1, 1]) b.cyl(x, 1.6, s * 0.98, 0.035, 2.2, CHROME, 6);
      for (let i = 0; i < 9; i++) b.box(2.55 - (i + 0.5) * 6.5 / 9, 2.72, 0, 6.5 / 9, 0.08, 2.2, i % 2 ? IVORY : PAINT);   // (the canopy)
      for (let i = 0; i < 18; i++) for (const s of [-1, 1]) b.box(2.5 - (i + 0.5) * 6.4 / 18, 2.6, s * 1.1, 0.24, 0.16, 0.03, GOLD);   // (its scallops)
      for (const s of [-1, 1]) { headLamp(b, 3.25, 0.66, s * 0.5, 0.05, 0.1, 0.18); tailLamp(b, -3.72, 0.55, s * 0.8, 0.04, 0.1, 0.2); }
    }, pair(0.3, 0.2, 1.8), pair(0.3, 0.2, 1.8)],
    pose: axles(2.5, 0.3, -2.9, 0.3, 0.006),
  };

  return [bubble, finned, sedan, micro, tram];
}
