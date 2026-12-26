// Building types: the houses of Futura, the World's Fair that nobody took down (docs/histories/futura.md, tools/streetfairtown.ts).
//
// The kit is streetfair.ts. Every house stands on its lawn, narrower than its lot, on as little ground as it can.
import type { BuildingDrawer, BuildingType } from "./streetbuild.ts";
import type { FrPt } from "./city-fair/fair-buildings-town.ts";
import type { FtKit } from "./streetfair.ts";
import type { SbCrop } from "./streetblocks.ts";
import { FR, frCircle } from "./city-fair/fair-buildings-town.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE, FACADE_PALE_GLASS } from "./facadetiles.ts";
import { FT_DOORS, FT_GLOW, FT_LAMP, FT_PANE, ftBox, ftEnd, ftFace, ftFine, ftFoot, ftGlassWall, ftGlow, ftHides, ftJoints, ftLobby, ftPane, ftRect, ftRound, ftSlab, ftStart, ftWalls } from "./streetfair.ts";

// ---- what several types share --------------------------------------------------------------------------------
type FthP = readonly [number, number, number];
const FTH_H = 3, FTH_SHOP = 4.3;   // m: a house's front wall, which clears the strip of glass over its door, and a shop's glass with its fascia
const FTH_CLEAR: SbCrop = [FACADE.CURTAIN + FACADE_PALE_GLASS, 6, 8, 58, 96];   // a pane of the fair's blue glass, which nearly always has a light behind it after dark
const fthClamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
// The middle of something w wide that stands on the lot as near to x as it can.
const fthSpot = (K: FtKit, w: number, x = K.dx) => fthClamp(x, w / 2 + 0.35, K.W - w / 2 - 0.35);
// The middle of a house w wide: its door is somewhere along its front by the model.
const fthMid = (K: FtKit, w: number, k: number) => fthSpot(K, w, K.dx + (K.M(k) - 0.5) * Math.max(0, w - 3.4));
// What `f` draws is the glass of room i: the fair's blue by day, and lit like any window after dark. Batch.tri takes it if it is tagged (ftFace is).
function fthGlass(K: FtKit, i: number, f: () => void) { K.s.aux.set(K.cell + i + 30 / 128, 1 - 40 / 128, FTH_CLEAR[0]); f(); K.s.aux.set(0, 0, -1); }
// A four-sided face, in colour c, or the glass of room -c where c is under 0.
const fthQuad = (K: FtKit, p: FthP, q: FthP, r: FthP, t: FthP, h: FthP, c: number) => { if (c < 0) fthGlass(K, -c, () => ftFace(K, p, q, r, t, h, 0xffffff)); else ftFace(K, p, q, r, t, h, c); };
const fthTri = (K: FtKit, p: FthP, q: FthP, r: FthP, h: FthP, c: number) => { if (c < 0) fthGlass(K, -c, () => K.s.tri(...p, ...q, ...r, 0xffffff, h, true)); else K.s.tri(...p, ...q, ...r, c, h); };
// A thin rod of three sides from p to q.
function fthRod(K: FtKit, p: FthP, q: FthP, r: number, c: number) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, e = Math.abs(d[1]) > 0.9 * l ? [1, 0, 0] : [0, 1, 0];
  const u = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], m = Math.hypot(u[0], u[1], u[2]), v = [(d[1] * u[2] - d[2] * u[1]) / l / m, (d[2] * u[0] - d[0] * u[2]) / l / m, (d[0] * u[1] - d[1] * u[0]) / l / m];
  const O = [0, 1, 2].map((i): FthP => { const a = i / 3 * Math.PI * 2 + 0.5, x = Math.cos(a) * r / m, y = Math.sin(a) * r; return [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y]; }), at = (w: FthP, o: FthP): FthP => [w[0] + o[0], w[1] + o[1], w[2] + o[2]];
  for (let i = 0; i < 3; i++) { const a = O[i], b = O[(i + 1) % 3]; ftFace(K, at(p, a), at(p, b), at(q, b), at(q, a), [a[0] + b[0], a[1] + b[1], a[2] + b[2]], c); }
}
// Skins between outlines that have as many points as each other, each at its height, from the foot up. `c` gives the colour of side i of skin k (fthQuad's).
function fthLoft(K: FtKit, L: readonly (readonly [FrPt[], number])[], c: (k: number, i: number) => number) {
  for (let k = 0; k + 1 < L.length; k++) {
    const [p, y0] = L[k], [q, y1] = L[k + 1], n = p.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = p[i], b = p[j], d = q[j], e = q[i], nx = -(b[1] - a[1]), nz = b[0] - a[0], l = Math.hypot(nx, nz); if (l < 0.02) continue;
      const out = ((e[0] + d[0] - a[0] - b[0]) * nx + (e[1] + d[1] - a[1] - b[1]) * nz) / l;   // (how far the upper outline stands out beyond the lower)
      fthQuad(K, [a[0], y0, a[1]], [b[0], y0, b[1]], [d[0], y1, d[1]], [e[0], y1, e[1]], [nx / l, out > 0.01 ? -0.5 : out < -0.01 ? 0.5 : 0, nz / l], c(k, i));
    }
  }
}
// A lid over an outline, or (`down`) a floor under it, seen from its middle (x, z), which may stand higher than its edge.
const fthLid = (K: FtKit, p: FrPt[], y: number, x: number, z: number, top: number, c: number, down = false) => p.forEach(([ax, az], i) => { const [bx, bz] = p[(i + 1) % p.length]; fthTri(K, [x, top, z], [ax, y, az], [bx, y, bz], [0, down ? -1 : 1, 0], c); });
// A turned skin about (x, z): `prof` is [radius, height] from the foot up, and `c` gives the colour of its k-th ring in gore i.
const fthTurn = (K: FtKit, x: number, z: number, prof: readonly (readonly [number, number])[], n: number, c: (k: number, i: number) => number) => fthLoft(K, prof.map(([r, y]) => [frCircle(x, z, Math.max(r, 0.03), n), y] as const), c);
// A window in the wall at z, which looks to the street or (`back`) to the yard, in a frame of colour c with a bar to each `bay` metres.
function fthWin(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number, i = 0, back = false, k = FTH_CLEAR, bay = 1.5) {
  if (x1 - x0 < 0.5) return; const q = back ? 1 : -1, [a, b] = back ? [x0, x1] : [x1, x0], e = back ? -0.1 : 0.1;
  K.s.wall(a + e, z + q * 0.025, b - e, z + q * 0.025, y0 - 0.1, y1 + 0.1, c, -1, 0, 0, 0, 0); ftPane(K, a, z, b, z, y0, y1, k, 0.05, i);
  const n = Math.round((x1 - x0) / bay); ftFine(K, () => { for (let j = 1; j < n; j++) { const x = a + (b - a) * j / n; K.s.wall(x + e * 0.4, z + q * 0.075, x - e * 0.4, z + q * 0.075, y0, y1, c, -1, 0, 0, 0, 0); } });
}
// The same in a side wall at x, which looks along x towards `way`.
function fthSideWin(K: FtKit, x: number, way: 1 | -1, z0: number, z1: number, y0: number, y1: number, c: number, i = 0, k = FTH_CLEAR) {
  if (z1 - z0 < 0.5) return; const [a, b] = way > 0 ? [z1, z0] : [z0, z1], e = way > 0 ? 0.1 : -0.1;
  K.s.wall(x + way * 0.025, a + e, x + way * 0.025, b - e, y0 - 0.1, y1 + 0.1, c, -1, 0, 0, 0, 0); ftPane(K, x, a, x, b, y0, y1, k, 0.05, i);
}
// The stretches of a front from x0 to x1 beside the door.
const fthBeside = (K: FtKit, x0: number, x1: number, clear = 1.35): [number, number][] => ([[x0, Math.min(x1, K.dx - clear)], [Math.max(x0, K.dx + clear), x1]] as [number, number][]).filter(([a, b]) => b - a > 0.7);
// A gable roof over the walls x0..x1 by z0..z1 that end at y. Its ridge runs along x, or (`deep`) in from the street. `end` is the gables' colour, `edge` the roof's edge's.
function fthGable(K: FtKit, x0: number, x1: number, z0: number, z1: number, y: number, rise: number, deep: boolean, c: number, end: number, edge: number, ov = 0.45, oe = 0.3) {
  const [u0, u1, v0, v1] = deep ? [z0, z1, x0, x1] : [x0, x1, z0, z1], P = (u: number, v: number, h: number): FthP => (deep ? [v, h, u] : [u, h, v]);
  const vm = (v0 + v1) / 2, half = vm - v0, t = 0.17, a = u0 - oe, b = Math.min(u1 + oe, deep ? K.n1 + 0.3 : 99);
  for (const q of [-1, 1]) {
    const o = Math.min(ov, !deep && q > 0 ? K.n1 + 0.3 - z1 : 9), e = vm + q * (half + o), ye = y - o * rise / half, yr = y + rise;
    ftFace(K, P(a, e, ye + t), P(b, e, ye + t), P(b, vm, yr + t), P(a, vm, yr + t), [0, 1, 0], c); ftFace(K, P(a, e, ye), P(b, e, ye), P(b, vm, yr), P(a, vm, yr), [0, -1, 0], shade(edge, 0.8));
    ftFace(K, P(a, e, ye), P(b, e, ye), P(b, e, ye + t), P(a, e, ye + t), P(0, q, 0), edge);
    for (const [u, w] of [[a, -1], [b, 1]]) ftFace(K, P(u, e, ye), P(u, vm, yr), P(u, vm, yr + t), P(u, e, ye + t), P(w, 0, 0), edge);
  }
  for (const [u, w] of [[u0, -1], [u1, 1]]) K.s.tri(...P(u, v0, y), ...P(u, v1, y), ...P(u, vm, y + rise), end, P(w, 0, 0));
}
// A shop's ground floor round outline p: glass up to 3.2 m, and a plain fascia over it, where the city hangs the sign.
function fthShop(K: FtKit, p: FrPt[], c: number) { ftGlassWall(K, p, K.y0, K.y0 + 3.2, FR.offWhite); ftWalls(K, p, K.y0 + 3.2, K.y0 + FTH_SHOP, c); }

// ---- steelhouse ----------------------------------------------------------------------------------------------
// A front of a steel house at z: squares of enamel in two shades, as the light catches them, with open joints between them.
function fthSquares(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number) {
  const n = Math.max(1, Math.round((x1 - x0) / 1.05)), m = 3, X = (i: number) => x1 + (x0 - x1) * i / n, Y = (j: number) => y0 + (y1 - y0) * j / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) K.s.wall(X(i), z, X(i + 1), z, Y(j), Y(j + 1), (i + j) % 2 ? c : shade(c, 0.96), -1, 0, 0, 0, 0);
  ftJoints(K, x0, x1, y0, y1, z, c, 1.05, (y1 - y0) / m);
}
// A small gabled house of enamelled steel squares: with a porch in its corner, its gable to the street, a garage beside it, a wing in front or a hipped roof.
const fthSteel: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { y0, n0, M, Mi } = K, D = Math.min(K.D, 8.6), z1 = n0 + D, y = y0 + FTH_H, c = b.wall, white = FR.white;
  let m = Mi(1, 5); const w = Math.min(K.W - 0.8, [10.4, 8.4, 8.6, 10.8, 10][m] + 1.6 * M(2)); if (m === 2 && K.W < w + 4.9) m = 0;
  const cx = fthMid(K, w, 3), roof = [lerpColor(c, 0x40566a, 0.62), b.accent, shade(c, 0.72)][Mi(4, 3)], rise = 1.75 + 0.5 * M(5);
  let x0 = cx - w / 2, x1 = cx + w / 2; const left = K.far === 0;   // (the end farther from the door has the porch, the wing or the garage)
  if (m === 2) { x0 = left ? fthClamp(K.dx - w * 0.4, 4.6, K.W - w - 0.4) : fthClamp(K.dx - w * 0.6, 0.4, K.W - w - 4.6); x1 = x0 + w; }
  ftFoot(b, x0, x1, n0, z1, y); ftHides(K, x0 + 0.1, x1 - 0.1, n0 + (m === 0 ? 2.2 : 0.1), z1 - 0.1, y0, y);
  const porch = m === 0 ? 2.7 : 0, f0 = left ? x0 + porch : x0, f1 = left ? x1 : x1 - porch;
  ftWalls(K, ftRect(x0, x1, n0 + (porch ? 2 : 0.02), z1), y0, y, c); fthSquares(K, f0, f1, y0, y, n0, c);
  if (porch) {
    const e = left ? f0 : f1, q = left ? x0 : x1, k = left ? 1 : -1;
    ftBox(K, x0 + (left ? 0.02 : 0), x1 - (left ? 0 : 0.02), n0 + 0.02, n0 + 2.1, y - 0.06, y - 0.02, shade(white, 0.85), true);
    s.wall(left ? e : e, left ? n0 : n0 + 2.1, e, left ? n0 + 2.1 : n0, y0, y, c, -1, 0, 0, 0, 0); s.wall(left ? x1 : x0, left ? n0 + 2.1 : n0, left ? x1 : x0, left ? n0 : n0 + 2.1, y0, y, c, -1, 0, 0, 0, 0);
    // (Its post is a zigzag of white steel between two rods.)
    const p = q + k * 0.12; fthRod(K, [p, y0, n0 + 0.1], [p, y, n0 + 0.1], 0.07, white); fthRod(K, [p + k * 0.55, y0, n0 + 0.1], [p + k * 0.55, y, n0 + 0.1], 0.07, white);
    ftFine(K, () => { for (let i = 0; i < 4; i++) { const u = i % 2 ? 0.55 : 0, h = FTH_H / 4; fthRod(K, [p + k * u, y0 + i * h, n0 + 0.1], [p + k * (0.55 - u), y0 + (i + 1) * h, n0 + 0.1], 0.045, white); } });
    fthWin(K, Math.min(q + k * 0.4, e - k * 0.3), Math.max(q + k * 0.4, e - k * 0.3), y0 + 0.5, y0 + 2.3, n0 + 2, white, 7);
  }
  // Its picture windows are in frames of white, each a wide pane between two narrow ones.
  const wing: [number, number] = left ? [x0 + 0.3, x0 + 4.4] : [x1 - 4.4, x1 - 0.3], winged = m === 3 && (left ? wing[1] < K.dx - 1.45 : wing[0] > K.dx + 1.45);
  fthBeside(K, f0 + 0.45, f1 - 0.45).forEach(([p, q], i) => { if (winged && (left ? p < wing[1] : q > wing[0])) return; const l = Math.min(q - p, 3.2), o = p + (q - p - l) / 2; fthWin(K, o, o + l, y0 + (l > 2 ? 0.75 : 1.1), y0 + 2.35, n0, white, i, false, l > 2 ? FTH_CLEAR : FT_PANE, 1.1); });
  for (const [x, q] of [[x0, -1], [x1, 1]] as const) { fthSideWin(K, x, q, n0 + D * 0.55, n0 + D * 0.55 + 1.7, y0 + 1, y0 + 2.3, white, 11); if (K.ends[q < 0 ? 0 : 1] === "street") fthSideWin(K, x, q, n0 + D * 0.27, n0 + D * 0.27 + 1.7, y0 + 1, y0 + 2.3, white, 12); }
  fthWin(K, x0 + w * 0.15, x0 + w * 0.4, y0 + 1, y0 + 2.3, z1, white, 13, true, FT_PANE); fthWin(K, x0 + w * 0.65, x0 + w * 0.85, y0 + 1, y0 + 2.3, z1, white, 14, true, FT_PANE);
  if (m === 4) {
    const e = 0.34, eb = Math.min(e, K.n1 + 0.3 - z1), E = ftRect(x0 - e, x1 + e, n0 - e, z1 + eb), r = D / 2 * 0.95, zm = (n0 + z1) / 2, T: FrPt[] = [[x0 + r, zm + 0.05], [x1 - r, zm + 0.05], [x1 - r, zm], [x0 + r, zm]];
    fthLid(K, E, y - 0.02, cx, zm, y - 0.02, shade(white, 0.8), true); fthLoft(K, [[E, y - 0.02], [E, y + 0.16], [T, y + 0.16 + rise * 1.1]], (k) => (k ? roof : white));
    const x = left ? x0 + w * 0.3 : x1 - w * 0.3; ftBox(K, x - 0.45, x + 0.45, zm + 0.6, zm + 1.4, y, y + rise + 0.9, white); ftBox(K, x - 0.55, x + 0.55, zm + 0.5, zm + 1.5, y + rise + 0.9, y + rise + 1.05, b.accent);
  } else fthGable(K, x0, x1, n0, z1, y, m === 1 ? rise + 0.35 : rise, m === 1, roof, shade(c, 0.97), white, m === 1 ? 0.34 : 0.45);
  const fan = (a: number, d: number, z: number, h: number) => { for (let i = -1; i <= 1; i++) s.wall(a + i * d + 0.13, z - 0.03, a + i * d - 0.13, z - 0.03, y + 0.05, y + h - Math.abs(i) * h * 0.3, i ? white : b.accent, -1, 0, 0, 0, 0); };   // three upright slats in a gable
  if (m === 1) fan(cx, 0.6, n0, rise * 0.75);
  if (winged) {
    const z = Math.max(0.7, n0 - 1.6), [p, q] = wing; ftWalls(K, ftRect(p, q, z + 0.02, n0 + 1), y0, y, c); fthSquares(K, p, q, y0, y, z, c);
    fthWin(K, p + 0.7, q - 0.7, y0 + 0.75, y0 + 2.35, z, white, 5, false, FTH_CLEAR, 1); fthGable(K, p, q, z, n0 + D / 2, y, rise * 0.86, true, roof, shade(c, 0.97), white, 0.4, 0.3); fan((p + q) / 2, 0.45, z, rise * 0.55);
  }
  if (m === 2) {
    const p = left ? x0 - 4.2 : x1 + 1, q = p + 3.2, z = n0 + 1.2; ftWalls(K, ftRect(p, q, z, z1 - 0.6), y0, y - 0.3, c); fthGable(K, p, q, z, z1 - 0.6, y - 0.3, 1.1, true, roof, shade(c, 0.97), white, 0.25, 0.25);
    s.wall(q - 0.35, z - 0.025, p + 0.35, z - 0.025, y0, y0 + 2.25, b.accent, -1, 0, 0, 0, 0); ftFine(K, () => { for (const h of [0.75, 1.5]) s.wall(q - 0.35, z - 0.05, p + 0.35, z - 0.05, y0 + h - 0.03, y0 + h + 0.03, shade(b.accent, 0.75), -1, 0, 0, 0, 0); });
    ftBox(K, left ? q : x1, left ? x0 : p, z + 0.8, z + 3.6, y - 0.62, y - 0.45, white, true);   // (a covered way joins the two)
  }
  ftEnd(K);
};

// ---- masthouse -----------------------------------------------------------------------------------------------
// The vent on top of a mast house: a lens over a dark gap, with the fin that turns it to the wind, and the mast's own tip.
function fthVent(K: FtKit, x: number, y: number, z: number, r: number, c: number, fin: number, a: number) {
  K.s.tubeSeg(x, y + 0.16, z, r * 0.8, 0.36, 0x46525c, 10); fthTurn(K, x, z, [[r * 0.85, y + 0.28], [r * 1.15, y + 0.42], [r * 0.6, y + 0.78], [0.05, y + 0.9]], 10, (_, i) => (i % 2 ? c : shade(c, 0.88)));
  const u = Math.cos(a), v = Math.sin(a), P = (t: number, h: number): FthP => [x + u * t, y + h, z + v * t];
  ftFace(K, P(r * 0.2, 0.6), P(r * 1.5, 0.75), P(r * 1.9, 2), P(r * 1.1, 1.75), [-v, 0, u], fin, true); K.s.tubeSeg(x, y + 1.5, z, 0.06, 1.7, FR.steel, 5);
}
// A round window r across on a face at (x, y, z) that looks along (nx, nz), the glass of room i in a ring of colour c.
function fthPort(K: FtKit, x: number, y: number, z: number, nx: number, nz: number, r: number, c: number, i: number) {
  const disc = (q: number, o: number, col: number) => { const P = Array.from({ length: 8 }, (_, j): FthP => { const a = (j + 0.5) / 8 * Math.PI * 2, t = Math.cos(a) * q; return [x + nx * o - nz * t, y + Math.sin(a) * q, z + nz * o + nx * t]; }); for (let j = 1; j < 7; j++) fthTri(K, P[0], P[j], P[j + 1], [nx, 0, nz], col); };
  disc(r * 1.3, 0.1, c); disc(r, 0.13, -i);
}
// A round house of aluminium hung from one mast: a low drum, a drum with a smaller one beside it, a six-sided house held up in the air by its cables, or a drum with round windows under a pointed roof.
const fthMast: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { y0, n0, M, Mi } = K, m = Mi(1, 4), alu = lerpColor(b.wall, FR.steel, 0.55), N = 16;
  const r = Math.min((K.D - 0.5) / 2, K.W / 2 - 0.7, 5.3), cx = fthSpot(K, 2 * r + 0.6), cz = n0 + 0.5 + r, gore = (c: number) => (_: number, i: number) => [c, shade(c, 0.9), shade(c, 0.97), shade(c, 0.85)][i % 4];
  ftFoot(b, cx - r, cx + r, n0, cz + r, y0 + FTH_H);
  if (m === 2) {
    const Y = y0 + 3.25, R = r + 0.1, hex = (q: number) => frCircle(cx, cz, q, 6), top = Y + 6.6;
    ftGlassWall(K, frCircle(cx, cz, 1.5, 8), y0, Y + 0.05, alu); ftLobby(K, Math.max(n0 + 1.2, cz - 0.9), alu, { h: 3 }); if (Math.abs(K.dx - cx) > 2.4) ftBox(K, Math.min(K.dx, cx), Math.max(K.dx, cx), cz - 0.9, cz + 0.9, y0, y0 + 2.7, alu);
    fthLid(K, hex(R - 0.7), Y, cx, cz, Y, shade(alu, 0.72), true); fthLoft(K, [[hex(R - 0.7), Y], [hex(R), Y + 0.35], [hex(R), Y + 0.85], [hex(R), Y + 2.15], [hex(R), Y + 2.6]], (k, i) => (k === 2 ? -(i + 2) : k ? alu : shade(alu, 0.9)));
    fthLoft(K, [[hex(R + 0.02), Y + 2.6], [hex(R + 0.02), Y + 2.8], [hex(1.1), Y + 3.7]], (k, i) => (k ? shade(alu, i % 2 ? 0.95 : 0.87) : b.accent)); fthLid(K, hex(1.1), Y + 3.7, cx, cz, Y + 3.8, alu);
    hex(R).forEach(([x, z]) => { fthRod(K, [x, Y + 2.7, z], [cx, top - 0.5, cz], 0.045, FR.white); s.box(x, Y + 1.5, z, 0.16, 1.4, 0.16, FR.white); });
    s.cyl(cx, (Y + 3.6 + top) / 2, cz, 0.2, top - Y - 3.6, FR.white, 8); fthVent(K, cx, top - 0.3, cz, 0.55, alu, b.accent, M(5) * 6);
  } else {
    const drum = (x: number, z: number, q: number, h: number, tall: boolean, i0: number) => {
      const H = y0 + h;
      fthTurn(K, x, z, [[q * 0.93, y0], [q * 0.97, y0 + 0.25], [q, y0 + 1.05], [q, y0 + 2.1], [q, H]], N, (k, i) => (k === 2 && m !== 3 ? -(i0 + (i >> 1)) : gore(alu)(k, k ? i : 1)));
      fthTurn(K, x, z, tall ? [[q + 0.3, H], [q + 0.3, H + 0.16], [q * 0.55, H + 0.95], [q * 0.13, H + 2.7]] : [[q + 0.3, H], [q + 0.3, H + 0.16], [q * 0.82, H + 0.8], [q * 0.5, H + 1.3], [q * 0.2, H + 1.5]], N, (k, i) => (k ? gore(FR.steel)(k, i) : b.accent));
      return H + (tall ? 2.6 : 1.45);
    };
    const t = drum(cx, cz, r, 2.8, m === 3, 1); fthVent(K, cx, t, cz, r * (m === 3 ? 0.16 : 0.24), FR.steel, b.accent, M(5) * 6);
    if (m === 3) for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i + 0.5) / 10 * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a), x = cx + ux * r * 0.99; if (uz < 0 && Math.abs(x - K.dx) < 1.9) continue; fthPort(K, x, y0 + 1.6, cz + uz * r * 0.99, ux, uz, 0.52, FR.white, 2 + i); }
    // (The smaller drum stands on the side with room for it, and holds the bath and the kitchen.)
    const q = r * 0.52, side = K.W - (cx + r) > cx - r ? 1 : -1, x = cx + side * (r + q * 0.72); if (m === 1 && x - q > 0.7 && x + q < K.W - 0.7) { const u = drum(x, cz + r - q - 0.2, q, 2.5, false, 11); fthVent(K, x, u, cz + r - q - 0.2, q * 0.24, FR.steel, b.accent, 1); }
    ftLobby(K, n0 + 0.5 + r - Math.sqrt(Math.max(0.5, r * r - (Math.abs(K.dx - cx) + 1.35) ** 2)) + 0.2, alu, { h: 3, roof: b.accent });
  }
  ftEnd(K);
};

// ---- domes of triangles --------------------------------------------------------------------------------------
// The triangles of a ball of radius 1 whose twenty faces are each cut f ways, down to the height `low`, and the edges between them.
interface FthGeo { t: [FthP, FthP, FthP][]; e: [FthP, FthP][] }
function fthGeo(f: number, low: number): FthGeo {
  const h = 1 / Math.sqrt(5), ring = (y: number, o: number) => Array.from({ length: 5 }, (_, i): FthP => { const a = (i + o) / 5 * Math.PI * 2 + Math.PI / 2, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const A = ring(h, 0), B = ring(-h, 0.5), T: FthP = [0, 1, 0], U: FthP = [0, -1, 0], out: FthGeo = { t: [], e: [] }, seen = new Set<string>(), key = (p: FthP) => p.map((v) => Math.round(v * 500)).join();
  const face = (p: FthP, q: FthP, r: FthP) => {
    const at = (i: number, j: number): FthP => { const k = f - i - j, v = [0, 1, 2].map((d) => (p[d] * k + q[d] * i + r[d] * j) / f), l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    const put = (a: FthP, b: FthP, c: FthP) => { if (Math.min(a[1], b[1], c[1]) < low) return; out.t.push([a, b, c]); for (const [u, v] of [[a, b], [b, c], [c, a]]) { const g = [key(u), key(v)].sort().join("/"); if (!seen.has(g)) { seen.add(g); out.e.push([u, v]); } } };
    for (let i = 0; i < f; i++) for (let j = 0; i + j < f; j++) { put(at(i, j), at(i + 1, j), at(i, j + 1)); if (i + j + 1 < f) put(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
  };
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; face(T, A[i], A[j]); face(A[i], A[j], B[i]); face(B[i], B[j], A[j]); face(U, B[i], B[j]); }
  return out;
}
const FTH_GEO2 = fthGeo(2, -0.01), FTH_GEO3 = fthGeo(3, -0.3);
// A dome of triangles of radius r about (x, y, z): pale panels with an open joint round each, over a darker skin. `kind` says what panel i is, by the direction it looks in: 0 a wall, 1 a window, 2 an accent.
function fthDome(K: FtKit, G: FthGeo, x: number, y: number, z: number, r: number, c: number, kind: (d: FthP, i: number) => number, gap = 0.075) {
  const joint = shade(c, 0.62);
  G.t.forEach((t, i) => {
    const m = [0, 1, 2].map((d) => (t[0][d] + t[1][d] + t[2][d]) / 3), d: FthP = [m[0], m[1], m[2]], side = Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1], t[0][2] - t[1][2]) * r, k = 1 - gap / (side * 0.289), q = kind(d, i);
    const A = (p: FthP, f: number, u: number): FthP => [x + (m[0] + (p[0] - m[0]) * f) * u, y + (m[1] + (p[1] - m[1]) * f) * u, z + (m[2] + (p[2] - m[2]) * f) * u];
    fthTri(K, A(t[0], 1, r), A(t[1], 1, r), A(t[2], 1, r), d, joint); fthTri(K, A(t[0], k, r + 0.05), A(t[1], k, r + 0.05), A(t[2], k, r + 0.05), d, q === 1 ? -(1 + i % 13) : q === 2 ? K.b.accent : shade(c, 1 - (i * 7 % 5) * 0.018));
  });
}
// A porch with a pointed roof round the door of a dome, back to z1.
function fthPorch(K: FtKit, z1: number, c: number, roof: number) {
  const w = 1.36, y = K.y0 + FTH_H; ftWalls(K, ftRect(K.dx - w, K.dx + w, K.n0, z1), K.y0, y, c); fthGable(K, K.dx - w, K.dx + w, K.n0, z1, y, 1.15, true, roof, c, FR.white, 0.25, 0.35);
}
// A dome of white triangles, some of them windows: on a low wall, as most of a ball, with a smaller one beside it, or with pointed bays.
const fthTriangles: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { y0, n0, M, Mi } = K, m = Mi(1, 4), pat = Mi(2, 4), G = m === 1 ? FTH_GEO3 : FTH_GEO2, lift = m === 1 ? 0.35 : m === 2 ? 0.35 : 0.95 + 0.4 * M(4);
  const r = Math.min((K.D - 0.55) / 2, K.W / 2 - 0.5, 5.4), cx = fthSpot(K, 2 * r + 0.3, K.dx + (K.far ? 0.25 : -0.25) * r), cz = n0 + 0.5 + r, c = b.wall, low = G.t.reduce((v, t) => Math.min(v, t[0][1], t[1][1], t[2][1]), 1), y = y0 + lift - low * r;
  ftFoot(b, cx - r, cx + r, n0, cz + r, y0 + FTH_H);
  const glass = (d: FthP, i: number) => {
    const a = Math.atan2(d[0], -d[2]);   // (0 looks at the street)
    if (pat === 0) return d[1] > 0.12 && d[1] < 0.5 && i % 2 ? 1 : 0;                       // a ring of windows, one panel in two
    if (pat === 1) return d[1] > 0.86 ? 1 : d[1] < 0.42 && Math.abs(a) < 1.25 ? 1 : 0;       // a star of glass on top, and a glass front
    if (pat === 2) return Math.abs(d[0] * 0.8 + d[1] * 0.6 - 0.25) < 0.2 ? 1 : 0;            // a band of glass that climbs over it
    return i * 5 % 7 < 2 ? 1 : i * 5 % 7 === 4 && d[1] < 0.75 ? 2 : 0;                       // panels scattered, some in the accent
  };
  const foot = Math.sqrt(1 - low * low) * r;
  s.tubeSeg(cx, y0 + (lift + 0.35) / 2, cz, foot * 0.93, lift + 0.35, m === 3 && pat !== 3 ? b.accent : shade(c, 0.86), 16); fthDome(K, G, cx, y, cz, r, c, glass);
  if (m === 2) { const q = r * 0.6, side = K.W - (cx + r) > cx - r ? 1 : -1, x = fthClamp(cx + side * (r + q * 0.55), q + 0.35, K.W - q - 0.35); if (Math.abs(x - cx) > r * 0.8 && Math.abs(x - K.dx) > 1) { const z = Math.abs(x - K.dx) < q + 1.6 ? cz + r - q : cz + r * 0.2; s.tubeSeg(x, y0 + 0.3, z, q * 0.93, 0.6, shade(c, 0.86), 12); fthDome(K, FTH_GEO2, x, y0 + 0.36, z, q, c, (d, i) => (d[1] > 0.8 ? 2 : glass(d, i))); } }
  if (m === 3) for (const a of [-1.05, 1.05, 2.6]) {   // (a pointed bay leans out of the dome on three sides, away from the door)
    const u = Math.sin(a), v = -Math.cos(a), px = cx + u * r; if (v < 0 && Math.abs(px - K.dx) < 2.7) continue;
    const P = (t: number, o: number, h: number): FthP => [cx + u * o - v * t, h, cz + v * o + u * t], o = r + 0.12, A = P(-1.35, o, y0), B = P(1.35, o, y0), T = P(0, o + 0.1, y0 + 4.1), I = P(0, r * 0.55, y0 + 4.1);
    fthTri(K, A, B, T, [u, 0, v], FR.white); fthTri(K, P(-0.95, o + 0.03, y0 + 0.45), P(0.95, o + 0.03, y0 + 0.45), P(0, o + 0.11, y0 + 3.45), [u, 0, v], -15); fthTri(K, A, T, I, [v, 0.6, -u], b.accent); fthTri(K, B, T, I, [-v, 0.6, u], b.accent);
  }
  const z1 = cz - Math.sqrt(Math.max(1, r * r - (Math.abs(K.dx - cx) + 1.4) ** 2)) + 0.5; if (Mi(6, 2)) fthPorch(K, z1 + 1.1, c, b.accent); else ftLobby(K, z1, FR.white, { h: 3, roof: b.accent });
  ftEnd(K);
};

// ---- pedestalhouse -------------------------------------------------------------------------------------------
// The outline of four wings about (x, z) drawn in by q: each reaches L out, along the street and in from it by its own length, and is B to each side of its middle. `turn` turns them all, and `leaf` makes round leaves of them.
function fthWings(x: number, z: number, Lx: number, Lz: number, B: number, turn: number, leaf: boolean, q: number): FrPt[] {
  const out: FrPt[] = [], n = 2, ct = Math.cos(turn), st = Math.sin(turn);
  for (let w = 0; w < 4; w++) {
    const a = Math.PI / 2 - w * Math.PI / 2, dx = Math.round(Math.cos(a)), dz = Math.round(Math.sin(a)), L = (dx ? Lx : Lz) - q, b = B - q, put = (u: number, v: number) => { const X = dx * u - dz * v, Z = dz * u + dx * v; out.push([x + X * ct - Z * st, z + X * st + Z * ct]); };
    if (leaf) { const c = L + q - B, e = Math.PI * 0.62; for (let i = 0; i <= 6; i++) { const t = e - 2 * e * i / 6; put(c + Math.cos(t) * b, Math.sin(t) * b); } }
    else { const r = b * 0.72; for (const k of [1, -1]) for (let i = 0; i <= n; i++) { const t = k > 0 ? Math.PI / 2 * (1 - i / n) : -Math.PI / 2 * i / n; put(L - r + Math.cos(t) * r, k * (b - r) + Math.sin(t) * r); } put(b, -b); }
  }
  return out;
}
// Four rounded wings of white shell round one stem, over a glass lobby: square to the street, turned to its corners, as four round leaves, or close to the ground.
const fthPedestal: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { y0, n0, M, Mi } = K, m = Mi(1, 4), white = lerpColor(b.wall, FR.white, 0.5), low = m === 3, turn = m === 1 ? Math.PI / 4 : 0, leaf = m === 2;
  const front = low ? n0 + 0.9 : n0 - 0.45, back = K.n1 + 0.25, half = (back - front) / 2, cz = front + half, wide = Math.min(K.W / 2 - 0.4, m === 1 ? half : half * (1 + 0.25 * M(2)), 6.4), cx = fthSpot(K, 2 * wide);
  const B = leaf ? half * 0.47 : m === 1 ? half * 0.34 : half * (0.31 + 0.05 * M(3)), Lx = m === 1 ? half * Math.SQRT2 - B * 0.72 : wide, Lz = m === 1 ? Lx : half, W = (q: number) => fthWings(cx, cz, Lx, Lz, B, turn, leaf, q);
  const Y = y0 + (low ? 1.15 : FTH_H + 0.35), H = 2.85, panes = Mi(4, 2) === 1 && !leaf;   // (the glass runs round the wings, or stands in panes between white corners)
  ftFoot(b, cx - wide, cx + wide, front, back, Y);
  fthLid(K, W(1), Y, cx, cz, Y, M(5) < 0.5 ? b.accent : shade(white, 0.8), true);
  fthLoft(K, [[W(1), Y], [W(0.28), Y + 0.26], [W(0), Y + 0.8], [W(0), Y + 2.1], [W(0), Y + 2.4], [W(0.5), Y + H]], (k, i) => { const j = i % 7; return k === 2 && !(panes && (j === 0 || j === 1 || j === 3 || j === 4)) ? -(1 + (i / 7 | 0) * 2 + (j > 3 ? 1 : 0)) : k === 3 ? (M(6) < 0.45 ? b.accent : white) : k ? white : shade(white, 0.92); });
  fthLid(K, W(0.5), Y + H, cx, cz, Y + H + 0.3, shade(white, 0.97));
  // The stem is a drum that widens to the wings, or a waisted one, or a cross of four ribs.
  const stem = low ? 1 : Mi(7, 3), sc = lerpColor(FR.grey, white, 0.4), R = B * 0.8;
  if (stem === 2) { ftBox(K, cx - R * 1.15, cx + R * 1.15, cz - 0.3, cz + 0.3, y0, Y, sc); ftBox(K, cx - 0.32, cx + 0.32, cz - R * 1.15, cz + R * 1.15, y0, Y, sc); s.tubeSeg(cx, (y0 + Y) / 2, cz, R * 0.6, Y - y0, sc, 10); }
  else fthTurn(K, cx, cz, stem ? [[R * 0.85, y0], [R * 0.85, Y - 0.5], [R * 1.25, Y + 0.02]] : [[R * 1.15, y0], [R * 0.62, y0 + 1.5], [R * 1.4, Y + 0.02]], 12, () => sc);
  // What stands over the crossing: a round light, a dome with a needle, or nothing.
  const top = Mi(8, 3), ty = Y + H + 0.1;
  if (top === 0) { fthTurn(K, cx, cz, [[B * 0.75, ty], [B * 0.75, ty + 0.75]], 10, (_, i) => -(20 + (i >> 2))); fthTurn(K, cx, cz, [[B * 0.95, ty + 0.75], [B * 0.95, ty + 0.92], [0.04, ty + 1.3]], 10, (k) => (k ? white : b.accent)); }
  if (top === 1) { fthTurn(K, cx, cz, [[B * 0.95, ty], [B * 0.8, ty + 0.5], [B * 0.45, ty + 0.85], [0.04, ty + 1]], 10, () => b.accent); s.cone(cx, ty + 2, cz, 0.12, 2.2, FR.gold, 6); }
  ftGlow(K, FT_LAMP, () => fthTurn(K, cx, cz, [[R * 1.45, Y - 0.1], [R * 1.45, Y - 0.02]], 10, () => FR.lamp));
  // The lobby runs back under a wing, and where it stands to one side a glass passage takes it to the stem.
  const off = Math.abs(K.dx - cx), z1 = low ? (off < B * 0.8 ? front + 1.2 : cz - B + 0.4) : off < 1.2 ? cz - R * 0.5 : cz + 1; ftLobby(K, z1, white, { h: 3, roof: b.accent });
  if (!low && off >= 1.2 + R * 0.5) { const [p, q] = K.dx < cx ? [K.dx + 1.3, cx] : [cx, K.dx - 1.3]; if (q - p > 0.3) { ftGlassWall(K, ftRect(p, q, cz - 0.95, cz + 0.95), y0, y0 + 2.7, white); ftSlab(K, ftRect(p, q, cz - 1.05, cz + 1.05), y0 + 2.7, y0 + 2.82, white); } }
  ftEnd(K);
};

// ---- fairbutterfly -------------------------------------------------------------------------------------------
type FthLine = readonly (readonly [number, number])[];
const fthAt = (L: FthLine, x: number) => { for (let i = 1; i < L.length; i++) if (x <= L[i][0] || i === L.length - 1) { const [a, p] = L[i - 1], [b, q] = L[i]; return p + (q - p) * (x - a) / (b - a || 1); } return L[0][1]; };
// A thin roof whose underside follows line L along the street, from z0 to z1.
function fthSheet(K: FtKit, L: FthLine, z0: number, z1: number, t: number, top: number, edge: number, under: number) {
  L.forEach(([x, y], i) => {
    if (i + 1 < L.length) { const [u, v] = L[i + 1]; ftFace(K, [x, y + t, z0], [u, v + t, z0], [u, v + t, z1], [x, y + t, z1], [0, 1, 0], top); ftFace(K, [x, y, z0], [u, v, z0], [u, v, z1], [x, y, z1], [0, -1, 0], under); for (const [z, h] of [[z0, -1], [z1, 1]]) ftFace(K, [x, y, z], [u, v, z], [u, v + t, z], [x, y + t, z], [0, 0, h], edge); }
    if (i === 0 || i === L.length - 1) ftFace(K, [x, y, z0], [x, y, z1], [x, y + t, z1], [x, y + t, z0], [i ? 1 : -1, 0, 0], edge);
  });
}
// A bay of the front from a to c under line L: plain wall, or (`room` over 0) glass to the floor with more glass over a white beam.
function fthBay(K: FtKit, L: FthLine, a: number, c: number, z: number, col: number, room: number, back = false) {
  const cuts = [a, ...L.map((q) => q[0]).filter((x) => x > a + 0.05 && x < c - 0.05), c], h = back ? 1 : -1, y0 = K.y0, beam = y0 + 2.55, top = (x: number) => fthAt(L, x) + 0.05;
  for (let i = 0; i + 1 < cuts.length; i++) { const [p, q] = [cuts[i], cuts[i + 1]], y = room ? beam + 0.16 : y0; fthQuad(K, [p, y, z], [q, y, z], [q, top(q), z], [p, top(p), z], [0, 0, h], room ? -room : col); }
  if (!room) return; const [p, q] = back ? [a, c] : [c, a]; ftPane(K, p, z, q, z, y0 + 0.12, beam, FTH_CLEAR, 0, room); ftBox(K, a, c, z - 0.06, z + 0.06, y0, y0 + 0.14, FR.white); ftBox(K, a, c, z - 0.07, z + 0.07, beam, beam + 0.18, FR.white);
  const n = Math.max(1, Math.round((c - a) / 1.7)); for (let i = 0; i <= n; i++) { const x = fthClamp(a + (c - a) * i / n, a + 0.06, c - 0.06); ftBox(K, x - 0.06, x + 0.06, z - 0.09, z + 0.09, y0, top(x), FR.white); }
}
// A low white house of glass under a roof that dips in the middle: evenly, to one side, in a curve like a gull's wings, twice, or as two sheets either side of a tall wall.
const fthButterfly: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { y0, n0, M, Mi } = K, m = Mi(1, 5), D = Math.min(K.D, 9.2), z1 = n0 + D, W = Math.min(K.W - 0.8, 11.4 + 2.4 * M(2)), cx = fthMid(K, W, 3), R0 = cx - W / 2, R1 = cx + W / 2, flip = K.far === 0;
  const lo = y0 + FTH_H + 0.02, hi = lo + 1.25 + 0.5 * M(4), X = (t: number) => (flip ? R1 - t * W : R0 + t * W);   // (t runs from the door's end to the far one)
  const pts: [number, number][] = m === 1 ? [[0, lo + 0.75], [0.3, lo], [1, hi + 0.75]] : m === 2 ? [[0, hi + 0.1], [0.14, lo + 0.62], [0.32, lo + 0.14], [0.5, lo], [0.68, lo + 0.14], [0.86, lo + 0.62], [1, hi + 0.1]] : m === 3 ? [[0, lo + 0.95], [0.25, lo], [0.5, lo + 0.95], [0.75, lo], [1, lo + 0.95]] : [[0, hi], [0.5, lo], [1, hi]];
  const L: FthLine = pts.map(([t, y]) => [X(t), y] as const).sort((p, q) => p[0] - q[0]);
  // The walls stop short of the roof's ends, and at the far end by the width of a carport where the design has one.
  const port = (m === 0 || m === 1) && M(5) < 0.55 && W > 11.5 ? 3 : 0.75, x0 = R0 + (flip ? port : 0.75), x1 = R1 - (flip ? 0.75 : port), c = b.wall, tint = Mi(6, 3) === 0 ? b.accent : c;
  ftFoot(b, x0, x1, n0, z1, lo); ftHides(K, x0 + 0.1, x1 - 0.1, n0 + 0.1, z1 - 0.1, y0, lo - 0.1);
  const zf = Math.max(0.2, n0 - 1.3), rim = Mi(7, 3) === 0 ? b.accent : FR.white, under = lerpColor(b.accent, FR.white, 0.35), zb = Math.min(z1 + 0.6, K.n1 + 0.28), mid = X(0.5);
  const lft = L.filter((q) => q[0] <= mid + 0.001), rgt = L.filter((q) => q[0] >= mid - 0.001).map(([x, y]) => [x, y + 0.5] as const);
  if (m === 4) for (const half of [lft, rgt]) fthSheet(K, half, zf, zb, 0.24, FR.offWhite, rim, under); else fthSheet(K, L, zf, zb, 0.24, FR.offWhite, rim, under);
  const Q: FthLine = m === 4 ? [...lft, ...rgt.map(([x, y]) => [x + 0.001, y] as const)] : L;
  // Its front is glass on the side with more room and a plain wall on the other, with the door's bay between them.
  const big = K.dx - x0 > x1 - K.dx ? 0 : 1, bays: [number, number][] = [[x0, K.dx - 1.25], [K.dx + 1.25, x1]];
  fthBay(K, Q, Math.max(x0, K.dx - 1.25), Math.min(x1, K.dx + 1.25), n0, c, 0);
  bays.forEach(([p, q], i) => {
    if (q - p < 0.1) return; if (i !== big && q - p < 2.6) { fthBay(K, Q, p, q, n0, tint, 0); return; }
    const plain = i === big && q - p > 6 ? 1.8 + M(8) : 0, e = i ? q - plain : p + plain;   // (a long side ends in a plain wall)
    if (plain) fthBay(K, Q, Math.min(e, i ? q : p), Math.max(e, i ? q : p), n0, tint, 0);
    if (i === big || M(9) < 0.4) fthBay(K, Q, i ? p : e, i ? e : q, n0, c, 2 + i * 3); else { fthBay(K, Q, p, q, n0, tint, 0); fthWin(K, p + 0.5, q - 0.5, y0 + 1.75, y0 + 2.4, n0, FR.white, 9); }
  });
  for (const [x, q] of [[x0, -1], [x1, 1]] as const) { const y = fthAt(Q, x) + 0.05; ftFace(K, [x, y0, n0], [x, y0, z1], [x, y, z1], [x, y, n0], [q, 0, 0], shade(c, 0.98)); fthSideWin(K, x, q, n0 + 1.2, n0 + D * 0.55, y0 + 0.9, y0 + 2.4, FR.white, 14); if (K.ends[q < 0 ? 0 : 1] === "street") fthSideWin(K, x, q, n0 + D * 0.55 + 0.5, z1 - 0.8, y0 + 0.9, y0 + 2.4, FR.white, 15); }
  const xa = x0 + (x1 - x0) * 0.35, xb = x0 + (x1 - x0) * 0.75; fthBay(K, Q, x0, xa, z1, c, 0, true); fthBay(K, Q, xa, xb, z1, c, 17, true); fthBay(K, Q, xb, x1, z1, c, 0, true);
  if (port > 1) { const x = X(0.97); for (const z of [n0 - 0.5, z1 - 0.6]) if (Math.abs(x - K.dx) > 1.6) s.tubeSeg(x, (y0 + fthAt(L, x)) / 2, z, 0.08, fthAt(L, x) - y0, FR.white, 6); }
  if (m === 4) { const over = Math.abs(mid - K.dx) < 1.75, z = over ? n0 + 0.6 : Math.max(0.3, n0 - 1.7); ftBox(K, mid - 0.24, mid + 0.24, z, z1 - 1.5, over ? lo : y0, hi + 1.1, b.accent, true); }
  else if (m !== 3) {   // (The rain runs off the dip by a spout into a round pool on the lawn.)
    const x = X(m === 1 ? 0.3 : 0.5); if (Math.abs(x - K.dx) > 2.4) { s.cyl(x, y0 + 0.1, zf + 0.9, 0.8, 0.2, FR.white, 10); s.cyl(x, y0 + 0.13, zf + 0.9, 0.65, 0.2, FR.glass, 10); ftFine(K, () => fthRod(K, [x, y0 + 0.2, zf + 0.12], [x, lo + 0.1, zf + 0.12], 0.035, FR.gold)); }
  }
  ftEnd(K);
};

// ---- gardendome ----------------------------------------------------------------------------------------------
const FTH_BALL: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0.2], [1, 0.52], [0.72, 0.85], [0, 1]];
// A clear dome over a small white house and its trees, on the lawn or on the roof of a shop. No material here is clear, so the dome is its white ribs, a few pale panes low down, and the pale inner face of its far side.
const fthGarden: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { n0, M, Mi } = K, shop = b.shop > 0, m = Mi(1, 4), sky = 0xc4e2ec, leafy = [0x4f9a4e, 0x6fae4a, 0x3f8a5a, 0x8ab84a], G = shop ? K.y0 + FTH_SHOP + 0.2 : K.y0, gap = shop ? 0.35 : 0.5;   // (G: what the dome stands on)
  const rz = Math.min((K.D - gap - 0.1) / 2, K.W / 2 - 0.4, 5.6), rx = m === 2 || shop ? Math.min(K.W / 2 - 0.6, rz * 1.25) : rz, ry = rz * [1, 1.18, 0.86, 0.94][m] * (shop ? 0.85 : 1), cx = shop ? K.W / 2 : fthSpot(K, 2 * rx, K.dx + (K.far ? 0.5 : -0.5) * rx), cz = n0 + gap + rz, foot = G + (shop ? 0.35 : 0.55);
  if (shop) {
    const w = Math.min(K.W / 2 - 0.15, Math.max(rx + 1.6, Math.abs(K.dx - cx) + 1.6)), p = ftRound(cx - w, cx + w, n0, K.n1, [0.9, 0.9, 0.1, 0.1], 3); fthShop(K, p, FR.white); ftSlab(K, ftRound(cx - w - 0.1, cx + w + 0.1, n0 - 0.25, K.n1 + 0.15, [1, 1, 0.1, 0.1], 3), K.y0 + FTH_SHOP, G, b.accent);
    ftFoot(b, cx - w, cx + w, n0, K.n1, K.y0 + FTH_SHOP); ftHides(K, cx - w + 1, cx + w - 1, n0 + 1, K.n1 - 0.2, K.y0, K.y0 + FTH_SHOP);
  } else ftFoot(b, cx - rx, cx + rx, n0, cz + rz, K.y0 + FTH_H);
  const P = (p: FthP, u = 1): FthP => [cx + p[0] * rx * u, foot + p[1] * ry * u, cz + p[2] * rz * u];
  // The low white wall it stands on, with the garden's grass inside.
  const ring = (q: number) => frCircle(0, 0, q, 20).map(([x, z]): FrPt => [cx + x * rx, cz + z * rz]);
  ftWalls(K, ring(1.015), G, foot, FR.white); fthLid(K, ring(1.015), foot, cx, cz, foot - 0.3, 0x7fb35a);
  const pane = (p: FthP, q: FthP, r: FthP, t: FthP | null, i: number) => {
    const c = [0, 1, 2].map((d) => (p[d] + q[d] + r[d]) / 3); if (c[1] > 0.62 || c[2] < -0.6 || (c[2] <= 0.12 && !(c[1] < 0.35 && i * 5 % 3 === 0))) return;
    const col = shade(sky, 0.94 + (i * 3 % 4) * 0.025), inn = lerpColor(col, 0xffffff, 0.25), o: FthP = [c[0], c[1], c[2]], n: FthP = [-c[0], -c[1], -c[2]], A = P(p, 0.99), B = P(q, 0.99), C = P(r, 0.99);
    const side = (h: FthP, k: number) => { K.s.tri(...A, ...B, ...C, k, h, true); if (t) K.s.tri(...A, ...C, ...P(t, 0.99), k, h, true); };
    side(o, col); if (c[2] > 0.12 && c[1] < 0.35) ftGlow(K, FT_GLOW, () => side(n, inn)); else side(n, inn);   // (after dark the garden's lamps light the far side low down, behind the trees)
  };
  const bar = (p: FthP, q: FthP, w: number) => fthRod(K, P(p), P(q), w, FR.white);
  if (m === 0 || m === 3) { FTH_GEO2.t.forEach((t, i) => pane(t[0], t[1], t[2], null, i)); FTH_GEO2.e.forEach(([p, q]) => { if (p[1] + q[1] > 0.02) bar(p, q, 0.075); }); }
  else {
    // (Ribs that run up to a ring at the top, with two rings round them.)
    const n = 10, H = [0, 0.34, 0.68, 0.9], at = (i: number, k: number): FthP => { const a = (i + 0.5) / n * Math.PI * 2, y = Math.sin(H[k] * Math.PI / 2), r = Math.cos(H[k] * Math.PI / 2); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { bar(at(i, k), at(i, k + 1), 0.075); bar(at(i, k + 1), at(i + 1, k + 1), 0.06); pane(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), i + k * 5); }
    s.cyl(cx, foot + ry * 0.985, cz, rz * 0.17, 0.25, b.accent, 10);
  }
  // The house stands to one side of the door behind its trees.
  const hs = K.dx > cx ? -1 : 1, hx = cx + hs * rx * 0.24, hz = cz + rz * 0.22, hw = rz * 0.42, hd = rz * 0.34, hy = foot - 0.3, ht = hy + 2.5, kind = Mi(4, 3);
  ftBox(K, hx - hw, hx + hw, hz - hd, hz + hd, hy, ht + (kind === 2 ? 0.7 : 0), FR.white); fthWin(K, hx - hw + 0.35, hx + hw - 1.35, hy + 0.7, hy + 2, hz - hd, b.accent, 3); s.wall(hx + hw - 0.3, hz - hd - 0.03, hx + hw - 1.05, hz - hd - 0.03, hy, hy + 2.05, b.accent, -1, 0, 0, 0, 0);
  if (kind === 2) ftBox(K, hx - hw - 0.25, hx + hw + 0.25, hz - hd - 0.4, hz + hd, ht + 0.7, ht + 0.9, b.accent, true); else fthGable(K, hx - hw, hx + hw, hz - hd, hz + hd, ht, kind ? 1.4 : 1.1, kind === 1, b.accent, FR.white, FR.white, 0.25, 0.25);
  const T: [number, number, number, number][] = [[-hs * 0.55, 0.1, 0.7, 0.24], [hs * 0.72, -0.2, 0.46, 0.17], [-hs * 0.42, -0.42, 0.36, 0.14]];
  T.forEach(([u, v, h, r], i) => { const x = cx + u * rx, z = cz + v * rz, t = h * ry, q = r * rz; if (!shop && Math.abs(x - K.dx) < 1.9 && v < -0.3) return; s.tubeSeg(x, hy + t * 0.3, z, 0.1, t * 0.6, 0x8a6a4a, 5); s.lathe("fthBall", FTH_BALL, x, hy + t - 2 * q, z, q, 2 * q, leafy[(i + Mi(5, 4)) % 4], 8); });
  if (!shop) ftLobby(K, cz - rz * Math.sqrt(Math.max(0.05, 1 - ((Math.abs(K.dx - cx) + 1.35) / rx) ** 2)) + 0.15, FR.white, { h: 3, roof: b.accent });
  ftEnd(K);
};

// ---- sunsailhouse --------------------------------------------------------------------------------------------
// A sheet of dark solar glass between four corners (left foot, right foot, right head and left head), `n` by `m` panes in a white frame, with a white back.
function fthSail(K: FtKit, A: FthP, B: FthP, C: FthP, E: FthP, n: number, m: number, edge: number) {
  const mix = (p: FthP, q: FthP, t: number): FthP => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], down = (p: FthP): FthP => [p[0], p[1] - 0.2, p[2]], up = (p: FthP): FthP => [p[0], p[1] + 0.05, p[2]], at = (u: number, v: number) => mix(mix(A, B, u), mix(E, C, u), v);
  const mid = mix(mix(A, B, 0.5), mix(E, C, 0.5), 0.5), R = [A, B, C, E]; R.forEach((p, i) => { const q = R[(i + 1) % 4], h = mix(p, q, 0.5); ftFace(K, down(p), down(q), q, p, [h[0] - mid[0], 0, h[2] - mid[2]], edge); });
  // (A sheet with a twist in it is flat only a pane at a time, so its frame and its back are laid pane by pane too.)
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const cell = (g: number, o: (p: FthP) => FthP) => [[g, g], [1 - g, g], [1 - g, 1 - g], [g, 1 - g]].map(([a, c]) => o(at((i + a) / n, (j + c) / m))), [p, q, r, h] = cell(0, (v) => v), [d, e, f, k] = cell(0, down), [w, x, y, z] = cell(0.055, up);
    ftFace(K, p, q, r, h, [0, 1, 0], FR.white); ftFace(K, d, e, f, k, [0, -1, 0], FR.offWhite); ftFace(K, w, x, y, z, [0, 1, 0], [0x1b2d48, 0x21375a, 0x274468][(i + 2 * j) % 3]);
  }
}
// A low white house, or a shop, that carries one large sail of dark glass: leaning to the street, on one mast like a flag, bent over the house in a curve, or twisted so that it rises to one end.
const fthSunSail: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { y0, n0, M, Mi } = K, shop = b.shop > 0, m = Mi(1, 4), D = Math.min(K.D, 8.6), z1 = n0 + D, w = Math.min(K.W - 1.2, shop ? 18 : 10 + 2 * M(2)), cx = fthSpot(K, w + 0.5, fthMid(K, w, 3)), x0 = cx - w / 2, x1 = cx + w / 2, y = y0 + (shop ? FTH_SHOP : FTH_H + 0.05), two = b.floors > 1 && m !== 2, c = lerpColor(b.wall, FR.white, 0.5), flip = K.far === 0;
  ftFoot(b, x0, x1, n0, z1, y); ftHides(K, x0 + 0.1, x1 - 0.1, n0 + 0.1, z1 - 0.1, y0, y);
  if (shop) fthShop(K, ftRect(x0, x1, n0, z1), c); else ftWalls(K, ftRect(x0, x1, n0, z1), y0, y, c);
  const zr = n0 - (shop ? 0.2 : 0.5), lid = ftRect(x0 - 0.3, x1 + 0.3, zr, Math.min(z1 + 0.25, K.n1 + 0.25)); ftSlab(K, lid, y, y + 0.24, FR.white); fthLid(K, lid, y, cx, n0 + D / 2, y, shade(FR.white, 0.8), true);
  if (!shop) {
    fthBeside(K, x0 + 0.4, x1 - 0.4).forEach(([p, q], i) => { if (q - p > 3) fthWin(K, p, q, y0 + 0.25, y0 + 2.6, n0, b.accent, 2 + i, false, FTH_CLEAR, 1.6); else fthWin(K, p + 0.2, q - 0.2, y0 + 1.5, y0 + 2.5, n0, b.accent, 2 + i); });
    for (const [x, q] of [[x0, -1], [x1, 1]] as const) { fthSideWin(K, x, q, n0 + 1, n0 + D * 0.5, y0 + 0.9, y0 + 2.4, FR.white, 7); if (K.ends[q < 0 ? 0 : 1] === "street") fthSideWin(K, x, q, n0 + D * 0.62, z1 - 0.7, y0 + 0.9, y0 + 2.4, FR.white, 8); }
    fthWin(K, x0 + 1, cx - 0.5, y0 + 0.9, y0 + 2.4, z1, FR.white, 9, true); fthWin(K, cx + 0.8, x1 - 1, y0 + 0.9, y0 + 2.4, z1, FR.white, 10, true);
  }
  const X = (t: number) => (flip ? x1 - t * w : x0 + t * w), y2 = y + 0.24, S = (t: number, h: number, z: number): FthP => [X(t), h, z], zb = Math.min(z1, K.n1) + 0.2, zf = Math.max(-0.6, n0 - 0.35), post = (t: number, z: number, h: number, u = t, e = z) => fthRod(K, S(t, y2, z), S(u, h, e), 0.09, FR.white);
  if (two) { const p = Math.min(X(0.42), X(0.97)), q = Math.max(X(0.42), X(0.97)); ftBox(K, p, q, n0 + 2.6, z1 - 0.2, y2, y2 + 2.7, c); fthWin(K, p + 0.5, q - 0.5, y2 + 0.5, y2 + 1.9, n0 + 2.6, FR.white, 12); fthWin(K, p + 0.5, q - 0.5, y2 + 0.7, y2 + 1.9, z1 - 0.2, FR.white, 13, true); }
  const lift = two ? 2.75 : 0.35;
  if (m === 0) { const f = y2 + (two ? 0.9 : 0.35), h = y2 + 3.9 + (two ? 1.4 : 0); fthSail(K, S(-0.02, f, zf), S(1.02, f, zf), S(1.02, h, zb), S(-0.02, h, zb), 6, 3, FR.white); for (const t of [0.08, 0.92]) { post(t, zb - 0.6, h - 0.45); post(t, n0 + 2.6, h - 0.55, t, zb - 0.7); } }
  if (m === 1) { const t = two ? 0.2 : 0.5, o = two ? 0.3 : 0, zc = n0 + D * 0.48, h = y2 + lift + 2.1, u = 0.46; K.s.cyl(X(t), (y2 + h) / 2, zc, 0.2, h - y2, FR.white, 8); fthSail(K, S(t - u + o, h - 1.35, zf), S(t + u + o, h - 1.35, zf), S(t + u + o, h + 1.75, zc + 3.1), S(t - u + o, h + 1.75, zc + 3.1), 5, 4, b.accent); }
  if (m === 2) { const A: [number, number][] = [[y2 + 0.25, zf], [y2 + 1.9, n0 + D * 0.22], [y2 + 2.9, n0 + D * 0.55], [y2 + 3.1, zb]]; for (let i = 0; i < 3; i++) fthSail(K, S(-0.02, ...A[i]), S(1.02, ...A[i]), S(1.02, ...A[i + 1]), S(-0.02, ...A[i + 1]), 6, 1, FR.white); for (const t of [0.05, 0.95]) { for (const i of [1, 2]) post(t, A[i][1], A[i][0] - 0.1); post(t, zb - 0.3, y2 + 2.9); } }
  if (m === 3) { const h = y2 + lift + 4.2; fthSail(K, S(-0.02, y2 + (two ? 1.5 : 0.4), zf), S(1.02, y2 + lift + 0.6, zf), S(1.02, h, zb - 0.2), S(0.12, y2 + (two ? 2.7 : 1.5), zb - 0.2), 6, 3, b.accent); post(0.97, zb - 0.5, h - 0.3); post(0.97, n0 + 0.2, y2 + lift + 0.6); post(0.14, zb - 0.6, y2 + (two ? 2.4 : 1.2)); }
  ftEnd(K);
};

export const FAIRHOUSE_TYPES: Record<string, BuildingType> = {
  steelhouse: { draw: fthSteel, years: [1946, 1957], width: [9, 21], depth: [6.5, 10], floors: [1, 1], mats: ["metal"], mid: true, entries: FT_DOORS(1, 3) },
  masthouse: { draw: fthMast, years: [1947, 1957], width: [9, 21], depth: [8, 11], floors: [1, 1], mats: ["metal"], mid: true, entries: FT_DOORS(3, 1) },
  trianglehome: { draw: fthTriangles, years: [1950, 1970], width: [9, 21], depth: [8, 11], floors: [1, 2], mats: ["concrete"], mid: true, entries: FT_DOORS(3, 1) },
  pedestalhouse: { draw: fthPedestal, years: [1958, 1970], width: [9.5, 21], depth: [8.5, 11], floors: [1, 1], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  fairbutterfly: { draw: fthButterfly, years: [1955, 1968], width: [9, 21], depth: [7, 10], floors: [1, 1], mats: ["concrete"], mid: true, entries: FT_DOORS(2, 2) },
  gardendome: { draw: fthGarden, years: [1984, 2019], width: [10, 24], depth: [9, 11.5], floors: [1, 1], mats: ["glass"], shop: "may", mid: true, entries: FT_DOORS(1, 0) },
  sunsailhouse: { draw: fthSunSail, years: [1984, 2019], width: [9.5, 24], depth: [7, 10], floors: [1, 2], mats: ["concrete"], shop: "may", mid: true, entries: FT_DOORS(2, 2) },
};
