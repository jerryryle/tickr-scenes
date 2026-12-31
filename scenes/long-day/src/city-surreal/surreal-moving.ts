// How the moving parts of Otherwise's buildings are drawn (src/kit/surreal.ts, "what moves"): all of a block's in one mesh, whose vertex shader reads each part's frame out
// of a texture that holds every track. Where a part stands is a function of the scene's time alone.
import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import type { OwTrack } from "../kit/surreal.ts";
import { PL_CLOCK } from "../city-scifi/clock.ts";
import { applyExactFog } from "../engine.ts";
import { materialSpeck } from "../geom.ts";
import { OW_KIND, owTracks } from "../kit/surreal.ts";
import { LAMPS_ON, NIGHT_GLOW } from "../nightlight.ts";
import { applySurrealLamps, NOON_SKY_GLSL, SURREAL_SKY } from "./surreal-walls.ts";

// The texture: a row in which texel i says where track i begins, how many frames a part of it has and whether it loops, and then rows of ROW_FRAMES frames, three texels to a frame.
const ROW_FRAMES = 256, ROW = ROW_FRAMES * 3;
const surrealTracks: { value: THREE.DataTexture | null } = { value: null };
let tracksHeld = 0;
// Puts the tracks that buildings have added since the last time into the texture. (Every track of the town together is about 1 MB.)
function holdTracks() {
  const T = owTracks(); if (T.length === tracksHeld) return; tracksHeld = T.length;
  if (T.length > ROW) throw new Error(`Otherwise has ${T.length} tracks, and its texture has room for ${ROW}`);
  const rows = 1 + Math.ceil(T.reduce((n, t) => n + t.parts * t.frames, 0) / ROW_FRAMES), D = new Float32Array(ROW * rows * 4); let at = 0;
  T.forEach((t: OwTrack, i) => { D.set([at, t.frames, t.loop ? 1 : 0, 0], i * 4); D.set(t.data, (ROW + at * 3) * 4); at += t.parts * t.frames; });
  surrealTracks.value?.dispose(); const tex = surrealTracks.value = new THREE.DataTexture(D, ROW, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
}

let movingMade: THREE.MeshLambertMaterial | null = null;
function movingMaterial(): THREE.Material {
  if (movingMade) return movingMade;
  const m = movingMade = new THREE.MeshLambertMaterial({ vertexColors: true }); holdTracks();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTracks: surrealTracks, uTrackClock: PL_CLOCK, uPartLamps: LAMPS_ON, uPartNight: NIGHT_GLOW });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 aAux, aTrackAt; attribute vec2 aTrackDir; attribute vec3 aTrack; uniform highp sampler2D uTracks; uniform highp float uTrackClock; varying float vPartTag;
vec4 trackTexel(float frame, int k) { int f = int(frame + 0.5); return texelFetch(uTracks, ivec2((f % ${ROW_FRAMES}) * 3 + k, 1 + f / ${ROW_FRAMES}), 0); }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  // (aTrack: the track's number times 16 and the part's, its loops in the clock's hour, and its phase.)
  float trackId = floor(aTrack.x / 16.0), trackPart = aTrack.x - 16.0 * trackId; vec4 trackHead = texelFetch(uTracks, ivec2(int(trackId + 0.5), 0), 0);
  float trackF = fract(uTrackClock * aTrack.y + aTrack.z) * trackHead.y, trackA = floor(trackF), trackB = trackA + 1.0; trackB = trackB < trackHead.y ? trackB : trackHead.z > 0.5 ? 0.0 : trackA;
  float trackFrom = trackHead.x + trackPart * trackHead.y, trackU = trackF - trackA;
  vec4 trackX = mix(trackTexel(trackFrom + trackA, 0), trackTexel(trackFrom + trackB, 0), trackU), trackY = mix(trackTexel(trackFrom + trackA, 1), trackTexel(trackFrom + trackB, 1), trackU), trackZ = mix(trackTexel(trackFrom + trackA, 2), trackTexel(trackFrom + trackB, 2), trackU);
  // (The part was drawn at the building's origin and turned with the building. It is turned back, put into its frame, and turned again.)
  mat3 trackOut = mat3(aTrackDir.x, 0.0, aTrackDir.y, 0.0, 1.0, 0.0, -aTrackDir.y, 0.0, aTrackDir.x);
  { vec3 n = objectNormal * trackOut; objectNormal = normalize(trackOut * vec3(dot(trackX.xyz, n), dot(trackY.xyz, n), dot(trackZ.xyz, n)) + vec3(0.0, 1e-5, 0.0)); }`)
      .replace("#include <begin_vertex>", `vec3 transformed; vPartTag = aAux.z;
  { vec4 p = vec4((position - aTrackAt) * trackOut, 1.0); transformed = aTrackAt + trackOut * vec3(dot(trackX, p), dot(trackY, p), dot(trackZ, p)); }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPartLamps, uPartNight; varying float vPartTag;").replace("void main() {", NOON_SKY_GLSL + "void main() {")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (vPartTag > ${(SURREAL_SKY + 0.5).toFixed(1)}) { if (vPartTag < -5.5) totalEmissiveRadiance += uPartNight * diffuseColor.rgb; else if (vPartTag < -4.5) totalEmissiveRadiance += uPartNight * vec3(1.0, 0.66, 0.2) * 1.05; else if (vPartTag < -1.5) totalEmissiveRadiance += uPartLamps * vec3(1.0, 0.86, 0.55) * 1.3; }`)
      .replace("#include <opaque_fragment>", `if (vPartTag < ${(SURREAL_SKY + 0.5).toFixed(1)}) outgoingLight = noonSky(normalize(vLampWP - cameraPosition));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "surrealmoving-v1";
  applySurrealLamps(m); applyExactFog(m);
  return m;
}
// The moving parts drawn into a block's batch, taken out of it as a mesh of their own, or null where there are none.
export function surrealMovingMesh(s: Batch): THREE.Mesh | null {
  const parts = s.takeMoving().filter((p) => p.kind === OW_KIND); if (!parts.length) return null;
  const material = movingMaterial(), T = owTracks(), n = parts.reduce((a, p) => a + p.count - 3, 0), F = (k: number) => new Float32Array(n * k), pos = F(3), nrm = F(3), col = F(3), aux = F(3), at = F(3), dir = F(2), how = F(3), box = new THREE.Box3(), v = new THREE.Vector3(); holdTracks();
  let o = 0;
  for (const p of parts) {
    // (Its first triangle only carried the place.)
    pos.set(p.pos.subarray(9), o * 3); nrm.set(p.nrm.subarray(9), o * 3); col.set(p.col.subarray(9), o * 3); aux.set(p.aux.subarray(9), o * 3); const m = p.count - 3, t = T[Math.floor(p.amount / 16)], from = (p.amount % 16) * t.frames; let far = 0;
    for (let i = 0; i < m; i++) { at.set(p.at, (o + i) * 3); dir[(o + i) * 2] = p.dir[0]; dir[(o + i) * 2 + 1] = p.dir[2]; how.set([p.amount, p.turns, p.phase], (o + i) * 3); const k = 9 + i * 3; far = Math.max(far, Math.hypot(p.pos[k] - p.at[0], p.pos[k + 1] - p.at[1], p.pos[k + 2] - p.at[2])); }
    // (The room it moves in, for the culling.)
    for (let f = 0; f < t.frames; f += 4) { const D = t.data, d = (from + f) * 12, x = D[d + 3], z = D[d + 11], big = far * Math.hypot(D[d], D[d + 4], D[d + 8]); v.set(p.at[0] + p.dir[0] * x - p.dir[2] * z, p.at[1] + D[d + 7], p.at[2] + p.dir[2] * x + p.dir[0] * z); box.expandByPoint(v.addScalar(big)); box.expandByPoint(v.addScalar(-2 * big)); }
    o += m;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [["position", pos, 3], ["normal", nrm, 3], ["color", col, 3], ["aAux", aux, 3], ["aTrackAt", at, 3], ["aTrackDir", dir, 2], ["aTrack", how, 3]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, k));
  g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return new THREE.Mesh(g, material);
}
// A stand-in for the first of them, so that the board has their program before the town is reached (themes' samples).
export const surrealMovingSample = (): THREE.Object3D => materialSpeck(movingMaterial());
