// The front door that Otherwise's `round` stop leaves on the back of the truck (city-surreal/surreal-stops.ts), in place of its
// roll-up shutter. It is two leaves, which swing in against the bed's walls as the truck's back opens.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { shade } from "./colour.ts";

// What the truck's back shows of it. `shut` (0 to 1) is how far its leaves are closed, or null where they follow the truck's back (Truck.rearDoor).
// `gone` (0 to 1) is how far it has turned back into the shutter: its panels flatten and pale, then it sinks into the shutter from the top down.
export interface HouseDoor { panel: number; shut: number | null; gone: number }

const SHUTTER_WHITE = 0xf2f2ee, SINK = 0.1;   // m: how far it sinks at the most, which is through the shutter
const swing = (shut: number) => Math.PI / 2 * shut ** 1.7;   // (a leaf looks shut well before it is)
// How far shut the leaves are with their edges pushed `d` m in, each `w` m wide.
export const leavesPushed = (d: number, w: number) => (1 - 2 / Math.PI * Math.asin(Math.max(0, Math.min(1, d / w)))) ** (1 / 1.7);

export class HouseLeaves {
  readonly root = new THREE.Group();
  private hinge: THREE.Group[]; private geo: { g: THREE.BufferGeometry; pos: Float32Array; col: Float32Array; nrm: Float32Array }[] = []; private gone = 0; private white: number[];
  // Each leaf is `w` wide and `h` high, its foot at the root. The root's x is into the building, or into the truck.
  constructor(private w: number, private h: number, readonly panel: number, material: THREE.Material) {
    const plain = new Batch(); plain.span(0, 0, 0, 1, 1, 1, SHUTTER_WHITE); const q = plain.build(material)!; this.white = [...(q.geometry.attributes.color.array as Float32Array).slice(0, 3)]; q.geometry.dispose();
    this.hinge = [-1, 1].map((s) => {
      const leaf = new THREE.Group(), b = new Batch(); b.span(0, 0, -0.03, w - 0.005, h, 0.03, panel);
      for (const [y, t] of [[0.18, 0.62], [1.12, h - 1.3]]) for (const o of [-1, 1]) { b.span(0.14, y, o * 0.034 - 0.006, w - 0.14, y + t, o * 0.034 + 0.006, shade(panel, 0.7)); b.span(0.2, y + 0.06, o * 0.046 - 0.008, w - 0.2, y + t - 0.06, o * 0.046 + 0.008, shade(panel, 1.35)); }
      b.span(w - 0.13, 0.92, -0.12, w - 0.03, 1.02, 0.12, 0xd8ab48); if (s > 0) b.span(w * 0.3, 0.93, -0.05, w * 0.7, 1.01, 0.05, 0xd8ab48);
      // (`shared`: not the truck's own, so its other looks leave it as it is.)
      const mesh = b.build(material)!, g = mesh.geometry; g.userData.shared = true;
      this.geo.push({ g, pos: (g.attributes.position.array as Float32Array).slice(), col: (g.attributes.color.array as Float32Array).slice(), nrm: Float32Array.from(g.attributes.normal.array) });
      leaf.add(mesh); this.root.add(leaf); return leaf;
    });
  }
  pose(shut: number, gone = 0) {
    // (They are clear of the walls when open, and hang back to land with a shutter that is pulled down beside them.)
    this.hinge.forEach((leaf, i) => { const s = i ? 1 : -1; leaf.rotation.y = s * swing(shut); leaf.position.z = s * (this.w - 0.15 * (1 - shut ** 4)); });
    if (gone === this.gone) return;
    this.gone = gone;
    const flat = THREE.MathUtils.smoothstep(gone, 0, 0.55), sink = Math.max(0, (gone - 0.5) / 0.5);
    this.geo.forEach(({ g, pos, col, nrm }, i) => {
      // (A leaf's own z is the truck's x, either way round by its side.)
      const P = g.attributes.position.array as Float32Array, C = g.attributes.color.array as Float32Array, into = i ? 1 : -1;
      // (Its edges come to face out as it flattens, so that the light does not pick them out of the white.)
      const N = g.attributes.normal as THREE.BufferAttribute;
      for (let k = 0; k < P.length; k += 3) {
        N.setXYZ(k / 3, nrm[k] * (1 - flat), nrm[k + 1] * (1 - flat), nrm[k + 2] * (1 - flat) - into * flat);
        P[k + 2] = pos[k + 2] * (1 - 0.7 * flat) + into * SINK * Math.max(0, 2 * sink - 1 + pos[k + 1] / this.h);
        for (let c = 0; c < 3; c++) C[k + c] = col[k + c] + (this.white[c] - col[k + c]) * flat;
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = N.needsUpdate = true;
    });
  }
  dispose() { this.root.removeFromParent(); for (const { g } of this.geo) g.dispose(); }
}
