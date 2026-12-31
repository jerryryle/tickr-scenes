// Facilities: every block has one, chosen by its district (weighted, hashed from the seed and
// the block, so it never changes). `dock` facilities have a loading dock on one side of the
// block that trucks reverse into; Ryder rental lots have a lot of parked trucks on one side;
// the rest are kerb stops. siteLayout() is the single description of that street side, read by
// the chunk builder (city.ts) to build it and by the journey to drive to it.
import { hash2 } from "./rng.ts";
import { CARGO } from "./cargo.ts";
import { CURB_H } from "./grid.ts";
import type { TruckModel } from "./truckspec.ts";
import type { CityPlan, District } from "./cityplan.ts";
import type { CityStyle } from "./styles.ts";

export type FacilityId = keyof typeof FAC;
// `whimsy`: one of the whimsy city's own trades, drawn by district only in a whimsy city, where
// no other is drawn (facilityAt).
export interface FacilityDef { label: string; w: Partial<Record<District, number>>; dock?: boolean; whimsy?: true; ink?: true; pop?: true; fair?: true; scifi?: true; clay?: true; surreal?: true }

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
  // The whimsy city's knitting works (one to a whimsy city: CityPlan.worksBlock) is never drawn by district.
  knittingWorks: { label: "Knitting Works", w: {}, dock: true },
  // The Victorian city's steam brewery (one to a Victorian city: CityPlan.worksBlock) is never drawn by district.
  steamBrewery: { label: "Steam Brewery", w: {}, dock: true },
  // The sketch city's printing works (one to a sketch city: CityPlan.worksBlock) is never drawn by district.
  printingWorks: { label: "Printing Works", w: {}, dock: true },
  // The pop-up city's box works (one to a pop-up city: CityPlan.worksBlock) is never drawn by district.
  boxWorks: { label: "Box Works", w: {}, dock: true },
  // The fair town's fairground (one to a fair town: CityPlan.worksBlock) is never drawn by district.
  fairground: { label: "Fairground", w: {}, dock: true },
  // The clay town's Kiln (one to a town: CityPlan.worksBlock), on its green, is never drawn by district.
  kdKiln: { label: "Kiln", w: {} },
  // Overpost's Grand Sorting Hall (one to the city: CityPlan.worksBlock) is never drawn by district.
  poSortingHall: { label: "Grand Sorting Hall", w: {}, dock: true },
  // Otherwise's afternoon depot (one to the city: CityPlan.worksBlock) is never drawn by district.
  owAfternoons: { label: "Afternoon Depot", w: {}, dock: true },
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
  // The whimsy city's trades (docs/long-day-cities.md, "The whimsy city's trades"). A
  // whimsy city has these and its knitting works, and no others; each has its emblem over its
  // front door (whimsy-trades.ts).
  whGumdropMill: { label: "Gumdrop Mill", w: { industrial: 3 }, whimsy: true },
  whFizzWorks: { label: "Fizzy-Pop Works", w: { industrial: 3 }, whimsy: true },
  whSpinnery: { label: "Yarn Spinnery", w: { industrial: 2.5 }, whimsy: true },
  whSpringWorks: { label: "Spring & Sprocket Works", w: { industrial: 2.5 }, whimsy: true },
  whBubbleWorks: { label: "Bubble Blowery", w: { industrial: 2 }, whimsy: true },
  whJammery: { label: "Snorkberry Jammery", w: { industrial: 2, commercial: 0.4 }, whimsy: true },
  whRainbowRefinery: { label: "Rainbow Refinery", w: { industrial: 1.5 }, whimsy: true },
  whClockery: { label: "Tick-Tock Clockery", w: { industrial: 1.2, commercial: 0.8 }, whimsy: true },
  whTruckRoost: { label: "Ryder Truck Roost", w: { industrial: 2.5 }, whimsy: true },
  whCloudLaundry: { label: "Cloud Laundry", w: { industrial: 1, commercial: 1.2 }, whimsy: true },
  whHatStacker: { label: "Hat Stacker", w: { commercial: 2 }, whimsy: true },
  whSweetShop: { label: "Sweet Shoppe", w: { commercial: 2.5 }, whimsy: true },
  whToyShop: { label: "Whirligig Toys", w: { commercial: 2 }, whimsy: true },
  whGadgetry: { label: "Gizmos & Gadgetry", w: { commercial: 2 }, whimsy: true },
  whBakery: { label: "Bun Bakery", w: { commercial: 2.5, residential: 0.4 }, whimsy: true },
  whTeaHouse: { label: "Tea House", w: { commercial: 2, downtown: 1 }, whimsy: true },
  whNoodlery: { label: "Noodle Nook", w: { commercial: 2, downtown: 1 }, whimsy: true },
  whFizzParlour: { label: "Fizz Parlour", w: { commercial: 2, downtown: 0.8 }, whimsy: true },
  whScarfShop: { label: "Scarves for All Weathers", w: { commercial: 1.5 }, whimsy: true },
  whSnoozery: { label: "Snooze Shop", w: { commercial: 1.2 }, whimsy: true },
  whPartyShop: { label: "Hullabaloo Party Shop", w: { commercial: 1.2 }, whimsy: true },
  whScoopery: { label: "Scoop-de-Loop", w: { commercial: 1.2 }, whimsy: true },
  whCornerNook: { label: "Pickle & Fizz", w: { commercial: 2, residential: 0.8 }, whimsy: true },
  whEmporium: { label: "Thingamajiggery", w: { commercial: 3 }, whimsy: true },
  whTinklery: { label: "Tinklebox Maker", w: { commercial: 1 }, whimsy: true },
  whDoodads: { label: "Department of Doodads", w: { downtown: 4, commercial: 1 }, whimsy: true },
  whTippyTower: { label: "Tippy Tower", w: { downtown: 4 }, whimsy: true },
  whUpsideInn: { label: "Upside Inn", w: { downtown: 3 }, whimsy: true },
  whPlayhouse: { label: "Playhouse", w: { downtown: 1.2, commercial: 0.3 }, whimsy: true },
  whMuseum: { label: "Museum of Mismatched Mittens", w: { downtown: 1 }, whimsy: true },
  whPodHouse: { label: "Pod House", w: { residential: 12 }, whimsy: true },
  whTeeterFlats: { label: "Teetering Flats", w: { residential: 4 }, whimsy: true },
  whSchool: { label: "School", w: { residential: 1.2 }, whimsy: true },
  whTrufflunkGrove: { label: "Trufflunk Grove", w: { park: 1.5 }, whimsy: true },
  whSnorkberryPatch: { label: "Snorkberry Patch", w: { park: 1.5 }, whimsy: true },
  whKiteMeadow: { label: "Kite Meadow", w: { park: 1 }, whimsy: true },
  whGazebo: { label: "Jubilee Gazebo", w: { park: 1 }, whimsy: true },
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
  // The fair town's trades (docs/long-day-cities.md, "The fair town's trades"): the world of tomorrow
  // as the fair showed it, its robots, kitchens, plastics and television, and the town's everyday
  // shops in their space-age dress. A fair town has these and its fairground, and no others.
  frRobotWorks: { label: "Robot Works", w: { industrial: 2 }, dock: true, fair: true },
  frKitchenWorks: { label: "Atomic Kitchen Works", w: { industrial: 2 }, dock: true, fair: true },
  frPlasticsPlant: { label: "Plastics Plant", w: { industrial: 2 }, dock: true, fair: true },
  frTelevisionCo: { label: "Colour Television Co.", w: { industrial: 2 }, dock: true, fair: true },
  frRocketWorks: { label: "Model Rocket Works", w: { industrial: 1.5 }, fair: true },
  frMonorailYard: { label: "Monorail Yard", w: { industrial: 1 }, fair: true },
  frRyderDepot: { label: "Ryder Depot", w: { industrial: 2.5 }, fair: true },
  frAutomat: { label: "Automat", w: { commercial: 2.5, downtown: 1 }, fair: true },
  frSaucerDiner: { label: "Saucer Diner", w: { commercial: 2, residential: 0.3 }, fair: true },
  frHiFiShop: { label: "Hi-Fi & Record Shop", w: { commercial: 2, downtown: 1 }, fair: true },
  frFurnitureShowroom: { label: "Modern Furniture Showroom", w: { commercial: 1.5, downtown: 1 }, fair: true },
  frSouvenirShop: { label: "Souvenir Shop", w: { commercial: 1.5, downtown: 2 }, fair: true },
  frPicturephone: { label: "Picturephone Office", w: { downtown: 2, commercial: 0.5 }, fair: true },
  frSupermarket: { label: "Supermarket", w: { commercial: 2.5, residential: 0.8 }, fair: true },
  frPavilion: { label: "Exhibition Pavilion", w: { downtown: 2.5 }, fair: true },
  frHouse: { label: "House", w: { residential: 12 }, fair: true },
  frApartments: { label: "Apartments", w: { residential: 4, downtown: 1.5 }, fair: true },
  frFountainCourt: { label: "Fountain Court", w: { park: 1.5 }, fair: true },
  frSculptureGarden: { label: "Sculpture Garden", w: { park: 1 }, fair: true },
  frBandshell: { label: "Bandshell", w: { park: 1 }, fair: true },
  // Overpost's trades (docs/long-day-cities.md, "Its trades and goods"): tubes, hover vans, weather and paperwork. A flown city of the
  // style has these and its sorting hall, and no others.
  poTubeFitters: { label: "Tube Fitters", w: { industrial: 2.5 }, scifi: true },
  poBellows: { label: "Air Merchant", w: { industrial: 2 }, scifi: true },
  poNoodleMain: { label: "Noodle Main", w: { industrial: 2 }, scifi: true },
  poWeather: { label: "Weather Office", w: { industrial: 2 }, scifi: true },
  poHoverRepair: { label: "Hover Repairs", w: { industrial: 2, commercial: 0.5 }, scifi: true },
  poBillboards: { label: "Billboard Works", w: { industrial: 2 }, scifi: true },
  poLasers: { label: "Refusal Lasers", w: { industrial: 1.5 }, scifi: true },
  poMoonDock: { label: "Moon Lift Landing", w: { industrial: 1 }, scifi: true },
  poRyderDepot: { label: "Ryder Depot", w: { industrial: 2.5 }, scifi: true },
  poRobotTailor: { label: "Robot Tailor", w: { commercial: 2 }, scifi: true },
  poLadders: { label: "Ladder Shop", w: { commercial: 1.5 }, scifi: true },
  poGrocer: { label: "Off-World Grocer", w: { commercial: 2.5, residential: 0.5 }, scifi: true },
  poNursery: { label: "Tree Nursery", w: { commercial: 1.5 }, scifi: true },
  poHaberdasher: { label: "Gravity Shop", w: { commercial: 2 }, scifi: true },
  poDoorShop: { label: "Airlock Shop", w: { commercial: 1.5 }, scifi: true },
  poFurniture: { label: "Hover Furniture", w: { commercial: 1.5 }, scifi: true },
  poLampShop: { label: "Lamp Shop", w: { commercial: 1.5 }, scifi: true },
  poBoxShop: { label: "Box Shop", w: { commercial: 2 }, scifi: true },
  poLaundry: { label: "Updraught Laundry", w: { commercial: 1.5, residential: 0.4 }, scifi: true },
  poCafe: { label: "Tea Lounge", w: { commercial: 2, downtown: 1, residential: 0.4 }, scifi: true },
  poHotel: { label: "Berth Hotel", w: { downtown: 2, commercial: 0.5 }, scifi: true },
  poReturned: { label: "Returned Persons Office", w: { downtown: 2 }, scifi: true },
  poWordOffice: { label: "Word Office", w: { downtown: 1.5 }, scifi: true },
  poTownHall: { label: "Town Hall Annexe", w: { downtown: 1.5 }, scifi: true },
  poCourt: { label: "Billboard Court", w: { downtown: 1.5 }, scifi: true },
  poLibrary: { label: "Library", w: { downtown: 1.5 }, scifi: true },
  poRobotHospital: { label: "Robot Hospital", w: { downtown: 1, commercial: 0.5 }, scifi: true },
  poHouse: { label: "House", w: { residential: 8 }, scifi: true },
  poFlats: { label: "Flats", w: { residential: 8, downtown: 1.5 }, scifi: true },
  poAllotments: { label: "Tethered Allotments", w: { park: 1.5 }, scifi: true },
  poRoofGarden: { label: "Roof Garden", w: { park: 1.5 }, scifi: true },
  poFirstDoorstep: { label: "First Doorstep", w: { park: 1 }, scifi: true },
  // Otherwise's trades (docs/long-day-cities.md, "Its trades and goods"). Each kind of shop, and each kind of home, is in one of its
  // quarters alone (tools/otherwisetown.ts), so that a load made in one quarter is wanted in another. Otherwise has these and its
  // afternoon depot, and no others.
  owGasworks: { label: "Gasworks", w: { industrial: 2 }, surreal: true },
  owClothHall: { label: "Cloth Warehouse", w: { industrial: 2 }, surreal: true },
  owLoafWorks: { label: "Bread Works", w: { industrial: 2 }, surreal: true },
  owPropMaker: { label: "Prop Maker", w: { industrial: 2 }, surreal: true },
  owClockYard: { label: "Clock Works", w: { industrial: 2 }, surreal: true },
  owRyderDepot: { label: "Ryder Depot", w: { industrial: 1.5 }, surreal: true },
  owInsurer: { label: "Insurance Office", w: { downtown: 2.5 }, surreal: true },
  owStairOffice: { label: "Stair Inspectorate", w: { downtown: 1.5 }, surreal: true },
  owRates: { label: "Rates Office", w: { downtown: 1.5 }, surreal: true },
  owSurvey: { label: "Survey Office", w: { downtown: 1.5 }, surreal: true },
  owAwards: { label: "Hall of Awards", w: { downtown: 1 }, surreal: true },
  owHotel: { label: "Hotel", w: { downtown: 2 }, surreal: true },
  owBaker: { label: "Baker", w: { commercial: 2 }, surreal: true },
  owHatter: { label: "Hatter", w: { commercial: 2 }, surreal: true },
  owGlazier: { label: "Glazier", w: { commercial: 2 }, surreal: true },
  owIronmonger: { label: "Ironmonger", w: { commercial: 2 }, surreal: true },
  owGrocer: { label: "Grocer", w: { commercial: 2 }, surreal: true },
  owFramer: { label: "Picture Framer", w: { commercial: 2 }, surreal: true },
  owClockmender: { label: "Clockmender", w: { commercial: 2 }, surreal: true },
  owUmbrellas: { label: "Umbrella Maker", w: { commercial: 2 }, surreal: true },
  owKeyCutter: { label: "Key Cutter", w: { commercial: 2 }, surreal: true },
  owTeaRoom: { label: "Tea Room", w: { commercial: 1.5 }, surreal: true },
  owNearHouse: { label: "House", w: { residential: 4 }, surreal: true },
  owNearFlats: { label: "Flats", w: { residential: 1 }, surreal: true },
  owFarHouse: { label: "House", w: { residential: 4 }, surreal: true },
  owFarFlats: { label: "Flats", w: { residential: 1 }, surreal: true },
  owLowHouse: { label: "House", w: { residential: 4 }, surreal: true },
  owLowFlats: { label: "Flats", w: { residential: 1 }, surreal: true },
  owClockGarden: { label: "Clock Garden", w: { park: 1 }, surreal: true },
  owCrease: { label: "Fold in the Drawing", w: { park: 1.5 }, surreal: true },
  // Kneadham's trades (docs/histories/kneadham.md): works that squeeze, roll and cut clay, shops that sell what is made of it, and
  // the Kiln, which bakes its doorsteps. The clay town has these and the Kiln, and no others.
  kdPressWorks: { label: "Press Works", w: { industrial: 2 }, clay: true },
  kdExtruder: { label: "Extruding Company", w: { industrial: 2 }, clay: true },
  kdRollingMill: { label: "Rolling Mill", w: { industrial: 1.5 }, clay: true },
  kdSlipYard: { label: "Slip Yard", w: { industrial: 2 }, clay: true },
  kdCutterWorks: { label: "Biscuit Cutter Works", w: { industrial: 1.5 }, clay: true },
  kdWedgeYard: { label: "Wedging Yard", w: { industrial: 1 }, clay: true },
  kdRyderDepot: { label: "Ryder Depot", w: { industrial: 2.5 }, clay: true },
  kdBakery: { label: "Bakery", w: { commercial: 2, residential: 0.4 }, clay: true },
  kdCafe: { label: "Teapot Cafe", w: { commercial: 2, downtown: 1, residential: 0.3 }, clay: true },
  kdGrocer: { label: "Grocer", w: { commercial: 2.5, residential: 0.6 }, clay: true },
  kdButtonShop: { label: "Button Shop", w: { commercial: 1.5 }, clay: true },
  kdPotShop: { label: "Pot Shop", w: { commercial: 2, downtown: 0.5 }, clay: true },
  kdEyeShop: { label: "Eye Shop", w: { commercial: 1.5, downtown: 0.5 }, clay: true },
  kdRockShop: { label: "Seaside Rock Shop", w: { commercial: 1.5 }, clay: true },
  kdHatShop: { label: "Hat Moulder", w: { commercial: 1.5, downtown: 0.5 }, clay: true },
  kdDampLaundry: { label: "Damp Laundry", w: { commercial: 1.5, residential: 0.3 }, clay: true },
  kdToolShop: { label: "Tool Shop", w: { commercial: 1.5 }, clay: true },
  kdTownHall: { label: "Town Hall", w: { downtown: 1.5 }, clay: true },
  kdPictureHouse: { label: "Picture House", w: { downtown: 1.5 }, clay: true },
  kdHotel: { label: "Cushion Hotel", w: { downtown: 2, commercial: 0.4 }, clay: true },
  kdMuseum: { label: "Museum of Thumbs", w: { downtown: 1.5 }, clay: true },
  kdStraightening: { label: "Straightening Parlour", w: { downtown: 1.5, commercial: 0.5 }, clay: true },
  kdColourOffice: { label: "Colour Office", w: { downtown: 1 }, clay: true },
  kdHouse: { label: "House", w: { residential: 12 }, clay: true },
  kdFlats: { label: "Flats", w: { residential: 4, downtown: 1.5 }, clay: true },
  kdSchool: { label: "School of Modelling", w: { residential: 0.8 }, clay: true },
  kdAllotments: { label: "Clay Allotments", w: { park: 1.5 }, clay: true },
  kdThumbGreen: { label: "Thumb Green", w: { park: 1.5 }, clay: true },
  kdSculptureGarden: { label: "Sculpture Garden", w: { park: 1 }, clay: true },
} satisfies Record<string, FacilityDef>;

const FAC_IDS = Object.keys(FAC) as FacilityId[];
export const isWhimsyFacility = (id: FacilityId) => (FAC[id] as FacilityDef).whimsy === true;
export const isInkFacility = (id: FacilityId) => (FAC[id] as FacilityDef).ink === true;
export const isPopFacility = (id: FacilityId) => (FAC[id] as FacilityDef).pop === true;
export const isFairFacility = (id: FacilityId) => (FAC[id] as FacilityDef).fair === true;
export const isScifiFacility = (id: FacilityId) => (FAC[id] as FacilityDef).scifi === true;
export const isClayFacility = (id: FacilityId) => (FAC[id] as FacilityDef).clay === true;
export const isSurrealFacility = (id: FacilityId) => (FAC[id] as FacilityDef).surreal === true;
// Which town a facility belongs to: the whimsy city's own trades, the sketch city's, the pop-up
// city's, the fair town's, Overpost's, the clay town's, Otherwise's, or every other city's.
export type FacilityTown = "whimsy" | "ink" | "pop" | "fair" | "scifi" | "clay" | "surreal" | "modern";
const townOf = (id: FacilityId): FacilityTown => (isWhimsyFacility(id) ? "whimsy" : isInkFacility(id) ? "ink" : isPopFacility(id) ? "pop" : isFairFacility(id) ? "fair" : isScifiFacility(id) ? "scifi" : isClayFacility(id) ? "clay" : isSurrealFacility(id) ? "surreal" : "modern");
export const townOfStyle = (s: CityStyle): FacilityTown => s.theme?.town ?? "modern";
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
const BY_DISTRICT: Record<FacilityTown, DistrictDraw> = { modern: drawTable("modern"), whimsy: drawTable("whimsy"), ink: drawTable("ink"), pop: drawTable("pop"), fair: drawTable("fair"), scifi: drawTable("scifi"), clay: drawTable("clay"), surreal: drawTable("surreal") };

// Whether block bx,bz is one of a Main Street town's squares, a lawn round the courthouse. A city
// that lists its contents has one where they list it; by the rules, a square is a downtown block near
// the middle of a town in a style with them (styles.ts townSquare) whose site is at the kerb
// (city.ts draws it). A square has no building to deliver to, so it holds no stop (holdsNoStop).
export function onTownSquare(plan: CityPlan, bx: number, bz: number): boolean {
  if (!plan.style.townSquare) return false;
  if (plan.contents) { const B = plan.blockOf(bx, bz); return !!B && !!plan.contents.blocks.get(B.id)?.some((r) => r.k === "townSquare"); }
  if (plan.district(bx, bz) !== "downtown" || plan.coreDistance(bx, bz) >= 0.8) return false;
  const k = siteLayout(plan, bx, bz).kind;
  return k !== "garage" && k !== "dock" && k !== "lot";
}
// Whether block bx,bz holds no stop, having no building to deliver to: the town's plaza, a Main
// Street town's square, a hill town's sloped block with no lots, as one a weir runs down, or a block
// whose listed contents build nothing, as a small traffic island that only paving fits (journey.ts
// deliverable; test/doors.ts asks every other block for a door).
const BARE_RECIPES = new Set(["ground", "lamp", "tree"]);
export function holdsNoStop(plan: CityPlan, bx: number, bz: number): boolean {
  const B = plan.blockOf(bx, bz);
  if (!B || B.id === plan.plaza || onTownSquare(plan, bx, bz) || plan.fileLots(B.id)?.length === 0) return !!B;
  const rs = plan.contents?.blocks.get(B.id);
  return !!rs && rs.every((r) => BARE_RECIPES.has(r.k));
}
// Whether block bx,bz is a park with no building, as every park in Kneadham and Otherwise is, and Storybrook's Bandstand and Boating Pond
// (a pop-up block whose centre is a park lays out park lots in its rows, and one the brook crosses names them, "g"): a stop there leaves its
// load on the pavement, since no door faces the street (test/doors.ts asks every other site for one).
export function doorlessPark(plan: CityPlan, bx: number, bz: number): boolean {
  const B = plan.blockOf(bx, bz), rs = B ? plan.contents?.blocks.get(B.id) : undefined;
  if (B?.park && plan.style.id === "surreal") return true;
  if (plan.style.theme?.id === "putty") return plan.district(bx, bz) === "park";   // (no park in Kneadham has a building)
  return !!rs && rs.some((r) => r.k === "ppBlock" && (r.centre === "park" || /^[g,]+[|]/.test((r.lots as string) ?? "")));
}
export function facilityAt(plan: CityPlan, bx: number, bz: number): FacilityId {
  const own = plan.fileFacility(bx, bz);
  if (own) return own;
  const T = plan.style.theme;
  if (T && plan.worksBlock >= 0 && plan.blockOf(bx, bz)?.id === plan.worksBlock) return T.landmark;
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

export function facilityName(plan: CityPlan, id: FacilityId, bx: number, bz: number): string {
  const h = (salt: number) => hash2(bx, bz, plan.seed, salt);
  const T = plan.style.theme;
  if (T) {
    const N = T.names;
    if (id === T.landmark) return `${plan.name} ${N.works}`;
    if (isHome(id)) return `${N.house[0] + Math.floor(h(3) * N.house[1])} ${N.streets[Math.floor(h(9) * N.streets.length)]}`;
    const own = N.own[id];
    if (own && h(7) < N.ownOdds) return own[Math.floor(h(8) * own.length)];
    // (Ryder's own premises go by the firm's name alone; a public body or a market takes its place's.)
    const label = N.label?.[id] ?? (FAC[id] as FacilityDef).label;
    if (isRyderFacility(id)) return label;
    return h(4) < 0.5 && !N.public.has(id) ? `${N.people[Math.floor(h(5) * N.people.length)]} ${label}` : `${N.places[Math.floor(h(6) * N.places.length)]} ${label}`;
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
// A dock's name sign: the middle of its lettering in the site's frame, `y` over the dock's ground, and
// its size. docksite.ts draws the sign there (popup-landmark-box-works.ts the box works'), and the
// camera frames it (journey.ts DockPlan.sign). A landmark's is on its own building, a deep dock's
// over its doors and a shallow one's on the store beside it. (The brewery's is the board over its
// doors. Its name is also painted high on the brewhouse.)
export interface DockSign { a: number; n: number; y: number; w: number; h: number }
export function dockSign(L: DockLayout, fac: FacilityId): DockSign {
  const mid = (L.a0 + L.a1) / 2, head = DOCK_PLATFORM + dockDoorH(L);   // (head: the doors' tops)
  switch (fac) {
    case "fairground": return { a: Math.min(Math.max(L.bays[dockUsedBays(L)[0]], L.a0 + 4.6), L.a1 - 4.6), n: L.wall - 0.13, y: head + 1.4, w: 9.6, h: 1.2 };   // (over the door, kept on the podium's front)
    case "printingWorks": return { a: mid, n: L.wall - 0.13, y: 9.4, w: L.a1 - L.a0 - 3.6, h: 1.04 };   // (on the hall's front, under the gable)
    case "knittingWorks": return { a: mid, n: L.wall + 0.17, y: 13, w: 9.2, h: 1.15 };   // (on the hall's gable, under the barrel roof's front)
    case "steamBrewery": return { a: mid, n: L.wall - 0.23, y: head + 1.4, w: 7.6, h: 0.95 };   // (It hangs in front of the pilasters and the stone band, which stand out up to 0.16 from the wall, and above the lamps.)
    case "poSortingHall": return { a: mid, n: L.wall - 1.02, y: 10.75, w: 13.6, h: 1.7 };   // (standing on the ledge over its doors)
    case "owAfternoons": return { a: mid, n: L.edge - 0.62, y: DOCK_PLATFORM + 5.35, w: L.a1 - L.a0 - 4, h: 1.1 };   // (standing on the front edge of the canopy, whose brackets and lamps would hide it on the wall)
    case "boxWorks": return { a: mid, n: L.wall - 0.15, y: head + 1.6, w: 9.1, h: 1.04 };   // (over the roof, on its sticks)
  }
  return L.deep ? { a: 30, n: L.wall - 0.13, y: DOCK_PLATFORM + 5.7, w: 9.6, h: 1.2 } : { a: 39, n: 1.87, y: CURB_H + 5.5, w: 9.2, h: 1.15 };
}
export interface LotLayout { kind: "lot"; side: number; stalls: { a: number; model: TruckModel | null }[]; tractorA: number }
interface KerbLayout { kind: "kerb" }
// A park facility has no building to deliver to, so it gets a small structure of its own on one
// side, beside the park's entrance path, with a door at frontage `a` (see districts.ts buildStand);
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
export const END_ON_HALF = 1.22;   // half the end-on container's width in a forklift dock's yard (citykit.ts; crew.ts stackPlan keeps the stack clear of it)
const DOCK_STAIR = 2.9;       // stairs up to the platform, this far to the truck's left of the bay
export const LOT_STALL_REAR = 15;    // n of the parked trucks' rears in a rental lot (noses to the street)
export const LOT_TRACTOR_N = 33;     // n of the tractor-trailer parked along the back of the lot
const FLEET: TruckModel[] = ["box16", "box26", "box26", "reefer", "flatbed", "box16", "box26"];

// The face a city's works fronts, and how far along it the grid's 60 m frame starts (citygraph.ts
// CBlock.anchor): its block's anchor, or for one of the grid's square blocks (the pop-up city's box
// works) its site's side framed as an anchor would be. Null when the city has no works.
// A theme's works site in a plan: its dock's layout and the map from the site's (a, n) to the
// world's (x, z). None where the plan's works is not theme `theme`'s or stands on no square block's
// anchor.
export function worksSite(plan: CityPlan, theme: string, layout: (bx: number, bz: number) => DockLayout | null): { L: DockLayout; P: (a: number, n: number) => [number, number] } | null {
  if (plan.worksBlock < 0 || plan.style.theme?.id !== theme) return null;
  const G = plan.graph, B = G.blocks[plan.worksBlock], L = layout(B.kx, B.kz);
  if (!L || !B.anchor) return null;
  const { face, delta } = B.anchor;
  return { L, P: (a, n) => { const p = G.facePt(face, a + delta, n); return [p.x, p.z]; } };
}
export function worksAnchor(plan: CityPlan): { face: number; delta: number } | null {
  if (plan.worksBlock < 0) return null;
  const G = plan.graph, B = G.blocks[plan.worksBlock];
  if (B.anchor) return B.anchor;
  const L = siteLayout(plan, B.kx, B.kz), f = B.sides["side" in L ? L.side : 0];
  return { face: f, delta: (G.faceA0(f) + G.faceA1(f)) / 2 - 30 };
}
export function siteLayout(plan: CityPlan, bx: number, bz: number): SiteLayout {
  if (plan.interchangeAt(bx, bz)) return { kind: "interchange", side: plan.interchange!.side };
  // A block not of the old grid's shape is lotted (tools/ruleblocks.ts buildLots): its facility is at the
  // kerb, unless the grid's square block fits against one of its faces (its anchor), where a
  // site laid out for the grid's block goes, on that side.
  // A hand-shaped block (its file lists its lots: a hill town's tier block) is always at the kerb.
  // (Never on the far side of a one-way street, whose kerb the truck can't drive along: the next
  // side round instead, or, anchored there, at the kerb.)
  const blk = plan.blockOf(bx, bz), G = plan.graph, anchored = !!blk && !blk.square && !!blk.anchor;
  if (blk && plan.fileLots(blk.id)) return { kind: "kerb" };
  if (blk && (!blk.square || (plan.style.theme && !plan.style.theme.squareWorks)) && (!anchored || !G.drivable(blk.anchor!.face))) return { kind: "kerb" };   // (a themed city's are at the kerb but for a works on a square block: CityTheme.squareWorks)
  const fac = facilityAt(plan, bx, bz);
  // (In a themed city every facility but its works is at the kerb. The Victorian city has no modern
  // yards, garages, stands or rental lots, nor have the whimsy and sketch cities; the pop-up
  // city's blocks are panels that fold, and its box works has the grid block's dock.)
  if (plan.style.theme && fac !== plan.style.theme.landmark) return { kind: "kerb" };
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
  // (The towns' landmarks have shallow van docks with their works laid out beside them: the knitting
  // works, the brewery, the printing works, the box works and the fairground.)
  const deep = fac !== "knittingWorks" && fac !== "steamBrewery" && fac !== "printingWorks" && fac !== "boxWorks" && fac !== "fairground" && fac !== "poSortingHall" && fac !== "owAfternoons" && (plan.district(bx, bz) === "industrial" || fac === "bigBox" || fac === "grocery");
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
export const isRyderFacility = (id: FacilityId) => id === "rentalLot" || id === "ryderWarehouse" || id === "ryderService" || id === "ryderOffice" || id === "whTruckRoost" || id === "skRyderDepot" || id === "ppRyderDepot" || id === "frRyderDepot" || id === "poRyderDepot" || id === "kdRyderDepot" || id === "owRyderDepot";
// Where trucks are swapped: a city's Ryder rental lots, which in a whimsy city are its truck
// roosts and in every other themed city its Ryder depots.
export const RENTAL_LOTS: FacilityId[] = ["rentalLot", "whTruckRoost", "skRyderDepot", "ppRyderDepot", "frRyderDepot", "poRyderDepot", "kdRyderDepot", "owRyderDepot"];
// Homes, which have no name sign and are named by their address.
export const isHome = (id: FacilityId) => id === "residence" || id === "apartment" || id === "whPodHouse" || id === "whTeeterFlats" || id === "skHouse" || id === "skFlats" || id === "ppHouse" || id === "ppFlats" || id === "frHouse" || id === "frApartments" || id === "poHouse" || id === "poFlats"
  || id === "kdHouse" || id === "kdFlats" || id === "owNearHouse" || id === "owNearFlats" || id === "owFarHouse" || id === "owFarFlats" || id === "owLowHouse" || id === "owLowFlats";
export const hasSign = (id: FacilityId) => !isHome(id);
// The parking garage site's fixed spots (garage.ts draws the garage, route.ts drives it). The way
// in starts at the kerb lane GARAGE_IN_A along the frontage; the truck stops on the roof at
// GARAGE_STOP (rear axle), and the receiver's door is GARAGE_DOOR (frontage a, n), facing it.
export const GARAGE_IN_A = 12;
export const GARAGE_STOP: [number, number] = [29, 36];
export const GARAGE_DOOR: [number, number] = [32.5, 40.2];
export const GARAGE_DRIVE: [number, number] = [13, 50];   // the kerb cut along the frontage (no furniture)
