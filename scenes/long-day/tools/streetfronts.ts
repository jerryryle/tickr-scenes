// The buildings on a city's rebuilt streets as they stand, for the tools that hang signs on them (tools/streetshows.ts, tools/streetsigns.ts, tools/streetclocks.ts, tools/streetrays.ts).
import { CityPlan } from "../src/cityplan.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { bladeAlong, frontRect } from "../src/citykit.ts";
import { recipeOf, rowOf, seedOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { Batch } from "../src/geom.ts";
import { CURB_H } from "../src/grid.ts";
import { hash2, mulberry32 } from "../src/rng.ts";
import { frameApply } from "../src/placed.ts";
import { frontPt } from "../src/shapes.ts";
import { BUILDING_TYPES } from "../src/streetbuild.ts";
import type { Building } from "../src/streetbuild.ts";
import { entryFits, entryOf } from "../src/streetdoors.ts";
import { pavementOf, workAreasOf } from "./stopareas.ts";

export const sfCm = (v: number) => Math.round(v * 100) / 100;
export const SF_ROT = [0, Math.PI, Math.PI / 2, -Math.PI / 2];   // a front's turn, its street at -z
// A building, the frame its block side stands in (`ox`, `oz`, turned by `turn`: not 0 on a block that is not square), and which of its block's sides it is on (`face`).
export interface SfHouse { b: Building; block: number; ox: number; oz: number; turn: number; face: number; r: { x0: number; z0: number; x1: number; z1: number }; pos: Float32Array | null; aux: Float32Array | null; row: CityFileContents["outskirts"][number] }

// A point of a building's frame in the world, and back.
export const sfOut = (h: SfHouse, x: number, z: number) => frameApply({ ox: h.ox, oz: h.oz, rot: h.turn }, x, z);
export const sfIn = (h: SfHouse, x: number, z: number): [number, number] => { const c = Math.cos(h.turn), s = Math.sin(h.turn), dx = x - h.ox, dz = z - h.oz; return [dx * c - dz * s, dx * s + dz * c]; };

// Every building, what stands on the pavements, and how many delivery doors it moved (which it writes into `C`).
export function streetFronts(F: CityFile, C: CityFileContents) {
  const style = cityStyleOf(F), plan = new CityPlan(F.key, style, F.key, { ...F, contents: () => C }), houses: SfHouse[] = [];
  F.blocks.forEach((_, block) => { for (const row of C.blocks[block] ?? []) if (row[0] === "bldg") {
    const q = recipeOf(row), b = q as unknown as Building, [ox, oz, turn] = q.at!, r = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d), B = plan.graph.blocks[block];
    const face = B.square ? b.side : B.sides.findIndex((f) => { const p = plan.graph.facePt(f, -9, -18); return Math.hypot(p.x - ox, p.z - oz) < 0.02; });
    houses.push({ b, block, ox, oz, turn, face, r: { x0: ox + r.x0, z0: oz + r.z0, x1: ox + r.x1, z1: oz + r.z1 }, pos: null, aux: null, row });
  } });
  // A building's triangles in its block's frame, as the scene draws them.
  const meshOf = (h: SfHouse) => { if (!h.pos) { const s = new Batch(); BUILDING_TYPES[h.b.type].draw(h.b, new Batch(), s, mulberry32(seedOf(h.b as unknown as Recipe))); h.pos = s.view().pos.slice(0, s.mark() * 3) as Float32Array; h.aux = s.view().aux?.slice(0, s.mark() * 3) as Float32Array ?? null; } return h.pos; };
  const { groups, fixed } = pavementOf(plan), things = [...fixed, ...[...groups].flatMap(([by, l]) => l.map((q) => ({ ...q, by })))];
  // A delivery door moves along its front from what cannot be moved off the pavement before it: a gate's foot or a signal's pole.
  // Where no truck ever stops, tools/clearstops.ts leaves the trees and lamps as they are, so a door keeps clear of those too.
  const stops = new Set(workAreasOf(plan).zones.map((z) => z.face));
  let shifted = 0;
  for (const h of houses) {
    const { b } = h, rows = C.blocks[h.block], at = rows.findIndex((row) => { const q = row[0] === "doorSpot" ? recipeOf(row) : null; return q?.side === h.face && q.a === b.door; });
    if (at < 0) continue;
    const E0 = entryOf(b), lane = E0 ? E0.way?.half ?? E0.half : 0.9, was = b.door, stay = stops.has(plan.graph.blocks[h.block].sides[h.face]) ? fixed : things, open = (a: number) => stay.every((q) => {
      const [x, z] = sfOut(h, ...frontPt(b.side, a, 0)), c = Math.cos(h.turn), s = Math.sin(h.turn), dx = Math.abs((x - q.x) * c - (z - q.z) * s), dz = Math.abs((x - q.x) * s + (z - q.z) * c), n = b.side < 2 ? dz : dx, u = b.side < 2 ? dx : dz;
      return n > 4.5 || u > lane + q.r + 0.25;
    });
    if (open(was)) continue;
    const to = Array.from({ length: 60 }, (_, k) => was + (k % 2 ? 1 : -1) * 0.1 * (1 + (k >> 1))).find((a) => { b.door = sfCm(a); return a > b.a0 + 1.2 && a < b.a1 - 1.2 && open(a) && (!E0 || entryFits(b)); });
    if (to === undefined) { b.door = was; console.log(`no clear place for the door at ${h.ox}, ${h.oz} side ${b.side}`); continue; }
    b.door = sfCm(to); shifted++;
    rows[at] = rowOf({ ...recipeOf(rows[at]), a: b.door } as Recipe); rows[rows.indexOf(h.row)] = h.row = rowOf(b as unknown as Recipe);
  }
  return { plan, houses, things, shifted, meshOf };
}

export type SfVec = [number, number, number];
// How far along a ray the first triangle of `p` is.
export function sfHit(p: Float32Array, o: SfVec, d: SfVec): number {
  let best = Infinity;
  for (let k = 0; k < p.length; k += 9) {
    const e = [p[k + 3] - p[k], p[k + 4] - p[k + 1], p[k + 5] - p[k + 2]], f = [p[k + 6] - p[k], p[k + 7] - p[k + 1], p[k + 8] - p[k + 2]];
    const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], a = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(a) < 1e-9) continue;
    const s = [o[0] - p[k], o[1] - p[k + 1], o[2] - p[k + 2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / a; if (u < 0 || u > 1) continue;
    const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / a; if (v < 0 || u + v > 1) continue;
    const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / a; if (t > 0 && t < best) best = t;
  }
  return best;
}
// One building's front as the street sees it: where its middle is, its triangles as spans along it (u from its left, y over the
// pavement, o out from its line), its door and what stands before it. `salt` is the asking tool's own, for `at`, the front's random numbers.
export function sfFront(h: SfHouse, meshOf: (h: SfHouse) => Float32Array, C: CityFileContents, salt: number) {
  const { b } = h, w = b.a1 - b.a0, rot = SF_ROT[b.side] + h.turn, c = Math.cos(rot), q = Math.sin(rot), [mx, mz] = frontPt(b.side, (b.a0 + b.a1) / 2, b.n0), [x, z] = sfOut(h, mx, mz);
  const at = (k: number) => hash2(Math.round(x * 10), Math.round(z * 10), k, salt), uOf = (px: number, pz: number) => w / 2 - ((px - x) * c - (pz - z) * q), out = (px: number, pz: number) => -((px - x) * q + (pz - z) * c);
  const uIn = (px: number, pz: number) => uOf(...sfOut(h, px, pz)), oIn = (px: number, pz: number) => out(...sfOut(h, px, pz));   // (of a point in its block's frame)
  const [ix, iz] = [Math.sin(SF_ROT[b.side]), Math.cos(SF_ROT[b.side])];
  const p = meshOf(h), N = p.length / 9, U0 = new Float32Array(N), U1 = new Float32Array(N), Y0 = new Float32Array(N), Y1 = new Float32Array(N), O = new Float32Array(N);
  for (let i = 0; i < N; i++) { const us = [0, 3, 6].map((k) => uIn(p[i * 9 + k], p[i * 9 + k + 2])), os = [0, 3, 6].map((k) => oIn(p[i * 9 + k], p[i * 9 + k + 2])), ys = [1, 4, 7].map((k) => p[i * 9 + k] - CURB_H); U0[i] = Math.min(...us); U1[i] = Math.max(...us); Y0[i] = Math.min(...ys); Y1[i] = Math.max(...ys); O[i] = Math.max(...os); }
  // How far out the wall is at (u, y) from the front's line, and whether a stretch of front is a wall no more than `o` out all over.
  const wall = (u: number, y: number) => { const [px, pz] = sfIn(h, x + c * (w / 2 - u) - q * 4, z - q * (w / 2 - u) - c * 4); return 4 - sfHit(p, [px, y + CURB_H, pz], [ix, 0, iz]); };
  const clear = (u0: number, u1: number, y0: number, y1: number, o: number) => { for (let i = 0; i < N; i++) if (O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) return false; return true; };
  // How far out the furthest thing on a stretch of front stands, which a sign there hangs clear of.
  const most = (u0: number, u1: number, y0: number, y1: number) => { let o = -1; for (let i = 0; i < N; i++) if (O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) o = O[i]; return o; };
  const E = entryOf(b), [dx, dz] = frontPt(b.side, b.door, E ? E.n : b.n0), du = uIn(dx, dz), half = (E ? E.half : 0.9) + 0.15, doorTop = (E ? E.top : 2.6) + 0.3;
  const hung = C.blocks[h.block].find((r) => r[0] === "bladeSigns"), blade = hung ? bladeAlong(recipeOf(hung), b.side) : null, posts = blade !== null ? [uIn(...frontPt(b.side, blade, -0.25))] : [];
  return { w, rot, c, q, x, z, p, N, U0, U1, Y0, Y1, O, uOf, out, wall, clear, most, E, du, half, doorTop, posts, at };
}
// The side walls that stand well over the next building's roof with room for a picture, `apart` metres or more from each other: the middle
// of each picture's foot, its turn, its height and its width.
export function* sfWalls(houses: SfHouse[], meshOf: (h: SfHouse) => Float32Array, apart: number) {
  const walls: [number, number][] = [];
  for (const h of houses) for (const l of houses) {
    if (h.block !== l.block || h === l || h.face !== l.face || h.b.floors < l.b.floors + 2 || !l.b.floors) continue;
    const e = Math.abs(h.b.a0 - l.b.a1) < 0.05 ? 0 : Math.abs(h.b.a1 - l.b.a0) < 0.05 ? 1 : -1; if (e < 0) continue;
    const a = e ? h.b.a1 : h.b.a0, n0 = Math.max(h.b.n0, l.b.n0) + 0.9, room = Math.min(h.b.n0 + h.b.d, l.b.n0 + l.b.d) - n0 - 0.4, P0 = meshOf(h), Q = meshOf(l);
    let base = 0; for (let k = 1; k < Q.length; k += 3) base = Math.max(base, Q[k]);
    let top = 0; for (let k = 1; k < P0.length; k += 3) top = Math.max(top, P0[k]);
    const size = Math.min(6.2, room, (top - base - 1.6) / 0.89), [ix, iz] = frontPt(h.b.side, a, 0), [jx, jz] = frontPt(h.b.side, a + (e ? 1 : -1), 0), dir: SfVec = [ix - jx, 0, iz - jz]; if (size < 3) continue;
    const y = base + 0.7, P = (u: number, v: number, o: number): SfVec => { const [px, pz] = frontPt(h.b.side, a + (e ? 1 : -1) * o, n0 + size * u); return [px, y + size * 0.89 * v, pz]; };
    if (![0.02, 0.25, 0.5, 0.75, 0.98].every((u) => [0.02, 0.35, 0.65, 0.98].every((v) => Math.abs(sfHit(P0, P(u, v, 1.5), dir) - 1.5) < 0.03))) continue;
    const [cx, , cz] = P(0.5, 0, 0), [x, z] = sfOut(h, cx, cz); if (walls.some((q) => Math.hypot(q[0] - x, q[1] - z) < apart)) continue;
    walls.push([x, z]);
    yield { h, x, z, rot: Math.atan2(dir[0], dir[2]) + h.turn, y, size };
  }
}
