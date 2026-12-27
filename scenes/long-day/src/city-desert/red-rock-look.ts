// Red Rock's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// The land is red earth, the houses are clay and cream, and the paintwork is teal. The last of the
// greens is the cottonwoods', which turn gold in autumn; the others are the junipers' (src_world/designs/dress/desert-red-rock.ts
// DRAW rrkTree).
export const RRK_LOOK: CityLook = {
  walls: {
    downtown: [0xd98a5c, 0xb8663f, 0xe8c79a, 0xc2734a, 0x9c4f35],
    commercial: [0xc45f3a, 0xe2a06c, 0x8f9a7a, 0xf0d6ac, 0xa84a30, 0xd9b04e],
    residential: [0xd08e66, 0xb8684a, 0xe6b886, 0xa85a40, 0xf0dcb8],
    industrial: [0xc08058, 0xa8623f, 0xd8a878],
  },
  gables: [0x8a4a34, 0x6f4232, 0xa35c3c], roofs: [0x9c6248, 0xb98a68, 0x7d4c3a],
  awnings: [0x1f8f8c, 0xe8b23c, 0xf0e2c0, 0x2a6f7a],
  grass: 0xb4583a, pavers: 0xc98a66, rock: 0xa8452a, townGround: 0xa85336,
  trees: { kinds: ["broad"], greens: [0x4a6b48, 0x5f7f52, 0x9ab84a], size: 1,
    seasons: { spring: [0x52754c, 0x688a56, 0xa4cc54], autumn: [0x4a6b48, 0x5f7a4e, 0xf0b02a], winter: [0x486048, 0x5a7050, 0xb08a52] } },
  weather: { overcast: 0.3, rain: 0.5, fog: 0 },
  street: { asphalt: 0x38302f, sidewalk: 0xc79a78, curb: 0xe0bd98, concrete: 0x9a7a66, pole: 0x4a3028, path: 0xd8a47c, trunk: 0x6a4a38, plaza: 0xcf9d78 },
  sky: 0x1464c4, backdropColor: 0x9a4a34, neon: 0.12,
  glow: (h) => h > 12 ? Math.min(0.8, Math.max(0, (h - 18) / 2)) : 0,   // (its lanterns and paintings come up from 18.0, before the sun is down)
};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "rrk" and then a capital.
export const RRK_FIELDS: Record<string, string[]> = {
  rrkTree: ["h", "r", "g", "pit"],      // a juniper, or a cottonwood (g 2)
  rrkSage: ["n"],
  rrkRock: ["r"],
  rrkHoodoo: ["h", "stand"],            // `stand`: it is on a pavement, where walkers go round it
  rrkWall: ["len", "pier"],             // a low wall, with a pier and its lantern at one end (-1 or 1), or at both (2)
  rrkFin: ["len", "h"],
  rrkSign: ["art"],                     // a trail sign, with a frame of the city's cell of the atlas
  rrkArt: ["kind"],
  rrkPanel: ["w", "h", "y", "kind"],    // a picture on a side wall, its foot y over the ground there
  rrkDock: ["L"],                       // what hangs on a stock dock's wall, in the dock's frame
  rrkBanner: ["c"],
  rrkLights: ["half"],
  rrkQuarry: ["kind"],
  rrkNarrows: ["len", "h"],
  rrkFront: ["w", "p"],                 // what hangs on a building of w m of front (src_world/designs/dress/desert-red-rock.ts RRK_HUNG): seven numbers a piece in `p`, its kind, a, e, y0, y1, o and v
};

// Balanced rocks, 49 to 57 m tall, where the truck's own driving has them large and ahead of it
// (tools/dress/desert-red-rock.ts has the rule, and keeps their feet clear). Those in the yards of the town
// have a narrow stem up to the roofs and a cap 30 m wide over them. The rest stand outside its edge
// streets, with a foot 25 m wide and a cap of 36 m.
export const RRK_SPIRES: [x: number, z: number][] = [[530, 461], [-324, 452], [548, 332], [-100, 548], [764, -436], [332, 460], [661, -218], [692, -564], [-635, -554], [335, -628], [468, -12], [-372, 764], [-84, 332], [-52, -748], [124, 684], [-332, -540], [-214, -518], [-309, -204], [-748, 20], [656, 654], [660, 212]];
// How many emblems its shops' signs have (src_world/designs/dress/desert-red-rock.ts RRK_EMBLEMS), and the colours of their boards.
export const RRK_SIGNS = 12, RRK_BOARDS = [0x5c3a28, 0x1f6f6c, 0x8a3a24, 0x34505f, 0x6f5a34];
