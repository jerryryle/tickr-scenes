// Pleasantville's dressing script (make dress CITY=mainstreet-pleasantville): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { PLE_TALL, PLE_TOWER } from "../../src/city-mainstreet/pleasantville-look.ts";
import { CURB_H } from "../../src/grid.ts";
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
const doors = D.buildings("lotBuilding").filter((b) => b.r.use === "house").map((b) => { const [x0, , x1] = b.r.rect as number[], at = b.r.at!, bays = Math.max(1, Math.round((x1 - x0) / 3.4)), x = x1 - (x1 - x0) * (Math.floor(bays / 2) + 0.5) / bays, c = Math.cos(at[2]), s = Math.sin(at[2]); return [at[0] + c * x, at[1] - s * x]; });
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
      const [px, pz] = D.onFace(f, a, -0.1), gap = near.some(([dx, dz]) => Math.hypot(px - dx, pz - dz) < 1.1) || taken.some(([p, q]) => a > p && a < q);
      if (!gap && a + 0.5 <= s.a1) continue;
      const end = gap ? a - 0.5 : a;
      const at = D.onFace(f, (run + end) / 2, -0.4);
      if (end - run >= 1.5 && !leftOpen(at[0], at[1])) { D.addToBlock(block.id, "pleFence", at, { n: Math.round((end - run) * 10) / 10 }); }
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
for (const [uses, kinds, count, w0] of [[["shop", "tower"], [0, 1, 2, 4, 5, 6], 130, 4], [["works"], [7, 4, 3], 110, 4]] as const) {
  const spots = D.buildings("lotBuilding").filter((b) => (uses as readonly string[]).includes(b.r.use as string) && b.w > 6 && b.d > 5 && !PLE_TALL.some(([x, z]) => Math.hypot(b.at[0] - x, b.at[1] - z) < 30)).map((b) => ({ b, x: b.at[0], z: b.at[1] }));
  const { picks, share } = D.bestSpots(spots, count, 38);
  let i = 0;
  for (const p of picks) {
    const R = D.roofSpot(p.b, w0, 2.6);
    if (!R || leftOpen(R.at[0], R.at[1])) continue;
    D.addToBlock(p.b.block.id, "pleRoof", R.at, { what: kinds[i % kinds.length], y: Math.round(R.y * 100) / 100, h: 4.2, ...(i % 3 === 0 ? { turn: true } : {}) }); i++;
  }
  console.log(`${i} giant things on ${uses.join(" and ")} roofs, one within 38 m for ${Math.round(share * 100)}% of the time`);
}
// The town's pictures (pleasantville-dress.ts PLE_ARTS), where the truck goes: a giant one beside the door of a works here and
// there, and one in a window of a shop. The works stand well apart, and a picture is seen again only streets away.
const pleArts: { x: number; z: number; q: number }[] = [], pleCols = { red: 0xe0302a, turq: 0x19aaa4, yel: 0xffc832, cream: 0xfff2d8, pink: 0xff86ae };
const plePicture = (x: number, z: number, apart: number) => {
  const far = [0, 1, 2, 3, 4, 5].map((q) => Math.min(999, ...pleArts.filter((p) => p.q === q).map((p) => Math.hypot(p.x - x, p.z - z)))), top = Math.max(...far);
  if (top < apart) return -1;
  const among = [1, 4, 3, 5, 0, 2].filter((q) => far[q] === top), q = among[Math.floor(D.rand(x, z, 7) * among.length)];
  pleArts.push({ x, z, q }); return q;
};
const pleStreet = (use: (u: string) => boolean) => D.buildings("lotBuilding").filter((b) => use(b.r.use as string)).map((b) => {
  const [x0, z0, x1] = b.r.rect as number[], [ox, oz, a] = b.r.at!, c = Math.cos(a), s = Math.sin(a), at = (u: number, v = z0) => [ox + c * u + s * v, oz - s * u + c * v] as const;
  return { b, x0, x1, a, at, share: D.nearShare(...at((x0 + x1) / 2, z0 - 8), 30) };
}).filter((w) => w.share > 0).sort((p, q) => q.share - p.share);
const pleWorked: [number, number][] = [];
for (const { b, x0, x1, a, at } of pleStreet((u) => u === "works")) {
  const n = Math.round((x1 - x0) / 3.4), door = n > 1 ? x0 + (x1 - x0) * Math.round(n / 2) / n : (x0 + x1) / 2, h = b.r.floorH as number;
  const [p, q] = x1 - door > door - x0 ? [door + 1, x1] : [x0, door - 1], r = Math.min(h * 0.4, (q - p - 0.8) / 3.2), [x, z] = at((p + q) / 2);
  if (r < 1.6 || pleWorked.some((w) => Math.hypot(w[0] - x, w[1] - z) < 32)) continue;
  const what = plePicture(x, z, 100); if (what < 0) continue;
  const bg = [pleCols.turq, pleCols.yel, pleCols.red, pleCols.cream].filter((k) => k !== b.r.wall)[[1, 0, 1, 1, 0, 2][what]];
  D.addToBlock(b.block.id, "pleArt", [x, z, a], { what, r: Math.round(r * 100) / 100, y: Math.round((CURB_H + h * 0.5) * 100) / 100, c: bg === pleCols.red ? pleCols.cream : pleCols.red, bg }); pleWorked.push([x, z]);
}
let pleShops = 0;
for (const { b, x0, x1, a, at } of pleStreet((u) => u === "shop" || u === "tower")) {
  const L = x1 - x0, m = Math.max(1, Math.round(L / 3.4)); if (L < 4.5) continue;
  const doors = (D.plan.fileDoors(b.block.id) ?? []).map((d) => ({ p: D.G.facePt(b.block.b.sides[d.side], d.a, d.n), half: d.half }));
  const bays = Array.from({ length: m }, (_, i) => x1 - L * (i + 0.36) / m).filter((u) => { const [x, z] = at(u); return doors.every(({ p, half }) => Math.hypot(p.x - x, p.z - z) > half + 1.1); });
  if (!bays.length) continue;
  const [x, z] = at(bays[Math.floor(D.rand(x0, b.at[0], b.at[1]) * bays.length)]), what = plePicture(x, z, 45); if (what < 0) continue;
  D.addToBlock(b.block.id, "pleArt", [x, z, a], { what, r: 0.8, y: CURB_H + 2.25, c: [pleCols.red, pleCols.turq, pleCols.pink, pleCols.yel][Math.floor(D.rand(x, z, 8) * 4)] }); pleShops++;
}
console.log(`pictures on ${pleWorked.length} works and in ${pleShops} shops`);
D.write();
