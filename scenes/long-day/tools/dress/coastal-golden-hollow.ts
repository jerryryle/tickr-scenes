// Golden Hollow's dressing script (make dress CITY=coastal-golden-hollow): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import { BLOCK } from "../../src/grid.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";

const D = await dresser("coastal-golden-hollow");
// The buildings of the streets' history go up first. make streets ARGS=coastal-golden-hollow comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
D.rebuilt();

// The blocks of bare ground and trees, such as traffic islands. The journey makes no stop at one while it holds
// nothing else (facilities.ts holdsNoStop), so nothing of the city's own is listed on them.
const bare = new Set(D.blocks.filter((b) => b.recipes.every((r) => ["ground", "lamp", "tree"].includes(r.k))).map((b) => b.id));

// Street trees: cypresses line the avenues, which run north to south, and fruit trees the streets. Trees
// off the street are either, so no stock broadleaf is left.
D.edit((r, { street, block }) => {
  if (r.k !== "tree" || (block && bare.has(block.id))) return;
  const x = r.x as number, z = r.z as number, k = D.rand(x, z, 1);
  const cypress = street ? Math.abs(Math.sin(street.h0)) > 0.7 : k < 0.4;
    const h = r.h as number;
  for (const f of ["r", "kind", "g", "y", "c"]) if (f !== "y") delete r[f];
  if (r.y !== undefined) delete r.y;
  r.k = cypress ? "golCypress" : "golFruit";
  r.h = Math.round((cypress ? 7.5 + k * 4 : Math.min(h, 6.4) * 0.95) * 100) / 100;
});
const over = ["tree", "golCypress", "golFruit"];

// The side walls of houses that face a neighbour's wall over a gap too narrow to see into, kept in the house's
// unused `awning` (src_world/designs/dress/coastal-golden-hollow.ts golLot): 1 for its +x side, 2 for its -x side, or 3 for both.
D.edit((r, { block }) => {
  if (r.k !== "lotBuilding" || r.use !== "house" || !block) return;
  const [x0, z0, x1, z1] = r.rect as number[];
  let gaps = 0;
  if (z1 - z0 > 4.5) for (const q of block.recipes) {
    if (q === r || q.k !== "lotBuilding" || q.use === "pavilion" || q.at!.join() !== r.at!.join()) continue;
    const [a0, b0, a1, b1] = q.rect as number[];
    if (b0 < z0 + 1.5 && b1 > z1 - 2) [a0 - x1, x0 - a1].forEach((gap, i) => { if (gap > -0.5 && gap < 2.6) gaps |= i + 1; });
  }
  if (gaps) r.awning = gaps;
});

// A garland over one busy street in two, at its middle.
let garlands = 0;
D.busiest(150).forEach(([st], i) => {
  if (i % 2 || st.tags.freeway || st.len < 40) return;
  const G = D.gantry(st.id, st.len / 2, { r: 0.45, over });
  if (G) { D.addToStreet(st.id, "golGarland", G.at, { half: G.half }); garlands++; }
});
// Half barrels of flowers along the busiest kerbs.
const FLOWERS = [0xc83a78, 0x8a3ab0, 0xf2b030, 0xe0502a];
for (const [st] of D.busiest(320)) for (const f of [2 * st.id, 2 * st.id + 1]) {
  if (D.G.faceBlock[f] < 0 || !D.G.blocks[D.G.faceBlock[f]].inCity) continue;
  D.kerbSpots(f, { r: 0.5, out: 0.7, every: 12, max: 3 }).forEach((p, i) => D.addToStreet(st.id, "golBarrel", [p[0], p[1], p[2]], { c: FLOWERS[(st.id + i) % 4] }));
}
D.cap = Infinity;
// The vineyards outside the south and north edges, in pieces of up to nine rows, clear of the gates' roads
// (x 9, 305 and 543).
const vines = (x0: number, x1: number, z: number, rot: number) => {
  for (let n = Math.floor((x1 - x0) / 6), x = x0; n > 0; n -= 9) { const k = Math.min(9, n); D.addToStreet(null, "golVines", [x + k * 3, z, rot], { n: k, len: 46, gap: 6 }); x += k * 6; }
};
vines(-112, -6, 742, 0); vines(24, 290, 742, 0); vines(320, 400, 742, 0);
vines(236, 524, -724, Math.PI);
// Windpumps on open ground behind the pavements the truck passes most.
D.cap = 12000;
const spots = D.blocks.filter((b) => b.b.inCity && !b.b.water && !bare.has(b.id)).flatMap((b) => D.faces(b.id).flatMap((f) => D.strips(f, { depth: 3.4, min: 4.5 }).slice(0, 1).map((s) => ({ x: s.at[0], z: s.at[1], at: s.at, id: b.id }))));
const pumps = D.bestSpots(spots, 26, 55);
console.log(`windpumps: ${spots.length} places, ${pumps.picks.length} taken, near the truck ${Math.round(pumps.share * 100)}% of the time`);
for (const p of pumps.picks) D.addToBlock(p.id, "golPump", p.at);
// Open ground behind the pavements, on the faces the truck passes most: farm stalls round the market plaza,
// crates on Packing row, and short vine rows everywhere else.
const AWN = [0x7b2444, 0xe0a02e, 0x5f8a34, 0xc0502a], near = new Set(D.busiest(260).map(([st]) => st.id));
for (const b of D.blocks) if (b.b.inCity && !b.b.water && !bare.has(b.id)) for (const f of D.faces(b.id)) {
  if (!near.has(f >> 1)) continue;
  const name = D.G.streets[f >> 1].name, market = name === "42nd St" && b.x > 180 && b.x < 720, packing = b.z < -280 && (name === "Pine Ave" || name === "Oak Ave");
  D.strips(f, { depth: 2.2, min: 4.6 }).slice(0, 3).forEach((s, i) => {
    if (pumps.picks.some((p) => Math.hypot(p.x - s.at[0], p.z - s.at[1]) < 4)) return;
    const k = D.rand(s.at[0], s.at[1], 3);
    if (market || k < 0.16) { const n = Math.min(3, Math.floor(s.len / 4.8)) || 1; for (let j = 0; j < n; j++) { const p = D.onFace(f, (s.a0 + s.a1) / 2 + (j - (n - 1) / 2) * 4.8, -1.6); D.addToBlock(b.id, "golStall", p, { c: AWN[(i + j + b.id) % 4] }); } }
    else if (packing || k < 0.36) D.addToBlock(b.id, "golCrates", s.at, { n: Math.min(5, Math.floor(s.len / 1.4)) });
    else D.addToBlock(b.id, "golRow", s.at, { len: Math.min(16, Math.round(s.len - 0.8)) });
  });
}
D.write();
