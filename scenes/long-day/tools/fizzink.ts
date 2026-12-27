// The colours of Fizzlebury's buildings (docs/histories/fizzlebury.md, "Fizzlebury's materials and colours"): two
// flat candy colours a building, a hat, and one more for its door and its one silly thing. The town's drafting tool
// (tools/fizzdraft.ts) and the viewer's street of them (tools/view/fizz.ts) both paint with them.
import { WH } from "../src/city-whimsy/whimsy-palette.ts";
import { WH_ACCENT, WH_BODY } from "../src/city-whimsy/whimsy-buildings-town.ts";
import { FIZZDREAM_DOORS } from "../src_world/designs/fizz/dreams.ts";
import { FIZZHOUSE_DOORS } from "../src_world/designs/fizz/houses.ts";
import { FIZZTOWER_DOORS } from "../src_world/designs/fizz/towers.ts";
import { FIZZWORK_DOORS } from "../src_world/designs/fizz/works.ts";

export interface FizzInk { wall: number; trim: number; roof: number; accent: number }
const FI_WALLS = [WH_BODY.rose, WH_BODY.peach, WH_BODY.butter, WH_BODY.pistachio, WH_BODY.seafoam, WH_BODY.powder, WH_BODY.lilac, 0xff7466];
const FI_ACCENTS = [WH_ACCENT.red, WH_ACCENT.tangerine, WH_ACCENT.gold, WH_ACCENT.teal, WH_ACCENT.violet, WH_ACCENT.magenta, WH_ACCENT.navy];
// (The Stacking Feud's sides: Pockle's orange, and Twitchet's mint.)
export const FI_POCKLE = WH_BODY.peach, FI_TWITCHET = WH_BODY.seafoam, FI_FEUD = new Set(["quarreltower", "noddingpair"]);
const FI_CLOSE = (a: number, b: number) => [16, 8, 0].reduce((d, k) => d + Math.abs((a >> k & 255) - (b >> k & 255)), 0);
// `h(k)` is a building's k-th number in [0, 1), and `not` a wall it may not have (its neighbour's).
export function fizzInk(type: string, h: (k: number) => number, not = -1): FizzInk {
  const pick = (a: readonly number[], k: number) => a[Math.floor(h(k) * a.length)], walls = FI_WALLS.filter((c) => c !== not);
  let wall = pick(walls, 1), trim = h(2) < 0.35 ? WH.cream : pick(FI_WALLS.filter((c) => FI_CLOSE(c, wall) > 130), 3);
  if (type === "noddingpair") [wall, trim] = h(4) < 0.5 ? [FI_POCKLE, FI_TWITCHET] : [FI_TWITCHET, FI_POCKLE];
  if (type === "quarreltower") { wall = h(4) < 0.5 ? FI_POCKLE : FI_TWITCHET; if (wall === not) wall = wall === FI_POCKLE ? FI_TWITCHET : FI_POCKLE; trim = pick([WH.cream, WH_BODY.lilac, WH_BODY.powder, WH_BODY.butter], 3); }
  const roof = pick(FI_ACCENTS.filter((c) => FI_CLOSE(c, wall) > 150), 5), accent = pick(FI_ACCENTS.filter((c) => c !== roof && FI_CLOSE(c, trim) > 150), 6);
  return { wall, trim, roof, accent };
}
// Where a type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZ_DOORS: Record<string, number> = { tearhouse: 0.12, ...FIZZHOUSE_DOORS, ...FIZZDREAM_DOORS, ...FIZZTOWER_DOORS, ...FIZZWORK_DOORS };
