// Grand Central's dressing script (make dress CITY=metro-grand-central): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { frontPt } from "../../src/shapes.ts";
import { historyOf, streetBlock } from "../streethistory.ts";

const D = await dresser("metro-grand-central");
const at = (r: Recipe) => r.at as [number, number, number];

// The sides of a rectangle that face a street, and the kerb doors on them.
// (A side's corners run as facadeBox's do, and u along it from the first.)
type Door = { side: number; a: number; n: number; half: number; h: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [];
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, Math.round(u * 100) / 100); }
  };
  for (const q of kerbDoorsOf(b)) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  return { f, ...(d.length ? { d } : {}) };
}
// (A grid block's recipes stand in its tile's frame.)
const originOf = (b: DressBlock): [number, number, number] => [Math.floor(b.x / 60) * 60, Math.floor(b.z / 60) * 60, 0];
const into = (r: Recipe, k: string, fields: Record<string, unknown>) => { for (const q of Object.keys(r)) if (q !== "at" && q !== "t") delete r[q]; Object.assign(r, { k, ...fields }); };

// ---- landmarks and clocks -----------------------------------------------------------------------
// Where the town's clocks stand. A clock is the town's sign, so there are few: each is 180 m or more from every other, and
// `own` metres or more from the others of its kind.
const clocks: [x: number, z: number, kind: string][] = [];
function clockAt(kind: string, x: number, z: number, own: number) {
  if (clocks.some(([p, q, k]) => Math.hypot(p - x, q - z) < (k === kind ? own : 180))) return false;
  clocks.push([x, z, kind]);
  return true;
}
// What stands astride the streets: three clock towers and three locomotives, each in its own colour. The streets
// are in order of how often the director's own cameras, recorded over twelve visits, had a landmark there in the
// picture. Two of a kind stand 420 m or more apart and never on one line of streets, and any two 200 m or more.
const GATES: number[] = [1041, 195, 330, 1085, 263, 1108, 518, 332, 1103, 143, 384, 85, 1058, 1089, 999, 324];   // (street ids)
const gates: { x: number; z: number; kind: number }[] = [];
for (const id of GATES) {
  const st = D.streets[id], [x, z] = D.onStreet(id, st.len / 2), n = [0, 1].map((k) => gates.filter((g) => g.kind === k).length);
  if (gates.some((g) => Math.hypot(g.x - x, g.z - z) < 200)) continue;
  const kind = (n[0] <= n[1] ? [0, 1] : [1, 0]).find((k) => n[k] < 3 && gates.every((g) => g.kind !== k || Math.hypot(g.x - x, g.z - z) >= 420 && Math.abs(g.x - x) > 30 && Math.abs(g.z - z) > 30));
  if (kind === undefined) continue;
  D.cap = Infinity;
  const G = D.gantry(id, st.len / 2, { r: 0.75, reach: 14, over: ["tree", "lamp"] });
  D.cap = 12_000;
  if (!G) throw new Error(`no room for a landmark on street ${id}`);
  D.addToStreet(id, "gctGate", G.at, { half: G.half, v: n[kind], kind });
  gates.push({ x, z, kind });
  if (!kind) clockAt("tower", x, z, 0);
}
console.log("landmarks:", gates.map((g) => `${g.kind ? "locomotive" : "clock tower"} at ${Math.round(g.x)}, ${Math.round(g.z)}`).join("; "));

// ---- the station --------------------------------------------------------------------------------
// The grand station fills a whole block, which 21 of 40 visits drove past, across the street from a park. It stands
// in place of the four shops there, and takes its deliveries at the kerb as they did.
const station = D.blockAt(-321, 159)!;
if (!clockAt("station", station.x, station.z, 0)) throw new Error("a clock stands too near the station");

// ---- buildings ----------------------------------------------------------------------------------
{
  const old = station.recipes.filter((r) => r.k === "shop"), rects = old.map((r) => r.rect as number[]), r = old[0];
  const R = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...rects.map((q) => q[i])));
  r.rect = R; into(r, "gctStation", { rect: R, d: fronts(station, r, 0.7).d });
  station.recipes = station.recipes.filter((q) => q === r || !["shop", "bladeSigns"].includes(q.k));
}
// (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the copper.)
for (const b of D.blocks) b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
// The houses, shops and offices are those of the streets' history, put up here so that what stands on the streets is placed among them. make streets
// ARGS=metro-grand-central comes after this: it puts up the same ones and hangs their canopies, signs and clocks.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes, ["gctStation"])) { const [ox, oz] = originOf(b); b.recipes = [...historyOf(D.plan, b.b).map((r) => ({ ...r, at: [ox, oz, 0] as [number, number, number] })), ...b.recipes.filter((r) => r.k === "bladeSigns")]; }
// The station's doors stay where the shops in its place had them, and keep their height.
for (const q of kerbDoorsOf(station)) if (q && !q.y) D.addToBlock(station.id, "doorSpot", originOf(station), { side: q.side, a: q.a, n: q.n, h: q.h });
D.rebuilt();
// A clock on a post or a little shunting engine on a lawn here and there, turned a little so that the road sees its
// face as it comes up to it.
const engines: [number, number][] = [];
for (const b of D.blocks) for (const f of D.faces(b.id)) for (const st of D.strips(f, { depth: 3.6, min: 7, from: 0.6 })) {
  const [x, z, rot] = st.at, engine = engines.length < clocks.filter((c) => c[2] === "post").length && !engines.some(([p, q]) => Math.hypot(p - x, q - z) < 300);
  if (!engine && !clockAt("post", x, z, 360)) continue;
  if (engine) engines.push([x, z]);
  D.addToBlock(b.id, "gctProp", [x, z, rot + 0.45], { v: engine ? 1 : 0 });
}

// ---- streets ------------------------------------------------------------------------------------
// A clock face in a junction of four arms here and there.
let faces = 0;
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity) && clockAt("dial", n.x, n.z, 360)) D.addToStreet(D.streets[n.arms[0].street].id, "gctDial", [n.x, n.z, 0], { v: faces++ % 3 });
console.log(`clocks: ${["tower", "post", "dial"].map((k) => `${clocks.filter((c) => c[2] === k).length} ${k}`).join(", ")}`);
D.write();
