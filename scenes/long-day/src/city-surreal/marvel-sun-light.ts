// The light of the sun of `sun` (marvel-sun.ts) wherever it is, from the horizon to the driver's hands and the truck's bed.
//
// It is one term added to every material that it lights. It falls off with the square of the distance in units of the sun's own size, so the sun lights
// the camera's place alike at every scale, and the far plain goes dark first. The term knows the truck's box: light passes between its inside and the
// open only through the rear opening, which lays a fan of light on the ground and narrows it with the shutter. The ground also works out its own
// shadows: how much of the disc the driver's limbs and the truck hide from each point. The disc has a size, so a shadow's edge softens with distance.
//
// All places are in the stop's frame, whose x is the way the truck faces and whose origin is on the ground in the truck's middle.
import * as THREE from "three@0.187.0";

export const SUN_BARS = 11;   // the bars that throw shadows, which are the driver's body
// One set for the scene, since one truck at a time has a sun in it. It is out (uSunR.x is 0) except while the marvel plays.
export const SUN_LIT = {
  uSunIn: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() }, uSunR: { value: new THREE.Vector2() },   // from the world to the stop's frame; where it is; its colour; its light's reach and softening (squared)
  uSunBox: { value: new THREE.Vector4() }, uSunBoxB: { value: new THREE.Vector4() },   // the bed: its rear, its half width, its floor and the shutter's edge; its front, the opening's top, the cab's front, and the sun's radius for the shadows' edges
  uSunInside: { value: 0 }, uSunLeak: { value: 0 }, uSunBar: { value: Array.from({ length: SUN_BARS * 2 }, () => new THREE.Vector4()) },
};
const SUN_GLSL = /* glsl */`
uniform mat4 uSunIn; uniform vec3 uSun, uSunCol; uniform vec2 uSunR; uniform vec4 uSunBar[${SUN_BARS * 2}]; uniform vec4 uSunBox, uSunBoxB; uniform float uSunInside, uSunLeak;
// How much of the sun gets to p past the truck's box: all of it if both are inside or both outside, else what comes through the opening under the shutter.
float sunThrough(vec3 p) {
  // (As the shutter closes, the inside begins at the shutter and no longer takes in the door posts' sides.)
  float inP = step(uSunBox.x + 0.055 * uSunLeak, p.x) * step(p.x, uSunBoxB.x) * step(abs(p.z), uSunBox.y + 0.06) * step(uSunBox.z - 0.03, p.y) * step(p.y, uSunBoxB.y + 0.3);
  // (The upper part of the disc lights what is below the floor.)
  vec3 L = uSun + vec3(0.0, 0.3, 0.0); float dx = L.x - p.x, s = (uSunBox.x - p.x) / (abs(dx) < 1e-3 ? 1e-3 : dx); vec3 q = mix(p, L, s);
  // (The edges are soft in proportion to the gap that is left, so the fan narrows with the shutter to nothing.)
  float gap = uSunBox.w - uSunBox.z, g = min(1.0, gap / 0.7);
  float open = smoothstep(-0.10, 0.16, uSunBox.y - abs(q.z)) * smoothstep(-0.06 * g - 1e-3, 0.12 * g + 1e-3, uSunBox.w - q.y) * smoothstep(-0.16 * g - 1e-3, 0.34 * g + 1e-3, q.y - uSunBox.z) * smoothstep(0.01, 0.13, gap);
  return mix(s > 0.0 && s < 1.0 ? open : 0.0, 1.0, 1.0 - abs(inP - uSunInside));
}
vec3 sunAt(vec3 p, vec3 n, float wrap) {
  vec3 d = uSun - p; float r2 = dot(d, d);
  return uSunCol * (uSunR.x / (r2 + uSunR.y) * max(0.0, mix(dot(n, d) / sqrt(r2), 1.0, wrap)) * sunThrough(p));
}
// What leaks from the shut truck on to what is low and near it: a pool under the bed and behind the door.
vec3 sunPool(vec3 p) {
  vec2 h = vec2((uSunBoxB.x - uSunBox.x) * 0.5 - 0.3, 0.45), e = max(abs(vec2(p.x - (uSunBox.x + uSunBoxB.x) * 0.5, p.z)) - h, 0.0);
  return uSunCol * uSunLeak * 0.85 * exp(-1.1 * dot(e, e)) * smoothstep(1.3, 0.1, p.y);
}
vec3 sunHere(vec3 off) { return (uSunIn * vec4(cameraPosition - off * mat3(viewMatrix), 1.0)).xyz; }
`;
const SUN_SHADE = /* glsl */`
float sunBars(vec3 p) {
  vec3 u = uSun - p; float R = uSunBoxB.w, uu = dot(u, u), lit = 1.0;
  for (int i = 0; i < ${SUN_BARS}; i++) {
    // (The nearest points of the ray to the sun, at s, and of the bar, at m.)
    vec4 A = uSunBar[i * 2]; if (A.w <= 0.0) continue; vec3 v = uSunBar[i * 2 + 1].xyz - A.xyz, o = p - A.xyz;
    float vv = dot(v, v), uv = dot(u, v), uo = dot(u, o), vo = dot(v, o);
    float s = clamp((uv * vo - uo * vv) / max(uu * vv - uv * uv, 1e-6 * uu), 0.0, 1.0), m = clamp((vo + s * uv) / vv, 0.0, 1.0); s = clamp((m * uv - uo) / uu, 0.0, 1.0);
    float w = R * s + 0.012, x = clamp((A.w + w - length(o + s * u - m * v)) / (2.0 * min(A.w, w)), 0.0, 1.0);
    lit *= 1.0 - x * x * (3.0 - 2.0 * x) * min(1.0, A.w / w);
  }
  return lit;
}
float sunTruck(vec3 q) { vec3 e = abs(q - vec3((uSunBox.x + uSunBoxB.z) * 0.5, 1.6, 0.0)) - vec3((uSunBoxB.z - uSunBox.x) * 0.5, 1.6, 1.12); return length(max(e, 0.0)) + min(max(e.x, max(e.y, e.z)), 0.0); }
float sunShade(vec3 p) {
  vec3 u = uSun - p; float R = uSunBoxB.w, lit = sunBars(p);
  if (uSunInside < 1.0) {
    // (Along the ray the truck's distance over the penumbra has one lowest point: a golden section finds it.)
    float ux = abs(u.x) < 1e-3 ? 1e-3 : u.x, s0 = (uSunBox.x - 2.5 - p.x) / ux, s1 = (uSunBoxB.z + 2.5 - p.x) / ux, a = clamp(min(s0, s1), 0.0, 1.0), b = min(clamp(max(s0, s1), 0.0, 1.0), 4.5 / u.y);
    if (b > a) {
      float c = b - 0.618034 * (b - a), d = a + 0.618034 * (b - a), fc = sunTruck(p + c * u) / (R * c + 0.03), fd = sunTruck(p + d * u) / (R * d + 0.03);
      for (int i = 0; i < 9; i++) {
        if (fc < fd) { b = d; d = c; fd = fc; c = b - 0.618034 * (b - a); fc = sunTruck(p + c * u) / (R * c + 0.03); }
        else { a = c; c = d; fc = fd; d = a + 0.618034 * (b - a); fd = sunTruck(p + d * u) / (R * d + 0.03); }
      }
      lit *= mix(smoothstep(-1.0, 1.0, min(fc, fd)), 1.0, uSunInside);
    }
  }
  return lit;
}
`;
function sunAdd(mat: THREE.Material, name: string, code: string, term: string) {
  const before = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    before(sh, r); Object.assign(sh.uniforms, SUN_LIT);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + code).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\nif (uSunR.x > 0.0) { ${term} }`);
  };
  mat.customProgramCacheKey = () => key() + name; mat.needsUpdate = true;
}
// Lets the sun light a Lambert material. The truck's have to be given to it once, before they are first drawn.
export function sunLights(mat: THREE.Material) {
  sunAdd(mat, "|sun", SUN_GLSL, "vec3 sunP = sunHere(vViewPosition), sunN = mat3(uSunIn) * (normal * mat3(viewMatrix)); reflectedLight.directDiffuse += diffuseColor.rgb * (sunAt(sunP, sunN, 0.08) + sunPool(sunP));");
}
// The same for the ground, with the shadows on it. (The fan passes into the pool without the two adding up to more than either.)
export function sunLightsGround(mat: THREE.Material) {
  sunAdd(mat, "|sun-ground", SUN_GLSL + SUN_SHADE, `vec3 sunP = sunHere(vViewPosition); sunP.y = 0.0; vec3 sunK = sunAt(sunP, vec3(0.0, 1.0, 0.0), 0.55) * sunShade(sunP), sunQ = sunPool(sunP), sunF = sunK * uSunInside;
reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.67, 0.61, 0.47) * (sunK * (1.0 - uSunInside) + sqrt(sunQ * sunQ + sunF * sunF));`);
}
// What the glow is mostly seen against, as a finished colour (sRGB): the sky near the horizon.
export const SUN_BACK = { value: new THREE.Color() };
// A glow added to what is behind it. Round the disc (of radius `disc`), or, without one, the light round the truck's door, all of it from the height of
// the shutter's lower edge: bright lines along the top and down both sides as far as the shutter has come, and the gap under it, which brightens as it
// narrows and ends as the line along the bottom. `door` is the door's half width and the heights of the shutter's edge, the door's top and its sill.
// No line is drawn thinner than a pixel, so none breaks up as the truck goes away.
export function sunGlow(w: number, h: number, colour: THREE.Vector3, disc: number, door = new THREE.Vector4()) {
  const at = { value: 1 }, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { uDoor: { value: door }, uGlow: at, uCol: { value: colour }, uDiscR: { value: disc }, uBack: SUN_BACK }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec4 uDoor; uniform float uGlow, uDiscR; uniform vec3 uCol, uBack; varying vec2 vP;
void main() {
  float a, px = 0.5 * (fwidth(vP.x) + fwidth(vP.y));
  if (uDiscR <= 0.0) {
    float x = abs(vP.x), y = vP.y, beside = max(x - uDoor.x, 0.0), low = min(uDoor.y, uDoor.z), gap = uDoor.y - uDoor.w, thin = max(0.0325, 0.5 * px);
    float edge = min(length(vec2(x - uDoor.x, max(max(low - y, y - uDoor.z), 0.0))), length(vec2(beside, y - uDoor.z)));
    float foot = uDoor.w + 0.02 + thin, tall = max(0.5 * gap - 0.01, thin), slit = length(vec2(beside, max(abs(y - foot + thin - tall) - tall + thin, 0.0)));
    float down = smoothstep(-0.04, 0.3, uDoor.z - uDoor.y), shut = 1.0 - smoothstep(0.08, 0.5, gap);
    // (The sill stands in front of the soft part.)
    float sill = x > uDoor.x ? 1.0 : clamp((y - uDoor.w - 0.02) / px + 0.5, 0.0, 1.0);
    vec2 line = clamp(0.5 - (vec2(edge, slit) - thin) / px, 0.0, 1.0) * vec2(down, shut), soft = exp(-9.0 * vec2(edge, slit)) * vec2(down, shut);
    a = 1.1 * max(line.x, line.y) + 0.24 * max(soft.x, soft.y) * sill;
  }
  else { float d = max(length(vP) - uDiscR, 0.0) / uDiscR; a = 0.55 * exp(-d * 2.6) * smoothstep(2.4, 1.2, d); }
  // (The glow is as wide as it looks when it is added to the finished colours. The scene's target adds light instead, where a soft edge is lost, so it is given the difference.)
  vec3 e = sRGBTransferOETF(vec4(uCol * a * uGlow, 1.0)).rgb;
  gl_FragColor = vec4(linearToOutputTexel(vec4(0.5)).r > 0.6 ? e : sRGBTransferEOTF(vec4(uBack + e, 1.0)).rgb - sRGBTransferEOTF(vec4(uBack, 1.0)).rgb, 1.0);
}`,
  }));
  m.renderOrder = 5; return { mesh: m, at };
}
