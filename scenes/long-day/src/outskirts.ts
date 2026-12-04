// The countryside round the city in its own tiles: fields, farms and the road in's corridor
// (city.ts draws it where a tile has no city block).
import { hash2 } from "./rng.ts";
import { Batch } from "./geom.ts";
import { InkBatch, skHash, SK_PAPER } from "./sketch.ts";
import { skPen, skTree } from "./city-sketch/sketch-buildings-town.ts";
import { DRAW, place } from "./contents.ts";
import { PP_PAGE } from "./city-popup/popup-buildings-town.ts";
import { PRD_FIELDS } from "./city-popup/popup-road.ts";
import { kgStreetTree } from "./city-popup/popup-street.ts";
import { vicGate } from "./city-victorian/victorian-buildings-town.ts";
import { storyGate } from "./city-storybook/storybook-buildings-town.ts";
import { seasonGreens, seasonGround } from "./climate.ts";
import { PLATE_STORY_GATE } from "./signs.ts";
import { DC } from "./decor.ts";
import { BIOME_OF, BIOMES, landTree } from "./biomes.ts";
import { BLOCK, STREET, RING } from "./grid.ts";
import { CityGraph } from "./citygraph.ts";
import { CITY_HI, CITY_LO, cityDistance, gateEnd } from "./citylimits.ts";
import { CS } from "./palette.ts";
import type { Rand } from "./rng.ts";
import { CityPlan } from "./cityplan.ts";
import { SAND, SEA_Y, cm2, frameRot } from "./citykit.ts";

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
  const g0 = c ? seasonGround(b.ground, c) : b.ground, g1 = c ? seasonGround(b.ground2, c) : b.ground2;
  const fields = b.fields?.map((f) => c ? seasonGround(f, c) : f);
  const keep = id === "storybook", greens = c && !keep ? seasonGreens(b.greens, c) : b.greens, cgreens = c && !keep ? seasonGreens(b.greens, c, true) : b.greens;
  const ox = cx * BLOCK, oz = cz * BLOCK, line = plan.elevatedSides(cz).includes(cx < (CITY_LO + CITY_HI) / 2 ? -1 : 1);
  // The storybook city's gate is its arch over the street in, just inside where the road arrives.
  // (The Victorian city has a toll gate in the same place on every road out of town.)
  for (const eg of plan.style.victorian ? G.gates : plan.style.storybook ? [G.gates[0]] : []) {
    if (!eg) continue;
    const e = gateEnd(eg), fx = Math.cos(e.h), fz = -Math.sin(e.h), x = e.x - fx * 6, z = e.z - fz * 6;
    if (Math.floor(x / BLOCK) !== cx || Math.floor(z / BLOCK) !== cz) continue;
    if (plan.style.victorian) { vicGate(solid, x - ox, z - oz, fx, fz, STREET / 2 + 1.6, 0); continue; }
    // (The storybook's board carries the town's name, hand-lettered: signs.ts PLATE_STORY_GATE.)
    storyGate(solid, x - ox, z - oz, fx, fz, STREET / 2 + 1.6, 0, DC.plates ? (px, py, pz, w, h, r) => DC.plates!.put(plan.name, px, py, pz, w, h, r, PLATE_STORY_GATE) : null);
  }
  // (Covered: a city block's, or a river's, over it. Streets lie over the land, which runs under them.)
  const covered = (wx: number, wz: number) => { const B = G.blockAt(wx, wz); return !!B && (B.inCity || B.water); };
  // Ground in 12 m cells: fields in farm country, patchy grass elsewhere, none where a block covers
  // it or out in the sea; beside the sea a cell goes down to the water, a solid edge. A few cm below
  // the country road's land (countryworld.ts), which overlaps this ring where they meet: at the
  // same height the two flickered against each other.
  let land = 0;
  for (let x = 0; x < BLOCK - 0.01; x += 12) for (let z = 0; z < BLOCK - 0.01; z += 12) {
    const wx = ox + x + 6, wz = oz + z + 6;
    if (O.seaward(wx, wz) || covered(wx, wz)) continue;
    land++;
    const col = fields ? fields[Math.floor(hash2(Math.floor(wx / 48), Math.floor(wz / 36), plan.seed, 0xf1e) * fields.length)]
      : hash2(Math.floor(wx / 36), Math.floor(wz / 36), plan.seed, 0x6a) < 0.6 ? g0 : g1;
    const coast = O.sea !== null && [[12, 0], [-12, 0], [0, 12], [0, -12]].some(([dx, dz]) => O.seaward(wx + dx, wz + dz));
    // (A coastal town's coast is sand, as the country road's is: countryworld.ts.)
    if (CS.sketch) { ground.box(x + 6, -0.16, z + 6, 12, 0.1, 12, SK_PAPER); skOutskirtCell(DC.ink, x, z, wx, wz, plan.seed); continue; }   // (the sketch city's: paper, its fields drawn on)
    if (CS.popup) { ground.box(x + 6, -0.16, z + 6, 12, 0.1, 12, PP_PAGE.table); ppOutskirtCell(ground, x, z, wx, wz, plan.seed); continue; }   // (Storybrook's: green paper, its fields paper panels)
    if (coast) ground.box(x + 6, (-0.11 + SEA_Y - 0.1) / 2, z + 6, 12, -0.11 - SEA_Y + 0.1, 12, plan.style.id === "coastal" ? SAND : col);
    else ground.box(x + 6, -0.16, z + 6, 12, 0.1, 12, col);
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
  if (CS.popup) { kgStreetTree(s, R.x as number, 0, R.z as number, 5 + rnd() * 2, rnd); return; }
  if (CS.sketch) { skTree(skPen(s, DC.ink, frameRot(), -0.11), R.x as number, -0.11, R.z as number, 5 + rnd() * 4, 1.5 + rnd() * 1.2); return; }   // (a scribbled crown: sketch-buildings-town.ts)
  const plan = DC.plan as CityPlan, c = plan.climate, id = BIOME_OF[plan.style.id], b = BIOMES[id], keep = id === "storybook", kind = R.kind as string;
  const dark = kind === "conifer" || kind === "cypress" || kind === "cactus", gs = c && !keep ? seasonGreens(b.greens, c, dark) : b.greens;
  landTree(s, R.x as number, R.z as number, kind, gs[(R.g as number) % gs.length], rnd, [], !!c?.snowCover && !keep);
};
DRAW.rock = (R, _g, s, rnd) => { const rr = R.r as number; s.ico(R.x as number, rr * 0.3, R.z as number, rr, CS.sketch ? SK_PAPER : 0x8a8478, 0.6, rnd() * 6); };
// A 12 m cell of Storybrook's outskirts at (x, z) in its tile (its middle (wx, wz) in the city): its
// share of a field's construction-paper panel, as the road in has them (popup-road.ts prdField). A
// field is 48 m by 36 m, as the other towns' are; three in four are a panel in one of the road's
// paper colours, the rest left as the green table. A panel stops 1.5 m short of its field's edges,
// so green shows between fields, and each of its corners strays by up to 1.2 m, keyed to the
// corner's place in the city so the cells of one panel meet and its outline comes out crooked.
export function ppOutskirtCell(g: Batch, x: number, z: number, wx: number, wz: number, seed: number) {
  const fx = Math.floor(wx / 48), fz = Math.floor(wz / 36);
  if (hash2(fx, fz, seed, 0xf1f) > 0.75) return;
  const col = PRD_FIELDS[Math.floor(hash2(fx, fz, seed, 0xf20) * PRD_FIELDS.length)];
  const X0 = wx - 6, Z0 = wz - 6, F = [fx * 48, fz * 36, fx * 48 + 48, fz * 36 + 36];
  // (A corner at (cx, cz) in the city, pulled in where it is on the field's edge, then strayed.)
  const at = (cx: number, cz: number): [number, number, number] => {
    const ix = cx <= F[0] + 0.01 ? 1.5 : cx >= F[2] - 0.01 ? -1.5 : 0, iz = cz <= F[1] + 0.01 ? 1.5 : cz >= F[3] - 0.01 ? -1.5 : 0;
    const jx = (hash2(Math.round(cx), Math.round(cz), seed, 0xf21) - 0.5) * 2.4, jz = (hash2(Math.round(cx), Math.round(cz), seed, 0xf22) - 0.5) * 2.4;
    return [cx + ix + jx - wx + x + 6, -0.09, cz + iz + jz - wz + z + 6];
  };
  const a = at(X0, Z0), b = at(X0 + 12, Z0), d = at(X0 + 12, Z0 + 12), e = at(X0, Z0 + 12);
  g.tri(...a, ...d, ...b, col); g.tri(...a, ...e, ...d, col);
}
// A 12 m cell of the sketch city's outskirts at (x, z) in its tile (its middle (wx, wz) in the
// city), drawn as the country road near it draws its land (countryworld.ts skCell): its field's
// furrows one way or the other (a third of the fields), stubble, or a meadow's tufts (a field 48 m by
// 36 m, its kind hashed from its place).
export function skOutskirtCell(k: InkBatch, x: number, z: number, wx: number, wz: number, seed: number) {
  const y = -0.09, kind = [0, 1, 2, 2, 3, 3][Math.floor(hash2(Math.floor(wx / 48), Math.floor(wz / 36), seed, 0x5cf) * 6)];
  if (kind === 0) for (let d = 1.5; d < 12; d += 3) k.seg(x + 0.1, y, z + d, x + 11.9, y, z + d);
  else if (kind === 1) for (let d = 1.5; d < 12; d += 3) k.seg(x + d, y, z + 0.1, x + d, y, z + 11.9);
  else for (let i = 0, n = kind === 2 ? 26 : 6; i < n; i++) {
    const px = x + 12 * skHash(wx + i * 0.37, wz), pz = z + 12 * skHash(wz + i * 1.71, wx);
    if (kind === 2) k.seg(px, y, pz, px + 0.05, y + 0.22, pz);
    else { k.seg(px, y, pz, px - 0.12, y + 0.3, pz); k.seg(px, y, pz, px + 0.13, y + 0.27, pz); }
  }
}
// Whether (x, z) is within `m` of a street's edge (its sidewalk's back).
export function nearStreet(G: CityGraph, x: number, z: number, m: number) {
  const gx = Math.floor(x / BLOCK), gz = Math.floor(z / BLOCK);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const id of G.tile(gx + dx, gz + dz).streets) {
    const st = G.streets[id], [a, off] = G.toStreet(id, x, z);
    if (a > -m && a < st.len + m && Math.abs(off) < st.half + m) return true;
  }
  return false;
}

