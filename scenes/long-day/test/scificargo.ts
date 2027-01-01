// Test: Overpost's goods (cargo.ts SCIFI_CARGO) are all that is loaded or delivered there, at its own trades and its
// sorting hall only (facilities.ts isScifiFacility), and they are picked up nowhere else but as the freight the city
// before it brings in. Every trade has something to send or to be sent. As test/themecargo.ts does for the other themed towns, it
// plays journeys from the city before to the city after, and checks every step's ledger, every pickup and drop planned,
// and that the picker never draws these goods unless asked. With no Overpost in the catalogue it plays no journey.
// The optional args are seeds (comma separated; default: 1, 2, 3).
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { citiesOfStyle } from "../src/visits.ts";
import { CARGO, CARGO_BY_ID, SCIFI_CARGO, SCIFI_FREIGHT, SCIFI_FREIGHT_IN, SCIFI_TOWN, pickCargo } from "../src/cargo.ts";
import { FAC, facilityAt, isScifiFacility } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { CityPlan } from "../src/cityplan.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { STYLES } from "../src/styles.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
// The cases: each seed's journey with visit 1 set to a catalogue Overpost (visits.ts VisitSpec), the
// catalogue's towns of the style in turn, after a city the seed draws.
const R = 1, TOWNS = citiesOfStyle("scifi");
const SEEDS: number[] = !TOWNS.length ? [] : argv[0] ? argv[0].split(",").map(Number) : [1, 2, 3];
const fails: string[] = [];
// Every trade but a depot sends or is sent something, and every good of the town goes between two of its own trades.
const ofPost = (f: FacilityId) => f === "poSortingHall" || isScifiFacility(f), goods = CARGO.filter((c) => SCIFI_CARGO.has(c.id));
if (goods.length !== SCIFI_CARGO.size) fails.push(`${SCIFI_CARGO.size} goods are named and ${goods.length} are in CARGO`);
for (const f of (Object.keys(FAC) as FacilityId[]).filter(ofPost)) if (!goods.some((c) => c.from.includes(f) || c.to.includes(f))) fails.push(`${f} neither sends nor is sent anything`);
for (const c of goods) if (!c.to.some(ofPost) || (SCIFI_TOWN.has(c.id) && !c.from.every(ofPost))) fails.push(`${c.id} does not go between Overpost's trades`);
// Every block of every catalogue Overpost is one of its trades or the sorting hall.
for (const F of citiesOfStyle("scifi")) {
  const plan = new CityPlan(F.key, STYLES.scifi);
  for (const B of plan.graph.blocks) if (B.inCity && !B.water) {
    const f = facilityAt(plan, B.kx, B.kz);
    if (f !== "poSortingHall" && !isScifiFacility(f)) { fails.push(`${F.id}: block ${B.kx},${B.kz} is a ${f}`); break; }
  }
}
const kinds = new Set<string>();
let pickups = 0, drops = 0, made = 0, steps = 0;
for (const seed of SEEDS) {
  const town = TOWNS[SEEDS.indexOf(seed) % TOWNS.length].id;
  const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn", { visits: { [R]: { city: town } }, probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles } }), seen = new Set<string>();
  const fail = (m: string) => fails.push(`seed ${seed} city ${j.st.city} t${j.st.cityTime.toFixed(0)}: ${m}`);
  // The freight either side.
  const fin = j.freightFor(R)?.cargo ?? "none", fout = j.freightFor(R + 1)?.cargo ?? "none";
  // (From a themed town, what that town sends on.)
  if (!(j.visits.style(R - 1).theme?.freight.out ?? SCIFI_FREIGHT_IN).includes(fin)) fails.push(`seed ${seed}: the Overpost (city ${R}) arrives with ${fin}, not its freight in`);
  if (!SCIFI_FREIGHT.includes(fout)) fails.push(`seed ${seed}: city ${R + 1} after the Overpost arrives with ${fout}, not the sorting hall's`);
  j.seekTo(j.nominalStart(R - 1));
  // (The pickup whose dwell is under way, and what was loaded when it began: it loads part way through.)
  let begun = null as { stop: unknown; loaded: number } | null;
  for (let guard = 400000; guard-- > 0 && j.st.city <= R + 1;) {
    const s0 = j.st.stops[0], dwell = j.st.mode === "dwell";
    if (dwell && s0?.kind === "pickup" && begun?.stop !== s0) begun = { stop: s0, loaded: j.st.loaded };
    j.step(); steps++;
    const st = j.st, here = st.city === R;
    if (st.loaded - st.unloaded !== j.aboardUnits) fail(`ledger ${st.loaded}-${st.unloaded} != ${j.aboardUnits}`);
    if (here) for (const a of st.aboard) if (!SCIFI_CARGO.has(a.cargo) && a.cargo !== fin) { fail(`${a.cargo} aboard`); break; }
    // (A pickup begun loads all its units.)
    if (dwell && s0?.kind === "pickup" && st.stops[0] !== s0 && st.city === R && begun?.stop === s0) {
      if (st.loaded - begun.loaded !== s0.units) fail(`pickup of ${s0.units} ${s0.cargo} at ${s0.site?.name} loaded ${st.loaded - begun.loaded}`);
      else made++;
    }
    for (const s of st.stops) {
      if (s.kind !== "pickup" && s.kind !== "drop") continue;
      const key = `${st.city}/${s.job}/${s.kind}/${s.site?.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const c = CARGO_BY_ID.get(s.cargo)!, own = SCIFI_CARGO.has(s.cargo) || (here && s.job === 0 && s.cargo === fin);
      if (here) {
        if (!own) { fail(`${s.kind} of ${s.cargo} at ${s.site?.name}`); continue; }
        kinds.add(s.cargo);
        if (s.kind === "pickup") pickups++; else drops++;
        const fac = s.site!.fac;
        if (!(s.kind === "pickup" ? c.from : c.to).includes(fac) || (fac !== "poSortingHall" && !isScifiFacility(fac))) fail(`${s.kind} of ${s.cargo} at ${s.site?.name}, a ${fac}`);
      } else if (own) {
        // (Only the freight in, picked up last before, and the freight out, dropped first after.)
        const ok = s.kind === "pickup" ? st.city === R - 1 && s.cargo === fin : st.city === R + 1 && s.job === 0 && s.cargo === fout;
        if (!ok) fail(`${s.kind} of ${s.cargo} at ${s.site?.name} outside the Overpost`);
      }
    }
  }
}
// The picker: whatever a caller's allow-list lets through, it never draws the Overpost goods
// unless asked for them (`own`); asked, it draws only what the allow-list lets through.
const allows: [string, ((c: { id: string }) => boolean) | undefined][] = [["none", undefined], ["everything", () => true], ["the Overpost goods", (c) => SCIFI_CARGO.has(c.id)], ["all ids", (c) => CARGO.some((k) => k.id === c.id)]];
for (const [what, allow] of allows) for (let i = 0; i < 4000; i++) {
  const c = pickCargo((i * 0.618034) % 1, (i * 0.414214) % 1, 0.5, i % 3 === 0 ? "winter" : i % 3 === 1 ? "autumn" : null, allow);
  if (c && SCIFI_CARGO.has(c.id)) { fails.push(`pickCargo with ${what} allowed drew ${c.id} without asking for the Overpost goods`); break; }
}
const drawn = new Set<string>();
for (let i = 0; i < 4000; i++) {
  const c = pickCargo((i * 0.618034) % 1, (i * 0.414214) % 1, 0.5, null, (k) => SCIFI_TOWN.has(k.id), SCIFI_TOWN);
  if (!c || !SCIFI_TOWN.has(c.id)) { fails.push(`pickCargo asked for the Overpost goods drew ${c?.id}`); break; }
  drawn.add(c.id);
}
if (drawn.size !== SCIFI_TOWN.size) fails.push(`pickCargo drew only ${drawn.size} of the ${SCIFI_TOWN.size} Overpost goods`);
console.log(`seeds ${SEEDS.join(",")} (${SEEDS.map((_, i) => TOWNS[i % TOWNS.length].id).join(", ")}): ${steps} steps; in the Overposts ${pickups} pickups (${made} made) and ${drops} drops of ${kinds.size} kinds (${[...kinds].join(", ")})`);
if (SEEDS.length && pickups < 6) fails.push(`only ${pickups} pickups in the Overposts`);
if (SEEDS.length && kinds.size < 5) fails.push(`only ${kinds.size} kinds of Overpost goods moved`);
for (const f of fails.slice(0, 20)) console.log("FAIL " + f);
if (fails.length) proc.exit(1);
