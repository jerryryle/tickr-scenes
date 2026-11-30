// A billboard beside the country drive (countryworld.ts, piece "billboards"): a bulletin board on
// two steel I-beam legs. Its face sits in a moulded frame on a dark backing, with a steel back
// frame of stringers and uprights behind it. The legs stand on concrete footings, cross-braced, one
// with a ladder up it from out of reach to a landing, the other with the meter and its conduit. A
// catwalk with a rail runs under the face, and the lights hang over the face on arms from its top
// or stand on the catwalk aimed up at it; their lenses glow after dark (the facade material's
// streetlight tag, facade.ts). Built once per kind of lighting in its own frame (+x along the road,
// +z across it, the origin on the ground under the face's middle, the face toward -x at x -0.05,
// where countryworld.ts lays the ad) and stamped into a segment's batch, as parkedCar (cars.ts)
// stamps a parked car. After dark its lamps light the ad (BillboardNight, below).
import * as THREE from "three@0.187.0";
import { BATCH, Batch } from "./geom.ts";
import { LAMPS_ON } from "./atmosphere.ts";
import type { BatchModel } from "./geom.ts";

const BB_STEEL = 0x5a5f66, BB_DARK = 0x2a2b2e, BB_TRIM = 0xd8d6ce, BB_GRATE = 0x44484e, BB_CONCRETE = 0x9c9a92, BB_LAMP = 0x3a3d42, BB_LENS = 0xfff4d0;
// The face's width and height and its middle's height (the ad's: country.ts pieceSigns); the
// lamps' places across it.
const BB_W = 14.6, BB_H = 5.0, BB_Y = 9.0, BB_LAMPS = [-5.4, -1.8, 1.8, 5.4];

function bbBoard(b: Batch, over: boolean) {
  const W = BB_W, H = BB_H, Y = BB_Y, y0 = Y - H / 2, y1 = Y + H / 2, legs = [-3.6, 3.6];
  // The backing and the moulding round the face; the owner's plate on the moulding below it.
  b.box(0.15, Y, 0, 0.3, H + 0.5, W + 0.5, BB_DARK);
  for (const e of [-1, 1]) {
    b.box(-0.04, Y + e * (H / 2 + 0.12), 0, 0.1, 0.24, W + 0.48, BB_TRIM);
    b.box(-0.04, Y, e * (W / 2 + 0.12), 0.1, H, 0.24, BB_TRIM);
  }
  b.box(-0.1, y0 - 0.12, 0, 0.02, 0.16, 1.6, 0x2e6b3a);
  // The back frame: stringers across, uprights between them.
  for (const y of [y0 + 0.4, Y, y1 - 0.4]) b.box(0.42, y, 0, 0.24, 0.22, W, BB_STEEL);
  for (let z = -W / 2 + 0.3; z <= W / 2; z += 2.4) b.box(0.36, (y0 - 1.2 + y1 + 0.1) / 2, z, 0.12, y1 + 0.1 - (y0 - 1.2), 0.12, BB_STEEL);   // (down to the catwalk)
  // The legs: I-beams (a web between two flanges) on footings, braced across between them.
  for (const z of legs) {
    b.box(0.9, 0.0, z, 1.0, 0.5, 1.0, BB_CONCRETE);
    const h = y1 + 0.5 + 1;
    for (const k of [-1, 1]) b.box(0.9 + k * 0.2, h / 2 - 1, z, 0.04, h, 0.4, BB_STEEL);
    b.box(0.9, h / 2 - 1, z, 0.4, h, 0.04, BB_STEEL);
  }
  const span = legs[1] - legs[0], rise = 4.4, len = Math.hypot(span, rise), tilt = Math.atan2(rise, span);
  for (const k of [-1, 1]) b.boxR(0.9, 3.6, 0, 0.08, 0.14, len, BB_STEEL, k * tilt, 0, 0);
  b.box(0.9, 5.8, 0, 0.14, 0.14, span, BB_STEEL);
  // The ladder up the near leg, from out of reach to a landing behind the board.
  const lz = legs[0];
  for (const k of [-1, 1]) b.box(0.55, (2.6 + y0 - 1.1) / 2, lz + k * 0.22, 0.05, y0 - 1.1 - 2.6, 0.05, BB_STEEL);
  for (let y = 2.8; y < y0 - 1.1; y += 0.32) b.box(0.55, y, lz, 0.04, 0.04, 0.44, BB_STEEL);
  b.box(0.65, y0 - 1.1, lz, 0.7, 0.08, 1.2, BB_GRATE);
  // The meter and its conduit up the far leg.
  const mz = legs[1];
  b.box(0.55, 2.4, mz, 0.22, 0.6, 0.42, 0x8d9296); b.box(0.53, 2.6, mz, 0.02, 0.12, 0.12, 0xe8e8e0);
  b.box(0.6, 4.6, mz + 0.16, 0.05, 4.0, 0.05, 0x7a7f86);
  // The catwalk under the face, its rail clear below the ad: its grating on brackets from the back
  // frame, the rail along its edge.
  const cy = y0 - 1.1, cw = W + 0.4;
  b.box(-0.6, cy, 0, 1.2, 0.08, cw, BB_GRATE);
  b.box(-1.18, cy + 0.06, 0, 0.04, 0.12, cw, BB_STEEL);   // its toe board
  for (let z = -cw / 2 + 0.2; z <= cw / 2; z += 2.4) {
    b.box(-0.4, cy - 0.08, z, 1.65, 0.08, 0.08, BB_STEEL);
    b.boxR(-0.2, cy - 0.55, z, 0.06, 1.2, 0.06, BB_STEEL, 0, 0, 0.75);
    b.box(-1.16, cy + 0.5, z, 0.05, 1.0, 0.05, BB_STEEL);
  }
  for (const y of [0.55, 1.0]) b.box(-1.16, cy + y, 0, 0.05, 0.05, cw, BB_STEEL);
  // The lights: four over the face on arms from its top, or four on the catwalk aimed up.
  for (const z of BB_LAMPS) {
    if (over) {
      b.boxR(-0.85, y1 + 0.55, z, 1.9, 0.08, 0.08, BB_STEEL, 0, 0, -0.28);   // the arm, up from the frame and out
      b.box(0.05, y1 + 0.3, z, 0.1, 0.5, 0.1, BB_STEEL);
      b.boxR(-1.75, y1 + 0.72, z, 0.6, 0.22, 0.6, BB_LAMP, 0, 0, 0.35);   // the head, tipped to the face
      b.aux.set(0, 0, -2); b.boxR(-1.73, y1 + 0.6, z, 0.5, 0.04, 0.5, BB_LENS, 0, 0, 0.35); b.aux.set(0, 0, -1);
    } else {
      b.boxR(-1.35, cy + 0.2, z, 0.5, 0.08, 0.08, BB_STEEL, 0, 0, -0.6);   // the arm, out over the rail
      // (The head, tipped to the face; its lens and the light spilling round it glow, seen from the road.)
      b.boxR(-1.62, cy + 0.4, z, 0.6, 0.22, 0.6, BB_LAMP, 0, 0, -0.55);
      b.aux.set(0, 0, -2); b.boxR(-1.54, cy + 0.53, z, 0.5, 0.04, 0.5, BB_LENS, 0, 0, -0.55); b.boxR(-1.66, cy + 0.42, z, 0.5, 0.1, 0.62, BB_LENS, 0, 0, -0.55); b.aux.set(0, 0, -1);
    }
  }
}

const bbModels: (BatchModel | null)[] = [null, null];
// The billboard at (x, z) (the ground under its face's middle) on the ground under b's dy, turned
// `yaw` (+x along the road, the face toward -x); `over`: its lights hang over the face, else they
// stand under it.
export function roadBillboard(b: Batch, x: number, z: number, yaw: number, over: boolean) {
  const k = over ? 1 : 0;
  if (!bbModels[k]) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; bbBoard(t, over); BATCH.dry = dry;
    bbModels[k] = t.take();
  }
  b.stamp(bbModels[k]!, x, 0, z, yaw, 0xffffff, true);   // (with its lenses' glow tags)
}

// After dark, the light of a segment's billboards in one mesh, a shade over each ad multiplied into
// it. The ad keeps its full brightness in a scalloped pool by each lamp, which widens and fades away
// from the lamps' edge, and is dim beyond the pools. The shade follows the lamps coming on
// (atmosphere.ts LAMPS_ON) and fades into the fog as the ad does. (The ads themselves are unlit, at
// full brightness day and night: signs.ts.)
const BB_DIM = 0.16, BB_SHADE_COLS = 30, BB_SHADE_ROWS = 12;
// The shade's material, made on first use (LAMPS_ON is not yet defined while the modules load). Its
// colour multiplies what is behind it; white, by day or in the fog, leaves it be.
let bbShadeMat: THREE.ShaderMaterial | null = null;
function bbShade() {
  return bbShadeMat ??= Object.assign(new THREE.ShaderMaterial({
    uniforms: { uNight: LAMPS_ON, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    vertexShader: `#include <fog_pars_vertex>
varying vec3 vCol;
void main() { vCol = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `#include <fog_pars_fragment>
uniform float uNight; varying vec3 vCol;
void main() {
#ifdef USE_FOG
  #ifdef FOG_EXP2
  float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  float ff = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
#else
  float ff = 0.0;
#endif
  gl_FragColor = vec4(mix(vec3(1.0), vCol, uNight * (1.0 - ff)), 1.0);
}`,
    vertexColors: true, fog: true, transparent: true, depthWrite: false,
  }), { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
}

export class BillboardNight {
  private pos: number[] = []; private col: number[] = [];
  // A board's shade, placed as roadBillboard places the board (and dy its batch's dy).
  add(x: number, dy: number, z: number, yaw: number, over: boolean) {
    const c = Math.cos(yaw), s = Math.sin(yaw), fx = -0.1;
    const y0 = BB_Y - BB_H / 2, y1 = BB_Y + BB_H / 2, edge = over ? y1 : y0;
    // How lit the face is at (z, y): a pool by each lamp, wider and fainter away from its edge.
    const lit = (pz: number, py: number) => {
      const d = Math.abs(py - edge), w = 1.0 + 0.55 * d;
      let k = BB_DIM;
      for (const zk of BB_LAMPS) k += 0.95 * Math.exp(-d / 3) * Math.exp(-((pz - zk) / w) * ((pz - zk) / w));
      return Math.min(1, k);
    };
    for (let i = 0; i < BB_SHADE_COLS; i++) for (let j = 0; j < BB_SHADE_ROWS; j++) {
      const za = -BB_W / 2 + BB_W * i / BB_SHADE_COLS, zb = za + BB_W / BB_SHADE_COLS;
      const ya = y0 + BB_H * j / BB_SHADE_ROWS, yb = ya + BB_H / BB_SHADE_ROWS;
      for (const [pz, py] of [[za, ya], [zb, ya], [zb, yb], [za, ya], [zb, yb], [za, yb]]) {
        const k = lit(pz, py);
        this.pos.push(x + c * fx + s * pz, dy + py, z - s * fx + c * pz); this.col.push(k, k * 0.9, k * 0.72);
      }
    }
  }
  // The segment's shade (null without boards), its lists emptied.
  build(): THREE.Mesh | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    this.pos = []; this.col = [];
    const mesh = new THREE.Mesh(g, bbShade()); mesh.renderOrder = 1;   // (after the ads)
    return mesh;
  }
}
