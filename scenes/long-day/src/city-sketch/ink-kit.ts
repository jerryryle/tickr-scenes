// What the drawers of Inkwell's street buildings share (docs/histories/inkwell.md, "Inkwell's buildings"): the
// frame a building is drawn in, the white line of the block cutters, lines that swell and thin, and block letters.
//
// A building is drawn in a frame of its own: x runs along its front from 0 to `w`, z runs in from the front wall
// (the street is at z < 0) to `d`, and `y0` is the pavement. inkOn turns and moves what it drew onto its lot.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { Building, BuildingDrawer } from "../streetbuild.ts";
import { InkBatch } from "../sketch.ts";
import { DC } from "../decor.ts";
import { frameRot } from "../citykit.ts";
import { FRONT_NODE, frontPt } from "../shapes.ts";
import { CURB_H } from "../grid.ts";
import { skPen } from "./sketch-buildings-town.ts";
import type { SkPen } from "./sketch-buildings-town.ts";
import { SK_PAPER } from "./sketch-style.ts";

export interface InkLot {
  w: number; d: number; y0: number; floors: number; year: number;
  door: number;                  // where its door's middle is along the front
  open: [boolean, boolean];      // whether its side at x = 0 and at x = w stands clear of a neighbour's
  street: [boolean, boolean];    // whether that side faces a street
  h: (salt: number) => number;   // a draw from its design (Building.model), the same for a salt each time
}
type InkDrawer = (p: SkPen, b: InkLot, rnd: Rand) => void;
// A building type's drawer from one that draws in the building's own frame.
export function inkOn(draw: InkDrawer): BuildingDrawer {
  return (b: Building, _g: Batch, s: Batch, rnd: Rand) => {
    const k = DC.ink ?? new InkBatch(), turn = FRONT_NODE[b.side][2] * Math.PI / 2, [ox, oz] = frontPt(b.side, b.a0, b.n0), m = s.mark(), i = k.mark();
    const h = (salt: number) => { const t = Math.sin((b.model + 1) * 12.9898 + salt * 78.233) * 43758.5453; return t - Math.floor(t); };
    draw(skPen(s, k, frameRot() + turn, CURB_H), { w: b.a1 - b.a0, d: b.d, y0: CURB_H, floors: b.floors, year: b.year, door: b.door - b.a0, open: [b.flank[0] !== "party", b.flank[1] !== "party"], street: [b.flank[0] === "street", b.flank[1] === "street"], h }, rnd);
    const f = { ox, oz, rot: turn }; s.transformFrom(m, f); k.transformFrom(i, f);
  };
}

// A flat strip from A to B in the plane whose outward normal is n, `w` wide at its middle. `taper` thins both
// ends to a point, as a cutter's tool enters and leaves the wood.
export function inkCut(p: SkPen, A: readonly number[], B: readonly number[], n: readonly [number, number, number], w: number, taper = false, color = SK_PAPER) {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(d[0], d[1], d[2]); if (L < 0.01) return;
  const o = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]].map((v) => v / L * w / 2);
  if (taper) {
    const M = [0, 1, 2].map((i) => A[i] + d[i] * 0.45);
    for (const e of [-1, 1]) p.s.tri(A[0], A[1], A[2], B[0], B[1], B[2], M[0] + o[0] * e, M[1] + o[1] * e, M[2] + o[2] * e, color, n);
    return;
  }
  p.s.tri(A[0] - o[0], A[1] - o[1], A[2] - o[2], B[0] - o[0], B[1] - o[1], B[2] - o[2], B[0] + o[0], B[1] + o[1], B[2] + o[2], color, n);
  p.s.tri(A[0] - o[0], A[1] - o[1], A[2] - o[2], B[0] + o[0], B[1] + o[1], B[2] + o[2], A[0] + o[0], A[1] + o[1], A[2] + o[2], color, n);
}

// Block capitals on a grid of 3 by 5 points, each stroke the points' x and y in turn.
const INK_ABC: Record<string, string> = {
  A: "0003142320 0222", B: "000414231202 12211000", C: "24040020", D: "00041423211000", E: "24040020 0212", F: "240400 0212", G: "240400202212", H: "0004 2024 0222", I: "1014", J: "24201001",
  K: "0004 240220", L: "040020", M: "0004122420", N: "00042024", O: "0004242000", P: "0004242202", R: "0004242202 1220", S: "240402222000", T: "0424 1410", U: "04002024", V: "041024", W: "0400122024", X: "0024 0420", Y: "041224 1210", Z: "04240020",
};
// `text` across a front between x0 and x1, `h` tall from y: each stroke given to `stroke`. Seen from the street x runs
// from right to left, so the first letter stands at x1.
export function inkLetters(text: string, x0: number, x1: number, y: number, h: number, stroke: (ax: number, ay: number, bx: number, by: number) => void) {
  const step = (x1 - x0) / text.length, w = step * 0.68;
  [...text].forEach((c, i) => { for (const l of (INK_ABC[c] ?? "").split(" ")) for (let k = 0; k + 3 < l.length; k += 2) {
    const X = (q: number) => x1 - i * step - (step - w) / 2 - +l[q] / 2 * w, Y = (q: number) => y + +l[q + 1] / 4 * h;
    stroke(X(k), Y(k), X(k + 2), Y(k + 2));
  } });
}
