// The palette the city builders draw with, and the style of the city being built. The chunk
// builder (city.ts cityBatches) sets both with setCityStyle before it builds a chunk. They live
// apart from city.ts so that the street dressing (decor.ts) can read them without importing it.
import { STYLES } from "./styles.ts";
import type { CityStyle } from "./styles.ts";
import { SB_STREET } from "./city-storybook/storybook-buildings-town.ts";
import { VIC_STREET } from "./city-victorian/victorian-buildings-town.ts";
import { SK_STREET } from "./city-sketch/sketch-street.ts";
import { KG_STREET } from "./city-popup/popup-street.ts";

// ---- palette (sRGB; LED-friendly, saturated but not neon) ---------------------------------
export const C = {
  asphalt: 0x2e2f33, sidewalk: 0xb0ada2, curb: 0xd4d1c6, white: 0xe8e8e0, yellow: 0xf2c200,
  pavers: 0x9e978a, plaza: 0xb9b2a2, grass: 0x4f8a3a, parkGrass: 0x4c9a3c, concrete: 0x77766f,
  path: 0xcdbf9a, water: 0x2f7fbf, roof: 0x55585c, roofLight: 0x75787a, metal: 0x8d9296,
  pole: 0x3a3d40, lampHead: 0xdedbd0, trunk: 0x5a4030, dark: 0x1e2124,
};
// The city being built (set by the chunk builder; building is synchronous, so the district
// builders read their palettes, trees and sign batches from here rather than threading them).
export let CS: CityStyle = STYLES.coastal;
// The storybook, Victorian and sketch cities lay their own street colours over C while each is
// built (SB_STREET, VIC_STREET, SK_STREET, and the pop-up town's KG_STREET); every other city has C as above.
const C_BASE = { ...C };
export function setCityStyle(style: CityStyle) { CS = style; Object.assign(C, C_BASE, style.storybook ? SB_STREET : style.victorian ? VIC_STREET : style.sketch ? SK_STREET : style.popup ? KG_STREET : {}); }
