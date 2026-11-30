// A green road sign on the country drive (countryworld.ts greenSign: the welcome, leaving and
// distance boards by the road), lit after dark. Its board is green with a white border, aluminium
// behind with three stiffeners across its back, on two galvanised posts with breakaway plates at
// their feet over concrete footings. Three lamps light it: on arms over its top, aimed down, or on
// brackets under its foot, aimed up, by where it stands. A conduit runs along to them, and an
// electrical box stands on a post. Their lenses glow after dark (the facade material's streetlight
// tag, facade.ts), and the board lights in pools by them (guideFace, signlight.ts). Built once for
// each kind of lighting in its own frame (+x along the road, +z across it, the origin on the ground
// under the board's middle, the board facing -x, its lettering's quad at x -0.08, countryworld.ts
// sign) and stamped into a segment's batch, as parkedCar (cars.ts) stamps a parked car.
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import type { LitFace, LitRect } from "./signlight.ts";

const GD_GREEN = 0x1e6b3a, GD_WHITE = 0xf2f2ee, GD_ALU = 0x9aa0a6, GD_GALV = 0x8d9296, GD_DARK = 0x3a3d42, GD_LENS = 0xfff4d0, GD_CONCRETE = 0x9c9a92;
// The board: its middle's height, its width and height (the border round it a little larger),
// and the lamps' places across it.
const GD_Y = 5.2, GD_W = 13.4, GD_H = 2.6, GD_LAMPS = [-4.4, 0, 4.4];

function gdSign(b: Batch, over: boolean) {
  const y0 = GD_Y - GD_H / 2, y1 = GD_Y + GD_H / 2;
  // The board and its border (their faces apart: shared planes flicker), its aluminium back and the
  // stiffeners across it.
  b.box(0.08, GD_Y, 0, 0.1, GD_H, GD_W, GD_GREEN);
  b.box(0.08, GD_Y, 0, 0.08, GD_H + 0.15, GD_W + 0.2, GD_WHITE);
  b.box(0.145, GD_Y, 0, 0.03, GD_H + 0.1, GD_W + 0.1, GD_ALU);
  for (const y of [y0 + 0.4, GD_Y, y1 - 0.4]) b.box(0.2, y, 0, 0.08, 0.14, GD_W - 0.4, GD_ALU);
  // The posts, their breakaway plates and footings, and the electrical box on one.
  for (const z of [-5.4, 5.4]) {
    b.box(0.32, (y1 + 0.2 - 0.3) / 2 + 0.3, z, 0.25, y1 + 0.2 - 0.3, 0.25, GD_GALV);
    b.box(0.32, 0.27, z, 0.42, 0.06, 0.42, GD_GALV);
    b.box(0.32, 0.12, z, 0.3, 0.24, 0.3, GD_GALV);
    b.box(0.32, -0.1, z, 0.7, 0.4, 0.7, GD_CONCRETE);
  }
  b.box(0.52, 1.6, 5.4, 0.18, 0.5, 0.36, GD_ALU); b.box(0.5, 2.8, 5.47, 0.04, 2.0, 0.04, GD_DARK);
  // The lamps, with the conduit along the board's edge to them.
  const edge = over ? y1 + 0.1 : y0 - 0.1;
  b.box(0.16, edge, 0, 0.06, 0.06, 2 * GD_LAMPS[2] + 0.4, GD_DARK);
  for (const z of GD_LAMPS) {
    if (over) {
      b.boxR(-0.55, y1 + 0.4, z, 1.5, 0.07, 0.07, GD_GALV, 0, 0, -0.32);   // the arm, up from the board's top and out
      b.boxR(-1.25, y1 + 0.56, z, 0.5, 0.18, 0.5, GD_DARK, 0, 0, 0.4);    // the head, tipped to the board
      b.aux.set(0, 0, -2); b.boxR(-1.23, y1 + 0.46, z, 0.42, 0.04, 0.42, GD_LENS, 0, 0, 0.4); b.aux.set(0, 0, -1);
    } else {
      b.boxR(-0.5, y0 - 0.32, z, 1.3, 0.07, 0.07, GD_GALV, 0, 0, 0.3);   // the bracket, down from the board's foot and out
      b.boxR(-1.15, y0 - 0.5, z, 0.5, 0.18, 0.5, GD_DARK, 0, 0, -0.55);   // the head, tipped to the board
      // (Its lens and the light round it glow, seen from the road below.)
      b.aux.set(0, 0, -2); b.boxR(-1.08, y0 - 0.38, z, 0.42, 0.04, 0.42, GD_LENS, 0, 0, -0.55); b.boxR(-1.2, y0 - 0.48, z, 0.42, 0.08, 0.52, GD_LENS, 0, 0, -0.55); b.aux.set(0, 0, -1);
    }
  }
}

// The face its lamps light after dark (signlight.ts): the white border, the green board over it,
// and the shade over its lettering (a quad `lw` by `lh` at the board's middle, countryworld.ts sign).
export function guideFace(over: boolean, lw: number, lh: number): { face: LitFace; rects: LitRect[] } {
  return {
    face: { lamps: GD_LAMPS, edge: over ? GD_Y + GD_H / 2 : GD_Y - GD_H / 2 },
    rects: [
      { x: -0.02, y: GD_Y, w: GD_W + 0.2, h: GD_H + 0.15, color: GD_WHITE },
      { x: -0.01, y: GD_Y, w: GD_W, h: GD_H, color: GD_GREEN },
      { x: 0.1, y: GD_Y, w: lw, h: lh },
    ],
  };
}

const gdModels: (BatchModel | null)[] = [null, null];
// The sign at (x, z) (the ground under its board's middle) on the ground under b's dy, turned
// `yaw` (+x along the road, the board toward -x); `over`: its lamps over the board, else under it.
export function guideSign(b: Batch, x: number, z: number, yaw: number, over: boolean) {
  const k = over ? 1 : 0;
  if (!gdModels[k]) {
    // (Built for real even in a dry run, as parkedCar's.)
    const dry = BATCH.dry, t = new Batch();
    BATCH.dry = false; gdSign(t, over); BATCH.dry = dry;
    gdModels[k] = t.take();
  }
  b.stamp(gdModels[k]!, x, 0, z, yaw, 0xffffff, true);   // (with its lenses' glow tags)
}
