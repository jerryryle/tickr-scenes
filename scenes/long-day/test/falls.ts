// Test: the waterfall recipe (src/falls.ts) draws its water at the heights its profile lists,
// whatever the ground under it and whichever way it faces, and at a bounded cost. It builds a stand-in
// falls and those of Maple Falls, Brickport and Willow Creek on two stand-in grounds under three headings and fails if a vertex of
// the water lies below the profile, if level water stands more than LEAP over it, if the water does
// not reach the profile's ends, if it is more than two meshes or TRIS triangles, or if two builds
// differ. It also checks that every tile within 120 m of the lip names the lip's tile as a home and
// none past 200 m does, that the recipe is lifted by 0, and that its contents row gives the same
// recipe back.
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { inFrame, recipeLift } from "../src/city.ts";
import { DC } from "../src/decor.ts";
import { CONTENTS, drawRecipe, recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { FallsBuilder, fallsHomes, fallsOf } from "../src/falls.ts";
import { PoolBuilder } from "../src/atmosphere.ts";
import { TILE } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { CityPlan } from "../src/cityplan.ts";
import { STYLES } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";

const LEAP = 1.6, TRIS = 7500;
const STAND_IN = [-28, 68.5, 11, -5, 68.3, 11, 0, 67.6, 12, 10, 43, 15, 15, 42.4, 17, 24, 20, 15, 30, 19.4, 19, 38.5, -1.3, 20, 46, -1.5, 30, 76, -1.5, 28];
{
  const errs: string[] = [], X = 130, Z = -70;
  let most = 0, stone = 0;
  const own = ["mainstreet-maple-falls", "brick-brickport", "mainstreet-willow-creek"].flatMap((id) => {
    const F = cityById(id)!, falls = fallsOf(new CityPlan(F.key, STYLES[F.style]));
    if (!falls.length) errs.push(`${F.name}: no waterfall in its contents`);
    return falls.map((C, i) => [`${F.name} ${i + 1}`, C.r.prof as number[]] as const);
  });
  for (const [town, prof] of [["stand-in", STAND_IN], ...own] as const) {
    const P = Array.from({ length: prof.length / 3 }, (_, i) => prof.slice(3 * i, 3 * i + 3));
    const surf = (z: number) => { let i = 1; while (i < P.length - 1 && P[i][0] < z) i++; const [z0, y0] = P[i - 1], [z1, y1] = P[i]; return y0 + (y1 - y0) * Math.min(1, Math.max(0, (z - z0) / (z1 - z0))); };
    for (const yaw of [0, Math.PI / 2, 2.1]) for (const ground of [0, 40]) {
      const r: Recipe = { k: "falls", at: [X, Z, yaw], prof }, name = `${town}, yaw ${yaw.toFixed(2)}, ground ${ground}`;
      const plan = { ground: { flat: false, at: () => ground, blockBase: () => ground }, climate: null, graph: { blocks: [{ id: 0 }] }, contents: { blocks: new Map([[0, [r]]]) } } as unknown as CityPlan;
      if (recipeLift(plan, { id: 0 } as CBlock, r) !== 0) errs.push(`${name}: the recipe is lifted`);
      if (JSON.stringify(recipeOf(rowOf(r))) !== JSON.stringify(r)) errs.push(`${name}: the recipe's row gives back another recipe`);
      const draw = () => {
        const F = new FallsBuilder(), s = new Batch();
        Object.assign(DC, { plan, falls: F, pools: new PoolBuilder(), plates: null, lampSites: [] }); CONTENTS.ox = 120; CONTENTS.oz = -120;
        drawRecipe(r, s, s, (f, fn) => inFrame(f, [s], fn));
        stone = Math.max(stone, s.build(new THREE.MeshLambertMaterial())!.geometry.attributes.position.count / 3);
        return F;
      };
      const F = draw(), meshes = F.build(), p = F.water.pos, sn = Math.sin(yaw), cs = Math.cos(yaw);
      let z0 = Infinity, z1 = -Infinity, low = 0, high = 0;
      for (let i = 0; i < p.length; i += 3) {
        const dx = p[i] + 120 - X, dz = p[i + 2] - 120 - Z, z = sn * dx + cs * dz;
        z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        low = Math.min(low, p[i + 1] - surf(z)); if (z > P[P.length - 3][0] + 2 || z < 0) high = Math.max(high, p[i + 1] - surf(z));
      }
      if (low < -0.05) errs.push(`${name}: the water lies ${(-low).toFixed(2)} m under its profile`);
      if (high > LEAP) errs.push(`${name}: level water stands ${high.toFixed(2)} m over its profile`);
      if (z0 > P[0][0] + 0.1 || z1 < P[P.length - 1][0] - 0.1) errs.push(`${name}: the water runs ${z0.toFixed(1)} to ${z1.toFixed(1)} m, not the whole profile`);
      const tris = meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
      most = Math.max(most, tris);
      if (meshes.length > 2 || tris > TRIS) errs.push(`${name}: ${meshes.length} meshes, ${tris} triangles`);
      const again = draw();
      if (JSON.stringify([again.water.pos, again.air.pos, again.air.flow]) !== JSON.stringify([p, F.air.pos, F.air.flow])) errs.push(`${name}: two builds differ`);
      const hx = Math.floor(X / TILE), hz = Math.floor(Z / TILE);
      for (let cx = hx - 6; cx <= hx + 6; cx++) for (let cz = hz - 6; cz <= hz + 6; cz++) {
        const d = Math.hypot((cx + 0.5) * TILE - X, (cz + 0.5) * TILE - Z), h = fallsHomes(plan, cx, cz), named = h.some((v, i) => i % 2 === 0 && v === hx && h[i + 1] === hz);
        if (d < 120 && !named) errs.push(`${name}: tile ${cx},${cz}, ${d.toFixed(0)} m off, does not name the lip's tile`);
        if (d > 200 && h.length) errs.push(`${name}: tile ${cx},${cz}, ${d.toFixed(0)} m off, names the lip's tile`);
      }
    }
  }
  if (errs.length) { for (const e of errs.slice(0, 20)) console.log("FAIL: " + e); (globalThis as any).process.exit(1); }
  console.log(`ok: the falls follows its profile under every heading, at most ${most} triangles in 2 meshes and ${stone} of stone in its chunk's own`);
}
