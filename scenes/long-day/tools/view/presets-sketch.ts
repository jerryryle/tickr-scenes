// The viewer's presets for the sketch city's subjects (tools/view/sketch.ts): each a name and its shot lines
// (tools/view/spec.ts). It imports nothing, so tools/viewplan.ts can read it without rendering.
const PSK_PIECES = ["houses", "more-houses", "flats", "school", "shops", "more-shops", "downtown", "gazette", "studios", "works", "pencil-works", "tower", "bandstand", "court-and-yard", "duck-pond", "garden-and-shed", "street-furniture", "streetlight-and-stop-sign", "signal", "a-streets-lines", "trees-and-works-shed"];
const PSK_TRUCKS = ["box16", "box26", "reefer", "tractor", "flatbed"];
export const PRESETS_SKETCH: Record<string, string[]> = {
  // One of each of its buildings and street pieces.
  sketchkit: PSK_PIECES.map((k) => `sketchpiece piece=${k} cam=front | ${k.replaceAll("-", " ")}`),
  sketchtrucks: PSK_TRUCKS.flatMap((m) => ["front", "rear"].map((c) => `sketchtruck model=${m} cam=${c} | ${m}, ${c}`)),
  // Its traffic, goods and people.
  sketchmovers: ["sketchtruck cam=kerb | the truck", ...Array.from({ length: 8 }, (_, i) => `sketchcar only=${i} cam=front t=${i} | vehicle ${i}`), "sketchgoods row=1 cam=front | goods", "sketchgoods row=2 cam=front | more goods", "sketchfolk cam=front t=3 | people and crew"],
  // A row of Inkwell's buildings by day, at dusk and by night. Its types follow the name: inkstreet types=penterrace,old
  inkstreet: ["0", "0.5", "1"].map((n) => `inkrow cam=front night=${n} | night ${n}`),
};
