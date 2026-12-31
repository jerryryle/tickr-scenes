// The arch that is big enough from here (tools/view.ts): a terrace with a gatehouse in it, its roofs as high as a man's chest, stands across a road at the edge of a hollow. While the truck goes
// round the bend beyond it, the camera cuts across and comes down in front of the gate, which looms. The truck looks small enough from there, drives out through it, and is full size beside it again.
//   make view VIDEO=1 VIEW='svyarch secs=16'
//
// Nothing in it changes its size or its place, the truck included. What the picture decides is which of the two stands in front. The truck's depth is taken as if it were SVYA_K times nearer to the eye
// than it is, and as much smaller, which leaves its picture as it was (svyaNear). So it counts as this side of the gate until it is SVYA_K times farther off than the gate, and that is where it looks small enough to go through.
// The road falls away behind the gate along the line from the eye over the sill, so that the truck's wheels stay on the sill in the picture while it goes through.
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import type { SvykKey } from "./svykit.ts";
import { shade } from "../../src/colour.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2 } from "../../src/rng.ts";
import { STYLES } from "../../src/styles.ts";
import { num } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, SvgrShade, svgrBench, svgrLamp, svgrLight, svgrMaterials, svgrSkyDome, svgrTree } from "./svground.ts";
import { svpeMan, svpeWoman } from "./svpeople.ts";
import { SVYK_BACK, SVYK_LIST, svykCast, svykCount, svykEase, svykFolk, svykGround, svykMix, svykRow, svykStand, svykThrough, svykTruck, svykTruckShade, svykWay } from "./svykit.ts";

const SVYA_V = 8.5, SVYA_S = 0.17, SVYA_K = 3.7;   // m/s, the truck; the little street's scale; how many times nearer the truck counts as
const SVYA_DEEP = 6, SVYA_WIDE = 6.5, SVYA_HALF = 3, SVYA_SPRING = 3.5, SVYA_WHITE = 0xe0d9c8, SVYA_GLASS = 0x39434a;   // the gatehouse at full scale (m): from front to back, half its front, half its arch, and the height the arch curves from
// The hollow: the height of the ground at x. It falls evenly from the gate, is level at the bottom and rises again to the next street.
const SVYA_FALL = 0.165, SVYA_LOW = 24, SVYA_UP = 66, SVYA_END = 78;
const svyaFloor = (x: number): number => {
  const slope = (u: number) => u <= 0.2 ? 0 : u < 2 ? -SVYA_FALL * (u - 0.2) / 1.8 : u < 15 ? -SVYA_FALL : u < SVYA_LOW ? -SVYA_FALL * (SVYA_LOW - u) / (SVYA_LOW - 15) : 0;
  const c = Math.min(x, SVYA_LOW), n = 96; let y = 0; if (c > 0) for (let i = 0; i < n; i++) y += slope(c * (i + 0.5) / n) * c / n; if (x <= SVYA_LOW) return y;
  const u = Math.min(1, (x - SVYA_LOW) / (SVYA_UP - SVYA_LOW)); return y * (1 - u * u * (3 - 2 * u));
};
const svyaSink = (o: THREE.Object3D) => o.traverse((m) => { if (!(m instanceof THREE.Mesh) || m instanceof THREE.BatchedMesh) return; const p = m.geometry.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + svyaFloor(p.getX(i))); });

// ---- The truck's depth ----
const SVYA_NEAR = { value: 1 };
function svyaNear(m: THREE.Material) {
  if (m.userData.svya) return; m.userData.svya = true; const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uSvyaNear = SVYA_NEAR; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSvyaNear;").replace("#include <project_vertex>", "#include <project_vertex>\ngl_Position = projectionMatrix * vec4(mvPosition.xyz / uSvyaNear, 1.0);"); };
  m.customProgramCacheKey = () => key() + "|svya"; m.needsUpdate = true;
}

// ---- The little street ----
// The gatehouse at full scale, its front at x = 0 and its middle at z = 0.
export function svyaGate(b: Batch) {
  const D = SVYA_DEEP, W = SVYA_WIDE, H = SVYA_HALF, S = SVYA_SPRING, wall = 0x93503f, floor = 7.1, top = 10.4;
  for (const k of [-1, 1]) b.span(0, 0, Math.min(k * H, k * W), D, top, Math.max(k * H, k * W), wall);
  const n = 20; for (let i = 0; i < n; i++) { const z0 = -H + 2 * H * i / n, z1 = -H + 2 * H * (i + 1) / n, r = Math.max(Math.abs(z0), Math.abs(z1)); b.span(0, S + Math.sqrt(Math.max(0, H * H - r * r)), z0, D, top, z1, wall); }
  for (const [x, o] of [[0, -1], [D, 1]] as const) {
    const box = (z0: number, z1: number, y0: number, y1: number, o0: number, o1: number, c: number) => b.span(Math.min(x + o * o0, x + o * o1), y0, z0, Math.max(x + o * o0, x + o * o1), y1, z1, c);
    const win = (z: number, y: number, w: number, h: number) => { box(z - w / 2 - 0.14, z + w / 2 + 0.14, y - 0.05, y + h + 0.14, 0, 0.05, SVYA_WHITE); box(z - w / 2, z + w / 2, y, y + h, 0.05, 0.09, SVYA_GLASS); box(z - 0.05, z + 0.05, y, y + h, 0.09, 0.15, SVYA_WHITE); box(z - w / 2, z + w / 2, y + h / 2 - 0.05, y + h / 2 + 0.05, 0.09, 0.15, SVYA_WHITE); box(z - w / 2 - 0.22, z + w / 2 + 0.22, y - 0.17, y - 0.02, 0, 0.18, SVYA_WHITE); };
    for (let i = 0; i < 15; i++) { const a = Math.PI * (i + 0.5) / 15, R = H + 0.27; b.boxR(x + o * 0.09, S + Math.sin(a) * R, Math.cos(a) * R, 0.5, 0.62, R * Math.PI / 15 * 1.06, i === 7 ? 0xf0e9da : i % 2 ? 0xcdc5b2 : SVYA_WHITE, Math.PI / 2 - a, 0, 0); }
    for (const k of [-1, 1]) { const z = k * (H + 0.27); for (let i = 0; i < 6; i++) { const e = i % 2 ? 0.27 : 0.4, m = z + (i % 2 ? 0 : k * 0.13); box(m - e, m + e, S * i / 6, S * (i + 1) / 6 - 0.03, -0.1, 0.32, i % 2 ? 0xcdc5b2 : SVYA_WHITE); } box(Math.min(k * H, k * W), Math.max(k * H, k * W), 0, 0.6, 0, 0.07, shade(wall, 0.7)); }
    box(-W, W, floor - 0.25, floor, 0, 0.12, SVYA_WHITE); for (const z of [-5, -2.5, 0, 2.5, 5]) win(z, floor + 0.65, 1.15, 1.85); win(o * 5, 1.2, 1.2, 1.95); win(-5, 4.6, 1.1, 1.5); win(5, 4.6, 1.1, 1.5);
    const d = -o * 5; box(d - 0.75, d + 0.75, 0, 2.95, 0, 0.1, SVYA_WHITE); box(d - 0.56, d + 0.56, 0, 2.7, 0.1, 0.16, 0x26362f);
  }
  b.span(-0.4, top, -W - 0.4, D + 0.4, top + 0.32, W + 0.4, SVYA_WHITE); const y = top + 0.32, up = 2.3; for (const [s, x0] of [[-1, -0.35], [1, D + 0.35]] as const) for (let i = 0; i < 4; i++) { const a = svykMix(x0, D / 2, i / 4), c = svykMix(x0, D / 2, (i + 1) / 4), u = y + up * i / 4, v = y + up * (i + 1) / 4, q = shade(0x4b5057, i % 2 ? 0.93 : 1.07), N: [number, number, number] = [s * up, D / 2, 0]; b.tri(a, u, -W, a, u, W, c, v, W, q, N); b.tri(a, u, -W, c, v, W, c, v, -W, q, N); }
  for (const k of [-1, 1]) { b.tri(-0.35, y, k * W, D + 0.35, y, k * W, D / 2, y + up, k * W, wall, [0, 0, k]); b.box(D / 2, y + up, k * (W - 0.55), 1.9, 2, 0.9, 0x86695a); b.box(D / 2, y + up + 1, k * (W - 0.55), 2.1, 0.16, 1.1, SVYA_WHITE); for (const x of [-0.6, 0, 0.6]) b.cyl(D / 2 + x, y + up + 1.35, k * (W - 0.55), 0.16, 0.6, 0x8d5f4c, 7); }
  b.box(D / 2, y + up, 0, 0.3, 0.16, 2 * W, 0x6d747c);
}
// The gatehouse and the terrace on each side of it, across the road from one row of the real houses to the other.
function svyaLittle(ctx: ViewCtx, end: number): THREE.Group {
  const root = new THREE.Group(), gate = new Batch(), row = new Batch(), far = end / SVYA_S; svyaGate(gate);
  for (const k of [-1, 1]) svykRow(row, k > 0 ? SVYK_LIST : [...SVYK_LIST].reverse(), 0, k * SVYA_WIDE, 0, k * far, "-x", { d: 6.4, ends: ["party", "gap"] });
  for (const [b, m] of [[gate, ctx.mats.solid], [row, ctx.mats.facade()]] as const) { const e = b.build(m)!; e.geometry.scale(SVYA_S, SVYA_S, SVYA_S); e.frustumCulled = false; root.add(e); }
  return root;
}
// ---- The real streets, and the common in the hollow between them ----
const SVYA_X0 = -150, SVYA_X1 = 270;
function svyaTown(ctx: ViewCtx): THREE.Group {
  const root = new THREE.Group(), town = new THREE.Group(), G = CURB_H, A = SVYA_X0, B = SVYA_X1, E = SVYA_END, b = new Batch(), wet = 0.72, X: number[] = [A, -110, -70, -30, 0]; for (let x = 2; x < SVYA_UP; x += 2) X.push(x); X.push(SVYA_UP, E, 120, 160, 200, 240, B);
  const floors: number[][] = []; for (let i = 0; i + 1 < X.length; i++) floors.push([X[i], -6, X[i + 1], 6, 0], [X[i], -120, X[i + 1], -6, G], [X[i], 6, X[i + 1], 120, G]);
  const sh = new SvgrShade(floors), road: number[][] = [], walks: number[][] = [];
  for (let i = 0; i + 1 < X.length; i++) { const p = X[i], q = X[i + 1], open = p >= 0 && q <= E; road.push([p, -5.55, q, 5.55, 0], [p, -6, q, -5.55, 0, 0, wet], [p, 5.55, q, 6, 0, 0, wet]); for (const k of [-1, 1]) { walks.push(k < 0 ? [p, -9.4, q, -6, G] : [p, 6, q, 9.4, G]); for (const [u, v, y, c] of [[6, 6.3, G + 0.006, 0xc0baa9], ...[9.4, 25, 45, 70].map((u, j) => [u, [25, 45, 70, 120][j], G - 0.02, open ? 0x6a7558 : 0x6f695c])]) b.span(p, y - 0.3, Math.min(k * u, k * v), q, y, Math.max(k * u, k * v), c); } }
  svykGround(town, road, walks);
  const near = new Batch(), next = new Batch(), sides = new Batch(), turned = (n: number) => [...SVYK_LIST.slice(n), ...SVYK_LIST.slice(0, n)];
  for (const k of [-1, 1]) { const f = k < 0 ? "+z" : "-z"; svykRow(near, turned(k > 0 ? 4 : 0), 0, k * 9.4, A, k * 9.4, f); svykRow(next, turned(k > 0 ? 7 : 2), E, k * 9.4, B, k * 9.4, f); svykRow(sides, turned(k > 0 ? 1 : 5), E, k * 20, E, k * 100, "-x"); svykRow(near, SVYK_BACK, -11, k * 34, A, k * 34, f, { d: 9, done: ["far"] }); svykRow(near, turned(3), 0, k * 21, 0, k * 90, "+x"); svykCast(sh, [[A, 0, k * 9.4], [A, 8, k * 9.4], [0, 8, k * 9.4], [0, 0, k * 9.4]]); svykCast(sh, [[E, 0, k * 9.4], [E, 8, k * 9.4], [B, 8, k * 9.4], [B, 0, k * 9.4]]); }
  svykRow(sides, SVYK_LIST, B - 4, -40, B - 4, 40, "-x");
  for (let i = 0; i < 16; i++) for (const k of [-1, 1]) { const x = -136 + i * 25 + (k > 0 ? 9 : 0); if (x > -14 && x < 9) continue; (i + (k > 0 ? 1 : 0)) % 2 ? svgrTree(b, sh, x, k * 7.7, 6.4, 0.62, 0.35) : svgrLamp(b, sh, x, k * 7.6); }
  for (const k of [-1, 1]) for (const x of [-9, 3]) svgrLamp(b, sh, x, k * 7.6);
  for (let i = 0; i < 24; i++) { const x = 8 + hash2(i, 1) * 62, z = (i % 2 ? 1 : -1) * (17 + hash2(i, 2) * 50); svgrTree(b, sh, x, z, 6.5 + 2 * hash2(i, 3), 0.66, 0.35); } svgrBench(b, sh, 30, 11); svgrBench(b, sh, 46, -11);
  // The shadow of the little street, which is a wall as far as the light is concerned.
  svykCast(sh, [[0, 0, -9.2], [0.5, 1.35, -9.2], [1, 0, -9.2], [0, 0, 9.2], [0.5, 1.35, 9.2], [1, 0, 9.2]]);
  town.add(b.build(ctx.mats.solid, 0)!, ...sh.build(SVGR_SHADE)); for (const q of [near, next, sides]) town.add(q.build(ctx.mats.facade())!); svyaSink(town); root.add(town, svgrSkyDome()); return root;
}

// ---- The bend ----
// The road of the take in which the truck comes back: out along one side of a strip of garden, round a half circle at the bottom of the hollow, and home along the other side, where the little street stands across it.
const SVYA_BX = 30, SVYA_BR = 11, SVYA_ROAD = 5, SVYA_WALK = 8.2, SVYA_WEST = -150;   // m: the x where the bend begins, its radius, half the road, the pavement's outer edge from the road's middle, and how far the road goes back
const SVYA_ARC = Math.PI * SVYA_BR, SVYA_LEG = SVYA_BX - SVYA_WEST;
// The place `s` metres along the road's middle and `o` metres to its right.
function svyaRoad(s: number, o: number): [x: number, z: number] {
  if (s <= SVYA_LEG) return [SVYA_WEST + s, SVYA_BR * 2 + o]; const q = s - SVYA_LEG; if (q >= SVYA_ARC) return [SVYA_BX - (q - SVYA_ARC), -o];
  const a = q / SVYA_BR; return [SVYA_BX + Math.sin(a) * (SVYA_BR + o), SVYA_BR + Math.cos(a) * (SVYA_BR + o)];
}
const SVYA_CUTS = (() => { const S: number[] = []; for (let x = SVYA_WEST; x < -4; x += 20) S.push(x - SVYA_WEST); for (let x = 0; x < SVYA_BX; x += 2) S.push(x - SVYA_WEST); const n = 26; for (let i = 0; i < n; i++) S.push(SVYA_LEG + SVYA_ARC * i / n); return [...S, ...S.slice(0, -n).reverse().map((s) => 2 * SVYA_LEG + SVYA_ARC - s)].sort((a, b) => a - b).concat(SVYA_LEG + SVYA_ARC).sort((a, b) => a - b); })();
// A strip of ground along the road from o0 to o1 to its right, at height y.
function svyaStrip(o0: number, o1: number, y: number, size: number, shadeOf = 1): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], ink: number[] = [];
  for (let i = 0; i + 1 < SVYA_CUTS.length; i++) { const [s, e] = [SVYA_CUTS[i], SVYA_CUTS[i + 1]], P = [[s, o0], [e, o0], [e, o1], [s, o1]]; for (const k of [0, 2, 1, 0, 3, 2]) { const [q, o] = P[k], [x, z] = svyaRoad(q, o); pos.push(x, y, z); nrm.push(0, 1, 0); uv.push(o / size, q / size); ink.push(shadeOf, shadeOf, shadeOf); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(ink, 3)); return g;
}
function svyaBend(ctx: ViewCtx): THREE.Group {
  const root = new THREE.Group(), town = new THREE.Group(), G = CURB_H, A = SVYA_WEST, E = 84, Z = SVYA_BR * 2, R = SVYA_ROAD, W = SVYA_WALK, front = W + 0.4, b = new Batch(), X: number[] = [A, -110, -70, -30, 0]; for (let x = 2; x <= SVYA_UP; x += 2) X.push(x); X.push(E);
  const floors: number[][] = []; for (let i = 0; i + 1 < X.length; i++) { const [p, q] = [X[i], X[i + 1]], cut = q <= SVYA_BX; if (!cut) floors.push([p, -120, q, 140, G]); else for (const [u, v, y] of [[-120, -R, G], [-R, R, 0], [R, Z - R, G], [Z - R, Z + R, 0], [Z + R, 140, G]]) floors.push([p, u, q, v, y]); }
  const sh = new SvgrShade(floors), pave = new THREE.Group(); svykGround(pave, [[0, 0, 1, 1, 0]], [[0, 0, 1, 1, 0]]); const [setts, flags] = pave.children.map((m) => (m as THREE.Mesh).material as THREE.Material), lay = (g: THREE.BufferGeometry, m: THREE.Material) => town.add(new THREE.Mesh(g, m));
  lay(svyaStrip(-R + 0.4, R - 0.4, 0, 6), setts); const plain = (c: number) => new THREE.MeshLambertMaterial({ color: c }), grass = plain(0x6a7558), kerb = plain(0xc0baa9), GR = G - 0.01;
  for (const k of [-1, 1]) { const strip = (u: number, v: number, y: number, size: number, q = 1) => svyaStrip(Math.min(k * u, k * v), Math.max(k * u, k * v), y, size, q); lay(strip(R - 0.4, R, 0, 6, 0.72), setts); lay(strip(R + 0.28, W, G, 5.4), flags); lay(strip(R, R + 0.3, G + 0.005, 1), kerb); }
  lay(svyaStrip(-SVYA_BR, -W, GR, 1), grass); for (const [u, v] of [[W, 18], [18, 30], [30, 48], [48, 72], [72, 110]]) lay(svyaStrip(u, v, GR, 1), grass);
  // (The kerbs' upright faces.)
  { const pos: number[] = [], nrm: number[] = []; for (const k of [-1, 1]) for (let i = 0; i + 1 < SVYA_CUTS.length; i++) { const [x0, z0] = svyaRoad(SVYA_CUTS[i], k * R), [x1, z1] = svyaRoad(SVYA_CUTS[i + 1], k * R), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1; for (const [x, y, z] of [[x0, 0, z0], [x1, 0, z1], [x1, G, z1], [x0, 0, z0], [x1, G, z1], [x0, G, z0]]) { pos.push(x, y, z); nrm.push(k * dz / l, 0, -k * dx / l); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); lay(g, new THREE.MeshLambertMaterial({ color: 0xa9a393, side: THREE.DoubleSide })); }
  const near = new Batch(), sides = new Batch(), turned = (n: number) => [...SVYK_LIST.slice(n), ...SVYK_LIST.slice(0, n)];
  svykRow(near, turned(4), 0, -front, A, -front, "+z"); svykRow(near, turned(7), 0, Z + front, A, Z + front, "-z"); svykRow(near, SVYK_BACK, -11, -34, A, -34, "+z", { d: 9, done: ["far"] }); svykRow(near, SVYK_BACK, -11, Z + 34, A, Z + 34, "-z", { d: 9, done: ["far"] });
  svykRow(near, turned(3), 0, -21, 0, -90, "+x"); svykRow(near, turned(5), 0, Z + 21, 0, Z + 90, "+x"); svykRow(sides, turned(1), E, -100, E, 120, "-x"); svykRow(near, SVYK_LIST, A + 6, -50, A + 6, 70, "+x");
  svykCast(sh, [[A, 0, Z + front], [A, 8, Z + front], [0, 8, Z + front], [0, 0, Z + front]]);
  const put = (s: number, o: number, tree: boolean) => { const [x, z] = svyaRoad(s, o); tree ? svgrTree(b, sh, x, z, 6.4, 0.62, 0.35) : svgrLamp(b, sh, x, z); };
  for (let i = 0; i < 40; i++) { const s = 6 + i * 10.6, home = s > SVYA_LEG + SVYA_ARC, x = svyaRoad(s, 0)[0]; if (home && x > -14 && x < 12) continue; if (s < 2 * SVYA_LEG + SVYA_ARC - 4) put(s, W - 1.1, i % 2 === 0); }
  for (let x = -140; x < -34; x += 13) svgrTree(b, sh, x, SVYA_BR, 6.8, 0.62, 0.35);
  for (let i = 0; i < 26; i++) { const x = 6 + hash2(i, 1) * 70, z = i % 2 ? Z + 18 + hash2(i, 2) * 50 : -16 - hash2(i, 2) * 50; svgrTree(b, sh, x, z, 6.5 + 2 * hash2(i, 3), 0.66, 0.35); } for (const z of [-4, 6, 17, 29]) svgrTree(b, sh, 62 + (z & 3) * 2, z, 7.4, 0.66, 0.35);
  const end = SVYA_WALK - 0.2; svykCast(sh, [[0, 0, -end], [0.5, 1.35, -end], [1, 0, -end], [0, 0, end], [0.5, 1.35, end], [1, 0, end]]);
  town.add(b.build(ctx.mats.solid, 0)!, ...sh.build(SVGR_SHADE)); for (const q of [near, sides]) town.add(q.build(ctx.mats.facade())!); svyaSink(town); root.add(town, svgrSkyDome()); return root;
}

// ---- The take ----
// The keys give the camera's place and its aim in the street's own metres.
// `from`: the truck's rear axle at the start (m). `back`: the truck comes the other way, up out of the hollow. The first and last keys lie outside the clip, so that the camera is already moving when it starts.
interface SvyaTake { from: number; v?: number; back?: boolean; bend?: boolean; keys: SvykKey[] }
const SVYA_TC = 9.1;   // s: when the truck's rear axle is at x = 22.5 on its way back, as its nose comes into the gate
const SVYA_TAKES: Record<string, SvyaTake> = {
  // The truck drives out and round the bend, while the camera cuts across the garden, comes down before the little street, and lets the truck come through it and past.
  bend: { from: 0, bend: true, keys: [[-2, -34, 12.6, 24.6, 0, 0, 17, 49], [0, -18.5, 11.2, 23.2, 15, 0, 12.5, 48], [2.6, -14.5, 9.6, 17, 19, 0, 6.6, 47], [5.4, -11.5, 5.4, 7.5, 16, 0, 2.4, 46], [8.2, -6.4, 1.05, 0.8, 3, 1.1, 0, 39], [SVYA_TC + 0.6, -6, 0.85, 0.5, 3, 1.15, 0, 38], [SVYA_TC + 1.7, -6, 0.9, 0.75, 3, 1.25, 0, 39], [SVYA_TC + 2.9, -8.2, 3.6, 4.6, -4, 1.5, 0, 46], [SVYA_TC + 3.8, -10, 6, 5, -14, 1.4, -0.4, 48], [SVYA_TC + 6.4, -19, 13, -2.4, -56, 0, -1, 50], [SVYA_TC + 8.4, -36, 13, -2.4, -73, 0, -1, 50]] },
  // Behind the truck: down with it towards the brow, on slowly while it draws away, and up over the little street.
  sink: { from: -30, v: 8, keys: [[-2, -58.7, 12.5, 2.8, -23, 0, 1, 50], [0, -42.7, 11, 2.2, -7, 0, 0.8, 49], [1.4, -31, 7.8, 1.3, -1, 0.6, 0.3, 46], [3.75, -13, 2.1, 0, 3, 1.3, 0, 40], [5.2, -5.8, 0.88, 0, 3, 1.2, 0, 36], [6.7, -4.6, 0.7, 0, 3, 1.25, 0, 36], [7.8, -5.2, 2.6, 0.5, 5, -0.2, 0, 42], [8.9, -5.2, 6.6, 1.4, 5, -2, 0, 48], [10.2, 4, 10, 2.4, 34, -3, 0, 49], [15.2, 78.9, 13, 3, 115.4, 0, 1.5, 50], [16.4, 88.5, 13, 3, 125, 0, 1.5, 50], [18, 101.3, 13, 3, 137.8, 0, 1.5, 50]] },
  // The same from the right-hand pavement, coming into line with the gate only as the truck reaches it.
  side: { from: -30, v: 8, keys: [[-2, -58.7, 12.5, 2.8, -23, 0, 1, 50], [0, -42.7, 11, 3, -7, 0, 0.8, 49], [1.4, -30, 6.5, 5.6, -1, 0.8, 0.3, 46], [3.75, -11, 1.9, 4.6, 3, 1.3, 0, 42], [5.1, -6, 0.9, 0.3, 3, 1.2, 0, 38], [6.7, -4.6, 0.7, 0, 3, 1.25, 0, 36], [7.8, -5.2, 2.6, 0.5, 5, -0.2, 0, 42], [8.9, -5.2, 6.6, 1.4, 5, -2, 0, 48], [10.2, 4, 10, 2.4, 34, -3, 0, 49], [15.2, 78.9, 13, 3, 115.4, 0, 1.5, 50], [16.4, 88.5, 13, 3, 125, 0, 1.5, 50], [18, 101.3, 13, 3, 137.8, 0, 1.5, 50]] },
  // The truck comes the other way, and the camera goes on ahead of it over the little street and turns to see it come out.
  meet: { from: 75, v: 8, back: true, keys: [[-2, 103.7, 13, -3, 67, 0, -1.5, 50], [0, 87.7, 13, -1, 51, 0, -1, 50], [2, 58, 9, 6, 20, 0, 1, 48], [4, 16, 5, 6, 3, 1, 2, 46], [5.2, -3, 3.4, 5, 2, 1, 0, 46], [6.4, -5.6, 0.9, 0.4, 3, 1.2, 0, 38], [7.8, -5.2, 0.75, 0.2, 3, 1.25, 0, 38], [9, -7, 2.4, 4.6, 0, 1.4, 0, 44], [10.4, -9, 6, 5, -14, 1.4, 0, 48], [13.4, -19.5, 13, -3, -56, 0, -1.5, 50], [16.4, -43.5, 13, -3, -80, 0, -1.5, 50], [18, -56.3, 13, -3, -92.8, 0, -1.5, 50]] },
};
const svyaSubject: Subject = {
  about: `a gatehouse as high as a man's chest that the truck drives through: move=${Object.keys(SVYA_TAKES).join(", ")} (the last three were tried and turned down); cam=above looks on from high up, cam=beside stands by the gate; plain=1 leaves the truck's depth alone`,
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); svgrMaterials(ctx);
    const root = new THREE.Group(), count = svykCount(ctx, "svyarch"), take = SVYA_TAKES[p.move ?? "bend"]; root.add(take.bend ? svyaBend(ctx) : svyaTown(ctx), svyaLittle(ctx, take.bend ? SVYA_WALK - 0.2 : 9.2));
    // (Round the bend the truck keeps to the right of the road, and moves to its middle for the gate.)
    const lane = Array.from({ length: 260 }, (_, i): [number, number] => { const s = i * 1.5, home = s - SVYA_LEG - SVYA_ARC, x = SVYA_BX - home; return svyaRoad(s, home < 0 ? 2.7 : 2.7 * svykEase(Math.abs(x - 0.5) / 34)); });
    const way = svykWay(lane), at0 = way.near(22.5, -2.6), T = svykTruck(take.bend ? way : svykWay(take.back ? [[300, 0], [0, 0], [-300, 0]] : [[-300, 0], [0, 0], [40, 0], [70, 0.8], [90, 2.2], [110, 3], [400, 3]])), tilt = new THREE.Group(); T.truck.root.add(svykTruckShade(SVGR_SHADE.clone())); tilt.add(T.truck.root); root.add(tilt);
    const folk = svykFolk(ctx, [{ look: svpeMan(0x1c1e24), way: [[-140, 7.6], [-1, 7.6]], pace: 1.3, from: 50 }, { look: svpeWoman(0x5a2a28, 0x3a2e30), way: [[-10, -8.4], [-140, -8.4]], pace: 1.2, from: 20, size: 0.96 }, { look: svpeMan(0x2a2c32), way: [[85, 8], [200, 8]], pace: 1.2, from: 8 }, { look: svpeWoman(0x26303a, 0x2c3238), way: [[200, -7.9], [85, -7.9]], pace: 1.2, from: 60 }]); root.add(folk.mesh);
    const still = new Batch(); svykStand(still, -0.9, 2.5, Math.PI / 2 + 0.5, 0x23252b, 0); root.add(still.build(ctx.mats.solid)!);
    let now = 0;
    const axis = new THREE.Vector3(), foot = new THREE.Vector3(), place = (t: number) => svykThrough(take.keys, t), dir = take.back ? -1 : 1, speed = take.v ?? SVYA_V, truckX = (t: number) => take.from + dir * speed * t;
    return {
      root, focus: new THREE.Vector3(0, 1, 0), size: 10, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        now = t; const d = take.bend ? at0 + speed * (t - SVYA_TC) : 300 + dir * truckX(t); T.pose(d, t, speed); folk.frame(t);
        // (The truck is tilted about its rear axle's foot to stand on the slope.)
        const { x, z } = T.truck.root.position, yaw = T.truck.root.rotation.y, hx = Math.cos(yaw), hz = -Math.sin(yaw), a = svyaFloor(x), r = Math.atan2(svyaFloor(x + hx * 4) - a, 4);
        tilt.quaternion.setFromAxisAngle(axis.set(-hz, 0, hx), r); foot.set(x, 0, z).applyQuaternion(tilt.quaternion); tilt.position.set(x - foot.x, a - foot.y, z - foot.z);
        const [ex] = place(t), gate = -ex, near = p.plain ? 1 : SVYA_K; SVYA_NEAR.value = gate <= 0 ? 1 : hx < 0 ? (x - 5.2 - ex > 0.5 * near && x < SVYA_BX ? near : 1) : x + 5.2 > -1 && (x - 1.8 - ex) / near < gate + 1.2 ? near : 1;
        T.truck.root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; o.frustumCulled = false; for (const m of Array.isArray(o.material) ? o.material : [o.material]) svyaNear(m); });
        svgrLight(ctx, num(shot.params, "night", 0), ctx.scene); count(t);
      },
      camera(cam, shot) {
        cam.up.set(0, 1, 0); const still: number[] | undefined = { above: [-30, 34, 34, 8, 0, 0, 46], beside: [-9, 4.5, 11, 0, 1, 0, 40] }[shot.params.cam ?? ""];
        const [x, y, z, ax, ay, az, fov] = still ?? place(now); cam.position.set(x, y, z); cam.lookAt(ax, ay, az); cam.fov = fov; return true;
      },
    };
  },
};
export const SUBJECTS_SVYARCH: Record<string, Subject> = { svyarch: svyaSubject };
