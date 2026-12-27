// Test: this measures what a city chunk costs the board, style by style: its triangles (mean, 95th percentile
// and the most of any chunk) and meshes (draw calls), over every chunk of a city of each style.
// The whimsy city (styles.ts) is built from curved, bulging parts, and the Victorian city from
// roofs, stacks and spires; each must cost no more than BUDGET times the dearest of the other
// styles, by mean and by 95th percentile, or this fails. That comparison prices each chunk in
// estimated board milliseconds, its triangles at TRI_MS and its meshes at CALL_MS
// (docs/board-performance.md: 1.0 ms per 100k unindexed triangles, and about 20 us a draw call),
// since a chunk of few meshes and many triangles can cost the board less than one of many meshes.
// Each hill town (a format-2 city file, docs/long-day-cities.md "Hill towns") is drawn twice in its
// own style, as itself and as its flat twin (the same file without heights), over the city's own
// chunks and over every chunk of its land, the countryside ring included. Over each, the hill town
// must cost under HILL_MEAN times its flat twin by mean and HILL_P95 times by 95th percentile, and
// by mean under its cap, or this fails. The cap is HILL_SPARE times the mean of the dearest flat
// catalogue city of its style over the same chunks, or HILL_MEAN_CAP triangles a chunk where that is
// higher or the style has no flat city. HILL_SPARE leaves room for a change that makes the flat city
// cheaper by a little more than the hill town. The cap follows the flat cities, since some styles'
// flat cities (the desert's) already cost more a chunk than HILL_MEAN_CAP.
// Each of a hill town's own chunks is then built with its ground lookups counted, those one lookup
// makes of another included (GROUND_FNS). The chunks must make at most HILL_LOOKUPS each by mean, and
// the height field stage (city.ts fieldBatch, the hill's stage 1) at most FIELD_LOOKUPS in any one
// chunk: it reads each of the tile's samples about once. These counts do not depend on the machine or
// on what else it is running. They catch ground asked for far more often than a chunk needs; waste
// that asks the ground nothing shows only in the times below.
// The build times are reported and fail nothing, as other work on the machine changes them. Each
// chunk is built for the hill town and for its twin back to back, each build stage by stage (each step
// of its generator, which the streamer spreads over frames), and each stage's lesser time of two such
// pairs is kept, after an untimed pass over every chunk of both. The chunk whose height field stage is
// dearest is reported with its twin chunk's whole build. Each plan is prepared first in the slices the
// journey prepares it in, both from the parsed file, so the hill's slices differ from its twin's
// only by decoding the height field and building the hill's ground. The dearest slice, the lesser
// of two preparations of fresh plans, and the dearest stage are reported against
// guideline 9's 2 ms share of a frame on a Mac in docs/board-performance.md.
// The optional args are the catalogue cities to draw in each style (by id; by default North Harbor
// and Palm Vista).
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { cityDress } from "../src/citydress.ts";
import { disposeTree } from "../src/chunks.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile } from "../src/cityfile.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { STYLES } from "../src/styles.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { StyleId } from "../src/styles.ts";
import { BLOCK, RING } from "../src/grid.ts";
import { catalogue } from "../src/world.ts";
import { cityById } from "../src/visits.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const CITIES = (argv.length ? argv : ["port-north-harbor", "desert-palm-vista"]).map((id) => cityById(id)!);
const TRI_MS = 1.0 / 100000, CALL_MS = 0.020;   // (These are the ms a triangle and the ms a draw call cost: header.)
// (BUDGET is a ratio to the dearest ordinary chunks, which hold parking garages: 1.2 until the garages lost 2,300 hidden
// triangles and their cars a seventh of theirs, which made that yardstick cheaper and left Ravensgate as it was.)
const BUDGET = 1.3, HILL_MEAN = 2.0, HILL_P95 = 1.3, HILL_MEAN_CAP = 5400, HILL_SPARE = 1.02;
// (The catalogue's hill towns make 1,700 to 6,900 lookups a chunk by mean, and at most 961 in a height
// field stage, one for each of the tile's samples.)
const HILL_LOOKUPS = 10000, FIELD_LOOKUPS = 1200, GROUND_FNS = ["at", "street", "streetAt", "grade", "cuts", "face", "ring", "field", "slope"];

for (const F of catalogue()) cityDress(F.id);   // (which puts each city's drawers in place: a city drawn here in a plain style has its own recipes still)
const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
const pct = (a: number[], p: number) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const rows: { id: string; mean: number; p95: number; max: number; meshes: number; ms: number; ms95: number }[] = [];
// (Each style over CITIES, catalogue cities of other styles drawn in its; and each of the Victorian city's own catalogue cities, drawn from their files, as "vic:<id>".)
const runs: [string, CityPlan[]][] = (Object.keys(STYLES) as StyleId[]).map((id) => [id, CITIES.map((F) => new CityPlan(F.key, STYLES[id]))]);
for (const F of catalogue().filter((c) => c.style === "victorian")) runs.push([`vic:${F.id.replace(/^victorian-/, "")}`, [new CityPlan(F.key, STYLES.victorian)]]);
// (Every chunk of the plans' cities, or with `ring` of their whole land, the countryside ring
// included: its triangles and meshes.)
function cost(id: string, plans: CityPlan[], ring = false) {
  const tris: number[] = [], meshes: number[] = [], ms: number[] = [];
  for (const plan of plans) {
    const build = makeCityChunkBuilder(mat, plan);
    plan.climate = { season: "autumn", weather: "clear", snowCover: false };
    for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
      if (!ring && cityDistance(cx, cz) > 0) continue;   // (it counts the city's own chunks: the outskirts are alike everywhere)
      const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
      const g = r.value; if (!g) continue;
      let t = 0, m = 0;
      g.traverse((o: any) => { if (!o.isMesh) return; m++; const geo = o.geometry as THREE.BufferGeometry; t += (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
      tris.push(t); meshes.push(m); ms.push(t * TRI_MS + m * CALL_MS);
      void BLOCK;
    }
  }
  const mean = tris.reduce((a, b) => a + b, 0) / tris.length;
  return { id, mean, p95: pct(tris, 0.95), max: Math.max(...tris), meshes: meshes.reduce((a, b) => a + b, 0) / meshes.length, ms: ms.reduce((a, b) => a + b, 0) / ms.length, ms95: pct(ms, 0.95) };
}
// (The ground lookups a hill town's own chunks make as they are built, header.)
function countLookups(plan: CityPlan) {
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  const gr = plan.ground as any, build = makeCityChunkBuilder(mat, plan);
  let calls = 0, chunks = 0, all = 0, worst = 0, worstAt = "", field = 0, fieldAt = "";
  for (const k of GROUND_FNS) { const f = gr[k]; gr[k] = function (...a: unknown[]) { calls++; return f.apply(this, a); }; }
  for (let cx = CITY_LO; cx <= CITY_HI; cx++) for (let cz = CITY_LO; cz <= CITY_HI; cz++) {
    if (cityDistance(cx, cz) > 0) continue;
    const gen = build(cx, cz);
    calls = 0;
    gen.next();
    const before = calls;
    let r = gen.next();
    if (calls - before > field) { field = calls - before; fieldAt = `${cx},${cz}`; }
    while (!r.done) r = gen.next();
    if (r.value) disposeTree(r.value);
    chunks++; all += calls;
    if (calls > worst) { worst = calls; worstAt = `${cx},${cz}`; }
  }
  return { mean: all / chunks, worst, worstAt, field, fieldAt };
}
// (The city's own chunks of a hill town and of its flat twin timed in pairs, header.)
function timeTwins(hillOf: () => CityPlan, flatOf: () => CityPlan) {
  // (Each plan's graph and ground first, in the slices the journey prepares it in, each timed: a
  // chunk's build then starts from a prepared plan, as in the scene.)
  const prepare = (plan: CityPlan) => {
    let worst = 0;
    for (let done = false; !done;) { const t0 = performance.now(); done = plan.prepare(1); worst = Math.max(worst, performance.now() - t0); }
    plan.climate = { season: "autumn", weather: "clear", snowCover: false };
    return worst;
  };
  const hill = hillOf(), flat = flatOf();
  const sliceHill = Math.min(prepare(hillOf()), prepare(hill)), sliceFlat = Math.min(prepare(flatOf()), prepare(flat)), bh = makeCityChunkBuilder(mat, hill), bf = makeCityChunkBuilder(mat, flat);
  const chunks: [number, number][] = [];
  for (let cx = CITY_LO; cx <= CITY_HI; cx++) for (let cz = CITY_LO; cz <= CITY_HI; cz++) if (cityDistance(cx, cz) <= 0) chunks.push([cx, cz]);
  // (One build's stages in ms, each step of its generator; the chunk is then dropped as the streamer
  // drops one, its sign slots released.)
  const stages = (build: typeof bh, cx: number, cz: number) => {
    const out: number[] = [], gen = build(cx, cz);
    for (;;) { const t0 = performance.now(), r = gen.next(); out.push(performance.now() - t0); if (r.done) { if (r.value) disposeTree(r.value); return out; } }
  };
  const least = (a: number[], b: number[]) => a.map((ms, k) => Math.min(ms, b[k]));
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  for (const [cx, cz] of chunks) { stages(bh, cx, cz); stages(bf, cx, cz); }
  let hillMs = 0, flatMs = 0, worstStage = 0, worstAt = "", field = { ms: 0, flat: 0, at: "" };
  for (const [cx, cz] of chunks) {
    let h = stages(bh, cx, cz), f = stages(bf, cx, cz);
    h = least(h, stages(bh, cx, cz)); f = least(f, stages(bf, cx, cz));
    hillMs += sum(h); flatMs += sum(f);
    if (Math.max(...h) > worstStage) { worstStage = Math.max(...h); worstAt = `${cx},${cz}`; }
    if (h[1] > field.ms) field = { ms: h[1], flat: sum(f), at: `${cx},${cz}` };
  }
  return { hillMs, flatMs, worstStage, worstAt, field, sliceHill, sliceFlat };
}
for (const [id, plans] of runs) rows.push(cost(id, plans));
for (const r of rows) console.log(`${r.id.padEnd(15)} triangles/chunk mean ${r.mean.toFixed(0).padStart(6)}  p95 ${String(r.p95).padStart(6)}  max ${String(r.max).padStart(6)}  meshes ${r.meshes.toFixed(1)}  board ms mean ${r.ms.toFixed(3)}  p95 ${r.ms95.toFixed(3)}`);
// (The fantasy and period cities, whimsy and the Victorian ones, are held to the dearest of the others.)
const real = rows.filter((r) => r.id !== "whimsy" && !r.id.startsWith("vic"));
let failed = false;
for (const id of ["whimsy", ...rows.filter((r) => r.id.startsWith("vic")).map((r) => r.id)]) {
  const sb = rows.find((r) => r.id === id);
  if (!sb) continue;
  const mean = Math.max(...real.map((r) => r.ms)), p95 = Math.max(...real.map((r) => r.ms95));
  const ok = sb.ms <= BUDGET * mean && sb.ms95 <= BUDGET * p95;
  console.log(`${id}: board ms mean ${(sb.ms / mean).toFixed(2)}x, p95 ${(sb.ms95 / p95).toFixed(2)}x the dearest real style (budget ${BUDGET}x)`);
  if (!ok) { console.log(`FAIL: the ${id} city costs too much`); failed = true; }
}
// (Each hill town against its flat twin, and its cap: capOf.)
const caps = new Map<string, number>();
const capOf = (style: StyleId, ring: boolean) => {
  const key = `${style}${ring ? " land" : ""}`;
  let c = caps.get(key);
  if (c === undefined) {
    c = HILL_MEAN_CAP;
    for (const h of catalogue().filter((h) => h.style === style)) {
      const F = fileOf(h);
      if (F.format === 2) continue;
      const r = cost(`${F.id}${ring ? " land" : ""}`, [new CityPlan(F.key, STYLES[style], F.key, F)], ring);
      console.log(`${r.id.padEnd(27)} triangles/chunk mean ${r.mean.toFixed(0).padStart(6)}  (flat, for the ${style} cap)`);
      c = Math.max(c, HILL_SPARE * r.mean);
    }
    caps.set(key, c);
  }
  return c;
};
for (const head of catalogue()) {
  const F = fileOf(head);
  if (F.format !== 2) continue;
  const flatF: CityFile = { ...F, format: 1, nodes: F.nodes.map(({ y: _y, ...n }) => n) };
  for (const ring of [false, true]) {
    const tag = ring ? " land" : "", hill = cost(F.id + tag, [new CityPlan(F.key, cityStyleOf(F))], ring), flat = cost(`${F.id}${tag} flat`, [new CityPlan(F.key, cityStyleOf(F), F.key, flatF)], ring);
    for (const r of [hill, flat]) console.log(`${r.id.padEnd(27)} triangles/chunk mean ${r.mean.toFixed(0).padStart(6)}  p95 ${String(r.p95).padStart(6)}  max ${String(r.max).padStart(6)}  meshes ${r.meshes.toFixed(1)}`);
    const cap = capOf(F.style, ring);
    console.log(`${F.id}${tag}: mean ${(hill.mean / flat.mean).toFixed(3)}x, p95 ${(hill.p95 / flat.p95).toFixed(3)}x its flat twin (budget ${HILL_MEAN}x and ${HILL_P95}x, mean under ${cap.toFixed(0)})`);
    if (hill.mean > HILL_MEAN * flat.mean || hill.p95 > HILL_P95 * flat.p95 || hill.mean > cap) { console.log(`FAIL: the hill town ${F.id}${tag} costs too much`); failed = true; }
  }
  const L = countLookups(new CityPlan(F.key, cityStyleOf(F), F.key, F));
  console.log(`${F.id}: ${L.mean.toFixed(0)} ground lookups a chunk by mean (budget ${HILL_LOOKUPS}), at most ${L.worst} (${L.worstAt}); at most ${L.field} in a height field stage (${L.fieldAt}; budget ${FIELD_LOOKUPS})`);
  if (!(L.mean > 0 && L.mean <= HILL_LOOKUPS && L.field <= FIELD_LOOKUPS)) { console.log(`FAIL: the hill town ${F.id}'s chunks ask the ground too often`); failed = true; }
  const T = timeTwins(() => new CityPlan(F.key, cityStyleOf(F), F.key, F), () => new CityPlan(F.key, cityStyleOf(F), F.key, flatF)), share = T.field.ms / T.field.flat;
  console.log(`${F.id}: its chunks build in ${T.hillMs.toFixed(0)} ms, ${(T.hillMs / T.flatMs).toFixed(2)}x its flat twin's ${T.flatMs.toFixed(0)} ms; the dearest stage ${T.worstStage.toFixed(1)} ms (${T.worstAt}); the plan's dearest slice ${T.sliceHill.toFixed(1)} ms, flat ${T.sliceFlat.toFixed(1)} ms`);
  console.log(`${F.id}: the dearest height field stage ${T.field.ms.toFixed(2)} ms (${T.field.at}), ${share.toFixed(2)} times the twin chunk's whole build, ${T.field.flat.toFixed(2)} ms`);
}
if (failed) proc.exit(1);
