// Builds a city's street fronts from their history (tools/streethistory.ts): it writes the contents of every
// block of houses, shops or offices, but the town's plaza and the square blocks with a site (a dock, a stand, a
// garage), into the city's contents file, and leaves everything else on file as it is.
//   make streets ARGS=<city id>
// Then redraft the facilities' doors and the pavements' furniture, and the tractors' turns
// (docs/long-day-cities.md, "Authoring").
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { cityStyleOf, OWN_CITIES } from "../src/citylooks.ts";
import { FACE_OF, frontRect } from "../src/citykit.ts";
import { frontPt } from "../src/shapes.ts";
import type { Building } from "../src/streetbuild.ts";
import { TILE } from "../src/citygraph.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { contentsFileText, contentsPath } from "./cityfiles.ts";
import { historyOf, hyClears, streetBlock } from "./streethistory.ts";
import { streetShows } from "./streetshows.ts";
import { streetSigns } from "./streetsigns.ts";
import { streetClocks } from "./streetclocks.ts";
import { streetRays } from "./streetrays.ts";
import { streetLeaves } from "./streetleaves.ts";
import { streetPalms } from "./streetpalms.ts";
import { streetSprings } from "./streetsprings.ts";
import { streetNeon } from "./streetneon.ts";
import { streetLedges } from "./streetledges.ts";
import { TOWNS } from "./streettowns.ts";

const srProc = (globalThis as any).process, srFs = srProc.getBuiltinModule("node:fs");
const srCity = catalogue().find((c) => c.id === srProc.argv[2]);
if (!srCity || !TOWNS[srCity.id]) { console.error(`usage: streets <city id> (${Object.keys(TOWNS).join(", ")})`); srProc.exit(2); }
const srFile = fileOf(srCity!), srListed = JSON.parse(unpackWorld("contents", srFile.id)!) as CityFileContents;
const srPlan = new CityPlan(srFile.key, cityStyleOf(srFile), srFile.key, srFile), srBlocks: CityFileContents["blocks"] = { ...srListed.blocks };
const srFront = (r: Recipe) => `${r.side}${r.at ? ` at ${r.at}` : ""}`;   // (a building's front: its side, or on a block that is not square its street's frame)
const srTypes = new Map<string, number>(), srZones: string[] = []; let srCount = 0, srSame = 0, srPairs = 0, srRows = 0;
const srTown = TOWNS[srFile.id], srOwn = OWN_CITIES[srFile.id]?.prefix;
// Ironworks' shopfront (src_world/designs/dress/brick-ironworks.ts iroFront) over a building's own, with one of the nine painted signs: the one
// whose nearest copy is furthest off, among all that hang in the city.
const srHung = Object.values(srListed.blocks).flat().filter((r) => srOwn && (r[0] as string).startsWith(srOwn) && r[0] !== srTown.piece?.[1]).map(recipeOf).filter((r) => typeof r.p === "number" && r.p >= 0 && r.at).map((r) => [r.at![0], r.at![1], r.p as number]);
let srFronts = 0;
// Whether a piece stands on the ground inside one of a block's buildings.
const srCovered = (r: Recipe, rows: CityFileContents["outskirts"]) => !!r.at && r.y === undefined && rows.map(recipeOf).some((q) => {
  const b = q as unknown as Building; if (q.k !== "bldg" || !b.floors) return false;
  const f = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), [ox, oz, rot] = q.at!, c = Math.cos(rot), s = Math.sin(rot), dx = r.at![0] - ox, dz = r.at![1] - oz, x = dx * c - dz * s, z = dx * s + dz * c;
  return x > f.x0 + 0.05 && x < f.x1 - 0.05 && z > f.z0 + 0.05 && z < f.z1 - 0.05;
});
function srPiece(b: Building, ox: number, oz: number) {
  const r = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), f = FACE_OF[b.side], [ux, uz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][f], w = b.a1 - b.a0, cm = (v: number) => Math.round(v * 100) / 100;
  const x = ox + (ux ? (ux > 0 ? r.x1 : r.x0) : (r.x0 + r.x1) / 2), z = oz + (uz ? (uz > 0 ? r.z1 : r.z0) : (r.z0 + r.z1) / 2), rot = Math.atan2(-ux, -uz), [px, pz] = frontPt(b.side, b.door, b.n0);
  const far = (p: number) => Math.min(1e4, ...srHung.filter((q) => q[2] === p).map((q) => Math.hypot(q[0] - x, q[1] - z))), p = Array.from({ length: 9 }, (_, i) => (i + srFronts) % 9).sort((a, c) => far(c) - far(a))[0];
  srHung.push([x, z, p]);
  return rowOf({ k: srTown.piece![1], at: [cm(x), cm(z), Math.round(rot * 1e4) / 1e4], w: cm(w), v: srFronts++, p, d: [cm(w / 2 - ((px + ox - x) * Math.cos(rot) - (pz + oz - z) * Math.sin(rot)))] } as Recipe);
}
srFile.blocks.forEach((L, i) => {
  const B = srPlan.graph.blockAt(L.at[0], L.at[1])!, old = srListed.blocks[i] ?? [];
  if (!streetBlock(srPlan, B, old.map((r) => ({ k: r[0] as string })), srTown.keep)) return;
  const at: [number, number, number] = B.square ? [B.kx * TILE, B.kz * TILE, 0] : [Math.floor(B.cx / TILE) * TILE, Math.floor(B.cz / TILE) * TILE, 0], built = historyOf(srPlan, B), rows = built.filter((r) => !srTown.gone?.includes(r.k)).map((r) => rowOf({ at, ...r } as Recipe));
  if (old.some((r) => r[0] === "bladeSigns")) rows.push(old.find((r) => r[0] === "bladeSigns")!);
  // (The city's own pieces stay, but those that went with the buildings and those on the ground that a new building now covers.)
  if (!B.square) rows.unshift(...old.filter((r) => !hyClears(srPlan, B, recipeOf(r)) && !(srOwn && (r[0] as string).startsWith(srOwn))));
  rows.push(...old.filter((r) => srOwn && (r[0] as string).startsWith(srOwn) && r[0] !== srTown.piece?.[1] && !srTown.gone?.includes(r[0] as string) && !srCovered(recipeOf(r), rows)));
  if (srTown.piece) for (const b of built) if (b.k === "bldg" && b.type === srTown.piece[0]) rows.push(srPiece(b as unknown as Building, B.kx * TILE, B.kz * TILE));
  srBlocks[i] = rows; srCount++;
  const list = built.filter((r) => r.k === "bldg");
  for (const r of list) srTypes.set(r.type as string, (srTypes.get(r.type as string) ?? 0) + 1);
  for (let k = 1; k < list.length; k++) if (srFront(list[k]) === srFront(list[k - 1])) { srPairs++; if (list[k].type === list[k - 1].type && list[k].model === list[k - 1].model) srSame++; }
  for (const s of new Set(list.map(srFront))) { const f = list.filter((r) => srFront(r) === s); if (f.length > 3 && f.every((r) => r.model === f[0].model && r.type === f[0].type)) { srRows++; srZones.push(`row: ${B.cx},${B.cz} side ${s} (${f[0].type}, ${f.length})`); } }
});
const srBuilt: CityFileContents = { blocks: srBlocks, streets: srTown.treeless ? Object.fromEntries(Object.entries(srListed.streets).map(([i, l]) => [i, srTown.treeless!(srPlan, Number(i)) ? l.filter((r) => r[0] !== "tree") : l])) : srListed.streets, outskirts: srListed.outskirts };
if (srTown.shows) streetShows(srFile, srBuilt);
if (srTown.signs) streetSigns(srFile, srBuilt);
if (srTown.clocks) streetClocks(srFile, srBuilt);
if (srTown.rays) streetRays(srFile, srBuilt);
if (srTown.leaves) streetLeaves(srFile, srBuilt);
if (srTown.palms) streetPalms(srFile, srBuilt);
if (srTown.springs) streetSprings(srFile, srBuilt);
if (srTown.neon) streetNeon(srFile, srBuilt);
if (srTown.rock) streetLedges(srFile, srBuilt);
srFs.writeFileSync(contentsPath(srFile), contentsFileText(srFile, srBuilt));
console.log(`${srFile.id}: ${srCount} blocks built (${contentsPath(srFile)})`);
console.log([...srTypes].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
console.log(`${Math.round(100 * srSame / srPairs)}% of neighbours share a design; ${srRows} matching rows`); for (const z of srZones) console.log(z);
