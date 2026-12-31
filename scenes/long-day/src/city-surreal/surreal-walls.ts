// The materials of Otherwise: its walls, whose impossible parts are filled with noon sky, and its ground, which is paved with setts and flags.
// The town's blocks draw with them (surrealMaterials, by ThemeBuild.chunkMaterials), and so do the marvels, so that where a marvel's street
// meets the town's the two are the same stones in the same light.
import * as THREE from "three@0.187.0";
import type { CityMaterials } from "../city.ts";
import { applyLampLight } from "../atmosphere.ts";
import { applySetts, SETT_WET } from "../city-victorian/victorian-street.ts";
import { applyCutaway, applyDriverSpot } from "../cutaway.ts";
import { applyExactFog } from "../engine.ts";
import { makeFacadeMaterial } from "../facade.ts";
import { applyModernPaving } from "../paving.ts";

// ---- the tags (aux.z) ----------------------------------------------------------------------------
// A face of a wall mesh with this tag is an opening on noon sky, whose blue and clouds are found by the direction from the eye. The other tags are
// the facade material's own (facade.ts): -1 plain, -2 a street lamp's glass, -5 a lit window's amber and -6 its own colour after dark as by day.
export const SURREAL_SKY = -9;
// A face with this one is a hole worn through a house, with an evening on another plain in it. Its aux.xy is the place on it from the hole's middle, m to the right and up.
export const SURREAL_EVENING = -10;
// The ground's paving. The first two lie by their place in the town, with aux.xy the unit vector along the street, as citykit.ts roadTag has it. The
// `_LAID` two carry their own place in aux.xy, metres along the street and metres across it, so that the stones stay on a street that bends.
export const SURREAL_SETTS = -21, SURREAL_FLAGS = -22, SURREAL_SETTS_LAID = -23, SURREAL_FLAGS_LAID = -24;
// m: what one picture of either covers. Streets are 60 m apart and their middles 9 m from a block's edge, and both are a whole number of setts and of flags, so the stones
// of any two streets that meet are in step.
const PAVING_SIZE = 6;

// ---- the noon sky --------------------------------------------------------------------------------
// The sky's colour in direction `d`, in linear light. surreal-moving.ts draws with it too.
export const NOON_SKY_GLSL = `
float noonHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noonNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(noonHash(i), noonHash(i + vec2(1.0, 0.0)), f.x), mix(noonHash(i + vec2(0.0, 1.0)), noonHash(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 noonSky(vec3 d) {
  vec2 q = vec2(atan(d.z, d.x) * 9.0, d.y * 16.0);
  float n = noonNoise(q) * 0.6 + noonNoise(q * 2.1 + 7.0) * 0.3 + noonNoise(q * 4.3 + 3.0) * 0.1;
  vec3 blue = mix(vec3(0.62, 0.80, 0.93), vec3(0.27, 0.53, 0.82), clamp(d.y * 2.0 + 0.35, 0.0, 1.0)), cloud = mix(vec3(0.80, 0.84, 0.88), vec3(1.0), smoothstep(0.55, 0.8, n));
  return pow(mix(blue, cloud, smoothstep(0.52, 0.66, n)), vec3(2.2));
}
`;
// The evening in the hole: a plain with a low sun over it, as deep behind the wall as `d`, the eye's direction, and the wall's normal `n` make it.
const EVENING_GLSL = `
vec3 eveningPlain(vec3 d, vec3 n, vec2 at) {
  float into = max(-dot(d, n), 0.2), side = dot(d, cross(vec3(0.0, 1.0, 0.0), n)), s = length(at + vec2(side, d.y) / into - vec2(-1.9, 0.55)), y = at.y + d.y / max(length(d.xz), 0.2) * 3.0 + 0.6;
  float turn = atan(d.z, d.x), dune = 0.35 * sin(turn * 11.0) + 0.18 * sin(turn * 27.0 + 1.0);
  vec3 sky = mix(vec3(1.0, 0.72, 0.36), vec3(0.80, 0.33, 0.20), clamp(y * 0.32, 0.0, 1.0));
  sky = mix(sky, vec3(1.0, 0.84, 0.50), 0.75 * smoothstep(2.4, 0.8, s)); sky = mix(sky, vec3(1.0, 0.98, 0.86), smoothstep(0.84, 0.76, s));
  vec3 sand = mix(vec3(0.62, 0.34, 0.17), vec3(0.30, 0.15, 0.11), clamp(-(y - dune) * 0.45, 0.0, 1.0));
  return pow(mix(sand, sky, smoothstep(-0.06, 0.06, y - dune)), vec3(2.2));
}
`;
// The lamplight of the town: it fades out up a wall, from 2.5 m under the lantern to 2 m over it. (The shared one stops at the lantern's height, in a line.)
export function applySurrealLamps(mat: THREE.Material) {
  applyLampLight(mat);
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("step(y, m.g)", "(1.0 - smoothstep(m.g - 2.5 / uLampMapY.y, m.g + 2.0 / uLampMapY.y, y))");
  };
  mat.customProgramCacheKey = () => key() + "|surreallamps-v1";
}
// The walls' own changes to the shared facade material: the sky's faces, and glass that is grey, since blue belongs to the sky.
function applySurrealWalls(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOON_SKY_GLSL + EVENING_GLSL + "void main() {")
      .replace("diffuseColor.rgb = fac.rgb * tint;", "fac.rgb = mix(fac.rgb, dot(fac.rgb, vec3(0.3, 0.45, 0.25)) * vec3(1.12, 1.1, 1.02) + 0.012, gl * (1.0 - veil));\n  diffuseColor.rgb = fac.rgb * tint;")
      .replace("#include <opaque_fragment>", `if (vAux.z < ${(SURREAL_SKY + 0.5).toFixed(1)}) { vec3 skyWay = normalize(vLampWP - cameraPosition); outgoingLight = vAux.z < ${(SURREAL_EVENING + 0.5).toFixed(1)} ? eveningPlain(skyWay, normalize((vec4(vNormal, 0.0) * viewMatrix).xyz), vAux.xy) : noonSky(skyWay); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key() + "|surrealwalls-v2";
}

// ---- the paving ----------------------------------------------------------------------------------
// A small repeating picture of paving: `rows` courses of `n` stones, every other course shifted by half a stone, each stone a tone of its own.
function pavingPicture(rows: number, n: number, joint: number, spread: number): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4), noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, col = Math.floor(u) % n, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    const o = (j * N + i) * 4; D[o] = D[o + 1] = D[o + 2] = fj < joint || fi < joint ? 176 : 255 - spread * noise(row + 3, col + 7); D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function applySurrealPaving(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat), setts = { value: pavingPicture(12, 8, 3, 46) }, flags = { value: pavingPicture(4, 4, 3, 34) };
  mat.onBeforeCompile = (sh, r) => {
    // (After applySetts, whose varyings and wetness this reads.)
    prev(sh, r);
    Object.assign(sh.uniforms, { uSurrealSetts: setts, uSurrealFlags: flags, uSettWet: SETT_WET });
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", "uniform sampler2D uSurrealSetts, uSurrealFlags;\nvoid main() {")
      .replace("#include <color_fragment>", `#include <color_fragment>
  {
    float tag = floor(-vSettAux.z + 0.5), laid = step(${(-SURREAL_FLAGS + 0.5).toFixed(1)}, tag);
    vec2 way = length(vSettAux.xy) > 0.5 ? normalize(vSettAux.xy) : vec2(1.0, 0.0), at = mix(vec2(dot(vSettXZ, way), dot(vSettXZ, vec2(-way.y, way.x))), vSettAux.xy, laid);
    // (The courses run across the street.)
    vec3 sett = texture2D(uSurrealSetts, at.yx / ${PAVING_SIZE.toFixed(1)}).rgb, flag = texture2D(uSurrealFlags, at.yx / ${PAVING_SIZE.toFixed(1)}).rgb;
    float stone = step(${(-SURREAL_SETTS - 0.5).toFixed(1)}, tag) * step(tag, ${(-SURREAL_FLAGS_LAID + 0.5).toFixed(1)});
    if (dot(normalize(vNormal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) < 0.5) stone = 0.0;
    diffuseColor.rgb *= mix(vec3(1.0), pow(mix(sett, flag, step(0.5, 1.0 - mod(tag, 2.0))), vec3(2.2)) * mix(1.0, 0.6, uSettWet), stone);
  }`);
  };
  mat.customProgramCacheKey = () => key() + "|surrealpaving-v1";
}

// ---- the materials --------------------------------------------------------------------------------
interface SurrealMade { solid: THREE.Material; free: THREE.Material; ground: THREE.Material }
let surrealMade: SurrealMade | null = null;
const WET_LIGHT = new THREE.Color(0x93a6b5);
function surrealMake(): SurrealMade {
  if (surrealMade) return surrealMade;
  // (`free` is the walls' material away from the truck, which cuts nothing away: longday.ts pickBuildings.)
  const walls = (cut: boolean) => { const m = makeFacadeMaterial(); if (cut) { applyCutaway(m); applyDriverSpot(m); } applySurrealLamps(m); applySurrealWalls(m); applyExactFog(m); if (!cut) m.defines = { DOME_FREE: "" }; return m; };
  const solid = walls(true), free = walls(false), ground = new THREE.MeshLambertMaterial({ vertexColors: true });
  solid.userData.free = free; free.userData.whole = solid;
  applyLampLight(ground); applySetts(ground, WET_LIGHT, false); applySurrealPaving(ground); applyModernPaving(ground); applyExactFog(ground);
  return surrealMade = { solid, free, ground };
}
// The materials of the town's blocks, given the lamp material that every city shares.
export function surrealMaterials(lamp: THREE.Material): CityMaterials { const { solid, ground } = surrealMake(); return { solid, ground, lamp }; }
export const surrealGround = () => surrealMake().ground;
export const surrealWalls = () => surrealMake().solid;
// The two that draw windows, which take the picture of them that is painted on the first frame (facade.ts setFacadeAtlas).
export const surrealFacades = (): THREE.Material[] => { const { solid, free } = surrealMake(); return [solid, free]; };
