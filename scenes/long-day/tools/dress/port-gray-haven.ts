// Gray Haven's dressing script (make dress CITY=port-gray-haven): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with, and src/city-port/gray-haven-dress.ts
// draws each piece.
// (The kit comes first: it loads the cities' dressings in the order the scene does.)
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import { kerbDoors } from "../../src/city.ts";
import { frontRect, standBox } from "../../src/citykit.ts";
import { GARAGE_DOOR } from "../../src/facilities.ts";
import type { DockLayout, StandLayout } from "../../src/facilities.ts";
import { GARAGE_H } from "../../src/route.ts";
import { BAY } from "../../src/facade.ts";
import { frameApply } from "../../src/placed.ts";
import { frontPt } from "../../src/shapes.ts";
import { GRY_MARKS } from "../../src/city-port/gray-haven-dress.ts";
import { GRY_ON } from "../../src/city-port/gray-haven-art.ts";

const D = await dresser("port-gray-haven"), G = D.G, cm = (v: number) => Math.round(v * 100) / 100;

// ---- the districts ------------------------------------------------------------------------------
// Whalebone Walk is an avenue of ribs on the street that every visit comes in by. The Fish Market hangs
// its catch over 2nd St, and the Boatyard slings dories over 7th St.
type GryArea = "bones" | "market" | "yard" | "";
function gryArea(id: number): GryArea {
  const st = D.streets[id], { x } = G.streetPt(id, st.len / 2, 0);
  return st.name === "1st St" && x < -330 ? "bones" : st.name === "2nd St" && x > 60 && x < 440 ? "market" : st.name === "7th St" && x > 420 ? "yard" : "";
}
D.scenic(D.streets.filter((s) => s.inCity && ["market", "bones"].includes(gryArea(s.id))).map((s) => s.id));
const U = D.use();   // (after the scenic streets, which change the routes)

// ---- the landmarks ------------------------------------------------------------------------------
// Each stands on a lawn or a flat roof, clear of the streets, the water and everything else that stands.
const GRY_FOOT = { light: 5, trawler: 9 }, gryTall: [number, number, number][] = [];
for (const m of GRY_MARKS) {
  const r = GRY_FOOT[m.name], b = G.blockAt(m.x, m.z), ring = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => [0.5, 1].map((q) => [m.x + Math.cos(k * Math.PI / 4) * r * q, m.z + Math.sin(k * Math.PI / 4) * r * q]));
  const bad = !b || !!b.water || ring.some(([x, z]) => { const q = G.blockAt(x, z); return !q || q.id !== b.id || (m.y ? Math.abs(D.topAt(x, z) - m.y) > 0.2 : false); });
  if (bad) throw new Error(`the ${m.name} at ${m.x}, ${m.z} does not stand on one lawn or one flat roof`);
  gryTall.push([m.x, m.z, r + 1]);
}
D.edit((r, { block }) => {   // (The lawn under one loses its trees.)
  if (!block || (r.k !== "tree" && r.k !== "conifer")) return;
  const at = r.at!, [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number);
  if (GRY_MARKS.some((m) => !m.y && Math.hypot(m.x - x, m.z - z) < GRY_FOOT[m.name] + 1.5)) return false;
});

// ---- the walls ----------------------------------------------------------------------------------
// Every wall that a street can see gets its pictures at eye level, clear of its doors. Each picture is the one
// whose like is farthest away.
interface GryBox { x0: number; z0: number; x1: number; z1: number; at: Place; block: number; use: number; front: number; top: number; skip: number[]; face: (x: number, z: number) => boolean }
const gryBoxes: GryBox[] = [], grySides = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const gryBox = (rect: number[], at: Place, block: number, use: number, front: number, top: number, skip: number[] = []) => {
  const inv = (x: number, z: number): [number, number] => { const dx = x - at[0], dz = z - at[1], c = Math.cos(at[2]), s = Math.sin(at[2]); return [c * dx - s * dz, s * dx + c * dz]; };
  const [x0, z0, x1, z1] = rect;
  gryBoxes.push({ x0, z0, x1, z1, at, block, use, front, top, skip, face: (x, z) => { const [a, c] = inv(x, z); return a > x0 - 0.05 && a < x1 + 0.05 && c > z0 - 0.05 && c < z1 + 0.05; } });
};
const GRY_SIDE = [2, 0, 3, 1];   // (a block's side as a rectangle's: citykit.ts FACE_OF)
for (const b of D.blocks) for (const r of b.recipes) {
  const at = r.at as Place, rect = r.rect as number[];
  if (r.k === "shop") gryBox(rect, at, b.id, 0, r.side as number, 4.35 + 3.4 * ((r.floors as number) - 1));
  else if (r.k === "house") gryBox(rect, at, b.id, 1, r.front as number, 3 * (r.floors as number) + 0.15);
  else if (r.k === "court") gryBox(rect, at, b.id, 3, r.side as number, 3.5 + 3.2 * ((r.floors as number) - 1));
  else if (r.k === "podiumTower") gryBox(rect, at, b.id, 3, r.front as number, 5.1 + 3.6 * ((r.pod as number) - 1));
  else if (r.k === "warehouse") { gryBox(rect, at, b.id, 2, -1, r.height as number, [r.yardSide as number]); const A = r.annex as { rect: number[]; side: number } | undefined; if (A) gryBox(A.rect, at, b.id, 3, A.side, 6.7); }
  else if (r.k === "dock") { const L = r.L as DockLayout, q = frontRect(L.side, L.a0, L.a1, L.wall, 39.5); gryBox([q.x0, q.z0, q.x1, q.z1], at, b.id, 2, -1, D.roof(b.id)?.y ?? 6, [GRY_SIDE[L.side]]); }
  else if (r.k === "garage") gryBox([18, 18, 60, 60], at, b.id, 9, -1, 9, [0, 1, 2, 3]);
}
const gryIn = new Map<number, GryBox[]>();
for (const q of gryBoxes) gryIn.set(q.block, [...(gryIn.get(q.block) ?? []), q]);
const gryPlaced: [number, number][][] = Array.from({ length: 17 }, () => []);
const gryKind = (x: number, z: number, n = 17) => {
  let best = 0, bd = -1;
  for (let k = 0; k < n; k++) { let d = 160 + D.rand(x, z, k) * 60; for (const [a, c] of gryPlaced[k]) d = Math.min(d, Math.hypot(a - x, c - z)); if (d > bd) { bd = d; best = k; } }
  gryPlaced[best].push([x, z]);
  return best;
};
let gryPics = 0, gryWalls = 0;
D.cap = 15_000;
for (const q of gryBoxes) {
  const b = D.blocks.find((e) => e.id === q.block)!, doors = kerbDoors(D.plan, b.b.kx, b.b.kz).filter((d) => !!d);
  for (let side = 0; side < 4; side++) {
    if (q.skip.includes(side)) continue;
    const [lx, lz] = grySides[side], along = side % 2 ? q.z1 - q.z0 : q.x1 - q.x0, mid = [lx ? (lx > 0 ? q.x1 : q.x0) : (q.x0 + q.x1) / 2, lz ? (lz > 0 ? q.z1 : q.z0) : (q.z0 + q.z1) / 2];
    const [x, z] = frameApply({ ox: q.at[0], oz: q.at[1], rot: q.at[2] }, mid[0], mid[1]), rot = q.at[2] + Math.atan2(-lx, -lz), f = { ox: x, oz: z, rot }, P = (u: number, o: number) => frameApply(f, u, -o);
    const others = (gryIn.get(q.block) ?? []).filter((e) => e !== q), shut = (u: number, o: number) => { const [a, c] = P(u, o); return others.some((e) => e.face(a, c)); };
    const open = (u: number) => { for (let o = 0.6; o < 21; o += 1.4) { if (shut(u, o)) return false; if (!G.blockAt(...P(u, o))) return true; } return false; };
    if (![-0.3, 0, 0.3].some((k) => open(along * k)) || !D.fits(x, z)) continue;
    // (A house's front door is the middle bay of its front: facade.ts facadeBox.)
    const gaps: [number, number][] = doors.flatMap((d) => { const dx = d!.x - x, dz = d!.z - z, u = Math.cos(rot) * dx - Math.sin(rot) * dz, o = -(Math.sin(rot) * dx + Math.cos(rot) * dz); return Math.abs(o) < 2 ? [[u, d!.half + 0.45] as [number, number]] : []; });
    if (side === q.front && (q.use === 1 || q.use === 3)) { const bays = Math.max(1, Math.round(along / BAY)); gaps.push([along / 2 - (Math.floor(bays / 2) + 0.5) / bays * along, along / bays / 2 + 0.1]); }
    const low = q.use === 1 && q.top < 4, size = low ? 1.7 : q.use === 1 ? 2.1 : q.use === 0 ? 2.5 : 3, y = low ? 1.15 : q.use > 1 ? 2.05 : q.use ? 1.75 : 1.9, pics: number[][] = [];
    for (const w of q.use === 1 ? [size, size * 0.75, size * 0.58] : [size, size * 0.75]) for (let u = -along / 2 + w / 2 + 0.35; u <= along / 2 - w / 2 - 0.35; u += 0.4) {
      if (pics.some((p) => Math.abs(p[0] - u) < (p[3] + w) / 2 + (q.use === 1 ? 1.2 : 1.7)) || gaps.some(([a, h]) => Math.abs(a - u) < h + w / 2 + 0.15) || [-w / 2, 0, w / 2].some((e) => shut(u + e, 0.4)) || !open(u)) continue;
      if (q.use === 1 && pics.length > 1) break;
      const [a, c] = P(u, 0), k = gryKind(a, c); pics.push([cm(u), k, GRY_ON[k][Math.floor(D.rand(a, c, 3) * GRY_ON[k].length)], cm(w), y]); gryPics++;
    }
    const v = Math.floor(D.rand(x, z, 7) * 400), roofed = q.use === 0 && side === q.front && along > 5.5, high = D.topAt(...P(0, -1.2)), plain = !roofed || v % 4 === 3 || high > q.top + 0.8;
    D.addToBlock(q.block, "gryWall", [x, z, rot], { w: cm(along), top: cm(q.top), use: q.use === 0 && plain ? 4 : q.use, pics, v }); gryWalls++;
  }
}
// One picture, `w` wide, on a wall in a block side's frontage frame: the wall is at (a, n) and faces (da, dn), and
// the picture hangs `off` clear of it with its middle `y` over the pavement.
const gryHang = (block: number, at: Place, side: number, a: number, n: number, da: number, dn: number, off: number, w: number, y: number) => {
  const [x0, z0] = frontPt(side, a, n), [x1, z1] = frontPt(side, a + da, n + dn), lx = x1 - x0, lz = z1 - z0;
  const [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, x0 + lx * off, z0 + lz * off), k = gryKind(x, z); gryPics++;
  D.addToBlock(block, "gryWall", [cm(x), cm(z), at[2] + Math.atan2(-lx, -lz)], { w: cm(w), top: 3, use: 2, pics: [[0, k, GRY_ON[k][0], cm(w), y]], v: 0 });
};
for (const b of D.blocks) for (const r of [...b.recipes]) {
  const at = r.at as Place;
  // A stand at a kerb, such as a bait shack or a container, has a painted shutter over its window and a picture on
  // each end. The truck stops right beside one. (A forklift's container has doors for a front: districts.ts buildStand.)
  if (r.k === "stand") {
    const L = r.L as StandLayout, { a0, a1, n0, n1 } = standBox(L), box = L.stand === "container", mid = (n0 + n1) / 2, end = Math.min(2.4, n1 - n0 - 0.6);
    const wide = (kerbDoors(D.plan, b.b.kx, b.b.kz)[L.side]?.half ?? 0) > 0.6;
    if (!(box && L.forklift)) gryHang(b.id, at, L.side, box ? 27.8 : wide ? 27.35 : 27, n0, 0, -1, 0.12, box ? 2 : wide ? 1.2 : 1.7, 1.5);
    for (const f of [-1, 1]) gryHang(b.id, at, L.side, f < 0 ? a0 : a1, mid, f, 0, 0.06, end, 1.6);
  }
  // The stair tower on a garage's roof has one on either side of its door and one on each end (garage.ts buildGarage).
  if (r.k === "garage") for (const f of [-1, 1]) {
    gryHang(b.id, at, r.side as number, GARAGE_DOOR[0] + f * 1.83, GARAGE_DOOR[1], 0, -1, 0, 1.9, GARAGE_H + 1.5);
    gryHang(b.id, at, r.side as number, GARAGE_DOOR[0] + f * 3, 41.1, f, 0, 0, 1.3, GARAGE_H + 1.5);
  }
}
for (const b of D.blocks) for (const r of [...b.recipes]) {
  if (r.k === "dock") D.addToBlock(b.id, "gryDock", r.at as Place, { L: r.L, v: Math.floor(D.rand(b.x, b.z, 2) * 17), top: cm(D.roof(b.id)?.y ?? 6) });
}

// ---- over the streets ---------------------------------------------------------------------------
D.cap = 14_000;
const gryMix: Record<GryArea, string[]> = { bones: ["gryArch"], market: ["gryLine", "gryLine", "gryFloats"], yard: ["gryDory", "gryFloats"], "": ["gryArch", "gryLine", "gryFloats", "gryDory", "gryLine", "gryFloats", "gryArch", "gryFloats"] };
const grySpans: [number, number, string][] = [], gryCount: Record<string, number> = {};
for (const [st] of D.busiest(460).sort(([p], [q]) => Number(!!gryArea(q.id)) - Number(!!gryArea(p.id)))) {
  if (!st.inCity || st.tags?.elevated || st.tags?.freeway || st.len < 34) continue;
  const area = gryArea(st.id), n = area ? Math.max(2, Math.floor(st.len / (area === "bones" ? 15 : 22))) : 1;
  for (let i = 0; i < n; i++) {
    const s = st.len * (i + 0.5) / n, p = G.streetPt(st.id, s, 0), kind = gryMix[area][(gryCount[area] ?? 0) % gryMix[area].length];
    if (D.topAt(p.x, p.z) > 3 || grySpans.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < (area ? 11 : 38))) continue;
    const g = D.gantry(st.id, s, { r: kind === "gryArch" ? 0.55 : 0.2, reach: area ? 6 : 14 });
    if (!g) continue;
    gryCount[area] = (gryCount[area] ?? 0) + 1; grySpans.push([g.at[0], g.at[1], kind]);
    D.addToStreet(st.id, kind, g.at, { half: cm(g.half), ...(kind === "gryArch" ? {} : { v: grySpans.length }) });
  }
}

// ---- the pavements and the ground behind them ----------------------------------------------------
// (A dock's whole yard stays empty, from its platform out to the street: any of its bays may take a truck.)
const gryYards = D.blocks.flatMap((b) => b.recipes.filter((r) => r.k === "dock").map((r) => { const L = r.L as DockLayout; return { at: r.at as Place, q: frontRect(L.side, L.a0, L.a1, 0, L.edge) }; }));
const gryInYard = (x: number, z: number, r: number) => gryYards.some(({ at, q }) => { const dx = x - at[0], dz = z - at[1], c = Math.cos(at[2]), s = Math.sin(at[2]), a = c * dx - s * dz, n = s * dx + c * dz; return a > q.x0 - r && a < q.x1 + r && n > q.z0 - r && n < q.z1 + r; });
let gryN = 0, gryB = 0;
type GryItem = { x: number; z: number; r: number; kind: number };
const gryKit = D as unknown as { stands: GryItem[]; keeps: GryItem[] }, gryKeeps = gryKit.keeps;
const gryWent = U.streets, gryFaces = D.blocks.filter((b) => b.b.inCity && !b.b.water).flatMap((b) => D.faces(b.id).map((f) => ({ b, f, s: gryWent.get(f >> 1) ?? 0 }))).sort((p, q) => q.s - p.s);
const gryPtsAll = [...new Map(U.pts.map((p) => [`${Math.round(p[0])},${Math.round(p[1])}`, p])).values()];
for (const { b, f, s } of gryFaces) {
  const [a0, a1] = D.span(f), mid = D.onFace(f, (a0 + a1) / 2);
  // (The kit looks through all that stands in the city at every step, so it is given what is near.)
  const all = gryKit.stands, close = (q: GryItem) => Math.hypot(q.x - mid[0], q.z - mid[1]) < (a1 - a0) / 2 + 30 + q.r, by = all.map(close), rest = all.filter((_, i) => !by[i]);
  gryKit.stands = all.filter((_, i) => by[i]); gryKit.keeps = gryKeeps.filter(close);
  U.pts = gryPtsAll.filter((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < a1 - a0 + 12);   // (strips looks through them all at every step)
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.82, every: 24, max: s ? 2 : 1 })) if (gryN++ % 2) D.addToStreet(f >> 1, "gryPots", [x, z, rot], { n: 1, v: gryN % 12 }); else D.addToStreet(f >> 1, "gryBuoy", [x, z, rot], { v: gryB++ % 3 });
  if (!s) { gryKit.stands = [...rest, ...gryKit.stands]; continue; }
  const far = (x: number, z: number, r: number) => !gryInYard(x, z, r) && !gryTall.some(([a, c, q]) => Math.hypot(a - x, c - z) < q + r);
  for (const t of D.strips(f, { depth: 2.9, min: 6.6 }).slice(0, 2)) {
    const len = t.len > 10 ? 9 : t.len > 8.4 ? 7.6 : 6;
    if (far(t.at[0], t.at[1], len / 2)) { D.addToBlock(b.id, "gryBoat", t.at, { len, v: gryN++ % 24 }); gryTall.push([t.at[0], t.at[1], len / 2 + 0.5]); }
  }
  for (const t of D.strips(f, { depth: 1.3, min: 3.2 }).slice(0, 3)) {
    const big = t.len > 5.4;
    if (far(t.at[0], t.at[1], big ? 2.5 : 1.5)) { D.addToBlock(b.id, big && gryN % 3 ? "gryRack" : "gryPots", t.at, big && gryN % 3 ? { v: gryN % 8 } : { n: Math.min(4, Math.floor(t.len / 1.2)), v: gryN % 12 }); gryN++; gryTall.push([t.at[0], t.at[1], 2.6]); }
  }
  gryKit.stands = [...rest, ...gryKit.stands];
}
U.pts = gryPtsAll; gryKit.keeps = gryKeeps;
// Shoals of fish painted along every pavement. They lie flat, so they may cross a crew's work area, and they keep
// clear of the trees' pits.
D.cap = Infinity;
const gryPits: [number, number][] = [];
for (const l of D.streetRecipes.values()) for (const r of l) if (r.k === "pit" || (r.k === "tree" && r.pit)) { const at = r.at ?? [(r.t as number[])[0] * 60, (r.t as number[])[1] * 60, 0]; gryPits.push(frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number)); }
let gryFish = 0;
for (const b of D.blocks.filter((q) => q.b.inCity && !q.b.water)) for (const f of b.b.faces) {
  const [a0, a1] = D.span(f), kerb = G.streets[f >> 1].kerb;
  for (let a = a0 + 4; a < a1 - 3.5; a += 8.5) {
    const at = [0, 1.6, -1.6, 3].map((d) => D.onFace(f, a + d, kerb / 2)).find(([x, z]) => !gryPits.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.1));
    if (at) { D.addToStreet(f >> 1, "gryShoal", at, { n: 6, v: gryFish++ % 6 }); }
  }
}

// ---- the roofs ----------------------------------------------------------------------------------
let gryStacks = 0;
for (const { b } of D.blocks.filter((q) => q.recipes.some((r) => r.k === "dock" || r.k === "warehouse")).map((b) => ({ b, s: D.nearShare(b.x, b.z) })).sort((p, q) => q.s - p.s).slice(0, 60)) {
  const r = D.roof(b.id);
  if (!r) continue;
  for (const [x, z] of [[r.x0 + 4, r.z0 + 4], [r.x1 - 4, r.z0 + 4], [r.x0 + 4, r.z1 - 4], [r.x1 - 4, r.z1 - 4]]) {
    if ([[-1.2, 0], [1.2, 0], [0, -1.2], [0, 1.2], [0, 0]].some(([a, c]) => Math.abs(D.topAt(x + a, z + c) - r.y) > 0.1) || gryTall.some(([a, c, q]) => Math.hypot(a - x, c - z) < q + 2)) continue;
    D.addToStreet(D.streetNear(x, z).id, "gryStack", [x, z, 0], { h: 8, y: cm(r.y - 0.1) }); gryStacks++; break;
  }
}
const gryBy: Record<string, number> = {}; for (const [, , k] of grySpans) gryBy[k] = (gryBy[k] ?? 0) + 1;
console.log(`${gryWalls} walls with ${gryPics} pictures; over the streets ${JSON.stringify(gryBy)}, by district ${JSON.stringify(gryCount)}; ${gryStacks} stacks`);
for (const b of D.blocks) for (const r of b.recipes) if (["gryBoat", "gryRack", "gryPots"].includes(r.k) && gryInYard(r.at![0], r.at![1], 1)) throw new Error(`a ${r.k} at ${r.at![0]}, ${r.at![1]} stands in a dock's yard`);
D.write();
