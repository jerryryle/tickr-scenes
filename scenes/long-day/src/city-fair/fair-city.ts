// The fair town's theme (citytheme.ts CityTheme): its landmark, whose trades fill it and what they
// are called, the freight it sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { FAIR_CARGO, FAIR_FREIGHT, FAIR_FREIGHT_IN, FAIR_TOWN } from "../cargo.ts";
import { VEHICLE_KINDS } from "../vehiclekinds.ts";
// These are the fair town's names for its trades, its people, places and streets; the public places
// go by their place's name and never a proprietor's.
const FAIR_NAMES: Partial<Record<FacilityId, string[]>> = {
  frRobotWorks: ["Servo & Sons Robot Works", "The Helpful Machine Co."], frKitchenWorks: ["Push-Button Kitchens", "The Atomic Kitchen Co."],
  frPlasticsPlant: ["Polymer Park Plastics", "Tulip Moulding Co."], frTelevisionCo: ["Spectrum Colour Television", "Tomorrow's Television Co."],
  frRocketWorks: ["Countdown Model Rockets", "Apogee Rocket Works"], frAutomat: ["The Coin-Op Automat", "Horizon Automat"],
  frSaucerDiner: ["The Flying Saucer", "Orbit Diner"], frHiFiShop: ["Stereophonic House", "The Long-Player"],
  frFurnitureShowroom: ["Contour Modern Furniture", "The Living Room of Tomorrow"], frSouvenirShop: ["Fair Mementos", "The Needle Shop"],
  frPicturephone: ["The Picturephone Bureau"], frSupermarket: ["Shop-a-Matic Supermarket", "Super Thrift-o-Mart"], frPavilion: ["Pavilion of Progress", "The Hall of Tomorrow"],
};
const FAIR_PEOPLE = ["Dr. Zenith's", "Mrs. Orbit's", "Old Sputnik's", "Stellar's", "Professor Ion's", "Comet & Daughters'", "Nova's", "Mr. Jetstream's"];
const FAIR_PLACES = ["Telstar", "Unity Plaza", "Horizon", "Satellite Hill", "Monorail Square", "Atomic Green", "Gemini", "Pavilion Row"];
const FAIR_STREETS = ["Telstar Way", "Orbit Lane", "Gemini Road", "Monorail Avenue", "Satellite Drive", "Comet Street", "Jetstream Lane", "Zenith Close"];
const FAIR_PUBLIC = new Set<FacilityId>(["frPavilion", "frPicturephone", "frFountainCourt", "frSculptureGarden", "frBandshell"]);
// The fair town's traffic is, for now, the modern towns' own (vehiclekinds.ts).
const FAIR_TRAFFIC: Record<string, number> = Object.fromEntries(VEHICLE_KINDS.filter((k) => k.weight > 0).map((k) => [k.id, k.weight]));

export const FAIR_CITY: CityTheme = {
  id: "fair", landmark: "fairground", town: "fair",
  names: {
    works: "Fairground", own: FAIR_NAMES, ownOdds: 0.7,
    people: FAIR_PEOPLE, places: FAIR_PLACES, streets: FAIR_STREETS,
    public: FAIR_PUBLIC, house: [1, 99],
  },
  freight: { out: FAIR_FREIGHT, outSalt: 13, in: FAIR_FREIGHT_IN, inSalt: 14 },
  cargo: FAIR_TOWN, own: FAIR_CARGO, traffic: FAIR_TRAFFIC, parked: "atomic",
};
