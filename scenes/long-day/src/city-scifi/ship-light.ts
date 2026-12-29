// The light model of a ship in flight: about 1,100 triangles, for the Ryder ships in Overpost's traffic (fleet.ts). It has the
// same outline, colours and logo as the ship the camera follows, whose materials it is drawn in (ship.ts ShipCoats), and a
// cockpit that is a dark pane, lit from within after dark.
import * as THREE from "three@0.187.0";
import { SHIP_RIDGE, hullAt, shipBelly } from "./ship-hulls.ts";
import type { SHIP_P3, ShipForm } from "./ship-hulls.ts";
import { Batch } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import type { TruckModel } from "../truckspec.ts";
import { SHIP_AMBER, SHIP_BRASS, SHIP_DARK, SHIP_RED, SHIP_WHITE, shipSkin, shipSteps, shipTurned } from "./ship-shape.ts";
import { SHIP_LOGO, visorK } from "../ship.ts";
import { SHIP_SPECS } from "./ship-specs.ts";
import type { ShipSpec } from "./ship-specs.ts";

const LIGHT_PANE = 0x1f2f5a, LIGHT_GLINT = 0x5f82b4, LIGHT_CABIN = 0xc48a48, LIGHT_WINDOW = 0xffd890;
const LIGHT_ROUND = 6;   // cells round half the hull, two of them the red belly

// Its paint, what always glows, and its lamps, as ShipCoats names them, and its logos.
export interface LightShip { paint: BatchModel; always: BatchModel; lamps: BatchModel; logo: { pos: Float32Array; nrm: Float32Array; uv: Float32Array } }
export function lightShip(model: TruckModel): LightShip {
  const spec = SHIP_SPECS[model], b = new Batch(), take = (draw: (b: Batch, spec: ShipSpec) => void) => { draw(b, spec); return b.take(); };
  return { paint: take(lightBody), always: take(lightGlow), lamps: take(lightLamps), logo: lightLogos(spec) };
}
const lightForm = (spec: ShipSpec, x: number) => [...spec.hulls].reverse().find((F) => F.tail <= x) ?? spec.hulls[0];
const lightQuad = (b: Batch, P: SHIP_P3[], color: number, n: SHIP_P3) => { b.tri(...P[0], ...P[1], ...P[2], color, n); b.tri(...P[0], ...P[2], ...P[3], color, n); };

// The logo on both sides and on the tail.
function lightLogos(spec: ShipSpec) {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], [u0, v0, u1, v1] = SHIP_LOGO.uv, U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const quad = (P: SHIP_P3[], n: SHIP_P3) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...P[i]); nrm.push(...n); uv.push(...U[i]); } };
  const { x, y, w, z } = spec.logo, F = lightForm(spec, x), h = w * SHIP_LOGO.shape / 2, B = spec.bed;
  for (const s of [1, -1]) { const d = s * ((z ?? F.side) + 0.03), e = s * w / 2; quad([[x - e, y - h, d], [x + e, y - h, d], [x + e, y + h, d], [x - e, y + h, d]], [0, 0, s]); }
  if (B) { const e = Math.min(1, B.hw - 0.27), k = e * SHIP_LOGO.shape, X = B.x0 - 0.11, Y = B.top - 0.75; quad([[X, Y - k, -e], [X, Y - k, e], [X, Y + k, e], [X, Y + k, -e]], [-1, 0, 0]); }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv) };
}

function lightBody(b: Batch, spec: ShipSpec) {
  const { hulls, bed, head, engine: E, wing: W } = spec, bow = hulls[hulls.length - 1], hue = (j: number) => (j < 2 ? SHIP_RED : SHIP_WHITE);
  for (const F of hulls) {
    const xs = F.nose1 > F.nose0 ? [F.tail, ...shipSteps(0, Math.PI / 2, 6).map((a) => F.nose0 + (F.nose1 - F.nose0) * Math.sin(a))] : [F.tail, F.nose0], P = [1, -1].map((s) => shipSteps(0, SHIP_RIDGE, LIGHT_ROUND).map((k) => hullAt(F, F.tail, k, s)));
    for (const s of [1, -1]) shipSkin(b, F, xs, () => 0, () => SHIP_RIDGE, LIGHT_ROUND, s, 0, (_, j) => hue(j));
    for (const R of P) for (let j = 0; j < LIGHT_ROUND; j++) b.tri(F.tail, (shipBelly(F, F.tail) + F.roof) / 2, 0, ...R[j], ...R[j + 1], hue(j), [-1, 0, 0]);
  }
  if (head) for (const s of [1, -1]) {
    // (The pane, over its wider brass rim, with a streak of light across it.)
    shipSkin(b, bow, shipSteps(head.visor - 0.07, head.visor + head.long + 0.07, 7), (x) => visorK(head, x, 0.08), () => SHIP_RIDGE, 3, s, 0.03, () => SHIP_BRASS);
    shipSkin(b, bow, shipSteps(head.visor, head.visor + head.long, 7), (x) => visorK(head, x, 0), () => SHIP_RIDGE, 3, s, 0.05, (i) => (i === 1 ? LIGHT_GLINT : LIGHT_PANE));
  }
  if (bed) {
    const x = bed.x0, h = Math.min(1.17, bed.hw - 0.1), leaf = (d: number, i: number, color: number) => lightQuad(b, [[x - d, bed.floor + i, -h + i], [x - d, bed.floor + i, h - i], [x - d, bed.top - i, h - i], [x - d, bed.top - i, -h + i]], color, [-1, 0, 0]);
    leaf(0.05, 0, SHIP_RED); leaf(0.08, 0.16, SHIP_WHITE);
  }
  for (const s of [1, -1]) {
    if (E) shipTurned(b, E.y, s * E.z, [[E.x1 + 0.34, 0], [E.x1, 0.92 * E.r], [E.x1 - 0.3, E.r], [E.x1 - 0.55, 0.94 * E.r], [E.x0 + 0.4, 0.94 * E.r], [E.x0, E.r], [E.x0 + 0.05, 0]], (i) => [SHIP_RED, SHIP_BRASS, SHIP_RED, SHIP_WHITE, SHIP_BRASS, SHIP_DARK][i], 8, bed ? bed.hw - 0.02 : undefined);
    if (W) {
      // (Its wing and the red tip that stands up from the end of it. Both sides of each are drawn.)
      const at = (x: number, o: number, u: number): SHIP_P3 => [W.x + x * W.k, W.y + (u + 0.08 * o) * W.k, s * (W.z + o * W.k)];
      for (const n of [1, -1]) {
        lightQuad(b, [at(-2.3, 0, 0), at(-0.95, 0, 0), at(-1.45, 1.25, 0), at(-2.35, 1.25, 0)], SHIP_WHITE, [0, n, 0]);
        lightQuad(b, [at(-2.4, 1.25, 0), at(-1.42, 1.25, 0), at(-1.9, 1.45, 0.6), at(-2.55, 1.45, 0.6)], SHIP_RED, [0, 0, n]);
      }
    }
  }
}
// Its flames, the engines' and the pads' glow, and the gold line over the red of its belly.
function lightGlow(b: Batch, spec: ShipSpec) {
  const E = spec.engine;
  for (const s of [1, -1]) {
    if (E) { b.cone(E.x0 - 0.95 * E.flame, E.y, s * E.z, 0.33, 1.9 * E.flame, 0xff8a2a, 6, 0, 0, Math.PI / 2); b.cyl(E.x0 - 0.01, E.y, s * E.z, 0.8 * E.r, 0.04, SHIP_AMBER, 8, 0, Math.PI / 2); }
    for (const F of spec.hulls) shipSkin(b, F, lightNose(F), () => 4.02, () => 4.25, 1, s, 0.03, () => SHIP_AMBER);
  }
  for (const x of spec.pads) b.cyl(x, shipBelly(lightForm(spec, x), x) - 0.06, 0, spec.padR - 0.06, 0.1, SHIP_AMBER, 8);
}
// Stations along a length of hull as far as the last but one of lightBody's, to lie on its skin.
const lightNose = (F: ShipForm) => (F.nose1 > F.nose0 ? [F.tail, ...shipSteps(0, Math.PI / 2, 6).slice(0, -1).map((a) => F.nose0 + (F.nose1 - F.nose0) * Math.sin(a))] : [F.tail, F.nose0]);
// Its windows, the light along each shoulder, its headlights and tail lights, a lamp on each wing and the lit foot of its cockpit.
function lightLamps(b: Batch, spec: ShipSpec) {
  const { hulls, bed, head, wing: W } = spec, stern = hulls[0], bow = hulls[hulls.length - 1], home = bed ? stern : bow;
  for (const s of [1, -1]) {
    for (let i = 0; i < spec.windows.n; i++) { const x = spec.windows.x + i * 0.6; shipSkin(b, home, [x, x + 0.38], () => 7.2, () => 7.95, 1, s, 0.03, () => LIGHT_WINDOW); }
    shipSkin(b, home, [home.tail, home.nose0], () => 9.35, () => 9.9, 1, s, 0.03, () => 0xffe6b0);
    b.box(stern.tail - 0.02, stern.belly + 0.23, s * 0.73 * stern.side, 0.05, 0.14, 0.34, 0xff3020);
    if (W) b.box(W.x - 1.9 * W.k, W.y + 0.7 * W.k, s * (W.z + 1.45 * W.k), 0.5, 0.13, 0.1, s > 0 ? 0xfff0c0 : 0xffc860);
    if (head) {
      shipSkin(b, bow, [0.77, 0.865].map((u) => bow.nose0 + u * (bow.nose1 - bow.nose0)), () => 5.1, () => 6.2, 1, s, 0.05, () => 0xffffff);
      const foot = (x: number) => visorK(head, x, 0); shipSkin(b, bow, shipSteps(head.visor, head.visor + head.long, 7), foot, (x) => foot(x) + (SHIP_RIDGE - foot(x)) / 3, 1, s, 0.06, () => LIGHT_CABIN);
    }
  }
}
