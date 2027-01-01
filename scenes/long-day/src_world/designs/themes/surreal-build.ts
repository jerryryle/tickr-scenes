// Otherwise's builders (themebuild.ts ThemeBuild): what it draws in place of the shared builders' pieces. Its buildings are recipes of
// their own (designs/surreal/), so little is left for the shared ones to draw.
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { hash2 } from "../../../src/rng.ts";
import { SURREAL_SAND } from "../../../src/city-surreal/surreal-style.ts";
import { SURREAL_PIECES } from "../../../src/city-surreal/surreal-street.ts";
import { SURREAL_FLAGS, SURREAL_SETTS, surrealMaterials } from "../../../src/city-surreal/surreal-walls.ts";
import { seasonGround } from "../../../src/climate.ts";
import { DC } from "../../../src/decor.ts";
import { KERB, STREET } from "../../../src/grid.ts";
import { STREET_INK } from "../../../src/city-surreal/marvel-street.ts";

// These are the street's colours, laid over palette.ts C while the town is built: the marvel streets' setts, flags and kerbs, and black iron.
const SURREAL_COLOURS = { asphalt: STREET_INK.road, sidewalk: STREET_INK.flag, curb: STREET_INK.kerb, white: 0xe6dfcc, yellow: 0xd8c48c, pole: 0x23262a, lampHead: 0xffd890,
  pavers: 0xc9bea4, plaza: 0xcfc4aa, path: 0xc8b88e, concrete: 0xb6ab94 };
export const SURREAL_BUILD: ThemeBuild = {
  ...SURREAL_PIECES,
  paving: { road: SURREAL_SETTS, walk: SURREAL_FLAGS, own: true, plaza: SURREAL_FLAGS },
  chunkMaterials: surrealMaterials,
  street: SURREAL_COLOURS,
  noCloses: true,
  // (The road is the same as a marvel street's, marvel-street.ts drawRoad: setts with a darker gutter along each kerb and no painted lines.)
  streetKerbs(c) { for (const v of [KERB, STREET - KERB - 0.45]) c.flat(c.a0, c.a1, v, v + 0.45, 0.004, STREET_INK.gutter); },
  centreLine() {},
  oneWay() {},
  // Its crossings are two rows of pale flags laid across the setts.
  crossings(c) {
    for (const c0 of [c.a0 + 0.8, c.a1 - 2.8]) for (const [u0, u1] of [[c0, c0 + 0.99], [c0 + 1.01, c0 + 2]]) c.flat(u0, u1, KERB + 0.45, STREET - KERB - 0.45, 0.006, STREET_INK.flag);
  },
  // (The plain is bare sand in two tones, in large soft patches, in the season's shade. Its cells have no sides, whose darker lines would twinkle through the seams.)
  outskirtCell(ground, x, z, wx, wz, seed) {
    const c = SURREAL_SAND[hash2(Math.floor(wx / 48), Math.floor(wz / 48), seed, 0x5a) < 0.55 ? 0 : 1], k = DC.plan?.climate;
    ground.boxTop(x + 6, -0.16, z + 6, 12, 0.1, 12, k ? seasonGround(c, k) : c);
  },
};
