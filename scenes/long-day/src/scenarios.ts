// Named scenarios (scenario.ts Scenario): a visit (or two) set up exactly by its specs (visits.ts
// VisitSpec), and where to start, for tests (test/scenarios.ts) and test renders (tools/run.ts,
// scenario=<name>). Each plays the same with any journey seed. Write one by hand from a city's sites (make run TEST=scenarios
// ARGS="--sites <city id>"), or capture one from a seeded visit (journey.ts captureSpecs).
import type { VisitSpec } from "./visits.ts";
import type { Scenario } from "./scenario.ts";
import { PINNED } from "./pinned.ts";

// A box truck in Grand Central on a snowy winter evening: two mattresses from the Lakeview
// furniture warehouse, a team lift through each front door.
const grandCentralMattresses: VisitSpec = {
  city: "metro-grand-central", arriveBy: "r53", truck: "box26", season: "winter", weather: "snow", snow: true, hour: 17.5, freight: "none",
  stops: [{ stops: [
    { kind: "pickup", at: "Lakeview Furniture Warehouse", cargo: "mattresses", units: 2 },
    { kind: "drop", at: "236 Pine Ave", cargo: "mattresses", units: 2 },
  ] }],
};

// A box truck in Saguaro Springs on a clear spring day: four mattresses out of the Dogpatch
// furniture warehouse's front door (no dock there), into a house two blocks along.
const saguaroMattresses: VisitSpec = {
  city: "desert-saguaro-springs", arriveBy: "r34", truck: "box26", season: "spring", weather: "clear", hour: 11, freight: "none",
  stops: [{ stops: [
    { kind: "pickup", at: "Dogpatch Furniture Warehouse", cargo: "mattresses", units: 4 },
    { kind: "drop", at: "3520 Folsom Ave", cargo: "mattresses", units: 4 },
  ] }],
};

// A box truck in Seacliff on a clear autumn morning: four mattresses from the furniture warehouse
// at block -5,10, two into each of the houses at -3,3 and -3,-4, 50 m up the hill, a team lift through each
// front door.
const seacliffMattresses: VisitSpec = {
  city: "coastal-seacliff", arriveBy: "r83", truck: "box26", season: "autumn", weather: "clear", hour: 10, freight: "none",
  stops: [{ stops: [
    { kind: "pickup", at: "-5,10", cargo: "mattresses", units: 4 },
    { kind: "drop", at: "-3,3", cargo: "mattresses", units: 2 },
    { kind: "drop", at: "-3,-4", cargo: "mattresses", units: 2 },
  ] }],
};

// Millbrook, the hill town (ground.ts, tools/hilldraft.ts), on a clear summer morning. Its level
// terraces, First to Fourth Terrace at 7, 14, 22 and 30 m, ring a summit plaza at 38 m, joined by
// climbing streets of up to 19.4%. Its docks, garages, stands and the Ryder lot by g0 stand on the
// level foot at 0, and a second Ryder lot stands on the shelf at 7 m. Each scenario sets its hour
// at its start (11, and 13 for hillClowns), so a render can set another with hour=. Each arrives by
// r75, through the gate whose nearest receivers are the freight scenarios' stops (journey.ts
// entryState): by another road hillGate's reefer is swapped at a Ryder lot first, and hillGarage's
// and hillYard's box truck loads elsewhere.
const millbrook = { city: "brick-millbrook", arriveBy: "r75", season: "summer", weather: "clear" } as const;
// A tractor-trailer: four pallets out of the Union Distribution Center's dock at 10,-9 on the
// foot, then up the terraces' climbing streets to Third Terrace, 22 m up, and along it to Sunset
// Grocery at -2,2 on the west flank. The dock takes three dwells (the swing doors opened in the
// street, the bay, the doors shut again), so the drop is the fourth. From the Cedar Hill
// Distribution Center's dock at 11,10 the climb was steeper, but the tractor stood in a standoff
// with a car at the climb's foot until the clowns came.
const millbrookPallets = { ...millbrook, truck: "tractor", freight: "none",
  stops: [{ stops: [{ kind: "pickup", at: "10,-9", cargo: "pallets", units: 4 }, { kind: "drop", at: "-2,2", cargo: "pallets", units: 4 }] }] } as VisitSpec;
// A tractor-trailer backed into the Ryder Warehouse's dock at 5,11 on South Rd for pallets, then
// up to Hayes Valley Grocers at -6,2 on First Terrace. The truck backs in about 50 s after its
// doors open; at the Union Distribution Center's dock at 10,-9 (hillCrest's) a car stood behind
// the reversing trailer until the clowns came, which put the backing past the film's end.
const millbrookDock = { ...millbrook, truck: "tractor", freight: "none",
  stops: [{ stops: [{ kind: "pickup", at: "5,11", cargo: "pallets", units: 4 }, { kind: "drop", at: "-6,2", cargo: "pallets", units: 4 }] }] } as VisitSpec;
// A tractor-trailer swapped for a box truck at the Ryder lot on the shelf at -4,1002, 7 m up.
const millbrookSwapUp = { ...millbrook, truck: "tractor", freight: "none", stops: [{ stops: [{ kind: "swap", at: "-4,1002", truck: "box26" }] }] } as VisitSpec;
// A box truck: twelve cases of beverages out of the Lakeview Bottling Plant's dock at 11,-1,
// wheeled on the hand truck down the ramp into Sunset Grocery at -2,2 on Third Terrace, 22 m up.
const millbrookBeverages = { ...millbrook, truck: "box26", freight: "none",
  stops: [{ stops: [
    { kind: "pickup", at: "11,-1", cargo: "beverages", units: 12 },
    { kind: "drop", at: "-2,2", cargo: "beverages", units: 12 },
  ] }] } as VisitSpec;
// A reefer come into town with frozen goods, lowered on its lift gate at the grocery nearest the
// way in (journey.ts: the freight's receiver), Hayes Valley Grocers at -6,2 on First Terrace, 7 m up.
const millbrookFrozen = { ...millbrook, truck: "reefer", freight: { cargo: "frozen", units: 8, truck: "reefer" } } as VisitSpec;
// A box truck come into town with produce, up the ramp onto the roof of the restaurant nearest the
// way in, Old Town Restaurant's garage at -10,4 on the foot.
const millbrookProduce = { ...millbrook, truck: "box26", freight: { cargo: "produce", units: 8, truck: "box26" } } as VisitSpec;
// A box truck: a cow walked on at Potrero Farm's stand at -10,1 on the foot.
const millbrookCow = { ...millbrook, truck: "box26", freight: "none",
  stops: [{ stops: [{ kind: "pickup", at: "-10,1", cargo: "cow", units: 1 }] }] } as VisitSpec;
// A box truck come into town with car tires, rolled into the container yard of the auto shop
// nearest the way in, Hank's Auto Shop at -10,-3 on the foot.
const millbrookTires = { ...millbrook, truck: "box26", freight: { cargo: "carTires", units: 8, truck: "box26" } } as VisitSpec;
// A flatbed: lumber forklifted on at the Westside Lumber Yard at -12,10 on the foot and off onto a
// stack behind the truck at the Riverside Construction Site at -5,5 on First Terrace, 7 m up.
const millbrookLumber = { ...millbrook, truck: "flatbed", freight: "none",
  stops: [{ stops: [
    { kind: "pickup", at: "-12,10", cargo: "lumber", units: 3 },
    { kind: "drop", at: "-5,5", cargo: "lumber", units: 3 },
  ] }] } as VisitSpec;
// A box truck swapped for a tractor at the Ryder lot at -2,11 by g0.
const millbrookLot = { ...millbrook, truck: "box26", freight: "none", stops: [{ stops: [{ kind: "swap", at: "-2,11", truck: "tractor" }] }] } as VisitSpec;
// Mattresses out of the Summit Furniture Warehouse's dock at 10,-5 and into the house at 6,3 on
// Third Terrace, with a sedan cast to stand on the truck's way up Oak Hill from Second Terrace, at
// 18.6%, until the clowns carry it off.
const millbrookClowns = { ...millbrook, truck: "box26", freight: "none",
  stops: [{ stops: [{ kind: "pickup", at: "10,-5", cargo: "mattresses", units: 2 }, { kind: "drop", at: "6,3", cargo: "mattresses", units: 2 }] }],
  cast: [{ car: "sedan", from: "Oak Hill & Second Terrace", at: "Oak Hill & Third Terrace", before: 12, stand: true }] } as VisitSpec;

// The scrub check's cases (scrub.txt), each with a clock of its own, since the sun's path and an
// unspecified visit's season follow the date.
const AUTUMN_NOON = "2026-10-14T12:00:00-07:00 America/Los_Angeles", SUMMER_AFTERNOON = "2026-07-15T13:00:00-07:00 America/Los_Angeles";
export const SCENARIOS: Record<string, Scenario> = {
  "mattress-dock-pickup": { note: "mattresses taken up at a furniture warehouse's loading dock, team lift", visits: { 0: grandCentralMattresses }, start: { stop: 0 } },
  "mattress-drop": { note: "mattresses into an apartment's front door from along the pavement, team lift", visits: { 0: grandCentralMattresses }, start: { stop: 1 } },
  "mattress-door-pickup": { note: "mattresses out of a furniture warehouse's front door, team lift", visits: { 0: saguaroMattresses }, start: { stop: 0 } },
  "mattress-curve-in": { note: "mattresses into a house's front door, the team lift curving in round from along the pavement", visits: { 0: seacliffMattresses }, start: { stop: 2 } },
  "mattress-drop-dusk": { note: "the mattress drop as the lamps come on: the hour at the start set by the scenario", visits: { 0: { ...grandCentralMattresses, hour: undefined } }, hour: 18.25, start: { stop: 1 } },
  "jam": { note: "a car cast to stand on the truck's way along 38th St, holding it up till the clowns carry it off (view=jam films it)", visits: { 0: { ...grandCentralMattresses, cast: [{ car: "sedan", at: "38th St & Octavia Ave", from: "38th St & Fillmore Ave", stand: true }] } }, start: { at: 95 } },
  "hydrant": { note: "an open fire hydrant across the street from the block where the mattresses go in (a cast vignette: view=vignette watches it)", visits: { 0: { ...grandCentralMattresses, season: "summer", weather: "clear", snow: false, hour: 13, cast: [{ vignette: "hydrant", at: "2,-9", side: 2 }] } }, start: { stop: 1 } },
  // Millbrook, the hill town: a stop on each kind of ground it has, and tractor-trailers on its climbs.
  "hillKerb": { note: "a hand truck down the ramp at a kerb stop on Third Terrace, 22 m up (Millbrook)", visits: { 0: millbrookBeverages }, hour: 11, start: { stop: 1 } },
  "hillGate": { note: "a reefer's lift gate at a kerb stop on First Terrace, 7 m up (Millbrook)", visits: { 0: millbrookFrozen }, hour: 11, start: { stop: 0 } },
  "hillDock": { note: "a tractor-trailer that opens its swing doors in the street and then backs into the Ryder Warehouse's dock on the foot: film 150 s (Millbrook)", visits: { 0: millbrookDock }, hour: 11, start: { stop: 0, lead: 30 } },
  "hillCrest": { note: "a tractor-trailer up the terraces' climbing streets, through their sags and over their crests, into a kerb stop on Third Terrace 22 m up, its pallets jacked off (Millbrook)", visits: { 0: millbrookPallets }, hour: 11, start: { stop: 3, lead: 120 } },
  "hillSwap": { note: "a tractor-trailer swapped for a box truck at the Ryder lot on the shelf, 7 m up (Millbrook)", visits: { 0: millbrookSwapUp }, hour: 11, start: { stop: 0 } },
  "hillLot": { note: "a box truck swapped for a tractor-trailer at the Ryder lot by g0 (Millbrook)", visits: { 0: millbrookLot }, hour: 11, start: { stop: 0 } },
  "hillGarage": { note: "a box truck up a garage's ramp to its roof for a restaurant's produce (Millbrook)", visits: { 0: millbrookProduce }, hour: 11, start: { stop: 0 } },
  "hillStand": { note: "a cow walked on at a farm stand (Millbrook)", visits: { 0: millbrookCow }, hour: 11, start: { stop: 0 } },
  "hillYard": { note: "car tires rolled into an auto shop's container yard (Millbrook)", visits: { 0: millbrookTires }, hour: 11, start: { stop: 0 } },
  "hillFlatbed": { note: "a flatbed's lumber forklifted onto a stack behind it on First Terrace, 7 m up (Millbrook)", visits: { 0: millbrookLumber }, hour: 11, start: { stop: 1 } },
  "hillClowns": { note: "the clowns carry off a sedan standing on Oak Hill at 18.6% (Millbrook)", visits: { 0: millbrookClowns }, hour: 13, start: { stop: 1, lead: 40 } },
  // The scrub cases. The start of the first city: the way in from the country.
  "scrub-start": { note: "the way into the first city from the country", seed: 659803215, visits: { 0: { hour: 12, season: "autumn", weather: "clear" } }, start: { at: 0 }, clock: AUTUMN_NOON },
  // A truck swap at a Ryder lot: a first visit written by hand, to North Harbor in a box26 with a
  // swap for a box16 as its first stop, hands the truck over about 137.7 s into the journey, 25 s
  // into the run and after its scrub point (15 s). If the journey changes and this stops covering a
  // swap, the check says so: find the hand-over again in a camlog render's TICK lines (their first
  // field is the journey's tick, at 30 a second, and their last the trucks) and move the start.
  "scrub-swap": {
    note: "a truck swap at a Ryder lot", seed: 1, clock: AUTUMN_NOON, start: { at: 112.8 },
    visits: { 0: { city: "port-north-harbor", arriveBy: "r26", truck: "box26", hour: 10.3, season: "autumn", weather: "clear", stops: [{ stops: [{ kind: "swap", at: "6,-2", truck: "box16" }] }] } },
  },
  // A hand-over from one city to the next, which starts when the truck gets there (journey.ts
  // cityStart; about 1771.5 s in), from a start frame pinned at 1660 s in the first city (seed
  // 659803215 under AUTUMN_NOON, at 27:41): played across it, 111 s in, to 160 s, then scrubbed
  // back across it to 80 s. If the journey changes and the hand-over moves, the frame still holds
  // the moment; once the frame no longer loads, recapture it (make capture SCENARIO=scrub-handover)
  // and check the hand-over in a camlog render ("arrived in city 1").
  "scrub-handover": { note: "a hand-over from one city to the next", ...PINNED["scrub-handover"],
    expect: { what: "the truck arrives in the next city", within: 130, holds: (j) => j.st.city === 1 } },
  // The whimsy city: its own traffic (whimsyvehicles.ts), costumed street life and the
  // knitting works' trade (every job its bolts of knitting), a few minutes in.
  "scrub-whimsy": { note: "the whimsy city's traffic, street life and knitting trade", seed: 3, visits: { 0: { city: "whimsy-fizzlebury", cargo: "knitwear", hour: 13, season: "summer", weather: "clear" } }, start: { at: 240 }, clock: SUMMER_AFTERNOON },
  // The pop-up town: its panels fold up and down as the truck drives by (popup-blocks.ts), and
  // their motion is carried in the snapshots (the pop-up theme's pres part). The truck drives through
  // the scrub point (20 s), so panels are moving there; the TICK lines carry the moving panels'
  // motion (`pp`). If the journey changes and the truck is parked across it, move the start so it
  // drives from about 12 s to 28 s (a camlog render's TICK lines give the truck's mode and speed).
  "scrub-popup": { note: "the pop-up town's panels folding as the truck drives by", seed: 3, visits: { 0: { city: "popup-storybrook", hour: 13, season: "summer", weather: "clear" } }, start: { at: 270 }, clock: SUMMER_AFTERNOON },
};
