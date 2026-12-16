// The viewer's presets for the whimsy subjects (tools/view/whimsy.ts): each a name and its shot lines
// (tools/view/spec.ts). Each preset named after an old test scene shows what that scene showed. It
// imports nothing, so tools/viewplan.ts can read it without rendering, and so it lists the trades,
// rides and goods itself (facilities.ts FAC's wh trades, whimsyvehicles.ts, cargo.ts WHIMSY_CARGO).
const PY_TRADES: [string, string][] = [
  ["whGumdropMill", "Gumdrop Mill"], ["whFizzWorks", "Fizzy-Pop Works"], ["whSpinnery", "Yarn Spinnery"], ["whSpringWorks", "Spring & Sprocket Works"],
  ["whBubbleWorks", "Bubble Blowery"], ["whJammery", "Snorkberry Jammery"], ["whRainbowRefinery", "Rainbow Refinery"], ["whClockery", "Tick-Tock Clockery"],
  ["whTruckRoost", "Ryder Truck Roost"], ["whCloudLaundry", "Cloud Laundry"], ["whHatStacker", "Hat Stacker"], ["whSweetShop", "Sweet Shoppe"],
  ["whToyShop", "Whirligig Toys"], ["whGadgetry", "Gizmos & Gadgetry"], ["whBakery", "Bun Bakery"], ["whTeaHouse", "Tea House"],
  ["whNoodlery", "Noodle Nook"], ["whFizzParlour", "Fizz Parlour"], ["whScarfShop", "Scarves for All Weathers"], ["whSnoozery", "Snooze Shop"],
  ["whPartyShop", "Hullabaloo Party Shop"], ["whScoopery", "Scoop-de-Loop"], ["whCornerNook", "Pickle & Fizz"], ["whEmporium", "Thingamajiggery"],
  ["whTinklery", "Tinklebox Maker"], ["whDoodads", "Department of Doodads"], ["whTippyTower", "Tippy Tower"], ["whUpsideInn", "Upside Inn"],
  ["whPlayhouse", "Playhouse"], ["whMuseum", "Museum of Mismatched Mittens"], ["whPodHouse", "Pod House"], ["whTeeterFlats", "Teetering Flats"],
  ["whSchool", "School"], ["whTrufflunkGrove", "Trufflunk Grove"], ["whSnorkberryPatch", "Snorkberry Patch"], ["whKiteMeadow", "Kite Meadow"],
  ["whGazebo", "Jubilee Gazebo"],
];
const PY_RIDES = ["hamster", "strider", "caterpillar", "pogo", "unicycle", "balloon", "teacup", "snail"];
const PY_GOODS = ["knitwear", "cloudCushions", "gumdrops", "fizzPop", "yarnBalls", "springs", "jamJars", "buns", "snorkberries", "trufflunkTufts",
  "rainbowJars", "lollipops", "windupToys", "balloons", "musicBoxes", "bubbleBarrels", "hatStacks", "cuckooClocks", "doodads", "kites", "upsideCake",
  "longScarf", "snuffleump", "sugarSacks", "woolBales", "glassJars"];
const PY_TILE_KINDS = ["window", "shop", "door"];

// The subjects shown once, with no default views, when their shot names no camera (spec.ts).
export const SINGLE_WHIMSY: string[] = ["whimsytiles"];
export const PRESETS_WHIMSY: Record<string, string[]> = {
  // Each trade's building from the pavement opposite its door, then the whole street from further
  // off, as the truck's camera sees a street.
  whimsyfacilities: [
    ...PY_TRADES.map(([id, label]) => `whimsytrade trade=${id} cam=door | ${id}: ${label}`),
    "whimsystreet cam=left | the street, its first half", "whimsystreet cam=right | the street, its second half",
  ],
  // The crowd and the crew in whimsy dress, each view held three seconds in a video.
  whimsypeople: [
    "whimsycrowd cam=standing | the standing row, close", "whimsycrowd cam=rest | the rest of the standing row",
    "whimsycrowd cam=walkers t=0.4 | the walkers, side on from behind", "whimsycrowd cam=crew t=0.4 | the crew, standing and walking",
    "whimsycrowd cam=sellers | the floss seller and the busker", "whimsycrowd cam=all t=0.4 | the whole set at street-camera distance",
  ],
  // Each one by itself: a few people, a child, the two props, and the crew standing and walking.
  "whimsypeople-each": [
    "whimsyperson seed=1 az=0 | a person", "whimsyperson seed=2 az=20 | another", "whimsyperson seed=3 child=1 az=20 | a child",
    "whimsyperson seed=4 walk=1 az=90 t=0.4 | a person walking", "whimsyperson seed=5 prop=floss az=60 | the floss seller",
    "whimsyperson seed=6 prop=tuba az=30 | the busker", "whimsycrew az=20 | the driver", "whimsycrew mate=1 az=20 | the mate",
    "whimsycrew walk=1 az=90 t=0.4 | the driver walking", "whimsycrew mate=1 walk=1 az=90 t=0.4 | the mate walking",
  ],
  // Each ride three times a third of its stride apart, then each close.
  whimsyrides: [
    ...PY_RIDES.map((r) => `whimsyride ride=${r} copies=3 cam=row | ${r}, through its stride`),
    ...PY_RIDES.map((r) => `whimsyride ride=${r} cam=close | ${r}, close`),
  ],
  // Each ride going by the camera, for a video.
  "whimsyrides-go": PY_RIDES.map((r) => `whimsyride ride=${r} go=1 cam=clip secs=3 | ${r} going by`),
  // Each variant's window, shop front and house door, and then their masks: red where the
  // building's colour tints a tile, green the glass lit after dark.
  tiles: [
    ...[0, 1, 2, 3].map((v) => `whimsytiles variant=${v} | variant ${v}: window, shop, door`),
    ...[0, 1, 2, 3].map((v) => `whimsytiles variant=${v} mask=1 | variant ${v}'s masks`),
  ],
  "tiles-each": [0, 1, 2, 3].flatMap((v) => PY_TILE_KINDS.map((k) => `whimsytiles variant=${v} kind=${k} | variant ${v}'s ${k}`)),
  // Each good in its four variants, close, then all together.
  wonders: [...PY_GOODS.map((g) => `whimsygood good=${g} cam=close | ${g}`), "whimsygoods cam=all | every whimsy good"],
};
