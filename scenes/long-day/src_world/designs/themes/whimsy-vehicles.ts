// The whimsy city's own vehicles, as they are built: the rigid parts of each, made once. How they move, and what
// each one is, is in src/whimsyvehicles.ts.
import { Batch } from "../../../src/geom.ts";
import { WH_BULB, WH_LENS, WH_PUFF, whCurve, whTube } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { HW_R, ST_L1, ST_L2, CT_N, CT_R, PG_SPRING, UC_R, SN_N } from "../../../src/whimsyvehicles.ts";
import type { VehicleParts } from "../../../src/designs.ts";

// (All in one closure, so that its names are its own when the modules are joined.)
export const WHIMSY_VEHICLES_SET: VehicleParts = { parts: () => {
  type Build = (b: Batch) => void;
  const TAU = Math.PI * 2;   // this is how much of its stride it puts into it, by speed
// eye draws a friendly cartoon eye looking ahead (+x) from (x, y, z): it is white, with a big dark pupil and a glint.
const eye = (b: Batch, x: number, y: number, z: number, r: number) => {
  b.ico(x, y, z, r, SHINE, 1.15); b.ico(x + r * 0.55, y - r * 0.05, z, r * 0.55, INK, 1.15); b.ico(x + r * 0.95, y + r * 0.22, z + r * 0.15, r * 0.16, SHINE);
};
// glint draws a glint on glass as a little white dash.
const glint = (b: Batch, x: number, y: number, z: number, s: number) => b.boxR(x, y, z, 0.04, s, s * 0.35, SHINE, 0.6, 0, 0);
// lamp draws a round lamp lit after dark as a car's headlamp is (aux -3, cars.ts headLamp), so the light
// trafficview.ts casts on the road ahead comes from something.
const lamp = (b: Batch, x: number, y: number, z: number, r: number) => { b.aux.set(0, 0, -3); b.ico(x, y, z, r, WH.lamp); b.aux.set(0, 0, -1); };
  const INK = WH.ink, GLASS = 0x9fdcff, SKIN = 0xd8a47f, SHINE = 0xfafafa, CHEEK = 0xff9ab8;

  // A blocky little rider has these parts: torso and head are one part, and each leg and arm is its own
  // (each is built hanging from its hip or shoulder at the origin).
  function riderBody(b: Batch, shirt: number, hat: number) {
    b.box(0, 0.32, 0, 0.26, 0.5, 0.36, shirt); b.ico(0, 0.72, 0, 0.15, SKIN); b.cyl(0, 0.84, 0, 0.17, 0.06, hat, 8); b.cyl(0, 0.92, 0, 0.11, 0.16, hat, 8);
    lamp(b, 0.12, 0.93, 0, 0.06);   // (a miner's lamp on the hat)
  }
  const leg = (col: number) => (b: Batch) => { b.box(0, -0.25, 0, 0.12, 0.5, 0.12, col); b.box(0.05, -0.5, 0, 0.2, 0.08, 0.13, INK); };
  const arm = (col: number) => (b: Batch) => { b.box(0, -0.2, 0, 0.09, 0.4, 0.09, col); b.ico(0, -0.42, 0, 0.06, SKIN); };
  const HW_W = 0.75;
  const hamster: Build[] = [
      // The wheel has two rims, rungs between and spokes to a hub, and all of it turns.
      (b) => {
        for (const z of [-HW_W, HW_W]) {
          whTube(b, whCurve(24, (t): WhP3 => [Math.cos(t * TAU) * HW_R, Math.sin(t * TAU) * HW_R, z]), () => 0.09, (i) => (i % 2 ? WH.white : WH.red), 6, 0, true);
          for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; whTube(b, [[0, 0, z], [Math.cos(a) * HW_R, Math.sin(a) * HW_R, z]], () => 0.035, () => WH.mustard, 4); }
          b.cyl(0, 0, z, 0.16, 0.12, WH.mustard, 8, Math.PI / 2);
        }
        for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; b.cyl(Math.cos(a) * (HW_R - 0.02), Math.sin(a) * (HW_R - 0.02), 0, 0.04, 2 * HW_W, WH.cream, 5, Math.PI / 2); }
      },
      (b) => riderBody(b, 0xffffff, WH.teal), leg(WH.navy), leg(WH.navy), arm(0xffffff), arm(0xffffff),
    ];   // each leg is [x, z, phase], and the phases make a trot
  const strider: Build[] = [
      (b) => {   // this is a bubble body with its windscreen bulging out ahead, a little hat, a bumper, lamps and a curly horn
        b.lathe("bulb", WH_BULB, 0, -0.55, 0, 1.25, 1.5, 0xffffff, 12, 0.2);
        b.lathe("bulb", WH_BULB, 0.55, -0.15, 0, 0.8, 1.05, GLASS, 10, 1.1); glint(b, 1.22, 0.55, -0.3, 0.3);
        b.cyl(0, -0.5, 0, 1.18, 0.16, WH.cream, 12);
        b.cyl(0, -0.3, 0, 1.24, 0.1, WH.ink, 12);   // (a belt of ink round its middle, to give the bubble a waist)
        b.lathe("lens", WH_LENS, 0, 0.88, 0, 0.5, 0.22, WH.mustard, 8); b.ico(0, 1.15, 0, 0.12, WH.red);
        for (const z of [-0.5, 0.5]) { b.cyl(1.17, -0.25, z, 0.17, 0.1, WH.ink, 8, 0, Math.PI / 2); lamp(b, 1.22, -0.25, z, 0.13); }
        whTube(b, whCurve(6, (t): WhP3 => [-0.9 - Math.sin(t * Math.PI) * 0.35, 0.3 + t * 0.9, 0.55 + Math.sin(t * 2.5) * 0.15]), (i, t) => 0.05 + t * 0.06, () => WH.mustard, 6);
        b.cone(-0.9, 1.25, 0.6, 0.22, 0.2, WH.mustard, 8, Math.PI);   // (the horn's bell, open to the sky)
      },
      ...[0, 1, 2, 3].flatMap(() => [
        (b: Batch) => { b.ico(0, 0, 0, 0.2, WH.mustard); whTube(b, [[0, 0, 0], [0, -ST_L1, 0]], () => 0.14, (i) => (i % 2 ? WH.pink : WH.white), 8); },
        (b: Batch) => { b.ico(0, 0, 0, 0.17, WH.mustard); whTube(b, [[0, 0, 0], [0, -ST_L2 + 0.15, 0]], () => 0.12, () => WH.pink, 8); b.lathe("bulb", WH_BULB, 0.12, -ST_L2 - 0.04, 0, 0.3, 0.3, WH.red, 10); b.ico(0.32, -ST_L2 + 0.1, 0, 0.1, SHINE); },   // (The foot is a big round boot.)
      ]),
    ];
  const caterpillar: Build[] = [
      (b) => {   // the head is a round face with big eyes, a smile and two curly feelers
        b.lathe("bulb", WH_BULB, 0, -1.0, 0, 1.0, 2.0, WH.lime, 12, 0.3);
        for (const z of [-0.36, 0.36]) { eye(b, 0.72, 0.28, z, 0.26); b.ico(0.86, -0.12, z * 1.6, 0.13, CHEEK, 0.6); }
        whTube(b, whCurve(6, (t): WhP3 => [0.97 - Math.sin(t * Math.PI) * 0.04, -0.3 - Math.sin(t * Math.PI) * 0.16, (t - 0.5) * 0.6]), () => 0.045, () => WH.red, 4, 0, true);   // this draws a smile
        for (const z of [-1, 1]) { whTube(b, whCurve(6, (t): WhP3 => [0.2 + t * 0.35, 0.9 + t * 0.75, z * (0.3 + t * 0.3)]), () => 0.05, () => WH.plum, 4, 0, true); b.ico(0.55, 1.68, z * 0.6, 0.14, WH.pink); }
        for (const z of [-0.6, 0.6]) b.ico(0.1, -1.0, z, 0.22, WH.red, 0.7);
        lamp(b, 0.9, 0.72, 0, 0.12);   // (a lamp on its forehead, between the feelers)
      },
      ...Array.from({ length: CT_N - 1 }, (_, i) => (b: Batch) => {   // the carriages are striped round bodies with a round window each side and two little feet
        const col = [WH.violet, WH.mustard, WH.teal, WH.pink, WH.orange][i % 5];
        b.lathe("bulb", WH_BULB, 0, -CT_R, 0, CT_R, 2 * CT_R, col, 12, i * 0.4);
        b.cyl(0, -0.3, 0, CT_R - 0.02, 0.24, WH.cream, 14);   // (This is a belly stripe.)
        for (const z of [-1, 1]) { b.cyl(0, 0.35, z * (CT_R - 0.14), 0.36, 0.1, WH.cream, 10, Math.PI / 2); b.cyl(0, 0.35, z * (CT_R - 0.1), 0.28, 0.1, GLASS, 10, Math.PI / 2); }
        for (const z of [-0.55, 0.55]) b.ico(0, -CT_R, z, 0.22, WH.red, 0.7);
      }),
    ];
  const pogo: Build[] = [
      (b) => {   // this draws the bubble and its seat
        b.lathe("bulb", WH_BULB, 0, 0, 0, 0.95, 1.6, 0xffffff, 12, 0.5);
        b.lathe("bulb", WH_BULB, 0.38, 0.35, 0, 0.62, 0.95, GLASS, 10, 1.0); glint(b, 0.95, 0.95, -0.2, 0.22);
        b.cyl(0, 0.05, 0, 0.9, 0.12, WH.cream, 12);
        b.cone(0, 1.62, 0, 0.12, 0.4, WH.red, 6);
        lamp(b, 0.93, 0.15, 0, 0.1);
      },
      (b) => whTube(b, whCurve(40, (t): WhP3 => [Math.cos(t * 7 * TAU) * 0.34, -t * PG_SPRING, Math.sin(t * 7 * TAU) * 0.34]), () => 0.05, () => WH.mustard, 5),   // the spring hangs from the origin
      (b) => { b.lathe("lens", WH_LENS, 0, -0.14, 0, 0.5, 0.18, WH.red, 10); },   // this is its foot
    ];
  const unicycle: Build[] = [
      (b) => {   // the wheel has a fat tyre and a striped hub
        b.cyl(0, 0, 0, UC_R, 0.38, WH.plum, 16, Math.PI / 2);
        b.cyl(0, 0, 0, UC_R * 0.72, 0.4, WH.pink, 14, Math.PI / 2);
        for (let k = 0; k < 4; k++) b.box(0, 0, 0, UC_R * 1.4, 0.1, 0.42, WH.cream, k * Math.PI / 4);
        b.cyl(0, 0, 0, 0.18, 0.5, WH.mustard, 8, Math.PI / 2);
      },
      (b) => {   // the stack runs from the axle up: a fork, a pole, three round cabins and a flag
        for (const z of [-0.28, 0.28]) b.box(0, 0.6, z, 0.12, 1.2, 0.08, WH.plum);
        whTube(b, [[0, 1.1, 0], [0, 4.9, 0]], () => 0.08, () => WH.plum, 6);
        [[1.35, 0.85, WH.teal], [2.55, 0.72, WH.orange], [3.6, 0.58, WH.violet]].forEach(([y, r, c], i) => {
          b.lathe("bulb", WH_BULB, 0, y, 0, r, r * 1.5, c, 12, i);
          b.cyl(r * 0.55, y + r * 0.8, 0, r * 0.42, 0.06, GLASS, 8, 0, Math.PI / 2);
          b.cyl(0, y + 0.08, 0, r * 0.98, 0.1, WH.cream, 12);
        });
        b.box(0.3, 4.75, 0, 0.6, 0.32, 0.03, WH.red);
        lamp(b, 0.86, 1.25, 0, 0.1);
      },
    ];

  // ---- the balloon ----------------------------------------------------------------------------------
  const balloon: Build[] = [
      (b) => {   // this draws the basket (it is at the origin, its bottom 1.2 m up) and the balloon over it
        b.box(0, 0.45, 0, 1.9, 0.9, 1.4, WH.mustard); b.box(0, 0.92, 0, 2.0, 0.1, 1.5, WH.orange);
        for (let i = 0; i < 4; i++) b.box(-0.7 + i * 0.47, 0.45, 0, 0.08, 0.92, 1.42, WH.orange);
        for (const x of [-0.85, 0.85]) for (const z of [-0.6, 0.6]) whTube(b, [[x, 0.9, z], [x * 0.9, 2.5, z * 0.9]], () => 0.025, () => INK, 4);
        b.lathe("puff", WH_PUFF, 0, 2.4, 0, 1.55, 3.2, WH.pink, 14, 0.3);
        b.cyl(0, 3.55, 0, 1.6, 0.32, WH.white, 14); b.cyl(0, 4.35, 0, 1.47, 0.3, WH.white, 14);   // (These are bands round it, a little proud.)
        b.ico(0, 5.62, 0, 0.16, WH.mustard);
        b.box(-1.05, 0.45, 0, 0.2, 0.5, 0.2, INK);
        b.cyl(0, 1.75, 0, 0.22, 0.3, INK, 8); lamp(b, 0, 2.0, 0, 0.18);   // (the burner, aflame)
        lamp(b, 0.98, 0.7, 0, 0.1);
      },
      (b) => { b.box(0, 0, 0, 0.06, 0.9, 0.16, WH.red); b.box(0.01, 0, 0, 0.06, 0.16, 0.9, WH.red); b.ico(0.04, 0, 0, 0.1, WH.mustard); },   // this is the propeller
    ];

  // ---- the teacup ---------------------------------------------------------------------------------
  const CUP: readonly (readonly [number, number])[] = [[0, 0], [0.55, 0.02], [0.72, 0.12], [0.9, 0.45], [1, 0.9], [0.96, 1]];
  // CUP_IN is the cup's inside wall, from the rim down to below the tea. It runs downward, so its faces
  // point in toward the middle: the outside wall is one-sided, and from above its far side shows only
  // these.
  const CUP_IN: readonly (readonly [number, number])[] = [[0.96, 1], [0.93, 1], [0.91, 0.9], [0.87, 0.72]];
  const teacup: Build[] = [
      (b) => {   // the saucer glides on hidden wheels
        b.lathe("lens", WH_LENS, 0, 0.1, 0, 1.4, 0.35, 0xffffff, 16);
        b.cyl(0, 0.36, 0, 1.0, 0.05, WH.pink, 16);
        whTube(b, [[1.2, 0.3, 0], [1.38, 0.55, 0]], () => 0.03, () => INK, 4); lamp(b, 1.4, 0.62, 0, 0.09);   // (a lamp on a stalk at the saucer's rim)
      },
      (b) => {   // this draws the cup, its handle, a band of dots and two riders' heads over its rim
        b.lathe("cup", CUP, 0, 0, 0, 1.15, 1.25, WH.cream, 16);
        b.lathe("cupin", CUP_IN, 0, 0, 0, 1.15, 1.25, WH.cream, 16);
        b.cyl(0, 0.85, 0, 1.08, 0.18, WH.violet, 16);
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; b.ico(Math.cos(a) * 1.07, 0.55, Math.sin(a) * 1.07, 0.09, WH.pink); }
        whTube(b, whCurve(8, (t): WhP3 => [1.05 + Math.sin(t * Math.PI) * 0.45, 1.0 - t * 0.6, 0]), () => 0.08, () => WH.cream, 6, 0, true);
        for (const z of [-0.4, 0.4]) { b.ico(0, 1.35, z, 0.2, SKIN); b.cyl(0, 1.52, z, 0.22, 0.08, z < 0 ? WH.teal : WH.red, 8); }
      },
    ];
  const snail: Build[] = [
      (b) => {   // the shell is a striped spiral coiled on its side, with a door in it
        whTube(b, whCurve(48, (t): WhP3 => { const a = t * 2.6 * TAU, r = 1.25 * (1 - t * 0.85); return [Math.cos(a) * r, Math.sin(a) * r, (0.5 - t) * 0.5]; }),
          (i, t) => 0.62 * (1 - t * 0.8), (i) => (Math.floor(i / 3) % 2 ? WH.orange : WH.butter), 10);
        b.lathe("lens", WH_LENS, 0, -0.1, 0.62, 0.38, 0.2, WH.plum, 10, 0, Math.PI / 2);
      },
      (b) => {   // the head end has a neck, eye stalks and a smile
        whTube(b, whCurve(5, (t): WhP3 => [t * 0.9, 0.3 + t * 0.55, 0]), (i, t) => 0.42 - t * 0.1, () => WH.mint, 10, 0, true);
        for (const z of [-0.2, 0.2]) { whTube(b, [[0.9, 0.85, z * 0.5], [1.0, 1.4, z * 1.4]], () => 0.07, () => WH.mint, 6); eye(b, 1.0, 1.55, z * 1.4, 0.2); }
    whTube(b, whCurve(5, (t): WhP3 => [1.18 + Math.sin(t * Math.PI) * 0.02, 0.62 - Math.sin(t * Math.PI) * 0.1, (t - 0.5) * 0.4]), () => 0.035, () => WH.red, 4, 0, true);
    for (const z of [-0.28, 0.28]) b.ico(1.12, 0.72, z, 0.08, CHEEK, 0.6);
        for (const z of [-0.2, 0.2]) lamp(b, 1.12, 1.78, z * 1.4, 0.07);   // (little lamps atop its eyes)
      },
      ...Array.from({ length: SN_N }, () => (b: Batch) => b.lathe("lens", WH_LENS, 0, 0, 0, 0.62, 0.42, WH.mint, 10, 0, 0, 0)),   // the foot is in pads that ripple
    ];

  return { hamster, strider, caterpillar, pogo, unicycle, balloon, teacup, snail };
} };
