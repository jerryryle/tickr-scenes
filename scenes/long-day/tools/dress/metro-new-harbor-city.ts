// New Harbor City's dressing script (make dress CITY=metro-new-harbor-city): what it puts on the streets and
// blocks of its stock files. tools/dress/kit.ts has what it is written with, and
// src/city-metro/new-harbor-city-dress.ts draws each piece.
import { dresser } from "./kit.ts";
import type { DressBlock } from "./kit.ts";
import { BLADE_A } from "../../src/citykit.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../../src/facilities.ts";
import type { DockLayout } from "../../src/facilities.ts";
import { BAY } from "../../src/facade.ts";
import { seedOf } from "../../src/contents.ts";
import type { Recipe } from "../../src/contents.ts";
import { BLOCK, CURB_H } from "../../src/grid.ts";
import { inGateCorridor } from "../../src/outskirts.ts";
import { frameApply } from "../../src/placed.ts";
import { hash2 } from "../../src/rng.ts";
import { GARAGE_H } from "../../src/route.ts";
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
  return { f, d, ...(posts.length ? { b: posts } : {}) };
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
// The places a picture may go, each with the width it has there. The script hangs few of them, further on.
const TALL = 152 / 3 / 64;   // (new-harbor-city-dress.ts NHC_TALL)
type PicSite = { x: number; z: number; rot: number; y: number; w: number; block: DressBlock };
const shopSites: PicSite[] = [], dockSites: PicSite[] = [], garageSites: PicSite[] = [];
// (A place `out` m before a wall, u m along it from (ax, az), in the frame of recipe r.)
const picAt = (r: Recipe, [ax, az]: number[], [bx, bz]: number[], u: number, out: number) => {
  const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, o = at(r), [x, z] = local(o, ax + dx * u - dz * out, az + dz * u + dx * out), [qx, qz] = local(o, ax + dx * u - dz * (out + 1), az + dz * u + dx * (out + 1));
  return { x: cm(x), z: cm(z), rot: Math.atan2(qx - x, qz - z) };
};
// (The same before a site's wall, whose frontage a and depth n shapes.ts frontPt gives.)
const picOn = (r: Recipe, side: number, a: number, n: number, out: number) => { const [x, z] = local(at(r), ...frontPt(side, a, n - out)), [qx, qz] = local(at(r), ...frontPt(side, a, n - out - 1)); return { x: cm(x), z: cm(z), rot: Math.atan2(qx - x, qz - z) }; };
// A shop's window: the widest place on its front that is clear of its doors (pairs: middle, half), nearest its middle.
const windowOf = (L: number, bay: number, doors: number[][]) => {
  const n = Math.max(1, Math.round(L / bay)), b = L / n;
  return Array.from({ length: n }, (_, i) => [[0.5, Math.min(1.4, b * 0.43)], [0.24, Math.min(0.9, b * 0.22)], [0.76, Math.min(0.9, b * 0.22)]].map(([k, h]) => ({ u: (i + k) * b, h }))).flat()
    .filter(({ u, h }) => h >= 0.8 && doors.every(([m, q]) => Math.abs(u - m) > q + h + 0.15)).sort((p, q) => q.h - p.h || Math.abs(p.u - L / 2) - Math.abs(q.u - L / 2))[0];
};
D.blocks.forEach((b, i) => {
  let n = 0;
  for (const r of [...b.recipes]) {
    if (r.k === "garage") {
      D.addToBlock(b.id, "nhcRoof", at(r), { side: r.side });
      garageSites.push({ ...picOn(r, r.side as number, 30.55, 40.2, 0.05), y: GARAGE_H + 0.5, w: 1.75, block: b });
    }
    if (r.k === "dock") {
      // (A picture hangs on one shut door that no truck uses. docksite.ts buildDockSite leaves some doors part open, by this same number.)
      const L = r.L as DockLayout, used = dockUsedBays(L), w = Math.min(dockDoorW(L) * 2 - 0.16, (dockDoorH(L) - 0.46) / TALL), shut = L.bays.map((_, j) => j).filter((j) => !used.some((u) => Math.abs(u - j) <= 1) && hash2(Math.floor(L.look * 1e6), j, 0x77, 0) >= 0.18);
      const j = shut.sort((p, q) => Math.abs(p - used[0]) - Math.abs(q - used[0]))[0];
      if (j !== undefined) dockSites.push({ ...picOn(r, L.side, L.bays[j], L.wall, 0.128), y: cm(DOCK_PLATFORM + dockDoorH(L) / 2 - w * TALL / 2), w: cm(w), block: b });
    }
    if (r.k === "lotBuilding" && r.use === "shop") {
      const [x0, z0, x1] = r.rect as number[], L = x1 - x0, m = Math.max(1, Math.round(L / BAY)), p = windowOf(L, BAY, [[m > 1 ? L - L * Math.round(m / 2) / m : L / 2, 0.8]]);
      if (p) shopSites.push({ ...picAt(r, [x1, z0], [x0, z0], p.u, 0.07), y: cm(CURB_H + 0.85), w: cm(p.h * 2), block: b });
    }
    const floors = r.floors as number, top = r.k === "shop" ? 4.2 + 3.4 * (floors - 1) : r.k === "court" ? 3.4 + 3.2 * (floors - 1) : r.k === "podiumTower" ? 5 + 3.6 * ((r.pod as number) - 1) : 0;
    if (!top) continue;
    const { d, ...F } = fronts(b, r, r.k === "court" ? 3 : 0.7);
    if (!F.f.length) continue;
    D.addToBlock(b.id, "nhcFront", at(r), { rect: r.rect, top: cm(top + CURB_H), ...F, v: (i * 7 + n * 5) % 60 }); n++;
    if (r.k !== "shop") continue;
    const side = F.f[0], [p0, p1] = corner(r.rect as number[], side), doors: number[][] = [];
    for (let k = 0; k < d.length; k += 3) if (d[k] === side) doors.push([d[k + 1], d[k + 2]]);
    const p = windowOf(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), 3.4, doors);
    if (p) shopSites.push({ ...picAt(r, p0, p1, p.u, 0.07), y: cm(CURB_H + 0.85), w: cm(p.h * 2), block: b });
  }
});

// ---- the gondola lines --------------------------------------------------------------------------
// Each runs along one side of a straight stretch of the streets the truck drives most, over the pavement,
// where nothing in the way stands higher than 9.2 m. It never crosses the elevated railway.
const LINES = 2, SIDE = 7.85, ARM = 1.4, taken: [number, number][] = [];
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
      for (const s0 of k > 0 ? want : want.reverse()) for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15]) { const [x, z] = D.onStreet(id, s0 + d, off); if (s0 + d > 12 && s0 + d < L - 12 && D.clear(x, z, 0.28)) { posts.push({ id, s: s0 + d, off }); break; } }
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
      D.stand(x, z, 0.28);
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

// ---- the great Halos ----------------------------------------------------------------------------
// Each stands GREAT_OUT m past the last junction of a street that ends at the town's edge with no road on from it, and
// faces back along the street. The ends are among those that the most visits drove towards, spread round the town's four
// sides.
const GREAT_OUT = 38, GREAT_SIDE = 24, OVER_RAIL = 3;   // (OVER_RAIL: how much higher one stands behind the elevated railway along the town's north edge)
const GREAT_V = [0, 1, 6, 3, 4, 9, 10, 3];   // (which creature and colours each has: a butterfly, a flower, a dragonfly, a koi, and round again)
const ENDS: [x: number, z: number, dir: number][] = [[-291, -651, 1], [129, -651, 1], [669, -651, 1], [729, -51, 0], [729, 729, 3], [67.87, 729, 3], [-711, -351, 2], [-711, -651, 1]];   // (dir: 0 east, 1 north, 2 west, 3 south)
const greats = ENDS.map(([x, z, dir], i) => {
  const n = D.G.nodes.find((q) => Math.hypot(q.x - x, q.z - z) < 1)!, rot = dir * Math.PI / 2, dx = Math.cos(rot), dz = -Math.sin(rot);
  return { x: cm(n.x + dx * GREAT_OUT), z: cm(n.z + dz * GREAT_OUT), dir, rot, dx, dz, v: GREAT_V[i] };
});
// How far (x, z) lies on past a great Halo, and to the side of its middle.
const fromGreat = (g: (typeof greats)[number], x: number, z: number) => [(x - g.x) * g.dx + (z - g.z) * g.dz, Math.abs((x - g.x) * g.dz - (z - g.z) * g.dx)];
// (The trees and rocks on its ground, and those between it and the street, make way for it.)
D.edit((r) => { if (r.k === "landTree" || r.k === "rock") { const [cx, cz] = r.t as number[]; for (const g of greats) { const [a, o] = fromGreat(g, cx * BLOCK + (r.x as number), cz * BLOCK + (r.z as number)); if (a > -GREAT_OUT && a < 11 && o < 20) return false; } } });
for (const g of greats) {
  for (let o = -GREAT_SIDE; o <= GREAT_SIDE; o += 3) for (const a of [-7, 0, 7]) {
    const x = g.x + g.dx * a + g.dz * o, z = g.z + g.dz * a - g.dx * o;
    if (D.G.blockAt(x, z)?.inCity || D.streets.some((st) => { const q = D.G.streetPt(st.id, D.G.toStreet(st.id, x, z)[0], 0); return Math.hypot(q.x - x, q.z - z) < st.half + 1; }) || inGateCorridor(D.plan, x, z) || D.plan.freewayFrame?.corridor(x, z)) throw new Error(`the great Halo at ${g.x}, ${g.z} does not stand on open ground`);
  }
  D.addToStreet(null, "nhcGreat", [g.x, g.z, g.rot], { v: g.v, up: g.dir === 1 ? OVER_RAIL : 0 });
}

// ---- over the streets ---------------------------------------------------------------------------
// The Halos go where the truck most often has one ahead, 120 to 330 m down the street it is driving: nearer, the
// ring is over the frame's top, and further, it is too small to read. Each goes where it adds the most, and one
// that adds under 1% of the driving is left out.
const spans: [number, number, number][] = [];
// (A raised road or railway over a place on a street: an arch's picture would come up through its deck.)
const under = (id: number, s: number) => [-5, 0, 5].some((a) => [-4, 0, 4].some((o) => { const [x, z] = D.onStreet(id, s + a, o); return D.topAt(x, z) > 5.5; }));
function across(st: (typeof D.streets)[number], k: string, r: number, room: number, v: number, u = 0.5) {
  if (raised(st.id) || st.len < 46 || !st.inCity) return false;
  const [mx, mz] = D.onStreet(st.id, st.len * u);
  // (None stands between a great Halo and those who drive towards it.)
  if (k === "nhcHalo" && greats.some((g) => { const [a, o] = fromGreat(g, mx, mz); return a < 0 && a > -500 && o < 12; })) return false;
  if (spans.some(([x, z, q]) => Math.hypot(x - mx, z - mz) < Math.max(q, room))) return false;
  if (under(st.id, st.len * u)) return false;
  if (k === "nhcHalo") for (const a of [-1.2, 0, 1.2]) for (const n of [-11.4, -10.2, -9.2, 9.2, 10.2, 11.4]) { const [x, z] = D.onStreet(st.id, st.len * u + a, n); if (D.topAt(x, z) > 19) return false; }
  D.cap = k === "nhcHalo" ? Infinity : 12_000;
  const G = D.gantry(st.id, st.len * u, { r, reach: k === "nhcHalo" ? 3 : 14, over: k === "nhcHalo" ? ["tree", "lamp"] : [] });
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
// An arch frames a park's gate or a main street, and stands far from the next, so that each is an event.
const parks = D.blocks.filter((b) => b.b.inCity && b.recipes.some((r) => r.k === "park" || r.k === "townSquare")), busy = D.busiest(500), arches: number[][] = [];
const arch = (st: (typeof D.streets)[number], gap: number) => {
  const [x, z] = D.onStreet(st.id, st.len / 2);
  if (arches.length >= 14 || arches.some(([a, c]) => Math.hypot(a - x, c - z) < gap) || !across(st, "nhcArch", 0.3, 130, arches.length * 5 % 12)) return false;
  arches.push([x, z]); return true;
};
let gates = 0;
for (const [st] of busy.slice(0, 250)) if (gates < 6 && parks.some((b) => D.faces(b.id).some((f) => f >> 1 === st.id)) && arch(st, 300)) gates++;
for (const [st] of busy) arch(st, 240);
console.log(`${arches.length} arches, ${gates} of them at parks`);

// ---- the ground ---------------------------------------------------------------------------------
// A water lily in a few of the junctions that the truck crosses most, each out of sight of the next.
const lilies: number[][] = [];
for (const n of D.G.nodes.filter((q) => q.arms.length === 4 && q.arms.every((a) => D.streets[a.street].inCity)).map((q) => ({ q, s: D.nearShare(q.x, q.z, 12) })).sort((p, q) => q.s - p.s).filter((q) => q.s > 0).map((q) => q.q)) {
  if (lilies.length >= 14 || lilies.some(([x, z]) => Math.hypot(x - n.x, z - n.z) < 220)) continue;
  lilies.push([n.x, n.z]); D.addToStreet(D.streets[n.arms[0].street].id, "nhcLily", [n.x, n.z, 0], { v: lilies.length % 6 });
}
// A glasshouse or a glass tree on the grass of each park, where a street passes it.
const openAt = ([ox, oz]: number[], k: string) => Array.from({ length: 8 }, (_, a) => a * Math.PI / 4).every((a) => { const R = k === "nhcHouse" ? 2.1 : 0.4, x = ox + Math.cos(a) * R, z = oz + Math.sin(a) * R; return D.onLand(x, z) && D.topAt(x, z) < D.plan.ground.at(x, z) + 0.6; });
let grown = 0;
for (const b of parks) {
  const k = grown % 2 ? "nhcHouse" : "nhcTree", g = D.faces(b.id).flatMap((f) => D.strips(f, { depth: 3, min: 7, from: 1.4 })).map((q) => ({ q, s: D.nearShare(q.at[0], q.at[1], 45) })).sort((p, q) => q.s - p.s).find(({ q }) => openAt(q.at, k));
  if (g) { D.addToBlock(b.id, k, [cm(g.q.at[0]), cm(g.q.at[1]), g.q.at[2]], k === "nhcTree" ? { h: 7.2, v: grown % 6 } : { v: grown % 3 }); grown++; }
}
console.log(`${lilies.length} lilies, ${grown} glasshouses and glass trees in ${parks.length} parks`);

// ---- pictures -----------------------------------------------------------------------------------
// There are twelve, and no two alike hang within APART of each other: a place with none left to it goes without, and
// so does a shop within NEXT of another picture. Glass cases come first (two pictures each), on the busiest
// pavements, then docks, garages and shops, those the truck is most often near before the others.
const APART = 150, NEXT = 26, hung: { x: number; z: number; v: number }[] = [];
const freeAt = (x: number, z: number) => { const l = hung.filter((q) => Math.hypot(q.x - x, q.z - z) < APART); return Array.from({ length: 12 }, (_, v) => v).filter((v) => !l.some((q) => q.v === v)); };
// (Of those, the one whose nearest like is furthest away.)
const likePic = (x: number, z: number, l: number[]) => { const far = (v: number) => Math.min(900, ...hung.filter((q) => q.v === v).map((q) => Math.hypot(q.x - x, q.z - z))) + D.rand(x, z, v); return l.sort((p, q) => far(q) - far(p))[0]; };
const standing: number[][] = [];
for (const [st] of busy) for (const f of [2 * st.id, 2 * st.id + 1]) {
  if (standing.length >= 10) break;
  const mid = D.onFace(f, st.len / 2), shops = shopSites.filter((q) => Math.hypot(q.x - mid[0], q.z - mid[1]) < 40).length;
  if (!st.inCity || shops < 3 || standing.some(([x, z]) => Math.hypot(x - mid[0], z - mid[1]) < 260)) continue;
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.66, out: 1.1, max: 1 })) {
    const l = freeAt(x, z).filter((v, _, a) => a.includes((v + 7) % 12)), v = likePic(x, z, l);
    if (v !== undefined) { D.addToStreet(st.id, "nhcCase", [x, z, rot], { v }); standing.push([x, z]); hung.push({ x, z, v }, { x, z, v: (v + 7) % 12 }); }
  }
}
const hangAll = (l: PicSite[], next: number) => {
  let n = 0;
  for (const { q } of l.map((q) => ({ q, s: D.nearShare(q.x, q.z, 60) })).sort((p, q) => q.s - p.s)) {
    if (hung.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < next)) continue;
    const v = likePic(q.x, q.z, freeAt(q.x, q.z));
    if (v === undefined) continue;
    hung.push({ x: q.x, z: q.z, v }); n++; D.addToBlock(q.block.id, "nhcPic", [q.x, q.z, q.rot], { y: q.y, w: q.w, v });
  }
  return `${n} of ${l.length}`;
};
console.log(`pictures: ${standing.length} glass cases, docks ${hangAll(dockSites, 60)}, garages ${hangAll(garageSites, 60)}, shops ${hangAll(shopSites, NEXT)}`);

// ---- checks -------------------------------------------------------------------------------------
// Stops the script where a Halo's ring would stand in a building, or a piece over the pavement in a road.
for (const [id, l] of D.streetRecipes) for (const r of l) {
  if (!/^nhc(Halo|Arch|Pylon|Case)$/.test(r.k)) continue;
  const p = at(r), st = D.streets[id], road = st.half - st.kerb;
  for (const k of r.half ? [-(r.half as number), r.half as number] : [0]) { const [x, z] = local(p, 0, k), off = Math.abs(D.G.toStreet(id, x, z)[1]); if (off < road + 0.2) throw new Error(`a ${r.k} at ${x.toFixed(1)}, ${z.toFixed(1)} stands in the road`); }
  if (/^nhc(Halo|Arch)$/.test(r.k)) for (const o of [-4, 0, 4]) { const [x, z] = local(p, 0, o); if (D.topAt(x, z) > 5.5) throw new Error(`a ${r.k} at ${x.toFixed(1)}, ${z.toFixed(1)} stands under a raised deck`); }
  if (r.k === "nhcHalo") for (let a = -11; a <= 11; a++) { const [x, z] = local(p, 0, a); if (D.topAt(x, z) > 15.8 + 11 - Math.sqrt(Math.max(0, 121 - a * a)) - 0.2) throw new Error(`the Halo at ${x.toFixed(1)}, ${z.toFixed(1)} stands in a building`); }
}
for (const b of D.blocks) for (const r of b.recipes) if (/^nhc(House|Tree)$/.test(r.k) && !openAt(at(r), r.k)) throw new Error(`a ${r.k} at ${at(r).slice(0, 2).join(", ")} is not on open ground`);
D.write();
