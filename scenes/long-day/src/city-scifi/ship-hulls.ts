// The shape of the ships' hulls, as numbers (ship.ts draws them): the sections, the lengths each ship is made of, and
// where its lifting pads are. Nothing here draws, since the journey's planning reads it too (crewbarge.ts padHole).
// All of it is in the truck's frame: x forward, y up from the ground its wheels stand on, z to its right.
import type { TruckModel } from "../truckspec.ts";

export const shipClamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const shipEased = (x: number, a: number, b: number) => { const u = shipClamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export type SHIP_P3 = [number, number, number];

// Half of a hull's cross-section, from under the belly round its right side to the ridge, as shares of half
// its width and of its height. The red of the belly ends at point SHIP_BELT. One is a box with rounded edges, and the other a barrel.
export const SHIP_BOXY: [number, number][] = [[0, 0], [0.5, 0], [0.78, 0.025], [0.95, 0.09], [1, 0.17], [1, 0.4], [1, 0.62], [1, 0.8], [0.97, 0.885], [0.87, 0.95], [0.7, 0.985], [0.4, 1], [0, 1]];
export const SHIP_BARREL: [number, number][] = SHIP_BOXY.map((_, i) => { const a = (i / 12 - 0.5) * Math.PI, c = Math.max(0, Math.cos(a)), s = Math.sin(a), p = 2 / 3.2; return [i % 12 ? c ** p : 0, 0.5 + 0.5 * Math.sign(s) * Math.abs(s) ** p]; });
export const SHIP_BELT = 4, SHIP_RIDGE = 12;

// A length of hull. It is straight from `tail` to `nose0`, and closes in to `nose1` (the same as nose0 where it has no
// nose), whose tip is `tip` up. `side` is half its width. With `red` it is all red, and not only its belly. `keel` lifts its belly to y ahead of a slope from x0 to x1.
export interface ShipForm { tail: number; nose0: number; nose1: number; side: number; belly: number; roof: number; tip: number; rib: [number, number][]; red?: boolean; keel?: { x0: number; x1: number; y: number } }
export const shipBelly = (F: ShipForm, x: number) => F.belly + (F.keel ? (F.keel.y - F.belly) * shipEased(x, F.keel.x0, F.keel.x1) : 0);
// The hull's skin x metres along it, k points round its section (between two points, along the line), `out` metres
// off it, on the right (side 1) or the left (-1). Over the nose the section shrinks and rounds off.
export function hullAt(F: ShipForm, x: number, k: number, side: number, out = 0): SHIP_P3 {
  const u = F.nose1 > F.nose0 ? shipClamp01((x - F.nose0) / (F.nose1 - F.nose0)) : 0, e = shipEased(u, 0, 0.8), belly = shipBelly(F, x);
  const w = F.side * (1 - u ** 2.4) ** 0.6, yt = F.tip + (F.roof - F.tip) * (1 - u ** 1.7) ** 0.75, yb = F.tip - (F.tip - belly) * (1 - u ** 3) ** 0.6;
  const at = (i: number): [number, number] => { const [z, y] = F.rib[i], a = Math.atan2(2 * y - 1, z); return [z + (Math.cos(a) - z) * e, y + (0.5 + 0.5 * Math.sin(a) - y) * e]; };
  const i = Math.min(SHIP_RIDGE - 1, Math.max(0, Math.floor(k))), f = k - i, [z0, y0] = at(i), [z1, y1] = at(i + 1);
  const z = (z0 + (z1 - z0) * f) * w, y = yb + (yt - yb) * (y0 + (y1 - y0) * f), ny = (y - (yt + yb) / 2) / Math.max(0.1, (yt - yb) / 2), nz = z / Math.max(0.1, w), n = Math.hypot(ny ** 3, nz ** 3) || 1;
  return [x + out * u, y + out * ny ** 3 / n, side * (z + out * nz ** 3 / n)];
}
// The point round the section, on its side, that is y metres up at x.
export function hullK(F: ShipForm, x: number, y: number): number {
  let a = 0, b = SHIP_RIDGE;
  for (let i = 0; i < 24; i++) { const k = (a + b) / 2; if (hullAt(F, x, k, 1)[1] < y) a = k; else b = k; }
  return (a + b) / 2;
}

// Each ship's lengths of hull, the one with its bed first and the one with its nose last, and the lifting pads under its belly.
export const SHIP_HULLS: Record<TruckModel, { hulls: ShipForm[]; pads: number[] }> = {
  box26: { hulls: [{ tail: -2.6, nose0: 4.9, nose1: 8.6, side: 1.3, belly: 0.72, roof: 4.12, tip: 1.75, rib: SHIP_BOXY }], pads: [-1.75, 1.75, 4.6] },
  box16: { hulls: [{ tail: -1.7, nose0: 2.95, nose1: 5.1, side: 1.44, belly: 0.5, roof: 3.66, tip: 1.62, rib: SHIP_BARREL }], pads: [1.3, 2.65] },
  reefer: { hulls: [{ tail: -2.6, nose0: 4.75, nose1: 8.6, side: 1.3, belly: 0.72, roof: 4.06, tip: 1.45, rib: SHIP_BOXY }], pads: [-1.75, 1.75, 4.6] },
  flatbed: { hulls: [{ tail: -2.7, nose0: 5.4, nose1: 5.4, side: 1.3, belly: 0.7, roof: 1.28, tip: 1, rib: SHIP_BOXY }, { tail: 5.36, nose0: 6.05, nose1: 8.6, side: 1.32, belly: 0.7, roof: 3.7, tip: 1.7, rib: SHIP_BOXY }], pads: [-1.75, 1.75, 4.6] },
  tractor: { hulls: [{ tail: -1.4, nose0: 2.35, nose1: 2.35, side: 1.02, belly: 0.62, roof: 1.06, tip: 1, rib: SHIP_BOXY, red: true }, { tail: 2.3, nose0: 3.75, nose1: 6.4, side: 1.34, belly: 0.66, roof: 3.86, tip: 1.6, rib: SHIP_BOXY }], pads: [1.9, 3.5] },
};
