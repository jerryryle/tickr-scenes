// City style profiles (concept doc, "City style profiles"): each city takes one, so consecutive
// cities feel like different places rather than reskins. A profile sets palettes, trees, how big
// downtown is and how tall it grows, the district mix, which facade tiles and residential forms
// it favours, how dense its signage is, a few signature features, and the skyline backdrop.
import { STYLE_COASTAL } from "./city-coastal/coastal-style.ts";
import { STYLE_METRO } from "./city-metro/metro-style.ts";
import { STYLE_DESERT } from "./city-desert/desert-style.ts";
import { STYLE_BRICK } from "./city-brick/brick-style.ts";
import { STYLE_MAINSTREET } from "./city-mainstreet/mainstreet-style.ts";
import { STYLE_PORT } from "./city-port/port-style.ts";
import { STYLE_WHIMSY } from "./city-whimsy/whimsy-style.ts";
import { STYLE_VICTORIAN } from "./city-victorian/victorian-style.ts";
import { STYLE_SKETCH } from "./city-sketch/sketch-style.ts";
import { STYLE_POPUP } from "./city-popup/popup-style.ts";
import { STYLE_FAIR } from "./city-fair/fair-style.ts";
import { STYLE_SCIFI } from "./city-scifi/scifi-style.ts";
import { STYLE_PUTTY } from "./city-putty/putty-style.ts";
import { STYLE_SURREAL } from "./city-surreal/surreal-style.ts";
import type { CityTheme } from "./citytheme.ts";
import type { Season, WeatherKind } from "./climate.ts";
import type { C } from "./palette.ts";

export type StyleId = "coastal" | "metro" | "desert" | "brick" | "mainstreet" | "port" | "whimsy" | "victorian" | "sketch" | "popup" | "fair" | "scifi" | "putty" | "surreal";
// The styles that remake everything near them, the trucks too, and reach out along the roads to them
// (theme.ts).
export type ThemeId = "whimsy" | "victorian" | "sketch" | "popup" | "fair" | "scifi" | "putty" | "surreal";
export type TreeKind = "broad" | "palm" | "conifer" | "tuft" | "pancake" | "droop" | "spiral" | "ball" | "column";
type BackdropKind = "bridge" | "skyline" | "fair" | "mesas" | "stacks" | "farmhills" | "evergreens" | "whimsyhills" | "spires" | "sketch" | "tunnel" | "scifi" | "putty" | "plain";

export interface CityStyle {
  id: StyleId;
  names: string[];                    // city names for signs and the tablet
  walls: Record<"downtown" | "commercial" | "residential" | "industrial", number[]>;
  roofs: number[]; gables: number[]; awnings: number[];
  // (`seasons` gives the greens of a season in place of the usual leaves (climate.ts seasonGreens), not
  // under snow; `size` multiplies each tree's height and crown.)
  trees: { kinds: TreeKind[]; greens: number[]; seasons?: Partial<Record<Season, number[]>>; size?: number };
  grass: number; pavers: number;
  rock?: number;                      // a hill town's rock faces (city.ts fieldGround); CW.rock when unset
  core: number;                       // downtown radius in blocks (default 2.4)
  towerScale: number;                 // downtown height multiplier
  maxShopFloors: number;              // commercial buildings top out here
  industrial: number;                 // noise threshold for industrial (default 0.36)
  towerTiles: number[]; upperTiles: number[];
  houses: "detached" | "row" | "bungalow";
  neon: number;                       // chance a shop gets a neon sign
  billboards: number;                 // chance a block gets a billboard
  ghostSigns: number;                 // chance a blank side wall gets a painted ghost sign
  waterTanks: number;                 // chance of a rooftop water tank on a tall flat roof (citykit.ts flatRoof scales it by height)
  tankHeights?: [number, number];     // m over the kerb: no tank up to the first, the full chance from the second (citykit.ts TANK_HEIGHTS by default)
  fireEscapes: boolean;
  backdrop: BackdropKind; backdropColor: number; sky: number;
  elevated?: boolean;                 // an elevated train line along some streets
  cableCar?: boolean;                 // cable car tracks down some streets
  cranes?: boolean;                   // container cranes and stacks in industrial blocks
  rail?: boolean;                     // rail spurs through industrial yards
  laneGap?: number;                   // m from the inner lane, which stays 1.5 m out, to the kerb lane, when not 3 (route.ts setLaneGap)
  townSquare?: boolean;               // courthouse clock tower and a water tower with the town name
  theme?: CityTheme;                  // a themed style's record: which theme it is, its landmark, trades, freight and traffic (citytheme.ts); its builders are themebuild.ts THEME_BUILDS[theme.id]
  townGround?: number;                // the land's colour round the town, in place of its biome's: under a whole themed town (longday.ts countryWorld.setBase), the sketch city's paper and the pop-up town's green, and over the ring's inner land in a city whose look names one (outskirts.ts)
  snowTufts?: boolean;                // (it is set for a whimsy city under snow: its trees keep their colours, capped with snow)
  // How likely each street layout is (cityplan.ts CityPlan.layout): the square grid, a grid bent out
  // of square, an organic town with no grid. Relative weights; organic only where nothing needs a
  // straight line through town (no freeway, elevated line or cable car), else its share goes to
  // the other two.
  layouts: { grid: number; warp: number; organic: number };
  // These are a city's own (CityLook), which citylooks.ts cityStyleOf lays over its style. `city` is
  // its catalogue id, set for every city that has a dressing of its own; `street` repaints the street
  // palette (palette.ts C); `weather` multiplies each kind's weight in the draw (climate.ts cityClimate).
  city?: string;
  street?: Partial<typeof C>;
  weather?: Partial<Record<WeatherKind, number>>;
  // The least fog the city has at an hour of the day (0 to 24), 0 to 1: at 0.2 the view closes by about
  // an eighth. Over 0.5 counts as fog, and the streetlights come on.
  mist?: (hour: number) => number;
  // How far the city's windows, lamps and lit art are on at an hour of the day, 0 to 1, where that is
  // more than the dark asks for (nightlight.ts NIGHT_GLOW): a city may light up before sunset.
  glow?: (hour: number) => number;
}

// What one city may change of its style (docs/long-day-cities.md, "A city's own dressing"). It holds
// colours, surfaces and weather only: what the layout, the districts, the facilities and the traffic
// are drawn from stays the style's. `walls` and `trees` are laid over the style's part by part.
export type CityLook = Partial<Pick<CityStyle, "roofs" | "gables" | "awnings" | "grass" | "pavers" | "rock" | "towerTiles" | "upperTiles" | "neon"
  | "waterTanks" | "tankHeights" | "fireEscapes" | "sky" | "backdrop" | "backdropColor" | "townGround" | "street" | "weather" | "mist" | "glow">>
  & { walls?: Partial<CityStyle["walls"]>; trees?: Partial<CityStyle["trees"]> };

// How a city's own trucks look, parked and in traffic: cartoons in the whimsy city, carriages in
// the Victorian city, atomic-age trucks in the fair town, cards in the pop-up town (truck.ts
// makeToon, makeCarriage, makeAtomic, Truck.popupCard).
// Whether a city's trucks are carriages behind a team, whose nose is the team's (truckspec.ts truckExtents).
export const hitched = (s: CityStyle) => s.theme?.parked === "carriage";
// How a city's own Ryder trucks look, parked and in traffic (CityTheme.parked), as the truck's
// looks take it (truck.ts toon, carriage, atomic and popupCard).
// (`ship`: they are spaceships, as in a flown town, whose plan says so: longday.ts.)
export interface ParkedLook { toon: number; carriage: number; atomic: number; body: TruckBody; ship?: boolean }
// What a town's trucks are made of, if not steel: the pop-up town's card (truck.ts popupCard) or Kneadham's clay (clayBody).
export type TruckBody = "card" | "clay" | null;
export function parkedLook(s: CityStyle): ParkedLook { const p = s.theme?.parked; return { toon: p === "toon" ? 1 : 0, carriage: p === "carriage" ? 1 : 0, atomic: p === "atomic" ? 1 : 0, body: p === "card" || p === "clay" ? p : null }; }

// Each style is defined in its folder, beside its cities (docs/long-day-cities.md).
export const STYLES: Record<StyleId, CityStyle> = {
  coastal: STYLE_COASTAL,
  metro: STYLE_METRO,
  desert: STYLE_DESERT,
  brick: STYLE_BRICK,
  mainstreet: STYLE_MAINSTREET,
  port: STYLE_PORT,
  whimsy: STYLE_WHIMSY,
  victorian: STYLE_VICTORIAN,
  sketch: STYLE_SKETCH,
  popup: STYLE_POPUP,
  fair: STYLE_FAIR,
  scifi: STYLE_SCIFI,
  putty: STYLE_PUTTY,
  surreal: STYLE_SURREAL,
};

// The themes' records, and whether a cargo is one theme's alone (citytheme.ts CityTheme.own) or a
// theme's freight out to the next city.
export const THEMED: CityTheme[] = Object.values(STYLES).flatMap((s) => (s.theme ? [s.theme] : []));
export const themeOwned = (cargo: string) => THEMED.some((t) => t.own.has(cargo));
export const themeFreight = (cargo: string) => THEMED.some((t) => t.freight.out.includes(cargo));

