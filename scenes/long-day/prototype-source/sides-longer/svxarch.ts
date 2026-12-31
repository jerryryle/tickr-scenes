// The arch that is longer inside than outside (tools/view.ts): a house one room deep stands across a road on a green, with a carriage arch through it. A truck that drives in at the
// front goes away down a colonnaded hall 130 m long, while the camera goes round the end of the house, 6 m thick, to the back, where the truck is still far off and drives out at last.
//   make view VIDEO=1 VIEW='svxarch secs=16'
//
// The hall is a mesh of its own at its true size and place. Seen from the front it begins at the front wall and runs on through everything behind the house; seen from the back it ends at the
// back wall. Only what a straight line from the eye reaches through the arch's opening is drawn, worked out pixel by pixel (SVXA_CUT), and the truck is cut the same way while it is in there.
// The hall and the truck are drawn first. A lid that has depth and no colour then shuts the opening, so that whatever stands behind the house stays hidden and whatever stands before it does not.
// So no stencil is needed, and nothing is drawn twice.
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import type { SvxFace } from "./svxkit.ts";
import { shade } from "../../src/colour.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { num } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, SvgrShade, svgrBench, svgrLamp, svgrLight, svgrMaterials, svgrSkyDome, svgrTree } from "./svground.ts";
import { svpeMan, svpeWoman } from "./svpeople.ts";
import { SVX_BACK, SVX_LIST, svxClamp, svxCount, svxEase, svxFolk, svxGround, svxMix, svxRow, svxTris, svxTruck, svxWay } from "./svxkit.ts";

const SVXA_DEEP = 6, SVXA_WIDE = 6.5, SVXA_LONG = 130;   // m: the house from front to back, half its length along the front, and the hall's length
const SVXA_HALF = 3, SVXA_SPRING = 3.5;                  // m: half the arch's width, and the height from which it curves
const SVXA_BAY = 5, SVXA_WHITE = 0xe0d9c8, SVXA_GLASS = 0x39434a, SVXA_IRON = 0x2b3034;

// ---- What is seen through the opening ----
// The wall it is seen through: its x, and the way in (1 from the front, -1 from the back), and how far the hall is moved along x for it.
const SVXA_VIEW = { uSvxaWall: { value: 0 }, uSvxaIn: { value: 1 }, uSvxaMove: { value: 0 } };
const SVXA_CUT = `
uniform float uSvxaWall; uniform float uSvxaIn; uniform float uSvxaMove; varying vec3 vSvxa;
bool svxaBeyond() { return (vSvxa.x - uSvxaWall) * uSvxaIn > 0.0; }
bool svxaSeen() {
  float d = (uSvxaWall - cameraPosition.x) * uSvxaIn; if (d <= 0.0) return false;
  vec3 p = cameraPosition + (vSvxa - cameraPosition) * (uSvxaWall - cameraPosition.x) / (vSvxa.x - cameraPosition.x); vec2 q = vec2(p.z, max(p.y - ${SVXA_SPRING.toFixed(2)}, 0.0));
  return p.y > -0.01 && dot(q, q) < ${(SVXA_HALF * SVXA_HALF).toFixed(3)};
}
// The light of the lamps that hang along the hall's middle, one to every two bays, at a place in it.
vec3 svxaLamps(vec3 p, vec3 n) {
  float s = p.x + uSvxaMove, gap = ${(SVXA_BAY * 2).toFixed(1)}, at = (floor(s / gap) + 0.5) * gap; vec3 sum = vec3(0.0);
  for (int i = -1; i <= 1; i++) { vec3 to = vec3(at + float(i) * gap - s, 6.3 - p.y, -p.z); float r = dot(to, to); sum += vec3(1.0, 0.80, 0.52) * (0.35 + 0.65 * max(dot(n, to) / sqrt(r), 0.0)) * 26.0 / (14.0 + r); }
  return sum;
}`;
// A material of the truck's, cut to the opening where it is in the hall and lit by the hall's lamps there.
function svxaCutMaterial(m: THREE.Material) {
  if (m.userData.svxa) return; m.userData.svxa = true; const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m), lit = m instanceof THREE.MeshLambertMaterial;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, SVXA_VIEW); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSvxa;").replace("#include <project_vertex>", "#include <project_vertex>\nvSvxa = (inverse(viewMatrix) * mvPosition).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${SVXA_CUT}`).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (svxaBeyond() && !svxaSeen()) discard;")
      .replace("#include <opaque_fragment>", `${lit ? "if (svxaBeyond()) outgoingLight = diffuseColor.rgb * (vec3(0.17, 0.16, 0.16) + 0.62 * svxaLamps(vSvxa, normalize(transpose(mat3(viewMatrix)) * normal)));\n" : ""}#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key() + "|svxa"; m.needsUpdate = true;
}
// The hall: a carriageway between two rows of columns under a round vault, an aisle and a second row on each side, and an end wall at each end with the arch in it.
function svxaHall(ctx: ViewCtx): THREE.Mesh {
  const b = new Batch(), L = SVXA_LONG, stone = 0xd9cfb8, H = SVXA_HALF, S = SVXA_SPRING, C = 4, O = 9.5, W = 12.5, imp = 6, n = L / SVXA_BAY, flat = (x0: number, x1: number, z0: number, z1: number, y: number, c: number, up = 1) => b.tri(x0, y, z0, x1, y, z0, x1, y, z1, c, [0, up, 0]) ?? b.tri(x0, y, z0, x1, y, z1, x0, y, z1, c, [0, up, 0]);
  for (let i = 0; i < n * 2; i++) { const x = i * SVXA_BAY / 2, x1 = x + SVXA_BAY / 2; flat(x, x1, -H, H, 0, i % 2 ? 0x77736c : 0x6b6862); }
  for (const k of [-1, 1]) {
    b.span(0, -0.2, Math.min(k * H, k * W), L, 0.15, Math.max(k * H, k * W), 0xb7ad97); for (let i = 0; i < n; i++) b.span(i * SVXA_BAY + 0.1, 0.1, Math.min(k * (H + 0.3), k * W), (i + 1) * SVXA_BAY - 0.1, 0.17, Math.max(k * (H + 0.3), k * W), i % 2 ? 0xc9bfa9 : 0xa89d86);
    b.span(0, 0, Math.min(k * W, k * (W + 0.3)), L, 8, Math.max(k * W, k * (W + 0.3)), 0xb9a88c); b.span(0, imp, Math.min(k * (C - 0.4), k * (C + 0.4)), L, imp + 0.9, Math.max(k * (C - 0.4), k * (C + 0.4)), 0xe6dcc6); b.span(0, imp, Math.min(k * (O - 0.4), k * (O + 0.4)), L, imp + 0.9, Math.max(k * (O - 0.4), k * (O + 0.4)), 0xd2c7ae);
    b.span(0, imp + 0.9, Math.min(k * C, k * W), L, imp + 1.1, Math.max(k * C, k * W), 0xc4b89e);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * SVXA_BAY; for (const z of [C, O]) { b.box(x, 0.4, k * z, 0.95, 0.5, 0.95, 0xcfc4ac); b.cyl(x, 3.2, k * z, 0.33, 5.2, stone, 10); b.box(x, 5.85, k * z, 0.95, 0.34, 0.95, 0xe6dcc6); }
      // A tall lit window in the side wall of every bay.
      b.box(x, 3.4, k * W, 1.9, 3.6, 0.1, 0xe6dcc6); b.aux.set(0, 0, -2); b.box(x, 3.4, k * (W - 0.05), 1.5, 3.2, 0.1, 0xffe0a8); b.aux.set(0, 0, -1); b.box(x, 3.4, k * (W - 0.1), 0.1, 3.2, 0.1, 0x6a5a48); b.box(x, 3.6, k * (W - 0.1), 1.5, 0.1, 0.1, 0x6a5a48);
    }
  }
  // The vault, in a ring for each half bay, with a rib over every pair of columns.
  const R = C - 0.4, y0 = imp + 0.9, m = 10; for (let i = 0; i < m; i++) { const a = Math.PI * i / m, c = Math.PI * (i + 1) / m, za = -Math.cos(a) * R, zc = -Math.cos(c) * R, ya = y0 + Math.sin(a) * R * 0.7, yc = y0 + Math.sin(c) * R * 0.7, N: [number, number, number] = [0, -Math.sin((a + c) / 2), Math.cos((a + c) / 2)]; for (let j = 0; j < n; j++) { const x = j * SVXA_BAY, x1 = x + SVXA_BAY, q = j % 2 ? 0xc9bda4 : 0xd6cab2; b.tri(x, ya, za, x1, ya, za, x1, yc, zc, q, N); b.tri(x, ya, za, x1, yc, zc, x, yc, zc, q, N); b.boxR(x + SVXA_BAY / 2, (ya + yc) / 2 - 0.06, (za + zc) / 2, 0.7, 0.2, Math.hypot(zc - za, yc - ya) * 1.05, 0xefe6d2, -Math.atan2(yc - ya, zc - za), 0, 0); } }
  for (let x = SVXA_BAY; x < L; x += SVXA_BAY * 2) { b.box(x, 8, 0, 0.06, 2.8, 0.06, SVXA_IRON); b.aux.set(0, 0, -2); b.ico(x, 6.3, 0, 0.42, 0xfff0cc); b.aux.set(0, 0, -1); b.box(x, 6.8, 0, 0.5, 0.12, 0.5, SVXA_IRON); }
  // The end walls, and what is seen of the day beyond the far arch. The near arch's own thickness is a short barrel.
  for (const [x, dir] of [[0, 1], [L, -1]] as const) {
    const t = dir * 0.8, x0 = Math.min(x, x + t), x1 = Math.max(x, x + t); for (const k of [-1, 1]) b.span(x0, 0, Math.min(k * H, k * W), x1, 10, Math.max(k * H, k * W), 0xb9a88c);
    for (let i = 0; i < 12; i++) { const a = Math.PI * i / 12, c = Math.PI * (i + 1) / 12, za = -Math.cos(a) * H, zc = -Math.cos(c) * H, ya = S + Math.sin(a) * H, yc = S + Math.sin(c) * H, mid = (a + c) / 2, N: [number, number, number] = [0, -Math.sin(mid), Math.cos(mid)]; b.tri(x0, ya, za, x1, ya, za, x1, yc, zc, stone, N); b.tri(x0, ya, za, x1, yc, zc, x0, yc, zc, stone, N); for (const e of [x0, x1]) { const F: [number, number, number] = [e === x + t ? dir : -dir, 0, 0]; b.tri(e, ya, za, e, yc, zc, e, 10, zc, 0xb9a88c, F); b.tri(e, ya, za, e, 10, zc, e, 10, za, 0xb9a88c, F); } }
    b.aux.set(0, 0, -3); const out = x - dir * 30, far = x - dir * 60; b.span(Math.min(far, far - dir), -5, -60, Math.max(far, far - dir), 60, 60, 0xc0cad1); b.span(Math.min(x, far), -0.3, -60, Math.max(x, far), -0.02, 60, 0x6a7558); b.span(Math.min(x, far), -0.1, -6, Math.max(x, far), 0, 6, 0x6b6b69); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) b.box(out - dir * i * 7, 4, k * 15, 7, 8, 9, [0x8d6a5e, 0xb0a898, 0x7f8a94, 0xcfc4ac][i]); b.aux.set(0, 0, -1);
  }
  // A few people in the aisles, for the eye to measure by.
  for (const [x, z] of [[14, 6.6], [31, -6], [52, 6.4], [77, -6.6], [98, 6.2], [117, -6.3]]) { b.box(x, 0.55, z, 0.26, 0.8, 0.34, 0x2b2c31); b.box(x, 1.25, z, 0.34, 0.85, 0.56, 0x1c1e24); b.box(x, 1.82, z, 0.24, 0.26, 0.24, 0xe0ac86); b.box(x, 1.98, z, 0.44, 0.05, 0.44, 0x131417); b.box(x, 2.08, z, 0.28, 0.18, 0.28, 0x131417); }
  const mat = new THREE.ShaderMaterial({ uniforms: SVXA_VIEW, side: THREE.DoubleSide, vertexShader: "attribute vec3 color; attribute vec3 aAux; varying vec3 vInk; varying float vTag; varying vec3 vNrm; varying vec3 vSvxa;\nvoid main() { vInk = color; vTag = aAux.z; vNrm = normal; vec4 w = modelMatrix * vec4(position, 1.0); vSvxa = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `varying vec3 vInk; varying float vTag; varying vec3 vNrm;${SVXA_CUT}
void main() {
  if (!svxaBeyond() || !svxaSeen()) discard;
  vec3 ink = vTag < -2.5 ? vInk * (0.85 + 0.15 * vNrm.y) : vTag < -1.5 ? vInk * 1.15 : vInk * (vec3(0.20, 0.19, 0.19) + 0.62 * svxaLamps(vSvxa, vNrm));
  gl_FragColor = vec4(ink, 1.0);
#include <colorspace_fragment>
}` });
  const mesh = b.build(mat)!; mesh.name = "svxa-hall"; mesh.frustumCulled = false; mesh.renderOrder = -5; ctx.sys.log(`svxarch: the hall ${svxTris(mesh)} triangles`); return mesh;
}
// The lid over the opening at x, facing `dir`.
function svxaLid(x: number, dir: number): THREE.Mesh {
  const P: number[] = [], rim: [number, number][] = [[-SVXA_HALF, 0]], n = 24; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; rim.push([-Math.cos(a) * SVXA_HALF, SVXA_SPRING + Math.sin(a) * SVXA_HALF]); } rim.push([SVXA_HALF, 0]);
  for (let i = 1; i < rim.length; i++) { const t = [[0, 0], rim[i - 1], rim[i]]; for (const [z, y] of dir < 0 ? t.reverse() : t) P.push(x, y, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); m.renderOrder = -4; m.frustumCulled = false; return m;
}

// ---- The house ----
function svxaHouse(b: Batch) {
  const D = SVXA_DEEP, W = SVXA_WIDE, H = SVXA_HALF, S = SVXA_SPRING, wall = 0x93503f, G = CURB_H, floor = 7.1, top = 10.4;
  for (const k of [-1, 1]) b.span(0, 0, Math.min(k * H, k * W), D, top, Math.max(k * H, k * W), wall);
  const n = 16; for (let i = 0; i < n; i++) { const z0 = -H + 2 * H * i / n, z1 = -H + 2 * H * (i + 1) / n, r = Math.max(Math.abs(z0), Math.abs(z1)); b.span(0, S + Math.sqrt(Math.max(0, H * H - r * r)), z0, D, top, z1, wall); }
  for (const [x, o] of [[0, -1], [D, 1]] as const) {
    const box = (z0: number, z1: number, y0: number, y1: number, o0: number, o1: number, c: number) => b.span(Math.min(x + o * o0, x + o * o1), y0, z0, Math.max(x + o * o0, x + o * o1), y1, z1, c);
    const win = (z: number, y: number, w: number, h: number) => { box(z - w / 2 - 0.14, z + w / 2 + 0.14, y - 0.05, y + h + 0.14, 0, 0.05, SVXA_WHITE); box(z - w / 2, z + w / 2, y, y + h, 0.05, 0.07, SVXA_GLASS); box(z - w / 2, z + w / 2, y + h * 0.7, y + h, 0.07, 0.08, 0xb9ae97); box(z - 0.04, z + 0.04, y, y + h, 0.07, 0.11, SVXA_WHITE); box(z - w / 2, z + w / 2, y + h / 2 - 0.04, y + h / 2 + 0.04, 0.07, 0.12, SVXA_WHITE); box(z - w / 2 - 0.22, z + w / 2 + 0.22, y - 0.17, y - 0.02, 0, 0.18, SVXA_WHITE); box(z - w / 2 - 0.22, z + w / 2 + 0.22, y + h + 0.12, y + h + 0.32, 0, 0.16, SVXA_WHITE); };
    // The arch's ring of stones and its imposts.
    for (let i = 0; i < 15; i++) { const a = Math.PI * (i + 0.5) / 15, R = H + 0.27; b.boxR(x + o * 0.09, S + Math.sin(a) * R, Math.cos(a) * R, 0.5, 0.62, R * Math.PI / 15 * 1.06, i === 7 ? 0xf0e9da : i % 2 ? 0xcdc5b2 : SVXA_WHITE, Math.PI / 2 - a, 0, 0); }
    for (const k of [-1, 1]) { const z = k * (H + 0.27); for (let i = 0; i < 6; i++) box(z - (i % 2 ? 0.27 : 0.4) + (i % 2 ? 0 : k * 0.13), z + (i % 2 ? 0.27 : 0.4) + (i % 2 ? 0 : k * 0.13), S * i / 6, S * (i + 1) / 6 - 0.03, -0.1, 0.32, i % 2 ? 0xcdc5b2 : SVXA_WHITE); box(Math.min(k * H, k * W), Math.max(k * H, k * W), 0, 0.6, 0, 0.07, shade(wall, 0.7)); }
    box(-W, W, floor - 0.25, floor, 0, 0.12, SVXA_WHITE); for (const z of [-5, -2.5, 0, 2.5, 5]) win(z, floor + 0.65, 1.15, 1.85); win(o * 5, 1.2, 1.2, 1.95); win(-5, 4.6, 1.1, 1.5); win(5, 4.6, 1.1, 1.5);
    box(-H, H, 0, 0.03, 0, 0.35, 0xb4ae9f);   // (the sill, over the line where the road meets the hall's floor)
    const d = -o * 5; box(d - 0.75, d + 0.75, G, 2.95, 0, 0.1, SVXA_WHITE); box(d - 0.56, d + 0.56, G, 2.7, 0.1, 0.13, 0x26362f); box(d - 0.8, d + 0.8, 0, G + 0.17, 0, 0.6, 0xb4ae9f);
  }
  // The thin ends, each with a window over a window, and corner stones.
  for (const k of [-1, 1]) { const end = (x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, c: number) => b.span(x0, y0, Math.min(k * (W + o0), k * (W + o1)), x1, y1, Math.max(k * (W + o0), k * (W + o1)), c); end(0, D, 0, 0.6, 0, 0.07, shade(wall, 0.7)); end(0, D, floor - 0.25, floor, 0, 0.12, SVXA_WHITE); for (const y of [1.2, 4.3, floor + 0.65]) { const h = y > 7 ? 1.85 : 1.8; end(2.26, 3.74, y - 0.05, y + h + 0.14, 0, 0.05, SVXA_WHITE); end(2.4, 3.6, y, y + h, 0.05, 0.07, SVXA_GLASS); end(2.96, 3.04, y, y + h, 0.07, 0.11, SVXA_WHITE); end(2.4, 3.6, y + h / 2 - 0.04, y + h / 2 + 0.04, 0.07, 0.12, SVXA_WHITE); end(2.18, 3.82, y - 0.17, y - 0.02, 0, 0.18, SVXA_WHITE); end(2.18, 3.82, y + h + 0.12, y + h + 0.32, 0, 0.16, SVXA_WHITE); }
    for (const x of [0, D]) for (let i = 0; i < 20; i++) { const w = i % 2 ? 0.85 : 0.55, d = i % 2 ? 0.55 : 0.85, h = top / 20; b.box(x + (x ? -1 : 1) * (w / 2 - 0.05), h * (i + 0.5), k * (W + 0.05 - d / 2), w, h - 0.03, d, shade(SVXA_WHITE, i % 2 ? 0.97 : 0.9)); } }
  b.span(-0.4, top, -W - 0.4, D + 0.4, top + 0.32, W + 0.4, SVXA_WHITE); const y = top + 0.32, up = 2.3; for (const [s, x0] of [[-1, -0.35], [1, D + 0.35]] as const) for (let i = 0; i < 4; i++) { const a = svxMix(x0, D / 2, i / 4), c = svxMix(x0, D / 2, (i + 1) / 4), u = y + up * i / 4, v = y + up * (i + 1) / 4, q = shade(0x4b5057, i % 2 ? 0.93 : 1.07), N: [number, number, number] = [s * up, D / 2, 0]; b.tri(a, u, -W, a, u, W, c, v, W, q, N); b.tri(a, u, -W, c, v, W, c, v, -W, q, N); }
  for (const k of [-1, 1]) { b.tri(-0.35, y, k * W, D + 0.35, y, k * W, D / 2, y + up, k * W, wall, [0, 0, k]); b.box(D / 2, y + up, k * (W - 0.55), 1.9, 2, 0.9, 0x86695a); b.box(D / 2, y + up + 1, k * (W - 0.55), 2.1, 0.16, 1.1, SVXA_WHITE); for (const x of [-0.6, 0, 0.6]) b.cyl(D / 2 + x, y + up + 1.35, k * (W - 0.55), 0.16, 0.6, 0x8d5f4c, 7); }
  b.box(D / 2, y + up, 0, 0.3, 0.16, 2 * W, 0x6d747c);
}

// ---- The green and the streets about it ----
const SVXA_W = -46, SVXA_E = 56, SVXA_Z = 42, SVXA_END = 160;   // the green's two ends and half its width, and how far the streets go on
function svxaGreen(ctx: ViewCtx, root: THREE.Object3D) {
  const G = CURB_H, E = SVXA_END, b = new Batch(), wet = 0.72, floor = [[-E, -6, E, 6, 0], [-E, -200, E, -6, G], [-E, 6, E, 200, G]], sh = new SvgrShade(floor), road = [[-E, -5.55, E, 5.55, 0], [-E, -6, E, -5.55, 0, 0, wet], [-E, 5.55, E, 6, 0, 0, wet]], walks: number[][] = [];
  const lots = new Batch(), grass = new Batch();
  for (const k of [-1, 1]) {
    const z = (p: number, q: number) => k < 0 ? [-q, -p] : [p, q], [z0, z1] = z(6, 9), [g0, g1] = z(9, SVXA_Z - 3.4), [f0, f1] = z(SVXA_Z - 3.4, SVXA_Z), [y0, y1] = z(9.4, 120), [w0, w1] = z(6, 6.3);
    walks.push([-E, z0, E, z1, G], [SVXA_W, f0, SVXA_E, f1, G]); for (let x = -E; x < E; x += 40) b.span(x, 0, w0, x + 40, G + 0.006, w1, 0xc0baa9); grass.span(SVXA_W, 0, g0, SVXA_E, G + 0.004, g1, 0x6a7558); lots.span(-E - 20, 0, y0, SVXA_W, G - 0.03, y1, 0x6f695c); lots.span(SVXA_E, 0, y0, E + 20, G - 0.03, y1, 0x6f695c); { const [p, q] = z(SVXA_Z, 120); lots.span(SVXA_W, 0, p, SVXA_E, G - 0.03, q, 0x6f695c); }
    // Paving that stands out into the road before and behind the house's two feet.
    const [p0, p1] = z(SVXA_HALF, 6.2); b.span(-1.6, 0, p0, SVXA_DEEP + 1.6, G + 0.002, p1, 0xb0ab9b);
  }
  svxGround(root, road, walks);
  const west = new Batch(), east = new Batch(), sides = new Batch();
  for (const [x, far, B, inn] of [[SVXA_W, -E, west, "+x"], [SVXA_E, E, east, "-x"]] as const) for (const [k, over] of [[-1, "+z"], [1, "-z"]] as [number, SvxFace][]) {
    svxRow(B, k > 0 === x > 0 ? SVX_LIST : [...SVX_LIST].reverse(), x, k * 9.4, far, k * 9.4, over); svxRow(B, [["lowhouse", "b", 2, 6.6], ["plainterrace", "o", 2, 7], ["crowstepgable", "r", 2, 6.4]], x, k * 20, x, k * SVXA_Z, inn); svxRow(B, SVX_BACK, x + Math.sign(x) * 12, k * 34, far, k * 34, over, { d: 9, done: ["far"] }); svxRow(B, SVX_BACK, far, k * 0.1, far, k * 60, inn, { d: 9, done: ["far"] });
    sh.cast([[x, 0, k * 9.4], [x, 8, k * 9.4], [far, 8, k * 9.4], [far, 0, k * 9.4]]); for (let u = 8; u < 100; u += 20) { svgrTree(b, sh, x + Math.sign(x) * u, k * 6.75, 6.4, 0.66, 0.35); svgrLamp(b, sh, x + Math.sign(x) * (u + 10), k * 6.75); }
    svxRow(sides, k > 0 ? SVX_LIST : [...SVX_LIST].reverse(), k * x < 0 ? -6 : 4, k * SVXA_Z, k * x < 0 ? x : x, k * SVXA_Z, over); svxRow(sides, SVX_BACK, 4, k * 56, x * 1.3, k * 56, over, { d: 9, done: ["far"] });
  }
  for (const [x, z] of [[-34, 6.75], [-34, -6.75], [37, 6.75], [37, -6.75]]) svgrLamp(b, sh, x, z);
  for (const [x, z] of [[-38, 27], [-22, -31], [-8, 33], [14, -33], [22, 33], [40, -28], [46, 26], [-40, -24]]) svgrTree(b, sh, x, z, 7.5, 0.66, 0.35);
  svgrBench(b, sh, 14, 10.5); svgrBench(b, sh, -12, -10.5);
  const house = new Batch(); svxaHouse(house); const T = 12.6; sh.cast([[0, 0, -SVXA_WIDE], [0, 10.6, -SVXA_WIDE], [3, T, -SVXA_WIDE], [3, T, SVXA_WIDE], [0, 10.6, SVXA_WIDE], [0, 0, SVXA_WIDE]].map((p) => p)); 
  root.add(b.build(ctx.mats.solid, 0)!, svgrSkyDome(), lots.build(ctx.mats.solid)!, grass.build(ctx.mats.solid)!, house.build(ctx.mats.solid)!); for (const B of [west, east, sides]) root.add(B.build(ctx.mats.facade())!); root.add(...sh.build(SVGR_SHADE));
}

// ---- The take ----
// The truck's place along its way at time t, measured from the front of the house at its rear axle. It goes faster in the hall than on the road.
const SVXA_DRIVE = (() => { const S: number[] = [-16]; for (let i = 1; i < 2400; i++) { const x = S[i - 1]; S.push(x + 0.01 * (9 + 5 * svxEase((x - 2) / 18) * (1 - svxEase((x - SVXA_LONG + 28) / 24)))); } return S; })();
const svxaGone = (t: number) => { const i = svxClamp(t * 100, 0, SVXA_DRIVE.length - 2), a = Math.floor(i); return SVXA_DRIVE[a] + (SVXA_DRIVE[a + 1] - SVXA_DRIVE[a]) * (i - a); };
// The camera's places: [time, eye, aim, lens], joined by a smooth curve.
type SvxaKey = [t: number, ex: number, ey: number, ez: number, ax: number, ay: number, az: number, fov: number];
const SVXA_TAKES: Record<string, SvxaKey[]> = {
  round: [[0, -30, 11, -18, 2, 4, -0.8, 48], [2.3, -22, 6.2, -8, 3, 4.8, -0.3, 49], [3.6, -16.5, 3.4, -2.8, 4, 5.2, 0, 53], [5.3, -14.5, 2.7, 0.8, 4, 5.3, 0.3, 55], [6.3, -11.5, 3.2, 10, 3, 5.4, 0.6, 54], [7.2, -1.5, 4.4, 21.5, 3, 5.6, 0, 52], [8.1, 11.5, 3.7, 17, 3, 5.4, 0, 53], [9.1, 20.5, 2.9, 5, 2, 5.1, 0, 53], [10.4, 22, 2.9, -1.2, 1, 4.9, 0, 52], [12.1, 23, 3.6, -6, 3, 3.8, 0, 48]],
  over: [[0, -30, 11, -18, 2, 4, -0.8, 48], [2.4, -23, 7, -8, 3, 4.8, -0.3, 48], [3.7, -19, 4.7, -2.6, 4, 5.1, 0, 48], [5.4, -18, 4.3, 0.5, 4, 5.1, 0.3, 48], [6.6, -14, 13, 5, 3, 5, 0.6, 52], [7.8, 3, 24, 10, 3, 3, 0, 52], [9, 19, 13, 5, 3, 5, 0, 52], [10.2, 25, 4.5, -1, 2, 4.8, 0, 48], [11.6, 23, 4.6, -6, 3, 3.8, 0, 48]],
  low: [[0, -30, 11, -18, 2, 4, -0.8, 48], [2.4, -20, 5, -10, 3, 4.4, -0.3, 52], [3.7, -13, 2.2, -4, 4, 4.4, 0, 58], [5.7, -10, 1.8, 0.6, 4, 4.6, 0.3, 62], [6.7, -7, 2, 9, 3, 4.6, 0.6, 62], [7.6, 1, 2.2, 15, 3, 4.6, 0, 62], [8.5, 11, 2.1, 11, 3, 4.6, 0, 62], [9.5, 17, 2, 3.5, 2, 4.4, 0, 60], [10.5, 19, 2.4, -2.5, 1, 4.2, 0, 56], [11.6, 21, 3, -6, 3, 3.4, 0, 48]],
};
const svxaSpline = (K: SvxaKey[], t: number): number[] => {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], u = svxClamp((t - b[0]) / h), u2 = u * u, u3 = u2 * u;
  return b.slice(1).map((v, j) => { const w = c[j + 1], m0 = a === b ? 0 : (w - a[j + 1]) / (c[0] - a[0]), m1 = d === c ? 0 : (d[j + 1] - v) / (d[0] - b[0]); return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * w + (u3 - u2) * h * m1; });
};
const svxaSubject: Subject = {
  about: `the arch that is longer inside than outside, in a house one room deep: cam=above looks down on it, and front, end and back stand still; move=${Object.keys(SVXA_TAKES).join(", ")}`,
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); svgrMaterials(ctx); void p;
    const root = new THREE.Group(), hall = svxaHall(ctx), L = SVXA_LONG, shift = L - SVXA_DEEP; svxaGreen(ctx, root); root.add(hall, svxaLid(0, -1), svxaLid(SVXA_DEEP, 1));
    // (The way is the truck's as seen from the front. From the back it is `shift` nearer.)
    const way = svxWay([[-110, 3], [-34, 3], [-24, 2.4], [-14, 0.5], [-6, 0], [10, 0], [L / 2, 0], [L - 4, 0], [L + 8, 0], [L + 18, 1], [L + 30, 2.7], [L + 42, 3], [L + 120, 3]]), T = svxTruck(way), home = way.near(0, 0); root.add(T.truck.root);
    const folk = svxFolk(ctx, [
      { look: svpeMan(0x1c1e24), way: [[-60, 7.8], [90, 7.8]], pace: 1.3, from: 52 }, { look: svpeWoman(0x5a2a28, 0x3a2e30), way: [[60, 8.2], [-60, 8.2]], pace: 1.2, from: 44, size: 0.96 }, { look: svpeMan(0x2a2c32), way: [[60, -7.9], [-60, -7.9]], pace: 1.2, from: 53 },
      { look: svpeWoman(0x26303a, 0x2c3238), way: [[-60, -8], [90, -8]], pace: 1.2, from: 30 }, { look: svpeMan(0x24221f), way: [[30, 7.5], [120, 7.5]], pace: 1.2, from: 12 }, { look: svpeWoman(0x4a2a28, 0x57483a), way: [[90, -7.7], [20, -7.7]], pace: 1.1, from: 30 },
    ]); root.add(folk.mesh);
    const count = svxCount(ctx, "svxarch"), eye = new THREE.PerspectiveCamera(), a = new THREE.Vector3(), c = new THREE.Vector3(); let now = 0;
    const film = (cam: THREE.PerspectiveCamera, t: number, shot: Record<string, string>) => {
      cam.up.set(0, 1, 0); const still = { above: [-34, 42, -34, 4, 0, 0, 44], front: [-15, 4.2, 0, 6, 4.4, 0, 48], end: [3, 6, 21, 3, 4.6, 0, 48], back: [21, 4.2, 0, 0, 4.4, 0, 48] }[shot.cam ?? ""];
      if (still) { cam.position.set(still[0], still[1], still[2]); cam.lookAt(still[3], still[4], still[5]); cam.fov = still[6]; return; }
      const K = SVXA_TAKES[shot.move ?? "round"], q = svxaSpline(K, t); cam.position.set(q[0], q[1], q[2]); a.set(q[3], q[4], q[5]); cam.fov = q[6];
      // It keeps its eye on the truck as it comes out and goes by, and then rises and falls in behind it.
      const x = svxaGone(t) - shift, out = svxEase((x + 12) / 13), after = svxEase((x - 16) / 27); if (out <= 0) { cam.lookAt(a); return; }
      const [, z] = way.at(home + svxaGone(t)), late = (x - 22 - q[0]) / 3; cam.position.set(q[0] + 3 * Math.log(1 + Math.exp(Math.min(late, 30))) * after, svxMix(q[1], 13, after), svxMix(q[2], 3, after));
      c.set(svxMix(x + 1.5, x + 13, after), svxMix(2.4, 0, after), svxMix(z, 1.5, after)); a.lerp(c, out);
      cam.lookAt(a);
    };
    return {
      root, focus: new THREE.Vector3(3, 5, 0), size: 12, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        now = t; film(eye, t, shot.params); const back = eye.position.x > SVXA_DEEP / 2, V = SVXA_VIEW, s = svxaGone(t); V.uSvxaWall.value = back ? SVXA_DEEP : 0; V.uSvxaIn.value = back ? -1 : 1; V.uSvxaMove.value = back ? shift : 0; hall.position.x = back ? -shift : 0;
        T.pose(home + s, t, 9); if (back) T.truck.root.position.x -= shift;
        T.truck.root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; o.renderOrder = -5; o.frustumCulled = false; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { svxaCutMaterial(m); m.transparent = false; m.depthWrite = true; } });
        folk.frame(t); svgrLight(ctx, num(shot.params, "night", 0), ctx.scene); count(t);
      },
      camera(cam, shot) { film(cam, now, shot.params); return true; },
    };
  },
};
export const SUBJECTS_SVXARCH: Record<string, Subject> = { svxarch: svxaSubject };
