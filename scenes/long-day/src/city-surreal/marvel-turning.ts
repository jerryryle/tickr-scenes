// The house that turns through itself, a marvel: a plain square town house in the garden of a circus. It is the shell of a four-dimensional box, and as the truck drives round it the box
// turns in the plane of the house's depth and the fourth direction. The turned box is projected back to three dimensions in the vertex shader.
//
// The box has eight **cells**. Four of them form a ring in that plane: the outside of the house (0), the front room (1), the inner house (2) and the back room (3). As the box turns, each cell
// of the ring takes the place of the one before it, so the outside of the house is cell 0 at first, cell 1 after a quarter turn, cell 2 after a half and cell 3 after three quarters. The four are
// dressed as the outsides of houses, each in a wall of its own, and the other cells as rooms. After the whole turn it is the house that it was. A wall between two cells is two half slabs back
// to back, each dressed by the cell it faces.
//
// The truck goes once round and a third, because there is no street to leave by the first time. The street that it came in by is a terrace when it is next seen, and the street to the east is a
// terrace until the truck has passed it. Each changes only while none of it is in the picture, as in the house with too many sides (marvel-sides.ts).
//
// All feet stand at y = 0, which the projection leaves where it is, so the house always stands on the ground.
//
// The circus's own frame has its middle at the origin and x and z as the marvel's.
import * as THREE from "three@0.187.0";
import type { MarvelMaker, MarvelMats } from "./marvel-show.ts";
import type { MgHouse, MgPoint } from "./marvel-geometry.ts";
import type { MgStander, MgWalker } from "./marvel-geometry-folk.ts";
import { shade } from "../colour.ts";
import { applyExactFog } from "../engine.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { LAMPS_ON } from "../nightlight.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";
import { MG_CAST, MG_ROAD, MG_SHADE, MG_WALL, MgGround, MgHull, MgShade, mgDispose, mgFollow, mgHouse, mgKerb, mgLamp, mgLit, mgPolar, mgRows, mgSky, mgTree, mgWalls } from "./marvel-geometry.ts";
import { MgFolk, mgSitter } from "./marvel-geometry-folk.ts";
import { mgClamp, mgEase, mgMix } from "./marvel-geometry-path.ts";
import { TURNING_JOIN, TURNING_LEAVE, TURNING_TRACK, TURNING_V, TURNING_WAY, TURNING_X, turningGone } from "./marvel-turning-way.ts";
import { applySurrealLamps } from "./surreal-walls.ts";

// ---- The box ----
const TURNING_WIDE = 3.9, TURNING_HIGH = 6.9, TURNING_DEEP = 4.1;   // m: half the house's width, its height, and half its depth, which is also half its reach in the fourth direction
const TURNING_EYE = 2.45 * TURNING_DEEP, TURNING_THICK = 0.17;    // the projection's eye in the fourth direction, which makes the inner house 0.42 of the outer, and the thickness of a half slab (m)
const TURNING_SKINS = [{ wall: 0x8d6a5e, door: 0x26362f, roof: 0x43484f }, { wall: 0xc4baa4, door: 0x5a2a28, roof: 0x565b60 }, { wall: 0x7f8a94, door: 0x2f333a, roof: 0x3e4147 }, { wall: 0xb59a68, door: 0x4a3436, roof: 0x4b5057 }];
const TURNING_TRIM = 0xe6dfcf, TURNING_PAPER = [0xa9a27c, 0x98926d], TURNING_BOARD = 0xd8d0bd;
// A point of the box, as it is stored for cell 0, turned by `a` and projected.
function turningPoint(x: number, y: number, f: number, w: number, a: number): [number, number, number, number] {
  const F = f * Math.cos(a) + w * Math.sin(a), W = w * Math.cos(a) - f * Math.sin(a), S = (TURNING_EYE - TURNING_DEEP) / (TURNING_EYE - W); return [x * S, y * S, F * S, S];
}
// A slab's vertex is stored as if its cell were the outside: `position` is its place in the middle of the wall (across, up, deep), and aFour holds its fourth coordinate, how far it stands out from the wall, the
// directions of the wall (0 across and up, 1 deep and up, 2 across and deep, 3 deep and fourth; plus 4 where they are left-handed) and its cell's place in the ring, or 5 more than that of the ring's cell it lies against for a room off the ring. `normal` is in the slab's own frame.
// aGrow is 1 for a roof, which rises as its cell turns outwards.
const TURNING_GLSL = `
const float HX = ${TURNING_WIDE.toFixed(4)}, HZ = ${TURNING_DEEP.toFixed(4)}, EYE = ${TURNING_EYE.toFixed(4)}, NEAR = ${(TURNING_EYE - TURNING_DEEP).toFixed(4)}, FOOT = ${(TURNING_THICK + 0.02).toFixed(4)}, THICK = ${TURNING_THICK.toFixed(4)}, LAG = 2.4, FLIP = ${(TURNING_DEEP / TURNING_EYE).toFixed(4)};
attribute vec4 aFour; attribute float aGrow; uniform float uTurn; varying float vTurningLit; varying float vTurningRoom;
void turningMove(out vec3 P, out vec3 n) {
  float cell = aFour.w, a = (cell > 3.5 ? 0.0 : cell) * 1.5707963 - uTurn, c = cos(a), s = sin(a); int kind = int(aFour.z + 0.5); float hand = 1.0; if (kind > 3) { kind -= 4; hand = -1.0; }
  if (cell > 3.5) { a = (cell - 5.0) * 1.5707963 - uTurn; c = cos(a); s = sin(a); }
  float out1 = cell > 3.5 ? 0.0 : smoothstep(0.34, 0.5, c);   // (a cell turns inside out where c is ${(TURNING_DEEP / TURNING_EYE).toFixed(3)})
  // Where a piece runs on past the end of its wall it covers the corner of an outside, and stops as far short of the corner of a room. It runs less far on a wall that the projection stretches.
  vec3 at = position; float sx = position.x < 0.0 ? -1.0 : 1.0, sz = position.z < 0.0 ? -1.0 : 1.0, ox = max(abs(at.x) - HX, 0.0), oz = max(abs(at.z) - HZ, 0.0), F0 = sz * min(abs(at.z), HZ) * c + aFour.x * s, W0 = aFour.x * c - sz * min(abs(at.z), HZ) * s, S0 = NEAR / (EYE - W0);
  float far = length(vec3(at.xy, F0) * S0 / (EYE - W0) * -s + vec3(0.0, 0.0, c * S0)), run = 2.0 * out1 - 1.0, slim = min(1.0, S0 / far); at.x = sx * (min(abs(at.x), HX) + ox * run); at.z = sz * (min(abs(at.z), HZ) + oz * run * slim * slim);
  float F = at.z * c + aFour.x * s, W = aFour.x * c - at.z * s, S = NEAR / (EYE - W), dS = S / (EYE - W);
  vec3 q = vec3(at.xy, F), dX = vec3(S, 0.0, 0.0), dY = vec3(0.0, S, 0.0), dF = q * dS * -s + vec3(0.0, 0.0, c * S), dW = q * dS * c + vec3(0.0, 0.0, s * S);
  // Flat as they are, the walls of cell 1 would all come through the front at one moment. So where they meet its edge they start up to LAG m behind it, just inside the walls that run back from there, and catch up:
  // the small house comes out of the middle of the front and spreads. (LAG is worked out along the line from the edge to the next corner of the ring, whose places are 1 and 2 here.)
  // The walls of cell 2 would all sink into the back at one moment too, which the camera is in front of by then. They go the same way in reverse.
  vec3 back = vec3(0.0); float way = s < 0.0 ? -1.0 : 1.0; if ((kind == 1 || kind == 2) && (abs(cell - 1.0) < 0.5 || abs(cell - 6.0) < 0.5 || s < 0.0 && (abs(cell - 2.0) < 0.5 || abs(cell - 7.0) < 0.5))) {
    float late = smoothstep(-0.1, 0.3, c) * (1.0 - smoothstep(0.42, 0.88, c)), S1 = NEAR / (EYE - HZ * (c + way * s)), S2 = NEAR / (EYE - HZ * (way * s - c)), F1 = HZ * (s - way * c) * S1, F2 = HZ * (-s - way * c) * S2;
    back = vec3(at.xy * (S2 - S1), F2 - F1) * min(1.0, LAG * late / abs(F2 - F1)) - vec3(at.xy * 0.11 * smoothstep(0.0, 0.3, late), 0.0); dF -= back * way * 0.5 / HZ;
  }
  vec3 U = kind == 1 || kind == 3 ? dF : dX, V = kind == 2 ? dF : kind == 3 ? dW : dY, N = normalize(cross(U, V)) * hand;
  // What stands out from a wall sinks nearly flush with it while a cell on either side of the wall turns inside out. All of that cell's walls pass through one plane then, and the stone would show through them.
  float next = kind == 0 ? (position.z > 0.0 ? -s : s) : c, sink = mix(0.06, 1.0, min(smoothstep(0.12, 0.4, abs(c - FLIP)), smoothstep(0.12, 0.4, abs(next - FLIP))));
  float up = aFour.y; if (cell < 3.5 && aGrow < 0.5) up = min(up, THICK) + max(up - THICK, 0.0) * sink; if (aGrow > 0.5) up = FOOT + (up - FOOT) * mix(0.03, 1.0, smoothstep(0.42, 0.93, c));
  P = q * S + N * up * S; P += back * 0.5 * (1.0 - way * at.z / HZ); n = normalize((normal.x * normalize(cross(V, N)) + normal.y * normalize(cross(N, U))) * hand + normal.z * N);
  vTurningLit = cell > 3.5 ? 0.62 : mix(0.5, 1.0, out1); vTurningRoom = 1.0 - out1;
}`;
// It is lit by the town's lamps, and its rooms by lamps of their own after dark.
function turningMaterial(turn: { value: number }): THREE.Material {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); applySurrealLamps(mat); applyExactFog(mat); const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, { uTurn: turn, uTurningNight: LAMPS_ON });
    sh.vertexShader = sh.vertexShader.replace("void main() {", `${TURNING_GLSL}\nvoid main() {`).replace("#include <beginnormal_vertex>", "vec3 turned; vec3 objectNormal; turningMove(turned, objectNormal);").replace("#include <begin_vertex>", "vec3 transformed = turned;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying float vTurningLit; varying float vTurningRoom; uniform float uTurningNight;\nvoid main() {")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= vTurningLit;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, 1.05, 0.55) * vTurningRoom * uTurningNight;");
  };
  mat.customProgramCacheKey = () => key + "|turning"; return mat;
}
type TurningHole = [u0: number, u1: number, v0: number, v1: number];
// The wall a piece is drawn on: its cell, its kind, whether it is left-handed, and where (u, v) lies in the box.
interface TurningWall { cell: number; kind: number; left: boolean; at(u: number, v: number): [number, number, number, number]; u: number; v0: number; v1: number }
class TurningMesh {
  private pos: number[] = []; private nrm: number[] = []; private col: number[] = []; private four: number[] = []; private grow: number[] = []; private c = new THREE.Color();
  // A flat four-cornered face, its corners [u, v, n] in the slab's frame, facing `face` there.
  face(W: TurningWall, P: number[][], face: number[], ink: number, grow = 0) {
    const e = (i: number, j: number) => P[i].map((v, k) => v - P[j][k]), a = e(1, 0), b = e(2, 0), N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...N), back = N[0] * face[0] + N[1] * face[1] + N[2] * face[2] < 0, n = N.map((v) => v / l * (back ? -1 : 1));
    this.c.setHex(ink); for (const i of back !== W.left ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const [u, v, h] = P[i], [x, y, f, w] = W.at(u, v); this.pos.push(x, y, f); this.nrm.push(n[0], n[1], n[2]); this.col.push(this.c.r, this.c.g, this.c.b); this.four.push(w, h, W.kind + (W.left ? 4 : 0), W.cell); this.grow.push(grow);
    }
  }
  box(W: TurningWall, u0: number, u1: number, v0: number, v1: number, n0: number, n1: number, ink: number, grow = 0) {
    this.face(W, [[u0, v0, n1], [u1, v0, n1], [u1, v1, n1], [u0, v1, n1]], [0, 0, 1], ink, grow); this.face(W, [[u0, v0, n0], [u0, v0, n1], [u0, v1, n1], [u0, v1, n0]], [-1, 0, 0], ink, grow); this.face(W, [[u1, v0, n0], [u1, v0, n1], [u1, v1, n1], [u1, v1, n0]], [1, 0, 0], ink, grow);
    this.face(W, [[u0, v1, n0], [u1, v1, n0], [u1, v1, n1], [u0, v1, n1]], [0, 1, 0], ink, grow); this.face(W, [[u0, v0, n0], [u1, v0, n0], [u1, v0, n1], [u0, v0, n1]], [0, -1, 0], ink, grow);
  }
  // A half slab from n = 0 out to `out` (or in, below 0), with holes through it. `ink` gives the colour at a place. `cuts` are more lines across to divide it at.
  slab(W: TurningWall, holes: TurningHole[], out: number, ink: (u: number, v: number) => number, cuts: number[] = []) {
    const e = TURNING_THICK, uniq = (q: number[]) => [...new Set(q.map((v) => +v.toFixed(4)))].sort((a, b) => a - b), us = uniq([-W.u - e, W.u + e, ...holes.flatMap((h) => [h[0], h[1]]), ...cuts]), vs = uniq([W.v0, W.v1, ...holes.flatMap((h) => [h[2], h[3]])]), open = (i: number, j: number) => { const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2; return holes.some((h) => u > h[0] && u < h[1] && v > h[2] && v < h[3]); }, edge = shade(TURNING_TRIM, 0.85);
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
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.name = "turning-house"; return m;
  }
}
// The holes in a wall across the house, with its door in the middle, and in a side wall, with one wide window low down for the sitter.
const TURNING_DOOR: TurningHole = [-0.62, 0.62, 0.3, 2.75];
const TURNING_ACROSS: TurningHole[] = [...[-2.35, 2.35].flatMap((u): TurningHole[] => [[u - 0.65, u + 0.65, 0.95, 2.85], [u - 0.6, u + 0.6, 4.1, 5.9]]), [-0.6, 0.6, 4.1, 5.9]];
const TURNING_SIDE: TurningHole[] = [[-3.1, 0.3, 0.6, 2.95], [1.6, 2.9, 0.95, 2.85], ...[-2.4, 0, 2.4].map((u): TurningHole => [u - 0.6, u + 0.6, 4.1, 5.9])];
function* turningHouse(turn: { value: number }) {
  const M = new TurningMesh(), X = TURNING_WIDE, C = TURNING_DEEP, H = TURNING_HIGH, T = TURNING_THICK;
  const across = (cell: number, k: number): TurningWall => ({ cell, kind: 0, left: k < 0, at: (u, v) => [u, v, k * C, C], u: X, v0: 0, v1: H });
  // (Deep and up make a frame that faces -x, so the wall at +x is the left-handed one.)
  const side = (cell: number, k: number): TurningWall => ({ cell, kind: 1, left: k > 0, at: (u, v) => [k * X, v, u, C], u: C, v0: 0, v1: H });
  // (Across and deep make a frame that faces down.)
  const top = (cell: number): TurningWall => ({ cell, kind: 2, left: true, at: (u, v) => [u, H, v, C], u: X, v0: -C - T, v1: C + T });
  const paper = (u: number) => TURNING_PAPER[Math.abs(Math.floor(u / 0.55)) % 2], stripes = (w: number) => Array.from({ length: Math.ceil(2 * w / 0.55) }, (_, i) => (Math.ceil(-w / 0.55) + i) * 0.55).filter((v) => v < w);
  for (let cell = 0; cell < 4; cell++) {
    const skin = TURNING_SKINS[cell], walls: [TurningWall, TurningHole[], boolean][] = [[across(cell, 1), TURNING_ACROSS, true], [across(cell, -1), TURNING_ACROSS, true], [side(cell, 1), TURNING_SIDE, false], [side(cell, -1), TURNING_SIDE, false]];
    for (const [W, holes, door] of walls) {
      yield; const all = door ? [...holes, TURNING_DOOR] : holes; if (!skin) { M.slab(W, all, T, paper, stripes(W.u)); continue; }
      M.slab(W, all, T, (_u, v) => v < 0.5 ? shade(skin.wall, 0.8) : skin.wall);
      const e = W.u + T, trim = TURNING_TRIM, tone = shade(skin.wall, 0.72);
      for (const [a, b, c, d] of holes) {
        M.box(W, a - 0.15, b + 0.15, d, d + 0.26, T, T + 0.07, trim); M.box(W, a - 0.18, b + 0.18, c - 0.15, c, T, T + 0.14, trim);
        for (const [p, q] of [[a, a + 0.09], [b - 0.09, b], ...(b - a > 2 ? [[a + 1.1, a + 1.2], [b - 1.2, b - 1.1]] : [[(a + b) / 2 - 0.035, (a + b) / 2 + 0.035]])]) M.box(W, p, q, c, d, 0, 0.07, trim);
        for (const y of [c + 0.045, (c + d) / 2, d - 0.045]) M.box(W, a, b, y - 0.045, y + 0.045, 0, 0.08, trim);
      }
      if (door) { const [a, b, c, d] = TURNING_DOOR; M.box(W, a, b, c, d, 0, 0.06, skin.door); for (const k of [-1, 1]) { M.box(W, k * 0.3 - 0.2, k * 0.3 + 0.2, c + 0.2, c + 1, 0.06, 0.1, shade(skin.door, 1.35)); M.box(W, k * 0.3 - 0.2, k * 0.3 + 0.2, c + 1.2, d - 0.2, 0.06, 0.1, shade(skin.door, 1.35)); M.box(W, k * 0.8 - 0.14, k * 0.8 + 0.14, 0, d + 0.1, T, T + 0.16, trim); } M.box(W, -1.1, 1.1, d + 0.1, d + 0.42, T, T + 0.34, trim); M.box(W, -0.95, 0.95, 0, 0.3, T, T + 0.55, 0xb4ae9f); }
      // The band between the floors, the brick courses as faint lines, the corner stones and the cornice.
      M.box(W, -e, e, 3.42, 3.64, T, T + 0.07, trim); for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const w = i % 2 ? 0.62 : 0.38; M.box(W, k > 0 ? e - w : -e - 0.05, k > 0 ? e + 0.05 : -e + w, 0.5 + i * 0.66, 0.5 + i * 0.66 + 0.58, T, T + 0.05, trim); }
      M.box(W, -e - 0.12, e + 0.12, H - 0.62, H - 0.42, T, T + 0.14, tone); M.box(W, -e - 0.36, e + 0.36, H - 0.42, H + 0.1, T, T + 0.4, trim);
    }
    // The top: lead, and over it a low hipped roof of slates with two chimneys.
    const W = top(cell); if (!skin) { M.slab(W, [], T, () => TURNING_BOARD); continue; }
    M.slab(W, [], T, () => 0x6d7276); const a = X + 0.1, b = C + 0.1, r = 0.5, z = 1.9, q = T + 0.02, peak = 2.0, rows = 6;
    for (let i = 0; i < rows; i++) {
      const s = i / rows, t = (i + 1) / rows, A = [a + (r - a) * s, b + (z - b) * s, q + peak * s], B = [a + (r - a) * t, b + (z - b) * t, q + peak * t], ink = shade(skin.roof, i % 2 ? 0.95 : 1.06);
      for (const k of [-1, 1]) { M.face(W, [[-A[0], k * A[1], A[2]], [A[0], k * A[1], A[2]], [B[0], k * B[1], B[2]], [-B[0], k * B[1], B[2]]], [0, k, 1], ink, 1); M.face(W, [[k * A[0], -A[1], A[2]], [k * A[0], A[1], A[2]], [k * B[0], B[1], B[2]], [k * B[0], -B[1], B[2]]], [k, 0, 1], ink, 1); }
    }
    M.box(W, -r, r, -z, z, q + peak - 0.05, q + peak + 0.12, shade(skin.roof, 1.4), 1);
    for (const k of [-1, 1]) { M.box(W, k * 2.3 - 0.4, k * 2.3 + 0.4, -0.85, 0.85, q, q + 2.75, shade(skin.wall, 0.86), 1); M.box(W, k * 2.3 - 0.48, k * 2.3 + 0.48, -0.93, 0.93, q + 2.4, q + 2.58, TURNING_TRIM, 1); for (const e of [-0.5, 0, 0.5]) M.box(W, k * 2.3 - 0.13, k * 2.3 + 0.13, e - 0.13, e + 0.13, q + 2.75, q + 3.15, 0x86695a, 1); }
  }
  // The rooms at the two sides and the loft are off the ring. (Their cell is 5 more than that of the ring's cell they lie against.)
  for (let c = 0; c < 4; c++) { for (const k of [-1, 1]) M.slab(side(5 + c, k), TURNING_SIDE, -T, paper, stripes(C)); M.slab(top(5 + c), [], -T, () => TURNING_BOARD); }
  for (const k of [-1, 1]) { const W: TurningWall = { cell: 5, kind: 3, left: k > 0, at: (u, v) => [k * X, H, u, v], u: C, v0: -C, v1: C }; for (const e of [-0.03, 0.03]) M.face(W, [[-C, -C, e], [C, -C, e], [C, C, e], [-C, C, e]], [0, 0, Math.sign(e)], TURNING_BOARD); }
  return M.build(turningMaterial(turn));
}

// ---- The circus ----
const TURNING_ISLE = 12.8, TURNING_OUT = 23.5, TURNING_FRONT = 37, TURNING_ROWS = 50.5, TURNING_YARD = 0.18;   // m from the circus's middle: the road's inner and outer edges, the fronts of the houses and where the rows of its two streets begin; and how high the yard is that the house stands in
const TURNING_KINDS: [string, number][] = [["lowhouse", 2], ["plainterrace", 3], ["crowstepgable", 2], ["plainterrace", 2], ["leadmansard", 2], ["orielhouse", 3], ["lowhouse", 2], ["tallhouse", 3]], TURNING_WALLS = "rwupborwpu";
const turningFloor = (x: number, z: number) => { const r = Math.hypot(x, z); return r > TURNING_ISLE && (r < TURNING_OUT || Math.abs(z) < MG_ROAD) ? 0 : CURB_H; };
const turningEdge = (v: number) => (r: number) => Math.asin(v / r) * 180 / Math.PI, TURNING_FAR = TURNING_FRONT + 0.6, TURNING_LAID = 0.012, TURNING_GAP = 17;   // (degrees to each side of a street's middle: where the terraces beside it end)
const turningTerrace = (n: number, w: number): MgHouse => { const [k, f] = TURNING_KINDS[(n * 5) % 8]; return [k, TURNING_WALLS[(n * 3) % 10], f, w]; };
// Stands a house on the circle r, `a` degrees round from the east by the south, with its front to the middle.
const turningStand = (h: Batch, H: MgHouse, a: number, r: number) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); mgHouse(h, H, c * r, s * r, -c, -s, { ends: ["gap", "gap"] }); };
// The place at `i` of the 16 round the pavement, which has a lamp or a tree.
const turningPost = (b: Batch, sh: MgShade, lit: number[], i: number) => { const [x, z] = mgPolar(32.5, (i + 0.5) * 22.5); if (i % 2) mgLamp(b, sh, lit, x, z); else mgTree(b, sh, x, z, 6.4, 0.62); };
function* turningGroup(mats: MarvelMats, G: MgGround, h: Batch, b: Batch, sh: MgShade, lit: number[]): Generator<void, THREE.Group, void> {
  const g = new THREE.Group(), s = sh.build(); yield; g.add(G.build()); yield; g.add(h.build(mgWalls())!); yield; g.add(b.build(mats.solid)!); if (s) g.add(s); mgLit(g, lit); return g;
}
// What is there in both forms of the two openings: the road round the garden, the garden, and the terraces in the north and in the south with the row behind them.
function* turningPlace(mats: MarvelMats): Generator<void, THREE.Group, void> {
  const G = new MgGround([TURNING_X, 0]), b = new Batch(), h = new Batch(), sh = new MgShade(turningFloor), lit: number[] = [], I = TURNING_ISLE, O = TURNING_OUT, edge = turningEdge(MG_ROAD), y = TURNING_LAID;
  G.ring("setts", [0, 0], I + 0.5, O - 0.5, 0, 360, y); G.ring("setts", [0, 0], I - 0.1, I + 0.5, 0, 360, y, { shade: 0.72 });
  for (const s of [90, 270]) { G.ring("setts", [0, 0], O - 0.5, O, (r) => s + edge(r), (r) => s + 180 - edge(r), y, { shade: 0.72 }); G.ring("flags", [0, 0], O, TURNING_FAR, (r) => s + edge(r), (r) => s + 180 - edge(r), CURB_H + 0.004, { round: true }); mgKerb(b, O, s + edge(O), s + 180 - edge(O)); }
  for (let i = 0; i < 24; i++) { const [x0, z0] = mgPolar(35, i * 15), [x1, z1] = mgPolar(35, i * 15 + 15), [x2, z2] = mgPolar(130, i * 15 + 15), [x3, z3] = mgPolar(130, i * 15); b.tri(x0, -0.06, z0, x1, -0.06, z1, x2, -0.06, z2, 0x6f695c); b.tri(x0, -0.06, z0, x2, -0.06, z2, x3, -0.06, z3, 0x6f695c); }
  // The garden: a paved walk round its edge, a hedge, grass, and a gravel yard that the house stands in.
  const disc = (r: number, top: number, ink: number) => b.cyl(0, top / 2, 0, r, top, ink, 72); disc(I, 0.16, 0xc8c2b2); disc(I - 0.35, 0.165, 0xb0ab9b); disc(11, 0.17, 0x5d6a50); disc(8.2, TURNING_YARD, 0xa39c8a); for (const k of [-1, 1]) b.span(Math.min(k * 6, k * 12), 0, -1, Math.max(k * 6, k * 12), 0.19, 1, 0xb4ae9f);
  for (let i = 0; i < 60; i++) { const a = (i + 0.5) / 60 * Math.PI * 2, x = Math.cos(a) * 11, z = Math.sin(a) * 11; if (Math.abs(z) > 1.4) b.boxR(x, 0.45, z, 0.3, 0.6, 1.2, 0x4f5d48, 0, -a, 0); }
  yield;
  const m = 13, wide = 180 - 2 * TURNING_GAP; let n = 0;
  for (const s of [1, -1]) { for (let i = 0; i < m; i++) turningStand(h, turningTerrace(n++, 2 * TURNING_FRONT * Math.tan(wide / m * Math.PI / 360) - 0.02), (TURNING_GAP + wide * (i + 0.5) / m) * s, TURNING_FRONT); yield; for (let i = 0; i < 17; i++) turningStand(h, ["backrow", TURNING_WALLS[(i * 7) % 10], i % 3 ? 2 : 3, 8.9], (24 + 132 * i / 16) * s, 62); yield; }
  for (let i = 0; i < 16; i++) if (Math.abs(mgPolar(32.5, (i + 0.5) * 22.5)[1]) >= 8) turningPost(b, sh, lit, i);
  return yield* turningGroup(mats, G, h, b, sh, lit);
}
// The two forms of the opening in the west (-1) or the east (1): shut, with a terrace across it and two rows behind, and open, with its street as far as the marvel's own end.
function* turningOpening(mats: MarvelMats, way: -1 | 1): Generator<void, { shut: THREE.Group; open: THREE.Group }, void> {
  const O = TURNING_OUT, J = TURNING_ROWS, s = way > 0 ? 90 : 270, turn = way > 0 ? 0 : 180, edge = turningEdge(MG_ROAD), y = TURNING_LAID;
  const shut = yield* (function* (): Generator<void, THREE.Group, void> {
    const G = new MgGround([TURNING_X, 0]), b = new Batch(), h = new Batch(), sh = new MgShade(() => CURB_H), lit: number[] = [], each = 2 * TURNING_GAP / 3;
    G.ring("setts", [0, 0], O - 0.5, O, (r) => s - edge(r), (r) => s + edge(r), y, { shade: 0.72 }); G.ring("flags", [0, 0], O, TURNING_FAR, (r) => s - edge(r), (r) => s + edge(r), CURB_H + 0.004, { round: true }); mgKerb(b, O, s - edge(O), s + edge(O));
    for (const i of [-1, 0, 1]) turningStand(h, turningTerrace(i + (way > 0 ? 4 : 9), 2 * TURNING_FRONT * Math.tan(each * Math.PI / 360) - 0.02), turn + i * each, TURNING_FRONT);
    for (const i of [-2, -1, 0, 1, 2]) turningStand(h, ["backrow", TURNING_WALLS[(i * 7 + 21) % 10], i % 2 ? 2 : 3, 8.9], turn + i * 8.25, 62); for (let i = -3; i <= 3; i++) turningStand(h, ["backrow", TURNING_WALLS[(i * 3 + 14) % 10], i % 2 ? 3 : 2, 8.9], turn + i * 6.7, 77);
    for (const i of way > 0 ? [3, 4] : [11, 12]) turningPost(b, sh, lit, i);
    return yield* turningGroup(mats, G, h, b, sh, lit);
  })(); yield;
  // (Its ordinary part first, which is drawn in the marvel's frame.)
  const G = new MgGround([TURNING_X, 0]), b = new Batch(), h = new Batch(), sh = new MgShade(turningFloor), lit: number[] = [];
  if (way < 0) yield* mgRows(G, h, lit, MARVEL_MOUTH, TURNING_X - J, 21, ["street", "gap"]); else yield* mgRows(G, h, lit, TURNING_X + J, TURNING_WAY.length - MARVEL_MOUTH, 23, ["gap", "street"]);
  G.batch.transformFrom(0, { ox: -TURNING_X, oz: 0, rot: 0 }); h.transformFrom(0, { ox: -TURNING_X, oz: 0, rot: 0 }); for (let i = 0; i < lit.length; i += 3) lit[i] -= TURNING_X;
  G.ring("setts", [0, 0], O - 0.5, O, (r) => s - edge(r), (r) => s + edge(r), y);
  const rect = (kind: "setts" | "flags", p: number, v0: number, q: number, v1: number, up: number, dark = 1) => G.rect(kind, Math.min(way * p, way * q), v0, Math.max(way * p, way * q), v1, up, { shade: dark }), u = Math.sqrt(O * O - MG_ROAD * MG_ROAD), x = way < 0 ? -44 : 40;
  rect("setts", O - 1.4, -MG_ROAD + 0.45, J, MG_ROAD - 0.45, 0);
  for (const e of [-1, 1]) {
    rect("setts", u, Math.min(e * 5.55, e * 6), J, Math.max(e * 5.55, e * 6), 0, 0.72); rect("flags", 34, Math.min(e * 6, e * 9.4), J, Math.max(e * 6, e * 9.4), CURB_H); b.span(Math.min(way * u, way * J), -0.05, Math.min(e * 6, e * 6.3), Math.max(way * u, way * J), CURB_H + 0.01, Math.max(e * 6, e * 6.3), 0xc0baa9);
    if (e === way) mgLamp(b, sh, lit, x, e * 6.75); else mgTree(b, sh, x, e * 6.75, 6.4, 0.6);
  }
  return { shut, open: yield* turningGroup(mats, G, h, b, sh, lit) };
}

// ---- The film ----
// The turn (rad) for a share u of its stretch of the way: a whole turn, whose rate rises once to an even one over the first TURNING_RAMP and falls once over the last.
const TURNING_LONG = 112.2, TURNING_RAMP = 19.8, TURNING_START = TURNING_JOIN + 2;   // m along the truck's way: how long the turn takes and how long its rate rises, and where it begins
const turningTurn = (gone: number) => { const q = mgClamp((gone - TURNING_START) / TURNING_LONG), r = TURNING_RAMP / TURNING_LONG, v = 2 * Math.PI / (1 - r), ramp = (x: number) => v * r * (x * x * x - x * x * x * x / 2); return q < r ? ramp(q / r) : q > 1 - r ? 2 * Math.PI - ramp((1 - q) / r) : v * (q - r / 2); };
const turningAt = (d: number): MgPoint => { const [x, z] = TURNING_TRACK.at(d); return [x - TURNING_X, z]; };
// How much the camera looks across the garden, when it is `c` metres along the truck's way.
const TURNING_BACK = 21, turningAcross = (c: number) => mgEase(c, TURNING_JOIN - 24, TURNING_JOIN + 4) * (1 - mgEase(c, TURNING_LEAVE - 40, TURNING_LEAVE + 10));   // (TURNING_BACK: m along its way that the camera is behind the truck)
// The camera's place when the truck is `gone` metres along its way: the truck's own way behind it, swung wide on the circle. Where that way bends to join the circle, a point held wide of it
// would all but stop, so the line is rounded there and then travelled at a speed that changes smoothly.
const turningEye = (() => {
  const step = 0.25, n = Math.floor(TURNING_TRACK.long / step), raw = Array.from({ length: n + 1 }, (_, i) => {
    const c = i * step - TURNING_BACK, [x, z] = turningAt(c), [x0, z0] = turningAt(c - 0.5), [x1, z1] = turningAt(c + 0.5), l = Math.hypot(x1 - x0, z1 - z0), k = turningAcross(c); return [x - (z1 - z0) / l * 6.5 * k, mgMix(12.5, 7, k), z + (x1 - x0) / l * 6.5 * k];
  });
  // (A running mean of numbers `step` apart, over a bell `wide` m to each side, which goes on in a straight line past the ends.)
  const mean = (A: number[], wide: number) => { const m = Math.ceil(wide * 3 / step), at = (i: number) => i < 0 ? A[0] + i * (A[1] - A[0]) : i > n ? A[n] + (i - n) * (A[n] - A[n - 1]) : A[i]; let all = 0; const W = Array.from({ length: 2 * m + 1 }, (_, i) => { const w = Math.exp(-0.5 * ((i - m) * step / wide) ** 2); all += w; return w; }); return A.map((_, i) => W.reduce((q, w, j) => q + w * at(i + j - m), 0) / all); };
  const P = [0, 1, 2].map((j) => mean(raw.map((v) => v[j]), 4.5)), far = [0]; for (let i = 1; i <= n; i++) far.push(far[i - 1] + Math.hypot(...P.map((A) => A[i] - A[i - 1]))); const even = mean(far, 7.2);
  return (gone: number, out: THREE.Vector3) => { const q = mgClamp(gone / step, 0, n - 1), i = Math.floor(q), d = mgMix(even[i], even[i + 1], q - i); let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (far[m] <= d) a = m; else b = m; } const u = mgClamp((d - far[a]) / (far[b] - far[a])); return out.set(mgMix(P[0][a], P[0][b], u), mgMix(P[1][a], P[1][b], u), mgMix(P[2][a], P[2][b], u)); };
})();
// m along the truck's way: where the street in the west becomes a terrace and the terrace in the east a street, each while it is behind the camera, and where the quarter behind is taken away, whose street is behind the camera again.
const TURNING_SHUTS = TURNING_JOIN + 25, TURNING_OPENS = TURNING_JOIN + 80, TURNING_PAST = TURNING_JOIN + 122;

const TURNING_WALKERS: MgWalker[] = ([["black", 150, 108, 31, 0, 0.75], ["wine", 285, 345, 30, 2, 1], ["tan", 435, 350, 31, 3, 1.1], ["grey", 110, 200, 29.5, 8, 1.2]] as [MgWalker["look"], number, number, number, number, number][]).map(([look, a, b, r, from, pace]) => ({ look, way: Array.from({ length: 13 }, (_, i) => mgPolar(r, mgMix(a, b, i / 12))), from, pace }));
const TURNING_WATCH: MgStander[] = ([["grey", 210, 29], ["rose", 214, 29.6], ["black", 330, 28.6], ["slate", 30, 29]] as [MgStander["look"], number, number][]).map(([look, a, r]) => { const [x, z] = mgPolar(r, a); return { look, x, y: CURB_H, z, yaw: Math.atan2(z, -x) }; });

export const marvelTurning: MarvelMaker = function* (mats) {
  const root = new THREE.Group(), place = new THREE.Group(), turn = { value: 0 }; place.position.x = TURNING_X; root.add(place); place.add(yield* turningPlace(mats)); yield;
  const west = yield* turningOpening(mats, -1); yield; const east = yield* turningOpening(mats, 1); place.add(west.shut, west.open, east.shut, east.open); yield;
  // (The house's own frame has its front towards +z, which faces the street that the truck comes in by.)
  const house = new THREE.Group(), body = yield* turningHouse(turn); house.add(body); house.rotation.y = -Math.PI / 2; house.position.y = TURNING_YARD; place.add(house); yield;
  const shadow = new MgHull(MG_SHADE, 0.24), floor = new MgHull(new THREE.MeshLambertMaterial({ color: 0x4c3d30 }), 0.2); shadow.mesh.renderOrder = 1; place.add(shadow.mesh, floor.mesh); yield;
  // The sitters, one behind the wide window of each side of the four outsides, each with a chair and a lamp.
  const sitters: { mesh: THREE.Mesh; side: number; cell: number }[] = [];
  for (const cell of TURNING_SKINS.keys()) for (const side of [1, -1]) {
    const b = new Batch(), c = [0x6b2f2c, 0x4f5d48, 0x7c5f3e, 0x3f4a55][cell]; mgSitter(b, [0x2f333a, 0x3a3f4c, 0x4a3436, 0x494d3f][cell]);
    b.box(0, 0.3, 0, 0.8, 0.3, 0.7, c); b.box(0, 0.75, -0.38, 0.85, 1.15, 0.18, c); for (const k of [-1, 1]) b.box(k * 0.45, 0.45, 0.02, 0.16, 0.5, 0.75, c);
    b.cyl(1.1, 0.04, -0.1, 0.2, 0.06, 0x2b3034, 10); b.cyl(1.1, 0.9, -0.1, 0.03, 1.7, 0x2b3034, 6); b.aux.set(0, 0, -5); b.cone(1.1, 1.95, -0.1, 0.42, 0.55, 0xffd98a, 10); b.aux.set(0, 0, -1);
    const mesh = b.build(mgWalls())!; mesh.rotation.y = side * Math.PI / 2; house.add(mesh); sitters.push({ mesh, side, cell }); yield;
  }
  const folk = new MgFolk(mats.solid, TURNING_WALKERS, TURNING_WATCH, turningFloor), a = new THREE.Vector3(); place.add(folk.root);
  return {
    way: TURNING_WAY, root,
    frame(t, _truck, _eye, sky) {
      const gone = turningGone(t); west.open.visible = gone < TURNING_SHUTS; west.shut.visible = !west.open.visible; east.open.visible = gone >= TURNING_OPENS; east.shut.visible = !east.open.visible;
      turn.value = turningTurn(gone); const A = (c: number) => c * Math.PI / 2 - turn.value, foot: MgPoint[] = [], fall: MgPoint[] = [];
      for (const x of [-1, 1]) for (const f of [-1, 1]) for (const c of [0, 2]) { const q = turningPoint(x * TURNING_WIDE, TURNING_HIGH, f * TURNING_DEEP, TURNING_DEEP, A(c)); foot.push([-q[2], q[0]]); fall.push([-q[2], q[0]], [-q[2] + MG_CAST[0] * q[1], q[0] + MG_CAST[1] * q[1]]); }
      floor.set(foot); shadow.set(fall);
      for (const { mesh, side, cell } of sitters) { const q = turningPoint(side * TURNING_WIDE * 0.74, 0, -1.4, TURNING_DEEP * 0.8, A(cell)); mesh.position.set(q[0], 0.04, q[2]); mesh.scale.setScalar(q[3] * 1.12); }
      folk.frame(Math.max(0, t)); mgSky(sky);
    },
    town: (t) => ({ shown: true, past: turningGone(t) > TURNING_PAST }),
    camera(t, look) {
      const gone = turningGone(t), [x, z] = turningAt(gone), [ax, az] = turningAt(gone + 16), k = turningAcross(gone - TURNING_BACK); turningEye(gone, look.eye); look.aim.set(ax, 1.2, az).lerp(a.set(x * 0.38, 3.6, z * 0.38), k); look.eye.x += TURNING_X; look.aim.x += TURNING_X; look.fov = mgMix(42, 40, k);
      return mgEase(t, 0.2, 3.6) * (1 - mgEase(t, TURNING_WAY.secs - 4, TURNING_WAY.secs - 0.2));
    },
    dispose() { mgDispose(root); (body.material as THREE.Material).dispose(); (floor.mesh.material as THREE.Material).dispose(); },
  };
};
