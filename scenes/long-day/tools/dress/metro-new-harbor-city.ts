// New Harbor City's dressing script (make dress CITY=metro-new-harbor-city): what it puts on the streets and
// blocks of its stock files. tools/dress/kit.ts has what it is written with, and
// src/city-metro/new-harbor-city-dress.ts draws each piece.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { seedOf } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLOCK, CURB_H } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { frontPt } from "../../src/shapes.ts";

const D = await dresser("metro-new-harbor-city");
const cm = (v: number) => Math.round(v * 100) / 100;
const at = (r: Recipe) => r.at as [number, number, number];
const local = (p: number[], u: number, v: number) => frameApply({ ox: p[0], oz: p[1], rot: p[2] }, u, v);

// ---- buildings ----------------------------------------------------------------------------------
// What a grid block's building wears is a recipe of its own over the stock one. It needs the sides that face a
// street, and the kerb doors and the blade signs' posts on them. (A side's corners run as facadeBox's do, and
// u along it from the first.)
const corner = ([x0, z0, x1, z1]: number[], f: number) => { const c = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return [c[f], c[(f + 1) % 4]]; };
type Door = { side: number; a: number; n: number; half: number; y?: number } | null;
const kerbDoorsOf = (b: DressBlock) => ((D.file.blocks[D.blocks.indexOf(b)] as any).doors ?? []) as Door[];
function fronts(b: DressBlock, r: Recipe, reach: number) {
  const R = r.rect as number[], f = [60 - R[3], 60 - R[2], R[1] - 18, R[0] - 18].flatMap((gap, i) => gap < reach ? [i] : []), d: number[] = [], posts: number[] = [];
  const on = (x: number, z: number, near: number, put: (side: number, u: number) => void) => {
    for (const side of f) { const [[ax, az], [bx, bz]] = corner(R, side), L = Math.hypot(bx - ax, bz - az), u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, o = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L; if (o < near && u > -0.5 && u < L + 0.5) put(side, cm(u)); }
  };
  for (const q of kerbDoorsOf(b)) if (q && !q.y) on(...frontPt(q.side, q.a, q.n), 0.5, (side, u) => d.push(side, u, q.half));
  if (b.recipes.some((q) => q.k === "bladeSigns")) for (let side = 0; side < 4; side++) on(...frontPt(side, BLADE_A, -0.25), 2.6, (g, u) => posts.push(g, u));
  return { f, ...(d.length ? { d } : {}), ...(posts.length ? { b: posts } : {}) };
}
// (The planted awnings take the place of the stock awnings and of the signs over a tower's door. A building
// keeps its seed, so the rest of it stays as it was.)
D.edit((r) => { for (const f of ["awning", "sign"]) if (r[f] !== undefined) { r.s ??= seedOf(r); delete r[f]; } });
// (A house whose cornice would share the plane of its door light's back stands 1 cm further back: test/coplanar.ts.)
let back = 0;
for (const b of D.blocks) for (const r of b.recipes) if (r.k === "lotBuilding" && r.use === "house") for (const q of kerbDoorsOf(b)) if (q) {
  const R = r.rect as number[], [ox, oz, rot] = at(r), p = D.G.facePt(b.b.sides[q.side], q.a, q.n), x = p.x - ox, z = p.z - oz, u = Math.cos(rot) * x - Math.sin(rot) * z, w = Math.sin(rot) * x + Math.cos(rot) * z;
  if (u > R[0] && u < R[2] && Math.abs(w - 0.005 - R[1]) < 0.002) { r.s ??= seedOf(r); r.rect = [R[0], cm(R[1] + 0.01), R[2], R[3]]; back++; }
}
console.log(`${back} houses set back 1 cm`);
D.blocks.forEach((b, i) => {
  let n = 0;
  for (const r of [...b.recipes]) {
    const v = (i * 7 + n * 5) % 60;
    if (r.k === "garage") D.addToBlock(b.id, "nhcRoof", at(r), { side: r.side, v });
    const floors = r.floors as number, top = r.k === "shop" ? 4.2 + 3.4 * (floors - 1) : r.k === "court" ? 3.4 + 3.2 * (floors - 1) : r.k === "podiumTower" ? 5 + 3.6 * ((r.pod as number) - 1) : 0;
    if (!top) continue;
    const F = fronts(b, r, r.k === "court" ? 3 : 0.7);
    if (F.f.length) { D.addToBlock(b.id, "nhcFront", at(r), { rect: r.rect, top: cm(top + CURB_H), ...F, v, bay: r.k === "podiumTower" ? 4.6 : 3.4 }); n++; }
  }
  // (Its doors are listed as placed ones, where the stock walls had them: the pictures hide the walls that
  // tools/doorprobe.ts would look for them in.)
  if (n) for (const q of kerbDoorsOf(b)) if (q && !q.y && !b.recipes.some((r) => r.k === "doorSpot" && r.side === q.side)) D.addToBlock(b.id, "doorSpot", [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0], { side: q.side, a: q.a, n: q.n });
});

// ---- the gondola lines --------------------------------------------------------------------------
// Each runs along one side of a straight stretch of the streets the truck drives most, over the pavement,
// where nothing in the way stands higher than 9.2 m. It never crosses the elevated railway.
const LINES = 5, SIDE = 7.85, ARM = 1.4, taken: [number, number][] = [];
const raised = (id: number) => { const t = D.streets[id].tags; return t.elevated || t.freeway || t.monorail; };
const lineStreets = new Set<number>();
const headingFrom = (id: number, from: number) => { const st = D.streets[id], k = st.n0 === from ? 1 : -1, a = D.onStreet(id, 0), b = D.onStreet(id, st.len); return Math.atan2(k * (b[1] - a[1]), k * (b[0] - a[0])); };
const bend = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
function run(id: number): { id: number; k: number }[] {   // (`k`: 1 where the run goes the street's own way)
  const out = [{ id, k: 1 }];
  for (const way of [1, -1]) for (;;) {
    const e = way > 0 ? out[out.length - 1] : out[0], st = D.streets[e.id], node = (way > 0) === (e.k > 0) ? st.n1 : st.n0, arms = D.G.nodes[node].arms.map((a) => a.street);
    const on = headingFrom(e.id, way > 0 === e.k > 0 ? st.n0 : st.n1), next = arms.find((q) => q !== e.id && D.streets[q].inCity && !raised(q) && bend(headingFrom(q, node), on) < 0.16 && !lineStreets.has(q));
    if (arms.some(raised) || next === undefined || out.length >= 7 || out.some((o) => o.id === next)) break;
    const k = (D.streets[next].n0 === node) === (way > 0) ? 1 : -1;
    if (way > 0) out.push({ id: next, k }); else out.unshift({ id: next, k });
  }
  return out;
}
for (const [st] of D.busiest(150)) {
  if (taken.length >= LINES) break;
  if (raised(st.id) || lineStreets.has(st.id) || !st.inCity) continue;
  const R = run(st.id), mid = D.onStreet(st.id, st.len / 2);
  if (R.length < 3 || taken.some(([x, z]) => Math.hypot(x - mid[0], z - mid[1]) < 150)) continue;
  for (const side of [1, -1]) {
    // The posts: one or two to a street, where the pavement has room for one, and the line through them.
    const posts: { id: number; s: number; off: number }[] = [];
    for (const { id, k } of R) {
      const L = D.streets[id].len, off = side * k * (SIDE - ARM), want = L > 90 ? [L * 0.27, L * 0.73] : [L / 2];
      for (const s0 of k > 0 ? want : want.reverse()) for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15]) { const [x, z] = D.onStreet(id, s0 + d, off); if (s0 + d > 12 && s0 + d < L - 12 && D.clear(x, z, 0.28, ["tree", "lamp"])) { posts.push({ id, s: s0 + d, off }); break; } }
    }
    const pt = (p: (typeof posts)[number]) => D.onStreet(p.id, p.s, p.off + Math.sign(p.off) * ARM);
    const free = (a: number[], b: number[]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; for (let s = 0; s <= L; s += 1.5) for (const o of [-0.95, 0, 0.95]) { const x = a[0] + (b[0] - a[0]) * s / L, z = a[1] + (b[1] - a[1]) * s / L; if (D.topAt(x + nx * o, z + nz * o) > 9.2) return false; } return L < 130; };
    // The longest stretch of them with nothing in its way.
    let best: typeof posts = [], now: typeof posts = [];
    for (const p of posts) { if (now.length && !free(pt(now[now.length - 1]), pt(p))) now = []; now.push(p); if (now.length > best.length) best = [...now]; }
    if (best.length < 3) continue;
    const line = best.flatMap((p) => pt(p).slice(0, 2).map(cm));
    best.forEach((p, i) => {
      const [x, z, h] = D.onStreet(p.id, p.s, p.off), rot = p.off > 0 ? h : h + Math.PI, n = best[i + 1];
      D.stand(x, z, 0.28, ["tree", "lamp"]);
      let next: number[] | null = null;
      if (n) { const [nx, nz] = pt(n), dx = nx - x, dz = nz - z; next = [cm(dx * Math.cos(rot) - dz * Math.sin(rot)), cm(dx * Math.sin(rot) + dz * Math.cos(rot))]; }
      D.addToStreet(p.id, "nhcPylon", [x, z, rot], { ...(next ? { next } : {}), ...(i === 0 ? { line } : {}), ...(i === 0 || !n ? { end: taken.length + 1 } : {}) });
      lineStreets.add(p.id);
    });
    taken.push([mid[0], mid[1]]);
    console.log(`gondola line of ${best.length} posts along ${st.name}, ${Math.round(Math.hypot(line[0] - line[line.length - 2], line[1] - line[line.length - 1]))} m`);
    break;
  }
}

// ---- over the streets ---------------------------------------------------------------------------
// The Halos go where the truck most often has one ahead, 120 to 330 m down the street it is driving: nearer, the
// ring is over the frame's top, and further, it is too small to read. Each goes where it adds the most, and one
// that adds under 1% of the driving is left out. Then come arches over the other streets it drives.
const spans: [number, number, number][] = [];
// (A raised road or railway over a place on a street: an arch's picture would come up through its deck.)
const under = (id: number, s: number) => [-5, 0, 5].some((a) => [-4, 0, 4].some((o) => { const [x, z] = D.onStreet(id, s + a, o); return D.topAt(x, z) > 5.5; }));
function across(st: (typeof D.streets)[number], k: string, r: number, room: number, v: number, u = 0.5) {
  if (raised(st.id) || st.len < 46 || !st.inCity) return false;
  const [mx, mz] = D.onStreet(st.id, st.len * u);
  if (spans.some(([x, z, q]) => Math.hypot(x - mx, z - mz) < Math.max(q, room))) return false;
  if (under(st.id, st.len * u)) return false;
  if (k === "nhcHalo") for (const a of [-1.2, 0, 1.2]) for (const n of [-11.4, -10.2, -9.2, 9.2, 10.2, 11.4]) { const [x, z] = D.onStreet(st.id, st.len * u + a, n); if (D.topAt(x, z) > 19) return false; }
  D.cap = k === "nhcHalo" ? Infinity : 12_000;
  const G = D.gantry(st.id, st.len * u, { r, reach: k === "nhcHalo" ? 3 : 14, over: ["tree", "lamp"] });
  D.cap = 12_000;
  if (!G) return false;
  D.addToStreet(st.id, k, G.at, { half: cm(G.half), v }); spans.push([G.at[0], G.at[1], room]);
  return true;
}
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
// (A raised road or railway across the street ends the view of it.)
const open = (x: number, z: number, dx: number, dz: number) => { for (let f = 12; f < 420; f += 3) if (D.topAt(x + dx * f, z + dz * f) > 5.5 && D.topAt(x + dx * (f + 3), z + dz * (f + 3)) > 5.5) return f; return 420; };
const sees = D.busiest(600).map(([st]) => {
  const [x, z, h] = D.onStreet(st.id, st.len / 2), dx = Math.cos(h), dz = -Math.sin(h), far = [open(x, z, dx, dz), open(x, z, -dx, -dz)];
  return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return o < 8 && f > 120 && f < Math.min(330, far[(p.x - x) * dx + (p.z - z) * dz > 0 ? 0 : 1]) ? [i] : []; }) };
});
const seen = new Set<number>();
for (let got = 0; got < 16 && sees.length;) {
  const adds = (s: (typeof sees)[number]) => s.hits.reduce((m, h) => m + (seen.has(h) ? 0 : 1), 0), best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p));
  if (adds(best) < ahead.length / 100) break;
  sees.splice(sees.indexOf(best), 1);
  if (across(best.st, "nhcHalo", 0.4, 100, got)) { got++; best.hits.forEach((h) => seen.add(h)); }
}
console.log(`Halos ${spans.map((g) => g.slice(0, 2).map(Math.round).join(",")).join("  ")}: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
let arches = 0;
for (const [st] of D.busiest(500)) if (arches < 110) for (const u of st.len > 90 ? [0.3, 0.7] : [0.5]) if (across(st, "nhcArch", 0.3, 42, (arches * 5) % 12, u)) arches++;
console.log(`${arches} arches`);

// ---- the ground ---------------------------------------------------------------------------------
for (const n of D.G.nodes) if (n.arms.length === 4 && n.arms.every((a) => D.streets[a.street].inCity)) D.addToStreet(D.streets[n.arms[0].street].id, "nhcLily", [n.x, n.z, 0], { v: Math.floor(D.rand(n.x, n.z, 1) * 6) });

// Glass cases on the pavements, then glasshouses, giant flowers and glass trees on the open ground behind them,
// along the streets the truck drives, busiest first.
const U = D.use(), went = [...new Map(U.pts.map((p) => [`${Math.round(p[0])},${Math.round(p[1])}`, p])).values()];
const faces = D.blocks.filter((b) => b.b.inCity && !b.b.water).flatMap((b) => D.faces(b.id).map((f) => ({ b, f, s: U.streets.get(f >> 1) ?? 0 }))).filter((q) => q.s > 0).sort((p, q) => q.s - p.s || p.f - q.f);
const openAt = ([ox, oz]: number[], k: string) => Array.from({ length: 8 }, (_, a) => a * Math.PI / 4).every((a) => { const R = k === "nhcHouse" ? 2.1 : 0.4, x = ox + Math.cos(a) * R, z = oz + Math.sin(a) * R; return D.onLand(x, z) && D.topAt(x, z) < D.plan.ground.at(x, z) + 0.6; });
// The open yards of the docks, where nothing tall stands between a camera and the truck at its door.
const yards = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "dock").flatMap((r) => { const L = r.L as { side: number; edge: number }, out: number[][] = []; for (let a = 5; a <= 55; a += 5) for (let q = -3; q <= L.edge; q += 5) out.push(local(at(r), ...frontPt(L.side, a, q))); return out; }));
const byYard = (x: number, z: number) => yards.some(([a, c]) => Math.hypot(a - x, c - z) < 4.5);
let n = 0;
for (const { b, f } of faces) {
  const [a0, a1] = D.span(f), mid = D.onFace(f, (a0 + a1) / 2);
  U.pts = went.filter((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < a1 - a0 + 12);   // (strips looks through them all at every step)
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.66, out: 1.1, every: 34, max: 1 })) D.addToStreet(f >> 1, "nhcCase", [x, z, rot], { v: n++ * 5 % 12 });
  const used: [number, number, number][] = [], put = (k: string, p: number[], dx: number, r: number, fields: Record<string, unknown>) => { const [x, z] = local(p, dx, 0).map(cm); if (!openAt([x, z], k) || used.some(([a, c, q]) => Math.hypot(a - x, c - z) < q + r)) return; used.push([x, z, r]); D.addToBlock(b.id, k, [x, z, p[2]], k === "nhcBloom" && byYard(x, z) ? { ...fields, h: 1.2 } : fields); };
  for (const g of D.strips(f, { depth: 3, min: 4.6, from: 1.4 })) for (let i = 0, m = Math.max(1, Math.min(4, Math.floor(g.len / 11))); i < m; i++) {
    const dx = ((i + 0.5) / m - 0.5) * g.len, k = n++ % 3;
    if (k === 1 && g.len > 7) put("nhcTree", g.at, dx, 3, { h: 7.2, v: n % 6 }); else put("nhcHouse", g.at, dx, 2.4, { v: n * 5 % 12 });
  }
  for (const g of D.strips(f, { depth: 0.8, min: 2.6, from: 1.6 })) for (let i = 0, m = Math.max(1, Math.min(5, Math.floor(g.len / 6))); i < m; i++) put("nhcBloom", g.at, ((i + 0.5) / m - 0.5) * g.len, 1.3, { h: [2.9, 3.7, 3.2][n % 3], v: n++ % 6 });
}
U.pts = [...went];
// (The two pictures of a case are v and v + 7. Each case takes the v that shares the fewest with the cases near it,
// gone over until none has a better one.)
const cases = [...D.streetRecipes.values()].flat().filter((r) => r.k === "nhcCase") as (Recipe & { v: number })[];
const near = cases.map((r) => cases.flatMap((q) => { const d = Math.hypot(at(q)[0] - at(r)[0], at(q)[1] - at(r)[1]); return q !== r && d < 120 ? [[q, (1 - d / 120) ** 3] as const] : []; }));
for (let moved = true, round = 0; moved && round < 20; round++) {
  moved = false;
  cases.forEach((r, i) => {
    const cost = (v: number) => near[i].reduce((m, [q, w]) => m + w * [10, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0][(q.v - v + 12) % 12], 0);
    for (let v = 0; v < 12; v++) if (cost(v) < cost(r.v) - 1e-6) { r.v = v; moved = true; }
  });
}
// Pictures in lit glass along the pavements, clear of the trees' pits. They lie flat, so they may cross a
// crew's work area.
const pits: [number, number][] = [];
for (const l of D.streetRecipes.values()) for (const r of l) if (r.k === "tree" && r.pit) { const o = r.at ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60, 0]; pits.push(frameApply({ ox: o[0], oz: o[1], rot: o[2] }, r.x as number, r.z as number)); }
const laid: [number, number][] = [];
D.cap = Infinity;
for (const { f } of faces) {
  const [a0, a1] = D.span(f), kerb = D.streets[f >> 1].kerb;
  for (let a = a0 + 4; a < a1 - 4; a += 9) {
    const p = [0, 2, -2, 4].map((d) => D.onFace(f, a + d, kerb / 2)).find(([x, z]) => !pits.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.2) && !laid.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.2));
    if (p) { laid.push([p[0], p[1]]); D.addToStreet(f >> 1, "nhcInlay", p, { v: n++ % 30 }); }
  }
}

// ---- checks -------------------------------------------------------------------------------------
// Stops the script where a Halo's ring would stand in a building, or a piece over the pavement in a road.
for (const [id, l] of D.streetRecipes) for (const r of l) {
  if (!/^nhc(Halo|Arch|Pylon|Case)$/.test(r.k)) continue;
  const p = at(r), st = D.streets[id], road = st.half - st.kerb;
  for (const k of r.half ? [-(r.half as number), r.half as number] : [0]) { const [x, z] = local(p, 0, k), off = Math.abs(D.G.toStreet(id, x, z)[1]); if (off < road + 0.2) throw new Error(`a ${r.k} at ${x.toFixed(1)}, ${z.toFixed(1)} stands in the road`); }
  if (/^nhc(Halo|Arch)$/.test(r.k)) for (const o of [-4, 0, 4]) { const [x, z] = local(p, 0, o); if (D.topAt(x, z) > 5.5) throw new Error(`a ${r.k} at ${x.toFixed(1)}, ${z.toFixed(1)} stands under a raised deck`); }
  if (r.k === "nhcHalo") for (let a = -11; a <= 11; a++) { const [x, z] = local(p, 0, a); if (D.topAt(x, z) > 15.8 + 11 - Math.sqrt(Math.max(0, 121 - a * a)) - 0.2) throw new Error(`the Halo at ${x.toFixed(1)}, ${z.toFixed(1)} stands in a building`); }
}
for (const b of D.blocks) for (const r of b.recipes) if (/^nhc(Bloom|House|Tree)$/.test(r.k) && !openAt(at(r), r.k)) throw new Error(`a ${r.k} at ${at(r).slice(0, 2).join(", ")} is not on open ground`);
console.log(`${faces.length} faces, ${n} small pieces`);
D.write();
