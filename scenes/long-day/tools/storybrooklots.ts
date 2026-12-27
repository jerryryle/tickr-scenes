// Names the building on every lot of Storybrook from its history (docs/histories/storybrook.md): it writes each
// block's `lots` and its centre piece (src/city-popup/popup-town.ts) into the town's contents file.
//   make storybrooklots
// Then redraft the facilities' doors and the pavements' furniture, and the tractors' turns
// (docs/long-day-cities.md, "Authoring").
import type { CityFileContents } from "../src/cityfile.ts";
import { fileOf } from "../src/cityplan.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { PT_BROOK_LINE } from "../src/city-popup/popup-brook.ts";
import { PT_BAND, PT_LOTS } from "../src_world/designs/themes/popup-town.ts";
import { KG_BAND } from "../src_world/designs/themes/popup-collage.ts";
import { BLOCK } from "../src/grid.ts";
import { mulberry32 } from "../src/rng.ts";
import { contentsFileText, contentsPath } from "./cityfiles.ts";

const slProc = (globalThis as any).process, slFs = slProc.getBuiltinModule("node:fs");
const slFile = fileOf(catalogue().find((c) => c.id === "popup-storybrook")!), slListed = JSON.parse(unpackWorld("contents", slFile.id)!) as CityFileContents;
const slKey = (kx: number, kz: number) => `${kx},${kz}`;

// The First Edition, the protected quarter: nine blocks of the north-western downtown.
const slFirst = (kx: number, kz: number) => kx >= -7 && kx <= -5 && kz >= -9 && kz <= -7;
// Its three lots that the third boom took, one in fifty: [block, half row, lot].
const SL_LATE: Record<string, [number, number]> = { "-7,-9": [0, 1], "-5,-7": [5, 0], "-6,-7": [3, 1] };

// The brook, block by block from the north. It bends west to turn the first wheels, then back east round the box works.
const SL_BROOK: Record<string, string> = {};
for (let kz = -12; kz <= 10; kz++) if (kz < -5 || kz > 1) SL_BROOK[slKey(10, kz)] = "brook-ns"; else if (kz > -5 && kz < 1) SL_BROOK[slKey(9, kz)] = "brook-ns";
Object.assign(SL_BROOK, { "10,-5": "brook-nw", "9,-5": "brook-se", "9,1": "brook-ne", "10,1": "brook-sw" });
// The village by the brook: its blocks with the mill's cottages of plain cream card.
const SL_COTTAGES = new Set(["10,-10", "10,-7", "9,-3", "9,-1", "9,0", "10,2", "10,5"]);

// The centre pieces of the paper engineers and the fan theatres, far enough apart that two are never seen together.
const SL_CENTRES: Record<string, string[]> = {
  castle: ["-4,-7", "3,-10", "-4,3", "7,6", "0,-1", "-9,8", "7,-4"],
  fan: ["-7,-6", "4,-9", "-3,3", "5,7", "5,-11", "-8,3", "-5,5", "4,-4", "-9,-3"],
  honeycomb: ["-4,-9", "2,-9", "-4,5", "8,7", "-2,-6", "0,-9", "-6,0", "3,9", "6,0", "-2,8"],
  slots: ["-9,-11", "-7,-1", "8,-5", "11,-3", "11,4", "2,10", "-10,10", "8,10", "11,6", "-9,-10"],
};
const slCentres = new Map(Object.entries(SL_CENTRES).flatMap(([c, l]) => l.map((k) => [k, c] as const)));

// The types on each zone's lots, as shares of them: the history's booms worked out, with each boom's share divided
// between the types of its years. The First Edition takes none of these.
type SlShares = [string, number][];
const SL_ROWS: Record<string, SlShares> = {
  residential: [["s", 0.79], ["p", 0.10], ["r", 0.04], ["n", 0.07]],
  commercial: [["s", 0.60], ["q", 0.05], ["p", 0.05], ["f", 0.08], ["t", 0.07], ["w", 0.05], ["n", 0.10]],
  downtown: [["s", 0.50], ["q", 0.07], ["p", 0.05], ["f", 0.07], ["t", 0.07], ["w", 0.06], ["n", 0.18]],
  industrial: [["s", 0.34], ["e", 0.28], ["u", 0.16], ["l", 0.14], ["p", 0.08]],
};
const SL_CORNERS: Record<string, SlShares> = {
  residential: [["k", 0.88], ["p", 0.06], ["n", 0.03], ["h", 0.03]],
  commercial: [["k", 0.70], ["f", 0.07], ["t", 0.07], ["w", 0.05], ["h", 0.06], ["n", 0.05]],
  downtown: [["k", 0.52], ["t", 0.08], ["w", 0.08], ["h", 0.18], ["n", 0.14]],
  industrial: [["k", 0.52], ["u", 0.40], ["h", 0.08]],
};
// The types that take a whole half row, since their fronts are wide.
const SL_WIDE = "eul";

const slCount = new Map<string, number>(), slTally = (t: string) => slCount.set(t, (slCount.get(t) ?? 0) + 1);
const slBand = (c: string | null) => Math.max(4.5, c ? (PT_BAND[c] ?? (KG_BAND as Record<string, number>)[c] ?? 0) : 0);
// A bag of types in their shares, shuffled: a zone draws its lots from it, so that the shares hold over the zone and a
// type's lots spread over it.
function slBag(shares: SlShares, r: () => number) {
  let bag: string[] = [];
  return () => {
    if (!bag.length) { bag = shares.flatMap(([k, s]) => Array<string>(Math.round(s * 100)).fill(k)); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } }
    return bag.pop()!;
  };
}
const slR = mulberry32(slFile.key ^ 0x1857), slRow = Object.fromEntries(Object.entries(SL_ROWS).map(([d, s]) => [d, slBag(s, slR)])), slCorner = Object.fromEntries(Object.entries(SL_CORNERS).map(([d, s]) => [d, slBag(s, slR)]));
const slBlocks: CityFileContents["blocks"] = { ...slListed.blocks };
let slDone = 0;
slFile.blocks.forEach((L, i) => {
  const rows = slListed.blocks[i] ?? [], n = rows.findIndex((r) => r[0] === "ppBlock"); if (n < 0) return;
  const [kx, kz] = L.k as [number, number], k = slKey(kx, kz), R = recipeOf(rows[n]), brook = SL_BROOK[k] ?? null, d = L.district!, first = slFirst(kx, kz);
  // (Its centre: the brook, or the piece listed for it, or the one it has. The First Edition stands on lawn, and
  // schools are not built among the works.)
  const was = (R.centre ?? null) as string | null, old = was && was in PT_BAND ? null : was;
  const centre = brook ?? (first ? null : slCentres.get(k) ?? (d === "industrial" && old === "school" ? null : old));
  if (centre === "park") return;   // (a park of trees round a pond, in any zone)
  const two = (12.6 - slBand(centre)) / 2 >= 3.6;   // (two lots to a half row, each at least 3.6 m wide)
  let lots: string;
  if (d === "park") {
    if (!brook) return;
    lots = `${Array(8).fill(two ? "gg" : "g").join(",")}|____|_`;
  } else if (first) {
    // (Shops and houses in turn along each front, a shop more often than not on the larger lot by the corner.)
    const half = Array.from({ length: 8 }, (): string => slR() < 0.5 ? "pq" : slR() < 0.5 ? "pp" : "qp"), late = SL_LATE[k];
    if (late) half[late[0]] = late[1] ? half[late[0]][0] + "s" : "s" + half[late[0]][1];
    lots = `${half.join(",")}|${slR() < 0.5 ? "qppq" : "pqqp"}|pp_p`;
  } else {
    const row = slRow[d], half: string[] = [];
    while (half.length < 8) {
      const a = row();
      if (SL_WIDE.includes(a) || !two) { half.push(a); continue; }
      let b = row(); for (let q = 0; q < 4 && (SL_WIDE.includes(b) || (b === a && a !== "s")); q++) b = "s";
      half.push(a + b);
    }
    if (SL_COTTAGES.has(k)) { half[1] = half[1].length > 1 ? "cc" : "c"; half[4] = half[4].length > 1 ? "cs" : "c"; }
    const corners = Array.from({ length: 4 }, () => slCorner[d]());
    if (R.corners === "fire") corners[Math.max(0, corners.indexOf("k"))] = "K";
    lots = `${half.join(",")}|${corners.join("")}|${brook ? (SL_COTTAGES.has(k) ? "c" : "_") : d === "industrial" ? "s__" : "s"}`;
  }
  const next = { ...R, lots } as Recipe; if (centre) next.centre = centre; else delete next.centre;
  if (d === "park") next.corners = 1;
  slBlocks[i] = rows.map((q, j) => (j === n ? rowOf(next) : q)); slDone++;
  const [half, corners] = lots.split("|"); for (const q of half.replace(/,/g, "") + corners) if (PT_LOTS[q]) slTally(PT_LOTS[q]);
  if (centre) slTally(`(centre) ${centre}`);
});
// (No tree of the outskirts stands in the brook, which wanders up to 6 m east of its line there: popup-brook.ts ptBrookCell.)
const slClear = slListed.outskirts.filter((r) => { const q = recipeOf(r) as unknown as { x?: number; t?: number[] }, x = (q.t?.[0] ?? 0) * BLOCK + (q.x ?? 0); return !(x > PT_BROOK_LINE.x - 5 && x < PT_BROOK_LINE.x + 11); });
slFs.writeFileSync(contentsPath(slFile), contentsFileText(slFile, { blocks: slBlocks, streets: slListed.streets, outskirts: slClear }));
console.log(`${slFile.id}: ${slDone} blocks named; ${slListed.outskirts.length - slClear.length} trees taken from the brook (${contentsPath(slFile)})`);
console.log([...slCount].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
