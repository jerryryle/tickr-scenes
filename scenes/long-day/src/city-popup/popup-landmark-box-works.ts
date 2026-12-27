// What the scene keeps as code of src_world/designs/themes/popup-landmark-box-works.ts, which says
// what it draws: what is drawn most often, what other modules use, and what the design tables have no
// form for.
import * as THREE from "three@0.187.0";
import type { PpCards } from "./popup-cards.ts";
import { PCF_STICK, applyCraftPaper } from "./popup-craft.ts";
import { PP_EDGE_WHITE, ppCard } from "./popup-kit.ts";
import { KG } from "./popup-palette.ts";
import type { CityPlan } from "../cityplan.ts";
import type { DockLayout } from "../facilities.ts";
import { worksAnchor } from "../facilities.ts";
import type { Quad } from "../geom.ts";
import { Batch, materialSpeck } from "../geom.ts";

// Where the works' pop-up cards go: the chunk's cards, a slot for a panel of its own (its middle and
// half sizes, in the tile's coordinates as the cards are), and a point of the site's frame (a, n)
// in the tile's coordinates. (P, the batches' points, are in the frame the batches are drawn in,
// which the chunk moves into place afterwards; the cards are not moved.)
export interface BoxWorksCards { cards: PpCards; slot: (x: number, z: number, hx: number, hz: number) => number; at: (a: number, n: number) => [number, number] }
// The works' layout in the site's frame. The hall's panel spans the block's width from just behind
// the dock wall to the block's back. The box line runs along a at n = line.n, its stations at the
// a given for each.
export const BOX_WORKS = {
  y0: 0.13,                                   // the block's raised base (grid.ts LOT_TOP)
  warehouse: 5.0,                             // metres: the warehouse runs this deep behind its dock wall
  panel: { a0: 9.4, a1: 50.6, back: 41.7, gap: 0.3 },   // (gap: behind the warehouse)
  factory: { a: 6.0, d: 2.3, h: 7.4, teeth: 4, tooth: 2.4, chimney: { u: 3.6, v: 1.0, w: 1.3, h: 3.4 } },   // (half-widths along u and v; heights; teeth must be even, bxwFactory)
  line: { n: 8.5, table: 1.18, reel: 48.9, reelR: 1.25, cutter: 45.3, crease: 43.0, folder: 40.4, belt: [39.6, 35.2] as const, pallet: 34.3 },
  box: { w: 1.0, d: 1.2, h: 0.6 },            // a box: along a, along n, its sides' height
  period: 2.0,                                // seconds between blanks
};
export const BXW = BOX_WORKS;
// The works' colours, the child's paper (popup-collage.ts KG): brown paper board and its shaded
// inside, cream paper for the yard and the platform, the machines yellow and red on blue legs.
const BXW_KRAFT = 0xc9955c, BXW_KRAFT_IN = 0x7a5636;
export const BXW_OX = KG.red;
const BXW_MUSTARD = KG.yellow, BXW_NAVY = KG.blue;
export const BXW_CHAR = KG.black, BXW_WOOD = PCF_STICK;
export const BXW_INK = KG.black;

// ---- The box line --------------------------------------------------------------------------------
// The box line beside the yard, in the world: its stands, tables and stacks, still, and its moving
// parts, posed by scene time from one angle (update). Everything is built in the site's frame (x =
// a, y up, z = n) inside one group, which the frame's map moves into the world.
//
// A blank's life, from the moment the cutter cuts it from the web: it rides flat to the folder over
// two periods, past the creasing wheels; at the folder the arms fold its four sides up over most of a
// period while the plunger presses its floor; then the box rides the belt to the pallet over three
// periods, and falls off its end onto the flat stack on the pallet, folding its sides in over its
// floor as it falls. It lies on top of the stack until the next one lands on it, and then the next
// one takes its place, a flat box just like it.
const BXW_FLAT = 2, BXW_FOLD = 1, BXW_RIDE = 3, BXW_DROP = 0.5, BXW_STAY = 1.0;
// The flat stack: BXW_STACK flat boxes on the pallet, each BXW_FLAT_H thick (the floor and the three
// layers of sides folded in over it), with the falling one landing on top. A folded side lies at
// its own height over the floor: the two sides along a meet in the middle on the first layer, and
// the two along n, which overlap in the middle, lie one over the other above them.
const BXW_STACK = 3, BXW_FLAT_H = 0.16, BXW_LAYER = [0.08, 0.12, 0.04, 0.04];
const BXW_LIFE = BXW_FLAT + BXW_FOLD + BXW_RIDE + BXW_DROP + BXW_STAY;
export class BoxWorksFx {
  private group = new THREE.Group();
  samples() { return [materialSpeck(this.mat)]; }
  private mat = (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); applyCraftPaper(m); return m; })();   // (the town's paper, by PCF.on: popup-craft.ts)
  private reel: THREE.Object3D | null = null;
  private wheels: THREE.Object3D[] = [];
  private blade: THREE.Object3D | null = null;
  private plunger: THREE.Object3D | null = null;
  private arms: THREE.Object3D[] = [];
  private items: { o: THREE.Object3D; sides: THREE.Object3D[] }[] = [];
  private ticks: THREE.Object3D[] = [];
  private cleats: THREE.Object3D[] = [];

  constructor(private readonly world: THREE.Object3D) { world.add(this.group); this.group.matrixAutoUpdate = false; }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.traverse((c) => { if (c instanceof THREE.Mesh) c.geometry.dispose(); }); }
    this.reel = null; this.wheels = []; this.blade = null; this.plunger = null; this.arms = []; this.items = []; this.ticks = []; this.cleats = [];
    this.group.visible = false;
  }

  build(plan: CityPlan, _layout: (bx: number, bz: number) => DockLayout | null) {
    this.clear();
    if (plan.style.theme?.id !== "popup") return;
    const A = worksAnchor(plan); if (!A) return;
    const G = plan.graph;
    this.buildAt((a, n) => { const p = G.facePt(A.face, a + A.delta, n); return [p.x, p.z]; });
  }

  // buildAt builds the line in the frame P maps the site's (a, n) into (a tool scene builds it here
  // directly).
  buildAt(P: (a: number, n: number) => [number, number]) {
    this.clear();
    const [x0, z0] = P(0, 0), [x1, z1] = P(1, 0), [x2, z2] = P(0, 1);
    this.group.matrix.set(x1 - x0, 0, x2 - x0, x0, 0, 1, 0, 0, z1 - z0, 0, z2 - z0, z0, 0, 0, 0, 1);
    this.group.matrixWorldNeedsUpdate = true; this.group.visible = true;
    // A part: its geometry drawn about its pivot (site frame), set there, its parent the group or another part.
    const part = (make: (b: Batch) => void, px: number, py: number, pz: number, parent: THREE.Object3D = this.group) => {
      const b = new Batch(); make(b);
      const o = new THREE.Object3D(), m = b.build(this.mat);
      if (m) { m.geometry.translate(-px, -py, -pz); o.add(m); }
      o.position.set(px, py, pz); parent.add(o); return o;
    };
    const Ln = BXW.line, Y0 = BXW.y0, nL = Ln.n, T = Ln.table, X = BXW.box, webW = X.d + 2 * X.h;
    // The still parts, in one mesh.
    part((b) => {
      const leg = (a: number, n: number, h: number) => b.box(a, Y0 + h / 2, n, 0.16, h, 0.16, BXW_NAVY);
      // The tables under the web and the folder, mustard with white cut edges, on navy legs.
      for (const [a0, a1] of [[Ln.folder - 0.9, Ln.reel - 0.9]] as const) {
        ppCard(b, (a0 + a1) / 2, T - 0.08, nL, a1 - a0, 0.14, webW + 0.3, BXW_MUSTARD);
        for (let a = a0 + 0.3; a < a1; a += 2.4) for (const dn of [-1, 1]) leg(a, nL + dn * (webW / 2), T - 0.15 - Y0);
      }
      // The reel's A-frames.
      for (const dn of [-1, 1]) {
        const n = nL + dn * (webW / 2 + 0.35), ra = Ln.reel, ry = T + Ln.reelR + 0.03;
        for (const da of [-1, 1]) b.boxR(ra + da * 0.55, (Y0 + ry) / 2, n, 0.18, Math.hypot(ry - Y0, 1.1), 0.18, BXW_NAVY, 0, 0, -da * Math.atan2(1.1, ry - Y0));
        b.box(ra, ry, n, 0.36, 0.36, 0.22, BXW_MUSTARD);
      }
      // The cutter's and the folder's gantries: posts either side of the web and a beam over it.
      for (const a of [Ln.cutter, Ln.folder]) {
        for (const dn of [-1, 1]) b.box(a, Y0 + 1.6, nL + dn * (webW / 2 + 0.3), 0.24, 3.2, 0.24, BXW_NAVY);
        b.box(a, Y0 + 3.2, nL, 0.5, 0.4, webW + 0.9, BXW_MUSTARD);
      }
      // The creasing wheels' stand and shaft.
      for (const dn of [-1, 1]) b.box(Ln.crease, (Y0 + T + 0.5) / 2, nL + dn * (webW / 2 + 0.25), 0.22, T + 0.5 - Y0, 0.22, BXW_NAVY);
      b.cyl(Ln.crease, T + 0.47, nL, 0.07, webW + 0.6, BXW_CHAR, 6, Math.PI / 2);
      // The web from the reel to the cutter.
      b.box((Ln.cutter + Ln.reel) / 2, T + 0.015, nL, Ln.reel - Ln.cutter, 0.03, webW, BXW_KRAFT);
      // The belt: its bed, charcoal, between mustard rails, on legs.
      const [b0, b1] = Ln.belt;
      b.box((b0 + b1) / 2, T - 0.06, nL, b0 - b1, 0.12, X.d + 0.4, BXW_CHAR);
      for (const dn of [-1, 1]) ppCard(b, (b0 + b1) / 2, T + 0.02, nL + dn * (X.d / 2 + 0.28), b0 - b1 + 0.2, 0.3, 0.12, BXW_MUSTARD);
      for (let a = b1 + 0.3; a < b0; a += 1.4) for (const dn of [-1, 1]) leg(a, nL + dn * (X.d / 2 + 0.2), T - 0.12 - Y0);
      // The pallet at the belt's end, and its stack of flat boxes, every other one a lighter brown.
      bxwPallet(b, Ln.pallet, nL, Y0);
      for (let l = 0; l < BXW_STACK; l++) ppCard(b, Ln.pallet, Y0 + 0.15 + (l + 0.5) * BXW_FLAT_H, nL, X.w, BXW_FLAT_H - 0.01, X.d, l % 2 ? 0xd6a870 : BXW_KRAFT);
      // Stacks along the pavement: boxes on pallets, and flat-packed bundles strapped in ink.
      const stacks: [number, number, number][] = [[34.6, 2.6, 3], [37.4, 2.6, 2], [42.2, 2.8, 0], [45.2, 2.6, 3], [48.2, 2.8, 0]];
      for (const [a, n, k] of stacks) {
        if (k) { for (const da of [-0.55, 0.55]) for (const dn of [-0.65, 0.65]) { bxwPallet(b, a + da, n + dn, Y0, 1.0, 1.25); for (let l = 0; l < k - (da > 0 && dn > 0 ? 1 : 0); l++) bxwBox(b, a + da, Y0 + 0.15 + l * X.h, n + dn); } }
        else {
          bxwPallet(b, a, n, Y0, 1.3);
          for (let l = 0; l < 9; l++) ppCard(b, a, Y0 + 0.15 + 0.05 + l * 0.1, n, 2.2 - (l % 2) * 0.06, 0.09, 1.4, l % 3 === 1 ? 0xd6a870 : BXW_KRAFT);
          for (const da of [-0.6, 0.6]) b.box(a + da, Y0 + 0.15 + 0.47, n, 0.08, 0.95, 1.44, BXW_INK);
        }
      }
    }, 40, 0, nL);
    // The reel: a drum of board with white ends, turning about its axis along n.
    const ry = T + Ln.reelR + 0.03;
    this.reel = part((b) => {
      b.cyl(Ln.reel, ry, nL, Ln.reelR, webW, BXW_KRAFT, 16, Math.PI / 2);
      for (const dn of [-1, 1]) {
        b.cyl(Ln.reel, ry, nL + dn * (webW / 2 + 0.01), Ln.reelR + 0.02, 0.04, PP_EDGE_WHITE, 16, Math.PI / 2);
        b.cyl(Ln.reel, ry, nL + dn * (webW / 2 + 0.04), 0.35, 0.06, BXW_OX, 8, Math.PI / 2);
        b.box(Ln.reel + 0.6, ry, nL + dn * (webW / 2 + 0.04), 0.9, 0.16, 0.06, BXW_OX);
      }
    }, Ln.reel, ry, nL);
    // The cutter's head, a mustard block with a charcoal blade under it.
    this.blade = part((b) => {
      b.box(Ln.cutter, T + 0.5, nL, 0.5, 0.5, webW + 0.4, BXW_OX);
      b.box(Ln.cutter, T + 0.2, nL, 0.1, 0.12, webW + 0.2, BXW_CHAR);
      b.box(Ln.cutter, T + 1.5, nL, 0.14, 1.5, 0.14, BXW_CHAR);
    }, Ln.cutter, T, nL);
    // The creasing wheels, oxblood discs with white rims, one at each fold the blank's sides make.
    for (const dn of [-1, 1]) this.wheels.push(part((b) => {
      b.cyl(Ln.crease, T + 0.47, nL + dn * X.d / 2, 0.45, 0.14, BXW_OX, 12, Math.PI / 2);
      b.cyl(Ln.crease, T + 0.47, nL + dn * X.d / 2, 0.47, 0.08, PP_EDGE_WHITE, 12, Math.PI / 2);
      b.box(Ln.crease, T + 0.47 + 0.25, nL + dn * X.d / 2, 0.12, 0.4, 0.16, BXW_MUSTARD);
    }, Ln.crease, T + 0.47, nL + dn * X.d / 2));
    // The plunger, which presses the blank's floor as its sides go up.
    this.plunger = part((b) => {
      ppCard(b, Ln.folder, T + 0.15, nL, X.w - 0.2, 0.3, X.d - 0.2, BXW_OX);
      b.box(Ln.folder, T + 1.1, nL, 0.16, 1.7, 0.16, BXW_CHAR);
    }, Ln.folder, T, nL);
    // The folding arms: a paddle beside each side of the blank, hinged where the side folds.
    for (const [da, dn] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const ha = Ln.folder + da * X.w / 2, hn = nL + dn * X.d / 2;
      this.arms.push(part((b) => {
        const along = da === 0;   // (hinged along a)
        const w = along ? X.w - 0.1 : 0.12, d = along ? 0.12 : X.d - 0.1;
        b.box(ha + da * (X.h * 0.5 + 0.1), T - 0.04, hn + dn * (X.h * 0.5 + 0.1), along ? w : X.h, 0.06, along ? X.h : d, BXW_MUSTARD);
      }, ha, T, hn));
    }
    // The blanks and boxes: a pool, each a floor with four sides hinged at its edges.
    for (let i = 0; i < Math.ceil(BXW_LIFE) + 1; i++) {
      const o = part((b) => { ppCard(b, 0, 0.02, 0, X.w, 0.04, X.d, BXW_KRAFT); }, 0, 0, 0);
      const sides: THREE.Object3D[] = [];
      for (const [da, dn] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        const ha = da * X.w / 2, hn = dn * X.d / 2, along = da === 0;
        sides.push(part((b) => {
          ppCard(b, ha + da * X.h / 2, 0.02, hn + dn * X.h / 2, along ? X.w : X.h, 0.04, along ? X.h : X.d, BXW_KRAFT);
          b.box(ha + da * 0.01, 0.045, hn + dn * 0.01, along ? X.w - 0.1 : 0.02, 0.01, along ? 0.02 : X.d - 0.1, BXW_KRAFT_IN);
        }, ha, 0.02, hn, o));
      }
      this.items.push({ o, sides });
    }
    // Ticks of ink along the web, and cleats across the belt, which run with them.
    for (let i = 0; i < 7; i++) this.ticks.push(part((b) => { for (const dn of [-0.38, 0.38]) b.box(0, T + 0.035, nL + dn * webW, 0.08, 0.01, 0.3, BXW_INK); }, 0, 0, 0));
    for (let i = 0; i < 8; i++) this.cleats.push(part((b) => { b.box(0, T + 0.01, nL, 0.1, 0.03, X.d + 0.3, KG.white); }, 0, 0, 0));
  }

  update(t: number) {
    if (!this.reel) return;
    const Ln = BXW.line, T = Ln.table, Tp = BXW.period, nL = Ln.n;
    const web = (Ln.cutter - Ln.folder) / (BXW_FLAT * Tp), belt = (Ln.folder - Ln.belt[1]) / (BXW_RIDE * Tp);
    // The reel turns so its underside runs towards the cutter with the web; the creasing wheels roll
    // with the board under them.
    this.reel.rotation.z = -t * web / Ln.reelR;
    for (const w of this.wheels) w.rotation.z = -t * web / 0.45;
    // The cutter comes down as each period starts, cutting a blank, and climbs back.
    const u = ((t / Tp) % 1 + 1) % 1, down = u < 0.12 ? 1 - u / 0.12 : u > 0.88 ? (u - 0.88) / 0.12 : 0;
    this.blade!.position.y = T + 1.0 * (1 - down);
    this.ticks.forEach((o, i) => { const d = ((t * web + i * 0.55) % 3.85 + 3.85) % 3.85; o.position.x = Ln.reel - 0.3 - d; });
    this.cleats.forEach((o, i) => { const d = ((t * belt + i * 0.56) % 4.4 + 4.4) % 4.4; o.position.x = Ln.belt[0] - 0.05 - d; });
    // Each blank in the pool: the one of its slot cut most recently, at its age.
    const n = this.items.length, k0 = Math.floor(t / Tp);
    let fold = 0;
    this.items.forEach((it, j) => {
      const k = k0 - ((k0 - j) % n + n) % n, age = t / Tp - k;
      let a = Ln.folder, y = T, f = 0, q = 0;
      if (age < BXW_FLAT) a = Ln.cutter - (Ln.cutter - Ln.folder) * age / BXW_FLAT;
      else if (age < BXW_FLAT + BXW_FOLD) { const s = (age - BXW_FLAT) / BXW_FOLD; f = Math.min(1, s / 0.7); fold = s; }
      else if (age < BXW_FLAT + BXW_FOLD + BXW_RIDE) { f = 1; a = Ln.folder - (Ln.folder - Ln.belt[1]) * (age - BXW_FLAT - BXW_FOLD) / BXW_RIDE; }
      else {
        // (Off the belt's end in a short arc down to the stack's top, the sides folding in on the way.)
        f = 1; const s = Math.min(1, (age - BXW_FLAT - BXW_FOLD - BXW_RIDE) / BXW_DROP), top = BXW.y0 + 0.15 + BXW_STACK * BXW_FLAT_H;
        a = Ln.belt[1] + (Ln.pallet - Ln.belt[1]) * s; y = T + 0.25 * Math.sin(Math.PI * s) * (1 - s) + (top - T) * s * s;
        q = Math.min(1, s / 0.8); q = q * q * (3 - 2 * q);
      }
      it.o.visible = age >= 0 && age < BXW_LIFE;
      it.o.position.set(a, y, nL);
      // (Up to upright as the arms fold it; then on over the floor, flat, each side raised to its layer.)
      const ph = (f * f * (3 - 2 * f) + q) * Math.PI / 2;
      it.sides[0].rotation.z = -ph; it.sides[1].rotation.z = ph; it.sides[2].rotation.x = ph; it.sides[3].rotation.x = -ph;
      it.sides.forEach((sd, i) => { sd.position.y = 0.02 + q * BXW_LAYER[i]; });
    });
    // The arms lift with the sides and drop back as the box leaves; the plunger presses meanwhile.
    const lift = fold < 0.7 ? fold / 0.7 : fold < 0.8 ? 1 : Math.max(0, 1 - (fold - 0.8) / 0.2), ph = lift * lift * (3 - 2 * lift) * Math.PI / 2;
    this.arms[0].rotation.z = -ph; this.arms[1].rotation.z = ph; this.arms[2].rotation.x = ph; this.arms[3].rotation.x = -ph;
    this.plunger!.position.y = T + 1.3 * (1 - lift) + 0.05;
  }
}
// A pallet at (a, n) on the ground at y0, `w` along a and `d` along n.
function bxwPallet(b: Batch, a: number, n: number, y0: number, w = 1.2, d = 1.4) {
  ppCard(b, a, y0 + 0.13, n, w, 0.04, d, BXW_WOOD);
  for (const dn of [-0.4, 0, 0.4]) b.box(a, y0 + 0.055, n + dn * d, w, 0.11, 0.14, 0xc9a46a);
}
// A closed box standing at (a, y, n): kraft, its tape a lighter band over its top.
function bxwBox(b: Batch, a: number, y: number, n: number) {
  const X = BXW.box;
  b.box(a, y + X.h / 2, n, X.w - 0.04, X.h - 0.02, X.d - 0.04, BXW_KRAFT);
  b.box(a, y + X.h - 0.01, n, 0.22, 0.02, X.d - 0.02, 0xd9b27a);
}
// What the works' block draws of it (docksite.ts buildDockSite): what stands still over the dock, and the dock itself.
export interface BoxWorksDesign { still(s: Batch, g: Batch, side: number, L: DockLayout, P: (a: number, n: number) => [number, number], pp: BoxWorksCards, rnd: () => number): number; dock(s: Batch, g: Batch, side: number, L: DockLayout, P: (a: number, n: number) => [number, number], doorH: number, lamps: number[], quads: Quad[], uv: unknown): void }
