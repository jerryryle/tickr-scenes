// Building types: the brick houses of the wynds and the matched stone front of the Esplanade, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md).
// It also draws the houses that stand on the crag's slopes (contents.ts kind `hillHouse`), which are wynd houses with their extra storey on the downhill side.
// They are drawn with the kit in streetferry.ts, in its frame, and the shared pieces in streetraven.ts.
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Batch } from "./geom.ts";
import type { Recipe } from "./contents.ts";
import type { Rect } from "./shapes.ts";
import type { Rand } from "./rng.ts";
import type { SbDraw, SbFace } from "./streetblocks.ts";
import type { FykKit, FykLine, FykSkin } from "./streetferry.ts";
import { shade } from "./colour.ts";
import { BAY } from "./facade.ts";
import { hash2 } from "./rng.ts";
import { SB_G, SB_SASH, sbBar, sbFlat, sbPic, sbPt, sbQ, sbWall, sbWoodDoor } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { FYK_TEXEL, fykBox, fykDoor, fykDormer, fykFace, fykHip, fykKeep, fykMass, fykRoof, fykShop, fykSkinQ, fykStart } from "./streetferry.ts";
import { rvnInk, rvnRoof, rvnStack, rvnStart, rvnWall } from "./streetraven.ts";
import { houseEnd, houseGable } from "./kit/house.ts";
import { KIT_LIGHT, kitFine } from "./kit/kit.ts";

// ---- windows and doors ---------------------------------------------------------------------------------
const RVY_RUBBED = 0xa65f4a;   // (the soft red brick that was rubbed to shape for the arch over a window)
// A sash window on a face with its middle at t, under a flat arch of colour `arch` and over a pale sill. A `blind` one is bricked up and keeps both.
function rvyWin(K: FykKit, G: SbFace, t: number, w: number, u: number, v: number, c: number, o: { blind?: boolean; arch?: number; sill?: number } = {}) {
  const a = t - w / 2, z = t + w / 2;
  if (o.blind) sbQ(G, a, z, 0.03, u, v, shade(c, 1.2)); else sbPic(G, a, z, 0.03, u, v, SB_SASH, c, K.cell++);
  kitFine(K, () => { sbQ(G, a - 0.1, z + 0.1, 0.055, u - 0.13, u, o.sill ?? K.trim); if (o.arch !== undefined) sbQ(G, a - 0.12, z + 0.12, 0.02, v, v + 0.22, o.arch); });
}
// The middles of the windows' columns: the door stands in one of them, and they lie evenly about the middle of the front.
function rvyCols(K: FykKit): number[] {
  const { w, pd } = K, across = 2 * pd - w;
  if (across < 1.2) { const e = Math.min(2.1, w / 2 - 0.85); return [w / 2 - e, w / 2, w / 2 + e]; }
  const n = Math.max(1, Math.round(across / 2.05)), out = Array.from({ length: n + 1 }, (_, i) => w - pd + across * i / n), s = across / n;
  return w - pd - s > 0.7 ? [w - pd - s, ...out, pd + s] : out;
}
// Those of a column of windows `half` m wide each way that stand clear of the entrance.
const rvyClear = (K: FykKit, cols: readonly number[], half: number) => { const k = fykKeep(K, 0.12); return cols.filter((t) => t + half < k.a || t - half > k.z); };
// A strip of glass over the door up to y, which shows the hall's lamp after dark.
const rvyLight = (K: FykKit, y: number) => { if (K.E) sbPic(K.F, K.pd - K.E.half, K.pd + K.E.half, 0.035, K.E.top + 0.02, y, KIT_LIGHT, 0xffffff, K.cell++); };

// ---- the wynds -----------------------------------------------------------------------------------------
// A wynd house. Its model sets its door case, its dormer and whether pale bands mark its floors. One house in five has bricked a window up, which is its owner's own doing.
const rvyWynd: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 3.15, fh: 2.8 }), { w, d, wall, trim } = K, fl = b.floors, top = K.h1 + (fl - 1) * K.fh - 0.35, cols = rvyCols(K), ww = 0.84, banded = K.Mi(1, 3) === 0;
  fykMass(K, 0, w, 0, d, SB_G, top, wall, { levels: Array.from({ length: fl - 1 }, (_, i) => K.h1 + i * K.fh), fr: "." });
  const blind = rnd() < 0.2 ? 1 + Math.floor(rnd() * (fl - 1)) : 0, which = Math.floor(rnd() * cols.length);
  for (let f = 0; f < fl; f++) {
    const y = f ? K.h1 + (f - 1) * K.fh : SB_G, u = y + (f ? 0.72 : 0.95), v = u + (f === fl - 1 ? 1.2 : 1.62);
    for (const [i, t] of (f ? cols : rvyClear(K, cols, ww / 2)).entries()) rvyWin(K, K.F, t, ww, u, v, wall, { arch: RVY_RUBBED, blind: blind === f && f > 0 && i === which });
  }
  if (banded) for (let f = 1; f < fl; f++) sbBar(K.F, 0, w, K.h1 + (f - 1) * K.fh - 0.02, K.h1 + (f - 1) * K.fh + 0.16, 0.06, trim, 0, "ft");
  sbBar(K.F, 0, w, top - 0.3, top - 0.02, 0.24, trim, 0, "feu");
  const rise = Math.min(4.6, d * 0.43), slope = rise / (d / 2);
  rvnRoof(K, top, rise, { eave: 0.3, stacks: [true, K.Mi(2, 3) === 0], pots: 3 });
  if (K.Mi(3, 5) < 2) { const n = 0.95, y = top + n * slope + 0.05, h = 1.3; fykDormer(K, cols.length % 2 ? w / 2 : (cols[0] + cols[cols.length - 1]) / 2, 1.25, n, Math.min(d / 2, n + (h + 0.5) / slope), y, h, { c: shade(K.roof, 0.86), roof: K.roof, edge: trim, rise: 0.45 }); }
  rvyCase(K, K.Mi(4, 2) ? "pilasters" : "hood");
};
// The front door in a painted case: thin pilasters under a plain lintel, or a flat hood on two brackets.
function rvyCase(K: FykKit, kind: "pilasters" | "hood") {
  const E = K.E, c = K.trim; fykDoor(K, { hood: !E, wood: c }); if (!E) return;
  const yh = E.top + 0.4, h = E.half + 0.1; rvyLight(K, yh);
  if (kind === "pilasters") { for (const k of [-1, 1]) { const q = K.pd + k * (h + 0.1); fykBox(K, q - 0.1, q + 0.1, -0.09, 0, E.sill, yh, c, "flr"); } fykBox(K, K.pd - h - 0.28, K.pd + h + 0.28, -0.17, 0, yh, yh + 0.26, c, "flrtu"); }
  else { fykBox(K, K.pd - h - 0.2, K.pd + h + 0.2, -0.34, 0, yh, yh + 0.13, c, "flrtu"); kitFine(K, () => { for (const k of [-1, 1]) fykBox(K, K.pd + k * h - 0.06, K.pd + k * h + 0.06, -0.24, 0, yh - 0.34, yh, c, "flru"); }); }
}

// ---- the Esplanade -------------------------------------------------------------------------------------
// Heights of the one matched front, the same whatever the lot, the model or the entrance: its first and second floors, the foot of its cornice, and the head of its parapet.
const RVY_ESP = { first: SB_G + 3.65, second: SB_G + 7, cornice: SB_G + 9.6, parapet: SB_G + 10.5 };
// A half round of glass over the door, with its rays: the "fan".
function rvyFan(K: FykKit, p: number, y: number, r: number) {
  const N = 6, at = (i: number, q: number, o: number) => { const f = i * Math.PI / N, [x, z] = sbPt(K.F, p - Math.cos(f) * q, o); return [x, y + Math.sin(f) * q, z] as const; }, [ox, oz] = sbPt(K.F, 0, 0), [hx, hz] = sbPt(K.F, 0, 1), out = [hx - ox, 0, hz - oz] as [number, number, number];
  const disc = (q: number, o: number, c: number, raw: boolean) => { const m = sbPt(K.F, p, o); for (let i = 0; i < N; i++) K.s.tri(m[0], y, m[1], ...at(i, q, o), ...at(i + 1, q, o), c, out, raw); };
  disc(r + 0.2, 0.03, K.trim, false); K.s.aux.set(K.cell++ + FYK_TEXEL[0], FYK_TEXEL[1], FYK_TEXEL[2]); disc(r, 0.05, 0xffffff, true); K.s.aux.set(0, 0, -1);
  kitFine(K, () => { for (let i = 1; i < N; i++) { const f = i * Math.PI / N, c = Math.cos(f) * r, e = Math.sin(f) * r, m = sbPt(K.F, p, 0.065), a = sbPt(K.F, p - c - e * 0.05, 0.065), z = sbPt(K.F, p - c + e * 0.05, 0.065); K.s.tri(m[0], y, m[1], a[0], y + e - c * 0.05, a[1], z[0], y + e + c * 0.05, z[1], K.trim, out); } });
}
// A course of stone along the whole of a face, `out` before it from y0 to y1, and `back` in from it. It runs from line to line of the lot, so that it goes on unbroken into the next house's, and round a corner.
function rvyCourse(G: SbFace, L: number, y0: number, y1: number, out: number, c: number, back = 0) {
  const a = G.c0 ? -out : 0, z = G.c1 ? L + out : L;
  sbQ(G, a, z, out, y0, y1, c); if (back < 0) sbFlat(G, a, z, back, out, y1, shade(c, 1.05));
  const m = G.s.mark(); if (back >= 0) sbFlat(G, a, z, 0, out, y1, shade(c, 1.05)); sbFlat(G, a, z, 0, out, y0, shade(c, 0.75), -1);
  for (const [t, h] of [[a, -1], [z, 1]] as const) sbWall(G, t, back, t, out, h, 0, y0, y1, c); if (back < 0) sbWall(G, a, back, z, back, 0, -1, y0, y1, shade(c, 0.85)); G.s.fineFrom(m);
}
const rvyEsplanade: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd), H = RVY_ESP, { w, d, wall, trim, F, E } = K, cols = rvyCols(K), low = shade(wall, 0.92), corner = b.flank.includes("street");
  K.line = trim;
  fykMass(K, 0, w, 0, d, SB_G, H.cornice, wall, { levels: [H.first, H.second], fr: ".", sd: "." });
  const face = (G: SbFace, L: number, at: readonly number[], front: boolean) => {
    const ground = front ? rvyClear(K, at, 0.5) : at, shop = front && b.shop > 0, holes = [...(front ? [fykKeep(K, 0.02)] : []), ...ground.map((t) => ({ a: t - 0.62, z: t + 0.62, u: SB_G + 0.7, v: SB_G + 2.95, k: "" }))];
    // (The ground floor is cut in deep level joints, which only show near by. From afar it is a tone darker.)
    if (!shop) {
      for (const [a, z] of front ? [[0, K.q0 - 0.02], [K.q1 + 0.02, L]] : [[0, L]]) if (z - a > 0.1) sbQ(G, a, z, 0.012, SB_G, H.first, low);
      if (front) sbQ(G, K.q0 - 0.02, K.q1 + 0.02, 0.012, K.ky, H.first, low);
      kitFine(K, () => { for (let i = 1; i < 6; i++) { const y = SB_G + i * 0.6; let left: [number, number][] = [[0, L]]; for (const h of holes) if (h.u < y && h.v > y) left = left.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]])); for (const [a, z] of left) if (z - a > 0.12) sbQ(G, a, z, 0.024, y - 0.035, y + 0.035, shade(low, 0.72)); } });
      for (const t of ground) rvyWin(K, G, t, 1, SB_G + 0.95, SB_G + 2.85, low, { sill: trim });
    }
    for (const t of at) { rvyWin(K, G, t, 1, H.first + 0.5, H.first + 2.75, wall, { sill: trim }); rvyWin(K, G, t, 0.92, H.second + 0.65, H.second + 1.95, wall, { sill: trim }); }
    kitFine(K, () => { for (const t of at) sbBar(G, t - 0.72, t + 0.72, H.first + 2.85, H.first + 3.0, 0.14, trim, 0, "fetu"); });   // (a small ledge over each tall window)
    rvyCourse(G, L, H.first - 0.16, H.first + 0.14, 0.1, trim); rvyCourse(G, L, H.cornice - 0.1, H.cornice + 0.16, 0.22, shade(trim, 0.86)); rvyCourse(G, L, H.cornice + 0.16, H.cornice + 0.42, 0.5, trim, -0.1);
    rvyCourse(G, L, H.cornice + 0.42, H.parapet, 0.02, wall, -0.25); rvyCourse(G, L, H.parapet, H.parapet + 0.13, 0.08, trim, -0.3);
  };
  face(F, w, cols, true);
  for (const e of [0, 1] as const) if (K.ends[e] === "street") { const n = Math.max(2, Math.round(d / 2.6)); face(houseEnd(K, e), d, Array.from({ length: n }, (_, i) => d * (i + 0.5) / n), false); }
  if (b.shop) rvyShop(K);
  // (On a corner the roof is hipped, so that the parapet hides it on both streets.)
  if (corner) { sbFlat(F, 0, w, -d, 0, H.cornice + 0.3, shade(K.roof, 0.8)); fykHip(K, [K.ends[0] === "street" ? 0.5 : 0, K.ends[1] === "street" ? w - 0.5 : w, 0.5, d], H.cornice + 0.2, 1.7, 0, K.roof, K.roof); [0, 1].forEach((e) => { if (K.ends[e] !== "street") rvnStack(K, e ? w - 0.66 : 0.06, d * 0.5, H.cornice + 1.3, { h: 1.6 }); }); }
  else rvnRoof(K, H.cornice + 0.1, 1.8, { n0: 0.28, eave: 0 });
  fykDoor(K, { hood: !E, head: 2, stone: trim, wood: trim }); if (E) rvyFan(K, K.pd, E.top, E.half + 0.1);
};
// A shop in the ground floor of the Esplanade: small panes in a dark painted frame under a plain board. It keeps the stone's lines.
function rvyShop(K: FykKit) {
  const F = K.F, c = K.hue, y1 = SB_G + 2.75, y2 = SB_G + 3.25;
  for (const [a, z] of [[0.4, K.q0 - 0.18], [K.q1 + 0.18, K.w - 0.4]]) if (z - a > 0.9) {
    sbQ(F, a, z, 0.02, SB_G, y2, c); fykShop(K, F, a + 0.12, z - 0.12, SB_G, y1, { at: 0.02, bay: 1.9, c, base: shade(c, 0.8), stall: 0.6, old: true });
    fykBox(K, a - 0.06, z + 0.06, -0.14, 0, y2, y2 + 0.1, c, "ftu"); kitFine(K, () => sbQ(F, a + 0.25, z - 0.25, 0.034, y1 + 0.2, y1 + 0.3, 0xd8bc78));
  }
}

// ---- the crag's slopes -----------------------------------------------------------------------------------
const RVY_H = 2.75, RVY_CRAG = 0x8d8578;   // (m a storey, and the crag's own stone: city.ts HILL_STONE)
const RVY_WALLS = [0x7d5148, 0xcabfa6, 0x9a9080];   // (brown brick, limewash, and crag stone: the few houses that are not plum)
const RVY_OLD_TILE = [0x7a4a3a, 0x6b4438];
// A house on a slope, as recipe R has it, on b in the recipe's frame: its floor stands `plinth` over the foot of its foundation, its front (b.z0) looks downhill, its own door is
// at the back on that floor, and a foundation as tall as a storey has a second door at its foot in front. Paths lead to both (tools/housepaths.ts hpDoor), so where they stand is fixed.
// Its design comes from where it stands: a pair of narrow houses, one with its gable to the view beside a lower wing, or a wide one on a foundation of crag stone.
export function rvyHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) {
  const at = R.at ?? [b.x0, b.z0, 0], h = (k: number) => hash2(Math.round(at[0] * 10), Math.round(at[1] * 10), k, 0x5a7e), I = rvnInk("wyndhouse"), of = (l: readonly number[], k: number) => l[Math.floor(h(k) * l.length)];
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = Math.max(2, R.floors as number), bays = Math.max(1, Math.round(w / BAY)), side = (Math.floor(bays / 2) + 0.5) / bays, walk = P >= 2.7, shape = h(7) < 0.42 ? 0 : h(7) < 0.72 ? 1 : 2;
  const wall = h(8) < 0.7 ? of(I.walls, 3) : of(RVY_WALLS, 3), trim = of(I.trims, 4), roof = h(9) < 0.16 || (shape === 2 && h(9) < 0.4) ? of(RVY_OLD_TILE, 6) : of(I.roofs, 6);
  // (The kit draws in a block's frame, which this turns into the recipe's: shapes.ts frontPt.)
  const B: Building = { side: 0, a0: b.x0 - 9, a1: b.x1 - 9, n0: b.z0 - 18, d, type: "wyndhouse", year: 1691 + Math.floor(h(1) * 140), floors: fl, model: Math.floor(h(2) * 1000), mat: "brick", wall, trim, accent: of(I.accents, 5), roof, door: b.x1 - 9 - w * side, flank: ["gap", "gap"], shop: 0, done: [] };
  const K = fykStart(B, s, rnd); Object.assign(K, { b: { ...B, n0: 1 }, room: 0.8, rear: d, win: SB_SASH, F: { ...K.F, low: 0.8, high: 0.86 } });
  // (K mirrors the front so that its door is in the farther half, and the back door stands at the other side.)
  const up = K.left ? w * side : w * (1 - side), cols = Array.from({ length: bays }, (_, i) => w * (i + 0.5) / bays), dc = Math.floor(K.pd / w * bays), T = P + fl * RVY_H - 0.25, blind = h(10) < 0.2 ? Math.floor(h(11) * bays * fl) : -1, stone = shape === 2 || h(12) < 0.45;
  rvyFoot(K, P, stone ? RVY_CRAG : shade(wall, 0.92), stone ? "stone" : "brick");
  const rows = (cs: readonly number[], n0: number, n: number, ww: number) => { for (let f = 0; f < n; f++) for (const i of cs) rvyWin(K, { ...K.F, n: K.F.n + n0 }, cols[i], ww, P + f * RVY_H + 0.7, P + f * RVY_H + (f === n - 1 ? 2 : 2.25), wall, { arch: RVY_RUBBED, blind: blind === f * bays + i }); };
  const body = (p0: number, p1: number, n0: number, n1: number, n: number, y: number) => fykMass(K, p0, p1, n0, n1, P, y, wall, { levels: Array.from({ length: n - 1 }, (_, i) => P + (i + 1) * RVY_H), fr: ".", k: "brick" });
  const all = cols.map((_, i) => i), cut = bays === 4 ? 2 : bays - 1, q = w * cut / bays, line = (n0: number, n1: number, y: number, rise: number): FykLine => [[n0, y], [(n0 + n1) / 2, y + rise], [n1, y]], over = (L: FykLine, p0: number, p1: number) => fykRoof(K, "P", L, p0, p1, { e0: 0.25, e1: 0.12, fo: 0, bo: 0, end: wall, k: "slate", c: roof, edge: shade(roof, 0.8), lines: "none", th: 0.12 });
  const eave = (p0: number, p1: number, n0: number, y: number) => sbBar({ ...K.F, n: K.F.n + n0 }, p0, p1, y - 0.26, y - 0.02, 0.18, trim, 0, "fu");
  if (shape === 0) {   // a pair of wynd houses, the narrower a storey lower where they are tall
    const n2 = fl > 2 ? fl - 1 : fl, T2 = P + n2 * RVY_H - 0.25, L = line(0.1, d, T, d * 0.42), L2 = line(0.1, d, T2, d * 0.42);
    body(0.1, q, 0.1, d, fl, T); body(q, w - 0.1, 0.1, d, n2, T2); rows(all.slice(0, cut), 0.1, fl, 0.92); rows(all.slice(cut), 0.1, n2, 0.92);
    over(L, 0.1, q); over(L2, q, w - 0.1); eave(0.1, q, 0.1, T); eave(q, w - 0.1, 0.1, T2);
    rvnWall(K, 0.1, 0.4, L, wall); rvnWall(K, q - 0.15, q + 0.15, L, wall); rvnWall(K, w - 0.4, w - 0.1, L2, wall);
    rvnStack(K, q - 0.3, d / 2, T + d * 0.42, { pots: 4 }); rvnStack(K, fl > 2 ? w - 0.72 : 0.12, d / 2, (fl > 2 ? T2 : T) + d * 0.42, { pots: 2 });
  } else if (shape === 1) {   // a gable to the view, and a lower wing set back from it
    const n2 = fl - 1, T2 = P + n2 * RVY_H - 0.2, rise = q * 0.56, L = line(1.3, d - 0.4, T2, 2.9);
    body(0.1, q, 0.1, d, fl, T); body(q, w - 0.1, 1.3, d - 0.4, n2, T2); rows(all.slice(0, cut), 0.1, fl, 0.92); rows(all.slice(cut), 1.3, n2, 0.92);
    fykRoof(K, "N", houseGable(0.1, q, T, rise), 0.1, d, { fo: 0.2, bo: 0.1, e0: 0.2, e1: 0.2, end: wall, k: "slate", c: roof, edge: trim, lines: "none", th: 0.2 });
    over(L, q - 1.1, w - 0.1); eave(q, w - 0.1, 1.3, T2); rvyWin(K, { ...K.F, n: K.F.n + 0.1 }, (0.1 + q) / 2, 0.8, T + 0.45, T + 1.6, wall, { arch: RVY_RUBBED });
    rvnStack(K, w - 0.72, (d + 0.9) / 2, T2 + 2.9, { pots: 3 }); rvnStack(K, (0.1 + q) / 2 - 0.3, d * 0.68, T + rise, { pots: 2, h: 1 });
  } else {   // a wide house with a chimney at each end
    const L = line(0.1, d, T, d * 0.38);
    body(0.1, w - 0.1, 0.1, d, fl, T); rows(all, 0.1, fl, 1.05); over(L, 0.1, w - 0.1); eave(0.1, w - 0.1, 0.1, T);
    for (const p of [0.12, w - 0.72]) rvnStack(K, p, d / 2, T + d * 0.38, { pots: 3 });
  }
  // The door at the foot of the foundation, with the lower storey's windows beside it.
  if (walk) { rvyWay(K, K.F, K.pd, 0); for (const i of all) if (i !== dc) rvyWin(K, K.F, cols[i], 0.8, P - 1.95, P - 0.75, stone ? RVY_CRAG : wall, {}); }
  const back = fykFace(K, w, d, 0, d); rvyWay(K, back, w - up, P);
  kitFine(K, () => { for (const i of all) if (Math.abs(cols[i] - up) > 1.3 && (shape !== 1 || i < cut)) rvyWin(K, back, w - cols[i], 0.92, P + 0.7, P + 2.2, wall); });
}
// The foundation of a house on a slope has four walls up to its floor and a ledge at their head, which the walls over it stand in from. The ledge is thinner than a pixel
// from the street, so it is dark enough to look like the wall round it under the light from above. A paler one broke up into dashes.
function rvyFoot(K: FykKit, P: number, c: number, k: FykSkin) {
  const { w, d, F } = K; fykSkinQ(F, 0, w, 0, 0, P, c, k); for (const e of [0, 1] as const) fykSkinQ(houseEnd(K, e), 0, d, 0, 0, P, shade(c, 0.93), k);
  fykSkinQ(fykFace(K, w, d, 0, d), 0, w, -0.02, 0, P - 0.02, shade(c, 0.9), k); sbFlat(F, 0, w, -d, 0, P, shade(c, 0.62));
}
// The door at the end of a path, in a pale case under a lintel.
function rvyWay(K: FykKit, G: SbFace, t: number, y: number) {
  sbPic(G, t - 0.52, t + 0.52, 0.05, y, y + 2.2, sbWoodDoor(K.Mi(9, 4)), K.hue);
  kitFine(K, () => { sbQ(G, t - 0.7, t + 0.7, 0.03, y, y + 2.36, K.trim); sbBar(G, t - 0.85, t + 0.85, y + 2.36, y + 2.5, 0.3, K.trim, 0, "fetu"); });
}

// (A door flush with the front, or up one step, or a little way in: what fits before a front that stands 0.4 m back.)
const RVY_WYND: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.stoop, 3, 1], w: 4 }];
export const RAVENWYND_TYPES: Record<string, BuildingType> = {
  wyndhouse: { draw: rvyWynd, years: [1691, 1840], width: [4.4, 6.6], depth: [7.5, 11], floors: [3, 4], mats: ["brick"], entries: RVY_WYND },
  esplanadefront: { draw: rvyEsplanade, years: [1764, 1818], width: [5, 8.4], depth: [9, 13], floors: [3, 3], mats: ["stone"], shop: "may", entries: [{ e: [ENTRY.flush, 3], w: 1 }] },
};
