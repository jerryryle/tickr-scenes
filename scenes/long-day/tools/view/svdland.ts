// The landmarks of the surreal town's downtown block (tools/view.ts): the house of three gravities, the impossible gateway,
// the mill that feeds itself and the tower that comes apart. All stand on the right side of the road (z > 0) but the
// gateway, which spans it. The road runs along x, and the truck drives towards +x.
//   make view VIEW='svdland cam=low t=4; svdland cam=follow t=4 night=1'
//
// The gateway and the mill are impossible figures, which look joined only from one place. Each is a picture drawn on an
// upright plane, and a vertex shader moves every point of it along its own line from the camera's eye (**eye scaling**). That leaves
// the picture as it is and gives each point a depth of its own, so the figure holds from wherever the camera is.
// The root of all of it has to stand at the scene's origin, since those shaders work in the world's own coordinates.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { LOT_TOP } from "../../src/grid.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svdlhBuild } from "./svdlhall.ts";
import { SVGR_SKY, svgrLight, svgrStreet } from "./svground.ts";

const SVDL_INK = { stone: 0xbdb49e, pale: 0xe2d9c2, mid: 0x968d78, dark: 0x5a5244, bronze: 0x4a4234, umber: 0x63504a, plot: 0x8f897c, water: 0x5fa4da };
const SVDL_TIME = { value: 0 };   // s
type SvdlV3 = [number, number, number];

// A material that is drawn in its own baked tones, dimmed after dark but for the light that `night` (GLSL, a vec3 factor) gives it.
// `place` (GLSL) sets vec3 wp, a vertex's place in the world, from `position` and `aAux`. `paint` (GLSL) changes diffuseColor, and `fog` (GLSL) is how far off the fog takes it to be (m).
function svdlMat(ctx: ViewCtx, key: string, o: { head?: string; place: string; varyings?: string; paint?: string; fog?: string; night: string }): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), vary = `varying vec3 vWp;\n${o.varyings ?? ""}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = SVDL_TIME; sh.uniforms.uDark = ctx.night;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nuniform float uTime;\n${vary}\n${o.head ?? ""}`)
      .replace("#include <project_vertex>", `vec3 wp; ${o.place}\nvWp = wp; vec4 mvPosition = viewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mvPosition;${o.fog ? ` mvPosition.z = -${o.fog};` : ""}`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uDark;\n${vary}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 lit = ${o.night};\n${o.paint ?? ""}\ndiffuseColor.rgb *= mix(vec3(1.0), lit, uDark);`);
  };
  m.customProgramCacheKey = () => "svdl-" + key;
  return m;
}
const svdlTone = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();

// ---- The impossible triangle ----
// Three beams that meet at right angles, each lying over the next. Its three faces are alike, and each runs along the outer half of one beam
// and then along the inner half of the next. They are given in a frame where the triangle has equal sides, its middle is at 0 and its outer edges are 1 away, and
// the beams are `w` wide in all. The first beam lies on the side towards +v.
function svdlTriangle(w: number): [number, number][][] {
  const N = [Math.PI / 2, -Math.PI / 6, -Math.PI * 5 / 6].map((a) => [Math.cos(a), Math.sin(a)]);
  // Where side i's line and side k's cross: line 2 is a beam's outer edge, 1 its middle and 0 its inner edge.
  const cross = (i: number, a: number, k: number, c: number): [number, number] => {
    const [p, q] = [N[(i + 3) % 3], N[(k + 3) % 3]], [d, e] = [1 - (2 - a) * w / 2, 1 - (2 - c) * w / 2], det = p[0] * q[1] - p[1] * q[0];
    return [(d * q[1] - p[1] * e) / det, (p[0] * e - d * q[0]) / det];
  };
  return [0, 1, 2].map((k) => [cross(k - 1, 2, k, 1), cross(k - 1, 1, k, 2), cross(k, 2, k + 1, 1), cross(k + 1, 1, k + 2, 0), cross(k + 1, 0, k + 2, 0), cross(k, 1, k + 1, 0)]);
}

// ---- The impossible gateway ----
// Its picture is a gate of two posts, and the lintel between them is the top beam of an impossible triangle that hangs point down in the opening.
// The triangle's other two beams are really far down the road and more than 17 m up, where the opening's air is clear of them. As the eye
// comes near they fold up into the lintel, and a plain gate is left. The right post stands on the near side of the crossing and the left one on its far side, yet the
// lintel meets both squarely.
const SVDL_GATE = { x: -2, far: 17, hold: 28, in: 7.05, wide: 2.9, y: 17.1, high: 2.6, tip: 12.4, fold: [29, 41] };   // m: the picture's plane, the left post's own x, how near the eye comes before that post stops moving; the lintel's foot and height; how far the triangle hangs under it, and the eye's distances over which it folds
function svdlGate(ctx: ViewCtx): THREE.Mesh {
  const G = SVDL_GATE, b = new Batch(), I = SVDL_INK, z0 = G.in, zm = G.in + G.wide / 2, z1 = G.in + G.wide, up = G.y + 0.4, R = -1.5;
  // A flat piece from its corners [relief towards the eye, y, z]. Its aux tells the shader the relief and which part it is of: 0 the right post, 1 the left one, 2 the triangle.
  const face = (P: SvdlV3[], ink: number, part = 0) => b.poly(P.map(([, y, z]) => [G.x, y, z]), P.map(([r]) => [r, part]), ink, 1);
  face([[0, 0, -z1], [R, 0, -zm], [R, up, -zm], [0, up, -z1]], I.pale, 1); face([[R, 0, -zm], [0, 0, -z0], [0, up, -z0], [R, up, -zm]], I.dark, 1);
  face([[0, 0, z0], [R, 0, zm], [R, up, zm], [0, up, z0]], I.mid); face([[R, 0, zm], [0, 0, z1], [0, up, z1], [R, up, zm]], I.dark);
  // (The triangle's sides of equal length are pulled to the gate's breadth and to its own height.)
  const w = 0.62, cut = Math.sqrt(3) - w / 2 / Math.sqrt(3), top = G.y + G.high, tall = (G.high + G.tip) / (3 - w * 0.75), wide = (z1 + 0.35) / cut;
  svdlTriangle(w).forEach((P, k) => {
    const Q = P.map(([u, v]): SvdlV3 => [0, top - (1 - v) * tall, u * wide]);
    for (const t of THREE.ShapeUtils.triangulateShape(Q.map((q) => new THREE.Vector2(q[2], q[1])), [])) face(t.map((i) => Q[i]), [I.mid, I.dark, I.pale][k], 2);
  });
  const m = new THREE.Mesh(b.build(ctx.mats.solid)!.geometry, svdlMat(ctx, "gate", {
    head: "attribute vec3 aAux;",
    place: `vec3 E = vec3(min(cameraPosition.x, ${(G.x - G.hold).toFixed(2)}), cameraPosition.yz), P = position; float d = ${G.x.toFixed(2)} - E.x, at = ${G.x.toFixed(2)} + aAux.x;
      if (aAux.y > 0.5) at = ${G.far.toFixed(2)} + aAux.x * 1.5;
      if (aAux.y > 1.5) {
        // (What hangs below the lintel's foot folds up towards it, and lies as far off as brings it over ${G.y} m.)
        float room = (${G.y.toFixed(2)} - E.y - 1.0) / ${G.tip.toFixed(2)}, k = min(clamp(room, 0.0, 1.0), smoothstep(${G.fold[0].toFixed(1)}, ${G.fold[1].toFixed(1)}, d));
        if (P.y < ${G.y.toFixed(2)}) P.y = ${G.y.toFixed(2)} + (P.y - ${G.y.toFixed(2)}) * k;
        at = E.x + d * max(1.0 - 1.55 / d, (${(G.y + 0.1).toFixed(2)} - E.y) / (P.y - E.y));
      }
      wp = E + (P - E) * (at - E.x) / d; if (position.y < 0.01) wp.y = 0.0;`,
    fog: "length(P - cameraPosition)",
    night: "mix(vec3(1.15, 0.9, 0.58), vec3(0.62, 0.56, 0.5), smoothstep(0.0, 20.0, vWp.y))",
  }));
  m.frustumCulled = false;
  return m;
}
// The same triangle laid flat as pale stone in the crossing, just left of the truck's lane, and long enough to look upright and equal-sided to the camera above the truck.
function svdlInlay(b: Batch) {
  const I = SVDL_INK;
  svdlTriangle(0.62).forEach((P, k) => {
    const Q = P.map(([u, v]): SvdlV3 => [8.2 - v * 3.6, 0.022, u * 2.5 - 1.6]);
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(([u, v]) => new THREE.Vector2(u, v)), [])) b.tri(...Q[t[0]], ...Q[t[1]], ...Q[t[2]], [I.pale, 0xa39a84, I.dark][k]);
  });
}

// ---- The mill that feeds itself ----
// It is modelled in its own frame, x to the viewer's right, y up and -z away, and drawn as a picture in which a metre away counts as K up.
// Its channel is level in the model but for a small drop at each corner, and runs away from the viewer in four legs. In the picture its end stands
// right above its start, and there its water falls onto the wheel. The picture's plane turns about the pool's middle to face the eye.
const SVDL_MILL = { x: 32.5, z: 16.2, K: 0.44, deep: 0.26, back: -6, pool: 6.5, u: -1.1 };
function svdlMill(ctx: ViewCtx): THREE.Mesh {
  const b = new Batch(), I = SVDL_INK, L = 8.2, D = Math.SQRT1_2, K = SVDL_MILL.K, wide = 1.25, base = 2.5, drop = 0.42, W = 0.62, T = 0.55, POOL = -1.6;
  // (Tones by the way a face looks: the top is light, the side to the left is in the sun and the side to the right in shade.)
  const poly = (P: SvdlV3[], ink: number, k: number, uv: number[][] | null = null, tag = 0) => b.poly(P, uv, k === 1 ? ink : svdlTone(ink, k), tag);
  // An upright block on a base of four corners [x, z], drawn without its foot and its far sides.
  const block = (c: [number, number], a: number, w: number, y0: number, y1: number, ink: number) => {
    const at = (p: number, q: number, y: number): SvdlV3 => [c[0] + (p - q) * D, y, c[1] - (p + q) * D];   // (p along the legs that go right, q along those that go left)
    poly([at(-a, w, y0), at(-a, -w, y0), at(-a, -w, y1), at(-a, w, y1)], ink, 0.86); poly([at(-a, -w, y0), at(a, -w, y0), at(a, -w, y1), at(-a, -w, y1)], ink, 0.52);
    poly([at(-a, -w, y1), at(a, -w, y1), at(a, w, y1), at(-a, w, y1)], ink, 1.04);
  };
  const way = [[D, -D], [-D, -D]] as const; let x = 0, z = 0, y = base, along = 0; const corner: [number, number, number][] = [[0, 0, base]];
  for (let i = 0; i < 4; i++) {
    const right = i % 2 === 0, len = i === 3 ? L + 4.1 : L, d = way[i % 2], c: [number, number] = [x + d[0] * len / 2, z + d[1] * len / 2], hl = len / 2 + wide;
    const A = right ? hl : wide, B = right ? wide : hl, w = 0.24;
    // The trough: its bed, its two long walls and the end behind its start.
    const wall = (dp: number, dq: number, a: number, q: number) => block([c[0] + (dp - dq) * D, c[1] - (dp + dq) * D], a, q, y - T, y + W, I.stone);
    const far = right ? () => wall(0, wide - w / 2, hl, w / 2) : () => wall(wide - w / 2, 0, w / 2, hl), near = right ? () => wall(0, -(wide - w / 2), hl, w / 2) : () => wall(-(wide - w / 2), 0, w / 2, hl);
    far();
    const at = (p: number, q: number, h: number): SvdlV3 => [c[0] + (p - q) * D, h, c[1] - (p + q) * D], iw = wide - w;
    const water: SvdlV3[] = right ? [at(-A, -iw, y + 0.4), at(A - w, -iw, y + 0.4), at(A - w, iw, y + 0.4), at(-A, iw, y + 0.4)] : [at(iw, -B, y + 0.4), at(iw, B, y + 0.4), at(-iw, B, y + 0.4), at(-iw, -B, y + 0.4)];
    poly(water, I.water, 1, [[along, -1], [along + 2 * hl, -1], [along + 2 * hl, 1], [along, 1]], 2);
    near(); along += len; x += d[0] * len; z += d[1] * len;
    if (i < 3) {
      // The lip at the corner, where the water drops to the next leg.
      y -= drop; corner.push([x, z, y]);
    }
  }
  const end: [number, number, number] = [x, z, y];
  // Three slim posts at each corner stand on the corner under it in the picture, or in the pool. (Up in the picture is y - K z.)
  const up = (c: readonly number[]) => c[2] - K * c[1], over: [number, number, number] = [0, corner[3][1] - L * D, corner[3][2]];
  const post = (from: readonly number[] | null, to: readonly number[]) => {
    const p = from ?? [to[0], to[1], 0], foot = from ? from[2] + W : POOL + K * to[1], top = up(to) - T + K * p[1];
    for (const [dx, dz] of [[-1.35, 0], [1.35, 0], [0, 1.35]]) { block([p[0] + dx, p[1] + dz], 0.3, 0.3, foot, top + 0.02, I.pale); if (from) block([p[0] + dx, p[1] + dz], 0.42, 0.42, foot, foot + 0.35, I.pale); }
  };
  post(null, corner[0]); post(null, corner[1]); post(corner[0], corner[2]); post(corner[1], corner[3]); post(corner[2], over);
  // The water falls from the end of the last leg. (The sheet stands in front of the whole mill.)
  const wx = -3.2, wy = base + 2.1, wr = 2.9, fx = end[0] - 0.35, ft = up(end) + 0.35, front = 2.6, py = (w: number) => w + K * front;
  for (const [y0, y1, w0, w1] of [[wy + 1.6, ft - 0.5, 1.0, 0.85], [ft - 0.5, ft + 0.12, 0.85, 1.0]]) poly([[fx - w0, py(y0), front], [fx + w0, py(y0), front], [fx + w1, py(y1), front], [fx - w1, py(y1), front]], 0xffffff, 1, [[-1, y0], [1, y0], [1, y1], [-1, y1]], 3);
  // The wheel: two rims, spokes and paddles, turned by the shader about its axle (tag 4 and up, the axle at aux x and y).
  const axle: SvdlV3 = [wx, wy + K * 1.6, 1.6], spun = (P: SvdlV3[], ink: number) => b.poly(P, P.map(() => [axle[0], axle[1]]), ink, 4);
  const ring = (r0: number, r1: number, zz: number, ink: number) => { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = (i + 1) / 24 * Math.PI * 2, P = (r: number, g: number): SvdlV3 => [axle[0] + Math.cos(g) * r, axle[1] + Math.sin(g) * r, zz]; spun([P(r0, a), P(r1, a), P(r1, c), P(r0, c)], ink); } };
  ring(wr - 0.62, wr, 0.9, 0x3a2f28); ring(wr - 0.5, wr, 2.0, 0x6b5138); ring(0, 0.5, 2.1, I.bronze);
  for (let i = 0; i < 12; i++) {
    const g = i / 12 * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), at = (r: number, off: number, zz: number): SvdlV3 => [axle[0] + c * r - s * off, axle[1] + s * r + c * off, zz];
    if (i % 2 === 0) spun([at(0.3, -0.14, 2.05), at(wr - 0.4, -0.14, 2.05), at(wr - 0.4, 0.14, 2.05), at(0.3, 0.14, 2.05)], 0x6b5138);
    spun([at(wr - 0.8, -0.13, 2.12), at(wr + 0.32, -0.13, 2.12), at(wr + 0.32, 0.13, 2.12), at(wr - 0.8, 0.13, 2.12)], 0x8a6a48); spun([at(wr - 0.8, 0, 0.8), at(wr + 0.32, 0, 0.8), at(wr + 0.32, 0, 2.1), at(wr - 0.8, 0, 2.1)], 0x4c3a2b);
  }
  // Its axle's pier, and the white water where the fall strikes.
  block([wx, 2.4], 0.3, 0.3, POOL + K * 2.4, axle[1] + 0.3, I.stone);
  for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.35 + (i % 3) * 0.16; poly(Array.from({ length: 7 }, (_, k): SvdlV3 => [fx + Math.cos(a) * 0.8 + Math.cos(k / 7 * 6.283) * r, py(wy + 1.75) + Math.sin(a) * 0.3 + Math.sin(k / 7 * 6.283) * r, front + 0.1]), 0xffffff, 1, Array.from({ length: 7 }, () => [i, 0]), 5); }
  const M = SVDL_MILL, q = Math.hypot(1, K).toFixed(4), m = new THREE.Mesh(b.build(ctx.mats.solid)!.geometry, svdlMat(ctx, "mill", {
    head: "attribute vec3 aAux;", varyings: "varying vec3 vTag;",
    place: `vTag = aAux; vec3 p = position;
      if (aAux.z > 3.5 && aAux.z < 4.5) { float g = uTime * 0.9, c = cos(g), s = sin(g); vec2 d = p.xy - aAux.xy; p.xy = aAux.xy + vec2(c * d.x - s * d.y, s * d.x + c * d.y); }
      if (aAux.z > 4.5) p.y += 0.22 * sin(uTime * 7.0 + aAux.x * 2.1);
      vec3 C = vec3(${M.x.toFixed(2)}, 0.0, ${M.z.toFixed(2)}); vec2 f = cameraPosition.xz - C.xz; float far = length(f); f /= far;
      wp = C + vec3(f.y, 0.0, -f.x) * (p.x + ${M.u.toFixed(2)}) + vec3(0.0, p.y - ${K.toFixed(3)} * p.z, 0.0);
      float away = (-p.z - p.y * ${K.toFixed(3)}) / ${q} + ${M.back.toFixed(2)};
      wp = cameraPosition + (wp - cameraPosition) * (1.0 + away * ${M.deep.toFixed(3)} / max(far, 6.0));`,
    paint: `if (vTag.z > 1.5 && vTag.z < 2.5) { float s = vTag.x - uTime * 3.2, w = smoothstep(0.62, 0.95, sin(s * 1.5 + 0.9 * vTag.y * vTag.y) * 0.5 + 0.5); diffuseColor.rgb = mix(vec3(0.115, 0.37, 0.70), vec3(0.86, 0.94, 1.0), w * 0.8); lit = vec3(0.8, 0.85, 0.95); }
      if (vTag.z > 2.5 && vTag.z < 3.5) { float s = vTag.y + uTime * 7.0, w = 0.5 + 0.5 * sin(s * 1.6 + 1.3 * sin(vTag.x * 7.0)); diffuseColor.rgb = mix(vec3(0.40, 0.66, 0.92), vec3(1.0), smoothstep(0.2, 0.6, w)); lit = vec3(0.92, 0.95, 1.0); }
      if (vTag.z > 4.5) lit = vec3(0.92, 0.95, 1.0);`,
    night: "mix(vec3(1.05, 0.82, 0.52), vec3(0.62, 0.54, 0.46), smoothstep(0.0, 14.0, vWp.y))",
  }));
  m.frustumCulled = false;
  return m;
}
// The mill's plot: the round pool that it stands in, and the sober mill house behind.
function svdlMillPlot(b: Batch) {
  const M = SVDL_MILL, I = SVDL_INK, y = LOT_TOP, r = M.pool, n = 28;
  b.cyl(M.x, y + 0.2, M.z, r + 0.5, 0.4, I.mid, n);
  const ring = (r0: number, r1: number, h0: number, h1: number, ink: number, face: (c: number, s: number) => SvdlV3) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2, P = (g: number, q: number, h: number): SvdlV3 => [M.x + Math.cos(g) * q, y + h, M.z + Math.sin(g) * q], g = (a + c) / 2, f = face(Math.cos(g), Math.sin(g)); b.tri(...P(a, r0, h0), ...P(c, r0, h0), ...P(c, r1, h1), ink, f); b.tri(...P(a, r0, h0), ...P(c, r1, h1), ...P(a, r1, h1), ink, f); } };
  ring(r + 0.1, r + 0.1, 0.4, 1.0, I.stone, (c, s) => [c, 0, s]); ring(r - 0.35, r + 0.1, 1.0, 1.0, I.pale, () => [0, 1, 0]); ring(r - 0.35, r - 0.35, 0.4, 1.0, I.mid, (c, s) => [-c, 0, -s]); ring(0, r - 0.35, 0.62, 0.62, 0x4a86b8, () => [0, 1, 0]);
  const x0 = 20, x1 = 45, z0 = 23.4, z1 = 27, h = 8.4;
  b.span(x0, y, z0, x1, h, z1, I.umber); b.span(x0 - 0.2, h, z0 - 0.25, x1 + 0.2, h + 0.4, z1 + 0.2, I.stone); b.span(x0, y, z0 - 0.12, x1, 1, z0, I.dark);
  for (let i = 0; i < 9; i++) for (const v of [2.6, 6]) { const x = x0 + 1.6 + i * 2.72; b.box(x, v, z0 - 0.04, 1.5, 2.2, 0.1, I.stone); b.aux.set(0, 0, -2); b.box(x, v, z0 - 0.08, 1.1, 1.8, 0.1, 0x3b4043); b.aux.set(0, 0, -1); }
}

// ---- The tower that comes apart ----
// Its base is an ordinary stone storey. The storeys over it are cubes of 3.4 m, which fit into plain walls with windows. A wave from the top down
// parts them, and each becomes a ball or a tilted block and hangs in its place while the tower swells a little. Then they close again.
const SVDL_TOWER = { x: 64, z: 15.6, cell: 3.4, foot: 4.4, loop: 9 };
function svdlTower(ctx: ViewCtx): THREE.InstancedMesh {
  const T = SVDL_TOWER, cells: number[][] = [];
  for (let k = 0; k < 4; k++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j || k === 3) cells.push([i, k, j]);
  for (const [i, j] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) cells.push([i, 4, j]);
  cells.push([0, 5, 0]);
  const box = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5).toNonIndexed(), geo = new THREE.InstancedBufferGeometry();
  for (const a of ["position", "normal", "uv"]) geo.setAttribute(a, box.getAttribute(a));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(box.getAttribute("position").count * 3).fill(1), 3));
  const own = new Float32Array(cells.length * 4), noise = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // (Every third cell stays a block, and the topmost is a ball.)
  const block = new Float32Array(cells.length);
  cells.forEach((c, i) => { own.set([...c, noise(i)], i * 4); block[i] = i % 3 === 1 && i < cells.length - 1 ? 1 : 0; });
  geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(own, 4)); geo.setAttribute("aBlock", new THREE.InstancedBufferAttribute(block, 1));
  const s = T.cell.toFixed(3), mat = svdlMat(ctx, "tower", {
    head: "attribute vec4 aCell; attribute float aBlock; vec3 svdlTurn(vec3 v, float a, float b) { v.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * v.xz; v.xy = mat2(cos(b), -sin(b), sin(b), cos(b)) * v.xy; return v; }",
    varyings: "varying vec3 vN; varying vec4 vHow; varying vec2 vAt;",
    // (o is how far apart a cell is, from 0 to 1. Its turn in the wave comes later the lower it stands.)
    place: `float late = (5.0 - aCell.y) * 0.2 + aCell.w * 0.35, cyc = mod(uTime + 1.5, ${T.loop.toFixed(1)}), o = smoothstep(late, 1.3 + late, cyc) * (1.0 - smoothstep(5.2 + late, 7.0 + late, cyc));
      float k = o * (1.0 - aBlock); vec3 q = position, n = normalize(q);
      q = mix(q * (1.0 - 0.36 * o), n * 0.43, k); vec3 nn = normalize(mix(normal, n, k)), own = normal;
      float a = o * aBlock * (0.7 + 0.5 * sin(uTime * 0.6 + aCell.w * 9.0)); q = svdlTurn(q, a, a * 0.6); nn = svdlTurn(nn, a, a * 0.6);
      vec3 c = vec3(aCell.x, aCell.y + 0.5, aCell.z) * ${s}; c.xz *= 1.0 + 0.3 * o; c.y = c.y * (1.0 + 0.06 * o) + o * (0.7 + 0.3 * sin(uTime * 1.3 + aCell.w * 20.0));
      wp = vec3(${T.x.toFixed(2)}, ${T.foot.toFixed(2)}, ${T.z.toFixed(2)}) + c + q * ${s};
      vN = nn; vAt = uv; vHow = vec4(o, k, max(dot(own.xz, -aCell.xz), abs(own.y) - 0.5) * o, aCell.w);`,
    // A block's sides that were hidden in the walls are plain blue sky. A ball is stone all over.
    paint: `vec3 N = normalize(vN); float sun = max(0.0, dot(N, normalize(vec3(-1.3, 1.0, 0.27))));
      float shade = 0.56 + 0.12 * N.y + 0.5 * sun; vec2 g = abs(vAt - 0.5), h = abs(g - vec2(0.24, 0.0));
      float side = step(abs(N.y), 0.7) * step(vHow.z, 0.01), whole = 1.0 - smoothstep(0.1, 0.5, vHow.y), pane = step(h.x, 0.12) * step(h.y, 0.30) * side * whole, frame = step(h.x, 0.165) * step(h.y, 0.36) * side * whole;
      float course = step(0.47, max(g.x, g.y)) * (1.0 - vHow.x);
      vec3 stone = mix(vec3(0.56, 0.50, 0.385), vec3(0.75, 0.69, 0.55), frame) * shade * (1.0 - 0.1 * course), glass = vec3(0.028, 0.045, 0.065);
      float lampOn = step(0.4, fract(vHow.w * 13.7 + step(vAt.x, 0.5) * 0.37)); lit = mix(vec3(1.0, 0.78, 0.5), vec3(0.6, 0.56, 0.52), smoothstep(4.0, 20.0, vWp.y));
      vec3 base = mix(stone, glass, pane); if (pane > 0.5) { lit = vec3(1.0); base = mix(base, vec3(1.0, 0.72, 0.34), uDark * lampOn); }
      float inside = step(0.05, vHow.z) * (1.0 - smoothstep(0.0, 0.2, vHow.y));
      diffuseColor.rgb = mix(base, vec3(0.16, 0.42, 0.78) * (0.8 + 0.3 * shade), inside); lit = mix(lit, vec3(0.95), inside);`,
    night: "vec3(0.5)",
  });
  const m = new THREE.InstancedMesh(geo, mat, cells.length); m.frustumCulled = false;
  return m;
}
function svdlTowerPlot(b: Batch) {
  const T = SVDL_TOWER, I = SVDL_INK, h = T.cell * 1.5, y = LOT_TOP, f = T.foot;
  b.span(T.x - h, y, T.z - h, T.x + h, f - 0.02, T.z + h, I.stone); b.span(T.x - h - 0.3, y, T.z - h - 0.3, T.x + h + 0.3, 0.7, T.z + h + 0.3, I.mid); b.span(T.x - h - 0.3, f - 0.5, T.z - h - 0.3, T.x + h + 0.3, f - 0.02, T.z + h + 0.3, I.pale);
  for (const k of [-1, 0, 1]) for (const [dx, dz] of [[0, -1], [-1, 0]]) {
    const wide = k ? 1.9 : 2.2, tall = k ? 2.4 : 3, px = T.x + dx * h + (dx ? 0 : k * 3.3), pz = T.z + dz * h + (dz ? 0 : k * 3.3), g = dx ? 0.12 : wide, d = dx ? wide : 0.12;
    b.box(px, 0.7 + tall / 2, pz, dx ? 0.1 : wide + 0.5, tall + 0.4, dx ? wide + 0.5 : 0.1, I.pale); b.aux.set(0, 0, k ? -2 : -1); b.box(px + dx * 0.05, 0.7 + tall / 2, pz + dz * 0.05, g, tall, d, k ? 0x3b4043 : 0x26362f); b.aux.set(0, 0, -1);
  }
}

// ---- All four ----
const SVDL_HALL = { x: -13.2, z: 13.4, turn: 0.44 };   // the hall's open front: its middle, and how far it turns to the oncoming truck (radians)
export function svdlLandmarks(ctx: ViewCtx): { root: THREE.Group; frame(t: number): void } {
  const root = new THREE.Group(), hall = svdlhBuild(ctx), still = new Batch();
  hall.root.position.set(SVDL_HALL.x, LOT_TOP, SVDL_HALL.z); hall.root.rotation.y = Math.PI + SVDL_HALL.turn;
  svdlInlay(still); svdlMillPlot(still); svdlTowerPlot(still);
  root.add(hall.root, still.build(ctx.mats.solid)!, svdlGate(ctx), svdlMill(ctx), svdlTower(ctx));
  return { root, frame(t) { SVDL_TIME.value = t; hall.frame(t); } };
}

// ---- This part's own subject ----
export const SUBJECTS_SVDLAND: Record<string, Subject> = {
  svdland: {
    about: "the four landmarks of the surreal town's downtown on a plain street: from= the truck's rear axle at the start (m), v= its speed (m/s); cam=follow (13 m up), low, or eye (at x= y= z=, looking at ax= ay= az=)",
    make(ctx, p): Built {
      const root = new THREE.Group(), street = svgrStreet(ctx), marks = svdlLandmarks(ctx), b = new Batch(), kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
      b.span(18, -0.1, 9, 36, LOT_TOP, 27, SVDL_INK.plot);   // (the plot that the street leaves open)
      // Grey boxes for the neighbours.
      const box = (x0: number, x1: number, s: number, h: number) => { b.span(x0, 0, s * 9.4, x1, h, s * 20, h > 10 ? 0x8a8a88 : 0x9a9a98); for (let x = x0 + 1.6; x < x1 - 1; x += 2.6) for (let y = 1.8; y < h - 1; y += 3) b.box(x, y + 0.4, s * 9.4, 1.2, 1.9, 0.06, 0x4a4e52); };
      for (let i = 0; i < 6; i++) { box(-144 + i * 20, -124.2 + i * 20, 1, 9 + i * 7 % 4); box(-144 + i * 20 + 20, -124.2 + i * 20 + 20, -1, 10 + i * 5 % 4); }
      box(-24 - 0.1, -24, 1, 1); for (let i = 0; i < 3; i++) box(18 + i * 20, 37.8 + i * 20, -1, 9 + i * 5 % 4);
      box(79, 98, 1, 10); box(78.4, 98, -1, 11);
      under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!);
      root.add(street.root, marks.root, b.build(ctx.mats.solid)!, truck.root);
      let tris = 0, draws = 0; marks.root.traverse((o) => { if (o instanceof THREE.Mesh) { draws++; const g = o.geometry as THREE.BufferGeometry; tris += (g.index ?? g.attributes.position).count / 3 * (o instanceof THREE.InstancedMesh ? o.count : 1); } });
      ctx.sys.log(`svdland: ${tris} triangles in ${draws} draw calls`);
      const from = num(p, "from", -52), v = num(p, "v", 9); let x = from;
      return {
        root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
        frame(t, shot) {
          const night = num(shot.params, "night", 0);
          x = from + v * t; kit.paintLiveries(); truck.setPose(x, 3, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
          marks.frame(t); svgrLight(ctx, night, ctx.scene);
        },
        camera(cam, shot) {
          const q = shot.params; cam.up.set(0, 1, 0);
          const set = (e: SvdlV3, a: SvdlV3, fov: number) => { cam.position.set(...e); cam.lookAt(...a); if (q.fov === undefined) cam.fov = fov; return true; };
          if (q.cam === "low") return set([x - 14, 3, 1.8], [x + 20, 4.4, 0.4], 48);
          if (q.cam === "eye") return set([num(q, "x", 0), num(q, "y", 6), num(q, "z", -6)], [num(q, "ax", 32), num(q, "ay", 6), num(q, "az", 16)], 45);
          return set([x + E.rear - 11, 13, 3], [x + 24, 0, 1.5], 50);
        },
      };
    },
  },
};
