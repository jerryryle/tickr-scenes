// The five ships that Ryder's trucks are in a flown town (docs/long-day-cities.md, "Its vehicles"), as ship.ts draws them:
// the lengths of each one's hull and where its cockpit, engines, wings, wheels, hatch and logo are. A ship's cargo bed is
// its truck's (truckspec.ts), so the crew's work in it is the same, and its nose is where the truck's is. With its wings
// folded, nothing on one is over 2.02 m from its middle.
import { Batch } from "../geom.ts";
import { SHIP_BOXY, SHIP_HULLS } from "./ship-hulls.ts";
import type { ShipForm } from "./ship-hulls.ts";
import { FIFTH_WHEEL, SPECS, TRAILER, truckLayout } from "../truckspec.ts";
import type { TruckModel } from "../truckspec.ts";
import { SHIP_BRASS, SHIP_CREAM, SHIP_DARK, SHIP_DECK, SHIP_PLY, SHIP_RED, SHIP_STEEL, SHIP_WHITE, shipSteps, shipTurned } from "./ship-shape.ts";

export interface ShipBed { x0: number; x1: number; floor: number; top: number; hw: number }
export interface ShipSpec {
  hulls: ShipForm[];                 // the lengths of its hull, the one with its bed first and the one with its nose last
  bed: ShipBed | null;               // its hold, with a tail that opens (an open deck is no hold)
  ramp: number;                      // m: the tail's run on the ground, let down as the ramp
  tube: boolean;                     // whether it can let down a delivery tube
  axles: number[]; legs: { y: number; z: number };   // its wheels' axles, and the pivot of a wheel's leg
  pads: number[]; padR: number;      // the lifting pads under its belly
  logo: { x: number; y: number; w: number; z?: number }; back: { x: number; y: number; w: number } | null;   // the logo on each side (`z`: on a board that far out, and not on the hull's skin), and on its back where that is no tail
  windows: { x: number; n: number }; // the first of the lit windows along each side, and how many
  head: { pilot: { x: number; y: number }; visor: number; long: number; desk: number } | null;   // the pilot's hips, the window's back end and length, half the desk's width
  engine: { y: number; z: number; x0: number; x1: number; r: number; flame: number } | null;     // the drum on each side, and its flame's length to the Freighter's
  wing: { x: number; y: number; z: number; k: number } | null;   // its hinge, and its size to the Freighter's
  hatch: [number, number] | null;    // the laser's, in the roof, from x to x
  cold?: number;                     // a ship that trails cold vapour from here (x), with a line of cold blue over its belly
  extra?: (b: Batch) => void;        // what only this ship has
}
const bedOf = (m: TruckModel): ShipBed => SPECS[m].cargo!, axlesOf = (m: TruckModel) => [...SPECS[m].rearAxles, SPECS[m].frontAxle];
const FROST = 0xbfe6f0, FROST_PALE = 0xe6f6fa, FROST_DEEP = 0x8fcfe4;

export const SHIP_SPECS: Record<TruckModel, ShipSpec> = {
  // The Freighter: a long hull with a fold-down tail.
  box26: {
    ...SHIP_HULLS.box26,
    bed: bedOf("box26"), ramp: truckLayout("box26").rampRun, tube: true, axles: axlesOf("box26"), legs: { y: 0.95, z: 0.94 }, padR: 0.62,
    logo: { x: 2.05, y: 2.44, w: 5.75 }, back: null, windows: { x: -0.62, n: 9 }, head: { pilot: { x: 6.5, y: 2.5 }, visor: 5.5, long: 2.35, desk: 0.65 },
    engine: { y: 1.34, z: 1.36, x0: -2.5, x1: 1.1, r: 0.44, flame: 1 }, wing: { x: 0, y: 2.0, z: 1.39, k: 1 }, hatch: [2.3, 4.1],
  },
  // The Hopper: a short, round pod with a snub nose.
  box16: {
    ...SHIP_HULLS.box16,
    bed: bedOf("box16"), ramp: truckLayout("box16").rampRun, tube: true, axles: axlesOf("box16"), legs: { y: 0.87, z: 0.86 }, padR: 0.56,
    logo: { x: 1.08, y: 1.98, w: 3.5 }, back: null, windows: { x: -1.05, n: 6 }, head: { pilot: { x: 3.85, y: 2.05 }, visor: 3.15, long: 1.62, desk: 0.42 },
    engine: { y: 0.98, z: 1.36, x0: -1.75, x1: 0.35, r: 0.42, flame: 0.8 }, wing: { x: 0.3, y: 2.1, z: 1.47, k: 0.82 }, hatch: [0.9, 2.6],
  },
  // The Cryo ship: a deep-chinned hull with two frosted tanks on its back.
  reefer: {
    ...SHIP_HULLS.reefer,
    bed: bedOf("reefer"), ramp: truckLayout("reefer").rampRun, tube: true, axles: axlesOf("reefer"), legs: { y: 0.95, z: 0.94 }, padR: 0.62,
    logo: { x: 2.05, y: 2.3, w: 5.4 }, back: null, windows: { x: 3.58, n: 2 }, head: { pilot: { x: 6.35, y: 2.42 }, visor: 5.35, long: 2.35, desk: 0.65 },
    engine: { y: 1.34, z: 1.36, x0: -2.5, x1: 0.3, r: 0.44, flame: 1 }, wing: { x: 0, y: 2.0, z: 1.39, k: 1 }, hatch: [3.0, 4.6], cold: -2.7,
    extra: (b) => {
      const R = 0.66, x0 = -2.5, x1 = 2.4, y = 4.42;
      for (const z of [-0.7, 0.7]) {
        const round = (x: number, d: number): [number, number][] => shipSteps(0, Math.PI / 2, 3).map((a) => [x + d * 0.42 * Math.sin(a), R * Math.cos(a)]);
        // (White with rime at both ends and round the middle, with a brass band by each.)
        shipTurned(b, y, z, [...round(x1 - 0.42, 1).reverse(), [x1 - 0.75, R], [0.55, R], [-0.6, R], [x0 + 0.75, R], ...round(x0 + 0.42, -1)], (i) => (i === 5 || i === 7 ? FROST : FROST_PALE), 12);
        for (const x of [x0 + 0.72, x1 - 0.72]) shipTurned(b, y, z, [[x + 0.1, R], [x + 0.1, R + 0.06], [x - 0.1, R + 0.06], [x - 0.1, R]], () => SHIP_BRASS, 12);
        b.box((x0 + x1) / 2, y - 0.42, z * 1.02, x1 - x0 - 0.7, 0.34, 0.5, SHIP_WHITE);   // (its cradle)
        // (A valve and its red wheel on the front end, and a pipe down into the roof.)
        b.cyl(x1 + 0.22, y, z, 0.24, 0.06, SHIP_RED, 10, 0, Math.PI / 2); b.cyl(x1 + 0.1, y, z, 0.09, 0.3, SHIP_BRASS, 6, 0, Math.PI / 2); b.cyl(x1 + 0.1, y - 0.25, z, 0.07, 0.5, SHIP_BRASS, 6);
        // (Icicles off the outer edge.)
        const s = Math.sign(z);
        for (let i = 0; i < 8; i++) { const h = [0.7, 0.36, 0.95, 0.5, 0.8, 0.34, 0.62, 0.42][i]; b.cone(x0 + 0.35 + i * 0.6, 3.92 - h / 2, s * 1.36, 0.17, h, i % 2 ? FROST : FROST_DEEP, 4, Math.PI); }
        b.box((x0 + x1) / 2, 3.95, s * 1.28, x1 - x0 - 0.1, 0.2, 0.3, FROST_PALE);
        // (More along the engine's drum.)
        for (let i = 0; i < 4; i++) { const h = [0.3, 0.46, 0.26, 0.38][i]; b.cone(-1.9 + i * 0.5, 0.94 - h / 2, s * 1.42, 0.11, h, FROST, 4, Math.PI); }
      }
    },
  },
  // The Sky sled: an open deck behind a crew pod.
  flatbed: {
    ...SHIP_HULLS.flatbed,
    bed: null, ramp: 0, tube: false, axles: axlesOf("flatbed"), legs: { y: 0.95, z: 0.94 }, padR: 0.62,
    logo: { x: 3.05, y: 0.74, w: 3.0, z: 1.455 }, back: { x: 5.33, y: 2.95, w: 2.15 }, windows: { x: 0, n: 0 }, head: { pilot: { x: 6.8, y: 2.2 }, visor: 6.15, long: 1.85, desk: 0.5 },
    engine: { y: 1.92, z: 1.5, x0: 5.42, x1: 7.0, r: 0.46, flame: 0.8 }, wing: { x: 7.85, y: 2.72, z: 1.37, k: 0.9 }, hatch: [5.42, 6.05],
    extra: (b) => {
      const D = SPECS.flatbed.cargo!;
      for (let i = 0; i < 6; i++) { const w = 2 * D.hw / 6; b.span(D.x0 - 0.05, D.floor - 0.05, -D.hw + i * w, D.x1 + 0.08, D.floor, -D.hw + (i + 1) * w, i % 2 ? SHIP_PLY : 0xb8925f); }
      for (const s of [-1, 1]) {
        // (Its rail stands no higher than the deck, so goods slide on and off over it.)
        b.span(D.x0 - 0.06, D.floor - 0.13, s * (D.hw + 0.005), D.x1 + 0.08, D.floor - 0.005, s * (D.hw + 0.09), SHIP_RED);
        for (let x = D.x0 + 0.4; x < D.x1; x += 1.2) b.box(x, D.floor - 0.09, s * (D.hw + 0.1), 0.22, 0.2, 0.09, SHIP_BRASS);
        b.span(5.24, D.floor, s * 1.0, 5.36, 3.1, s * 1.16, SHIP_BRASS);   // (the headboard's posts)
      }
      // (A board hung on each side carries the logo, since the deck's edge is too low for it.)
      for (const s of [-1, 1]) { b.span(1.35, 0.27, s * 1.39, 4.75, 1.18, s * 1.45, SHIP_WHITE); b.span(1.29, 0.21, s * 1.38, 4.81, 0.29, s * 1.46, SHIP_RED); for (const x of [1.32, 4.78]) b.span(x - 0.05, 0.21, s * 1.38, x + 0.05, 1.2, s * 1.465, SHIP_BRASS); }
      b.span(5.26, D.floor, -1.0, 5.355, 2.45, 1.0, SHIP_DARK); b.span(5.25, 2.42, -1.16, 5.36, 2.54, 1.16, SHIP_BRASS);
    },
  },
  // The Tug, which pulls the barge by the tongue under its front.
  tractor: {
    ...SHIP_HULLS.tractor,
    bed: null, ramp: 0, tube: false, axles: axlesOf("tractor"), legs: { y: 0.95, z: 0.94 }, padR: 0.55,
    logo: { x: 3.15, y: 3.16, w: 1.6 }, back: null, windows: { x: 0, n: 0 }, head: { pilot: { x: 4.75, y: 2.35 }, visor: 3.95, long: 1.95, desk: 0.55 },
    engine: { y: 1.34, z: 1.5, x0: 2.3, x1: 3.75, r: 0.52, flame: 0.75 }, wing: { x: 4.05, y: 1.86, z: 1.4, k: 0.6 }, hatch: [2.4, 3.85],
    extra: (b) => {
      b.cyl(FIFTH_WHEEL, 1.08, 0, 0.5, 0.07, SHIP_BRASS, 16); b.cyl(FIFTH_WHEEL, 1.12, 0, 0.12, 0.1, SHIP_STEEL, 8);
      // (Two rubber fenders on its back, as a tug's bow has, and a brass bumper round its chin.)
      for (const y of [1.6, 2.5]) for (const z of [-0.7, 0, 0.7]) b.cyl(2.28, y, z, 0.2, 0.16, SHIP_DARK, 8, 0, Math.PI / 2);
    },
  },
};
// The barge, in the trailer's frame: its kingpin is over the tug's tongue, and its keel is cut away over that.
export const BARGE_SPEC: ShipSpec = {
  hulls: [{ tail: TRAILER.rear, nose0: TRAILER.front + 0.05, nose1: TRAILER.front + 0.05, side: 1.37, belly: 0.72, roof: 4.38, tip: 2, rib: SHIP_BOXY, keel: { x0: -4.6, x1: -2.5, y: 1.13 } }],
  bed: { x0: TRAILER.rear, x1: TRAILER.front, floor: TRAILER.floor, top: TRAILER.top, hw: TRAILER.hw }, ramp: truckLayout("tractor").rampRun, tube: false,
  axles: TRAILER.axles, legs: { y: 0.95, z: 0.97 }, pads: [-7.7, -5.6], padR: 0.62, logo: { x: -5.3, y: 2.86, w: 7.4 }, back: null, windows: { x: 0, n: 0 }, head: null, engine: null, wing: null, hatch: null,
  extra: (b) => {
    // (Red hoops round it, and brass corners with cream caps at its front, where the tug nudges it.)
    for (const s of [-1, 1]) {
      for (const x of [-11.0, 0.35]) b.span(x - 0.09, 1.55, s * 1.36, x + 0.09, 4.0, s * 1.40, SHIP_RED);
      b.span(1.14, 1.3, s * 1.18, 1.31, 3.9, s * 1.4, SHIP_BRASS); b.span(1.13, 2.45, s * 1.17, 1.33, 2.75, s * 1.42, SHIP_CREAM);
    }
    b.span(1.24, 1.5, -0.9, 1.3, 3.7, 0.9, SHIP_DECK);
  },
};
