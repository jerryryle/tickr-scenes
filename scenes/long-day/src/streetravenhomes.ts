// Building types: the homes: the terraces from stucco to bay windows, the villas, and the blocks of flats, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts,
// in the kit's frame: p along the front with the door in the farther half, n in from the front wall's line (less than 0 in the front garden) and y up. These types fill most of the town, so each is one idea on a plain wall.
// The storeys of a type have the same heights in every model and with every entrance, so that two rows side by side share their lines.
import type { BuildingType } from "./streetbuild.ts";
import type { SbDraw } from "./streetblocks.ts";
import type { FykKit, FykP, FykPath } from "./streetferry.ts";
import { shade } from "./colour.ts";
import { SB_G, SB_LOW, sbFlat, sbQ, sbRound, sbWall } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { fykBox, fykCurve, fykDoor, fykFace, fykFit, fykKeep, fykLamp, fykLid, fykMass, fykPane, fykPipe, fykRoof, fykShop, fykSolid, fykTaper } from "./streetferry.ts";
import { rvnRoof, rvnStack, rvnStart } from "./streetraven.ts";
import { houseEnd, houseGable, houseLess, houseOut, houseQuad, houseTop, houseTri } from "./kit/house.ts";
import { kitFine } from "./kit/kit.ts";

// ---- what several types share --------------------------------------------------------------------------
const RVH_IRON = 0x23292b, RVH_HEDGE = [0x3c5a30, 0x46633a, 0x34512f], RVH_BLUE = 0x3b3836;
const RVH_YELLOW = [0xb89c66, 0xac905c, 0xbfa572], RVH_RED = [0x9c5a40, 0x8f4e3a, 0x9a4a38];
// The kit with this town's paint: dark iron, and pale window frames and trim.
function rvhKit(...a: Parameters<typeof rvnStart>): FykKit { const K = rvnStart(...a); K.iron = RVH_IRON; K.line = K.frame = K.white; return K; }
// The brick of the date: yellow until 1875 and red after it. A wall that is the date's colour already stays as it is.
function rvhBrick(K: FykKit) { const late = K.b.year >= 1875, yellow = (K.wall >> 8 & 255) > (K.wall >> 16 & 255) * 0.72; if (yellow === late) K.wall = late ? RVH_RED[K.Mi(80, 3)] : RVH_YELLOW[K.Mi(80, 3)]; return late; }
// A flat band on the front and on an end that is a front too, clear of the entrance.
function rvhBelt(K: FykKit, y0: number, y1: number, c: number, p0 = 0, p1 = K.w) {
  for (const [a, z] of houseLess(p0, p1, [fykKeep(K, 0.04)], y0, y1)) sbQ(K.F, a, z, 0.022, y0, y1, c); for (const e of [0, 1] as const) if (K.ends[e] === "street") sbQ(houseEnd(K, e), 0, K.d, 0.022, y0, y1, shade(c, 0.95));
}
// The same round a bay's path.
const rvhWrap = (K: FykKit, P: FykPath, y0: number, y1: number, c: number) => { for (let i = 0; i + 1 < P.length; i++) { const G = fykFace(K, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (G.L > 0.05) sbQ(G, 0, G.L, 0.022, y0, y1, shade(c, i === 1 ? 1 : 0.94)); } };
// A canted bay over p0..p1 that stands `out` before the front from y0 to y1, inside what the lot and the pavement allow. It returns its path.
function rvhBay(K: FykKit, p0: number, p1: number, out: number, y0: number, y1: number, c: number, o: { lv?: readonly number[]; rise?: number; lid?: boolean; plain?: boolean; from?: number } = {}): FykPath {
  const nw = o.from ?? 0, m = (p0 + p1) / 2, n = Math.max(nw - out, houseOut(K, y0, -9) + 0.05), cut = Math.min((p1 - p0) * 0.24, Math.max(0.3, (nw - n) * 0.8)), P = fykFit(K, [[p0, nw], [p0 + cut, n], [p1 - cut, n], [p1, nw]], y0);
  fykCurve(K, P, y0, y1, c, { levels: o.lv ?? [], fr: "w", k: o.plain ? "plain" : undefined });
  if (y0 > 1) fykTaper(K, [p0 + 0.3, p1 - 0.3, nw - 0.05, nw], y0 - 0.5, [p0, p1, n, nw], y0, shade(c, 0.86), { parts: "flr" });   // (an oriel's corbel)
  if (o.lid !== false) fykLid(K, P, [m, nw], y1, [[1, 0], [0.3, o.rise ?? 0.6]], K.roof, { e: 0.12, edge: K.white, th: 0.14 }); return P;
}
// A window between two points of the front, storey floor to sill `u` up and `h` tall.
const rvhWin = (K: FykKit, m: number, w: number, u: number, h: number, k = "w") => { if (m - w / 2 > 0.12 && m + w / 2 < K.w - 0.12) fykPane(K, K.F, 0, { a: m - w / 2, z: m + w / 2, u, v: u + h, k }, K.wall); };
// The middles of a front's window bays, `n` of them, one over the door.
function rvhCols(K: FykKit, n: number): number[] {
  const { w, pd } = K; if (pd < w * 0.62) { const s = Math.min(w * 0.31, w - pd - 0.8); return n < 3 && w < 5.6 ? [pd - w * 0.36, pd].filter((p) => p > 0.6) : [pd - s, pd, pd + s]; }
  const a = Math.max(1, Math.min(1.5, w - pd)); return Array.from({ length: n }, (_, i) => a + (pd - a) * i / (n - 1));
}
// The wall at the back of the pavement, `h` tall, with a pier either side of the gate and, with `rail`, iron railings on it. A hedge may grow behind it. It is left out where the garden is too shallow.
function rvhGarden(K: FykKit, h: number, o: { c?: number; rail?: number; pier?: number; pw?: number; hedge?: number } = {}) {
  const { b, w, F } = K, n = -(b.n0 - 0.068), c = o.c ?? K.wall, pw = o.pw ?? 0.3, steps = K.E ? K.E.out : 0; if (b.n0 < 1.1 || b.n0 - steps < 0.05) return;
  const g = K.lane + 0.06, y = SB_G + h, side = (a: number, z: number) => {
    if (z - a < 0.15) return; sbQ(F, a, z, -n, SB_G, y, c); sbFlat(F, a, z, -n - 0.24, -n, y, K.white); kitFine(K, () => sbWall(F, a, -n - 0.24, z, -n - 0.24, 0, -1, SB_G, y, shade(c, 0.9)));
    if (o.rail) { const r = y + o.rail; sbQ(F, a, z, -n - 0.1, r - 0.07, r, RVH_IRON); kitFine(K, () => { const m = sbRound((z - a) / 0.42, 2, 12); for (let i = 1; i < m; i++) { const t = a + (z - a) * i / m; sbQ(F, t - 0.022, t + 0.022, -n - 0.1, y, r + 0.08, RVH_IRON); } }); }
    if (o.hedge !== undefined && z - a > 1) fykBox(K, a + 0.15, z - 0.1, n + 0.3, n + 0.85, SB_G, y + 0.45, o.hedge, "ftlrb", shade(o.hedge, 1.2));
  };
  if (!o.pier) { side(0, K.pd - g); side(K.pd + g, w); return; } side(0, K.pd - g - pw); side(K.pd + g + pw, w);
  for (const [a, z] of [[K.pd - g - pw, K.pd - g], [K.pd + g, K.pd + g + pw]]) if (a > 0 && z < w) { const t = SB_G + o.pier; fykBox(K, a, z, n - 0.02, n + pw - 0.02, SB_G, t, c, "flr"); fykBox(K, a - 0.05, z + 0.05, n - 0.05, n + pw + 0.03, t, t + 0.14, K.white, "f"); kitFine(K, () => { fykBox(K, a, z, n - 0.02, n + pw - 0.02, SB_G, t, c, "b"); fykBox(K, a - 0.05, z + 0.05, n - 0.05, n + pw + 0.03, t, t + 0.14, K.white, "lrtb"); }); }
}

// A small shop's ground floor up to h1: panes of plate glass in a painted timber frame under a plain fascia, which turn the corner on to a second front. Some shops have a striped canvas awning over the fascia, high enough to walk under.
function rvhShop(K: FykKit, awning = true) {
  const { b, w, h1, F } = K, c = b.accent, y = h1 - 0.62, turn = Math.min(4, K.d * 0.4), H = [fykKeep(K, 0.1)], o = { bay: 1.9, c, base: shade(c, 0.8), stall: 0.5, old: true } as const;
  fykShop(K, F, 0.28, w - 0.28, SB_G, y, { ...o, H, at: 0.02 }); for (const p of [0.02, w - 0.28]) if (p + 0.26 < K.q0 || p > K.q1) fykBox(K, p, p + 0.26, -0.12, 0, SB_G, y, c, "flr");
  const E = K.E, g = K.lane, v = (E ? E.top : K.ky - 0.5) + (E?.kind === ENTRY.recess ? 0.22 : 0.42); for (const [p, q] of [[K.q0 - 0.1, K.pd - g], [K.pd + g, K.q1 + 0.1]]) sbQ(F, Math.max(0.02, p), Math.min(w - 0.02, q), 0.014, SB_G, y, c); if (y - v > 0.05) sbQ(F, K.pd - g, K.pd + g, 0.014, v, y, c);
  fykBox(K, 0, w, -0.16, 0, y, h1 - 0.1, c, "flru"); fykBox(K, 0, w, -0.28, 0, h1 - 0.1, h1 + 0.04, K.white, "flrtu");
  for (const e of [0, 1] as const) if (K.ends[e] === "street") { const S = houseEnd(K, e); fykShop(K, S, 0.2, turn, SB_G, y, { ...o, at: 0.02 }); sbQ(S, 0, turn + 0.2, 0.04, y, h1, c); sbQ(S, turn, turn + 0.2, 0.04, SB_G, y, c); }
  if (awning && K.Mi(70, 5) < 2) { const lo = Math.max(SB_LOW + 0.1, h1 - 0.15), out = Math.min(1.1, b.n0 + 0.7), a = 0.3, z = w - 0.3, n = sbRound((z - a) / 0.6, 7, 13), hue = [0x8c2f2a, 0x2f5a44, 0x2c4468][K.Mi(71, 3)];
    for (let i = 0; i < n; i++) { const p = a + (z - a) * i / n, q = a + (z - a) * (i + 1) / n, k = i % 2 ? 0xeee6d2 : hue; for (const h of [1, -1]) houseQuad(K, [p, -out, lo - h * -0.012], [q, -out, lo - h * -0.012], [q, 0, lo + 0.5 - h * -0.012], [p, 0, lo + 0.5 - h * -0.012], [0, -h * 0.4, h], h > 0 ? k : shade(k, 0.7)); } }
}

// ---- stuccoterrace -------------------------------------------------------------------------------------
// A cream front whose balcony, cornice and parapet run on from house to house, so that a row reads as one long palace. Tall windows open on the balcony. Some builders put a tent of striped lead over it.
const rvhStucco: SbDraw = (b, _g, s, rnd) => {
  const K = rvhKit(b, s, rnd, { gh: 3.75, fh: 3.15 }), { w, d, h1 } = K, y2 = h1 + K.fh, top = y2 + 2.45, cols = rvhCols(K, w > 6.3 ? 3 : 2), tent = K.Mi(1, 3) === 0, pale = shade(K.wall, 1.04);
  K.skin = "plain"; fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: 3, sd: "w.w/w.w/w.w", levels: [h1, y2] });
  for (const p of cols) { if (p < K.q0 - 0.6 || p > K.q1 + 0.6) rvhWin(K, p, 1.05, SB_G + 1, 1.95); rvhWin(K, p, 1.1, h1 + 0.28, 2.3, "t"); rvhWin(K, p, 1, y2 + 0.62, 1.35); }
  // The balcony stands clear over the porch.
  const y = h1 + 0.16, out = Math.min(0.75, b.n0 + 0.8); fykBox(K, 0, w, -out, 0, y - 0.16, y, K.white, "ftu", shade(K.white, 0.9)); kitFine(K, () => fykBox(K, 0, w, -out, 0, y - 0.16, y, K.white, "lr"));
  const e0 = K.ends[0] === "party" ? 0 : 0.06, e1 = w - (K.ends[1] === "party" ? 0 : 0.06), r = -out + 0.05; const bars = (h: number) => { for (const [u, v] of [[0.88, 0.97], [0.42, 0.5]]) houseQuad(K, [e0, r, y + u], [e1, r, y + u], [e1, r, y + v], [e0, r, y + v], [0, h, 0], RVH_IRON); }; bars(-1); kitFine(K, () => bars(1));
  kitFine(K, () => { const m = sbRound(w / 0.5, 6, 14); for (let i = 0; i < m; i++) { const p = e0 + (e1 - e0) * (i + 0.5) / m; houseQuad(K, [p - 0.02, r, y], [p + 0.02, r, y], [p + 0.02, r, y + 0.9], [p - 0.02, r, y + 0.9], [0, -1, 0], RVH_IRON); } for (const [p, k] of [[e0, 0], [e1, 1]] as const) if (K.ends[k] !== "party") fykBox(K, p - 0.02, p + 0.02, r, 0, y + 0.88, y + 0.97, RVH_IRON, "lrt"); });
  if (tent) { const g = [0x5f7f74, 0x6b7478][K.Mi(2, 2)], L = [[-out - 0.05, y + 2.36], [0, y + 2.82]] as const; fykRoof(K, "P", L, 0, w, { fo: 0, bo: 0, e0: 0, e1: -0.01, c: g, edge: K.white, end: null, th: 0.05, lines: "none" }); kitFine(K, () => { for (const p of [0.12, w * 0.5, w - 0.12]) fykBox(K, p - 0.03, p + 0.03, r - 0.02, r + 0.04, y, y + 2.38, RVH_IRON, "flr"); }); }
  // The cornice and the parapet that hides the roof.
  fykBox(K, 0, w, -Math.min(0.38, b.n0 + 0.6), 0, top - 0.05, top + 0.2, K.white, "ftu", shade(K.white, 0.95)); fykBox(K, 0, w, 0, 0.25, top + 0.2, top + 0.85, pale, "fltr", K.white); kitFine(K, () => { fykBox(K, 0, w, -Math.min(0.38, b.n0 + 0.6), 0, top - 0.05, top + 0.2, K.white, "lr"); fykBox(K, 0, w, 0, 0.25, top + 0.2, top + 0.85, pale, "b"); });
  rvnRoof(K, top + 0.1, Math.min(1.9, d * 0.18), { n0: 0.25, eave: 0, stacks: [true, b.flank[1] !== "party"], pots: 5 });
  kitFine(K, () => { for (const y0 of [1.05, 1.95, 2.85]) for (const [a, z] of houseLess(0, w, [fykKeep(K, 0.1), ...cols.map((p) => ({ a: p - 0.6, z: p + 0.6, u: SB_G + 0.95, v: SB_G + 3, k: "" }))], y0, y0 + 0.05)) sbQ(K.F, a, z, 0.012, y0, y0 + 0.05, shade(K.wall, 0.84)); });
  // The door: a pair of round columns under the porch's flat roof, or painted pilasters where there is no garden.
  fykDoor(K, { head: 1, wood: K.white, stone: 0xcfc8b6 }); const E = K.E;
  if (E && E.kind === ENTRY.porch) kitFine(K, () => { for (const k of [-1, 1]) fykPipe(K, K.pd + k * (E.lane + 0.18), -(E.way!.land - 0.11), E.sill, E.top + 0.3, 0.165, K.white, 6); });
  if (b.n0 - (E?.out ?? 0) > 0.05) rvhGarden(K, 0.22, { c: K.white, rail: 0.85 });
};

// ---- backtoback ----------------------------------------------------------------------------------------
// The poorest house in the town: a door, a small window beside it and one above, in sooty brick with nothing on it.
const rvhBack: SbDraw = (b, _g, s, rnd) => {
  const K = rvhKit(b, s, rnd, { gh: 3.05, fh: 2.45 }), { w, d, h1 } = K, top = h1 + K.fh, wall = shade(K.wall, 0.94 + 0.08 * K.M(1)), soot = shade(wall, 0.72), m = Math.max(0.95, K.q0 * 0.48); K.wall = wall; K.frame = shade(K.white, 0.84);
  fykMass(K, 0, w, 0, d, SB_G, top, wall, { rows: 2, levels: [h1], sd: "s" }); if (K.q0 > 1.15) rvhWin(K, m, Math.min(0.92, K.q0 - 0.4), SB_G + 1.05, 1.15); rvhWin(K, m, 0.86, h1 + 0.75, 1.05);
  // (The window tax bricked up a few of the bedrooms' windows.)
  if (w > 4.7 && K.Mi(2, 3)) { if (K.Mi(3, 3)) rvhWin(K, Math.min(K.pd, w - 0.8), 0.8, h1 + 0.75, 1.05); else sbQ(K.F, K.pd - 0.4, K.pd + 0.4, 0.022, h1 + 0.75, h1 + 1.8, soot); }
  // Soot lies under the eaves and damp at the foot.
  rvhBelt(K, top - 0.3, top, soot); rvhBelt(K, SB_G, SB_G + 0.4, soot);
  rvnRoof(K, top, Math.min(2, d * 0.32), { pots: 2, eave: 0.12 }); fykDoor(K, { hood: false, wood: K.frame, stone: 0x8f897c });
};

// ---- yardterrace ---------------------------------------------------------------------------------------
// The town's common house and, with a shop below, its common shop: a pale canted bay on a plain brick front, a dwarf wall with railings, and a chimney on the wall between each two houses. Its bay is one storey tall, or two, or two under a gable of its own (from 1880).
const rvhYard: SbDraw = (b, _g, s, rnd) => {
  const K = rvhKit(b, s, rnd, { gh: b.shop ? 3.95 : 3.4, fh: 2.85 }), { w, d, h1, fh } = K, f = b.floors, late = rvhBrick(K), top = h1 + (f - 1) * fh + 0.3, pick = K.Mi(1, 3), tall = pick > 0, gable = pick === 2 && b.year >= 1880, stone = shade(K.white, late ? 0.98 : 0.92);
  const z = K.q0 - 0.3, bw = Math.min(2.7, z - 0.3), m = z - bw < 0.9 ? z - bw / 2 : (z + 0.3) / 2, bay = bw > 1.5 && b.n0 > 0.35 && !b.shop, y1 = tall ? h1 + fh - 0.12 : h1 - 0.1;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, levels: f > 2 ? [h1, h1 + fh] : [h1], sd: b.shop ? "..w/w..w" : "w..w" });
  if (b.shop) rvhShop(K); else if (bay) rvhBay(K, m - bw / 2, m + bw / 2, 0.85, SB_G, y1, stone, { lv: tall ? [h1] : [], rise: tall && f === 2 ? 0.24 : 0.55, lid: !(gable && f === 2), plain: true }); else rvhWin(K, z / 2, Math.min(1.5, z - 0.5), SB_G + 0.95, 1.85);
  if (gable && bay && f === 2) { const g = bw / 2 + 0.12; fykRoof(K, "N", houseGable(m - g, m + g, y1, 1.75), houseOut(K, y1, -0.85), d * 0.32, { fo: 0.12, bo: 0, e0: 0.1, e1: 0.1, th: 0.14, end: stone, back: false, lines: "none" }); }
  if (b.shop) for (let i = 1; i < f; i++) { const n = sbRound(w / 2.5, 2, 4); for (let j = 0; j < n; j++) rvhWin(K, w * (j + 0.5) / n, 1.05, h1 + (i - 1) * fh + 0.75, 1.65); }
  else for (let i = 1; i < f; i++) { const y = h1 + (i - 1) * fh + 0.75; if (!bay || !tall || i > 1) { if (w > 5.6) for (const k of [-1, 1]) rvhWin(K, m + k * 0.72, 0.95, y, 1.6); else rvhWin(K, m, 1.15, y, 1.6); } rvhWin(K, Math.min(K.pd, w - 0.75), 0.95, y, 1.6); }
  // Red and black stripes in the yellow brick, or white bands in the red.
  const cut = (y0: number, y1b: number, c: number) => rvhBelt(K, y0, y1b, c); for (let i = 1; i < f; i++) { const y = h1 + (i - 1) * fh; if (late) cut(y + 0.36, y + 0.56, stone); else { cut(y + 0.42, y + 0.56, 0x8f4434); cut(y + 0.2, y + 0.32, RVH_BLUE); } }
  if (!late) cut(top - 0.3, top - 0.12, 0x8f4434); else cut(top - 0.2, top - 0.02, stone);
  rvnRoof(K, top, Math.min(3.1, d * 0.3), { stacks: [true, b.flank[1] !== "party"] });
  if (b.shop) fykDoor(K, { hood: false, wood: b.accent, wall: b.accent }); else { fykDoor(K, { head: 2, stone: 0xb4ad9d }); rvhGarden(K, 0.5, { rail: 0.62, pier: 1.15 }); }
};

// ---- villa ---------------------------------------------------------------------------------------------
// A house alone in its garden, behind a wall with gate piers and a hedge. A gabled wing comes forward beside the door, or a gable stands at each side of it where the door is in the middle, or a square tower with a steep cap rises over the door.
const rvhVilla: SbDraw = (b, _g, s, rnd) => {
  const K = rvhKit(b, s, rnd, { gh: 3.6, fh: 3.05 }), { w, d, h1, fh, pd } = K, f = b.floors, late = b.mat === "brick" && rvhBrick(K), wall = K.wall, stone = shade(K.white, 0.95), l = 0.45, r = w - 0.45, room = Math.min(1.1, Math.max(0, b.n0 - 1.6));
  const attic = f > 2, eave = h1 + fh + (attic ? 1 : 0.25), lv = [h1], twin = pd < w * 0.6 && w > 10, tower = !twin && K.Mi(1, 2) === 0, roof = { lines: "none", th: 0.16, edge: K.white } as const;
  // (The third storey is the rooms in the gables.)
  const range = Math.min(d * 0.36, 3.6); fykMass(K, l, r, 0, d, SB_G, eave, wall, { rows: 2, levels: lv }); fykRoof(K, "P", houseGable(0, d, eave, range), l, r, { ...roof, fo: 0.3, bo: 0.3, e0: 0.35, e1: 0.2 });
  const wing = (a: number, z: number, out: number, bay: boolean) => {
    const m = (a + z) / 2, g = z - a, rise = Math.min(g * 0.72, range + 0.6 + (attic ? 0.8 : 0)); fykMass(K, a, z, -out, d * 0.5, SB_G, eave, wall, { parts: "flr", rows: 2, levels: lv, fr: bay ? "./." : g > 3.4 ? "ww/ww" : "p/p" });
    if (bay) { rvhBay(K, m - Math.min(1.5, g * 0.36), m + Math.min(1.5, g * 0.36), 0.85, SB_G, h1 - 0.1, stone, { from: -out, plain: true, rise: 0.4 }); fykPane(K, K.F, out, { a: m - 0.8, z: m + 0.8, u: h1 + 0.65, v: h1 + 2.35, k: "p" }, wall); }
    fykRoof(K, "N", houseGable(a, z, eave, rise), -out, d * 0.5, { ...roof, fo: 0.4, bo: 0, e0: 0.3, e1: 0.3, th: 0.24, end: wall, back: false, wins: rise > 2.2 ? [{ a: m - 0.45, z: m + 0.45, u: eave + 0.35, v: eave + (attic ? 1.75 : 1.35), k: "a" }] : [] });
    sbQ(K.F, a, z, out + 0.022, h1 + 0.1, h1 + 0.3, late || b.mat === "stone" ? stone : 0x8f4434); kitFine(K, () => fykPipe(K, m, -out - 0.3, eave + rise, eave + rise + 0.9, 0.05, K.white, 3));
  };
  if (twin) { const g = Math.min(4.6, Math.max(2.8, K.q0 - 0.5 - l)); wing(l, l + g, room, true); wing(Math.max(r - g, K.q1 + 0.5), r, room, w > 12); rvhWin(K, pd, 1.2, h1 + 0.65, 1.7); }
  else {
    const z = Math.min(K.q0 - 0.45, l + w * 0.5); wing(l, z, room, true);
    if (tower) { const a = Math.max(z + 0.12, pd - 1.55), e = Math.min(r - 0.02, pd + 1.55), t = eave + 2.5, m = (a + e) / 2; fykMass(K, a, e, 0, Math.min(3.1, d * 0.4), eave - 0.4, t, wall, { rows: 1 }); fykPane(K, K.F, 0, { a: m - 0.6, z: m + 0.6, u: eave + 0.75, v: eave + 2.1, k: "a" }, wall); fykBox(K, a - 0.18, e + 0.18, -0.18, Math.min(3.1, d * 0.4) + 0.18, t, t + 0.2, K.white, "flrbu"); const q = Math.min(3.1, d * 0.4) / 2; fykTaper(K, [a - 0.18, e + 0.18, -0.18, q * 2 + 0.18], t + 0.2, [m - 0.05, m + 0.05, q - 0.05, q + 0.05], t + 3, K.roof); }
    rvhWin(K, pd, 1.05, h1 + 0.65, 1.7); if (r - K.q1 > 1.6) for (const y of [SB_G + 1, h1 + 0.65]) rvhWin(K, (r + K.q1) / 2 + 0.1, 1.05, y, 1.75);
  }
  for (const [p, n] of [[l + 0.1, d * 0.62], [r - 0.7, d * 0.5]]) rvnStack(K, p, n, eave + range * (n > d * 0.6 ? 0.76 : 1), { h: 1.5, pots: 3 });
  fykDoor(K, { stone: 0xb9b2a2 }); rvhGarden(K, 1.05, { c: b.mat === "stone" ? shade(wall, 0.92) : wall, pier: 1.95, pw: 0.5, hedge: RVH_HEDGE[K.Mi(4, 3)] });
};

// ---- modeldwelling -------------------------------------------------------------------------------------
// A trust's block of small flats. Between two brick wings the front stands back 1.7 m behind an iron gallery on every floor, and an open iron stair climbs across the gap in a zigzag before a limewashed wall. The ground floor is brick from end to end, so nothing stands before the door.
const RVH_DEEP = 1.7;
const rvhModel: SbDraw = (b, _g, s, rnd) => {
  const K = rvhKit(b, s, rnd, { gh: 3.4, fh: 2.95 }), { w, d, h1, fh, F } = K, f = b.floors, late = K.Mi(1, 3) === 0, top = h1 + (f - 1) * fh, red = 0xa04836, lime = 0xe2d8bc, iron = [0x2c3a38, 0x5a2a26, 0x2a3038][K.Mi(2, 3)], wing = Math.max(2.9, Math.min(4.8, w * 0.2)), a = wing, z = w - wing, W = z - a, N = RVH_DEEP;
  const wins = "w".repeat(sbRound(w / 2.7, 4, 11)), side = Array(f - 1).fill("w.w").join("/"); fykMass(K, 0, w, 0, d, SB_G, h1, K.wall, { fr: wins, sd: "w.w" });
  const n = sbRound(W / 2.4, 3, 9), row = Array.from({ length: n }, (_, i) => (i % 3 === 1 ? "d" : "w")).join(""); const rise = Math.min(3, d * 0.25), high = top + rise * N / (d * 0.55); fykMass(K, a, z, N, d, h1, high, lime, { parts: "f", levels: Array.from({ length: f - 1 }, (_, i) => h1 + (i + 1) * fh - (i === f - 2 ? 0.01 : 0)), fr: row + `/${row}`.repeat(f - 2) + "/.", k: "plain" }); fykMass(K, a, z, N, d, h1, top, K.wall, { parts: "b", rows: f - 1 }); fykSolid(K, "fb", a, z, N, d, h1, top);
  for (const [p0, p1] of [[0, a], [z, w]]) {
    fykMass(K, p0, p1, 0, d, h1, top + 0.3, K.wall, { rows: f - 1, fr: wing > 4.1 ? "ww" : "p", sd: side }); const m = (p0 + p1) / 2, g = late ? wing * 0.62 : wing * 0.5; fykRoof(K, "N", houseGable(p0, p1, top + 0.3, g), 0, d, { fo: 0.02, bo: 0, e0: 0, e1: 0, th: 0.2, edge: K.white, end: K.wall, lines: "none", wins: [{ a: m - 0.5, z: m + 0.5, u: top + 0.45, v: top + 1.55, k: "a" }] });
    for (let i = 1; i < f; i++) sbQ(F, p0, p1, 0.022, h1 + (i - 1) * fh - 0.02, h1 + (i - 1) * fh + 0.2, red);
  }
  // The galleries: a floor, its iron edge and an open rail, on posts that run from the ground floor's top to the roof.
  const edge = (p0: number, p1: number, y0: number, y1: number, o: number) => { for (const h of [-1, 1]) houseQuad(K, [p0, o, y0], [p1, o, y0], [p1, o, y1], [p0, o, y1], [0, h, 0], iron); };
  sbFlat(F, a, z, -N - 0.03, 0, h1 + 0.02, 0x8d887c); const flights = W > 15 ? 2 : 1, L = Math.min(4.3, W / flights - 0.6), posts = sbRound(W / 3.4, 2, 7);
  for (let i = 1; i < f; i++) {
    const y = h1 + (i - 1) * fh + 0.02; if (i > 1) { edge(a, z, y - 0.2, y, 0.06); sbFlat(F, a, z, -N, -0.95, y, 0x7d786e); sbFlat(F, a, z, -N, -0.95, y - 0.04, shade(lime, 0.62), -1); } edge(a, z, y + 0.92, y + 1.02, 0.05);
    kitFine(K, () => { const q = sbRound(W / 0.8, 4, 24); for (let j = 1; j < q; j++) { const p = a + W * j / q; sbQ(F, p - 0.022, p + 0.022, -0.055, y, y + 0.92, iron); } });
    // (The last flight ends on the top gallery.)
    if (i < f - 1) for (let k = 0; k < flights; k++) { const c = a + W * (k + 0.5) / flights, up = (i + k) % 2 ? 1 : -1; rvhFlight(K, c - up * L / 2, y, c + up * L / 2, y + fh, 0.1, 0.92, iron); }
  }
  for (let j = 0; j <= posts; j++) { const p = a + 0.06 + (W - 0.12) * j / posts; fykBox(K, p - 0.06, p + 0.06, 0.02, 0.14, h1, top, iron, "f"); kitFine(K, () => fykBox(K, p - 0.06, p + 0.06, 0.02, 0.14, h1, top, iron, "lr")); }
  // The roof runs on over the galleries, with the flats' chimneys along it.
  fykRoof(K, "P", houseGable(0, d, top, rise, 0.55), a, z, { fo: 0, bo: 0, e0: 0.25, e1: 0.15, end: K.wall, edge: K.white, lines: "none" });
  const stacks = sbRound(W / 6, 1, 3); for (let i = 0; i < stacks; i++) rvnStack(K, a + W * (i + 0.5) / stacks - 0.4, d * 0.55, top + rise, { pots: 5, w: 0.8, h: 1.1 });
  // The washing that tenants hang on the galleries.
  kitFine(K, () => { for (let i = 1; i < f; i++) if (rnd() < 0.7) { let p = a + 0.4 + rnd() * (W - 3.2); const y = h1 + (i - 1) * fh + 2.1; for (let j = 0; j < 3; j++) { const e = 0.45 + rnd() * 0.4, c = [0xf0ece0, 0xb9c6cf, 0xb8685a, 0xe6dcc4][Math.floor(rnd() * 4)]; houseQuad(K, [p, 0.99, y - 0.95], [p + e, 0.99, y - 0.95], [p + e, 0.99, y], [p, 0.99, y], [0, -1, 0], c); p += e + 0.15; } } });
  fykDoor(K, { head: 2, stone: 0xa9a293 }); if (K.q0 > 0.6) fykLamp(K, K.q0 - 0.22, -0.2, SB_G + 2.6);
};
// A flight of an open iron stair from (p0, y0) to (p1, y1) between n0 and n1: a string at each side, the treads between them, and a handrail.
function rvhFlight(K: FykKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number) {
  const q = (n: number, u: number, v: number, h: number, k: number) => houseQuad(K, [p0, n, y0 + u], [p1, n, y1 + u], [p1, n, y1 + v], [p0, n, y0 + v], [0, h, 0], shade(c, k)); q(n0, -0.24, 0.08, -1, 1); q(n0, 0.92, 1.02, -1, 1); q(n1, -0.24, 0.08, -1, 0.8);
  const t: FykP[] = [[p0, n0, y0], [p1, n0, y1], [p1, n1, y1], [p0, n1, y0]]; houseQuad(K, t[0], t[1], t[2], t[3], [0, 0, -1], shade(c, 1.25));
}

// ---- mansionflats --------------------------------------------------------------------------------------
// Red brick flats with white bands: a stack of bays under each shaped gable, and plain wall between them. The bays start over the ground floor, so the pavement is clear.
// The outlines of the gables, from the shoulder to the top: [half width, height] as shares.
const RVH_GABLES: readonly (readonly (readonly [number, number])[])[] = [[[1, 0], [1, 0.2], [0.68, 0.34], [0.56, 0.66], [0.4, 0.72], [0, 1]], [[1, 0], [1, 0.3], [0.68, 0.3], [0.68, 0.62], [0.36, 0.62], [0.36, 0.95], [0, 0.95]], [[1, 0], [1, 0.16], [0.74, 0.24], [0.62, 0.62], [0.42, 0.84], [0, 0.98]]];
function rvhGable(K: FykKit, m: number, half: number, n: number, y: number, h: number, shape: number, c: number, cap: number) {
  const R = RVH_GABLES[shape], P = [...R.map(([u, v]) => [m - u * half, y + v * h] as const), ...[...R].reverse().slice(1).map(([u, v]) => [m + u * half, y + v * h] as const)], t = 0.4; houseTop(K, y + h);
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, u] = P[i], [z, v] = P[i + 1], up: FykP = [u - v, 0, z - a], e = 0.14, inn = (p: number, q: number) => [m + (p - m) * (1 - e * 0.9 / half * 1.6), Math.max(y, q - e * 1.6)] as const, [a2, u2] = inn(a, u), [z2, v2] = inn(z, v); houseTri(K, [m, n, y], [a, n, u], [z, n, v], [0, -1, 0], c); 
    kitFine(K, () => { houseTri(K, [m, n + t, y], [a, n + t, u], [z, n + t, v], [0, 1, 0], shade(c, 0.9)); houseQuad(K, [a, n - 0.05, u], [z, n - 0.05, v], [z, n + t, v], [a, n + t, u], up, cap); }); houseQuad(K, [a, n - 0.05, u], [z, n - 0.05, v], [z2, n - 0.05, v2], [a2, n - 0.05, u2], [0, -1, 0], cap);
  }
}
const rvhMansion: SbDraw = (b, _g, s, rnd) => {
  const K = rvhKit(b, s, rnd, { gh: 3.9, fh: 3.05 }), { w, d, h1, fh } = K, f = b.floors, top = h1 + (f - 1) * fh + 0.25, white = shade(K.white, 0.97), wall = K.wall, shape = K.Mi(1, 3), nb = sbRound(w / 7.6, 2, 3), pitch = w / nb, bw = Math.min(3.5, pitch * 0.52), lv = Array.from({ length: f - 1 }, (_, i) => h1 + i * fh), out = Math.min(0.95, b.n0 + 0.72);
  const mids = Array.from({ length: nb }, (_, i) => (i + 0.5) * pitch), gaps = [...Array.from({ length: nb - 1 }, (_, i) => (i + 1) * pitch), ...((pitch - bw) / 2 > 1.7 ? [(pitch - bw) / 4, w - (pitch - bw) / 4] : [])];
  fykMass(K, 0, w, 0, d, SB_G, top, wall, { rows: f, levels: lv, fr: b.shop ? "." : "p".repeat(sbRound(w / 4.4, 2, 5)) + "/.", sd: b.shop ? "..w/w.w" : "w.w" });
  if (b.shop) rvhShop(K, false); else rvhBelt(K, SB_G + 0.42, SB_G + 0.64, white);
  for (let i = 0; i < f - 1; i++) { const y = lv[i]; if (i || !b.shop) rvhBelt(K, y + 0.02, y + 0.3, white); if (i) kitFine(K, () => rvhBelt(K, y - 0.42, y - 0.24, white)); for (const p of gaps) rvhWin(K, p, 1.25, y + 0.75, 1.75); }
  rvhBelt(K, top - 0.36, top - 0.08, white);
  for (const m of mids) {
    const P = rvhBay(K, m - bw / 2, m + bw / 2, out, Math.max(h1 + 0.02, SB_LOW + 0.5), top, wall, { lv: lv.slice(1), lid: false }); for (let i = 0; i < f - 1; i++) rvhWrap(K, P, lv[i] + 0.14, lv[i] + 0.36, white);
    fykLid(K, P, [m, 0], top, [[1, 0]], K.roof, { e: 0.1, edge: white, th: 0.2 });
    const h = Math.min(4.2, pitch * 0.62), half = Math.min(pitch / 2 - 0.15, bw / 2 + 0.55); rvhGable(K, m, half, 0.02, top, h, shape, wall, white); fykPane(K, K.F, -0.02, { a: m - 0.5, z: m + 0.5, u: top + 0.85, v: top + 2.3, k: "a" }, wall);
    fykRoof(K, "N", houseGable(m - half + 0.25, m + half - 0.25, top, h * 0.62), 0.42, d * 0.45, { fo: 0, bo: 0, e0: 0, e1: 0, end: null, th: 0.1, edge: shade(K.roof, 0.8), lines: "none" });
  }
  // A steep slate roof behind the gables, with a flat top from which the chimneys stand.
  const rise = 2.6, q = 2.1; fykRoof(K, "P", [[0, top], [q, top + rise], [d - q, top + rise], [d, top]], 0, w, { fo: 0, bo: 0, e0: 0.12, e1: 0.1, end: wall, edge: white, lines: "none", th: 0.14 });
  for (const p of nb > 2 ? [pitch, w - pitch] : [w / 2]) rvnStack(K, p - 0.45, d * 0.5, top + rise, { pots: 6, w: 0.9, h: 1.9 });
  fykDoor(K, b.shop ? { hood: false, wood: b.accent, wall: b.accent } : { head: 2, stone: 0xc9c2b2 });
};

export const RAVENHOME_TYPES: Record<string, BuildingType> = {
  stuccoterrace: { draw: rvhStucco, years: [1819, 1850], width: [5.2, 7.2], depth: [8.5, 12], floors: [3, 3], mats: ["stucco"], entries: [{ e: [ENTRY.porch, 2, 2, 0.95], w: 5 }, { e: [ENTRY.porch, 2, 1, 0.95], w: 1 }, { e: [ENTRY.flush, 2], w: 1 }] },
  backtoback: { draw: rvhBack, years: [1819, 1849], width: [3.9, 5.4], depth: [4.5, 7], floors: [2, 2], mats: ["brick"], entries: [{ e: [ENTRY.flush, 0], w: 1 }] },
  yardterrace: { draw: rvhYard, years: [1850, 1901], width: [5, 9], depth: [8.5, 12], floors: [2, 3], mats: ["brick"], shop: "may", entries: [{ e: [ENTRY.stoop, 2, 2, 0.4], w: 4 }, { e: [ENTRY.recess, 3, 1, 0.8], w: 3 }, { e: [ENTRY.flush, 2], w: 1 }] },
  villa: { draw: rvhVilla, years: [1845, 1901], width: [8.5, 14.5], depth: [8, 12], floors: [2, 3], mats: ["brick", "stone"], mid: true, entries: [{ e: [ENTRY.porch, 2, 2, 1.3], w: 4 }, { e: [ENTRY.stoop, 2, 3, 0.8], w: 1 }, { e: [ENTRY.flush, 2], w: 1 }] },
  modeldwelling: { draw: rvhModel, years: [1863, 1901], width: [14, 30], depth: [9, 13.5], floors: [5, 5], mats: ["brick"], mid: true, entries: [{ e: [ENTRY.recess, 4, 0, 0.9], w: 2 }, { e: [ENTRY.flush, 4], w: 1 }] },
  mansionflats: { draw: rvhMansion, years: [1880, 1901], width: [11, 26], depth: [9.5, 14.2], floors: [4, 5], mats: ["brick"], shop: "may", mid: true, entries: [{ e: [ENTRY.recess, 4, 2, 0.9], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 1 }, { e: [ENTRY.flush, 4], w: 1 }] },
};
