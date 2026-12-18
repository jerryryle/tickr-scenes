// Test: the waterfall recipe (src/falls.ts) draws its water at the heights its profile lists,
// whatever the ground under it and whichever way it faces, and at a bounded cost. It builds a stand-in
// falls and those of Maple Falls and Brickport on two stand-in grounds under three headings and fails if a vertex of
// the water lies below the profile, if level water stands more than LEAP over it, if the water does
// not reach the profile's ends, if it is more than two meshes or TRIS triangles, or if two builds
// differ. It also checks that every tile within 120 m of the lip names the lip's tile as a home and
// none past 200 m does, that the recipe is lifted by 0, and that its contents row gives the same
// recipe back. Last it checks a creek, and Willow Creek's own reaches.
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { inFrame, recipeLift } from "../src/city.ts";
import { DC } from "../src/decor.ts";
import { CONTENTS, drawRecipe, recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { FallsBuilder, fallsHomes, fallsNear, fallsOf } from "../src/falls.ts";
import { PoolBuilder } from "../src/atmosphere.ts";
import { TILE, inPoly } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { cityById } from "../src/visits.ts";

const LEAP = 1.6, TRIS = 7500;
const STAND_IN = [-28, 68.5, 11, -5, 68.3, 11, 0, 67.6, 12, 10, 43, 15, 15, 42.4, 17, 24, 20, 15, 30, 19.4, 19, 38.5, -1.3, 20, 46, -1.5, 30, 76, -1.5, 28];
{
  const errs: string[] = [], X = 130, Z = -70;
  let most = 0, stone = 0;
  const own = ["mainstreet-maple-falls", "brick-brickport"].flatMap((id) => {
    const F = cityById(id)!, falls = fallsOf(new CityPlan(F.key, cityStyleOf(F)));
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
  // A creek, 100 m of level water 12 m wide on grass banks, is one mesh of few triangles with the streets' fog, is
  // named by every tile it reaches and none far off, and paints no rock.
  for (const yaw of [0, 0.6]) {
    const r: Recipe = { k: "falls", at: [X, Z, yaw], prof: [-50, 3, 12, 50, 3, 12], creek: true }, name = `creek, yaw ${yaw}`;
    const ground = (x: number, z: number) => Math.abs(Math.cos(yaw) * (x - X) - Math.sin(yaw) * (z - Z)) < 6.5 ? 2.1 : 3.2;
    const plan = { ground: { flat: false, at: ground, blockBase: () => 3 }, climate: null, graph: { blocks: [{ id: 0 }] }, contents: { blocks: new Map([[0, [r]]]) } } as unknown as CityPlan;
    const F = new FallsBuilder(), s = new Batch();
    Object.assign(DC, { plan, falls: F, pools: new PoolBuilder(), plates: null, lampSites: [] }); CONTENTS.ox = 120; CONTENTS.oz = -120;
    drawRecipe(r, s, s, (f, fn) => inFrame(f, [s], fn));
    const meshes = F.build(), tris = meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
    if (meshes.length !== 1 || tris > 700) errs.push(`${name}: ${meshes.length} meshes, ${tris} triangles`);
    if (s.build(new THREE.MeshLambertMaterial())) errs.push(`${name}: it draws stone of its own`);
    if (F.water.glow.some((v) => v !== -1)) errs.push(`${name}: its water does not take the streets' fog`);
    if (JSON.stringify(recipeOf(rowOf(r))) !== JSON.stringify(r)) errs.push(`${name}: the recipe's row gives back another recipe`);
    if (fallsNear(plan, X, Z) !== 0 || fallsNear(plan, X, Z, true) !== Infinity) errs.push(`${name}: its banks are wet rock, or its water is not water`);
    const hx = Math.floor(X / TILE), hz = Math.floor(Z / TILE);
    for (let z = -50; z <= 50; z += 5) { const wx = X + Math.sin(yaw) * z, wz = Z + Math.cos(yaw) * z; if (fallsHomes(plan, Math.floor(wx / TILE), Math.floor(wz / TILE)).join() !== [hx, hz].join()) errs.push(`${name}: the tile ${z} m down it does not name its tile`); }
    if (fallsHomes(plan, hx + 2, hz).length) errs.push(`${name}: a tile 120 m off names it`);
  }
  // Willow Creek's own reaches, on their own banks: each is a creek whose water follows its profile, with the
  // streets' fog, in at most two meshes, and its bed lies under it all the way down its middle, from bridge to bridge.
  {
    const F = cityById("mainstreet-willow-creek")!, plan = new CityPlan(F.key, cityStyleOf(F)), reaches = fallsOf(plan);
    if (reaches.length < 10) errs.push(`${F.name}: ${reaches.length} creek recipes in its contents`);
    reaches.forEach(({ r, creek, b, x, z, s: sn, c: cs, P }, i) => {
      const B = new FallsBuilder(), s = new Batch(), name = `${F.name}'s creek ${i + 1}`;
      Object.assign(DC, { plan, falls: B, pools: new PoolBuilder(), plates: null, lampSites: [] }); CONTENTS.ox = x; CONTENTS.oz = z;
      drawRecipe(r, s, s, (f, fn) => inFrame(f, [s], fn));
      const surf = (d: number) => { let k = 1; while (k < P.length - 1 && P[k][0] < d) k++; const [d0, y0] = P[k - 1], [d1, y1] = P[k]; return y0 + (y1 - y0) * Math.min(1, Math.max(0, (d - d0) / (d1 - d0))); };
      const meshes = B.build(), tris = meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0), p = B.water.pos;
      let low = 0;
      for (let k = 0; k < p.length; k += 3) low = Math.min(low, p[k + 1] - surf(sn * p[k] + cs * p[k + 2]));
      for (let d = P[0][0] + 5; d < P[P.length - 1][0] - 5; d += 2) if (inPoly(b.poly, x + sn * d, z + cs * d) && plan.ground.at(x + sn * d, z + cs * d) > surf(d) - 0.3) errs.push(`${name}: its bed shows ${d.toFixed(0)} m down it`);
      if (!creek) errs.push(`${name}: it is not marked as a creek`);
      if (low < -0.05) errs.push(`${name}: the water lies ${(-low).toFixed(2)} m under its profile`);
      if (!meshes.length || meshes.length > 2 || tris > TRIS) errs.push(`${name}: ${meshes.length} meshes, ${tris} triangles`);
      if (B.water.glow.some((v) => v !== -1)) errs.push(`${name}: its water does not take the streets' fog`);
    });
  }
  if (errs.length) { for (const e of errs.slice(0, 20)) console.log("FAIL: " + e); (globalThis as any).process.exit(1); }
  console.log(`ok: the falls follows its profile under every heading, at most ${most} triangles in 2 meshes and ${stone} of stone in its chunk's own`);
}
