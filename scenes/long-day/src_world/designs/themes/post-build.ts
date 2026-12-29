// Overpost's builders (themebuild.ts ThemeBuild): what it draws in place of the shared builders' pieces. Its buildings and decks are
// recipes of their own (designs/post/), so little is left for the shared ones to draw.
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { DC } from "../../../src/decor.ts";
import { keepPaintedLeaf } from "../../../src/doors.ts";
import { BLOCK } from "../../../src/grid.ts";
import { PO } from "../../../src/city-post/post-tiles.ts";
import { postMaterials } from "../../../src/city-post/post-walls.ts";
import { POST_NAME_BOARD } from "../post/boards.ts";
import { POST_DRAWS } from "../post/deck.ts";

const POB_STREET = { asphalt: 0x4a4652, sidewalk: 0xdcc8a0, curb: 0xf0dfb8, white: 0xf0dfb8, yellow: 0xf2b632, pole: 0x3a3a48, lampHead: 0xffe0a0, pavers: 0xdcc8a0, plaza: 0xe6d3ac, path: 0xd8c090, concrete: 0xb5a07c };
export const POST_BUILD: ThemeBuild = {
  street: POB_STREET,
  chunkMaterials(lamp) { const m = postMaterials(); return { ground: m.ground, solid: m.solid, lamp }; },
  // (Every building draws its own delivery entrance, designs/post/post.ts poEntrance, and its door's leaf is kept as drawn, for when it opens.)
  kerbDoor(s, d) { keepPaintedLeaf(s, d, DC.cx * BLOCK, DC.cz * BLOCK, (t) => t >= 0 && t % 64 === PO.FLAP, postMaterials().ground); return true; },
  nameBoard: POST_NAME_BOARD,
  furniture: "bare",
  draws: POST_DRAWS,
};
