// What the scene keeps as code of src_world/designs/themes/victorian-landmark-steam-brewery.ts, which
// says what it draws: what is drawn most often, what other modules use, and what the design tables
// have no form for.
import * as THREE from "three@0.187.0";
import { VIC } from "./victorian-buildings-town.ts";
import type { CityPlan } from "../cityplan.ts";
import type { DockLayout } from "../facilities.ts";
import { worksSite } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { puffScale } from "../puffs.ts";

export type BrP3 = [number, number, number];
// A frame to draw in (as the knitting works' WorksFrame): P maps (a, n) along the site's frontage
// and in from it to (x, z); al and inn are the unit vectors along the frontage and in from it.
export interface BreweryFrame { P: (a: number, n: number) => [number, number]; al: [number, number]; inn: [number, number] }
function breweryFrameOf(P: (a: number, n: number) => [number, number]): BreweryFrame {
  const [x0, z0] = P(30, 20), [x1, z1] = P(31, 20), [x2, z2] = P(30, 21);
  return { P, al: [x1 - x0, z1 - z0], inn: [x2 - x0, z2 - z0] };
}
// BREWERY holds the layout, in the site frame. The brewhouse spans the dock building's frontage
// (L.a0 to L.a1) from its wall back to n = 39.5.
export const BREWERY = {
  ground: 5.0,                      // the brewhouse's plain ground storey, over the dock's doors
  floors: 3, floorH: 3.4,           // its storeys of arched windows above
  nameH: 2.4,                       // the band with the name in it, under the louvred storey
  louvreH: 3.0,                     // the louvred top storey
  roofRise: 5.2, back: 39.5,
  copper: { a0: 32.8, a1: 38.6, n0: 19, n1: 29, top: 7.6, arches: [34.3, 37.1] as const, archW: 2.0, archTop: 5.8 },
  engine: { a0: 40.5, a1: 50.5, n0: 18, n1: 28, top: 11.5, gable: 3.6 },
  beam: { a: 45.5, n: 16.6, y: 13.6, half: 4.5 },
  wheel: { a: 41, n: 17.0, y: 4.0, r: 3.0, crank: 1.2 },
  cyl: { a: 50, y0: 0.13, y1: 5.6, r: 0.75 },
  // (The governor stands behind the wheel's rim, between it and the beam's back column, and a lay
  // shaft drives it from the crankshaft. Its arms hinge at y and are `arm` long to the balls.)
  governor: { a: 44.55, n: 17.55, y: 6.3, arm: 0.45 },
  kiln: { a0: 41, a1: 50, n0: 30, n1: 39, top: 11, rise: 7.5 },
  boiler: { a0: 32.8, a1: 39.5, n0: 31, n1: 36.8, top: 5.2 },
  chimney: { a: 36, n: 39.3, h: 34, r0: 1.7, r1: 1.1 },
  stable: { a0: 45.5, a1: 50.5, n0: 2.5, n1: 11, eaves: 4.6, ridge: 7.0 },
  cooperage: { a0: 32.8, a1: 36.5, n0: 3, n1: 9.5, top: 3.2 },
  ramp: { n: 6, aTop: 45.5, yTop: 3.0, aFoot: 37.8 },
  caskR: 0.42, caskL: 0.95,
};
export const BR = BREWERY;
export const BR_GROUND = 0.13;   // (this is the block's raised base, grid.ts LOT_TOP, under the yard)
export const breweryNameY = () => BR.ground + BR.floors * BR.floorH + BR.nameH / 2;
export const BR_COL = {
  brick: VIC.red, brickDark: 0x6c2a1e, stock: VIC.stock, stone: VIC.stone, slate: VIC.slate, lead: 0x6a7078,
  iron: VIC.iron, black: VIC.black, copper: 0xc8783a, copperDark: 0x8a4a24, timber: VIC.timber, louvre: 0x5a4632,
  stave: 0x8c5c30, white: 0xefeadf, dark: 0x16130f, green: VIC.green, gilt: VIC.gilt, hay: 0xc8a850, horse: 0x5a3a22,
  smoke: 0x55504a, steam: 0xeeeae2, fire: 0xff9a3a, setts: 0x6c665c,
};
// BREWERY_DOCK holds the colours docksite.ts breweryDock dresses the brewery's dock in.
export const BREWERY_DOCK = { stone: 0xa8a090, coping: 0xc4bba8, timber: 0x5e3f26, iron: VIC.black, lamp: VIC.lamp, brick: VIC.red, gilt: VIC.gilt };
export const brRot = (F: BreweryFrame) => Math.atan2(-F.al[1], F.al[0]);
export const brAt = (F: BreweryFrame, a: number, n: number, y: number): BrP3 => { const [x, z] = F.P(a, n); return [x, y, z]; };
// fbox draws a box from (a0, n0) to (a1, n1), y0 to y1, square to the frame.
export function brBox(s: Batch, F: BreweryFrame, a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, c: number) {
  const [x, z] = F.P((a0 + a1) / 2, (n0 + n1) / 2);
  s.box(x, (y0 + y1) / 2, z, Math.abs(a1 - a0), y1 - y0, Math.abs(n1 - n0), c, brRot(F));
}
// rod draws a cylinder from p to q.
const BR_UP = new THREE.Vector3(0, 1, 0), BR_DV = new THREE.Vector3(), BR_Q = new THREE.Quaternion(), BR_E = new THREE.Euler();
export function brRod(s: Batch, p: BrP3, q: BrP3, r: number, c: number, seg = 6) {
  BR_DV.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const L = BR_DV.length(); if (L < 1e-4) return;
  BR_Q.setFromUnitVectors(BR_UP, BR_DV.normalize()); BR_E.setFromQuaternion(BR_Q, "XYZ");
  s.cyl((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, r, L, c, seg, BR_E.x, BR_E.z, BR_E.y);
}
// cask draws a barrel lying along n (its ends to the street) or standing (`up`), centred at (a, n, y).
export function brCask(s: Batch, F: BreweryFrame, a: number, n: number, y: number, up = false, r = BR.caskR, len = BR.caskL) {
  const [x, , z] = brAt(F, a, n, y);
  if (up) {
    s.cyl(x, y, z, r, len, BR_COL.stave, 8);
    for (const d of [-0.32, 0.32]) s.cyl(x, y + d * len, z, r + 0.03, 0.07, BR_COL.black, 8);
    return;
  }
  const [ix, iz] = F.inn, yaw = Math.atan2(ix, iz);
  // (A cylinder laid along n: turned a quarter about x, then about y to face along inn.)
  s.cyl(x, y, z, r, len, BR_COL.stave, 8, Math.PI / 2, 0, yaw);
  for (const d of [-0.32, 0.32]) { const [hx, , hz] = brAt(F, a, n + d * len, y); s.cyl(hx, y, hz, r + 0.03, 0.07, BR_COL.black, 8, Math.PI / 2, 0, yaw); }
}

// ---- the moving parts -------------------------------------------------------------------------
// SteamBreweryFx is built in the world when a Victorian city is (longday.ts buildCity) and posed by
// scene time alone (update), so scrubbing replays it: the beam engine (its beam rocking, flywheel,
// connecting rod, piston rod and governor), the kiln's cowl, the casks rolling down the ramp, and
// the smoke and steam from the chimney, the cowl, the coppers and the engine's exhaust.
// The engine's linkage is solved from the crank's angle each frame. The connecting rod keeps its
// length from the crank pin to the beam's end, and the beam turns about its pivot to meet it. The
// piston rod hangs from the beam's other end and slides at its own length in the cylinder's gland.
const BR_ENGINE_RATE = 1.15;   // the flywheel's turn, radians a second
const BR_GOVERNOR_GEAR = 6;   // the governor's turns to the flywheel's
const BR_PISTON_ROD = 9.4;   // the piston rod's length, so its foot stays in the cylinder at the top of the stroke
interface BrPuffSource { o: THREE.Vector3; k: number; rate: number; size: number; rise: number; drift: number; color: THREE.Color; phase: number }
export class SteamBreweryFx {
  private group = new THREE.Group();
  private wheel: THREE.Object3D | null = null;
  private beam: THREE.Object3D | null = null;
  private connRod: THREE.Object3D | null = null;
  private pistonRod: THREE.Object3D | null = null;
  private governor: THREE.Object3D | null = null;
  private cowl: THREE.Object3D | null = null;
  private casks: THREE.Object3D[] = [];
  private puffs: THREE.InstancedMesh | null = null;
  private sources: BrPuffSource[] = [];
  private F: BreweryFrame | null = null;
  // (axis is al x up: a positive turn about it carries al towards up, whichever way round the frame is.)
  private inn = new THREE.Vector3(); private al = new THREE.Vector3(); private axis = new THREE.Vector3(); private wind = new THREE.Vector3();
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private sc = new THREE.Vector3();
  built = "";

  constructor(private readonly world: THREE.Object3D, private readonly mat: THREE.Material) { world.add(this.group); }

  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); o.traverse((c) => { if (c instanceof THREE.Mesh) c.geometry.dispose(); }); }
    if (this.puffs) { (this.puffs.material as THREE.Material).dispose(); this.puffs.dispose(); }
    this.wheel = this.beam = this.connRod = this.pistonRod = this.governor = this.cowl = null; this.casks = []; this.puffs = null; this.sources = []; this.F = null; this.built = "";
  }

  build(plan: CityPlan, layout: (bx: number, bz: number) => DockLayout | null) {
    this.clear();
    const site = worksSite(plan, "victorian", layout); if (!site) return;
    this.buildAt(breweryFrameOf(site.P));
    this.built = `${plan.seed}`;
  }

  // buildAt builds the moving parts in frame F (a tool scene builds them here directly).
  buildAt(F: BreweryFrame) {
    this.F = F;
    this.inn.set(F.inn[0], 0, F.inn[1]).normalize(); this.al.set(F.al[0], 0, F.al[1]).normalize(); this.axis.crossVectors(this.al, BR_UP);
    this.wind.copy(this.al).multiplyScalar(0.8).addScaledVector(this.inn, 0.45);
    const piece = (make: (b: Batch) => void, pivot: BrP3) => {
      const b = new Batch(); make(b); const m = b.build(this.mat); if (!m) return new THREE.Object3D();
      m.geometry.translate(-pivot[0], -pivot[1], -pivot[2]); m.position.set(pivot[0], pivot[1], pivot[2]); this.group.add(m); return m;
    };
    // the flywheel: a heavy rim in segments, six spokes, a hub and the crank and its pin on the front
    const W = BR.wheel, wc = brAt(F, W.a, W.n, W.y), [ix, iz] = F.inn, yawN = Math.atan2(ix, iz);
    this.wheel = piece((b) => {
      for (let i = 0; i < 18; i++) {
        const t0 = (i / 18) * Math.PI * 2, t1 = ((i + 1) / 18) * Math.PI * 2;
        brRod(b, brAt(F, W.a + Math.cos(t0) * W.r, W.n, W.y + Math.sin(t0) * W.r), brAt(F, W.a + Math.cos(t1) * W.r, W.n, W.y + Math.sin(t1) * W.r), 0.24, BR_COL.green, 4);
      }
      for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; brRod(b, wc, brAt(F, W.a + Math.cos(t) * (W.r - 0.15), W.n, W.y + Math.sin(t) * (W.r - 0.15)), 0.09, BR_COL.green, 4); }
      b.cyl(wc[0], wc[1], wc[2], 0.42, 0.5, BR_COL.black, 8, Math.PI / 2, 0, yawN);
      brRod(b, brAt(F, W.a, W.n - 0.3, W.y), brAt(F, W.a + W.crank, W.n - 0.3, W.y), 0.16, BR_COL.gilt, 4);   // the crank, out to its pin at angle 0
      const cp = brAt(F, W.a + W.crank, W.n - 0.4, W.y); b.cyl(cp[0], cp[1], cp[2], 0.12, 0.35, BR_COL.black, 6, Math.PI / 2, 0, yawN);
    }, wc);
    // the beam: cast iron, fish-bellied, lined in gilt, with its ends' bosses
    const Bm = BR.beam, bc = brAt(F, Bm.a, Bm.n, Bm.y);
    this.beam = piece((b) => {
      const k = 6;
      for (let i = 0; i < k; i++) {
        const u0 = -Bm.half + (2 * Bm.half * i) / k, u1 = u0 + (2 * Bm.half) / k, um = (u0 + u1) / 2, depth = 0.35 + 0.7 * (1 - (um / Bm.half) ** 2);
        brBox(b, F, Bm.a + u0, Bm.a + u1 + 0.01, Bm.y - depth / 2, Bm.y + depth / 2, Bm.n - 0.12, Bm.n + 0.12, BR_COL.green);
        brBox(b, F, Bm.a + u0, Bm.a + u1 + 0.01, Bm.y + depth / 2 - 0.08, Bm.y + depth / 2 + 0.02, Bm.n - 0.16, Bm.n + 0.16, BR_COL.gilt);
      }
      for (const u of [-Bm.half, 0, Bm.half]) { const p = brAt(F, Bm.a + u, Bm.n, Bm.y); b.cyl(p[0], p[1], p[2], u ? 0.26 : 0.42, 0.42, BR_COL.black, 8, Math.PI / 2, 0, yawN); }
    }, bc);
    // The rods are built at their own lengths, stood up from their foot, and turned into place
    // (update): the connecting rod with its brasses at both ends, the piston rod with its crosshead.
    const Lc = Math.hypot(W.crank, Bm.y - W.y);
    this.connRod = piece((b) => { b.cyl(0, Lc / 2, 0, 0.14, Lc, BR_COL.green, 6); for (const y of [0.1, Lc - 0.1]) b.cyl(0, y, 0, 0.22, 0.3, BR_COL.black, 6); }, [0, 0, 0]);
    this.pistonRod = piece((b) => { b.cyl(0, BR_PISTON_ROD / 2, 0, 0.1, BR_PISTON_ROD, 0xb8b4aa, 6); b.box(0, BR_PISTON_ROD - 0.15, 0, 0.36, 0.3, 0.36, BR_COL.black); }, [0, 0, 0]);
    // The governor is a spindle with two arms hinged at its head, a ball on each and links down to
    // the sleeve, spun about the spindle (update). It turns at a steady speed, so its balls stand
    // out at the one angle where they balance, where cos = g / (w^2 arm).
    const Gv = BR.governor, gc = brAt(F, Gv.a, Gv.n, Gv.y), wG = BR_ENGINE_RATE * BR_GOVERNOR_GEAR;
    const tilt = Math.acos(Math.min(1, 9.81 / (wG * wG * Gv.arm))), bx = Gv.arm * Math.sin(tilt), by = Gv.arm * Math.cos(tilt);
    this.governor = piece((b) => {
      b.cyl(gc[0], gc[1] - 1.1, gc[2], 0.05, 2.3, BR_COL.black, 4);
      b.cone(gc[0], gc[1] + 0.25, gc[2], 0.12, 0.3, BR_COL.gilt, 6);
      b.cyl(gc[0], gc[1] - by * 0.95, gc[2], 0.1, 0.18, BR_COL.gilt, 6);                          // the sleeve
      for (const s of [-1, 1]) {
        const ball: BrP3 = [gc[0] + s * bx, gc[1] - by, gc[2]], mid: BrP3 = [gc[0] + s * bx / 2, gc[1] - by / 2, gc[2]];
        brRod(b, gc, ball, 0.035, BR_COL.black, 4);
        brRod(b, mid, [gc[0], gc[1] - by * 0.95, gc[2]], 0.03, BR_COL.black, 4);
        b.ico(ball[0], ball[1], ball[2], 0.15, BR_COL.gilt);
      }
    }, gc);
    // The cowl is a white hood on a drum, open to one side, and its fan stands out over the
    // opening. The wind blows the fan, and the opening with it, round to leeward.
    const K = BR.kiln, kc = brAt(F, (K.a0 + K.a1) / 2, (K.n0 + K.n1) / 2, K.top + K.rise + 0.5);
    this.cowl = piece((b) => {
      b.cyl(kc[0], kc[1] + 0.8, kc[2], 0.72, 1.6, BR_COL.white, 10);
      b.lathe("cowlcap", [[1, 0], [0.8, 0.5], [0.3, 0.9], [0, 1]], kc[0], kc[1] + 1.6, kc[2], 0.78, 0.9, BR_COL.white, 10);
      b.box(kc[0] + 0.62, kc[1] + 0.9, kc[2], 0.3, 1.1, 1.0, BR_COL.dark);           // the opening, to +x before it turns
      b.box(kc[0] + 1.1, kc[1] + 2.0, kc[2], 1.6, 0.9, 0.08, BR_COL.white);          // the fan, out over it
      b.cyl(kc[0], kc[1] + 2.7, kc[2], 0.04, 0.6, BR_COL.black, 4); b.ico(kc[0], kc[1] + 3.05, kc[2], 0.12, BR_COL.gilt);
    }, kc);
    // the casks that roll (stood at the frame's origin, along n, posed in update)
    const R = BR.ramp, cp = brAt(F, R.aTop, R.n, 0);
    for (let i = 0; i < 3; i++) this.casks.push(piece((b) => brCask(b, F, R.aTop, R.n, 0), cp));
    // the puffs: one instanced mesh of hard-edged cubes, as puffs.ts draws them
    const src = (p: BrP3, k: number, rate: number, size: number, rise: number, drift: number, color: number, phase = 0) =>
      this.sources.push({ o: new THREE.Vector3(...p), k, rate, size, rise, drift, color: new THREE.Color(color), phase });
    const Ch = BR.chimney;
    src(brAt(F, Ch.a, Ch.n, Ch.h + 0.9), 9, 0.11, 1.5, 6, 18, BR_COL.smoke);
    src(brAt(F, (K.a0 + K.a1) / 2, (K.n0 + K.n1) / 2, K.top + K.rise + 2.6), 5, 0.16, 0.8, 4, 6, 0xd8d4cc);
    for (const ac of BR.copper.arches) src(brAt(F, ac, BR.copper.n0 + 1.9, BR.copper.top + 2.4), 4, 0.22, 0.32, 3.5, 3, BR_COL.steam);
    // (The engine is double-acting and exhausts at each end of the stroke, when the crank points
    // straight up or down. Each of the three puffs comes every third stroke.)
    src(brAt(F, BR.cyl.a, BR.beam.n, BR.cyl.y1 + 0.3), 3, BR_ENGINE_RATE / (3 * Math.PI), 0.5, 2.2, 1.5, BR_COL.steam, -1 / 6);
    const n = this.sources.reduce((s, x) => s + x.k, 0);
    this.puffs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    this.puffs.frustumCulled = false;
    let i = 0;
    for (const s of this.sources) for (let k = 0; k < s.k; k++) this.puffs.setColorAt(i++, s.color);
    this.group.add(this.puffs);
  }

  update(t: number) {
    const F = this.F; if (!F || !this.wheel || !this.beam || !this.connRod || !this.pistonRod) return;
    const W = BR.wheel, Bm = BR.beam, h = Bm.half, th = t * BR_ENGINE_RATE;
    this.wheel.quaternion.setFromAxisAngle(this.axis, th);
    if (this.governor) this.governor.quaternion.setFromAxisAngle(BR_UP, th * BR_GOVERNOR_GEAR);
    // The crank pin is at angle th round the wheel's centre in the a-y plane. The beam's near end is
    // where the circle it swings on about the pivot meets the circle the connecting rod's top can
    // reach about the pin, on the wheel's side. The rod is as long as it is when the beam lies level.
    const pinA = W.a + W.crank * Math.cos(th), pinY = W.y + W.crank * Math.sin(th), Lc = Math.hypot(W.crank, Bm.y - W.y);
    const dx = pinA - Bm.a, dy = pinY - Bm.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    const along = (d * d + h * h - Lc * Lc) / (2 * d), across = Math.sqrt(Math.max(0, h * h - along * along));
    const nearA = Bm.a + along * ux + across * uy, nearY = Bm.y + along * uy - across * ux;
    const phi = Math.atan2(Bm.y - nearY, Bm.a - nearA);
    this.beam.quaternion.setFromAxisAngle(this.axis, phi);
    this.place(this.connRod, brAt(F, pinA, Bm.n, pinY), brAt(F, nearA, Bm.n, nearY));
    // The piston rod hangs from the far end and points down through the gland on the cylinder's
    // top. (The far end sways sideways by a few centimetres, so the rod leans by under a degree.)
    const far = brAt(F, Bm.a + h * Math.cos(phi), Bm.n, Bm.y + h * Math.sin(phi)), gland = brAt(F, BR.cyl.a, Bm.n, BR.cyl.y1 + 0.3);
    this.v2.set(far[0] - gland[0], far[1] - gland[1], far[2] - gland[2]).normalize();
    this.place(this.pistonRod, [far[0] - this.v2.x * BR_PISTON_ROD, far[1] - this.v2.y * BR_PISTON_ROD, far[2] - this.v2.z * BR_PISTON_ROD], far);
    // The cowl's opening turns to leeward, hunting a little about it in the gusts.
    if (this.cowl) this.cowl.quaternion.setFromAxisAngle(BR_UP, Math.atan2(-this.wind.z, this.wind.x) + 0.12 * Math.sin(t * 0.37) + 0.06 * Math.sin(t * 1.1 + 1.3));
    // the casks come out of the loft door in turn, roll down the ramp and along into the cooperage
    const R = BR.ramp, Co = BR.cooperage, r = BR.caskR, slope = R.aTop - R.aFoot, flat = R.aFoot - Co.a1, path = slope + flat + 1.4, T = 7.5;
    this.casks.forEach((c, k) => {
      const u = ((t / T + k / this.casks.length) % 1 + 1) % 1, d = -0.7 + path * u * u * (1.6 - 0.6 * u);   // (it gathers speed down the ramp)
      const a = R.aTop - d, onRamp = a > R.aFoot, y = onRamp ? BR_GROUND + (R.yTop - BR_GROUND) * (a - R.aFoot) / slope : BR_GROUND;
      c.visible = a < R.aTop + 0.2 && a > Co.a1 - 0.2;
      const p = brAt(F, a, R.n, y + r + 0.07);
      c.position.set(p[0], p[1], p[2]);
      // (Laid along n, it turns about n as it rolls towards -a.)
      c.quaternion.setFromAxisAngle(this.axis, d / r);
    });
    // the puffs rise, swell, drift downwind and shrink away, each source's in turn
    if (this.puffs) {
      let i = 0;
      for (const s of this.sources) for (let k = 0; k < s.k; k++) {
        const age = ((t * s.rate + k / s.k + s.phase) % 1 + 1) % 1;
        const g = 0.5 + 0.5 * Math.sin(k * 2.3);
        this.v.copy(s.o).addScaledVector(this.wind, s.drift * age * age).addScaledVector(this.al, Math.sin(k * 1.7) * 0.3);
        this.v.y += s.rise * age;
        this.q.setFromAxisAngle(BR_UP, k * 0.9 + age);
        const sz = puffScale(age, 1, s.size * (0.8 + 0.4 * g));
        this.m.compose(this.v, this.q, this.sc.set(sz, sz, sz));
        this.puffs.setMatrixAt(i++, this.m);
      }
      this.puffs.instanceMatrix.needsUpdate = true;
    }
  }

  // place stands a rod that was built up from its foot with the foot at p, pointing at q.
  private place(o: THREE.Object3D, p: BrP3, q: BrP3) {
    this.v.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    o.position.set(p[0], p[1], p[2]); o.quaternion.setFromUnitVectors(BR_UP, this.v);
  }
}
// What the works' block draws of it (docksite.ts buildDockSite): what stands still over the dock.
export interface SteamBreweryDesign { still(s: Batch, F: BreweryFrame, L: DockLayout): number }
