// The viewer's presets for the Victorian subjects (tools/view/victorian.ts): each a name and its
// shot lines (tools/view/spec.ts), one for each old one-off viewer they replace. It imports
// nothing, so tools/viewplan.ts can read it without rendering.
// (The rigs of victorian-vehicles.ts and the goods of cargo.ts VIC_CARGO, in their order there.)
const PV_RIGS = ["hansom", "growler", "omnibus", "dray", "coster", "coalcart", "horseback", "pennyfarthing", "traction"];
const PV_CARGO = ["teaChests", "aleBarrels", "flourSacks", "coalSacks", "milkChurns", "soapCrates", "stoutCasks", "hatBoxes", "steamerTrunk",
  "carpets", "pennyFarthing", "sewingMachine", "grandfatherClock", "clawBath", "birdcage", "gramophone", "celloCase", "stuffedBear"];
// The furniture along the kerb, each seen close.
const PV_FURNITURE = ["pump", "bin", "bench", "pillar", "news", "hitch", "shelter", "trough", "bollard"];
// The corner buildings the old viewer showed: [district, kind, seed].
const PV_CORNERS: [string, string, number][] = [
  ["residential", "house", 50], ["residential", "shop", 87], ["residential", "pub", 124], ["commercial", "pub", 161], ["commercial", "shop", 198], ["downtown", "bank", 235], ["downtown", "bank", 272],
];
// The subjects shown once, with no default views, when their shot names no camera (spec.ts).
export const SINGLE_VICTORIAN: string[] = ["vicfacades", "vicspires"];
export const PRESETS_VICTORIAN: Record<string, string[]> = {
  // The facade tiles flat, the buildings of each district from the pavement opposite and from
  // above, the block middles, what else stands in a block, the toll gate, three districts after
  // dark, the spires two ways, and the corner buildings.
  vicbuildings: [
    "vicfacades page=0 | facade tiles 1", "vicfacades page=1 | facade tiles 2", "vicfacades page=2 | facade tiles 3", "vicfacades page=0 mask=1 | facade masks 1",
    "viclots district=residential cam=street along=14 | terraces", "viclots district=residential cam=street along=44 | terraces further on", "viclots district=residential cam=above | terraces from above",
    "viclots district=commercial cam=street along=18 | shops", "viclots district=commercial cam=street along=46 | shops further on", "viclots district=commercial cam=above | shops from above",
    "viclots district=downtown cam=street along=15 h=2.2 ly=9 d=19 | downtown", "viclots district=downtown cam=street along=46 h=2 ly=10 d=22 | downtown further on", "viclots district=downtown cam=above | downtown from above",
    "viclots district=industrial cam=street along=18 d=22 | industry", "viclots district=park cam=street along=14 h=2 d=12 | park lots", "viclots district=park cam=above | park lots from above",
    "vicmiddle kind=church az=30 d=55 h=-8 ly=0 | church", "vicmiddle kind=townhall az=20 d=40 h=-6 ly=1 | town hall", "vicmiddle kind=grand az=20 d=44 h=-6 ly=1 | grand block",
    "vicmiddle kind=chapel az=25 d=22 h=-2 ly=1 | court chapel", "vicmiddle kind=warehouse az=25 d=34 h=-4 ly=0 | warehouse", "vicmiddle kind=mill az=25 d=34 h=-4 ly=0 | mill",
    "vicyard kind=yard az=35 d=22 h=14 | yard", "vicyard kind=backyards az=35 d=16 h=6 | back yards", "vicyard kind=shed az=35 d=8 h=3 | shed",
    "vicyard kind=square az=35 d=30 h=18 | garden square", "vicyard kind=square big=0 az=35 d=18 h=10 | small square", "vicyard kind=planters az=35 d=8 h=2.5 | tree guards",
    "vicgate az=35 d=18 h=4 ly=1 | toll gate", "vicgate az=10 d=22 h=1 ly=2 | toll gate along the road",
    "viclots district=residential cam=street along=30 night=1 | terraces at night", "viclots district=commercial cam=street along=30 night=1 | shops at night",
    "viclots district=downtown cam=street along=20 night=1 | downtown at night", "viclots district=residential cam=above night=1 | terraces from above at night",
    "vicspires az=90 | spires, one way", "vicspires az=180 | spires, the other",
    ...PV_CORNERS.map(([d, k, s]) => `viccorner district=${d} kind=${k} seed=${s} cam=street | ${d} corner ${k}`),
  ],
  // Every dress standing, walking and in a crowd, the crew in carter's dress, each view of the old
  // set, then each person on their own.
  vicpeople: [
    "viclineup cam=men | the men", "viclineup cam=women | the women", "viclineup cam=children | the children, the bobby and the crew",
    "viclineup cam=side t=0.4 | walking, side on", "viclineup cam=crowd t=0.4 | the crowd", "viclineup cam=crew t=0.4 | the crew in carter's dress",
    "viclineup cam=street t=0.4 | at street-camera distance", "viclineup cam=chase t=0.4 | as the chase camera sees the pavement",
    "viclineup cam=rows t=0.4 | down the rows", "viclineup cam=behind t=0.4 | the crew from behind",
    ...Array.from({ length: 12 }, (_, i) => `vicperson i=${i} az=20 d=3.2 h=0.2 | person ${i}`),
    "vicperson i=6 walk=1 az=90 d=3.2 h=0.2 t=0.4 | a woman walking", "viccarter pose=rest az=20 d=3.2 h=0.3 | driver", "viccarter mate=1 pose=rest az=20 d=3.2 h=0.3 | mate",
    "viccarter pose=walk az=90 d=3.2 h=0.3 t=0.4 | driver walking", "viccarter pose=seat az=30 d=3.2 h=0.3 | driver seated", "viccarter period=0 az=20 d=3.2 h=0.3 | driver in modern dress",
  ],
  // Each rig three times a third of its stride apart, then each close.
  vicrides: [
    ...PV_RIGS.map((id) => `vicride id=${id} copies=3 cam=row | ${id}`),
    ...PV_RIGS.map((id) => `vicride id=${id} cam=close | ${id}, close`),
  ],
  // Each rig alone driving by for three seconds (make view VIDEO=1).
  "vicrides-clip": PV_RIGS.map((id) => `vicride id=${id} go=1 cam=clip secs=3 | ${id}`),
  // The whole kerb by day, the gas lamp by day and night, the signals' states, the constable's
  // poses, each piece of furniture, the finger post, and the whole kerb at night.
  vicstreets: [
    "vickerb cam=row | the kerb", "vicpiece kind=lamp cam=close | gas lamp", "vicpiece kind=lamp cam=close night=1 | gas lamp at night",
    "vickerb cam=signals | signals: go, caution, stop", "vickerb cam=signals night=1 | signals at night",
    "vicpiece kind=signal state=go cam=close | signal: go", "vicpiece kind=signal state=caution cam=close | signal: caution", "vicpiece kind=signal state=stop cam=close | signal: stop",
    "vickerb cam=constables | constable on point duty",
    ...PV_FURNITURE.map((k) => `vicpiece kind=${k} cam=close | ${k}`),
    "vicpiece kind=finger cam=close | finger post", "vickerb cam=row night=1 | the kerb at night",
  ],
  // Each good in four variants, close, then all of them.
  vicwonders: [...PV_CARGO.map((id) => `viccargo id=${id} cam=close | ${id}`), "viccargoall cam=all | every Victorian good"],
};
