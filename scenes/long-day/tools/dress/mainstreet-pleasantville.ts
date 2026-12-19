// Pleasantville's dressing script (make dress CITY=mainstreet-pleasantville): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { PLE_TALL, PLE_TOWER } from "../../src/city-mainstreet/pleasantville-look.ts";
import { dresser } from "./kit.ts";

const D = await dresser("mainstreet-pleasantville");
const paints = [0x35b3ad, 0xf47fa4, 0xe8473c, 0xf5c542, 0x6fb7e8, 0xf6ecd2], walls = [0xf09ca6, 0x7fd0bb, 0x86bfe8, 0xf2cf5e];
const busy = D.busiest(140);
// The Rialto's place: the front of the theatre block's shop on 46th St.
const RIALTO: [number, number, number] = [429.81 + Math.cos(0.013159) * 29.2 + Math.sin(0.013159) * 0.4, -230.71 - Math.sin(0.013159) * 29.2 + Math.cos(0.013159) * 0.4, 0.013159];

// The landmarks (pleasantville-dress.ts). Each takes the place of the stock trees, car parks and small
// things that stood in its yard; the buildings and their doors stay.
const yards: [number, number, number][] = [[333, 155, 17], [-83, 157, 13.5], [-171, 249, 10.5], [325, -143, 11], [PLE_TOWER[0], PLE_TOWER[1], 8], ...PLE_TALL.map(([x, z]): [number, number, number] => [x, z, 5])];
// (The trees that would hide a landmark from the road beside it.)
const views: [number, number, number][] = [[333, 155, 27], [-84, 151, 27], [-171, 249, 25], [325, -143, 28]];
const LOOSE = ["tree", "conifer", "carPark", "planter", "shed", "containers"];
// (A recipe whose frame is its tile's corner holds its own x and z.)
const placeOf = (r: any): [number, number] => r.x !== undefined ? [r.at[0] + Math.cos(r.at[2]) * r.x + Math.sin(r.at[2]) * r.z, r.at[1] - Math.sin(r.at[2]) * r.x + Math.cos(r.at[2]) * r.z] : [r.at[0], r.at[1]];
D.edit((r, { street }) => {
  if (!r.at || !LOOSE.includes(r.k)) return;
  const [x, z] = placeOf(r);
  if (yards.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) return false;
  if (r.k === "tree" && views.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) return false;
  // (Nor between the rocket and the corner the truck sees it from, 300 -112.)
  if (r.k === "tree") { const u = ((x - 300) * 25 - (z + 112) * 31) / 39.8, v = Math.abs((x - 300) * 31 + (z + 112) * 25) / 39.8; if (u > -2 && u < 40 && v < 6) { console.log(`a tree at ${x.toFixed(0)}, ${z.toFixed(0)} hid the rocket`); return false; } }
  if (street && r.k === "tree" && Math.hypot(x - RIALTO[0], z - RIALTO[1]) < 7) return false;   // (from under the Rialto's canopy)
});
D.addToBlock(245, "pleDrive", [346, 154, Math.PI / 2 - 0.0873]);
D.addToBlock(245, "pleTicket", [331, 171.5, Math.PI]);
D.addToBlock(238, "pleDiner", [-84, 151, -0.054]);
D.addToBlock(396, "pleStand", [-171, 249, 0]);
D.addToBlock(158, "pleRocket", [325, -143, 0.1]);
D.addToBlock(144, "pleMarquee", RIALTO, { w: 9.2 });

// Two corners a trailer's tail only just clears (make tractorturns bans a turn there otherwise).
const tight = (x: number, z: number) => [[379.18, -295.29], [309, -231]].some(([a, b]) => Math.hypot(x - a, z - b) < 36);
// Bunting over the busiest streets, one or two strings to a block.
let n = 0;
for (const [st] of busy.slice(0, 70)) for (const f of st.len > 70 ? [0.33, 0.67] : [0.5]) {
  const G = D.gantry(st.id, st.len * f, { r: 0.15, reach: 14, over: ["tree"] });
  if (G && !tight(G.at[0], G.at[1])) { D.addToStreet(st.id, "pleBunting", G.at, { half: G.half }); n++; }
}
console.log(`${n} strings of bunting`);

// Along the pavements of the busiest streets: signs with words, drinks machines and telephone boxes.
let w = 0;
for (const [st] of busy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (!block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  const district = block.district, out = 0.5;
  if (district === "commercial" || district === "downtown") for (const [x, z, rot] of D.kerbSpots(f, { r: 0.9, out: 1.0, every: 30, max: 1, over: ["tree"] })) D.addToStreet(st.id, "pleBlade", [x, z, rot], { w: w++ % 12, c: [0xd8322a, 0x128f8a, 0x2a62b8][w % 3] });
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.5, out: out + 0.1, every: 24, max: 2 })) if (tight(x, z)) continue; else if (D.rand(x, z, 3) < 0.75) D.addToStreet(st.id, "pleVend", [x, z, rot], { c: [0xe0302a, 0x19aaa4, 0xe0302a, 0xf0a020][Math.floor(D.rand(x, z) * 4)] }); else D.addToStreet(st.id, "pleBooth", [x, z, rot]);
}

// Behind the pavements of the streets with houses: white picket fences with a gap at each path, and
// carports with finned cars in them.
const doors = D.buildings("lotBuilding").filter((b) => b.r.use === "house").map((b) => { const [x0, , x1] = b.r.rect as number[], at = b.r.at!, bays = Math.max(1, Math.round((x1 - x0) / 3.4)), x = x1 - (x1 - x0) * (Math.floor(bays / 2) + 0.5) / bays, c = Math.cos(at[2]), s = Math.sin(at[2]); return [at[0] + c * x, at[1] - s * x]; });
for (const [st] of busy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  const block = D.blocks.find((b) => b.b.faces.includes(f));
  if (!block?.b.inCity || block.b.water || !D.G.hasFrontage(f)) continue;
  const near = doors.filter(([x, z]) => { const [a, , ] = D.onFace(f, D.G.faceLen(f) / 2, 0); return Math.hypot(a - x, D.onFace(f, D.G.faceLen(f) / 2, 0)[1] - z) < D.G.faceLen(f); });
  const taken: [number, number][] = [];
  for (const s of D.strips(f, { depth: 5.4, min: 3.9, from: 0.3 }).slice(0, 2)) {
    const a = (s.a0 + s.a1) / 2, [x, z, rot] = D.onFace(f, a, -3.2);
    if (near.some(([dx, dz]) => { const [px, pz] = D.onFace(f, a, 0); return Math.hypot(px - dx, pz - dz) < 2.8; })) continue;
    D.addToBlock(block.id, "pleCarport", [x, z, rot], { c: paints[Math.floor(D.rand(x, z) * 6)], wall: walls[Math.floor(D.rand(x, z, 2) * 4)], ...(D.rand(x, z, 5) < 0.6 ? { out: true } : {}) }); taken.push([a - 2, a + 2]);
  }
  if (block.district !== "residential") continue;
  for (const s of D.strips(f, { depth: 0.5, min: 2.2, from: 0.15 })) {
    let run = s.a0;
    for (let a = s.a0; a <= s.a1 + 0.01; a += 0.5) {
      const [px, pz] = D.onFace(f, a, -0.1), gap = near.some(([dx, dz]) => Math.hypot(px - dx, pz - dz) < 1.1) || taken.some(([p, q]) => a > p && a < q);
      if (!gap && a + 0.5 <= s.a1) continue;
      const end = gap ? a - 0.5 : a;
      if (end - run >= 1.5) { D.addToBlock(block.id, "pleFence", D.onFace(f, (run + end) / 2, -0.4), { n: Math.round((end - run) * 10) / 10 }); }
      run = a + 0.5;
    }
  }
}

// The side walls of corner shops and towers that stand on another street near where the truck goes. The
// trim dresses a building's front alone (src/contents.ts frontOf).
let sides = 0;
for (const b of D.buildings("lotBuilding")) {
  const r = b.r as any; if (r.use !== "shop" && r.use !== "tower") continue;
  const [x0, z0, x1, z1] = r.rect as number[], [ox, oz, a] = r.at as number[], c = Math.cos(a), s = Math.sin(a), w = z1 - z0, zm = (z0 + z1) / 2;
  for (const k of [-1, 1]) {
    const at = (out: number, along: number) => { const u = (k < 0 ? x0 : x1) + k * out, v = zm + along; return [ox + c * u + s * v, oz - s * u + c * v] as const; };
    const open = [1, 2.5, 4].every((o) => [-0.3, 0, 0.3].every((f) => { const [x, z] = at(o, f * w); return D.topAt(x, z) < 3; })), [x, z] = at(0, 0);
    if (w < 5 || !open || !(D.nearShare(...at(8, 0), 22) > 0)) continue;
    D.addToBlock(b.block.id, "pleSide", [x, z, a - k * Math.PI / 2], { w: Math.round(w * 100) / 100, top: Math.round((r.use === "tower" ? 5.15 + 3.6 * r.floors : 4.35 + 3.4 * (r.floors - 1)) * 100) / 100 }); sides++;
  }
}
console.log(`${sides} side walls on another street`);

// Giant things on the roofs near where the truck goes: food and play on the shops, the space age on the works.
for (const [uses, kinds, count, w0] of [[["shop", "tower"], [0, 1, 2, 4, 5, 6], 130, 4], [["works"], [7, 8, 3], 110, 4]] as const) {
  const spots = D.buildings("lotBuilding").filter((b) => (uses as readonly string[]).includes(b.r.use as string) && b.w > 6 && b.d > 5 && !PLE_TALL.some(([x, z]) => Math.hypot(b.at[0] - x, b.at[1] - z) < 30)).map((b) => ({ b, x: b.at[0], z: b.at[1] }));
  const { picks, share } = D.bestSpots(spots, count, 38);
  let i = 0;
  for (const p of picks) {
    const R = D.roofSpot(p.b, w0, 2.6);
    if (!R) continue;
    D.addToBlock(p.b.block.id, "pleRoof", R.at, { what: kinds[i % kinds.length], y: Math.round(R.y * 100) / 100, h: 4.2, ...(i % 3 === 0 ? { turn: true } : {}) }); i++;
  }
  console.log(`${i} giant things on ${uses.join(" and ")} roofs, one within 38 m for ${Math.round(share * 100)}% of the time`);
}
D.write();
