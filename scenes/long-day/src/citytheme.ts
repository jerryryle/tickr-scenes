// A city theme is what one of the themed styles (styles.ts ThemeId) brings to a city besides its
// palettes and proportions: its landmark, whose trades fill it and what they are called, the goods
// it sends and is sent, and its own traffic. Each theme's record lives in its folder
// (city-<theme>/<theme>-city.ts) and hangs off its style as CityStyle.theme; a city of any other
// style has none, and the shared code takes its plain path. The theme's per-frame work is theme.ts.
//
// This module holds data only, so that the plan, the facilities and the journey can read it
// without importing the builders.
import type { FacilityId, FacilityTown } from "./facilities.ts";
import type { ThemeId } from "./styles.ts";

export interface CityTheme {
  readonly id: ThemeId;
  // The theme's works, on the plan's works block (cityplan.ts worksBlock). Every other facility in
  // the city is at the kerb (facilities.ts siteLayout).
  landmark: FacilityId;
  // Whose trades fill the city (facilities.ts districtFacility).
  town: FacilityTown;
  names: ThemeNames;
  // The freight between cities (journey.ts freightFor): the city sends one of `out` on to the next
  // and is brought one of `in`, each drawn with its own salt.
  freight: { out: string[]; outSalt: number; in: string[]; inSalt: number };
  // The goods its trades carry, which a swap in the city draws from (journey.ts).
  cargo: Set<string>;
  // The goods that belong to the theme alone, which no other city's trades carry.
  own: Set<string>;
  // Its traffic: a weight for each vehicle kind it has (traffic.ts pickKind); a kind not here is
  // never in it.
  traffic: Record<string, number>;
  // How its own trucks look, parked and in traffic (truck.ts): cartoons, carriages, cards, or as
  // anywhere else.
  parked: "toon" | "carriage" | "atomic" | "card" | "clay" | null;
  // Whether its trees keep their colours through the seasons, capped with snow under snow
  // (climate.ts).
  evergreen?: boolean;
  // Its facilities' signs as signwriters' boards, a dark ground of one of these and gilt letters,
  // hung over their doors too (signs.ts facilitySign).
  boards?: string[];
  // The same boards as dark panels with lit capitals instead: the colour of the lit line round each.
  boardsLit?: string[];
  // Whether its works stands on one of the grid's square blocks, with the grid block's dock
  // (cityplan.ts worksBlock); else every block's facility in it is at the kerb (facilities.ts siteLayout).
  squareWorks?: boolean;
}

// What the city's facilities are called (facilities.ts facilityName). A facility takes one of its
// own names now and then (ownOdds), else a proprietor's or a place's name and its label; a public
// one only a place's. A home is a number in the house range on one of the streets.
export interface ThemeNames {
  works: string;                                   // the landmark's, after the city's name
  own: Partial<Record<FacilityId, string[]>>;
  ownOdds: number;
  label?: Partial<Record<FacilityId, string>>;     // labels in place of the facilities' own
  people: string[];
  places: string[];
  streets: string[];
  public: Set<FacilityId>;
  house: [number, number];                         // the first number and how many follow
}
