// Overpost's builders (themebuild.ts ThemeBuild): what it draws in place of the shared builders' pieces. Its buildings and decks are
// recipes of their own (designs/post/), so little is left for the shared ones to draw.
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { postMaterials } from "../../../src/city-post/post-walls.ts";
import { POST_DRAWS } from "../post/deck.ts";

const POB_STREET = { asphalt: 0x4a4652, sidewalk: 0xdcc8a0, curb: 0xf0dfb8, white: 0xf0dfb8, yellow: 0xf2b632, pole: 0x3a3a48, lampHead: 0xffe0a0, pavers: 0xdcc8a0, plaza: 0xe6d3ac, path: 0xd8c090, concrete: 0xb5a07c };
export const POST_BUILD: ThemeBuild = {
  street: POB_STREET,
  chunkMaterials(lamp) { const m = postMaterials(); return { ground: m.ground, solid: m.solid, lamp }; },
  // (Every building draws its own delivery entrance: designs/post/post.ts poEntrance.)
  kerbDoor: () => true,
  furniture: "bare",
  draws: POST_DRAWS,
};
