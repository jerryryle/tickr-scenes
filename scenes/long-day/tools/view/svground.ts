// The surreal town's quiet street (tools/view.ts): its road, pavements, planting, furniture, sky and light. The road
// runs along x with its middle at z = 0. Block A lies from x = -60 to 0, a crossing street from 0 to 18 and block B from 18 to 78.
// The houses are another module's; this one's own subject stands grey boxes in their place.
//   make view VIEW='svstreet cam=follow; svstreet cam=follow night=1; svstreet cam=door'
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H, LOT_TOP } from "../../src/grid.ts";
import { applyLampLight, LAMP_SITES, updateLampLights } from "../../src/atmosphere.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { svskMaterial } from "./svsky.ts";
import { num } from "./subject.ts";
import type { Subject, View, ViewCtx } from "./subject.ts";

// The sky's clear colours, which are also its colour at the horizon and the fog's, and its colour overhead.
export const SVGR_SKY = { day: 0xc0cad1, night: 0x1b2a4e, dayTop: 0x93a6b5, nightTop: 0x0a1534 };
const SVGR_FOG = { day: [40, 185], night: [40, 200] };   // m, near and far
const SVGR_X0 = -378, SVGR_X1 = 566, SVGR_SIDE = 240;   // how far the ground runs, along x and to either side
const SVGR_HALL = [18, 9, 36, 27];   // the plot [x0, z0, x1, z1] that is left open for the hall, whose ground is its own
const SVGR_INK = { road: 0x6b6b69, gutter: 0x535351, flag: 0xb0ab9b, kerb: 0xc0baa9, lot: 0x6d6b5a, soil: 0x4b443a,
  leaf: 0x5d6a50, leafDark: 0x4f5d48, rim: 0x78836a, bark: 0x38352d, iron: 0x2b3034, glass: 0xd8d2bc, wood: 0x8a7055, woodDark: 0x7c5f3e, post: 0x5e2a27, chalk: 0xe0d9c8, door: 0x26362f, brass: 0xb59a68 };
// What stands on the pavements: the middle of each thing and the radius to keep clear of (m).
export interface SvgrPlace { kind: "tree" | "lamp" | "baluster" | "bench" | "letterbox" | "door"; x: number; z: number; r: number }
const SVGR_LINE = 6.75;   // the line that the trees and the lamps stand on, m from the road's middle
const svgrRow = (x0: number, x1: number, step: number, kind: "tree" | "lamp", r: number): SvgrPlace[] => {
  const out: SvgrPlace[] = [];   // (the lamp at x 58 on the right stands 6 m further on, clear of the delivery's camera: svstops.ts)
  for (let x = x0; x <= x1; x += step) for (const s of [-1, 1]) out.push({ kind, x: kind === "lamp" && x === 58 && s > 0 ? 64 : x, z: s * SVGR_LINE, r });
  return out;
};
// Trees and lamps take turns every 10 m, each tree across the road from another, in both blocks and beyond them.
export const svgrTrees: SvgrPlace[] = [
  ...svgrRow(-190, -10, 20, "tree", 0.7), ...svgrRow(28, 248, 20, "tree", 0.7),
  ...svgrRow(-180, -20, 20, "lamp", 0.4), ...svgrRow(38, 258, 20, "lamp", 0.4), ...svgrRow(-1.6, -1.6, 20, "lamp", 0.4),
  ...[1.5, 16.5].flatMap((x) => [-1, 1].map((s) => ({ kind: "baluster" as const, x, z: s * 7.9, r: 0.5 }))),
  { kind: "bench", x: 43, z: SVGR_LINE, r: 1.2 }, { kind: "letterbox", x: -5, z: SVGR_LINE, r: 0.5 }, { kind: "door", x: 73, z: -7.5, r: 1.0 },
];

// The two places that have the other time of day (svmore.ts), night by day and noon by night: whatever is seen through the
// canvas, whose middle is uSvC and whose half width and half height are uSvU and uSvV, and what stands in the cone of the odd
// lamp (its lantern at uSvLamp.xyz, uSvLamp.w m wider on each side for each metre down). Lit windows are lit there by day. Each is worked out from the pixel's own place, so neither costs a second drawing of the street.
export const SVGR_OTHER = { uSvC: { value: new THREE.Vector3(0, -1000, 0) }, uSvU: { value: new THREE.Vector3(0, 0, 1) }, uSvV: { value: new THREE.Vector3(0, 1, 0) }, uSvLamp: { value: new THREE.Vector4(0, -1000, 0, 1) }, uSvNight: { value: 0 } };
const SVGR_OTHER_GLSL = `{
  mat3 toWorld = transpose(mat3(viewMatrix)); vec3 ray = toWorld * -vViewPosition, at = cameraPosition + ray, wn = normalize(toWorld * normal), cn = cross(uSvU, uSvV);
  float s = dot(uSvC - cameraPosition, cn) / dot(ray, cn); vec3 h = cameraPosition + ray * s - uSvC;
  float seen = step(0.0, s) * step(s, 0.995) * step(abs(dot(h, uSvU)), dot(uSvU, uSvU)) * step(abs(dot(h, uSvV)), dot(uSvV, uSvV));
  float down = uSvLamp.y - at.y, wide = max(down * uSvLamp.w, 0.01), cone = step(0.0, down) * (1.0 - smoothstep(wide * 0.93, wide, length(at.xz - uSvLamp.xz)));
  vec3 noon = diffuseColor.rgb * (vec3(0.55, 0.66, 0.82) * (0.8 + 0.2 * wn.y) + vec3(1.35, 1.14, 0.8) * max(dot(wn, normalize(vec3(-0.6, 0.7, -0.35))), 0.0));
  outgoingLight = mix(outgoingLight, mix(diffuseColor.rgb * vec3(0.045, 0.07, 0.19) + svRoom * 0.8, noon, uSvNight), max(cone, seen));
}
`;
// The scene's own lamplight (atmosphere.ts applyLampLight), but fading out up a wall from 2.5 m below the lantern to 2 m above it,
// where the scene's stops dead at the lantern's height.
function svgrLampLight(mat: THREE.Material) {
  applyLampLight(mat);
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, SVGR_OTHER);
    sh.fragmentShader = sh.fragmentShader.replace("step(y, m.g)", "(1.0 - smoothstep(m.g - 2.5 / uLampMapY.y, m.g + 2.0 / uLampMapY.y, y))")
      .replace("#include <common>", "#include <common>\nuniform vec3 uSvC; uniform vec3 uSvU; uniform vec3 uSvV; uniform vec4 uSvLamp; uniform float uSvNight; vec3 svRoom = vec3(0.0);")
      .replace("room = uNight * glass * lit * lc * 0.85 * bright;", "svRoom = glass * lit * lc * 0.85 * bright; room = uNight * svRoom;")
      .replace("if (vTag < -1.5 && vTag > -2.5) totalEmissiveRadiance", "if (vTag < -1.5 && vTag > -2.5) svRoom = vec3(1.0, 0.86, 0.55); totalEmissiveRadiance += uNight * svRoom * 1.3; if (false) totalEmissiveRadiance")
      .replace("#include <opaque_fragment>", SVGR_OTHER_GLSL + "#include <opaque_fragment>");
    // (The scene's own code has no place for a part of a BatchedMesh, whose people were lit as if they all stood at the origin.)
    sh.vertexShader = sh.vertexShader.replace("vLampWP = (modelMatrix * lw).xyz;", "\n#ifdef USE_BATCHING\nlw = batchingMatrix * lw; ln = mat3(batchingMatrix) * ln;\n#endif\nvLampWP = (modelMatrix * lw).xyz;");
    // The town's glass is grey where the shared tiles' is navy, since blue belongs to the sky in the impossible things.
    sh.fragmentShader = sh.fragmentShader.replace("diffuseColor.rgb = fac.rgb * tint;", "fac.rgb = mix(fac.rgb, dot(fac.rgb, vec3(0.3, 0.45, 0.25)) * vec3(1.12, 1.1, 1.02) + 0.012, gl * (1.0 - veil));\n  diffuseColor.rgb = fac.rgb * tint;");
  };
  mat.customProgramCacheKey = () => key() + "|svgr2";
}

// The sun stands behind the camera, a little to its right. A point y over the ground throws its shadow this far along x and z for each metre of y.
export const SVGR_CAST = [1.3, -0.27];
// The streets' level pieces [x0, z0, x1, z1, y], which a shadow is cut to so that it steps up a kerb.
const SVGR_FLOOR: number[][] = [[SVGR_X0, -6, SVGR_X1, 6, 0], ...[-1, 1].flatMap((s) => {
  const z = (a: number, b: number) => s < 0 ? [-b, -a] : [a, b], [p0, p1] = z(6, 9.4), [q0, q1] = z(9.4, SVGR_SIDE);
  return [[SVGR_X0, p0, 3, p1, CURB_H], [3, p0, 15, p1, 0], [15, p0, SVGR_X1, p1, CURB_H], [0, q0, 3, q1, CURB_H], [3, q0, 15, q1, 0], [15, q0, 18, q1, CURB_H]];
})];
// What falls on the road between its kerbs is a mesh apart, `svgr-road-shade`, so that the drive's lens can leave it where the road is.
export class SvgrShade {
  private pos: number[] = []; private road: number[] = [];
  constructor(private floor: number[][] = SVGR_FLOOR) {}   // (level pieces as SVGR_FLOOR has them, for a street laid out otherwise)
  // Adds the shadow of a flat convex shape, its corners [x, y, z] with y over the ground.
  cast(P: number[][]) {
    const flat = P.map(([x, y, z]) => [x + SVGR_CAST[0] * y, z + SVGR_CAST[1] * y]);
    for (const [x0, z0, x1, z1, y] of this.floor) {
      let Q = flat;
      for (const [axis, at, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
        const out: number[][] = [], inside = (p: number[]) => (p[axis] - at) * sign;
        Q.forEach((a, i) => {
          const b = Q[(i + 1) % Q.length], da = inside(a), db = inside(b);
          if (da >= 0) out.push(a);
          if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        });
        Q = out;
      }
      for (let k = 1; k + 1 < Q.length; k++) for (const q of [Q[0], Q[k], Q[k + 1]]) (z0 === -6 && z1 === 6 ? this.road : this.pos).push(q[0], y + 0.015, q[1]);
    }
  }
  // A thin upright thing's: `w` wide at each height, [y, w] from the foot up.
  post(x: number, z: number, prof: number[][]) {
    const l = Math.hypot(SVGR_CAST[0], SVGR_CAST[1]), ax = -SVGR_CAST[1] / l / 2, az = SVGR_CAST[0] / l / 2;
    for (let i = 0; i + 1 < prof.length; i++) { const [[y0, w0], [y1, w1]] = [prof[i], prof[i + 1]]; this.cast([[x - ax * w0, y0, z - az * w0], [x + ax * w0, y0, z + az * w0], [x + ax * w1, y1, z + az * w1], [x - ax * w1, y1, z - az * w1]]); }
  }
  build(mat: THREE.Material): THREE.Mesh[] {
    return ([["svgr-shade", this.pos], ["svgr-road-shade", this.road]] as const).filter(([, P]) => P.length).map(([name, P]) => {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      const m = new THREE.Mesh(g, mat); m.renderOrder = 1; m.name = name; return m;
    });
  }
}

// ---- The ground ----
// Paving as a small repeating picture: courses of stones `n` to a course, every other course shifted by half a stone, each stone a tone of its own.
export function svgrPaving(rows: number, n: number, joint: number, spread: number): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4), noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, col = Math.floor(u) % n, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    const v = fj < joint || fi < joint ? 176 : 255 - spread * noise(row + 3, col + 7), o = (j * N + i) * 4;
    D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
// Level pieces of paving in one mesh, [x0, z0, x1, z1, y, turn, shade] each, its picture `size` metres wide, its courses across x, or across z with `turn`. `shade` (1 if unset) darkens a piece.
export function svgrPaved(rects: number[][], size: number, tex: THREE.Texture, color: number): THREE.Mesh {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [];
  for (const [x0, z0, x1, z1, y, turn, k = 1] of rects) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(x, y, z); nrm.push(0, 1, 0); ink.push(k, k, k); if (turn) uv.push(x / size, z / size); else uv.push(z / size, x / size); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3));
  const mat = new THREE.MeshLambertMaterial({ map: tex, color, vertexColors: true }); svgrLampLight(mat);
  return new THREE.Mesh(g, mat);
}
const SVGR_LENGTH = 59;   // m: the longest piece of ground along x. (One of several hundred metres was drawn wholly in the fog's colour.)
// The lengths from x0 to x1, which end where the whole street's do.
function svgrLengths(x0: number, x1: number): [number, number][] {
  const out: [number, number][] = [];
  for (let x = x0; x < x1 - 1e-6;) { const next = Math.min(x1, SVGR_X0 + (Math.floor((x - SVGR_X0) / SVGR_LENGTH + 1e-6) + 1) * SVGR_LENGTH); out.push([x, next]); x = next; }
  return out;
}
// The road along x is a mesh of its own, `svgr-road`, with its gutters in it, because the continuous drive's lens moves everything but the road. The side street is another, `svgr-side`,
// and so are the lots, `svgr-lots`, since they are the only large pieces the lens has to cut up.
function svgrGround(root: THREE.Group, b: Batch, solid: THREE.Material, from: number) {
  const road: number[][] = [[3, -6, 15, 6, 0]], side: number[][] = [], walks: number[][] = [], K = 0.3, I = SVGR_INK, wet = 0.7, lots = new Batch();   // (`wet` is the gutters' shade)
  const ends = [[from, 3], [15, SVGR_X1]].flatMap(([p, q]) => svgrLengths(p, q)); for (const [p, q] of ends) road.push([p, -5.55, q, 5.55, 0]);
  for (const s of [-1, 1]) {
    const add = (list: number[][], x0: number, a: number, x1: number, c: number, y: number, turn = 0, shade = 1) => list.push([x0, s < 0 ? -c : a, x1, s < 0 ? -a : c, y, turn, shade]);
    // Kerbs, and the darker gutter at their foot.
    const bar = (x0: number, a: number, x1: number, c: number, y1: number, ink: number) => b.span(x0, y1 - 0.2, s * a, x1, y1, s * c, ink);
    add(side, 3.45, 6, 14.55, SVGR_SIDE, 0, 1); add(side, 3, 6, 3.45, SVGR_SIDE, 0, 1, wet); add(side, 14.55, 6, 15, SVGR_SIDE, 0, 1, wet);
    for (const [p, q] of ends) {
      add(road, p, 5.55, q, 6, 0, 0, wet); add(walks, p === 15 ? 15 + K : p, 6 + K, q === 3 ? 3 - K : q, 9, CURB_H); bar(p, 6, q, 6 + K, CURB_H + 0.005, I.kerb);
    }
    add(walks, 0, 9, 3 - K, SVGR_SIDE, CURB_H, 1); add(walks, 15 + K, 9, 18, SVGR_SIDE, CURB_H, 1);
    bar(3 - K, 6 + K, 3, SVGR_SIDE, CURB_H + 0.005, I.kerb); bar(15, 6 + K, 15 + K, SVGR_SIDE, CURB_H + 0.005, I.kerb);
    // The lots, but for the hall's.
    const lot = (x0: number, a: number, x1: number) => lots.boxTop((x0 + x1) / 2, LOT_TOP - 0.05, s * (a + SVGR_SIDE) / 2, x1 - x0, 0.1, SVGR_SIDE - a, I.lot);
    const [, , hx, hz] = SVGR_HALL; for (const [p, q] of [...svgrLengths(from, 0), ...svgrLengths(s < 0 ? 18 : hx, SVGR_X1)]) lot(p, 9, q);
    if (s > 0) lot(18, hz, hx);
  }
  const setts = svgrPaving(12, 8, 3, 46); for (const [rects, name] of [[road, "svgr-road"], [side, "svgr-side"]] as const) { const m = svgrPaved(rects, 6, setts, I.road); m.name = name; root.add(m); }
  const m = svgrPaved(walks, 5.4, svgrPaving(4, 4, 3, 34), I.flag); m.name = "svgr-walks"; const l = lots.build(solid)!; l.name = "svgr-lots"; root.add(m, l);
}

// ---- The trees ----
// A leaf's half width at t of its height, 0 at the stalk to 1 at the tip.
const svgrLeafW = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2);
const SVGR_LEAF = { thick: 0.34, fold: 0.2, trunk: 0.29 };   // m through the leaf, how far each half bends back per metre, and the trunk's share of the height
// One tree: a leaf on its stalk, `h` high in all, facing back along the road and a little towards its middle.
export function svgrTree(b: Batch, sh: SvgrShade, x: number, z: number, h: number, wide: number, turn: number) {
  const s = Math.sign(z), I = SVGR_INK, N = [-Math.cos(turn), -s * Math.sin(turn)], A = [-N[1], N[0]], T = SVGR_LEAF.thick, y0 = h * SVGR_LEAF.trunk, H = h - y0, half = H * wide / 2;
  // A point u across the leaf, y up it and d out of its middle, on either half's plane.
  const at = (u: number, y: number, d: number) => { const e = d - SVGR_LEAF.fold * Math.abs(u); return [x + A[0] * u + N[0] * e, y + CURB_H, z + A[1] * u + N[1] * e]; };
  const four = (p: number[], q: number[], r: number[], t: number[], ink: number, f: [number, number, number]) => {
    b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], ink, f); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], ink, f);
  };
  const n = 12, ts = Array.from({ length: n + 1 }, (_, i) => i / n), front: [number, number, number] = [N[0], 0, N[1]], back: [number, number, number] = [-N[0], 0, -N[1]];
  for (let i = 0; i < n; i++) {
    const [a, c] = [ts[i], ts[i + 1]], ya = y0 + a * H, yc = y0 + c * H, ua = svgrLeafW(a) * half, uc = svgrLeafW(c) * half;
    for (const k of [-1, 1]) {
      const ink = k === 1 ? I.leaf : I.leafDark, side: [number, number, number] = [A[0] * k, a < 0.4 ? -0.6 : 0.6, A[1] * k];
      four(at(0, ya, T / 2), at(k * ua, ya, T / 2), at(k * uc, yc, T / 2), at(0, yc, T / 2), ink, front);
      four(at(0, ya, -T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(0, yc, -T / 2), ink, back);
      four(at(k * ua, ya, T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(k * uc, yc, T / 2), I.rim, side);
    }
    sh.cast([at(-ua, ya - CURB_H, 0), at(ua, ya - CURB_H, 0), at(uc, yc - CURB_H, 0), at(-uc, yc - CURB_H, 0)]);
  }
  // Its veins, on both faces: a middle one that the trunk runs up into, and five pairs that leave it as branches do.
  for (const [d, f] of [[T / 2 + 0.05, front], [-T / 2 - 0.05, back]] as [number, [number, number, number]][]) {
    const w = 0.21 * h / 7;
    for (const k of [-1, 1]) four(at(0, y0, d + Math.sign(d) * 0.05), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), I.bark, f);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const a = 0.09 + i * 0.155, c = Math.min(0.95, a + 0.2 - i * 0.012), u = svgrLeafW(c) * half * 0.9, v = w * (1 - i * 0.1);
      four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), I.bark, f);
    }
  }
  b.lathe("svgrTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, CURB_H, z, 0.36 * h / 7, y0 + 0.25, I.bark, 10);
  sh.post(x, z, [[0, 0.5], [y0, 0.34]]);
  b.box(x, CURB_H + 0.01, z, 1.5, 0.06, 1.5, I.kerb); b.box(x, CURB_H + 0.03, z, 1.2, 0.06, 1.2, I.soil);
}

// ---- The furniture ----
export const SVGR_LAMP_Y = 4.7;   // the lantern's middle, m over the pavement
export function svgrLamp(b: Batch, sh: SvgrShade, x: number, z: number) {
  const I = SVGR_INK, y = CURB_H, top = SVGR_LAMP_Y;
  b.lathe("svgrLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.3, 0.96], [0.5, 1]], x, y, z, 0.24, top - 0.45, I.iron, 8);
  b.box(x, y + top - 0.85, z, 0.07, 0.07, 1.0, I.iron);
  // A four-sided lantern, wider at the top, whose glass lights after dark.
  const q = Math.SQRT1_2, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = top - 0.42;
  b.aux.set(0, 0, -2); b.lathe("svgrGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 / q * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.set(0, 0, -1);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 4);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron);
  b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4); b.ico(x, y + g0 + h + 0.44, z, 0.1, I.iron);
  sh.post(x, z, [[0, 0.4], [1.1, 0.3], [1.2, 0.16], [g0, 0.16]]); sh.post(x, z, [[g0, 0.55], [g0 + h, 0.95], [g0 + h + 0.4, 0.1]]);
}
// A turned wooden post, [radius, height] from the foot up: a foot, a waist with rings on it, and a ball.
const SVGR_TURNED: [number, number][] = [[1, 0], [1, 0.05], [0.8, 0.08], [0.86, 0.13], [0.6, 0.19], [0.36, 0.3], [0.3, 0.42], [0.38, 0.52], [0.62, 0.58], [0.62, 0.62], [0.4, 0.65], [0.3, 0.7], [0.52, 0.75], [0.66, 0.83], [0.6, 0.91], [0.36, 0.97], [0, 1]];
function svgrBaluster(b: Batch, sh: SvgrShade, x: number, z: number, h: number) {
  b.lathe("svgrTurned", SVGR_TURNED, x, CURB_H, z, h * 0.17, h, SVGR_INK.wood, 14);
  sh.post(x, z, SVGR_TURNED.map(([r, y]) => [y * h, r * h * 0.34]));
}
export function svgrBench(b: Batch, sh: SvgrShade, x: number, z: number) {
  const I = SVGR_INK, s = Math.sign(z), y = CURB_H;   // (it faces the road)
  for (const dx of [-0.8, 0.8]) { b.box(x + dx, y + 0.22, z, 0.08, 0.44, 0.5, I.iron); b.box(x + dx, y + 0.66, z + s * 0.24, 0.08, 0.5, 0.08, I.iron); }
  for (const dz of [-0.16, 0.08]) b.box(x, y + 0.47, z + dz * s, 2, 0.07, 0.2, I.woodDark);
  for (const h of [0.66, 0.86]) b.box(x, y + h, z + s * 0.2, 2, 0.14, 0.06, I.woodDark);
  sh.cast([[x - 1, 0, z - 0.25], [x + 1, 0, z - 0.25], [x + 1, 0, z + 0.25], [x - 1, 0, z + 0.25]]); sh.cast([[x - 1, 0.1, z + 0.22 * s], [x + 1, 0.1, z + 0.22 * s], [x + 1, 0.92, z + 0.22 * s], [x - 1, 0.92, z + 0.22 * s]]);
}
export function svgrLetterBox(b: Batch, sh: SvgrShade, x: number, z: number) {
  const I = SVGR_INK, y = CURB_H;
  b.cyl(x, y + 0.1, z, 0.34, 0.2, I.iron, 14); b.cyl(x, y + 0.85, z, 0.3, 1.3, I.post, 14); b.cyl(x, y + 1.54, z, 0.37, 0.09, I.post, 14); b.lathe("svgrDome", [[1, 0], [0.7, 0.6], [0, 1]], x, y + 1.58, z, 0.34, 0.14, I.post, 14);
  b.box(x - 0.27, y + 1.3, z, 0.1, 0.07, 0.32, I.iron); b.box(x - 0.27, y + 0.95, z, 0.09, 0.24, 0.24, I.chalk);
  sh.post(x, z, [[0, 0.68], [1.55, 0.66], [1.72, 0.3]]);
}
// The door that stands alone: its frame faces the traffic that comes up the road, and it opens towards it on noon sky.
function svgrDoor(root: THREE.Group, b: Batch, sh: SvgrShade, x: number, z: number) {
  const I = SVGR_INK, W = 1.35, H = 2.75, J = 0.17, D = 0.3, yaw = 0.3, open = 1.05, y = CURB_H, A = [Math.sin(yaw), Math.cos(yaw)], F = [-Math.cos(yaw), Math.sin(yaw)];
  // (A is across the opening, towards the road; F is out of its front.)
  const p = (u: number, d: number) => [x + A[0] * u + F[0] * d, z + A[1] * u + F[1] * d], ry = Math.atan2(-A[1], A[0]);
  const piece = (u: number, h: number, d: number, w: number, ph: number, pd: number, ink: number) => { const [px, pz] = p(u, d); b.box(px, y + h, pz, w, ph, pd, ink, ry); };
  for (const k of [-1, 1]) piece(k * (W / 2 + J / 2), H / 2, 0, J, H, D, I.chalk);
  piece(0, H + 0.1, 0, W + 2 * J, 0.2, D, I.chalk); piece(0, H + 0.24, 0, W + 2 * J + 0.2, 0.09, D + 0.16, I.chalk); piece(0, 0.05, 0, W + 2 * J + 0.1, 0.1, D + 0.2, I.kerb);
  const [ax, az] = p(-W / 2, 0), [bx, bz] = p(W / 2, 0), g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([ax, y + 0.1, az, bx, y + 0.1, bz, bx, y + H, bz, ax, y + 0.1, az, bx, y + H, bz, ax, y + H, az], 3));
  root.add(new THREE.Mesh(g, svskMaterial()));
  // The door itself, hung on the side away from the road, with four panels.
  const [hx, hz] = p(-W / 2, D / 2), c = Math.cos(open), s = Math.sin(open), dx = A[0] * c + F[0] * s, dz = A[1] * c + F[1] * s, nx = -dz, nz = dx, rd = Math.atan2(-dz, dx), hung = W - 0.04;
  const slab = (u: number, h: number, w: number, ph: number, pd: number, ink: number, off = 0) => b.box(hx + dx * u + nx * off, y + h, hz + dz * u + nz * off, w, ph, pd, ink, rd);
  slab(hung / 2, H / 2 + 0.05, hung, H - 0.12, 0.08, I.door);
  for (const u of [0.28, 0.72]) for (const [h, ph] of [[0.72, 0.9], [1.95, 1.1]]) slab(hung * u, h, hung * 0.32, ph, 0.12, 0x34483f);
  for (const off of [-0.09, 0.09]) slab(hung * 0.92, 1.3, 0.1, 0.1, 0.08, I.brass, off);
  const e = W / 2 + J, [ex, ez] = p(-e, 0), [fx, fz] = p(e, 0); sh.cast([[ex, 0, ez], [fx, 0, fz], [fx, H + 0.28, fz], [ex, H + 0.28, ez]]);
}

// ---- The sky ----
const SVGR_TOP = { value: new THREE.Color() }, SVGR_LOW = { value: new THREE.Color() };
export function svgrSkyDome(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uTop: SVGR_TOP, uLow: SVGR_LOW },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }",
    fragmentShader: "varying vec3 vDir; uniform vec3 uTop; uniform vec3 uLow; void main() { gl_FragColor = vec4(mix(uLow, uTop, smoothstep(0.02, 0.55, normalize(vDir).y)), 1.0);\n#include <colorspace_fragment>\n}",
  }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

// ---- The whole street, and its light ----
export const SVGR_SHADE = new THREE.MeshBasicMaterial({ color: 0x1c2430, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
// The blocks' masses that shade the streets, [x0, x1, side, height] (m): the rows of houses and the low hall, whose shadow ends where the houses' begins.
const SVGR_MASS = [[-60, 0, -1, 9], [-60, 0, 1, 9], [18, 78, -1, 9], [36, 78, 1, 9], [18, 30.8, 1, 4]];
let SVGR_LIT: ViewCtx | null = null;   // the viewer whose shared materials take the lamps' light
// The lamps light whatever is drawn in the viewer's shared materials, as they do in the scene (atmosphere.ts applyLampLight).
export function svgrMaterials(ctx: ViewCtx) { if (SVGR_LIT !== ctx) { SVGR_LIT = ctx; svgrLampLight(ctx.mats.solid); svgrLampLight(ctx.mats.facade()); } }
export function svgrStreet(ctx: ViewCtx, look: { size?: number; wide?: number; from?: number } = {}): { root: THREE.Group } {   // (`from`: the x where the street begins)
  svgrMaterials(ctx); const from = look.from ?? SVGR_X0;
  const root = new THREE.Group(), b = new Batch(), sh = new SvgrShade(), lamps: number[] = [];
  svgrGround(root, b, ctx.mats.solid, from);
  for (const p of svgrTrees) {
    if (p.x < from) continue;
    if (p.kind === "tree") svgrTree(b, sh, p.x, p.z, look.size ?? 7, look.wide ?? 0.66, 0.35);
    else if (p.kind === "lamp") { svgrLamp(b, sh, p.x, p.z); lamps.push(p.x, CURB_H + SVGR_LAMP_Y, p.z); }
    else if (p.kind === "baluster") svgrBaluster(b, sh, p.x, p.z, 2.5);
    else if (p.kind === "bench") svgrBench(b, sh, p.x, p.z);
    else if (p.kind === "letterbox") svgrLetterBox(b, sh, p.x, p.z);
    else svgrDoor(root, b, sh, p.x, p.z);
  }
  for (const [x0, x1, s, h] of SVGR_MASS) {
    const near = Math.min(9.4 * s, 19.4 * s), far = Math.max(9.4 * s, 19.4 * s);
    sh.cast([[x0, 0, near], [x0, h, near], [x1, h, near], [x1, h, far], [x1, 0, far], [x0, 0, far]]);
  }
  root.add(b.build(ctx.mats.solid, 0)!, ...sh.build(SVGR_SHADE), svgrSkyDome());
  // (Lit only while it is shown: the viewer may hold several streets, one for each set of parameters.)
  root.userData.lampLit = () => { for (let o: THREE.Object3D | null = root; o; o = o.parent) if (!o.visible) return false; return true; };
  LAMP_SITES.set(root, lamps);
  return { root };
}
const SVGR_MID = new THREE.Vector3(9, 0, 0), SVGR_STEP = 24, svgrInk = new THREE.Color();
// Sets the sky, the fog and the viewer's own sun and sky light, from day (night = 0) to night (1), each frame.
// The lamps that light the street are the 32 nearest to `x`, and none more than 110 m from it. Their map is painted again only when the nearest SVGR_STEP metres to `x` changes, so x may follow the truck every frame.
export function svgrLight(_ctx: ViewCtx, night: number, scene: THREE.Scene, x?: number): void {
  const mix = (a: number, b: number) => a + (b - a) * night, ink = (c: THREE.Color, a: number, b: number) => c.setHex(a).lerp(svgrInk.setHex(b), night), K = SVGR_SKY;
  ink(SVGR_TOP.value, K.dayTop, K.nightTop); ink(SVGR_LOW.value, K.day, K.night);
  if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(0);
  const fog = scene.fog as THREE.Fog; ink(fog.color, K.day, K.night); fog.near = mix(SVGR_FOG.day[0], SVGR_FOG.night[0]); fog.far = mix(SVGR_FOG.day[1], SVGR_FOG.night[1]);
  for (const o of scene.children) {
    if (o instanceof THREE.DirectionalLight) { o.position.set(-SVGR_CAST[0], 1, -SVGR_CAST[1]).multiplyScalar(60); ink(o.color, 0xfff1dc, 0x9db4e0); o.intensity = mix(1.3, 0.22); }
    else if (o instanceof THREE.HemisphereLight) { ink(o.color, 0xdfe4e6, 0x6f8ac8); ink(o.groundColor, 0xc0b9aa, 0x2a3048); o.intensity = mix(3.4, 0.85); }
  }
  SVGR_OTHER.uSvNight.value = night;
  SVGR_SHADE.opacity = mix(0.38, 0.12);
  SVGR_MID.x = x === undefined ? 9 : Math.round(x / SVGR_STEP) * SVGR_STEP; updateLampLights(SVGR_MID);
}

// ---- This part's own subject ----
export const SUBJECTS_SVGROUND: Record<string, Subject> = {
  svstreet: {
    about: "the surreal town's quiet street with grey boxes for its houses: size= the trees' height, wide= their leaves' width over their height, x= where the truck is, v= its speed; cam=follow low side door tree lamp corner above back",
    make(ctx, p) {
      const { root } = svgrStreet(ctx, { size: num(p, "size", 7), wide: num(p, "wide", 0.66) }), b = new Batch(), kit = new TruckKit(), truck = new Truck(kit, "box26", null);
      let tris = 0, draws = 0; root.traverse((o) => { if (o instanceof THREE.Mesh) { draws++; const g = o.geometry as THREE.BufferGeometry; tris += (g.index ?? g.attributes.position).count / 3; } });
      ctx.sys.log(`svstreet: ${tris} triangles in ${draws} draw calls`);
      if (p.bare !== "1") for (const x0 of [-60, 18]) for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
        const w = 7.5, x = x0 + (i + 0.5) * w, h = 8.4 + (i * 5 + (s > 0 ? 2 : 0)) % 3 * 0.5;
        if (s > 0 && x > 18 && x < 36) continue;
        b.box(x, h / 2, s * 14.4, w - 0.06, h, 10, i % 2 ? 0x8a8a88 : 0x9a9a98);
        for (const fy of [1.9, 5.4]) for (const u of [-1.9, 1.9]) { b.aux.set(0, 0, (i + u + fy) % 3 < 1.2 ? -2 : -1); b.box(x + u, fy + 0.4, s * 9.4, 1.2, 2, 0.05, 0x4a4e52); b.aux.set(0, 0, -1); }
      }
      if (p.bare !== "1") b.span(18.2, 0, 9.4, 35.8, 4, 26.8, 0x92928f);   // (the hall)
      const houses = b.build(ctx.mats.solid); if (houses) root.add(houses);
      root.add(truck.root);
      const X = num(p, "x", -36), V = num(p, "v", 7), view = (eye: number[], at: number[], fov = 40): View => ({ eye: eye as [number, number, number], at: at as [number, number, number], fov });
      let last = 0, X1 = X;
      truck.follow(X, 3, 0, 0, 0);
      return {
        root, focus: new THREE.Vector3(9, 3, 0), size: 20, ground: false, sky: SVGR_SKY.day,
        frame(t, shot) {
          kit.paintLiveries(); X1 = X + t * V; truck.follow(X1, 3, 0, 0, Math.max(0, t - last) * V); truck.speed = V; truck.update(Math.max(0, t - last)); last = t;
          svgrLight(ctx, num(shot.params, "night", 0), ctx.scene);
        },
        camera(cam, shot) {
          const c = shot.params.cam, W: Record<string, View> = {
            follow: view([X1 - 13.5, 13, 3], [X1 + 24, 0, 3], 50), low: view([X1 - 12, 3, 0.5], [X1 + 8, 3, 0]), side: view([-15, 2.5, 5], [-15, 3.4, -9]), back: view([60, 5, -2], [30, 2.6, 0]),
            door: view([13.5, 2.4, -2.5], [21, 1.7, -7.6], 36), tree: view([-41, 2.2, -1.5], [-30, 3.7, -7], 40), lamp: view([-29, 2.2, -2], [-20, 3, -8], 40), corner: view([-6, 5, 4], [12, 1.4, -4]), above: view([-30, 40, 30], [9, 0, 0]),
          };
          const v = W[c ?? "follow"]; if (!v) throw new Error(`view: svstreet has no view "${c}"; its views are: ${Object.keys(W).join(", ")}`);
          cam.fov = num(shot.params, "fov", v.fov!); cam.up.set(0, 1, 0); cam.position.set(...v.eye); cam.lookAt(...v.at);
          return true;
        },
      };
    },
  },
};
