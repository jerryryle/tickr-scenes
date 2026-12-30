// The Victorian city's theme (citytheme.ts CityTheme): its landmark, whose trades
// fill it and what they are called, the freight it sends and is sent, and its traffic.
import type { FacilityId } from "../facilities.ts";
import type { CityTheme } from "../citytheme.ts";
import { VIC_CARGO, VIC_FREIGHT, VIC_FREIGHT_IN } from "../cargo.ts";
// These are the Victorian city's trades: every facility a period label in place of its modern one
// (so no "Data Center" or "Motel" stands in a gaslit street), with a few names of its own for some.
// (The whimsy, sketch, pop-up, fair, post and clay cities' own trades are never in it, so they have none.)
const VIC_LABEL: Record<Exclude<FacilityId, `wh${string}` | `sk${string}` | `pp${string}` | `fr${string}` | `po${string}` | `kd${string}` | "printingWorks" | "boxWorks" | "fairground">, string> = {
  dc: "Goods Depot", ryderWarehouse: "Ryder & Sons Carriers", parcelHub: "Parcels Office", tireDist: "Wheelwright", bottling: "Mineral Water Works",
  brewery: "Ale Stores", coldStorage: "Ice House", lumberYard: "Timber Yard", chemPlant: "Alkali Works", factory: "Manufactory", mill: "Corn Mill",
  paperMill: "Paper Mill", applianceWh: "Ironmongery Stores", furnitureWh: "Cabinet Works", foodServiceWh: "Provision Stores", motoDepot: "Livery Stables",
  bikeWh: "Velocipede Works", electronicsDC: "Telegraph Stores", plumbingSupply: "Plumber & Glazier", medicalDC: "Druggists' Sundries", outfitterDC: "Drapery Warehouse",
  vendingDepot: "Sweet Factory", pianoMaker: "Pianoforte Maker", gameDist: "Games & Puzzles", spaWh: "Bath & Hydropathic Supply", marineDealer: "Ship's Chandler",
  creamery: "Dairy", fitnessDC: "Gymnastic Apparatus", artStorage: "Picture Dealer", partySupply: "Fancy Goods", signShop: "Signwriter", toyImporter: "Toy Importer",
  gardenDC: "Seedsman", bowlingSupply: "Skittle Alley Supply", aquariumTransfer: "Fishmonger", sanitationDepot: "Vestry Yard", dataCenter: "Telegraph Exchange",
  ryderService: "Ryder & Sons Smithy", rentalLot: "Ryder & Sons Jobmaster", construction: "Builder's Yard", knittingWorks: "Knitting Works", steamBrewery: "Steam Brewery",
  retail: "Emporium", bigBox: "Department Store", grocery: "Grocer", cornerStore: "Tobacconist & Sweets", restaurant: "Chop House", diner: "Eating House",
  bar: "Public House", sportsBar: "Sporting Tavern", autoShop: "Wheelwright & Farrier", dealership: "Carriage Builder", bakery: "Baker", hardware: "Ironmonger",
  bikeShop: "Velocipedes", electronicsStore: "Scientific Instruments", florist: "Florist", iceCream: "Ices & Confectionery", pharmacy: "Chemist", outfitter: "Outfitter",
  arcade: "Penny Gaff", deli: "Provisions", gym: "Gymnasium", musicStore: "Music Seller", trophyShop: "Silversmith", toyStore: "Toy Shop", gardenCenter: "Nurseryman",
  bowlingAlley: "Skittle Alley", doughnutShop: "Pie Shop", goatYoga: "Riding School", cafe: "Coffee House", dentist: "Dentist", motel: "Coaching Inn", barber: "Barber",
  pawnShop: "Pawnbroker", laundromat: "Washhouse", petGroomer: "Dog Fancier", theater: "Music Hall", office: "Chambers", officeTower: "Exchange Buildings",
  hotel: "Grand Hotel", concertHall: "Assembly Rooms", museum: "Museum", aquarium: "Aquarium", hospital: "Infirmary", stadium: "Cricket Ground",
  courthouse: "Assize Court", lawOffice: "Solicitors", ryderOffice: "Ryder & Sons Counting House", residence: "Residence", apartment: "Mansions", school: "Board School",
  weddingVenue: "Pleasure Gardens", countyFair: "Fairground", pettingZoo: "Menagerie", marina: "Boat House", farm: "Dairy Farm", farmCoop: "Corn Exchange",
  treeFarm: "Nursery Garden", greenhouse: "Glasshouse", pumpkinPatch: "Market Garden", treeLot: "Christmas Tree Seller", boatyard: "Boatbuilder",
  fishMarket: "Fish Market", shipChandler: "Ship Chandler", seafood: "Oyster Rooms", surfShop: "Bathing Machines",
};
const VIC_NAMES: Partial<Record<FacilityId, string[]>> = {
  bar: ["The Coach & Horses", "The Gaslight Arms", "The Rose & Crown", "The Lamplighter"], restaurant: ["Simpson's Chop House", "The Cheshire Grill"],
  retail: ["Bunting & Lace Emporium", "Hargreaves' Fancy Goods"], grocery: ["Pennywhistle & Sons, Grocers", "Mrs. Beadle's Provisions"],
  bakery: ["Crumpet & Co. Bakers", "Hobb's Steam Bakery"], hardware: ["Cogsworth Ironmongery"], pharmacy: ["Dr. Thistlewood's Remedies"],
  cafe: ["The Kettle & Lamp Coffee House"], hotel: ["The Grand Midland Hotel"], theater: ["The Alhambra Music Hall"], museum: ["Museum of Curiosities"],
  school: ["St. Bartholomew's Board School"], officeTower: ["The Corn Exchange Buildings"], bigBox: ["Whiteley & Sons Universal Provider"],
};
const VIC_PLACES = ["Kingsgate", "Holborn", "Cheapside", "Ludgate", "Aldgate", "Smithfield", "Clerkenwell", "Blackfriars", "Shoreditch", "Mortlake", "Eastcheap", "Moorfields"];
const VIC_PEOPLE = ["Hobbs & Sons", "Pickering's", "Mrs. Fairweather's", "Thackeray's", "Brindle & Co.", "Ashworth's", "Plumtree's", "Gubbins'", "Wetherby's", "Marchbanks'"];
// The public bodies, markets and grand buildings, which are named for their place and never for a proprietor.
const VIC_PUBLIC = new Set<FacilityId>(["hospital", "courthouse", "school", "museum", "stadium", "theater", "concertHall", "officeTower", "hotel",
  "weddingVenue", "countyFair", "pettingZoo", "aquarium", "sanitationDepot", "dataCenter", "farmCoop", "fishMarket", "dc", "parcelHub"]);
const VIC_STREETS = ["High St", "Mill Lane", "Church St", "Market St", "King St", "Queen St", "Station Rd", "Canal St", "Victoria Rd", "Albert St", "Gas St", "Brewery Lane"];
// The Victorian city's traffic is horse-drawn and period (city-victorian/victorian-vehicles.ts),
// with a steam traction engine now and then, and the Ryder trucks, which are carriages there. Goods
// carts and vans are about half of it, as in a working town's streets; cabs are most of the rest,
// and the four-wheeler outnumbers the hansom, as it did outside London.
const VIC_TRAFFIC: Record<string, number> = { hansom: 1.0, growler: 1.2, omnibus: 0.6, dray: 0.9, coster: 0.9, coalcart: 0.8, horseback: 0.5, pennyfarthing: 0.2, traction: 0.12, ryder: 0.8 };

export const VICTORIAN_CITY: CityTheme = {
  id: "victorian", landmark: "steamBrewery", town: "modern",
  names: {
    works: "Steam Brewery", own: VIC_NAMES, ownOdds: 0.6, label: VIC_LABEL,
    people: VIC_PEOPLE, places: VIC_PLACES, streets: VIC_STREETS,
    public: VIC_PUBLIC, house: [2, 60],
  },
  freight: { out: VIC_FREIGHT, outSalt: 7, in: VIC_FREIGHT_IN, inSalt: 6 },
  cargo: VIC_CARGO, own: VIC_CARGO, traffic: VIC_TRAFFIC, parked: "carriage",
  boards: ["#1e3a2a", "#4a1620", "#1c2640", "#141416", "#3a2418"],
};
