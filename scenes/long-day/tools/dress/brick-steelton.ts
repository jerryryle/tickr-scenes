// Steelton's dressing script (make dress CITY=brick-steelton): three tower cranes on the streets
// the truck uses most. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import type { Recipe } from "../../src/contents.ts";
import { BLOCK } from "../../src/grid.ts";
import { STE_BARE } from "../../src/city-brick/steelton-look.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";

const D = await dresser("brick-steelton");
// The buildings of the streets' history go up first. make streets ARGS=brick-steelton comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
D.rebuilt();
const steCranes: { at: [number, number, number]; h: number }[] = [];

// A girder reaches 26 m from the mast as its jib turns. Its foot must clear every roof in that
// circle, so measure the stock city's highest surface there and put the slewing ring 14 m over it.
// The load's lowest flange is 11 m below the ring. Sites that would need a mast over 48 m are left
// to the low-rise streets instead.
function steHeight(x: number, z: number): number {
  let top = 0;
  for (let dx = -27; dx <= 27; dx += 3) for (let dz = -27; dz <= 27; dz += 3) {
    if (Math.hypot(dx, dz) <= 27) top = Math.max(top, D.topAt(x + dx, z + dz));
  }
  return Math.max(34, Math.ceil(top + 14));
}

for (const [st] of D.busiest(700)) {
  if (steCranes.length >= 3) break;
  if (!st.inCity || st.len < 45) continue;
  let placed = false;
  for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    for (const side of [1, -1]) {
      const at = D.onStreet(st.id, st.len * f, side * (st.half - st.kerb + 1.4));
      if (steCranes.some((c) => Math.hypot(c.at[0] - at[0], c.at[1] - at[1]) < 300)) continue;
      if (!D.fits(at[0], at[1]) || !D.clear(at[0], at[1], 1.1)) continue;
      const h = steHeight(at[0], at[1]);
      if (h > 48) continue;
      D.stand(at[0], at[1], 1.1);
      D.addToStreet(st.id, "steCrane", at, { h });
      steCranes.push({ at, h });
      console.log(`crane ${steCranes.length}: ${st.name ?? `street ${st.id}`} at ${at[0].toFixed(1)}, ${at[1].toFixed(1)}, ${h} m; near ${(100 * D.nearShare(at[0], at[1], 120)).toFixed(1)}% of the truck's time`);
      placed = true;
      break;
    }
    if (placed) break;
  }
}
if (steCranes.length !== 3) throw new Error(`found only ${steCranes.length} clear crane sites`);
// The works leave room for each billboard and mural.
for (const b of D.blocks) for (const r of b.recipes) if ((r.k === "billboard" || r.k === "mural") && !STE_BARE.some(([x, z, board, ...walls]) => x === r.at?.[0] && z === r.at?.[1] && (r.k === "mural" ? walls.length : board))) throw new Error(`the ${r.k} at ${r.at} is not in STE_BARE`);
D.write();
