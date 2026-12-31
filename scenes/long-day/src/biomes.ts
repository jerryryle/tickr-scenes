// The countryside's looks: each style's biome, each biome's ground, trees and features, the
// country's palette, and the trees drawn on the land. The road's land (countryworld.ts) and the
// countryside round a city (city.ts) share them, so they live apart from both.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import { shade } from "./colour.ts";
import { BARE, SNOW } from "./climate.ts";
import type { TreeKind, StyleId } from "./styles.ts";
import type { BiomeId } from "./country.ts";
import { whimsyTree } from "./city-whimsy/whimsy-buildings-town.ts";

export const BIOME_OF: Record<StyleId, BiomeId> = { coastal: "coastal", metro: "forest", desert: "desert", brick: "farmland", mainstreet: "prairie", port: "wetlands", whimsy: "whimsy", victorian: "farmland", sketch: "prairie", popup: "farmland", fair: "farmland", scifi: "farmland", putty: "farmland", surreal: "plain" };

export interface BiomeLook {
  ground: number; ground2: number; trees: (TreeKind | "cactus" | "shrub" | "cypress")[]; greens: number[];
  density: number; rocks: number; fields?: number[]; fence?: boolean; water?: boolean; ponds?: boolean;
  turbines?: boolean; pylons?: boolean; barns?: boolean; cows?: boolean;
}
export const BIOMES: Record<BiomeId, BiomeLook> = {
  coastal: { ground: 0x6f9a48, ground2: 0xb9a85e, trees: ["cypress", "cypress", "broad", "shrub"], greens: [0x2f6a34, 0x3c7a46], density: 0.35, rocks: 0.15, water: true },
  forest: { ground: 0x3f7a3a, ground2: 0x4f8a3c, trees: ["conifer", "conifer", "conifer", "broad"], greens: [0x24592c, 0x2f6a30, 0x3c7a3a], density: 4.5, rocks: 0.2 },
  desert: { ground: 0xd4ac74, ground2: 0xc89a62, trees: ["cactus", "shrub", "shrub", "cactus"], greens: [0x5a7a3a, 0x6a8a44], density: 0.35, rocks: 0.6 },
  farmland: { ground: 0x6e9e44, ground2: 0x5d8a36, trees: ["broad", "broad", "conifer"], greens: [0x2f7d32, 0x3c7a46], density: 0.2, rocks: 0.05,
    fields: [0x8fb34a, 0x5d8a36, 0xd6bf66, 0x7a5a3a, 0x9ac05a], fence: true, barns: true },
  prairie: { ground: 0xb0b25c, ground2: 0x9aa64e, trees: ["broad", "shrub"], greens: [0x4f7a34, 0x5a8a3a], density: 0.12, rocks: 0.1, fence: true, turbines: true, cows: true },
  wetlands: { ground: 0x5a8a50, ground2: 0x6a9a58, trees: ["broad", "shrub", "shrub", "conifer"], greens: [0x3c6a3c, 0x4a7a40], density: 0.4, rocks: 0.05, ponds: true, pylons: true },
  // The whimsy city's country is rolling hills in bands of lime, mint, butter and pink, dotted
  // with tuft trees, pancake trees and topiary (whimsy-buildings-town.ts).
  whimsy: { ground: 0x98dc62, ground2: 0x6fd38a, trees: ["tuft", "tuft", "pancake", "spiral"], greens: [0xff7fb5, 0xff9a2e, 0xf2c230, 0x9a6cf0, 0x6fe0e8], density: 0.6, rocks: 0,
    fields: [0xa6e05a, 0x5fcf8a, 0xf3e07a, 0x5fcf8a, 0xff9fc0] },
  // Otherwise's plain is pale sand with hardly a thing on it (docs/histories/otherwise.md, "On the plain").
  plain: { ground: 0xe6d6b0, ground2: 0xdfcda4, trees: ["shrub"], greens: [0x6b6a44, 0x5a6342], density: 0.03, rocks: 0.04 },
};
export const CW = { asphalt: 0x34353a, shoulder: 0x7a776c, white: 0xe8e8e0, yellow: 0xf2c200, pole: 0x6b5a44, metal: 0x8d9296, dark: 0x1e2124,
  water: 0x2f78b8, sand: 0xd9c89a, rock: 0x8a8070, concrete: 0xa8a49a, green: 0x1e6b3a, red: 0xc0392b, ryder: 0xce1126, orange: 0xe8701a, wood: 0x8a5a34, trunk: 0x5a4030,
  macadam: 0x6e665a };

// A tree (or cactus or shrub) of a biome's kind, on the ground at (x, z): the road's land and the
// countryside round a city (city.ts) share it.
// (`near`: the undersides of the crowns of trees close by, kept clear of. Returns its own.)
// (`snow`: the land is under snow, and the evergreens' boughs carry it: snowConifer.)
export function landTree(s: Batch, x: number, z: number, kind: string, green: number, rnd: Rand, near: number[] = [], snow = false): number {
  const base = s.dy;   // (raised to the land's height there)
  // (Its size a little by where it stands too: neighbours that came out the same size, as in a
  // row planted from one stream, had their boughs' undersides in one plane, and flickered.)
  let k = 0.8 + rnd() * 0.6 + (Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) * 0.03;
  // (The underside of its crown, by kind, kept clear of its neighbours'.)
  const under = (k: number) => kind === "conifer" ? 0.85 * k : kind === "cypress" ? 2.19 * k : kind === "broad" ? 1.5 * k : kind === "palm" ? 6.2 * k - 0.49 : 0.4 * k;
  for (let n = 0; n < 8 && near.some((q) => Math.abs(q - base - under(k)) < 0.006); n++) k += 0.013;
  if (BARE.includes(green) && (kind === "broad" || kind === "cypress" || kind === "palm" || kind === "shrub")) {
    if (kind === "shrub") s.ico(x, 0.35 * k, z, 0.7 * k, 0x6e5a48, 0.6, rnd() * 6); else bareTree(s, x, 0, z, 4.6 * k, rnd() * 6);
    return base + under(k);
  }
  if (kind === "tuft" || kind === "pancake" || kind === "spiral" || kind === "droop") { whimsyTree(s, kind, x, 0, z, 6 * k, 1.7 * k, green); return base + 0.4 * k; }
  switch (kind) {
    case "conifer":
      s.cyl(x, 0.6 * k, z, 0.2 * k, 1.2 * k, CW.trunk, 5);
      if (snow) snowConifer(s, x, z, k, green);
      else s.cone(x, 3.6 * k, z, 1.7 * k, 5.5 * k, green, 7, 0, x * 1.7 + z);   // (turned its own way: two alike side by side could share a plane, which flickers)
      break;
    case "cypress":
      s.cyl(x, 1 * k, z, 0.25 * k, 2 * k, CW.trunk, 5); s.ico(x, 3.4 * k, z, 2.2 * k, green, 0.55, rnd() * 6); s.ico(x + 0.8, 3.0 * k, z, 1.6 * k, shade(green, 1.1), 0.5, rnd() * 6);
      if (snow) s.ico(x, 4.05 * k, z, 1.35 * k, SNOW, 0.35, x * 1.7 + z);   // (snow on its crown)
      break;
    case "broad": s.cyl(x, 1.2 * k, z, 0.22 * k, 2.4 * k, CW.trunk, 5); s.ico(x, 3.3 * k, z, 1.8 * k, green, 1, rnd() * 6); break;
    case "palm": s.cyl(x, 3 * k, z, 0.2, 6 * k, CW.trunk, 5); s.ico(x, 6.2 * k, z, 1.4, green, 0.35); break;
    case "cactus": {
      s.cyl(x, 1.6 * k, z, 0.3 * k, 3.2 * k, green, 6);
      if (rnd() < 0.8) { s.box(x + 0.6 * k, 1.5 * k, z, 0.9 * k, 0.4 * k, 0.4 * k, green); s.cyl(x + 1.0 * k, 2.1 * k, z, 0.22 * k, 1.2 * k, green, 6); }
      if (rnd() < 0.6) { s.box(x - 0.55 * k, 1.9 * k, z, 0.8 * k, 0.35 * k, 0.35 * k, green); s.cyl(x - 0.9 * k, 2.4 * k, z, 0.2 * k, 1.0 * k, green, 6); }
      break;
    }
    case "shrub": s.ico(x, 0.4 * k, z, 0.8 * k, shade(green, 0.9 + rnd() * 0.3), 0.7, rnd() * 6); break;
  }
  return base + under(k);
}
// A conifer under snow, the size of landTree's (k): its cone as ever, and over its top
// SNOW_CAP of it a cap of snow a little wider than the boughs, as the city's conifers wear
// (citykit.ts conifer).
const SNOW_CAP = 0.45;
function snowConifer(s: Batch, x: number, z: number, k: number, green: number) {
  const turn = x * 1.7 + z, y0 = 0.85 * k, H = 5.5 * k, R = 1.7 * k;
  s.cone(x, y0 + H / 2, z, R, H, green, 7, 0, turn);
  s.cone(x, y0 + H * (1 - SNOW_CAP / 2), z, R * SNOW_CAP * 1.19, H * SNOW_CAP, SNOW, 7, 0, turn);
}
// A leafless tree (a snowy winter): a trunk forking into a few branches angled up and out.
export function bareTree(s: Batch, x: number, y: number, z: number, h: number, seed: number) {
  const bark = 0x5a4636, twig = 0x6e5a48;
  s.cyl(x, y + h * 0.35, z, 0.15, h * 0.7, bark, 5);
  for (let k = 0; k < 5; k++) {
    const a = seed + k * 1.257, up = 0.55 + 0.25 * ((k * 7) % 3) / 2, L = h * (0.32 + 0.06 * (k % 3));
    const bx = x + Math.cos(a) * L * 0.35, bz = z + Math.sin(a) * L * 0.35, by = y + h * (0.5 + 0.08 * (k % 3)) + Math.sin(up) * L * 0.35;
    s.boxR(bx, by, bz, L, 0.09, 0.09, k % 2 ? bark : twig, 0, -a, up);
  }
  s.boxR(x, y + h * 0.82, z, 0.08, h * 0.32, 0.08, twig, 0.15, seed, 0.1);
}
