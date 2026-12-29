// Loads: how the cargo models are arranged when the crew moves them, the load riding in the
// truck's bed, and walk-on animals.
//
// Carried loads are built once per cargo type into one mesh arranged for the cargo's handling:
// in the arms, stacked on the hand truck, on a pallet for the pallet jack, standing on edge to
// roll, on a dolly to push, or long between two people. A few carry small animations for the
// gag shots (a wobbling inflatable gorilla, a penguin peeking out of its crate, a portable
// toilet's door swinging).
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { Truck } from "./truck.ts";
import { truckLayout } from "./truckspec.ts";
import type { TruckModel } from "./truckspec.ts";
import { CARGO_BY_ID, WHEELED } from "./cargo.ts";
import { bedUnits } from "./chores.ts";
import type { Aboard } from "./journey.ts";
import { CARGO_MODELS } from "./cargomodels.ts";
import { Cow } from "./cow.ts";

export interface CarriedLoad {
  group: THREE.Group;
  size: [number, number, number];   // arrangement extents: length (x), height (y), width (z)
  round: boolean;                    // rolls about z (radius = height / 2)
  animate?: (t: number) => void;
  stir?: (t: number) => void;        // the same, for goods with a `motion` of their own (cargomodels.ts), which move on a hand truck, between two carriers and set down as well
  settle?: (k: number) => void;      // called after animate as the load is set down or taken up, k 1 where it rides: what falls from it ends at the floor
  bars?: [number, number, number];   // a wheeled load's handlebar end (cargomodels.ts)
  // `units` lists where each unit stands in the load's mesh (x, y of its bottom, z, its colour
  // variant), with a dolly under them as variant -1 (test/cargoplace.ts checks them against the
  // bed's). A pallet-jack load's pallet is part of the unit, cargomodels.ts `palletized`.
  units: [number, number, number, number][];
}

// A pushed load without wheels of its own rides a dolly this high, in the hands and in the bed.
const DOLLY_H = 0.12;
const onDolly = (id: string) => CARGO_BY_ID.get(id)?.handling === "push" && !WHEELED.has(id);
const dolly = (b: Batch, x: number, y: number, z: number, l: number, w: number) => b.box(x, y + DOLLY_H / 2, z, l + 0.1, DOLLY_H, w + 0.05, 0x333333);
// bedPieces gives what the bed shows of unit `u` of a cargo standing at p (chores.ts bedUnits): the
// unit as buildCarried has it, on its dolly where it has one (x, y of its bottom, z, its colour
// variant; the dolly's variant is -1).
export function bedPieces(id: string, p: [number, number, number], u: number): [number, number, number, number][] {
  return onDolly(id) ? [[p[0], p[1], p[2], -1], [p[0], p[1] + DOLLY_H, p[2], u]] : [[p[0], p[1], p[2], u]];
}

// How the parts of one of Overpost's goods move in the hands (cargomodels.ts CargoBuild.loose `motion`): part k `g` at
// time t, its pivot `at` in the load, which stands still there. `u` is t with an offset for each unit.
const LOOSE_MOTIONS: Record<string, (g: THREE.Object3D, u: number, k: number, at: THREE.Vector3) => void> = {
  // Drops grow under the load, fall to the ground and start again.
  drip: (g, u, k, at) => { const c = (u / 0.9 + k * 0.37) % 1, f = Math.max(0, c - 0.25) / 0.75; g.position.y = at.y - 0.6 * f * f; g.scale.setScalar(Math.min(1, c * 4) * (c > 0.97 ? 0.01 : 1) + 0.001); },
  // Sheaves of a stack slide, the higher the further.
  sway: (g, u, k, at) => { const a = 0.012 * k * k * Math.sin(u * 2.2 - k * 0.25); g.position.x = at.x + a * 0.6; g.position.z = at.z + a; g.rotation.x = 0.012 * k * Math.sin(u * 2.2 - k * 0.25); },
  // A lid (part 0) jumps on what boils, and its steam rises.
  simmer: (g, u, k, at) => {
    if (k === 0) { const h = Math.abs(Math.sin(u * 9)) * (0.6 + 0.4 * Math.sin(u * 2.3)); g.position.y = at.y + 0.06 * h; g.rotation.set(0.14 * h * Math.sin(u * 5), 0, 0.14 * h * Math.cos(u * 4)); return; }
    const c = (u / 1.5 + k * 0.5) % 1; g.position.y = at.y + 0.45 * c; g.scale.setScalar(0.3 + 1.4 * c * (c > 0.8 ? (1 - c) / 0.2 : 1));
  },
  // A foot taps its toe in bursts.
  tap: (g, u) => { g.rotation.z = Math.sin(u * 2.4) > -0.3 ? 0.42 * Math.abs(Math.sin(u * 8)) : 0; },
  // Somebody looks out, turns either way and ducks in again.
  peek: (g, u, _k, at) => { const c = (u / 3.2) % 1, up = THREE.MathUtils.smoothstep(c, 0, 0.12) - THREE.MathUtils.smoothstep(c, 0.8, 0.92); g.position.y = at.y - 0.3 * (1 - up); g.rotation.y = 1.1 * Math.sin(c * 12); },
  wave: (g, u, k, at) => { g.position.z = at.z + 0.022 * k * Math.sin(u * 3.4 - k * 0.8) + 0.012 * k; g.position.x = at.x + 0.01 * k * Math.sin(u * 2.1 - k * 0.6); g.rotation.x = 0.28 * Math.cos(u * 3.4 - k * 0.8) * Math.min(1, k / 2); },
  orbit: (g, u) => { g.rotation.set(0.42 * Math.cos(u * 1.8), 0, 0.42 * Math.sin(u * 1.8)); },
  bob: (g, u, k, at) => { g.position.y = at.y + 0.035 * Math.sin(u * 2.6 + k * 1.7); g.rotation.set(0.12 * Math.sin(u * 1.9 + k), 0, 0.12 * Math.sin(u * 1.5 + k * 2)); },
  // A door (part 0) is thrown at its catch in threes, and the arm through its letter box (part 1) waves.
  knock: (g, u, k) => { if (k === 1) { g.rotation.x = 0.5 * Math.sin(u * 6); return; } const c = u % 2.2; g.rotation.y = c < 1.2 ? 0.3 * Math.abs(Math.sin(c * Math.PI / 0.4)) : 0; },
  drift: (g, u, _k, at) => { g.position.y = at.y + 0.06 * Math.sin(u * 1.7); g.position.x = at.x + 0.02 * Math.sin(u * 0.9); g.rotation.set(0.06 * Math.sin(u * 1.3), 0.08 * Math.sin(u * 0.8), 0.07 * Math.sin(u * 1.1)); },
  // A blanket (part 0) breathes, and Zs rise beside it.
  snore: (g, u, k, at) => {
    if (k === 0) { g.scale.y = 1 + 0.25 * Math.sin(u * 2.6); return; }
    const c = (u / 2.4 + k * 0.5) % 1; g.position.set(at.x + 0.1 * c, at.y + 0.5 * c, at.z); g.scale.setScalar(Math.sin(Math.PI * c) * 1.1 + 0.001);
  },
  flicker: (g, u, k) => { g.scale.y = 1 + 0.22 * Math.sin(u * 11 + k * 2.1); g.rotation.z = 0.08 * Math.sin(u * 7 + k * 1.3); },
};

// `n` is the units on this trip, for loads carried as a stack (on the hand truck, or two small
// things in the arms).
// `variant`: the first unit's colour variant (as the bed has it: BedLoad).
export function buildCarried(id: string, material: THREE.Material, n = 1, variant = 0): CarriedLoad {
  const c = CARGO_BY_ID.get(id)!, m = CARGO_MODELS[id];
  const [l, h, w] = m.size;
  const b = new Batch(), units: [number, number, number, number][] = [];
  const unit = (x: number, y: number, z: number, v: number, loose = false) => { m.build(b, x, y, z, v, loose); units.push([x, y, z, v]); };
  const group = new THREE.Group();
  let size: [number, number, number] = [l, h, w];
  switch (c.handling) {
    // (A pallet jack's loads each sit on a pallet of their own, cargomodels.ts `palletized`.)
    case "palletJack": unit(0, 0, 0, variant); break;
    case "push":
      if (onDolly(id)) { dolly(b, 0, 0, 0, l, w); units.push([0, 0, 0, -1]); unit(0, DOLLY_H, 0, variant); size = [l, h + DOLLY_H, w]; }
      else unit(0, 0, 0, variant);
      break;
    default:
      // It builds one, or a stack (a hand truck's, or small things in twos in the arms: chores.ts
      // tripGroups), with any loose parts on their own (below).
      for (let k = 0; k < Math.max(1, n); k++) unit(0, k * h, 0, variant + k, !!m.loose);
      size = [l, Math.max(1, n) * h, w];
  }
  group.add(b.build(material)!);
  const load: CarriedLoad = { group, size, round: !!m.round, bars: m.bars, units };
  // The whimsy goods come alive in the hands: the lollipops nod on their sticks, the balloons
  // bob and sway on their ribbons, and the gumdrops and cloud cushions jiggle.
  if (m.loose) {
    const parts: THREE.Object3D[] = [];
    for (let u = 0; u < Math.max(1, n); u++) for (let k = 0; k < m.loose.n; k++) {
      const pb = new Batch(); m.loose.build(pb, k, variant + u);
      const g = new THREE.Group(), [ax, ay, az] = m.loose.at(k); g.add(pb.build(material)!); g.position.set(ax, u * h + ay, az);
      group.add(g); parts.push(g);
    }
    const bob = id === "balloons", move = m.loose.motion ? LOOSE_MOTIONS[m.loose.motion] : null, at = parts.map((g) => g.position.clone()), each = m.loose.n;
    load.animate = move ? (t) => parts.forEach((g, i) => move(g, t + Math.floor(i / each) * 0.7, i % each, at[i])) : (t) => parts.forEach((g, i) => {
      g.rotation.set(0.15 * Math.sin(t * (bob ? 1.7 : 6) + i * 2.1), 0, 0.15 * Math.sin(t * (bob ? 1.3 : 5) + i));
      if (bob) g.scale.y = 1 + 0.08 * Math.sin(t * 2.3 + i);
    });
  }
  if (m.loose?.motion) load.stir = load.animate;
  if (m.loose?.motion === "drip") {
    const drops = group.children.slice(1);
    load.settle = (k) => { for (const g of drops) g.position.y += (Math.max(g.position.y, 0.06) - g.position.y) * k; };
  }
  if (id === "gumdrops" || id === "cloudCushions") { const body = group.children[0]; load.animate = (t) => { const q = Math.sin(t * 8); body.scale.set(1 - 0.03 * q, 1 + 0.06 * q, 1 - 0.03 * q); }; }
  if (id === "frog") load.animate = (t) => { group.rotation.x = 0.1 * Math.sin(t * 2.7); group.position.y += 0.03 * Math.sin(t * 5.1); };
  if (id === "gorilla") load.animate = (t) => { group.rotation.x = 0.12 * Math.sin(t * 3.1); group.rotation.z = 0.08 * Math.sin(t * 2.3 + 1); };
  if (id === "penguin") {
    const pb = new Batch();
    pb.box(0, 0.16, 0, 0.26, 0.32, 0.22, 0x111111); pb.box(0.11, 0.14, 0, 0.05, 0.22, 0.16, 0xf4f4f4); pb.box(0.15, 0.22, 0, 0.08, 0.04, 0.06, 0xf39c12);
    const head = pb.build(material)!; group.add(head);
    load.animate = (t) => { head.position.set(0.1, 0.78 + Math.max(0, Math.sin(t * 2.2)) * 0.3, 0); };
  }
  if (id === "toilet") {
    const db = new Batch(); db.box(0, 0.955, 0.4, 0.04, 1.89, 0.8, 0x1f6ab8);   // (a cm off the cabin's foot: shared planes flicker)
    const door = new THREE.Group(); door.add(db.build(material)!); door.position.set(0.56, 0, -0.4); group.add(door);
    load.animate = (t) => { door.rotation.y = -0.6 - 0.5 * Math.sin(t * 2.7); };
  }
  return load;
}

// ---- the bed ---------------------------------------------------------------------------------
// The load in the truck's bed, from the ledger, each unit where chores.ts bedUnits puts it. One
// mesh, rebuilt only when what is aboard changes, parented to the box body (or the trailer).
export class BedLoad {
  private mesh: THREE.Mesh | null = null;
  private key = "";
  private owner: Truck | null = null;
  constructor(private material: THREE.Material) {}

  update(truck: Truck, aboard: Aboard[]) {
    const key = truck.model + "|" + aboard.map((a) => `${a.cargo}:${a.units}@${a.slot}`).join(",");
    if (key === this.key && truck === this.owner) return;
    this.key = key; this.owner = truck;
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh = null; }
    const L = truckLayout(truck.model);
    if (!aboard.length || (!L.trailer && !truckSpecHasBed(truck.model))) return;
    const b = new Batch();
    for (const a of aboard) {
      const m = CARGO_MODELS[a.cargo];
      if (!m) continue;
      bedUnits(L, truck.model, a.cargo, a.units, a.slot).forEach((p, u) => {
        for (const [x, y, z, v] of bedPieces(a.cargo, p, u)) if (v < 0) dolly(b, x, y, z, m.size[0], m.size[2]); else m.build(b, x, y, z, v);
      });
    }
    const mesh = b.build(this.material);
    if (!mesh) return;
    const bp = truck.bedParent;
    mesh.position.x = bp.offsetX;
    bp.parent.add(mesh);
    this.mesh = mesh;
  }
}
function truckSpecHasBed(m: TruckModel) { return m !== "tractor"; }

// ---- animals ---------------------------------------------------------------------------------
// Walk-on cargo: bodies with separately swinging legs. Goats come in a little line. The cow is the
// farm's (cow.ts), which walks with its own gait.
// (A walking animal's legs swing this far either side of straight down, rad.)
const HERD_SWING = 0.28;
export class Herd {
  readonly animals: { root: THREE.Group; legs: THREE.Group[]; size: [number, number, number]; cow?: Cow }[] = [];
  readonly id: string;
  // `reversed`: animal i is coloured as the bed's unit count - 1 - i (a drop's: the rearmost, the
  // last, led out first, crew.ts walkHerd).
  constructor(id: string, count: number, material: THREE.Material, scene: THREE.Scene, readonly reversed = false) {
    this.id = id;
    const m = CARGO_MODELS[id], L = m.legs!;
    for (let a = 0; a < count; a++) {
      const root = new THREE.Group(), i = reversed ? count - 1 - a : a;
      if (id === "cow") {
        const cow = new Cow(material, 0); root.add(cow.root);
        root.visible = false; scene.add(root);
        this.animals.push({ root, legs: [], size: m.size, cow });
        continue;
      }
      const b = new Batch(); m.build(b, 0, 0, 0, i, true); root.add(b.build(material)!);
      const legs: THREE.Group[] = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const lb = new Batch(); lb.box(0, -L.h / 2, 0, L.t, L.h, L.t, L.color(i));
        const leg = new THREE.Group(); leg.add(lb.build(material)!); leg.position.set(sx * L.lx, L.h, sz * L.lz);
        root.add(leg); legs.push(leg);
      }
      root.visible = false; scene.add(root);
      this.animals.push({ root, legs, size: m.size });
    }
  }
  // Place animal i at (x, y, z) facing yaw, `went` (m) along the way it walks, its legs swinging
  // by `pace` (0 stood, 1 walking). The legs walk in four beats (left hind, left fore, right hind,
  // right fore), each a stride of HERD_SWING either side, as far a cycle as their feet go on the ground.
  pose(i: number, x: number, y: number, z: number, yaw: number, went: number, pace: number) {
    const a = this.animals[i], h = CARGO_MODELS[this.id].legs!.h, cyc = went / (4 * h * Math.sin(HERD_SWING)) + i * 0.3;
    a.root.visible = true;
    if (a.cow) {
      // (Its clock is how far it has walked: it walks at the lead's pace, about 1 m/s, and stands still when that stops.)
      a.root.position.set(x, y, z); a.root.rotation.set(0, yaw, 0);
      a.cow.pose(went, pace, went, 0, i);
      return;
    }
    a.root.position.set(x, y + 0.02 * pace * Math.abs(Math.sin(cyc * Math.PI * 4)), z);
    a.root.rotation.set(0, yaw, 0);
    // (Built hind left, hind right, fore left, fore right.)
    a.legs.forEach((leg, k) => { leg.rotation.z = HERD_SWING * pace * Math.sin((cyc + [0, 0.5, 0.25, 0.75][k]) * Math.PI * 2); });
  }
  hide() { for (const a of this.animals) a.root.visible = false; }
  // (A cow's geometry is shared by every cow, cow.ts: only the herd's own is given back.)
  dispose() { for (const a of this.animals) { a.root.removeFromParent(); if (!a.cow) a.root.traverse((o: any) => o.geometry?.dispose()); } }
}
