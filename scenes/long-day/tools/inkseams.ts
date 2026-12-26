// This tool lengthened Inkwell's three seams (docs/histories/inkwell.md) and named its streets, once: the diagonal
// streets run on from junction to junction across the town, the corners they cut off join the blocks beside them, and
// everything that touches a changed street or block is drawn afresh by the rules.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFile, CityFileBlock, CityFileContents, CityFileStreet } from "../src/cityfile.ts";
import { CityGraph, inPoly } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { insidePoint } from "../src/cityfile.ts";
import { rowOf } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { RENTAL_LOTS } from "../src/facilities.ts";
import { presetJunctionPosts } from "../src/signals.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { cityContentsOf, cityFileOfPlan, cityFileText, cityPath, cityProblems, contentsFileText, contentsPath } from "./cityfiles.ts";

const iqFs = (globalThis as any).process.getBuiltinModule("node:fs");
const iqOld = fileOf(catalogue().find((c) => c.id === "sketch-inkwell")!), iqListed = JSON.parse(unpackWorld("contents", iqOld.id)!) as CityFileContents;
const IQ_SEAMS: [string, number[]][] = [
  ["Diagonal St", [93, 96]], ["Diagonal St", [187, 209, 234, 257, 279, 302, 325, 20, 365, 385, 406, 428, 450, 41, 47]],
  ["Shaft Ave", [97, 100, 131, 147, 168, 189, 211, 236]], ["Shaft Ave", [326, 347, 367]],
  ["Shepherd Ave", [92, 126, 143, 162, 183, 205, 230, 255, 276, 297, 321, 343]], ["Shepherd Ave", [446, 471, 493, 512, 56, 64, 571]]];
// The streets from west to east are named for materials, tools and paper, and the avenues for people, trades and places.
const IQ_NAMES: Record<string, string> = {
  "37th St": "Plumbago St", "38th St": "Boxwood St", "39th St": "Graver St", "40th St": "Burin St", "41st St": "Proof St", "42nd St": "Vellum St", "43rd St": "Deckle St", "44th St": "Pithead St",
  "45th St": "Foolscap Lane", "46th St": "Lampblack Lane", "47th St": "Rag Lane", "48th St": "Oak Gall Lane", "1st St": "Nib St", "2nd St": "Quill Row", "3rd St": "Heap St", "4th St": "Pencil Lane", "5th St": "Crosshatch Close",
  "6th St": "Serif St", "7th St": "Caption St", "8th St": "Panel St", "9th St": "Gutter Lane", "10th St": "Blotter St", "11th St": "Tracing Row", "12th St": "Eraser Row", "13th St": "Endpaper St",
  "Mission Ave": "Chapel Ave", "Valencia Ave": "Engraver Ave", "Folsom Ave": "Cutter Ave", "Harrison Ave": "Gouge Ave", "Bryant Ave": "Press Ave", "Fillmore Ave": "Library Ave", "Octavia Ave": "Fair Copy Ave",
  "Oak Ave": "Gazette Ave", "Maple Ave": "Sunday Ave", "Pine Ave": "Lantern Ave", "Cedar Ave": "Winder Ave", "Birch Ave": "Candle Ave", "Walnut Ave": "Penmaker Ave", "Elm Ave": "Inkmaker Ave", "Spruce Ave": "Treadle Ave",
  "Ash Ave": "Rotary Ave", "Willow Ave": "Newsprint Ave", "Pennsylvania Ave": "Shaft Ave", "Bay Ave": "Shepherd Ave" };
const IQ_TWICE: Record<string, [string, string]> = { "Laurel Ave": ["Margin Ave", "Bale Ave"], "Juniper Ave": ["Easel Ave", "Stylus Ave"], "Market Ave": ["Charcoal Ave", "Pencil Mill Ave"] };   // (a name the town had in the west and in the east)

interface IqBlock { L: CityFileBlock; from: number; fresh: boolean }   // (`from`: its place among the old file's blocks)
const iqNode = new Map(iqOld.nodes.map((n) => [n.id, n])), iqTouched = new Set<number>();
let iqStreets: CityFileStreet[] = iqOld.streets.map((s) => {
  const x = (iqNode.get(s.a)!.x + iqNode.get(s.b)!.x) / 2, name = s.name && (IQ_TWICE[s.name]?.[x < 0 ? 0 : 1] ?? IQ_NAMES[s.name] ?? s.name);
  return name ? { ...s, name } : s;
});
{ const at = (a: number, b: number) => iqStreets.find((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a));   // (the spokes of the circle on the shaft's line are part of its street)
  for (const [a, b] of [[236, 587], [583, 281]]) at(a, b)!.name = "Shaft Ave"; }
let iqId = Math.max(...iqStreets.map((s) => s.id)) + 1; const iqNew = new Set<number>();
for (const [name, line] of IQ_SEAMS) for (let i = 0; i + 1 < line.length; i++) { iqStreets.push({ id: iqId, a: line[i], b: line[i + 1], name }); iqNew.add(iqId++); iqTouched.add(line[i]).add(line[i + 1]); }
// A street graph of these streets, with no labels on its blocks.
function iqGraph(streets: CityFileStreet[]) {
  const G = new CityGraph(), at = new Map<number, number>(), ids = streets.map((s) => s.id);
  for (const n of iqOld.nodes) at.set(n.id, G.addNode(n.x, n.z, n.k[0], n.k[1], 0));
  for (const s of streets) G.addStreet(at.get(s.a)!, at.get(s.b)!, { name: s.name ?? "", half: s.half ?? 9, kerb: s.kerb ?? 3, inCity: !s.outside, oneway: !!s.oneway, ring: !!s.ring, tags: {} });
  G.finish();
  return { G, ids };
}
const iqWas = iqGraph(iqOld.streets).G, iqLabel = new Map<number, number>(); iqOld.blocks.forEach((L, i) => iqLabel.set(iqWas.blockAt(L.at[0], L.at[1])!.id, i));
const iqPark = (L: CityFileBlock) => !!L.park || L.district === "park";
const iqKeep = (i: number) => (iqListed.blocks[i] ?? []).some((r) => ["plaza", "dock", "skTower"].includes(r[0] as string)) || RENTAL_LOTS.includes(iqOld.blocks[i].facility!);
// Each block's label: the old block's that its middle was in.
let iqKey = 3000;
function iqBlocks(G: CityGraph): IqBlock[] {
  const used = new Set<number>(), out: IqBlock[] = [];
  const list = [...G.blocks].sort((a, b) => b.area - a.area);
  const fromOf = (B: CBlock) => { const p = insidePoint(B.poly, B.cx, B.cz); const O = iqWas.blockAt(p[0], p[1]); return O ? iqLabel.get(O.id)! : -1; };
  for (const B of list) {
    const inside = iqOld.blocks.findIndex((L, i) => !used.has(i) && inPoly(B.poly, L.at[0], L.at[1])), from = inside >= 0 ? inside : fromOf(B);
    if (from < 0) throw new Error(`no old block round ${B.cx.toFixed(0)}, ${B.cz.toFixed(0)}`);
    const L = iqOld.blocks[from], same = inside >= 0 && Math.abs(iqWas.blockAt(L.at[0], L.at[1])!.area - B.area) < 1;
    if (same) { used.add(from); out.push({ L, from, fresh: false }); continue; }
    const { doors: _d, lots: _l, ...rest } = L, p = insidePoint(B.poly, B.cx, B.cz), first = !used.has(from); used.add(from);
    out.push({ L: { ...rest, at: [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100], k: first ? L.k : [L.k[0], iqKey++] }, from, fresh: true });
  }
  return out;
}
// The corners the seams cut off, joined one by one, the smallest first, to a block beside them by taking the street between away.
const IQ_SMALL = 1250, IQ_MOST = 5600;
for (let round = 0; round < 200; round++) {
  const { G, ids } = iqGraph(iqStreets), B0 = [...G.blocks].filter((B) => B.area < IQ_SMALL).sort((a, b) => a.area - b.area);
  const oldOf = (B: CBlock) => iqOld.blocks.map((L, i) => i).filter((i) => inPoly(B.poly, iqOld.blocks[i].at[0], iqOld.blocks[i].at[1]));
  let cut = -1;
  for (const B of B0) {
    if (!B.faces.some((f) => iqNew.has(ids[f >> 1]))) continue;
    const p = insidePoint(B.poly, B.cx, B.cz), own = iqOld.blocks[iqLabel.get(iqWas.blockAt(p[0], p[1])!.id)!];
    if (iqPark(own) && B.area > 600) continue;   // (a park the seam runs through stays a park on both sides of it)
    let best = Infinity;
    for (const f of B.faces) {
      const s = iqStreets.find((q) => q.id === ids[f >> 1])!, st = G.streets[f >> 1], N = G.blocks[G.faceBlock[f ^ 1]];
      if (!N || iqNew.has(s.id) || s.outside || s.ring || /Shaft|Diagonal|Shepherd|Circle/.test(s.name ?? "") || N === B) continue;
      if ([st.n0, st.n1].some((n) => G.nodes[n].arms.length < 4)) continue;
      const held = oldOf(N); if (held.some((i) => iqPark(iqOld.blocks[i]) || iqKeep(i) || iqOld.blocks[i].outside || iqOld.blocks[i].water) || B.area + N.area > IQ_MOST) continue;
      // (Rather with its own kind, and rather with a small block.)
      const cost = N.area + (held.length && iqOld.blocks[held[0]].district === own.district ? 0 : 900) + (N.faces.some((q) => iqNew.has(ids[q >> 1])) ? 400 : 0) - 700 * Math.max(G.nodes[st.n0].arms.length, G.nodes[st.n1].arms.length);
      if (cost < best) { best = cost; cut = s.id; }
    }
    if (cut >= 0) break;
  }
  if (cut < 0) break;
  const s = iqStreets.find((q) => q.id === cut)!; iqTouched.add(s.a).add(s.b); iqStreets = iqStreets.filter((q) => q.id !== cut);
}
const iqG = iqGraph(iqStreets).G, iqList = iqBlocks(iqG).sort((a, b) => a.from - b.from || a.L.k[1] - b.L.k[1]);
for (const q of iqList) if (q.fresh && RENTAL_LOTS.includes(q.L.facility!)) q.L.facility = "skBindery";   // (a yard of trucks needs its square lot)
const iqChanged = (s: CityFileStreet) => iqNew.has(s.id) || iqTouched.has(s.a) || iqTouched.has(s.b);
const iqF: CityFile = { ...iqOld, contents: () => null, streets: iqStreets, blocks: iqList.map((q) => q.L),
  nodes: iqOld.nodes.map((n, i) => (iqTouched.has(n.id) ? { id: n.id, x: n.x, z: n.z, k: n.k, ...(iqG.nodes[i].arms.length < 3 ? { control: "none" as const } : {}) } : n)) };
const iqPlan = new CityPlan(iqF.key, cityStyleOf(iqF), iqF.key, iqF);
{ const k = iqList.findIndex((q) => (iqListed.blocks[q.from] ?? []).some((r) => r[0] === "plaza")); iqPlan.listedPlaza = iqPlan.graph.blockAt(iqList[k].L.at[0], iqList[k].L.at[1])!.id; }
// (The changed junctions' poles are placed by the rules, and the changed streets' furniture too.)
{
  const kept = <T,>(of: (n: CityFile["nodes"][number]) => T) => new Map(iqF.nodes.flatMap((n, i): [number, T][] => (iqTouched.has(n.id) ? [] : [[i, of(n)]])));
  presetJunctionPosts(iqPlan.graph, kept((n) => (n.poles ?? []).map(([i, px, pz, h, toCentre]) => ({ i, px, pz, h, toCentre }))), kept((n) => new Map((n.stops ?? []).map(([a, x, z]) => [a, [x, z] as [number, number]]))));
  iqPlan.full!.streets = iqStreets.map((s) => (iqChanged(s) ? undefined : s)) as CityFileStreet[];
}
const iqProblems = cityProblems(iqPlan); console.log(`problems: ${iqProblems.join("; ") || "none"}`);
const iqCut = iqOld.streets.filter((s) => !iqStreets.some((q) => q.id === s.id));
console.log(`${iqNew.size} streets added, ${iqCut.length} taken away, ${iqOld.blocks.length} blocks became ${iqList.length}, ${iqList.filter((q) => q.fresh).length} of them changed, the smallest ${Math.min(...iqG.blocks.map((B) => B.area)).toFixed(0)} m2, the largest changed ${Math.max(...iqList.filter((q) => q.fresh).map((q) => iqG.blockAt(q.L.at[0], q.L.at[1])!.area)).toFixed(0)} m2`);
const iqArms = new Map<number, number>(); for (const n of iqG.nodes) iqArms.set(n.arms.length, (iqArms.get(n.arms.length) ?? 0) + 1); console.log("junctions by arms:", [...iqArms].sort((a, b) => a[0] - b[0]).map(([k, n]) => `${k}: ${n}`).join(", "));
if ((globalThis as any).process.argv.includes("--write") && !iqProblems.length) {
  const made = cityFileOfPlan(iqPlan, iqOld.id, iqOld.name), rules = cityContentsOf(iqPlan);
  const file: CityFile = { ...iqOld, streets: iqStreets.map((s, i) => (iqChanged(s) ? { ...made.streets[i], id: s.id, a: s.a, b: s.b } : s)), nodes: iqF.nodes.map((n, i) => (iqTouched.has(n.id) ? { ...made.nodes[i], id: n.id, noTractor: undefined } : n)),
    blocks: iqList.map((q) => (q.fresh ? made.blocks[iqPlan.graph.blockAt(q.L.at[0], q.L.at[1])!.id] : q.L)) };
  const blocks: CityFileContents["blocks"] = {}, streets: CityFileContents["streets"] = {};
  iqList.forEach((q, i) => { const B = iqPlan.graph.blockAt(q.L.at[0], q.L.at[1])!, rows = q.fresh ? (rules.blocks.get(B.id) ?? []).map(rowOf) : iqListed.blocks[q.from]; if (rows?.length) blocks[i] = rows; });
  iqStreets.forEach((s, i) => { const rows = iqChanged(s) ? (rules.streets.get(i) ?? []).map(rowOf) : iqListed.streets[s.id]; if (rows?.length) streets[s.id] = rows; });
  const head = iqFs.readFileSync(cityPath(iqOld), "utf8").split("\nimport ")[0].split("\n");
  iqFs.writeFileSync(cityPath(iqOld), cityFileText(JSON.parse(JSON.stringify(file)), head)); iqFs.writeFileSync(contentsPath(iqOld), contentsFileText(iqOld, { blocks, streets, outskirts: iqListed.outskirts }));
  console.log("written");
}
