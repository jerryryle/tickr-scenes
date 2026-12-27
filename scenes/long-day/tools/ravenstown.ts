// How Ravensgate's streets were built up (docs/histories/ravensgate.md), for tools/streets.ts. The town follows its own page and not the American
// booms and trades of tools/streethistory.ts, so it answers for each front itself (Town.front) and takes from there what every city shares: where a
// front may stand on its block, its doors and its deliveries.
//
// A front is built in this order.
// 1. Its **quarter** (rvtQuarter) comes from the page's zoning: the Shambles, the Esplanade, downtown, the wharves, a shopping street or homes.
// 2. Its **projects** come one after another along it. A project is one builder's work: a year, a type, a lot width and a number of houses alike. Its
//    year is the year its land was first built on, or that of the last boom that rebuilt it (RVT_BOOMS).
// 3. The lots are drawn wider or narrower together until the projects fill the front.
// The buildings that stand once in the town (RVT_SPOTS) are placed first, and the rest of their front is built round them.
import type { CityPlan } from "../src/cityplan.ts";
import type { CBlock } from "../src/citygraph.ts";
import { hash2, mulberry32 } from "../src/rng.ts";
import { shade } from "../src/colour.ts";
import type { Building, Flank } from "../src/streetbuild.ts";
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import { rvnInk } from "../src_world/designs/raven/raven.ts";
import type { Town } from "./streettowns.ts";

const rvtCm = (v: number) => Math.round(v * 100) / 100, rvtClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Quarter = "shambles" | "esplanade" | "downtown" | "wharf" | "shops" | "flats" | "houses" | "villas" | "backs";
// The Shambles, whose land the spec's lanes cut up (tools/ravensdraft.ts RG_SHAMBLES), and its market place.
const RVT_SHAMBLES = { x0: -594.32, x1: -475, z0: -291, z1: 10 }, RVT_CROSS = { x: -564, z: -201 };
// Downtown is the Clear Ground's eight blocks, and the river's north bank ends at its quay.
const RVT_DOWNTOWN = { x0: -229.64, x1: 240, z0: 10, z1: 250 }, RVT_BANK = -530, RVT_SOUTH = -470;
// What stands once, by the place in the town whose nearest front it takes: `w` metres wide, or, with no type, land left open behind another's back.
const RVT_SPOTS: { type: string; at: [number, number]; w: number; year: number; d?: number }[] = [
  { type: "trainshed", at: [183, -629], w: 60, year: 1852, d: 68 }, { type: "", at: [183, -702], w: 64, year: 0 },
  { type: "coalexchange", at: [63, 19], w: 28, year: 1846, d: 18 },
  { type: "glassarcade", at: [-55, 137], w: 20, year: 1866 }, { type: "glassarcade", at: [180, 119], w: 18, year: 1878 },
  { type: "malthouse", at: [60, -611], w: 34, year: 1836 }, { type: "malthouse", at: [330, -539], w: 30, year: 1861 },
  { type: "boardschool", at: [-650, 119], w: 30, year: 1874 }, { type: "boardschool", at: [-410, 377], w: 32, year: 1882 }, { type: "boardschool", at: [664, 259], w: 30, year: 1891 }, { type: "boardschool", at: [-410, -461], w: 26, year: 1873 },
];
// The booms, with the share of each quarter's older lots that they rebuilt.
const RVT_BOOMS: { from: number; to: number; share: Partial<Record<Quarter, number>> }[] = [
  { from: 1819, to: 1846, share: { houses: 0.2, flats: 0.2, shops: 0.26, wharf: 0.3, shambles: 0.026 } },
  { from: 1852, to: 1873, share: { houses: 0.34, flats: 0.24, shops: 0.32, wharf: 0.34, downtown: 0.36, shambles: 0.032 } },
  { from: 1877, to: 1899, share: { houses: 0.16, flats: 0.34, shops: 0.28, wharf: 0.18, downtown: 0.32, shambles: 0.028 } },
];
// What each quarter's builders put up, with its weight. A type's own years narrow the choice (streetbuild.ts BuildingType). `run`: how many alike one builder builds.
interface Pick { w: number; lot: [number, number]; run?: [number, number]; shop?: true; set?: number; corner?: true; from?: number }
const rvtRow: [number, number] = [3, 8];
const RVT_MIX: Record<Quarter, Record<string, Pick>> = {
  shambles: { shamblesshop: { w: 6, lot: [4.6, 5.4] }, jettyhouse: { w: 5, lot: [4.6, 5.4] }, bowshop: { w: 5, lot: [5, 5.8] }, wyndhouse: { w: 4, lot: [4.8, 5.4] }, ginpalace: { w: 2, lot: [6, 7.4], shop: true } },
  esplanade: { esplanadefront: { w: 1, lot: [6.4, 6.8], run: [3, 8], shop: true } },
  downtown: { palazzobank: { w: 3, lot: [15, 22] }, stuccoterrace: { w: 1, lot: [6, 6.6], run: [3, 4], set: 1.5 }, gothicchambers: { w: 9, lot: [15, 24] }, ironstore: { w: 9, lot: [20, 30], shop: true }, terracottaclock: { w: 5, lot: [18, 28], shop: true }, mansionflats: { w: 3, lot: [16, 22], shop: true }, ginpalace: { w: 3, lot: [9, 12], shop: true, corner: true } },
  wharf: { hoistwarehouse: { w: 10, lot: [14, 24], run: [1, 3] }, ginpalace: { w: 0.8, lot: [7, 10], shop: true, corner: true } },
  shops: { bowshop: { w: 8, lot: [5, 7], run: [1, 3], shop: true }, wyndhouse: { w: 1.5, lot: [4.8, 5.4], run: [1, 3] }, yardterrace: { w: 9, lot: [5.4, 7], run: [2, 6], shop: true }, mansionflats: { w: 4, lot: [12, 18], shop: true }, ginpalace: { w: 1.2, lot: [7, 11], shop: true, corner: true }, stuccoterrace: { w: 1, lot: [5.6, 6.4], run: rvtRow, set: 1.5 } },
  flats: { wyndhouse: { w: 5, lot: [4.8, 5.4], run: rvtRow }, stuccoterrace: { w: 6, lot: [5.6, 6.5], run: rvtRow, set: 1.6 }, yardterrace: { w: 5, lot: [5.5, 6.5], run: rvtRow, set: 1.6 }, modeldwelling: { w: 26, lot: [18, 28] }, mansionflats: { w: 12, lot: [14, 22], set: 0.8 } },
  houses: { wyndhouse: { w: 6, lot: [4.8, 5.4], run: rvtRow }, stuccoterrace: { w: 6, lot: [5.6, 6.5], run: rvtRow, set: 1.6 }, yardterrace: { w: 9, lot: [5.5, 6.5], run: rvtRow, set: 1.6 } },
  villas: { villa: { w: 1, lot: [12, 15.5], run: [1, 2], set: 3.6 } },
  backs: { backtoback: { w: 1, lot: [4.2, 4.6], run: [4, 4] } },
};
// How many storeys the law allowed in a year (the page's table).
const rvtStoreys = (q: Quarter, year: number) => { const k = year < 1850 ? 0 : year < 1888 ? 1 : 2; return q === "flats" ? [4, 5, 5][k] : q === "shops" ? [3, 4, 4][k] : q === "wharf" ? [5, 6, 6][k] : q === "downtown" ? [4, 5, 5][k] : 3; };

const rvtGates = new WeakMap<CityPlan, Set<string>>();
// The quarter of a front, from its block's place, its street and the way in from the gates.
function rvtQuarter(plan: CityPlan, B: CBlock, street: string, x: number, z: number): Quarter {
  const G = plan.graph, S = RVT_SHAMBLES, D = RVT_DOWNTOWN, home = plan.district(B.kx, B.kz) !== "commercial";
  let gates = rvtGates.get(plan); if (!gates) rvtGates.set(plan, gates = new Set(G.gates.flatMap((g) => (g ? [G.streets[g.street].name] : []))));
  if (B.cx > S.x0 && B.cx < S.x1 && B.cz > S.z0 && B.cz < S.z1) return "shambles";
  if (street === "The Esplanade") return "esplanade";
  if (B.cx > D.x0 && B.cx < D.x1 && B.cz > D.z0 && B.cz < D.z1) return "downtown";
  if (B.cz < RVT_BANK) return home || z > RVT_BANK - 20 ? "wharf" : hash2(B.kx, B.kz, plan.seed, 0x7a1) < 0.5 ? "wharf" : "shops";
  if (plan.fileLots(B.id)) return home ? "houses" : "shops";
  // (The two short rows of back-to-backs stand by the southern gates.)
  if (z > 560 && z < 580 && ((x > -475 && x < -354) || (x > 240 && x < 371))) return "backs";
  if (z > 560 && (x > 371 || x < -354)) return "villas";
  if (x > 600 && z > 128) return "villas";
  if (gates.has(street) && (!home || z > S.z1) || (!home && z < 128)) return "shops";
  return home && Math.hypot(Math.max(0, D.x0 - x, x - D.x1), Math.max(0, D.z0 - z, z - D.z1)) < 230 ? "flats" : "houses";
}
// The year the land of a front was first built on. The old town was built again after the fire of 1691, the Shambles is older than it, and the southern
// foot was bare until the Crown sold it in 1819, the land nearest downtown first.
function rvtFirst(q: Quarter, x: number, z: number, r: () => number) {
  if (q === "shambles") return 1500 + 180 * r(); if (q === "esplanade") return 1768; if (q === "backs") return 1838; if (q === "villas") return 1848 + 48 * r();
  if (z < RVT_BANK) return 1710 + 90 * r();
  if (z < RVT_SHAMBLES.z1) return 1694 + 120 * r() * r();
  return q === "downtown" ? 1826 + 20 * r() : 1821 + rvtClamp((Math.hypot(x, z - 130) - 240) / 14, 0, 40) + 10 * r();
}

interface Work { type: string; year: number; n: number; lot: number; pick: Pick; model: number; ink: Pick2 }
interface Pick2 { wall: number; trim: number; accent: number; roof: number }
// The brick of a date: yellow with stripes until 1875, red with white bands after it. The colours are the type's own (src_world/designs/raven/raven.ts), and soot darkens them toward the wharves.
function rvtInk(type: string, year: number, q: Quarter, z: number, r: () => number): Pick2 {
  const I = rvnInk(type), of = (l: number[]) => l[Math.floor(r() * l.length)];
  const walls = type === "yardterrace" ? (year < 1875 ? I.walls.slice(0, 3) : I.walls.slice(3)) : I.walls;
  const soot = q === "esplanade" ? 1 : q === "wharf" ? 0.86 : rvtClamp(0.92 + (z + 470) / 6000, 0.9, 1);
  return { wall: shade(of(walls), soot * (type === "stuccoterrace" || q === "esplanade" ? 1 : 0.95 + 0.08 * r())), trim: shade(of(I.trims), soot), accent: of(I.accents), roof: of(I.roofs) };
}

export interface RavenFront { side: number; lo: number; hi: number; ends: [Flank, Flank]; depth: number }
// The buildings of one front of block B, face f of its street.
export function ravenFront(plan: CityPlan, B: CBlock, F: RavenFront): Building[] {
  const G = plan.graph, f = B.sides[F.side], mid = G.facePt(f, (F.lo + F.hi) / 2, 0), street = G.streets[f >> 1].name, q = rvtQuarter(plan, B, street, mid.x, mid.z);
  const r = mulberry32(Math.floor(hash2(Math.round(mid.x), Math.round(mid.z), plan.seed, 0x7a7) * 2 ** 31)), out: Building[] = [];
  const at = (x: number, z: number): [number, number] => { const o = G.facePt(f, 0, 0), c = Math.cos(o.h), s = Math.sin(o.h), dx = x - o.x, dz = z - o.z; return [dx * c - dz * s, dx * s + dz * c]; };
  const put = (type: string, a0: number, a1: number, W: { year: number; model: number; ink: Pick2; pick?: Pick; d?: number; floors?: number }, corner: boolean) => {
    const K = BUILDING_TYPES[type], n0 = corner ? 0.4 : W.pick?.set && !(W.pick.shop && K.shop) ? W.pick.set : 0.4, year = Math.round(W.year), top = Math.max(K.floors[0], Math.min(K.floors[1], rvtStoreys(q, year)));
    const d = W.d ?? rvtClamp(F.depth - n0 + 0.4, K.depth[0], K.depth[1]), shop = K.shop === "always" || (K.shop && W.pick?.shop) ? 1 + (W.model * 7 + out.length * 131) % 999 : 0;
    // (One old house in five kept a window that the tax bricked up.)
    const done = K.done?.includes("bricked") && year < 1851 && hash2(Math.round(a0 * 10), f, plan.seed, 0x7a9) < 0.2 ? ["bricked"] : [];
    out.push({ side: F.side, a0: rvtCm(a0), a1: rvtCm(a1), n0, d: rvtCm(d), type, year, floors: W.floors ?? top, model: W.model, mat: K.mats[0], ...W.ink, door: 0, flank: ["party", "party"], shop, done } as Building);
  };
  // The market place is one piece, laid from its street Shambles.
  if (q === "shambles" && Math.abs(B.cx - RVT_CROSS.x) < 20 && Math.abs(B.cz - RVT_CROSS.z) < 20) {
    if (street !== "Shambles") return [];
    const deep = Math.max(...B.poly.map(([x, z]) => at(x, z)[1])) - 0.8;
    put("marketcross", F.lo, F.hi, { year: 1560, model: 1, ink: rvtInk("marketcross", 1560, q, mid.z, r), d: Math.min(deep, BUILDING_TYPES.marketcross.depth[1]), floors: 0 }, true);
    out[0].flank = ["street", "street"]; return out;
  }
  const spots = RVT_SPOTS.flatMap((s) => { const [a, n] = at(...s.at); return n > -9 && n < 1 && a > F.lo && a < F.hi ? [{ s, a: rvtClamp(a, F.lo + s.w / 2, F.hi - s.w / 2) }] : []; }).sort((p, z) => p.a - z.a);
  let from = F.lo, e0 = F.ends[0];
  const holes: number[] = [];
  for (const { s, a } of spots) {
    fill(from, a - s.w / 2, e0, "party");
    if (s.type) put(s.type, a - s.w / 2, a + s.w / 2, { year: s.year, model: Math.floor(hash2(Math.round(s.at[0]), 3, plan.seed, 0x7aa) * 1000), ink: rvtInk(s.type, s.year, q, mid.z, r), d: s.d, pick: { w: 1, lot: [0, 0], shop: true } }, true);
    else holes.push(a);
    from = a + s.w / 2; e0 = "party";
  }
  fill(from, F.hi, e0, F.ends[1]);
  out.forEach((b, i) => {
    const next = (j: number) => out[j] && Math.abs(j > i ? out[j].a0 - b.a1 : b.a0 - out[j].a1) < 0.03;
    b.flank = [next(i - 1) ? "party" : b.a0 - F.lo < 0.03 ? F.ends[0] : "gap", next(i + 1) ? "party" : F.hi - b.a1 < 0.03 ? F.ends[1] : "gap"];
    // (A villa stands alone, clear of its lot's edges, so both of its sides are open.)
    if (b.type === "villa") b.flank = b.flank.map((e) => (e === "street" ? e : "gap")) as [Flank, Flank];
    // (A hall's door is in its middle. A public house and a store on a corner keep theirs clear of the corner, which is cut or rounded.)
    if (["trainshed", "coalexchange", "glassarcade"].includes(b.type)) b.door = rvtCm((b.a0 + b.a1) / 2);
    else if ((b.type === "ginpalace" || b.type === "ironstore") && b.flank.includes("street")) b.door = rvtCm(b.a0 + (b.a1 - b.a0) * (b.flank[0] === "street" ? 0.68 : 0.32));
  });
  return out;

  // Fills a stretch with one project after another.
  function fill(lo: number, hi: number, p0: Flank, p1: Flank) {
    const len = hi - lo; if (len < 3.9) return;
    let best: { off: number; works: Work[] } | null = null;
    for (let t = 0; t < 40; t++) {
      const works: Work[] = []; let sum = 0;
      while (sum < len) {
        const W = project(sum < 0.1 && p0 === "street", len - sum, works.at(-1)); if (!W) break;
        works.push(W); sum += W.lot * W.n;
        // (The last project is cut to the houses that its front has room for.)
        while (sum > len + W.lot / 2 && W.n > 1) { W.n--; sum -= W.lot; }
      }
      if (!works.length) continue;
      if (works.length > 1 && sum - len > len - (sum - works.at(-1)!.lot * works.at(-1)!.n)) { const W = works.pop()!; sum -= W.lot * W.n; }
      // How far the scaled lots leave what their types can be built in.
      const k = len / sum, off = Math.abs(Math.log(k)) + works.reduce((s, W) => { const [a, b] = BUILDING_TYPES[W.type].width, w = W.lot * k - (W.type === "villa" ? 2 : 0); return s + 9 * (Math.max(0, a - w) + Math.max(0, w - b)); }, 0);
      if (!best || off < best.off) best = { off, works };
      if (off < 0.05) break;
    }
    if (!best) return;
    const k = len / best.works.reduce((s, W) => s + W.lot * W.n, 0); let a = lo;
    best.works.forEach((W, i) => { for (let j = 0; j < W.n; j++) {
      const w = W.lot * k, side = W.type === "villa" ? 1 : 0, first = i === 0 && j === 0, last = i === best!.works.length - 1 && j === W.n - 1;
      const [lotMin, lotMax] = BUILDING_TYPES[W.type].width, wide = Math.min(w - side * 2, lotMax), pass = W.type === "backtoback" && j === W.n - 1 && !last && w - 1.2 >= lotMin ? 1.2 : 0;
      if (wide >= lotMin - 0.6) put(W.type, a + side, a + side + wide - pass, W, (first && p0 === "street") || (last && p1 === "street"));
      a += w;
    } });
  }
  // One builder's work: what is built next, with `room` metres of front left.
  function project(corner: boolean, room: number, last?: Work): Work | null {
    let year = rvtFirst(q, mid.x, mid.z, r);
    for (const boom of RVT_BOOMS) if (year < boom.from - 12 && r() < (boom.share[q] ?? 0)) year = boom.from + (boom.to - boom.from) * r();
    const list = Object.entries(RVT_MIX[q]).filter(([type, p]) => { const K = BUILDING_TYPES[type]; return year >= K.years[0] && year <= K.years[1] && (!p.corner || corner || room < p.lot[1] * 1.3) && Math.min(room, p.lot[1]) >= K.width[0] && F.depth + 0.5 >= K.depth[0] && !(last && last.type === type && !p.run && r() < 0.6); });
    if (!list.length) { const near = Object.entries(RVT_MIX[q]).filter(([type, p]) => F.depth + 0.5 >= BUILDING_TYPES[type].depth[0] && Math.min(room, p.lot[1]) >= BUILDING_TYPES[type].width[0]).sort((a, b) => gap(a[0], year) - gap(b[0], year))[0]; if (!near) return null; list.push(near); year = rvtClamp(year, ...BUILDING_TYPES[near[0]].years); }
    let k = r() * list.reduce((s, [, p]) => s + p.w, 0), got = list[0]; for (const e of list) { got = e; if ((k -= e[1].w) <= 0) break; }
    const [type, pick] = got, [n0, n1] = pick.run ?? [1, 1];
    return { type, year, pick, n: n0 + Math.floor(r() * (n1 - n0 + 1)), lot: pick.lot[0] + (pick.lot[1] - pick.lot[0]) * r(), model: q === "esplanade" ? 0 : Math.floor(r() * 1000), ink: rvtInk(type, year, q, mid.z, r) };
  }
  function gap(type: string, year: number) { const [a, b] = BUILDING_TYPES[type].years; return Math.max(0, a - year, year - b); }
}

// The types whose fronts are houses, whose doors stand nearer an end and which keep at most this far back (streettowns.ts HY_HOUSES).
export const RVT_HOUSES: Record<string, { floors: number; set: [number, number] }> = { wyndhouse: { floors: 3, set: [0.4, 0.4] }, esplanadefront: { floors: 3, set: [0.4, 0.4] }, stuccoterrace: { floors: 3, set: [0.4, 1.6] }, backtoback: { floors: 2, set: [0.4, 0.4] }, yardterrace: { floors: 3, set: [0.4, 1.6] }, villa: { floors: 2, set: [2, 4] } };
const rvtNone = { houses: ["open", 0], flats: ["open", 0], shops: ["open", 0], backstreet: ["open", 0], downtown: ["open", 0] } as Town["empty"];
export const RAVENSGATE_TOWN: Town = {
  founded: 1691, growth: 10, tract: 2.5, lots: [5, 6.5], least: 4.4, booms: [], rows: 1, mix: { houses: {}, flats: {}, shops: {}, backstreet: {}, downtown: {} }, empty: rvtNone, entries: true,
  front: ravenFront,
  takes: (plan, B) => plan.district(B.kx, B.kz) === "industrial",
  clears: ["vicLot", "vicCorner", "vicTower", "vicWorks", "vicSquare", "vicYard"],
  // (The old fronts lean out over the lanes' pavements, where a tree has no room.)
  treeless: (plan, i) => { const st = plan.graph.streets[i], S = RVT_SHAMBLES; return st.tags.scenic === true && st.x0 > S.x0 - 1 && st.x0 < S.x1 + 1; },
  bare: (plan, B) => plan.district(B.kx, B.kz) === "industrial" || (B.cx > RVT_SHAMBLES.x0 && B.cx < RVT_SHAMBLES.x1 && B.cz > RVT_SHAMBLES.z0 && B.cz < RVT_SHAMBLES.z1),
};
