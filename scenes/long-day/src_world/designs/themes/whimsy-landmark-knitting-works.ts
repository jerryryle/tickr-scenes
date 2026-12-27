// This file builds the whimsy city's knitting works (styles.ts whimsy; facilities.ts knittingWorks),
// a dock site on one block of the town (CityPlan.worksBlock). Its process is laid out beside its shallow
// van dock so it reads from the street, left to right as the truck pulls up:
//   an orchard of white tuft trees stands behind, and a gantry's claw picks their tufts and drops them down a chute;
//   a bucket elevator lifts them from the chute's foot to a hopper on stilts;
//   chutes run from the hopper into three dye vats along the street, which are stirred and steam in their dye;
//   dye is piped into the spinning hall (the dock's building) under a striped barrel roof;
//   a kettle engine at the hall's end drives the hall's machines: its belt turns the spools, which sit on the hall's front
//   over the dock doors, wound in the dyes and linked by gears;
//   yarn runs from the spools up the hall's gable to a circular knitting head on the roof, whose striped
//   knitted tube goes down into the hall; the bolts come out on the dock (cargo.ts knitwear).
// Positions are in the site's frame (facilities.ts: `a` along the frontage, `n` in from the
// pavement's back, y up), so the chunk draws the still parts (buildWorksStatic, in the block's
// grid frame) and KnittingWorksFx the moving ones (in the world) from one layout.
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { WH_GLOW, whCurve, whSpot, whTube, whimsyTree } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import type { KnittingWorksDesign, WorksFrame } from "../../../src/city-whimsy/whimsy-landmark-knitting-works.ts";
import { WORKS, WORKS_FLUFF, worksAt, worksKnitAt, worksRoofR } from "../../../src/city-whimsy/whimsy-landmark-knitting-works.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { facadeBox } from "../../../src/facade.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import type { DockLayout } from "../../../src/facilities.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockStair, dockUsedBays } from "../../../src/facilities.ts";
import { Batch } from "../../../src/geom.ts";

// ---- the still parts --------------------------------------------------------------------------
// buildWorksStatic draws the spinning hall over the dock (from its wall back to n = 39.5), its barrel roof and
// stacks, and the yard's vats, hopper, elevator frame, pipes, water tower, orchard and gantry. It draws in the
// block's grid frame (docksite.ts buildDockSite: P is frontPt on the site's side), and returns the hall's top.
export function buildWorksStatic(s: Batch, F: WorksFrame, L: DockLayout): number {
  const W = WORKS, mid = (L.a0 + L.a1) / 2, R = worksRoofR(L), [ax, az] = F.al, [ix, iz] = F.inn;
  // The hall is cream, with two storeys of whimsy windows over the dock band.
  const c0 = F.P(L.a0, L.wall), c1 = F.P(L.a1, 39.5);
  const top = facadeBox(s, Math.min(c0[0], c1[0]), Math.min(c0[1], c1[1]), Math.max(c0[0], c1[0]), Math.max(c0[1], c1[1]), 0,
    [{ tile: FACADE.BLANK, floors: 1, floorH: 3.2 }, { tile: FACADE.WHIMSY, floors: 2, floorH: (W.hallTop - 3.2) / 2 }], WH.cream);
  // The barrel roof has bands red and cream down its length, each a little fatter or thinner, and its
  // ends sit a little in from the hall's (the barrel's lower half is inside the hall; end walls and
  // roof ends in one plane would flicker).
  const n0 = L.wall + 0.3, n1 = 39.2, k = 6;
  for (let i = 0; i < k; i++) {
    // (Each band is a cylinder laid along the hall's length, turned a quarter about z, then about y to its line.)
    const [x, , z] = worksAt(F, mid, n0 + (n1 - n0) * (i + 0.5) / k, top);
    s.cyl(x, top, z, R - (i % 2 ? 0.25 : 0), (n1 - n0) / k, i % 2 ? WH.cream : WH.red, 16, 0, Math.PI / 2, Math.atan2(-iz, ix) + i * 0.02);
  }
  // Two boiler stacks stand at the back, ringed white and ink and bending a little.
  W.stacks.forEach(([sa, sn], j) => {
    whTube(s, whCurve(6, (t) => { const [x, z] = F.P(sa + Math.sin(t * 2.4) * (j ? -1.2 : 1.2) * t, sn); return [x, t * W.stackH, z]; }), (i) => 1.0 - i * 0.05, (i) => (i % 2 ? WH.ink : WH.white), 8, j);
    const [x, z] = F.P(sa + Math.sin(2.4) * (j ? -1.2 : 1.2), sn); s.cyl(x, W.stackH + 0.2, z, 1.05, 0.5, WH.ink, 8, 0, 0, j);
    s.aux.set(0, 0, WH_GLOW); s.cyl(x, W.stackH + 0.47, z, 0.8, 0.06, WH.orange, 8, 0, 0, j); s.aux.set(0, 0, -1);   // (embers in the mouth, aglow after dark)
  });
  // The sign on the ridge is a giant ball of pink yarn with needles through it and a loose end trailing.
  { const [x, y, z] = worksAt(F, mid, 31, top + R + 2.6);
    s.ico(x, y, z, 2.8, WH.pink, 1, 0.4);
    for (let i = 0; i < 3; i++) s.cyl(x, y, z, 2.78, 0.22, WH.magenta, 12, 0.5 + i * 0.8, i * 0.9);
    whTube(s, [[x - 4.5, y - 3.2, z - 1], [x + 4.5, y + 3.2, z + 1]], () => 0.14, () => WH.mustard, 5, 0.2);
    whTube(s, [[x - 4, y + 3.5, z + 1.2], [x + 4, y - 3.5, z - 1.2]], () => 0.14, () => WH.mustard, 5, 0.7);
    s.ico(x + 4.6, y + 3.3, z + 1, 0.4, WH.red); s.ico(x - 4.1, y + 3.6, z + 1.2, 0.4, WH.red);
    // a ring of marquee bulbs round the ball, on its street side, lit after dark
    s.aux.set(0, 0, WH_GLOW);
    for (let i = 0; i < 12; i++) { const a2 = (i / 12) * Math.PI * 2, p = worksAt(F, mid + Math.cos(a2) * 3.25, 31 - 0.9, y + Math.sin(a2) * 3.25); s.ico(p[0], p[1], p[2], 0.16, WH.lamp); }
    s.aux.set(0, 0, -1); }
  // These are the knitting head's deck and frame on the ridge (KnittingWorksFx turns the head).
  { const [ka, kn, ky] = worksKnitAt(L), [x, y, z] = worksAt(F, ka, kn, ky);
    s.box(x, y - 0.1, z, 5.2, 0.5, 5.2, WH.violet, Math.atan2(-az, ax));
    for (const [da, dn] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) { const [px, , pz] = worksAt(F, ka + da, kn + dn, 0); s.box(px, y + 2.9, pz, 0.3, 5.6, 0.3, WH.violet); }
    s.box(x, y + 5.8, z, 5, 0.3, 5, WH.violet, Math.atan2(-az, ax)); s.cyl(x, y + 6.05, z, 0.35, 0.2, WH.mustard, 8); }   // (the governor turns on the collar: KnittingWorksFx)
  // These are the spools' brackets on the hall's front, and the yarn from each up the gable to its feeder on the
  // head's needle ring, on the side facing the spools.
  W.spoolsA.forEach((sa, i) => {
    const [bx, , bz] = worksAt(F, sa, L.wall - 0.15, 0); s.box(bx, W.spoolY, bz, 0.5, 0.5, 0.5, WH.ink);
    const [ka, kn, ky] = worksKnitAt(L);
    whTube(s, [worksAt(F, sa, L.wall - 1.0, W.spoolY + W.spoolR), worksAt(F, sa + (mid - sa) * 0.4, L.wall - 1.2, top + R + 1.2), worksAt(F, ka + Math.sin((i - 1) * 0.45) * 1.8, kn - Math.cos((i - 1) * 0.45) * 1.8, ky + 3.2 + 1.3)], () => 0.06, () => W.dyes[i], 4, i);
  });
  // The yard has the vats on their legs, striped in their dye, each with its stirrer's motor on a
  // bridge and a ladder up the front, and the dye's surface (KnittingWorksFx turns the stirrer).
  W.vats.forEach((va, i) => {
    const [x, , z] = worksAt(F, va, W.vatN, 0), c = W.dyes[i];
    for (let k2 = 0; k2 < 4; k2++) { const a2 = 0.8 + k2 * 1.57, [lx, , lz] = worksAt(F, va + Math.cos(a2) * 1.8, W.vatN + Math.sin(a2) * 1.8, 0); s.box(lx, W.vatY0 / 2, lz, 0.3, W.vatY0, 0.3, WH.navy); }
    const h3 = (W.vatY1 - W.vatY0) / 3;
    for (let k2 = 0; k2 < 3; k2++) s.cyl(x, W.vatY0 + h3 * (k2 + 0.5), z, W.vatR - (k2 === 1 ? 0 : 0.03), h3 + (k2 === 1 ? 0.02 : 0), k2 === 1 ? c : WH.cream, 12, 0, 0, k2 * 0.13);
    s.cyl(x, W.vatY1 + 0.1, z, W.vatR + 0.22, 0.28, WH.ink, 12, 0, 0, 0.3); s.aux.set(0, 0, WH_GLOW); s.cyl(x, W.vatY1 - 0.08, z, W.vatR - 0.15, 0.1, c, 12, 0, 0, 0.5); s.aux.set(0, 0, -1);   // (the dye glows after dark)
    const [mx, , mz] = worksAt(F, va, W.vatN + 0.9, 0); s.box(mx, W.vatY1 + 2.3, mz, 1.1, 0.9, 1.1, WH.red, Math.atan2(-az, ax));
    for (const d of [-1, 1]) { const [px, , pz] = worksAt(F, va + d * 2.3, W.vatN + 0.9, 0); s.box(px, W.vatY1 + 1.2, pz, 0.18, 2.2, 0.18, WH.ink); }
    const [hx, , hz] = worksAt(F, va, W.vatN + 0.9, 0); s.box(hx, W.vatY1 + 1.9, hz, 4.8, 0.18, 0.25, WH.ink, Math.atan2(-az, ax));
    for (const d of [-0.35, 0.35]) { const [px, , pz] = worksAt(F, va + d, W.vatN - W.vatR - 0.1, 0); s.box(px, W.vatY1 / 2, pz, 0.08, W.vatY1, 0.08, WH.ink); }
    for (let r2 = 0; r2 < 7; r2++) { const [px, , pz] = worksAt(F, va, W.vatN - W.vatR - 0.1, 0); s.box(px, 0.5 + r2 * 0.85, pz, 0.7, 0.07, 0.1, WH.ink, Math.atan2(-az, ax)); }
    // dye is piped to the hall's side wall, low
    const pn = 14.6 + i * 1.2, py = 3.0 + i * 0.6;
    whTube(s, [worksAt(F, va, W.vatN + W.vatR - 0.3, py), worksAt(F, va, pn, py), worksAt(F, L.a1 + 0.1, pn, py)], () => 0.32, (j) => (j === 1 ? WH.ink : c), 6, i);
    // a chute runs from the hopper
    const [ha, hn, hy] = W.hopper;
    whTube(s, whCurve(3, (t) => worksAt(F, ha + (va - ha) * t, hn - 1.2 + (W.vatN + 0.6 - (hn - 1.2)) * t, hy + 0.4 + (W.vatY1 + 0.6 - hy - 0.4) * t + Math.sin(t * Math.PI) * 0.6)), () => 0.4, (j) => (j % 2 ? WH.cream : c), 6, i * 0.4);
  });
  // The hopper stands on its stilts, heaped with white tufts.
  { const [ha, hn, hy] = W.hopper, [x, , z] = worksAt(F, ha, hn, 0);
    for (const [da, dn] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { const [px, , pz] = worksAt(F, ha + da, hn + dn, 0); s.box(px, hy / 2, pz, 0.3, hy, 0.3, WH.navy); }
    s.box(x, hy + 0.9, z, 2.6, 1.8, 2.6, WH.violet, Math.atan2(-az, ax));
    s.cone(x, hy + 3.9, z, 3.0, 4.2, WH.orange, 10, Math.PI); s.cyl(x, hy + 6.0, z, 3.1, 0.3, WH.cream, 10);
    for (let k2 = 0; k2 < 6; k2++) { const a2 = k2 * 2.4, rr = 1.8 * Math.sqrt((k2 + 0.5) / 6); s.ico(x + Math.cos(a2) * rr, hy + 6.25, z + Math.sin(a2) * rr, 0.7, WORKS_FLUFF, 1, k2); } }
  // The elevator's frame runs from the orchard's pit up to the hopper (KnittingWorksFx moves its buckets).
  { const E = W.elevator;
    for (const d of [-0.8, 0.8]) whTube(s, [worksAt(F, E.a + d, E.n0, E.y0), worksAt(F, E.a + d, E.n1, E.y1)], () => 0.15, () => WH.navy, 4, d);
    for (let k2 = 1; k2 < 4; k2++) { const t = k2 / 4, [x, , z] = worksAt(F, E.a, E.n0 + (E.n1 - E.n0) * t, 0); s.box(x, (E.y0 + (E.y1 - E.y0) * t) / 2, z, 0.25, E.y0 + (E.y1 - E.y0) * t, 0.25, WH.navy); }
    for (const [n2, y2] of [[E.n0, E.y0 + 0.3], [E.n1, E.y1]]) for (const d of [-0.95, 0.95]) { const [x2, , z2] = worksAt(F, E.a + d, n2, 0); s.box(x2, y2, z2, 0.2, 0.5, 0.5, WH.navy, Math.atan2(-az, ax)); }   // (the drums' bearings: KnittingWorksFx turns the drums)
    const [x, , z] = worksAt(F, E.a, E.n0 + 1.2, 0); s.box(x, 0.45, z, 3, 0.9, 3, WH.ink, Math.atan2(-az, ax));
    for (let k2 = 0; k2 < 4; k2++) { const [px, , pz] = worksAt(F, E.a - 0.6 + (k2 % 2) * 1.2, E.n0 + 0.7 + (k2 >> 1) * 1.1, 0); s.ico(px, 1.05, pz, 0.55, WORKS_FLUFF, 1, k2); } }
  // The water tower is piped to the vats over their bridges.
  { const [wa, wn] = W.water, [x, , z] = worksAt(F, wa, wn, 0);
    for (let i = 0; i < 3; i++) { const a2 = i * 2.1 + 0.5; whTube(s, whCurve(3, (t) => worksAt(F, wa + Math.cos(a2) * 2.2 * (1 - t * 0.5), wn + Math.sin(a2) * 2.2 * (1 - t * 0.5), t * 14)), () => 0.2, () => WH.ink, 4, a2); }
    for (let i = 0; i < 5; i++) s.cyl(x, 15 + i * 1.1, z, 3.2 - Math.abs(i - 2) * 0.45, 1.11, i % 2 ? WH.white : WH.sky, 10, 0, 0, i * 0.2);
    s.cone(x, 21.4, z, 2.4, 2.4, WH.coral, 9); s.ico(x, 22.9, z, 0.4, WH.mustard);
    whTube(s, [worksAt(F, wa, wn, 14.5), worksAt(F, wa, wn, W.vatY1 + 3.2), worksAt(F, wa, W.vatN + 1.6, W.vatY1 + 3.2), worksAt(F, W.vats[0], W.vatN + 1.6, W.vatY1 + 3.2)], () => 0.25, () => WH.sky, 6, 0.1); }
  // The orchard has rows of white tufts behind, and the gantry stands over them.
  for (const oa of W.orchardA) for (const on of W.orchardN) { const [x, , z] = worksAt(F, oa, on, 0); whimsyTree(s, "tuft", x, WORKS_LOT_Y, z, 5.2, 1.6, WORKS_FLUFF); }
  { const G2 = W.gantry;
    for (const ga of [G2.a0, G2.a1]) for (const d of [-2.5, 2.5]) { const [x, , z] = worksAt(F, ga, G2.n + d, 0); s.box(x, G2.y / 2, z, 0.35, G2.y, 0.35, WH.navy); }
    whTube(s, [worksAt(F, G2.a0, G2.n, G2.y + 0.3), worksAt(F, G2.a1, G2.n, G2.y + 0.3)], () => 0.35, () => WH.mustard, 4, 0.2);
    for (const ga of [G2.a0, G2.a1]) whTube(s, [worksAt(F, ga, G2.n - 2.6, G2.y + 0.3), worksAt(F, ga, G2.n + 2.6, G2.y + 0.3)], () => 0.3, () => WH.mustard, 4, 0.6); }
  // The chute runs from a funnel under the gantry down to the elevator's boot, a striped trough on two legs.
  { const C = W.chute, m0 = worksAt(F, C.a, C.n0, C.y0), m1 = worksAt(F, C.a, C.n1, C.y1);
    whTube(s, whCurve(4, (t): WhP3 => [m0[0] + (m1[0] - m0[0]) * t, m0[1] + (m1[1] - m0[1]) * t, m0[2] + (m1[2] - m0[2]) * t]), () => 0.42, (i) => (i % 2 ? WH.cream : WH.coral), 8, 0.2);
    s.cone(m0[0], m0[1] + 0.3, m0[2], 0.95, 1.1, WH.mustard, 10, Math.PI);
    for (const t of [0.15, 0.6]) { const [x, , z] = worksAt(F, C.a, C.n0 + (C.n1 - C.n0) * t, 0), y = C.y0 + (C.y1 - C.y0) * t; s.box(x, y / 2, z, 0.2, y, 0.2, WH.navy); } }
  // The kettle engine: a striped kettle on stubby legs over a glowing firebox, the steam pipe to the cylinder's
  // trunnion bracket on its shoulder, the flywheel's bearing post, and the belt from the flywheel's pulley up to
  // the last spool's (its two straight runs, tangent to both). KnittingWorksFx turns the wheel and swings the cylinder.
  { const En = W.engine, [x, , z] = worksAt(F, En.kettleA, En.kettleN, 0), yaw = Math.atan2(-az, ax);
    for (let k = 0; k < 4; k++) { const a2 = 0.8 + k * 1.57, [lx, , lz] = worksAt(F, En.kettleA + Math.cos(a2) * 0.7, En.kettleN + Math.sin(a2) * 0.7, 0); s.box(lx, 0.25, lz, 0.18, 0.5, 0.18, WH.ink); }
    s.aux.set(0, 0, WH_GLOW); s.cyl(x, 0.3, z, 0.6, 0.3, WH.orange, 8); s.aux.set(0, 0, -1);
    s.lathe("kettle", WH_KETTLE, x, 0.45, z, 1.1, 2.2, WH.teal, 12);
    for (const [h, r] of [[0.8, 1.01], [1.55, 1.03]]) s.cyl(x, h, z, r + 0.02, 0.18, WH.mustard, 12);
    s.cyl(x, 2.65, z, 0.36, 0.12, WH.ink, 8); s.ico(x, 2.8, z, 0.15, WH.red);
    whTube(s, whCurve(4, (t): WhP3 => worksAt(F, En.kettleA + 0.95 + t * (En.spoutA - En.kettleA - 0.95), En.kettleN, 1.05 + Math.sin(t * Math.PI / 2) * (En.spoutY - 1.15))), (i, t) => 0.16 - t * 0.07, () => WH.teal, 6);
    whTube(s, whCurve(6, (t): WhP3 => worksAt(F, En.kettleA - 0.7 * Math.cos(t * Math.PI), En.kettleN, 2.4 + Math.sin(t * Math.PI) * 0.7)), () => 0.05, () => WH.ink, 4, 0, true);
    whTube(s, [worksAt(F, En.kettleA - 0.4, En.kettleN - 0.3, 2.1), worksAt(F, En.pivotA + 0.1, En.crankN + 0.35, En.pivotY + 0.3), worksAt(F, En.pivotA, En.crankN + 0.2, En.pivotY)], () => 0.07, () => WH.ink, 5);
    { const [px, , pz] = worksAt(F, En.pivotA, En.crankN + 0.3, 0); s.box(px, En.pivotY, pz, 0.24, 0.24, 0.3, WH.ink, yaw); }
    { const [px, , pz] = worksAt(F, En.wheelA, En.wheelN + 0.5, 0); s.box(px, En.wheelY / 2, pz, 0.3, En.wheelY + 0.1, 0.3, WH.ink, yaw); s.box(px, 0.08, pz, 1.2, 0.16, 0.6, WH.ink, yaw); }
    const c1: [number, number] = [En.wheelA, En.wheelY], c2: [number, number] = [W.spoolsA[2], W.spoolY], r1 = En.pulleyR, r2 = En.spoolPulleyR;
    const dl = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]), be = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]), al2 = Math.acos((r1 - r2) / dl);
    for (const sg of [-1, 1]) {
      const g = be + sg * al2, ca = Math.cos(g), sa = Math.sin(g);
      whTube(s, [worksAt(F, c1[0] + r1 * ca, En.beltN, c1[1] + r1 * sa), worksAt(F, c2[0] + r2 * ca, En.beltN, c2[1] + r2 * sa)], () => 0.07, () => WH.plum, 4);
    } }
  return top + R;
}
// whimsyDock dresses the works' dock in the whimsy's idiom (docksite.ts buildDockSite draws it in place of the
// modern dressing, as it does the brewery's): a pink platform with a scalloped cream edge, round-topped doors
// in the town's colours (standing open at the bays trucks use), a lantern on a curled bracket between each pair
// of bays and at the ends, pink steps with a plum handrail, and baskets of yarn balls on the platform. It
// returns the lanterns' points, whose light falls on the yard, the driver and the load (DC.lampSites).
export function whimsyDock(s: Batch, F: WorksFrame, L: DockLayout): WhP3[] {
  const P = DOCK_PLATFORM, dw = dockDoorW(L), doorH = dockDoorH(L), [ax, az] = F.al, [ix, iz] = F.inn, yaw = Math.atan2(-az, ax), yawN = Math.atan2(ix, iz);
  const usedA = dockUsedBays(L).map((i) => L.bays[i]);
  const box = (a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, c: number) => { const [x, , z] = worksAt(F, (a0 + a1) / 2, (n0 + n1) / 2, 0); s.box(x, (y0 + y1) / 2, z, a1 - a0, y1 - y0, n1 - n0, c, yaw); };
  const disc = (a: number, y: number, n0: number, n1: number, r: number, c: number, seg = 12) => { const [x, , z] = worksAt(F, a, (n0 + n1) / 2, 0); s.cyl(x, y, z, r, n1 - n0, c, seg, Math.PI / 2, 0, yawN); };
  box(L.a0, L.a1, 0, P, L.edge, L.wall, WH.pink);
  box(L.a0 + 0.01, L.a1 - 0.01, P - 0.13, P + 0.03, L.edge - 0.06, L.edge + 0.3, WH.cream);
  for (let a = L.a0 + 0.3; a < L.a1 - 0.2; a += 0.6) disc(a, P - 0.13, L.edge - 0.09, L.edge - 0.03, 0.27, WH.cream, 8);
  // (A door's arch is a disc over its rectangle, the frame's a little bigger behind it: the faces that
  // overlap are one colour, so they cannot be seen to flicker.)
  const DOORS = [WH.teal, WH.violet, WH.mustard, WH.coral, WH.mint];
  L.bays.forEach((b, i) => {
    const open = usedA.includes(b), c = open ? 0x1c1626 : DOORS[Math.floor(whSpot(b, L.look * 97, i) * DOORS.length)], spring = P + doorH - dw;
    box(b - dw - 0.15, b + dw + 0.15, P, spring, L.wall - 0.06, L.wall + 0.01, WH.plum); disc(b, spring, L.wall - 0.06, L.wall + 0.01, dw + 0.15, WH.plum, 14);
    box(b - dw, b + dw, P + 0.005, spring, L.wall - 0.1, L.wall - 0.06, c); disc(b, spring, L.wall - 0.1, L.wall - 0.06, dw, c, 14);
    if (!open) { disc(b, spring + 0.2, L.wall - 0.13, L.wall - 0.09, 0.32, WH.cream, 10); box(b + dw - 0.4, b + dw - 0.25, P + 1.1, P + 1.25, L.wall - 0.16, L.wall - 0.1, WH.mustard); }
  });
  // A lantern hangs from a curled ink bracket between each pair of bays and at the ends, lit after dark.
  const lamps: WhP3[] = [];
  for (const la of [L.a0 + 0.9, ...L.bays.slice(1).map((b, i) => (b + L.bays[i]) / 2), L.a1 - 0.9]) {
    const y = P + doorH + 0.55;
    whTube(s, whCurve(5, (t): WhP3 => worksAt(F, la, L.wall - 0.02 - t * 0.6, y + Math.sin(t * Math.PI) * 0.35)), () => 0.04, () => WH.ink, 4, 0, true);
    const p = worksAt(F, la, L.wall - 0.62, y - 0.3);
    s.cone(p[0], p[1] + 0.27, p[2], 0.22, 0.2, WH.ink, 6);
    s.aux.set(0, 0, WH_GLOW); s.ico(p[0], p[1], p[2], 0.17, WH.lamp, 1.2); s.aux.set(0, 0, -1);
    lamps.push([p[0], p[1] - 0.1, p[2]]);
  }
  // Pink steps with a plum handrail up to the platform for each used bay, where any dock has them.
  const flights = usedA.map((p) => Math.round((p + dockStair(L, p)) * 10) / 10).filter((a, i, all) => all.indexOf(a) === i);
  for (const aS of flights) {
    for (let k = 0; k < 5; k++) box(aS - 0.55, aS + 0.55, 0, (k + 1) * P / 5, L.edge - 2.6 + k * 0.52, L.edge - 0.001, WH.pink);   // (one colour: the steps' ends share their planes)
    const ra = aS + (aS < (L.a0 + L.a1) / 2 ? -1 : 1) * 0.6;
    whTube(s, [worksAt(F, ra, L.edge - 2.5, 0), worksAt(F, ra, L.edge - 2.5, 1.0), worksAt(F, ra, L.edge - 0.1, P + 1.0), worksAt(F, ra, L.edge - 0.1, P)], () => 0.045, () => WH.plum, 5);
  }
  // On the platform, away from the used bays and the steps, stand baskets heaped with yarn balls.
  L.bays.forEach((b, i) => {
    const a = b + (whSpot(b, L.look, 3) < 0.5 ? -1 : 1) * 0.9;
    if (usedA.some((u) => Math.abs(u - b) < 4) || whSpot(b, L.look, 4) > 0.6 || flights.some((f) => Math.abs(f - a) < 1.6) || a < L.a0 + 0.6 || a > L.a1 - 0.6) return;
    const [x, , z] = worksAt(F, a, L.edge + 0.9, 0);
    s.cyl(x, P + 0.25, z, 0.45, 0.5, WH.mustard, 10); s.cyl(x, P + 0.5, z, 0.48, 0.06, WH.orange, 10);
    for (let k = 0; k < 3; k++) { const a2 = k * 2.1 + i; s.ico(x + Math.cos(a2) * 0.2, P + 0.62 + (k === 2 ? 0.15 : 0), z + Math.sin(a2) * 0.2, 0.24, WORKS.dyes[(i + k) % 3], 1, a2); }
  });
  return lamps;
}
const WH_KETTLE: readonly (readonly [number, number])[] = [[0, 0], [0.85, 0.05], [1, 0.35], [0.82, 0.8], [0.35, 1], [0, 1]];   // (a kettle's squat body)
const WORKS_LOT_Y = 0.13;   // (this is the block's raised base, grid.ts LOT_TOP, under the orchard)

// ---- the moving parts -------------------------------------------------------------------------
export const KNITTING_WORKS_SET: KnittingWorksDesign = { still: buildWorksStatic, dock: whimsyDock };
