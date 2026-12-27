// Builds Fizzlebury's streets from their history (docs/histories/fizzlebury.md): it puts a building of the page's types
// on every lot the city's contents list, and leaves everything else on file as it is. Run
//   make fizztown
// and then the steps that "Authoring" in docs/long-day-cities.md gives for doors, furniture, turns and paths. It reads
// its own buildings back as lots, so it can be run again after a change to its rules.
//
// Each lot's year comes from how far it is from the Kite Meadow, since the town grew outward, and from the booms that
// have rebuilt it since. Its type is one its zone and its year admit, odder towards the meadow and plainer at the edge,
// and never its neighbour's. Crumpet Street's south side, from the west gate to the meadow, is the Queue.
import "../src/city.ts";   // (It comes first, since the tables of building types import one another.)
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import type { CBlock } from "../src/citygraph.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { hash2 } from "../src/rng.ts";
import type { Building } from "../src/streetbuild.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import { contentsFileText, contentsPath } from "./cityfiles.ts";
import { fizzInk, FIZZ_DOORS } from "./fizzink.ts";

type FtZone = "houses" | "flats" | "shops" | "works" | "downtown";
type FtFrame = [number, number, number];
interface FtLot { at: FtFrame; side: number; x0: number; x1: number; z1: number; queue?: true }
interface FtRule { zones: FtZone[]; w: number; within?: number; least?: number }

const FT_ID = "whimsy-fizzlebury", FT_MEADOW: [number, number] = [-104, -26], FT_EDGE = 720;   // (m from the meadow to where the town is at its plainest)
const FT_BOOMS: [number, number, Record<FtZone, number>][] = [
  [1830, 1864, { houses: 0.30, flats: 0.34, shops: 0.30, works: 0.36, downtown: 0.34 }], [1867, 1899, { houses: 0.26, flats: 0.40, shops: 0.30, works: 0.24, downtown: 0.44 }],
  [1900, 1926, { houses: 0.28, flats: 0.28, shops: 0.28, works: 0.34, downtown: 0.24 }], [1927, 1958, { houses: 0.28, flats: 0.22, shops: 0.28, works: 0.14, downtown: 0.32 }],
  [1959, 2023, { houses: 0.16, flats: 0.18, shops: 0.14, works: 0.12, downtown: 0.18 }],
];
// The page's types: the zones each is for, its weight, how far from the meadow it goes (`within`, m), and the shallowest lot it takes (`least`, m).
const FT_ODD: Record<string, FtRule> = {
  knothouse: { zones: ["houses"], w: 1.2, within: 620 }, buttonhouse: { zones: ["houses"], w: 1 }, hathouse: { zones: ["houses"], w: 0.035 }, scarfhouse: { zones: ["houses"], w: 1, within: 560 },
  upsidehouse: { zones: ["houses"], w: 1.2, within: 420 }, loopstairs: { zones: ["houses"], w: 1, within: 460 }, stalkcottage: { zones: ["houses"], w: 0.9, within: 420 }, ramphouse: { zones: ["houses", "flats"], w: 1.6 },
  wobblestack: { zones: ["flats", "downtown", "shops"], w: 0.9 }, quarreltower: { zones: ["flats", "downtown"], w: 1.1 }, noddingpair: { zones: ["flats", "downtown"], w: 0.9 }, sneezetower: { zones: ["flats", "downtown"], w: 1.3 },
  domepalace: { zones: ["downtown", "flats"], w: 0.7, within: 560 }, archheap: { zones: ["downtown", "flats"], w: 0.7 }, perchflats: { zones: ["flats", "downtown"], w: 1 },
  peepingshop: { zones: ["shops"], w: 1.5 }, barrelworks: { zones: ["works"], w: 1 }, funnelworks: { zones: ["works"], w: 1.6 },
};
const FT_PLAIN: Record<string, FtRule> = {
  tearhouse: { zones: ["houses"], w: 1.1 }, podhouse: { zones: ["houses"], w: 0.8 }, bellhouse: { zones: ["houses"], w: 0.7 }, bellshop: { zones: ["shops"], w: 1.2, least: 3.8 }, podtower: { zones: ["shops", "flats", "downtown"], w: 0.7 },
  booktower: { zones: ["flats", "downtown", "shops"], w: 0.6 }, barrelroof: { zones: ["works"], w: 1, least: 3.8 },
};
const FT_CARTS = 5;   // (the Queue's designs: teapot, top hat, birdcage, boot, umbrella)
const ftCm = (v: number) => Math.round(v * 100) / 100, ftClamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ftWorld = ([ox, oz, r]: FtFrame, x: number, z: number): [number, number] => [ox + x * Math.cos(r) + z * Math.sin(r), oz - x * Math.sin(r) + z * Math.cos(r)];
// The most storeys a zone's building of a year may have, `far` (0 to 1) of the way out to the edge.
function ftHigh(zone: FtZone, year: number, far: number): number {
  const era = year < 1867 ? 0 : year < 1900 ? 1 : 2;
  if (zone === "downtown") return [3, 10, Math.round(10 - 3 * far)][era];
  return { houses: [2, 3, 3], flats: [3, 7, 7], shops: [2, 3, 3], works: [2, 3, 3] }[zone][era];
}
// Whether two boxes on the ground, each four corners in turn, overlap.
function ftMeet(a: [number, number][], b: [number, number][]): boolean {
  for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < 2; i++) {
    const nx = p[i + 1][1] - p[i][1], nz = p[i][0] - p[i + 1][0], on = (l: [number, number][]) => l.map(([x, z]) => x * nx + z * nz), u = on(p), v = on(q);
    if (Math.max(...u) <= Math.min(...v) + 0.01 || Math.max(...v) <= Math.min(...u) + 0.01) return false;
  }
  return true;
}

(function fizzTown() {
  const fs = (globalThis as any).process.getBuiltinModule("node:fs"), F = fileOf(catalogue().find((c) => c.id === FT_ID)!), C = JSON.parse(unpackWorld("contents", F.id)!) as CityFileContents;
  const plan = new CityPlan(F.key, cityStyleOf(F), F.key, F), G = plan.graph, count: Record<string, number> = {}, inQueue: [number, Building][] = []; let gone = 0, same = 0, pairs = 0;
  const blocksMade = new Map<number, { stay: unknown[][]; made: { b: Building; at: FtFrame; side: number }[]; B: CBlock }>(), why: Record<string, number> = {};
  const h = (B: CBlock, side: number, i: number, k: number) => hash2(B.kx * 64 + side, B.kz * 64 + i, 0xf122, k);

  F.blocks.forEach((L, bi) => {
    const B = G.blockAt(L.at[0], L.at[1])!, rows = C.blocks[bi] ?? [];
    if (!B || !B.inCity || B.water || B.id === plan.worksBlock) return;
    const meadow = L.facility === "whKiteMeadow" && Math.hypot(B.cx - FT_MEADOW[0], B.cz - FT_MEADOW[1]) < 40, district = L.district, stay: unknown[][] = [], fronts = new Map<string, FtLot[]>();
    const put = (l: FtLot) => { const k = `${l.side}/${l.at.join()}`; if (!fronts.has(k)) fronts.set(k, []); fronts.get(k)!.push(l); };
    for (const row of rows) {
      const r = recipeOf(row) as any;
      if (r.k === "whimsyLot" && !r.clock) put({ at: r.at, side: r.side, x0: r.rect[0], x1: r.rect[2], z1: r.rect[3] });
      else if (r.k === "lotBuilding" && r.use === "works" && r.side >= 0) put({ at: r.at, side: r.side, x0: r.rect[0], x1: r.rect[2], z1: r.rect[3] });
      else if (r.k === "bldg") {
        if (meadow) continue;   // (the first cart, which is put there again below)
        // (One of its own: its frame shifted back to the lots', and the side it fronts found from where it stands.)
        const [ox, oz] = ftWorld(r.at, 9, 18), at: FtFrame = [ox, oz, r.at[2]], [x, z] = ftWorld(at, (r.a0 + r.a1) / 2, 0);
        const near = B.sides.map((f, i) => { let d = 1e9; for (let a = 0; a <= G.faceLen(f); a += 1) { const p = G.facePt(f, a, 0), [qx, qz] = [p.x, p.z]; d = Math.min(d, Math.hypot(qx - x, qz - z)); } return [d, i]; }).sort((p, q) => p[0] - q[0])[0][1];
        put({ at, side: near, x0: r.a0, x1: r.a1, z1: r.n0 + r.d });
      } else if (r.k !== "flummox" && r.k !== "doorSpot" && r.k !== "whimsyTower") stay.push(row as unknown[]);
    }
    if (!fronts.size && !meadow) return;
    const made: { b: Building; at: FtFrame; side: number }[] = [], boxes: [number, number][][] = [];
    const zoneOf = (): FtZone => district === "downtown" ? "downtown" : district === "commercial" ? "shops" : district === "industrial" ? "works" : hash2(B.kx, B.kz, 0xf122, 3) < 0.2 ? "flats" : "houses";
    const zone = zoneOf();

    const isQueue = (l: FtLot) => G.streets[B.sides[l.side] >> 1].name === "Crumpet Street" && Math.cos(l.at[2]) > 0.7 && ftWorld(l.at, l.x0, 0)[0] < FT_MEADOW[0] - 40;
    const natives = [...fronts.values()].flat().filter((l) => l.z1 > 6).map((l) => ({ l, box: [[l.x0 + 0.3, 1], [l.x1 - 0.3, 1], [l.x1 - 0.3, l.z1 - 0.3], [l.x0 + 0.3, l.z1 - 0.3]].map(([x, z]) => ftWorld(l.at, x, z)) }));
    for (const lots0 of [...fronts.values()].sort((a, b) => Number(isQueue(b[0])) - Number(isQueue(a[0])) || a[0].side - b[0].side)) {
      lots0.sort((a, b) => a.x0 - b.x0);
      const { at, side } = lots0[0];
      let lots = lots0;
      const queue = isQueue(lots0[0]);
      if (queue) {
        const f = B.sides[side], x0 = Math.min(lots0[0].x0, G.faceA0(f) + 0.4), len = Math.max(lots0[lots0.length - 1].x1, G.faceA1(f) - 0.4) - x0, n = Math.max(1, Math.floor(len / 7.4)), z1 = Math.max(...lots0.map((l) => l.z1));
        lots = Array.from({ length: n }, (_, i) => ({ at, side, x0: x0 + len * i / n, x1: x0 + len * (i + 1) / n, z1, queue: true as const }));
      } else if (zone === "downtown") lots = lots0.flatMap((l) => l.x1 - l.x0 < 16 ? [l] : [{ ...l, x1: (l.x0 + l.x1) / 2 }, { ...l, x0: (l.x0 + l.x1) / 2 }]);
      let last: Building | null = null;
      lots.forEach((l, i) => {
        const H = (k: number) => h(B, side, i, k), w = l.x1 - l.x0, [wx, wz] = ftWorld(at, (l.x0 + l.x1) / 2, 4), away = Math.hypot(wx - FT_MEADOW[0], wz - FT_MEADOW[1]), far = ftClamp((away - 60) / (FT_EDGE - 60), 0, 1), odd = 1 - far;
        const home = zone === "houses", n0 = l.queue ? 0.9 : home ? ftCm(ftClamp(2.2 + H(1), 0.9, Math.max(0.9, l.z1 - 6.5))) : 0.4;
        let year = Math.round(1830 + 120 * far * far + 18 * H(2));
        FT_BOOMS.forEach(([from, to, p], k) => { if (year < from - 12 && H(10 + k) < p[zone]) year = Math.round(from + (to - from) * H(20 + k)); });
        if (l.queue) year = 1801;
        const pick = (deep: number): string => {
          const list: [string, number][] = [];
          for (const [set, k] of [[FT_ODD, 1.4 + 3 * odd], [FT_PLAIN, 1.5 - 1.25 * odd]] as const) for (const [type, r] of Object.entries(set)) {
            const T = BUILDING_TYPES[type], high = ftHigh(zone, year, far);
            if (!T || !r.zones.includes(zone) || type === last?.type || year < T.years[0] || year > T.years[1] || w < T.width[0] - 0.4 || w > T.width[1] + 1.5 || deep < (r.least ?? T.depth[0]) - 0.3 || high < T.floors[0] || (r.within && away > r.within + 90 * (H(30) - 0.5))) continue;
            // (Its second-best neighbour is one two doors down.)
            list.push([type, r.w * k * (made.length > 1 && made[made.length - 2].b.type === type ? 0.4 : 1)]);
          }
          let q = H(31) * list.reduce((s, x) => s + x[1], 0);
          for (const [t, v] of list) if ((q -= v) <= 0) return t;
          return "";
        };
        // A lot that is shallow takes as much of the garden behind it as stands clear, or else is left as a garden.
        for (const deep of [Math.max(l.z1 - n0, l.queue ? 7 : home ? 7.5 : 6.5), Math.max(l.z1 - n0, 6), l.z1 - n0]) {
          const type = l.queue ? "carthouse" : pick(deep); if (!type) { const q = `${zone} none w${Math.floor(w)} d${Math.floor(deep)}`; why[q] = (why[q] ?? 0) + 1; continue; }
          const T = BUILDING_TYPES[type], d = ftCm(l.queue ? Math.min(deep, 7.5) : Math.min(deep, type === "bellshop" || type === "barrelroof" ? 99 : T.depth[1] + 1)), box = [[l.x0 + 0.05, n0], [l.x1 - 0.05, n0], [l.x1 - 0.05, n0 + d], [l.x0 + 0.05, n0 + d]].map(([x, z]) => ftWorld(at, x, z));
          if (boxes.some((q) => ftMeet(q, box)) || (!l.queue && n0 + d > l.z1 + 0.05 && natives.some((q) => q.l !== l && ftMeet(q.box, box)))) { const q = `${zone} meets`; why[q] = (why[q] ?? 0) + 1; continue; }
          let model = Math.floor(H(40) * 900);
          const high = Math.min(T.floors[1], ftHigh(zone, year, far)), floors = Math.max(T.floors[0], zone === "downtown" ? Math.round(high - (high - T.floors[0]) * (0.45 * H(41) + 0.3 * far)) : Math.round(T.floors[0] + (high - T.floors[0]) * H(41)));
          const ink = fizzInk(type, (k) => H(50 + k), last?.wall), mid = (l.x0 + l.x1) / 2, bays = Math.max(1, Math.round(w / 3.4));
          const flip = hash2(model, 7, 0, 0xd0) < 0.5 ? -1 : 1;
          const door = type === "bellshop" || type === "barrelroof" ? (bays > 1 ? l.x0 + w * Math.round(bays / 2) / bays : mid) : mid + (FIZZ_DOORS[type] ?? 0) * w * flip;
          const b: Building = { side: 0, a0: ftCm(l.x0), a1: ftCm(l.x1), n0, d, type, year, floors, model, mat: T.mats[0], ...ink, door: ftCm(door), flank: ["gap", "gap"], shop: T.shop === "always" || (T.shop === "may" && (zone === "shops" || (zone === "downtown" && H(42) < 0.6))) ? 1 + Math.floor(H(43) * 900) : 0, done: [] };
          boxes.push(box); made.push({ b, at, side }); count[type] = (count[type] ?? 0) + 1;
          if (last) { pairs++; if (last.type === type && !l.queue) same++; }
          if (l.queue) inQueue.push([wx, b]);
          last = b; return;
        }
        gone++; last = null;
      });
    }

    // The front of the Queue: Barnaby Fizzle's place, at the meadow's edge.
    if (meadow) {
      const f = B.sides[0], p = G.facePt(f, 0, 0), a0 = 5;
      const at: FtFrame = [ftCm(p.x), ftCm(p.z), Math.round(p.h * 1e6) / 1e6];
      const b: Building = { side: 0, a0, a1: a0 + 8.4, n0: 0.9, d: 7, type: "carthouse", year: 1801, floors: 1, model: 20, mat: BUILDING_TYPES.carthouse.mats[0], ...fizzInk("carthouse", (k) => hash2(k, 1, 0xf122, 9)), door: a0 + 4.2, flank: ["gap", "gap"], shop: 0, done: [] };
      made.push({ b, at, side: 0 }); stay.push(rowOf({ k: "flummox", at: [...FT_MEADOW, 0] } as Recipe)); count.carthouse = (count.carthouse ?? 0) + 1; inQueue.push([ftWorld(at, a0, 0)[0], b]);
    }
    blocksMade.set(bi, { stay, made, B });
  });
  // The Queue, front to back: they all face the meadow, and no two together are alike.
  inQueue.sort((a, b) => b[0] - a[0]).forEach(([, b], i) => { const was = i ? inQueue[i - 1][1].model % FT_CARTS : -1, older = i > 1 ? inQueue[i - 2][1].model % FT_CARTS : -1; let m = Math.floor(hash2(i, 5, 0xf122, 8) * 800); while ((m >> 3) & 1 || m % FT_CARTS === was || m % FT_CARTS === older) m++; b.model = m; });
  for (const [bi, { stay, made, B }] of blocksMade) {
    const out: unknown[][] = [...stay], own: Recipe[] = [];
    for (const { b, at } of made) { const [ox, oz] = ftWorld(at, -9, -18); own.push({ k: "bldg", at: [ftCm(ox), ftCm(oz), at[2]], ...b } as unknown as Recipe); }
    // Where each side's door for a delivery is: the one nearest the back of a truck at the kerb (streethistory.ts).
    B.sides.forEach((f, side) => {
      const mid = (G.faceA0(f) + G.faceA1(f)) / 2 - 5, m = made.filter((q) => q.side === side).sort((p, q) => Math.abs(p.b.door - mid) - Math.abs(q.b.door - mid))[0];
      if (m) own.push({ k: "doorSpot", side, a: m.b.door, n: m.b.n0, h: 2.25, half: 0.55, panel: m.b.accent, frame: m.b.trim } as unknown as Recipe);
    });
    C.blocks[bi] = [...out, ...own.map(rowOf)] as CityFileContents["blocks"][number];
  }

  fs.writeFileSync(contentsPath(F), contentsFileText(F, C));
  console.log(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k}: ${v}`).join("; "));
  const all = Object.values(count).reduce((a, b) => a + b, 0);
  console.log(`${all} buildings (${gone} lots left as garden), ${same} of ${pairs} pairs of neighbours alike`);
  console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
  console.log(`the Queue, west to east (${inQueue.length}): ${inQueue.sort((a, b) => a[0] - b[0]).map(([x, b]) => `${Math.round(x)}:${["teapot", "top hat", "birdcage", "boot", "umbrella"][b.model % 5]}`).join(" ")}`);
})();
