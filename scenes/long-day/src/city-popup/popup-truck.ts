// The truck as the pop-up town folds it (truck.ts Truck.popupCard): a child's truck of construction
// paper (popup-collage.ts), each face a card whose cut edges show round it (popup-kit.ts ppCard): a
// white truck as the Ryder truck is, trimmed in red, with the Ryder livery drawn in crayon on its
// box sides, back doors and cab doors (ptkCrayonMark), its wheels black paper circles. Every model is built from its own
// measurements (truckspec.ts SPECS, TRAILER), so the lamps, doors, ramp and lift gate the truck keeps sit
// on it where they sat on the truck it replaces. Each part is in the truck's frame (x forward from
// the rear axle, y up, z across, the street side at -z), drawn in the truck's own paint (vertex
// colours), so the kit's lights and the parked fleet's baking take it as they take the truck.
//
// A cargo box's sides are each a low wall with a **flap** above it, hinged where they meet. The
// flaps fold down outside the walls at a stop (truck.ts popupCard poses them), so the goods inside
// stand in an open box, as a pop-up's would. The livery is glued on the flap and goes down with it.
import * as THREE from "three@0.187.0";
import { applyDriverSpot } from "../cutaway.ts";
import { Batch, quadGeometry } from "../geom.ts";
import { sharpMipmaps, LIVERIES } from "../livery.ts";
import type { TruckSpec } from "../truckspec.ts";
import type { LiveryName } from "../livery.ts";
import { ppEdgeOf, PCF_STICK, applyCraftPaper } from "./popup-craft.ts";
import { ppCard, PP_EDGE_DYED } from "./popup-kit.ts";
import { kgCut } from "./popup-collage.ts";
import { KG } from "./popup-palette.ts";
import { makeCanvas } from "../canvas.ts";
import { mulberry32 } from "../rng.ts";
import { pcrLine } from "./popup-crayon.ts";

// The card's colours: white paper, as the Ryder truck is white, with red trim to go with the logo,
// yellow glue tabs and a black chassis. A white card's cut edge is its grey core, so a white face
// still has an outline. (white: the cab's paper; kraft: the box's sides; red: the box's frame and the
// visor; navy: the chassis; deck: a flatbed's deck.)
const PTK = {
  white: KG.white, core: 0xbdb3a0, red: KG.red, navy: KG.black, kraft: KG.white, tab: KG.yellow, deck: KG.brown,
  tyre: KG.black, hub: KG.white, brass: KG.yellow, steel: 0xd4d0c6,
};
// m: how far a flap stands short of the roof (the roof's rim covers the gap) and a flap's hinge above
// the box's floor at least. A flap hangs from its hinge to within PTK_FLAP_CLEAR of the road.
const PTK_RIM = 0.1, PTK_SILL = 0.5, PTK_FLAP_CLEAR = 0.25;
// m: on a trailer, the stretch of side at the rear that stays up, where its swing doors fold back.
const PTK_LEAF_ZONE = 1.4;

// A card filling the box from (x0, y0, z0) to (x1, y1, z1): its two broadest faces in `col`, its
// cut edges dyed (popup-kit.ts ppCard), or core grey on a white card.
function ptkCard(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: number) {
  ppCard(b, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col, 0, col === PTK.white ? PTK.core : PP_EDGE_DYED);
}
// A box folded from card `t` thick: its two sides whole, its front and back between them, its lid over all.
function ptkFoldBox(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: number, t = 0.04) {
  for (const [za, zb] of [[z0, z0 + t], [z1 - t, z1]]) ptkCard(b, x0, y0, za, x1, y1 - t, zb, col);
  for (const [xa, xb] of [[x0, x0 + t], [x1 - t, x1]]) ptkCard(b, xa, y0, z0 + t, xb, y1 - t, z1 - t, col);
  ptkCard(b, x0, y1 - t, z0, x1, y1, z1, col);
}
// The glue tabs of a box's front edge at x, `w` wide, folded back onto its sides at z0 and z1, from y0 to y1.
function ptkTabs(b: Batch, x: number, y0: number, y1: number, z0: number, z1: number, w = 0.12) {
  for (const [za, zb] of [[z0 - 0.008, z0], [z1, z1 + 0.008]]) ptkCard(b, x - 0.02 - w, y0 + 0.08, za, x - 0.02, y1 - 0.08, zb, PTK.tab);
}
// An arc of card segments round (x, y) in the plane z, radius r, from angle a0 to a1: a fender.
function ptkArc(b: Batch, x: number, y: number, z: number, r: number, a0: number, a1: number, n: number, col: number) {
  const da = (a1 - a0) / n, chord = 2 * r * Math.sin(da / 2) + 0.02;
  for (let i = 0; i < n; i++) {
    const a = a0 + da * (i + 0.5);
    ppCard(b, x + Math.cos(a) * r, y + Math.sin(a) * r, z, chord, 0.12, 0.03, col, 0, PP_EDGE_DYED, 0, a + Math.PI / 2);
  }
}
// A white glint across a window: across z at x (the windscreen) or across x at z (a side window).
// The glass itself is the truck's own, tinted and see-through (truck.ts buildCab), in the cab's holes.
function ptkGlint(b: Batch, front: boolean, at: number, a0: number, a1: number, y0: number, y1: number) {
  const s = Math.sign(at);
  if (front) ppCard(b, at + 0.016, (y0 + y1) / 2, a0 + (a1 - a0) * 0.3, 0.006, (y1 - y0) * 0.8, 0.07, PTK.white, 0, PTK.core, 0.6);
  else ppCard(b, a0 + (a1 - a0) * 0.35, (y0 + y1) / 2, at + s * 0.016, 0.07, (y1 - y0) * 0.8, 0.006, PTK.white, 0, PTK.core, 0, 0.6);
}
// The cab, folded from card `t` thick as ptkFoldBox folds a box, with its windows cut out where the
// truck's glass is (truck.ts buildCab): the windscreen from yh to winTop within wz of the middle, and
// a side window in each side from wx0 to wx1 and from belt to winTop.
interface PtkCabHoles { yh: number; belt: number; winTop: number; wx0: number; wx1: number; wz: number }
function ptkCabBox(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: PtkCabHoles, t = 0.04) {
  const col = PTK.white, yl = y1 - t;
  for (const [za, zb] of [[z0, z0 + t], [z1 - t, z1]]) {
    ptkCard(b, x0, y0, za, x1, w.belt, zb, col);
    ptkCard(b, x0, w.winTop, za, x1, yl, zb, col);
    ptkCard(b, x0, w.belt, za, w.wx0, w.winTop, zb, col);
    ptkCard(b, w.wx1, w.belt, za, x1, w.winTop, zb, col);
  }
  ptkCard(b, x0, y0, z0 + t, x0 + t, yl, z1 - t, col);
  ptkCard(b, x1 - t, y0, z0 + t, x1, w.yh, z1 - t, col);
  ptkCard(b, x1 - t, w.winTop, z0 + t, x1, yl, z1 - t, col);
  ptkCard(b, x1 - t, w.yh, z0 + t, x1, w.winTop, -w.wz, col);
  ptkCard(b, x1 - t, w.yh, w.wz, x1, w.winTop, z1 - t, col);
  ptkCard(b, x0, yl, z0, x1, y1, z1, col);
}

// One side of a cargo box: its wall below the hinge, its flap above (in the hinge's frame), the
// flap's livery, and where the hinge is.
interface PtkSide { wall: Batch; flap: Batch; livery: THREE.BufferGeometry[]; flapLivery: THREE.BufferGeometry; pivot: THREE.Vector3 }
// The box of a box truck or a trailer, from its measurements: its floor, roof, front wall, the red
// frame round its back and its front corners, the roof's rim folded down over its sides, the
// under-ride guard. It returns the two sides, the kerb's first; each flap runs from xa to xb.
function ptkCargoBox(b: Batch, c: { x0: number; x1: number; floor: number; top: number; hw: number }, reefer: boolean, trailer: boolean): PtkSide[] {
  const { x0, x1, floor, top, hw } = c, yb = floor - 0.12, rim = top - PTK_RIM;
  const hinge = ptkHinge(c), xa = x0 + (trailer ? PTK_LEAF_ZONE : 0.06), xb = x1 - 0.08;
  ptkCard(b, x0 + 0.02, yb, -hw + 0.04, x1, floor, hw - 0.04, PTK.kraft);   // (2 cm in from the back: a ramp stowed under it ends there)
  ptkCard(b, x0, top - 0.06, -hw, x1, top, hw, PTK.white);
  ptkCard(b, x1 - 0.06, floor, -hw + 0.04, x1, top - 0.06, hw - 0.04, PTK.white);
  // The red frame: the back's posts and header, the front's corner posts, and the roof's rim, each a
  // little proud of the sides.
  for (const z of [-1, 1]) {
    const zi = z * (hw - 0.12), zo = z * (hw + 0.012);
    ptkCard(b, x0 - 0.04, yb, Math.min(zi, zo), x0 + 0.06, top + 0.01, Math.max(zi, zo), PTK.red);   // (a cm over the roof, so their tops and its keep off one plane)
    ptkCard(b, xb, yb, Math.min(zi, zo), x1 + 0.012, top + 0.01, Math.max(zi, zo), PTK.red);
    ptkCard(b, x0 + 0.06, rim, Math.min(z * hw, zo), xb, top + 0.02, Math.max(z * hw, zo), PTK.red);
  }
  ptkCard(b, x0 - 0.04, top - 0.28, -hw - 0.012, x0 + 0.06, top + 0.01, hw + 0.012, PTK.red);
  ptkCard(b, x0 + 0.05, 0.42, -hw + 0.12, x0 + 0.16, 0.58, hw - 0.12, PTK.navy);
  for (const z of [-1, 1]) ptkCard(b, x0 + 0.08, 0.58, z * (hw - 0.45) - 0.02, x0 + 0.13, yb, z * (hw - 0.45) + 0.02, PTK.navy);
  if (reefer) {
    ptkFoldBox(b, x1, top - 0.95, -0.85, x1 + 0.42, top - 0.05, 0.85, PTK.white);
    ptkCard(b, x1 + 0.42, top - 0.85, -0.7, x1 + 0.435, top - 0.15, 0.7, PTK.navy);
    ptkTabs(b, x1 + 0.42, top - 0.95, top - 0.05, -0.85, 0.85);
  }
  // The sides.
  const out: PtkSide[] = [];
  for (const side of [1, -1]) {
    const wall = new Batch(), flap = new Batch(), z0 = side * (hw - 0.04), z1 = side * hw, lo = Math.min(z0, z1), hi = Math.max(z0, z1);
    ptkCard(wall, x0, yb, lo, x1, hinge, hi, PTK.kraft);
    for (const [a, e] of [[x0, xa], [xb, x1]]) ptkCard(wall, a, hinge, lo, e, rim, hi, PTK.kraft);
    ptkCard(wall, x0, rim, lo, x1, top - 0.06, hi, PTK.kraft);
    // (The flap in its hinge's frame: the hinge at its foot on the side's outer face.)
    ptkCard(flap, xa, 0, Math.min(-side * 0.04, 0), xb, rim - hinge, Math.max(-side * 0.04, 0), PTK.kraft);
    const pivot = new THREE.Vector3(0, hinge, side * hw);
    // (The livery covers the whole side, from yb to the top, as the truck's own panel does (truck.ts
    // buildBox): its u runs along x from the back on the kerb side and from the front on the street
    // side, its v up. It is cut where the side is: the wall below the hinge, the strips beside the
    // flap, and the flap, whose piece is in the hinge's frame and goes down with it.)
    const zl = side * (hw + 0.004), L = x1 - x0, H = top - yb;
    const piece = (a: number, e: number, y0: number, y1: number) => quadGeometry([{
      x: (a + e) / 2, y: (y0 + y1) / 2, z: zl, w: e - a, h: y1 - y0, rotY: side > 0 ? 0 : Math.PI,
      u0: side > 0 ? (a - x0) / L : (x1 - e) / L, u1: side > 0 ? (e - x0) / L : (x1 - a) / L, v0: (y0 - yb) / H, v1: (y1 - yb) / H,
    }]);
    const livery = [piece(x0, x1, yb, hinge), piece(xb, x1, hinge, rim), piece(x0, x1, rim, top)];
    if (xa > x0) livery.push(piece(x0, xa, hinge, rim));
    const flapLivery = piece(xa, xb, hinge, rim).translate(0, -hinge, -side * hw);
    out.push({ wall, flap, livery, flapLivery, pivot });
  }
  return out;
}
// The height of a box's hinges: above the floor by PTK_SILL at least, and low enough that a flap
// folded down clears the road by PTK_FLAP_CLEAR.
function ptkHinge(c: { floor: number; top: number }) { return Math.max(c.floor + PTK_SILL, (c.top - PTK_RIM + PTK_FLAP_CLEAR) / 2); }

// What buildPopupTruck gives: the body, the box's street-side wall (for the camera's cutaway), and
// the flaps, each a group at its hinge (userData.side: +1 the kerb's, -1 the street's).
export interface PtkBody { body: THREE.Group; near: THREE.Group | null; flaps: THREE.Group[] }
// The box's sides built into body and near, each flap in a group at its hinge.
function ptkSides(sides: PtkSide[], body: THREE.Group, near: THREE.Group, paint: THREE.Material, livery: LiveryName): THREE.Group[] {
  const flaps: THREE.Group[] = [];
  for (const [i, sd] of sides.entries()) {
    const parent = i === 0 ? body : near, side = i === 0 ? 1 : -1;
    parent.add(sd.wall.build(paint)!);
    for (const g of sd.livery) parent.add(new THREE.Mesh(g, ptkSideLivery(livery)));
    const f = new THREE.Group(); f.position.copy(sd.pivot); f.userData.side = side;
    f.add(sd.flap.build(paint)!);
    f.add(new THREE.Mesh(sd.flapLivery, ptkSideLivery(livery)));
    parent.add(f); flaps.push(f);
  }
  return flaps;
}

// The truck's body, from its spec: the chassis, the cab and its panes, mirrors and steps, the hood on
// a conventional or a day cab, and the box or the flatbed.
export function buildPopupTruck(s: TruckSpec, paint: THREE.Material): PtkBody {
  const b = new Batch(), c = s.cargo, hw = s.cabHW;
  const belt = s.cabFloor + (s.cab === "cabover" ? 0.92 : 0.88), winTop = s.cabTop - 0.16;
  // The chassis: two rails and the bumper.
  const xr0 = c ? c.x0 + 0.2 : -1.4, xr1 = s.noseFront - 0.15;
  for (const z of [-0.42, 0.3]) ptkCard(b, xr0, s.frameTop - 0.22, z, xr1, s.frameTop, z + 0.05, PTK.navy);   // (inside the stowed ramp's sides at 0.45)
  ptkCard(b, s.noseFront, 0.4, -hw, s.noseFront + 0.06, 0.72, hw, PTK.navy);
  // The cab, a folded box (its street side 2 cm in behind the driver's door, which the truck keeps),
  // its tabs at the front corners and a red visor; a conventional's hood before it, with a grille.
  const cabY0 = s.cabFloor - 0.3;
  const yh = s.cab === "cabover" ? belt - 0.12 : s.hoodTop;
  const dx1 = s.cabFront - 0.07, dx0 = dx1 - s.doorLen;
  ptkCabBox(b, s.cabBack, cabY0, -hw + 0.02, s.cabFront, s.cabTop, hw, { yh, belt, winTop, wx0: dx0, wx1: dx1 - 0.06, wz: hw - 0.11 });
  ptkTabs(b, s.cabFront + 0.015, cabY0, s.cabTop, -hw + 0.02, hw, 0.06);   // (narrow: the kerb door's livery ends 7 cm behind the front)
  ptkCard(b, s.cabFront - 0.04, winTop + 0.02, -hw + 0.06, s.cabFront + 0.16, winTop + 0.07, hw - 0.06, PTK.red);
  ptkGlint(b, true, s.cabFront, -hw + 0.12, hw - 0.12, yh + 0.04, winTop - 0.02);
  ptkGlint(b, false, hw, dx0 + 0.08, dx1 - 0.08, belt, winTop - 0.02);
  if (s.cab !== "cabover") {
    const hz = hw - 0.12, hx1 = s.noseFront - 0.05;
    ptkFoldBox(b, s.cabFront, s.frameTop, -hz, hx1, s.hoodTop, hz, PTK.white);
    ptkTabs(b, hx1, s.frameTop, s.hoodTop, -hz, hz);
    ptkCard(b, hx1, s.frameTop + 0.12, -hz + 0.25, hx1 + 0.015, s.hoodTop - 0.1, hz - 0.25, PTK.navy);
    for (const z of [-hz - 0.02, hz + 0.02]) ptkArc(b, s.frontAxle, s.wheelR, z, s.wheelR + 0.12, 0.15, Math.PI - 0.15, 7, PTK.navy);
  } else for (const z of [-hw - 0.02, hw + 0.02]) ptkArc(b, s.frontAxle, s.wheelR, z, s.wheelR + 0.12, 0.15, Math.PI - 0.15, 7, PTK.navy);
  // Mirrors on their stalks, steps under the doors.
  for (const z of [-1, 1]) {
    const mx = s.cabFront - 0.15, my = belt + 0.15;
    ptkCard(b, mx - 0.02, my + 0.05, Math.min(z * hw, z * (hw + 0.3)), mx + 0.02, my + 0.09, Math.max(z * hw, z * (hw + 0.3)), PTK.navy);
    ptkCard(b, mx - 0.02, my - 0.05, z * (hw + 0.26), mx + 0.02, my + 0.45, z * (hw + 0.42), PTK.navy);
    ptkCard(b, dx0 + 0.15, cabY0 - 0.32, Math.min(z * (hw - 0.05), z * (hw + 0.18)), dx0 + 0.65, cabY0 - 0.28, Math.max(z * (hw - 0.05), z * (hw + 0.18)), PTK.navy);
  }
  // A day cab's two stacks: rolled steel card with brass caps.
  if (s.exhaust === "stack") for (const z of [-1, 1]) {
    const x = s.cabBack - 0.14, zz = z * 1.0;
    b.cyl(x, (s.frameTop + 4.05) / 2, zz, 0.075, 4.05 - s.frameTop, PTK.steel, 8);
    b.cyl(x, 4.06, zz, 0.09, 0.05, PTK.brass, 8);
  }
  const body = new THREE.Group();
  let near: THREE.Group | null = null, flaps: THREE.Group[] = [];
  if (c?.kind === "box") {
    near = new THREE.Group();
    flaps = ptkSides(ptkCargoBox(b, c, !!s.reefer, false), body, near, paint, c.livery);
  } else if (c?.kind === "flatbed") {
    const { x0, x1, floor, hw: bw } = c;
    ptkCard(b, x0, floor - 0.15, -bw, x1, floor, bw, PTK.deck);
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.8) for (const z of [-1, 1]) ptkCard(b, x - 0.05, floor - 0.15, Math.min(z * bw, z * (bw + 0.02)), x + 0.05, floor + 0.02, Math.max(z * bw, z * (bw + 0.02)), PTK.navy);
    ptkCard(b, x1 - 0.06, floor, -bw + 0.05, x1, floor + 1.3, bw - 0.05, PTK.red);
    ptkTabs(b, x1, floor, floor + 1.3, -bw + 0.05, bw - 0.05);
  } else if (s.fifthWheel !== undefined) {
    b.cyl(s.fifthWheel, s.frameTop + 0.08, 0, 0.55, 0.16, PTK.navy, 12);
  }
  body.add(b.build(paint)!);
  return { body, near, flaps };
}

// A trailer's box (truckspec.ts TRAILER), in the trailer's frame: the box, its landing legs and skirts.
export function buildPopupTrailer(t: { rear: number; front: number; floor: number; top: number; hw: number; axles: number[]; wheelR: number },
  paint: THREE.Material): PtkBody {
  const b = new Batch();
  const sides = ptkCargoBox(b, { x0: t.rear, x1: t.front, floor: t.floor, top: t.top, hw: t.hw }, false, true);
  for (const z of [-0.6, 0.6]) { ptkCard(b, -2.0, 0.2, z - 0.06, -1.88, t.floor - 0.12, z + 0.06, PTK.navy); ppCard(b, -1.94, 0.24, z, 0.3, 0.04, 0.22, PTK.navy); }
  for (const z of [-1, 1]) ptkCard(b, -3.4, 0.48, Math.min(z * (t.hw - 0.05), z * (t.hw - 0.02)), t.axles[0] + 1, t.floor - 0.12, Math.max(z * (t.hw - 0.05), z * (t.hw - 0.02)), PTK.navy);
  const body = new THREE.Group(), near = new THREE.Group();
  const flaps = ptkSides(sides, body, near, paint, "liverySideTrailer");
  body.add(b.build(paint)!);
  return { body, near, flaps };
}

// The card wheel, as truck.ts's unit wheel (radius 1, axis along z, scaled by each instance): a
// tyre disc of card, a cream hub disc on it, each rimmed with its dyed edge, and a brass split pin through both, its round head on
// either face. (Shared by every truck, so marked shared: Truck.dispose leaves it be.)
export function popupWheelGeometry(material: THREE.Material): THREE.BufferGeometry {
  const w = new Batch();
  const disc = (r: number, t: number, col: number, seg: number) => {
    const n0 = w.mark();
    w.cyl(0, 0, 0, r, t, col, seg, Math.PI / 2);
    w.recolorFrom(n0, (_x, _y, nz) => Math.abs(nz) > 0.9 ? null : ppEdgeOf(col));
  };
  disc(1, 0.24, PTK.tyre, 14);
  disc(0.36, 0.3, PTK.hub, 10);
  const g = w.build(material)!.geometry; g.userData.shared = true;
  return g;
}

// The Ryder livery as a child copies it freehand in crayon: "Ryder" in red, the swoosh and "Ever
// better." in black, each letter a single wobbly crayon line about as heavy as the logo's letters,
// in the box the logo would fill: h pixels tall, its top-left at (x, y), as truck.ts LIVERIES places
// it. The strokes are drawn here by hand (PTK_RYDER), laid out where the logo has each part (logos.ts
// RYDER, in its units: 1160 across, 274.6 tall, "Ryder"'s baseline at y = 164, the tagline's at 273,
// y down), and lean as the logo does.
// [crayon colour, line width, the baseline its line leans about (none: as drawn), strokes].
const PTK_E = [[676, 240], [725, 238], [720, 215], [700, 206], [680, 214], [673, 242], [682, 266], [703, 274], [724, 265]];
const PTK_R = [[[735, 207], [734, 273]], [[735, 236], [748, 214], [775, 207]]];
const ptkMove = (st: number[][][], dx: number, dy = 0, sy = 1) => st.map((l) => l.map(([x, y]) => [x + dx, 273 + (y - 273) * sy + dy]));
const PTK_RYDER: [string, number, number | null, number[][][]][] = [
  ["#e41937", 34, 164, [
    [[290, 164], [291, 8]], [[291, 8], [380, 6], [420, 30], [415, 62], [380, 82], [292, 84]], [[355, 84], [410, 164]],   // R
    [[472, 52], [505, 140]], [[565, 52], [510, 165], [488, 200], [462, 206]],                                            // y
    [[700, 80], [670, 58], [630, 58], [600, 85], [593, 125], [610, 158], [645, 166], [680, 150], [700, 125]], [[701, 2], [699, 166]],   // d
    [[735, 110], [840, 104], [835, 75], [805, 55], [765, 58], [738, 85], [732, 125], [752, 158], [790, 168], [828, 155]],   // e
    [[875, 52], [872, 164]], [[874, 100], [895, 68], [925, 52], [955, 52]],                                              // r
  ]],
  ["#1c1a22", 22, null, [
    [[258, 86], [0, 32], [161, 32], [232, 12], [275, 5], [220, 21], [175, 37], [145, 56], [258, 83]],   // (the blade at the top, gone round)
    [[118, 70], [80, 100], [78, 160], [130, 230], [240, 262], [360, 262], [490, 240]],
  ]],
  ["#1c1a22", 14, 273, [
    [[610, 185], [555, 185], [552, 273], [612, 273]], [[554, 228], [600, 228]],   // E
    [[622, 207], [647, 273], [672, 207]], PTK_E, ...PTK_R,                         // ver
    [[810, 184], [808, 273]], [[809, 232], [830, 208], [855, 212], [866, 240], [856, 266], [832, 274], [809, 262]],   // b
    ...ptkMove([PTK_E], 198, 3, 0.92),
    [[948, 190], [946, 262], [956, 274], [970, 268]], [[934, 210], [968, 208]],     // tt
    [[993, 184], [987, 260], [999, 276], [1013, 266]], [[975, 214], [1012, 204]],
    ...ptkMove([PTK_E], 336, -4, 1.08), ...ptkMove(PTK_R, 340, 2, 0.94),                             // er
    [[1116, 268], [1120, 272]],                                                    // .
  ]],
];
function ptkCrayonMark(g: CanvasRenderingContext2D, x: number, y: number, h: number, seed: number) {
  const r = mulberry32(seed), j = (a: number) => (r() * 2 - 1) * a, k = h / 274.6;
  g.save(); g.translate(x, y); g.scale(k, k); g.lineCap = "round"; g.lineJoin = "round";
  for (const [col, lw, base, strokes] of PTK_RYDER) {
    g.save(); g.strokeStyle = col;
    if (base !== null) g.transform(1, 0, -0.22, 1, 0.22 * base, 0);   // (leaning: x moves right by 0.22 for each unit above the baseline)
    // (Each stroke a little off where it was meant to go, more so in the small writing.)
    for (const st of strokes) { const dx = j(lw < 20 ? 3 : 1.5), dy = j(lw < 20 ? 4 : 1.5); pcrLine(g, st.map(([px, py]) => [px + dx, py + dy]), lw, r); }
    g.restore();
  }
  g.restore();
}
// The paper's white as CSS (KG.white), behind a livery drawn on the white truck.
const PTK_WHITE_CSS = "#" + KG.white.toString(16).padStart(6, "0");
// A livery canvas's material, sampled as the truck's own liveries are (truck.ts sharpMipmaps), so
// the thin crayon lines don't blur away into the white. Every livery canvas is opaque, so the GPU's
// filtering blends the crayon into the white behind it; a cut-out (alphaTest) breaks the strokes
// into jagged pixels once they shrink. The driver spotlight cuts it, as it does the truck's own
// liveries (cutaway.ts).
function ptkLiveryMaterial(canvas: any): THREE.MeshLambertMaterial {
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = sharpMipmaps(new THREE.MeshLambertMaterial({ map: t }));
  applyDriverSpot(m); applyCraftPaper(m);
  return m;
}
// A box's side livery (truck.ts LIVERIES: the canvas and where the logo sits on it, as on the truck's
// own panel) in crayon on the box's white. (Made the first time it is wanted; shared by every truck.)
const PTK_SIDE_MATS = new Map<LiveryName, THREE.MeshLambertMaterial>();
function ptkSideLivery(name: LiveryName): THREE.MeshLambertMaterial {
  let m = PTK_SIDE_MATS.get(name);
  if (m) return m;
  const [w, h, lx, ly, lh] = LIVERIES[name], c = makeCanvas(w, h);
  c.g.fillStyle = PTK_WHITE_CSS; c.g.fillRect(0, 0, w, h);
  ptkCrayonMark(c.g, lx, ly, lh, 7);
  m = ptkLiveryMaterial(c.canvas);
  PTK_SIDE_MATS.set(name, m);
  return m;
}

// The back doors' outside in the pop-up town: white paper with a fat red crayon frame and the
// crayon livery across both doors, as the truck's own (truck.ts LIVERIES liveryRear). (Made the
// first time it is wanted; shared by every truck.)
let ptkRear: THREE.MeshLambertMaterial | null = null;
export function ptkRearMaterial(): THREE.MeshLambertMaterial {
  if (ptkRear) return ptkRear;
  const c = makeCanvas(512, 512), g = c.g;
  g.fillStyle = PTK_WHITE_CSS; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "#e8392b"; g.lineWidth = 28; g.strokeRect(30, 34, 448, 444);
  const [, , lx, ly, lh] = LIVERIES.liveryRear;
  ptkCrayonMark(g, lx, ly, lh, 11);
  ptkRear = ptkLiveryMaterial(c.canvas);
  return ptkRear;
}
// The cab doors' livery, drawn on the door's own white paint (truck.ts TC.white) and laid out as the
// truck's own (truck.ts LIVERIES liveryCabDoor), so it fits the door's decal. (Made the first time it is wanted; shared by every truck.)
let ptkCabDoor: THREE.MeshLambertMaterial | null = null;
export function ptkCabDoorMaterial(): THREE.MeshLambertMaterial {
  if (ptkCabDoor) return ptkCabDoor;
  const [w, h, lx, ly, lh] = LIVERIES.liveryCabDoor, c = makeCanvas(w, h);
  c.g.fillStyle = "#f4f4f0"; c.g.fillRect(0, 0, w, h);
  ptkCrayonMark(c.g, lx, ly, lh, 5);
  ptkCabDoor = ptkLiveryMaterial(c.canvas);
  return ptkCabDoor;
}

// The walk ramp in the pop-up town: lolly sticks glued side by side, each painted a different
// colour, on two plain sticks stood on edge along its sides. It is in the ramp's own frame
// (truck.ts buildRamp: from x = -len to 0, its deck's top at y = 0, 0.9 m across), so it slides and
// tips as the metal ramp it stands in for does.
const PTK_STICKS = [KG.red, KG.yellow, KG.blue, KG.green, KG.orange, KG.purple, KG.pink];
export function buildPopupRamp(len: number, paint: THREE.Material): THREE.Mesh {
  const b = new Batch();
  // (A lolly stick's outline, w long and h wide about (cu, cv): a strip with rounded ends.)
  const stick = (cu: number, cv: number, w: number, h: number) => {
    const pts: number[][] = [], r = h / 2;
    for (const e of [1, -1]) for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + i * Math.PI / 4; pts.push([cu + e * (w / 2 - r + r * Math.cos(a)), cv + e * r * Math.sin(a)]); }
    return pts;
  };
  const n = Math.max(6, Math.round(len / 0.21)), pitch = len / n;
  for (let i = 0; i < n; i++) kgCut(b, [-len + pitch * (i + 0.5), -0.02, 0], [0, 0, 1], [1, 0, 0], stick(((i * 7) % 5 - 2) * 0.008, 0, 0.98, pitch * 0.9), 0.035, PTK_STICKS[i % PTK_STICKS.length]);
  for (const z of [-0.43, 0.43]) kgCut(b, [-len / 2, 0, z], [1, 0, 0], [0, 1, 0], stick(0, 0.03, len + 0.04, 0.1), 0.05, PCF_STICK);
  return b.build(paint)!;
}

