// Futura's traffic is the World's Fair's concept cars: long, low and wide, wheels tucked under
// skirts, fins that grow out of the rear fenders, glass blended into the body and a jet intake for a
// nose. Each is a rig in the storybook's shape (storyvehicles.ts StoryRig): rigid parts built once
// and posed from odo, v, t and seed alone.
//   fBubble: a turbine coupe under a glass bubble whose spine runs back between twin fins.
//   fFinned: an open dream car with the tallest fins, its two seats behind a wraparound screen.
//   fSedan:  a family sedan under a panoramic glass greenhouse with a pale roof, its fins modest.
//   fMicro:  a three-wheeled teardrop runabout, nearly all glass on top, two wheels in front.
//   fTram:   the fair's open sightseeing tram, a streamlined tub of benches behind a bubble cab.
// Every body is one lofted shell (`shell`), its cross-sections laid along x: the fins, the canopy, the
// open cockpit and the wheel arches are all bends in those sections, so the body reads as one form.
// Part 0's pure white takes each car's tint; its ivory sweep and chrome keep their own colours.
// Only the tram's benches carry people: a head under a car's low glass would stand through it.
import * as THREE from "three@0.187.0";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { FAIR_TINTS, rigKind } from "../vehiclekinds.ts";
import { headLamp, tailLamp } from "../cars.ts";
import type { VicRig } from "../city-victorian/victorian-vehicles.ts";
import { rigAxles } from "../storyvehicles.ts";

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
let fairRigsMade: VicRig[] | null = null;
// (fairParkedCar sets this while it builds a parked car light.)
let fairLite = false;
export function fairRigs(): VicRig[] { return fairRigsMade ??= makeFairRigs(); }

function makeFairRigs(): VicRig[] {
  type Build = (b: Batch) => void;
  const PAINT = 0xffffff, TYRE = 0x1c1d20, WALL = 0xeeebe2, CHROME = 0xdfe4ea, GLASS = 0x8fcbe0, WELL = 0x26282c;
  const SEAT = 0xc8423a, IVORY = 0xf4f1e8, GOLD = 0xe0b450, SKIN = 0xe0b08a, SKIN2 = 0xb07850, HAIR = 0x3a2a1e, NOZZLE = 0x202224;
  const COATS = [0x3f7fb8, 0xf08a6e, 0x6ec8c4, 0xe0b450, 0xf2b0bc, 0x5a6a7a, 0xf4f1e8];

  // A body section at `x` (m along the car, the nose at +x). The body's half-width is w; its
  // underside is at yU, raised over a wheel to make the arch; its side runs up to the belt at yB,
  // and the outer edge of the top rises from there by `fin` into a fin. The deck inboard of the
  // fins is at yD, and the middle of the top rises (or sinks, for an open cockpit) to yT over a
  // width cw. An ivory sweep runs along the side from s0 up to s1 where s1 > s0, edged above by a
  // thin chrome spear. The flag paints the stretch from here to the next section: its canopy "g"
  // glass, "c" glass under a pale roof or "o" the upholstery of an open cockpit, or "x" all of it
  // chrome (the lip of the intake).
  type Sec = [x: number, w: number, yU: number, yB: number, fin: number, yD: number, cw: number, yT: number, s0: number, s1: number, f: string];

  // The section's outline from the middle of the underside up the +z side to the middle of the top,
  // as [z, y] points. The -z side is its mirror.
  function outline(s: Sec): [number, number][] {
    const [, w, yU, yB, fin, yD, cw, yT, s0, s1] = s;
    const yS = Math.min(yU + 0.1, yB), lo = Math.min(Math.max(s0, yS), yB), hi = Math.min(Math.max(s1, lo), yB);
    const side = (y: number) => w * (0.95 + 0.05 * (y - yS) / Math.max(0.01, yB - yS));   // (a slight tumble-under)
    const yF = yB + fin + 0.03, c = Math.min(cw, 0.78 * w), top = Math.min(hi + 0.03, yB);
    return [[0, yU], [0.8 * w, yU], [0.95 * w, yS], [side(lo), lo], [side(hi), hi], [side(top), top], [w, yB],
      [0.96 * w, yF], [0.96 * w - 0.06 - 0.06 * fin, yF], [0.8 * w, yD], [c, yD], [0.72 * c, yD + 0.8 * (yT - yD)], [0, yT]];
  }
  // A band's colour: band k runs from point k to k + 1 of the outline.
  function bandColor(s: Sec, k: number): number {
    const f = s[10], sweep = s[9] > s[8] + 0.005;
    if (f === "x" || (k === 4 && sweep)) return CHROME;
    if (k === 3 && sweep) return IVORY;
    if (k < 10) return PAINT;
    return f === "g" || (f === "c" && k === 10) ? GLASS : f === "c" ? IVORY : f === "o" ? SEAT : PAINT;
  }
  // One triangle of the shell on the +z side, or its mirror on the -z side, facing outward.
  const n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  function tri(b: Batch, a: number[], c: number[], d: number[], col: number, mirror: boolean) {
    u.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); v.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    n.crossVectors(v, u);   // (outward, as the outline runs round the +x axis tail to nose)
    if (n.lengthSq() < 1e-10) return;
    const m = mirror ? -1 : 1;
    b.tri(a[0], a[1], m * a[2], c[0], c[1], m * c[2], d[0], d[1], m * d[2], col, [n.x, n.y, m * n.z]);
  }
  // The shell lofted through `secs` (tail first), each end closed by a fan: the tail in paint, the
  // nose in `noseCol` (a dark intake for a jet nose).
  function shell(b: Batch, secs0: Sec[], noseCol: number) {
    const secs = fairLite ? secs0.filter((s) => !ARCH_STEP.has(s)) : secs0, rings = secs.map(outline);
    for (let i = 0; i + 1 < secs.length; i++) {
      const xa = secs[i][0], xc = secs[i + 1][0], A = rings[i], C = rings[i + 1];
      for (let k = fairLite ? 1 : 0; k + 1 < A.length; k++) {   // (A parked car's underside is never seen.)
        const p = [xa, A[k][1], A[k][0]], q = [xa, A[k + 1][1], A[k + 1][0]], p2 = [xc, C[k][1], C[k][0]], q2 = [xc, C[k + 1][1], C[k + 1][0]];
        const col = bandColor(secs[i], k);
        for (const mirror of [false, true]) { tri(b, p, q, q2, col, mirror); tri(b, p, q2, p2, col, mirror); }
      }
    }
    for (const [i, dir, col] of [[0, -1, PAINT], [secs.length - 1, 1, noseCol]] as const) {
      const r = rings[i], x = secs[i][0], mid = [x, (secs[i][2] + secs[i][5]) / 2, 0];
      for (let k = 0; k + 1 < r.length; k++) for (const m of [1, -1]) {
        b.tri(mid[0], mid[1], 0, x, r[k][1], m * r[k][0], x, r[k + 1][1], m * r[k + 1][0], col, [dir, 0, 0]);
      }
    }
  }
  // The sections of a wheel arch over a wheel at x of radius r, its top at `top` (a skirted arch
  // stops low over the wheel), the body's other values as `s`.
  // (A parked car built light leaves out the arch's two easing steps, ARCH_STEP: its sides slope.)
  const ARCH_STEP = new WeakSet<Sec>();
  const arch = (x: number, r: number, s: Sec, top = 2 * r + 0.04): Sec[] => {
    const out: Sec[] = [
      [x - r - 0.14, ...s.slice(1)] as Sec,
      [x - r - 0.06, s[1], top - 0.08, ...s.slice(3)] as Sec, [x - r + 0.06, s[1], top, ...s.slice(3)] as Sec,
      [x + r - 0.06, s[1], top, ...s.slice(3)] as Sec, [x + r + 0.06, s[1], top - 0.08, ...s.slice(3)] as Sec,
      [x + r + 0.14, s[1], s[2] + 0.04, ...s.slice(3)] as Sec,
    ];
    ARCH_STEP.add(out[1]); ARCH_STEP.add(out[4]);
    return out;
  };
  // A dark well inside an arch, so it reads as an opening with the tyre in it.
  const well = (b: Batch, x: number, r: number, w: number) => b.box(x, r + 0.1, 0, 2 * r + 0.1, 2 * r - 0.16, 2 * w - 0.5, WELL);

  // A pair of whitewall wheels `track` apart on one axle, a spinner on each hub so they read as rolling.
  const pair = (r: number, w: number, track: number): Build => (b) => { for (const s of [-1, 1]) wheelAt(b, r, w, s * track / 2, s); };
  const single = (r: number, w: number): Build => (b) => { wheelAt(b, r, w, 0, 1); wheelAt(b, r, 0, 0, -1); };
  function wheelAt(b: Batch, r: number, w: number, z: number, s: number) {
    // (A parked car's wheel, built light, is a tyre and its whitewall at 8 sides, without the spinner.)
    if (fairLite) { if (w > 0) b.cyl(0, 0, z, r, w, TYRE, 8, Math.PI / 2); b.cyl(0, 0, z + s * (w / 2 + 0.004), r * 0.74, 0.012, WALL, 8, Math.PI / 2); return; }
    if (w > 0) b.cyl(0, 0, z, r, w, TYRE, 14, Math.PI / 2);
    const f = z + s * (w / 2 + 0.004);
    b.cyl(0, 0, f, r * 0.74, 0.012, WALL, 14, Math.PI / 2);
    b.cyl(0, 0, f + s * 0.01, r * 0.46, 0.03, CHROME, 12, Math.PI / 2);
    b.box(0, 0, f + s * 0.03, r * 0.72, 0.05, 0.025, WELL);
  }
  // A seated figure from the waist up at (x, y, z): a coat, a head and a crop of hair.
  function sitter(b: Batch, x: number, y: number, z: number, k: number) {
    b.box(x, y + 0.22, z, 0.26, 0.44, 0.4, COATS[k % COATS.length]);
    b.ico(x + 0.02, y + 0.58, z, 0.12, k % 3 === 2 ? SKIN2 : SKIN, 1.15);
    b.ico(x - 0.02, y + 0.65, z, 0.115, k % 4 === 1 ? GOLD : HAIR, 0.8);
  }
  // A tail lamp in the trailing edge of each fin, and a headlamp either side of the intake, set in
  // the chrome lip (the section before the last of `body`) and standing a little proud of the nose.
  function lamps(b: Batch, body: Sec[]) {
    const [x, w, , yB, fin] = body[0], [xN, wN, yU, yN] = body[body.length - 2];
    for (const s of [-1, 1]) {
      tailLamp(b, x - 0.012, yB + 0.06 + fin * 0.45, s * (0.96 * w - 0.04), 0.03, 0.1 + fin * 0.5, 0.08);
      headLamp(b, xN + 0.06, (yU + yN) / 2 + 0.03, s * 0.74 * wN, 0.16, 0.11, 0.14);
    }
  }

  // A car's pose: its body riding a little on its springs, its axles rolling (rigAxles).
  const axles = (xF: number, rF: number, xR: number, rR: number, k = 0.03) => rigAxles(xF, rF, xR, rR, k, 7);

  // ---- the turbine bubble-top --------------------------------------------------------------------
  const BUBBLE_BODY: Sec[] = [
    [-2.6, 0.72, 0.52, 0.72, 0.6, 0.76, 0.1, 0.9, 0.56, 0.7, ""],
    [-2.48, 0.84, 0.32, 0.75, 0.56, 0.79, 0.12, 0.94, 0.48, 0.71, ""],
    ...arch(-1.6, 0.31, [0, 0.91, 0.22, 0.77, 0.38, 0.81, 0.15, 1.0, 0.47, 0.68, ""], 0.42),
    [-0.8, 0.92, 0.22, 0.77, 0.1, 0.81, 0.22, 1.08, 0.5, 0.64, ""],
    [-0.45, 0.92, 0.22, 0.77, 0.02, 0.81, 0.34, 1.16, 0.52, 0.62, "g"],
    [0, 0.92, 0.22, 0.76, 0, 0.8, 0.5, 1.27, 0.54, 0.6, "g"],
    [0.5, 0.91, 0.22, 0.75, 0, 0.79, 0.52, 1.26, 0.56, 0.59, "g"],
    [0.9, 0.9, 0.22, 0.74, 0, 0.77, 0.46, 1.1, 0.57, 0.58, "g"],
    ...arch(1.6, 0.31, [0, 0.89, 0.22, 0.73, 0.04, 0.72, 0.5, 0.64, 0, 0, ""]),
    [2.3, 0.72, 0.28, 0.68, 0.04, 0.66, 0.4, 0.6, 0, 0, ""],
    [2.5, 0.5, 0.34, 0.62, 0.02, 0.62, 0.3, 0.57, 0, 0, "x"],
    [2.6, 0.38, 0.38, 0.6, 0, 0.61, 0.2, 0.58, 0, 0, ""],
  ];
  const bubble: VicRig = {
    ...rigKind("fBubble"),
    parts: [(b) => {
      shell(b, BUBBLE_BODY, NOZZLE); well(b, 1.6, 0.31, 0.89); well(b, -1.6, 0.31, 0.91);
      lamps(b, BUBBLE_BODY);
    }, pair(0.31, 0.18, 1.42), pair(0.31, 0.18, 1.42)],
    pose: axles(1.6, 0.31, -1.6, 0.31),
  };

  // ---- the finned dream car -----------------------------------------------------------------------
  // A headrest fairing's profile, [radius, height] from its tail (0) to its rounded front (1).
  const HEADREST: [number, number][] = [[0, 0], [0.3, 0.2], [0.62, 0.5], [0.88, 0.76], [1, 0.9], [0.7, 0.98], [0, 1]];
  const FINNED_BODY: Sec[] = [
    [-2.9, 0.76, 0.5, 0.68, 0.74, 0.72, 0.1, 0.82, 0.52, 0.66, ""],
    [-2.78, 0.86, 0.3, 0.72, 0.7, 0.76, 0.12, 0.86, 0.46, 0.69, ""],
    ...arch(-1.75, 0.31, [0, 0.95, 0.22, 0.75, 0.42, 0.79, 0.15, 0.9, 0.47, 0.66, ""], 0.42),
    [-1.0, 0.95, 0.22, 0.75, 0.16, 0.79, 0.18, 0.92, 0.5, 0.6, ""],
    [-0.9, 0.95, 0.22, 0.75, 0.12, 0.79, 0.7, 0.5, 0.51, 0.59, "o"],
    [0.5, 0.95, 0.22, 0.74, 0, 0.78, 0.7, 0.5, 0.56, 0.58, "o"],
    [0.62, 0.95, 0.22, 0.74, 0, 0.78, 0.16, 0.86, 0.57, 0.575, ""],
    ...arch(1.8, 0.31, [0, 0.93, 0.22, 0.72, 0, 0.76, 0.14, 0.82, 0, 0, ""]),
    [2.55, 0.74, 0.3, 0.66, 0, 0.7, 0.12, 0.76, 0, 0, ""],
    [2.78, 0.5, 0.36, 0.62, 0, 0.66, 0.1, 0.68, 0, 0, "x"],
    [2.9, 0.38, 0.4, 0.6, 0, 0.63, 0.08, 0.64, 0, 0, ""],
  ];
  const finned: VicRig = {
    ...rigKind("fFinned"),
    parts: [(b) => {
      shell(b, FINNED_BODY, NOZZLE); well(b, 1.8, 0.31, 0.93); well(b, -1.75, 0.31, 0.95);
      for (const z of [-0.34, 0.34]) b.box(-0.72, 0.82, z, 0.18, 0.5, 0.5, SEAT);
      for (const z of [-0.34, 0.34]) b.pod("fairHeadrest", HEADREST, -2.5, 0.8, z, 1.75, 0.22, 0.2, PAINT);   // (a headrest fairing behind each seat)
      b.boxR(0.6, 0.98, 0, 0.03, 0.3, 1.1, GLASS, 0, 0, 0.6);   // (the wraparound screen)
      for (const s of [-1, 1]) b.boxR(0.48, 0.96, s * 0.6, 0.26, 0.24, 0.03, GLASS, 0, s * 0.5, 0);
      lamps(b, FINNED_BODY);
    }, pair(0.31, 0.18, 1.5), pair(0.31, 0.18, 1.5)],
    pose: axles(1.8, 0.31, -1.75, 0.31),
  };

  // ---- the glass-roofed sedan ---------------------------------------------------------------------
  const SEDAN_BODY: Sec[] = [
    [-2.5, 0.8, 0.46, 0.76, 0.26, 0.8, 0.2, 0.9, 0.5, 0.7, ""],
    [-2.38, 0.88, 0.3, 0.78, 0.26, 0.82, 0.24, 0.94, 0.44, 0.72, ""],
    ...arch(-1.55, 0.32, [0, 0.93, 0.22, 0.8, 0.18, 0.84, 0.4, 1.05, 0.42, 0.7, ""], 0.44),
    [-1.25, 0.93, 0.22, 0.8, 0.08, 0.84, 0.68, 1.36, 0.43, 0.68, "c"],
    [-0.6, 0.93, 0.22, 0.8, 0.02, 0.84, 0.72, 1.42, 0.44, 0.64, "c"],
    [0.4, 0.93, 0.22, 0.79, 0, 0.83, 0.72, 1.42, 0.46, 0.6, "g"],
    ...arch(1.5, 0.32, [0, 0.92, 0.22, 0.77, 0, 0.81, 0.3, 0.92, 0.48, 0.56, ""]),
    [2.2, 0.82, 0.28, 0.72, 0, 0.76, 0.2, 0.8, 0, 0, ""],
    [2.42, 0.66, 0.34, 0.68, 0, 0.72, 0.14, 0.74, 0, 0, "x"],
    [2.5, 0.56, 0.38, 0.66, 0, 0.7, 0.12, 0.72, 0, 0, ""],
  ];
  const sedan: VicRig = {
    ...rigKind("fSedan"),
    parts: [(b) => {
      shell(b, SEDAN_BODY, NOZZLE); well(b, 1.5, 0.32, 0.92); well(b, -1.55, 0.32, 0.93);
      lamps(b, SEDAN_BODY);
    }, pair(0.32, 0.18, 1.48), pair(0.32, 0.18, 1.48)],
    pose: axles(1.5, 0.32, -1.55, 0.32),
  };

  // ---- the three-wheeled teardrop -----------------------------------------------------------------
  const MICRO_BODY: Sec[] = [
    [-1.5, 0.36, 0.44, 0.7, 0.16, 0.72, 0.08, 0.82, 0.54, 0.64, ""],
    [-1.38, 0.48, 0.32, 0.74, 0.18, 0.76, 0.12, 0.9, 0.48, 0.68, ""],
    [-1.0, 0.6, 0.24, 0.76, 0.14, 0.78, 0.22, 1.02, 0.46, 0.68, ""],
    [-0.6, 0.68, 0.22, 0.76, 0.06, 0.78, 0.4, 1.2, 0.47, 0.64, "g"],
    [-0.1, 0.72, 0.22, 0.76, 0, 0.78, 0.56, 1.36, 0.49, 0.6, "g"],
    [0.35, 0.72, 0.22, 0.75, 0, 0.77, 0.54, 1.3, 0.51, 0.56, "g"],
    // (The front arch's sections each take their own canopy, so the glass runs down over it to the hood.)
    ...arch(0.85, 0.26, [0, 0.72, 0.22, 0.75, 0, 0.77, 0.5, 1.2, 0, 0, "g"]).map((s, i) => [...s.slice(0, 6), [0.5, 0.44, 0.38, 0.12, 0.1, 0.1][i], [1.2, 1.1, 1.0, 0.78, 0.74, 0.72][i], 0, 0, i < 3 ? "g" : ""] as Sec),
    [1.4, 0.42, 0.36, 0.64, 0, 0.67, 0.08, 0.68, 0, 0, "x"],
    [1.5, 0.3, 0.4, 0.62, 0, 0.64, 0.06, 0.64, 0, 0, ""],
  ];
  const micro: VicRig = {
    ...rigKind("fMicro"),
    parts: [(b) => {
      shell(b, MICRO_BODY, NOZZLE); well(b, 0.85, 0.26, 0.72);
      lamps(b, MICRO_BODY);
    }, pair(0.26, 0.16, 1.24), single(0.24, 0.14)],
    pose: axles(0.85, 0.26, -1.0, 0.24),
  };

  // ---- the sightseeing tram ----------------------------------------------------------------------
  const TRAM_BODY: Sec[] = [
    [-3.8, 0.9, 0.46, 0.82, 0.32, 0.86, 0.2, 0.9, 0.52, 0.72, ""],
    [-3.68, 1.0, 0.3, 0.84, 0.32, 0.88, 0.24, 0.92, 0.46, 0.74, ""],
    [-3.45, 1.04, 0.22, 0.85, 0.28, 0.89, 0.3, 0.94, 0.45, 0.72, ""],
    [-3.35, 1.04, 0.22, 0.85, 0.26, 0.89, 0.82, 0.55, 0.45, 0.72, "o"],
    ...arch(-2.9, 0.3, [0, 1.04, 0.22, 0.85, 0.2, 0.89, 0.82, 0.55, 0.46, 0.7, "o"], 0.42),
    [1.85, 1.04, 0.22, 0.84, 0, 0.88, 0.82, 0.55, 0.56, 0.6, "o"],
    [1.95, 1.04, 0.22, 0.84, 0, 0.88, 0.3, 0.94, 0.57, 0.59, ""],
    [2.05, 1.03, 0.22, 0.83, 0, 0.87, 0.36, 1.2, 0, 0, "g"],
    [2.2, 1.02, 0.22, 0.83, 0, 0.87, 0.5, 1.42, 0, 0, "g"],
    [2.28, 1.02, 0.56, 0.83, 0, 0.87, 0.52, 1.45, 0, 0, "g"],
    [2.38, 1.01, 0.64, 0.82, 0, 0.86, 0.52, 1.45, 0, 0, "g"],
    [2.82, 0.98, 0.64, 0.8, 0, 0.84, 0.4, 1.2, 0, 0, "g"],
    [2.92, 0.94, 0.56, 0.8, 0, 0.84, 0.2, 0.92, 0, 0, ""],
    [3.0, 0.9, 0.26, 0.78, 0, 0.82, 0.16, 0.88, 0, 0, ""],
    [3.4, 0.66, 0.32, 0.72, 0, 0.76, 0.12, 0.8, 0, 0, "x"],
    [3.62, 0.5, 0.38, 0.68, 0, 0.7, 0.1, 0.72, 0, 0, ""],
  ];
  const tram: VicRig = {
    ...rigKind("fTram"),
    parts: [(b) => {
      shell(b, TRAM_BODY, NOZZLE); well(b, 2.6, 0.3, 1.0); well(b, -2.9, 0.3, 1.04);
      for (let r = 0; r < 4; r++) {
        const x = 1.3 - r * 1.3;
        b.box(x - 0.2, 0.68, 0, 0.5, 0.26, 1.5, SEAT); b.box(x - 0.42, 0.95, 0, 0.08, 0.54, 1.5, SEAT);
        for (const z of [-0.42, 0.42]) sitter(b, x - 0.15, 0.78, z, r * 2 + (z > 0 ? 1 : 0));
      }
      for (const x of [1.9, -3.4]) for (const s of [-1, 1]) b.cyl(x, 1.75, s * 0.9, 0.035, 1.9, CHROME, 6);
      for (let i = 0; i < 9; i++) b.box(1.95 - (i + 0.5) * 5.4 / 9, 2.72, 0, 5.4 / 9, 0.08, 2.1, i % 2 ? IVORY : PAINT);   // (the canopy)
      for (let i = 0; i < 15; i++) for (const s of [-1, 1]) b.box(1.95 - (i + 0.5) * 5.4 / 15, 2.6, s * 1.05, 0.26, 0.16, 0.03, GOLD);   // (its scallops)
      lamps(b, TRAM_BODY);
    }, pair(0.3, 0.18, 1.7), pair(0.3, 0.18, 1.7)],
    pose: axles(2.6, 0.3, -2.9, 0.3, 0.006),
  };

  return [bubble, finned, sedan, micro, tram];
}

// fairParkedCar parks a concept car: the family sedan most often, then the bubble coupe and the teardrop
// runabout, as `h` in [0, 1) picks (the open dream car is too long for a bay). Each is its rig's
// parts posed at rest and baked once into one model; part 0's pure white takes `paint`, as a moving
// one's takes its tint. `yaw` turns its nose from +x, as Batch.stamp's rotY. It is built light
// (fairLite: no underside, plainer wheels, simpler arches), as a parked car is seen.
const fairParked = new Map<number, BatchModel>();
export function fairParkedCar(b: Batch, h: number, x: number, y: number, z: number, yaw: number, paint: number) {
  const k = h < 0.55 ? 2 : h < 0.8 ? 0 : 3;
  let m = fairParked.get(k);
  if (!m) {
    const rig = fairRigs()[k], out = rig.parts.map(() => new THREE.Matrix4()), t = new Batch(), p = new THREE.Vector3(), nm = new THREE.Matrix3();
    rig.pose({ odo: 0, v: 0, t: 0, seed: 0 }, out);
    const models = rig.parts.map((part, i) => {
      // (The model is built for real even in a dry run, as parkedCar's is: cars.ts.)
      const dry = BATCH.dry; BATCH.dry = false; fairLite = true; part(t); fairLite = false; BATCH.dry = dry;
      const pm = t.take(); nm.getNormalMatrix(out[i]);
      for (let o = 0; o < pm.count * 3; o += 3) {
        p.set(pm.pos[o], pm.pos[o + 1], pm.pos[o + 2]).applyMatrix4(out[i]); pm.pos[o] = p.x; pm.pos[o + 1] = p.y; pm.pos[o + 2] = p.z;
        p.set(pm.nrm[o], pm.nrm[o + 1], pm.nrm[o + 2]).applyMatrix3(nm).normalize(); pm.nrm[o] = p.x; pm.nrm[o + 1] = p.y; pm.nrm[o + 2] = p.z;
        if (i > 0 && pm.col[o] === 1 && pm.col[o + 1] === 1 && pm.col[o + 2] === 1) pm.col.fill(0.999, o, o + 3);   // (only the body takes the paint)
      }
      return pm;
    });
    const n = models.reduce((s, q) => s + q.count, 0), cat = (f: (q: BatchModel) => Float32Array) => { const a = new Float32Array(n * 3); let o = 0; for (const q of models) { a.set(f(q), o); o += q.count * 3; } return a; };
    m = { pos: cat((q) => q.pos), nrm: cat((q) => q.nrm), col: cat((q) => q.col), aux: null, count: n };
    fairParked.set(k, m);
  }
  b.stamp(m, x, y, z, yaw, paint, false);
}
// fairParkCar parks a car in the fair town's car park (city.ts DRAW.carPark's `park`). Its bay's
// index and its baked colour pick which concept car it is and its tint.
export function fairParkCar(b: Batch, bay: number, x: number, y: number, z: number, yaw: number, paint: number) {
  fairParkedCar(b, (bay * 0.618034 + paint * 1e-7) % 1, x, y, z, yaw, FAIR_TINTS[(bay * 5 + (paint & 7)) % FAIR_TINTS.length]);
}
