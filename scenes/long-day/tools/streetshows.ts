// What Midtown's shows put on its streets once the buildings stand (tools/streets.ts): the marquees and signs on its playhouses, theatre towers and
// sign walls, the red carpets, the stars in the junctions between them, and the searchlights on the roofs.
import { CityPlan } from "../src/cityplan.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { BLADE_A, frontRect } from "../src/citykit.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { Batch } from "../src/geom.ts";
import { CURB_H } from "../src/grid.ts";
import { hash2, mulberry32 } from "../src/rng.ts";
import { frontPt } from "../src/shapes.ts";
import { avSignTop } from "../src/streetavenues.ts";
import { BUILDING_TYPES } from "../src/streetbuild.ts";
import type { Building } from "../src/streetbuild.ts";
import { entryFits, entryOf } from "../src/streetdoors.ts";
import { pavementOf } from "./stopareas.ts";

const SS_KINDS: Record<string, number> = { playhouse: 0, signhouse: 1, theatretower: 2 }, ssCm = (v: number) => Math.round(v * 100) / 100;
const SS_ROT = [0, Math.PI, Math.PI / 2, -Math.PI / 2];   // a front's turn, its street at -z
interface SsHouse { b: Building; block: number; ox: number; oz: number; r: { x0: number; z0: number; x1: number; z1: number }; pos: Float32Array | null; row: CityFileContents["outskirts"][number] }

export function streetShows(F: CityFile, C: CityFileContents) {
  const style = cityStyleOf(F), plan = new CityPlan(F.key, style, F.key, { ...F, contents: () => C }), G = plan.graph, houses: SsHouse[] = [];
  F.blocks.forEach((_, block) => { for (const row of C.blocks[block] ?? []) if (row[0] === "bldg") {
    const q = recipeOf(row), b = q as unknown as Building, [ox, oz] = q.at!, r = frontRect(b.side, b.a0, b.a1, b.n0, b.n0 + b.d);
    houses.push({ b, block, ox, oz, r: { x0: ox + r.x0, z0: oz + r.z0, x1: ox + r.x1, z1: oz + r.z1 }, pos: null, row });
  } });
  // A building's triangles in its block's frame.
  const meshOf = (h: SsHouse) => { if (!h.pos) { const s = new Batch(); BUILDING_TYPES[h.b.type].draw(h.b, new Batch(), s, mulberry32(1)); h.pos = s.view().pos.slice(0, s.mark() * 3) as Float32Array; } return h.pos; };
  const { groups, fixed } = pavementOf(plan), things = [...fixed, ...[...groups].flatMap(([by, l]) => l.map((q) => ({ ...q, by })))];
  // A delivery door moves along its front from what cannot be moved off the pavement before it: a gate's foot or a signal's pole.
  let shifted = 0;
  for (const h of houses) {
    const { b } = h, rows = C.blocks[h.block], at = rows.findIndex((row) => { const q = row[0] === "doorSpot" ? recipeOf(row) : null; return q?.side === b.side && q.a === b.door; });
    if (at < 0) continue;
    const E0 = entryOf(b), lane = E0 ? E0.way?.half ?? E0.half : 0.9, was = b.door, open = (a: number) => fixed.every((q) => {
      const [x, z] = frontPt(b.side, a, 0), n = Math.abs(b.side < 2 ? h.oz + z - q.z : h.ox + x - q.x), u = Math.abs(b.side < 2 ? h.ox + x - q.x : h.oz + z - q.z);
      return n > 4.5 || u > lane + q.r + 0.25;
    });
    if (open(was)) continue;
    const to = Array.from({ length: 60 }, (_, k) => was + (k % 2 ? 1 : -1) * 0.1 * (1 + (k >> 1))).find((a) => { b.door = ssCm(a); return a > b.a0 + 1.2 && a < b.a1 - 1.2 && open(a) && (!E0 || entryFits(b)); });
    if (to === undefined) { b.door = was; console.log(`no clear place for the door at ${h.ox}, ${h.oz} side ${b.side}`); continue; }
    b.door = ssCm(to); shifted++;
    rows[at] = rowOf({ ...recipeOf(rows[at]), a: b.door } as Recipe); rows[rows.indexOf(h.row)] = h.row = rowOf(b as unknown as Recipe);
  }
  // The trees by where they stand, to train those before a marquee up on taller stems.
  const trees: { row: any[]; r: Recipe; x: number; z: number }[] = [];
  for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "tree") { const r = recipeOf(row), t = r.t as [number, number]; trees.push({ row, r, x: (r.at ? r.at[0] : t[0] * 60) + (r.x as number), z: (r.at ? r.at[1] : t[1] * 60) + (r.z as number) }); }
  const shows: { x: number; z: number; t: number; kind: number }[] = []; let carpets = 0, signs = 0, tall = 0;
  houses.forEach((h, i) => {
    const kind = SS_KINDS[h.b.type]; if (kind === undefined) return;
    const { b } = h, w = b.a1 - b.a0, rot = SS_ROT[b.side], c = Math.cos(rot), n = Math.sin(rot), [mx, mz] = frontPt(b.side, (b.a0 + b.a1) / 2, b.n0), x = h.ox + mx, z = h.oz + mz;
    const uOf = (px: number, pz: number) => w / 2 - ((px - x) * c - (pz - z) * n), out = (px: number, pz: number) => -((px - x) * n + (pz - z) * c);
    // How high its wall stands on the street.
    let top = 0; const p = meshOf(h), T = [w * 0.25, w * 0.5, w * 0.75].map((u) => { let y = 0; for (let k = 0; k < p.length; k += 3) if (Math.abs(out(h.ox + p[k], h.oz + p[k + 2])) < 0.12) { const q = uOf(h.ox + p[k], h.oz + p[k + 2]); if (Math.abs(q - u) < w * 0.5) y = Math.max(y, p[k + 1]); } return y; });
    top = ssCm(kind === 1 ? avSignTop(b) : Math.min(...T) - CURB_H);
    const E = entryOf(b), [dx, dz] = frontPt(b.side, b.door, E ? E.n : b.n0), du = ssCm(uOf(h.ox + dx, h.oz + dz)), half = E ? E.half : 0.9, clear = ssCm(E && kind === 0 ? (E.keep[1] - E.keep[0]) / 2 + 2.3 : half);   // (a playhouse has glass doors either side of its own)
    const posts = C.blocks[h.block].some((q) => q[0] === "bladeSigns") && BLADE_A > b.a0 - 0.4 && BLADE_A < b.a1 + 0.4 ? [ssCm(uOf(...(([px, pz]) => [h.ox + px, h.oz + pz] as [number, number])(frontPt(b.side, BLADE_A, -0.25))))] : [];
    // The title whose nearest copy is furthest off.
    const far = (t: number) => Math.min(1e4, ...shows.filter((q) => q.kind !== 1 && q.t === t).map((q) => Math.hypot(q.x - x, q.z - z))), t = [0, 1, 2, 3].map((k) => (k + i) % 4).sort((p2, q) => far(q) - far(p2))[0];
    const by = trees.filter((q) => { const o = out(q.x, q.z), u = uOf(q.x, q.z); return o > -0.5 && o < 4 && u > -1.2 && u < w + 1.2; });
    let sign: number | undefined;
    if (kind !== 1) {
      for (const q of by) { q.r.r = Math.min(q.r.r as number, 1.1); q.r.h = Math.max(q.r.h as number, 9.2); const row = rowOf(q.r); q.row.splice(0, q.row.length, ...row); tall++; }
      sign = (i % 2 ? [1, w - 1] : [w - 1, 1]).find((u) => posts.every((q) => Math.abs(q - u) > 1.4) && by.every((q) => Math.abs(uOf(q.x, q.z) - u) > 1.5));
      if (sign !== undefined) signs++;
      const cw = Math.round((half * 2 + 1.1) * 10) / 10, len = ssCm((E ? E.n : b.n0) + 2.94), ax = h.ox + dx, az = h.oz + dz;
      const on = (q: { x: number; z: number; r: number }) => { const a = (q.x - ax) * c - (q.z - az) * n, o = -((q.x - ax) * n + (q.z - az) * c); return Math.hypot(Math.max(0, Math.abs(a) - cw / 2), Math.max(0, -o, o - len)) < q.r; };
      if (!E?.way?.rise && !things.some(on)) { C.blocks[h.block].push(rowOf({ k: "midCarpet", at: [ssCm(ax), ssCm(az), Math.round(rot * 1e6) / 1e6], w: cw, len } as Recipe)); carpets++; }
    }
    shows.push({ x, z, t, kind });
    C.blocks[h.block].push(rowOf({ k: "midShow", at: [ssCm(x), ssCm(z), Math.round(rot * 1e6) / 1e6], w: ssCm(w), d: [du, clear], ...(posts.length ? { b: posts } : {}), top, ...(sign !== undefined ? { sign: ssCm(sign) } : {}), v: Math.floor(hash2(Math.round(x), Math.round(z), 0, 0x3d1) * 60), t, kind } as Recipe));
  });
  // A star in each junction of four arms with a playhouse by it.
  let stars = 0;
  for (const id of Object.keys(C.streets)) C.streets[+id] = C.streets[+id].filter((row) => row[0] !== "midStar");
  for (const n of G.nodes) if (n.arms.length === 4 && n.arms.every((a) => G.streets[a.street].inCity) && shows.some((q) => q.kind !== 1 && Math.hypot(q.x - n.x, q.z - n.z) < 42)) {
    C.streets[G.streets[n.arms[0].street].id].push(rowOf({ k: "midStar", at: [n.x, n.z, 0], t: [Math.floor(n.x / 60), Math.floor(n.z / 60)], v: (((n.x + 2 * n.z) / 60 | 0) % 3 + 3) % 3 } as Recipe)); stars++;
  }
  // The searchlights, two at either end of each giant prop, one on each side of its street where there is a roof: each on a flat roof with room for
  // it, and the nearest to 32 m from the prop's middle.
  const topAt = (x: number, z: number) => {
    let y = 0;
    for (const h of houses) if (x > h.r.x0 && x < h.r.x1 && z > h.r.z0 && z < h.r.z1) { const t = meshOf(h), px = x - h.ox, pz = z - h.oz; for (let k = 0; k < t.length; k += 9) {
      const d = (t[k + 5] - t[k + 8]) * (t[k] - t[k + 6]) + (t[k + 6] - t[k + 3]) * (t[k + 2] - t[k + 8]); if (Math.abs(d) < 1e-9) continue;
      const u = ((t[k + 5] - t[k + 8]) * (px - t[k + 6]) + (t[k + 6] - t[k + 3]) * (pz - t[k + 8])) / d, v = ((t[k + 8] - t[k + 2]) * (px - t[k + 6]) + (t[k] - t[k + 6]) * (pz - t[k + 8])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, u * t[k + 1] + v * t[k + 4] + (1 - u - v) * t[k + 7]);
    } }
    return y;
  };
  const giants: { r: Recipe; id: number }[] = [], lists = Object.entries(C.streets);
  for (const [id, rows] of lists) { giants.push(...rows.filter((r) => r[0] === "midGate").map(recipeOf).filter((r) => r.kind === 2).map((r) => ({ r, id: +id }))); C.streets[+id] = rows.filter((r) => r[0] !== "midSpot"); }
  let spots = 0;
  for (const { r, id } of giants) { const [gx, gz, rot] = r.at!; for (const end of [-1, 1]) for (const k of [0, 1]) {
    const tries: { x: number; z: number; w: number }[] = [];
    for (const side of [1, -1]) for (let f = 16; f <= 74; f += 2) for (let o = 12; o <= 34; o += 1.5) {
      const a = end * f, q = (k ? 1 : -1) * side * o; tries.push({ x: gx + Math.cos(rot) * a + Math.sin(rot) * q, z: gz - Math.sin(rot) * a + Math.cos(rot) * q, w: Math.abs(Math.hypot(f, o) - 32) + o * 0.3 + (side < 0 ? 60 : 0) });
    }
    for (const q of tries.sort((p, s) => p.w - s.w)) {
      const y = topAt(q.x, q.z); if (y < 8 || y > 24) continue;
      if ([[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].some(([a, b]) => Math.abs(topAt(q.x + a, q.z + b) - y) > 0.3)) continue;
      // (And nothing taller between it and the prop.)
      if ([0.15, 0.3, 0.45, 0.6].some((f) => topAt(q.x + (gx - q.x) * f, q.z + (gz - q.z) * f) > y + 2 + (24 - y) * f)) continue;
      const at: [number, number, number] = [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10, 0];
      C.streets[id].push(rowOf({ k: "midSpot", at, t: [Math.floor(at[0] / 60), Math.floor(at[1] / 60)], y: Math.round((y + 2) * 10) / 10, gx, gz, rot, spot: k } as Recipe)); spots++; break;
    }
  } }
  console.log(`${shows.length} shows (${[0, 1, 2].map((k) => shows.filter((q) => q.kind === k).length).join(" playhouses, ").replace(/ playhouses, (\d+)$/, " sign walls, $1 theatre towers")}), ${signs} upright signs, ${carpets} carpets, ${tall} trees on taller stems, ${stars} stars, ${shifted} doors moved, ${spots} searchlights for ${giants.length} props`);
}
