// Building types: the shops and works of Gray Haven, a fishing town of silver boards and shingles (docs/long-day-histories.md, tools/streethistory.ts).
//
// They are drawn with the kit of streetgrey.ts, whose header says how a building's lengths are measured. Each type has one idea, and its model picks one of some designs of it.
// A shop keeps the metre of wall over its windows, up to its ground floor's ceiling (GykKit.h1), flat and clear for the sign the city hangs there.
import type { BuildingType } from "./streetbuild.ts";
import type { SbDraw, SbFace } from "./streetblocks.ts";
import type { GykKit, GykLine, GykPt, GykSkin, GykSpec } from "./streetgrey.ts";
import { lerpColor, shade } from "./colour.ts";
import { SB_G, SB_LOW, sbFlat, sbQ, sbRound } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { GYK_FLOATS, GYK_LAMP, GYK_ROPE, GYK_WHITE, gykBack, gykBar, gykBox, gykChimney, gykClad, gykCone, gykDoor, gykDormer, gykDrum, gykFine, gykGable, gykGambrel, gykHeight, gykHi, gykHip, gykHoist, gykKeel, gykLamp, gykLo, gykMass, gykNet, gykPane, gykParapet, gykPipe, gykQuad, gykRail, gykRear, gykRoof, gykRow, gykShopWin, gykSide, gykSoffit, gykSplit, gykStair, gykStart, gykTop, gykTri } from "./streetgrey.ts";
import { houseEnd, houseHole, houseOut, houseY } from "./kit/house.ts";
import { KIT_SHINE, kitCorner } from "./kit/kit.ts";

// ---- pieces ----------------------------------------------------------------------------------------------
const gysBrick = 0x8a6a5c, gysIron = 0x3a4246;
const gysEach = (K: GykKit, m = 2.7) => (K.W > 18 ? m * 1.5 : K.big ? m * 1.2 : m);   // how far apart a front's windows stand
const gysRow = (K: GykKit, len: number, k = "w", m = 2.7) => gykRow(len, k, gysEach(K, m), 1, 9);
// A row with `mid` in its middle and an equal count of `k` on both sides.
const gysMid = (K: GykKit, len: number, k: string, mid: string, m = 2.7) => { const n = sbRound((len / gysEach(K, m) - 1) / 2, len > 5 ? 1 : 0, 4); return k.repeat(n) + mid + k.repeat(n); };
// The walls of a part of the building. A part that does not hold the door is drawn as if there were none, so that it takes no cut for a recess that is not in it. A shop's end on a street is left clear for its windows.
const gysMass = (K: GykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, o: GykSpec = {}) => gykMass(K.pd > p0 && K.pd < p1 ? K : { ...K, N: 99 }, p0, p1, n0, n1, y0, y1, c, K.b.shop ? { sd: ".", ...o } : o);
function gysBody(K: GykKit, p0: number, p1: number, o: { up?: string; c2?: number } = {}) { gysMass(K, p0, p1, 0, K.d, SB_G, K.h1); if (K.f > 1) gykMass(K, p0, p1, 0, K.d, K.h1, houseY(K, K.f), o.c2 ?? K.wall, { fr: o.up ?? ".", rows: K.f - 1 }); }
// Its eaves to the street: from the eave at `top` to a ridge `rise` over it at `at` of the depth, and down to `back` under the eave.
function gysEaves(K: GykKit, p0: number, p1: number, top: number, rise: number, o: { at?: number; back?: number; n0?: number; n1?: number; c?: number } = {}) {
  const n0 = o.n0 ?? 0, n1 = o.n1 ?? K.d, b = o.back ?? 0; gykRoof(K, "P", [[n0 - 0.4, top - 0.18], [n0 + (n1 - n0) * (o.at ?? 0.45), top + rise], [n1, top - b - 0.05]], p0, p1, { base: top - b, span: [n0, n1], o0: p0 > K.a + 0.1 ? 0 : 0.18, o1: p1 < K.z - 0.1 ? 0 : 0.18, c: o.c });
}
// `n` gables end on to the street over p0..p1 with valleys between, each second one `alt` higher; `win` is the letter of the window in each, and `at` where its ridge is.
function gysGables(K: GykKit, p0: number, p1: number, n: number, top: number, rise: number, o: { n0?: number; n1?: number; win?: string; ww?: number; alt?: number; at?: number; c?: number; end?: number; o0?: number; k?: GykSkin } = {}) {
  const w = (p1 - p0) / n, at = o.at ?? 0.5; for (let i = 0; i < n; i++) {
    const a = p0 + w * i, z = a + w, h = rise + (i % 2 ? o.alt ?? 0 : 0), m = a + w * at, v0 = i || p0 > K.a + 0.1 ? 0 : 0.3, v1 = i < n - 1 || p1 < K.z - 0.1 ? 0 : 0.3, W = o.ww ?? (o.win === "l" ? 1.5 : 0.95), skew = at < 0.4 || at > 0.6, H = Math.min(1.9, h * 0.45, skew ? h * (1 - (w * 0.22 + W / 2) / (w * Math.max(at, 1 - at))) - 0.62 : 9);
    const L: GykLine = [[a - v0, top - v0 * Math.min(1.2, h / Math.max(0.2, m - a)) * 0.8], [m, top + h], [z + v1, top - v1 * Math.min(1.2, h / Math.max(0.2, z - m)) * 0.8]];
    gykRoof(K, "N", L, o.n0 ?? 0, o.n1 ?? K.d, { base: top, span: [a, z], c: o.c, end: o.end, o0: o.o0, k: o.k, wins: o.win && h > 1.7 ? [houseHole(m + (at < 0.4 ? w * 0.22 : at > 0.6 ? -w * 0.22 : 0), W, top + 0.3, top + 0.3 + H, o.win)] : [] });
  }
}
// A flat roof with its coping.
const gysFlat = (K: GykKit, p0: number, p1: number, n0: number, n1: number, y: number, c = K.trim, h = 0.24, out = 0.12) => gykBox(K, p0 - out, p1 + out, n0 - out, Math.min(K.d, n1 + 0.02), y, y + h, c, "fblrt", shade(K.roof, 1.1));
// A boarded front that stands up over y0 before the roof. X is its head: how far along (0 to 1) and how high.
function gysFalse(K: GykKit, p0: number, p1: number, y0: number, X: readonly (readonly [number, number])[], c = K.wall, trim = K.trim, th = 0.32) {
  const at = (i: number): [number, number] => [p0 + (p1 - p0) * X[i][0], y0 + X[i][1]], k: GykSkin = K.skin === "lap" ? "batten" : K.skin, e = 0.1; let hi = 0;
  for (let i = 1; i < X.length; i++) {
    const [a, u] = at(i - 1), [z, v] = at(i); hi = Math.max(hi, u, v);
    if (z - a > 0.02) { gykClad(K, [a, 0, y0], [z, 0, y0], [z, 0, v], [a, 0, u], [0, -1, 0], c, k); gykClad(K, [a, th, y0], [z, th, y0], [z, th, v], [a, th, u], [0, 1, 0], shade(c, 0.8), "plain"); gykQuad(K, [a, -e, u + 0.04], [z, -e, v + 0.04], [z, th, v + 0.04], [a, th, u + 0.04], [0, 0, 1], shade(trim, 1.04)); }
    else gykQuad(K, [a, 0, u], [a, th, u], [a, th, v], [a, 0, v], [v > u ? -1 : 1, 0, 0], shade(trim, 0.92));
    gykFine(K, () => { if (z - a > 0.02) { gykQuad(K, [a, -e, u - 0.22], [z, -e, v - 0.22], [z, -e, v + 0.04], [a, -e, u + 0.04], [0, -1, 0], trim); gykQuad(K, [a, -e, u - 0.22], [z, -e, v - 0.22], [z, 0, v - 0.22], [a, 0, u - 0.22], [0, 0, -1], shade(trim, 0.7)); } });
  }
  for (const [i, h] of [[0, -1], [X.length - 1, 1]] as const) { const [p, v] = at(i); if (v - y0 > 0.02) gykQuad(K, [p, 0, y0], [p, th, y0], [p, th, v + 0.04], [p, 0, v + 0.04], [h, 0, 0], shade(c, 0.94)); } gykTop(hi);
}
const gysArc = (n: number, f: (u: number) => number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [i / n, f(i / n)]);
// The stretches of the front clear of the entrance, cut into bays of about `each` m.
function gysBays(K: GykKit, each: number, p0 = K.a, p1 = K.z): [number, number][] {
  const out: [number, number][] = []; for (const [a, z] of [[p0 + 0.3, Math.min(p1 - 0.3, K.q0 - 0.2)], [Math.max(p0 + 0.3, K.q1 + 0.2), p1 - 0.3]]) { const n = sbRound((z - a) / each, 1), w = (z - a) / n; if (w > 1.5) for (let i = 0; i < n; i++) out.push([a + w * i + 0.18, a + w * (i + 1) - 0.18]); } return out;
}
// A great door on the front: boarded in two leaves, or a roll door of slats.
function gysGate(K: GykKit, t0: number, t1: number, y1: number, c = K.red === GYK_WHITE && K.M(51) < 0.5 ? K.sea : K.red, roll = false) {
  const F = K.F, o = -K.N, m = (t0 + t1) / 2, u = SB_G + 0.02; sbQ(F, t0, t1, o + 0.045, u, y1, c); gykFine(K, () => {
    sbQ(F, t0 - 0.14, t1 + 0.14, o + 0.035, u, y1 + 0.16, K.pale); if (roll) { for (let i = 1; i < 5; i++) { const y = u + (y1 - u) * i / 5; sbQ(F, t0, t1, o + 0.058, y - 0.03, y + 0.03, shade(c, 0.76)); } sbQ(F, t0 + 0.3, t1 - 0.3, o + 0.072, y1 - 0.5, y1 - 0.2, 0x33454f); return; }
    sbQ(F, m - 0.03, m + 0.03, o + 0.09, u, y1, shade(c, 0.55)); for (const y of [u + 0.3, y1 - 0.45]) sbQ(F, t0 + 0.06, t1 - 0.06, o + 0.06, y, y + 0.14, shade(c, 0.78)); const h = y1 - u - 0.9; for (const k of [-1, 1]) { const a = m + k * 0.1, z = k < 0 ? t0 + 0.1 : t1 - 0.1; gykQuad(K, [a, -o - 0.074, u + 0.44], [z, -o - 0.074, u + 0.44 + h], [z, -o - 0.074, u + 0.58 + h], [a, -o - 0.074, u + 0.58], [0, -1, 0], shade(c, 0.78)); }
  });
}
// The ground floor of a shop, in one of four ways: a long run of glass, single windows with wall between, windows beside a red boarded door, or two broad groups. Each has a small cornice.
function gysFront(K: GykKit, o: { y1?: number; trim?: number; p0?: number; way?: number } = {}) {
  const y1 = o.y1 ?? SB_G + 2.75, way = o.way ?? K.Mi(50, 4), t = o.trim ?? K.trim, B = gysBays(K, [99, 3.9, 5, 8][way], o.p0 ?? K.a), run = (F: SbFace, a: number, z: number, at: number) => { gykShopWin(K, F, a, z, at, y1, t); gykFine(K, () => { sbQ(F, a - 0.1, z + 0.1, at + 0.13, y1 + 0.15, y1 + 0.29, t); sbFlat(F, a - 0.1, z + 0.1, at, at + 0.13, y1 + 0.29, t); }); };
  for (const [i, [a, z]] of B.entries()) if (way === 2 && B.length > 1 && i === (K.pd > K.w / 2 ? 0 : B.length - 1)) { const m = (a + z) / 2, r = Math.min(1.7, (z - a) / 2); gysGate(K, m - r, m + r, y1 + 0.05); } else run(K.F, a, z, -K.N);
  for (const e of [0, 1] as const) if (K.ends[e] === "street") { const at = e ? K.z - K.w : -K.a, z = K.d - 0.5, n = way % 2 ? sbRound(z / 4.2, 2, 4) : 2, w = (z - 0.5) / n; for (let i = 0; i < n; i++) run(houseEnd(K, e), 0.5 + w * i + 0.25, 0.5 + w * (i + 1) - 0.25, at); }
}
// White blocks up both corners of the front.
const gysQuoins = (K: GykKit, p0: number, p1: number, y0: number, y1: number) => gykFine(K, () => { const n = p1 - p0 < 5.5 ? 0 : Math.min(9, Math.floor((y1 - y0) / 0.62)); for (let i = 0; i < n; i++) { const w = i % 2 ? 0.27 : 0.43, y = y0 + 0.08 + (y1 - y0) * i / n; sbQ(K.F, p0 + 0.02, p0 + w, 0.045, y, y + 0.36, K.pale); sbQ(K.F, p1 - w, p1 - 0.02, 0.045, y, y + 0.36, K.pale); } });
// A bay window that stands out over the pavement from y0 to y1, under a roof of its own.
function gysBay(K: GykKit, p: number, w: number, y0: number, y1: number, o: { k?: string; out?: number; c?: number; rise?: number } = {}) {
  const n = houseOut(K, y0, -(o.out ?? 0.7)), c = o.c ?? K.trim, h = w * 0.3, a = p - w / 2, z = p + w / 2; if (n > -0.25) { gykPane(K, K.F, 0, houseHole(p, w * 0.8, y0 + 0.6, y1 - 0.3, o.k ?? "p")); return; }
  const P = (q: number, m: number, y: number): GykPt => [q, m, y], S = [[a, 0], [a + h * 0.6, n], [z - h * 0.6, n], [z, 0]]; gykTop(y1);
  for (let i = 0; i < 3; i++) { const [a0, m0] = S[i], [a1, m1] = S[i + 1]; gykQuad(K, P(a0, m0, y0), P(a1, m1, y0), P(a1, m1, y1), P(a0, m0, y1), [i - 1, i === 1 ? -1 : -0.3, 0], shade(c, i === 1 ? 1 : 0.93)); gykTri(K, P(a0, m0, y1), P(a1, m1, y1), P(p, 0, y1 + (o.rise ?? 0.6)), [i - 1, -1, 1], K.roof); gykFine(K, () => gykTri(K, P(a0, m0, y0), P(a1, m1, y0), P(p, 0, y0 - 0.02), [0, 0, -1], shade(c, 0.6))); }
  gykPane(K, K.F, -n, { a: a + h * 0.6 + 0.16, z: z - h * 0.6 - 0.16, u: y0 + 0.65, v: y1 - 0.22, k: o.k ?? "p" });
}
// Canvas over the shop windows, on a shop whose owner has put it up.
function gysAwning(K: GykKit) {
  if (!K.b.done.includes("awning")) return; const y = SB_LOW + 0.03, n = houseOut(K, y, -0.95); if (n > -0.35) return;
  for (const [a, z] of gysBays(K, 4.5)) { gykQuad(K, [a, n, y], [z, n, y], [z, K.N - 0.07, y + 0.55], [a, K.N - 0.07, y + 0.55], [0, -1, 1], K.sea); gykFine(K, () => gykQuad(K, [a, n, y - 0.02], [z, n, y - 0.02], [z, K.N - 0.07, y + 0.52], [a, K.N - 0.07, y + 0.52], [0, 1, -1], shade(K.sea, 0.6))); }
}
// A raised light along a ridge, over p0..p1 and n0..n1 from y up: a band of glass or louvres under its own roof.
function gysMonitor(K: GykKit, p0: number, p1: number, n0: number, n1: number, y: number, h: number, k = "h", rise = 0.7) {
  gykMass(K, p0, p1, n0, n1, y, y + h, K.wall, { fr: k === "h" ? "h" : gysRow(K, p1 - p0, k, 2), parts: "fblr", bare: true, sd: "." }); gykRoof(K, "P", [[n0 - 0.25, y + h - 0.05], [(n0 + n1) / 2, y + h + rise], [n1 + 0.25, y + h - 0.05]], p0, p1, { base: y + h, span: [n0, n1], o0: 0.15, o1: 0.15, th: 0.14 });
}
// A louvred vent: a tall box with a cap.
function gysVent(K: GykKit, p: number, n: number, w: number, y: number, h: number, c = K.wall, cap = K.roof) {
  const r = w / 2; gykBox(K, p - r, p + r, n - r, n + r, y, y + h, c, "fblr"); gykPane(K, K.F, r - n, houseHole(p, w * 0.7, y + h * 0.42, y + h - 0.12, "v")); gykHip(K, [p - r - 0.14, p + r + 0.14, n - r - 0.14, n + r + 0.14], y + h, [p - 0.02, p + 0.02, n - 0.02, n + 0.02], y + h + w * 0.62, cap, { k: "plain" });
}
// A round stack of a boiler or a smokehouse, with its bands.
function gysStack(K: GykKit, p: number, n: number, y: number, h: number, r: number, c: number, iron = false) {
  gykDrum(K, p, n, r, y, y + h, c, { sides: 7, r1: r * (iron ? 1 : 0.72), k: iron ? undefined : "brick", top: 0x2c2a28 }); gykFine(K, () => { if (iron) for (const f of [0.45, 0.9]) gykDrum(K, p, n, r * 1.12, y + h * f, y + h * f + 0.14, shade(c, 0.7), { sides: 7 }); else gykDrum(K, p, n, r * 0.94, y + h - 0.7, y + h - 0.3, shade(c, 1.25), { sides: 7, top: shade(c, 0.9), under: shade(c, 0.6) }); });
}
// A water tank on legs.
function gysTank(K: GykKit, p: number, n: number, y: number, leg: number, r: number, h: number, c: number) {
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) gykBar(K, [p + i * r * 0.8, n + j * r * 0.8, y], [p + i * r * 0.62, n + j * r * 0.62, y + leg], 0.2, gysIron, 3); gykFine(K, () => { for (const i of [-1, 1]) gykBar(K, [p - i * r * 0.76, n - r * 0.76, y + 0.2], [p + i * r * 0.64, n - r * 0.64, y + leg - 0.2], 0.1, gysIron); });
  gykDrum(K, p, n, r, y + leg, y + leg + h, c, { sides: 9, under: shade(c, 0.5) }); gykFine(K, () => { for (const f of [0.2, 0.72]) gykDrum(K, p, n, r * 1.03, y + leg + h * f, y + leg + h * f + 0.12, shade(c, 0.66), { sides: 9 }); }); gykCone(K, p, n, r * 1.12, y + leg + h, r * 0.65, K.roof, 9);
}
// A closed bridge on a slope along the front, from (p0, y0) to (p1, y1), its near side at n.
function gysBridge(K: GykKit, p0: number, y0: number, p1: number, y1: number, n: number, w: number, h: number, c: number) {
  for (const [q, k, e] of [[n, -1, 1], [n + w, 1, 0.9]]) gykClad(K, [p0, q, y0], [p1, q, y1], [p1, q, y1 + h], [p0, q, y0 + h], [0, k, 0], shade(c, e), "metal");
  gykQuad(K, [p0, n - 0.1, y0 + h], [p1, n - 0.1, y1 + h], [p1, n + w + 0.1, y1 + h], [p0, n + w + 0.1, y0 + h], [0, 0, 1], K.roof); gykQuad(K, [p0, n, y0], [p1, n, y1], [p1, n + w, y1], [p0, n + w, y0], [0, 0, -1], shade(c, 0.55)); gykSide(K, p1, Math.sign(p1 - p0), n, n + w, y1, y1 + h, c); gykTop(Math.max(y0, y1) + h);
  gykFine(K, () => { const y = (t: number) => y0 + (y1 - y0) * t + h * 0.42, p = (t: number) => p0 + (p1 - p0) * t; for (let i = 0; i < 4; i++) { const f = (i + 0.3) / 4, g = f + 0.12; gykQuad(K, [p(f), n - 0.03, y(f)], [p(g), n - 0.03, y(g)], [p(g), n - 0.03, y(g) + h * 0.32], [p(f), n - 0.03, y(f) + h * 0.32], [0, -1, 0], 0xc8a868, GYK_LAMP); } });
}
// An open loft from y0 to y1 over p0..p1: its floor, its back wall `dp` in, posts, a rail, and nets with floats hung behind it.
function gysLoft(K: GykKit, p0: number, p1: number, y0: number, y1: number, o: { dp?: number; each?: number; x?: boolean; nets?: number } = {}) {
  const dp = o.dp ?? 1.7, n = sbRound((p1 - p0) / (o.each ?? (K.W > 18 ? 4.4 : 3)), 1, 7), c = K.pale, at = (i: number) => p0 + 0.12 + (p1 - p0 - 0.24) * i / n; gykMass(K, p0, p1, dp, K.d, y0, y1, shade(K.wall, 0.9), { bare: true });
  for (const [a, z] of [[p0, p0 + 0.22], [p1 - 0.22, p1]]) gykMass(K, a, z, 0, dp, y0, y1, K.wall, { bare: true, parts: "flr" }); sbFlat(K.F, gykLo(K, p0 + 0.2), gykHi(K, p1 - 0.2), -dp, -0.01, y0 + 0.012, K.wood); gykSoffit(K, p0 + 0.22, p1 - 0.22, 0, dp, y1, K.trim, true);
  for (let i = 1; i < n; i++) gykBox(K, at(i) - 0.1, at(i) + 0.1, 0.02, 0.22, y0, y1 - 0.24, c, "flr"); gykRail(K, p0 + 0.24, p1 - 0.24, 0.06, y0, c, !!o.x, false);
  const h = Math.min(y1 - y0 - 0.9, 1.5); for (let i = 0; i < n; i++) if (i % 3 !== 2 || n < 3) gykNet(K, at(i) + 0.2, at(i + 1) - 0.2, 0.55 + 0.2 * (i % 2), y1 - 0.3, h * (o.nets ?? 1), undefined, i % 2 === 0);
}
// A flat cut-out in the plane of the front between n0 and n1, as a strip between two edges A and B.
function gysCut(K: GykKit, A: readonly (readonly [number, number])[], B: readonly (readonly [number, number])[], n0: number, n1: number, c: number) {
  for (let i = 1; i < A.length; i++) {
    const [a, b, d, e] = [A[i - 1], A[i], B[i], B[i - 1]], cx = (a[0] + b[0] + d[0] + e[0]) / 4, cy = (a[1] + b[1] + d[1] + e[1]) / 4; for (const [n, h] of [[n0, -1], [n1, 1]]) gykQuad(K, [a[0], n, a[1]], [b[0], n, b[1]], [d[0], n, d[1]], [e[0], n, e[1]], [0, h, 0], shade(c, h < 0 ? 1 : 0.85));
    for (const [u, v] of [[a, b], [e, d]]) gykQuad(K, [u[0], n0, u[1]], [v[0], n0, v[1]], [v[0], n1, v[1]], [u[0], n1, u[1]], [(u[0] + v[0]) / 2 - cx, 0, (u[1] + v[1]) / 2 - cy], shade(c, 0.8)); gykTop(cy + 0.5);
  }
  { const [a, b] = [A[A.length - 1], B[B.length - 1]]; gykQuad(K, [a[0], n0, a[1]], [b[0], n0, b[1]], [b[0], n1, b[1]], [a[0], n1, a[1]], [0, 0, 1], shade(c, 0.9)); }
}
// A boat's section turned over: round sides drawn in to a keel, over x0..x1 with its eaves kept between lo and hi.
function gysSection(x0: number, x1: number, y: number, h: number, over = 0, lo = -9, hi = 99): GykLine {
  const L = [[-1, 0], [-0.98, 0.24], [-0.82, 0.55], [-0.48, 0.81], [-0.14, 0.93], [0, 1], [0.14, 0.93], [0.48, 0.81], [0.82, 0.55], [0.98, 0.24], [1, 0]].map(([u, v]): [number, number] => [(x0 + x1) / 2 + u * ((x1 - x0) / 2 + over), y + v * h]), a = Math.max(lo, L[0][0]), z = Math.min(hi, L[10][0]);
  return [[a, y], ...L.filter(([x]) => x > a + 0.03 && x < z - 0.03), [z, y]];
}
// A boat's bow that comes out through the front at n = 0: `w` wide there, its keel at y and its rail `h` over that, with a white rail and stem and a deck.
function gysBow(K: GykKit, p: number, w: number, y: number, h: number, c: number) {
  const o = houseOut(K, y, -2.2) + 0.07, T = [0, 0.4, 0.74, 1], B = [1, 0.9, 0.58, 0.05], R = [0, 0.07, 0.2, 0.4], U = [0, 0.04, 0.16, 0.42]; const P = (i: number, k: number, u: number, v: number, e = 0): GykPt => [p + k * (w / 2 * B[i] * u + e), T[i] * o - (i === 3 ? e : 0), y + h * (U[i] + (1 + R[i] - U[i]) * v)];
  for (const k of [-1, 1]) for (let i = 1; i < 4; i++) for (const [u0, v0, u1, v1, s] of [[0, 0, 0.8, 0.28, 0.72], [0.8, 0.28, 1, 1, 1]]) gykQuad(K, P(i - 1, k, u0, v0), P(i, k, u0, v0), P(i, k, u1, v1), P(i - 1, k, u1, v1), [k * 0.7, -0.8, s < 1 ? -0.7 : 0], s < 1 ? 0xe0705a : shade(c, k < 0 ? 1.04 : 0.96));
  for (let i = 1; i < 4; i++) { const f = (j: number, k: number): GykPt => { const q = P(j, k, 1, 1); return [q[0], q[1], q[2] - 0.3]; }; gykQuad(K, f(i - 1, -1), f(i, -1), f(i, 1), f(i - 1, 1), [0, 0, 1], K.wood); for (const k of [-1, 1]) { const g = (j: number, e: number, v: number): GykPt => { const q = P(j, k, 1, 1, e); return [q[0], q[1], q[2] + v]; }; gykQuad(K, g(i - 1, 0.05, -0.2), g(i, 0.05, -0.2), g(i, 0.05, 0.08), g(i - 1, 0.05, 0.08), [k, -0.5, 0], K.pale); gykQuad(K, g(i - 1, -0.08, 0.08), g(i, -0.02, 0.08), g(i, 0.05, 0.08), g(i - 1, 0.05, 0.08), [0, 0, 1], K.pale); gykFine(K, () => gykQuad(K, g(i - 1, -0.08, -0.3), g(i, -0.02, -0.3), g(i, -0.02, 0.08), g(i - 1, -0.08, 0.08), [-k, 0.3, 0], shade(K.pale, 0.85))); } }
  const S = P(3, 1, 0, 0), E = P(3, 1, 0, 1); gykBox(K, p - 0.11, p + 0.11, o - 0.02, o + 0.12, S[2] - 0.05, E[2] + 0.3, K.pale, "flrt"); gykTop(E[2] + 0.3);
}

// ---- the ship store ----------------------------------------------------------------------------------------
const gysShipstore: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 8), top = houseY(K, b.floors), n = W > 13 ? sbRound(W / 9, 2, 3) : 1, w = W / n; let g = a;
  const lofts = gysMid(K, w, "w", "l").repeat(n), hoist = (y: number, at = 0) => { for (let i = 0; i < n; i++) gykHoist(K, a + w * (i + 0.5), at, y, { load: (["bale", "net", "float"] as const)[(i + K.Mi(3, 3)) % 3], drop: 0.9 }); };
  if (kind === 0) {   // steep gables end on, with loading doors one over another up to a hoist
    const r = Math.min(w * 0.62, 5.6); gysBody(K, a, z, { up: lofts }); gysGables(K, a, z, n, top, r, { win: "l" }); hoist(top + Math.min(2.5, r * 0.62)); gysQuoins(K, a, z, h1, top);
  } else if (kind === 1) {   // eaves to the street, broken by a hoist house over the loading doors
    const r = 2.6 + M(1); gysBody(K, a, z, { up: lofts }); gysEaves(K, a, z, top, r); for (let i = 0; i < n; i++) gykDormer(K, a + w * (i + 0.5), 2.7, 0.3, top - 0.05, 2.1, 4.6, { win: "l", rise: 1.5, rear: true }); hoist(top + 2.45, 0.3); gysQuoins(K, a, z, h1, top - 0.2); gykChimney(K, a + 1, d * 0.45, top + r - 0.5, 1.6, 1.1, 0.8, gysBrick, 2);
  } else if (kind === 2) {   // a gambrel end on, with a porthole on either side of its loft door
    const m = W > 15 ? 2 : 1, v = W / m, r = Math.min(4.8, v * 0.52); gysBody(K, a, z, { up: gysMid(K, v, "x", "l", 2.9).repeat(m) }); for (let i = 0; i < m; i++) { const p = a + v * (i + 0.5); gykRoof(K, "N", gykGambrel(a + v * i, a + v * (i + 1), top, r, m > 1 ? 0 : 0.25), 0, d, { base: top, span: [a + v * i, a + v * (i + 1)], wins: [houseHole(p, 1.5, top + 0.3, top + 2.1, "l"), ...(v > 7 ? [houseHole(p - 2, 0.9, top + 0.8, top + 1.7, "o"), houseHole(p + 2, 0.9, top + 0.8, top + 1.7, "o")] : [])] }); gykHoist(K, p, 0, top + 2.4, { load: "bale" }); }
  } else if (kind === 3) {   // a hoist tower at one end, a storey over the store's long roof
    const w0 = Math.min(4, W * 0.42), q = K.q0 - 0.16 - a, t = a + w0 < K.q0 - 0.16 || a + w0 > K.q1 + 0.16 ? w0 : q >= 2.4 ? q : K.q1 + 0.16 - a, y = top + 2.9, r = 2.3 + M(1); gysBody(K, a, a + t, { up: "l" }); gysBody(K, a + t, z, { up: gysRow(K, W - t) }); gykMass(K, a, a + t, 0, 4.4, top, y, K.wall, { fr: "l" }); gykBack(K, a, a + t, 4.4, top - 0.4, top); gysEaves(K, a + t, z, top, r); gysEaves(K, a, a + t, top, r * 0.6, { n0: 4.8 });
    gykHip(K, [a - 0.35, a + t + 0.35, -0.4, 4.8], y - 0.05, [a + t / 2 - 0.06, a + t / 2 + 0.06, 2.1, 2.2], y + 2.5, K.roof, { edge: K.trim }); gykHoist(K, a + t / 2, 0, y - 0.35, { load: "net", drop: 1.6, out: 1.2 });
  } else if (kind === 4) {   // a long slope over a stair that climbs outside to the loft
    const q = Math.min(a + 4.6, K.q0 - 0.35), on = q - a > 2.9 && z - q > 3.4 && K.ends[0] !== "street", p = on ? q : a, y = on ? h1 + 2.3 : top - 0.1, m = p + (z - p) * 0.46, r = Math.min(4.6, (z - p) * 0.45), L: GykLine = [[a - 0.25, y - 0.1], [m, top + r], [z + 0.3, top - 0.25]]; gysBody(K, p, z, { up: gysMid(K, z - p, "w", "l") }); g = p;
    if (on) { gysMass(K, a, p, 1.2, d, SB_G, y, K.wall, { bare: true }); gykStair(K, a + 0.25, SB_G, p - 1.15, h1, 0.14, 0.9); gykBox(K, p - 1.2, p - 0.02, 0.1, 1.2, h1 - 0.2, h1 - 0.02, K.wood, "flrtu"); gykPane(K, K.F, -1.2, houseHole(p - 0.68, 0.95, h1 + 0.08, h1 + 2.02, "l")); gykBox(K, a + 0.06, a + 0.24, 0.06, 0.24, SB_G, y - 0.1, K.pale, "flr"); gykRail(K, p - 1.15, p - 0.05, 0.12, h1, K.pale, false, false); }
    gykRoof(K, "N", L, 0, d, { base: top, span: [p, z], wins: [houseHole(m, 1.5, top + 0.25, top + Math.min(2.2, r * 0.5), "l")] }); if (on) { const e = gykHeight(L, p) - 0.15; gykFine(K, () => gykQuad(K, [a, -0.02, y - 0.08], [p, -0.02, e], [p, 1.22, e], [a, 1.22, y - 0.08], [0.3, 0, -1], shade(K.wall, 0.6))); if (e > top) gykClad(K, [p, 0, top], [p, d, top], [p, d, e], [p, 0, e], [-1, 0, 0], shade(K.wall, 0.95), K.skin); gykClad(K, [p, 1.2, y], [a, 1.2, y], [a, 1.2, y + 0.01], [p, 1.2, Math.max(y + 0.02, e)], [0, -1, 0], K.wall, K.skin); if (e < top) gykMass(K, a + 0.02, p, 1.25, d, y, e, K.wall, { bare: true, parts: "b" }); else gykClad(K, [p, d - 0.012, y], [a, d - 0.012, y], [a, d - 0.012, gykHeight(L, a) - 0.01], [p, d - 0.012, gykHeight(L, p) - 0.01], [0, 1, 0], shade(K.wall, 0.94), K.skin); } gykHoist(K, m, 0, top + Math.min(2.6, r * 0.62), { load: "bale" });
  } else if (kind === 5) {   // four slopes up to a lookout, with quoins at its corners
    const r = 2.2, P: readonly [number, number, number, number] = [a + W * 0.32, z - W * 0.32, d * 0.3, d * 0.62], m = (P[0] + P[1]) / 2, e = Math.min(1.7, (P[1] - P[0]) / 2 - 0.1), c = d * 0.46; gysBody(K, a, z, { up: gysRow(K, W, "x", 2.9) }); gykHip(K, [a - 0.35, z + 0.35, -0.4, d + 0.02], top - 0.05, P, top + r, K.roof, { edge: K.trim, top: shade(K.roof, 1.1) });
    gykMass(K, m - e, m + e, c - e * 0.8, c + e * 0.8, top + r, top + r + 1.7, K.wall, { fr: e > 1.2 ? "ss" : "s", sd: "s", bare: true }); gykHip(K, [m - e - 0.25, m + e + 0.25, c - e * 0.8 - 0.25, c + e * 0.8 + 0.25], top + r + 1.7, [m - 0.05, m + 0.05, c - 0.05, c + 0.05], top + r + 2.7, K.roof, { edge: K.pale }); gysQuoins(K, a, z, h1, top - 0.25); gykHoist(K, a + W * 0.5, 0, top - 0.7, { load: "float", drop: 1.1 });
  } else if (kind === 6) {   // a tall store and a low one side by side, each with its gable
    const p = gykSplit(K, 0.42, 2.8) ?? a, t = b.floors > 2 ? houseY(K, 2) : h1 + 1.3, c = shade(K.wall, 0.88); gysBody(K, p, z, { up: gysMid(K, z - p, "w", "l") }); gysGables(K, p, z, 1, top, Math.min(5, (z - p) * 0.6), { win: "l" }); gykHoist(K, (p + z) / 2, 0, top + Math.min(2.5, (z - p) * 0.36), { load: "net" }); gysQuoins(K, p, z, h1, top);
    if (p > a) { gysMass(K, a, p, 0, d - 1.5, SB_G, h1, c); gykMass(K, a, p, 0, d - 1.5, h1, t, c, { fr: b.floors > 2 ? gysRow(K, p - a) : "." }); gysGables(K, a, p, 1, t, Math.min(3.6, (p - a) * 0.5), { n1: d - 1.5, win: "o", ww: 1, end: c }); if (K.ends[0] === "street") gykSide(K, a - 0.01, 1, d - 1.5, d - 0.65, SB_G, SB_G + 3.04, K.trim); }
  } else {   // a high middle under its own gable, with a low slope on each side
    const e = W * 0.26, p = a + e, q = z - e, y = top + 1.9, r = Math.min(4, (q - p) * 0.5); gysBody(K, a, z, { up: gysMid(K, W, "w", "l") }); gykMass(K, p, q, 0, d, top, y, K.wall, { fr: "l", parts: "fblr" }); gysGables(K, p, q, 1, y, r, { win: "a", ww: 0.9 }); gykHoist(K, (p + q) / 2, 0, y + 0.1, { load: "bale", drop: 1.6 });
    gykRoof(K, "N", [[a - 0.3, top - 0.2], [p, top + 1.5]], 0, d, { base: top, span: [a, p] }); gykRoof(K, "N", [[q, top + 1.5], [z + 0.3, top - 0.2]], 0, d, { base: top, span: [q, z] });
  }
  gysFront(K, { p0: g }); gykDoor(K);
};

// ---- the squall shop -----------------------------------------------------------------------------------------
const gysSquallshop: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 9), top = houseY(K, b.floors), n = sbRound(W / 7.5, 1, 4), w = W / n, h = 1.5 + M(1) * 0.6, c = kind % 3 === 2 ? lerpColor(K.wall, K.sea, 0.35) : K.wall; let up = gysRow(K, W), bays = 0;
  const each = (X: readonly (readonly [number, number])[]) => Array.from({ length: n }, (_, i) => X.map(([u, y]): [number, number] => [(i + u) / n, y])).flat().filter((q, i, A) => !i || Math.abs(q[0] - A[i - 1][0]) > 1e-6 || Math.abs(q[1] - A[i - 1][1]) > 0.02);
  let X: (readonly [number, number])[];
  if (kind === 0) { X = each([[0, 0.7], [0.2, 0.7], [0.2, 1.4], [0.36, 1.4], [0.36, h + 0.8], [0.64, h + 0.8], [0.64, 1.4], [0.8, 1.4], [0.8, 0.7], [1, 0.7]]); bays = n; }   // steps, with a bay window under them
  else if (kind === 1) { X = each([[0, 0.8], ...gysArc(6, (u) => 0.8 + Math.sin(u * Math.PI) ** 0.7 * (h + 0.4)).map(([u, y]): [number, number] => [0.18 + u * 0.64, y]), [1, 0.8]]); up = gysRow(K, W, "a"); }   // a half round on shoulders
  else if (kind === 2) X = each(gysArc(8, (u) => 0.7 + (h + 0.7) * Math.sin(u * Math.PI) ** 2.4));   // a swell
  else if (kind === 3) { X = each(gysArc(8, (u) => 0.5 + (h + 1.2) * (1 - Math.abs(u * 2 - 1) ** 2.6))); up = gysRow(K, W, "o", 2.3); }   // a keel turned over, and portholes
  else if (kind === 4) { X = [[0, h + 0.7], [0.06, h + 0.7], [0.06, h], [0.94, h], [0.94, h + 0.7], [1, h + 0.7]]; bays = sbRound(W / 5, 1, 4); }   // level between two posts, with bays in a row
  else if (kind === 5) { X = each([[0, 0.7], [0.14, 0.7], [0.5, h + 1.5], [0.86, 0.7], [1, 0.7]]); up = gysRow(K, W, "x", 3); }   // a pointed head on shoulders
  else if (kind === 6) { const e = 0.35 + M(2) * 0.2; X = [[0, 0.6], [e, h + 1.4], [e, 0.9], [1, 0.9]]; up = gysRow(K, W, "t"); }   // a lean to one side beside a level head
  else if (kind === 7) { X = gysArc(W > 14 ? 10 : 8, (u) => 0.55 + (h + 0.6) * Math.abs(u * 2 - 1) ** 2.2); up = gysRow(K, W, "h", 3); }   // a boat's sheer: high at bow and stern
  else { X = each(gysArc(8, (u) => 0.6 + (h + 0.8) * Math.max(0, Math.sin(Math.abs(u * 2 - 1) * Math.PI)) ** 0.8)); up = gysRow(K, W, "a"); }   // two humps, like a whale's tail
  if (bays) up = Array.from({ length: bays }, () => (W / bays > 5 ? "w.w" : ".")).join("");
  gysBody(K, a, z, { up, c2: c }); gysFalse(K, a, z, top, X, c); gykRoof(K, "P", [[0.34, top + 0.4], [d, top - 0.45]], a, z, { base: top - 0.5, span: [0.34, d], o0: 0, o1: 0 }); gykParapet(K, [[0.34, top + 0.4], [d, top - 0.45]], a, z, top - 0.01, c);
  for (let i = 0; i < bays; i++) for (let f = 1; f < b.floors; f++) { const v = W / bays, y = houseY(K, f); gysBay(K, a + v * (i + 0.5), Math.min(2.7, v * 0.5), y + 0.3, y + K.fh - 0.5, { c: K.pale, rise: 0.42 }); }
  sbQ(K.F, a + 0.01, z - 0.01, 0.034, h1 - 0.98, h1 + 0.08, K.red); for (const e of [0, 1] as const) if (K.ends[e] === "street") sbQ(houseEnd(K, e), 0.01, d - 0.02, (e ? z - K.w : -a) + 0.034, h1 - 0.98, h1 + 0.08, K.red);
  gykFine(K, () => { sbQ(K.F, a + 0.01, z - 0.01, 0.05, h1 + 0.08, h1 + 0.2, K.pale); const m = 2 * n; if (kind === 4 || kind === 6) for (let i = 0; i <= m; i++) { const p = a + 0.14 + (W - 0.28) * i / m; gykBox(K, p - 0.09, p + 0.09, -0.26, 0, top - 0.05, top + 0.42, K.pale, "flru"); } });
  if (kind === 1 || kind === 5) for (let i = 0; i < n; i++) gykPane(K, K.F, 0, houseHole(a + w * (i + 0.5), 0.95, top + 0.55, top + 1.5, "o")); gysFront(K, { trim: K.pale }); gysAwning(K); gykDoor(K);
};

// ---- the net loft shop ---------------------------------------------------------------------------------------
const gysNetloftshop: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 8), f = b.floors, top = houseY(K, f), y0 = houseY(K, f - 1), n = sbRound(W / 10, 1, 3), w = W / n, r = Math.min(4.2, 2.2 + w * 0.16);
  const under = (p0 = a, p1 = z, c = K.wall) => { gysMass(K, p0, p1, 0, d, SB_G, h1, c); if (f > 2) gykMass(K, p0, p1, 0, d, h1, y0, c, { fr: gysRow(K, p1 - p0) }); };
  const piers = () => gykFine(K, () => { for (const [p, q] of gysBays(K, 5.5)) for (const e of [p - 0.18, q + 0.18]) gykBox(K, Math.max(a + 0.02, e - 0.16), Math.min(z - 0.02, e + 0.16), -0.09, 0, SB_G, SB_G + 3, K.stone, "flrt"); });
  if (kind === 0) {   // a loft the whole width of the front, under a gable
    under(); gysLoft(K, a, z, y0, top); gysGables(K, a, z, n, top, r + 0.8, { win: "a", ww: 0.8 }); piers();
  } else if (kind === 1) {   // the loft fills the gable end of one half; the other half is closed
    const p = gykSplit(K, 0.5, 2.6) ?? z; if (p < z) { gysBody(K, p, z, { up: gysRow(K, z - p) }); gysEaves(K, p, z, top, 2.2); } under(a, p, lerpColor(K.wall, K.sea, 0.3)); gysLoft(K, a, p, y0, top + 0.4, { x: true }); gysGables(K, a, p, 1, top + 0.4, Math.min(4.4, (p - a) * 0.5), { win: "l" }); gykHoist(K, (a + p) / 2, 0, top + 0.4 + Math.min(2.4, (p - a) * 0.3), { load: "net", drop: 1.2 });
  } else if (kind === 2) {   // a deep roof on posts, its eaves to the street, with small dormers
    under(); gysLoft(K, a, z, y0, top - 0.25, { x: true, each: W > 18 ? 3.6 : 2.4 }); gysEaves(K, a, z, top - 0.25, r + 0.6); const m = sbRound(W / 5, 2, 5); for (let i = 0; i < m; i++) gykDormer(K, a + W * (i + 0.5) / m, 1.9, 0.45, top + 0.4, 1.35, 4, { kind: "shed", win: "h" });
  } else if (kind === 3) {   // a gambrel whose front is one great opening
    under(); const m = W > 16 ? 2 : 1, v = W / m; gysLoft(K, a, z, y0, top + 0.5, { nets: 1.2 }); for (let i = 0; i < m; i++) gykRoof(K, "N", gykGambrel(a + v * i, a + v * (i + 1), top + 0.5, Math.min(4.6, v * 0.46), m > 1 ? 0 : 0.25), 0, d, { base: top + 0.5, span: [a + v * i, a + v * (i + 1)], wins: [houseHole(a + v * (i + 0.5), Math.min(3, v * 0.35), top + 0.8, top + 1.9, "h")] }); piers();
  } else if (kind === 4) {   // the loft hung between two closed towers
    const e = Math.min(3.4, W * 0.28), T = top + 1.1; under(); gysLoft(K, a + e, z - e, y0, top - 0.2, { x: true }); gysEaves(K, a + e, z - e, top - 0.15, r); for (const [p, q] of [[a, a + e], [z - e, z]]) { gykMass(K, p, q, 0, d, y0, T, shade(K.wall, 0.9), { fr: e > 2.6 ? "t" : "w" }); gykHip(K, [p - 0.3, q + 0.3, -0.35, d + 0.02], T - 0.03, [(p + q) / 2 - 0.05, (p + q) / 2 + 0.05, e / 2, d - e / 2], T + 2.1, K.roof, { edge: K.trim }); }
  } else if (kind === 5) {   // one slope up from a low side to a high one, with the loft at the high end
    const p = a + W * 0.42, L: GykLine = [[a - 0.3, top - 0.7], [z + 0.3, top + 1.9 + W * 0.05]], e = gykHeight(L, p) - 0.14; under(); gykMass(K, a, p, 0, d, y0, top - 0.62, K.wall, { fr: gysRow(K, p - a, "s", 2.2) }); gysLoft(K, p, z, y0, e, { nets: 1.2, x: true }); gykRoof(K, "N", L, 0, d, { base: top - 0.62, span: [a, p] });
    for (const [n0, h, c] of [[0, -1, 1], [d, 1, 0.92]] as const) gykClad(K, [z, n0, e], [p, n0, e], [p, n0, h > 0 ? e + 0.13 : e + 0.01], [z, n0, gykHeight(L, z) - (h > 0 ? 0.01 : 0.14)], [0, h, 0], shade(K.wall, c), K.skin); gykClad(K, [z, 0, e], [z, d, e], [z, d, gykHeight(L, z) - 0.14], [z, 0, gykHeight(L, z) - 0.14], [1, 0, 0], shade(K.wall, 0.95), K.skin); piers();
  } else if (kind === 6) {   // a boat turned over on the posts of the loft
    under(); gysLoft(K, a, z, y0, top - 0.1); gykRoof(K, "P", gysSection(0, d, top - 0.1, r + 0.6, 0.4, -9, d + 0.02), a, z, { base: top - 0.1, span: [0, d], o0: 0.2, o1: 0.2, edge: K.pale, roofK: "lap", c: lerpColor(K.roof, K.sea, 0.4), th: 0.24 }); gykBox(K, a - 0.3, z + 0.3, d / 2 - 0.12, d / 2 + 0.12, top + r + 0.4, top + r + 0.75, K.trim, "fblrt"); for (const p of [0.3, 0.7]) gysVent(K, a + W * p, d / 2, 0.9, top + r + 0.2, 1.5);
  } else {   // open lofts in every bay, each under a small gable of its own
    const m = sbRound(W / 4.6, 2, 6), v = W / m; under(); gysLoft(K, a, z, y0, top, { each: v, nets: 0.8 }); gysGables(K, a, z, m, top, Math.min(3.2, v * 0.75), { win: "o", ww: 0.9, alt: 0.7 }); piers();
  }
  const g = gysBays(K, 5.5); for (const [i, [p, q]] of g.entries()) if (g.length > 1 && i === g.length - 1 && q - p > 2) gysGate(K, p, q, SB_G + 2.85); else gykShopWin(K, K.F, p, q, 0, SB_G + 2.75); for (const e of [0, 1] as const) if (K.ends[e] === "street") gykShopWin(K, houseEnd(K, e), 0.6, d - 1, e ? z - K.w : -a, SB_G + 2.75);
  if (M(9) < 0.5) gykFine(K, () => gykBox(K, a, z, -0.08, 0, y0 - 0.2, y0 - 0.02, K.red, "ftu")); gykDoor(K);
};

// ---- the chowder shack ------------------------------------------------------------------------------------------
const gysChowdershack: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 8), top = houseY(K, b.floors), up = gysRow(K, W), red = 0xb0402c, m = a + W * 0.4, r = Math.min(3, 1.4 + W * 0.09);
  if (kind === 0) {   // a cooking pot as big as a room on a flat roof
    const q = Math.min(2.2, W * 0.24, 1.1 + W * 0.09), n = q + 0.5, y = top + 0.75; gysBody(K, a, z, { up }); gysFlat(K, a, z, 0, d, top, K.trim, 0.4); gykDrum(K, m, n, q * 0.8, y - 0.4, y + q * 0.35, shade(gysIron, 1.15), { sides: 10, r1: q }); gykDrum(K, m, n, q, y + q * 0.35, y + q * 1.25, shade(gysIron, 1.3), { sides: 10 }); gykDrum(K, m, n, q * 1.12, y + q * 1.25, y + q * 1.4, 0x8a9294, { sides: 10, under: 0x40484a, top: 0x6c7476 }); gykCone(K, m + 0.35, n + 0.25, q * 0.98, y + q * 1.52, q * 0.36, 0x9aa2a4, 10);
    gykFine(K, () => { for (const k of [-1, 1]) { gykBar(K, [m + k * q, n, y + q * 0.95], [m + k * (q + 0.45), n, y + q * 0.95], 0.13, 0x8a9294); gykBar(K, [m + k * (q + 0.42), n, y + q * 0.62], [m + k * (q + 0.42), n, y + q * 0.98], 0.13, 0x8a9294); } gykBar(K, [m + 0.35, n + 0.25, y + q * 1.8], [m + 0.35, n + 0.25, y + q * 2.05], 0.3, K.hue, 4, true); }); gykPipe(K, z - 1.2, d * 0.5, top, 2.2, 0.15);
  } else if (kind === 1) {   // a lobster's claw reaching up out of the roof
    const y = top + r * 0.8, u = Math.min(1.25, 0.75 + W * 0.05), P = (A: number[][]) => A.map(([p, q]): [number, number] => [m + p * u, y + q * u]), n = 0.9; gysBody(K, a, z, { up }); gysEaves(K, a, z, top, r);
    gysCut(K, P([[-0.45, -0.7], [-0.42, 0.5], [-1.05, 1.1], [-1.25, 2], [-0.9, 2.8], [-0.3, 3.4]]), P([[0.45, -0.7], [0.42, 0.5], [0.2, 1.1], [0.2, 1.85], [-0.12, 2.35], [-0.24, 3.38]]), n, n + 0.7, red); gysCut(K, P([[0.1, 0.65], [0.36, 1.2], [0.42, 1.8], [0.55, 2.4], [0.64, 2.95]]), P([[0.5, 0.5], [0.98, 1.05], [1.14, 1.7], [1.02, 2.4], [0.7, 2.98]]), n + 0.06, n + 0.6, shade(red, 1.12)); gykFine(K, () => gykBox(K, m - 0.55 * u, m + 0.55 * u, n - 0.08, n + 0.78, y + 0.2 * u, y + 0.42 * u, K.pale, "fblrtu"));
    gykPipe(K, z - 1.4, d * 0.4, top + r * 0.5, 2.1, 0.15);
  } else if (kind === 2) {   // a fishing boat driven through the gable, its bow over the pavement
    const w = Math.min(5, W * 0.5), y = Math.max(top - 0.2, h1 + 0.25), t = Math.max(top, y + 0.4), p = a + W / 2, e = Math.min(5.6, W * 0.45), h = Math.min(2.4, t - y + e * (1 - w / W) - 0.35), v = Math.min(y + h + 0.35, t + e * (1 - (w + 0.7) / W) - 0.35); gysBody(K, a, z, { up: b.floors > 1 ? gysMid(K, W, "w", ".") : "." }); if (t > top + 0.1) gykMass(K, a, z, 0, d, top, t, K.wall, { bare: true }); gysGables(K, a, z, 1, t, e, { o0: 0.15 }); gysBow(K, p, w, y, h, K.sea);
    gykFine(K, () => { for (const k of [-1, 1]) gykBar(K, [p + k * (w / 2 + 0.2), -0.04, y + 0.3], [p + k * (w / 2 + 0.35), -0.04, v], 0.12, K.dark); }); if (e > 3.6) gykPane(K, K.F, 0, houseHole(p, 1, y + h + 0.45, Math.min(y + h + 1.5, t + e * 0.86 - 0.5), "o")); gykBar(K, [p, d * 0.4, t + e * 0.8], [p, d * 0.4, t + e + 3], 0.16, K.wood, 4); gykFine(K, () => { gykBar(K, [p, d * 0.4, t + e + 2.8], [p, 0, t + e + 0.1], 0.05, K.dark); for (const k of [-1, 1]) gykTri(K, [p, d * 0.4 - 0.1, t + e + 2.9], [p, d * 0.4 - 0.1, t + e + 2.3], [p + 0.9, d * 0.4 - 0.1, t + e + 2.6], [0, k, 0], K.red); }); gykTop(t + e + 3);
  } else if (kind === 3) {   // a leaning shed with a stovepipe crooked twice its height
    const q = gykSplit(K, 0.55, 2.4) ?? z, c = shade(K.wall, 0.88); gysBody(K, a, q, { up: gysRow(K, q - a) }); gykRoof(K, "N", [[a - 0.3, top + r + 0.5], [q + (q < z ? 0.15 : 0.3), top - 0.05]], 0, d, { base: top, span: [a, q], high: "l", wins: [houseHole(a + (q - a) * 0.28, 1, top + 0.25, top + 1.25, "s")] }); if (q < z) { const e = d - (K.ends[1] === "street" ? 0.45 : 1.4), t = Math.max(h1, top - 1.2); gysMass(K, q, z, 0, e, SB_G, h1, c); if (t > h1 + 0.1) gykMass(K, q, z, 0, e, h1, t, c, { fr: gysRow(K, z - q, "s", 2.2) }); gykRoof(K, "N", [[q + 0.01, t - 0.05], [z + 0.3, t + 1.3]], 0, e, { base: t - 0.1, span: [q, z], end: c, high: "r" }); }
    gykPipe(K, a + (q - a) * 0.45, 1.6, top + r * 0.4, 4.2, 0.24, 0x4a5052, 0.75); gykFine(K, () => gykBar(K, [a + (q - a) * 0.45 + 0.75, 1.6, top + r * 0.4 + 3.4], [q - 0.2, 2.6, top + 0.4], 0.05, gysIron));
  } else if (kind === 4) {   // an old hull turned over on low walls, painted, with its keel for a ridge
    gysBody(K, a, z, { up }); const N = W < 11, H = Math.min(4, N ? W * 0.44 : 2.8 + W * 0.04), c = K.M(2) < 0.5 ? lerpColor(K.sea, K.wall, 0.2) : K.red, m2 = (a + z) / 2; if (N) { gykRoof(K, "N", gysSection(a, z, top, H, 0.25, gykLo(K, -9, 9, -1), gykHi(K, 99, 9, -1)), 0, d, { base: top, span: [a, z], c, roofK: "lap", edge: K.pale, o0: 0.55, th: 0.24, wins: [houseHole(m2, 1.3, top + 0.5, top + Math.min(1.8, H * 0.6), "o")] }); gykBox(K, m2 - 0.12, m2 + 0.12, -0.7, d, top + H - 0.06, top + H + 0.26, K.pale, "fblrt"); }
    else { gykRoof(K, "P", gysSection(0, d, top, H, 0.35, -9, d + 0.02), a, z, { base: top, span: [0, d], c, roofK: "lap", edge: K.pale, th: 0.24 }); gykBox(K, a - 0.35, z + 0.35, d / 2 - 0.12, d / 2 + 0.12, top + H - 0.06, top + H + 0.26, K.pale, "fblrt"); const n = sbRound(W / 5, 2, 4); for (let i = 0; i < n; i++) gykDormer(K, a + W * (i + 0.5) / n, 1.5, -0.1, top + 0.25, 1.2, d * 0.3, { kind: "round", rise: 0.5, roof: c }); }
    gykPipe(K, a + W * 0.74, d * 0.45, top + H * 0.75, 2, 0.17, 0x4a5052, 0.5);
  } else if (kind === 5) {   // a deck on the roof with a rail, a bar hut and lines of floats
    const q = a + Math.min(5, W * 0.45), y = top + 0.2, t = y + 2.3; gysBody(K, a, z, { up }); gykBox(K, a - 0.3, z + 0.3, -0.6, d, top, y, K.trim, "fblrtu", K.wood); gykRail(K, a, z, houseOut(K, y, -0.55), y, K.pale, true, false, true); gykMass(K, a + 0.3, q, 2.4, d * 0.75, y, t, K.red, { fr: "h", bare: true }); gykRoof(K, "P", [[1.4, t + 0.5], [d * 0.75 + 0.2, t]], a + 0.3, q, { base: t, span: [2.4, d * 0.75], o0: 0.25, o1: 0.25, end: K.red });
    gykFine(K, () => { for (const p of [q + 0.4, z - 0.4]) gykBar(K, [p, 0.2, y], [p, 0.2, y + 2.5], 0.1, K.wood, 4); const k = 7; let l: GykPt = [q + 0.4, 0.2, y + 2.4]; const line = (e: GykPt) => { gykBar(K, l, e, 0.04, GYK_ROPE); l = e; }; for (let i = 0; i < k; i++) { const u = (i + 0.5) / k, p = q + 0.4 + (z - q - 0.8) * u, v = y + 2.4 - Math.sin(u * Math.PI) * 0.6; line([p, 0.2, v]); gykBox(K, p - 0.1, p + 0.1, 0.1, 0.3, v - 0.1, v + 0.1, GYK_FLOATS[i % 4], "flrtu", undefined, GYK_LAMP); } line([z - 0.4, 0.2, y + 2.4]); });
  } else if (kind === 6) {   // a whale's tail over a low gable
    const y = top + r * 0.75, u = Math.min(1.5, 0.85 + W * 0.06), c = lerpColor(K.sea, 0x3f5560, 0.6), n = 0.95, F = (k: number, A: number[][]) => A.map(([p, q]): [number, number] => [m + k * p * u, y + q * u]); gysBody(K, a, z, { up }); gysEaves(K, a, z, top, r); gysCut(K, F(1, [[-0.62, -0.6], [-0.34, 0.7], [-0.24, 1.4]]), F(1, [[0.62, -0.6], [0.34, 0.7], [0.24, 1.4]]), n, n + 0.7, c);
    for (const k of [-1, 1]) gysCut(K, F(k, [[0, 1.3], [0.7, 1.45], [1.35, 1.95], [1.7, 2.75]]), F(k, [[0, 1.95], [0.5, 2.25], [1.1, 2.55], [1.68, 2.8]]), n + 0.08, n + 0.56, shade(c, 1.08)); gykPipe(K, z - 1.2, d * 0.45, top + r * 0.6, 2, 0.15);
  } else {   // three sheds that lean against each other
    const e = [0, 0.36, 0.7, 1].map((u) => a + W * u), H = [top + 0.1, top + 1, top + 0.3], C = [K.wall, lerpColor(K.wall, K.sea, 0.4), shade(K.wall, 0.86)]; gysBody(K, a, z, { up }); for (let i = 0; i < 3; i++) { gykMass(K, e[i], e[i + 1], 0, d, top, H[i], C[i], { bare: true }); const L: GykLine = i === 0 ? [[e[0] - 0.3, H[0] - 0.1], [e[1], H[0] + 1.3]] : i === 1 ? [[e[1], H[1]], [(e[1] + e[2]) / 2, H[1] + 1.9], [e[2], H[1]]] : [[e[2], H[2] + 1.5], [e[3] + 0.3, H[2] - 0.1]]; gykRoof(K, "N", L, 0, d, { base: H[i], span: [e[i], e[i + 1]], end: C[i], high: ["r", "", "l"][i], o0: 0.3 + 0.1 * (i % 2), wins: i === 1 ? [houseHole((e[1] + e[2]) / 2, 0.8, H[1] + 0.25, H[1] + 1.05, "o")] : [] }); }
    for (const [p, h] of [[0.15, 2.3], [0.88, 3]]) gykPipe(K, a + W * p, d * 0.4, top + 0.6, h, 0.15, 0x4a5052, h > 2.5 ? 0.4 : 0);
  }
  gysFront(K); if (kind % 3 === 0) sbQ(K.F, a + 0.02, z - 0.02, 0.034, h1 - 0.16, h1 - 0.02, K.red); if (M(6) < 0.5) gykFine(K, () => { for (const [p, q] of gysBays(K, 99)) for (let i = 0, k = sbRound((q - p) / 1.1, 1, 6); i < k; i++) { const x = p + (q - p) * (i + 0.5) / k, y = SB_G + 0.35 + 0.08 * (i % 2); gykBox(K, x - 0.12, x + 0.12, -0.16, -0.055, y - 0.12, y + 0.12, GYK_FLOATS[(i + K.Mi(7, 4)) % 4], "flrt"); } }); gysAwning(K); gykDoor(K);
};

// ---- the whalers' tavern -------------------------------------------------------------------------------------
const gysWhalertavern: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 6), f = b.floors, top = houseY(K, f), J = houseOut(K, h1, -0.61), c2 = K.skin === "brick" ? lerpColor(0xa9aaa2, K.wall, 0.15) : K.wall, k2: GykSkin = K.skin === "brick" ? "lap" : K.skin;
  const J1 = kind === 4 && f > 2 ? J * 0.5 : J; gysMass(K, a, z, 0, d, SB_G, h1, K.wall); gykSoffit(K, a, z, J1, 0, h1, K.dark); gykFine(K, () => { const n = sbRound(W / 2.2, 2, 9); for (let i = 0; i <= n; i++) { const p = Math.max(0.2, Math.min(K.w - 0.2, a + 0.2 + (W - 0.4) * i / n)); gykBox(K, p - 0.08, p + 0.08, J1 + 0.14, 0, h1 - 0.36, h1 - 0.1, K.dark, "lru"); } });
  const upper = (fr: string, n1 = d) => gykMass(K, a, z, J, n1, h1, top, c2, { k: k2, fr, rows: f - 1 }), harpoon = (p: number, n: number, y: number, h: number, lean = 0) => { const q = p + lean, x = q + lean * 0.3, v = y + h; gykBar(K, [p, n, y], [q, n, v], 0.13, K.wood, 4); for (const [e, k] of [[0, -1], [0.02, 1]]) gykTri(K, [q - 0.32, n + e, v - 0.2], [q + 0.32, n + e, v - 0.2], [x, n + e, v + 0.75], [0, k, 0], gysIron); gykTop(v + 0.7); };
  if (kind === 0) {   // gables that lean out over the pavement on both sides of one vast chimney
    const n = W > 15 ? 3 : 2; upper(gykRow(W, "p", 3.2, n, 6)); gysGables(K, a, z, n, top, Math.min(4.6, W / n * 0.68), { n0: J, win: "w", end: c2, k: k2 }); gykChimney(K, a + W / n, d * 0.4, top + 0.2, 6, 2.3, 1.6, gysBrick, 3);
  } else if (kind === 1) {   // a long slope behind, a short one before, and a harpoon on the ridge
    const r = 3.4 + M(1), L: GykLine = [[J - 0.3, top - 0.15], [d * 0.33, top + r], [d, top - 1.5]]; upper(gysRow(K, W, "x", 3), gykRear(K, L, gykLo(K, a, 9, -1), gykHi(K, z, 9, -1), top, top - 1.6, c2, h1, k2)); gykRoof(K, "P", L, a, z, { base: top, span: [J, d], o0: 0.15, o1: 0.15, end: c2, k: k2 }); gykChimney(K, a + W * 0.62, d * 0.33, top + r - 1, 2.9, 2.6, 1.5, gysBrick, 3); harpoon(a + W * 0.25, d * 0.33, top + r - 0.1, 2.4, 0.5);
  } else if (kind === 2) {   // a gambrel between two end chimneys as wide as rooms
    upper(gysRow(K, W, "h", 3)); const r = 3.6; gykRoof(K, "P", [[J - 0.35, top - 0.15], [1.1, top + r * 0.72], [d * 0.45, top + r], [d - 1.2, top + r * 0.66], [d, top - 0.1]], a, z, { base: top, span: [J, d], o0: 0.1, o1: 0.1, end: c2, k: k2 }); const m = sbRound(W / 4, 1, 5); for (let i = 0; i < m; i++) gykDormer(K, a + W * (i + 0.5) / m, 1.5, J + 0.05, top + 0.2, 1.5, 3, { c: c2 }); for (const p of [a + 1.1, z - 1.1]) gykChimney(K, p, d * 0.45, top + r - 0.8, 2.6, 1.7, 1.4, gysBrick, 2);
  } else if (kind === 3) {   // four slopes to a small deck, with a spyglass on its stand
    upper(gysRow(K, W, "w", 2.5)); const r = 2.4, P: readonly [number, number, number, number] = [a + W * 0.28, z - W * 0.28, d * 0.22, d * 0.6], y = top + r, m = (P[0] + P[1]) / 2; gykHip(K, [a - 0.3, z + 0.3, J - 0.35, d + 0.02], top - 0.05, P, y, K.roof, { edge: K.trim, top: K.wood }); gykRail(K, P[0], P[1], P[2] + 0.05, y, K.pale, true, false, true);
    const n = P[2] + 0.7; for (const [i, j] of [[-0.55, -0.2], [0.55, -0.2], [0, 0.6]]) gykBar(K, [m + i, n + j, y], [m, n, y + 1.6], 0.12, K.wood); gykBar(K, [m - 1.35, n, y + 1.1], [m + 0.45, n, y + 2.05], 0.5, 0xb08a48, 6, true); gykBar(K, [m + 0.4, n, y + 2.02], [m + 1.5, n, y + 2.6], 0.36, 0xd0a858, 6, true); gykTop(y + 2.6); gykChimney(K, z - W * 0.16, d * 0.55, top + 0.8, 3.6, 2, 1.4, gysBrick, 3);
  } else if (kind === 4) {   // each storey further out than the one below, under one steep gable, with harpoons crossed at its peak
    const y = f > 2 ? houseY(K, 2) : top, r = Math.min(6, W * 0.52), q = f > 2 ? J * 0.5 : J, m = a + W / 2; gykMass(K, a, z, q, d, h1, y, c2, { k: k2, fr: gysRow(K, W, "w", 2.4) }); if (f > 2) { gykMass(K, a, z, J, d, y, top, c2, { k: k2, fr: gysRow(K, W, "x", 3) }); gykSoffit(K, a, z, J, q, y, K.dark); } gysGables(K, a, z, 1, top, r, { n0: J, win: "p", ww: 1.6, end: c2, k: k2 }); harpoon(m - 0.7, 0.4, top + r - 0.9, 2, 1.4); harpoon(m + 0.7, 0.6, top + r - 0.9, 2, -1.4); gykChimney(K, a + W * 0.28, d * 0.5, top + r * 0.4, r * 0.6 + 1.6, 2, 1.8, gysBrick, 2);
  } else {   // a chimney up the front beside a cross gable with a round window
    const p = a + W * 0.5, q = Math.min(1.1, W * 0.09), h = Math.min(4.4, (z - p) * 0.6); upper(gysRow(K, W, "t", 2.6)); gysEaves(K, a, z, top, 2.6, { n0: J }); gykRoof(K, "N", gykGable(p + q, z - 0.05, top + 0.12, h, 0.1), J + 0.02, d * 0.45, { base: top, span: [p + q, z - 0.05], end: c2, k: k2, o0: 0.5, wins: [houseHole((p + q + z) / 2, 1.2, top + 0.5, top + 1.6, "o")] }); gykChimney(K, p - 0.9, 1, top - 0.1, 5.3, 2.2, 1.3, gysBrick, 3); harpoon((p + q + z) / 2, 0.4, top + h, 1.6);
  }
  gysFront(K, { way: K.Mi(50, 3) + 1 }); gykDoor(K);
};

// ---- the fish hall ----------------------------------------------------------------------------------------------
const gysFishhall: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 8), f = b.floors, top = f > 1 ? houseY(K, f) : h1 + 0.9, m = a + W / 2, cool = lerpColor(K.wall, K.sea, 0.5), tin = { roofK: "metal", c: lerpColor(K.roof, 0xa8b0b0, 0.35) } as const;
  const canopy = (p0: number, p1: number, y: number, up: number) => gykRoof(K, "P", [[houseOut(K, y, -0.83), y + up], [0.02, y]], p0, p1, { c: K.sea, o0: 0.1, o1: 0.1, ends: "", th: 0.14, edge: K.pale, roofK: "metal" });
  gysMass(K, a, z, 0, d, SB_G, h1); gykMass(K, a, z, 0, d, h1, top, K.wall, { fr: f > 1 ? (kind % 2 ? "h" : gysRow(K, W, "p", 3.4)) : ".", bare: true });
  if (kind === 0) {   // a low roof with a raised light the length of the ridge
    gykRoof(K, "P", [[-0.4, top - 0.1], [d * 0.5, top + 1.8], [d, top - 0.1]], a, z, { base: top, span: [0, d], ...tin, o0: 0.15, o1: 0.15 }); gysMonitor(K, a + W * 0.1, z - W * 0.1, d * 0.5 - 1.5, d * 0.5 + 1.5, top + 1.25, 1.4); canopy(a, z, h1 + 0.12, 0.5);
  } else if (kind === 1) {   // saw teeth along the front, a pane in each
    const n = sbRound(W / 5, 2, 6); gysGables(K, a, z, n, top, 2.4 + M(1) * 0.6, { at: 0.12, win: "p", ww: Math.min(2, W / n * 0.42) });
  } else if (kind === 2) {   // one wide gable, glazed to its peak
    const h = Math.min(4.8, W * 0.28), q = W * 0.16; gykRoof(K, "N", gykGable(a, z, top, h, 0.35), 0, d, { base: top, span: [a, z], ...tin, o0: 0.6, wins: [houseHole(m, q * 1.4, top + 0.12, top + h * 0.72 - 0.2, "h"), houseHole(m - q * 1.25, q * 0.9, top + 0.12, top + h * 0.42 - 0.2, "h"), houseHole(m + q * 1.25, q * 0.9, top + 0.12, top + h * 0.42 - 0.2, "h")].filter((w) => w.v - w.u > 0.3) }); canopy(m - W * 0.3, m + W * 0.3, h1 + 0.12, 0.3);
  } else if (kind === 3) {   // a roof folded like a gull's wings: high at both ends
    const p = a + W * 0.42, h = 1.5 + W * 0.035; gykRoof(K, "N", [[a - 0.35, top + h], [p, top + 0.15]], 0, d, { ...tin, base: top, span: [a, p], o0: 0.6, high: "l" }); gykRoof(K, "N", [[p, top + 0.15], [z + 0.35, top + h * 1.2]], 0, d, { ...tin, base: top, span: [p, z], o0: 0.6, high: "r", wins: [houseHole(p + (z - p) * 0.72, (z - p) * 0.4, top + 0.25, top + 0.25 + h * 0.36, "h")] });
  } else if (kind === 4) {   // round vaults side by side
    const n = sbRound(W / 9, 1, 4), w = W / n, h = Math.min(3, w * 0.36); for (let i = 0; i < n; i++) { const p = a + w * i; gykRoof(K, "N", Array.from({ length: 7 }, (_, j): [number, number] => { const t = Math.PI * (1 - j / 6); return [p + w / 2 + Math.cos(t) * w / 2, top + Math.sin(t) * h]; }), 0, d, { ...tin, base: top, span: [p, p + w], wins: [houseHole(p + w / 2, w * 0.42, top + 0.2, top + h * 0.62, "h")] }); }
  } else if (kind === 5) {   // an ice house at one end, with a chute down to the hall's roof
    const q = a + Math.min(4.4, W * 0.36), y = top + 3.4, e = Math.min(z - 0.8, q + 5.2), x = Math.min(d, 6); gysFlat(K, q, z, 0, d, top, K.pale, 0.45); gykMass(K, a, q, 0, x, top, y, cool, { fr: "l", k: "metal" }); gykRoof(K, "N", [[a - 0.25, y + 0.1], [q + 0.25, y + 1.2]], 0, x, { base: y, span: [a, q], end: cool, high: "r" }); gykRoof(K, "P", [[x, top + 0.5], [d, top + 0.1]], a, q, { base: top, span: [x, d], o0: 0, o1: 0 }); gysBridge(K, q, y - 1.5, e, top + 0.5, 1.4, 1.2, 0.8, K.pale); canopy(q + 0.2, z, h1 + 0.12, 0.5);
  } else if (kind === 6) {   // a flat hall under a great slanted canopy on fins
    const n = sbRound(W / 4, 2, 7), o = houseOut(K, top, -0.83); gykRoof(K, "P", [[o, top + 1.5], [d, top + 0.1]], a, z, { base: top, span: [0, d], c: K.sea, edge: K.pale, roofK: "metal", o0: 0.2, o1: 0.2 }); gykClad(K, [a, 0, top], [z, 0, top], [z, 0, top + 1.24], [a, 0, top + 1.24], [0, -1, 0], K.wall, K.skin); gykPane(K, K.F, 0, { a: a + 0.3, z: z - 0.3, u: top + 0.2, v: top + 1.05, k: "h" }); for (let i = 0; i <= n; i++) { const p = a + 0.12 + (W - 0.24) * i / n; for (const k of [-1, 1]) gykTri(K, [p + k * 0.05, 0, h1 + 0.1], [p + k * 0.05, 0, top + 1.2], [p + k * 0.05, o + 0.1, top + 1.3], [k, 0, 0], K.pale); gykQuad(K, [p - 0.05, 0, h1 + 0.1], [p + 0.05, 0, h1 + 0.1], [p + 0.05, o + 0.1, top + 1.3], [p - 0.05, o + 0.1, top + 1.3], [0, -1, -0.3], K.pale); }
  } else {   // small gabled sheds in a row, one to a trade, each second one painted
    const n = sbRound(W / 5.5, 2, 6), w = W / n; for (let i = 0; i < n; i++) gysGables(K, a + w * i, a + w * (i + 1), 1, top, Math.min(2.8, w * 0.5), { win: "v", ww: 1.1, end: i % 2 ? cool : K.pale });
  }
  if (kind !== 0 && kind !== 5) for (let i = 0, k = sbRound(W / 10, 1, 3); i < k; i++) gykPipe(K, a + W * (i + 0.62) / k, d * 0.5, top + 0.3, kind === 6 ? 1.9 : 3.2, 0.24, 0x9aa4a2);
  const B = gysBays(K, 4.4); for (const [i, [p, q]] of B.entries()) if (i % 2) gysGate(K, p, q, SB_G + 2.9, i % 4 === 1 ? K.sea : K.pale, true); else gykShopWin(K, K.F, p, q, 0, SB_G + 2.8, K.pale); for (const e of [0, 1] as const) if (K.ends[e] === "street") gykShopWin(K, houseEnd(K, e), 0.6, d - 1, e ? z - K.w : -a, SB_G + 2.8, K.pale);
  sbQ(K.F, a + 0.02, z - 0.02, 0.03, h1 - 0.16, h1 - 0.02, M(5) < 0.5 ? K.red : K.sea); gykDoor(K);
};

// ---- the beacon shop ----------------------------------------------------------------------------------------------
const gysBeaconshop: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 7), top = houseY(K, b.floors), e = kitCorner(K), red = lerpColor(0xb04a38, K.hue, 0.08), white = K.pale, tone = K.skin === "brick" ? lerpColor(0xb0aca0, K.wall, 0.1) : lerpColor(K.wall, 0xffffff, 0.25), up = gysRow(K, W, kind === 1 ? "a" : "w");
  // The turret stands at the corner, over the ground floor, with its middle at (P, Q) and `r` wide.
  const place = (r: number, k = e): [number, number] => { const o = K.ends[k] === "street" ? -0.6 : 0.36; return [k ? K.w - r - o : r + o, r + houseOut(K, h1, -0.76)]; }, bell = (P: number, Q: number, r: number, y: number) => { gykDrum(K, P, Q, r + 0.22, y, y + 0.95, K.roof, { r1: r * 0.86, under: shade(K.roof, 0.6) }); gykDrum(K, P, Q, r * 0.86, y + 0.95, y + 1.5, K.roof, { r1: 0.3 }); gykDrum(K, P, Q, 0.3, y + 1.5, y + 1.85, GYK_WHITE, {}); gykCone(K, P, Q, 0.42, y + 1.85, 0.5, K.roof); }, corbel = (P: number, Q: number, r: number, c: number) => gykDrum(K, P, Q, r * 0.45, h1 + 0.04, h1 + 0.75, shade(c, 0.86), { r1: r });
  const wins = (y1: number, k = "t") => ({ a: 0, z: 0, u: h1 + 0.95, v: y1 - 0.45, k }), rest = (r: number): [number, number] => (e ? [a, K.w - r * 2.1] : [r * 2.1, z]), cut = (r: number) => [...up].map((c, i) => { const p = a + W * (i + 0.5) / up.length; return (e ? p > K.w - 2 * r - 0.6 : p < 2 * r + 0.6) ? "." : c; }).join("");
  if (kind === 0) {   // an eight-sided light tower with a lamp room, two storeys over a level front
    const r = 1.5, [P, Q] = place(r), y = top + 2.8; gysBody(K, a, z, { up: cut(r) }); gysFlat(K, a, z, 0, d, top, white, 0.5); corbel(P, Q, r, tone); gykDrum(K, P, Q, r, h1 + 0.75, y, tone, { r1: r * 0.85, k: "shingle", win: wins(top) }); gykDrum(K, P, Q, r * 0.98, top + 0.8, top + 1.6, red, { r1: r * 0.95 }); gykLamp(K, P, Q, r * 0.68, y, 1.3, red);
  } else if (kind === 1) {   // a round bay under a bell-shaped cap, beside a mansard with round-headed windows
    const r = 1.75, [P, Q] = place(r), n = sbRound((W - 3.6) / 3.4, 1, 6), [p0, p1] = rest(r); gysBody(K, a, z, { up: cut(r) }); gykHip(K, [a - 0.15, z + 0.15, -0.2, d + 0.02], top, [a + 0.5, z - 0.5, 0.9, d - 0.9], top + 2.5, K.roof, { edge: white, top: shade(K.roof, 1.1) }); for (let i = 0; i < n; i++) gykDormer(K, p0 + 0.5 + (p1 - p0 - 0.8) * (i + 0.5) / n, 1.4, 0.12, top + 0.45, 1.3, 2.2, { kind: "round", rise: 0.7, c: white });
    corbel(P, Q, r, K.wall); gykDrum(K, P, Q, r, h1 + 0.75, top + 0.7, K.wall, { k: K.skin, win: wins(top + 0.4) }); gykDrum(K, P, Q, r + 0.14, top + 0.7, top + 0.92, white, { under: shade(white, 0.6) }); bell(P, Q, r, top + 0.92);
  } else if (kind === 2) {   // a lighthouse that stands up out of the middle of a gabled roof
    const p = a + W * (W > 12 ? 0.32 : 0.5), n = 2.6, r = 1.45, y = top + 5; gysBody(K, a, z, { up }); gysEaves(K, a, z, top, 2.8); gykDrum(K, p, n, r, top - 0.05, y, white, { r1: r * 0.7, sides: 9 }); gykDrum(K, p, n, r * 0.84, top + 3.1, top + 4, red, { sides: 9, r1: r * 0.79 }); gykLamp(K, p, n, r * 0.62, y, 1.3, red, { sides: 9, dome: true });
  } else if (kind === 3) {   // a square tower with a glazed watch room and a wide cap
    const w = Math.min(3.8, W * 0.42), p0 = e ? z - w : a, p1 = p0 + w, y = top + 2, m = (p0 + p1) / 2, q = w / 2, [r0, r1] = e ? [a, p0] : [p1, z]; gysBody(K, a, z, { up }); gysEaves(K, r0, r1, top, 2.2); gykMass(K, p0, p1, 0, w, top, y, K.wall, { fr: "o", parts: "fblr" }); gykBack(K, p0, p1, w, top - 0.4, top); if (d > w + 1) gysEaves(K, p0, p1, top, 1.4, { n0: w + 0.4 });
    gykBox(K, p0 - 0.3, p1 + 0.3, -0.35, w + 0.3, y, y + 0.2, white, "fblrtu"); gykDrum(K, m, q, q * 0.98, y + 0.2, y + 1.9, 0x9cb4b4, { tag: GYK_LAMP }); gykFine(K, () => { for (let i = 0; i < 8; i++) { const t = Math.PI * (i + 0.5) / 4, x = m + Math.sin(t) * q, n = q - Math.cos(t) * q; gykBar(K, [x, n, y + 0.2], [x, n, y + 1.9], 0.13, white); } }); gykCone(K, m, q, K.ends[e] === "party" ? q * 1.06 : q + 0.35, y + 1.9, 1.7, red);
  } else if (kind === 4) {   // a pair of round turrets, one at each end, with a gable between
    const r = Math.min(1.3, W * 0.15); gysBody(K, a, z, { up: W > 9 ? "." + gykRow(W - 5, "x", 3.2, 1, 7) + "." : "w" }); const g = a + 2 * r + 0.4, h = z - 2 * r - 0.4; gysEaves(K, a, z, top, 2.2); if (h - g > 2) { const n = sbRound((h - g) / 9, 1, 2), v = (h - g) / n; for (let i = 0; i < n; i++) gykRoof(K, "N", gykGable(g + v * i, g + v * (i + 1), top + 0.12, Math.min(3.6, v * 0.42), 0), 0.03, d * 0.45, { base: top, span: [g + v * i, g + v * (i + 1)], o0: 0.5, wins: [houseHole(g + v * (i + 0.5), 0.95, top + 0.35, top + 1.5, "a")] }); }
    for (const k of [0, 1] as const) { const [P, Q] = place(r, k), y = top + (k ? 0.5 : 1.7); corbel(P, Q, r, tone); gykDrum(K, P, Q, r, h1 + 0.75, y, tone, { k: "shingle", win: wins(top) }); if (k) bell(P, Q, r, y); else gykLamp(K, P, Q, r * 0.72, y, 1.2, K.roof); }
  } else if (kind === 5) {   // a glazed drum with a dome at the corner, a cornice and a level head
    const r = 1.8, [P, Q] = place(r); gysBody(K, a, z, { up: cut(r) }); gysFlat(K, a, z, 0, d, top, white, 0.3, 0.35); gysFlat(K, a, z, 0, d, top + 0.3, K.wall, 0.9, 0); corbel(P, Q, r, white); gykDrum(K, P, Q, r, h1 + 0.75, top + 1.4, white, { win: wins(top + 0.8) }); gykDrum(K, P, Q, r + 0.18, top + 1.4, top + 1.65, red, { under: shade(red, 0.6), top: red }); gykDrum(K, P, Q, r, top + 1.65, top + 2.6, K.roof, { r1: r * 0.72 }); gykDrum(K, P, Q, r * 0.72, top + 2.6, top + 3.05, K.roof, { r1: 0.45 }); gykLamp(K, P, Q, 0.42, top + 3, 0.75, red, { sides: 6 });
  } else {   // a slim striped tower beside gables end on
    const r = 1.2, [P, Q] = place(r), [p0, p1] = rest(r), n = sbRound((p1 - p0) / 7, 1, 3), y = top + 3.6, m = 4, H = y - h1 - 0.75; gysBody(K, a, z, { up: cut(r) }); gysEaves(K, e ? p1 : a, e ? z : p0, top, 1.2); gysGables(K, p0, p1, n, top, Math.min(4, (p1 - p0) / n * 0.55), { win: "a", ww: 1.1 }); corbel(P, Q, r, white); for (let i = 0; i < m; i++) gykDrum(K, P, Q, r * (1 - 0.05 * i), h1 + 0.75 + H * i / m, h1 + 0.75 + H * (i + 1) / m, i % 2 ? red : white, { r1: r * (0.95 - 0.05 * i) }); gykLamp(K, P, Q, r * 0.68, y, 1.1, K.dark);
  }
  if (M(4) < 0.6) sbQ(K.F, a + 0.02, z - 0.02, 0.04, h1 - 0.02, h1 + 0.1, white); gysFront(K); gysAwning(K); gykDoor(K);
};

// ---- the driftwood modern shop -------------------------------------------------------------------------------------
const gysDriftmodern: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd, { shop: true }), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 8), f = b.floors, top = f > 1 ? houseY(K, f) : h1 + 0.5, silver = K.b.mat === "glass" ? lerpColor(0xb4b5ac, K.wall, 0.15) : K.wall, dim = shade(silver, 0.8), up = "g".repeat(sbRound(W / 4, 1, 9)), zinc = lerpColor(K.roof, 0x8a9294, 0.4), k = "batten" as const;
  const body = (p0: number, p1: number, y: number, fr: string, c = silver, n1 = d) => { gysMass(K, p0, p1, 0, n1, SB_G, h1, c, { k, bare: true }); if (y > h1 + 0.1) gykMass(K, p0, p1, 0, n1, h1, y, c, { k, bare: true, fr: y - h1 > 1.8 ? fr : ".", rows: Math.max(1, Math.round((y - h1) / 2.9)) }); };
  const slats = (p0: number, p1: number, n: number, y0: number, y1: number) => { const m = sbRound((p1 - p0) / 0.62, 3, 26); n = houseOut(K, y0, n); gykFine(K, () => { for (let i = 0; i <= m; i++) { const p = p0 + 0.13 + (p1 - p0 - 0.26) * i / m; for (const h of [-1, 1]) gykQuad(K, [p - 0.075, n, y0], [p + 0.075, n, y0], [p + 0.075, n, y1], [p - 0.075, n, y1], [0, h, 0], shade(silver, i % 2 ? 1.1 : 0.98)); } for (const y of [y0 + 0.15, y1 - 0.3]) gykBox(K, p0, p1, n + 0.04, n + 0.12, y, y + 0.1, K.dark, "fbtu"); }); };
  const slim = { edge: zinc, c: zinc, roofK: "plain", o0: 0.05, o1: 0.02, k, end: silver } as const;
  if (kind === 0) {   // folded gables, each with its ridge pushed to one side
    const n = sbRound(W / 6, 1, 5), w = W / n; body(a, z, top, up); for (let i = 0; i < n; i++) { const p = a + w * i, r = w * (i % 2 ? 0.28 : 0.72), h = Math.min(3.6, w * 0.5); gykRoof(K, "N", [[p, top - 0.02], [p + r, top + h], [p + w, top - 0.02]], 0, d, { base: top, span: [p, p + w], ...slim, wins: [houseHole(p + (r > w / 2 ? w * 0.62 : w * 0.38), w * 0.28, top + 0.15, top + h * 0.5, "h")] }); }
  } else if (kind === 1) {   // a glass box behind a screen of slats that stands out from it
    body(a, z, top + 0.3, up, dim); gysFlat(K, a, z, 0, d, top + 0.3, K.dark, 0.18, 0); slats(a, z, -0.5, h1 + 0.14, Math.max(top + 0.9, h1 + 2.4)); gykBox(K, a, z, -0.52, 0, h1 + 0.02, h1 + 0.14, K.dark, "flrtu");
  } else if (kind === 2) {   // one steep gable without eaves, its end all glass behind slats
    const w = Math.min(W, 9.5), p = K.q0 < a + W * 0.4 ? a : z - w, q = p + w, h = Math.min(6.4, w * 0.8), m = (p + q) / 2; body(p, q, top, "g"); gykRoof(K, "N", [[p, top - 0.02], [m, top + h], [q, top - 0.02]], 0, d, { base: top, span: [p, q], ...slim, wins: [houseHole(m, w * 0.5, top + 0.1, top + h * 0.42, "h"), houseHole(m, w * 0.2, top + h * 0.48, top + h * 0.72, "h")] }); if (f > 1) slats(p + 0.2, m - 0.4, -0.14, h1 + 0.2, top - 0.1);
    const y = Math.max(h1, top - 2.8); for (const [x0, x1] of [[a, p], [q, z]]) if (x1 - x0 > 0.3) { body(x0, x1, y, "g".repeat(sbRound((x1 - x0) / 4, 1)), dim, d - 1); gysFlat(K, x0, x1, 0, d - 1, y, zinc, 0.22, 0); }
  } else if (kind === 3) {   // the ribs of a boat over a roof terrace
    const y = top + 0.2, n = sbRound(W / 3, 2, 8), h = 2.9, t = y + 2.1, V: GykLine = [[0.15, y], [0.05, y + h * 0.5], [d * 0.12, y + h * 0.85], [d * 0.3, y + h * 1.05]]; body(a, z, top, up); gysFlat(K, a, z, 0, d, top, zinc, 0.2, 0); gykMass(K, a + W * 0.15, z - W * 0.15, d * 0.45, d * 0.8, y, t, dim, { k, bare: true, fr: up }); gysFlat(K, a + W * 0.15, z - W * 0.15, d * 0.45, d * 0.8, t, zinc, 0.15, 0.1);
    for (let i = 0; i <= n; i++) { const p = a + 0.25 + (W - 0.5) * i / n; for (let j = 1; j < 4; j++) gykBar(K, [p, V[j - 1][0], V[j - 1][1]], [p, V[j][0], V[j][1]], 0.17, silver); gykBar(K, [p, d * 0.3, y + h * 1.05], [p, d * 0.45 - 0.1, y], 0.12, silver); } for (const j of [1, 3]) gykBar(K, [a + 0.1, V[j][0], V[j][1]], [z - 0.1, V[j][0], V[j][1]], 0.15, silver, 4); gykRail(K, a + 0.1, z - 0.1, 0.18, y, K.dark, false, false); gykTop(y + h);
  } else if (kind === 4) {   // two boxes slid past one another, the upper one out over the pavement
    const o = houseOut(K, h1, -0.8), q = a + W * 0.62, t = Math.max(top, h1 + 2.6), y = Math.max(h1 + 0.02, t - 1.6), e = d * 0.7, z1 = "g".repeat(sbRound((q - a) / 4, 1)); gysMass(K, a, z, 0, d, SB_G, h1, dim, { k, bare: true }); gykMass(K, a, q, o, e, h1, t, silver, { k, bare: true, fr: z1, rows: Math.max(1, f - 1) }); gykSoffit(K, a, q, o, 0, h1, silver, true); gysFlat(K, a, q, o, e, t, zinc, 0.2, 0); gysFlat(K, a, q, e + 0.04, d, h1, zinc, 0.2, 0);
    if (f > 1) { gykMass(K, q, z, 0.9, d, h1, y, dim, { k, bare: true, fr: "g" }); gysFlat(K, q, z, 0.9, d, y, zinc, 0.2, 0); sbFlat(K.F, gykLo(K, q), gykHi(K, z), -0.9, -0.02, h1 + 0.012, K.wood); gykRail(K, q + 0.05, z, 0.05, h1, K.dark, false, false); } else gysFlat(K, q, z, 0, d, h1, zinc, 0.2, 0);
  } else if (kind === 5) {   // one slope rising to the street over a clear strip of glass
    const y = top + 1.7; body(a, z, top, f > 1 ? gysRow(K, W, "i", 1.7) : "."); gykRoof(K, "P", [[-0.8, y + 0.45], [d, top - 0.6]], a, z, { base: top - 0.55, span: [0, d], ...slim, th: 0.24, o1: 0.05, ends: "01" }); gykParapet(K, [[-0.8, y + 0.45], [d, top - 0.6]], a, z, top - 0.01, silver); gykMass(K, a, z, 0, 0.6, top, y, silver, { k, bare: true, fr: up.replace(/g/g, "h"), parts: "f" });
  } else if (kind === 6) {   // a roof folded inward, over slats that step up with it
    const m = a + W * (0.35 + M(1) * 0.25), h = 1.7 + W * 0.03; body(a, z, top, up); gykRoof(K, "N", [[a, top + h], [m, top + 0.1]], 0, d, { base: top, span: [a, m], ...slim, high: "l" }); gykRoof(K, "N", [[m, top + 0.1], [z, top + h * 1.35]], 0, d, { base: top, span: [m, z], ...slim, high: "r" }); if (f > 1) slats(m, z, -0.3, h1 + 0.15, top + 0.05);
  } else {   // a long vault like a boat's keel, glazed at the end
    const n = sbRound(W / 11, 1, 3), w = W / n; body(a, z, top, up); for (let i = 0; i < n; i++) { const p = a + w * i, h = Math.min(4.8, w * 0.5); gykRoof(K, "N", gykKeel(p, p + w, top, h), 0, d, { base: top, span: [p, p + w], ...slim, o0: 0.35, wins: [houseHole(p + w / 2, w * 0.6, top + 0.15, top + h * 0.5, "h"), houseHole(p + w / 2, w * 0.28, top + h * 0.56, top + h * 0.78, "h")] }); }
  }
  gysFront(K, { y1: SB_G + 2.9, trim: K.dark, way: K.Mi(50, 2) * 3 }); gykFine(K, () => { for (const [p, q] of gysBays(K, 4)) for (const e of [p - 0.18, q + 0.18]) gykBox(K, e - 0.07, e + 0.07, -0.22, 0, SB_G, SB_G + 3.12, silver, "flrt"); }); gysAwning(K); gykDoor(K);
};

// ---- works ---------------------------------------------------------------------------------------------------------
// The ground floor of a works: a great door in each second or third bay of the front and windows in the others.
function gysWorksLow(K: GykKit, each: number, gates: number, k = "w") {
  const y1 = Math.min(SB_G + 3, K.h1 - 0.35); for (const [i, [p, q]] of gysBays(K, each).entries()) if (i % gates === 0 && q - p > 2.2) gysGate(K, Math.max(p, (p + q) / 2 - 2), Math.min(q, (p + q) / 2 + 2), y1); else { const n = sbRound((q - p) / 2.8, 1, 3); for (let j = 0; j < n; j++) gykPane(K, K.F, 0, houseHole(p + (q - p) * (j + 0.5) / n, k === "p" ? 1.7 : 1, SB_G + 1, SB_G + 2.5, k)); }
}
const gysSailworks: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 7), f = b.floors, top = houseY(K, f), strip = "h", up = f > 2 ? [gysRow(K, W, "w", 2.6), strip] : strip, sd = f > 2 ? [".w.w.", ".w.w.", "h"] : [".w.w.", "h"], r = 2.8 + M(1) * 0.9;
  const hoist = (p: number, y: number, at = 0) => gykHoist(K, p, at, y, { load: K.Mi(5, 2) ? "bale" : "net", drop: 1 });
  gysMass(K, a, z, 0, d, SB_G, h1); gykMass(K, a, z, 0, d, h1, top, K.wall, { fr: up, sd: sd.slice(1), rows: f - 1 });
  if (kind === 0) {   // a long plain roof whose strip of windows runs under the eaves, with a hoist house in the middle
    gysEaves(K, a, z, top, r); const m = a + W / 2; gykDormer(K, m, 3.2, 0.3, top - 0.05, 2.2, 4.8, { win: "l", rise: 1.7, rear: true }); hoist(m, top + 2.5, 0.3); gykChimney(K, a + 1.4, d * 0.45, top + r - 0.5, 1.7, 1, 0.9, gysBrick);
  } else if (kind === 1) {   // a raised strip of glass along the ridge too
    gysEaves(K, a, z, top, 2.2, { at: 0.5 }); gysMonitor(K, a + W * 0.08, z - W * 0.08, d / 2 - 1.7, d / 2 + 1.7, top + 1.6, 1.5); hoist(a + W * 0.25, top + 0.02); hoist(z - W * 0.25, top + 0.02);
  } else if (kind === 2) {   // hoist gables in step along the eaves
    const m = sbRound(W / 7.5, 2, 5); gysEaves(K, a, z, top, r + 0.4); for (let i = 0; i < m; i++) { const p = a + W * (i + 0.5) / m, w = 3.4; gykRoof(K, "N", gykGable(p - w / 2, p + w / 2, top + 0.1, 2.9, 0.2), 0.02, d * 0.42, { base: top, span: [p - w / 2, p + w / 2], ends: "0", o0: 0.45, wins: [houseHole(p, 1.3, top + 0.2, top + 1.5, "l")] }); hoist(p, top + 1.9); }
  } else if (kind === 3) {   // a tall gable at each end with the long loft slung between
    const w = Math.min(7.5, W * 0.3), y = top + 1.4; gysEaves(K, a + w, z - w, top, 2.2); for (const [p, q] of [[a, a + w], [z - w, z]]) { gykMass(K, p, q, 0, d, top, y); gysGables(K, p, q, 1, y, w * 0.55, { win: "l" }); hoist((p + q) / 2, y + Math.min(2.4, w * 0.33)); }
  } else if (kind === 4) {   // a steep-sided roof with a second strip of windows in it
    gykHip(K, [a - 0.2, z + 0.2, -0.3, d + 0.02], top, [a + 0.5, z - 0.5, 1.1, d - 1.1], top + 2.9, K.roof, { edge: K.trim, top: shade(K.roof, 1.1) }); const m = sbRound(W / 6, 2, 6); for (let i = 0; i < m; i++) gykDormer(K, a + W * (i + 0.5) / m, Math.min(3.8, W / m * 0.68), 0.3, top + 0.55, 1.3, 2.4, { kind: "shed", win: "h" });
  } else if (kind === 5) {   // a cross tower with a bell loft over the long roof
    const m = a + Math.max(2.6, W * 0.36), y = top + 3.2; gysEaves(K, a, m - 2.2, top, r); gysEaves(K, m + 2.2, z, top, r); gykMass(K, m - 2.2, m + 2.2, 0, 4.4, top, y, K.wall, { fr: "l" }); gykBack(K, m - 2.2, m + 2.2, 4.4, top - 0.6, top); gysEaves(K, m - 2.2, m + 2.2, top, 1.6, { n0: 4.8 }); gykHip(K, [m - 2.55, m + 2.55, -0.4, 4.75], y, [m - 1.25, m + 1.25, 0.95, 3.45], y + 0.8, K.roof, { edge: K.trim }); gysMonitor(K, m - 1.2, m + 1.2, 1, 3.4, y + 0.75, 1.5, "v", 1.4); hoist(m, y - 0.3);
  } else {   // a tall north light that leans back from the street, all glass
    const h = 3.2, L: GykLine = [[-0.3, top - 0.12], [d * 0.3, top + h], [d, top - 0.4]], m = sbRound(W / 4.2, 2, 8), P = (p: number, t: number, e = 0): GykPt => { const n = d * 0.3 * t; return [p, n - 0.09 - e, gykHeight(L, n) + 0.05 + e * 0.7]; }; gykRoof(K, "P", L, a, z, { base: top - 0.45, span: [0, d], o0: 0.15, o1: 0.15 });
    for (let i = 0; i < m; i++) { const p = a + W * (i + 0.08) / m, q = a + W * (i + 0.92) / m, t = (p + q) / 2; gykQuad(K, P(p, 0.12), P(q, 0.12), P(q, 0.86), P(p, 0.86), [0, -1, 0.4], i % 3 === K.Mi(6, 3) ? 0x8fa6aa : 0xb4a988, i % 3 === K.Mi(6, 3) ? undefined : KIT_SHINE); gykFine(K, () => gykQuad(K, P(t - 0.05, 0.12, 0.03), P(t + 0.05, 0.12, 0.03), P(t + 0.05, 0.86, 0.03), P(t - 0.05, 0.86, 0.03), [0, -1, 0.4], K.pale)); } hoist(a + W * 0.2, top + 0.02);
  }
  gysWorksLow(K, 5.4, 3); if (M(4) < 0.5) sbQ(K.F, a + 0.03, z - 0.03, 0.045, h1 - 0.02, h1 + 0.16, K.pale); gykDoor(K);
};

const gysHerringworks: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd), { a, z, W, d, M } = K, kind = K.Mi(0, 8), f = b.floors, top = f > 1 ? houseY(K, f) : K.h1 + 0.6, up = gysRow(K, W, "v", 3), n = sbRound(W / 5, 3, 7), w = W / n, tar = lerpColor(K.wall, 0x4a4640, 0.55), r = 2.6 + M(1);
  const body = (fr = up) => { gysMass(K, a, z, 0, d, SB_G, K.h1); gykMass(K, a, z, 0, d, K.h1, top, K.wall, { fr: f > 1 ? fr : ".", rows: Math.max(1, f - 1), bare: f < 2 }); };
  const rack = (p0: number, p1: number, n0: number, n1: number, y: number, h: number) => { const m = sbRound((p1 - p0) / 3, 1, 7); for (let i = 0; i <= m; i++) { const p = p0 + 0.1 + (p1 - p0 - 0.2) * i / m; for (const q of [n0, n1]) gykBox(K, p - 0.08, p + 0.08, q, q + 0.16, y, y + h, K.wood, "fblr"); } for (const [q, v] of [[n0, h], [n1, h], [n0, h * 0.58]]) gykBox(K, p0, p1, q + 0.04, q + 0.12, y + v - 0.1, y + v + 0.02, K.wood, "fbtu"); gykFine(K, () => { const k = Math.min(26, Math.floor((p1 - p0) / 0.5)); for (let i = 0; i < k; i++) { const p = p0 + 0.3 + (p1 - p0 - 0.6) * i / Math.max(1, k - 1), v = y + (i % 2 ? h * 0.58 : h) - 0.12; gykTri(K, [p - 0.13, n0 + 0.01, v - 0.06], [p + 0.13, n0 + 0.01, v - 0.06], [p, n0 + 0.01, v - 0.78], [0, -1, 0], i % 3 ? 0xb8a070 : 0x9c7a48); } }); gykTop(y + h); };
  if (kind === 0) {   // a row of tall louvred vents along the ridge
    body(); gysEaves(K, a, z, top, r); for (let i = 0; i < n; i++) gysVent(K, a + w * (i + 0.5), d * 0.45, Math.min(1.7, w * 0.42), top + r - 0.7, 2.7);
  } else if (kind === 1) {   // narrow smokehouses side by side, each a steep gable with a louvred slot
    const t = top + 0.7; gysMass(K, a, z, 0, d, SB_G, K.h1); for (let i = 0; i < n; i++) { const c = i % 2 ? tar : K.wall; gykMass(K, a + w * i, a + w * (i + 1), 0, d, K.h1, t, c, { fr: f > 1 ? "v" : ".", rows: Math.max(1, f - 1) }); gysGables(K, a + w * i, a + w * (i + 1), 1, t, Math.min(5, w * 0.85), { win: "v", ww: 1, end: c }); }
  } else if (kind === 2) {   // a brick stack out of the middle, with drying racks along the roof on both sides
    body(gysRow(K, W, "w", 2.8)); gysFlat(K, a, z, 0, d, top); const m = a + W * 0.42, y = top + 0.24; gysStack(K, m, d * 0.4, top - 0.1, 7.5, 1, gysBrick); rack(a + 0.4, m - 1.5, 0.5, 2.4, y, 2.2); rack(m + 1.5, z - 0.4, 0.5, 2.4, y, 2.2);
  } else if (kind === 3) {   // kilns under steep four-sided roofs with a turning cowl on each
    const m = sbRound(W / 7, 2, 5), v = W / m, h = Math.min(4.6, v * 0.72), e = Math.min(d, v * 1.25), q = e / 2 - 0.15; body(gysRow(K, W, "s", 2.8)); if (e < d - 0.5) gykRoof(K, "P", [[e, top + 0.6], [d, top - 0.05]], a, z, { base: top, span: [e, d], o0: 0, o1: 0 }), gykClad(K, [a, e + 0.015, top - 0.05], [z, e + 0.015, top - 0.05], [z, e + 0.015, top + 0.6], [a, e + 0.015, top + 0.6], [0, -1, 0], K.wall, K.skin); else gysFlat(K, a, z, 1, d, top - 0.02, K.trim, 0.1, 0);
    for (let i = 0; i < m; i++) { const p = a + v * i, c = p + v / 2; gykHip(K, [p + (i ? 0.02 : -0.25), p + v + (i < m - 1 ? -0.02 : 0.25), -0.35, e], top - 0.02, [c - 0.5, c + 0.5, q - 0.5, q + 0.5], top + h, K.roof, { edge: K.trim }); gykDrum(K, c, q, 0.6, top + h - 0.1, top + h + 0.8, K.pale, { sides: 6 }); gykDrum(K, c, q, 0.72, top + h + 0.8, top + h + 2, K.pale, { sides: 6, r1: 0.12, under: 0x33383a, top: K.pale }); gykFine(K, () => gykBar(K, [c - 0.2, q - 0.15, top + h + 1.6], [c + 0.9, q - 0.75, top + h + 1.9], 0.09, K.red)); }
  } else if (kind === 4) {   // an upper floor open to the wind, hung with fish
    const y0 = f > 1 ? houseY(K, f - 1) : K.h1, t = y0 + 2.8, dp = 2.2; gysMass(K, a, z, 0, d, SB_G, K.h1); if (y0 > K.h1 + 0.2) gykMass(K, a, z, 0, d, K.h1, y0, K.wall, { fr: up }); gykMass(K, a, z, dp, d, y0, t, tar, { bare: true }); sbFlat(K.F, gykLo(K, a), gykHi(K, z), -dp, 0, y0 + 0.012, K.wood); { const h = t - 0.1 + 2.3 * (dp + 0.5) / (d * 0.5 + 0.5) - 0.05; gykClad(K, [a, dp + 0.005, t - 0.02], [z, dp + 0.005, t - 0.02], [z, dp + 0.005, h], [a, dp + 0.005, h], [0, -1, 0], tar, K.skin); } rack(a + 0.05, z - 0.05, 0.06, 1.3, y0, 2.5); gykRoof(K, "P", [[-0.5, t - 0.1], [d * 0.5, t + 2.2], [d, t - 0.1]], a, z, { base: t, span: [dp, d], o0: 0.2, o1: 0.2 }); for (const p of [0.25, 0.75]) gysVent(K, a + W * p, d * 0.5, 1.3, t + 1.8, 1.7);
  } else if (kind === 5) {   // roofs in steps, each with its iron pipe
    const m = sbRound(W / 7, 3, 5), v = W / m; body(gysRow(K, W, "s", 2.6)); for (let i = 0; i < m; i++) { const y = top + 0.25 + i * 0.75, p = a + v * i; gykMass(K, p, p + v, 0, d, top, y, K.wall, { bare: true }); gykRoof(K, "N", [[p - (i ? 0 : 0.3), y - 0.05], [p + v + 0.15, y + 1.5]], 0, d, { base: y, span: [p, p + v], high: "r", wins: [houseHole(p + v * 0.76, 1.3, y + 0.14, y + 0.76, "v")] }); gysStack(K, p + v * 0.45, 2.2, y + 0.4, 3.2, 0.26, 0x4a5052, true); }
  } else if (kind === 6) {   // a tall smoke tower louvred up its sides, beside a low curing shed
    const w0 = Math.min(5.6, W * 0.34), y = top + 4.4, q = w0 + 0.6; body(gysRow(K, W, "w", 3)); gykMass(K, a, a + w0, 0, q, top, y, tar, { fr: "vv", rows: 2, sd: "vv" }); gykBack(K, a, a + w0, q, top - 0.6, top, tar); gykHip(K, [a - 0.35, a + w0 + 0.35, -0.4, q + 0.4], y - 0.03, [a + w0 / 2 - 0.5, a + w0 / 2 + 0.5, q / 2 - 0.5, q / 2 + 0.5], y + 1.8, K.roof, { edge: K.trim }); gysVent(K, a + w0 / 2, q / 2, 1.1, y + 1.5, 1.4, tar); gysEaves(K, a + w0, z, top, 2.4); if (d > q + 2) gysEaves(K, a, a + w0, top, 1.6, { n0: q + 0.4 });
  } else {   // a gambrel cut through by upright louvres from eave to ridge
    const h = 4.4, L: GykLine = [[-0.35, top - 0.12], [1.2, top + h * 0.7], [d * 0.46, top + h], [d - 1.2, top + h * 0.66], [d, top - 0.1]]; body(); gykRoof(K, "P", L, a, z, { base: top, span: [0, d], o0: 0.12, o1: 0.12 }); for (let i = 0; i < n; i++) { const p = a + w * (i + 0.5), q = Math.min(1.6, w * 0.36); gykMass(K, p - q / 2, p + q / 2, 0.18, d * 0.46, top + 0.25, top + h + 0.3, tar, { fr: ".", parts: "fblr", bare: true }); gykPane(K, K.F, -0.18, houseHole(p, q * 0.7, top + 0.6, top + h, "v")); gykRoof(K, "P", [[-0.05, top + h + 0.75], [d * 0.46 + 0.15, top + h + 0.2]], p - q / 2, p + q / 2, { base: top + h + 0.3, span: [0.18, d * 0.46], end: tar, o0: 0.12, o1: 0.12, th: 0.14 }); gykClad(K, [p - q / 2, 0.18, top + h + 0.3], [p + q / 2, 0.18, top + h + 0.3], [p + q / 2, 0.18, top + h + 0.68], [p - q / 2, 0.18, top + h + 0.68], [0, -1, 0], tar, K.skin); }
  }
  gysWorksLow(K, 4.8, 2, kind % 2 ? "v" : "w"); gykDoor(K);
};

const gysCanneryshed: SbDraw = (b, _g, s, rnd) => {
  const K = gykStart(b, s, rnd), { a, z, W, d, M, h1 } = K, kind = K.Mi(0, 7), f = b.floors, top = f > 1 ? houseY(K, f) : h1 + 0.8, n = sbRound(W / 6, 2, 6), w = W / n, c1 = lerpColor(K.wall, 0xa0483a, 0.55), c2 = lerpColor(K.wall, K.sea, 0.5), tin = 0x9aa4a2;
  const body = (p0 = a) => { gysMass(K, p0, z, 0, d, SB_G, h1); gykMass(K, p0, z, 0, d, h1, top, K.wall, { fr: f > 1 ? gysRow(K, z - p0, "p", 3.4) : ".", rows: Math.max(1, f - 1), bare: true }); };
  if (kind === 0) {   // gables in a row, all of one pitch
    body(); gysGables(K, a, z, n, top, Math.min(3.8, w * 0.52), { win: "h", ww: w * 0.3 });
  } else if (kind === 1) {   // saw teeth with a louvre in each, and a row of cowls
    body(); gysGables(K, a, z, n, top, 2.9, { at: 0.1, win: "v", ww: 1.5 }); for (let i = 0; i < n; i++) gykPipe(K, a + w * (i + 0.45), d * 0.3, top + 1.2, 2.1, 0.22, tin);
  } else if (kind === 2) {   // two houses, tall and low, joined by a conveyor that climbs between them
    const e = Math.min(9, W * 0.34), y = top + 2.8, q = z - Math.min(6, W * 0.24), m = (a + e + q) / 2; body(); gykMass(K, a, a + e, 0, d, top, y, c1, { fr: gysRow(K, e, "w", 2.8), bare: true }); gysGables(K, a, a + e, 1, y, e * 0.4, { win: "l", end: c1 }); gysFlat(K, a + e, z, 0, d, top, K.trim, 0.3, 0); gykMass(K, q, z, 1.2, d * 0.7, top + 0.3, top + 2.2, c2, { fr: "h", bare: true }); gysEaves(K, q, z, top + 2.2, 1.1, { n0: 1.2, n1: d * 0.7 }); gysBridge(K, a + e, y - 1.6, q, top + 0.45, 2, 1.5, 1.25, tin); gykFine(K, () => { for (const k of [2.05, 3.4]) gykBar(K, [m, k, top + 0.3], [m, k, (y + top) / 2 - 0.55], 0.18, gysIron, 4); });
  } else if (kind === 3) {   // a water tank on legs over a low roof with a raised light
    body(); gysEaves(K, a, z, top, 1.8, { at: 0.55 }); gysTank(K, a + W * 0.26, d * 0.3, top + 0.4, 3.4, 1.65, 2.5, lerpColor(K.wood, 0x8a5a44, 0.3)); gysMonitor(K, a + W * 0.45, z - W * 0.08, d * 0.55 - 1.4, d * 0.55 + 1.4, top + 1.3, 1.3);
  } else if (kind === 4) {   // a brick boiler house at one end with a tall stack, and gables beyond
    const e = Math.min(7, W * 0.3), y = top - 0.4; gysMass(K, a, a + e, 0, d, SB_G, h1, gysBrick, { k: "brick" }); gykMass(K, a, a + e, 0, d, h1, y, gysBrick, { k: "brick", fr: f > 1 ? "aa" : ".", rows: Math.max(1, f - 1) }); gysFlat(K, a, a + e, 0, d, y, K.pale, 0.3, 0); body(a + e); gysGables(K, a + e, z, sbRound((W - e) / 6.5, 1, 5), top, 2.8, { win: "h", ww: 1.8 }); gysStack(K, a + e * 0.5, d * 0.35, y, 9, 1.05, gysBrick);
  } else if (kind === 5) {   // wide and narrow gables by turns, the narrow ones tall and painted
    const m = sbRound(W / 6.5, 2, 6), g = Array.from({ length: m }, (_, i) => (i % 2 ? 0.62 : 1.3)), t = g.reduce((p, q) => p + q, 0); let p = a; gysMass(K, a, z, 0, d, SB_G, h1); for (let i = 0; i < m; i++) { const v = W * g[i] / t, y = top + (i % 2 ? 1.5 : 0), c = i % 2 ? (M(2) < 0.5 ? c1 : c2) : K.wall; gykMass(K, p, p + v, 0, d, h1, y, c, { fr: f > 1 ? gysRow(K, v, i % 2 ? "t" : "p", 3.2) : ".", rows: Math.max(1, f - 1), bare: true }); gysGables(K, p, p + v, 1, y, Math.min(3.8, v * (i % 2 ? 0.7 : 0.36)), { win: i % 2 ? "l" : "h", ww: i % 2 ? 1.3 : v * 0.34, end: c }); p += v; }
  } else {   // a long vault with an elevator house at one end, fed by a conveyor along the roof
    const e = Math.min(5, W * 0.26), h = 2.9, y = top + 4.6; body(); gykRoof(K, "P", Array.from({ length: 7 }, (_, j): [number, number] => { const t = Math.PI * (1 - j / 6); return [d / 2 + Math.cos(t) * (d / 2 + (j ? 0 : 0.25)), top + Math.sin(t) * h - (j ? 0 : 0.05)]; }), a + e, z, { base: top, span: [0, d], c: lerpColor(K.roof, tin, 0.5), roofK: "metal", o0: 0, o1: 0.15 }); gykMass(K, a, a + e, 0, 5.4, top, y, c1, { fr: "l", rows: 2, bare: true }); gykBack(K, a, a + e, 5.4, top - 0.6, top, c1); gysEaves(K, a, a + e, y, 1.3, { n1: 5.4 }); if (d > 7.5) gysEaves(K, a, a + e, top, 1.2, { n0: 5.8 }); gysBridge(K, a + e, y - 1.7, Math.min(z - 1.2, a + W * 0.75), top + 1.75, 1.35, 1.3, 1.1, tin);
  }
  gysWorksLow(K, 5.6, 2, "p"); if (M(4) < 0.6) sbQ(K.F, a + 0.03, z - 0.03, 0.03, h1 - 0.2, h1 - 0.03, c1); gykDoor(K);
};

const GYS_OLD: BuildingType["entries"] = [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.recess, 2, 0, 1], w: 3 }, { e: [ENTRY.stoop, 0, 1, 0.45], w: 1.5 }, { e: [ENTRY.recess, 5, 1, 1.2], w: 2 }, { e: [ENTRY.flush, 5], w: 1.5 }];
const GYS_SHOP: BuildingType["entries"] = [{ e: [ENTRY.recess, 2, 0, 1.1], w: 3 }, { e: [ENTRY.flush, 1], w: 2.5 }, { e: [ENTRY.recess, 4, 0, 1.3], w: 2 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 1.5 }];
const GYS_NEW: BuildingType["entries"] = [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 2.5 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 2 }, { e: [ENTRY.flush, 1], w: 1.5 }];
const GYS_WORK: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 4 }, { e: [ENTRY.flush, 3], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.45], w: 1 }];
export const GREYBOARDSHOP_TYPES: Record<string, BuildingType> = {
  shipstore: { draw: gysShipstore, years: [1796, 1868], width: [6.6, 28], depth: [10, 16], floors: [2, 3], mats: ["wood", "shingle"], shop: "always", entries: GYS_OLD, done: [] },
  squallshop: { draw: gysSquallshop, years: [1868, 1914], width: [6.6, 30], depth: [10, 16], floors: [2, 3], mats: ["wood"], shop: "always", entries: GYS_SHOP, done: ["awning"] },
  netloftshop: { draw: gysNetloftshop, years: [1880, 1940], width: [7, 32], depth: [10, 16], floors: [2, 3], mats: ["shingle", "wood"], shop: "always", entries: GYS_SHOP, done: [] },
  chowdershack: { draw: gysChowdershack, years: [1920, 1968], width: [7, 26], depth: [10, 15], floors: [1, 2], mats: ["wood", "shingle"], shop: "always", entries: GYS_SHOP, done: ["awning"] },
  whalertavern: { draw: gysWhalertavern, years: [1790, 1890], width: [7, 24], depth: [10, 15], floors: [2, 3], mats: ["wood", "brick"], shop: "always", entries: GYS_OLD, done: [] },
  fishhall: { draw: gysFishhall, years: [1930, 1984], width: [8, 36], depth: [10, 16], floors: [1, 2], mats: ["metal", "wood"], shop: "always", entries: GYS_NEW, done: [] },
  beaconshop: { draw: gysBeaconshop, years: [1896, 1946], width: [7, 30], depth: [10, 16], floors: [2, 3], mats: ["brick", "shingle"], shop: "always", entries: GYS_SHOP, done: ["awning"] },
  driftmodern: { draw: gysDriftmodern, years: [1988, 2023], width: [7, 34], depth: [10, 16], floors: [1, 3], mats: ["wood", "glass"], shop: "always", entries: GYS_NEW, done: ["awning"] },
  sailworks: { draw: gysSailworks, years: [1838, 1930], width: [12.4, 42], depth: [11.4, 17], floors: [2, 3], mats: ["wood", "brick"], entries: GYS_WORK, done: [] },
  herringworks: { draw: gysHerringworks, years: [1860, 1950], width: [12.4, 42], depth: [11.4, 17], floors: [1, 3], mats: ["wood", "brick"], entries: GYS_WORK, done: [] },
  canneryshed: { draw: gysCanneryshed, years: [1900, 1976], width: [12.4, 42], depth: [11.4, 17], floors: [1, 3], mats: ["metal", "wood"], entries: GYS_WORK, done: [] },
};
