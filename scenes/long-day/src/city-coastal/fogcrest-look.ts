// Fogcrest's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

// A town of tall painted houses in deep colours with cream and gold trim, and ironwork in the red of its
// bridge. Its mist is thin: full fog, which would hide the houses, is made rare.
const fogEase = (h: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (h - a) / (b - a))); return u * u * (3 - 2 * u); };
export const FOG_LOOK: CityLook = {
  walls: {
    downtown: [0xd8b98a, 0x3f7f8c, 0xb8584a, 0xe2cfa4, 0x7a5a8c],
    commercial: [0xb8483c, 0x2f7f86, 0xdba23c, 0x7a4a80, 0x3f8f68, 0xd86a44],
    residential: [0x2a8a8c, 0xa8384e, 0xe0a536, 0x4464b4, 0x8a559c, 0x5f9450, 0xe07a66],
    industrial: [0x8c3440, 0x2a7478, 0xc8963c],
  },
  roofs: [0x3d424b, 0x4d3a3f, 0x46545a], gables: [0x3d424b, 0x55343f, 0x2a5a5c, 0x7a3040],
  awnings: [0x9c2438, 0x1f6f70, 0xf0e2c0, 0xd8a53a],
  trees: { kinds: ["broad", "conifer", "conifer"], greens: [0x3f8050, 0x24603f, 0x3a8a94], seasons: { spring: [0xe89ac0, 0x24603f, 0x58a060], autumn: [0xd8702c, 0x24603f, 0xc0384a] } },
  grass: 0x4f9450, pavers: 0xa39aa0,
  sky: 0x3f86d0, backdropColor: 0x6f8fa8, neon: 0, fireEscapes: false,
  weather: { fog: 0.4, rain: 0.6, storm: 0.5 },
  mist: (h) => 0.2 * Math.max(fogEase(h, 4.5, 5.3) * (1 - fogEase(h, 9, 9.8)), fogEase(h, 17, 17.8) * (1 - fogEase(h, 20.6, 21.4))) + 0.08 * Math.max(fogEase(h, 20.6, 21.4), 1 - fogEase(h, 4.5, 5.3)),
  street: { pole: 0x7a2a20, sidewalk: 0xb6aca8, curb: 0xe6ddd0 },
};

// Where its landmarks stand, [x, z, turn]: its dressing script clears the trees from round them.
export const FOG_AT = {
  bridge: [-51, 339, 0] as [number, number, number], hall: [-134.5, -291.5, 0] as [number, number, number],
  mast: [-81, -139, 0] as [number, number, number], horn: [101, 403, Math.PI] as [number, number, number],
  octopus: [-169, 638, 0.4] as [number, number, number], round: [41, -319, 0] as [number, number, number],
  jelly: [[-21, -262], [39, -262], [-51, -231], [9, -350], [-51, 580], [-110, 600], [300, 655], [480, 590], [-180, -700], [9, -600]],
};

// The rows of shops, by the x of their frames, in the chunks whose stock buildings take all the
// triangles that trim may have (contents.ts TRIM_FULL). Their fronts are recipes of the city's own.
export const FOG_FULL = [145.79, 501.63, 144.43, -318.03, 140.45, -291, 149.83, -575.11, 137.31, -167.62, -209.92, 547.11, 559.11];

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "fog" and then a capital.
export const FOG_FIELDS: Record<string, string[]> = {
  fogSide: ["w", "top", "use"],      // the side wall of a corner building on its other street: its width, its height, and whose front it wears
  fogShoal: ["half", "c"],           // paper fish and whales on a string across a street
  fogPortal: ["half"],               // a small red bridge's tower over a street, its cables strung with bulbs
  fogTub: ["c"],                     // a tub of hydrangeas and a globe lamp on the pavement
  fogWalk: ["f"],                    // a picture set in the pavement
  fogGarden: ["n", "c"],             // hydrangeas behind a red railing, n m long
  fogTopiary: ["c"],                 // a hedge clipped into a whale
  fogRoof: ["what", "y"],            // a thing on a flat roof, y m up
  fogBridge: ["side"],               // a side of the red bridge's deck
  fogHall: [],                       // the glasshouse's garden
  fogRound: [],                      // the carousel's pavilion
  fogMast: ["r"],                    // flowers round the foot of a landmark r m across
};
