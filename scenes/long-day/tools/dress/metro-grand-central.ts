// Grand Central's dressing script (make dress CITY=metro-grand-central): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { frontPt } from "../../src/shapes.ts";

const D = await dresser("metro-grand-central");
const at = (r: Recipe) => r.at as [number, number, number];

// The sides of a rectangle that face a street, and the kerb doors and the blade signs' posts on them.
// (A side's corners run as facadeBox's do, and u along it from the first.)
type Door = { side: number; a: number; n: number; half: number; h: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [];
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, Math.round(u * 100) / 100); }
  };
  for (const q of kerbDoorsOf(b)) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}) };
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
const CANOPY_OUT = 1.2;   // m a station canopy stops short of its corners (src/city-metro/grand-central-dress.ts gctStation)
const station = D.blockAt(-321, 159)!;
if (!clockAt("station", station.x, station.z, 0)) throw new Error("a clock stands too near the station");

// ---- buildings ----------------------------------------------------------------------------------
const CANOPY = 4.6;   // half a hotel's canopy, at most (src/city-metro/grand-central-dress.ts GCT_AWN)
const canopies: [x: number, z: number, side: number, half: number][] = [];   // where one hangs over the pavement
{
  const old = station.recipes.filter((r) => r.k === "shop"), rects = old.map((r) => r.rect as number[]), r = old[0];
  const R = [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...rects.map((q) => q[i]))), [ox, oz] = at(r);
  r.rect = R; into(r, "gctStation", { rect: R, d: fronts(station, r, 0.7).d });
  station.recipes = station.recipes.filter((q) => q === r || !["shop", "bladeSigns"].includes(q.k));
  for (let side = 0; side < 4; side++) { const [[ax, az], [bx, bz]] = corner(R, side); canopies.push([ox + (ax + bx) / 2, oz + (az + bz) / 2, side, Math.hypot(bx - ax, bz - az) / 2 - CANOPY_OUT]); }
}
for (const b of D.blocks) {
  const salt = Math.round(b.x / 60) + 2 * Math.round(b.z / 60);
  // (A roof keeps its billboard where it is the Ryder's or Baton's; the rest make room for the copper.)
  b.recipes = b.recipes.filter((r) => r.k !== "antenna" && !(r.k === "billboard" && (r.ad as [string, number])[0] === "billboard"));
  const boards = b.recipes.filter((r) => r.k === "billboard").map((r) => r.r as number[]), under = (R: number[]) => boards.some((q) => Math.abs(q[0] - R[0]) < 5 && Math.abs(q[1] - R[1]) < 5 && Math.abs(q[2] - R[2]) < 5);
  if (boards.length && b.recipes.some((r) => r.k === "podiumTower")) b.recipes = b.recipes.filter((r) => r.k !== "billboard");
  // (A hotel's canopy is over its first door.)
  const hang = (r: Recipe, [side, u]: number[]) => { const [[ax, az], [bx, bz]] = corner(r.rect as number[], side), L = Math.hypot(bx - ax, bz - az), [ox, oz] = at(r); canopies.push([ox + ax + (bx - ax) * u / L, oz + az + (bz - az) * u / L, side, CANOPY]); };
  let i = 0;
  for (const r of b.recipes) {
    const v = ((salt + i) % 6 + 6) % 6;
    const R = r.rect as number[], [ox, oz] = r.rect ? at(r) : [0, 0], x = r.rect ? ox + (R[0] + R[2]) / 2 : 0, z = r.rect ? oz + (R[1] + R[3]) / 2 : 0;
    if (r.k === "shop") {
      const { f, d } = fronts(b, r, 0.5), clock = f.some((s) => f.includes((s + 1) % 4)) && !under(R) && clockAt("turret", x, z, 360);
      into(r, "gctShop", { rect: R, floors: r.floors, wall: r.wall, ...(r.tile !== undefined ? { tile: r.tile } : {}), f, ...(d ? { d } : {}), v, pic: ((salt * 3 + i) % 8 + 8) % 8, ...(clock ? { clock } : {}), ...(under(R) ? { low: true } : {}) }); i++;
    } else if (r.k === "court") {
      const { f, d } = fronts(b, r, 3); into(r, "gctCourt", { rect: R, wall: r.wall, floors: r.floors, side: r.side, tile: r.tile, f, ...(d ? { d } : {}), v }); i++;
    } else if (r.k === "podiumTower") {
      const { k: _k, at: _a, t: _t, s: _s, sign: _g, ...q } = r, F = fronts(b, r, 0.7), hotel = v % 2 === 0 && !!F.d, clock = r.floors !== undefined && clockAt("hotel", x, z, 420);
      into(r, "gctTower", { ...q, ...F, v, ...(hotel ? { hotel } : {}), ...(clock ? { clock } : {}) }); if (hotel) hang(r, F.d!); i++;
    }
  }
  for (let side = 0; side < 4; side++) {
    const row = b.recipes.filter((r) => r.k === "rowHouse" && r.side === side).sort((p, q) => (p.a0 as number) - (q.a0 as number));
    row.forEach((r, j) => into(r, "gctRow", { side, a0: r.a0, a1: r.a1, n0: r.n0, wall: r.wall, floors: r.floors, tile: r.tile, v: ((salt * 5 + side * 2 + j) % 12 + 12) % 12 }));
  }
}
// The doors stay where the stock walls had them: the piers are laid out round them, and each is
// listed as a placed door, as a row house's is, since the plinth would otherwise end the wall it is looked for
// in (tools/doorprobe.ts). The station's keep the height of the shops' doors they stand in place of.
for (const b of D.blocks) {
  if (!b.recipes.some((r) => /^gct(Shop|Court|Tower|Station)$/.test(r.k))) continue;
  const placed = new Set(b.recipes.filter((r) => r.k === "doorSpot").map((r) => r.side));
  for (const q of kerbDoorsOf(b)) if (q && !q.y && !placed.has(q.side)) D.addToBlock(b.id, "doorSpot", originOf(b), { side: q.side, a: q.a, n: q.n, ...(b === station ? { h: q.h } : {}) });
}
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
// A clock face in a junction of four arms here and there. Every tree stays but the odd one whose trunk stands in a canopy.
let faces = 0;
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity) && clockAt("dial", n.x, n.z, 360)) D.addToStreet(D.streets[n.arms[0].street].id, "gctDial", [n.x, n.z, 0], { v: faces++ % 3 });
let felled = 0;
D.edit((r, { street }) => {
  if (!street || r.k !== "tree") return;
  const t = r.t as [number, number], x = (r.at ? at(r)[0] : t[0] * 60) + (r.x as number), z = (r.at ? at(r)[1] : t[1] * 60) + (r.z as number);
  // (A canopy reaches 1.3 m out from its wall, and a trunk is about 0.2 m thick.)
  if (!canopies.some(([mx, mz, side, half]) => { const along = side % 2 ? Math.abs(z - mz) : Math.abs(x - mx), out = side === 0 ? z - mz : side === 1 ? x - mx : side === 2 ? mz - z : mx - x; return along < half + 0.2 && out > -0.2 && out < 1.5; })) return;
  felled++;
  return false;
});

console.log(`${felled} trees stood in a canopy; clocks: ${["tower", "hotel", "turret", "post", "dial"].map((k) => `${clocks.filter((c) => c[2] === k).length} ${k}`).join(", ")}`);
D.write();
