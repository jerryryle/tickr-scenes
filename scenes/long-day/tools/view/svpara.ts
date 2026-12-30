// The surreal town's buildings that move wrongly as they are passed (tools/view.ts): a street of ordinary terraces with gardens between them, and in each garden a building whose
// place, size or turn on the picture depends on where the camera is. Each is a pure function of the camera's position, worked out in the vertex shader, with no state kept.
//   make view VIEW='svpara cam=low t=4; svpara cam=follow t=4'
import * as THREE from "three@0.187.0";
import type { Building } from "../../src/streetbuild.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H, LOT_TOP } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import { ENTRY } from "../../src/streetdoors.ts";
import { STYLES } from "../../src/styles.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import { SVGR_SKY, SvgrShade, svgrLight, svgrStreet, svgrTree } from "./svground.ts";

const SVPA_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a };
const SVPA_DOORS = [0x26362f, 0x5a2a28, 0x24324a], SVPA_ROOFS = [0x43484f, 0x4b5057, 0x3e4147], SVPA_CHALK = 0xe0d9c8, SVPA_YARD = 0x7b7564, SVPA_HEDGE = 0x4f5d48, SVPA_STONE = 0xb4ae9f;
const SVPA_FRONT = 9.4;   // m, the line of the houses' fronts from the road's middle

// ---- How each building is moved ----
// A moved vertex carries aSpot (the point its building is moved about, and the kind of movement) and aHow (the kind's own numbers):
//   1 turn: how far it turns for each radian that the camera's bearing from it changes (1 shows the camera one side always, and more swings the opposite way to a building that stands still), and the bearing at which it is at rest
//   2 size: the distance at which it is full size, the power of the distance its size follows (1 keeps its size on the picture, -1 swells), and its least size
//   3 slide: the camera's x where it starts to keep pace, how far it does so, and over how many metres it gathers speed
//   5 bow: the height up to which it bends, the bearing its face is at as it is stored, and the most it bends (rad). It turns its face to the camera and bows to it as it comes near
const SVPA_GLSL = `
attribute vec4 aSpot; attribute vec4 aHow; uniform float uSvpaShift;
float svpaRun(float u, float e) { return u <= 0.0 ? 0.0 : u < e ? u * u / (2.0 * e) : u - e * 0.5; }
void svpaMove(inout vec3 p, inout vec3 n) {
  int kind = int(aSpot.w + 0.5); vec3 c = aSpot.xyz, eye = cameraPosition - vec3(uSvpaShift, 0.0, 0.0);   // (all in the row's own place)
  if (kind == 1) {
    float a = aHow.x * (atan(eye.z - c.z, eye.x - c.x) - aHow.y), k = cos(a), s = sin(a);
    p.xz = c.xz + mat2(k, s, -s, k) * (p.xz - c.xz); n.xz = mat2(k, s, -s, k) * n.xz;
  } else if (kind == 2) p = c + (p - c) * clamp(pow(distance(eye, c) / aHow.x, aHow.y), aHow.z, 1.0);
  else if (kind == 3) p.x += svpaRun(eye.x - aHow.x, aHow.z) - svpaRun(eye.x - aHow.x - aHow.y, aHow.z);
  else if (kind == 5) {
    vec2 to = eye.xz - c.xz, dir = normalize(to); float a = atan(to.y, to.x) - aHow.y, k = cos(a), s = sin(a); mat2 R = mat2(k, s, -s, k);
    vec2 q = R * (p.xz - c.xz), m = R * n.xz; float w = aHow.z * smoothstep(62.0, 20.0, length(to)) + 1e-4, y = p.y - c.y, low = clamp(y, 0.0, aHow.x), b = w * low / aHow.x, r = dot(q, dir), up = y - low, g = dot(m, dir);
    p = c + vec3(0.0, sin(b) * aHow.x / w - r * sin(b) + up * cos(b), 0.0); p.xz += q - dir * r + dir * ((1.0 - cos(b)) * aHow.x / w + r * cos(b) + up * sin(b));
    n.xz = m + dir * (g * cos(b) + n.y * sin(b) - g); n.y = n.y * cos(b) - g * sin(b);
  }
}`;
// The viewer's facade material with the movement in front of everything else it does. (The facade's own onBeforeCompile is called when this compiles, so it has the atlas and the lamps' light.)
function svpaMaterial(ctx: ViewCtx, shift: number): THREE.Material {
  const base = ctx.mats.facade(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh, r) => {
    base.onBeforeCompile(sh, r); sh.uniforms.uSvpaShift = { value: shift };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${SVPA_GLSL}`)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvec3 svpaP = position; svpaMove(svpaP, objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = svpaP;");
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|svpa";
  return mat;
}
interface SvpaMove { from: number; to: number; spot: number[]; how: number[] }
// Recasts the vertices from m0 as a relief that looks right from E0 alone: each moves along its line from E0 towards the upright plane through `c` whose normal is (nx, nz). `depth` is 1 for the
// true shape and 0 for a flat picture on the plane. Flat faces stay flat, since the reciprocal of the distance is what is mixed. E0 is level with the ground, so all that stands on the ground stays on it.
function svpaCast(s: Batch, m0: number, E0: number[], c: number[], normal: number[], depth: number) {
  const P = s.view().pos, reach = normal[0] * (c[0] - E0[0]) + normal[1] * (c[2] - E0[2]);
  for (let o = m0 * 3; o < s.mark() * 3; o += 3) {
    const v = [P[o] - E0[0], P[o + 1] - E0[1], P[o + 2] - E0[2]], k = 1 / ((1 - depth) * (normal[0] * v[0] + normal[1] * v[2]) / reach + depth);
    for (let j = 0; j < 3; j++) P[o + j] = E0[j] + v[j] * k;
  }
}

// ---- What is seen through the arch ----
// The opening: half its width, the height at which its arch springs, and how far its ring stands out from the wall (m).
const SVPA_ARCH = { half: 2.5, spring: 3.5, out: 0.7 };
// A lane under a noon sky with a house at its end, seen from an eye of its own that goes back as the camera comes on. All of it lies at the depth of the ring's plane, so it is drawn from the farthest thing to the nearest, after the street, and is cut to the opening pixel by pixel.
function svpaLane(night: { value: number }, xa: number, z: number, y: number, straight: boolean): THREE.Mesh {
  // (Its own frame: x to the right of the view, y up from the middle of the arch, and -z ahead.)
  const b = new Batch(), low = -2.4, tree = (x: number, w: number) => { b.box(x, low + 0.5, -w, 0.3, 1.4, 0.3, 0x38352d); b.cone(x, low + 3.6, -w, 1.05, 5.2, 0x5d6a50, 6); };
  b.span(-300, -140, -701, 300, 200, -700, 0x5b9bd8); for (const [x, h, w] of [[-70, 60, 60], [-40, 72, 50], [50, 105, 70], [85, 95, 50], [10, 150, 60], [-100, 130, 60]]) for (const k of [-1, 0, 1]) b.box(x + k * w * 0.4, h + (k ? 0 : 5), -690, w * 0.6, k ? 9 : 18, 1, 0xf4f6f8);
  b.quad([-400, low, 200], [400, low, 200], [400, low, -690], [-400, low, -690], 0x7fa83a, -1); b.quad([-1.7, low, 200], [1.7, low, 200], [1.7, low, 1], [-1.7, low, 1], 0xcfc4ac, -1);
  b.box(0, low + 2.2, -4, 6, 4.4, 5, 0x8d6a5e); b.prism(0, low + 5.4, -4, 6.6, 2.2, 5.6, 0x43484f); b.box(0, low + 1.1, -1.45, 1, 2.2, 0.1, 0x26362f); for (const k of [-1.9, 1.9]) for (const h of [1.4, 3.3]) b.box(k, low + h, -1.45, 1, 1.2, 0.1, 0xffe2a0);
  for (let w = 0; w >= -240; w -= 7) for (const k of [-1, 1]) tree(k * 3.4, w);
  const mat = new THREE.ShaderMaterial({ depthWrite: false, uniforms: { uNight: night, uAt: { value: new THREE.Vector3(xa, y, z) }, uArch: { value: new THREE.Vector3(SVPA_ARCH.half, SVPA_ARCH.spring, SVPA_ARCH.out) } }, vertexShader: `
attribute vec3 color; varying vec3 vInk; varying vec3 vAt; uniform vec3 uAt; uniform vec3 uArch;
void main() {
  vec3 eye = cameraPosition, mid = uAt + vec3(0.0, 0.55 * (uArch.x + uArch.y), 0.0), a = normalize(mid - eye), r = normalize(cross(a, vec3(0.0, 1.0, 0.0))), u = cross(r, a);
  float d = uAt.x - eye.x, back = ${straight ? "d + 12.0" : "20.0 + 3.0 * max(0.0, 34.0 - d)"};   // (how far its own eye stands from the house)
  vec3 q = r * position.x + u * position.y + a * (back - position.z);
  vAt = eye + q; vInk = color * (0.62 + 0.38 * clamp(normal.y * 0.6 - normal.x * 0.4 + normal.z * 0.5 + 0.3, 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  gl_Position.z = projectionMatrix[3][2] * q.x / (d - uArch.z + 0.1) - projectionMatrix[2][2] * gl_Position.w;   // (the depth of the ring's plane at this place on the picture)
}`, fragmentShader: `
varying vec3 vInk; varying vec3 vAt; uniform vec3 uAt; uniform vec3 uArch; uniform float uNight;
void main() {
  vec3 ray = vAt - cameraPosition, p = cameraPosition + ray * (uAt.x - uArch.z - cameraPosition.x) / ray.x - uAt; vec2 q = vec2(p.z, max(p.y - uArch.y, 0.0));
  if (ray.x < 0.0 || p.y < 0.0 || dot(q, q) > uArch.x * uArch.x) discard;
  // (After dark the lane is in the night's own light, but for the lit windows, which alone are far more yellow than blue.)
  gl_FragColor = vec4(mix(vInk, vInk.r > 0.4 && vInk.b < 0.55 * vInk.r ? vec3(1.0, 0.72, 0.36) : vInk * vec3(0.09, 0.12, 0.24), uNight), 1.0);
#include <colorspace_fragment>
}` });
  const mesh = b.build(mat)!; (mesh.geometry.getAttribute("position") as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);   // (which tells the drive's lens not to cut it, since its shape is in a frame of its own)
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = "svpa-lane"; return mesh;
}

// ---- The street ----
export type SvpaHouse = [type: string, wall: string, floors: number, w: number];
let SVPA_N = 0;   // (counts the houses drawn, so that each has a look of its own)
// Draws one house with its middle at x along the road, on the right (side 1) or the left (-1), its front `front` m from the road's middle.
export function svpaHouse(s: Batch, [type, wall, floors, w]: SvpaHouse, x: number, side: number, o: { front?: number; d?: number; ends?: Building["flank"]; done?: string[]; door?: number } = {}) {
  const m = s.mark(), h = (q: number) => hash2(++SVPA_N, 3, 11, q), a = side * x, model = Math.floor(h(2) * 1000), n0 = (o.front ?? SVPA_FRONT) - 9;
  const b: Building = { side: 0, a0: a - w / 2, a1: a + w / 2, n0, d: o.d ?? 9.6, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: SVPA_WALLS[wall], trim: SVPA_CHALK, accent: SVPA_DOORS[Math.floor(h(3) * 3)],
    roof: SVPA_ROOFS[Math.floor(h(4) * 3)], door: a + w * (o.door ?? 0.25), flank: o.ends ?? ["gap", "gap"], shop: 0, done: o.done ?? [], entry: type === "backrow" ? undefined : h(5) < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
  drawDesign(b, new Batch(), s, mulberry32(model));
  // (From the block side's frame, where the front is at z = 18 + n0 and faces -z, to its place.)
  s.transformFrom(m, side > 0 ? { ox: -9, oz: -9, rot: 0 } : { ox: 9, oz: 9, rot: Math.PI });
  return m;
}
// A lot in the row: a run of ordinary houses, or a garden with the building that is moved.
type SvpaLot = { run: SvpaHouse[] } | { trick: string; w: number };
const SVPA_ROWS: { side: number; x0: number; lots: SvpaLot[] }[] = [
  { side: -1, x0: -60, lots: [{ run: [["lowhouse", "o", 2, 6]] }, { trick: "face", w: 21 }, { run: [["plainterrace", "r", 2, 6.5]] }, { trick: "card", w: 20.5 }, { run: [["lowhouse", "o", 2, 6]] }] },
  { side: 1, x0: -60, lots: [{ run: [["lowhouse", "p", 2, 6.4]] }, { trick: "shrink", w: 21 }, { run: [["lowhouse", "r", 2, 6], ["plainterrace", "u", 2, 6]] }, { trick: "arch", w: 20.6 }] },
  { side: -1, x0: 18, lots: [{ run: [["lowhouse", "w", 2, 6]] }, { trick: "away", w: 22 }, { run: [["plainterrace", "b", 2, 6.4]] }, { trick: "swell", w: 20 }, { run: [["lowhouse", "o", 2, 6]] }, { trick: "slide", w: 15 }, { run: [["lowhouse", "b", 2, 6.4]] }, { trick: "open", w: 15 }, { run: [["lowhouse", "p", 2, 6.4]] }, { trick: "open", w: 13 }, { run: [["plainterrace", "w", 2, 6.4], ["lowhouse", "r", 2, 6]] }] },
  { side: 1, x0: 18, lots: [{ run: [["lowhouse", "b", 2, 6]] }, { trick: "trio", w: 30 }, { run: [["plainterrace", "o", 2, 6.4]] }, { trick: "tower", w: 21 }, { run: [["lowhouse", "p", 2, 6], ["crowstepgable", "r", 2, 6.4], ["lowhouse", "w", 2, 6], ["plainterrace", "b", 2, 6.4], ["orielhouse", "u", 3, 6.4], ["lowhouse", "o", 2, 6], ["plainterrace", "p", 2, 6.4], ["lowhouse", "r", 2, 6], ["crowstepgable", "w", 2, 6.4], ["plainterrace", "u", 2, 6.4]] }] },
];
const SVPA_ENDS = [-60, 146];
// The same row for the continuous drive: the five best of the buildings, with houses where the crossing was, and houses or quiet gardens in place of the rest. Each trick keeps the place it has above.
const SVPA_DRIVE: typeof SVPA_ROWS = [
  { side: -1, x0: -60, lots: [{ run: [["lowhouse", "o", 2, 6], ["plainterrace", "w", 2, 7], ["crowstepgable", "b", 2, 7], ["lowhouse", "p", 2, 7], ["plainterrace", "r", 2, 6.5]] }, { trick: "quiet", w: 20.5 }, { run: [["lowhouse", "o", 2, 6], ["plainterrace", "u", 3, 6], ["orielhouse", "w", 3, 6], ["lowhouse", "r", 2, 6], ["lowhouse", "w", 2, 6], ["plainterrace", "p", 2, 7.4], ["crowstepgable", "r", 2, 7.2], ["lowhouse", "o", 2, 7.4], ["plainterrace", "b", 2, 6.4]] }, { trick: "quiet", w: 20 }, ...SVPA_ROWS[2].lots.slice(4, -1), { run: [["plainterrace", "w", 2, 6.4], ["lowhouse", "r", 2, 5.4]] }] },
  { side: 1, x0: -60, lots: [...SVPA_ROWS[1].lots, { run: [["plainterrace", "w", 2, 6], ["lowhouse", "o", 2, 6], ["plainterrace", "r", 3, 6], ...(SVPA_ROWS[3].lots[0] as { run: SvpaHouse[] }).run] }, ...SVPA_ROWS[3].lots.slice(1, -1), { run: [...(SVPA_ROWS[3].lots[4] as { run: SvpaHouse[] }).run.slice(0, -1), ["plainterrace", "u", 2, 8.6]] }] },
];
const SVPA_CHUNK = 206 / 5;   // m: the length of street in one mesh, so that what is out of sight is not drawn

// The row in the viewer's own subject, or with `drive` the drive's, `shift` m further along x than it is laid out here.
export function svpaRow(ctx: ViewCtx, straight = false, look: { drive?: boolean; shift?: number } = {}): { root: THREE.Group; frame(t: number): void } {
  setCityStyle(STYLES.victorian, null); SVPA_N = 0;
  const shift = look.shift ?? 0, chunks = Array.from({ length: 5 }, () => new Batch()), at = (x: number) => chunks[Math.max(0, Math.min(4, Math.floor((x - SVPA_ENDS[0]) / SVPA_CHUNK)))];
  const root = new THREE.Group(), moved = new Batch(), moves: SvpaMove[] = [], G = LOT_TOP;
  const move = (from: number, spot: number[], how: number[]) => { moves.push({ from, to: moved.mark(), spot: straight ? [0, 0, 0, 0] : spot, how }); };
  // (Each is drawn in a batch of its own and stamped into the moved one, because a batch that is built puts its finest faces last and would part the vertices from their movement.)
  // The door's path to the pavement is folded in to `step` m from the front, since it would move with the building.
  const house = (h: SvpaHouse, x: number, side: number, o: { front: number; step?: number } & Parameters<typeof svpaHouse>[4]) => {
    const one = new Batch(), m = moved.mark(), edge = o.front - (o.step ?? 0.8); svpaHouse(one, h, x, side, o);
    const { pos } = one.view(); for (let i = 2; i < pos.length; i += 3) if (pos[i] * side < edge) pos[i] = side * edge;
    moved.stamp(one.take(), 0, 0, 0, 0); return m;
  };
  // The trick's building, its garden from x0 to x1.
  const trick = (name: string, x0: number, x1: number, side: number) => {
    const cx = x1 - 7.2, rest = -side * Math.PI / 2;   // (it stands towards the far end of its garden, so that the houses before it do not hide it)
    const spot = (dz: number) => [cx, G, side * dz], still = at(cx);
    // The bearing from a building at distance z from the road to a camera d metres short of it.
    const bearing = (z: number, d: number) => Math.atan2(-side * z, -d);
    // The three stand far enough apart to turn clear of one another.
    if (name === "face" || name === "trio") for (const [x, wall] of name === "face" ? [[cx, "p"]] as const : [[x1 - 18.9, "w"], [x1 - 11.6, "r"], [x1 - 4.3, "p"]] as const) {
      const one = name === "face", z = one ? 14.8 : 13.4, d = one ? 7.2 : 5, m = house(["crowstepgable", wall, 2, one ? 6.4 : 4.8], x, side, { front: z - d / 2, d });
      move(m, [x, G, side * z, 1], [1, rest, 0, 0]);
    } else if (name === "shrink" || name === "swell") {
      const z = 14.4, m = house(name === "shrink" ? ["plainterrace", "b", 3, 6.6] : ["plainterrace", "p", 3, 6.8], cx, side, { front: 10.6, d: 8 });
      move(m, [cx, G, side * (name === "shrink" ? 11.5 : z), 2], name === "shrink" ? [48, 1, 0.1, 0] : [17, -1.2, 0.08, 0]);
    } else if (name === "away") {
      // It faces a camera 45 m short of it and turns three times as fast as the camera's bearing, so that its front closes while its neighbours' open.
      const z = 14.8, m = house(["crowstepgable", "r", 2, 6.4], cx, side, { front: z - 3.6, d: 7.2 });
      move(m, [...spot(z), 1], [3, (2 * bearing(z, 45) + rest) / 3, 0, 0]);
    } else if (name === "card") {
      // A board with a house in perspective on it, which looks solid from 38 m before it and stands edge on to a camera 13 m before it. Behind the picture are the board's thickness, its bare back and its props.
      const z = 16.5, w = 5.2, d = 6, E0 = [cx - 38, G, 0], l = Math.hypot(13, z + 1.8), n = [(z + 1.8) / l, side * -13 / l], c = spot(z), m = house(["plainterrace", "p", 2, w], cx, side, { front: z - d / 2, d });
      if (!straight) {
        const sign = n[0] * 38 + n[1] * side * z > 0 ? 1 : -1, N = [n[0] * sign, n[1] * sign]; svpaCast(moved, m, E0, c, N, 0.03);
        for (let i = 1; i <= 5; i++) {
          const one = new Batch(), q = moved.mark(), top = G + 6.85, wood = i === 5 ? 0x8a7055 : 0x7c5f3e;
          one.box(cx, (G + top) / 2, side * z, w, top - G, d, wood); one.prism(cx, top + 1.2, side * z, d, 2.4, w, wood, Math.PI / 2); moved.stamp(one.take(), 0, 0, 0, 0); svpaCast(moved, q, E0, c, N, 0.03);
          const { pos, nrm } = moved.view();   // (turned to face away from the picture, and set back)
          for (let o = q * 3; o < moved.mark() * 3; o += 9) for (let j = 0; j < 3; j++) { const v = pos[o + 3 + j]; pos[o + 3 + j] = pos[o + 6 + j]; pos[o + 6 + j] = v; for (let k = 0; k < 3; k++) { nrm[o + k * 3 + j] = [N[0], 0, N[1]][j]; pos[o + k * 3 + j] += [N[0], 0, N[1]][j] * (0.12 + i * 0.07); } }
        }
        for (const e of [-4, 0, 4.5]) { const x = cx + -N[1] * e * side, zz = side * z + N[0] * e * side; moved.skin([[x + N[0] * 0.45, G + 5, zz + N[1] * 0.45], [x + N[0] * 3, G, zz + N[1] * 3]], () => 0.12, () => 0x6a5238, 4); }
      }
      move(m, [...c, 0], [0, 0, 0, 0]);
    } else if (name === "slide") {
      const x = x0 + 7, m = house(["tallhouse", "r", 5, 5.8], x, side, { front: 20, d: 6, step: 0.4 });
      move(m, [x, G, side * 23, 3], [x - 25, 42, 6, 0]);
    } else if (name === "tower") {
      // A clock tower that keeps its face to the camera and bows to it. The shaft is laid in short courses, so that it bends in a smooth curve up to the clock's stage, which stays stiff.
      const one = new Batch(), m = moved.mark(), z = side * 14, W = 1.55, bend = 10.4, n = 16, brick = 0x8d6a5e;
      for (let i = 0; i < n; i++) one.boxFaces(27, cx, G + bend * (i + 0.5) / n, z, W * 2, bend / n, W * 2, brick);
      for (const y of [0.35, 5.2]) one.box(cx, G + y, z, W * 2 + 0.3, y < 1 ? 0.7 : 0.3, W * 2 + 0.3, SVPA_CHALK);
      for (const y of [2.6, 7.6]) for (const f of [-1, 1]) one.box(cx + f * W, G + y, z, 0.1, 1.5, 0.7, 0x3b4043);
      const top = G + bend; one.box(cx, top + 0.15, z, W * 2 + 0.6, 0.3, W * 2 + 0.6, SVPA_CHALK); one.box(cx, top + 2.05, z, W * 2 + 0.25, 3.5, W * 2 + 0.25, brick); one.box(cx, top + 3.95, z, W * 2 + 0.8, 0.3, W * 2 + 0.8, SVPA_CHALK); one.cone(cx, top + 5.6, z, W * 1.6, 3, 0x43484f, 4, 0, Math.PI / 4);
      const fx = cx - W - 0.125, cy = top + 2.05; one.cyl(fx, cy, z, 1.5, 0.16, 0x22242a, 20, 0, Math.PI / 2); one.aux.set(0, 0, -2); one.cyl(fx - 0.06, cy, z, 1.32, 0.16, 0xece5d3, 20, 0, Math.PI / 2); one.aux.set(0, 0, -1);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; one.box(fx - 0.16, cy + Math.cos(a) * 1.1, z + Math.sin(a) * 1.1, 0.06, 0.2, 0.2, 0x22242a); }
      one.box(fx - 0.19, cy + 0.42, z, 0.06, 0.95, 0.15, 0x22242a); one.box(fx - 0.19, cy, z + 0.3, 0.06, 0.17, 0.7, 0x22242a);
      moved.stamp(one.take(), 0, 0, 0, 0); move(m, [cx, G, z, 5], [bend, Math.PI, 0.8, 0]);
    } else if (name === "arch") {
      // An ordinary house whose end wall has a great arch in it, with a stone ring round the opening. What is seen through it is a mesh of its own (svpaLane).
      const hx = x1 - 3.8, xa = hx - 3.4, z = side * (SVPA_FRONT + 4.8), A = SVPA_ARCH; svpaHouse(still, ["plainterrace", "b", 2, 6.8], hx, side);
      for (const k of [-1, 1]) still.span(xa - A.out - 0.12, G, z + k * (A.half + 0.22) - 0.24, xa, G + A.spring, z + k * (A.half + 0.22) + 0.24, SVPA_CHALK);
      for (let i = 0; i < 13; i++) { const q = Math.PI * (i + 0.5) / 13, R = A.half + 0.22; still.boxR(xa - A.out / 2 - 0.06, G + A.spring + Math.sin(q) * R, z + Math.cos(q) * R, A.out + 0.12, 0.48, R * Math.PI / 13 * 1.12, i % 2 ? 0xd2cab8 : SVPA_CHALK, -q + Math.PI / 2, 0, 0); }
      still.span(xa - A.out - 0.3, G, z - A.half - 0.5, xa, G + 0.16, z + A.half + 0.5, SVPA_STONE);
      root.add(svpaLane(ctx.night, xa + shift, z, G, straight));
    } else if (name === "quiet") svgrTree(still, new SvgrShade(), x0 + 6.5, side * 15, 5.6, 0.66, 0.35);   // (a garden with a tree and nothing wrong in it)
  };
  for (const { side, x0, lots } of look.drive ? SVPA_DRIVE : SVPA_ROWS) {
    let x = x0;
    for (const lot of lots) {
      if ("run" in lot) lot.run.forEach((h, i) => {
        const ends: Building["flank"] = [i ? "party" : "gap", i < lot.run.length - 1 ? "party" : "gap"];
        svpaHouse(at(x + h[3] / 2), h, x + h[3] / 2, side, { ends: side > 0 ? ends : [ends[1], ends[0]] }); x += h[3];
      });
      else {
        const x1 = x + lot.w, still = at((x + x1) / 2), z = (a: number, b: number) => side > 0 ? [a, b] : [-b, -a], span = (u0: number, v0: number, y0: number, u1: number, v1: number, y1: number, c: number) => { const [p, q] = z(v0, v1); still.span(u0, y0, p, u1, y1, q, c); };
        span(x, 9, G - 0.1, x1, 30, G + 0.03, SVPA_YARD);
        // A low wall to the street with a gate's gap before the building, a path, and a hedge along each side and the back.
        const gx = x1 - 7.2; for (const [p, q] of [[x + 0.1, gx - 0.9], [gx + 0.9, x1 - 0.1]]) { span(p, 9.05, G, q, 9.4, G + 0.75, 0x8d6a5e); span(p - 0.04, 9, G + 0.75, q + 0.04, 9.45, G + 0.87, SVPA_STONE); }
        span(gx - 0.75, 9, G, gx + 0.75, 11, G + 0.05, SVPA_STONE); span(x + 0.1, 30, G, x1 - 0.1, 30.8, G + 2, SVPA_HEDGE);
        trick(lot.trick, x, x1, side); x = x1;
      }
    }
  }
  // Behind the gardens, the backs of the next streets.
  for (const side of [-1, 1]) for (const z of [36, 52]) for (let x = SVPA_ENDS[0] + 3.3, i = 0; x < SVPA_ENDS[1] + 12; x += 6.6, i++) if (look.drive ? x < SVPA_ENDS[1] - 2 : x < -1 || x > 21) svpaHouse(at(x), ["backrow", "rwuprbuwor"[(i * 3 + z) % 10], i % 4 ? 2 : 3, 6.6], x, side, { front: z, d: 9, ends: ["party", "party"], done: ["far"] });
  const a = chunks.reduce((q, c) => q + c.mark() / 3, 0), b = moved.mark() / 3; chunks.forEach((c, i) => { const m = c.build(ctx.mats.facade()); if (m) { m.name = `svpa-${i}`; root.add(m); } });
  const n = moved.mark(), spot = new Float32Array(n * 4), how = new Float32Array(n * 4);
  for (const q of moves) for (let i = q.from; i < q.to; i++) { spot.set(q.spot, i * 4); how.set(q.how, i * 4); }
  const mesh = moved.build(svpaMaterial(ctx, shift))!; mesh.name = "svpa-moved"; root.position.x = shift; mesh.geometry.setAttribute("aSpot", new THREE.BufferAttribute(spot, 4)); mesh.geometry.setAttribute("aHow", new THREE.BufferAttribute(how, 4)); mesh.frustumCulled = false; root.add(mesh);
  let tris = 0, draws = 0; root.traverse((o) => { if (o instanceof THREE.Mesh) { draws++; tris += (o.geometry as THREE.BufferGeometry).attributes.position.count / 3; } });
  ctx.sys.log(`svpara: ${a} still triangles and ${b} in the moved buildings; ${tris} in all, in ${draws} draw calls`);
  return { root, frame() {} };   // (nothing here depends on the time)
}

// ---- This part's own subject ----
const SVPA_LANE = 3;
const svpaSubject: Subject = {
  about: "the surreal town's buildings that move wrongly as they are passed: from= the truck's rear axle at the start (m), v= its speed (m/s), true=1 the same buildings moving correctly; cam=follow (13 m up), low, above",
  make(ctx, p): Built {
    const root = new THREE.Group(), street = svgrStreet(ctx), row = svpaRow(ctx, p.true === "1"); root.add(street.root, row.root);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
    under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!); root.add(truck.root);
    const from = num(p, "from", -52), v = num(p, "v", 9); let x = from;
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        const night = num(shot.params, "night", 0);
        x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVPA_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        row.frame(t); svgrLight(ctx, night, ctx.scene);
      },
      camera(cam, shot) {
        const q = shot.params; cam.up.set(0, 1, 0);
        const set = (e: [number, number, number], a: [number, number, number], fov: number) => { cam.position.set(...e); cam.lookAt(...a); if (q.fov === undefined) cam.fov = fov; return true; };
        if (q.cam === "low") return set([x - 14, 3, SVPA_LANE - 1.2], [x + 20, 4.4, 0.4], 48);
        if (q.cam === "above") return set([x - 30, 45, -40], [x + 10, 0, 0], 44);
        return set([x + E.rear - 11, 13, SVPA_LANE], [x + 24, 0, SVPA_LANE * 0.5], 50);
      },
    };
  },
};
export const SUBJECTS_SVPARA: Record<string, Subject> = { svpara: svpaSubject };
