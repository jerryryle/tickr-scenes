// The arch that is longer inside than outside, a marvel: a house one room deep stands across a road on a green, with a carriage arch through it. A truck that drives in at the front goes away
// down a colonnaded hall 130 m long, while the camera goes round the end of the house, 6 m thick, to the back, where the truck is still far off and drives out at last.
//
// The hall is a mesh of its own at its true size. Seen from the front it begins at the front wall and runs on through everything behind the house; seen from the back it ends at the back wall.
// Only what a straight line from the eye reaches through the arch's opening is drawn, worked out pixel by pixel (LONGER_CUT).
//
// The order of drawing makes room for it. The hall comes first, and a lid that has depth and no colour then shuts the opening, so that the green and the house, which come next, leave the hall in
// sight there. A second lid puts the opening's depth farther off than the hall is long, so the truck, which comes after all of these, is seen in the hall. The walls hide it everywhere else.
import * as THREE from "three@0.187.0";
import type { MarvelLook, MarvelMaker, MarvelMats } from "./marvel-show.ts";
import type { MgWalker } from "./marvel-geometry-folk.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";
import { MG_BACK, MG_ROAD, MG_ROW, MG_WALL, MgGround, MgShade, mgBench, mgDispose, mgFollow, mgLamp, mgLit, mgRow, mgRows, mgSky, mgStreet, mgTree, mgWalls } from "./marvel-geometry.ts";
import { MgFolk } from "./marvel-geometry-folk.ts";
import { mgClamp, mgEase, mgKeys, mgMix } from "./marvel-geometry-path.ts";
import { LONGER_DEEP, LONGER_HALL, LONGER_SHIFT, LONGER_T0, LONGER_WAY, LONGER_X, longerGone } from "./marvel-longer-way.ts";
import { seasonLot } from "./surreal-season.ts";

// The house and the hall are drawn with x from the front of the house and z from the road's middle.
const LONGER_WIDE = 6.5, LONGER_HALF = 3, LONGER_SPRING = 3.5;   // m: half the house's length along the front, half the arch's width, and the height from which it curves
const LONGER_BAY = 5, LONGER_WHITE = 0xe0d9c8, LONGER_GLASS = 0x39434a, LONGER_IRON = 0x2b3034;
const LONGER_ORDER = { hall: -10, shut: -9.5, green: -9, shadow: -8.5, open: -8, folk: -7, light: 5 };   // the order of drawing. The truck and the town are drawn at 0

// ---- What is seen through the opening ----
// The wall it is seen through: its x, the way in (1 from the front, -1 from the back), and where the hall's beginning is. The eye is in the marvel's frame, as all of these are.
const longerView = () => ({ uEye: { value: new THREE.Vector3() }, uWall: { value: LONGER_X }, uIn: { value: 1 }, uHall: { value: LONGER_X }, uNight: { value: 0 } });
type LongerView = ReturnType<typeof longerView>;
const LONGER_CUT = `
uniform vec3 uEye; uniform float uWall; uniform float uIn; uniform float uHall; uniform float uNight; varying vec3 vAt;
bool longerSeen(vec3 at) {
  float d = (uWall - uEye.x) * uIn; if (d <= 0.0 || (at.x - uWall) * uIn <= 0.0) return false;
  vec3 p = uEye + (at - uEye) * (uWall - uEye.x) / (at.x - uEye.x); vec2 q = vec2(p.z, max(p.y - ${LONGER_SPRING.toFixed(2)}, 0.0));
  return p.y > -0.01 && dot(q, q) < ${(LONGER_HALF * LONGER_HALF).toFixed(3)};
}
// The light of the lamps that hang along the hall's middle, one to every two bays, at a place in it.
vec3 longerLamps(vec3 p, vec3 n) {
  float s = p.x - uHall, gap = ${(LONGER_BAY * 2).toFixed(1)}, at = (floor(s / gap) + 0.5) * gap; vec3 sum = vec3(0.0);
  for (int i = -1; i <= 1; i++) { vec3 to = vec3(at + float(i) * gap - s, 6.3 - p.y, -p.z); float r = dot(to, to); sum += vec3(1.0, 0.80, 0.52) * (0.35 + 0.65 * max(dot(n, to) / sqrt(r), 0.0)) * 26.0 / (14.0 + r); }
  return sum;
}`;
// The same as longerSeen, for a flake of snow or a drop of rain.
function longerIndoors(view: LongerView, at: THREE.Vector3): boolean {
  const e = view.uEye.value, wall = view.uWall.value, into = view.uIn.value;
  if ((wall - e.x) * into <= 0 || (at.x - wall) * into <= 0) return false;
  const k = (wall - e.x) / (at.x - e.x), y = e.y + (at.y - e.y) * k, z = e.z + (at.z - e.z) * k;
  return y > -0.01 && Math.hypot(z, Math.max(y - LONGER_SPRING, 0)) < LONGER_HALF;
}
const longerHallMaterial = (view: LongerView) => new THREE.ShaderMaterial({ uniforms: view, side: THREE.DoubleSide, vertexShader: `attribute vec3 color; attribute vec3 aAux; uniform float uHall; varying vec3 vInk; varying float vTag; varying vec3 vNrm; varying vec3 vAt;
void main() { vInk = color; vTag = aAux.z; vNrm = normal; vAt = vec3(position.x + uHall, position.yz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying vec3 vInk; varying float vTag; varying vec3 vNrm;${LONGER_CUT}
void main() {
  if (!longerSeen(vAt)) discard;
  vec3 ink = vTag < -2.5 ? vInk * (0.85 + 0.15 * vNrm.y) * mix(vec3(1.0), vec3(0.05, 0.06, 0.1), uNight) : vTag < -1.5 ? vInk * 1.15 : vInk * (vec3(0.20, 0.19, 0.19) + 0.62 * longerLamps(vAt, vNrm));
  gl_FragColor = vec4(ink, 1.0);
#include <colorspace_fragment>
}` });
// The two lids over the arch's opening. The first has the opening's own depth. The second has the depth of what is LONGER_FAR away, which is beyond the truck and before the town.
const LONGER_FAR = 110;   // m
function longerLid(open: boolean): THREE.Mesh {
  const s = new THREE.Shape(); s.moveTo(-LONGER_HALF, 0); s.lineTo(LONGER_HALF, 0); s.lineTo(LONGER_HALF, LONGER_SPRING); s.absarc(0, LONGER_SPRING, LONGER_HALF, 0, Math.PI, false); s.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 24), !open ? new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }) : new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, depthFunc: THREE.AlwaysDepth,
    vertexShader: `varying float vFar; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vFar = 0.5 + 0.5 * (projectionMatrix[3][2] / ${LONGER_FAR.toFixed(1)} - projectionMatrix[2][2]); }`, fragmentShader: "varying float vFar; void main() { gl_FragDepth = vFar; gl_FragColor = vec4(1.0); }" }));
  m.rotation.y = Math.PI / 2; m.renderOrder = open ? LONGER_ORDER.open : LONGER_ORDER.shut; m.name = open ? "longer-open" : "longer-shut"; return m;
}
// The hall's light on the truck. It is a box about the truck whose far sides are drawn where something stands before them, which is the truck, and it multiplies the colour that is there by up to 2. (That colour is encoded for the screen, so the light is too.)
const LONGER_BOX = { back: -5, front: 16, half: 1.6, top: 4.6 };   // m from the truck's rear axle, wide enough for the longest one
function longerLight(view: LongerView, at: { value: number }): THREE.Mesh {
  const B = LONGER_BOX, g = new THREE.BoxGeometry(B.front - B.back, B.top, B.half * 2); g.translate((B.back + B.front) / 2, B.top / 2 + 0.06, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...view, uAt: at }, side: THREE.BackSide, depthFunc: THREE.GreaterDepth, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: "uniform float uAt; varying vec3 vAt; void main() { vAt = vec3(position.x + uAt, position.yz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uAt;${LONGER_CUT}
void main() {
  if (!longerSeen(vAt)) discard; vec3 lit = vec3(0.17, 0.16, 0.16) + 0.62 * longerLamps(vec3(uAt + 4.0, 2.5, 1.2), vec3(-uIn, 0.0, 0.0)); lit = pow(lit * mix(1.1, 7.0, uNight), vec3(0.4545));
  float base = min(1.0, min(lit.r, min(lit.g, lit.b))); gl_FragColor = vec4(clamp(lit - base, 0.0, 1.0), base);
}` }));
  m.renderOrder = LONGER_ORDER.light; m.frustumCulled = false; m.name = "longer-light"; return m;
}

// The hall: a carriageway between two rows of columns under a round vault, an aisle and a second row on each side, and an end wall at each end with the arch in it.
function longerHall(): Batch {
  const b = new Batch(), L = LONGER_HALL, stone = 0xd9cfb8, H = LONGER_HALF, S = LONGER_SPRING, C = 4, O = 9.5, W = 12.5, imp = 6, n = L / LONGER_BAY, flat = (x0: number, x1: number, z0: number, z1: number, y: number, c: number, up = 1) => b.tri(x0, y, z0, x1, y, z0, x1, y, z1, c, [0, up, 0]) ?? b.tri(x0, y, z0, x1, y, z1, x0, y, z1, c, [0, up, 0]);
  for (let i = 0; i < n * 2; i++) { const x = i * LONGER_BAY / 2, x1 = x + LONGER_BAY / 2; flat(x, x1, -H, H, 0, i % 2 ? 0x77736c : 0x6b6862); }
  for (const k of [-1, 1]) {
    b.span(0, -0.2, Math.min(k * H, k * W), L, 0.15, Math.max(k * H, k * W), 0xb7ad97); for (let i = 0; i < n; i++) b.span(i * LONGER_BAY + 0.1, 0.1, Math.min(k * (H + 0.3), k * W), (i + 1) * LONGER_BAY - 0.1, 0.17, Math.max(k * (H + 0.3), k * W), i % 2 ? 0xc9bfa9 : 0xa89d86);
    b.span(0, 0, Math.min(k * W, k * (W + 0.3)), L, 8, Math.max(k * W, k * (W + 0.3)), 0xb9a88c); b.span(0, imp, Math.min(k * (C - 0.4), k * (C + 0.4)), L, imp + 0.9, Math.max(k * (C - 0.4), k * (C + 0.4)), 0xe6dcc6); b.span(0, imp, Math.min(k * (O - 0.4), k * (O + 0.4)), L, imp + 0.9, Math.max(k * (O - 0.4), k * (O + 0.4)), 0xd2c7ae);
    b.span(0, imp + 0.9, Math.min(k * C, k * W), L, imp + 1.1, Math.max(k * C, k * W), 0xc4b89e);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * LONGER_BAY; for (const z of [C, O]) { b.box(x, 0.4, k * z, 0.95, 0.5, 0.95, 0xcfc4ac); b.cyl(x, 3.2, k * z, 0.33, 5.2, stone, 10); b.box(x, 5.85, k * z, 0.95, 0.34, 0.95, 0xe6dcc6); }
      // A tall lit window in the side wall of every bay.
      b.box(x, 3.4, k * W, 1.9, 3.6, 0.1, 0xe6dcc6); b.aux.set(0, 0, -2); b.box(x, 3.4, k * (W - 0.05), 1.5, 3.2, 0.1, 0xffe0a8); b.aux.set(0, 0, -1); b.box(x, 3.4, k * (W - 0.1), 0.1, 3.2, 0.1, 0x6a5a48); b.box(x, 3.6, k * (W - 0.1), 1.5, 0.1, 0.1, 0x6a5a48);
    }
  }
  // The vault, in a ring for each half bay, with a rib over every pair of columns.
  const R = C - 0.4, y0 = imp + 0.9, m = 10; for (let i = 0; i < m; i++) { const a = Math.PI * i / m, c = Math.PI * (i + 1) / m, za = -Math.cos(a) * R, zc = -Math.cos(c) * R, ya = y0 + Math.sin(a) * R * 0.7, yc = y0 + Math.sin(c) * R * 0.7, N: [number, number, number] = [0, -Math.sin((a + c) / 2), Math.cos((a + c) / 2)]; for (let j = 0; j < n; j++) { const x = j * LONGER_BAY, x1 = x + LONGER_BAY, q = j % 2 ? 0xc9bda4 : 0xd6cab2; b.tri(x, ya, za, x1, ya, za, x1, yc, zc, q, N); b.tri(x, ya, za, x1, yc, zc, x, yc, zc, q, N); b.boxR(x + LONGER_BAY / 2, (ya + yc) / 2 - 0.06, (za + zc) / 2, 0.7, 0.2, Math.hypot(zc - za, yc - ya) * 1.05, 0xefe6d2, -Math.atan2(yc - ya, zc - za), 0, 0); } }
  for (let x = LONGER_BAY; x < L; x += LONGER_BAY * 2) { b.box(x, 8, 0, 0.06, 2.8, 0.06, LONGER_IRON); b.aux.set(0, 0, -2); b.ico(x, 6.3, 0, 0.42, 0xfff0cc); b.aux.set(0, 0, -1); b.box(x, 6.8, 0, 0.5, 0.12, 0.5, LONGER_IRON); }
  // The end walls, and what is seen of the day beyond the far arch. The near arch's own thickness is a short barrel.
  for (const [x, dir] of [[0, 1], [L, -1]] as const) {
    const t = dir * 0.8, x0 = Math.min(x, x + t), x1 = Math.max(x, x + t); for (const k of [-1, 1]) b.span(x0, 0, Math.min(k * H, k * W), x1, 10, Math.max(k * H, k * W), 0xb9a88c);
    for (let i = 0; i < 12; i++) { const a = Math.PI * i / 12, c = Math.PI * (i + 1) / 12, za = -Math.cos(a) * H, zc = -Math.cos(c) * H, ya = S + Math.sin(a) * H, yc = S + Math.sin(c) * H, mid = (a + c) / 2, N: [number, number, number] = [0, -Math.sin(mid), Math.cos(mid)]; b.tri(x0, ya, za, x1, ya, za, x1, yc, zc, stone, N); b.tri(x0, ya, za, x1, yc, zc, x0, yc, zc, stone, N); for (const e of [x0, x1]) { const F: [number, number, number] = [e === x + t ? dir : -dir, 0, 0]; b.tri(e, ya, za, e, yc, zc, e, 10, zc, 0xb9a88c, F); b.tri(e, ya, za, e, 10, zc, e, 10, za, 0xb9a88c, F); } }
    b.aux.set(0, 0, -3); const out = x - dir * 30, far = x - dir * 60; b.span(Math.min(far, far - dir), -5, -60, Math.max(far, far - dir), 60, 60, 0xc0cad1); b.span(Math.min(x, far), -0.3, -60, Math.max(x, far), -0.02, 60, 0x6a7558); b.span(Math.min(x, far), -0.1, -6, Math.max(x, far), 0, 6, 0x6b6b69); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) b.box(out - dir * i * 7, 4, k * 15, 7, 8, 9, [0x8d6a5e, 0xb0a898, 0x7f8a94, 0xcfc4ac][i]); b.aux.set(0, 0, -1);
  }
  // A few people in the aisles, for the eye to measure by.
  for (const [x, z] of [[14, 6.6], [31, -6], [52, 6.4], [77, -6.6], [98, 6.2], [117, -6.3]]) { b.box(x, 0.55, z, 0.26, 0.8, 0.34, 0x2b2c31); b.box(x, 1.25, z, 0.34, 0.85, 0.56, 0x1c1e24); b.box(x, 1.82, z, 0.24, 0.26, 0.24, 0xe0ac86); b.box(x, 1.98, z, 0.44, 0.05, 0.44, 0x131417); b.box(x, 2.08, z, 0.28, 0.18, 0.28, 0x131417); }
  return b;
}

// ---- The house ----
function longerHouse(b: Batch) {
  const D = LONGER_DEEP, W = LONGER_WIDE, H = LONGER_HALF, S = LONGER_SPRING, wall = 0x93503f, G = CURB_H, floor = 7.1, top = 10.4;
  for (const k of [-1, 1]) b.span(0, 0, Math.min(k * H, k * W), D, top, Math.max(k * H, k * W), wall);
  // (The wall over the arch keeps clear of the opening, where the hall is drawn from the wall's own plane on. The ring of stones covers its stepped edge.)
  const n = 16; for (let i = 0; i < n; i++) { const z0 = -H + 2 * H * i / n, z1 = -H + 2 * H * (i + 1) / n, r = Math.min(Math.abs(z0), Math.abs(z1)); b.span(0, S + Math.sqrt(Math.max(0, H * H - r * r)), z0, D, top, z1, wall); }
  for (const [x, o] of [[0, -1], [D, 1]] as const) {
    const box = (z0: number, z1: number, y0: number, y1: number, o0: number, o1: number, c: number) => b.span(Math.min(x + o * o0, x + o * o1), y0, z0, Math.max(x + o * o0, x + o * o1), y1, z1, c);
    const win = (z: number, y: number, w: number, h: number) => { box(z - w / 2 - 0.14, z + w / 2 + 0.14, y - 0.05, y + h + 0.14, 0, 0.05, LONGER_WHITE); b.aux.set(0, 0, -5); box(z - w / 2, z + w / 2, y, y + h, 0.05, 0.07, LONGER_GLASS); b.aux.set(0, 0, -1); box(z - w / 2, z + w / 2, y + h * 0.7, y + h, 0.07, 0.08, 0xb9ae97); box(z - 0.04, z + 0.04, y, y + h, 0.07, 0.11, LONGER_WHITE); box(z - w / 2, z + w / 2, y + h / 2 - 0.04, y + h / 2 + 0.04, 0.07, 0.12, LONGER_WHITE); box(z - w / 2 - 0.22, z + w / 2 + 0.22, y - 0.17, y - 0.02, 0, 0.18, LONGER_WHITE); box(z - w / 2 - 0.22, z + w / 2 + 0.22, y + h + 0.12, y + h + 0.32, 0, 0.16, LONGER_WHITE); };
    // The arch's ring of stones and its imposts.
    for (let i = 0; i < 15; i++) { const a = Math.PI * (i + 0.5) / 15, R = H + 0.27; b.boxR(x + o * (i % 2 ? 0.09 : 0.105), S + Math.sin(a) * R, Math.cos(a) * R, 0.5, 0.62, R * Math.PI / 15 * 1.06, i === 7 ? 0xf0e9da : i % 2 ? 0xcdc5b2 : LONGER_WHITE, Math.PI / 2 - a, 0, 0); }
    for (const k of [-1, 1]) { const z = k * (H + 0.27); for (let i = 0; i < 6; i++) box(z - (i % 2 ? 0.27 : 0.4) + (i % 2 ? 0 : k * 0.13), z + (i % 2 ? 0.27 : 0.4) + (i % 2 ? 0 : k * 0.13), S * i / 6, S * (i + 1) / 6 - 0.03, -0.1, 0.32, i % 2 ? 0xcdc5b2 : LONGER_WHITE); box(Math.min(k * H, k * W), Math.max(k * H, k * W), 0, 0.6, 0, 0.07, shade(wall, 0.7)); }
    box(-W, W, floor - 0.25, floor, 0, 0.12, LONGER_WHITE); for (const z of [-5, -2.5, 0, 2.5, 5]) win(z, floor + 0.65, 1.15, 1.85); win(o * 5, 1.2, 1.2, 1.95); win(-5, 4.6, 1.1, 1.5); win(5, 4.6, 1.1, 1.5);
    box(-H, H, 0, 0.03, 0, 0.35, 0xb4ae9f);   // (the sill, over the line where the road meets the hall's floor)
    const d = -o * 5; box(d - 0.75, d + 0.75, G, 2.95, 0, 0.1, LONGER_WHITE); box(d - 0.56, d + 0.56, G, 2.7, 0.1, 0.13, 0x26362f); box(d - 0.8, d + 0.8, 0, G + 0.17, 0, 0.6, 0xb4ae9f);
  }
  // The thin ends, each with a window over a window, and corner stones.
  for (const k of [-1, 1]) { const end = (x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, c: number) => b.span(x0, y0, Math.min(k * (W + o0), k * (W + o1)), x1, y1, Math.max(k * (W + o0), k * (W + o1)), c); end(0, D, 0, 0.6, 0, 0.07, shade(wall, 0.7)); end(0, D, floor - 0.25, floor, 0, 0.12, LONGER_WHITE); for (const y of [1.2, 4.3, floor + 0.65]) { const h = y > 7 ? 1.85 : 1.8; end(2.26, 3.74, y - 0.05, y + h + 0.14, 0, 0.05, LONGER_WHITE); b.aux.set(0, 0, -5); end(2.4, 3.6, y, y + h, 0.05, 0.07, LONGER_GLASS); b.aux.set(0, 0, -1); end(2.96, 3.04, y, y + h, 0.07, 0.11, LONGER_WHITE); end(2.4, 3.6, y + h / 2 - 0.04, y + h / 2 + 0.04, 0.07, 0.12, LONGER_WHITE); end(2.18, 3.82, y - 0.17, y - 0.02, 0, 0.18, LONGER_WHITE); end(2.18, 3.82, y + h + 0.12, y + h + 0.32, 0, 0.16, LONGER_WHITE); }
    for (const x of [0, D]) for (let i = 0; i < 20; i++) { const w = i % 2 ? 0.85 : 0.55, d = i % 2 ? 0.55 : 0.85, h = top / 20; b.box(x + (x ? -1 : 1) * (w / 2 - 0.05), h * (i + 0.5), k * (W + 0.05 - d / 2), w, h - 0.03, d, shade(LONGER_WHITE, i % 2 ? 0.97 : 0.9)); } }
  b.span(-0.4, top, -W - 0.4, D + 0.4, top + 0.32, W + 0.4, LONGER_WHITE); const y = top + 0.32, up = 2.3; for (const [s, x0] of [[-1, -0.35], [1, D + 0.35]] as const) for (let i = 0; i < 4; i++) { const a = mgMix(x0, D / 2, i / 4), c = mgMix(x0, D / 2, (i + 1) / 4), u = y + up * i / 4, v = y + up * (i + 1) / 4, q = shade(0x4b5057, i % 2 ? 0.93 : 1.07), N: [number, number, number] = [s * up, D / 2, 0]; b.tri(a, u, -W, a, u, W, c, v, W, q, N); b.tri(a, u, -W, c, v, W, c, v, -W, q, N); }
  for (const k of [-1, 1]) { b.tri(-0.35, y, k * W, D + 0.35, y, k * W, D / 2, y + up, k * W, wall, [0, 0, k]); b.box(D / 2, y + up, k * (W - 0.55), 1.9, 2, 0.9, 0x86695a); b.box(D / 2, y + up + 1, k * (W - 0.55), 2.1, 0.16, 1.1, LONGER_WHITE); for (const x of [-0.6, 0, 0.6]) b.cyl(D / 2 + x, y + up + 1.35, k * (W - 0.55), 0.16, 0.6, 0x8d5f4c, 7); }
  b.box(D / 2, y + up, 0, 0.3, 0.16, 2 * W, 0x6d747c);
}


// ---- The green and the streets about it ----
const LONGER_W = -46, LONGER_E = 56, LONGER_Z = 42;   // m from the front of the house: the green's two ends, and half its width from the road's middle
const LONGER_SMALL = [["lowhouse", "b", 2, 6.6], ["plainterrace", "o", 2, 7], ["crowstepgable", "r", 2, 6.4]] as typeof MG_ROW;
function* longerPlace(root: THREE.Group, mats: MarvelMats): Generator<void, void, void> {
  const X = LONGER_X, W = X + LONGER_W, E = X + LONGER_E, Z = LONGER_Z, top = CURB_H, G = new MgGround(), b = new Batch(), h = new Batch(), sides = new Batch(), lit: number[] = [], sh = new MgShade((_x, z) => Math.abs(z) < MG_ROAD ? 0 : CURB_H);
  yield* mgRows(G, h, lit, MARVEL_MOUTH, W, 31, ["street", "gap"]); yield* mgRows(G, h, lit, E, LONGER_WAY.length - MARVEL_MOUTH, 33, ["gap", "street"]);
  mgStreet(G, W, E, 0);
  for (const k of [-1, 1]) {
    const z = (p: number, q: number) => [Math.min(k * p, k * q), Math.max(k * p, k * q)], [g0, g1] = z(9, Z - 3.4), [f0, f1] = z(Z - 3.4, Z), [l0, l1] = z(Z, 69), [p0, p1] = z(LONGER_HALF, 6.2);
    b.span(W, 0, g0, E, top + 0.004, g1, seasonLot(0x6a7558)); G.rect("flags", W, f0, E, f1, top); G.rect("earth", W, l0, E, l1, top - 0.03);
    // Paving that stands out into the road before and behind the house's two feet.
    b.span(X - 1.6, 0, p0, X + LONGER_DEEP + 1.6, top + 0.002, p1, 0xb0ab9b);
    // The houses that look on to the green, and the rows behind them.
    for (const [x, s, inn] of [[W, -1, 1], [E, 1, -1]]) { mgRow(sides, LONGER_SMALL, x, k * 20, x, k * Z, inn, 0); mgRow(sides, k * s > 0 ? MG_ROW : [...MG_ROW].reverse(), X + (s < 0 ? -6 : 4), k * Z, x, k * Z, 0, -k); mgRow(sides, MG_BACK, X + 4, k * 56, X + LONGER_W * -s * 1.3, k * 56, 0, -k); yield; }
  }
  for (const x of [-34, 37]) for (const k of [-1, 1]) mgLamp(b, sh, lit, X + x, k * 6.75);
  for (const [x, z] of [[-38, 27], [-22, -31], [-8, 33], [14, -33], [22, 33], [40, -28], [46, 26], [-40, -24]]) mgTree(b, sh, X + x, z, 7.5, 0.66);
  mgBench(b, sh, X + 14, 10.5); mgBench(b, sh, X - 12, -10.5);
  const house = new Batch(), q = 12.6, w = LONGER_WIDE; longerHouse(house); house.transformFrom(0, { ox: X, oz: 0, rot: 0 }); sh.cast([[X, 0, -w], [X, 10.6, -w], [X + 3, q, -w], [X + 3, q, w], [X, 10.6, w], [X, 0, w]]);
  const s = sh.build(); yield; root.add(G.build()); for (const q of [h, sides]) { yield; root.add(q.build(mgWalls())!); } yield; root.add(b.build(mats.solid)!, house.build(mgWalls())!); if (s) root.add(s); mgLit(root, lit);
}

// ---- The film ----
// The camera's places from the front of the house, [seconds from when the truck is 16 m short of it, eye, aim, lens]. It follows the truck to the arch, looks in after it, and goes round the end of the house.
const LONGER_KEYS = [[-4, -54, 16, -3, -12, 2, 0, 50], [0, -30, 11, -18, 2, 4, -0.8, 48], [2.3, -22, 6.2, -8, 3, 4.8, -0.3, 49], [3.6, -16.5, 3.4, -2.8, 4, 5.2, 0, 53], [5.3, -14.5, 2.7, 0.8, 4, 5.3, 0.3, 55], [6.3, -11.5, 3.2, 10, 3, 5.4, 0.6, 54], [7.2, -1.5, 4.4, 21.5, 3, 5.6, 0, 52], [8.1, 11.5, 3.7, 17, 3, 5.4, 0, 53], [9.1, 20.5, 2.9, 5, 2, 5.1, 0, 53], [10.4, 22, 2.9, -1.2, 1, 4.9, 0, 52], [12.1, 23, 3.6, -6, 3, 3.8, 0, 48]];
const LONGER_TURN = 7.3, LONGER_WALKERS: MgWalker[] = ([["black", -60, 90, 7.8, 1.3, 52], ["wine", 60, -60, 8.2, 1.2, 44], ["grey", 60, -60, -7.9, 1.2, 53], ["slate", -60, 90, -8, 1.2, 30], ["tan", 30, 120, 7.5, 1.2, 12], ["rose", 90, 20, -7.7, 1.1, 30]] as [MgWalker["look"], number, number, number, number, number][]).map(([look, x0, x1, z, pace, from]) => ({ look, way: [[LONGER_X + x0, z], [LONGER_X + x1, z]], pace, from }));   // (LONGER_TURN: s, on the keys' clock: when the camera looks across the street from beside the house, and neither end of the street is in the picture)

const LONGER_WITH = 0.42;   // how much of the truck's speed the camera has as the truck goes by
const longerAim = new THREE.Vector3();
// Sets the camera at `time` into `look`, and returns how much of the picture is the marvel's own.
export function longerFilm(time: number, look: MarvelLook): number {
  const t = time - LONGER_T0, k = mgKeys(LONGER_KEYS, t), x = longerGone(time) - LONGER_SHIFT, out = mgEase(x, -12, 1), after = mgEase(x, 22, 62); look.eye.set(k[0], k[1], k[2]); look.aim.set(k[3], k[4], k[5]); look.fov = k[6];
  // It keeps its eye on the truck as it comes out and goes by, and then rises and falls in behind it.
  if (out > 0) {
// (It moves off along the road as the truck comes up to it, so that the truck goes by slowly and it need not turn fast, and lets it get 22 m ahead.)
    const soft = (v: number) => 3 * Math.log(1 + Math.exp(Math.min(v / 3, 30))), ahead = 22 - soft(22 - (x - k[0] - LONGER_WITH * soft(x - 9))), z = mgMix(0, MARVEL_LANE, mgEase(x, 8, 34)); look.eye.set(x - ahead, mgMix(k[1], 13, after), mgMix(k[2], MARVEL_LANE, after));
    look.aim.lerp(longerAim.set(mgMix(x + 1.5, x + 13, after), mgMix(2.4, 0, after), mgMix(z, 3, after)), out); look.fov = mgMix(k[6], 50, after);
  }
  look.eye.x += LONGER_X; look.aim.x += LONGER_X; return mgEase(t, -4.6, -0.6) * (1 - mgEase(time, LONGER_WAY.secs - 4.5, LONGER_WAY.secs - 0.3));
}

export const marvelLonger: MarvelMaker = function* (mats) {
  const root = new THREE.Group(), view = longerView(), at = { value: 0 }; yield* longerPlace(root, mats);
  const hall = longerHall().build(longerHallMaterial(view))!, lids = [longerLid(false), longerLid(true)], light = longerLight(view, at); hall.name = "longer-hall"; hall.frustumCulled = false; yield;
  const folk = new MgFolk(mats.solid, LONGER_WALKERS, [], (_x, z) => Math.abs(z) < MG_ROAD ? 0 : CURB_H);
  root.traverse((o) => { if (o instanceof THREE.Mesh) o.renderOrder = o.renderOrder > 0 ? LONGER_ORDER.shadow : LONGER_ORDER.green; }); folk.root.traverse((o) => { o.renderOrder = LONGER_ORDER.folk; }); hall.renderOrder = LONGER_ORDER.hall; root.add(folk.root, hall, ...lids, light);
  return {
    way: LONGER_WAY, root,
    frame(t, truck, eye, sky) {
      const back = eye.x > LONGER_X + LONGER_DEEP / 2; view.uEye.value.copy(eye); view.uIn.value = back ? -1 : 1; view.uNight.value = sky.night;
      view.uWall.value = LONGER_X + (back ? LONGER_DEEP : 0); for (const m of lids) { m.position.x = view.uWall.value; m.visible = (view.uWall.value - eye.x) * view.uIn.value > 0; } hall.position.x = view.uHall.value = LONGER_X - (back ? LONGER_SHIFT : 0);
      light.position.x = at.value = truck.x; const s = truck.x - view.uHall.value; light.visible = truck.y === 0 && s > -LONGER_BOX.front && s < LONGER_HALL - LONGER_BOX.back;
      folk.frame(Math.max(-6, t - LONGER_T0)); mgSky(sky);
    },
    // (The land under the set is left out, since it would be drawn over the hall's floor. It stays until the marvel begins, as it is in sight beside the road up to it.)
    town: (t) => ({ shown: true, past: t > LONGER_T0 + LONGER_TURN, lays: t > 0 }),
    camera: longerFilm,
    indoors: (p) => longerIndoors(view, p),
    dispose() { mgDispose(root); for (const m of [hall, ...lids, light]) (m.material as THREE.Material).dispose(); },
  };
};
