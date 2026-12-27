// This file draws the Victorian city's street pieces (styles.ts, `victorian`): its gas lamps, its
// junction signals and point-duty constables (signals.ts), its street furniture (decor.ts) and the
// finger posts on the country road into it (countryworld.ts). Each piece is cast iron, timber or
// granite, after the kind a town of about 1870 had. A city chunk holds dozens of them, so each is
// drawn in as few triangles as keep its shape: six-sided shafts, four-sided finials, flat panes for
// glass and lettering.
// The file imports only geometry and the figures, so city.ts and the others can import it at load.
//
// What the scene does not need as code is a design, in src_world/designs/themes/victorian-street.ts.
import * as THREE from "three@0.187.0";
import { FIG_STYLE, HAIRS, SKINS } from "../bodies.ts";
import { VIC } from "./victorian-buildings-town.ts";
import { Figures } from "../figure.ts";
import { Batch } from "../geom.ts";

// The street's iron is painted a dark green, a shade lighter than VIC.iron so that it reads against
// a dark pavement on the board; its trim is gilt, its pillar boxes are post-office red. Bollards,
// pumps and hitching posts are plain black iron, so that the green stays with the lamps and signals.
export const VS_IRON = 0x2c3a31, VS_IRON_DARK = 0x1f2822, VS_GILT = VIC.gilt;
// vsLocal runs fn, which draws into b about the origin, and then moves what it drew to (x, z)
// turned by rot (Frame2's sense: local +x goes to (cos rot, -sin rot), local +z to (sin rot, cos rot)).
export function vsLocal(b: Batch, x: number, z: number, rot: number, fn: () => void) {
  const n0 = b.mark();
  fn();
  b.transformFrom(n0, { ox: x, oz: z, rot });
}
// A cast-iron foot: a plinth and a flared waist up into the shaft, r across and h tall, closed at
// the top (thirty triangles in six steps).
export const VS_FOOT = [[1, 0], [1, 0.3], [0.45, 1], [0, 1]] as const;

// ---- junctions ----------------------------------------------------------------------------------
// A constable on point duty stands on a pavement corner of a junction that has no signal columns,
// clear of the traffic through it (signals.ts constableSpot). He is drawn once for each phase of
// its signal (signals.ts), each pose tagged to show only while its phase has the junction. In each
// pose he faces out along an arm whose traffic he is holding, his right arm raised straight up to
// stop it and his left arm out level towards the traffic he is waving on. He is the crowd's bobby
// (figure.ts, dress "bobby"), posed once and kept as boxes in his own frame, facing +x, his feet at
// y = 0.
let vsBobby: number[] | null = null;
export function bobbyBoxes(): number[] {
  if (vsBobby) return vsBobby;
  const F = new Figures(new THREE.Scene(), new THREE.MeshBasicMaterial(), 64), was = FIG_STYLE.theme;
  FIG_STYLE.theme = "victorian";
  try { F.person({ x: 0, z: 0, yaw: 0, y: 0, arms: [0, 2.95], armOut: [Math.PI / 2 - 0.05, 0], shirt: 0, pants: 0, skin: SKINS[0], hair: HAIRS[0], dress: "bobby" }); }
  finally { FIG_STYLE.theme = was; }
  // (Each box as its centre, its size, its colour and its turn, in Batch.boxR's terms.)
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color(), out: number[] = [];
  for (let i = 0; i < F.n; i++) {
    F.mesh.getMatrixAt(i, m); F.mesh.getColorAt(i, c); m.decompose(p, q, sc); e.setFromQuaternion(q, "XYZ");
    out.push(p.x, p.y, p.z, sc.x, sc.y, sc.z, c.getHex(), e.x, e.y, e.z);
  }
  // (His white gloves for point duty, on the ends of his sleeves: Figures draws no hands.)
  for (const h of [F.handL, F.handR]) out.push(h[0], h[1], h[2], 0.1, 0.1, 0.1, VS_GLOVE, 0, 0, 0);
  F.mesh.geometry.dispose();
  return vsBobby = out;
}
const VS_GLOVE = 0xf4f1e8;
const VS_BOARD = 0xece4cc;

// ---- the country road --------------------------------------------------------------------------
// vicFingerPost draws a cast-iron finger post at (x, z) on ground y0, its arm facing the way
// (fx, fz) (towards the traffic coming up, which reads it) and reaching from the post towards the
// road (rx, rz): a tall post on a flared foot, its finial a ring and a gilt point, and an arm with
// a pointed end on a bracket. The arm's face is w long and h high with its middle at height y over
// the ground and `reach` from the post; the sign's lettering is a quad of its own on each of the
// arm's two faces (countryworld.ts).
export function vicFingerPost(s: Batch, x: number, z: number, y0: number, fx: number, fz: number, rx: number, rz: number, y: number, w: number, h: number, reach: number) {
  // (Local frame: +z the way the arm faces, +x along the arm, towards the road.)
  const rot = Math.atan2(fx, fz), ax = Math.cos(rot) * rx - Math.sin(rot) * rz, f = Math.sign(ax) || 1;
  vsLocal(s, x, z, rot, () => {
    const top = y + h / 2 + 0.6;
    s.lathe("vicFoot", VS_FOOT, 0, y0, 0, 0.22, 1.1, VS_IRON, 6);
    s.cyl(0, y0 + (top + 1.1) / 2, 0, 0.08, top - 1.1, VS_IRON, 6);
    s.cyl(0, y0 + y - h / 2 - 0.08, 0, 0.12, 0.08, VS_GILT, 6);
    s.cyl(0, y0 + top + 0.2, 0, 0.16, 0.04, VS_IRON, 8, Math.PI / 2);
    s.cone(0, y0 + top + 0.46, 0, 0.08, 0.24, VS_GILT, 4);
    // The arm: its iron core, a raised rim round each face, and its point. Both faces are white for
    // their lettering, the back's 2 cm behind the core (countryworld.ts letters both).
    const c = f * reach;
    s.box(c, y0 + y, -0.02, w, h + 0.08, 0.05, VS_IRON_DARK);
    s.boxR(c + f * (w / 2 + 0.12), y0 + y, -0.02, 0.24, 0.24, 0.05, VS_IRON_DARK, 0, 0, Math.PI / 4);
    for (const z of [0.01, -0.055]) {
      s.box(c, y0 + y, z, w - 0.04, h + 0.02, 0.02, VS_BOARD);
      s.boxR(c + f * (w / 2 + 0.1), y0 + y, z, 0.2, 0.2, 0.02, VS_BOARD, 0, 0, Math.PI / 4);
    }
    // (Its bracket under the arm, from the post out.)
    s.boxR(f * 0.35, y0 + y - h / 2 - 0.2, -0.02, 0.05, 0.7, 0.05, VS_IRON, 0, 0, -f * 0.9);
  });
}

// ---- the setts and the flags ---------------------------------------------------------------------
// A Victorian street's road and junctions are granite setts, and its pavements York stone flags.
// city.ts tags their ground (aux.z VIC_SETT or VIC_FLAGS, aux.xy the way along the street in the
// world), and applySetts draws the stones on the ground's material from the world position.
// Both are laid in rows, broken bond: setts in courses across the road, flags in courses along the
// kerb. Each row's width and each stone's length vary about the sizes STONES gives (irr: the share
// of a size a joint may stray), so a course of flags reads as quarried stone laid by hand. Each
// stone is a little lighter or darker than the next, with joints between. A flag also takes a warm
// or cool cast, a mottle, edges worn darker, and now and then a crack across it. Each way on its
// own, as a low camera sees the ground foreshortened, a joint is drawn at least about a pixel wide,
// and the pattern fades to the stones' mean tone where a stone comes to less than about two pixels
// that way, so far streets read as even stone and never shimmer.
export const VIC_SETT = -7, VIC_FLAGS = -8;
// In the rain (SETT_WET: how wet, 0..1, set each frame from the weather: longday.ts) the stones darken as
// wet stone does and take a sheen of the sky's colour, strongest at a grazing look (Schlick's
// Fresnel): over each stone's crown and not in its joints, and most where water stands in a
// hollow of the setts (puddles at random, a few metres across).
export const SETT_WET = { value: 0 };
// (Per kind: size along the street and across it, m; how far a row's and a stone's joints may stray;
// the tone's spread; how dark a joint is; the joint's width, m; and the pixel's share of a stone over
// which the pattern fades.)
const STONES = {
  sett: { u: 0.25, v: 0.4, rowIrr: 0.1, irr: 0.2, lo: 0.88, hi: 1.1, joint: 0.6, jw: 0.02, fade: [0.18, 0.42] },
  flag: { u: 1.0, v: 0.7, rowIrr: 0.6, irr: 0.7, lo: 0.82, hi: 1.1, joint: 0.62, jw: 0.012, fade: [0.12, 0.35] },
};
const glsl = (x: number) => x.toFixed(3);
const SETT_GLSL = `
float stHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float stHash2(vec2 v) { return fract(sin(dot(mod(v, 1024.0), vec2(12.9898, 78.233))) * 43758.5453); }
// (Joint k of a row of stones a unit long, strayed by up to irr / 2 either way; the stone t falls in:
// its index, and how far t is past its near joint and short of its far one, in units.)
float stJoint(float k, float irr, float seed) { return k + (stHash(mod(k, 4096.0) * 1.73 + seed) - 0.5) * irr; }
vec3 stCell(float t, float irr, float seed) {
  float k = floor(t), b0 = stJoint(k, irr, seed), b1 = stJoint(k + 1.0, irr, seed);
  if (t < b0) { b1 = b0; b0 = stJoint(k - 1.0, irr, seed); k -= 1.0; }
  else if (t > b1) { b0 = b1; b1 = stJoint(k + 2.0, irr, seed); k += 1.0; }
  return vec3(k, t - b0, b1 - t);
}
float stNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(stHash2(i), stHash2(i + vec2(1.0, 0.0)), f.x), mix(stHash2(i + vec2(0.0, 1.0)), stHash2(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
// `stones` false installs only what the other pavings read (the aux varyings, wetness, sky, hashes
// and noise), for a ground that never shows setts or flags: longday.ts cityGround.
export function applySetts(mat: THREE.Material, sky: THREE.Color, stones = true) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  const S = STONES.sett, F = STONES.flag;
  const pick = (k: keyof typeof S) => `(sett > 0.5 ? ${glsl(S[k] as number)} : ${glsl(F[k] as number)})`;
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uSettWet = SETT_WET; shader.uniforms.uSettSky = { value: sky };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aAux;\nvarying vec3 vSettAux;\nvarying vec2 vSettXZ;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSettAux = aAux; vSettXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSettAux;\nvarying vec2 vSettXZ;\nuniform float uSettWet;\nuniform vec3 uSettSky;" + SETT_GLSL)
      .replace("#include <color_fragment>", !stones ? "#include <color_fragment>\n  float stShine = 0.0;" : `#include <color_fragment>
  float stShine = 0.0;   // (the wet sheen's strength here: emissivemap_fragment below)
  float sett = abs(vSettAux.z - (${glsl(VIC_SETT)})) < 0.5 ? 1.0 : 0.0, flag = abs(vSettAux.z - (${glsl(VIC_FLAGS)})) < 0.5 ? 1.0 : 0.0;
  // (Where the stones lie: x along the street, y across it; and a pixel's size on the ground each
  // way, m. Both before the branch, as a derivative is undefined in one.)
  vec2 d = length(vSettAux.xy) > 0.5 ? normalize(vSettAux.xy) : vec2(1.0, 0.0);
  vec2 p = vec2(dot(vSettXZ, d), dot(vSettXZ, vec2(-d.y, d.x)));
  vec2 px = vec2(fwidth(p.x), fwidth(p.y));
  // (Only on the ground's tops: a tagged box's sides, such as a pavement's at a driveway, are plain stone.)
  if (dot(normalize(vNormal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) < 0.5) sett = flag = 0.0;
  if (sett + flag > 0.5) {
    vec2 size = sett > 0.5 ? vec2(${glsl(S.u)}, ${glsl(S.v)}) : vec2(${glsl(F.u)}, ${glsl(F.v)});
    // (The rows: courses across the road (by x) for setts, along the kerb (by y) for flags; then the
    // stones along each row, its joints set off by the row.)
    float rowSize = sett > 0.5 ? size.x : size.y, stoneSize = sett > 0.5 ? size.y : size.x;
    vec3 R = stCell((sett > 0.5 ? p.x : p.y) / rowSize, ${pick("rowIrr")}, 0.0);
    vec3 C = stCell((sett > 0.5 ? p.y : p.x) / stoneSize + stHash(R.x * 3.1), ${pick("irr")}, R.x * 7.7);
    vec2 id = vec2(R.x, C.x);
    float h = stHash2(id);
    // (How far from the stone's joints, m, each way: x along the street, y across.)
    vec2 eR = vec2(R.y, R.z) * rowSize, eC = vec2(C.y, C.z) * stoneSize;
    vec2 e = sett > 0.5 ? vec2(min(eR.x, eR.y), min(eC.x, eC.y)) : vec2(min(eC.x, eC.y), min(eR.x, eR.y));
    // (How much of the pattern shows each way.)
    vec2 fade = sett > 0.5 ? vec2(${glsl(S.fade[0])}, ${glsl(S.fade[1])}) : vec2(${glsl(F.fade[0])}, ${glsl(F.fade[1])});
    vec2 show = 1.0 - smoothstep(vec2(fade.x), vec2(fade.y), px / size);
    vec2 jw = max(vec2(${pick("jw")}), 0.7 * px);
    float joint = max((1.0 - smoothstep(jw.x * 0.5, jw.x * 1.25, e.x)) * show.x, (1.0 - smoothstep(jw.y * 0.5, jw.y * 1.25, e.y)) * show.y);
    float detail = max(show.x, show.y), inner = min(show.x, show.y);
    vec3 tone = vec3(mix(${pick("lo")}, ${pick("hi")}, h));
    if (flag > 0.5) {
      // (A flag's cast, warm or cool; its mottle; its edges worn darker; and a crack across one in
      // six, from side to side of its row at a slant.)
      tone *= mix(vec3(1.05, 1.0, 0.93), vec3(0.95, 0.99, 1.05), stHash2(id + 17.0));
      tone *= 0.93 + 0.14 * stNoise(p * 4.0 + id * 5.3);
      tone *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 0.09, min(e.x, e.y)));
      if (stHash2(id + 3.0) > 0.83) {
        float len = (C.y + C.z) * stoneSize, w = (R.y + R.z) * rowSize, slope = (stHash2(id + 9.0) - 0.5) * 1.6;
        float u = C.y * stoneSize - len * (0.3 + 0.4 * stHash2(id + 11.0)), v = R.y * rowSize - w * 0.5;
        float cw = max(0.008, 0.6 * min(px.x, px.y));
        joint = max(joint, (1.0 - smoothstep(cw * 0.5, cw * 1.25, abs(u - v * slope) / sqrt(1.0 + slope * slope))) * inner * 0.8);
      }
    }
    tone = mix(vec3(1.0), tone, inner) * mix(1.0, ${pick("joint")}, joint);
    diffuseColor.rgb *= mix(vec3(sett > 0.5 ? 0.95 : 0.97), tone, detail);
    if (uSettWet > 0.0) {
      float puddle = sett > 0.5 ? smoothstep(0.52, 0.64, stNoise(vSettXZ * 0.3 + 31.0)) : 0.0;
      diffuseColor.rgb *= mix(1.0, 0.62 - 0.2 * puddle, uSettWet);
      stShine = uSettWet * mix(0.7, 1.6, puddle) * (1.0 - joint * (1.0 - puddle));
    }
  }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (stShine > 0.0) totalEmissiveRadiance += uSettSky * stShine * (0.06 + 0.94 * pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 4.0));`);
  };
  mat.customProgramCacheKey = () => prevKey() + (stones ? "|setts-v12" : "|setts-v12-bare");
  mat.needsUpdate = true;
}
