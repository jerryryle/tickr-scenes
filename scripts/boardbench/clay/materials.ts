// The versions of the clay look, all drawn on the same geometry from the same camera. Each version
// has one material for merged meshes and one with the same settings for instances, so it makes two
// programs, and shares the sky's and the pass's.
import * as THREE from "three";
import { LAMP_BODY, LAMP_DECL, LAMP_GLSL, LAMP_UNIFORMS, lampDefines, LAMPS_ON, M } from "./lamps.ts";

// Fog by distance from the camera, as Long Day has it (scenes/long-day/src/engine.ts).
THREE.ShaderChunk.fog_vertex = "#ifdef USE_FOG\n\tvFogDepth = length( mvPosition.xyz );\n#endif\n";

export const VERSIONS = ["plain", "baked", "baked-shadow"] as const;
export type VersionName = (typeof VERSIONS)[number];

export type Version = {
  name: VersionName; stat: THREE.Material; inst: THREE.Material; shadows: boolean; lamps: number;
  sun: THREE.Vector3 | null;                         // towards the light that casts the shadows
  setNight(on: boolean): void;
  pose(frame: number, focus: THREE.Vector3): void;   // a new pose: the boil's seed, and the shadows due again
  render(): void;                       // the frame, onto the canvas
  dispose(): void;
};

// The light: a warm key, a sky and ground fill, and a rim light from behind that only the baked shader draws. Each is a colour and a strength,
// and `from` is where the key stands.
const LIGHT = {
  day: { key: [0xffe2bc, 2.8], from: [-4, 2.6, 2.4], sky: [0xe9f0ff, 1.1], ground: 0xd8b894, rim: [0xfff0d4, 0.9], exposure: 1 },
  night: { key: [0xa8c4ff, 1.1], from: [3, 4, -1.5], sky: [0x3a4a78, 0.7], ground: 0x2a2230, rim: [0x9fb8ff, 1.6], exposure: 1.1 },
};
/** The lights, over whatever the camera looks at. `shadow` is half the width of what the key's shadow map covers. */
function lightRig(scene: THREE.Scene, reach: number, shadow: number) {
  const root = new THREE.Group(), key = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight(), rim = new THREE.DirectionalLight(), rig = { root, key, fill, rim, exposure: 1, set };
  Object.assign(key.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 0.1, far: reach * 24 });
  Object.assign(key.shadow, { bias: -0.0004, normalBias: 0.02, radius: 4 });
  root.add(key, key.target, fill); scene.add(root);
  function set(l: typeof LIGHT.day) {
    const [x, y, z] = l.from;
    key.color.set(l.key[0]); key.intensity = l.key[1]; key.position.set(x, y, z).multiplyScalar(reach);
    fill.color.set(l.sky[0]); fill.groundColor.set(l.ground); fill.intensity = l.sky[1];
    rim.color.set(l.rim[0]); rim.intensity = l.rim[1]; rim.position.set(-x * 0.6, y * 0.8, -Math.abs(z) - 2);
    rig.exposure = l.exposure;
  }
  return rig;
}
const SKY = {
  day: { top: 0x0a3fd0, low: 0x4f9cf0, fog: [26, 74] },
  night: { top: 0x050a38, low: 0x1c2470, fog: [20, 66] },
};
const LAMP = new THREE.Color(1.0, 0.56, 0.16);

export function makeVersion(name: VersionName, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, W: number, H: number, lamps = 0): Version {
  const baked = name !== "plain", shadows = name === "baked-shadow", mapSize = 1024;
  const glow = { value: new THREE.Color(0) }, relief = reliefTexture();
  const fog = new THREE.Fog(0, 20, 70); scene.fog = fog;

  const set = lightRig(scene, 5, 15);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;   // (drawn again on each new pose)
  set.key.castShadow = shadows; set.key.shadow.mapSize.set(mapSize, mapSize);

  let stat: any, inst: any;
  const u: Record<string, { value: any }> = {
    uTex: { value: relief }, uSeed: { value: 0 }, uGlow: glow, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uRim: { value: new THREE.Vector3() }, uRimCol: { value: new THREE.Color() },
    uSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uFog: { value: fog.color }, uFogAt: { value: new THREE.Vector2() },
    uShadow: { value: null }, uShadowMat: { value: set.key.shadow.matrix }, ...(lamps ? LAMP_UNIFORMS : {}),
  };
  if (baked) {
    const make = () => {
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexColors: true, uniforms: u, vertexShader: BAKED_VERTEX, fragmentShader: BAKED_FRAGMENT, defines: { RELIEF: "0.9", TINT: "0.35", BODY: "0.82", BLOOM: "0.45", SHINE: "0.05", ...(shadows ? { CLAY_SHADOW: "" } : {}), ...lampDefines(lamps) } });
      m.name = name; if (shadows) m.onBeforeRender = () => { u.uShadow.value = set.key.shadow.map?.depthTexture ?? null; };
      return m;
    };
    stat = make(); inst = make();
  } else {
    const make = () => {
      const m = new THREE.MeshLambertMaterial({ vertexColors: true });
      m.name = name; return glowing(m, glow, lamps);
    };
    stat = make(); inst = make();
  }

  // The sky: a ball round the camera, smeared like the clay.
  const skyU = { uTex: { value: relief }, uTop: { value: new THREE.Color() }, uLow: { value: fog.color } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12), new THREE.ShaderMaterial({ name: "sky", side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: skyU,
    vertexShader: "varying vec3 vD; void main(){ vD = position / 5.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D uTex; uniform vec3 uTop, uLow; varying vec3 vD;
void main(){ vec2 q = vec2(atan(vD.x, -vD.z), vD.y * 1.6); vec4 t = texture2D(uTex, q * vec2(0.9549297, 0.9));
  float h = smoothstep(0.02, 0.55, vD.y + (t.b - 0.5) * 0.10);
  gl_FragColor = vec4(mix(uLow, uTop, h) * (1.0 + (t.g - 0.5) * 0.35), 1.0); }` }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  // The finish: the frame's target put on the canvas through the tone curve.
  const target = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  const passScene = new THREE.Scene(), passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passMat = new THREE.ShaderMaterial({ name: "pass", depthTest: false, depthWrite: false, uniforms: { tex: { value: target.texture } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: (baked ? SOFT_FOCUS : "uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tex, vUv);") + "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
  const passMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), passMat); passScene.add(passMesh);

  const v: Version = {
    name, stat, inst, shadows, lamps, sun: shadows ? u.uSun.value : null,
    setNight(on) {
      const s = on ? SKY.night : SKY.day; set.set(on ? LIGHT.night : LIGHT.day);
      if (!on && !baked) { set.key.intensity *= 1.12; set.fill.intensity *= 1.25; }   // (what the baked shader's rim light adds)
      if (on) { set.fill.intensity *= 1.6; set.key.intensity *= 1.1; }
      if (on && lamps) { set.key.intensity *= 0.4; set.fill.intensity *= 0.6; set.rim.intensity *= 0.35; }   // (a darker night, so the lamps' pools show)
      fog.color.set(s.low); [fog.near, fog.far] = s.fog; u.uFogAt.value.set(1 / (s.fog[1] - s.fog[0]), -s.fog[0] / (s.fog[1] - s.fog[0]));
      skyU.uTop.value.set(s.top); glow.value.copy(LAMP).multiplyScalar(on ? (lamps ? 2.4 : 1.5) : 0); LAMPS_ON.value = on ? 1.45 : 0;
      renderer.toneMappingExposure = set.exposure;
      u.uSun.value.copy(set.key.position).normalize();
      u.uSunCol.value.copy(set.key.color).multiplyScalar(set.key.intensity / Math.PI);
      u.uRim.value.copy(set.rim.position).normalize();
      u.uRimCol.value.copy(set.rim.color).multiplyScalar(set.rim.intensity / Math.PI);
      u.uSky.value.copy(set.fill.color).multiplyScalar(set.fill.intensity / Math.PI);
      u.uGround.value.copy(set.fill.groundColor).multiplyScalar(set.fill.intensity / Math.PI);
    },
    pose(frame, focus) {
      u.uSeed.value = (frame % 97) * 2.39;
      // the lights stay over the view, moved by whole texels of the shadow map so its edges keep still
      const texel = 30 / mapSize, sun = u.uSun.value as THREE.Vector3, side = new THREE.Vector3(0, 1, 0).cross(sun).normalize(), up = sun.clone().cross(side), at = set.root.position.set(focus.x, 0, focus.z);
      for (const a of [side, up]) { const d = at.dot(a); at.addScaledVector(a, Math.round(d / texel) * texel - d); }
      set.root.updateMatrixWorld(true);
      if (shadows) renderer.shadowMap.needsUpdate = true;
    },
    render() {
      sky.position.copy(camera.position);
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(passScene, passCam);
    },
    dispose() {
      set.key.shadow.dispose(); scene.remove(set.root, sky);
      for (const d of [stat, inst, sky.geometry, sky.material as THREE.Material, passMat, passMesh.geometry, target, relief]) d?.dispose();
    },
  };
  v.setNight(false);
  return v;
}

// The baked versions' pass: a soft focus in five taps. The top and bottom of the frame go soft
// and its corners darken. There is no film grain, which flickers on LEDs.
const SOFT_FOCUS = /* glsl */`uniform sampler2D tex; varying vec2 vUv;
void main() {
  float r = clamp((abs(vUv.y - 0.45) - 0.16) * 4.0, 0.0, 1.0); vec2 p = vec2(r * 0.75) / vec2(384.0, 128.0), q = (vUv - 0.5) * vec2(3.0, 1.0);
  vec3 c = texture2D(tex, vUv).rgb * 0.36 + 0.16 * (texture2D(tex, vUv + p).rgb + texture2D(tex, vUv - p).rgb + texture2D(tex, vUv + vec2(p.x, -p.y)).rgb + texture2D(tex, vUv - vec2(p.x, -p.y)).rgb);
  gl_FragColor = vec4(c * (1.0 - 0.28 * smoothstep(0.35, 1.05, length(q))), 1.0);`;

// A three.js material that takes the lamps' light, which a vertex's alpha holds: above 0.9 the
// vertex glows itself (a window, a lamp's head), and below it is lit by that much.
// With LAMPS the lamp map lights things in its place, and only what glows itself reads the alpha.
const GLOW = "uGlow * (vColor.a > 0.9 ? vec3(1.0) : diffuseColor.rgb * vColor.a * 1.6)", GLOW_ONLY = "uGlow * step(0.9, vColor.a)";
function glowing(m: THREE.Material, glow: { value: THREE.Color }, lamps: number) {
  const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => {
    prev(s, r); s.uniforms.uGlow = glow;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uGlow;").replace("#include <emissivemap_fragment>", `totalEmissiveRadiance += ${lamps ? GLOW_ONLY : GLOW};${lamps ? `\n  if (uLampLightOn > 0.0) {\n${LAMP_BODY}\n  }` : ""}`);
    if (!lamps) return;
    Object.assign(s.uniforms, LAMP_UNIFORMS);   // (applyLampLight in Long Day's atmosphere.ts)
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLampWP;\nvarying vec3 vLampWN;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  { vec4 lw = vec4(transformed, 1.0);
    vec3 ln = objectNormal;
  #ifdef USE_INSTANCING
    lw = instanceMatrix * lw; ln = mat3(instanceMatrix) * ln;
  #endif
    vLampWP = (modelMatrix * lw).xyz * ${M}.0; vLampWN = normalize(mat3(modelMatrix) * ln); }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${LAMP_DECL}\n${LAMP_GLSL}`);
  };
  if (lamps) m.defines = { ...m.defines, ...lampDefines(lamps) };
  m.customProgramCacheKey = () => key() + "|glow" + lamps;
  return m;
}

// Baked clay. The model holds the lumps and the occlusion. This adds the marks of fingers from one
// texture, looked up along the three axes of the model, a light that soaks a little way in, and a
// dull shine. Everything is worked out in the model's own space, where the marks are, so the light
// is turned into that space once a vertex and the pixel needs no matrix. The clamps on the colour and
// the normal's length are for slivers: at their edges a multisampled pixel reads values from outside
// the triangle, and one such pixel showed as a white spot.
const BAKED_VERTEX = /* glsl */`
uniform vec3 uSun, uRim; uniform float uSeed; uniform mat4 uShadowMat;
out vec3 vP; out vec3 vN; out vec3 vV; out vec4 vC; flat out vec3 vL; flat out vec3 vR;
#ifdef CLAY_SHADOW
out vec3 vS;
#endif
#ifdef CLAY_LAMPS
out vec3 vLampWP;
#if !defined(HEAD_FREE) || !defined(DOME_FREE)
out vec3 vLampWN;
#endif
#endif
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  // the boil: the surface moves a little at each new pose
  vec3 p = position + normal * (0.007 * sin(dot(position, vec3(9.1, 7.3, 8.7)) + uSeed));
  vec4 w = m * vec4(p, 1.0);
  mat3 r = mat3(m);
  vP = position; vN = normal; vC = color; vL = normalize(uSun * r); vR = normalize(uRim * r); vV = (cameraPosition - w.xyz) * r;
#ifdef CLAY_SHADOW
  vS = (uShadowMat * vec4(w.xyz + r * normal * 0.07, 1.0)).xyz - vec3(0.0, 0.0, 0.0008);
#endif
#ifdef CLAY_LAMPS
  vLampWP = w.xyz * ${M}.0;
#if !defined(HEAD_FREE) || !defined(DOME_FREE)
  vLampWN = normalize(r * normal);
#endif
#endif
  gl_Position = projectionMatrix * (viewMatrix * w);
}`;
const BAKED_FRAGMENT = /* glsl */`
uniform sampler2D uTex; uniform vec3 uSunCol, uRimCol, uSky, uGround, uGlow, uFog; uniform vec2 uFogAt;
in vec3 vP; in vec3 vN; in vec3 vV; in vec4 vC; flat in vec3 vL; flat in vec3 vR;
#ifdef CLAY_SHADOW
uniform highp sampler2DShadow uShadow; in vec3 vS;
#endif
#ifdef CLAY_LAMPS
${LAMP_DECL}
${LAMP_GLSL}
#endif
out vec4 frag;
void main() {
  vec3 m = vN / max(length(vN), 0.01), n, w = m * m,
    q = vP * 0.55;
  vec3 a = texture(uTex, q.zy).xyz - 0.5, b = texture(uTex, q.xz).xyz - 0.5, c = texture(uTex, q.xy).xyz - 0.5;
  n = normalize(m - RELIEF * (vec3(0.0, a.yx) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.xy, 0.0) * w.z));
  vec3 base = clamp(vC.rgb, 0.0, 1.0) * (1.0 + TINT * (a.z * w.x + b.z * w.y + c.z * w.z));
  float d = length(vV), sun = 1.0;
#ifdef CLAY_SHADOW
  // four taps, each filtered over four texels by the chip
  const vec3 e = vec3(0.0013, -0.0013, 0.0);
  sun = 0.25 * (texture(uShadow, vS + e.xxz) + texture(uShadow, vS + e.xyz) + texture(uShadow, vS + e.yxz) + texture(uShadow, vS + e.yyz));
#endif
  vec3 v = vV / d, soak = 0.05 + 0.3 * base;
  vec3 key = clamp((dot(n, vL) + soak) / (1.0 + soak), 0.0, 1.0) * uSunCol * sun, rim = max(dot(n, vR), 0.0) * uRimCol;
  vec3 o = base * (key + rim + mix(uGround, uSky, n.y * 0.5 + 0.5)) * BODY;
  // shade in clay is a deeper colour, its edges glow faintly with it, and light that skims it leaves a pale bloom
  float l = dot(o, vec3(0.2126, 0.7152, 0.0722)), f = 1.0 - max(dot(m, v), 0.0), s = max(dot(n, normalize(v + vL)), 0.0);
  o = max(mix(vec3(l), o, 1.3 - 0.3 * min(l * 1.8, 1.0)), 0.0) + base * base * (f * f * (0.04 + 0.1 * l));
  s *= s; s *= s; s *= s;
  o += (key + rim) * (0.035 + f * f * BLOOM) + key * (s * SHINE);
#ifdef CLAY_LAMPS
  o += uGlow * step(0.9, vC.a);
  if (uLampLightOn > 0.0) {
    vec3 totalEmissiveRadiance = vec3(0.0), diffuseColor = base;   // (LAMP_BODY's names, which are three.js's)
${LAMP_BODY}
    o += totalEmissiveRadiance;
  }
#else
  o += uGlow * (vC.a > 0.9 ? vec3(1.0) : base * (vC.a * 1.6));
#endif
  frag = vec4(mix(o, uFog, smoothstep(0.0, 1.0, d * uFogAt.x + uFogAt.y)), 1.0);
}`;

// The marks of fingers, one tile that repeats: broad thumb presses that meet in soft ridges, over
// slow lumps. Nothing in it is finer than a few LEDs in a close-up. Red and green hold the slope and
// blue the height, all about 0.5. Its mipmaps average the slopes, so the marks fade out with
// distance and never shimmer.
export function reliefTexture(N = 128) {
  const h = new Float32Array(N * N); let seed = 4711;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), T = Math.PI * 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * T, v = (y / N) * T;
    h[y * N + x] = 0.22 * Math.sin(2 * u + 1.3 * Math.sin(v)) * Math.sin(3 * v + Math.sin(2 * u)) + 0.12 * Math.sin(5 * v + 1.5 * Math.sin(3 * u + 1)) * Math.sin(3 * u - v);
  }
  for (let k = 0; k < 26; k++) {
    const cx = Math.floor(r() * N), cy = Math.floor(r() * N), a = r() * T, rad = (0.09 + r() * 0.09) * N, deep = 0.5 + r() * 0.6, ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(rad * 2.2);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const p = (i * ca + j * sa) / (rad * 1.35), q = (j * ca - i * sa) / rad, d = p * p + q * q, o = ((cy + j) & (N - 1)) * N + ((cx + i) & (N - 1));
      h[o] += deep * (0.42 * Math.exp(-((d - 1.35) ** 2) * 2.2) - Math.exp(-d * d * 1.1));   // a cup with a soft rim
    }
  }
  const px = new Uint8Array(N * N * 4), at = (x: number, y: number) => h[(y & (N - 1)) * N + (x & (N - 1))];
  let mean = 0; for (const v of h) mean += v / h.length;
  const b = (v: number) => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px.set([b((at(x + 1, y) - at(x - 1, y)) * 2.2), b((at(x, y + 1) - at(x, y - 1)) * 2.2), b((at(x, y) - mean) * 0.5), 255], (y * N + x) * 4);
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
