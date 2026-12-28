// This tool gives a catalogue city's houses their paths to the pavement (housePath recipes, drawn by
// src/housepath.ts): it writes them afresh into the city's contents file and changes nothing else
// there but the trees named below.
// A lot's house has a straight path across its front garden. A hill house has the cheapest line from
// either of its doors (src/city.ts DRAW.hillHouse) to a pavement of its block, clear of every house,
// lot, rock, tree and other path: a climb costs more than level ground, so the line winds where the
// hill is steep. It may end at another hill house's path instead, which the two then share. The
// houses nearest a pavement are routed first. A house with no clear line may fell the trees on it,
// and one behind a closed row of lots passes between their buildings, at the row's end if need be. A hill house no new path reaches
// keeps the one it has from its door, if any, and is reported.
//   make housepaths [ARGS="<city id> ..."]
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import { inPoly, polyDist } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { lotFace } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe, RecipeRow } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { buildingQuad } from "./hilltown.ts";
import { contentsFileText, contentsPath } from "./cityfiles.ts";
import { BAY } from "../src/facade.ts";
import { PATH_HALF, pathSegDist } from "../src/housepath.ts";
import { frameApply } from "../src/placed.ts";

type HpPt = [number, number];
// The router's grid (m), how far round a house it looks, and how far when that finds nothing, the gap a path keeps beside it, the straight
// run out of a door and into a pavement, how far off the uphill door it starts (clear of the stone
// course round the house, DRAW.hillHouse), and what a metre costs on a slope (1 + climb * grade^2).
const HOUSE_PATH = { cell: 0.75, reach: 45, far: 130, gap: 0.4, stub: 1.2, course: 0.13, climb: 14, round: 1.6 };
const hpCm = (v: number) => Math.round(v * 100) / 100;
// The middle of a wall's door, along the wall from its first corner: facadeBox puts it in this bay.
const hpDoor = (w: number) => { const n = Math.max(1, Math.round(w / BAY)); return w * (Math.floor(n / 2) + 0.5) / n; };
const hpAt = (r: Recipe): HpPt => { const a = r.at ?? [0, 0, 0]; return frameApply({ ox: a[0], oz: a[1], rot: a[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0) as HpPt; };
const isTree = (r: Recipe) => r.k === "tree" || r.k === "conifer";

function housePaths(P: CityPlan, B: CBlock, rows: Recipe[], had: Recipe[]): { rows: Recipe[]; paths: number; felled: number; bare: string[] } {
  const G = P.graph, gr = P.ground, H = HOUSE_PATH, out: Recipe[] = [], lines: HpPt[][] = [], shared: HpPt[] = [], fell = new Set<Recipe>(), bare: string[] = [];
  const onLine = (p: HpPt, L: HpPt[], d: number) => L.some((b, i) => i > 0 && pathSegDist(p[0], p[1], L[i - 1][0], L[i - 1][1], b[0], b[1]) < d);
  const set = (L: HpPt[]) => {
    const o = L[0].map(hpCm) as HpPt;
    lines.push(L); out.push({ k: "housePath", at: [o[0], o[1], 0], pts: L.map(([x, z]) => [hpCm(x - o[0]), hpCm(z - o[1])]) });
    for (const t of rows) if (isTree(t) && onLine(hpAt(t), L, PATH_HALF + 0.3)) fell.add(t);
  };
  for (const r of rows) {
    if (r.k !== "lotBuilding" || r.use !== "house" || !r.at) continue;
    const [x0, z0, x1] = r.rect as number[], x = x1 - hpDoor(x1 - x0), fr = { ox: r.at[0], oz: r.at[1], rot: r.at[2] };
    set([frameApply(fr, x, z0) as HpPt, frameApply(fr, x, 0) as HpPt]);
  }
  // (A stepped row's houses have steps of their own to the pavement, and stand in the way of the rest.)
  const stepped = rows.filter((r) => r.k === "hillHouse" && typeof r.stoop === "number");
  const houses = rows.filter((r) => r.k === "hillHouse" && typeof r.stoop !== "number").map((r) => {
    const at = r.at!, fr = { ox: at[0], oz: at[1], rot: at[2] }, [x0, z0, x1, z1] = r.rect as number[], w = (x: number, z: number) => frameApply(fr, x, z) as HpPt;
    // (Its own door is on its uphill back, and its walk-out storey's on its front.)
    const up = x0 + hpDoor(x1 - x0), down = x1 - hpDoor(x1 - x0), doors: HpPt[][] = [[w(up, z1 + H.course), w(up, z1 + H.stub)]];
    if ((r.plinth as number) >= 2.7) doors.push([w(down, z0), w(down, z0 - H.stub)]);
    return { r, q: [w(x0, z0), w(x1, z0), w(x1, z1), w(x0, z1)], doors, at };
  });
  if (!houses.length) return { rows: [...rows.filter((r) => !fell.has(r)), ...out], paths: out.length, felled: fell.size, bare };
  const near = PATH_HALF + H.gap, solid: HpPt[][] = [...houses.map((h) => h.q), ...stepped.map((r) => { const [x0, z0, x1, z1] = r.rect as number[]; return ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as HpPt[]).map(([x, z]) => frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, x, z) as HpPt); })], tight = [...solid];
  for (const l of P.fileLots(B.id) ?? []) { const f = lotFace(l); solid.push(([[l.a0, 0], [l.a1, 0], [l.a1, l.depth], [l.a0, l.depth]] as HpPt[]).map(([a, n]) => { const p = G.facePt(f, a, n); return [p.x, p.z] as HpPt; })); }
  // (Behind a row of lots with no gap between them: a way between their buildings.)
  for (const r of rows) { const q = buildingQuad(r); if (q) tight.push(q); }
  const trees = rows.filter(isTree).map((r) => [...hpAt(r), near + 0.2]), round = rows.filter((r) => r.k === "rock" || r.k === "vicKeep" || r.k === "waterTower").map((r) => [...hpAt(r), near + ((r.r as number | undefined) ?? 5)]);
  // Where a path may end: on each face's pavement back, every 1.5 m.
  const ends: { p: HpPt; q: HpPt }[] = [];
  for (const f of B.faces) for (let a = G.faceA0(f) + 2; a <= G.faceA1(f) - 2; a += 1.5) { const p = G.facePt(f, a, 0), x = p.x, z = p.z, q = G.facePt(f, a, H.stub); ends.push({ p: [x, z], q: [q.x, q.z] }); }
  const route = (h: typeof houses[number], axes: boolean, walls = solid, look = H.reach): HpPt[] | null => {
    const [cx, cz] = [h.at[0], h.at[1]], N = Math.ceil(look / H.cell), W = 2 * N + 1, seen = new Int8Array(W * W), far = (q: HpPt[]) => Math.hypot(q[0][0] - cx, q[0][1] - cz) > look + 40;
    const S = walls.filter((q) => !far(q)), R = [...round, ...(axes ? [] : trees)].filter((t) => Math.hypot(t[0] - cx, t[1] - cz) < look + 8), L = lines.filter((q) => !far(q));
    const clear = (x: number, z: number) => inPoly(B.poly, x, z) && !S.some((q) => inPoly(q, x, z) || polyDist(q, x, z) < near) && !R.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2]) && !L.some((q) => onLine([x, z], q, 2 * PATH_HALF + 0.2));
    const pt = (k: number): HpPt => [cx + (k % W - N) * H.cell, cz + (Math.floor(k / W) - N) * H.cell], open = (k: number) => { if (!seen[k]) { const [x, z] = pt(k); seen[k] = clear(x, z) && polyDist(B.poly, x, z) > 0.8 ? 1 : 2; } return seen[k] === 1; };
    const ys = new Float64Array(W * W).fill(NaN), y = (k: number) => { if (Number.isNaN(ys[k])) ys[k] = gr.at(...pt(k)); return ys[k]; };
    const cost = (d: number, dy: number) => d * (1 + H.climb * (dy / d) ** 2), key = ([x, z]: HpPt) => { const i = Math.round((x - cx) / H.cell) + N, j = Math.round((z - cz) / H.cell) + N; return i < 0 || j < 0 || i >= W || j >= W ? -1 : j * W + i; };
    const run = (a: HpPt, b: HpPt) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 0.5)); let c = 0, p = gr.at(...a); for (let i = 1; i <= n; i++) { const t = i / n, q = gr.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); c += cost(d / n, q - p); p = q; } return c; };
    const free = (a: HpPt, b: HpPt) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)); for (let i = 0; i <= n; i++) if (!clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
    const goals = new Map<number, { p: HpPt; q: HpPt }>();
    for (const e of ends) { const k = key(e.q); if (k >= 0 && open(k) && clear(...e.q)) goals.set(k, e); }
    // (A cell just clear of another hill house's path, which the line may join there, square to it.)
    for (const p of shared) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const k = key([p[0] + i * H.cell, p[1] + j * H.cell]);
      if (k < 0 || goals.has(k) || !open(k)) continue;
      const q = pt(k), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < 2 * PATH_HALF + 0.9) goals.set(k, { p, q });
    }
    const dist = new Float64Array(W * W).fill(Infinity), from = new Int32Array(W * W).fill(-1), door = new Map<number, HpPt[]>(), heap: [number, number][] = [];
    const push = (d: number, k: number) => { heap.push([d, k]); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; for (let i = 0;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    for (const d of h.doors) { const k = key(d[1]); if (k >= 0 && clear(...d[1])) for (const o of [0, 1, -1, W, -W]) if (open(k + o)) { door.set(k + o, d); dist[k + o] = 0; push(0, k + o); } }
    while (heap.length) {
      const [d, k] = pop();
      if (d > dist[k]) continue;
      const e = goals.get(k);
      if (e) {
        let cells: number[] = []; for (let c = k; c >= 0; c = from[c]) cells.push(c);
        cells = cells.reverse();
        const start = door.get(cells[0])!, raw: HpPt[] = [start[1], ...cells.map(pt), e.q], line: HpPt[] = [raw[0]], sum = [0];
        for (let i = 1; i < raw.length; i++) sum.push(sum[i - 1] + run(raw[i - 1], raw[i]));
        // (Pulled straight wherever the straight line is clear and costs no more than the cells did.)
        for (let i = 0; i < raw.length - 1;) { let j = raw.length - 1; while (j > i + 1 && !(free(raw[i], raw[j]) && run(raw[i], raw[j]) <= (sum[j] - sum[i]) * 1.02)) j--; line.push(raw[j]); i = j; }
        return hpRound([start[0], ...line, e.p]);
      }
      const i = k % W, j = Math.floor(k / W);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if ((!a && !b) || i + a < 0 || j + b < 0 || i + a >= W || j + b >= W) continue;
        const q = k + b * W + a;
        if (!open(q)) continue;
        const c = d + cost(H.cell * Math.hypot(a, b), y(q) - y(k));
        if (c < dist[q]) { dist[q] = c; from[q] = k; push(c, q); }
      }
    }
    return null;
  };
  const reach = (h: typeof houses[number]) => Math.min(...ends.map((e) => Math.min(...h.doors.map((d) => Math.hypot(e.p[0] - d[0][0], e.p[1] - d[0][1])))));
  for (const h of houses.map((h) => ({ h, d: reach(h) })).sort((a, b) => a.d - b.d).map((e) => e.h)) {
    const L = route(h, false) ?? route(h, true) ?? route(h, true, tight) ?? route(h, true, tight, H.far);
    if (L) {
      set(L);
      // (Joined anywhere past its first metres, by its neighbour's door.)
      let s = 0;
      for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d)); for (let j = 1; j <= n; j++) if (s + d * j / n > 3) shared.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); s += d; }
    } else {
      const old = had.find((r) => h.doors.some(([d]) => Math.hypot(r.at![0] - d[0], r.at![1] - d[1]) < 0.05));
      if (old) { out.push(old); lines.push((old.pts as HpPt[]).map(([x, z]) => [old.at![0] + x, old.at![1] + z])); }
      bare.push(`${h.at[0]}, ${h.at[1]}${old ? "" : " with none"}`);
    }
  }
  return { rows: [...rows.filter((r) => !fell.has(r)), ...out], paths: out.length, felled: fell.size, bare };
}
// A line with its corners rounded.
function hpRound(L: HpPt[]): HpPt[] {
  const P = L.filter((p, i) => i === 0 || Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) > 0.05), out: HpPt[] = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const turn = Math.acos(Math.max(-1, Math.min(1, ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (u * v))));
    if (turn < 0.05) continue;
    const cut = Math.min(HOUSE_PATH.round, u * 0.45, v * 0.45), n = Math.max(1, Math.round(turn / 0.4));
    const p: HpPt = [b[0] + (a[0] - b[0]) * cut / u, b[1] + (a[1] - b[1]) * cut / u], q: HpPt = [b[0] + (c[0] - b[0]) * cut / v, b[1] + (c[1] - b[1]) * cut / v];
    for (let k = 0; k <= n; k++) { const t = k / n, s = 1 - t; out.push([s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]); }
  }
  out.push(P[P.length - 1]);
  return out;
}

const hpProc = (globalThis as any).process, hpId = hpProc.argv[2];
if (hpId === "--list") console.log(catalogue().map((c) => c.id).join("\n"));
else {
  const head = catalogue().find((c) => c.id === hpId);
  if (!head) { console.error(`usage: housepaths <city id> (no city ${hpId})`); hpProc.exit(2); }
  const F = fileOf(head!), P = new CityPlan(F.key, cityStyleOf(F)), listed = JSON.parse(unpackWorld("contents", F.id)!) as CityFileContents, blocks = { ...listed.blocks };
  let paths = 0, felled = 0;
  const bare: string[] = [];
  F.blocks.forEach((L, i) => {
    const rows = listed.blocks[i];
    if (!rows) return;
    const all = rows.map((r) => recipeOf(r as RecipeRow)), isPath = (r: Recipe) => r.k === "housePath";
    const H = housePaths(P, P.graph.blockAt(L.at[0], L.at[1])!, all.filter((r) => !isPath(r)), all.filter(isPath));
    paths += H.paths; felled += H.felled; bare.push(...H.bare);
    if (H.paths) blocks[i] = H.rows.map(rowOf);
  });
  const text = contentsFileText(F, { ...listed, blocks }), file = contentsPath(F), fs = hpProc.getBuiltinModule("node:fs");
  if (paths && text !== fs.readFileSync(file, "utf8")) fs.writeFileSync(file, text);
  console.log(`${F.id}: ${paths} paths; ${felled} trees cleared; ${bare.length} hill houses no new path reaches, which keep the one they have${bare.length ? ` (${bare.slice(0, 6).join("; ")})` : ""}`);
}
