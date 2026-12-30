// The refusal laser that every ship hides under a hatch in its roof (docs/long-day-cities.md, "Its ambushes"): one enormous
// dark gun with glowing coils, the same on each. A refused delivery has to be marked REFUSED, and the laser burns the word on. A
// billboard is a delivery in law, and is too thin to survive it. The gun comes up swelling to its full size as it leaves the
// hatch, runs its barrel out in three lengths, and overshoots at each. ship.ts draws it as ShipPose's `laser`, `kick` and `aim` have it.
import * as THREE from "three@0.187.0";
import { PO_LOOK } from "./scifi-palette.ts";
import { shipClamp01, shipEased } from "./ship-hulls.ts";
import type { Batch } from "../geom.ts";
import { shipTurned } from "./ship-shape.ts";
import type { ShipPart, ShipRig } from "./ship-shape.ts";

// (Its reds are its own. A refusal has to be told from the town's neon.)
export const GUN_DARK = PO_LOOK.dark, GUN_BODY = PO_LOOK.c.wood, GUN_PALE = PO_LOOK.c.steel, GUN_RED = 0xe0102c, GUN_LIT = 0xff3a5c;
const GUN_WHITE = 0xf4f7ff, GUN_HOT = 0xffd0d8;   // its light: the coils, and what is hottest
const GUN_SIZE = 1.5, GUN_UP = 1.5;           // its size to the drawing below, and m from the roof up to its pivot
const GUN_MOUTH = 3.86;                      // its mouth ahead of the pivot, as drawn
const GUN_HATCH = 0.26, GUN_RISE = [0.16, 0.68] as const, GUN_RUN = [0.5, 1] as const;   // the shares of `laser` over which its hatch opens, it rises and its barrel runs out
// (Up to 1, past it by about a tenth, and back.)
const gunSpring = (x: number, a: number, b: number) => { const u = shipClamp01((x - a) / (b - a)) - 1; return 1 + 2.7 * u ** 3 + 1.7 * u ** 2; };

export class ShipGun {
  private base: ShipPart; private breech: ShipPart; private barrel: ShipPart[]; private lit: ShipPart[]; private lids: { side: number; part: ShipPart; at: [number, number] }[];
  private m = new THREE.Matrix4(); private tilt = new THREE.Matrix4(); private move = new THREE.Matrix4();
  // `x`: its pivot along the ship. `roof`: the roof's height there. `lids`: the halves of its hatch, right and left, hinged at `hinge` (y, z).
  constructor(private S: ShipRig, private G: ShipRig, private x: number, private roof: number, lids: ShipPart[], hinge: [number, number]) {
    this.lids = [1, -1].map((side, i) => ({ side, part: lids[i], at: [hinge[0], side * hinge[1]] }));
    const T = (b: Batch, prof: [number, number][], color: (i: number) => number, seg = 18) => shipTurned(b, 0, 0, prof, color, seg);
    this.base = S.add((b) => {
      b.cyl(0, -0.98, 0, 0.62, 0.3, GUN_DARK, 8); b.cyl(0, -0.79, 0, 0.52, 0.1, GUN_PALE, 8); b.cyl(0, -0.55, 0, 0.3, 0.5, GUN_BODY, 8);
      for (const z of [-1, 1]) { b.box(0, -0.3, z * 0.62, 0.62, 0.62, 0.12, GUN_DARK); b.cyl(0, 0, z * 0.62, 0.31, 0.12, GUN_DARK, 8, Math.PI / 2); b.cyl(0, 0, z * 0.7, 0.17, 0.08, GUN_PALE, 8, Math.PI / 2); }
      b.box(0, -0.55, 0, 0.62, 0.14, 1.3, GUN_DARK);
    });
    // (The breech: a fat dark drum with a red bar for "refused" on each side, cooling fins at its back and two tanks on top.)
    this.breech = S.add((b) => {
      T(b, [[0.42, 0.42], [0.42, 0.6], [0.2, 0.6], [0.1, 0.53], [-0.98, 0.53], [-1.08, 0.6], [-1.2, 0.6], [-1.28, 0.44], [-1.28, 0]], (i) => (i < 3 || (i > 4 && i < 8) ? GUN_PALE : i === 4 ? GUN_DARK : GUN_BODY), 12);
      b.cyl(-1.42, 0, 0, 0.2, 0.36, GUN_DARK, 8, 0, Math.PI / 2); for (const x of [-1.35, -1.46, -1.57]) b.cyl(x, 0, 0, 0.44, 0.06, GUN_BODY, 12, 0, Math.PI / 2);
      for (const s of [-1, 1]) { b.box(-0.43, 0, s * 0.52, 1.0, 0.48, 0.08, GUN_RED); b.box(-0.43, 0, s * 0.54, 0.74, 0.15, 0.08, GUN_WHITE); }
      for (const z of [-0.3, 0.3]) { b.cyl(-0.33, 0.58, z, 0.12, 0.96, GUN_BODY, 8, 0, Math.PI / 2); b.cyl(0.3, 0.58, z, 0.07, 0.4, GUN_PALE, 8, 0, Math.PI / 2); }
    });
    // (Three lengths of barrel, each run out of the one behind it. Lit coils stand in the grooves of the first two, and the last ends in a wide emitter.)
    const grooved = (x0: number, x1: number, r: number, at: number[]): [number, number][] => [[x1, r - 0.08], [x1, r + 0.05], [x1 - 0.14, r + 0.05], [x1 - 0.14, r], ...at.flatMap((x): [number, number][] => [[x + 0.13, r], [x + 0.13, r - 0.07], [x - 0.13, r - 0.07], [x - 0.13, r]]), [x0, r]];
    const steel = (i: number) => (i < 3 ? GUN_PALE : i % 4 === 3 ? GUN_BODY : GUN_DARK), M = GUN_MOUTH, C0 = [1.08, 0.62], C1 = [2.15, 1.72];
    this.barrel = [
      S.add((b) => T(b, grooved(0.2, 1.5, 0.47, C0), steel, 12)),
      S.add((b) => T(b, grooved(0.5, 2.55, 0.39, C1), steel, 12)),
      S.add((b) => T(b, [[3.3, 0], [3.3, 0.36], [M, 0.52], [M + 0.02, 0.62], [M - 0.1, 0.72], [M - 0.2, 0.72], [M - 0.2, 0.66], [M - 0.32, 0.66], [M - 0.32, 0.72], [M - 0.48, 0.72], [3.12, 0.42], [2.95, 0.31], [1.4, 0.31]], (i) => (i < 2 || (i > 4 && i < 8) ? GUN_DARK : i < 5 ? GUN_PALE : i === 8 ? GUN_RED : GUN_BODY), 12)),
    ];
    // (What glows: a lamp at its back, the coils, and in the mouth a hot core with a ring round it.)
    const coils = (b: Batch, at: number[], r: number) => { for (const x of at) T(b, [[x + 0.1, r - 0.09], [x + 0.08, r + 0.045], [x - 0.08, r + 0.045], [x - 0.1, r - 0.09]], () => GUN_LIT, 12); };
    this.lit = [
      G.add((b) => { b.cyl(-1.625, 0, 0, 0.26, 0.04, GUN_LIT, 10, 0, Math.PI / 2); }),
      G.add((b) => coils(b, C0, 0.47)), G.add((b) => coils(b, C1, 0.39)),
      G.add((b) => { b.cyl(3.33, 0, 0, 0.3, 0.05, GUN_HOT, 12, 0, Math.PI / 2); T(b, [[M + 0.035, 0.52], [M + 0.035, 0.6]], () => GUN_LIT, 12); T(b, [[M - 0.21, 0.6], [M - 0.23, 0.73], [M - 0.29, 0.73], [M - 0.31, 0.6]], () => GUN_LIT, 12); }),
    ];
  }
  // Its pivot's height over where it comes to rest, and its size, `up` of the way up.
  private at(up: number) { return { y: this.roof + GUN_UP - (1 - up) * (GUN_UP + 0.5), k: GUN_SIZE * (0.2 + 0.8 * up) }; }
  pose(laser: number, kick: number, aim: number) {
    const { S, G, m, tilt, move } = this, open = shipEased(laser, 0, GUN_HATCH);
    for (const { side, part, at } of this.lids) { const a = side * 2.0 * open; S.put(part, m.makeTranslation(0, at[0], at[1]).multiply(tilt.makeRotationX(a)).multiply(move.makeTranslation(0, -at[0], -at[1]))); }
    if (laser <= GUN_RISE[0]) { for (const p of [this.base, this.breech, ...this.barrel]) S.hide(p); for (const p of this.lit) G.hide(p); return; }
    const { y, k } = this.at(gunSpring(laser, ...GUN_RISE)), run = gunSpring(laser, ...GUN_RUN);
    S.put(this.base, m.makeScale(k, k, k).setPosition(this.x, y, 0));
    tilt.makeRotationZ(aim + 0.12 * kick).multiply(move.makeScale(k, k, k)).setPosition(this.x, y, 0);
    const put = (rig: ShipRig, p: ShipPart, back: number) => rig.put(p, m.copy(tilt).multiply(move.makeTranslation(-back, 0, 0)));
    put(S, this.breech, 0.3 * kick); put(G, this.lit[0], 0.3 * kick);
    const slide = [0.75, 1.55, 2.35], slam = [0.4, 0.8, 1.25];
    this.barrel.forEach((p, i) => { const back = slide[i] * (1 - run) + slam[i] * kick; put(S, p, back); put(G, this.lit[i + 1], back); });
  }
  // The middle of its mouth and its barrel's direction, up and run out.
  mouth(at: THREE.Vector3, dir: THREE.Vector3, laser: number, kick: number, aim: number) {
    const a = aim + 0.12 * kick, { y, k } = this.at(gunSpring(laser, ...GUN_RISE)), d = k * (GUN_MOUTH - 2.35 * (1 - gunSpring(laser, ...GUN_RUN)) - 1.25 * kick);
    dir.set(Math.cos(a), Math.sin(a), 0); at.set(this.x + d * dir.x, y + d * dir.y, 0);
  }
}
