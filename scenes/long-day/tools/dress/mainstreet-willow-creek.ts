// Willow Creek's dressing script (make dress CITY=mainstreet-willow-creek): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
// (The kit comes first: it loads the cities' dressings in the order the scene does.)
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import { BLOCK } from "../../src/grid.ts";
import { polyDist } from "../../src/citygraph.ts";
import { frameApply } from "../../src/placed.ts";
import { GARAGE_DOOR } from "../../src/facilities.ts";
import { GARAGE_H } from "../../src/route.ts";
import { frontPt } from "../../src/shapes.ts";
import { WIL_ISLE, WIL_REACHES, wilAt, wilLen, wilWater, wilYaw } from "../../src/city-mainstreet/willow-creek-dress.ts";
import type { WilReach } from "../../src/city-mainstreet/willow-creek-dress.ts";
import { WLL_KINDS } from "../../src_world/designs/willow/hill.ts";
import { WIL_MILL } from "../../src_world/designs/dress/mainstreet-willow-creek.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { hillDesigns, thinWoods } from "./hillhouses.ts";

// (The commit that holds the town's new street plan, undressed.)
const D = await dresser("mainstreet-willow-creek", { stock: "a58cf2f" }), G = D.G, ground = D.plan.ground;
// The buildings of the streets' history go up first. make streets ARGS=mainstreet-willow-creek comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
hillDesigns(D, WLL_KINDS, [0xf3f1e8, 0xc3d4b8, 0xb4c8d8, 0xf0c8b8, 0xe8d49c, 0x9c4a3c, 0xc8b4d0, 0x8fb0a4, 0xa88a68], [0x7b6f60, 0x8a6a4a, 0x6e6254, 0x5f6f60, 0x55605c, 0x8a5a44, 0x6a7a6a]);
thinWoods(D, 0.5);
D.rebuilt();
const cm = (v: number) => Math.round(v * 100) / 100;

// ---- the bridges ----------------------------------------------------------------------------------
// A bridge carries each cross street over the creek where one reach ends. Three are covered.
const COVERED: Record<number, number> = { 1: 0xb03a2a, 4: 0x2f7a78, 8: 0xb03a2a }, STONY = [0, 5, 7];
const bridges = WIL_REACHES.map((R, i) => { const st = D.streetNear(R.b[0], R.b[1]), [s] = G.toStreet(st.id, R.b[0], R.b[1]), w = wilWater(R, wilLen(R))[1]; return { st, s, w, cover: COVERED[i], stone: STONY.includes(i) }; });
const onCover = (id: number, s: number, r = 0) => bridges.some((b) => b.cover !== undefined && b.st.id === id && Math.abs(s - b.s) < 13.5 + r);

// ---- the street trees -------------------------------------------------------------------------------
// How far past a trunk, away from the road, a crown may reach: short of whatever stands as high as it.
function room(id: number, s: number, n: number): number {
  const sg = Math.sign(n);
  for (let o = 1; o <= 4; o += 0.4) for (const u of [-2.6, 0, 2.6]) { const [x, z] = D.onStreet(id, s + u, n + sg * (o + 0.3)); if (D.topAt(x, z) > ground.at(x, z) + 3) return o - 0.4; }
  return 4;
}
const trees: [number, number, number][] = [], lit = new Set(D.busiest(140).map(([st]) => st.id));
D.edit((r, { street }) => {
  if (!street || !street.inCity || (r.k !== "tree" && r.k !== "lamp" && r.k !== "pit")) return;
  const at = r.at ?? [(r.t as number[])[0] * BLOCK, (r.t as number[])[1] * BLOCK, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number), [s, n] = G.toStreet(street.id, x, z);
  if (onCover(street.id, s)) return false;
  if (r.k !== "tree" || Math.abs(n) < 6.2 || s < 1 || s > street.len - 1) return;
  trees.push([street.id, s, n]);
  return false;
});
for (const [id, s, n] of trees) {
  const [x, z] = D.onStreet(id, s, n), k = D.rand(x, z, 1);
  D.addToStreet(id, "wilTree", D.onStreet(id, s), { n: cm(n), out: cm(Math.max(0.9, Math.min(3.6, room(id, s, n)))), r: cm(2.7 + k * 0.7), h: cm(7.3 + k * 0.7), g: Math.floor(D.rand(x, z, 2) * 3), ...(lit.has(id) ? { lit: 1 } : {}) });
}

for (const b of bridges) {
  const at = D.onStreet(b.st.id, b.s), half = cm(b.st.half + 0.35);
  if (b.cover !== undefined) D.addToStreet(b.st.id, "wilCover", at, { len: 24, half, c: b.cover });
  else D.addToStreet(b.st.id, "wilRail", at, { a0: -13, a1: 13, half: b.st.half, ...(b.stone ? { stone: 1 } : {}) });
}

// ---- the creek and its banks ------------------------------------------------------------------------
// A frame on a reach, d m down it and u m to its left, turned by `turn` from its heading.
const onReach = (R: WilReach, d: number, u: number, turn = 0): Place => [...wilAt(R, d, u), wilYaw(R) + turn];
const up = (R: WilReach, d: number, u: number) => { const [x, z] = wilAt(R, d, u); return wilWater(R, d)[0] - ground.at(x, z); };
const land = (k: string, at: Place, f: Record<string, unknown> = {}) => D.addToStreet(null, k, at, f);
// Whether a round thing of radius r stands wholly inside its creek block, clear of the pavements.
const inBlock = (x: number, z: number, r: number) => { const b = G.blockAt(x, z); return !!b && !!b.field && polyDist(b.poly, x, z) > r; };
// The great willows and great ducks stand on open ground at the places that the truck looks at most. They
// were picked one after another from every open spot in the town, each the one in view for the most of
// D.use()'s driving seconds that had none yet, with no roof in the way. (The mill's own bank has none.)
// Each one's 8 m circle is clear of the streets, the water and everything that stands.
const GREATS: [x: number, z: number, duck?: 1][] = [[-213.7, -419, 1], [-90.2, 307], [-53.6, 221, 1], [47.4, 65], [-5, -180, 1], [6.1, -79], [-93.2, -283], [-112.4, -443], [-37.9, -579, 1], [-60, -220, 1], [25, 30, 1], [-5.7, 645], [-80, -370, 1]];
for (const [x, z] of GREATS) {
  const b = G.blockAt(x, z), wet = WIL_REACHES.some((R) => { const w = wilYaw(R), dx = x - R.a[0], dz = z - R.a[1], d = Math.sin(w) * dx + Math.cos(w) * dz; return d > -5 && d < wilLen(R) + 5 && Math.abs(Math.cos(w) * dx - Math.sin(w) * dz) < wilWater(R, d)[1] + 4.8; });
  const built = [0, 1, 2, 3, 4, 5, 6, 7].some((k) => { const p = x + Math.cos(k * Math.PI / 4) * 6, q = z + Math.sin(k * Math.PI / 4) * 6; return D.topAt(p, q) > ground.at(p, q) + 2; });
  if (!b || polyDist(b.poly, x, z) < 7.9 || wet || built) throw new Error(`the great landmark at ${x}, ${z} is not on open ground`);
}
const taken: [number, number, number][] = [[...WIL_MILL, 11], [...WIL_ISLE, 8.4], ...GREATS.map(([x, z]): [number, number, number] => [x, z, 8])];
const open = (x: number, z: number, r: number) => inBlock(x, z, r) && !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);
const WALKS: Record<number, number> = { 1: 52, 2: 70, 4: 57, 5: 52, 6: 52, 8: 60 }, STEPS: Record<number, number[]> = { 3: [35.6, 55.6, 75.6], 7: [51] };
WIL_REACHES.forEach((R, i) => {
  const L = wilLen(R);
  // Reeds, stones, lilies and flowers along both edges.
  // (They stop where they would reach a pavement, since a street may cross the creek at a slant.)
  const clear = (d: number) => [-1, 1].every((k) => inBlock(...wilAt(R, d, k * (wilWater(R, d)[1] + 2)), 1));
  let d0 = i ? 8 : 16, d1 = L - 8;
  while (!clear(d0) && d0 < L / 2) d0 += 0.5;
  while (!clear(d1) && d1 > L / 2) d1 -= 0.5;
  console.log(`reach ${i}: reeds from ${d0} to ${L.toFixed(1)} - ${(L - d1).toFixed(1)} m`);
  const ends = [d0, ...(STEPS[i] ?? []), d1];
  for (let e = 0; e + 1 < ends.length; e++) {
    const a = ends[e] + (e ? 1 : 0), b = ends[e + 1] - (e + 2 < ends.length ? 1 : 0), n = Math.max(1, Math.round((b - a) / 20));
    for (let j = 0; j < n; j++) { const d0 = a + (b - a) * j / n, d1 = a + (b - a) * (j + 1) / n, d = (d0 + d1) / 2; land("wilEdge", onReach(R, d, 0), { len: cm(d1 - d0), w0: cm(wilWater(R, d0 + 0.1)[1]), w1: cm(wilWater(R, d1 - 0.1)[1]), y: cm(up(R, d, 0)) }); }
  }
  // A footbridge, and the duck derby's arch on two of the reaches.
  if (WALKS[i]) {
    const d = WALKS[i], e = wilWater(R, d)[1] + 3.4, at = onReach(R, d, 0), y0 = ground.at(at[0], at[1]), y = (u: number) => { const [x, z] = wilAt(R, d, u); return cm(ground.at(x, z) - y0 + 0.1); };
    land("wilFoot", at, { a: cm(-e), b: cm(e), ya: y(-e), yb: y(e) });
    for (const u of [-e, -e + 3, e - 3, e]) taken.push([...wilAt(R, d, u), 2.2]);
  }
  if (i === 2 || i === 5) { const d = i === 2 ? 26 : 78, e = wilWater(R, d)[1] + 1.2; land("wilGate", onReach(R, d, 0), { half: cm(e), y: cm(up(R, d, 0)) }); for (const u of [-e, e]) taken.push([...wilAt(R, d, u), 1.5]); }
  // Jetties and picnics. (A jetty stands back, since the ducks swim 2 m off the bank.)
  for (const [k, q] of [[-1, 0.27], [1, 0.75]]) {
    if (i === 3 || i === 7) continue;
    const d = L * q + D.rand(i, k) * 6, u = k * (wilWater(R, d)[1] + 2.7), w = wilYaw(R), p = wilAt(R, d, u);
    if (!open(...p, 1.5)) continue;
    land("wilJetty", [...p, Math.atan2(-k * Math.cos(w), k * Math.sin(w))], { y: cm(up(R, d, u)), c: i + (k > 0 ? 3 : 0) }); taken.push([...p, 1.8]);
  }
  for (const k of [-1, 1]) {
    for (const [kind, q, out, r] of [["wilPicnic", 0.4, 9, 2.2], ["wilPicnic", 0.62, 6.5, 2.2], ["wilPicnic", 0.2, 8, 2.2]] as const) {
      for (let t = 0; t < 12; t++) {
        const d = L * q + t * 2 * (t % 2 ? 1 : -1) * 0.8, [x, z] = wilAt(R, d, k * (wilWater(R, d)[1] + out));
        if (d < 14 || d > L - 14 || !open(x, z, r) || ground.slope(x, z) > 0.3) continue;
        land(kind, onReach(R, d, k * (wilWater(R, d)[1] + out), D.rand(x, z) * 6), { c: i * 2 + (k > 0 ? 1 : 0) }); taken.push([x, z, r]); break;
      }
    }
    // Lanterns by the water.
    for (let d = 15 + (k > 0 ? 8 : 0); d < L - 12; d += 16) { const u = k * (wilWater(R, d)[1] + 2), [x, z] = wilAt(R, d, u); if (open(x, z, 0.5)) { land("wilPost", onReach(R, d, u, k > 0 ? Math.PI : 0), { c: Math.floor(d / 16) + (k > 0 ? 1 : 0) }); taken.push([x, z, 0.2]); } }
    // Willows, staggered.
    for (let d = 17 + (k > 0 ? 6 : 0), j = 0; d < L - 13; d += 4, j++) {
      const r = 3.5 + D.rand(i, d, k) * 0.9, [, h] = wilWater(R, d);
      for (const o of [r + 0.6, r + 3]) { const u = k * (h + o), [x, z] = wilAt(R, d, u); if (!open(x, z, r * 0.94)) continue; land("wilWillow", onReach(R, d, u, j), { r: cm(r), h: cm(r * 1.75 + 1.1), g: Math.floor(D.rand(x, z, 4) * 3), ...(i > 3 && i < 8 || j % 3 === 0 ? { lit: 1 } : {}) }); taken.push([x, z, r * 1.15]); break; }
    }
    // Drifts of flowers on what grass is left.
    for (let d = 14, j = 0; d < L - 12; d += 7, j++) { const u = k * (wilWater(R, d)[1] + 8 + D.rand(d, i, k) * 4), [x, z] = wilAt(R, d, u); if (open(x, z, 1.6)) { land("wilBed", onReach(R, d, u, 1.57), { r: cm(1.5 + D.rand(x, z, 5)), c: j + i }); taken.push([x, z, 1]); } }
  }
});
land("wilMill", [...WIL_MILL, wilYaw(WIL_REACHES[7])]);
GREATS.forEach(([x, z, duck], i) => land("wilGreat", [x, z, i * 2.4], duck ? { size: 8.5, i: 0, duck } : { size: 1, i: i % 4 }));

// ---- Willow Lake -----------------------------------------------------------------------------------
const lake = D.blockAt(-40, 440)!.b.poly;
lake.forEach(([x0, z0], i) => {
  const [x1, z1] = lake[(i + 1) % lake.length], l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 22), dx = (x1 - x0) / l, dz = (z1 - z0) / l;
  if (l < 12) return;
  // (The block lies to one side of its edge: `q` is the way in.)
  const q = G.blockAt((x0 + x1) / 2 - dz * 3, (z0 + z1) / 2 + dx * 3)?.water ? 1 : -1, nx = -dz * q, nz = dx * q;
  for (let j = 0; j < n; j++) {
    const a = (j + 0.5) * l / n, x = x0 + dx * a + nx * 1.4, z = z0 + dz * a + nz * 1.4, y = cm(-1.5 - ground.at(x, z));
    // (+x points at the shore.)
    land("wilEdge", [x, z, Math.atan2(nz, -nx)], { len: cm(l / n), w0: 0, w1: 0, y, side: 1 });
    if (j % 2) land("wilJetty", [x - nx * 0.3, z - nz * 0.3, Math.atan2(nx, nz)], { y, c: i + j });
  }
});

// ---- across the streets and on the pavements --------------------------------------------------------
D.busiest(110).forEach(([st]) => {
  const b = bridges.find((q) => q.st.id === st.id);
  if (b?.cover !== undefined) return;
  const at = D.gantry(st.id, st.len * (b ? 0.2 : 0.35 + 0.3 * D.rand(st.id)), { r: 0.15, reach: 14 });
  if (at) D.addToStreet(st.id, "wilString", at.at, { half: cm(at.half) });
});
// The kiosks in the parks, with the place of each one's door.
const kiosks = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "stand" && (r.L as { stand?: string }).stand !== "container").map((r) => {
  const at = r.at as Place, L = r.L as { stand: string; a: number; side: number };
  return { b, name: L.stand, door: frameApply({ ox: at[0], oz: at[1], rot: at[2] }, ...frontPt(L.side, L.a, 0)) };
}));
// Boats, stalls and beds stand far apart, so that a corner has one at most and many have none.
const APART = 60, props: [number, number][] = kiosks.map((k) => [k.door[0], k.door[1]]);
const calm = (x: number, z: number) => !props.some(([a, b]) => Math.hypot(a - x, b - z) < APART) && props.push([x, z]) > 0;
const near = new Set(D.busiest(420).map(([st]) => st.id));
let c = 0;
for (const b of D.blocks) if (b.b.inCity && !b.b.water) for (const f of D.faces(b.id)) {
  if (!near.has(f >> 1)) continue;
  for (const [x, z, rot, a] of D.kerbSpots(f, { r: 1.2, max: 1 })) { const st = G.streets[f >> 1]; if (!onCover(st.id, f % 2 ? st.len - a : a, 2) && calm(x, z)) D.addToBlock(b.id, "wilBoat", [x, z, rot], { c: c++ % 6 }); }
  if (b.b.field) continue;
  for (const s of D.strips(f, { depth: 2.8, min: 4, from: 0.6 }).slice(0, 2)) { if (!calm(s.at[0], s.at[1])) continue; D.addToBlock(b.id, b.district === "residential" ? "wilBed" : "wilTent", s.at, b.district === "residential" ? { r: 1.4, c: c++ % 5 } : { c: c++ % 4 }); taken.push([s.at[0], s.at[1], 1.8]); }
}
// The derby's arch stands round the stair tower on a garage's roof, where a truck stops, with its sign over the
// tower and its string of lights over the door.
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "garage") {
  const at = r.at as Place, [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, ...frontPt(r.side as number, ...GARAGE_DOOR));
  if (r.side !== 0) throw new Error("a garage's tower is placed for side 0");
  D.addToBlock(b.id, "wilGate", [x, z, at[2] + Math.PI], { half: 3.5, y: cm(GARAGE_H + 0.85) });
}
// A park's kiosk is a kerb stop on a lawn. A stall, a drift of flowers and a lantern stand by the pavement near
// it, with lit willows behind them.
for (const { b, name, door } of kiosks) {
  const off = (f: number) => { const [a0, a1] = D.span(f); let best = [Infinity, 0]; for (let a = a0; a <= a1; a += 0.5) { const [x, z] = D.onFace(f, a), d = Math.hypot(x - door[0], z - door[1]); if (d < best[0]) best = [d, a]; } return best; };
  const f = D.faces(b.id).sort((p, q) => off(p)[0] - off(q)[0])[0], mid = off(f)[1], spots: number[] = [];   // (the metres along the face that are free of what stands there already)
  for (const s of D.strips(f, { depth: 2.8, min: 3.4, from: 0.6 })) for (let a = s.a0 + 1.7; a <= s.a1 - 1.6; a += 4) { const [x, z] = D.onFace(f, a, -2); if (Math.abs(a - mid) < 24 && !taken.some(([p, q, k]) => Math.hypot(p - x, q - z) < k + 1.8)) spots.push(a); }
  spots.sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid)).slice(0, 3).forEach((a, i) => {
    if (i < 2) D.addToBlock(b.id, i ? "wilBed" : "wilTent", D.onFace(f, a, -2), i ? { r: 1.4, c: c++ % 5 } : { c: c++ % 4 });
    else { const [x, z, rot] = D.onFace(f, a, -1.6); land("wilPost", [x, z, rot], { c: i }); }
  });
  let trees = 0;
  for (let a = mid - 22; a <= mid + 22; a += 3) {
    const [x, z] = D.onFace(f, a, -8.4);
    if (Math.abs(a - mid) < 7 || polyDist(b.b.poly, x, z) < 4.4 || taken.some(([p, q, k]) => Math.hypot(p - x, q - z) < k + 3.6)) continue;
    if ([0, 1, 2, 3, 4, 5, 6, 7, 8].some((k) => { const p = x + (k && Math.cos(k * 0.785) * 3.2), q = z + (k && Math.sin(k * 0.785) * 3.2); return D.topAt(p, q) > ground.at(p, q) + 0.6; })) continue;
    land("wilWillow", [x, z, a], { r: 3.6, h: 7.4, g: trees % 3, lit: 1 }); taken.push([x, z, 4.2]); trees++;
  }
  console.log(`${name} at ${door.map(cm)}: ${trees} willows`);
}
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "dock") D.addToBlock(b.id, "wilDock", r.at as Place, { L: r.L });
D.write();
