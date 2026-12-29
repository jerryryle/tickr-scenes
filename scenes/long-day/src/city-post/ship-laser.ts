// The franking laser that every ship hides under a hatch in its roof (docs/long-day-cities.md, "Its ambushes"): one
// enormous brass gun, the same on each. It comes up swelling to its full size as it leaves the hatch, runs its barrel out in
// three lengths, and overshoots at each. ship.ts draws it as ShipPose's `laser`, `kick` and `aim` have it.
import * as THREE from "three@0.187.0";
import { shipClamp01, shipEased } from "./ship-hulls.ts";
import type { Batch } from "../geom.ts";
import { SHIP_AMBER, SHIP_BRASS, SHIP_CREAM, SHIP_RED, SHIP_STEEL, shipTurned } from "./ship-shape.ts";
import type { ShipPart, ShipRig } from "./ship-shape.ts";

const GUN_BLUE = 0x27406b, GUN_LIGHT = 0xe2b45a, GUN_DARK = 0x8a5f1e;
const GUN_SIZE = 1.5, GUN_UP = 1.5;           // its size to the drawing below, and m from the roof up to its pivot
const GUN_MOUTH = 3.86;                      // its mouth ahead of the pivot, as drawn
const GUN_HATCH = 0.26, GUN_RISE = [0.16, 0.68] as const, GUN_RUN = [0.5, 1] as const;   // the shares of `laser` over which its hatch opens, it rises and its barrel runs out
// (Up to 1, past it by about a tenth, and back.)
const gunSpring = (x: number, a: number, b: number) => { const u = shipClamp01((x - a) / (b - a)) - 1; return 1 + 2.7 * u ** 3 + 1.7 * u ** 2; };

export class ShipGun {
  private base: ShipPart; private breech: ShipPart; private barrel: ShipPart[]; private heart: ShipPart; private lids: { side: number; part: ShipPart; at: [number, number] }[];
  private m = new THREE.Matrix4(); private tilt = new THREE.Matrix4(); private move = new THREE.Matrix4();
  // `x`: its pivot along the ship. `roof`: the roof's height there. `lids`: the halves of its hatch, right and left, hinged at `hinge` (y, z).
  constructor(private S: ShipRig, private G: ShipRig, private x: number, private roof: number, lids: ShipPart[], hinge: [number, number]) {
    this.lids = [1, -1].map((side, i) => ({ side, part: lids[i], at: [hinge[0], side * hinge[1]] }));
    const T = (b: Batch, prof: [number, number][], color: (i: number) => number, seg = 18) => shipTurned(b, 0, 0, prof, color, seg);
    this.base = S.add((b) => {
      b.cyl(0, -0.98, 0, 0.62, 0.3, SHIP_BRASS, 18); b.cyl(0, -0.8, 0, 0.5, 0.12, SHIP_RED, 18); b.cyl(0, -0.55, 0, 0.3, 0.5, GUN_BLUE, 12);
      for (const z of [-1, 1]) { b.box(0, -0.3, z * 0.62, 0.62, 0.62, 0.12, GUN_BLUE); b.cyl(0, 0, z * 0.62, 0.31, 0.12, GUN_BLUE, 16, Math.PI / 2); b.cyl(0, 0, z * 0.7, 0.19, 0.08, SHIP_BRASS, 12, Math.PI / 2); }
      b.box(0, -0.55, 0, 0.62, 0.14, 1.3, GUN_BLUE);
    });
    // (The breech: a fat drum with a postmark on each side, and a crank wheel at its back.)
    this.breech = S.add((b) => {
      T(b, [[0.42, 0.5], [0.42, 0.6], [0.24, 0.6], [0.24, 0.53], [-0.95, 0.53], [-0.95, 0.6], [-1.1, 0.6], [-1.12, 0.5], [-1.3, 0.34], [-1.36, 0]], (i) => (i < 3 || (i > 3 && i < 7) ? SHIP_BRASS : i === 3 ? GUN_BLUE : SHIP_RED), 20);
      b.cyl(-1.46, 0, 0, 0.08, 0.3, SHIP_STEEL, 8, 0, Math.PI / 2);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.boxR(-1.6, 0.36 * Math.cos(a), 0.36 * Math.sin(a), 0.09, 0.1, 0.21, SHIP_BRASS, a, 0, 0); if (i % 3 === 0) b.boxR(-1.6, 0.18 * Math.cos(a), 0.18 * Math.sin(a), 0.07, 0.34, 0.07, SHIP_BRASS, a, 0, 0); }
      for (const s of [-1, 1]) {
        b.cyl(-0.66, 0, s * 0.5, 0.29, 0.1, SHIP_CREAM, 18, Math.PI / 2); b.cyl(-0.66, 0, s * 0.51, 0.2, 0.1, SHIP_RED, 16, Math.PI / 2); b.cyl(-0.66, 0, s * 0.52, 0.13, 0.1, SHIP_CREAM, 12, Math.PI / 2);
        for (const y of [-0.14, 0, 0.14]) b.box(-0.12, y, s * 0.53, 0.56, 0.055, 0.05, SHIP_CREAM);
      }
      for (const z of [-0.3, 0.3]) { b.cyl(0.05, 0.58, z, 0.085, 1.5, SHIP_STEEL, 8, 0, Math.PI / 2); b.cyl(-0.5, 0.58, z, 0.12, 0.7, SHIP_CREAM, 10, 0, Math.PI / 2); }
    });
    // (Three lengths of barrel, each run out of the one behind it, and the last ends in a trumpet's mouth.)
    const rings = (x0: number, x1: number, r: number, n: number): [number, number][] => { const out: [number, number][] = [[x1, r - 0.06], [x1, r + 0.05], [x1 - 0.12, r + 0.05], [x1 - 0.12, r]]; for (let i = 1; i < n; i++) { const x = x1 - (x1 - x0) * i / n; out.push([x + 0.05, r], [x + 0.05, r + 0.045], [x - 0.05, r + 0.045], [x - 0.05, r]); } out.push([x0, r]); return out; };
    const brass = (i: number) => (i < 3 ? SHIP_RED : i % 4 === 3 ? SHIP_BRASS : GUN_LIGHT);
    this.barrel = [
      S.add((b) => T(b, rings(0.2, 1.5, 0.47, 3), brass)),
      S.add((b) => T(b, rings(0.5, 2.55, 0.39, 4), brass)),
      S.add((b) => T(b, [[3.0, 0], [3.0, 0.2], [3.5, 0.28], [3.78, 0.5], [GUN_MOUTH, 0.62], [GUN_MOUTH + 0.02, 0.7], [GUN_MOUTH - 0.08, 0.74], [GUN_MOUTH - 0.16, 0.66], [3.5, 0.42], [3.2, 0.33], [1.4, 0.31]], (i) => (i < 4 ? GUN_DARK : i < 7 ? SHIP_RED : i === 7 ? GUN_LIGHT : SHIP_BRASS), 20)),
    ];
    this.heart = G.add((b) => { b.cyl(3.06, 0, 0, 0.19, 0.06, 0xfff0c0, 14, 0, Math.PI / 2); shipTurned(b, 0, 0, [[3.48, 0.262], [3.36, 0.24]], () => SHIP_AMBER, 18); shipTurned(b, 0, 0, [[GUN_MOUTH + 0.035, 0.6], [GUN_MOUTH + 0.035, 0.66]], () => 0xffd070, 20); });
  }
  // Its pivot's height over where it comes to rest, and its size, `up` of the way up.
  private at(up: number) { return { y: this.roof + GUN_UP - (1 - up) * (GUN_UP + 0.5), k: GUN_SIZE * (0.2 + 0.8 * up) }; }
  pose(laser: number, kick: number, aim: number) {
    const { S, G, m, tilt, move } = this, open = shipEased(laser, 0, GUN_HATCH);
    for (const { side, part, at } of this.lids) { const a = side * 2.0 * open; S.put(part, m.makeTranslation(0, at[0], at[1]).multiply(tilt.makeRotationX(a)).multiply(move.makeTranslation(0, -at[0], -at[1]))); }
    if (laser <= GUN_RISE[0]) { for (const p of [this.base, this.breech, ...this.barrel]) S.hide(p); G.hide(this.heart); return; }
    const { y, k } = this.at(gunSpring(laser, ...GUN_RISE)), run = gunSpring(laser, ...GUN_RUN);
    S.put(this.base, m.makeScale(k, k, k).setPosition(this.x, y, 0));
    tilt.makeRotationZ(aim + 0.12 * kick).multiply(move.makeScale(k, k, k)).setPosition(this.x, y, 0);
    const put = (rig: ShipRig, p: ShipPart, back: number) => rig.put(p, m.copy(tilt).multiply(move.makeTranslation(-back, 0, 0)));
    put(S, this.breech, 0.3 * kick);
    const slide = [0.75, 1.55, 2.35], slam = [0.4, 0.8, 1.25];
    this.barrel.forEach((p, i) => put(S, p, slide[i] * (1 - run) + slam[i] * kick)); put(G, this.heart, slide[2] * (1 - run) + slam[2] * kick);
  }
  // The middle of its mouth and its barrel's direction, up and run out.
  mouth(at: THREE.Vector3, dir: THREE.Vector3, laser: number, kick: number, aim: number) {
    const a = aim + 0.12 * kick, { y, k } = this.at(gunSpring(laser, ...GUN_RISE)), d = k * (GUN_MOUTH - 2.35 * (1 - gunSpring(laser, ...GUN_RUN)) - 1.25 * kick);
    dir.set(Math.cos(a), Math.sin(a), 0); at.set(this.x + d * dir.x, y + d * dir.y, 0);
  }
}
