// Test: every stand that Overpost gives to a sky crane (FlownTown.cranes, or where it lists none its tube stops) has room for one (tools/cranestops.ts).
import { cityStyleOf } from "../src/citylooks.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { CARGO } from "../src/cargo.ts";
import { catalogue } from "../src/world.ts";
import { craneBlocked } from "../tools/cranestops.ts";
import { flownStands } from "../tools/flownstands.ts";

const csF = fileOf(catalogue().find((c) => c.id === "scifi-overpost")!) as any, csPlan = new CityPlan(csF.key, cityStyleOf(csF), csF.key, csF), csOn: number[] = csF.flown.cranes ?? csF.flown.stops;
const csTrades = new Set<string>(CARGO.filter((c) => c.handling === "flatbed").flatMap((c) => [...c.from, ...c.to]).filter((f) => f.startsWith("po"))), csWhy = new Map<string, number>(), csOk = new Map<string, number>();
let csBad = 0;
for (const s of flownStands(csPlan, "flatbed")) {
  const fac = csF.blocks[s.block].facility;
  if (!csOn.includes(s.d) || !csTrades.has(fac)) continue;
  const why = craneBlocked(csPlan, s), B = csPlan.graph.blocks[s.block];
  if (why) { csBad++; csWhy.set(why, (csWhy.get(why) ?? 0) + 1); console.log("FAIL", fac, `${B.kx},${B.kz}`, "side", s.d, why); } else csOk.set(fac, (csOk.get(fac) ?? 0) + 1);
}
console.log(`with room: ${[...csOk].map(([f, n]) => `${f} ${n}`).join(", ")}; without: ${[...csWhy].map(([f, n]) => `${f} ${n}`).join(", ") || "none"}`);
if (csBad) (globalThis as any).process.exit(1);
