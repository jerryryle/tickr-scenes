// This file builds the Flummox, the striped animal as big as a hill that has been asleep in Fizzlebury's Kite Meadow
// since 1801 (docs/histories/fizzlebury.md). It is drawn as a hill: its stripes run round it as a map's contours do, and
// its face is a swelling in one edge of the hill, with two closed eyes and nothing else on it.
//
// Its frame has the meadow's middle at the origin, +x east, +z south and y up from the grass. It lies along x with its
// rump to the west and its face to the south-east. The blanket (butter, teal and tangerine) covers its rear half and runs
// down off the rump to the meadow's north-west corner, where it is still on the needles. It is four meshes:
//   the body, with both ears, the eyes and the part of the blanket that lies on it, which breathes;
//   the tip of the south ear, which twitches; the curl of the tail, which tightens and lets go;
//   and what lies still on the grass (flummoxStill): paws, tail, the blanket's end, the knitting and the lanterns.
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import type { FlummoxDesign } from "../../../src/city-whimsy/whimsy-landmark-flummox.ts";
import { FMX_BODY, FMX_CLOTH_SPLIT, FMX_CREAM, FMX_LANTERNS, FMX_LIE, FMX_PLUM, FMX_RIDGE, FMX_TAIL, FMX_TAIL_CUT, fmxCloth, fmxClothGrid, fmxCurve, fmxEase, fmxEnds, fmxKeys, fmxLay, fmxOut, fmxSheet, fmxStill, fmxTailCol, fmxTailR, fmxTube } from "../../../src/city-whimsy/whimsy-landmark-flummox.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { Batch } from "../../../src/geom.ts";

// ---- the body ----
const FMX_FACE = 0.62;   // (the plan angle its face looks along)
const FMX_HEAD = { out: 6, wide: 0.42 };
// fmxHide is the point of its side at plan angle `ang` and `v` from its top (0) to the grass (1), `out` metres off it.
function fmxHide(ang: number, v: number, out = 0): WhP3 {
  const F = FMX_BODY, th = Math.min(1, v / 0.86) * Math.PI / 2, tuck = 1 - 0.1 * fmxEase((v - 0.8) / 0.2);
  const r = Math.sin(th) ** F.plan * tuck, off = ((ang - FMX_FACE + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const head = Math.exp(-1 * (off / FMX_HEAD.wide) ** 2) * fmxEase(v / 0.7);
  const rr = 1 + out / 20, x = F.x + Math.cos(ang) * (F.a * r * rr + FMX_HEAD.out * head * tuck * tuck), z = F.z + Math.sin(ang) * (F.b * r * rr + FMX_HEAD.out * head * tuck * tuck);
  const low = 0.2, y = v < 0.86 ? low + (1 - low) * Math.cos(th) ** F.crown : low * (1 - (v - 0.86) / 0.14);
  return [x, y * fmxKeys(FMX_RIDGE, x) + out * 0.6, z];
}
// (The bands from its top to the grass, each a share of the way down. The wide cream one holds its eyes.)
const FMX_BANDS = [0, 0.12, 0.22, 0.32, 0.42, 0.52, 0.76, 0.89, 1];
function fmxBody(b: Batch) {
  const vs: number[] = [], band: number[] = [];
  for (let i = 0; i + 1 < FMX_BANDS.length; i++) { const n = i === 5 ? 3 : i < 5 && i ? 1 : 2; for (let k = 0; k < n; k++) { vs.push(FMX_BANDS[i] + (FMX_BANDS[i + 1] - FMX_BANDS[i]) * k / n); band.push(i); } }
  vs.push(1);
  // (Its plan angles, closest together round its face.)
  const as = Array.from({ length: 36 }, (_, k) => { const u = k / 36 * Math.PI * 2; return FMX_FACE + u - 0.45 * Math.sin(u); });
  fmxSheet(b, vs.map((v) => as.map((a) => fmxHide(a, v))), (i) => (band[i] % 2 ? FMX_CREAM : FMX_PLUM), true, true);
  for (const s of [-1, 1]) {
    const eye = Array.from({ length: 8 }, (_, i): WhP3 => { const t = i / 3.5 - 1; return fmxHide(FMX_FACE + s * (0.17 + 0.085 * t), 0.6 + 0.045 * (1 - t * t), 0.1); });
    fmxTube(b, eye, (i) => (i % 7 ? 0.34 : 0), (i) => (i % 7 ? 0.34 : 0), () => WH.ink, 5);
  }
}
const FMX_EAR_ROUND = fmxEnds(22, 4), fmxEarW = (i: number) => (2 + fmxEase(i / 17.6)) * FMX_EAR_ROUND(i), fmxEarH = (i: number) => 1.35 * FMX_EAR_ROUND(i);
const FMX_EAR = fmxCurve([fmxOut(-1.5, 1.5, 9.5), fmxOut(-1.2, 3.6, 12.9), fmxOut(-0.1, 6.4, 12.6), fmxOut(1.6, 8.5, 9.6), fmxOut(3.7, 10, 6.2), fmxOut(6, 10.8, 3.4), fmxOut(8.4, 11.2, 1.8), fmxOut(10.7, 11.3, 1.9)], 22, 4);   // (the south ear, whose tip begins at step FMX_EAR_CUT)
const FMX_EAR_CUT = 17;
const FMX_EAR2 = fmxCurve([fmxOut(-1.5, -1.5, 9.5), fmxOut(-2, -3.6, 13), fmxOut(-4.4, -6, 14), fmxOut(-7.4, -9, 13.2), fmxOut(-9, -12, 10.4), fmxOut(-9, -14.4, 6.4), fmxOut(-7.6, -16, 3), fmxOut(-4.6, -17, 1.6), fmxOut(-1.6, -17.2, 1.8)], 22, 4);
const fmxEarCol = (i: number) => (i >= FMX_EAR_CUT ? FMX_CREAM : FMX_PLUM);
function fmxEars(b: Batch) {
  fmxTube(b, FMX_EAR2, fmxEarW, fmxEarH, fmxEarCol, 8);
  fmxTube(b, FMX_EAR, fmxEarW, fmxEarH, fmxEarCol, 8, 0, FMX_EAR_CUT);
}
// (A moving tip begins one step inside the rest of its ear or tail, a little thinner there, and so shows no gap as it turns.)
function fmxEarTip(b: Batch) {
  const o = FMX_EAR_CUT - 1, lap = (i: number) => (i === o ? 0.94 : 1);
  fmxTube(b, FMX_EAR, (i) => fmxEarW(i) * lap(i), (i) => fmxEarH(i) * lap(i), fmxEarCol, 8, o);
}

// ---- the knitting ----
function fmxTailTip(b: Batch) { const o = FMX_TAIL_CUT - 1, w = (i: number) => fmxTailR(i) * (i === o ? 0.94 : 1); fmxTube(b, FMX_TAIL, w, w, fmxTailCol, 8, o); }

// ---- the ground it covers ----
// (These circles, [x, z, radius] in its own frame, hold everything of it that comes lower than 3.5 m.)
const FMX_GROUND = [[-20, -4, 12.5], [-8, -3, 13], [6, -3, 13], [17, 1, 12], [28, 12, 7.9], [15.5, 16.4, 6.4], [19, -13, 6.5], [23, -4, 9], [-22, -8, 10.5], [-10, -8, 10.5], [4, -7, 9], [-29, 7.5, 5.5], [-28, 12, 4.8], [-22, 14, 4.2], [-15, 14, 4.2], [-8, 14, 4.2], [-2.5, 13, 5.4], [-31, -5, 7], [-37.5, -3.5, 6], [-42, -1.5, 6], [-38, 4.8, 4.9]];
// flummoxGround gives those circles and one round each lantern, for a meadow at (x, z) turned by `rot`.
export function flummoxGround(x = 0, z = 0, rot = 0): { x: number; z: number; r: number }[] {
  return [...FMX_GROUND, ...FMX_LANTERNS.map((p) => [...p, 0.9])].map(([px, pz, r]) => { const [mx, mz] = fmxLay(px, pz, FMX_LIE), [wx, wz] = fmxLay(mx, mz, { x, z, turn: rot }); return { x: wx, z: wz, r }; });
}
export const FLUMMOX_SET: FlummoxDesign = {
  earAt: FMX_EAR[FMX_EAR_CUT], tailAt: FMX_TAIL[FMX_TAIL_CUT],
  body(b) { fmxBody(b); fmxEars(b); fmxCloth(b, fmxClothGrid().slice(0, FMX_CLOTH_SPLIT + 1), 0); },
  earTip: fmxEarTip, tailTip: fmxTailTip, still: fmxStill,
};
