// How a city's street fronts came to be built (historyOf): every block of houses, shops or offices gets
// buildings that follow from who platted its land, what its zoning allows, when it was first built up and
// what was pulled down and replaced since. Neighbours resemble each other because they share a tract, a
// zone and a period. They differ because each lot has its own builder, and a year in which it was last built on.
//
//   make streets ARGS=<city id>     (a city listed in tools/streettowns.ts; tools/streets.ts writes its contents file)
//
// In the order it works, for each block:
// 1. Its **tract**: the part of the city one landowner laid out, several blocks together. It sets how wide the lots
//    are, how far back the houses stand, which streets they face and roughly when they were first built.
// 2. The **zone** of each of its four fronts: what may stand there and how high. A hyShopping street's front is zoned for
//    shops, and the same block's side street for flats and workshops.
// 3. Its **lots**: the tract's width, give or take a surveyor's few inches, with bigger lots on the corners.
// 4. The **first buildings**: builders take the lots one, two or three at a time, seldom more, and a builder repeats a
//    design. A **matching row** is a whole front built at once by one builder.
// 5. The **rebuilding**: each boom since (Town.booms) replaces a few buildings, sometimes several lots at a time.
// 6. What **owners** have changed since: another floor, a new front, a paint colour of their own.
// All of it is drawn from the city's key, so a city's history is the same each time it is written.
import type { CityPlan } from "../src/cityplan.ts";
import type { CBlock } from "../src/citygraph.ts";
import type { Recipe } from "../src/contents.ts";
import { facilityAt, siteLayout, wideDoor } from "../src/facilities.ts";
import { hash2, mulberry32 } from "../src/rng.ts";
import type { Rand } from "../src/rng.ts";
import { BLOCK } from "../src/grid.ts";
import { frontPt } from "../src/shapes.ts";
import { frontRect } from "../src/citykit.ts";
import { lotFace } from "../src/cityfile.ts";
import { frameApply } from "../src/placed.ts";
import { ENTRY, entryFits, entryOf } from "../src/streetdoors.ts";
import { SHUTTER } from "../src/doors.ts";
import type { Building, Flank, Material } from "../src/streetbuild.ts";
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import { HY_ACCENTS, HY_HOUSES, HY_MUTED, HY_ONCE, HY_PAINTS, HY_ROOFS, HY_SHOP, HY_TILE_ROOFS, HY_TRIMS, hyHeight, TOWNS } from "./streettowns.ts";
import type { HyZone, Town } from "./streettowns.ts";

const hyCm = (v: number) => Math.round(v * 100) / 100, hyLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const hyClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Whether two paints are so close that the houses would look painted alike.
const hyNear = (a: number, b: number) => b >= 0 && Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255)) < 90;
const hyTake = <T,>(r: Rand, a: readonly T[]) => a[Math.floor(r() * a.length)];

// A tract: its lots' width, its houses' setback and the gap between them, which streets its long rows face
// (0 the east-west ones, 1 the north-south), and its own taste in paint (`paint`, a seed).
interface HyTract { id: number; year: number; lot: number; setback: number; gap: number; face: 0 | 1; paint: number; depth: number }
function hyTract(plan: CityPlan, T: Town, B: CBlock): HyTract {
  const ux = B.cx / BLOCK / T.tract, uz = B.cz / BLOCK / T.tract, gx = Math.floor(ux), gz = Math.floor(uz), key = plan.seed;
  let best = Infinity, at: [number, number] = [0, 0], px = 0, pz = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = gx + i + 0.2 + 0.6 * hash2(gx + i, gz + j, key, 801), cz = gz + j + 0.2 + 0.6 * hash2(gx + i, gz + j, key, 802);
    const d = Math.max(Math.abs(cx - ux), Math.abs(cz - uz));   // (a tract is a rectangle of blocks, more or less)
    if (d < best) { best = d; at = [gx + i, gz + j]; px = cx * T.tract * BLOCK; pz = cz * T.tract * BLOCK; }
  }
  const h = (salt: number) => hash2(at[0], at[1], key, salt), far = hyFar(plan, px, pz);
  const year = Math.round(T.founded + T.growth * far + 10 * (h(803) - 0.5));
  // (The earliest tracts have narrow lots built up to the pavement. Later ones are wider, with front gardens.)
  const late = hyClamp((year - 1890) / 45, 0, 1), setback = h(804) < 0.35 - 0.2 * late ? 0.4 : hyCm(hyLerp(1.2, 3.6, late * 0.6 + 0.4 * h(805)));
  return { id: at[0] * 4096 + at[1], year, lot: hyLerp(...T.lots, late * 0.55 + 0.45 * h(806)), setback, gap: h(807) < 0.18 + 0.3 * late ? hyCm(0.5 + 0.7 * h(808)) : 0, face: h(809) < 0.5 ? 0 : 1, paint: Math.floor(h(810) * 1e6), depth: hyLerp(10.5, 13, h(811)) };
}
// How far a point (metres) is from the nearest downtown core, in blocks.
function hyFar(plan: CityPlan, x: number, z: number) {
  let best = Infinity, d = 0;
  for (const B of plan.graph.blocks) { if (!B.inCity) continue; const q = Math.hypot(B.cx - x, B.cz - z); if (q < best) { best = q; d = plan.coreDistance(B.kx, B.kz); } }
  return d;
}

// How much of a shopping street each street is: the share of its blocks that are zoned for shops or offices.
const hyShopping = new WeakMap<CityPlan, Map<string, number>>();
function hyShopShare(plan: CityPlan, street: string) {
  let M = hyShopping.get(plan);
  if (!M) {
    const n = new Map<string, [number, number]>();
    for (const B of plan.graph.blocks) if (B.inCity && !B.water) for (const f of B.sides) {
      const d = plan.district(B.kx, B.kz), name = plan.graph.streets[f >> 1].name, c = n.get(name) ?? [0, 0];
      c[0] += d === "commercial" || d === "downtown" ? 1 : 0; c[1]++; n.set(name, c);
    }
    hyShopping.set(plan, M = new Map([...n].map(([k, [a, b]]) => [k, a / b])));
  }
  return M.get(street) ?? 0;
}

interface HyLot { a0: number; a1: number; year: number; run: number }   // `run`: whose project it is; the lots one builder built together share it
interface HyFront { side: number; zone: HyZone; lo: number; hi: number; ends: [Flank, Flank]; depth: number; mid?: number }   // (`mid`: where a truck stopped there has its back, 25 on a square block)

// What goes from a block that is not square with its old buildings. Its ground, its site and the city's own pieces stay.
export const HY_CLEARED = ["bldg", "doorSpot", "lotBuilding", "frLot", "garden", "housePath", "shed", "carPark", "planter", "tree", "conifer", "close", "closeHouse", "skLot", "skTower", "skWorks", "skCourt", "skYard"];
// Whether recipe r goes from block B with its old buildings. On a sloped block of a hill town, whose file lists its lots, what stands off
// the lots stays: the hill houses' paths, the trees and the car parks.
export function hyClears(plan: CityPlan, B: CBlock, r: Recipe) {
  if (TOWNS[plan.file!.id]?.clears?.includes(r.k)) return true;
  if (!HY_CLEARED.includes(r.k)) return false;
  const lots = plan.fileLots(B.id); if (!lots || r.k === "bldg" || r.k === "doorSpot" || r.k === "lotBuilding" || r.k === "frLot") return true;
  const [ox, oz, rot] = r.at ?? [Math.floor(B.cx / BLOCK) * BLOCK, Math.floor(B.cz / BLOCK) * BLOCK, 0], q = r.rect as number[] | undefined, p = (r.pts as number[][] | undefined)?.[0] ?? (q ? [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2] : [(r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0]), [x, z] = frameApply({ ox, oz, rot }, p[0], p[1]);
  return lots.some((l) => { const [a, n] = plan.graph.toFace(lotFace(l), x, z); return a > l.a0 - 0.1 && a < l.a1 + 0.1 && n > -0.1 && n < l.depth + 0.1; });
}
// What is left of a stretch once others are taken out of it.
const hyLess = ([a0, a1]: [number, number], cut: [number, number][]): [number, number][] => { let out: [number, number][] = [[a0, a1]]; for (const [c0, c1] of cut) out = out.flatMap(([a, z]): [number, number][] => (c1 <= a || c0 >= z ? [[a, z]] : [[a, c0], [c1, z]])); return out.filter(([a, z]) => z - a > 0.5); };
// Whether a block is one the history fills: a block of houses, shops or offices, but the town's plaza and those with a building of the city's own
// (`keep`). A square block with a site (a dock, a stand, a garage) is left as it is. One of another shape is built up round its site.
export function streetBlock(plan: CityPlan, B: CBlock, has: { k: string }[], keep: string[] = []) {
  const d = plan.district(B.kx, B.kz);
  if (B.water || B.park || B.id === plan.plaza || has.some((r) => r.k === "plaza" || keep.includes(r.k)) || !(d === "residential" || d === "commercial" || d === "downtown" || d === "industrial" && TOWNS[plan.file!.id]?.zone || TOWNS[plan.file!.id]?.takes?.(plan, B))) return false;
  const site = siteLayout(plan, B.kx, B.kz).kind;
  return site === "kerb" || (!B.square && !!B.anchor && site !== "interchange");
}
// Each building's outline seen from above, on a block that is not square: its corners in the world.
type HyQuad = [number, number][];
const hyApart = (p: HyQuad, q: HyQuad, gap: number) => [p, q].some((P) => P.some(([ax, az], i) => {
  const [bx, bz] = P[(i + 1) % P.length], l = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / l, nz = -(bx - ax) / l, on = (R: HyQuad) => R.map(([x, z]) => x * nx + z * nz), A = on(p), C = on(q);
  return Math.max(...A) + gap <= Math.min(...C) || Math.max(...C) + gap <= Math.min(...A);
}));
const hyIn = (p: HyQuad, x: number, z: number) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };
const hyEdge = (p: HyQuad, x: number, z: number) => Math.min(...p.map(([ax, az], i) => { const [bx, bz] = p[(i + 1) % p.length], dx = bx - ax, dz = bz - az, t = hyClamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(ax + dx * t - x, az + dz * t - z); }));
// Whether an outline lies inside a block's edge, give or take 10 cm (the edge of a block on a curve is not quite its buildings' line).
export const hyWithin = (edge: HyQuad, q: HyQuad) => q.every((p, i) => [0, 0.25, 0.5, 0.75].every((k) => { const n = q[(i + 1) % q.length], x = hyLerp(p[0], n[0], k), z = hyLerp(p[1], n[1], k); return hyIn(edge, x, z) || hyEdge(edge, x, z) < 0.1; }));
// A building whose back crosses its block's edge, cut narrower at one end, or else at both, until it stays inside, its door moved along if it
// must. Null where no width its type is built in fits. `inside` says whether a building's outline is inside.
export function hyNarrow(b: Building, inside: (c: Building) => boolean): Building | null {
  const least = BUILDING_TYPES[b.type].width[0], E = entryOf(b), [k0, k1] = E ? [b.door - E.keep[0] + 0.3, E.keep[1] - b.door + 0.3] : [1.4, 1.4];
  for (let cut = 0.25; b.a1 - b.a0 - cut >= least; cut += 0.25) for (const k of [0, 1, 0.5, 0.25, 0.75]) {
    const c: Building = { ...b, a0: hyCm(b.a0 + cut * k), a1: hyCm(b.a1 - cut * (1 - k)), flank: [k > 0 ? "gap" : b.flank[0], k < 1 ? "gap" : b.flank[1]] };
    c.door = hyCm(hyClamp(b.door, c.a0 + k0, c.a1 - k1));
    if (inside(c) && entryFits(c)) return c;
  }
  return null;
}

// The buildings of a block, and what else stands on it, as recipes (without their block's frame, but where they carry one of their own: a
// building on a block that is not square stands in the frame of its street, as on side 0 of a square one).
export function historyOf(plan: CityPlan, B: CBlock): Recipe[] {
  const T = TOWNS[plan.file!.id], tract = hyTract(plan, T, B), district = plan.district(B.kx, B.kz), fac = facilityAt(plan, B.kx, B.kz);
  const rnd = mulberry32(Math.floor(hash2(B.kx, B.kz, plan.seed, 820) * 2 ** 31)), core = plan.downtownHeight(B.kx, B.kz), far = plan.coreDistance(B.kx, B.kz);
  const burnt = T.fire && Math.hypot(B.cx - T.fire.at[0], B.cz - T.fire.at[1]) < T.fire.r * BLOCK ? T.fire.year : 0;
  const share = B.sides.map((f) => hyShopShare(plan, plan.graph.streets[f >> 1].name));
  // The two fronts that run the block's full length: on the busier streets where there are shops, else as the tract was platted.
  const G = plan.graph, free = !B.square, dirs = free ? B.sides.map((f) => (Math.round(G.facePt(f, 0, 0).h / (Math.PI / 2)) & 1) as 0 | 1) : ([0, 0, 1, 1] as const);   // (which way each side runs: 0 east-west, 1 north-south)
  const count = (k: 0 | 1) => dirs.filter((q) => q === k).length, shop = (k: 0 | 1) => share.reduce((t, v, i) => t + (dirs[i] === k ? v : 0), 0) / Math.max(1, count(k));
  // (A long block's main fronts are its long sides.)
  const pair: 0 | 1 = free && count(0) !== count(1) ? (count(0) > count(1) ? 0 : 1) : district === "residential" ? tract.face : shop(0) >= shop(1) ? 0 : 1;
  const main = dirs.flatMap((k, i) => (k === pair ? [i] : [])), cross = dirs.flatMap((k, i) => (k !== pair ? [i] : []));
  const zoneOf = (side: number): HyZone => {
    const own = T.zone?.(district, fac); if (own) return own;
    if (district === "downtown") return T.through !== undefined && cross.includes(side) && core < 0.7 ? "backstreet" : "downtown";
    if (district === "commercial") return main.includes(side) || far < 2 ? "shops" : "backstreet";
    return fac === "apartment" || fac === "frApartments" || far < (T.flats ?? 2.6) || (T.flats && share[side] > 0.5) ? "flats" : "houses";
  };
  // Whether the mills stood round it when it was built.
  const near = plan.graph.blocks.filter((q) => q.inCity && q !== B && Math.hypot(q.cx - B.cx, q.cz - B.cz) < 1.6 * BLOCK), industry = near.filter((q) => plan.district(q.kx, q.kz) === "industrial").length, works = industry >= near.length / 2;
  // Who builds here besides the town at large: a quarter's own people, or the trades beside the works.
  const quarter = T.quarter?.at(B.cx, B.cz) ? T.quarter : undefined, local = quarter ?? (T.beside && industry >= near.length * T.beside.near ? T.beside : undefined);
  const out: Recipe[] = [], built: Building[] = []; let lastWall = -1, lost = 0; const stood = new Set<string>();   // (`stood`: the types it has)
  const rectOf = (b: Pick<Building, "side" | "a0" | "a1" | "n0" | "d">) => frontRect(b.side, b.a0, b.a1, 0, b.n0 + b.d);
  // A side's lots back on to the other's: a block of towers or shops may use its whole depth, and then
  // has no lots on its cross streets.
  const quads: HyQuad[] = [], site = free ? siteLayout(plan, B.kx, B.kz) : null;
  if (site && site.kind !== "kerb" && B.anchor) { const { face, delta } = B.anchor; quads.push(([[8.5, -0.5], [51.5, -0.5], [51.5, 42.5], [8.5, 42.5]] as const).map(([a, n]) => onFace(face, a + delta, n))); }
  if (free) { freeFronts(); return finish(); }
  const through = district === "downtown" ? rnd() < (T.through ?? 0.75) : district === "commercial" ? rnd() < 0.3 : false;
  const fronts: HyFront[] = main.map((side) => ({ side, zone: zoneOf(side), lo: 9.4, hi: 50.6, ends: ["street", "street"], depth: through ? 20 : zoneOf(side) === "houses" || zoneOf(side) === "flats" ? tract.depth : 14.6 }));
  for (const f of fronts) built.push(...buildFront(f));
  if (!through) for (const side of cross) {
    // (Between the corner buildings, which face the main streets.)
    let lo = 9.4, hi = 50.6; const depth = district === "residential" ? Math.min(11.5, tract.depth) : 13, strip = 17;
    for (const b of built) {
      const r = rectOf(b), [x0, z0] = frontPt(side, 9, 0), ax = side < 2, along = (x: number, z: number) => 9 + Math.abs(ax ? x - x0 : z - z0);
      const [ix, iz] = frontPt(side, 9, strip), n0 = ax ? Math.min(z0, iz) : Math.min(x0, ix), n1 = ax ? Math.max(z0, iz) : Math.max(x0, ix);
      if (ax ? r.z1 <= n0 || r.z0 >= n1 : r.x1 <= n0 || r.x0 >= n1) continue;
      const p = [along(r.x0, r.z0), along(r.x1, r.z1)].sort((a, b2) => a - b2);
      if (p[0] + p[1] < 60) lo = Math.max(lo, p[1] + 1); else hi = Math.min(hi, p[0] - 1);
    }
    built.push(...(hi - lo > 5 ? buildFront({ side, zone: zoneOf(side), lo, hi, ends: ["gap", "gap"], depth }) : []));
  }
  return finish();

  // ---- a block that is not square -----------------------------------------------------------------
  function onFace(f: number, a: number, n: number): [number, number] { const p = G.facePt(f, a, n); return [p.x, p.z]; }
  // (A point in a face's frame, past the street's ends too.)
  function toFace(f: number, x: number, z: number): [number, number] { const o = G.facePt(f, 0, 0), c = Math.cos(o.h), s = Math.sin(o.h), dx = x - o.x, dz = z - o.z; return [dx * c - dz * s, dx * s + dz * c]; }
  function quadOf(side: number, a0: number, a1: number, n0: number, n1: number): HyQuad { const f = B.sides[side]; return [onFace(f, a0, n0), onFace(f, a1, n0), onFace(f, a1, n1), onFace(f, a0, n1)]; }
  // Its main fronts first and the others between them, as on a square block, but each front ends where its own corners leave room: a
  // corner's building keeps 0.4 m back from the other street all along its side.
  function freeFronts() {
    const N = B.faces.length, lots = plan.fileLots(B.id);
    // (The file's lots in unbroken runs, and where the paths of the hill houses cross them.)
    const given: { f: number; a0: number; a1: number; deep: number }[] | undefined = lots && [], ways = new Map<number, [number, number][]>();
    for (const l of [...lots ?? []].filter((q) => T.front || !q.back).sort((p, q) => lotFace(p) - lotFace(q) || p.a0 - q.a0)) { const f = lotFace(l), g = given!.at(-1); if (g && g.f === f && l.a0 - g.a1 < 0.05) { g.a1 = l.a1; g.deep = Math.min(g.deep, l.depth); } else given!.push({ f, a0: l.a0, a1: l.a1, deep: l.depth }); }
    if (given) for (const r of plan.contents?.blocks.get(B.id) ?? []) if (r.k === "housePath" && !hyClears(plan, B, r)) {
      const [ox, oz] = r.at!, pts = r.pts as number[][];
      for (const g of given) { const on: number[] = []; for (let i = 1; i < pts.length; i++) for (let u = 0; u <= 1; u += 0.04) { const [a, n] = G.toFace(g.f, ox + hyLerp(pts[i - 1][0], pts[i][0], u), oz + hyLerp(pts[i - 1][1], pts[i][1], u)); if (a > g.a0 - 1.1 && a < g.a1 + 1.1 && n > 0 && n < g.deep) on.push(a); } if (on.length) (ways.get(g.f) ?? ways.set(g.f, []).get(g.f)!).push([Math.min(...on) - 1.1, Math.max(...on) + 1.1]); }
    }
    const levelNext = (f: number, k: 0 | 1) => plan.ground.levelFace(B.faces[(B.faces.indexOf(f) + (k ? 1 : N - 1)) % N]);
    // (The fronts on a circus before all the others, where the town asks for them.)
    const circus = T.circus ? B.sides.flatMap((_, side) => (onRing(side) ? [side] : [])) : [];
    for (const list of [circus, ...[main, cross].map((l) => l.filter((side) => !circus.includes(side)))]) for (const side of list) {
      const f = B.sides[side], L = G.faceLen(f), home = district === "residential", want = list === main ? (home ? tract.depth : 14.6) : home ? Math.min(11.5, tract.depth) : 13;
      let depth = want; const from = built.length;
      // (No deeper than half of the block there, which the front behind shares.)
      if (list === main) { let n = 2; while (n < 60 && hyIn(B.poly, ...onFace(f, L / 2, n))) n += 0.5; depth = Math.min(want, n / 2 - 0.6); }
      const end = (k: 0 | 1): [number, Flank] => {   // (its end at a = 0 or L: how far along it reaches, and what it meets)
        const g = B.faces[(B.faces.indexOf(f) + (k ? 1 : N - 1)) % N], turn = Math.abs(Math.atan2(Math.sin(G.facePt(g, 0, 0).h - G.facePt(f, 0, 0).h), Math.cos(G.facePt(g, 0, 0).h - G.facePt(f, 0, 0).h)));
        if (turn < 0.4) return [k ? L - 0.12 : 0.12, "party"];   // (the street runs on past a side street opposite)
        const at = [0.4, depth + 1.5].map((n) => { const p = toFace(g, ...onFace(f, 0, n))[1], q = toFace(g, ...onFace(f, 1, n))[1]; return ((T.seam?.(streetOf(B.sides.indexOf(g)), B.cx, B.cz) || 0.4) - p) / (q - p); });
        return [k ? Math.min(...at) : Math.max(...at), "street"];
      };
      let [[lo, e0], [hi, e1]] = [end(0), end(1)];
      for (const q of quads) {
        const p = q.map(([x, z]) => toFace(f, x, z)), a0 = Math.min(...p.map((v) => v[0])), a1 = Math.max(...p.map((v) => v[0]));
        if (Math.min(...p.map((v) => v[1])) >= depth + 1.5 || a1 <= lo || a0 >= hi) continue;
        if (a0 + a1 < lo + hi) { lo = a1 + (e0 === "party" ? 0.02 : 1); if (e0 === "street") e0 = "gap"; } else { hi = a0 - (e1 === "party" ? 0.02 : 1); if (e1 === "street") e1 = "gap"; }
      }
      // (On a block whose file lists its lots, a front is each unbroken run of them along the side, whose land is level with its pavement, less the ways between
      // its buildings that the paths of the houses behind take. No building is deeper than its lot.)
      const bare = (T.clear ?? []).flatMap(([x, z, r]): [number, number][] => { const [a, n] = toFace(f, x, z); return n > -r && n < depth + 4 + r ? [[a - r, a + r]] : []; });
      const runs: [number, number, Flank, Flank][] = (given ? given.filter((g) => g.f === f).flatMap((g) => hyLess([g.a0, g.a1], ways.get(f) ?? []).map(([a, z]): [number, number, Flank, Flank] => [a, z, a - g.a0 < 0.02 && a < lo + 1 && levelNext(f, 0) ? "street" : "gap", g.a1 - z < 0.02 && z > hi - 1 && levelNext(f, 1) ? "street" : "gap"])) : [[lo, hi, e0, e1] as [number, number, Flank, Flank]])
        .flatMap(([a0, a1, p, q]) => hyLess([a0, a1], bare).map(([a, z]): [number, number, Flank, Flank] => [a, z, a > a0 ? "gap" : p, z < a1 ? "gap" : q]));
      for (const [lo, hi, e0, e1] of runs) if (hi - lo >= (T.sliver ?? 5)) {
        const row = buildFront({ side, zone: zoneOf(side), lo, hi, ends: [e0, e1], depth, mid: middle(side) });
        for (const b of row) {
          // (No building is so deep that it meets another front's.)
          const deep = given ? given.find((g) => g.f === f)!.deep - b.n0 - 0.1 : Infinity, least = BUILDING_TYPES[b.type].depth[0], d = [0, 0.5, 1, 1.5, 2, 3, 4, 5].map((k) => hyCm(Math.min(b.d, deep) - k)).find((v) => v >= Math.min(least, b.d) - 0.01 && quads.every((q) => hyApart(q, quadOf(side, b.a0, b.a1, b.n0, b.n0 + v), -0.03)));
          if (d === undefined) { lost++; continue; }
          // (At a sharp corner its back may still cross the block's edge: it is then made shallower, down to 0.7 of its type's least depth, or else narrower.)
          const inside = (c: Building) => hyWithin(B.poly, quadOf(side, c.a0, c.a1, c.n0, c.n0 + c.d)), low = Math.min(hyCm(least * 0.7), d);
          b.d = [0, 0.5, 1, 1.5, 2, 3, 4, 5].map((k) => hyCm(d - k)).find((v) => v >= low - 0.01 && inside({ ...b, d: v })) ?? low;
          const cut = inside(b) ? null : hyNarrow(b, inside);
          const i = row.indexOf(b), left = !cut && !inside(b), next = (end: 0 | 1) => { const q = row[end ? i + 1 : i - 1]; if (q) q.flank[end ? 0 : 1] = "gap"; };
          if (left || cut && cut.a0 !== b.a0) next(0);
          if (left || cut && cut.a1 !== b.a1) next(1);
          if (left) { lost++; continue; }
          if (cut) Object.assign(b, cut);
          built.push(b);
        }
      }
      for (const b of built.slice(from)) quads.push(quadOf(b.side, b.a0, b.a1, b.n0, b.n0 + b.d));
    }
  }
  function streetOf(side: number) { return G.streets[B.sides[side] >> 1]?.name ?? ""; }
  // Whether a front looks north, as those on the south side of a street do.
  function north(side: number) { return free && onFace(B.sides[side], 1, -1)[1] - onFace(B.sides[side], 1, 0)[1] < -0.8; }
  function onRing(side: number) { return free && !!G.streets[B.sides[side] >> 1].ring; }
  function middle(side: number) { if (!free) return 25; const f = B.sides[side]; return (G.faceA0(f) + G.faceA1(f)) / 2 - 5; }
  // Trees in what the buildings leave open in the middle.
  function freeYard() {
    const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), [ox, oz] = [B.cx, B.cz].map((v) => Math.floor(v / BLOCK) * BLOCK), put: number[][] = [];
    for (let i = 0; i < 90 && put.length < B.area / (T.shade ?? 420); i++) {
      const x = hyLerp(Math.min(...xs), Math.max(...xs), rnd()), z = hyLerp(Math.min(...zs), Math.max(...zs), rnd());
      if (!hyIn(B.poly, x, z) || hyEdge(B.poly, x, z) < 4 || quads.some((q) => hyIn(q, x, z) || hyEdge(q, x, z) < 2.3) || put.some((q) => Math.hypot(q[0] - x, q[1] - z) < 4.5)) continue;
      put.push([x, z]); out.push({ k: "tree", x: hyCm(x - ox), z: hyCm(z - oz), h: hyCm(hyLerp(5, 8, rnd())), r: hyCm(hyLerp(1.4, 2.1, rnd())), kind: 0, g: Math.floor(rnd() * plan.style.trees.greens.length) });
    }
  }

  function finish(): Recipe[] {
    // Where each front's door for a delivery is: the one nearest the back of a truck at the kerb. It is one the crews can
    // go in at, and a business that takes pallets (facilities.ts wideDoor) has wide service doors there.
    const deliveries = B.sides.map((_, side) => built.filter((q) => q.side === side && q.type !== "yard" && q.type !== "parkinglot").sort((p, q) => Math.abs(p.door - middle(side)) - Math.abs(q.door - middle(side)))[0]);
    if (T.entries) for (const b of deliveries) if (b) {
      if (fac && wideDoor(fac)) { delete b.entry; if (BUILDING_TYPES[b.type].entries?.some((q) => q.e[1] === SHUTTER)) { b.entry = [ENTRY.flush, SHUTTER]; if (!entryFits(b)) delete b.entry; } }
      else if (b.entry?.[0] === ENTRY.side) entrance(b, true);
    }
    deliveries.forEach((b, side) => { if (b) b.door = hyCm(b.door + (T.ways?.[`${B.kx},${B.kz},${side}`] ?? 0)); });
    T.finish?.(B, built);
    for (const b of built) out.push(free ? { k: "bldg", at: frameOf(b.side), ...b, side: 0 } : { k: "bldg", ...b });
    for (let side = 0; side < deliveries.length; side++) {
      const b = deliveries[side];
      if (b) b.door = hyCm(b.door + (T.doors?.[`${B.kx},${B.kz},${side}`] ?? 0));
      // (A hill town's back rows are lined with houses, but no truck stops for them.)
      if (b && T.front && plan.fileLots(B.id) && !plan.fileLots(B.id)!.some((l) => !l.back && lotFace(l) === B.sides[side])) continue;
      if (b) out.push(b.entry ? spotOf(b) : { k: "doorSpot", side, a: b.door, n: b.n0 });
    }
    if (free) { if (!plan.fileLots(B.id) && !T.bare?.(plan, B)) freeYard(); if (lost) console.log(`block ${B.cx.toFixed(0)}, ${B.cz.toFixed(0)}: no room for ${lost} buildings`); return out; }
    const paved = district !== "residential";
    out.unshift({ k: "asphalt" }, { k: "paving", rect: [18, 18, 60, 60], c: paved ? "pavers" : "grass" });
    yardOf();
    return out;
  }
  // The frame in which a square block's side 0 lies on a side of this one.
  function frameOf(side: number): [number, number, number] { const f = B.sides[side], [x, z] = onFace(f, -9, -18); return [hyCm(x), hyCm(z), Math.round(G.facePt(f, 0, 0).h * 1e6) / 1e6]; }

  // A front's lots from its first platting to today, and a building on each.
  function buildFront(F: HyFront): Building[] {
    if (T.front) { const made = T.front(plan, B, F); for (const b of made) if (b.floors) { b.door ||= doorOf(b); entrance(b); } else { b.door = hyCm((b.a0 + b.a1) / 2); b.entry = [ENTRY.flush, 3]; } return made; }
    const { zone } = F, houses = zone === "houses" || zone === "flats", len = F.hi - F.lo;
    const whole = zone === "houses" && F.ends[0] === "street", mill = whole && works && T.mills && rnd() < T.mills.share / 0.6 ? T.mills.type : "", row = !!mill || (whole && rnd() < T.rows / 0.6);
    // Its lots: as many of the tract's width as fit, the corners' a little wider, each a surveyor's few inches out.
    const width = mill ? Math.min(tract.lot, BUILDING_TYPES[mill].width[1] - 0.3) : houses ? tract.lot : hyLerp(...(quarter?.plots ?? T.plots?.[zone] ?? (zone === "downtown" ? [10, 15] : [6.6, 9]) as [number, number]), hash2(tract.id, zone === "downtown" ? 1 : 2, plan.seed, zone === "downtown" ? 830 : 831));
    const n = Math.max(1, Math.min(Math.round(len / width), Math.floor(len / (mill ? BUILDING_TYPES[mill].width[0] : T.least)))), w = Array.from({ length: n }, (_, i) => (row ? 1 : 1 + 0.16 * (rnd() - 0.5)) * (!row && F.ends[i === 0 ? 0 : 1] === "street" && (i === 0 || i === n - 1) ? 1.18 : 1)), sum = w.reduce((a, b) => a + b, 0);
    let lots: HyLot[] = [], a = F.lo, run = 0;
    for (const k of w) { const a1 = a + k / sum * len; lots.push({ a0: a, a1, year: 0, run: 0 }); a = a1; }
    // The first buildings, a builder at a time. Shops and offices were always built one by one.
    const start = quarter?.first ?? Math.max(tract.year, burnt, houses ? 0 : quarter?.from ?? 0) + (houses ? 0 : 4);
    for (let i = 0; i < lots.length;) {
      const r = rnd() * (T.lone ?? 1), many = row ? lots.length : houses ? (r < 0.8 ? 1 : r < 0.94 ? 2 : r < 0.985 ? 3 : 4) : r < 0.93 ? 1 : 2;
      const year = Math.round(start + (row ? 6 : (houses ? 14 : 30) * rnd() * rnd() + (rnd() < 0.1 ? 10 + 25 * rnd() : 0)));   // (a few lots stand empty for years)
      run++;
      // (Once the streetcars came, a builder of flats or shops might take two lots for one bigger building.)
      if (zone !== "houses" && year > 1904 && i + 1 < lots.length && rnd() < (zone === "flats" ? 0.4 : 0.2)) lots.splice(i, 2, { ...lots[i], a1: lots[i + 1].a1 });
      for (let k = 0; k < many && i < lots.length; k++, i++) { lots[i].year = year; lots[i].run = run; }
    }
    // Each boom since, a project at a time.
    for (const boom of T.booms) for (let i = 0; i < lots.length; i++) {
      const p = (boom.zones[zone] ?? 0) * (row ? 0.25 : 1) * (quarter?.spare ?? 1);
      if (rnd() >= p || lots[i].year > boom.from - 12) continue;
      const year = Math.round(hyLerp(boom.from, boom.to, rnd()));
      // (Where lots were cut for houses, an office always needs a second.)
      for (let got = 0; i + 1 < lots.length && lots[i + 1].year < boom.from - 12 && ((zone === "downtown" && T.plots && !got) || rnd() < (boom.join[zone] ?? 0)) && lots[i + 1].a1 - lots[i].a0 < (zone === "downtown" ? T.widest ?? 42 : Math.min(28, T.widest ?? 28)); got++) lots.splice(i, 2, { ...lots[i], a1: lots[i + 1].a1 });
      lots[i] = { ...lots[i], year, run: ++run };
    }
    // A trade whose building needs more than one lot (Town.whole) takes those nearest the middle of the block's first long enough front.
    const grand = T.whole?.[fac] ?? "", need = grand ? BUILDING_TYPES[grand].width[0] + 2.6 : 0; let one = -1;
    if (grand && zone !== "downtown" && !stood.has(grand) && len > need + 1) {
      one = lots.reduce((b, L, i) => (Math.abs(L.a0 + L.a1 - 2 * (F.mid ?? 25)) < Math.abs(lots[b].a0 + lots[b].a1 - 2 * (F.mid ?? 25)) ? i : b), 0);
      while (lots[one].a1 - lots[one].a0 < need && lots.length > 1) { const k = one + 1 < lots.length ? one : one - 1; lots.splice(k, 2, { ...lots[k], a1: lots[k + 1].a1 }); one = k; }
      lots[one] = { ...lots[one], year: BUILDING_TYPES[grand].years[0] + Math.floor(rnd() * 20), run: ++run };
    }
    // What was built.
    const made: Building[] = [], designs = new Map<number, { b: Building; gap: number }>();
    lots.forEach((L, i) => {
      const first = i === 0, last = i === lots.length - 1, corner = (first && F.ends[0] === "street") || (last && F.ends[1] === "street"), [vacant, odds] = T.empty[zone];
      const like = designs.get(L.run);
      const b = kept(F, L) ? emptyLot(F, L, "open") : rnd() < odds && !corner && !row ? emptyLot(F, L, vacant) : like ? repeat(F, L, like.b, like.gap, row, corner) : building(corner && houses && T.corners && !row ? { ...F, zone: T.corners } : F, L, corner, mill && L.run === 1 ? mill : i === one ? grand : T.only?.(streetOf(F.side), ...(free ? onFace(B.sides[F.side], (L.a0 + L.a1) / 2, 0) : [B.cx, B.cz] as [number, number]), zone, L.year) ?? "", lots[i + 1]?.run === L.run);
      if (!like) designs.set(L.run, { b, gap: Math.max(0, hyCm(b.a0 - L.a0)) });
      b.flank = [first ? F.ends[0] : "party", last ? F.ends[1] : "party"];
      if (b.floors) { b.door = doorOf(b); if (T.entries) entrance(b); }
      made.push(b);
    });
    // (A detached house has its side path on both sides, and an empty lot leaves its neighbours' side walls clear.)
    for (let i = 0; i < made.length; i++) {
      const open = (j: number) => !made[j] || made[j].type === "yard" || made[j].type === "open" || made[j].type === "parkinglot" || made[j].type === "cottage" || made[j].a0 - made[i].a1 > 0.02 || made[i].a0 - made[j].a1 > 0.02 && j < i;
      if (i > 0 && open(i - 1)) made[i].flank[0] = "gap";
      if (i < made.length - 1 && open(i + 1)) made[i].flank[1] = "gap";
    }
    return made.filter((b) => b.type !== "open");
  }
  // Whether a landmark of the city's own stands on a lot of a square block, which is then left open.
  function kept(F: HyFront, L: HyLot) {
    if (free || !T.clear) return false;
    const r = frontRect(F.side, L.a0, L.a1, 0, F.depth + 1), ox = Math.floor(B.cx / BLOCK) * BLOCK, oz = Math.floor(B.cz / BLOCK) * BLOCK;
    return T.clear.some(([x, z, q]) => x - ox > r.x0 - q && x - ox < r.x1 + q && z - oz > r.z0 - q && z - oz < r.z1 + q);
  }

  function emptyLot(F: HyFront, L: HyLot, type: string): Building {
    const K = BUILDING_TYPES[type] ? type : "yard";   // (An "open" lot has nothing on it, for the city's own pieces to stand on.)
    return { side: F.side, a0: hyCm(L.a0), a1: hyCm(L.a1), n0: 0.4, d: hyCm(F.depth - 1), type: type === "open" ? type : K, year: 1990, floors: 0, model: Math.floor(rnd() * 1000), mat: BUILDING_TYPES[K].mats[0], wall: 0x8a7a66, trim: 0xb9b09c, accent: hyTake(rnd, HY_ACCENTS), roof: HY_ROOFS[0], door: hyCm((L.a0 + L.a1) / 2), flank: ["party", "party"], shop: 0, done: [] };
  }

  // A new building on a lot: a type its zone admits that was being built that year on a lot of that size.
  function building(F: HyFront, L: HyLot, corner: boolean, only = "", run = false): Building {
    const zone = F.zone, w = L.a1 - L.a0, home = zone === "houses" || zone === "flats", mix = local && !only && rnd() < (home ? local.part.houses : local.part.shops) ? (home && local.homes) || local.mix : T.mix[zone], limit = (quarter?.high ?? T.high ?? hyHeight)(zone, L.year, core, north(F.side));
    const setbackMax = F.depth + (zone === "houses" || zone === "flats" ? tract.setback : 0.4);
    let list: [string, number][] = [];
    for (let slack = 0; !list.length && slack < 60; slack += 6) for (const [type, weight] of Object.entries(only ? { [only]: 1 } : mix)) {
      const K = BUILDING_TYPES[type];
      if (!K || (corner && K.corner === "never") || (!corner && K.corner === "only")) continue;
      if (L.year < K.years[0] - slack || L.year > K.years[1] + slack || w < K.width[0] - 0.3 - slack / 20 || w > K.width[1] + 0.6 + slack / 6 || K.depth[0] > setbackMax - 0.4 + slack / 10 + (type === "cinema" || type === "market" || type === "gardencourt" ? 4 : (type === "church" || type === "hall") && F.ends[0] === "street" ? 8 : 0) || K.floors[0] > limit + slack / 20) continue;
      // (A picture house or a bank stands once in a while on a street, not twice on a block, and no builder repeats one along it.)
      if (HY_ONCE.includes(type) && (stood.has(T.often?.includes(type) ? type + F.side : type) || run)) continue;
      if (type === "church" && hash2(B.kx, B.kz, plan.seed, 842) > 0.35) continue;   // (a parish has several blocks)
      const fit = (T.trades?.[fac!] ?? hyFacType(fac)) === type && Math.abs((L.a0 + L.a1) / 2 - (F.mid ?? 25)) < 9 ? 12 : 1;
      const k = weight * fit * (T.weigh?.(type, B, F.side, stood, onRing(F.side)) ?? 1); if (k > 0) list.push([type, k]);
    }
    if (!list.length) list = [[only || (Object.keys(mix).find((t) => BUILDING_TYPES[t]) ?? Object.keys(BUILDING_TYPES)[0]), 1]];
    let r = rnd() * list.reduce((s, l) => s + l[1], 0), type = list[0][0];
    for (const [t, k] of list) { r -= k; type = t; if (r <= 0) break; }
    const K = BUILDING_TYPES[type], year = hyClamp(L.year, K.years[0], K.years[1]);
    const top = Math.max(K.floors[0], Math.min(K.floors[1], limit)), floors = HY_HOUSES[type] && rnd() < 0.72 ? hyClamp(HY_HOUSES[type].floors, K.floors[0], top) : Math.round(hyLerp(K.floors[0], top, zone === "downtown" ? 0.35 + 0.65 * rnd() : zone === "flats" || corner ? 0.3 + 0.7 * rnd() : rnd()));
    const H = HY_HOUSES[type], slim = hyClamp(Math.min(floors, Math.round(w * (T.slim ?? 1.05))), K.floors[0], 99), tractSet = zone === "houses" || zone === "flats" ? tract.setback : 0.4, seam = T.seam?.(streetOf(F.side), B.cx, B.cz) ?? 0;
    const n0 = hyCm(seam ? seam : H ? hyClamp(tractSet, ...H.set) : type === "cinema" ? 0.55 : type === "market" && !corner && rnd() < 0.4 ? 1.5 : T.forecourt ? hyClamp(tract.setback, ...T.forecourt) : corner ? 0.4 : Math.min(tractSet, 1));
    const d = hyCm(hyClamp(F.depth * (corner ? 1 : 0.86 + 0.14 * rnd()) - ((T.forecourt && !H) || seam ? n0 - 0.4 : 0), K.depth[0], Math.max(K.depth[0], Math.min(K.depth[1], F.depth + tract.setback * 0.3))));
    // (A detached house, and a gap for its side path.)
    const gap = T.margin ? T.margin(zone, year, type, w) : !corner && (type === "cottage" ? 0.6 : year < 1950 && (zone === "houses") ? tract.gap / 2 : 0), wide = w - 2 * (gap || 0) >= K.width[0] ? gap || 0 : 0;
    const a0 = hyCm(L.a0 + wide), a1 = hyCm(L.a1 - wide), model = Math.floor(rnd() * 1000), mat = matOf(K.mats, year, zone), shop = K.shop === "always" || (K.shop === "may" && rnd() < HY_SHOP[zone]) ? 1 + Math.floor(rnd() * 1000) : 0;
    stood.add(type); stood.add(type + F.side);
    const b: Building = { side: F.side, a0, a1, n0, d, type, year, floors: slim, model, mat, ...coloursOf(mat, year, zone, type), door: 0, flank: ["party", "party"], shop, done: seam ? ["seam"] : changesTo(K.done ?? [], year, zone) };
    return b;
  }
  // The next building of a builder's run: the same design, on its own lot, in its owner's colours, and with its owner's changes.
  function repeat(F: HyFront, L: HyLot, like: Building, gap: number, row: boolean, corner: boolean): Building {
    if (!like.floors) return building(F, L, corner);
    const own = rnd() < (row ? 0.18 : 0.92), K = BUILDING_TYPES[like.type];
    const b: Building = { ...like, a0: hyCm(L.a0 + gap), a1: hyCm(L.a1 - gap), ...(own ? coloursOf(like.mat, like.year, F.zone, like.type) : {}), flank: ["party", "party"], shop: like.shop ? 1 + Math.floor(rnd() * 1000) : 0, done: rnd() < 0.7 ? [] : changesTo(K.done ?? [], like.year, F.zone) };
    if (corner && F.ends[0] === "street") b.d = Math.max(b.d, like.d);
    return b;
  }

  // Where a building's front door is: at the third its design puts it, so a matching row's all match.
  function doorOf(b: Building) {
    const w = b.a1 - b.a0, k = hash2(b.model, 3, 7, 840), at = b.type === "church" || b.type === "hall" || b.type === "playhouse" || b.type === "theatretower" ? 0.5 : b.type === "icehouse" ? (k < 0.5 ? 0.28 : 0.72) : b.type === "tavern" && b.flank.includes("street") ? (b.flank[0] === "street" ? 0.7 : 0.3) : b.shop ? [0.5, 0.28, 0.72][Math.floor(k * 3)] : !HY_HOUSES[b.type] && (b.floors > 3 || w > 11) ? [0.5, 0.5, 0.36, 0.64][Math.floor(k * 4)] : T.wide && w > 8.6 ? [0.22, 0.36, 0.5, 0.64, 0.78][Math.floor(k * 5)] : k < 0.5 ? 1.2 / w : 1 - 1.2 / w;
    return hyCm(hyClamp(b.a0 + w * at, b.a0 + (HY_HOUSES[b.type] ? 1.2 : 1.4), b.a1 - (HY_HOUSES[b.type] ? 1.2 : 1.4)));
  }
  // A building's entrance: one its type had in its year, which its front has room for, set back a little further for its
  // steps where the lot allows. It follows from the building's design, so a builder's row has one entrance throughout.
  function entrance(b: Building, crews = false) {
    const K = BUILDING_TYPES[b.type], w = b.a1 - b.a0, h = (k: number) => hash2(b.model, k, 11, 851), was = b.door, n0 = b.n0;
    delete b.entry;
    if (K.mid && w > 7.4 && !b.flank.includes("street") && h(1) < 0.45) b.door = hyCm(b.a0 + w / 2);
    const most = HY_HOUSES[b.type] ? Math.max(n0, HY_HOUSES[b.type].set[1] + 0.6) : n0;
    const list = (K.entries ?? []).map((q) => {
      const c: Building = { ...b, entry: q.e }, E = entryOf(c)!, [k0, k1] = E.keep;
      c.door = hyCm(hyClamp(c.door, b.a0 + c.door - k0 + 0.3, b.a1 - (k1 - c.door) - 0.3)); c.n0 = hyCm(hyClamp(E.out + 0.06, n0, most));
      const ok = !(crews && q.e[0] === ENTRY.side) && (!q.y || (b.year >= q.y[0] && b.year <= q.y[1])) && entryFits(c);
      return { c, w: ok ? q.w : 0 };
    });
    let r = h(2) * list.reduce((s, q) => s + q.w, 0);
    const got = list.find((q) => q.w > 0 && (r -= q.w) <= 0);
    if (!got) { b.door = was; return; }
    b.door = got.c.door; b.entry = got.c.entry; b.d = hyCm(b.d - (got.c.n0 - n0)); b.n0 = got.c.n0;
  }
  function matOf(admits: Material[], year: number, zone: HyZone): Material {
    const mats = admits.includes("shingle") ? [...admits.filter((m) => m !== "shingle"), ...admits.filter((m) => m !== "shingle"), ...admits] : admits;   // (painted board is commoner than shingles)
    if (zone === "houses" || zone === "flats") if (mats.includes("brick") && mats.includes("stone") && rnd() < (T.masonry ?? 0.8)) return "brick";   // (and brick than stone, on a house)
    // (After a fire the code asked for masonry in the shops and offices.)
    const ok = burnt && year >= burnt && zone !== "houses" && zone !== "flats" && mats.some((m) => m !== "wood" && m !== "shingle") ? mats.filter((m) => m !== "wood" && m !== "shingle") : mats;
    return rnd() < 0.55 ? ok[Math.floor(hash2(tract.id, ok.length, plan.seed, 841) * ok.length)] : hyTake(rnd, ok);   // (the tract's yard supplied most of them)
  }
  function coloursOf(mat: Material, year: number, zone: HyZone, type: string) {
    const K = T.kilns, kiln = K && year < K.until && !quarter?.paints?.[mat] && rnd() < K.loyal ? K.of[Math.floor(hash2(tract.id, 3, plan.seed, 843) * K.of.length)][mat] : undefined;
    const P = kiln ?? [quarter?.paints?.[mat], T.paints?.[mat], HY_PAINTS[mat]].flatMap((l) => l ?? []).find(([until]) => year < until)![1], fav = (list: number[], salt: number) => {
      // (Half the time one of the tract's own few.)
      if (rnd() < 0.5) return list[Math.floor(hash2(tract.paint, Math.floor(rnd() * 3), 5, salt + Math.floor(year / 25)) * list.length)];
      return hyTake(rnd, list);
    };
    let wall = fav(P.walls, 850);
    for (let k = 0; k < 8 && hyNear(wall, lastWall); k++) wall = hyTake(rnd, P.walls);   // (nobody paints a house like next door's, but in a matching row)
    lastWall = wall;
    const tiled = mat === "stucco" && year < 1945;
    return { wall, trim: fav(HY_TRIMS[type] ?? P.trims, 860), accent: hyTake(rnd, quarter?.accents ?? T.accents ?? (zone === "shops" || zone === "backstreet" || rnd() < 0.15 ? HY_ACCENTS : HY_MUTED)), roof: tiled ? hyTake(rnd, HY_TILE_ROOFS) : hyTake(rnd, T.roofs?.find(([until]) => year < until)![1] ?? HY_ROOFS) };
  }
  // What its owners have done to it since: the older it is, the likelier.
  function changesTo(can: string[], year: number, zone: HyZone) {
    const age = 2024 - year, odds: Record<string, number> = { storey: 0.0009, reface: zone === "shops" ? 0.0017 : 0.0009, garage: 0.0016, awning: 0.0024, bricked: 0.0008, solar: 0.0009, deck: 0.0007 }, done: string[] = [];
    for (const c of can) if (!(c === "bricked" && done.includes("reface")) && done.length < 2 && age > 20 && rnd() < (odds[c] ?? 0) * Math.min(age, 110)) done.push(c);
    return done;
  }

  // The middle of the block, where it is left open: back gardens with their trees and a shed, or a car park behind the shops.
  function yardOf() {
    const free = { x0: 18, z0: 18, x1: 60, z1: 60 };
    for (const b of built) {
      const r = frontRect(b.side, b.a0, b.a1, 0, b.n0 + b.d);
      if (b.side === 0) free.z0 = Math.max(free.z0, r.z1); else if (b.side === 1) free.z1 = Math.min(free.z1, r.z0); else if (b.side === 2) free.x0 = Math.max(free.x0, r.x1); else free.x1 = Math.min(free.x1, r.x0);
    }
    const x0 = free.x0 + 1, z0 = free.z0 + 1, x1 = free.x1 - 1, z1 = free.z1 - 1;
    if (x1 - x0 < 3 || z1 - z0 < 3) return;
    if (district === "residential" || T.gardens) {
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) out.push({ k: "tree", x: hyCm(hyLerp(x0 + 1, x1 - 1, rnd())), z: hyCm(hyLerp(z0 + 1, z1 - 1, rnd())), h: hyCm(hyLerp(5, 8, rnd())), r: hyCm(hyLerp(1.4, 2.1, rnd())), kind: 0, g: Math.floor(rnd() * plan.style.trees.greens.length) });
      if (T.pools && x1 - x0 > 7 && z1 - z0 > 6 && rnd() < T.pools) out.push({ k: "pool", rect: [hyCm((x0 + x1) / 2 - 3), hyCm((z0 + z1) / 2 - 2), hyCm((x0 + x1) / 2 + 3), hyCm((z0 + z1) / 2 + 2)] });
      else if (rnd() < 0.4) out.push({ k: "shed", wall: hyTake(rnd, HY_PAINTS.shingle[0][1].walls), x: hyCm((x0 + x1) / 2), z: hyCm((z0 + z1) / 2) });
    } else if (x1 - x0 > 9 && z1 - z0 > 9) {
      const cars: (number[] | 0)[] = Array.from({ length: 4 }, () => rnd() < 0.6 ? [rnd() < 0.5 ? -2 : 2, Math.round(rnd() * 1e6) / 1e6] : 0);
      out.push({ k: "parkingLot", rect: [hyCm(x0), hyCm(z0), hyCm(x1), hyCm(z1)], cars });
    }
  }
}
// The type a facility's trade would have taken, by the lot its deliveries come to.
function hyFacType(f: string): string {
  return ({ theater: "cinema", concertHall: "cinema", autoShop: "garageshop", dealership: "garageshop", grocery: "market", bigBox: "market", electronicsStore: "decoshop", hotel: "officeblock", gym: "loft", hardware: "brickshop", bar: "brickshop", cornerStore: "falsefront", arcade: "taxpayer", laundromat: "taxpayer" } as Record<string, string>)[f] ?? "";
}

// The front door of a building with an entrance (streetdoors.ts entryOf), as its block's recipe.
export function spotOf(b: Building): Recipe {
  const E = entryOf(b)!, w = E.way;
  return { k: "doorSpot", side: b.side, a: b.door, n: hyCm(E.n), h: E.h, half: E.half, look: E.look, panel: b.accent, frame: b.trim, ...(w ? { way: [w.run, w.rise, w.land, w.tread, w.steps, w.half].map(hyCm) } : {}) };
}
