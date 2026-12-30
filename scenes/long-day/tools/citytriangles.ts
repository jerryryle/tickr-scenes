// Counts the triangles in each catalogue city, as a Markdown table, heaviest city first.
//
//   make citytriangles [ARGS="<city id> ..."]
//
// It builds every chunk of a city as the scene does, the countryside ring round the town included, in clear
// autumn weather, and counts all of each chunk's meshes at full detail. The traffic, the people and every
// truck, those parked at docks included, are left out. A board draws only the chunks near the truck:
// test/chunkcost.ts checks the heaviest views against a frame's budget.
// Args: a city's id, whose counts it prints as a line; --list, every city's id, one a line; or --table and a
// file of those lines, which it prints as the table.
import * as THREE from "three@0.187.0";
import { disposeTree } from "../src/chunks.ts";
import { makeCityChunkBuilder } from "../src/city.ts";
import { cityDress } from "../src/citydress.ts";
import { CITY_HI, CITY_LO } from "../src/citylimits.ts";
import { CLAY } from "../src/clay.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { RING } from "../src/grid.ts";
import { catalogue } from "../src/world.ts";

const ctProc = (globalThis as any).process, ctArg: string = ctProc.argv[2] ?? "";

function countCity(id: string): string {
  const F = fileOf(catalogue().find((c) => c.id === id)!);
  cityDress(F.id);   // (which puts the city's drawers in place)
  const plan = new CityPlan(F.key, cityStyleOf(F), F.key, F);
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
  const build = makeCityChunkBuilder(mat, plan, null, false);
  let all = 0, most = 0;
  for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
    CLAY.items = [];
    const steps = build(cx, cz);
    let r = steps.next();
    while (!r.done) r = steps.next();
    if (!r.value) continue;
    let tris = CLAY.items.reduce((n, i) => n + i.lods[0].tris, 0);   // (the clay town's models, which the chunk has no meshes of here: clay.ts)
    r.value.traverse((o: any) => {
      if (!o.isMesh) return;
      const g = o.geometry as THREE.BufferGeometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    });
    disposeTree(r.value);
    all += tris; most = Math.max(most, tris);
  }
  return `${id} ${Math.round(all)} ${Math.round(most)}`;
}

function table(lines: string[]): string {
  const num = (n: number) => n.toLocaleString("en-US"), name = new Map(catalogue().map((c) => [c.id, c.name]));
  const rows = lines.map((l) => l.split(" ")).map(([id, all, most]) => ({ id, all: Number(all), most: Number(most) })).sort((a, b) => b.all - a.all);
  return ["| City | Triangles | Heaviest chunk |", "| --- | --- | --- |",
    ...rows.map((r) => `| ${name.get(r.id)} (\`${r.id}\`) | ${num(r.all)} | ${num(r.most)} |`),
    `| Total | ${num(rows.reduce((n, r) => n + r.all, 0))} | ${num(Math.max(...rows.map((r) => r.most)))} |`].join("\n");
}

if (ctArg === "--list") for (const c of catalogue()) console.log(c.id);
else if (ctArg === "--table") console.log(table(ctProc.getBuiltinModule("node:fs").readFileSync(ctProc.argv[3], "utf8").trim().split("\n")));
else if (catalogue().some((c) => c.id === ctArg)) console.log(countCity(ctArg));
else { console.error(`usage: make citytriangles [ARGS="<city id> ..."] (no city "${ctArg}")`); ctProc.exit(2); }
