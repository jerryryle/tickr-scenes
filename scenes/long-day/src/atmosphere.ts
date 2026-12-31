// Time of day and weather on screen.
// The time of day is the real local time on the board's clock (timeOfDay "cycle"; "day", "dusk"
// and "night" pin it): scene time t maps to the wall clock at setup plus t, so scrubbing the
// preview moves the sun too. The sun's height through the day sets the sky, the light and the
// haze, and the sky dome in the backdrop pass shades the horizon (a warm glow at dawn and golden
// hour, a cool one at night); after dark the windows and streetlights come on and the truck runs its
// headlights.
// The weather (climate.ts) comes from the city, blended across the country drive: cloud greys
// the sky and flattens the light, fog pulls the haze in, rain and snow fall around the camera
// (stateless: every drop's position is a function of t), and storms flash.
import type { ScifiAir } from "./city-scifi/scifi-air.ts";
import * as THREE from "three@0.187.0";
import { hash2, mulberry32 } from "./rng.ts";
import { markInstances } from "./geom.ts";
import { elevationAt, glowAt, sunTimes } from "./dayclock.ts";
import { Engine } from "./engine.ts";
import { startClock, weatherMix } from "./climate.ts";
import type { WeatherMix } from "./climate.ts";
import { Backdrop, hazeColor, fogSkyline, skylineGlowNight } from "./backdrop.ts";
import { Clouds } from "./clouds.ts";
import { SK_PAPER } from "./city-sketch/sketch-style.ts";
import { STYLE_SCIFI } from "./city-scifi/scifi-style.ts";
import { pbkGlowMat, pbkFog, PBK_FOG_DAY, PBK_FOG_NIGHT, PBK_FOG_NEAR, PBK_FOG_FAR, PBK_FOG_PULL } from "./city-popup/popup-backdrop.ts";
import { LAMPS_ON, NIGHT_GLOW, SCENE_LAMPS } from "./nightlight.ts";
import type { Ground } from "./ground.ts";

// Storybrook's night sky, dark blue construction paper, and its horizon, and its paper raindrops
// (Atmosphere.collage).
const KGA_NIGHT = 0x1c2c78, KGA_NIGHT_LOW = 0x34479a, KGA_RAIN = 0x3d8bff;
export function applyLampGlow(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uLampsOn = LAMPS_ON;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aAux;\nvarying float vLampTag;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLampTag = aAux.z;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n#define SK_LAMP_TAG\nvarying float vLampTag;\nuniform float uLampsOn;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (vLampTag < -2.5 && vLampTag > -3.5) totalEmissiveRadiance += uLampsOn * vec3(1.0, 0.92, 0.7) * 1.4;
  else if (vLampTag < -3.5 && vLampTag > -4.5) totalEmissiveRadiance += uLampsOn * vec3(1.0, 0.08, 0.06) * 1.1;`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|lamps-v1";
  mat.needsUpdate = true;
}

// Streetlight on people and things: the pools below are painted on the ground, so anything
// standing in one (the driver, a load, pedestrians) gets the same warm light from the nearest
// lamps through this. City chunks register their lamp heads (LAMP_SITES: an object and its lamps
// in its own coordinates, and how strong their light is, userData.lampPool, 1 if unset);
// updateLampLights picks the few nearest a point each frame and paints their pools into the lamp map.
export const LAMP_SITES = new Map<THREE.Object3D, number[]>();
const LAMP_N = 32, SCENE_LAMP = 0.6;   // how many lamps light the map, and how strong the light on a scene is (SCENE_LAMPS)
// How far below a lamp its pool still lights (m). In a hill town 10, so a lamp on a terrace's edge
// leaves the ground a step or more below dark; elsewhere unbounded, as it always was (setLampReach).
// The lamp map's heights reach lmBelow under the truck and lmRange over that floor. In a town whose
// ground peaks over 40 m the floor sinks by the excess and the range grows by twice it, so a lamp at
// a 70 m mesa's foot or top still fits.
let lampReach = 1e9, lmBelow = 48, lmRange = 128;
export function setLampReach(hill: boolean, peak = 0) {
  lampReach = hill ? 10 : 1e9;
  const over = Math.max(0, Math.ceil(peak) - 40);
  lmBelow = 48 + over; lmRange = 128 + 2 * over; LAMP_MAP_Y.value.y = lmRange;
}
// The lamp map is a texture laid flat over the ground round the truck, with the lamps' pools
// painted into it on the CPU, so a pixel reads its streetlight in one texture fetch. (Testing every
// lamp at every pixel cost Storybrook's nights 3.5 ms of the board's GPU a frame.) A texel is
// LM_TEXEL metres square. R holds the pools' sum over LM_LIT_MAX, G the height of the highest lamp
// lighting the texel and B the lowest height its light reaches, both as a fraction of lmRange over
// the map's floor (LAMP_MAP_Y). Heights go a little past a pool's rim, so a pixel there filters
// between heights only where its light is nothing. The map's corner and floor snap to LM_SNAP
// metres, so its texels stay put as the truck moves and it is painted again only when a lamp, the
// corner or the floor changes.
const LM_SIZE = 256, LM_TEXEL = 1, LM_SNAP = 8, LM_LIT_MAX = 1.3, LM_POOL = 8;
// The light fades out from LM_FADE_BELOW metres under the highest lamp to LM_FADE_ABOVE over it, so it
// leaves no line on a wall or a tree. It ends below a freeway's deck, 2.4 m over most lamps (FW_TOP).
const LM_FADE_BELOW = 2.5, LM_FADE_ABOVE = 2;
const lmData = new Uint8Array(LM_SIZE * LM_SIZE * 4);
const lmLit = new Float32Array(LM_SIZE * LM_SIZE), lmHi = new Float32Array(LM_SIZE * LM_SIZE).fill(-Infinity), lmLo = new Float32Array(LM_SIZE * LM_SIZE).fill(Infinity);
const LAMP_MAP = { value: (() => { const t = new THREE.DataTexture(lmData, LM_SIZE, LM_SIZE); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })() };
const LAMP_MAP_BOX = { value: new THREE.Vector4(0, 0, 1 / (LM_SIZE * LM_TEXEL), 0) };   // the map's corner (x, z), and 1 over its width
const LAMP_MAP_Y = { value: new THREE.Vector2(0, 128) };   // its floor, and lmRange (setLampReach)
const lmBoxes: number[] = [];   // the texel boxes painted last (first column, first row, last column, last row)
const lmKey: number[] = [];   // what the map was painted from: its corner, floor and reach, then each lamp
// How much lamplight falls at a point, as lampPools reads it for a pixel: 0 to LM_LIT_MAX.
export function lampLightAt(x: number, y: number, z: number): number {
  const i = Math.floor(x - LAMP_MAP_BOX.value.x), j = Math.floor(z - LAMP_MAP_BOX.value.y), t = j * LM_SIZE + i;
  return i < 0 || j < 0 || i >= LM_SIZE || j >= LM_SIZE || y < lmLo[t] ? 0 : Math.min(LM_LIT_MAX, lmLit[t]) * (1 - THREE.MathUtils.smoothstep(y, lmHi[t] - LM_FADE_BELOW, lmHi[t] + LM_FADE_ABOVE));
}
type Lamp = { d: number; x: number; y: number; z: number; w: number; fill?: true };   // (`fill`: where others light a place as well as it would, it adds nothing)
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
      lmLit[t] = L.fill ? Math.max(lmLit[t], lit) : lmLit[t] + lit;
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
// box's middle a face is tested (truck.ts CAB_DOME_OFF), and its w is the sine of the body's roll.
export const INTERIOR_LIGHT = { value: Array.from({ length: 14 }, () => new THREE.Vector4()) };
// Whether a dome light this frame could light anything inside world-space sphere S. A material drawn only
// where none does can leave them out (defines DOME_FREE).
export function domeReaches(S: THREE.Sphere): boolean {
  const U = INTERIOR_LIGHT.value;
  for (let b = 0; b < 14; b += 7) if (U[b + 1].w >= 0.5 && Math.hypot(S.center.x - U[b].x, S.center.y - U[b].y, S.center.z - U[b].z) < S.radius + Math.sqrt(U[b + 4].w)) return true;
  return false;
}
const lampTmp = new THREE.Vector3();
// A spaceship's floodlights, x, y, z and strength each (longday.ts shipFloods), lit as lamps are.
export const SHIP_FLOODS: number[] = [];
// `only`, where it is given, is the one object whose lamps are lit: a marvel's show while the town is hidden (marvel-runner.ts).
export function updateLampLights(at: THREE.Vector3, only: THREE.Object3D | null = null) {
  const best: Lamp[] = [];
  if (LAMPS_ON.value > 0) for (let i = 0; i < SHIP_FLOODS.length; i += 4) best.push({ d: 0, x: SHIP_FLOODS[i], y: SHIP_FLOODS[i + 1], z: SHIP_FLOODS[i + 2], w: SHIP_FLOODS[i + 3] });
  if (LAMPS_ON.value > 0) for (const [obj, lamps] of LAMP_SITES) {
    // (What is still being built is in no scene yet, and has no place to light.)
    let top = obj, own = !only || obj === only;
    while (top.parent) { top = top.parent; own ||= top === only; }
    if (!own || !(top as THREE.Scene).isScene) continue;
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
  // (Ties broken by position: LAMP_SITES's order depends on which chunks were built when, and a
  // scrubbed frame must light the same lamps as the played one.)
  best.sort((a, b) => a.d - b.d || a.x - b.x || a.z - b.z || a.y - b.y);
  if (best.length > LAMP_N) best.length = LAMP_N;
  // (The chosen lamps are put in order of position, so two that swap places by distance as the truck moves leave the key as it was.)
  best.sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y || a.w - b.w);
  // (Last, so each is measured against all the others.)
  if (LAMPS_ON.value > 0) for (let i = 0; i < SCENE_LAMPS.length; i += 3) best.push({ d: 0, x: SCENE_LAMPS[i], y: SCENE_LAMPS[i + 1], z: SCENE_LAMPS[i + 2], w: SCENE_LAMP, fill: true });
  // (The map's middle within LM_SNAP / 2 of the point, so a lamp's pool, 110 m from it at most, stays inside the map.)
  const half = (LM_SIZE * LM_TEXEL) / 2, x0 = Math.round(at.x / LM_SNAP) * LM_SNAP - half, z0 = Math.round(at.z / LM_SNAP) * LM_SNAP - half;
  const y0 = Math.round(at.y / LM_SNAP) * LM_SNAP - lmBelow;
  const key = [x0, z0, y0, lampReach, lmRange];
  for (const b of best) key.push(b.x, b.y, b.z, b.w);
  if (key.length === lmKey.length && key.every((v, i) => v === lmKey[i])) return;
  lmKey.length = 0; lmKey.push(...key);
  paintLampMap(best, x0, z0, y0);
}
// The light's shader code: the streetlights' pools read from the lamp map, and a function for a
// headlight and for a dome-lit box, each called once for every slot of its uniform array in a loop.
// The board's GPU reads a uniform array at an index that varies through its texture unit, a memory
// read per slot per pixel; written out a call apiece, though, they made every lit program compile so
// much slower that the board's setup grew by 5 s, past the 15 s it allows a scene before its first
// frame. A headlight skips its arithmetic outside its oval, and a dome light outside its box's
// bounding sphere.
const LAMP_GLSL = `
float lampPools() {   // the pools at this pixel: fading out round the highest lamp's height, and no lower than its light reaches
  vec4 m = texture2D(uLampMap, (vLampWP.xz - uLampMapBox.xy) * uLampMapBox.z);
  float y = (vLampWP.y - uLampMapY.x) / uLampMapY.y;
  return m.r * ${LM_LIT_MAX.toFixed(2)} * (1.0 - smoothstep(m.g - ${LM_FADE_BELOW.toFixed(1)} / uLampMapY.y, m.g + ${LM_FADE_ABOVE.toFixed(1)} / uLampMapY.y, y)) * step(m.b, y);
}
// Headlights: an oval ahead of each vehicle, low down over the road it is on (not on what is under
// it: the street under a freeway). The light comes from the oval's near end, about where the
// vehicle is, and a face standing up in it is lit only where that point is in front of it: a
// freeway's walls on the side towards the road, a train across a level crossing on the side the
// truck sees.
// dir holds the heading's cosine and sine, and the vehicle's forward direction is cos along x and
// minus sin along z.
float headPatch(vec4 V, vec2 dir, float y) {
  if (V.w <= 0.0) return 0.0;
  vec2 hd = vLampWP.xz - V.xy;
  float sz = 0.55 + 0.45 * V.w;
  if (dot(hd, hd) >= 72.25 * sz * sz) return 0.0;   // (past 8.5 sz, the oval's long radius)
  vec2 hl = vec2(hd.x * dir.x - hd.y * dir.y, hd.x * dir.y + hd.y * dir.x) / (vec2(8.5, 3.6) * sz);
  float dy = vLampWP.y - y, front = -dot(vLampWN.xz, hd + 8.5 * sz * vec2(dir.x, -dir.y));   // (front: how far in front of the face the light stands, m)
  return V.w * (1.0 - smoothstep(0.15, 1.0, dot(hl, hl))) * (1.0 - smoothstep(1.0, ${HEAD_RISE.toFixed(1)}, dy)) * smoothstep(-2.5, -1.5, dy)
    * max(step(0.5, vLampWN.y), smoothstep(-0.6, -0.3, dy) * smoothstep(0.0, 0.5, front));
}
// Dome lights: anything inside the cargo box or the cab (Truck.cargoLight, Truck.cabLight).
float domeLit(vec4 C, vec4 H, vec4 S, vec4 R, vec4 X, vec4 T, vec4 W) {
  vec3 q = vLampWP - C.xyz;
  if (H.w < 0.5 || dot(q, q) >= X.w) return 0.0;
  vec3 l = vec3(q.x * T.x - q.z * T.y, q.y, q.x * T.y + q.z * T.x);
  // (Tilted with the body: T.zw is its pitch's cosine and sine, and roll its roll's. Its squash and stretch, W.xy, are
  // then undone, so the closed rear door, a few centimetres behind the box, stays out of it.)
  vec2 roll = vec2(sqrt(1.0 - W.w * W.w), W.w);
  vec3 m = vec3(l.x * T.z + l.y * T.w, -l.x * T.w + l.y * T.z, l.z);
  m = vec3(m.x, m.y * roll.x + m.z * roll.y, m.z * roll.x - m.y * roll.y) / vec3(W.xy, 1.0);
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
  n = vec3(n.x * T.z + n.y * T.w, -n.x * T.w + n.y * T.z, n.z);
  n = abs(vec3(n.x, n.y * roll.x + n.z * roll.y, n.z * roll.x - n.y * roll.y));
  return all(lessThan(abs(m) - W.z * n, H.xyz)) ? 1.0 - 0.35 * (H.y - m.y) / (2.0 * H.y) : 0.0;   // brightest up by the lamp
}`;
const LAMP_BODY = `
    float lit = lampPools();
    float head = 0.0;
    if (vLampWP.y < uHeadTop) for (int i = 0; i < ${HEAD_N}; i++) head += headPatch(uHeadLights[i], uHeadDir[i], uHeadY[i]);
    // (Never on what faces down, nor on the sides of what hangs below the road: a freeway deck's
    // underside and girders, seen from the street below. The road itself faces up.)
    head = min(head, 1.3) * smoothstep(-0.35, 0.05, vLampWN.y);
    // (The two boxes never overlap: a pixel is in one or the other or neither.)
    float dome = 0.0;
#ifndef DOME_FREE
    for (int b = 0; b < 14; b += 7) dome = max(dome, domeLit(uInterior[b], uInterior[b + 1], uInterior[b + 2], uInterior[b + 3], uInterior[b + 4], uInterior[b + 5], uInterior[b + 6]));
#endif
    // Light scales with the surface's own colour (plus a little, so dark asphalt still shows it).
    totalEmissiveRadiance += (diffuseColor.rgb * 1.2 + 0.045) * uLampLightOn * (vec3(1.0, 0.78, 0.5) * min(lit, 1.3) + vec3(1.0, 0.93, 0.8) * head + vec3(1.0, 0.95, 0.85) * dome);`;
export function applyLampLight(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uLampLightOn = LAMPS_ON;
    shader.uniforms.uLampMap = LAMP_MAP; shader.uniforms.uLampMapBox = LAMP_MAP_BOX; shader.uniforms.uLampMapY = LAMP_MAP_Y;
    shader.uniforms.uHeadLights = HEAD_LIGHTS; shader.uniforms.uHeadY = HEAD_Y; shader.uniforms.uHeadDir = HEAD_DIR; shader.uniforms.uHeadTop = HEAD_TOP;
    shader.uniforms.uInterior = INTERIOR_LIGHT;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLampWP;\nvarying vec3 vLampWN;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  { vec4 lw = vec4(transformed, 1.0);
    vec3 ln = objectNormal;
  #ifdef USE_INSTANCING
    lw = instanceMatrix * lw; ln = mat3(instanceMatrix) * ln;
  #endif
    vLampWP = (modelMatrix * lw).xyz; vLampWN = normalize(mat3(modelMatrix) * ln); }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vLampWP;
varying vec3 vLampWN;
uniform float uLampLightOn;
uniform sampler2D uLampMap;
uniform vec4 uLampMapBox;
uniform vec2 uLampMapY;
uniform vec4 uHeadLights[${HEAD_N}];
uniform float uHeadY[${HEAD_N}];
uniform float uHeadTop;
uniform vec2 uHeadDir[${HEAD_N}];
uniform vec4 uInterior[14];
${LAMP_GLSL}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (uLampLightOn > 0.0) {
${LAMP_BODY}
  }`);
  };
  mat.customProgramCacheKey = () => prevKey() + `|lamplight-v22`;
  mat.needsUpdate = true;
}

// Pools of light on the ground after dark (under streetlights, ahead of the headlights): soft
// discs added on top of what is there, bright in the middle and fading to nothing at the rim,
// drawn only when it is dark enough to see them.
function makePoolMaterial() {
  return new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
const poolMat = makePoolMaterial();
export class PoolBuilder {
  private pos: number[] = []; private col: number[] = []; private c = new THREE.Color();
  mark() { return this.pos.length; }
  // Put the pools added since mark m0 into a part's frame (city.ts).
  transformFrom(m0: number, f: { ox: number; oz: number; rot: number }) {
    const c = Math.cos(f.rot), s = Math.sin(f.rot), P = this.pos;
    for (let o = m0; o < P.length; o += 3) { const x = P[o], z = P[o + 2]; P[o] = f.ox + c * x + s * z; P[o + 2] = f.oz - s * x + c * z; }
  }
  // A disc at (x, y, z), radii rx along yaw's forward and rz across it.
  disc(x: number, y: number, z: number, rx: number, rz: number, yaw: number, color: number, strength: number, seg = 14) {
    this.c.set(color).multiplyScalar(strength);
    const fx = Math.cos(yaw), fz = -Math.sin(yaw);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (a: number) => [x + fx * Math.cos(a) * rx + fz * Math.sin(a) * rz, y, z + fz * Math.cos(a) * rx - fx * Math.sin(a) * rz];
      for (const v of [[x, y, z], p(a1), p(a0)]) this.pos.push(...v);
      this.col.push(this.c.r, this.c.g, this.c.b, 0, 0, 0, 0, 0, 0);
    }
  }
  build(material: THREE.Material = poolMat): THREE.Mesh | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.Mesh(g, material); m.renderOrder = 1;
    return m;
  }
}

const SKY_KEYS: [number, number][] = [   // sun elevation (sin) -> clear sky colour
  [-0.35, 0x050b1e], [-0.12, 0x1a1f52], [-0.02, 0x5a3a78], [0.04, 0xd8683e], [0.12, 0xe89a5a], [0.22, 0x3f7ad0],
];
// The whimsy city's own light, blended in by the whimsy weight (update's `whimsy`): an indigo
// night, a salmon dawn and an apricot golden hour, with no royal-blue dip before its day sky.
const WHIMSY_SKY_KEYS: [number, number][] = [
  [-0.35, 0x1c1452], [-0.12, 0x2e2470], [-0.02, 0x7a3c8e], [0.04, 0xff7a7a], [0.12, 0xffa066], [0.22, 0x58a6ea],
];
const HAZE_DAY = new THREE.Color(0xa8c2ec);

export class Atmosphere {
  // The wall clock at scene time 0, which dates the sun's day, and the hour at scene time t, which
  // the journey keeps (longday.ts points it at journey.hourAt, so a visit's pinned hour holds here too).
  wall0 = startClock().getTime();
  hourOf: (t: number) => number = () => 12.5;
  readonly sky = new THREE.Color(); readonly haze = new THREE.Color();
  elevation = 1; night = 0; weather: WeatherMix = weatherMix("clear");
  private tmp = new THREE.Color(); private tmp2 = new THREE.Color();
  private rain: THREE.InstancedMesh; private snow: THREE.InstancedMesh;
  private stars: THREE.InstancedMesh; private moon: THREE.Mesh;
  private clouds: Clouds;
  private dome: THREE.Mesh; private zenith = { value: new THREE.Color() }; private horizon = { value: new THREE.Color() };
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private sc = new THREE.Vector3(1, 1, 1);
  private fwd = new THREE.Vector3();
  flash = 0;

  // (The rain's and the snow's shapes: here, and Storybrook's, Atmosphere.collage.)
  private rainGeo = new THREE.BoxGeometry(0.03, 0.9, 0.03); private snowGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  private kgRainGeo = new THREE.LatheGeometry([[0, -0.2], [0.07, -0.15], [0.085, -0.07], [0.05, 0.06], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 6);
  private kgSnowGeo = new THREE.IcosahedronGeometry(0.14, 0);

  constructor(private scene: THREE.Scene, backdropScene: THREE.Scene) {
    this.rain = new THREE.InstancedMesh(this.rainGeo, new THREE.MeshBasicMaterial({ color: 0xaab8cc, fog: false }), 900);
    this.snow = new THREE.InstancedMesh(this.snowGeo, new THREE.MeshBasicMaterial({ color: 0xf4f7fa, fog: false }), 700);
    for (const m of [this.rain, this.snow]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
    // Stars and the moon, in the backdrop's pass (they never move with the truck).
    this.stars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 260);
    const r = mulberry32(0x57a25);
    for (let i = 0; i < 260; i++) {
      const az = r() * Math.PI * 2, el = 0.08 + Math.asin(r()) * 0.9, d = 3000, s = 5 + r() * 7;
      this.m4.compose(this.v.set(Math.cos(az) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d), this.q, this.sc.set(s, s, s));
      this.stars.setMatrixAt(i, this.m4);
    }
    this.moon = new THREE.Mesh(new THREE.IcosahedronGeometry(60, 1), new THREE.MeshBasicMaterial({ color: 0xf2eedc, fog: false }));
    this.stars.frustumCulled = false;
    // The sky is a dome behind them, shaded from the horizon's colour up to the sky's over the lowest
    // 19 degrees, about as much sky as a street shot shows. Update sets both colours.
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(3600, 24, 12), new THREE.ShaderMaterial({
      uniforms: { uZenith: this.zenith, uHorizon: this.horizon }, side: THREE.BackSide, depthWrite: false,
      vertexShader: "varying float vUp;\nvoid main() { vUp = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 uZenith; uniform vec3 uHorizon; varying float vUp;
void main() { gl_FragColor = vec4(mix(uHorizon, uZenith, smoothstep(0.0, 0.32, max(vUp, 0.0))), 1.0);
#include <colorspace_fragment>
}`,
    }));
    this.dome.renderOrder = -1; this.dome.frustumCulled = false;
    backdropScene.add(this.dome, this.stars, this.moon);
    this.clouds = new Clouds(backdropScene, this.zenith, this.horizon);
  }

  // Make everything drawable for a precompile (or put it back).
  prepare(on: boolean) {
    this.rain.count = this.snow.count = on ? 1 : 0;
    this.stars.visible = this.moon.visible = this.clouds.mesh.visible = pbkGlowMat.visible = on;
  }

  // Hours (0..24) at scene time t.
  hourAt(t: number) { return this.hourOf(t); }
  private sunTimes() { return sunTimes(this.wall0); }
  elevationAt(h: number) { return elevationAt(this.wall0, h); }
  glowAt(h: number, weather: WeatherMix) { return glowAt(this.wall0, h, weather); }
  // The sky colour at elevation e from keys, ending in the day sky.
  private keyed(out: THREE.Color, keys: [number, number][], e: number, daySky: number) {
    let i = 0;
    while (i < keys.length - 1 && e > keys[i + 1][0]) i++;
    if (e < keys[0][0]) return out.setHex(keys[0][1]);
    const [e0, c0] = keys[i], [e1, c1] = i < keys.length - 1 ? keys[i + 1] : [0.35, daySky];
    return out.setHex(c0).lerp(this.tmp.setHex(c1), THREE.MathUtils.clamp((e - e0) / (e1 - e0), 0, 1));
  }
  // Work out the sky, light and haze for scene time t and the weather, and apply them. `whimsy` is
  // how far the whimsy city's own light is blended in (longday.ts: the trucks' toon weight), and
  // `themed` how far any theme's land is, whose sky has none of the clouds (clouds.ts).
  update(t: number, engine: Engine, backdrop: Backdrop, daySky: number, weather: WeatherMix, whimsy = 0, themed = whimsy) {
    this.weather = weather;
    const h = this.hourAt(t), { rise, set } = this.sunTimes(), e = this.elevationAt(h);
    this.elevation = e;
    const dayK = THREE.MathUtils.smoothstep(e, -0.06, 0.2);
    this.night = 1 - THREE.MathUtils.smoothstep(e, -0.08, 0.06);
    // Clear sky by elevation, the city's day sky at the top; the whimsy's keys by its weight.
    this.keyed(this.sky, SKY_KEYS, e, daySky);
    if (whimsy > 0) this.sky.lerp(this.keyed(this.tmp2, WHIMSY_SKY_KEYS, e, daySky), whimsy);
    // Cloud greys it towards a sky-bright grey; fog whitens it.
    const lum = 0.15 + 0.75 * dayK;
    // (A slate blue rather than a pale grey: grey fills light every emitter and read as a glow.)
    this.tmp.setRGB(0.3 * lum, 0.38 * lum, 0.52 * lum, THREE.SRGBColorSpace);
    this.sky.lerp(this.tmp, weather.cloud * 0.85);
    // Storm lightning: brief flashes now and then, a function of t.
    const slot = Math.floor(t / 5.3), ph = t - slot * 5.3;
    this.flash = weather.storm > 0.5 && hash2(slot, 1, 0x11, 0xf1a5) < 0.35 && (ph < 0.12 || (ph > 0.22 && ph < 0.3)) ? 1 : 0;
    if (this.flash) this.sky.lerp(this.tmp.setHex(0xdfe6ff), 0.7);
    // Haze: the sky towards a pale blue by day, the sky darkened by night, whiter in fog. (The
    // whimsy's night haze stays in the sky's own violet, so far towers don't go grey.)
    const hazeNight = 0.12 - 0.09 * whimsy;
    this.haze.copy(this.sky).lerp(this.tmp.copy(HAZE_DAY).multiplyScalar(hazeNight + (1 - hazeNight) * dayK), 0.3);
    this.haze.lerp(this.tmp.setRGB(0.5 * lum + 0.06, 0.56 * lum + 0.06, 0.66 * lum + 0.06, THREE.SRGBColorSpace), weather.fog * 0.5);
    engine.sky.copy(this.sky); engine.fog.color.copy(this.haze);
    // The horizon is paler by day, towards the haze. It glows warm at dawn and golden hour, and at
    // night it glows slate blue, or violet and brighter in the whimsy. Cloud covers the glows.
    const glowK = THREE.MathUtils.smoothstep(e, -0.08, -0.02) * (1 - THREE.MathUtils.smoothstep(e, 0.12, 0.24)), clear = 1 - weather.cloud;
    this.zenith.value.copy(this.sky);
    this.horizon.value.copy(this.sky).lerp(this.haze, 0.5 * dayK)
      .lerp(this.tmp.setHex(0x34407a).lerp(this.tmp2.setHex(0x4a3a90), whimsy), (0.3 + 0.1 * whimsy) * this.night * clear).lerp(this.tmp.setHex(0xffd0a0), 0.4 * glowK * clear);
    // The backdrop's colours were baked against its day haze: scale them to tonight's.
    const base = hazeColor(daySky);
    const tint = backdrop.mat;
    tint.color.setRGB(Math.min(1.2, this.haze.r / base.r), Math.min(1.2, this.haze.g / base.g), Math.min(1.2, this.haze.b / base.b));
    // Light: a warm low sun, flattened by cloud; a cool moon after dark.
    const az = Math.PI * (0.15 + 0.7 * THREE.MathUtils.clamp((h - rise) / (set - rise), 0, 1));
    const sunUp = e > -0.02;
    const el = sunUp ? Math.max(0.05, Math.asin(Math.min(1, e))) : 0.7;
    const daz = sunUp ? az : az + Math.PI;
    engine.sunDir.set(-Math.cos(daz) * Math.cos(el) * 80, Math.sin(el) * 80, -Math.sin(daz) * Math.cos(el) * 80 + 20);
    const warm = THREE.MathUtils.smoothstep(e, 0.02, 0.35);
    if (sunUp) {
      engine.sun.color.setHex(0xffb070).lerp(this.tmp.setHex(0xffffff), warm);
      engine.sun.intensity = Engine.DAY.sun * THREE.MathUtils.smoothstep(e, -0.02, 0.18) * (1 - 0.75 * weather.cloud);
    } else {
      engine.sun.color.setHex(0x9ab0ff).lerp(this.tmp.setHex(0xb4aaff), whimsy);
      engine.sun.intensity = (0.6 + 0.15 * whimsy) * (1 - weather.cloud);
    }
    // (The whimsy's night is lit brighter, from a lilac sky over a plum ground.)
    const hemiNight = 0.8 + 0.2 * whimsy;
    engine.hemi.intensity = (hemiNight + (2 - hemiNight) * dayK) * (1 - 0.15 * weather.cloud) + this.flash * 2;
    // (By day the whimsy's light bounces a bright, warm cream off its pale pavements, where other
    // cities' bounce is an olive brown, so its walls in shade stay candy rather than going muddy.)
    engine.hemi.color.setHex(0x5a6ab0).lerp(this.tmp.setHex(0x7a6ac8), whimsy).lerp(this.tmp.setHex(0xcfe6ff).lerp(this.tmp2.setHex(0xffffff), whimsy), dayK);
    engine.hemi.groundColor.setHex(0x1a1a28).lerp(this.tmp.setHex(0x3a2448), whimsy).lerp(this.tmp.setHex(0x4a4030).lerp(this.tmp2.setHex(0xf0e4cc), whimsy), dayK);
    poolMat.opacity = this.night; poolMat.visible = this.night > 0.03;
    NIGHT_GLOW.value = this.glowAt(h, weather);
    // Stars and the moon: clear nights only.
    const starK = this.night * (1 - weather.cloud);
    this.stars.visible = this.moon.visible = starK > 0.05;
    (this.stars.material as THREE.MeshBasicMaterial).color.setScalar(starK);
    // (The whimsy's moon is a big butter one, low enough to show over its streets.)
    (this.moon.material as THREE.MeshBasicMaterial).color.setHex(0xf2eedc).lerp(this.tmp.setHex(0xfff0b8), whimsy).multiplyScalar(starK);
    this.moon.position.set(-Math.cos(daz) * 1700, 900 - 450 * whimsy, -Math.sin(daz) * 1700);
    this.moon.scale.setScalar(1 + 1.2 * whimsy);
    this.clouds.update(t, weather, engine.sunDir, this.night, glowK, 1 - themed);
    // Snow dims with the light, so it doesn't sparkle white in the dark.
    (this.snow.material as THREE.MeshBasicMaterial).color.setHex(0xf4f7fa).multiplyScalar(0.35 + 0.65 * dayK);
  }

  // The sketch city draws on paper (sketch.ts): its sky, haze and backdrop go towards the paper by
  // `w` (how much of the frame is the sketch), so the pass turns them to slate after dark. While the
  // sketch's own sky is up, the stars and the moon are left to it (city-sketch/sketch-sky.ts).
  // (`ownSky`: the sketch's own sky is up, its moon and stars drawn, so this sky's are hidden.)
  paper(w: number, engine: Engine, backdrop: Backdrop, ownSky: boolean) {
    if (ownSky) this.stars.visible = this.moon.visible = false;
    this.clouds.fade(1 - w);
    if (w <= 0) return;
    const P = this.tmp.setHex(SK_PAPER);
    engine.sky.lerp(P, w); engine.fog.color.lerp(P, w); this.zenith.value.lerp(P, w); this.horizon.value.lerp(P, w);
    backdrop.mat.color.lerp(this.tmp2.setRGB(1, 1, 1), w);
  }

  // This sets Storybrook's sky and weather. `pop` says how far the pop-up town has reached the land,
  // from 0 to 1 (city-popup/popup-theme.ts). Once it is halfway, its own paper sun, moon and stars are
  // up (city-popup/popup-street.ts KgSky), so this sky's are hidden. After dark the sky goes to dark
  // blue paper, a little lighter at the horizon. Rain falls as fat drops of blue paper and snow as
  // balls of cotton wool. In fog the haze, the sky and the backdrop's fog all go to one sugar-paper
  // tint by `pop` (city-popup/popup-backdrop.ts). It is called after update and paper, in every city.
  collage(pop: number, engine: Engine) {
    const on = pop >= 0.5;
    this.clouds.fade(1 - pop);
    this.rain.geometry = on ? this.kgRainGeo : this.rainGeo; this.snow.geometry = on ? this.kgSnowGeo : this.snowGeo;
    (this.rain.material as THREE.MeshBasicMaterial).color.setHex(on ? KGA_RAIN : 0xaab8cc);
    // (Only real fog: rain's and snow's light haze leave the tint away or nearly.)
    const fog = THREE.MathUtils.clamp((this.weather.fog - 0.2) / 0.6, 0, 1), k = fog * pop;
    fogSkyline(this.haze, fog);
    pbkGlowMat.color.setRGB(1, 1, 1).lerp(skylineGlowNight, 1 - THREE.MathUtils.smoothstep(this.elevation, -0.15, -0.05)).multiplyScalar(this.night * (1 - 0.7 * this.weather.cloud) * (1 - fog)); pbkGlowMat.visible = this.night > 0.03 && fog < 0.98;
    this.fogPull = PBK_FOG_PULL * k;
    const paper = this.tmp.setHex(PBK_FOG_DAY).lerp(this.tmp2.setHex(PBK_FOG_NIGHT), this.night);
    pbkFog.color.copy(paper);
    pbkFog.near = k > 0.01 ? PBK_FOG_NEAR : 1e6; pbkFog.far = k > 0.01 ? PBK_FOG_NEAR + (PBK_FOG_FAR - PBK_FOG_NEAR) / k : 2e6;
    if (on) {
      this.stars.visible = this.moon.visible = false;
      const n = this.night;
      if (n > 0) { engine.sky.lerp(this.tmp2.setHex(KGA_NIGHT), n); this.zenith.value.lerp(this.tmp2, n); this.horizon.value.lerp(this.tmp2.setHex(KGA_NIGHT_LOW), n); }
    }
    if (k > 0) { engine.fog.color.lerp(paper, k); engine.sky.lerp(paper, k); this.zenith.value.lerp(paper, 0.8 * k); this.horizon.value.lerp(paper, k); }
  }

  // Futura's light, by the fair's reach w: by day (clear and the sun well up) a high-key light as
  // concept B's, white walls lit from a bright sky and a pale bounce, a pale horizon under a deep
  // zenith and the haze pushed back; by night a deep blue sky and a dim ambient, so the lit bands
  // (facade.ts, pale) carry the frame.
  fairLight(w: number, engine: Engine) {
    if (w <= 0) return;
    const d = w * THREE.MathUtils.smoothstep(this.elevation, 0.08, 0.3) * (1 - this.weather.cloud);
    if (d > 0) {
      engine.hemi.color.lerp(this.tmp.setHex(0xeef6ff), d);
      engine.hemi.groundColor.lerp(this.tmp.setHex(0xe0dcc8), d);
      engine.hemi.intensity += (2.6 - engine.hemi.intensity) * d;
      engine.sun.intensity += (1.6 - engine.sun.intensity) * d;
      engine.fog.color.lerp(this.tmp.setHex(0xe6f2f6), d);
      this.horizon.value.lerp(this.tmp.setHex(0xeaf6fa), d);
      this.zenith.value.lerp(this.tmp.setHex(0x58aef0), d); engine.sky.lerp(this.tmp, d);
      engine.fog.near += (engine.fog.far * 0.8 - engine.fog.near) * d;
    }
    const k = this.night * w * (1 - 0.6 * this.weather.cloud);
    if (k <= 0) return;
    engine.sky.lerp(this.tmp.setHex(0x0a1238), k); this.zenith.value.lerp(this.tmp, k);
    this.horizon.value.lerp(this.tmp.setHex(0x34407a), 0.8 * k);
    engine.fog.color.lerp(this.tmp.setHex(0x1c2550), 0.7 * k);
    engine.hemi.intensity *= 1 - 0.55 * k; engine.hemi.color.lerp(this.tmp.setHex(0x34449a), k);
    if (this.elevation <= -0.02) engine.sun.intensity *= 1 - 0.6 * k;   // (the moon, not the sun at dusk)
  }

  // Kneadham's light, by the clay's reach w. By day it is a studio's: a warm lamp for a sun, a soft even fill, and a sky like a
  // painted board. By night the sky is a deep plum blue, with enough light left to see the clay's colours by.
  puttyLight(w: number, engine: Engine) {
    if (w <= 0) return;
    const d = w * THREE.MathUtils.smoothstep(this.elevation, 0.05, 0.3) * (1 - 0.8 * this.weather.cloud);
    if (d > 0) {
      engine.sun.color.lerp(this.tmp.setHex(0xfff0d2), d); engine.hemi.color.lerp(this.tmp.setHex(0xe6f2ff), d); engine.hemi.groundColor.lerp(this.tmp.setHex(0xd8a888), d);
      engine.hemi.intensity += (1.25 - engine.hemi.intensity) * d; engine.sun.intensity += (2.9 - engine.sun.intensity) * d;   // (a studio's key light, over a soft fill)
      this.zenith.value.lerp(this.tmp.setHex(0x3fa6e6), d); engine.sky.lerp(this.tmp, d); this.horizon.value.lerp(this.tmp.setHex(0xbfe8f4), d); engine.fog.color.lerp(this.tmp.setHex(0xb4def0), 0.7 * d);
    }
    const k = this.night * w * (1 - 0.6 * this.weather.cloud);
    if (k <= 0) return;
    engine.sky.lerp(this.tmp.setHex(0x1a1440), k); this.zenith.value.lerp(this.tmp, k); this.horizon.value.lerp(this.tmp.setHex(0x54397c), 0.8 * k);
    engine.fog.color.lerp(this.tmp.setHex(0x2c2154), 0.7 * k); engine.hemi.color.lerp(this.tmp.setHex(0x7a70c4), k); engine.hemi.groundColor.lerp(this.tmp.setHex(0x3a2448), k); engine.hemi.intensity *= 1 + 0.6 * k;
  }

  // Overpost's light (city-scifi/scifi-air.ts), by `w`, how much of the land is the city's: its own sky, haze, sun and shade at every hour.
  // The haze begins close by, but behind the ship (`clear` m off), so that each street of towers is paler than the one before it, and the backdrop's own colours give way to it.
  scifiLight(w: number, engine: Engine, backdrop: Backdrop, air: ScifiAir, clear: number) {
    if (w <= 0) return;
    this.clouds.fade(1 - 0.5 * w);
    engine.sky.lerp(air.top, w); this.zenith.value.lerp(air.top, w); this.horizon.value.lerp(air.low, w);
    engine.fog.color.lerp(this.tmp.copy(air.low).lerp(air.mist, 0.35), w);
    engine.fog.near += (Math.min(engine.fog.far * 0.6, Math.max(engine.fog.far * 0.34, clear)) - engine.fog.near) * w;
    // (The skyline was baked against its own day haze: scaled by this one over that, it stands in this air.)
    const f = engine.fog.color, b = hazeColor(STYLE_SCIFI.sky), c = backdrop.mat.color;
    c.lerp(this.tmp.setRGB(f.r / b.r, f.g / b.g, f.b / b.b), w);
    engine.sun.color.lerp(air.sun, w); engine.sun.intensity += (air.sunK - engine.sun.intensity) * w;
    engine.hemi.color.lerp(air.up, w); engine.hemi.groundColor.lerp(air.down, w); engine.hemi.intensity += (air.hemiK + this.flash * 2 - engine.hemi.intensity) * w;
  }

  // After the view distance is set for the frame: fog weather pulls the haze in, and Storybrook's
  // fog pulls it in by a further fraction, fogPull (collage).
  private fogPull = 0;
  applyFog(engine: Engine) {
    const f = this.weather.fog;
    if (f <= 0.01) return;
    const far = engine.fog.far, near = engine.fog.near;
    engine.fog.far = (far + (Math.max(55, far * 0.4) - far) * f) * (1 - this.fogPull);
    engine.fog.near = Math.min(engine.fog.far - 10, near + (Math.max(8, near * 0.15) - near) * f);
  }

  // Rain and snow in a box ahead of the camera.
  // The world moved by (dx, dz) under the camera: the rain and snow move with it.
  private ox = 0; private oz = 0;
  get falling(): THREE.Object3D[] { return [this.rain, this.snow]; }   // what draws the rain and the snow
  get offset(): [number, number] { return [this.ox, this.oz]; }
  offsetInto(o: [number, number]) { o[0] = this.ox; o[1] = this.oz; return o; }   // (the same, without a new array)
  set offset(o: [number, number]) { [this.ox, this.oz] = o; }
  rebase(dx: number, dz: number) { this.ox = (this.ox + dx) % 4600; this.oz = (this.oz + dz) % 4600; }
  // (The box's middle stands over the ground ahead, a hill town's. Flakes stop at 0.05 m, the
  // water's height, as in a flat city, and the ground hides any that fall below it.)
  // `indoors` says where none falls.
  precipitation(t: number, cam: THREE.Camera, ground: Ground, indoors: ((at: THREE.Vector3) => boolean) | null) {
    const w = this.weather;
    cam.getWorldDirection(this.fwd);
    const cx = cam.position.x + this.fwd.x * 18, cz = cam.position.z + this.fwd.z * 18, g = ground.flat ? 0 : ground.at(cx, cz), cy = g + Math.max(10, (cam.position.y - g) * 0.5);
    const W = 46, H = 26;
    const wrap = (v: number, lo: number, span: number) => lo + ((((v - lo) % span) + span) % span);
    const fill = (mesh: THREE.InstancedMesh, n: number, speed: number, sway: number, salt: number) => {
      mesh.count = n;
      for (let i = 0; i < n; i++) {
        const hx = hash2(i, 1, salt) * W, hz = hash2(i, 2, salt) * W, hy = hash2(i, 3, salt) * H;
        const sw = sway ? Math.sin(t * 0.9 + i) * sway : -t * 2.2;   // snow sways; rain slants with the wind
        const x = wrap(hx + sw + this.ox, cx - W / 2, W), z = wrap(hz + (sway ? Math.cos(t * 0.7 + i * 1.3) * sway : 0) + this.oz, cz - W / 2, W);
        const y = wrap(hy - t * speed, cy - H / 2, H);
        if (sway) this.q.identity(); else this.q.setFromAxisAngle(this.v.set(0, 0, 1), 0.15);
        this.v.set(x, Math.max(0.05, y), z);
        this.m4.compose(this.v, this.q, this.sc.setScalar(indoors?.(this.v) ? 0 : 1));
        mesh.setMatrixAt(i, this.m4);
      }
      markInstances(mesh);
    };
    fill(this.rain, Math.round(900 * Math.min(1, w.rain)), 16, 0, 0x2a1);
    fill(this.snow, Math.round(700 * Math.min(1, w.snow)), 1.6, 0.6, 0x5a0);
  }
}
