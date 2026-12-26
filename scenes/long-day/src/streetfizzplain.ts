// Fizzlebury's plainest buildings: the towers, pod houses, bell-roofed shops and barrel-roofed works that every
// whimsy city has (city-whimsy/whimsy-buildings-town.ts), as types that its history can place among its own
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings").
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import { CURB_H } from "./grid.ts";
import { FACADE } from "./facadetiles.ts";
import { hash2 } from "./rng.ts";
import { frontRect } from "./citykit.ts";
import { WH_ACCENTS } from "./city-whimsy/whimsy-buildings-town.ts";
import { whFootSides, whimsyHouse, whimsyShopRow, whimsyTower, whimsyWorks } from "./city-whimsy/whimsy-buildings-town.ts";

// (They stand on block side 0, as every building on a block that is not square does, so its frame is their own.)
const fpLook = (b: Building, ground: number, door?: number) => ({ walls: [b.wall, b.trim], roofs: [b.roof, ...WH_ACCENTS.filter((c) => c !== b.roof).slice(b.model % 4, b.model % 4 + 1)], ground, upper: FACADE.WHIMSY, storeys: b.floors, door });
const fpRound = (b: Building) => { const r = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), R = Math.max(2.4, Math.min(b.a1 - b.a0, b.d) / 2 - 0.4); return { r, R, x: (r.x0 + r.x1) / 2, z: r.z0 + R * Math.cos(Math.PI / whFootSides(R)) }; };
const fpTower = (kind: "pods" | "books") => (b: Building, _g: Batch, s: Batch, rnd: Rand) => {
  const { R, x, z } = fpRound(b);
  whimsyTower(s, x, z, R, { x: (b.a1 - b.a0) / 2 - 0.55, zf: R + 1.2, zb: b.d - R - 0.5 }, CURB_H, fpLook(b, b.shop ? FACADE.WHIMSY_SHOP : FACADE.WHIMSY, b.shop ? undefined : FACADE.WHIMSY_DOOR), rnd, kind);
};
const fpHouse = (b: Building, _g: Batch, s: Batch, rnd: Rand) => { const { r, R, x } = fpRound(b); whimsyHouse(s, x, r.z0 + R, R, CURB_H, fpLook(b, FACADE.WHIMSY, FACADE.WHIMSY_DOOR), rnd); };
const fpShops = (b: Building, _g: Batch, s: Batch, rnd: Rand) => { whimsyShopRow(s, frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), CURB_H, b.floors, fpLook(b, FACADE.WHIMSY_SHOP), rnd); };
const fpWorks = (b: Building, _g: Batch, s: Batch, rnd: Rand) => { whimsyWorks(s, frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), CURB_H, 6.1 + 2.7 * hash2(b.model, 1, 0xf1, 0x23), [b.wall], rnd); };
export const FIZZPLAIN_TYPES: Record<string, BuildingType> = {
  podhouse: { draw: fpHouse, years: [1830, 2023], width: [7, 13], depth: [7, 12], floors: [1, 2], mats: ["stucco"] },
  bellshop: { draw: fpShops, years: [1830, 2023], width: [6, 13], depth: [6, 16], floors: [1, 3], mats: ["wood"], shop: "always" },
  podtower: { draw: fpTower("pods"), years: [1867, 2023], width: [8, 15], depth: [7, 16], floors: [3, 9], mats: ["stucco"], shop: "may" },
  booktower: { draw: fpTower("books"), years: [1867, 2023], width: [8, 15], depth: [7, 16], floors: [3, 9], mats: ["stucco"], shop: "may" },
  barrelroof: { draw: fpWorks, years: [1830, 2023], width: [5, 28], depth: [4, 18], floors: [2, 3], mats: ["wood"] },
};
