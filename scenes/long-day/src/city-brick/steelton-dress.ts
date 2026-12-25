// Steelton's own drawing (docs/long-day-cities.md, "Steelton"): three construction tower cranes, the enamel, rust and
// frames of its docks and warehouses, what tools/streetledges.ts hangs on its fronts, and its streetlight. Every
// top-level name starts with "ste", "STE" or "Ste", since the build joins all modules in one scope.
//
// The cranes' feet and masts stand still while each jib slews with a girder slung from its trolley.
import type { CityDress } from "../citydress.ts";
import type { CityPlan } from "../cityplan.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, pavementObstacle } from "../decor.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { STE_BARE, STE_BOARDS, STE_SIGNS } from "./steelton-look.ts";

const STE_YELLOW = 0xe5aa32, STE_DARK = 0x30383e, STE_STEEL = 0x82949e;
const STE_GLASS = 0x8eb3c0, STE_CONCRETE = 0x9c978b, STE_RED = 0xe3422f, STE_OWN = -6;

// A square beam from one point to another.
function steBeam(b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number, c: number) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz);
  b.boxR((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, L, w, c, Math.atan2(dz, dy), 0, -Math.asin(dx / L));
}

// The foot is a recipe so that the pavement, the crews and the traffic know where it stands. The
// lattice mast above it is a landmark, which stays with the jib when the foot's chunk fades out.
function steFoot(_R: Recipe, _g: Batch, s: Batch) {
  pavementObstacle(0, 0, 1.1);
  s.box(0, CURB_H + 0.16, 0, 1.9, 0.32, 1.9, STE_CONCRETE);
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) {
    s.box(x, 1.58, z, 0.26, 2.65, 0.26, STE_YELLOW);
    s.box(x, 0.64, z, 0.3, 0.32, 0.3, STE_DARK);
  }
  s.box(0, 2.82, 0, 1.55, 0.34, 1.55, STE_DARK);
  for (const k of [-1, 1]) {
    steBeam(s, -0.55, 0.8, k * 0.55, 0.55, 2.65, k * 0.55, 0.13, STE_YELLOW);
    steBeam(s, k * 0.55, 0.8, -0.55, k * 0.55, 2.65, 0.55, 0.13, STE_YELLOW);
  }
}

function steMast(b: Batch, h: number) {
  const y0 = 2.7, r = 0.55;
  for (const x of [-r, r]) for (const z of [-r, r]) b.box(x, (y0 + h) / 2, z, 0.2, h - y0, 0.2, STE_YELLOW);
  for (let y = y0; y < h - 0.1; y += 3) {
    const y1 = Math.min(h, y + 3), flip = Math.round((y - y0) / 3) % 2;
    for (const k of [-1, 1]) {
      steBeam(b, -r, y, k * r, r, y, k * r, 0.14, STE_YELLOW);
      steBeam(b, k * r, y, -r, k * r, y, r, 0.14, STE_YELLOW);
      steBeam(b, flip ? -r : r, y, k * r, flip ? r : -r, y1, k * r, 0.12, STE_YELLOW);
      steBeam(b, k * r, y, flip ? -r : r, k * r, y1, flip ? r : -r, 0.12, STE_YELLOW);
    }
  }
  b.cyl(0, h, 0, 1.05, 0.5, STE_DARK, 8);
}

function steMastLights(b: Batch, h: number) {
  b.box(0, h - 0.75, 0, 1.25, 0.18, 1.25, 0xffc56a);
}

// The moving part has its origin at the slewing ring. Its jib reaches 30 m forward and 10 m back,
// and the suspended I-beam hangs below the trolley at x = 20 m.
function steJib(b: Batch) {
  b.cyl(0, 0.3, 0, 1.05, 0.6, STE_DARK, 8);
  b.box(0, 0.75, 0, 2.2, 0.4, 2.2, STE_YELLOW);
  for (const z of [-0.62, 0.62]) {
    b.box(10, 1.7, z, 40, 0.18, 0.18, STE_YELLOW);
    b.box(10, 3.5, z, 40, 0.16, 0.16, STE_YELLOW);
  }
  for (let x = -10; x < 30; x += 2.5) {
    const flip = Math.round((x + 10) / 2.5) % 2;
    for (const z of [-0.62, 0.62]) {
      b.box(x, 2.6, z, 0.12, 1.8, 0.12, STE_YELLOW);
      steBeam(b, flip ? x : x + 2.5, 1.7, z, flip ? x + 2.5 : x, 3.5, z, 0.11, STE_YELLOW);
    }
    steBeam(b, x, 1.7, -0.62, x, 1.7, 0.62, 0.12, STE_DARK);
  }
  for (const z of [-0.55, 0.55]) {
    steBeam(b, -1, 3.5, z, -1, 9.5, 0, 0.22, STE_YELLOW);
    steBeam(b, -1, 9.5, 0, 24, 3.5, z, 0.1, STE_DARK);
    steBeam(b, -1, 9.5, 0, -9, 3.5, z, 0.1, STE_DARK);
  }
  b.box(-8, 1.1, 0, 3.2, 2.6, 3.1, STE_CONCRETE);
  b.box(-8, 2.48, 0, 3.35, 0.2, 3.25, STE_DARK);
  b.box(1.5, 0.65, -1.35, 2.4, 2.0, 1.3, STE_YELLOW);
  b.box(2.72, 0.95, -1.35, 0.04, 0.85, 1.0, STE_GLASS);
  b.box(1.5, 0.95, -2.02, 1.8, 0.85, 0.04, STE_GLASS);
  b.box(20, 1.25, 0, 1.5, 0.5, 1.8, STE_DARK);
  for (const z of [-3.6, 3.6]) steBeam(b, 20, 1.2, 0, 20, -9.3, z, 0.07, STE_DARK);
  b.box(20, -9.5, 0, 0.35, 0.35, 8.0, STE_DARK);
  for (const y of [-10.0, -11.0]) b.box(20, y, 0, 1.0, 0.18, 9.5, STE_STEEL);
  b.box(20, -10.5, 0, 0.18, 1.0, 9.5, STE_STEEL);
  b.aux.set(0, 0, STE_OWN);
  b.box(-1, 9.75, 0, 0.5, 0.5, 0.5, STE_RED);
  b.box(2.75, 0.05, -1.35, 0.12, 0.3, 0.8, 0xffc56a);
  b.aux.set(0, 0, -1);
}

// ---- walls and roofs of steel -----------------------------------------------------------------------
// The docks, the warehouses and the signs are drawn through a SteWall, which gives the point u m to the right and y m up
// on a wall and d m out of it. A roof is drawn through its front wall's, with d below 0.
type SteP = readonly [number, number, number];
type SteWall = (u: number, y: number, d: number) => SteP;
const STE_LAMP = -2, STE_PANE = -5;   // the aux tags of a warm lamp, and of a pane that is blue-grey by day and golden after dark
const STE_CREAM = 0xf0ead8, STE_INK = 0x35505f, STE_LIGHT = 0xffe2a8, STE_PANES = [0x86a4ac, 0x7a98a4, 0x94aeb4];
const steDarkOne = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 140;
const steWallAt = (x: number, z: number, a: number, r: number): SteWall => {
  const c = Math.cos(a), s = Math.sin(a);
  return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u];
};
// A flat face of any convex outline, its corners as [u, y, d], that faces n (as u, y and d).
function steFace(s: Batch, P: SteWall, q: readonly SteP[], n: SteP, c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f = [t[0] - o[0], t[1] - o[1], t[2] - o[2]] as const, w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const STE_FRONT: SteP = [0, 0, 1], STE_BACK: SteP = [0, 0, -1], STE_TOP: SteP = [0, 1, 0];
const steRect = (s: Batch, P: SteWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tag = -1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tag); };
// A bar flat on a wall from one point to another, t m wide.
function steFlatBar(s: Batch, P: SteWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// Some faces of a block on a wall: 1 its front, 2 its back, 4 its left end, 8 its right end, 16 its top and 32 its underside.
function steBlock(s: Batch, P: SteWall, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c: number, mask: number) {
  if (mask & 1) s.quad(P(u0, y0, d1), P(u1, y0, d1), P(u1, y1, d1), P(u0, y1, d1), c, -1);
  if (mask & 2) s.quad(P(u1, y0, d0), P(u0, y0, d0), P(u0, y1, d0), P(u1, y1, d0), c, -1);
  if (mask & 4) s.quad(P(u0, y0, d0), P(u0, y0, d1), P(u0, y1, d1), P(u0, y1, d0), c, -1);
  if (mask & 8) s.quad(P(u1, y0, d1), P(u1, y0, d0), P(u1, y1, d0), P(u1, y1, d1), c, -1);
  if (mask & 16) s.quad(P(u0, y1, d1), P(u1, y1, d1), P(u1, y1, d0), P(u0, y1, d0), c, -1);
  if (mask & 32) s.quad(P(u0, y0, d0), P(u1, y0, d0), P(u1, y0, d1), P(u0, y0, d1), shade(c, 0.8), -1);
}
// A square girder in a wall's plane from one point to another, t m thick, its middle d m out: its four long sides, or with `light` its front and back alone.
function steGirder(s: Batch, P: SteWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, light = false) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2, h = t / 2;
  steFlatBar(s, P, u0, y0, u1, y1, t, d + h, c);
  s.quad(P(u1 + b, y1 - a, d - h), P(u0 + b, y0 - a, d - h), P(u0 - b, y0 + a, d - h), P(u1 - b, y1 + a, d - h), c, -1); if (light) return;
  s.quad(P(u0 - b, y0 + a, d + h), P(u1 - b, y1 + a, d + h), P(u1 - b, y1 + a, d - h), P(u0 - b, y0 + a, d - h), c, -1);
  s.quad(P(u0 + b, y0 - a, d - h), P(u1 + b, y1 - a, d - h), P(u1 + b, y1 - a, d + h), P(u0 + b, y0 - a, d + h), shade(c, 0.85), -1);
}
// A slab whose outline [y, v] runs along a roof from u0 to u1, v m back from the front: a sheet for each part of the outline, and its two ends.
function steLoft(s: Batch, P: SteWall, L: readonly (readonly [y: number, v: number])[], u0: number, u1: number, c: (i: number) => number, end: number) {
  for (let i = 0; i + 1 < L.length; i++) { const [y, v] = L[i], [g, w] = L[i + 1]; steFace(s, P, [[u0, y, -v], [u1, y, -v], [u1, g, -w], [u0, g, -w]], [0, w - v, g - y], c(i)); }
  for (const [u, k] of [[u0, -1], [u1, 1]]) steFace(s, P, L.map(([y, v]) => [u, y, -v] as const), [k, 0, 0], end);
}

// ---- the docks and warehouses -------------------------------------------------------------------------
// The colours of one: its sheet, the second sheet, its edges and its frame.
const STE_SHEETS: readonly (readonly [number, number, number, number])[] = [
  [0x9a5a3c, 0x6f4030, STE_CREAM, STE_CREAM], [0x7fb8a6, 0x3f7f72, STE_CREAM, STE_INK], [0xe6c468, 0xf2e6c0, STE_INK, 0xc8553a], [0xa4c6da, 0x4f82a2, 0xf6f4ea, 0xc8402f],
  [0xd8785a, 0xf0d8bc, STE_INK, STE_INK], [0xe8e2cc, 0x8cc0b0, 0xc8402f, 0x2f6f8a], [0x4a6470, 0x8aa4ac, 0xe5aa32, 0xe5aa32],
];
// A dock is one of eight designs, each a wall and the roof that goes with it: 0 portal frames that stride over the roof, 1 X-braces
// under a truss, 2 bands of colour under a rounded eave, 3 pleated sheet with a folded roof, 4 slanted stripes under a row of vents,
// 5 a lit stair tower, 6 a tilted slab over a strip of light and 7 a slanting crest over one bold cut.
const STE_DESIGNS = 8, STE_STRIP = [0, 1, 3, 4];
interface SteJob { P: SteWall; hw: number; D: number; y1: number; S: readonly [number, number, number, number]; seed: number }
// One wall from its foot y0 up to y1. `turn` is 0 for the front, and `keep` is the height the front's middle stays free to, for the dock's name.
function steSheet(s: Batch, P: SteWall, hw: number, y0: number, y1: number, design: number, S: SteJob["S"], turn: number, keep: number, foot: number, o: number) {
  const [c, e, edge, frame] = S, H = y1 - y0, across = turn % 2 === 0, w = hw + o, skin = (a: number, b: number, col: number, d = o) => steRect(s, P, -w, w, a, b, d, col);
  const low = (u0: number, u1: number) => Math.max(foot, u1 > -5.3 && u0 < 5.3 ? keep : 0);
  if (design === 2) { const h = H / 3; skin(y0, y0 + h, e); skin(y0 + h, y0 + 2 * h, c); skin(y0 + 2 * h, y1, edge === STE_INK || edge === 0xe5aa32 ? e : edge); }
  else if (design === 0) { const m = y0 + H * 0.36; skin(y0, m, e); skin(m, y1, c); }
  else if (design === 3 && across) {
    const n = 2 * Math.max(2, Math.round(w / 1.75)), p = 2 * w / n;
    for (let i = 0; i < n; i++) { const a = -w + i * p, f = i % 2; s.quad(P(a, y0, f ? o + 0.3 : o), P(a + p, y0, f ? o : o + 0.3), P(a + p, y1, f ? o : o + 0.3), P(a, y1, f ? o + 0.3 : o), f ? e : c, -1); }
  } else if (design === 5 && across) { steRect(s, P, -w, -hw * 0.3, y0, y1, o, c); steRect(s, P, -hw * 0.3, w, y0, y1, o, e); if (turn && H > 4.6) { const n = Math.max(3, Math.round(hw / 2.4)), p = 2 * hw / n; for (let i = 0; i < n; i++) steRect(s, P, -hw + (i + 0.2) * p, -hw + (i + 0.8) * p, y1 - 2.1, y1 - 0.9, o + 0.03, STE_PANES[i % 3], STE_PANE); } }
  else skin(y0, y1, c);
  if (!across) {
    // An end wall has a simpler pattern of the same design.
    const d = o + 0.03, top = y1 - 0.5, n = Math.max(3, Math.round(hw / 2.6)), p = 2 * w / n;
    if (design === 1) { steFlatBar(s, P, -hw + 0.6, foot + 0.5, hw - 0.6, y1 - 0.7, 0.34, o + 0.12, frame); steFlatBar(s, P, -hw + 0.6, y1 - 0.7, hw - 0.6, foot + 0.5, 0.34, o + 0.16, frame); }
    else if (design === 0) for (let i = 0; i <= n; i++) { const u = -hw + 0.3 + (2 * hw - 0.6) * i / n; steRect(s, P, u - 0.2, u + 0.2, y0, y1 - 0.27, d, frame); }
    else if (design === 3) for (let i = 1; i < n; i += 2) steRect(s, P, -w + i * p, -w + (i + 1) * p, y0, y1 - 0.27, d, e);
    else if (design === 6) for (let i = 0; i < n; i++) { const a = i % 2 ? (y0 + y1) / 2 : y0; steRect(s, P, -w + i * p, -w + (i + 1) * p, a, i % 2 ? y1 - 0.27 : (y0 + y1) / 2, d, e); }
    else if (design === 7) steFace(s, P, [[-w, y0, d], [w, y0, d], [w, y0 + H * 0.78, d], [-w, y0 + H * 0.24, d]], STE_FRONT, e);
    else if (design === 4) { const q = Math.min(H * 0.8, hw * 0.6); [e, edge].forEach((col, i) => { const a = -hw * 0.5 + i * 2.6; steFace(s, P, [[a, y0 + 0.02, d], [a + 1.9, y0 + 0.02, d], [a + 1.9 + q, y1 - 0.27, d], [a + q, y1 - 0.27, d]], STE_FRONT, col); }); }
    else if (design === 5) { steRect(s, P, -w, w, y0, y0 + H * 0.4, d, e); if (H > 4.6) for (let i = 0; i < n; i++) steRect(s, P, -w + (i + 0.2) * p, -w + (i + 0.8) * p, top - 1.5, top - 0.4, d, STE_PANES[i % 3], STE_PANE); }
    return;
  }
  if (design === 1) {
    const U = [-hw + 0.3, -hw * 0.645, -hw * 0.29, hw * 0.29, hw * 0.645, hw - 0.3];
    U.forEach((u) => { const a = low(u - 0.2, u + 0.2); steBlock(s, P, u - 0.21, u + 0.21, a, y1 - 0.2, o, o + 0.42, frame, turn ? 13 : 45); });
    for (const i of [0, 1, 3, 4]) { const a = U[i] + 0.2, b = U[i + 1] - 0.2, l = low(a, b) + 0.25, h = y1 - 0.75; if (turn) { steFlatBar(s, P, a, l, b, h, 0.24, o + 0.12, frame); steFlatBar(s, P, a, h, b, l, 0.24, o + 0.16, frame); } else { steGirder(s, P, a, l, b, h, 0.24, o + 0.14, frame); steGirder(s, P, a, h, b, l, 0.24, o + 0.27, frame); } }
  } else if (design === 2) {
    // Portholes in the top band, on either side of the name.
    const r = Math.min(0.85, H / 6 - 0.12), y = y1 - H / 6 - 0.15, U = [-0.86, -0.64, -0.42, 0.42, 0.64, 0.86].map((f) => f * hw), ring = (u: number, q: number, d: number, col: number, tag: number) => steFace(s, P, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [u + q * Math.cos((i + 0.5) * Math.PI / 4), y + q * Math.sin((i + 0.5) * Math.PI / 4), o + d] as const), STE_FRONT, col, tag);
    for (const u of U) ring(u, r, 0.055, STE_PANES[1], STE_PANE);
    const fine = s.mark(); if (!turn) for (const u of U) ring(u, r * 1.28, 0.03, frame, -1);
    s.fineFrom(fine);
  } else if (design === 4) {
    // Three stripes that sweep up over one end of the front.
    [e, edge, frame].forEach((col, i) => { const a = Math.max(-hw + 0.6, Math.min(6, hw - 13)) + i * 2.6, q = Math.min(H * 0.8, 5.6, 2 * hw - 8.4); steFace(s, P, [[a, y0 + 0.02, o + 0.03], [a + 1.9, y0 + 0.02, o + 0.03], [a + 1.9 + q, y1 - 0.02, o + 0.03], [a + q, y1 - 0.02, o + 0.03]], STE_FRONT, col); });
  } else if (design === 7) {
    // The cut: a second sheet rises across the whole front, with a line of light along its edge on either side of the name.
    const at = (u: number) => y0 + H * (0.45 + 0.4 * u / w); steFace(s, P, [[-w, y0, o + 0.03], [w, y0, o + 0.03], [w, at(w), o + 0.03], [-w, at(-w), o + 0.03]], STE_FRONT, e);
    for (const [a, b] of [[-hw + 0.3, -5.9], [5.9, hw - 0.3]]) if (b - a > 1) steFlatBar(s, P, a, at(a), b, at(b), 0.24, o + 0.06, STE_LIGHT, STE_LAMP);
  } else if (design === 6) {
    // Enamel panels of the second colour, one high and one low.
    const n = Math.max(4, 2 * Math.round(hw / 3)), p = 2 * w / n, m = (y0 + y1) / 2;
    for (let i = 0; i < n; i++) { const a = -w + i * p, b = a + p, lo = i % 2 ? m : y0; if (lo >= low(a, b)) steRect(s, P, a, b, lo, lo + H / 2, o + 0.03, e); }
  }
}
// The board under the roof: it hides the parapet, and a strip of light runs under it on the front and the back of a design with no other light.
function steEaves(s: Batch, P: SteWall, hw: number, y1: number, c: number, lit: boolean, o: number) {
  const w = hw + o + 0.12; steBlock(s, P, -w, w, y1 - 0.26, y1 + 0.76, -0.42, o + 0.17, c, lit ? 51 : 19);
  if (lit) steRect(s, P, -hw + 0.4, hw - 0.4, y1 - 0.46, y1 - 0.29, o + 0.36, STE_LIGHT, STE_LAMP);
}
// A row of n stubby vents with cowls along a roof between u0 and u1, v m back.
function steVents(s: Batch, P: SteWall, u0: number, u1: number, v: number, y: number, n: number, S: SteJob["S"]) {
  for (let i = 0; i < n; i++) { const p = P(u0 + (u1 - u0) * (i + 0.5) / n, y, -v); s.tubeSeg(p[0], y + 1.25, p[2], 0.72, 2.5, S[i % 2 ? 0 : 2], 5); s.cone(p[0], y + 2.85, p[2], 1.2, 0.8, S[3], 5); }
}
// The roof of a design between u0 and u1, over the front D m of the building.
function steRoof(s: Batch, J: SteJob, design: number, u0: number, u1: number, D: number, back: number) {
  const { P, y1, S, seed } = J, [c, e, edge, frame] = S, W = u1 - u0, y = y1 + 0.05;
  if (design === 0) {
    const n = Math.max(2, Math.round(W / 8.8)), t = y1 + 2.5;
    for (let i = 0; i <= n; i++) {
      const u = u0 + 0.5 + (W - 1) * i / n, z = -back - 0.5;
      steBlock(s, P, u - 0.26, u + 0.26, y1 - 0.2, t, 0.11, 0.62, frame, 31); steBlock(s, P, u - 0.26, u + 0.26, y1 - 0.2, t, z, z + 0.5, frame, 31);
      steBlock(s, P, u - 0.2, u + 0.2, t - 0.62, t - 0.05, z + 0.3, 0.4, frame, 60);
    }
  } else if (design === 1) {
    const n = 2 * Math.max(2, Math.round(W / 9)), p = W / n, t = y1 + 2.7, b = y1 + 0.85;
    steGirder(s, P, u0, t, u1, t, 0.3, -0.12, frame);
    for (let i = 0; i < n; i++) steGirder(s, P, u0 + i * p + 0.12, i % 2 ? t : b, u0 + (i + 1) * p - 0.12, i % 2 ? b : t, 0.2, -0.12, frame, true);
    for (const u of [u0 + 0.16, u1 - 0.16]) steBlock(s, P, u - 0.15, u + 0.15, y1 + 0.5, t + 0.2, -0.3, 0.05, frame, 31);
  } else if (design === 2) {
    steLoft(s, P, [[y, 0.02], [y1 + 1.1, -0.34], [y1 + 1.95, 0.25], [y1 + 2.4137, 1.5], [y1 + 2.4137, D - 1.4], [y1 + 1.8, D - 0.3], [y, D]], u0, u1, (i) => i < 1 ? edge : i % 2 ? e : c, c);
  } else if (design === 3) {
    const n = Math.max(2, Math.round(W / 5.2)), p = W / n, b = y1 + 0.84, t = b + 1.9;
    for (let i = 0; i < n; i++) {
      const a = u0 + i * p, m = a + p / 2, z = a + p; steFace(s, P, [[a, b, 0.34], [z, b, 0.34], [m, t, 0.34]], STE_FRONT, i % 2 ? e : c); steFace(s, P, [[a, b, -D], [z, b, -D], [m, t, -D]], STE_BACK, c);
      steFace(s, P, [[a, b, 0.34], [m, t, 0.34], [m, t, -D], [a, b, -D]], [-1, 1, 0], c); steFace(s, P, [[z, b, 0.34], [m, t, 0.34], [m, t, -D], [z, b, -D]], [1, 1, 0], e);
    }
    steBlock(s, P, u0, u1, y1 + 0.5, b, -D, 0.34, edge, 47);
  } else if (design === 4) steVents(s, P, u0 + 1, u1 - 1, Math.min(D / 2, 3), y, Math.max(2, Math.min(6, Math.round(W / 6))), S);
  else if (design === 6) {
    // A thin slab, high at the front, over a band of panes.
    const f = y1 + 2.9, g = y1 + 1.0, L = 1.2, a = u0 - 0.5, b = u1 + 0.5, k = 0.24, n = Math.max(3, Math.round(W / 5)), slope = (f - g) / (D + L), in0 = f - slope * (L + 0.4);
    steFace(s, P, [[a, f, L], [b, f, L], [b, g, -D], [a, g, -D]], STE_TOP, frame); steFace(s, P, [[a, f - k, L], [b, f - k, L], [b, g - k, -D], [a, g - k, -D]], [0, -1, 0], edge);
    steRect(s, P, a, b, f - k, f, L, edge); steFace(s, P, [[a, g - k, -D], [b, g - k, -D], [b, g, -D], [a, g, -D]], STE_BACK, edge);
    for (const [u, q] of [[a, -1], [b, 1]]) steFace(s, P, [[u, f, L], [u, f - k, L], [u, g - k, -D], [u, g, -D]], [q, 0, 0], edge);
    for (let i = 0; i < n; i++) steRect(s, P, u0 + W * i / n + 0.12, u0 + W * (i + 1) / n - 0.12, y1 + 0.7, in0 - k + 0.03, -0.4, STE_PANES[(i + seed) % 3], (i + seed) % 5 === 2 ? -1 : STE_PANE);
    steBlock(s, P, u0, u1, y1, in0 - k + 0.03, -D + 0.3, -0.45, c, 1);
    for (const [u, q] of [[u0, -1], [u1, 1]]) steFace(s, P, [[u, y, -0.43], [u, in0 - k, -0.43], [u, g - k + 0.05, -D + 0.3], [u, y, -D + 0.3]], [q, 0, 0], c);
    steBlock(s, P, u0, u1, y, g - k + 0.05, -D + 0.3, -0.45, c, 2);
  } else if (design === 7) {
    // The crest: a wall that rises to one end, with a back and braces.
    const h = 3.4, q: [number, number][] = [[u0, y1 + 0.5], [u1, y1 + 0.5], [u1, y1 + 1], [u0, y1 + 0.8 + h]];
    steFace(s, P, q.map(([u, v]) => [u, v, 0.33] as const), STE_FRONT, e); steFace(s, P, q.map(([u, v]) => [u, v, -0.12] as const), STE_BACK, shade(e, 0.8));
    steFace(s, P, [[u0, y1 + 0.8 + h, 0.33], [u1, y1 + 1, 0.33], [u1, y1 + 1, -0.12], [u0, y1 + 0.8 + h, -0.12]], STE_TOP, edge); steBlock(s, P, u0, u1, y1 + 0.5, y1 + 0.8 + h, -0.12, 0.33, e, 4); steBlock(s, P, u0, u1, y1 + 0.5, y1 + 1, -0.12, 0.33, e, 8);
    const fine = s.mark(); for (const f of [0.12, 0.4]) { const u = u0 + W * f, t = y1 + 0.6 + h * (1 - f); steFace(s, P, [[u, t, -0.1], [u, y, -0.1], [u, y, -2.2]], [-1, 0, 0], frame); steFace(s, P, [[u + 0.06, t, -0.1], [u + 0.06, y, -0.1], [u + 0.06, y, -2.2]], [1, 0, 0], frame); }
    s.fineFrom(fine);
  }
}
// The stair tower stands at the front of the roof about u, 4.6 m wide, and its panes run down the wall to y0. The stair shows across them.
function steStair(s: Batch, J: SteJob, u: number, y0: number, o: number) {
  const { P, y1, S } = J, [c, , edge, frame] = S, h = 2.3, t = y1 + 5.2, f = o + 0.34;
  steBlock(s, P, u - h, u + h, y0, t, o, f, c, 45); steBlock(s, P, u - h, u + h, y1 - 0.2, t, -4.4, o, c, 14); steBlock(s, P, u - h - 0.35, u + h + 0.35, t, t + 0.3, -4.75, f + 0.35, edge, 63);
  steRect(s, P, u - 1.5, u + 1.5, y0 + 0.4, t - 0.3, f + 0.03, STE_PANES[0], STE_PANE);
  const Q = steTurnWall(P, u, h, -2.1); for (const R of Q) steRect(s, R, -1.5, 1.5, y1 + 1.2, t - 0.3, 0.03, STE_PANES[2], STE_PANE);
  const fine = s.mark(), n = Math.max(2, Math.round((t - y0 - 0.7) / 2.6)), q = (t - y0 - 0.7) / n; for (let i = 0; i < n; i++) steFlatBar(s, P, u + (i % 2 ? 1.45 : -1.45), y0 + 0.4 + i * q, u + (i % 2 ? -1.45 : 1.45), y0 + 0.4 + (i + 1) * q, 0.26, f + 0.06, frame);
  s.fineFrom(fine);
}
// The two side walls of a block h m to each side of u on a wall, their middles d m out.
const steTurnWall = (P: SteWall, u: number, h: number, d: number): SteWall[] => [(a, y, o) => P(u + h + o, y, d - a), (a, y, o) => P(u - h - o, y, d + a)];

const STE_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function steSide(t: Trim, k: number): [SteWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [steWallAt(x, z, STE_ANG[k], a), b, a * 2] : [steWallAt(x, z, STE_ANG[k], b), a, b * 2];
}
// (To a centimetre, since a file's numbers are rounded and a rule's are not.)
const steCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };
const steBareOf = (r: Recipe) => { const e = STE_BARE.find(([x, z]) => x === r.at?.[0] && z === r.at?.[1]); return { board: e?.[2] === 1, walls: e ? e.slice(3) : [] }; };
// The design and the colours go by the block's place in the grid, so that no two blocks side by side share either. The
// second of two warehouses on a block (`other`) has its own.
function steLookOf(r: Recipe, other = false): [design: number, S: SteJob["S"], seed: number] {
  const i = Math.round((r.at?.[0] ?? 0) / 60) + 80, j = Math.round((r.at?.[1] ?? 0) / 60) + 80; return [(i + 3 * j + (other ? 4 : 0)) % STE_DESIGNS, STE_SHEETS[(3 * i + 2 * j + (other ? 1 : 0)) % 7], i * 31 + j * 17];
}
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since a
// shop stands before it.
function steDock(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const [design, S, seed] = steLookOf(r), bare = steBareOf(r), y1 = t.top, o = 0.08, spot = DC.roofs[DC.roofs.length - 1], up = spot ? spot.top - y1 : 0, saw = up > 1.5 && up < 1.7, tall = !saw && t.high > y1 + 2.3;
  for (let k = 0; k < 4; k++) {
    // (Over the doors, their lamps and their canopy the front begins 6 m up, and its middle is the name's: facilities.ts dockSign. A mural's lamps end 7.6 m up.)
    const [P, hw] = steSide(t, k), turn = (k - t.front + 4) % 4, y0 = turn === 0 ? 6.02 : bare.walls.includes(k) ? 7.72 : CURB_H + 0.01;
    if (y1 - y0 > 0.8) steSheet(s, P, hw, y0, y1, design, S, turn, turn ? 0 : 7.75, Math.max(y0, 0.3), o);
    steEaves(s, P, hw, y1, S[2], turn % 2 === 0 && STE_STRIP.includes(design), o);
  }
  if (bare.board) return;
  const [P, hw, D] = steSide(t, t.front), J: SteJob = { P, hw, D, y1, S, seed }, e = tall ? 9.3 : 0, d = Math.min(D - 0.5, 7.8);
  // (A rooftop office stands at one end or the other, and tanks at the back. A roof with saw teeth takes a design that stands clear of them: buildWarehouse.)
  if (design === 5) { const u = (seed % 2 ? 1 : -1) * (hw - 2.7 - e); steStair(s, J, u, Math.abs(u) < 7.7 ? 7.8 : 6.1, o); if (!saw) steVents(s, P, u > 0 ? -hw + e + 1 : u + 4, u > 0 ? u - 4 : hw - e - 1, 3, y1 + 0.05, 3, S); return; }
  const k = saw && (design === 3 || design === 4 || design === 6) ? 1 : design; steRoof(s, J, k, -hw + (k === 7 || k === 1 ? 0 : e), hw - (k === 7 || k === 1 ? 0 : e), d, D);
}
// A grid block's warehouse: its walls over the dock doors' height, and the roof along its middle, over its vents.
function steWarehouse(s: Batch, r: Recipe, t: Trim) {
  const [design, S, seed] = steLookOf(r, t.x0 > 36), bare = steBareOf(r), y1 = t.top, o = 0.05;
  for (let k = 0; k < 4; k++) {
    // (A painted sign is on the wall `ghost`: districts.ts DRAW.warehouse.)
    const [P, hw] = steSide(t, k), y0 = bare.walls.includes(k) ? 7.72 : CURB_H + 5.03, long = steSide(t, 1)[1] >= steSide(t, 0)[1] ? 1 : 0;
    if (r.ghost !== k && y1 - y0 > 0.8) steSheet(s, P, hw, y0, y1, design, S, (k + long) % 2, 0, y0, o);
    steEaves(s, P, hw, y1, S[2], k % 2 === long && STE_STRIP.includes(design), o);
  }
  if (bare.board) return;
  const [P, hw, W] = steSide(t, 1), Q: SteWall = (u, y, d) => P(u, y, d - W / 2 + 3.4), b = hw - (r.extra === "tanks" ? 6.6 : 1.2), k = design === 1 || design === 4 || design === 5 || design === 7 ? 2 : design;
  if (design === 0) steRoof(s, { P, hw, D: W, y1, S, seed }, 0, -hw + (r.extra === "stack" ? 4 : 0), hw - (r.extra === "tanks" ? 6.6 : 0), W, W);
  else steRoof(s, { P: Q, hw, D: 6.8, y1, S, seed }, k, -hw + 1.2, b, 6.8, 6.8);
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and one of nine is a quad's corners,
// anticlockwise.
const steTile = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const STE_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a ladle of steel under its yoke, pouring
  [[0, 0.28, 0.24, 0.72, 0.24, 0.84, 0.64, 0.16, 0.64], [0, 0.2, 0.6, 0.5, 0.96, 0.08], [0, 0.8, 0.6, 0.5, 0.96, 0.08], [1, 0.16, 0.6, 0.06, 0.04, 0.12]],
  // a girder's end
  [steTile(0, 0.12, 0.1, 0.88, 0.3), steTile(0, 0.39, 0.3, 0.61, 0.7), steTile(0, 0.12, 0.7, 0.88, 0.9)],
  // a hammer
  [[1, 0.24, 0.04, 0.6, 0.66, 0.13], [0, 0.32, 0.9, 0.9, 0.56, 0.28]],
  // a star
  [[0, 0.5, 0.46, 0.63, 0.65, 0.5, 0.99, 0.37, 0.65], [1, 0.5, 0.46, 0.7, 0.42, 0.97, 0.65, 0.63, 0.65], [0, 0.5, 0.46, 0.5, 0.26, 0.79, 0.09, 0.7, 0.42], [1, 0.5, 0.46, 0.3, 0.42, 0.21, 0.09, 0.5, 0.26], [0, 0.5, 0.46, 0.37, 0.65, 0.03, 0.65, 0.3, 0.42]],
  // a gear
  [[0, 0.5, 0.02, 0.5, 0.98, 0.24], [0, 0.02, 0.5, 0.98, 0.5, 0.24], [0, 0.16, 0.16, 0.84, 0.84, 0.24], [0, 0.16, 0.84, 0.84, 0.16, 0.24], [2, 0.5, 0.34, 0.66, 0.5, 0.5, 0.66, 0.34, 0.5]],
  // a wheel with four spokes
  [[0, 0.5, 0.02, 0.98, 0.5, 0.5, 0.98, 0.02, 0.5], steTile(0, 0.16, 0.16, 0.84, 0.84), [2, 0.5, 0.18, 0.82, 0.5, 0.5, 0.82, 0.18, 0.5], [1, 0.5, 0.14, 0.5, 0.86, 0.1], [1, 0.14, 0.5, 0.86, 0.5, 0.1]],
  // a spanner
  [[0, 0.24, 0.24, 0.7, 0.7, 0.16], [0, 0.6, 0.72, 0.72, 0.98, 0.15], [0, 0.72, 0.6, 0.98, 0.72, 0.15], [0, 0.18, 0.04, 0.36, 0.22, 0.22, 0.36, 0.04, 0.18]],
  // a crane's hook
  [steTile(1, 0.36, 0.74, 0.64, 0.96), [0, 0.5, 0.74, 0.5, 0.52, 0.13], [0, 0.48, 0.56, 0.78, 0.36, 0.13], [0, 0.76, 0.4, 0.56, 0.1, 0.15], [0, 0.6, 0.12, 0.26, 0.2, 0.15], [0, 0.27, 0.16, 0.22, 0.42, 0.11]],
  // a cup, steaming
  [[0, 0.28, 0.12, 0.62, 0.12, 0.76, 0.6, 0.14, 0.6], [0, 0.7, 0.5, 0.95, 0.42, 0.1], [1, 0.34, 0.68, 0.34, 0.95, 0.09], [1, 0.56, 0.68, 0.56, 0.95, 0.09]],
  // a shoe
  [[0, 0.06, 0.2, 0.96, 0.2, 0.92, 0.38, 0.06, 0.46], [0, 0.06, 0.4, 0.5, 0.4, 0.4, 0.72, 0.04, 0.78], steTile(1, 0.05, 0.06, 0.3, 0.18), steTile(1, 0.52, 0.1, 0.96, 0.18)],
  // a key
  [[0, 0.28, 0.24, 0.54, 0.5, 0.28, 0.76, 0.02, 0.5], [2, 0.28, 0.39, 0.39, 0.5, 0.28, 0.61, 0.17, 0.5], [0, 0.48, 0.5, 0.97, 0.5, 0.12], [0, 0.88, 0.48, 0.88, 0.22, 0.13]],
  // a fish
  [[0, 0.36, 0.22, 0.72, 0.5, 0.36, 0.78, 0.02, 0.5], [1, 0.62, 0.5, 0.98, 0.22, 0.86, 0.5, 0.98, 0.78], [2, 0.2, 0.52, 0.28, 0.6, 0.08]],
];
const steBoardOf = (v: number) => STE_BOARDS[Math.floor(v / STE_SIGNS) % STE_BOARDS.length];
const stePaints = (c: number) => steDarkOne(c) ? [0xf6f0de, 0xe5aa32, c] : [0x2b3a44, 0xb83828, c];
// An emblem on a wall, h m square about (u, y).
function steEmblem(s: Batch, P: SteWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  STE_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) s.quad(P(X(e[1]), Y(e[2]), o), P(X(e[3]), Y(e[4]), o), P(X(e[5]), Y(e[6]), o), P(X(e[7]), Y(e[8]), o), c, STE_OWN);
    else steFlatBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, STE_OWN);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of a steFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type SteHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// An enamel panel in a bright steel rim: its ends are round, or two of its corners are cut, by its emblem. The emblem has a field of
// its own at one end or the middle, and raised bars stand beside it for the words.
const stePanel: SteHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: SteWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = steBoardOf(v), paints = stePaints(c), r = hash2(v, Math.round(a * 100), 3, 7), round = v % 2 === 0, ym = (y0 + y1) / 2;
  const m = r < 0.3 || e - a < h * 2.6 ? (a + e) / 2 : r < 0.65 ? a + h * 0.62 : e - h * 0.62, q = h * (round ? 0.32 : 0.36);
  const O = (g: number, d: number): SteP[] => (round ? [[a + q, y0 + g], [e - q, y0 + g], [e - g, y0 + q], [e - g, y1 - q], [e - q, y1 - g], [a + q, y1 - g], [a + g, y1 - q], [a + g, y0 + q]]
    : [[a + g, y0 + g], [e - q, y0 + g], [e - g, y0 + q], [e - g, y1 - g], [a + q, y1 - g], [a + g, y1 - q]]).map(([u, y]) => [u, y, d] as const);
  steFace(s, P, O(0, 0.0967), STE_FRONT, 0xc8d0d0); steFace(s, P, O(0.06, 0.1093), STE_FRONT, c, STE_OWN);
  const fine = s.mark(), R = O(0, 0);
  R.forEach(([u, y], i) => { const [g, f] = R[(i + 1) % R.length]; if (Math.abs(f - y) < 0.01 || Math.abs(g - u) < 0.01) s.quad(P(u, y, 0), P(g, f, 0), P(g, f, 0.0967), P(u, y, 0.0967), STE_STEEL, -1); });
  steEmblem(s, P, m, ym, h * 0.72, 0.1213, v % STE_SIGNS, paints);
  for (const [p, g] of [[a + h * 0.3, m - h * 0.5], [m + h * 0.5, e - h * 0.3]]) if (g - p > 0.7) {
    steRect(s, P, p, g, ym - h * 0.02, ym + h * 0.18, 0.1213, paints[0], STE_OWN); const l = (g - p) * (0.55 + hash2(v, 1, 9, 2) * 0.3), k = m > (p + g) / 2 ? p : g - l; steRect(s, P, k, k + l, ym - h * 0.24, ym - h * 0.13, 0.1213, paints[1], STE_OWN);
  }
  s.fineFrom(fine);
};
// A disc, a shield or an arrow of steel plate that hangs from a girder bracket, its emblem on both sides. Each outline is half its
// width by the height, from its foot up, and the emblem's middle and size.
const STE_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[0.21, 0], [0.5, 0.29], [0.5, 0.71], [0.21, 1]], y: 0.5, k: 0.64 },
  { at: [[0, 0], [0.36, 0.26], [0.47, 0.6], [0.47, 1]], y: 0.62, k: 0.56 },
  { at: [[0, 0], [0.52, 0.4], [0.33, 0.4], [0.33, 1]], y: 0.62, k: 0.52 },
];
const steHanger: SteHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0113, h = y1 - y0, c = steBoardOf(v), paints = stePaints(c), zm = -o - 0.16 - h * 0.52, H = STE_HANGERS[Math.floor(v / 5) % 3], y = y1 + 0.14, t = 0.045, side = (k: number): SteWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) for (let i = 0; i + 1 < H.at.length; i++) { const [p, q] = H.at[i], [g, f] = H.at[i + 1]; if (f > q) steFace(s, side(k), [[-p * h, y0 + q * h, 0], [p * h, y0 + q * h, 0], [g * h, y0 + f * h, 0], [-g * h, y0 + f * h, 0]].slice(p ? 0 : 1) as unknown as SteP[], STE_FRONT, c, STE_OWN); }
  const fine = s.mark(), rim = steDarkOne(c) ? 0xc8d0d0 : STE_INK, z1 = zm - h * 0.56;
  for (const k of [-1, 1]) { for (let i = 0; i + 1 < H.at.length; i++) { const [p, q] = H.at[i], [g, f] = H.at[i + 1]; steFace(s, side(1), [[k * p * h, y0 + q * h, 0], [k * p * h, y0 + q * h, -2 * t], [k * g * h, y0 + f * h, -2 * t], [k * g * h, y0 + f * h, 0]], [k * (f - q), p - g, 0], rim); } steEmblem(s, side(k), 0, y0 + H.y * h, h * H.k, 0.012, v % STE_SIGNS, paints); }
  // The bracket is a girder: its web stands on the sign's top, under a wide flange.
  s.boxFaces(11, x, y - 0.06, (z1 - o) / 2, 0.05, 0.18, -z1 - o, STE_INK); s.boxFaces(15, x, y + 0.05, (z1 - o) / 2 - 0.02, 0.15, 0.04, -z1 - o + 0.04, STE_INK);
  s.fineFrom(fine);
};
// A bulkhead lamp by a door: a round glass in a steel ring, under a hood.
const steBulkhead: SteHung = (s, w, a, _e, y0, _y1, o) => {
  const P: SteWall = (u, y, d) => [w / 2 - a - 0.0113 + u, y, -o - d], fine = s.mark(), at = (i: number, r: number, d: number): SteP => [-r * Math.cos((i + 0.5) * Math.PI / 3), y0 + r * 1.3 * Math.sin((i + 0.5) * Math.PI / 3), d];
  for (let i = 0; i < 6; i++) { const c = Math.cos((i + 1) * Math.PI / 3), n = Math.sin((i + 1) * Math.PI / 3); steFace(s, P, [at(i, 0.2, 0), at(i + 1, 0.2, 0), at(i + 1, 0.2, 0.1), at(i, 0.2, 0.1)], [-c, n, 0], STE_INK); steFace(s, P, [at(i, 0.2, 0.1), at(i + 1, 0.2, 0.1), at(i + 1, 0.12, 0.2), at(i, 0.12, 0.2)], [-c, n, 1], STE_LIGHT, STE_OWN); }
  steFace(s, P, [0, 1, 2, 3, 4, 5].map((i) => at(i, 0.12, 0.2)), STE_FRONT, STE_LIGHT, STE_OWN);
  for (const n of [1, -1]) steFace(s, P, [[-0.24, y0 + 0.31, 0], [0.24, y0 + 0.31, 0], [0.2, y0 + 0.25, 0.3], [-0.2, y0 + 0.25, 0.3]], [0, n, 0], STE_INK);
  s.fineFrom(fine);
};
const STE_HUNG: readonly (SteHung | null)[] = [null, stePanel, steHanger, steBulkhead];

// ---- the streetlight -------------------------------------------------------------------------------------
// A tapered steel post painted sea green, whose cobra arm bends out to a flat head over the road.
const STE_POST = 0x3f8a7c;
function steLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const y = CURB_H, l = Math.hypot(hx - x, hz - z), px = (hx - x) / l, pz = (hz - z) / l, P: SteWall = (u, q, d) => [x + px * u + pz * d, q, z + pz * u - px * d];
  // (u runs out over the road. The post is a frustum of four sides, and the arm a flat box bent once.)
  const post = (y0: number, r0: number, y1: number, r1: number, c: number) => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = a + Math.PI / 2, g = (v: number) => Math.SQRT2 * Math.cos(v + Math.PI / 4), f = (v: number) => Math.SQRT2 * Math.sin(v + Math.PI / 4); steFace(s, P, [[r0 * g(a), y0, r0 * f(a)], [r0 * g(b), y0, r0 * f(b)], [r1 * g(b), y1, r1 * f(b)], [r1 * g(a), y1, r1 * f(a)]], [g(a) + g(b), 0, f(a) + f(b)], c); } };
  post(y, 0.13, 7.3, 0.06, STE_POST);
  steGirder(s, P, 0, 7.2, l * 0.42, 7.92, 0.1, 0, STE_POST);
  const a = l - 0.42, b = l + 0.34;
  steFace(s, P, [[a, 7.76, 0.15], [b, 7.66, 0.2], [b, 7.66, -0.2], [a, 7.76, -0.15]], [0, -1, 0], STE_LIGHT, STE_LAMP); steFace(s, P, [[a, 7.98, 0.1], [b, 7.8, 0.14], [b, 7.8, -0.14], [a, 7.98, -0.1]], STE_TOP, STE_POST);
  const fine = s.mark();
  steGirder(s, P, l * 0.4, 7.905, a + 0.05, 7.87, 0.09, 0, STE_POST);
  for (const k of [-1, 1]) steFace(s, P, [[a, 7.76, k * 0.15], [b, 7.66, k * 0.2], [b, 7.8, k * 0.14], [a, 7.98, k * 0.1]], [0, 0, k], STE_POST);
  steFace(s, P, [[b, 7.66, 0.2], [b, 7.66, -0.2], [b, 7.8, -0.14], [b, 7.8, 0.14]], [1, 0, 0], STE_POST);
  post(y, 0.2, y + 0.7, 0.17, 0xe5aa32);
  s.fineFrom(fine);
}

const steListed = (plan: CityPlan) => [...plan.contents!.streets.values()].flatMap((l) => l.filter((r) => r.k === "steCrane"));

export const STE_DRESS: CityDress = {
  draws: { steCrane: steFoot, 
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    steFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); STE_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  trim: {
    dock(r, _g, s, _rnd, t) { steDock(s, r, steCm(t)); },
    warehouse(r, _g, s, _rnd, t) { steWarehouse(s, r, steCm(t)); },
  },
  lamp: steLamp,
  markReach: 700,
  marksFog: true,
  marks: (plan) => steListed(plan).map((r) => ({
    name: "tower crane", at: r.at!,
    draw: (b) => steMast(b, r.h as number),
    lights: (b) => steMastLights(b, r.h as number),
  })),
  movers: (plan) => {
    const C = steListed(plan).map((r) => ({ r, ground: plan.ground.at(r.at![0], r.at![1]) }));
    return [{
      n: C.length, reach: 650, draw: steJib,
      pose(t, i, p) {
        const { r, ground } = C[i];
        p.x = r.at![0]; p.z = r.at![1]; p.y = ground + (r.h as number) + 0.25;
        p.yaw = r.at![2] + Math.PI / 2 + t * (Math.PI * 2 / 240) + i * (Math.PI * 2 / 3);
      },
    }];
  },
};
