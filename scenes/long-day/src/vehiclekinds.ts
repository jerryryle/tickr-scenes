// The kinds of vehicle in town traffic (traffic.ts), as the simulation knows them: their size, top
// speed, odds, tints and how many of each may be about at once. Their models are built from these
// elsewhere (cars.ts for the cars, and each city's rigs: whimsyvehicles.ts, victorian-vehicles.ts,
// sketch-vehicles.ts, popup-vehicles.ts and city-scifi/hover.ts), so that street life steps without the drawing code.
import { WH } from "./city-whimsy/whimsy-palette.ts";
import { SK_PAPER } from "./city-sketch/sketch-style.ts";
import { PO_LOOK } from "./city-scifi/scifi-palette.ts";
import { KG } from "./city-popup/popup-palette.ts";

// A road car's length and width (m): cars.ts builds each from these.
export type CarKind = "sedan" | "hatch" | "wagon" | "suv" | "pickup" | "van";
export const CAR_SIZE: Record<CarKind, { len: number; width: number }> = {
  sedan: { len: 4.6, width: 1.8 }, hatch: { len: 4.0, width: 1.75 }, wagon: { len: 4.7, width: 1.8 },
  suv: { len: 4.8, width: 1.95 }, pickup: { len: 5.4, width: 2.0 }, van: { len: 5.6, width: 2.0 },
};

// A kind of vehicle: its length and width (m), top speed (m/s), odds of being picked in a city whose
// style names none (styles.ts CityStyle traffic), body tints (null keeps the painted colours), how
// many may be about at once. `rig` marks one of a city's own rigs (whimsyvehicles.ts WhimsyRig), whose
// stride is part of its state, and `bends` one posed from its path's curve too (the pop-up town's bus).
// `more` is how many more of it are drawn that are not in the traffic (city-scifi/hover.ts eachStream).
export interface VehicleKindSpec { id: string; len: number; width: number; vmax: number; weight: number; colors: number[] | null; cap: number; rig?: boolean; bends?: boolean; more?: number }
// A rig always takes a tint.
export interface RigKind extends VehicleKindSpec { colors: number[] }

const CAR_COLORS = [0xb22222, 0x1f4fa0, 0xe8e8e8, 0x222428, 0x7a7f86, 0xd4a017, 0x2e7d4f, 0x8a3fa0, 0xe8e0d0, 0x5a2a1a, 0x3a8ac8];
const car = (id: string, size: CarKind, vmax: number, weight: number, colors: number[] | null, cap: number): VehicleKindSpec => ({ id, ...CAR_SIZE[size], vmax, weight, colors, cap });
const rig = (id: string, len: number, width: number, vmax: number, cap: number, colors: number[], bends?: boolean): RigKind => ({ id, len, width, vmax, weight: 0, colors, cap, rig: true, ...(bends ? { bends } : {}) });

// The whimsy city's contraptions share one set of tints.
const WHIMSY_TINTS = [WH.pink, WH.aqua, WH.mustard, WH.violet, WH.mint, WH.orange, WH.coral, WH.lime, WH.teal, WH.magenta];

// Futura's concept cars share the fair's pastels: coral, aqua, pale yellow, pink, turquoise, sky, teal and a deeper coral.
export const FAIR_TINTS = [0xf08a6e, 0x9fd8d6, 0xf2dc8a, 0xf2b0bc, 0x4fb8c0, 0x8ab8e0, 0x2fb3a8, 0xe8604c];

// Kneadham's vehicles, in its clays: tomato, mustard, cobalt, teal, coral, sky, violet, cream and brown.
export const PUTTY_TINTS = [0xe23a26, 0xf5b01a, 0x2f55c4, 0x1f9a98, 0xf47a6a, 0x62bfe8, 0x7a4cc0, 0xfff0d0, 0x8a5230];

// The hover vehicles of a flown town (city-scifi/hover.ts), in Overpost's hulls, and how often its traffic has each. (None is in the loud accent, which is left to the
// noodle bar's canopy, so that a Ryder ship is the warmest thing in the lane.)
const [, SCT_WHITE, SCT_HULL, SCT_CAB, SCT_HULL2, SCT_METAL] = PO_LOOK.traffic, SCT_BLUE = PO_LOOK.hulls[2];
export const HOVER_KINDS: RigKind[] = ([
  ["ptLoaf", 4.0, 1.75, 11, 14, [SCT_WHITE, SCT_HULL, SCT_HULL2, SCT_BLUE, SCT_METAL], 8], ["ptVan", 5.2, 2.05, 10, 8, [SCT_WHITE, SCT_WHITE, SCT_HULL, SCT_METAL], 10], ["ptTaxi", 4.6, 1.8, 11, 7, [SCT_CAB], 5],
  ["ptMoped", 2.2, 0.9, 12, 7, [SCT_WHITE, SCT_HULL, SCT_CAB], 5], ["ptSofa", 2.6, 1.3, 5, 2, [SCT_HULL2, SCT_HULL, SCT_BLUE], 0], ["ptBus", 11.6, 2.5, 9, 3, [SCT_HULL2, SCT_BLUE], 7],
  ["ptNoodle", 5.3, 2.05, 6, 2, [SCT_WHITE, SCT_HULL], 0], ["ptBarge", 8.1, 2.4, 8, 3, [SCT_METAL, SCT_HULL, SCT_HULL2], 7],
] as [string, number, number, number, number, number[], number][]).map(([id, len, width, vmax, cap, colors, more]) => ({ ...rig(id, len, width, vmax, cap, colors, true), more }));
export const HOVER_TRAFFIC: Record<string, number> = { ptLoaf: 3.4, ptVan: 2.2, ptTaxi: 1.6, ptMoped: 1.5, ptSofa: 0.5, ptBus: 0.9, ptNoodle: 0.6, ptBarge: 0.9, ryder: 0.6 };   // (ryder: a Ryder ship, about one vehicle in twenty, fleet.ts)

// (Kept in this order: a city picks among them in it.)
const RIG_KINDS: RigKind[] = [
  // The whimsy city's (whimsy-city.ts WHIMSY_TRAFFIC).
  rig("hamster", 3.0, 1.8, 7, 8, WHIMSY_TINTS), rig("strider", 3.2, 2.2, 7, 8, WHIMSY_TINTS), rig("caterpillar", 8.6, 2.3, 6, 4, WHIMSY_TINTS),
  rig("pogo", 2.2, 1.7, 7, 8, WHIMSY_TINTS), rig("unicycle", 2.1, 1.4, 6, 8, WHIMSY_TINTS), rig("balloon", 3.0, 2.4, 6, 4, WHIMSY_TINTS),
  rig("teacup", 2.8, 2.8, 6, 8, WHIMSY_TINTS), rig("snail", 4.2, 1.8, 4, 8, WHIMSY_TINTS),
  // The Victorian city's (victorian-city.ts VIC_TRAFFIC).
  rig("hansom", 5.2, 1.7, 5, 6, [0x2a2a2e, 0x5a2228, 0x2e4a36, 0x2a3450, 0x6a4a2a]),
  rig("growler", 5.6, 1.8, 4.5, 7, [0x3e3222, 0x2a3450, 0x5a2228, 0x8a7a3a, 0x2e4a36]),
  rig("omnibus", 8.4, 2.1, 4.2, 4, [0x2e6a3a, 0x8a2222, 0xc8a030, 0x2a4a8a, 0x6a3a20]),
  rig("dray", 8.0, 2.0, 2.2, 5, [0x8a2222, 0x2a4a8a, 0x2e5a34, 0xc8a030]),
  rig("coster", 4.5, 1.3, 2.6, 5, [0x2a6aa0, 0x2e7a3a, 0xa02a22, 0xd0a030]),
  rig("coalcart", 5.2, 1.8, 2.2, 5, [0x5a3a2a, 0x3a4a30, 0x6a2a22, 0x2a3a4a]),
  rig("horseback", 2.6, 0.8, 4.5, 3, [0x1c1c20, 0x222a3a, 0x3a2a1e, 0x4a4a48, 0x7a1a1a]),
  rig("pennyfarthing", 2.0, 0.7, 4.5, 2, [0x6a5e48, 0x2a3450, 0x7a2a22, 0x3a4a30]),
  rig("traction", 5.8, 2.5, 1.8, 2, [0x8a1e22, 0x2e5a34, 0x5a1a20, 0x2a3a6a]),
  // Futura's concept cars (fair-city.ts FAIR_TRAFFIC), in the fair's pastels.
  rig("fBubble", 5.2, 1.9, 12, 6, FAIR_TINTS), rig("fFinned", 5.8, 2.0, 12, 5, FAIR_TINTS), rig("fSedan", 5.0, 1.9, 11, 10, FAIR_TINTS),
  rig("fMicro", 3.0, 1.5, 9, 6, FAIR_TINTS), rig("fTram", 7.6, 2.2, 5, 3, FAIR_TINTS),
  // The sketch city's (sketch-city.ts SK_TRAFFIC): all of them plain paper.
  rig("skSedan", 4.2, 1.7, 11, 12, [SK_PAPER]), rig("skVan", 4.9, 1.9, 10, 6, [SK_PAPER]), rig("skNewsVan", 4.9, 1.9, 10, 3, [SK_PAPER]),
  rig("skTanker", 7.0, 2.2, 8, 2, [SK_PAPER]), rig("skRolls", 7.0, 2.2, 8, 2, [SK_PAPER]), rig("skMotorbike", 2.1, 0.8, 13, 3, [SK_PAPER]),
  rig("skScooter", 1.8, 0.7, 9, 3, [SK_PAPER]), rig("skBicycle", 1.8, 0.6, 5, 4, [SK_PAPER]),
  // The pop-up town's (popup-city.ts PCAR_TRAFFIC).
  rig("pcarSedan", 4.3, 1.8, 11, 10, [0xe8392b, 0xffd02a, 0x2a6bd8, 0xf7901e, 0x8b4cc7, 0xf47eb8, 0x2fa84a, 0x5cc2f2]),
  rig("pcarBus", 11.5, 2.5, 8, 2, [0xffd02a], true),
  rig("pcarBoat", 4.4, 1.8, 10, 5, [KG.yellow, KG.orange, KG.pink]),
  rig("pcarTrike", 2.4, 1.1, 5, 4, [KG.green, KG.blue, KG.red, KG.purple]),
  rig("pcarLantern", 4.6, 1.9, 7, 3, [KG.blue, KG.green, KG.purple]),
  rig("pcarLorry", 7.0, 2.3, 8, 2, [KG.red, KG.blue, KG.green, KG.orange]),
  rig("pcarUmbrella", 2.8, 1.4, 5, 3, [KG.lime, KG.pink, KG.sky, KG.orange]),
  // Kneadham's (putty-city.ts PUTTY_TRAFFIC), each body in one of the town's clays.
  rig("kdBeetle", 3.8, 1.9, 11, 9, PUTTY_TINTS), rig("kdSaloon", 4.6, 1.9, 11, 8, PUTTY_TINTS), rig("kdBun", 3.4, 1.8, 10, 8, PUTTY_TINTS), rig("kdVan", 4.8, 2.0, 10, 6, PUTTY_TINTS),
  rig("kdPickup", 5.0, 2.0, 10, 5, PUTTY_TINTS), rig("kdSnail", 3.6, 1.8, 6, 4, PUTTY_TINTS), rig("kdBus", 9.5, 2.4, 8, 3, PUTTY_TINTS), rig("kdLorry", 7.0, 2.3, 8, 3, PUTTY_TINTS),
  rig("kdCone", 5.2, 2.1, 7, 2, PUTTY_TINTS), rig("kdBars", 8.0, 2.4, 8, 3, PUTTY_TINTS),
  ...HOVER_KINDS,
];

export const VEHICLE_KINDS: VehicleKindSpec[] = [
  car("sedan", "sedan", 11, 4, CAR_COLORS, 16), car("hatch", "hatch", 11, 3, CAR_COLORS, 10),
  car("wagon", "wagon", 11, 1.5, CAR_COLORS, 6), car("suv", "suv", 11, 3, CAR_COLORS, 10),
  car("pickup", "pickup", 10, 2, [0xb22222, 0x222428, 0xe8e8e8, 0x1f4fa0, 0x7a7f86], 6),
  car("taxi", "sedan", 11, 2, null, 6), car("van", "van", 10, 2, [0xe8e8e8, 0xe8e8e8, 0x8a8f94, 0x1f4fa0], 6),
  { id: "bus", len: 11.5, width: 2.5, vmax: 9, weight: 0.8, colors: null, cap: 3 },
  car("police", "sedan", 11, 0.5, null, 2),
  { id: "icecream", len: 5.8, width: 2.1, vmax: 8, weight: 0.5, colors: null, cap: 2 },
  { id: "ryder", len: 11.3, width: 2.5, vmax: 10, weight: 0.8, colors: null, cap: 2 },
  { id: "cablecar", len: 8.6, width: 2.5, vmax: 6, weight: 0, colors: null, cap: 3 },
  ...RIG_KINDS,
];

// A city rig's kind by its id: the rig modules take their size, speed and tints from here.
export function rigKind(id: string): RigKind {
  const k = RIG_KINDS.find((o) => o.id === id);
  if (!k) throw new Error(`vehiclekinds: no rig "${id}"`);
  return k;
}
