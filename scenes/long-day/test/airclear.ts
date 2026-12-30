// Test: nothing that flies at a delivery in Overpost goes through what the town is built of. Trips are played to its real
// blocks, and at each barge drop (src/crewbarge.ts) the robots, their pallets, the clerk and the driver on the pad, and at each
// stop where a ship hovers over a walkway its hull, the sky crane and its loads (src/crewcrane.ts), are held against every
// triangle that the block's tiles draw. (A door is let be touched at the doorway, which its load goes in by.)
// Args: `tractor`, `flatbed` or `box26`, and `i/n` for the i-th of n shares of its trips.
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { CARGO_BY_ID } from "../src/cargo.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { bargeAt } from "../src/crewbarge.ts";
import { readConfig } from "../src/env.ts";
import { newJourney } from "../src/simrun.ts";
import { SIM_DT } from "../src/sim.ts";
import { truckLayout } from "../src/truckspec.ts";
import { catalogue } from "../src/world.ts";
import { BOX_SHIP, SLED_HULL, airHit, airTriangles, craneParts } from "../tools/cranestops.ts";
import type { AirPart } from "../tools/cranestops.ts";

const [acTruck = "tractor", acShare = "0/1"] = (globalThis as any).process.argv.slice(2), [acI, acN] = acShare.split("/").map(Number);
const acCargo = { tractor: "flatBillboards", flatbed: "noodleReels", box26: "boxInBox" }[acTruck as "tractor"]!, acC = CARGO_BY_ID.get(acCargo)!;
const acTown = fileOf(catalogue().find((c) => c.id === "scifi-overpost")!) as any, acG = new CityPlan(acTown.key, cityStyleOf(acTown), acTown.key, acTown).graph;
const acBlocks: any[] = acTown.blocks.filter((b: any, _: number, all: any[]) => b.doors?.length && (acTruck !== "flatbed" || !acTown.flown.cranes || acG.blocks[all.indexOf(b)].sides.some((d) => acTown.flown.cranes.includes(d)))), acOf = (l: readonly string[]) => acBlocks.filter((b) => l.includes(b.facility));
const acFrom = acOf(acC.from), acTo = acOf(acC.to), acTrips = Array.from({ length: Math.max(acFrom.length, acTo.length) }, (_, i) => [acFrom[i % acFrom.length], acTo[i % acTo.length]]).filter((_, i) => i % acN === acI);
const acBad = new Map<string, string>(), acSeen = new Set<string>();
let acStops = 0, acLost = 0;
for (const [a, b] of acTrips) {
  if (a === b) continue;
  const by = acTruck === "tractor" ? {} : { by: "tube" }, stop = (kind: string, q: any) => ({ kind, at: q.k.join(","), cargo: acCargo, units: Math.min(acC.units[1], acTruck === "tractor" ? 6 : 2), job: 1, ...by });
  const spec = { city: "scifi-overpost", truck: acTruck, season: "autumn", weather: "clear", hour: 13, freight: "none", stops: [{ stops: [stop("pickup", a), stop("drop", b), { kind: "depart" }] }] };
  try {
    const { journey: j } = newJourney({ cfg: readConfig({ seed: 71 } as any), season: "autumn" as const, scenario: { visits: { 0: spec } }, probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles } } as any, 0);
    let was = "", made = 0;
    for (let k = 0; k < 800 / SIM_DT && j.st.city === 0 && made < 2; k++) {
      j.step(); const m = j.st.mode; if (m === was || m !== "dwell") { was = m; continue; }
      was = m; made++;
      const site: any = j.st.stops[0]?.site, key = `${site?.bx},${site?.bz} ${j.st.stops[0]?.kind}`; if (!site || !j.kerbDoor || acSeen.has(key)) continue;
      acSeen.add(key); acStops++;
      const p = j.renderPose({} as any), at = { x: p.x, y: j.pathY(j.st.s), z: p.z, h: p.h }, c = Math.cos(p.h), s = -Math.sin(p.h), tris = airTriangles(j.plan, at);
      const door = [(j.kerbDoor.x - p.x) * c + (j.kerbDoor.z - p.z) * s, (j.kerbDoor.x - p.x) * -s + (j.kerbDoor.z - p.z) * c];
      const hits = (t: number, parts: AirPart[]) => { for (const q of parts) {
        if (acBad.has(`${key} ${q[0]}`)) continue;
        const w = airHit(tris, q);
        if (w) acBad.set(`${key} ${q[0]}`, `${q[0]} at ${site.name} (${key}), ${t.toFixed(1)} s: box ${q.slice(1, 7).map((v) => (v as number).toFixed(1)).join(" ")} by a triangle at ${[0, 1, 2].map((i) => (w[i] + w[i + 3] + w[i + 6]) / 3).map((v) => v.toFixed(1)).join(" ")}, door at ${door.map((v) => v.toFixed(1)).join(" ")}`);
      } };
      const f = j.chores[0].fly, size = CARGO_SHAPE(acCargo);
      if (f?.barge) for (let t = 0; t < f.barge.plan.long; t += 0.1) {
        const N = bargeAt(f.barge.plan, t), parts: AirPart[] = [];
        for (const q of N.bots) if (q.z < door[1] - 0.75 && q.x < 1e9 && !(q.x > truckLayout("tractor").bedRear && Math.abs(q.z) < 1.3)) parts.push([q.load < 0 ? "an empty robot" : "a robot and its pallet", q.x - size[0] / 2, q.load < 0 ? q.y + size[1] - 0.4 : q.y, q.z - 0.56, q.x + size[0] / 2, q.y + size[1] + 0.68, q.z + 0.56, q.yaw]);
        if (N.clerk && N.clerk.z < door[1] - 0.75) parts.push(["the clerk", N.clerk.x - 0.6, N.clerk.y - 0.4, N.clerk.z - 0.6, N.clerk.x + 0.6, N.clerk.y + 0.4, N.clerk.z + 0.6]);
        if (N.pad && N.pad.sink > 0.999) parts.push(["the driver's pad", N.pad.x - 0.6, N.pad.y - 0.2, N.pad.z - 0.6, N.pad.x + 0.6, N.pad.y + 2, N.pad.z + 0.6]);
        hits(t, parts);
      }
      if (f?.crane) for (let t = 0; t < f.crane.plan.long; t += 0.1) hits(t, craneParts(f.crane.plan, t, door[1]));
      if (j.st.hover) hits(0, acTruck === "flatbed" ? SLED_HULL : BOX_SHIP);
    }
    if (made < 2) acLost++;
  } catch (e) { acLost++; console.log(`no trip from ${a.k} to ${b.k}: ${String((e as Error).message ?? e).slice(0, 140)}`); }
}
function CARGO_SHAPE(id: string): readonly number[] { return CARGO_MODELS[id].size; }
const acKinds = new Map<string, number>(); for (const m of acBad.values()) { const w = m.split(" at ")[0]; acKinds.set(w, (acKinds.get(w) ?? 0) + 1); console.log("FAIL", m); }
for (const [w, n] of acKinds) console.log(`${n} times ${w}`);
console.log(`${acTruck}: ${acStops} stops held against the town, ${acBad.size} failures, ${acLost} trips cut short`);
if (acBad.size || acLost || !acStops) (globalThis as any).process.exit(1);
