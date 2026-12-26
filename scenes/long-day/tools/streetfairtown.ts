// Futura's own rules for tools/streethistory.ts (docs/histories/futura.md): its zones, laws and booms, its Circle of Nations and its Colour Wheel.
import type { CBlock } from "../src/citygraph.ts";
import type { Building } from "../src/streetbuild.ts";
import type { Town } from "./streettowns.ts";
import { sbModel } from "../src/streetblocks.ts";
import { fairAccent, fairOut } from "../src/city-fair/fair-wheel.ts";
import { lerpColor, shade } from "../src/colour.ts";

// The Circle of Nations: the blocks round the circus, and the next ones to the east and west along Unity Street.
const FN_CIRCLE = [-231, 189, 130, 75];
export const fnCircle = (x: number, z: number) => Math.abs(x - FN_CIRCLE[0]) < FN_CIRCLE[2] && Math.abs(z - FN_CIRCLE[1]) < FN_CIRCLE[3];
// The demonstration houses, which stand one to a side of a block, over the western half of the town.
const FN_SHOWN = ["steelhouse", "masthouse", "trianglehome"], FN_WEST = 0;
// The types of which a side of a block takes one, and those of which the whole block does.
const FN_SIDE = ["saucerdiner", "tentmarket", "gardendome", "plugtower"], FN_BLOCK = ["pylonsign", "windtower"];

export const FUTURA_TOWN: Town = {
  entries: true, founded: 1947, growth: 1.8, tract: 3.4, lots: [14, 19], least: 11,
  plots: { downtown: [20, 32], shops: [12, 21], backstreet: [16, 26] }, through: 0.1, widest: 40, slim: 0.75, flats: 1.6,
  // (The Globe Rule of 1961 keeps shops at three storeys and houses at two; the Needle Rule of 1964 keeps the towers under 58 m, which is fourteen storeys and a crown.)
  high: (zone, year, core) => {
    if (zone === "houses") return 2;
    if (zone === "flats") return year < 1961 ? 3 : year < 1980 ? 8 : 6;
    if (zone === "shops" || zone === "backstreet") return year < 1961 ? 2 : 3;
    return Math.round(year < 1961 ? 3 + 2 * core : 5 + 9 * core);
  },
  booms: [
    { from: 1946, to: 1956, zones: { houses: 0.3, flats: 0.1, shops: 0.16, backstreet: 0.1, downtown: 0.1 }, join: { flats: 0.3, shops: 0.1, backstreet: 0.3, downtown: 0.4 } },
    { from: 1958, to: 1966, zones: { houses: 0.4, flats: 0.3, shops: 0.5, backstreet: 0.46, downtown: 0.6 }, join: { flats: 0.4, shops: 0.15, backstreet: 0.35, downtown: 0.4 } },
    { from: 1967, to: 1978, zones: { houses: 0.14, flats: 0.4, shops: 0.2, backstreet: 0.2, downtown: 0.24 }, join: { flats: 0.5, shops: 0.2, backstreet: 0.35, downtown: 0.4 } },
    { from: 1984, to: 2019, zones: { houses: 0.18, flats: 0.2, shops: 0.18, backstreet: 0.2, downtown: 0.2 }, join: { flats: 0.4, shops: 0.2, backstreet: 0.35, downtown: 0.4 } },
  ],
  rows: 0, lone: 0.8,
  mix: {
    houses: { steelhouse: 12, masthouse: 11, trianglehome: 6, pedestalhouse: 12, fairbutterfly: 14, roomstack: 7, gardendome: 7, sunsailhouse: 8 },
    flats: { ribbonslab: 11, roomstack: 13, pedestalhouse: 3, fairbutterfly: 3, trianglehome: 1, sunsailhouse: 5, gardendome: 3, windtower: 3 },
    shops: { streamlineshop: 9, foldroofshop: 14, saucerdiner: 7, tentmarket: 9, ribbonslab: 4, sunsailhouse: 7, gardendome: 4 },
    backstreet: { vaultworks: 14, foldroofshop: 3, tentmarket: 4, sunsailhouse: 5, streamlineshop: 2 },
    downtown: { ribbonslab: 9, saucertower: 20, pylonsign: 7, plugtower: 16, roomstack: 4, windtower: 10 },
  },
  empty: { houses: ["open", 0.06], flats: ["open", 0.05], shops: ["open", 0.03], backstreet: ["open", 0.05], downtown: ["open", 0.03] },
  quarter: {
    at: fnCircle, part: { shops: 1, houses: 1 }, first: 1935, spare: 0.1, plots: [12, 18], high: () => 3,
    mix: { nationhall: 16, streamlineshop: 5, foldroofshop: 2, sunsailhouse: 1 }, homes: { nationhall: 16, streamlineshop: 1.4, fairbutterfly: 1.5, sunsailhouse: 1 },
    paints: { stucco: [[2100, { walls: [0xd9604a, 0x2f86a0, 0xe6ab3e, 0x4f9a72, 0xc2506e, 0x4766a4, 0xe58a58, 0x2f9c98, 0x9a5a94, 0xd8c04a], trims: [0xf8f2e2, 0xf4e6c4, 0xf0ece4] }]] },
    accents: [0xf2c23a, 0xd8483a, 0x2f6fb0, 0x2f8a5a, 0xf8f0dc, 0x26346a],
  },
  accents: [0xf1efe8],   // (the Colour Wheel paints them: finish)
  trades: { frAutomat: "foldroofshop", frSaucerDiner: "saucerdiner", frHiFiShop: "foldroofshop", frFurnitureShowroom: "foldroofshop", frSouvenirShop: "streamlineshop", frSupermarket: "tentmarket", frPavilion: "pylonsign", frPicturephone: "ribbonslab", frApartments: "roomstack" },
  roofs: [[2100, [0xd8dce0, 0xe4e4de, 0xc8ccd0]]],
  paints: {
    metal: [[1958, { walls: [0xbfe3cf, 0xf4e6a6, 0xb9d6ea, 0xe6ecee, 0xf0c8b8], trims: [0xf8f6f0] }], [2100, { walls: [0xe6ecef, 0xf4f3ee], trims: [0xf8f6f0] }]],
    stucco: [[2100, { walls: [0xf4ead2, 0xe8d4b4, 0xd8e4dc, 0xf0d8c8], trims: [0xf8f6f0, 0xe8ecec] }]],
    concrete: [[2100, { walls: [0xf8f6f0, 0xf4f1e8, 0xeef0f0, 0xe6ecef], trims: [0xf8f6f0, 0xe6ecef] }]],
    glass: [[2100, { walls: [0xf4f6f4, 0xe6ecef, 0xdce8ea], trims: [0xf8f6f0] }]],
  },
  // (Doors moved along their fronts, clear of a post at the kerb.)
  ways: { "-8,-3,2": 1.3, "7,-8,0": 0.7, "2,4,2": 0.7, "2,5,2": -1.2 },
  sliver: 8, circus: true, shade: 800, gardens: true, wide: true, forecourt: [0.4, 1.8],
  weigh: (type, B, side, stood, ring) => {
    if (ring) return type === "nationhall" ? 1 : 0;
    if (FN_SHOWN.includes(type)) return FN_SHOWN.some((t) => stood.has(t + side)) ? 0 : B.cx < FN_WEST ? 2 : 0.25;
    if (FN_SIDE.includes(type)) return stood.has(type + side) ? 0 : 1;
    if (FN_BLOCK.includes(type)) return stood.has(type) ? 0 : 1;
    return 1;
  },
  finish: (B, built) => fnFinish(B, built),
};
// The Colour Wheel on a block's buildings, whose walls also darken a little on the way out, and the flags of the Circle's households.
// Its pavilions take their eight designs in turn, so none stands beside its like.
let fnHalls = 0;
function fnFinish(B: CBlock, built: Building[]) {
  for (const b of built) if (b.type === "nationhall") { const want = fnHalls++ % 8; for (let k = 0; k < 200 && sbModel(b).Mi(0, 8) !== want; k++) b.model = (b.model + 1) % 1000; }
  if (fnCircle(B.cx, B.cz)) { for (const b of built) if (b.floors) b.done = [...b.done, "flag"]; return; }
  const hue = fairAccent(B.cx, B.cz), out = fairOut(B.cx, B.cz);
  for (const b of built) if (b.floors) {
    b.accent = shade(hue, [1, 0.94, 1.05][b.model % 3]); b.wall = lerpColor(b.wall, shade(hue, 0.9), 0.09 * out * out); b.trim = lerpColor(b.trim, hue, 0.3 * out);
  }
}
