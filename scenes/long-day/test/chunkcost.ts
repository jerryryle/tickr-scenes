// Test: this measures what a city chunk costs the board, style by style: its triangles (mean, 95th percentile
// and the most of any chunk) and meshes (draw calls), over every chunk of a city of each style.
// The storybook city (styles.ts) is built from curved, bulging parts, and the Victorian city from
// roofs, stacks and spires; each must cost no more than BUDGET times the dearest of the other
// styles, by mean and by 95th percentile, or this fails.
// Each hill town (a format-2 city file, docs/long-day-cities.md "Hill towns") is drawn twice in its
// own style, as itself and as its flat twin (the same file without heights), over the city's own
// chunks and over every chunk of its land, the countryside ring included. Over each, the hill town
// must cost no more than HILL_BUDGET times its flat twin, by mean and by 95th percentile, or this
// fails.
// The optional args are the catalogue cities to draw in each style (by id; by default North Harbor
// and Palm Vista).
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile } from "../src/cityfile.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { STYLES } from "../src/styles.ts";
import type { StyleId } from "../src/styles.ts";
import { BLOCK, RING } from "../src/grid.ts";
import { catalogue } from "../src/world.ts";
import { cityById } from "../src/visits.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const CITIES = (argv.length ? argv : ["port-north-harbor", "desert-palm-vista"]).map((id) => cityById(id)!);
const BUDGET = 1.2, HILL_BUDGET = 1.15;

const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
const pct = (a: number[], p: number) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const rows: { id: string; mean: number; p95: number; max: number; meshes: number }[] = [];
// (Each style over CITIES, catalogue cities of other styles drawn in its; and each of the Victorian city's own catalogue cities, drawn from their files, as "vic:<id>".)
const runs: [string, CityPlan[]][] = (Object.keys(STYLES) as StyleId[]).map((id) => [id, CITIES.map((F) => new CityPlan(F.key, STYLES[id]))]);
for (const F of catalogue().filter((c) => c.style === "victorian")) runs.push([`vic:${F.id.replace(/^victorian-/, "")}`, [new CityPlan(F.key, STYLES.victorian)]]);
// (Every chunk of the plans' cities, or with `ring` of their whole land, the countryside ring
// included: its triangles and meshes.)
function cost(id: string, plans: CityPlan[], ring = false) {
  const tris: number[] = [], meshes: number[] = [];
  for (const plan of plans) {
    const build = makeCityChunkBuilder(mat, plan);
    plan.climate = { season: "autumn", weather: "clear", snowCover: false };
    for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
      if (!ring && cityDistance(cx, cz) > 0) continue;   // (it counts the city's own chunks: the outskirts are alike everywhere)
      const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
      const g = r.value; if (!g) continue;
      let t = 0, m = 0;
      g.traverse((o: any) => { if (!o.isMesh) return; m++; const geo = o.geometry as THREE.BufferGeometry; t += (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
      tris.push(t); meshes.push(m);
      void BLOCK;
    }
  }
  const mean = tris.reduce((a, b) => a + b, 0) / tris.length;
  return { id, mean, p95: pct(tris, 0.95), max: Math.max(...tris), meshes: meshes.reduce((a, b) => a + b, 0) / meshes.length };
}
for (const [id, plans] of runs) rows.push(cost(id, plans));
for (const r of rows) console.log(`${r.id.padEnd(15)} triangles/chunk mean ${r.mean.toFixed(0).padStart(6)}  p95 ${String(r.p95).padStart(6)}  max ${String(r.max).padStart(6)}  meshes ${r.meshes.toFixed(1)}`);
// (The fantasy and period cities, storybook and the Victorian ones, are held to the dearest of the others.)
const real = rows.filter((r) => r.id !== "storybook" && !r.id.startsWith("vic"));
let failed = false;
for (const id of ["storybook", ...rows.filter((r) => r.id.startsWith("vic")).map((r) => r.id)]) {
  const sb = rows.find((r) => r.id === id);
  if (!sb) continue;
  const mean = Math.max(...real.map((r) => r.mean)), p95 = Math.max(...real.map((r) => r.p95));
  const ok = sb.mean <= BUDGET * mean && sb.p95 <= BUDGET * p95;
  console.log(`${id}: mean ${(sb.mean / mean).toFixed(2)}x, p95 ${(sb.p95 / p95).toFixed(2)}x the dearest real style (budget ${BUDGET}x)`);
  if (!ok) { console.log(`FAIL: the ${id} city costs too much`); failed = true; }
}
// (Each hill town against its flat twin.)
for (const head of catalogue()) {
  const F = fileOf(head);
  if (F.format !== 2) continue;
  const flatF: CityFile = { ...F, format: 1, nodes: F.nodes.map(({ y: _y, ...n }) => n), blocks: F.blocks.map(({ pads: _p, ...b }) => b) };
  for (const ring of [false, true]) {
    const tag = ring ? " land" : "", hill = cost(F.id + tag, [new CityPlan(F.key, STYLES[F.style])], ring), flat = cost(`${F.id}${tag} flat`, [new CityPlan(F.key, STYLES[F.style], F.key, flatF)], ring);
    for (const r of [hill, flat]) console.log(`${r.id.padEnd(27)} triangles/chunk mean ${r.mean.toFixed(0).padStart(6)}  p95 ${String(r.p95).padStart(6)}  max ${String(r.max).padStart(6)}  meshes ${r.meshes.toFixed(1)}`);
    console.log(`${F.id}${tag}: mean ${(hill.mean / flat.mean).toFixed(3)}x, p95 ${(hill.p95 / flat.p95).toFixed(3)}x its flat twin (budget ${HILL_BUDGET}x)`);
    if (hill.mean > HILL_BUDGET * flat.mean || hill.p95 > HILL_BUDGET * flat.p95) { console.log(`FAIL: the hill town ${F.id}${tag} costs too much`); failed = true; }
  }
}
if (failed) proc.exit(1);
