// Test: every hill town of the catalogue (a city file of format 2) as its files stand, whoever edited them
// last. (test/hills.ts checks the model itself, on Millbrook, against its flat twin.)
//
// 1. Every junction is between 0 and HILL_PEAK, and a gate's at 0. Every street and winding road climbs no
//    more than its length allows (ground.ts maxRise).
// 2. Every site off the kerb stands on a plateau, every block whose junctions differ in height is the height
//    field's, and every lot fronts a level face.
// 3. Every block with a stop for every truck in the flat twin has one on the hill.
// 4. Along the walls of every building on a sloped block, the ground lies at most WALL_GAP under its base, or
//    its footing's (city.ts footingOf), and BURY_MAX over its base. A building with a history may have the hill
//    behind it: its front may be FRONT_BURY deep, where the street climbs past it, and its other walls
//    STOREY_BURY for each of its storeys, which leaves its roof clear (a yard's fence counts as one).
//    The pavement at the front door of every building there is within DOOR_OFF of the base, and every delivery door is a building's own.
// 5. The rest of each lot is level with its pavement within LOT_SLACK, which nobody sees under grass.
//    No drawn triangle of the height field in a sloped block is steeper than CLIFF_STEEP.
// 6. Every hill house stands on a foundation that fits its ground within 1 cm, and clear of every lot, tree
//    and other house. The steps of a stepped one (its `stoop`) reach its door within 1 cm.
// 7. No house path runs through a building.
// 8. The bed under every waterfall and creek lies 0.7 m or more under its water, and its banks over it.
// 9. The land round the town meets its edge, and in a town on the sea the ground within SHORE m of the shore
//    is at 0, but above sea cliffs (src/seacliff.ts).
// 10. Everything drawn stays BLIMP_ROOM under the blimp.
// Args (optional): city ids
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { inPoly, polyDist, TILE } from "../src/citygraph.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { lotFace } from "../src/cityfile.ts";
import { CLIFF_STEEP, FLAT, maxRise, RING_CELL, roadChains, VERT_RADIUS } from "../src/ground.ts";
import { footingOf, cityBatches, HILL_CLEAR, HILL_SINK, hillSpan, paintedDoorX, recipeLift, STOOP_RUN } from "../src/city.ts";
import { cityDress } from "../src/citydress.ts";
import { deliverableBlocks } from "../src/journey.ts";
import { SEA_REACH } from "../src/outline.ts";
import { siteLayout } from "../src/facilities.ts";
import { frameApply } from "../src/placed.ts";
import { seaCliff } from "../src/seacliff.ts";
import type { Recipe } from "../src/contents.ts";
import { frontPt } from "../src/shapes.ts";
import type { Building } from "../src/streetbuild.ts";
import { buildingQuad, BURY_MAX, fieldStops, HILL_GRADE, HILL_PEAK, isPlateau, WALL_GAP } from "../tools/hilltown.ts";

type Pt = [number, number];
const FRONT_BURY = 1.55, STOREY_BURY = 2.6;
const LOT_SLACK = 0.07, DOOR_OFF = 0.3, SHORE = 100, BLIMP_UNDER = 57.4, BLIMP_ROOM = 10;
const quadOf = (r: Recipe, [x0, z0, x1, z1]: number[]) => ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as Pt[]).map(([x, z]) => frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, x, z) as Pt);
const spotOf = (r: Recipe) => frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0) as Pt;
const overlap = (p: Pt[], q: Pt[]) => {
  // (Two convex quads overlap unless one of their edges parts them, by 2 cm at least.)
  for (const s of [p, q]) for (let i = 0; i < s.length; i++) {
    const a = s[i], b = s[(i + 1) % s.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = (a[0] - b[0]) / l;
    const u = p.map(([x, z]) => x * nx + z * nz), v = q.map(([x, z]) => x * nx + z * nz);
    if (Math.max(...u) < Math.min(...v) + 0.02 || Math.max(...v) < Math.min(...u) + 0.02) return false;
  }
  return true;
};

function checkTown(P: CityPlan, id: string): { fails: string[]; facts: string } {
  const G = P.graph, gr = P.ground, g = gr.grid!, fails: string[] = [], y = (n: number) => gr.node(n), counts = new Map<string, number>();
  // (The first few of each kind are told in full.)
  const fail = (kind: string, m: string) => { const n = (counts.get(kind) ?? 0) + 1; counts.set(kind, n); if (n <= 3) fails.push(`${kind}: ${m}`); };
  const rowsOf = (b: number) => P.contents?.blocks.get(b) ?? [];

  // 1.
  for (const n of G.nodes) if (y(n.id) < 0 || y(n.id) > HILL_PEAK) fail("a junction's height", `${y(n.id)} m at ${n.x}, ${n.z}`);
  for (const q of G.gates) if (q) for (const n of [G.streets[q.street].n0, G.streets[q.street].n1]) if (y(n) !== 0) fail("a gate off 0", `${y(n)} m`);
  const climb = (E: number, rise: number, at: number) => { const cap = maxRise(Math.max(0, E), HILL_GRADE); if (rise > cap + 1e-9) fail("a street too steep", `${G.streets[at].name || at} rises ${rise} m, at most ${cap.toFixed(2)}`); };
  const chains = roadChains(G), chained = new Set(chains.flat().map((d) => d >> 1));
  for (const st of G.streets) if (!chained.has(st.id)) climb(st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2), Math.abs(y(st.n1) - y(st.n0)), st.id);
  for (const ch of chains) { const a = ch[0], b = ch[ch.length - 1]; climb(ch.reduce((t, d) => t + G.faceLen(d), 0) - G.faceA0(a) - G.faceEndMouth(b), Math.abs(y(G.dedgeTo(b)) - y(G.dedgeFrom(a))), a >> 1); }

  // 2.
  for (const B of G.blocks) {
    if (!B.inCity || B.water) continue;
    const L = siteLayout(P, B.kx, B.kz), at = `block ${B.kx},${B.kz}`;
    if (L.kind !== "kerb" && L.kind !== "interchange" && !isPlateau(G, B, y)) fail("a site off a plateau", `${at}, a ${L.kind}`);
    if (new Set(B.faces.flatMap((f) => [y(G.streets[f >> 1].n0), y(G.streets[f >> 1].n1)])).size > 1 && !gr.sloped(B.id)) fail("a slope with no height field", at);
    for (const l of P.fileLots(B.id) ?? []) if (!gr.levelFace(lotFace(l))) fail("a lot on a climbing street", at);
  }

  // 3.
  const key = (k: number[]) => k.join(","), hill = new Set(deliverableBlocks(P).keys.map(key));
  for (const k of deliverableBlocks(P, FLAT).keys) if (!hill.has(key(k))) fail("a block no truck can stop at", key(k));

  let walls = 0, doors = 0, lotPts = 0, houses = 0, paths = 0, water = 0, gaps = 0, worstGap = 0;
  for (const B of G.blocks) {
    const rows = rowsOf(B.id), feet = rows.flatMap((r) => { const q = buildingQuad(r); return q ? [{ r, q }] : []; });
    const lots = (P.fileLots(B.id) ?? []).map((l) => ({ l, q: ([[l.a0, 0], [l.a1, 0], [l.a1, l.depth], [l.a0, l.depth]] as Pt[]).map(([a, n]) => { const p = G.facePt(lotFace(l), a, n); return [p.x, p.z] as Pt; }) }));
    // (A delivery door listed on a building's front is that building's own.)
    for (const r of rows) if (r.k === "doorSpot") {
      const on = rows.filter((b) => b.k === "bldg" && b.side === r.side && String(b.at) === String(r.at));
      if (on.length && !on.some((b) => Math.abs((b.door as number) - (r.a as number)) < 0.011)) fail("a delivery door off its building's", `side ${r.side} at ${r.a} of block ${B.kx},${B.kz}`);
    }
    if (gr.sloped(B.id)) {
      // 4.
      for (const { r, q } of feet) {
        const base = recipeLift(P, B, r);
        // (How deep its footing reaches at a point of its walls.)
        const foot = ((footingOf(P, B, r)?.walls ?? []) as number[][]).map(([x0, z0, x1, z1, d0, d1]) => ({ p: frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, x0, z0), q: frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, x1, z1), d0, d1 }));
        const deep = (x: number, z: number) => Math.max(0, ...foot.map(({ p, q, d0, d1 }) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / l; return Math.abs((x - p[0]) * (q[1] - p[1]) - (z - p[1]) * (q[0] - p[0])) / l < 0.01 && u > -0.01 && u < l + 0.01 ? d0 + (d1 - d0) * u / l : 0; }));
        let lo = 0, hi = 0, over = 0;   // (`over`: how far past what its wall may be buried)
        const own = r.k === "bldg" ? [r.a0, r.a1].map((a) => frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, ...(frontPt(r.side as number, a as number, r.n0 as number) as Pt))) : [];
        const isFront = (a: Pt, b: Pt) => own.every(([x, z]) => Math.min(Math.hypot(x - a[0], z - a[1]), Math.hypot(x - b[0], z - b[1])) < 0.01);
        for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4], most = r.k !== "bldg" ? BURY_MAX : isFront(a, b) ? FRONT_BURY : STOREY_BURY * Math.max(1, r.floors as number); for (const t of fieldStops(g, a[0], a[1], b[0], b[1])) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, v = gr.field(x, z) - base; lo = Math.min(lo, v < 0 ? Math.min(0, v + deep(x, z)) : 0); hi = Math.max(hi, v); over = Math.max(over, v - most); } }
        if (r.k === "bldg") {
          const b = r as unknown as Building, [x, z] = frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, ...(frontPt(b.side, b.door, 0) as Pt)), v = gr.at(x, z) - base;
          if (b.floors) { doors++; if (Math.abs(v) > DOOR_OFF + 1e-6) fail("a door off the pavement", `the pavement is ${v.toFixed(2)} m from its floor at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
        }
        walls += 4; worstGap = Math.max(worstGap, -lo);
        if (-lo > WALL_GAP + 1e-6 || over > 0.005) { gaps++; fail("a building off its ground", `the ground runs ${lo.toFixed(2)} to ${hi.toFixed(2)} m about its base at ${q[0].map((v) => v.toFixed(0)).join(", ")}`); }
      }
      // 5.
      for (const { l } of lots) {
        const pad = gr.face(lotFace(l), (l.a0 + l.a1) / 2);
        for (let a = l.a0 + 0.5; a < l.a1; a++) for (let n = 0.5; n < l.depth; n++) {
          const p = G.facePt(lotFace(l), a, n);
          // (A cell under a wall is the building's: check 4.)
          if (feet.some((f) => inPoly(f.q, p.x, p.z) || polyDist(f.q, p.x, p.z) < 2 * Math.SQRT2)) continue;
          lotPts++;
          if (Math.abs(gr.field(p.x, p.z) - pad) > LOT_SLACK) fail("a lot not level", `${(gr.field(p.x, p.z) - pad).toFixed(2)} m off at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
        }
      }
    }
    if (gr.sloped(B.id)) {
      // (Its cells with a corner in the block, but those wholly under one building.)
      const X = (i: number) => g.x0 + i * g.cell, Z = (j: number) => g.z0 + j * g.cell, xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), under = feet.map((f) => f.q);
      for (let j = Math.floor((Math.min(...zs) - g.z0) / g.cell); j <= (Math.max(...zs) - g.z0) / g.cell; j++) for (let i = Math.floor((Math.min(...xs) - g.x0) / g.cell); i <= (Math.max(...xs) - g.x0) / g.cell; i++) {
        const y00 = gr.field(X(i), Z(j)), y10 = gr.field(X(i + 1), Z(j)), y11 = gr.field(X(i + 1), Z(j + 1)), y01 = gr.field(X(i), Z(j + 1)), rise = Math.max(Math.hypot(y10 - y00, y11 - y10), Math.hypot(y11 - y01, y01 - y00)) / g.cell;
        if (rise <= CLIFF_STEEP + 0.01) continue;
        const c: Pt[] = [[X(i), Z(j)], [X(i + 1), Z(j)], [X(i + 1), Z(j + 1)], [X(i), Z(j + 1)]];
        if (c.some(([x, z]) => inPoly(B.poly, x, z)) && !under.some((q) => c.every(([x, z]) => inPoly(q, x, z)))) fail("the land too steep", `${rise.toFixed(2)} in 1 at ${X(i)}, ${Z(j)}`);
      }
    }
    // 6.
    const homes = rows.filter((r) => r.k === "hillHouse").map((r) => ({ r, q: quadOf(r, r.rect as number[]) })), trees = rows.filter((r) => r.k === "tree" || r.k === "conifer").map(spotOf);
    homes.forEach(({ r, q }, i) => {
      houses++;
      const where = `${r.at![0]}, ${r.at![1]}`, [y0, y1] = hillSpan(gr, { ox: r.at![0], oz: r.at![1], rot: r.at![2] }, r.rect as number[]);
      if (Math.abs((r.plinth as number) - (y1 - y0 + HILL_SINK + HILL_CLEAR)) > 0.01) fail("a hill house off its foundation", `${r.plinth} m, its ground needs ${(y1 - y0 + HILL_SINK + HILL_CLEAR).toFixed(2)}, at ${where}`);
      if (typeof r.stoop === "number") {
        const R = r.rect as number[], [x, z] = frameApply({ ox: r.at![0], oz: r.at![1], rot: r.at![2] }, paintedDoorX(R[0], R[2]), R[1] - STOOP_RUN), need = Math.max(0, y1 + HILL_CLEAR - gr.at(x, z));
        if (Math.abs(r.stoop - need) > 0.011) fail("a stepped house's steps off its door", `${r.stoop} m, its door needs ${need.toFixed(2)}, at ${where}`);
      }
      if (!q.every(([x, z]) => inPoly(B.poly, x, z))) fail("a hill house out of its block", where);
      if (lots.some((l) => overlap(l.q, q))) fail("a hill house on a lot", where);
      if (homes.some((o, j) => j < i && overlap(o.q, q))) fail("two hill houses overlap", where);
      if (trees.some(([x, z]) => inPoly(q, x, z) || polyDist(q, x, z) < 1.4)) fail("a tree against a hill house", where);
    });
    // 7.
    for (const r of rows) if (r.k === "housePath") {
      paths++;
      const L = (r.pts as Pt[]).map(([x, z]) => [r.at![0] + x, r.at![1] + z] as Pt), inner = rows.flatMap((b) => { const q = buildingQuad(b, 0.3); return q ? [q] : []; });
      if (L.some((b, i) => { if (!i) return false; const a = L[i - 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25)); for (let k = 0; k <= n; k++) if (inner.some((q) => inPoly(q, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))) return true; return false; })) {
        fail("a path through a building", `from ${r.at![0]}, ${r.at![1]}`);
      }
    }
    // 8.
    for (const r of rows) if (r.k === "falls") {
      const prof = r.prof as number[], end = prof.length - 3, at = { ox: r.at![0], oz: r.at![1], rot: r.at![2] };
      const wet = (s: number) => { let i = 0; while (i < end - 3 && s > prof[i + 3]) i += 3; const t = (s - prof[i]) / (prof[i + 3] - prof[i]); return { y: prof[i + 1] + (prof[i + 4] - prof[i + 1]) * t, half: (prof[i + 2] + (prof[i + 5] - prof[i + 2]) * t) / 2 }; };
      // (Read at the field's own samples: between two of them it slopes from bed to bank, or down a drop. A pond's
      // bed starts 3 m in.)
      const c = Math.cos(at.rot), sn = Math.sin(at.rot), reach = Math.max(-prof[0], prof[end]) + 40;
      let under = Infinity, over = Infinity;
      for (let j = Math.ceil((at.oz - reach - g.z0) / g.cell); j <= (at.oz + reach - g.z0) / g.cell; j++) for (let i = Math.ceil((at.ox - reach - g.x0) / g.cell); i <= (at.ox + reach - g.x0) / g.cell; i++) {
        const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, s = sn * (x - at.ox) + c * (z - at.oz);
        if (s < prof[0] + 3 || s > prof[end]) continue;
        const w = wet(s), off = Math.abs(c * (x - at.ox) - sn * (z - at.oz)) - w.half;
        if (off <= 0) under = Math.min(under, w.y - gr.field(x, z)); else if (off >= 1.2 && off < 5 && inPoly(B.poly, x, z) && polyDist(B.poly, x, z) > 3) over = Math.min(over, gr.field(x, z) - w.y);
      }
      water++;
      if (under < 0.7 - 1e-6) fail("a river bed too shallow", `${under.toFixed(2)} m under the water at ${r.at!.slice(0, 2)}`);
      if (over <= 0) fail("a bank under water", `${over.toFixed(2)} m at ${r.at!.slice(0, 2)}`);
    }
  }

  // 9. (A climbing street's curve sags under the flat land outside by up to `sag`.)
  const cliff = seaCliff(P), high = (x: number, z: number) => !!cliff && cliff.panels.some((c) => Math.hypot(c.a.x - x, c.a.z - z) < SHORE + 10), sag = RING_CELL ** 2 / (8 * VERT_RADIUS);
  const rim = (gr as unknown as { rim: Float64Array }).rim, edge: number[][] = [];
  for (let t = rim[0]; t <= rim[2]; t += 2) edge.push([t, rim[1], 0, 1], [t, rim[3], 0, -1]);
  for (let t = rim[1]; t <= rim[3]; t += 2) edge.push([rim[0], t, 1, 0], [rim[2], t, -1, 0]);
  for (const [x, z, dx, dz] of edge) { const d = Math.abs(gr.ring(x - dx * 0.01, z - dz * 0.01) - gr.at(x + dx * 0.01, z + dz * 0.01)); if (d > 0.01 + sag && !high(x, z)) fail("a step at the town's edge", `${d.toFixed(2)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
  if (P.outline.sea !== null) {
    const near = (x: number, z: number) => P.outline.coastIn(x, z) + SEA_REACH < SHORE && !high(x, z);
    for (const n of G.nodes) if (near(n.x, n.z) && Math.abs(y(n.id)) > 0.005) fail("the shore off 0", `a junction at ${n.x}, ${n.z}`);
    for (let j = 0; j <= g.n; j++) for (let i = 0; i <= g.n; i++) { const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell; if (Math.abs(gr.field(x, z)) > 0.005 && near(x, z) && G.blocks.some((B) => gr.sloped(B.id) && inPoly(B.poly, x, z))) fail("the shore off 0", `${x}, ${z}`); }
  }

  // 10.
  P.climate = { season: "summer", weather: "clear", snowCover: false };
  const cap = BLIMP_UNDER + gr.peak - BLIMP_ROOM;
  let top = -Infinity;
  for (let cx = Math.floor(rim[0] / TILE); cx <= Math.floor(rim[2] / TILE); cx++) for (let cz = Math.floor(rim[1] / TILE); cz <= Math.floor(rim[3] / TILE); cz++) { const pos = cityBatches(P, cx, cz, null).solid.view().pos; for (let o = 1; o < pos.length; o += 3) if (pos[o] > top) top = pos[o]; }
  if (!(top <= cap)) fail("something in the blimp's way", `${top.toFixed(1)} m high, at most ${cap.toFixed(1)}`);

  for (const [k, n] of counts) if (n > 3) fails.push(`${k}: ${n} in all`);
  return { fails, facts: `${walls / 4} buildings on slopes, ${gaps} off their ground (the widest gap ${worstGap.toFixed(2)} m); ${doors} front doors; ${lotPts} points of open lot; ${houses} hill houses; ${paths} paths; ${water} waters; top ${top.toFixed(0)} of ${cap.toFixed(0)} m` };
}

const htProc = (globalThis as any).process, htIds: string[] = htProc.argv.slice(2);
let htBad = 0, htTowns = 0;
for (const head of catalogue()) {
  const F = fileOf(head);
  if (F.format !== 2 || (htIds.length && !htIds.includes(F.id))) continue;
  const t0 = Date.now();
  cityDress(F.id);
  const { fails, facts } = checkTown(new CityPlan(F.key, cityStyleOf(F)), F.id);
  htTowns++; htBad += fails.length;
  console.log(`${F.id}: ${facts} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  for (const f of fails) console.log(`  ${f}`);
}
for (const id of htIds) if (!catalogue().some((c) => c.id === id && fileOf(c).format === 2)) { console.error(`no hill town ${id}`); htProc.exit(2); }
if (!htTowns) { console.error("no hill town checked"); htProc.exit(2); }
if (htBad) { console.error(`FAIL (${htBad})`); htProc.exit(1); }
console.log("PASS");
