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
import * as THREE from "three@0.187.0";
import { hash2, mulberry32 } from "./rng.ts";
import type { Config } from "./env.ts";
import { DEBUG_HOUR } from "./debug.ts";
import { Engine } from "./engine.ts";
import { startClock, weatherMix } from "./climate.ts";
import type { WeatherMix } from "./climate.ts";
import { Backdrop, hazeColor } from "./backdrop.ts";
import { SK_PAPER } from "./city-sketch/sketch-style.ts";
import { pbkGlowMat, pbkFog, PBK_FOG_DAY, PBK_FOG_NIGHT, PBK_FOG_NEAR, PBK_FOG_FAR, PBK_FOG_PULL } from "./city-popup/popup-backdrop.ts";
import { LAMPS_ON, NIGHT_GLOW } from "./nightlight.ts";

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
// updateLampLights picks the few nearest a point each frame.
export const LAMP_SITES = new Map<THREE.Object3D, number[]>();
const LAMP_N = 32;
const LAMP_LIGHTS = { value: Array.from({ length: LAMP_N }, () => new THREE.Vector4(0, -100, 0, 0)) };
const LAMP_COUNT = { value: 0 };   // how many of LAMP_LIGHTS are lamps (the rest are off)
// The truck's headlights on the road ahead: (x, z) of the lit patch's centre, heading, strength.
const HEAD_N = 12;
export const HEAD_LIGHTS = { value: Array.from({ length: HEAD_N }, () => new THREE.Vector4(0, 0, 0, 0)) };   // [0]: the truck, then the nearest traffic (w: strength, also scales the patch)
// The height of the surface each vehicle's lights fall on (the road it is on: up on a freeway,
// a garage's roof, a hill), set with HEAD_LIGHTS.
export const HEAD_Y = { value: Array.from({ length: HEAD_N }, () => 0) };
// Each vehicle's heading as its cosine and sine, worked out once a frame here instead of at every
// pixel (updateHeadDirs, after HEAD_LIGHTS is set).
const HEAD_DIR = { value: Array.from({ length: HEAD_N }, () => new THREE.Vector2(1, 0)) };
export function updateHeadDirs() {
  for (let i = 0; i < HEAD_N; i++) { const V = HEAD_LIGHTS.value[i]; if (V.w > 0) HEAD_DIR.value[i].set(Math.cos(V.z), Math.sin(V.z)); }
}
// The truck's dome lights, cargo box and cab, seven a box (Truck.interiorLight): the fifth's w is the
// square of a radius round the box's centre that holds everything the box can light, the sixth
// is the cosine and sine of its yaw and its pitch, and the seventh's x and y are how far the body
// is scaled along and up (a cartoon's squash and stretch).
export const INTERIOR_LIGHT = { value: Array.from({ length: 14 }, () => new THREE.Vector4()) };
const lampTmp = new THREE.Vector3();
export function updateLampLights(at: THREE.Vector3) {
  const best: { d: number; x: number; y: number; z: number; w: number }[] = [];
  if (LAMPS_ON.value > 0) for (const [obj, lamps] of LAMP_SITES) {
    if (!obj.parent) continue;
    obj.updateWorldMatrix(true, false);
    for (let i = 0; i < lamps.length; i += 3) {
      lampTmp.set(lamps[i], lamps[i + 1], lamps[i + 2]).applyMatrix4(obj.matrixWorld);
      const d = Math.hypot(lampTmp.x - at.x, lampTmp.z - at.z);
      if (d > 110) continue;
      best.push({ d, x: lampTmp.x, y: lampTmp.y, z: lampTmp.z, w: obj.userData.lampPool ?? 1 });
    }
  }
  // (Ties broken by position: LAMP_SITES's order depends on which chunks were built when, and a
  // scrubbed frame must light the same lamps as the played one.)
  best.sort((a, b) => a.d - b.d || a.x - b.x || a.z - b.z || a.y - b.y);
  for (let i = 0; i < LAMP_N; i++) {
    const b = best[i];
    LAMP_LIGHTS.value[i].set(b ? b.x : 0, b ? b.y : -100, b ? b.z : 0, b ? b.w : 0);
  }
  LAMP_COUNT.value = Math.min(best.length, LAMP_N);
}
// The light's shader code: a function for a lamp, a headlight and a dome-lit box, each called in a
// loop over its uniform array. Each light skips its arithmetic where it adds exactly nothing: the
// lamps past LAMP_COUNT (updateLampLights fills them in order), outside a headlight's oval, outside a
// dome-lit box's bounding sphere. (Unrolled into a call apiece, the night got cheaper rendered in
// software, SwiftShader, but the day dearer there: it ran the unrolled code with the lamps off.)
const LAMP_GLSL = `
float lampPool(vec4 L) {   // a streetlight's pool: its reach, below the lamp
  return L.w * (1.0 - smoothstep(0.5, 8.0, length(vLampWP.xz - L.xz))) * step(vLampWP.y, L.y);
}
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
  return V.w * (1.0 - smoothstep(0.15, 1.0, dot(hl, hl))) * (1.0 - smoothstep(1.0, 2.6, dy)) * smoothstep(-2.5, -1.5, dy)
    * max(step(0.5, vLampWN.y), smoothstep(-0.6, -0.3, dy) * (1.0 - smoothstep(-0.05, 0.25, dot(vLampWN.xz, vec2(dir.x, -dir.y)))));
}
// Dome lights: anything inside the cargo box or the cab (Truck.interiorLight).
float domeLit(vec4 C, vec4 H, vec4 S, vec4 R, vec4 X, vec4 T, vec4 W) {
  vec3 q = vLampWP - C.xyz;
  if (H.w < 0.5 || dot(q, q) >= X.w) return 0.0;
  vec3 l = vec3(q.x * T.x - q.z * T.y, q.y, q.x * T.y + q.z * T.x);
  // (Tilted with the body: T.zw is its pitch's cosine and sine. Its squash and stretch, W.xy, are
  // then undone, so the closed rear door, a few centimetres behind the box, stays out of it.)
  vec3 m = vec3(l.x * T.z + l.y * T.w, -l.x * T.w + l.y * T.z, l.z) / vec3(W.xy, 1.0);
  // The storybook's cartoon (Truck.domeShape) undone, so the box is tested as it was built: its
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
  return all(lessThan(abs(m), H.xyz)) ? 1.0 - 0.35 * (H.y - m.y) / (2.0 * H.y) : 0.0;   // brightest up by the lamp
}`;
const LAMP_BODY = `
    float lit = 0.0;
    for (int i = 0; i < ${LAMP_N}; i++) {
      if (i >= uLampCount) break;
      lit += lampPool(uLampPos[i]);
    }
    float head = 0.0;
    for (int i = 0; i < ${HEAD_N}; i++) head += headPatch(uHeadLights[i], uHeadDir[i], uHeadY[i]);
    // (Never on what faces down, nor on the sides of what hangs below the road: a freeway deck's
    // underside and girders, seen from the street below. The road itself faces up.)
    head = min(head, 1.3) * smoothstep(-0.35, 0.05, vLampWN.y);
    // (The two boxes never overlap: a pixel is in one or the other or neither.)
    float dome = 0.0;
    for (int b = 0; b < 14; b += 7) dome = max(dome, domeLit(uInterior[b], uInterior[b + 1], uInterior[b + 2], uInterior[b + 3], uInterior[b + 4], uInterior[b + 5], uInterior[b + 6]));
    // Light scales with the surface's own colour (plus a little, so dark asphalt still shows it).
    totalEmissiveRadiance += (diffuseColor.rgb * 1.2 + 0.045) * uLampLightOn * (vec3(1.0, 0.78, 0.5) * min(lit, 1.3) + vec3(1.0, 0.93, 0.8) * head + vec3(1.0, 0.95, 0.85) * dome);`;
export function applyLampLight(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uLampLightOn = LAMPS_ON;
    shader.uniforms.uLampPos = LAMP_LIGHTS; shader.uniforms.uLampCount = LAMP_COUNT;
    shader.uniforms.uHeadLights = HEAD_LIGHTS; shader.uniforms.uHeadY = HEAD_Y; shader.uniforms.uHeadDir = HEAD_DIR;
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
uniform vec4 uLampPos[${LAMP_N}];
uniform int uLampCount;
uniform vec4 uHeadLights[${HEAD_N}];
uniform float uHeadY[${HEAD_N}];
uniform vec2 uHeadDir[${HEAD_N}];
uniform vec4 uInterior[14];
${LAMP_GLSL}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (uLampLightOn > 0.0) {
${LAMP_BODY}
  }`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|lamplight-v15";
  mat.needsUpdate = true;
}

// Pools of light on the ground after dark (under streetlights, ahead of the headlights): soft
// discs added on top of what is there, bright in the middle and fading to nothing at the rim,
// drawn only when it is dark enough to see them.
function makePoolMaterial() {
  return new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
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
// The storybook city's own light, blended in by the story weight (update's `story`): an indigo
// night, a salmon dawn and an apricot golden hour, with no royal-blue dip before its day sky.
const STORY_SKY_KEYS: [number, number][] = [
  [-0.35, 0x1c1452], [-0.12, 0x2e2470], [-0.02, 0x7a3c8e], [0.04, 0xff7a7a], [0.12, 0xffa066], [0.22, 0x58a6ea],
];
const HAZE_DAY = new THREE.Color(0xa8c2ec);

// Hours (0..24) at scene time t of a run whose clock started at wall0 (climate.ts startClock), as
// its time-of-day setting gives them (tools/replay.ts works out a board's hours with it too).
export function clockHour(timeOfDay: Config["timeOfDay"], wall0: number, t: number) {
  switch (timeOfDay) {
    case "day": return 12.5;
    case "dusk": return sunTimes(wall0).set - 0.1;
    case "night": return 23;
  }
  const d = new Date(wall0 + t * 1000);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}
// Sunrise and sunset for the date at wall0 (a mid-latitude day: about 9.5 h in December, 14.5 h
// in June), and the sun's highest elevation.
function sunTimes(wall0: number) {
  const now = new Date(wall0);
  const doy = (now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000;
  const k = Math.cos(2 * Math.PI * (doy - 172) / 365);
  const len = 12 + 2.5 * k, noon = 12.6 + (k > 0 ? 0.5 : 0);   // summer time pushes noon later
  return { rise: noon - len / 2, set: noon + len / 2, max: 0.75 + 0.2 * k };
}

// The sun's elevation at hour h on the date at wall0, as a sine: up through the day, down through
// the night.
function elevationAt(wall0: number, h: number) {
  const { rise, set, max } = sunTimes(wall0);
  return h >= rise && h <= set ? Math.sin(Math.PI * (h - rise) / (set - rise)) * max
    : -Math.sin(Math.PI * (((h - set + 24) % 24) / (24 - (set - rise)))) * 0.6;
}
// NIGHT_GLOW at hour h in `weather`: the night, or a dark day of rain or fog. (The vignettes ask
// it of their own clock, vignettes.ts CLOCK, and so does tools/replay.ts.)
export function glowAt(wall0: number, h: number, weather: WeatherMix) {
  const e = elevationAt(wall0, h), dayK = THREE.MathUtils.smoothstep(e, -0.06, 0.2), night = 1 - THREE.MathUtils.smoothstep(e, -0.08, 0.06);
  return Math.max(night, 0.5 * weather.cloud * (1 - dayK * 0.6) * (weather.rain + weather.fog > 0.5 ? 1 : 0));
}

export class Atmosphere {
  private wall0 = startClock().getTime();
  // The hour at scene time t where the visit being played pins it (main.ts: its spec's), else null.
  hourPin: ((t: number) => number | null) | null = null;
  readonly sky = new THREE.Color(); readonly haze = new THREE.Color();
  elevation = 1; night = 0; weather: WeatherMix = weatherMix("clear");
  private tmp = new THREE.Color(); private tmp2 = new THREE.Color();
  private rain: THREE.InstancedMesh; private snow: THREE.InstancedMesh;
  private stars: THREE.InstancedMesh; private moon: THREE.Mesh;
  private dome: THREE.Mesh; private zenith = { value: new THREE.Color() }; private horizon = { value: new THREE.Color() };
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private sc = new THREE.Vector3(1, 1, 1);
  private fwd = new THREE.Vector3();
  flash = 0;

  // (The rain's and the snow's shapes: here, and Storybrook's, Atmosphere.collage.)
  private rainGeo = new THREE.BoxGeometry(0.03, 0.9, 0.03); private snowGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  private kgRainGeo = new THREE.LatheGeometry([[0, -0.2], [0.07, -0.15], [0.085, -0.07], [0.05, 0.06], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 6);
  private kgSnowGeo = new THREE.IcosahedronGeometry(0.14, 0);

  constructor(private cfg: Config, private scene: THREE.Scene, backdropScene: THREE.Scene) {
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
  }

  // Make everything drawable for a precompile (or put it back).
  prepare(on: boolean) {
    this.rain.count = this.snow.count = on ? 1 : 0;
    this.stars.visible = this.moon.visible = on;
  }

  // Hours (0..24) at scene time t.
  hourAt(t: number) {
    if (DEBUG_HOUR >= 0) return DEBUG_HOUR;
    const pinned = this.hourPin?.(t);
    if (pinned != null) return pinned;
    return clockHour(this.cfg.timeOfDay, this.wall0, t);
  }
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
  // Work out the sky, light and haze for scene time t and the weather, and apply them. `story` is
  // how far the storybook city's own light is blended in (main.ts: the trucks' toon weight).
  update(t: number, engine: Engine, backdrop: Backdrop, daySky: number, weather: WeatherMix, story = 0) {
    this.weather = weather;
    const h = this.hourAt(t), { rise, set } = this.sunTimes(), e = this.elevationAt(h);
    this.elevation = e;
    const dayK = THREE.MathUtils.smoothstep(e, -0.06, 0.2);
    this.night = 1 - THREE.MathUtils.smoothstep(e, -0.08, 0.06);
    // Clear sky by elevation, the city's day sky at the top; the storybook's keys by its weight.
    this.keyed(this.sky, SKY_KEYS, e, daySky);
    if (story > 0) this.sky.lerp(this.keyed(this.tmp2, STORY_SKY_KEYS, e, daySky), story);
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
    // storybook's night haze stays in the sky's own violet, so far towers don't go grey.)
    const hazeNight = 0.12 - 0.09 * story;
    this.haze.copy(this.sky).lerp(this.tmp.copy(HAZE_DAY).multiplyScalar(hazeNight + (1 - hazeNight) * dayK), 0.3);
    this.haze.lerp(this.tmp.setRGB(0.5 * lum + 0.06, 0.56 * lum + 0.06, 0.66 * lum + 0.06, THREE.SRGBColorSpace), weather.fog * 0.5);
    engine.sky.copy(this.sky); engine.fog.color.copy(this.haze);
    // The horizon is paler by day, towards the haze. It glows warm at dawn and golden hour, and at
    // night it glows slate blue, or violet and brighter in the storybook. Cloud covers the glows.
    const glowK = THREE.MathUtils.smoothstep(e, -0.08, -0.02) * (1 - THREE.MathUtils.smoothstep(e, 0.12, 0.24)), clear = 1 - weather.cloud;
    this.zenith.value.copy(this.sky);
    this.horizon.value.copy(this.sky).lerp(this.haze, 0.5 * dayK)
      .lerp(this.tmp.setHex(0x34407a).lerp(this.tmp2.setHex(0x4a3a90), story), (0.3 + 0.1 * story) * this.night * clear).lerp(this.tmp.setHex(0xffd0a0), 0.4 * glowK * clear);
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
      engine.sun.color.setHex(0x9ab0ff).lerp(this.tmp.setHex(0xb4aaff), story);
      engine.sun.intensity = (0.6 + 0.15 * story) * (1 - weather.cloud);
    }
    // (The storybook's night is lit brighter, from a lilac sky over a plum ground.)
    const hemiNight = 0.8 + 0.2 * story;
    engine.hemi.intensity = (hemiNight + (2 - hemiNight) * dayK) * (1 - 0.15 * weather.cloud) + this.flash * 2;
    // (By day the storybook's light bounces a bright, warm cream off its pale pavements, where other
    // cities' bounce is an olive brown, so its walls in shade stay candy rather than going muddy.)
    engine.hemi.color.setHex(0x5a6ab0).lerp(this.tmp.setHex(0x7a6ac8), story).lerp(this.tmp.setHex(0xcfe6ff).lerp(this.tmp2.setHex(0xffffff), story), dayK);
    engine.hemi.groundColor.setHex(0x1a1a28).lerp(this.tmp.setHex(0x3a2448), story).lerp(this.tmp.setHex(0x4a4030).lerp(this.tmp2.setHex(0xf0e4cc), story), dayK);
    poolMat.opacity = this.night; poolMat.visible = this.night > 0.03;
    NIGHT_GLOW.value = this.glowAt(h, weather);
    // Stars and the moon: clear nights only.
    const starK = this.night * (1 - weather.cloud);
    this.stars.visible = this.moon.visible = starK > 0.05;
    (this.stars.material as THREE.MeshBasicMaterial).color.setScalar(starK);
    // (The storybook's moon is a big butter one, low enough to show over its streets.)
    (this.moon.material as THREE.MeshBasicMaterial).color.setHex(0xf2eedc).lerp(this.tmp.setHex(0xfff0b8), story).multiplyScalar(starK);
    this.moon.position.set(-Math.cos(daz) * 1700, 900 - 450 * story, -Math.sin(daz) * 1700);
    this.moon.scale.setScalar(1 + 1.2 * story);
    // Snow dims with the light, so it doesn't sparkle white in the dark.
    (this.snow.material as THREE.MeshBasicMaterial).color.setHex(0xf4f7fa).multiplyScalar(0.35 + 0.65 * dayK);
  }

  // The sketch city draws on paper (sketch.ts): its sky, haze and backdrop go towards the paper by
  // `w` (how much of the frame is the sketch), so the pass turns them to slate after dark. While the
  // sketch's own sky is up, the stars and the moon are left to it (city-sketch/sketch-sky.ts).
  // (`ownSky`: the sketch's own sky is up, its moon and stars drawn, so this sky's are hidden.)
  paper(w: number, engine: Engine, backdrop: Backdrop, ownSky: boolean) {
    if (ownSky) this.stars.visible = this.moon.visible = false;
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
    this.rain.geometry = on ? this.kgRainGeo : this.rainGeo; this.snow.geometry = on ? this.kgSnowGeo : this.snowGeo;
    (this.rain.material as THREE.MeshBasicMaterial).color.setHex(on ? KGA_RAIN : 0xaab8cc);
    // (Only real fog: rain's and snow's light haze leave the tint away or nearly.)
    const fog = THREE.MathUtils.clamp((this.weather.fog - 0.2) / 0.6, 0, 1), k = fog * pop;
    pbkGlowMat.color.setScalar(this.night * (1 - 0.7 * this.weather.cloud) * (1 - fog)); pbkGlowMat.visible = this.night > 0.03 && fog < 0.98;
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

  // Futura's night (city-fair/fair-theme.ts): after dark the sky goes to the World's Fair's deep
  // navy, an indigo glow low round the horizon and a blue haze, by `w`, how far the fair has reached
  // the land. Cloud keeps some of the night's own grey.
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
  get offset(): [number, number] { return [this.ox, this.oz]; }
  offsetInto(o: [number, number]) { o[0] = this.ox; o[1] = this.oz; return o; }   // (the same, without a new array)
  set offset(o: [number, number]) { [this.ox, this.oz] = o; }
  rebase(dx: number, dz: number) { this.ox = (this.ox + dx) % 4600; this.oz = (this.oz + dz) % 4600; }
  precipitation(t: number, cam: THREE.Camera) {
    const w = this.weather;
    cam.getWorldDirection(this.fwd);
    const cx = cam.position.x + this.fwd.x * 18, cz = cam.position.z + this.fwd.z * 18, cy = Math.max(10, cam.position.y * 0.5);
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
        this.m4.compose(this.v.set(x, Math.max(0.05, y), z), this.q, this.sc.set(1, 1, 1));
        mesh.setMatrixAt(i, this.m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    fill(this.rain, Math.round(900 * Math.min(1, w.rain)), 16, 0, 0x2a1);
    fill(this.snow, Math.round(700 * Math.min(1, w.snow)), 1.6, 0.6, 0x5a0);
  }
}
