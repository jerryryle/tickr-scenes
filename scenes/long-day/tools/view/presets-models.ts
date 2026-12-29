// The viewer's presets for the models subjects (tools/view/models.ts): each a name and its shot lines
// (tools/view/spec.ts). Each preset reproduces the shots of the old test scene it is named after;
// a preset named `<tool>-<mode>` reproduces one of that tool's other modes. It imports nothing, so
// tools/viewplan.ts can read it without rendering.
const PM_CARS = ["sedan", "hatch", "wagon", "suv", "pickup", "van"];
const PM_BOATS = ["cruiser", "narrowboat", "sailboat", "rowboat", "canoe", "kayak", "jetski"];
const PM_TRUCKS = ["box16", "box26", "reefer", "flatbed", "tractor"];
const PM_COATS = ["Holstein", "Hereford", "Angus"];
const PM_GAITS = ["stand", "walk", "trot", "troton", "gallop"];
// The horn tool's views of a truck, each with the moment of the blast it showed.
const PM_HORN: [string, number][] = [["jam", 0.02], ["jam", 0.12], ["jam", 0.3], ["jam", 0.55], ["front", 0.02], ["side", 0.12], ["low", 0.3], ["rear", 0.55]];
// The fruit stands' shots: [variant, the view].
const PM_STANDS: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 1], [2, 6], [3, 4], [3, 7], [3, 8]];

// The subjects shown once, with no default views, when their shot names no camera (spec.ts).
export const SINGLE_MODELS: string[] = ["goods", "held", "herdwalk", "carriageclip", "carriagefleet"];
export const PRESETS_MODELS: Record<string, string[]> = {
  // Each car on the lot from its front quarter, then each from its rear quarter, the whole lot, the
  // parking garage, each boat afloat, the cargo boats ashore, and the car ferry.
  showroom: [
    ...PM_CARS.map((k, i) => `carlot cam=front${i} | ${k}, front`),
    ...PM_CARS.map((k, i) => `carlot cam=rear${i} | ${k}, rear`),
    "carlot cam=wide | the lot",
    ...[1, 2, 3, 4].map((v) => `garage cam=${v} | parking garage, view ${v}`),
    ...PM_BOATS.map((k) => `boat kind=${k} cam=1 | ${k}`),
    "cargoboats cam=1 | cargo boats and an upturned rowboat",
    ...[1, 2, 3].map((v) => `ferry cam=${v} | car ferry, view ${v}`),
  ],
  // Each coat of cow standing from two sides, grazing, and from behind; the rancher's horse from
  // two sides; three cows together; the cows baked as the fields have them.
  animals: [
    ...PM_COATS.flatMap((c, i) => [
      `cow coat=${i} az=-40.1 d=3.8 h=0.5 ly=0 | ${c}, front quarter`,
      `cow coat=${i} az=-90 d=3.8 h=0.2 ly=0 | ${c}, side`,
      `cow coat=${i} graze=1 az=-51.6 d=3.8 h=0.7 ly=-0.2 | ${c}, grazing`,
      `cow coat=${i} az=-194.8 d=3.4 h=0.4 ly=0 | ${c}, from behind`,
    ]),
    "ranchhorse az=-40.1 d=4.2 h=0.9 ly=0.5 | rancher's horse, front quarter",
    "ranchhorse az=-90 d=4.2 h=0.6 ly=0.5 | rancher's horse, side",
    "herd rider=0 az=-63 d=14 h=2.7 ly=0 | three cows",
    "bakedcows az=-63 d=18 h=3.4 ly=0 | baked cows",
  ],
  // The herd walking past with the rider behind, one cow stopping to graze (a video of 12 s).
  "animals-walk": ["herdwalk secs=12 t=9 | herd walking"],
  // Each coat of cow walking on the spot, side on and close.
  "animals-strip": PM_COATS.map((c, i) => `cow coat=${i} walk=1.5 az=-90 d=4.2 h=0.2 ly=-0.05 secs=4 t=0.4 | ${c}, walking`),
  // Each coat's head from the front, a front quarter and the side, standing and then grazing, and
  // the whole cow at 12 m as the board sees it.
  "animals-heads": PM_COATS.flatMap((c, i) => [
    ...[0, 1].flatMap((g) => [0, 43, 90].map((az) => `cow coat=${i} graze=${g} cam=head az=${az} | ${c}'s head${g ? ", grazing" : ""}, az ${az}`)),
    `cow coat=${i} az=-40.1 d=12 h=1.4 ly=0 | ${c} at 12 m`,
  ]),
  // The farmstead (drive.ts farmstead), modern and before the motor age, each view aimed (lx, ly,
  // lz) at the part of the farm the old tool aimed it at. (The offsets are from the farm's middle,
  // its bounding sphere's centre: x -3.37, y 7.46, z 4.09 for the modern farm and -5.58, 4.86,
  // 4.48 for the older one.)
  "animals-farm": [
    "farmstead seed=5 az=-124.45 d=43.54 h=6.54 lx=3.37 ly=-4.46 lz=-0.09 fov=46 | farm",
    "farmstead seed=5 az=-18.65 d=31 h=-2.46 lx=9.37 ly=-3.46 lz=-4.09 fov=46 | farm: barn end",
    "farmstead seed=5 az=-91.65 d=21.92 h=-1.46 lx=3.37 ly=-2.96 lz=-4.09 fov=46 | farm: front",
    "farmstead seed=5 az=-33.2 d=32.71 h=0.54 lx=12.77 ly=-0.46 lz=-2.59 fov=46 | farm: silo",
    "farmstead seed=5 az=-115.04 d=10.94 h=-3.46 lx=-10.63 ly=-5.46 lz=-8.09 fov=46 | farm: shed end",
    "farmstead seed=5 az=-67.63 d=19.37 h=-4.96 lx=4.37 ly=-6.76 lz=8.91 fov=46 | farm: the yard, low",
    "farmstead seed=5 az=-120.89 d=10.97 h=-6.06 lx=-0.63 ly=-6.76 lz=8.41 fov=46 | farm: the yard, close",
    "farmstead seed=5 period=1 az=-122.26 d=42 h=9.14 lx=5.58 ly=-1.86 lz=-0.48 fov=46 | farm before the motor age",
    "farmstead seed=5 period=1 az=-68.78 d=20.94 h=-1.86 lx=1.58 ly=-3.06 lz=8.52 fov=46 | farm before the motor age: the yard",
  ],
  // Each fruit stand with its orchard behind it.
  "animals-stand": PM_STANDS.map(([v, c]) => `orchardstand variant=${v} cam=${c} | fruit stand ${v}, view ${c}`),
  // The roadside catalogue's two farm models.
  "roadside-models": [
    "herd az=-49 d=9 h=1.7 ly=0.2 | herd cows (three coats) and rider",
    "tractor az=-49 d=10 h=1.6 ly=0 | tractor and hay wagon",
  ],
  // The five gaits side by side, then the standing horse close from the side and a front quarter,
  // and the trotting horse close; then each gait on its own, side on.
  horses: [
    "horserow cam=1 secs=2 t=0.3 | the gaits side on",
    "horserow cam=2 secs=2 t=0.3 | standing, close",
    "horserow cam=3 secs=2 t=0.3 | standing, front quarter",
    "horserow cam=4 secs=2 t=0.3 | trotting, close",
    ...PM_GAITS.map((g) => `horse gait=${g} az=90 t=0.3 | ${g}`),
  ],
  // Each truck model as a carriage at none, half and all of it broadside, then the whole carriage
  // close from its front quarter and from over its seat on the kerb side.
  carriages: PM_TRUCKS.flatMap((m) => ["side", "quarter", "seat"].map((c) => `truckrow model=${m} cam=${c} | ${m} carriage, ${c}`)),
  // A carriage trotting past, slowing and stopping, from the street and from its front quarter, and
  // growing into a carriage as it goes (videos of 14 s).
  "carriages-clip": [
    "carriageclip model=box26 view=side secs=14 t=2 | box26 carriage, from the street",
    "carriageclip model=box26 view=front secs=14 t=2 | box26 carriage, front quarter",
    "carriageclip model=box26 morph=1 view=side secs=14 t=6 | box26 becoming a carriage",
  ],
  // The carriages baked as a rental lot parks them, and two walking past (a video of 10 s).
  "carriages-fleet": ["carriagefleet secs=10 t=1 | rental lot carriages"],
  // Each truck model as a cartoon at none, half and all of it broadside, then the whole cartoon close.
  toons: PM_TRUCKS.flatMap((m) => ["side", "quarter"].map((c) => `truckrow model=${m} morph=toon cam=${c} | ${m} cartoon, ${c}`)),
  // The fair town's goods: the first rows as the game sees them, then each row close (tools/view/goods.ts).
  fairgoods: Array.from({ length: 6 }, (_, i) => `goods town=fair row=${i} | goods${i ? `, row ${i}` : ""}`),
  // The horn blast on a tractor and a box truck in a street: through a blast from the jam shot,
  // then from a front quarter, the side, low and a rear quarter.
  horn: ["tractor", "box26"].flatMap((m) => PM_HORN.map(([c, b]) => `truck model=${m} street=1 honk=${b} cam=${c} | ${m} horn, ${c} at ${b} s`)),
};
