// The goods catalog (concept doc, "Goods catalog"): 57 cargo types in four rarity tiers. Each
// type says where it comes from, where it may go, which truck carries it, how many units a
// consignment has and how many pallet slots one unit takes. Phase 7 adds the 3D shapes and the
// driver's handling animation; `handling` is recorded here for it.
import type { TruckModel } from "./truckspec.ts";
import type { FacilityId } from "./facilities.ts";

type Tier = "common" | "uncommon" | "rare" | "humorous";
export type Handling = "carry" | "handTruck" | "palletJack" | "roll" | "walkOn" | "push" | "teamLift" | "flatbed" | "tow";
interface CargoType {
  id: string; name: string; tier: Tier; handling: Handling;
  from: FacilityId[]; to: FacilityId[];
  truck: TruckModel;             // the truck it needs (box16 loads also fit a box26)
  units: [number, number];       // units per consignment
  slots: number;                 // pallet slots per unit
  season?: "winter" | "autumn";
}

const cargoType = (id: string, name: string, tier: Tier, handling: Handling, from: FacilityId[], to: FacilityId[],
           truck: TruckModel, units: [number, number], slots: number, season?: CargoType["season"]): CargoType =>
  ({ id, name, tier, handling, from, to, truck, units, slots, season });

// Who takes another city's exports in the themed towns that have facilities of their own: shops, homes, and places to
// eat or stay. Every city can take every other's, whether or not a road joins them now (test/themecargo.ts).
const SHOPS: FacilityId[] = ["whEmporium", "whCornerNook", "whDoodads", "skStationer", "skNewsagent", "skGrocer", "ppCardShop", "ppOrigamiShop", "ppGrocer",
  "frSouvenirShop", "frSupermarket", "poBoxShop", "poGrocer", "poReturned", "kdGrocer", "kdPotShop", "kdToolShop",
  "owGrocer", "owHatter", "owUmbrellas", "owFramer"];
const HOMES: FacilityId[] = ["whPodHouse", "whTeeterFlats", "skHouse", "skFlats", "ppHouse", "ppFlats", "frHouse", "frApartments", "poHouse", "poFlats", "kdHouse", "kdFlats", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"];
const TABLES: FacilityId[] = ["whTeaHouse", "whNoodlery", "whUpsideInn", "skCafe", "skDiner", "skHotel", "ppBakery", "ppConfectioner", "frSaucerDiner", "frAutomat", "poCafe", "poHotel", "kdCafe", "kdBakery", "kdHotel", "owTeaRoom", "owHotel"];
// Those of `lists` outside the town whose facilities' ids start with `own`, which lists its own.
const away = (own: string, ...lists: FacilityId[][]) => lists.flat().filter((f) => !f.startsWith(own));

export const CARGO: CargoType[] = [
  // Common (about 70% of loads).
  cargoType("boxes", "Boxes", "common", "handTruck", ["dc"], ["retail", "office", "residence"], "box26", [6, 16], 0.5),
  cargoType("parcels", "Parcels", "common", "carry", ["parcelHub"], ["residence", "office", "apartment"], "box16", [4, 12], 0.25),
  cargoType("pallets", "Pallets", "common", "palletJack", ["dc", "ryderWarehouse"], ["bigBox", "grocery"], "tractor", [4, 8], 1),
  cargoType("carTires", "Car tires", "common", "roll", ["tireDist"], ["autoShop", "dealership"], "box26", [8, 24], 0.25),
  cargoType("truckTires", "Truck tires", "common", "roll", ["tireDist"], ["ryderService"], "box26", [4, 10], 0.5),
  cargoType("drums", "Steel drums", "common", "roll", ["chemPlant"], ["factory", "autoShop"], "box26", [4, 10], 0.5),
  cargoType("beverages", "Beverages", "common", "handTruck", ["bottling"], ["grocery", "cornerStore"], "box26", [8, 20], 0.25),
  cargoType("kegs", "Beer kegs", "common", "handTruck", ["brewery"], ["bar", "stadium", "sportsBar"], "box26", [6, 16], 0.25),
  cargoType("produce", "Produce", "common", "handTruck", ["farmCoop"], ["grocery", "restaurant"], "box26", [6, 14], 1 / 3),
  cargoType("bagged", "Bagged goods", "common", "palletJack", ["mill"], ["bakery", "hardware", "construction"], "box26", [2, 6], 1),
  cargoType("paper", "Paper & supplies", "common", "handTruck", ["paperMill"], ["officeTower", "office"], "box26", [6, 14], 0.25),
  cargoType("appliances", "Appliances", "common", "handTruck", ["applianceWh"], ["residence", "apartment"], "box26", [2, 5], 1),
  cargoType("mattresses", "Mattresses", "common", "teamLift", ["furnitureWh"], ["residence", "hotel", "apartment"], "box26", [2, 6], 2),   // stood on edge along the bed, against its walls
  cargoType("restaurantSupply", "Restaurant supply", "common", "handTruck", ["foodServiceWh"], ["restaurant", "diner"], "box16", [4, 10], 1 / 3),
  // Uncommon (20%).
  cargoType("motorcycles", "Motorcycles", "uncommon", "push", ["motoDepot"], ["dealership", "residence"], "box26", [1, 4], 1),
  cargoType("bicycles", "Bicycles", "uncommon", "carry", ["bikeWh"], ["bikeShop"], "box16", [4, 10], 0.25),
  cargoType("sofa", "Sofa", "uncommon", "teamLift", ["furnitureWh"], ["residence", "apartment"], "box26", [1, 2], 2),
  cargoType("tvs", "Big-screen TVs", "uncommon", "carry", ["electronicsDC"], ["electronicsStore", "sportsBar"], "box26", [3, 8], 0.5),
  cargoType("lumber", "Lumber", "uncommon", "flatbed", ["lumberYard"], ["construction"], "flatbed", [2, 4], 2),
  cargoType("pipe", "Pipe bundles", "uncommon", "flatbed", ["plumbingSupply"], ["construction"], "flatbed", [2, 4], 2),
  cargoType("serverRacks", "Server racks", "uncommon", "push", ["electronicsDC"], ["dataCenter"], "box26", [2, 6], 1),
  cargoType("xmasTrees", "Christmas trees", "uncommon", "carry", ["treeFarm"], ["treeLot"], "flatbed", [8, 20], 0.25, "winter"),
  cargoType("pumpkins", "Pumpkins", "uncommon", "palletJack", ["farm", "pumpkinPatch"], ["grocery", "pumpkinPatch"], "box26", [2, 6], 1, "autumn"),
  cargoType("flowers", "Flowers", "uncommon", "carry", ["greenhouse"], ["florist", "weddingVenue"], "box16", [4, 12], 0.25),
  cargoType("frozen", "Frozen goods", "uncommon", "handTruck", ["coldStorage"], ["grocery", "iceCream"], "reefer", [6, 14], 0.5),
  cargoType("medical", "Medical supplies", "uncommon", "handTruck", ["medicalDC"], ["hospital", "pharmacy"], "box16", [4, 10], 1 / 3),
  cargoType("canoes", "Canoes & kayaks", "uncommon", "teamLift", ["outfitterDC"], ["outfitter", "marina"], "box26", [2, 5], 1),
  // (By the sea: facilities.ts waterfrontAt. SEA_CARGO.)
  cargoType("seafood", "Fresh seafood", "uncommon", "handTruck", ["fishMarket", "coldStorage"], ["restaurant", "grocery", "seafood"], "reefer", [6, 14], 1 / 3),
  cargoType("shipStores", "Ship's stores", "uncommon", "palletJack", ["foodServiceWh", "dc"], ["shipChandler"], "box26", [2, 5], 1),
  cargoType("surfboards", "Surfboards", "uncommon", "carry", ["outfitterDC", "dc"], ["surfShop"], "box16", [3, 8], 0.25),
  cargoType("nets", "Nets & rope", "uncommon", "handTruck", ["shipChandler"], ["fishMarket", "marina", "boatyard"], "box16", [3, 8], 0.5),
  cargoType("vending", "Vending machines", "uncommon", "push", ["vendingDepot"], ["office", "school"], "box26", [1, 3], 1),
  // Rare (8%).
  cargoType("grandPiano", "Grand piano", "rare", "push", ["pianoMaker"], ["concertHall"], "box26", [1, 1], 3),
  cargoType("upright", "Upright piano", "rare", "push", ["musicStore"], ["residence", "school"], "box26", [1, 1], 1),
  cargoType("arcade", "Arcade cabinets", "rare", "push", ["gameDist"], ["arcade", "bar"], "box26", [2, 5], 1),
  cargoType("hotTub", "Hot tub", "rare", "palletJack", ["spaWh"], ["residence"], "box26", [1, 1], 4),
  cargoType("jetSki", "Jet ski", "rare", "push", ["marineDealer"], ["marina"], "box26", [1, 2], 2),
  cargoType("cheese", "Giant cheese wheel", "rare", "roll", ["creamery"], ["deli"], "reefer", [1, 1], 1),
  cargoType("cake", "Wedding cake", "rare", "carry", ["bakery"], ["weddingVenue"], "reefer", [1, 1], 1),
  cargoType("gym", "Gym equipment", "rare", "push", ["fitnessDC"], ["gym"], "box26", [3, 8], 1),
  cargoType("museumCrate", "Museum crate", "rare", "palletJack", ["artStorage"], ["museum"], "box26", [1, 2], 2),
  // Humorous (2%, tunable with humorFrequency).
  cargoType("cow", "A cow", "humorous", "walkOn", ["farm"], ["pettingZoo", "countyFair"], "box26", [1, 1], 3),
  cargoType("goats", "Goats", "humorous", "walkOn", ["farm"], ["goatYoga"], "box26", [3, 5], 0.5),
  cargoType("gorilla", "Inflatable gorilla", "humorous", "teamLift", ["partySupply"], ["dealership"], "box26", [1, 1], 4),
  cargoType("doughnut", "Giant doughnut sign", "humorous", "flatbed", ["signShop"], ["doughnutShop"], "flatbed", [1, 1], 4),
  cargoType("ducks", "Rubber ducks", "humorous", "palletJack", ["toyImporter"], ["toyStore"], "box26", [1, 1], 2),
  cargoType("gnomes", "Garden gnomes (40)", "humorous", "palletJack", ["gardenDC"], ["gardenCenter"], "box26", [1, 1], 1),
  cargoType("bowling", "Bowling balls", "humorous", "roll", ["bowlingSupply"], ["bowlingAlley"], "box16", [1, 2], 1),
  cargoType("penguin", "Penguin crate", "humorous", "handTruck", ["aquariumTransfer"], ["aquarium"], "reefer", [1, 1], 1),   // (on the hand truck: the reefer's lift gate is too short for a pallet jack and the driver)
  cargoType("trophy", "World's Best Driver trophy", "humorous", "carry", ["trophyShop"], ["ryderOffice"], "box16", [1, 1], 0.25),
  cargoType("envelope", "One tiny envelope", "humorous", "carry", ["lawOffice"], ["courthouse"], "box26", [1, 1], 12),
  cargoType("sailboat", "Sailboat", "humorous", "tow", ["boatyard"], ["marina"], "flatbed", [1, 1], 4),
  cargoType("toilet", "Portable toilet", "humorous", "teamLift", ["sanitationDepot"], ["construction"], "flatbed", [1, 2], 2),
  // The whimsy city's goods (WHIMSY_CARGO) are drawn only there, and carried by hand, on the
  // hand truck, rolled or lifted between two. Each goes between its trades (facilities.ts, the wh
  // ids) and its knitting works. The works' bolts of knitting and cloud cushions go on as freight to
  // the next city, so they also go to that city's facilities.
  cargoType("knitwear", "Bolts of knitting", "uncommon", "roll", ["knittingWorks"], ["whScarfShop", "whEmporium", "whMuseum", "whHatStacker",
    "retail", "outfitter", "toyStore", "cornerStore", "bigBox", "laundromat", "partySupply", ...away("wh", SHOPS)], "box26", [4, 10], 0.5),
  cargoType("cloudCushions", "Cloud cushions", "uncommon", "carry", ["knittingWorks", "whCloudLaundry"], ["whSnoozery", "whUpsideInn", "whPodHouse", "whTeeterFlats", "whTippyTower",
    "hotel", "residence", "retail", "apartment", "outfitter", ...away("wh", HOMES)], "box26", [3, 8], 0.5),
  cargoType("gumdrops", "Sacks of gumdrops", "common", "handTruck", ["whGumdropMill"], ["whSweetShop", "whBakery", "whScoopery", "whCornerNook", "whFizzParlour"], "box26", [6, 14], 0.5),
  cargoType("fizzPop", "Crates of fizzy pop", "common", "handTruck", ["whFizzWorks"], ["whCornerNook", "whFizzParlour", "whNoodlery", "whPlayhouse", "whGazebo"], "box26", [6, 16], 0.5),
  cargoType("yarnBalls", "Baskets of yarn", "common", "carry", ["whSpinnery"], ["knittingWorks", "whScarfShop", "whHatStacker", "whPodHouse", "whTeeterFlats"], "box16", [3, 8], 0.25),
  cargoType("springs", "Crates of springs", "common", "handTruck", ["whSpringWorks"], ["whGadgetry", "whClockery", "whTinklery", "whToyShop"], "box26", [6, 14], 0.5),
  cargoType("jamJars", "Snorkberry jam", "common", "handTruck", ["whJammery"], ["whBakery", "whTeaHouse", "whCornerNook", "whSweetShop", "whPodHouse", "whTeeterFlats"], "box26", [6, 14], 1 / 3),
  cargoType("buns", "Trays of buns", "common", "carry", ["whBakery"], ["whTeaHouse", "whNoodlery", "whSchool", "whUpsideInn", "whGazebo", "whDoodads"], "box16", [3, 8], 0.25),
  cargoType("snorkberries", "Baskets of snorkberries", "common", "carry", ["whSnorkberryPatch"], ["whJammery", "whBakery", "whScoopery", "whCornerNook"], "box16", [3, 8], 0.25),
  cargoType("trufflunkTufts", "Trufflunk tufts", "common", "carry", ["whTrufflunkGrove"], ["whSpinnery", "knittingWorks", "whSnoozery"], "box26", [3, 8], 0.5),
  cargoType("rainbowJars", "Bottled rainbows", "uncommon", "handTruck", ["whRainbowRefinery"], ["whTeaHouse", "whNoodlery", "whEmporium", "whBakery", "whUpsideInn", "whFizzParlour"], "box26", [4, 10], 1 / 3),
  cargoType("lollipops", "Giant lollipops", "uncommon", "carry", ["whGumdropMill"], ["whSweetShop", "whScoopery", "whCornerNook", "whPartyShop", "whSchool", "whToyShop"], "box16", [2, 6], 0.25),
  cargoType("windupToys", "Wind-up toys", "uncommon", "handTruck", ["whGadgetry"], ["whToyShop", "whEmporium", "whSchool", "whPartyShop"], "box26", [4, 10], 0.5),
  cargoType("balloons", "Balloon bunches", "uncommon", "carry", ["whPartyShop"], ["whSchool", "whPlayhouse", "whKiteMeadow", "whGazebo", "whTeaHouse", "whToyShop"], "box16", [2, 6], 0.5),
  cargoType("musicBoxes", "Music boxes", "uncommon", "carry", ["whTinklery"], ["whPlayhouse", "whUpsideInn", "whPodHouse", "whMuseum", "whEmporium"], "box16", [2, 6], 0.25),
  cargoType("bubbleBarrels", "Barrels of bubbles", "uncommon", "roll", ["whBubbleWorks"], ["whCloudLaundry", "whPartyShop", "whPlayhouse", "whFizzParlour"], "box26", [3, 8], 0.5),
  cargoType("hatStacks", "Hat stacks", "uncommon", "carry", ["whHatStacker"], ["whPodHouse", "whTeeterFlats", "whPlayhouse", "whUpsideInn", "whEmporium", "whMuseum"], "box16", [2, 6], 0.25),
  cargoType("cuckooClocks", "Cuckoo clocks", "uncommon", "carry", ["whClockery"], ["whPodHouse", "whUpsideInn", "whTippyTower", "whDoodads", "whEmporium", "whSchool"], "box16", [2, 6], 0.25),
  cargoType("doodads", "Crates of doodads", "uncommon", "handTruck", ["whGadgetry"], ["whDoodads", "whTippyTower", "whMuseum", "whSchool", "whEmporium"], "box26", [4, 10], 0.5),
  cargoType("kites", "Kites", "uncommon", "carry", ["whToyShop"], ["whKiteMeadow", "whSchool", "whPartyShop", "whPodHouse"], "box16", [2, 6], 0.25),
  cargoType("upsideCake", "Upside-down cake", "rare", "carry", ["whBakery"], ["whGazebo", "whUpsideInn", "whTeaHouse"], "box16", [1, 1], 0.5),
  cargoType("longScarf", "A very long scarf", "rare", "teamLift", ["knittingWorks", "whScarfShop"], ["whMuseum", "whTippyTower"], "box26", [1, 1], 2),
  cargoType("snuffleump", "A snoozing snuffleump", "humorous", "teamLift", ["whTrufflunkGrove"], ["whSnoozery", "whMuseum"], "box26", [1, 1], 2),
  // (The whimsy city's freight in, WHIMSY_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("sugarSacks", "Sacks of sugar", "common", "handTruck", ["dc", "foodServiceWh", "mill"], ["whGumdropMill", "whBakery", "whJammery", "whSweetShop"], "box26", [6, 14], 0.5),
  cargoType("woolBales", "Bales of wool", "common", "handTruck", ["dc", "ryderWarehouse", "farmCoop"], ["whSpinnery", "knittingWorks"], "box26", [4, 10], 0.5),
  cargoType("glassJars", "Crates of empty jars", "common", "handTruck", ["dc", "bottling", "ryderWarehouse"], ["whJammery", "whRainbowRefinery", "whFizzWorks"], "box26", [6, 14], 0.25),
  // The sketch city's goods (INK_CARGO) are drawn only there, and carried by hand, on the hand
  // truck or rolled. Each goes between its trades (facilities.ts, the sk ids) and its printing
  // works. The works' comics and newspapers go on as freight to the next city, so they also go to
  // that city's facilities.
  cargoType("comicBundles", "Bundles of comics", "common", "carry", ["printingWorks"], ["skComicShop", "skNewsagent", "skBookshop", "skLibrary", "skCafe", "skHouse", "skFlats",
    "retail", "cornerStore", "toyStore", "bigBox", "arcade", ...away("sk", SHOPS, HOMES)], "box16", [4, 10], 0.25),
  cargoType("newspapers", "Bundles of newspapers", "common", "carry", ["printingWorks", "skGazette"], ["skNewsagent", "skCafe", "skDiner", "skHotel", "skBarber", "skLibrary",
    "cornerStore", "cafe", "diner", "hotel", "office", "barber", ...away("sk", SHOPS, TABLES)], "box16", [4, 12], 0.25),
  cargoType("pencilCrates", "Crates of pencils", "common", "handTruck", ["skPencilWorks"], ["skStationer", "skArtSupply", "skSchool", "skArtSchool", "skNewsagent", "skStudios"], "box26", [6, 14], 1 / 3),
  cargoType("inkBottles", "Cases of ink", "common", "handTruck", ["skInkWorks", "skInkMerchant"], ["skStationer", "skArtSupply", "skStudios", "skSignPainter", "skGazette", "skArtSchool"], "box26", [6, 14], 1 / 3),
  cargoType("inkDrums", "Drums of ink", "common", "roll", ["skInkWorks"], ["printingWorks", "skInkMerchant", "skGazette"], "box26", [4, 10], 0.5),
  cargoType("paperReams", "Reams of paper", "common", "handTruck", ["skPaperMill"], ["skStationer", "skStudios", "skGazette", "skSchool", "skArtSchool", "skBindery", "skLibrary"], "box26", [6, 16], 0.25),
  cargoType("paperRolls", "Rolls of paper", "common", "roll", ["skPaperMill"], ["printingWorks", "skGazette"], "box26", [3, 8], 0.5),
  cargoType("books", "Boxes of books", "common", "handTruck", ["skBindery"], ["skBookshop", "skLibrary", "skSchool", "skArtSchool", "skHouse"], "box26", [6, 14], 1 / 3),
  cargoType("sketchbooks", "Boxes of sketchbooks", "common", "carry", ["skBindery", "skStationer"], ["skArtSchool", "skSchool", "skArtSupply", "skSketchingGreen", "skBandstand"], "box16", [3, 8], 0.25),
  cargoType("breadTrays", "Trays of bread", "common", "carry", ["skBakery"], ["skCafe", "skDiner", "skGrocer", "skHotel", "skSchool"], "box16", [3, 8], 0.25),
  cargoType("typeCases", "Cases of type", "uncommon", "carry", ["skTypeFoundry"], ["printingWorks", "skGazette", "skSignPainter"], "box16", [2, 6], 0.25),
  cargoType("easels", "Easels", "uncommon", "carry", ["skEaselWorks"], ["skArtSchool", "skArtSupply", "skSketchingGreen", "skStudios", "skGallery"], "box16", [2, 6], 0.5),
  cargoType("canvasRolls", "Rolled canvases", "uncommon", "carry", ["skArtSupply", "skEaselWorks"], ["skStudios", "skArtSchool", "skGallery", "skSignPainter"], "box16", [2, 6], 0.25),
  cargoType("pictureFrames", "Picture frames", "uncommon", "carry", ["skFramer"], ["skGallery", "skHotel", "skHouse", "skFlats", "skCafe"], "box16", [2, 6], 0.25),
  cargoType("masterpiece", "A framed masterpiece", "rare", "teamLift", ["skGallery", "skFramer"], ["skHotel", "skLibrary", "skGazette"], "box26", [1, 1], 2),
  cargoType("giantPencil", "A giant pencil", "humorous", "teamLift", ["skPencilWorks"], ["skArtSchool", "skGallery"], "box26", [1, 1], 2),
  // (The sketch city's freight in, INK_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("woodPulp", "Bales of wood pulp", "common", "handTruck", ["lumberYard", "paperMill", "dc"], ["skPaperMill", "printingWorks"], "box26", [4, 10], 0.5),
  cargoType("cedarSlats", "Bundles of cedar slats", "common", "carry", ["lumberYard", "ryderWarehouse"], ["skPencilWorks", "skEaselWorks", "skFramer"], "box26", [4, 10], 0.5),
  cargoType("graphiteSacks", "Sacks of graphite", "common", "handTruck", ["factory", "chemPlant", "dc"], ["skPencilWorks", "skInkWorks"], "box26", [6, 14], 0.25),
  // The pop-up city's goods (POP_CARGO) are drawn only there, and carried by hand, on the hand
  // truck or rolled. Each goes between its trades (facilities.ts, the pp ids) and its box works. The
  // works' flat-packed boxes go on as freight to the next city, so they also go to that city's
  // facilities.
  cargoType("flatPackBoxes", "Bundles of flat-packed boxes", "common", "handTruck", ["boxWorks"], ["ppGrocer", "ppBakery", "ppConfectioner", "ppOrigamiShop", "ppCardShop", "ppLanternMaker", "ppMapFolder",
    "retail", "grocery", "bakery", "cornerStore", "parcelHub", "hardware", ...away("pp", SHOPS)], "box26", [4, 10], 0.5),
  cargoType("lanternCrates", "Crates of paper lanterns", "common", "carry", ["ppLanternMaker"], ["ppBandstand", "ppBoatingPond", "ppConfectioner", "ppToyTheatre", "ppHouse", "ppFlats"], "box16", [3, 8], 0.25),
  cargoType("umbrellaBundles", "Bundles of paper umbrellas", "common", "carry", ["ppUmbrellaMaker"], ["ppOrigamiShop", "ppCardShop", "ppGrocer", "ppHouse", "ppFlats", "ppBandstand"], "box16", [3, 8], 0.25),
  cargoType("fanBoxes", "Boxes of folding fans", "common", "carry", ["ppUmbrellaMaker"], ["ppOrigamiShop", "ppCardShop", "ppToyTheatre", "ppFlorist", "ppBandstand"], "box16", [3, 8], 0.25),
  cargoType("craneBoxes", "Boxes of origami cranes", "common", "carry", ["ppOrigamiShop"], ["ppCardShop", "ppFlorist", "ppToyTheatre", "ppKiteGreen", "ppHouse", "ppFlats"], "box16", [3, 8], 0.25),
  cargoType("mapCartons", "Cartons of folded maps", "common", "handTruck", ["ppMapFolder"], ["ppCardShop", "ppGrocer", "ppOrigamiShop", "ppRyderDepot", "ppBoatingPond", "ppTentMaker"], "box26", [6, 14], 1 / 3),
  cargoType("cardCartons", "Cartons of greeting cards", "common", "handTruck", ["ppCardShop"], ["ppGrocer", "ppConfectioner", "ppFlorist", "ppBakery", "ppOrigamiShop", "ppFlats"], "box26", [6, 14], 1 / 3),
  cargoType("twistSweets", "Jars of twisted sweets", "common", "carry", ["ppConfectioner"], ["ppGrocer", "ppCardShop", "ppToyTheatre", "ppBandstand", "ppBoatingPond", "ppHouse"], "box16", [3, 8], 0.25),
  cargoType("gluePots", "Pots of glue", "common", "carry", ["boxWorks"], ["ppCardShop", "ppToyTheatre", "ppLanternMaker", "ppFlorist", "ppMapFolder", "ppConcertinaMaker"], "box16", [3, 8], 0.25),
  cargoType("tentRolls", "Tent rolls", "uncommon", "carry", ["ppTentMaker"], ["ppKiteGreen", "ppBandstand", "ppBoatingPond", "ppGrocer", "ppBakery", "ppConfectioner"], "box26", [2, 6], 0.5),
  cargoType("foldingChairs", "Stacks of folding chairs", "uncommon", "handTruck", ["ppChairWorks"], ["ppBandstand", "ppToyTheatre", "ppBoatingPond", "ppKiteGreen", "ppBakery", "ppConfectioner"], "box26", [3, 8], 0.5),
  cargoType("toyTheatres", "Toy theatres", "uncommon", "carry", ["ppToyTheatre"], ["ppOrigamiShop", "ppCardShop", "ppHouse", "ppFlats", "ppBandstand"], "box16", [2, 6], 0.25),
  cargoType("concertinas", "Concertinas", "uncommon", "carry", ["ppConcertinaMaker"], ["ppBandstand", "ppToyTheatre", "ppBoatingPond", "ppHouse", "ppFlats"], "box16", [2, 6], 0.25),
  cargoType("paperBouquets", "Paper bouquets", "uncommon", "carry", ["ppFlorist"], ["ppHouse", "ppFlats", "ppBandstand", "ppConfectioner", "ppCardShop", "ppToyTheatre"], "box16", [2, 6], 0.25),
  cargoType("ribbonSpools", "Spools of ribbon", "uncommon", "carry", ["ppTentMaker"], ["ppFlorist", "ppConfectioner", "ppLanternMaker", "ppCardShop", "ppKiteGreen", "boxWorks"], "box16", [2, 6], 0.25),
  cargoType("splitPins", "Tins of split pins", "uncommon", "carry", ["ppChairWorks"], ["ppToyTheatre", "ppUmbrellaMaker", "ppLanternMaker", "ppCardShop", "ppConcertinaMaker"], "box16", [2, 6], 0.25),
  // (The pop-up city's freight in, POP_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("boardReels", "Reels of board", "common", "roll", ["paperMill", "dc", "lumberYard"], ["boxWorks", "ppMapFolder", "ppCardShop", "ppToyTheatre"], "box26", [3, 8], 0.5),
  cargoType("tissueBales", "Bales of tissue paper", "common", "handTruck", ["paperMill", "dc", "ryderWarehouse"], ["ppLanternMaker", "ppFlorist", "ppOrigamiShop", "ppUmbrellaMaker"], "box26", [4, 10], 0.5),
  cargoType("canvasBolts", "Bolts of canvas", "common", "carry", ["factory", "dc", "ryderWarehouse"], ["ppTentMaker", "ppUmbrellaMaker", "ppChairWorks"], "box26", [4, 10], 0.5),
  // The fair town's goods (FAIR_CARGO) are drawn only there, and carried by hand, on the hand truck
  // or rolled. Each goes between its trades (facilities.ts, the fr ids) and its fairground. The
  // fairground's souvenirs go on as freight to the next city, so they also go to that city's
  // facilities.
  cargoType("souvenirCrates", "Crates of fair souvenirs", "common", "handTruck", ["fairground"], ["frSouvenirShop", "frSupermarket", "frAutomat", "frPavilion", "frSaucerDiner",
    "retail", "grocery", "cornerStore", "toyStore", "partySupply", ...away("fr", SHOPS)], "box26", [4, 10], 0.5),
  cargoType("robotVacuums", "Robot vacuums", "common", "carry", ["frRobotWorks"], ["frHouse", "frApartments", "frSupermarket", "frFurnitureShowroom"], "box16", [3, 8], 0.25),
  cargoType("tulipChairs", "Stacks of tulip chairs", "common", "handTruck", ["frPlasticsPlant"], ["frFurnitureShowroom", "frSaucerDiner", "frAutomat", "frPavilion", "frApartments"], "box26", [3, 8], 0.5),
  cargoType("tvSets", "Colour TV sets", "common", "handTruck", ["frTelevisionCo"], ["frHiFiShop", "frHouse", "frApartments", "frFurnitureShowroom", "frPicturephone"], "box26", [2, 6], 0.5),
  cargoType("rocketKits", "Model rocket kits", "common", "carry", ["frRocketWorks"], ["frSouvenirShop", "frSupermarket", "frPavilion", "frHouse", "frSculptureGarden"], "box16", [3, 8], 0.25),
  cargoType("recordCrates", "Crates of records", "common", "carry", ["frHiFiShop"], ["frHouse", "frApartments", "frSaucerDiner", "frBandshell", "frAutomat"], "box16", [3, 8], 0.25),
  cargoType("pieTrays", "Trays of pies", "common", "carry", ["frAutomat"], ["frSaucerDiner", "frPavilion", "frFountainCourt", "frPicturephone", "frSupermarket"], "box16", [3, 8], 0.25),
  cargoType("snowGlobes", "Boxes of snow globes", "common", "carry", ["frSouvenirShop"], ["frSupermarket", "frPavilion", "frAutomat", "frHouse", "frApartments"], "box16", [3, 8], 0.25),
  cargoType("toasters", "Space-age toasters", "common", "carry", ["frKitchenWorks"], ["frSupermarket", "frHouse", "frApartments", "frAutomat", "frSaucerDiner"], "box16", [3, 8], 0.25),
  cargoType("robotButlers", "Robot butlers", "uncommon", "handTruck", ["frRobotWorks"], ["frHouse", "frApartments", "frPavilion", "frAutomat"], "box26", [2, 5], 1),
  cargoType("kitchens", "Push-button kitchens", "uncommon", "handTruck", ["frKitchenWorks"], ["frHouse", "frApartments", "frSaucerDiner", "frAutomat"], "box26", [1, 4], 1),
  cargoType("hifiConsoles", "Hi-fi consoles", "uncommon", "handTruck", ["frTelevisionCo"], ["frHiFiShop", "frHouse", "frApartments", "frBandshell"], "box26", [1, 4], 1),
  cargoType("picturephones", "Picturephones", "uncommon", "carry", ["frPicturephone"], ["frHouse", "frApartments", "frPavilion", "frSaucerDiner"], "box16", [2, 6], 0.25),
  cargoType("monorailParts", "Crates of monorail parts", "uncommon", "handTruck", ["frRobotWorks", "frPlasticsPlant"], ["frMonorailYard"], "box26", [2, 6], 0.5),
  cargoType("needleModel", "A scale model of the needle", "rare", "teamLift", ["frRocketWorks"], ["frPavilion", "frSouvenirShop", "frFountainCourt"], "box26", [1, 1], 2),
  cargoType("robotDog", "A robot dog", "humorous", "carry", ["frRobotWorks"], ["frHouse", "frSculptureGarden"], "box16", [1, 2], 0.5),
  // (The fair town's freight in, FAIR_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("plasticPellets", "Drums of plastic pellets", "common", "roll", ["chemPlant", "factory", "dc"], ["frPlasticsPlant", "frRocketWorks", "frKitchenWorks"], "box26", [4, 10], 0.5),
  cargoType("aluminiumSheets", "Sheets of aluminium", "common", "handTruck", ["factory", "dc", "ryderWarehouse"], ["frRobotWorks", "frKitchenWorks", "frMonorailYard", "frRocketWorks"], "box26", [4, 10], 0.5),
  cargoType("vacuumTubes", "Crates of vacuum tubes", "common", "carry", ["electronicsDC", "dc", "parcelHub"], ["frTelevisionCo", "frRobotWorks", "frHiFiShop", "frPicturephone"], "box26", [6, 14], 0.25),
  // Overpost's goods (SCIFI_CARGO) are drawn only there. Those carried, rolled or wheeled on the hand truck may go down
  // the ship's glass tube (chores.ts tubeTakes); the walked, lifted and jacked ones go by its tail; the reefer's are the
  // cryo ship's, the tractor's the tug's, and the flatbed's hangs under the sky sled.
  // The sorting hall's two go on as freight, so they also go to the next city's homes, shops and offices.
  cargoType("letterCrates", "Capital letters", "common", "handTruck", ["poSortingHall"], ["poWordOffice", "poLibrary", "poTownHall", "poReturned", "poBillboards", "poCourt", "poCafe", "poHotel", ...away("po", SHOPS, HOMES), "school", "retail", "office", "residence", "apartment"], "box26", [2, 8], 0.5),
  cargoType("boxInBox", "Boxes containing slightly larger boxes", "common", "carry", ["poBoxShop", "poSortingHall"], ["poHouse", "poFlats", "poReturned", "poGrocer", "poHotel", "poLibrary", ...away("po", SHOPS, HOMES), "retail", "office", "residence", "apartment"], "box16", [2, 6], 0.5),
  cargoType("triplicate", "Forms in triplicate", "common", "handTruck", ["poWordOffice", "poTownHall"], ["poCourt", "poReturned", "poLibrary", "poHotel", "poWeather", "poSortingHall"], "box26", [2, 4], 0.5),
  cargoType("hotDinner", "Hot Wet Dinner", "common", "carry", ["poNoodleMain"], ["poCafe", "poHotel", "poGrocer", "poHouse", "poFlats", "poReturned"], "box16", [2, 6], 0.5),
  cargoType("rainCrate", "Crated rainclouds", "common", "carry", ["poWeather"], ["poAllotments", "poNursery", "poRoofGarden", "poHouse", "poFlats"], "box26", [2, 5], 0.5),
  cargoType("leftFeet", "A left foot for a robot", "common", "handTruck", ["poHoverRepair"], ["poRobotTailor", "poRobotHospital", "poHotel", "poSortingHall"], "box26", [1, 4], 1),
  cargoType("gaskets", "Giant gaskets", "common", "roll", ["poBellows", "poHoverRepair"], ["poTubeFitters", "poNoodleMain", "poWeather", "poSortingHall"], "box26", [3, 8], 0.25),
  cargoType("spareTube", "Coils of spare tube", "common", "handTruck", ["poTubeFitters"], ["poBellows", "poReturned", "poHotel", "poTownHall", "poFlats", "poSortingHall"], "box26", [1, 4], 1),
  cargoType("jarTrees", "Trees, under glass", "common", "handTruck", ["poNursery"], ["poAllotments", "poRoofGarden", "poFirstDoorstep", "poCafe", "poHouse", "poFlats"], "box26", [1, 4], 1),
  cargoType("risingCloth", "Cloth that falls upwards", "common", "carry", ["poHaberdasher", "poLaundry"], ["poRobotTailor", "poHotel", "poCafe", "poHouse", "poFlats"], "box16", [2, 6], 0.5),
  cargoType("moonCheese", "A moon cheese", "uncommon", "roll", ["poGrocer", "poMoonDock"], ["poCafe", "poHotel", "poNoodleMain", "poFlats", "poHouse"], "reefer", [2, 4], 0.5),
  cargoType("planetLamps", "Ringed planet lamps", "uncommon", "carry", ["poLampShop"], ["poHouse", "poFlats", "poHotel", "poLibrary", "poCafe"], "box16", [2, 5], 0.5),
  cargoType("balloonAnvils", "Anvils, weightless", "uncommon", "carry", ["poHaberdasher", "poLasers"], ["poHoverRepair", "poRobotTailor", "poTubeFitters", "poRobotHospital"], "box26", [1, 3], 1),
  cargoType("knockDoors", "Airlocks, occupied", "uncommon", "handTruck", ["poDoorShop"], ["poHouse", "poFlats", "poFirstDoorstep", "poHotel", "poReturned"], "box26", [1, 4], 1),
  cargoType("rubberStamps", "Approval seals, large", "uncommon", "handTruck", ["poBillboards", "poLasers"], ["poTownHall", "poCourt", "poWordOffice", "poSortingHall"], "box26", [1, 3], 1),
  cargoType("foldedStairs", "Folded staircases", "uncommon", "teamLift", ["poLadders", "poDoorShop"], ["poHouse", "poFlats", "poFirstDoorstep", "poLibrary"], "box26", [1, 2], 2),
  cargoType("floatSofas", "Sofas that float too high", "uncommon", "carry", ["poFurniture"], ["poHouse", "poFlats", "poCafe", "poHotel"], "box26", [1, 3], 2),
  cargoType("sleepers", "Hotel rooms, occupied", "uncommon", "handTruck", ["poHotel"], ["poReturned", "poFlats", "poRobotHospital", "poCourt"], "box26", [1, 4], 1),
  cargoType("pointLadders", "Ladders, up to a point", "uncommon", "teamLift", ["poLadders"], ["poFirstDoorstep", "poBillboards", "poLibrary", "poAllotments", "poHouse"], "box26", [2, 4], 1),
  cargoType("frankLasers", "Refusal lasers, gift-wrapped", "uncommon", "teamLift", ["poLasers"], ["poRyderDepot", "poHoverRepair", "poHouse", "poFlats", "poTownHall"], "box26", [1, 2], 2),
  cargoType("frozenComets", "Frozen comets", "uncommon", "carry", ["poMoonDock", "poWeather"], ["poGrocer", "poLibrary", "poCafe", "poHotel"], "reefer", [2, 5], 0.5),
  cargoType("walkParcel", "A parcel that walks itself", "rare", "walkOn", ["poReturned", "poSortingHall"], ["poHouse", "poFlats", "poRobotHospital"], "box26", [1, 1], 2),
  cargoType("noodleReels", "Reels of noodle", "uncommon", "flatbed", ["poNoodleMain"], ["poCafe", "poHotel", "poTubeFitters"], "flatbed", [1, 2], 2),
  cargoType("flatBillboards", "Flat-packed billboards", "common", "palletJack", ["poBillboards"], ["poCourt", "poGrocer", "poNoodleMain", "poFurniture", "poSortingHall"], "tractor", [2, 6], 1),
  // (Its freight in, SCIFI_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("realGround", "Squares of real ground", "common", "carry", ["dc", "ryderWarehouse", "parcelHub"], ["poAllotments", "poRoofGarden", "poFirstDoorstep", "poNursery", "poTownHall"], "box26", [3, 6], 0.5),
  cargoType("tubeGlass", "Lengths of tube glass", "common", "roll", ["factory", "dc", "ryderWarehouse"], ["poTubeFitters", "poSortingHall", "poNursery", "poHoverRepair"], "box26", [2, 5], 1),
  cargoType("stringBalls", "Drums of tether cable", "common", "roll", ["dc", "parcelHub", "factory"], ["poSortingHall", "poBoxShop", "poHaberdasher", "poReturned"], "box26", [3, 6], 0.5),
  // Otherwise's goods (SURREAL_CARGO) are drawn only there. Every one is packed in an ordinary carton or crate, which says on its label what is in it.
  // Each goes from its own quarter to others (facilities.ts), and the depot's two go on as freight, so they also go to the next city's homes, shops and offices.
  cargoType("afternoons", "Crated afternoons", "common", "handTruck", ["owAfternoons"], ["owKeyCutter", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats", ...away("ow", SHOPS, HOMES), "retail", "office", "residence", "apartment"], "box26", [2, 6], 0.5),
  cargoType("noons", "Noon, by the dozen", "common", "carry", ["owAfternoons"], ["owHotel", "owBaker", "owUmbrellas", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats", ...away("ow", SHOPS, HOMES), "retail", "office", "residence", "apartment"], "box16", [2, 6], 0.5),
  cargoType("flatClocks", "Clocks, to be kept flat", "uncommon", "carry", ["owClockYard"], ["owClockmender", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats"], "box26", [2, 5], 0.5),
  cargoType("skyLoaves", "Sliced sky, for toast", "uncommon", "carry", ["owLoafWorks"], ["owBaker", "owLowHouse", "owLowFlats", "owNearHouse", "owNearFlats"], "box16", [2, 6], 0.5),
  cargoType("jarredDark", "Darkness, in jars", "uncommon", "carry", ["owGasworks"], ["owInsurer", "owGlazier", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats"], "box26", [2, 6], 0.5),
  cargoType("satCloth", "Cloth that has sat down", "uncommon", "handTruck", ["owClothHall"], ["owHatter", "owUmbrellas", "owHotel", "owNearHouse", "owNearFlats"], "box26", [2, 5], 0.5),
  cargoType("crutches", "Crutches, assorted heights", "uncommon", "handTruck", ["owPropMaker"], ["owKeyCutter", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats"], "box26", [2, 4], 1),
  cargoType("umbrellaLoaves", "Bread marked umbrellas", "uncommon", "carry", ["owBaker"], ["owIronmonger", "owFarHouse", "owFarFlats"], "box16", [2, 6], 0.5),
  cargoType("emptyHats", "Hats, unoccupied", "uncommon", "carry", ["owHatter"], ["owRates", "owGrocer", "owClothHall", "owFarHouse", "owFarFlats"], "box16", [2, 6], 0.5),
  cargoType("viewWindows", "Windows with the view left in", "uncommon", "handTruck", ["owGlazier"], ["owSurvey", "owFramer", "owFarHouse", "owFarFlats"], "box26", [1, 4], 1),
  cargoType("oneApple", "One apple", "uncommon", "teamLift", ["owGrocer"], ["owSurvey", "owBaker", "owKeyCutter", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats"], "box26", [1, 2], 2),
  cargoType("thursdays", "Thursday, in pieces", "uncommon", "handTruck", ["owIronmonger"], ["owStairOffice", "owClockmender", "owGlazier", "owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats"], "box26", [2, 5], 0.5),
  cargoType("hiddenViews", "Paintings of what is behind them", "uncommon", "carry", ["owFramer"], ["owNearHouse", "owNearFlats", "owLowHouse", "owLowFlats"], "box16", [1, 4], 0.5),
  cargoType("goodClocks", "Two clocks that agree", "uncommon", "handTruck", ["owClockmender"], ["owRates", "owClockYard", "owGrocer", "owFarHouse", "owFarFlats"], "box26", [1, 3], 1),
  cargoType("indoorRain", "Umbrellas, already raining", "uncommon", "carry", ["owUmbrellas"], ["owFramer", "owPropMaker", "owFarHouse", "owFarFlats"], "box16", [2, 5], 0.5),
  cargoType("plainKeys", "Keys to the plain", "uncommon", "handTruck", ["owKeyCutter"], ["owAwards", "owIronmonger", "owLoafWorks", "owFarHouse", "owFarFlats"], "box26", [1, 3], 1),
  cargoType("tuesdayPolicies", "Policies against Tuesday", "uncommon", "carry", ["owInsurer"], ["owClothHall", "owBaker", "owGrocer", "owKeyCutter", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box16", [2, 6], 0.25),
  cargoType("stairFlights", "Stairs, four flights to the box", "uncommon", "handTruck", ["owStairOffice"], ["owHatter", "owPropMaker", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box26", [1, 4], 1),
  cargoType("smallHills", "A hill, one thumb high", "uncommon", "handTruck", ["owSurvey"], ["owClockGarden", "owCrease", "owGasworks", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box26", [2, 4], 0.5),
  cargoType("letShadows", "A shadow, previously let", "uncommon", "carry", ["owRates"], ["owTeaRoom", "owClothHall", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box16", [1, 4], 0.5),
  cargoType("spareFloors", "Three floors, folded", "rare", "teamLift", ["owAwards"], ["owClockYard", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box26", [1, 1], 2),
  cargoType("sameRooms", "A box with this room in it", "rare", "carry", ["owHotel"], ["owGasworks", "owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box16", [1, 2], 0.5),
  // (What is only far away: it stands on the skyline until the driver takes it, city-surreal/surreal-stops.ts "far".)
  cargoType("waterTower", "Water tower, from the skyline", "uncommon", "carry", ["owSurvey", "owRates", "owStairOffice", "owGasworks", "owIronmonger", "owTeaRoom"], ["owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats"], "box16", [1, 1], 1),
  cargoType("farLighthouse", "Lighthouse, a long way inland", "uncommon", "carry", ["owInsurer", "owGlazier", "owKeyCutter", "owPropMaker", "owUmbrellas"], ["owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats", "owFramer", "owTeaRoom"], "box16", [1, 1], 1),
  cargoType("farBelfry", "Belfry, as seen from here", "uncommon", "carry", ["owAwards", "owHotel", "owClockmender", "owClockYard", "owHatter"], ["owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats", "owIronmonger"], "box16", [1, 1], 1),
  cargoType("farWindmill", "Windmill, distant", "uncommon", "carry", ["owLoafWorks", "owBaker", "owGrocer", "owClothHall", "owFramer"], ["owNearHouse", "owNearFlats", "owFarHouse", "owFarFlats", "owLowHouse", "owLowFlats", "owSurvey", "owHatter"], "box16", [1, 1], 1),
  // (Its freight in, SURREAL_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("squaredPaper", "Squared paper, for towns", "common", "carry", ["dc", "parcelHub", "ryderWarehouse"], ["owSurvey", "owRates", "owInsurer", "owAwards", "owFramer"], "box26", [4, 8], 0.25),
  cargoType("plainNails", "Nails that go in", "common", "handTruck", ["factory", "dc", "ryderWarehouse"], ["owPropMaker", "owIronmonger", "owStairOffice", "owGlazier", "owKeyCutter"], "box26", [4, 8], 0.25),
  cargoType("wholeDays", "Days, complete", "common", "handTruck", ["dc", "parcelHub", "factory"], ["owAfternoons", "owClockYard", "owClockmender", "owHotel", "owTeaRoom"], "box26", [3, 6], 0.5),
  // Kneadham's goods (PUTTY_CARGO) are drawn only there, and carried by hand, on the hand truck, rolled or lifted between two. Each
  // is a clay model (city-putty/putty-build.ts PTY_GOODS_MODEL). The Kiln's teapots and doorsteps go on as freight to the next city.
  cargoType("teapots", "Crates of teapots", "common", "handTruck", ["kdKiln"], ["kdPotShop", "kdCafe", "kdGrocer", "kdHotel", ...away("kd", SHOPS, TABLES), "retail", "cafe", "hotel", "grocery"], "box26", [4, 12], 0.5),
  cargoType("doorsteps", "Freshly baked doorsteps", "common", "teamLift", ["kdKiln"], ["kdHouse", "kdFlats", "kdTownHall", "kdSchool", ...away("kd", HOMES), "residence", "apartment"], "box26", [1, 3], 1),
  cargoType("clayBlocks", "Blocks of clay", "common", "handTruck", ["kdWedgeYard"], ["kdPotShop", "kdSchool", "kdPressWorks", "kdExtruder", "kdSculptureGarden", "kdThumbGreen"], "box26", [6, 14], 0.5),
  cargoType("clayCoils", "Coils of clay", "common", "carry", ["kdExtruder"], ["kdPotShop", "kdSchool", "kdHouse", "kdFlats", "kdAllotments"], "box26", [3, 6], 0.5),
  cargoType("slabRolls", "Rolled slabs", "common", "carry", ["kdRollingMill"], ["kdStraightening", "kdPotShop", "kdHouse", "kdFlats", "kdPictureHouse"], "box26", [3, 6], 0.5),
  cargoType("rockSticks", "Sticks of seaside rock", "common", "carry", ["kdExtruder", "kdRockShop"], ["kdRockShop", "kdGrocer", "kdPictureHouse", "kdHouse", "kdHotel"], "box16", [3, 8], 0.25),
  cargoType("clayLoaves", "Trays of loaves", "common", "carry", ["kdBakery"], ["kdCafe", "kdHotel", "kdGrocer", "kdHouse", "kdSchool"], "box16", [4, 10], 0.25),
  cargoType("plasterMoulds", "Plaster moulds, one of a house", "uncommon", "teamLift", ["kdPressWorks"], ["kdSlipYard", "kdHatShop", "kdMuseum", "kdCutterWorks"], "box26", [2, 4], 1),
  cargoType("biscuitCutters", "Biscuit cutters", "common", "carry", ["kdCutterWorks"], ["kdBakery", "kdToolShop", "kdSchool", "kdHouse", "kdThumbGreen"], "box16", [3, 8], 0.25),
  cargoType("rollingPins", "Rolling pins", "common", "carry", ["kdToolShop", "kdRollingMill"], ["kdBakery", "kdHouse", "kdFlats", "kdStraightening", "kdAllotments"], "box16", [3, 8], 0.25),
  cargoType("mouldedHats", "Moulded hats", "uncommon", "carry", ["kdHatShop"], ["kdHotel", "kdPictureHouse", "kdHouse", "kdFlats", "kdTownHall"], "box16", [2, 6], 0.25),
  cargoType("dampCloths", "Damp cloths", "uncommon", "carry", ["kdDampLaundry"], ["kdWedgeYard", "kdHotel", "kdHouse", "kdFlats", "kdMuseum"], "box16", [3, 8], 0.25),
  cargoType("clayFlowers", "Pots of clay flowers", "uncommon", "carry", ["kdPotShop"], ["kdHouse", "kdFlats", "kdAllotments", "kdSculptureGarden", "kdHotel", "kdTownHall"], "box16", [2, 6], 0.25),
  cargoType("wireFrames", "Wire armatures", "uncommon", "carry", ["kdToolShop", "kdPressWorks"], ["kdStraightening", "kdSchool", "kdSculptureGarden", "kdMuseum", "kdThumbGreen"], "box26", [2, 4], 0.5),
  cargoType("spareHeads", "Trays of spare heads", "humorous", "carry", ["kdPressWorks", "kdEyeShop"], ["kdStraightening", "kdPictureHouse", "kdHouse", "kdSchool"], "box16", [2, 5], 0.25),
  cargoType("moustaches", "Boxes of moustaches", "humorous", "carry", ["kdHatShop", "kdButtonShop"], ["kdStraightening", "kdPictureHouse", "kdHouse", "kdTownHall"], "box16", [2, 6], 0.25),
  cargoType("rolledHouse", "A house, rolled up to move", "rare", "roll", ["kdHouse", "kdStraightening"], ["kdHouse", "kdWedgeYard", "kdThumbGreen"], "box26", [1, 1], 2),
  // (Its freight in, PUTTY_FREIGHT_IN: picked up in the city before, from what every city has.)
  cargoType("plasterSacks", "Sacks of plaster", "common", "handTruck", ["mill", "factory", "dc"], ["kdPressWorks", "kdSlipYard", "kdCutterWorks", "kdHatShop"], "box26", [6, 14], 0.25),
  cargoType("glazeDrums", "Drums of glaze", "common", "roll", ["chemPlant", "factory", "dc"], ["kdKiln", "kdPotShop", "kdColourOffice"], "box26", [4, 10], 0.5),
  cargoType("eyeCrates", "Crates of googly eyes", "common", "carry", ["dc", "parcelHub", "factory"], ["kdEyeShop", "kdStraightening", "kdButtonShop", "kdPictureHouse"], "box26", [6, 12], 0.25),
  // The Victorian city's goods (VIC_CARGO) are drawn only there, and carried by hand, on the sack
  // truck, rolled or lifted between two: its brewery's ale and stout, the grocer's and baker's
  // staples, and a household's treasures. Each comes from and goes to facilities Ravensgate has.
  cargoType("teaChests", "Tea chests", "common", "handTruck", ["dc", "foodServiceWh", "ryderWarehouse"], ["grocery", "cafe", "cornerStore", "hotel", "deli", "restaurant"], "box26", [6, 14], 0.5),
  cargoType("aleBarrels", "Barrels of ale", "common", "handTruck", ["steamBrewery"], ["bar", "sportsBar", "hotel", "restaurant", "diner", "motel", ...TABLES], "box26", [4, 10], 0.5),
  cargoType("flourSacks", "Sacks of flour", "common", "handTruck", ["farmCoop", "farm", "mill", "dc"], ["bakery", "grocery", "restaurant", "diner"], "box26", [6, 16], 0.25),
  cargoType("coalSacks", "Coal sacks", "common", "carry", ["lumberYard", "ryderWarehouse", "factory"], ["residence", "apartment", "bakery", "laundromat"], "box26", [4, 10], 0.25),
  cargoType("milkChurns", "Milk churns", "common", "carry", ["farm", "farmCoop"], ["grocery", "cornerStore", "cafe", "bakery", "deli", "diner"], "box16", [3, 8], 0.25),
  cargoType("soapCrates", "Crates of soap", "common", "handTruck", ["factory", "chemPlant", "dc"], ["laundromat", "grocery", "cornerStore", "hotel", "hospital"], "box26", [6, 14], 1 / 3),
  cargoType("stoutCasks", "Casks of stout", "uncommon", "roll", ["steamBrewery"], ["bar", "sportsBar", "hotel", "deli", ...TABLES], "box26", [3, 8], 0.5),
  cargoType("hatBoxes", "Hat boxes", "uncommon", "carry", ["retail", "outfitter"], ["residence", "apartment", "hotel"], "box16", [3, 8], 0.25),
  cargoType("steamerTrunk", "Steamer trunk", "uncommon", "teamLift", ["hotel", "furnitureWh"], ["residence", "hotel", "apartment"], "box26", [1, 2], 1),
  cargoType("carpets", "Rolled carpets", "uncommon", "teamLift", ["furnitureWh", "retail"], ["residence", "hotel", "apartment", "office"], "box26", [2, 4], 1),
  cargoType("pennyFarthing", "Penny-farthing", "uncommon", "push", ["bikeWh", "bikeShop"], ["bikeShop", "residence", "school"], "box26", [1, 3], 0.5),
  cargoType("sewingMachine", "Sewing machines", "uncommon", "carry", ["hardware", "retail"], ["residence", "apartment", "laundromat", "outfitter"], "box16", [2, 5], 0.25),
  cargoType("grandfatherClock", "Grandfather clock", "rare", "teamLift", ["furnitureWh"], ["residence", "hotel", "office"], "box26", [1, 1], 1),
  cargoType("clawBath", "Cast-iron bath", "rare", "teamLift", ["hardware", "plumbingSupply"], ["residence", "hotel"], "box26", [1, 1], 2),
  cargoType("birdcage", "Birdcage", "rare", "carry", ["petGroomer", "pettingZoo"], ["residence", "hotel", "cafe"], "box16", [1, 1], 0.25),
  cargoType("gramophone", "Gramophone", "rare", "carry", ["musicStore", "electronicsStore"], ["residence", "hotel", "cafe", "bar"], "box16", [1, 2], 0.25),
  cargoType("celloCase", "Cello case", "rare", "carry", ["musicStore"], ["school", "hotel", "museum", "residence"], "box16", [1, 2], 0.25),
  cargoType("stuffedBear", "Stuffed bear", "humorous", "teamLift", ["artStorage"], ["museum"], "box26", [1, 1], 3),
  // Baton in-jokes.
  cargoType("teeth", "Jar of additional teeth", "humorous", "carry", ["pawnShop"], ["dentist"], "box16", [1, 1], 0.25),
  cargoType("redPanda", "Giant stuffed red panda", "humorous", "teamLift", ["toyStore", "partySupply"], ["office", "officeTower"], "box26", [1, 1], 3),
  cargoType("capybara", "Giant stuffed capybara", "humorous", "teamLift", ["toyStore", "partySupply"], ["office", "officeTower"], "box26", [1, 1], 3),
  cargoType("frog", "Giant inflatable frog (for Frog Week)", "humorous", "teamLift", ["partySupply"], ["office", "school"], "box26", [1, 1], 3),
];

export const CARGO_BY_ID = new Map(CARGO.map((c) => [c.id, c]));

// (Goods on the hand truck share a slot in a stack as tall as the hand truck's, loads.ts
// buildCarried: a quarter or a third of a slot each, where it stacks four or three high.)
// Pallet slots per truck (concept doc: box truck 12, tractor-trailer 26). The tractor's trailer has
// a 13.2 m box (truckspec.ts TRAILER), shorter than the concept's, so it has 20 slots in rows as long.
export const TRUCK_SLOTS: Record<TruckModel, number> = { box16: 8, box26: 12, reefer: 10, flatbed: 8, tractor: 20 };

// Where loads sit in the bed. Every aboard entry keeps the pallet slot it was stowed at (`slot`),
// so a load stays put while others come and go. Units of a slot or more take whole slots (two or
// more slots: a pair across the bed, starting on an even slot); smaller units share slots.
export function slotAlign(spu: number, s: number) {
  let k = Math.ceil(s - 1e-6);
  if (Math.ceil(spu) >= 2 && k % 2) k++;
  return k;
}
export function slotEnd(spu: number, units: number, start: number) {
  if (spu < 1) return start + units * spu;
  const span = Math.ceil(spu);
  let s = start;
  for (let u = 0; u < units; u++) s = slotAlign(spu, s) + span;
  return s;
}
// First free run from the front wall for `units` of size `spu`, among `aboard`; -1 if none.
// (`from`: no nearer the front than this slot.)
export function slotFind(aboard: { slot: number; slotsPerUnit: number; units: number }[], spu: number, units: number, slots: number, from = 0) {
  const used = aboard.map((a) => [a.slot, Math.ceil(slotEnd(a.slotsPerUnit, a.units, a.slot) - 1e-6)]).sort((p, q) => p[0] - q[0]);
  for (const c of [from, ...used.map((u) => u[1]).filter((u) => u >= from)].sort((p, q) => p - q)) {
    const k = slotAlign(spu, c), e = slotEnd(spu, units, k);
    if (e > slots + 1e-6) continue;
    if (used.every(([a, b]) => e <= a + 1e-6 || k >= b - 1e-6)) return k;
  }
  return -1;
}
// Close the gaps: everything aboard slides to the front, in its current order. Only when a new
// load would not otherwise fit, or the load moves to another truck; done with the doors shut.
export function slotCompact(aboard: { slot: number; slotsPerUnit: number; units: number; cargo?: string }[]) {
  let s = 0;
  for (const a of [...aboard].sort((p, q) => p.slot - q.slot)) { a.slot = slotAlign(a.slotsPerUnit, s); s = slotEnd(a.slotsPerUnit, a.units, a.slot); }
}

// Whether `truck` can carry cargo that asks for `need`.
export function truckCarries(truck: TruckModel, need: TruckModel) {
  return truck === need || (need === "box16" && truck === "box26");
}

const TIER_WEIGHT: Record<Tier, number> = { common: 0.70, uncommon: 0.20, rare: 0.08, humorous: 0.02 };

// Pick a cargo type: a tier by weight (humorous scaled by humorFrequency, default 0.02), then a
// type within it. `r1`, `r2` are uniform randoms; seasonal types are skipped out of season, and
// types `allow` (when given) refuses are skipped too, as are tiers left with none. Null when
// nothing is left.
// The waterfront's cargo (facilities.ts waterfrontAt), which a town on the sea favours (journey.ts makeJob).
export const SEA_CARGO = new Set(["seafood", "shipStores", "surfboards", "nets"]);
// The whimsy city's goods are likewise drawn only there, and in a whimsy city every job draws
// from WHIMSY_TOWN alone (journey.ts makeJob). The knitting works' (every whimsy city has it) are
// what it sends on as freight, and the city before it brings in one of WHIMSY_FREIGHT_IN, which come
// from facilities every other city has (journey.ts freightFor).
export const WHIMSY_FREIGHT = ["knitwear", "cloudCushions"];
export const WHIMSY_FREIGHT_IN = ["sugarSacks", "woolBales", "glassJars"];
export const WHIMSY_TOWN = new Set(["knitwear", "cloudCushions", "gumdrops", "fizzPop", "yarnBalls", "springs", "jamJars", "buns", "snorkberries", "trufflunkTufts",
  "rainbowJars", "lollipops", "windupToys", "balloons", "musicBoxes", "bubbleBarrels", "hatStacks", "cuckooClocks", "doodads", "kites", "upsideCake", "longScarf", "snuffleump"]);
export const WHIMSY_CARGO = new Set([...WHIMSY_TOWN, ...WHIMSY_FREIGHT_IN]);
// The Victorian city's goods are likewise made only there, and in a Victorian city every job draws
// from them alone (journey.ts makeJob). Its steam brewery's are what it sends on as freight, and the
// city before it brings in one of VIC_FREIGHT_IN, which come from facilities every city has
// (journey.ts freightFor).
export const VIC_CARGO = new Set(["teaChests", "aleBarrels", "flourSacks", "coalSacks", "milkChurns", "soapCrates", "stoutCasks", "hatBoxes", "steamerTrunk",
  "carpets", "pennyFarthing", "sewingMachine", "grandfatherClock", "clawBath", "birdcage", "gramophone", "celloCase", "stuffedBear"]);
export const VIC_FREIGHT = ["aleBarrels", "stoutCasks"];
// The sketch city's goods are likewise drawn only there, and in a sketch city every job draws from
// INK_TOWN alone (journey.ts makeJob). The printing works' are what it sends on as freight, and the
// city before it brings in one of INK_FREIGHT_IN, which come from facilities every city has
// (journey.ts freightFor).
export const INK_FREIGHT = ["comicBundles", "newspapers"];
export const INK_FREIGHT_IN = ["woodPulp", "cedarSlats", "graphiteSacks"];
export const INK_TOWN = new Set(["comicBundles", "newspapers", "pencilCrates", "inkBottles", "inkDrums", "paperReams", "paperRolls", "books", "sketchbooks",
  "breadTrays", "typeCases", "easels", "canvasRolls", "pictureFrames", "masterpiece", "giantPencil"]);
export const INK_CARGO = new Set([...INK_TOWN, ...INK_FREIGHT_IN]);
// The pop-up city's goods are likewise drawn only there, and in a pop-up city every job draws from
// POP_TOWN alone (journey.ts makeJob). The box works' are what it sends on as freight, and the city
// before it brings in one of POP_FREIGHT_IN, which come from facilities every city has (journey.ts
// freightFor).
export const POP_FREIGHT = ["flatPackBoxes"];
export const POP_FREIGHT_IN = ["boardReels", "tissueBales", "canvasBolts"];
export const POP_TOWN = new Set(["flatPackBoxes", "lanternCrates", "umbrellaBundles", "fanBoxes", "craneBoxes", "mapCartons", "cardCartons", "twistSweets", "gluePots",
  "tentRolls", "foldingChairs", "toyTheatres", "concertinas", "paperBouquets", "ribbonSpools", "splitPins"]);
export const POP_CARGO = new Set([...POP_TOWN, ...POP_FREIGHT_IN]);
// The fair town's goods are likewise drawn only there, and in a fair town every job draws from
// FAIR_TOWN alone (journey.ts makeJob). The fairground's souvenirs are what it sends on as freight,
// and the city before it brings in one of FAIR_FREIGHT_IN, which come from facilities every city has
// (journey.ts freightFor).
export const FAIR_FREIGHT = ["souvenirCrates"];
export const FAIR_FREIGHT_IN = ["plasticPellets", "aluminiumSheets", "vacuumTubes"];
export const FAIR_TOWN = new Set(["souvenirCrates", "robotVacuums", "tulipChairs", "tvSets", "rocketKits", "recordCrates", "pieTrays", "snowGlobes", "toasters",
  "robotButlers", "kitchens", "hifiConsoles", "picturephones", "monorailParts", "needleModel", "robotDog"]);
export const FAIR_CARGO = new Set([...FAIR_TOWN, ...FAIR_FREIGHT_IN]);
// Overpost's goods are likewise drawn only there, and there every job draws from SCIFI_TOWN alone (journey.ts makeJob).
// The Grand Sorting Hall's are what it sends on as freight, and the city before it brings in one of SCIFI_FREIGHT_IN,
// which come from facilities every city has (journey.ts freightFor).
export const SCIFI_FREIGHT = ["letterCrates", "boxInBox"];
export const SCIFI_FREIGHT_IN = ["realGround", "tubeGlass", "stringBalls"];
export const SCIFI_TOWN = new Set(["letterCrates", "boxInBox", "triplicate", "hotDinner", "rainCrate", "leftFeet", "gaskets", "spareTube", "jarTrees", "risingCloth",
  "moonCheese", "planetLamps", "balloonAnvils", "knockDoors", "rubberStamps", "foldedStairs", "floatSofas", "sleepers", "pointLadders", "frankLasers",
  "frozenComets", "walkParcel", "noodleReels", "flatBillboards"]);
export const SCIFI_CARGO = new Set([...SCIFI_TOWN, ...SCIFI_FREIGHT_IN]);
// Otherwise's goods are likewise drawn only there, and there every job draws from SURREAL_TOWN alone (journey.ts makeJob). The afternoon
// depot's are what it sends on as freight, and the city before it brings in one of SURREAL_FREIGHT_IN, which come from facilities
// every city has (journey.ts freightFor).
export const SURREAL_FREIGHT = ["afternoons", "noons"];
export const SURREAL_FREIGHT_IN = ["squaredPaper", "plainNails", "wholeDays"];
export const SURREAL_TOWN = new Set(["afternoons", "noons", "flatClocks", "skyLoaves", "jarredDark", "satCloth", "crutches", "umbrellaLoaves", "emptyHats",
  "viewWindows", "oneApple", "thursdays", "hiddenViews", "goodClocks", "indoorRain", "plainKeys", "tuesdayPolicies",
  "stairFlights", "smallHills", "letShadows", "spareFloors", "sameRooms", "waterTower", "farLighthouse", "farBelfry", "farWindmill"]);
export const SURREAL_CARGO = new Set([...SURREAL_TOWN, ...SURREAL_FREIGHT_IN]);
// Kneadham's goods are likewise drawn only there, and there every job draws from PUTTY_TOWN alone (journey.ts makeJob).
export const PUTTY_FREIGHT = ["teapots", "doorsteps"];
export const PUTTY_FREIGHT_IN = ["plasterSacks", "glazeDrums", "eyeCrates"];
export const PUTTY_TOWN = new Set(["teapots", "doorsteps", "clayBlocks", "clayCoils", "slabRolls", "rockSticks", "clayLoaves", "plasterMoulds", "biscuitCutters", "rollingPins",
  "mouldedHats", "dampCloths", "clayFlowers", "wireFrames", "spareHeads", "moustaches", "rolledHouse"]);
export const PUTTY_CARGO = new Set([...PUTTY_TOWN, ...PUTTY_FREIGHT_IN]);
export const VIC_FREIGHT_IN = ["teaChests", "flourSacks", "soapCrates"];
// Of the pushed goods, those on wheels of their own are wheeled at the driver's side by the bars
// (crew.ts pushLoad); the rest ride a dolly pushed ahead (loads.ts).
export const WHEELED = new Set(["motorcycles", "pennyFarthing"]);
// (Whatever `allow` says, a city's own goods (WHIMSY_CARGO, VIC_CARGO, INK_CARGO, POP_CARGO, FAIR_CARGO, SCIFI_CARGO, PUTTY_CARGO, SURREAL_CARGO) are drawn only when `own` names
// that set, which only that city's own job picks pass.)
export function pickCargo(r1: number, r2: number, humor: number, season: "winter" | "autumn" | null, allow?: (c: CargoType) => boolean, own: Set<string> | null = null): CargoType | null {
  const ok = (c: CargoType) => (!c.season || c.season === season) && ((own?.has(c.id) ?? false) || (!WHIMSY_CARGO.has(c.id) && !VIC_CARGO.has(c.id) && !INK_CARGO.has(c.id) && !POP_CARGO.has(c.id) && !FAIR_CARGO.has(c.id) && !SCIFI_CARGO.has(c.id) && !PUTTY_CARGO.has(c.id) && !SURREAL_CARGO.has(c.id))) && (!allow || allow(c));
  const tiers = (["common", "uncommon", "rare", "humorous"] as Tier[]).filter((t) => CARGO.some((c) => c.tier === t && ok(c)));
  const w = { ...TIER_WEIGHT, humorous: humor };
  const total = tiers.reduce((a, t) => a + w[t], 0);
  let x = r1 * total;
  let tier: Tier = tiers[0];
  for (const t of tiers) { if (x < w[t]) { tier = t; break; } x -= w[t]; }
  if (!tier) return null;
  const list = CARGO.filter((c) => c.tier === tier && ok(c));
  return list[Math.floor(r2 * list.length)];
}

// Each cargo's shape, as the journey, the crew's chores and the models (cargomodels.ts CARGO_MODELS,
// which builds each to it) all measure it.
export interface CargoShape {
  size: [number, number, number];     // length (x), height (y), width (z)
  round?: boolean;                     // rolls (radius = height / 2)
  palletized?: boolean;                // already sits on its own pallet
  dunnage?: number;                    // rides on blocks this high, with room between them for forks
  bars?: [number, number, number];     // a wheeled load's handlebar end: its x, its y and the bars' half width (cargo.ts WHEELED, crew.ts pushLoad)
  // An open load is one the driver climbs into and out of to cross it (crew.ts, Chore.over). Its
  // well gives the height of its floor inside and how thick its walls are, from its bottom and its
  // edge, and the height of the benches along its sides and how far either side of its middle they
  // start (the floor lies between them).
  well?: { floor: number; wall: number; bench: number; footwell: number };
}
// Blocks under a long bundle near its ends, so a forklift's forks slide in between them.
export const DUNNAGE = 0.1;
export const CARGO_SHAPES: Record<string, CargoShape> = {
  // ---- common ----
  boxes: { size: [0.55, 0.42, 0.45] },
  parcels: { size: [0.42, 0.3, 0.36] },
  waterTower: { size: [0.34, 0.78, 0.34] },
  farLighthouse: { size: [0.34, 0.78, 0.34] },
  farBelfry: { size: [0.34, 0.78, 0.34] },
  farWindmill: { size: [0.34, 0.78, 0.34] },
  pallets: { size: [1.2, 1.1, 1.0], palletized: true },
  carTires: { size: [0.66, 0.66, 0.22], round: true },
  knitwear: { size: [0.8, 0.8, 1.1], round: true },
  // ---- the whimsy city's wonders (cargo.ts WHIMSY_CARGO) ----
  rainbowJars: { size: [0.5, 0.36, 0.4] },
  lollipops: { size: [0.5, 0.95, 0.7] },
  cloudCushions: { size: [0.7, 0.42, 0.5] },
  windupToys: { size: [0.5, 0.42, 0.45] },
  balloons: { size: [0.5, 1.1, 0.5] },
  musicBoxes: { size: [0.36, 0.28, 0.26] },
  gumdrops: { size: [0.42, 0.56, 0.42] },
  fizzPop: { size: [0.46, 0.42, 0.32] },
  yarnBalls: { size: [0.46, 0.4, 0.46] },
  springs: { size: [0.48, 0.48, 0.38] },
  jamJars: { size: [0.4, 0.34, 0.4] },
  buns: { size: [0.5, 0.3, 0.36] },
  snorkberries: { size: [0.46, 0.34, 0.36] },
  trufflunkTufts: { size: [0.62, 0.5, 0.5] },
  bubbleBarrels: { size: [0.56, 0.56, 0.66], round: true },
  hatStacks: { size: [0.38, 0.9, 0.38] },
  cuckooClocks: { size: [0.3, 0.5, 0.22] },
  doodads: { size: [0.46, 0.44, 0.4] },
  kites: { size: [0.08, 0.9, 0.6] },
  upsideCake: { size: [0.5, 0.6, 0.5] },
  longScarf: { size: [1.6, 0.5, 0.5] },
  snuffleump: { size: [1.0, 0.8, 0.8] },
  sugarSacks: { size: [0.4, 0.46, 0.4] },
  woolBales: { size: [0.6, 0.42, 0.44] },
  glassJars: { size: [0.46, 0.3, 0.36] },
  // ---- the sketch city's goods (cargo.ts INK_CARGO), drawn for line: paper, with their ink as
  comicBundles: { size: [0.34, 0.24, 0.26] },
  newspapers: { size: [0.42, 0.26, 0.3] },
  pencilCrates: { size: [0.6, 0.3, 0.4] },
  inkBottles: { size: [0.45, 0.35, 0.35] },
  inkDrums: { size: [0.6, 0.9, 0.6], round: true },
  paperReams: { size: [0.45, 0.3, 0.32] },
  paperRolls: { size: [0.8, 0.8, 1.0], round: true },
  books: { size: [0.5, 0.35, 0.36] },
  sketchbooks: { size: [0.4, 0.25, 0.3] },
  breadTrays: { size: [0.6, 0.2, 0.4] },
  typeCases: { size: [0.5, 0.2, 0.35] },
  easels: { size: [0.7, 1.6, 0.2] },
  canvasRolls: { size: [0.25, 0.25, 1.2], round: true },
  pictureFrames: { size: [0.8, 0.6, 0.08] },
  masterpiece: { size: [1.6, 1.2, 0.12] },
  giantPencil: { size: [3.0, 0.4, 0.4], round: true },
  woodPulp: { size: [0.8, 0.6, 0.6] },
  cedarSlats: { size: [1.2, 0.3, 0.3] },
  graphiteSacks: { size: [0.5, 0.35, 0.35] },
  // ---- the pop-up city's goods (cargo.ts POP_CARGO), in card: pcBox and the helpers beside it ----
  flatPackBoxes: { size: [0.8, 0.32, 0.58] },
  lanternCrates: { size: [0.5, 0.5, 0.4] },
  umbrellaBundles: { size: [1.06, 0.2, 0.24] },
  fanBoxes: { size: [0.44, 0.36, 0.3] },
  craneBoxes: { size: [0.42, 0.4, 0.32] },
  mapCartons: { size: [0.5, 0.36, 0.34] },
  cardCartons: { size: [0.46, 0.42, 0.32] },
  twistSweets: { size: [0.3, 0.42, 0.3] },
  gluePots: { size: [0.26, 0.36, 0.26] },
  tentRolls: { size: [1.0, 0.28, 0.28] },
  foldingChairs: { size: [0.5, 0.92, 0.34] },
  toyTheatres: { size: [0.5, 0.63, 0.26] },
  concertinas: { size: [0.44, 0.27, 0.27] },
  paperBouquets: { size: [0.3, 0.54, 0.3] },
  ribbonSpools: { size: [0.28, 0.29, 0.26] },
  splitPins: { size: [0.24, 0.24, 0.24] },
  boardReels: { size: [0.9, 0.9, 0.62], round: true },
  tissueBales: { size: [0.62, 0.46, 0.47] },
  canvasBolts: { size: [1.0, 0.3, 0.33] },
  // ---- Kneadham's goods (cargo.ts PUTTY_CARGO), each a clay model as big as this ----
  teapots: { size: [0.6, 0.46, 0.46] }, doorsteps: { size: [0.9, 0.26, 0.5] }, clayBlocks: { size: [0.6, 0.42, 0.44] }, clayCoils: { size: [0.8, 0.4, 0.8] },
  slabRolls: { size: [1.1, 0.3, 0.32] }, rockSticks: { size: [0.8, 0.24, 0.4] }, clayLoaves: { size: [0.56, 0.34, 0.4] }, plasterMoulds: { size: [0.8, 0.5, 0.6] },
  biscuitCutters: { size: [0.5, 0.3, 0.4] }, rollingPins: { size: [0.9, 0.26, 0.34] }, mouldedHats: { size: [0.5, 0.5, 0.4] }, dampCloths: { size: [0.5, 0.32, 0.42] },
  clayFlowers: { size: [0.46, 0.6, 0.46] }, wireFrames: { size: [0.5, 1.3, 0.4] }, spareHeads: { size: [0.5, 0.42, 0.4] }, moustaches: { size: [0.44, 0.26, 0.3] },
  rolledHouse: { size: [1.1, 1.1, 0.9], round: true }, plasterSacks: { size: [0.62, 0.34, 0.44] }, glazeDrums: { size: [0.58, 0.58, 0.82], round: true }, eyeCrates: { size: [0.5, 0.36, 0.4] },
  // ---- the fair town's goods (cargo.ts FAIR_CARGO): cartons and the goods of tomorrow ----
  souvenirCrates: { size: [0.6, 0.44, 0.46] },
  robotVacuums: { size: [0.42, 0.3, 0.42] },
  tulipChairs: { size: [0.52, 1.0, 0.52] },
  tvSets: { size: [0.62, 0.66, 0.46] },
  rocketKits: { size: [0.62, 0.16, 0.24] },
  recordCrates: { size: [0.36, 0.34, 0.36] },
  pieTrays: { size: [0.56, 0.3, 0.4] },
  snowGlobes: { size: [0.4, 0.34, 0.3] },
  toasters: { size: [0.34, 0.26, 0.24] },
  robotButlers: { size: [0.56, 1.36, 0.5] },
  kitchens: { size: [0.9, 0.92, 0.62] },
  hifiConsoles: { size: [1.1, 0.66, 0.42] },
  picturephones: { size: [0.32, 0.4, 0.28] },
  monorailParts: { size: [0.7, 0.46, 0.5] },
  needleModel: { size: [0.9, 2.0, 0.9] },
  robotDog: { size: [0.56, 0.42, 0.24] },
  plasticPellets: { size: [0.58, 0.58, 0.82], round: true },
  aluminiumSheets: { size: [1.0, 0.24, 0.62] },
  vacuumTubes: { size: [0.5, 0.32, 0.4] },
  // ---- Overpost's goods (cargo.ts SCIFI_CARGO). What floats over a load, balloons or a sofa, is above its size ----
  letterCrates: { size: [0.8, 1.3, 0.44] },
  boxInBox: { size: [0.6, 0.66, 0.6] },
  triplicate: { size: [0.46, 1.15, 0.6] },
  hotDinner: { size: [0.86, 0.62, 0.86] },
  rainCrate: { size: [0.74, 0.8, 0.56] },
  leftFeet: { size: [0.98, 1.2, 0.5] },
  gaskets: { size: [1.0, 1.0, 0.16], round: true },
  spareTube: { size: [0.95, 0.95, 0.95] },
  jarTrees: { size: [0.74, 1.6, 0.74] },
  risingCloth: { size: [0.9, 0.34, 0.34] },
  moonCheese: { size: [0.95, 0.95, 0.36], round: true },
  planetLamps: { size: [0.84, 0.76, 0.84] },
  balloonAnvils: { size: [0.58, 0.4, 0.4] },
  knockDoors: { size: [0.3, 1.8, 0.92] },
  rubberStamps: { size: [0.72, 1.75, 0.72] },
  foldedStairs: { size: [2.0, 1.0, 0.7] },
  floatSofas: { size: [1.24, 0.6, 1.2] },
  sleepers: { size: [0.95, 0.8, 0.8] },
  pointLadders: { size: [2.5, 0.12, 0.6] },
  frankLasers: { size: [1.9, 0.72, 0.72] },
  frozenComets: { size: [0.5, 0.75, 0.5] },
  walkParcel: { size: [1.0, 1.05, 0.7] },
  noodleReels: { size: [1.7, 1.75, 1.2] },
  flatBillboards: { size: [1.2, 1.3, 1.0], palletized: true },
  realGround: { size: [0.82, 0.85, 0.58] },
  tubeGlass: { size: [0.85, 0.85, 0.87], round: true },
  stringBalls: { size: [0.85, 0.85, 0.85], round: true },
  // ---- Otherwise's goods (cargo.ts SURREAL_CARGO): cartons and crates ----
  afternoons: { size: [0.7, 0.62, 0.5] },
  noons: { size: [0.5, 0.38, 0.4] },
  flatClocks: { size: [0.66, 0.24, 0.5] },
  skyLoaves: { size: [0.56, 0.32, 0.4] },
  jarredDark: { size: [0.46, 0.4, 0.36] },
  satCloth: { size: [0.7, 0.4, 0.52] },
  crutches: { size: [0.42, 1.3, 0.42] },
  umbrellaLoaves: { size: [0.56, 0.34, 0.38] },
  emptyHats: { size: [0.46, 0.36, 0.46] },
  viewWindows: { size: [0.3, 1.2, 0.86] },
  oneApple: { size: [1.1, 1, 1] },
  thursdays: { size: [0.6, 0.42, 0.44] },
  hiddenViews: { size: [0.9, 0.72, 0.16] },
  goodClocks: { size: [0.6, 1.1, 0.44] },
  indoorRain: { size: [1, 0.28, 0.3] },
  plainKeys: { size: [0.5, 1.25, 0.34] },
  tuesdayPolicies: { size: [0.46, 0.34, 0.34] },
  stairFlights: { size: [0.62, 1.1, 0.56] },
  smallHills: { size: [0.62, 0.44, 0.5] },
  letShadows: { size: [1.1, 0.14, 0.6] },
  spareFloors: { size: [1.5, 0.5, 0.8] },
  sameRooms: { size: [0.5, 0.42, 0.42] },
  squaredPaper: { size: [0.46, 0.32, 0.36] },
  plainNails: { size: [0.42, 0.3, 0.34] },
  wholeDays: { size: [0.7, 0.5, 0.5] },
  // ---- the Victorian city's goods (cargo.ts VIC_CARGO) ----
  teaChests: { size: [0.5, 0.5, 0.5] },
  aleBarrels: { size: [0.5, 0.64, 0.5] },
  stoutCasks: { size: [0.62, 0.62, 0.72], round: true },
  flourSacks: { size: [0.52, 0.28, 0.38] },
  coalSacks: { size: [0.5, 0.42, 0.4] },
  milkChurns: { size: [0.36, 0.66, 0.36] },
  soapCrates: { size: [0.56, 0.32, 0.4] },
  hatBoxes: { size: [0.44, 0.28, 0.44] },
  steamerTrunk: { size: [1.0, 0.62, 0.56] },
  carpets: { size: [2.2, 0.34, 0.34] },
  pennyFarthing: { size: [1.5, 1.32, 0.3], bars: [0.17, 1.29, 0.26] },
  sewingMachine: { size: [0.46, 0.34, 0.22] },
  grandfatherClock: { size: [2.0, 0.44, 0.52] },
  clawBath: { size: [1.6, 0.7, 0.76] },
  birdcage: { size: [0.36, 0.66, 0.36] },
  gramophone: { size: [0.64, 0.66, 0.4] },
  celloCase: { size: [0.46, 1.24, 0.28] },
  stuffedBear: { size: [0.9, 1.85, 0.8] },
  truckTires: { size: [1.0, 1.0, 0.3], round: true },
  drums: { size: [0.58, 0.58, 0.88], round: true },
  beverages: { size: [0.4, 0.26, 0.3] },
  kegs: { size: [0.4, 0.58, 0.4] },
  produce: { size: [0.5, 0.32, 0.4] },
  bagged: { size: [1.2, 1.0, 1.0], palletized: true },
  paper: { size: [0.45, 0.3, 0.3] },
  appliances: { size: [0.75, 1.7, 0.75] },
  mattresses: { size: [1.95, 1.05, 0.3] },
  restaurantSupply: { size: [0.45, 0.36, 0.4] },
  // ---- uncommon ----
  motorcycles: { size: [1.9, 1.15, 0.7], bars: [0.36, 1.07, 0.3] },
  bicycles: { size: [1.3, 0.75, 0.25] },
  sofa: { size: [2.1, 0.85, 0.9] },
  tvs: { size: [1.3, 0.8, 0.18] },
  lumber: { size: [3.6, 0.65, 1.0], dunnage: DUNNAGE },
  pipe: { size: [3.6, 0.55, 0.9], dunnage: DUNNAGE },
  serverRacks: { size: [0.65, 2.0, 1.0] },
  xmasTrees: { size: [1.9, 0.6, 0.6] },
  pumpkins: { size: [1.0, 0.95, 1.0], palletized: true },
  flowers: { size: [0.32, 0.6, 0.32] },
  frozen: { size: [0.6, 0.42, 0.42] },
  medical: { size: [0.55, 0.36, 0.4] },
  seafood: { size: [0.6, 0.34, 0.42] },
  shipStores: { size: [1.2, 1.15, 1.0], palletized: true },
  nets: { size: [0.7, 0.45, 0.5] },
  surfboards: { size: [2.1, 0.12, 0.55] },
  canoes: { size: [4.2, 0.45, 0.8] },
  vending: { size: [0.9, 1.85, 0.8] },
  // ---- rare ----
  grandPiano: { size: [1.8, 1.05, 1.5] },
  upright: { size: [1.5, 1.3, 0.6] },
  arcade: { size: [0.7, 1.8, 0.85] },
  hotTub: { size: [2.1, 0.9, 2.1], palletized: true, well: { floor: 0.32, wall: 0.26, bench: 0.62, footwell: 0.37 } },
  jetSki: { size: [3.0, 1.1, 1.1] },
  cheese: { size: [0.9, 0.9, 0.36], round: true },
  cake: { size: [0.7, 0.9, 0.7] },
  gym: { size: [1.8, 1.3, 0.8] },
  museumCrate: { size: [1.6, 1.4, 1.2], palletized: true },
  // ---- humorous ----
  cow: { size: [2.5, 1.5, 0.8] },
  goats: { size: [0.9, 0.85, 0.32] },
  gorilla: { size: [1.4, 2.4, 1.2] },
  doughnut: { size: [2.6, 2.6, 0.6] },
  ducks: { size: [1.4, 1.35, 1.2], palletized: true },
  gnomes: { size: [1.2, 0.7, 1.0], palletized: true },
  bowling: { size: [0.5, 0.5, 0.5], round: true },
  penguin: { size: [0.8, 0.9, 0.8], palletized: true },
  trophy: { size: [0.26, 0.62, 0.26] },
  envelope: { size: [0.24, 0.02, 0.11] },
  sailboat: { size: [5.0, 6.5, 1.6] },
  toilet: { size: [1.1, 2.3, 1.1] },
  teeth: { size: [0.16, 0.24, 0.16] },
  redPanda: { size: [1.3, 1.9, 1.1] },
  capybara: { size: [1.5, 1.3, 0.9] },
  frog: { size: [1.6, 1.6, 1.5] },
};
