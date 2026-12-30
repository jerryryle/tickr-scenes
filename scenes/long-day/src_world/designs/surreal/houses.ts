// Building types: the ordinary houses of the surreal town, a sober northern terrace of about 1900 to 1930. Each is straight, tidy and plain, because the town's impossible
// things stand among them (tools/view/svhouses.ts) and only show where everything beside them is ordinary.
// They are drawn in the kit's frame (src/kit/ferry.ts): p along the front with the door in the farther half, n in from the front wall's line and y up.
// The follow camera looks down on the roofs, so each roof has its rows of slates, a ridge, walls between the houses and its chimneys.
import type { FykKit, FykLine, FykP } from "../../../src/kit/ferry.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import type { SbDraw } from "../common/blocks.ts";
import { shade } from "../../../src/colour.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import { fykBox, fykCurve, fykDoor, fykLid, fykMass, fykPane, fykPipe, fykSkinQ, fykTaper } from "../../../src/kit/ferry.ts";
import { houseEnd, houseLess, houseQuad, houseTop, houseTri } from "../../../src/kit/house.ts";
import { KIT_SHINE, kitCorner, kitFine } from "../../../src/kit/kit.ts";
import { RVH_IRON, rvhBelt, rvhKit, rvhWin, rvnWall } from "../../../src/kit/raven.ts";
import { SB_G, SB_SASH, sbBar, sbFlat, sbPic, sbQ, sbRound, sbTiled } from "../../../src/streetblocks.ts";
import { ENTRY } from "../../../src/streetdoors.ts";

// ---- what the types share ------------------------------------------------------------------------------
const SVHO_LEAD = 0x5b6066, SVHO_POT = 0x86695a, SVHO_STEP = 0xb4ae9f, SVHO_ROOM = 0xb39d78, SVHO_BLIND = 0xb9ae97;
export const SVHO_GH = 3.45, SVHO_FH = 2.95;   // the storeys' heights, the same in every type so that a row shares its lines
export const SVHO_DOOR = { half: 0.8, sill: SB_G + 0.36, top: SB_G + 3.02 };   // the doorway of a house whose door stands open
export const SVHO_SHOP = { a: 0.5, wide: 4.5, side: 4.5, low: SB_G + 0.5, high: SB_G + 3.72, deep: 5.2 };   // an open shop's window: from the corner along each front, how far it goes along the main one and the side, its height and the depth of the room
const svhoKit = (b: Building, s: Parameters<SbDraw>[2], rnd: Parameters<SbDraw>[3], gh = SVHO_GH, fh = SVHO_FH): FykKit => { const K = rvhKit(b, s, rnd, { gh, fh }); K.stone = SVHO_STEP; return K; };
// The wall between two houses, which rises over the slates, for each end of this one. A neighbour draws the wall it shares at its own a0.
function svhoWalls(K: FykKit, L: FykLine, c: number) {
  for (const e of [0, 1] as const) { const first = (e === 0) === K.left; if (K.ends[e] === "party") { if (first) rvnWall(K, e ? K.w - 0.3 : -0.06, e ? K.w + 0.06 : 0.3, L, c, 0.38); } else rvnWall(K, e ? K.w - 0.32 : 0.01, e ? K.w - 0.01 : 0.32, L, c, 0.3); }
}
// A slate roof over the profile L ([n, y] from the front to the back), its slates in rows of two shades, with a gutter, a ridge and the ends of its loft closed.
function svhoRoof(K: FykKit, L: FykLine, c: number, o: { row?: number; ridge?: boolean; roof?: number } = {}) {
  const m = L.length - 1, base = Math.min(L[0][1], L[m][1]) - 0.05, roof = o.roof ?? K.roof; let peak = L[0]; for (const q of L) if (q[1] > peak[1]) peak = q;
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, n = sbRound(Math.hypot(dx, dy) / (o.row ?? 0.8), 1, 9);
    for (let j = 0; j < n; j++) { const u = j / n, v = (j + 1) / n, P = (p: number, t: number): FykP => [p, x0 + dx * t, y0 + dy * t]; houseQuad(K, P(0, u), P(K.w, u), P(K.w, v), P(0, v), [0, -dy, dx], shade(roof, j % 2 ? 0.96 : 1.04)); }
    for (const [p, h] of [[0, -1], [K.w, 1]] as const) { houseTri(K, [p, x0, base], [p, x1, base], [p, x1, y1], [h, 0, 0], shade(c, 0.9)); houseTri(K, [p, x0, base], [p, x1, y1], [p, x0, y0], [h, 0, 0], shade(c, 0.9)); }
  }
  if (o.ridge !== false) fykBox(K, 0, K.w, peak[0] - 0.15, peak[0] + 0.15, peak[1] - 0.05, peak[1] + 0.1, shade(roof, 1.45), "ftb");
  svhoWalls(K, L, c); houseTop(K, peak[1]);
}
// A chimney on the wall between two houses, across the ridge, with its pots in a rank.
function svhoStack(K: FykKit, p: number, n: number, y: number, pots: number, c = K.wall, h = 1.35) {
  const half = 0.16 + Math.max(2, pots) * 0.21; fykBox(K, p, p + 0.72, n - half, n + half, y - 1.4, y + h, shade(c, 0.86), "fblrt", 0x35322f); fykBox(K, p - 0.07, p + 0.79, n - half - 0.07, n + half + 0.07, y + h - 0.32, y + h - 0.1, shade(c, 1.12), "fblrt");
  for (let i = 0; i < pots; i++) fykPipe(K, p + 0.36, n - half + (i + 0.5) * half * 2 / pots, y + h, y + h + 0.5, 0.13, SVHO_POT, 5);
}
// The chimneys of a house: one on the wall at its a0, and one at its other end where no neighbour draws it.
function svhoStacks(K: FykKit, n: number, y: number, pots: number, c = K.wall) { for (const e of [0, 1] as const) if ((e === 0) === K.left || K.ends[e] !== "party") svhoStack(K, e ? K.w - 0.75 : 0.03, n, y, pots, c); }
// A sash window in a pale case with a sill and, with `head`, a lintel that throws a shadow. Its middle is at t on a face.
function svhoSash(K: FykKit, G: SbFace, t: number, w: number, u: number, h: number, head = true) {
  const a = t - w / 2, z = t + w / 2, c = K.white; sbQ(G, a - 0.13, z + 0.13, 0.02, u - 0.02, u + h + 0.13, c); sbPic(G, a, z, 0.034, u, u + h, SB_SASH, c, K.cell++);
  sbBar(G, a - 0.2, z + 0.2, u - 0.16, u, 0.14, c, 0, "ftu"); if (head) sbBar(G, a - 0.2, z + 0.2, u + h + 0.12, u + h + 0.3, 0.13, c, 0, "ftu");
}
const svhoWin = (K: FykKit, m: number, w: number, u: number, h: number, head = true) => { if (m - w / 2 > 0.15 && m + w / 2 < K.w - 0.15) svhoSash(K, K.F, m, w, u, h, head); };
// A cornice across the front, which turns on to a street at its end.
function svhoCornice(K: FykKit, y: number, h: number, out: number, c = K.white, teeth = true) {
  const e = `${K.ends[0] === "street" ? "l" : ""}${K.ends[1] === "street" ? "r" : ""}`; fykBox(K, K.ends[0] === "street" ? -out : 0, K.w + (K.ends[1] === "street" ? out : 0), -out, 0, y, y + h, c, `ftu${e}`); rvhBelt(K, y - 0.3, y, shade(c, 0.9));
  if (teeth) kitFine(K, () => { const n = sbRound(K.w / 0.8, 4, 14); for (let i = 0; i < n; i++) { const p = K.w * (i + 0.5) / n; fykBox(K, p - 0.1, p + 0.1, -out * 0.75, 0, y - 0.24, y, c, "flr"); } });
  for (const q of [0, 1] as const) if (K.ends[q] === "street") sbBar(houseEnd(K, q), 0, K.d, y, y + h, out, c, 0, "ftu");
}
// A dormer that stands on a slope at n, with a lead lid.
function svhoDormer(K: FykKit, m: number, n: number, y: number, w: number, h: number, deep = 1.7) {
  const e = w / 2 + 0.2; fykBox(K, m - e, m + e, n, n + deep, y, y + h + 0.3, K.white, "flr"); fykBox(K, m - e - 0.12, m + e + 0.12, n - 0.14, n + deep + 0.1, y + h + 0.3, y + h + 0.46, K.white, "flrt", shade(SVHO_LEAD, 1.15)); fykPane(K, K.F, -n + 0.01, { a: m - w / 2, z: m + w / 2, u: y + 0.14, v: y + h + 0.1, k: "w" }, K.white, true);
}
// A plain iron rail before a window or along a balcony, with bars that go when far off.
function svhoRail(K: FykKit, p0: number, p1: number, out: number, y: number, h = 0.95) {
  fykBox(K, p0, p1, -out, -out + 0.05, y + h - 0.08, y + h, RVH_IRON, "ftlr"); fykBox(K, p0, p1, -out, -out + 0.04, y + 0.08, y + 0.14, RVH_IRON, "f"); const n = sbRound((p1 - p0) / 0.32, 4, 24);
  for (let i = 0; i <= n; i++) { const p = p0 + (p1 - p0) * i / n; sbQ(K.F, Math.max(p0, p - 0.03), Math.min(p1, p + 0.03), out, y, y + h, RVH_IRON); } fykBox(K, p0, p1, -out, 0, y + h - 0.07, y + h, RVH_IRON, "lr");
}
// The middles of the windows of an upper storey, along the front, and those of the ground floor clear of the door.
const svhoCols = (K: FykKit) => (K.w > 6.7 ? [K.w * 0.19, K.w * 0.5, K.w * 0.81] : [K.w * 0.27, K.w * 0.73]);
const svhoLow = (K: FykKit) => { const z = K.q0 - 0.15; return z > 3.5 ? [z * 0.27, z * 0.75] : [z * 0.52]; };
const svhoDoor = (K: FykKit, wood = K.white) => fykDoor(K, { head: 1, wood, stone: SVHO_STEP });
const svhoY = (K: FykKit, i: number) => K.h1 + (i - 1) * K.fh;   // the floor of the storey i, from 1

// ---- plainterrace --------------------------------------------------------------------------------------
// The common house: brick, two or three windows across, and a slate roof with its ridge along the street. With "open" in `done`, its doorway has no door: the leaf stands out from the frame, at the a0 side with "leaf0".
const svhoPlainW = (w: number) => (w > 6.7 ? 1.12 : 1.25);
// The windows of the upper storeys as a stretch of the front and their feet and heads, which tools/view/svhouses.ts fills.
export function svhoPlainWins(b: Building): [a0: number, a1: number, y0: number, y1: number][] {
  const w = b.a1 - b.a0, e = svhoPlainW(w) / 2, h1 = SB_G + SVHO_GH, out: [number, number, number, number][] = [];
  for (let i = 1; i < b.floors; i++) for (const k of w > 6.7 ? [0.19, 0.5, 0.81] : [0.27, 0.73]) { const u = h1 + (i - 1) * SVHO_FH + 0.62; out.push([b.a0 + w * k - e, b.a0 + w * k + e, u, u + (i === 1 ? 1.95 : 1.75)]); } return out;
}
const svhoPlain: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d, h1, F } = K, f = b.floors, top = svhoY(K, f) + 0.25, open = b.done.includes("open");
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f }); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white);
  for (const m of svhoLow(K)) svhoWin(K, m, svhoLow(K).length > 1 ? 1.1 : 1.4, SB_G + 0.95, 1.85);
  for (const [a, z, u, v] of svhoPlainWins(b)) { const m = (a + z) / 2 - b.a0; svhoWin(K, K.left ? m : w - m, z - a, u, v - u); }
  svhoCornice(K, top - 0.02, 0.24, 0.34); const L: FykLine = [[-0.12, top + 0.2], [d * 0.48, top + 2.5], [d, top + 0.1]]; svhoRoof(K, L, K.wall); svhoStacks(K, d * 0.48, top + 2.5, 5);
  if (K.Mi(3, 3) === 0) houseQuad(K, [w * 0.4, d * 0.16, top + 0.97], [w * 0.62, d * 0.16, top + 0.97], [w * 0.62, d * 0.3, top + 1.6], [w * 0.4, d * 0.3, top + 1.6], [0, -1, 1], 0x343a42);
  if (!open) { svhoDoor(K); return; }
  const D = SVHO_DOOR, p = K.pd, c = K.white, x = D.half; for (const k of [-1, 1]) fykBox(K, Math.min(p + k * x, p + k * (x + 0.28)), Math.max(p + k * x, p + k * (x + 0.28)), -0.26, 0, SB_G, D.top, c, "flr");
  fykBox(K, p - x - 0.42, p + x + 0.42, -0.34, 0, D.top, D.top + 0.36, c, "flrtu"); for (const [k, h] of [[0, D.sill], [1, D.sill - 0.18]]) fykBox(K, p - x - 0.1 * k, p + x + 0.1 * k, -0.2 - 0.17 * k, 0, SB_G, h, shade(SVHO_STEP, k ? 1 : 1.1), "ftlr");
  // The leaf, folded back a little short of square to the wall.
  const low = b.done.includes("leaf0") === K.left, h = p + (low ? -1 : 1) * (x + 0.04), q = h + (low ? -1 : 1) * 0.5, n = -0.26, o = n - 1.42, side = low ? 1 : -1;
  for (const k of [1, -1]) { const e = 0.035 * k * side; houseQuad(K, [h + e, n, D.sill], [q + e, o, D.sill], [q + e, o, D.top - 0.05], [h + e, n, D.top - 0.05], [k * side, 0, 0], shade(b.accent, k > 0 ? 1.5 : 1.1)); }
  for (const [u, v] of [[0.25, 1.05], [1.3, 2.35]]) { const e = 0.05 * side, at = (t: number, y: number): FykP => [h + (q - h) * t + e, n + (o - n) * t, D.sill + y]; houseQuad(K, at(0.18, u), at(0.82, u), at(0.82, v), at(0.18, v), [side, 0, 0], shade(b.accent, 0.95)); }
  houseQuad(K, [q - 0.035, o, D.sill], [q + 0.035, o, D.sill], [q + 0.035, o, D.top - 0.05], [q - 0.035, o, D.top - 0.05], [0, -1, 0], shade(b.accent, 1.3));
};

// ---- leadmansard --------------------------------------------------------------------------------------
// A rendered house with a balcony on its first floor and its top storey in a steep lead roof, where dormers look out over a heavy cornice.
const svhoMansard: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = svhoY(K, f) + 0.1, cols = svhoCols(K), low = shade(K.wall, 0.86), y = h1 + 0.12;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f }); for (const [a, z] of houseLess(0, w, [{ a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }], SB_G, h1)) sbQ(K.F, a, z, 0.012, SB_G, h1, low);
  for (const u of [0.75, 1.5, 2.25, 3]) kitFine(K, () => rvhBelt(K, SB_G + u, SB_G + u + 0.07, shade(low, 0.82)));
  for (const m of svhoLow(K)) svhoWin(K, m, svhoLow(K).length > 1 ? 1.1 : 1.4, SB_G + 0.95, 1.85, false);
  for (const m of cols) { svhoWin(K, m, 1.15, h1 + 0.24, 2.25); for (let i = 2; i < f; i++) svhoWin(K, m, 1.1, svhoY(K, i) + 0.62, 1.75); }
  const a = cols[0] - 1, z = cols[cols.length - 1] + 1; fykBox(K, Math.max(0.1, a), Math.min(w - 0.1, z), -0.82, 0, y - 0.2, y, K.white, "ftulr"); svhoRail(K, Math.max(0.12, a), Math.min(w - 0.12, z), 0.78, y);
  svhoCornice(K, top, 0.34, 0.5); const t = top + 0.34, L: FykLine = [[0, t], [0.85, t + 2.35], [d * 0.5, t + 2.95], [d - 0.85, t + 2.35], [d, t]];
  svhoRoof(K, L, K.wall); fykBox(K, 0.3, w - 0.3, 0.75, 0.98, t + 2.3, t + 2.46, shade(SVHO_LEAD, 1.4), "ft"); for (const m of cols.length > 2 ? [cols[0], cols[1], cols[2]] : cols) svhoDormer(K, m, 0.16, t + 0.2, 1.05, 1.5);
  svhoStacks(K, d * 0.5, t + 2.95, 6); svhoDoor(K);
};

// ---- orielhouse ----------------------------------------------------------------------------------------
// A house whose best rooms look up and down the street from a canted bay that hangs over the pavement through two storeys.
const svhoOriel: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = svhoY(K, f) + 0.25, m = Math.min(K.q0 - 0.2, w * 0.36), e = Math.min(1.5, m - 0.25), y0 = h1 + 0.12, y1 = svhoY(K, Math.min(3, f)) - 0.05, P = [[m - e, 0], [m - e * 0.55, -0.85], [m + e * 0.55, -0.85], [m + e, 0]] as const;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f }); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68));
  for (const q of svhoLow(K)) svhoWin(K, q, svhoLow(K).length > 1 ? 1.1 : 1.5, SB_G + 0.95, 1.8);
  fykCurve(K, P, y0, y1, K.white, { levels: f > 2 ? [svhoY(K, 2)] : [], fr: "w", k: "plain" }); fykTaper(K, [m - e + 0.4, m + e - 0.4, -0.05, 0], y0 - 0.55, [m - e, m + e, -0.85, 0], y0, shade(K.white, 0.82), { parts: "flr" });
  fykLid(K, P, [m, 0], y1, [[1, 0], [0.35, 0.5]], SVHO_LEAD, { e: 0.12, edge: K.white, th: 0.14 });
  const r = w - 1.15; for (let i = 1; i < f; i++) { const y = svhoY(K, i) + 0.62; svhoWin(K, r, 1.05, y, 1.8); if (i > 2) svhoWin(K, m, 1.3, y, 1.7); }
  svhoCornice(K, top - 0.02, 0.24, 0.34); const L: FykLine = [[-0.12, top + 0.2], [d * 0.5, top + 2.7], [d, top + 0.1]]; svhoRoof(K, L, K.wall); svhoDormer(K, w * 0.5, d * 0.1, top + 0.55, 1.1, 1.05, 2.2); svhoStacks(K, d * 0.5, top + 2.7, 4); svhoDoor(K);
};

// ---- crowstepgable -----------------------------------------------------------------------------------------
// A house whose gable stands to the street in broad steps, so that its ridge runs back from the front.
const svhoStep: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = svhoY(K, f) + 0.1, n = 4, rise = w * 0.56, m = w / 2;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f }); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white); rvhBelt(K, top - 0.1, top + 0.1, K.white);
  for (const q of svhoLow(K)) svhoWin(K, q, svhoLow(K).length > 1 ? 1.1 : 1.4, SB_G + 0.95, 1.85); for (let i = 1; i < f; i++) for (const q of svhoCols(K)) svhoWin(K, q, 1.1, svhoY(K, i) + 0.62, 1.75);
  for (let i = 0; i < n; i++) { const e = m * (1 - i / (n + 0.4)), y = top + rise * i / n + (i ? 0.35 : 0), v = top + rise * (i + 1) / n + 0.35; fykBox(K, m - e, m + e, 0, 0.4, y, v, K.wall, "fblr"); const g = m * (1 - (i + 1) / (n + 0.4)); for (const k of i === n - 1 ? [0] : [-1, 1]) fykBox(K, k ? Math.min(m + k * e, m + k * g) : m - e, k ? Math.max(m + k * e, m + k * g) : m + e, -0.06, 0.46, v - 0.02, v + 0.14, K.white, "fblrt"); }
  svhoSash(K, K.F, m, 1.1, top + 0.55, 1.5); const y = top + rise, sides = [[0.02, m, -1], [m, w - 0.02, 1]] as const;
  for (const [a, z, k] of sides) for (let j = 0; j < 5; j++) { const at = (q: number, v: number): FykP => [k < 0 ? a + (z - a) * q : z - (z - a) * q, v, top + (y - top) * q]; houseQuad(K, at(j / 5, 0.36), at(j / 5, d), at((j + 1) / 5, d), at((j + 1) / 5, 0.36), [k * rise, 0, m], shade(K.roof, j % 2 ? 0.96 : 1.04)); }
  houseTri(K, [0, d, top], [w, d, top], [m, d, y], [0, 1, 0], shade(K.wall, 0.93)); fykBox(K, m - 0.15, m + 0.15, 0.4, d, y - 0.05, y + 0.1, shade(K.roof, 1.45), "tlr"); houseTop(K, y); svhoStack(K, m + 0.5, d * 0.7, y - 0.3, 3, K.wall, 1.3); svhoDoor(K);
};

// ---- tallhouse -----------------------------------------------------------------------------------------
// A narrow house of four storeys with one wide window on each, and a flat lead roof behind a parapet.
const svhoTall: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = svhoY(K, f) + 0.15, m = w / 2, c = K.wall;
  fykMass(K, 0, w, 0, d, SB_G, top, c, { rows: f }); for (const [a, z] of [[0.02, 0.42], [w - 0.42, w - 0.02]]) fykBox(K, a, z, -0.12, 0, h1, top, shade(c, 1.12), "flr"); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white);
  for (const q of svhoLow(K)) svhoWin(K, q, 1.3, SB_G + 0.95, 1.85); for (let i = 1; i < f; i++) { const u = svhoY(K, i) + 0.62; svhoWin(K, m, 1.15, u, 1.85); for (const k of [-1, 1]) if (w > 4.9) svhoWin(K, m + k * 1.28, 0.8, u, 1.85); }
  if (K.Mi(4, 2)) { fykBox(K, m - 1.5, m + 1.5, -0.6, 0, h1 + 0.22, h1 + 0.4, K.white, "ftulr"); svhoRail(K, m - 1.48, m + 1.48, 0.56, h1 + 0.4, 0.85); }
  svhoCornice(K, top - 0.05, 0.3, 0.45); const y = top + 0.25; fykBox(K, 0, w, 0, 0.3, y, y + 0.75, c, "fbtlr", K.white); for (const [a, z] of [[0, 0.3], [w - 0.3, w]]) fykBox(K, a, z, 0.3, d, top, y + 0.6, c, "lrtb", shade(c, 1.15));
  // The lead lies in sheets between rolls and falls to the back.
  const q = 5; for (let i = 0; i < q; i++) { const a = 0.3 + (w - 0.6) * i / q, z = 0.3 + (w - 0.6) * (i + 1) / q; houseQuad(K, [a, 0.3, y + 0.2], [z, 0.3, y + 0.2], [z, d, top + 0.05], [a, d, top + 0.05], [0, 0, 1], shade(SVHO_LEAD, i % 2 ? 0.98 : 1.14)); }
  fykBox(K, m - 0.75, m + 0.75, d * 0.4, d * 0.4 + 1.8, top, y + 0.6, K.white, "fblrt", 0x343a42); houseTop(K, y + 1); svhoStacks(K, d * 0.62, y + 0.6, 6); svhoDoor(K);
};

// ---- lowhouse ------------------------------------------------------------------------------------------
// The smallest house: two storeys under a big slate roof with a dormer in it. With "bare" in `done` it has no roof, and with "lid" the roof is all there is of it, for a house whose roof lifts (tools/view/svmore.ts).
const svhoSmall: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d } = K, top = svhoY(K, 2) + 0.05, L: FykLine = [[-0.15, top], [d * 0.5, top + 3], [d, top]];
  if (!b.done.includes("lid")) {
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: 2 }); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); for (const q of svhoLow(K)) svhoWin(K, q, svhoLow(K).length > 1 ? 1.1 : 1.5, SB_G + 0.95, 1.8); for (const q of svhoCols(K)) svhoWin(K, q, 1.15, svhoY(K, 1) + 0.6, 1.65, false);
  svhoDoor(K); if (b.done.includes("bare")) return;
  }
  fykBox(K, 0, w, -0.28, 0, top - 0.16, top + 0.06, K.white, "ftu"); svhoRoof(K, L, K.wall); if (K.Mi(5, 3)) svhoDormer(K, w * 0.5, d * 0.13, top + 0.75, 1.3, 1.15, 2.2); svhoStacks(K, d * 0.5, top + 3, 4);
};

// ---- the corners ---------------------------------------------------------------------------------------
// The steep roof of a corner house: it slopes to both streets and to the yard, and stands up against its neighbour.
function svhoHip(K: FykKit, y: number, h: number, c: number, run: number) {
  const { w, d } = K, l = K.ends[0] === "party" ? 0 : 1, r = K.ends[1] === "party" ? 0 : 1, m = 3; let lo = [0, w, 0, d] as [number, number, number, number], v = y;
  for (let i = 1; i <= m; i++) { const q = run * i / m, hi = [l * q, w - r * q, q, d - q] as [number, number, number, number]; fykTaper(K, lo, v, hi, y + h * i / m, shade(c, i % 2 ? 1.06 : 0.9), { parts: `fb${l ? "l" : ""}${r ? "r" : ""}` }); lo = hi; v = y + h * i / m; }
  const n = d / 2, e = Math.min(2.4, w * 0.3), A: FykP = [l ? lo[0] + e : 0, n, v + 0.75], B: FykP = [r ? lo[1] - e : w, n, v + 0.75], top = shade(SVHO_LEAD, 1.1);
  houseQuad(K, [lo[0], lo[2], v], [lo[1], lo[2], v], B, A, [0, -0.3, 1], top); houseQuad(K, [lo[0], lo[3], v], [lo[1], lo[3], v], B, A, [0, 0.3, 1], shade(top, 0.9)); if (l) houseTri(K, [lo[0], lo[2], v], [lo[0], lo[3], v], A, [-0.3, 0, 1], shade(top, 0.95)); if (r) houseTri(K, [lo[1], lo[2], v], [lo[1], lo[3], v], B, [0.3, 0, 1], shade(top, 0.95));
  const L: FykLine = [[0, y], [run, v], [n, v + 0.75], [d - run, v], [d, y]]; for (const k of [0, 1] as const) if (K.ends[k] === "party") { for (let i = 0; i < 4; i++) { const p = k ? w : 0; houseQuad(K, [p, L[i][0], y], [p, L[i + 1][0], y], [p, L[i + 1][0], L[i + 1][1]], [p, L[i][0], L[i][1]], [k ? 1 : -1, 0, 0], shade(K.wall, 0.9)); } rvnWall(K, k ? w - 0.3 : 0.01, k ? w - 0.01 : 0.3, L, K.wall, 0.38); svhoStack(K, k ? w - 0.75 : 0.03, n, v + 0.75, 5); }
  fykBox(K, l ? lo[0] : 0, r ? lo[1] : w, lo[2] - 0.05, lo[2] + 0.16, v - 0.04, v + 0.12, shade(SVHO_LEAD, 1.4), "ft"); houseTop(K, v + 1);
}
// Pale stones up the corner between the two fronts.
function svhoQuoins(K: FykKit, y0: number, y1: number) { const e = kitCorner(K), S = houseEnd(K, e), n = Math.round((y1 - y0) / 0.5); for (let i = 0; i < n; i++) { const u = y0 + (y1 - y0) * i / n, v = u + (y1 - y0) / n - 0.06, a = i % 2 ? 0.75 : 0.45, z = i % 2 ? 0.45 : 0.75; sbQ(K.F, e ? K.w - a : 0, e ? K.w : a, 0.022, u, v, K.white); sbQ(S, 0, z, 0.022, u, v, shade(K.white, 0.95)); } }
// A house on a corner, with a front to each street: rows of windows on both, a cornice and a steep roof with dormers that turn with it.
const svhoCorner: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = svhoY(K, f) + 0.1, S = houseEnd(K, kitCorner(K)), q = sbRound(d / 3.1, 2, 4);
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, sd: "." }); rvhBelt(K, SB_G, SB_G + 0.5, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white); svhoQuoins(K, SB_G + 0.55, top - 0.35);
  for (const m of svhoLow(K)) svhoWin(K, m, 1.15, SB_G + 0.95, 1.85); for (let i = 1; i < f; i++) for (const k of [0.17, 0.5, 0.83]) svhoWin(K, w * k, 1.15, svhoY(K, i) + 0.62, i === 1 ? 1.95 : 1.75);
  for (let i = 0; i < f; i++) for (let j = 0; j < q; j++) svhoSash(K, S, d * (j + 0.55) / (q + 0.1), 1.15, i ? svhoY(K, i) + 0.62 : SB_G + 0.95, i === 1 ? 1.95 : 1.8);
  svhoCornice(K, top, 0.34, 0.5); const t = top + 0.34; svhoHip(K, t, 2.3, K.roof, 0.95); for (const k of [0.27, 0.73]) svhoDormer(K, w * k, 0.18, t + 0.2, 1.05, 1.4);
  const e = kitCorner(K); for (const k of [0.3, 0.7]) { const n = d * k, p0 = e ? w - 1.8 : 0.18, p1 = e ? w - 0.18 : 1.8; fykBox(K, p0, p1, n - 0.72, n + 0.72, t + 0.2, t + 1.9, K.white, e ? "fbr" : "fbl"); fykBox(K, p0 - 0.1, p1 + 0.1, n - 0.84, n + 0.84, t + 1.9, t + 2.06, K.white, "fblrt", shade(SVHO_LEAD, 1.15)); sbPic(S, n - 0.52, n + 0.52, -0.15, t + 0.34, t + 1.75, SB_SASH, K.white, K.cell++); }
  svhoDoor(K);
};
// A plain shop on a corner under one storey of rooms: a dark timber front with a wide window to each street. With "open" in `done` its window by the corner has no glass drawn, and shows a bare room that is lit after dark.
const svhoShop: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd, 4.4), { w, d, h1, F } = K, top = h1 + (b.floors - 1) * K.fh + 0.1, e = kitCorner(K), S = houseEnd(K, e), X = SVHO_SHOP, open = b.done.includes("open"), c = b.accent, room = SVHO_ROOM;
  const P = (t: number) => (e ? w - t : t), zf = Math.min(X.wide, e ? w - K.q1 - 0.25 : K.q0 - 0.25), span = (a: number, z: number) => [Math.min(P(a), P(z)), Math.max(P(a), P(z))] as const, [f0, f1] = span(X.a, zf);
  if (open) {
    // The two walls with an opening in each, and the other two whole. The upper storey starts at the ceiling.
    fykMass(K, 0, w, 0, d, SB_G, h1, K.wall, { rows: 1, parts: e ? "bl" : "br" }); for (const [G, L, a, z] of [[F, w, f0, f1], [S, d, X.a, X.side]] as const) { const sh = G === F ? 1 : 0.95; for (const [t0, t1, u, v] of [[0, a, SB_G, h1], [z, L, SB_G, h1], [a, z, SB_G, X.low], [a, z, X.high, h1]]) if (t1 - t0 > 0.02) fykSkinQ(G, t0, t1, 0, u, v, shade(K.wall, sh), K.skin, G === F && K.E ? { a: K.pd - K.lane, z: K.pd + K.lane, u: 0, v: K.ky - 0.35, k: "" } : undefined); }
    const [r0, r1] = span(0.06, zf + 0.25), y0 = X.low - 0.06, y1 = X.high + 0.15, n1 = X.deep, q = (A: FykP, B: FykP, C: FykP, D: FykP, h: FykP, col: number) => houseQuad(K, A, B, C, D, h, col, KIT_SHINE);
    q([r0, n1, y0], [r1, n1, y0], [r1, n1, y1], [r0, n1, y1], [0, -1, 0], room); const p = e ? r0 : r1; q([p, 0.06, y0], [p, n1, y0], [p, n1, y1], [p, 0.06, y1], [e ? 1 : -1, 0, 0], shade(room, 0.85)); q([r0, 0.06, y0], [r1, 0.06, y0], [r1, n1, y0], [r0, n1, y0], [0, 0, 1], 0x5f5244); q([r0, 0.06, y1], [r1, 0.06, y1], [r1, n1, y1], [r0, n1, y1], [0, 0, -1], shade(room, 0.95));
  } else fykMass(K, 0, w, 0, d, SB_G, h1, K.wall, { rows: 1, sd: "." });
  fykMass(K, 0, w, 0, d, h1, top, K.wall, { rows: b.floors - 1, sd: "." });
  // The timber round each window: a stall under it, posts beside it, and the fascia and its ledge over both fronts.
  const front = (G: SbFace, a: number, z: number, L: number) => {
    sbBar(G, a - 0.22, z + 0.22, SB_G, X.low, 0.03, c, 0, "f"); for (const t of [a - 0.22, z]) sbBar(G, t, t + 0.22, X.low, X.high, 0.03, c, 0, "f"); if (!open) { fykPane(K, G, 0.02, { a, z, u: X.low, v: X.high, k: "g" }, c, false, c); sbQ(G, a, z, 0.075, X.high - 1.1, X.high, SVHO_BLIND); }
    sbQ(G, 0, L, 0.03, X.high, h1 - 0.12, c); sbBar(G, 0, L, h1 - 0.14, h1 + 0.08, 0.3, K.white, 0, "ftu");
  };
  front(F, f0, f1, w); front(S, X.a, X.side, d); { const g = e ? (K.q1 + f0) / 2 : (K.q0 + f1) / 2; if (Math.abs(g - (e ? f0 : f1)) > 0.95) svhoWin(K, g, 1.05, SB_G + 1.1, 1.75); } if (d > X.side + 3) svhoSash(K, S, (X.side + d) / 2 + 0.2, 1.15, SB_G + 1.1, 1.75);
  for (let i = 1; i < b.floors; i++) { const u = h1 + (i - 1) * K.fh + 0.62; for (const k of [0.17, 0.5, 0.83]) svhoWin(K, w * k, 1.15, u, 1.75); for (const k of [0.2, 0.5, 0.8]) svhoSash(K, S, d * k, 1.15, u, 1.75); }
  svhoQuoins(K, h1 + 0.2, top - 0.35); svhoCornice(K, top, 0.3, 0.45); svhoHip(K, top + 0.3, 1.7, K.roof, 1.9); fykDoor(K, { hood: false, wood: c, stone: SVHO_STEP });
};

// ---- backrow -------------------------------------------------------------------------------------------
// A house of the rows behind the street, which is seen from over the roofs alone: its two fronts are one picture each, and its roof is as the others'. With "far" in `done` its chimney has no pots and its slates lie in fewer rows.
const svhoBack: SbDraw = (b, _g, s, rnd) => {
  const K = svhoKit(b, s, rnd), { w, d } = K, f = b.floors, far = b.done.includes("far"), top = SB_G + f * 3, n = sbRound(w / 2.7, 2, 3), c = K.wall, L: FykLine = [[0, top], [d * 0.5, top + 2.4], [d, top]], B: SbFace = { ...K.F, n: K.F.n + d, on: 1 };
  sbTiled(K.F, 0, w, 0, SB_G, 3, f, FACADE.VICT_SASH, c, n, K.cell); sbTiled(B, 0, w, 0, SB_G, 3, f, FACADE.VICT_SASH, shade(c, 0.94), n, K.cell + 5);
  for (const e of [0, 1] as const) sbQ(houseEnd(K, e), 0, d, 0, SB_G, top, shade(c, 0.9)); svhoRoof(K, L, c, { row: far ? 2.6 : 1.3, ridge: false }); const e = K.left ? 0 : 1; svhoStack(K, e ? w - 0.75 : 0.03, d * 0.5, top + 2.4, far ? 0 : 3, c, 1.1); fykBox(K, 0, w, -0.12, 0, top - 0.1, top + 0.06, K.white, "ft");
  // The wall of its yard.
  if (b.done.includes("yard")) { sbFlat(K.F, 0, 0.25, -d - 5, -d, SB_G + 1.9, shade(c, 1.05)); fykBox(K, 0.02, 0.24, d, d + 5, SB_G, SB_G + 1.9, shade(c, 0.85), "lr"); }
};

const SVHO_ENTRIES: BuildingType["entries"] = [{ e: [ENTRY.recess, 3, 2, 0.7], w: 3 }, { e: [ENTRY.stoop, 2, 1, 0.35], w: 2 }];
export const SVHO_TYPES: Record<string, BuildingType> = {
  plainterrace: { draw: svhoPlain, years: [1900, 1930], width: [5.4, 7.6], depth: [9, 10], floors: [2, 4], mats: ["brick", "stucco"], corner: "never", entries: SVHO_ENTRIES },
  leadmansard: { draw: svhoMansard, years: [1900, 1915], width: [5.8, 8], depth: [9, 10], floors: [2, 3], mats: ["stucco", "brick"], corner: "never", entries: SVHO_ENTRIES },
  orielhouse: { draw: svhoOriel, years: [1900, 1930], width: [6, 7.6], depth: [9, 10], floors: [3, 4], mats: ["brick", "stucco"], corner: "never", entries: SVHO_ENTRIES },
  crowstepgable: { draw: svhoStep, years: [1900, 1920], width: [5.6, 7.4], depth: [9, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never", entries: SVHO_ENTRIES },
  tallhouse: { draw: svhoTall, years: [1905, 1930], width: [5, 6], depth: [9, 10], floors: [3, 4], mats: ["stucco", "brick"], corner: "never", entries: SVHO_ENTRIES },
  lowhouse: { draw: svhoSmall, years: [1900, 1930], width: [5.4, 7.4], depth: [8, 10], floors: [2, 2], mats: ["brick", "stucco"], corner: "never", entries: SVHO_ENTRIES },
  cornerterrace: { draw: svhoCorner, years: [1900, 1930], width: [8.4, 10.6], depth: [9, 11], floors: [2, 3], mats: ["stucco", "brick"], corner: "only", entries: SVHO_ENTRIES },
  plaincornershop: { draw: svhoShop, years: [1900, 1930], width: [8.8, 10.6], depth: [9, 11], floors: [2, 3], mats: ["brick", "stucco"], shop: "always", corner: "only", entries: [{ e: [ENTRY.recess, 1, 1, 0.8], w: 1 }] },
  backrow: { draw: svhoBack, years: [1900, 1930], width: [5, 8], depth: [8, 10], floors: [2, 3], mats: ["brick", "stucco"], corner: "never" },
};
