// The whimsy city's theme (citytheme.ts CityTheme): its landmark, whose trades
// fill it and what they are called, the freight it sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { WHIMSY_CARGO, WHIMSY_FREIGHT, WHIMSY_FREIGHT_IN, WHIMSY_TOWN } from "../cargo.ts";
// These are the whimsy city's names for its trades: a few of each that some of its blocks take,
// the rest being a proprietor's or a place's name and the trade's label (facilityName).
const WHIMSY_NAMES: Partial<Record<FacilityId, string[]>> = {
  whEmporium: ["Whatnots & Whosits", "The Thingamajiggery", "Oddments Emporium"], whCornerNook: ["Pickle & Fizz", "The Snack Nook"],
  whNoodlery: ["The Wobbly Noodle", "Soup on a Stilt"], whFizzParlour: ["The Hiccup Inn", "Fizzwhistle Parlour"],
  whBakery: ["The Bakery of Bewildering Buns", "Crumplecrust Bakers"], whTeaHouse: ["Topsy Tea & Toast", "The Kettle Wobble"],
  whGadgetry: ["Gizmos & Gadgetry", "Sprocket & Spring"], whToyShop: ["The Whirligig Shop"], whScarfShop: ["Scarves for All Weathers"],
  whHatStacker: ["Hat Hat Hats", "The Tottering Topper"], whScoopery: ["Scoop-de-Loop"], whSnoozery: ["The Forty Winks"],
  whDoodads: ["Department of Doodads", "Ministry of Whatsits"], whTippyTower: ["The Tippy Tower"], whUpsideInn: ["The Upside Inn"],
  whMuseum: ["Museum of Mismatched Mittens"], whSchool: ["Twiddledee Primary", "Twiddledum Academy"], whPlayhouse: ["The Tumbledown Playhouse"],
  whTinklery: ["Kazoo & Co.", "The Tinklebox"], whSweetShop: ["The Gobstopper Shoppe", "Sugar Plum Sweets"], whPartyShop: ["Hullabaloo Party Shop"],
  whCloudLaundry: ["Sock Swap Suds", "The Fluff & Fold"], whClockery: ["Tick-Tock Clockery"], whGazebo: ["Jubilee Gazebo"],
};
const WHIMSY_PEOPLE = ["Grubbleworth's", "Mrs. Fizzlewig's", "Old Snoodle's", "Bumbleby's", "Dr. Dibble's", "Twitchet's", "Nana Wobble's", "Pockle's"];
const WHIMSY_PLACES = ["Wibbly", "Upper Tuft", "Gumdrop Hill", "Puddleby", "Lower Wobble", "Topsy", "Snorkel Green", "Higgledy"];
const WHIMSY_STREETS = ["Wobble Way", "Tuftington Lane", "Gumdrop Row", "Curlicue Close", "Snorkberry Rise", "Fiddle Street", "Bumble Bend", "Puddle Lane"];
const WHIMSY_PUBLIC = new Set<FacilityId>(["whDoodads", "whTippyTower", "whMuseum", "whSchool", "whPlayhouse", "whTrufflunkGrove", "whSnorkberryPatch", "whKiteMeadow", "whGazebo", "whUpsideInn"]);
// The whimsy city's traffic is its own contraptions (whimsyvehicles.ts) and nothing else but the
// Ryder trucks, which are cartoonish there as the player's is (fleet.ts, `toon`).
const WHIMSY_TRAFFIC: Record<string, number> = { hamster: 1.4, strider: 1.4, caterpillar: 0.8, pogo: 1.2, unicycle: 1.0, balloon: 0.8, teacup: 1.2, snail: 0.7, ryder: 0.8 };

export const WHIMSY_CITY: CityTheme = {
  id: "whimsy", landmark: "knittingWorks", town: "whimsy", evergreen: true,
  names: {
    works: "Knitting Works", own: WHIMSY_NAMES, ownOdds: 0.7,
    people: WHIMSY_PEOPLE, places: WHIMSY_PLACES, streets: WHIMSY_STREETS,
    public: WHIMSY_PUBLIC, house: [1, 99],
  },
  freight: { out: WHIMSY_FREIGHT, outSalt: 5, in: WHIMSY_FREIGHT_IN, inSalt: 8 },
  cargo: WHIMSY_TOWN, own: WHIMSY_CARGO, traffic: WHIMSY_TRAFFIC, parked: "toon",
};
