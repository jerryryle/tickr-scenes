// Storybrook's brook (docs/histories/storybrook.md): a strip of blue paper laid from block to block down
// the east side of the town.
//
// It runs through a block along its middle lines, where the rows already leave a gap at the middle of
// each side, so nothing falling with a half can strike it. It lies flat on the panel, cut at both middle
// lines, and each quarter's share turns with its own half, as the lawn does. A block's part of it is
// named by the sides it joins, "brook-ns" running straight and "brook-ne" turning.
//
// It goes under each street it meets, and a paper bridge rail stands at the street's edge on a red tab
// of its own (popup-street.ts), as the trees and lamps do.
import type { PpBlockRef, PpCards } from "./popup-cards.ts";
import { PP_TAB, ppFlapAngle } from "./popup-cards.ts";
import { KG_TG, KG_UP, kgCut, kgDisc, kgHalf, kgJ } from "./popup-collage.ts";
import type { KgP2, KgV3 } from "./popup-collage.ts";
import { KG } from "./popup-palette.ts";
import { KG_TABS } from "./popup-street.ts";
import { CURB_H } from "../grid.ts";
import type { Batch } from "../geom.ts";

export type PtBrook = "brook-ns" | "brook-ew" | "brook-ne" | "brook-nw" | "brook-se" | "brook-sw";
export const PT_BROOK_BAND: Record<PtBrook, number> = { "brook-ns": 5.4, "brook-ew": 5.4, "brook-ne": 5.4, "brook-nw": 5.4, "brook-se": 5.4, "brook-sw": 5.4 };
// Whether block centre piece `centre` is a brook that leaves the block by `side`.
export const ptBrookBy = (centre: string | null, side: "n" | "e" | "s" | "w") => !!centre && centre.startsWith("brook-") && centre.slice(6).includes(side);
// m: the half widths of its bank and its water, and how far its middle wanders from the middle line.
const PT_BANK = 4.1, PT_WATER = 3.0, PT_WANDER = 0.9;
const PT_BROOK_SIDE: Record<string, KgP2> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

// The brook on block B, `half` from its middle to its edge: its bank, its water and the crayon waves on
// it, and a rail at each street it goes under.
export function ptBrook(c: PpCards, B: PpBlockRef, kind: PtBrook, half: number, r: () => number) {
  const [P, Q] = [...kind.slice(6)].map((k) => PT_BROOK_SIDE[k]), n = 14, h = half - 0.16, wob = kgJ(r, 1) > 0 ? 1 : -1;
  // (Its middle: a line from side to side, or a bend between two sides that touch, wandering between
  // them and dead on the middle line at either end, so that it meets the next block's.)
  const mid = (t: number): KgP2 => {
    const w = wob * PT_WANDER * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t);
    if (P[0] === -Q[0] && P[1] === -Q[1]) return [P[0] * h * (1 - 2 * t) - P[1] * w, P[1] * h * (1 - 2 * t) + P[0] * w];
    const k = 0.55, a = (1 - t) ** 3 + 3 * (1 - t) ** 2 * t * (1 - k), b = t ** 3 + 3 * t ** 2 * (1 - t) * (1 - k);
    return [(P[0] * a + Q[0] * b) * h, (P[1] * a + Q[1] * b) * h];
  };
  const pts = Array.from({ length: n + 1 }, (_, i) => mid(i / n));
  const across = pts.map((_, i): KgP2 => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return i === 0 ? [-P[1], P[0]].map((v) => -v) : i === n ? [-Q[1], Q[0]] : [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  // (The two edges are cut by hand: each point strays a little, but those at the block's sides.)
  const edges = (w: number, j: number) => [-1, 1].map((s) => pts.map((p, i): KgP2 => { const d = s * (w + (i && i < n ? kgJ(r, j) : 0)); return [p[0] + across[i][0] * d, p[1] + across[i][1] * d]; }));
  const layers: [KgP2[][], number, number][] = [];
  // (The banks lie beside the water, in its own plane and with its edges, a centimetre over the lawn's print.
  // Sheets laid closer over one another than that show through each other from across the block.)
  const [bankL, bankR] = edges(PT_BANK, 0.22), [waterL, waterR] = edges(PT_WATER, 0.18);
  const strip = (L: KgP2[], R: KgP2[], col: number) => { layers.push([pts.slice(1).map((_, i) => [L[i], R[i], R[i + 1], L[i + 1]]), 0, col]); };
  strip(bankL, waterL, KG.lime); strip(waterL, waterR, KG.blue); strip(waterR, bankR, KG.lime);
  // (Waves: short pale strips lying along the water, and a few stepping stones where there is room.)
  const waves: KgP2[][] = [];
  for (let i = 1; i < n; i += 2) {
    const [ax, az] = across[i], p = pts[i], o = kgJ(r, 1.0), x = p[0] + ax * o, z = p[1] + az * o, L = 0.7 + r() * 0.5;
    waves.push([[x - az * L, z + ax * L], [x - az * L + ax * 0.24, z + ax * L + az * 0.24], [x + az * L + ax * 0.24, z - ax * L + az * 0.24], [x + az * L, z - ax * L]]);
  }
  layers.push([waves, 0.01, KG.sky]);
  if (r() < 0.4) { const i = 4 + Math.floor(r() * 6); layers.push([[-1.3, -0.4, 0.5, 1.4].map((d) => kgDisc(r, pts[i][0] + across[i][0] * d, pts[i][1] + across[i][1] * d, 0.36, 7, 0.1)), 0.02, KG.white]); }
  for (const qx of [-1, 1]) for (const qz of [-1, 1]) {
    c.piece({ block: B, mech: ["flat", "flat"] });
    for (const [polys, y, col] of layers) for (const p of polys) kgCut(c.b, [B.x, B.y0 + y - 0.005, B.z], [1, 0, 0], [0, 0, -1], kgHalf(kgHalf(p.map(([x, z]) => [x, -z]), 0, qx), 0, -qz, 1), 0.01, col, -1, false, true);
  }
  for (const [sx, sz] of [P, Q]) ptBridgeRail(c, B.x + sx * (half + 0.2), B.z + sz * (half + 0.2), sx, sz, r);
}
// A bridge's rail at (x, z) on the pavement's inner edge, facing the street (nx, nz): a hump-backed card
// with a round arch cut in its foot, lying down towards the street, and its red tab.
function ptBridgeRail(c: PpCards, x: number, z: number, nx: number, nz: number, r: () => number) {
  const y = CURB_H, slot = KG_TABS.tab ? KG_TABS.tab(x, z)[1] : c.blocks.add(true, x, z), U: KgV3 = [nz, 0, -nx], axis = Math.atan2(-U[2], U[0]);
  c.piece({ block: { x, z, y0: y, slot }, mech: ["extra", "extra"] });
  c.flap({ x, y, z, axis, fold: ppFlapAngle(axis, [0, 1, 0], [nx, 0, nz]), kind: PP_TAB });
  const w = 3.6, top = Array.from({ length: 9 }, (_, i): KgP2 => { const u = 1 - i / 4; return [u * w, 0.75 + 0.75 * Math.cos(u * Math.PI / 2) + kgJ(r, 0.03)]; });
  const arch = Array.from({ length: 9 }, (_, i): KgP2 => { const a = Math.PI - i * Math.PI / 8; return [1.9 * Math.cos(a), 0.02 + 0.85 * Math.sin(a)]; });
  kgCut(c.b, [x, y, z], U, KG_UP, [[-w, 0.02], ...arch, [w, 0.02], ...top], 0.1, KG.orange);
  kgCut(c.b, [x + nx * 0.09, y, z + nz * 0.09], U, KG_UP, [[2.5, 0.05], [3.0, 0.05], [3.0, 0.6], [2.5, 0.6]], KG_TG, KG.red);
  c.flap(null);
}

// Where the brook comes into the town and leaves it: it runs along x = `x`, and the town is between `n` and `s`.
export const PT_BROOK_LINE = { x: 639, n: -720, s: 678 };
// The brook's share of a 12 m cell of the outskirts (popup-build.ts ppOutskirtCell), a strip of bank and
// water that wanders east of its line and back as it goes from the town.
export function ptBrookCell(g: Batch, x: number, z: number, wx: number, wz: number) {
  const L = PT_BROOK_LINE;
  if (Math.abs(wx - L.x - 3) > 6 || (wz > L.n && wz < L.s)) return;
  const mid = (Z: number) => L.x + 3 * (1 - Math.cos((Z < 0 ? L.n - Z : Z - L.s) / 11)) - wx + x + 6;
  for (let i = 0; i < 4; i++) {
    const Z0 = i * 3, a = mid(wz - 6 + Z0), b = mid(wz - 3 + Z0);
    for (const [l, r, col] of [[-PT_BANK, -PT_WATER, KG.lime], [-PT_WATER, PT_WATER, KG.blue], [PT_WATER, PT_BANK, KG.lime]]) {
      g.tri(a + l, -0.06, z + Z0, b + r, -0.06, z + Z0 + 3, a + r, -0.06, z + Z0, col); g.tri(a + l, -0.06, z + Z0, b + l, -0.06, z + Z0 + 3, b + r, -0.06, z + Z0 + 3, col);
    }
  }
}
