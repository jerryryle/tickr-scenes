// Overpost's theme (citytheme.ts CityTheme): its landmark, whose trades fill it and what they are called, the freight
// it sends and is sent, and its traffic. What each trade sends and is sent is in cargo.ts (POST_CARGO), and the trades
// themselves are the ids in facilities.ts that start with "po".
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { HOVER_TRAFFIC } from "../vehiclekinds.ts";
import { POST_CARGO, POST_FREIGHT, POST_FREIGHT_IN, POST_TOWN } from "../cargo.ts";

// These are Overpost's names for its trades, its people, places and streets. The public places go by their place's
// name and never a proprietor's. A trade with a painted sign (src_world/art/post-adverts.ts POST_SIGNS) has the sign's
// name and no other, and always goes by it, so the tablet and the shop agree. (The HOT WET DINNER sign is the ladle
// shop's, src_world/designs/post/shops.ts posLadle, which any trade may keep. The Noodle Main has no sign.)
const POST_NAMES: Partial<Record<FacilityId, string[]>> = {
  poTubeFitters: ["Tun & Daughters"], poBellows: ["Second Wind"], poNoodleMain: ["The Noodle Main"], poWeather: ["Mild Weather"], poHoverRepair: ["Ding's Repairs"],
  poBillboards: ["Stamp & Sons"], poLasers: ["Quite Frankly"], poRobotTailor: ["Hem & Rivet"], poLadders: ["Up To A Point"], poGrocer: ["Moon & Sundry"],
  poNursery: ["The Bell Jar"], poHaberdasher: ["Gravity by the Yard"], poCafe: ["The Slow Lounge"], poHotel: ["The Pigeonhole"], poReturned: ["Returned Persons"],
  poMoonDock: ["The Lunar Dumb Waiter"], poDoorShop: ["Knock Twice", "Doors, Previously Front"], poFurniture: ["Sit Down, Please", "Sofa So High"],
  poLampShop: ["Small Worlds", "Saturn's Shades"], poBoxShop: ["Box & Slightly Larger Box", "The Empty Box"], poLaundry: ["The Updraught", "Hung Out to Fly"],
  poWordOffice: ["The Word Office"], poTownHall: ["Ground Floor Enquiries"], poCourt: ["Court of Unsolicited Mail"], poLibrary: ["Overdue Library"],
  poRobotHospital: ["The Spare Part Infirmary"], poAllotments: ["The Tethered Allotments"], poRoofGarden: ["Please Touch the Grass"], poFirstDoorstep: ["The First Doorstep"],
};
const POST_PEOPLE = ["Quill's", "Tun & Daughters'", "Mrs. Flap's", "Osbert's", "Old Blotter's", "Miss Treacle's", "Franklin's", "Dr. Pigeon's"];
const POST_PLACES = ["Upper Flap", "Franking Cross", "Pigeonhole", "Lower Fourth", "Capsule Corner", "Treble Bend", "Second Post", "Doorstep Rise"];
const POST_STREETS = ["Quill Street", "Return Road", "Gummed Lane", "Parcel Row", "Second-Class Mews", "Perforation Way", "Capsule Crescent", "Forwarding Avenue", "Bent Tube Hill", "Fragile Terrace"];
const POST_PUBLIC = new Set<FacilityId>(["poReturned", "poWordOffice", "poTownHall", "poCourt", "poLibrary", "poRobotHospital", "poAllotments", "poRoofGarden", "poFirstDoorstep", "poMoonDock", "poWeather"]);

export const POST_CITY: CityTheme = {
  id: "post", landmark: "poSortingHall", town: "post", squareWorks: true,
  boards: ["#1d3a5f", "#6e2440", "#1d4a50", "#7d2a1c", "#2c2438"],
  names: {
    works: "Grand Sorting Hall", own: POST_NAMES, ownOdds: 1,
    people: POST_PEOPLE, places: POST_PLACES, streets: POST_STREETS,
    public: POST_PUBLIC, house: [1, 99],
  },
  freight: { out: POST_FREIGHT, outSalt: 15, in: POST_FREIGHT_IN, inSalt: 16 },
  cargo: POST_TOWN, own: POST_CARGO, traffic: HOVER_TRAFFIC, parked: null,
};
