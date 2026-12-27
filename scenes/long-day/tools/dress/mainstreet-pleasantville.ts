// Pleasantville's dressing script (make dress CITY=mainstreet-pleasantville): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import { PLE_TALL, PLE_YARDS } from "../../src/city-mainstreet/pleasantville-look.ts";
import { BLOCK, CURB_H } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { frontPt } from "../../src/shapes.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";

const D = await dresser("mainstreet-pleasantville");
// The buildings of the streets' history go up first. make streets ARGS=mainstreet-pleasantville comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
D.rebuilt();
const paints = [0x35b3ad, 0xf47fa4, 0xe8473c, 0xf5c542, 0x6fb7e8, 0xf6ecd2], walls = [0xf09ca6, 0x7fd0bb, 0x86bfe8, 0xf2cf5e];
const busy = D.busiest(140);

// The landmarks (src_world/designs/dress/mainstreet-pleasantville.ts). Each takes the place of the stock trees, car parks and small
// things that stood in its yard; the buildings and their doors stay.
// (The trees that would hide a landmark from the road beside it.)
const views: [number, number, number][] = [[333, 155, 27], [-84, 151, 27], [-171, 249, 25], [325, -143, 28]];
const LOOSE = ["tree", "conifer", "carPark", "planter", "shed", "containers"];
// (A recipe whose frame is its tile's corner holds its own x and z.)
const placeOf = (r: any): [number, number] => r.x !== undefined ? [r.at[0] + Math.cos(r.at[2]) * r.x + Math.sin(r.at[2]) * r.z, r.at[1] - Math.sin(r.at[2]) * r.x + Math.cos(r.at[2]) * r.z] : [r.at[0], r.at[1]];
D.edit((r, { street }) => {
  if (!r.at || !LOOSE.includes(r.k)) return;
  const [x, z] = placeOf(r);
  if (PLE_YARDS.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) return false;
  if (r.k === "tree" && views.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) return false;
  // (Nor between the rocket and the corner the truck sees it from, 300 -112.)
  if (r.k === "tree") { const u = ((x - 300) * 25 - (z + 112) * 31) / 39.8, v = Math.abs((x - 300) * 31 + (z + 112) * 25) / 39.8; if (u > -2 && u < 40 && v < 6) { console.log(`a tree at ${x.toFixed(0)}, ${z.toFixed(0)} hid the rocket`); return false; } }
});
D.addToBlock(245, "pleDrive", [346, 154, Math.PI / 2 - 0.0873]);
D.addToBlock(245, "pleTicket", [331, 171.5, Math.PI]);
D.addToBlock(238, "pleDiner", [-84, 151, -0.054]);
D.addToBlock(396, "pleStand", [-171, 249, 0]);
D.addToBlock(158, "pleRocket", [325, -143, 0.1]);

// Two corners a trailer's tail only just clears (make tractorturns bans a turn there otherwise).
const tight = (x: number, z: number) => [[379.18, -295.29], [309, -231]].some(([a, b]) => Math.hypot(x - a, z - b) < 36);
// Places left open (x, z, radius): tiles with room for more small things, beside the plain walls of the works.
const LEFT_OPEN = [[563, -457, 19.5], [587.6, -436.5, 1], [-374, -210, 20], [-173, 312, 10], [-145, 343, 12], [-212, 190, 24], [-247, 288, 5], [-280, 283, 4], [-272, 241, 8], [-253, 261, 10], [-286, 424, 14], [-254, 468, 24], [-370, -34, 28], [393, 526, 37], [400, 580, 20.5]];
const leftOpen = (x: number, z: number) => LEFT_OPEN.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
// Bunting over the busiest streets, one or two strings to a block.
let n = 0;
for (const [st] of busy.slice(0, 70)) for (const f of st.len > 70 ? [0.33, 0.67] : [0.5]) {
  const G = D.gantry(st.id, st.len * f, { r: 0.15, reach: 14, over: ["tree"] });
  if (G && !tight(G.at[0], G.at[1]) && !leftOpen(G.at[0], G.at[1])) { D.addToStreet(st.id, "pleBunting", G.at, { half: G.half }); n++; }
}
console.log(`${n} strings of bunting`);

// Along the pavements of the busiest streets: signs with words, drinks machines and telephone boxes.
let w = 0;
for (const [st] of busy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (!block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  const district = block.district, out = 0.5;
  if (district === "commercial" || district === "downtown") for (const [x, z, rot] of D.kerbSpots(f, { r: 0.9, out: 1.0, every: 30, max: 1, over: ["tree"] })) if (!leftOpen(x, z)) D.addToStreet(st.id, "pleBlade", [x, z, rot], { w: w++ % 12, c: [0xd8322a, 0x128f8a, 0x2a62b8][w % 3] });
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.5, out: out + 0.1, every: 24, max: 2 })) if (tight(x, z) || leftOpen(x, z)) continue; else if (D.rand(x, z, 3) < 0.75) D.addToStreet(st.id, "pleVend", [x, z, rot], { c: [0xe0302a, 0x19aaa4, 0xe0302a, 0xf0a020][Math.floor(D.rand(x, z) * 4)] }); else D.addToStreet(st.id, "pleBooth", [x, z, rot]);
}

// Behind the pavements of the streets with houses: white picket fences with a gap at each path, and
// carports with finned cars in them.
const doors = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "bldg" && r.floors).map((r) => { const [ox, oz, rot] = r.at!, [x, z] = frontPt(r.side as number, r.door as number, 0); return frameApply({ ox, oz, rot }, x, z); }));   // (where each door's path meets the pavement)
for (const [st] of busy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (!block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  const near = doors.filter(([x, z]) => { const [a, , ] = D.onFace(f, D.G.faceLen(f) / 2, 0); return Math.hypot(a - x, D.onFace(f, D.G.faceLen(f) / 2, 0)[1] - z) < D.G.faceLen(f); });
  const taken: [number, number][] = [];
  for (const s of D.strips(f, { depth: 5.4, min: 3.9, from: 0.3 }).slice(0, 2)) {
    const a = (s.a0 + s.a1) / 2, [x, z, rot] = D.onFace(f, a, -3.2);
    if (leftOpen(x, z) || near.some(([dx, dz]) => { const [px, pz] = D.onFace(f, a, 0); return Math.hypot(px - dx, pz - dz) < 2.8; })) continue;
    D.addToBlock(block.id, "pleCarport", [x, z, rot], { c: paints[Math.floor(D.rand(x, z) * 6)], wall: walls[Math.floor(D.rand(x, z, 2) * 4)], ...(D.rand(x, z, 5) < 0.6 ? { out: true } : {}) }); taken.push([a - 2, a + 2]);
  }
  if (block.district !== "residential") continue;
  for (const s of D.strips(f, { depth: 0.5, min: 2.2, from: 0.15 })) {
    let run = s.a0;
    for (let a = s.a0; a <= s.a1 + 0.01; a += 0.5) {
      const [px, pz] = D.onFace(f, a, -0.1), gap = near.some(([dx, dz]) => Math.hypot(px - dx, pz - dz) < 1.6) || taken.some(([p, q]) => a > p && a < q);
      if (!gap && a + 0.5 <= s.a1) continue;
      const end = gap ? a - 0.5 : a;
      const at = D.onFace(f, (run + end) / 2, -0.4);
      if (end - run >= 1.5 && !leftOpen(at[0], at[1])) { D.addToBlock(block.id, "pleFence", at, { n: Math.round((end - run) * 10) / 10 }); }
      run = a + 0.5;
    }
  }
}

// Giant things of the space age on the roofs of the works near where the truck goes. (The shops carry their own: src_world/designs/spaceage/shops.ts.)
{
  const kinds = [7, 4, 3];
  const spots = D.buildings("lotBuilding").filter((b) => b.r.use === "works" && b.w > 6 && b.d > 5 && !PLE_TALL.some(([x, z]) => Math.hypot(b.at[0] - x, b.at[1] - z) < 30)).map((b) => ({ b, x: b.at[0], z: b.at[1] }));
  const { picks, share } = D.bestSpots(spots, 110, 38);
  let i = 0;
  for (const p of picks) {
    const R = D.roofSpot(p.b, 4, 2.6);
    if (!R || leftOpen(R.at[0], R.at[1])) continue;
    D.addToBlock(p.b.block.id, "pleRoof", R.at, { what: kinds[i % kinds.length], y: Math.round(R.y * 100) / 100, h: 4.2, ...(i % 3 === 0 ? { turn: true } : {}) }); i++;
  }
  console.log(`${i} giant things on works roofs, one within 38 m for ${Math.round(share * 100)}% of the time`);
}
// The town's pictures (src_world/designs/dress/mainstreet-pleasantville.ts PLE_ARTS), where the truck goes: a giant one beside the door of a works here and
// there. The works stand well apart, and a picture is seen again only streets away.
const pleArts: { x: number; z: number; q: number }[] = [], pleCols = { red: 0xe0302a, turq: 0x19aaa4, yel: 0xffc832, cream: 0xfff2d8 };
const plePicture = (x: number, z: number) => {
  const far = [0, 1, 2, 3, 4, 5].map((q) => Math.min(999, ...pleArts.filter((p) => p.q === q).map((p) => Math.hypot(p.x - x, p.z - z)))), top = Math.max(...far);
  if (top < 100) return -1;
  const among = [1, 4, 3, 5, 0, 2].filter((q) => far[q] === top), q = among[Math.floor(D.rand(x, z, 7) * among.length)];
  pleArts.push({ x, z, q }); return q;
};
const pleStreet = () => D.buildings("lotBuilding").filter((b) => b.r.use === "works").map((b) => {
  const [x0, z0, x1] = b.r.rect as number[], [ox, oz, a] = b.r.at!, c = Math.cos(a), s = Math.sin(a), at = (u: number, v = z0) => [ox + c * u + s * v, oz - s * u + c * v] as const;
  return { b, x0, x1, a, at, share: D.nearShare(...at((x0 + x1) / 2, z0 - 8), 30) };
}).filter((w) => w.share > 0).sort((p, q) => q.share - p.share);
const pleWorked: [number, number][] = [];
for (const { b, x0, x1, a, at } of pleStreet()) {
  const n = Math.round((x1 - x0) / 3.4), door = n > 1 ? x0 + (x1 - x0) * Math.round(n / 2) / n : (x0 + x1) / 2, h = b.r.floorH as number;
  const [p, q] = x1 - door > door - x0 ? [door + 1, x1] : [x0, door - 1], r = Math.min(h * 0.4, (q - p - 0.8) / 3.2), [x, z] = at((p + q) / 2);
  if (r < 1.6 || pleWorked.some((w) => Math.hypot(w[0] - x, w[1] - z) < 32)) continue;
  const what = plePicture(x, z); if (what < 0) continue;
  const bg = [pleCols.turq, pleCols.yel, pleCols.red, pleCols.cream].filter((k) => k !== b.r.wall)[[1, 0, 1, 1, 0, 2][what]];
  D.addToBlock(b.block.id, "pleArt", [x, z, a], { what, r: Math.round(r * 100) / 100, y: Math.round((CURB_H + h * 0.5) * 100) / 100, c: bg === pleCols.red ? pleCols.cream : pleCols.red, bg }); pleWorked.push([x, z]);
}
console.log(`pictures on ${pleWorked.length} works`);
D.write();
