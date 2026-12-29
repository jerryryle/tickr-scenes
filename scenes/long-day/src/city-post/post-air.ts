// Overpost's air: its light by the hour (postAirAt, which atmosphere.ts postLight blends in as the town comes near), and the cream mist that
// fills its canyons from below (applyPostMist). Both are nothing at all elsewhere: the mist's strength is 0.
import * as THREE from "three@0.187.0";
import { NIGHT_GLOW } from "../nightlight.ts";

// One hour's air: the sky's top and its low edge, the mist, the sun, and the light from above and from below. The shade is cool and the
// sun warm, so a tower has a bright side and a shaded one. `shade` is the colour the walls' shaded sides are lifted towards, so none goes black.
export interface PostAir { top: THREE.Color; low: THREE.Color; mist: THREE.Color; sun: THREE.Color; sunK: number; up: THREE.Color; down: THREE.Color; hemiK: number; shade: THREE.Color }
const paAir = (top: number, low: number, mist: number, sun: number, sunK: number, up: number, down: number, hemiK: number, shade: number): PostAir =>
  ({ top: new THREE.Color(top), low: new THREE.Color(low), mist: new THREE.Color(mist), sun: new THREE.Color(sun), sunK, up: new THREE.Color(up), down: new THREE.Color(down), hemiK, shade: new THREE.Color(shade) });
const PA_DAY = paAir(0x74bcae, 0xe8eec4, 0xdfe6c6, 0xffecc4, 3.1, 0xdcecf4, 0xb8a090, 2.1, 0x24284a);
const PA_DUSK = paAir(0x6b4a6e, 0xf2a066, 0x9a6a90, 0xffb070, 3.4, 0xb4a4d8, 0xb07a78, 1.7, 0x301c40);
const PA_NIGHT = paAir(0x10122a, 0x4a2f58, 0x2c2c54, 0x8898e8, 0.7, 0x6464a8, 0x74483c, 0.95, 0x17122e);
const paNow = paAir(0, 0, 0, 0, 0, 0, 0, 0, 0), paGrey = new THREE.Color();
const paMix = (o: PostAir, b: PostAir, t: number) => { for (const k of ["top", "low", "mist", "sun", "up", "down", "shade"] as const) o[k].lerp(b[k], t); o.sunK += (b.sunK - o.sunK) * t; o.hemiK += (b.hemiK - o.hemiK) * t; };
// The air at the sun's elevation e (its sine) under so much cloud. The record is the same one each time.
export function postAirAt(e: number, cloud: number): PostAir {
  for (const k of ["top", "low", "mist", "sun", "up", "down", "shade"] as const) paNow[k].copy(PA_NIGHT[k]);
  paNow.sunK = PA_NIGHT.sunK; paNow.hemiK = PA_NIGHT.hemiK;
  paMix(paNow, PA_DUSK, THREE.MathUtils.smoothstep(e, -0.16, 0.02)); paMix(paNow, PA_DAY, THREE.MathUtils.smoothstep(e, 0.1, 0.36));
  if (cloud > 0) { for (const k of ["top", "low", "mist"] as const) { const c = paNow[k], g = c.r * 0.3 + c.g * 0.5 + c.b * 0.2; c.lerp(paGrey.setRGB(g * 0.92, g, g), 0.6 * cloud); } paNow.sunK *= 1 - 0.75 * cloud; paNow.hemiK *= 1 + 0.15 * cloud; }
  return paNow;
}

// The mist: x is its strength (0: none), it is full at the height y over the land and gone at z, and near things stay clear out to w m. It lies in
// banks that drift, thinner between them, so that the old town's roofs show through. The banks keep their places in the journey's coordinates
// (PO_BANKS: the world's offset from those, and how far the banks have drifted).
const PO_MIST = { value: new THREE.Vector4(0, -12, 27, 20) }, PO_MIST_COLOUR = { value: new THREE.Color() }, PO_MIST_GLOW = { value: new THREE.Color(0xb06a30) }, PO_BANKS = { value: new THREE.Vector3() };
const PA_DRIFT = 0.035, PA_WAVE = Math.PI * 2 / 0.01;   // the banks' pace (radians a second), and a length in m that all their waves go into a whole number of times
export function setPostMist(strength: number, near: number, colour: THREE.Color, offset: readonly number[], t: number) {
  PO_MIST.value.x = strength; PO_MIST.value.w = near; PO_MIST_COLOUR.value.copy(colour);
  PO_BANKS.value.set(offset[0] % PA_WAVE, offset[1] % PA_WAVE, (t * PA_DRIFT) % (Math.PI * 2));
}
const PO_BANK_FN = `float postBank(vec2 p, float t) { return 0.5 + 0.25 * (sin(p.x * 0.05 + p.y * 0.02 + t) + sin(p.y * 0.06 - p.x * 0.03 - t + 1.7 * sin(p.x * 0.02 + t))); }`;
// The haze thins with height: whole down in the streets and up to 40 m over the lanes, and a third of itself from 80 m over them, so that tall crowns
// stand in clear air. What shines burns through it after dark. Where the haze is full it hides all, since the city ends there.
const PO_CROWN = `#ifdef USE_FOG
  if (uPostMist.x > 0.0) { float far = length(vViewPosition), thin = max(0.67 * smoothstep(78.0, 122.0, vPostAt.y), 0.7 * uPostNight * smoothstep(0.55, 0.8, postClear.r));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, postClear, uPostMist.x * thin * (1.0 - smoothstep(fogFar * 0.8, fogFar, far))); }
#endif`;
// Has a material fade into the mist. `flat`: reckoned at the corners, for the land and for vehicles; else at each pixel. Farther off, the mist
// stands higher. After dark the old town's lamps light it from below. (Its place is before the haze's, so the haze lies over it.)
export function applyPostMist(mat: THREE.Material, flat = false) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  const of = (p: string, d: string) => `uPostMist.x * mix(0.45, 1.0, postBank(${p}.xz - uPostBanks.xy, uPostBanks.z)) * (1.0 - smoothstep(uPostMist.y, uPostMist.z + min(26.0, ${d} * 0.05), ${p}.y)) * smoothstep(uPostMist.w * 0.4, uPostMist.w + 100.0, ${d})`;
  const decl = `uniform vec4 uPostMist; uniform vec3 uPostBanks;\n${PO_BANK_FN}\n`;
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, { uPostMist: PO_MIST, uPostBanks: PO_BANKS, uPostMistC: PO_MIST_COLOUR, uPostMistG: PO_MIST_GLOW, uPostNight: NIGHT_GLOW });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${flat ? decl + "varying float vPostMist;" : "varying vec3 vPostAt;"}`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>\n${flat ? `vPostMist = 0.0; if (uPostMist.x > 0.0) { vec3 postAt = mvPosition.xyz * mat3(viewMatrix) + cameraPosition; vPostMist = ${of("postAt", "length(mvPosition.xyz)")}; }` : "vPostAt = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;"}`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${flat ? "varying float vPostMist;" : decl + "uniform vec3 uPostMistG; uniform float uPostNight; varying vec3 vPostAt;"} uniform vec3 uPostMistC;`)
      .replace("#include <fog_fragment>", flat ? "gl_FragColor.rgb = mix(gl_FragColor.rgb, uPostMistC, vPostMist);\n#include <fog_fragment>"
        : `if (uPostMist.x > 0.0) { float mk = ${of("vPostAt", "length(vViewPosition)")}; gl_FragColor.rgb = mix(gl_FragColor.rgb, uPostMistC + uPostMistG * (1.1 * uPostNight * (1.0 - smoothstep(0.0, 32.0, vPostAt.y))), mk * (1.0 - 0.35 * uPostNight * step(0.7, gl_FragColor.r))); }\n  vec3 postClear = gl_FragColor.rgb;\n#include <fog_fragment>\n${PO_CROWN}`);
  };
  mat.customProgramCacheKey = () => prevKey() + (flat ? "|postmist-flat-v4" : "|postmist-v5");
}

// Has a ship's material take the town's shade as its walls do, and after dark the light of the decks' lamps on its lower half. `k` is how far the town
// reaches (0 elsewhere, where nothing changes).
export const PO_SHADE = { value: new THREE.Color(0x24284a) };   // what shaded sides are lifted towards
export const PO_SHADE_K = { value: 0.2 };                        // and how much of their own colour they keep there
export const PO_SHIP = { value: 0 };
export function applyPostShade(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, { uShade: PO_SHADE, uShadeK: PO_SHADE_K, uPostShip: PO_SHIP, uPostNight: NIGHT_GLOW });
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uShade; uniform float uShadeK, uPostShip" + (sh.fragmentShader.includes("uniform float uPostNight") ? ";" : ", uPostNight;"))
      .replace("#include <opaque_fragment>", `if (uPostShip > 0.0) { vec3 sunlit = reflectedLight.directDiffuse; float dim = 1.0 - smoothstep(0.0, 0.35, max(sunlit.r, max(sunlit.g, sunlit.b)));
    float below = 0.5 - 0.5 * dot(normalize(vNormal), viewMatrix[1].xyz);
    outgoingLight += uPostShip * ((uShade * 1.5 + diffuseColor.rgb * uShadeK) * dim + diffuseColor.rgb * vec3(1.0, 0.60, 0.28) * (0.42 * uPostNight * below)); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|postshade-v1";
}
