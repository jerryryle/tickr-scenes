// The pop-up city's construction kit (prototype): the shapes its buildings are made of, drawn into a
// Batch.
//
// 1. A **card** (ppCard) is a box whose two broad faces carry its colour, toned as one sheet, and
//    whose four thin faces are its cut edge, which outlines every card wherever its thickness shows.
//    The edge is the face's colour dyed darker (popup-craft.ts ppEdgeOf) unless the caller names one.
// 2. A **print** (ppPrint, ppPrintQuad) is a quad a few millimetres in front of a face, carrying a
//    tile of the atlas (popup-print.ts) over the face's colour.
// 3. An **arc wall** (ppArc) is part of an upright cylinder in flat facets, for a rounded corner, a
//    turret's shaft or a curved fascia; a **triangle card** (ppTriCard) is a gable or a spire.
// 4. A **split box** (ppQBox) is a box cut at the block's middle lines wherever it crosses them, so
//    that no face of a centre piece crosses a fold (popup-cards.ts).
import * as THREE from "three@0.187.0";
import type { Batch } from "../geom.ts";
import type { PpBlockRef } from "./popup-cards.ts";
import { pcfSheet, ppEdgeOf } from "./popup-craft.ts";

// White paper, a touch below the board's clipping point.
export const PP_EDGE_WHITE = 0xfbf6e9;
// The edge a card takes when the caller names none: its face's colour, dyed darker.
export const PP_EDGE_DYED = -1;
const kE = new THREE.Euler(), kV = new THREE.Vector3();

// A card: a box w x h x d centred at (x, y, z), turned by rotY (and rotX, rotZ, in three.js's XYZ
// order), its thinnest dimension's two faces in `col` (toned as a sheet) and its other four in
// `edge`.
export function ppCard(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, col: number, rotY = 0, edge = PP_EDGE_DYED, rotX = 0, rotZ = 0) {
  const n0 = b.mark();
  col = pcfSheet(col, x, y, z); if (edge === PP_EDGE_DYED) edge = ppEdgeOf(col);
  if (rotX || rotZ) b.boxR(x, y, z, w, h, d, col, rotX, rotY, rotZ); else b.box(x, y, z, w, h, d, col, rotY);
  const thin = w <= h && w <= d ? [1, 0, 0] : h <= d ? [0, 1, 0] : [0, 0, 1];
  kV.set(thin[0], thin[1], thin[2]).applyEuler(kE.set(rotX, rotY, rotZ));
  const tx = kV.x, ty = kV.y, tz = kV.z;
  b.recolorFrom(n0, (nx, ny, nz) => Math.abs(nx * tx + ny * ty + nz * tz) > 0.9 ? null : edge);
}

// A print: a quad w x h centred at (cx, cy, cz), upright, facing horizontal direction (nx, nz),
// `off` in front, its tile repeated uLen times across and vLen up (u runs left to right as seen
// from the front, v bottom to top), over colour `col`.
export function ppPrint(b: Batch, cx: number, cy: number, cz: number, w: number, h: number, nx: number, nz: number, tile: number, col: number, uLen = 1, vLen = 1, off = 0.008) {
  const rx = nz, rz = -nx, X = cx + nx * off, Z = cz + nz * off, hw = w / 2, hh = h / 2;
  b.quad([X - rx * hw, cy - hh, Z - rz * hw], [X + rx * hw, cy - hh, Z + rz * hw], [X + rx * hw, cy + hh, Z + rz * hw], [X - rx * hw, cy + hh, Z - rz * hw], col, tile, uLen, vLen);
}
// A print on any flat quad: corners p0 p1 p2 p3 anticlockwise as seen from the front (p0 the
// tile's bottom left, p1 its bottom right), lifted `off` along the face's normal.
export function ppPrintQuad(b: Batch, p0: number[], p1: number[], p2: number[], p3: number[], tile: number, col: number, uLen = 1, vLen = 1, off = 0.008) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((c) => c / l * off);
  const L = (p: number[]) => [p[0] + n[0], p[1] + n[1], p[2] + n[2]];
  b.quad(L(p0), L(p1), L(p2), L(p3), col, tile, uLen, vLen);
}

// An arc wall: the part of an upright cylinder of radius r about (cx, cz) from angle a0 to a1
// (radians from +x towards +z), y0 to y1, in `seg` flat facets facing out, printed with `tile`
// (repeated uLen times round it and vLen up) or plain with tile -1.
export function ppArc(b: Batch, cx: number, cz: number, r: number, a0: number, a1: number, y0: number, y1: number, seg: number, col: number, tile = -1, uLen = 1, vLen = 1) {
  for (let i = 0; i < seg; i++) {
    const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg;
    const p = [cx + r * Math.cos(t0), cz + r * Math.sin(t0)], q = [cx + r * Math.cos(t1), cz + r * Math.sin(t1)];
    // (Batch.wall faces (-dz, dx): run from q to p so the facet faces out when a1 > a0. Its u runs
    // from A to B, so the facets' shares of the tile go in that order round the arc.)
    const [A, B] = a1 > a0 ? [q, p] : [p, q], k = a1 > a0 ? seg - 1 - i : i;
    b.wall(A[0], A[1], B[0], B[1], y0, y1, col, tile, uLen * k / seg, uLen / seg, 0, vLen);
  }
}

// A triangle card: corners a, b, c (a flat triangle), `t` thick, its two faces in `col` (toned as a
// sheet) and its three edges in `edge`.
export function ppTriCard(B: Batch, a: number[], b: number[], c: number[], t: number, col: number, edge = PP_EDGE_DYED) {
  col = pcfSheet(col, a[0], a[1], a[2]); if (edge === PP_EDGE_DYED) edge = ppEdgeOf(col);
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((k) => k / l * t / 2);
  const F = (p: number[], s: number) => [p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s];
  const [a1, b1, c1, a2, b2, c2] = [F(a, 1), F(b, 1), F(c, 1), F(a, -1), F(b, -1), F(c, -1)];
  B.tri(a1[0], a1[1], a1[2], b1[0], b1[1], b1[2], c1[0], c1[1], c1[2], col, n as [number, number, number]);
  B.tri(a2[0], a2[1], a2[2], b2[0], b2[1], b2[2], c2[0], c2[1], c2[2], col, [-n[0], -n[1], -n[2]]);
  for (const [p, q, p2, q2] of [[a1, b1, a2, b2], [b1, c1, b2, c2], [c1, a1, c2, a2]]) {
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const out: [number, number, number] = [mid[0] - cen[0], mid[1] - cen[1], mid[2] - cen[2]];
    B.tri(p[0], p[1], p[2], q[0], q[1], q[2], q2[0], q2[1], q2[2], edge, out);
    B.tri(p[0], p[1], p[2], q2[0], q2[1], q2[2], p2[0], p2[1], p2[2], edge, out);
  }
}

// A box split at block B's middle lines wherever it crosses them, so that no face crosses a fold.
// With `card`, each part is a card (its thin faces its cut edge).
export function ppQBox(b: Batch, B: PpBlockRef, x: number, y: number, z: number, w: number, h: number, d: number, col: number, card = false) {
  const xs = [x - w / 2, ...(Math.abs(B.x - x) < w / 2 ? [B.x] : []), x + w / 2], zs = [z - d / 2, ...(Math.abs(B.z - z) < d / 2 ? [B.z] : []), z + d / 2];
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2, ww = xs[i + 1] - xs[i], dd = zs[j + 1] - zs[j];
    if (card) ppCard(b, cx, y, cz, ww, h, dd, col); else b.box(cx, y, cz, ww, h, dd, col);
  }
}
// A print split at block B's middle lines where it crosses them, upright and facing (nx, nz),
// keeping its tile's layout across the split.
export function ppQPrint(b: Batch, B: PpBlockRef, cx: number, cy: number, cz: number, w: number, h: number, nx: number, nz: number, tile: number, col: number, uLen = 1, vLen = 1) {
  const rx = nz, rz = -nx, along = Math.abs(rx) > 0.5 ? B.x - cx : B.z - cz, s = Math.abs(rx) > 0.5 ? rx : rz, cut = along * s;
  if (Math.abs(cut) >= w / 2 - 1e-6) { ppPrint(b, cx, cy, cz, w, h, nx, nz, tile, col, uLen, vLen); return; }
  // (Two quads, left of the cut and right of it, each with its share of the tile.)
  const X = cx + nx * 0.008, Z = cz + nz * 0.008, hw = w / 2, hh = h / 2, f = (cut + hw) / w;
  const P = (a: number, y: number) => [X + rx * a, y, Z + rz * a];
  b.quad(P(-hw, cy - hh), P(cut, cy - hh), P(cut, cy + hh), P(-hw, cy + hh), col, tile, uLen * f, vLen);
  const n0 = b.mark();
  b.quad(P(cut, cy - hh), P(hw, cy - hh), P(hw, cy + hh), P(cut, cy + hh), col, tile, uLen * (1 - f), vLen);
  ppShiftU(b, n0, uLen * f);
}
// (Adds du to the u of the vertices written since mark n0: the right part of a split print.)
function ppShiftU(b: Batch, n0: number, du: number) { const a = b.view().aux; if (!a) return; for (let o = n0 * 3; o < b.vertexCount * 3; o += 3) a[o] += du; }
