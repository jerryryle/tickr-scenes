// Building types: the pavilions, shops and works of Futura, the World's Fair that nobody took down (docs/histories/futura.md, tools/streetfairtown.ts).
//
// The kit is streetfair.ts. Each type has several models, and a building's model picks one by its first number (K.Mi(0, n)). The pavilions of the Circle
// of Nations share one family of parts: a rounded block of coloured plaster, a **portal** (the taller block that the door is in, whose front is the lot's
// front line, with the rest of the hall half a metre behind it), three fins, a carved panel and a flag.
import type { BuildingDrawer, BuildingType } from "./streetbuild.ts";
import type { FtKit } from "./streetfair.ts";
import type { FrPt } from "./city-fair/fair-buildings-town.ts";
import { FR, frCircle } from "./city-fair/fair-buildings-town.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE, FACADE_PALE_GLASS } from "./facadetiles.ts";
import { FT_DOORS, FT_GLOW, FT_LAMP, ftBox, ftEnd, ftFace, ftFine, ftFlag, ftFoot, ftGlassWall, ftGlow, ftHides, ftJoints, ftNation, ftPort, ftRect, ftRibbon, ftRound, ftSlab, ftStart, ftUnder, ftWalls } from "./streetfair.ts";

type FtsCorners = readonly [number, number, number, number];   // the radius of a block's corners, as ftRound takes them: front left, front right, back right, back left
const FTS_SQUARE: FtsCorners = [0, 0, 0, 0], FTS_GLASS = 0x3d6a86, FTS_BRICK = 0xc4e2de;   // (dark glass, and glass brick)
const ftsMid = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---- what the types share ------------------------------------------------------------------------------------------
// A block with rounded corners from y0 to y1: a darker foot, walls of colour c with ribbon windows from g0 to g1, and a coping. It returns the coping's top.
interface FtsBlock { r?: FtsCorners; foot?: number; glass?: readonly [number, number, number]; cap?: number; lip?: number; n?: number }   // (glass: from, to and how many storeys)
function ftsBlock(K: FtKit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: number, o: FtsBlock = {}): number {
  const r = o.r ?? FTS_SQUARE, n = o.n ?? 4, p = ftRound(x0, x1, z0, z1, r, n), y = y0 + (o.foot ?? 0), e = 0.05, lip = o.lip ?? 0.26;
  if (o.foot) ftWalls(K, p, y0, y, shade(c, 0.74));
  if (o.glass) { const [g0, g1, k] = o.glass; if (g0 > y + 0.05) ftWalls(K, p, y, g0, c); ftRibbon(K, p, g0, g1, c, k, K.Mi(90, 3)); if (y1 > g1 + 0.05) ftWalls(K, p, g1, y1, c); } else ftWalls(K, p, y, y1, c);
  ftSlab(K, ftRound(x0 - e, x1 + e, z0 - e, z1 + e, [0, 1, 2, 3].map((i) => (r[i] > 0 ? r[i] + e : 0)) as unknown as FtsCorners, n), y1, y1 + lip, o.cap ?? lerpColor(c, K.b.trim, 0.55)); return y1 + lip;
}
// A flat face on an upright plane at z that looks at the street, by its corners [x, y].
const ftsFlat = (K: FtKit, z: number, c: number, p: readonly FrPt[]) => { for (let i = 1; i < p.length - 1; i++) K.s.tri(p[0][0], p[0][1], z, p[i][0], p[i][1], z, p[i + 1][0], p[i + 1][1], z, c, [0, 0, -1], true); };
const ftsFront = (K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number) => ftsFlat(K, z, c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
// Three fins side by side about x, `gap` apart, from y0 to y1 (the middle one goes `mid` higher), their faces at z and `d` deep.
function ftsFins(K: FtKit, x: number, z: number, d: number, y0: number, y1: number, c: number, o: { w?: number; gap?: number; mid?: number } = {}) {
  const w = o.w ?? 0.34, gap = o.gap ?? 0.85; 
  for (const i of [-1, 0, 1]) {
    const a = x + i * gap - w / 2, f = z - (i ? 0 : 0.06), t = y1 + (i ? 0 : o.mid ?? 0.7); ftBox(K, a, a + w, f, z + d, y0, t, c, true);
    ftGlow(K, FT_GLOW, () => ftsFront(K, a, a + w, y0, t, f - 0.02, c));   // (their edges are floodlit after dark)
  }
}
// A tall window in a pale frame, in the front plane z.
const ftsSlot = (K: FtKit, x: number, w: number, y0: number, y1: number, z: number, c = K.b.wall) => K.s.wall(x + w / 2, z - 0.03, x - w / 2, z - 0.03, y0, y1, c, FACADE.CURTAIN + FACADE_PALE_GLASS, 0, w / 3, 0, Math.max(1, Math.round((y1 - y0) / 3.2)));

// A round window in the front plane z: blue glass by day, and a warm light in it after dark.
function ftsPort(K: FtKit, x: number, y: number, z: number, r: number, c: number) {
  ftPort(K, x, y, z, 0, -1, r, c, FTS_GLASS, false, 10); ftGlow(K, FT_LAMP, () => ftsFlat(K, z - 0.05, FTS_GLASS, Array.from({ length: 8 }, (_, i): FrPt => [x + Math.cos(i * Math.PI / 4) * r * 0.9, y + Math.sin(i * Math.PI / 4) * r * 0.9])));
}

// ---- the Circle of Nations -----------------------------------------------------------------------------------------
// The carved panel: a slab in the wall's darker tone with one motif in pale plaster on it, by `kind`: a rising sun, a wheat sheaf, waves, a wheel, or birds.
function ftsCarved(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, kind = K.Mi(3, 5)) {
  const c = K.b.wall, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ink = lerpColor(K.b.trim, 0xffe9b8, 0.4), f = z - 0.13, two = lerpColor(c, ink, 0.6);
  ftBox(K, x0 - 0.14, x1 + 0.14, z - 0.08, z + 0.1, y0 - 0.14, y1 + 0.14, ink, true); ftsFront(K, x0, x1, y0, y1, z - 0.1, shade(c, 0.62));
  const reach = (a: number) => Math.min(w / 2 / Math.max(0.01, Math.abs(Math.cos(a))), h / Math.max(0.01, Math.sin(a)));   // from the middle of the panel's foot to its edge
  if (kind === 0) {
    const n = 7, r0 = Math.min(w / 2, h) * 0.4;
    for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n, q = Math.PI / n * 0.27, L = Math.min(reach(a - q), reach(a + q)); ftsFlat(K, f, ink, [[cx + Math.cos(a - q) * r0 * 1.2, y0 + Math.sin(a - q) * r0 * 1.2], [cx + Math.cos(a + q) * r0 * 1.2, y0 + Math.sin(a + q) * r0 * 1.2], [cx + Math.cos(a + q) * L, y0 + Math.sin(a + q) * L], [cx + Math.cos(a - q) * L, y0 + Math.sin(a - q) * L]]); }
    ftsFlat(K, f, ink, [0, 1, 2, 3, 4, 5, 6].map((i): FrPt => [cx + Math.cos(Math.PI * i / 6) * r0, y0 + Math.sin(Math.PI * i / 6) * r0]));
  } else if (kind === 1) {
    for (let i = -2; i <= 2; i++) {
      const a = Math.PI / 2 - i * 0.36, L = Math.min(reach(a) * 0.94, h * 0.97), u = Math.cos(a), v = Math.sin(a), e = Math.min(0.24, h * 0.12), P = (t: number, o: number): FrPt => [cx + u * t - v * o, y0 + v * t + u * o];
      ftsFlat(K, f, ink, [P(0.05, -0.05), P(0.05, 0.05), P(L * 0.55, 0.05), P(L * 0.55, -0.05)]); ftsFlat(K, f - 0.01, ink, [P(L * 0.42, 0), P(L * 0.62, -e), P(L, 0), P(L * 0.62, e)]);
    }
    ftsFront(K, cx - w * 0.16, cx + w * 0.16, y0 + h * 0.24, y0 + h * 0.34, f - 0.02, ink);
  } else if (kind === 2) {
    const n = Math.max(2, Math.round(w / Math.max(0.7, h * 0.55))), q = w / n;
    for (let j = 0; j < 3; j++) for (let i = 0; i < n - (j % 2); i++) { const x = x0 + (i + (j % 2 ? 0.5 : 0)) * q, y = y0 + h * (0.06 + 0.31 * j), t = h * 0.27; ftsFlat(K, f, j % 2 ? two : ink, [[x + q * 0.04, y], [x + q * 0.96, y], [x + q * 0.92, y + t * 0.5], [x + q * 0.66, y + t], [x + q * 0.4, y + t * 0.8]]); }
  } else if (kind === 3) {
    const r = Math.min(w / 2, h / 2) * 0.92, n = 12, P = (i: number, q: number): FrPt => [cx + Math.cos(i / n * Math.PI * 2) * q, cy + Math.sin(i / n * Math.PI * 2) * q];
    for (let i = 0; i < n; i++) ftsFlat(K, f, ink, [P(i, r * 0.74), P(i + 1, r * 0.74), P(i + 1, r), P(i, r)]);
    for (let i = 0; i < 6; i++) ftsFlat(K, f, ink, [P(i * 2 - 0.12, r * 0.76), P(i * 2 + 0.12, r * 0.76), P(i * 2 + 0.7, r * 0.16), P(i * 2 - 0.7, r * 0.16)]);
    if (w > 2.8 * r) for (const k of [-1, 1]) for (const j of [-1, 0, 1]) { const y = cy + j * r * 0.55, a = cx + k * r * 1.2, b = cx + k * (w / 2 - 0.1 - Math.abs(j) * 0.2); ftsFront(K, Math.min(a, b), Math.max(a, b), y - r * 0.12, y + r * 0.12, f, two); }
  } else {
    const q = Math.min(w * 0.24, h * 0.42);
    for (const [u, v, k] of [[-0.24, 0.24, 0.8], [0.22, 0.12, 1], [-0.08, -0.26, 0.9]]) { const x = cx + u * w, y = cy + v * h, t = q * k; ftsFlat(K, f, ink, [[x - t, y + t * 0.5], [x - t * 0.1, y - t * 0.2], [x + t * 0.12, y + t * 0.12]]); ftsFlat(K, f - 0.01, ink, [[x + t, y + t * 0.62], [x - t * 0.1, y - t * 0.24], [x - t * 0.02, y + t * 0.14]]); }
  }
}
// What every hall starts from: its portal's sides, the plane of its body, its height, its colours and the longer free side.
interface FtsHall { K: FtKit; F: number; H: number; z: number; p0: number; p1: number; c: number; ink: number; far: 0 | 1; room: number; glass: readonly [number, number, number] }
type FtsPavilion = (h: FtsHall) => readonly [number, number, number];   // it draws a hall and says where its flag stands
// The hall's body from x0 to x1: ribbon windows on each storey, and rounded corners where the lot has them.
function ftsBody(h: FtsHall, x0: number, x1: number, r0: number, r1: number, top = h.H, z = h.z, glass = true) {
  const { K } = h, d = K.n1 - z, m = Math.min((x1 - x0) / 2, d / 2) - 0.05, q = (r: number) => Math.min(r, m);
  const step = glass && h.F > 2 && top === h.H && x1 - x0 > 6, y1 = step ? top - 3.5 : top, slots = K.M(4) < 0.4 && K.ends[0] !== "street" && K.ends[1] !== "street", R = [q(r0), q(r1), 0, 0] as const;
  ftHides(K, x0 + 0.5, x1 - 0.5, z + 1.6, K.n1 - 0.4, K.y0, y1 - 0.1);
  const t = ftsBlock(K, x0, x1, z, K.n1, K.y0, y1, h.c, { r: R, foot: 0.45, glass: glass && !slots ? [h.glass[0], Math.min(y1 - 0.3, h.glass[1]), step ? 2 : h.glass[2]] : undefined, n: 5 });
  if (glass && slots) { const a = x0 + R[0] + 0.5, e = x1 - R[1] - 0.5, k = Math.max(1, Math.round((e - a) / 2)); for (let i = 0; i < k; i++) { const x = a + (i + 0.5) * (e - a) / k; if (Math.abs(x - K.dx) > 1.6) ftsSlot(K, x, 0.95, K.y0 + 1, y1 - 0.6, z, h.c); } }
  return step ? ftsBlock(K, x0 + 1.2, x1 - 1.2, z + 1.3, K.n1 - 0.6, t - 0.02, top, h.c, { r: R, glass: [t + 0.1, top - 0.3, 1], n: 5 }) : t;   // (the top storey of a tall hall stands back)
}
// The portal: a block round the door from the front line back, `up` high.
const ftsPortal = (h: FtsHall, top: number, c = h.c, r = 0.35, back = 3.2, p0 = h.p0, p1 = h.p1) => ftsBlock(h.K, p0, p1, h.K.n0, h.K.n0 + back, h.K.y0, top, c, { r: [r, r, 0, 0], foot: 0.45, cap: h.ink, n: 3 });
// The middle and the width of the free side of the front, clear of the portal and of the corner's curve.
const ftsSide = (h: FtsHall, curve = 1.2): [number, number] => { const a = h.far ? h.p1 : curve, b = h.far ? h.K.W - curve : h.p0; return [(a + b) / 2, b - a]; };
const FTS_HALLS: readonly FtsPavilion[] = [
  // A tall portal in the middle of a long low hall: the door, the carved panel over it and three fins rising out of the top.
  (h) => {
    const { K, H } = h, x = (h.p0 + h.p1) / 2, T = H + 1.5 + K.M(1), w = Math.min(1.5, (h.p1 - h.p0) / 2 - 0.35), y = K.top + 0.62, py = y + 1.5 + (h.F > 1 ? 0.7 : 0);
    ftsBody(h, 0.15, K.W - 0.15, 1.6, 1.6); const t = ftsPortal(h, T); ftsCarved(K, x - w, x + w, y, py, K.n0);
    ftsFins(K, x, K.n0 - 0.28, 1.7, py + 0.45, t + 0.7, h.ink, { gap: w * 0.62, w: 0.36, mid: 0.8 }); return [x, t, K.n0 + 2.3];
  },
  // A rotunda: a drum with a smaller drum and a shallow dome on it, and lower wings.
  (h) => {
    const { K, H, c, ink } = h, R = ftsMid(Math.min(K.W * 0.3, K.D / 2 - 0.4), 2.7, 4.8), x = ftsMid(K.dx, R + 0.2, K.W - R - 0.2), z = K.n0 + 0.5 + R, T = H + 1.3, low = h.F > 1 ? H - 3.4 : H - 0.5;
    const drum = frCircle(x, z, R, 16), wing = K.M(1) < 0.5;
    ftWalls(K, drum, K.y0, K.y0 + 0.45, shade(c, 0.74)); ftWalls(K, drum, K.y0 + 0.45, T - 2.3, c); ftRibbon(K, drum, T - 2.3, T - 0.1, c); ftSlab(K, frCircle(x, z, R + 0.15, 16), T - 0.1, T + 0.3, ink);
    ftWalls(K, frCircle(x, z, R * 0.66, 12), T + 0.3, T + 1.2, c); K.s.lathe("ftsCap", [[1, 0], [0.86, 0.45], [0.5, 0.86], [0, 1]], x, T + 1.2, z, R * 0.7, R * 0.3, ink, 12);
    h.glass = [h.glass[0], low - 0.3, Math.max(1, h.F - 1)];
    if (x - R > 1) ftsBody(h, 0.15, x, 1.4, 0, low, h.z + 0.7); if (K.W - x - R > 1) ftsBody(h, x, K.W - 0.15, 0, 1.4, low, h.z + 0.7);
    const t = ftsPortal(h, K.y0 + 4.5, wing ? ink : c, 0.35, 2.4), sw = ftsSide(h, 0.9)[1], out = h.far ? K.W - x - R : x - R;
    ftsCarved(K, K.dx - 1.3, K.dx + 1.3, K.top + 0.5, t - 0.55, K.n0);
    if (out > 3.2 && sw > 3.4) ftsFins(K, h.far ? K.W - 1.9 - 0.8 : 1.9 + 0.8, h.z + 0.38, 1.4, K.y0 + 1.1, low + 1.6, ink, { w: 0.4, gap: 0.8 }); else ftsFins(K, K.dx, K.n0 + 0.2, Math.min(2.2, R * 0.7), t + 0.02, T + 1, ink, { gap: 0.8 });
    return [x, T + 1.2 + R * 0.28, z];
  },
  // A tower in three rounded steps at the far end, its fins up its front, and a low hall beside it.
  (h) => {
    const { K, H, c, ink } = h, w = ftsMid(Math.min(K.W * 0.36, h.room - 2.1), 2.5, 5.4), x0 = h.far ? K.W - 0.15 - w : 0.15, x1 = x0 + w, x = (x0 + x1) / 2, z = K.n0 + 0.2, d = Math.min(w + 0.6, K.D - 0.6);
    ftsBody(h, h.far ? 0.15 : x, h.far ? x : K.W - 0.15, h.far ? 1.8 : 0, h.far ? 0 : 1.8); let t = K.y0;
    [H + 1.2, H + 2.5, H + 3.6].forEach((T, i) => { const q = 0.5 * i * Math.min(1, w / 4); t = ftsBlock(K, x0 + q, x1 - q, z + q, z + d - q, i ? t - 0.02 : K.y0, T, c, { r: [0.9 - 0.2 * i, 0.9 - 0.2 * i, 0, 0], foot: i ? 0 : 0.45, n: 3, cap: ink }); });
    ftsFins(K, x, z - 0.16, 1.2, K.y0 + 1, H + 2.9, ink, { gap: w * 0.23, w: Math.min(0.42, w * 0.1), mid: 1.3 });
    const T = ftsPortal(h, K.y0 + (h.F > 1 ? 5.4 : 4.9)); ftsCarved(K, K.dx - 1.35, K.dx + 1.35, K.top + 0.5, T - 0.7, K.n0); return [x, t, z + d / 2];
  },
  // A porch of tall round columns under a deep beam, between the door's block and a rounded end.
  (h) => {
    const { K, H, c, ink } = h, back = K.n0 + 2.1, a = h.far ? h.p1 - 0.3 : 0.15, e = h.far ? K.W - 0.15 : h.p0 + 0.3, yc = K.y0 + (h.F > 1 ? 6.4 : 3.2), w = e - a, n = ftsMid(Math.round(w / 1.9), 2, 7), r = 0.9;
    const wall = ftRect(a, e, back, K.n1 - 0.2); ftGlassWall(K, wall, K.y0, yc, c, 1); ftHides(K, a + 0.2, e - 0.2, back + 0.3, K.n1 - 0.5, K.y0, H);
    ftUnder(K, ftRound(a, e, K.n0 + 0.2, back + 0.1, [h.far ? 0 : r, h.far ? r : 0, 0, 0], 3), yc, shade(ink, 0.8));
    const top = ftsBlock(K, a, e, K.n0 + 0.2, K.n1, yc, H + 0.3, c, { r: [h.far ? 0 : r, h.far ? r : 0, 0, 0], n: 4, glass: h.F > 2 ? [yc + 0.4, H - 0.3, 1] : undefined, cap: ink });
    for (let i = 0; i < n; i++) { const x = h.far ? e - 0.75 - i * (w - 0.9) / n : a + 0.75 + i * (w - 0.9) / n; K.s.tubeSeg(x, (K.y0 + yc) / 2, K.n0 + 0.75, 0.27, yc - K.y0, ink, 10); }
    ftBox(K, a + 0.05, e - 0.05, K.n0 + 0.15, back, K.y0 - 0.05, K.y0 + 0.14, shade(ink, 0.86));
    if (h.far ? h.p0 > 0.9 : K.W - h.p1 > 0.9) ftsBody(h, h.far ? 0.15 : h.p1 - 0.3, h.far ? h.p0 + 0.3 : K.W - 0.15, h.far ? 1.4 : 0, h.far ? 0 : 1.4, H - 0.6);
    const T = ftsPortal(h, H + 2, c, 0.35, 3), x = (h.p0 + h.p1) / 2; ftsCarved(K, x - 1.35, x + 1.35, K.top + 0.5, K.top + 2, K.n0);
    ftsFins(K, x, K.n0 - 0.25, 1.5, K.top + 2.4, T + 0.6, ink, { gap: 0.95 }); return [x, top > T ? top : T, K.n0 + 2.2];
  },
  // A long hall whose end is a great curve under projecting ledges, with the fins where the curve begins.
  (h) => {
    const { K, H, ink } = h, r = ftsMid(Math.min(K.D * 0.62, h.room - 2.2), 1.6, 7.5), z = h.z, x0 = 0.15, x1 = K.W - 0.15, R: FtsCorners = [h.far ? 0.8 : r, h.far ? r : 0.8, 0, 0];
    ftHides(K, x0 + r * 0.6, x1 - r * 0.6, z + r * 0.5, K.n1 - 0.4, K.y0, H - 0.1); const t = ftsBlock(K, x0, x1, z, K.n1, K.y0, H, h.c, { r: R, foot: 0.45, glass: h.glass, n: 7, cap: ink });
    for (let i = 0; i < h.F; i++) { const y = h.glass[0] + (i + 1) * (h.glass[1] - h.glass[0]) / h.F - 0.72, p = ftRound(x0 - 0.12, x1 + 0.12, z - 0.3, K.n1 + 0.05, [h.far ? 0.9 : r + 0.2, h.far ? r + 0.2 : 0.9, 0, 0], 7); ftSlab(K, p, y, y + 0.14, ink); }
    if (h.F > 1 || K.M(1) < 0.6) { const w = K.W * 0.42, a = h.far ? x1 - w - 1.1 : x0 + 1.1; ftsBlock(K, a, a + w, z + 1.4, K.n1 - 0.7, t, t + 2.3, h.c, { r: [1.6, 1.6, 0, 0], n: 4, glass: [t + 0.05, t + 2.1, 1], cap: ink }); }
    const T = ftsPortal(h, H + 1.1), x = h.far ? h.p1 + 0.5 : h.p0 - 0.5; ftsCarved(K, K.dx - 1.35, K.dx + 1.35, K.top + 0.5, Math.min(T - 0.6, K.top + 2.7), K.n0);
    ftsFins(K, x + (h.far ? 0.75 : -0.75), K.n0 + 0.02, 1.7, K.y0 + 0.02, T + 1.3, ink, { gap: 0.72, w: 0.3, mid: 0.9 }); return [K.dx, T, K.n0 + 1.8];
  },
  // Three free blades set edge on to the street at the far end, each lower than the last, before a plain rounded hall with portholes.
  (h) => {
    const { K, H, c, ink } = h, far = h.far, X = (t: number) => (far ? K.W - 0.3 - t : 0.3 + t), n = 3, gap = ftsMid(h.room * 0.13, 0.7, 1.2), w = gap * 2 + 0.7, tall = h.F > 1 ? 4.2 : 3.4;
    ftsBody(h, far ? 0.15 : 0.5, far ? K.W - 0.5 : K.W - 0.15, far ? 2.6 : 0.5, far ? 0.5 : 2.6, H, h.z, h.F > 1 || K.W < 14);
    for (let i = 0; i < n; i++) { const x = X(0.25 + i * gap); ftBox(K, x - 0.16, x + 0.16, K.n0, K.n0 + 3.4 - i * 0.3, K.y0, H + tall - i * 1.1, ink); }
    for (const y of [H + 0.7, H + 1.3]) ftBox(K, Math.min(X(0.25), X(0.25 + 2 * gap)), Math.max(X(0.25), X(0.25 + 2 * gap)), K.n0 + 0.7, K.n0 + 1.3, y, y + 0.2, c, true);
    const T = ftsPortal(h, K.y0 + (h.F > 1 ? 5.2 : 4.8)), a = far ? h.p1 : w + 0.5, e = far ? K.W - w - 0.5 : h.p0, m = (a + e) / 2, q = Math.min(2.4, (e - a) / 2 - 0.45);
    if (q > 1.1) ftsCarved(K, m - q, m + q, K.y0 + 1.3, K.y0 + 3.6, h.z); else ftsCarved(K, K.dx - 1.35, K.dx + 1.35, K.top + 0.5, T - 0.7, K.n0);
    if (h.F < 2 && K.W >= 14) for (let i = 0; i < 4; i++) { const x = far ? h.p0 - 0.9 - i * 1.5 : h.p1 + 0.9 + i * 1.5; if (x > 2.7 && x < K.W - 2.7) ftsPort(K, x, K.y0 + 2.1, h.z, 0.45, ink); }
    return [K.dx, Math.max(T, H + 0.2), K.n0 + 2.2];
  },
  // A stepped front: three broad steps up to the middle, with the panel at the top and tall windows between the fins.
  (h) => {
    const { K, H, c, ink } = h, W = K.W, x = ftsMid(K.dx, W * 0.42, W * 0.58), hw = ftsMid(W * 0.17, 1.95, 3.6), near = Math.abs(K.dx - x) < hw + 1.5, top = h.F > 1 ? H + 0.6 : H + 1.6;
    ftsBody(h, 0.15, W - 0.15, 1.5, 1.5, H - 0.4, h.z + 0.35); ftsBlock(K, Math.max(0.5, x - hw * 1.9), Math.min(W - 0.5, x + hw * 1.9), h.z - 0.1, K.n1 - 1.5, K.y0, H + (h.F > 1 ? 0.3 : 0.7), c, { r: [0.7, 0.7, 0, 0], foot: 0.45, n: 3 });
    const t = ftsBlock(K, x - hw, x + hw, K.n0 + 0.14, K.n1 - 3, K.y0, top + 1.4, c, { r: [0.5, 0.5, 0, 0], foot: 0.45, n: 3, cap: ink }), z = K.n0 + 0.14, v = Math.min(1.7, hw - 0.3), y0 = near ? K.y0 + 4.1 : K.y0 + 0.9;
    ftsPortal(h, K.y0 + 3.6, ink, 0.3, 2); const y1 = top + 1.1, hi = h.F > 1 ? 2.3 : 1.7; ftsCarved(K, x - v, x + v, y1 - hi, y1 - 0.1, z);
    if (y1 - hi - y0 > 1.6) for (const i of [-1.5, -0.5, 0.5, 1.5]) ftsSlot(K, x + i * v * 0.56, v * 0.4, y0, y1 - hi - 0.5, z, c);
    if (y1 - hi - y0 > 1.6) ftsFins(K, x, z - 0.26, 0.5, y0 - 0.1, y1 - hi - 0.35, ink, { gap: v * 0.56, w: 0.26, mid: 0 }); else ftsFins(K, x, z + 0.3, 1.6, t - 0.02, t + 0.7, ink, { gap: v * 0.6, w: 0.4, mid: 0.7 });
    return [x, t, K.n0 + 2.8];
  },
  // A great arch over the door, a sun in its head, and a barrel roof running back from it.
  (h) => {
    const { K, c, ink } = h, R = ftsMid(K.W * 0.3, 2.7, 4.6), x = ftsMid(K.dx, R + 0.2, K.W - R - 0.2), y = K.y0 + 3.05 + (h.F - 1) * 2.6, z = K.n0, n = 12, back = K.n1 - 0.3, P = (i: number, q: number): FrPt => [x + Math.cos(Math.PI * i / n) * q, y + Math.sin(Math.PI * i / n) * q];
    const low = h.F > 1 ? h.H - 3.4 : h.H - 0.7; h.glass = [h.glass[0], low - 0.3, Math.max(1, h.F - 1)]; ftsBody(h, 0.15, K.W - 0.15, 1.5, 1.5, low, h.z + 0.4);
    ftWalls(K, ftRect(x - R, x + R, z, back), K.y0, y, c); ftHides(K, x - R + 0.1, x + R - 0.1, z + 0.3, back - 0.2, K.y0, y);
    for (let i = 0; i < n; i++) { const [ax, ay] = P(i, R), [bx, by] = P(i + 1, R); ftFace(K, [ax, ay, z], [bx, by, z], [bx, by, back], [ax, ay, back], [ax + bx - 2 * x, ay + by - 2 * y, 0], lerpColor(c, K.b.trim, 0.55)); K.s.tri(x, y, back, ax, ay, back, bx, by, back, c, [0, 0, 1]); ftsFlat(K, z, ink, [P(i, R), P(i + 1, R), P(i + 1, R * 0.87), P(i, R * 0.87)]); }
    ftsFlat(K, z, shade(c, 0.66), Array.from({ length: n + 1 }, (_, i) => P(i, R * 0.87))); const m = 9, r0 = R * 0.3;
    for (let i = 0; i < m; i++) { const a = n * (i + 0.5) / m, q = n / m * 0.27; ftsFlat(K, z - 0.05, ink, [P(a - q, r0 * 1.25), P(a + q, r0 * 1.25), P(a + q, R * 0.8), P(a - q, R * 0.8)]); }
    ftsFlat(K, z - 0.05, ink, [0, 2, 4, 6, 8, 10, 12].map((i) => P(i, r0))); ftBox(K, x - R - 0.02, x + R + 0.02, z - 0.1, z + 0.1, y - 0.24, y, ink, true);
    if (h.F > 1) for (const i of [-2, -1, 0, 1, 2]) ftsSlot(K, x + i * R * 0.36, R * 0.22, K.top + 0.7, y - 0.6, z, c);
    ftsFins(K, x, z + 0.25, 2.6, y + R * 0.8, y + R + 0.75, ink, { gap: 0.8, w: 0.3, mid: 0.9 }); return [x, y + R - 0.05, z + 3.6];
  },
];
const ftsNation: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), F = b.floors, H = K.y0 + (F > 1 ? F * 3.4 + 0.6 : 4.3), hp = 1.75 + 0.5 * K.M(2), p0 = ftsMid(K.dx - hp, 0.12, K.W - 3), p1 = Math.min(K.W - 0.12, K.dx + hp), ink = lerpColor(b.trim, 0xfff6e2, 0.5);
  const h: FtsHall = { K, F, H, z: K.n0 + 0.5, p0, p1, c: b.wall, ink, far: K.far, room: K.far ? K.W - K.dx : K.dx, glass: [K.y0 + 0.55, H - 0.2, F] };
  ftFoot(b, 0.15, K.W - 0.15, h.z, K.n1, H);
  const [x, y, z] = FTS_HALLS[K.Mi(0, FTS_HALLS.length)](h), way = x > K.W / 2 ? -1 : 1;
  ftFlag(K, x, y - 0.1, z, 3.3, ftNation(b), way, false, 1.35);
  // (A crack in a wall was filled and painted, and shows as a paler seam up one side of the door.)
  if (K.M(60) < 0.25) ftFine(K, () => { const q = K.dx + (K.M(61) < 0.5 ? 1.5 : -1.5); if (q > p0 + 0.4 && q < p1 - 0.4) for (let i = 0; i < 4; i++) { const t = i % 2 ? 0.1 : -0.1, y0 = K.y0 + 0.5 + i * 0.55; ftsFlat(K, K.n0 - 0.012, lerpColor(b.wall, b.trim, 0.15), [[q + t, y0], [q + t + 0.1, y0], [q - t + 0.1, y0 + 0.55], [q - t, y0 + 0.55]]); } });
  // (Another hall has sunk, and its steps were cut down: a worn block is left on each side of the door, the two no longer level.)
  if (K.M(62) < 0.25) for (const i of [-1, 1]) if (Math.abs(K.dx + i * 1.75 - K.W / 2) < K.W / 2 - 0.35) ftBox(K, K.dx + i * 1.75 - 0.3, K.dx + i * 1.75 + 0.3, K.n0 - 0.3, K.n0 + 0.02, K.y0, K.y0 + (i < 0 ? 0.3 : 0.21), shade(ink, 0.84));
  ftEnd(K, { wood: ink });
};

// ---- shops of the first fair ---------------------------------------------------------------------------------------
// The points of a quarter circle about (cx, cz), from angle a0 to a1, wound so that a wall along them faces out.
const ftsArc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): FrPt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
// Glass brick along a line of points: pale by day and lit in its own colour after dark, with its courses.
function ftsBricks(K: FtKit, p: readonly FrPt[], y0: number, y1: number) {
  for (let i = 0; i < p.length - 1; i++) K.s.wall(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], y0, y1, i % 2 ? FTS_BRICK : shade(FTS_BRICK, 0.95), FT_GLOW, 0, 0, 0, 0);
  ftFine(K, () => { const n = Math.round((y1 - y0) / 0.6); for (let j = 1; j < n; j++) { const y = y0 + (y1 - y0) * j / n; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], l = Math.hypot(bx - ax, bz - az), ox = -(bz - az) / l * 0.015, oz = (bx - ax) / l * 0.015; K.s.wall(ax + ox, az + oz, bx + ox, bz + oz, y - 0.025, y + 0.025, shade(FTS_BRICK, 0.72), -1, 0, 0, 0, 0); } } });
}
// Three stripes round an outline, from y up.
const ftsStripes = (K: FtKit, grow: (e: number) => FrPt[], y: number, c: number, gap = 0.32) => { for (const i of [0, 1, 2]) ftWalls(K, grow(0.04), y + i * gap, y + i * gap + 0.15, c); };
const ftsLiner: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), kind = K.Mi(0, 4), c = b.wall, ink = lerpColor(b.trim, 0xfff6e2, 0.5), F = b.floors, x0 = 0.12, x1 = K.W - 0.12, z1 = K.n1, g = K.y0 + 3.15, y1 = K.y0 + 5.4, top = F > 1 ? y1 + 2.9 : y1, line = b.accent;
  const at = K.ends[0] === "street" ? 0 : K.ends[1] === "street" ? 1 : K.far, room = (at ? K.W - K.dx : K.dx) - 1.55, R = ftsMid(Math.min(K.D * 0.5, K.W * 0.27, room), 0.3, 4.4), q = kind === 2 ? ftsMid(Math.min(K.dx, K.W - K.dx) - 1.55, 0.3, 1.8) : 0.25;
  const grow = (e: number) => ftRound(x0 - e, x1 + e, K.n0 - e, z1 + e, [(at || kind === 2 ? q : R) + e, (at && kind !== 2 ? R : q) + e, 0, 0], 6), p = grow(0), cx = at ? x1 - R : x0 + R, cz = K.n0 + R;
  const curve = (o: number) => (at ? ftsArc(cx, cz, R + o, 0, -Math.PI / 2, 6) : ftsArc(cx, cz, R + o, -Math.PI / 2, -Math.PI, 6));
  ftFoot(b, x0, x1, K.n0, z1, K.y0 + 4.35); ftHides(K, x0 + (at ? 0.3 : R), x1 - (at ? R : 0.3), K.n0 + 0.5, z1 - 0.3, K.y0, y1);
  ftWalls(K, p, K.y0, K.y0 + 0.4, shade(c, 0.72)); ftGlassWall(K, p, K.y0 + 0.4, g, c); ftWalls(K, p, g, y1, c); if (F > 1) { ftRibbon(K, p, y1, top - 0.35, c); ftWalls(K, p, top - 0.35, top, c); } ftSlab(K, grow(0.06), top, top + 0.24, ink);
  ftsStripes(K, grow, K.y0 + 4.42, line);
  if (kind === 0) { if (R > 1) ftsBricks(K, curve(0.05), K.y0 + 0.4, top - 0.3); }
  else if (kind === 1) {   // a drum of glass brick stands up out of the corner, under a flat cap on rings
    const r = Math.max(1.5, R * 0.8), dx = at ? x1 - r - 0.3 : x0 + r + 0.3, dz = K.n0 + r + 0.3, T = top + 1.9, d = frCircle(dx, dz, r, 14); if (R > 1.2) ftsBricks(K, curve(0.05), K.y0 + 0.4, g); ftWalls(K, d, top, top + 0.5, c); ftsBricks(K, [...d, d[0]], top + 0.5, T); for (const i of [0, 1, 2]) ftSlab(K, frCircle(dx, dz, r + 0.3 - i * 0.55, 14), T + i * 0.3, T + (i + 1) * 0.3, i === 1 ? line : ink);
  } else if (kind === 2) {   // a stepped name fin over the door, with glass brick up its middle
    const m = ftsMid(K.dx, 1.6, K.W - 1.6); for (const [w, h, z] of [[1.4, 1.2, 0.02], [0.95, 2.2, -0.12], [0.5, 3.1, -0.24]] as const) ftBox(K, m - w, m + w, K.n0 + z - 0.07, K.n0 + 1.2 - z, K.y0 + 4.4, top + h, w > 1 ? c : w > 0.6 ? ink : c, true); ftsBricks(K, [[m + 0.28, K.n0 - 0.32], [m - 0.28, K.n0 - 0.32]], K.y0 + 4.7, top + 2.8);
  } else {   // a ship: a rounded deckhouse with portholes, a rail round the deck, and a funnel in three stripes
    const w = K.W * 0.5, a = at ? x1 - w - 0.9 : x0 + 0.9, r = Math.min(2.2, w * 0.3), h = ftRound(a, a + w, K.n0 + 1.2, z1 - 1.2, [at ? 0.3 : r, at ? r : 0.3, 0, 0], 5), t = top + 0.24, fx = a + w * (at ? 0.35 : 0.65), fz = K.n0 + K.D * 0.5;
    ftWalls(K, h, t, t + 2.3, ink); ftSlab(K, h, t + 2.3, t + 2.5, line); for (let i = 0; i < 4; i++) { const x = a + (at ? 0.9 : r + 0.5) + i * (w - r - 1.4) / 3; ftsPort(K, x, t + 1.3, K.n0 + 1.2, 0.36, line); }
    s.lathe("ftsFunnel", [[1, 0], [0.9, 0.96], [0.72, 1], [0, 1]], fx, t + 2.5, fz, 0.95, 2.2, c, 10); for (const i of [0, 1, 2]) s.tubeSeg(fx, t + 3.3 + i * 0.42, fz, 0.97, 0.2, ink, 10);
    ftFine(K, () => { const e = grow(-0.15); for (const y of [t + 0.45, t + 0.9]) for (let i = 1; i < e.length - 1; i++) { const [ax, az] = e[i], [bx, bz] = e[i + 1]; ftFace(K, [ax, y, az], [bx, y, bz], [bx, y + 0.06, bz], [ax, y + 0.06, az], [-(bz - az), 0, bx - ax], ink, true); } });
  }
  ftEnd(K, { wood: ink });
};

// ---- folded roofs ----------------------------------------------------------------------------------------------------
// The glass of a shop from the pavement up, the flat band over it that carries the sign, and a storey of ribbon windows for each floor more. It returns the top.
function ftsShop(K: FtKit, x0: number, x1: number, z1: number, band: number): number {
  const p = ftRect(x0, x1, K.n0, z1), F = K.b.floors, y = K.y0 + 4.35, top = y + (F - 1) * 3.2;
  ftFoot(K.b, x0, x1, K.n0, z1, y); ftHides(K, x0 + 0.3, x1 - 0.3, K.n0 + 0.5, z1 - 0.3, K.y0, top - 0.1);
  ftGlassWall(K, p, K.y0, K.y0 + 3.2, K.b.wall, K.Mi(91, 4)); ftWalls(K, p, K.y0 + 3.2, y, band); ftJoints(K, x0, x1, K.y0 + 3.2, y, K.n0, band, 2.4, 9); if (F > 1) ftRibbon(K, p, y, top, K.b.wall, F - 1); return top;
}
// A roof folded like paper: one sheet between each two of its lines, a line running from (x, front height) at zf to its back height at zb, over glass that fills the
// space above `foot` at the front wall and the back wall z1.
interface FtsCrease { x: number; y: number; zf: number; yb?: number }
function ftsFolds(K: FtKit, L: readonly FtsCrease[], foot: number, z1: number, c: number, edge: number) {
  const zb = z1 + 0.25, th = 0.24, at = (p: FtsCrease, z: number) => p.y + ((p.yb ?? p.y) - p.y) * (z - p.zf) / (zb - p.zf), G = FACADE.CURTAIN + FACADE_PALE_GLASS;
  for (let i = 0; i < L.length - 1; i++) {
    const p = L[i], q = L[i + 1], pb = p.yb ?? p.y, qb = q.yb ?? q.y, tone = i % 2 ? c : shade(c, 0.9);
    ftFace(K, [p.x, p.y + th, p.zf], [q.x, q.y + th, q.zf], [q.x, qb + th, zb], [p.x, pb + th, zb], [0, 1, 0], tone); ftFace(K, [p.x, p.y, p.zf], [q.x, q.y, q.zf], [q.x, qb, zb], [p.x, pb, zb], [0, -1, 0], shade(c, 0.72));
    ftFace(K, [p.x, p.y, p.zf], [q.x, q.y, q.zf], [q.x, q.y + th, q.zf], [p.x, p.y + th, p.zf], [0, 0, -1], edge); ftFace(K, [p.x, pb, zb], [q.x, qb, zb], [q.x, qb + th, zb], [p.x, pb + th, zb], [0, 0, 1], edge);
    const w = (q.x - p.x) / 3, f = K.n0 + 0.04, b = z1 - 0.04, hi = Math.max(at(p, f), at(q, f)) - foot; if (hi < 0.1) continue;
    K.s.quad([q.x, foot, f], [p.x, foot, f], [p.x, at(p, f) + 0.02, f], [q.x, at(q, f) + 0.02, f], 0xffffff, G, w, 1); K.s.quad([p.x, foot, b], [q.x, foot, b], [q.x, at(q, b) + 0.02, b], [p.x, at(p, b) + 0.02, b], 0xffffff, G, w, 1);
  }
  for (const [p, d] of [[L[0], -1], [L[L.length - 1], 1]] as const) if (p.y > foot - 1) { ftFace(K, [p.x, p.y, p.zf], [p.x, p.yb ?? p.y, zb], [p.x, (p.yb ?? p.y) + th, zb], [p.x, p.y + th, p.zf], [d, 0, 0], edge); const x = p.x - d * 0.3, a = at(p, K.n0), e = at(p, z1); if (Math.max(a, e) > foot + 0.05) ftFace(K, [x, foot, K.n0 + 0.04], [x, foot, z1 - 0.04], [x, e + 0.1, z1 - 0.04], [x, a + 0.1, K.n0 + 0.04], [d, 0, 0], K.b.wall); }
}
const ftsFold: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), kind = K.Mi(0, 5), W = K.W, c = b.wall, x0 = 0.1, x1 = W - 0.1, legs = kind === 2, lean = W * 0.1 + 0.5, z1 = K.n1 - 0.3, inn = legs ? Math.min(1.1, K.dx - 1.5, W - K.dx - 1.5) : 0.35;
  const top = ftsShop(K, inn, W - inn, z1, kind === 3 ? b.accent : FR.white), n = ftsMid(Math.round(W / (kind === 0 ? 3.1 : 4.4)), 2, 7), fold: FtsCrease[] = [], w = (x1 - x0) / n, y = top + 0.12;
  if (kind === 0) for (let i = 0; i <= 2 * n; i++) fold.push({ x: x0 + i * w / 2, y: y + (i % 2 ? 1.5 : 0), zf: i % 2 ? -0.75 : -0.2 });   // even pleats, their ridges pointing at the street
  else if (kind === 1) for (let i = 0; i <= 2 * n; i++) fold.push({ x: x0 + i * w / 2, y: y + (i % 2 ? 2.9 : 0), yb: y + (i % 2 ? 0.7 : 0.3), zf: i % 2 ? -0.75 : 0.05 });   // pleats that open like a fan towards the street
  else if (legs) { const m = Math.max(1, n - 1), v = (W - 2 * lean) / m; fold.push({ x: x0, y: K.y0, zf: 0.12 }); for (let i = 0; i <= 2 * m; i++) fold.push({ x: lean + i * v / 2, y: y + (i % 2 ? 0 : 2.2), zf: i % 2 ? 0 : -0.7 }); fold.push({ x: x1, y: K.y0, zf: 0.12 }); }   // the end sheets come down to the ground
  else if (kind === 3) for (let i = 0; i <= n; i++) { const x = x0 + i * w, up = { x: x + (K.far ? 0.12 : -0.12) * w, y: y + 2, zf: -0.7 }, lo = { x, y, zf: -0.3 }; if (i === 0) fold.push(...(K.far ? [lo, up] : [lo])); else if (i === n) fold.push(...(K.far ? [lo] : [up, lo])); else fold.push(...(K.far ? [lo, up] : [up, lo])); }   // sails that all lean one way
  else { const m = K.dx / W; for (let i = 0; i <= 2 * n; i++) { const t = i / (2 * n), k = 1 - Math.abs(t - m) / Math.max(m, 1 - m); fold.push({ x: x0 + i * w / 2, y: y + (i % 2 ? 0.7 + 2.9 * k : 0.1 + 0.7 * k), yb: y + (i % 2 ? 0.9 : 0.1), zf: i % 2 ? -0.75 : -0.1 }); } }   // peaks that climb to the one over the door
  ftSlab(K, ftRect(inn + 0.02, W - inn - 0.02, K.n0 + 0.02, z1 - 0.02), top - 0.06, top, shade(c, 0.8)); ftsFolds(K, fold, top, z1, FR.white, b.accent); ftEnd(K, { wood: FR.steel });
};

// ---- saucers ---------------------------------------------------------------------------------------------------------
const FTS_BOWL = [[0, 0], [0.42, 0], [0.8, 0.42], [1, 1]] as const, FTS_LID = [[1, 0], [0.72, 0.42], [0.36, 0.72], [0.3, 1], [0, 1]] as const, FTS_CONE = [[1, 0], [0.5, 0.34], [0.16, 0.7], [0, 1]] as const, FTS_BUBBLE = [[1, 0], [0.94, 0.38], [0.72, 0.72], [0.4, 0.93], [0, 1]] as const;
// A diner in a flying saucer about (x, z), its floor at y: a bowl, a lit rim, a ring of windows and a lid by its `kind`. It returns its top.
function ftsDish(K: FtKit, x: number, y: number, z: number, R: number, kind: number): number {
  const { s, b } = K, rim = y + R * 0.27, e = rim + 0.34, w = R * 0.76, seg = R > 3 ? 16 : 12, wh = kind === 2 ? 0.5 : 1.45; s.lathe("ftsBowl", FTS_BOWL, x, y, z, R, R * 0.27, b.wall, seg);
  ftGlow(K, FT_GLOW, () => s.tubeSeg(x, rim + 0.17, z, R, 0.34, b.accent, seg, 0, 0, 0)); s.lathe("ftsShelf", [[1, 0], [0.76, 1], [0, 1]], x, e, z, R, 0.25, FR.white, seg);
  ftGlassWall(K, frCircle(x, z, w, seg), e + 0.2, e + 0.25 + wh, FR.white); const t = e + 0.25 + wh;
  if (kind === 2) { s.lathe("ftsShelf2", [[0.94, 0], [1, 0.5], [0.94, 1], [0, 1]], x, t - 0.02, z, w * 1.08, 0.22, FR.white, seg); s.lathe("ftsBubble", FTS_BUBBLE, x, t + 0.2, z, w * 0.82, w * 0.62, 0x8cc4d8, 12); return t + 0.2 + w * 0.62; }
  s.lathe("ftsBrim", [[0.86, 0], [1, 0.6], [1, 1]], x, t - 0.12, z, w * 1.16, 0.2, FR.white, seg); const h = kind === 1 ? R * 0.62 : R * 0.34; if (kind === 1) s.lathe("ftsCone", FTS_CONE, x, t + 0.08, z, w * 1.16, h, b.wall, seg); else s.lathe("ftsLid", FTS_LID, x, t + 0.08, z, w * 1.16, h, b.wall, seg); return t + 0.08 + h;
}
const ftsDiner: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), kind = K.Mi(0, 4), W = K.W, two = kind === 3 && W > 15, R = ftsMid(Math.min(W * (two ? 0.27 : 0.37), (K.n1 + 0.7) / 2), 3.4, 5.8), x = ftsMid(K.dx, R + 0.15, W - R - 0.15), z = R - 0.7, S = K.y0 + 3.1, way = x > W / 2 ? -1 : 1, end = way > 0 ? W - 0.3 : 0.3;
  const hw = Math.min(2.7, R * 0.62), l0 = Math.max(0.15, Math.min(K.dx - 1.5, x - hw)), l1 = Math.min(W - 0.15, Math.max(K.dx + 1.5, x + hw)), lob = ftRect(l0, l1, K.n0, z + R * 0.4);
  // (A glass room under the saucer holds the door, and the flat board over it takes the sign.)
  ftFoot(b, l0, l1, K.n0, z + R * 0.4, S + 0.95); ftGlassWall(K, lob, K.y0, S, FR.white); ftHides(K, l0 + 0.3, l1 - 0.3, K.n0 + 0.4, z + R * 0.3, K.y0, S); ftBox(K, l0 - 0.02, l1 + 0.02, K.n0 - 0.02, z + R * 0.4 + 0.05, S - 0.02, S + 0.9, FR.white, true);
  const legs = (cx: number, cz: number, q: number, y: number) => { for (const a of [0.5, 1.08, 1.92]) { const u = Math.cos(a * Math.PI), v = Math.sin(a * Math.PI), r0 = q - 0.34, r1 = q * 0.74, X = cx + u * (r0 + r1) / 2, Z = cz + v * (r0 + r1) / 2, L = Math.hypot(r0 - r1, y - K.y0), t = Math.asin((r0 - r1) / L); if (cz + v * r0 < 0.3) continue; s.tubeSeg(X, (K.y0 + y) / 2, Z, 0.17, L, FR.white, 8, -v * t, u * t); s.cyl(cx + u * r0, K.y0 + 0.06, cz + v * r0, 0.4, 0.12, FR.steel, 10); } };
  const T = ftsDish(K, x, S + 0.5, z, R, kind === 3 ? 0 : kind); legs(x, z, R, S + 0.5 + R * 0.1);
  if (kind === 0 || kind === 1) { s.tubeSeg(x, T + 1, z, 0.07, 2.2, FR.steel, 6); s.ico(x, T + 2.2, z, 0.3, b.accent); }
  // A ramp comes down from the saucer's floor to the far end of the lot, or a smaller saucer stands there.
  const a = x + way * R * 0.62, run = Math.abs(end - a);
  if (two) { const r = ftsMid((way > 0 ? W - x - R : x - R) / 2 - 0.1, 1.7, R * 0.72), cx = end - way * (r - 0.1), cz = Math.max(z + 0.8, r + 0.6), y = K.y0 + 1.9; ftsDish(K, cx, y, cz, r, 2); ftWalls(K, frCircle(cx, cz, r * 0.4, 10), K.y0, y + 0.05, FR.white); ftBox(K, Math.min(x + way * R * 0.6, cx - way * r * 0.6), Math.max(x + way * R * 0.6, cx - way * r * 0.6), cz - 0.8, cz + 0.8, S + 0.2, S + 0.4, FR.white, true); }
  else if (run > 3) {
    const y1 = S + 0.55, z0 = z - 0.2, z2 = z + 1.5;
    ftFace(K, [a, y1, z0], [end, K.y0 + 0.05, z0], [end, K.y0 + 0.05, z2], [a, y1, z2], [0, 1, 0], FR.offWhite); ftFace(K, [a, y1 - 0.3, z0], [end, K.y0, z0], [end, K.y0, z2], [a, y1 - 0.3, z2], [0, -1, 0], FR.grey);
    for (const [q, d] of [[z0, -1], [z2, 1]] as const) ftFace(K, [a, y1 - 0.3, q], [end, K.y0, q], [end, K.y0 + 0.75, q], [a, y1 + 0.65, q], [0, 0, d], b.accent, true);
  }
  ftEnd(K, { wood: FR.steel });
};

// ---- vaults ----------------------------------------------------------------------------------------------------------
// A thin shell over a run of points [x, y] from left to right, from z0 back to z1. Glass fills it down to `foot` at the front and the back, behind an edge of colour `edge`.
function ftsShell(K: FtKit, p: readonly FrPt[], z0: number, z1: number, foot: number, c: number, edge: number, front: number, cover = 0) {
  const th = 0.2, G = FACADE.CURTAIN + FACADE_PALE_GLASS;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, ay] = p[i], [bx, by] = p[i + 1], up = [ay - by, bx - ax, 0] as const; ftFace(K, [ax, ay + th, z0], [bx, by + th, z0], [bx, by + th, z1], [ax, ay + th, z1], up, c); ftFace(K, [ax, ay, z0], [bx, by, z0], [bx, by + th, z0], [ax, ay + th, z0], [0, 0, -1], edge);
    if (cover) ftFace(K, [ax, ay, z0], [bx, by, z0], [bx, by, z0 + cover], [ax, ay, z0 + cover], [-up[0], -up[1], 0], shade(c, 0.75));
    const f = z0 + cover + 0.05; if (front) K.s.quad([bx, foot, f], [ax, foot, f], [ax, ay + 0.05, f], [bx, by + 0.05, f], front, front === 0xffffff ? G : -1, (bx - ax) / 3, 1);
    K.s.quad([ax, foot, z1], [bx, foot, z1], [bx, by + th, z1], [ax, ay + th, z1], shade(c, 0.94), -1);
  }
}
const ftsBow = (x0: number, x1: number, y: number, h: number, n = 6, skew = 0): FrPt[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [(x0 + x1) / 2 + Math.cos(a) * (x1 - x0) / 2 + skew * Math.sin(a) * (x1 - x0) / 2, y + Math.sin(a) * h]; });
const ftsWorks: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), kind = K.Mi(0, 5), W = K.W, x0 = 0.12, x1 = W - 0.12, F = b.floors, y = K.y0 + 4.35, top = y + (F - 1) * 3.4, c = b.wall, z1 = K.n1, p = ftRect(x0, x1, K.n0, z1), n = ftsMid(Math.round(W / 3.6), 2, 8), w = (x1 - x0) / n;
  // (Ribbon windows run round each storey, and a plain band over the ground floor takes the firm's name.)
  ftFoot(b, x0, x1, K.n0, z1, y); ftHides(K, x0 + 0.3, x1 - 0.3, K.n0 + 0.4, z1 - 0.3, K.y0, top - 0.1); ftRibbon(K, p, K.y0, K.y0 + 3.3, c, 1, 1); ftWalls(K, p, K.y0 + 3.3, y, c); if (F > 1) ftRibbon(K, p, y, top, c, F - 1, 1); ftSlab(K, p, top, top + 0.1, shade(c, 0.86)); const t = top + 0.1;
  if (kind === 0) for (let i = 0; i < n; i++) ftsShell(K, ftsBow(x0 + i * w, x0 + (i + 1) * w, t, w * 0.42), K.n0 - 0.02, z1 + 0.02, t, FR.white, b.accent, 0xffffff);   // one row of barrels, end on to the street
  else if (kind === 1) for (let i = 0; i < n; i++) { const hi = i % 2 === (n % 2 ? 1 : 0), u = hi ? 1.5 : 0; if (hi) ftBox(K, x0 + i * w + 0.02, x0 + (i + 1) * w - 0.02, K.n0 + 0.03, z1 - 0.03, t, t + u, c); ftsShell(K, ftsBow(x0 + i * w, x0 + (i + 1) * w, t + u, w * 0.42), K.n0 - (hi ? 0.3 : 0.02), z1 + 0.02, t + u, FR.white, b.accent, 0xffffff, hi ? 0.33 : 0); }   // high and low barrels in turn
  else if (kind === 2) {   // barrels along the street, each row higher than the one before it
    ftBox(K, x0 - 0.02, x1 + 0.02, K.n0 - 0.05, K.n0 + 0.2, t - 0.1, t + 0.16, b.accent, true); const m = 3, d = (z1 - K.n0) / m; for (let j = 0; j < m; j++) { const a = K.n0 + j * d, u = t + j * 0.85, arc = Array.from({ length: 7 }, (_, i): FrPt => { const q = Math.PI * i / 6; return [a + d / 2 - Math.cos(q) * d / 2, u + Math.sin(q) * d * 0.4]; }); if (j) ftBox(K, x0, x1, a, z1, t + (j - 1) * 0.85, u, c); for (let i = 0; i < 6; i++) { const [az, ay] = arc[i], [bz, by] = arc[i + 1]; ftFace(K, [x0, ay, az], [x1, ay, az], [x1, by, bz], [x0, by, bz], [0, bz - az, ay - by], FR.white); for (const [x, q] of [[x0, -1], [x1, 1]] as const) K.s.tri(x, u, a + d / 2, x, ay, az, x, by, bz, K.ends[q < 0 ? 0 : 1] === "street" ? FTS_GLASS : c, [q, 0, 0]); } }
  } else if (kind === 3) for (let i = 0; i < n; i++) {   // shells that lean, each with a tall window under its high edge
    const a = x0 + i * w, q = K.far ? 1 : -1, arc = Array.from({ length: 6 }, (_, k): FrPt => { const v = k / 5; return [a + (q > 0 ? v : 1 - v) * w, t + 0.15 + Math.sin(v * Math.PI / 2) * w * 0.58]; }); if (q < 0) arc.reverse(); ftsShell(K, arc, K.n0 - 0.02, z1 + 0.02, t, FR.white, b.accent, c);
    const e = q > 0 ? a + w - 0.01 : a + 0.01, h = t + 0.15 + w * 0.58; K.s.quad([e, t, q > 0 ? z1 : K.n0], [e, t, q > 0 ? K.n0 : z1], [e, h, q > 0 ? K.n0 : z1], [e, h, q > 0 ? z1 : K.n0], 0xffffff, FACADE.CURTAIN + FACADE_PALE_GLASS, 3, 1);
  } else {   // one broad vault over the door that reaches out over the pavement, and small ones on either side
    const q = ftsMid(W * 0.23, 2.6, 5), m = ftsMid(K.dx, q + 0.2, W - q - 0.2); ftsShell(K, ftsBow(m - q, m + q, t, q * 0.62, 8), -0.7, z1 + 0.02, t, FR.white, b.accent, 0xffffff, K.n0 + 0.65);
    for (const [a, e] of [[x0, m - q], [m + q, x1]]) { const k = Math.round((e - a) / 2.6), v = (e - a) / Math.max(1, k); for (let i = 0; i < k; i++) ftsShell(K, ftsBow(a + i * v, a + (i + 1) * v, t, v * 0.4, 5), K.n0 - 0.02, z1 + 0.02, t, FR.white, b.accent, 0xffffff); }
  }
  if (K.M(5) < 0.4) s.cyl(K.far ? W - 1.6 : 1.6, top + 2.6, z1 - 1.6, 0.45, 5, FR.white, 10);
  ftJoints(K, x0, x1, K.y0 + 2.4, y, K.n0, c, 2.4, 9); ftEnd(K, { wood: FR.steel });
};

// ---- tents -----------------------------------------------------------------------------------------------------------
// White fabric over the lot from (x0, z0) to (x1, z1), its corners held at yr, drawn up to a mast at (p0, pz), or to a ridge that sags between masts at p0 and p1, py high.
function ftsTent(K: FtKit, x0: number, x1: number, z0: number, z1: number, yr: number, p0: number, p1: number, pz: number, py: number, c: number) {
  const e: [number, number, number][] = [], m = p1 > p0 ? 6 : 4, bow = (t: number) => 4 * t * (1 - t), side = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => { for (let i = 0; i < m; i++) { const t = i / m, k = bow(t); e.push([ax + (bx - ax) * t + nx * k, yr + 0.55 * k, az + (bz - az) * t + nz * k]); } };
  const u = Math.min(0.5, (x1 - x0) * 0.06), v = 0.5; side(x0, z0, x1, z0, 0, v); side(x1, z0, x1, z1, -u, 0); side(x1, z1, x0, z1, 0, -v); side(x0, z1, x0, z0, u, 0);
  const T = [0, 0.4, 0.74, 1], rise = [0, 0.2, 0.52, 1], P = (i: number, j: number) => { const [x, y, z] = e[i % e.length], X = ftsMid(x, p0, p1), g = p1 > p0 ? 1 - 0.3 * bow((X - p0) / (p1 - p0)) : 1, d = Math.hypot(x - X, z - pz) || 1, a = X + (x - X) / d * 0.22, b = pz + (z - pz) / d * 0.22; return [x + (a - x) * T[j], y + (yr + (py - yr) * g - y) * rise[j], z + (b - z) * T[j]] as const; };
  for (let j = 0; j < 3; j++) for (let i = 0; i < e.length; i++) { const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1); ftFace(K, A, B, C, D, [0, 1, 0], i % 2 ? c : shade(c, 0.95), j === 0); }
  for (const x of p1 > p0 ? [p0, p1] : [p0]) { K.s.tubeSeg(x, py + 0.45, pz, 0.12, 1.5, FR.white, 6); ftGlow(K, FT_GLOW, () => K.s.lathe("ftsCap2", [[1, 0], [0.7, 0.6], [0, 1]], x, py - 0.15, pz, 0.42, 0.5, K.b.accent, 8)); }
}
const ftsMarket: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), kind = K.Mi(0, 4), W = K.W, z1 = K.n1 - 0.5, c = FR.white, top = ftsShop(K, 0.5, W - 0.5, z1, kind % 2 ? b.accent : FR.white), x0 = 0.1, x1 = W - 0.1, zf = -0.75, zb = K.n1 + 0.2, mz = (zf + zb) / 2, y = top + 0.15;
  ftSlab(K, ftRect(0.45, W - 0.45, K.n0 - 0.05, z1 + 0.05), top - 0.02, top + 0.08, FR.offWhite); const post = (x: number, z: number, h: number) => K.s.tubeSeg(x, (K.y0 + h) / 2, z, 0.09, h - K.y0, FR.white, 6);
  if (kind === 0) { const n = ftsMid(Math.round(W / 6.5), 2, 4), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w; ftsTent(K, a, a + w, zf, zb, y, a + w / 2, a + w / 2, mz, y + 4 + 0.8 * K.M(2), c); } }   // a row of equal peaks
  else if (kind === 1) { const q = ftsMid(W * 0.16, 1.6, 4.4), far = K.M(3) < 0.5 ? 0.04 : 0; ftsTent(K, x0, x1, zf, zb, y, W / 2 - q, W / 2 + q, mz - far * W, y + 6.2, c); }   // one big top on two masts
  else if (kind === 2) { const w = ftsMid(W * 0.5, 6, 11), a = ftsMid(K.dx - w / 2, 0.1, W - w - 0.1); ftsTent(K, a, a + w, zf, zb, y + 0.1, a + w / 2, a + w / 2, mz, y + 7, c); for (const [e, g] of [[x0, a], [a + w, x1]]) { const k = g - e > 9 ? 2 : g - e > 2 ? 1 : 0; for (let i = 0; i < k; i++) { const v = (g - e) / k, X = e + (i + 0.5) * v; ftsTent(K, e + i * v, e + (i + 1) * v, zf + 0.4, zb - 0.3, y - 0.02, X, X, mz, y + 2.8, c); } } }   // one tall peak over the door between small ones
  else {   // square sails, each pulled up at two corners and down at the other two
    const n = ftsMid(Math.round(W / 6.5), 2, 4), w = (x1 - x0) / n, m = 4; for (let i = 0; i < n; i++) {
      const a = x0 + i * w, C = i % 2 ? [y + 1.9, y, y, y + 4.2] : [y, y + 1.9, y + 4.2, y], H = (u: number, v: number): [number, number, number] => [a + u * w, (C[0] * (1 - u) + C[1] * u) * (1 - v) + (C[3] * (1 - u) + C[2] * u) * v, zf + v * (zb - zf)];
      for (let j = 0; j < m; j++) for (let k = 0; k < m; k++) ftFace(K, H(j / m, k / m), H((j + 1) / m, k / m), H((j + 1) / m, (k + 1) / m), H(j / m, (k + 1) / m), [0, 1, 0], (j + k) % 2 ? c : shade(c, 0.96), true);
    }
    for (let i = 1; i < n; i += 2) { K.s.tubeSeg(x0 + i * w, y + 1, zf + 0.12, 0.1, 2.6, FR.white, 6); K.s.tubeSeg(x0 + i * w, y + 2.4, zb - 0.12, 0.1, 5, FR.white, 6); }
  }
  for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [0.2, zb - 0.15]) post(x, z, y);
  ftEnd(K, { wood: FR.steel });
};
export const FAIRSHOP_TYPES: Record<string, BuildingType> = {
  nationhall: { draw: ftsNation, years: [1937, 1941], width: [9, 26], depth: [8, 15], floors: [1, 3], mats: ["stucco"], mid: true, entries: FT_DOORS(3, 2) },
  streamlineshop: { draw: ftsLiner, years: [1937, 1950], width: [7, 24], depth: [8, 15], floors: [1, 2], mats: ["stucco"], shop: "always", entries: FT_DOORS(3, 1) },
  foldroofshop: { draw: ftsFold, years: [1956, 1968], width: [8, 24], depth: [8, 15], floors: [1, 2], mats: ["glass"], shop: "always", entries: FT_DOORS(4, 0) },
  saucerdiner: { draw: ftsDiner, years: [1958, 1968], width: [11, 24], depth: [10, 15], floors: [1, 1], mats: ["metal"], shop: "always", mid: true, entries: FT_DOORS(1, 0) },
  vaultworks: { draw: ftsWorks, years: [1958, 1975], width: [9, 30], depth: [8, 16], floors: [1, 2], mats: ["concrete"], entries: FT_DOORS(2, 2) },
  tentmarket: { draw: ftsMarket, years: [1967, 1985], width: [10, 30], depth: [9, 16], floors: [1, 1], mats: ["glass"], shop: "always", mid: true, entries: FT_DOORS(1, 0) },
};
