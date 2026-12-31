// The surreal town's house in pieces (tools/view.ts). A terrace house stands across the road ahead. It is 27 solid pieces, each hanging at a place of its own and sized
// so that from one point, the **eye point**, they join into the house. Neither the pieces, their shadows nor the eye point ever move. The camera stands at the eye point while the truck drives away from it towards
// the front door, and then goes round the house in a wide arc, while the truck drives on through the pieces and leaves them behind.
//   make view VIDEO=1 VIEW='svxpiece secs=14'
// This module also holds the street that svxroad.ts stands on: two blocks' ends, a crossing, and a square or a further street beyond it.
import * as THREE from "three@0.187.0";
import type { Building } from "../../src/streetbuild.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H, LOT_TOP } from "../../src/grid.ts";
import { shade } from "../../src/colour.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import { ENTRY } from "../../src/streetdoors.ts";
import { STYLES } from "../../src/styles.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import { SVGR_CAST, SVGR_SHADE, SVGR_SKY, SvgrShade, svgrLamp, svgrLight, svgrStreet, svgrTree, svgrTrees } from "./svground.ts";
import { SVWL_GREY, SVWL_MAN, SvwlCast, svwlPerson, svwlPoseNew, svwlShow, svwlStand, svwlWalk } from "./svwlfolk.ts";
import type { SvwlLook } from "./svwlfolk.ts";

export const SVXP_LANE = 3;   // m: the truck's middle from the road's
export const svxpEase = (t: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * u * (u * (6 * u - 15) + 10); };
export const svxpMix = (a: number, b: number, u: number) => a + (b - a) * u;

// ---- The houses of the rows ----
const SVXP_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a };
const SVXP_DOORS = [0x26362f, 0x5a2a28, 0x24324a], SVXP_ROOFS = [0x43484f, 0x4b5057, 0x3e4147], SVXP_CHALK = 0xe0d9c8;
export type SvxpHouse = [type: string, wall: string, floors: number, w: number];
let SVXP_N = 0;
// Draws a house whose front's middle is at x, z and faces along (dx, dz). `ends` are its ends at its own left and right as it is looked at from behind.
export function svxpHouse(s: Batch, [type, wall, floors, w]: SvxpHouse, x: number, z: number, dx: number, dz: number, ends: Building["flank"] = ["party", "party"], o: { door?: number; d?: number; done?: string[] } = {}) {
  const m = s.mark(), h = (q: number) => hash2(++SVXP_N, 5, 23, q), model = Math.floor(h(2) * 1000);
  const b: Building = { side: 0, a0: -w / 2, a1: w / 2, n0: 0.4, d: o.d ?? 9.6, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: SVXP_WALLS[wall], trim: SVXP_CHALK, accent: SVXP_DOORS[Math.floor(h(3) * 3)],
    roof: SVXP_ROOFS[Math.floor(h(4) * 3)], door: w * (o.door ?? 0.25), flank: ends, shop: 0, done: o.done ?? [], entry: type === "backrow" ? undefined : [ENTRY.stoop, 2, 1, 0.35] };
  drawDesign(b, new Batch(), s, mulberry32(model));
  s.transformFrom(m, { ox: -9, oz: -18.4, rot: 0 }); s.transformFrom(m, { ox: x, oz: z, rot: Math.atan2(-dx, -dz) });
  return m;
}

// ---- The street and the square ----
const SVXP_ROW: SvxpHouse[] = [["plainterrace", "r", 3, 6.6], ["lowhouse", "p", 2, 6], ["orielhouse", "w", 3, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "b", 2, 6.6], ["lowhouse", "o", 2, 6], ["leadmansard", "w", 2, 7], ["plainterrace", "u", 3, 6.4], ["lowhouse", "r", 2, 6.2], ["crowstepgable", "p", 2, 6.6], ["plainterrace", "o", 2, 6.4]];
// The two lines of houses across the view: at `near` the row that the strange house belongs to, whose gap is from z = `gap[0]` to `gap[1]`, its ends cut along lines of `slope[0]` and
// `slope[1]` metres of z for each of x, so that from the eye point no end wall shows. At `far` the same again, `wide` houses to a side, or none. With `bare` they throw no shadow on the square.
// `on` is where a further street of houses begins, on both sides of the road, and where it ends. No tree or lamp of the first street stands nearer the crossing than `clear`.
export interface SvxpStage { near: number; far: number | null; gap: [number, number]; slope: [number, number]; square: [number, number, number, number] | null; bare?: boolean; wide?: number; on?: [number, number]; clear?: number }
export function svxpStage(ctx: ViewCtx, look: SvxpStage) {
  setCityStyle(STYLES.victorian, null); SVXP_N = 0;
  // (The quiet street without its planting and its houses' shade, whose places are other here.)
  const all = svgrTrees.splice(0), street = svgrStreet(ctx); svgrTrees.push(...all);
  const root = new THREE.Group(), ground = new THREE.Group(), sh = new SvgrShade(), plant = new Batch(); ground.name = "svxp-ground";
  for (const o of [...street.root.children]) if (o.name.endsWith("shade")) street.root.remove(o);
  ground.add(street.root);
  const lay = new Batch(), flag = 0xa39f92;
  lay.boxTop(27, LOT_TOP - 0.05, 18, 18, 0.1, 18, 0x6d6b5a);   // (the plot the quiet street leaves open)
  if (look.square) { const [x0, z0, x1, z1] = look.square; for (const [a, c] of [[z0, -6], [6, z1]]) for (let x = x0; x < x1 - 0.1; x += 8) for (let z = a, i = Math.round(x / 8); z < c - 0.1; z += 8, i++) lay.boxTop(Math.min(x + 4, (x + x1) / 2), LOT_TOP + 0.01, Math.min(z + 4, (z + c) / 2), Math.min(8, x1 - x), 0.02, Math.min(8, c - z), shade(flag, i % 2 ? 1.02 : 0.985)); }
  ground.add(lay.build(ctx.mats.solid)!); root.add(ground);
  const rows = new Map<number, Batch>(), at = (x: number) => { const k = Math.floor((x + 90) / 45); let b = rows.get(k); if (!b) rows.set(k, b = new Batch()); return b; };
  const mass = (x0: number, x1: number, z0: number, z1: number, h: number) => { sh.cast([[x0, 0, z0], [x0, h, z0], [x1, h, z0], [x1, h, z1], [x1, 0, z1], [x0, 0, z1]]); };
  for (const s of [-1, 1]) {
    for (let x = 0, i = s > 0 ? 0 : 4; x > -72; i++) { const h = SVXP_ROW[i % SVXP_ROW.length], first = x === 0; svxpHouse(at(x - 3), h, x - h[3] / 2, s * 9.4, 0, -s, s > 0 ? ["party", first ? "gap" : "party"] : [first ? "gap" : "party", "party"]); x -= h[3]; }
    mass(-72, 0, s > 0 ? 9.4 : -19, s > 0 ? 19 : -9.4, 8);
    for (let x = -3.3, i = 0; x > -72; x -= 6.6, i++) svxpHouse(at(x), ["backrow", "rwuprbuwor"[(i * 3 + (s > 0 ? 2 : 0)) % 10], i % 4 ? 2 : 3, 6.6], x, s * 34, 0, -s, undefined, { done: ["far"], d: 9 });
  }
  const across = (line: number, n: number) => {
    for (const s of [-1, 1]) {
      const b = at(line), m = b.mark(), g = look.gap[s < 0 ? 0 : 1], k = look.slope[s < 0 ? 0 : 1]; let z = g;
      for (let i = 0; i < n; i++) { const h = SVXP_ROW[(i * 3 + (s < 0 ? 1 : 5)) % SVXP_ROW.length], first = i === 0; svxpHouse(b, h, line, z + s * h[3] / 2, -1, 0, s < 0 ? [first ? "gap" : "party", "party"] : ["party", first ? "gap" : "party"]); z += s * h[3]; }
      const { pos } = b.view(); for (let o = m * 3; o < pos.length; o += 3) if (pos[o] > line) pos[o + 2] += (pos[o] - line) * k;
      if (!look.bare) mass(line, line + 9.6, Math.min(z, g) + (s > 0 ? k * 9.6 : 0), Math.max(z, g) + (s < 0 ? k * 9.6 : 0), 7.5);
    }
  };
  if (look.on) for (const s of [-1, 1]) {
    let x = look.on[0]; for (let i = s > 0 ? 3 : 1, first = true; x < look.on[1]; i++, first = false) { const h = SVXP_ROW[i % SVXP_ROW.length]; svxpHouse(at(x), h, x + h[3] / 2, s * 9.4, 0, -s, s > 0 ? [first ? "gap" : "party", "party"] : ["party", first ? "gap" : "party"]); x += h[3]; }
    mass(look.on[0], x, s > 0 ? 9.4 : -19, s > 0 ? 19 : -9.4, 8);
    for (let q = look.on[0] + 34; q < look.on[1]; q += 20) { svgrTree(plant, sh, q, s * 6.75, 7, 0.66, 0.35); svgrLamp(plant, sh, q - 9.6, s * 6.75); }
  }
  across(look.near, 7); if (look.far !== null) across(look.far, look.wide ?? 7);
  for (const s of [-1, 1]) for (let x = -12; x > -72; x -= 20) { if (x > (look.clear ?? 0)) continue; svgrTree(plant, sh, x, s * 6.75, 7, 0.66, 0.35); if (x < -12 || look.bare) svgrLamp(plant, sh, x + 10.4, s * 6.75); }
  return {
    root, ground, plant, sh, at,
    // Puts everything in its meshes, once whatever else belongs in the shared batches is drawn.
    done() {
      for (const b of rows.values()) { const m = b.build(ctx.mats.facade()); if (m) root.add(m); }
      const p = plant.build(ctx.mats.solid); if (p) root.add(p); for (const m of sh.build(SVGR_SHADE)) root.add(m);
    },
  };
}

// ---- The truck ----
export function svxpTruck(ctx: ViewCtx) {
  const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
  under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!);
  // (Its shadow, the outline of its box laid along the ground.)
  const [cx, cz] = SVGR_CAST, h = 3.35, w = 1.15, r = E.rear + 0.1, f = E.front - 1.6, P = [[r, -w], [r + cx * h, -w + cz * h], [f + cx * h, -w + cz * h], [f + cx * h, w + cz * h], [f, w], [r, w]], pos: number[] = [];
  for (let i = 1; i + 1 < P.length; i++) for (const q of [P[0], P[i], P[i + 1]]) pos.push(q[0], 0.05, q[1]);
  for (let i = 0; i < pos.length; i += 9) { const [a, c] = [pos[i + 3], pos[i + 5]]; const cross = (a - pos[i]) * (pos[i + 8] - pos[i + 2]) - (pos[i + 6] - pos[i]) * (c - pos[i + 2]); if (cross > 0) { pos[i + 3] = pos[i + 6]; pos[i + 5] = pos[i + 8]; pos[i + 6] = a; pos[i + 8] = c; } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); const cast = new THREE.Mesh(g, SVGR_SHADE); cast.renderOrder = 1; truck.root.add(cast);
  return { root: truck.root, E, set(x: number, v: number, t: number) { kit.paintLiveries(); truck.setPose(x, SVXP_LANE, 0); truck.distance = v * t; truck.speed = v; truck.update(0, t); } };
}

// ---- Soft shadows ----
// Shadows with soft edges, each a flat four-cornered shape on the ground: its middle, its two half sides along the ground, how wide its soft edge is (m), and how dark it is.
export class SvxpSoft {
  readonly mesh: THREE.InstancedMesh; private readonly how: THREE.InstancedBufferAttribute; private readonly M = new THREE.Matrix4();
  constructor(n: number) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1], 3));
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute("aHow", this.how);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `
attribute vec3 aHow; varying vec2 vAt; varying vec3 vHow;
void main() { vAt = position.xz * (1.0 + aHow.xy); vHow = aHow; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x * (1.0 + aHow.x), 0.0, position.z * (1.0 + aHow.y), 1.0); }`, fragmentShader: `
varying vec2 vAt; varying vec3 vHow;
void main() { vec2 e = 1.0 - smoothstep(1.0 - vHow.xy, 1.0 + vHow.xy, abs(vAt)); gl_FragColor = vec4(0.012, 0.018, 0.03, e.x * e.y * vHow.z); }` });
    this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) this.put(i, 0, 0, 0, [0, 0], [0, 0], 1, 0);
  }
  put(i: number, x: number, y: number, z: number, u: [number, number], v: [number, number], soft: number, dark: number) {
    this.M.set(u[0], 0, v[0], x, 0, 1, 0, y, u[1], 0, v[1], z, 0, 0, 0, 1); this.mesh.setMatrixAt(i, this.M); this.mesh.instanceMatrix.needsUpdate = true;
    this.how.setXYZ(i, Math.min(0.95, soft / Math.max(0.05, Math.hypot(...u))), Math.min(0.95, soft / Math.max(0.05, Math.hypot(...v))), dark); this.how.needsUpdate = true;
  }
}

// ---- The people ----
const SVXP_WOMAN: SvwlLook = { name: "woman", coat: 0x5a2a28, legs: 0x3a3330, hat: "cloche", hatInk: 0x3a2e30, band: 0x2b2624, woman: true }, SVXP_TAN: SvwlLook = { name: "tan", coat: 0x8a7455, legs: 0x3a3330, hat: "bowler", hatInk: 0x4a3a2c, band: 0x2b2624 }, SVXP_ROSE: SvwlLook = { name: "rose", coat: 0xa06a62, legs: 0x3a3330, hat: "cloche", hatInk: 0x5a2a28, band: 0xe0d9c8, woman: true };
const SVXP_LOOKS = [SVWL_MAN, SVXP_WOMAN, SVWL_GREY, SVXP_TAN, SVXP_ROSE], SVXP_BIG = 1.17;
// A walker goes along the points `way` from `d0` m on at time 0, at `pace` m/s.
export interface SvxpWalker { look: number; way: [number, number][]; d0: number; pace: number }
// Someone who stands on a piece of the house, at a place in the house's own frame. They are a mesh of their own in that piece's.
export interface SvxpStander { look: number; x: number; y: number; z: number; yaw: number; on: THREE.Object3D; mat: THREE.Material }
export function svxpPeople(ctx: ViewCtx, walkers: SvxpWalker[], standers: SvxpStander[] = [], floor = (x: number, z: number) => Math.abs(z) < 6 || (x > 3 && x < 15) ? 0 : CURB_H) {
  const cast = new SvwlCast(ctx.mats.solid), W = walkers.map((w) => svwlPerson(cast, SVXP_LOOKS[w.look])), S = standers.map((w) => { const own = new SvwlCast(w.mat), ids = svwlPerson(own, SVXP_LOOKS[w.look]); w.on.add(own.build()); return { own, ids }; }), soft = new SvxpSoft(walkers.length), pose = svwlPoseNew(), root = new THREE.Group(); root.add(cast.build(), soft.mesh);
  const path = (P: [number, number][]) => (d: number): [number, number, number] => { let i = 0, q = Math.max(0, d); for (;;) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (q <= l || i + 2 >= P.length) return [a[0] + (b[0] - a[0]) * q / l, a[1] + (b[1] - a[1]) * q / l, Math.atan2(-(b[1] - a[1]), b[0] - a[0])]; q -= l; i++; } };
  const ways = walkers.map((w) => path(w.way));
  return { root, frame(t: number) {
    walkers.forEach((w, i) => { svwlWalk(pose, ways[i], w.d0 + w.pace * t, SVXP_BIG, floor); svwlShow(pose, W[i], cast, null); const h = 1.1 * SVXP_BIG, [cx, cz] = SVGR_CAST; soft.put(i, pose.hip.x + cx * h, pose.base + 0.03, pose.hip.z + cz * h, [cx * h, cz * h], [0.05, 0.27], 0.12, 0.45); });
    standers.forEach((w, i) => { svwlStand(pose, w.x, w.z, w.y, w.yaw, SVXP_BIG); const lift = 0.5 + 0.5 * Math.sin(t * 1.7 + i * 2); pose.nod = 0.12 * lift; pose.hands[1].y += 0.5 + 0.12 * lift; pose.hands[1].x += Math.cos(w.yaw) * 0.32; pose.hands[1].z -= Math.sin(w.yaw) * 0.32; svwlShow(pose, S[i].ids, S[i].own, null); });
  } };
}

// ---- The house ----
// In the house's own frame its front lies on the plane x = 0 and faces -x, from z = -9 to 9.
const SVXP_INK = { brick: 0x94604f, cut: 0xbd8a74, chalk: 0xe4dcc9, slate: 0x454b53, wood: 0x26362f, floor: 0x7c5f3e, paper: 0xb59a68, glass: 0x39414a, blind: 0xcabfa5, stone: 0xb4ae9f, soil: 0x5f5546, iron: 0x2b3034 };
const SVXP_THICK = 0.55, SVXP_SLOPE = [[-0.35, 11.4], [5.8, 15]];   // m: the wall, and the roof's front slope from its eave to its ridge as [x, y]
type SvxpPt = [number, number, number];
const svxpQuad = (b: Batch, p: SvxpPt, q: SvxpPt, r: SvxpPt, s: SvxpPt, ink: number, out: SvxpPt) => { b.tri(...p, ...q, ...r, ink, out); b.tri(...p, ...r, ...s, ink, out); };
// Every cut lies along a line of sight, so that from the eye point no cut face shows, whichever of two neighbours hangs nearer. `svxpAway` moves a point of the house away from the eye point, to `f` times its distance.
const SVXP_FROM: SvxpPt = [-40, 16, 0];   // the eye point in the house's own frame
const svxpAway = (p: SvxpPt, f: number): SvxpPt => [SVXP_FROM[0] + (p[0] - SVXP_FROM[0]) * f, SVXP_FROM[1] + (p[1] - SVXP_FROM[1]) * f, SVXP_FROM[2] + (p[2] - SVXP_FROM[2]) * f];
// Widens whatever of a wall's piece lies behind its face, from vertex `m` on, as the lines of sight do.
function svxpTaper(b: Batch, m: number) { const { pos } = b.view(); for (let o = m * 3; o < pos.length; o += 3) if (pos[o] > 0) { const f = (pos[o] - SVXP_FROM[0]) / -SVXP_FROM[0]; pos[o + 1] = SVXP_FROM[1] + (pos[o + 1] - SVXP_FROM[1]) * f; pos[o + 2] *= f; } }
// A piece of the front wall as a solid: brick on its face, its courses showing on the four sides where it was cut, and the wall's paper on its back.
function svxpWall(b: Batch, z0: number, z1: number, y0: number, y1: number, paper: number, room = true) {
  const I = SVXP_INK, T = SVXP_THICK, e = 0.025, h = y1 - y0, w = z1 - z0, z = (z0 + z1) / 2, n = Math.max(1, Math.round(h / 0.42));
  b.boxFaces(2, T / 2, (y0 + y1) / 2, z, T, h + 2 * e, w + 2 * e, I.brick); b.boxFaces(1, T / 2, (y0 + y1) / 2, z, T, h, w, paper); b.boxFaces(12, T / 2, (y0 + y1) / 2, z, T, h + 2 * e, w + 2 * e, I.cut);
  for (let i = 0; i < n; i++) b.boxFaces(48, T / 2, y0 + h * (i + 0.5) / n, z, T, h / n, w + 2 * e, shade(I.cut, i % 2 ? 0.86 : 1.06));
  // Behind it, the edge of the room's floor with its boards, and a skirting.
  if (room) { b.span(T, y0, z0 + 0.03, 3.1, y0 + 0.32, z1 - 0.03, I.floor); b.span(T, y0 + 0.32, z0 + 0.03, T + 0.06, y0 + 0.55, z1 - 0.03, I.chalk); }
}
function svxpWindow(b: Batch, z: number, w: number, y: number, h: number, blind: number, x = 0, open = false) {
  const I = SVXP_INK, a = z - w / 2, c = z + w / 2; b.span(x - 0.07, y - 0.1, a - 0.2, x + 0.02, y + h + 0.16, c + 0.2, I.chalk);
  b.span(x - 0.09, y, a, x - 0.02, y + h, c, open ? 0x23262a : I.glass); if (blind > 0) b.span(x - 0.1, y + h * (1 - blind), a + 0.04, x - 0.02, y + h, c - 0.04, I.blind);
  if (!open) { b.span(x - 0.13, y + h * 0.48, a, x - 0.02, y + h * 0.54, c, I.chalk); b.span(x - 0.12, y, z - 0.04, x - 0.02, y + h, z + 0.04, I.chalk); }
  b.span(x - 0.28, y - 0.24, a - 0.28, x, y - 0.06, c + 0.28, I.chalk); b.span(x - 0.24, y + h + 0.16, a - 0.28, x, y + h + 0.42, c + 0.28, I.chalk);
}
const svxpBelt = (b: Batch, z0: number, z1: number, y0: number, y1: number, out: number, ink = SVXP_INK.chalk) => b.span(-out, y0, z0, 0.02, y1, z1, ink);
// A part of the roof's slope, from u0 to u1 of the way up it, half a metre thick.
function svxpRoof(b: Batch, z0: number, z1: number, u0: number, u1: number) {
  const I = SVXP_INK, [[ax, ay], [bx, by]] = SVXP_SLOPE, l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, T = 0.5, e = 0.02, n = Math.round((u1 - u0) * l / 0.62);
  const at = (u: number, z: number, d: number): SvxpPt => svxpAway([ax + (bx - ax) * u, ay + (by - ay) * u, z], 1 + d * 0.05), q0 = z0 - e, q1 = z1 + e, v0 = u0 - 0.004, v1 = u1 + 0.004, up: SvxpPt = [nx, ny, 0];
  for (let i = 0; i < n; i++) { const p = svxpMix(v0, v1, i / n), q = svxpMix(v0, v1, (i + 1) / n); svxpQuad(b, at(p, q0, 0), at(p, q1, 0), at(q, q1, 0), at(q, q0, 0), shade(I.slate, i % 2 ? 0.9 : 1.1), up); }
  svxpQuad(b, at(v0, q0, T), at(v0, q1, T), at(v1, q1, T), at(v1, q0, T), 0x6a5a48, [-nx, -ny, 0]);
  for (const [z, k] of [[q0, -1], [q1, 1]]) { svxpQuad(b, at(v0, z, 0), at(v1, z, 0), at(v1, z, 0.12), at(v0, z, 0.12), shade(I.slate, 1.3), [0, 0, k]); svxpQuad(b, at(v0, z, 0.12), at(v1, z, 0.12), at(v1, z, T), at(v0, z, T), 0x8a7458, [0, 0, k]); }
  for (const [u, k] of [[v0, -1], [v1, 1]]) svxpQuad(b, at(u, q0, 0), at(u, q1, 0), at(u, q1, T), at(u, q0, T), 0x8a7458, [k * (bx - ax), k * (by - ay), 0]);
  if (u1 > 0.99) b.span(bx - 0.2, by - 0.1, z0, bx + 0.2, by + 0.14, z1, shade(I.slate, 1.45));
}
// The pieces: what each is, the depth it hangs at (as a multiple of its distance in the whole house, seen from the eye point), and how it is drawn. Those over the truck's lane hang near enough to the eye point to clear it.
// Side by side the depths go up and down in no order, so that the pieces do not all part from the middle.
interface SvxpPiece { name: string; k: number; draw(b: Batch): void }
const SVXP_COLS = [-7, -3.5, 0, 3.5, 7];
const SVXP_DEPTH: Record<string, number> = {
  low1: 1.0, low2: 0.58, low4: 0.62, low5: 0.84, door: 0.62, mid1: 1.1, top1: 0.76, mid3: 0.82, top3: 1.15, mid5: 1.12, top5: 1.22, bay2: 0.67, bay4: 0.68, roof1: 0.83, roof2: 0.88, roof3: 1.23, roof4: 1.03, roof5: 0.78, roof6: 0.98, roof7: 1.06, roof8: 0.88, roof9: 1.3, roof10: 1.08, stack1: 0.77, stack2: 1.2, pave1: 0.95, pave2: 0.97,
};
function svxpPieces(): SvxpPiece[] {
  const I = SVXP_INK, out: SvxpPiece[] = [], add = (name: string, draw: (b: Batch) => void) => out.push({ name, k: SVXP_DEPTH[name], draw });
  const low = (name: string, z0: number, z1: number, col: number, y1: number, paper: number) => add(name, (b) => {
    svxpWall(b, z0, z1, 0, y1, paper); svxpBelt(b, z0, z1, 0, 0.7, 0.1, I.stone); svxpWindow(b, SVXP_COLS[col], 1.45, 1.3, 2.05, 0.3);
    b.span(SVXP_THICK, 1.6, SVXP_COLS[col] - 0.4, SVXP_THICK + 0.08, 2.7, SVXP_COLS[col] + 0.6, 0x4a4038);   // (a picture on the back)
  });
  // The pavement before the house, in a slab on either side with a railing and the ground under it. Between them the road runs up to the door.
  const slab = (name: string, z0: number, z1: number) => add(name, (b) => {
    const top: SvxpPt[] = [[-5, 0, z0], [-5, 0, z1], [0.2, 0, z1], [0.2, 0, z0]], low = top.map((q) => svxpAway(q, 1.02)), out: SvxpPt[] = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]];
    for (let i = 0; i < 4; i++) svxpQuad(b, top[i], top[(i + 1) % 4], low[(i + 1) % 4], low[i], I.soil, out[i]); svxpQuad(b, low[0], low[1], low[2], low[3], shade(I.soil, 0.8), [0, -1, 0]);
    b.span(-5, 0, z0, -4.7, 0.18, z1, 0xc0baa9); for (let x = -4.7, i = 0; x < 0.1; x += 1.6, i++) for (let z = z0; z < z1 - 0.1; z += 1.5) b.span(x, 0, z, Math.min(0.2, x + 1.6), 0.17, Math.min(z1, z + 1.5), shade(0xb0ab9b, (i + Math.round(z / 1.5)) % 2 ? 1.04 : 0.95));
    const a = z0 + 0.3, c = z1 - 0.3; for (const y of [0.45, 1.05]) b.span(-3.15, y, a, -3.09, y + 0.07, c, I.iron); for (let i = 0; i < 13; i++) { const z = a + (c - a) * i / 12; b.span(-3.15, 0.17, z - 0.03, -3.09, 1.1, z + 0.03, I.iron); }
  });
  low("low1", -9, -5.3, 0, 3.75, I.paper); low("low2", -5.3, -1.9, 1, 3.75, 0xa06a62); low("low4", 1.9, 5.3, 3, 3.75, I.paper); low("low5", 5.3, 9, 4, 3.75, 0xa06a62);
  add("door", (b) => {
    svxpWall(b, -1.9, 1.9, 0, 3.75, I.paper); b.span(-0.12, 0.45, -0.75, 0.02, 3, 0.75, I.wood); for (const z of [-0.36, 0.36]) for (const [y, h] of [[0.75, 0.8], [1.8, 0.95]]) b.span(-0.16, y, z - 0.24, -0.1, y + h, z + 0.24, shade(I.wood, 1.5));
    b.span(-0.13, 3, -0.75, 0, 3.4, 0.75, 0xffe2a0); b.span(-0.19, 1.55, 0.5, -0.1, 1.7, 0.62, 0xb59a68);
    for (const z of [-1.25, 1.25]) { b.span(-0.75, 0.3, z - 0.2, -0.35, 3.35, z + 0.2, I.chalk); b.span(-0.1, 0.3, z - 0.2, 0.02, 3.35, z + 0.2, I.chalk); }
    b.span(-1, 3.35, -1.65, 0, 3.74, 1.65, I.chalk); b.span(-1.2, 0, -1.7, 0, 0.45, 1.7, I.stone); b.span(-1.6, 0, -1.5, -1.2, 0.24, 1.5, I.stone);
  });
  const mid = (name: string, z0: number, z1: number, col: number, y0: number, y1: number, paper: number, open = false) => add(name, (b) => {
    svxpWall(b, z0, z1, y0, y1, paper); const first = y0 < 5; if (first) svxpBelt(b, z0, z1, 3.75, 4.05, 0.16); else { svxpBelt(b, z0, z1, 10.85, 11.4, 0.5); svxpBelt(b, z0, z1, 10.55, 10.85, 0.2, shade(I.chalk, 0.88)); }
    svxpWindow(b, SVXP_COLS[col], 1.4, first ? 4.95 : 8.25, first ? 2.15 : 1.75, open ? 0 : (col * 7 + (first ? 1 : 3)) % 3 * 0.22, 0, open);
    if (open) { b.span(-0.5, 4.2, -0.95, 0, 5.05, 0.95, I.wood); for (let i = 0; i < 9; i++) b.ico(-0.3, 5.1, -0.8 + i * 0.2, 0.17, i % 3 ? 0x5d6a50 : 0xa06a62); }   // (a box of flowers, which hides that she stands in the wall)
    if (col === 0 || col === 4) for (let y = Math.max(y0, 4.1), i = 0; y < Math.min(y1, 10.5) - 0.3; y += 0.5, i++) { const w = i % 2 ? 0.75 : 0.5, z = col ? z1 - w : z0; b.span(-0.06, y, z, 0.02, y + 0.44, z + w, I.chalk); }
    b.span(1.2, y0 + 0.32, z0 + 0.6, 2.2, y0 + 0.85, z0 + 1.6, 0x5a2a28); b.span(2, y0 + 0.85, z0 + 0.6, 2.2, y0 + 1.5, z0 + 1.6, 0x5a2a28);   // (an armchair)
  });
  mid("mid1", -9, -5.3, 0, 3.75, 7.5, I.paper); mid("top1", -9, -5.3, 0, 7.5, 11.4, 0xa06a62); mid("mid3", -1.9, 1.9, 2, 3.75, 7.7, 0xa06a62, true); mid("top3", -1.9, 1.9, 2, 7.7, 11.4, I.paper);
  mid("mid5", 5.3, 9, 4, 3.75, 7.3, 0xa06a62); mid("top5", 5.3, 9, 4, 7.3, 11.4, I.paper);
  // The two bays, each through two storeys on a piece of wall of its own.
  const bay = (name: string, m: number, z0: number, z1: number) => add(name, (b) => {
    svxpWall(b, z0, z1, 3.75, 11.4, I.paper); b.span(SVXP_THICK, 7.5, z0 + 0.03, 3.1, 7.8, z1 - 0.03, I.floor); svxpBelt(b, z0, z1, 10.85, 11.4, 0.5); svxpBelt(b, z0, z1, 3.75, 4.05, 0.16);
    const P = [[0, -1.5], [-1.05, -0.8], [-1.05, 0.8], [0, 1.5]];
    for (let i = 0; i < 3; i++) {
      const [[ax, az], [cx, cz]] = [P[i], P[i + 1]], l = Math.hypot(cx - ax, cz - az), n: SvxpPt = [-(cz - az) / l, 0, (cx - ax) / l], at = (u: number, y: number, d: number): SvxpPt => [ax + (cx - ax) * u + n[0] * d, y, m + az + (cz - az) * u + n[2] * d];
      const lay = (u0: number, u1: number, y0: number, y1: number, d: number, ink: number) => svxpQuad(b, at(u0, y0, d), at(u1, y0, d), at(u1, y1, d), at(u0, y1, d), ink, n);
      lay(0, 1, 4.3, 10.6, 0, I.chalk); const g = i === 1 ? 0.1 : 0.16; for (const [y, h] of [[5, 2], [8.3, 1.75]]) { lay(g, 1 - g, y, y + h, 0.03, I.glass); lay(g, 1 - g, y + h * 0.72, y + h, 0.045, I.blind); lay(g, 1 - g, y + h * 0.45, y + h * 0.5, 0.05, I.chalk); if (i === 1) lay(0.47, 0.53, y, y + h, 0.05, I.chalk); }
      lay(0, 1, 7.35, 7.75, 0.05, shade(I.chalk, 0.88));
    }
    for (const [y, k] of [[4.3, -1], [10.6, 1]]) svxpQuad(b, [0, y, m - 1.5], [-1.05, y, m - 0.8], [-1.05, y, m + 0.8], [0, y, m + 1.5], k > 0 ? 0x7a8188 : shade(I.chalk, 0.75), [0, k, 0]);
  });
  bay("bay2", -3.5, -5.3, -1.9); bay("bay4", 3.5, 1.9, 5.3);
  // The roof, in eight slabs, two of which carry a dormer.
  const roof = (name: string, z0: number, z1: number, u0: number, u1: number, dormer?: number) => add(name, (b) => {
    svxpRoof(b, z0, z1, u0, u1); if (dormer === undefined) return;
    const m = dormer; b.span(0.75, 12, m - 0.85, 3.4, 13.75, m + 0.85, I.chalk); b.span(0.6, 13.75, m - 1.02, 3.6, 13.95, m + 1.02, 0x7a8188); svxpWindow(b, m, 1.05, 12.3, 1.25, 0.35, 0.75);
  });
  roof("roof1", -9, -5.6, 0, 0.62); roof("roof2", -5.6, -0.6, 0, 0.56, -3.5); roof("roof3", -0.6, 1.4, 0, 0.62); roof("roof4", 1.4, 6, 0, 0.56, 3.5); roof("roof5", 6, 9, 0, 0.62);
  roof("roof6", -9, -5.6, 0.62, 1); roof("roof7", -5.6, -0.6, 0.56, 1); roof("roof8", -0.6, 1.4, 0.62, 1); roof("roof9", 1.4, 6, 0.56, 1); roof("roof10", 6, 9, 0.62, 1);
  const stack = (name: string, z: number) => add(name, (b) => {
    const n = 8; for (let i = 0; i < n; i++) b.box(4.6, 13.7 + (i + 0.5) * 0.36, z, 1.9, 0.36, 0.95, shade(I.brick, i % 2 ? 0.86 : 0.95)); b.span(3.5, 16.6, z - 0.62, 5.7, 16.85, z + 0.62, I.chalk); b.span(3.6, 16.85, z - 0.5, 5.6, 17.1, z + 0.5, shade(I.brick, 1.1));
    for (const x of [3.95, 4.6, 5.25]) b.cyl(x, 17.4, z, 0.2, 0.62, 0xa9765c, 7);
  });
  stack("stack1", -8.4); stack("stack2", 8.4);
  slab("pave1", -9, -3); slab("pave2", 3, 9);
  return out;
}

// ---- How the pieces are drawn ----
// They are drawn at their true depths in the viewer's own solid material, but for the fog, which is never thicker on them than at `SVXP_HAZE` m. A far piece would otherwise be paler than its neighbour and give the house away.
const SVXP_HAZE = 44;
function svxpMaterial(ctx: ViewCtx): THREE.Material {
  const base = ctx.mats.solid, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh, r) => { base.onBeforeCompile(sh, r); sh.vertexShader = sh.vertexShader.replace("#include <fog_vertex>", `#ifdef USE_FOG\nvFogDepth = min(-mvPosition.z, ${SVXP_HAZE.toFixed(1)});\n#endif`); };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|svxp";
  return mat;
}

// ---- The film ----
// All times are in seconds. The truck's rear axle is at `x0` at the start and it goes at an even `v`. The whole house's front is on the line x = `near`, its middle on the truck's lane.
// The camera stands at the eye point until `part`, without turning or zooming, and has wholly taken up its move's path by `away`.
const SVXP_F = { x0: -16.76, v: 5.2, near: 20, part: 3.8, away: 6.2 }, SVXP_EYE = new THREE.Vector3(-20, 16, SVXP_LANE), SVXP_AIM = new THREE.Vector3(20, 2.6, SVXP_LANE), SVXP_FOV = 46;
const SVXP_BACK = 11, SVXP_HIGH = 13;   // m: the follow camera behind the truck's tail, and its height
type SvxpShot = { home: [number, number]; keys: [t: number, x: number, y: number, z: number, ax: number, ay: number, az: number, fov: number][] };
// The moves tried, by the name that move= gives. Each goes through its keys and is back on the follow camera over `home`.
const SVXP_MOVES: Record<string, SvxpShot> = {
  orbit: { home: [13.9, 16], keys: [[3.8, -20, 16, 0, 20, 3, 3, 46], [6, -15.1, 15.3, -6.2, 21.5, 2.9, 2, 43.4], [8.2, 4.9, 19.3, -16.4, 18.8, 5, 4.1, 47.4], [10.2, 27.4, 19.6, -15.2, 23.7, 4.2, 4.5, 48.3], [12, 43.3, 12.8, -9.8, 39.7, 4.4, 4, 51], [13.4, 48.8, 10, -3.7, 55.8, 4.1, 4.5, 52.6], [14.8, 51.7, 11.2, 0.6, 72.5, 1.6, 1.7, 52.8], [16.5, 61.6, 14.4, -1.1, 98.1, 2.8, 4.3, 44.7]] },
  through: { home: [13, 16], keys: [[3.8, -20, 16, 0, 20, 3, 3, 46], [6.2, -14, 15.5, -8.5, 20, 4, 3, 46], [8.4, -4, 13, -7, 26, 4, 2.5, 50], [10.4, 9, 10.5, -3.5, 38, 4, 2.5, 51], [12.4, 25, 10, -0.5, 54, 3, 2.5, 48], [14.4, 42, 12, 2, 70, 2.5, 2, 44], [16.5, 60, 12, 3, 90, 2, 2, 42]] },
  turn: { home: [13.4, 16], keys: [[3.8, -20, 16, 0, 20, 3, 3, 46], [6.2, -16, 15, -8, 20, 4, 3, 45], [8.6, -6, 14, -14, 22, 4, 3, 46], [10.6, 4, 13.5, -17, 28, 4, 3, 48], [12.4, 9, 13, -13, 40, 4, 3, 48], [14.4, 20, 13, -4, 60, 3, 2.5, 46], [16.5, 50, 13, 2, 88, 2, 2, 42]] },
};
// A smooth curve through the keys' values.
export function svxpKeys(keys: readonly (readonly number[])[], t: number): number[] {
  let i = 0; while (i + 2 < keys.length && t > keys[i + 1][0]) i++;
  const p = keys[i], q = keys[i + 1], h = q[0] - p[0], u = Math.max(0, Math.min(1, (t - p[0]) / h)), a = keys[Math.max(0, i - 1)], c = keys[Math.min(keys.length - 1, i + 2)];
  return p.slice(1).map((v, j) => { const w = q[j + 1], m0 = (w - a[j + 1]) / Math.max(1e-6, q[0] - a[0]) * h, m1 = (c[j + 1] - v) / Math.max(1e-6, c[0] - p[0]) * h; return (2 * u ** 3 - 3 * u * u + 1) * v + (u ** 3 - 2 * u * u + u) * m0 + (3 * u * u - 2 * u ** 3) * w + (u ** 3 - u * u) * m1; });
}
const svxpA = new THREE.Vector3();
const svxpSubject: Subject = {
  about: "the surreal town's house in pieces: move=orbit|through|turn (the camera's move), cam=still (from ex=,ey=,ez= to ax=,ay=,az2=), cam=eye (the eye point), whole=1 the house left whole, path=1 the truck's way",
  make(ctx, p): Built {
    const F = SVXP_F, E = SVXP_EYE, move = SVXP_MOVES[p.move ?? "orbit"]; if (!move) throw new Error(`svxpiece: no move "${p.move}"`);
    const X = truckExtents("box16"), rearAt = (t: number) => F.x0 + F.v * t, gap: [number, number] = [SVXP_LANE - 9, SVXP_LANE + 9], eye = new THREE.Vector3(), look = new THREE.Vector3(); let fov = SVXP_FOV;
    const film = (t: number) => {
      const x = rearAt(t), w = svxpEase(t, F.part, F.away), h = svxpEase(t, ...move.home), k = svxpKeys(move.keys, t);
      eye.copy(E).lerp(svxpA.set(k[0], k[1], k[2]), w).lerp(svxpA.set(x + X.rear - SVXP_BACK, SVXP_HIGH, SVXP_LANE), h); look.copy(SVXP_AIM).lerp(svxpA.set(k[3], k[4], k[5]), w).lerp(svxpA.set(x + 24, 2, SVXP_LANE * 0.5), h); fov = svxpMix(svxpMix(SVXP_FOV, k[6], w), 42, h);
    };
    const stage = svxpStage(ctx, { near: F.near, far: 165, gap, slope: [(gap[0] - E.z) / (F.near - E.x), (gap[1] - E.z) / (F.near - E.x)], square: [18, -46, 165, 46], on: [48, 160], clear: -20 }), root = new THREE.Group(), truck = svxpTruck(ctx); root.add(stage.root, truck.root);
    // Each piece is a mesh of its own, put in its place once, with a soft shadow on the ground.
    const skin = svxpMaterial(ctx), soft = new SvxpSoft(40), pieces = svxpPieces().map((q, i) => {
      const b = new Batch(); q.draw(b); if (!/roof|stack|pave/.test(q.name)) svxpTaper(b, 0); const B = b.boundsFrom(0)!, mesh = b.build(skin)!, k = p.whole === "1" ? 1 : q.k; mesh.name = q.name; root.add(mesh);
      mesh.scale.setScalar(k); const m = mesh.position.set(F.near, 0, SVXP_LANE).sub(E).multiplyScalar(k).add(E), a = new THREE.Vector3(B.x0, B.y0, B.z0).multiplyScalar(k).add(m), c = new THREE.Vector3(B.x1, B.y1, B.z1).multiplyScalar(k).add(m);
      const h = (c.y - a.y) / 2, y = (a.y + c.y) / 2, [cx, cz] = SVGR_CAST, high = Math.max(0, a.y); soft.put(i, (a.x + c.x) / 2 + cx * y, LOT_TOP + 0.05, (a.z + c.z) / 2 + cz * y, h < 0.8 * k ? [(c.x - a.x) / 2, 0] : [cx * h + (c.x - a.x) / 4, cz * h], [0, (c.z - a.z) / 2], 0.25 + 0.05 * high, 0.3 / (1 + 0.03 * high));
      return { ...q, mesh, a, c };
    }); root.add(soft.mesh);
    const on = (name: string) => ({ on: pieces.find((r) => r.name === name)!.mesh, mat: skin });
    const people = svxpPeople(ctx, [
      { look: 0, way: [[-60, 7.5], [2.4, 7.5], [2.4, 40]], d0: 32, pace: 1.25 }, { look: 1, way: [[-60, -7.7], [2.2, -7.7], [2.2, -40]], d0: 42, pace: 1.1 }, { look: 3, way: [[0, -7.6], [-60, -7.6]], d0: 4, pace: 1.2 }, { look: 4, way: [[16.8, 40], [16.8, 9.5]], d0: 8, pace: 1.1 },
      { look: 2, way: [[78, -7.7], [150, -7.7]], d0: 0, pace: 1.2 }, { look: 1, way: [[96, 7.6], [34, 7.6]], d0: 14, pace: 1.1 }, { look: 0, way: [[38, -34], [40, 40]], d0: 0, pace: 1.2 }, { look: 4, way: [[44, -44], [44, -12]], d0: 4, pace: 1.1 }, { look: 3, way: [[70, 7.8], [150, 7.8]], d0: 0, pace: 1.2 },
    ], [
      { look: 1, x: -0.14, y: 4.2, z: 0, yaw: Math.PI, ...on("mid3") }, { look: 0, x: -0.95, y: 0.45, z: 0.1, yaw: Math.PI, ...on("door") }, { look: 3, x: -4.1, y: 0.17, z: -5.6, yaw: 0.4, ...on("pave1") }, { look: 2, x: 2.2, y: 4.1, z: -6.2, yaw: -1.2, ...on("mid1") }, { look: 4, x: 2.2, y: 7.7, z: 7.4, yaw: 1.2, ...on("top5") },
    ]); root.add(people.root);
    // Lamps and trees among the pieces, to be seen beside them as the camera goes round. From the eye point the house hides them.
    for (const [x, z] of [[27, -6.75], [27, 6.75], [38, -6.75], [38, 6.75]]) svgrLamp(stage.plant, stage.sh, x, z); for (const [x, z] of [[42, -11], [42, 13]]) svgrTree(stage.plant, stage.sh, x, z, 7, 0.66, 0.35);
    if (p.path === "1") for (let x = -20; x < 60; x += 3) for (const z of [-1.2, 1.2]) stage.plant.span(x, 0.02, SVXP_LANE + z - 0.12, x + 1.8, 0.06, SVXP_LANE + z + 0.12, 0xd8452c);
    stage.done();
    const worst = { truck: 99, cam: 99 }, peak = [0, 0], ray = new THREE.Vector3(); let now = 0, said = false;
    // How much of the truck the pieces hide from the camera (0 to 1), over points on its box and cab, for the log.
    const caster = new THREE.Raycaster(), hidden = (t: number) => {
      let n = 0, of = 0; root.updateMatrixWorld(); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) for (const z of [-1.1, 1.1]) {
        ray.set(rearAt(t) + svxpMix(X.rear, X.front, i / 8), 0.3 + j * 1.05, SVXP_LANE + z).sub(eye); caster.far = ray.length() * 0.98; caster.set(eye, ray.normalize()); of++; if (caster.intersectObjects(pieces.map((q) => q.mesh), false).length) n++;
      }
      return n / of;
    };
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t) {
        now = t; film(t); truck.set(rearAt(t), F.v, t);
        // How near each piece comes to the truck's box and to the camera (m), and how much of the truck they hide once the camera has left the eye point, for the log.
        const x = rearAt(t), far = (a: THREE.Vector3, c: THREE.Vector3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => Math.hypot(Math.max(0, a.x - x1, x0 - c.x), Math.max(0, a.y - y1, y0 - c.y), Math.max(0, a.z - z1, z0 - c.z));
        for (const { a, c } of pieces) { worst.truck = Math.min(worst.truck, far(a, c, x + X.rear, x + X.front, 0, 3.7, SVXP_LANE - 1.3, SVXP_LANE + 1.3)); worst.cam = Math.min(worst.cam, far(a, c, eye.x, eye.x, eye.y, eye.y, eye.z, eye.z)); }
        if (Math.round(t * 60) % 6 === 0) { const n = hidden(t); if (n > 0.25) ctx.sys.log(`svxpiece: ${t.toFixed(2)} s, the pieces hide ${(n * 100).toFixed(0)}% of the truck`); }
        people.frame(t); svgrLight(ctx, 0, ctx.scene); const i = ctx.renderer.info.render; peak[0] = Math.max(peak[0], i.triangles); peak[1] = Math.max(peak[1], i.calls);
        if (t > 12 && !said) { said = true; ctx.sys.log(`svxpiece: ${pieces.length} pieces; peak ${peak[0]} triangles and ${peak[1]} draws; nearest to the truck ${worst.truck.toFixed(2)} m, to the camera ${worst.cam.toFixed(2)} m`); }
      },
      camera(cam, shot) {
        const q = shot.params; cam.up.set(0, 1, 0);
        if (q.cam === "still") { cam.position.set(num(q, "ex", 0), num(q, "ey", 20), num(q, "ez", -40)); cam.lookAt(num(q, "ax", 20), num(q, "ay", 5), num(q, "az2", 0)); if (q.fov === undefined) cam.fov = 50; return true; }
        if (q.cam === "eye") { cam.position.copy(E); cam.lookAt(SVXP_AIM); cam.fov = SVXP_FOV; return true; }
        film(now); cam.position.copy(eye); cam.lookAt(look); if (q.fov === undefined) cam.fov = fov; return true;
      },
    };
  },
};
export const SUBJECTS_SVXPIECE: Record<string, Subject> = { svxpiece: svxpSubject };
