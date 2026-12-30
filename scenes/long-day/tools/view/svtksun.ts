// The sun on the plain, a stop of the surreal town's continuous drive (svstops.ts) and a subject of the viewer (tools/view.ts). The driver takes
// the low sun off the sky between two hands, puts it in the truck and drives off with it, and the world is lit from the sun wherever it is.
//   make view VIDEO=1 VIEW='svtksun cam=film secs=17'
// The sun is a flat disc scaled about the camera's eye, so its picture is the same at 1000 m and in the hands.
// Its light is one term added to every lit material (svtsLit): it falls off with the square of the distance
// in units of the sun's own size, so the sun lights the eye alike at every scale while the far plain goes dark
// first. The same term knows the truck's box: light gets from inside to outside only through the rear
// opening, which makes the fan of light on the ground and closes it with the shutter. The ground's shader works
// out its own shadows (svShade): how much of the sun's disc the driver's limbs, the things on the ground and the
// truck's box hide from each point. The sun has a size, so a shadow's edge is soft and softens with distance.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { restPose } from "../../src/character.ts";
import { truckLayout } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVTK_UP, svtkBody, svtkEase, svtkFeet, svtkLerp, svtkPlace, svtkStop, svtkStroll, svtkV, svtkWalked, svtkWay } from "./svtk.ts";
import type { SvtkV3 } from "./svtk.ts";

const SVTS_R = 0.32;     // the sun's radius in the hands (m)
const SVTS_K = 180;      // how many times larger, and farther from the eye, it is on the horizon
const SVTS_D = 5.5;      // how far from the eye it is in the hands (m)

// The bars that throw shadows: the driver's body, and the things on the ground. The last bar is spare. It stays, since with one fewer the shader's
// rounding changes and moves some 100 pixels of the approved picture.
const SVTS_LIMBS = 11, SVTS_BARS = SVTS_LIMBS + 4;

// ---- the light -----------------------------------------------------------------------------------
const svtsUniforms = () => ({
  uSun: { value: svtkV() }, uSunCol: { value: new THREE.Vector3() }, uSunR: { value: new THREE.Vector2() },   // where it is; its colour; its light's reach and softening, squared
  uBox: { value: new THREE.Vector4() }, uBoxB: { value: new THREE.Vector4() }, uIn: { value: 0 }, uLeak: { value: 0 },   // the bed: rear x, half width, floor, the shutter's edge; front x, top of the opening, the cab's front x, the sun's radius for the shadows' edges
  uAmb: { value: new THREE.Vector3() }, uDay: { value: new THREE.Vector2(1, 1) }, uStars: { value: 0 }, uEye: { value: svtkV() }, uBar: { value: Array.from({ length: SVTS_BARS * 2 }, () => new THREE.Vector4()) },   // the ground's light from the sky; how much day is left in the sky, and its spread
});
type SvtsUniforms = ReturnType<typeof svtsUniforms>;
const SVTS_GLSL = /* glsl */`
uniform vec3 uSun, uSunCol, uAmb, uEye; uniform vec2 uSunR, uDay; uniform vec4 uBar[${SVTS_BARS * 2}]; uniform vec4 uBox, uBoxB; uniform float uIn, uLeak, uStars;
// How much of the sun gets to p past the truck's box: all of it if both are inside or both outside, else
// what comes through the rear opening under the shutter.
float svThrough(vec3 p) {
  float inP = step(uBox.x + 0.055 * uLeak, p.x) * step(p.x, uBoxB.x) * step(abs(p.z), uBox.y + 0.06) * step(uBox.z - 0.03, p.y) * step(p.y, uBoxB.y + 0.3);
  // (As the shutter closes, the inside begins at the shutter and no longer takes in the door posts' sides.)
  // (The upper part of the disc lights what is below the floor.)
  vec3 L = uSun + vec3(0.0, 0.3, 0.0); float dx = L.x - p.x, s = (uBox.x - p.x) / (abs(dx) < 1e-3 ? 1e-3 : dx); vec3 q = mix(p, L, s);
  // (Its edges are soft in proportion to the gap that is left, so it narrows with the shutter to nothing, and fades only as it gets thinner than a pixel.)
  float gap = uBox.w - uBox.z, g = min(1.0, gap / 0.7);
  float open = smoothstep(-0.10, 0.16, uBox.y - abs(q.z)) * smoothstep(-0.06 * g - 1e-3, 0.12 * g + 1e-3, uBox.w - q.y) * smoothstep(-0.16 * g - 1e-3, 0.34 * g + 1e-3, q.y - uBox.z) * smoothstep(0.01, 0.13, gap);
  float pass = s > 0.0 && s < 1.0 ? open : 0.0;
  return mix(pass, 1.0, 1.0 - abs(inP - uIn));
}
vec3 svSun(vec3 p, vec3 n, float wrap) {
  vec3 d = uSun - p; float r2 = dot(d, d);
  return uSunCol * (uSunR.x / (r2 + uSunR.y) * max(0.0, mix(dot(n, d) / sqrt(r2), 1.0, wrap)) * svThrough(p));
}
// What leaks from the shut truck on to what is low and near it: a pool under the bed and behind the door.
vec3 svUnder(vec3 p) {
  vec2 h = vec2((uBoxB.x - uBox.x) * 0.5 - 0.3, 0.45), e = max(abs(vec2(p.x - (uBox.x + uBoxB.x) * 0.5, p.z)) - h, 0.0);
  return uSunCol * uLeak * 0.85 * exp(-1.1 * dot(e, e)) * smoothstep(1.3, 0.1, p.y);
}
`;
// How much of the sun's light reaches the ground at p past the bars and the truck's box.
const SVTS_SHADE = /* glsl */`
float svBars(vec3 p) {
  vec3 u = uSun - p; float R = uBoxB.w, uu = dot(u, u), lit = 1.0;
  for (int i = 0; i < ${SVTS_BARS}; i++) {
    // (The nearest points of the ray to the sun, at s, and of the bar, at m.)
    vec4 A = uBar[i * 2]; if (A.w <= 0.0) continue; vec3 v = uBar[i * 2 + 1].xyz - A.xyz, o = p - A.xyz;
    float vv = dot(v, v), uv = dot(u, v), uo = dot(u, o), vo = dot(v, o);
    float s = clamp((uv * vo - uo * vv) / max(uu * vv - uv * uv, 1e-6 * uu), 0.0, 1.0), m = clamp((vo + s * uv) / vv, 0.0, 1.0); s = clamp((m * uv - uo) / uu, 0.0, 1.0);
    float w = R * s + 0.012, x = clamp((A.w + w - length(o + s * u - m * v)) / (2.0 * min(A.w, w)), 0.0, 1.0);
    lit *= 1.0 - x * x * (3.0 - 2.0 * x) * min(1.0, A.w / w);
  }
  return lit;
}
float svBox(vec3 q) { vec3 e = abs(q - vec3((uBox.x + uBoxB.z) * 0.5, 1.6, 0.0)) - vec3((uBoxB.z - uBox.x) * 0.5, 1.6, 1.12); return length(max(e, 0.0)) + min(max(e.x, max(e.y, e.z)), 0.0); }
float svShade(vec3 p) {
  vec3 u = uSun - p; float R = uBoxB.w, lit = svBars(p);
  if (uIn < 1.0) {
    // (Along the ray the box's distance over the penumbra has one lowest point: a golden section finds it.)
    float ux = abs(u.x) < 1e-3 ? 1e-3 : u.x, s0 = (uBox.x - 2.5 - p.x) / ux, s1 = (uBoxB.z + 2.5 - p.x) / ux, a = clamp(min(s0, s1), 0.0, 1.0), b = min(clamp(max(s0, s1), 0.0, 1.0), 4.5 / u.y);
    if (b > a) {
      float c = b - 0.618034 * (b - a), d = a + 0.618034 * (b - a), fc = svBox(p + c * u) / (R * c + 0.03), fd = svBox(p + d * u) / (R * d + 0.03);
      for (int i = 0; i < 9; i++) {
        if (fc < fd) { b = d; d = c; fd = fc; c = b - 0.618034 * (b - a); fc = svBox(p + c * u) / (R * c + 0.03); }
        else { a = c; c = d; fc = fd; d = a + 0.618034 * (b - a); fd = svBox(p + d * u) / (R * d + 0.03); }
      }
      lit *= mix(smoothstep(-1.0, 1.0, min(fc, fd)), 1.0, uIn);
    }
  }
  return lit;
}
`;
// The sun's light on a lit material, besides whatever the material does already.
function svtsLit(mat: THREE.Material, U: SvtsUniforms) {
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + SVTS_GLSL).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
{ vec3 svP = cameraPosition + (-vViewPosition) * mat3(viewMatrix), svN = normal * mat3(viewMatrix);
  reflectedLight.directDiffuse += diffuseColor.rgb * (svSun(svP, svN, 0.08) + svUnder(svP)); }`);
  };
  mat.customProgramCacheKey = () => key() + "|svts";
}
const SVTS_SKY = /* glsl */`
// The sky at height h over the horizon and z across it: the evening, drawn in to where the sun stood as it
// goes, over a deep blue.
vec3 svSky(float h, float z) {
  vec3 day = mix(mix(vec3(0.86, 0.50, 0.24), vec3(0.72, 0.56, 0.38), smoothstep(0.0, 0.10, h)), vec3(0.20, 0.33, 0.40), smoothstep(0.06, 0.42, h));
  vec3 night = mix(vec3(0.030, 0.052, 0.13), vec3(0.008, 0.014, 0.045), smoothstep(0.0, 0.35, h));
  float r = length(vec2(z * 0.55, h * 1.6)), left = uDay.x * smoothstep(uDay.y, uDay.y * 0.25 - 0.05, r);
  return mix(night, day, left);
}
`;
const SVTS_OUT = "\n#include <colorspace_fragment>\n";
// The bare ground and the shadows on it.
function svtsGround(U: SvtsUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false,
    vertexShader: "varying vec3 vQ; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vQ = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `${SVTS_GLSL}${SVTS_SKY}${SVTS_SHADE}varying vec3 vQ;
void main() {
  vec3 p = vQ, d = p - uEye; float r = length(d.xz);
  vec3 sand = vec3(0.60, 0.48, 0.27), lit = svSun(p, vec3(0.0, 1.0, 0.0), 0.55) * svShade(p), pool = svUnder(p), fan = lit * uIn;
  // (The fan passes into the pool without the two adding up to more than either.)
  vec3 c = sand * (uAmb + lit * (1.0 - uIn)) + sand * sqrt(pool * pool + fan * fan);
  gl_FragColor = vec4(mix(c, svSky(0.0, d.z / max(d.x, 1.0)), (1.0 - exp(-r / 420.0)) * 0.85), 1.0);
  ${SVTS_OUT}
}`,
  });
}
// The sky over the plain, and its stars.
function svtsDome(U: SvtsUniforms, eye: SvtkV3) {
  const pos: number[] = [], star: number[] = [], X = 1400, quad = (z: number, y: number, w: number, h: number, s: number) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(X, y + b * h, z + a * w); star.push(s); } };
  quad(0, 700, 2600, 720, 0);
  const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 46; i++) quad((rnd(i) - 0.5) * 2300, 70 + 560 * rnd(i + 100) ** 1.2, 3.4, 3.4, 0.25 + 0.75 * rnd(i + 200) ** 2);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aStar", new THREE.Float32BufferAttribute(star, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "attribute float aStar; varying float vStar; varying vec3 vW; void main() { vStar = aStar; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `${SVTS_GLSL}${SVTS_SKY}varying float vStar; varying vec3 vW;
void main() { vec3 d = (vW - uEye) / (vW.x - uEye.x); gl_FragColor = vec4(svSky(max(d.y, 0.0), d.z) + vec3(0.75, 0.82, 1.0) * vStar * uStars, 1.0); ${SVTS_OUT} }`,
  }));
  m.renderOrder = -3; m.frustumCulled = false; return m;
}
// A glow added to what is behind it. Round the disc, or, where uDoor.x is set, the light round the truck's door, all
// of it from the height of the shutter's lower edge: bright lines along the top and down both sides as far as
// the shutter has come, and the gap under it, which brightens as it narrows and ends as the line along the bottom.
// uDoor is the door's half width and the heights of the shutter's edge, the door's top and its sill in the plane.
// No line is drawn thinner than a pixel, so none breaks up as the truck goes away.
function svtsGlow(size: [number, number], colour: THREE.Vector3, door = new THREE.Vector4()) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.ShaderMaterial({
    uniforms: { uDoor: { value: door }, uGlow: { value: 1 }, uCol: { value: colour } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec4 uDoor; uniform float uGlow; uniform vec3 uCol; varying vec2 vP;
void main() {
  float a, px = 0.5 * (fwidth(vP.x) + fwidth(vP.y));
  if (uDoor.x > 0.0) {
    float x = abs(vP.x), y = vP.y, beside = max(x - uDoor.x, 0.0), low = min(uDoor.y, uDoor.z), gap = uDoor.y - uDoor.w, thin = max(0.0325, 0.5 * px);
    float edge = min(length(vec2(x - uDoor.x, max(max(low - y, y - uDoor.z), 0.0))), length(vec2(beside, y - uDoor.z)));
    float foot = uDoor.w + 0.02 + thin, tall = max(0.5 * gap - 0.01, thin), slit = length(vec2(beside, max(abs(y - foot + thin - tall) - tall + thin, 0.0)));
    float down = smoothstep(-0.04, 0.3, uDoor.z - uDoor.y), shut = 1.0 - smoothstep(0.08, 0.5, gap);
    // (The sill stands in front of the soft part.)
    float sill = x > uDoor.x ? 1.0 : clamp((y - uDoor.w - 0.02) / px + 0.5, 0.0, 1.0);
    vec2 line = clamp(0.5 - (vec2(edge, slit) - thin) / px, 0.0, 1.0) * vec2(down, shut), soft = exp(-9.0 * vec2(edge, slit)) * vec2(down, shut);
    a = 1.1 * max(line.x, line.y) + 0.24 * max(soft.x, soft.y) * sill;
  }
  else { float d = max(length(vP) - ${SVTS_R.toFixed(3)}, 0.0) / ${SVTS_R.toFixed(3)}; a = 0.55 * exp(-d * 2.6) * smoothstep(2.4, 1.2, d); }
  gl_FragColor = vec4(uCol * a * uGlow, 1.0); ${SVTS_OUT}
}`,
  }));
  m.renderOrder = 5; return m;
}

// ---- the stop ------------------------------------------------------------------------------------
// Seconds: the driver stands, reaches and closes the hands on it at `take`; the pull starts as they close, at
// `grip`, and has it down at the chest by `down`; carried from `walk` to `tail`; on the bed by `set`, slid in by
// `slid`; the shutter from `pull` to `shut`; the driver leaves at `off` and the truck at `go`.
// The day has no times of its own: the sky and the light follow where the sun is in the pull.
export const SVTS_T = { stand: 1.9, reach: 2.3, take: 3.0, grip: 2.95, down: 4.05, walk: 4.15, tail: 6.05, set: 6.95, slid: 7.75, over: 8.05, pull: 9.15, shut: 10.95, off: 11.5, go: 13.45 };
export const svtkSun: Subject = {
  about: "prototype: the driver takes the low sun off the sky, puts it in the truck and drives off with it (cam=film)",
  make(ctx: ViewCtx, p): Built {
    const S = svtkStop(ctx, 11.05), L = truckLayout("box16"), TX = -1.0, REAR = L.bedRear + TX, U = svtsUniforms(), T = SVTS_T;
    const eye = svtkV(num(p, "ex", -9.5), num(p, "ey", 1.45), num(p, "ez", 2.35)); U.uEye.value.copy(eye);
    // (The disc's foot is on the horizon.)
    const hold = svtkV(eye.x + SVTS_D, eye.y + SVTS_R + 0.01, 2.5);
    // The sun: a flat disc, always square to the camera, and its glow.
    const sun = new THREE.Group(), disc = new THREE.Mesh(new THREE.CircleGeometry(SVTS_R, 40), new THREE.MeshBasicMaterial({ color: 0xfff3c8 })), glow = svtsGlow([SVTS_R * 7, SVTS_R * 7], new THREE.Vector3(1, 0.5, 0.16));
    glow.position.z = -0.01; sun.add(disc, glow); S.added.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600, 24, 24), svtsGround(U)); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -2; ground.frustumCulled = false; S.added.add(ground, svtsDome(U, eye));
    const things = new THREE.Group(); S.root.add(things);
    const bar = (i: number, a: SvtkV3, b: SvtkV3, w: number) => { U.uBar.value[i * 2].set(a.x, a.y, a.z, w); U.uBar.value[i * 2 + 1].set(b.x, b.y, b.z, 0); };
    // Two things on the plain: a telegraph pole and a milestone.
    const pb = new Batch(); pb.cyl(3.5, 3, 6.1, 0.1, 6, 0x5a4636, 8); pb.box(3.5, 5.5, 6.1, 0.1, 0.12, 1.7, 0x5a4636); for (const z of [-0.7, -0.35, 0.35, 0.7]) pb.box(3.5, 5.64, 6.1 + z, 0.07, 0.16, 0.07, 0xb9c4c0);
    const sb = new Batch(); sb.box(-2.2, 0.32, 4.9, 0.24, 0.64, 0.42, 0x9c968a); sb.box(-2.2, 0.68, 4.9, 0.2, 0.1, 0.34, 0x9c968a);
    things.add(pb.build(S.mat)!, sb.build(S.mat)!);
    bar(SVTS_LIMBS, svtkV(3.5, 0, 6.1), svtkV(3.5, 6, 6.1), 0.1); bar(SVTS_LIMBS + 1, svtkV(3.5, 5.5, 5.25), svtkV(3.5, 5.5, 6.95), 0.08); bar(SVTS_LIMBS + 2, svtkV(-2.2, 0, 4.9), svtkV(-2.2, 0.52, 4.9), 0.2);
    // The door's edge, lit from behind.
    const geom = { ...S.truck.doorGeom()! }, HW = 1.03, RH = geom.lv - 0.2, edges = new THREE.Vector4(HW, 0, RH / 2, -RH / 2), ring = svtsGlow([2 * HW + 1.3, RH + 1.3], new THREE.Vector3(1, 0.5, 0.13), edges); ring.rotation.y = -Math.PI / 2; S.added.add(ring);
    // (Drawn in a fixed order, the truck, this glow and then the truck's lamps and the driver, without a depth test: the posts' inner sides are seen
    // so nearly edge-on that the depth along them is wrong, and they would break up the lines whatever the gap.)
    Object.assign(ring.material, { transparent: false, depthTest: false }); ring.renderOrder = 1; S.driver.root.traverse((o) => { o.renderOrder = 2; });
    const lamps = new Set<unknown>(Object.values((S.truck as unknown as { lights: { mats: Record<string, THREE.Material> } }).lights.mats)); S.root.traverse((o) => { if (lamps.has((o as THREE.Mesh).material)) o.renderOrder = 2; });
    geom.x += TX;
    // The truck has a slit of 3 cm between its door posts and the shutter, where the lit bed shows in slivers thinner than a pixel. This fills it, 4 mm over the shutter's edges.
    const seal = new Batch(), x0 = geom.x - 0.03, x1 = geom.x + 0.02, lid = geom.floor + geom.open; for (const z of [-1, 1]) seal.span(x0, geom.floor, z > 0 ? HW - 0.004 : -HW - 0.05, x1, lid + 0.06, z > 0 ? HW + 0.05 : 0.004 - HW, 0xf4f4f0);
    seal.span(x0, lid - 0.004, -HW, x1, lid + 0.06, HW, 0xf4f4f0); seal.span(x0, geom.floor, -HW, x1, geom.floor + 0.018, HW, 0xf4f4f0); const sealed = seal.build(S.mat)!; S.root.add(sealed);
    // The driver's bars, from joint to joint.
    const rig = S.driver as unknown as Record<"torso" | "head" | "shL" | "shR" | "elL" | "elR" | "handL" | "handR" | "hipL" | "hipR" | "knL" | "knR", THREE.Object3D>;
    const limbs = () => {
      const D = S.driver, J = (n: keyof typeof rig) => rig[n].getWorldPosition(svtkV()), w = (v: number) => (D.root.visible ? v : 0); D.root.updateMatrixWorld(true);
      const shL = J("shL"), shR = J("shR"), neck = shL.clone().add(shR).multiplyScalar(0.5), hips = J("hipL").add(J("hipR")).multiplyScalar(0.5), up = neck.clone().sub(hips).normalize(), head = J("head");
      bar(0, hips, neck.clone().addScaledVector(up, -0.1), w(0.17)); bar(1, shL, shR, w(0.09)); bar(2, head.clone().addScaledVector(up, 0.08), head.clone().addScaledVector(up, 0.2), w(0.12));
      (["L", "R"] as const).forEach((e, i) => {
        const el = J(`el${e}`), kn = J(`kn${e}`), foot = D.sole(e, svtkV()); foot.y += 0.05;
        bar(3 + i * 4, i ? shR : shL, el, w(0.055)); bar(4 + i * 4, el, J(`hand${e}`), w(0.05)); bar(5 + i * 4, J(`hip${e}`), kn, w(0.085)); bar(6 + i * 4, kn, foot, w(0.07));
      });
    };
    const lit = new Set<THREE.Material>(); S.root.traverse((o) => { const m = (o as THREE.Mesh).material; for (const q of Array.isArray(m) ? m : m ? [m] : []) if ((q as THREE.MeshLambertMaterial).isMeshLambertMaterial && !lit.has(q)) { lit.add(q); svtsLit(q, U); } });

    const flat = () => 0, STAND = svtkV(hold.x - 0.33, 0, hold.z + 0.47), SETS = svtkV(REAR - 0.62, 0, 0.98), TAIL = svtkV(REAR - 0.66, 0, 0.42), face = svtkV(0.74, 0, -0.67).normalize(), aside = svtkV(-0.38, 0, -0.92).normalize();
    const come = svtkWay([[-3.45, 0.4], [-3.85, 0.75], [-4.25, 1.45], [-4.45, 2.3], [STAND.x, STAND.z]], flat), back = svtkWay([[STAND.x, STAND.z], [-4.15, 2.3], [-3.7, 1.6], [SETS.x, SETS.z]], flat);
    const over = svtkWay([[SETS.x, SETS.z], [SETS.x - 0.15, 0.7], [TAIL.x, TAIL.z]], flat), away = svtkWay([[TAIL.x, TAIL.z], [TAIL.x - 0.25, -0.5], [TAIL.x, -1.5], [REAR + 0.6, -1.75], [3, -1.8]], flat);
    const DECK = svtkV(REAR + 0.42, L.floor + SVTS_R, 0.35), IN = svtkV(REAR + 0.75, L.floor + SVTS_R, 0);
    // The camera stands still till the sun is at the truck, then draws back and up to give the light on the ground room.
    const seen = (t: number) => { const k = svtkEase(t, T.tail - 0.4, T.over + 0.6); return svtkV(eye.x - 0.9 * k, eye.y + 0.9 * k, eye.z); };
    let last = 0;
    return {
      root: S.root, focus: hold.clone(), size: 5, ground: false, sky: 0x101830,
      frame(t) {
        const s = svtkEase(t, T.grip, T.down), D = S.driver, P = S.pose, shut = svtkEase(t, T.pull, T.shut);
        // The truck, off across the plain once the driver is in.
        const w = Math.max(0, t - T.go), gone = w < 1 ? 0.6 * w * w * w : 0.6 + 1.8 * (w - 1) + 1.8 * (w - 1) ** 2 / 2;
        sealed.position.x = gone; S.truck.follow(TX + gone, 0, 0, 0, gone - last); last = gone; S.truck.rearDoor = 1 - shut; S.truck.ramp = 0; S.begin(t);
        const turnTo = (a: SvtkV3, c: SvtkV3, k: number) => { const y0 = Math.atan2(-a.z, a.x); let d = Math.atan2(-c.z, c.x) - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); return svtkV(Math.cos(y0 + d * k), 0, -Math.sin(y0 + d * k)); };
        const stoodAt = (q: SvtkV3, F: SvtkV3, bend: number, drop: number, head: number, foot = (_e: "L" | "R", l: number) => q.clone().addScaledVector(svtkV(-F.z, 0, F.x), l)) => { Object.assign(P, restPose()); P.bend = bend; P.drop = 0.03 + drop; P.headP = head; svtkPlace(D.root, q, F, SVTK_UP); D.root.visible = true; D.apply(P); for (const [e, l] of [["L", -0.12], ["R", 0.12]] as const) D.step(e, foot(e, l), P); D.apply(P); };
        // The turn from the sun to the truck: it begins in the pull and ends in the first step of the walk, and
        // the feet step round under it, right, left, right, left.
        const turned = svtkEase(t, T.grip + 0.1, T.walk + 0.4), steps = { L: [3.45, 3.92], R: [3.22, 3.7] };
        const round = (e: "L" | "R", l: number) => {
          const [a, b] = steps[e], u = svtkEase(t, a, a + 0.24), v = svtkEase(t, b, b + 0.22), F = turnTo(face, back.dir(0), 0.5 * (u + v));
          return STAND.clone().addScaledVector(svtkV(-F.z, 0, F.x), l).add(svtkV(0, 0.07 * (Math.sin(Math.PI * u) + Math.sin(Math.PI * v)), 0));
        };
        if (t < T.stand) svtkStroll(S, come, svtkWalked(t, come.len, T.stand, 0, 0.5), svtkEase(t, T.stand - 0.45, T.stand));
        else if (t < T.walk) stoodAt(STAND, turnTo(come.dir(come.len), turnTo(face, aside, turned), svtkEase(t, T.stand, T.stand + 0.4)), 0.04 * (1 - s) - 0.08 * svtkEase(t, T.reach, T.take) * (1 - s), 0, 0.1 * svtkEase(t, T.stand, T.reach) * (1 - s) - 0.1 * s, t < T.grip ? undefined : round);
        else if (t < T.tail) {
          const a = svtkWalked(t - T.walk, back.len, T.tail - T.walk, 0.4, 0.5), still = 1 - svtkEase(t, T.walk, T.walk + 0.35) * (1 - svtkEase(t, T.tail - 0.45, T.tail));
          svtkBody(P, a, still); P.headP = -0.1; svtkPlace(D.root, back.at(a), turnTo(face, aside, turned), SVTK_UP); D.root.visible = true; D.apply(P); svtkFeet(D, P, a, SVTK_UP, back.at, still); D.apply(P);
        } else if (t < T.over) { const lean = svtkEase(t, T.tail + 0.1, T.set) * (1 - svtkEase(t, T.slid - 0.1, T.over)); stoodAt(SETS, turnTo(aside, svtkV(0.72, 0, -0.69), svtkEase(t, T.tail, T.set)), -0.4 * lean, 0.04 * lean, 0.15 * lean); }
        else if (t < T.over + 0.7) svtkStroll(S, over, svtkWalked(t - T.over, over.len, 0.7, 0.2, 0.25), Math.max(1 - svtkEase(t, T.over, T.over + 0.2), svtkEase(t, T.over + 0.45, T.over + 0.7)));
        else if (t < T.off) { const low = shut * (1 - svtkEase(t, T.shut, T.off - 0.1)), at = turnTo(over.dir(over.len), svtkV(0.95, 0, -0.3), svtkEase(t, T.over + 0.6, T.over + 1.0)); stoodAt(TAIL, turnTo(at, away.dir(0), svtkEase(t, T.shut + 0.1, T.off)), -0.25 * low, 0.14 * low, 0); }
        else { const a = svtkWalked(t - T.off, away.len, T.go - T.off - 0.2, 0.4, 0); svtkStroll(S, away, a, 1 - svtkEase(t, T.off, T.off + 0.35)); if (a > away.len - 0.6) D.root.visible = false; }
        S.shade(0, eye, SVTK_UP, 1, 0);

        // The sun. In the pull (s from 0 to 1) its picture goes from the horizon a little up and then down to the
        // chest, and it comes in along its line of sight: it is k times as far from the eye as that picture. `far`
        // is 1 on the horizon and 0 once it is within reach, at three quarters of the way.
        const carry = () => { D.root.updateMatrixWorld(true); return D.root.localToWorld(svtkV(0.47, 1.1 - P.drop, 0)); };
        const far = Math.max(0, 1 - s / 0.75) ** 1.5, k = SVTS_K ** far, q = svtkV(), at = svtkV();
        if (t < T.tail) q.copy(hold).multiplyScalar((1 - s) ** 2).addScaledVector(hold.clone().add(svtkV(-0.1, 0.8, -0.06)), 2 * s * (1 - s)).addScaledVector(carry(), s * s), at.copy(q).sub(eye).multiplyScalar(k).add(eye);
        else { const d = svtkEase(t, T.tail + 0.1, T.set); at.copy(carry()).lerp(DECK, d).lerp(IN, svtkEase(t, T.set, T.slid)); if (t < T.set) at.y += 0.12 * Math.sin(Math.PI * d); q.copy(at); }
        at.x += gone; sun.position.copy(at); sun.scale.setScalar(k); sun.lookAt(seen(t)); U.uEye.value.copy(seen(t));

        // Its light, and what is left of the day. (Its light is softened while it passes close along the truck's side.)
        const day = far, late = far, end = svtkEase(t, T.pull, T.shut), soft = num(p, "soft", 1.9), wide = soft * (1 + num(p, "wide", 1.6) * svtkEase(far, 0, 0.15) * (1 - svtkEase(far, 0.3, 0.8)));
        U.uSun.value.copy(at); U.uSunR.value.set(k * k * SVTS_D ** 2 * (SVTS_D ** 2 + wide * wide) / (SVTS_D ** 2 + soft * soft), (k * wide) ** 2); const e0 = num(p, "e0", 0.62); U.uSunCol.value.set(1, svtkLerp(0.62, 0.7, late), svtkLerp(0.3, 0.42, late)).multiplyScalar(e0);
        U.uBox.value.set(geom.x - 0.05 + gone, HW, geom.floor, geom.floor + Math.min((1 - shut) * geom.open, geom.lv)); U.uBoxB.value.set(REAR + 4.9 + gone, geom.floor + geom.lv, 5.1 + TX + gone, 0.55 * SVTS_R * k); U.uIn.value = svtkEase(at.x - gone, geom.x - 0.3, geom.x + 0.4) * (1 - svtkEase(Math.abs(at.z), 1.2, 1.8)); U.uLeak.value = svtkEase(shut, 0.6, 1);
        U.uDay.value.set(svtkEase(day, 0, 0.3), svtkLerp(0.04, 1.1, day)); U.uStars.value = svtkEase(shut, 0.3, 1);
        U.uAmb.value.set(0.05, 0.095, 0.31).multiplyScalar(1 - 0.3 * end).lerp(svtkV(0.5, 0.42, 0.38), late);
        for (const o of ctx.scene.children) { const l = o as THREE.DirectionalLight, h = o as unknown as THREE.HemisphereLight; if (l.isDirectionalLight) l.intensity = 0; if (h.isHemisphereLight) { h.color.set(0x6f8fd8).lerp(new THREE.Color(0xe9dcc4), late); h.groundColor.set(0x1c2238).lerp(new THREE.Color(0x8f7a58), late); h.intensity = svtkLerp(1.3 - 0.2 * end, 2.1, late); } }
        (glow.material as THREE.ShaderMaterial).uniforms.uGlow.value = svtkLerp(0.9, 0.42, late);
        ring.position.set(geom.x - 0.13 + gone, geom.floor + RH / 2, 0); ring.visible = shut > 0; edges.y = U.uBox.value.w - ring.position.y;

        // The hands under its two sides from the grasp to the bed, then the right on the door's strap.
        const holdOn = svtkEase(t, T.reach, T.take) * (1 - svtkEase(t, T.slid - 0.25, T.slid + 0.1));
        if (holdOn > 0) {
          const F = svtkV(1, 0, 0).applyQuaternion(D.root.quaternion), c = s, high = 4 * s * (1 - s), side = svtkV(0, 0, 1).lerp(svtkV(-F.z, 0, F.x), c).normalize(), open = 0.27 + 0.03 * c + 0.12 * (1 - svtkEase(t, T.take - 0.4, T.take));
          // (At the grasp the right is a little lower and nearer the middle, where the head does not hide it, and under the sun when it is highest, clear of the head.)
          for (const [e, l] of [["L", -1], ["R", 1]] as const) D.reach(e, q.clone().addScaledVector(side, l * (open - (l > 0 ? 0.08 * (1 - c) + 0.15 * high : 0))).add(svtkV(l > 0 ? 0.22 * c - 0.03 : -0.03, (l > 0 ? 0.03 * high : 0) + svtkLerp(l > 0 ? -0.27 : -0.2, -0.1, c), 0)), P, holdOn); D.apply(P);
        }
        const strap = svtkEase(t, T.pull - 0.4, T.pull) * (1 - svtkEase(t, T.shut, T.shut + 0.25));
        if (strap > 0) { D.reach("L", svtkV(geom.x - 0.06, Math.min(1.95, geom.floor + 0.08 + Math.min((1 - shut) * geom.open, geom.lv)), 0.02), P, strap); D.apply(P); }
        limbs();
      },
      camera(cam, shot, t) { if ("az" in shot.params || "top" in shot.params) return false; cam.fov = num(p, "fov", 34); cam.up.set(0, 1, 0); const e = seen(t); cam.position.copy(e); cam.lookAt(num(p, "ax", 0), num(p, "ay", 1.3) + 0.1 * (e.y - eye.y), num(p, "az0", 1.75)); return true; },
    };
  },
};
export const SUBJECTS_SVTKSUN: Record<string, Subject> = { svtksun: svtkSun };
