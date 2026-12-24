// Fogcrest's dressing script (make dress CITY=coastal-fogcrest): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import { FOG_AT } from "../../src/city-coastal/fogcrest-look.ts";
import { kerbDoors } from "../../src/city.ts";
import { BLOCK } from "../../src/grid.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { polyDist } from "../../src/citygraph.ts";
import { recipeOf, type Recipe } from "../../src/contents.ts";
import type { CityFileContents } from "../../src/cityfile.ts";

const D = await dresser("coastal-fogcrest");
// The buildings of the streets' history go up first. make streets ARGS=coastal-fogcrest comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
D.rebuilt();
// Octavia Ave from 4th St to 10th St, with the red bridge in the middle of it.
D.scenic([211, 212, 213, 214, 215, 216]);
// Where the crews' doors are. A door was placed by the walls that show between the trees, so near one each
// tree keeps the shape that it has in the stock files: the last of the stock kinds is a fir.
const treeKey = (r: Recipe) => [...((r.at ?? r.t) as number[]), r.x, r.z].join();
const FIRS = new Set<string>(), stock = Object.values(await import(`file://${(globalThis as any).process.cwd()}/build/dress/coastal-fogcrest/stock/fogcrest-contents.ts`))[0] as CityFileContents;
for (const rows of [...Object.values(stock.blocks), ...Object.values(stock.streets)]) for (const r of rows.map(recipeOf)) if (r.k === "tree" && r.kind === 2) FIRS.add(treeKey(r));
const DOORS = D.blocks.flatMap(({ b }) => b.inCity && !b.water ? kerbDoors(D.plan, b.kx, b.kz).filter((d) => d !== null) : []);
// The landmarks' gardens, with the trees gone from where each stands.
const ROOM: [[number, number, number], number][] = [[FOG_AT.hall, 17], [FOG_AT.round, 9]];
D.edit((r) => {
  if (!["tree", "conifer"].includes(r.k) || !(r.at || r.t)) return;
  // (A street's own tree is in its tile's frame.)
  const [ox, oz, rot] = r.at ?? [...(r.t as number[]).map((k) => k * BLOCK), 0], c = Math.cos(rot), s = Math.sin(rot), u = r.x as number, v = r.z as number, x = ox + c * u + s * v, z = oz - s * u + c * v;
  if (r.k === "tree" && DOORS.some((d) => Math.hypot(x - d.x, z - d.z) < 20)) r.kind = FIRS.has(treeKey(r)) ? 2 : 0;
  if (ROOM.some(([[a, b], q]) => Math.hypot(x - a, z - b) < q)) return false;
});
D.addToStreet(213, "fogBridge", [-51, 339, 0], { side: 0 });
D.addToBlock(201, "fogHall", FOG_AT.hall);
D.addToBlock(32, "fogRound", FOG_AT.round);
const busy = D.busiest(170);

// Over the busiest streets, a shoal of paper fish here and there, each at least 220 m from the others.
const shoals: number[][] = [];
for (const [st] of busy) {
  const G = D.gantry(st.id, st.len / 2, { r: 0.3, reach: 14, over: ["tree"] });
  if (!G || shoals.some(([x, z]) => Math.hypot(x - G.at[0], z - G.at[1]) < 220)) continue;
  D.addToStreet(st.id, "fogShoal", G.at, { half: G.half, c: shoals.length % 6 }); shoals.push(G.at);
}
// Tubs of hydrangeas where people gather: round the carousel's park and the glasshouse's.
let tubs = 0;
for (const id of [32, 201]) for (const f of D.blocks.find(({ b }) => b.id === id)!.b.faces) {
  if (D.G.hasFrontage(f)) for (const [x, z, rot] of D.kerbSpots(f, { r: 0.62, every: 17, max: 2 })) D.addToStreet(f >> 1, "fogTub", [x, z, rot], { c: [0x5a7cf0, 0xa06ae8, 0xf07ab0, 0x58b8e8][tubs++ % 4] });
}
console.log(`${shoals.length} shoals and ${tubs} tubs`);

// Each landmark in a garden is clear of the streets, the water and the buildings. (The stock trees that stood
// in a garden still show in topAt, at a point or two of a ring.)
const fogRing = (x: number, z: number, r: number) => Array.from({ length: 16 }, (_, k) => [x + Math.cos(k * Math.PI / 8) * r, z + Math.sin(k * Math.PI / 8) * r]);
for (const [[x, z], r] of [[FOG_AT.hall, 7.5], [FOG_AT.round, 8]] as const) {
  const b = D.G.blockAt(x, z);
  if (!b || b.water || polyDist(b.poly, x, z) < r || [0.5, 1].some((k) => fogRing(x, z, r * k).filter(([p, q]) => D.topAt(p, q) > 3).length > 3)) throw new Error(`the landmark at ${x}, ${z} is not on open ground`);
}
D.write();
