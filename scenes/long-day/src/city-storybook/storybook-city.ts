// The storybook city's theme (citytheme.ts CityTheme): its landmark, whose trades
// fill it and what they are called, the freight it sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { STORY_CARGO, STORY_FREIGHT, STORY_FREIGHT_IN, STORY_TOWN } from "../cargo.ts";
// These are the storybook city's names for its trades: a few of each that some of its blocks take,
// the rest being a proprietor's or a place's name and the trade's label (facilityName).
const STORY_NAMES: Partial<Record<FacilityId, string[]>> = {
  sbEmporium: ["Whatnots & Whosits", "The Thingamajiggery", "Oddments Emporium"], sbCornerNook: ["Pickle & Fizz", "The Snack Nook"],
  sbNoodlery: ["The Wobbly Noodle", "Soup on a Stilt"], sbFizzParlour: ["The Hiccup Inn", "Fizzwhistle Parlour"],
  sbBakery: ["The Bakery of Bewildering Buns", "Crumplecrust Bakers"], sbTeaHouse: ["Topsy Tea & Toast", "The Kettle Wobble"],
  sbGadgetry: ["Gizmos & Gadgetry", "Sprocket & Spring"], sbToyShop: ["The Whirligig Shop"], sbScarfShop: ["Scarves for All Weathers"],
  sbHatStacker: ["Hat Hat Hats", "The Tottering Topper"], sbScoopery: ["Scoop-de-Loop"], sbSnoozery: ["The Forty Winks"],
  sbDoodads: ["Department of Doodads", "Ministry of Whatsits"], sbTippyTower: ["The Tippy Tower"], sbUpsideInn: ["The Upside Inn"],
  sbMuseum: ["Museum of Mismatched Mittens"], sbSchool: ["Twiddledee Primary", "Twiddledum Academy"], sbPlayhouse: ["The Tumbledown Playhouse"],
  sbTinklery: ["Kazoo & Co.", "The Tinklebox"], sbSweetShop: ["The Gobstopper Shoppe", "Sugar Plum Sweets"], sbPartyShop: ["Hullabaloo Party Shop"],
  sbCloudLaundry: ["Sock Swap Suds", "The Fluff & Fold"], sbClockery: ["Tick-Tock Clockery"], sbGazebo: ["Jubilee Gazebo"],
};
const STORY_PEOPLE = ["Grubbleworth's", "Mrs. Fizzlewig's", "Old Snoodle's", "Bumbleby's", "Dr. Dibble's", "Twitchet's", "Nana Wobble's", "Pockle's"];
const STORY_PLACES = ["Wibbly", "Upper Tuft", "Gumdrop Hill", "Puddleby", "Lower Wobble", "Topsy", "Snorkel Green", "Higgledy"];
const STORY_STREETS = ["Wobble Way", "Tuftington Lane", "Gumdrop Row", "Curlicue Close", "Snorkberry Rise", "Fiddle Street", "Bumble Bend", "Puddle Lane"];
const STORY_PUBLIC = new Set<FacilityId>(["sbDoodads", "sbTippyTower", "sbMuseum", "sbSchool", "sbPlayhouse", "sbTrufflunkGrove", "sbSnorkberryPatch", "sbKiteMeadow", "sbGazebo", "sbUpsideInn"]);
// The storybook city's traffic is its own contraptions (storyvehicles.ts) and nothing else but the
// Ryder trucks, which are cartoonish there as the player's is (fleet.ts, `toon`).
const STORY_TRAFFIC: Record<string, number> = { hamster: 1.4, strider: 1.4, caterpillar: 0.8, pogo: 1.2, unicycle: 1.0, balloon: 0.8, teacup: 1.2, snail: 0.7, ryder: 0.8 };

export const STORYBOOK_CITY: CityTheme = {
  id: "storybook", landmark: "knittingWorks", town: "story", evergreen: true,
  names: {
    works: "Knitting Works", own: STORY_NAMES, ownOdds: 0.7,
    people: STORY_PEOPLE, places: STORY_PLACES, streets: STORY_STREETS,
    public: STORY_PUBLIC, house: [1, 99],
  },
  freight: { out: STORY_FREIGHT, outSalt: 5, in: STORY_FREIGHT_IN, inSalt: 8 },
  cargo: STORY_TOWN, own: STORY_CARGO, traffic: STORY_TRAFFIC, parked: "toon",
};
