// What the drawers of Ravensgate's buildings share (old.ts, homes.ts, grand.ts and works.ts): the colours
// each date built in, and the slate roof between raised party walls that divides every row in the town into bays. The page docs/histories/ravensgate.md
// gives the reasons. They draw with the kit in src_world/designs/ferry/ferry.ts, in its frame: p along the front with the door in the farther half, n in from the front wall's line and y up.
import type { Building } from "../../../src/streetbuild.ts";

// The colours a type is built and painted in: its walls, its stone or painted trim, its doors and shopfronts, and its roof.
interface RvnInk { walls: number[]; trims: number[]; accents: number[]; roofs: number[] }
// (Shopfronts are bottle green, oxblood, navy or black, because those paints hid the soot.)
export const RVN_SHOPS = [0x1f4a34, 0x5c1a1e, 0x1c2f55, 0x1f2023];
const RVN_SLATES = [0x4b515a, 0x434a53, 0x555b62];
export const RVN_TILES = [0x7a4a3a, 0x6b4438];
const RVN_DOORS = [...RVN_SHOPS, 0x4a2c20], RVN_LEAD = 0x7f888c, RVN_BOARDS = [0x4a2c20, 0x5e4030, 0x6e5240, 0x1f4a34];   // (the plank doors of the timber houses)
const rvnInks = (walls: number[], trims: number[], roofs = RVN_SLATES, accents = RVN_DOORS): RvnInk => ({ walls, trims, accents, roofs });
const RVN_PLASTER = [0xe8dcc0, 0xdfd0ae, 0xeee4cc], RVN_OAK = [0x3a2a20, 0x2f241d, 0x46342a], RVN_PLUM = [0x7e4a50, 0x744448, 0x885453, 0x6c4045], RVN_PALE = [0xcfc6b0, 0xc8bea6], RVN_STUCCO = [0xece2cc, 0xe4d8bc, 0xcfc3a8, 0xbdb299], RVN_YELLOW = [0xb89c66, 0xac905c, 0xbfa572], RVN_RED = [0x9c4030, 0x8f382c, 0xa64a36], RVN_SOOT = [0x5f4c40, 0x6b4a3e, 0x55483f];
export const RVN_INKS: Record<string, RvnInk> = {
  jettyhouse: rvnInks(RVN_PLASTER, RVN_OAK, RVN_TILES, RVN_BOARDS), shamblesshop: rvnInks(RVN_PLASTER, RVN_OAK, RVN_TILES, RVN_BOARDS), marketcross: rvnInks(RVN_PALE, RVN_OAK, RVN_TILES, RVN_BOARDS),
  wyndhouse: rvnInks(RVN_PLUM, [0xe8e2d2, 0xd9d0bc]), bowshop: rvnInks([0x7a4c48, 0x6f4542, 0x83544c, 0xd9ccb0], [0xeee8d8], RVN_SLATES, RVN_SHOPS), esplanadefront: rvnInks([0xd8d0bb], [0xe6dfcc], [0x4b515a]),
  stuccoterrace: rvnInks(RVN_STUCCO, [0xf2ecdc, 0xe8e0cc]), backtoback: rvnInks([0x7d5444, 0x6f4a3f], [0xcfc6b4]), yardterrace: rvnInks([...RVN_YELLOW, 0x9c5a40, 0x8f4e3a], [0xe6ddc6, 0xd8ccb0]),
  villa: rvnInks([...RVN_YELLOW, ...RVN_PALE, 0x9c5a40], [0xeee6d2]), modeldwelling: rvnInks(RVN_YELLOW, [0xa8483a, 0xe0d6bc]), mansionflats: rvnInks(RVN_RED, [0xeee4d0]),
  ginpalace: rvnInks([0x8f4e3a, 0xb89c66, 0xcfc3a8], [0xe6d9b8], RVN_SLATES, RVN_SHOPS), gothicchambers: rvnInks([0xb89c66, 0xac905c], [0xa0402f, 0xd9ceb4]), palazzobank: rvnInks(RVN_PALE, [0xddd4be]),
  coalexchange: rvnInks(RVN_PALE, [0xe0d8c4], [RVN_LEAD]), ironstore: rvnInks([0xd9d0bc, 0x3a4a44, 0x4a3436], [0xe8dfc8, 0xc8a45c], RVN_SLATES, RVN_SHOPS), terracottaclock: rvnInks([0xa8452f, 0x9c3c2c, 0xb35038], [0xc4684c, 0xd8b090]),
  glassarcade: rvnInks([0xd3c8b0, 0x9c5a40], [0xe8dfc8], [RVN_LEAD], RVN_SHOPS), hoistwarehouse: rvnInks(RVN_SOOT, [0xb8a684, 0x8a5040]), malthouse: rvnInks([...RVN_SOOT, 0x7d5444], [0xd8d0bc], [...RVN_TILES, ...RVN_SLATES]),
  boardschool: rvnInks([0xac905c, 0x94483a], [0xeee6d4], RVN_TILES), trainshed: rvnInks([0x9c5a40], [0xd8ccb0], [0x4b515a]),
};
export const rvnInk = (type: string) => RVN_INKS[type];
const rvnOld = (b: Building) => b.year < 1851;   // (built under the window tax, so it may have a window bricked up)
