// The freighter that drifts over Overpost, where other cities have a blimp (ambient.ts): a saucer that carries one enormous
// container in four clamps, with one of the city's adverts on each side of it.
import * as THREE from "three@0.187.0";
import { Batch, speck } from "../geom.ts";
import { hash2 } from "../rng.ts";
import { PO_LOOK } from "./scifi-palette.ts";
import { scifiAdvertNames, scifiAdvertTexture } from "./scifi-signs.ts";

const { kraft: PBL_CARGO, red: PBL_RED, saffron: PBL_YELLOW, plum: PBL_HULL, lilac: PBL_LID, ink: PBL_INK, brass: PBL_METAL, dark: PBL_DARK, lamp: PBL_LAMP, neonA: PBL_PINK, neonB: PBL_AQUA, neonC: PBL_LIME } = PO_LOOK.c;
const PBL_L = 13, PBL_H = 7.6, PBL_W = 6.4;   // m: the container
export const PBL_OVER = 56;                 // m over the lanes: the container's underside, over the tubes and the streams
export const PBL_BOX = { half: 6.3, low: -1.5, high: 22.5 };   // m: the room it takes up round its line
function freighter(b: Batch) {
  const lit = (f: () => void) => { b.aux.z = PBL_LIT; f(); b.aux.z = -1; };
  // The container: dark bands round it, a lit frame round each advert, a door at its tail and two engines beside the door.
  b.box(0, PBL_H / 2, 0, PBL_L, PBL_H - 1, PBL_W, PBL_CARGO); b.box(0, PBL_H / 2, 0, PBL_L - 0.8, PBL_H, PBL_W - 0.8, PBL_CARGO);
  for (const x of [-PBL_L * 0.46, PBL_L * 0.46]) b.box(x, PBL_H / 2, 0, 0.7, PBL_H + 0.3, PBL_W + 0.3, PBL_INK);
  lit(() => b.box(0, PBL_H / 2, 0, 11.1, 6.5, PBL_W + 0.2, PBL_AQUA));
  b.box(PBL_L / 2 + 0.05, PBL_H / 2, 0, 0.2, 4.6, 4.2, PBL_YELLOW); b.box(-PBL_L / 2 - 0.05, PBL_H / 2, 0, 0.2, 5, 3.4, PBL_METAL);
  for (const s of [-1, 1]) { b.cyl(-PBL_L / 2 - 0.6, 2, s * 2.3, 0.95, 2.2, PBL_DARK, 10, 0, Math.PI / 2); lit(() => b.cyl(-PBL_L / 2 - 1.72, 2, s * 2.3, 0.7, 0.1, PBL_LIME, 10, 0, Math.PI / 2)); }
  // The clamps, from the saucer's underside down over the container's shoulders.
  for (const x of [-3.9, 3.9]) for (const s of [-1, 1]) { b.box(x, PBL_H + 0.6, s * 2.7, 1.5, 2.4, 1.1, PBL_METAL); b.box(x, PBL_H - 0.3, s * 3.3, 1.7, 1.6, 0.6, PBL_RED); }
  // The saucer, almost as wide as the container is long, with a lit rim, a bridge under glass and an aerial.
  const y = PBL_H + 2.7;
  b.lathe("pblUnder", [[0.6, 0], [0.8, 0.35], [1, 1]], 0, y - 2.2, 0, 6.2, 2.2, PBL_HULL, 16);
  lit(() => b.cyl(0, y + 0.3, 0, 6.25, 0.6, PBL_PINK, 16));
  b.lathe("pblOver", [[1, 0], [0.86, 0.42], [0.56, 0.82], [0.4, 1]], 0, y + 0.6, 0, 6.2, 2.4, PBL_LID, 16);
  lit(() => b.lathe("pblBridge", [[1, 0], [0.94, 0.45], [0.62, 0.84], [0, 1]], 0, y + 3, 0, 2.7, 2.2, PBL_LAMP, 12)); b.cyl(0, y + 3.1, 0, 3, 0.5, PBL_INK, 12); b.cyl(0, y + 4.2, 0, 2.72, 0.3, PBL_INK, 12);
  b.cyl(0, y + 6.4, 0, 0.12, 3, PBL_METAL, 5); lit(() => b.ico(0, y + 7.8, 0, 0.5, PBL_RED));
}

// The mist takes it as if it were this share of its distance away: it is only in view from 100 m or more, where the mist would leave a grey blob.
const PBL_MIST = 0.4;
// It glows a little in its own colours, so that it still shows at night, and its lights (the tag PBL_LIT) shine in theirs.
const PBL_GLOW = 0.3, PBL_SHINE = 0.9, PBL_LIT = -8;
function throughMist<M extends THREE.Material>(m: M, lights = false): M {
  m.onBeforeCompile = (shader) => { shader.vertexShader = shader.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>${lights ? `\n  vShine = aAux.z < ${(PBL_LIT + 0.5).toFixed(1)} ? ${PBL_SHINE.toFixed(2)} : ${PBL_GLOW.toFixed(2)};` : ""}\n#ifdef USE_FOG\n  vFogDepth *= ${PBL_MIST.toFixed(2)};\n#endif`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ${lights ? "vShine" : PBL_GLOW.toFixed(2)};`);
    if (lights) { shader.vertexShader = `attribute vec3 aAux; varying float vShine;\n${shader.vertexShader}`; shader.fragmentShader = `varying float vShine;\n${shader.fragmentShader}`; } };
  m.customProgramCacheKey = () => `scifiballoon-v3${lights ? "-lit" : ""}`;
  return m;
}
const freighterPaint = () => throughMist(new THREE.MeshLambertMaterial({ vertexColors: true }), true);
// (An advert is a delivery label, whose top corners are cut out of its picture. A lamp lights it after dark.)
const balloonPaper = () => throughMist(new THREE.MeshBasicMaterial({ alphaTest: 0.5 }));
export class ParcelBalloon {
  readonly root = new THREE.Group();
  private advert = balloonPaper(); private name = "";
  constructor() {
    const b = new Batch(); freighter(b); this.root.add(b.build(freighterPaint())!);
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
    const b = new Batch(); freighter(b); return [speck(new THREE.PlaneGeometry(1, 1), m), speck(b.build(freighterPaint())!.geometry, freighterPaint())];
  }
}
