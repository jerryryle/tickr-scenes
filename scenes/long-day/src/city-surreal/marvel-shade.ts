// The shadow that carries: a viaduct over the sands has a stretch missing, and the truck crosses it on the viaduct's own shadow.
//
// The light is low, almost behind the truck and a little to its right, so the near half of the viaduct throws its shadow a long way ahead over the sands, to under the missing stretch.
// Whatever lies in the plane that holds the road and the light has its shadow in that same plane. So from any place in that plane the shadow is seen in line with the road, and it fills the gap.
// From any other place it lies off to one side, on the ground, SHADE_H below. The eye's height in the plane is chosen so that the shadow, which is wider than the road and farther off, looks just as wide.
//
// Nothing is moved or scaled to make the join. The shadows on the sands are the true ones: the viaduct, the near town and everything on the sands are projected along the light on to a map once (shadeMap),
// and the truck's own shadow is worked out for each pixel from its box (SHADE_GLSL). By night the light is the moon's, from the same place.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvKey } from "./marvel-view-kit.ts";
import { SHADE_CUT, SHADE_ENDS, SHADE_FAR, SHADE_GAP, SHADE_LANE, SHADE_NEAR, SHADE_STREETS, SHADE_TURN, shadeLine, shadeMiddle, shadePlace, shadeRear, shadeRoad, shadeWay } from "./marvel-shade-way.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { MV_INK, MvSet, mvDispose, mvFlat, mvHouse, mvInks, mvKeyed, mvLevel, mvMix, mvPerson, mvShadeMaterial, mvStreet, mvStrip, mvSun, mvThrough } from "./marvel-view-kit.ts";
import { mvEase, mvPath, mvPlaced } from "./marvel-view-way.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { hash2 } from "../rng.ts";

const SHADE_H = 10, SHADE_HALF = 3.7, SHADE_DEEP = 3.2;       // m: the road above the sands, half the viaduct's width, and its girder's depth
const SHADE_SUN = [5.5, -1] as const;                         // how far the light goes along x and z for each metre that it falls
const SHADE_LIGHT = [1.7, -0.31] as const;                    // the same for the light on what stands there, which is higher, since a light as low as that would leave the sands dark
const SHADE_BANK = 58;                                        // m: the x of the far bank's wall, whose top is the road's height
const SHADE_INK = { stone: 0xa9a294, dark: 0x8d877a, cap: 0xbdb6a6, road: 0x7b7672, cut: 0x59544f, sand: 0xe0cfa9, wet: 0xc2b89c, stream: 0x8d9794, rail: 0x2f3337, lamp: 0x2b3034 };
const SHADE_FOG = 2.4;                                        // how many times as far as in the town one sees over the sands
// The eye's place in the plane of the road and the light from which the shadow is as wide as the road, from the road's middle.
const SHADE_WIDE = SHADE_DEEP / 2 / SHADE_HALF, SHADE_EYE = { y: SHADE_H / SHADE_WIDE, z: (SHADE_H - SHADE_DEEP / 2) / SHADE_WIDE };

// ---- The viaduct ----
// The deck between two metres of the road, drawn as strips of its cross-section. Its girder thins to a sill at the end `thin`, whose face looks towards the camera.
function shadeDeck(b: Batch, a0: number, a1: number, thin?: number) {
  const I = SHADE_INK, B = SHADE_HALF, r = B - 0.22, e = B - 0.1, n = Math.ceil((a1 - a0) / 2), P = (a: number, side: number, y: number) => { const q = shadeRoad(a, side); return [q.x, y, q.z] as const; };
  const deep = (a: number) => thin === undefined ? SHADE_DEEP : 0.5 + (SHADE_DEEP - 0.5) * THREE.MathUtils.smoothstep(Math.abs(a - thin), 0, 9);
  for (let i = 0; i < n; i++) {
    const a = mvMix(a0, a1, i / n), c = mvMix(a0, a1, (i + 1) / n), h = shadeRoad((a + c) / 2).h;
    const strip = (s0: number, y0: number, s1: number, y1: number, ink: number, f: [number, number, number], ya = y0) => { const p = P(a, s0, y0), q = P(c, s0, ya), u = P(c, s1, s0 === -s1 && y0 < 0 ? ya : y1), v = P(a, s1, y1); b.tri(...p, ...q, ...u, ink, f); b.tri(...p, ...u, ...v, ink, f); };
    strip(-r, 0, r, 0, I.road, [0, 1, 0]); strip(-B, -deep(a), B, -deep(a), I.dark, [0, -1, 0], -deep(c));
    for (const k of [-1, 1]) {
      const out: [number, number, number] = [-Math.sin(h) * k, 0, Math.cos(h) * k], inn: [number, number, number] = [-out[0], 0, -out[2]];
      strip(k * r, 0, k * r, 0.1, I.cap, inn); strip(k * r, 0.1, k * B, 0.1, I.cap, [0, 1, 0]); strip(k * B, -deep(a), k * B, 0.1, I.stone, out, -deep(c));
      // The railing, whose rails are thick enough to throw a line of shadow.
      for (const [y, w] of [[1.05, 0.07], [0.58, 0.045]]) { strip(k * (e + w), y - w, k * (e + w), y + w, I.rail, out); strip(k * (e - w), y - w, k * (e - w), y + w, I.rail, inn); strip(k * (e - w), y + w, k * (e + w), y + w, 0x3b4044, [0, 1, 0]); }
      const m = shadeRoad(a, k * e); b.box(m.x, 0.6, m.z, 0.12, 1, 0.12, I.rail, -m.h);
    }
  }
  for (const [a, k] of [[a0, -1], [a1, 1]]) { const h = shadeRoad(a).h, f: [number, number, number] = [Math.cos(h) * k, 0, Math.sin(h) * k]; b.tri(...P(a, -B, -deep(a)), ...P(a, B, -deep(a)), ...P(a, B, 0.1), I.cut, f); b.tri(...P(a, -B, -deep(a)), ...P(a, B, 0.1), ...P(a, -B, 0.1), I.cut, f); }
}
function shadePier(b: Batch, a: number) {
  const q = shadeRoad(a), H = SHADE_H, D = SHADE_DEEP, I = SHADE_INK; b.box(q.x, -D - 0.35, q.z, 2.4, 0.7, 7, I.cap, -q.h); b.box(q.x, (-D - H) / 2, q.z, 1.5, H - D, 5.6, I.stone, -q.h); b.box(q.x, -H + 0.5, q.z, 2.6, 1.4, 6.8, I.dark, -q.h);
}
function shadeLamp(b: Batch, lamps: number[], a: number, side: number) {
  const q = shadeRoad(a, side), I = SHADE_INK.lamp; b.cyl(q.x, 2.6, q.z, 0.09, 4, I, 6); b.aux.set(0, 0, -2); b.box(q.x, 4.9, q.z, 0.46, 0.62, 0.46, MV_INK.glass); b.aux.set(0, 0, -1); b.cone(q.x, 5.4, q.z, 0.46, 0.4, I, 4, 0, Math.PI / 4); lamps.push(q.x, 4.9, q.z);
}

// ---- The shadows ----
// The map lies on the sands. The bank's wall takes it too, each of its places from where its light would reach the sands.
const SHADE_MAP = { x0: -160, z0: -130, x1: 118, z1: 70, w: 2048, h: 1024 };
// The shadows on it, 1 where the light is kept off: every triangle of the batches projected along the light, and softened by a pixel.
function* shadeMap(from: readonly Batch[]): Generator<void, THREE.DataTexture, void> {
  const M = SHADE_MAP, D = new Uint8Array(M.w * M.h), E = new Uint8Array(D.length), kx = M.w / (M.x1 - M.x0), kz = M.h / (M.z1 - M.z0), X = [0, 0, 0], Z = [0, 0, 0];
  for (const b of from) {
    const { pos, count } = b.view();
    for (let i = 0; i < count * 3; i += 9) {
      if (i % 9000 === 8991) yield;
      for (let j = 0; j < 3; j++) { const y = pos[i + j * 3 + 1] + SHADE_H; X[j] = (pos[i + j * 3] + SHADE_SUN[0] * y - M.x0) * kx; Z[j] = (pos[i + j * 3 + 2] + SHADE_SUN[1] * y - M.z0) * kz; }
      for (let r = Math.max(0, Math.ceil(Math.min(...Z) - 0.5)); r <= Math.min(M.h - 1, Math.max(...Z) - 0.5); r++) {
        let lo = 1e9, hi = -1e9; for (let j = 0; j < 3; j++) { const k = (j + 1) % 3, a = Z[j] - r - 0.5, c = Z[k] - r - 0.5; if (a * c > 0 || a === c) continue; const x = X[j] + (X[k] - X[j]) * a / (a - c); lo = Math.min(lo, x); hi = Math.max(hi, x); }
        lo = Math.max(0, Math.round(lo)); hi = Math.min(M.w, Math.round(hi)); if (hi > lo) D.fill(255, r * M.w + lo, r * M.w + hi);
      }
    }
    yield;
  }
  for (let r = 1; r < M.h - 1; r++) { if (r % 64 === 0) yield; for (let q = 1, o = r * M.w + 1; q < M.w - 1; q++, o++) E[o] = (D[o - M.w - 1] + D[o - M.w] + D[o - M.w + 1] + D[o - 1] + D[o] + D[o + 1] + D[o + M.w - 1] + D[o + M.w] + D[o + M.w + 1]) / 9; }
  const t = new THREE.DataTexture(E, M.w, M.h, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// The truck's cargo box and its cab, from low corner to high, in the truck's own frame.
const shadeBox = (...v: number[]) => `vec3(${v.map((n) => n.toFixed(3)).join(", ")})`;
const SHADE_GLSL = /* glsl */`
uniform sampler2D uShadeMap; uniform mat4 uShadeTruck; uniform float uShadeCast; varying vec3 vShade;
const vec3 SHADE_TO = ${shadeBox(-SHADE_SUN[0], 1, -SHADE_SUN[1])};
// How far the light's way to p goes through a box in the truck's frame, as a share that is 1 from 6 cm on.
float shadeBox(vec3 p, vec3 d, vec3 lo, vec3 hi) { vec3 a = (lo - p) / d, b = (hi - p) / d, n = min(a, b), f = max(a, b); return smoothstep(0.0, 0.06, min(f.x, min(f.y, f.z)) - max(max(n.x, n.y), max(n.z, 0.02))); }
float shadeTruck(vec3 p) { vec3 q = (uShadeTruck * vec4(p, 1.0)).xyz, d = mat3(uShadeTruck) * SHADE_TO; return uShadeCast * max(shadeBox(q, d, ${shadeBox(-1.6, 0.9, -1.2)}, ${shadeBox(3.2, 3.55, 1.2)}), shadeBox(q, d, ${shadeBox(3.1, 0.35, -1.1)}, ${shadeBox(5, 2.5, 1.1)})); }
// The shadow of all that stands still, at p on the sands or on the far bank's wall over them.
float shadeStill(vec3 p) { vec2 g = p.xz + vec2(${SHADE_SUN.map((v) => v.toFixed(3)).join(", ")}) * (p.y + ${SHADE_H.toFixed(1)}); return p.y < -0.5 ? texture2D(uShadeMap, (g - vec2(${SHADE_MAP.x0.toFixed(1)}, ${SHADE_MAP.z0.toFixed(1)})) / vec2(${(SHADE_MAP.x1 - SHADE_MAP.x0).toFixed(1)}, ${(SHADE_MAP.z1 - SHADE_MAP.z0).toFixed(1)})).r : 0.0; }`;
interface ShadeUniforms { uShadeMap: { value: THREE.Texture | null }; uShadeTruck: { value: THREE.Matrix4 }; uShadeCast: { value: number } }
// A material like `from` that the shadows fall on. `still`: it takes the still shadows as well as the truck's. In the shade the sands are just the colour of the viaduct's road.
function shadeLit(from: THREE.Material, U: ShadeUniforms, still: boolean): THREE.Material {
  const m = from.clone();
  m.onBeforeCompile = (sh, r) => {
    from.onBeforeCompile(sh, r); Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vShade;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + SHADE_GLSL).replace("#include <opaque_fragment>", `outgoingLight *= mix(vec3(1.0), vec3(0.265, 0.3, 0.41), max(shadeTruck(vShade), ${still ? "shadeStill(vShade)" : "0.0"}));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${from.customProgramCacheKey()}|shade${still}`; return m;
}

// ---- The sands ----
// What lies and stands on them: people, boats left by the tide, and a fence. Each throws its shadow, so all of them are in the map.
function shadeSands(b: Batch) {
  const y = -SHADE_H, people: [number, number, number][] = [[14, -27, 0x2f333a], [15.6, -28, 0x5a4a3f], [31, -31, 0x2f333a], [-22, -24, 0x3a3340], [44, -20, 0x494d3f], [6, 9, 0x2f333a], [27, 12, 0x5a4a3f], [28.4, 12.6, 0x2f333a], [47, 6, 0x3a3340], [-14, 17, 0x494d3f], [36, -52, 0x2f333a], [-34, -48, 0x2f333a]];
  people.forEach(([x, z, coat], i) => { const q = new Batch(); mvPerson(q, coat); b.stamp(q.take(), x, y, z, hash2(i, 3) * 6.28); });
  for (const [x, z, turn, ink, k] of [[22, 17, 0.5, 0x5d6a72, 1], [33, -40, -0.4, 0x7a5a48, 1.2], [-30, -36, 2.4, 0x5b5f58, 1], [46, -66, 0.9, 0x8a8272, 1.3], [50, 24, 1.8, 0x6b5148, 1], [2, -58, 0.2, 0x5d6a72, 1.1]]) {
    const q = new Batch(), hull = [[-2.6, 0.75], [-1.2, 1.05], [0.6, 1.05], [2, 0.65], [3, 0.04]].map(([a, w]) => [a * k, w * k]), floor = shade(ink, 0.6), lo = 0.1 * k, hi = k, in_ = 0.9 * k;
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const [a, w] = hull[i], [c, v] = hull[i + 1], f: [number, number, number] = [0, 0, s]; q.tri(a, lo, s * w * 0.5, c, lo, s * v * 0.5, c, hi, s * v, ink, f); q.tri(a, lo, s * w * 0.5, c, hi, s * v, a, hi, s * w, ink, f); q.tri(a, in_, 0, c, in_, 0, c, in_, s * v * 0.94, floor, [0, 1, 0]); q.tri(a, in_, 0, c, in_, s * v * 0.94, a, in_, s * w * 0.94, floor, [0, 1, 0]); }
    q.box(-2.6 * k, 0.55 * k, 0, 0.1, 0.9 * k, 1.5 * k, ink); q.cyl(0.4 * k, 3 * k, 0, 0.11, 4.6 * k, 0x4a3f34, 6); b.stamp(q.take(), x, y, z, turn);
  }
  for (let i = 0; i < 16; i++) { b.cyl(-40 + i * 6, y + 0.8, -74 + Math.sin(i * 1.7) * 0.4, 0.16, 1.9, 0x5a5046, 6); if (i < 15) b.box(-37 + i * 6, y + 1.35, -74, 6, 0.1, 0.08, 0x5a5046); }
}
function shadeGround(b: Batch) {
  const y = -SHADE_H, I = SHADE_INK, up: [number, number, number] = [0, 1, 0]; mvFlat(b, -420, -420, SHADE_BANK, 300, y, I.sand, 48);
  // Wet hollows, and the stream that the tide has left.
  for (const [x, z, rx, rz, turn] of [[16, -44, 13, 2.6, 0.25], [-22, -31, 9, 1.8, -0.1], [40, 15, 9, 1.8, 0.4], [-6, 30, 14, 2.4, 0.1], [38, -86, 15, 3, -0.2], [-50, -62, 16, 2.6, 0.15]]) {
    const n = 18, c = Math.cos(turn), s = Math.sin(turn), at = (i: number) => { const a = i / n * Math.PI * 2, u = Math.cos(a) * rx, v = Math.sin(a) * rz * (0.8 + 0.2 * Math.sin(a * 3 + x)); return [x + u * c - v * s, y + 0.05, z + u * s + v * c] as const; }; for (let i = 0; i < n; i++) b.tri(x, y + 0.05, z, ...at(i), ...at(i + 1), I.wet, up);
  }
  for (let a = -330; a + 10 <= SHADE_BANK; a += 10) { const z = -108 + 9 * Math.sin((a + 330) * 0.033), w = -108 + 9 * Math.sin((a + 340) * 0.033); b.tri(a, y + 0.04, z, a + 10, y + 0.04, w, a + 10, y + 0.04, w + 9, I.stream, up); b.tri(a, y + 0.04, z, a + 10, y + 0.04, w + 9, a, y + 0.04, z + 9, I.stream, up); }
}

// ---- The two banks ----
const SHADE_WALLS = "rwupborwpu", SHADE_KINDS = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "plainterrace"];
// The far bank: its wall, its quay, and the rows beside and behind the street that the truck leaves by. A house that would cut into another or stand on the road is left out.
// The quay's edge goes into `out` where it lies past the last junction, across the town's own street there (`past`).
function* shadeTown(wall: Batch, S: MvSet, out: Batch, past: (x: number, z: number) => boolean): Generator<void, Map<string, Batch>, void> {
  const I = SHADE_INK, X = SHADE_BANK, H = SHADE_H, g = S.solid, chunks = new Map<string, Batch>(), plots: number[][] = [], cap = mvLevel(I.cap);
  for (let z = -420; z < 300; z += 40) wall.boxFaces(2, X + 0.5, -H / 2, z + 20, 1, H, 40, I.stone);
  for (let z = -418; z < 300; z += 13) wall.boxFaces(2 | 16 | 32, X - 0.3, -H / 2 - 0.6, z, 0.7, H - 1.2, 1.4, I.stone);
  // (The parapet is open where the viaduct comes in.)
  const mouth = shadeRoad(59.5).z; for (const [z0, z1] of [[-420, mouth - 5.2], [mouth + 5.2, 300]]) for (let z = z0; z < z1; z += 10) { const e = Math.min(z1, z + 10); (past(X, z) || past(X, e) ? out : g).span(X - 0.04, -0.1, z, X + 0.6, 1, e, cap); }
  S.flags.push([X, -420, X + 26, 300, -0.05]); mvFlat(g, X + 26, -420, 460, 300, -0.07, mvLevel(MV_INK.lot), 60);
  const q0 = shadeRoad(120), ux = Math.cos(q0.h), uz = Math.sin(q0.h); let n = 0;
  const corners = (p: number[]) => [-1, 1].flatMap((i) => [-1, 1].map((j) => [p[0] + i * p[2] * p[4] + j * -p[3] * 5.1, p[1] + i * p[3] * p[4] + j * p[2] * 5.1]));
  const apart = (p: number[], q: number[]) => [[p[2], p[3]], [-p[3], p[2]], [q[2], q[3]], [-q[3], q[2]]].some(([x, z]) => { const [A, B] = [p, q].map((o) => corners(o).map((c) => c[0] * x + c[1] * z)); return Math.max(...A) < Math.min(...B) || Math.max(...B) < Math.min(...A); });
  const onRoad = (p: number[]) => { for (let a = 50; a < 290; a += 4) { const q = shadeRoad(a), dx = q.x - p[0], dz = q.z - p[1], near = a > SHADE_STREETS[1] - 2 ? 20 : 9.3; if (Math.hypot(Math.max(0, Math.abs(dx * p[2] + dz * p[3]) - p[4]), Math.max(0, Math.abs(-dx * p[3] + dz * p[2]) - 5.1)) < near) return true; } return false; };
  // A row along the direction (dx, dz), its fronts `off` to the right of the point (ox, oz) and facing the way `to` across it, from u0 to u1 m past that point.
  const row = (off: number, to: number, u0: number, u1: number, plain: boolean, dx = ux, dz = uz, ox = q0.x, oz = q0.z) => {
    const mx = -dz, mz = dx, W = 6.7;
    for (let u = u0; u + W <= u1; u += W) {
      const x = ox + dx * (u + W / 2) + mx * off, z = oz + dz * (u + W / 2) + mz * off, p = [x - mx * to * 5, z - mz * to * 5, dx, dz, W / 2 - 0.02]; if (Math.min(...corners(p).map((c) => c[0])) < X + 8 || onRoad(p) || plots.some((q) => !apart(p, q))) continue;
      plots.push(p); const key = `${Math.floor(x / 90)},${Math.floor(z / 90)}`, b = chunks.get(key) ?? new Batch(), k = ++n; chunks.set(key, b);
      mvHouse(b, [plain ? "backrow" : SHADE_KINDS[Math.floor(hash2(k, 3) * 5)], SHADE_WALLS[Math.floor(hash2(k, 7) * 10)], hash2(k, 9) < 0.35 ? 3 : 2, W - 0.04], x, z, mx * to, mz * to, k, ["gap", "gap"]);
    }
  };
  row(X + 14, -1, 70, 200, false, 0, -1, 0, 0); row(X + 14, -1, -110, -52, false, 0, -1, 0, 0); yield;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const [u0, u1] of [[-130, -46], [-34, 55]]) { row(s * (31 + i * 38), s, u0, u1, true); yield; row(s * (46 + i * 38), -s, u0, u1, true); yield; }
  [[62, 9], [63, 10.2], [66, 24], [64, -14], [63, -27], [72, 1]].forEach(([x, z], i) => { const o = new Batch(); mvPerson(o, [0x2f333a, 0x5a4a3f, 0x3a3340][i % 3]); g.stamp(o.take(), x, -0.05, z, hash2(i, 8) * 6.28); });
  for (let z = -160; z < 100; z += 9) if (Math.abs(z - mouth) > 7) (past(X + 2.4, z) ? out : g).cyl(X + 2.4, 0.4, z, 0.22, 0.8, I.rail, 8);
  return chunks;
}
// The near bank, in the first street's own frame: u along the street from the viaduct's end, and v to its right.
function shadeNear(S: MvSet) {
  const g = S.solid, H = SHADE_H, W = 170, back = SHADE_ENDS[0] - 20 - SHADE_NEAR; for (let v = -W; v < W; v += 40) g.boxFaces(1, -0.5, -H / 2, v + 20, 1, H, 40, SHADE_INK.stone);
  for (const [a, b] of [[-W, -4.2], [4.2, W]]) g.span(-0.6, -0.1, a, 0.04, 1, b, mvLevel(SHADE_INK.cap)); S.flags.push([SHADE_STREETS[0] - SHADE_NEAR, -W, 0, W, -0.04]); mvFlat(g, back, -W, SHADE_STREETS[0] - SHADE_NEAR, W, -0.07, mvLevel(MV_INK.lot), 40);
}
// The near town as the light sees it: its rows as plain blocks, for the map.
function shadeRows(b: Batch) { for (const v of [-14.2, 14.2, -37, 37, -50, 50, -64, 64]) for (const [y0, y1, d] of [[-SHADE_H, 6.8, 9.6], [6.8, 9.4, 4.5]]) { const q = shadeRoad((SHADE_ENDS[0] + SHADE_STREETS[0]) / 2, v); b.box(q.x, (y0 + y1) / 2, q.z, SHADE_STREETS[0] - SHADE_ENDS[0] - 9, y1 - y0, d, 0, -q.h); } }

// ---- The camera ----
// It keeps to one side of the compass while the road bends under it: behind the truck, then beside it, and behind it again. It rises to look over the gap, lets the truck draw away while it sinks to the road's level, and goes after it.
// Its places are offsets from the truck's middle in the viaduct's frame, and the truck's middle is at the edge of the gap at SHADE_CLOCK.
const SHADE_CLOCK = 8, SHADE_IN = SHADE_EYE.z - SHADE_LANE;
const SHADE_TAKE: readonly MvKey[] = [
  { t: -20, off: [-16, 13, 19], at: [15, -2, -17], fov: 48 }, { t: 0, off: [-16, 13, 19], at: [15, -2, -17], fov: 46 }, { t: 2.2, off: [-16, 13, 19], at: [15, -2, -15], fov: 46 }, { t: 7.2, off: [-15, SHADE_EYE.y, SHADE_IN], at: [7, -1, -1], fov: 35 }, { t: 11.1, off: [-15, SHADE_EYE.y, SHADE_IN], at: [2, -1, -1], fov: 35 },
  { t: 13.8, off: [-41, 4, 40], at: [-29, -3.5, 0], fov: 46 }, { t: 18.2, off: [-15, 13, 18], at: [15, -1, -17.5], fov: 46 }, { t: 40, off: [-15, 13, 18], at: [15, -1, -17.5], fov: 48 },
];

export const marvelShade: MarvelMaker = function* (mats, seed) {
  const root = new THREE.Group(), set = new THREE.Group(), inks = mvInks(mats), dark = mvShadeMaterial(), U: ShadeUniforms = { uShadeMap: { value: null }, uShadeTruck: { value: new THREE.Matrix4() }, uShadeCast: { value: 0 } }, land = shadeLit(inks.solid, U, true), deck = shadeLit(inks.solid, U, false); root.add(set);
  const via = new Batch(), sands = new Batch(), ground = new Batch(), rows = new Batch(), S = new MvSet(), over = new MvSet();
  shadeDeck(via, SHADE_NEAR - 1, 0); shadeDeck(via, SHADE_GAP, SHADE_FAR, SHADE_GAP); for (let a = -26; a > SHADE_NEAR; a -= 23) shadePier(via, a); shadePier(via, 40);
  // (No lamp stands near the gap, where its light would fall on the road and not on the shadow.)
  for (let i = 0; i < 4; i++) shadeLamp(via, over.lamps, -29 - i * 24, (i % 2 ? 1 : -1) * (SHADE_HALF + 0.1)); shadeLamp(via, over.lamps, 53, SHADE_HALF + 0.1); shadeSands(sands); shadeRows(rows); yield;
  U.uShadeMap.value = yield* shadeMap([via, sands, rows]); yield;
  const left = shadePlace(shadeWay.secs), far = new Batch(); shadeGround(ground); const town = yield* shadeTown(ground, S, far, (x, z) => mvPlaced(left, x, z)[0] > shadeWay.length - 12); yield;
  // The roads over the two quays, which narrow from a street's width to the viaduct's.
  const road = mvPath(Array.from({ length: 80 }, (_, i): [number, number] => { const q = shadeRoad(-160 + i * 4); return [q.x, q.z]; })), wide = (a: number) => mvMix(6, SHADE_HALF - 0.24, mvEase(a, -138, -124) - mvEase(a, 67, 88));
  for (const [a, c] of [[SHADE_STREETS[0], SHADE_NEAR + 0.3], [SHADE_FAR - 0.3, SHADE_STREETS[1]]]) S.ready.push([mvStrip(road, a + 160, c + 160, (s) => wide(s - 160), 0.004, "setts"), "setts"]);
  for (const [a, side] of [[80, 7.6], [80, -7.6]]) shadeLamp(S.solid, over.lamps, a, side);
  S.solid.stamp(sands.take(), 0, 0, 0, 0); const still = yield* S.meshes(inks, dark); set.add(via.build(deck)!, ground.build(land)!, still); yield; const lights = yield* over.meshes(inks, dark); set.add(lights); const houses: THREE.Mesh[] = []; for (const b of town.values()) { houses.push(b.build(inks.facade)!); yield; } set.add(...houses);
  // The streets, each turned on to its slant: x along the street from the point `a` of the road.
  const turned = function* (part: MvSet, a: number) { const q = shadeRoad(a), g = yield* part.meshes(inks, dark); g.rotation.y = SHADE_TURN; g.position.set(q.x, 0, q.z); set.add(g); return g; }, [j0, j1] = SHADE_ENDS, [s0, s1] = SHADE_STREETS;
  const come = new MvSet(); shadeNear(come); const near = yield* turned(come, SHADE_NEAR); const first = new MvSet(); yield* mvStreet(first, j0 + MARVEL_MOUTH - SHADE_NEAR, s0 - SHADE_NEAR, seed, { ends: ["street", "street"], back: true }); const begin = yield* turned(first, SHADE_NEAR); yield;
  const last = new MvSet(); yield* mvStreet(last, s1 - 120, j1 - MARVEL_MOUTH - 120, seed + 11, { ends: ["street", "street"], lots: 20 }); yield* turned(last, 120); yield;
  const more = new MvSet(); yield* mvStreet(more, j1 + MARVEL_MOUTH - 120, j1 - 30, seed + 23, { ends: ["street", "party"] }); mvFlat(more.solid, j1 - MARVEL_MOUTH - 120, -60, j1 + MARVEL_MOUTH - 120, 60, 0, MV_INK.road); const beyond = yield* turned(more, 120); yield;

  // What of it reaches into the town's own streets past the last junction: the quay's edge there, and some of the houses. It goes once the town is back.
  const strays: THREE.Object3D[] = [far.build(inks.solid)!]; set.add(strays[0]); { const at = left, box = new THREE.Box3(), m = new THREE.Matrix4().makeRotationY(at.turn).setPosition(at.x, 0, at.z); for (const h of houses) { h.updateMatrix(); h.geometry.computeBoundingBox(); if (box.copy(h.geometry.boundingBox!).applyMatrix4(m.clone().multiply(h.matrix)).max.x > shadeWay.length - 12) strays.push(h); } }
  const whole = 2.4, end = shadeWay.secs - 3, arrived = (t: number) => t >= end, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t, end, shadeWay.secs)), clock = (t: number) => t - SHADE_CUT + SHADE_CLOCK;
  return {
    way: shadeWay, root,
    frame(t, _truck, _eye, sky) {
      const at = shadePlace(t), s = shadeRear(t), p = shadeLine.at(s), c = clock(t); set.position.set(at.x, 0, at.z); set.rotation.y = at.turn;
      U.uShadeTruck.value.makeRotationY(p.yaw).setPosition(p.x, 0, p.z).invert(); U.uShadeCast.value = mvEase(s, 76, 94) * (1 - mvEase(c, 12.6, 14.6));
      near.visible = begin.visible = c < SHADE_CLOCK; beyond.visible = c > 12 && !arrived(t); for (const m of strays) m.visible = !arrived(t); dark.opacity = mvMix(0.38, 0.1, sky.night);
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, L) {
      const c = clock(t), q = shadeMiddle(t), at = shadePlace(t); mvKeyed(SHADE_TAKE, c, "off", L.eye); mvKeyed(SHADE_TAKE, c, "at", L.aim); for (const v of [L.eye, L.aim]) [v.x, v.z] = mvPlaced(at, v.x + q.x, v.z + q.z);
      L.fov = mvThrough(SHADE_TAKE, c, (k) => k.fov); L.fog = SHADE_FOG; mvSun(L, weight(t), at.turn, SHADE_LIGHT); return weight(t);
    },
    dispose() { U.uShadeMap.value?.dispose(); mvDispose(root, [inks, dark, land, deck]); },
  };
};
