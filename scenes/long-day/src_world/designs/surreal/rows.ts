// Building types: the ordinary houses of the surreal town, a sober northern terrace of about 1900 to 1930. Each is straight, tidy and plain, because the town's impossible
// things stand among them (wonders.ts) and only show where everything beside them is ordinary.
// They are drawn in the kit's frame (src/kit/ferry.ts): p along the front with the door in the farther half, n in from the front wall's line and y up.
// The follow camera looks down on the roofs, so each roof has its rows of slates, a ridge, walls between the houses and its chimneys.
import type { FykKit, FykLine, FykP } from "../../../src/kit/ferry.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import type { Building } from "../../../src/streetbuild.ts";
import type { SbDraw } from "../common/blocks.ts";
import { shade } from "../../../src/colour.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import { fykBox, fykCurve, fykDoor, fykLid, fykMass, fykPane, fykPipe, fykSkinQ, fykTaper } from "../../../src/kit/ferry.ts";
import { houseEnd, houseLess, houseQuad, houseTop, houseTri } from "../../../src/kit/house.ts";
import { KIT_SHINE, kitCorner, kitFine } from "../../../src/kit/kit.ts";
import { owDoorFar } from "../../../src/kit/surreal.ts";
import { RVH_IRON, rvhBelt, rvhKit } from "../../../src/kit/raven.ts";
import { SB_G, SB_SASH, sbBar, sbFlat, sbPic, sbQ, sbRound, sbTiled } from "../../../src/streetblocks.ts";

// ---- what the types share ------------------------------------------------------------------------------
const ROWS_LEAD = 0x5b6066, ROWS_POT = 0x86695a, ROWS_STEP = 0xb4ae9f, ROWS_ROOM = 0xb39d78, ROWS_BLIND = 0xb9ae97;
export const ROWS_GH = 3.45, ROWS_FH = 2.95;   // the storeys' heights, the same in every type so that a row shares its lines
export const ROWS_DOOR = { half: 0.8, sill: SB_G + 0.36, top: SB_G + 3.02 };   // the doorway of a house whose door stands open
export const ROWS_SHOP = { a: 0.5, wide: 4.5, side: 4.5, low: SB_G + 0.5, high: SB_G + 3.72, deep: 5.2 };   // an open shop's window: from the corner along each front, how far it goes along the main one and the side, its height and the depth of the room
const rowsKit = (b: Building, s: Parameters<SbDraw>[2], rnd: Parameters<SbDraw>[3], gh = ROWS_GH, fh = ROWS_FH): FykKit => { const K = rvhKit(b, s, rnd, { gh, fh }); K.stone = ROWS_STEP; return K; };
// A box whose `far` faces are drawn at every distance and its `near` ones only near by.
function rowsBox(K: FykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top?: number) { fykBox(K, p0, p1, n0, n1, y0, y1, c, far, top); kitFine(K, () => fykBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); }
const rowsLedge = (K: FykKit, G: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number) => { sbBar(G, t0, t1, y0, y1, out, c, 0, "ft"); kitFine(K, () => sbBar(G, t0, t1, y0, y1, out, c, 0, "u")); };
// The wall from p = q0 to q1 that rises `up` m over the roof line L. From afar it is its coping alone.
function rowsWall(K: FykKit, q0: number, q1: number, L: FykLine, c: number, up: number, fore = 0.02) {
  const P = (p: number, n: number, h: number) => [p, n, h] as const, y = L[0][1], n = L[0][0] - fore;   // (a little before the slates' edge, so that the two never share a plane)
  for (let i = 0; i + 1 < L.length; i++) {
    const [e, u] = L[i], [z, v] = L[i + 1], a = i ? e : n; houseQuad(K, P(q0, a, u + up), P(q1, a, u + up), P(q1, z, v + up), P(q0, z, v + up), [0, 0, 1], shade(c, 1.12));
    kitFine(K, () => { for (const [q, h] of [[q0, -1], [q1, 1]] as const) houseQuad(K, P(q, a, u - 0.1), P(q, z, v - 0.1), P(q, z, v + up), P(q, a, u + up), [h, 0, 0], shade(c, 0.86)); });
  }
  kitFine(K, () => houseQuad(K, P(q0, n, y - 0.1), P(q1, n, y - 0.1), P(q1, n, y + up), P(q0, n, y + up), [0, -1, 0], c));
}
// The wall between two houses, which rises over the slates, for each end of this one. A neighbour draws the wall it shares at its own a0,
// up to 6 cm over the line, so a wall within this house's own line stands 1.5 cm further forward.
function rowsWalls(K: FykKit, L: FykLine, c: number) {
  for (const e of [0, 1] as const) { const first = (e === 0) === K.left; if (K.ends[e] === "party") { if (first) rowsWall(K, e ? K.w - 0.3 : -0.06, e ? K.w + 0.06 : 0.3, L, c, 0.38); } else rowsWall(K, e ? K.w - 0.32 : 0.01, e ? K.w - 0.01 : 0.32, L, c, 0.3, 0.035); }
}
// A slate roof over the profile L ([n, y] from the front to the back), its slates in rows of two shades, of which the darker lie over the others and are left out from afar, with a gutter, a ridge and the ends of its loft closed.
function rowsRoof(K: FykKit, L: FykLine, c: number, o: { row?: number; ridge?: boolean; roof?: number } = {}) {
  const m = L.length - 1, base = Math.min(L[0][1], L[m][1]) - 0.05, roof = o.roof ?? K.roof; let peak = L[0]; for (const q of L) if (q[1] > peak[1]) peak = q;
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, n = sbRound(Math.hypot(dx, dy) / (o.row ?? 0.8), 1, 9);
    const l = Math.hypot(dx, dy) || 1, row = (u: number, v: number, e: number, k: number) => { const P = (p: number, t: number): FykP => [p, x0 + dx * t - dy / l * e, y0 + dy * t + dx / l * e]; houseQuad(K, P(0, u), P(K.w, u), P(K.w, v), P(0, v), [0, -dy, dx], shade(roof, k)); };
    row(0, 1, 0, 1.04); kitFine(K, () => { for (let j = 1; j < n; j += 2) row(j / n, (j + 1) / n, 0.02, 0.96); });
    for (const [p, h] of [[0, -1], [K.w, 1]] as const) { houseTri(K, [p, x0, base], [p, x1, base], [p, x1, y1], [h, 0, 0], shade(c, 0.9)); houseTri(K, [p, x0, base], [p, x1, y1], [p, x0, y0], [h, 0, 0], shade(c, 0.9)); }
  }
  if (o.ridge !== false) kitFine(K, () => fykBox(K, 0, K.w, peak[0] - 0.15, peak[0] + 0.15, peak[1] - 0.05, peak[1] + 0.1, shade(roof, 1.45), "ftb"));
  rowsWalls(K, L, c); houseTop(K, peak[1]);
}
// A chimney on the wall between two houses, across the ridge, with its pots in a rank.
function rowsStack(K: FykKit, p: number, n: number, y: number, pots: number, c = K.wall, h = 1.35) {
  const half = 0.16 + Math.max(2, pots) * 0.21; fykBox(K, p, p + 0.72, n - half, n + half, y - 1.4, y + h, shade(c, 0.86), "fblrt", 0x35322f); kitFine(K, () => { fykBox(K, p - 0.07, p + 0.79, n - half - 0.07, n + half + 0.07, y + h - 0.32, y + h - 0.1, shade(c, 1.12), "fblrt");
  for (let i = 0; i < pots; i++) fykPipe(K, p + 0.36, n - half + (i + 0.5) * half * 2 / pots, y + h, y + h + 0.5, 0.13, ROWS_POT, 5); });
}
// The chimneys of a house: one on the wall at its a0, and one at its other end where no neighbour draws it.
function rowsStacks(K: FykKit, n: number, y: number, pots: number, c = K.wall) { for (const e of [0, 1] as const) if ((e === 0) === K.left || K.ends[e] !== "party") rowsStack(K, e ? K.w - 0.75 : 0.03, n, y, pots, c); }
// A sash window in a pale case with a sill and, with `head`, a lintel that throws a shadow. Its middle is at t on a face.
function rowsSash(K: FykKit, G: SbFace, t: number, w: number, u: number, h: number, head = true) {
  const a = t - w / 2, z = t + w / 2, c = K.white; sbQ(G, a - 0.13, z + 0.13, 0.02, u - 0.02, u + h + 0.13, c); sbPic(G, a, z, 0.034, u, u + h, SB_SASH, c, K.cell++);
  const ends = (parts: string) => { sbBar(G, a - 0.2, z + 0.2, u - 0.16, u, 0.14, c, 0, parts); if (head) sbBar(G, a - 0.2, z + 0.2, u + h + 0.12, u + h + 0.3, 0.13, c, 0, parts); }; ends("f"); kitFine(K, () => ends("tu"));
}
const rowsWin = (K: FykKit, m: number, w: number, u: number, h: number, head = true) => { if (m - w / 2 > 0.15 && m + w / 2 < K.w - 0.15) rowsSash(K, K.F, m, w, u, h, head); };
// A cornice across the front, which turns on to a street at its end.
function rowsCornice(K: FykKit, y: number, h: number, out: number, c = K.white, teeth = true) {
  const e = `${K.ends[0] === "street" ? "l" : ""}${K.ends[1] === "street" ? "r" : ""}`; rowsBox(K, K.ends[0] === "street" ? -out : 0, K.w + (K.ends[1] === "street" ? out : 0), -out, 0.02, y, y + h, c, `ft${e}`, "u"); rvhBelt(K, y - 0.3, y, shade(c, 0.9));
  if (teeth) kitFine(K, () => { const n = sbRound(K.w / 0.8, 4, 14); for (let i = 0; i < n; i++) { const p = K.w * (i + 0.5) / n; fykBox(K, p - 0.1, p + 0.1, -out * 0.75, 0, y - 0.24, y, c, "flr"); } });
  for (const q of [0, 1] as const) if (K.ends[q] === "street") rowsLedge(K, houseEnd(K, q), 0.021, K.d, y, y + h, out, c);   // (from where the front's stops)
}
// A dormer that stands on a slope at n, with a lead lid.
function rowsDormer(K: FykKit, m: number, n: number, y: number, w: number, h: number, deep = 1.7) {
  const e = w / 2 + 0.2; fykBox(K, m - e, m + e, n, n + deep, y, y + h + 0.3, K.white, "flr"); rowsBox(K, m - e - 0.12, m + e + 0.12, n - 0.14, n + deep + 0.1, y + h + 0.3, y + h + 0.46, K.white, "ft", "lr", shade(ROWS_LEAD, 1.15)); fykPane(K, K.F, -n + 0.01, { a: m - w / 2, z: m + w / 2, u: y + 0.14, v: y + h + 0.1, k: "w" }, K.white, true);
}
// A plain iron rail before a window or along a balcony, all of which goes when far off.
function rowsRail(K: FykKit, p0: number, p1: number, out: number, y: number, h = 0.95) {
  kitFine(K, () => { fykBox(K, p0, p1, -out, -out + 0.05, y + h - 0.08, y + h, RVH_IRON, "ftlr"); fykBox(K, p0, p1, -out, -out + 0.04, y + 0.08, y + 0.14, RVH_IRON, "f"); const n = sbRound((p1 - p0) / 0.32, 4, 24);
  for (let i = 0; i <= n; i++) { const p = p0 + (p1 - p0) * i / n; sbQ(K.F, Math.max(p0, p - 0.03), Math.min(p1, p + 0.03), out, y, y + h, RVH_IRON); } fykBox(K, p0, p1, -out, 0, y + h - 0.07, y + h, RVH_IRON, "lr"); });
}
// The middles of the windows of an upper storey, along the front, and those of the ground floor clear of the door.
const rowsCols = (K: FykKit) => (K.w > 6.7 ? [K.w * 0.19, K.w * 0.5, K.w * 0.81] : [K.w * 0.27, K.w * 0.73]);
const rowsLow = (K: FykKit) => { const z = K.q0 - 0.15; return z > 3.5 ? [z * 0.27, z * 0.75] : [z * 0.52]; };
const rowsDoor = (K: FykKit, wood = K.white) => { owDoorFar(K.s, K.b); kitFine(K, () => fykDoor(K, { head: 1, wood, stone: ROWS_STEP })); };
const rowsY = (K: FykKit, i: number) => K.h1 + (i - 1) * K.fh;   // the floor of the storey i, from 1

// The back of a house, which is one picture: its plain windows, a door to the yard among them, and a drainpipe beside them.
function rowsYard(K: FykKit, top: number, f: number, c = K.wall) {
  const { w, d } = K, B: SbFace = { ...K.F, n: K.F.n + d, on: 1 }, e = shade(c, 0.9), n = sbRound(w / 2.9, 2, 4), fh = (top - SB_G) / f; sbTiled(B, 0, w, 0, SB_G, fh, f, FACADE.VICT_SASH, e, n, K.cell); K.cell += 3;
  const p = K.left ? w - 0.5 : 0.5; kitFine(K, () => { sbQ(B, p - 0.06, p + 0.06, 0.06, SB_G, top - 0.1, 0x3a3f42); sbBar(B, 0.1, w - 0.1, top - 0.16, top - 0.02, 0.12, 0x3a3f42, 0, "fu"); });
}
// Shutters folded back at both sides of a window, for a house whose model has them.
function rowsShutters(K: FykKit, m: number, w: number, u: number, h: number, c: number) { for (const k of [-1, 1]) { const a = m + k * (w / 2 + 0.36); if (a > 0.3 && a < K.w - 0.3) { sbBar(K.F, a - 0.2, a + 0.2, u, u + h, 0.06, c, 0, "f"); kitFine(K, () => sbBar(K.F, a - 0.2, a + 0.2, u, u + h, 0.06, c, 0, "e")); } } }

// ---- plainterrace --------------------------------------------------------------------------------------
// The common house: brick, two or three windows across, and a slate roof with its ridge along the street. With "open" in `done`, its doorway has no door: the leaf stands out from the frame, at the a0 side with "leaf0". With "bare" its front has neither door nor windows (wonders.ts).
const rowsPlainW = (w: number) => (w > 6.7 ? 1.12 : 1.25);
// The windows of the upper storeys as a stretch of the front and their feet and heads, which wonders.ts fills.
export function rowsPlainWins(b: Building): [a0: number, a1: number, y0: number, y1: number][] {
  const w = b.a1 - b.a0, e = rowsPlainW(w) / 2, h1 = SB_G + ROWS_GH, out: [number, number, number, number][] = [];
  for (let i = 1; i < b.floors; i++) for (const k of w > 6.7 ? [0.19, 0.5, 0.81] : [0.27, 0.73]) { const u = h1 + (i - 1) * ROWS_FH + 0.62; out.push([b.a0 + w * k - e, b.a0 + w * k + e, u, u + (i === 1 ? 1.95 : 1.75)]); } return out;
}
export const rowsPlain: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.25, open = b.done.includes("open");
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, parts: "flr" }); rowsYard(K, top, f); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white);
  const bare = b.done.includes("bare"); if (!bare) for (const m of rowsLow(K)) rowsWin(K, m, rowsLow(K).length > 1 ? 1.1 : 1.4, SB_G + 0.95, 1.85);
  if (!bare) for (const [a, z, u, v] of rowsPlainWins(b)) { const m = (a + z) / 2 - b.a0; rowsWin(K, K.left ? m : w - m, z - a, u, v - u); if (K.Mi(6, 4) === 1 && w <= 6.7) rowsShutters(K, K.left ? m : w - m, z - a, u, v - u, b.accent); }
  rowsCornice(K, top - 0.02, 0.24, 0.34); const L: FykLine = [[-0.12, top + 0.2], [d * 0.48, top + 2.5], [d, top + 0.1]]; rowsRoof(K, L, K.wall); rowsStacks(K, d * 0.48, top + 2.5, 5);
  if (K.Mi(3, 3) === 0) houseQuad(K, [w * 0.4, d * 0.16, top + 0.97], [w * 0.62, d * 0.16, top + 0.97], [w * 0.62, d * 0.3, top + 1.6], [w * 0.4, d * 0.3, top + 1.6], [0, -1, 1], 0x343a42);
  if (bare) return; if (!open) { rowsDoor(K); return; }
  const D = ROWS_DOOR, p = K.pd, c = K.white, x = D.half; for (const k of [-1, 1]) fykBox(K, Math.min(p + k * x, p + k * (x + 0.28)), Math.max(p + k * x, p + k * (x + 0.28)), -0.26, 0, SB_G, D.top, c, "flr");
  fykBox(K, p - x - 0.42, p + x + 0.42, -0.34, 0, D.top, D.top + 0.36, c, "flrtu"); for (const [k, h] of [[0, D.sill], [1, D.sill - 0.18]]) fykBox(K, p - x - 0.1 * k, p + x + 0.1 * k, -0.2 - 0.17 * k, 0, SB_G, h, shade(ROWS_STEP, k ? 1 : 1.1), "ftlr");
  // The leaf, folded back a little short of square to the wall.
  const low = b.done.includes("leaf0") === K.left, h = p + (low ? -1 : 1) * (x + 0.04), q = h + (low ? -1 : 1) * 0.5, n = -0.26, o = n - 1.42, side = low ? 1 : -1;
  for (const k of [1, -1]) { const e = 0.035 * k * side; houseQuad(K, [h + e, n, D.sill], [q + e, o, D.sill], [q + e, o, D.top - 0.05], [h + e, n, D.top - 0.05], [k * side, 0, 0], shade(b.accent, k > 0 ? 1.5 : 1.1)); }
  for (const [u, v] of [[0.25, 1.05], [1.3, 2.35]]) { const e = 0.05 * side, at = (t: number, y: number): FykP => [h + (q - h) * t + e, n + (o - n) * t, D.sill + y]; houseQuad(K, at(0.18, u), at(0.82, u), at(0.82, v), at(0.18, v), [side, 0, 0], shade(b.accent, 0.95)); }
  houseQuad(K, [q - 0.035, o, D.sill], [q + 0.035, o, D.sill], [q + 0.035, o, D.top - 0.05], [q - 0.035, o, D.top - 0.05], [0, -1, 0], shade(b.accent, 1.3));
};

// ---- leadmansard --------------------------------------------------------------------------------------
// A rendered house with a balcony on its first floor and its top storey in a steep lead roof, where dormers look out over a heavy cornice. With "hearth" in `done` its first floor is left plain, for a fireplace (wonders.ts).
export const rowsMansard: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.1, cols = rowsCols(K), low = shade(K.wall, 0.86), y = h1 + 0.12;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, parts: "flr" }); rowsYard(K, top, f); for (const [a, z] of houseLess(0, w, [{ a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }], SB_G, h1)) sbQ(K.F, a, z, 0.012, SB_G, h1, low);
  for (const u of [0.75, 1.5, 2.25, 3]) kitFine(K, () => rvhBelt(K, SB_G + u, SB_G + u + 0.07, shade(low, 0.82)));
  for (const m of rowsLow(K)) rowsWin(K, m, rowsLow(K).length > 1 ? 1.1 : 1.4, SB_G + 0.95, 1.85, false);
  const hearth = b.done.includes("hearth"); for (const m of cols) { if (!hearth) rowsWin(K, m, 1.15, h1 + 0.24, 2.25); for (let i = 2; i < f; i++) rowsWin(K, m, 1.1, rowsY(K, i) + 0.62, 1.75); }
  const a = cols[0] - 1, z = cols[cols.length - 1] + 1; if (!hearth) { rowsBox(K, Math.max(0.1, a), Math.min(w - 0.1, z), -0.82, 0, y - 0.2, y, K.white, "ft", "ulr"); rowsRail(K, Math.max(0.12, a), Math.min(w - 0.12, z), 0.78, y); }
  rowsCornice(K, top, 0.34, 0.5); const t = top + 0.34, L: FykLine = [[0, t], [0.85, t + 2.35], [d * 0.5, t + 2.95], [d - 0.85, t + 2.35], [d, t]];
  rowsRoof(K, L, K.wall); kitFine(K, () => fykBox(K, 0.3, w - 0.3, 0.75, 0.98, t + 2.3, t + 2.46, shade(ROWS_LEAD, 1.4), "ft")); for (const m of cols.length > 2 ? [cols[0], cols[1], cols[2]] : cols) rowsDormer(K, m, 0.16, t + 0.2, 1.05, 1.5);
  rowsStacks(K, d * 0.5, t + 2.95, 6); rowsDoor(K);
};

// ---- orielhouse ----------------------------------------------------------------------------------------
// A house whose best rooms look up and down the street from a canted bay that hangs over the pavement through two storeys.
export const rowsOriel: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.25, m = Math.min(K.q0 - 0.2, w * 0.36), e = Math.min(1.5, m - 0.25), y0 = h1 + 0.12, y1 = rowsY(K, Math.min(3, f)) - 0.05, P = [[m - e, 0], [m - e * 0.55, -0.85], [m + e * 0.55, -0.85], [m + e, 0]] as const;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, parts: "flr" }); rowsYard(K, top, f); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68));
  for (const q of rowsLow(K)) rowsWin(K, q, rowsLow(K).length > 1 ? 1.1 : 1.5, SB_G + 0.95, 1.8);
  fykCurve(K, P, y0, y1, K.white, { levels: f > 2 ? [rowsY(K, 2)] : [], fr: "w", k: "plain" }); fykTaper(K, [m - e + 0.4, m + e - 0.4, -0.05, 0], y0 - 0.55, [m - e, m + e, -0.85, 0], y0, shade(K.white, 0.82), { parts: "flr" });
  fykLid(K, P, [m, 0], y1, [[1, 0], [0.35, 0.5]], ROWS_LEAD, { e: 0.12, edge: K.white, th: 0.14 });
  const r = w - 1.15; for (let i = 1; i < f; i++) { const y = rowsY(K, i) + 0.62; rowsWin(K, r, 1.05, y, 1.8); if (i > 2) rowsWin(K, m, 1.3, y, 1.7); }
  rowsCornice(K, top - 0.02, 0.24, 0.34); const L: FykLine = [[-0.12, top + 0.2], [d * 0.5, top + 2.7], [d, top + 0.1]]; rowsRoof(K, L, K.wall); rowsDormer(K, w * 0.5, d * 0.1, top + 0.55, 1.1, 1.05, 2.2); rowsStacks(K, d * 0.5, top + 2.7, 4); rowsDoor(K);
};

// ---- crowstepgable -----------------------------------------------------------------------------------------
// A house whose gable stands to the street in broad steps, so that its ridge runs back from the front.
export const rowsStep: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.1, n = 4, rise = w * 0.56, m = w / 2;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, parts: "flr" }); rowsYard(K, top, f); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white); rvhBelt(K, top - 0.1, top + 0.1, K.white);
  for (const q of rowsLow(K)) rowsWin(K, q, rowsLow(K).length > 1 ? 1.1 : 1.4, SB_G + 0.95, 1.85); for (let i = 1; i < f; i++) for (const q of rowsCols(K)) rowsWin(K, q, 1.1, rowsY(K, i) + 0.62, 1.75);
  for (let i = 0; i < n; i++) { const e = m * (1 - i / (n + 0.4)), y = top + rise * i / n + (i ? 0.35 : 0), v = top + rise * (i + 1) / n + 0.35; rowsBox(K, m - e, m + e, 0, 0.4, y, v, K.wall, "fb", "lr"); const g = m * (1 - (i + 1) / (n + 0.4)); for (const k of i === n - 1 ? [0] : [-1, 1]) rowsBox(K, k ? Math.min(m + k * e, m + k * g) : m - e, k ? Math.max(m + k * e, m + k * g) : m + e, -0.06, 0.46, v - 0.02, v + 0.14, K.white, "ft", "blr"); }
  rowsSash(K, K.F, m, 1.1, top + 0.55, 1.5); const y = top + rise, sides = [[0.02, m, -1], [m, w - 0.02, 1]] as const;
  for (const [a, z, k] of sides) { const l = Math.hypot(rise, m), row = (u: number, v: number, o: number, tone: number) => { const at = (q: number, t: number): FykP => [(k < 0 ? a + (z - a) * q : z - (z - a) * q) + k * rise / l * o, t, top + (y - top) * q + m / l * o]; houseQuad(K, at(u, 0.36), at(u, d), at(v, d), at(v, 0.36), [k * rise, 0, m], shade(K.roof, tone)); }; row(0, 1, 0, 1.04); kitFine(K, () => { for (const j of [1, 3]) row(j / 5, (j + 1) / 5, 0.02, 0.96); }); }
  houseTri(K, [0, d, top], [w, d, top], [m, d, y], [0, 1, 0], shade(K.wall, 0.93)); kitFine(K, () => fykBox(K, m - 0.15, m + 0.15, 0.4, d, y - 0.05, y + 0.1, shade(K.roof, 1.45), "tlr")); houseTop(K, y); rowsStack(K, m + 0.5, d * 0.7, y - 0.3, 3, K.wall, 1.3); rowsDoor(K);
};

// ---- tallhouse -----------------------------------------------------------------------------------------
// A narrow house of four storeys with one wide window on each, and a flat lead roof behind a parapet. With "drawers" in `done` its upper storeys are left plain (wonders.ts).
export const rowsTall: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.15, m = w / 2, c = K.wall;
  fykMass(K, 0, w, 0, d, SB_G, top, c, { rows: f, parts: "flr" }); rowsYard(K, top, f); for (const [a, z] of [[0.02, 0.42], [w - 0.42, w - 0.02]]) rowsBox(K, a, z, -0.12, 0, h1, top, shade(c, 1.12), "f", "lr"); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white);
  for (const q of rowsLow(K)) rowsWin(K, q, 1.3, SB_G + 0.95, 1.85); const drawers = b.done.includes("drawers"); if (!drawers) for (let i = 1; i < f; i++) { const u = rowsY(K, i) + 0.62; rowsWin(K, m, 1.15, u, 1.85); for (const k of [-1, 1]) if (w > 4.9) rowsWin(K, m + k * 1.28, 0.8, u, 1.85); }
  if (!drawers && K.Mi(4, 2)) { rowsBox(K, m - 1.5, m + 1.5, -0.6, 0, h1 + 0.22, h1 + 0.4, K.white, "ft", "ulr"); rowsRail(K, m - 1.48, m + 1.48, 0.56, h1 + 0.4, 0.85); }
  rowsCornice(K, top - 0.05, 0.3, 0.45); const y = top + 0.25; rowsBox(K, 0, w, 0, 0.3, y, y + 0.75, c, "fbt", "lr", K.white); for (const [a, z] of [[0, 0.3], [w - 0.3, w]]) rowsBox(K, a, z, 0.3, d, top, y + 0.6, c, "lrt", "b", shade(c, 1.15));
  // The lead lies in sheets between rolls and falls to the back.
  const sheet = (i: number, j: number, e: number, k: number) => { const a = 0.3 + (w - 0.6) * i / 5, z = 0.3 + (w - 0.6) * j / 5; houseQuad(K, [a, 0.3, y + 0.2 + e], [z, 0.3, y + 0.2 + e], [z, d, top + 0.05 + e], [a, d, top + 0.05 + e], [0, 0, 1], shade(ROWS_LEAD, k)); }; sheet(0, 5, 0, 1.14); kitFine(K, () => { sheet(1, 2, 0.02, 0.98); sheet(3, 4, 0.02, 0.98); });
  rowsBox(K, m - 0.75, m + 0.75, d * 0.4, d * 0.4 + 1.8, top, y + 0.6, K.white, "ft", "blr", 0x343a42); houseTop(K, y + 1); rowsStacks(K, d * 0.62, y + 0.6, 6); rowsDoor(K);
};

// ---- lowhouse ------------------------------------------------------------------------------------------
// The smallest house: two storeys under a big slate roof with a dormer in it. With "bare" in `done` it has no roof, and with "lid" the roof is all there is of it, for a house whose roof lifts (wonders.ts).
export const rowsSmall: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d } = K, top = rowsY(K, 2) + 0.05, L: FykLine = [[-0.15, top], [d * 0.5, top + 3], [d, top]];
  if (!b.done.includes("lid")) {
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: 2, parts: "flr" }); rowsYard(K, top, 2); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); for (const q of rowsLow(K)) rowsWin(K, q, rowsLow(K).length > 1 ? 1.1 : 1.5, SB_G + 0.95, 1.8); for (const q of rowsCols(K)) rowsWin(K, q, 1.15, rowsY(K, 1) + 0.6, 1.65, false);
  rowsDoor(K); if (b.done.includes("bare")) return;
  }
  rowsBox(K, 0, w, -0.28, 0, top - 0.16, top + 0.06, K.white, "ft", "u"); rowsRoof(K, L, K.wall); if (!b.done.includes("lid") && K.Mi(5, 3)) rowsDormer(K, w * 0.5, d * 0.13, top + 0.75, 1.3, 1.15, 2.2); rowsStacks(K, d * 0.5, top + 3, 4);
};

// ---- the corners ---------------------------------------------------------------------------------------
// The steep roof of a corner house: it slopes to both streets and to the yard, and stands up against its neighbour.
function rowsHip(K: FykKit, y: number, h: number, c: number, run: number) {
  const { w, d } = K, l = K.ends[0] === "party" ? 0 : 1, r = K.ends[1] === "party" ? 0 : 1, m = 3; let lo = [0, w, 0, d] as [number, number, number, number], v = y;
  const parts = `fb${l ? "l" : ""}${r ? "r" : ""}`, at = (q: number, e: number) => [l * (q - e), w - r * (q - e), q - e, d - q + e] as [number, number, number, number]; fykTaper(K, lo, v, at(run, 0), y + h, shade(c, 1.04), { parts }); kitFine(K, () => fykTaper(K, at(run / m, 0.025), y + h / m, at(run * 2 / m, 0.025), y + h * 2 / m, shade(c, 0.9), { parts, under: 0 })); lo = at(run, 0); v = y + h;
  const n = d / 2, e = Math.min(2.4, w * 0.3), A: FykP = [l ? lo[0] + e : 0, n, v + 0.75], B: FykP = [r ? lo[1] - e : w, n, v + 0.75], top = shade(ROWS_LEAD, 1.1);
  houseQuad(K, [lo[0], lo[2], v], [lo[1], lo[2], v], B, A, [0, -0.3, 1], top); houseQuad(K, [lo[0], lo[3], v], [lo[1], lo[3], v], B, A, [0, 0.3, 1], shade(top, 0.9)); if (l) houseTri(K, [lo[0], lo[2], v], [lo[0], lo[3], v], A, [-0.3, 0, 1], shade(top, 0.95)); if (r) houseTri(K, [lo[1], lo[2], v], [lo[1], lo[3], v], B, [0.3, 0, 1], shade(top, 0.95));
  const L: FykLine = [[0, y], [run, v], [n, v + 0.75], [d - run, v], [d, y]]; for (const k of [0, 1] as const) if (K.ends[k] === "party") { for (let i = 0; i < 4; i++) { const p = k ? w : 0; houseQuad(K, [p, L[i][0], y], [p, L[i + 1][0], y], [p, L[i + 1][0], L[i + 1][1]], [p, L[i][0], L[i][1]], [k ? 1 : -1, 0, 0], shade(K.wall, 0.9)); } rowsWall(K, k ? w - 0.3 : 0.01, k ? w - 0.01 : 0.3, L, K.wall, 0.38, 0.035); rowsStack(K, k ? w - 0.75 : 0.03, n, v + 0.75, 5); }
  kitFine(K, () => fykBox(K, l ? lo[0] : 0, r ? lo[1] : w, lo[2] - 0.05, lo[2] + 0.16, v - 0.04, v + 0.12, shade(ROWS_LEAD, 1.4), "ft")); houseTop(K, v + 1);
}
// Pale stones up the corner between the two fronts, long and short by turns. From afar they are one pale strip.
function rowsQuoins(K: FykKit, y0: number, y1: number) {
  const e = kitCorner(K), S = houseEnd(K, e), n = Math.round((y1 - y0) / 0.5), P = (t: number) => (e ? K.w - t : t), front = (a: number, z: number, o: number, u: number, v: number, c: number) => sbQ(K.F, Math.min(P(a), P(z)), Math.max(P(a), P(z)), o, u, v, c), pale = shade(K.white, 0.95);
  front(0, 0.45, 0.022, y0, y1 - 0.06, K.white); sbQ(S, 0, 0.45, 0.022, y0, y1 - 0.06, pale);
  kitFine(K, () => { for (let i = 0; i < n; i++) { const u = y0 + (y1 - y0) * i / n, v = u + (y1 - y0) / n - 0.06, a = i % 2 ? 0.75 : 0.45, z = i % 2 ? 0.45 : 0.75; if (i % 2) front(0.45, a, 0.022, u, v, K.white); else sbQ(S, 0.45, z, 0.022, u, v, pale); if (i < n - 1) { front(0, a, 0.034, v, v + 0.06, shade(K.wall, 0.9)); sbQ(S, 0, z, 0.034, v, v + 0.06, shade(K.wall, 0.86)); } } });
}
// A house on a corner, with a front to each street: rows of windows on both, a cornice and a steep roof with dormers that turn with it.
export const rowsCorner: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.1, S = houseEnd(K, kitCorner(K)), q = sbRound(d / 3.1, 2, 4);
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, sd: ".", parts: "flr" }); rowsYard(K, top, f); rvhBelt(K, SB_G, SB_G + 0.5, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white); rowsQuoins(K, SB_G + 0.55, top - 0.35);
  for (const m of rowsLow(K)) rowsWin(K, m, 1.15, SB_G + 0.95, 1.85); for (let i = 1; i < f; i++) for (const k of [0.17, 0.5, 0.83]) rowsWin(K, w * k, 1.15, rowsY(K, i) + 0.62, i === 1 ? 1.95 : 1.75);
  for (let i = 0; i < f; i++) for (let j = 0; j < q; j++) rowsSash(K, S, d * (j + 0.55) / (q + 0.1), 1.15, i ? rowsY(K, i) + 0.62 : SB_G + 0.95, i === 1 ? 1.95 : 1.8);
  rowsCornice(K, top, 0.34, 0.5); const t = top + 0.34; rowsHip(K, t, 2.3, K.roof, 0.95); for (const k of [0.27, 0.73]) rowsDormer(K, w * k, 0.18, t + 0.2, 1.05, 1.4);
  const e = kitCorner(K); for (const k of [0.3, 0.7]) { const n = d * k, p0 = e ? w - 1.8 : 0.18, p1 = e ? w - 0.18 : 1.8; fykBox(K, p0, p1, n - 0.72, n + 0.72, t + 0.2, t + 1.9, K.white, e ? "fbr" : "fbl"); rowsBox(K, p0 - 0.1, p1 + 0.1, n - 0.84, n + 0.84, t + 1.9, t + 2.06, K.white, "t", "fblr", shade(ROWS_LEAD, 1.15)); sbPic(S, n - 0.52, n + 0.52, -0.15, t + 0.34, t + 1.75, SB_SASH, K.white, K.cell++); }
  rowsDoor(K);
};
// A plain shop on a corner under one storey of rooms: a dark timber front with a wide window to each street. With "open" in `done` its window by the corner has no glass drawn, and shows a bare room that is lit after dark.
export const rowsShop: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd, 4.4), { w, d, h1, F } = K, top = h1 + (b.floors - 1) * K.fh + 0.1, e = kitCorner(K), S = houseEnd(K, e), X = ROWS_SHOP, open = b.done.includes("open"), c = b.accent, room = ROWS_ROOM;
  const P = (t: number) => (e ? w - t : t), zf = Math.min(X.wide, e ? w - K.q1 - 0.25 : K.q0 - 0.25), span = (a: number, z: number) => [Math.min(P(a), P(z)), Math.max(P(a), P(z))] as const, [f0, f1] = span(X.a, zf);
  if (open) {
    // The two walls with an opening in each, and the other two whole. The upper storey starts at the ceiling.
    fykMass(K, 0, w, 0, d, SB_G, h1, K.wall, { rows: 1, parts: e ? "bl" : "br" }); for (const [G, L, a, z] of [[F, w, f0, f1], [S, d, X.a, X.side]] as const) { const sh = G === F ? 1 : 0.95; for (const [t0, t1, u, v] of [[0, a, SB_G, h1], [z, L, SB_G, h1], [a, z, SB_G, X.low], [a, z, X.high, h1]]) if (t1 - t0 > 0.02) fykSkinQ(G, t0, t1, 0, u, v, shade(K.wall, sh), K.skin, G === F && K.E ? { a: K.pd - K.lane, z: K.pd + K.lane, u: 0, v: K.ky - 0.35, k: "" } : undefined); }
    const [r0, r1] = span(0.06, zf + 0.25), y0 = X.low - 0.06, y1 = X.high + 0.15, n1 = X.deep, q = (A: FykP, B: FykP, C: FykP, D: FykP, h: FykP, col: number) => houseQuad(K, A, B, C, D, h, col, KIT_SHINE);
    q([r0, n1, y0], [r1, n1, y0], [r1, n1, y1], [r0, n1, y1], [0, -1, 0], room); const p = e ? r0 : r1; q([p, 0.06, y0], [p, n1, y0], [p, n1, y1], [p, 0.06, y1], [e ? 1 : -1, 0, 0], shade(room, 0.85)); q([r0, 0.06, y0], [r1, 0.06, y0], [r1, n1, y0], [r0, n1, y0], [0, 0, 1], 0x5f5244); q([r0, 0.06, y1], [r1, 0.06, y1], [r1, n1, y1], [r0, n1, y1], [0, 0, -1], shade(room, 0.95));
  } else fykMass(K, 0, w, 0, d, SB_G, h1, K.wall, { rows: 1, sd: ".", parts: "flr" });
  fykMass(K, 0, w, 0, d, h1, top, K.wall, { rows: b.floors - 1, sd: ".", parts: "flr" }); if (!open) rowsYard(K, top, b.floors); else fykMass(K, 0, w, 0, d, h1, top, K.wall, { rows: b.floors - 1, parts: "b" });
  // The timber round each window: a stall under it, posts beside it, and the fascia and its ledge over both fronts.
  const front = (G: SbFace, a: number, z: number, L: number) => {
    sbBar(G, a - 0.22, z + 0.22, SB_G, X.low, 0.03, c, 0, "f"); kitFine(K, () => { for (const t of [a - 0.22, z]) sbBar(G, t, t + 0.22, X.low, X.high, 0.03, c, 0, "f"); }); if (!open) { fykPane(K, G, 0.02, { a, z, u: X.low, v: X.high, k: "g" }, c, false, c); sbQ(G, a, z, 0.075, X.high - 1.1, X.high, ROWS_BLIND); }
    sbQ(G, 0, L, 0.03, X.high, h1 - 0.12, c); rowsLedge(K, G, 0, L, h1 - 0.14, h1 + 0.08, 0.3, K.white);
  };
  front(F, f0, f1, w); front(S, X.a, X.side, d); { const g = e ? (K.q1 + f0) / 2 : (K.q0 + f1) / 2; if (Math.abs(g - (e ? f0 : f1)) > 0.95) rowsWin(K, g, 1.05, SB_G + 1.1, 1.75); } if (d > X.side + 3) rowsSash(K, S, (X.side + d) / 2 + 0.2, 1.15, SB_G + 1.1, 1.75);
  for (let i = 1; i < b.floors; i++) { const u = h1 + (i - 1) * K.fh + 0.62; for (const k of [0.17, 0.5, 0.83]) rowsWin(K, w * k, 1.15, u, 1.75); for (const k of [0.2, 0.5, 0.8]) rowsSash(K, S, d * k, 1.15, u, 1.75); }
  rowsQuoins(K, h1 + 0.2, top - 0.35); rowsCornice(K, top, 0.3, 0.45); rowsHip(K, top + 0.3, 1.7, K.roof, 1.9); owDoorFar(s, b); kitFine(K, () => fykDoor(K, { hood: false, wood: c, stone: ROWS_STEP }));
};

// ---- backrow -------------------------------------------------------------------------------------------
// A house of the rows behind the street, which is seen from over the roofs alone: its two fronts are one picture each, and its roof is as the others'. With "far" in `done` its chimney has no pots and its slates lie in fewer rows.
export const rowsBack: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d } = K, f = b.floors, far = b.done.includes("far"), top = SB_G + f * 3, n = sbRound(w / 2.7, 2, 3), c = K.wall, L: FykLine = [[0, top], [d * 0.5, top + 2.4], [d, top]], B: SbFace = { ...K.F, n: K.F.n + d, on: 1 };
  sbTiled(K.F, 0, w, 0, SB_G, 3, f, FACADE.VICT_SASH, c, n, K.cell); sbTiled(B, 0, w, 0, SB_G, 3, f, FACADE.VICT_SASH, shade(c, 0.94), n, K.cell + 5);
  for (const e of [0, 1] as const) sbQ(houseEnd(K, e), 0, d, 0, SB_G, top, shade(c, 0.9)); rowsRoof(K, L, c, { row: far ? 2.6 : 1.3, ridge: false }); const e = K.left ? 0 : 1; rowsStack(K, e ? w - 0.75 : 0.03, d * 0.5, top + 2.4, far ? 0 : 3, c, 1.1); kitFine(K, () => fykBox(K, 0, w, -0.12, 0, top - 0.1, top + 0.06, K.white, "ft"));
  // The wall of its yard.
  if (b.done.includes("yard")) { sbFlat(K.F, 0, 0.25, -d - 5, -d, SB_G + 1.9, shade(c, 1.05)); fykBox(K, 0.02, 0.24, d, d + 5, SB_G, SB_G + 1.9, shade(c, 0.85), "lr"); }
};

// ---- rowflats ------------------------------------------------------------------------------------------
// A house of flats, which passes for a pair of terrace houses: one door in the middle lights a stair over it, and every storey has its windows in twos.
export const rowsFlats: SbDraw = (b, _g, s, rnd) => {
  const K = rowsKit(b, s, rnd), { w, d, h1 } = K, f = b.floors, top = rowsY(K, f) + 0.25, m = K.pd, two = w > 11.6 ? [0.13, 0.37] : [0.25], pale = K.Mi(2, 2) > 0;
  fykMass(K, 0, w, 0, d, SB_G, top, K.wall, { rows: f, parts: "flr" }); rowsYard(K, top, f); rvhBelt(K, SB_G, SB_G + 0.45, shade(K.wall, 0.68)); rvhBelt(K, h1 - 0.02, h1 + 0.2, K.white);
  if (pale) for (const [a, z] of houseLess(0, w, [{ a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }], SB_G, h1)) sbQ(K.F, a, z, 0.012, SB_G + 0.45, h1 - 0.02, shade(K.white, 0.97));
  const halves = [[0, K.q0], [K.q1, w]] as const;
  for (let i = 0; i < f; i++) { const u = i ? rowsY(K, i) + 0.62 : SB_G + 0.95, h = i === 1 ? 1.95 : i ? 1.75 : 1.85; for (const [a, z] of halves) for (const t of two.length > 1 ? [0.27, 0.74] : [0.5]) rowsWin(K, a + (z - a) * t, two.length > 1 ? 1.15 : 1.5, u, h); if (i) rowsWin(K, m, 1.05, u - 0.3, 1.75, i === 1); }
  rowsCornice(K, top - 0.02, 0.28, 0.4); const L: FykLine = [[-0.12, top + 0.24], [d * 0.5, top + 2.7], [d, top + 0.1]]; rowsRoof(K, L, K.wall);
  for (const k of [0.25, 0.75]) rowsDormer(K, w * k, d * 0.11, top + 0.62, 1.2, 1.1, 2.2); rowsStacks(K, d * 0.5, top + 2.7, 6); rowsStack(K, w / 2 - 0.36, d * 0.5, top + 2.7, 6);
  if (K.Mi(7, 3)) { rowsBox(K, m - 1.35, m + 1.35, -0.75, 0, h1 + 0.2, h1 + 0.36, K.white, "ft", "ulr"); rowsRail(K, m - 1.33, m + 1.33, 0.71, h1 + 0.36, 0.8); }
  rowsDoor(K);
};
