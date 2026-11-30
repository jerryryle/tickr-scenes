// The viewer's presets for the story subjects (tools/view/story.ts): each a name and its shot lines
// (tools/view/spec.ts). Each preset named after an old test scene shows what that scene showed. It
// imports nothing, so tools/viewplan.ts can read it without rendering, and so it lists the trades,
// rides and goods itself (facilities.ts FAC's sb trades, storyvehicles.ts, cargo.ts STORY_CARGO).
const PY_TRADES: [string, string][] = [
  ["sbGumdropMill", "Gumdrop Mill"], ["sbFizzWorks", "Fizzy-Pop Works"], ["sbSpinnery", "Yarn Spinnery"], ["sbSpringWorks", "Spring & Sprocket Works"],
  ["sbBubbleWorks", "Bubble Blowery"], ["sbJammery", "Snorkberry Jammery"], ["sbRainbowRefinery", "Rainbow Refinery"], ["sbClockery", "Tick-Tock Clockery"],
  ["sbTruckRoost", "Ryder Truck Roost"], ["sbCloudLaundry", "Cloud Laundry"], ["sbHatStacker", "Hat Stacker"], ["sbSweetShop", "Sweet Shoppe"],
  ["sbToyShop", "Whirligig Toys"], ["sbGadgetry", "Gizmos & Gadgetry"], ["sbBakery", "Bun Bakery"], ["sbTeaHouse", "Tea House"],
  ["sbNoodlery", "Noodle Nook"], ["sbFizzParlour", "Fizz Parlour"], ["sbScarfShop", "Scarves for All Weathers"], ["sbSnoozery", "Snooze Shop"],
  ["sbPartyShop", "Hullabaloo Party Shop"], ["sbScoopery", "Scoop-de-Loop"], ["sbCornerNook", "Pickle & Fizz"], ["sbEmporium", "Thingamajiggery"],
  ["sbTinklery", "Tinklebox Maker"], ["sbDoodads", "Department of Doodads"], ["sbTippyTower", "Tippy Tower"], ["sbUpsideInn", "Upside Inn"],
  ["sbPlayhouse", "Playhouse"], ["sbMuseum", "Museum of Mismatched Mittens"], ["sbPodHouse", "Pod House"], ["sbTeeterFlats", "Teetering Flats"],
  ["sbSchool", "School"], ["sbTrufflunkGrove", "Trufflunk Grove"], ["sbSnorkberryPatch", "Snorkberry Patch"], ["sbKiteMeadow", "Kite Meadow"],
  ["sbGazebo", "Jubilee Gazebo"],
];
const PY_RIDES = ["hamster", "strider", "caterpillar", "pogo", "unicycle", "balloon", "teacup", "snail"];
const PY_GOODS = ["knitwear", "cloudCushions", "gumdrops", "fizzPop", "yarnBalls", "springs", "jamJars", "buns", "snorkberries", "trufflunkTufts",
  "rainbowJars", "lollipops", "windupToys", "balloons", "musicBoxes", "bubbleBarrels", "hatStacks", "cuckooClocks", "doodads", "kites", "upsideCake",
  "longScarf", "snuffleump", "sugarSacks", "woolBales", "glassJars"];
const PY_TILE_KINDS = ["window", "shop", "door"];

// The subjects shown once, with no default views, when their shot names no camera (spec.ts).
export const SINGLE_STORY: string[] = ["storytiles"];
export const PRESETS_STORY: Record<string, string[]> = {
  // Each trade's building from the pavement opposite its door, then the whole street from further
  // off, as the truck's camera sees a street.
  storyfacilities: [
    ...PY_TRADES.map(([id, label]) => `storytrade trade=${id} cam=door | ${id}: ${label}`),
    "storystreet cam=left | the street, its first half", "storystreet cam=right | the street, its second half",
  ],
  // The crowd and the crew in storybook dress, each view held three seconds in a video.
  storypeople: [
    "storycrowd cam=standing | the standing row, close", "storycrowd cam=rest | the rest of the standing row",
    "storycrowd cam=walkers t=0.4 | the walkers, side on from behind", "storycrowd cam=crew t=0.4 | the crew, standing and walking",
    "storycrowd cam=sellers | the floss seller and the busker", "storycrowd cam=all t=0.4 | the whole set at street-camera distance",
  ],
  // Each one by itself: a few people, a child, the two props, and the crew standing and walking.
  "storypeople-each": [
    "storyperson seed=1 az=0 | a person", "storyperson seed=2 az=20 | another", "storyperson seed=3 child=1 az=20 | a child",
    "storyperson seed=4 walk=1 az=90 t=0.4 | a person walking", "storyperson seed=5 prop=floss az=60 | the floss seller",
    "storyperson seed=6 prop=tuba az=30 | the busker", "storycrew az=20 | the driver", "storycrew mate=1 az=20 | the mate",
    "storycrew walk=1 az=90 t=0.4 | the driver walking", "storycrew mate=1 walk=1 az=90 t=0.4 | the mate walking",
  ],
  // Each ride three times a third of its stride apart, then each close.
  storyrides: [
    ...PY_RIDES.map((r) => `storyride ride=${r} copies=3 cam=row | ${r}, through its stride`),
    ...PY_RIDES.map((r) => `storyride ride=${r} cam=close | ${r}, close`),
  ],
  // Each ride going by the camera, for a video.
  "storyrides-go": PY_RIDES.map((r) => `storyride ride=${r} go=1 cam=clip secs=3 | ${r} going by`),
  // Each variant's window, shop front and house door, and then their masks: red where the
  // building's colour tints a tile, green the glass lit after dark.
  tiles: [
    ...[0, 1, 2, 3].map((v) => `storytiles variant=${v} | variant ${v}: window, shop, door`),
    ...[0, 1, 2, 3].map((v) => `storytiles variant=${v} mask=1 | variant ${v}'s masks`),
  ],
  "tiles-each": [0, 1, 2, 3].flatMap((v) => PY_TILE_KINDS.map((k) => `storytiles variant=${v} kind=${k} | variant ${v}'s ${k}`)),
  // Each good in its four variants, close, then all together.
  wonders: [...PY_GOODS.map((g) => `storygood good=${g} cam=close | ${g}`), "storygoods cam=all | every storybook good"],
};
