// Puget Point's dressing script (make dress CITY=port-puget-point): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with, and src/city-port/puget-point-dress.ts
// draws each piece.
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import { frameApply } from "../../src/placed.ts";
import { kerbDoors } from "../../src/city.ts";
import { BAY } from "../../src/facade.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../../src/facilities.ts";
import type { DockLayout } from "../../src/facilities.ts";
import { BLOCK, CURB_H } from "../../src/grid.ts";
import { inGateCorridor } from "../../src/outskirts.ts";
import { FRONT_NODE, RIGHT, frontPt } from "../../src/shapes.ts";

const D = await dresser("port-puget-point");
const G = D.G;

// ---- the landmarks' ground ----------------------------------------------------------------------
// What stands at each is a landmark (marks). Nothing else is put there, and its trees go.
const PUG_MARKS: [x: number, z: number, r: number][] = [[460, -75, 5.5], [529, 92, 5.8], [304, 563, 5.8], [587, -588, 5.8], [-127, 577, 5.8], [416, -145, 4], [438, -145, 4], [427, -145, 4]];
for (const [x, z, r] of PUG_MARKS.slice(0, 5)) { let top = 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) < r) top = Math.max(top, D.topAt(x + a, z + b)); console.log(`landmark at ${x}, ${z}: what stands there is up to ${top.toFixed(1)} m tall`); }
for (const x of [418.6, 435.4]) D.stand(x, -145, 0.8, ["tree"]);
D.addToStreet(D.streetNear(427, -145, "Spruce Ave").id, "pugFeet", [427, -145, 0]);

// ---- the great carvings -------------------------------------------------------------------------
// Each stands `out` m past the last junction of a street that ends at the town's edge or at a park, square to the street
// and facing back along it. The streets are among those that the most visits drive down, spread round the town.
const GREAT_R = 8.5, GREATS: [street: number, end: 0 | 1, out: number, kind: 0 | 1 | 2][] = [   // (kind: 0 a bear, 1 an owl, 2 a salmon)
  [753, 1, 38, 1], [589, 1, 38, 0], [672, 1, 42, 1], [893, 1, 30, 2], [241, 1, 26, 0], [982, 1, 36, 0], [57, 1, 38, 2], [101, 0, 38, 1],
];
const greats = GREATS.map(([id, end, out, kind]) => {
  const st = D.streets[id], s = end * st.len, [x, z] = D.onStreet(id, s), [px, pz] = D.onStreet(id, end ? s - 8 : 8), dx = (x - px) / 8, dz = (z - pz) / 8;
  return { x: x + dx * out, z: z + dz * out, dx, dz, out, kind, name: st.name };
});
// Whether (x, z) is on a great carving's ground, or within `wide` m of the line from it back along its street for `back` m.
const byGreat = (x: number, z: number, back: number, wide: number) => greats.some((g) => { const a = (x - g.x) * g.dx + (z - g.z) * g.dz, o = Math.abs((x - g.x) * g.dz - (z - g.z) * g.dx); return Math.hypot(a, o) < GREAT_R + 1.5 || a < 0 && a > -g.out - back && o < wide; });
for (const g of greats) {
  const bad = new Set<string>();
  for (let k = 0; k < 24; k++) {
    const r = GREAT_R * (k % 2 ? 1 : 0.5), x = g.x + Math.cos(k * Math.PI / 12) * r, z = g.z + Math.sin(k * Math.PI / 12) * r;
    if (D.plan.outline.seaward(x, z)) bad.add("the sea");
    if (D.streets.some((st) => { const q = G.streetPt(st.id, G.toStreet(st.id, x, z)[0], 0); return Math.hypot(q.x - x, q.z - z) < st.half + 0.5; })) bad.add("a street");
    if (inGateCorridor(D.plan, x, z)) bad.add("a road out of town");
    if (D.plan.freewayFrame?.corridor(x, z)) bad.add("the freeway");
    if (D.use().pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5)) bad.add("the truck's way");
    if (D.buildings("lotBuilding").some((b) => { const u = x - b.at[0], v = z - b.at[1], c = Math.cos(b.at[2]), n = Math.sin(b.at[2]); return Math.abs(u * c - v * n) < b.w / 2 + 0.5 && Math.abs(u * n + v * c) < b.d / 2 + 0.5; })) bad.add("a building");
  }
  if (bad.size) throw new Error(`the great carving on ${g.name} stands in ${[...bad].join(" and ")}`);
  D.addToStreet(null, "pugGreat", [g.x, g.z, Math.atan2(g.dx, g.dz)], { kind: g.kind });
  PUG_MARKS.push([g.x, g.z, GREAT_R]);
}
// (The trees and rocks out of town between one and its street make way for it.)
D.edit((r) => { if (r.k === "landTree" || r.k === "rock") { const [cx, cz] = r.t as number[]; if (byGreat(cx * BLOCK + (r.x as number), cz * BLOCK + (r.z as number), 0, 9)) return false; } });
// Crowns and carvings keep clear of what is here: [x, z, radius].
const pugTall: [number, number, number][] = [...PUG_MARKS];

// ---- the districts ------------------------------------------------------------------------------
// Each is a stretch of streets with a mix of pieces of its own, set twice as close as elsewhere.
type PugArea = "timber" | "mill" | "walk" | "yard" | "";
function pugArea(id: number): PugArea {
  const st = D.streets[id], { x, z } = G.streetPt(id, st.len / 2, 0), on = st.name;
  return on === "Spruce Ave" && z > -175 && z < 133 ? "timber" : x > 600 && x < 735 && z > -245 && z < -85 ? "mill" : on === "7th St" && x > 380 && x < 690 ? "walk"
    : on === "12th St" && x > -200 && x < 305 ? "yard" : "";
}
const pugMix: Record<PugArea, string[]> = {
  timber: ["bridge", "gate0", "bridge", "gate1"], mill: ["flume", "gate2"], walk: ["bridge", "gate0"], yard: ["flume", "gate2", "gate0"],
  "": ["gate0", "bridge", "gate1", "flume", "gate3", "gate2", "bridge", "flume"],
};
D.scenic(D.streets.filter((s) => s.inCity && ["timber", "mill"].includes(pugArea(s.id))).map((s) => s.id));

// ---- over the streets ---------------------------------------------------------------------------
// The districts' streets and the busiest others get gateways, flumes and rope bridges.
// Each kind keeps well apart from its like, so that one is an event.
const PUG_BIG = 60, pugLike: [x: number, z: number, kind: string][] = [];
const pugApart = (x: number, z: number, kind: string, d: number) => !pugLike.some(([a, b, k]) => k === kind && Math.hypot(a - x, b - z) < d);
const pugSpans: [number, number][] = [], pugCount: Record<string, number> = {};
let pugBig = 0;
for (const [st] of D.busiest(400).sort(([p], [q]) => Number(!!pugArea(q.id)) - Number(!!pugArea(p.id)))) {
  if (!st.inCity || st.tags?.freeway) continue;
  const area = pugArea(st.id), big = !!area || pugBig < PUG_BIG;
  for (const u of area || st.len > 90 ? [0.28, 0.72] : [0.5]) {
    const at = G.streetPt(st.id, st.len * u, 0), mix = pugMix[area], kind = big ? mix[(pugCount[area] ?? 0) % mix.length] : "";
    if (!big || byGreat(at.x, at.z, 300, 10) || D.topAt(at.x, at.z) > 3 || pugSpans.some(([x, z]) => Math.hypot(x - at.x, z - at.z) < (area ? 60 : 90)) || Math.hypot(at.x - 427, at.z + 145) < 90 || !pugApart(at.x, at.z, kind, area ? 120 : 200)) continue;
    const g = D.gantry(st.id, st.len * u, { r: kind === "flume" ? 0.85 : 0.5, reach: st.len * 0.2, over: ["tree"] });
    if (!g || Math.hypot(g.at[0] - 173, g.at[1] + 108) < 9) continue;   // (a post there is in a crew's work area)
    pugCount[area] = (pugCount[area] ?? 0) + 1; pugSpans.push([g.at[0], g.at[1]]); pugLike.push([g.at[0], g.at[1], kind]);
    const half = Math.round(g.half * 100) / 100;
    pugBig++;
    for (const k of [-1, 1]) { const [x, z] = frameApply({ ox: g.at[0], oz: g.at[1], rot: g.at[2] }, 0, k * half); pugTall.push([x, z, kind === "bridge" ? 2.7 : 1.7]); }
    if (kind.startsWith("gate")) D.addToStreet(st.id, "pugGate", g.at, { half, top: Number(kind[4]) });
    else D.addToStreet(st.id, `pug${kind[0].toUpperCase()}${kind.slice(1)}`, g.at, { half });
  }
}

// ---- the big firs -------------------------------------------------------------------------------
// They take the places of trees. A crown keeps clear of walls, of other crowns and of the street's
// middle, where the high camera rides. Those nearest the streets the truck drives come first.
interface PugTree { x: number; z: number; pit: boolean; r: any; near: number }
const pugPieces = [...pugTall];   // (the gateways' and flumes' posts, the bridges' firs and the landmarks)
const pugTrees = new Map<any, PugTree>(), pugTook = new Map<any, PugTree & { w: number; h: number; o: number }>();
function pugTreeAt(r: any) {
  if (r.k !== "tree") return;
  const at = r.at ?? [r.t[0] * 60, r.t[1] * 60, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x, r.z);
  pugTrees.set(r, { x, z, pit: !!r.pit, r, near: D.nearShare(x, z, 45) });
}
for (const b of D.blocks) b.recipes.forEach(pugTreeAt);
for (const l of D.streetRecipes.values()) l.forEach(pugTreeAt);
for (const t of [...pugTrees.values()].sort((p, q) => q.near - p.near)) {
  if (!D.fits(t.x, t.z) || byGreat(t.x, t.z, 0, 10) || Math.abs(t.x - 427) < 16 && Math.abs(t.z + 145) < 100) continue;   // (none hides the name on the Great Gate)
  const st = D.streetNear(t.x, t.z), off = Math.abs(G.toStreet(st.id, t.x, t.z)[1]), walk = pugArea(st.id) === "walk";
  const w = Math.floor(2 * (t.pit || off < 9.4 ? Math.min(2.5, off - 4.8) : Math.min(3.5, off - 5.4))) / 2;
  if (w < 2 || pugTall.some(([x, z, r]) => Math.hypot(x - t.x, z - t.z) < Math.max(r + w + (t.pit ? 2 : 1), r > 1.8 && r < 4 && !walk ? 11 : 0))) continue;
  if ([0, 1, 2, 3, 4, 5, 6, 7].some((k) => D.topAt(t.x + Math.cos(k * Math.PI / 4) * w * 0.95, t.z + Math.sin(k * Math.PI / 4) * w * 0.95) > 8 + w * 0.2)) continue;
  if (t.pit && !walk && D.rand(t.x, t.z, 4) < 0.12) continue;
  const h = D.rand(t.x, t.z, 1), u = D.rand(t.x, t.z, 2), want = !t.pit && w > 3 && off < 20 ? 3 : u < 0.5 ? 1 : 2;
  // (A tree house, a lantern or a spiral of lights is found here and there.)
  const o = pugApart(t.x, t.z, `fir${want}`, want === 1 ? 45 : walk ? 60 : 170) ? want : 0;
  if (o) pugLike.push([t.x, t.z, `fir${o}`]);
  pugTall.push([t.x, t.z, w]);
  pugTook.set(t.r, { ...t, w, o, h: 2 * Math.round((t.pit ? 17 + h * 7 : 22 + h * 10) / 2) });
}
// The town's few pictures: at most one to a building, a good way apart, and no picture twice in a view.
// A shop has one over a window or on a sign that hangs out over the pavement. A works, a warehouse and
// a dock have one on a wall or a shut door. Houses have none.
const pugArts: [x: number, z: number, f: number][] = [];
function pugArtAt(x: number, z: number, apart: number): number {
  let best = 0, far = 150;
  for (let f = 1; f < 12; f++) {
    const d = Math.min(1e4 + D.rand(x, z, 20 + f), ...pugArts.filter((a) => a[2] === f).map((a) => Math.hypot(a[0] - x, a[1] - z)));
    if (d > far) { far = d; best = f; }
  }
  if (!best || pugArts.some((a) => Math.hypot(a[0] - x, a[1] - z) < apart)) return 0;
  pugArts.push([x, z, best]);
  return best;
}
const pugDoors = D.blocks.flatMap(({ b }) => b.inCity && !b.water ? kerbDoors(D.plan, b.kx, b.kz).flatMap((d) => d ? [d] : []) : []);
const pugCands: { near: number; put: () => void }[] = [];
for (const b of D.blocks) for (const r of b.recipes) {
  const at = r.at, q = r.rect as number[] | undefined;
  if (!at) continue;
  const F = { ox: at[0], oz: at[1], rot: at[2] }, big = r.k === "warehouse" || r.use === "works";
  if (r.k === "dock") {   // on a shut door near a bay that trucks use
    const L = r.L as unknown as DockLayout, used = dockUsedBays(L), h = dockDoorH(L), i = L.bays.findIndex((_, k) => !used.includes(k) && used.some((u) => Math.abs(u - k) < 3));
    if (i < 0) continue;
    const [x, z] = frameApply(F, ...frontPt(L.side, L.bays[i], L.wall - 0.1)), [rx, rz] = RIGHT[FRONT_NODE[L.side][2]];
    pugCands.push({ near: D.nearShare(x, z, 45), put: () => { const f = pugArtAt(x, z, 70); if (f) D.addToBlock(b.id, "pugArt", [x, z, F.rot + Math.atan2(rx, rz)], { f, w: Math.round(Math.min(2 * dockDoorW(L) - 0.4, h * 1.15) * 10) / 10, y: Math.round((DOCK_PLATFORM + h * 0.5) * 100) / 100 }); } });
  } else if (q && (big || r.k === "lotBuilding" && r.use === "shop")) {
    const [x0, z0, x1, z1] = q, w = x1 - x0, d = z1 - z0, front = r.k === "warehouse" ? r.yardSide as number : 2, top = D.topAt(...frameApply(F, (x0 + x1) / 2, (z0 + z1) / 2));
    if (big) {   // in the middle of a side wall that the street sees
      const W = Math.round(Math.min(5.5, d - 3, (top - 2) / 0.78) * 10) / 10;
      if (W < 3) continue;
      for (const [k, x, turn] of [[1, x1, -Math.PI / 2], [3, x0, Math.PI / 2]]) {
        const [X, Z] = frameApply(F, x, (z0 + z1) / 2), [ax, az] = frameApply(F, x + (k === 1 ? 5 : -5), (z0 + z1) / 2);
        if (k === front || D.topAt(ax, az) > 2.5) continue;
        pugCands.push({ near: D.nearShare(X, Z, 45), put: () => { const f = pugArtAt(X, Z, 80); if (f) D.addToBlock(b.id, "pugArt", [X, Z, F.rot + turn], { f, w: W, y: Math.round((W * 0.39 + 1.5) * 100) / 100 }); } });
      }
    } else if (w > 7) {
      const c = Math.cos(F.rot), s = Math.sin(F.rot), n = Math.max(1, Math.round(w / BAY));
      const own = pugDoors.map((e) => { const dx = e.x - F.ox, dz = e.z - F.oz; return [dx * c - dz * s, dx * s + dz * c, e.half]; }).find(([u, v]) => u > x0 && u < x1 && Math.abs(v - z0) < 1.2);
      const [door, half] = own ? [own[0], own[2]] : [x0 + w * (n > 1 ? Math.round(n / 2) / n : 0.5), 0.85], k = x1 - door > door - x0 ? 1 : -1;
      const room = (k > 0 ? x1 - door : door - x0) - half - 0.6, W = Math.round(Math.min(2.7, room) * 10) / 10, hang = D.rand(F.ox + x0, F.oz + z0, 31) < 0.5;
      if (W < 1.8) continue;
      const [X, Z] = frameApply(F, hang ? (k > 0 ? x1 - 0.5 : x0 + 0.5) : door + k * (half + 0.3 + W / 2), z0);
      pugCands.push({ near: D.nearShare(X, Z, 45), put: () => { const f = pugArtAt(X, Z, 45); if (f) D.addToBlock(b.id, "pugArt", [X, Z, F.rot], hang ? { f, w: 1.6, y: CURB_H + 6.2, hang: 1 } : { f, w: W, y: Math.round((CURB_H + 0.85 + W * 0.39) * 100) / 100 }); } });
    }
  }
}
for (const c of pugCands.sort((p, q) => q.near - p.near)) c.put();
console.log(`${pugArts.length} pictures, of ${pugCands.length} places for one`);
let pugGone = 0;
const pugYoung: (PugTree & { w: number; h: number; o: number })[] = [];
D.edit((r) => {
  const t = pugTrees.get(r);
  if (!t) return;
  if (PUG_MARKS.some(([x, z, d]) => Math.hypot(x - t.x, z - t.z) < d + 1) || byGreat(t.x, t.z, 0, 7)) return false;
  if (!pugTook.has(r)) {
    // (Every other stock tree stays, but for one that would stand in a piece of the town's own. A low conifer on a
    // pavement hides the street from a camera beside the truck, so a young fir with a bare trunk takes its place.)
    if (pugPieces.some(([x, z, d]) => Math.hypot(x - t.x, z - t.z) < d + (t.pit ? 0.4 : 1.2))) { pugGone++; return false; }
    if (!t.pit || r.kind === 2) return;
    pugYoung.push({ ...t, w: 1.8, h: 9 + Math.floor(D.rand(t.x, t.z, 8) * 3), o: 4 });
  }
  if (!t.pit) return false;
  r.k = "pit"; for (const f of ["h", "r", "kind", "g", "y", "c", "pit"]) delete r[f];
});
for (const t of [...pugTook.values(), ...pugYoung]) {
  const b = D.blockAt(t.x, t.z), st = D.streetNear(t.x, t.z), p = G.streetPt(st.id, G.toStreet(st.id, t.x, t.z)[0], 0);
  const at: Place = [t.x, t.z, Math.atan2(t.x - p.x, t.z - p.z)];   // (its lantern to the street: local -z)
  const f = { h: t.h, w: t.w, g: t.r.g ?? 0, ...(t.r.y !== undefined ? { y: t.r.y } : {}), ...(t.o ? { o: t.o } : {}) };
  if (b && !t.pit) D.addToBlock(b.id, "pugFir", at, f); else D.addToStreet(st.id, "pugFir", at, f);
}

// ---- the pavements and the lots' edges ----------------------------------------------------------
// Along every street, those the truck drives most first: carvings on the pavements, and log decks and small lookouts on the open ground behind them.
let pugCarve = 0, pugHuts = 0;
const pugUse = D.use(), pugWent = [...new Map(pugUse.pts.map((p) => [`${Math.round(p[0])},${Math.round(p[1])}`, p])).values()];
const pugFaces = D.blocks.filter((b) => b.b.inCity && !b.b.water).flatMap((b) => D.faces(b.id).map((f) => ({ b, f, s: pugUse.streets.get(f >> 1) ?? 0 }))).sort((p, q) => q.s - p.s);
for (const { b, f, s: pugDrives } of pugFaces) {
  const area = pugArea(f >> 1), [a0, a1] = D.span(f), mid = D.onFace(f, (a0 + a1) / 2);
  pugUse.pts = pugWent.filter((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < a1 - a0 + 12);   // (strips looks through them all at every step)
  if (pugDrives && pugApart(mid[0], mid[1], "carving", area ? 130 : 170)) for (const [x, z, rot] of D.kerbSpots(f, { r: 0.85, out: 2.0, every: 30, max: 1 })) { D.addToStreet(f >> 1, "pugCarving", [x, z, rot], { kind: [0, 2, 1, 3][pugCarve++ % 4], size: 1.15 }); pugLike.push([x, z, "carving"]); }
  // (A log deck belongs by a works, and a lookout stands where there is room on its own.)
  const works = b.recipes.some((r) => r.use === "works" || r.k === "warehouse"), piece = works ? "logs" : "hut";
  if (!pugDrives || b.district === "residential" && D.rand(mid[0], mid[1], 7) > 0.4 || !pugApart(mid[0], mid[1], piece, works ? 80 : 200)) continue;
  for (const s of D.strips(f, { depth: 3.4, min: 4.4 }).slice(0, 1)) {
    for (const dx of Array.from({ length: Math.max(1, Math.ceil(s.len - 3.6)) }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2))) {
      const room = s.len / 2 - Math.abs(dx), [x, z] = frameApply({ ox: s.at[0], oz: s.at[1], rot: s.at[2] }, dx, 0), n = Math.min(4, Math.floor(2 * room / 1.15));
      if (room < 1.8 || pugTall.some(([a, c, r]) => Math.hypot(a - x, c - z) < Math.max(r, 2) * 0.8 + 1.7)) continue;
      if (works && n < 3) continue;
      if (works) D.addToBlock(b.id, "pugLogs", [x, z, s.at[2]], { n, rows: Math.min(3, n - 1), deep: 3 });
      else D.addToBlock(b.id, "pugHut", [x, z, s.at[2]], { c: pugHuts++ % 3 });
      pugLike.push([x, z, piece]);
      pugTall.push([x, z, 2]);
      break;
    }
  }
}
console.log(`${pugFaces.filter((f) => f.s).length} of ${pugFaces.length} faces are on streets that the truck drives`);
console.log(`spans by district: ${JSON.stringify(pugCount)}; ${pugTrees.size} stock trees, of which ${pugTook.size} are big firs, ${pugYoung.length} are young firs and ${pugGone} are gone, ${[...pugTook.values()].filter((t) => t.o === 3).length} with a house`);
D.write();
