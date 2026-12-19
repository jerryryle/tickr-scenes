// A parked car's list of the triangles that can be seen (src/parkedcull.ts) is for the models as they
// are: the same number of triangles, and no fewer than half of them kept.
import { CAR_KINDS, parkedModel } from "../src/cars.ts";
import { PARKED_SEEN } from "../src/parkedcull.ts";

let pcBad = 0;
for (const k of CAR_KINDS) {
  const all = parkedModel(k, true).count / 3, kept = parkedModel(k).count / 3;
  console.log(`${k}: ${kept} of ${all} triangles`);
  if (PARKED_SEEN[k][0] !== all || kept < all / 2 || kept === all) { pcBad++; console.error(`${k}: src/parkedcull.ts is out of date: run make parkedcull`); }
}
if (pcBad) (globalThis as any).process.exit(1);
console.log("parkedcull: ok");
