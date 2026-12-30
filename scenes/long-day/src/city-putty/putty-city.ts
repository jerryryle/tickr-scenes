// Kneadham's theme (citytheme.ts CityTheme): its landmark, whose trades fill it and what they are called, the freight it
// sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { PUTTY_CARGO, PUTTY_FREIGHT, PUTTY_FREIGHT_IN, PUTTY_TOWN } from "../cargo.ts";

const PUTTY_NAMES: Partial<Record<FacilityId, string[]>> = {
  kdPressWorks: ["Squash & Sons Press Works", "The Great Flattener"], kdExtruder: ["The Long Noodle Extruding Co.", "Squeeze & Daughters"],
  kdRollingMill: ["Pinn's Rolling Mill", "Level Best Mill"], kdSlipYard: ["The Slip Yard", "Dribble Brothers"], kdCutterWorks: ["Star & Heart Cutters"],
  kdColourMixer: ["Marble's Colour Mixers", "The Never Brown Co."], kdWedgeYard: ["Slap & Thump Wedging"], kdBakery: ["The Baker's Thumb", "Proof & Crumb"],
  kdCafe: ["The Tilted Teapot", "The Lidless Cafe"], kdGrocer: ["Everything Is Clay", "The Round Apple"], kdButtonShop: ["Two Holes or Four"],
  kdPotShop: ["The Wobbly Pot", "Handles & Spouts"], kdEyeShop: ["Googly's", "The Other Eye"], kdRockShop: ["Lettered All Through"],
  kdHatShop: ["Brim's Hat Moulders", "The Pressed Bowler"], kdDampLaundry: ["The Damp Laundry", "Never Quite Dry"], kdToolShop: ["The Wire & Roller"],
  kdStraightening: ["The Straightening Parlour", "Lean No More"], kdPictureHouse: ["The Frame by Frame", "The Twelve a Second"], kdHotel: ["The Cushion Hotel", "The Soft Landing"],
};
const PUTTY_PEOPLE = ["Ida Spatling's", "Old Wedge's", "Mrs. Dollop's", "Pinch & Daughters'", "Mr. Smudge's", "Aunt Blob's", "Doctor Dent's", "The Squash Brothers'"];
const PUTTY_PLACES = ["The Wheel", "Pinchbeck", "Coilham", "The Canes", "Slabside", "Brownend", "Thumb Green", "The Wire"];
const PUTTY_STREETS = ["Pinch Avenue", "Thumb Avenue", "Dimple Avenue", "Crumb Avenue", "Rolling Pin Avenue", "Fold Avenue", "Dent Avenue", "Spatling Avenue"];
const PUTTY_PUBLIC = new Set<FacilityId>(["kdTownHall", "kdMuseum", "kdSchool", "kdColourOffice", "kdAllotments", "kdThumbGreen", "kdSculptureGarden", "kdColourMixer"]);
const PUTTY_TRAFFIC: Record<string, number> = { kdBeetle: 2, kdSaloon: 1.6, kdBun: 1.6, kdVan: 1.1, kdPickup: 0.9, kdSnail: 0.6, kdBus: 0.5, kdLorry: 0.5, kdCone: 0.4, ryder: 0.7 };

export const PUTTY_CITY: CityTheme = {
  id: "putty", landmark: "kdKiln", town: "clay",
  names: { works: "Kiln", own: PUTTY_NAMES, ownOdds: 0.7, people: PUTTY_PEOPLE, places: PUTTY_PLACES, streets: PUTTY_STREETS, public: PUTTY_PUBLIC, house: [1, 99] },
  freight: { out: PUTTY_FREIGHT, outSalt: 17, in: PUTTY_FREIGHT_IN, inSalt: 18 },
  cargo: PUTTY_TOWN, own: PUTTY_CARGO, traffic: PUTTY_TRAFFIC, parked: "clay",
};
