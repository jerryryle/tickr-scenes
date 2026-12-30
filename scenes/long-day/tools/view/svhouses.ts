// The surreal town's first test block: its houses (tools/view.ts). Two blocks of ordinary terraces (src_world/designs/surreal/houses.ts) line a street that runs along x,
// and four of the houses are impossible: a door that stands open on noon sky, windows that show noon sky, a gap in the row in the shape of a house, and a corner shop that a
// green apple fills. The parts filled with sky are one mesh in the sky's own material (svsky.ts), and everything else is in a mesh for each block.
import * as THREE from "three@0.187.0";
import type { Building } from "../../src/streetbuild.ts";
import type { Subject, View, ViewCtx } from "./subject.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H, LOT_TOP } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import { STYLES } from "../../src/styles.ts";
import { SB_G } from "../../src/streetblocks.ts";
import { ENTRY } from "../../src/streetdoors.ts";
import { shade } from "../../src/colour.ts";
import { SVHO_DOOR, SVHO_FH, SVHO_GH, SVHO_SHOP, svhoPlainWins } from "../../src_world/designs/surreal/houses.ts";
import { num } from "./subject.ts";
import { svskMaterial } from "./svsky.ts";

const SVHO_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a };   // (soot-rose brick, warm grey, putty, blue-grey, ochre and umber brick)
const SVHO_DOORS = [0x26362f, 0x5a2a28, 0x2f333a], SVHO_ROOFS = [0x43484f, 0x4b5057, 0x3e4147], SVHO_CHALK = 0xe0d9c8, SVHO_YARD = 0x6f695c;
const SVHO_APPLE = 0x7fa83a;
// A row of lots: the point its a and n are measured from, and the turn that takes the block side's frame (shapes.ts frontPt, side 0) there.
interface SvhoFrame { ox: number; oz: number; rot: number }
function svhoFrame(x: number, z: number, faces: "-z" | "+z" | "-x" | "+x"): SvhoFrame {
  const rot = { "-z": 0, "+z": Math.PI, "-x": Math.PI / 2, "+x": -Math.PI / 2 }[faces], c = Math.cos(rot), s = Math.sin(rot); return { ox: x - c * 9 - s * 18, oz: z + s * 9 - c * 18, rot };
}
// The sky mesh's triangles, in the block's own place.
class SvhoSky {
  pos: number[] = [];
  quad(f: SvhoFrame, ...P: [a: number, n: number, y: number][]) {
    const c = Math.cos(f.rot), s = Math.sin(f.rot), at = ([a, n, y]: [number, number, number]) => [f.ox + c * (9 + a) + s * (18 + n), y, f.oz - s * (9 + a) + c * (18 + n)];
    for (let i = 2; i < P.length; i++) this.pos.push(...at(P[0]), ...at(P[i - 1]), ...at(P[i]));
  }
  box(f: SvhoFrame, a0: number, a1: number, n0: number, n1: number, y0: number, y1: number) {
    this.quad(f, [a0, n0, y0], [a1, n0, y0], [a1, n0, y1], [a0, n0, y1]); this.quad(f, [a0, n1, y0], [a1, n1, y0], [a1, n1, y1], [a0, n1, y1]); this.quad(f, [a0, n0, y0], [a0, n1, y0], [a0, n1, y1], [a0, n0, y1]);
    this.quad(f, [a1, n0, y0], [a1, n1, y0], [a1, n1, y1], [a1, n0, y1]); this.quad(f, [a0, n0, y1], [a1, n0, y1], [a1, n1, y1], [a0, n1, y1]);
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); return new THREE.Mesh(g, svskMaterial()); }
}
// The lots of a front row, in order of x: the type and its wall, the storeys and the width it asks for. "gap" is the house that is a hole.
type SvhoLot = [type: string, wall: string, floors: number, w: number, done?: string];
const SVHO_ROWS: Record<string, SvhoLot[]> = {
  // Block A, left of the road (z < 0): a front door stands open on the sky, and the roof of the house before it lifts.
  al: [["cornerterrace", "w", 2, 9.6], ["plainterrace", "u", 3, 6.2], ["lowhouse", "p", 2, 6, "hat"], ["plainterrace", "r", 3, 7.2, "open"], ["leadmansard", "w", 2, 6.8], ["tallhouse", "b", 4, 5.4], ["crowstepgable", "r", 2, 6.4], ["lowhouse", "o", 2, 6], ["cornerterrace", "u", 3, 9.6]],
  // Block A, right of it: the gap.
  ar: [["cornerterrace", "r", 3, 9.6], ["leadmansard", "p", 2, 7], ["orielhouse", "u", 3, 6.6], ["tallhouse", "w", 3, 5.2], ["lowhouse", "r", 2, 6.9], ["gap", "", 0, 5.2], ["lowhouse", "o", 2, 6.9], ["plainterrace", "u", 3, 5.8], ["cornerterrace", "w", 2, 9]],
  // Block B, left: the apple's shop stands on the crossing.
  bl: [["plaincornershop", "r", 2, 9.6, "open"], ["plainterrace", "w", 3, 6], ["crowstepgable", "u", 3, 6.6], ["leadmansard", "b", 2, 6.8], ["lowhouse", "r", 2, 6], ["orielhouse", "p", 3, 6.8], ["tallhouse", "u", 4, 5.2], ["plaincornershop", "w", 2, 9.6]],
  // Block B, right, beyond the plot of the hall: the windows.
  br: [["crowstepgable", "p", 2, 6.4], ["leadmansard", "u", 2, 6.8], ["lowhouse", "w", 2, 5.8], ["plainterrace", "r", 3, 7.4, "noon"], ["orielhouse", "o", 3, 6.4], ["cornerterrace", "b", 3, 9.4]],
};
const SVHO_SIDES: SvhoLot[][] = [[["lowhouse", "r", 2, 6], ["plainterrace", "w", 2, 6.2]], [["lowhouse", "p", 2, 6], ["crowstepgable", "u", 2, 6.2]], [["plainterrace", "o", 2, 6], ["lowhouse", "u", 2, 6.4]], [["lowhouse", "w", 2, 6], ["leadmansard", "r", 2, 6.4]]];
const SVHO_BACKS = "rwuprbuwor";   // (the walls of the rows behind)

// The green apple in the shop's window, `t` along the front from the corner at a = `c`: it is flattened where it meets the glass of the two windows.
function svhoApple(s: Batch, c: number, dir: number, n0: number) {
  const m = s.mark(), r = 1.72, h = 2.82, e = 1.66, y0 = SVHO_SHOP.low - 0.04, P: [number, number][] = [[0, 0.1], [0.16, 0.05], [0.36, 0], [0.56, 0.05], [0.76, 0.19], [0.92, 0.39], [1, 0.62], [0.96, 0.8], [0.82, 0.93], [0.6, 0.99], [0.38, 0.98], [0.18, 0.91], [0, 0.84]];
  s.aux.set(0, 0, -6); s.lathe("svhoapple", P, 9 + c + dir * e, y0, 18 + n0 + e, r, h, SVHO_APPLE, 28); s.aux.set(0, 0, -1);
  // (Its shade is painted, since the lamps' light after dark has none, with a paler flank by the corner.)
  const v = s.view(); for (let i = m * 3; i < v.count * 3; i += 3) {
    const nx = v.nrm[i] * dir, ny = v.nrm[i + 1], nz = v.nrm[i + 2], k = 0.62 + 0.3 * Math.max(0, -nx * 0.45 - nz * 0.45 + ny * 0.75) + 0.12 * ny, g = Math.max(0, -nx * 0.52 - nz * 0.52 + ny * 0.68) ** 14 * 0.45;
    for (let j = 0; j < 3; j++) v.col[i + j] = Math.min(1, v.col[i + j] * k * 1.18 + g);
    const g0 = 0.09; if (dir > 0) v.pos[i] = Math.max(v.pos[i], 9 + c + g0); else v.pos[i] = Math.min(v.pos[i], 9 + c - g0); v.pos[i + 2] = Math.max(v.pos[i + 2], 18 + n0 + g0);
  }
  s.aux.set(0, 0, -6); s.boxR(9 + c + dir * (e + 0.06), y0 + h * 0.97, 18 + n0 + e - 0.06, 0.13, 0.62, 0.13, 0x4a3826, 0.12, 0, -0.25 * dir); s.aux.set(0, 0, -1);
}
// The house that is a hole: the solid of a house with a gable to the street and two chimneys, all of it sky. What is left of the house is its doorstep, a course of its foundation and a thin dark
// edge round the outline, where the row was cut.
function svhoGap(s: Batch, sky: SvhoSky, f: SvhoFrame, a0: number, a1: number, n0: number, d: number) {
  const G = CURB_H, m = (a0 + a1) / 2, eave = G + 6.1, top = eave + 2.7, a = a0 + 0.02, z = a1 - 0.02, n = n0 + 0.22, b = n0 + d, edge = 0x3a3f46;
  sky.quad(f, [a, n, G], [z, n, G], [z, n, eave], [m, n, top], [a, n, eave]); sky.quad(f, [a, b, G], [z, b, G], [z, b, eave], [m, b, top], [a, b, eave]);
  for (const p of [a, z]) { sky.quad(f, [p, n, G], [p, b, G], [p, b, eave], [p, n, eave]); sky.quad(f, [p, n, eave], [p, b, eave], [m, b, top], [m, n, top]); }
  const w = (a1 - a0) / 2, roof = (p: number) => top - (top - eave) * Math.abs(p - m) / w; for (const [p, q] of [[m - 2.1, n0 + 1.6], [m + 1.35, n0 + d * 0.62]]) {
    const y = top + 1.1; sky.box(f, p, p + 0.8, q, q + 1.5, roof(p < m ? p : p + 0.8) - 0.3, y); const lip = (u0: number, u1: number, v0: number, v1: number) => s.span(9 + u0, y - 0.05, 18 + v0, 9 + u1, y + 0.09, 18 + v1, edge);   // (its edge, open in the middle)
    lip(p - 0.05, p + 0.85, q - 0.05, q + 0.05); lip(p - 0.05, p + 0.85, q + 1.45, q + 1.55); lip(p - 0.05, p + 0.05, q, q + 1.5); lip(p + 0.75, p + 0.85, q, q + 1.5);
  }
  // (A strip `t` wide from one point of the outline to the next, on the plane of the fronts, and its thickness.)
  const line = (p: number, u: number, q: number, v: number, t: number) => { const l = Math.hypot(q - p, v - u), x = -(v - u) / l * t, y = (q - p) / l * t, P = (e: number, h: number, k: number) => [9 + e, h, 18 + k] as const, c = edge;
    s.tri(...P(p, u, n0), ...P(q, v, n0), ...P(q + x, v + y, n0), c, [0, 0, -1]); s.tri(...P(p, u, n0), ...P(q + x, v + y, n0), ...P(p + x, u + y, n0), c, [0, 0, -1]);
    for (const k of [0, 1]) { const A = P(p + x * k, u + y * k, n0), B = P(q + x * k, v + y * k, n0), C = P(q + x * k, v + y * k, n + 0.05), D = P(p + x * k, u + y * k, n + 0.05), h = [x * (k ? 1 : -1), y * (k ? 1 : -1), 0] as const; s.tri(...A, ...B, ...C, c, h); s.tri(...A, ...C, ...D, c, h); } };
  line(a, eave, m, top, 0.16); line(m, top, z, eave, 0.16);
  // From above the edge goes on along the ridge and down the gable at the back.
  const bar = (p: number, u: number, y: number, q: number, v: number, w9: number) => { const l = Math.hypot(q - p, w9 - y, v - u); s.boxR(9 + (p + q) / 2, (y + w9) / 2 + 0.03, 18 + (u + v) / 2, p === q ? 0.12 : l, 0.1, p === q ? l : 0.14, edge, 0, 0, p === q ? 0 : Math.atan2(w9 - y, q - p)); };
  bar(m, n0, top, m, b, top); bar(a, b, eave, m, b, top); bar(m, b, top, z, b, eave); line(a, G, a, eave, -0.12); line(z, G, z, eave, 0.12);
  const box = (p: number, q: number, u: number, v: number, y0: number, y1: number, c: number) => s.span(9 + p, y0, 18 + u, 9 + q, y1, 18 + v, c); box(a0, a1, n0 - 0.02, n + 0.06, LOT_TOP - 0.1, G + 0.3, 0x5c4b45); const D = a1 - 1.7; box(D - 0.85, D + 0.85, n0 - 0.36, n0 + 0.1, G - 0.05, G + 0.17, 0xb4ae9f); box(D - 0.75, D + 0.75, n0 - 0.05, n + 0.1, G, G + 0.36, 0xc4beae);
}
// The block's houses. `hat` is the roof that lifts, a mesh of its own whose origin is the middle of its front eave. With `far` false it leaves out
// the rows beyond the last crossing, which close the street on houses, for a road that goes on.
export function svhoBlock(ctx: ViewCtx, look: { far?: boolean } = {}): { root: THREE.Group; hat: THREE.Mesh } {
  setCityStyle(STYLES.victorian, null);
  const root = new THREE.Group(), sky = new SvhoSky(), all = { A: new Batch(), B: new Batch(), far: new Batch() }, lid = new Batch(), none = new Batch(); let k = 0;
  // Draws lots side by side from `from` to `to` along a row. They are listed in order of x or z, which runs against a in some rows (`back`), and each is fitted to share what length there is.
  const row = (s: Batch, f: SvhoFrame, lots: SvhoLot[], from: number, to: number, back: boolean, ends: [Building["flank"][0], Building["flank"][0]], d = 9.6) => {
    const list = back ? [...lots].reverse() : lots, fit = (to - from) / list.reduce((q, l) => q + l[3], 0), n0 = 0.4; let a = from;
    list.forEach(([type, wall, floors, width, done], i) => {
      const w = width * fit, a0 = a, a1 = a + w, m = s.mark(), h = (q: number) => hash2(++k, i, 7, q); a = a1; if (type === "gap") { svhoGap(s, sky, f, a0, a1, n0, d); s.transformFrom(m, f); return; }
      const corner = type === "cornerterrace" || type === "plaincornershop", first = i === 0, last = i === list.length - 1, flank: Building["flank"] = [first ? ends[0] : "party", last ? ends[1] : "party"], street = flank.indexOf("street"), shop = type === "plaincornershop";
      const door = corner ? (street === 1 ? a0 + 1.65 : a1 - 1.65) : h(1) < 0.5 ? a0 + w * 0.25 : a1 - w * 0.25, open = done === "open" && !shop, model = Math.floor(h(2) * 1000);
      const b: Building = { side: 0, a0, a1, n0, d: corner ? 10.2 : d, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: SVHO_WALLS[wall], trim: SVHO_CHALK, accent: SVHO_DOORS[shop ? 0 : Math.floor(h(3) * 3)], roof: SVHO_ROOFS[Math.floor(h(4) * 3)], door, flank, shop: shop ? 1 : 0, done: done ? [done] : [],
        entry: open ? undefined : shop ? [ENTRY.recess, 1, 1, 0.8] : h(5) < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
      if (open) { b.accent = 0x3f1f1e; b.door = back ? a0 + w * 0.3 : a1 - w * 0.3; if (back) b.done.push("leaf0"); }   // (its leaf stands on the far side of the doorway from the camera, which comes from -x)
      if (done === "hat") { const n = lid.mark(); drawDesign({ ...b, done: ["lid"] }, none, lid, mulberry32(model)); lid.transformFrom(n, f); b.done = ["bare"]; }
      drawDesign(b, none, s, mulberry32(model));
      if (open) { const x = SVHO_DOOR.half; sky.quad(f, [b.door - x, n0 - 0.05, SVHO_DOOR.sill], [b.door + x, n0 - 0.05, SVHO_DOOR.sill], [b.door + x, n0 - 0.05, SVHO_DOOR.top], [b.door - x, n0 - 0.05, SVHO_DOOR.top]); }
      if (done === "noon") for (const [p, q, u, v] of svhoPlainWins(b)) {
        sky.quad(f, [p, n0 - 0.05, u], [q, n0 - 0.05, u], [q, n0 - 0.05, v], [p, n0 - 0.05, v]);
        for (const [e, g, y, t] of [[p, q, (u + v) / 2 - 0.05, (u + v) / 2 + 0.05], [(p + q) / 2 - 0.035, (p + q) / 2 + 0.035, u, v]]) s.span(9 + e, y, 18 + n0 - 0.09, 9 + g, t, 18 + n0 - 0.05, SVHO_CHALK);
      }
      if (shop && done === "open") svhoApple(s, street === 1 ? a1 : a0, street === 1 ? -1 : 1, n0);
      s.transformFrom(m, f);
    });
  };
  const L = 0.4, D = 10.6;   // (the corner houses stand 0.4 m in from both streets, and a side street's houses begin D from the front)
  row(all.A, svhoFrame(-60, 9, "-z"), SVHO_ROWS.ar, L, 60 - L, false, ["street", "street"]); row(all.A, svhoFrame(0, -9, "+z"), SVHO_ROWS.al, L, 60 - L, true, ["street", "street"]);
  row(all.B, svhoFrame(78, -9, "+z"), SVHO_ROWS.bl, L, 60 - L, true, ["street", "street"]); row(all.B, svhoFrame(36, 9, "-z"), SVHO_ROWS.br, 0, 42 - L, false, ["gap", "street"]);
  // The rows behind, all of one plain type. `n` houses from u to v.
  const plain = (s: Batch, f: SvhoFrame, from: number, to: number, seed: number, high = 0.3) => { const n = Math.round((to - from) / 6.4); row(s, f, Array.from({ length: n }, (_, i): SvhoLot => ["backrow", SVHO_BACKS[(i * 3 + seed) % 10], hash2(i, seed, 3, 3) < high ? 3 : 2, 6 + 1.2 * hash2(i, seed, 5, 5), s === all.far ? "far" : "yard"]), from, to, false, ["gap", "gap"], 9); };
  // The side streets' fronts: two real houses, and then the plain ones to the next street.
  const E = 69 - 9; for (const [i, x, faces, z] of [[0, 0, "+x", 1], [1, 0, "+x", -1], [2, 18, "-x", -1], [3, 18, "-x", 1]] as const) {
    const s = x ? all.B : all.A, hall = i === 3, start = hall ? 18.6 : D, len = SVHO_SIDES[i].reduce((q, l) => q + l[3], 0);   // (the hall's plot reaches to z = 27)
    // (a runs towards +z where the row faces +x and towards -z where it faces -x.)
    const along = faces === "+x" ? 1 : -1, f = svhoFrame(x, z > 0 ? (along > 0 ? 9 : 69) : along > 0 ? -69 : -9, faces), up = along === z; const at = (p: number, q: number): [number, number] => (up ? [p, q] : [E - q, E - p]);
    row(s, f, SVHO_SIDES[i], ...at(start, start + len), !up, up ? [hall ? "gap" : "party", "party"] : ["party", hall ? "gap" : "party"]); plain(s, f, ...at(start + len, E), i, 0);
  }
  for (const [x, faces] of [[-60, "-x"], [78, "+x"]] as const) for (const z of [1, -1]) { const along = faces === "+x" ? 1 : -1, up = along === z; plain(x < 0 ? all.A : all.B, svhoFrame(x, z > 0 ? (along > 0 ? 9 : 69) : along > 0 ? -69 : -9, faces), up ? D : 0.5, up ? E - 0.5 : E - D, x < 0 ? 4 : 5); }
  for (const [s, x0, x1] of [[all.A, -60, 0], [all.B, 18, 78]] as const) for (const [i, z] of [32, 45, 59].entries()) for (const k2 of [1, -1]) { const low = x0 > 0 && k2 > 0 && i === 0; plain(s, k2 > 0 ? svhoFrame(x0, z, "-z") : svhoFrame(x1, -z, "+z"), 11.5, 48.5, 6 + i + (k2 > 0 ? 3 : 0), low ? 0 : 0.35); }
  // The end of the street, beyond the last crossing: rows that face it, so that the road closes on houses.
  if (look.far !== false) for (const [i, x] of [96, 118, 131, 150].entries()) plain(all.far, svhoFrame(x, 75, "-x"), 0, 150, 2 + i * 3);
  if (look.far !== false) for (const [i, z] of [87, 100].entries()) for (const q of [1, -1]) plain(all.far, q > 0 ? svhoFrame(-60, z, "-z") : svhoFrame(96, -z, "+z"), 0, 156, 5 + i + q);
  // The ground of the lots, as far as the hall's plot.
  const lot = (s: Batch, x0: number, x1: number, z0: number, z1: number) => s.quad([x0, LOT_TOP + 0.01, z1], [x1, LOT_TOP + 0.01, z1], [x1, LOT_TOP + 0.01, z0], [x0, LOT_TOP + 0.01, z0], SVHO_YARD, -1);
  lot(all.A, -60, 0, 9, 69); lot(all.A, -60, 0, -69, -9); lot(all.B, 18, 78, -69, -9); lot(all.B, 36, 78, 9, 27); lot(all.B, 18, 78, 27, 69);
  let tris = 0, calls = 1; for (const [name, s] of Object.entries(all)) { const n = s.mark() / 3; if (!n) continue; tris += n; calls++; ctx.sys.log(`svhouses: ${name} ${n} triangles`); const mesh = s.build(ctx.mats.facade())!; mesh.name = `svho-${name}`; root.add(mesh); }
  const mesh = sky.build(); mesh.name = "svho-sky"; root.add(mesh); ctx.sys.log(`svhouses: sky ${sky.pos.length / 9} triangles; in all ${tris + sky.pos.length / 9} triangles in ${calls} draw calls`);
  const hat = lid.build(ctx.mats.facade())!, box = new THREE.Box3().setFromBufferAttribute(hat.geometry.getAttribute("position") as THREE.BufferAttribute), x = (box.min.x + box.max.x) / 2, y = SB_G + SVHO_GH + SVHO_FH, z = -9.4;
  hat.geometry.translate(-x, -y, -z); hat.position.set(x, y, z); hat.frustumCulled = false; hat.name = "svho-hat"; root.add(hat);
  return { root, hat };
}

const svhoAt = (eye: [number, number, number], at: [number, number, number], fov = 40): View => ({ eye, at, fov });
export const SUBJECTS_SVHO: Record<string, Subject> = {
  svhouses: {
    about: "the surreal town's first test block, its houses alone on a bare street: cam=follow or low with lx= (the truck's tail along the road), door, gap, apple, shop, windows, left, right, side, above or over; plain=1 a grey sky. drive=1 az=0 follows the road at 9 m/s in a video",
    make(ctx, p) {
      const { root } = svhoBlock(ctx), g = new Batch(), top = (x0: number, x1: number, z0: number, z1: number, y: number, c: number) => g.span(x0, y - 0.3, z0, x1, y, z1, c);
      top(-160, 260, -170, 170, 0, 0x4a4c50); for (const [x0, x1] of [[-60, 0], [18, 78]]) for (const q of [1, -1]) top(x0 - 3, x1 + 3, q > 0 ? 6 : -72, q > 0 ? 72 : -6, LOT_TOP - 0.01, 0x97928a);
      const m = g.build(ctx.mats.facade()); if (m) root.add(m);
      return { root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: p.plain ? 0xb9bcbc : undefined, views: {
        follow: (q) => { const X = num(q, "lx", -40); return svhoAt([X - 11, 13, 3], [X + 26, 0, 3], 50); }, low: (q) => { const X = num(q, "lx", -40); return svhoAt([X - 11, 3, 3], [X + 26, 2.4, 3], 50); },
        door: svhoAt([-50, 3.2, 5], [-38, 4, -9.4], 42), gap: svhoAt([-32, 4, -7], [-21, 5.6, 9.4], 48), apple: svhoAt([6, 3.4, 3], [21, 3.4, -11], 40), shop: svhoAt([92, 5, 6], [74, 4, -10], 42), windows: svhoAt([47, 5, -7], [58, 5.6, 9.4], 44),
        left: svhoAt([-42, 5, 8], [-42, 5.4, -9.4], 40), left2: svhoAt([-16, 5, 8], [-16, 5.4, -9.4], 40), right: svhoAt([-44, 5, -8], [-44, 5.4, 9.4], 40), right2: svhoAt([-14, 5, -8], [-14, 5.4, 9.4], 40),
        leftb: svhoAt([34, 5, 8], [34, 5.4, -9.4], 40), leftb2: svhoAt([62, 5, 8], [62, 5.4, -9.4], 40), rightb: svhoAt([38, 5, -8], [38, 5.4, 9.4], 40), rightb2: svhoAt([62, 5, -8], [62, 5.4, 9.4], 40),
        side: svhoAt([9, 9, -6], [12, 2, 40], 50), above: svhoAt([-75, 45, 45], [5, 0, 0], 45), over: svhoAt([12, 22, -16], [30, 2, 24], 50),
      }, camera(cam, shot, s) {
        if (!shot.params.drive) return false; const X = num(shot.params, "lx", -49) + 9 * s; cam.position.set(X - 11, 13, 3); cam.up.set(0, 1, 0); cam.fov = 50; cam.lookAt(X + 26, 0, 3); return true;
      } };
    },
  },
};
