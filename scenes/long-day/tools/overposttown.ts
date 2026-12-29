// Lays out Overpost from its history (docs/long-day-cities.md): each block's level, district, trade, buildings and doors,
// its streets' names, and what hangs over them. It reads the town's own file for its junctions, streets, gates and
// blocks' places, which it leaves as they are, and writes that file and its contents. Run
//   make overposttown
// and run it again after a change to its rules, or when there are new building designs to choose from. It keeps the
// tubes that the town has. To lay them anew too, which moves many of them, run
//   make overposttown ARGS=tubes
//
// A block's ground is a square of 33.2 m behind a walkway of 4.2 m, and holds one great tower, two slabs back to back or
// up to four small buildings round a court. A building is a `bldg` row in its block's frame: it stands on `side` from
// a0 to a1 along the street and n0 to n0 + d in from it, its height is its floors, and its door is at `door`. A design
// is on a lot when its type is in OP_TYPES for that size of lot. While a size has none, its lots have plain boxes.
import "../src/city.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileStreet } from "../src/cityfile.ts";
import { STREET_HALF } from "../src/cityfile.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { Recipe, RecipeRow } from "../src/contents.ts";
import { FIELDS, recipeOf, rowOf } from "../src/contents.ts";
import { FAC, siteLayout } from "../src/facilities.ts";
import type { DockLayout, FacilityId } from "../src/facilities.ts";
import { CARGO } from "../src/cargo.ts";
import { DECK_FROM } from "../src/flight.ts";
import { hash2 } from "../src/rng.ts";
import { catalogue } from "../src/world.ts";
import { tubeHanging } from "../src/city-scifi/tubes.ts";
import { overpostTubes, tubeTown } from "./overposttubes.ts";
import { craneBlocked, shipBlocked } from "./cranestops.ts";
import { flownStands, standRoom } from "./flownstands.ts";
import { shopFronts } from "./shopfronts.ts";
import type { FlownStand } from "./flownstands.ts";
import { townSolid } from "./townsolid.ts";
import { cityFileText, cityPath, contentsFileText, contentsPath } from "./cityfiles.ts";

const OP_ID = "scifi-overpost", OP_LANES = 42, OP_GRADE = 0.35, OP_SEED = 1903;
// The levels (m over the lanes) and the share of blocks at each.
const OP_LEVELS: [number, number][] = [[-14, 0.2], [0, 0.35], [14, 0.3], [28, 0.15]];
type OpSize = "great" | "slab" | "small";
// Each district's odds for how a block is shared out, and how high its towers' tops are over the lanes (m).
const OP_SHAPES: Record<District, Record<OpSize, number>> = {
  downtown: { great: 0.6, slab: 0.25, small: 0.15 }, commercial: { great: 0.3, slab: 0.3, small: 0.4 }, residential: { great: 0.25, slab: 0.25, small: 0.5 },
  industrial: { great: 0.4, slab: 0.4, small: 0.2 }, park: { great: 1, slab: 0, small: 0 },
};
const OP_TOPS: Record<District, [number, number]> = { downtown: [62, 112], commercial: [34, 78], residential: [30, 84], industrial: [24, 60], park: [0, 0] };
// The designs for each size of lot, with the districts each suits (all of them, when it names none), the least and most
// floors it takes, and the trades it is made for (`fac`), which alone have it, and have one on their first lot. A design
// with `most` is on that many blocks and no more, as near the middle as they go, where most ways pass, and 300 m apart.
// One that is `rare` is used half as often as the others. A park has one small building on its deck, but for the gardens.
interface OpType { type: string; in?: District[]; floors?: [number, number]; fac?: FacilityId[]; most?: number; rare?: true }
const OP_TYPES: Record<OpSize, OpType[]> = {
  great: [
    { type: "powWeather", fac: ["poWeather"], floors: [4, 9] }, { type: "powBellows", fac: ["poBellows"], floors: [11, 22] }, { type: "powDepot", fac: ["poRyderDepot"], floors: [8, 15] },
    { type: "powWaiter", fac: ["poMoonDock"], floors: [6, 12] }, { type: "powSoup", in: ["industrial", "commercial"], floors: [7, 15], most: 2 },
    { type: "popHall", fac: ["poTownHall"], floors: [14, 20] }, { type: "popInfirmary", fac: ["poRobotHospital"], floors: [16, 24] }, { type: "popAllotments", fac: ["poAllotments"], floors: [13, 17] },
    { type: "popGarden", in: ["park"], floors: [1, 3], most: 3 }, { type: "popPond", in: ["park"], floors: [1, 3], most: 3 },
    { type: "popClock", in: ["downtown"], floors: [24, 30], most: 1 }, { type: "popBend", in: ["downtown", "commercial"], floors: [18, 24], most: 1 }, { type: "popDoors", in: ["residential", "commercial"], floors: [12, 17], most: 1 },
    { type: "popTheatre", in: ["downtown", "commercial"], floors: [10, 13], most: 2 }, { type: "popBaths", in: ["residential", "commercial"], floors: [9, 12], most: 2 },
    { type: "pooSilos", in: ["industrial", "downtown"], floors: [14, 24] }, { type: "pooPadlock", in: ["downtown", "industrial"], floors: [11, 16], most: 3 }, { type: "pooQuill", in: ["downtown", "commercial"], floors: [15, 24], most: 2 },
    { type: "pooWrong", in: ["downtown", "commercial", "residential"], floors: [16, 28], most: 5 }, { type: "pooReel", in: ["industrial", "commercial"], floors: [9, 11], most: 3 },
    { type: "pohLuggage", in: ["residential"], floors: [15, 22], rare: true }, { type: "pohDrawers", in: ["residential"], floors: [13, 19], rare: true }, { type: "pohValley", in: ["residential"], floors: [10, 17], rare: true },
    { type: "pohVillage", in: ["residential"], floors: [13, 21] }, { type: "pohSpiral", in: ["residential"], floors: [13, 22] },
    { type: "posStairStore", in: ["commercial", "downtown"], floors: [11, 17] }, { type: "posArcade", in: ["commercial", "downtown"], floors: [15, 26] }, { type: "posTin", in: ["commercial", "downtown"], floors: [11, 20] },
    { type: "posCabinet", in: ["commercial", "downtown"], floors: [12, 24] },
    { type: "posMarket", in: ["commercial"], floors: [9, 12] },
    { type: "poHeroGreat", in: ["downtown", "commercial"], floors: [16, 34], rare: true },
  ],
  slab: [
    { type: "powTubeworks", fac: ["poTubeFitters"], floors: [8, 14] }, { type: "powRack", fac: ["poBillboards"], floors: [8, 14] }, { type: "powLasers", fac: ["poLasers"], floors: [7, 12] },
    { type: "powChoir", fac: ["poHoverRepair"], floors: [9, 17] }, { type: "powGlueworks", in: ["industrial"], floors: [6, 11] }, { type: "powPapermill", in: ["industrial"], floors: [7, 14] },
    { type: "popLibrary", fac: ["poLibrary"], floors: [14, 22] }, { type: "popSchool", in: ["residential"], floors: [9, 13], most: 3 },
    { type: "pooRack", in: ["downtown", "commercial"], floors: [13, 24] }, { type: "pooEnvelopes", in: ["downtown", "commercial", "residential", "industrial"], floors: [9, 15] }, { type: "pooTriplicate", in: ["downtown"], floors: [11, 17] },
    { type: "pohHalf", in: ["residential"], floors: [11, 18] }, { type: "pohLoop", in: ["residential"], floors: [12, 20] }, { type: "pohProp", in: ["residential"], floors: [14, 24] },
    { type: "pohCaravan", in: ["residential"], floors: [8, 14] }, { type: "pohHoles", in: ["residential"], floors: [10, 15] },
    { type: "posBank", in: ["commercial", "downtown"], floors: [6, 9] }, { type: "posLean", in: ["commercial", "downtown"], floors: [14, 24] },
    { type: "posTypist", in: ["commercial", "downtown"], floors: [12, 20] }, { type: "posLamp", in: ["commercial", "downtown"], floors: [10, 15] },
    { type: "poHeroSlab", in: ["commercial", "residential", "industrial"], floors: [14, 28], rare: true },
  ],
  small: [
    { type: "powNoodle", fac: ["poNoodleMain"], floors: [11, 19] }, { type: "powCoffeemill", in: ["industrial", "commercial"], floors: [9, 15] }, { type: "powStringmill", in: ["industrial", "commercial"], floors: [7, 12] },
    { type: "powInktanks", in: ["industrial"], floors: [9, 16] },
    { type: "popCourt", fac: ["poCourt"], floors: [10, 15] }, { type: "popSteeples", in: ["residential", "commercial"], floors: [18, 25], most: 3 },
    { type: "pooHandstamp", in: ["downtown", "commercial"], floors: [10, 16] }, { type: "pooHelter", in: ["downtown", "commercial", "residential", "industrial", "park"], floors: [10, 18] }, { type: "pooSpike", in: ["downtown", "commercial"], floors: [10, 18] }, { type: "pooPillar", in: ["downtown", "commercial", "residential", "industrial", "park"], floors: [9, 15] },
    { type: "pooMailbag", in: ["industrial", "commercial", "downtown"], floors: [11, 17] },
    { type: "pohStack", in: ["residential"], floors: [9, 18] }, { type: "pohFirst", fac: ["poFirstDoorstep"], floors: [13, 20] }, { type: "pohPosted", in: ["residential"], floors: [11, 18] },
    { type: "pohDove", in: ["residential"], floors: [9, 14] }, { type: "pohUpside", in: ["residential"], floors: [7, 9] },
    { type: "posLadle", in: ["commercial", "downtown"], floors: [9, 14] }, { type: "posStack", in: ["commercial", "downtown"], floors: [7, 12] }, { type: "posHats", in: ["commercial", "downtown"], floors: [8, 12] },
    { type: "posCuckoo", in: ["commercial", "downtown"], floors: [9, 14] }, { type: "posTwist", in: ["commercial", "downtown"], floors: [15, 26] },
    { type: "poHeroSmall", floors: [9, 16], rare: true },
  ],
};
const OP_SHIPS = ["box26", "flatbed", "tractor"] as const;   // (the trucks its tube stops are tried with: the usual one and the longest)
const OP_LOW = ["popSchool", "popDoors", "popCourt"];   // (hidden by neighbours that are taller)
// The trades there are only a few of: the district each is in, and how many. One alone is near the middle, and more are far apart.
const OP_FEW: [FacilityId, District, number][] = [["poTownHall", "downtown", 1], ["poWordOffice", "downtown", 1], ["poLibrary", "downtown", 1], ["poCourt", "downtown", 1], ["poReturned", "downtown", 2], ["poRobotHospital", "downtown", 1],
  ["poMoonDock", "industrial", 1], ["poWeather", "industrial", 2], ["poRyderDepot", "industrial", 3], ["poFirstDoorstep", "park", 1], ["poAllotments", "park", 2]];
const OP_WALK = 4.2, OP_N = DECK_FROM + OP_WALK - STREET_HALF, OP_A0 = DECK_FROM + OP_WALK, OP_A1 = 60 - OP_A0;   // (a lot's front line from the street's edge, and a block's buildings' ends along a side)
const OP_SMALL = 16, OP_SLAB = 16, OP_FLOOR = 3.6;
const OP_TILES = [0xe4572e, 0xf2b632, 0x27406b, 0x3f7f86, 0xc2483a, 0x7a3550, 0xe88a4a, 0xf0dfb8], OP_CREAM = 0xf0dfb8;
const OP_NAMES = ["Quill Street", "Return Road", "Gummed Lane", "Parcel Row", "Second-Class Mews", "Perforation Way", "Capsule Crescent", "Forwarding Way", "Bent Tube Hill", "Fragile Terrace", "Postmark Road",
  "Sealing Wax Lane", "Twine Street", "Undelivered Road", "Pigeon Loft Row", "Damp Sponge Lane", "Letterbox Street", "Treble Bend", "Airmail Approach", "Franking Street", "Brown Paper Row", "Doorstep Rise", "Sorting Street",
  "Stampede Road", "Redirected Lane", "Express Way", "Registered Row", "Handle With Care", "This Way Up", "Postscript Lane", "Envelope Street", "Dead Letter Lane", "First Post Road", "Last Post Road", "Bundle Street",
  "Poste Restante", "Knot Street", "Ink Pad Lane", "Satchel Street", "Whistle Road", "Label Lane", "Flap Street", "Slot Street", "Counter Row", "Telegram Hill", "Ribbon Road", "Overdue Street", "Wrong Address Lane", "Carbon Copy Row", "Bulk Rate Road"];

const opCm = (v: number) => Math.round(v * 100) / 100;
const opPick = <T>(a: [T, number][], u: number): T => { let r = u * a.reduce((s, [, w]) => s + w, 0); for (const [v, w] of a) if ((r -= w) < 0) return v; return a[a.length - 1][0]; };
const opHash = (b: { k: [number, number] }, salt: number) => hash2(b.k[0], b.k[1], OP_SEED, salt);

(function overpostTown() {
  const fs = (globalThis as any).process.getBuiltinModule("node:fs"), F = fileOf(catalogue().find((c) => c.id === OP_ID)!) as CityFile;
  const at = new Map(F.nodes.map((n) => [n.id, n])), blocks = F.blocks, N = blocks.length, byKey = new Map(blocks.map((b, i) => [b.k.join(), i]));
  const near = (i: number) => { const [x, z] = blocks[i].k; return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => byKey.get(`${x + a},${z + b}`)).filter((j) => j !== undefined); };

  // Streets: the decks stand DECK_FROM from their middles, and each line of streets has one name.
  const lineOf = (s: CityFileStreet) => { const a = at.get(s.a)!, b = at.get(s.b)!; return a.z === b.z ? `z${a.z}` : `x${a.x}`; };
  const lines = [...new Set(F.streets.filter((s) => !s.outside).map(lineOf))].sort();
  const streets: CityFileStreet[] = F.streets.map((s) => {
    const { id, half, outside } = s, name = outside ? s.name : OP_NAMES[lines.indexOf(lineOf(s)) % OP_NAMES.length];
    return { id, a: s.a, b: s.b, ...(name ? { name } : {}), ...(half ? { half } : {}), ...(outside ? { outside } : { kerb: opCm((half ?? STREET_HALF) - DECK_FROM) }) };
  });
  const nodes = F.nodes.map(({ id, x, z, k, control }) => ({ id, x, z, k, ...(control ? { control } : {}) }));

  // Trades: the Grand Sorting Hall in the middle, the trades there are few of, and the rest by their weights, no two
  // shops or works alike side by side.
  const from = (i: number) => Math.hypot(blocks[i].at[0], blocks[i].at[1]), taken = new Map<number, FacilityId>();
  const nearest = (d: District) => blocks.map((_, i) => i).filter((i) => blocks[i].district === d && !taken.has(i)).sort((a, b) => from(a) - from(b));
  const hall = blocks.map((_, i) => i).filter((i) => blocks[i].district !== "park").sort((a, b) => from(a) - from(b))[0];
  taken.set(hall, "poSortingHall");
  OP_FEW.forEach(([f, d, n], q) => {
    const put: number[] = [], apart = (i: number) => Math.min(...put.map((j) => Math.hypot(blocks[i].at[0] - blocks[j].at[0], blocks[i].at[1] - blocks[j].at[1])));
    while (put.length < n) { const l = nearest(d), i = put.length ? l.sort((a, b) => apart(b) - apart(a))[0] : l[Math.min(l.length - 1, q * 3)]; put.push(i); taken.set(i, f); }
  });
  const few = new Set<string>(["poSortingHall", ...OP_FEW.map(([f]) => f)]), trades = (Object.keys(FAC) as FacilityId[]).filter((f) => f.startsWith("po") && /^po[A-Z]/.test(f) && !few.has(f));
  for (let i = 0; i < N; i++) {
    if (taken.has(i)) continue;
    const d = blocks[i].district, by = new Set(near(i).map((j) => taken.get(j)));
    const pool = trades.map((f): [FacilityId, number] => [f, (FAC[f].w as Partial<Record<District, number>>)[d] ?? 0]).filter(([f, w]) => w > 0 && (d === "residential" || d === "park" || !by.has(f)));
    taken.set(i, opPick(pool, opHash(blocks[i], 1)));
  }

  // Levels: dealt out by their shares, then swapped between blocks for as long as that leaves fewer neighbours level
  // with each other. The Sorting Hall is level with the lanes, so that a ship can back into its dock from them.
  const level = new Array<number>(N), order = blocks.map((_, i) => i).sort((a, b) => opHash(blocks[a], 2) - opHash(blocks[b], 2));
  { let q = 0, sum = 0; for (const [l, share] of OP_LEVELS) { sum += share; for (; q < Math.round(sum * N); q++) level[order[q]] = l; } }
  { const j = level.findIndex((l, i) => l === 0 && i !== hall); if (level[hall] !== 0) { level[j] = level[hall]; level[hall] = 0; } }
  const ties = (i: number) => near(i).filter((j) => level[j] === level[i]).length;
  for (let round = 0, moved = true; moved && round < 40; round++) {
    moved = false;
    for (const i of order) if (i !== hall && ties(i)) for (const j of order) {
      if (j === hall || level[i] === level[j]) continue;
      const was = ties(i) + ties(j); [level[i], level[j]] = [level[j], level[i]];
      if (ties(i) + ties(j) < was) { moved = true; if (!ties(i)) break; } else [level[i], level[j]] = [level[j], level[i]];
    }
  }

  // Buildings and doors.
  const made: CityFileBlock[] = [], rows: CityFileContents = { blocks: {}, streets: {}, outskirts: [] }, count: Record<string, number> = {}, used: Record<string, number> = {};
  // (The designs for any trade in a district.)
  const designs = (q: OpSize, d: District) => OP_TYPES[q].filter((t) => !t.fac && !t.most && (d === "park" ? t.in?.includes(d) : !t.in || t.in.includes(d)));
  // (The blocks of the designs there are only so many of.)
  const placed = new Map<number, { size: OpSize; t: OpType }>(), hasOwn = (i: number) => (Object.values(OP_TYPES) as OpType[][]).some((l) => l.some((t) => t.fac?.includes(taken.get(i)!)));
  for (const size of Object.keys(OP_TYPES) as OpSize[]) for (const t of OP_TYPES[size]) {
    if (!t.most) continue;
    const put: number[] = [], order = blocks.map((_, i) => i).filter((i) => i !== hall && !placed.has(i) && !hasOwn(i) && (!t.in || t.in.includes(blocks[i].district))).sort((a, b) => from(a) - from(b));
    for (const i of order) if (put.length < t.most && put.every((j) => Math.hypot(blocks[i].at[0] - blocks[j].at[0], blocks[i].at[1] - blocks[j].at[1]) > 300)) { put.push(i); placed.set(i, { size, t }); }
  }
  // (The low landmarks, and how high, over the lanes, the blocks beside them may go, so that they are seen.)
  const typeOf = (i: number) => placed.get(i)?.t ?? (Object.values(OP_TYPES) as OpType[][]).flat().find((t) => t.fac?.includes(taken.get(i)!)), under = new Map<number, number>();
  blocks.forEach((_, i) => { const t = typeOf(i); if (t && OP_LOW.includes(t.type)) for (const j of near(i)) under.set(j, Math.min(under.get(j) ?? Infinity, level[i] + t.floors![1] * OP_FLOOR)); });
  const stand = new Map<number, Set<string>>();   // (the designs on each block so far: none is beside itself where there is another)
  blocks.forEach((B, i) => {
    const fac = taken.get(i)!, d = B.district, o: [number, number, number] = [B.k[0] * 60, B.k[1] * 60, 0], out: Recipe[] = [], u = (salt: number) => opHash(B, salt);
    const own4 = (Object.keys(OP_TYPES) as OpSize[]).filter((q) => OP_TYPES[q].some((t) => t.fac?.includes(fac))), calm = d === "park" && !placed.has(i) && !own4.length;   // (the sizes there is a design for this trade in)
    const shape: OpSize | null = i === hall ? null : placed.has(i) ? placed.get(i)!.size : calm ? "small" : opPick((Object.entries(OP_SHAPES[d]) as [OpSize, number][]).map(([q, w]): [OpSize, number] => [q, own4.length ? (own4.includes(q) ? w + 0.01 : 0) : d === "park" ? w : w * designs(q, d).length]), u(3)), turn = Math.floor(u(4) * 4);
    // (There are more blocks of a size the more designs there are for it. A small building stands at the start of its side, so that four go round a court. Sides 0 and 1 face each other, and so do 2 and 3.)
    const lots = !shape ? [] : shape === "great" ? [{ side: turn, a0: OP_A0, a1: OP_A1, d: OP_A1 - OP_A0 }]
      : shape === "slab" ? [turn & 2, (turn & 2) + 1].map((side) => ({ side, a0: OP_A0, a1: OP_A1, d: OP_SLAB }))
      : [0, 1, 2, 3].filter((side) => calm ? side === turn : side !== turn || u(5) < 0.4).map((side) => ({ side, a0: OP_A0, a1: OP_A0 + OP_SMALL, d: OP_SMALL }));
    const [t0, t1] = OP_TOPS[d], main = Math.floor(u(6) * OP_TILES.length);
    const doors = lots.map((l, q) => {
      const v = (salt: number) => u(16 * q + salt + 20), own = q ? [] : placed.has(i) ? [placed.get(i)!.t] : OP_TYPES[shape!].filter((t) => t.fac?.includes(fac)), all = own.length ? own : designs(shape!, d), fresh = all.filter((t) => ![i, ...near(i)].some((j) => stand.get(j)?.has(t.type))), fits = (fresh.length ? fresh : all).filter((t) => !under.has(i) || own.length || level[i] + (t.floors?.[0] ?? 3) * OP_FLOOR <= under.get(i)!), types = fits.length ? fits : fresh.length ? fresh : all, T = types.length ? types.map((t, k): [OpType, number] => [t, (used[t.type] ?? 0) * (t.rare ? 2 : 1) + 6 * opHash(B, 16 * q + 400 + k)]).sort((a, b) => a[1] - b[1])[0][0] : null;   // (one of the least used)
      if (!T) throw new Error(`overposttown: no building type for a ${shape} lot in ${d} (${fac})`);
      used[T.type] = (used[T.type] ?? 0) + 1; (stand.get(i) ?? stand.set(i, new Set()).get(i)!).add(T.type);
      const top = own.length ? t0 + (t1 - t0) * v(1) : Math.min(under.get(i) ?? Infinity, t0 + (t1 - t0) * v(1) * (shape === "small" ? 0.6 : 1)), most = T.floors ?? [3, 40], floors = Math.round(Math.max(most[0], Math.min(most[1], (top - level[i]) / OP_FLOOR)));
      const wall = OP_TILES[(main + q * 3) % OP_TILES.length], accent = OP_TILES[(main + q * 3 + 2 + Math.floor(v(2) * 4)) % OP_TILES.length], door = opCm((l.a0 + l.a1) / 2);
      out.push({ k: "bldg", at: o, side: l.side, a0: opCm(l.a0), a1: opCm(l.a1), n0: opCm(OP_N), d: opCm(l.d), type: T.type, year: 1890 + Math.floor(v(3) * 130), floors, model: Math.floor(v(4) * 10000),
        mat: "tile", wall, trim: OP_CREAM, accent, roof: accent, door, flank: ["street", "street"], shop: d === "commercial" || d === "downtown" ? 1 + Math.floor(v(5) * 12) : 0, done: [] } as unknown as Recipe);
      return { side: l.side, a: door, n: opCm(OP_N), frame: OP_CREAM, panel: accent, half: 0.8, h: 2.6 };
    });
    count[shape ?? "hall"] = (count[shape ?? "hall"] ?? 0) + 1;
    out.unshift({ k: "scifiDeck", at: o, level: level[i], down: OP_LANES + level[i], look: Math.floor(u(7) * 10000), gaps: doors.map((q) => [q.side, opCm(q.a - 5), opCm(q.a + 5)]), doors: doors.map((q) => [q.side, q.a]), yard: null } as unknown as Recipe);
    rows.blocks[i] = out.map((r) => rowOf(r));
    made.push({ at: B.at, k: B.k, district: d, facility: fac, ...(B.park ? { park: true as const } : {}), ...(doors.length ? { doors } : {}) } as CityFileBlock);
  });
  // (Each ring is with a block that touches its junction, and so its height is from that block's deck.)
  for (const n of nodes) {
    if (n.control) continue;
    const i = blocks.findIndex((b) => Math.abs(b.k[0] * 60 + 39 - n.x) < 31 && Math.abs(b.k[1] * 60 + 39 - n.z) < 31);
    if (i >= 0) rows.blocks[i].push(["scifiRing", [blocks[i].k[0] * 60, blocks[i].k[1] * 60, 0], 0, n.x - blocks[i].k[0] * 60, n.z - blocks[i].k[1] * 60, -level[i], 9] as unknown as RecipeRow);
  }

  const T: CityFile = { ...F, name: "Overpost", style: "scifi", sea: null, nodes, streets, blocks: made, flown: { lanes: OP_LANES, grade: OP_GRADE, levels: level, hanging: [] } };
  delete (T as { freeway?: unknown }).freeway;
  const plan = new CityPlan(T.key, cityStyleOf(T), T.key, { ...T, contents: () => null }), [hx, hz] = blocks[hall].k;
  const site = siteLayout(plan, hx, hz) as DockLayout;
  rows.blocks[hall].push(["dock", [hx * 60, hz * 60, 0], 0, site, "industrial", 0] as unknown as RecipeRow);
  rows.blocks[hall][0][3 + FIELDS.scifiDeck.indexOf("yard")] = [site.side, 9, 31, site.edge];   // (its deck leaves out the dock's yard)
  // (The hall itself stands behind its yard, and has no door but the dock's.)
  rows.blocks[hall].push(rowOf({ k: "bldg", at: [hx * 60, hz * 60, 0], side: site.side, a0: opCm(OP_A0), a1: opCm(OP_A1), n0: opCm(OP_N), d: opCm(OP_A1 - OP_A0), type: "poSortingHall", year: 1903, floors: 31, model: 1, mat: "tile", wall: OP_TILES[0], trim: OP_CREAM,
    accent: OP_TILES[1], roof: OP_TILES[3], door: 30, flank: ["street", "street"], shop: 0, done: [] } as unknown as Recipe));
  const solid = townSolid(new CityPlan(T.key, cityStyleOf(T), T.key, { ...T, contents: () => rows }));
  // (A tube stop is where a ship can fly in and out as the tubes hang. The trades that a sky crane serves each have one: where they
  // have none, the tubes are laid again with the air clear along one of their sides.)
  const town = tubeTown(solid, OP_LANES, OP_SEED, made, level, rows.blocks), shut = new Map<number, FlownStand>(), craned = new Set<string>(CARGO.filter((c) => c.handling === "flatbed").flatMap((c) => [...c.from, ...c.to]).filter((f) => f.startsWith("po")));
  // (The town keeps the tubes it has, so that what was checked against them holds. ARGS=tubes lays them anew.)
  const kept = (globalThis as any).process.argv[2] === "tubes" ? null : fileOf(catalogue().find((c) => c.id === OP_ID)!).flown!.tubes;
  let tubes = kept ?? overpostTubes(town), stops: number[] = [], cranes: number[] = [], ramps: number[] = [];
  for (let round = 0; ; round++) {
    const L = new CityPlan(T.key, cityStyleOf(T), T.key, { ...T, flown: { ...T.flown!, tubes, hanging: tubeHanging(tubes, streets, nodes) }, contents: () => rows }), good = new Map<number, number>(), all = OP_SHIPS.flatMap((ship) => flownStands(L, ship).map((q) => ({ ...q, ship })));
    for (const q of all) if (q.rise && q.drop) good.set(q.d, (good.get(q.d) ?? 0) + 1);
    const deck = OP_SHIPS.flatMap((ship) => flownStands(L, ship, false).filter((q) => q.rise && q.drop)), decks = new Map<number, number>();
    for (const q of deck) decks.set(q.d, (decks.get(q.d) ?? 0) + 1);
    ramps = [...decks].filter(([, k]) => k === OP_SHIPS.length).map(([d]) => d).sort((a, b) => a - b);
    const free = new Map(all.filter((q) => q.ship === "box26" && good.get(q.d) === OP_SHIPS.length).map((q) => [q.d, !shipBlocked(L, q)]));
    stops = [...good].filter(([d]) => free.get(d)).map(([d]) => d).sort((a, b) => a - b);
    const open = new Set(all.filter((q) => stops.includes(q.d)).map((q) => q.block)), lift = all.filter((q) => craned.has(taken.get(q.block)!));
    cranes = [...new Set(lift.filter((q) => q.ship === "flatbed" && stops.includes(q.d) && !craneBlocked(L, q)).map((q) => q.d))].sort((a, b) => a - b);
    const served = new Set(lift.filter((q) => cranes.includes(q.d)).map((q) => q.block)), need = lift.filter((q) => !served.has(q.block)), had = shut.size;
    console.log(`tubes, round ${round}: ${tubes.length} of them, ${tubes.filter((t) => !t.post).length} for people; ${ramps.length} sides for a ramp; ${stops.length} tube stops at ${open.size} blocks (${OP_LEVELS.map(([l]) => `${[...open].filter((b) => level[b] === l).length} at ${l}`).join(", ")}); ${cranes.length} of them for a sky crane, at ${served.size} blocks, and ${new Set(need.map((q) => q.block)).size} of its trades' blocks have none`);
    for (const q of need) if (!shut.has(q.block)) shut.set(q.block, q);
    if (kept || shut.size === had || round > 6) break;
    tubes = overpostTubes({ ...town, room: standRoom(L, [...shut.values()]) });
  }
  const fronts = shopFronts(plan, solid);
  T.flown = { ...T.flown!, ramps, stops, fronts, cranes, tubes, hanging: tubeHanging(tubes, streets, nodes) };
  fs.writeFileSync(cityPath(T), cityFileText(T, ["// Overpost, a flown city (docs/long-day-cities.md). Written by tools/overposttown.ts."]));
  fs.writeFileSync(contentsPath(T), contentsFileText(T, rows));
  const tied = blocks.reduce((a, _, i) => a + ties(i), 0) / 2, pairs = blocks.reduce((a, _, i) => a + near(i).length, 0) / 2, have = new Set(taken.values());
  console.log(`Overpost: ${N} blocks (${Object.entries(count).map(([k, n]) => `${n} ${k}`).join(", ")}); levels ${OP_LEVELS.map(([l]) => `${l}: ${level.filter((x) => x === l).length}`).join(", ")}; ${tied} of ${pairs} neighbours level with each other; hall at ${hx},${hz}, its site ${siteLayout(plan, hx, hz).kind}; no ${trades.filter((f) => !have.has(f)).join(", ") || "trade missing"}\n  ${Object.entries(used).map(([t, n]) => `${t} ${n}`).join(", ")}`);
})();
