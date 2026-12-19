// Fogcrest's dressing script (make dress CITY=coastal-fogcrest): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { FOG_AT, FOG_FULL } from "../../src/city-coastal/fogcrest-look.ts";
import { kerbDoors } from "../../src/city.ts";
import { BLOCK } from "../../src/grid.ts";
import { polyDist } from "../../src/citygraph.ts";
import { fogWay } from "../../src/city-coastal/fogcrest-dress.ts";
import { recipeOf, type Recipe } from "../../src/contents.ts";
import type { CityFileContents } from "../../src/cityfile.ts";
import { dresser } from "./kit.ts";

const D = await dresser("coastal-fogcrest");
// Octavia Ave from 4th St to 10th St, with the red bridge in the middle of it.
D.scenic([211, 212, 213, 214, 215, 216]);
// Where the crews' doors are. A door was placed by the walls that show between the trees, so near one each
// tree keeps the shape that it has in the stock files: the last of the stock kinds is a fir.
const treeKey = (r: Recipe) => [...((r.at ?? r.t) as number[]), r.x, r.z].join();
const FIRS = new Set<string>(), stock = Object.values(await import(`file://${(globalThis as any).process.cwd()}/build/dress/coastal-fogcrest/stock/fogcrest-contents.ts`))[0] as CityFileContents;
for (const rows of [...Object.values(stock.blocks), ...Object.values(stock.streets)]) for (const r of rows.map(recipeOf)) if (r.k === "tree" && r.kind === 2) FIRS.add(treeKey(r));
const DOORS = D.blocks.flatMap(({ b }) => b.inCity && !b.water ? kerbDoors(D.plan, b.kx, b.kz).filter((d) => d !== null) : []);
// The landmarks' gardens, with the trees gone from where each stands.
// Every tree that is left, [x, z, r]: what shows over a wall's foot in topAt may be a crown alone.
const TREES: [number, number, number][] = [];
const ROOM: [[number, number, number], number][] = [[FOG_AT.hall, 17], [FOG_AT.octopus, 14], [FOG_AT.round, 9]];
D.edit((r) => {
  if (!["tree", "conifer"].includes(r.k) || !(r.at || r.t)) return;
  // (A street's own tree is in its tile's frame.)
  const [ox, oz, rot] = r.at ?? [...(r.t as number[]).map((k) => k * BLOCK), 0], c = Math.cos(rot), s = Math.sin(rot), u = r.x as number, v = r.z as number, x = ox + c * u + s * v, z = oz - s * u + c * v;
  if (r.k === "tree" && DOORS.some((d) => Math.hypot(x - d.x, z - d.z) < 20)) r.kind = FIRS.has(treeKey(r)) ? 2 : 0;
  if (ROOM.some(([[a, b], q]) => Math.hypot(x - a, z - b) < q)) return false;
  TREES.push([x, z, (r.r as number) ?? 1.5]);
});
// Pictures on the stair towers of the garages' roofs.
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage") D.addToBlock(b.id, "fogGarage", r.at as [number, number, number], { side: r.side });
D.addToStreet(213, "fogBridge", [-51, 339, 0], { side: 0 });
D.addToBlock(201, "fogHall", FOG_AT.hall);
D.addToBlock(32, "fogRound", FOG_AT.round);
D.addToBlock(90, "fogMast", FOG_AT.octopus, { r: 12 });
const busy = D.busiest(170);

// Over the busiest streets: shoals of paper fish, and at every third place a little red bridge's tower.
let n = 0, m = 0;
for (const [st] of busy.slice(0, 110)) for (const f of st.len > 75 ? [0.35, 0.68] : [0.5]) {
  const G = D.gantry(st.id, st.len * f, { r: 0.3, reach: 14, over: ["tree"] });
  if (!G) continue;
  if ((n + m) % 3 === 2 && !st.tags.freeway) { D.addToStreet(st.id, "fogPortal", G.at, { half: G.half }); m++; }
  else { D.addToStreet(st.id, "fogShoal", G.at, { half: G.half, c: n % 6 }); n++; }
}
console.log(`${n} shoals and ${m} portals`);

// On the busiest pavements: tubs of hydrangeas. Behind them: hydrangeas behind a railing, away from a crew's door, and in the
// wider open places a whale clipped from a hedge.
let walks = 0, tubs = 0, beds = 0, whales = 0;
for (const [st] of busy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (!block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.62, every: 17, max: 3 })) { D.addToStreet(st.id, "fogTub", [x, z, rot], { c: [0x5a7cf0, 0xa06ae8, 0xf07ab0, 0x58b8e8][tubs++ % 4] }); }
  for (const [x, z, rot] of D.kerbSpots(f, { r: 1.2, out: st.kerb - 1.6, every: 13, max: 4 })) D.addToStreet(st.id, "fogWalk", [x, z, rot], { f: walks++ % 3 });
  const wide = D.strips(f, { depth: 6.2, min: 6.4, from: 0.4 })[0];
  if (wide && whales < 60) { D.addToBlock(block.id, "fogTopiary", wide.at, { c: whales++ % 4 }); continue; }
  // (Across a park's lawn from a stop, clear of the crew, where a truck at the kerb looks.)
  const lawn = block.district === "park" ? [4.5, 5.5, 6.5, 7.5].map((from) => D.strips(f, { depth: 6.2, min: 6.4, from })[0]).find((w) => w) : undefined;
  if (lawn) D.addToBlock(block.id, "fogTopiary", lawn.at, { c: whales++ % 4 });
  for (const s of D.strips(f, { depth: 1.3, min: 3, from: 0.1 }).filter(({ at }) => !DOORS.some((d) => Math.hypot(at[0] - d.x, at[1] - d.z) < 14)).slice(0, 2)) { D.addToBlock(block.id, "fogGarden", s.at, { n: Math.min(9, Math.round(s.len * 10) / 10), c: beds++ % 4 }); }
}
console.log(`${walks} pictures in the pavement, ${tubs} tubs, ${beds} beds and ${whales} whales`);

// The side walls of corner buildings that stand on another street near where the truck goes. The trim
// dresses a building's front alone (src/contents.ts frontOf).
let sides = 0;
for (const b of D.buildings("lotBuilding")) {
  const r = b.r as any; if (!["shop", "house", "tower"].includes(r.use)) continue;
  const [x0, z0, x1, z1] = r.rect as number[], [ox, oz, a] = r.at as number[], c = Math.cos(a), s = Math.sin(a), zm = (z0 + z1) / 2;
  if (r.use !== "house" && FOG_FULL.includes(ox)) D.addToBlock(b.block.id, "fogSide", [ox + c * (x0 + x1) / 2 + s * z0, oz - s * (x0 + x1) / 2 + c * z0, a], { w: Math.round((x1 - x0) * 100) / 100, use: "shop", top: r.use === "tower" ? 5.75 : Math.round((4.35 + 3.4 * (r.floors - 1)) * 100) / 100 });
  for (const k of [-1, 1, 0]) {
    // (0: its back. Each goes over the wall as its drawer faces, local -z outward.)
    const w = k ? z1 - z0 : x1 - x0, at = (out: number, along: number) => { const u = k ? (k < 0 ? x0 : x1) + k * out : (x0 + x1) / 2 + along, v = k ? zm + along : z1 + out; return [ox + c * u + s * v, oz - s * u + c * v] as const; };
    // The longest stretch of it with nothing against it: a house's side is dressed whole or not at all.
    let from = -w / 2, e0 = 0, e1 = 0;
    for (let e = -w / 2; e <= w / 2 + 0.01; e += 0.25) {
      if ([1.2, 2.5].some((o) => { const [p, q] = at(o, e); return D.topAt(p, q) >= 3 && !(r.use === "house" && TREES.some((t) => Math.hypot(t[0] - p, t[1] - q) < t[2] * 1.4 + 0.5)); })) from = e + 0.25; else if (e - from > e1 - e0) { e0 = from; e1 = e; }
    }
    if (e1 - e0 > w - 0.6) { e0 = -w / 2; e1 = w / 2; }
    if (e1 - e0 < 4.2 || w < 4.2 || !(D.nearShare(...at(8, 0), k ? 40 : 18) > 0)) continue;
    const [x, z] = at(0, (e0 + e1) / 2);
    D.addToBlock(b.block.id, "fogSide", [x, z, k ? a - k * Math.PI / 2 : a + Math.PI], { w: Math.round((e1 - e0) * 100) / 100, use: r.use === "house" ? "house" : "shop", ...(r.use === "house" && e1 - e0 < w ? { part: 1 } : {}),
      top: Math.round((r.use === "tower" ? 5.75 : r.use === "house" ? 0.15 + 3.1 * r.floors : 4.35 + 3.4 * (r.floors - 1)) * 100) / 100 }); sides++;
  }
}
console.log(`${sides} side walls on another street`);

// On the flat roofs near where the truck goes: gold whales, cupolas of stained glass and octopuses.
const spots = D.buildings("lotBuilding", "shop", "court").filter((b) => b.r.use !== "house" && b.w > 6 && b.d > 6).map((b) => ({ b, x: b.at[0], z: b.at[1] }));
const { picks, share } = D.bestSpots(spots, 150, 40);
let i = 0;
for (const p of picks) {
  const R = D.roofSpot(p.b, 5, 3.4);
  if (R) D.addToBlock(p.b.block.id, "fogRoof", R.at, { what: [0, 1, 2, 1, 0, 3][i++ % 6], y: Math.round(R.y * 100) / 100 });
}
console.log(`${i} things on roofs, one within 40 m for ${Math.round(share * 100)}% of the time`);
// Each landmark in a garden is clear of the streets, the water and the buildings, each serpent's ring lies in
// the river, and the whales swim over every roof on their way. (The stock trees that stood in a garden still
// show in topAt, at a point or two of a ring.)
const fogRing = (x: number, z: number, r: number) => Array.from({ length: 16 }, (_, k) => [x + Math.cos(k * Math.PI / 8) * r, z + Math.sin(k * Math.PI / 8) * r]);
for (const [[x, z], r] of [[FOG_AT.hall, 7.5], [FOG_AT.octopus, 12], [FOG_AT.round, 8]] as const) {
  const b = D.G.blockAt(x, z);
  if (!b || b.water || polyDist(b.poly, x, z) < r || [0.5, 1].some((k) => fogRing(x, z, r * k).filter(([p, q]) => D.topAt(p, q) > 3).length > 3)) throw new Error(`the landmark at ${x}, ${z} is not on open ground`);
}
for (const x of [-21, 39]) if (fogRing(x, 339, 12.5).some(([p, q]) => !D.G.blockAt(p, q)?.water)) throw new Error(`the serpent at ${x} leaves the river`);
for (let s = 0; s < fogWay.length; s += 1.5) {
  const p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, show: true };
  fogWay.at(s, p);
  if (fogRing(p.x, p.z, 4).some(([a, b]) => D.topAt(a, b) > 16)) throw new Error(`a roof stands in the whales' way at ${p.x}, ${p.z}`);
}
D.write();
