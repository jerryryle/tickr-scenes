// The light that lamps cast on a roadside sign's face after dark: the billboards' (billboard.ts)
// and the green road signs' (guidesign.ts). A lit face has its lamps along it and lights from one
// edge, its top or its bottom: each lamp throws a scalloped pool that widens and fades away from
// that edge, and beyond the pools the face is dim.
//
// A segment gathers its signs' light into two meshes. Over an unlit picture (an ad, a sign's
// lettering, both drawn at full brightness day and night: signs.ts) lies a **shade**, multiplied
// into it, white by day, so the picture keeps its brightness only in the pools. Over a lit
// surface (a sign's green board) lies a **glow** of the surface's own colour lit by the pools,
// drawn only after dark, since the night leaves the board itself all but black. Both follow the
// lamps coming on (atmosphere.ts LAMPS_ON) and fade into the fog.
import * as THREE from "three@0.187.0";
import { LAMPS_ON } from "./nightlight.ts";

// A face's lamps: their places across it (its local z), and the height of the edge they light it
// from.
export interface LitFace { lamps: number[]; edge: number }
// A rectangle over the face: how far out in front of its plane (its local -x) it lies, its
// middle's height, its width and height, and for a glow the surface's colour (none: a shade).
export interface LitRect { x: number; y: number; w: number; h: number; color?: number }
const SL_DIM = 0.16, SL_CELL = 0.48;   // the face's brightness beyond the pools; the cells the light is sampled in

const slFog = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
  float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  float ff = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
#else
  float ff = 0.0;
#endif`;
function slMaterial(frag: string, extra: Partial<THREE.ShaderMaterial>) {
  return Object.assign(new THREE.ShaderMaterial({
    uniforms: { uNight: LAMPS_ON, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    vertexShader: `#include <fog_pars_vertex>
varying vec3 vCol;
void main() { vCol = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `#include <fog_pars_fragment>
uniform float uNight; varying vec3 vCol;
void main() {${slFog}
${frag}
}`,
    vertexColors: true, fog: true,
  }), extra);
}
// The shade's material and the glow's, made on first use (LAMPS_ON is not yet defined while the
// modules load). The shade's colour multiplies what is behind it; white, by day or in the fog,
// leaves it be. The glow is drawn only after dark, and fades to the fog's colour.
let slMats: [THREE.ShaderMaterial, THREE.ShaderMaterial] | null = null;
function slMaterials() {
  return slMats ??= [
    slMaterial("  gl_FragColor = vec4(mix(vec3(1.0), vCol, uNight * (1.0 - ff)), 1.0);",
      { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }),
    slMaterial(`  if (uNight < 0.5) discard;
#ifdef USE_FOG
  gl_FragColor = vec4(mix(vCol, fogColor, ff), 1.0);
#else
  gl_FragColor = vec4(vCol, 1.0);
#endif`, {}),
  ];
}

export class SignNight {
  private shade: number[][] = [[], []]; private glow: number[][] = [[], []];
  // A sign's light: its face, at (x, z) turned `yaw` (+x along the road, the face toward -x, its
  // heights over dy), and the rectangles over it.
  add(x: number, dy: number, z: number, yaw: number, face: LitFace, rects: LitRect[]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // How lit the face is at (z, y): a pool by each lamp, wider and fainter away from its edge.
    const lit = (pz: number, py: number) => {
      const d = Math.abs(py - face.edge), w = 1.0 + 0.55 * d;
      let k = SL_DIM;
      for (const zk of face.lamps) k += 0.95 * Math.exp(-d / 3) * Math.exp(-((pz - zk) / w) * ((pz - zk) / w));
      return Math.min(1, k);
    };
    for (const R of rects) {
      const [P, C] = R.color === undefined ? this.shade : this.glow;
      const col = new THREE.Color(R.color ?? 0xffffff), cols = Math.ceil(R.w / SL_CELL), rows = Math.ceil(R.h / SL_CELL);
      // (A glow is the surface's colour in the lamps' warm light; a shade only darkens.)
      const tint = R.color === undefined ? [1, 0.9, 0.72] : [col.r * 1.15, col.g * 1.08, col.b * 0.95];
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const za = -R.w / 2 + R.w * i / cols, zb = za + R.w / cols, ya = R.y - R.h / 2 + R.h * j / rows, yb = ya + R.h / rows;
        for (const [pz, py] of [[za, ya], [zb, ya], [zb, yb], [za, ya], [zb, yb], [za, yb]]) {
          const k = lit(pz, py);
          P.push(x - c * R.x + s * pz, dy + py, z + s * R.x + c * pz); C.push(k * tint[0], k * tint[1], k * tint[2]);
        }
      }
    }
  }
  // A speck of each, for the setup to compile them by (longday.ts).
  static samples(): THREE.Mesh[] {
    const n = new SignNight(), R = { x: 0, y: 0, w: 0.4, h: 0.4 };
    n.add(0, 0, 0, 0, { lamps: [0], edge: 0 }, [R, { ...R, color: 0xffffff }]);
    return n.build();
  }
  // The segment's shade and glow (those it has), its lists emptied.
  build(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [], [shadeMat, glowMat] = slMaterials();
    for (const [L, m, order] of [[this.shade, shadeMat, 1], [this.glow, glowMat, 0]] as const) {
      if (!L[0].length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(L[0], 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(L[1], 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, m); mesh.renderOrder = order; out.push(mesh);   // (the shade after the pictures it darkens)
    }
    this.shade = [[], []]; this.glow = [[], []];
    return out;
  }
}
