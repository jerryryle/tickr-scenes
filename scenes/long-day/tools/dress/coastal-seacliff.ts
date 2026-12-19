// Seacliff's dressing script (make dress CITY=coastal-seacliff): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
// (The kit comes first: it loads the cities' dressings in the order the scene does.)
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import { kerbDoors } from "../../src/city.ts";
import { SCL_CHURCH, SCL_MILLS } from "../../src/city-coastal/seacliff-dress.ts";
import { frameApply } from "../../src/placed.ts";

// (Its stock is the hill town tools/cliffdraft.ts drafted; DRESS_STOCK holds the flat town before it.)
const D = await dresser("coastal-seacliff", { stock: "222baeb" }), G = D.G;
// (The garages' chunks at these two tiles are the city's heaviest, so nothing is added to them.)
const garage = (x: number, z: number) => ["2,-12", "-2,10"].includes(`${Math.floor(x / 60)},${Math.floor(z / 60)}`), fits = D.fits.bind(D);
D.fits = (x, z) => !garage(x, z) && fits(x, z);
const cm = (v: number) => Math.round(v * 100) / 100;

// ---- the bell towers ------------------------------------------------------------------------------
// Each stands on open ground that the truck's drives look at from 38 to 125 m off, where it reads at the
// board's size. The sites are those that together are seen for longest over the dresser's visits (D.use),
// most first, clear of doors, driveways, car parks, docks and the crews' work areas.
const TOWERS = ([
  [-410, -600], [-350, 555], [-200, -65], [-405, 545], [-200, -515], [-545, 510], [-230, 250], [-200, 400],
  [-340, 450], [-345, -500], [-200, -195], [-600, -20], [-445, -510], [695, -75], [-415, 450], [-200, -340],
  [-455, 40], [-235, 555], [-100, -515], [-605, 85], [-555, -595], [-145, 245], [-350, -605], [-310, 315],
  [675, -555], [-610, 510], [-100, -310], [-100, 335], [-495, -75], [-165, -685], [115, -555], [-450, 255],
  [-310, -430], [-295, -35], [-230, 190], [560, -560], [705, 220], [705, -250], [-200, -435], [-565, -510],
  [-340, -305], [-300, 550], [-240, 40], [655, 610],
] as [number, number][]).filter(([x, z]) => D.fits(x, z));
TOWERS.forEach(([x, z], i) => D.addToStreet(null, "sclTower", [x, z, 0], { c: i }));

// ---- over the streets -----------------------------------------------------------------------------
// The truck's busiest streets carry a white gateway or a string each, and a long one carries both. The
// cable line's streets and the shore road stay open.
const open = (tags: { cable?: boolean; scenic?: boolean }) => tags.cable || tags.scenic;
let gates = 0;
D.busiest(260).forEach(([st], i) => {
  if (open(st.tags) || st.len < 46) return;
  const gate = gates < 46 && i % 3 === 0 ? D.gantry(st.id, st.len * 0.5, { r: 0.65, reach: 16, over: ["tree"] }) : null;
  if (gate) D.addToStreet(st.id, "sclGate", gate.at, { half: cm(gate.half), c: gates++ });
  for (const u of gate ? (st.len > 92 ? [0.22] : []) : st.len > 92 ? [0.3, 0.7] : [0.5]) { const q = D.gantry(st.id, st.len * u, { r: 0.15, reach: 12, over: ["tree"] }); if (q) D.addToStreet(st.id, "sclString", q.at, { half: cm(q.half), kind: (i + (u > 0.5 ? 1 : 0)) % 2 }); }
});

// ---- before the houses ----------------------------------------------------------------------------
// A garden wall before each house but the ones that take deliveries, whose crews need the whole front.
const near = new Set(D.busiest(420).map(([st]) => st.id));
let c = 0;
for (const b of D.blocks) {
  if (!b.b.inCity || b.b.water) continue;
  const doors = kerbDoors(D.plan, b.b.kx, b.b.kz).filter((d) => !!d) as { x: number; z: number }[];
  for (const r of [...b.recipes]) {
    if (r.k !== "lotBuilding" || r.use !== "house" || (r.side as number) < 0) continue;
    const [x0, z0, x1] = r.rect as number[], [ox, oz, rot] = r.at!, [x, z] = frameApply({ ox, oz, rot }, (x0 + x1) / 2, 0.5), f = b.b.sides[r.side as number];
    if (z0 < 2.2 || x1 - x0 < 4.5 || !near.has(f >> 1) || !D.fits(x, z) || garage(ox, oz) || doors.some((d) => Math.hypot(d.x - x, d.z - z) < 9 + (x1 - x0) / 2) || TOWERS.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5 + (x1 - x0) / 2)) continue;
    D.addToBlock(b.id, "sclYard", r.at as Place, { side: r.side, rect: r.rect, c: Math.floor(D.rand(x, z) * 420) });
  }
}

// ---- on the pavements -----------------------------------------------------------------------------
for (const b of D.blocks) if (b.b.inCity && !b.b.water) for (const f of D.faces(b.id)) {
  const st = G.streets[f >> 1];
  if (!near.has(st.id)) continue;
  const shops = b.recipes.some((r) => r.k === "lotBuilding" && r.use === "shop" && b.b.sides[r.side as number] === f), foot = Math.abs(b.z) > 430;
  const put = (k: string, l: [number, number, number, number][]) => { for (const [x, z, rot] of l) D.addToStreet(st.id, k, [x, z, rot], { c: c++ % 20 }); };
  if (foot && !shops) put("sclBoat", D.kerbSpots(f, { r: 1.45, max: 1, out: 1.5, over: ["tree"] }));
  if (shops) put("sclCafe", D.kerbSpots(f, { r: 1, every: 14, max: 3, out: 1.2, over: ["tree"] }));
  put("sclPots", D.kerbSpots(f, { r: 0.6, every: 30, max: 2, out: 0.75 }));
}
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "dock" && !garage(r.at![0], r.at![1])) D.addToBlock(b.id, "sclDock", r.at as Place, { L: r.L, top: D.roof(b.id)?.y ?? 0 });

// ---- the parks ------------------------------------------------------------------------------------
// The headland's church and windmills are landmarks (seacliff-dress.ts SCL_CHURCH, SCL_MILLS): their
// ground is cleared of trees. Round them, and over the valley's park, stand chapels, lavender, broom,
// boats and café tables. Each piece is an outskirts recipe, which stands at the ground under it.
const taken: [number, number, number][] = [[SCL_CHURCH[0], SCL_CHURCH[1], 17], ...SCL_MILLS.map(([x, z]): [number, number, number] => [x, z, 7]), ...TOWERS.map(([x, z]): [number, number, number] => [x, z, 4.5])];
const PARKS: [number, number, number, number][] = [[-600, -34, -448, 40], [8, -34, 78, 40]];
const bare = (x: number, z: number, r: number) => !taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + r) && D.blockAt(x, z) !== null && [0, 1, 2, 3, 4, 5].every((k) => { const a = k * Math.PI / 3, p = x + Math.cos(a) * r, q = z + Math.sin(a) * r; return D.topAt(p, q) - D.plan.ground.at(p, q) < 0.5; });
const lawn = (k: string, x: number, z: number, rot: number, r: number, fields: Record<string, unknown>) => { D.addToStreet(null, k, [x, z, rot], fields); taken.push([x, z, r]); };
lawn("sclChapel", 30, -14, Math.PI / 2, 8, { size: 1.1, c: 0 }); lawn("sclChapel", 60, 18, -Math.PI / 2, 7, { size: 0.9, c: 2 });
for (const [x0, z0, x1, z1] of PARKS) for (let x = x0 + 5, i = 0; x < x1 - 4; x += 10.5) for (let z = z0 + 3; z < z1 - 2; z += 8.5, i++) {
  const q = D.rand(x, z, 3), px = x + (q - 0.5) * 4, pz = z + (D.rand(x, z, 4) - 0.5) * 3;
  if (!bare(px, pz, 3.4)) continue;
  if (q < 0.5) lawn("sclRows", px, pz, 0, 4.2, { w: 7.2, d: 5.1, c: q < 0.16 ? 1 : 0 });
  else if (q < 0.66) lawn("sclBoat", px, pz, q * 40, 2.5, { c: i % 20 });
  else if (q < 0.86) lawn("sclCafe", px, pz, q * 9, 2, { c: i % 20 });
}
// A third of the cars in the car parks go, and two in five of the streets' trees. More go from the blocks
// inside the north gate: the truck sees 44 car parks there at once as it arrives, the town's dearest view.
const dear = (x: number, z: number) => x > -240 && x < 480 && z < -380;
D.edit((r, w) => {
  if (r.k === "carPark") { const go = dear(r.at![0], r.at![1]) ? 0.6 : 0.35; r.cars = (r.cars as number[]).map((c, i) => D.rand(r.at![0] + i, r.at![1], 9) < go ? 0 : c); }
  if (r.k !== "tree" || !r.at) return true;
  const [ox, oz, rot] = r.at!, [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number);
  if (w.street) return D.rand(x, z, 8) < (dear(x, z) ? 0.35 : 0.6);
  if (!w.block) return true;
  // (Two in nine of the trees on the other blocks' lawns stay: more hide the white houses behind them.)
  if (w.block.district !== "park") if (D.rand(x, z, 7) > 0.22) return false;
  return !taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 1.5);
});

// ---- the sea wall ---------------------------------------------------------------------------------
// A lantern every 18 m on the wall, whose middle is 8.85 m to the sea side of the road's.
D.cap = Infinity;
for (const st of D.streets) if (/Corniche|Lighthouse/.test(st.name)) {
  const sea = D.onStreet(st.id, st.len / 2, 5)[0] < D.onStreet(st.id, st.len / 2, -5)[0] ? 8.85 : -8.85, n = Math.max(1, Math.round(st.len / 18));
  for (let i = 0; i < n; i++) D.addToStreet(st.id, "sclRail", D.onStreet(st.id, st.len * (i + 0.5) / n, sea), { c: i });
}
D.addToStreet(D.streetNear(-620, 5, "Lighthouse Rd").id, "sclBastion", [-646, 57, 0]);

D.write();
