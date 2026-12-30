// Writes Kneadham's city file and its contents from its plan (tools/puttytown.ts): the junctions, the streets and their
// names, the water, and what each block is for. Run
//   make kneadplan
// and then `make kneadtown`, which fills the lots, and the steps that "Authoring" in docs/long-day-cities.md gives for
// doors, furniture, turns and paths. It writes the whole of both files, so what was edited by hand in them is lost.
import "../src/city.ts";   // (It comes first, since the tables of building types import one another.)
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile, CityFileBlock, CityFileStreet } from "../src/cityfile.ts";
import type { District } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { setLaneGap } from "../src/route.ts";
import { signalPoles, stopSignPosts } from "../src/signals.ts";
import { catalogue } from "../src/world.ts";
import { cityContentsOf, cityFileOfPlan, cityFileText, cityPath, cityProblems, contentsFileText, contentsPath, contentsRowsOf } from "./cityfiles.ts";
import { PUTTY_HEARTS, PUTTY_STREET_NAMES, puttyPlan } from "./puttytown.ts";
import type { PuttyCell, PuttyPoint, PuttyQuarter } from "./puttytown.ts";

(function kneadPlan() {
  const fs = (globalThis as any).process.getBuiltinModule("node:fs"), old = fileOf(catalogue().find((c) => c.id === "putty-kneadham")!), P = puttyPlan(), N = P.nodes;
  const cm = (v: number) => Math.round(v * 100) / 100, far = (a: PuttyPoint, b: PuttyPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // The hash keys: the tile that each junction and block is in, and the next free one down where two share a tile.
  const keys = () => { const used = new Set<string>(); return ([x, z]: PuttyPoint): [number, number] => { const kx = Math.floor((x - 9) / 60); let kz = Math.floor((z - 9) / 60); while (used.has(`${kx},${kz}`)) kz += 1000; used.add(`${kx},${kz}`); return [kx, kz]; }; };

  // What each block is for: the nearest to a quarter's heart are its downtown, the next its shops, and the rest its homes.
  // The Presses and Brownend are mostly works. The pits that clay was dug from are parks.
  const land = P.cells.filter((c) => !c.water), what = new Map<PuttyCell, District>(), H = (c: PuttyCell, k: number) => hash2(Math.round(c.at[0]), Math.round(c.at[1]), 0x9ead, k);
  for (const [quarter, heart, town, shops, pits] of PUTTY_HEARTS) {
    const own = land.filter((c) => c.quarter === quarter && !c.green).sort((a, b) => far(a.at, heart) - far(b.at, heart)), works = quarter === "presses" || quarter === "brownend";
    own.forEach((c, i) => what.set(c, i < town ? "downtown" : i < town + shops ? "commercial" : works && H(c, 1) < 0.74 ? "industrial" : "residential"));
    // (A pit is well away from the last one, and from the middle of the quarter.)
    const dug: PuttyCell[] = [];
    for (const c of own.slice(town + shops).sort((a, b) => H(a, 2) - H(b, 2))) if (dug.length < pits && dug.every((d) => far(d.at, c.at) > 170)) { dug.push(c); what.set(c, "park"); }
  }
  for (const c of land) if (c.green) what.set(c, "park");

  // The streets, and their names. A name runs on through a junction into the street that goes most nearly straight on.
  const sides = new Map<string, { a: number; b: number; cells: PuttyCell[] }>(), at = N.map(() => [] as number[]);
  for (const c of P.cells) c.nodes.forEach((a, k) => { const b = c.nodes[(k + 1) % c.nodes.length], key = a < b ? `${a},${b}` : `${b},${a}`, s = sides.get(key) ?? { a, b, cells: [] }; s.cells.push(c); sides.set(key, s); });
  const S = [...sides.values()]; S.forEach((s, i) => { at[s.a].push(i); at[s.b].push(i); });
  const way = (i: number, n: number) => { const s = S[i], o = s.a === n ? s.b : s.a; return Math.atan2(N[o][1] - N[n][1], N[o][0] - N[n][0]); };
  const on = S.map(() => [-1, -1]);   // (the street that each runs on into, past its a and its b)
  const quay = (i: number) => S[i].cells.filter((c) => c.water).length === 1;
  at.forEach((l, n) => {
    const pairs = l.flatMap((i, u) => l.slice(u + 1).map((j) => { const d = Math.abs(way(i, n) - way(j, n)); return { i, j, off: Math.abs(Math.PI - Math.min(d, 2 * Math.PI - d)) - (quay(i) && quay(j) ? 1 : 0) }; })).filter((p) => p.off < 1.1 && quay(p.i) === quay(p.j)).sort((p, q) => p.off - q.off), taken = new Set<number>();
    for (const { i, j } of pairs) if (!taken.has(i) && !taken.has(j)) { taken.add(i); taken.add(j); on[i][S[i].a === n ? 0 : 1] = j; on[j][S[j].a === n ? 0 : 1] = i; }
  });
  const named = S.map(() => ""), left = Object.fromEntries(Object.entries(PUTTY_STREET_NAMES).map(([q, l]) => [q, [...l]])) as Record<keyof typeof PUTTY_STREET_NAMES, string[]>;
  const lines: number[][] = [], seen = new Set<number>();
  S.forEach((_, i) => { if (seen.has(i)) return; const line = [i]; seen.add(i); for (let k = 0; k < line.length; k++) for (const j of on[line[k]]) if (j >= 0 && !seen.has(j)) { seen.add(j); line.push(j); } lines.push(line); });
  for (const line of lines.sort((p, q) => q.length - p.length)) {
    const count: Record<string, number> = {}; for (const i of line) for (const c of S[i].cells) if (!c.water) count[c.quarter] = (count[c.quarter] ?? 0) + 1;
    const quarter = (Object.entries(count).sort((p, q) => q[1] - p[1])[0]?.[0] ?? "wheel") as PuttyQuarter, list = quay(line[0]) ? left.quay : left[quarter];
    const name = list.shift(); if (!name) throw new Error(`the ${quay(line[0]) ? "quays" : quarter} want more street names: ${lines.length} streets in all`);
    for (const i of line) named[i] = name;
  }

  const nodeKey = keys(), blockKey = keys(), quiet = (n: number) => P.cells.filter((c) => c.nodes.includes(n)).every((c) => !c.water && (what.get(c) === "residential" || what.get(c) === "park"));
  const nodes: CityFile["nodes"] = N.flatMap((p, id) => (at[id].length ? [{ id, x: cm(p[0]), z: cm(p[1]), k: nodeKey(p), ...(quiet(id) && !P.gates.some((g) => g.node === id) ? { control: "stop" as const } : {}) }] : []));
  const streets: CityFileStreet[] = S.map((s, id) => ({ id, a: s.a, b: s.b, name: named[id] }));
  const gates: CityFile["gates"] = [];
  for (const g of P.gates) {
    const id = N.length + gates.filter(Boolean).length, street = streets.length;
    nodes.push({ id, x: g.x, z: g.z, k: nodeKey([g.x, g.z]), control: "none" });
    streets.push({ id: street, a: g.node, b: id, name: named[at[g.node][0]], outside: true });
    while (gates.length < Number(g.id.slice(1))) gates.push(null);
    gates.push({ id: g.id, street, out: "b", dir: g.dir, x: g.x, z: g.z });
  }
  const depots = new Set(land.filter((c) => what.get(c) === "industrial" && !P.cells.some((w) => w.water && w.nodes.some((n) => c.nodes.includes(n)))).sort((a, b) => H(a, 3) - H(b, 3)).slice(0, 9));
  const parks: FacilityId[] = ["kdThumbGreen", "kdAllotments", "kdSculptureGarden"]; let dug = 0;
  const blocks: CityFileBlock[] = P.cells.map((c) => ({
    at: [cm(c.at[0]), cm(c.at[1])], k: blockKey(c.at), district: c.water ? "industrial" : what.get(c)!,
    ...(c.water ? { water: true as const, outside: true as const } : { facility: c.green ? "kdKiln" as FacilityId : what.get(c) === "park" ? parks[dug++ % 3] : depots.has(c) ? "kdRyderDepot" as FacilityId : "kdHouse" as FacilityId }),
    ...(!c.water && what.get(c) === "park" ? { park: true as const } : {}),
  }));

  // Drawn once by the shared rules, for the lamps, the trees on the pavements and the land round the town.
  const bare: CityFile = { format: 1, id: old.id, name: old.name, style: old.style, key: old.key, layout: "organic", outline: { scale: 1 }, sea: null, nodes, streets, gates, blocks, contents: () => null };
  const style = cityStyleOf(bare), plan = new CityPlan(bare.key, style, bare.key, bare); plan.listedPlaza = -1;
  const wrong = cityProblems(plan); if (wrong.length) throw new Error(`Kneadham: ${wrong.join("; ")}`);
  // (A plan made from a file has only the signal poles and stop signs' posts that the file lists, and this one lists none yet: they are placed here.)
  const misses = { none: 0, paths: 0 }; setLaneGap(style.laneGap ?? 3, 1.5);
  for (const n of plan.graph.nodes) { signalPoles(plan.graph, n, misses); stopSignPosts(plan.graph, n, misses); }
  if (misses.none) throw new Error(`Kneadham: ${misses.none} ways into a junction have nowhere for a signal or a stop sign`);
  // (Nor does it list any street furniture. With no streets listed at all, the furniture is placed by the shared rules, as a drafted city's is: city.ts fileFurniture.)
  Object.defineProperty(plan, "full", { value: { ...bare, streets: [] } });
  const F = cityFileOfPlan(plan, old.id, old.name);
  fs.writeFileSync(cityPath(F), cityFileText(F, ["// Kneadham, a putty city (docs/long-day-cities.md, \"Kneadham, the clay town\"). Laid out by tools/kneadplan.ts and built up by", "// tools/kneadtown.ts from its history (docs/histories/kneadham.md)."]));
  fs.writeFileSync(contentsPath(F), contentsFileText(F, contentsRowsOf(plan, cityContentsOf(plan))!));
  const n: Record<string, number> = {}; for (const c of P.cells) { const d = c.water ? "water" : what.get(c)!; n[d] = (n[d] ?? 0) + 1; }
  console.log(`${N.length} places, ${nodes.length} junctions, ${streets.length} streets under ${lines.length} names; ${Object.entries(n).map(([d, k]) => `${d} ${k}`).join(", ")}; left ${Object.entries(left).map(([q, l]) => `${q} ${l.length}`).join(", ")}`);
})();
