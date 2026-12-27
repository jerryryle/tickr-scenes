// Building types: the oldest streets of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md): the timber fronts of the Shambles, their market place, and the shops with bowed windows. They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts.
//
// A timber house is three boxes, each farther out over the street than the one below, under a gable. Its **frame** (rvoFrame) is flat strips of oak laid on the plaster of a face, with the windows as holes in it.
// Its first jetty lies under 3.6 m, so it stays behind the pavement's edge. The second takes the whole allowance over the pavement.
import type { BuildingType } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace } from "./streetblocks.ts";
import type { FykKit, FykPane } from "./streetferry.ts";
import { shade } from "./colour.ts";
import { SB_G, SB_OVER, sbFlat, sbOldShop, sbPic, sbPt, sbQ, sbRound } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { FYK_WARM, fykArc, fykBar, fykBow, fykBox, fykCeil, fykCurve, fykDoor, fykDormer, fykFace, fykFloor, fykLamp, fykLid, fykMass, fykPane, fykParapet, fykPipe, fykPost, fykRoof, fykStart } from "./streetferry.ts";
import { rvnRoof, rvnStack, rvnStart } from "./streetraven.ts";
import { houseEnd, houseGable, houseQuad, houseTri } from "./kit/house.ts";
import { KIT_LIGHT, kitFine, kitLight } from "./kit/kit.ts";

const RVO_IRON = 0x24262a, RVO_LEATHER = 0x7a4a28, RVO_LEAD = 0x6f777b, RVO_STONE = 0xa39a88, RVO_BRICK = 0x7a4a3c;

// ---- timber ------------------------------------------------------------------------------------------
// A flat strip of oak on a face from (t0, y0) to (t1, y1), w wide and o proud of it.
function rvoStrip(K: FykKit, G: SbFace, t0: number, y0: number, t1: number, y1: number, w: number, o: number, c: number) {
  const l = Math.hypot(t1 - t0, y1 - y0) || 1, a = -(y1 - y0) / l * w / 2, b = (t1 - t0) / l * w / 2, O = sbPt(G, 0, 0), H = sbPt(G, 0, 1), h = [H[0] - O[0], 0, H[1] - O[1]] as [number, number, number];
  const at = (t: number, y: number) => { const [x, z] = sbPt(G, t, o); return [x, y, z] as const; }, [p, q, r, v] = [at(t0 - a, y0 - b), at(t1 - a, y1 - b), at(t1 + a, y1 + b), at(t0 + a, y0 + b)];
  K.s.tri(...p, ...q, ...r, c, h); K.s.tri(...p, ...r, ...v, c, h);
}
// A leaded window: a row of n lights between oak mullions.
function rvoLights(K: FykKit, G: SbFace, o: number, h: FykPane, n: number, c: number) {
  const { a, z, u, v } = h; kitFine(K, () => sbQ(G, a - 0.1, z + 0.1, o + 0.075, u - 0.1, v + 0.1, c)); sbPic(G, a, z, o + 0.1, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  kitFine(K, () => { for (let i = 1; i < n; i++) { const t = a + (z - a) * i / n; sbQ(G, t - 0.045, t + 0.045, o + 0.125, u, v, c); } const y = u + (v - u) * 0.62; sbQ(G, a, z, o + 0.145, y - 0.035, y + 0.035, c); });
}
// The frame of a storey's wall over t0..t1 and y0..y1 of a face at o, round the windows H. The patterns: 0 close upright studs, 1 square panels with a brace at each end, 2 a row of chevrons under the windows' sills. The studs lean by `skew` over the storey, as an old frame's do.
function rvoFrame(K: FykKit, G: SbFace, o: number, t0: number, t1: number, y0: number, y1: number, H: readonly FykPane[], pat: number, c: number, skew = 0) {
  const sill = H.length ? H[0].u - 0.1 : y0 + (y1 - y0) * 0.42, post = (t: number, u: number, v: number, w: number, lean = 0) => rvoStrip(K, G, t, u, t + lean, v, w, o + 0.03, c), free = (t: number) => !H.some((h) => t > h.a - 0.2 && t < h.z + 0.2), L = t1 - t0;
  rvoStrip(K, G, t0, y1 - 0.09, t1, y1 - 0.09, 0.18, o + 0.05, c); for (const t of [t0 + 0.11, t1 - 0.11]) post(t, y0, y1, 0.22);
  if (pat === 0) { const n = sbRound(L / 0.62, 4, 16); for (let i = 1; i < n; i++) { const t = t0 + L * i / n; if (free(t) && free(t + skew)) post(t, y0, y1, 0.15, skew); else kitFine(K, () => post(t, y0, sill, 0.15)); } return; }
  rvoStrip(K, G, t0, sill, t1, sill, 0.16, o + 0.05, c); for (const h of H) for (const t of [h.a - 0.1, h.z + 0.1]) if (t > t0 + 0.35 && t < t1 - 0.35) post(t, y0, y1, 0.16);
  const lo = Math.min(...H.map((h) => h.a), t0 + L * 0.5) - 0.2, hi = Math.max(...H.map((h) => h.z), t0 + L * 0.5) + 0.2;
  if (pat === 1) { for (const [a, z] of [[t0 + 0.2, lo], [t1 - 0.2, hi]]) if (Math.abs(z - a) > 0.35) rvoStrip(K, G, a, y1 - 0.2, z, sill, 0.15, o + 0.015, c); return; }
  const n = 2 * sbRound(L / 1.5, 1, 6); for (let i = 0; i < n; i++) { const a = t0 + 0.15 + (L - 0.3) * i / n, z = t0 + 0.15 + (L - 0.3) * (i + 1) / n; rvoStrip(K, G, a, i % 2 ? sill : y0 + 0.05, z, i % 2 ? y0 + 0.05 : sill, 0.13, o + 0.015, c); }
}
interface RvoHouse { K: FykKit; oak: number; front: readonly number[]; ys: readonly number[] }
// The two upper storeys and the gable of a timber house, over the ground floor whose wall stands at K.N. It returns where each storey's front stands and its floors.
function rvoTimber(b: Parameters<SbDraw>[0], s: Parameters<SbDraw>[2], rnd: Parameters<SbDraw>[3]): RvoHouse {
  const K = rvnStart(b, s, rnd, { open: true, gh: 3.05, fh: 2.5 }), { F, w, d, M, Mi, wall } = K, oak = b.trim, over = Math.min(b.n0, 0.4), f1 = Math.max(-over + 0.09, -K.room + 0.05), f2 = -(over + SB_OVER - 0.03) + 0.09;
  const y1 = K.h1, y2 = y1 + 2.4 + 0.25 * M(11), y3 = y2 + 2.25 + 0.3 * M(12), rise = w * (0.62 + 0.14 * M(13)), at = 0.46 + 0.08 * M(14), pat = Mi(15, 3), up = pat === 2 ? 1 : M(16) < 0.6 ? pat : 1 - pat, skew = 0.16 * (M(24) - 0.5), front = [K.N, f1, f2], ys = [SB_G, y1, y2, y3];
  // (On a corner the top storey leans out over the side street as well.)
  const e0 = K.ends[0] === "street" ? -0.5 : 0, e1 = K.ends[1] === "street" ? w + 0.5 : w;
  for (const i of [1, 2]) {
    const [p0, p1] = i === 2 ? [e0, e1] : [0, w], n = front[i], u = ys[i], v = ys[i + 1], pt = i === 1 ? pat : up, W = p1 - p0, two = W > 4.6 && M(17 + i) < 0.5, lights = two ? 2 : 4, half = Math.min(two ? 0.52 : 1.05, W * 0.25), hy = v - 0.42, H = (two ? [0.29, 0.71] : [0.5 + 0.06 * (M(19 + i) - 0.5)]).map((k): FykPane => ({ a: p0 + W * k - half, z: p0 + W * k + half, u: hy - 0.98, v: hy, k: "p" }));
    if (i === 2 && W > w) fykBox(K, p0, p1, n, d, u, v, wall, "fblr"); else fykMass(K, p0, p1, n, d, u, v, wall, { k: "plain", fr: ".", sd: "." }); rvoFrame(K, F, -n, p0 + 0.02, p1 - 0.02, u, v, H, pt, oak, i === 1 ? skew : -skew); for (const h of H) rvoLights(K, F, -n, h, lights, oak);
    // The beam the storey stands on, the joists that carry it and a brace at each end.
    const back = front[i - 1]; fykBox(K, p0, p1, n - 0.08, back + 0.04, u - 0.02, u + 0.26, oak, "flr"); houseQuad(K, [p0 + 0.06, n - 0.02, u], [p1 - 0.06, n - 0.02, u], [p1 - 0.06, back + 0.03, u], [p0 + 0.06, back + 0.03, u], [0, 0, -1], shade(oak, 0.8));
    kitFine(K, () => { for (const p of [0.14, w - 0.14]) if (p < K.q0 || p > K.q1 || i > 1) fykBar(K, [p, back - 0.02, u - 0.75], [p, n + 0.1, u - 0.02], 0.15, oak); const m = sbRound(w / 0.75, 4, 8); if (i > 1) for (let j = 1; j < m; j++) fykBox(K, w * j / m - 0.07, w * j / m + 0.07, n + 0.06, back, u - 0.17, u - 0.02, shade(oak, 1.15), "flr"); });
    for (const e of [0, 1] as const) if (K.ends[e] === "street") { const S = houseEnd(K, e), o = e ? p1 - w : -p0, L = d - n, Q = [0.27, 0.7].map((k): FykPane => ({ a: n + L * k - 0.55, z: n + L * k + 0.55, u: hy - 0.98, v: hy, k: "p" })); rvoFrame(K, S, o, n, d, u, v, Q, pt, oak); for (const h of Q) rvoLights(K, S, o, h, 2, oak); if (i === 2) { sbQ(S, n - 0.07, d, o + 0.08, u - 0.02, u + 0.26, oak); const x = e ? w : 0, X = e ? p1 : p0; houseQuad(K, [x, n, u], [X, n, u], [X, d, u], [x, d, u], [0, 0, -1], shade(oak, 0.8)); } }
  }
  // The gable, with a collar, two struts and a small window for the loft.
  const c = e0 + (e1 - e0) * at, G = 0.1, collar = y3 + rise * 0.5, xl = e0 + (c - e0) * 0.5, xr = e1 - (e1 - c) * 0.5;
  fykRoof(K, "N", houseGable(e0, e1, y3, rise, at), f2, d, { fo: 0.09, bo: 0.1, e0: K.ends[0] === "party" ? 0 : 0.25, e1: K.ends[1] === "party" ? 0 : 0.25, th: 0.16, edge: oak, end: wall, under: shade(oak, 0.7) });
  rvoStrip(K, F, xl + G, collar, xr - G, collar, 0.17, -f2 + 0.05, oak); rvoStrip(K, F, e0 + 0.5, y3 + 0.05, xl + 0.35, collar, 0.15, -f2 + 0.03, oak); rvoStrip(K, F, e1 - 0.5, y3 + 0.05, xr - 0.35, collar, 0.15, -f2 + 0.03, oak); rvoStrip(K, F, c, collar, c, y3 + rise * 0.9, 0.17, -f2 + 0.03, oak);
  rvoStrip(K, F, e0, y3 + 0.08, e1, y3 + 0.08, 0.2, -f2 + 0.06, oak); if (M(21) < 0.7) rvoLights(K, F, -f2, { a: c - 0.42, z: c + 0.42, u: y3 + 0.5, v: Math.min(collar - 0.18, y3 + 1.25), k: "p" }, 2, oak); else for (const k of [-0.32, 0.32]) rvoStrip(K, F, c + k, y3 + 0.1, c + k, collar, 0.14, -f2 + 0.03, oak);
  // One brick stack up through a slope, a little taller than the ridge.
  const q = w * (M(22) < 0.5 ? 0.3 : 0.7), n = d * (0.45 + 0.3 * M(23)), foot = y3 + rise * (q < c ? (q - e0) / (c - e0) : (e1 - q) / (e1 - c)) + 0.6; rvnStack(K, q - 0.35, n, foot, { c: RVO_BRICK, h: y3 + rise + 0.6 - foot, w: 0.7, pots: 2 });
  return { K, oak, front, ys };
}
// The ground floor's walls and its paved strip under the overhang.
function rvoFoot({ K, oak }: RvoHouse, sd = ".") {
  const { F, w, d, N, wall } = K; fykMass(K, 0, w, N, d, SB_G, K.h1, wall, { k: "plain", fr: ".", sd, base: RVO_STONE, bh: 0.5 }); if (K.open) fykFloor(K, 0, w, shade(RVO_STONE, 0.8), shade(RVO_STONE, 0.9));
  for (const p of [0.13, w - 0.13]) if (p < K.q0 - 0.1 || p > K.q1 + 0.1) rvoStrip(K, F, p, SB_G, p, K.h1, 0.24, -N + 0.05, oak); for (const p of [K.q0 - 0.02, K.q1 + 0.02]) if (p > 0.4 && p < w - 0.4) rvoStrip(K, F, p, SB_G, p, K.h1, 0.17, -N + 0.03, oak);
  for (const e of [0, 1] as const) if (K.ends[e] === "street") { const S = houseEnd(K, e), Q = [0.3, 0.7].map((k): FykPane => ({ a: d * k - 0.6, z: d * k + 0.6, u: SB_G + 1.1, v: SB_G + 2.15, k: "p" })); rvoFrame(K, S, 0.006, N, d, SB_G + 0.5, K.h1, Q, 1, oak); for (const h of Q) rvoLights(K, S, 0, h, 2, oak); }
}
const rvoJettyhouse: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return; const T = rvoTimber(b, s, rnd), { K, oak } = T, { F, w, N } = K; rvoFoot(T);
  for (const [a, z] of [[0.45, K.q0 - 0.3], [K.q1 + 0.3, w - 0.45]]) if (z - a > 0.6) { const m = (a + z) / 2, e = Math.min(0.95, (z - a) / 2); rvoStrip(K, F, a - 0.25, SB_G + 0.95, z + 0.2, SB_G + 0.95, 0.14, -N + 0.04, oak); rvoLights(K, F, -N, { a: m - e, z: m + e, u: SB_G + 1.12, v: SB_G + 2.2, k: "p" }, e > 0.7 ? 3 : 2, oak); }
  fykDoor(K, { wood: oak, hood: false });
};
// A butcher's shop: an open front with its counter let down on chains, joints on a rail under the overhang, and by the door the two leather buckets that the town's leave to keep the old front asks for.
const rvoShamblesshop: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return; const T = rvoTimber(b, s, rnd), { K, oak } = T, { F, w, N, M } = K, front = T.front[1]; rvoFoot(T);
  const sides = [[0.3, K.q0 - 0.12], [K.q1 + 0.12, w - 0.3]] as const, big = sides[0][1] - sides[0][0] >= sides[1][1] - sides[1][0] ? 0 : 1, spare = sides[1 - big][1] - sides[1 - big][0] > 0.75; let [a, z] = sides[big]; if (!spare) { if (big) a += 0.72; else z -= 0.72; }
  const bp = spare ? (big ? sides[0][1] - 0.36 : sides[1][0] + 0.36) : big ? a - 0.36 : z + 0.36, y = SB_G + 0.92, top = SB_G + 2.45, out = Math.max(N - 0.62, -K.room);
  if (z - a > 0.7) {
    const crop = sbOldShop(b.shop), cell = 3 * (1 + b.model % 997) + (3 - Math.floor(crop[0] * 7.13) % 3) % 3; fykBox(K, a, z, N - 0.05, N, SB_G, y, K.hue, "f"); sbPic(F, a, z, -N + 0.03, y, top, crop, oak, cell);
    rvoStrip(K, F, a - 0.08, top + 0.06, z + 0.08, top + 0.06, 0.16, -N + 0.07, oak); for (const p of [a - 0.02, z + 0.02]) rvoStrip(K, F, p, y, p, top, 0.13, -N + 0.06, oak);
    fykBox(K, a + 0.05, z - 0.05, out, N, y, y + 0.08, 0xa8865c, "fblrtu"); kitFine(K, () => { for (const p of [a + 0.12, z - 0.12]) { fykBar(K, [p, out + 0.05, y], [p, N - 0.05, y + 0.85], 0.04, RVO_IRON); fykBar(K, [p, out + 0.08, y], [p, N - 0.06, y - 0.6], 0.09, oak); } const n = sbRound((z - a) / 0.55, 2, 4); for (let i = 0; i < n; i++) { const p = a + (z - a) * (i + 0.5) / n; fykBox(K, p - 0.15, p + 0.15, out + 0.12, out + 0.36, y + 0.08, y + 0.2, [0xa8453c, 0xd8b8a0, 0x8a3430][(i + b.model) % 3], "flrt"); } });
    // The rail with its joints.
    const rn = Math.max(front + 0.1, -K.room + 0.12), ry = K.h1 - 0.22; kitFine(K, () => { fykBox(K, a, z, rn - 0.025, rn + 0.025, ry, ry + 0.05, RVO_IRON, "fbu"); const n = sbRound((z - a) / 0.42, 2, 7), gone = Math.floor(rnd() * n); for (let i = 0; i < n; i++) if (i !== gone) { const p = a + (z - a) * (i + 0.5) / n, l = i % 2 ? 0.42 : 0.58; fykBox(K, p - 0.015, p + 0.015, rn - 0.015, rn + 0.015, ry - 0.12, ry, RVO_IRON, "f"); fykBox(K, p - 0.1, p + 0.1, rn - 0.08, rn + 0.08, ry - 0.12 - l, ry - 0.12, [0xa04a40, 0xc98a78, 0x8f3a34][(i + b.model) % 3], "flrbu"); } });
  }
  // The buckets hang side by side on one peg rail.
  kitFine(K, () => { sbQ(F, bp - 0.34, bp + 0.34, -N + 0.06, SB_G + 1.78, SB_G + 1.88, oak); for (const k of [-0.17, 0.17]) { const p = bp + k, n = N - 0.18; fykPipe(K, p, n, SB_G + 1.22, SB_G + 1.56, 0.15, M(31) < 0.5 ? RVO_LEATHER : 0x6a3a22, 6); fykBar(K, [p - 0.13, n, SB_G + 1.56], [p, n + 0.06, SB_G + 1.82], 0.03, 0x4a2c1a); fykBar(K, [p + 0.13, n, SB_G + 1.56], [p, n + 0.06, SB_G + 1.82], 0.03, 0x4a2c1a); } });
  fykDoor(K, { wood: oak, hood: false });
};

// ---- bowshop -----------------------------------------------------------------------------------------
// A Georgian shop: a painted front of thin columns under a fascia, one or two bows of small panes that curve out between them, and sashes over. The shapes: a parapet, slates with dormers behind an eaves cornice, or a second bow on the first floor under a parapet.
const rvoBowshop: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return; const K = rvnStart(b, s, rnd, { open: true, gh: 3.95, fh: 2.85 }), { F, w, d, N, M, Mi, wall } = K, k = kitLight(wall) > 0.6 ? "plain" as const : "brick" as const, white = K.white, paint = b.accent, h1 = K.h1, f0 = h1 - 0.62, top = h1 + (b.floors - 1) * K.fh, v = [0, 0, 1, 1, 2][Mi(41, 5)], n = w > 7.6 ? 3 : 2;
  fykMass(K, 0, w, N, d, SB_G, h1, wall, { k, fr: ".", sd: "w.w" });
  if (K.open) { fykFloor(K, 0, w, shade(RVO_STONE, 0.9), RVO_STONE); fykCeil(K, 0.06, w - 0.06, 0.04, N - 0.03, f0, FYK_WARM); for (const e of [0, 1] as const) if (K.ends[e] !== "street") fykBox(K, e ? w - 0.22 : 0, e ? w : 0.22, 0, N, SB_G, f0, paint, e ? "fl" : "fr"); }
  sbQ(F, 0.02, w - 0.02, -N + 0.012, K.E ? K.E.top + 0.02 : SB_G + 2.6, f0, paint); fykBox(K, 0, w, -0.07, N, f0, h1, paint, "flr"); fykBox(K, 0, w, -0.22, 0, h1, h1 + 0.14, white, "flrtu");
  // The bows, one to each stretch beside the door with the room, and two where the stretch is long.
  const P: [number, number][] = []; for (const [a, z] of [[0.28, K.q0 - 0.1], [K.q1 + 0.1, w - 0.28]]) if (z - a > 0.5) { const m = z - a > 4.6 ? 2 : 1; for (let i = 0; i < m; i++) P.push([a + (z - a) * i / m + (i ? 0.12 : 0), a + (z - a) * (i + 1) / m - (i < m - 1 ? 0.12 : 0)]); }
  const crop = sbOldShop(b.shop), cell = 3 * (1 + b.model % 997) + (3 - Math.floor(crop[0] * 7.13) % 3) % 3, y0 = SB_G + 0.62, y1 = SB_G + 2.85;
  const bow = (p0: number, p1: number, nw: number, out: number, u: number, g0: number, g1: number, shop: boolean) => {
    const m = p1 - p0 > 2 ? 5 : 4, B = fykBow(p0, p1, nw, out, m), c = shop ? paint : white; if (g0 > u) fykCurve(K, B, u, g0, c, { k: "plain" }); fykCurve(K, B, g1, g1 + 0.16, white, { k: "plain" }); fykLid(K, B, [(p0 + p1) / 2, nw], g1 + 0.16, [[1, 0], [0, 0.22]], RVO_LEAD, { e: 0.05 });
    for (let i = 0; i < m; i++) { const G = fykFace(K, B[i][0], B[i][1], B[i + 1][0], B[i + 1][1]), t: SbCrop = shop ? [crop[0], crop[1] + (crop[3] - crop[1]) * i / m, crop[2], crop[1] + (crop[3] - crop[1]) * (i + 1) / m, crop[4]] : KIT_LIGHT; sbPic(G, 0, G.L, 0, g0, g1, t, shop ? white : 0xffffff, shop ? cell : K.cell); kitFine(K, () => { sbQ(G, -0.02, 0.05, 0.02, g0, g1, white); if (i === m - 1) sbQ(G, G.L - 0.05, G.L, 0.02, g0, g1, white); const r = shop ? 4 : 3; for (let j = 0; j < r; j++) sbQ(G, 0, G.L, 0.035, g0 + (g1 - g0) * j / r - 0.025, g0 + (g1 - g0) * j / r + 0.025, white); }); }
    if (!shop) K.cell++;
  };
  for (const [a, z] of P) if (z - a > 1.3) bow(a, z, N, N + Math.min(0.3, K.room - 0.03), SB_G, y0, y1, true); else fykPane(K, F, -N + 0.02, { a: a + 0.05, z: z - 0.05, u: y0, v: y1, k: "t" }, wall, false, white);
  for (const p of [0.12, K.q0 + 0.02, K.q1 - 0.02, w - 0.12]) if (Math.abs(p - K.pd) > K.lane + 0.09) fykPost(K, p, K.open ? 0.1 : -0.03, SB_G, f0, 0.13, white, true);
  // The storeys over the shop.
  const up = v === 2 ? "." : "w".repeat(n), pw = Math.min(3, w * 0.5); fykMass(K, 0, w, 0, d, h1, top, wall, { k, rows: b.floors - 1, fr: `${up}/${"w".repeat(n)}`, frame: white, sd: "w.w" });
  if (v === 2) { bow(w / 2 - pw / 2, w / 2 + pw / 2, 0, Math.min(0.7, b.n0 + SB_OVER - 0.12), h1 + 0.14, h1 + 0.75, h1 + 2.3, false); const e = (w - pw) / 4; if (e > 0.7) for (const m of [e, w - e]) fykPane(K, F, 0, { a: m - 0.42, z: m + 0.42, u: h1 + 0.8, v: h1 + 2.35, k: "w" }, wall, false, white); }
  kitFine(K, () => fykBox(K, 0, w, -0.06, 0, h1 + K.fh - 0.08, h1 + K.fh + 0.08, white, "ftu"));
  if (v === 1) { fykBox(K, 0, w, -0.28, 0.02, top - 0.16, top + 0.06, white, "flru"); rvnRoof(K, top, Math.min(3, d * 0.27), { eave: 0.3, pots: 4 }); for (const p of n > 2 ? [w * 0.3, w * 0.7] : [w * 0.5]) fykDormer(K, p, 1.25, 0.9, 3.4, top + 0.65, 1.15, { c: white, rise: 0.4, edge: white }); }
  else { fykBox(K, 0, w, -0.24, 0.02, top - 0.1, top + 0.1, white, "flrtu"); fykParapet(K, [0, w, 0, 0.5], top + 0.1, 0.85, wall, white, { parts: "flr" }); rvnRoof(K, top + 0.1, 2, { n0: 0.45, eave: 0, pots: 4, stacks: M(43) < 0.5 ? [true, false] : [false, true] }); if (v === 0) kitFine(K, () => { for (let i = 0; i < n; i++) sbQ(F, w * (i + 0.5) / n - 0.5, w * (i + 0.5) / n + 0.5, 0.025, top + 0.35, top + 0.72, shade(wall, 0.86)); }); }
  fykDoor(K, { wood: white, hood: false });
};

// ---- marketcross -------------------------------------------------------------------------------------
// The market place: the butter market's hall by the door's side, its lock-up at the front line, the worn cross in the middle of the open ground, and two rows of stalls.
const rvoMarketcross: SbDraw = (b, _g, s, rnd) => {
  const K = fykStart(b, s, rnd, { gh: 2.75 }), { F, w, d, M, wall } = K, oak = b.trim, g = SB_G + 0.03, cob = 0x8d8577;
  sbFlat(F, 0, w, -d, b.n0, g, cob);
  // The hall: a tiled roof on oak posts, its gable to the street. The lock-up stands in its first bay, about the door.
  const hw = Math.min(7.4, Math.max(5.2, w * 0.3)), h0 = Math.max(w * 0.45, Math.min(w - hw - 0.7, K.pd - 1.7)), lock = K.pd + 1.7 > h0 + hw - 1.6 ? h0 + hw : K.pd + 1.7, h9 = h0 + hw, hl = Math.min(d - 0.8, d > 30 ? 22 : 15), eave = SB_G + 3, rise = hw * 0.58, n = sbRound((hl - 3) / 3, 2, 4), at = (i: number) => 3 + (hl - 3.2) * i / n;
  sbFlat(F, h0 - 0.2, h9 + 0.2, -hl, -0.05, SB_G + 0.12, RVO_STONE); fykBox(K, h0 - 0.2, h9 + 0.2, 0.05, hl, SB_G, SB_G + 0.12, shade(RVO_STONE, 0.85), "fblr");
  fykMass(K, h0, lock, 0, 3, SB_G, eave, 0xd8caa8, { k: "plain", fr: ".", sd: ".", base: RVO_STONE, bh: 0.6 }); rvoFrame(K, F, 0, h0, lock, SB_G + 0.6, eave, [], 0, oak);
  if (lock < h9) { fykPost(K, h9 - 0.13, 0.13, SB_G + 0.1, eave, 0.26, oak, false, true); fykBox(K, lock, h9, 0, 0.22, eave - 0.02, eave + 0.22, oak, "fbu"); kitFine(K, () => fykBar(K, [h9 - 0.14, 0.13, eave - 0.9], [h9 - 1, 0.13, eave], 0.14, oak)); }
  const roof = K.roof, c = (h0 + h9) / 2, xl = h0 + hw * 0.25, xr = h9 - hw * 0.25, col = eave + rise * 0.5; fykRoof(K, "N", houseGable(h0, h9, eave, rise), 0, hl, { fo: 0.25, bo: 0.3, e0: 0.55, e1: 0.55, th: 0.2, c: roof, edge: oak, end: 0xd8caa8, inner: true, under: shade(oak, 0.8) });
  rvoStrip(K, F, xl + 0.1, col, xr - 0.1, col, 0.2, 0.05, oak); rvoStrip(K, F, c, eave, c, eave + rise * 0.92, 0.2, 0.03, oak); for (const [x, y] of [[h0 + 0.7, xl + 0.4], [h9 - 0.7, xr - 0.4]]) rvoStrip(K, F, x, eave + 0.05, y, col, 0.18, 0.015, oak);
  for (let i = 0; i <= n; i++) for (const p of [h0 + 0.12, h9 - 0.12]) { fykPost(K, p, at(i), SB_G + 0.1, eave + 0.05, 0.26, oak, false, true); const q = p < c ? 1 : -1; kitFine(K, () => { fykBar(K, [p, at(i), eave - 0.9], [p + q * 0.9, at(i), eave], 0.14, oak); fykBar(K, [p, at(i), eave - 0.8], [p, at(i) - 0.85, eave], 0.14, oak); }); }
  kitFine(K, () => { for (let i = 0; i < Math.min(3, n); i++) for (const q of [-1, 1]) { const m = c + q * hw * 0.2, y = (at(i) + at(i + 1)) / 2; fykBox(K, m - 0.6, m + 0.6, y - 0.45, y + 0.45, SB_G + 0.1, SB_G + 0.95, [0x9a7a52, 0x84663f][i % 2], "flrt"); fykBox(K, m - 0.35, m + 0.35, y - 0.25, y + 0.25, SB_G + 0.95, SB_G + 1.12, 0xe8d48a, "flrt"); } });
  // The cross, in the middle of the ground that the hall leaves open: eight-sided steps, a shaft and a small head with short arms.
  const open = h0 - 0.6, x = open / 2 + 0.2, r = Math.max(1.6, Math.min(3.1, d * 0.17, open * 0.2)), y = d * 0.5, st = (k: number) => 1 - k * 0.24, ring = fykArc(x, y, r, r, 22.5, 382.5, 8);
  if (r > 2) sbFlat(F, x - r - 1.2, x + r + 1.2, -(y + r + 1.2), d > 30 ? -(y - r - 1.2) : b.n0, g + 0.025, 0xa89f8e);
  fykLid(K, ring, [x, y], g, [[1, 0], [1, 0.26], [st(1), 0.27], [st(1), 0.52], [st(2), 0.53], [st(2), 0.78]], wall, { e: 0, under: false });
  const base = g + 0.78, tall = 3.7 + 0.8 * M(3); fykBox(K, x - 0.5, x + 0.5, y - 0.5, y + 0.5, base - 0.01, base + 0.7, shade(wall, 0.95)); fykPipe(K, x, y, base + 0.68, base + 0.7 + tall, 0.24, wall, 8); const hy = base + 0.7 + tall;
  fykBox(K, x - 0.32, x + 0.32, y - 0.32, y + 0.32, hy, hy + 0.36, shade(wall, 0.92), "fblrtu"); fykBox(K, x - 0.17, x + 0.17, y - 0.15, y + 0.15, hy + 0.36, hy + 1.7, wall); for (const [p0, p1] of [[x - 0.55, x - 0.17], [x + 0.17, x + 0.55]]) fykBox(K, p0, p1, y - 0.12, y + 0.12, hy + 0.9, hy + 1.24, wall, "fblrtu");
  // The stalls stand in two rows beside the cross, clear of its steps and of the hall.
  const sw = 2.8, sd = 1.7, rows = d > 30 ? [y - 7.6, y - 1.6, y + 6.4] : [Math.max(2.4, y - r - 0.6), Math.min(d - 1.6, y + r + 1.4)], gap = r + 2.5, cols = [x - gap, x + gap, ...(open > 21 ? [x - gap - 4.4] : [])].filter((p) => p > sw / 2 + 0.3 && p < open - sw / 2 - 0.3); let made = 0;
  const stall = (p: number, q: number, i: number) => {
    const cloth = [0x8a2f2c, 0xd9ccae, 0x2f5a44, 0xc9b88e, 0x2f4468, 0x8a2f2c][(i + b.model) % 6], striped = (i + b.model) % 6 % 2 === 0, e = SB_G + 2.15, a = p - sw / 2, z = p + sw / 2, m = striped ? 5 : 1;
    for (const k of [-1, 1]) for (let j = 0; j < m; j++) { const u = a - 0.15 + (sw + 0.3) * j / m, v = a - 0.15 + (sw + 0.3) * (j + 1) / m, f = q + k * (sd / 2 + 0.3), c2 = striped && j % 2 ? 0xe9dfc6 : cloth; houseQuad(K, [u, f, e], [v, f, e], [v, q, e + 0.62], [u, q, e + 0.62], [0, k * 0.6, 1], c2); houseQuad(K, [u, f, e - 0.2], [v, f, e - 0.2], [v, f, e], [u, f, e], [0, k, 0], shade(c2, 0.9)); }
    kitFine(K, () => { for (const k of [-1, 1]) houseQuad(K, [a - 0.15, q + k * (sd / 2 + 0.3), e - 0.02], [z + 0.15, q + k * (sd / 2 + 0.3), e - 0.02], [z + 0.15, q, e + 0.6], [a - 0.15, q, e + 0.6], [0, -k * 0.6, -1], shade(cloth, 0.6)); for (const pp of [a, z]) for (const k of [-1, 1]) fykBox(K, pp - 0.04, pp + 0.04, q + k * sd / 2 - 0.04, q + k * sd / 2 + 0.04, g, e, 0x6a5238, "fblr"); for (const [pp, k] of [[a - 0.15, -1], [z + 0.15, 1]]) houseTri(K, [pp, q - sd / 2 - 0.3, e], [pp, q + sd / 2 + 0.3, e], [pp, q, e + 0.62], [k, 0, 0], shade(cloth, 0.85)); });
    fykBox(K, a + 0.1, z - 0.1, q - 0.5, q + 0.5, g, SB_G + 0.9, 0x8f7450, "fblrt"); kitFine(K, () => { for (let j = 0; j < 4; j++) { const pp = a + 0.45 + (sw - 0.9) * j / 3; fykBox(K, pp - 0.26, pp + 0.26, q - 0.38, q + 0.3, SB_G + 0.9, SB_G + 1.06 + 0.08 * (j % 2), [0xc05a34, 0x7d9a4c, 0xd8b45a, 0xb8a890, 0x9a3a34][Math.floor(rnd() * 5)], "fblrt"); } });
  };
  for (const q of rows) for (const p of cols.length > 1 ? cols : [sw / 2 + 0.4, open - sw / 2 - 0.4]) stall(p, q + 0.8 * (rnd() - 0.5), made++);
  // One gas lamp, at the front of the open ground.
  const lp = x + r + 0.3, ln = 1; fykPipe(K, lp, ln, g, SB_G + 3.2, 0.07, RVO_IRON, 5); kitFine(K, () => { fykBox(K, lp - 0.16, lp + 0.16, ln - 0.16, ln + 0.16, g, SB_G + 0.6, RVO_IRON, "fblrt"); fykBox(K, lp - 0.34, lp + 0.34, ln - 0.03, ln + 0.03, SB_G + 2.85, SB_G + 2.91, RVO_IRON, "fbtu"); }); fykLamp(K, lp, ln, SB_G + 3.2, FYK_WARM, 0.2);
  fykDoor(K, { wood: oak, hood: false });
};

export const RAVENOLD_TYPES: Record<string, BuildingType> = {
  jettyhouse: { draw: rvoJettyhouse, years: [1480, 1690], width: [4.4, 6.4], depth: [7.5, 11], floors: [3, 3], mats: ["wood"], entries: [{ e: [ENTRY.recess, 0, 0, 0.55], w: 3 }, { e: [ENTRY.recess, 3, 0, 0.45], w: 2 }, { e: [ENTRY.flush, 0], w: 2 }] },
  shamblesshop: { draw: rvoShamblesshop, years: [1480, 1690], width: [4.6, 6.4], depth: [7.5, 11], floors: [3, 3], mats: ["wood"], shop: "always", entries: [{ e: [ENTRY.recess, 0, 0, 0.6], w: 3 }, { e: [ENTRY.flush, 3], w: 1 }] },
  marketcross: { draw: rvoMarketcross, years: [1480, 1690], width: [16, 60], depth: [10, 40], floors: [0, 0], mats: ["stone"], entries: [{ e: [ENTRY.flush, 3], w: 1 }] },
  bowshop: { draw: rvoBowshop, years: [1780, 1848], width: [5, 9.4], depth: [8.5, 13], floors: [3, 3], mats: ["brick"], shop: "always", mid: true, entries: [{ e: [ENTRY.recess, 2, 0, 0.55], w: 3 }, { e: [ENTRY.recess, 5, 0, 0.55], w: 2 }, { e: [ENTRY.flush, 2], w: 1 }] },
};
