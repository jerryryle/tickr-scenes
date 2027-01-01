// The countryside round the city in its own tiles: fields, farms and the road in's corridor
// (city.ts draws it where a tile has no city block).
import { hash2 } from "./rng.ts";
import { Batch } from "./geom.ts";
import { DRAW, place } from "./contents.ts";
import { seasonGreens, seasonGround } from "./climate.ts";
import { DC } from "./decor.ts";
import { BIOME_OF, BIOMES, landTree } from "./biomes.ts";
import { BLOCK, STREET, RING } from "./grid.ts";
import { CityGraph } from "./citygraph.ts";
import { CITY_HI, CITY_LO, cityDistance, gateEnd } from "./citylimits.ts";
import { CT } from "./palette.ts";
import { lerpColor, shade } from "./colour.ts";
import type { Rand } from "./rng.ts";
import { CityPlan } from "./cityplan.ts";
import { SAND, SEA_Y, cm2 } from "./citykit.ts";
import { RING_CELL } from "./ground.ts";

// ---- the countryside round the city -------------------------------------------------------------
// Chunks outside the town's land (outline.ts), out to RING blocks past the square: the land under
// the town's outermost streets and its gate streets where they run, farmland or wild land of the
// city's biome (countryworld.ts looks), and none in the sea. The highway's corridor out of each gate stays clear: the country road is drawn there.
export function inGateCorridor(plan: CityPlan, wx: number, wz: number, margin = 13) {
  for (const g of plan.graph.gates) {
    if (!g) continue;
    const e = gateEnd(g), fx = Math.cos(e.h), fz = -Math.sin(e.h);
    const along = (wx - e.x) * fx + (wz - e.z) * fz, across = Math.abs((wx - e.x) * -fz + (wz - e.z) * fx);
    if (along > -2 && along < (RING + 1) * BLOCK && across < margin) return true;
  }
  return false;
}
// (Its streets and intersections are the graph's: cityBatches draws them; this is the land.)
export function buildOutskirts(ground: Batch, solid: Batch, plan: CityPlan, cx: number, cz: number, rnd: Rand) {
  if (cityDistance(cx, cz) > RING) return;
  const G = plan.graph, O = plan.outline, c = plan.climate, id = BIOME_OF[plan.style.id], b = BIOMES[id];
  // (A city whose look names a land colour has it round the town, in the season's shade and in two tones, and it gives way
  // to the biome's over the ring, in patches, so that the country road's land meets its own colour.)
  const g0 = c ? seasonGround(b.ground, c) : b.ground, g1 = c ? seasonGround(b.ground2, c) : b.ground2;
  const own = plan.style.townGround === undefined || plan.style.theme ? null : c ? seasonGround(plan.style.townGround, c) : plan.style.townGround;
  const own2 = own === null ? 0 : shade(own, 0.93);
  const spread = (mine: number, wx: number, wz: number, land: number) => {
    const lo = CITY_LO * BLOCK, hi = (CITY_HI + 1) * BLOCK, d = Math.hypot(Math.max(lo - wx, wx - hi, 0), Math.max(lo - wz, wz - hi, 0)) / BLOCK;
    const patch = (m: number, salt: number) => hash2(Math.floor(wx / m), Math.floor(wz / m), plan.seed, salt) - 0.5;
    return lerpColor(mine, land, Math.min(1, Math.max(0, (d - 1.9) / 1.6 + 0.5 * patch(48, 0x6b) + 0.35 * patch(24, 0x6c))));
  };
  const fields = b.fields?.map((f) => c ? seasonGround(f, c) : f);
  const keep = id === "whimsy", greens = c && !keep ? seasonGreens(b.greens, c) : b.greens, cgreens = c && !keep ? seasonGreens(b.greens, c, true) : b.greens;
  const ox = cx * BLOCK, oz = cz * BLOCK, line = plan.elevatedSides(cz).includes(cx < (CITY_LO + CITY_HI) / 2 ? -1 : 1);
  // A themed city may have a gate over the street in, just inside where the road arrives, on every
  // road out of town or the first (ThemeBuild.gate).
  for (const eg of CT?.gate ? (CT.gate.all ? G.gates : [G.gates[0]]) : []) {
    if (!eg) continue;
    const e = gateEnd(eg), fx = Math.cos(e.h), fz = -Math.sin(e.h), x = e.x - fx * 6, z = e.z - fz * 6;
    if (Math.floor(x / BLOCK) !== cx || Math.floor(z / BLOCK) !== cz) continue;
    CT!.gate!.draw(solid, plan, x - ox, z - oz, fx, fz, STREET / 2 + 1.6);
  }
  // (Covered: a city block's, or a river's, over it. Streets lie over the land, which runs under them.)
  const covered = (wx: number, wz: number) => { const B = G.blockAt(wx, wz); return !!B && (B.inCity || B.water); };
  // Ground in 12 m cells: fields in farm country, patchy grass elsewhere, none where a block covers
  // it or out in the sea; beside the sea a cell goes down to the water, a solid edge. A few cm below
  // the country road's land (countryworld.ts), which overlaps this ring where they meet: at the
  // same height the two flickered against each other. A cell has no side where it meets another: the sides are
  // darker than the land, and twinkled through the seams as broken lines, most of all on snow.
  // In a hill town (ground.ts) each cell is four squares of the ring's grid at the ring's heights,
  // each cut corner to corner as Ground.ring cuts it, so the land is where the ground says.
  const gr = plan.ground, gn = BLOCK / RING_CELL + 1, ys = gr.flat ? null : new Float64Array(gn * gn);
  if (ys) for (let i = 0; i < gn; i++) for (let j = 0; j < gn; j++) ys[j * gn + i] = gr.ring(ox + i * RING_CELL, oz + j * RING_CELL) - 0.11;
  let land = 0;
  for (let x = 0; x < BLOCK - 0.01; x += 12) for (let z = 0; z < BLOCK - 0.01; z += 12) {
    const wx = ox + x + 6, wz = oz + z + 6;
    if (O.seaward(wx, wz) || covered(wx, wz)) continue;
    land++;
    const first = hash2(Math.floor(wx / 36), Math.floor(wz / 36), plan.seed, 0x6a) < 0.6;
    const land0 = fields ? fields[Math.floor(hash2(Math.floor(wx / 48), Math.floor(wz / 36), plan.seed, 0xf1e) * fields.length)] : first ? g0 : g1;
    const col = own === null ? land0 : spread(first ? own : own2, wx, wz, land0);
    const coast = O.sea !== null && [[12, 0], [-12, 0], [0, 12], [0, -12]].some(([dx, dz]) => O.seaward(wx + dx, wz + dz));
    // (A coastal town's coast is sand, as the country road's is: countryworld.ts.)
    if (CT?.outskirtCell) { CT.outskirtCell(ground, x, z, wx, wz, plan.seed); continue; }   // (a themed city's own land: ThemeBuild.outskirtCell)
    if (coast) ground.boxFaces([[12, 0], [-12, 0], null, null, [0, 12], [0, -12]].reduce((m, d, i) => d && (O.seaward(wx + d[0], wz + d[1]) || covered(wx + d[0], wz + d[1])) ? m | 1 << i : m, 4), x + 6, (-0.11 + SEA_Y - 0.1) / 2, z + 6, 12, -0.11 - SEA_Y + 0.1, 12, plan.style.id === "coastal" ? SAND : col);
    else if (ys) {
      for (let i = x / RING_CELL; i < (x + 12) / RING_CELL; i++) for (let j = z / RING_CELL; j < (z + 12) / RING_CELL; j++) {
        const x0 = i * RING_CELL, z0 = j * RING_CELL, x1 = x0 + RING_CELL, z1 = z0 + RING_CELL, y00 = ys[j * gn + i], y10 = ys[j * gn + i + 1], y01 = ys[(j + 1) * gn + i], y11 = ys[(j + 1) * gn + i + 1];
        ground.tri(x0, y00, z0, x1, y10, z0, x1, y11, z1, col); ground.tri(x0, y00, z0, x1, y11, z1, x0, y01, z1, col);
      }
    } else ground.boxTop(x + 6, -0.16, z + 6, 12, 0.1, 12, col);
  }
  if (!land || plan.contents) return;   // (a city whose file lists its contents: its own trees and rocks, drawn with the tile's)
  // Trees and rocks, clear of the highway out of town (nor under an elevated line, nor the
  // freeway), the streets and blocks, and the sea.
  const clear = (x: number, z: number) => !O.seaward(ox + x, oz + z) && !G.blockNear(ox + x, oz + z, 3) && !nearStreet(G, ox + x, oz + z, 3) && !inGateCorridor(plan, ox + x, oz + z) && !(line && Math.abs(z - 9) < 7) && !plan.freewayFrame?.corridor(ox + x, oz + z);
  const n = Math.floor(b.density * 0.0024 * 144 * land + rnd());
  for (let k = 0; k < n; k++) {
    const x = 2 + rnd() * (BLOCK - 4), z = 2 + rnd() * (BLOCK - 4);
    if (!clear(x, z)) continue;
    const kind = b.trees[Math.floor(rnd() * b.trees.length)], gs = kind === "conifer" || kind === "cypress" || kind === "cactus" ? cgreens : greens;
    place("landTree", { x: cm2(x), z: cm2(z), kind, g: Math.floor(rnd() * gs.length) }, ground, solid, rnd);
  }
  if (rnd() < b.rocks) { const x = rnd() * BLOCK, z = rnd() * BLOCK; if (clear(x, z)) place("rock", { x: cm2(x), z: cm2(z), r: cm2(0.5 + rnd() * 1.4) }, ground, solid, rnd); }
}
// A tree of the countryside round the town (countryworld.ts landTree): its kind, and its green
// (the g'th of its land's greens, or of its darker ones for a conifer, cypress or cactus, as the
// season colours them).
DRAW.landTree = (R, _g, s, rnd) => {
  const plan = DC.plan as CityPlan, c = plan.climate, id = BIOME_OF[plan.style.id], b = BIOMES[id], keep = id === "whimsy", kind = R.kind as string;
  const dark = kind === "conifer" || kind === "cypress" || kind === "cactus", gs = c && !keep ? seasonGreens(b.greens, c, dark) : b.greens;
  landTree(s, R.x as number, R.z as number, kind, gs[(R.g as number) % gs.length], rnd, [], !!c?.snowCover && !keep);
};
DRAW.rock = (R, _g, s, rnd) => { const rr = R.r as number; s.ico(R.x as number, rr * 0.3, R.z as number, rr, 0x8a8478, 0.6, rnd() * 6); };
// Whether (x, z) is within `m` of a street's edge (its sidewalk's back).
export function nearStreet(G: CityGraph, x: number, z: number, m: number) {
  const gx = Math.floor(x / BLOCK), gz = Math.floor(z / BLOCK);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const id of G.tile(gx + dx, gz + dz).streets) {
    const st = G.streets[id], [a, off] = G.toStreet(id, x, z);
    if (a > -m && a < st.len + m && Math.abs(off) < st.half + m) return true;
  }
  return false;
}

