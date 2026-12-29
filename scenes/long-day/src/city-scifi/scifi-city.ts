// Overpost's theme (citytheme.ts CityTheme): its landmark, whose trades fill it and what they are called, the freight
// it sends and is sent, and its traffic. What each trade sends and is sent is in cargo.ts (SCIFI_CARGO), and the trades
// themselves are the ids in facilities.ts that start with "po".
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { HOVER_TRAFFIC } from "../vehiclekinds.ts";
import { SCIFI_CARGO, SCIFI_FREIGHT, SCIFI_FREIGHT_IN, SCIFI_TOWN } from "../cargo.ts";

// These are Overpost's names for its trades, its people, places and streets. The public places go by their place's
// name and never a proprietor's. A trade with a painted sign (src_world/art/scifi-adverts.ts SCIFI_SIGNS) has the sign's
// name and no other, and always goes by it, so the tablet and the shop agree. (The HOT WET DINNER sign is the ladle
// shop's, src_world/designs/scifi/shops.ts posLadle, which any trade may keep. The Noodle Main has no sign.)
const SCIFI_NAMES: Partial<Record<FacilityId, string[]>> = {
  poTubeFitters: ["Tun & Daughters"], poBellows: ["Second Wind"], poNoodleMain: ["The Noodle Main"], poWeather: ["Mild Weather"], poHoverRepair: ["Ding's Repairs"],
  poBillboards: ["Hoarding & Sons"], poLasers: ["Quite Frankly"], poRobotTailor: ["Hem & Rivet"], poLadders: ["Up To A Point"], poGrocer: ["Moon & Sundry"],
  poNursery: ["Under Glass"], poHaberdasher: ["Gravity by the Yard"], poCafe: ["The Slow Lounge"], poHotel: ["The Tight Berth"], poReturned: ["Returned Persons"],
  poMoonDock: ["The Moon Goods Lift"], poDoorShop: ["Knock Twice", "Airlocks, Once Used"], poFurniture: ["Sit Down, Please", "Sofa So High"],
  poLampShop: ["Small Worlds", "Saturn's Shades"], poBoxShop: ["Box & Slightly Larger Box", "The Empty Box"], poLaundry: ["The Updraught", "Hung Out to Fly"],
  poWordOffice: ["The Word Office"], poTownHall: ["Ground Floor Enquiries"], poCourt: ["Court of Unsolicited Freight"], poLibrary: ["Overdue Library"],
  poRobotHospital: ["The Spare Part Infirmary"], poAllotments: ["The Tethered Allotments"], poRoofGarden: ["Please Touch the Grass"], poFirstDoorstep: ["The First Doorstep"],
};
const SCIFI_PEOPLE = ["Tare's", "Tun & Daughters'", "Mrs. Hatch's", "Osbert's", "Old Ballast's", "Miss Gantry's", "Unit Nine's", "Dr. Pallet's"];
const SCIFI_PLACES = ["Upper Hatch", "Refusal Cross", "Cargo Nine", "Lower Fourth", "Capsule Corner", "Treble Bend", "Second Stage", "Doorstep Rise"];
const SCIFI_STREETS = ["Tare Street", "Return Road", "Gantry Lane", "Parcel Row", "Standby Mews", "Perimeter Way", "Capsule Crescent", "Forwarding Avenue", "Bent Tube Hill", "Fragile Terrace"];
const SCIFI_PUBLIC = new Set<FacilityId>(["poReturned", "poWordOffice", "poTownHall", "poCourt", "poLibrary", "poRobotHospital", "poAllotments", "poRoofGarden", "poFirstDoorstep", "poMoonDock", "poWeather"]);

export const SCIFI_CITY: CityTheme = {
  id: "scifi", landmark: "poSortingHall", town: "scifi", squareWorks: true,
  boards: ["#0c1f5c", "#5c0a30", "#04424a", "#5a1408", "#2c1064"], boardsLit: ["#5ac8ff", "#ff2e7e", "#3cffd0", "#ffb31a", "#d08aff"],
  names: {
    works: "Grand Sorting Hall", own: SCIFI_NAMES, ownOdds: 1,
    people: SCIFI_PEOPLE, places: SCIFI_PLACES, streets: SCIFI_STREETS,
    public: SCIFI_PUBLIC, house: [1, 99],
  },
  freight: { out: SCIFI_FREIGHT, outSalt: 15, in: SCIFI_FREIGHT_IN, inSalt: 16 },
  cargo: SCIFI_TOWN, own: SCIFI_CARGO, traffic: HOVER_TRAFFIC, parked: null,
};
