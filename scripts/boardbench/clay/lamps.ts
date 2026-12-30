// Long Day's lamplight, ported from scenes/long-day/src/atmosphere.ts so that its cost can be timed on
// clay: the streetlights' pools, painted into a map on the CPU and read with one texture fetch, the
// headlights, looped over at every pixel, and the truck's two dome lights. The maths, the guards and
// the loops are Long Day's, comments included. It works in metres, and a clay unit is M metres, so
// the materials scale a vertex's place before they hand it over.
//
// What differs from Long Day:
// - Each part can be compiled out (HEAD_FREE, DOME_FREE), as LAMPS asks.
// - The ground is flat, so a lamp's reach downward is unbounded and the map's floor never grows.
// - Its spaceships' floodlights and its scenes' lamps are left out.
// - The streetlights are a warmer colour, and their light fades out up a wall, where Long Day's stops
//   at the lamp's head in a line that shows on large plain clay walls.
// - The painting is timed (lampStats).
import * as THREE from "three";

export const M = 5;                                  // metres in a clay unit
export const LAMPS_ON = { value: 0 };                // how bright the lamps are, and 0 by day
export const lampStats = { paints: [] as number[] };   // how long each painting of the map took (ms)

// The lamps: an object, and its lamps' heads in its own coordinates.
export const LAMP_SITES = new Map<THREE.Object3D, number[]>();
const LAMP_N = 32;   // how many lamps light the map
const lampReach = 1e9, lmBelow = 48, lmRange = 128;
// The lamp map is a texture laid flat over the ground round the truck, with the lamps' pools
// painted into it on the CPU, so a pixel reads its streetlight in one texture fetch. (Testing every
// lamp at every pixel cost Storybrook's nights 3.5 ms of the board's GPU a frame.) A texel is
// LM_TEXEL metres square. R holds the pools' sum over LM_LIT_MAX, G the height of the highest lamp
// lighting the texel and B the lowest height its light reaches, both as a fraction of lmRange over
// the map's floor (LAMP_MAP_Y). Heights go a little past a pool's rim, so a pixel there filters
// between heights only where its light is nothing. The map's corner and floor snap to LM_SNAP
// metres, so its texels stay put as the truck moves and it is painted again only when a lamp, the
// corner or the floor changes.
const LM_FADE = [-4, 3];   // where a lamp's light starts to fade up a wall and where it ends, in metres from its head
const LM_SIZE = 256, LM_TEXEL = 1, LM_SNAP = 8, LM_LIT_MAX = 1.3, LM_POOL = 8;
const lmData = new Uint8Array(LM_SIZE * LM_SIZE * 4);
const lmLit = new Float32Array(LM_SIZE * LM_SIZE), lmHi = new Float32Array(LM_SIZE * LM_SIZE).fill(-Infinity), lmLo = new Float32Array(LM_SIZE * LM_SIZE).fill(Infinity);
const LAMP_MAP = { value: (() => { const t = new THREE.DataTexture(lmData, LM_SIZE, LM_SIZE); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })() };
const LAMP_MAP_BOX = { value: new THREE.Vector4(0, 0, 1 / (LM_SIZE * LM_TEXEL), 0) };   // the map's corner (x, z), and 1 over its width
const LAMP_MAP_Y = { value: new THREE.Vector2(0, 128) };   // its floor, and lmRange (setLampReach)
const lmBoxes: number[] = [];   // the texel boxes painted last (first column, first row, last column, last row)
const lmKey: number[] = [];   // what the map was painted from: its corner, floor and reach, then each lamp
type Lamp = { d: number; x: number; y: number; z: number; w: number };
function paintLampMap(lamps: Lamp[], x0: number, z0: number, y0: number) {
  const N = LM_SIZE, D = lmData;
  for (let k = 0; k < lmBoxes.length; k += 4) for (let j = lmBoxes[k + 1]; j <= lmBoxes[k + 3]; j++) for (let i = lmBoxes[k]; i <= lmBoxes[k + 2]; i++) {
    const t = j * N + i; lmLit[t] = 0; lmHi[t] = -Infinity; lmLo[t] = Infinity; D[t * 4] = D[t * 4 + 1] = D[t * 4 + 2] = 0;
  }
  lmBoxes.length = 0;
  const R = LM_POOL + 2 * LM_TEXEL, cell = (v: number) => Math.min(N - 1, Math.max(0, Math.floor(v / LM_TEXEL)));
  for (const L of lamps) {
    const i0 = cell(L.x - R - x0), i1 = cell(L.x + R - x0), j0 = cell(L.z - R - z0), j1 = cell(L.z + R - z0);
    lmBoxes.push(i0, j0, i1, j1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(x0 + (i + 0.5) * LM_TEXEL - L.x, z0 + (j + 0.5) * LM_TEXEL - L.z);
      if (d >= R) continue;
      const t = j * N + i;
      lmHi[t] = Math.max(lmHi[t], L.y); lmLo[t] = Math.min(lmLo[t], L.y - lampReach);
      if (d >= LM_POOL) continue;
      const lit = L.w * (1 - THREE.MathUtils.smoothstep(d, 0.5, LM_POOL));
      lmLit[t] += lit;
    }
  }
  const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));
  for (let k = 0; k < lmBoxes.length; k += 4) for (let j = lmBoxes[k + 1]; j <= lmBoxes[k + 3]; j++) for (let i = lmBoxes[k]; i <= lmBoxes[k + 2]; i++) {
    const t = j * N + i;
    if (lmHi[t] === -Infinity) continue;
    D[t * 4] = byte(lmLit[t] / LM_LIT_MAX); D[t * 4 + 1] = byte((lmHi[t] - y0) / lmRange); D[t * 4 + 2] = byte((lmLo[t] - y0) / lmRange);
  }
  LAMP_MAP_BOX.value.x = x0; LAMP_MAP_BOX.value.y = z0; LAMP_MAP_Y.value.x = y0;
  LAMP_MAP.value.needsUpdate = true;
}
// The truck's headlights on the road ahead: (x, z) of the lit patch's centre, heading, strength.
// Six slots: the truck and the five nearest vehicles. Every lit pixel loops over the slots, and the
// sixth to twelfth vehicles' patches are rarely in view, while dropping them saved 2-3.5 ms of a
// night frame on the board.
const HEAD_N = 6;
export const HEAD_LIGHTS = { value: Array.from({ length: HEAD_N }, () => new THREE.Vector4(0, 0, 0, 0)) };   // [0]: the truck, then the nearest traffic (w: strength, also scales the patch)
// The height of the surface each vehicle's lights fall on (the road it is on: up on a freeway,
// a garage's roof, a hill), set with HEAD_LIGHTS.
export const HEAD_Y = { value: Array.from({ length: HEAD_N }, () => 0) };
// Each vehicle's heading as its cosine and sine, worked out once a frame here instead of at every
// pixel (updateHeadDirs, after HEAD_LIGHTS is set).
const HEAD_TOP = { value: -1e9 };   // the height over which no vehicle's lights reach (HEAD_RISE)
const HEAD_RISE = 2.6;   // m over a vehicle's road at which its headlights end
const HEAD_DIR = { value: Array.from({ length: HEAD_N }, () => new THREE.Vector2(1, 0)) };
export function updateHeadDirs() {
  HEAD_TOP.value = -1e9;
  for (let i = 0; i < HEAD_N; i++) {
    const V = HEAD_LIGHTS.value[i];
    if (V.w > 0) { HEAD_DIR.value[i].set(Math.cos(V.z), Math.sin(V.z)); HEAD_TOP.value = Math.max(HEAD_TOP.value, HEAD_Y.value[i] + HEAD_RISE); }
  }
}
// The truck's dome lights, cargo box and cab, seven a box (Truck.cargoLight, Truck.cabLight): the fifth's w is the
// square of a radius round the box's centre that holds everything the box can light, the sixth
// is the cosine and sine of its yaw and its pitch, and the seventh's x and y are how far the body
// is scaled along and up (a cartoon's squash and stretch). The seventh's z is how much nearer the
// box's middle a face is tested (truck.ts CAB_DOME_OFF).
export const INTERIOR_LIGHT = { value: Array.from({ length: 14 }, () => new THREE.Vector4()) };
// A dome light's box, seven vectors from out[i]: from (x0, y0, -hw) to (x1, y1, hw) in the frame of a body
// at `at` that faces along yaw, in metres. (Truck.domeBox, for a body that is level, square and unscaled.)
export function domeBox(i: number, at: THREE.Vector3, yaw: number, x0: number, x1: number, y0: number, y1: number, hw: number, on: boolean) {
  const out = INTERIOR_LIGHT.value, mid = (x0 + x1) / 2;
  out[i].set(at.x + Math.cos(yaw) * mid, at.y + (y0 + y1) / 2, at.z - Math.sin(yaw) * mid, yaw);
  out[i + 1].set((x1 - x0) / 2, (y1 - y0) / 2, hw, on ? 2 : 0);
  out[i + 2].set(0, 0, 0, 0); out[i + 3].set(0, 0, 0, 0); out[i + 4].set(-1e3, 1, 0, 0);
  out[i + 5].set(Math.cos(yaw), Math.sin(yaw), 1, 0); out[i + 6].set(1, 1, 0, 0);
  const H = out[i + 1]; out[i + 4].w = 1.01 * (H.x ** 2 + (H.y * 3) ** 2 + H.z ** 2) + 0.01;
}
const lampTmp = new THREE.Vector3();
export function updateLampLights(at: THREE.Vector3) {
  const best: Lamp[] = [];
  if (LAMPS_ON.value > 0) for (const [obj, lamps] of LAMP_SITES) {
    if (!obj.parent) continue;
    obj.updateWorldMatrix(true, false);
    const lit = obj.userData.lampLit as ((i: number) => boolean) | undefined;
    for (let i = 0; i < lamps.length; i += 3) {
      if (lit && !lit(i / 3)) continue;
      lampTmp.set(lamps[i], lamps[i + 1], lamps[i + 2]).applyMatrix4(obj.matrixWorld);
      const d = Math.hypot(lampTmp.x - at.x, lampTmp.z - at.z);
      if (d > 110) continue;
      best.push({ d, x: lampTmp.x, y: lampTmp.y, z: lampTmp.z, w: obj.userData.lampPool ?? 1 });
    }
  }
  // (Ties broken by position.)
  best.sort((a, b) => a.d - b.d || a.x - b.x || a.z - b.z || a.y - b.y);
  if (best.length > LAMP_N) best.length = LAMP_N;
  // (The map's middle within LM_SNAP / 2 of the point, so a lamp's pool, 110 m from it at most, stays inside the map.)
  const half = (LM_SIZE * LM_TEXEL) / 2, x0 = Math.round(at.x / LM_SNAP) * LM_SNAP - half, z0 = Math.round(at.z / LM_SNAP) * LM_SNAP - half;
  const y0 = Math.round(at.y / LM_SNAP) * LM_SNAP - lmBelow;
  const key = [x0, z0, y0, lampReach, lmRange];
  for (const b of best) key.push(b.x, b.y, b.z, b.w);
  if (key.length === lmKey.length && key.every((v, i) => v === lmKey[i])) return;
  lmKey.length = 0; lmKey.push(...key);
  const t = performance.now(); paintLampMap(best, x0, z0, y0); lampStats.paints.push(performance.now() - t);
}
// The light's shader code: the streetlights' pools read from the lamp map, and a function for a
// headlight and for a dome-lit box, each called once for every slot of its uniform array in a loop.
// The board's GPU reads a uniform array at an index that varies through its texture unit, a memory
// read per slot per pixel; written out a call apiece, though, they made every lit program compile so
// much slower that the board's setup grew by 5 s, past the 15 s it allows a scene before its first
// frame. A headlight skips its arithmetic outside its oval, and a dome light outside its box's
// bounding sphere.
export const LAMP_GLSL = `
float lampPools() {   // the pools at this pixel, fading out from LM_FADE[0] m under the highest lamp to LM_FADE[1] m over it
  vec4 m = texture2D(uLampMap, (vLampWP.xz - uLampMapBox.xy) * uLampMapBox.z);
  float y = (vLampWP.y - uLampMapY.x) / uLampMapY.y;
  return m.r * ${LM_LIT_MAX.toFixed(2)} * (1.0 - smoothstep(${LM_FADE[0].toFixed(1)}, ${LM_FADE[1].toFixed(1)}, (y - m.g) * uLampMapY.y)) * step(m.b, y);
}
#ifndef HEAD_FREE
// Headlights: an oval ahead of each vehicle, low down over the road it is on (not on what is under
// it: the street under a freeway). A face standing up in it is lit only where it faces back
// towards the vehicle, so a train across a level crossing is lit on the side the truck sees.
// dir holds the heading's cosine and sine, and the vehicle's forward direction is cos along x and
// minus sin along z.
float headPatch(vec4 V, vec2 dir, float y) {
  if (V.w <= 0.0) return 0.0;
  vec2 hd = vLampWP.xz - V.xy;
  float sz = 0.55 + 0.45 * V.w;
  if (dot(hd, hd) >= 72.25 * sz * sz) return 0.0;   // (past 8.5 sz, the oval's long radius)
  vec2 hl = vec2(hd.x * dir.x - hd.y * dir.y, hd.x * dir.y + hd.y * dir.x) / (vec2(8.5, 3.6) * sz);
  float dy = vLampWP.y - y;
  return V.w * (1.0 - smoothstep(0.15, 1.0, dot(hl, hl))) * (1.0 - smoothstep(1.0, ${HEAD_RISE.toFixed(1)}, dy)) * smoothstep(-2.5, -1.5, dy)
    * max(step(0.5, vLampWN.y), smoothstep(-0.6, -0.3, dy) * (1.0 - smoothstep(-0.05, 0.25, dot(vLampWN.xz, vec2(dir.x, -dir.y)))));
}
#endif
#ifndef DOME_FREE
// Dome lights: anything inside the cargo box or the cab (Truck.cargoLight, Truck.cabLight).
float domeLit(vec4 C, vec4 H, vec4 S, vec4 R, vec4 X, vec4 T, vec4 W) {
  vec3 q = vLampWP - C.xyz;
  if (H.w < 0.5 || dot(q, q) >= X.w) return 0.0;
  vec3 l = vec3(q.x * T.x - q.z * T.y, q.y, q.x * T.y + q.z * T.x);
  // (Tilted with the body: T.zw is its pitch's cosine and sine. Its squash and stretch, W.xy, are
  // then undone, so the closed rear door, a few centimetres behind the box, stays out of it.)
  vec3 m = vec3(l.x * T.z + l.y * T.w, -l.x * T.w + l.y * T.z, l.z) / vec3(W.xy, 1.0);
  // The whimsy's cartoon (Truck.domeShape) undone, so the box is tested as it was built: its
  // stretch and puffing, then its rounding (toontruck.ts toonRound scales a point's place in the
  // rounded bands, d, by its largest part over its length, so d's direction keeps).
  m.y = (m.y + H.y) / X.y - H.y;
  vec3 bl = 1.0 - min(m * m / (H.xyz * H.xyz), vec3(1.0));
  m.z /= 1.0 + X.z * bl.x * bl.y;
  m.y = (m.y + H.y) / (1.0 + 0.6 * X.z * bl.x * bl.z) - H.y;
  vec3 st = vec3(m.x > 0.0 ? S.z : S.w, S.x, S.y), rd = vec3(m.x > 0.0 ? R.z * smoothstep(X.x - 0.05, X.x + 0.25, m.y) : R.w, R.x, R.y);
  vec3 am = vec3(abs(m.x), m.y, abs(m.z)), d = max(am - st, 0.0) / max(rd, 1e-3) * step(1e-3, rd);
  float dm = max(max(d.x, d.y), d.z);
  if (dm > 0.0) {
    am = mix(am, st + d * (length(d) / dm) * rd, step(1e-6, d));
    m = vec3(sign(m.x) * am.x, am.y, sign(m.z) * am.z);
  }
  // A face is tested W.z further in, along the axes it faces, either way (truck.ts CAB_DOME_OFF).
  vec3 n = vec3(vLampWN.x * T.x - vLampWN.z * T.y, vLampWN.y, vLampWN.x * T.y + vLampWN.z * T.x);
  n = abs(vec3(n.x * T.z + n.y * T.w, -n.x * T.w + n.y * T.z, n.z));
  return all(lessThan(abs(m) - W.z * n, H.xyz)) ? 1.0 - 0.35 * (H.y - m.y) / (2.0 * H.y) : 0.0;   // brightest up by the lamp
}
#endif`;
export const LAMP_BODY = `
    float lit = lampPools();
    float head = 0.0;
#ifndef HEAD_FREE
    if (vLampWP.y < uHeadTop) for (int i = 0; i < ${HEAD_N}; i++) head += headPatch(uHeadLights[i], uHeadDir[i], uHeadY[i]);
    // (Never on what faces down, nor on the sides of what hangs below the road: a freeway deck's
    // underside and girders, seen from the street below. The road itself faces up.)
    head = min(head, 1.3) * smoothstep(-0.35, 0.05, vLampWN.y);
#endif
    // (The two boxes never overlap: a pixel is in one or the other or neither.)
    float dome = 0.0;
#ifndef DOME_FREE
    for (int b = 0; b < 14; b += 7) dome = max(dome, domeLit(uInterior[b], uInterior[b + 1], uInterior[b + 2], uInterior[b + 3], uInterior[b + 4], uInterior[b + 5], uInterior[b + 6]));
#endif
    // Light scales with the surface's own colour (plus a little, so dark asphalt still shows it).
    totalEmissiveRadiance += (diffuseColor.rgb * 1.2 + 0.045) * uLampLightOn * (vec3(1.0, 0.68, 0.36) * min(lit, 1.3) + vec3(1.0, 0.93, 0.8) * head + vec3(1.0, 0.95, 0.85) * dome);`;
// The declarations that LAMP_GLSL needs in a fragment shader, the same uniforms, and the defines that
// compile in what LAMPS asks for: 1 the map, 2 the headlights too, 3 the dome lights too.
export const LAMP_DECL = `
varying vec3 vLampWP;
#if !defined(HEAD_FREE) || !defined(DOME_FREE)
varying vec3 vLampWN;
#endif
uniform float uLampLightOn;
uniform sampler2D uLampMap;
uniform vec4 uLampMapBox;
uniform vec2 uLampMapY;
#ifndef HEAD_FREE
uniform vec4 uHeadLights[${HEAD_N}];
uniform float uHeadY[${HEAD_N}];
uniform float uHeadTop;
uniform vec2 uHeadDir[${HEAD_N}];
#endif
#ifndef DOME_FREE
uniform vec4 uInterior[14];
#endif`;
export const LAMP_UNIFORMS = {
  uLampLightOn: LAMPS_ON, uLampMap: LAMP_MAP, uLampMapBox: LAMP_MAP_BOX, uLampMapY: LAMP_MAP_Y,
  uHeadLights: HEAD_LIGHTS, uHeadY: HEAD_Y, uHeadDir: HEAD_DIR, uHeadTop: HEAD_TOP, uInterior: INTERIOR_LIGHT,
};
export const lampDefines = (lamps: number): Record<string, string> => lamps ? { CLAY_LAMPS: "", ...(lamps < 2 ? { HEAD_FREE: "" } : {}), ...(lamps < 3 ? { DOME_FREE: "" } : {}) } : {};
