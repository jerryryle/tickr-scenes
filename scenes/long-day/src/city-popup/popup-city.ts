// The pop-up town's theme (citytheme.ts CityTheme): its landmark, whose trades
// fill it and what they are called, the freight it sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { POP_CARGO, POP_FREIGHT, POP_FREIGHT_IN, POP_TOWN } from "../cargo.ts";
// These are the pop-up city's names for its trades, its people, places and streets; the public places
// go by their place's name and never a proprietor's.
const POP_NAMES: Partial<Record<FacilityId, string[]>> = {
  ppLanternMaker: ["The Glowing Pleat", "Lampion & Daughters"], ppUmbrellaMaker: ["Rainfold Umbrellas", "The Painted Fan"],
  ppOrigamiShop: ["The Paper Crane", "Valley & Mountain Folds"], ppCardShop: ["Many Happy Returns", "The Pop-Up Post"],
  ppToyTheatre: ["Proscenium & Sons", "The Cardboard Curtain"], ppMapFolder: ["Fold-Along Maps", "The Compass Rose Map Co."],
  ppConcertinaMaker: ["Squeezebox & Co.", "The Bellows Shop"], ppTentMaker: ["Guy Rope & Peg", "The Striped Awning Co."],
  ppChairWorks: ["Flip-Seat Chair Works", "Sit & Stow Chairs"], ppFlorist: ["Tissue & Bloom", "The Crepe Paper Rose"],
  ppConfectioner: ["The Twisted Wrapper", "Humbug & Twist"], ppBakery: ["The Folded Crust"], ppGrocer: ["Pleat & Parcel Grocers"],
};
const POP_PEOPLE = ["Crease's", "Mrs. Tuck's", "Old Hinge's", "Pleatworth's", "Dr. Scissors'", "Flapjack's", "Gatefold & Sons'", "Mother Mitre's"];
const POP_PLACES = ["Tab & Slot", "Gatefold", "Upper Crease", "Spine Hill", "Flap Green", "Old Score", "Valley Fold", "Cut Corner"];
const POP_STREETS = ["Crease Lane", "Flap Street", "Hinge Row", "Spine Road", "Gatefold Way", "Tuck Street", "Pleat Lane", "Scissor Close"];
const POP_PUBLIC = new Set<FacilityId>(["ppKiteGreen", "ppBandstand", "ppBoatingPond"]);
// The pop-up town's traffic is its own cut-paper vehicles (city-popup/popup-vehicles.ts): paper
// cars most of it, then boat taxis and tricycles, and the bus, the lorry and the two carts now
// and then. (No Ryder trucks: only the player's is cut paper.)
const PCAR_TRAFFIC: Record<string, number> = { pcarSedan: 2.0, pcarBoat: 0.8, pcarTrike: 0.8, pcarBus: 0.4, pcarLorry: 0.4, pcarLantern: 0.5, pcarUmbrella: 0.5 };

export const POPUP_CITY: CityTheme = {
  id: "popup", landmark: "boxWorks", town: "pop", squareWorks: true,
  names: {
    works: "Box Works", own: POP_NAMES, ownOdds: 0.7,
    people: POP_PEOPLE, places: POP_PLACES, streets: POP_STREETS,
    public: POP_PUBLIC, house: [1, 99],
  },
  freight: { out: POP_FREIGHT, outSalt: 11, in: POP_FREIGHT_IN, inSalt: 12 },
  cargo: POP_TOWN, own: POP_CARGO, traffic: PCAR_TRAFFIC, parked: "card",
};
