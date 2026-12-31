// Otherwise's theme (citytheme.ts CityTheme): its landmark, what its trades are called, the freight it sends and is sent, and its
// traffic. What each trade sends and is sent is in cargo.ts (SURREAL_CARGO), and the trades themselves are in facilities.ts.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { SURREAL_CARGO, SURREAL_FREIGHT, SURREAL_FREIGHT_IN, SURREAL_TOWN } from "../cargo.ts";

// The Sign Law lets no shop put up the name of a thing that it sells. Each shop's sign is therefore about something else, and each place of
// business has a sign of its own here, so that its label (facilities.ts), which does say what it is, is never painted on it.
const SURREAL_SIGNS: Partial<Record<FacilityId, string[]>> = {
  owBaker: ["Umbrellas", "Umbrellas & Son"], owHatter: ["Fresh Fish", "Fish, Most Days"], owGlazier: ["Ladders", "Formerly Ladders"],
  owIronmonger: ["Thursday", "Also Thursday"], owGrocer: ["Slow Trains", "Trains, Slow"], owFramer: ["Soup", "Soup Within"],
  owClockmender: ["Geese", "Geese, Wholesale"], owUmbrellas: ["Bread & Loaves", "Loaves"], owKeyCutter: ["Postage", "A Little Postage"],
  owTeaRoom: ["Boots", "Boots, Both Feet"],
  owInsurer: ["Upright Assurance", "Mutual & Level", "The Prudent Hat"], owStairOffice: ["Ground Floor Only", "No Upper Floors"],
  owRates: ["Office of Appearances", "Rates by Shadow"], owSurvey: ["The Thumb", "The Other Thumb"], owAwards: ["Three Floors", "Any Wall"], owHotel: ["Hotel Elsewhere", "The Previous Hotel"],
  owGasworks: ["Dark by Day", "Light & Contrary"], owClothHall: ["Stand Easy", "Folded Goods"], owLoafWorks: ["No. 12 Noon", "Rising Shortly"],
  owPropMaker: ["Lean Here", "Moderate Support"], owClockYard: ["Lie Flat", "Mostly Noon"],
  owClockGarden: ["Clock Garden"], owCrease: ["The Fold", "Lower Crease", "The Crease"],
};
const SURREAL_STREETS = ["Ordinary Street", "Far End Street", "Easel Street", "Comb Street", "Washstand Row", "Thumb Street", "Oriel Street", "Doorstep Row", "Slate Street", "Candle Row"];
const SURREAL_PUBLIC = new Set<FacilityId>(["owClockGarden", "owCrease"]);
// The town's traffic is the ordinary traffic of any quiet town.
const SURREAL_TRAFFIC: Record<string, number> = { sedan: 3.2, hatch: 2, wagon: 1.5, van: 1.6, taxi: 1.2, pickup: 0.6, bus: 0.6, ryder: 0.8 };

export const SURREAL_CITY: CityTheme = {
  id: "surreal", landmark: "owAfternoons", town: "surreal", squareWorks: true,
  names: {
    works: "Afternoon Depot", own: SURREAL_SIGNS, ownOdds: 1,
    people: ["Pell's", "Gale's"], places: ["Otherwise"], streets: SURREAL_STREETS,
    public: SURREAL_PUBLIC, house: [1, 88],
  },
  freight: { out: SURREAL_FREIGHT, outSalt: 17, in: SURREAL_FREIGHT_IN, inSalt: 18 },
  cargo: SURREAL_TOWN, own: SURREAL_CARGO, traffic: SURREAL_TRAFFIC, parked: null,
};
