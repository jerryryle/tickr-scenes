// The traffic signals and stop signs as drawn: the signal heads' lamps, which work out their state
// in the vertex shader from the same timing the driving code reads (signals.ts), the priority
// requests handed to that shader, and the poles, heads and stop signs built into each chunk.
import * as THREE from "three@0.187.0";
import type { PlateSet } from "./signs.ts";
import { Batch } from "./geom.ts";
import type { CityGraph, CNode } from "./citygraph.ts";
import { PREEMPT_MAX, preemptState, SIG_GREEN, SIG_SLOT, SIG_YELLOW, SIGNAL_WRAP, signalOffset, signalPoles, stopSignPosts } from "./signals.ts";
import type { SignalColor, SignalPreempt } from "./signals.ts";
import type { ThemeBuild } from "./themebuild.ts";
import { PP_GLOW_TAG, PP_SIG_TAG } from "./city-popup/popup-street.ts";
import { NIGHT_GLOW, SIGNAL_TIME } from "./nightlight.ts";

const preemptUniforms = { uPre: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) } };
const COLOR_CODE: Record<SignalColor, number> = { red: 0, yellow: 1, green: 2 };
// Each frame: the journey's priority requests, for the lamps and everyone else.
// uPre[i] = (x, z, the requested phase's colour + 1 + 4 * phase + 16 * (its node's id + 1), the
// phase it was taken from's colour + 1 + 4 * (that phase + 1)), or zeros when unused. (That phase
// -1, unknown: the colour is every other phase's.) The lamps take it by their node's id (lampTag),
// not by how near they hang: a mast arm may reach as near another junction as its own.
export function setSignalPreempt(prs: SignalPreempt[], time: number) {
  for (let i = 0; i < PREEMPT_MAX; i++) {
    const pr = prs[i], u = preemptUniforms.uPre.value[i];
    const from = pr?.from ?? -1;
    const a = pr && preemptState([pr], pr.node, pr.phase, time), b = pr && preemptState([pr], pr.node, from >= 0 ? from : pr.phase + 1, time);
    if (pr && a && b) u.set(pr.x, pr.z, COLOR_CODE[a] + 1 + 4 * pr.phase + 16 * (pr.node + 1), COLOR_CODE[b] + 1 + 4 * (from + 1)); else u.set(0, 0, 0, 0);
  }
}

// Lamp tags: aux.x = lamp (0 red, 1 yellow, 2 green) * 64 + offset; aux.y = -(its node's id + 1);
// aux.z = phase + 4 * (phases - 2). With `hide`, the lamp is 3 more: geometry drawn only while its
// state shows (a Victorian signal's semaphore arm in each of its positions) instead of dimmed.
// A pose (lamp LAMP_POSE) is geometry drawn only while its phase has the junction: from the start
// of its green to the start of the next phase's, through its yellow and all-red (a Victorian
// constable's pose for that phase). It is shaded as if lit, by a fixed light and darker after dark.
// (POSE_NIGHT: how bright a pose is after dark, by NIGHT_GLOW. A LAMP_POSE_GLOW part of a pose, the
// constable's bull's-eye lantern, is dull brass by day and glows after dark.)
const LAMP_POSE = 6, LAMP_POSE_GLOW = 7, POSE_NIGHT = 2.2;
const lampTag = (lamp: 0 | 1 | 2 | typeof LAMP_POSE | typeof LAMP_POSE_GLOW, offset: number, hide = false) => (lamp + (hide ? 3 : 0)) * 64 + offset;

// Journey time modulo SIGNAL_WRAP, so the shader's float32 time stays exact on long runs.
const signalUniforms = { uSignalTime: SIGNAL_TIME };
export function setSignalTime(time: number) { signalUniforms.uSignalTime.value = time % SIGNAL_WRAP; }

// The lamp batch also carries neon and flags, told apart by aux.y (signal lamps leave it 0):
//   1 neon, steady with a rare flicker (aux.x = a seed)
//   2 neon, blinking (aux.x = phase)
//   3 neon, chasing (aux.x = this segment's index, aux.z = segments in the chase)
//   4 flag cloth, waving (aux.x = distance from the pole, aux.z = the angle of the cloth's normal
//     in the xz plane, which it ripples along)
// uSignalTime wraps every SIGNAL_WRAP seconds, so the wave and blink periods divide it (they
// divide 26, which divides it).
export const NEON_STEADY = 1, NEON_BLINK = 2, NEON_CHASE = 3, FLAG_WAVE = 4;

// What a signal lamp shows, worked out on the GPU: sigState(off, node, code, wxz) gives its state
// (0 red, 1 yellow, 2 green) and whether its phase holds the junction, for a lamp of the signal at
// world (x, z) wxz with offset `off`, its node's tag (-(id + 1)) and phase code (phase + 4 (phases -
// 2)), a preemption request (uPre) overriding the cycle. The lamps' material and the pop-up town's
// cards (applyCardSignals) share it.
const SIG_STATE_GLSL = `
uniform float uSignalTime;
uniform vec4 uPre[3];
vec2 sigState(float off, float node, float code, vec2 wxz) {
  float phases = floor(code / 4.0) + 2.0, phase = code - (phases - 2.0) * 4.0;
  float t = mod(uSignalTime + off, phases * ${SIG_SLOT.toFixed(1)});
  float slot = floor(t / ${SIG_SLOT.toFixed(1)}), w = t - slot * ${SIG_SLOT.toFixed(1)};
  float state = abs(slot - phase) > 0.5 ? 0.0 : (w < ${SIG_GREEN.toFixed(1)} ? 2.0 : (w < ${(SIG_GREEN + SIG_YELLOW).toFixed(1)} ? 1.0 : 0.0));
  float holds = abs(slot - phase) < 0.5 ? 1.0 : 0.0;
  for (int i = 0; i < 3; i++) {
    float tag = floor(uPre[i].z / 16.0), pcode = uPre[i].z - tag * 16.0;
    // (Its own node's request: by id, and near, as the next city's nodes number from 0 again.)
    if (pcode < 0.5 || abs(tag + node) > 0.5 || distance(wxz, uPre[i].xy) > 60.0) continue;
    float pz = floor((pcode - 1.0) / 4.0), pc = pcode - 1.0 - pz * 4.0;
    float fz = floor((uPre[i].w - 1.0) / 4.0) - 1.0, fc = uPre[i].w - 1.0 - (fz + 1.0) * 4.0;
    state = abs(phase - pz) < 0.5 ? pc : (fz < -0.5 || abs(phase - fz) < 0.5 ? fc : 0.0);
    // (The requested phase has the junction once the phase it was taken from shows red.)
    holds = abs(phase - pz) < 0.5 ? step(fc, 0.5) : (fz < -0.5 || abs(phase - fz) < 0.5 ? step(0.5, fc) : 0.0);
  }
  return vec2(state, holds);
}`;
// In the pop-up town the signals stand on tabs, so their lamps are cards (popup-street.ts
// kgTabSignal), told apart by their print tag: aux.z at or below PP_SIG_TAG is a signal lamp, aux.x
// its lampTag, aux.y its node's tag and PP_SIG_TAG - aux.z its phase code. A lamp lit by its state
// glows once its tab has stood up, and is dimmed before then and whenever its state leaves it
// unlit. A tag of PP_GLOW_TAG is a street lamp's head, which glows after dark (uPpGlow,
// popup-cards.ts) once its tab has stood up. ppTabLit says whether a tab's light is lit (PpBlocks.lit).
// This chains onto the card material's own compile.
export function applyCardSignals(m: THREE.Material) {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, signalUniforms, preemptUniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
${SIG_STATE_GLSL}
varying float vPpSig; varying float vPpHead;`)
      .replace("#include <project_vertex>", `vPpSig = -1.0; vPpHead = abs(aAux.z - ${PP_GLOW_TAG.toFixed(1)}) < 0.5 ? ppTabLit : 0.0;
if (aAux.z < ${(PP_SIG_TAG + 0.5).toFixed(1)}) {
  float lamp = floor(aAux.x / 64.0);
  vec2 sst = sigState(aAux.x - lamp * 64.0, aAux.y, ${PP_SIG_TAG.toFixed(1)} - aAux.z, (modelMatrix * vec4(position, 1.0)).xz);
  vPpSig = abs(sst.x - lamp) < 0.5 ? ppTabLit : 0.0;
}
#include <project_vertex>`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vPpSig; varying float vPpHead;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (vPpSig > -0.5) diffuseColor.rgb *= mix(0.22, 1.0, vPpSig);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (max(vPpSig, 0.0) * 0.8 + vPpHead * uPpGlow);");
  };
  m.customProgramCacheKey = () => prevKey() + "|pp-sig";
  m.needsUpdate = true;
}

export function makeLampMaterial(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, signalUniforms, preemptUniforms, { uNight: NIGHT_GLOW });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec3 aAux;
uniform float uNight;
${SIG_STATE_GLSL}
varying float vLit;
varying float vShade;
float lampHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vShade = 1.0;
  if (aAux.y < 0.5) {
    float lamp = floor(aAux.x / 64.0), off = aAux.x - lamp * 64.0, pose = lamp > ${(LAMP_POSE - 0.5).toFixed(1)} ? 1.0 : 0.0, glow = lamp > ${(LAMP_POSE_GLOW - 0.5).toFixed(1)} ? 1.0 : 0.0, hide = lamp > 2.5 ? 1.0 : 0.0;
    lamp -= hide * 3.0;
    vec2 sst = sigState(off, aAux.y, aAux.z, (modelMatrix * vec4(position, 1.0)).xz);
    float state = sst.x, holds = sst.y;
    vLit = pose > 0.5 ? holds : (abs(state - lamp) < 0.5 ? 1.0 : 0.0);
    if (hide > 0.5 && vLit < 0.5) transformed = vec3(0.0);
    if (pose > 0.5) vShade = glow > 0.5 ? mix(0.6, 1.8, uNight) : (0.55 + 0.45 * max(dot(normal, vec3(0.32, 0.84, 0.43)), 0.0)) * mix(1.0, ${POSE_NIGHT.toFixed(2)}, uNight);
  } else if (aAux.y < 1.5) {
    vLit = lampHash(floor(uSignalTime * 9.0) + aAux.x * 7.13) > 0.975 ? 0.25 : 1.0;
  } else if (aAux.y < 2.5) {
    vLit = mod(uSignalTime + aAux.x, 1.3) < 0.85 ? 1.0 : 0.15;
  } else if (aAux.y < 3.5) {
    vLit = abs(mod(floor(uSignalTime * 4.0), max(aAux.z, 1.0)) - aAux.x) < 0.5 ? 1.0 : 0.2;
  } else {
    transformed += vec3(cos(aAux.z), 0.0, sin(aAux.z)) * sin(uSignalTime * 4.8332 - aAux.x * 2.2) * 0.12 * aAux.x;
    vLit = 1.0;
  }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLit;\nvarying float vShade;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb *= mix(0.12, 1.0, vLit) * vShade;");
  };
  mat.customProgramCacheKey = () => "signal-lamp-v8";
  return mat;
}

const LAMP_COLORS = [0xff2a1a, 0xffb000, 0x22ff66];
const POLE = 0x2b2f33, HOUSING = 0x15181a;
// An all-way stop's signs for node n (control "stop"), relative to (ox, oz): on each approach, a
// stop sign on a post on the right-hand sidewalk, just short of the stop line, facing
// the traffic coming up to it. The sign is a red octagon 75 cm across with a white rim and STOP in
// white, bolted to the front of its post (the post hidden behind it, seen only below it), with a
// plain grey back.
const STOP_GLYPHS = [["###", "#..", "###", "..#", "###"], ["###", ".#.", ".#.", ".#.", ".#."], ["###", "#.#", "#.#", "#.#", "###"], ["###", "#.#", "###", "#..", "#.."]];
// (Where its posts stand, world (x, z), one per approach: stopSignPosts.) A themed city may draw
// its own, or none (ThemeBuild.stopSign).
export const STOP_Y = 2.15, STOP_POST = 0.04;   // m: the plate's middle up, and the post's radius
// (`rise`: in a hill town, the ground at a world point less the node's, which each post is lifted
// by, its node's frame lifting the rest: city.ts buildNode.)
export function buildStopSigns(solid: Batch, G: CityGraph, n: CNode, ox: number, oz: number, T: ThemeBuild | null = null, rise: ((x: number, z: number) => number) | null = null) {
  if (n.control !== "stop") return;
  const posts = stopSignPosts(G, n);
  n.arms.forEach((arm, i) => {
    const at = posts.get(i);
    if (!at) return;
    const m = solid.mark();
    stopSign(solid, arm, at, ox, oz, T);
    if (rise) solid.liftFrom(m, rise(at[0], at[1]));
  });
}
function stopSign(solid: Batch, arm: CNode["arms"][number], at: [number, number], ox: number, oz: number, T: ThemeBuild | null) {
  // Out along the arm: (ux, uz), towards the traffic coming in, is the way the sign faces; that
  // traffic's right is (rx, rz).
  const ux = Math.cos(arm.h), uz = -Math.sin(arm.h), rx = -uz, rz = ux;
  const px = at[0] - ox, pz = at[1] - oz;
  if (T?.stopSign) { T.stopSign(solid, px, pz, ux, uz, rx, rz); return; }
  solid.cyl(px, (STOP_Y + 0.2) / 2, pz, STOP_POST, STOP_Y + 0.2, POLE, 6);
  const R = 0.375 / Math.cos(Math.PI / 8);   // (75 cm across the flats)
  stopPolygon(solid, px, pz, ux, uz, rx, rz, 8, R, STOP_POST + 0.01, 0x8a8f94, -ux, -uz);          // the back
  stopPolygon(solid, px, pz, ux, uz, rx, rz, 8, R, STOP_POST + 0.02, 0xf2f2f2, ux, uz);            // the white rim
  stopPolygon(solid, px, pz, ux, uz, rx, rz, 8, R * 0.88, STOP_POST + 0.025, 0xc81e1e, ux, uz);    // the red face
  stopLetters(solid, px, pz, ux, uz, rx, rz);
}
// A stop sign's plate on its post at (px, pz) facing (ux, uz) (its traffic's right (rx, rz)), STOP_Y
// up: a polygon of `sides` and circumradius R, d in front of the post's axis, facing (fx, fz). With
// `crinkle`, every other corner is that much further in, and the polygon is fanned from its middle
// because a fan from a corner would fill the notches beside that corner.
export function stopPolygon(solid: Batch, px: number, pz: number, ux: number, uz: number, rx: number, rz: number, sides: number, R: number, d: number, color: number, fx: number, fz: number, crinkle = 0) {
  const y0 = STOP_Y, qx = px + ux * d, qz = pz + uz * d, pts: [number, number, number][] = [];
  for (let k = 0; k < sides; k++) { const a = Math.PI / sides + k * 2 * Math.PI / sides, r = R - (k % 2) * crinkle; pts.push([qx + rx * r * Math.cos(a), y0 + r * Math.sin(a), qz + rz * r * Math.cos(a)]); }
  if (crinkle > 0) for (let k = 0; k < sides; k++) solid.tri(qx, y0, qz, ...pts[k], ...pts[(k + 1) % sides], color, [fx, 0, fz]);
  else for (let k = 1; k + 1 < sides; k++) solid.tri(...pts[0], ...pts[k], ...pts[k + 1], color, [fx, 0, fz]);
}
// STOP in white on the plate, a 3 x 5 block letter each, reading left to right for the traffic
// facing it (whose right is (-rx, -rz)).
export function stopLetters(solid: Batch, px: number, pz: number, ux: number, uz: number, rx: number, rz: number) {
  const cell = 0.035, yaw = Math.atan2(-rz, rx), y0 = STOP_Y, post = STOP_POST;
  STOP_GLYPHS.forEach((rows, i) => rows.forEach((row, r) => { for (let c = 0; c < 3; c++) {
    if (row[c] !== "#") continue;
    const l = -0.2625 + i * 0.14 + (c + 0.5) * cell, y = y0 + 2.5 * cell - (r + 0.5) * cell;
    solid.box(px + ux * (post + 0.03) - rx * l, y, pz + uz * (post + 0.03) - rz * l, cell, cell, 0.01, 0xf2f2f2, yaw);
  } }));
}
// Mast-arm signals for node n, drawn relative to (ox, oz) (its tile's origin). Each approach gets
// a pole on the far right corner of the intersection and an arm reaching over its two lanes, with
// a head per lane. Poles and heads go in `solid`, and lamps go in `lamps`. Each lamp stands out of
// its head's face, so its top reads from the overhead camera. `plates`: for the name plates on the
// mast arms, each
// naming the cross street to the traffic coming up to it.
// The Victorian city's (`vic`) are of the Westminster kind of 1868, each standing where a pole
// would, with no mast arm and no name plate: a tall iron column with red and green gas lamps and a
// semaphore arm out over the kerb (victorian-street.ts vicSignal), tagged as the heads' lamps are.
// A Victorian junction whose city file gives it no poles has a constable on point duty instead
// (vicConstable), who stands on the pavement at its edge where constableSpot puts him. He has a pose
// for each phase, facing out along the arm not in that phase nearest his corner, and holds that
// arm's traffic while the phase goes.
// The whimsy city's (`whimsy`) stand where a pole would too, with no mast arm: a candy pole
// leaning out over the kerb with a lollipop of three gumball lamps, the cross street's name
// hand-lettered on a butter board under it (whimsy-street.ts whimsySignal).
// In a hill town each pole, with its arm, heads and plate, is lifted by `rise` at its foot (as
// buildStopSigns' posts are), so a pole past its junction's mouth stands on the street there.
export function buildSignals(solid: Batch, lamps: Batch, G: CityGraph, n: CNode, ox: number, oz: number, seed: number, plates: PlateSet | null = null, T: ThemeBuild | null = null, rise: ((x: number, z: number) => number) | null = null) {
  if (n.control !== "signal") return;
  const offset = signalOffset(n, seed), armY = 6.2, poles = signalPoles(G, n), phases = Math.max(2, n.phases);
  if (!poles.length && T?.constable) {
    T.constable(lamps, G, n, ox, oz, (p, glow = false) => lamps.aux.set(lampTag(glow ? LAMP_POSE_GLOW : LAMP_POSE, offset), -(n.id + 1), p + 4 * (phases - 2)));
    lamps.aux.set(0, 0, -1);
    return;
  }
  for (const { i, px: wx, pz: wz, h, toCentre } of poles) {
    const ms = solid.mark(), ml = lamps.mark(), mp = plates?.quads.length ?? 0;
    signalPole(solid, lamps, G, n, i, wx - ox, wz - oz, h, toCentre, offset, armY, plates, T);
    const dy = rise ? rise(wx, wz) : 0;
    if (dy) { solid.liftFrom(ms, dy); lamps.liftFrom(ml, dy); if (plates) for (let k = mp; k < plates.quads.length; k++) plates.quads[k].y += dy; }
  }
  lamps.aux.set(0, 0, -1);
}
function signalPole(solid: Batch, lamps: Batch, G: CityGraph, n: CNode, i: number, px: number, pz: number, h: number, toCentre: number, offset: number, armY: number, plates: PlateSet | null, T: ThemeBuild | null) {
  const arm = n.arms[i];
  const fx = Math.cos(h), fz = -Math.sin(h), reach = toCentre + 0.4;
  // The arm reaches back over the lanes (to the traffic's left).
  const ax = -Math.sin(h), az = -Math.cos(h), armH = Math.atan2(-az, ax);
  // The cross street's name, on a plate facing the traffic: the street of the arm nearest square
  // to this one in another phase.
  let cross = "", best = Infinity;
  if (plates) n.arms.forEach((b, j) => { if (n.phaseOf[j] === n.phaseOf[i]) return; const d = Math.abs(Math.abs(Math.atan2(Math.sin(b.h - arm.h), Math.cos(b.h - arm.h))) - Math.PI / 2); if (d < best) { best = d; cross = G.streets[b.street].name; } });
  const code = n.phaseOf[i] + 4 * (Math.max(2, n.phases) - 2);
  if (T?.signal) {
    T.signal({ solid, lamps, px, pz, fx, fz, ax, az, toCentre, street: G.streets[arm.street], cross, plates, colors: LAMP_COLORS,
      tag: (k, hide = false) => lamps.aux.set(lampTag(k, offset, hide), -(n.id + 1), code), tagOf: (k) => [lampTag(k, offset), -(n.id + 1), code] });
    return;
  }
  solid.cyl(px, armY / 2, pz, 0.16, armY, POLE, 6);
  solid.box(px + ax * reach / 2, armY - 0.01, pz + az * reach / 2, reach + 0.16, 0.18, 0.16, POLE, armH);
  if (cross && plates) {   // (over the arm, near the pole)
    const sx = px + ax * 2.3, sz = pz + az * 2.3, y = armY + 0.42;
    solid.box(sx, y, sz, 2.5, 0.42, 0.05, 0x1e6b3a, armH);
    solid.box(sx, armY + 0.12, sz, 0.06, 0.12, 0.06, POLE);
    plates.put(cross.toUpperCase(), sx - fx * 0.035, y, sz - fz * 0.035, 2.4, 0.3, Math.atan2(-fx, -fz));
  }
  // One head over each lane centre (1.5 m and 4.5 m from the centre line), lamps facing the
  // approaching traffic: red on top, then yellow, then green.
  for (const lane of [1.5, 4.5]) {
    const hx = px + ax * (toCentre - lane), hz = pz + az * (toCentre - lane);
    solid.box(hx, armY - 0.75, hz, 0.36, 1.25, 0.44, HOUSING, h);
    for (const k of [0, 1, 2] as const) {
      lamps.aux.set(lampTag(k, offset), -(n.id + 1), n.phaseOf[i] + 4 * (Math.max(2, n.phases) - 2));
      lamps.box(hx - fx * 0.22, armY - 0.36 - k * 0.38, hz - fz * 0.22, 0.16, 0.3, 0.3, LAMP_COLORS[k], h);
    }
  }
}
