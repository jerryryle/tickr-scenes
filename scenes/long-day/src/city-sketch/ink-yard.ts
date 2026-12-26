// The Block Yard's houses and shops (docs/histories/inkwell.md, "What survives against the rules"): black walls with
// the light cut out of them in white, as an engraver cuts a block of boxwood. Nothing here is hatched. After dark the
// drawing pass turns ink to chalk, and the quarter turns pale.
import type { Rand } from "../rng.ts";
import type { BuildingType } from "../streetbuild.ts";
import { skGlow } from "../sketch.ts";
import { SK_INK } from "./sketch-style.ts";
import { inkCut, inkLetters, inkOn } from "./ink-kit.ts";
import type { InkLot } from "./ink-kit.ts";
import type { SkPen } from "./sketch-buildings-town.ts";

const YD_OUT: [number, number, number] = [0, 0, -1], YD_Z = -0.03, YD_LIT = [0xffc65a, 0xffb347, 0xffd47a];
// A white line across the front.
const ydLine = (p: SkPen, ax: number, ay: number, bx: number, by: number, w: number, taper = false) => inkCut(p, [ax, ay, YD_Z], [bx, by, YD_Z], YD_OUT, w, taper);
// A window: its frame and its bars, `cols` by `rows` panes, and the light behind them after dark.
function ydWindow(p: SkPen, cx: number, y: number, w: number, h: number, cols: number, rows: number, r: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2, t = 0.11;
  skGlow(p.s, 0.1 + 1.3 * r, true); p.s.box(cx, y + h / 2, -0.012, w, h, 0.02, YD_LIT[Math.floor(r * 97) % 3]); p.s.aux.set(0, 0, -1);
  for (let i = 0; i <= cols; i++) ydLine(p, x0 + w * i / cols, y, x0 + w * i / cols, y + h, i % cols ? 0.07 : t);
  for (let i = 0; i <= rows; i++) ydLine(p, x0 - 0.05, y + h * i / rows, x1 + 0.05, y + h * i / rows, i % rows ? 0.07 : t);
}
// A few bricks left standing white, in ones and twos.
function ydBricks(p: SkPen, x0: number, x1: number, y0: number, y1: number, n: number, rnd: Rand) {
  for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0 - 0.5), y = y0 + Math.floor(rnd() * (y1 - y0) / 0.24) * 0.24; ydLine(p, x, y, x + 0.42, y, 0.14); if (rnd() < 0.5) ydLine(p, x + 0.26, y + 0.24, x + 0.68, y + 0.24, 0.14); }
}
// A black body under a steep roof whose ridge runs along the street, or (`gable`) whose gable faces it, its edges cut white.
// The height of its eaves.
function ydBody(p: SkPen, b: InkLot, floorH: number, gable: boolean) {
  const { w, d, y0 } = b, eave = y0 + b.floors * floorH, s = p.s, rise = gable ? Math.min(4.6, w * 0.55) : Math.min(3.4, d * 0.34), top = eave + rise;
  s.box(w / 2, (y0 + eave) / 2, d / 2, w, eave - y0, d, SK_INK);
  if (gable) {
    s.prism(w / 2, eave + rise / 2, d / 2, d, rise, w, SK_INK, Math.PI / 2);
    ydLine(p, 0, eave, w / 2, top, 0.2); ydLine(p, w / 2, top, w, eave, 0.2);
  } else {
    s.prism(w / 2, eave + rise / 2, d / 2, w, rise, d + 0.5, SK_INK, 0);
    inkCut(p, [0, top, d / 2 - 0.02], [w, top, d / 2 - 0.02], YD_OUT, 0.16);
    inkCut(p, [0.1, eave, -0.27], [w - 0.1, eave, -0.27], YD_OUT, 0.2);
    // (The roof's courses: a few cuts that enter and leave.)
    const n: [number, number, number] = [0, 0.7, -0.7];
    for (let i = 0; i < 5; i++) { const t = 0.2 + 0.62 * b.h(20 + i), x = w * b.h(30 + i) * 0.7, z = -0.25 + (d / 2 + 0.25) * t - 0.03; inkCut(p, [x, eave + rise * t + 0.03, z], [Math.min(w - 0.1, x + 1 + 1.6 * b.h(40 + i)), eave + rise * t + 0.03, z], n, 0.12, true); }
  }
  for (const [open, x, sx] of [[b.open[0], 0, -1], [b.open[1], w, 1]] as const) if (open) {
    const n: [number, number, number] = [sx, 0, 0], X = x + sx * 0.03;
    inkCut(p, [X, y0, 0.06], [X, eave, 0.06], n, 0.12);
    if (!gable) { inkCut(p, [X, eave, -0.2], [X, top, d / 2], n, 0.18); inkCut(p, [X, top, d / 2], [X, eave, d + 0.2], n, 0.18); }
  }
  ydLine(p, 0.06, y0 + 0.3, 0.06, eave, 0.09); ydLine(p, w - 0.06, y0 + 0.3, w - 0.06, eave, 0.09);
  return eave;
}
function ydChimney(p: SkPen, x: number, y: number, z: number, h: number) {
  p.s.box(x, y + h / 2, z, 0.9, h, 0.7, SK_INK);
  inkCut(p, [x - 0.5, y + h, z - 0.37], [x + 0.5, y + h, z - 0.37], YD_OUT, 0.16); inkCut(p, [x - 0.45, y, z - 0.37], [x - 0.45, y + h, z - 0.37], YD_OUT, 0.08);
}
function ydDoor(p: SkPen, x: number, h = 2.3) {
  const y = p.y0, w = 1.1;
  for (const e of [-1, 1]) ydLine(p, x + e * (w / 2 + 0.08), y, x + e * (w / 2 + 0.08), y + h, 0.14);
  ydLine(p, x - w / 2 - 0.2, y + h + 0.05, x + w / 2 + 0.2, y + h + 0.05, 0.2);
  for (const e of [-0.25, 0.25]) { ydLine(p, x + e, y + 0.3, x + e, y + 1.1, 0.08); ydLine(p, x + e, y + 1.3, x + e, y + 2.0, 0.08); }
}
const ydHouse = inkOn((p, b, rnd) => {
  const gable = b.h(1) < 0.45, fh = 2.9 + 0.3 * b.h(2), eave = ydBody(p, b, fh, gable), n = Math.max(2, Math.round(b.w / 2.5)), cols = b.h(3) < 0.5 ? 2 : 3, ww = 1.0 + 0.25 * b.h(4);
  ydDoor(p, b.door);
  for (let f = 0; f < b.floors; f++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * b.w / n; if (f || Math.abs(x - b.door) > 1.35) ydWindow(p, x, b.y0 + f * fh + 0.95, ww, 1.55, cols, 3, rnd()); }
  if (gable) ydWindow(p, b.w / 2, eave + 0.6, 0.8, 1.0, 2, 2, rnd());
  ydBricks(p, 0.3, b.w - 0.3, b.y0 + 0.5, eave - 0.3, 5, rnd);
  ydChimney(p, b.w * (b.h(5) < 0.5 ? 0.16 : 0.84), eave + 0.6, b.d / 2, gable ? 3.4 : 4.2);
});
const YD_WORDS = ["PRINTS", "BLOCKS", "PROOFS", "MAPS", "CARDS", "BOOKS"];
const ydShop = inkOn((p, b, rnd) => {
  const eave = ydBody(p, b, 3.2, b.h(1) < 0.3), word = YD_WORDS[Math.floor(b.h(2) * YD_WORDS.length)], left = b.door > b.w / 2;
  ydDoor(p, b.door, 2.4);
  const x0 = left ? 0.45 : b.door + 1, x1 = left ? b.door - 1 : b.w - 0.45;
  if (x1 - x0 > 1) ydWindow(p, (x0 + x1) / 2, b.y0 + 0.65, x1 - x0, 1.75, Math.max(2, Math.round((x1 - x0) / 0.6)), 3, rnd() * 0.5);
  const lw = Math.min(b.w - 0.7, word.length * 0.95), lx = (b.w - lw) / 2;
  inkLetters(word, lx, lx + lw, b.y0 + 2.95, 0.75, (ax, ay, bx, by) => ydLine(p, ax, ay, bx, by, 0.17));
  const n = Math.max(2, Math.round(b.w / 2.4));
  for (let f = 1; f < b.floors; f++) for (let i = 0; i < n; i++) ydWindow(p, (i + 0.5) * b.w / n, b.y0 + f * 3.2 + 1.0, 1.1, 1.5, 2, 3, rnd());
  ydBricks(p, 0.3, b.w - 0.3, b.y0 + 4.2, eave - 0.3, 3, rnd);
  ydChimney(p, b.w * 0.84, eave + 0.6, b.d / 2, 3.6);
});
export const YARD_TYPES: Record<string, BuildingType> = {
  blockhouse: { draw: ydHouse, years: [1824, 1860], width: [5.4, 9], depth: [6, 12], floors: [2, 3], mats: ["brick"] },
  blockshop: { draw: ydShop, years: [1824, 1860], width: [5.4, 10], depth: [6, 13], floors: [2, 3], mats: ["brick"], shop: "always" },
};
