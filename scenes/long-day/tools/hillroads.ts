// This module holds what the hill towns with winding roads share (tools/cedardraft.ts draws Cedar
// Junction, tools/mapledraft.ts Maple Falls, tools/baydraft.ts Twin Peaks Bay, tools/brickdraft.ts
// Brickport, tools/cliffdraft.ts Seacliff), and Willow Creek, which has none (tools/willowdraft.ts): a drafted plan of junctions, joints and streets (HrDraft), the rounding
// of a winding road's corners into arcs, the lots of a block on sloped land, the lamps on
// the bends, the checks on such a plan, and its outline as a drawing.
import { CityPlan } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist, TILE } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { arcOf, lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileGate, CityFileLot } from "../src/cityfile.ts";
import { FIELD_STEEP, FLAT, HillGround, maxRise, roadChains } from "../src/ground.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { deliverableBlocks } from "../src/journey.ts";
import { frameApply } from "../src/placed.ts";
import { cityProblems } from "./cityfiles.ts";
import type { CityContents } from "./cityfiles.ts";
import { FIELD_HOLD, HILL_GRADE, HILL_PEAK, hdCm, hdCross, hdFaceDist, hdSloped, isPlateau } from "./hilltown.ts";
import type { HdBlock, HdPt } from "./hilltown.ts";

// HR_BEND holds a bend's radius where no corner sets its own (r), the least any may have (min), the
// straight left between two bends (gap), and the straight from a junction to the first bend (stub).
// test/offtrack.ts drives a tractor-trailer round the tightest, Church Hill Road's 23.4 m in Maple
// Falls.
export const HR_BEND = { r: 55, min: 23, gap: 6, stub: 24 };
// HR_LOT holds the depth of the lots on sloped land, and the room kept past the field's slope between
// a lot and a street at another height (m).
export const HR_LOT = { depth: 14, spare: 1.5 };
// The lamps along the bends stand `step` m apart, on the outside of each.
export const HR_LAMP = { step: 27, pole: 6.6, head: 5 };

// ---- The plan --------------------------------------------------------------------------------
// A joint's height is NaN until the ground gives it (ground.ts HillGround).
export type HrRole = "level" | "climb" | "road" | "gate";
export interface HrStreet { a: number; b: number; role: HrRole; name: string; bend: number }
export interface HrDraft { nodes: { x: number; z: number; y: number; joint: boolean }[]; streets: HrStreet[]; gates: CityFileGate[]; outerOf: number[]; bends: string[]; notes: string[] }
// HrTown holds a drafted town, as its checks and its drawing read it.
export interface HrTown { D: HrDraft; info: HdBlock[]; ys: number[]; F0: CityFile }
// hrRoad draws the winding road `name` from junction a to junction b by the corners `by`, each rounded at
// its third number's radius or HR_BEND.r. Each corner's tangent length is its radius's, cut down
// where its two legs are too short for both their corners' and the straight between them.
export function hrRoad(D: Pick<HrDraft, "nodes" | "streets" | "bends" | "notes">, a: number, b: number, name: string, by: readonly (HdPt | [number, number, number])[]) {
  const { nodes, streets, bends, notes } = D, street = (p: number, q: number, bend = 0) => streets.push({ a: p, b: q, role: "road", name, bend });
  const P: HdPt[] = [[nodes[a].x, nodes[a].z], ...by.map((p) => [p[0], p[1]] as HdPt), [nodes[b].x, nodes[b].z]], n = P.length;
  const L = (i: number) => Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), hd = (i: number) => Math.atan2(-(P[i + 1][1] - P[i][1]), P[i + 1][0] - P[i][0]);
  const turn = P.map((_, i) => { if (i === 0 || i === n - 1) return 0; const d = hd(i) - hd(i - 1); return Math.atan2(Math.sin(d), Math.cos(d)); });
  const want = P.map((_, i) => (i === 0 || i === n - 1 ? 0 : ((by[i - 1] as number[])[2] ?? HR_BEND.r) * Math.tan(Math.abs(turn[i]) / 2)));
  const t = want.slice();
  for (let round = 0; round < 60; round++) for (let i = 0; i < n - 1; i++) {
    const room = L(i) - (i === 0 || i === n - 2 ? HR_BEND.stub : HR_BEND.gap), sum = t[i] + t[i + 1];
    if (sum > room + 1e-9) {
      // (The longer tangent gives way first.)
      const half = room / 2, lo = Math.min(t[i], t[i + 1]);
      if (t[i] > t[i + 1]) t[i] = Math.max(half, room - lo); else t[i + 1] = Math.max(half, room - lo);
      if (t[i] + t[i + 1] > room + 1e-9) { t[i] = Math.min(t[i], half); t[i + 1] = Math.min(t[i + 1], half); }
    }
  }
  let prev = a;
  const radii: string[] = [];
  const joint = (x: number, z: number) => nodes.push({ x: hdCm(x), z: hdCm(z), y: NaN, joint: true }) - 1;
  for (let i = 1; i < n - 1; i++) {
    const R = t[i] / Math.tan(Math.abs(turn[i]) / 2), h0 = hd(i - 1), h1 = hd(i);
    if (R < HR_BEND.min) notes.push(`${name}: the bend at ${P[i]} has a radius of ${R.toFixed(1)} m, under ${HR_BEND.min} m`);
    const p = joint(P[i][0] - Math.cos(h0) * t[i], P[i][1] + Math.sin(h0) * t[i]), q = joint(P[i][0] + Math.cos(h1) * t[i], P[i][1] - Math.sin(h1) * t[i]);
    street(prev, p);
    street(p, q, hdCm(-Math.sign(turn[i]) * R * (1 - Math.cos(turn[i] / 2))));
    radii.push(R.toFixed(0)); prev = q;
  }
  street(prev, b);
  bends.push(`${name} ${radii.join(" ")}`);
}
// hrCross throws where two streets cross: a town's streets are drawn by hand.
export function hrCross({ nodes, streets }: Pick<HrDraft, "nodes" | "streets">) {
  for (let i = 0; i < streets.length; i++) for (let j = i + 1; j < streets.length; j++) {
    const s = streets[i], u = streets[j];
    if (s.a === u.a || s.a === u.b || s.b === u.a || s.b === u.b) continue;
    const pt = (k: number): HdPt => [nodes[k].x, nodes[k].z], c = hdCross(pt(s.a), pt(s.b), pt(u.a), pt(u.b));
    if (c && c[0] >= 0 && c[0] <= 1 && c[1] >= 0 && c[1] <= 1) throw new Error(`${s.name} crosses ${u.name} near ${pt(s.a)}`);
  }
}

// ---- Lots on sloped land -----------------------------------------------------------------------
// hrLots gives a sloped block's lots: one row along each straight level face, each lot HR_LOT.depth deep and as
// wide as its district's, wherever its land can stay level at its face's height: off every street
// at another height by the field's slope between them, two holds and HR_LOT.spare, and clear of the
// lots already set.
export function hrLots(G: CityGraph, gr: HillGround, B: CBlock, d: District, key: number): CityFileLot[] {
  const [w0, w1] = d === "commercial" || d === "downtown" ? [9, 14] : [10, 13], D = HR_LOT.depth, out: CityFileLot[] = [], quads: HdPt[][] = [];
  const P = { x: 0, z: 0, h: 0 }, edge: [number, number, number][] = [];
  for (const f of B.faces) for (let a = 0, L = G.faceLen(f); ; a = Math.min(L, a + 2)) { G.facePt(f, a, 0, P); edge.push([P.x, P.z, gr.face(f, a)]); if (a === L) break; }
  let n = 0;
  for (const f of B.faces) {
    const st = G.streets[f >> 1];
    if (st.k !== 0 || !gr.levelFace(f) || G.faceLen(f) < 30) continue;
    const y = gr.face(f, G.faceLen(f) / 2), A0 = G.faceA0(f) + 0.5, A1 = G.faceA1(f) - 0.5;
    const own = B.faces.filter((c) => c !== f);
    const ok = (a: number) => {
      for (const m of [0.05, D / 3, 2 * D / 3, D]) {
        const q = G.facePt(f, a, m), x = q.x, z = q.z;
        if (!inPoly(B.poly, x, z) || quads.some((o) => inPoly(o, x, z) || polyDist(o, x, z) < 0.5)) return false;
        for (const [ex, ez, ey] of edge) { const dy = Math.abs(ey - y); if (dy > 0.02 && Math.hypot(ex - x, ez - z) < dy / FIELD_STEEP + 2 * FIELD_HOLD + HR_LOT.spare) return false; }
        if (m > 1 && own.some((c) => hdFaceDist(G, c, x, z) < 1)) return false;
      }
      return true;
    };
    const runs: [number, number][] = [];
    let r0 = NaN, last = NaN;
    for (let a = A0; a <= A1 + 1e-9; a += 0.5) { if (ok(a)) { if (r0 !== r0) r0 = a; last = a; } else if (r0 === r0) { runs.push([r0, last]); r0 = NaN; } }
    if (r0 === r0) runs.push([r0, last]);
    for (const [a0, a1] of runs) {
      const len = a1 - a0;
      if (len < w0) continue;
      const k = Math.max(1, Math.round(len / ((w0 + w1) / 2))), ws = Array.from({ length: k }, () => w0 + (w1 - w0) * hash2(B.kx, B.kz, key, 0x107 + n++)), sum = ws.reduce((s, w) => s + w, 0);
      let a = a0;
      ws.forEach((w, i) => { const b = i === k - 1 ? a1 : a + w * len / sum; out.push({ street: st.id, side: (f & 1) === 0 ? "r" : "l", a0: hdCm(a), a1: hdCm(b), depth: D }); a = b; });
      quads.push(([[a0, 0], [a1, 0], [a1, D], [a0, D]] as HdPt[]).map(([u, v]) => { const q = G.facePt(f, u, v); return [q.x, q.z] as HdPt; }));
    }
  }
  return out;
}

// ---- What the town adds -----------------------------------------------------------------------
// hrLamps sets lamps along the outside of every bend, their poles `pole` m from the road's middle.
export function hrLamps(P: CityPlan, C: CityContents, pole = HR_LAMP.pole) {
  const G = P.graph, at = { x: 0, z: 0, h: 0 };
  for (const st of G.streets) {
    if (st.k === 0) continue;
    const f = st.id * 2 + (st.k > 0 ? 0 : 1), n = Math.max(1, Math.round(G.faceLen(f) / HR_LAMP.step)), rows = C.streets.get(st.id) ?? [];
    for (let i = 0; i < n; i++) {
      const a = G.faceLen(f) * (i + 0.5) / n, back = G.facePt(f, a, 0, at), bx = back.x, bz = back.z, q = G.facePt(f, a, 1, at), ux = q.x - bx, uz = q.z - bz;
      const pt = (off: number): HdPt => [bx + ux * (off - st.half), bz + uz * (off - st.half)], p = pt(pole), h = pt(pole - HR_LAMP.pole + HR_LAMP.head), t: HdPt = [Math.floor(p[0] / TILE), Math.floor(p[1] / TILE)];
      rows.push({ k: "lamp", t, x: hdCm(p[0] - t[0] * TILE), z: hdCm(p[1] - t[1] * TILE), hx: hdCm(h[0] - t[0] * TILE), hz: hdCm(h[1] - t[1] * TILE) });
    }
    C.streets.set(st.id, rows);
  }
}
// hrTower sets the tower of kind `k` at `at` and clears the trees within `room` m of it.
export function hrTower(P: CityPlan, C: CityContents, at: HdPt, k = "waterTower", room = 9) {
  const B = P.graph.blocks.find((b) => inPoly(b.poly, at[0], at[1]))!;
  const clear = (C.blocks.get(B.id) ?? []).filter((r) => {
    if (r.k !== "tree" && r.k !== "conifer") return true;
    const o = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox: o[0], oz: o[1], rot: o[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0);
    return Math.hypot(x - at[0], z - at[1]) > room;
  });
  C.blocks.set(B.id, [...clear, { k, at: [at[0], at[1], 0], x: 0, z: 0 }]);
}

// ---- The checks --------------------------------------------------------------------------------
// hrCheck finds what is wrong with the drafted plan P: the gates; 1, the junctions' heights, the gates' at 0; 2,
// every street and winding road within maxRise; 4, every site on a plateau; 6, the sloped blocks'
// lots; and 8, every block deliverable on the flat twin deliverable on the hill. `written` tells
// whether P has its height field.
export function hrCheck(P: CityPlan, T: HrTown, written: boolean) {
  const G = P.graph, gr = P.ground, problems: string[] = [], facts: string[] = [], D = T.D, y = (n: number) => gr.node(n);
  problems.push(...cityProblems(P));
  T.F0.gates.forEach((g, i) => {
    const h = G.gates[i], f = P.full!.gates[i];
    if (!g || !h || !f || f.id !== g.id || h.dir !== g.dir || h.x !== g.x || h.z !== g.z) problems.push(`gate ${i}: not the catalogue's ${g?.id}`);
  });
  const gateNodes = new Set(G.gates.flatMap((g) => g ? [G.streets[g.street].n0, G.streets[g.street].n1] : []));
  for (const n of G.nodes) {
    if (y(n.id) < 0 || y(n.id) > HILL_PEAK || (!n.joint && n.y !== Math.round(n.y))) problems.push(`node ${n.id}: height ${n.y}`);
    if (gateNodes.has(n.id) && n.y !== 0) problems.push(`node ${n.id}: a gate's junction at ${n.y}`);
    if (n.joint !== D.nodes[n.id].joint) problems.push(`node ${n.id}: a bend and a junction confused`);
  }
  const chains = roadChains(G), inChain = new Set(chains.flat().map((d) => d >> 1));
  let steep = 0, steepAt = "";
  const climb = (name: string, E: number, rise: number) => {
    const cap = maxRise(E, HILL_GRADE);
    if (rise > cap + 1e-9) problems.push(`${name}: rises ${rise} m, at most ${cap.toFixed(2)} m over ${E.toFixed(1)} m`);
  };
  for (const st of G.streets) {
    for (let u = 0.02; u < 1; u += 0.02) { const g = Math.abs(gr.grade(st.id, st.len * u)); if (g > steep) { steep = g; steepAt = D.streets[st.id].name; } }
    if (!inChain.has(st.id)) climb(`street ${st.id} (${D.streets[st.id].name})`, Math.max(0, st.len - G.faceA0(st.id * 2) - G.faceEndMouth(st.id * 2)), Math.abs(y(st.n1) - y(st.n0)));
  }
  const roads: string[] = [];
  for (const ch of chains) {
    const a = ch[0], b = ch[ch.length - 1], len = ch.reduce((t, d) => t + G.faceLen(d), 0), y0 = y(G.dedgeFrom(a)), y1 = y(G.dedgeTo(b)), name = D.streets[a >> 1].name;
    climb(name, Math.max(0, len - G.faceA0(a) - G.faceEndMouth(b)), Math.abs(y1 - y0));
    const g = Math.max(...ch.map((d) => Math.abs(gr.grade(d >> 1, G.faceLen(d) / 2))));
    roads.push(`${name} ${len.toFixed(0)} m, ${y0} to ${y1} m at ${(g * 100).toFixed(1)}%, ${ch.filter((d) => G.streets[d >> 1].k !== 0).length} bends`);
  }
  facts.push(`Winding roads: ${roads.join("; ")}.`, `Steepest grade ${(steep * 100).toFixed(1)}% (${steepAt}).`);
  const kinds = new Map<string, number>();
  G.blocks.forEach((B, i) => {
    const L = siteLayout(P, B.kx, B.kz), k = `${T.info[i].kind} ${L.kind}`;
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
    if (L.kind !== "kerb" && !isPlateau(G, B, y)) problems.push(`block ${B.kx},${B.kz}: its ${L.kind} is not on a plateau`);
  });
  facts.push(`Blocks (place and site): ${[...kinds].sort().map(([k, n]) => `${k} ${n}`).join(", ")}.`);
  if (!G.blocks.some((B) => facilityAt(P, B.kx, B.kz) === "rentalLot")) problems.push("no Ryder lot");
  let lots = 0, tiers = 0;
  const bare: string[] = [];
  G.blocks.forEach((B, i) => {
    const own = P.fileLots(B.id) ?? [];
    if (written && hdSloped(G, gr, B) && !gr.sloped(B.id)) problems.push(`block ${B.kx},${B.kz}: slopes and the height field does not answer it`);
    if (T.info[i].kind !== "tier") { if (own.length && P.district(B.kx, B.kz) !== "park") problems.push(`block ${B.kx},${B.kz}: hand-shaped lots off the slopes`); return; }
    tiers++; lots += own.length;
    if (!own.length) bare.push(`${B.kx},${B.kz}`);
    for (const l of own) if (!gr.levelFace(lotFace(l))) problems.push(`block ${B.kx},${B.kz}: a lot on a face that climbs`);
  });
  facts.push(`Sloped blocks ${tiers}, with ${lots} lots; ${bare.length} without (${bare.join(" ") || "none"}).`);
  const k = ([x, z]: [number, number]) => `${x},${z}`, Dh = deliverableBlocks(P), flat = deliverableBlocks(P, FLAT), keys = new Set(Dh.keys.map(k));
  for (const b of flat.keys) if (!keys.has(k(b))) problems.push(`block ${k(b)}: not deliverable on the hill for every truck class`);
  return { problems, facts, deliver: Dh, flat };
}

// hrSvg gives the plan's outline as an SVG: every street by its centre line, coloured by its height, over `under`.
export function hrSvg(T: HrTown, under = ""): string {
  const D = T.D, col = (y: number) => `hsl(${Math.round(210 - y * 3)},75%,45%)`;
  const paths = D.streets.map((s) => {
    const a = D.nodes[s.a], b = D.nodes[s.b], y = (T.ys[s.a] + T.ys[s.b]) / 2, r = s.bend ? Math.abs(1 / arcOf(a.x, a.z, b.x, b.z, s.bend).k) : 0;
    const big = s.bend && arcOf(a.x, a.z, b.x, b.z, s.bend).len * Math.abs(1 / r) > Math.PI ? 1 : 0;
    return `<path d="M${a.x} ${a.z} ${s.bend ? `A${r} ${r} 0 ${big} ${s.bend > 0 ? 1 : 0} ${b.x} ${b.z}` : `L${b.x} ${b.z}`}" stroke="${col(y)}" stroke-width="12" fill="none"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-780 -780 1580 1580" width="1400" height="1400"><rect x="-780" y="-780" width="1580" height="1580" fill="#f4f2ea"/>${under}${paths.join("")}</svg>`;
}
