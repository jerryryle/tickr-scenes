// Overpost's builders (themebuild.ts ThemeBuild): what it draws in place of the shared builders' pieces. Its buildings and decks are
// recipes of their own (designs/scifi/), so little is left for the shared ones to draw.
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { DC } from "../../../src/decor.ts";
import { keepPaintedLeaf } from "../../../src/doors.ts";
import { BLOCK } from "../../../src/grid.ts";
import { PO_LOOK } from "../../../src/city-scifi/scifi-palette.ts";
import { PO } from "../../../src/city-scifi/scifi-tiles.ts";
import { scifiMaterials } from "../../../src/city-scifi/scifi-walls.ts";
import { SCIFI_NAME_BOARD } from "../scifi/boards.ts";
import { SCIFI_DRAWS } from "../scifi/deck.ts";

const POB_STREET = { asphalt: PO_LOOK.c.iron, sidewalk: PO_LOOK.pave, curb: PO_LOOK.pale, white: PO_LOOK.pale, yellow: PO_LOOK.accentB, pole: PO_LOOK.c.iron, lampHead: PO_LOOK.lamp, pavers: PO_LOOK.pave, plaza: PO_LOOK.pave, path: PO_LOOK.paves[4], concrete: PO_LOOK.c.stone };
export const SCIFI_BUILD: ThemeBuild = {
  street: POB_STREET,
  chunkMaterials(lamp) { const m = scifiMaterials(); return { ground: m.ground, solid: m.solid, lamp }; },
  // (Every building draws its own delivery entrance, designs/scifi/scifi.ts poEntrance, and its door's leaf is kept as drawn, for when it opens.)
  kerbDoor(s, d) { keepPaintedLeaf(s, d, DC.cx * BLOCK, DC.cz * BLOCK, (t) => t >= 0 && t % 64 === PO.FLAP, scifiMaterials().ground); return true; },
  nameBoard: SCIFI_NAME_BOARD,
  furniture: "bare",
  draws: SCIFI_DRAWS,
};
