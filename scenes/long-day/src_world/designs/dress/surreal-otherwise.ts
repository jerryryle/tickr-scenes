// What Otherwise draws in its own way beside its buildings (citydress.ts): the courts' notice boards in its parks. Every top-level name starts
// with "otw" or "OTW", since the build joins all modules in one scope.
import type { CityDress } from "../../../src/citydress.ts";
import { panelTile } from "../../../src/facadetiles.ts";
import type { Batch } from "../../../src/geom.ts";
import { CURB_H } from "../../../src/grid.ts";

const OTW_WOOD = 0x3c4038, OTW_LEAD = 0x4b5057, OTW_BOARD = 0xb7a98c;
const OTW_NOTICES = 8;   // (four to a row of the city's painted cell, each 64 by 76 of its pixels: src_world/art/panel-surreal-otherwise.ts)
// A board on two posts under a little lead roof, its front to -z.
function otwNotice(R: any, _g: Batch, s: Batch) {
  const y = CURB_H, w = 1.5, h = 1.78, foot = y + 0.85;
  for (const x of [-1.72, 1.72]) s.box(x, y + 1.42, 0, 0.12, 2.84, 0.12, OTW_WOOD);
  s.box(0, foot + h / 2, 0, 3.32, h + 0.16, 0.08, OTW_BOARD);
  s.box(0, foot + h + 0.17, 0, 3.8, 0.1, 0.42, OTW_LEAD);
  for (const back of [0, 1]) for (const q of [0, 1]) {
    const i = (R.v + back * 2 + q) % OTW_NOTICES, k = back ? -1 : 1, x0 = k * (q ? -0.05 : w + 0.05), z = -0.055 * k;
    s.wall(x0, z, x0 - k * w, z, foot, foot + h, 0xffffff, panelTile("surreal-otherwise", "still"), (i % 4 * 64 + 0.5) / 256, 63 / 256, 1 - ((i >> 2) * 76 + 75.5) / 152, 75 / 152);
  }
}

export const OTW_DRESS: CityDress = { draws: { otwNotice } };
