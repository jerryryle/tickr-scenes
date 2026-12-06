// Named scenarios (scenario.ts Scenario): a visit (or two) set up exactly by its specs (visits.ts
// VisitSpec), and where to start, for tests (test/scenarios.ts) and test renders (tools/run.ts,
// scenario=<name>). Each plays the same with any journey seed. Write one by hand from a city's sites (make run TEST=scenarios
// ARGS="--sites <city id>"), or capture one from a seeded visit (journey.ts captureSpecs).
import type { VisitSpec } from "./visits.ts";
import type { Scenario } from "./scenario.ts";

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
// at block 9,0, two into each of the houses at 9,2 and 9,1, a team lift through each front door.
const seacliffMattresses: VisitSpec = {
  city: "coastal-seacliff", arriveBy: "r83", truck: "box26", season: "autumn", weather: "clear", hour: 10, freight: "none",
  stops: [{ stops: [
    { kind: "pickup", at: "9,0", cargo: "mattresses", units: 4 },
    { kind: "drop", at: "9,2", cargo: "mattresses", units: 2 },
    { kind: "drop", at: "9,1", cargo: "mattresses", units: 2 },
  ] }],
};

// The scrub check's cases (scrub.txt), each with a clock of its own, since the sun's path and an
// unspecified visit's season follow the date.
const AUTUMN_NOON = "2026-10-14T12:00:00-07:00 America/Los_Angeles", SUMMER_AFTERNOON = "2026-07-15T13:00:00-07:00 America/Los_Angeles";
// Visit 0 of seed 659803215 as it played under AUTUMN_NOON, and the next visit's way in, captured
// with make replay SCENARIO=... (tools/replay.ts) at 33:51.6 in.
const handoverVisit0: VisitSpec = {"city":"mainstreet-cedar-junction","arriveBy":"r35","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","hour":12,"index":0,"clock":0,"jobs":659803215,"dressing":2346366478,"gags":3211064200,"drive":659803215,"stops":[{"stops":[{"kind":"pickup","at":"-10,-9","cargo":"mattresses","units":3,"job":25},{"kind":"drop","at":"-10,-12","cargo":"mattresses","units":3,"job":25}],"counter":25,"noSwap":false,"intercity":false},{"stops":[{"kind":"swap","at":"-6,-10","truck":"tractor","job":26},{"kind":"pickup","at":"-11,-10","cargo":"pallets","units":7,"job":26},{"kind":"drop","at":"-6,-8","cargo":"pallets","units":7,"job":26}],"counter":26,"noSwap":false,"intercity":false},{"stops":[{"kind":"swap","at":"-6,-10","truck":"box26","job":28},{"kind":"depart"}],"counter":28,"noSwap":false,"intercity":true}]};
const handoverVisit1: VisitSpec = {"city":"fair-futura","arriveBy":"r64","freight":{"cargo":"plasticPellets","units":4,"truck":"box26"},"index":1,"season":"winter","weather":"snow","snow":true};

export const SCENARIOS: Record<string, Scenario> = {
  "mattress-dock-pickup": { note: "mattresses taken up at a furniture warehouse's loading dock, team lift", visits: { 0: grandCentralMattresses }, start: { stop: 0 } },
  "mattress-drop": { note: "mattresses into an apartment's front door from along the pavement, team lift", visits: { 0: grandCentralMattresses }, start: { stop: 1 } },
  "mattress-door-pickup": { note: "mattresses out of a furniture warehouse's front door, team lift", visits: { 0: saguaroMattresses }, start: { stop: 0 } },
  "mattress-curve-in": { note: "mattresses into a house's front door, the team lift curving in round from along the pavement", visits: { 0: seacliffMattresses }, start: { stop: 2 } },
  "mattress-drop-dusk": { note: "the mattress drop as the lamps come on: the hour at the start set by the scenario", visits: { 0: { ...grandCentralMattresses, hour: undefined } }, hour: 18.25, start: { stop: 1 } },
  "hydrant": { note: "an open fire hydrant across the street from where the mattresses go in (a cast vignette: view=vignette watches it)", visits: { 0: { ...seacliffMattresses, season: "summer", hour: 13, cast: [{ vignette: "hydrant", at: "10,1" }] } }, start: { stop: 2 } },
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
  // cityStart; about 2145.4 s in): from 33:51.6 in the first city, played across it, 114 s in, to
  // 160 s, then scrubbed back across it to 80 s. If the journey changes and the hand-over moves,
  // find it again in a camlog render ("arrived in city 1") and move the start.
  "scrub-handover": { note: "a hand-over from one city to the next", seed: 659803215, visits: { 0: handoverVisit0, 1: handoverVisit1 }, start: { at: 2031.6 }, clock: AUTUMN_NOON },
  // The storybook city: its own traffic (bubble cars, the puff bus), costumed street life and the
  // knitting works' trade (every job its bolts of knitting), a few minutes in.
  "scrub-storybook": { note: "the storybook city's traffic, street life and knitting trade", seed: 3, visits: { 0: { city: "storybook-fizzlebury", cargo: "knitwear", hour: 13, season: "summer", weather: "clear" } }, start: { at: 240 }, clock: SUMMER_AFTERNOON },
  // The pop-up town: its panels fold up and down as the truck drives by (popup-blocks.ts), and
  // their motion is carried in the snapshots (the pop-up theme's pres part). The truck drives through
  // the scrub point (20 s), so panels are moving there; the TICK lines carry the moving panels'
  // motion (`pp`). If the journey changes and the truck is parked across it, move the start so it
  // drives from about 12 s to 28 s (a camlog render's TICK lines give the truck's mode and speed).
  "scrub-popup": { note: "the pop-up town's panels folding as the truck drives by", seed: 3, visits: { 0: { city: "popup-storybrook", hour: 13, season: "summer", weather: "clear" } }, start: { at: 270 }, clock: SUMMER_AFTERNOON },
};
