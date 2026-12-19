// Puget Point's dressing script (make dress CITY=port-puget-point): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with, and src/city-port/puget-point-dress.ts
// draws each piece.
import { dresser } from "./kit.ts";
import type { Place } from "./kit.ts";
import { frameApply } from "../../src/placed.ts";

const D = await dresser("port-puget-point");
const G = D.G;

// ---- the landmarks' ground ----------------------------------------------------------------------
// What stands at each is a landmark (marks). Nothing else is put there, and its trees go.
const PUG_MARKS: [x: number, z: number, r: number][] = [[460, -75, 5.5], [529, 92, 5.8], [304, 563, 5.8], [587, -588, 5.8], [-127, 577, 5.8], [416, -145, 4], [438, -145, 4], [427, -145, 4]];
for (const [x, z, r] of PUG_MARKS.slice(0, 5)) { let top = 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) < r) top = Math.max(top, D.topAt(x + a, z + b)); console.log(`landmark at ${x}, ${z}: what stands there is up to ${top.toFixed(1)} m tall`); }
for (const x of [418.6, 435.4]) D.stand(x, -145, 0.8, ["tree"]);
D.addToStreet(D.streetNear(427, -145, "Spruce Ave").id, "pugFeet", [427, -145, 0]);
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
  timber: ["bridge", "gate0", "bridge", "gate1"], mill: ["flume", "gate2"], walk: ["bridge", "string"], yard: ["flume", "gate2", "gate0"],
  "": ["gate0", "bridge", "gate1", "flume", "gate3", "gate2", "bridge", "flume"],
};
D.scenic(D.streets.filter((s) => s.inCity && ["timber", "mill"].includes(pugArea(s.id))).map((s) => s.id));

// ---- over the streets ---------------------------------------------------------------------------
// The districts' streets and the busiest others get gateways, flumes and rope bridges, and the rest
// get lanterns.
const PUG_BIG = 120;
const pugSpans: [number, number][] = [], pugCount: Record<string, number> = {};
let pugBig = 0;
for (const [st] of D.busiest(400).sort(([p], [q]) => Number(!!pugArea(q.id)) - Number(!!pugArea(p.id)))) {
  if (!st.inCity || st.tags?.freeway) continue;
  const area = pugArea(st.id), big = !!area || pugBig < PUG_BIG;
  for (const u of area || st.len > 90 ? [0.28, 0.72] : [0.5]) {
    const at = G.streetPt(st.id, st.len * u, 0), mix = pugMix[area], kind = big ? mix[(pugCount[area] ?? 0) % mix.length] : "string";
    if (D.topAt(at.x, at.z) > 3 || pugSpans.some(([x, z]) => Math.hypot(x - at.x, z - at.z) < (area ? 22 : 34)) || Math.hypot(at.x - 427, at.z + 145) < 22) continue;
    const g = D.gantry(st.id, st.len * u, { r: kind === "flume" ? 0.85 : big ? 0.5 : 0.2, reach: st.len * 0.2, over: ["tree"] });
    if (!g || Math.hypot(g.at[0] - 173, g.at[1] + 108) < 9) continue;   // (a post there is in a crew's work area)
    pugCount[area] = (pugCount[area] ?? 0) + 1; pugSpans.push([g.at[0], g.at[1]]);
    const half = Math.round(g.half * 100) / 100;
    if (big) pugBig++;
    if (kind !== "string") for (const k of [-1, 1]) { const [x, z] = frameApply({ ox: g.at[0], oz: g.at[1], rot: g.at[2] }, 0, k * half); pugTall.push([x, z, kind === "bridge" ? 2.7 : 1.7]); }
    if (kind.startsWith("gate")) D.addToStreet(st.id, "pugGate", g.at, { half, top: Number(kind[4]) });
    else D.addToStreet(st.id, `pug${kind[0].toUpperCase()}${kind.slice(1)}`, g.at, { half });
  }
}

// ---- the big firs -------------------------------------------------------------------------------
// They take the places of trees. A crown keeps clear of walls, of other crowns and of the street's
// middle, where the high camera rides. Those nearest the streets the truck drives come first.
interface PugTree { x: number; z: number; pit: boolean; r: any; near: number }
const pugTrees = new Map<any, PugTree>(), pugTook = new Map<any, PugTree & { w: number; h: number; o: number }>();
function pugTreeAt(r: any) {
  if (r.k !== "tree") return;
  const at = r.at ?? [r.t[0] * 60, r.t[1] * 60, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x, r.z);
  pugTrees.set(r, { x, z, pit: !!r.pit, r, near: D.nearShare(x, z, 45) });
}
for (const b of D.blocks) b.recipes.forEach(pugTreeAt);
for (const l of D.streetRecipes.values()) l.forEach(pugTreeAt);
for (const t of [...pugTrees.values()].sort((p, q) => q.near - p.near)) {
  if (!D.fits(t.x, t.z)) continue;
  const st = D.streetNear(t.x, t.z), off = Math.abs(G.toStreet(st.id, t.x, t.z)[1]), walk = pugArea(st.id) === "walk";
  const w = Math.floor(2 * (t.pit || off < 9.4 ? Math.min(2.5, off - 4.8) : Math.min(3.5, off - 5.4))) / 2;
  if (w < 2 || pugTall.some(([x, z, r]) => Math.hypot(x - t.x, z - t.z) < Math.max(r + w + (t.pit ? 2 : 1), r > 1.8 && r < 4 && !walk ? 11 : 0))) continue;
  if ([0, 1, 2, 3, 4, 5, 6, 7].some((k) => D.topAt(t.x + Math.cos(k * Math.PI / 4) * w * 0.95, t.z + Math.sin(k * Math.PI / 4) * w * 0.95) > 8 + w * 0.2)) continue;
  if (t.pit && !walk && D.rand(t.x, t.z, 4) < 0.12) continue;
  const h = D.rand(t.x, t.z, 1), u = D.rand(t.x, t.z, 2), o = !t.pit && w > 3 && off < 20 && u < 0.35 ? 3 : u < 0.6 ? 1 : u < (walk ? 1 : 0.78) ? 2 : 0;
  pugTall.push([t.x, t.z, w]);
  pugTook.set(t.r, { ...t, w, o, h: 2 * Math.round((t.pit ? 17 + h * 7 : 22 + h * 10) / 2) });
}
D.edit((r) => {
  const t = pugTrees.get(r);
  if (!t) return;
  if (PUG_MARKS.some(([x, z, d]) => Math.hypot(x - t.x, z - t.z) < d + 1)) return false;
  // (A low conifer on a pavement hides the street from a camera beside the truck, so it goes as well.)
  if (!pugTook.has(r) && (t.pit ? r.kind === 2 : t.near > 0 || D.rand(t.x, t.z, 5) > 0.5)) return;
  if (!t.pit || !pugTook.has(r)) return false;
  r.k = "pit"; for (const f of ["h", "r", "kind", "g", "y", "c", "pit"]) delete r[f];
});
for (const t of pugTook.values()) {
  const b = D.blockAt(t.x, t.z), st = D.streetNear(t.x, t.z), p = G.streetPt(st.id, G.toStreet(st.id, t.x, t.z)[0], 0);
  const at: Place = [t.x, t.z, Math.atan2(t.x - p.x, t.z - p.z)];   // (its lantern to the street: local -z)
  const f = { h: t.h, w: t.w, g: t.r.g ?? 0, ...(t.r.y !== undefined ? { y: t.r.y } : {}), ...(t.o ? { o: t.o } : {}) };
  if (b && !t.pit) D.addToBlock(b.id, "pugFir", at, f); else D.addToStreet(st.id, "pugFir", at, f);
}

// ---- the pavements and the lots' edges ----------------------------------------------------------
// Along every street, those the truck drives most first: carvings on the pavements, and log decks, small lookouts and
// ferns on the open ground behind them.
let pugCarve = 0, pugHuts = 0;
const pugUse = D.use(), pugWent = [...new Map(pugUse.pts.map((p) => [`${Math.round(p[0])},${Math.round(p[1])}`, p])).values()];
const pugFaces = D.blocks.filter((b) => b.b.inCity && !b.b.water).flatMap((b) => D.faces(b.id).map((f) => ({ b, f, s: pugUse.streets.get(f >> 1) ?? 0 }))).sort((p, q) => q.s - p.s);
for (const { b, f } of pugFaces) {
  const area = pugArea(f >> 1), [a0, a1] = D.span(f), mid = D.onFace(f, (a0 + a1) / 2);
  pugUse.pts = pugWent.filter((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < a1 - a0 + 12);   // (strips looks through them all at every step)
  if (area || D.rand(mid[0], mid[1], 6) < 0.85) for (const [x, z, rot] of D.kerbSpots(f, { r: 0.85, out: 2.0, every: 30, max: 1 })) D.addToStreet(f >> 1, "pugCarving", [x, z, rot], { kind: [0, 1, 2, 1, 3][pugCarve++ % 5], size: 1.15 });
  for (const s of D.strips(f, { depth: 3.4, min: 4.4 }).slice(0, 2)) {
    for (const dx of Array.from({ length: Math.max(1, Math.ceil(s.len - 3.6)) }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2))) {
      const room = s.len / 2 - Math.abs(dx), [x, z] = frameApply({ ox: s.at[0], oz: s.at[1], rot: s.at[2] }, dx, 0), n = Math.min(4, Math.floor(2 * room / 1.15));
      if (room < 1.8 || pugTall.some(([a, c, r]) => Math.hypot(a - x, c - z) < Math.max(r, 2) * 0.8 + 1.7)) continue;
      if (n >= 3 && D.rand(x, z, 3) < (b.district === "residential" ? 0.25 : 0.7)) D.addToBlock(b.id, "pugLogs", [x, z, s.at[2]], { n, rows: Math.min(3, n - 1), deep: 3 });
      else D.addToBlock(b.id, "pugHut", [x, z, s.at[2]], { c: pugHuts++ % 3 });
      pugTall.push([x, z, 2]);
      break;
    }
  }
  for (const s of D.strips(f, { depth: 1.2, min: 6 }).slice(0, 1)) if (!pugTall.some(([a, c]) => Math.hypot(a - s.at[0], c - s.at[1]) < 4)) D.addToBlock(b.id, "pugFern", s.at, { n: Math.min(5, Math.floor(s.len / 1.6)) });
}
// Painted cut-outs along every pavement, closer together where the truck drives, clear of the trees' pits. They lie flat, so they may
// cross a crew's work area.
let pugPaints = 0;
const pugPainted: Place[] = [];
D.cap = Infinity;   // (a cut-out is 10 triangles or so)
for (const f of D.blocks.filter((b) => b.b.inCity && !b.b.water).flatMap((b) => G.blocks[b.id].faces)) {
  const [a0, a1] = D.span(f), kerb = G.streets[f >> 1].kerb;
  for (let a = a0 + 4; a < a1 - 4; a += pugUse.streets.get(f >> 1) ? 7.5 : 10) {
    const at = [0, 2, -2, 4].map((d) => D.onFace(f, a + d, kerb / 2)).find(([x, z]) => ![...pugTrees.values()].some((t) => t.pit && Math.hypot(t.x - x, t.z - z) < 2.4) && !pugPainted.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.2));
    if (at) pugPainted.push(at);
    if (at) D.addToStreet(f >> 1, "pugPaint", at, { kind: [0, 4, 3, 5, 1, 2, 7, 6][pugPaints++ % 8], k2: Math.min(1.8, Math.floor(kerb * 4.4) / 10) });
  }
}
console.log(`spans by district: ${JSON.stringify(pugCount)}; ${pugTrees.size} trees, ${pugTook.size} big firs, ${[...pugTook.values()].filter((t) => t.o === 3).length} with a house`);
D.write();
