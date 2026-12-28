// The viewer's presets for the pop-up city's prototype (tools/view/popup.ts): each a name and its
// shot lines (tools/view/spec.ts). It imports nothing, so tools/viewplan.ts can read it without
// rendering.

// The subjects shown once, with no default views, when their shot names no camera (spec.ts).
export const SINGLE_POPUP: string[] = ["popupstreet", "popupmech", "popupworks"];
const PP_TRUCKS = ["box16", "box26", "reefer", "tractor", "flatbed"];
export const PRESETS_POPUP: Record<string, string[]> = {
  // Every truck as card, its people and crew, its traffic, and its goods (tools/view/popupcast.ts, tools/view/goods.ts).
  popuptrucks: PP_TRUCKS.flatMap((m) => [`popuptruck model=${m} cam=front | ${m}, front`, `popuptruck model=${m} cam=rear | ${m}, rear`, `popuptruck model=${m} open=1 cam=back | ${m}, its back open`]),
  popuppeople: ["side", "quarter", "edge", "crew", "crewquarter"].map((c, i) => `popupfolk cam=${c} t=${i} | people, ${c}`),
  popupmovers: ["popupcars cam=all | all of them", ...Array.from({ length: 7 }, (_, i) => `popupcars only=${i} cam=all t=${i + 1} | vehicle ${i}`), "popupcars cam=above t=8 | the bus from above", "popupcars cam=far t=9 | the far side"],
  popupgoods: Array.from({ length: 6 }, (_, i) => `goods town=popup row=${i} | goods${i ? `, row ${i}` : ""}`),
  // The box works (tools/view/popupworks.ts): the truck comes down the dock's street and backs in,
  // seen wide and at the dock; the box line close; the hall folding along its other line.
  popupbox: [
    "popupworks cam=wide secs=26 | wide: the hall opens as the truck comes, and it backs into the dock",
    "popupworks cam=dock secs=26 | at the dock",
    "popupworks cam=line secs=8 | the box line",
    "popupworks route=side cam=carton secs=22 | the truck along the side street: the hall folds along its other line",
  ],
  // Each centre piece on a block of its own, the truck driving past along x and then along z, so the
  // block folds along each of its middle lines in turn.
  popupmechs: ["tower", "hall", "vee", "tree"].flatMap((m) => [
    `popupmech piece=${m} line=x secs=22 | ${m}, folding along z (the truck drives along x)`,
    `popupmech piece=${m} line=z secs=22 | ${m}, folding along x (the truck drives along z)`,
  ]),
  // The truck down the street from behind and from high above, then the street from beside it and
  // from down it, then driving the other way, pulling up, and turning round on the spot.
  popup: [
    "popupstreet cam=chase secs=24 | chase: the blocks open ahead and fold behind",
    "popupstreet cam=high secs=16 | high: the blocks along the street",
    "popupstreet cam=side secs=16 | beside the street: the truck passes",
    "popupstreet cam=ahead secs=16 | down the street: the truck comes on",
    "popupstreet cam=chase dir=-1 secs=16 | chase the other way: the blocks open towards -x",
    "popupstreet cam=high stop=1 secs=24 | the truck pulls up for 8 s: the blocks round it hold still",
    "popupstreet cam=high spin=1 secs=16 | the truck turns round on the spot: the blocks change their fold line",
  ],
};
