// The sea cliffs of a hill town whose shore road climbs (Seacliff: tools/cliffdraft.ts). Where the road
// along the shore (CityPlan.shore) stands CLIFF_LOW m or more over the sea's datum, the land ends at the
// pavement's back in a rock face down to the water, with rocks at its foot and a white wall along its top.
// A beach that runs up to a cliff narrows to the cliff's foot over CLIFF_TAPER m.
//
// The shore is cut into columns about CLIFF_STEP m apart (seaCliff). Each column holds the road's height
// there, the way out to sea and the cliff's profile from the pavement down to its foot under the water.
// Neighbouring panels share a column, so no gap opens between them, whichever tile draws each. The surf
// (sealife.ts) follows the same columns.
import { Batch } from "./geom.ts";
import { hash2 } from "./rng.ts";
import { shade } from "./colour.ts";
import { pavementObstacle } from "./decor.ts";
import { BEACH_W, inTile, SAND, SAND_WET, SEA_Y } from "./citykit.ts";
import { CURB_H } from "./grid.ts";
import { SEA_REACH } from "./outline.ts";
import type { CityPlan } from "./cityplan.ts";

const CLIFF_LOW = 1, CLIFF_STEP = 6, CLIFF_TAPER = 45;
// The cliff starts CLIFF_LIP m inside the pavement's back and CLIFF_TUCK m under its top, so the pavement
// covers its edge where the road bends or the grade changes between two columns.
const CLIFF_LIP = 0.3, CLIFF_TUCK = 0.12;
// The rock's beds, whatever the road over them does: each bed's mean top (m), and its colour. A bed rises and
// falls along the shore (BED_WAVE m over BED_RUN m), and the face swings in and out in buttresses and gullies.
const BED_TOPS = [4.5, 11, 18.5, 25, 33.5, 41, 48.5, 55.5, 70];
const BEDS = [0x8d7b60, 0xb89a72, 0xc4ad84, 0xb4946a, 0xd0bb92, 0xbfa67c, 0xd9c7a2, 0xc9b48a, 0xdccba8];
const BED_WAVE = 5, BED_RUN = 75, SCRUB = [0x7f8a4e, 0x93965a];
const FOOT_Y = SEA_Y - 0.25;
const WALL = 0xf6f3ea, WALL_H = 0.9, WALL_W = 0.35;
const ROCK_STEP = 25, ROCK = 0x8a7a62;

export interface CliffColumn {
  x: number; z: number; nx: number; nz: number;   // the pavement's back, and the way out to sea
  y: number;                                      // the road's height beside it
  foot: number;                                   // how far out the land's foot lies (m)
  prof: [number, number][];                       // the face, from its top down: [metres out, height]
}
// A panel of the shore between columns a and b: rock, or a beach that narrows to it, with a wall along its
// top where its road climbs or stands high.
// (`ends`: whether the wall starts at a, and whether it stops at b.)
export interface CliffPanel { a: CliffColumn; b: CliffColumn; rock: boolean; wall: boolean; ends: [boolean, boolean] }
// A town's sea cliffs: its panels along the shore, and the stretches of CityPlan.shore (by their index) they
// stand in for, the beaches next to the cliffs included.
export interface SeaCliff { panels: CliffPanel[]; edges: Set<number> }

const cliffs = new WeakMap<CityPlan, { of: SeaCliff | null }>();
// The town's sea cliffs, or null where its shore lies low all along, as every other town's does.
export function seaCliff(plan: CityPlan): SeaCliff | null {
  let hit = cliffs.get(plan);
  if (!hit) cliffs.set(plan, hit = { of: plan.ground.flat ? null : findCliff(plan) });
  return hit.of;
}
// Whether face f of the plan's streets looks out over a sea cliff.
export function cliffFace(plan: CityPlan, f: number): boolean {
  const G = plan.graph, gr = plan.ground, L = G.faceLen(f);
  if (gr.flat || plan.outline.sea === null || G.faceBlock[f] >= 0 || Math.max(gr.face(f, 0), gr.face(f, L)) < CLIFF_LOW) return false;
  const p = G.facePt(f, L / 2, 8);
  return plan.outline.inSea(p.x, p.z);
}
// The road's height beside the point (x, z) of shore stretch e.
export function shoreHeight(plan: CityPlan, e: { nx: number; nz: number }, x: number, z: number): number {
  return plan.ground.flat ? 0 : plan.ground.at(x - e.nx, z - e.nz);
}

// The camera's floor at (x, z), given the ground's answer y there: over the sea below a cliff, the height of the road
// beside it, falling to the sea's between FLOOR_NEAR and FLOOR_FAR m out. (Ground.at answers with a junction's
// height there, as much as 10 m over the road.)
const FLOOR_NEAR = 14, FLOOR_FAR = 50;
export function cliffFloor(plan: CityPlan, x: number, z: number, y: number): number {
  const K = seaCliff(plan);
  if (!K || plan.outline.coastIn(x, z) + SEA_REACH > 12) return y;
  let best = Infinity, at: CliffColumn | null = null;
  for (const { a } of K.panels) { const d = (x - a.x) ** 2 + (z - a.z) ** 2; if (d < best) { best = d; at = a; } }
  if (!at) return y;
  // (The road's height between the nearest column and its neighbours, by the grade along the shore there.)
  const i = K.panels.findIndex((p) => p.a === at), p = K.panels[i], q = K.panels[i - 1] ?? p, dx = p.b.x - q.a.x, dz = p.b.z - q.a.z, l2 = dx * dx + dz * dz;
  const out = (x - at.x) * at.nx + (z - at.z) * at.nz, road = at.y + ((x - at.x) * dx + (z - at.z) * dz) / l2 * (p.b.y - q.a.y);
  return out <= 0 ? y : road * (1 - Math.min(1, Math.max(0, (out - FLOOR_NEAR) / (FLOOR_FAR - FLOOR_NEAR))));
}

function findCliff(plan: CityPlan): SeaCliff | null {
  const E = plan.shore, N = E.length, h = (i: number, t: number) => { const e = E[i]; return shoreHeight(plan, e, e.ax + (e.bx - e.ax) * t, e.az + (e.bz - e.az) * t); };
  const high = E.map((_, i) => Math.max(h(i, 0.02), h(i, 0.98)) >= CLIFF_LOW);
  if (!high.includes(true)) return null;
  const next = (i: number) => { const j = (i + 1) % N; return Math.hypot(E[j].ax - E[i].bx, E[j].az - E[i].bz) < 0.5 ? j : -1; };
  const prev = (i: number) => { const j = (i + N - 1) % N; return next(j) === i ? j : -1; };
  const edges = new Set<number>();
  for (let i = 0; i < N; i++) if (high[i]) { edges.add(i); for (const j of [prev(i), next(i)]) if (j >= 0) edges.add(j); }
  const panels: CliffPanel[] = [];
  for (let i = 0; i < N; i++) {
    if (!edges.has(i) || (prev(i) >= 0 && edges.has(prev(i)))) continue;
    // One run of stretches, end to end. (A column at a corner looks out between its two stretches' ways;
    // the run's ends look out as the beach beside them does, so the two meet.)
    const run: number[] = [];
    for (let j = i; j >= 0 && edges.has(j); j = next(j)) run.push(j);
    const cols: { x: number; z: number; nx: number; nz: number; y: number; at: number; wall: boolean }[] = [];
    let at = 0;
    run.forEach((k, r) => {
      const e = E[k], L = Math.hypot(e.bx - e.ax, e.bz - e.az), n = Math.max(1, Math.round(L / CLIFF_STEP));
      for (let q = 0; q < n; q++) {
        const t = q / n, x = e.ax + (e.bx - e.ax) * t, z = e.az + (e.bz - e.az) * t, p = q > 0 ? -1 : prev(k), own = p >= 0 && r === 0 ? 0 : 1;
        const nx = own * e.nx + (p >= 0 ? E[p].nx : 0), nz = own * e.nz + (p >= 0 ? E[p].nz : 0), l = Math.hypot(nx, nz);
        cols.push({ x, z, nx: nx / l, nz: nz / l, y: shoreHeight(plan, e, x, z), at: at + L * t, wall: high[k] });
      }
      at += L;
      if (r === run.length - 1) { const j = next(k), o = j >= 0 ? E[j] : e; cols.push({ x: e.bx, z: e.bz, nx: o.nx, nz: o.nz, y: shoreHeight(plan, e, e.bx, e.bz), at, wall: false }); }
    });
    const rocky = cols.filter((c) => c.y >= CLIFF_LOW).map((c) => c.at);
    const done = cols.map((c): CliffColumn => {
      const off = Math.min(...rocky.map((a) => Math.abs(a - c.at)));
      return column(plan.seed, c.x, c.z, c.nx, c.nz, c.y, off);
    });
    for (let q = 0; q + 1 < done.length; q++) panels.push({ a: done[q], b: done[q + 1], rock: Math.max(done[q].y, done[q + 1].y) >= CLIFF_LOW, wall: cols[q].wall, ends: [!cols[q - 1]?.wall, !cols[q + 1].wall] });
  }
  return { panels, edges };
}
// swell runs smoothly from 0 to 1 and back along the coordinate t, by a hash at every `run` m of it.
function swell(seed: number, t: number, run: number, salt: number) {
  const i = Math.floor(t / run), f = t / run - i, u = f * f * (3 - 2 * f);
  return hash2(i, salt, seed, 0xc12f) * (1 - u) + hash2(i + 1, salt, seed, 0xc12f) * u;
}
// A column's profile. A high one steps down bed by bed, each bed's face leaning out from the ledge over it; the
// swells along the shore shape it, so neighbouring columns run together, and a hash of its place roughens it. A
// low one is the beach's straight slope, `off` m along from the cliff.
function column(seed: number, x: number, z: number, nx: number, nz: number, y: number, off: number): CliffColumn {
  const top = y + CURB_H - CLIFF_TUCK, r = (k: number) => hash2(Math.round(x * 4), Math.round(z * 4), seed, 0xc11f + k), tall = Math.min(1, y / 14);
  const butt = 0.65 * swell(seed, z, 46, 1) + 0.35 * swell(seed, z, 17, 2);
  const t = Math.min(1, off / CLIFF_TAPER), foot = y < CLIFF_LOW ? 4 + (BEACH_W - 4) * t * t * (3 - 2 * t) : 3.2 + 0.1 * y + 7 * butt * tall;
  const prof: [number, number][] = [[-CLIFF_LIP, top]];
  let out = -CLIFF_LIP;
  for (let k = BED_TOPS.length - 2; k >= 0; k--) {
    const by = BED_TOPS[k] + tall * (BED_WAVE * (swell(seed, z, BED_RUN, 3) - 0.5) + 3 * (swell(seed, z, 31, 10 + k) - 0.5) + 1.6 * (r(k * 3 + 1) - 0.5));
    if (y < CLIFF_LOW) { const u = (k + 1) / (BED_TOPS.length), o = foot - (foot + CLIFF_LIP) * u, yy = FOOT_Y + (top - FOOT_Y) * u; prof.push([o, yy], [o, yy]); continue; }
    if (by > top - 1) { prof.push([-CLIFF_LIP, top], [-CLIFF_LIP, top]); continue; }
    // (The face's mean line leans back in a gully and stands out early on a buttress. A ledge runs along the shore and dies out again.)
    const u = (top - by) / (top - FOOT_Y), mean = foot * Math.pow(u, 1.45 - 0.75 * butt), ledge = 2.6 * Math.max(0, swell(seed, z, 24, 30 + k) - 0.45) * (0.6 + 0.8 * r(k * 3 + 2)) * tall;
    out = Math.min(foot - 0.5, Math.max(out + 0.1, mean + 2.2 * (r(k * 3 + 3) - 0.5) * tall - ledge / 2));
    prof.push([out, by]);
    out = Math.min(foot - 0.4, out + ledge);
    prof.push([out, by - 0.35 * ledge]);
  }
  prof.push([foot, FOOT_Y]);
  return { x, z, nx, nz, y, foot, prof };
}

// The cliffs' panels whose middle lies in the tile at (ox, oz): the rock and the narrowing beach in the
// ground batch g, the wall and the rocks at the foot in s.
export function buildSeaCliff(g: Batch, s: Batch, plan: CityPlan, K: SeaCliff, ox: number, oz: number) {
  for (const p of K.panels) {
    const { a, b } = p, mx = (a.x + b.x) / 2 - ox, mz = (a.z + b.z) / 2 - oz;
    if (!inTile(mx, mz)) continue;
    const nx = (a.nx + b.nx) / 2, nz = (a.nz + b.nz) / 2, out: [number, number, number] = [nx, 0.35, nz];
    const pt = (c: CliffColumn, o: number, y: number): [number, number, number] => [c.x - ox + c.nx * o, y, c.z - oz + c.nz * o];
    const quad = (B: Batch, q: [number, number, number][], col: number, col2: number, face: [number, number, number]) => {
      const tri = (i: number, j: number, k: number, c: number) => { if (area2(q[i], q[j], q[k]) > 1e-4) B.tri(...q[i], ...q[j], ...q[k], c, face); };
      tri(0, 1, 2, col); tri(0, 2, 3, col2);
    };
    if (p.rock) {
      const stain = 0.24 * swell(plan.seed, a.z, 14, 4);   // (the rock's lighter and darker streaks down the face)
      for (let k = 0; k + 1 < a.prof.length; k++) {
        const A0 = a.prof[k], A1 = a.prof[k + 1], B0 = b.prof[k], B1 = b.prof[k + 1], bed = BED_TOPS.length - 1 - (k >> 1), ledge = k % 2 === 1;
        // (Scrub grows on the wider ledges and here and there under the lip.)
        const h = (n: number) => hash2(Math.round(a.x * 4), Math.round(a.z * 4), k * 2 + n, 0xc0f), wide = ledge && A1[0] - A0[0] + B1[0] - B0[0] > 1.2, lip = !ledge && A0[1] === a.prof[0][1] && A1[1] < A0[1] - 0.5;
        const tone = (n: number) => (wide || (lip && h(n + 2) < 0.3) ? shade(SCRUB[h(n) < 0.5 ? 0 : 1], 0.85 + 0.25 * h(n + 4)) : shade(BEDS[bed], (ledge ? 0.96 : 0.8) + stain + 0.12 * h(n)));
        quad(g, [pt(a, ...A0), pt(b, ...B0), pt(b, ...B1), pt(a, ...A1)], tone(0), tone(1), out);
      }
    } else {
      const lip = (c: CliffColumn) => pt(c, ...c.prof[0]), toe = (c: CliffColumn) => pt(c, c.foot, FOOT_Y), UP: [number, number, number] = [0, 1, 0];
      // (The wet sand lies a little over the dry, over the beach's last quarter.)
      const wet = (c: CliffColumn) => { const P = c.prof[0], o = P[0] + (c.foot - P[0]) * 0.75; return pt(c, o, P[1] + (FOOT_Y - P[1]) * 0.75 + 0.03); };
      const over = (q: [number, number, number]): [number, number, number] => [q[0], q[1] + 0.03, q[2]];
      quad(g, [lip(a), lip(b), toe(b), toe(a)], SAND, SAND, UP);
      quad(g, [wet(a), wet(b), over(toe(b)), over(toe(a))], SAND_WET, SAND_WET, UP);
    }
    if (p.wall) buildWall(s, p, pt, quad, out);
  }
  // The rocks at the foot, each in the tile it stands in.
  for (let i = 0; i < K.panels.length; i++) {
    const { a, rock } = K.panels[i];
    if (!rock || a.y < 4 || i % Math.round(ROCK_STEP / CLIFF_STEP) !== 0) continue;
    const r = (k: number) => hash2(Math.round(a.x * 4), Math.round(a.z * 4), k, 0x50c), o = a.foot + 0.5 + 3 * r(0), x = a.x + a.nx * o - ox, z = a.z + a.nz * o - oz, R = 1.6 + 1.6 * r(1);
    if (!inTile(x, z)) continue;
    g.ico(x, SEA_Y + 0.1, z, R, shade(ROCK, 0.9 + 0.25 * r(2)), 0.7 + 0.5 * r(3), r(4) * 6);
    g.ico(x + a.nz * R * 1.2, SEA_Y - 0.1, z - a.nx * R * 1.2, R * 0.6, shade(ROCK, 0.85 + 0.25 * r(5)), 0.8, r(6) * 6);
  }
}
function area2(p: number[], q: number[], r: number[]) {
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}
// The white wall along the top between columns a and b: its two faces, its top and, for people to keep off, its
// obstacles on the pavement.
type CliffPt = (c: CliffColumn, o: number, y: number) => [number, number, number];
type CliffQuad = (B: Batch, q: [number, number, number][], col: number, col2: number, face: [number, number, number]) => void;
function buildWall(s: Batch, { a, b, ends }: CliffPanel, pt: CliffPt, quad: CliffQuad, out: [number, number, number]) {
  const base = (c: CliffColumn) => c.y + CURB_H - 0.2, top = (c: CliffColumn) => c.y + CURB_H + WALL_H;
  const strip = (o0: number, y0: (c: CliffColumn) => number, o1: number, y1: (c: CliffColumn) => number, face: [number, number, number]) =>
    quad(s, [pt(a, o0, y0(a)), pt(b, o0, y0(b)), pt(b, o1, y1(b)), pt(a, o1, y1(a))], WALL, WALL, face);
  strip(0.02, base, 0.02, top, [out[0], 0, out[2]]);
  strip(0.02 - WALL_W, base, 0.02 - WALL_W, top, [-out[0], 0, -out[2]]);
  strip(0.02 - WALL_W, top, 0.02, top, [0, 1, 0]);
  for (const [c, o, end] of [[a, b, ends[0]], [b, a, ends[1]]] as const) if (end) quad(s, [pt(c, 0.02, base(c)), pt(c, 0.02 - WALL_W, base(c)), pt(c, 0.02 - WALL_W, top(c)), pt(c, 0.02, top(c))], WALL, WALL, [c.x - o.x, 0, c.z - o.z]);
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, A = pt(a, -WALL_W / 2, 0), B = pt(b, -WALL_W / 2, 0);
    pavementObstacle(A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t, 0.5);
  }
}
