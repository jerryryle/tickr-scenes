// Rainier Bay's dressing script (make dress CITY=port-rainier-bay): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";

const D = await dresser("port-rainier-bay");

// ---- trees and fronts ---------------------------------------------------------------------------
// Half the broad trees are cherries, a fifth are red maples and the rest are green, a third of those
// conifers. (A tree's place in rainier-bay-look.ts greens is its colour in every season.)
D.edit((r, { block }) => {
  if (r.k === "tree") {
    const [ox, oz] = (r.at as number[] | undefined) ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60], u = D.rand(ox + (r.x as number), oz + (r.z as number), 1), v = D.rand(ox + (r.x as number), oz + (r.z as number), 2);
    if (u < 0.56) { r.kind = 0; r.g = Math.floor(v * 3); } else if (u < 0.74) { r.kind = 0; r.g = 3; } else { r.kind = v < 0.35 ? 1 : 0; r.g = v < 0.6 ? 5 : 4; }
  }
  // (The striped awnings take the place of the plain ones.)
  if ((r.k === "shop" || (r.k === "lotBuilding" && r.use === "shop")) && r.awning !== undefined) delete r.awning;
});

D.write();
