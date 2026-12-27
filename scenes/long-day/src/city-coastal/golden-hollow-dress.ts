// What Golden Hollow's dressing (src_world/designs/dress/coastal-golden-hollow.ts) needs as code: its movers' poses, which run every frame, what its
// tiles call too often to be drawn from a table, and what a table has no form for (docs/building-tables.md).
import { shade } from "../colour.ts";
import type { Batch } from "../geom.ts";
import type { CityMover } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { CURB_H } from "../grid.ts";
import { dressSeason } from "../kit/dress.ts";

// What the season does to the vines and the fruit: the leaf in two shades, what hangs among it, and the
// fruit trees' crowns and fruit. Vines are in blossom in spring and turn in autumn; in winter the house
// fronts keep their ivy and the orchards hold oranges.
interface GolSeason { leaf: [number, number]; hang: [number, number]; crown: [number, number]; fruit: number }
const GOL_SEASONS: Record<string, GolSeason> = {
  spring: { leaf: [0x7fb03c, 0x9cc452], hang: [0xd9a0e0, 0xf6ecf2], crown: [0xf6cfe0, 0xfbeef2], fruit: 0xf090b8 },
  summer: { leaf: [0x5f8f30, 0x7aa83c], hang: [0x7c3aa0, 0xd8c64a], crown: [0x5f8a34, 0x6f9a3c], fruit: 0xf2902a },
  autumn: { leaf: [0xc8552b, 0xe0a02e], hang: [0x7c3aa0, 0x5a2a78], crown: [0xd98a24, 0xc8552b], fruit: 0xc8281e },
  winter: { leaf: [0x56743a, 0x6a8444], hang: [0xd0392b, 0xf2e0b0], crown: [0x4f7034, 0x5c7c3a], fruit: 0xff9a1e },
};
export const golSeason = () => GOL_SEASONS[dressSeason() ?? "summer"];
export const golLit = (s: Batch, tag: -2 | -5 | -6, fn: () => void) => { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); };

// ---- vines ----------------------------------------------------------------------------------------
export type GolPt = [number, number, number];
export const golQuad = (s: Batch, a: GolPt, b: GolPt, c: GolPt, d: GolPt, col: number, face: readonly [number, number, number], tagged = false) => { s.tri(...a, ...b, ...c, col, face, tagged); s.tri(...a, ...c, ...d, col, face, tagged); };
// What hangs or blooms: n sides down (or up) to a point, its open end hidden in the leaf. With six sides it is
// a mound of flowers or fruit, and with two it is against a wall behind it (+z, or turned by `turn`), so only its front is drawn.
export function golDrop(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, turn = 0, n = 3) {
  if (n === 2) turn += Math.PI;
  const q = Math.PI * 2 / (n === 2 ? 4 : n), P = (i: number): GolPt => [x + Math.cos(turn + i * q) * r, y, z + Math.sin(turn + i * q) * r];
  for (let i = 0; i < n; i++) { const a = turn + (i + 0.5) * q; s.tri(...P(i), ...P(i + 1), x, y + h, z, i % 2 && n > 3 ? shade(c, 1.12) : c, [Math.cos(a), h > 0 ? 0.3 : -0.3, Math.sin(a)]); }
}
// The doors a truck's crew uses, from the city file, by the tile each is in: [x, z, half its width].
const GOL_DOORS = new WeakMap<CityPlan, Map<string, [number, number, number][]>>();
export function golDoorsOf(plan: CityPlan) {
  let m = GOL_DOORS.get(plan);
  if (!m) {
    GOL_DOORS.set(plan, m = new Map());
    for (const b of plan.graph.blocks) for (const d of plan.fileDoors(b.id) ?? []) {
      const p = plan.graph.facePt(b.sides[d.side], d.a, d.n), k = `${Math.floor(p.x / 60)},${Math.floor(p.z / 60)}`, l = m.get(k);
      if (l) l.push([p.x, p.z, d.half]); else m.set(k, [[p.x, p.z, d.half]]);
    }
  }
  return m;
}
// The turn that puts what fronts on local -z on a side (Trim.front), and the doors of that side's wall.
export const golTurnOf = (front: number) => ((front + 2) % 4) * Math.PI / 2;

// ---- trees ----------------------------------------------------------------------------------------
export const golTurn = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return (v - Math.floor(v)) * Math.PI * 2; };

// ---- on and over the pavement ------------------------------------------------------------------------
// A windpump over an orchard or a garden: a lattice mast, its tank and its tail. Its wheel is a mover, which
// turns at the places the contents file gives.
export const GOL_PUMP_H = 8.6;

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The blocks' recipes of a kind, from the contents file.
// A wall that a sign lies on: u m to the right as one faces it, a height, and d m out from it.
export type GolWall = (u: number, y: number, d: number) => GolPt;
export type GolUv = readonly [number, number];
// A flat face of a convex outline in [u, y], d m out, which shines in its colour after dark if `lit`.
export function golFlat(s: Batch, P: GolWall, q: readonly GolUv[], d: number, c: number, lit = true) {
  const o = P(0, 0, 0), t = P(0, 0, 1), n = [t[0] - o[0], 0, t[2] - o[2]] as const, w = q.map(([u, y]) => P(u, y, d));
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, n, lit);
  if (lit) s.aux.set(0, 0, -1);
}
// A flat bar from one point to another, t m wide.
export function golBar(s: Batch, P: GolWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, lit = true) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  golFlat(s, P, [[u0 + b, y0 - a], [u1 + b, y1 - a], [u1 - b, y1 + a], [u0 - b, y0 + a]], d, c, lit);
}

// ---- its movers' poses ---------------------------------------------------------------------------
// How its movers go, at journey time t. (Each runs every frame, so it is the scene's own code: docs/building-tables.md.)
export const golPose1 = (sky: [number, number, number][], k: number, calm: boolean): CityMover["pose"] => (t, i, p) => { const at = sky[i * 3 + k], u = t * 0.1 + k * 2 + i; const v = Math.cos(u) * 16; p.x = at[0] + Math.cos(at[2]) * v; p.z = at[1] - Math.sin(at[2]) * v; p.y = 17.6 + Math.sin(u * 1.7); p.yaw = u * 0.4; p.show = calm; };
export const golPose2 = (pumps: [number, number, number][]): CityMover["pose"] => (t, i, p) => { const [x, z, h] = pumps[i]; p.x = x - Math.sin(h) * 0.7; p.z = z - Math.cos(h) * 0.7; p.y = GOL_PUMP_H + CURB_H; p.yaw = h + Math.PI / 2; p.roll = t * (1.1 + (i % 3) * 0.25) + i; };
