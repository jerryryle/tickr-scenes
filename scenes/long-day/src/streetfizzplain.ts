// Fizzlebury's plainest buildings: the towers, pod houses, bell-roofed shops and barrel-roofed works that every
// whimsy city has (city-whimsy/whimsy-buildings-town.ts), as types that its history can place among its own
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"), and the plainest of its own: one bent teardrop. No tower of
// this town's has the pointed roof, which reads as a witch's hat: they have an onion, bulbs or a chimney (whimsyHat).
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import { CURB_H } from "./grid.ts";
import { FACADE } from "./facadetiles.ts";
import { hash2 } from "./rng.ts";
import { fizDoor, fizLot, fizTear, fizTearAt, fizWinOn } from "./streetfizz.ts";
import { frontRect } from "./citykit.ts";
import { WH_ACCENTS } from "./city-whimsy/whimsy-buildings-town.ts";
import { whFootSides, whimsyHouse, whimsyShopRow, whimsyTower, whimsyWorks } from "./city-whimsy/whimsy-buildings-town.ts";

// (They stand on block side 0, as every building on a block that is not square does, so its frame is their own.)
const fpLook = (b: Building, ground: number, door?: number) => ({ walls: [b.wall, b.trim], roofs: [b.roof, ...WH_ACCENTS.filter((c) => c !== b.roof).slice(b.model % 4, b.model % 4 + 1)], ground, upper: FACADE.WHIMSY, storeys: b.floors, crown: [0, 2, 3, 3][b.model % 4], door });
const fpRound = (b: Building) => { const r = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), R = Math.max(2.4, Math.min(b.a1 - b.a0, b.d) / 2 - 0.4); return { r, R, x: (r.x0 + r.x1) / 2, z: r.z0 + R * Math.cos(Math.PI / whFootSides(R)) }; };
const fpTower = (kind: "pods" | "books") => (b: Building, _g: Batch, s: Batch, rnd: Rand) => {
  const { R, x, z } = fpRound(b);
  whimsyTower(s, x, z, R, { x: (b.a1 - b.a0) / 2 - 0.55, zf: R + 1.2, zb: b.d - R - 0.5 }, CURB_H, fpLook(b, b.shop ? FACADE.WHIMSY_SHOP : FACADE.WHIMSY, b.shop ? undefined : FACADE.WHIMSY_DOOR), rnd, kind);
};
// (whimsyHouse's first number picks a squat pod or a crooked house with a bell roof, so each is a type of its own.)
const fpHouse = (first: number) => (b: Building, _g: Batch, s: Batch, rnd: Rand) => {
  const { r, R, x, z } = fpRound(b); let n = 0;   // (Either stands with its front wall on the lot's front line. A pod's rim and roof have its wall's colour, so that they are no brim under its dome.)
  whimsyHouse(s, x, first < 0.6 ? z : r.z0 + 0.85 * R, R, CURB_H, { ...fpLook(b, FACADE.WHIMSY, FACADE.WHIMSY_DOOR), ...(first < 0.6 ? { roofs: [b.wall], trims: [b.wall] } : {}) }, () => (n++ ? rnd() : first));
};
// A house that is one bent teardrop, plain but for one stripe round its waist.
const fpTear = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const R = Math.min(L.w, L.d) / 2 - 0.5, H = (9.2 + 1.8 * L.M(1)) * (L.floors > 1 ? 1.3 : 1), lean = (0.24 + 0.26 * L.M(2)) * -L.m, z = R + 0.5, at = fizTearAt(0, z, R, H, lean), band = L.floors > 1 ? 4 : 3;
  fizTear(s, 0, z, R, H, lean, (i) => (i === band ? L.c2 : L.c1), 10);
  const win = (u: number, a: number, r: number) => { const { p, r: q } = at(u); fizWinOn(s, p[0], p[1], p[2], q + 0.09, a, r, L.c2, "round", 0, u > 0.4 ? 0.35 : 0); };
  win(0.24, 0.6 * -L.m, 0.62); win(0.24, 2 * L.m, 0.6); if (L.floors > 1) win(0.52, 0.15 * L.m, 0.55);
  fizDoor(L, 0.5 + R * 0.45, L.c2, 2.3, L.roof);
});
const fpShops = (b: Building, _g: Batch, s: Batch, rnd: Rand) => { whimsyShopRow(s, frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), CURB_H, b.floors, fpLook(b, FACADE.WHIMSY_SHOP), rnd); };
const fpWorks = (b: Building, _g: Batch, s: Batch, rnd: Rand) => { whimsyWorks(s, frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), CURB_H, 6.1 + 2.7 * hash2(b.model, 1, 0xf1, 0x23), [b.wall], rnd); };
export const FIZZPLAIN_TYPES: Record<string, BuildingType> = {
  podhouse: { draw: fpHouse(0), years: [1830, 2023], width: [7, 13], depth: [7, 12], floors: [1, 2], mats: ["stucco"] },
  bellhouse: { draw: fpHouse(0.9), years: [1830, 2023], width: [7, 13], depth: [7, 12], floors: [1, 2], mats: ["stucco"] },
  tearhouse: { draw: fpTear, years: [1900, 2023], width: [7, 13], depth: [6, 13], floors: [1, 2], mats: ["stucco"] },
  bellshop: { draw: fpShops, years: [1830, 2023], width: [6, 13], depth: [6, 16], floors: [1, 3], mats: ["wood"], shop: "always" },
  podtower: { draw: fpTower("pods"), years: [1867, 2023], width: [8, 15], depth: [7, 16], floors: [3, 9], mats: ["stucco"], shop: "may" },
  booktower: { draw: fpTower("books"), years: [1867, 2023], width: [8, 15], depth: [7, 16], floors: [3, 9], mats: ["stucco"], shop: "may" },
  barrelroof: { draw: fpWorks, years: [1830, 2023], width: [5, 28], depth: [4, 18], floors: [2, 3], mats: ["wood"] },
};
