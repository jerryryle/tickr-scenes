// The cities with a dressing of their own (docs/long-day-cities.md, "A city's own dressing"), each
// with its look, which is laid over its style, and the fields of its own recipes. The journey reads
// it, so it draws nothing: what draws them is citydress.ts's.
import { STYLES } from "./styles.ts";
import type { CityLook, CityStyle, StyleId } from "./styles.ts";
import { MID_FIELDS, MID_LOOK } from "./city-metro/midtown-look.ts";
import { GCT_FIELDS, GCT_LOOK } from "./city-metro/grand-central-look.ts";
import { EMP_FIELDS, EMP_LOOK } from "./city-metro/empire-point-look.ts";
import { MHE_FIELDS, MHE_LOOK } from "./city-metro/metropolis-heights-look.ts";
import { NHC_FIELDS, NHC_LOOK } from "./city-metro/new-harbor-city-look.ts";
import { BKP_FIELDS, BKP_LOOK } from "./city-brick/brickport-look.ts";
import { FFL_FIELDS, FFL_LOOK } from "./city-brick/foundry-falls-look.ts";
import { MBK_FIELDS, MBK_LOOK } from "./city-brick/millbrook-look.ts";
import { TPK_FIELDS, TPK_LOOK } from "./city-coastal/twin-peaks-bay-look.ts";
import { CDJ_FIELDS, CDJ_LOOK } from "./city-mainstreet/cedar-junction-look.ts";
import { MPF_FIELDS, MPF_LOOK } from "./city-mainstreet/maple-falls-look.ts";
import { FYP_FIELDS, FYP_LOOK } from "./city-port/ferryport-look.ts";
import { DGU_FIELDS, DGU_LOOK } from "./city-desert/dry-gulch-look.ts";
import { RRK_FIELDS, RRK_LOOK } from "./city-desert/red-rock-look.ts";
import { PVI_FIELDS, PVI_LOOK } from "./city-desert/palm-vista-look.ts";
import { SAG_FIELDS, SAG_LOOK } from "./city-desert/saguaro-springs-look.ts";
import { SMN_FIELDS, SMN_LOOK } from "./city-desert/sun-mesa-look.ts";
import { SCL_FIELDS, SCL_LOOK } from "./city-coastal/seacliff-look.ts";
import { FOG_FIELDS, FOG_LOOK } from "./city-coastal/fogcrest-look.ts";
import { GOL_FIELDS, GOL_LOOK } from "./city-coastal/golden-hollow-look.ts";
import { IRO_FIELDS, IRO_LOOK } from "./city-brick/ironworks-look.ts";
import { STE_FIELDS, STE_LOOK } from "./city-brick/steelton-look.ts";
import { ELM_FIELDS, ELM_LOOK } from "./city-mainstreet/elm-grove-look.ts";
import { PLE_FIELDS, PLE_LOOK } from "./city-mainstreet/pleasantville-look.ts";
import { WIL_FIELDS, WIL_LOOK } from "./city-mainstreet/willow-creek-look.ts";
import { NOR_FIELDS, NOR_LOOK } from "./city-port/north-harbor-look.ts";
import { GRY_FIELDS, GRY_LOOK } from "./city-port/gray-haven-look.ts";
import { PUG_FIELDS, PUG_LOOK } from "./city-port/puget-point-look.ts";
import { RAI_FIELDS, RAI_LOOK } from "./city-port/rainier-bay-look.ts";
import { RVN_FIELDS, RVN_LOOK } from "./city-victorian/ravensgate-look.ts";

// `prefix` starts the name of each of the city's own recipe kinds, so two cities' never clash.
export interface OwnCity { prefix: string; look: CityLook; fields: Record<string, string[]> }
export const OWN_CITIES: Record<string, OwnCity> = {
  "metro-midtown": { prefix: "mid", look: MID_LOOK, fields: MID_FIELDS },
  "metro-grand-central": { prefix: "gct", look: GCT_LOOK, fields: GCT_FIELDS },
  "metro-empire-point": { prefix: "emp", look: EMP_LOOK, fields: EMP_FIELDS },
  "metro-metropolis-heights": { prefix: "mhe", look: MHE_LOOK, fields: MHE_FIELDS },
  "metro-new-harbor-city": { prefix: "nhc", look: NHC_LOOK, fields: NHC_FIELDS },
  "desert-red-rock": { prefix: "rrk", look: RRK_LOOK, fields: RRK_FIELDS },
  "desert-palm-vista": { prefix: "pvi", look: PVI_LOOK, fields: PVI_FIELDS },
  "desert-saguaro-springs": { prefix: "sag", look: SAG_LOOK, fields: SAG_FIELDS },
  "desert-sun-mesa": { prefix: "smn", look: SMN_LOOK, fields: SMN_FIELDS },
  "desert-dry-gulch": { prefix: "dgu", look: DGU_LOOK, fields: DGU_FIELDS },
  "brick-brickport": { prefix: "bkp", look: BKP_LOOK, fields: BKP_FIELDS },
  "brick-foundry-falls": { prefix: "ffl", look: FFL_LOOK, fields: FFL_FIELDS },
  "mainstreet-maple-falls": { prefix: "mpf", look: MPF_LOOK, fields: MPF_FIELDS },
  "port-ferryport": { prefix: "fyp", look: FYP_LOOK, fields: FYP_FIELDS },
  "mainstreet-cedar-junction": { prefix: "cdj", look: CDJ_LOOK, fields: CDJ_FIELDS },
  "coastal-twin-peaks-bay": { prefix: "tpk", look: TPK_LOOK, fields: TPK_FIELDS },
  "brick-millbrook": { prefix: "mbk", look: MBK_LOOK, fields: MBK_FIELDS },
  "coastal-seacliff": { prefix: "scl", look: SCL_LOOK, fields: SCL_FIELDS },
  "coastal-fogcrest": { prefix: "fog", look: FOG_LOOK, fields: FOG_FIELDS },
  "coastal-golden-hollow": { prefix: "gol", look: GOL_LOOK, fields: GOL_FIELDS },
  "brick-ironworks": { prefix: "iro", look: IRO_LOOK, fields: IRO_FIELDS },
  "brick-steelton": { prefix: "ste", look: STE_LOOK, fields: STE_FIELDS },
  "mainstreet-elm-grove": { prefix: "elm", look: ELM_LOOK, fields: ELM_FIELDS },
  "mainstreet-pleasantville": { prefix: "ple", look: PLE_LOOK, fields: PLE_FIELDS },
  "mainstreet-willow-creek": { prefix: "wil", look: WIL_LOOK, fields: WIL_FIELDS },
  "port-north-harbor": { prefix: "nor", look: NOR_LOOK, fields: NOR_FIELDS },
  "port-gray-haven": { prefix: "gry", look: GRY_LOOK, fields: GRY_FIELDS },
  "port-puget-point": { prefix: "pug", look: PUG_LOOK, fields: PUG_FIELDS },
  "port-rainier-bay": { prefix: "rai", look: RAI_LOOK, fields: RAI_FIELDS },
  "victorian-ravensgate": { prefix: "rvn", look: RVN_LOOK, fields: RVN_FIELDS },
};
// Every city's own kinds (contents.ts FIELDS takes them in).
export const OWN_FIELDS: Record<string, string[]> = Object.assign({}, ...Object.values(OWN_CITIES).map((c) => c.fields));

// The style a catalogue city is planned and drawn in: its style's, with its own look over it. A city
// with no dressing of its own has its style's very object.
const ownStyles = new Map<string, CityStyle>();
export function cityStyleOf(head: { id: string; style: string }): CityStyle {
  const base = STYLES[head.style as StyleId], own = OWN_CITIES[head.id];
  if (!own) return base;
  // (By the style as well, since a draft may try a city in another.)
  const key = `${head.id}/${base.id}`;
  let s = ownStyles.get(key);
  if (!s) ownStyles.set(key, s = { ...base, ...own.look, walls: { ...base.walls, ...own.look.walls }, trees: { ...base.trees, ...own.look.trees }, city: head.id });
  return s;
}
// Whether `k` is a recipe kind of the city's own (`style` from cityStyleOf).
export function isOwn(style: CityStyle, k: string): boolean {
  const p = style.city ? OWN_CITIES[style.city].prefix : "";
  return p !== "" && k.startsWith(p) && k[p.length] >= "A" && k[p.length] <= "Z";
}
