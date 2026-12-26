// The pop-up town's paper (the construction-paper look): what every card in Storybrook is made of.
//
// 1. A **dyed edge** (ppEdgeOf) is the colour a card's cut edge shows: construction paper is dyed
//    through, so the edge is the face's own colour, darker from the shadow in the fibre. ppCard and
//    ppTriCard give it to every card (popup-kit.ts).
// 2. A **sheet tone** (pcfSheet) is the face colour of one card nudged a few points lighter or
//    darker, so two cards of one colour still read as two sheets.
// 3. The **paper finish** (applyCraftPaper) is a fibre grain over every face in the shader: a soft
//    mottle of the face's own colour and a few lighter flecks. It is laid in the object's own space,
//    before the cards fold, so it stays put on a card as the card moves, and each scale of it fades
//    out once its cells are smaller than PCF_MIN_PX pixels, so nothing shimmers at the board's size.
//
// The town's own card material (popup-cards.ts ppCardMaterial) always has the finish. The truck's,
// the traffic's, the people's and the crew's materials, which every town shares, have it by PCF.on,
// which popup-theme.ts sets to how far the pop-up town has reached the trucks: 0 elsewhere,
// where the finish adds nothing. The buildings' shader has no registers to spare for it on the
// board (docs/board-performance.md), so their material is **gated**: it draws with a program that
// has the finish only while PCF.on is over 0 (pcfReach), and with one that has none elsewhere. The
// one with the finish has no blinds or shop goods in its windows (facade.ts).
import * as THREE from "three@0.187.0";

export const PCF = { on: { value: 0 }, gated: [] as THREE.Material[] };
// The pop-up town has reached the trucks by `pop` (0 to 1).
export function pcfReach(pop: number) {
  PCF.on.value = pop;
  for (const m of PCF.gated) pcfGate(m, pop > 0);
}
// Gives a gated material its program with the finish, or the one without. (three.js keeps both, so
// each compiles once.)
export function pcfGate(m: THREE.Material, on: boolean) {
  const { PCF_PAPER, ...others } = m.defines ?? {};
  if ((PCF_PAPER !== undefined) === on) return;
  m.defines = on ? { ...others, PCF_PAPER: "" } : others; m.needsUpdate = true;
}
// How much darker a dyed edge is than its face, as a factor on each sRGB channel.
const PCF_EDGE = 0.66;
// The colour of a card's cut edge for a face of colour `col`.
export function ppEdgeOf(col: number): number {
  const k = (s: number) => Math.round(((col >> s) & 255) * PCF_EDGE) << s;
  return k(16) | k(8) | k(0);
}
// A card's face colour as a sheet: `col` lighter or darker by up to PCF_TONE of each channel,
// picked by where the card is, so a card keeps its tone frame to frame. Pure white is left alone,
// since a traffic part's white takes the vehicle's tint (cars.ts applyPaintTint).
const PCF_TONE = 0.035;
export function pcfSheet(col: number, x: number, y: number, z: number): number {
  if (col === 0xffffff) return col;
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453, f = 1 + PCF_TONE * (2 * (h - Math.floor(h)) - 1);
  const k = (s: number) => Math.min(255, Math.round(((col >> s) & 255) * f)) << s;
  return k(16) | k(8) | k(0);
}
// A traffic part tinted by its vehicle (cars.ts applyPaintTint) is drawn in pure white, its cut
// edges in the dyed edge of white; with the finish on, that edge takes the vehicle's colour too,
// dyed as an edge is.
export const PCF_TINT_EDGE = ppEdgeOf(0xffffff);

// Lolly sticks' pale wood (the craft box's sticks: posts, fences, ramps).
export const PCF_STICK = 0xe3c48f;

// The grain's scales in cells a metre (a mottle, a finer mottle and the flecks) and the smallest
// cell, in screen pixels, that a scale still shows at.
const PCF_SCALES = [0.6, 1.8, 8.0], PCF_MIN_PX = 2.5;
// The angle's cosine every face takes the sun's light at, and how much of the light is taken so.
const PCF_FLAT = 0.75, PCF_EVEN = 0.75;
// How much more saturated the paper's colour is than the card's vertex colour.
const PCF_SATURATE = 0.25;

const PCF_FRAG = /* glsl */ `
uniform float uPcfOn; varying vec3 vPcfP; varying vec3 vPcfN;
float pcfHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float pcfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pcfHash(i), pcfHash(i + vec2(1.0, 0.0)), f.x), mix(pcfHash(i + vec2(0.0, 1.0)), pcfHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// How much of a scale shows, from how many of its cells one pixel spans.
float pcfShow(vec2 uv) { float px = max(length(dFdx(uv)), length(dFdy(uv))); return 1.0 - smoothstep(0.5 / ${PCF_MIN_PX.toFixed(1)}, 1.0 / ${PCF_MIN_PX.toFixed(1)}, px); }
vec3 pcfPaper(vec3 c) {
  // (The face's plane, from its authored normal: the grain lies in it.)
  vec3 a = abs(vPcfN);
  vec2 p = a.x >= a.y && a.x >= a.z ? vPcfP.zy : a.y >= a.z ? vPcfP.xz : vPcfP.xy;
  vec2 u0 = p * ${PCF_SCALES[0].toFixed(2)}, u1 = p * ${PCF_SCALES[1].toFixed(2)} + 7.3, u2 = p * ${PCF_SCALES[2].toFixed(2)} + 19.1;
  float m = (pcfNoise(u0) - 0.5) * 0.07 * pcfShow(u0) + (pcfNoise(u1) - 0.5) * 0.05 * pcfShow(u1);
  float fl = smoothstep(0.86, 0.97, pcfNoise(u2)) * pcfShow(u2);
  // (Construction paper's dye is stronger than gouache's: the colour a little more saturated.)
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.0 + ${PCF_SATURATE.toFixed(2)} * uPcfOn);
  return mix(c * (1.0 + m * uPcfOn), vec3(1.0), 0.14 * fl * uPcfOn);
}
`;

// Gives material `m` the paper finish, scaled by `on` (PCF.on by default). It chains onto whatever
// m.onBeforeCompile already does, as cutaway.ts applyCutaway does. A gated material has the finish
// only in the program pcfGate turns on.
export function applyCraftPaper(m: THREE.Material, on: { value: number } = PCF.on, gated = false) {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  const tint = new THREE.Color(PCF_TINT_EDGE), tv = `vec3(${tint.r.toFixed(5)}, ${tint.g.toFixed(5)}, ${tint.b.toFixed(5)})`;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.uPcfOn = on;   // (in both of a gated material's programs, which share their uniforms)
    if (gated && m.defines?.PCF_PAPER === undefined) return;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uPcfOn; varying vec3 vPcfP; varying vec3 vPcfN;")
      .replace("#include <project_vertex>", `vPcfP = position; vPcfN = normal;
#if defined( USE_INSTANCING_COLOR ) && defined( USE_COLOR )
if (uPcfOn > 0.0 && all(lessThan(abs(color.rgb - ${tv}), vec3(0.002)))) vColor.rgb = mix(vColor.rgb, instanceColor.rgb * ${tv}, uPcfOn);
#endif
#include <project_vertex>`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + PCF_FRAG)
      .replace("#include <emissivemap_fragment>", "if (uPcfOn > 0.0) diffuseColor.rgb = pcfPaper(diffuseColor.rgb);\n#include <emissivemap_fragment>")
      // (Flat paper: the sun's light on a face taken mostly as if every face met it at one angle, so
      // a sheet reads as one flat colour whichever way it faces, as a collage's does, while the day's
      // own light still sets how bright it is.)
      .replace("#include <opaque_fragment>", `#if NUM_DIR_LIGHTS > 0
if (uPcfOn > 0.0) outgoingLight += (mix(reflectedLight.directDiffuse, ${PCF_FLAT.toFixed(2)} * directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb), ${PCF_EVEN.toFixed(2)}) - reflectedLight.directDiffuse) * uPcfOn;
#endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => prevKey() + "|pcf2";
  m.needsUpdate = true;
}
