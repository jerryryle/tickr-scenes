// The arch that is big enough from here, with the truck left small (tools/view.ts): the opening is svyarch.ts's take `bend`, and the truck then drives out of the little gate knee-high into a busy street of ordinary size,
// between the people and under the traffic, and on through a little arch in the foot of a house, behind which lies a street of its own size.
//   make view VIDEO=1 VIEW='svyfeet secs=39'
//
// The traffic and the people who cross its way are timed by its clock (svyfHere), and tools/svyfcheck.ts measures how near each comes to it. It goes between nobody's feet: the widest step leaves 0.31 m between the legs at its height, and it is 0.47 m wide.
// The exchange: at SVYF_TS the truck becomes SVYF_S times as large and as far from the eye, which leaves its picture as it was. The ground behind the gate falls away in one plane, and the eye is on that plane at
// SVYF_TS, so the small truck's wheels stand on the same ground as the large one's did. From there on it is a small truck that drives on the real ground at SVYF_S times the speed, and nothing changes its size again.
//   swap=0 leaves the truck large and swap=1 has it small from the start, for a comparison at SVYF_TS (t=8.6).
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import type { SvykKey, SvykWay } from "./svykit.ts";
import type { SvpeLook, SvpePart, SvpePose } from "./svpeople.ts";
import { shade } from "../../src/colour.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2 } from "../../src/rng.ts";
import { STYLES } from "../../src/styles.ts";
import { HORSE_PARTS } from "../../src/horse.ts";
import { vicRigs } from "../../src/city-victorian/victorian-vehicles.ts";
import { num } from "./subject.ts";
import { SVGR_CAST, SVGR_SHADE, SVGR_SKY, SvgrShade, svgrBench, svgrLamp, svgrLetterBox, svgrLight, svgrMaterials, svgrSkyDome, svgrTree } from "./svground.ts";
import { svpeDraw, svpeHand, svpeMan, svpePose, svpeRoute, svpeShade, svpeShape, svpeShapes, svpeTaper, svpeWalk, svpeWoman } from "./svpeople.ts";
import { svyaGate } from "./svyarch.ts";
import { SVYK_BACK, SVYK_LIST, svykCast, svykClamp, svykCount, svykEase, svykGround, svykHull, svykMix, svykRow, svykThrough, svykTruck, svykWay } from "./svykit.ts";

export const SVYF_S = 0.17, SVYF_V = 10, SVYF_TS = 8.6;                 // the scale of the little street and the little truck; m/s, the truck at full size; s, the exchange
export const SVYF_EX = -4.2, SVYF_REAR = 2.13, SVYF_LANE = 2.7;         // m, at the exchange: the eye's x, the small truck's rear axle's x, and how far the large one is right of the road's middle
const SVYF_M = 0.13, SVYF_LIP = 1.1, SVYF_FLAT = 37, SVYF_LOW = 47, SVYF_UP = 80, SVYF_END = 94;   // the hollow: its slope, and the x where it starts to fall, to level out, is level, is up again, and where the next street is
export const SVYF_BX = 40, SVYF_BR = 11, SVYF_ROAD = 5, SVYF_WALK = 8.2, SVYF_FRONT = 8.6, SVYF_WEST = -150;    // m: the bend's start and radius, half the road, the pavement's edge, the houses' fronts, and how far the road goes back
export const SVYF_AX = -53, SVYF_TURN = 4.4, SVYF_DEEP = 1.3;          // m: the x of the arch in the house's foot, the radius of the turn towards it, and the depth of the passage
const SVYF_EYE_Y = SVYF_M * (SVYF_LIP - SVYF_EX), SVYF_EYE_Z = SVYF_S * SVYF_LANE / (1 - SVYF_S);
export const SVYF_STREET = -SVYF_FRONT - SVYF_DEEP;                     // the z where the street of the truck's own size begins

export const svyfFloor = (x: number): number => {
  const fall = (u: number) => u <= SVYF_LIP ? 0 : u <= SVYF_FLAT ? -SVYF_M * (u - SVYF_LIP) : -SVYF_M * (SVYF_FLAT - SVYF_LIP) - SVYF_M * ((u - SVYF_FLAT) - (u - SVYF_FLAT) ** 2 / (2 * (SVYF_LOW - SVYF_FLAT)));
  if (x <= SVYF_LOW) return fall(x); const u = Math.min(1, (x - SVYF_LOW) / (SVYF_UP - SVYF_LOW)); return fall(SVYF_LOW) * (1 - u * u * (3 - 2 * u));
};
const svyfSink = (o: THREE.Object3D) => o.traverse((m) => { if (!(m instanceof THREE.Mesh) || m instanceof THREE.BatchedMesh) return; const p = m.geometry.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + svyfFloor(p.getX(i))); });

// ---- The bend and the full-size street ----
// The place `s` metres along the road's middle and `o` metres to its right: out at z = 22, round the bottom of the hollow, and home at z = 0.
const SVYF_ARC = Math.PI * SVYF_BR, SVYF_LEG = SVYF_BX - SVYF_WEST;
export function svyfRoad(s: number, o: number): [x: number, z: number] {
  if (s <= SVYF_LEG) return [SVYF_WEST + s, SVYF_BR * 2 + o]; const q = s - SVYF_LEG; if (q >= SVYF_ARC) return [SVYF_BX - (q - SVYF_ARC), -o];
  const a = q / SVYF_BR; return [SVYF_BX + Math.sin(a) * (SVYF_BR + o), SVYF_BR + Math.cos(a) * (SVYF_BR + o)];
}
const SVYF_CUTS = (() => { const S: number[] = [], home = 2 * SVYF_LEG + SVYF_ARC; for (let x = SVYF_WEST; x < -4; x += 20) S.push(x - SVYF_WEST); S.push(-SVYF_WEST, SVYF_LIP - SVYF_WEST); for (let x = 3; x < SVYF_BX; x += 2) S.push(x - SVYF_WEST); const legs = [...S]; for (let i = 0; i <= 26; i++) S.push(SVYF_LEG + SVYF_ARC * i / 26); for (const s of legs) S.push(home - s); return S.sort((a, b) => a - b); })();
function svyfGeo(pos: number[], nrm: number[], uv?: number[], ink?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); if (ink) g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3)); return g;
}
function svyfStrip(o0: number, o1: number, y: number, size: number, dark = 1): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [];
  for (let i = 0; i + 1 < SVYF_CUTS.length; i++) { const s = SVYF_CUTS[i], e = SVYF_CUTS[i + 1], P = [[s, o0], [e, o0], [e, o1], [s, o1]]; for (const k of [0, 2, 1, 0, 3, 2]) { const [q, o] = P[k], [x, z] = svyfRoad(q, o); pos.push(x, y, z); nrm.push(0, 1, 0); uv.push(o / size, q / size); ink.push(dark, dark, dark); } }
  return svyfGeo(pos, nrm, uv, ink);
}
interface SvyfTown { root: THREE.Group; town: THREE.Group; back: THREE.Object3D; setts: THREE.Material; flags: THREE.Material }
export function svyfTown(ctx: ViewCtx): SvyfTown {
  const root = new THREE.Group(), town = new THREE.Group(), back = new THREE.Group(), G = CURB_H, A = SVYF_WEST, E = SVYF_END, Z = SVYF_BR * 2, R = SVYF_ROAD, W = SVYF_WALK, F = SVYF_FRONT, b = new Batch();
  const X: number[] = [A, -110, -70, -30, 0, SVYF_LIP]; for (let x = 3; x <= SVYF_UP; x += 2) X.push(x); X.push(E);
  const floors: number[][] = []; for (let i = 0; i + 1 < X.length; i++) { const p = X[i], q = X[i + 1]; if (q > SVYF_BX) floors.push([p, -120, q, 140, G]); else for (const [u, v, y] of [[-120, -R, G], [-R, R, 0], [R, Z - R, G], [Z - R, Z + R, 0], [Z + R, 140, G]]) floors.push([p, u, q, v, y]); }
  const sh = new SvgrShade(floors), pave = new THREE.Group(); svykGround(pave, [[0, 0, 1, 1, 0]], [[0, 0, 1, 1, 0]]); const [setts, flags] = pave.children.map((m) => (m as THREE.Mesh).material as THREE.Material), lay = (g: THREE.BufferGeometry, m: THREE.Material) => town.add(new THREE.Mesh(g, m));
  const plain = (color: number) => new THREE.MeshLambertMaterial({ color }), grass = plain(0x6a7558), kerb = plain(0xc0baa9), GR = G - 0.01;
  lay(svyfStrip(-R + 0.4, R - 0.4, 0, 6), setts);
  for (const k of [-1, 1]) { const strip = (u: number, v: number, y: number, size: number, q = 1) => svyfStrip(Math.min(k * u, k * v), Math.max(k * u, k * v), y, size, q); lay(strip(R - 0.4, R, 0, 6, 0.72), setts); lay(strip(R + 0.28, k > 0 ? F : W, G, 5.4), flags); lay(strip(R, R + 0.3, G + 0.005, 1), kerb); }
  lay(svyfStrip(-SVYF_BR, -W, GR, 1), grass); for (const [u, v] of [[F, 18], [18, 30], [30, 48], [48, 72], [72, 110]]) lay(svyfStrip(u, v, GR, 1), grass);
  { const pos: number[] = [], nrm: number[] = []; for (const k of [-1, 1]) for (let i = 0; i + 1 < SVYF_CUTS.length; i++) { const [x0, z0] = svyfRoad(SVYF_CUTS[i], k * R), [x1, z1] = svyfRoad(SVYF_CUTS[i + 1], k * R), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1; for (const [x, y, z] of [[x0, 0, z0], [x1, 0, z1], [x1, G, z1], [x0, 0, z0], [x1, G, z1], [x0, G, z0]]) { pos.push(x, y, z); nrm.push(k * dz / l, 0, -k * dx / l); } } lay(svyfGeo(pos, nrm), new THREE.MeshLambertMaterial({ color: 0xa9a393, side: THREE.DoubleSide })); }
  const near = new Batch(), sides = new Batch(), behind = new Batch(), turned = (n: number) => [...SVYK_LIST.slice(n), ...SVYK_LIST.slice(0, n)];
  svykRow(near, turned(4), 0, -F, SVYF_HX1, -F, "+z", { ends: ["gap", "party"] }); svykRow(near, turned(5), SVYF_HX0, -F, A, -F, "+z"); svykRow(near, turned(7), 0, Z + F, A, Z + F, "-z"); svykRow(near, SVYK_BACK, -11, Z + 34, A, Z + 34, "-z", { d: 9, done: ["far"] });
  svykRow(behind, SVYK_BACK, -11, -34, A, -34, "+z", { d: 9, done: ["far"] }); svykRow(behind, turned(3), 0, -21, 0, -90, "+x");
  svykRow(near, turned(5), 0, Z + 21, 0, Z + 90, "+x"); svykRow(sides, turned(1), E, -100, E, 120, "-x"); svykRow(near, SVYK_LIST, A + 6, -50, A + 6, 70, "+x");
  svykCast(sh, [[A, 0, Z + F], [A, 8, Z + F], [0, 8, Z + F], [0, 0, Z + F]]);
  const put = (s: number, o: number, tree: boolean) => { const [x, z] = svyfRoad(s, o); tree ? svgrTree(b, sh, x, z, 6.4, 0.62, 0.35) : svgrLamp(b, sh, x, z); };
  for (let i = 0; i < 42; i++) { const s = 6 + i * 10.6, home = s > SVYF_LEG + SVYF_ARC, x = svyfRoad(s, 0)[0]; if (home && (x > -14 && x < 12 || Math.abs(x - SVYF_AX) < 3) || s >= 2 * SVYF_LEG + SVYF_ARC - 4) continue; put(s, W - 1.1, i % 2 === 0); }
  for (let x = -140; x < -12; x += 13) svgrTree(b, sh, x, SVYF_BR, 6.8, 0.62, 0.35);
  for (const [x, z] of [[-3.6, -5.7], [-17, 5.7], [-28, 5.7], [-39, 5.7], [-50.6, 5.7]]) svgrLamp(b, sh, x, z); svgrLetterBox(b, sh, -9.7, -5.8); svgrBench(b, sh, -13, 7.4); svgrBench(b, sh, -19, 7.4);
  for (let i = 0; i < 26; i++) { const x = 6 + hash2(i, 1) * 80, z = i % 2 ? Z + 18 + hash2(i, 2) * 50 : -16 - hash2(i, 2) * 50; svgrTree(b, sh, x, z, 6.5 + 2 * hash2(i, 3), 0.66, 0.35); } for (const z of [-4, 6, 17, 29]) svgrTree(b, sh, 72 + (z & 3) * 2, z, 7.4, 0.66, 0.35);
  const end = W - 0.2; svykCast(sh, [[0, 0, -end], [0.5, 1.35, -end], [1, 0, -end], [0, 0, end], [0.5, 1.35, end], [1, 0, end]]);
  town.add(b.build(ctx.mats.solid, 0)!, ...sh.build(SVGR_SHADE)); for (const q of [near, sides]) town.add(q.build(ctx.mats.facade())!); svyfSink(town); back.add(behind.build(ctx.mats.facade())!); town.add(back); root.add(town); return { root, town, back, setts, flags };
}
// The gatehouse and the terrace on each side of it, across the road.
export function svyfLittle(ctx: ViewCtx): THREE.Group {
  const root = new THREE.Group(), gate = new Batch(), row = new Batch(), far = (SVYF_WALK - 0.2) / SVYF_S; svyaGate(gate);
  for (const k of [-1, 1]) svykRow(row, k > 0 ? SVYK_LIST : [...SVYK_LIST].reverse(), 0, k * 6.5, 0, k * far, "-x", { d: 6.4, ends: ["party", "gap"] });
  for (const [b, m] of [[gate, ctx.mats.solid], [row, ctx.mats.facade()]] as const) { const e = b.build(m)!; e.geometry.scale(SVYF_S, SVYF_S, SVYF_S); e.frustumCulled = false; root.add(e); } return root;
}

// ---- The house with an arch in its foot ----
// An ordinary house between SVYF_HX0 and SVYF_HX1, as deep as the passage, with a front door of ordinary size beside the arch and a dropped kerb before it.
const SVYF_HX0 = SVYF_AX - 4.9, SVYF_HX1 = SVYF_AX + 1.5;
export function svyfHouse(ctx: ViewCtx, setts: THREE.Material): THREE.Group {
  const root = new THREE.Group(), b = new Batch(), G = CURB_H, x0 = SVYF_HX0, x1 = SVYF_HX1, f = -SVYF_FRONT, r = SVYF_STREET, wall = 0x8f5444, white = 0xe0d9c8, stone = 0xcdc5b2, c = SVYF_AX, H = 3 * SVYF_S, S = 3.5 * SVYF_S, top = 8.6;
  b.span(x0, G, r, c - H, top, f, wall); b.span(c + H, G, r, x1, top, f, wall);
  const n = 20; for (let i = 0; i < n; i++) { const a = -H + 2 * H * i / n, e = -H + 2 * H * (i + 1) / n, q = i === n / 2 - 1 || i === n / 2 ? 0 : Math.min(Math.abs(a), Math.abs(e)); b.span(c + a, G + S + Math.sqrt(Math.max(0, H * H - q * q)), r, c + e, top, f, wall); }
  // (The arch's under side is one smooth curve a little inside the strips.)
  for (let i = 0; i < 24; i++) { const p = (k: number): [number, number] => { const a = Math.PI * k / 24; return [c + Math.cos(a) * (H - 0.012), G + S - 0.01 + Math.sin(a) * (H - 0.012)]; }, [xa, ya] = p(i), [xb, yb] = p(i + 1), N: [number, number, number] = [c - (xa + xb) / 2, G + S - (ya + yb) / 2, 0]; b.tri(xa, ya, r, xb, yb, r, xb, yb, f, wall, N); b.tri(xa, ya, r, xb, yb, f, xa, ya, f, wall, N); }
  const box = (u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, ink: number) => b.span(u0, G + y0, f + o0, u1, G + y1, f + o1, ink);
  const win = (u: number, y: number, w: number, h: number) => { box(u - w / 2 - 0.12, u + w / 2 + 0.12, y - 0.05, y + h + 0.16, 0, 0.05, white); box(u - w / 2, u + w / 2, y, y + h, 0.05, 0.08, 0x39434a); box(u - 0.03, u + 0.03, y, y + h, 0.08, 0.12, white); box(u - w / 2, u + w / 2, y + h / 2 - 0.03, y + h / 2 + 0.03, 0.08, 0.12, white); box(u - w / 2 - 0.2, u + w / 2 + 0.2, y - 0.16, y - 0.02, 0, 0.16, white); };
  const door = c - 2.7; box(door - 0.72, door + 0.72, 0, 2.95, 0, 0.12, white); box(door - 0.5, door + 0.5, 0, 2.3, 0.12, 0.17, 0x2c4a3c); box(door - 0.5, door + 0.5, 2.36, 2.78, 0.12, 0.17, 0x39434a); box(door + 0.32, door + 0.4, 1.02, 1.1, 0.17, 0.24, 0xc8a84a); for (const [y0, y1] of [[0.2, 0.95], [1.2, 2.1]]) for (const k of [-0.23, 0.23]) box(door + k - 0.16, door + k + 0.16, y0, y1, 0.17, 0.19, 0x385c4b); box(door - 0.85, door + 0.85, 2.95, 3.1, 0, 0.35, white);
  win(c, 1.75, 1.05, 1.35); for (const u of [c - 3.8, c - 1.7, c + 0.4]) { win(u, 4.1, 1.05, 1.75); win(u, 6.6, 1, 1.35); } win(c - 4.35, 1.05, 0.5, 1.8); box(x0, x1, 3.45, 3.7, 0, 0.1, white); box(x0, x1, 0, 0, 0, 0.05, white);
  for (const [u0, u1] of [[x0, door - 0.72], [door + 0.72, c - H - 0.15], [c + H + 0.15, x1]]) box(u0, u1, 0, 0.45, 0, 0.05, shade(wall, 0.72));
  for (let i = 0; i < 11; i++) { const a = Math.PI * (i + 0.5) / 11, R = H + 0.07; b.boxR(c + Math.cos(a) * R, G + S + Math.sin(a) * R, f + 0.02, 0.17, R * Math.PI / 11 * 1.05, 0.1, i === 5 ? 0xf0e9da : i % 2 ? stone : white, 0, 0, a); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const u = c + k * (H + 0.07), e = i % 2 ? 0.07 : 0.1; box(u - 0.07 - (k < 0 ? e - 0.07 : 0), u + 0.07 + (k > 0 ? e - 0.07 : 0), S * i / 4, S * (i + 1) / 4 - 0.01, -0.02, 0.07, i % 2 ? stone : white); }
  box(x0, x1, top - G, top - G + 0.3, -SVYF_DEEP, 0.35, white); b.span(x0, top + 0.3, r, x1, top + 1, f, shade(wall, 0.9)); for (const u of [x0 + 0.6, x1 - 0.6]) b.box(u, top + 1.6, r + 0.5, 0.9, 1.4, 0.7, wall);
  root.add(b.build(ctx.mats.solid)!);
  // The way in: a ramp up to the kerb, and a strip of setts over the pavement and through the passage.
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [], w = 0.62, Q = [-SVYF_RAMP0, -SVYF_ROAD, -SVYF_ROAD - 0.3, -SVYF_FRONT, SVYF_STREET - 0.02];
  for (let i = 0; i + 1 < Q.length; i++) for (const [x, z] of [[c - w, Q[i]], [c + w, Q[i]], [c + w, Q[i + 1]], [c - w, Q[i]], [c + w, Q[i + 1]], [c - w, Q[i + 1]]]) { pos.push(x, svyfWayY(x, z) + 0.008, z); nrm.push(0, 1, 0); uv.push(x / 2.4, z / 2.4); ink.push(1.15, 1.15, 1.15); }
  for (const k of [-1, 1]) for (const [y, z] of [[0, -SVYF_RAMP0], [G, -SVYF_ROAD], [0, -SVYF_ROAD]]) { pos.push(c + k * w, y, z); nrm.push(k, 0, 0); uv.push(z / 2.4, y / 2.4); ink.push(0.8, 0.8, 0.8); }
  const m = (setts as THREE.MeshLambertMaterial).clone(); m.onBeforeCompile = setts.onBeforeCompile; m.customProgramCacheKey = setts.customProgramCacheKey; m.side = THREE.DoubleSide; root.add(new THREE.Mesh(svyfGeo(pos, nrm, uv, ink), m)); return root;
}
const SVYF_RAMP0 = 3.9;   // the ramp's foot, m from the road's middle
// The ground that the small truck drives on.
const svyfWayY = (x: number, z: number) => z < -SVYF_RAMP0 ? CURB_H * svykClamp((-z - SVYF_RAMP0) / (SVYF_ROAD - SVYF_RAMP0)) : svyfFloor(x);

// ---- The street of the truck's own size ----
// Built in its own metres, along -z from 0, and then made SVYF_S times as large.
function svyfOwn(ctx: ViewCtx): { root: THREE.Group; frame(t: number): void } {
  const root = new THREE.Group(), L = -132, G = CURB_H, F = SVYF_FRONT, b = new Batch(), near = new Batch(), turned = (n: number) => [...SVYK_LIST.slice(n), ...SVYK_LIST.slice(0, n)];
  svykGround(root, [[-4.6, L, 4.6, 0, 0, 1], [-5, L, -4.6, 0, 0, 1, 0.72], [4.6, L, 5, 0, 0, 1, 0.72]], [[-F, L, -5.28, 0, G, 1], [5.28, L, F, 0, G, 1]]);
  for (const k of [-1, 1]) { b.span(Math.min(k * 5, k * 5.3), 0, L, Math.max(k * 5, k * 5.3), G + 0.005, 0, 0xc0baa9); b.span(Math.min(k * F, k * 90), -0.3, L - 40, Math.max(k * F, k * 90), G - 0.03, 0, 0x6f695c); svykRow(near, turned(k > 0 ? 2 : 8), k * F, 0, k * F, L, k > 0 ? "-x" : "+x", { d: 6, ends: ["party", "gap"] }); }
  b.span(-F, -0.3, L - 40, F, 0, L, 0x6b6b69); svykRow(near, turned(6), -50, L - 14, 50, L - 14, "+z");
  const sh = new SvgrShade([[-90, L - 40, -5, 0, G], [-5, L - 40, 5, 0, 0], [5, L - 40, 90, 0, G]]); svykCast(sh, [[-F, 0, 0], [-F, 6, 0], [-F, 6, L], [-F, 0, L]]);
  for (let i = 0; i < 11; i++) for (const k of [-1, 1]) { const z = -9 - i * 12 - (k > 0 ? 6 : 0); i % 2 ? svgrTree(b, sh, k * 6.6, z, 6.2, 0.6, 0.35) : svgrLamp(b, sh, k * 6.4, z); }
  root.add(b.build(ctx.mats.solid)!, near.build(ctx.mats.facade())!, ...sh.build(SVGR_SHADE));
  const men: SvyfOne[] = [0, 1, 2, 3, 4, 5, 6].map((i) => { const k = i % 2 ? 1 : -1, d = i % 3 ? 1 : -1, z = -14 - i * 11; return { look: SVYF_LOOKS[i % SVYF_LOOKS.length], way: [[k * 7.3, z], [k * 7.3, z + d * 300]], go: (t) => 1.25 * (t - svyfWhen(SVYF_DOOR)) + 4, base: () => G }; }), folk = svyfFolk(ctx, men); root.add(folk.mesh, folk.shade);
  const cab = svyfRig(ctx, "growler", 2, 1), bus = svyfRig(ctx, "omnibus", 1, 1); root.add(cab.mesh, bus.mesh);
  root.scale.setScalar(SVYF_S); root.position.set(SVYF_AX, G, SVYF_STREET);
  return { root, frame(t) { folk.frame(t); const u = t - svyfWhen(SVYF_DOOR); cab.pose(-2.7, -84 + 4 * u, -Math.PI / 2, 4 * t, 4, t); bus.pose(2.7, -92 - 3.6 * u, Math.PI / 2, 3.6 * t, 3.6, t); } };
}

// ---- The small truck's way ----
// Its rear axle's way: out of the gate, down the road from knot to knot [x, z], which are the middles of its gentle swings, then round to the right and through the arch into its own street.
const SVYF_KNOTS = [[-3, 0], [-14.2, 3.1], [-16, 3.1], [-22.6, 2.1], [-33.4, 2.1], [-41.5, 0.4], [SVYF_AX + SVYF_TURN, 1.1]];
const svyfLane = (x: number) => { let i = 0; while (i + 2 < SVYF_KNOTS.length && x < SVYF_KNOTS[i + 1][0]) i++; const [a, u] = SVYF_KNOTS[i], [b, v] = SVYF_KNOTS[i + 1], q = svykClamp((x - a) / (b - a)); return u + (v - u) * (0.5 - 0.5 * Math.cos(Math.PI * q)); };
export const SVYF_WAY = (() => {
  const P: [number, number][] = [], r = SVYF_TURN, X = SVYF_AX; for (let x = 12; x > X + r + 0.1; x -= 0.5) P.push([x, svyfLane(x)]); const z0 = 1.1;
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; P.push([X + r - Math.sin(a) * r, z0 - r + Math.cos(a) * r]); } for (let z = z0 - r - 0.4; z > -34; z -= 0.5) P.push([X + 2.2 * SVYF_S * svykEase((SVYF_STREET - 0.8 - z) / 4), z]); return svykWay(P);
})();
export const svyfOn = (way: SvykWay, x: number, z: number) => { const d = way.near(x, z); return d + way.at(d)[0] - x; };   // (exactly how far along a way that runs in -x there it is)
export const SVYF_D0 = svyfOn(SVYF_WAY, SVYF_REAR, 0), svyfS = (x: number) => SVYF_WAY.near(x, svyfLane(x)), SVYF_BEND = svyfS(SVYF_AX + SVYF_TURN), SVYF_DOOR = SVYF_WAY.near(SVYF_AX, -SVYF_FRONT);   // (`svyfS`: how far along it is at x in the road; SVYF_BEND and SVYF_DOOR: the same for the turn and for the house's front)
// Its speed (m/s): as at the exchange, faster once it is in the street, and a little slower for the turn.
const SVYF_FAST = 2.7, SVYF_SLOW = 2.15, svyfSpeed = (t: number, d: number) => svykMix(svykMix(SVYF_V * SVYF_S, SVYF_FAST, svykEase((t - 10) / 3.6)), SVYF_SLOW, svykEase((d - SVYF_BEND + 7) / 7));
const SVYF_GONE = (() => { const D = [SVYF_D0], h = 1 / 120; for (let i = 0; i < 45 * 120; i++) D.push(D[i] + svyfSpeed(SVYF_TS + i * h, D[i]) * h); return D; })();
export const svyfAt = (t: number) => { if (t <= SVYF_TS) return SVYF_D0 + SVYF_V * SVYF_S * (t - SVYF_TS); const u = Math.min(SVYF_GONE.length - 1.001, (t - SVYF_TS) * 120), i = Math.floor(u); return svykMix(SVYF_GONE[i], SVYF_GONE[i + 1], u - i); };
export const svyfWhen = (d: number) => { let a = 0, b = SVYF_GONE.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (SVYF_GONE[m] <= d) a = m; else b = m; } return SVYF_TS + (a + (d - SVYF_GONE[a]) / (SVYF_GONE[b] - SVYF_GONE[a])) / 120; };
const SVYF_NOSE = 5.24 * SVYF_S, SVYF_TAIL = 1.8 * SVYF_S;   // m: from the small truck's rear axle to its front and to its back

// ---- Vehicles ----
// One of the Victorian city's vehicles, all its parts in one draw, SVYF_BIG times as large as life like the people. `spread` sets the two horses of a pair that much farther from each other.
function svyfRig(ctx: ViewCtx, id: string, tint: number, scale = SVYF_BIG, spread = 0) {
  const rig = vicRigs().find((r) => r.id === id)!, geo = rig.parts.map((f) => svpeShape(f, ctx.mats.solid)), col = geo[0].getAttribute("color"), ink = new THREE.Color(rig.colors[tint % rig.colors.length]); for (let v = 0; v < col.count; v++) if (col.getX(v) > 0.99 && col.getY(v) > 0.99 && col.getZ(v) > 0.99) col.setXYZ(v, ink.r, ink.g, ink.b);
  if (spread) for (const g of geo.slice(-HORSE_PARTS)) { const p = g.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + spread * svykClamp(p.getZ(i) / 0.05, -1, 1)); }
  const mesh = new THREE.BatchedMesh(geo.length, geo.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, ctx.mats.solid); mesh.sortObjects = false; mesh.frustumCulled = false; for (const g of geo) mesh.addInstance(mesh.addGeometry(g));
  const parts = Array.from({ length: Math.max(24, geo.length) }, () => new THREE.Matrix4()), base = new THREE.Matrix4(), M = geo.map(() => new THREE.Matrix4()), big = new THREE.Vector3(scale, scale, scale);
  return { id, mesh, solids: geo.map((g, i) => ({ geo: g, at: M[i] })), pose(x: number, z: number, yaw: number, odo: number, v: number, t: number, y = 0) { rig.pose({ odo: odo / scale, v: v / scale, t, seed: tint }, parts); base.makeRotationY(yaw).scale(big).setPosition(x, y, z); geo.forEach((_, i) => mesh.setMatrixAt(i, M[i].multiplyMatrices(base, parts[i]))); } };
}
// The shadow of a box-shaped thing that turns: `P` are its corners [x, y, z] in its own frame.
const svyfThrown = (P: number[][], yaw: number) => { const c = Math.cos(yaw), n = Math.sin(yaw), cx = SVGR_CAST[0] * c - SVGR_CAST[1] * n, cz = SVGR_CAST[0] * n + SVGR_CAST[1] * c; return svykHull(P.map(([x, y, z]) => [x + cx * y, z + cz * y])); };
export function svyfShadow(P: number[][]) {
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(P.length * 9), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", at); const mesh = new THREE.Mesh(g, SVGR_SHADE); mesh.frustumCulled = false; mesh.renderOrder = 1;
  return { mesh, turn(yaw: number) { const H = svyfThrown(P, yaw); let i = 0; for (let k = 1; k + 1 < H.length; k++) for (const q of [H[0], H[k + 1], H[k]]) at.setXYZ(i++, q[0], 0.03, q[1]); g.setDrawRange(0, i); at.needsUpdate = true; } };
}
const svyfBox = (x0: number, x1: number, y0: number, y1: number, w: number) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [-w, w].map((z) => [x, y, z])));
export const SVYF_CORNERS = [...svyfBox(-1.7, 3.2, 0.3, 3.25, 1.15), ...svyfBox(3.2, 5.1, 0.3, 2.75, 1.05)];
// The outline on the ground of the small truck's shadow, in metres from its rear axle and turned with it.
export const svyfTruckShade = (yaw: number) => svyfThrown(SVYF_CORNERS, yaw).map(([x, z]) => [x * SVYF_S, z * SVYF_S]);
// Where the small truck is with its rear axle `d` along its way.
export function svyfPlace(d: number) { const k = SVYF_S, [x, z] = SVYF_WAY.at(d), [bx, bz] = SVYF_WAY.at(d - 0.6 * k), [fx, fz] = SVYF_WAY.at(d + 2.4 * k), l = Math.hypot(fx - bx, fz - bz), hx = (fx - bx) / l, hz = (fz - bz) / l, y = svyfWayY(x, z); return { x, y, z, hx, hz, yaw: Math.atan2(-hz, hx), rise: svyfWayY(x + hx * 4 * k, z + hz * 4 * k) - y }; }

// ---- People ----
// `go`: how far along its way each is at time t. `face`: what they turn to (their way otherwise), and how much. `total`: the way's length, at whose ends they stand still.
interface SvyfOne { look: SvpeLook; way: [number, number][]; go(t: number): number; size?: number; total?: number; base?(x: number, z: number): number; face?(t: number): [number, number, number] | null; point?(t: number): number }
const SVYF_BIG = 1.17;
const SVYF_LOOKS: SvpeLook[] = [svpeMan(0x4a4038, { legs: 0x33302c, band: 0x5a2a28 }), svpeWoman(0x5a2a28, 0x3a2e30), svpeMan(0x3d4a55), svpeWoman(0x44593f, 0x2c3a2a), svpeMan(0x1c1e24), svpeWoman(0x6a5a78, 0x3a3244), svpeMan(0x5b4a34, { legs: 0x3a3228 }), svpeWoman(0x9a7a3a, 0x4a3a22), svpeMan(0x6b3a30, { hat: 0x3a3228 }), svpeWoman(0x3a5560, 0x26343c)];
const svyfGround = (x: number, z: number) => Math.abs(z) < SVYF_ROAD || z > SVYF_BR * 2 - SVYF_ROAD ? (z < -SVYF_RAMP0 && Math.abs(x - SVYF_AX) < 0.62 ? svyfWayY(x, z) : 0) : CURB_H;
const svyfV = new THREE.Vector3(), svyfU = new THREE.Vector3(), svyfW = new THREE.Vector3();
const svyfTurnTo = (p: SvpePose, x: number, z: number) => { const a = Math.atan2(-(z - p.hip.z), x - p.hip.x); return Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)); };
function svyfFolk(ctx: ViewCtx, list: SvyfOne[]) {
  const mat = ctx.mats.solid, shapes: THREE.BufferGeometry[] = [], uses: number[] = [], add = (g: THREE.BufferGeometry) => { let i = shapes.indexOf(g); if (i < 0) i = shapes.push(g) - 1; return uses.push(i) - 1; }, made = new Map<SvpeLook, Record<SvpePart, THREE.BufferGeometry>>();
  const all = list.map((w) => { let own = made.get(w.look); if (!own) made.set(w.look, own = svpeShapes(w.look, mat)); const g = { ...own }, ids = {} as Record<SvpePart, number>; for (const k of Object.keys(g) as SvpePart[]) ids[k] = add(g[k]); return { w, ids, line: svpeRoute(w.way), pose: svpePose() }; });
  const mesh = new THREE.BatchedMesh(uses.length, shapes.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, mat); mesh.sortObjects = false; mesh.frustumCulled = false; const id = shapes.map((g) => mesh.addGeometry(g)); for (const i of uses) mesh.addInstance(id[i]);
  const dark = svpeShade(list.length);
  return { mesh, shade: dark.mesh, all, frame(t: number, eye?: THREE.Vector3) {
    all.forEach(({ w, ids, line, pose: p }, i) => {
      const s = (w.size ?? 1) * SVYF_BIG, ground = w.base ?? svyfGround; svpeWalk(p, { at: (d, o) => line.at(d, o), ground }, w.go(t), s, 0, w.total ?? Infinity);
      // (Nobody is drawn who is far off, or behind the camera.)
      const on = !eye || Math.hypot(p.hip.x - eye.x, p.hip.z - eye.z) < 46; for (const k of Object.values(ids)) mesh.setVisibleAt(k, on); dark.put(i, on ? p.hip.x : 0, on ? ground(p.hip.x, p.hip.z) : -60, p.hip.z, s); if (!on) return;
      const look = w.face?.(t); if (look && look[2] > 0) { const q = svyfTurnTo(p, look[0], look[1]), a = p.yaw + q; if (w.total === 0) { p.yaw = a; for (const [k, f] of p.feet.entries()) { f.yaw = a; f.at.set(p.hip.x + Math.sin(a) * (k ? 0.1 : -0.1) * s, f.at.y, p.hip.z + Math.cos(a) * (k ? 0.1 : -0.1) * s); } } else p.turn = svykClamp(q, -1.2, 1.2) * look[2]; p.nod = 0.4 * look[2]; p.lean += 0.08 * look[2]; }
      const pt = w.point?.(t) ?? 0; if (pt > 0) p.hands[0].lerp(svyfV.set(0.5, 1.12, -0.12), pt);
      svpeDraw(p, s, (k, m) => mesh.setMatrixAt(ids[k], m));
    });
  } };
}

// ---- The people in the road ----
// Each goes their own way at their own pace, and their feet are planted where they step (svpeWalk). Nobody waits for the truck or steps aside for it: a walk's one tie to the truck is when it crosses the truck's way.
// The dog's owner is hauled along, and her steps are planned. A **plant** puts foot k (0 the left, 1 the right) down at a place: it leaves the ground at time a and lands at b. Between its plants a foot stays where it is.
interface SvyfPlant { k: 0 | 1; x: number; z: number; yaw: number; a: number; b: number }
interface SvyfStep { start: [SvyfPlant, SvyfPlant]; plants: SvyfPlant[]; yaw(t: number): number; drop(t: number): number; hip(t: number): [number, number] }
interface SvyfWalk { way: [number, number][]; go(t: number): number; total?: number }
const SVYF_BALL = 0.13, SVYF_ANKLE = 0.08, SVYF_LEG_LONG = 0.815;
const svyfFoot = (S: SvyfStep, k: 0 | 1, t: number) => { let c = S.start[k]; for (const p of S.plants) if (p.k === k) { if (t >= p.b) c = p; else { if (t > p.a) return { from: c, to: p, u: (t - p.a) / (p.b - p.a) }; break; } } return { from: c, to: c, u: 0 }; };
function svyfStand(p: SvpePose, S: SvyfStep, t: number, s: number) {
  const yaw = S.yaw(t), fx = Math.cos(yaw), fz = -Math.sin(yaw), F = [0, 1].map((k) => { const { from, to, u } = svyfFoot(S, k as 0 | 1, t), e = svykEase(u), x = svykMix(from.x, to.x, e), z = svykMix(from.z, to.z, e); return { x, z, yaw: from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * e, up: Math.sin(Math.PI * u) * 0.06 * s, u, y: svyfGround(x, z) }; });
  [p.hip.x, p.hip.z] = S.hip(t); p.yaw = yaw; p.lean = 0.03; p.twist = p.turn = p.nod = 0; let y = Infinity;
  F.forEach((f, k) => {
    // (The heel comes up when the hips are well ahead of the foot, about the ball of the foot, which stays where it is; the toe comes up as the foot lands ahead.)
    const back = ((p.hip.x - f.x) * fx + (p.hip.z - f.z) * fz) / s, pitch = -0.75 * svykEase((back - 0.2) / 0.36) + 0.3 * Math.sin(Math.PI * f.u) * f.u, c = Math.cos(pitch), n = Math.sin(pitch), px = SVYF_BALL * s, ax = px - px * c - SVYF_ANKLE * s * n, at = p.feet[k as 0 | 1];
    at.yaw = f.yaw; at.pitch = pitch; at.at.set(f.x + Math.cos(f.yaw) * ax, f.y - px * n + SVYF_ANKLE * s * c + f.up, f.z - Math.sin(f.yaw) * ax);
  });
  for (const [k, f] of p.feet.entries()) { const m = k ? 0.095 : -0.095, hx = p.hip.x - fz * m * s, hz = p.hip.z + fx * m * s; y = Math.min(y, f.at.y + Math.sqrt(Math.max(0.12, (SVYF_LEG_LONG * s) ** 2 - (f.at.x - hx) ** 2 - (f.at.z - hz) ** 2))); }
  p.hip.y = Math.min(y, (F[0].y + F[1].y) / 2 + 0.866 * s) - S.drop(t) * s; p.base = p.hip.y - 0.866 * s;
  const reach = ((F[0].x - F[1].x) * fx + (F[0].z - F[1].z) * fz) / s * 0.42; for (const k of [0, 1] as const) p.hands[k].set((k ? 1 : -1) * reach + 0.06, 0.84 + 0.12 * Math.abs(reach), k ? 0.33 : -0.33);
}
interface SvyfPass { d: number; x: number; z: number; fx: number; fz: number; rx: number; rz: number; yaw: number; nose: number; tail: number }
// The place `d` along the way, which way the truck goes there and what is to its right, and when its nose comes and when its back has gone.
function svyfHere(d: number): SvyfPass { const [x, z] = SVYF_WAY.at(d), [u, v] = SVYF_WAY.at(d + 0.1), l = Math.hypot(u - x, v - z), fx = (u - x) / l, fz = (v - z) / l; return { d, x, z, fx, fz, rx: -fz, rz: fx, yaw: Math.atan2(-fz, fx), nose: svyfWhen(d - SVYF_NOSE), tail: svyfWhen(d + SVYF_TAIL) }; }
type SvyfDraw = (b: Batch) => void;
interface SvyfThing { draw: SvyfDraw; at(p: SvpePose, s: number, M: THREE.Matrix4, t: number): void }
interface SvyfFig { name: string; look: SvpeLook; step?: SvyfStep; walk?: SvyfWalk; size?: number; torso?: SvyfDraw; props?: SvyfThing[]; act?(p: SvpePose, t: number, s: number): void }
const svyfY = (v: number) => v - 0.86;
// A jacket that ends at the hips over trousers, and a coat that ends at the knee.
const svyfJacket = (coat: number, legs: number, front = 0xe0d9c8, tie = 0x5a2a28): SvyfDraw => (b) => { const y = svyfY; svpeTaper(b, [y(0.77), 0.24, 0.32], [y(1.02), 0.28, 0.4], legs, true); svpeTaper(b, [y(0.88), 0.34, 0.46], [y(1.33), 0.32, 0.56], coat, true); svpeTaper(b, [y(1.33), 0.32, 0.56], [y(1.49), 0.22, 0.46], coat, false, true); b.cyl(0, y(1.5), 0, 0.13, 0.07, 0xe0d9c8, 8); b.box(0.15, y(1.36), 0, 0.045, 0.24, 0.17, front); b.box(0.17, y(1.33), 0, 0.02, 0.2, 0.05, tie); };
const svyfSkirt = (coat: number, belt: number, hem = 0.5): SvyfDraw => (b) => { const y = svyfY; svpeTaper(b, [y(hem), 0.46, 0.6], [y(1.04), 0.28, 0.38], coat, true); svpeTaper(b, [y(1.04), 0.28, 0.38], [y(1.32), 0.3, 0.47], coat); svpeTaper(b, [y(1.32), 0.3, 0.47], [y(1.48), 0.21, 0.4], coat, false, true); b.cyl(0, y(1.5), 0, 0.15, 0.08, 0xe0d9c8, 8); b.box(0, y(1.04), 0, 0.3, 0.07, 0.4, belt); };
// Puts a thing in a person's own frame, at a place given for one of size 1.
const svyfHold = (p: SvpePose, s: number, x: number, y: number, z: number, M: THREE.Matrix4, tilt = 0, roll = 0, turn = 0) => { svpeHand(p, svyfV.set(x, y, z), s, svyfU); M.makeRotationFromEuler(svyfE.set(roll, p.yaw + turn, tilt, "YXZ")).scale(svyfW.setScalar(s)).setPosition(svyfU); };
const svyfE = new THREE.Euler();
interface SvyfSolid { geo: THREE.BufferGeometry; at: THREE.Matrix4 }
function svyfActors(ctx: ViewCtx, list: SvyfFig[]) {
  const mat = ctx.mats.solid, shapes: THREE.BufferGeometry[] = [], root = new THREE.Group();
  const all = list.map((f) => { const own = svpeShapes(f.look, mat), first = shapes.length, ids = {} as Record<SvpePart, number>; if (f.torso) own.torso = svpeShape(f.torso, mat); for (const k of Object.keys(own) as SvpePart[]) ids[k] = shapes.push(own[k]) - 1; const props = (f.props ?? []).map((q) => shapes.push(svpeShape(q.draw, mat)) - 1); return { f, ids, props, first, last: shapes.length, line: f.walk ? svpeRoute(f.walk.way) : null, pose: svpePose() }; });
  const mats = shapes.map(() => new THREE.Matrix4()), ink = SVGR_SHADE.clone(); ink.depthWrite = true;
  const [body, flat] = [mat, ink].map((m) => { const q = new THREE.BatchedMesh(shapes.length, shapes.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, m); q.sortObjects = false; q.frustumCulled = false; for (const g of shapes) q.addInstance(q.addGeometry(g)); root.add(q); return q; }); flat.renderOrder = 1;
  const F = new THREE.Matrix4(), N = new THREE.Matrix4();
  return { root, solids: all.map((a) => ({ name: a.f.name, pose: a.pose, solids: shapes.slice(a.first, a.last).map((geo, i): SvyfSolid => ({ geo, at: mats[a.first + i] })) })), frame(t: number, eye?: THREE.Vector3) {
    for (const { f, ids, props, first, last, line, pose: p } of all) {
      const s = (f.size ?? 1) * SVYF_BIG; if (f.walk && line) svpeWalk(p, { at: (d, o) => line.at(d, o), ground: svyfGround }, f.walk.go(t), s, 0, f.walk.total ?? line.length); else svyfStand(p, f.step!, t, s);
      const on = !eye || p.hip.x - eye.x < 4 && Math.abs(p.hip.x - eye.x) < 34; for (let i = first; i < last; i++) { body.setVisibleAt(i, on); flat.setVisibleAt(i, on && p.hip.x - (eye?.x ?? 0) > -22); } if (!on) continue;
      f.act?.(p, t, s); svpeDraw(p, s, (k, m) => { mats[ids[k]].copy(m); }); f.props?.forEach((q, i) => q.at(p, s, mats[props[i]], t));
      // (The shadow is the same shapes laid flat along the light, each a little lower than the one before, so that no place is darkened twice.)
      const g = svyfGround(p.hip.x, p.hip.z); for (let i = first; i < last; i++) { body.setMatrixAt(i, mats[i]); F.set(1, SVGR_CAST[0], 0, -SVGR_CAST[0] * g, 0, 0.0002, 0, g + 0.02 - (i - first) * 0.0006, 0, SVGR_CAST[1], 1, -SVGR_CAST[1] * g, 0, 0, 0, 1); flat.setMatrixAt(i, N.multiplyMatrices(F, mats[i])); }
    }
  } };
}
// ---- Who they are ----
const svyfPulse = (a: number, b: number, up = 0.35, down = 0.5) => (t: number) => svykEase((t - a) / up) * (1 - svykEase((t - b) / down));
const svyfHands = (p: SvpePose, l: number[] | null, r: number[] | null, q = 1) => { if (l) p.hands[0].lerp(svyfV.set(l[0], l[1], l[2]), q); if (r) p.hands[1].lerp(svyfV.set(r[0], r[1], r[2]), q); };
// What they carry: in the hand k, over it, or in both arms.
const svyfCase = (c: number, k: 0 | 1 = 1): SvyfThing => ({ draw: (b) => { b.box(0, -0.2, 0, 0.42, 0.28, 0.13, c); b.box(0, -0.2, 0, 0.05, 0.29, 0.135, shade(c, 0.6)); b.box(0, -0.04, 0, 0.12, 0.05, 0.03, 0x2a2018); }, at: (p, s, M) => svyfHold(p, s, p.hands[k].x * 0.5, 0.8, p.hands[k].z, M) });
const svyfBasket = (k: 0 | 1 = 0): SvyfThing => ({ draw: (b) => { b.cyl(0, -0.16, 0, 0.17, 0.16, 0x9a7444, 10); for (const [x, z, c] of [[-0.07, 0, 0xd84a3a], [0.06, 0.05, 0x7ab040], [0.04, -0.07, 0xf0c040]]) b.ico(x, -0.07, z, 0.075, c, 0.9); b.box(0, 0.02, 0, 0.02, 0.22, 0.02, 0x7a5a34); }, at: (p, s, M) => svyfHold(p, s, 0.2, 0.98, k ? 0.36 : -0.36, M) });
const svyfCane: SvyfThing = { draw: (b) => { b.cyl(0, -0.4, 0, 0.013, 0.82, 0x3a2416, 6); b.box(0.03, 0.01, 0, 0.1, 0.03, 0.03, 0x3a2416); }, at: (p, s, M) => svyfHold(p, s, p.hands[1].x + 0.03, p.hands[1].y, p.hands[1].z, M, 0.75 * p.hands[1].x - 0.05) };
const svyfBoxes = (n: number): SvyfThing => ({ draw: (b) => { let y = 0; [[0.23, 0.19, 0xe8b0a8, 0xb03a48], [0.2, 0.17, 0x9ac0c8, 0xf0e8d8], [0.17, 0.15, 0xe8d8a0, 0x4a6a58]].slice(0, n).forEach(([r, h, c, e]) => { b.cyl(0, y + h / 2, 0, r, h, c, 14); b.cyl(0, y + h - 0.02, 0, r + 0.012, 0.045, e, 14); y += h; }); }, at: (p, s, M) => svyfHold(p, s, 0.4, 1, 0, M) });
const svyfParasol: SvyfThing = { draw: (b) => { b.cyl(0, 0.42, 0, 0.016, 1.1, 0x6b4a2c, 6); const q = (i: number, r: number, y: number): [number, number, number] => [Math.cos(i * Math.PI / 5) * r, y, Math.sin(i * Math.PI / 5) * r]; for (let i = 0; i < 10; i++) for (const [n, c] of [[1, i % 2 ? 0xf0e4c8 : 0xd8645a], [-1, i % 2 ? 0xc8bca0 : 0xb0504a]] as const) b.tri(...q(i, 0.62, 0.8), ...q(i + 1, 0.62, 0.8), 0, 1, 0, c, [0, n, 0]); }, at: (p, s, M) => svyfHold(p, s, 0.26, 1.24, 0.24, M, 0.1, 0.12) };
const svyfPaper: SvyfThing = { draw: (b) => { b.box(0, 0, 0, 0.012, 0.44, 0.68, 0xe9e4d4); for (const k of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0, 0.15 - i * 0.055, k * 0.17, 0.018, 0.018, 0.26, 0x8f8a7c); }, at: (p, s, M) => svyfHold(p, s, 0.4, 1.34, 0, M, 0.22) };
const svyfTray: SvyfThing = { draw: (b) => { b.box(0, 0, 0, 0.42, 0.05, 0.72, 0x8a6238); for (let i = 0; i < 8; i++) b.ico(-0.1 + (i % 2) * 0.2, 0.06, -0.26 + (i >> 1) * 0.17, 0.08, i % 3 ? 0xd09a52 : 0xb87a3a, 0.7); }, at: (p, s, M) => svyfHold(p, s, 0.02, 1.86, 0, M) };
const svyfArms = { boxes: (p: SvpePose) => svyfHands(p, [0.36, 1, -0.2], [0.36, 1, 0.2]), paper: (p: SvpePose) => { svyfHands(p, [0.36, 1.26, -0.3], [0.36, 1.26, 0.3]); p.nod = 0.3; }, parasol: (p: SvpePose) => svyfHands(p, null, [0.26, 1.22, 0.24]), basket: (p: SvpePose) => svyfHands(p, [0.2, 1.02, -0.34], null), tray: (p: SvpePose) => svyfHands(p, [0.06, 1.78, -0.3], [0.06, 1.78, 0.3]) };
type SvyfMore = Partial<Pick<SvyfFig, "size" | "torso" | "props" | "act">> & { with?: number };
function svyfPeople(spot: (t: number) => [number, number]): SvyfFig[] {
  const F: SvyfFig[] = [], glance = (T: number) => { const q = svyfPulse(T - 0.5, T + 0.5, 0.35, 0.4); return (p: SvpePose, t: number) => { const [x, z] = spot(t); p.turn = svykClamp(svyfTurnTo(p, x, z), -1.1, 1.1) * q(t); p.nod = 0.6 * q(t); }; };
  // Someone who goes over the truck's way at the place `d` along it, in the direction (u, w) and at v m/s. `when`: how many seconds before the truck's nose is there, or (below 0) after its back has gone. `with`: walks abreast of the one before, that far to the side.
  let last = { t: 0, x: 0, z: 0 }; const goes = (name: string, look: SvpeLook, d: number, u: number, w: number, v: number, when: number, o: SvyfMore = {}) => {
    const h = svyfHere(d), l = Math.hypot(u, w), a = u / l, c = w / l; let T = when > 0 ? h.nose - when : h.tail - when, X = h.x, Z = h.z; if (o.with) { T = last.t; X = last.x - c * o.with; Z = last.z + a * o.with; } else last = { t: T, x: X, z: Z };
    const end = (s: number) => Math.min(20, Math.abs(c) < 0.05 ? 6.5 : (s * c > 0 ? 6.6 - Z : Z + 7.1) / Math.abs(c)), A = end(-1), B = end(1); F.push({ name, look, ...o, walk: { way: [[X - a * A, Z - c * A], [X + a * B, Z + c * B]], go: (t) => svykClamp(A + v * (t - T), 0, A + B) } });
  };
  const M = svpeMan, W = svpeWoman, at = svyfS, B = SVYF_BEND, bag = (c: number) => ({ props: [svyfCase(c)] });
  F.push({ name: "man of the opening", look: M(0x1c1e24), walk: { way: [[-0.9, 2.5], [-1, -5.95], [-70, -5.95]], go: (t) => Math.max(0, 1.25 * (t - 2)) } });
  goes("woman with a basket", W(0x7a4a86, 0x3a3244), at(-4.7), -0.15, 1, 1.25, 0.72, { props: [svyfBasket()], act: svyfArms.basket });
  goes("clerk in a hurry", M(0x2f3a4a, { legs: 0x2a2c34 }), at(-8.3), -0.4, 1, 1.85, 0.5, { torso: svyfJacket(0x2f3a4a, 0x2a2c34), ...bag(0x7a4a2a), act: glance(svyfHere(at(-8.3)).nose) });
  goes("woman with a parasol", W(0x3f7a78, 0x24504e), at(-18), -0.1, 1, 1.2, 0.75, { props: [svyfParasol], act: svyfArms.parasol });
  goes("mother", W(0xb0583c, 0x5a2c20), at(-19.9), 0.12, -1, 1.1, 0.95, { act: (p) => svyfHands(p, [0.02, 0.82, -0.36], null) });
  goes("her boy", M(0x9a3a2c, { legs: 0x4a4238, hat: 0x6a5a40 }), at(-19.9), 0.12, -1, 1.1, 0.95, { with: -0.62, size: 0.66, act: glance(svyfHere(at(-19.9)).nose) });
  goes("errand boy", M(0x5a6a4a, { legs: 0x4a4438, hat: 0x6a5a48 }), at(-32), -0.2, -1, 1.9, 0.48, { size: 0.84, torso: svyfJacket(0x5a6a4a, 0x4a4438), ...bag(0xb08a52) });
  { const h = svyfHere(at(-30.2)); F.push({ name: "man with a cane", look: M(0x6b5a3a, { legs: 0x4a4436, hat: 0x5a4a30 }), walk: { way: [[h.x - 20, h.z - 2.6], [h.x + 20, h.z - 2.6]], go: (t) => Math.max(0, 20 + 1.2 * (t - h.nose)) }, props: [svyfCane] }); }
  { const h = svyfHere(at(-37.2)); F.push({ name: "man with a newspaper", look: M(0x5b4a34, { legs: 0x3a3228 }), walk: { way: [[h.x - 20, h.z - 2.7], [h.x + 20, h.z - 2.7]], go: (t) => Math.max(0, 20 + t - h.nose) }, props: [svyfPaper], act: svyfArms.paper }); }
  goes("baker with a tray", M(0xe8e2d2, { legs: 0x4a4a50, hair: 0x5a3a22 }), at(-41), 0.1, -1, 1.45, 0.58, { torso: svyfJacket(0xe8e2d2, 0x4a4a50, 0xffffff, 0xffffff), props: [svyfTray], act: svyfArms.tray });
  goes("first of two who talk", M(0x3d4a55), at(-42.6), -0.1, 1, 1.2, 1.05, { act: (p, t) => { p.turn = -0.6; svyfHands(p, null, [0.34, 1.12 + 0.06 * Math.sin(t * 5), 0.2]); } });
  goes("second of two who talk", M(0x6b3a30, { hat: 0x3a3228 }), at(-42.6), -0.1, 1, 1.2, 1.05, { with: -0.66, size: 0.96, act: (p) => { p.turn = 0.6; } });
  goes("woman with hat boxes", W(0x9a7a3a, 0x4a3a22), at(-44.9), 0.05, -1, 1.2, 0.88, { props: [svyfBoxes(3)], act: svyfArms.boxes });
  // (Round the last bend, over the road and the pavement.)
  goes("man with a case", M(0x4a4038, { legs: 0x33302c }), B + 0.8, -0.1, -1, 1.4, 0.62, bag(0x5a3a24));
  goes("woman in blue", W(0x3a5a8a, 0x23344e), B + 2, -0.2, -1, 1, 1.05, { props: [svyfBasket()], act: svyfArms.basket });
  { const h = svyfHere(B + 3.5); F.push({ name: "man going home", look: M(0x35506a, { legs: 0x3a3a40, hat: 0x20303e }), walk: { way: [[h.x - 20, h.z + 2], [h.x + 20, h.z + 2]], go: (t) => Math.max(0, 20 + 1.3 * (t - h.nose)) }, props: [svyfCane] }); }
  goes("wife on his arm", W(0x5a2a28, 0x3a2e30), B + 5.2, -1, 0, 1.25, 0.8, { act: (p) => svyfHands(p, null, [0.2, 1.06, 0.36]) });
  goes("husband", M(0x2f4a3c, { legs: 0x2c2f2c, hat: 0x1c241f }), B + 5.2, -1, 0, 1.25, 0.8, { with: -0.62, act: (p) => svyfHands(p, [0.2, 1.06, -0.24], null) });
  goes("shop girl", W(0xa86a78, 0x5a3440), B + 8.6, -1, 0, 1.45, 0.62, { act: glance(svyfHere(B + 8.6).nose) });
  goes("old man", M(0x4a4a4e, { legs: 0x3a3a3e, hair: 0xc8c4bc }), B + 10, -1, 0, 0.95, 1.05, { props: [svyfCane] });
  // The postman walks along the houses to the door beside the little arch and posts a letter.
  { const X = SVYF_AX - 2.7, way: [number, number][] = [[X + 9, -6.9], [X, -6.9], [X, -8.12]], long = svpeRoute(way).length, T = svyfHere(SVYF_DOOR).nose - 2.6, post = svyfPulse(T + 0.1, T + 5, 0.5, 0.5); F.push({ name: "postman", look: M(0x26386a, { legs: 0x26386a, hat: 0x1c2a50 }), walk: { way, go: (t) => svykClamp(long + 1.3 * (t - T), 0, long) }, torso: (b) => { svyfJacket(0x26386a, 0x26386a, 0x26386a, 0xc03028)(b); b.box(0.02, svyfY(1), 0.3, 0.3, 0.26, 0.1, 0x7a5230); b.boxR(0.17, svyfY(1.26), 0.02, 0.02, 0.05, 0.62, 0x5a3a20, -0.75, 0, 0); }, props: [{ draw: (b) => b.box(0.06, 0, 0, 0.17, 0.02, 0.1, 0xf4ece0), at: (p, s, m) => svyfHold(p, s, p.hands[1].x, p.hands[1].y, p.hands[1].z, m) }], act: (p, t) => { svyfHands(p, null, [0.42, 1.08, 0.12], post(t)); p.nod = 0.35 * post(t); } }); }
  return F;
}

// ---- The dog on its leash ----
// The dog's owner walks it over the road. As the truck comes near the dog lunges at it, up on its hind legs, and strains after it as it goes by, and she leans back and is hauled along behind. `T`: when it lunges.
const SVYF_LEASH = 1.65;
function svyfHound(ctx: ViewCtx) {
  const root = new THREE.Group(), T = svyfHere(svyfS(-8.6)).nose, long = 2.9, pull = 0.55, pace = 1.15, pet = 0xa8773f, white = 0xe8e0d0, x0 = -12.7, z0 = svyfLane(x0) - 3.7, look = svpeWoman(0x3a5a8a, 0x23344e, { hair: 0x8a5a2c }), taut = (t: number) => svykEase((t - T) / 0.3);
  // (Which way the dog pulls, as an angle from +x towards +z: over the road at first, and then back towards the truck, a step every half second. The owner stays further up the road than the dog, so that both are in the picture until the truck has gone by.)
  const angle = (t: number) => { const q = svykEase((t - T) / 0.45), P = svyfPlace(svyfAt(Math.min(t, T + long))); return svykMix(Math.PI / 2, svykClamp(Math.atan2(P.z - z0, P.x + P.hx * 0.3 - x0), Math.PI / 2 - 0.85, Math.PI / 2 - 0.55), q); };
  const N = Math.floor(long / 0.5), G: number[][] = [[0, 0]]; for (let i = 0; i <= N; i++) { const a = angle(T + 0.3 + i * 0.5); G.push([G[i][0] + Math.cos(a) * pull * 0.5, G[i][1] + Math.sin(a) * pull * 0.5]); }
  const gone = (t: number): number[] => { if (t < T + 0.15) return [0, -pace * svykClamp(T + 0.15 - t, 0, 4.2)]; const u = svykClamp(t - T - 0.15, 0, N * 0.5), n = Math.min(N - 1, Math.floor(u / 0.5)), e = svykEase((u / 0.5 - n) / 0.8); return [svykMix(G[n][0], G[n + 1][0], e), svykMix(G[n][1], G[n + 1][1], e)]; };
  const foot = (k: 0 | 1, gx: number, gz: number, th: number, on: number, a: number, b: number): SvyfPlant => ({ k, x: x0 + gx + Math.cos(th) * on - Math.sin(th) * (k ? 0.12 : -0.12), z: z0 + gz + Math.sin(th) * on + Math.cos(th) * (k ? 0.12 : -0.12), yaw: -th, a, b }), plants: SvyfPlant[] = [], step = 0.56;
  for (let i = 7; i >= 0; i--) { const b = T + 0.1 - i * step, [gx, gz] = gone(b + step / 2); plants.push(foot((i % 2) as 0 | 1, gx, gz, Math.PI / 2, 0, b - 0.42, b)); }
  for (let i = 0; i < N; i++) { const a = T + 0.12 + i * 0.5, th = angle(a + 0.4); plants.push(foot((1 - i % 2) as 0 | 1, G[i + 1][0], G[i + 1][1], th, 0.36, a, a + 0.32)); }
  const g0 = gone(-9), S: SvyfStep = { start: [foot(0, g0[0], g0[1], Math.PI / 2, 0, 0, 0), foot(1, g0[0], g0[1], Math.PI / 2, 0, 0, 0)], plants, yaw: (t) => -angle(t), drop: (t) => 0.1 * taut(t), hip: (t) => { const [gx, gz] = gone(t), th = angle(t), q = 0.1 * taut(t); return [x0 + gx - Math.cos(th) * q, z0 + gz - Math.sin(th) * q]; } };
  const owner = svyfActors(ctx, [{ name: "the dog's owner", look, step: S, torso: svyfSkirt(0x3a5a8a, 0x23344e), act: (p, t) => { const q = taut(t); p.lean = svykMix(0.03, -0.42, q) + 0.05 * Math.sin(t * 9) * q; p.nod = -0.25 * q; svyfHands(p, null, [svykMix(0.2, 0.52, q), svykMix(0.92, 1.16, q), svykMix(0.3, 0.16, q)]); svyfHands(p, [-0.34, 1.5 + 0.08 * Math.sin(t * 11), -0.42], null, q); } }]);
  const dog = new THREE.Group(), part = (f: SvyfDraw, x = 0, y = 0, z = 0) => { const b = new Batch(); f(b); const m = b.build(ctx.mats.solid)!; m.frustumCulled = false; m.position.set(x, y, z); return m; };
  // (The body's origin is at its hips. The hind legs stay under them when it rears.)
  const body = part((b) => { b.box(0.3, 0.02, 0, 0.74, 0.28, 0.26, pet); b.box(0.62, 0.01, 0, 0.18, 0.25, 0.27, white); b.boxR(0.7, 0.18, 0, 0.18, 0.34, 0.18, pet, 0, 0, -0.4); b.box(0.74, 0.2, 0, 0.16, 0.07, 0.22, 0xc83028); b.box(0.68, 0.27, 0, 0.05, 0.05, 0.05, 0xd8c060); }), head = part((b) => { b.box(0.05, 0.08, 0, 0.26, 0.22, 0.22, pet); b.box(0.24, 0.075, 0, 0.2, 0.08, 0.13, white); b.box(0.35, 0.1, 0, 0.05, 0.06, 0.07, 0x17181b); for (const k of [-1, 1]) { b.boxR(-0.04, 0.2, k * 0.1, 0.05, 0.14, 0.08, 0x6f4a22, 0, 0, 0.5); b.box(0.185, 0.15, k * 0.07, 0.02, 0.045, 0.045, 0x17181b); } }, 0.8, 0.34, 0), jaw = part((b) => { b.box(0.1, -0.02, 0, 0.2, 0.05, 0.12, white); b.box(0.12, 0.012, 0, 0.17, 0.02, 0.08, 0xd8607a); }, 0.12, 0.03, 0), tail = part((b) => b.box(0, 0.16, 0, 0.07, 0.32, 0.07, pet), -0.06, 0.12, 0);
  const paw = (x: number, z: number) => part((b) => { b.box(0, -0.2, 0, 0.09, 0.42, 0.09, pet); b.box(0.025, -0.4, 0, 0.13, 0.08, 0.1, white); }, x, 0, z), fore = [paw(0.6, -0.09), paw(0.6, 0.09)], hind = [paw(0, -0.1), paw(0, 0.1)]; head.add(jaw); body.add(head, tail, ...fore); dog.add(body, ...hind); root.add(owner.root, dog); dog.scale.setScalar(1.12);
  const cord = part((b) => b.cyl(0, 0.5, 0, 1, 1, 0x7a2418, 5)), cord2 = part((b) => b.cyl(0, 0.5, 0, 1, 1, 0x7a2418, 5)); for (const c of [cord, cord2]) { c.matrixAutoUpdate = false; root.add(c); } const dark = svyfShadow(svyfBox(-0.2, 0.55, 0.1, 1, 0.13)); root.add(dark.mesh);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), line = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => { D.subVectors(b, a); const l = D.length(); Q.setFromUnitVectors(up, D.divideScalar(l)); m.matrix.compose(a, Q, svyfW.set(0.016, l, 0.016)); };
  const pieces = [body, head, jaw, tail, ...fore, ...hind], solids = pieces.map((m): SvyfSolid => ({ geo: m.geometry, at: m.matrixWorld })), pose = owner.solids[0].pose;
  return { root, T, end: T + long, solids: [...owner.solids, { name: "dog", pose, solids: [...solids, { geo: cord.geometry, at: cord.matrix }, { geo: cord2.geometry, at: cord2.matrix }] }], cord: () => ({ hand: A.clone(), collar: B.clone(), long: A.distanceTo(B) }), frame(t: number, X: number, Z: number) {
    owner.frame(t); const q = taut(t), rear = q * (0.92 + 0.09 * Math.sin((t - T) * 12.5)), s = SVYF_BIG; svpeHand(pose, svyfV.copy(pose.hands[1]), s, A);
    // (Its hips are where the leash lets them be: the collar is SVYF_LEASH from the hand, in the direction in which it pulls.)
    const [gx, gz] = gone(t), th = angle(t), c = Math.cos(th), n = Math.sin(th), far = 0.55 * (1 - q) + 1.86 * q, side = 0.3 * (1 - q) + 0.12 * q, px = x0 + gx + c * far - n * side, pz = z0 + gz + n * far + c * side, yaw2 = -th, want = Math.atan2(-(Z - pz), X - px), trot = (1 - q) * svykClamp((t - T + 4) / 0.4) * 0.45 * Math.sin(t * 13);
    const bounce = q * 0.05 * Math.abs(Math.sin((t - T) * 6.28)); dog.position.set(px, 0.44 * 1.12 + bounce, pz); dog.rotation.y = yaw2; body.rotation.z = rear; const bark = Math.max(0, Math.sin((t - T) * 14)) * q; head.rotation.set(0, svykClamp(Math.atan2(Math.sin(want - yaw2), Math.cos(want - yaw2)), -0.9, 0.9) * (1 - 0.5 * q), -rear * 0.75 + 0.12 * bark); jaw.rotation.z = -0.15 - 0.45 * bark; tail.rotation.set(0.6 * Math.sin(t * 17), 0, 0.5 + 0.5 * q); fore.forEach((m, i) => { m.rotation.z = q * (0.35 + 0.5 * Math.sin((t - T) * 15 + i * Math.PI)) - trot * (i ? 1 : -1); }); hind.forEach((m, i) => { m.rotation.z = (q * 0.16 + trot) * (i ? 1 : -1); }); dark.turn(yaw2); dark.mesh.position.set(px, 0, pz); dark.mesh.rotation.y = yaw2;
    root.updateMatrixWorld(true); root.worldToLocal(body.localToWorld(B.set(0.68, 0.3, 0))); const l = A.distanceTo(B), sag = Math.sqrt(Math.max(0, SVYF_LEASH ** 2 - l * l)) / 2; C.addVectors(A, B).multiplyScalar(0.5); C.y -= sag * 0.9 + 0.004; line(cord, A, C); line(cord2, C, B);
  } };
}
// ---- The cat ----
// It sits on the pavement beside the little arch, with its back to the house, as tall as the truck, and turns its head after it.
const SVYF_CAT = { x: SVYF_AX + 1.2, y: CURB_H, z: -SVYF_FRONT + 0.5, yaw: -Math.PI / 2 - 0.45 };
function svyfPuss(ctx: ViewCtx) {
  const fur = 0xc0602a, pale = 0xf0e6d6, dark = 0x7e3a18, b = new Batch(), h = new Batch(), root = new THREE.Group(), { x: X, y: Y, z: Z, yaw } = SVYF_CAT;
  b.lathe("svyfPuss", [[0.75, 0], [1, 0.14], [0.98, 0.36], [0.72, 0.68], [0.5, 0.9], [0.3, 1]], -0.03, 0, 0, 0.13, 0.36, fur, 12); for (const k of [-1, 1]) { b.ico(-0.03, 0.09, k * 0.085, 0.09, fur, 1); b.cyl(0.085, 0.11, k * 0.042, 0.03, 0.22, pale, 7); b.ico(0.11, 0.025, k * 0.042, 0.036, pale, 0.7); b.ico(0.07, 0.025, k * 0.12, 0.035, pale, 0.7); }
  b.ico(0.055, 0.24, 0, 0.075, pale, 1.3); b.skin([[-0.13, 0.03, 0.02], [-0.19, 0.03, 0.12], [-0.12, 0.03, 0.22], [0.02, 0.03, 0.24], [0.1, 0.035, 0.2]], (i) => i > 3 ? 0.018 : 0.028, (i) => i > 3 ? pale : i % 2 ? dark : fur, 6);
  h.ico(0, 0.04, 0, 0.085, fur, 0.92); h.ico(0.065, 0.015, 0, 0.042, pale, 0.8); h.box(0.106, 0.026, 0, 0.012, 0.014, 0.02, 0xd98a80); for (const k of [-1, 1]) { h.cone(-0.01, 0.13, k * 0.05, 0.036, 0.08, fur, 4); h.box(0.074, 0.055, k * 0.034, 0.014, 0.026, 0.024, 0xe4d65a); h.box(0.081, 0.055, k * 0.034, 0.006, 0.026, 0.008, 0x14100c); } h.box(-0.01, 0.118, 0, 0.09, 0.012, 0.016, dark);
  const body = b.build(ctx.mats.solid)!, head = h.build(ctx.mats.solid)!, shadow = svyfShadow(svyfBox(-0.12, 0.08, 0, 0.42, 0.1)); head.position.set(0.02, 0.37, 0); root.add(body, head, shadow.mesh); shadow.turn(yaw); root.position.set(X, Y, Z); root.rotation.y = yaw; root.scale.setScalar(1.2); root.updateMatrixWorld(true);
  return { root, solids: [{ name: "cat", solids: [body, head].map((m): SvyfSolid => ({ geo: m.geometry, at: m.matrixWorld })) }], frame(t: number, x: number, z: number) { const w = Math.atan2(-(z - Z), x - X) - yaw; head.rotation.set(0, svykClamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.3, 1.3), -0.15 + 0.05 * Math.sin(t * 1.7), "YXZ"); root.updateMatrixWorld(true); } };
}

// ---- The things in the road ----
// A flower seller's barrow on tall wheels at the kerb, a carpet that two men carry over the road at their hips, and stalls, signs and ladders along the pavement.
const SVYF_BARROW = svyfHere(svyfS(-15.2)), SVYF_CARPET = svyfHere(svyfS(-34.8));
function svyfBarrow(ctx: ViewCtx): { mesh: THREE.Mesh; solids: SvyfSolid[] } {
  const b = new Batch(), W = 0.64, wood = 0x7a5230, green = 0x2f6a4a; for (const k of [-1, 1]) { b.box(0, 0.79, k * W, 1.1, 0.07, 0.06, green); b.box(0.42, 0.4, k * W, 0.06, 0.8, 0.06, wood); b.cyl(-0.2, 0.42, k * (W + 0.09), 0.42, 0.045, 0x8a2a22, 16, Math.PI / 2); b.cyl(-0.2, 0.42, k * (W + 0.115), 0.34, 0.012, 0xd8c8a0, 16, Math.PI / 2); b.cyl(-0.2, 0.42, k * (W + 0.13), 0.07, 0.05, 0x8a2a22, 8, Math.PI / 2); b.box(-0.2, 0.62, k * W, 0.08, 0.36, 0.05, wood); }
  b.box(0, 0.85, 0, 1.1, 0.06, 2 * W + 0.06, green); const C = [0xd83a4a, 0xf0c040, 0xf0ece0, 0xe87aa0, 0x8a5ab0, 0xf08a3a]; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const x = -0.4 + i * 0.27, z = -0.5 + j * 0.25, c = C[(i * 2 + j) % 6]; b.cyl(x, 0.94, z, 0.085, 0.14, 0x9a8a72, 8); for (let n = 0; n < 5; n++) { const a = n * 1.257 + i + j, r = n ? 0.07 : 0; b.ico(x + Math.cos(a) * r, 1.06 + (n ? 0 : 0.05) + 0.02 * ((i + j + n) % 3), z + Math.sin(a) * r, 0.05, n % 3 === 2 ? 0x4a7a3a : c, 0.9); } }
  const mesh = b.build(ctx.mats.solid)!; mesh.position.set(SVYF_BARROW.x, 0, SVYF_BARROW.z); mesh.rotation.y = SVYF_BARROW.yaw; mesh.updateMatrixWorld(true); return { mesh, solids: [{ geo: mesh.geometry, at: mesh.matrixWorld }] };
}
function svyfCarpet(ctx: ViewCtx): { mesh: THREE.Mesh; solids: SvyfSolid[]; men: SvyfFig[]; frame(t: number): void } {
  const h = SVYF_CARPET, b = new Batch(), half = 2.2, apart = 1.9, v = 1.05, T = (h.nose + h.tail) / 2 + 0.95, start = -5.4 - h.z, long = 10.6, go = (t: number) => svykClamp(v * (t - T) - start, 0, long); b.cyl(0, 0, 0, 0.13, 2 * half, 0xa02c34, 12, Math.PI / 2); for (const z of [-2.05, -1.5, -0.5, 0, 0.5, 1.5, 2.05]) b.cyl(0, 0, z, 0.133, 0.09, Math.abs(z) > 2 || !z ? 0xe8d8a0 : 0x2c3a6a, 12, Math.PI / 2);
  const mesh = b.build(ctx.mats.solid)!; mesh.frustumCulled = false;
  const men = ([1, -1] as const).map((k): SvyfFig => { const look = svpeMan(k > 0 ? 0x8a6a4a : 0x5a6a4a, { legs: 0x4a4438, hat: 0x6a5a48 }), z = h.z + start + k * apart; return { name: `carpet man ${k > 0 ? 1 : 2}`, look, size: k > 0 ? 1 : 1.01, walk: { way: [[h.x, z], [h.x, z + long]], go: (t) => go(t + (k > 0 ? 0 : 0.18)) }, torso: svyfJacket(look.coat, 0x4a4438, 0xc8b890, k > 0 ? 0xc84a3a : 0x3a5a8a), act: (p) => { svyfHands(p, [0.08, 0.8, -0.38], null); } }; });
  return { mesh, solids: [{ geo: mesh.geometry, at: mesh.matrixWorld }], men, frame(t) { mesh.position.set(h.x + 0.44, 1.05, h.z + start + go(t + 0.09)); mesh.updateMatrixWorld(true); } };
}
function svyfStalls(ctx: ViewCtx): THREE.Mesh {
  const b = new Batch(), G = CURB_H, stall = (x: number, w: number, a: number, c: number, goods: number[]) => { const z = -7.55; for (const u of [-w / 2, w / 2]) for (const q of [0, 0.95]) b.box(x + u, G + (q ? 1.05 : 1.2), z + q - 0.3, 0.06, q ? 2.1 : 2.4, 0.06, 0x6a4a30); b.box(x, G + 0.72, z + 0.2, w, 0.1, 0.85, 0x7a5a3a); b.box(x, G + 0.36, z + 0.6, w, 0.6, 0.03, shade(a, 0.8)); const n = Math.round(w / 0.34); for (let i = 0; i < n; i++) b.boxR(x - w / 2 + (i + 0.5) * w / n, G + 2.28, z + 0.25, w / n, 0.04, 1.35, i % 2 ? a : c, 0.22, 0, 0); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const k = goods[(i + j) % goods.length]; b.ico(x - w / 2 + (i + 0.5) * w / n, G + 0.85 + j * 0.05, z - 0.02 + j * 0.22, 0.12, k, 0.8); } };
  stall(-11.4, 2.4, 0x2f6a4a, 0xf0ece0, [0xd84a3a, 0xf0a030, 0x7ab040]); stall(-23.5, 2.7, 0xb03a34, 0xf0ece0, [0xf0c040, 0xd87a3a, 0xc8503a]); stall(-33, 2.2, 0x2c4a7a, 0xf0e4c0, [0xc8d0d4, 0xa8b4bc, 0xe0a090]); stall(-44.6, 2.4, 0x8a5a9a, 0xf0ece0, [0xe8c890, 0xc88a4a, 0xf0e0c0]);
  for (const [x, c] of [[-8.2, 0x2a3a34], [-17.4, 0x5a2a28], [-29.6, 0x2a3a5a], [-39.4, 0x3a4a2a]]) for (const k of [-1, 1]) { b.boxR(x, G + 0.5, -6.2 + k * 0.16, 0.6, 1, 0.04, c, k * 0.3, 0, 0); b.boxR(x, G + 0.62, -6.2 + k * 0.16, 0.44, 0.08, 0.06, 0xe8dcc0, k * 0.3, 0, 0); b.boxR(x, G + 0.42, -6.2 + k * 0.2, 0.36, 0.05, 0.05, 0xe8dcc0, k * 0.3, 0, 0); }
  for (const x of [-20.6, -37.2]) { for (const k of [-0.24, 0.24]) b.boxR(x + k, G + 2.1, -7.95, 0.06, 4.3, 0.06, 0xa08a62, 0.25, 0, 0); for (let i = 0; i < 12; i++) b.box(x, G + 0.3 + i * 0.33, -7.95 + 0.5 - (0.3 + i * 0.33) * 0.245, 0.46, 0.04, 0.05, 0xa08a62); }
  b.cyl(-17.8, 1.5, 5.7, 0.05, 3, 0x2a3a34, 8); b.box(-17.8, 2.8, 5.7, 0.7, 0.45, 0.06, 0xc83028); b.box(-17.8, 2.8, 5.665, 0.56, 0.16, 0.02, 0xf4ece0); b.box(-17.8, 2.8, 5.735, 0.56, 0.16, 0.02, 0xf4ece0);
  for (const [x, z, c] of [[-26.5, -5.9, 0x6a4a30], [-27.2, -6, 0x7a5a3a], [-26.8, -6.5, 0x5a3a24], [-47.6, -6, 0x6a4a30]]) { b.cyl(x, G + 0.45, z, 0.32, 0.9, c, 12); b.cyl(x, G + 0.25, z, 0.33, 0.05, 0x3a3a3c, 12); b.cyl(x, G + 0.68, z, 0.33, 0.05, 0x3a3a3c, 12); }
  return b.build(ctx.mats.solid)!;
}
// The people of the pavements: they talk, look into the shops, wait for the omnibus and walk by. Three of them see the truck.
function svyfCrowd(ctx: ViewCtx, spot: () => [number, number]) {
  const see = (x: number, a = 1.6, b = 1.5) => { const T = svyfWhen(svyfS(x)); return (t: number): [number, number, number] => [...spot(), svykEase((t - T + a) / 0.6) * (1 - svykEase((t - T - b) / 0.8))]; };
  let n = 0; const look = () => SVYF_LOOKS[n++ * 3 % SVYF_LOOKS.length], still = (x: number, z: number, u: number, w: number, o: Partial<SvyfOne> = {}): SvyfOne => ({ look: look(), way: [[x, z], [x + 9, z]], go: () => 0, total: 0, face: () => [u, w, 0.02], ...o }), walk = (z: number, x0: number, v: number, o: Partial<SvyfOne> = {}): SvyfOne => ({ look: look(), way: v > 0 ? [[-130, z], [40, z]] : [[-0.6, z], [-170, z]], go: (t) => v > 0 ? 130 + x0 + v * (t - 11) : Math.max(0, -0.6 - x0 - v * (t - 11)), ...o });
  const talk = (x: number, z: number, u: number, w: number, third = false): SvyfOne[] => { const a = still(x, z, x + u, z + w), b = still(x + u, z + w, x, z, { size: 0.96, point: (t) => 0.5 + 0.5 * Math.sin(t * 1.3 + x) }), m = Math.hypot(u, w); return third ? [a, b, still(x + u / 2 - w / m * 0.75, z + w / 2 + u / m * 0.75, x + u / 2, z + w / 2, { size: 1.03 })] : [a, b]; };
  const list: SvyfOne[] = [
    ...talk(-4.1, -6.6, 0.85, 0.2), still(-7.1, -7.7, -7.1, -9), ...talk(-12.4, -6.5, 0.8, -0.35), still(-10.8, -6.7, -10.9, -8), ...talk(-18.8, -7.35, 0.85, 0.2), still(-20.9, -7.8, -20.7, -9), still(-23.2, -6.6, -23.4, -8), still(-24.2, -6.4, -24, -8, { size: 0.66 }), ...talk(-28.6, -6.6, 0.85, 0.1), still(-32.8, -6.4, -33, -8), still(-34, -7.7, -34, -9), ...talk(-39.2, -6.5, 0.7, 0.5, true), still(-44.3, -6.4, -44.6, -8), still(-45.2, -6.5, -44.8, -8), still(-47.2, -7.8, -47.2, -9), ...talk(-59.4, -6.4, 0.8, 0.3),
    // (The flower seller and her customer, and those who wait for the omnibus.)
    still(-15.9, SVYF_BARROW.z + 1.35, -14.7, SVYF_BARROW.z + 1.35, { look: SVYF_LOOKS[9], point: (t) => 0.6 + 0.4 * Math.sin(t * 2) }), still(-14.6, SVYF_BARROW.z + 1.4, -15.8, SVYF_BARROW.z + 1.2, { look: SVYF_LOOKS[1] }), still(-22.6, 5.9, -33, 4), still(-23.5, 6.3, -33, 5), still(-24.4, 5.8, -24.4, 0), still(-25.3, 6.2, -24.3, 5.8), ...talk(-29.4, 6.2, 0.8, 0.2), ...talk(-38.4, 6.3, 0.75, -0.3), ...talk(-52.6, 5.9, 0.8, 0.1, true),
    walk(-5.4, -26, 1.2), walk(-5.4, -43, 1.3, { face: see(-31) }), walk(-5.4, -70, 1.35), walk(-5.95, -9, -1.25), walk(-5.95, -20, -1.1), walk(7.25, -8, -1.3), walk(7.25, -14, -1.1), walk(7.8, -38, 1.2), walk(7.8, -52, 1.3, { face: see(-38) }), walk(7.8, -66, 1.2), walk(7.25, -30, -1.2), walk(7.8, -80, 1.3), walk(-5.4, -106, 1.3), walk(-5.95, -50, -0.9),
  ];
  // (These cross the road farther on than the truck goes.)
  for (const [x, d, t0, i] of [[-57.2, -1, 19, 3], [-61, 1, 26, 0], [-64.5, -1, 22, 5], [-68, 1, 27.5, 6], [-71, 1, 24, 8]]) list.push({ look: SVYF_LOOKS[i], way: d > 0 ? [[x, -7.2], [x, 7.2]] : [[x, 7.2], [x, -7.2]], go: (t) => svykClamp(1.3 * (t - t0), 0, 14.4), total: 14.4 });
  return svyfFolk(ctx, list);
}

// ---- The take ----
// The way in, svyarch.ts's `bend` with its last part nearer to the gate, and past the truck.
const SVYF_KEYS: SvykKey[] = [[-2, -34, 12.6, 24.6, 0, 0, 17, 49], [0, -18.5, 11.2, 23.2, 15, 0, 12.5, 48], [2.6, -14.5, 9.6, 17, 19, 0, 6.6, 47], [5.4, -11, 5, 7, 16, 0, 2.2, 46], [7.4, -6, 1.15, 1.1, 5, 0.95, 0.1, 41], [SVYF_TS, SVYF_EX, SVYF_EYE_Y, SVYF_EYE_Z, 3, 0.8, 0, 40], [9.5, -3.2, 0.72, 1, 3, 0.6, 0, 43], [10.3, -1.9, 0.9, 1.9, 3, 0.75, 0, 54], [11.1, -1, 1.15, 1.6, 3, 0.8, 0, 60], [12.5, -0.5, 1.2, 0.3, 3, 0.5, 0, 60]];
// The camera behind the truck: at the place along the truck's way where the camera is, how high it is and how far to the left of the way, how far behind the truck's rear axle, the height it looks at 2.4 m ahead of the axle, and the lens.
const SVYF_RIDE: SvykKey[] = (() => { const x = svyfS, A = SVYF_DOOR; return ([[x(3), 1.2, 0.5, 1.6, 0.75, 59], [x(-0.6), 1.2, 0.25, 2, 0.7, 59], [x(-2.4), 0.7, 0.1, 2.1, 0.6, 58], [x(-4.4), 0.45, 0.1, 2.1, 0.55, 58], [x(-6.8), 0.42, 0.3, 2.3, 0.55, 58], [x(-8.6), 0.48, 0.9, 2.6, 0.6, 60], [x(-11.4), 0.5, 1.05, 2.6, 0.6, 62], [x(-13.4), 0.42, 0.3, 2.1, 0.55, 60], [x(-16), 0.42, 0, 1.85, 0.55, 60], [x(-18), 1.1, 0, 2.1, 0.6, 60], [x(-20), 1.15, 0, 2.1, 0.6, 60], [x(-22), 0.45, 0, 1.8, 0.6, 60], [x(-27.5), 0.42, 0, 1.8, 0.6, 60], [x(-30), 0.42, 0, 2.5, 0.6, 60], [x(-32.8), 0.42, 0, 2.6, 0.6, 60], [x(-35), 0.42, 0, 2.2, 0.58, 58], [x(-36.8), 0.43, 0, 2.1, 0.58, 57], [x(-38.4), 0.42, -0.2, 1.85, 0.55, 58], [x(-39.6), 0.42, 0, 2.1, 0.55, 57], [x(-41.8), 0.42, 0, 2.2, 0.55, 57], [x(-43.6), 0.42, 0, 2.3, 0.55, 57], [x(-46), 0.42, 0, 2.1, 0.58, 58], [x(-47.9), 0.45, 0, 1.95, 0.62, 60], [SVYF_BEND + 0.8, 0.45, 0.05, 2.1, 0.58, 58], [SVYF_BEND + 3, 0.45, 0.1, 2.2, 0.58, 57], [SVYF_BEND + 5, 0.9, 0.1, 2.3, 0.55, 56], [A - 4.4, 0.95, 0, 2.3, 0.55, 54], [A - 2.4, 0.55, 0, 2, 0.5, 52], [A - 0.6, 0.55, 0, 1.9, 0.45, 48], [A + 1.2, 0.55, 0, 1.9, 0.42, 47], [A + 2.6, 1.4, 0, 2.7, 0.35, 48], [A + 4.4, 1.85, 0, 3.4, 0.3, 49], [A + 12, 1.9, 0, 3.6, 0.3, 49]] as const).map(([d, y, l, b, a, f]): SvykKey => [d, y, l, b, a, f, 0, 0]); })();
const SVYF_BEHIND = [10.8, 2];   // s: when the camera begins to follow the small truck, and for how long it goes over to that
// Puts the camera's place and the point it looks at at time t into `eye` and `aim`, and gives its lens.
export function svyfShoot(t: number, eye: THREE.Vector3, aim: THREE.Vector3): number {
  let fov: number;
  const A = svykThrough(SVYF_KEYS, t), d = svyfAt(t), [mx, mz] = SVYF_WAY.at(d + 0.35), q = svykEase((t - 8.7) / 1.5);
  eye.set(A[0], A[1], A[2]); aim.set(svykMix(A[3], mx, q), svykMix(A[4], 0.62, q), svykMix(A[5], mz, q)); fov = A[6];
  const w = svykEase((t - SVYF_BEHIND[0]) / SVYF_BEHIND[1]); if (w > 0) {
    // (How far the camera is behind the truck depends on where the camera is, so the two are found together.)
    let e = d - 1.9; for (let i = 0; i < 12; i++) e = d - svykThrough(SVYF_RIDE, e)[2]; const K = svykThrough(SVYF_RIDE, e), [x, z] = SVYF_WAY.at(e), [u, v] = SVYF_WAY.at(e + 0.3), l = Math.hypot(u - x, v - z), nx = (v - z) / l, nz = -(u - x) / l, [ax, az] = SVYF_WAY.at(d + 2.4), y = svyfWayY(x, z);
    eye.lerp(svyfV.set(x + nx * K[1], y + K[0], z + nz * K[1]), w); aim.lerp(svyfU.set(ax, y + K[3], az), w); fov = svykMix(fov, K[4], w);
  }
  return fov;
}
// Where a vehicle's middle is that drives at v m/s and meets the truck's nose at x with its front, `front` m ahead of its middle.
const svyfMeets = (x: number, front: number, v: number) => { const T = svyfHere(svyfS(x)).nose; return (t: number) => x - front + v * (t - T); };
const svyfBusX = svyfMeets(-23.4, 4.26 * SVYF_BIG, 1.7), svyfFlyX = (t: number) => -60.2 + 1.9 * (t - svyfHere(svyfS(-48.6)).nose), svyfWheelX = svyfMeets(-32, 0.7, 3.4), svyfDrayX = (t: number) => -5.4 + 2.2 * (t - 10);
export const svyfShotEnd = 39;
// Everything that stands or moves in the big street, posed at time t. The check (tools/svyfcheck.ts) reads the same shapes.
export function svyfLife(ctx: ViewCtx) {
  const root = new THREE.Group(); let sx = 0, sz = 0; const spotAt = (t: number): [number, number] => { const p = svyfPlace(svyfAt(t)); return [p.x + p.hx * 0.4, p.z + p.hz * 0.4]; };
  const carpet = svyfCarpet(ctx), barrow = svyfBarrow(ctx), near = svyfActors(ctx, [...svyfPeople(spotAt), ...carpet.men]), crowd = svyfCrowd(ctx, () => [sx, sz]), hound = svyfHound(ctx), cat = svyfPuss(ctx), stalls = svyfStalls(ctx); root.add(near.root, crowd.mesh, crowd.shade, hound.root, cat.root, barrow.mesh, carpet.mesh, stalls);
  const horse = svyfHere(svyfS(-47.3));
  // (The cab turns round in the road. It waits while two people walk past in front of its horse, and drives on.)
  const cabZ = (t: number) => { const u = Math.max(0, horse.nose - 2.4 - t), w = Math.max(0, t - horse.tail - 0.9); return Math.min(1.9, 0.9 * u * u / (u + 0.8)) - 0.9 * w * w / (w + 0.8); }, R = (id: string, tint: number, box: number[][], spread = 0) => { const rig = svyfRig(ctx, id, tint, SVYF_BIG, spread), s = svyfShadow(box); s.mesh.scale.setScalar(SVYF_BIG); root.add(rig.mesh, s.mesh); return { rig, s, put(x: number, z: number, yaw: number, odo: number, v: number, t: number, on = true) { rig.mesh.visible = s.mesh.visible = on; if (!on) return; rig.pose(x, z, yaw, odo, v, t); s.turn(yaw); s.mesh.position.set(x, 0, z); s.mesh.rotation.y = yaw; } }; };
  const bus = R("omnibus", 1, svyfBox(-4, 1.4, 0.7, 3.9, 1), 0.16), cab = R("hansom", 0, [...svyfBox(-1.9, 0.4, 0.8, 2.3, 0.75), ...svyfBox(0.9, 2.3, 0.9, 1.6, 0.25)]), dray = R("dray", 0, svyfBox(-3.9, 0.9, 0.8, 2.2, 1)), coal = R("coalcart", 0, svyfBox(-2.3, 0.4, 0.8, 1.9, 0.85)), fly = R("growler", 1, svyfBox(-2.2, 0.6, 0.6, 2.3, 0.85)), rider = R("horseback", 1, svyfBox(-0.8, 0.8, 0.8, 2.4, 0.25)), wheel = R("pennyfarthing", 2, svyfBox(-0.6, 0.7, 0.1, 2.2, 0.08));
  return {
    root, spotAt, hound, cat, folk: () => crowd.all.map((a) => a.pose.hip), solids: () => [...near.solids, ...hound.solids, ...cat.solids, { name: "flower barrow", solids: barrow.solids }, { name: "rolled carpet", solids: carpet.solids }, { name: "omnibus and its horses", solids: bus.rig.solids }, { name: "cab and its horse", solids: cab.rig.solids }, { name: "dray", solids: dray.rig.solids }, { name: "growler", solids: fly.rig.solids }, { name: "penny-farthing", solids: wheel.rig.solids }, { name: "coal cart", solids: coal.rig.solids }],
    frame(t: number, eye?: THREE.Vector3) {
      [sx, sz] = spotAt(t); carpet.frame(t); near.frame(t, eye); crowd.frame(t, eye); hound.root.visible = !eye || Math.abs(eye.x + 11.7) < 30; hound.frame(t, sx, sz); cat.frame(t, sx, sz); const seen = (x: number) => !eye || t > 8 && Math.abs(x - eye.x) < 44 && x < eye.x + 6;
      const bx = svyfBusX(t), cz = cabZ(t), fx = svyfFlyX(t), dx = svyfDrayX(t), wx = svyfWheelX(t), rx = -19 - 2.3 * (t - 11); bus.put(bx, 2.1, 0, bx + 200, 1.7, t, !eye || t > 8 && bx < eye.x + 7 && Math.abs(bx - eye.x) < 60); cab.put(horse.x - 0.02, horse.z + 1.36 * SVYF_BIG + cz, Math.PI / 2, 20 - cz, (cabZ(t - 0.02) - cabZ(t + 0.02)) / 0.04, t, seen(horse.x)); dray.put(dx, 3.45, 0, dx + 200, 2.2, t, !eye || t > 9.4 && dx < eye.x + 6); coal.put(-28.5, -3.75, Math.PI, 0, 0, t, seen(-28.5));
      fly.put(fx, 3.55, 0, fx + 200, 1.9, t, seen(fx)); rider.put(rx, -3.3, Math.PI, 2.3 * t, 2.3, t, seen(rx) && t > 9.4); wheel.put(wx, 4.3, 0, wx + 200, 3.4, t, seen(wx) && t > 9.4);
    },
  };
}

const svyfSubject: Subject = {
  about: "the truck drives out of a gatehouse as high as a man's chest into a street of ordinary size, stays as small as it looked, and goes in and out among the people and the traffic: cam=above looks on from high up (x= where), from= starts the clip that many seconds in, swap=0 and swap=1 keep the truck large or small throughout, mask=1 draws the truck in one bright colour and mask=2 draws it over everything",
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); svgrMaterials(ctx);
    const root = new THREE.Group(), count = svykCount(ctx, "svyfeet"), T0 = num(p, "from", 0), town = svyfTown(ctx), own = svyfOwn(ctx), big = new THREE.Group(), life = svyfLife(ctx); big.add(town.root, svyfLittle(ctx), life.root); root.add(big, svyfHouse(ctx, town.setts), own.root, svgrSkyDome());
    const way = svykWay(Array.from({ length: 290 }, (_, i): [number, number] => svyfRoad(i * 1.5, SVYF_LANE))), T = svykTruck(way), body = new THREE.Group(), dark = svyfShadow(SVYF_CORNERS); body.add(T.truck.root, dark.mesh); root.add(body);
    const bigX = (SVYF_REAR - SVYF_EX) / SVYF_S + SVYF_EX, at0 = svyfOn(way, bigX, -SVYF_LANE), mask = p.mask ? new THREE.MeshBasicMaterial({ color: 0xff00ff, depthTest: p.mask !== "2", fog: false }) : null;
    let now = 0; const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let fov = 40;
    return {
      root, focus: new THREE.Vector3(0, 1, 0), size: 10, ground: false, sky: SVGR_SKY.day,
      frame(t0, shot) {
        const t = now = t0 + T0; fov = svyfShoot(t, eye, aim); const small = p.swap ? p.swap === "1" : t >= SVYF_TS - 1e-6, k = small ? SVYF_S : 1, dBig = at0 + SVYF_V * (t - SVYF_TS), P = svyfPlace(svyfAt(t)); if (!small) { const [x, z] = way.at(dBig), [bx, bz] = way.at(dBig - 0.6), [fx, fz] = way.at(dBig + 2.4), l = Math.hypot(fx - bx, fz - bz); P.x = x; P.z = z; P.hx = (fx - bx) / l; P.hz = (fz - bz) / l; P.y = svyfFloor(x); P.yaw = Math.atan2(-P.hz, P.hx); P.rise = svyfFloor(x + P.hx * 4) - P.y; }
        T.kit.paintLiveries(); T.truck.setPose(0, 0, 0); T.truck.distance = at0 + (t < SVYF_TS ? SVYF_V * (t - SVYF_TS) : (svyfAt(t) - SVYF_D0) / SVYF_S); T.truck.speed = SVYF_V; T.truck.headlights = false; T.truck.update(0, t); dark.turn(P.yaw); body.scale.setScalar(k); body.position.set(P.x, P.y, P.z); body.rotation.set(0, P.yaw, Math.atan2(P.rise, 4 * k), "YXZ"); body.traverse((o) => { o.frustumCulled = false; if (mask && o instanceof THREE.Mesh && o !== dark.mesh) { o.material = mask; o.renderOrder = 50; } });
        const still = shot.params.cam && shot.params.cam !== "take"; own.root.visible = !!still || svyfAt(t) > SVYF_BEND - 8; if (own.root.visible) own.frame(t); big.visible = !!still || eye.z > -SVYF_FRONT; if (big.visible) life.frame(t, still ? undefined : eye); town.back.visible = !!still || t < 12;
        svgrLight(ctx, num(shot.params, "night", 0), ctx.scene); const f = ctx.scene.fog as THREE.Fog, q = svykMix(1, SVYF_S, svykEase((-SVYF_FRONT + 1.6 - eye.z) / 3)); f.near *= q; f.far *= q; count(t);
        if (p.log) ctx.sys.log(`svyfeet eye ${t.toFixed(2)} ${eye.x.toFixed(3)} ${eye.y.toFixed(3)} ${eye.z.toFixed(3)} truck ${P.x.toFixed(2)} ${P.z.toFixed(2)}`);
      },
      camera(cam, shot) {
        cam.up.set(0, 1, 0); fov = svyfShoot(now, eye, aim);
        if (shot.params.cam === "above") { const X = num(p, "x", -4.5); cam.position.set(X + 4, 7, 7); cam.lookAt(X, 0, 0.5); cam.fov = 50; cam.near = 0.3; return true; }
        cam.position.copy(eye); cam.lookAt(aim); cam.fov = fov; cam.near = svykMix(0.3, 0.05, svykEase((now - 6) / 1.5)); return true;
      },
    };
  },
};
export const SUBJECTS_SVYFEET: Record<string, Subject> = { svyfeet: svyfSubject };
