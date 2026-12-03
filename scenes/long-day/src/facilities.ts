// Facilities: every block has one, chosen by its district (weighted, hashed from the seed and
// the block, so it never changes). `dock` facilities have a loading dock on one side of the
// block that trucks reverse into; Ryder rental lots have a lot of parked trucks on one side;
// the rest are kerb stops. siteLayout() is the single description of that street side, read by
// the chunk builder (city.ts) to build it and by the journey to drive to it.
import { hash2 } from "./rng.ts";
import { CARGO } from "./cargo.ts";
import type { TruckModel } from "./truck.ts";
import { CityPlan } from "./city.ts";
import type { District } from "./city.ts";

export type FacilityId = keyof typeof FAC;
// `story`: one of the storybook city's own trades, drawn by district only in a storybook city, where
// no other is drawn (facilityAt).
export interface FacilityDef { label: string; w: Partial<Record<District, number>>; dock?: boolean; story?: true; ink?: true; pop?: true }

export const FAC = {
  // Industrial sources and receivers.
  dc: { label: "Distribution Center", w: { industrial: 10 }, dock: true },
  ryderWarehouse: { label: "Ryder Warehouse", w: { industrial: 4 }, dock: true },
  parcelHub: { label: "Parcel Hub", w: { industrial: 4 }, dock: true },
  tireDist: { label: "Tire Distributor", w: { industrial: 3 }, dock: true },
  bottling: { label: "Bottling Plant", w: { industrial: 3 }, dock: true },
  brewery: { label: "Brewery", w: { industrial: 2.5, commercial: 0.6 }, dock: true },
  coldStorage: { label: "Cold Storage", w: { industrial: 3 }, dock: true },
  lumberYard: { label: "Lumber Yard", w: { industrial: 3 } },
  chemPlant: { label: "Chemical Plant", w: { industrial: 2 }, dock: true },
  factory: { label: "Factory", w: { industrial: 3 }, dock: true },
  mill: { label: "Mill & Garden Supply", w: { industrial: 2 }, dock: true },
  paperMill: { label: "Paper Mill", w: { industrial: 1.5 }, dock: true },
  applianceWh: { label: "Appliance Warehouse", w: { industrial: 2 }, dock: true },
  furnitureWh: { label: "Furniture Warehouse", w: { industrial: 3 }, dock: true },
  foodServiceWh: { label: "Food Service Warehouse", w: { industrial: 2 }, dock: true },
  motoDepot: { label: "Motorcycle Depot", w: { industrial: 1 }, dock: true },
  bikeWh: { label: "Bike Warehouse", w: { industrial: 1 }, dock: true },
  electronicsDC: { label: "Electronics DC", w: { industrial: 2 }, dock: true },
  plumbingSupply: { label: "Plumbing Supply", w: { industrial: 2 } },
  medicalDC: { label: "Medical DC", w: { industrial: 1.2 }, dock: true },
  outfitterDC: { label: "Outfitter DC", w: { industrial: 1 }, dock: true },
  vendingDepot: { label: "Vending Depot", w: { industrial: 1 }, dock: true },
  pianoMaker: { label: "Piano Maker", w: { industrial: 0.6 } },
  gameDist: { label: "Game Distributor", w: { industrial: 0.6 }, dock: true },
  spaWh: { label: "Spa Warehouse", w: { industrial: 0.6 }, dock: true },
  marineDealer: { label: "Marine Dealer", w: { industrial: 0.6 } },
  creamery: { label: "Creamery", w: { industrial: 0.6 }, dock: true },
  fitnessDC: { label: "Fitness DC", w: { industrial: 0.6 }, dock: true },
  artStorage: { label: "Art Storage", w: { industrial: 0.6 }, dock: true },
  partySupply: { label: "Party Supply", w: { industrial: 0.5, commercial: 0.4 } },
  signShop: { label: "Sign Shop", w: { industrial: 0.6 } },
  toyImporter: { label: "Toy Importer", w: { industrial: 0.6 }, dock: true },
  gardenDC: { label: "Garden Center DC", w: { industrial: 0.6 }, dock: true },
  bowlingSupply: { label: "Bowling Supply", w: { industrial: 0.5 } },
  aquariumTransfer: { label: "Aquarium Transfer", w: { industrial: 0.5 } },
  sanitationDepot: { label: "Sanitation Depot", w: { industrial: 0.6 } },
  dataCenter: { label: "Data Center", w: { industrial: 1 }, dock: true },
  ryderService: { label: "Ryder Service Bay", w: { industrial: 1.5 } },
  rentalLot: { label: "Ryder Rental", w: { industrial: 2.5 } },
  construction: { label: "Construction Site", w: { industrial: 1, commercial: 1, downtown: 1.5, residential: 0.6 } },
  // The storybook city's knitting works (one to a storybook city: CityPlan.worksBlock) is never drawn by district.
  knittingWorks: { label: "Knitting Works", w: {}, dock: true },
  // The Victorian city's steam brewery (one to a Victorian city: CityPlan.worksBlock) is never drawn by district.
  steamBrewery: { label: "Steam Brewery", w: {}, dock: true },
  // The sketch city's printing works (one to a sketch city: CityPlan.worksBlock) is never drawn by district.
  printingWorks: { label: "Printing Works", w: {}, dock: true },
  // The pop-up city's box works (one to a pop-up city: CityPlan.worksBlock) is never drawn by district.
  boxWorks: { label: "Box Works", w: {}, dock: true },
  // Shops, restaurants and services.
  retail: { label: "Retail", w: { commercial: 6 } },
  bigBox: { label: "Big-Box Store", w: { commercial: 3 }, dock: true },
  grocery: { label: "Grocery", w: { commercial: 4 }, dock: true },
  cornerStore: { label: "Corner Store", w: { commercial: 3, residential: 0.8 } },
  restaurant: { label: "Restaurant", w: { commercial: 4, downtown: 2 } },
  diner: { label: "Diner", w: { commercial: 2 } },
  bar: { label: "Bar", w: { commercial: 3, downtown: 1 } },
  sportsBar: { label: "Sports Bar", w: { commercial: 1 } },
  autoShop: { label: "Auto Shop", w: { commercial: 3, industrial: 1 } },
  dealership: { label: "Dealership", w: { commercial: 2 } },
  bakery: { label: "Bakery", w: { commercial: 2, residential: 0.4 } },
  hardware: { label: "Hardware", w: { commercial: 2 } },
  bikeShop: { label: "Bike Shop", w: { commercial: 1 } },
  electronicsStore: { label: "Electronics", w: { commercial: 1.5 } },
  florist: { label: "Florist", w: { commercial: 1.5 } },
  iceCream: { label: "Ice Cream", w: { commercial: 1 } },
  pharmacy: { label: "Pharmacy", w: { commercial: 1.5 } },
  outfitter: { label: "Outfitters", w: { commercial: 1 } },
  arcade: { label: "Arcade", w: { commercial: 0.8 } },
  deli: { label: "Deli", w: { commercial: 1 } },
  gym: { label: "Gym", w: { commercial: 1 } },
  musicStore: { label: "Music", w: { commercial: 0.8 } },
  trophyShop: { label: "Trophies", w: { commercial: 0.5 } },
  toyStore: { label: "Toys", w: { commercial: 1 } },
  gardenCenter: { label: "Garden Center", w: { commercial: 1 } },
  bowlingAlley: { label: "Lanes", w: { commercial: 0.7 } },
  doughnutShop: { label: "Doughnuts", w: { commercial: 0.8 } },
  goatYoga: { label: "Goat Yoga", w: { commercial: 0.5 } },
  cafe: { label: "Coffee", w: { commercial: 2, downtown: 1 } },
  dentist: { label: "Dental", w: { commercial: 1.2, downtown: 0.4 } },
  motel: { label: "Motel", w: { commercial: 0.8 } },
  barber: { label: "Barbers", w: { commercial: 1 } },
  pawnShop: { label: "Pawn", w: { commercial: 0.6 } },
  laundromat: { label: "Laundromat", w: { commercial: 0.8, residential: 0.3 } },
  petGroomer: { label: "Dog Spa", w: { commercial: 0.5 } },
  theater: { label: "Theater", w: { downtown: 0.8, commercial: 0.3 } },
  // Downtown.
  office: { label: "Offices", w: { downtown: 5, commercial: 1.5 } },
  officeTower: { label: "Tower", w: { downtown: 6 }, dock: true },
  hotel: { label: "Hotel", w: { downtown: 3 } },
  concertHall: { label: "Concert Hall", w: { downtown: 1 } },
  museum: { label: "Museum", w: { downtown: 1 } },
  aquarium: { label: "Aquarium", w: { downtown: 0.7 } },
  hospital: { label: "Hospital", w: { downtown: 1.5, commercial: 0.4 }, dock: true },
  stadium: { label: "Stadium", w: { downtown: 0.6 } },
  courthouse: { label: "Courthouse", w: { downtown: 0.8 } },
  lawOffice: { label: "Law Office", w: { downtown: 1 } },
  ryderOffice: { label: "Ryder Office", w: { downtown: 0.6 } },
  // Homes.
  residence: { label: "Residence", w: { residential: 12 } },
  apartment: { label: "Apartments", w: { residential: 4 } },
  school: { label: "School", w: { residential: 1.2 } },
  // Parks stand in for the city's edge until phase 10 adds the country.
  weddingVenue: { label: "Wedding Venue", w: { park: 1, downtown: 0.4 } },
  countyFair: { label: "County Fair", w: { park: 1 } },
  pettingZoo: { label: "Petting Zoo", w: { park: 1 } },
  marina: { label: "Marina", w: { park: 1 } },
  farm: { label: "Farm", w: { park: 1.5 } },
  farmCoop: { label: "Farm Co-op", w: { park: 1 } },
  treeFarm: { label: "Tree Farm", w: { park: 0.8 } },
  greenhouse: { label: "Greenhouse", w: { park: 1 } },
  pumpkinPatch: { label: "Pumpkin Patch", w: { park: 0.8 } },
  treeLot: { label: "Tree Lot", w: { park: 0.6, commercial: 0.3 } },
  boatyard: { label: "Boatyard", w: { park: 0.7 } },
  // The waterfront's own (waterfrontAt: on blocks by the sea only, never drawn by district).
  fishMarket: { label: "Fish Market", w: {}, dock: true },
  shipChandler: { label: "Ship Chandler", w: {} },
  seafood: { label: "Seafood", w: {} },
  surfShop: { label: "Surf Shop", w: {} },
  // The storybook city's trades (docs/long-day-cities.md, "The storybook city's trades"). A
  // storybook city has these and its knitting works, and no others; each has its emblem over its
  // front door (storybook-trades.ts).
  sbGumdropMill: { label: "Gumdrop Mill", w: { industrial: 3 }, story: true },
  sbFizzWorks: { label: "Fizzy-Pop Works", w: { industrial: 3 }, story: true },
  sbSpinnery: { label: "Yarn Spinnery", w: { industrial: 2.5 }, story: true },
  sbSpringWorks: { label: "Spring & Sprocket Works", w: { industrial: 2.5 }, story: true },
  sbBubbleWorks: { label: "Bubble Blowery", w: { industrial: 2 }, story: true },
  sbJammery: { label: "Snorkberry Jammery", w: { industrial: 2, commercial: 0.4 }, story: true },
  sbRainbowRefinery: { label: "Rainbow Refinery", w: { industrial: 1.5 }, story: true },
  sbClockery: { label: "Tick-Tock Clockery", w: { industrial: 1.2, commercial: 0.8 }, story: true },
  sbTruckRoost: { label: "Ryder Truck Roost", w: { industrial: 2.5 }, story: true },
  sbCloudLaundry: { label: "Cloud Laundry", w: { industrial: 1, commercial: 1.2 }, story: true },
  sbHatStacker: { label: "Hat Stacker", w: { commercial: 2 }, story: true },
  sbSweetShop: { label: "Sweet Shoppe", w: { commercial: 2.5 }, story: true },
  sbToyShop: { label: "Whirligig Toys", w: { commercial: 2 }, story: true },
  sbGadgetry: { label: "Gizmos & Gadgetry", w: { commercial: 2 }, story: true },
  sbBakery: { label: "Bun Bakery", w: { commercial: 2.5, residential: 0.4 }, story: true },
  sbTeaHouse: { label: "Tea House", w: { commercial: 2, downtown: 1 }, story: true },
  sbNoodlery: { label: "Noodle Nook", w: { commercial: 2, downtown: 1 }, story: true },
  sbFizzParlour: { label: "Fizz Parlour", w: { commercial: 2, downtown: 0.8 }, story: true },
  sbScarfShop: { label: "Scarves for All Weathers", w: { commercial: 1.5 }, story: true },
  sbSnoozery: { label: "Snooze Shop", w: { commercial: 1.2 }, story: true },
  sbPartyShop: { label: "Hullabaloo Party Shop", w: { commercial: 1.2 }, story: true },
  sbScoopery: { label: "Scoop-de-Loop", w: { commercial: 1.2 }, story: true },
  sbCornerNook: { label: "Pickle & Fizz", w: { commercial: 2, residential: 0.8 }, story: true },
  sbEmporium: { label: "Thingamajiggery", w: { commercial: 3 }, story: true },
  sbTinklery: { label: "Tinklebox Maker", w: { commercial: 1 }, story: true },
  sbDoodads: { label: "Department of Doodads", w: { downtown: 4, commercial: 1 }, story: true },
  sbTippyTower: { label: "Tippy Tower", w: { downtown: 4 }, story: true },
  sbUpsideInn: { label: "Upside Inn", w: { downtown: 3 }, story: true },
  sbPlayhouse: { label: "Playhouse", w: { downtown: 1.2, commercial: 0.3 }, story: true },
  sbMuseum: { label: "Museum of Mismatched Mittens", w: { downtown: 1 }, story: true },
  sbPodHouse: { label: "Pod House", w: { residential: 12 }, story: true },
  sbTeeterFlats: { label: "Teetering Flats", w: { residential: 4 }, story: true },
  sbSchool: { label: "School", w: { residential: 1.2 }, story: true },
  sbTrufflunkGrove: { label: "Trufflunk Grove", w: { park: 1.5 }, story: true },
  sbSnorkberryPatch: { label: "Snorkberry Patch", w: { park: 1.5 }, story: true },
  sbKiteMeadow: { label: "Kite Meadow", w: { park: 1 }, story: true },
  sbGazebo: { label: "Jubilee Gazebo", w: { park: 1 }, story: true },
  // The sketch city's trades (docs/long-day-cities.md, "The sketch city's trades"): the town's
  // drawing and printing trades and its everyday shops. A sketch city has these and its printing
  // works, and no others.
  skPencilWorks: { label: "Pencil Works", w: { industrial: 3 }, ink: true },
  skInkWorks: { label: "Ink Works", w: { industrial: 3 }, ink: true },
  skPaperMill: { label: "Paper Mill", w: { industrial: 2.5 }, ink: true },
  skTypeFoundry: { label: "Type Foundry", w: { industrial: 1.5 }, ink: true },
  skBindery: { label: "Bindery", w: { industrial: 2, commercial: 0.5 }, ink: true },
  skEaselWorks: { label: "Easel Works", w: { industrial: 1.5, commercial: 0.5 }, ink: true },
  skRyderDepot: { label: "Ryder Depot", w: { industrial: 2.5 }, ink: true },
  skStationer: { label: "Stationer", w: { commercial: 2.5 }, ink: true },
  skArtSupply: { label: "Art Supply", w: { commercial: 2 }, ink: true },
  skComicShop: { label: "Comic Shop", w: { commercial: 2, downtown: 0.5 }, ink: true },
  skInkMerchant: { label: "Ink Merchant", w: { commercial: 1.5 }, ink: true },
  skFramer: { label: "Picture Framer", w: { commercial: 1.5 }, ink: true },
  skSignPainter: { label: "Sign Painter", w: { commercial: 1.2 }, ink: true },
  skBookshop: { label: "Bookshop", w: { commercial: 2, downtown: 0.6 }, ink: true },
  skNewsagent: { label: "Newsagent", w: { commercial: 1.5, residential: 0.4 }, ink: true },
  skBakery: { label: "Bakery", w: { commercial: 2.5, residential: 0.4 }, ink: true },
  skCafe: { label: "Café", w: { commercial: 2, downtown: 1 }, ink: true },
  skDiner: { label: "Diner", w: { commercial: 1.5 }, ink: true },
  skGrocer: { label: "Grocer", w: { commercial: 2, residential: 0.8 }, ink: true },
  skBarber: { label: "Barber", w: { commercial: 1.2 }, ink: true },
  skGazette: { label: "Gazette", w: { downtown: 3 }, ink: true },
  skStudios: { label: "Studios", w: { downtown: 3 }, ink: true },
  skGallery: { label: "Gallery", w: { downtown: 2, commercial: 0.4 }, ink: true },
  skHotel: { label: "Hotel", w: { downtown: 2 }, ink: true },
  skLibrary: { label: "Library", w: { downtown: 1 }, ink: true },
  skArtSchool: { label: "Art School", w: { downtown: 1.2, commercial: 0.3 }, ink: true },
  skHouse: { label: "House", w: { residential: 12 }, ink: true },
  skFlats: { label: "Flats", w: { residential: 4 }, ink: true },
  skSchool: { label: "School", w: { residential: 1.2 }, ink: true },
  skSketchingGreen: { label: "Sketching Green", w: { park: 1.5 }, ink: true },
  skBandstand: { label: "Bandstand", w: { park: 1 }, ink: true },
  skDuckPond: { label: "Duck Pond", w: { park: 1 }, ink: true },
  // The pop-up city's trades (docs/long-day-cities.md, "The pop-up city's trades"): things that fold, unfold
  // and are made of card, and the town's everyday shops. A pop-up city has these and its box works,
  // and no others.
  ppLanternMaker: { label: "Lantern Maker", w: { industrial: 2, commercial: 1 }, pop: true },
  ppUmbrellaMaker: { label: "Fan & Umbrella Maker", w: { industrial: 2, commercial: 1 }, pop: true },
  ppMapFolder: { label: "Map Folder", w: { industrial: 1.5, downtown: 1.5 }, pop: true },
  ppConcertinaMaker: { label: "Concertina Maker", w: { industrial: 1.5, commercial: 0.8 }, pop: true },
  ppTentMaker: { label: "Tent & Awning Maker", w: { industrial: 3 }, pop: true },
  ppChairWorks: { label: "Folding-Chair Works", w: { industrial: 3 }, pop: true },
  ppRyderDepot: { label: "Ryder Depot", w: { industrial: 2.5 }, pop: true },
  ppOrigamiShop: { label: "Origami Shop", w: { commercial: 2, downtown: 1.5 }, pop: true },
  ppCardShop: { label: "Greeting-Card Shop", w: { commercial: 2, downtown: 1.5 }, pop: true },
  ppToyTheatre: { label: "Toy-Theatre Maker", w: { commercial: 1.2, downtown: 2 }, pop: true },
  ppFlorist: { label: "Paper Florist", w: { commercial: 2, downtown: 1, residential: 0.3 }, pop: true },
  ppConfectioner: { label: "Confectioner", w: { commercial: 2, downtown: 1 }, pop: true },
  ppBakery: { label: "Bakery", w: { commercial: 2.5, residential: 0.4 }, pop: true },
  ppGrocer: { label: "Grocer", w: { commercial: 2, residential: 0.8 }, pop: true },
  ppHouse: { label: "House", w: { residential: 12 }, pop: true },
  ppFlats: { label: "Flats", w: { residential: 4, downtown: 1.5 }, pop: true },
  ppKiteGreen: { label: "Kite Green", w: { park: 1.5 }, pop: true },
  ppBandstand: { label: "Bandstand", w: { park: 1 }, pop: true },
  ppBoatingPond: { label: "Boating Pond", w: { park: 1 }, pop: true },
} satisfies Record<string, FacilityDef>;

const FAC_IDS = Object.keys(FAC) as FacilityId[];
export const isStoryFacility = (id: FacilityId) => (FAC[id] as FacilityDef).story === true;
export const isInkFacility = (id: FacilityId) => (FAC[id] as FacilityDef).ink === true;
export const isPopFacility = (id: FacilityId) => (FAC[id] as FacilityDef).pop === true;
// Which town a facility belongs to: the storybook city's own trades, the sketch city's, the pop-up
// city's, or every other city's.
export type FacilityTown = "story" | "ink" | "pop" | "modern";
const townOf = (id: FacilityId): FacilityTown => (isStoryFacility(id) ? "story" : isInkFacility(id) ? "ink" : isPopFacility(id) ? "pop" : "modern");
export const townOfStyle = (s: { storybook?: boolean; sketch?: boolean; popup?: boolean }): FacilityTown => (s.storybook ? "story" : s.sketch ? "ink" : s.popup ? "pop" : "modern");
// The draw by district: each town's from its own trades.
type DistrictDraw = Map<District, { ids: FacilityId[]; cum: number[]; total: number }>;
const drawTable = (town: FacilityTown): DistrictDraw => {
  const out: DistrictDraw = new Map();
  for (const d of ["downtown", "commercial", "residential", "industrial", "park"] as District[]) {
    const ids: FacilityId[] = [], cum: number[] = [];
    let total = 0;
    for (const id of FAC_IDS) {
      const w = townOf(id) === town ? (FAC[id] as FacilityDef).w[d] ?? 0 : 0;
      if (w > 0) { total += w; ids.push(id); cum.push(total); }
    }
    out.set(d, { ids, cum, total });
  }
  return out;
};
const BY_DISTRICT: Record<FacilityTown, DistrictDraw> = { modern: drawTable("modern"), story: drawTable("story"), ink: drawTable("ink"), pop: drawTable("pop") };

export function facilityAt(plan: CityPlan, bx: number, bz: number): FacilityId {
  const own = plan.fileFacility(bx, bz);
  if (own) return own;
  if (plan.style.storybook && plan.worksBlock >= 0 && plan.blockOf(bx, bz)?.id === plan.worksBlock) return "knittingWorks";
  if (plan.style.victorian && plan.worksBlock >= 0 && plan.blockOf(bx, bz)?.id === plan.worksBlock) return "steamBrewery";
  if (plan.style.sketch && plan.worksBlock >= 0 && plan.blockOf(bx, bz)?.id === plan.worksBlock) return "printingWorks";
  if (plan.style.popup && plan.worksBlock >= 0 && plan.blockOf(bx, bz)?.id === plan.worksBlock) return "boxWorks";
  const park = !!plan.blockOf(bx, bz)?.park, wf = park ? null : waterfrontAt(plan, bx, bz);
  if (wf) return wf;
  return districtFacility(townOfStyle(plan.style), park ? "park" : plan.district(bx, bz), hash2(bx, bz, plan.seed, 0xfac));
}
// The facility a district draws for uniform random u, from its town's trades.
export function districtFacility(town: FacilityTown, district: District, u: number): FacilityId {
  const t = BY_DISTRICT[town].get(district)!, r = u * t.total;
  let i = 0;
  while (i < t.cum.length - 1 && t.cum[i] <= r) i++;
  return t.ids[i];
}
const isDock = (id: FacilityId) => (FAC[id] as FacilityDef).dock === true;
// By the sea (outline.ts nearShore), some blocks are the waterfront's trades: in a port, among its
// docks, fish markets (where the reefers load) and ship chandlers, and seafood places among its
// shops; in a seaside town, seafood places and surf shops along the promenade.
function waterfrontAt(plan: CityPlan, bx: number, bz: number): FacilityId | null {
  const port = plan.style.id === "port";
  if (!port && plan.style.id !== "coastal") return null;
  if (!plan.shoreLine.nearShore(bx, bz, 1.3)) return null;
  const d = plan.district(bx, bz), r = hash2(bx, bz, plan.seed, 0xfa7);
  if (port && d === "industrial") return r < 0.3 ? "fishMarket" : r < 0.5 ? "shipChandler" : null;
  if (d !== "commercial") return null;
  return port ? (r < 0.35 ? "seafood" : null) : r < 0.3 ? "seafood" : r < 0.5 ? "surfShop" : null;
}

// ---- names ----------------------------------------------------------------------------------
const PLACES = ["Hayes Valley", "Mission", "Dogpatch", "Potrero", "Sunset", "Riverside", "Harbor", "Elm Park",
  "Northgate", "Lakeview", "Old Town", "Westside", "Union", "Cedar Hill", "Bayshore", "Summit"];
const PEOPLE = ["Big Al's", "Rosa's", "Mike's", "Patel's", "Dot's", "Lou's", "Kim's", "Hank's", "Nana's", "Gus's", "Bea's", "Sal's"];
const AVENUES = ["Oak", "Maple", "Pine", "Cedar", "Birch", "Walnut", "Elm", "Spruce", "Ash", "Willow", "Laurel", "Juniper",
  "Market", "Mission", "Valencia", "Folsom", "Harrison", "Bryant", "Fillmore", "Octavia"];
// Small chance of an in-joke name for these facilities.
const IN_JOKES: Partial<Record<FacilityId, string[]>> = {
  officeTower: ["Baton Tower"], office: ["Baton Labs", "Harmony Data Co."], partySupply: ["GoatBox Party Supply", "Frog Week Party Supply"],
  grocery: ["Hayes Valley Grocers"], diner: ["Anton's Diner"], plumbingSupply: ["Diameter Pipe & Supply"],
  bar: ["The Function Pointer"], ryderOffice: ["Ryder HQ"], trophyShop: ["Ever Better Trophies"],
  bakery: ["Function Pointers Bakery"], dentist: ["Additional Teeth Dental"], cafe: ["Extraction Ratio Coffee", "18 Grams Coffee"],
  theater: ["The Tickr Theater"], petGroomer: ["Belle's Dog Spa"], musicStore: ["Harmony Music"], pawnShop: ["Jar of Teeth Pawn"],
  laundromat: ["Live Above the Lint"], barber: ["Extreme Ownership Barbers"], tireDist: ["Radius Tire & Wheel"],
  toyStore: ["Red Panda Toys"], hardware: ["JerryCo Walls & Hardware"], restaurant: ["Respect the Pasta"],
};
const POSSESSIVE = new Set<FacilityId>(["tireDist", "autoShop", "diner", "deli", "bakery", "hardware", "bar", "cornerStore",
  "bikeShop", "musicStore", "trophyShop", "doughnutShop", "iceCream", "florist", "restaurant", "toyStore", "barber", "cafe", "pawnShop"]);

const ordinal = (n: number) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
const wrapIndex = (n: number, len: number) => ((n % len) + len) % len;
export const streetNameEW = (iz: number) => `${ordinal(wrapIndex(iz, 48) + 1)} St`;
export const streetNameNS = (ix: number) => `${AVENUES[wrapIndex(ix, AVENUES.length)]} Ave`;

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
// (The public places, which go by their place's name and never a proprietor's.)
// These are the sketch city's names for its trades, its people, places and streets, as the
// storybook city's are above.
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
// These are the pop-up city's names for its trades, its people, places and streets, as the sketch
// city's are above.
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
const STORY_PUBLIC = new Set<FacilityId>(["sbDoodads", "sbTippyTower", "sbMuseum", "sbSchool", "sbPlayhouse", "sbTrufflunkGrove", "sbSnorkberryPatch", "sbKiteMeadow", "sbGazebo", "sbUpsideInn"]);
// These are the Victorian city's trades: every facility a period label in place of its modern one
// (so no "Data Center" or "Motel" stands in a gaslit street), with a few names of its own for some.
// (The storybook, sketch and pop-up cities' own trades are never in it, so they have none.)
const VIC_LABEL: Record<Exclude<FacilityId, `sb${string}` | `sk${string}` | `pp${string}` | "printingWorks" | "boxWorks">, string> = {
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
export function facilityName(plan: CityPlan, id: FacilityId, bx: number, bz: number): string {
  const h = (salt: number) => hash2(bx, bz, plan.seed, salt);
  if (plan.style.victorian) {
    if (id === "steamBrewery") return `${plan.name} Steam Brewery`;
    const own = VIC_NAMES[id];
    if (own && h(7) < 0.6) return own[Math.floor(h(8) * own.length)];
    if (id === "residence" || id === "apartment") return `${2 + Math.floor(h(3) * 60)} ${VIC_STREETS[Math.floor(h(9) * VIC_STREETS.length)]}`;
    // (Ryder's own premises go by the firm's name alone; a public body or a market takes its place's.)
    const label = VIC_LABEL[id as keyof typeof VIC_LABEL] ?? (FAC[id] as FacilityDef).label;
    if (isRyderFacility(id)) return label;
    return h(4) < 0.5 && !VIC_PUBLIC.has(id) ? `${VIC_PEOPLE[Math.floor(h(5) * VIC_PEOPLE.length)]} ${label}` : `${VIC_PLACES[Math.floor(h(6) * VIC_PLACES.length)]} ${label}`;
  }
  if (plan.style.sketch) {
    if (id === "printingWorks") return `${plan.name} Printing Works`;
    if (isHome(id)) return `${1 + Math.floor(h(3) * 99)} ${INK_STREETS[Math.floor(h(9) * INK_STREETS.length)]}`;
    const own = INK_NAMES[id], label = (FAC[id] as FacilityDef).label;
    if (own && h(7) < 0.7) return own[Math.floor(h(8) * own.length)];
    if (isRyderFacility(id)) return label;
    return h(4) < 0.5 && !INK_PUBLIC.has(id) ? `${INK_PEOPLE[Math.floor(h(5) * INK_PEOPLE.length)]} ${label}` : `${INK_PLACES[Math.floor(h(6) * INK_PLACES.length)]} ${label}`;
  }
  if (plan.style.popup) {
    if (id === "boxWorks") return `${plan.name} Box Works`;
    if (isHome(id)) return `${1 + Math.floor(h(3) * 99)} ${POP_STREETS[Math.floor(h(9) * POP_STREETS.length)]}`;
    const own = POP_NAMES[id], label = (FAC[id] as FacilityDef).label;
    if (own && h(7) < 0.7) return own[Math.floor(h(8) * own.length)];
    if (isRyderFacility(id)) return label;
    return h(4) < 0.5 && !POP_PUBLIC.has(id) ? `${POP_PEOPLE[Math.floor(h(5) * POP_PEOPLE.length)]} ${label}` : `${POP_PLACES[Math.floor(h(6) * POP_PLACES.length)]} ${label}`;
  }
  if (plan.style.storybook) {
    if (id === "knittingWorks") return `${plan.name} Knitting Works`;
    if (isHome(id)) return `${1 + Math.floor(h(3) * 99)} ${STORY_STREETS[Math.floor(h(9) * STORY_STREETS.length)]}`;
    const sn = STORY_NAMES[id], label = (FAC[id] as FacilityDef).label;
    if (sn && h(7) < 0.7) return sn[Math.floor(h(8) * sn.length)];
    if (isRyderFacility(id)) return label;
    return h(4) < 0.5 && !STORY_PUBLIC.has(id) ? `${STORY_PEOPLE[Math.floor(h(5) * STORY_PEOPLE.length)]} ${label}` : `${STORY_PLACES[Math.floor(h(6) * STORY_PLACES.length)]} ${label}`;
  }
  const label = (FAC[id] as FacilityDef).label;
  const jokes = IN_JOKES[id];
  if (jokes && h(1) < 0.12) return jokes[Math.floor(h(2) * jokes.length)];
  if (id === "rentalLot" || id === "ryderWarehouse" || id === "ryderService" || id === "ryderOffice") return label;
  if (id === "residence" || id === "apartment") {
    const num = 100 + wrapIndex(bx, 40) * 100 + Math.floor(h(3) * 40) * 2;
    return `${num} ${streetNameNS(bx + 1)}`;
  }
  if (POSSESSIVE.has(id) && h(4) < 0.5) return `${PEOPLE[Math.floor(h(5) * PEOPLE.length)]} ${label}`;
  return `${PLACES[Math.floor(h(6) * PLACES.length)]} ${label}`;
}

// ---- site layouts ---------------------------------------------------------------------------
// Positions on a block side ("frontage") are in the frame of that side's kerbside goal
// (route.ts blockGoals; `side` indexes it): `a` metres past the goal node's centre in the
// direction of travel (the block spans a in [9, 51]) and `n` metres into the block from its
// edge, the back of the sidewalk. The kerb lane's centre is at n = -4.5, the kerb face at n = -3.
export interface DockLayout {
  kind: "dock"; side: number;
  deep: boolean;        // a yard deep enough for a tractor-trailer (industrial, and stores that take them)
  edge: number;         // n of the dock platform's edge, where a truck's rear stops
  wall: number;         // n of the building wall behind the platform
  a0: number; a1: number;   // the dock building's frontage
  bays: number[];       // door centres (a)
  active: number;       // the bay a tractor-trailer uses (its neighbours stay clear for the swing in)
  activeBox: number;    // the bay a box truck uses (it can be further along: a shorter pull past)
  stair: "left" | "right" | "end";   // the steps up to the platform: beside the bay on either side, or at the platform's end
  look: number;         // a per-site random for the dock's dressing (doors, shelters, clutter)
}
// Where the steps are for a truck at bay a, as an offset in a from the bay (negative: to the
// truck's left as it stands in the bay, which is the driver's side).
// (At the platform's end only where that is DOCK_STAIR or more from the bay, clear of the truck
// standing in it; else beside the bay on the other side.)
export function dockStair(L: DockLayout, a: number): number {
  const left = a - DOCK_STAIR - 0.6 > L.a0 ? -DOCK_STAIR : DOCK_STAIR, right = a + DOCK_STAIR + 0.6 < L.a1 ? DOCK_STAIR : -DOCK_STAIR;   // the platform must reach them
  if (L.stair === "left") return left;
  if (L.stair === "right") return right;
  const end = a - L.a0 < L.a1 - a ? L.a0 + 0.8 - a : L.a1 - 0.8 - a;   // the nearer end of the platform
  return Math.abs(end) >= DOCK_STAIR ? end : end < 0 ? right : left;
}
// The dock doors' size at a site (the same at every bay).
export const dockDoorH = (L: DockLayout) => 3.0 + 0.5 * ((L.look * 7.31) % 1);
export const dockDoorW = (L: DockLayout) => (L.bays.length > 1 ? L.bays[1] - L.bays[0] : L.a1 - L.a0) * 0.41;
export const dockBayFor = (L: DockLayout, model: TruckModel) => L.bays[model === "tractor" ? L.active : L.activeBox];
// The bays trucks use at a dock (a shallow one never sees a tractor-trailer).
export const dockUsedBays = (L: DockLayout) => L.deep && L.active !== L.activeBox ? [L.active, L.activeBox] : [L.activeBox];
export interface LotLayout { kind: "lot"; side: number; stalls: { a: number; model: TruckModel | null }[]; tractorA: number }
interface KerbLayout { kind: "kerb" }
// A park facility has no building to deliver to, so it gets a small structure of its own on one
// side, beside the park's entrance path, with a door at frontage `a` (see city.ts buildStand);
// trucks stop on that side. An industrial yard's warehouse is set back behind its yard, so every
// industrial kerb facility (a Ryder service bay, a lumber yard...) gets a shipping container at
// the kerb the same way.
export type StandKind = "farmStand" | "pottingShed" | "salesHut" | "ticketBooth" | "baitShack" | "pavilion" | "container";
// `forklift`: a flatbed's forklift drives out of it and parks inside, so it's deeper: a container
// stands end-on to the street, its cargo doors facing the kerb, in a deeper gap before the
// warehouse; a park's building goes further back.
export interface StandLayout { kind: "stand"; side: number; a: number; stand: StandKind; look: number; forklift: boolean }
// A parking garage with a rooftop stop (garage.ts): trucks come along `side`, drive up onto its
// roof and leave down its far ramp.
export interface GarageLayout { kind: "garage"; side: number }
// A freeway's off-ramp, spiralling down in the block beside it (interchange.ts): no facility.
export interface InterchangeLayout { kind: "interchange"; side: number }
export type SiteLayout = DockLayout | LotLayout | KerbLayout | StandLayout | GarageLayout | InterchangeLayout;
const STANDS: Partial<Record<FacilityId, StandKind>> = {
  farm: "farmStand", farmCoop: "farmStand", greenhouse: "pottingShed", treeFarm: "pottingShed",
  pumpkinPatch: "salesHut", treeLot: "salesHut", countyFair: "ticketBooth", pettingZoo: "ticketBooth",
  marina: "baitShack", boatyard: "baitShack", weddingVenue: "pavilion",
};
export const STAND_DOOR_A = 25;   // the door's frontage: near where a kerb stop leaves the truck's back

export const DOCK_PLATFORM = 1.25;   // dock height: a trailer's floor
export const DOCK_DEPTH = 2;         // platform depth in front of the doors
const DOCK_STAIR = 2.9;       // stairs up to the platform, this far to the truck's left of the bay
export const LOT_STALL_REAR = 15;    // n of the parked trucks' rears in a rental lot (noses to the street)
export const LOT_TRACTOR_N = 33;     // n of the tractor-trailer parked along the back of the lot
const FLEET: TruckModel[] = ["box16", "box26", "box26", "reefer", "flatbed", "box16", "box26"];

// The face a city's works fronts, and how far along it the grid's 60 m frame starts (citygraph.ts
// CBlock.anchor): its block's anchor, or for one of the grid's square blocks (the pop-up city's box
// works) its site's side framed as an anchor would be. Null when the city has no works.
export function worksAnchor(plan: CityPlan): { face: number; delta: number } | null {
  if (plan.worksBlock < 0) return null;
  const G = plan.graph, B = G.blocks[plan.worksBlock];
  if (B.anchor) return B.anchor;
  const L = siteLayout(plan, B.kx, B.kz), f = B.sides["side" in L ? L.side : 0];
  return { face: f, delta: (G.faceA0(f) + G.faceA1(f)) / 2 - 30 };
}
export function siteLayout(plan: CityPlan, bx: number, bz: number): SiteLayout {
  if (plan.interchangeAt(bx, bz)) return { kind: "interchange", side: plan.interchange!.side };
  // A block not of the old grid's shape is lotted (city.ts buildLots): its facility is at the
  // kerb, unless the grid's square block fits against one of its faces (its anchor), where a
  // site laid out for the grid's block goes, on that side.
  // (Never on the far side of a one-way street, whose kerb the truck can't drive along: the next
  // side round instead, or, anchored there, at the kerb.)
  const blk = plan.blockOf(bx, bz), G = plan.graph, anchored = !!blk && !blk.square && !!blk.anchor;
  if (blk && (!blk.square || plan.style.storybook || plan.style.victorian || plan.style.sketch) && (!anchored || !G.drivable(blk.anchor!.face))) return { kind: "kerb" };   // (the storybook city's blocks are all lotted: city.ts buildBlockPart)
  const fac = facilityAt(plan, bx, bz);
  // (In the Victorian city every facility but the brewery is at the kerb: it has no modern yards,
  // garages, stands or rental lots. So it is in the storybook city, but for the knitting works.)
  if (plan.style.victorian && fac !== "steamBrewery") return { kind: "kerb" };
  if (plan.style.storybook && fac !== "knittingWorks") return { kind: "kerb" };
  if (plan.style.sketch && fac !== "printingWorks") return { kind: "kerb" };
  // (The pop-up city's blocks are panels that fold: every facility is at the kerb but its box works,
  // which has the grid block's dock.)
  if (plan.style.popup && fac !== "boxWorks") return { kind: "kerb" };
  const h = (salt: number) => hash2(bx, bz, plan.seed, salt);
  let side = anchored ? blk!.sides.indexOf(blk!.anchor!.face) : Math.floor(h(0x51de) * 4);
  if (blk && !anchored) for (let k = 0; k < 4 && blk.sides[side] !== undefined && !G.drivable(blk.sides[side]); k++) side = (side + 1) % 4;
  if (fac === "rentalLot") {
    const stalls: LotLayout["stalls"] = [];
    for (let i = 0; i < 6; i++)
      stalls.push({ a: 14.5 + i * 4.2, model: h(0x57a1 + i) < 0.8 ? FLEET[Math.floor(h(0x57b1 + i) * FLEET.length)] : null });
    return { kind: "lot", side, stalls, tractorA: 33 };
  }
  if (!isDock(fac)) {
    const district = plan.district(bx, bz);
    if (district === "industrial") return { kind: "stand", side, a: STAND_DOOR_A, stand: "container", look: h(0x57d), forklift: WIDE_DOOR.has(fac) };
    if ((district === "downtown" || district === "commercial") && h(0x6a7a) < 0.2) return { kind: "garage", side };
    if (district !== "park") return { kind: "kerb" };
    return { kind: "stand", side, a: STAND_DOOR_A, stand: STANDS[fac] ?? "farmStand", look: h(0x57d), forklift: WIDE_DOOR.has(fac) };
  }
  // Stores that take pallets by tractor-trailer have a truck yard as deep as an industrial one.
  // (The knitting works has a shallow van dock with its process laid out beside it: storybook-buildings-town.ts.)
  const deep = fac !== "knittingWorks" && fac !== "steamBrewery" && fac !== "printingWorks" && fac !== "boxWorks" && (plan.district(bx, bz) === "industrial" || fac === "bigBox" || fac === "grocery");
  const edge = deep ? 22.5 : 12;
  const a0 = 11.5, a1 = deep ? 48.5 : 29.5;
  // Bay spacing varies by site: tight van docks to wide truck bays.
  const bayW = [3.4, 3.9, 4.6][Math.floor(h(0xbaa) * 3)];
  const n = Math.max(1, Math.round((a1 - a0) / bayW)), bw = (a1 - a0) / n;
  const bays = Array.from({ length: n }, (_, i) => a0 + (i + 0.5) * bw);
  // Where a truck can use the bay: far enough in to clear the corner, near enough to the start
  // of the block that, pulling past it to reverse in, it stays clear of the next intersection
  // (a tractor-trailer needs much more room than a box truck).
  const pickBay = (hi: number, salt: number) => {
    const ok = bays.map((_, i) => i).filter((i) => bays[i] >= 13 && bays[i] <= hi);
    return ok.length ? ok[Math.floor(h(salt) * ok.length)] : 0;
  };
  const active = pickBay(19, 0xba7), activeBox = pickBay(deep ? 31 : 26, 0xba8);
  const sk = h(0x57a1);
  const stair: DockLayout["stair"] = sk < 0.45 ? "left" : sk < 0.75 ? "right" : "end";
  return { kind: "dock", side, deep, edge, wall: edge + DOCK_DEPTH, a0, a1, bays, active, activeBox, stair, look: h(0x100c) };
}

// Name signs: which facilities get one, and Ryder's own (the logo on a red board).
// Where loads go on and off a flatbed by forklift: the forklift comes out of the front door and
// goes back in through it, so these facilities have wide double service doors (city.ts kerbDoors).
const WIDE_DOOR = new Set<FacilityId>(["lumberYard", "plumbingSupply", "construction", "signShop", "doughnutShop", "sanitationDepot",
  "treeFarm", "treeLot", "boatyard", "marina"]);
// And where loads go in and out on the pallet jack, through the front door with a pallet on its
// forks (not a house: a hot tub delivered there is no less wide for a wide door, and every house
// in town would have one).
let PALLET_DOOR: Set<FacilityId> | null = null;
const palletDoor = (id: FacilityId) => {
  if (!PALLET_DOOR) {
    PALLET_DOOR = new Set();
    for (const c of CARGO) if (c.handling === "palletJack") for (const f of [...c.from, ...c.to]) if (f !== "residence") PALLET_DOOR.add(f);
  }
  return PALLET_DOOR.has(id);
};
export const wideDoor = (id: FacilityId) => WIDE_DOOR.has(id) || palletDoor(id);
export const isRyderFacility = (id: FacilityId) => id === "rentalLot" || id === "ryderWarehouse" || id === "ryderService" || id === "ryderOffice" || id === "sbTruckRoost" || id === "skRyderDepot" || id === "ppRyderDepot";
// Where trucks are swapped: a city's Ryder rental lots, which in a storybook city are its truck
// roosts and in a sketch or pop-up city its Ryder depots.
export const RENTAL_LOTS: FacilityId[] = ["rentalLot", "sbTruckRoost", "skRyderDepot", "ppRyderDepot"];
// Homes, which have no name sign and are named by their address.
export const isHome = (id: FacilityId) => id === "residence" || id === "apartment" || id === "sbPodHouse" || id === "sbTeeterFlats" || id === "skHouse" || id === "skFlats" || id === "ppHouse" || id === "ppFlats";
export const hasSign = (id: FacilityId) => !isHome(id);
