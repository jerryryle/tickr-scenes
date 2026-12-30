// The far rows of the surreal town's continuous drive (tools/view/svdrive.ts): ordinary buildings that carry each district's street on past the part with things going on, so that the
// road runs between buildings until the lens or the haze takes them. `svfiAll` gives the drive all that a district needs beyond its own block.
//   make view VIEW='svdrive start=delivery lead=-16 cam=low; svdrive start=shut1 lead=-4 cam=drive'
// Each district's rows keep its look: plain terraces for the houses, stone office blocks for downtown, warehouses and workers' houses for the works. What stands on each SVFI_CHUNK metres of street is one mesh.
import * as THREE from "three@0.187.0";
import { LAMP_SITES } from "../../src/atmosphere.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H, LOT_TOP } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2 } from "../../src/rng.ts";
import { STYLES } from "../../src/styles.ts";
import type { ViewCtx } from "./subject.ts";
import { SVGR_LAMP_Y, SVGR_SHADE, SvgrShade, svgrLamp, svgrTree } from "./svground.ts";
import { svpaHouse, svpaRow } from "./svpara.ts";
import type { SvrtDistrict } from "./svroute.ts";
import { SvwbWall } from "./svwbkit.ts";
import { SvwlShade, svwlMats } from "./svwlground.ts";

const SVFI_CHUNK = 41, SVFI_FRONT = 9.4, SVFI_LINE = 6.75;   // m: a mesh's length of street, the fronts' distance from the road's middle, and that of the trees and lamps
type SvfiAt = (x: number) => Batch;
// Fills x0 to x1 with lots about `mean` m wide, each a little wider or narrower than the next.
function svfiLots(x0: number, x1: number, mean: number, seed: number): [number, number][] {
  const n = Math.max(1, Math.round((x1 - x0) / mean)), w = Array.from({ length: n }, (_, i) => 0.82 + 0.36 * hash2(i, seed, 5, 1)), k = (x1 - x0) / w.reduce((a, b) => a + b, 0); let x = x0;
  return w.map((v) => { const a = x; x += v * k; return [a, x]; });
}

// ---- The houses' street ----
function svfiHouses(at: SvfiAt, x0: number, x1: number) {
  setCityStyle(STYLES.victorian, null); const walls = "rwpuorbwpr";
  for (const side of [-1, 1]) {
    const row = svfiLots(x0, x1, 6.7, side + 3);
    row.forEach(([a, b], i) => {
      const h = (q: number) => hash2(i, side, 7, q), first = i === 0 ? "gap" as const : "party" as const, last = i === row.length - 1 ? "gap" as const : "party" as const;
      svpaHouse(at((a + b) / 2), [h(1) < 0.45 ? "lowhouse" : "plainterrace", walls[(i * 3 + side + 1) % 10], h(2) < 0.22 ? 3 : 2, b - a], (a + b) / 2, side, { ends: side > 0 ? [first, last] : [last, first] });
    });
    for (const z of [31, 46]) svfiLots(x0, x1, 6.8, z).forEach(([a, b], i) => svpaHouse(at((a + b) / 2), ["backrow", walls[(i * 3 + z) % 10], i % 4 ? 2 : 3, b - a], (a + b) / 2, side, { front: z, d: 9, ends: ["party", "party"], done: ["far"] }));
  }
}

// ---- Downtown ----
const SVFI_STONE = [0xbdb49e, 0xb0a898, 0xcfc4ac, 0x9c9484, 0x8d6a5e, 0xa59c88], SVFI_INK = { chalk: 0xe0d9c8, lead: 0x565c62, bronze: 0x4a4234, pane: 0x3b4043 };
// An office block of `floors` over a tall ground floor, drawn with its front at z = 0 facing -z and its lot going back from there. A back one shows only its upper windows.
// (Its lit windows are tagged -3, which svdbuild.ts lights after dark in the district's material.)
function svfiOffice(b: Batch, W: number, floors: number, seed: number, back = false) {
  const I = SVFI_INK, D = back ? 9 : 11, F = 3.2, base = 4.6, H = base + floors * F + 0.5, stone = SVFI_STONE[seed % 6], bays = Math.max(2, Math.round(W / 3.4)), w = (W - 0.8) / bays, y0 = LOT_TOP;
  const flat = (p: number, q: number, u: number, v: number, z: number, c: number, lit = false) => { b.aux.set(0, 0, lit ? -3 : -1); b.tri(p, u, z, q, u, z, q, v, z, c, [0, 0, -1], true); b.tri(p, u, z, q, v, z, p, v, z, c, [0, 0, -1], true); b.aux.set(0, 0, -1); };
  const proud = (p: number, q: number, u: number, v: number, out: number, c: number) => b.boxFaces(47, (p + q) / 2, (u + v) / 2, -out / 2, q - p, v - u, out, c);   // (all but the side in the wall)
  b.span(0, y0, 0, W, H, D, stone); b.span(-0.25, H, -0.45, W + 0.25, H + 0.45, D + 0.2, I.chalk); if (seed % 3 === 0) b.span(1.6, H, 1.8, W - 1.6, H + 3.4, D - 1.5, stone);
  if (!back) { proud(0, W, y0, y0 + 0.9, 0.12, I.lead); proud(-0.05, W + 0.05, base - 0.25, base + 0.1, 0.22, I.chalk); }
  for (let i = 0; i < bays; i++) {
    const x = 0.4 + (i + 0.5) * w, h = w * 0.31, first = back ? Math.max(0, floors - 3) : 0;
    if (!back) { const door = i === seed % bays; flat(x - h, x + h, door ? y0 : y0 + 0.9, base - 0.75, -0.14, door ? I.bronze : I.pane, !door && hash2(i, seed, 3, 4) < 0.5); proud(x - h - 0.2, x + h + 0.2, base - 0.8, base - 0.55, 0.2, I.chalk); }
    proud(x - h - 0.18, x + h + 0.18, base + 0.5 + first * F, H - 0.55, 0.1, I.chalk); flat(x - h, x + h, base + 0.7 + first * F, H - 0.75, -0.17, I.bronze);
    for (let f = first; f < floors; f++) { const y = base + 0.4 + f * F; flat(x - h + 0.1, x + h - 0.1, y + 0.7, y + F - 0.45, -0.24, I.pane, hash2(i, f, seed, 5) < 0.42); }
  }
}
function svfiDowntown(at: SvfiAt, x0: number, x1: number) {
  for (const side of [-1, 1]) for (const [z, mean] of [[SVFI_FRONT, 13], [25, 14.5]]) svfiLots(x0, x1, mean, side * 3 + z).forEach(([a, c], i) => {
    const b = at((a + c) / 2), m = b.mark(), back = z > 20, h = hash2(i, side, 9, z), seed = Math.floor(hash2(i, side, 4, z) * 997);
    svfiOffice(b, c - a, back ? 4 + Math.floor(h * 5) : 3 + Math.floor(h * 4), seed, back); b.transformFrom(m, side > 0 ? { ox: a, oz: z, rot: 0 } : { ox: c, oz: -z, rot: Math.PI });
  });
}

// ---- The works ----
const SVFI_WORKS = { walls: [0xb0824a, 0xc9a873, 0x8d6a5e, 0xa07648, 0x7a4632], roofs: [0x7a4632, 0x6b3c2b, 0x43484f], chalk: 0xe0d9c8, umber: 0x63504a, green: 0x26362f, ox: 0x5a2a28 };
// A pitched roof over a building from a to c along the road and from z (its front) back by d, with its ridge along the road, or towards it with `gable`.
function svfiRoof(b: Batch, side: number, a: number, c: number, z: number, d: number, eave: number, rise: number, wall: number, roof: number, gable: boolean) {
  const x = (a + c) / 2, zz = side * (z + d / 2), span = gable ? c - a : d, long = (gable ? d : c - a) + 0.5, l = Math.hypot(span / 2, rise) + 0.35, tilt = Math.atan2(rise, span / 2);
  b.prism(x, eave + rise / 2, zz, gable ? d : c - a, rise, span, wall, gable ? Math.PI / 2 : 0);
  for (const k of [-1, 1]) {
    const off = k * (span / 4 + 0.08), y = eave + rise / 2 + 0.06;
    if (gable) b.boxR(x + off, y, zz, l, 0.16, long, roof, 0, 0, -k * tilt); else b.boxR(x, y, zz + off, long, 0.16, l, roof, k * tilt, 0, 0);
  }
}
function svfiWorks(at: SvfiAt, x0: number, x1: number, sh: SvwlShade) {
  const I = SVFI_WORKS, G = CURB_H;
  for (const side of [-1, 1]) {
    svfiLots(x0, x1, 15, side + 9).forEach(([p, q], i) => {
      const b = at((p + q) / 2), h = (k: number) => hash2(i, side, 21, k), a = p + 0.7, c = q - 0.7, W = c - a, wall = I.walls[Math.floor(h(1) * 5)], roof = I.roofs[Math.floor(h(2) * 3)], F = SvwbWall.front(b, side, a), lit = (k: number) => h(k + 9) < 0.45, kind = (i + (side > 0 ? 1 : 0)) % 3;
      const mass = (d: number, H: number, rise: number) => { b.span(a, 0, side * SVFI_FRONT, c, H, side * (SVFI_FRONT + d), wall); sh.cast([[a, side * SVFI_FRONT], [c, side * SVFI_FRONT], [c, side * (SVFI_FRONT + d)], [a, side * (SVFI_FRONT + d)]], H + rise * 0.6); };
      if (kind === 0) {
        // A row of workers' houses under one roof, a door and a window below and one window above for each.
        const n = Math.max(2, Math.round(W / 5)), w = W / n; mass(8, 5.4, 2.2); svfiRoof(b, side, a, c, SVFI_FRONT, 8, 5.4, 2.2, wall, roof, false);
        for (let k = 0; k < n; k++) {
          F.box(k * w + w * 0.2 - 0.5, k * w + w * 0.2 + 0.5, G, 2.4, 0, 0.12, [I.green, I.ox, I.umber][(k + i) % 3]); F.win(k * w + w * 0.65, 1.1, 1.3, 1.4, { lit: lit(k), trim: I.chalk, rows: 1 }); F.win(k * w + w * 0.5, 3.5, 1.2, 1.3, { lit: lit(k + 5), trim: I.chalk, rows: 1 });
          b.span(a + k * w + 0.1, 6, side * (SVFI_FRONT + 3.4), a + k * w + 0.8, 8.9, side * (SVFI_FRONT + 4.6), I.walls[2]);
        }
      } else {
        // A warehouse: with its gable to the road and a loading door in the middle, or long side on.
        const gable = kind === 1, H = gable ? 6.6 : 5.8, rise = gable ? 3.2 : 2.6, n = gable ? 2 : 3, w = W / n; mass(12, H, rise); svfiRoof(b, side, a, c, SVFI_FRONT, 12, H, rise, wall, roof, gable);
        F.box(0, W, 0, 0.7, 0, 0.12, I.umber); F.box(0, W, H - 0.4, H - 0.1, 0, 0.16, I.chalk);
        const door = gable ? W / 2 : w * (0.5 + i % n); F.box(door - 1.6, door + 1.6, G, 3.9, 0, 0.14, I.chalk); F.box(door - 1.35, door + 1.35, G, 3.65, 0.14, 0.2, I.green);
        for (let k = 0; k < n; k++) { const u = gable ? W / 2 + (k ? 1 : -1) * W * 0.34 : w * (k + 0.5); if (Math.abs(u - door) > 2.4) F.win(u, 1.7, 1.5, 2.3, { lit: lit(k), trim: I.chalk }); }
        if (gable) F.win(W / 2, 4.8, 1.8, 1.7, { lit: lit(7), trim: I.chalk });
      }
    });
    // Behind them stand long plain sheds, and a chimney here and there.
    svfiLots(x0, x1, 22, side + 17).forEach(([p, q], i) => {
      const b = at((p + q) / 2), h = (k: number) => hash2(i, side, 33, k), a = p + 0.6, c = q - 0.6, z = 25, d = 13, H = 6.5 + 2.5 * h(1), wall = I.walls[Math.floor(h(2) * 5)], F = SvwbWall.front(b, side, a, undefined, z); b.span(a, 0, side * z, c, H, side * (z + d), wall);
      svfiRoof(b, side, a, c, z, d, H, 3, wall, I.roofs[Math.floor(h(3) * 3)], false); for (let u = 2.5; u < c - a - 1.5; u += 4) F.win(u, H - 2.6, 2, 1.5, { lit: h(u) < 0.4, trim: I.umber, rows: 1 });
      if (i % 3 === 1) { const x = a + 4, zz = side * (z + 5), top = 17 + 5 * h(5); b.skin([[x, 0, zz], [x, top, zz]], (k) => k ? 0.75 : 1.15, () => 0x7a4632, 8); b.skin([[x, top, zz], [x, top + 0.6, zz]], () => 0.95, () => I.umber, 8); }
    });
  }
}
// The works' own ground begins at x -260 (svwlground.ts SVWL_X0). This is the same ground from there back to `x0`, its road a mesh of its own.
function svfiSoil(ctx: ViewCtx, root: THREE.Group, x0: number, x1: number) {
  const road: number[] = [], rest: number[] = [], lay = (P: number[], p: number, z0: number, q: number, z1: number, y: number) => P.push(p, y, z0, p, y, z1, q, y, z1, p, y, z0, q, y, z1, q, y, z0);
  for (let x = x0; x < x1; x += 59) { const q = Math.min(x1, x + 59); lay(road, x, -6, q, 6, 0); for (const [a, c, y] of [[6, 9, CURB_H], [9, 240, LOT_TOP], [240, 900, 0]]) { lay(rest, x, a, q, c, y); lay(rest, x, -c, q, -a, y); } }
  for (const s of [-1, 1]) for (let x = x0; x < x1; x += 59) { const q = Math.min(x1, x + 59); rest.push(x, 0, s * 6, q, 0, s * 6, q, CURB_H, s * 6, x, 0, s * 6, q, CURB_H, s * 6, x, CURB_H, s * 6); }
  for (const [P, name] of [[road, "svfi-road"], [rest, "svfi-soil"]] as const) {
    const g = new THREE.BufferGeometry(), up = new Float32Array(P.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3)); const m = new THREE.Mesh(g, svwlMats(ctx).soil); m.name = name; root.add(m);
  }
}

// ---- A district's rows ----
// Trees and lamps go on every 10 m where those of svground.ts end, or lamps alone every 20 m where the district has no trees.
export function svfiRows(ctx: ViewCtx, district: SvrtDistrict, x0: number, x1: number): { root: THREE.Group } {
  const root = new THREE.Group(), n = Math.max(1, Math.round((x1 - x0) / SVFI_CHUNK)), chunks = Array.from({ length: n }, () => new Batch()), at: SvfiAt = (x) => chunks[Math.max(0, Math.min(n - 1, Math.floor((x - x0) / (x1 - x0) * n)))];
  const sh = new SvgrShade(), long = new SvwlShade(), works = district === "works", lamps: number[] = [], mat = district === "downtown" ? ctx.mats.solid : ctx.mats.facade();
  if (works) svfiWorks(at, x0, x1, long); else { (district === "houses" ? svfiHouses : svfiDowntown)(at, x0, x1); const h = district === "houses" ? 7 : 13; for (const s of [-1, 1]) sh.cast([[x0, 0, s * 9.4], [x0, h, s * 9.4], [x1, h, s * 9.4], [x1, h, s * 19.4], [x1, 0, s * 19.4], [x0, 0, s * 19.4]]); }
  // (svground.ts has trees and lamps to x 258 and downtown's lamps lie from -80 to 108, so these start past both.)
  const from = district === "houses" ? 260 : x0; for (let x = Math.ceil(from / 20) * 20; x < x1; x += 20) for (const s of [-1, 1]) {
    if (district === "houses") { if (x + 8 < x1) svgrTree(at(x + 8), sh, x + 8, s * SVFI_LINE, 7, 0.66, 0.35); }
    const lx = district === "houses" ? x - 2 : district === "downtown" && x > 0 ? x + 8 : x; if (lx < from || lx > x1 || (district === "downtown" && lx > -90 && lx < 118)) continue;
    svgrLamp(at(lx), works ? new SvgrShade() : sh, lx, s * SVFI_LINE); lamps.push(lx, CURB_H + SVGR_LAMP_Y, s * SVFI_LINE); if (works) long.line([[lx, CURB_H, s * SVFI_LINE], [lx, CURB_H + 5.2, s * SVFI_LINE]], () => 0.12);
  }
  let tris = 0; chunks.forEach((b, i) => { tris += b.mark() / 3; const m = b.build(mat, 0); if (m) { m.name = `svfi-${district}-${i}`; root.add(m); } });
  if (works) root.add(long.build(ctx)); else root.add(...sh.build(SVGR_SHADE));
  root.userData.lampLit = () => { for (let o: THREE.Object3D | null = root; o; o = o.parent) if (!o.visible) return false; return true; }; LAMP_SITES.set(root, lamps);
  ctx.sys.log(`svfill: ${district} ${x0} to ${x1}: ${tris} triangles in ${root.children.length} meshes`);
  return { root };
}
// All that a district needs for the drive beyond its own block. The houses' district has the wrongly moving buildings too (svpara.ts), and needs its street built with `far` false (svblock.ts svblStreet).
export function svfiAll(ctx: ViewCtx, district: SvrtDistrict): { root: THREE.Group } {
  const root = new THREE.Group();
  if (district === "houses") root.add(svpaRow(ctx, false, { drive: true, shift: 140 }).root, svfiRows(ctx, district, 286, 530).root);
  else if (district === "downtown") root.add(svfiRows(ctx, district, -342, -66).root, svfiRows(ctx, district, 84, 330).root);
  else { svfiSoil(ctx, root, -378, -260); root.add(svfiRows(ctx, district, -342, -66).root); }
  return { root };
}
