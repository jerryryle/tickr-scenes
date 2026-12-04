// The helpers every street vignette shares (vignettes.ts, and the pop-up town's own in
// city-popup/popup-vignettes.ts): frontage frames on a block side, the cast's colours, where on
// the pavement a vignette may stand, and handing people over to the crowd.

import { hash2, pick } from "./rng.ts";
import type { Figures } from "./figure.ts";
import { HAIRS, PANTS, SHIRTS, SKINS } from "./bodies.ts";
import type { Body, V3 } from "./bodies.ts";
import type { CityPlan, District } from "./cityplan.ts";
import { CURB_H } from "./grid.ts";
import { TILE } from "./citygraph.ts";
import type { CityGraph, CNode, GPt } from "./citygraph.ts";
import { siteLayout } from "./facilities.ts";
import type { Adopt, Ctx, Vig, Vignettes } from "./vignettes.ts";
import { cityPavement } from "./cityprobes.ts";

// ---- frontage frames ----------------------------------------------------------------------------
// A block side is a face of the city graph (citygraph.ts): its frontage frame (a along the
// street from the node it leaves, n across from the back of the sidewalk) is the graph's. Block
// keys and side numbers (bx, bz, side) stay the plain, saveable reference; the graph resolves
// them. Positions past a face's ends (round a corner, across the street ahead) continue its line.
let VG: CityGraph | null = null;   // the graph of the city being stepped and drawn
export const graph = () => VG!;
export function setVigGraph(G: CityGraph) { VG = G; }
// The face of block (bx, bz) on side `side` (-1: none).
export function sideFace(G: CityGraph, bx: number, bz: number, side: number): number { const b = G.block(bx, bz); return b ? b.sides[side] ?? -1 : -1; }
// The block key and side number of a face.
export function faceRef(G: CityGraph, f: number): { bx: number; bz: number; side: number } { const b = G.blocks[G.faceBlock[f]]; return { bx: b.kx, bz: b.kz, side: b.sides.indexOf(f) }; }
// Whether face f exists and fronts a block of the city.
export function faceInCity(G: CityGraph, f: number) { const b = f < 0 ? -1 : G.faceBlock[f]; return b >= 0 && G.blocks[b].inCity; }
// A block of the city at or by (x, z), if any.
export function blockNear(G: CityGraph, x: number, z: number) { const b = G.blockAt(x, z) ?? G.nearestBlock(x, z); return b && b.inCity ? b : null; }
// The district round (x, z): its block's (or, off the city's blocks, the map tile's).
export function districtAt(plan: CityPlan, x: number, z: number): District {
  const b = plan.graph.blockAt(x, z) ?? plan.graph.nearestBlock(x, z);
  return b ? plan.district(b.kx, b.kz) : plan.district(Math.floor(x / TILE), Math.floor(z / TILE));
}
// The usable frontage of a face (where the corner's curb returns end), its middle, its length
// and the street's sidewalk width.
export interface Span { a0: number; a1: number; mid: number; len: number; kerb: number }
export function faceSpan(G: CityGraph, f: number): Span {
  const a0 = G.faceA0(f), a1 = G.faceA1(f);
  return { a0, a1, mid: (a0 + a1) / 2, len: G.faceLen(f), kerb: G.streets[f >> 1].kerb };
}
export const spanOf = (bx: number, bz: number, side: number) => faceSpan(graph(), sideFace(graph(), bx, bz, side));
export const _ga: GPt = { x: 0, z: 0, h: 0 }, _gb: GPt = { x: 0, z: 0, h: 0 };
// Where face f's line `n` across meets the next face's round the corner at its end: [a along f,
// a along the next face]. (A dead end, where the next face is the far side of the same street:
// the frontage ends.)
export function faceCorner(G: CityGraph, f: number, n: number): [number, number] {
  const g = G.nextFace(f), L = G.faceLen(f), p = G.facePt(f, L, n, _ga), q = G.facePt(g, 0, n, _gb);
  const dfx = Math.cos(p.h), dfz = -Math.sin(p.h), dgx = Math.cos(q.h), dgz = -Math.sin(q.h);
  const den = dfx * dgz - dfz * dgx;
  if (Math.abs(den) < 1e-3) return [G.faceA1(f) - n, G.faceA0(g) + n];
  const wx = q.x - p.x, wz = q.z - p.z;
  return [L + (wx * dgz - wz * dgx) / den, (wx * dfz - wz * dfx) / den];
}
// The face before f across the intersection at its start (the one whose line f continues).
export function faceBehind(G: CityGraph, f: number): number { const e = G.faceAcross(f ^ 1); return e < 0 ? -1 : e ^ 1; }
// (x, z) in face f's frame continued straight past its end (atEnd) or start.
function toFaceLine(G: CityGraph, f: number, x: number, z: number, atEnd: boolean): [number, number] {
  const a = atEnd ? G.faceLen(f) : 0, p = G.facePt(f, a, 0, _ga), fx = Math.cos(p.h), fz = -Math.sin(p.h), dx = x - p.x, dz = z - p.z;
  return [a + dx * fx + dz * fz, dx * Math.sin(p.h) + dz * Math.cos(p.h)];
}
// The crosswalk over the street ahead of someone walking along face f (fwd: with it, to the
// intersection at its end; else back to its start): the face on the far side (the next along
// the same line), and where its walkway begins (0.85 out from the frontage, 0.85 short of its
// corner) in f's frame. Null at the edge of town (no face across, or not the city's).
export function crossing(G: CityGraph, f: number, fwd: boolean): { to: number; a: number; n: number } | null {
  const h = fwd ? G.faceAcross(f) : faceBehind(G, f);
  if (!faceInCity(G, h)) return null;
  const q = G.facePt(h, fwd ? G.faceA0(h) - 0.85 : G.faceA1(h) + 0.85, -0.85, _gb), [a, n] = toFaceLine(G, f, q.x, q.z, fwd);
  return { to: h, a, n };
}
// The signal for walking on along f's street over that crosswalk: the node, and the phase of
// the traffic going the same way.
export function crossSignal(G: CityGraph, f: number, fwd: boolean): { node: CNode; phase: number } {
  const node = G.nodes[fwd ? G.dedgeTo(f) : G.dedgeFrom(f)];
  return { node, phase: node.phaseOf[G.armIndexIn(fwd ? f : f ^ 1)] };
}

export interface VFrame { f: number; ox: number; oz: number; fx: number; fz: number; rx: number; rz: number; h0: number; a0: number }
// A face's frame, with the heading (and a straight frame for toFront) taken at `aRef` along it.
export function frameOfFace(f: number, aRef?: number): VFrame {
  const G = graph(), a0 = aRef ?? G.faceLen(f) / 2, p = G.facePt(f, a0, 0, _ga), h0 = p.h;
  return { f, ox: p.x, oz: p.z, fx: Math.cos(h0), fz: -Math.sin(h0), rx: Math.sin(h0), rz: Math.cos(h0), h0, a0 };
}
export const frameOf = (bx: number, bz: number, side: number, aRef?: number) => frameOfFace(sideFace(graph(), bx, bz, side), aRef);
// Vignettes are laid out across a 3 m sidewalk (n from 0 at the building line to -3 at the kerb
// face, then the street): on a face whose sidewalk is wider or narrower, the sidewalk's part of n
// stretches to fit and the street's shifts with the kerb (`kn`; `nk` the other way).
const AUTH_KERB = 3;
export const kerbOf = (f: number) => graph().streets[f >> 1].kerb;
export const kn = (n: number, k: number) => (n >= 0 || k === AUTH_KERB ? n : n >= -AUTH_KERB ? n * k / AUTH_KERB : n + AUTH_KERB - k);
export const nk = (n: number, k: number) => (n >= 0 || k === AUTH_KERB ? n : n >= -k ? n * AUTH_KERB / k : n - AUTH_KERB + k);
export const P = (f: VFrame, a: number, n: number): [number, number] => { const p = graph().facePt(f.f, a, kn(n, kerbOf(f.f)), _ga); return [p.x, p.z]; };
const toFront = (f: VFrame, x: number, z: number): [number, number] => [f.a0 + (x - f.ox) * f.fx + (z - f.oz) * f.fz, nk((x - f.ox) * f.rx + (z - f.oz) * f.rz, kerbOf(f.f))];
// A door's n (kerbDoors, facilities: the face's own) in a vignette's authored frame.
export const doorN = (v: { bx: number; bz: number; side: number }, n: number) => nk(n, kerbOf(sideFace(graph(), v.bx, v.bz, v.side)));
// Someone handed on to the crowd (crowd.ts), whose n is the face's own.
export const adoptK = (V: Vignettes, p: Adopt) => { const f = sideFace(graph(), p.bx, p.bz, p.side); V.adopt?.(f < 0 ? p : { ...p, n: kn(p.n, kerbOf(f)) }); };
// Yaws: along +a, towards the street (-n), towards the buildings (+n).
export const along = (f: VFrame, dir = 1) => (dir > 0 ? f.h0 : f.h0 + Math.PI);
// The length of the polyline of n points at c[i0..] (x, z pairs).
export function ptsLen(c: number[], i0: number, n: number) {
  let L = 0;
  for (let i = i0 + 2; i < i0 + 2 * n; i += 2) L += Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]);
  return L;
}
// The point `back` metres short of the end of the polyline of n points at c[i0..] (x, z pairs),
// and the heading along it there: [x, z, h].
export function alongPts(c: number[], i0: number, n: number, back: number): [number, number, number] {
  for (let i = i0 + 2 * (n - 1); i > i0; i -= 2) {
    const x1 = c[i], z1 = c[i + 1], x0 = c[i - 2], z0 = c[i - 1], L = Math.hypot(x1 - x0, z1 - z0), h = Math.atan2(-(z1 - z0), x1 - x0);
    if (back <= L || i === i0 + 2) { const u = L > 0 ? Math.max(0, 1 - back / L) : 1; return [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, h]; }
    back -= L;
  }
  return [c[i0], c[i0 + 1], 0];
}
export const toStreet = (f: VFrame) => f.h0 + Math.PI / 2;
export const toBldg = (f: VFrame) => f.h0 - Math.PI / 2;
export const yawTo = (dx: number, dz: number) => Math.atan2(-dz, dx);

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ramp = (t: number, t0: number, t1: number) => clamp01((t - t0) / (t1 - t0));
export const vEase = (u: number) => u * u * (3 - 2 * u);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const Y0 = CURB_H;

export interface Cast { shirt: number; pants: number; skin: number; hair: number }
export function cast(r: () => number, c: number[]) { c.push(pick(r, SHIRTS), pick(r, PANTS), pick(r, SKINS), pick(r, HAIRS)); }
export const castAt = (v: Vig, i: number): Cast => ({ shirt: v.c[i * 4], pants: v.c[i * 4 + 1], skin: v.c[i * 4 + 2], hair: v.c[i * 4 + 3] });
// Someone in a crowd the vignette keeps drawing (a queue): colours from their number.
export function extra(v: Vig, i: number): Cast {
  const h = (s: number) => hash2(v.seed, i, s, 0x7e1);
  return { shirt: SHIRTS[Math.floor(h(1) * SHIRTS.length)], pants: PANTS[Math.floor(h(2) * PANTS.length)], skin: SKINS[Math.floor(h(3) * SKINS.length)], hair: HAIRS[Math.floor(h(4) * HAIRS.length)] };
}
export const day = (c: Ctx, h0 = 8, h1 = 18) => c.hour >= h0 && c.hour < h1;
export const wet = (c: Ctx) => c.w.rain > 0.3 || c.w.snow > 0.3;
export const city = (d: District, ...ok: District[]) => ok.includes(d);
// A free stretch of pavement on a block side: a in [a0, a1] (searched), the rect (len along,
// n0..n1 across) clear of furniture, other vignettes, crowd fixtures and anything the site uses.
// (By default a in the frontage's usable stretch, 4 m clear of the corners: on the old grid 13..47.)
export function freeSpot(V: Vignettes, c: Ctx, bx: number, bz: number, side: number, len: number, n0: number, n1: number, r: () => number, a0?: number, a1?: number): number | null {
  if (!sideOk(c, bx, bz, side)) return null;
  const sp = spanOf(bx, bz, side);
  a0 ??= sp.a0 + 4; a1 ??= sp.a1 - 4;
  const obs = cityPavement(c.probes, c.plan, bx, bz);
  for (let k = 0; k < 8; k++) {
    const a = a0 + len / 2 + r() * Math.max(0, a1 - a0 - len);
    let ok = true;
    const f = frameOf(bx, bz, side, a);
    for (const o of obs) {
      const [oa, on] = toFront(f, o.x, o.z);
      if (oa + o.r > a - len / 2 - 0.3 && oa - o.r < a + len / 2 + 0.3 && on + o.r > n0 && on - o.r < n1) { ok = false; break; }
    }
    if (ok && V.clashes(bx, bz, side, a - len / 2 - 1, a + len / 2 + 1, n0, n1)) ok = false;
    if (ok) return a;
  }
  return null;
}
// A side the street life may use: not where the truck stops, docks or parks.
export function sideOk(c: Ctx, bx: number, bz: number, side: number) {
  if (!c.plan.blockOf(bx, bz)?.inCity || c.busy.has(`${bx},${bz}`) || sideFace(c.plan.graph, bx, bz, side) < 0) return false;
  const site = siteLayout(c.plan, bx, bz);
  return site.kind === "kerb" || site.side !== side;
}
// Furniture of a kind (PK) on a block side, as frontage (a, n), 4 m clear of the corners.
export function furniture(c: Ctx, bx: number, bz: number, side: number, kind: number, V: Vignettes, len = 4): [number, number][] {
  if (!sideOk(c, bx, bz, side)) return [];
  const G = c.plan.graph, fc = sideFace(G, bx, bz, side), sp = faceSpan(G, fc), out: [number, number][] = [];
  for (const o of cityPavement(c.probes, c.plan, bx, bz)) {
    if (o.kind !== kind) continue;
    const [a, n] = G.toFace(fc, o.x, o.z);
    if (a > sp.a0 + 4 && a < sp.a1 - 4 && n < -1.5 && n > -sp.kerb && !V.clashes(bx, bz, side, a - len, a + len, -sp.kerb, 0)) out.push([a, n]);
  }
  return out;
}
// Hand someone over to the crowd, once (bit b of v.rel).
export function release(v: Vig, b: number, V: Vignettes, p: Omit<Adopt, "bx" | "bz" | "side">) {
  if (v.rel & (1 << b)) return;
  v.rel |= 1 << b;
  adoptK(V, { bx: v.bx, bz: v.bz, side: v.side, ...p });
}
// The sitting pose on a seat whose top is `seat` above the feet' ground.
export const sitting = (seat: number): Partial<Body> => ({ hip: seat + 0.06, legs: [1.45, 1.45], shins: [0.1, 0.1] });
// Moving along a block side (the pack, the sled): a point `a` along it, round the next corner
// clockwise if past its end, and the heading there.
export function pathPt(v: Vig, a: number, n: number): [number, number] {
  const G = graph(), f = sideFace(G, v.bx, v.bz, v.side), [end, start] = faceCorner(G, f, v.n);
  const q = a <= end ? G.facePt(f, a, n, _gb) : G.facePt(G.nextFace(f), start + (a - end), n, _gb);
  return [q.x, q.z];
}
export function sidePathYaw(v: Vig, a: number) {
  const G = graph(), f = sideFace(G, v.bx, v.bz, v.side), [end, start] = faceCorner(G, f, v.n);
  return a <= end ? G.facePt(f, a, 0, _gb).h : G.facePt(G.nextFace(f), start + (a - end), 0, _gb).h;
}
// Past the corner at the end of its side (the pack, the sled): on round the block, onto the next
// side's frame.
export function roundCorner(v: Vig) {
  const G = graph(), f = sideFace(G, v.bx, v.bz, v.side), [end, start] = faceCorner(G, f, v.n);
  if (v.st[1] <= end) return;
  const g = G.nextFace(f);
  v.side = G.sideOf(g); v.st[1] = start + (v.st[1] - end);
  v.pst = v.st.slice();
}

export function leash(F: Figures, h: V3, x: number, y: number, z: number) {
  const mx = (h[0] + x) / 2, mz = (h[2] + z) / 2, my = Math.min(h[1], y) - 0.12;
  F.seg(h[0], h[1], h[2], mx, my, mz, 0.02, 0x3a3a3a); F.seg(mx, my, mz, x, y, z, 0.02, 0x3a3a3a);
}

// Whether the city is of each theme: its own vignettes come there, and those it keeps out
// (vignettes.ts weightOf) do not.
export const vic = (c: Ctx) => c.plan.style.theme?.id === "victorian";

// The organ grinder's monkey at (x, y, z) facing yaw, in its red jacket and fez; `cup` holds its tin cup up.
export function monkey(F: Figures, x: number, y: number, z: number, yaw: number, t: number, cup: boolean) {
  const fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw), FUR = 0x6a4a2e;
  for (const k of [-1, 1]) F.box(x + rx * k * 0.05, y + 0.06, z + rz * k * 0.05, 0.05, 0.12, 0.05, yaw, 0, FUR);
  F.box(x, y + 0.2, z, 0.11, 0.16, 0.14, yaw, -0.1, 0xb82a2a);
  F.box(x + fx * 0.02, y + 0.33, z + fz * 0.02, 0.1, 0.1, 0.1, yaw, 0, FUR);
  F.box(x + fx * 0.07, y + 0.32, z + fz * 0.07, 0.03, 0.05, 0.06, yaw, 0, 0xc89a7a);
  F.box(x, y + 0.41, z, 0.06, 0.06, 0.06, yaw, 0, 0xb82a2a);
  const ra = cup ? 2.6 : 0.4 + Math.sin(t * 3) * 0.2;
  for (const k of [-1, 1]) {
    const e = F.limb(x + rx * k * 0.08, y + 0.26, z + rz * k * 0.08, yaw, k > 0 ? ra : 0.3, 0.14, 0.035, FUR, 0.2, k);
    if (k > 0 && cup) F.box(e[0], e[1] + 0.03, e[2], 0.05, 0.06, 0.05, 0, 0, 0xb8bcc0);
  }
  F.seg(x - fx * 0.06, y + 0.14, z - fz * 0.06, x - fx * 0.2, y + 0.28 + Math.sin(t * 2) * 0.05, z - fz * 0.2, 0.025, FUR);
}
// Grey and white hair, for the old.
export const OLD_HAIR = [0xcfcfcf, 0xe8e8e8, 0xaaaaaa];

export const sketch = (c: Ctx) => c.plan.style.theme?.id === "sketch";

export const story = (c: Ctx) => c.plan.style.theme?.id === "storybook";

// How fast the sketch city's paperboy walks, and how far apart his doorsteps are (m/s, m).
export const PAPERBOY_PACE = 1.2, PAPERBOY_GAP = 7;
