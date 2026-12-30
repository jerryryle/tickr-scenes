// Draws the people tubes of a flown town (tubes.ts) in six draw calls, all of them instanced: a length of glass between
// two rings, a tube's collar near the camera and one far off, a freight pipe's collar, the drum over a joint and the socket in a wall. The
// tubes in reach and in view are put in them when they change, or when the camera has gone COLLAR_CELL. The riders are rigs, drawn by trafficview.ts, whose material the collars share.
import * as THREE from "three@0.187.0";
import { Batch, packGeometry } from "../geom.ts";
import { LAMPS_ON } from "../nightlight.ts";
import { COLLAR_R, GLASS_R, JOINT_HALF, PIPE_COLLAR_R, PIPE_R, SOCKET_BACK, SOCKET_R, TubeLine, tubeJoints } from "./tubes.ts";
import type { TubePlace, TubeRun } from "./tubes.ts";
import { PO_LOOK, scpGlsl } from "./scifi-palette.ts";

const COLLAR_RING = PO_LOOK.neonB, JOINT_RING = PO_LOOK.neonA, PIPE_RING = PO_LOOK.neonC, COLLAR_CLAMP = PO_LOOK.c.wood, COLLAR_METAL = PO_LOOK.metal, SOCKET_DARK = PO_LOOK.dark, SOCKET_RIM = PO_LOOK.lamp;
const COLLAR_LAMPLIT = -10;          // (and of what the lamps light)
const COLLAR_WARM = -9;              // (and of a window's warm light)
const COLLAR_LIT = -8;               // (the tag of what shines in its own colour after dark: trafficview.ts applyRigParts)
const COLLAR_EVERY = 9, PIPE_COLLAR_EVERY = 5;   // m, at the most
const TUBE_REACH = 230;              // m from the camera
const MOST_GLASS = 2000, MOST_COLLARS = 500;   // lengths of glass and collars of a kind in view at once
const TUBE_SIDE_A = Math.PI / 8;            // half the angle of one of the eight sides

// The glass: nearly clear where it is looked at square on, and a deep teal where it is looked at along, so that a tube has
// a rim on each side which stands out from the pale mist. Its upper corners are white highlights and its lower ones
// teal lines. After dark the lit collars colour all of it. A corner's alpha is what its place adds to it, and more than
// 0.4 marks a line, which keeps its colour.
//
// An instance is the length between two rings: the middles of both (iA, iB), the way on at each (iTa, iTb), and the
// tube's radius and its lines' half width (iR). A corner's position is which ring it is on, and its place on a ring of
// radius 1. `aEdge` is the way a line widens. (The frame is tubeFrame's.)
function tubeGlass(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTubeNight = LAMPS_ON;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTubeNight; attribute vec2 aEdge; attribute vec3 iA; attribute vec3 iTa; attribute vec3 iB; attribute vec3 iTb; attribute vec2 iR;")
      .replace("#include <begin_vertex>", `vec3 tubeOnward = mix(iTa, iTb, position.x), tubeRight = normalize(vec3(-tubeOnward.z, 0.0, tubeOnward.x)), tubeUp = cross(tubeRight, tubeOnward);
  vec2 tubeAt = position.yz * iR.x + aEdge * iR.y;
  vec3 transformed = mix(iA, iB, position.x) + tubeUp * tubeAt.x + tubeRight * tubeAt.y;`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>
  float edgeOn = 1.0 - abs(dot(normalize(tubeUp * normal.y + tubeRight * normal.z), normalize(cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz)));
  float rim = color.a > 0.4 ? 0.0 : smoothstep(0.35, 0.95, edgeOn);
  vColor.a = min(0.95, color.a + 0.08 + 0.6 * rim);
  vColor.rgb = mix(color.rgb, ${scpGlsl(PO_LOOK.hullDark)}, rim);
  vColor.rgb = mix(vColor.rgb, mix(color.rgb * ${scpGlsl(PO_LOOK.neonB)} * 0.6, ${scpGlsl(PO_LOOK.neonB)}, rim), uTubeNight);`);
  };
  m.customProgramCacheKey = () => "tubeglass-v3";
  return m;
}
// The frame of a place in a tube: +x the way on, +y up from its floor, +z to the right.
const tubeX = new THREE.Vector3(), tubeY = new THREE.Vector3(), tubeZ = new THREE.Vector3();
export function tubeFrame(q: TubePlace, m: THREE.Matrix4): THREE.Matrix4 {
  tubeX.set(q.tx, q.ty, q.tz); tubeZ.set(-q.tz, 0, q.tx).normalize(); tubeY.crossVectors(tubeZ, tubeX);
  return m.makeBasis(tubeX, tubeY, tubeZ).setPosition(q.x, q.y, q.z);
}
// The corners of a tube's cross-section, `r` from the middle to a side: [y, z] from the right of its floor round.
export const tubeRing = (r: number): [number, number][] => Array.from({ length: 8 }, (_, k) => { const a = (2 * k - 3) * TUBE_SIDE_A, c = r / Math.cos(TUBE_SIDE_A); return [c * Math.sin(a), c * Math.cos(a)]; });


// A length of glass: eight sides, and a line along each corner.
const GLASS_STRIDE = 14, GLASS_LINE = 0.06, PIPE_LINE = 0.035;
function glassLength(most: number): { geometry: THREE.InstancedBufferGeometry; data: THREE.InstancedInterleavedBuffer } {
  const R = tubeRing(1), pos: number[] = [], nrm: number[] = [], col: number[] = [], edge: number[] = [], S = Math.sin, C = Math.cos;
  const quad = (P: [number, number, number, number][], n: number, a: number, c: number[]) => { for (const o of [0, 1, 2, 0, 2, 3]) { const [x, k, e0, e1] = P[o]; pos.push(x, ...R[k]); edge.push(e0, e1); nrm.push(0, S(n), C(n)); col.push(...c, a); } };
  for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8, c = (2 * k - 3) * TUBE_SIDE_A, upper = k >= 2 && k <= 5, e: [number, number] = [C(c), -S(c)];
    quad([[0, k, 0, 0], [0, j, 0, 0], [1, j, 0, 0], [1, k, 0, 0]], (2 * k - 2) * TUBE_SIDE_A, k === 3 ? 0.12 : k === 2 ? 0.05 : 0, k === 7 ? [0.5, 0.62, 0.6] : [0.86, 0.97, 0.93]);   // (its floor is darker)
    quad([[0, k, -e[0], -e[1]], [0, k, ...e], [1, k, ...e], [1, k, -e[0], -e[1]]], c, upper ? 0.8 : 0.45, upper ? [1, 1, 1] : [0.12, 0.34, 0.37]);
  }
  const g = new THREE.InstancedBufferGeometry(), put = (n: string, a: number[], size: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, size));
  put("position", pos, 3); put("normal", nrm, 3); put("color", col, 4); put("aEdge", edge, 2);
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(most * GLASS_STRIDE), GLASS_STRIDE, 1); data.setUsage(THREE.DynamicDrawUsage);
  [["iA", 3], ["iTa", 3], ["iB", 3], ["iTb", 3], ["iR", 2]].reduce((at, [n, size]) => { g.setAttribute(n as string, new THREE.InterleavedBufferAttribute(data, size as number, at)); return at + (size as number); }, 0);
  g.instanceCount = 0;
  return { geometry: g, data };
}

// A town's tubes, `lift` m over the land.
const tubeLinesMade = new WeakMap<readonly TubeRun[], TubeLine[]>();
export function tubeLines(runs: readonly TubeRun[], lift: number): TubeLine[] {
  let L = tubeLinesMade.get(runs); if (!L) tubeLinesMade.set(runs, L = runs.map((r) => new TubeLine(r, lift)));
  return L;
}
// The outside of each tube over the square of land from (x0, z0), `size` m a side, plainly, for the camera's map (occlusion.ts).
export function tubeHulls(lines: readonly TubeLine[], x0: number, z0: number, size: number): THREE.Mesh[] {
  const out: THREE.Mesh[] = [], q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }, m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const L of lines) {
    if (Math.max(Math.abs(L.mid[0] - x0 - size / 2), Math.abs(L.mid[2] - z0 - size / 2)) > size / 2 + L.reach) continue;
    const R = tubeRing(L.run.post ? PIPE_COLLAR_R : COLLAR_R), pos: number[] = [], index: number[] = [];
    for (let i = 1; i < L.rings.length; i++) {
      L.at((L.rings[i - 1] + L.rings[i]) / 2, q); if (q.x < x0 || q.x >= x0 + size || q.z < z0 || q.z >= z0 + size) continue;
      const n = pos.length / 3;
      for (const s of [L.rings[i - 1], L.rings[i]]) { tubeFrame(L.at(s, q), m); for (const [y, z] of R) pos.push(...v.set(0, y, z).applyMatrix4(m).toArray()); }
      for (let k = 0; k < 8; k++) { const a = n + 8 + k, b = n + 8 + (k + 1) % 8; index.push(a, b, b - 8, a, b - 8, a - 8); }
    }
    if (!index.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
    out.push(new THREE.Mesh(g));
  }
  return out;
}

// A band round a tube from x0 to x1 along it: its outside at r, and its ends down to r1 (`sides` and `outside`: which of them it has).
function tubeBand(b: Batch, x0: number, x1: number, r: number, r1: number, color: number, tag = COLLAR_LIT, sides: readonly number[] = [-1, 1], outside = true) {
    const O = tubeRing(r), I = tubeRing(r1), at = (x: number, [y, z]: [number, number]): [number, number, number] => [x, y, z];
    for (let k = 0; k < 8; k++) {
      const j = (k + 1) % 8;
      if (outside) b.quad(at(x0, O[k]), at(x1, O[k]), at(x1, O[j]), at(x0, O[j]), color, tag);
      for (const [x, s] of [[x0, -1], [x1, 1]]) if (sides.includes(s)) for (const [p, q, r] of [[O[k], O[j], I[j]], [O[k], I[j], I[k]]]) { b.aux.set(0, 0, tag); const [ax, ay, az] = at(x, p), [bx, by, bz] = at(x, q), [cx, cy, cz] = at(x, r); b.tri(ax, ay, az, bx, by, bz, cx, cy, cz, color, [s, 0, 0], true); }
    }
    b.aux.set(0, 0, -1);
  }
// The collars, the drum and the socket, about the middle line of a tube that runs along x. Each is a dark clamp with a ring of light in it. The socket is 1 m long, from its mouth at 0, and has a back just inside it with a pale rim, dark by day and a warm light after dark. (White takes an instance's colour.)
const COLLAR_MODELS: ((b: Batch) => void)[] = [
  (b) => { tubeBand(b, -0.15, 0.15, COLLAR_R - 0.07, GLASS_R, COLLAR_RING, COLLAR_LIT, []); tubeBand(b, -0.46, -0.15, COLLAR_R, GLASS_R, COLLAR_CLAMP, COLLAR_LAMPLIT); tubeBand(b, 0.15, 0.46, COLLAR_R, GLASS_R, COLLAR_CLAMP, COLLAR_LAMPLIT); },
  (b) => tubeBand(b, -0.12, 0.12, PIPE_COLLAR_R, PIPE_R, 0xffffff),
  (b) => { tubeBand(b, -JOINT_HALF, JOINT_HALF, COLLAR_R + 0.12, 0.01, COLLAR_CLAMP, COLLAR_LAMPLIT); for (const x of [-JOINT_HALF, 0, JOINT_HALF]) tubeBand(b, x - 0.16, x + 0.16, COLLAR_R + 0.24, GLASS_R, x ? COLLAR_RING : JOINT_RING); },
  (b) => { tubeBand(b, 0, 1, SOCKET_R - 0.12, GLASS_R - 0.04, COLLAR_CLAMP, COLLAR_LAMPLIT, []); tubeBand(b, -0.02, 0.16, SOCKET_R, GLASS_R - 0.04, JOINT_RING); tubeBand(b, SOCKET_BACK, 0.3, GLASS_R + 0.02, 0.01, SOCKET_DARK, COLLAR_WARM, [-1], false); tubeBand(b, SOCKET_BACK - 0.04, SOCKET_BACK, GLASS_R + 0.02, GLASS_R - 0.42, SOCKET_RIM, COLLAR_LIT, [-1], false); },
  // (A tube's collar from COLLAR_PLAIN or more: its outside alone.)
  (b) => { tubeBand(b, -0.46, 0.46, COLLAR_R - 0.07, GLASS_R, COLLAR_CLAMP, COLLAR_LAMPLIT, []); tubeBand(b, -0.18, 0.18, COLLAR_R + 0.03, GLASS_R, COLLAR_RING, COLLAR_LIT, []); },
];
const COLLAR_PLAIN = 55, PIPE_COLLARS = 95, COLLAR_CELL = 15;   // m; where a freight pipe's collars are left out, about a pixel wide; and how far the camera goes before the collars are sorted again
// A place of one of them: which model, how far along its tube, and its colour.
interface CollarAt { model: number; s: number; color: number; to?: number }   // (`to`: where a socket ends, which begins at s)

export class TubeView {
  readonly lines: TubeLine[];
  private collars: CollarAt[][] = [];
  private glass: THREE.Mesh; private data: THREE.InstancedInterleavedBuffer; private solid: THREE.InstancedMesh[];
  private ball = new THREE.Sphere(); private shown = "";
  private q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }; private m = new THREE.Matrix4(); private c = new THREE.Color();
  // `row` is a row of the rigs' poses that holds a part standing still, and `lift` how far the lanes are over the land.
  constructor(private scene: THREE.Scene, runs: readonly TubeRun[], lift: number, material: THREE.Material, row: number) {
    this.lines = tubeLines(runs, lift);
    const { geometry, data } = glassLength(MOST_GLASS); this.data = data; this.glass = new THREE.Mesh(geometry, TubeView.material()); this.glass.renderOrder = 2;
    this.solid = COLLAR_MODELS.map((model, i) => {
      const b = new Batch(); model(b);
      const g = b.build(material)!.geometry, n = g.attributes.position.count;
      g.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array(n).fill(i === 1 ? 1 : 0), 1)); packGeometry(g); g.setAttribute("aRow", new THREE.InstancedBufferAttribute(new Float32Array(MOST_COLLARS).fill(row), 1));
      const mesh = new THREE.InstancedMesh(g, material, MOST_COLLARS); mesh.setColorAt(0, this.c.set(0xffffff)); mesh.count = 0; return mesh;
    });
    for (const m of [this.glass, ...this.solid]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; scene.add(m); }
  }
  // (One material, whatever the town, so that its program is there for the next: longday.ts readyItems.)
  private static made: THREE.MeshBasicMaterial | null = null;
  private static material() { return TubeView.made ??= tubeGlass(); }
  static samples(): THREE.Object3D[] {
    const { geometry, data } = glassLength(1), D = data.array as Float32Array; D.set([0, 0, 0, 1, 0, 0, 0.01, 0, 0, 1, 0, 0, 0.01, 0.001]); geometry.instanceCount = 1;
    const m = new THREE.Mesh(geometry, TubeView.material()); m.frustumCulled = false; return [m];
  }

  private collarsOf(i: number): CollarAt[] {
    if (this.collars[i]) return this.collars[i];
    const L = this.lines[i], post = !!L.run.post, n = Math.max(1, Math.round(L.length / (post ? PIPE_COLLAR_EVERY : COLLAR_EVERY))), joints = tubeJoints(this.lines, i), out: CollarAt[] = joints.map((s) => ({ model: 2, s, color: 0xffffff })), E = L.run.ends;
    if (E?.[1]) out.push({ model: 3, s: E[1], to: 0, color: 0xffffff });
    if (E?.[3]) out.push({ model: 3, s: L.length - E[3], to: L.length, color: 0xffffff });
    for (let k = 0; k < n; k++) { const s = (k + 0.5) * L.length / n; if (s > L.mouths[0] + 2.2 && s < L.length - L.mouths[1] - 2.2 && !joints.some((j) => Math.abs(j - s) < JOINT_HALF + 0.6)) out.push({ model: post ? 1 : 0, s, color: post ? (k % 2 ? PIPE_RING : COLLAR_METAL) : 0xffffff }); }
    return this.collars[i] = out;
  }
  // A socket's place: straight from its mouth to its end, as long as that, and thin on a freight pipe.
  private socket(L: TubeLine, s: number, to: number): THREE.Matrix4 {
    const { q, m } = this, { x, y, z } = L.at(to, q); L.at(s, q);
    const len = Math.hypot(x - q.x, y - q.y, z - q.z), thin = L.run.post ? PIPE_R / GLASS_R : 1;
    q.tx = (x - q.x) / len; q.ty = (y - q.y) / len; q.tz = (z - q.z) / len;
    return tubeFrame(q, m).scale(tubeX.set(len, thin, thin));
  }
  // Puts what is in `view` of `eye` in the meshes, and gives each tube seen to `seen`.
  draw(view: THREE.Frustum, eye: THREE.Vector3, seen: (line: TubeLine, id: number) => void) {
    const ids: number[] = [];
    this.lines.forEach((L, i) => {
      this.ball.center.fromArray(L.mid); this.ball.radius = L.reach;
      const d = this.ball.distanceToPoint(eye);
      if (d > TUBE_REACH || !view.intersectsSphere(this.ball)) return;
      ids.push(i); seen(L, i);
    });
    const key = `${ids}|${[eye.x, eye.y, eye.z].map((v) => Math.round(v / COLLAR_CELL))}`; if (key === this.shown) return;
    this.shown = key;
    const D = this.data.array as Float32Array, { q, m } = this; let n = 0;
    for (const mesh of this.solid) mesh.count = 0;
    for (const i of ids) {
      const L = this.lines[i], post = !!L.run.post;
      for (let k = 0; k < L.rings.length && n < MOST_GLASS; k++) {
        L.at(L.rings[k], q);
        if (k) { D.set([q.x, q.y, q.z, q.tx, q.ty, q.tz, post ? PIPE_R : GLASS_R, post ? PIPE_LINE : GLASS_LINE], n * GLASS_STRIDE + 6); n++; }
        if (k + 1 < L.rings.length && n < MOST_GLASS) D.set([q.x, q.y, q.z, q.tx, q.ty, q.tz], n * GLASS_STRIDE);
      }
      for (const o of this.collarsOf(i)) {
        L.at(o.s, q); const off = Math.hypot(q.x - eye.x, q.y - eye.y, q.z - eye.z), plain = o.model === 0 && off > COLLAR_PLAIN, mesh = this.solid[plain ? 4 : o.model]; if (mesh.count >= MOST_COLLARS || (o.model === 1 && off > PIPE_COLLARS)) continue;
        mesh.setMatrixAt(mesh.count, o.to === undefined ? tubeFrame(q, m) : this.socket(L, o.s, o.to)); mesh.setColorAt(mesh.count++, this.c.set(o.color)); }
    }
    (this.glass.geometry as THREE.InstancedBufferGeometry).instanceCount = n; this.glass.visible = n > 0;
    this.data.clearUpdateRanges(); this.data.addUpdateRange(0, n * GLASS_STRIDE); this.data.needsUpdate = true;
    for (const mesh of this.solid) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
  }
  dispose() { for (const m of [this.glass, ...this.solid]) { m.removeFromParent(); m.geometry.dispose(); } for (const m of this.solid) m.dispose(); }
}
