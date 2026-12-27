// Building types: the slabs, towers and stacks of Futura, the World's Fair that nobody took down (docs/histories/futura.md, tools/streetfairtown.ts).
//
// The kit is fair.ts. No tower passes FT_TOP, the height of the needle's saucer. Most of them stand on a **podium**, a storey of shop glass whose
// flat front holds the door, so that what rises from it may be round and may stand to one side of the door.
import type { FrPt } from "../../../src/city-fair/fair-buildings-town.ts";
import type { FtKit } from "../../../src/kit/fair.ts";
import type { BuildingDrawer, BuildingType } from "../../../src/streetbuild.ts";
import { FR, frStarburst } from "../../../src/city-fair/fair-buildings-town.ts";
import { frCircle, frDome, frFinial } from "../themes/fair-buildings-town.ts";
import { shade } from "../../../src/colour.ts";
import { BAY } from "../../../src/facade.ts";
import { FACADE, FACADE_KINDS, FACADE_PALE_GLASS } from "../../../src/facadetiles.ts";
import { FT_CLEAR, ftBox, ftEnd, ftFace, ftFoot, ftGlassWall, ftGlow, ftHides, ftPane, ftRect, ftRound, ftSlab, ftStart, ftUnder, ftWalls } from "../../../src/kit/fair.ts";
import { KIT_SHINE, kitClamp, kitFine } from "../../../src/kit/kit.ts";
import { FT_DOORS, FT_FLOOR, FT_GROUND, FT_PANE, FT_TOP, ftLobby, ftPort, ftRibbon } from "./fair.ts";

type FttP3 = [number, number, number];
type FttGrow = (d: number) => FrPt[];   // an outline, and the same one `d` wider all round
const FTT_LEAF = [0x5f9a58, 0x7cae5c], FTT_DOOR = [0xf07a2a, 0x9ac83a], FTT_DARK = 0x33434f;

// ---- shared parts --------------------------------------------------------------------------------------------------
// The outline of a slab whose corners are rounded by `r`. A corner of less than 6 cm is square.
const fttPlan = (x0: number, x1: number, z0: number, z1: number, r: readonly [number, number, number, number], n = 4): FttGrow =>
  (d) => { const q = (i: number) => (r[i] < 0.06 ? 0 : r[i] + d); return ftRound(x0 - d, x1 + d, z0 - d, z1 + d, [q(0), q(1), q(2), q(3)], n); };
const fttDisc = (x: number, z: number, r: number, n = 14): FttGrow => (d) => frCircle(x, z, r + d, n);
// A slab that oversails what is under it: its edge, its top and its underside.
function fttDeck(K: FtKit, p: FttGrow, y: number, h: number, c: number, d = 0.3) { ftSlab(K, p(d), y, y + h, c); ftUnder(K, p(d), y, shade(c, 0.82)); }
// A ledge round a wall, `d` deep: its edge, its top and its underside.
function fttLedge(K: FtKit, p: FttGrow, y: number, h: number, d: number, c: number) {
  const a = p(0), q = p(d), dark = shade(c, 0.8); ftWalls(K, q, y, y + h, c);
  a.forEach(([ax, az], i) => {
    const j = (i + 1) % a.length, [bx, bz] = a[j], [cx, cz] = q[j], [ex, ez] = q[i]; if (Math.hypot(cx - ex, cz - ez) < 0.01) return;
    ftFace(K, [ax, y + h, az], [bx, y + h, bz], [cx, y + h, cz], [ex, y + h, ez], [0, 1, 0], c); ftFace(K, [ax, y, az], [bx, y, bz], [cx, y, cz], [ex, y, ez], [0, -1, 0], dark);
  });
}
// A straight round bar from a to b, r0 thick at a and r1 at b, without ends.
function fttStrut(K: FtKit, a: FttP3, b: FttP3, r0: number, r1: number, c: number, n = 6) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, w = [d[0] / l, d[1] / l, d[2] / l];
  const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u0 = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]], ul = Math.hypot(u0[0], u0[1], u0[2]), u = u0.map((q) => q / ul);
  const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const D = (i: number, k: number) => u[k] * Math.cos(i / n * Math.PI * 2) + v[k] * Math.sin(i / n * Math.PI * 2), P = (o: FttP3, i: number, r: number): FttP3 => [o[0] + D(i, 0) * r, o[1] + D(i, 1) * r, o[2] + D(i, 2) * r];
  for (let i = 0; i < n; i++) ftFace(K, P(a, i, r0), P(a, i + 1, r0), P(b, i + 1, r1), P(b, i, r1), [D(i + 0.5, 0), D(i + 0.5, 1), D(i + 0.5, 2)], c);
}
// The podium from x0 to x1, back to z1, with its corners rounded by r where the door leaves room. It gives the height of its roof.
function fttPodium(K: FtKit, x0: number, x1: number, z1: number, r: number, c: number, v = 0) {
  const a = Math.min(x0, K.dx - 1.75), b = Math.max(x1, K.dx + 1.75), q = Math.min(r, (z1 - K.n0) / 2 - 0.05), l = Math.min(q, K.dx - 1.7 - a), e = Math.min(q, b - K.dx - 1.7);
  const p = fttPlan(a, b, K.n0, z1, [l, e, q, q], 3), y = K.y0 + FT_GROUND; ftGlassWall(K, p(0), K.y0, y, FR.offWhite, v); fttDeck(K, p, y, 0.35, c);
  ftFoot(K.b, a, b, K.n0, z1, y); return y + 0.35;
}
// A round stair tower. The two facets that look at the street are glass.
function fttDrum(K: FtKit, x: number, z: number, r: number, y0: number, y1: number, c: number, cap: number) {
  const p = frCircle(x, z, r, 12), n = Math.max(1, Math.round((y1 - y0) / FT_FLOOR));
  p.forEach(([ax, az], i) => { const [bx, bz] = p[(i + 1) % 12], g = (az + bz) / 2 - z < -0.9 * r; K.s.wall(ax, az, bx, bz, y0, y1, c, g ? FACADE.CURTAIN + FACADE_PALE_GLASS : -1, 0, 0.5, 0, n); });
  fttDeck(K, fttDisc(x, z, r, 12), y1, 0.4, cap, 0.2);
}
// A saucer R wide on a foot at y: a deep dish, a rim that glows after dark, and a shallow lid. It is deeper than the fairground's own, since it is seen from below.
const FTT_SAUCER: readonly (readonly [number, number])[] = [[0.3, 0], [0.62, 0.17], [1, 0.52], [0.98, 0.64], [0.62, 0.84], [0.22, 1], [0, 1]];
function fttSaucer(K: FtKit, x: number, y: number, z: number, R: number, h: number) {
  K.s.lathe("fttSaucer", FTT_SAUCER, x, y, z, R - 0.03, h, FR.white, 16); ftGlow(K, KIT_SHINE, () => K.s.tubeSeg(x, y + h * 0.58, z, R, h * 0.13, K.b.accent, 16));
}
// A glass pavilion on a roof, under a thin roof of its own.
function fttPavilion(K: FtKit, x: number, z: number, w: number, d: number, y: number, c: number) {
  const r = Math.min(w, d) / 2 - 0.02, p = fttPlan(x - w / 2, x + w / 2, z - d / 2, z + d / 2, [r, r, r, r], 3);
  ftGlassWall(K, p(0), y, y + 2.8, FR.offWhite, 1); fttDeck(K, p, y + 2.8, 0.3, c, 0.8); return y + 3.1;
}
function fttBurst(K: FtKit, x: number, y: number, z: number, h: number, r: number) { K.s.tubeSeg(x, y + h / 2, z, 0.13, h, FR.steel, 6); kitFine(K, () => frStarburst(K.s, x, y + h + r * 0.6, z, r, K.rnd)); }
function fttPlant(K: FtKit, x: number, y: number, z: number, r: number, k: number) { kitFine(K, () => K.s.ico(x, y + r * 0.7, z, r, FTT_LEAF[k % 2], 0.9, k)); }

// ---- ribbonslab: white bands and blue glass on a row of legs --------------------------------------------------------
const fttRibbonslab: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { M, Mi, W, n0, n1, y0, dx, far } = K, wall = b.wall, v = Mi(2, 4), y1 = y0 + FT_GROUND;
  // The models: 0 a long bar round at both ends, 1 a bar with a stair drum, 2 a bar cut through at the third storey, 3 a tall and a low bar, 4 a hotel with
  // ledges and a roof pavilion, and 5 a bar with a saucer on its roof. A small building takes one that suits it.
  let model = Mi(1, 6); if (model === 2 && b.floors < 5) model = 4; if (model === 3 && (W < 20 || b.floors < 4)) model = Mi(6, 2) * 4; if (model === 5 && W < 15) model = 0;
  const xa = 0.35, xb = W - 0.35, zf = model === 1 ? Math.max(n0, 1.2) : Math.max(-0.5, n0 - 0.9), zb = n1, T = zb - zf, R = T / 2 - 0.03, F = Math.min(b.floors, 14);
  const at = (t: number) => (far ? xb - t : xa + t);   // (t metres from the end that is farther from the door)
  // The ground floor is glass round the door. The far end of the slab stands clear on its legs.
  const open = W < 15 ? 1.2 : kitClamp(W * (0.22 + 0.2 * M(3)), 1.2, (far ? xb - dx : dx - xa) - 2.2), g0 = far ? xa + 0.9 : xa + open, g1 = far ? xb - open : xb - 0.9;
  const lg = kitClamp(dx - 1.7 - g0, 0, 1.4), rg = kitClamp(g1 - dx - 1.7, 0, 1.4);
  ftGlassWall(K, fttPlan(g0, g1, n0, n1 - 0.7, [lg, rg, 1.4, 1.4], 2)(0), y0, y1, FR.offWhite, v); ftFoot(b, g0, g1, n0, n1, y1);
  const ends: [number, number, number, number] = model === 1 ? (far ? [R, 0, 0, R] : [0, R, R, 0]) : model === 4 ? [2.2, 2.2, 2.2, 2.2] : model === 3 ? (far ? [0.8, R, R, 0.8] : [R, 0.8, 0.8, R]) : [R, R, R, R];
  const plan = fttPlan(xa, xb, zf, zb, ends);
  const base = model === 1 ? fttPlan(xa, xb, n0 + 0.02, zb, ends.map((q) => (q ? Math.min(q, (zb - n0) / 2 - 0.05) : 0)) as typeof ends) : plan;
  fttDeck(K, base, y1, 0.35, FR.white, model === 1 ? 0.3 : 0.12);
  const nl = Math.max(2, Math.round((W - 3) / 4.6)), zl = Math.max(0.36, zf + 0.7);
  for (let i = 0; i <= nl; i++) for (const z of [zl, (zl + zb) / 2, zb - 0.45]) {
    const x = xa + 1.5 + (W - 3.7) * i / nl, inside = x > g0 - 0.3 && x < g1 + 0.3; if (inside && z !== zl) continue;
    if (z === zl && Math.abs(x - dx) < 1.75 || z === zl && inside && n0 < 0.7) continue;
    s.tubeSeg(x, y0 + FT_GROUND / 2, inside ? 0.36 : z, 0.24, FT_GROUND, FR.white, 8);
  }
  const y2 = y1 + 0.35, body = (p: FttGrow, y: number, n: number, trim = b.accent) => { ftRibbon(K, p(0), y, y + n * FT_FLOOR, wall, n, v); fttDeck(K, p, y + n * FT_FLOOR, 0.45, trim); return y + n * FT_FLOOR + 0.45; };
  const cx = (xa + xb) / 2, cz = (zf + zb) / 2;
  if (model === 2) {
    // The cut has a set-back glass room in it and round legs, and the street behind shows on either side.
    const low = body(plan, y2, 1, FR.white), up = low + FT_FLOOR, core = W * 0.17, xc = at(W * (0.3 + 0.35 * M(4)));
    ftGlassWall(K, ftRect(xc - core, xc + core, cz - T * 0.24, cz + T * 0.24), low, up, FR.offWhite, 1);
    for (let i = 0; i <= nl; i++) for (const z of [zf + 1.1, zb - 1.1]) { const x = xa + R * 0.75 + (xb - xa - R * 1.5) * i / nl; s.tubeSeg(x, (low + up) / 2, z, 0.22, FT_FLOOR, FR.white, 8); }
    ftUnder(K, plan(0), up, shade(wall, 0.82)); const top = body(plan, up, F - 3); ftHides(K, xa + R, xb - R, zf, zb, up, top - 0.5);
    if (Mi(5, 2)) fttPavilion(K, at(W * 0.34), cz, W * 0.32, T * 0.5, top, FR.white); else fttBurst(K, at(R), top, cz, 3.6, 1.3);
  } else if (model === 3) {
    const cut = W * (0.5 + 0.12 * M(4)), low = Math.max(1, Math.round((F - 1) * (0.35 + 0.2 * M(5)))), zi = zf + 0.7, lx0 = far ? xa : xa + cut - 0.4, lx1 = far ? xb - cut + 0.4 : xb;
    const tall = far ? fttPlan(xb - cut, xb, zf, zb, ends) : fttPlan(xa, xa + cut, zf, zb, ends), r2 = (zb - 0.4 - zi) / 2 - 0.03, wing = fttPlan(lx0, lx1, zi, zb - 0.4, far ? [r2, 0, 0, r2] : [0, r2, r2, 0]);
    const t1 = body(wing, y2, low, FR.white), t2 = body(tall, y2, F - 1); ftHides(K, lx0 + r2 + 0.1, lx1 - 0.1, zi, zb - 0.4, y1, t1 - 0.5);
    fttPavilion(K, (lx0 + lx1) / 2 + (far ? 0.6 : -0.6), cz, (lx1 - lx0) * 0.4, T * 0.42, t1, b.accent); fttBurst(K, at(cut - 2.4), t2, cz, 3, 1.2);
    s.boxFaces(55, at(cut * 0.55), t2 + 1, cz, cut * 0.3, 2, T * 0.4, FR.offWhite);
  } else {
    const top = body(plan, y2, F - 1); ftHides(K, xa + R, xb - R, zf, zb, y1, top - 0.5);
    if (model === 0) {
      fttBurst(K, at(T * 0.5), top, cz, 3.4, 1.4); s.boxFaces(55, at(W * 0.55), top + 1.05, cz, W * 0.26, 2.1, T * 0.38, FR.offWhite);
      if (Mi(5, 2)) s.boxFaces(55, at(W * 0.55), top + 2.2, cz, W * 0.26 + 0.8, 0.22, T * 0.38 + 0.8, b.accent);
    } else if (model === 1) {
      const r = kitClamp(W * 0.09, 1.7, 2.4), x = at(kitClamp(W * (0.16 + 0.2 * M(4)), r + 0.6, Math.max(r + 0.6, (far ? xb - dx : dx - xa) - r - 1.6))); fttDrum(K, x, r + 0.1, r, y0, top + 3.2, FR.white, b.accent);
      s.boxFaces(55, at(W * 0.62), top + 0.9, cz + 0.6, W * 0.24, 1.8, T * 0.4, FR.offWhite);
      if (K.ends[far ? 1 : 0] !== "street") { const e = far ? xb + 0.02 : xa - 0.02, w = [zb - 0.8, zf + 0.8]; ftWalls(K, far ? [[e, w[0]], [e, w[1]]] : [[e, w[1]], [e, w[0]]], y2, top - 0.45, FR.white); }   // (a plain end wall)
    } else if (model === 4) {
      for (let i = 1; i < F - 1; i += F > 7 ? 2 : 1) fttLedge(K, plan, y2 + i * FT_FLOOR - 0.1, 0.22, 0.28, FR.white);
      fttPavilion(K, at(W * (0.36 + 0.2 * M(4))), cz, W * (0.36 + 0.2 * M(5)), T * 0.55, top, FR.white);
    } else {
      const r = Math.min(T * 0.56, 5.2), x = at(R + 0.4 + W * 0.12 * M(4)); s.tubeSeg(x, top + 1, cz, r * 0.4, 2, FR.white, 12); fttSaucer(K, x, top + 1.9, cz, Math.min(r, x - 0.1, W - x - 0.1, cz + 0.8, n1 + 0.3 - cz), r * 0.5); frFinial(s, x, top + 1.9 + r * 0.5, cz, 2.6);
    }
  }
  ftEnd(K);
};

// ---- saucertower: a round banded tower under a saucer ---------------------------------------------------------------
const FTT_FLARE: readonly (readonly [number, number])[] = [[0.4, 0], [0.5, 0.3], [0.72, 0.68], [1, 1]];
function fttRoundTower(K: FtKit, x: number, z: number, r: number, R: number, y0: number, floors: number, o: { lift: 0 | 1 | 2; tiers: 1 | 2; waist?: boolean; ledges?: boolean; dome?: boolean; v: number }) {
  const { s, b } = K, p = fttDisc(x, z, r), h = R * 0.58, crown = 0.45 + h + (o.tiers === 2 ? 2.4 + h * 0.65 : 0) + (o.dome ? R * 0.42 : 0) + 3.2, up = o.lift ? 5.6 : 0, waist = o.waist ? 3.4 : 0;
  const n = Math.max(2, Math.min(floors - (o.lift ? 2 : 0) - (o.waist ? 1 : 0), Math.floor((K.y0 + FT_TOP - crown - up - waist - y0) / FT_FLOOR)));
  let y = y0;
  if (o.lift === 1) { s.tubeSeg(x, y + up / 2 - 1, z, r * 0.41, up - 1.9, FR.white, 12); s.lathe("fttFlare", FTT_FLARE, x, y + up - 2, z, r, 2, FR.white, 14); }
  if (o.lift === 2) {
    ftGlassWall(K, frCircle(x, z, r * 0.42, 10), y, y + up, FR.offWhite, 1); ftUnder(K, p(0), y + up, shade(b.wall, 0.82));
    for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); fttStrut(K, [x + c * r * 0.62, y, z + d * r * 0.62], [x + c * r * 0.92, y + up, z + d * r * 0.92], 0.2, 0.28, FR.white, 5); }
  }
  y += up; const from = y, cut = o.waist ? Math.max(1, Math.round(n * 0.4)) : n;
  const drum = (k: number) => { if (k < 1) return; ftRibbon(K, p(0), y, y + k * FT_FLOOR, b.wall, k, o.v); if (o.ledges) for (let i = 2; i < k; i += 2) fttLedge(K, p, y + i * FT_FLOOR - 0.1, 0.24, 0.45, FR.white); y += k * FT_FLOOR; };
  drum(cut); if (o.waist) { fttDeck(K, p, y, 0.4, b.accent); s.tubeSeg(x, y + 1.7, z, r * 0.45, 3.4, FR.white, 12); y += 3.4; ftUnder(K, p(0), y, shade(b.wall, 0.82)); drum(n - cut); }
  ftHides(K, x - r * 0.68, x + r * 0.68, z - r * 0.68, z + r * 0.68, from + (o.waist ? cut * FT_FLOOR + 3.5 : 0), y);
  fttDeck(K, p, y, 0.45, b.accent); y += 0.45; fttSaucer(K, x, y, z, R, h); y += h * 0.82;
  if (o.tiers === 2) { ftGlassWall(K, frCircle(x, z, R * 0.32, 10), y, y + 2.4 + h * 0.2, FR.offWhite, 1); y += 2.4 + h * 0.2; fttSaucer(K, x, y, z, R * 0.6, h * 0.55); y += h * 0.45; }
  if (o.dome) { frDome(s, x, y - 0.25, z, R * 0.4, FR.glass, 12); y += R * 0.4 - 0.3; } else y += h * 0.15;
  frFinial(s, x, y, z, 3.1);
}
const fttSaucertower: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { M, Mi, W, n1, dx, far } = K, v = Mi(2, 4);
  // The models: 0 a tower straight from its podium, 1 one on a single stalk, 2 one with a saucer of two tiers, 3 one with ledges on raking legs under a
  // dome, 4 a tall and a short tower, and 5 one with a waist.
  let model = Mi(1, 6); if (model === 4 && W < 19) model = 2; if (model === 5 && b.floors < 8) model = 1; if (model === 3 && b.floors < 7) model = 0;
  const z = (n1 - 0.55) / 2, R0 = Math.min(z + 0.75, W / 2 - 0.1, 7.6), F = b.floors - 1;
  if (model === 4) {
    const Ra = Math.min(R0, W * 0.29), Rb = Math.min(Ra * 0.86, (W - 2 * Ra) / 2 - 0.2), x = (t: number) => (far ? W - t : t), xa = x(Ra + 0.1), xb = x(2 * Ra + Rb + 0.2 + (W - 2 * Ra - 2 * Rb - 0.3) * 0.3);
    const ra = Ra / 1.42, rb = Rb / 1.36, y = fttPodium(K, Math.min(xa - ra, xb - rb) - 0.3, Math.max(xa + ra, xb + rb) + 0.3, n1 - 0.4, 2.6, FR.white);
    fttRoundTower(K, xa, z, ra, Ra, y, F, { lift: 0, tiers: 1, v }); fttRoundTower(K, xb, z + 0.3, rb, Rb, y, Math.max(3, Math.round(F * (0.5 + 0.15 * M(4)))), { lift: 1, tiers: 1, v });
  } else {
    const R = R0 * (0.92 + 0.08 * M(3)), r = R / (model === 5 ? 1.6 : 1.44), x = kitClamp(dx + (far ? 1 : -1) * (1 + 3 * M(4)), R + 0.1, W - R - 0.1);
    const y = fttPodium(K, Math.max(0.4, x - r - 0.4 - (W > 18 ? 2.5 * M(5) : 0)), Math.min(W - 0.4, x + r + 0.4 + (W > 18 ? 2.5 * M(6) : 0)), n1 - 0.3, r * 0.8, FR.white);
    fttRoundTower(K, x, z, r, R, y, F, { lift: model === 1 ? 1 : model === 3 ? 2 : 0, tiers: model === 2 ? 2 : 1, waist: model === 5, ledges: model === 3, dome: model === 3 || model === 5 && Mi(7, 2) === 1, v });
  }
  ftEnd(K);
};

// ---- pylonsign: a saucer on a thin stalk over a glass drum -----------------------------------------------------------
const FTT_STALK: readonly (readonly [number, number])[] = [[1, 0], [0.62, 0.1], [0.45, 0.35], [0.4, 0.7], [0.5, 0.92], [0.9, 1]];
const FTT_DISH: readonly (readonly [number, number])[] = [[0, 0], [0.55, 0.1], [1, 0.6], [0.96, 1], [0, 1]];
const fttPylonsign: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { M, Mi, W, n0, n1, y0, dx } = K, model = Mi(1, 5), z = (n1 - 0.55) / 2, R = Math.min(z + 0.75, W / 2 - 0.1, 7) * (0.9 + 0.1 * M(2)), x = kitClamp(dx, R + 0.1, W - R - 0.1);
  const zd = Math.max(z, n0 + 3.2), rd = Math.min(n1 - zd, zd - n0 - 0.05, R - 0.25, 3.9 + 0.8 * M(3)), H = 24 + 14 * M(4), wide = (K.E ? K.E.half : 0.8) + 0.4;
  const drum = fttDisc(x, zd, rd, 14), y = y0 + FT_GROUND + 0.35;
  ftGlassWall(K, drum(0), y0, y0 + FT_GROUND, FR.offWhite, 1); fttDeck(K, drum, y0 + FT_GROUND, 0.35, b.accent, 0.28); ftLobby(K, zd, FR.white, { half: Math.max(1.35, wide), h: Math.max(2.75, K.top - y0 + 0.2) });
  ftFoot(b, x - rd, x + rd, zd - rd, zd + rd, y0 + 3);
  const Y = y0 + H, ring = (r: number, at: number, h: number) => ftGlow(K, KIT_SHINE, () => s.cyl(x, at, z, r, h, b.accent, 14));
  if (model === 0) {   // This is the plain one: a waisted stalk and one saucer.
    s.lathe("fttStalk", FTT_STALK, x, y - 0.05, z, 2.1, H - (y - y0) + 0.3, FR.white, 12); fttSaucer(K, x, Y, z, R, 3.4); frFinial(s, x, Y + 3.3, z, 4.6);
  } else if (model === 1) {   // Three raking legs carry a saucer with a glass dome.
    for (let i = 0; i < 3; i++) { const a = (i / 3 + 0.25) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), q = rd - 0.6; fttStrut(K, [x + c * q, y - 0.1, zd + d * q], [x + c * 0.7, y + (Y - y) * 0.62, z + d * 0.7], 0.42, 0.34, FR.white, 7); fttStrut(K, [x + c * 0.7, y + (Y - y) * 0.62, z + d * 0.7], [x + c * R * 0.42, Y + 0.3, z + d * R * 0.42], 0.34, 0.4, FR.white, 7); }
    ring(1.15, y + (Y - y) * 0.62, 0.5); fttSaucer(K, x, Y, z, R, 3); frDome(s, x, Y + 2.2, z, R * 0.45, FR.glass, 12); frFinial(s, x, Y + 2.1 + R * 0.45, z, 3);
  } else if (model === 2) {   // Three dishes stand one over another, each smaller than the one below.
    s.tubeSeg(x, (y + Y + 6) / 2, z, 0.75, Y + 6 - y, FR.white, 12);
    [1, 0.72, 0.46].forEach((k, i) => { const h = Y - 5.6 + i * 4.6; s.lathe("fttDish", FTT_DISH, x, h, z, R * k, 1.5 * (0.7 + 0.3 * k), FR.white, 16); ftGlow(K, KIT_SHINE, () => s.tubeSeg(x, h + 1.22 * (0.7 + 0.3 * k), z, R * k * 1.004, 0.4, b.accent, 16)); });
    frFinial(s, x, Y + 5.9, z, 4);
  } else if (model === 3) {   // A tall blade of a sign stands on the stalk with lit discs up it, over a low saucer.
    const yr = y0 + 13 + 3 * M(5), top = Y + 5, w = 1.5, n = 5; s.tubeSeg(x, (y + yr) / 2, z, 0.95, yr - y, FR.white, 12); fttSaucer(K, x, yr, z, R, 3.1);
    s.boxFaces(63, x, (yr + 1.8 + top) / 2, z, 2 * w, top - yr - 1.8, 0.7, b.accent); s.boxFaces(63, x, top + 0.2, z, 2 * w + 0.5, 0.4, 1.1, FR.white);
    for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const h = yr + 4.4 + (top - yr - 6) * i / (n - 1), r = 0.95; ftGlow(K, KIT_SHINE, () => s.cyl(x, h, z + q * 0.36, r, 0.12, FR.lamp, 10, Math.PI / 2)); }
    fttBurst(K, x, top + 0.4, z, 2, 1.7);
  } else {   // A hoop stands round the head of the stalk, and the saucer sits in it.
    const r = Math.min(R, 6.4), yc = Y + 1, n = 16, P = (a: number, q: number, o: number): FttP3 => [x + Math.cos(a) * q, yc + Math.sin(a) * q, z + o];
    s.lathe("fttStalk", FTT_STALK, x, y - 0.05, z, 1.9, H - (y - y0) + 1.3, FR.white, 12); fttSaucer(K, x, yc - 1.1, z, r * 0.74, 2.5); fttStrut(K, [x, yc + 1, z], [x, yc + r - 0.4, z], 0.14, 0.14, FR.steel, 5);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, e = (i + 1) / n * Math.PI * 2, m = (a + e) / 2, c = Math.cos(m), d = Math.sin(m); for (const o of [-1, 1]) ftFace(K, P(a, r, o * 0.5), P(e, r, o * 0.5), P(e, r - 0.55, o * 0.5), P(a, r - 0.55, o * 0.5), [0, 0, o], FR.white); ftFace(K, P(a, r, -0.5), P(e, r, -0.5), P(e, r, 0.5), P(a, r, 0.5), [c, d, 0], b.accent); ftFace(K, P(a, r - 0.55, -0.5), P(e, r - 0.55, -0.5), P(e, r - 0.55, 0.5), P(a, r - 0.55, 0.5), [-c, -d, 0], b.accent); }
    frFinial(s, x, yc + r - 0.1, z, 3);
  }
  ftEnd(K);
};

// ---- roomstack: white rooms in a heap -------------------------------------------------------------------------------
const FTT_ROOM = 3.3;   // m: a room's height, with its joint
const fttRoomstack: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { M, Mi, W, n0, n1, y0, dx, far } = K, F = Math.min(b.floors, 12), G = 3.75;
  // The models: 0 the heap falls away from one end, 1 it has two peaks, 2 one peak, 3 a bridge of rooms over a gap, and 4 steps back from the street.
  let model = Mi(1, 5); const nc = kitClamp(Math.round((W - 1.2) / 5.4), 2, 5); if (model === 3 && (nc < 4 || F < 5) || model === 1 && nc < 4) model = Mi(3, 2) * 2; if (nc < 3 && model !== 4) model = 0;
  const cw = (W - 1.3) / nc, zm = (n0 + n1) / 2 + 0.2, mid = Math.floor(nc / 2), high = (c: number, rank: number) => {   // how many rooms are heaped in a column
    const t = (far ? nc - 1 - c : c) / (nc - 1), k = model === 0 ? 1 - (nc < 3 ? 0.45 : 0.72) * t : model === 1 ? 0.45 + 0.55 * Math.abs(2 * t - 1) ** 0.8 : model === 2 ? 1 - 0.68 * Math.abs(2 * t - (0.7 + 0.6 * M(5))) : 1;
    const h = Math.round(F * k + (M(20 + c) - 0.5) * (F < 4 ? 0.5 : 1.3)); return kitClamp(rank ? h : model === 4 ? Math.round(h * (0.35 + 0.25 * M(30 + c))) : h - (F < 4 ? 0 : 1) - Mi(30 + c, 2), 1, F);
  };
  const has = (c: number, rank: number, f: number): boolean => {
    if (c < 0 || c >= nc || f < 0 || f >= high(c, rank)) return false; if (f === 0) return true;
    if (model === 3 && (c === mid || nc > 5 && c === mid - 1)) return f > 2 && f < F - 1;   // (the gap at the third storey, where the globe shows through)
    return rank === 1 || f === high(c, 0) - 1 && f < 2 || M(100 + c * 17 + f) > (f === 2 ? 0.34 : 0.16);
  };
  const door = [dx - 1.95, dx + 1.95]; ftBox(K, Math.max(0.05, door[0]), Math.min(W - 0.05, door[1]), n0, zm + 0.5, y0, y0 + G - 0.12, b.wall); ftFoot(b, 0.6, W - 0.6, n0, n1, y0 + 3.6);
  let doors = 0;
  for (let c = 0; c < nc; c++) for (let rank = 0; rank < 2; rank++) for (let f = 0; f < F; f++) {
    if (!has(c, rank, f)) continue;
    const k = 200 + c * 40 + rank * 20 + f, slide = f ? (f % 2 ? 1 : -1) * 0.5 : 0, w = cw - 0.28, x = 0.65 + cw * (c + 0.5) + slide, x0 = x - w / 2, x1 = x + w / 2, out = M(k) * 0.9;
    const z0 = rank ? zm + 0.25 : f ? Math.max(-0.6, n0 - 0.9) + out : n0 + 0.5 + out * 0.5, z1 = rank ? n1 + 0.25 - out * 0.6 : zm + 0.1, y = y0 + (f ? G + (f - 1) * FTT_ROOM : 0), t = y + (f ? FTT_ROOM : G) - 0.07;
    const wall = Mi(k + 7, 5) ? FR.white : b.wall; ftBox(K, x0, x1, z0, z1, y, t, wall, f > 0);
    // What is over a room, and whether the room before it leaves its front free.
    const roof = !has(c, rank, f + 1), free = rank === 0 || !has(c, 0, f), lit = k * 3;
    if (f === 0 && rank === 0 && x0 < door[1] && x1 > door[0]) {   // (a ground room that the lobby cuts into has a window in what is left of it)
      const l = door[0] - x0, e = x1 - door[1], m = l > e ? [x0 + 0.5, door[0] - 0.4] : [door[1] + 0.4, x1 - 0.5]; if (m[1] - m[0] > 0.7) ftPane(K, m[1], z0, m[0], z0, y + 0.95, y + 2.5, FT_CLEAR, 0.03, lit);
    } else if (free) {
      const q = far ? 1 : -1, bright = Mi(k + 3, 4) === 0 && f > 0, u0 = x - w * 0.36, u1 = x + w * 0.36;
      if (bright) { const e = q > 0 ? [u0, u0 + 1.05] : [u1 - 1.05, u1]; ftBox(K, e[0], e[1], z0 - 0.05, z0 + 0.1, y + 0.1, y + 2.3, FTT_DOOR[(doors++ + Mi(4, 2)) % 2]); ftPane(K, q > 0 ? u1 : e[0] - 0.25, z0, q > 0 ? e[1] + 0.25 : u0, z0, y + 0.5, y + 2.4, FT_CLEAR, 0.03, lit); }
      else ftPane(K, u1, z0, u0, z0, y + (Mi(k + 4, 2) ? 0.35 : 0.95), y + 2.5, Mi(k + 5, 2) ? FT_CLEAR : FT_PANE, 0.03, lit);
    }
    if (rank) ftPane(K, x - w * 0.3, z1, x + w * 0.3, z1, y + 0.9, y + 2.4, FT_PANE, 0.03, lit + 1);
    for (const e of [-1, 1]) if (!has(c + e, rank, f)) { const X = e < 0 ? x0 : x1, a = (z0 + z1) / 2; ftPane(K, X, a + e * 1.1, X, a - e * 1.1, y + 0.9, y + 2.4, FT_PANE, 0.03, lit + 2); }
    if (roof && f < F) {   // (its roof is the next one's terrace)
      if (rank === 0 || Mi(k + 6, 3) === 0) s.boxFaces(55, x, t + 0.42, z0 + 0.11, w, 0.84, 0.16, FR.offWhite);
      if (rank === 0 && Mi(k + 8, 5) < 3) { fttPlant(K, x + w * (M(k + 9) - 0.5) * 0.7, t + 0.35, z0 + 0.75, 0.62, k); if (Mi(k + 10, 2)) fttPlant(K, x + w * (M(k + 11) - 0.5) * 0.7, t + 0.35, z0 + 0.9, 0.45, k + 1); }
    }
  }
  ftEnd(K);
};

// ---- plugtower: pods hung on a bare shaft ---------------------------------------------------------------------------
// A pod `w` wide and `h` tall with cut corners. Its back is at (x, z), its middle at y, and it stands `d` out along (ux, uz), one of the four ways.
function fttPod(K: FtKit, x: number, y: number, z: number, ux: number, uz: number, w: number, h: number, d: number, c: number, ring: number, lit: boolean, plain = false) {
  if (plain) {   // (a pod at the back has square corners and a window without its ring)
    const t = Math.abs(ux) > 0.5; K.s.boxFaces(uz > 0 ? 31 : 63, x + ux * d / 2, y, z + uz * d / 2, t ? d : w, h, t ? w : d, c); ftPane(K, x - 0.8, z + d, x + 0.8, z + d, y - 0.75, y + 0.85, FT_PANE); return;
  }
  const k = 0.5, C = [[w / 2 - k, -h / 2], [w / 2, -h / 2 + k], [w / 2, h / 2 - k], [w / 2 - k, h / 2], [k - w / 2, h / 2], [-w / 2, h / 2 - k], [-w / 2, k - h / 2], [k - w / 2, -h / 2]];
  const P = (i: number, o: number): FttP3 => { const [a, e] = C[i % 8]; return [x - uz * a + ux * o, y + e, z + ux * a + uz * o]; };
  for (let i = 0; i < 8; i++) { const a = P(i, 0), e = P(i + 1, 0), m = [(a[0] + e[0]) / 2 - x, (a[1] + e[1]) / 2 - y, (a[2] + e[2]) / 2 - z] as const; ftFace(K, a, e, P(i + 1, d), P(i, d), m, c); }
  for (let i = 1; i < 7; i++) K.s.tri(...P(0, d), ...P(i, d), ...P(i + 1, d), c, [ux, 0, uz], true);
  ftPort(K, x + ux * d, y + 0.05, z + uz * d, ux, uz, Math.min(w, h) * 0.29, ring, 0x2f4c60, lit);
}
// An empty socket on the shaft's face at (x, y, z): its dark plate, in a coloured frame, and the hooks that a pod hung from.
function fttSocket(K: FtKit, x: number, y: number, z: number, ux: number, uz: number, w: number, h: number, c: number) {
  const at = (a: number, e: number, o: number): FttP3 => [x - uz * a + ux * o, y + e, z + ux * a + uz * o], plate = (q: number, r: number, o: number, col: number) => ftFace(K, at(-q, -r, o), at(q, -r, o), at(q, r, o), at(-q, r, o), [ux, 0, uz], col);
  plate(w / 2, h / 2, 0.03, c); plate(w / 2 - 0.22, h / 2 - 0.22, 0.06, FTT_DARK);
  for (const a of [-w / 2 + 0.2, w / 2 - 0.2]) for (const e of [h / 2 - 0.35, 0.25 - h / 2]) { const [px, py, pz] = at(a, e, 0.42), [qx, qy, qz] = at(a, e + 0.24, 0.76), t = Math.abs(ux) > 0.5; K.s.boxFaces(63, px, py, pz, t ? 0.84 : 0.2, 0.2, t ? 0.2 : 0.84, FR.steel); if (e > 0) K.s.boxFaces(55, qx, qy, qz, 0.2, 0.34, 0.2, FR.steel); }
}
const fttPlugtower: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { M, Mi, W, n1, y0, dx, far } = K, z = (n1 - 0.45) / 2, HW = Math.min(z + 0.7, W / 2 - 0.15), ph = 2.75, step = 3.15, concrete = shade(b.wall, 0.86), ink = FTT_DOOR[Mi(8, 2)];
  // The models: 0 a square shaft with pods on its four faces, 1 two shafts of unlike height, 2 a shaft with wide pods crossed like a pile of logs, 3 a rack
  // between two thin shafts, and 4 a tall bare shaft with its pods in two clusters.
  let model = Mi(1, 5); if (model === 1 && W < 19 || model === 3 && W < 15) model = 2;
  const cap = (n: number, y: number, head: number) => Math.min(n, Math.floor((y0 + FT_TOP - head - y) / step)), ways = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, F = Math.max(3, b.floors - 2);
  const paint = (k: number) => { const q = Mi(k, 7); return q === 0 ? ink : q === 1 ? b.accent : FR.grey; };
  const head = (x: number, y: number, half: number, jib: boolean) => {   // the shaft's sloping head, and the arm that lifts a pod
    const a = y + 1, e = y + 3, q = half, w = far ? 1 : -1; ftBox(K, x - q, x + q, z - q, z + q, y, a, concrete);
    ftFace(K, [x - w * q, a, z - q], [x - w * q, a, z + q], [x + w * q, e, z + q], [x + w * q, e, z - q], [-w, 1, 0], b.accent); ftFace(K, [x + w * q, a, z - q], [x + w * q, a, z + q], [x + w * q, e, z + q], [x + w * q, e, z - q], [w, 0, 0], concrete);
    for (const o of [-1, 1]) s.tri(x - w * q, a, z + o * q, x + w * q, a, z + o * q, x + w * q, e, z + o * q, concrete, [0, 0, o], true);
    if (jib) { const X = (t: number) => kitClamp(x + w * t, 0.4, W - 0.4); fttStrut(K, [x, a, z], [x, e + 1.8, z], 0.2, 0.2, ink, 5); fttStrut(K, [X(-3), e + 1.2, z], [X(HW + 1.5), e + 1.8, z], 0.2, 0.14, ink, 5); kitFine(K, () => fttStrut(K, [X(HW + 1), e + 1.7, z], [X(HW + 1), e - 1.4, z], 0.06, 0.06, FTT_DARK, 4)); }
  };
  // A shaft at x with `n` levels of pods from y up. The front has empty sockets at two levels.
  const shaft = (x: number, base: number, y: number, n: number, half: number, pw: number, salt: number, hang: (l: number, w: number) => boolean, extra = 0) => {
    const top = y + n * step + extra, d = Math.min(HW - half, 3.1, x - half - 0.1, W - x - half - 0.1), e1 = 1 + Mi(salt + 1, Math.max(1, Math.floor(n / 2) - 1)), e2 = Math.min(n - 1, Math.floor(n / 2) + 1 + Mi(salt + 2, Math.max(1, Math.floor(n / 2) - 1)));
    ftBox(K, x - half, x + half, z - half, z + half, base, top, concrete); let empty = 0;
    for (let l = 0; l < n; l++) for (let w = 0; w < 4; w++) {
      const k = salt + 10 + l * 4 + w, [ux, uz] = ways[w], yl = y + (l + 0.5) * step, bare = w === 0 && (l === e1 || l === e2 && (n > 4 || model !== 1)); if (!bare && !hang(l, w)) continue;
      if (bare || M(k) < 0.09 && empty < 3) { fttSocket(K, x + ux * half, yl, z + uz * half, ux, uz, Math.min(pw, 2 * half) - 0.3, ph - 0.5, ink); empty++; }
      else fttPod(K, x + ux * half, yl, z + uz * half, ux, uz, pw, ph, d - 0.25 * M(k + 300), Mi(k + 600, 6) ? FR.white : b.wall, paint(k + 900), Mi(k + 1200, 5) < 2, w === 2);
    }
    return top;
  };
  if (model === 3) {
    // The rack: two thin shafts, a floor beam at every level, and pods pushed in from both sides. The sky shows through an empty bay.
    const n = Math.max(2, Math.min(3, Math.floor((W - 5.4) / 3.7))), pw = 3.45, w = n * 3.7, x0 = kitClamp(dx - w / 2 + (far ? 2 : -2), 2.6, W - w - 2.6), x1 = x0 + w, y = fttPodium(K, x0 - 2.1, x1 + 2.1, n1 - 0.4, 1.6, FR.white), g = y + step + 0.4, L = cap(Math.min(F, 7), g, 6.5), top = g + L * step, d = Math.min(HW - 0.2, 3.4);
    for (const [i, x] of [x0 - 1, x1 + 1].entries()) { const t = top + (i === far ? 1.4 : 0); ftBox(K, x - 1, x + 1, z - 1.5, z + 1.5, y, t, concrete); if (i === far) head(x, t, 0.98, Mi(5, 2) === 0); else ftBox(K, x - 1.15, x + 1.15, z - 1.65, z + 1.65, t, t + 0.35, b.accent); }
    for (let l = 0; l <= L; l++) for (const o of [-1, 1]) s.boxFaces(60, (x0 + x1) / 2, g + l * step, z + o * 0.8, w, 0.3, 0.3, ink);
    const e = [Mi(6, L * n), 0]; e[1] = (e[0] + n + 1 + Mi(7, Math.max(1, L * n - 2 * n - 2))) % (L * n);
    for (let l = 0; l < L; l++) for (let c = 0; c < n; c++) {
      const k = 20 + l * n + c, x = x0 + 3.7 * (c + 0.5), yl = g + (l + 0.5) * step, through = e.includes(l * n + c) || M(k) < 0.08;
      if (through) { for (const a of [-1.3, 1.3]) for (const o of [-1, 1]) { s.boxFaces(63, x + a, yl + 1.15, z + o * 1.2, 0.2, 0.2, 0.8, FR.steel); s.boxFaces(63, x + a, yl + 0.95, z + o * 1.5, 0.2, 0.5, 0.2, FR.steel); } continue; }
      for (const uz of [-1, 1]) fttPod(K, x, yl, z, 0, uz, pw, ph, d - 0.4 * M(k + 300 + uz), Mi(k + 600, 6) ? FR.white : b.wall, paint(k + 900 + uz), Mi(k + 1200 + uz, 5) < 2, uz > 0);
    }
  } else if (model === 1) {
    const hs = 1.45, xa = far ? W - HW - 0.1 : HW + 0.1, xb = far ? kitClamp(xa - 2 * HW - 0.6, HW * 0.9, W) : kitClamp(xa + 2 * HW + 0.6, 0, W - HW * 0.9), y = fttPodium(K, Math.min(xa, xb) - 2.4, Math.max(xa, xb) + 2.4, n1 - 0.4, 1.6, FR.white);
    const n = cap(Math.min(F, 7), y + 4.4, 7), nb = kitClamp(Math.round(n * (0.5 + 0.2 * M(4))), 3, 4), inner = far ? 3 : 1;
    head(xa, shaft(xa, y, y + 4.4, n, hs, 3, 2000, (l, w) => w !== inner || l % 2 === 0), hs, true); head(xb, shaft(xb, y, y + 2.6, nb, hs, 3, 4000, (l, w) => w !== 4 - inner || l % 2 === 1), hs, false);
    if (Math.abs(xa - xb) > 2 * hs) ftBox(K, Math.min(xa, xb) + hs, Math.max(xa, xb) - hs, z - 0.6, z + 0.6, y + 2.1, y + 2.5, FR.white, true);
  } else {
    const half = model === 2 ? 1.5 : 1.7, pw = model === 2 ? 4.3 : 3.2, x = kitClamp(dx + (far ? 1 : -1) * (1 + 2.5 * M(4)), HW + 0.1, W - HW - 0.1), side = W > 16 ? 2.5 * M(5) : 0;
    const y = fttPodium(K, Math.max(0.4, x - 3.4 - side), Math.min(W - 0.4, x + 3.4 + side), n1 - 0.4, 1.8, FR.white), g = y + 4.2 + M(6) * 1.2, n = cap(Math.min(F, 12), g, 7), gap = Math.max(2, Math.round(n * (0.45 + 0.2 * M(7))));
    const top = shaft(x, y, g, n, half, pw, 2000, model === 2 ? (l, w) => l % 2 === w % 2 : model === 4 ? (l, w) => l !== gap && l !== gap + 1 && (n < 9 || (l + w) % 4 !== 0) : (l, w) => n < 9 || (l + w) % 4 !== 1, model === 4 ? 2 : 0.4);
    head(x, top, half, model !== 4 && Mi(5, 2) === 0); if (model === 4) s.cyl(x, y + 1.2, z, half + 0.7, 0.3, ink, 14);
  }
  ftEnd(K);
};

// ---- windtower: a tall ring with wind wheels in its gap ---------------------------------------------------------------
// One wheel facing the street: a hoop, three blades and a hub, turned by `a`.
function fttWheel(K: FtKit, x: number, y: number, z: number, r: number, a: number, c: number) {
  const n = 14, P = (t: number, q: number, o: number): FttP3 => [x + Math.cos(t) * q, y + Math.sin(t) * q, z + o], w = 0.22;
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, e = (i + 1) / n * Math.PI * 2, m = (t + e) / 2, h: FttP3 = [Math.cos(m), Math.sin(m), 0]; for (const o of [-1, 1]) ftFace(K, P(t, r, o * w), P(e, r, o * w), P(e, r - 0.38, o * w), P(t, r - 0.38, o * w), [0, 0, o], FR.white); ftFace(K, P(t, r - 0.38, -w), P(e, r - 0.38, -w), P(e, r - 0.38, w), P(t, r - 0.38, w), [-h[0], -h[1], 0], FR.grey); ftFace(K, P(t, r, -w), P(e, r, -w), P(e, r, w), P(t, r, w), h, FR.grey); }
  for (let i = 0; i < 3; i++) { const t = a + i / 3 * Math.PI * 2, g = 0.5 / r; ftFace(K, P(t - g * 1.2, r * 0.42, -0.16), P(t, r - 0.2, 0), P(t + 0.12, r - 0.2, 0), P(t + g * 2.4, r * 0.36, 0.16), [0, 0, -1], c, true); ftFace(K, P(t - 1.2, 0.1, 0), P(t - g * 1.2, r * 0.42, -0.16), P(t + g * 2.4, r * 0.36, 0.16), P(t + 1.2, 0.1, 0), [0, 0, -1], c, true); }
  K.s.cyl(x, y, z, Math.max(0.3, r * 0.13), 0.7, K.b.accent, 8, Math.PI / 2);
}
// One half of the ring, on side q of x: glass floors in front and behind between the lines `xi` and `xo` (m from x, at a height), and a white shell round them.
function fttLimb(K: FtKit, x: number, q: 1 | -1, ys: readonly number[], glass: number, xi: (y: number, up: boolean) => number, xo: (y: number) => number, z0: number, z1: number, tile: number) {
  const { s, b } = K, X = (v: number) => x + q * v, lip = 0.24, shell = FR.white, T = FACADE_PALE_GLASS + tile;
  for (let i = 0; i + 1 < ys.length; i++) {
    const a = ys[i], e = ys[i + 1], ia = xi(a, true), ie = xi(e, false), oa = xo(a), oe = xo(e), g = i < glass, open = ia > 0 && ie > 0; if (oa <= ia && oe <= ie) continue;
    const bays = Math.max(1, Math.round((oa - ia) / BAY * 2)) / 2;
    for (const o of [-1, 1]) {
      const z = o < 0 ? z0 : z1, f: FttP3 = [0, 0, o], l = z + o * lip;
      if (g) { const p: FttP3[] = [[X(ia), a, z], [X(oa), a, z], [X(oe), e, z], [X(ie), e, z]], w = o * q > 0 ? p : [p[1], p[0], p[3], p[2]]; s.quad(w[0], w[1], w[2], w[3], b.wall, T, bays, 1); }
      else ftFace(K, [X(ia), a, z], [X(oa), a, z], [X(oe), e, z], [X(ie), e, z], f, shell);
      const rim = (va: number, ve: number, wa: number, we: number, h: number) => { ftFace(K, [X(va), a, l], [X(wa), a, l], [X(we), e, l], [X(ve), e, l], f, shell); ftFace(K, [X(wa), a, z], [X(wa), a, l], [X(we), e, l], [X(we), e, z], [h * q, 0, 0], shade(shell, 0.85)); };
      rim(oa, oe, Math.max(ia, oa - 0.6), Math.max(ie, oe - 0.6), -1); if (open) rim(ia, ie, Math.min(oa, ia + 0.45), Math.min(oe, ie + 0.45), 1);
    }
    const end: FttP3[] = [[X(oa), a, z0 - lip], [X(oa), a, z1 + lip], [X(oe), e, z1 + lip], [X(oe), e, z0 - lip]];
    if (g && K.ends[q > 0 ? 1 : 0] === "street") { const w = q < 0 ? end : [end[1], end[0], end[3], end[2]]; s.quad(w[0], w[1], w[2], w[3], shell, FACADE.RIBBON + FACADE_PALE_GLASS, 2, 1); }   // (a corner's other front has windows)
    else ftFace(K, end[0], end[1], end[2], end[3], [q * (e - a), oa - oe, 0], shell);
    if (open) ftFace(K, [X(ia), a, z0 - lip], [X(ia), a, z1 + lip], [X(ie), e, z1 + lip], [X(ie), e, z0 - lip], [-q * (e - a), ie - ia, 0], b.accent);
  }
}
const fttWindtower: BuildingDrawer = (b, _g, s, rnd) => {
  const K = ftStart(b, s, rnd), { M, Mi, W, n0, n1, y0, dx, far } = K, F = Math.min(b.floors, 15);
  // The models: 0 an upright oval, 1 a drop that is widest low down, 2 two sails of unlike height with the wheels on bridges between them, 3 an oval that
  // lies along the street, and 4 a ring with a floor across its middle.
  let model = Mi(1, 5); if (F < 8 && W >= 20) model = 3; else if (model === 3) model = W >= 26 && F < 11 ? 3 : 0; if (model === 4 && F < 10) model = 1;
  const y1 = y0 + FT_GROUND + 0.35, lead = 3.0, nf = Math.max(4, Math.min(F - 1, Math.floor((y0 + FT_TOP - lead - 0.6 - y1) / FT_FLOOR))), H = y1 + nf * FT_FLOOR + lead, tall = H - y1;
  const A = Math.min(W / 2 - 0.4, model === 3 ? 19 : kitClamp(tall * (0.27 + 0.06 * M(2)), 6.2, 11)), x = kitClamp(dx + (far ? 1 : -1) * 2 * M(3), A + 0.3, W - A - 0.3), T = Math.min(n1 - n0 - 0.8, 7.5), z0 = n0 + 0.55, z1 = z0 + T, zc = (z0 + z1) / 2;
  const tile = (Mi(4, 2) ? FACADE.RIBBON : FACADE.CURTAIN) + FACADE_KINDS * Mi(5, 4), oval = (u: number, e: number) => Math.max(0, 1 - Math.abs(u) ** e) ** (1 / e), G0 = y1 + FT_FLOOR * (nf > 5 ? 2 : 1), G1 = y1 + nf * FT_FLOOR - (nf > 8 ? FT_FLOOR : 0);
  const foot = model === 1 ? 0.24 : model === 3 ? 0.45 : 0.4, xo = (y: number) => { const t = (y - y1) / tall; return A * (t < foot ? oval((t - foot) / (foot + 0.32), 2.2) : oval((t - foot) / (1 - foot), model === 1 ? 1.7 : 2.3)); };
  const limb = model === 3 ? Math.min(5.2, A * 0.34) : Math.max(3.3, A * 0.42), gm = (G0 + G1) / 2, bar = model === 4 ? [y1 + Math.round((gm - y1) / FT_FLOOR) * FT_FLOOR, 0] : null; if (bar) bar[1] = bar[0] + FT_FLOOR;
  const inside = (y: number, up: boolean) => { if (up ? y < G0 - 0.01 || y > G1 - 0.01 : y < G0 + 0.01 || y > G1 + 0.01) return 0; if (bar && (up ? y > bar[0] - 0.01 && y < bar[1] - 0.01 : y > bar[0] + 0.01 && y < bar[1] + 0.01)) return 0; return Math.max(0.6, Math.min((A - limb) * (0.5 + 0.5 * oval((y - gm) / (G1 - G0) * 2, 2)), xo(y) - 2.2)); };
  const ys = Array.from({ length: nf + 1 }, (_, i) => y1 + i * FT_FLOOR), wheels: [number, number, number][] = [];
  const reach = xo(y1); fttPodium(K, x - reach - 0.4, x + reach + 0.4, n1 - 0.2, 1.2, FR.white, 1);
  if (model === 2) {
    const g = Math.min(3.4, A * 0.36), low = Math.max(3, Math.round(nf * (0.66 + 0.12 * M(6)))), sail = (n: number) => { const h = n * FT_FLOOR + lead; return (y: number) => g + 0.4 + (A - g - 0.4) * (1 - kitClamp((y - y1) / h, 0, 1) ** 2.1); };
    [nf, low].forEach((n, i) => { const q = (i === 0) === (far === 1) ? 1 : -1, t = y1 + n * FT_FLOOR; fttLimb(K, x, q, [...ys.slice(0, n + 1), t + lead], n, () => g, sail(n), z0, z1, tile); });
    const span = low * FT_FLOOR, n = span > 20 ? 3 : 2, r = Math.min(g - 0.35, span / n / 2 - 0.9);
    for (let i = 0; i < n; i++) { const y = y1 + span * (i + 0.62) / n; wheels.push([x, y, r]); s.boxFaces(60, x, y, zc + 0.75, 2 * g + 0.2, 0.7, 1, FR.white); }
  } else {
    for (const y of [H - lead * 0.62, H - lead * 0.3, H - lead * 0.1, H]) ys.push(y);
    for (const q of [1, -1] as const) fttLimb(K, x, q, ys, nf, inside, xo, z0, z1, tile);
    const lid = (y: number, up: boolean) => { const w = inside(y, up); ftFace(K, [x - w, y, z0 - 0.24], [x + w, y, z0 - 0.24], [x + w, y, z1 + 0.24], [x - w, y, z1 + 0.24], [0, up ? 1 : -1, 0], up ? FR.offWhite : b.accent); };
    const gaps = bar ? [[G0, bar[0]], [bar[1], G1]] : [[G0, G1]];
    for (const [a, e] of gaps) {
      lid(a, true); lid(e, false); const m = (a + e) / 2, h = e - a, w = inside(m, true);
      if (!bar && w * 2 > h * 1.3) { const n = w * 2 > h * 2.3 ? 3 : 2, r = Math.min(h / 2 - 0.7, w / n - 0.35); for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * 2 * (r + 0.3); wheels.push([X, m, r]); s.boxFaces(51, X, (a + m) / 2, zc + 0.75, 0.6, m - a, 0.7, FR.white); } }
      else { const n = bar ? Math.max(1, Math.min(2, Math.floor(h / (2 * w)))) : kitClamp(Math.floor(h / (2 * w)), 2, 3), r = Math.min(w - 0.45, h / n / 2 - 0.3); for (let i = 0; i < n; i++) { const y = a + h * (i + 0.5) / n; wheels.push([x, y, r]); s.boxFaces(60, x, y, zc + 0.75, 2 * inside(y, true) + 0.2, 0.5, 0.7, FR.white); } }
    }
  }
  wheels.forEach(([wx, wy, r], i) => fttWheel(K, wx, wy, zc, r, M(40 + i) * 2, FR.white));
  ftEnd(K);
};
export const FAIRTOWER_TYPES: Record<string, BuildingType> = {
  ribbonslab: { draw: fttRibbonslab, years: [1958, 1970], width: [12, 44], depth: [8, 14], floors: [3, 9], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  saucertower: { draw: fttSaucertower, years: [1960, 1972], width: [12, 30], depth: [10, 16], floors: [6, 14], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  pylonsign: { draw: fttPylonsign, years: [1960, 1966], width: [10, 24], depth: [9, 16], floors: [1, 1], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 0) },
  roomstack: { draw: fttRoomstack, years: [1967, 1979], width: [11, 34], depth: [9, 14], floors: [2, 8], mats: ["concrete"], mid: true, entries: FT_DOORS(2, 3) },
  plugtower: { draw: fttPlugtower, years: [1968, 1979], width: [11, 30], depth: [9, 16], floors: [5, 13], mats: ["concrete"], mid: true, entries: FT_DOORS(1, 1) },
  windtower: { draw: fttWindtower, years: [1996, 2019], width: [13, 44], depth: [9, 16], floors: [5, 14], mats: ["glass"], mid: true, entries: FT_DOORS(1, 0) },
};
