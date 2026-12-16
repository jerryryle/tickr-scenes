// Test: every catalogue whimsy town has its knitting works (CityPlan.worksBlock), on a shallow
// dock its trucks can reach, and the city after a whimsy one arrives with the works' wonders, a
// whimsy one with its freight in, and no other city with any whimsy goods (journey.ts
// freightFor). Every whimsy facade kind (a FACADE name starting WHIMSY) glows in the whimsy's
// window colours after dark, and every one named SHOP is always lit (facade.ts WHIMSY_WINDOW_KINDS
// and WHIMSY_SHOP_KINDS).
// The optional args are works checked (default 12) and cities each (default 60).
import { STYLES } from "../src/styles.ts";
import { journeyStyle, citiesOfStyle } from "../src/visits.ts";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { CityPlan } from "../src/cityplan.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import { WHIMSY_CARGO, WHIMSY_FREIGHT, WHIMSY_FREIGHT_IN } from "../src/cargo.ts";
import { FACADE } from "../src/facadetiles.ts";
import { WHIMSY_SHOP_KINDS, WHIMSY_WINDOW_KINDS } from "../src/facade.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const fails: string[] = [];
// The works are checked in the whimsy city of a dozen journeys.
const WORKS_N = argv[0] ? Number(argv[0]) : 12, CITIES = argv[1] ? Number(argv[1]) : 60;
let works = 0;
for (let seed = 0; seed < WORKS_N; seed++) {
  const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn");
  const town = citiesOfStyle("whimsy")[seed % citiesOfStyle("whimsy").length];   // (each catalogue whimsy town in turn)
  const plan = new CityPlan(town.key, STYLES.whimsy), id = plan.worksBlock;
  if (id < 0) { fails.push(`seed ${seed}: no knitting works`); continue; }
  const B = plan.graph.blocks[id], L = siteLayout(plan, B.kx, B.kz);
  if (facilityAt(plan, B.kx, B.kz) !== "knittingWorks") fails.push(`seed ${seed}: the works block's facility is ${facilityAt(plan, B.kx, B.kz)}`);
  if (L.kind !== "dock" || L.deep) fails.push(`seed ${seed}: the works' site is ${L.kind}${L.kind === "dock" ? " (deep)" : ""}, not a shallow dock`);
  for (let N = 0; N < CITIES; N++) {
    const f = j.freightFor(N + 1)?.cargo ?? "";
    if (journeyStyle(seed, N).theme?.id === "whimsy" && !WHIMSY_FREIGHT.includes(f)) fails.push(`seed ${seed}: city ${N + 1} after a whimsy city arrives with ${f}, not the works' wonders`);
    if (journeyStyle(seed, N + 1).theme?.id === "whimsy" && !WHIMSY_FREIGHT_IN.includes(f)) fails.push(`seed ${seed}: whimsy city ${N + 1} arrives with ${f}, not its freight in`);
    if (journeyStyle(seed, N).theme?.id !== "whimsy" && journeyStyle(seed, N + 1).theme?.id !== "whimsy" && WHIMSY_CARGO.has(f)) fails.push(`seed ${seed}: city ${N + 1} arrives with ${f}, between cities that aren't whimsy cities`);
  }
  works++;
}
console.log(`knitting works: ${works} of ${WORKS_N} whimsy cities`);
for (const [name, kind] of Object.entries(FACADE)) {
  if (!name.startsWith("WHIMSY")) continue;
  if (!WHIMSY_WINDOW_KINDS.includes(kind)) fails.push(`facade kind ${name} is not in WHIMSY_WINDOW_KINDS: its windows would light in other cities' colours`);
  if (name.includes("SHOP") && !WHIMSY_SHOP_KINDS.includes(kind)) fails.push(`facade kind ${name} is not in WHIMSY_SHOP_KINDS: its shop window would go dark at night`);
}
for (const f of fails.slice(0, 20)) console.log("FAIL " + f);
if (fails.length) proc.exit(1);
