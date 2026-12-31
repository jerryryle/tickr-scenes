// Test: a themed city's goods (cargo.ts), and the exports of a themed city just before it (test/trade.ts), are all that is loaded or delivered in it, at its own trades and works
// only (facilities.ts), and they are picked up nowhere else but as the freight the city before it brings in.
// THEMES lists the themed styles. For each, it plays journeys from the city before a town of the style to the start
// of the city after the one after it, and checks every step's ledger, every pickup and drop planned (its cargo, its
// site's facility among the cargo's sources or receivers and one of the town's own, its handling), that every pickup
// begun loads all its units, and the freight either side (journey.ts freightFor). It also checks that the picker
// never draws the style's goods unless asked, whatever its caller allows, and that no catalogue town of the style
// has a facility of any other city's.
// In the Victorian city, whose facilities carry no mark of their own, that last check and the trades' are left out.
// There a truck is a box truck, and no later city's freight is Victorian unless it is next to a Victorian city.
// Args (all optional): a style, or "all"; and seeds (comma separated; default: 1, 2, 3), each played with the next
// town of the style as its visit 1.
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { citiesOfStyle } from "../src/visits.ts";
import { CARGO, CARGO_BY_ID, pickCargo, WHEELED } from "../src/cargo.ts";
import { FAIR_CARGO, FAIR_FREIGHT, FAIR_FREIGHT_IN, FAIR_TOWN } from "../src/cargo.ts";
import { INK_CARGO, INK_FREIGHT, INK_FREIGHT_IN, INK_TOWN } from "../src/cargo.ts";
import { POP_CARGO, POP_FREIGHT, POP_FREIGHT_IN, POP_TOWN } from "../src/cargo.ts";
import { PUTTY_CARGO, PUTTY_FREIGHT, PUTTY_FREIGHT_IN, PUTTY_TOWN } from "../src/cargo.ts";
import { SURREAL_CARGO, SURREAL_FREIGHT, SURREAL_FREIGHT_IN, SURREAL_TOWN } from "../src/cargo.ts";
import { VIC_CARGO, VIC_FREIGHT, VIC_FREIGHT_IN } from "../src/cargo.ts";
import { WHIMSY_CARGO, WHIMSY_FREIGHT, WHIMSY_FREIGHT_IN, WHIMSY_TOWN } from "../src/cargo.ts";
import { facilityAt, isClayFacility, isFairFacility, isInkFacility, isPopFacility, isSurrealFacility, isWhimsyFacility } from "../src/facilities.ts";
import type { FacilityId } from "../src/facilities.ts";
import { CityPlan } from "../src/cityplan.ts";
import { STYLES } from "../src/styles.ts";
import type { StyleId } from "../src/styles.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
// Each style's goods (`goods`: all that moves in the town; `town`: those its own jobs draw), its freight out and in,
// its works and its trades (none given: not checked).
interface Theme { style: StyleId; goods: Set<string>; town: Set<string>; out: string[]; in: string[]; works?: FacilityId; own?: (f: FacilityId) => boolean }
const THEMES: Theme[] = [
  { style: "whimsy", goods: WHIMSY_CARGO, town: WHIMSY_TOWN, out: WHIMSY_FREIGHT, in: WHIMSY_FREIGHT_IN, works: "knittingWorks", own: isWhimsyFacility },
  { style: "sketch", goods: INK_CARGO, town: INK_TOWN, out: INK_FREIGHT, in: INK_FREIGHT_IN, works: "printingWorks", own: isInkFacility },
  { style: "popup", goods: POP_CARGO, town: POP_TOWN, out: POP_FREIGHT, in: POP_FREIGHT_IN, works: "boxWorks", own: isPopFacility },
  { style: "fair", goods: FAIR_CARGO, town: FAIR_TOWN, out: FAIR_FREIGHT, in: FAIR_FREIGHT_IN, works: "fairground", own: isFairFacility },
  { style: "putty", goods: PUTTY_CARGO, town: PUTTY_TOWN, out: PUTTY_FREIGHT, in: PUTTY_FREIGHT_IN, works: "kdKiln", own: isClayFacility },
  { style: "surreal", goods: SURREAL_CARGO, town: SURREAL_TOWN, out: SURREAL_FREIGHT, in: SURREAL_FREIGHT_IN, works: "owAfternoons", own: isSurrealFacility },
  { style: "victorian", goods: VIC_CARGO, town: VIC_CARGO, out: VIC_FREIGHT, in: VIC_FREIGHT_IN },
];
const SEEDS: number[] = argv[1] ? argv[1].split(",").map(Number) : [1, 2, 3];
// The cases: each seed's journey with visit R set to a catalogue town of the style (visits.ts VisitSpec), the rest of
// its visits the seed's own.
const R = 1;
// The goods go by hand, on the hand truck, rolled or between two.
const BY_HAND = new Set(["carry", "handTruck", "roll", "teamLift"]);
const fails: string[] = [];

function check(T: Theme) {
  const { style, goods, town } = T, vic = style === "victorian", TOWNS = citiesOfStyle(style);
  const bad = (m: string) => fails.push(`${style}: ${m}`), ownPlace = (f: FacilityId) => !T.own || f === T.works || T.own(f);
  // Every block of every catalogue town of the style is one of its trades or its works.
  if (T.own) for (const F of TOWNS) {
    const plan = new CityPlan(F.key, STYLES[style]);
    for (const B of plan.graph.blocks) if (B.inCity && !B.water) {
      const f = facilityAt(plan, B.kx, B.kz);
      if (!ownPlace(f)) { bad(`${F.id}: block ${B.kx},${B.kz} is a ${f}`); break; }
    }
  }
  const kinds = new Set<string>();
  let pickups = 0, drops = 0, made = 0, steps = 0;
  for (const [i, seed] of SEEDS.entries()) {
    const j = new Journey(readConfig({ seed } as SceneEnv), 0, "autumn", { visits: { [R]: { city: TOWNS[i % TOWNS.length].id } } }), seen = new Set<string>();
    const fail = (m: string) => bad(`seed ${seed} city ${j.st.city} t${j.st.cityTime.toFixed(0)}: ${m}`);
    // The freight either side.
    const fin = j.freightFor(R)?.cargo ?? "none", fout = j.freightFor(R + 1)?.cargo ?? "none";
    // (From a themed town, what that town sends on.)
    if (!(j.visits.style(R - 1).theme?.freight.out ?? T.in).includes(fin)) bad(`seed ${seed}: the town (city ${R}) arrives with ${fin}, not its freight in`);
    if (!T.out.includes(fout)) bad(`seed ${seed}: city ${R + 1} after the town arrives with ${fout}, not the town's freight out`);
    // (Into a Victorian town or out of one: the seed may draw one again further on.)
    const isVic = (n: number) => j.visits.style(n).theme?.id === "victorian";
    if (vic) for (let N = 1; N < 30; N++) {
      const f = j.freightFor(N)?.cargo;
      if (!isVic(N) && !isVic(N - 1) && f && goods.has(f)) bad(`seed ${seed}: city ${N} arrives with ${f}`);
    }
    j.seekTo(j.nominalStart(R - 1));
    // (The pickup whose dwell is under way, and what was loaded when it began: it loads part way through.)
    let begun = null as { stop: unknown; loaded: number } | null;
    for (let guard = 400000; guard-- > 0 && j.st.city <= R + 1;) {
      const s0 = j.st.stops[0], dwell = j.st.mode === "dwell";
      if (dwell && s0?.kind === "pickup" && begun?.stop !== s0) begun = { stop: s0, loaded: j.st.loaded };
      j.step(); steps++;
      const st = j.st, here = st.city === R;
      if (st.loaded - st.unloaded !== j.aboardUnits) fail(`ledger ${st.loaded}-${st.unloaded} != ${j.aboardUnits}`);
      if (here) for (const a of st.aboard) if (!goods.has(a.cargo) && a.cargo !== fin) { fail(`${a.cargo} aboard`); break; }
      if (vic && here && st.mode === "dwell" && st.truck !== "box16" && st.truck !== "box26") fail(`working in a ${st.truck}`);
      // (A pickup begun loads all its units.)
      if (dwell && s0?.kind === "pickup" && st.stops[0] !== s0 && here && begun?.stop === s0) {
        if (st.loaded - begun.loaded !== s0.units) fail(`pickup of ${s0.units} ${s0.cargo} at ${s0.site?.name} loaded ${st.loaded - begun.loaded}`);
        else made++;
      }
      for (const s of st.stops) {
        if (s.kind !== "pickup" && s.kind !== "drop") continue;
        const key = `${st.city}/${s.job}/${s.kind}/${s.site?.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const c = CARGO_BY_ID.get(s.cargo)!, own = goods.has(s.cargo) || (here && s.job === 0 && s.cargo === fin);
        if (here) {
          if (!own) { fail(`${s.kind} of ${s.cargo} at ${s.site?.name}`); continue; }
          kinds.add(s.cargo);
          if (s.kind === "pickup") pickups++; else drops++;
          const fac = s.site!.fac;
          if (!(s.kind === "pickup" ? c.from : c.to).includes(fac) || !ownPlace(fac)) fail(`${s.kind} of ${s.cargo} at ${s.site?.name}, a ${fac}`);
          // (In the Victorian city some are wheeled at the driver's side: only those on wheels of their own.)
          if (!BY_HAND.has(c.handling) && !(vic && c.handling === "push" && WHEELED.has(c.id))) fail(`${s.cargo} handled by ${c.handling}`);
        } else if (own) {
          // (Only the freight in, picked up last before, and the freight out, dropped first after.)
          const ok = s.kind === "pickup" ? st.city === R - 1 && s.cargo === fin : st.city === R + 1 && s.job === 0 && s.cargo === fout;
          if (!ok) fail(`${s.kind} of ${s.cargo} at ${s.site?.name} outside the town`);
        }
      }
    }
  }
  // The picker: whatever a caller's allow-list lets through, it never draws the style's goods
  // unless asked for them (`own`); asked, it draws only what the allow-list lets through.
  const allows: [string, ((c: { id: string }) => boolean) | undefined][] = [["none", undefined], ["everything", () => true], ["the style's goods", (c) => goods.has(c.id)], ["all ids", (c) => CARGO.some((k) => k.id === c.id)]];
  for (const [what, allow] of allows) for (let i = 0; i < 4000; i++) {
    const c = pickCargo((i * 0.618034) % 1, (i * 0.414214) % 1, 0.5, i % 3 === 0 ? "winter" : i % 3 === 1 ? "autumn" : null, allow);
    if (c && goods.has(c.id)) { bad(`pickCargo with ${what} allowed drew ${c.id} without being asked`); break; }
  }
  const drawn = new Set<string>();
  for (let i = 0; i < 4000; i++) {
    const c = pickCargo((i * 0.618034) % 1, (i * 0.414214) % 1, 0.5, null, (k) => town.has(k.id), town);
    if (!c || !town.has(c.id)) { bad(`pickCargo asked for the style's goods drew ${c?.id}`); break; }
    drawn.add(c.id);
  }
  if (drawn.size !== town.size) bad(`pickCargo drew only ${drawn.size} of its ${town.size} goods`);
  console.log(`${style}, seeds ${SEEDS.join(",")} (${SEEDS.map((_, i) => TOWNS[i % TOWNS.length].id).join(", ")}): ${steps} steps; in its towns ${pickups} pickups (${made} made) and ${drops} drops of ${kinds.size} kinds (${[...kinds].join(", ")})`);
  if (pickups < 6) bad(`only ${pickups} pickups in its towns`);
  if (kinds.size < 5) bad(`only ${kinds.size} kinds of its goods moved`);
}
const only = argv[0] && argv[0] !== "all" ? THEMES.filter((T) => T.style === argv[0]) : THEMES;
if (!only.length) { console.error(`no themed style ${argv[0]}`); proc.exit(2); }
for (const T of only) check(T);
for (const f of fails.slice(0, 20)) console.log("FAIL " + f);
if (fails.length) proc.exit(1);
