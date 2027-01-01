// How the moving parts of Otherwise's buildings are drawn (src/kit/surreal.ts, "what moves"): all of a block's in one mesh, whose vertex shader reads each part's frame out
// of a texture that holds every track. Where a part stands is a function of the scene's time alone.
import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import type { OwTrack } from "../kit/surreal.ts";
import { PL_CLOCK } from "../city-scifi/clock.ts";
import { applyExactFog } from "../engine.ts";
import { materialSpeck, pairVertexTexture } from "../geom.ts";
import { OW_FALL, OW_FLOOD, OW_GATE, OW_KIND, OW_MILL, OW_SHRINK, OW_CLOUD, OW_WATER, OW_WAYS, OW_WHEEL, owTracks } from "../kit/surreal.ts";
import { LAMPS_ON, NIGHT_GLOW } from "../nightlight.ts";
import { applySurrealLamps, NOON_SKY_GLSL, SURREAL_SKY } from "./surreal-walls.ts";

// The texture: a row in which texel i says where track i begins, how many frames a part of it has, whether it loops and its way (OW_WAYS), and then rows of ROW_FRAMES frames, three texels to a frame.
const ROW_FRAMES = 256, TRACK_ROW = ROW_FRAMES * 3;
const surrealTracks: { value: THREE.DataTexture | null } = { value: null };
let tracksHeld = 0;
// Puts the tracks that buildings have added since the last time into the texture. (Every track of the town together is about 1 MB.)
function holdTracks() {
  const T = owTracks(); if (T.length === tracksHeld) return; tracksHeld = T.length;
  if (T.length > TRACK_ROW) throw new Error(`Otherwise has ${T.length} tracks, and its texture has room for ${TRACK_ROW}`);
  const rows = 1 + Math.ceil(T.reduce((n, t) => n + t.parts * t.frames, 0) / ROW_FRAMES), D = new Float32Array(TRACK_ROW * rows * 4); let at = 0;
  T.forEach((t: OwTrack, i) => { D.set([at, t.frames, t.loop ? 1 : 0, t.way], i * 4); D.set(t.data, (TRACK_ROW + at * 3) * 4); at += t.parts * t.frames; });
  surrealTracks.value?.dispose(); const tex = surrealTracks.value = new THREE.DataTexture(D, TRACK_ROW, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
}

const partNum = (v: number) => v.toFixed(3), partUpTo = (tag: number) => (tag + 0.5).toFixed(1);
// What a part does that is more than a frame. In each, p is the point in the building's own terms and `eye` the camera there, and `far` is how far off the fog takes the point to be, or 0.
const WAYS_GLSL = `
vec3 gatePoint(vec3 P, vec2 how, vec3 eye, out float off) {
  // (how: the relief towards the eye, and 0 for the right post, 1 for the left one and 2 for the triangle.)
  vec3 E = vec3(min(eye.x, ${partNum(OW_GATE.x - OW_GATE.hold)}), eye.yz); float foot = P.y, d = ${partNum(OW_GATE.x)} - E.x, at = ${partNum(OW_GATE.x)} + how.x;
  if (how.y > 0.5) at = ${partNum(OW_GATE.far)} + how.x * 1.5;
  if (how.y > 1.5) {
    // (What hangs below the lintel's foot folds up towards it, and lies as far off as brings it over ${OW_GATE.y} m.)
    float room = (${partNum(OW_GATE.y)} - E.y - 1.0) / ${partNum(OW_GATE.tip)}, k = min(clamp(room, 0.0, 1.0), smoothstep(${partNum(OW_GATE.fold[0])}, ${partNum(OW_GATE.fold[1])}, d));
    if (P.y < ${partNum(OW_GATE.y)}) P.y = ${partNum(OW_GATE.y)} + (P.y - ${partNum(OW_GATE.y)}) * k;
    at = E.x + d * max(1.0 - 1.55 / d, (${partNum(OW_GATE.y + 0.1)} - E.y) / (P.y - E.y));
  }
  off = length(P - eye); vec3 q = E + (P - E) * (at - E.x) / d; if (foot < 0.01) q.y = 0.0; return q;
}
vec3 millPoint(vec3 p, vec3 tag, vec3 eye, float secs) {
  if (tag.z < ${partUpTo(OW_WHEEL)} && tag.z > ${partUpTo(OW_WHEEL - 1)}) { float g = secs * 0.9, c = cos(g), s = sin(g); vec2 d = p.xy - tag.xy; p.xy = tag.xy + vec2(c * d.x - s * d.y, s * d.x + c * d.y); }
  if (tag.z < ${partUpTo(OW_CLOUD)}) p.y += 0.22 * sin(secs * 7.0 + tag.x * 2.1);
  vec2 f = eye.xz; float far = length(f); f /= far; vec3 q = vec3(f.y, 0.0, -f.x) * (p.x + ${partNum(OW_MILL.u)}) + vec3(0.0, p.y - ${partNum(OW_MILL.K)} * p.z, 0.0);
  return eye + (q - eye) * (1.0 + ((-p.z - p.y * ${partNum(OW_MILL.K)}) / ${partNum(Math.hypot(1, OW_MILL.K))} + ${partNum(OW_MILL.back)}) * ${partNum(OW_MILL.deep)} / max(far, 6.0));
}`;
let movingMade: THREE.MeshLambertMaterial | null = null;
function movingMaterial(): THREE.Material {
  if (movingMade) return movingMade;
  const m = movingMade = new THREE.MeshLambertMaterial({ vertexColors: true }); holdTracks();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTracks: surrealTracks, uTrackClock: PL_CLOCK, uPartLamps: LAMPS_ON, uPartNight: NIGHT_GLOW });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 aAux, aTrackAt; attribute vec2 aTrackDir; attribute vec3 aTrack; uniform highp sampler2D uTracks; uniform highp float uTrackClock; varying vec3 vPartAux;
vec4 trackTexel(float frame, int k) { int f = int(frame + 0.5); return texelFetch(uTracks, ivec2((f % ${ROW_FRAMES}) * 3 + k, 1 + f / ${ROW_FRAMES}), 0); }
${WAYS_GLSL}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  // (aTrack: the track's number times 16 and the part's, its loops in the clock's hour, and its phase.)
  float trackId = floor(aTrack.x / 16.0), trackPart = aTrack.x - 16.0 * trackId; vec4 trackHead = texelFetch(uTracks, ivec2(int(trackId + 0.5), 0), 0);
  float trackF = fract(uTrackClock * aTrack.y + aTrack.z) * trackHead.y, trackA = floor(trackF), trackB = trackA + 1.0; trackB = trackB < trackHead.y ? trackB : trackHead.z > 0.5 ? 0.0 : trackA;
  float trackFrom = trackHead.x + trackPart * trackHead.y, trackU = trackF - trackA;
  vec4 trackX = mix(trackTexel(trackFrom + trackA, 0), trackTexel(trackFrom + trackB, 0), trackU), trackY = mix(trackTexel(trackFrom + trackA, 1), trackTexel(trackFrom + trackB, 1), trackU), trackZ = mix(trackTexel(trackFrom + trackA, 2), trackTexel(trackFrom + trackB, 2), trackU);
  // (The part was drawn at the building's origin and turned with the building, and a building that is stretched to its lot has it stretched along its x axis, by
  // the length of aTrackDir. It is turned back and unstretched, put into its frame, and stretched and turned again.)
  float trackWide = length(aTrackDir); vec2 trackAlong = aTrackDir / trackWide;
  mat3 trackOut = mat3(trackAlong.x, 0.0, trackAlong.y, 0.0, 1.0, 0.0, -trackAlong.y, 0.0, trackAlong.x);
  float ballOut = trackHead.w > 0.5 && trackHead.w < 1.5 ? clamp((1.0 - length(vec3(trackX.x, trackY.x, trackZ.x))) / ${partNum(OW_SHRINK)}, 0.0, 1.0) : 0.0;
  { vec3 n = objectNormal * trackOut; if (ballOut > 0.0) n = mix(n, normalize((position - aTrackAt) * trackOut), ballOut); objectNormal = normalize(trackOut * vec3(dot(trackX.xyz, n), dot(trackY.xyz, n), dot(trackZ.xyz, n)) + vec3(0.0, 1e-5, 0.0)); }`)
      .replace("#include <begin_vertex>", `vec3 transformed; vPartAux = aAux; float trackFar = 0.0;
  {
    vec3 q = (position - aTrackAt) * trackOut, eye = (cameraPosition - (modelMatrix * vec4(aTrackAt, 1.0)).xyz) * trackOut; q.x /= trackWide; eye.x /= trackWide;
    if (trackHead.w > ${partUpTo(OW_WAYS.mill - 1)}) q = millPoint(q, aAux, eye, uTrackClock * 3600.0);
    else if (trackHead.w > ${partUpTo(OW_WAYS.gate - 1)}) q = gatePoint(q, aAux.xy, eye, trackFar);
    else { if (ballOut > 0.0) q = mix(q, normalize(q) * aAux.x / (1.0 - ${partNum(OW_SHRINK)} * ballOut), ballOut); vec4 p = vec4(q, 1.0); q = vec3(dot(trackX, p), dot(trackY, p), dot(trackZ, p)); }
    q.x *= trackWide; transformed = aTrackAt + trackOut * q;
  }`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>
  if (trackFar > 0.0) { vViewPosition *= trackFar / length(vViewPosition);
  #ifdef USE_FOG
    vFogDepth = trackFar;
  #endif
  }`);
    pairVertexTexture(sh, surrealTracks);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPartLamps, uPartNight; uniform highp float uTrackClock; varying vec3 vPartAux;").replace("void main() {", NOON_SKY_GLSL + "void main() {")
      .replace("#include <color_fragment>", `#include <color_fragment>
  float partTag = vPartAux.z, partSecs = uTrackClock * 3600.0; vec3 partGlow = vec3(0.0);
  // (The mill's water: bands that run along its channel, and the sheet that falls from its end.)
  if (partTag < ${partUpTo(OW_WATER)} && partTag > ${partUpTo(OW_WATER - 1)}) { float w = smoothstep(0.62, 0.95, sin((vPartAux.x - partSecs * 3.2) * 1.5 + 0.9 * vPartAux.y * vPartAux.y) * 0.5 + 0.5); diffuseColor.rgb = mix(vec3(0.115, 0.37, 0.70), vec3(0.86, 0.94, 1.0), w * 0.8); }
  else if (partTag < ${partUpTo(OW_FALL)} && partTag > ${partUpTo(OW_FALL - 1)}) { float w = 0.5 + 0.5 * sin((vPartAux.y + partSecs * 7.0) * 1.6 + 1.3 * sin(vPartAux.x * 7.0)); diffuseColor.rgb = mix(vec3(0.40, 0.66, 0.92), vec3(1.0), smoothstep(0.2, 0.6, w)); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (partTag < ${partUpTo(SURREAL_SKY - 1)}) partGlow = diffuseColor.rgb * (partTag < ${partUpTo(OW_WHEEL)} && partTag > ${partUpTo(OW_WHEEL - 1)} ? 0.6 : 0.85);
  else if (partTag > ${partUpTo(SURREAL_SKY)}) partGlow = partTag < ${partUpTo(OW_FLOOD)} ? diffuseColor.rgb * mix(vec3(1.1, 0.86, 0.55), vec3(0.62, 0.55, 0.48), smoothstep(0.0, 18.0, vLampWP.y)) : partTag < -5.5 ? diffuseColor.rgb : partTag < -4.5 ? vec3(1.05, 0.69, 0.21) : vec3(0.0);
  totalEmissiveRadiance += uPartNight * partGlow; if (partTag > -2.5 && partTag < -1.5) totalEmissiveRadiance += uPartLamps * vec3(1.3, 1.12, 0.72);`)
      .replace("#include <opaque_fragment>", `if (partTag < ${partUpTo(SURREAL_SKY)} && partTag > ${partUpTo(SURREAL_SKY - 1)}) outgoingLight = noonSky(normalize(vLampWP - cameraPosition));\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "surrealmoving-v2";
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
    pos.set(p.pos.subarray(9), o * 3); nrm.set(p.nrm.subarray(9), o * 3); col.set(p.col.subarray(9), o * 3); aux.set(p.aux.subarray(9), o * 3); const m = p.count - 3, t = T[Math.floor(p.amount / 16)], from = (p.amount % 16) * t.frames, wide = Math.hypot(p.dir[0], p.dir[2]); let far = 0;
    for (let i = 0; i < m; i++) { at.set(p.at, (o + i) * 3); dir[(o + i) * 2] = p.dir[0]; dir[(o + i) * 2 + 1] = p.dir[2]; how.set([p.amount, p.turns, p.phase], (o + i) * 3); const k = 9 + i * 3; far = Math.max(far, Math.hypot(p.pos[k] - p.at[0], p.pos[k + 1] - p.at[1], p.pos[k + 2] - p.at[2])); }
    // (The room it moves in, for the culling. The two pictures stand in more than their own.)
    for (let f = 0; f < t.frames; f += 4) { const D = t.data, d = (from + f) * 12, x = D[d + 3], z = D[d + 11], big = far * Math.hypot(D[d], D[d + 4], D[d + 8]) + (t.way === OW_WAYS.gate ? 60 : t.way === OW_WAYS.mill ? 5 : 0); v.set(p.at[0] + p.dir[0] * x - p.dir[2] / wide * z, p.at[1] + D[d + 7], p.at[2] + p.dir[2] * x + p.dir[0] / wide * z); box.expandByPoint(v.addScalar(big)); box.expandByPoint(v.addScalar(-2 * big)); }
    o += m;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [["position", pos, 3], ["normal", nrm, 3], ["color", col, 3], ["aAux", aux, 3], ["aTrackAt", at, 3], ["aTrackDir", dir, 2], ["aTrack", how, 3]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, k));
  g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return new THREE.Mesh(g, material);
}
// A stand-in for the first of them, so that the board has their program before the town is reached (themes' samples).
export const surrealMovingSample = (): THREE.Object3D => materialSpeck(movingMaterial());
