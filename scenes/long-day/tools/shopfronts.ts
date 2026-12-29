// Where the shop fronts of a flown town stand out over the walkways of its decks, at the height of a body (flight.ts FlownTown.fronts):
// its walkers step out round them (crowd.ts), and its scenes keep from in front of the deepest (city-scifi/life.ts).
import type { CityPlan } from "../src/cityplan.ts";
import { STREET_HALF } from "../src/cityfile.ts";
import { DECK_FROM, DECK_WALL } from "../src/flight.ts";
import { CURB_H } from "../src/grid.ts";
import type { TownSolid } from "./townsolid.ts";

const SHF_LOW = 0.3, SHF_HIGH = 1.7;             // m over the deck: what is lower is stepped over, and what is higher is walked under
const SHF_FROM = 2.2, SHF_TO = DECK_WALL - 0.05; // m in from the deck's edge: past the furniture along the railing, to where windows and doors stand out a little from every wall
const SHF_STEP = 0.5, SHF_NEAR = 0.15;           // m along the walkway between looks, and how near alike in depth two places are one front

export function shopFronts(plan: CityPlan, solid: TownSolid): number[][] {
  const G = plan.graph, out: number[][] = [], cm = (v: number) => Math.round(v * 100) / 100;
  for (const B of G.blocks) if (B.inCity) for (const f of B.sides) {
    const y = plan.decks.blockBase(B.id) + CURB_H, row = [f];
    for (let a = 10; a < 50; a += SHF_STEP) {
      let n = SHF_FROM;
      for (; n < SHF_TO; n += 0.05) {
        const p = G.facePt(f, a, DECK_FROM + n - STREET_HALF), q = G.facePt(f, a + SHF_STEP, DECK_FROM + n + 0.05 - STREET_HALF);
        if (solid(Math.min(p.x, q.x), y + SHF_LOW, Math.min(p.z, q.z), Math.max(p.x, q.x), y + SHF_HIGH, Math.max(p.z, q.z))) break;
      }
      if (n >= SHF_TO) continue;
      const k = row.length;
      if (k > 1 && row[k - 2] === a && Math.abs(row[k - 1] - n) < SHF_NEAR) { row[k - 2] = a + SHF_STEP; row[k - 1] = cm(Math.min(row[k - 1], n)); } else row.push(a, a + SHF_STEP, cm(n));
    }
    if (row.length > 1) out.push(row);
  }
  return out;
}
