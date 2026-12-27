// The machinery the hill towns' drafting tools share (such as tools/hilldraft.ts, which
// draws Millbrook, and tools/ravensdraft.ts, which draws Ravensgate): the street plan's segments (HdLayout), a tier block's rows of
// lots, the height field each town bakes, its bank houses and trees, and the refusal checks on what
// it draws (9 to 11, F1 to F9). Each town's tool holds its own spec, layout and districts.
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { District } from "../src/cityplan.ts";
import { CityGraph, inPoly, polyDist } from "../src/citygraph.ts";
import type { CBlock } from "../src/citygraph.ts";
import { lotFace } from "../src/cityfile.ts";
import type { CityFile, CityFileLot } from "../src/cityfile.ts";
import type { CityStyle } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";
import { CLIFF_STEEP, FIELD_STEEP, FIELD_ZERO, RING_CELL, VERT_RADIUS } from "../src/ground.ts";
import { BANK_HOLD, BankGround, bankBlend, bankMin, groundLots } from "./hillbank.ts";
import type { FieldGrid, Ground } from "../src/ground.ts";
import { BLOCK, LOT_TOP } from "../src/grid.ts";
import { SEA_REACH } from "../src/outline.ts";
import { districtFacility, FAC, facilityAt, RENTAL_LOTS } from "../src/facilities.ts";
import type { FacilityDef, FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { frameApply } from "../src/placed.ts";
import type { Recipe } from "../src/contents.ts";
import { cityContentsOf, cityFileOfPlan, cityFileText, cityPath, contentsFileText, contentsPath, contentsRowsOf, fieldOf, fieldText } from "./cityfiles.ts";
import { stopSigns } from "./generatedplan.ts";
import { presetJunctionPosts } from "../src/signals.ts";
import { CLASS_MODELS, deliverableBlocks, stopGoals } from "../src/journey.ts";
import type { GoalClass } from "../src/journey.ts";
import type { DriverProbes } from "../src/cityprobes.ts";
import { cityBatches, LOT_BUILDINGS, FOOT_IN, HILL_CLEAR, HILL_SINK, hillSpan, kerbDoors, lotGround, paintedDoorX, parkedObstacles, pavementObstacles, ROW_HOUSE_W, siteSquare, STOOP_RUN } from "../src/city.ts";
import { cityDress } from "../src/citydress.ts";
import { FACADE } from "../src/facadetiles.ts";
import type { TruckModel } from "../src/truckspec.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import type { CityContents } from "./cityfiles.ts";
import { TILE } from "../src/citygraph.ts";
import { unpackWorld } from "../src/worlddata.ts";
import "./ruleblocks.ts";   // (the rules, for drafting the twin's contents)
export type HdPt = [number, number];
const htProc = (globalThis as any).process, htFs = htProc.getBuiltinModule("node:fs");
export const HILL_PEAK = 70;     // every junction stays at or under this (m); the blimp flies over it (ambient.ts)
export const HILL_GRADE = 0.25;  // the steepest grade a street may have (ground.ts maxRise)
export const HD_RIM = { x0: -711, x1: 729, z0: -711, z1: 729 };
export const HD_ROW = [12, 20];             // a tier block's rows' depth: none under the first, at most the second (m)
export const HD_BLEND_SPARE = 1.5;         // a row stops this much further from a climbing street than its blend and hold (m)
export const HD_SNAP = 20;                 // a foot street's end this near a junction on the street it meets ends there instead (m)
export const HD_SHORE = 100;               // a town on the sea keeps its ground at 0 this near the shore line (m; check F5)
export const hdCm = (v: number) => Math.round(v * 100) / 100;
// Where segment p-q crosses segment a-b: the params along each, or null.
export function hdCross(p: HdPt, q: HdPt, a: HdPt, b: HdPt): [number, number] | null {
  const rx = q[0] - p[0], rz = q[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1], den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / den, u = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / den;
  return [t, u];
}
// How far along segment a-b point p lies (0 to 1), and its distance from the line.
export function hdAlong(p: HdPt, a: HdPt, b: HdPt): [number, number] {
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2;
  return [u, Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / Math.sqrt(L2)];
}

// ---- The street plan as segments ---------------------------------------------------------------
// A junction: its place, height and what it belongs to; a segment: a straight run between two
// junctions, split later at every junction that lies on it.
export type HdRole = "ring" | "connector" | "foot" | "rim" | "shelf" | "gate";
export interface HdNode { x: number; z: number; y: number }
export interface HdSeg { a: number; b: number; role: HdRole; name: string; ring?: number }
export class HdLayout {
  nodes: HdNode[] = [];
  segs: HdSeg[] = [];
  node(p: HdPt, y: number): number {
    const x = hdCm(p[0]), z = hdCm(p[1]);
    const i = this.nodes.findIndex((n) => Math.abs(n.x - x) < 0.05 && Math.abs(n.z - z) < 0.05);
    if (i >= 0) { if (this.nodes[i].y !== y) throw new Error(`junction at ${x}, ${z}: heights ${this.nodes[i].y} and ${y}`); return i; }
    this.nodes.push({ x, z, y });
    return this.nodes.length - 1;
  }
  pt(i: number): HdPt { return [this.nodes[i].x, this.nodes[i].z]; }
  seg(a: number, b: number, role: HdRole, name: string, ring?: number) { if (a !== b) this.segs.push({ a, b, role, name, ...(ring !== undefined ? { ring } : {}) }); }
  // The junctions on segment s, its ends included, in order from a.
  on(s: HdSeg): number[] {
    const A = this.pt(s.a), B = this.pt(s.b), out: [number, number][] = [];
    this.nodes.forEach((n, i) => { const [u, d] = hdAlong([n.x, n.z], A, B); if (d < 0.06 && u > -1e-9 && u < 1 + 1e-9) out.push([u, i]); });
    return out.sort((p, q) => p[0] - q[0]).map((e) => e[1]);
  }
  // A street from p along dir to the first segment `stop` accepts, ending at a junction on it within
  // HD_SNAP of where it meets it, or a new one there.
  ray(p: HdPt, dir: HdPt, stop: (s: HdSeg) => boolean, name: string) {
    const a = this.node(p, 0), P = this.pt(a), Q: HdPt = [P[0] + dir[0] * 5000, P[1] + dir[1] * 5000];
    let best: { t: number; s: HdSeg; at: HdPt } | null = null;
    for (const s of this.segs) {
      if (!stop(s) || s.a === a || s.b === a) continue;
      const c = hdCross(P, Q, this.pt(s.a), this.pt(s.b));
      if (c && c[0] > 1e-6 && c[1] >= -1e-9 && c[1] <= 1 + 1e-9 && (!best || c[0] < best.t)) best = { t: c[0], s, at: [P[0] + (Q[0] - P[0]) * c[0], P[1] + (Q[1] - P[1]) * c[0]] };
    }
    if (!best) throw new Error(`foot street from ${p}: meets nothing`);
    let b = -1, bd = HD_SNAP;
    for (const i of this.on(best.s)) { const d = Math.hypot(this.nodes[i].x - best.at[0], this.nodes[i].z - best.at[1]); if (d < bd) { bd = d; b = i; } }
    if (b < 0) b = this.node(best.at, this.heightOn(best.s));
    this.seg(a, b, "foot", name);
  }
  heightOn(s: HdSeg) { if (this.nodes[s.a].y !== this.nodes[s.b].y) throw new Error("a street meets a climbing street"); return this.nodes[s.a].y; }
  // Where two segments cross inside both, a junction (level streets only).
  crossings() {
    for (let i = 0; i < this.segs.length; i++) for (let j = i + 1; j < this.segs.length; j++) {
      const s = this.segs[i], t = this.segs[j];
      if (s.a === t.a || s.a === t.b || s.b === t.a || s.b === t.b) continue;
      const c = hdCross(this.pt(s.a), this.pt(s.b), this.pt(t.a), this.pt(t.b));
      if (!c || c[0] < 0 || c[0] > 1 || c[1] < 0 || c[1] > 1) continue;
      const A = this.pt(s.a), B = this.pt(s.b);
      const at: HdPt = [hdCm(A[0] + (B[0] - A[0]) * c[0]), hdCm(A[1] + (B[1] - A[1]) * c[0])];
      // (Not where one ends on the other: the ends are to the centimetre.)
      if ([s.a, s.b, t.a, t.b].some((n) => Math.hypot(this.nodes[n].x - at[0], this.nodes[n].z - at[1]) < 0.1)) continue;
      if (s.role === "connector" || t.role === "connector" || this.nodes[s.a].y !== this.nodes[s.b].y || this.nodes[t.a].y !== this.nodes[t.b].y || this.nodes[s.a].y !== this.nodes[t.a].y) throw new Error(`${s.name} (${s.role}) crosses ${t.name} (${t.role}) at ${at}`);
      this.node(at, this.nodes[s.a].y);
    }
  }
}

// Whether block B stands on a plateau: its junctions, and the far ends of every street at them,
// all at one height (test/hills.ts check 3).
export function isPlateau(G: CityGraph, B: CBlock, y: (n: number) => number): boolean {
  const ns = new Set<number>();
  for (const f of B.faces) { const st = G.streets[f >> 1]; for (const n of [st.n0, st.n1]) { ns.add(n); for (const a of G.nodes[n].arms) { ns.add(G.streets[a.street].n0); ns.add(G.streets[a.street].n1); } } }
  return new Set([...ns].map(y)).size === 1;
}
export const hdIsDock = (id: FacilityId) => (FAC[id] as FacilityDef).dock === true;

// What the driver knows of a city's blocks as the scene gives it (cityprobes.ts).
export const cityProbes: DriverProbes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
// A plan's lots by block id, as ground.ts takes them.
export function lotMap(P: CityPlan) { return groundLots(P.graph, (b) => P.fileLots(b)); }
// The stops a city's blocks offer: each deliverable block's goal class and its goals' faces, by stop
// kind and truck ("kerb <model>", "swap <from> <to>"), and the deliverable and tractor-served keys.
export type StopTable = { keys: string[]; tractor: string[]; goals: Map<string, { cls: GoalClass | null; faces: number[] }> };
export const hdAll: TruckModel[] = [...CLASS_MODELS, "tractor"];
export function stopTable(P: CityPlan, probes: DriverProbes, ground: Ground): StopTable {
  const D = deliverableBlocks(P, ground), goals = new Map<string, { cls: GoalClass | null; faces: number[] }>();
  const key = ([x, z]: [number, number]) => `${x},${z}`;
  for (const [kx, kz] of D.keys) {
    for (const m of hdAll) { const r = stopGoals(P, probes, kx, kz, "kerb", m, m, ground); goals.set(`${kx},${kz} kerb ${m}`, { cls: r.cls, faces: r.goals.map((g) => g.d) }); }
    if (RENTAL_LOTS.includes(facilityAt(P, kx, kz))) for (const m of hdAll) for (const n of hdAll) {
      const r = stopGoals(P, probes, kx, kz, "swap", m, n, ground);
      goals.set(`${kx},${kz} swap ${m} ${n}`, { cls: r.cls, faces: r.goals.map((g) => g.d) });
    }
  }
  return { keys: D.keys.map(key), tractor: D.tractor.map(key), goals };
}
// A block's place in the town: the plaza, the shelf, a tier block (with its band: the ring its
// upper faces are on, 0 for S; and its lower faces, its level faces at its lowest junction's
// height), or the foot.
export interface HdBlock { kind: "plaza" | "shelf" | "tier" | "foot"; band: number; upper: number[]; lower: number[]; plateau: boolean }
// The next facility district `d` draws for block (kx, kz), its `n`th try, among those `ok` takes.
export function hdFacility(key: number, kx: number, kz: number, d: District, n: number, ok: (id: FacilityId) => boolean): FacilityId {
  for (let t = 0, seen = 0; t < 400; t++) {
    const id = districtFacility("modern", d, hash2(kx, kz, key, 0xfac + t));
    if (ok(id) && seen++ === n) return id;
  }
  throw new Error(`no ${d} facility for ${kx},${kz}`);
}

// A tier block's two rows of lots (docs/long-day-cities.md, "Millbrook"): an upper row on its upper
// faces and a lower row, marked `back` and two storeys high (a shop two or three), on its lower faces, with the bank between
// them. Both rows are `rd` deep: half of what the block's depth leaves past two holds (hillbank.ts
// BANK_HOLD) and the bank its rise needs (bankMin), at most HD_ROW[1], and none under HD_ROW[0]. The
// depth is taken at the middle of the block's longest upper face, or where the block is deepest
// along that face and its lower faces when the middle is too shallow for rows (the block over the
// shelf, whose middle stands over the shelf's lane). A depth is a distance to the nearest of the other level's faces, each a segment
// from its start to its end (hdFaceDist), so a face square to the upper one does not count past its
// end. A lot stands only where every point of it is clear of the other level's faces by the two
// holds, the bank and the other row, and of each climbing face by that street's blend there
// (bankBlend, against the row's height), a hold and HD_BLEND_SPARE. It also keeps off the lots of the
// faces lined before its own, so at a corner between two lined faces one building stands. Each face's
// clear stretch is cut into lots of its district's widths. A block with no upper row keeps its lower row unmarked, so it
// is still stopped at and given doors there. `drop` lists lots hdUnlevel found off level, and `bounded` measures each climbing face's blend from its own length (beyond, below).
export function hdTierLots(G: CityGraph, B: CBlock, I: HdBlock, d: District, key: number, crown: boolean, gr: Ground, drop: ReadonlySet<string>, bounded = false): { lots: CityFileLot[]; rd: number; depth: number } {
  const [w0, w1] = d === "commercial" ? [8, 14] : [9, 12], out: CityFileLot[] = [];
  let h = 0;
  const rnd = () => hash2(B.kx, B.kz, key, 0x1075 + h++);
  if (!I.lower.length) return { lots: [], rd: 0, depth: 0 };
  // (A block with one level only, its upper faces none, has its one row on its lower faces as
  // deep as its land allows up to HD_ROW[1], with no other level to keep clear of.)
  const one = !I.upper.length;
  const yOf = (f: number) => gr.node(G.streets[f >> 1].n0), yL = yOf(I.lower[0]), yU = one ? yL : yOf(I.upper[0]), W = bankMin(yU - yL);
  const conn = B.faces.filter((f) => !I.upper.includes(f) && !I.lower.includes(f));
  const fu = one ? -1 : I.upper.reduce((p, q) => (G.faceA1(q) - G.faceA0(q) > G.faceA1(p) - G.faceA0(p) ? q : p));
  const P = { x: 0, z: 0, h: 0 };
  const depthAt = (f: number, a: number, other: number[]) => { G.facePt(f, a, 0, P); return Math.min(...other.map((g) => hdFaceDist(G, g, P.x, P.z))); };
  const rowOf = (d: number) => Math.min(HD_ROW[1], Math.floor((d - 2 * BANK_HOLD - W) / 2 * 100) / 100);
  let depth = one ? Infinity : depthAt(fu, (G.faceA0(fu) + G.faceA1(fu)) / 2, I.lower);
  if (!one && rowOf(depth) < HD_ROW[0]) for (const [f, other] of [[fu, I.lower], ...I.lower.map((g) => [g, I.upper])] as [number, number[]][]) {
    for (let a = G.faceA0(f); a <= G.faceA1(f); a += 2) depth = Math.max(depth, depthAt(f, a, other));
  }
  const rd = one ? HD_ROW[1] : rowOf(depth);
  if (rd < HD_ROW[0]) return { lots: [], rd: 0, depth };
  const laid = (f: number, x: number, z: number) => out.some((l) => { const g = lotFace(l), [a, n] = G.toFace(g, x, z); return g !== f && a > l.a0 && a < l.a1 && n < l.depth; });
  const clear = (f: number, a: number, other: number[], y0: number) => {
    for (let n = 0.05; ; n = Math.min(rd, n + 2)) {
      G.facePt(f, a, n, P);
      if (!inPoly(B.poly, P.x, P.z) || laid(f, P.x, P.z)) return false;
      if (n === rd && other.some((g) => hdFaceDist(G, g, P.x, P.z) < 2 * BANK_HOLD + W + rd - 0.02)) return false;
      for (const c of conn) { const [ac, nc] = G.toFace(c, P.x, P.z), off = bounded ? Math.hypot(nc, beyond(c, P.x, P.z)) : nc; if (off < bankBlend(gr.face(c, ac) - y0, 0) + BANK_HOLD + HD_BLEND_SPARE) return false; }
      if (n === rd) return true;
    }
  };
  // (With `bounded`, a climbing face blends only beside its own length, and past its end the
  // distance counts from there: in a block that is not convex, the line of one of its faces runs on
  // across its land.)
  const beyond = (c: number, x: number, z: number) => { const st = G.streets[c >> 1], dx = x - st.x0, dz = z - st.z0, s = dx * Math.cos(st.h0) - dz * Math.sin(st.h0); return Math.max(0, -s, s - st.len); };
  const row = (faces: number[], other: number[], y0: number, lower: boolean) => {
    for (const f of faces) {
      const A0 = G.faceA0(f) + 0.5, A1 = G.faceA1(f) - 0.5, st = G.streets[f >> 1];
      // (The face's clear stretches, found every half metre.)
      const runs: [number, number][] = [];
      let r0 = NaN;
      for (let a = A0; a <= A1 + 1e-9; a += 0.5) {
        const ok = clear(f, a, other, y0);
        if (ok && r0 !== r0) r0 = a;
        if ((!ok || a + 0.5 > A1 + 1e-9) && r0 === r0) { const e = ok ? a : a - 0.5; if (e - r0 >= w0) runs.push([r0, e]); r0 = NaN; }
      }
      for (const [a0, a1] of runs) {
        const len = a1 - a0, n = Math.max(1, Math.round(len / ((w0 + w1) / 2))), ws = Array.from({ length: n }, () => w0 + (w1 - w0) * rnd()), sum = ws.reduce((s, w) => s + w, 0);
        let a = a0;
        ws.forEach((w, i) => {
          const b = i === n - 1 ? a1 : a + w * len / sum;
          out.push({ street: st.id, side: (f & 1) === 0 ? "r" : "l", a0: hdCm(a), a1: hdCm(b), depth: rd,
            ...(lower ? { floors: d === "commercial" ? 2 + Math.floor(hash2(B.kx, B.kz, key, 0x2f100 + Math.round(a * 10)) * 2) : 2, back: true as const } : crown ? { floors: 4 + Math.floor(rnd() * 4) } : {}) });
          a = b;
        });
      }
    }
  };
  if (!one) row(I.upper, I.lower, yU, false);
  row(I.lower, I.upper, yL, true);
  // (A block whose upper faces are too short for a row between their climbing streets' blends is
  // stopped at on its lower row, which then is not `back`.)
  const kept = out.filter((l) => !drop.has(hdLotKey(l)));
  if (!kept.some((l) => !l.back)) for (const l of kept) delete l.back;
  return { lots: kept, rd, depth };
}
// How far (x, z) lies in from face g's pavement back, the face taken as a segment from its start to
// its end: past either end, the distance to that end of the back (ground.ts `outside`). (toFace
// clamps its station to the street, so how far past the end is what the end's distance leaves
// beside the offset.)
export function hdFaceDist(G: CityGraph, g: number, x: number, z: number): number {
  const [a, n] = G.toFace(g, x, z), e = G.facePt(g, a, 0), ea = Math.sqrt(Math.max(0, (x - e.x) ** 2 + (z - e.z) ** 2 - n * n));
  return ea > 1e-6 ? Math.hypot(ea, Math.max(n, 0)) : n;
}
export const hdLotKey = (l: CityFileLot) => `${l.street}${l.side}${l.a0}`;
// How far the ground under lot l lies off its face's height at its middle, sampled every half metre
// over it, its edges included.
export function hdLevelOff(G: CityGraph, gr: Ground, l: CityFileLot): number {
  const f = lotFace(l), y0 = gr.face(f, (l.a0 + l.a1) / 2), na = Math.ceil((l.a1 - l.a0) / 0.5), nn = Math.ceil((l.depth - 0.05) / 0.5);
  let off = 0;
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nn; j++) { const p = G.facePt(f, l.a0 + (l.a1 - l.a0) * i / na, 0.05 + (l.depth - 0.05) * j / nn); off = Math.max(off, Math.abs(gr.at(p.x, p.z) - y0)); }
  return off;
}
// The tier lots of plan P (the flat twin) that the bank model's ground (tools/hillbank.ts), from P's
// lots and the heights ys, does not hold exactly level at their face's height (hdLevelOff).
export function hdUnlevel(P: CityPlan, ys: number[]): string[] {
  const G = P.graph, gr = new BankGround(G, groundLots(G, (b) => P.fileLots(b)), { heights: ys }), out: string[] = [];
  for (const B of G.blocks) for (const l of P.fileLots(B.id) ?? []) {
    if (hdLevelOff(G, gr, l) > 1e-9) out.push(hdLotKey(l));
  }
  return out;
}

// The drafted contents with a tier block's land outside its lots cleared. It keeps its trees,
// conifers, lamps and ground, its lots' buildings, and the gardens, sheds and planters that stand
// wholly on a lot's open area, the lot less its buildings' footprints (a shed's footprint taken as
// the 2.5 m square its rule fits), which the height field holds level at the lot's pad
// (hdFieldSpec). It returns how many gardens, sheds and planters it cleared.
export const HD_KEEP = new Set(["tree", "conifer", "lamp", "ground"]);
export function hdClearStrips(P: CityPlan, C: CityContents, info: HdBlock[]): number {
  const G = P.graph;
  let cleared = 0;
  for (const B of G.blocks) {
    const rows = C.blocks.get(B.id);
    if (info[B.id].kind !== "tier" || !rows) continue;
    const lots = P.fileLots(B.id) ?? [], feet = hdFootprints(G, null, B, rows);
    const onLot = (x: number, z: number) => !feet.some((q) => inPoly(q.quad, x, z)) && lots.some((l) => { const [a, n] = G.toFace(lotFace(l), x, z); return a >= l.a0 && a <= l.a1 && n >= 0 && n <= l.depth; });
    const open = (r: Recipe) => {
      const at = r.at, rect = r.rect as number[] | undefined;
      if (!at) return false;
      const [x0, z0, x1, z1] = r.k === "garden" && rect ? rect : r.k === "shed" ? [-1.25, -1.25, 1.25, 1.25] : [-1.1, -1.1, 1.1, 1.1];
      return hdRecipePts(r, x0, z0, x1, z1).every(([x, z]) => onLot(x, z));
    };
    const kept = rows.filter((r) => HD_KEEP.has(r.k) || (LOT_BUILDINGS.has(r.k) && typeof r.side === "number" && r.side >= 0) || ((r.k === "garden" || r.k === "shed" || r.k === "planter") && open(r)));
    cleared += rows.filter((r) => (r.k === "garden" || r.k === "shed" || r.k === "planter") && !kept.includes(r)).length;
    C.blocks.set(B.id, kept);
  }
  return cleared;
}
// A recipe's footprint (x0, z0, x1, z1 in its frame) as its four corners and its middle, in world
// metres.
export function hdRecipePts(r: Recipe, x0: number, z0: number, x1: number, z1: number): HdPt[] {
  const at = r.at!, fr = { ox: at[0], oz: at[1], rot: at[2] };
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([x, z]) => frameApply(fr, x, z) as HdPt);
}
// Each lot building of block B (a numbered `side` and a `rect`, as city.ts recipeLift finds it): its
// footprint's corners and its base (its face's datum at its front's middle, which is its lot's pad,
// or 0 with no ground given).
export interface HdFoot { quad: HdPt[]; base: number }
export function hdFootprints(G: CityGraph, gr: Ground | null, B: CBlock, rows: readonly Recipe[], inset = 0): HdFoot[] {
  const out: HdFoot[] = [];
  for (const r of rows) {
    const rect = r.rect as number[] | undefined;
    if (!LOT_BUILDINGS.has(r.k) || typeof r.side !== "number" || r.side < 0 || !rect || !r.at) continue;
    const [x0, z0, x1, z1] = rect, pts = hdRecipePts(r, x0 + inset, z0 + inset, x1 - inset, z1 - inset), f = B.sides[r.side];
    const [fx, fz] = hdRecipePts(r, (x0 + x1) / 2, z0, (x0 + x1) / 2, z0)[0];
    out.push({ quad: pts.slice(0, 4), base: gr ? gr.face(f, G.toFace(f, fx, fz)[0]) : 0 });
  }
  return out;
}
// How far (x, z) lies from face f's pavement back: from the back's point at the station nearest it
// (G.toFace clamps the station to the street), on either side of the back.
export function hdBackDist(G: CityGraph, f: number, x: number, z: number): number {
  const e = G.facePt(f, G.toFace(f, x, z)[0], 0);
  return Math.hypot(x - e.x, z - e.z);
}
// How far (x, z), inside a polygon, lies from its edge, and the point 10 cm out past the edge's
// nearest point; null on the edge itself.
export function hdEdgeOut(poly: HdPt[], x: number, z: number): [number, number, number] | null {
  let d = Infinity, qx = 0, qz = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], [u] = hdAlong([x, z], a, b), t = Math.max(0, Math.min(1, u));
    const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t, e = Math.hypot(x - px, z - pz);
    if (e < d) { d = e; qx = px; qz = pz; }
  }
  return d < 1e-6 ? null : [d, qx + (qx - x) / d * 0.1, qz + (qz - z) / d * 0.1];
}
// How far (x, z) lies from a convex quad's edge: 0 inside it.
export function hdQuadDist(q: HdPt[], x: number, z: number): number {
  if (inPoly(q, x, z)) return 0;
  let d = Infinity;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], [u, n] = hdAlong([x, z], a, b);
    d = Math.min(d, u < 0 ? Math.hypot(x - a[0], z - a[1]) : u > 1 ? Math.hypot(x - b[0], z - b[1]) : n);
  }
  return d;
}

// ---- The height field ------------------------------------------------------------------------
// Millbrook's land as one grid of heights (cityfile.ts CityFileField, ground.ts FieldGrid):
// FIELD_CELL m samples over FIELD_BOX, which holds the rim with a metre to spare. hdField designs
// it in four passes, each over the whole grid.
// 1. Holds (hdFieldSpec). A sample outside every sloped block (a block whose junctions are not all
//    at one height) takes the ground's answer there (Ground.at): a street's profile, a junction's
//    height, a level block's base. In a sloped block a sample within FIELD_HOLD of a pavement back
//    takes that face's datum at its nearest station. A sample within FIELD_HOLD of no back that is a
//    corner of a cell reaching out of the block (on the outside of a bend, beside a junction's
//    sidewalk corner) takes the ground's answer 10 cm out past the block edge's nearest point, so no
//    drawn cell stands over the pavement. A sample within FIELD_HOLD of a lot's open
//    area, in the lot or out of it, takes the lot's pad, its face's datum. FIELD_HOLD is a cell's
//    diagonal, so every cell that touches a back or an open area has all four corners held.
// 2. Bounds. A sample under a building's footprint or within FIELD_HOLD of it that is not held lies
//    between the building's base less FOUND_MAX and its base plus BURY_MAX.
// 3. A harmonic surface over the free samples between the holds (successive over-relaxation,
//    HD_SOR), with seeded relief (HD_NOISE) faded in from HD_NOISE.fade[0] to HD_NOISE.fade[1] m
//    from the nearest hold.
// 4. A slope limit of FIELD_STEEP, or a sample's own steeper `lim` in a town's rock-face zones
//    (HdFieldSpec), between each pair of samples the least of their two. Each sample's lowest and
//    highest heights that the holds and bounds leave it at that slope (L and U) come from two raster passes each, over the chamfer
//    metric of a cell (2 m along x or z, 2.83 m across). The surface is clamped between them and
//    lowered to the largest function under it that keeps that slope between neighbours, so it
//    keeps every hold and bound. A triangle can still be steeper than FIELD_STEEP where the slope
//    turns within it, as round a held sample lower or higher than all the land about it, so each
//    such triangle's free corners are moved the least that brings it to the slope, triangle after
//    triangle, until none is steeper. A sample whose L lies over its U lies between holds or bounds closer than the
//    slope allows (refusal check F1).
export const FIELD_CELL = 2, FIELD_BOX = { x0: -712, z0: -712, n: 721 };
export const FOUND_MAX = 1.8, BURY_MAX = 1.2, FIELD_HOLD = 2.83;
// The most the field may fall under a building's base along its walls (F4). The scene draws no
// foundation, so a wall stands on the grass only where the field keeps this close to its base.
export const HD_WALL_GAP = 0.03;
export const HD_SLOPE_FIX = { margin: 0.003, rounds: 200 };   // (the triangles are brought that much under FIELD_STEEP, in at most that many rounds)
export const HD_NOISE = { octaves: [[30, 0.6], [12, 0.3]], fade: [4, 14] };
export const HD_SOR = { omega: 1.9, sweeps: 400, still: 0.001 };
// Whether block B is sloped: a land block whose junctions are not all at one height, or one marked
// `field` (ground.ts Ground.sloped, which the scene answers from the field).
export const hdSloped = (G: CityGraph, gr: Ground, B: CBlock) => !B.water && (!!B.field || new Set(B.faces.flatMap((f) => [gr.node(G.streets[f >> 1].n0), gr.node(G.streets[f >> 1].n1)])).size > 1);
// What the field is designed from, by sample k (row k / W, column k % W): the sloped block it lies
// in (or -1), whether it is held, and its bounds (lo = hi = its hold where held); holds that
// disagree at one sample; and for the checks, each lot's pad with its open area's points, each
// building's footprint, and each kept garden, shed and planter with its lot's pad.
// Each sample also has its slope limit, `lim`: FIELD_STEEP, or in a town's rock-face zones
// (HillTown.cliff) as steep as the zone allows, up to CLIFF_STEEP. A pair of samples or a triangle
// takes the least limit of its samples.
export interface HdFieldSpec {
  W: number; block: Int32Array; held: Uint8Array; lo: Float64Array; hi: Float64Array; lim: Float64Array; clash: string[];
  pads: { y: number; pts: number[] }[]; feet: HdFoot[]; kept: { y: number; pts: HdPt[] }[];
}
// A polygon of land a town holds level at y (HillTown.holds); bank houses stand HD_HOLD_CLEAR m or
// more off it. With `fall`, the field round it is bounded from below by a cone falling 1 m for every
// `fall` m out from it, down to `foot` m, so the land falls away from the hold no steeper than that
// (a held top with the slope limit's own fall all round has drawn triangles steeper than the limit
// at its edge, where the slope turns). With `recipe`, the hold carries something drawn on it (as
// Ravensgate's keep), in the contents of the block holding the hold's first point.
export interface HdHold { poly: HdPt[]; y: number; fall?: number; foot?: number; recipe?: Recipe }
// A town's rock faces: the slope limit at (x, z), FIELD_STEEP outside them (HillTown.cliff).
export type HdCliff = (x: number, z: number) => number;
export const HD_HOLD_CLEAR = 6;
// HdLand gives what a town asks of the land at (x, z) besides its holds (HillTown.land): the lowest and
// highest the field may stand there, or null where it asks nothing. A sample whose two are equal is held at
// that height, in a street's pavement too, as under a bridge where a river's bed runs on. Any
// other bounds only a sample of a sloped block that nothing holds.
export type HdLand = (x: number, z: number) => [number, number] | null;
// The land above a town's sea cliffs (HillTown.bluff): where its shore road may stand high at the town's
// edge, with the cliff below it to the sea (src/seacliff.ts).
export type HdBluff = (x: number, z: number) => boolean;
// hdSeaOff gives how far (x, z) lies out past the back of the nearest pavement that looks out of town, and
// the street's height there: the sea's side of the shore road in a bluff.
function hdSeaOff(P: CityPlan): (x: number, z: number) => { off: number; y: number } {
  const G = P.graph, faces = G.streets.flatMap((st) => (st.inCity ? [st.id * 2, st.id * 2 + 1] : [])).filter((f) => G.faceBlock[f] < 0), at = { x: 0, z: 0, h: 0 };
  return (x, z) => {
    let best = Infinity, off = -Infinity, y = 0;
    for (const f of faces) {
      const [a0, n] = G.toFace(f, x, z), a = Math.min(G.faceLen(f), Math.max(0, a0)), p = G.facePt(f, a, 0, at), d = Math.hypot(x - p.x, z - p.z);
      if (d < best) { best = d; off = n; y = P.ground.face(f, a); }
    }
    return { off, y };
  };
}
export const hdSampleX = (k: number, W: number) => FIELD_BOX.x0 + (k % W) * FIELD_CELL, hdSampleZ = (k: number, W: number) => FIELD_BOX.z0 + Math.floor(k / W) * FIELD_CELL;
export function hdFieldSpec(P: CityPlan, holds: readonly HdHold[] = [], cliff?: HdCliff, land?: HdLand, bluff?: HdBluff): HdFieldSpec {
  const G = P.graph, gr = P.ground, n = FIELD_BOX.n, W = n + 1, N = W * W, c = FIELD_CELL, x0 = FIELD_BOX.x0, z0 = FIELD_BOX.z0;
  const lim = new Float64Array(N).fill(FIELD_STEEP);
  if (cliff) for (let k = 0; k < N; k++) lim[k] = Math.min(CLIFF_STEEP, Math.max(FIELD_STEEP, cliff(hdSampleX(k, W), hdSampleZ(k, W))));
  const block = new Int32Array(N).fill(-1), held = new Uint8Array(N), lo = new Float64Array(N).fill(-Infinity), hi = new Float64Array(N).fill(Infinity);
  const clash: string[] = [], pads: HdFieldSpec["pads"] = [], feet: HdFoot[] = [], kept: HdFieldSpec["kept"] = [];
  const hold = (k: number, y: number, what: string) => {
    if (!held[k]) { held[k] = 1; lo[k] = hi[k] = y; return; }
    if (Math.abs(lo[k] - y) > 0.005 && clash.length < 20) clash.push(`at ${hdSampleX(k, W)}, ${hdSampleZ(k, W)}: ${lo[k].toFixed(2)} m and ${what}'s ${y.toFixed(2)} m`);
  };
  // (Every sample within r of (x, z).)
  const near = (x: number, z: number, r: number, fn: (k: number) => void) => {
    for (let j = Math.max(0, Math.ceil((z - r - z0) / c)); j <= Math.min(n, Math.floor((z + r - z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((x - r - x0) / c)); i <= Math.min(n, Math.floor((x + r - x0) / c)); i++)
        if (Math.hypot(x0 + i * c - x, z0 + j * c - z) <= r) fn(j * W + i);
  };
  const sloped = G.blocks.filter((B) => hdSloped(G, gr, B));
  for (const B of sloped) {
    const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]);
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - z0) / c)); j <= Math.min(n, Math.floor((Math.max(...zs) - z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((Math.min(...xs) - x0) / c)); i <= Math.min(n, Math.floor((Math.max(...xs) - x0) / c)); i++)
        if (inPoly(B.poly, x0 + i * c, z0 + j * c)) block[j * W + i] = B.id;
  }
  // 1. Off the sloped blocks, the ground's own answer; in them, the pavement backs' datum. (Out past a
  // bluff's shore road, the road's own height beside it: nothing draws those samples, and at the sea's
  // height they would bound the slope behind the road.)
  const seaOff = bluff ? hdSeaOff(P) : null;
  for (let k = 0; k < N; k++) {
    const x = hdSampleX(k, W), z = hdSampleZ(k, W), b = block[k];
    if (b < 0) {
      const sea = seaOff && bluff!(x, z) ? seaOff(x, z) : null;
      hold(k, sea && sea.off > 0 ? sea.y : gr.at(x, z), "the ground");
      continue;
    }
    let best = -1, bd = FIELD_HOLD;
    for (const f of G.blocks[b].faces) { const d = hdBackDist(G, f, x, z); if (d <= bd) { bd = d; best = f; } }
    if (best >= 0) { hold(k, gr.face(best, G.toFace(best, x, z)[0]), `face ${best}`); continue; }
    const i = k % W, j = (k - i) / W;
    let edge = false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (i + di >= 0 && i + di <= n && j + dj >= 0 && j + dj <= n && block[k + dj * W + di] !== b) edge = true;
    const e = edge ? hdEdgeOut(G.blocks[b].poly, x, z) : null;
    if (e) hold(k, gr.at(e[1], e[2]), "a junction's corner");
  }
  // The lots' open areas, every half metre over each lot, its edges included.
  for (const B of sloped) {
    const rows = P.contents?.blocks.get(B.id) ?? [], own = hdFootprints(G, gr, B, rows), at = { x: 0, z: 0, h: 0 };
    feet.push(...own);
    for (const l of P.fileLots(B.id) ?? []) {
      const f = lotFace(l), y = gr.face(f, (l.a0 + l.a1) / 2), na = Math.ceil((l.a1 - l.a0) / 0.5), nn = Math.ceil(l.depth / 0.5), pts: number[] = [];
      for (let i = 0; i <= na; i++) for (let j = 0; j <= nn; j++) {
        G.facePt(f, l.a0 + (l.a1 - l.a0) * i / na, l.depth * j / nn, at);
        if (own.some((q) => inPoly(q.quad, at.x, at.z))) continue;
        pts.push(at.x, at.z);
        near(at.x, at.z, FIELD_HOLD, (k) => hold(k, y, `lot ${l.street}${l.side} ${l.a0}`));
      }
      pads.push({ y, pts });
    }
    // (Each garden, shed and planter hdClearStrips kept, with its lot's pad.)
    for (const r of rows) {
      if (r.k !== "garden" && r.k !== "shed" && r.k !== "planter") continue;
      const rect = r.rect as number[] | undefined, [a, b0, a1, b1] = r.k === "garden" && rect ? rect : r.k === "shed" ? [-1.25, -1.25, 1.25, 1.25] : [-1.1, -1.1, 1.1, 1.1];
      const pts = hdRecipePts(r, a, b0, a1, b1), [mx, mz] = pts[4];
      const l = (P.fileLots(B.id) ?? []).find((m) => { const [u, v] = G.toFace(lotFace(m), mx, mz); return u >= m.a0 && u <= m.a1 && v >= 0 && v <= m.depth; });
      kept.push({ y: l ? gr.face(lotFace(l), (l.a0 + l.a1) / 2) : NaN, pts });
    }
  }
  // (Each of the town's own holds, over its polygon and FIELD_HOLD round it.)
  for (const H of holds) {
    const xs = H.poly.map((q) => q[0]), zs = H.poly.map((q) => q[1]);
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - FIELD_HOLD - z0) / c)); j <= Math.min(n, Math.floor((Math.max(...zs) + FIELD_HOLD - z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((Math.min(...xs) - FIELD_HOLD - x0) / c)); i <= Math.min(n, Math.floor((Math.max(...xs) + FIELD_HOLD - x0) / c)); i++) {
        const x = x0 + i * c, z = z0 + j * c;
        if (block[j * W + i] >= 0 && (inPoly(H.poly, x, z) || polyDist(H.poly, x, z) <= FIELD_HOLD)) hold(j * W + i, H.y, "a hold");
      }
    if (!H.fall) continue;
    const R = FIELD_HOLD + (H.y - (H.foot ?? 0)) * H.fall;
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - R - z0) / c)); j <= Math.min(n, Math.floor((Math.max(...zs) + R - z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((Math.min(...xs) - R - x0) / c)); i <= Math.min(n, Math.floor((Math.max(...xs) + R - x0) / c)); i++) {
        const k = j * W + i, x = x0 + i * c, z = z0 + j * c;
        if (block[k] < 0 || held[k] || inPoly(H.poly, x, z)) continue;
        const d = polyDist(H.poly, x, z) - FIELD_HOLD;
        if (d < R - FIELD_HOLD) lo[k] = Math.max(lo[k], H.y - d / H.fall);
      }
  }
  // 2. Each building's bounds.
  for (const q of feet) {
    const xs = q.quad.map((p) => p[0]), zs = q.quad.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    near(cx, cz, Math.hypot(Math.max(...xs) - cx, Math.max(...zs) - cz) + FIELD_HOLD, (k) => {
      if (held[k] || hdQuadDist(q.quad, hdSampleX(k, W), hdSampleZ(k, W)) > FIELD_HOLD) return;
      lo[k] = Math.max(lo[k], q.base - FOUND_MAX); hi[k] = Math.min(hi[k], q.base + BURY_MAX);
    });
  }
  if (land) for (let k = 0; k < N; k++) {
    const b = land(hdSampleX(k, W), hdSampleZ(k, W));
    if (!b) continue;
    if (b[0] === b[1]) { held[k] = 1; lo[k] = hi[k] = b[0]; } else if (block[k] >= 0 && !held[k]) { lo[k] = Math.max(lo[k], b[0]); hi[k] = Math.min(hi[k], b[1]); }
  }
  return { W, block, held, lo, hi, lim, clash, pads, feet, kept };
}
// Seeded value noise in -1 to 1 at wavelength `wl` m (HD_NOISE).
export function hdNoise(x: number, z: number, wl: number, key: number, salt: number): number {
  const u = x / wl, v = z / wl, i = Math.floor(u), j = Math.floor(v), e = (t: number) => t * t * (3 - 2 * t), fu = e(u - i), fv = e(v - j);
  const a = hash2(i, j, key, salt), b = hash2(i + 1, j, key, salt), c = hash2(i, j + 1, key, salt), d = hash2(i + 1, j + 1, key, salt);
  return (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv) * 2 - 1;
}
// The field designed from its spec (passes 3 and 4 above): the grid, its heights before they were
// rounded to the centimetre, each sample's L and U with the sample each comes from, and what the
// passes came to.
export interface HdBaked { grid: FieldGrid; f: Float64Array; L: Float64Array; U: Float64Array; Ls: Int32Array; Us: Int32Array; free: number; bounded: number; sweeps: number; fixRounds: number }
export function hdField(S: HdFieldSpec, key: number): HdBaked {
  const { W, block, held, lo, hi, lim } = S, N = W * W, ca = FIELD_CELL, cd = ca * Math.SQRT2;
  // L and U, each from two raster passes, which find the chamfer metric's cone exactly.
  const L = Float64Array.from(lo), U = Float64Array.from(hi), Ls = new Int32Array(N), Us = new Int32Array(N);
  for (let k = 0; k < N; k++) { Ls[k] = L[k] > -Infinity ? k : -1; Us[k] = U[k] < Infinity ? k : -1; }
  const relax = (k: number, m: number, d: number) => {
    const c = d * Math.min(lim[k], lim[m]);
    if (U[m] + c < U[k]) { U[k] = U[m] + c; Us[k] = Us[m]; }
    if (L[m] - c > L[k]) { L[k] = L[m] - c; Ls[k] = Ls[m]; }
  };
  for (let k = 0; k < N; k++) {
    const i = k % W;
    if (i) relax(k, k - 1, ca);
    if (k >= W) { relax(k, k - W, ca); if (i) relax(k, k - W - 1, cd); if (i < W - 1) relax(k, k - W + 1, cd); }
  }
  for (let k = N - 1; k >= 0; k--) {
    const i = k % W;
    if (i < W - 1) relax(k, k + 1, ca);
    if (k + W < N) { relax(k, k + W, ca); if (i < W - 1) relax(k, k + W + 1, cd); if (i) relax(k, k + W - 1, cd); }
  }
  // The harmonic base, started halfway between L and U.
  const f = Float64Array.from(lo), free: number[] = [];
  let bounded = 0;
  for (let k = 0; k < N; k++) if (block[k] >= 0 && !held[k]) { free.push(k); f[k] = (L[k] + U[k]) / 2; if (lo[k] > -Infinity) bounded++; }
  let sweeps = 0;
  for (; sweeps < HD_SOR.sweeps; sweeps++) {
    let most = 0;
    for (const k of free) { const d = HD_SOR.omega * ((f[k - 1] + f[k + 1] + f[k - W] + f[k + W]) / 4 - f[k]); f[k] += d; most = Math.max(most, Math.abs(d)); }
    if (most < HD_SOR.still) { sweeps++; break; }
  }
  // The relief, faded in by the distance to the nearest hold (two raster passes, chamfer 2 and
  // 2.83 m).
  const dist = new Float64Array(N);
  for (let k = 0; k < N; k++) dist[k] = held[k] ? 0 : Infinity;
  const D2 = FIELD_CELL * Math.SQRT2;
  for (let k = 0; k < N; k++) {
    const i = k % W;
    if (i) dist[k] = Math.min(dist[k], dist[k - 1] + FIELD_CELL);
    if (k >= W) { dist[k] = Math.min(dist[k], dist[k - W] + FIELD_CELL); if (i) dist[k] = Math.min(dist[k], dist[k - W - 1] + D2); if (i < W - 1) dist[k] = Math.min(dist[k], dist[k - W + 1] + D2); }
  }
  for (let k = N - 1; k >= 0; k--) {
    const i = k % W;
    if (i < W - 1) dist[k] = Math.min(dist[k], dist[k + 1] + FIELD_CELL);
    if (k + W < N) { dist[k] = Math.min(dist[k], dist[k + W] + FIELD_CELL); if (i < W - 1) dist[k] = Math.min(dist[k], dist[k + W + 1] + D2); if (i) dist[k] = Math.min(dist[k], dist[k + W - 1] + D2); }
  }
  const [d0, d1] = HD_NOISE.fade;
  for (const k of free) {
    const t = Math.min(1, Math.max(0, (dist[k] - d0) / (d1 - d0))), x = hdSampleX(k, W), z = hdSampleZ(k, W);
    let r = 0;
    HD_NOISE.octaves.forEach(([wl, amp], o) => { r += amp * hdNoise(x, z, wl, key, 0xf1e1d + o); });
    f[k] = Math.min(U[k], Math.max(L[k], f[k] + t * t * (3 - 2 * t) * r));
  }
  // The slope limit between neighbours: lowered to the largest function under it that keeps it,
  // pass after pass until nothing moves (the holds do not move, so a pass may leave a little for
  // the next).
  for (let round = 0; round < 50; round++) {
    let moved = 0;
    const lower = (k: number, m: number, d: number) => { const c = d * Math.min(lim[k], lim[m]); if (f[m] + c < f[k]) { moved = Math.max(moved, f[k] - f[m] - c); f[k] = f[m] + c; } };
    for (const k of free) { lower(k, k - 1, ca); lower(k, k - W - 1, cd); lower(k, k - W, ca); lower(k, k - W + 1, cd); }
    for (let i = free.length - 1; i >= 0; i--) { const k = free[i]; lower(k, k + 1, ca); lower(k, k + W + 1, cd); lower(k, k + W, ca); lower(k, k + W - 1, cd); }
    if (moved < 1e-9) break;
  }
  // The slope limit on each triangle. A triangle's corners v0, v1, v2 run so that d1 = h1 - h0 and
  // d2 = h2 - h1 are its rises along x and z (or z and x) over a cell, and it is too steep where
  // |(d1, d2)| exceeds r. Its free corners move the least that scales (d1, d2) to r; with one free
  // corner, the least that brings it to r. Each move is then clamped to the corner's bounds.
  const isFree = new Uint8Array(N), C = [[-1, 0], [1, -1], [0, 1]];
  for (const k of free) isFree[k] = 1;
  const cells = new Set<number>();
  for (const k of free) for (const m of [k, k - 1, k - W, k - W - 1]) cells.add(m);
  const tris: number[] = [];
  for (const k of cells) tris.push(k, k + 1, k + W + 1, k, k + W, k + W + 1);
  let fixRounds = 0;
  for (; fixRounds < HD_SLOPE_FIX.rounds; fixRounds++) {
    let worst = 0;
    for (let t = 0; t < tris.length; t += 3) {
      const v = [tris[t], tris[t + 1], tris[t + 2]], d1 = f[v[1]] - f[v[0]], d2 = f[v[2]] - f[v[1]], g = Math.hypot(d1, d2);
      const r = FIELD_CELL * (Math.min(lim[v[0]], lim[v[1]], lim[v[2]]) - HD_SLOPE_FIX.margin);
      if (g <= r) continue;
      worst = Math.max(worst, g - r);
      const F = [0, 1, 2].filter((i) => isFree[v[i]]);
      if (!F.length) continue;
      const e1 = d1 * (r / g - 1), e2 = d2 * (r / g - 1);
      let move: number[];
      if (F.length === 1) {
        // (|d + c x| = r for the root x nearest 0, or the least |d + c x| where no x reaches r.)
        const [cx, cz] = C[F[0]], cc = cx * cx + cz * cz, cdv = cx * d1 + cz * d2, disc = cdv * cdv - cc * (g * g - r * r);
        move = [disc >= 0 ? (-cdv + Math.sign(cdv) * Math.sqrt(disc)) / cc : -cdv / cc];
        if (disc >= 0 && Math.abs((-cdv - Math.sign(cdv) * Math.sqrt(disc)) / cc) < Math.abs(move[0])) move[0] = (-cdv - Math.sign(cdv) * Math.sqrt(disc)) / cc;
      } else {
        // (The least move with M x = e: x = M^T (M M^T)^-1 e, M the free corners' columns.)
        let a = 0, b = 0, c = 0;
        for (const i of F) { a += C[i][0] * C[i][0]; b += C[i][0] * C[i][1]; c += C[i][1] * C[i][1]; }
        const det = a * c - b * b, y1 = (c * e1 - b * e2) / det, y2 = (a * e2 - b * e1) / det;
        move = F.map((i) => C[i][0] * y1 + C[i][1] * y2);
      }
      F.forEach((i, j) => { const k = v[i]; f[k] = Math.min(hi[k], Math.max(lo[k], f[k] + move[j])); });
    }
    if (worst < 1e-6) break;
  }
  const h = new Uint16Array(N);
  for (let k = 0; k < N; k++) h[k] = Math.round(f[k] * 100) + FIELD_ZERO;
  return { grid: { x0: FIELD_BOX.x0, z0: FIELD_BOX.z0, cell: FIELD_CELL, n: FIELD_BOX.n, h }, f, L, U, Ls, Us, free: free.length, bounded, sweeps, fixRounds };
}
// The fractions of the way from (ax, az) to (bx, bz), 0 and 1 among them, at which the segment
// crosses a line of the field's grid or a cell's diagonal. The field is linear between two stops,
// so its lowest and highest points along the segment lie at stops. (F4 and hills check 11.)
export function fieldStops(g: { x0: number; z0: number; cell: number }, ax: number, az: number, bx: number, bz: number): number[] {
  const u = (ax - g.x0) / g.cell, v = (az - g.z0) / g.cell, du = (bx - ax) / g.cell, dv = (bz - az) / g.cell, ts = [0, 1];
  const cross = (s: number, ds: number) => { if (ds !== 0) for (let k = Math.ceil(Math.min(s, s + ds)); k <= Math.max(s, s + ds); k++) ts.push((k - s) / ds); };
  cross(u, du); cross(v, dv); cross(u - v, du - dv);
  return ts.filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b);
}
// The field's height at (x, z), from the triangle of its cell that holds it (the cut from (X, Z)
// to (X + cell, Z + cell)); NaN outside the grid.
export function hdFieldAt(g: FieldGrid, x: number, z: number): number {
  const W = g.n + 1, u = (x - g.x0) / g.cell, v = (z - g.z0) / g.cell, i = Math.min(g.n - 1, Math.floor(u)), j = Math.min(g.n - 1, Math.floor(v));
  if (u < 0 || v < 0 || u > g.n || v > g.n) return NaN;
  const fu = u - i, fv = v - j, q = (a: number, b: number) => (g.h[(j + b) * W + i + a] - FIELD_ZERO) * 0.01;
  return fu >= fv ? q(0, 0) + (q(1, 0) - q(0, 0)) * fu + (q(1, 1) - q(1, 0)) * fv : q(0, 0) + (q(1, 1) - q(0, 1)) * fu + (q(0, 1) - q(0, 0)) * fv;
}

// Trees on a tier block's free land (the samples hdFieldSpec neither holds nor bounds), in seeded
// clumps: on an HD_TREE.step grid, each point moved up to HD_TREE.jitter m by its own hash, a tree
// wherever the clump noise (HD_TREE.clump m across) plus HD_TREE.low times how far the land lies
// under its ring HD_TREE.ring m round passes HD_TREE.pass, HD_TREE.lot m or more from every lot,
// HD_TREE.edge m in from the block's pavement backs and HD_TREE.apart m from every tree already
// there, and HD_HOUSE.tree m from every bank house. Land lower than its surroundings therefore takes more trees.
// A town may set its own pass for a block (HillTown.crag), and on such a block a point that takes no
// tree, where the land is steeper than HD_TREE.rockSlope, takes a rock with odds HD_TREE.rockOdds,
// on the slopes the field bounds round a hold too. A pass of Infinity leaves such a block no field
// trees, only its rocks (Dry Gulch's mesa). No tree or rock stands where the land is steeper than
// FIELD_STEEP, on a rock face (HdCliff), which city.ts fieldGround draws as bare rock.
// Whether (x, z) is on block B's free land: a sample the field neither holds nor (unless `bounded`
// counts too) bounds from below.
export function hdFree(S: HdFieldSpec, B: CBlock, x: number, z: number, bounded = false): boolean {
  const W = S.W, i = Math.round((x - FIELD_BOX.x0) / FIELD_CELL), j = Math.round((z - FIELD_BOX.z0) / FIELD_CELL), k = j * W + i;
  return S.block[k] === B.id && !S.held[k] && (bounded || S.lo[k] === -Infinity);
}
export const HD_TREE = { step: 5, jitter: 1.5, lot: 3, edge: 5, apart: 5, clump: 40, ring: 10, low: 0.25, pass: 0.6, h: [5, 8], r: [1.4, 2.2], rockSlope: 0.3, rockOdds: 0.6, rock: [1.8, 3.6] };
export function hdFieldTrees(P: CityPlan, B: CBlock, rows: Recipe[], S: HdFieldSpec, g: FieldGrid, houses: HdPt[][], crag: number | null = null): Recipe[] {
  const G = P.graph, kinds = P.style.trees.kinds.length, greens = P.style.trees.greens.length, out: Recipe[] = [];
  const lots = (P.fileLots(B.id) ?? []).map((l) => ({ f: lotFace(l), a0: l.a0, a1: l.a1, d: l.depth }));
  const trees: HdPt[] = rows.filter((r) => r.k === "tree" || r.k === "conifer").map((r) => { const at = r.at ?? [0, 0, 0]; return frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number); });
  const edge = (x: number, z: number) => Math.min(...B.faces.map((f) => hdBackDist(G, f, x, z)));
  const fromLot = (x: number, z: number) => {
    let d = Infinity;
    for (const L of lots) {
      const [a, n] = G.toFace(L.f, x, z), ea = a < L.a0 ? L.a0 - a : a > L.a1 ? a - L.a1 : 0, en = n > L.d ? n - L.d : n < 0 ? -n : 0;
      d = Math.min(d, Math.hypot(ea, en));
    }
    return d;
  };
  const free = (x: number, z: number) => hdFree(S, B, x, z);
  const low = (x: number, z: number) => {
    let m = 0;
    for (let a = 0; a < 8; a++) m += hdFieldAt(g, x + HD_TREE.ring * Math.cos(a * Math.PI / 4), z + HD_TREE.ring * Math.sin(a * Math.PI / 4)) / 8;
    return Math.max(-1, Math.min(1, m - hdFieldAt(g, x, z)));
  };
  const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), T = HD_TREE.step;
  for (let gx = Math.floor(Math.min(...xs) / T); gx * T <= Math.max(...xs); gx++) for (let gz = Math.floor(Math.min(...zs) / T); gz * T <= Math.max(...zs); gz++) {
    const h = (k: number) => hash2(gx, gz, B.id, 0x7ee5 + k), x = gx * T + (h(0) * 2 - 1) * HD_TREE.jitter, z = gz * T + (h(1) * 2 - 1) * HD_TREE.jitter;
    const open = free(x, z);
    if (!inPoly(B.poly, x, z) || !(open || (crag !== null && hdFree(S, B, x, z, true)))) continue;
    if (edge(x, z) < HD_TREE.edge || fromLot(x, z) < HD_TREE.lot || houses.some((q) => inPoly(q, x, z) || polyDist(q, x, z) < HD_HOUSE.tree) || trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < HD_TREE.apart)) continue;
    const e = 1, slope = Math.hypot(hdFieldAt(g, x + e, z) - hdFieldAt(g, x - e, z), hdFieldAt(g, x, z + e) - hdFieldAt(g, x, z - e)) / (2 * e);
    if (slope > FIELD_STEEP + 0.02) continue;   // (a rock face, drawn bare: city.ts fieldGround)
    if (!open || (hdNoise(x, z, HD_TREE.clump, P.seed, 0xc1) + 1) / 2 + HD_TREE.low * low(x, z) < (crag ?? HD_TREE.pass)) {
      if (crag !== null && slope > HD_TREE.rockSlope && h(6) < HD_TREE.rockOdds) {
        trees.push([x, z]);
        out.push({ k: "rock", at: [hdCm(x), hdCm(z), 0], x: 0, z: 0, r: hdCm(HD_TREE.rock[0] + (HD_TREE.rock[1] - HD_TREE.rock[0]) * h(7)) });
      }
      continue;
    }
    trees.push([x, z]);
    out.push({ k: "tree", at: [hdCm(x), hdCm(z), 0], x: 0, z: 0, h: hdCm(HD_TREE.h[0] + (HD_TREE.h[1] - HD_TREE.h[0]) * h(2)), r: hdCm(HD_TREE.r[0] + (HD_TREE.r[1] - HD_TREE.r[0]) * h(3)), kind: Math.floor(h(4) * kinds), g: Math.floor(h(5) * greens) });
  }
  return out;
}

// Bank houses (docs/long-day-cities.md, "Millbrook"): houses on a tier block's free slopes, each a
// hillHouse recipe facing downhill (city.ts DRAW.hillHouse stands it on a foundation storey). On a
// HD_HOUSE.step grid taken in a seeded order, a house HD_HOUSE.w wide and HD_HOUSE.d deep (by the
// point's hash) is set with its front's middle downhill of the point by half its depth, square to the
// field's slope there, wherever that slope is HD_HOUSE.slope or more and climbs at most HD_HOUSE.rise
// across the house's depth, and every corner lies in the block, HD_HOUSE.back m or more from every
// pavement back, outside every lot grown by HD_HOUSE.lot m and clear of every house already set by
// HD_HOUSE.gap m, the block's stepped rows (`stepped`) among them. `plinth` is its foundation's height, from hillSpan on P's ground (with its field).
export const HD_HOUSE = { w: [9, 12], d: [8, 9.5], step: 2, slope: 0.04, rise: 5.5, back: 4, lot: 2, gap: 2.5, tree: 1.5, floors3: 0.3 };
// On an open hillside (HillTown.houses) the houses stand only within `road.near` m of a pavement,
// and `road.gap` m apart, two storeys high under pitched roofs.
export interface HdRoadHouses { near: number; gap: number }
export function hdBankHouses(P: CityPlan, B: CBlock, avoid: readonly HdPt[][] = [], road: HdRoadHouses | null = null, stepped: readonly HdPt[][] = []): { rows: Recipe[]; quads: HdPt[][] } {
  const G = P.graph, gr = P.ground, lots = P.fileLots(B.id) ?? [], walls = P.style.walls.residential, tiles = [FACADE.BRICK, FACADE.RESIDENTIAL, FACADE.APARTMENT];
  const taken: HdPt[][] = lots.map((l) => {
    const f = lotFace(l), L = HD_HOUSE.lot;
    return ([[l.a0 - L, -1], [l.a1 + L, -1], [l.a1 + L, l.depth + L], [l.a0 - L, l.depth + L]] as HdPt[]).map(([a, n]) => { const p = G.facePt(f, a, n); return [p.x, p.z] as HdPt; });
  });
  // (An open hillside is not convex, so a point in it can lie behind the line of one of its faces.)
  const back = (x: number, z: number) => Math.min(...B.faces.map((f) => { const n = G.toFace(f, x, z)[1]; return n < 0 && !road ? 0 : hdBackDist(G, f, x, z); }));
  // (near tells whether two quads overlap or lie within d of each other.)
  const near = (p: HdPt[], q: HdPt[], d: number) => p.some(([x, z]) => inPoly(q, x, z) || polyDist(q, x, z) < d) || q.some(([x, z]) => inPoly(p, x, z) || polyDist(p, x, z) < d);
  const xs = B.poly.map((p) => p[0]), zs = B.poly.map((p) => p[1]), pts: HdPt[] = [];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += HD_HOUSE.step) for (let z = Math.min(...zs); z <= Math.max(...zs); z += HD_HOUSE.step) pts.push([x, z]);
  const h = (x: number, z: number, k: number) => hash2(Math.round(x * 10), Math.round(z * 10), B.id, 0x4005e + k);
  pts.sort((p, q) => h(p[0], p[1], 0) - h(q[0], q[1], 0));
  const rows: Recipe[] = [], quads: HdPt[][] = [...stepped];
  for (const [cx, cz] of pts) {
    if (!inPoly(B.poly, cx, cz) || (road && back(cx, cz) > road.near)) continue;
    const gx = (gr.at(cx + 1, cz) - gr.at(cx - 1, cz)) / 2, gz = (gr.at(cx, cz + 1) - gr.at(cx, cz - 1)) / 2, sl = Math.hypot(gx, gz);
    const w = HD_HOUSE.w[0] + (HD_HOUSE.w[1] - HD_HOUSE.w[0]) * h(cx, cz, 1), d = HD_HOUSE.d[0] + (HD_HOUSE.d[1] - HD_HOUSE.d[0]) * h(cx, cz, 2);
    if (sl < HD_HOUSE.slope || sl * d > HD_HOUSE.rise) continue;
    // (Its frame's origin is the middle of its front, and +z points uphill.)
    const ux = gx / sl, uz = gz / sl, fr = { ox: hdCm(cx - ux * d / 2), oz: hdCm(cz - uz * d / 2), rot: Math.round(Math.atan2(ux, uz) * 1e6) / 1e6 }, rect = [-w / 2, 0, w / 2, d].map(hdCm);
    const q = ([[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]] as HdPt[]).map(([x, z]) => frameApply(fr, x, z) as HdPt);
    if (!q.every(([x, z]) => inPoly(B.poly, x, z) && back(x, z) >= HD_HOUSE.back)) continue;
    if (taken.some((o) => near(q, o, 0)) || quads.some((o) => near(q, o, road?.gap ?? HD_HOUSE.gap)) || avoid.some((o) => near(q, o, HD_HOLD_CLEAR))) continue;
    const [lo, hi] = hillSpan(gr, fr, rect);
    if (hi - lo > HD_HOUSE.rise + 0.5) continue;   // (F9's own limit on the ground under the whole footprint)
    quads.push(q);
    rows.push({ k: "hillHouse", at: [fr.ox, fr.oz, fr.rot], rect, wall: walls[Math.floor(h(cx, cz, 3) * walls.length)], floors: 2 + (!road && h(cx, cz, 4) < HD_HOUSE.floors3 ? 1 : 0), plinth: hdCm(hi - lo + HILL_SINK + HILL_CLEAR),
      ...(road ? { tile: FACADE.SIDING, gable: P.style.gables[Math.floor(h(cx, cz, 5) * P.style.gables.length)] } : { tile: tiles[Math.floor(h(cx, cz, 5) * tiles.length)] }) });
  }
  return { rows, quads };
}

// Stepped rows: touching houses up each straight climbing street of a block, each a hillHouse recipe
// with a `stoop` (city.ts DRAW.hillHouse), so each stands a step above the one below it. Runs of
// HD_STEP.run houses stand HD_STEP.gap m apart, which leaves the houses behind a way through. A house's
// front stands HD_STEP.set m from the pavement's back, its neighbour's 10 cm further, so that their
// roofs' edges do not meet in one plane. A house is left out where it would leave its block, come
// within HD_STEP.clear m of a lot, of another street's row or of land in `avoid`, or HD_STEP.back m of
// another street, and where its ground climbs over HD_STEP.rise m or its steps over HD_STEP.stoop m.
export const HD_STEP = { depth: 10, run: 6, gap: 3.4, set: 1.6, clear: 0.6, back: 1.2, rise: 4, stoop: 1.8, floors3: 0.4 };
export function hdStepRows(P: CityPlan, B: CBlock, avoid: readonly HdPt[][] = []): { rows: Recipe[]; quads: HdPt[][] } {
  const G = P.graph, gr = P.ground, walls = P.style.walls.residential, gables = P.style.gables, S = HD_STEP, W = ROW_HOUSE_W, rows: Recipe[] = [], quads: HdPt[][] = [];
  const taken = [...hdLotQuads(P, B), ...avoid], near = (p: HdPt[], q: HdPt[]) => p.some(([x, z]) => hdQuadDist(q, x, z) < S.clear) || q.some(([x, z]) => hdQuadDist(p, x, z) < S.clear);
  for (const f of B.faces) {
    const st = G.streets[f >> 1], own: HdPt[][] = [], A1 = G.faceA1(f) - 1;
    if (st.k !== 0 || st.tags.scenic || gr.levelFace(f)) continue;
    let wall = -1;
    for (let i = 0, a = G.faceA0(f) + 1; a + W <= A1; i++, a += W + (i % S.run === 0 ? S.gap : 0)) {
      const h = (k: number) => hash2(f, i, P.seed, 0x57e9 + k), p = G.facePt(f, a + W / 2, S.set + (i % 2) * 0.1), fr = { ox: hdCm(p.x), oz: hdCm(p.z), rot: Math.round(p.h * 1e6) / 1e6 }, rect = [-W / 2, 0, W / 2, S.depth];
      const q = hdRecipePts({ k: "hillHouse", at: [fr.ox, fr.oz, fr.rot] }, rect[0], rect[1], rect[2], rect[3]).slice(0, 4);
      wall = (wall + 1 + Math.floor(h(0) * (walls.length - 1))) % walls.length;   // (never its neighbour's colour)
      if (!q.every(([x, z]) => inPoly(B.poly, x, z) && B.faces.every((g) => g === f || hdBackDist(G, g, x, z) >= S.back)) || [...taken, ...quads].some((o) => near(q, o))) continue;
      const [lo, hi] = hillSpan(gr, fr, rect), stoop = hdStoop(gr, fr, rect, hi);
      if (hi - lo > S.rise || stoop > S.stoop) continue;
      own.push(q);
      rows.push({ k: "hillHouse", at: [fr.ox, fr.oz, fr.rot], rect, wall: walls[wall], floors: 2 + (h(1) < S.floors3 ? 1 : 0), plinth: hdCm(hi - lo + HILL_SINK + HILL_CLEAR), tile: FACADE.SIDING, gable: gables[Math.floor(h(2) * gables.length)], stoop });
    }
    quads.push(...own);
  }
  return { rows, quads };
}
// How far a stepped house's floor stands over the ground at the foot of its steps, when the ground
// under it reaches up to `hi`.
function hdStoop(gr: Ground, fr: { ox: number; oz: number; rot: number }, rect: readonly number[], hi: number): number {
  const [x, z] = frameApply(fr, paintedDoorX(rect[0], rect[2]), rect[1] - STOOP_RUN);
  return hdCm(Math.max(0, hi + HILL_CLEAR - gr.at(x, z)));
}
// The corners of each of block B's lots.
function hdLotQuads(P: CityPlan, B: CBlock): HdPt[][] {
  return (P.fileLots(B.id) ?? []).map((l) => ([[l.a0, 0], [l.a1, 0], [l.a1, l.depth], [l.a0, l.depth]] as HdPt[]).map(([a, m]) => { const p = P.graph.facePt(lotFace(l), a, m); return [p.x, p.z] as HdPt; }));
}
// Whether recipe r is a tree or conifer inside one of the bank houses' quads or within HD_HOUSE.tree
// of one.
export function hdTreeByHouse(r: Recipe, quads: HdPt[][], slack = 0): boolean {
  if (r.k !== "tree" && r.k !== "conifer") return false;
  const at = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0);
  return quads.some((q) => inPoly(q, x, z) || polyDist(q, x, z) < HD_HOUSE.tree - slack);
}

// 9. Each anchored site's square lies inside its block, but for its edges (test/sites.ts).
export function hdSites(P: CityPlan, problems: string[]) {
  const area = (p: [number, number][]) => { let A = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; A += a * d - c * b; } return Math.abs(A) / 2; };
  for (const B of P.graph.blocks) {
    if (!B.inCity || B.square || !B.anchor) continue;
    const { inside } = lotGround(B.poly as [number, number][], siteSquare(P.graph, B.anchor));
    if ((inside.length >= 3 ? area(inside) : 0) < 39.6 * 39.7) problems.push(`block ${B.kx},${B.kz}: its site's square is not inside it`);
  }
}

// 10. What the town draws stays HD_ROOM under the blimp's underside, which flies HD_BLIMP_UNDER over
//     the town's highest ground (ambient.ts lifts it by Ground.peak, the highest junction or field
//     sample). The cap is taken from Ground.peak itself, the higher of the junctions and the field.
// F8. So does the height field's highest sample (`field`), with its grass's top.
export const HD_BLIMP_UNDER = 57.4, HD_ROOM = 10;
export function hdRoofs(P: CityPlan, problems: string[], facts: string[], field: number) {
  const G = P.graph, peak = Math.max(0, field, ...G.nodes.map((n) => n.y)), cap = HD_BLIMP_UNDER + peak - HD_ROOM;
  P.climate = { season: "summer", weather: "clear", snowCover: false };
  let top = -Infinity, at = "";
  for (let cx = Math.floor(HD_RIM.x0 / TILE); cx <= Math.floor(HD_RIM.x1 / TILE); cx++) for (let cz = Math.floor(HD_RIM.z0 / TILE); cz <= Math.floor(HD_RIM.z1 / TILE); cz++) {
    const pos = cityBatches(P, cx, cz, null).solid.view().pos;
    for (let o = 1; o < pos.length; o += 3) if (pos[o] > top) { top = pos[o]; at = `${(pos[o - 1] + cx * TILE).toFixed(0)}, ${(pos[o + 1] + cz * TILE).toFixed(0)}`; }
  }
  facts.push(`The highest thing drawn stands at ${top.toFixed(1)} m (at ${at}), under ${cap.toFixed(1)} m.`);
  if (!(top <= cap)) problems.push(`something drawn reaches ${top.toFixed(1)} m at ${at}, over ${cap.toFixed(1)} m`);
  const grass = field + LOT_TOP - 0.01;
  facts.push(`F8. The height field's highest sample, with its grass, stands at ${grass.toFixed(2)} m, under ${cap.toFixed(1)} m.`);
  if (!(grass <= cap)) problems.push(`F8: the height field reaches ${grass.toFixed(2)} m, over ${cap.toFixed(1)} m`);
}

// 11. The plan writes back as the file and the contents it was read from (test/catalogue.ts), and
//     with `poles`, the file lists a pole at every signalled junction and a post at every stop. (A
//     Victorian town lists neither: a signalled junction without poles is a constable's, and an
//     all-way stop has nothing drawn, tools/vicjunctions.ts.)
export function hdReadBack(P: CityPlan, written: { F: CityFile; C: CityFileContents }, problems: string[], poles = true) {
  const bare = !poles ? [] : written.F.nodes.filter((n) => (n.control === undefined && P.graph.nodes[n.id].control === "signal" && !n.poles?.length) || (n.control === "stop" && !n.stops?.length));
  if (bare.length) problems.push(`${bare.length} signalled or stop junctions list no pole or post (node ${bare.slice(0, 5).map((n) => n.id).join(", ")})`);
  const strip = (f: CityFile) => { const { contents: _c, ...rest } = f; return JSON.stringify(Object.entries({ ...rest, blocks: f.blocks.map(({ at: _, ...b }) => b) }).sort(([p], [q]) => (p < q ? -1 : 1))); };
  if (strip(cityFileOfPlan(P, written.F.id, written.F.name)) !== strip(written.F)) problems.push("the file does not read back as written");
  if (JSON.stringify(contentsRowsOf(P)) !== JSON.stringify(written.C)) problems.push("the contents do not read back as written");
}

// F9. Every bank house (hdBankHouses) stands on its foundation: its foundation is the height
// hillSpan finds on the plan's ground within 1 cm, so the field never rises within HILL_CLEAR less
// 1 cm of its floor nor falls under its foundation's foot; it lies in its tier block, HD_HOUSE.back
// m or more from every pavement back, clear of every lot and of every other house by HD_HOUSE.gap
// less 5 cm, keeps every tree HD_HOUSE.tree less 5 cm off, and climbs at most HD_HOUSE.rise across
// its depth. Every house of a stepped row (hdStepRows) stands on its foundation likewise, with steps as
// high as its door, in its block, HD_STEP.back m from every pavement, off every lot, over no other
// house and as far from every tree.
const hdShrunk = (q: HdPt[]): HdPt[] => { const x = (q[0][0] + q[2][0]) / 2, z = (q[0][1] + q[2][1]) / 2; return q.map(([a, b]) => [a + (x - a) * 0.02, b + (z - b) * 0.02]); };
export function hdHouseChecks(P: CityPlan, problems: string[], facts: string[], open: (block: number) => boolean = () => false) {
  const G = P.graph, gr = P.ground, all: { b: number; q: HdPt[] }[] = [];
  let n = 0, steps = 0, walk = 0, lo = Infinity, hi = 0;
  const bad = (m: string) => { if (problems.filter((p) => p.startsWith("F9")).length < 10) problems.push(`F9: ${m}`); };
  for (const B of G.blocks) for (const r of P.contents?.blocks.get(B.id) ?? []) {
    if (r.k !== "hillHouse") continue;
    const at = r.at!, fr = { ox: at[0], oz: at[1], rot: at[2] }, rect = r.rect as number[], plinth = r.plinth as number, [y0, y1] = hillSpan(gr, fr, rect);
    const q = ([[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]] as HdPt[]).map(([x, z]) => frameApply(fr, x, z) as HdPt);
    const where = `block ${B.kx},${B.kz} at ${at[0]}, ${at[1]}`, stepped = typeof r.stoop === "number", overlaps = (o: HdPt[]) => hdShrunk(q).some(([x, z]) => inPoly(o, x, z)) || hdShrunk(o).some(([x, z]) => inPoly(q, x, z));
    if (stepped) {
      steps++;
      if (Math.abs(plinth - (y1 - y0 + HILL_SINK + HILL_CLEAR)) > 0.01) bad(`a stepped house's foundation is ${plinth} m, its ground needs ${(y1 - y0 + HILL_SINK + HILL_CLEAR).toFixed(2)} (${where})`);
      if (Math.abs((r.stoop as number) - hdStoop(gr, fr, rect, y1)) > 0.01) bad(`a stepped house's steps climb ${r.stoop} m, its door stands ${hdStoop(gr, fr, rect, y1)} over the pavement (${where})`);
      if (!q.every(([x, z]) => inPoly(B.poly, x, z) && B.faces.every((f) => hdBackDist(G, f, x, z) >= HD_STEP.back - 0.05))) bad(`a stepped house reaches out of its block or over a pavement (${where})`);
      if (hdLotQuads(P, B).some(overlaps)) bad(`a stepped house on a lot (${where})`);
      if (all.some((o) => o.b === B.id && overlaps(o.q))) bad(`a stepped house and another house overlap (${where})`);
      if ((P.contents?.blocks.get(B.id) ?? []).some((t) => hdTreeByHouse(t, [q], 0.05))) bad(`a tree within ${HD_HOUSE.tree} m of a stepped house (${where})`);
      all.push({ b: B.id, q });
      continue;
    }
    n++; lo = Math.min(lo, plinth); hi = Math.max(hi, plinth); if (plinth >= 2.7) walk++;
    if (!gr.sloped(B.id) || !((P.fileLots(B.id) ?? []).length || open(B.id))) bad(`a bank house off a tier block (${where})`);
    if (Math.abs(plinth - (y1 - y0 + HILL_SINK + HILL_CLEAR)) > 0.01) bad(`a bank house's foundation is ${plinth} m, its ground needs ${(y1 - y0 + HILL_SINK + HILL_CLEAR).toFixed(2)} (${where})`);
    if (y1 - y0 > HD_HOUSE.rise + 0.5) bad(`a bank house's ground climbs ${(y1 - y0).toFixed(2)} m (${where})`);
    for (const [x, z] of q) {
      if (!inPoly(B.poly, x, z)) { bad(`a bank house reaches out of its block (${where})`); break; }
      if (Math.min(...B.faces.map((f) => hdBackDist(G, f, x, z))) < HD_HOUSE.back - 0.05) { bad(`a bank house within ${HD_HOUSE.back} m of a pavement (${where})`); break; }
    }
    for (const l of P.fileLots(B.id) ?? []) {
      const f = lotFace(l), lq = ([[l.a0, 0], [l.a1, 0], [l.a1, l.depth], [l.a0, l.depth]] as HdPt[]).map(([a, m]) => { const p = G.facePt(f, a, m); return [p.x, p.z] as HdPt; });
      if (q.some(([x, z]) => inPoly(lq, x, z)) || lq.some(([x, z]) => inPoly(q, x, z))) { bad(`a bank house on a lot (${where})`); break; }
    }
    const tree = (P.contents?.blocks.get(B.id) ?? []).find((t) => hdTreeByHouse(t, [q], 0.05));
    if (tree) bad(`a tree within ${HD_HOUSE.tree} m of a bank house (${where})`);
    for (const o of all) if (o.b === B.id && (q.some(([x, z]) => inPoly(o.q, x, z) || polyDist(o.q, x, z) < HD_HOUSE.gap - 0.05) || o.q.some(([x, z]) => inPoly(q, x, z)))) { bad(`two bank houses closer than ${HD_HOUSE.gap} m (${where})`); break; }
    all.push({ b: B.id, q });
  }
  facts.push(`F9. ${n} bank houses on foundations ${lo.toFixed(2)} to ${hi.toFixed(2)} m high, ${walk} with a walk-out storey; each foundation fits its ground within 1 cm.${steps ? ` ${steps} houses in stepped rows, each on its own foundation.` : ""}`);
}
// F1 to F7 and the rest of check 11: the plan's height field (`stored`, decoded from its file) is
// the one its spec bakes, sample for sample, and holds what the spec asks of it. F8 is in hdRoofs.
// It returns the field's highest point, for hdRoofs.
export function hdFieldChecks(P: CityPlan, problems: string[], facts: string[], holds: readonly HdHold[] = [], cliff?: HdCliff, land?: HdLand, bluff?: HdBluff): number {
  const G = P.graph, gr = P.ground, stored = gr.grid;
  if (!stored) { problems.push("the file has no height field"); return -Infinity; }
  const S = hdFieldSpec(P, holds, cliff, land, bluff), K = hdField(S, P.seed), g = stored, W = S.W, N = W * W, n = FIELD_BOX.n, c = FIELD_CELL;
  const y = (k: number) => (g.h[k] - FIELD_ZERO) * 0.01, at = (k: number) => `${hdSampleX(k, W)}, ${hdSampleZ(k, W)}`;
  const where = (k: number) => { const b = S.block[k] >= 0 ? S.block[k] : -1; return b >= 0 ? ` in block ${G.blocks[b].kx},${G.blocks[b].kz}` : ""; };
  // 11 (the field). The stored field is the baked one.
  if (g.n !== n || g.x0 !== FIELD_BOX.x0 || g.z0 !== FIELD_BOX.z0 || g.cell !== c) problems.push(`the height field's grid is ${g.n} cells of ${g.cell} m from ${g.x0}, ${g.z0}`);
  else { let off = 0; for (let k = 0; k < N; k++) if (g.h[k] !== K.grid.h[k]) off++; if (off) problems.push(`the height field differs from its spec's at ${off} samples`); }
  if (g.n !== n) return -Infinity;
  // F1. No two holds or bounds closer than the slope allows, near a sloped block.
  const nearSloped = (k: number) => { const i = k % W, j = Math.floor(k / W); for (let b = Math.max(0, j - 1); b <= Math.min(n, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n, i + 1); a++) if (S.block[b * W + a] >= 0) return true; return false; };
  let tight = 0;
  const pairs: string[] = [];
  for (let k = 0; k < N; k++) if (K.L[k] > K.U[k] + 0.005 && nearSloped(k)) { tight++; if (pairs.length < 8) pairs.push(`${at(K.Ls[k])} at ${S.lo[K.Ls[k]].toFixed(2)} m and ${at(K.Us[k])} at ${S.hi[K.Us[k]].toFixed(2)} m, met at ${at(k)}${where(k)}`); }
  for (const s of S.clash) problems.push(`F1: two holds at one sample, ${s}`);
  if (tight) problems.push(`F1: ${tight} samples between holds or bounds closer than the slope limit allows, as ${pairs.join("; ")}`);
  facts.push(`F1. ${S.clash.length} samples held at two heights; ${tight} samples between holds or bounds the slope cannot join.`);
  // F2. Every triangle 1:1.5 or gentler in the cells with a corner in a sloped block, or in a rock
  //     face no steeper than its corners' least limit (HdFieldSpec lim), unless all four
  // lie in one building's footprint shrunk by FOOT_IN, as city.ts fieldGround leaves those out.
  // fieldGround also draws the cells that hold a block's corner, which hills check 12 covers.
  const inFoot = new Int32Array(N);
  for (const [q, foot] of hdFootprintsOf(P, FOOT_IN).entries()) {
    const xs = foot.map((p) => p[0]), zs = foot.map((p) => p[1]);
    for (let j = Math.max(0, Math.ceil((Math.min(...zs) - FIELD_BOX.z0) / c)); j <= Math.min(n, Math.floor((Math.max(...zs) - FIELD_BOX.z0) / c)); j++)
      for (let i = Math.max(0, Math.ceil((Math.min(...xs) - FIELD_BOX.x0) / c)); i <= Math.min(n, Math.floor((Math.max(...xs) - FIELD_BOX.x0) / c)); i++)
        if (inPoly(foot, FIELD_BOX.x0 + i * c, FIELD_BOX.z0 + j * c)) inFoot[j * W + i] = q + 1;
  }
  let cells = 0, steepest = 0, steepAt = "", top = -Infinity, past = 0, pastAt = "", rock = 0;
  for (let k = 0; k < N; k++) top = Math.max(top, y(k));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * W + i, ks = [k, k + 1, k + W + 1, k + W];
    if (!ks.some((m) => S.block[m] >= 0) || (inFoot[k] && ks.every((m) => inFoot[m] === inFoot[k]))) continue;
    cells++;
    const h00 = y(k), h10 = y(k + 1), h11 = y(k + W + 1), h01 = y(k + W), L = S.lim;
    for (const [s, l] of [[Math.hypot(h10 - h00, h11 - h10) / c, Math.min(L[k], L[k + 1], L[k + W + 1])], [Math.hypot(h11 - h01, h01 - h00) / c, Math.min(L[k], L[k + W + 1], L[k + W])]]) {
      if (s > steepest) { steepest = s; steepAt = at(k); }
      if (s - l > past) { past = s - l; pastAt = `${at(k)}, 1:${(1 / s).toFixed(2)}`; }
      if (s > FIELD_STEEP + 0.02) rock++;
    }
  }
  if (past > 0.01) problems.push(`F2: a drawn triangle of the field climbs past its slope limit at ${pastAt}`);
  facts.push(`F2. ${cells} cells drawn (${2 * cells} triangles), the steepest 1:${(1 / steepest).toFixed(2)} at ${steepAt}; ${rock} triangles of rock face.`);
  // F3. Every lot's open area and every kept garden, shed and planter on triangles level at the pad.
  let pts = 0, worst = 0, worstAt = "";
  const level = (x: number, z: number, pad: number) => {
    const i = Math.min(n - 1, Math.floor((x - FIELD_BOX.x0) / c)), j = Math.min(n - 1, Math.floor((z - FIELD_BOX.z0) / c)), k = j * W + i;
    pts++;
    for (const m of [k, k + 1, k + W + 1, k + W]) { const e = Number.isNaN(pad) ? Infinity : Math.abs(y(m) - pad); if (e > worst) { worst = e; worstAt = `${x.toFixed(1)}, ${z.toFixed(1)}`; } }
  };
  for (const p of S.pads) for (let i = 0; i < p.pts.length; i += 2) level(p.pts[i], p.pts[i + 1], p.y);
  for (const r of S.kept) for (const [x, z] of r.pts) level(x, z, r.y);
  if (worst > 0.001) problems.push(`F3: ground under a lot's open area or what stands on it lies ${(worst * 1000).toFixed(1)} mm off its pad at ${worstAt}`);
  facts.push(`F3. ${S.pads.length} lots' open areas and ${S.kept.length} gardens, sheds and planters, ${pts} points, on cells level at their pads within ${(worst * 1000).toFixed(1)} mm.`);
  // F4. Under every building's walls, at every stop of fieldStops, the field at most HD_WALL_GAP under
  // its base and at most BURY_MAX over it.
  let walls = 0, under = 0, over = 0;
  for (const q of S.feet) {
    for (let e = 0; e < 4; e++) {
      const [ax, az] = q.quad[e], [bx, bz] = q.quad[(e + 1) % 4];
      walls++;
      for (const t of fieldStops(g, ax, az, bx, bz)) { const v = hdFieldAt(g, ax + (bx - ax) * t, az + (bz - az) * t) - q.base; under = Math.min(under, v); over = Math.max(over, v); }
    }
  }
  // (1e-6 m of slack: hdFieldAt sums its samples in metres, so a field exactly HD_WALL_GAP under a
  // base can read a rounding error past it.)
  if (under < -HD_WALL_GAP - 1e-6 || over > BURY_MAX + 0.005) problems.push(`F4: the field under a building's walls runs from ${under.toFixed(3)} to ${over.toFixed(3)} m about its base`);
  facts.push(`F4. ${walls} walls of ${S.feet.length} buildings: the field under them from ${under.toFixed(2)} to +${over.toFixed(2)} m about their bases.`);
  // F5. In a town whose rim is all at 0, 0 within 30 m of the rim wherever the countryside ring is
  //     at 0 there (its gates' and river mouths' corridors, ground.ts Ground.ring). In every town,
  //     the ring met across the rim within 1 cm: the ring just outside the box round the town's
  //     outermost pavement backs (the ground's rim) against the town's ground just inside it, every
  //     2 m round it. Where the rim climbs, the ring's flat RING_CELL triangles meet a street's
  //     vertical curve within that curve's sag over a cell, RING_CELL² / (8 VERT_RADIUS), 7 cm, which
  //     the check allows besides the 1 cm. Out past a bluff's shore road there is no ground to check.
  const rim = (gr as unknown as { rim: Float64Array }).rim, edge: [number, number, number, number][] = [];
  for (let t = rim[0]; t <= rim[2]; t += 2) edge.push([t, rim[1] - 0.01, t, rim[1] + 0.01], [t, rim[3] + 0.01, t, rim[3] - 0.01]);
  for (let t = rim[1]; t <= rim[3]; t += 2) edge.push([rim[0] - 0.01, t, rim[0] + 0.01, t], [rim[2] + 0.01, t, rim[2] - 0.01, t]);
  const seaOff = bluff ? hdSeaOff(P) : null, offBluff = (x: number, z: number) => !!seaOff && bluff!(x, z) && P.outline.coastIn(x, z) < HD_SHORE && seaOff(x, z).off > -0.05;
  if (bluff) for (let i = edge.length - 1; i >= 0; i--) if (offBluff(edge[i][2], edge[i][3])) edge.splice(i, 1);
  const flatRim = edge.every(([, , x, z]) => Math.abs(gr.at(x, z)) < 0.005);
  let rimPts = 0, rimOff = 0, ringOff = 0, rimAt = "", ringAt = "";
  if (flatRim) for (let k = 0; k < N; k++) {
    const x = hdSampleX(k, W), z = hdSampleZ(k, W);
    // (The nearest point on the rim, to sample samples inside it as well as out.)
    const dW = x - HD_RIM.x0, dN = z - HD_RIM.z0, dE = HD_RIM.x1 - x, dS = HD_RIM.z1 - z, m = Math.min(dW, dN, dE, dS);
    const rx = m === dW ? HD_RIM.x0 : m === dE ? HD_RIM.x1 : Math.min(HD_RIM.x1, Math.max(HD_RIM.x0, x));
    const rz = m === dN ? HD_RIM.z0 : m === dS ? HD_RIM.z1 : Math.min(HD_RIM.z1, Math.max(HD_RIM.z0, z));
    if (m <= 30 && gr.ring(rx, rz) === 0 && !offBluff(x, z)) { rimPts++; if (Math.abs(y(k)) > rimOff) { rimOff = Math.abs(y(k)); rimAt = `${x}, ${z}`; } }
  }
  for (const [ox, oz, ix, iz] of edge) { const d = Math.abs(gr.ring(ox, oz) - gr.at(ix, iz)); if (d > ringOff) { ringOff = d; ringAt = `${ix.toFixed(1)}, ${iz.toFixed(1)}`; } }
  if (rimOff > 0) problems.push(`F5: the field is ${rimOff.toFixed(2)} m off 0 within 30 m of the rim, at ${rimAt}`);
  const ringTol = 0.01 + (flatRim ? 0 : RING_CELL ** 2 / (8 * VERT_RADIUS));
  if (ringOff > ringTol) problems.push(`F5: the countryside ring meets the town's edge ${(ringOff * 100).toFixed(1)} cm off, at ${ringAt}`);
  // F5 (the sea). In a town on the sea, its ground at 0 within HD_SHORE m of the shore line: every
  //     junction and every sample of the field, so its shore, quays and the land along the sea meet
  //     the water and the coast's countryside ring (ground.ts COAST_HOLD) at 0. A bluff is left out.
  const O = P.outline;
  if (O.sea !== null) {
    const nearSea = (x: number, z: number) => O.coastIn(x, z) + SEA_REACH < HD_SHORE && !bluff?.(x, z);
    let shoreOff = 0, shoreAt = "", pts = 0;
    for (const nd of G.nodes) if (nearSea(nd.x, nd.z)) { pts++; if (Math.abs(gr.node(nd.id)) > shoreOff) { shoreOff = Math.abs(gr.node(nd.id)); shoreAt = `junction ${nd.x}, ${nd.z}`; } }
    for (let k = 0; k < N; k++) if (nearSea(hdSampleX(k, W), hdSampleZ(k, W))) { pts++; if (Math.abs(y(k)) > shoreOff) { shoreOff = Math.abs(y(k)); shoreAt = at(k); } }
    if (shoreOff > 0.005) problems.push(`F5: the ground is ${shoreOff.toFixed(2)} m off 0 within ${HD_SHORE} m of the shore, at ${shoreAt}`);
    facts.push(`F5 (the sea). ${pts} junctions and field samples within ${HD_SHORE} m of the shore, at 0 (the worst ${shoreOff.toFixed(3)} m off).`);
  }
  facts.push(`F5. ${flatRim ? `The rim all at 0, and ${rimPts} samples within 30 m of it where the ring is at 0, at 0 (the worst ${rimOff.toFixed(2)} m off)` : "The rim not all at 0"}; the ring meets the town's edge at ${edge.length} points within ${(ringOff * 100).toFixed(1)} cm.`);
  // F6. Every block of the town inside the grid, and the grid's samples on every tile's edges, so
  // the field's chunks (city.ts fieldGround) share their edge samples: its corner and a tile's side
  // whole multiples of the cell.
  if (FIELD_BOX.x0 % c || FIELD_BOX.z0 % c || BLOCK % c) problems.push(`F6: the field's ${c} m cells from ${FIELD_BOX.x0}, ${FIELD_BOX.z0} do not line up with the ${BLOCK} m tiles`);
  const x1 = FIELD_BOX.x0 + n * c, z1 = FIELD_BOX.z0 + n * c;
  const out = G.blocks.filter((B) => B.inCity && B.poly.some(([x, z]) => x < FIELD_BOX.x0 || x > x1 || z < FIELD_BOX.z0 || z > z1));
  if (out.length) problems.push(`F6: ${out.length} blocks reach out of the field (${out.slice(0, 5).map((B) => `${B.kx},${B.kz}`).join(" ")})`);
  facts.push(`F6. ${G.blocks.filter((B) => B.inCity).length - out.length} of ${G.blocks.filter((B) => B.inCity).length} town blocks inside the grid.`);
  // F7. Its size.
  const text = fieldText(g).length;
  if (text > 400 * 1024) problems.push(`F7: the height field's text is ${text} letters, over 400 KB`);
  if (g.h.byteLength > 1.1 * 1048576) problems.push(`F7: the height field's grid is ${g.h.byteLength} bytes, over 1.1 MB`);
  facts.push(`F7. The field's text ${text} letters (${(text / 1024).toFixed(0)} KB), its grid ${g.h.byteLength} bytes; ${S.held.reduce((a, b) => a + b, 0)} samples held, ${K.bounded} bounded under buildings, ${K.free - K.bounded} free; the harmonic base settled in ${K.sweeps} sweeps, and the triangles' slope in ${K.fixRounds} rounds.`);
  return top;
}
// Every lot building's footprint in a plan's sloped blocks, shrunk by `inset` m.
export function hdFootprintsOf(P: CityPlan, inset: number): HdPt[][] {
  const G = P.graph;
  return G.blocks.filter((B) => hdSloped(G, P.ground, B)).flatMap((B) => hdFootprints(G, null, B, P.contents?.blocks.get(B.id) ?? [], inset).map((q) => q.quad));
}

// ---- Running a town's tool -------------------------------------------------------------------
// A hill town's tool: its catalogue id, style and file names, its town drawn flat (`draft`), its own
// refusal checks (`check`, given `written` once the file and contents are drafted) and the first line
// of its report.
export interface HillTown {
  id: string; style: CityStyle; tool: string; base: string; header: string[];
  draft(): { twin: CityFile; info: HdBlock[]; ys: number[]; plaza: number; key: number; F0: CityFile; notes: string[] };
  check(P: CityPlan, written?: { F: CityFile; C: CityFileContents }): { problems: string[]; facts: string[] };
  summary(P: CityPlan, check: boolean): string;
  // (Land the field holds level besides the lots and pavements, which the bank houses and the
  // field's trees keep clear of: Ravensgate's keep.)
  holds?: HdHold[];
  // (The tree pass of a block left as a crag, sparser trees among rocks: hdFieldTrees.)
  crag?: (B: CBlock) => number | null;
  // (Where the field may climb as a rock face, and how steeply: HdCliff.)
  cliff?: HdCliff;
  // (`land` gives what else it asks of the land, as a shaped rock face or a river's bed: HdLand.)
  land?: HdLand;
  // (Where the town's shore stands high over sea cliffs, and F5 does not hold it at 0: HdBluff.)
  bluff?: HdBluff;
  // (`tree` changes each broad tree set on the field's free land to the town's own look.)
  tree?: (r: Recipe) => Recipe;
  // (The houses of a block that is an open hillside with winding roads, with lots or without:
  // hdBankHouses.)
  houses?: (B: CBlock) => HdRoadHouses | null;
  // (Whether a tier block has stepped rows up its climbing streets: hdStepRows.)
  steps?: (B: CBlock) => boolean;
  // (`clear` is land that the houses off the lots and the field's trees keep off.)
  clear?: HdPt[][];
  // (What the town adds to its drafted contents, before its field is baked.)
  dress?: (P: CityPlan, C: CityContents) => void;
}
// Draft a town and write it (--write over its files in src_world/, else into build/<tool>/draft/),
// or with --check run its refusal checks on the catalogue's file as it stands. Without --write the
// town's report goes to build/<tool>/<tool>-<id>.txt and its plan to build/<tool>/draft/<id>.json.
export function runHillTool(town: HillTown) {
  const check = htProc.argv.includes("--check"), write = htProc.argv.includes("--write") && !check, t0 = Date.now(), T = town.draft(), ID = town.id;
  const out = `build/${town.tool}/draft`, tag = check ? "-check" : "";
  cityDress(ID);   // (which puts its own drawers in place: its plan here has the plain style)
  const lift = (F: CityFile): CityFile => ({ ...F, format: 2, nodes: F.nodes.map((n) => { const { id, x, z, ...rest } = n, y = T.ys[id]; return { id, x, z, ...(y ? { y } : {}), ...rest }; }) });
  const readBack = (F: CityFile, C: CityFileContents | null) => { const P = new CityPlan(T.key, town.style, T.key, { ...F, contents: () => C }); if (!C) P.listedPlaza = T.plaza; return P; };
  let F2: CityFile, P: CityPlan, problems: string[], facts: string[], C = null as CityFileContents | null;
  if (check) {
    // (The catalogue's file and contents as they stand.)
    const head = cityById(ID)!;
    F2 = fileOf(head); C = JSON.parse(unpackWorld("contents", ID)!) as CityFileContents;
    P = new CityPlan(head.key, town.style);
    ({ problems, facts } = town.check(P, { F: F2, C }));
  } else {
    // (The plan checked first as the twin has it, then as written with its signals, stops,
    // furniture, doors and contents, which take a draft of every chunk.)
    F2 = lift(T.twin); P = readBack(F2, null);
    ({ problems, facts } = town.check(P));
    if (!problems.length) {
      const twin = new CityPlan(T.key, town.style, T.key, T.twin);
      twin.listedPlaza = T.plaza;
      stopSigns(twin, twin.graph);
      // The twin is read from a file that lists no signal poles or stop-sign posts, and a file's
      // lists stand in for the rules' (signals.ts presetJunctionPosts): unset, the rules place them.
      presetJunctionPosts(twin.graph, new Map(), new Map());
      F2 = lift(cityFileOfPlan(twin, ID, T.F0.name));
      // The contents cleared off the tier blocks' land outside their lots, the height field baked
      // from the plan that holds them, and trees set on the field's free land.
      const drafted = cityContentsOf(twin), cleared = hdClearStrips(twin, drafted, T.info);
      town.dress?.(twin, drafted);
      const P0 = readBack(F2, contentsRowsOf(twin, drafted)), S = hdFieldSpec(P0, town.holds, town.cliff, town.land, town.bluff), K = hdField(S, T.key), avoid = [...(town.holds ?? []).map((H) => H.poly), ...town.clear ?? []];
      // (The bank houses read the baked field, on a plan that has it; the trees keep clear of them.)
      const PF = readBack({ ...F2, field: fieldOf(K.grid) }, contentsRowsOf(twin, drafted));
      let trees = 0, rocks = 0, houses = 0, stepped = 0, felled = 0;
      for (const B of twin.graph.blocks) {
        const rows = drafted.blocks.get(B.id);
        if (T.info[B.id].kind !== "tier" || !rows) continue;
        // (The trees the rules drafted on the bank are kept only HD_HOUSE.tree m or more from every
        // house and every hold, as the field's own trees are.)
        // (On a crag, the field's own trees alone stand on the land it does not hold, the slopes
        // round a hold included.)
        const crag = town.crag?.(B) ?? null, onCrag = (r: Recipe) => {
          if (crag === null || (r.k !== "tree" && r.k !== "conifer")) return false;
          const at = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, (r.x as number | undefined) ?? 0, (r.z as number | undefined) ?? 0);
          return hdFree(S, B, x, z, true);
        };
        // (A tier block with no lots, a rock face, has no bank houses.)
        const row = town.steps?.(B) ? hdStepRows(PF, PF.graph.blocks[B.id], avoid) : { rows: [], quads: [] };
        const road = town.houses?.(B) ?? null, H = road || (PF.fileLots(B.id) ?? []).length ? hdBankHouses(PF, PF.graph.blocks[B.id], avoid, road, row.quads) : { rows: [], quads: row.quads }, kept = rows.filter((r) => !hdTreeByHouse(r, [...H.quads, ...avoid]) && !onCrag(r));
        const add = hdFieldTrees(P0, P0.graph.blocks[B.id], kept, S, K.grid, [...H.quads, ...avoid], crag).map((r) => (r.k === "tree" && town.tree ? town.tree(r) : r));
        rocks += add.filter((r) => r.k === "rock").length; trees += add.length - add.filter((r) => r.k === "rock").length; houses += H.rows.length; stepped += row.rows.length; felled += rows.length - kept.length;
        drafted.blocks.set(B.id, [...kept, ...row.rows, ...H.rows, ...add]);
      }
      for (const H of town.holds ?? []) {
        const B = H.recipe && twin.graph.blocks.find((C) => inPoly(C.poly, H.poly[0][0], H.poly[0][1]));
        if (B) drafted.blocks.set(B.id, [...drafted.blocks.get(B.id) ?? [], H.recipe!]);
      }
      T.notes.push(`${cleared} gardens, sheds and planters cleared off tier land outside the lots' open areas; ${houses} bank houses${stepped ? `, ${stepped} houses in stepped rows` : ""} and ${trees} trees set on the field's free land${rocks ? ` and ${rocks} rocks on its crags` : ""}, and ${felled} drafted trees cleared from round the houses`);
      C = contentsRowsOf(twin, drafted);
      F2 = { ...F2, field: fieldOf(K.grid) };
      P = readBack(F2, C);
      ({ problems, facts } = town.check(P, { F: F2, C: C! }));
    }
  }
  const report = [
    town.summary(P, check), ...facts,
    ...T.notes.map((n) => `Note: ${n}.`),
    problems.length ? `PROBLEMS (${problems.length}):\n${problems.slice(0, 60).join("\n")}` : `Checks: cityProblems, the gates, refusal checks 1 to 11 and F1 to F9: nothing wrong.`,
    `(${((Date.now() - t0) / 1000).toFixed(0)} s)`,
  ].join("\n");
  htFs.mkdirSync(out, { recursive: true });
  htFs.writeFileSync(`build/${town.tool}/${town.tool}-${ID}${tag}.txt`, report + "\n");
  console.log(report);
  if (check) htProc.exit(problems.length ? 1 : 0);
  const { contents: _c, ...json } = F2;
  htFs.writeFileSync(`${out}/${ID}.json`, JSON.stringify(json));
  if (problems.length || !C) { console.error(`${ID}: not written (its plan is in ${out}/${ID}.json)`); htProc.exit(1); }
  const header = town.header;
  const dir = write ? null : out, city = dir ? `${dir}/${town.base}.ts` : cityPath(F2), cont = dir ? `${dir}/${town.base}-contents.ts` : contentsPath(F2);
  htFs.writeFileSync(city, cityFileText(F2, header));
  htFs.writeFileSync(cont, contentsFileText(F2, C!));
  console.log(`wrote ${city} and ${cont}`);
}
