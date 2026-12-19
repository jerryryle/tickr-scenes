// Seacliff's dressing script (make dress CITY=coastal-seacliff): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
// (The kit comes first: it loads the cities' dressings in the order the scene does.)
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import { kerbDoors } from "../../src/city.ts";
import { BAY } from "../../src/facade.ts";
import { SCL_CHURCH, SCL_MILLS } from "../../src/city-coastal/seacliff-dress.ts";
import type { Recipe } from "../../src/contents.ts";
import type { DockLayout } from "../../src/facilities.ts";
import { frameApply } from "../../src/placed.ts";
import { frontPt } from "../../src/shapes.ts";

// (Its stock is the hill town tools/cliffdraft.ts drafted; DRESS_STOCK holds the flat town before it.)
const D = await dresser("coastal-seacliff", { stock: "222baeb" }), G = D.G;
// (The garages' chunks at these two tiles are the city's heaviest, so nothing is added to them.)
const garage = (x: number, z: number) => ["2,-12", "-2,10"].includes(`${Math.floor(x / 60)},${Math.floor(z / 60)}`), fits = D.fits.bind(D);
D.fits = (x, z) => !garage(x, z) && fits(x, z);
// (What the check at the end looks at: the towers and the chapels.)
const marks: Recipe[] = [], add = D.addToStreet.bind(D);
D.addToStreet = (st, k, at, fields) => { const r = add(st, k, at, fields); if (k === "sclTower" || k === "sclChapel") marks.push(r); return r; };
const cm = (v: number) => Math.round(v * 100) / 100;

// ---- the bell towers ------------------------------------------------------------------------------
// Each stands on open ground that the truck's drives look at from 38 to 125 m off, where it reads at the
// board's size. The sites are those that together are seen for longest over the dresser's visits (D.use),
// most first, clear of doors, driveways, car parks, docks and the crews' work areas.
const TOWERS = ([
  [-410, -600], [-350, 555], [-200, -65], [-405, 545], [-200, -515], [-545, 510], [-230, 250], [-200, 400],
  [-340, 450], [-345, -500], [-200, -195], [-600, -20], [-445, -510], [695, -75], [-415, 450], [-200, -340],
  [-455, 40], [-235, 555], [-100, -515], [-605, 85], [-555, -595], [-145, 245], [-350, -605], [-310, 315],
  [-610, 510], [-100, -310], [-100, 335], [-495, -75], [-165, -685], [115, -555], [-450, 255],
  [-310, -430], [-295, -35], [-230, 190], [705, 224], [705, -249], [-200, -435], [-565, -510],
  [-340, -305], [-300, 550], [-240, 40], [655, 610],
] as [number, number][]).filter(([x, z]) => D.fits(x, z));
TOWERS.forEach(([x, z], i) => D.addToStreet(null, "sclTower", [x, z, 0], { c: i }));

// ---- over the streets -----------------------------------------------------------------------------
// A third of the truck's busiest streets carry a white gateway. Valley Ave, the main shopping street, alone has
// strings over it. The cable line's streets and the shore road stay open.
const open = (tags: { cable?: boolean; scenic?: boolean }) => tags.cable || tags.scenic;
let gates = 0;
// (A place between the street's trees, or else one that takes a tree's.)
const span = (id: number, s: number, o: { r: number; reach: number }) => D.gantry(id, s, o) ?? D.gantry(id, s, { ...o, over: ["tree"] });
D.busiest(260).forEach(([st], i) => {
  if (open(st.tags) || st.len < 46) return;
  const gate = gates < 46 && i % 3 === 0 ? span(st.id, st.len * 0.5, { r: 0.65, reach: 16 }) : null;
  if (gate) D.addToStreet(st.id, "sclGate", gate.at, { half: cm(gate.half), c: gates++ });
  if (st.name === "Valley Ave") for (const u of gate ? (st.len > 92 ? [0.22] : []) : st.len > 92 ? [0.3, 0.7] : [0.5]) { const q = span(st.id, st.len * u, { r: 0.15, reach: 12 }); if (q) D.addToStreet(st.id, "sclString", q.at, { half: cm(q.half), kind: (i + (u > 0.5 ? 1 : 0)) % 2 }); }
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
// Boats stand only within 100 m of the cliff, where the ground is level under the whole keel.
// (The cliff is at the first block from the west within 40 m along it, since a street here is on no block.)
const shoreAt = (z: number) => Math.min(...[-40, -20, 0, 20, 40].map((d) => { let w = -700; while (w < 0 && !D.onLand(w, z + d)) w += 5; return w; }));
const ashore = (x: number, z: number) => x - shoreAt(z) < 100;
const level = (x: number, z: number, rot: number) => { const h = (t: number) => D.plan.ground.at(x + Math.cos(rot) * t, z - Math.sin(rot) * t); return Math.max(...[-1.6, -0.8, 0.8, 1.6].map((t) => Math.abs(h(t) - h(0)))) < 0.08; };
// A third of the shops are cafés, with a table or two before them: an even `ground` gives one its painted arches
// (sclShop). Pots stand before houses and shops, and not on a block that has works, a dock, a shed or containers.
const heavy = (r: Recipe) => ["dock", "shed", "containers"].includes(r.k) || (r.k === "lotBuilding" && r.use === "works");
const cafeAt = (b: (typeof D.blocks)[number], f: number, x: number, z: number) => b.recipes.find((r) => {
  if (r.k !== "lotBuilding" || r.use !== "shop" || !r.at || b.b.sides[r.side as number] !== f) return false;
  const [ox, oz, h] = r.at, u = (x - ox) * Math.cos(h) - (z - oz) * Math.sin(h), [x0, z0, x1] = r.rect as number[];
  return u > x0 + 1 && u < x1 - 1 && D.rand(ox + x0, oz + z0, 5) < 0.34;
});
for (const b of D.blocks) if (b.b.inCity && !b.b.water) for (const f of D.faces(b.id)) {
  const st = G.streets[f >> 1];
  if (!near.has(st.id)) continue;
  const shops = b.recipes.some((r) => r.k === "lotBuilding" && r.use === "shop" && b.b.sides[r.side as number] === f), foot = Math.abs(b.z) > 430;
  const put = (k: string, l: [number, number, number, number][]) => { for (const [x, z, rot] of l) D.addToStreet(st.id, k, [x, z, rot], { c: c++ % 20 }); };
  if (foot && !shops) put("sclBoat", D.kerbSpots(f, { r: 1.45, max: 1, out: 1.5 }).filter(([x, z, rot]) => ashore(x, z) && level(x, z, rot)));
  if (shops) put("sclCafe", D.kerbSpots(f, { r: 1, every: 7, max: 12, out: 1.2 }).filter(([x, z]) => { const r = cafeAt(b, f, x, z); if (r) r.ground = 2; return !!r; }));
  if (!b.recipes.some(heavy)) put("sclPots", D.kerbSpots(f, { r: 0.6, every: 30, max: shops ? 2 : 1, out: 0.75 }));
}
// The docks with a painted sea are far enough apart that no view holds two.
const SEAS = [[-614, -631], [-290, -720], [-514, 560]];
// (A dock's canopy is drawn by chance, so it is looked for over the platform's edge.)
const canopy = (r: Recipe) => { const L = r.L as DockLayout, [ox, oz, rot] = r.at!, [x, z] = frameApply({ ox, oz, rot }, ...frontPt(L.side, L.a0 + 3.3, L.edge - 0.2)); return D.topAt(x, z) - D.plan.ground.at(x, z) > 4; };
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "dock" && !garage(r.at![0], r.at![1])) D.addToBlock(b.id, "sclDock", r.at as Place, { L: r.L, top: D.roof(b.id)?.y ?? 0, ...(canopy(r) ? { can: 1 } : {}), ...(SEAS.some(([x, z]) => Math.hypot(x - r.at![0], z - r.at![1]) < 5) ? { sea: 1 } : {}) });

// ---- the parks ------------------------------------------------------------------------------------
// The headland's church and windmills are landmarks (seacliff-dress.ts SCL_CHURCH, SCL_MILLS): their
// ground is cleared of trees. Round them, and over the valley's park, stand chapels, lavender, broom
// and, by the sea, boats. Each piece is an outskirts recipe, which stands at the ground under it.
// (Each piece's outline in its own frame, x0, z0, x1 and z1, and whether it is as tall as a tree's crown.)
type Box = [x0: number, z0: number, x1: number, z1: number, tall: boolean];
const BOXES: Record<string, (k: number) => Box> = { sclChapel: (k) => [-3 * k, -3.7 * k, 3 * k, 8 * k, true], sclRows: () => [-3.6, -3.4, 4.2, 3.4, false], sclBoat: () => [-1.75, -0.65, 1.75, 0.65, false] };
const TOWER: Box = [-3.05, -3.05, 3.05, 3.05, true], boxes: [number, number, number, ...Box][] = [[...SCL_CHURCH, ...BOXES.sclChapel(1.75)], [...SCL_CHURCH, -12.05, -5.05, -5.95, 1.05, true], ...SCL_MILLS.map(([x, z, a]): [number, number, number, ...Box] => [x, z, a, -3.5, -5.3, 4.5, 5.3, true]), ...TOWERS.map(([x, z]): [number, number, number, ...Box] => [x, z, 0, ...TOWER])];
const taken: [number, number, number][] = [[SCL_CHURCH[0], SCL_CHURCH[1], 17], ...SCL_MILLS.map(([x, z]): [number, number, number] => [x, z, 7]), ...TOWERS.map(([x, z]): [number, number, number] => [x, z, 4.5])];
const PARKS: [number, number, number, number][] = [[-600, -34, -448, 40], [8, -34, 78, 40]];
const bare = (x: number, z: number, r: number) => !taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + r) && D.blockAt(x, z) !== null && [0, 1, 2, 3, 4, 5].every((k) => { const a = k * Math.PI / 3, p = x + Math.cos(a) * r, q = z + Math.sin(a) * r; return D.topAt(p, q) - D.plan.ground.at(p, q) < 0.5; });
const lawn = (k: string, x: number, z: number, rot: number, r: number, fields: Record<string, unknown>) => { D.addToStreet(null, k, [x, z, rot], fields); taken.push([x, z, r]); const b = BOXES[k](fields.size as number); boxes.push([x, z, rot, ...b]); };
lawn("sclChapel", 30, -14, Math.PI / 2, 8, { size: 1.1, c: 0 }); lawn("sclChapel", 60, 18, -Math.PI / 2, 7, { size: 0.9, c: 2 });
for (const [x0, z0, x1, z1] of PARKS) for (let x = x0 + 5, i = 0; x < x1 - 4; x += 10.5) for (let z = z0 + 3; z < z1 - 2; z += 8.5, i++) {
  const q = D.rand(x, z, 3), px = x + (q - 0.5) * 4, pz = z + (D.rand(x, z, 4) - 0.5) * 3;
  if (!bare(px, pz, 3.4)) continue;
  if (q < 0.5) lawn("sclRows", px, pz, 0, 4.2, { w: 7.2, d: 5.1, c: q < 0.16 ? 1 : 0 });
  else if (q < 0.55 && ashore(px, pz)) { const rot = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => q * 40 + k * Math.PI / 8).find((a) => level(px, pz, a)); if (rot !== undefined) lawn("sclBoat", px, pz, rot, 2.5, { c: i % 20 }); }
}
// Every stock car and tree stays but the trees that run through one of these: a tall one by the tree's crown, a
// low one by its trunk.
D.edit((r, w) => {
  if (r.k !== "tree" || !r.at || w.street) return true;
  const [ox, oz, rot] = r.at!, [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number);
  return !boxes.some(([a, b, h, x0, z0, x1, z1, tall]) => { const c = Math.cos(h), s = Math.sin(h), u = (x - a) * c - (z - b) * s, v = (x - a) * s + (z - b) * c; return Math.hypot(Math.max(x0 - u, 0, u - x1), Math.max(z0 - v, 0, v - z1)) < (tall ? r.r as number : 0.25); });
});
// A shop whose arcade a double delivery door opens in has a wider pier there (sclShop): it is marked by an odd `ground`.
for (const b of D.blocks) if (b.b.inCity && !b.b.water) {
  const doors = kerbDoors(D.plan, b.b.kx, b.b.kz).filter((d) => d?.wide) as { x: number; z: number }[];
  for (const r of b.recipes) if (r.k === "lotBuilding" && r.use === "shop" && r.at) {
    const [x0, z0, x1] = r.rect as number[], [ox, oz, rot] = r.at, n = Math.max(1, Math.round((x1 - x0) / BAY)), [x, z] = frameApply({ ox, oz, rot }, x0 + (x1 - x0) * (n > 1 ? Math.round(n / 2) / n : 0.5), z0);
    if (doors.some((d) => Math.hypot(d.x - x, d.z - z) < 1.5)) r.ground = (r.ground as number || 0) + 1;
  }
}

// ---- the rim ---------------------------------------------------------------------------------------
// The field side of the roads round the town: garden walls with lit gates, lavender and broom
// behind them, a chapel now and then, and a bell tower or two. North Road keeps them to its west end, away from the view the
// truck has as it arrives by the north gate, the town's dearest. Nothing stands within 13 m of a road out.
const out = G.streets.filter((s) => !s.inCity), mills = SCL_MILLS.map(([x, z]) => [x, z]);
let rim = 0;
for (const st of D.streets) {
  if (!/^(North|South|East) Road$/.test(st.name) || (st.name === "North Road" && D.onStreet(st.id, st.len / 2)[0] > -180)) continue;
  const side = D.onLand(...(D.onStreet(st.id, st.len / 2, st.half + 8).slice(0, 2) as [number, number])) ? -1 : 1;
  for (let s = 9; s < st.len - 8; s += 15, rim++) {
    const put = (k: string, u: number, off: number, r: number, turn: number, fields: Record<string, unknown>) => {
      const [x, z, rot] = D.onStreet(st.id, s + u, side * (st.half + off));
      if (D.topAt(x, z) - D.plan.ground.at(x, z) > 0.5 || D.onLand(x, z) || mills.some((m) => Math.hypot(m[0] - x, m[1] - z) < 5 + r) || out.some((o) => { const [a, n] = G.toStreet(o.id, x, z); return a > -20 && a < o.len + 20 && Math.abs(n) < o.half + 4 + r; })) return;
      D.addToStreet(null, k, [x, z, rot + (side > 0 ? 0 : Math.PI) + turn], fields);
    };
    const q = rim % 8;
    if (q === 3) put("sclChapel", 0, 15, 9, 0, { size: 1.1, c: rim % 4 });
    else if (q === 6) put("sclRows", 1, 9, 4.5, 0, { w: 9.6, d: 5.1, c: 1 });
    else if (rim % 24 === 13) put("sclTower", 0, 14, 4.5, 0, { c: [1, 4, 6][Math.floor(rim / 24) % 3] });
    else { put("sclYard", 0, 1.2, 6, 0, { side: 0, rect: [-5.5, 2.2, 5.5, 8], c: rim * 7 % 420 }); if (q % 2) put("sclRows", 0, 7, 5, 0, { w: 9.6, d: 3.4, c: 0 }); }
  }
}

// ---- the sea wall ---------------------------------------------------------------------------------
// A lantern every 18 m on the wall, whose middle is 8.85 m to the sea side of the road's.
D.cap = Infinity;
for (const st of D.streets) if (/Corniche|Lighthouse/.test(st.name)) {
  const sea = D.onStreet(st.id, st.len / 2, 5)[0] < D.onStreet(st.id, st.len / 2, -5)[0] ? 8.85 : -8.85, n = Math.max(1, Math.round(st.len / 18));
  for (let i = 0; i < n; i++) D.addToStreet(st.id, "sclRail", D.onStreet(st.id, st.len * (i + 0.5) / n, sea), { c: i });
}
D.addToStreet(D.streetNear(-620, 5, "Lighthouse Rd").id, "sclBastion", [-646, 57, 0]);

// ---- the check -------------------------------------------------------------------------------------
// No test looks at where a landmark stands, so this stops the script if one is in a road, on a pavement or a close's
// turning circle, in the water, against a building or across a garden's fence or shed.
const lows = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "close").map((r) => frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, r.x as number, r.z as number)));
const big: [string, number, number, number][] = [...SCL_MILLS.map(([x, z]): [string, number, number, number] => ["mill", x, z, 3.5]), ["church", SCL_CHURCH[0], SCL_CHURCH[1], 8], ...marks.map((r): [string, number, number, number] => [r.k, r.at![0], r.at![1], r.k === "sclTower" ? 2.9 : 3.6 * (r.size as number)])];
const bad = big.flatMap(([k, x, z, r]) => {
  const why: string[] = [];
  for (const s of G.streets) for (let a = 0; a <= s.len; a += 2) { const q = G.streetPt(s.id, a, 0); if (Math.hypot(q.x - x, q.z - z) < s.half + r) { why.push(`in ${s.name || "a road out"}`); break; } }
  for (const b of D.blocks) if (Math.hypot(b.x - x, b.z - z) < 200) for (const q of b.recipes) {
    if (!q.rect || !q.at || !/^(lotBuilding|hillHouse|garden)$/.test(q.k)) continue;
    const [ox, oz, h] = q.at, c = Math.cos(h), s = Math.sin(h), u = (x - ox) * c - (z - oz) * s, v = (x - ox) * s + (z - oz) * c, [x0, z0, x1, z1] = q.rect as number[];
    if (u <= x0 - r || u >= x1 + r || v <= z0 - r || v >= z1 + r) continue;
    const inside = q.k === "garden" && u > x0 + r && u < x1 - r && v < z1 - r && !(q.shed !== undefined && u + r > x1 - 3.2 && v + r > z1 - 2.7);
    if (!inside) why.push(`against a ${q.k} at ${u.toFixed(1)},${v.toFixed(1)} of ${(q.rect as number[]).join(" ")}, turned ${h}`);
  }
  if (D.blockAt(x, z)?.b.water) why.push("in the water");
  if (lows.some(([a, b]) => Math.hypot(a - x, b - z) < 10.5 + r)) why.push("on a turning circle");
  return why.map((w) => `${k} at ${x},${z} stands ${w}`);
});
if (bad.length) throw new Error(bad.join("\n"));

D.write();
