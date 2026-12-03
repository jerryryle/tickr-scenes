// Test: the pop-up city's goods (cargo.ts POP_CARGO) are all that is loaded or delivered in a
// pop-up city, at its own trades and box works only (facilities.ts isPopFacility), and
// they are picked up nowhere else but as the freight the city before it brings in. It plays
// journeys from the city before a pop-up town to the start of the city after the one after it,
// and checks every step's ledger, every pickup and drop planned (its cargo, its site's facility
// among the cargo's sources or receivers and a pop-up one, its handling), that every pickup
// begun loads all its units, and the freight either side (journey.ts freightFor). It also checks
// that the picker never draws the pop-up goods unless asked, whatever its caller allows, and
// that no catalogue pop-up town has a facility of any other city's.
// The optional args are seeds (comma separated; default: the first three whose first pop-up
// town is city 2 to 5).
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { journeyStyle } from "../src/styles.ts";
import { CARGO, CARGO_BY_ID, POP_CARGO, POP_FREIGHT, POP_FREIGHT_IN, POP_TOWN, pickCargo } from "../src/cargo.ts";
import { facilityAt, isPopFacility } from "../src/facilities.ts";
import { CityPlan } from "../src/city.ts";
import { citiesOfStyle } from "../src/visits.ts";
import { STYLES } from "../src/styles.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const popAt = (seed: number) => { for (let N = 0; N < 12; N++) if (journeyStyle(seed, N).popup) return N; return -1; };
const SEEDS: number[] = argv[0] ? argv[0].split(",").map(Number) : [];
for (let seed = 0; !argv[0] && SEEDS.length < 3 && seed < 400; seed++) if (popAt(seed) >= 2 && popAt(seed) <= 5) SEEDS.push(seed);
// The goods go by hand, on the hand truck, rolled or between two.
const BY_HAND = new Set(["carry", "handTruck", "roll", "teamLift"]);
const fails: string[] = [];
// Every block of every catalogue pop-up town is one of its trades or the box works.
for (const F of citiesOfStyle("popup")) {
  const plan = new CityPlan(F.key, STYLES.popup);
  for (const B of plan.graph.blocks) if (B.inCity && !B.water) {
    const f = facilityAt(plan, B.kx, B.kz);
    if (f !== "boxWorks" && !isPopFacility(f)) { fails.push(`${F.id}: block ${B.kx},${B.kz} is a ${f}`); break; }
  }
}
const kinds = new Set<string>();
let pickups = 0, drops = 0, made = 0, steps = 0;
for (const seed of SEEDS) {
  const R = popAt(seed);
  if (R < 1) { fails.push(`seed ${seed}: no pop-up city in its first 12`); continue; }
  const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn"), seen = new Set<string>();
  const fail = (m: string) => fails.push(`seed ${seed} city ${j.st.city} t${j.st.cityTime.toFixed(0)}: ${m}`);
  // The freight either side.
  const fin = j.freightFor(R)?.cargo ?? "none", fout = j.freightFor(R + 1)?.cargo ?? "none";
  if (!POP_FREIGHT_IN.includes(fin)) fails.push(`seed ${seed}: the pop-up town (city ${R}) arrives with ${fin}, not its freight in`);
  if (!POP_FREIGHT.includes(fout)) fails.push(`seed ${seed}: city ${R + 1} after the pop-up town arrives with ${fout}, not the works'`);
  j.seekTo(j.nominalStart(R - 1));
  // (The pickup whose dwell is under way, and what was loaded when it began: it loads part way through.)
  let begun = null as { stop: unknown; loaded: number } | null;
  for (let guard = 400000; guard-- > 0 && j.st.city <= R + 1;) {
    const s0 = j.st.stops[0], dwell = j.st.mode === "dwell";
    if (dwell && s0?.kind === "pickup" && begun?.stop !== s0) begun = { stop: s0, loaded: j.st.loaded };
    j.step(); steps++;
    const st = j.st, here = st.city === R;
    if (st.loaded - st.unloaded !== j.aboardUnits) fail(`ledger ${st.loaded}-${st.unloaded} != ${j.aboardUnits}`);
    if (here) for (const a of st.aboard) if (!POP_CARGO.has(a.cargo)) { fail(`${a.cargo} aboard`); break; }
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
      const c = CARGO_BY_ID.get(s.cargo)!, own = POP_CARGO.has(s.cargo);
      if (here) {
        if (!own) { fail(`${s.kind} of ${s.cargo} at ${s.site?.name}`); continue; }
        kinds.add(s.cargo);
        if (s.kind === "pickup") pickups++; else drops++;
        const fac = s.site!.fac;
        if (!(s.kind === "pickup" ? c.from : c.to).includes(fac) || (fac !== "boxWorks" && !isPopFacility(fac))) fail(`${s.kind} of ${s.cargo} at ${s.site?.name}, a ${fac}`);
        if (!BY_HAND.has(c.handling)) fail(`${s.cargo} handled by ${c.handling}`);
      } else if (own) {
        // (Only the freight in, picked up last before, and the freight out, dropped first after.)
        const ok = s.kind === "pickup" ? st.city === R - 1 && s.cargo === fin : st.city === R + 1 && s.job === 0 && s.cargo === fout;
        if (!ok) fail(`${s.kind} of ${s.cargo} at ${s.site?.name} outside the pop-up town`);
      }
    }
  }
}
// The picker: whatever a caller's allow-list lets through, it never draws the pop-up goods
// unless asked for them (`own`); asked, it draws only what the allow-list lets through.
const allows: [string, ((c: { id: string }) => boolean) | undefined][] = [["none", undefined], ["everything", () => true], ["the pop-up goods", (c) => POP_CARGO.has(c.id)], ["all ids", (c) => CARGO.some((k) => k.id === c.id)]];
for (const [what, allow] of allows) for (let i = 0; i < 4000; i++) {
  const c = pickCargo((i * 0.618034) % 1, (i * 0.414214) % 1, 0.5, i % 3 === 0 ? "winter" : i % 3 === 1 ? "autumn" : null, allow);
  if (c && POP_CARGO.has(c.id)) { fails.push(`pickCargo with ${what} allowed drew ${c.id} without asking for the pop-up goods`); break; }
}
const drawn = new Set<string>();
for (let i = 0; i < 4000; i++) {
  const c = pickCargo((i * 0.618034) % 1, (i * 0.414214) % 1, 0.5, null, (k) => POP_TOWN.has(k.id), POP_TOWN);
  if (!c || !POP_TOWN.has(c.id)) { fails.push(`pickCargo asked for the pop-up goods drew ${c?.id}`); break; }
  drawn.add(c.id);
}
if (drawn.size !== POP_TOWN.size) fails.push(`pickCargo drew only ${drawn.size} of the ${POP_TOWN.size} pop-up goods`);
console.log(`seeds ${SEEDS.join(",")}: ${steps} steps; in the pop-up towns ${pickups} pickups (${made} made) and ${drops} drops of ${kinds.size} kinds (${[...kinds].join(", ")})`);
if (pickups < 6) fails.push(`only ${pickups} pickups in the pop-up towns`);
if (kinds.size < 5) fails.push(`only ${kinds.size} kinds of pop-up goods moved`);
for (const f of fails.slice(0, 20)) console.log("FAIL " + f);
if (fails.length) proc.exit(1);
