// The pop-up city's cards (prototype): every block is a panel in the ground, folded in half. Far
// from the truck a block lies folded, one half face down on the other. As the truck comes near, the
// folded half flips forward over the fold, the way the truck drives, and everything on the block
// unfolds with it, as in a real pop-up book: half open, the buildings stand half up, and once the
// block lies flat they stand straight.
//
// Everything is authored with the block open. A PpCards batch records, for every vertex, the piece
// it belongs to and how that piece folds, and the card material (ppCardMaterial) folds it on the GPU
// from its block's state, which popup-blocks.ts steps with the clock and writes into a float
// texture each frame. A chunk stays one draw call, and the state replays exactly when it is saved
// and stepped again.
//
// A block folds along one of its two middle lines, and the half on the side the truck drives
// towards flips over it (popup-blocks.ts chooses both as the block starts to open). Each piece has
// a **mechanism** for each of the two lines, the way it folds when the block folds along that line.
// Every mechanism works in the fold's section: a point's distance s from the fold line (negative on
// the base half), its height h over the panel, and its place t along the fold, which no mechanism
// changes. The block's state gives the flipping half's angle θ (0 open, near π folded), and every
// mechanism follows from it and from b = θ / 2, the angle at which a pop-up spread's pieces lean.
// The hinge is at the panel's top, so a piece that crosses the fold stays joined at it.
//
// 1. **Flat**: the thing lies on its half and turns with it (the panel, lawns, paths).
// 2. **Spine**: the motion of real paper across a 180-degree spread. A point goes to where its foot
//    has moved, plus h along the bisector of the two halves, so walls parallel to the fold stay
//    parallel to the bisector and every roof stays parallel to its own half. Nothing on one half can
//    reach the other. Every point needs h + |s| ≤ PP_REACH for the line, or it would hang over the
//    street when folded. Centre towers, floating layers and pieces near the fold use it.
// 3. **Edge**: a row building at the street front leans rigidly in towards the fold by λ, since the
//    spine would tip it out over the street. λ is b when the half's clearance k (each piece's inner
//    face distance from the fold over its height, the smallest on the half) is 2 or more, and runs
//    ahead of b below that so it stays on its own side of the bisector. Every piece on a half shares
//    one k, so they share one map and cannot meet.
// 4. **Tent**: two cards parallel to the fold, one glued on each half, leaning together to a ridge:
//    a four-bar linkage whose ridge climbs as the block closes and then lies flat outward.
// 5. **Arch**: a strip creased at its crown, glued either side of the fold. It folds as a tent whose
//    halves are circular arcs that straighten as it closes, keeping their length.
// 6. **V-fold**: a card creased down the middle, its two wings glued to the two halves along lines
//    meeting at one point on the fold. 7. **Cross**: two slotted cards at 45 degrees to both middle
//    lines at the block's centre, folding as two V-folds back to back, so it works for either line.
// 8. **Extra**: a thing on the table beside a block, which only turns on its flaps (its tab).
//
// A flap (an awning, a chimney, a sign, a clock hand) turns about its own hinge line first, by its
// fold times b / (0.4 π) (flat a little before the block is folded) or, for an extra, its tab's
// folded fraction; a volvelle also turns with
// time. After the mechanism, the pieces' overshoot once the half has landed (the state's b less
// θ / 2) is one shear of the whole block along the flip, which keeps every piece clear of the rest.
import * as THREE from "three@0.187.0";
import { Batch, speck } from "../geom.ts";
import type { PpBlocks } from "./popup-blocks.ts";
import { applyCraftPaper } from "./popup-craft.ts";
import { PP_ATLAS_COLS, PP_ATLAS_ROWS, PP_TILE } from "./popup-print.ts";

// The card material's uniforms: the blocks' state texture (PpBlocks.texture), the print's atlas,
// the scene time (for volvelles), the direction towards the sun (its shadows fall the other way) and the height where
// the shadows lie.
export const PP = {
  state: { value: null as THREE.DataTexture | null },
  atlas: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })() as THREE.Texture },   // (popup-print.ts ppAtlasTexture, once painted)
  time: { value: 0 },
  sun: { value: new THREE.Vector3(40, 60, 50).normalize() },
  page: { value: 0.03 },
  // (The shadow pass's camera, set as each shadow mesh is drawn: its view-projection, that
  // inverted, and the drawing buffer's size.)
  vp: { value: new THREE.Matrix4() }, ivp: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2(384, 128) },
  // (The window tiles whose panes light up after dark, popup-collage.ts sets them, -9 being no tile;
  // and how far they are lit, the town's glow, which longday.ts copies from atmosphere.ts NIGHT_GLOW.)
  lit: { value: new THREE.Vector2(-9, -9) }, glow: { value: 0 },
};
// The colour a lit pane glows, and how bright.
const PP_LIT = "vec3(1.0, 0.8, 0.3)", PP_LIT_GAIN = "1.1";
// How far a spine piece may reach, height plus distance from the fold: half a block less the
// panel's margin.
export const PP_REACH = 20.7;
// The mechanisms' codes in the shader.
export type PpMech = "flat" | "spine" | "edge" | "tent" | "arch" | "vfold" | "cross" | "extra";
const PP_CODE: Record<PpMech, number> = { flat: 0, spine: 1, edge: 2, tent: 3, arch: 4, vfold: 5, cross: 6, extra: 7 };
// How a flap turns: with its block's opening, with its extra's tab, or with the opening and time.
export const PP_WITH = 0, PP_TAB = 1, PP_VOLVELLE = 2;

// The block a piece stands on: its middle (where both fold lines cross), the panel's top and its
// slot in the state (PpBlocks.add).
export interface PpBlockRef { x: number; z: number; y0: number; slot: number }
// A piece: its block (or, for an extra, its own slot and the table's height), its mechanism under
// each line ([0] when the fold runs along z, through the block's middle x; [1] when it runs along
// x), and its mechanism's numbers: a tent's [foot's distance from the fold, card length]; an arch's
// [foot's distance from the fold, open height (above its springing), springing's height over the
// panel (on piers), 0 by default]; a V-fold's [point on the fold x, z, glue lines'
// angle to the fold (negative: the wings open towards -z or -x, else +z or +x), angle on the card
// from glue line to ridge]. The arch's other two numbers, each vertex's arc length and offset, are worked out here.
export interface PpPiece { block: PpBlockRef; mech: [PpMech, PpMech]; par?: number[] }
// A flap's hinge: a point on its hinge line, the line's direction as an angle about y (three.js's
// sense: 0 is +x, pi/2 is -z), the angle it turns through to lie flat (ppFlapAngle works it out),
// how it turns (PP_WITH, PP_TAB, PP_VOLVELLE) and a volvelle's rate (rad/s).
export interface PpFlap { x: number; y: number; z: number; axis: number; fold: number; kind?: number; rate?: number }

// The angle a flap turns about the horizontal axis at angle `axis` to take a direction it points
// in standing (rest) to the one it lies along folded (flat). Both are perpendicular to the axis.
export function ppFlapAngle(axis: number, rest: [number, number, number], flat: [number, number, number]): number {
  const a = new THREE.Vector3(Math.cos(axis), 0, -Math.sin(axis)), r = new THREE.Vector3(...rest).normalize(), f = new THREE.Vector3(...flat).normalize();
  return Math.atan2(a.dot(new THREE.Vector3().crossVectors(r, f)), r.dot(f));
}

// A batch of cards: a Batch whose vertices are tagged, as they are written, with their piece and
// the flap they are on. Draw into `b` after the piece or flap call that tags it.
export class PpCards {
  readonly b = new Batch();
  private runs: { from: number; piece: number; flap: PpFlap | null }[] = [];
  private pieces: PpPiece[] = [];
  constructor(readonly blocks: PpBlocks) {}
  // Starts a piece: what is drawn next is part of it.
  piece(p: PpPiece) { this.pieces.push(p); this.flap(null); }
  // A mark of what is drawn so far, for turn.
  mark(): [number, number] { return [this.b.mark(), this.runs.length]; }
  // Turns what was drawn since mark m about the upright line through (cx, cz) by `rot` (three.js's
  // sense about y), the flaps' hinges with it. A row is drawn along one side of a block and turned
  // to stand along another (popup-buildings-town.ts ppBlock).
  turn(m: [number, number], cx: number, cz: number, rot: number) {
    const c = Math.cos(rot), s = Math.sin(rot), ox = cx - (c * cx + s * cz), oz = cz - (-s * cx + c * cz);
    this.b.transformFrom(m[0], { ox, oz, rot });
    for (let i = m[1]; i < this.runs.length; i++) {
      const h = this.runs[i].flap;
      if (h) { const x = h.x, z = h.z; this.runs[i].flap = { ...h, x: ox + c * x + s * z, z: oz - s * x + c * z, axis: h.axis + rot }; }
    }
  }
  // What is drawn next turns on this flap (null: back on the piece itself).
  flap(h: PpFlap | null) {
    if (!this.pieces.length) throw new Error("PpCards: a flap needs a piece first");
    this.runs.push({ from: this.b.view().count, piece: this.pieces.length - 1, flap: h });
  }
  // Builds the cards with the card material, and their shadows with the shadow material.
  build(card: THREE.Material, shadow: THREE.Material): THREE.Group | null {
    const n = this.b.view().count;
    if (!n) return null;
    const pos = this.b.view().pos, P = this.pieces;
    // (The block and the piece's codes stay full floats; the rest, all small numbers near the block,
    // are half floats. PP_GLSL lists what each attribute holds.)
    const bld = new Float32Array(n * 4), pk = new Float32Array(n * 4), par = new Float32Array(n * 4), flp = new Float32Array(n * 4);
    // (Each piece's vertex ranges.)
    const ranges: [number, number][][] = P.map(() => []);
    this.runs.forEach((r, i) => ranges[r.piece].push([r.from, i + 1 < this.runs.length ? this.runs[i + 1].from : n]));
    const sOf = (v: number, B: PpBlockRef, line: number) => line === 0 ? pos[v * 3] - B.x : pos[v * 3 + 2] - B.z;
    // An edge piece's clearance under each line: its inner face's distance from the fold over its
    // height, the smallest on its half, with a margin.
    const kHalf = new Map<string, number>(), kPiece: number[][] = P.map(() => [0, 0]);
    P.forEach((p, i) => [0, 1].forEach((line) => {
      if (p.mech[line] !== "edge") return;
      let sin = Infinity, h = 0, side = 0;
      for (const [a, z] of ranges[i]) for (let v = a; v < z; v++) { const s = sOf(v, p.block, line); sin = Math.min(sin, Math.abs(s)); side += s; h = Math.max(h, pos[v * 3 + 1] - p.block.y0); }
      const key = `${p.block.slot} ${line} ${side > 0}`, k = sin / Math.max(h, 0.1);
      kHalf.set(key, Math.min(kHalf.get(key) ?? Infinity, k)); kPiece[i][line] = side > 0 ? 1 : -1;
    }));
    // (A clearance at or below 1 would lay the half flat even when open; a layout that breaks the
    // rule clips a little instead.)
    // (An arch keeps its springing's height in the same slot.)
    const kOf = (i: number, line: number) => { const p = P[i]; return p.mech[line] === "edge" ? Math.max(1.02, 0.97 * (kHalf.get(`${p.block.slot} ${line} ${kPiece[i][line] > 0}`) ?? 2)) : p.mech[line] === "arch" ? p.par?.[2] ?? 0 : 0; };
    this.runs.forEach((r, i) => {
      const to = i + 1 < this.runs.length ? this.runs[i + 1].from : n, p = P[r.piece], B = p.block, H = r.flap;
      const archLine = p.mech[0] === "arch" ? 0 : p.mech[1] === "arch" ? 1 : -1, a = p.par ?? [];
      // (A V-fold's point on the fold is kept from the block's middle.)
      const vf = p.mech[0] === "vfold" || p.mech[1] === "vfold", a0 = (a[0] ?? 0) - (vf ? B.x : 0), a1 = (a[1] ?? 0) - (vf ? B.z : 0);
      if (B.slot >= PP_SLOTS) throw new Error(`PpCards: block slot ${B.slot} is past the ${PP_SLOTS} the codes hold`);
      const code = B.slot * 256 + PP_CODE[p.mech[0]] * 32 + PP_CODE[p.mech[1]] * 4 + (H ? H.kind ?? PP_WITH : 0);
      const k0 = kOf(r.piece, 0), k1 = kOf(r.piece, 1);
      for (let v = r.from; v < to; v++) {
        bld.set([B.x, B.z, B.y0, code], v * 4);
        pk.set([k0, k1, H ? H.fold : 0, H ? H.rate ?? 0 : 0], v * 4);
        if (archLine >= 0) {
          // (The vertex's arc length from its half's foot and its offset from the arc, on the open
          // arch: a circle through both feet and the crown.)
          const s0 = a[0], H0 = a[1], r0 = (s0 * s0 + H0 * H0) / (2 * H0), cy = H0 - r0;
          const s = Math.abs(sOf(v, B, archLine)), h = pos[v * 3 + 1] - B.y0 - (a[2] ?? 0);
          par.set([s0, H0, r0 * (Math.atan2(h - cy, s) - Math.atan2(-cy, s0)), Math.hypot(s, h - cy) - r0], v * 4);
        } else par.set([a0, a1, a[2] ?? 0, a[3] ?? 0], v * 4);
        flp.set(H ? [H.x - B.x, H.y - B.y0, H.z - B.z, H.axis] : [0, 0, 0, 0], v * 4);
      }
    });
    const mesh = this.b.build(card)!, g = mesh.geometry;
    // (Every vertex needs an aux, untextured (z -1) where nothing printed.)
    if (!g.getAttribute("aAux")) { const ax = new Float32Array(n * 3); for (let v = 0; v < n; v++) ax[v * 3 + 2] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(ax, 3)); }
    g.setAttribute("aBld", new THREE.BufferAttribute(bld, 4)); g.setAttribute("aPk", half(pk, 4)); g.setAttribute("aPar", half(par, 4)); g.setAttribute("aFlap", half(flp, 4));
    // (The normals as bytes and the colours as half floats, as ppCardSamples has them: a block's cards are millions of
    // vertices, and Storybrook's blocks are the heaviest in the catalogue.)
    const nrm = g.getAttribute("normal").array as Float32Array, n8 = new Int8Array(nrm.length);
    for (let i = 0; i < nrm.length; i++) n8[i] = Math.round(Math.max(-1, Math.min(1, nrm[i])) * 127);
    g.setAttribute("normal", new THREE.BufferAttribute(n8, 3, true));
    g.setAttribute("color", half(g.getAttribute("color").array as Float32Array, 3));
    // (Folding moves vertices well outside where they were authored: the bounds grow to cover it.)
    g.boundingSphere!.radius += 30; mesh.frustumCulled = false;
    const sh = new THREE.Mesh(g, shadow); sh.frustumCulled = false;
    sh.onBeforeRender = (r, _s, cam) => {
      PP.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); PP.ivp.value.copy(PP.vp.value).invert(); r.getDrawingBufferSize(PP.res.value);
    };
    const root = new THREE.Group(); root.add(sh, mesh);
    this.runs = []; this.pieces = [];
    return root;
  }
}

// A float attribute stored as half floats.
// Specks of the cards and their shadows with build's vertex layout (popup-theme.ts samples).
export function ppCardSamples(card: THREE.Material, shadow: THREE.Material): THREE.Mesh[] {
  const g = new THREE.BufferGeometry(), f3 = () => new Float32Array(9), f4 = () => new Float32Array(12);
  g.setAttribute("position", new THREE.BufferAttribute(f3(), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(9), 3, true));
  g.setAttribute("color", half(f3(), 3)); g.setAttribute("aAux", new THREE.BufferAttribute(f3(), 3));
  g.setAttribute("aBld", new THREE.BufferAttribute(f4(), 4)); g.setAttribute("aPk", half(f4(), 4)); g.setAttribute("aPar", half(f4(), 4)); g.setAttribute("aFlap", half(f4(), 4));
  return [speck(g, card), speck(g, shadow)];
}
function half(a: Float32Array, size: number) {
  const h = new Uint16Array(a.length);   // (Float16BufferAttribute copies a Float32Array's numbers in unconverted)
  for (let i = 0; i < a.length; i++) h[i] = THREE.DataUtils.toHalfFloat(a[i]);
  return new THREE.Float16BufferAttribute(h, size);
}
// How many state slots a vertex's code holds: the code is slot * 256 plus the mechanisms and the
// flap's kind, and a float holds it exactly below 2^24.
const PP_SLOTS = 65536;

// The fold, in GLSL: ppPose sets ppP (the vertex) and ppN (its normal) from position and normal.
// aBld is the block's middle x, z, the panel's top, and a code: the state slot times 256, plus the
// mechanism under the first line times 32, under the second times 4, and the flap's kind. aPk holds
// the edge clearance k under each line and the flap's fold and rate; aPar the mechanism's numbers
// (a V-fold's point on the fold from the block's middle); aFlap the flap's hinge from the block's
// middle at the panel's top, and its axis.
const PP_GLSL = /* glsl */ `
attribute vec4 aBld; attribute vec4 aPk; attribute vec4 aPar; attribute vec4 aFlap;
uniform sampler2D uPpState; uniform float uPpTime;
const float PP_PI = 3.14159265, PP_HALF = 1.5707963;
// (How far under the panel's top a nearly folded piece sinks (m), and between which fractions of the
// way to flat its angle b sinks it.)
const float PP_SINK = -0.12, PP_SINK0 = 0.72, PP_SINK1 = 0.9;
vec3 ppRot(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
vec2 ppRot2(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float ppAng2(vec2 a, vec2 b) { return atan(a.x * b.y - a.y * b.x, dot(a, b)); }
float ppSinc(float x) { return abs(x) < 1e-4 ? 1.0 - x * x / 6.0 : sin(x) / x; }
// The edge lean λ for clearance k at piece angle b.
float ppLean(float k, float b) {
  float bs = acos(1.0 / max(k, 1.001)), ramp = b * max(1.0, (PP_HALF - bs) / bs), kc = k * cos(b);
  return min(PP_HALF, max(ramp, kc >= 1.0 ? 0.0 : PP_PI - b - asin(kc)));
}
// A tent's ridge for feet s0 from the fold and cards of length L.
vec2 ppRidge(float s0, float L, float b) { return (s0 * sin(b) + sqrt(max(L * L - s0 * s0 * cos(b) * cos(b), 0.0))) * vec2(-sin(b), cos(b)); }
// A creased arch's point at arc length sg and offset o on its half (side < 0: the base), and its
// tangent there, for feet s0 from the fold and open height H0.
void ppArch(float s0, float H0, float sg, float o, float side, float th, out vec2 P, out vec2 tau) {
  float b = 0.5 * th, r0 = (s0 * s0 + H0 * H0) / (2.0 * H0), ps = H0 > s0 ? PP_PI - asin(s0 / r0) : asin(s0 / r0), l = r0 * ps;
  float k = (1.0 - sin(b)) / r0, c = l * ppSinc(0.5 * k * l);
  vec2 R = ppRidge(s0, c, b), B = side < 0.0 ? vec2(-s0, 0.0) : s0 * vec2(cos(th), sin(th));
  vec2 eh = (R - B) / c, nh = side < 0.0 ? vec2(-eh.y, eh.x) : vec2(eh.y, -eh.x);
  float psi = 0.5 * k * l, a = psi - 0.5 * k * sg, w = sg * ppSinc(0.5 * k * sg), ta = psi - k * sg;
  vec2 T = cos(ta) * eh + sin(ta) * nh, N = -sin(ta) * eh + cos(ta) * nh;
  P = B + w * cos(a) * eh + w * sin(a) * nh + o * N; tau = side < 0.0 ? T : -T;
}
vec3 ppP; vec3 ppN;
void ppPose(vec3 p, vec3 n) {
  int pc = int(aBld.w + 0.5), slot = pc >> 8, w = textureSize(uPpState, 0).x;
  vec4 st = texelFetch(uPpState, ivec2(slot % w, slot / w), 0);
  int code = int(st.z + 0.5);
  bool lineX = code < 2;
  int mech = lineX ? (pc >> 5) & 7 : (pc >> 2) & 7;
  float k = lineX ? aPk.x : aPk.y, th = mech == 7 ? 0.0 : st.x, b = 0.5 * th;
  vec3 C = vec3(aBld.x, aBld.z, aBld.y);
  // The flap.
  int kind = pc & 3;
  // (A flap lies flat by the time b is four-fifths of the way to folded, so nothing it carries
  // sticks out of its piece while the halves close on each other.)
  float fa = aPk.z * (kind == 1 ? st.y : clamp(b / (0.8 * PP_HALF), -0.3, 1.0)) + (kind == 2 ? aPk.w * uPpTime : 0.0);
  vec3 fx = vec3(cos(aFlap.w), 0.0, -sin(aFlap.w)), hinge = C + aFlap.xyz;
  p = hinge + ppRot(p - hinge, fx, fa); n = ppRot(n, fx, fa);
  if (mech == 7) { ppP = p; ppN = normalize(n); return; }
  // The section: d points into the flipping half, across the fold; ax runs along it (ppRot about ax
  // by θ turns d up).
  vec3 d = code == 0 ? vec3(1.0, 0.0, 0.0) : code == 1 ? vec3(-1.0, 0.0, 0.0) : code == 2 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 0.0, -1.0);
  vec3 up = vec3(0.0, 1.0, 0.0), ax = cross(d, up);
  vec3 r = p - C;
  float s = dot(r, d), h = r.y, t = dot(r, ax);
  vec2 q, nq = vec2(dot(n, d), n.y);
  float nt = dot(n, ax);
  vec2 e = vec2(cos(th), sin(th));
  if (mech <= 2) {
    // Flat, spine and edge are each one linear map of the section, (s, h) -> s m1 + h m2.
    vec2 m1 = s < 0.0 ? vec2(1.0, 0.0) : e, m2;
    if (mech == 0) m2 = s < 0.0 ? vec2(0.0, 1.0) : vec2(-sin(th), cos(th));
    else if (mech == 1) m2 = vec2(-sin(b), cos(b));
    else { float lam = ppLean(k, b); m2 = s < 0.0 ? vec2(sin(lam), cos(lam)) : ppRot2(vec2(-sin(lam), cos(lam)), th); }
    q = s * m1 + h * m2;
    // (Normals take the map's inverse transpose, unnormalised: no division.)
    nq = vec2(m2.y * nq.x - m1.y * nq.y, -m2.x * nq.x + m1.x * nq.y); nt *= m1.x * m2.y - m2.x * m1.y;
  } else if (mech == 3) {
    float s0 = aPar.x, L = aPar.y;
    vec2 R = ppRidge(s0, L, b), R0 = vec2(0.0, sqrt(max(L * L - s0 * s0, 0.0)));
    vec2 B0 = s < 0.0 ? vec2(-s0, 0.0) : vec2(s0, 0.0), B = s < 0.0 ? B0 : s0 * e;
    float ph = ppAng2(R0 - B0, R - B);
    q = B + ppRot2(vec2(s, h) - B0, ph); nq = ppRot2(nq, ph);
  } else if (mech == 4) {
    float side = s < 0.0 ? -1.0 : 1.0; vec2 P, T, P0, T0;
    ppArch(aPar.x, aPar.y, aPar.z, aPar.w, side, th, P, T);
    ppArch(aPar.x, aPar.y, aPar.z, aPar.w, side, 0.0, P0, T0);
    // (Springing on piers k high, which the spine carries along the bisector: the arch between their
    // tops is the arch between their feet, moved k along it.)
    q = P + k * vec2(-sin(b), cos(b)); nq = ppRot2(nq, ppAng2(T0, T));
  } else {
    // A V-fold (or one of the cross's two): wings opening along the fold towards axp (a fixed way in
    // the world, +z or +x, or the reverse, since ax turns round with the flip), glued at angle al to
    // the fold, with angle be on the card from glue line to ridge, meeting the fold at O.
    vec3 fw = lineX ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    float al = mech == 6 ? 0.7853982 : abs(aPar.z), be = mech == 6 ? PP_HALF : aPar.w;
    float sa = mech == 6 ? (dot(r, fw) >= 0.0 ? 1.0 : -1.0) : (aPar.z >= 0.0 ? 1.0 : -1.0);
    vec3 O = mech == 6 ? C : C + vec3(aPar.x, 0.0, aPar.y), axp = sa * fw;
    vec3 g1 = cos(al) * axp - sin(al) * d, g20 = cos(al) * axp + sin(al) * d, g2 = ppRot(g20, ax, th);
    float Rr = sqrt(cos(al) * cos(al) + sin(al) * sin(al) * sin(b) * sin(b));
    float kk = atan(sin(al) * sin(b), cos(al)) + acos(clamp(cos(be) / Rr, -1.0, 1.0)), k0 = acos(clamp(cos(be) / cos(al), -1.0, 1.0));
    vec3 rr = cos(kk) * axp + sin(kk) * (cos(b) * up - sin(b) * d), r0 = cos(k0) * axp + sin(k0) * up, P, N;
    if (s < 0.0) {
      vec3 m0 = normalize(r0 - dot(r0, g1) * g1), m = normalize(rr - dot(rr, g1) * g1);
      float ps = atan(dot(cross(m0, m), g1), dot(m0, m));
      P = O + ppRot(p - O, g1, ps); N = ppRot(n, g1, ps);
    } else {
      vec3 p2 = O + ppRot(p - O, ax, th), n2 = ppRot(n, ax, th);
      vec3 m0 = normalize(ppRot(r0 - dot(r0, g20) * g20, ax, th)), m = normalize(rr - dot(rr, g2) * g2);
      float ps = atan(dot(cross(m0, m), g2), dot(m0, m));
      P = O + ppRot(p2 - O, g2, ps); N = ppRot(n2, g2, ps);
    }
    vec3 rp = P - C; q = vec2(dot(rp, d), rp.y); t = dot(rp, ax); nq = vec2(dot(N, d), N.y); nt = dot(N, ax);
  }
  // (Nearly folded, a standing piece sinks into its half's panel: its cards, collapsed almost flat onto
  // each other, would flicker where they meet. It rises out again as the half lifts.)
  if (mech != 0) { vec2 hn = s < 0.0 ? vec2(0.0, 1.0) : vec2(-e.y, e.x); q -= hn * (dot(q, hn) - PP_SINK) * smoothstep(PP_SINK0 * PP_HALF, PP_SINK1 * PP_HALF, b); }
  // The overshoot once landed: one shear of the whole block along d.
  q.x += (st.y - b) * q.y;
  ppP = C + q.x * d + q.y * up + t * ax;
  ppN = normalize(nq.x * d + nq.y * up + nt * ax);
}
`;

// The print, in GLSL: a fragment whose aux names a tile (z >= 0) shows the tile's colour over the
// vertex colour by the tile's alpha, its (u, v) repeating the tile.
const PP_PRINT_GLSL = /* glsl */ `
uniform sampler2D uPpAtlas; varying vec3 vPpAux;
vec4 ppPrint() {
  if (vPpAux.z < -0.5) return vec4(0.0);
  float id = floor(vPpAux.z + 0.5);
  vec2 cells = vec2(${PP_ATLAS_COLS.toFixed(1)}, ${PP_ATLAS_ROWS.toFixed(1)}), cell = vec2(mod(id, cells.x), floor(id / cells.x));
  vec2 f = clamp(fract(vPpAux.xy), vec2(0.5 / ${PP_TILE.toFixed(1)}), vec2(1.0 - 0.5 / ${PP_TILE.toFixed(1)}));
  vec2 uv = vec2((cell.x + f.x) / cells.x, 1.0 - (cell.y + 1.0 - f.y) / cells.y);
  return textureGrad(uPpAtlas, uv, dFdx(vPpAux.xy) / cells, dFdy(vPpAux.xy) / cells);
}
`;

let cardMat: THREE.MeshLambertMaterial | null = null, shadowMat: THREE.MeshBasicMaterial | null = null;
// The cards' material: lit, vertex-coloured, printed, folded by PP_GLSL, with the paper's finish.
export function ppCardMaterial(): THREE.MeshLambertMaterial {
  if (cardMat) return cardMat;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPpState = PP.state; sh.uniforms.uPpTime = PP.time; sh.uniforms.uPpAtlas = PP.atlas; sh.uniforms.uPpLit = PP.lit; sh.uniforms.uPpGlow = PP.glow;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + PP_GLSL + "attribute vec3 aAux; varying vec3 vPpAux;")
      .replace("#include <beginnormal_vertex>", "ppPose(position, normal);\nvec3 objectNormal = ppN;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif")
      .replace("#include <begin_vertex>", "vec3 transformed = ppP; vPpAux = aAux;");
    // (A lit window's pane is where its tile leaves the card's own colour showing: after dark it
    // turns to lamplight and glows.)
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + PP_PRINT_GLSL + "uniform vec2 uPpLit; uniform float uPpGlow;")
      .replace("#include <color_fragment>", `#include <color_fragment>
float ppPane = 0.0;
{ vec4 pr = ppPrint(); diffuseColor.rgb = mix(diffuseColor.rgb, pr.rgb, pr.a);
  float id = floor(vPpAux.z + 0.5);
  if (vPpAux.z > -0.5 && (abs(id - uPpLit.x) < 0.5 || abs(id - uPpLit.y) < 0.5)) ppPane = (1.0 - pr.a) * uPpGlow;
  diffuseColor.rgb = mix(diffuseColor.rgb, ${PP_LIT}, ppPane); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += ppPane * ${PP_LIT} * ${PP_LIT_GAIN};`);
  };
  m.customProgramCacheKey = () => "pp-card-lit";
  applyCraftPaper(m, { value: 1 });   // (the paper's finish: popup-craft.ts)
  return cardMat = m;
}
// The cards' shadows: each card squashed onto the page along the sun's rays, a translucent grey.
// Where two shadows overlap the page must darken only once. Each shadow fragment takes its depth
// from where its pixel's ray meets the page, worked out from the pixel alone, so every shadow on a
// pixel has exactly the same depth, and the strict depth test passes only the first.
export function ppShadowMaterial(): THREE.MeshBasicMaterial {
  if (shadowMat) return shadowMat;
  const m = new THREE.MeshBasicMaterial({ color: 0x3a3048, transparent: true, opacity: 0.3, depthFunc: THREE.LessDepth });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPpState: PP.state, uPpTime: PP.time, uPpSun: PP.sun, uPpPage: PP.page, uPpVP: PP.vp, uPpIVP: PP.ivp, uPpRes: PP.res });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + PP_GLSL + "uniform vec3 uPpSun; uniform float uPpPage;")
      .replace("#include <begin_vertex>", `ppPose(position, normal);
vec4 ppW = modelMatrix * vec4(ppP, 1.0);
ppW.xz -= uPpSun.xz * (ppW.y - uPpPage) / uPpSun.y; ppW.y = uPpPage;
vec3 transformed = (inverse(modelMatrix) * ppW).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform mat4 uPpVP; uniform mat4 uPpIVP; uniform vec2 uPpRes; uniform float uPpPage;")
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
vec2 ppNdc = gl_FragCoord.xy / uPpRes * 2.0 - 1.0;
vec4 ppA = uPpIVP * vec4(ppNdc, -1.0, 1.0), ppB = uPpIVP * vec4(ppNdc, 1.0, 1.0); ppA /= ppA.w; ppB /= ppB.w;
vec4 ppC = uPpVP * vec4(mix(ppA.xyz, ppB.xyz, (uPpPage - ppA.y) / (ppB.y - ppA.y)), 1.0);
gl_FragDepth = ppC.z / ppC.w * 0.5 + 0.5;`);
  };
  m.customProgramCacheKey = () => "pp-shadow";
  return shadowMat = m;
}
