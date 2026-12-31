// What the season does to Otherwise's streets, for the town and its marvels alike, so that a marvel's two ends look like the streets they join. The trees'
// leaves turn, and in a snowy winter the lots and the roofs are white. The roads and the pavements are cleared.
import { BARE, SNOW } from "../climate.ts";
import { lerpColor } from "../colour.ts";
import { DC } from "../decor.ts";

const LEAF_GREEN = [0x5d6a50, 0x4f5d48, 0x78836a], LEAF_RUSSET = [0x7d5238, 0x6d4631, 0x97704f], LEAF_DRY = [0x6a5644, 0x5c4a3b, 0x84705a];   // a leaf's lighter half, its darker half and its edge
// A leaf's colours, by the colour that the season gives a tree: green, russet in the autumn, and brown and dry in the winter. (The spring's pink blossom is green here.)
export const leafInks = (color: number) => BARE.includes(color) ? LEAF_DRY : (color >> 16) > ((color >> 8) & 255) + 16 && (color & 255) < 0x60 ? LEAF_RUSSET : LEAF_GREEN;
// The same for the trees of the visit's season.
export const seasonLeaf = () => leafInks(DC.plan?.style.trees.greens[0] ?? LEAF_GREEN[0]);
// The colour of open ground, which snow lies on.
export const seasonLot = (color: number) => DC.plan?.climate?.snowCover ? lerpColor(color, SNOW, 0.8) : color;
