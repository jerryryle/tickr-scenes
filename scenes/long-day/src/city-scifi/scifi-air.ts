// Overpost's air: its light by the hour (scifiAirAt, which atmosphere.ts scifiLight blends in as the town comes near), and the green smog that
// fills its canyons from below (applyScifiMist). Both are nothing at all elsewhere: the mist's strength is 0.
import * as THREE from "three@0.187.0";
import { NIGHT_GLOW } from "../nightlight.ts";
import { PO_LOOK, scpGlsl } from "./scifi-palette.ts";

// One hour's air: the sky's top and its low edge, the mist, the sun, and the light from above and from below. The shade is cool and the
// sun warm, so a tower has a bright side and a shaded one. `shade` is the colour the walls' shaded sides are lifted towards, so none goes black.
export interface ScifiAir { top: THREE.Color; low: THREE.Color; mist: THREE.Color; sun: THREE.Color; sunK: number; up: THREE.Color; down: THREE.Color; hemiK: number; shade: THREE.Color }
const paAir = (top: number, low: number, mist: number, sun: number, sunK: number, up: number, down: number, hemiK: number, shade: number): ScifiAir =>
  ({ top: new THREE.Color(top), low: new THREE.Color(low), mist: new THREE.Color(mist), sun: new THREE.Color(sun), sunK, up: new THREE.Color(up), down: new THREE.Color(down), hemiK, shade: new THREE.Color(shade) });
const PA_DAY = paAir(...PO_LOOK.day);
const PA_DUSK = paAir(...PO_LOOK.dusk);
const PA_NIGHT = paAir(...PO_LOOK.night);
const paNow = paAir(0, 0, 0, 0, 0, 0, 0, 0, 0), paGrey = new THREE.Color();
const paMix = (o: ScifiAir, b: ScifiAir, t: number) => { for (const k of ["top", "low", "mist", "sun", "up", "down", "shade"] as const) o[k].lerp(b[k], t); o.sunK += (b.sunK - o.sunK) * t; o.hemiK += (b.hemiK - o.hemiK) * t; };
// The air at the sun's elevation e (its sine) under so much cloud. The record is the same one each time.
export function scifiAirAt(e: number, cloud: number): ScifiAir {
  for (const k of ["top", "low", "mist", "sun", "up", "down", "shade"] as const) paNow[k].copy(PA_NIGHT[k]);
  paNow.sunK = PA_NIGHT.sunK; paNow.hemiK = PA_NIGHT.hemiK;
  paMix(paNow, PA_DUSK, THREE.MathUtils.smoothstep(e, -0.16, 0.02)); paMix(paNow, PA_DAY, THREE.MathUtils.smoothstep(e, 0.1, 0.36));
  if (cloud > 0) { for (const k of ["top", "low", "mist"] as const) { const c = paNow[k], g = c.r * 0.3 + c.g * 0.5 + c.b * 0.2; c.lerp(paGrey.setRGB(g * 0.92, g, g), 0.6 * cloud); } paNow.sunK *= 1 - 0.75 * cloud; paNow.hemiK *= 1 + 0.15 * cloud; }
  return paNow;
}

// The mist: x is its strength (0: none), it is full at the height y over the land and gone at z, and near things stay clear out to w m. It lies in
// banks that drift, thinner between them, so that the old town's roofs show through. The banks keep their places in the journey's coordinates
// (PO_BANKS: the world's offset from those, and how far the banks have drifted).
const PO_MIST = { value: new THREE.Vector4(0, -12, 27, 20) }, PO_MIST_COLOUR = { value: new THREE.Color() }, PO_MIST_GLOW = { value: new THREE.Color(PO_LOOK.glow).multiplyScalar(0.36) }, PO_BANKS = { value: new THREE.Vector3() };
const PA_DRIFT = 0.035, PA_WAVE = Math.PI * 2 / 0.01;   // the banks' pace (radians a second), and a length in m that all their waves go into a whole number of times
export function setScifiMist(strength: number, near: number, colour: THREE.Color, offset: readonly number[], t: number) {
  PO_MIST.value.x = strength; PO_MIST.value.w = near; PO_MIST_COLOUR.value.copy(colour);
  PO_BANKS.value.set(offset[0] % PA_WAVE, offset[1] % PA_WAVE, (t * PA_DRIFT) % (Math.PI * 2));
}
const PO_BANK_FN = `float scifiBank(vec2 p, float t) { return 0.5 + 0.25 * (sin(p.x * 0.05 + p.y * 0.02 + t) + sin(p.y * 0.06 - p.x * 0.03 - t + 1.7 * sin(p.x * 0.02 + t))); }`;
// The haze thins with height: whole down in the streets and up to 40 m over the lanes, and a third of itself from 80 m over them, so that tall crowns
// stand in clear air. What shines burns through it after dark. Where the haze is full it hides all, since the city ends there.
const PO_CROWN = `#ifdef USE_FOG
  if (uScifiMist.x > 0.0) { float far = length(vViewPosition), thin = max(0.67 * smoothstep(78.0, 122.0, vScifiAt.y), 0.7 * uScifiNight * smoothstep(0.55, 0.8, scifiClear.r));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, scifiClear, uScifiMist.x * thin * (1.0 - smoothstep(fogFar * 0.8, fogFar, far))); }
#endif`;
// Has a material fade into the mist. `flat`: reckoned at the corners, for the land and for vehicles; else at each pixel. Farther off, the mist
// stands higher. After dark the old town's lamps light it from below. (Its place is before the haze's, so the haze lies over it.)
export function applyScifiMist(mat: THREE.Material, flat = false) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  const of = (p: string, d: string) => `uScifiMist.x * mix(0.45, 1.0, scifiBank(${p}.xz - uScifiBanks.xy, uScifiBanks.z)) * (1.0 - smoothstep(uScifiMist.y, uScifiMist.z + min(26.0, ${d} * 0.05), ${p}.y)) * smoothstep(uScifiMist.w * 0.4, uScifiMist.w + 100.0, ${d})`;
  const decl = `uniform vec4 uScifiMist; uniform vec3 uScifiBanks;\n${PO_BANK_FN}\n`;
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, { uScifiMist: PO_MIST, uScifiBanks: PO_BANKS, uScifiMistC: PO_MIST_COLOUR, uScifiMistG: PO_MIST_GLOW, uScifiNight: NIGHT_GLOW });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${flat ? decl + "varying float vScifiMist;" : "varying vec3 vScifiAt;"}`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>\n${flat ? `vScifiMist = 0.0; if (uScifiMist.x > 0.0) { vec3 scifiAt = mvPosition.xyz * mat3(viewMatrix) + cameraPosition; vScifiMist = ${of("scifiAt", "length(mvPosition.xyz)")}; }` : "vScifiAt = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;"}`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${flat ? "varying float vScifiMist;" : decl + "uniform vec3 uScifiMistG; uniform float uScifiNight; varying vec3 vScifiAt;"} uniform vec3 uScifiMistC;`)
      .replace("#include <fog_fragment>", flat ? "gl_FragColor.rgb = mix(gl_FragColor.rgb, uScifiMistC, vScifiMist);\n#include <fog_fragment>"
        : `if (uScifiMist.x > 0.0) { float mk = ${of("vScifiAt", "length(vViewPosition)")}; gl_FragColor.rgb = mix(gl_FragColor.rgb, uScifiMistC + uScifiMistG * (1.1 * uScifiNight * (1.0 - smoothstep(0.0, 32.0, vScifiAt.y))), mk * (1.0 - 0.35 * uScifiNight * step(0.7, gl_FragColor.r))); }\n  vec3 scifiClear = gl_FragColor.rgb;\n#include <fog_fragment>\n${PO_CROWN}`);
  };
  mat.customProgramCacheKey = () => prevKey() + (flat ? "|scifimist-flat-v4" : "|scifimist-v5");
}

// Has a ship's material take the town's shade as its walls do, and after dark the light of the decks' lamps on its lower half. `k` is how far the town
// reaches (0 elsewhere, where nothing changes).
export const PO_SHADE = { value: new THREE.Color(PO_LOOK.day[8]) };   // what shaded sides are lifted towards
export const PO_SHADE_K = { value: 0.2 };                        // and how much of their own colour they keep there
export const PO_SHIP = { value: 0 };
export function applyScifiShade(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, { uShade: PO_SHADE, uShadeK: PO_SHADE_K, uScifiShip: PO_SHIP, uScifiNight: NIGHT_GLOW });
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uShade; uniform float uShadeK, uScifiShip" + (sh.fragmentShader.includes("uniform float uScifiNight") ? ";" : ", uScifiNight;"))
      .replace("#include <opaque_fragment>", `if (uScifiShip > 0.0) { vec3 sunlit = reflectedLight.directDiffuse; float dim = 1.0 - smoothstep(0.0, 0.35, max(sunlit.r, max(sunlit.g, sunlit.b)));
    float below = 0.5 - 0.5 * dot(normalize(vNormal), viewMatrix[1].xyz);
    outgoingLight += uScifiShip * ((uShade * 1.5 + diffuseColor.rgb * uShadeK) * dim + diffuseColor.rgb * ${scpGlsl(PO_LOOK.lamp)} * (0.42 * uScifiNight * below));
    // (After dark the town's light is strongly coloured, and a ship keeps most of its own white and red in it.)
    float lit = dot(outgoingLight, vec3(0.33)) / max(dot(diffuseColor.rgb, vec3(0.33)), 0.04); outgoingLight = mix(outgoingLight, diffuseColor.rgb * min(lit * 1.3, 1.0), 0.8 * uScifiShip * uScifiNight); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => prevKey() + "|scifishade-v2";
}
