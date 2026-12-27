// The Block Yard's houses and shops (docs/histories/inkwell.md, "What survives against the rules"): black walls with
// the light cut out of them in white, as an engraver cuts a block of boxwood. Nothing here is hatched. After dark the
// drawing pass turns ink to chalk, and the quarter turns pale.
import type { BuildingType } from "../../../src/streetbuild.ts";
import { inkLetters, inkOn, ydBody, ydBricks, ydChimney, ydDoor, ydLine, ydWindow } from "../../../src/kit/ink.ts";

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
