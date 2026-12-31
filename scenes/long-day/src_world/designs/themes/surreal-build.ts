// Otherwise's builders (themebuild.ts ThemeBuild): what it draws in place of the shared builders' pieces. Its buildings are recipes of
// their own (designs/surreal/), so little is left for the shared ones to draw.
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { hash2 } from "../../../src/rng.ts";
import { SURREAL_SAND } from "../../../src/city-surreal/surreal-style.ts";
import { SURREAL_PIECES } from "../../../src/city-surreal/surreal-street.ts";
import { SURREAL_FLAGS, SURREAL_SETTS, surrealMaterials } from "../../../src/city-surreal/surreal-walls.ts";
import { seasonGround } from "../../../src/climate.ts";
import { DC } from "../../../src/decor.ts";

// These are the street's colours, laid over palette.ts C while the town is built: dark setts, pale flags and black iron.
const SURREAL_COLOURS = { asphalt: 0x4f4d4c, sidewalk: 0xbdb29a, curb: 0xa89d86, white: 0xe6dfcc, yellow: 0xd8c48c, pole: 0x23262a, lampHead: 0xffd890,
  pavers: 0xc9bea4, plaza: 0xcfc4aa, path: 0xc8b88e, concrete: 0xb6ab94 };
export const SURREAL_BUILD: ThemeBuild = {
  ...SURREAL_PIECES,
  paving: { road: SURREAL_SETTS, walk: SURREAL_FLAGS, own: true, plaza: SURREAL_FLAGS },
  chunkMaterials: surrealMaterials,
  street: SURREAL_COLOURS,
  noCloses: true,
  // (The plain is bare sand in two tones, in large soft patches, in the season's shade.)
  outskirtCell(ground, x, z, wx, wz, seed) {
    const c = SURREAL_SAND[hash2(Math.floor(wx / 48), Math.floor(wz / 48), seed, 0x5a) < 0.55 ? 0 : 1], k = DC.plan?.climate;
    ground.box(x + 6, -0.16, z + 6, 12, 0.1, 12, k ? seasonGround(c, k) : c);
  },
};
