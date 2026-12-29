// The parcel balloon that drifts over Overpost, where other cities have a blimp (ambient.ts): a striped balloon that
// carries a large brown-paper parcel, with one of the city's adverts pasted on each side of it.
import * as THREE from "three@0.187.0";
import { Batch, speck } from "../geom.ts";
import { hash2 } from "../rng.ts";
import { PO_LOOK } from "./scifi-palette.ts";
import { scifiAdvertNames, scifiAdvertTexture } from "./scifi-signs.ts";

const PBL_KRAFT = PO_LOOK.c.kraft, PBL_STRING = PO_LOOK.pale, PBL_RED = PO_LOOK.accentA, PBL_CREAM = PO_LOOK.hulls[1], PBL_INK = PO_LOOK.hullDark, PBL_BRASS = PO_LOOK.metal;
const PBL_L = 13, PBL_H = 7.6, PBL_W = 6.4;   // m: the parcel
export const PBL_OVER = 56;                 // m over the lanes: the parcel's underside, over the tubes and the streams
export const PBL_BOX = { half: 6.3, low: -1.5, high: 22.5 };   // m: the room it takes up round its line
function parcelBalloon(b: Batch) {
  b.box(0, PBL_H / 2, 0, PBL_L, PBL_H, PBL_W, PBL_KRAFT);
  for (const x of [-PBL_L * 0.44, PBL_L * 0.44]) b.box(x, PBL_H / 2, 0, 0.45, PBL_H + 0.24, PBL_W + 0.24, PBL_STRING);
  b.box(0, PBL_H / 2, 0, PBL_L + 0.24, PBL_H + 0.24, 0.45, PBL_STRING);
  // (The stamp and the postmark on its nose, and the propeller and the rudder at its tail.)
  b.box(PBL_L / 2 + 0.05, 5.2, 1.5, 0.2, 2.4, 2, PBL_CREAM); b.box(PBL_L / 2 + 0.1, 5.2, 1.5, 0.2, 1.8, 1.4, PBL_RED);
  b.box(-PBL_L / 2 - 1.1, 4.4, 0, 2.2, 4.4, 0.3, PBL_RED); b.cyl(-PBL_L / 2 - 0.5, 1.6, 0, 0.5, 1, PBL_BRASS, 8, 0, Math.PI / 2);
  for (const x of [-4.6, 4.6]) for (const z of [-2.4, 2.4]) b.boxR(x * 0.78, PBL_H + 2, z * 0.8, 0.16, 4.6, 0.16, PBL_INK, 0, 0, x > 0 ? 0.42 : -0.42);
  // The balloon, in ten gores.
  const R = 5.8, y0 = PBL_H + 2.6, H = 10.4, prof: [number, number][] = [[0.3, 0], [0.62, 0.16], [0.9, 0.36], [1, 0.58], [0.88, 0.8], [0.55, 0.95], [0, 1]], N = 20;
  for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < N; k++) {
    const p = (q: [number, number], j: number): [number, number, number] => { const a = j / N * 2 * Math.PI; return [Math.cos(a) * q[0] * R * 1.25, y0 + q[1] * H, Math.sin(a) * q[0] * R]; };
    b.quad(p(prof[i], k + 1), p(prof[i], k), p(prof[i + 1], k), p(prof[i + 1], k + 1), Math.floor(k / 2) % 2 ? PBL_RED : PBL_CREAM, -1);
  }
}

// The mist takes it as if it were this share of its distance away: it is only in view from 100 m or more, where the mist would leave a grey blob.
const PBL_MIST = 0.4;
// It glows a little in its own colours, as from a burner, so that it still shows at night.
const PBL_GLOW = 0.3;
function throughMist<M extends THREE.Material>(m: M): M {
  m.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>\n#ifdef USE_FOG\n  vFogDepth *= ${PBL_MIST.toFixed(2)};\n#endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${PBL_GLOW.toFixed(2)};`); };
  m.customProgramCacheKey = () => "scifiballoon-v2";
  return m;
}
const balloonCloth = () => throughMist(new THREE.MeshLambertMaterial({ vertexColors: true }));
// (An advert is a stamp, whose teeth are cut out of its picture. A lamp lights it after dark.)
const balloonPaper = () => throughMist(new THREE.MeshBasicMaterial({ alphaTest: 0.5 }));
export class ParcelBalloon {
  readonly root = new THREE.Group();
  private advert = balloonPaper(); private name = "";
  constructor() {
    const b = new Batch(); parcelBalloon(b); this.root.add(b.build(balloonCloth())!);
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 6), this.advert); m.position.set(0, PBL_H / 2, s * (PBL_W / 2 + 0.2)); if (s < 0) m.rotation.y = Math.PI; this.root.add(m); }
  }
  // Over the middle of the street nearest z (each is 60 m from the next), with the advert this visit has.
  place(x: number, z: number, lanes: number, time: number, seed: number) {
    const all = scifiAdvertNames(), name = all[Math.floor(hash2(seed, 0xba11, 5) * all.length)];
    if (name !== this.name) { this.name = name; this.advert.map = scifiAdvertTexture(name); this.advert.needsUpdate = true; }
    this.root.position.set(x, lanes + PBL_OVER + 1.2 * Math.sin(time * 0.3), Math.round((z - 9) / 60) * 60 + 9);
    this.root.rotation.set(0.03 * Math.sin(time * 0.5), 0.05 * Math.sin(time * 0.17), 0.02 * Math.cos(time * 0.4));
  }
  // Stand-ins for its programs, to be drawn ahead of them (longday.ts readyItems).
  static samples(): THREE.Object3D[] {
    const m = balloonPaper(); m.map = scifiAdvertTexture(scifiAdvertNames()[0]);
    const b = new Batch(); parcelBalloon(b); return [speck(new THREE.PlaneGeometry(1, 1), m), speck(b.build(balloonCloth())!.geometry, balloonCloth())];
  }
}
