// Otherwise's theme (citytheme.ts CityTheme): its landmark, what its trades are called, the freight it sends and is sent, and its
// traffic. What each trade sends and is sent is in cargo.ts (SURREAL_CARGO), and the trades themselves are in facilities.ts.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { SURREAL_CARGO, SURREAL_FREIGHT, SURREAL_FREIGHT_IN, SURREAL_TOWN } from "../cargo.ts";

// The Sign Law lets no shop put up the name of a thing that it sells. Each shop's sign is therefore about something else, and each place of
// business has signs of its own here, so that its label (facilities.ts), which does say what it is, is never painted on it.
const SURREAL_SIGNS: Partial<Record<FacilityId, string[]>> = {
  owBaker: ["Umbrellas", "Not Bread", "Perhaps Fish", "Fog", "Quiet Bells", "The Smaller Half"],
  owHatter: ["Two Left", "As Advertised", "Moonlight by Weight", "Left Gloves", "Long Spoons", "Uncles"],
  owGlazier: ["Mostly Stairs", "Half a Piano", "Echoes Repaired", "Nothing Further", "Lighthouse", "Anchors"],
  owIronmonger: ["Thursday", "Six of Something", "A Quantity of Swans", "Tuesday's", "One Trombone", "Yesterday's Hats"],
  owGrocer: ["Not the Apple", "Doors Only", "Corners", "Small Distances", "The Late Mr Tiddy", "Hats Within Reason"],
  owFramer: ["Previously", "Slightly Later", "Gravity", "Plain Thunder", "Somebody's Aunt", "Loose Ends"],
  owClockmender: ["Once Was Enough", "Nearly New Weather", "Shadows Turned", "Up to a Point", "Maps of Indoors", "Good Evening"],
  owUmbrellas: ["The Other Shop", "Same Again", "No Relation", "Ask Next Door", "The Usual", "Second Thoughts"],
  owKeyCutter: ["Exhibit B", "Under Review", "Opposite", "Whereas", "Without Admission", "Hereinafter"],
  owTeaRoom: ["Closed", "Likewise", "Sold as Seen", "Spare Afternoons", "The Item in Question"],
  owInsurer: ["Hush and Whereas", "Plumb, Level and True", "Standing, Sitting and Lying", "Grudge and Daughters", "Overleaf and Overleaf", "Likely and Unlikely"],
  owStairOffice: ["Thrupp and His Shadow", "Mild, Milder and Stern", "Last and Resort"],
  owRates: ["Pargeter against Pargeter", "Settle and Regret", "Quibble and Nought", "Seldom and Rush"],
  owSurvey: ["Aforementioned and Sons", "Tidy, Tiddy and Tide", "Wray and Nearly Wray"],
  owAwards: ["Clause and Effect", "Bland, Bland and Furious", "Dodder, Doubt and Company"],
  owHotel: ["Fallow, Fallow and the Other Fallow", "The Previous Hotel", "Hotel Elsewhere"],
  owGasworks: ["Dark by Day", "Light and Contrary"],
  owClothHall: ["Stand Easy", "Folded Goods"],
  owLoafWorks: ["No. 12 Noon", "Rising Shortly"],
  owPropMaker: ["Lean Here", "Moderate Support"],
  owClockYard: ["Lie Flat", "Mostly Noon"],
  owClockGarden: ["Clock Garden"],
  owCrease: ["The Fold", "Lower Crease", "The Crease"],
};
const SURREAL_STREETS = ["Ordinary Street", "Far End Street", "Easel Street", "Tiddy Street", "Thumb Street", "Pattern Street", "Washstand Street", "Gale Street", "Mutch Street", "Settled Street"];
const SURREAL_PUBLIC = new Set<FacilityId>(["owClockGarden", "owCrease"]);
// The town's traffic is the ordinary traffic of any quiet town.
const SURREAL_TRAFFIC: Record<string, number> = { sedan: 3.2, hatch: 2, wagon: 1.5, van: 1.6, taxi: 1.2, pickup: 0.6, bus: 0.6, ryder: 0.8 };

export const SURREAL_CITY: CityTheme = {
  id: "surreal", landmark: "owAfternoons", town: "surreal", squareWorks: true,
  names: {
    works: "Afternoon Depot", own: SURREAL_SIGNS, ownOdds: 1,
    people: ["Tiddy's", "Gale's"], places: ["Otherwise"], streets: SURREAL_STREETS,
    public: SURREAL_PUBLIC, house: [1, 88],
  },
  freight: { out: SURREAL_FREIGHT, outSalt: 17, in: SURREAL_FREIGHT_IN, inSalt: 18 },
  cargo: SURREAL_TOWN, own: SURREAL_CARGO, traffic: SURREAL_TRAFFIC, parked: null,
};
