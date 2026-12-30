// Overpost's builders (themebuild.ts ThemeBuild): what it draws in place of the shared builders' pieces. Its buildings and decks are
// recipes of their own (designs/scifi/), so little is left for the shared ones to draw.
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { DC } from "../../../src/decor.ts";
import { keepPaintedLeaf } from "../../../src/doors.ts";
import { BLOCK } from "../../../src/grid.ts";
import { PO } from "../../../src/city-scifi/scifi-tiles.ts";
import { scifiMaterials } from "../../../src/city-scifi/scifi-walls.ts";
import { SCIFI_NAME_BOARD } from "../scifi/boards.ts";
import { SCIFI_DRAWS } from "../scifi/deck.ts";

const POB_STREET = { asphalt: 0x4a4652, sidewalk: 0xdcc8a0, curb: 0xf0dfb8, white: 0xf0dfb8, yellow: 0xf2b632, pole: 0x3a3a48, lampHead: 0xffe0a0, pavers: 0xdcc8a0, plaza: 0xe6d3ac, path: 0xd8c090, concrete: 0xb5a07c };
export const SCIFI_BUILD: ThemeBuild = {
  street: POB_STREET,
  chunkMaterials(lamp) { const m = scifiMaterials(); return { ground: m.ground, solid: m.solid, lamp }; },
  // (Every building draws its own delivery entrance, designs/scifi/scifi.ts poEntrance, and its door's leaf is kept as drawn, for when it opens.)
  kerbDoor(s, d) { keepPaintedLeaf(s, d, DC.cx * BLOCK, DC.cz * BLOCK, (t) => t >= 0 && t % 64 === PO.FLAP, scifiMaterials().ground); return true; },
  nameBoard: SCIFI_NAME_BOARD,
  furniture: "bare",
  draws: SCIFI_DRAWS,
};
