// What the buildings of Otherwise are drawn with, that they call too often to be drawn from a table (docs/building-tables.md). Their designs are in
// src_world/designs/surreal/.

import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import type { Building, Flank } from "../streetbuild.ts";
import { fpart, frontRect } from "../citykit.ts";
import { lerpColor } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { CURB_H } from "../grid.ts";
import { solidMass } from "../placed.ts";
import { frontPt } from "../shapes.ts";
import { entryCut, entryOf } from "../streetdoors.ts";

// ---- the colours ----------------------------------------------------------------------------------
// The town's sober paints. Sky blue (surreal-walls.ts SURREAL_SKY), cloud and apple belong only to what is impossible.
export const SURREAL_INK = {
  rose: 0x8d6a5e, grey: 0xb0a898, putty: 0xcfc4ac, blue: 0x7f8a94, ochre: 0xb59a68, umber: 0x63504a,       // walls of the Rows
  lime: 0xbdb49e, bronze: 0x4a4234, pane: 0x3b4043, gloom: 0x2e2b28,                                        // the Returns' stone, metal, glass and shade
  sand: 0xc9a873, clay: 0xb0824a, rust: 0x7a4632,                                                            // walls of the Slackworks
  chalk: 0xe0d9c8, lead: 0x5b6066, slate: 0x43484f, step: 0xb4ae9f, pot: 0x86695a, iron: 0x2b3034, brass: 0xb59a68,
  green: 0x26362f, oxblood: 0x5a2a28, navy: 0x2f333a, wood: 0x7c5f3e, woodPale: 0x9a7a52, woodDark: 0x5c452f,   // doors, blinds and furniture
  flag: 0x9d998b, kerb: 0xb5af9f, yard: 0x6f695c,
  cloud: 0xffffff, apple: 0x7fa83a,
};
export const SURREAL_DOORS = [SURREAL_INK.green, SURREAL_INK.oxblood, SURREAL_INK.navy], SURREAL_ROOFS = [0x43484f, 0x4b5057, 0x3e4147];
export const OW_WINDOW = -5, OW_ROOM = -6, OW_LAMP = -2, OW_SKY = -9, OW_EVENING = -10;   // tags (surreal-walls.ts): a window lit amber after dark, a lit room, a lamp's glass, noon sky, and the evening in a hole, whose aux.xy is the place on it

// ---- frames ---------------------------------------------------------------------------------------
// A frame is 12 numbers, three rows of four, as a matrix is written: it takes a point of its own to where that is outside it.
export type OwM = readonly number[];
export type OwP = readonly [number, number, number];
export const owClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), owMix = (a: number, b: number, u: number) => a + (b - a) * u, owMod = (a: number, n: number) => ((a % n) + n) % n;
export const owEase = (v: number) => { const c = owClamp(v); return c * c * (3 - 2 * c); };
export const owAxes = (o: OwP, x: OwP, y: OwP, z: OwP): OwM => [x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2]];
export const owShift = (x: number, y: number, z: number): OwM => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const owSize = (x: number, y = x, z = x): OwM => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
export const owTurn = (axis: "x" | "y" | "z", a: number): OwM => { const c = Math.cos(a), s = Math.sin(a); return axis === "x" ? [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0] : axis === "y" ? [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0] : [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
export function owMul(...Ms: OwM[]): OwM {
  return Ms.reduce((A, B) => { const o: number[] = []; for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) o.push(A[r] * B[c] + A[r + 1] * B[4 + c] + A[r + 2] * B[8 + c] + (c === 3 ? A[r + 3] : 0)); return o; });
}
export const owPoint = (M: OwM, x: number, y: number, z: number): [number, number, number] => [M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]];
// Draws in the frame M.
export function owIn(b: Batch, M: OwM, draw: () => void) {
  const n0 = b.mark(); draw(); const v = b.view(), P = v.pos, N = v.nrm;
  for (let i = n0 * 3; i < v.count * 3; i += 3) {
    const [x, y, z] = owPoint(M, P[i], P[i + 1], P[i + 2]), a = N[i], c = N[i + 1], e = N[i + 2], p = M[0] * a + M[1] * c + M[2] * e, q = M[4] * a + M[5] * c + M[6] * e, r = M[8] * a + M[9] * c + M[10] * e, l = Math.hypot(p, q, r) || 1;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = p / l; N[i + 1] = q / l; N[i + 2] = r / l;
  }
}
// A building's lot as a frame of its own: x runs along the front from 0 to W, seen from the street from left to right, y is up, the front is at z = 0 and faces +z, and the lot
// reaches back to -b.d. A drawing of width W stands in the middle of the lot. `draw` is given where the lot's door is along x.
const owPlace = (b: Building, W: number) => {
  const mid = (b.a0 + b.a1) / 2, [ox, oz] = frontPt(b.side, mid, b.n0), [qx, qz] = frontPt(b.side, mid, b.n0 - 1), rot = Math.atan2(qx - ox, qz - oz), c = Math.cos(rot), e = Math.sin(rot), [ax, az] = frontPt(b.side, mid + 1, b.n0);
  return { ox: ox - c * W / 2, oz: oz + e * W / 2, rot, way: (ax - ox) * c - (az - oz) * e > 0 ? 1 : -1 };
};
// (`way` is 1 where x runs as the block side's own a does, and -1 where it runs against it.)
export function owLot(b: Building, s: Batch, W: number, draw: (door: number, way: number) => void) {
  const at = owPlace(b, W), n0 = s.mark(); draw(W / 2 + at.way * (b.door - (b.a0 + b.a1) / 2), at.way); s.transformFrom(n0, at);
}
// The frame that takes what is drawn on the block's side, as the Rows' own houses are, into that of the lot.
export function owFromSide(b: Building, W: number): OwM { const { ox, oz, rot } = owPlace(b, W), c = Math.cos(rot), e = Math.sin(rot); return [c, 0, -e, e * oz - c * ox, 0, 1, 0, 0, e, 0, c, -e * ox - c * oz]; }
// What is seen of a building's own entrance from afar, where streetdoors.ts drawEntry is left out: a plain leaf. It lies behind the real one, in a recess
// wide enough that nobody sees past it into the house, or 1.8 cm behind it on the wall.
export function owDoorFar(s: Batch, b: Building) {
  const E = entryOf(b), C = entryCut(b); if (!E) return;
  const leaf = E.look === 1 || E.look === 4 ? SURREAL_INK.pane : b.accent;   // (a glass door, or one in the building's colour)
  if (C) fpart(s, "F", b.side, Math.max(b.a0 + 0.05, b.door - E.lane - C.d), Math.min(b.a1 - 0.05, b.door + E.lane + C.d), CURB_H, C.y1, E.n + 0.08, E.n + 0.2, lerpColor(leaf, SURREAL_INK.chalk, 0.2));
  else fpart(s, "F", b.side, b.door - E.half + 0.01, b.door + E.half - 0.01, E.sill + 0.02, E.sill + E.h - 0.02, E.n - 0.02, E.n + 0.1, leaf);
}
// Says that the lot is filled up to `top` m, so that what stands behind it is not drawn (placed.ts solidMass). A building that can be seen through does not say it.
export function owSolid(b: Building, top: number) {
  const r = frontRect(b.side, b.a0, b.a1, b.n0 + 0.1, b.n0 + b.d); solidMass([[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], 0.15, top); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top };
}
// The lot's two ends in that frame, from left to right.
export const owEnds = (b: Building): [Flank, Flank] => { const [ax, az] = frontPt(b.side, 1, 0), [ox, oz] = frontPt(b.side, 0, 0), [qx, qz] = frontPt(b.side, 0, -1); return (ax - ox) * (qz - oz) - (az - oz) * (qx - ox) > 0 ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]]; };
export function owTag(b: Batch, tag: number, draw: () => void) { const was = b.aux.z; b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, was); }
export function owQuad(b: Batch, p: OwP, q: OwP, r: OwP, s: OwP, c: number, face: OwP) { b.tri(...p, ...q, ...r, c, face, true); b.tri(...p, ...r, ...s, c, face, true); }

// ---- what has gone soft ---------------------------------------------------------------------------
// A surface of nu by nv cells through at(u, v), u and v from 0 to 1, shaded smooth. Its middle faces the way of `face`. `color` may be a function of a cell's middle.
export function owSheet(b: Batch, nu: number, nv: number, at: (u: number, v: number) => OwP, color: number | ((u: number, v: number) => number), face: OwP) {
  const W = nu + 1, P: OwP[] = [], N: OwP[] = [], id = (i: number, j: number) => Math.max(0, Math.min(nv, j)) * W + Math.max(0, Math.min(nu, i)), from = b.mark(), order: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const along = (k: number) => owOn(P[id(i + 1, k)], P[id(i - 1, k)], -1); let d = along(j); if (Math.hypot(...d) < 1e-6) d = along(j ? j - 1 : 1);   // (a pole, whose whole row is one point)
    N.push(owUnit(owCross(d, owOn(P[id(i, j + 1)], P[id(i, j - 1)], -1))));
  }
  const way = owDot(N[id(nu >> 1, nv >> 1)], face) < 0 ? -1 : 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const c = typeof color === "number" ? color : color((i + 0.5) / nu, (j + 0.5) / nv), q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
    for (const [x, m, n] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const [y, z] = way < 0 ? [n, m] : [m, n], f = owCross(owOn(P[y], P[x], -1), owOn(P[z], P[x], -1)); if (Math.hypot(...f) < 1e-7) continue;
      b.tri(...P[x], ...P[y], ...P[z], c, f, true); order.push(x, y, z);
    }
  }
  if (b.mark() === from) return; const v = b.view(); order.forEach((k, i) => v.nrm.set([N[k][0] * way, N[k][1] * way, N[k][2] * way], (from + i) * 3));
}
// A ball, or an egg or a cushion with half sizes of its own.
export const owBall = (b: Batch, c: OwP, r: OwP, color: number, nu = 10, nv = 6) => owSheet(b, nu, nv, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI; return [c[0] + r[0] * Math.cos(e) * Math.cos(a), c[1] + r[1] * Math.sin(e), c[2] + r[2] * Math.cos(e) * Math.sin(a)]; }, color, [-1, 0, 0]);
// A box between two corners whose faces are cut into cells of at most `step` m, so that it can bend. `mask` is that of Batch.boxFaces.
export function owBlock(b: Batch, p: OwP, q: OwP, color: number, step = 1e3, mask = 63) {
  const lo = p.map((x, i) => Math.min(x, q[i])), hi = p.map((x, i) => Math.max(x, q[i]));
  for (let k = 0; k < 3; k++) for (const neg of [0, 1]) {
    if (!(mask >> (k * 2 + neg) & 1)) continue;
    const a = (k + 1) % 3, c = (k + 2) % 3, na = Math.max(1, Math.ceil((hi[a] - lo[a]) / step - 1e-6)), nc = Math.max(1, Math.ceil((hi[c] - lo[c]) / step - 1e-6)), face: [number, number, number] = [0, 0, 0]; face[k] = neg ? -1 : 1;
    const at = (i: number, j: number): OwP => { const r: [number, number, number] = [0, 0, 0]; r[k] = neg ? lo[k] : hi[k]; r[a] = lo[a] + (hi[a] - lo[a]) * i / na; r[c] = lo[c] + (hi[c] - lo[c]) * j / nc; return r; };
    for (let i = 0; i < na; i++) for (let j = 0; j < nc; j++) owQuad(b, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), color, face);
  }
}
// Bends what `draw` adds: f takes a point to its place, once for each corner however many triangles meet in it.
export function owBend(b: Batch, f: (x: number, y: number, z: number) => OwP, draw: () => void) {
  const n0 = b.mark(); draw(); const v = b.view(), P = v.pos, seen = new Map<string, OwP>();
  for (let o = n0 * 3; o < v.count * 3; o += 9) {
    const T: OwP[] = []; for (let i = o; i < o + 9; i += 3) { const k = `${Math.round(P[i] * 1e3)},${Math.round(P[i + 1] * 1e3)},${Math.round(P[i + 2] * 1e3)}`; let q = seen.get(k); if (!q) seen.set(k, q = f(P[i], P[i + 1], P[i + 2])); T.push(q); P.set(q, i); }
    const n = owUnit(owCross(owOn(T[1], T[0], -1), owOn(T[2], T[0], -1))); for (let i = o; i < o + 9; i += 3) v.nrm.set(n, i);
  }
}
// Draws the mirror image, about the middle of a lot W wide. What moves cannot be drawn in it.
export function owMirror(b: Batch, W: number, draw: () => void) {
  const n0 = b.mark(); draw(); const v = b.view(), aux = v.aux;
  for (let o = n0 * 3; o < v.count * 3; o += 9) {
    for (let i = o; i < o + 9; i += 3) { v.pos[i] = W - v.pos[i]; v.nrm[i] = -v.nrm[i]; if (aux) aux[i] = -aux[i]; }
    for (const A of [v.pos, v.nrm, v.col, aux]) if (A) for (let i = o + 3; i < o + 6; i++) { const t = A[i]; A[i] = A[i + 3]; A[i + 3] = t; }
  }
}
// n + 1 points, evenly apart, along a smooth line through P.
export const owCurve = (P: readonly OwP[], n: number): [number, number, number][] => new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), false, "centripetal").getSpacedPoints(n).map((p) => [p.x, p.y, p.z]);

// ---- what moves -----------------------------------------------------------------------------------
// A moving part is drawn in a frame of its own, which runs through a loop that is worked out once and kept as a list of frames, a **track**. The board's GPU
// reads it (surreal-moving.ts), so that every part of a block is drawn in one call and where each is depends on the scene's time alone. Two buildings that move alike share a
// track, by its name.
// `way` says that the shader does more with its parts than put them in their frames: see OW_WAYS.
export interface OwTrack { id: number; parts: number; frames: number; loop: boolean; way: number; data: Float32Array }
// The ways in which a part is drawn that is no rigid thing. A **ball** is a block that becomes a ball as its frame shrinks: aux.x is the ball's radius there. The **gateway** and the **mill** are pictures
// that hold from wherever the eye is, whose points each move along their own line from it (surreal-moving.ts has them, and OW_GATE and OW_MILL their sizes).
export const OW_WAYS = { frame: 0, ball: 1, gate: 2, mill: 3 };
export const OW_SHRINK = 0.36;   // how much smaller a block of the tower that comes apart is when it is right out
// m: the gateway's plane, its left post's own x, and how near the eye comes before that post stops moving; the lintel's foot; how far the triangle hangs under it, and the eye's distances over which it folds up.
export const OW_GATE = { x: -2, far: 17, hold: 28, y: 17.1, tip: 12.4, fold: [29, 41] };
// How much up a metre away counts as in the mill's picture, how deep it stands, how far it is set back, and how far its middle is from the pool's.
export const OW_MILL = { K: 0.44, deep: 0.26, back: -6, u: -1.1 };
export const OW_FLOOD = -7, OW_WATER = -12, OW_FALL = -13, OW_WHEEL = -14, OW_CLOUD = -15;   // more tags, for moving parts alone: stone that is lit from below after dark, the mill's running and falling water, its wheel, and white water and clouds
const OW_TRACKS = new Map<string, OwTrack>();
export const owTracks = (): OwTrack[] => [...OW_TRACKS.values()];
export const OW_KIND = 10, OW_HOUR = 3600;   // the kind that Batch.moving holds for these, and the clock's length (s): every loop fits into it a whole number of times
// The track of that name, whose `parts` parts stand at `pose(u)`, u from 0 to 1 through the loop. Unless `loop` is set, its end does not run on into its start.
export function owTrack(name: string, parts: number, frames: number, pose: (u: number) => readonly OwM[], loop = true, way = OW_WAYS.frame): OwTrack {
  const old = OW_TRACKS.get(name); if (old) return old;
  const T: OwTrack = { id: OW_TRACKS.size, parts, frames, loop, way, data: new Float32Array(parts * frames * 12) };
  for (let f = 0; f < frames; f++) pose(f / frames).forEach((M, p) => T.data.set(M as number[], (p * frames + f) * 12));
  OW_TRACKS.set(name, T); return T;
}
// Draws a part of the track T, which it goes through once in `secs`, `phase` of a loop ahead (0 to 1).
export function owPart(s: Batch, T: OwTrack, part: number, secs: number, phase: number, draw: () => void) {
  // (The first triangle has no area. It carries the building's place and its x axis through every frame that it is drawn in.)
  const from = s.mark(); s.tri(0, 0, 0, 1, 0, 0, 0, 0, 0, 0); const held = s.moving.length; draw(); s.moving.length = held;
  s.moving.push({ from, to: s.mark(), carrier: from, kind: OW_KIND, amount: T.id * 16 + part, turns: Math.max(1, Math.round(OW_HOUR / secs)), phase: owMod(phase, 1) });
}
// Draws in a tone of its own from every side, as something lit by a lamp inside: every face takes the light that a level one does, times `tone` of its place and the way it looks.
export function owEven(b: Batch, draw: () => void, tone: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number = () => 1) {
  const n0 = b.mark(); draw(); const v = b.view(), P = v.pos, N = v.nrm, C = v.col;
  for (let i = n0 * 3; i < v.count * 3; i += 3) { const k = tone(P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]); C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; N[i] = N[i + 2] = 0; N[i + 1] = 1; }
}
// One part with a track of its own.
export function owMove(s: Batch, name: string, secs: number, frames: number, pose: (u: number) => OwM, draw: () => void, phase = 0, loop = true) { owPart(s, owTrack(name, 1, frames, (u) => [pose(u)], loop), 0, secs, phase, draw); }

// ---- the figures ----------------------------------------------------------------------------------
// A figure faces +x, with +z to the right. Lengths are for one of size 1, about 1.8 m tall. It walks in a **footing**, a frame whose y is the figure's own up, so that the same
// walk serves on a floor, a ceiling or a wall. Its nine parts are the body, then a left and a right one of each of the thighs, shins, shoes and arms.
const OW_LEG = { thigh: 0.42, shin: 0.4, ankle: 0.08, hip: 0.865 }, OW_REACH = OW_LEG.thigh + OW_LEG.shin - 0.004, OW_PARTS = 9;
export const OW_PACE = 1.75, OW_STRIDE = 0.62;   // steps a second, and m for each step
export interface OwFoot { x: number; y: number; z: number; yaw: number; free: number }   // where the sole's middle is, and how far it is into its swing (0 to 1), 0 while planted
export interface OwStep { x: number; y: number; z: number; yaw: number; size: number }    // a place on a walk: where a step falls, the way it faces, and the walker's size there
export type OwLine = (n: number) => OwStep;
export interface OwLook { coat: number; legs: number; hat: number; band: number; woman?: boolean }
export const OW_LOOKS: OwLook[] = [{ coat: 0x2a2c33, legs: 0x1f2025, hat: 0x131417, band: 0x5a2a28 }, { coat: 0x4a4640, legs: 0x2b2c31, hat: 0x1c1a19, band: 0x24324a }, { coat: 0x5f3a36, legs: 0x3a3330, hat: 0x33262a, band: 0x2b2624, woman: true }];
function owTaper(b: Batch, y0: number, d0: number, w0: number, y1: number, d1: number, w1: number, c: number, ends = true) {
  const P = (y: number, d: number, w: number): OwP[] => [[d / 2, y, -w / 2], [d / 2, y, w / 2], [-d / 2, y, w / 2], [-d / 2, y, -w / 2]], A = P(y0, d0, w0), B = P(y1, d1, w1), n: OwP[] = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]];
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; owQuad(b, A[i], A[k], B[k], B[i], c, n[i]); }
  if (ends) { owQuad(b, A[0], A[1], A[2], A[3], c, [0, -1, 0]); owQuad(b, B[0], B[1], B[2], B[3], c, [0, 1, 0]); }
}
function owBody(b: Batch, part: number, L: OwLook) {
  const y = (v: number) => v - 0.86, skin = 0xe0ac86, S = OW_LEG;
  if (part === 1 || part === 2) owTaper(b, -S.thigh - 0.02, 0.13, 0.13, 0.03, 0.17, 0.16, L.legs, false);
  else if (part === 3 || part === 4) owTaper(b, -S.shin - 0.02, 0.11, 0.11, 0.03, 0.135, 0.13, L.legs, false);
  else if (part === 5 || part === 6) b.box(0.045, 0.045, 0, 0.29, 0.09, 0.12, 0x141416);
  else if (part > 6) { owTaper(b, -0.5, 0.11, 0.11, 0.05, 0.14, 0.13, L.coat); b.box(0.01, -0.55, 0, 0.09, 0.12, 0.08, skin); }
  else {
    if (L.woman) { owTaper(b, y(0.4), 0.42, 0.5, y(1.03), 0.25, 0.36, L.coat); owTaper(b, y(1.03), 0.25, 0.36, y(1.47), 0.22, 0.42, L.coat); b.box(0, y(1.03), 0, 0.28, 0.07, 0.39, L.band); }
    else { owTaper(b, y(0.5), 0.38, 0.5, y(1.03), 0.28, 0.42, L.coat); owTaper(b, y(1.03), 0.28, 0.42, y(1.48), 0.23, 0.47, L.coat); b.box(0.13, y(1.36), 0, 0.03, 0.22, 0.13, SURREAL_INK.chalk); b.box(0.148, y(1.34), 0, 0.02, 0.2, 0.045, L.band); }
    b.box(0, y(1.62), 0, 0.2, 0.32, 0.19, skin); b.box(-0.045, y(1.68), 0, 0.17, 0.2, 0.215, 0x3a2c22);
    if (L.woman) { b.cyl(0, y(1.77), 0, 0.22, 0.03, L.hat, 9); b.cyl(0, y(1.85), 0, 0.15, 0.15, L.hat, 9); } else { b.cyl(0, y(1.78), 0, 0.22, 0.03, L.hat, 8); b.lathe("owBowler", [[1, 0], [1, 0.45], [0.8, 0.8], [0, 1]], 0, y(1.79), 0, 0.158, 0.2, L.hat, 8); }
  }
}
export const owDot = (a: OwP, b: OwP) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], owOn = (a: OwP, b: OwP, k: number): OwP => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const owUnit = (a: OwP): OwP => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, owCross = (a: OwP, b: OwP): OwP => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// The nine frames of a figure of size s: its hips' middle, its turn, its lean, its two feet and how far each arm is swung forward.
export function owPose(hip: OwP, yaw: number, s: number, lean: number, feet: readonly OwFoot[], arms: readonly [number, number]): OwM[] {
  const fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = -fz, rz = fx, front: OwP = [fx, 0, fz], out: OwM[] = [];
  const turn = (y: number, tilt: number, at: OwP) => owMul(owShift(...at), owTurn("y", y), owTurn("z", tilt), owSize(s));
  // A bone from a to c, its front toward `front`.
  const bone = (a: OwP, c: OwP): OwM => { const Y = owUnit(owOn(a, c, -1)), X = owUnit(owOn(front, Y, -owDot(Y, front))); return owMul(owAxes(a, X, Y, owCross(X, Y)), owSize(s)); };
  out[0] = turn(yaw, -lean, hip);
  for (const i of [0, 1]) {
    const k = i ? 1 : -1, f = feet[i], a: OwP = [hip[0] + rx * k * 0.1 * s, hip[1], hip[2] + rz * k * 0.1 * s], l1 = OW_LEG.thigh * s, l2 = OW_LEG.shin * s; let c: OwP = [f.x, f.y + OW_LEG.ankle * s, f.z]; const d = owOn(c, a, -1), far = Math.hypot(...d), len = Math.min(far, l1 + l2 - 1e-3), u = owUnit(d);
    if (len < far) c = owOn(a, u, len);
    // (The knee goes forward by what the leg has to spare.)
    const along = (l1 * l1 - l2 * l2 + len * len) / (2 * len), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)), pole = owOn(front, u, -owDot(u, front)), knee = owOn(owOn(a, u, along), Math.hypot(...pole) < 1e-3 ? front : owUnit(pole), off);
    out[1 + i] = bone(a, knee); out[3 + i] = bone(knee, c); out[5 + i] = turn(f.yaw, 0, [c[0], c[1] - OW_LEG.ankle * s, c[2]]);
    const y = 0.54 * s, e = Math.sin(lean) * y; out[7 + i] = turn(yaw, arms[i], [hip[0] + fx * e + rx * k * 0.285 * s, hip[1] + y * Math.cos(lean), hip[2] + fz * e + rz * k * 0.285 * s]);
  }
  return out;
}
// A figure n steps along a line. Even steps are the left foot's. A foot stays where it is planted from 0.6 of a step before the body is over it to 0.6 after.
export function owWalk(line: OwLine, n: number): OwM[] {
  const feet: OwFoot[] = [], here = line(n), s = here.size;
  for (const i of [0, 1]) {
    const m = 2 * Math.floor((n + 0.6 - i) / 2) + i, q = owClamp((n - m - 0.6) / 0.8), A = line(m), B = line(m + 2), side = (i ? 1 : -1) * 0.1, e = owEase(q), up = B.y > A.y + 0.01 ? owEase(q * 1.9) : owEase((q - 0.35) / 0.65);
    const at = (p: OwStep): OwP => [p.x + Math.sin(p.yaw) * side * p.size, p.y, p.z + Math.cos(p.yaw) * side * p.size], a = at(A), c = at(B), turn = owMod(B.yaw - A.yaw + Math.PI, 2 * Math.PI) - Math.PI;
    feet.push({ x: owMix(a[0], c[0], e), y: owMix(a[1], c[1], up) + Math.sin(Math.PI * q) * 0.09 * s, z: owMix(a[2], c[2], e), yaw: A.yaw + turn * e, free: q });
  }
  // The hips go as high as the planted legs let them.
  const m = Math.floor(n), f = n - m, y0 = line(m).y, y1 = line(m + 1).y, rx = Math.sin(here.yaw), rz = Math.cos(here.yaw); let hip = owMix(y0, y1, y1 > y0 ? owEase((f - 0.45) / 0.55) : owEase(f / 0.6)) + OW_LEG.hip * s;
  feet.forEach((g, i) => { const k = (i ? 1 : -1) * 0.1 * s, h = Math.hypot(here.x + rx * k - g.x, here.z + rz * k - g.z), r = OW_REACH * s; hip = Math.min(hip, g.y + OW_LEG.ankle * s + Math.sqrt(Math.max(0.05 * s * s, r * r - h * h)) + 3 * Math.min(g.free, 1 - g.free) * s); });
  const swing = 0.45 * Math.cos(Math.PI * n); return owPose([here.x, hip, here.z], here.yaw, s, 0.05, feet, [-swing, swing]);
}
// A way that somebody walks: where each step falls, and how many steps there are before it begins again. `open` marks one whose end is out of sight and does not run on into its start.
export interface OwWay { line: OwLine; steps: number; open?: boolean }
// A walk to and fro along x from x0 to x1, at depth z, with a turn on the spot at each end. It comes back `wide` nearer than it went.
export function owPacing(x0: number, x1: number, z: number, y: number, size: number, wide = 0): OwWay {
  const n = Math.max(2, Math.round((x1 - x0) / (OW_STRIDE * size))), turn = 3, all = 2 * (n + turn);
  return { steps: all, line: (s) => {
    const u = owMod(s, all), back = u >= n + turn, v = back ? u - n - turn : u, w = Math.min(1, v / n), k = owClamp((v - n) / turn), yaw = (back ? Math.PI : 0) + Math.PI * k, e = owEase(k);
    return { x: back ? owMix(x1, x0, w) : owMix(x0, x1, w), y, z: z + wide * (back ? 1 - e : e), yaw, size };
  } };
}
// A walk along steps that are listed one by one. The walker faces the way from the step before to the step after.
export function owTrail(P: OwP[], size: number): OwWay {
  const N = P.length, at = (i: number) => P[owClamp(i, 0, N - 1)], way = P.map((_, i) => { const a = at(i - 1), c = at(i + 1); return Math.atan2(-(c[2] - a[2]), c[0] - a[0]); });
  return { steps: N - 1, open: true, line: (s) => {
    const v = owClamp(s, 0, N - 1), i = Math.min(N - 2, Math.floor(v)), u = v - i, a = P[i], c = P[i + 1], turn = owMod(way[i + 1] - way[i] + Math.PI, 2 * Math.PI) - Math.PI;
    return { x: owMix(a[0], c[0], u), y: (u < 0.5 ? a : c)[1], z: owMix(a[2], c[2], u), yaw: way[i] + turn * u, size };
  } };
}
// (Five frames to a step fall on the moments at which a foot is lifted and put down.)
// Draws a figure that goes along the way for ever, in the footing F, `on` steps ahead. `name` is the way's own.
export function owWalker(s: Batch, name: string, look: number, F: OwM, way: OwWay, on: number, pace = OW_PACE) {
  const T = owTrack(name, OW_PARTS, way.steps * 5, (u) => owWalk(way.line, u * way.steps).map((M) => owMul(F, M)), !way.open);
  for (let p = 0; p < OW_PARTS; p++) owPart(s, T, p, way.steps / pace, on / way.steps, () => owBody(s, p, OW_LOOKS[look % OW_LOOKS.length]));
}
// Draws a figure that goes where the frame `pose` goes, and stands still in it as `body` has it.
export function owRider(s: Batch, name: string, secs: number, frames: number, look: number, body: readonly OwM[], pose: (u: number) => OwM, phase = 0) {
  owMove(s, name, secs, frames, pose, () => { for (let p = 0; p < OW_PARTS; p++) owIn(s, body[p], () => owBody(s, p, OW_LOOKS[look % OW_LOOKS.length])); }, phase);
}
// Draws a figure that does not move, in the footing F.
export function owFigure(s: Batch, look: number, F: OwM, body: readonly OwM[], parts = [0, 1, 2, 3, 4, 5, 6, 7, 8]) { for (const p of parts) owIn(s, owMul(F, body[p]), () => owBody(s, p, OW_LOOKS[look % OW_LOOKS.length])); }
// The frames of a figure that stands at x, z on the level y.
export function owStand(x: number, y: number, z: number, yaw: number, s = 1.1, arms: [number, number] = [0.05, 0.05]): OwM[] {
  const f = (k: number): OwFoot => ({ x: x + Math.sin(yaw) * k * s, y, z: z + Math.cos(yaw) * k * s, yaw: yaw - k, free: 0 }); return owPose([x, y + OW_LEG.hip * s, z], yaw, s, 0, [f(-0.12), f(0.12)], arms);
}
// Draws a clerk at work on the chair of a desk at x, z in the footing F: the hands move, and the rest is still.
export function owClerk(s: Batch, look: number, name: string, F: OwM, x: number, z: number, phase: number) {
  const at = (a: number) => owPose([x - 0.92, 0.6, z], 0, 1, 0.12, [-0.12, 0.12].map((k) => ({ x: x - 0.5, y: 0, z: z + k, yaw: 0, free: 0 })), [0.95 + a, 0.95 - a]);
  owFigure(s, look, F, at(0), [0, 1, 2, 3, 4, 5, 6]); const T = owTrack(name, 2, 12, (u) => { const P = at(0.12 * Math.sin(u * 2 * Math.PI)); return [owMul(F, P[7]), owMul(F, P[8])]; });
  for (const p of [0, 1]) owPart(s, T, p, 0.9, phase, () => owBody(s, 7 + p, OW_LOOKS[look % OW_LOOKS.length]));
}
// The i-th digit, in base 36, of a row of numbers written as text.
export const owDigit = (text: string, i: number) => parseInt(text[i], 36);
