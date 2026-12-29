// The moving parts of Overpost's buildings: clock hands, stamping hammers, puffs of steam, flags and the like. A design draws a
// part where it stands inside one of the calls below, which name how it moves, and its chunk draws all of its parts as one mesh
// (plMovingMesh) whose vertex shader moves them. How a part stands is a function of the scene's time alone.
//
//   plTurn(s, at, axis, secs, draw, phase?, ticks?)   goes round `axis` ("x", "y" or "z") through `at` once in `secs` seconds (less than 0: backwards),
//                                                     in `ticks` jumps where given: a clock's hands turn about "z", and clockwise is less than 0
//   plSwing(s, at, axis, angle, secs, draw, phase?)   swings `angle` radians to each side about it: a sign, a pendulum, a rocking boat
//   plSlide(s, by, secs, draw, phase?)                goes `by` [x, y, z] and back, smoothly
//   plHammer(s, by, secs, draw, phase?)                falls by `by` at once, stays a moment and is drawn slowly back up: a hammer, a rubber stamp
//   plPuff(s, by, secs, draw, phase?, grow?)          a puff that swells out of nothing, drifts by `by` and is gone, over and over. Three with phases 0, 0.33
//                                                     and 0.67 are a chimney's smoke. It swells about the middle of its own drawing
//   plBreathe(s, at, axis, share, secs, draw, phase?) is drawn out along `axis` from `at` by `share` of its length and let back: a bellows. What stands on
//                                                     its end goes with it in a plSlide of the same secs and phase, by [0, share * height, 0]
//   plWave(s, at, by, wide, secs, draw, phase?)       a flag or a washing line fixed at `at` whose far end is at `at` + `by`: a ripple up to `wide` m runs along
//                                                     it, sideways. Draw the cloth in at least four pieces along its length
//
// The places are in the frame being drawn in (poLot's, poAt's or poOn's), like everything else. A part has plain colours, without a wall's tile,
// and may hold poLit pieces. A part inside a part moves with the outer one alone.
import * as THREE from "three@0.187.0";
import { materialSpeck } from "../geom.ts";
import type { Batch } from "../geom.ts";
import { applyExactFog } from "../engine.ts";
import { LAMPS_ON, NIGHT_GLOW } from "../nightlight.ts";
import { applyScifiMist } from "./scifi-air.ts";
import { PL_CLOCK, PL_HOUR } from "./clock.ts";

type PlAt = readonly number[];
type PlAxis = "x" | "y" | "z";
const PL_KIND = { turn: 0, swing: 1, slide: 2, stamp: 3, puff: 4, breathe: 5, wave: 6 };
const PL_AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
// (Every motion fits into the clock's hour a whole number of times.)

function plPart(s: Batch, kind: number, at: PlAt | null, dir: PlAt, amount: number, secs: number, phase: number, draw: () => void) {
  const from = s.mark();
  // (The first triangle has no area. It carries the part's place and way through every frame it is drawn in.)
  const put = (p: PlAt) => s.tri(p[0], p[1], p[2], p[0] + dir[0], p[1] + dir[1], p[2] + dir[2], p[0], p[1], p[2], 0);
  put(at ?? [0, 0, 0]); const body = s.mark(), held = s.moving.length;
  draw();
  s.moving.length = held;
  if (s.mark() === body) return;
  if (!at) { const b = s.boundsFrom(body)!, m = s.mark(); put([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]); s.moving.push({ from, to: s.mark(), carrier: m, kind, amount, turns: 0, phase }); }
  else s.moving.push({ from, to: s.mark(), carrier: from, kind, amount, turns: 0, phase });
  s.moving[s.moving.length - 1].turns = Math.sign(secs) * Math.max(1, Math.round(PL_HOUR / Math.abs(secs)));
}
export const plTurn = (s: Batch, at: PlAt, axis: PlAxis, secs: number, draw: () => void, phase = 0, ticks = 0) => plPart(s, PL_KIND.turn, at, PL_AXES[axis], ticks, secs, phase, draw);
export const plSwing = (s: Batch, at: PlAt, axis: PlAxis, angle: number, secs: number, draw: () => void, phase = 0) => plPart(s, PL_KIND.swing, at, PL_AXES[axis], angle, secs, phase, draw);
export const plSlide = (s: Batch, by: PlAt, secs: number, draw: () => void, phase = 0) => plPart(s, PL_KIND.slide, [0, 0, 0], by, 0, secs, phase, draw);
export const plHammer = (s: Batch, by: PlAt, secs: number, draw: () => void, phase = 0) => plPart(s, PL_KIND.stamp, [0, 0, 0], by, 0, secs, phase, draw);
export const plPuff = (s: Batch, by: PlAt, secs: number, draw: () => void, phase = 0, grow = 0.8) => plPart(s, PL_KIND.puff, null, by, grow, secs, phase, draw);
export const plBreathe = (s: Batch, at: PlAt, axis: PlAxis, share: number, secs: number, draw: () => void, phase = 0) => plPart(s, PL_KIND.breathe, at, PL_AXES[axis], share, secs, phase, draw);
export const plWave = (s: Batch, at: PlAt, by: PlAt, wide: number, secs: number, draw: () => void, phase = 0) => plPart(s, PL_KIND.wave, at, by, wide, secs, phase, draw);

// ---- how they are drawn ----

let plMade: THREE.MeshLambertMaterial | null = null;
function plMaterial() {
  if (plMade) return plMade;
  const m = plMade = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPmClock: PL_CLOCK, uPmLamps: LAMPS_ON, uPmNight: NIGHT_GLOW });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute vec3 aAux, aPmAt, aPmDir; attribute vec4 aPmHow; uniform highp float uPmClock; varying float vPmTag;
vec3 pmTurned(vec3 v, vec3 k, float a) { float c = cos(a); return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c); }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
  float pmU = fract(uPmClock * aPmHow.z + aPmHow.w), pmK = aPmHow.x, pmA = 0.0;
  if (pmK < 0.5) { if (aPmHow.y > 0.5) { float q = pmU * aPmHow.y; pmU = (floor(q) + smoothstep(0.0, 0.12, fract(q))) / aPmHow.y; } pmA = 6.2831853 * pmU; }
  else if (pmK < 1.5) pmA = aPmHow.y * sin(6.2831853 * pmU);
  if (pmA != 0.0) objectNormal = pmTurned(objectNormal, aPmDir, pmA);`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vPmTag = aAux.z;
  { vec3 rel = position - aPmAt; float back = 0.5 - 0.5 * cos(6.2831853 * pmU);
    if (pmK < 1.5) transformed = aPmAt + (pmA != 0.0 ? pmTurned(rel, aPmDir, pmA) : rel);
    else if (pmK < 2.5) transformed += aPmDir * back;
    else if (pmK < 3.5) { float f = smoothstep(0.0, 0.05, pmU); transformed += aPmDir * f * f * (1.0 - smoothstep(0.22, 0.85, pmU)); }
    else if (pmK < 4.5) transformed = aPmAt + aPmDir * pmU + rel * sqrt(min(1.0, 5.0 * pmU)) * (1.0 - smoothstep(0.55, 1.0, pmU)) * (1.0 + aPmHow.y * pmU);
    else if (pmK < 5.5) transformed += aPmDir * dot(rel, aPmDir) * aPmHow.y * back;
    else { float far = dot(rel, aPmDir) / dot(aPmDir, aPmDir); transformed += normalize(cross(aPmDir, vec3(0.0, 1.0, 0.001))) * aPmHow.y * far * sin(6.2831853 * (pmU - 0.9 * far)); } }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uPmLamps, uPmNight; varying float vPmTag;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (vPmTag < -6.5) totalEmissiveRadiance += diffuseColor.rgb;
  else if (vPmTag < -5.5) totalEmissiveRadiance += uPmNight * diffuseColor.rgb;
  else if (vPmTag < -4.5) totalEmissiveRadiance += 0.5 * uPmLamps * diffuseColor.rgb;
  else if (vPmTag < -1.5) totalEmissiveRadiance += uPmLamps * diffuseColor.rgb;`);
  };
  m.customProgramCacheKey = () => "scifimoving-v1";
  applyExactFog(m); applyScifiMist(m);
  return m;
}

const PL_ROOM = 6;   // m: how far a part may go from where it is drawn
// The parts drawn into a chunk's batch, taken out of it as a mesh of their own, or null where there are none.
export function plMovingMesh(s: Batch): THREE.Mesh | null {
  const parts = s.takeMoving();
  if (!parts.length) return null;
  const n = parts.reduce((a, p) => a + p.count, 0), F = (k: number) => new Float32Array(n * k), pos = F(3), nrm = F(3), col = F(3), aux = F(3), at = F(3), dir = F(3), how = F(4);
  let o = 0;
  for (const p of parts) {
    pos.set(p.pos, o * 3); nrm.set(p.nrm, o * 3); col.set(p.col, o * 3); aux.set(p.aux, o * 3);
    for (let i = o; i < o + p.count; i++) { at.set(p.at, i * 3); dir.set(p.dir, i * 3); how[i * 4] = p.kind; how[i * 4 + 1] = p.amount; how[i * 4 + 2] = p.turns; how[i * 4 + 3] = p.phase; }
    o += p.count;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [["position", pos, 3], ["normal", nrm, 3], ["color", col, 3], ["aAux", aux, 3], ["aPmAt", at, 3], ["aPmDir", dir, 3], ["aPmHow", how, 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, k));
  g.computeBoundingSphere(); g.boundingSphere!.radius += PL_ROOM;
  return new THREE.Mesh(g, plMaterial());
}
// A stand-in for the first of them, so that the board has their program before the town is reached (theme.ts samples).
export const plMovingSample = (): THREE.Object3D => materialSpeck(plMaterial());
