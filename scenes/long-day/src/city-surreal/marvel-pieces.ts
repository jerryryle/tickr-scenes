// The house in pieces, a marvel. A terrace house stands across the street ahead. It is 27 solid pieces, each hanging at a place of its own and sized so that
// from one point, the **eye point**, they join into the house. Neither the pieces, their shadows nor the eye point ever move. The camera comes to rest at the eye
// point while the truck drives on towards the front door. Then it goes round the house in a wide arc, and the truck drives through the pieces and leaves them behind.
//
// The pieces join into the house from the eye point alone. While the camera is still on its way there the house is drawn whole, at the place it seems to have, and the
// pieces take its place while the camera stands still, when the two look the same.
import * as THREE from "three@0.187.0";
import type { MarvelMaker, MarvelMats } from "./marvel-show.ts";
import type { MgHouse, MgPoint } from "./marvel-geometry.ts";
import type { MgStander, MgWalker } from "./marvel-geometry-folk.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";
import { MG_BACK, MG_CAST, MG_WALL, MgGround, MgShade, MgSoft, mgDispose, mgFollow, mgHouse, mgLamp, mgLit, mgRow, mgRows, mgSky, mgStreet, mgTree, mgWalls } from "./marvel-geometry.ts";
import { MgFolk } from "./marvel-geometry-folk.ts";
import { mgClamp, mgEase, mgKeys, mgMix } from "./marvel-geometry-path.ts";
import { PIECES_LANE, PIECES_T0, PIECES_WAY, PIECES_X0 } from "./marvel-pieces-way.ts";

// ---- The house ----
// In the house's own frame its front lies on the plane x = 0 and faces -x, from z = -9 to 9.
const PIECES_TONE = { brick: 0x94604f, cut: 0xbd8a74, chalk: 0xe4dcc9, slate: 0x454b53, wood: 0x26362f, floor: 0x7c5f3e, paper: 0xb59a68, glass: 0x39414a, blind: 0xcabfa5, stone: 0xb4ae9f, soil: 0x5f5546, iron: 0x2b3034 };
const PIECES_THICK = 0.55, PIECES_SLOPE = [[-0.35, 11.4], [5.8, 15]];   // m: the wall, and the roof's front slope from its eave to its ridge as [x, y]
type PiecesPt = [number, number, number];
const piecesQuad = (b: Batch, p: PiecesPt, q: PiecesPt, r: PiecesPt, s: PiecesPt, ink: number, out: PiecesPt) => { b.tri(...p, ...q, ...r, ink, out); b.tri(...p, ...r, ...s, ink, out); };
// Every cut lies along a line of sight, so that from the eye point no cut face shows, whichever of two neighbours hangs nearer. `piecesAway` moves a point of the house away from the eye point, to `f` times its distance.
const PIECES_POINT: PiecesPt = [-40, 16, 0];   // the eye point in the house's own frame
const piecesAway = (p: PiecesPt, f: number): PiecesPt => [PIECES_POINT[0] + (p[0] - PIECES_POINT[0]) * f, PIECES_POINT[1] + (p[1] - PIECES_POINT[1]) * f, PIECES_POINT[2] + (p[2] - PIECES_POINT[2]) * f];
// Widens whatever of a wall's piece lies behind its face, from vertex `m` on, as the lines of sight do.
function piecesTaper(b: Batch, m: number) { const { pos } = b.view(); for (let o = m * 3; o < pos.length; o += 3) if (pos[o] > 0) { const f = (pos[o] - PIECES_POINT[0]) / -PIECES_POINT[0]; pos[o + 1] = PIECES_POINT[1] + (pos[o + 1] - PIECES_POINT[1]) * f; pos[o + 2] *= f; } }
// A piece of the front wall as a solid: brick on its face, its courses showing on the four sides where it was cut, and the wall's paper on its back.
function piecesWall(b: Batch, z0: number, z1: number, y0: number, y1: number, paper: number, room = true) {
  const I = PIECES_TONE, T = PIECES_THICK, e = 0.025, h = y1 - y0, w = z1 - z0, z = (z0 + z1) / 2, n = Math.max(1, Math.round(h / 0.42));
  b.boxFaces(2, T / 2, (y0 + y1) / 2, z, T, h + 2 * e, w + 2 * e, I.brick); b.boxFaces(1, T / 2, (y0 + y1) / 2, z, T, h, w, paper); b.boxFaces(12, T / 2, (y0 + y1) / 2, z, T, h + 2 * e, w + 2 * e, I.cut);
  for (let i = 0; i < n; i++) b.boxFaces(48, T / 2, y0 + h * (i + 0.5) / n, z, T, h / n, w + 2 * e, shade(I.cut, i % 2 ? 0.86 : 1.06));
  // Behind it, the edge of the room's floor with its boards, and a skirting.
  if (room) { b.span(T, y0, z0 + 0.03, 3.1, y0 + 0.32, z1 - 0.03, I.floor); b.span(T, y0 + 0.32, z0 + 0.03, T + 0.06, y0 + 0.55, z1 - 0.03, I.chalk); }
}
// A window, some of which are lit after dark.
function piecesWindow(b: Batch, z: number, w: number, y: number, h: number, blind: number, x = 0, open = false) {
  const I = PIECES_TONE, a = z - w / 2, c = z + w / 2; b.span(x - 0.07, y - 0.1, a - 0.2, x + 0.02, y + h + 0.16, c + 0.2, I.chalk);
  b.aux.set(0, 0, open || (Math.round(z * 2) + Math.round(y)) % 3 ? -5 : -1); b.span(x - 0.09, y, a, x - 0.02, y + h, c, open ? 0x23262a : I.glass); b.aux.set(0, 0, -1); if (blind > 0) b.span(x - 0.1, y + h * (1 - blind), a + 0.04, x - 0.02, y + h, c - 0.04, I.blind);
  if (!open) { b.span(x - 0.13, y + h * 0.48, a, x - 0.02, y + h * 0.54, c, I.chalk); b.span(x - 0.12, y, z - 0.04, x - 0.02, y + h, z + 0.04, I.chalk); }
  b.span(x - 0.28, y - 0.24, a - 0.28, x, y - 0.06, c + 0.28, I.chalk); b.span(x - 0.24, y + h + 0.16, a - 0.28, x, y + h + 0.42, c + 0.28, I.chalk);
}
const piecesBelt = (b: Batch, z0: number, z1: number, y0: number, y1: number, out: number, ink = PIECES_TONE.chalk) => b.span(-out, y0, z0, 0.02, y1, z1, ink);
// A part of the roof's slope, from u0 to u1 of the way up it, half a metre thick.
function piecesRoof(b: Batch, z0: number, z1: number, u0: number, u1: number) {
  const I = PIECES_TONE, [[ax, ay], [bx, by]] = PIECES_SLOPE, l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, T = 0.5, e = 0.02, n = Math.round((u1 - u0) * l / 0.62);
  const at = (u: number, z: number, d: number): PiecesPt => piecesAway([ax + (bx - ax) * u, ay + (by - ay) * u, z], 1 + d * 0.05), q0 = z0 - e, q1 = z1 + e, v0 = u0 - 0.004, v1 = u1 + 0.004, up: PiecesPt = [nx, ny, 0];
  for (let i = 0; i < n; i++) { const p = mgMix(v0, v1, i / n), q = mgMix(v0, v1, (i + 1) / n); piecesQuad(b, at(p, q0, 0), at(p, q1, 0), at(q, q1, 0), at(q, q0, 0), shade(I.slate, i % 2 ? 0.9 : 1.1), up); }
  piecesQuad(b, at(v0, q0, T), at(v0, q1, T), at(v1, q1, T), at(v1, q0, T), 0x6a5a48, [-nx, -ny, 0]);
  for (const [z, k] of [[q0, -1], [q1, 1]]) { piecesQuad(b, at(v0, z, 0), at(v1, z, 0), at(v1, z, 0.12), at(v0, z, 0.12), shade(I.slate, 1.3), [0, 0, k]); piecesQuad(b, at(v0, z, 0.12), at(v1, z, 0.12), at(v1, z, T), at(v0, z, T), 0x8a7458, [0, 0, k]); }
  for (const [u, k] of [[v0, -1], [v1, 1]]) piecesQuad(b, at(u, q0, 0), at(u, q1, 0), at(u, q1, T), at(u, q0, T), 0x8a7458, [k * (bx - ax), k * (by - ay), 0]);
  if (u1 > 0.99) b.span(bx - 0.2, by - 0.1, z0, bx + 0.2, by + 0.14, z1, shade(I.slate, 1.45));
}
// The pieces: what each is, the depth it hangs at (as a multiple of its distance in the whole house, seen from the eye point), and how it is drawn. Those over the truck's lane hang near enough to the eye point to clear it.
// Side by side the depths go up and down in no order, so that the pieces do not all part from the middle.
interface PiecesPart { name: string; k: number; draw(b: Batch): void }
const PIECES_COLS = [-7, -3.5, 0, 3.5, 7];
const PIECES_DEPTH: Record<string, number> = {
  low1: 1.0, low2: 0.58, low4: 0.62, low5: 0.84, door: 0.62, mid1: 1.1, top1: 0.76, mid3: 0.82, top3: 1.15, mid5: 1.12, top5: 1.22, bay2: 0.67, bay4: 0.68, roof1: 0.83, roof2: 0.88, roof3: 1.23, roof4: 1.03, roof5: 0.78, roof6: 0.98, roof7: 1.06, roof8: 0.88, roof9: 1.3, roof10: 1.08, stack1: 0.77, stack2: 1.2, pave1: 0.95, pave2: 0.97,
};
function piecesParts(): PiecesPart[] {
  const I = PIECES_TONE, out: PiecesPart[] = [], add = (name: string, draw: (b: Batch) => void) => out.push({ name, k: PIECES_DEPTH[name], draw });
  const low = (name: string, z0: number, z1: number, col: number, y1: number, paper: number) => add(name, (b) => {
    piecesWall(b, z0, z1, 0, y1, paper); piecesBelt(b, z0, z1, 0, 0.7, 0.1, I.stone); piecesWindow(b, PIECES_COLS[col], 1.45, 1.3, 2.05, 0.3);
    b.span(PIECES_THICK, 1.6, PIECES_COLS[col] - 0.4, PIECES_THICK + 0.08, 2.7, PIECES_COLS[col] + 0.6, 0x4a4038);   // (a picture on the back)
  });
  // The pavement before the house, in a slab on either side with a railing and the ground under it. Between them the road runs up to the door.
  const slab = (name: string, z0: number, z1: number) => add(name, (b) => {
    const top: PiecesPt[] = [[-5, 0, z0], [-5, 0, z1], [0.2, 0, z1], [0.2, 0, z0]], low = top.map((q) => piecesAway(q, 1.02)), out: PiecesPt[] = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]];
    for (let i = 0; i < 4; i++) piecesQuad(b, top[i], top[(i + 1) % 4], low[(i + 1) % 4], low[i], I.soil, out[i]); piecesQuad(b, low[0], low[1], low[2], low[3], shade(I.soil, 0.8), [0, -1, 0]);
    b.span(-5, 0, z0, -4.7, 0.18, z1, 0xc0baa9); for (let x = -4.7, i = 0; x < 0.1; x += 1.6, i++) for (let z = z0; z < z1 - 0.1; z += 1.5) b.span(x, 0, z, Math.min(0.2, x + 1.6), 0.17, Math.min(z1, z + 1.5), shade(0xb0ab9b, (i + Math.round(z / 1.5)) % 2 ? 1.04 : 0.95));
    const a = z0 + 0.3, c = z1 - 0.3; for (const y of [0.45, 1.05]) b.span(-3.15, y, a, -3.09, y + 0.07, c, I.iron); for (let i = 0; i < 13; i++) { const z = a + (c - a) * i / 12; b.span(-3.15, 0.17, z - 0.03, -3.09, 1.1, z + 0.03, I.iron); }
  });
  low("low1", -9, -5.3, 0, 3.75, I.paper); low("low2", -5.3, -1.9, 1, 3.75, 0xa06a62); low("low4", 1.9, 5.3, 3, 3.75, I.paper); low("low5", 5.3, 9, 4, 3.75, 0xa06a62);
  add("door", (b) => {
    piecesWall(b, -1.9, 1.9, 0, 3.75, I.paper); b.span(-0.12, 0.45, -0.75, 0.02, 3, 0.75, I.wood); for (const z of [-0.36, 0.36]) for (const [y, h] of [[0.75, 0.8], [1.8, 0.95]]) b.span(-0.16, y, z - 0.24, -0.1, y + h, z + 0.24, shade(I.wood, 1.5));
    b.aux.set(0, 0, -5); b.span(-0.13, 3, -0.75, 0, 3.4, 0.75, 0xffe2a0); b.aux.set(0, 0, -1); b.span(-0.19, 1.55, 0.5, -0.1, 1.7, 0.62, 0xb59a68);
    for (const z of [-1.25, 1.25]) { b.span(-0.75, 0.3, z - 0.2, -0.35, 3.35, z + 0.2, I.chalk); b.span(-0.1, 0.3, z - 0.2, 0.02, 3.35, z + 0.2, I.chalk); }
    b.span(-1, 3.35, -1.65, 0, 3.74, 1.65, I.chalk); b.span(-1.2, 0, -1.7, 0, 0.45, 1.7, I.stone); b.span(-1.6, 0, -1.5, -1.2, 0.24, 1.5, I.stone);
  });
  const mid = (name: string, z0: number, z1: number, col: number, y0: number, y1: number, paper: number, open = false) => add(name, (b) => {
    piecesWall(b, z0, z1, y0, y1, paper); const first = y0 < 5; if (first) piecesBelt(b, z0, z1, 3.75, 4.05, 0.16); else { piecesBelt(b, z0, z1, 10.85, 11.4, 0.5); piecesBelt(b, z0, z1, 10.55, 10.85, 0.2, shade(I.chalk, 0.88)); }
    piecesWindow(b, PIECES_COLS[col], 1.4, first ? 4.95 : 8.25, first ? 2.15 : 1.75, open ? 0 : (col * 7 + (first ? 1 : 3)) % 3 * 0.22, 0, open);
    if (open) { b.span(-0.5, 4.2, -0.95, 0, 5.05, 0.95, I.wood); for (let i = 0; i < 9; i++) b.ico(-0.3, 5.1, -0.8 + i * 0.2, 0.17, i % 3 ? 0x5d6a50 : 0xa06a62); }   // (a box of flowers, which hides that she stands in the wall)
    if (col === 0 || col === 4) for (let y = Math.max(y0, 4.1), i = 0; y < Math.min(y1, 10.5) - 0.3; y += 0.5, i++) { const w = i % 2 ? 0.75 : 0.5, z = col ? z1 - w : z0; b.span(-0.06, y, z, 0.02, y + 0.44, z + w, I.chalk); }
    b.span(1.2, y0 + 0.32, z0 + 0.6, 2.2, y0 + 0.85, z0 + 1.6, 0x5a2a28); b.span(2, y0 + 0.85, z0 + 0.6, 2.2, y0 + 1.5, z0 + 1.6, 0x5a2a28);   // (an armchair)
  });
  mid("mid1", -9, -5.3, 0, 3.75, 7.5, I.paper); mid("top1", -9, -5.3, 0, 7.5, 11.4, 0xa06a62); mid("mid3", -1.9, 1.9, 2, 3.75, 7.7, 0xa06a62, true); mid("top3", -1.9, 1.9, 2, 7.7, 11.4, I.paper);
  mid("mid5", 5.3, 9, 4, 3.75, 7.3, 0xa06a62); mid("top5", 5.3, 9, 4, 7.3, 11.4, I.paper);
  // The two bays, each through two storeys on a piece of wall of its own.
  const bay = (name: string, m: number, z0: number, z1: number) => add(name, (b) => {
    piecesWall(b, z0, z1, 3.75, 11.4, I.paper); b.span(PIECES_THICK, 7.5, z0 + 0.03, 3.1, 7.8, z1 - 0.03, I.floor); piecesBelt(b, z0, z1, 10.85, 11.4, 0.5); piecesBelt(b, z0, z1, 3.75, 4.05, 0.16);
    const P = [[0, -1.5], [-1.05, -0.8], [-1.05, 0.8], [0, 1.5]];
    for (let i = 0; i < 3; i++) {
      const [[ax, az], [cx, cz]] = [P[i], P[i + 1]], l = Math.hypot(cx - ax, cz - az), n: PiecesPt = [-(cz - az) / l, 0, (cx - ax) / l], at = (u: number, y: number, d: number): PiecesPt => [ax + (cx - ax) * u + n[0] * d, y, m + az + (cz - az) * u + n[2] * d];
      const lay = (u0: number, u1: number, y0: number, y1: number, d: number, ink: number) => piecesQuad(b, at(u0, y0, d), at(u1, y0, d), at(u1, y1, d), at(u0, y1, d), ink, n);
      lay(0, 1, 4.3, 10.6, 0, I.chalk); const g = i === 1 ? 0.1 : 0.16; for (const [y, h] of [[5, 2], [8.3, 1.75]]) { lay(g, 1 - g, y, y + h, 0.03, I.glass); lay(g, 1 - g, y + h * 0.72, y + h, 0.045, I.blind); lay(g, 1 - g, y + h * 0.45, y + h * 0.5, 0.05, I.chalk); if (i === 1) lay(0.47, 0.53, y, y + h, 0.05, I.chalk); }
      lay(0, 1, 7.35, 7.75, 0.05, shade(I.chalk, 0.88));
    }
    for (const [y, k] of [[4.3, -1], [10.6, 1]]) piecesQuad(b, [0, y, m - 1.5], [-1.05, y, m - 0.8], [-1.05, y, m + 0.8], [0, y, m + 1.5], k > 0 ? 0x7a8188 : shade(I.chalk, 0.75), [0, k, 0]);
  });
  bay("bay2", -3.5, -5.3, -1.9); bay("bay4", 3.5, 1.9, 5.3);
  // The roof, in eight slabs, two of which carry a dormer.
  const roof = (name: string, z0: number, z1: number, u0: number, u1: number, dormer?: number) => add(name, (b) => {
    piecesRoof(b, z0, z1, u0, u1); if (dormer === undefined) return;
    const m = dormer; b.span(0.75, 12, m - 0.85, 3.4, 13.75, m + 0.85, I.chalk); b.span(0.6, 13.75, m - 1.02, 3.6, 13.95, m + 1.02, 0x7a8188); piecesWindow(b, m, 1.05, 12.3, 1.25, 0.35, 0.75);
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
// The marvel's x is PIECES_X0 more than in the numbers below, which count from the crossing before the house. The front of the whole house is on the line x = PIECES_NEAR.
const PIECES_NEAR = 20, PIECES_EYE = new THREE.Vector3(PIECES_X0 + PIECES_NEAR + PIECES_POINT[0], PIECES_POINT[1], PIECES_LANE), PIECES_HUNG = { value: 0 };   // (PIECES_HUNG is 1 where the pieces hang and 0 where they are the whole house)
// They are in the town's material for walls, and each point is moved away from the eye point, or towards it, by its piece's depth. The fog and the lamps treat it as where it is in
// the whole house, so that no piece is paler or brighter than its neighbour.
function piecesMaterial(base: THREE.Material): THREE.Material {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.defines = { ...base.defines };
  mat.onBeforeCompile = (sh, r) => {
    base.onBeforeCompile(sh, r); sh.uniforms.uPiecesHung = PIECES_HUNG; const E = PIECES_EYE.toArray().map((v) => v.toFixed(4)).join(", ");
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aDepth; uniform float uPiecesHung;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvec3 inWhole = transformed; transformed = vec3(${E}) + (transformed - vec3(${E})) * mix(1.0, aDepth, uPiecesHung);`)
      .replace("vec4 lw = vec4(transformed, 1.0);", "vec4 lw = vec4(inWhole, 1.0);").replace("#include <fog_vertex>", "#ifdef USE_FOG\nvViewPosition = -(modelViewMatrix * vec4(inWhole, 1.0)).xyz; vFogDepth = vViewPosition.z;\n#endif");
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|pieces"; return mat;
}

// ---- The street and the square ----
const PIECES_ROW: MgHouse[] = [["plainterrace", "r", 3, 6.6], ["lowhouse", "p", 2, 6], ["orielhouse", "w", 3, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "b", 2, 6.6], ["lowhouse", "o", 2, 6], ["leadmansard", "w", 2, 7], ["plainterrace", "u", 3, 6.4], ["lowhouse", "r", 2, 6.2], ["crowstepgable", "p", 2, 6.6], ["plainterrace", "o", 2, 6.4]];
const PIECES_SIDE = 130, PIECES_SQUARE = 46;   // m from the street's middle: how far the side street runs, and half the square's width
function* piecesPlace(root: THREE.Group, mats: MarvelMats): Generator<void, void, void> {
  const X = PIECES_X0, A = X - 60, L = X + 128, near = X + PIECES_NEAR, on = X + 48, G = new MgGround(), b = new Batch(), lit: number[] = [], D = PIECES_SIDE, Q = PIECES_SQUARE;
  const zs = (s: number, p: number, q: number): [number, number] => s < 0 ? [-q, -p] : [p, q], floor = [[A, -6, L, 6, 0]]; for (const s of [-1, 1]) { const [p, q] = zs(s, 6, D); floor.push([A, p, X + 3, q, CURB_H], [X + 3, p, X + 15, q, 0], [X + 15, p, L, q, CURB_H]); }
  const sh = new MgShade(floor);
  mgStreet(G, A, X, D); mgStreet(G, X + 18, L, 9); G.rect("setts", X, -5.55, X + 18, 5.55, 0);
  for (const s of [-1, 1]) {
    const rect = (x0: number, p: number, x1: number, q: number, y: number, kind: "setts" | "flags" | "earth", o = {}) => { const [c, d] = zs(s, p, q); G.rect(kind, x0, c, x1, d, y, o); }, bar = (x0: number, p: number, x1: number, q: number) => { const [c, d] = zs(s, p, q); b.span(x0, -0.05, c, x1, CURB_H + 0.005, d, 0xc0baa9); };
    // The side street's roadway, gutters, kerbs and pavements, and the corners.
    rect(X + 3.45, 5.55, X + 14.55, D, 0, "setts", { turn: true }); rect(X, 5.55, X + 3.45, 6, 0, "setts", { shade: 0.7 }); rect(X + 14.55, 5.55, X + 18, 6, 0, "setts", { shade: 0.7 }); rect(X + 3, 6, X + 3.45, D, 0, "setts", { turn: true, shade: 0.7 }); rect(X + 14.55, 6, X + 15, D, 0, "setts", { turn: true, shade: 0.7 });
    bar(X + 2.7, 6, X + 3, D); bar(X + 15, 6, X + 15.3, D); bar(X, 6, X + 2.7, 6.3); bar(X + 15.3, 6, X + 18, 6.3); rect(X, 6.3, X + 2.7, D, CURB_H, "flags", { turn: true }); rect(X + 15.3, 6.3, X + 18, D, CURB_H, "flags", { turn: true });
    // The square, in panels of 8 m, and the earth beyond it.
    for (let x = X + 18; x < X + 82; x += 8) for (let z = 9, i = Math.round((x - X) / 8); z < Q; z += 8, i++) rect(x, z, x + 8, Math.min(Q, z + 8), CURB_H + 0.004, "flags", { ink: 0xa39f92, shade: i % 2 ? 1.02 : 0.985 });
    rect(X + 18, Q, X + 82, D, CURB_H - 0.03, "earth"); rect(X + 82, 9, L, D, CURB_H - 0.03, "earth");
  }
  yield;
  const rows = [new Batch(), new Batch(), new Batch()], [before, across, beyond] = rows; yield* mgRows(G, before, lit, MARVEL_MOUTH, A, 3, ["street", "party"]); yield* mgRows(G, beyond, lit, L, PIECES_WAY.length - MARVEL_MOUTH, 5, ["party", "street"]);
  for (const s of [-1, 1]) {
    const list = s > 0 ? PIECES_ROW : [...PIECES_ROW.slice(4), ...PIECES_ROW.slice(0, 4)]; mgRow(before, list, X, s * MG_WALL, A, s * MG_WALL, 0, -s, { ends: ["gap", "party"] }); sh.row(A, X - 10.4, s); yield; mgRow(before, MG_BACK, X, s * 34, A, s * 34, 0, -s); yield;
    // The two halves of the row that the strange house belongs to. Their ends are cut along lines of sight, so that from the eye point neither end wall shows.
    const g = PIECES_LANE + s * 9, k = (g - PIECES_EYE.z) / (near - PIECES_EYE.x), m = across.mark(); let z = g;
    for (let i = 0; i < 7; i++) { const h = PIECES_ROW[(i * 3 + (s < 0 ? 1 : 5)) % PIECES_ROW.length], first = i ? "party" : "gap"; mgHouse(across, h, near, z + s * h[3] / 2, -1, 0, { ends: s < 0 ? [first, "party"] : ["party", first] }); z += s * h[3]; }
    const { pos } = across.view(); for (let o = m * 3; o < pos.length; o += 3) if (pos[o] > near) pos[o + 2] += (pos[o] - near) * k;
    yield;
    mgRow(beyond, s > 0 ? PIECES_ROW.slice(3) : PIECES_ROW.slice(1), on, s * MG_WALL, L, s * MG_WALL, 0, -s, { ends: ["gap", "party"] }); sh.row(on, L, s); yield;
    for (const x of [-52, -32, 82, 102, 122]) mgTree(b, sh, X + x, s * 6.75); for (const x of [-41.6, -21.6, 72.4, 92.4, 112.4]) mgLamp(b, sh, lit, X + x, s * 6.75);
    // Lamps and trees among the pieces, to be seen beside them as the camera goes round. From the eye point the house hides them.
    for (const x of [27, 38]) mgLamp(b, sh, lit, X + x, s * 6.75); mgTree(b, sh, X + 42, s > 0 ? 13 : -11);
  }
  yield; root.add(G.build()); yield; root.add(b.build(mats.solid)!, sh.build()!); for (const r of rows) { yield; root.add(r.build(mgWalls())!); } mgLit(root, lit);
}

// ---- The people ----
const PIECES_WALKERS: MgWalker[] = ([
  ["black", [[-60, 7.5], [2.4, 7.5], [2.4, 40]], 32, 1.25], ["wine", [[-60, -7.7], [2.2, -7.7], [2.2, -40]], 42, 1.1], ["tan", [[0, -7.6], [-60, -7.6]], 5, 1.2], ["rose", [[16.8, 40], [16.8, 9.5]], 8, 1.1],
  ["grey", [[70, -7.7], [128, -7.7]], 5, 1.2], ["wine", [[96, 7.6], [34, 7.6]], 14, 1.1], ["black", [[38, -39], [40, 40]], 5, 1.2], ["rose", [[44, -44], [44, -12]], 5, 1.1], ["tan", [[65, 7.8], [128, 7.8]], 5, 1.2],
] as [MgWalker["look"], MgPoint[], number, number][]).map(([look, way, from, pace]) => ({ look, way: way.map(([x, z]): MgPoint => [x + PIECES_X0, z]), from, pace }));
// Those on the house itself, each on a piece of it and at a place in the house's own frame.
const PIECES_STAND: [on: string, MgStander["look"], x: number, y: number, z: number, yaw: number][] = [["mid3", "wine", -0.14, 4.2, 0, Math.PI], ["door", "black", -0.95, 0.45, 0.1, Math.PI], ["pave1", "tan", -4.1, 0.17, -5.6, 0.4], ["mid1", "grey", 2.2, 4.1, -6.2, -1.2], ["top5", "rose", 2.2, 7.7, 7.4, 1.2]];

// ---- The film ----
// Times are in seconds from PIECES_T0. The camera comes to rest at the eye point by `rest`, stands there until `part`, neither turning nor zooming, and has wholly taken up its way round by `away`. It goes over to the follow camera during `home`.
const PIECES_FILM = { slow: 0.84, rest: 2.84, part: 3.8, away: 6.2, home: [13.9, 16], fov: 46 } as const, PIECES_AIM = new THREE.Vector3(PIECES_X0 + PIECES_NEAR, 2.6, PIECES_LANE);
const PIECES_KEYS = [[3.8, -20, 16, 0, 20, 3, 3, 46], [6, -15.1, 15.3, -6.2, 21.5, 2.9, 2, 43.4], [8.2, 4.9, 19.3, -16.4, 18.8, 5, 4.1, 47.4], [10.2, 27.4, 19.6, -15.2, 23.7, 4.2, 4.5, 48.3], [12, 43.3, 12.8, -9.8, 39.7, 4.4, 4, 51], [13.4, 48.8, 10, -3.7, 55.8, 4.1, 4.5, 52.6], [14.8, 51.7, 11.2, 0.6, 72.5, 1.6, 1.7, 52.8], [16.5, 61.6, 14.4, -1.1, 98.1, 2.8, 4.3, 44.7]];

export const marvelPieces: MarvelMaker = function* (mats) {
  const root = new THREE.Group(), F = PIECES_FILM, E = PIECES_EYE; yield* piecesPlace(root, mats);
  // Every piece is in one mesh, in its place in the whole house, and with its depth. Each has a soft shadow on the ground under the place it hangs at.
  const all = new Batch(), depth: number[] = [], parts = piecesParts(), soft = new MgSoft(parts.length), ox = PIECES_X0 + PIECES_NEAR;
  parts.forEach(({ name, k, draw }, i) => {
    const b = new Batch(); draw(b); if (!/roof|stack|pave/.test(name)) piecesTaper(b, 0); b.transformFrom(0, { ox, oz: PIECES_LANE, rot: 0 }); const B = b.boundsFrom(0)!, m = all.mark(); all.stamp(b.take(), 0, 0, 0, 0); for (let j = m; j < all.mark(); j++) depth.push(k);
    const at = (x: number, y: number, z: number) => [E.x + (x - E.x) * k, E.y + (y - E.y) * k, E.z + (z - E.z) * k], [ax, ay, az] = at(B.x0, B.y0, B.z0), [cx, cy, cz] = at(B.x1, B.y1, B.z1), h = (cy - ay) / 2, y = (ay + cy) / 2, high = Math.max(0, ay), [fx, fz] = MG_CAST;
    soft.put(i, (ax + cx) / 2 + fx * y, CURB_H + 0.03, (az + cz) / 2 + fz * y, h < 0.8 * k ? [(cx - ax) / 2, 0] : [fx * h + (cx - ax) / 4, fz * h], [0, (cz - az) / 2], 0.25 + 0.05 * high, 0.3 / (1 + 0.03 * high));
  });
  const skin = piecesMaterial(mgWalls()), house = all.build(skin)!; house.geometry.setAttribute("aDepth", new THREE.Float32BufferAttribute(depth, 1)); house.frustumCulled = false; house.name = "pieces-house"; root.add(house, soft.mesh); yield;
  const standers = PIECES_STAND.map(([, look, x, y, z, yaw]): MgStander => ({ look, x: x + ox, y, z: z + PIECES_LANE, yaw, wave: true })), whole = standers.map((s) => [s.x, s.y, s.z]);
  const folk = new MgFolk(mats.solid, PIECES_WALKERS, standers, (x, z) => Math.abs(z) < 6 || (x > PIECES_X0 + 3 && x < PIECES_X0 + 15) ? 0 : CURB_H); root.add(folk.root);
  const p = { ...PIECES_WAY.pose(0, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, rolled: 0, speed: 0 }) }, v = new THREE.Vector3();
  return {
    way: PIECES_WAY, root,
    frame(t, _truck, _eye, sky) {
      const hung = t - PIECES_T0 >= F.rest; PIECES_HUNG.value = hung ? 1 : 0;
      standers.forEach((s, i) => { const k = hung ? PIECES_DEPTH[PIECES_STAND[i][0]] : 1, [x, y, z] = whole[i]; s.x = mgMix(E.x, x, k); s.y = mgMix(E.y, y, k); s.z = mgMix(E.z, z, k); s.size = k; });
      folk.frame(t - PIECES_T0); mgSky(sky);
    },
    // (The camera looks along the street from the start, so the quarter it leaves is out of sight.)
    town: (t) => ({ shown: true, past: t > 0.5 }),
    camera(time, look) {
      const t = time - PIECES_T0; PIECES_WAY.pose(time, p); mgFollow(p.x, look);
      // It slows down evenly from the truck's speed until it stands at the eye point.
      if (t < F.part) {
        const u = mgClamp((t - F.slow) / (F.rest - F.slow)), k = mgEase(t, -1, F.rest); if (t > F.slow) look.eye.x = E.x - 5.2 * (F.rest - F.slow) * (0.5 - u + u * u * u - u * u * u * u / 2);
        look.eye.y = mgMix(13, E.y, k); look.eye.z = mgMix(MARVEL_LANE, E.z, k); look.aim.lerp(PIECES_AIM, k); look.fov = mgMix(50, F.fov, k); return mgEase(time, 0.3, 3);
      }
      const w = mgEase(t, F.part, F.away), h = mgEase(t, ...F.home), k = mgKeys(PIECES_KEYS, t);
      look.eye.copy(E).lerp(v.set(k[0] + PIECES_X0, k[1], k[2]), w).lerp(v.set(p.x - 12.8, 13, p.z), h); look.aim.copy(PIECES_AIM).lerp(v.set(k[3] + PIECES_X0, k[4], k[5]), w).lerp(v.set(p.x + 24, 2, p.z / 2), h); look.fov = mgMix(mgMix(F.fov, k[6], w), 42, h);
      return 1 - mgEase(t, 15.8, 19);
    },
    dispose() { mgDispose(root); skin.dispose(); },
  };
};
