// The shadow that carries, a subject of the viewer (tools/view.ts): a viaduct over the sands has a stretch missing, and the truck crosses it on the viaduct's own shadow.
//   make view VIDEO=1 VIEW='svyshade cam=film secs=20'
//
// The sun is low, almost behind the truck and a little to its right, so the near half of the viaduct throws its shadow a long way ahead over the sands, to under the missing stretch.
// Whatever lies in the plane that holds the road and the sun has its shadow in that same plane. So from any place in that plane the shadow is seen in line with the road, and it fills the gap.
// From any other place it lies off to one side, on the ground, SVYS_H below. The eye's height in the plane is chosen so that the shadow, which is wider than the road and farther off, looks just as wide.
//
// Nothing is moved or scaled to make the join. The shadows on the ground are the true ones: the viaduct and everything on the sands are projected along the sun's light on to a map once (svysMap),
// and the truck's own shadow is worked out for each pixel from its box (SVYS_GLSL).
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { shade } from "../../src/colour.ts";
import { hash2 } from "../../src/rng.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svykCount, svykFlat, svykHouse, svykMeet, svykPerson, svykSky, svykThrough, svykTruck } from "./svykit.ts";
import type { SvykKey, SvykPlot } from "./svykit.ts";

const SVYS_H = 10, SVYS_GAP = 30, SVYS_V = 9, SVYS_LANE = 1.5;   // m: the road above the sands, the missing stretch (x from 0 to it); m/s; m: the truck's middle from the road's
const SVYS_SUN = [5.5, -1] as const;   // how far the light goes along x and z for each metre that it falls
const SVYS_B = 3.7, SVYS_DEEP = 3.2;   // m: half the viaduct's width, and its girder's depth
const SVYS_T0 = 8;   // s: when the truck's middle is at the edge of the gap
const SVYS_BANK = 58;   // m: the x of the far bank's wall, whose top is the road's height
const SVYS_TURN = [0.87, 0.87], SVYS_BENDS = [[-88, -48], [40, 78]];   // rad: how far the road bends before the gap and after it, and between which metres of the way
const SVYS_INK = { stone: 0xa9a294, dark: 0x8d877a, cap: 0xbdb6a6, road: 0x7b7672, cut: 0x59544f, sand: 0xe0cfa9, wet: 0xc2b89c, flag: 0xc4bca8 };
// The eye's place in the plane of the road and the sun from which the shadow is as wide as the road, from the road's middle.
const SVYS_WIDE = SVYS_DEEP / 2 / SVYS_B, SVYS_EYE = { y: SVYS_H / SVYS_WIDE, z: (SVYS_H - SVYS_DEEP / 2) / SVYS_WIDE };

// ---- The way ----
// The road's middle and its heading, by the metre: straight from -48 to 40, and bent before and after that.
const svysWay = (() => {
  const ease = THREE.MathUtils.smoothstep, head = (a: number) => -SVYS_TURN[0] * (1 - ease(a, ...(SVYS_BENDS[0] as [number, number]))) - SVYS_TURN[1] * ease(a, ...(SVYS_BENDS[1] as [number, number]));
  const D = 0.25, up = [[0, 0]], down = [[0, 0]]; for (const [list, k] of [[up, 1], [down, -1]] as const) for (let i = 0; i < 1400; i++) { const q = list[i], h = head(k * (i + 0.5) * D); list.push([q[0] + k * D * Math.cos(h), q[1] + k * D * Math.sin(h)]); }
  return (a: number, side = 0) => { const L = a < 0 ? down : up, s = Math.abs(a) / D, i = Math.min(L.length - 2, Math.floor(s)), f = s - i, h = head(a), x = L[i][0] + (L[i + 1][0] - L[i][0]) * f, z = L[i][1] + (L[i + 1][1] - L[i][1]) * f; return { x: x - Math.sin(h) * side, z: z + Math.cos(h) * side, h }; };
})();

// ---- The viaduct ----
// The deck between two metres of the way, drawn as strips of its cross-section. Its girder thins to a sill at the end `thin`, whose face looks towards the camera.
function svysDeck(b: Batch, a0: number, a1: number, thin?: number) {
  const I = SVYS_INK, B = SVYS_B, r = B - 0.22, n = Math.ceil((a1 - a0) / 2), P = (a: number, side: number, y: number) => { const q = svysWay(a, side); return [q.x, y, q.z] as const; };
  const deep = (a: number) => thin === undefined ? SVYS_DEEP : 0.5 + (SVYS_DEEP - 0.5) * THREE.MathUtils.smoothstep(Math.abs(a - thin), 0, 9);
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, c = a0 + (a1 - a0) * (i + 1) / n, h = svysWay((a + c) / 2).h, N = [-Math.sin(h), Math.cos(h)];
    const strip = (s0: number, y0: number, s1: number, y1: number, ink: number, f: [number, number, number], ya = y0, yb = y1) => { const p = P(a, s0, y0), q = P(c, s0, ya), u = P(c, s1, yb), v = P(a, s1, y1); b.tri(...p, ...q, ...u, ink, f); b.tri(...p, ...u, ...v, ink, f); };
    strip(-r, 0, r, 0, I.road, [0, 1, 0]);
    for (const k of [-1, 1]) {
      const out: [number, number, number] = [N[0] * k, 0, N[1] * k], inn: [number, number, number] = [-out[0], 0, -out[2]];
      strip(k * r, 0, k * r, 0.1, I.cap, inn); strip(k * r, 0.1, k * B, 0.1, I.cap, [0, 1, 0]); strip(k * B, -deep(a), k * B, 0.1, I.stone, out, -deep(c));
      // The railing, whose rails are thick enough to throw a line of shadow.
      for (const [y, w] of [[1.05, 0.07], [0.58, 0.045]]) { const e = B - 0.1; strip(k * (e + w), y - w, k * (e + w), y + w, 0x2f3337, out); strip(k * (e - w), y - w, k * (e - w), y + w, 0x2f3337, inn); strip(k * (e - w), y + w, k * (e + w), y + w, 0x3b4044, [0, 1, 0]); }
      const m = svysWay(a, k * (B - 0.1)); b.box(m.x, 0.6, m.z, 0.12, 1, 0.12, 0x2f3337, -m.h);
    }
    strip(-B, -deep(a), B, -deep(a), I.dark, [0, -1, 0], -deep(c), -deep(c));
  }
  for (const [a, k] of [[a0, -1], [a1, 1]]) {
    const h = svysWay(a).h, f: [number, number, number] = [Math.cos(h) * k, 0, Math.sin(h) * k], face = (s0: number, s1: number, y0: number, y1: number, ink: number) => { b.tri(...P(a, s0, y0), ...P(a, s1, y0), ...P(a, s1, y1), ink, f); b.tri(...P(a, s0, y0), ...P(a, s1, y1), ...P(a, s0, y1), ink, f); };
    face(-B, B, -deep(a), 0.1, I.cut);
  }
}
function svysPier(b: Batch, a: number) {
  const q = svysWay(a), H = SVYS_H, I = SVYS_INK; b.box(q.x, -SVYS_DEEP - 0.35, q.z, 2.4, 0.7, 7, I.cap, -q.h); b.box(q.x, (-SVYS_DEEP - H) / 2, q.z, 1.5, H - SVYS_DEEP, 5.6, I.stone, -q.h); b.box(q.x, -H + 0.5, q.z, 2.6, 1.4, 6.8, I.dark, -q.h);
}
function svysLamp(b: Batch, a: number, k: number) {
  const q = svysWay(a, k * (SVYS_B + 0.1)), I = 0x2b3034; b.cyl(q.x, 2.6, q.z, 0.09, 4, I, 6); b.box(q.x, 4.9, q.z, 0.46, 0.62, 0.46, 0xd8d2bc); b.cone(q.x, 5.4, q.z, 0.46, 0.4, I, 4, 0, Math.PI / 4);
}

// ---- The shadows ----
// A map lies on the level y. One is for the sands and the bank's wall, and one for the streets on the bank.
interface SvysMapAt { y: number; x0: number; z0: number; x1: number; z1: number; w: number; h: number }
const SVYS_MAP: SvysMapAt = { y: -SVYS_H, x0: -150, z0: -130, x1: 118, z1: 70, w: 2048, h: 1024 }, SVYS_MAP2: SvysMapAt = { y: 0, x0: 50, z0: -260, x1: 290, z1: 110, w: 1024, h: 1024 };
// The shadows on a map's level, 1 where the light is kept off: every triangle of the batches projected along the light, and softened by a pixel.
function svysMap(from: Batch[], M: SvysMapAt): THREE.DataTexture {
  const D = new Uint8Array(M.w * M.h), kx = M.w / (M.x1 - M.x0), kz = M.h / (M.z1 - M.z0);
  for (const b of from) {
    const { pos, count } = b.view(); for (let i = 0; i < count * 3; i += 9) {
      const X: number[] = [], Z: number[] = []; for (let j = 0; j < 9; j += 3) { const y = pos[i + j + 1] - M.y; X.push((pos[i + j] + SVYS_SUN[0] * y - M.x0) * kx); Z.push((pos[i + j + 2] + SVYS_SUN[1] * y - M.z0) * kz); }
      for (let r = Math.max(0, Math.ceil(Math.min(...Z) - 0.5)); r <= Math.min(M.h - 1, Math.max(...Z) - 0.5); r++) {
        let lo = 1e9, hi = -1e9; for (let j = 0; j < 3; j++) { const k = (j + 1) % 3, a = Z[j] - r - 0.5, c = Z[k] - r - 0.5; if (a * c > 0 || a === c) continue; const x = X[j] + (X[k] - X[j]) * a / (a - c); lo = Math.min(lo, x); hi = Math.max(hi, x); }
        for (let q = Math.max(0, Math.round(lo)); q < Math.min(M.w, Math.round(hi)); q++) D[r * M.w + q] = 255;
      }
    }
  }
  const E = new Uint8Array(D.length); for (let r = 1; r < M.h - 1; r++) for (let q = 1; q < M.w - 1; q++) { const o = r * M.w + q; let s = 0; for (const e of [-M.w, 0, M.w]) s += D[o + e - 1] + D[o + e] + D[o + e + 1]; E[o] = s / 9; }
  const t = new THREE.DataTexture(E, M.w, M.h, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const svysUniforms = () => ({ uYsMap: { value: null as THREE.Texture | null }, uYsMap2: { value: null as THREE.Texture | null }, uYsTruck: { value: new THREE.Matrix4() }, uYsCargo: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uYsCab: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uYsShade: { value: new THREE.Vector3(0.265, 0.3, 0.41) } });
type SvysUniforms = ReturnType<typeof svysUniforms>;
const svysF = (v: number) => v.toFixed(4);
const SVYS_GLSL = /* glsl */`
uniform sampler2D uYsMap, uYsMap2; uniform mat4 uYsTruck; uniform vec3 uYsCargo[2]; uniform vec3 uYsCab[2]; uniform vec3 uYsShade; varying vec3 vYs;
const vec3 YS_TO = vec3(${svysF(-SVYS_SUN[0])}, 1.0, ${svysF(-SVYS_SUN[1])});
// How far the light's way to p goes through a box in the truck's frame, as a share that is 1 from 6 cm on.
float ysBox(vec3 p, vec3 d, vec3 lo, vec3 hi) { vec3 a = (lo - p) / d, b = (hi - p) / d, n = min(a, b), f = max(a, b); float s = max(max(n.x, n.y), max(n.z, 0.02)), e = min(f.x, min(f.y, f.z)); return smoothstep(0.0, 0.06, e - s); }
float ysTruck(vec3 p) { vec3 q = (uYsTruck * vec4(p, 1.0)).xyz, d = mat3(uYsTruck) * YS_TO; return max(ysBox(q, d, uYsCargo[0], uYsCargo[1]), ysBox(q, d, uYsCab[0], uYsCab[1])); }
// The shadow of all that stands still, at p on the sands, on the far bank's wall over them or on the bank.
float ysStill(vec3 p) { ${[SVYS_MAP, SVYS_MAP2].map((M, i) => `${i ? "" : "if (p.y < -0.5) "}{ vec2 g = p.xz + vec2(${svysF(SVYS_SUN[0])}, ${svysF(SVYS_SUN[1])}) * (p.y - ${svysF(M.y)}), u = (g - vec2(${svysF(M.x0)}, ${svysF(M.z0)})) / vec2(${svysF(M.x1 - M.x0)}, ${svysF(M.z1 - M.z0)}); return texture2D(uYsMap${i ? "2" : ""}, u).r; }`).join("\n  ")} }
`;
// The lit material of what the shadows fall on. `still`: it takes the still shadows as well as the truck's.
function svysLit(U: SvysUniforms, still: boolean): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vYs;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvYs = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + SVYS_GLSL).replace("#include <opaque_fragment>", `outgoingLight *= mix(vec3(1.0), uYsShade, max(ysTruck(vYs)${still ? ", ysStill(vYs)" : ", 0.0"}));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `svys${still}`; return m;
}

// ---- The sands and the far bank ----
// What lies and stands on the sands: people, posts, boats left by the tide, and a tree or two. Each throws its shadow, so all of them are in the map.
function svysSands(b: Batch) {
  const y = -SVYS_H, person = (x: number, z: number, c: number, turn: number) => { const q = new Batch(); svykPerson(q, false, c); q.scaleFrom(0, 1.17, 0, 0, 0); q.liftFrom(0, y); b.stamp(q.take(), x, 0, z, turn); };
  const P: [number, number, number][] = [[14, -27, 0x2f333a], [15.6, -28, 0x5a4a3f], [31, -31, 0x2f333a], [-22, -24, 0x3a3340], [44, -20, 0x494d3f], [6, 9, 0x2f333a], [27, 12, 0x5a4a3f], [28.4, 12.6, 0x2f333a], [47, 6, 0x3a3340], [-14, 17, 0x494d3f], [36, -52, 0x2f333a], [-34, -48, 0x2f333a]];
  P.forEach(([x, z, c], i) => person(x, z, c, hash2(i, 3) * 6.28));
  const boat = (x: number, z: number, turn: number, ink: number, k = 1) => { const q = new Batch(), S = [[-2.6, 0.75], [-1.2, 1.05], [0.6, 1.05], [2, 0.65], [3, 0.04]]; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const [a, w] = S[i], [c, v] = S[i + 1], f = [0, 0, s] as const; q.tri(a, 0.1, s * w * 0.5, c, 0.1, s * v * 0.5, c, 1, s * v, ink, [0, 0, s]); q.tri(a, 0.1, s * w * 0.5, c, 1, s * v, a, 1, s * w, ink, f); q.tri(a, 0.9, 0, c, 0.9, 0, c, 0.9, s * v * 0.94, shade(ink, 0.6)); q.tri(a, 0.9, 0, c, 0.9, s * v * 0.94, a, 0.9, s * w * 0.94, shade(ink, 0.6)); } q.box(-2.6, 0.55, 0, 0.1, 0.9, 1.5, ink); q.cyl(0.4, 3, 0, 0.11, 4.6, 0x4a3f34, 6); q.scaleFrom(0, k, 0, 0, 0); q.liftFrom(0, y); b.stamp(q.take(), x, 0, z, turn); };
  boat(22, 17, 0.5, 0x5d6a72); boat(33, -40, -0.4, 0x7a5a48, 1.2); boat(-30, -36, 2.4, 0x5b5f58); boat(46, -66, 0.9, 0x8a8272, 1.3); boat(50, 24, 1.8, 0x6b5148); boat(2, -58, 0.2, 0x5d6a72, 1.1);
  for (let i = 0; i < 16; i++) { b.cyl(-40 + i * 6, y + 0.8, -74 + Math.sin(i * 1.7) * 0.4, 0.16, 1.9, 0x5a5046, 6); if (i < 15) b.box(-37 + i * 6, y + 1.35, -74, 6, 0.1, 0.08, 0x5a5046); }
}
function svysGround(b: Batch) {
  const y = -SVYS_H, I = SVYS_INK; svykFlat(b, -400, -420, SVYS_BANK, 260, y, I.sand, 48);
  // Wet hollows, and the stream that the tide has left.
  const pool = (x: number, z: number, rx: number, rz: number, turn: number, ink = I.wet) => { const n = 18, c = Math.cos(turn), s = Math.sin(turn), at = (i: number) => { const a = i / n * Math.PI * 2, u = Math.cos(a) * rx, v = Math.sin(a) * rz * (0.8 + 0.2 * Math.sin(a * 3 + x)); return [x + u * c - v * s, y + 0.03, z + u * s + v * c] as const; }; for (let i = 0; i < n; i++) b.tri(x, y + 0.03, z, ...at(i), ...at(i + 1), ink); };
  pool(16, -44, 13, 2.6, 0.25); pool(-22, -31, 9, 1.8, -0.1); pool(40, 15, 9, 1.8, 0.4); pool(-6, 30, 14, 2.4, 0.1); pool(38, -86, 15, 3, -0.2); pool(-50, -62, 16, 2.6, 0.15);
  for (let i = 0; i < 40; i++) { const a = -330 + i * 10, z = -108 + 9 * Math.sin(i * 0.33), w = -108 + 9 * Math.sin((i + 1) * 0.33); if (a + 10 > SVYS_BANK) break; b.tri(a, y + 0.02, z, a + 10, y + 0.02, w, a + 10, y + 0.02, w + 9, 0x8d9794); b.tri(a, y + 0.02, z, a + 10, y + 0.02, w + 9, a, y + 0.02, z + 9, 0x8d9794); }
}
// The far bank: its wall, its quay, and a town of ordinary houses whose streets run on from the viaduct. A house that would cut into another is left out.
function svysTown(ctx: ViewCtx, wall: Batch, solid: Batch): Map<string, Batch> {
  const I = SVYS_INK, X = SVYS_BANK, H = SVYS_H, chunks = new Map<string, Batch>(), plots: SvykPlot[] = [];
  for (let z = -420; z < 260; z += 40) { wall.boxFaces(2, X + 0.5, -H / 2, z + 20, 1, H, 40, I.stone); solid.box(X + 0.3, 0.5, z + 20, 0.6, 1, 40, I.cap); }
  for (let z = -418; z < 260; z += 13) wall.boxFaces(2 | 16 | 32, X - 0.3, -H / 2 - 0.6, z, 0.7, H - 1.2, 1.4, I.stone);
  svykFlat(wall, X, -420, 700, 260, -0.03, I.flag, 60);
  // The road over the bank, on from the viaduct, between two kerbs. (The parapet is open where it passes.)
  const E = 66, L = 300; for (let a = E - 9; a < L; a += 3) for (const [s0, s1, ink, y] of [[-5, 5, I.road, 0.02], [-9.2, -5, 0xbab4a4, 0.06], [5, 9.2, 0xbab4a4, 0.06]] as const) { if (a < E + 14 && ink !== I.road) continue; const P = (q: number, s: number) => { const o = svysWay(q, s); return [Math.max(X, o.x), y, o.z] as const; }; wall.tri(...P(a, s0), ...P(a + 3, s0), ...P(a + 3, s1), ink); wall.tri(...P(a, s0), ...P(a + 3, s1), ...P(a, s1), ink); }
  const far = svysWay(120), ux = Math.cos(far.h), uz = Math.sin(far.h), nx = -uz, nz = ux, kinds = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "plainterrace"], walls = "rwupborwpu"; let n = 0, left = 0;
  // A row along the street's direction, its fronts `off` to the street's right and facing the way `to` across it, from u0 to u1 m past the point `far`.
  const row = (off: number, to: number, u0: number, u1: number, plain: boolean, dx = ux, dz = uz, ox = far.x, oz = far.z) => {
    const mx = -dz, mz = dx, W = 6.7; for (let u = u0; u + W <= u1; u += W) {
      const x = ox + dx * (u + W / 2) + mx * off, z = oz + dz * (u + W / 2) + mz * off, plot: SvykPlot = [x - mx * to * 5, z - mz * to * 5, dx, dz, W / 2, 5.1], far0 = Math.min(...[-1, 1].flatMap((i) => [-1, 1].map((j) => plot[0] + i * dx * W / 2 + j * mx * 5.1)));
      if (far0 < X + 8 || plots.some((q) => svykMeet(plot, q)) || svysNear(plot)) { left++; continue; }
      plots.push(plot); const key = `${Math.floor(x / 90)},${Math.floor(z / 90)}`, b = chunks.get(key) ?? new Batch(); chunks.set(key, b); const k = ++n;
      svykHouse(b, [plain ? "backrow" : kinds[Math.floor(hash2(k, 3) * 5)], walls[Math.floor(hash2(k, 7) * 10)], hash2(k, 9) < 0.35 ? 3 : 2, W - 0.04], x, z, mx * to, mz * to, ["gap", "gap"], 9.6);
    }
  };
  // Clear of the viaduct's road.
  const svysNear = (p: SvykPlot) => { for (let a = 50; a < 330; a += 4) { const q = svysWay(a), dx = q.x - p[0], dz = q.z - p[1], u = Math.max(0, Math.abs(dx * p[2] + dz * p[3]) - p[4]), v = Math.max(0, Math.abs(-dx * p[3] + dz * p[2]) - p[5]); if (Math.hypot(u, v) < 9.3) return true; } return false; };
  for (const s of [-1, 1]) for (const [u0, u1] of [[-34, 26], [38, 98], [110, 170]]) row(s * 9.5, -s, u0, u1, false);
  row(X + 14, -1, 70, 262, false, 0, -1, 0, 0); row(X + 14, -1, -150, -52, false, 0, -1, 0, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const [u0, u1] of [[-130, -46], [-34, 26], [38, 98], [110, 170]]) { row(s * (31 + i * 38), s, u0, u1, true); row(s * (46 + i * 38), -s, u0, u1, true); }
  for (let a = 82; a < 220; a += 17) for (const k of [-1, 1]) { const q = svysWay(a + k * 4, k * 6.6); solid.cyl(q.x, 2.3, q.z, 0.09, 4.6, 0x2b3034, 6); solid.box(q.x, 4.8, q.z, 0.46, 0.62, 0.46, 0xd8d2bc); solid.cone(q.x, 5.3, q.z, 0.46, 0.4, 0x2b3034, 4, 0, Math.PI / 4); }
  { const q = new Batch(); [[62, 9], [63, 10.2], [66, 24], [64, -14], [63, -27], [84, -10], [104, -34], [96, -38]].forEach(([x, z], i) => { const o = new Batch(); svykPerson(o, false, [0x2f333a, 0x5a4a3f, 0x3a3340][i % 3]); o.scaleFrom(0, 1.17, 0, 0, 0); q.stamp(o.take(), x, 0, z, hash2(i, 8) * 6.28); }); solid.stamp(q.take(), 0, 0, 0, 0); for (let z = -160; z < 100; z += 9) solid.cyl(X + 2.4, 0.4, z, 0.22, 0.8, 0x2f3337, 8); }
  ctx.sys.log(`svyshade: ${plots.length} houses, and ${left} left out`); return chunks;
}

// ---- The camera ----
// Its places are offsets from the truck's middle on the way, in the scene's own axes.
const SVYS_IN = SVYS_EYE.z - SVYS_LANE;
const svysTake = (...turn: SvykKey[]): SvykKey[] => [{ t: 0, off: [-16, 13, 19], at: [15, -2, -17], fov: 46 }, ...turn, { t: 18.2, off: [-15, 13, 18], at: [15, -1, -17.5], fov: 46 }, { t: 20, off: [-15, 13, 18], at: [15, -1, -17.5], fov: 46 }];
const SVYS_MOVES: Record<string, SvykKey[]> = {
  // The camera keeps to one side of the compass while the road bends under it: behind the truck, then beside it, and behind it again. It rises to look over the gap,
  // lets the truck draw away while it sinks to the road's level, and goes after it.
  hold: svysTake({ t: 2.2, off: [-16, 13, 19], at: [15, -2, -15], fov: 46 }, { t: 7.2, off: [-15, SVYS_EYE.y, SVYS_IN], at: [7, -1, -1], fov: 35 }, { t: 11.1, off: [-15, SVYS_EYE.y, SVYS_IN], at: [2, -1, -1], fov: 35 }, { t: 13.8, off: [-41, 4, 40], at: [-29, -3.5, 0], fov: 46 }),
  // It climbs over the road and comes down on the other side of it.
  over: svysTake({ t: 2.2, off: [-16, 13, 19], at: [15, -2, -15], fov: 46 }, { t: 7.2, off: [-15, SVYS_EYE.y, SVYS_IN], at: [7, -1, -1], fov: 35 }, { t: 11.1, off: [-15, SVYS_EYE.y, SVYS_IN], at: [2, -1, -1], fov: 35 }, { t: 14, off: [-30, 17, -34], at: [-16, -4, 0], fov: 46 }),
  // It begins low beside the piers and rises to the join.
  low: svysTake({ t: 3.5, off: [-6, -5, 30], at: [10, -1, 0], fov: 46 }, { t: 7.6, off: [-15, SVYS_EYE.y, SVYS_IN], at: [7, -1, -1], fov: 35 }, { t: 11.1, off: [-15, SVYS_EYE.y, SVYS_IN], at: [2, -1, -1], fov: 35 }, { t: 13.9, off: [-36, 26, 6], at: [-14, -4, -2], fov: 46 }),
};
const svysShade: Subject = {
  about: "the viaduct whose own shadow fills its missing stretch from the camera's path: move=hold, over or low; whole=1 the viaduct with nothing missing; cam=film, side or above",
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); const root = new THREE.Group(), count = svykCount(ctx, "svyshade"), U = svysUniforms(), land = svysLit(U, true), deck = svysLit(U, false);
    const via = new Batch(), sands = new Batch(), ground = new Batch(), solid = new Batch(), gap = p.whole ? 0 : SVYS_GAP;
    svysDeck(via, -330, 0); svysDeck(via, gap, 66, p.whole ? undefined : gap); for (let a = -26; a > -320; a -= 23) svysPier(via, a); svysPier(via, 40); for (let i = 0; i < 12; i++) svysLamp(via, -5 - i * 24, i % 2 ? 1 : -1); svysLamp(via, 36, -1); svysLamp(via, 60, 1);
    svysSands(sands); svysGround(ground); const town = svysTown(ctx, ground, solid); U.uYsMap.value = svysMap([via, sands], SVYS_MAP); U.uYsMap2.value = svysMap([solid, ...town.values()], SVYS_MAP2); solid.stamp(sands.take(), 0, 0, 0, 0);
    root.add(via.build(deck)!, ground.build(land)!, solid.build(ctx.mats.solid)!, svykSky(0xe2cdb0, 0x8fa0ad)); for (const b of town.values()) { const m = b.build(ctx.mats.facade()); if (m) root.add(m); }
    const T = svykTruck(ctx), E = T.E, mid = (E.front + E.rear) / 2; root.add(T.truck.root); U.uYsCargo.value[0].set(E.rear + 0.1, 0.9, -1.2); U.uYsCargo.value[1].set(E.front - 2.6, 3.55, 1.2); U.uYsCab.value[0].set(E.front - 2.7, 0.35, -1.1); U.uYsCab.value[1].set(E.front - 0.2, 2.5, 1.1);
    const K = SVYS_MOVES[p.move ?? "hold"], gone = (t: number) => (t - SVYS_T0) * SVYS_V, on = (t: number) => svysWay(gone(t), SVYS_LANE), eye = new THREE.Vector3(), look = new THREE.Vector3();
    const low = new THREE.Color(0xe2cdb0);
    return {
      root, focus: new THREE.Vector3(15, -3, 0), size: 40, ground: false, sky: 0xe2cdb0,
      frame(t) {
        const a = gone(t), q = svysWay(a, SVYS_LANE), k = 0.6, curve = -(svysWay(a + k).h - svysWay(a - k).h) / (2 * k), c = Math.cos(q.h), s = Math.sin(q.h);
        T.pose(q.x - c * mid, q.z - s * mid, -q.h, a + 400, SVYS_V, t, curve); T.truck.root.updateMatrixWorld(true); U.uYsTruck.value.copy(T.truck.root.matrixWorld).invert();
        if (!(ctx.scene.fog instanceof THREE.Fog)) ctx.scene.fog = new THREE.Fog(0); const fog = ctx.scene.fog as THREE.Fog; fog.color.copy(low); fog.near = 90; fog.far = 420;
        for (const o of ctx.scene.children) { if (o instanceof THREE.DirectionalLight) { o.position.set(-SVYS_SUN[0], 1, -SVYS_SUN[1]).multiplyScalar(20); o.color.setHex(0xffc890); o.intensity = 2.2; } else if (o instanceof THREE.HemisphereLight) { o.color.setHex(0xdcdde0); o.groundColor.setHex(0x9d9383); o.intensity = 2.5; } }
        count(t);
      },
      camera(cam, shot, t) {
        const c = shot.params.cam, q = on(t); cam.up.set(0, 1, 0);
        if (c === "side") { cam.position.set(15, -4, 62); cam.lookAt(15, -6, 0); cam.fov = 42; return true; } if (c === "above") { cam.position.set(20, 95, 75); cam.lookAt(15, -10, -8); cam.fov = 50; return true; }
        const g = (w: "off" | "at", i: number) => svykThrough(K, t, (k) => k[w][i]); eye.set(q.x + g("off", 0), g("off", 1), q.z + g("off", 2)); look.set(q.x + g("at", 0), g("at", 1), q.z + g("at", 2));
        cam.position.copy(eye); cam.lookAt(look); if (shot.params.fov === undefined) cam.fov = svykThrough(K, t, (k) => k.fov); return true;
      },
    };
  },
};
export const SUBJECTS_SVYSHADE: Record<string, Subject> = { svyshade: svysShade };
