// The places in Overpost where a ship hovers at a tube stop, and whether it can fly to each and away again. At a tube stop
// it is HOVER over the deck, near the height of the tubes, so it needs clear air along the street to rise there from its
// deck's height and to drop back to it. At that height it is clear of every tube, and any other leg can be flown from there.
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import type { CityPlan } from "../src/cityplan.ts";
import { FLOWN_LANES, HOVER, TUBE_SIDE, doorAhead, flownGoals, planClimb } from "../src/flight.ts";
import { stopGoals, truckNose, truckTail } from "../src/journey.ts";
import type { DriverProbes } from "../src/cityprobes.ts";
import { setLaneGap } from "../src/route.ts";
import type { Route } from "../src/route.ts";
import { truckExtents } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import type { TownSolid } from "./townsolid.ts";

export interface FlownStand { block: number; d: number; after: number; rise: boolean; drop: boolean }   // (d: the face it stands by)
// (`tube`: the places at tube stops; else those at ramp stops, by the deck. `rise`: whether a ship can fly in there, and `drop`, out.)
export function flownStands(plan: CityPlan, truck: TruckModel, tube = true): FlownStand[] {
  setLaneGap(FLOWN_LANES);   // (as a journey does in the town)
  const T = plan.flown!, G = plan.graph, X = truckExtents(truck), out: FlownStand[] = [], probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles } as DriverProbes;
  const into: number[][] = G.streets.flatMap(() => [[], []]), town = (d: number) => G.streets[d >> 1].inCity;
  into.forEach((_, d) => { if (town(d)) for (const m of G.movesFrom(d)) if (town(m.to)) into[m.to].push(d); });
  for (const B of G.blocks) {
    if (!B.inCity) continue;
    const doors = kerbDoors(plan, B.kx, B.kz), y = T.lanes + T.levels[B.id];
    if (tube && !doors.some((q) => q)) continue;
    const doorA = (d: number) => { const q = doors[B.sides.indexOf(d)]; return q ? G.toFace(d, q.x, q.z)[0] : null; };
    for (const g of flownGoals(G, stopGoals(plan, probes, B.kx, B.kz, "kerb", truck).goals, doorA, doorAhead(truck, tube), X.front)) {
      const len = (d: number) => G.streets[d >> 1].len, flies = (r: Partial<Route>, y0: number, y1: number) => !!planClimb(G, T, { nose: truckNose(truck), tail: truckTail(truck), ...r } as Route, y0, y1, X.front, X.rear);
      const rise = into[g.d].some((p) => (!g.straight || G.movesFrom(p).some((m) => m.to === g.d && m.move === "S")) && into[p].some((q) => flies({ d: q, before: len(q) - 12, edges: [p, g.d], after: g.after, ...(tube && { hover: HOVER, sideIn: TUBE_SIDE }) }, y, y + (tube ? HOVER : 0))));
      const drop = G.movesFrom(g.d).some((m) => town(m.to) && G.movesFrom(m.to).some((n) => flies({ d: g.d, before: len(g.d) - g.after, edges: [m.to, n.to], after: Math.min(48, len(n.to) - 8), ...(tube && { sideOut: TUBE_SIDE }) }, y + (tube ? HOVER : 0), y)));
      out.push({ block: B.id, d: g.d, after: g.after, rise, drop });
    }
  }
  return out;
}
// The air a tube is to keep out of so that a ship can come and go at the stands given: over their side of the street, along
// the block and STAND_RUN m past its ends, from under the ship at its deck's height to over it where it hovers.
const STAND_RUN = 45, STAND_ACROSS = [-9.5, 5];   // m (across: from the street's edge, towards the block)
export function standRoom(plan: CityPlan, stands: readonly FlownStand[]): TownSolid {
  const G = plan.graph, T = plan.flown!, boxes = stands.map((s) => {
    const y = T.lanes + T.levels[s.block], len = G.faceLen(s.d), pts = [-STAND_RUN, len + STAND_RUN].flatMap((a) => STAND_ACROSS.map((n) => { const q = G.facePt(s.d, a, n); return [q.x, q.z]; }));
    return [Math.min(...pts.map((p) => p[0])), y - 1.2, Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), y + HOVER + 5.4, Math.max(...pts.map((p) => p[1]))];
  });
  return (x0, y0, z0, x1, y1, z1) => boxes.some((b) => x1 > b[0] && x0 < b[3] && y1 > b[1] && y0 < b[4] && z1 > b[2] && z0 < b[5]);
}
