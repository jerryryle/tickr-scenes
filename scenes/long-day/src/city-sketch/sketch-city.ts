// The sketch city's theme (citytheme.ts CityTheme): its landmark, whose trades
// fill it and what they are called, the freight it sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { INK_CARGO, INK_FREIGHT, INK_FREIGHT_IN, INK_TOWN } from "../cargo.ts";
// These are the sketch city's names for its trades, its people, places and streets; the public places
// go by their place's name and never a proprietor's.
const INK_NAMES: Partial<Record<FacilityId, string[]>> = {
  skPencilWorks: ["Cedar & Lead Pencil Co.", "Sharpwell Pencil Works"], skInkWorks: ["Blackwater Ink Works", "Indigo & Lamp Black Co."],
  skPaperMill: ["Foolscap Paper Mill", "Deckle Edge Mills"], skTypeFoundry: ["Serif & Sons Type Foundry"], skComicShop: ["Panel & Gutter Comics", "The Speech Bubble"],
  skCafe: ["The Doodle Café", "Crosshatch Coffee"], skDiner: ["The Sketchpad Diner"], skBookshop: ["Dog-Ear Books", "The Margin Bookshop"],
  skGazette: ["The Inkwell Gazette"], skStudios: ["Linework Studios", "Storyboard House"], skHotel: ["The Vellum Hotel"], skGallery: ["The Charcoal Gallery"],
};
const INK_PEOPLE = ["Quill's", "Mrs. Hatcher's", "Old Graves'", "Penrose's", "Dr. Smudge's", "Inkpen's", "Nib & Daughters'", "Scribner's"];
const INK_PLACES = ["Cedar Row", "Lamp Black", "Foolscap", "Upper Margin", "Easel Hill", "Graphite Green", "Old Press", "Deckle"];
const INK_STREETS = ["Pencil Lane", "Nib Street", "Quill Row", "Margin Road", "Easel Way", "Serif Street", "Foolscap Lane", "Crosshatch Close"];
const INK_PUBLIC = new Set<FacilityId>(["skGazette", "skLibrary", "skArtSchool", "skSchool", "skSketchingGreen", "skBandstand", "skDuckPond", "skGallery"]);
// The sketch city's traffic is its own vehicles, drawn for line (city-sketch/sketch-vehicles.ts):
// cars and vans most of it, the works' lorries now and then, and riders on two wheels. (No Ryder
// trucks: only the player's is drawn for line, truck.ts sketchLines.)
const SK_TRAFFIC: Record<string, number> = { skSedan: 2.0, skVan: 1.0, skNewsVan: 0.5, skTanker: 0.3, skRolls: 0.3, skMotorbike: 0.8, skScooter: 0.7, skBicycle: 0.9 };

export const SKETCH_CITY: CityTheme = {
  id: "sketch", landmark: "printingWorks", town: "ink",
  names: {
    works: "Printing Works", own: INK_NAMES, ownOdds: 0.7,
    people: INK_PEOPLE, places: INK_PLACES, streets: INK_STREETS,
    public: INK_PUBLIC, house: [1, 99],
  },
  freight: { out: INK_FREIGHT, outSalt: 9, in: INK_FREIGHT_IN, inSalt: 10 },
  cargo: INK_TOWN, own: INK_CARGO, traffic: SK_TRAFFIC, parked: null,
};
