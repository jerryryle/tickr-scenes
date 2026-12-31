// The house that turns through itself, a subject of the viewer (tools/view.ts): a plain square town house in the garden of a circus. It is the shell of a four-dimensional box, and the
// camera's way round it turns the box in the plane of the house's depth and the fourth direction. The turned box is projected back to three dimensions in the vertex shader.
//   make view VIDEO=1 VIEW='svxfour secs=14'
//
// The box has eight **cells**. Four of them form a ring in that plane: the outside of the house (0), the front room (1), the inner house (2) and the back room (3). As the box turns, each cell of the
// ring takes the place of the one before it, so the outside of the house is cell 0 at first, cell 1 after a quarter turn and cell 2 after a half. Those three are dressed as the outsides of houses, each in a wall of
// its own, and the other cells as rooms. A wall between two cells is two half slabs back to back, each dressed by the cell it faces.
//
// All feet stand at y = 0, which the projection leaves where it is, so the house always stands on the ground.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { shade } from "../../src/colour.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, SvgrShade, svgrLamp, svgrLight, svgrSkyDome, svgrTree } from "./svground.ts";
import { SvxkHull, svxkCast, svxkCount, svxkFlat, svxkHouse, svxkPerson, svxkRing, svxkTruck, svxkWay } from "./svxkit.ts";
import type { SvxkHouse } from "./svxkit.ts";

// ---- The box ----
const SVXF_X = 3.9, SVXF_H = 6.9, SVXF_C = 4.1;   // m: half the house's width, its height, and half its depth, which is also half its reach in the fourth direction
const SVXF_EYE = 2.45 * SVXF_C, SVXF_T = 0.17;    // the projection's eye in the fourth direction, which makes the inner house 0.42 of the outer, and the thickness of a half slab (m)
const SVXF_SKINS = [{ wall: 0x8d6a5e, door: 0x26362f, roof: 0x43484f }, { wall: 0xc4baa4, door: 0x5a2a28, roof: 0x565b60 }, { wall: 0x7f8a94, door: 0x2f333a, roof: 0x3e4147 }];
const SVXF_TRIM = 0xe6dfcf, SVXF_PAPER = [0xa9a27c, 0x98926d], SVXF_BOARD = 0xd8d0bd;
// A point of the box, as it is stored for cell 0, turned by `a` and projected.
function svxfAt(x: number, y: number, f: number, w: number, a: number): [number, number, number, number] {
  const F = f * Math.cos(a) + w * Math.sin(a), W = w * Math.cos(a) - f * Math.sin(a), S = (SVXF_EYE - SVXF_C) / (SVXF_EYE - W); return [x * S, y * S, F * S, S];
}
// A slab's vertex is stored as if its cell were the outside: `position` is its place in the middle of the wall (across, up, deep), and aFour holds its fourth coordinate, how far it stands out from the wall, the
// directions of the wall (0 across and up, 1 deep and up, 2 across and deep, 3 deep and fourth; plus 4 where they are left-handed) and its cell's place in the ring, or 5 more than that of the ring's cell it lies against for a room off the ring. `normal` is in the slab's own frame.
// aGrow is 1 for a roof, which rises as its cell turns outwards.
const SVXF_GLSL = `
const float HX = ${SVXF_X.toFixed(4)}, HZ = ${SVXF_C.toFixed(4)}, EYE = ${SVXF_EYE.toFixed(4)}, NEAR = ${(SVXF_EYE - SVXF_C).toFixed(4)}, FOOT = ${(SVXF_T + 0.02).toFixed(4)}, THICK = ${SVXF_T.toFixed(4)}, LAG = 2.4, FLIP = ${(SVXF_C / SVXF_EYE).toFixed(4)};
attribute vec4 aFour; attribute float aGrow; uniform float uTurn; varying float vSvxfLit;
void svxfMove(out vec3 P, out vec3 n) {
  float cell = aFour.w, a = (cell > 3.5 ? 0.0 : cell) * 1.5707963 - uTurn, c = cos(a), s = sin(a); int kind = int(aFour.z + 0.5); float hand = 1.0; if (kind > 3) { kind -= 4; hand = -1.0; }
  if (cell > 3.5) { a = (cell - 5.0) * 1.5707963 - uTurn; c = cos(a); s = sin(a); }
  float out1 = cell > 2.5 ? 0.0 : smoothstep(0.34, 0.5, c);   // (a cell turns inside out where c is ${(SVXF_C / SVXF_EYE).toFixed(3)})
  // Where a piece runs on past the end of its wall it covers the corner of an outside, and stops as far short of the corner of a room. It runs less far on a wall that the projection stretches.
  vec3 at = position; float sx = position.x < 0.0 ? -1.0 : 1.0, sz = position.z < 0.0 ? -1.0 : 1.0, ox = max(abs(at.x) - HX, 0.0), oz = max(abs(at.z) - HZ, 0.0), F0 = sz * min(abs(at.z), HZ) * c + aFour.x * s, W0 = aFour.x * c - sz * min(abs(at.z), HZ) * s, S0 = NEAR / (EYE - W0);
  float far = length(vec3(at.xy, F0) * S0 / (EYE - W0) * -s + vec3(0.0, 0.0, c * S0)), run = 2.0 * out1 - 1.0, slim = min(1.0, S0 / far); at.x = sx * (min(abs(at.x), HX) + ox * run); at.z = sz * (min(abs(at.z), HZ) + oz * run * slim * slim);
  float F = at.z * c + aFour.x * s, W = aFour.x * c - at.z * s, S = NEAR / (EYE - W), dS = S / (EYE - W);
  vec3 q = vec3(at.xy, F), dX = vec3(S, 0.0, 0.0), dY = vec3(0.0, S, 0.0), dF = q * dS * -s + vec3(0.0, 0.0, c * S), dW = q * dS * c + vec3(0.0, 0.0, s * S);
  // Flat as they are, the walls of cell 1 would all come through the front at one moment. So where they meet its edge they start up to LAG m behind it, just inside the walls that run back from there, and catch up:
  // the small house comes out of the middle of the front and spreads. (LAG is worked out along the line from the edge to the next corner of the ring, whose places are 1 and 2 here.)
  vec3 back = vec3(0.0); float way = s < 0.0 ? -1.0 : 1.0; if ((kind == 1 || kind == 2) && (abs(cell - 1.0) < 0.5 || abs(cell - 6.0) < 0.5)) {
    float late = smoothstep(-0.1, 0.3, c) * (1.0 - smoothstep(0.42, 0.88, c)), S1 = NEAR / (EYE - HZ * (c + way * s)), S2 = NEAR / (EYE - HZ * (way * s - c)), F1 = HZ * (s - way * c) * S1, F2 = HZ * (-s - way * c) * S2;
    back = vec3(at.xy * (S2 - S1), F2 - F1) * min(1.0, LAG * late / abs(F2 - F1)) - vec3(at.xy * 0.11 * smoothstep(0.0, 0.3, late), 0.0); dF -= back * way * 0.5 / HZ;
  }
  vec3 U = kind == 1 || kind == 3 ? dF : dX, V = kind == 2 ? dF : kind == 3 ? dW : dY, N = normalize(cross(U, V)) * hand;
  // What stands out from a wall sinks nearly flush with it while a cell on either side of the wall turns inside out. All of that cell's walls pass through one plane then, and the stone would show through them.
  float next = kind == 0 ? (position.z > 0.0 ? -s : s) : c, sink = mix(0.06, 1.0, min(smoothstep(0.12, 0.4, abs(c - FLIP)), smoothstep(0.12, 0.4, abs(next - FLIP))));
  float up = aFour.y; if (cell < 2.5 && aGrow < 0.5) up = min(up, THICK) + max(up - THICK, 0.0) * sink; if (aGrow > 0.5) up = FOOT + (up - FOOT) * mix(0.03, 1.0, smoothstep(0.42, 0.93, c));
  P = q * S + N * up * S; P += back * 0.5 * (1.0 - way * at.z / HZ); n = normalize((normal.x * normalize(cross(V, N)) + normal.y * normalize(cross(N, U))) * hand + normal.z * N);
  vSvxfLit = cell > 2.5 ? 0.62 : mix(0.5, 1.0, out1);
}`;
function svxfMaterial(turn: { value: number }): THREE.Material {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTurn = turn;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${SVXF_GLSL}`).replace("#include <beginnormal_vertex>", "vec3 svxfP; vec3 objectNormal; svxfMove(svxfP, objectNormal);").replace("#include <begin_vertex>", "vec3 transformed = svxfP;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSvxfLit;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vSvxfLit;");
  };
  mat.customProgramCacheKey = () => "svxfour"; return mat;
}
type SvxfHole = [u0: number, u1: number, v0: number, v1: number];
// The wall a piece is drawn on: its cell, its kind, whether it is left-handed, and where (u, v) lies in the box.
interface SvxfWall { cell: number; kind: number; left: boolean; at(u: number, v: number): [number, number, number, number]; u: number; v0: number; v1: number }
class SvxfMesh {
  private pos: number[] = []; private nrm: number[] = []; private col: number[] = []; private four: number[] = []; private grow: number[] = []; private c = new THREE.Color();
  // A flat four-cornered face, its corners [u, v, n] in the slab's frame, facing `face` there.
  face(W: SvxfWall, P: number[][], face: number[], ink: number, grow = 0) {
    const e = (i: number, j: number) => P[i].map((v, k) => v - P[j][k]), a = e(1, 0), b = e(2, 0), N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...N), back = N[0] * face[0] + N[1] * face[1] + N[2] * face[2] < 0, n = N.map((v) => v / l * (back ? -1 : 1));
    this.c.setHex(ink); for (const i of back !== W.left ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const [u, v, h] = P[i], [x, y, f, w] = W.at(u, v); this.pos.push(x, y, f); this.nrm.push(n[0], n[1], n[2]); this.col.push(this.c.r, this.c.g, this.c.b); this.four.push(w, h, W.kind + (W.left ? 4 : 0), W.cell); this.grow.push(grow);
    }
  }
  box(W: SvxfWall, u0: number, u1: number, v0: number, v1: number, n0: number, n1: number, ink: number, grow = 0) {
    this.face(W, [[u0, v0, n1], [u1, v0, n1], [u1, v1, n1], [u0, v1, n1]], [0, 0, 1], ink, grow); this.face(W, [[u0, v0, n0], [u0, v0, n1], [u0, v1, n1], [u0, v1, n0]], [-1, 0, 0], ink, grow); this.face(W, [[u1, v0, n0], [u1, v0, n1], [u1, v1, n1], [u1, v1, n0]], [1, 0, 0], ink, grow);
    this.face(W, [[u0, v1, n0], [u1, v1, n0], [u1, v1, n1], [u0, v1, n1]], [0, 1, 0], ink, grow); this.face(W, [[u0, v0, n0], [u1, v0, n0], [u1, v0, n1], [u0, v0, n1]], [0, -1, 0], ink, grow);
  }
  // A half slab from n = 0 out to `out` (or in, below 0), with holes through it. `ink` gives the colour at a place. `cuts` are more lines across to divide it at.
  slab(W: SvxfWall, holes: SvxfHole[], out: number, ink: (u: number, v: number) => number, cuts: number[] = []) {
    const e = SVXF_T, uniq = (q: number[]) => [...new Set(q.map((v) => +v.toFixed(4)))].sort((a, b) => a - b), us = uniq([-W.u - e, W.u + e, ...holes.flatMap((h) => [h[0], h[1]]), ...cuts]), vs = uniq([W.v0, W.v1, ...holes.flatMap((h) => [h[2], h[3]])]), open = (i: number, j: number) => { const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2; return holes.some((h) => u > h[0] && u < h[1] && v > h[2] && v < h[3]); }, edge = shade(SVXF_TRIM, 0.85);
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) {
      const [a, b, c, d] = [us[i], us[i + 1], vs[j], vs[j + 1]]; if (open(i, j)) {
        if (i && !open(i - 1, j)) this.face(W, [[a, c, 0], [a, d, 0], [a, d, out], [a, c, out]], [1, 0, 0], edge); if (i + 2 < us.length && !open(i + 1, j)) this.face(W, [[b, c, 0], [b, d, 0], [b, d, out], [b, c, out]], [-1, 0, 0], edge);
        if (j && !open(i, j - 1)) this.face(W, [[a, c, 0], [b, c, 0], [b, c, out], [a, c, out]], [0, 1, 0], edge); if (j + 2 < vs.length && !open(i, j + 1)) this.face(W, [[a, d, 0], [b, d, 0], [b, d, out], [a, d, out]], [0, -1, 0], edge);
      } else this.face(W, [[a, c, out], [b, c, out], [b, d, out], [a, d, out]], [0, 0, Math.sign(out)], ink((a + b) / 2, (c + d) / 2));
    }
    for (const k of [0, us.length - 1]) this.face(W, [[us[k], W.v0, 0], [us[k], W.v1, 0], [us[k], W.v1, out], [us[k], W.v0, out]], [k ? 1 : -1, 0, 0], ink(us[k], 1));
  }
  build(mat: THREE.Material) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [["position", this.pos, 3], ["normal", this.nrm, 3], ["color", this.col, 3], ["aFour", this.four, 4], ["aGrow", this.grow, 1]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = "svxf-house"; return m;
  }
}
// The holes in a wall across the house, with its door in the middle, and in a side wall, with one wide window low down for the sitter.
const SVXF_DOOR: SvxfHole = [-0.62, 0.62, 0.3, 2.75];
const SVXF_ACROSS: SvxfHole[] = [...[-2.35, 2.35].flatMap((u): SvxfHole[] => [[u - 0.65, u + 0.65, 0.95, 2.85], [u - 0.6, u + 0.6, 4.1, 5.9]]), [-0.6, 0.6, 4.1, 5.9]];
const SVXF_SIDE: SvxfHole[] = [[-3.1, 0.3, 0.6, 2.95], [1.6, 2.9, 0.95, 2.85], ...[-2.4, 0, 2.4].map((u): SvxfHole => [u - 0.6, u + 0.6, 4.1, 5.9])];
function svxfHouse(turn: { value: number }) {
  const M = new SvxfMesh(), X = SVXF_X, C = SVXF_C, H = SVXF_H, T = SVXF_T;
  const across = (cell: number, k: number): SvxfWall => ({ cell, kind: 0, left: k < 0, at: (u, v) => [u, v, k * C, C], u: X, v0: 0, v1: H });
  // (Deep and up make a frame that faces -x, so the wall at +x is the left-handed one.)
  const side = (cell: number, k: number): SvxfWall => ({ cell, kind: 1, left: k > 0, at: (u, v) => [k * X, v, u, C], u: C, v0: 0, v1: H });
  // (Across and deep make a frame that faces down.)
  const top = (cell: number): SvxfWall => ({ cell, kind: 2, left: true, at: (u, v) => [u, H, v, C], u: X, v0: -C - T, v1: C + T });
  const paper = (u: number) => SVXF_PAPER[Math.abs(Math.floor(u / 0.55)) % 2], stripes = (w: number) => Array.from({ length: Math.ceil(2 * w / 0.55) }, (_, i) => (Math.ceil(-w / 0.55) + i) * 0.55).filter((v) => v < w);
  for (let cell = 0; cell < 4; cell++) {
    const skin = SVXF_SKINS[cell], walls: [SvxfWall, SvxfHole[], boolean][] = [[across(cell, 1), SVXF_ACROSS, true], [across(cell, -1), SVXF_ACROSS, true], [side(cell, 1), SVXF_SIDE, false], [side(cell, -1), SVXF_SIDE, false]];
    for (const [W, holes, door] of walls) {
      const all = door ? [...holes, SVXF_DOOR] : holes; if (!skin) { M.slab(W, all, T, paper, stripes(W.u)); continue; }
      M.slab(W, all, T, (_u, v) => v < 0.5 ? shade(skin.wall, 0.8) : skin.wall);
      const e = W.u + T, trim = SVXF_TRIM, tone = shade(skin.wall, 0.72);
      for (const [a, b, c, d] of holes) {
        M.box(W, a - 0.15, b + 0.15, d, d + 0.26, T, T + 0.07, trim); M.box(W, a - 0.18, b + 0.18, c - 0.15, c, T, T + 0.14, trim);
        for (const [p, q] of [[a, a + 0.09], [b - 0.09, b], ...(b - a > 2 ? [[a + 1.1, a + 1.2], [b - 1.2, b - 1.1]] : [[(a + b) / 2 - 0.035, (a + b) / 2 + 0.035]])]) M.box(W, p, q, c, d, 0, 0.07, trim);
        for (const y of [c + 0.045, (c + d) / 2, d - 0.045]) M.box(W, a, b, y - 0.045, y + 0.045, 0, 0.08, trim);
      }
      if (door) { const [a, b, c, d] = SVXF_DOOR; M.box(W, a, b, c, d, 0, 0.06, skin.door); for (const k of [-1, 1]) { M.box(W, k * 0.3 - 0.2, k * 0.3 + 0.2, c + 0.2, c + 1, 0.06, 0.1, shade(skin.door, 1.35)); M.box(W, k * 0.3 - 0.2, k * 0.3 + 0.2, c + 1.2, d - 0.2, 0.06, 0.1, shade(skin.door, 1.35)); M.box(W, k * 0.8 - 0.14, k * 0.8 + 0.14, 0, d + 0.1, T, T + 0.16, trim); } M.box(W, -1.1, 1.1, d + 0.1, d + 0.42, T, T + 0.34, trim); M.box(W, -0.95, 0.95, 0, 0.3, T, T + 0.55, 0xb4ae9f); }
      // The band between the floors, the brick courses as faint lines, the corner stones and the cornice.
      M.box(W, -e, e, 3.42, 3.64, T, T + 0.07, trim); for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const w = i % 2 ? 0.62 : 0.38; M.box(W, k > 0 ? e - w : -e - 0.05, k > 0 ? e + 0.05 : -e + w, 0.5 + i * 0.66, 0.5 + i * 0.66 + 0.58, T, T + 0.05, trim); }
      M.box(W, -e - 0.12, e + 0.12, H - 0.62, H - 0.42, T, T + 0.14, tone); M.box(W, -e - 0.36, e + 0.36, H - 0.42, H + 0.1, T, T + 0.4, trim);
    }
    // The top: lead, and over it a low hipped roof of slates with two chimneys.
    const W = top(cell); if (!skin) { M.slab(W, [], T, () => SVXF_BOARD); continue; }
    M.slab(W, [], T, () => 0x6d7276); const a = X + 0.1, b = C + 0.1, r = 0.5, z = 1.9, q = T + 0.02, peak = 2.0, rows = 6;
    for (let i = 0; i < rows; i++) {
      const s = i / rows, t = (i + 1) / rows, A = [a + (r - a) * s, b + (z - b) * s, q + peak * s], B = [a + (r - a) * t, b + (z - b) * t, q + peak * t], ink = shade(skin.roof, i % 2 ? 0.95 : 1.06);
      for (const k of [-1, 1]) { M.face(W, [[-A[0], k * A[1], A[2]], [A[0], k * A[1], A[2]], [B[0], k * B[1], B[2]], [-B[0], k * B[1], B[2]]], [0, k, 1], ink, 1); M.face(W, [[k * A[0], -A[1], A[2]], [k * A[0], A[1], A[2]], [k * B[0], B[1], B[2]], [k * B[0], -B[1], B[2]]], [k, 0, 1], ink, 1); }
    }
    M.box(W, -r, r, -z, z, q + peak - 0.05, q + peak + 0.12, shade(skin.roof, 1.4), 1);
    for (const k of [-1, 1]) { M.box(W, k * 2.3 - 0.4, k * 2.3 + 0.4, -0.85, 0.85, q, q + 2.75, shade(skin.wall, 0.86), 1); M.box(W, k * 2.3 - 0.48, k * 2.3 + 0.48, -0.93, 0.93, q + 2.4, q + 2.58, SVXF_TRIM, 1); for (const e of [-0.5, 0, 0.5]) M.box(W, k * 2.3 - 0.13, k * 2.3 + 0.13, e - 0.13, e + 0.13, q + 2.75, q + 3.15, 0x86695a, 1); }
  }
  // The rooms at the two sides and the loft are off the ring. (Their cell is 5 more than that of the ring's cell they lie against.)
  for (let c = 0; c < 4; c++) { for (const k of [-1, 1]) M.slab(side(5 + c, k), SVXF_SIDE, -T, paper, stripes(C)); M.slab(top(5 + c), [], -T, () => SVXF_BOARD); }
  for (const k of [-1, 1]) { const W: SvxfWall = { cell: 5, kind: 3, left: k > 0, at: (u, v) => [k * X, H, u, v], u: C, v0: -C, v1: C }; for (const e of [-0.03, 0.03]) M.face(W, [[-C, -C, e], [C, -C, e], [C, C, e], [-C, C, e]], [0, 0, Math.sign(e)], SVXF_BOARD); }
  return M.build(svxfMaterial(turn));
}

// ---- The circus ----
const SVXF_LANE = 18.4, SVXF_V = 9, SVXF_ISLE = 12.8, SVXF_OUT = 23.5;   // m: the truck's circle, its speed (m/s), and the road's inner and outer edges
const svxfArc = (r: number, from: number, to: number, step: number): [number, number][] => { const P: [number, number][] = [], n = Math.round(Math.abs(to - from) / step); for (let i = 0; i <= n; i++) { const a = (from + (to - from) * i / n) * Math.PI / 180; P.push([Math.cos(a) * r, Math.sin(a) * r]); } return P; };
function svxfCircus(ctx: ViewCtx) {
  setCityStyle(STYLES.victorian, null); const root = new THREE.Group(), g = new Batch(), h = new Batch(), sh = new SvgrShade(), on = (x: number, z: number) => Math.abs(z) < 6.2 || Math.abs(x) < 6.2 && z < 0, L = 170;
  svxkFlat(g, -L, -L, L, L, -0.08, 0x6d6b5a); svxkRing(g, SVXF_OUT, 36, 0, 0xb0ab9b); for (const k of [-1, 1]) for (const e of [-1, 1]) svxkFlat(g, k > 0 ? 34 : -L, e > 0 ? 6 : -9.4, k > 0 ? L : -34, e > 0 ? 9.4 : -6, 0, 0xb0ab9b);
  for (const e of [-1, 1]) svxkFlat(g, e > 0 ? 6 : -9.4, -L, e > 0 ? 9.4 : -6, -34, 0, 0xb0ab9b);
  svxkRing(g, SVXF_ISLE - 0.1, SVXF_OUT, 0.03, 0x6b6b69); for (const k of [-1, 1]) svxkFlat(g, k > 0 ? 22 : -L, -6, k > 0 ? L : -22, 6, 0.03, 0x6b6b69);
  svxkFlat(g, -6, -L, 6, -22, 0.03, 0x6b6b69); for (const e of [-1, 1]) g.span(e > 0 ? 6 : -6.3, 0, -L, e > 0 ? 6.3 : -6, 0.14, -22.6, 0xc8c2b2);
  svxkRing(g, SVXF_OUT, SVXF_OUT + 0.35, 0.14, 0xc8c2b2, on); svxkRing(g, SVXF_ISLE - 0.4, SVXF_ISLE, 0.16, 0xc8c2b2); for (const [x0, x1] of [[-L, -22.6], [22.6, L]]) for (const e of [-1, 1]) g.span(x0, 0, e * 6 - (e < 0 ? 0.3 : 0), x1, 0.14, e * 6 + (e > 0 ? 0.3 : 0), 0xc8c2b2);
  // The garden: a paved walk round its edge, grass, and a gravel yard that the house stands in.
  svxkRing(g, 0, SVXF_ISLE - 0.3, 0.12, 0xb0ab9b); svxkRing(g, 0, 11, 0.15, 0x5d6a50); svxkRing(g, 0, 8.2, 0.18, 0xa39c8a); for (const k of [-1, 1]) svxkFlat(g, k > 0 ? 6 : -12, -1, k > 0 ? 12 : -6, 1, 0.2, 0xb4ae9f);
  for (let i = 0; i < 60; i++) { const a = (i + 0.5) / 60 * Math.PI * 2, x = Math.cos(a) * 11, z = Math.sin(a) * 11; if (Math.abs(z) < 1.4) continue; g.boxR(x, 0.45, z, 0.3, 0.6, 1.2, 0x4f5d48, 0, -a, 0); }
  // The terraces round it, broken by the two roads, and those along the roads.
  const kinds: [string, number][] = [["lowhouse", 2], ["plainterrace", 3], ["crowstepgable", 2], ["plainterrace", 2], ["leadmansard", 2], ["orielhouse", 3], ["lowhouse", 2], ["tallhouse", 3]], walls = "rwupborwpu"; let n = 0; const next = (w: number): SvxkHouse => { const [k, f] = kinds[(n * 5) % 8]; return [k, walls[(n++ * 3) % 10], f, w]; };
  for (const [s, from, to, m] of [[1, 17, 163, 13], [-1, 17, 76, 5], [-1, 104, 163, 5]]) { for (let i = 0; i < m; i++) { const a = (from + (to - from) * (i + 0.5) / m) * Math.PI / 180 * s, R = 37; svxkHouse(h, next(2 * R * Math.tan((to - from) / m * Math.PI / 360) - 0.02), Math.cos(a) * R, Math.sin(a) * R, -Math.cos(a), -Math.sin(a), ["gap", "gap"]); } }
  for (const e of [-1, 1]) for (const k of [-1, 1]) for (let i = 0; i < 9; i++) svxkHouse(h, next(7), k * (50.5 + i * 7), e * 9.4, 0, -e, [i || k < 0 ? "party" : "gap", "party"]);
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) svxkHouse(h, next(7), e * 9.4, -50.5 - i * 7, -e, 0, ["party", "party"]);
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { if (s < 0 && i > 5 && i < 11) continue; const a = (24 + 132 * i / 16) * Math.PI / 180 * s, R = 62; svxkHouse(h, ["backrow", walls[(i * 7) % 10], i % 3 ? 2 : 3, 8.9], Math.cos(a) * R, Math.sin(a) * R, -Math.cos(a), -Math.sin(a), ["gap", "gap"], 9); }
  // Lamps and trees on the outer pavement, and people.
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2, x = Math.cos(a) * 32.5, z = Math.sin(a) * 32.5; if (i === 7 || i === 12) continue; if (i % 2) svgrLamp(g, sh, x, z); else svgrTree(g, sh, x, z, 6.4, 0.62, 0.35); }
  for (const x of [-112, -92, -72, 52, 72, 92, 112]) for (const e of [-1, 1]) if ((x / 20 + e) % 2 > 0.5) svgrLamp(g, sh, x, e * 7.2); else svgrTree(g, sh, x + 10, e * 7.4, 6.4, 0.6, 0.35);
  for (const [a, r, c] of [[120, 31, 0x5a4a3f], [116, 31.4, 0x2f333a], [78, 31, 0x494d3f], [35, 30.6, 0x2f333a], [200, 29, 0x3a3340], [240, 30, 0x2f333a], [304, 31, 0x5a4a3f], [330, 30, 0x2f333a]]) { const q = new Batch(), m = g.mark(), A = a * Math.PI / 180; svxkPerson(q, false, c); g.stamp(q.take(), 0, 0, 0, 0); g.transformFrom(m, { ox: Math.cos(A) * r, oz: Math.sin(A) * r, rot: Math.atan2(-Math.cos(A), -Math.sin(A)) }); }
  // (The trees' and lamps' shadows are cut to the straight street's floors, so only their feet's shade is drawn here.)
  root.add(g.build(ctx.mats.solid)!, h.build(ctx.mats.facade())!, svgrSkyDome()); return root;
}

// ---- The camera ----
const svxfEase = (x: number, a: number, b: number) => THREE.MathUtils.smootherstep(x, a, b), svxfMix = THREE.MathUtils.lerp;
// The turn (rad) for a share u of its stretch of the way: a half turn in all, whose rate rises once to an even one over the first three tenths and falls once over the last three.
const svxfTurn = (u: number) => { const q = THREE.MathUtils.clamp(u, 0, 1), r = 0.3, v = Math.PI / (1 - r), ramp = (x: number) => v * r * (x * x * x - x * x * x * x / 2); return q < r ? ramp(q / r) : q > 1 - r ? Math.PI - ramp((1 - q) / r) : v * (q - r / 2); };
// The truck comes up the road, goes three quarters of the way round and leaves by the road on the left. SVXF_IN and SVXF_BYE are where it joins the circle and leaves it, in metres along its way.
const SVXF_WAY = svxkWay([[-90, 3], [-70, 3], [-50, 3], [-36, 3], [-27, 4.5], ...svxfArc(SVXF_LANE, 146, -56, 13), [4.5, -27], [3, -36], [3, -50], [3, -70], [3, -100], [3, -140]]);
const svxfWhen = (hit: (x: number, z: number) => boolean) => { let s = 0; while (!hit(SVXF_WAY.at(s).x, SVXF_WAY.at(s).z)) s += 0.5; return s; };
const SVXF_IN = svxfWhen((x) => x > -16), SVXF_BYE = svxfWhen((x, z) => z < -16 && x < 12), SVXF_BACK = 21;   // m: how far behind the truck the camera is, along its way
const SVXF_STILL = SVXF_IN + 2, SVXF_LONG = 66;   // m along the truck's way: where the house begins to turn, and how much longer it takes to finish
// The camera's place when the truck is "gone" metres along its way: the truck's own way behind it, swung wide on the circle to look across the garden. Where that way bends to join the circle, a point held wide of it
// would all but stop, so the line is rounded there and then travelled at a speed that changes smoothly.
const svxfEye = (() => {
  const step = 0.25, n = Math.floor(SVXF_WAY.len / step), raw = Array.from({ length: n + 1 }, (_, i) => {
    const c = i * step - SVXF_BACK, K = SVXF_WAY.at(c), k = svxfEase(c, SVXF_IN - 24, SVXF_IN + 4) * (1 - svxfEase(c, SVXF_BYE - 16, SVXF_BYE + 14)); return [K.x + Math.min(c, 0) + Math.sin(K.yaw) * 6.5 * k, svxfMix(12.5, 7, k), K.z + Math.cos(K.yaw) * 6.5 * k];
  });
  // (A running mean of numbers `step` apart, over a bell `wide` m to each side, which goes on in a straight line past the ends.)
  const mean = (A: number[], wide: number) => { const m = Math.ceil(wide * 3 / step), at = (i: number) => i < 0 ? A[0] + i * (A[1] - A[0]) : i > n ? A[n] + (i - n) * (A[n] - A[n - 1]) : A[i]; let all = 0; const W = Array.from({ length: 2 * m + 1 }, (_, i) => { const w = Math.exp(-0.5 * ((i - m) * step / wide) ** 2); all += w; return w; }); return A.map((_, i) => W.reduce((q, w, j) => q + w * at(i + j - m), 0) / all); };
  const P = [0, 1, 2].map((j) => mean(raw.map((v) => v[j]), 4.5)), far = [0]; for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(...P.map((A) => A[i] - A[i - 1]))); const even = mean(far, 7.2);
  return (gone: number, out: THREE.Vector3) => { const q = THREE.MathUtils.clamp(gone / step, 0, n - 1), i = Math.floor(q), d = svxfMix(even[i], even[i + 1], q - i); let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (far[m] <= d) a = m; else b = m; } const u = THREE.MathUtils.clamp((d - far[a]) / (far[b] - far[a]), 0, 1); return out.set(svxfMix(P[0][a], P[0][b], u), svxfMix(P[1][a], P[1][b], u), svxfMix(P[2][a], P[2][b], u)); };
})();
const svxfSubject: Subject = {
  about: "the house that turns through itself, in the garden of a circus: turn= fixes its turn (degrees), still=1 leaves it ordinary; cam=ring (follows the truck round it), crane, low, front, side",
  make(ctx, p): Built {
    const root = new THREE.Group(), turn = { value: 0 }, body = svxfHouse(turn), house = new THREE.Group(), count = svxkCount(ctx, "svxfour"); root.add(svxfCircus(ctx), house); house.add(body); house.rotation.y = -Math.PI / 2; house.position.y = 0.18;
    const drive = svxkTruck(ctx); root.add(drive.truck.root);
    const shadow = new SvxkHull(SVGR_SHADE, 0.24), floor = new SvxkHull(new THREE.MeshLambertMaterial({ color: 0x4c3d30 }), 0.2); shadow.mesh.renderOrder = 1; root.add(shadow.mesh, floor.mesh);
    // The sitters, one behind the wide window of each of the three outsides, each with a chair and a lamp.
    const sitters = SVXF_SKINS.flatMap((_, i) => [1, -1].map((side) => {
      const b = new Batch(), lit = new Batch(), o = new THREE.Group(); svxkPerson(b, true, [0x2f333a, 0x3a3f4c, 0x4a3436][i]); const c = [0x6b2f2c, 0x4f5d48, 0x7c5f3e][i];
      b.box(0, 0.3, 0, 0.8, 0.3, 0.7, c); b.box(0, 0.75, -0.38, 0.85, 1.15, 0.18, c); for (const k of [-1, 1]) b.box(k * 0.45, 0.45, 0.02, 0.16, 0.5, 0.75, c);
      b.cyl(1.1, 0.04, -0.1, 0.2, 0.06, 0x2b3034, 10); b.cyl(1.1, 0.9, -0.1, 0.03, 1.7, 0x2b3034, 6); lit.cone(1.1, 1.95, -0.1, 0.42, 0.55, 0xffd98a, 10);
      o.add(b.build(ctx.mats.solid)!, lit.build(ctx.mats.glow)!); house.add(o); return { o, side, cell: i };
    }));
    const eye = new THREE.Vector3(), look = new THREE.Vector3(), a = new THREE.Vector3(), from = SVXF_IN - num(p, "lead", 24); let fov = 40;
    const pose = (t: number, cam?: string) => {
      const gone = from + SVXF_V * t, T = SVXF_WAY.at(gone), c = gone - SVXF_BACK, k = svxfEase(c, SVXF_IN - 24, SVXF_IN + 4) * (1 - svxfEase(c, SVXF_BYE - 16, SVXF_BYE + 14));
      svxfEye(gone, eye); const ahead = SVXF_WAY.at(gone + 16); look.set(ahead.x, 1.2, ahead.z).lerp(a.set(T.x * 0.38, 3.6, T.z * 0.38), k); fov = svxfMix(42, 40, k);
      if (cam === "front") { eye.set(-30, 7, 0); look.set(0, 3.4, 0); } if (cam === "side") { eye.set(-6, 6, 26); look.set(0, 3.4, 0); } if (cam === "crane" || cam === "low") { const q = svxfEase(t, 2, 11), b = (172 - 180 * q) * Math.PI / 180, high = cam === "crane"; eye.set(Math.cos(b) * (high ? 27 - 9 * Math.sin(q * Math.PI) : 16.5), high ? 6 + 21 * Math.sin(q * Math.PI) : 2.6, Math.sin(b) * (high ? 27 - 9 * Math.sin(q * Math.PI) : 16.5)); look.set(0, high ? 3 : 4, 0); }
      return { T, gone };
    };
    return {
      root, focus: new THREE.Vector3(0, 4, 0), size: 20, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        const { T, gone } = pose(t, shot.params.cam); drive.pose(T.x, T.z, T.yaw, gone, SVXF_V, t, SVXF_WAY.curve(gone));
        turn.value = shot.params.turn !== undefined ? num(shot.params, "turn", 0) * Math.PI / 180 : p.still ? 0 : svxfTurn((gone - SVXF_STILL) / SVXF_LONG);
        const A = (c: number) => c * Math.PI / 2 - turn.value, foot: number[][] = [], fall: number[][] = [];
        for (const x of [-1, 1]) for (const f of [-1, 1]) for (const c of [0, 2]) { const q = svxfAt(x * SVXF_X, SVXF_H, f * SVXF_C, SVXF_C, A(c)); foot.push([-q[2], q[0]]); fall.push([-q[2], q[0]], svxkCast(-q[2], q[1], q[0])); }
        floor.set(foot); shadow.set(fall);
        sitters.forEach(({ o, side, cell }) => { const q = svxfAt(side * SVXF_X * 0.74, 0, -1.4, SVXF_C * 0.8, A(cell)); o.position.set(q[0], 0.04, q[2]); o.scale.setScalar(q[3] * 1.12); o.rotation.y = side * Math.PI / 2; });
        svgrLight(ctx, 0, ctx.scene); count(t);
      },
      camera(cam, shot, t) { pose(t, shot.params.cam); cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look); if (shot.params.fov === undefined) cam.fov = fov; return true; },
    };
  },
};
export const SUBJECTS_SVXFOUR: Record<string, Subject> = { svxfour: svxfSubject };
