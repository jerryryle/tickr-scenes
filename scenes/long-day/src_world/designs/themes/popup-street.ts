// Storybrook's streets as a kindergarten collage (popup-collage.ts): what city.ts and signals.ts
// draw there in place of a real town's street furniture, and its sky.
//
// 1. The street's paper (KG_STREET, laid over city.ts C): a black road with yellow dashes, cream
//    pavements, bright green grass. It is plain paper, with no asphalt or concrete pattern.
// 2. A street tree is a lollipop (kgLolly); a street light a lolly stick with a yellow paper circle on
//    top; a signal a lolly stick holding a black card with three paper circles for its lamps; a stop
//    sign a red paper octagon on a stick. The town has no bins, benches or other street furniture.
// 3. The sky (KgSky) has a big round yellow paper sun with a crayon face and triangle rays, and white
//    paper clouds. The sun stays low in the upper left of whatever way the camera looks, as a child
//    draws it in the corner of every picture; the clouds stand round the horizon and drift. At night
//    a yellow paper crescent moon with a sleeping face takes the sun's place, and yellow paper stars
//    stand round the sky, which is dark blue paper (atmosphere.ts Atmosphere.collage). In rain a grey
//    paper cloud hung with blue drops takes the sun's place and the clouds go grey; in snow or fog
//    the sun stays away and the clouds stay white.
import type { PpCards } from "../../../src/city-popup/popup-cards.ts";
import { kgCut, kgDisc, kgLolly } from "../../../src/city-popup/popup-collage.ts";
import { PCF_STICK } from "../../../src/city-popup/popup-craft.ts";
import { KG } from "../../../src/city-popup/popup-palette.ts";
import type { KgV } from "../../../src/city-popup/popup-street.ts";
import { PP_GLOW_TAG, PP_SIG_TAG, kgHinge } from "../../../src/city-popup/popup-street.ts";
import type { Batch } from "../../../src/geom.ts";
import { mulberry32 } from "../../../src/rng.ts";

export const KG_STREET = {
  asphalt: 0x2b2830, sidewalk: 0xf3e7cc, curb: 0xfbf6ea, white: 0xfbf8f0, yellow: 0xffd02a, grass: 0x3fb54a, parkGrass: 0x3fb54a,
  pavers: 0xf3e7cc, plaza: 0xf3e7cc, path: 0xf3e7cc, pole: PCF_STICK, lampHead: 0xffd02a, trunk: 0x8a5528,
};
// A street tree at (x, y, z), h tall: a lollipop, its own random stream.
export function kgStreetTree(s: Batch, x: number, y: number, z: number, h: number, rnd: () => number) {
  kgLolly(s, x, z, y, Math.max(4.2, Math.min(h, 6.5)), rnd);
}
// A signal at (px, pz) facing the traffic that comes from (-fx, -fz): a lolly stick holding a black
// card with three paper circles, red over yellow over green, each tagged by tag(k) for the lamps'
// material (signals.ts).
export function kgSignal(solid: Batch, lamps: Batch, px: number, pz: number, y0: number, fx: number, fz: number, colors: number[], tag: (k: number) => void) {
  const dx = -fx, dz = -fz, U: [number, number, number] = [dz, 0, -dx], top = y0 + 4.6;
  kgCut(solid, [px, y0, pz], U, [0, 1, 0], [[-0.11, 0], [0.11, 0], [0.12, 3.3], [-0.1, 3.3]], 0.08, PCF_STICK);
  kgCut(solid, [px, y0, pz], U, [0, 1, 0], [[-0.48, 3.1], [0.5, 3.12], [0.47, top - y0 + 0.05], [-0.5, top - y0]], 0.1, KG.black);
  const rot = Math.atan2(dz, -dx);
  for (let k = 0; k < 3; k++) {
    tag(k);
    lamps.cyl(px + dx * 0.07, top - 0.3 - k * 0.42, pz + dz * 0.07, 0.17, 0.06, colors[k], 10, 0, Math.PI / 2, rot);
  }
  lamps.aux.set(0, 0, -1);
}
// A stop sign at (px, pz) facing (ux, uz): a red paper octagon with a white one inside on a stick.
export function kgStopSign(s: Batch, px: number, pz: number, ux: number, uz: number) {
  const U: [number, number, number] = [-uz, 0, ux], oct = (rr: number, v: number) => Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return [rr * Math.cos(a), v + rr * Math.sin(a)]; });
  kgCut(s, [px, 0, pz], U, [0, 1, 0], [[-0.07, 0], [0.07, 0], [0.07, 2.0], [-0.07, 2.0]], 0.06, PCF_STICK);
  kgCut(s, [px + ux * 0.05, 0, pz + uz * 0.05], U, [0, 1, 0], oct(0.55, 2.3), 0.05, KG.red);
  kgCut(s, [px + ux * 0.09, 0, pz + uz * 0.09], U, [0, 1, 0], oct(0.3, 2.3), 0.04, KG.white);
}

// ---- On tabs ---------------------------------------------------------------------------------------
export const KG_TREE_SLOW = 2.2;
// A street light on a tab at (px, pz) over the pavement at y0: a lolly stick with a yellow paper
// circle on top, crossed so it reads from every side, the circle tagged to glow after dark.
export function kgTabLamp(c: PpCards, slot: number, px: number, pz: number, y0: number) {
  const r = mulberry32(Math.round(px * 31 + pz * 17) | 0), h = 4.6;
  c.piece({ block: { x: px, z: pz, y0, slot }, mech: ["extra", "extra"] });
  for (const [U, flat] of [[[1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]]] as [KgV, KgV][]) {
    kgHinge(c, px, y0, pz, U, flat);
    kgCut(c.b, [px, y0, pz], U, [0, 1, 0], [[-0.11, 0], [0.11, 0], [0.12, h], [-0.1, h]], 0.07, PCF_STICK);
    c.b.aux.set(0, 0, PP_GLOW_TAG); kgCut(c.b, [px, y0, pz], U, [0, 1, 0], kgDisc(r, 0, h + 0.3, 0.55, 12), 0.09, KG.yellow, -1, true); c.b.aux.set(0, 0, -1);
  }
  c.flap(null);
}
// A signal on a tab, as kgSignal draws it, lying down away from its traffic; its three lamps are paper
// circles, each tagged by tag(k) with its lamp's [lampTag, node tag, phase code].
export function kgTabSignal(c: PpCards, slot: number, px: number, pz: number, y0: number, fx: number, fz: number, colors: number[], tag: (k: number) => [number, number, number]) {
  const dx = -fx, dz = -fz, U: KgV = [dz, 0, -dx], top = y0 + 4.6, r = mulberry32(Math.round(px * 13 + pz * 7) | 0);
  c.piece({ block: { x: px, z: pz, y0, slot }, mech: ["extra", "extra"] });
  kgHinge(c, px, y0, pz, U, [fx, 0, fz]);
  kgCut(c.b, [px, y0, pz], U, [0, 1, 0], [[-0.11, 0], [0.11, 0], [0.12, 3.3], [-0.1, 3.3]], 0.08, PCF_STICK);
  kgCut(c.b, [px, y0, pz], U, [0, 1, 0], [[-0.48, 3.1], [0.5, 3.12], [0.47, top - y0 + 0.05], [-0.5, top - y0]], 0.1, KG.black);
  for (let k = 0; k < 3; k++) {
    const [lt, node, code] = tag(k);
    c.b.aux.set(lt, node, PP_SIG_TAG - code);
    kgCut(c.b, [px + dx * 0.09, y0, pz + dz * 0.09], U, [0, 1, 0], kgDisc(r, 0, top - y0 - 0.3 - k * 0.42, 0.17, 10, 0.01), 0.04, colors[k], -1, true);
  }
  c.b.aux.set(0, 0, -1);
  c.flap(null);
}
// A stop sign on a tab, as kgStopSign draws it, lying down away from the traffic it faces.
export function kgTabStopSign(c: PpCards, slot: number, px: number, pz: number, ux: number, uz: number, y0: number) {
  const U: KgV = [-uz, 0, ux], oct = (rr: number, v: number) => Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return [rr * Math.cos(a), v + rr * Math.sin(a)]; });
  c.piece({ block: { x: px, z: pz, y0, slot }, mech: ["extra", "extra"] });
  kgHinge(c, px, y0, pz, U, [-ux, 0, -uz]);
  kgCut(c.b, [px, y0, pz], U, [0, 1, 0], [[-0.07, 0], [0.07, 0], [0.07, 2.0], [-0.07, 2.0]], 0.06, PCF_STICK);
  kgCut(c.b, [px + ux * 0.055, y0, pz + uz * 0.055], U, [0, 1, 0], oct(0.55, 2.3), 0.05, KG.red);
  kgCut(c.b, [px + ux * 0.09, y0, pz + uz * 0.09], U, [0, 1, 0], oct(0.3, 2.3), 0.04, KG.white);
  c.flap(null);
}
