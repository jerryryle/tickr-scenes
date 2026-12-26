// Building types: the brick houses of the wynds and the matched stone front of the Esplanade, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). It also draws the houses that stand on the crag's slopes (contents.ts kind `hillHouse`), which are wynd houses with their extra storey on the downhill side. They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts.
import type { BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Recipe } from "./contents.ts";
import type { Rect } from "./shapes.ts";
import type { Rand } from "./rng.ts";
import type { Building } from "./streetbuild.ts";
import type { SbDraw } from "./streetblocks.ts";
import { SB_G } from "./streetblocks.ts";
import { CURB_H } from "./grid.ts";
import { ENTRY } from "./streetdoors.ts";
import { fykDoor, fykMass, fykStart } from "./streetferry.ts";
import { hash2 } from "./rng.ts";
import { rvnInk, rvnRoof } from "./streetraven.ts";

const RVY_STEP: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 1 }];
// (A plain stand-in for a type that is not drawn yet.)
const rvyPlain: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = fykStart(b, s, rnd), y = K.h1 + (b.floors - 1) * K.fh, n = Math.max(1, Math.round(K.w / 2.4)), row = "w".repeat(Math.min(11, n));
  fykMass(K, 0, K.w, 0, K.d, SB_G, y, K.wall, { rows: b.floors, fr: row }); fykDoor(K); rvnRoof(K, y, Math.min(3, K.d * 0.28));
};

// A house on a slope, as recipe R has it, on b in the recipe's frame: its floor stands `plinth` over the foot of its foundation, its front (b.z0) looks downhill, its own door is
// at the back on that floor, and a foundation as tall as a storey has a second door at its foot in front (tools/housepaths.ts hpDoor). Its design comes from where it stands.
export function rvyHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) {
  const at = R.at ?? [b.x0, b.z0, 0], h = (k: number) => hash2(Math.round(at[0] * 10), Math.round(at[1] * 10), k, 0x5a7e), I = rvnInk("wyndhouse"), of = (l: number[], k: number) => l[Math.floor(h(k) * l.length)];
  const B: Building = { side: 0, a0: b.x0 - 9 + 9, a1: b.x1 - 9 + 9, n0: b.z0, d: b.z1 - b.z0, type: "wyndhouse", year: 1691 + Math.floor(h(1) * 140), floors: R.floors as number, model: Math.floor(h(2) * 1000), mat: "brick", wall: of(I.walls, 3), trim: of(I.trims, 4), accent: of(I.accents, 5), roof: of(I.roofs, 6), door: (b.x0 + b.x1) / 2, flank: ["gap", "gap"], shop: 0, done: [] };
  s.span(b.x0, 0, b.z0, b.x1, (R.plinth as number) + B.floors * 2.9, b.z1, B.wall); void CURB_H; void rnd;
}

export const RAVENWYND_TYPES: Record<string, BuildingType> = {
  wyndhouse: { draw: rvyPlain, years: [1691, 1840], width: [4.4, 6.6], depth: [7.5, 11], floors: [3, 4], mats: ["brick"], entries: RVY_STEP },
  esplanadefront: { draw: rvyPlain, years: [1764, 1818], width: [5, 8.4], depth: [9, 13], floors: [3, 3], mats: ["stone"], shop: "may", entries: RVY_STEP },
};
