// The palette the city builders draw with, and the style of the city being built. The chunk
// builder (city.ts cityBatches) sets both with setCityStyle before it builds a chunk. They live
// apart from city.ts so that the street dressing (decor.ts) can read them without importing it.
import { STYLES } from "./styles.ts";
import type { CityStyle } from "./styles.ts";
import type { ThemeBuild } from "./themebuild.ts";

// ---- palette (sRGB; LED-friendly, saturated but not neon) ---------------------------------
// A yard's shipping containers take these colours (tools/ruleblocks.ts). A themed city may repaint
// each by its place in the list (city-fair/fair-build.ts).
export const CONTAINER_COLORS = [0x9b2f24, 0x2f5d8a, 0x3f7a4a, 0xc78a2c, 0x6d6f73, 0x8a4f2a];
export const C = {
  asphalt: 0x2e2f33, sidewalk: 0xb0ada2, curb: 0xd4d1c6, white: 0xe8e8e0, yellow: 0xf2c200,
  pavers: 0x9e978a, plaza: 0xb9b2a2, grass: 0x4f8a3a, parkGrass: 0x4c9a3c, concrete: 0x77766f,
  path: 0xcdbf9a, water: 0x2f7fbf, roof: 0x55585c, roofLight: 0x75787a, metal: 0x8d9296,
  pole: 0x3a3d40, lampHead: 0xdedbd0, trunk: 0x5a4030, dark: 0x1e2124,
};
// The city being built (set by the chunk builder; building is synchronous, so the district
// builders read their palettes, trees and sign batches from here rather than threading them).
export let CS: CityStyle = STYLES.coastal;
// Its theme's builders, null in a city with no theme (themebuild.ts).
export let CT: ThemeBuild | null = null;
// A themed city lays its own street colours over C while it is built (ThemeBuild.street), and so
// does a city with a look of its own (styles.ts CityLook.street); every other city has C as above.
const C_BASE = { ...C };
export function setCityStyle(style: CityStyle, build: ThemeBuild | null) { CS = style; CT = build; Object.assign(C, C_BASE, build?.street ?? {}, style.street ?? {}); }
