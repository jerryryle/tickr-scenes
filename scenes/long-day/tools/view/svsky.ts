// The noon sky that the surreal town's impossible things are filled with (tools/view.ts): a door, a window or a
// cut-out shape drawn with it shows blue sky and small clouds, by day and by night alike. The sky is looked up by the
// direction from the eye, so every opening shows a part of one same sky and it has no surface of its own.
import * as THREE from "three@0.187.0";

let SVSK_MAT: THREE.ShaderMaterial | null = null;
// The one material that all of them share (a draw call for each mesh, one program).
export function svskMaterial(): THREE.ShaderMaterial {
  return SVSK_MAT ??= new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vRay; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vRay;
      float svh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float svn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(svh(i), svh(i + vec2(1, 0)), f.x), mix(svh(i + vec2(0, 1)), svh(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vRay); vec2 q = vec2(atan(d.z, d.x) * 9.0, d.y * 16.0);
        float n = svn(q) * 0.6 + svn(q * 2.1 + 7.0) * 0.3 + svn(q * 4.3 + 3.0) * 0.1, c = smoothstep(0.52, 0.66, n);
        vec3 sky = mix(vec3(0.62, 0.80, 0.93), vec3(0.27, 0.53, 0.82), clamp(d.y * 2.0 + 0.35, 0.0, 1.0));
        gl_FragColor = vec4(mix(sky, mix(vec3(0.80, 0.84, 0.88), vec3(1.0), smoothstep(0.55, 0.8, n)), c), 1.0);
      }`,
  });
}
