// Rainier Bay's own drawing (docs/long-day-cities.md, "Rainier Bay"): its blossom, lamps and fronts, its market
// hall, river, landmarks and movers. Every top-level name starts with "rai", "RAI" or "Rai", since the build joins all modules in one
// scope.
import type { CityDress } from "../citydress.ts";
import { BAY } from "../facade.ts";
import { FACE_OF, doorSpot, frontRect } from "../citykit.ts";
import { SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
import { seedOf } from "../contents.ts";
import type { Recipe, Trim, TrimDrawer } from "../contents.ts";
import { MoverPath } from "../citymovers.ts";
import type { MoverPose } from "../citymovers.ts";
import { cityString, stringAcross } from "../citystrings.ts";
import { DC, neonWord, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { NEON_STEADY } from "../signallamps.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";
import { RAI_BOARDS, RAI_CHERRIES, RAI_SIGNS } from "./rainier-bay-look.ts";

const RAI_CREAM = 0xfbeed2, RAI_TEAL = 0x1f9a98, RAI_CORAL = 0xef5a3c, RAI_PINK = 0xf59ab4, RAI_GOLD = 0xf7b733, RAI_NAVY = 0x17395c, RAI_LAMP = 0xf0a038, RAI_POST = 0x1f5f62;
const RAI_OWN = -6, RAI_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const RAI_BRIGHT = [RAI_CORAL, RAI_TEAL, RAI_GOLD, RAI_PINK], RAI_BLOOM = [0xe04a7a, 0xf0c030, 0xf06a3a, 0xc65ad0];

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint (0 +z, 1 +x, 2 -z, 3 -x): u runs along it from its left as the street sees
// it, and o out from it.
interface RaiWall { ax: number; az: number; dx: number; dz: number; len: number }
function raiWall(r: Rect, side: number): RaiWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len };
}
const raiAt = (w: RaiWall, u: number, y: number, o: number): [number, number, number] => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
// A four-sided piece with its left and right edges at u0 and u1, from height y0 and o0 out of the wall to y1 and o1.
function raiQuad(s: Batch, w: RaiWall, u0: number, u1: number, y0: number, y1: number, o0: number, c: number, tile = -1, o1 = o0) {
  s.quad(raiAt(w, u0, y0, o0), raiAt(w, u1, y0, o0), raiAt(w, u1, y1, o1), raiAt(w, u0, y1, o1), c, tile);
}
// The four edges of a thin board on a wall, from o0 to o1 out of it.
function raiRim(s: Batch, w: RaiWall, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: number) {
  raiQuad(s, w, u0, u1, y1, y1, o1, c, -1, o0); raiQuad(s, w, u0, u1, y0, y0, o0, c, -1, o1);
  s.quad(raiAt(w, u0, y0, o0), raiAt(w, u0, y0, o1), raiAt(w, u0, y1, o1), raiAt(w, u0, y1, o0), c, -1);
  s.quad(raiAt(w, u1, y0, o1), raiAt(w, u1, y0, o0), raiAt(w, u1, y1, o0), raiAt(w, u1, y1, o1), c, -1);
}
// One frame of the city's painted cell, `h` tall, its middle at u: 0 the seaplane, 1 the octopus, 2 the
// blossom, 3 the houseboat.
function raiPanel(s: Batch, w: RaiWall, u: number, y: number, h: number, o: number, frame: number) {
  raiQuad(s, w, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("port-rainier-bay", "lit", frame & 3));
}
// A paper lantern or a bulb of `n` sides, `h` tall, that shines in its own colour after dark. One on the front
// of a wall, `w`, has only the sides that face the street.
function raiBead(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, tile = RAI_OWN, n = 4, w?: RaiWall) {
  s.aux.set(0, 0, tile);
  for (let i = 0; i < n; i++) {
    const [ax, az, bx, bz] = [i, i + 1].flatMap((k) => [Math.cos(k * 2 * Math.PI / n) * r, Math.sin(k * 2 * Math.PI / n) * r]), q = [ax + bx, az + bz];
    if (!w || q[1] * w.dx > q[0] * w.dz) for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h / 2, z, c, [q[0], k * 0.5, q[1]], true);
  }
  s.aux.set(0, 0, -1);
}
// A striped awning over a front, sloping down from the wall, its hem lit after dark.
function raiAwning(s: Batch, w: RaiWall, u0: number, u1: number, y: number, o: number, c: number) {
  const n = Math.max(3, Math.round((u1 - u0) / 1.45) | 1), W = (u1 - u0) / n, hi = y + 0.95;
  const strip = (a: number, b: number, low: number, k: number, e: number) => { raiQuad(s, w, a, b, y + 0.36 + e, hi + e, o + e, k, -1, 0.03 + e); raiQuad(s, w, a, b, low, y + 0.36 + e, o + e, k, RAI_OWN); };
  strip(u0, u1, y, c, 0); for (let i = 1; i < n; i += 2) strip(u0 + i * W, u0 + i * W + W, y + 0.08, RAI_CREAM, 0.03);   // (cream stripes laid over the whole)
  s.quad(raiAt(w, u0, y + 0.34, 0.02), raiAt(w, u1, y + 0.34, 0.02), raiAt(w, u1, y + 0.34, o - 0.02), raiAt(w, u0, y + 0.34, o - 0.02), RAI_LAMP, RAI_OWN);
  for (const [u, k] of [[u0, 1], [u1, -1]]) { const p = raiAt(w, u, y + 0.35, 0.02), q = raiAt(w, u, y + 0.35, o), t = raiAt(w, u, hi, 0.02); s.tri(...p, ...q, ...t, c, [-w.dx * k, 0, -w.dz * k]); }
}

// ---- lamps -----------------------------------------------------------------------------------
// A square shaft from half width r0 at y0 to r1 at y1.
function raiShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, -1); }
}
// The streetlight: a teal post with a globe at its head.
function raiLamp(s: Batch, x: number, z: number) {
  pavementObstacle(x, z, 0.2);
  raiShaft(s, x, z, 0.15, 0.08, CURB_H, 6.3, RAI_POST); raiBead(s, x, 6.75, z, 0.42, 1.0, 0xfff0cc, RAI_WARM);
}

// ---- lots ---------------------------------------------------------------------------------------
// What the stock lots that are left get: a market tent over a little shop, and a painted front on a works.
const raiLot: TrimDrawer = (R, _g, s, rnd, t) => {
  const w = raiWall(t, 2), v = Math.floor(rnd() * 64);
  if (R.use === "pavilion") {
    // (The tent is a striped roof with a lit hem.)
    raiAwning(s, w, 0.1, w.len - 0.1, CURB_H + 2.95, 1.3, RAI_BRIGHT[v % 3]);
    const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, hx = (t.x1 - t.x0) / 2 + 0.2, hz = (t.z1 - t.z0) / 2 + 0.2, K = [[-hx, -hz], [0, -hz], [hx, -hz], [hx, 0], [hx, hz], [0, hz], [-hx, hz], [-hx, 0]], y = t.high + 0.03;
    s.quad([x - hx, y, z - hz], [x + hx, y, z - hz], [x + hx, y, z + hz], [x - hx, y, z + hz], RAI_CREAM, -1);
    for (let i = 0; i < 8; i++) { const p = K[i], q = K[(i + 1) % 8]; s.tri(x + p[0], y, z + p[1], x + q[0], y, z + q[1], x, y + 2.4, z, i % 2 ? RAI_CREAM : RAI_BRIGHT[v % 3]); }
  } else { if (v < 16) raiMural(s, raiWall(t, v & 1 ? 1 : 3), v >> 1, t.top); if (R.use === "works") raiWorksFront(s, t, 2, seedOf(R), w.len - raiWorksDoor(w.len), CURB_H); }
};
// One large picture on a works' or a warehouse's plain wall.
function raiMural(s: Batch, w: RaiWall, v: number, top: number) {
  const h = Math.min(4.2, top - 2, (w.len - 1.5) / 1.68);
  if (h > 1.8) raiPanel(s, w, w.len / 2, 1.2, h, 0.07, v);
}
// Where a works' front door is along its wall (city.ts DRAW.lotBuilding): between two of its bays.
const raiWorksDoor = (L: number) => { const n = Math.max(1, Math.round(L / BAY)); return n > 1 ? L * Math.round(n / 2) / n : L / 2; };
// ---- the works' fronts ----------------------------------------------------------------------------
// The outline of a front or a roof over a wall L m long, as [u, height over its eave]: 0 a gable whose slopes ease off, 1 a bowstring's arc, 2 gables in
// a row, 3 a gable raised in its middle for its vents, 4 a gable with one long slope, 5 rolling waves.
function raiOutline(kind: number, L: number): [number, number][] {
  const h = Math.min(2.7, L * 0.2), at = (l: number[][]) => l.map(([u, y]) => [u * L, y * h] as [number, number]);
  if (kind === 1) return Array.from({ length: 6 }, (_, i) => [L * i / 5, h * 0.95 * (1 - (i / 2.5 - 1) ** 2)] as [number, number]);
  if (kind === 2) { const n = Math.max(2, Math.min(3, Math.round(L / 6))), r = Math.min(2.2, L / n * 0.34); return Array.from({ length: 2 * n + 1 }, (_, i) => [L * i / n / 2, i % 2 ? r : 0] as [number, number]); }
  if (kind === 3) return at([[0, 0], [0.32, 0.42], [0.32, 0.82], [0.5, 1.06], [0.68, 0.82], [0.68, 0.42], [1, 0]]);
  if (kind === 4) return at([[0, 0], [0.3, 1], [1, 0]]);
  if (kind === 5) return Array.from({ length: 7 }, (_, i) => [L * i / 6, [0.2, 1, 0.85, 0.2, 1, 0.85, 0.2][i]] as [number, number]);
  return at([[0, 0], [0.22, 0.2], [0.5, 1], [0.78, 0.2], [1, 0]]);
}
// The outline built on a wall from height y: its painted front, its top and its back `deep` m in, and a cream board along its edge.
function raiCrest(s: Batch, w: RaiWall, line: [number, number][], y: number, deep: number, o: number, c: number, roof: number, verge: number) {
  const N = (k: number): [number, number, number] => [-w.dz * k, 0, w.dx * k], tri = (a: number[], b: number[], e: number[], k: number, col: number) => s.tri(...a as [number, number, number], ...b as [number, number, number], ...e as [number, number, number], col, N(k));
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, p] = line[i], [b, q] = line[i + 1]; s.quad(raiAt(w, a, y + p, o), raiAt(w, b, y + q, o), raiAt(w, b, y + q, -deep), raiAt(w, a, y + p, -deep), i % 2 ? shade(roof, 0.95) : roof, -1);
    if (b - a < 0.01) continue;
    for (const [d, k, col] of [[o, 1, c], [-deep, -1, deep > 1 ? c : shade(c, 0.8)]]) { if (p > 0.01) tri(raiAt(w, a, y, d), raiAt(w, b, y + q, d), raiAt(w, a, y + p, d), k, col); if (q > 0.01) tri(raiAt(w, a, y, d), raiAt(w, b, y, d), raiAt(w, b, y + q, d), k, col); }
    const h = 0.24, f = o + 0.03; s.quad(raiAt(w, a, y + p - h, f), raiAt(w, b, y + q - h, f), raiAt(w, b, y + q, f), raiAt(w, a, y + p, f), verge, -1);
  }
}
const RAI_FIR = 0xb87a44;
// The painted front of a works, a dock or a warehouse on its side k: a coloured band at the eaves with waves or petals along it, a gable or another outline
// over that, which is a roof over the whole building where nothing else stands on it, and posts of fir with braces under them. `door` is how far along the wall
// its door is (-1: it has several, and the front keeps to the wall over them) and y0 the wall's foot.
function raiWorksFront(s: Batch, t: Trim, k: number, seed: number, door: number, y0: number) {
  const w = raiWall(t, k), L = w.len, H = (i: number) => hash2(seed, i, 0x5c, 0x3b7), T = t.top, D = k % 2 ? t.x1 - t.x0 : t.z1 - t.z0; if (L < 4) return;
  const c = RAI_WORKS[Math.floor(H(1) * RAI_WORKS.length)], pale = c === RAI_CREAM || c === RAI_GOLD, c2 = pale ? [RAI_CORAL, 0x3f6fa8, RAI_TEAL][Math.floor(H(2) * 3)] : [RAI_CREAM, RAI_GOLD, RAI_CREAM][Math.floor(H(2) * 3)], verge = c === RAI_CREAM ? c2 : RAI_CREAM, e = T + 0.67, o = 0.1; let kind = Math.floor(H(3) * 6); if (kind === 2 && L < 9) kind = 0;
  // The band, and the waves or petals along it.
  raiQuad(s, w, 0.03, L - 0.03, T - 0.3, e, o, c); raiQuad(s, w, 0.03, L - 0.03, T - 0.3, T - 0.3, 0, c, -1, o);
  const clear = t.high - T < 1.35 && kind !== 5 && D > 5, line = raiOutline(kind, L - 0.06).map(([u, y]) => [u + 0.03, y] as [number, number]);
  raiCrest(s, w, line, e, clear ? D - 0.05 : 0.2, o, c, clear ? [0x5a6470, 0x8a4038, 0x4a5a58][Math.floor(H(4) * 3)] : shade(c, 0.85), verge);
  if (clear) for (const u of [0.03, L - 0.03]) { const p = [raiAt(w, u, T + 0.45, o), raiAt(w, u, T + 0.45, 0.05 - D), raiAt(w, u, e, 0.05 - D), raiAt(w, u, e, o)] as const; if (u < 1) s.quad(p[1], p[0], p[3], p[2], c, -1); else s.quad(p[0], p[1], p[2], p[3], c, -1); }
  const near = s.mark(), n = Math.max(2, Math.min(6, Math.round(L / 2.4))), W = L / n, ym = T + 0.14;
  if (H(5) < 0.5) for (let i = 0; i < n; i++) { const u = W * (i + 0.5); s.quad(raiAt(w, u - W * 0.46, ym - 0.24, 0.115), raiAt(w, u + W * 0.46, ym - 0.24, 0.115), raiAt(w, u + W * 0.3, ym + 0.12, 0.115), raiAt(w, u + W * 0.06, ym + 0.3, 0.115), c2, RAI_OWN); }
  else for (let i = 0; i < n; i++) { const u = W * (i + 0.5), r = Math.min(0.62, W * 0.4); s.quad(raiAt(w, u, ym - 0.26, 0.115), raiAt(w, u + r, ym + 0.02, 0.115), raiAt(w, u, ym + 0.3, 0.115), raiAt(w, u - r, ym + 0.02, 0.115), i % 2 ? shade(c2, 0.86) : c2, RAI_OWN); }
  // What is in the gable: a lamplit fan of vents, a bowstring's web, or a round window.
  const top = Math.max(...line.map((q) => q[1])), at = line.find((q) => q[1] === top)!, mid = kind === 1 || kind === 3 || kind === 0 ? L / 2 : at[0];
  if (kind === 1) { const a = L * 0.14, b = L * 0.86, m = 4, hi = (u: number) => e + top * (1 - (2 * u / L - 1) ** 2) - 0.2; raiQuad(s, w, a, b, e + 0.06, e + 0.2, 0.125, verge); for (let i = 0; i < m; i++) { const p = a + (b - a) * i / m, q = a + (b - a) * (i + 1) / m; raiStick(s, w, p, i % 2 ? hi(p) : e + 0.14, q, i % 2 ? e + 0.14 : hi(q), 0.14, 0.14, verge); } }
  else if (kind === 3) raiQuad(s, w, L * 0.35, L * 0.65, e + top * 0.5, e + top * 0.74, 0.125, RAI_LAMP, RAI_OWN);
  else if (kind !== 5) for (const u of kind === 2 ? line.filter((q) => q[1] > 0).map((q) => q[0]) : [mid]) { const r = Math.min(0.75, top * 0.36); if (kind !== 2) raiFan(s, w, u, e + top * 0.12, r + 0.14, 0.125, verge, -1, 4); raiFan(s, w, u, e + top * 0.12 + 0.07, r, 0.14, RAI_LAMP, RAI_OWN, 4); }
  // The posts, clear of the door, under a beam, with a brace on each side of them. (Their heads end under the glass at the wall's top.)
  if (door >= 0) { const m = Math.max(1, Math.min(3, Math.round(L / 5.5))), y1 = y0 + (T - y0) * 0.66, fir = shade(RAI_FIR, H(6) < 0.5 ? 1 : 0.8); raiQuad(s, w, 0.05, L - 0.05, y1 - 0.24, y1, 0.09, fir);
    for (let i = 0; i <= m; i++) { const u = Math.max(0.24, Math.min(L - 0.24, L * i / m)); if (Math.abs(u - door) < 1.75) continue; raiQuad(s, w, u - 0.14, u + 0.14, y0, y1 - 0.24, 0.08, fir); for (const q of [-1, 1]) if (u + q * 1.1 > 0.1 && u + q * 1.1 < L - 0.1) raiStick(s, w, u + q * 0.1, y1 - 1.35, u + q * 1.05, y1 - 0.3, 0.16, 0.065, fir); } }
  s.fineFrom(near);
}
// A flat bar on a wall from (u0, y0) to (u1, y1), th wide.
function raiStick(s: Batch, w: RaiWall, u0: number, y0: number, u1: number, y1: number, th: number, o: number, c: number) {
  if (u1 < u0) [u0, y0, u1, y1] = [u1, y1, u0, y0]; const l = Math.hypot(u1 - u0, y1 - y0) || 1, a = (y1 - y0) / l * th / 2, b = (u1 - u0) / l * th / 2; s.quad(raiAt(w, u0 + a, y0 - b, o), raiAt(w, u1 + a, y1 - b, o), raiAt(w, u1 - a, y1 + b, o), raiAt(w, u0 - a, y0 + b, o), c, -1);
}
const RAI_WORKS = [RAI_CORAL, RAI_TEAL, RAI_GOLD, 0x3f6fa8, RAI_CREAM, 0xe89ab0, 0x7fa88a];

// ---- what hangs on the fronts ------------------------------------------------------------------------
// A wall that signs stand on: u to the right as the street sees it, y up and d out of it.
type RaiFace = (u: number, y: number, d: number) => [number, number, number];
// A flat piece by its corners in order, facing out of the wall. Every corner is in sight of the first.
function raiFlat(s: Batch, P: RaiFace, pts: readonly (readonly [number, number])[], d: number, c: number, tile = -1) {
  const O = P(0, 0, 0), n = P(0, 0, 1).map((v, i) => v - O[i]) as [number, number, number]; s.aux.set(0, 0, tile);
  for (let i = 1; i + 1 < pts.length; i++) s.tri(...P(pts[0][0], pts[0][1], d), ...P(pts[i][0], pts[i][1], d), ...P(pts[i + 1][0], pts[i + 1][1], d), c, n, tile !== -1);
  s.aux.set(0, 0, -1);
}
const raiSign = (s: Batch, P: RaiFace, a: number, e: number, y0: number, y1: number, d: number, c: number, tile = -1) => raiFlat(s, P, [[a, y0], [e, y0], [e, y1], [a, y1]], d, c, tile);
// The emblems on a tile 1 by 1, seen from in front, each a few flat pieces that begin with a paint: 0 the main one, 1 the second and 2 the board's own.
// Five numbers are a disc (its middle, its radius and its sides), six a bar from one point to another with its width, and nine a quad's corners.
const RAI_PETAL = [0, 1, 2, 3, 4].map((i) => { const a = Math.PI * (0.5 + 0.4 * i), at = (r: number, k: number) => [0.5 + Math.cos(a + k) * r, 0.48 + Math.sin(a + k) * r]; return [0, 0.5, 0.48, ...at(0.42, -0.46), ...at(0.5, 0), ...at(0.42, 0.46)]; });
const RAI_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a cherry blossom
  [...RAI_PETAL, [1, 0.5, 0.36, 0.62, 0.48, 0.5, 0.6, 0.38, 0.48]],
  // a salmon
  [[0, 0.967, 0.771, 0.512, 0.733, 0.221, 0.386, 0.673, 0.388], [0, 0.288, 0.41, -0.117, 0.467, 0.12, 0.32, 0.109, 0.043], [0, 0.408, 0.587, 0.579, 0.735, 0.331, 0.818, 0.261, 0.736], [1, 0.341, 0.415, 0.74, 0.56, 0.08], [2, 0.822, 0.513, 0.636, 0.776, 0.05], [2, 0.826, 0.718, 0.04, 4]],
  // the mountain
  [[0, 0, 0.12, 1, 0.12, 0.6, 0.9, 0.42, 0.9], [1, 0.42, 0.9, 0.26, 0.6, 0.4, 0.7, 0.51, 0.9], [1, 0.51, 0.9, 0.4, 0.7, 0.51, 0.54, 0.61, 0.7], [1, 0.51, 0.9, 0.61, 0.7, 0.755, 0.6, 0.6, 0.9], [1, 0.06, 0.03, 0.94, 0.03, 0.06]],
  // a teapot
  [[0, 0.5, 0.36, 0.35, 6], [0, 0.74, 0.26, 0.98, 0.66, 0.86, 0.7, 0.72, 0.5], [1, 0.3, 0.68, 0.7, 0.68, 0.09], [1, 0.24, 0.6, 0.32, 0.92, 0.07], [1, 0.3, 0.92, 0.7, 0.92, 0.07], [1, 0.68, 0.92, 0.76, 0.6, 0.07]],
  // a cup of coffee
  [[0, 0.26, 0.18, 0.62, 0.18, 0.74, 0.6, 0.14, 0.6], [0, 0.1, 0.09, 0.8, 0.09, 0.09], [0, 0.7, 0.52, 0.94, 0.5, 0.08], [0, 0.92, 0.53, 0.86, 0.27, 0.08], [0, 0.88, 0.28, 0.64, 0.28, 0.08], [1, 0.44, 0.67, 0.52, 0.8, 0.08], [1, 0.52, 0.78, 0.44, 0.96, 0.08]],
  // a canoe and its paddle
  [[1, 0.3, 0.36, 0.62, 0.86, 0.06], [1, 0.54, 0.72, 0.64, 0.66, 0.78, 0.92, 0.66, 0.99], [0, 0.16, 0.24, 0.84, 0.24, 0.84, 0.44, 0.16, 0.44], [0, 0.16, 0.44, -0.04, 0.62, 0, 0.38, 0.16, 0.24], [0, 0.84, 0.44, 0.84, 0.24, 1, 0.38, 1.04, 0.62], [2, 0.1, 0.35, 0.9, 0.35, 0.05], [1, 0.02, 0.1, 0.98, 0.1, 0.07]],
  // a seaplane
  [[0, 0.04, 0.6, 0.3, 0.4, 0.84, 0.42, 0.94, 0.58], [0, 0.04, 0.58, 0.24, 0.58, 0.14, 0.88, 0.02, 0.88], [1, 0.34, 0.76, 0.86, 0.76, 0.1], [1, 0.58, 0.72, 0.56, 0.56, 0.06], [0, 0.3, 0.14, 0.82, 0.12, 0.96, 0.28, 0.24, 0.26], [1, 0.58, 0.42, 0.58, 0.26, 0.07], [1, 0.97, 0.36, 0.97, 0.72, 0.05]],
  // a crab
  [[0, 0.2, 0.46, 0.34, 0.24, 0.66, 0.24, 0.8, 0.46], [0, 0.2, 0.46, 0.8, 0.46, 0.66, 0.64, 0.34, 0.64], [0, 0.32, 0.52, 0.3, 0.96, 0.16, 0.74, 0.01, 0.9], [0, 0.68, 0.52, 0.99, 0.9, 0.84, 0.74, 0.7, 0.96], [0, 0.26, 0.4, 0.02, 0.36, 0.07], [0, 0.32, 0.3, 0.12, 0.08, 0.07], [0, 0.74, 0.4, 0.98, 0.36, 0.07], [0, 0.68, 0.3, 0.88, 0.08, 0.07]],
  // an umbrella
  [[0, 0.5, 0.98, 0.14, 0.82, 0.01, 0.46, 0.28, 0.54], [1, 0.5, 0.98, 0.28, 0.54, 0.5, 0.46, 0.72, 0.54], [0, 0.5, 0.98, 0.72, 0.54, 0.99, 0.46, 0.86, 0.82], [1, 0.5, 0.5, 0.5, 0.06, 0.06], [1, 0.5, 0.06, 0.68, 0.06, 0.06], [1, 0.67, 0.04, 0.67, 0.2, 0.06]],
  // an apple
  [[0, 0.5, 0.12, 0.5, 0.68, 0.28, 0.76, 0.05, 0.56], [0, 0.5, 0.12, 0.05, 0.56, 0.12, 0.2, 0.34, 0.03], [0, 0.5, 0.12, 0.95, 0.56, 0.72, 0.76, 0.5, 0.68], [0, 0.5, 0.12, 0.66, 0.03, 0.88, 0.2, 0.95, 0.56], [1, 0.5, 0.64, 0.46, 0.92, 0.07], [1, 0.52, 0.76, 0.76, 0.76, 0.9, 0.98, 0.66, 0.96], [2, 0.2, 0.5, 0.26, 0.28, 0.07]],
  // a tulip
  [[1, 0.5, 0, 0.5, 0.5, 0.07], [1, 0.5, 0.02, 0.52, 0.2, 0.86, 0.52, 0.76, 0.16], [1, 0.5, 0.02, 0.24, 0.16, 0.14, 0.52, 0.48, 0.2], [0, 0.5, 0.42, 0.5, 0.74, 0.22, 0.98, 0.24, 0.56], [0, 0.5, 0.42, 0.76, 0.56, 0.78, 0.98, 0.5, 0.74], [0, 0.5, 0.5, 0.64, 0.76, 0.5, 0.98, 0.36, 0.76]],
  // a ferry's wheel
  [[0, 0.5, 0.5, 0.38, 6], [2, 0.5, 0.5, 0.26, 6], [0, 0.5, 0.01, 0.5, 0.99, 0.09], [0, 0.08, 0.255, 0.92, 0.745, 0.09], [0, 0.08, 0.745, 0.92, 0.255, 0.09], [1, 0.5, 0.5, 0.13, 4]],
];
const raiBoardOf = (v: number) => RAI_BOARDS[Math.floor(v / RAI_SIGNS) % RAI_BOARDS.length];
// The paints on a board of colour c, and its edge.
const raiPaints = (c: number) => (c === 0xf2e6cc ? [0xd8402c, 0x1f6f78, c, 0x1f5f62] : c === 0xf0b030 ? [RAI_NAVY, 0xc8362a, c, 0x6a3a2c] : [RAI_CREAM, c === 0xe0482c ? 0xffc84a : c === 0x3a2c28 ? 0xf0684a : RAI_GOLD, c, c === 0x3a2c28 ? 0xe0482c : RAI_CREAM]);
// An emblem h m square about (u, y).
function raiEmblem(s: Batch, P: RaiFace, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  RAI_EMBLEMS[k].forEach((e, n) => {
    const at = (p: number, q: number) => [u + (p - 0.5) * h, y + (q - 0.5) * h] as const, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length === 5) raiFlat(s, P, Array.from({ length: e[4] }, (_, i) => { const f = (i + 0.5) / e[4] * Math.PI * 2; return at(e[1] + Math.cos(f) * e[3], e[2] + Math.sin(f) * e[3]); }), o, c, RAI_OWN);
    else if (e.length === 6) { const l = Math.hypot(e[3] - e[1], e[4] - e[2]), a = (e[4] - e[2]) / l * e[5] / 2, b = (e[3] - e[1]) / l * e[5] / 2; raiFlat(s, P, [at(e[1] + a, e[2] - b), at(e[3] + a, e[4] - b), at(e[3] - a, e[4] + b), at(e[1] - a, e[2] + b)], o, c, RAI_OWN); }
    else raiFlat(s, P, [at(e[1], e[2]), at(e[3], e[4]), at(e[5], e[6]), at(e[7], e[8])], o, c, RAI_OWN);
  });
}
// The pieces of a raiFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type RaiHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A wall sign: a painted board under a little roof whose ends lift, or a plank with round ends. Its emblem has petals or small waves on either side.
const raiPlank: RaiHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: RaiFace = (u, y, d) => [w / 2 - u, y, -o - d], c = raiBoardOf(v), paints = raiPaints(c), roofed = (v + Math.floor(v / RAI_SIGNS)) % 2 === 0, h = (y1 - y0) * (roofed ? 0.82 : 1), yt = y0 + h, m = (a + e) / 2, ym = (y0 + yt) / 2, f = 0.05;
  if (roofed) { raiSign(s, P, a, e, y0, yt, 0.07, paints[3]); raiSign(s, P, a + f, e - f, y0 + f, yt, 0.085, c, RAI_OWN); }
  else for (const [g, d, k, tile] of [[0, 0.07, paints[3], -1], [f, 0.085, c, RAI_OWN]]) { const q = h * 0.3; raiFlat(s, P, [[a + q, y0 + g], [e - q, y0 + g], [e - g * 1.2, y0 + h * 0.32], [e - g * 1.2, yt - h * 0.32], [e - q, yt - g], [a + q, yt - g], [a + g * 1.2, yt - h * 0.32], [a + g * 1.2, y0 + h * 0.32]], d, k, tile); }
  const fine = s.mark(), z = h * (roofed ? 0.84 : 0.88); raiEmblem(s, P, m, ym - (roofed ? h * 0.02 : 0), z, 0.1, v % RAI_SIGNS, paints);
  s.quad(P(a + h * 0.3, y0, 0), P(e - h * 0.3, y0, 0), P(e - h * 0.3, y0, 0.07), P(a + h * 0.3, y0, 0.07), paints[3], -1);
  for (const k of [-1, 1]) for (const j of [0, 1]) { const u = m + k * (z * 0.72 + j * h * 0.5), r = h * 0.19; if (Math.abs(u - m) + r > (e - a) / 2 - h * 0.24) continue; raiFlat(s, P, v % 3 ? [[u - r, ym], [u, ym - r * 0.62], [u + r, ym], [u, ym + r * 0.62]] : [[u - r, ym - r * 0.5], [u + r, ym - r * 0.5], [u + r * 0.7, ym + r * 0.2], [u + r * 0.1, ym + r * 0.7]], 0.1, paints[j ? 0 : 1], RAI_OWN); }
  if (roofed) {   // Its roof is one slope, lifted at both ends.
    const L = [[a - 0.05, 0.09], [a + h * 0.45, 0], [e - h * 0.45, 0], [e + 0.05, 0.09]], t = raiRoofFor(c), yb = yt - 0.02;
    for (let i = 0; i < 3; i++) { const [p, g] = L[i], [q, k] = L[i + 1]; s.quad(P(p, yb + g + 0.06, 0.36), P(q, yb + k + 0.06, 0.36), P(q, y1 + k * 0.6 - 0.02, 0), P(p, y1 + g * 0.6 - 0.02, 0), i === 1 ? t : shade(t, 1.1), -1); s.quad(P(p, yb + g, 0.36), P(q, yb + k, 0.36), P(q, yb + k + 0.06, 0.36), P(p, yb + g + 0.06, 0.36), RAI_CREAM, -1); s.quad(P(p, yb + g, 0), P(q, yb + k, 0), P(q, yb + k, 0.36), P(p, yb + g, 0.36), RAI_LAMP, RAI_OWN); }
  }
  s.fineFrom(fine);
};
const raiRoofFor = (c: number) => (c === 0x2f8f8f || c === 0x3f6fa8 ? 0x8a4038 : 0x3f5f66);
// A sign that hangs from a red arm over the pavement, its emblem on both sides: the shape of a paper lantern, a petal, or a fish that looks up the
// street. Each outline runs round from its foot in shares of its height, and goes with the emblem's place and size.
const RAI_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { at: [[-0.28, 0.06], [0.28, 0.06], [0.48, 0.3], [0.48, 0.7], [0.28, 0.94], [-0.28, 0.94], [-0.48, 0.7], [-0.48, 0.3]], y: 0.5, k: 0.68 },
  { at: [[0, 0], [0.38, 0.28], [0.5, 0.66], [0.3, 1], [0, 0.88], [-0.3, 1], [-0.5, 0.66], [-0.38, 0.28]], y: 0.53, k: 0.6 },
  { at: [[0.02, 0.14], [0.36, 0.26], [0.6, 0.5], [0.36, 0.74], [0.02, 0.86], [-0.34, 0.62], [-0.34, 0.38]], y: 0.5, k: 0.54 },
];
const raiHanger: RaiHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = raiBoardOf(v), paints = raiPaints(c), k0 = v % RAI_SIGNS, j = k0 === 1 ? 0 : k0 === 0 ? 1 : (k0 + Math.floor(v / RAI_SIGNS)) % 3, H = RAI_HANGERS[j], zm = -o - 0.2 - h * 0.56, y = y1 + 0.12, side = (k: number): RaiFace => (u, q, d) => [x + k * (0.035 + d), q, zm - k * u], mid = j === 2 ? 0.08 : 0;
  // (The outline is the same in the street for both sides, so a fish's nose points away from the wall on each.)
  for (const k of [-1, 1]) { const P = side(k), pts = H.at.map(([p, q]) => [p * k * h, y0 + q * h] as const); raiFlat(s, P, pts, 0, c, RAI_OWN); if (j === 2) raiFlat(s, P, [[-0.3, 0.5], [-0.6, 0.86], [-0.52, 0.5], [-0.6, 0.14]].map(([p, q]) => [p * k * h, y0 + q * h] as const), 0.004, paints[1], RAI_OWN); }
  const fine = s.mark();
  for (const k of [-1, 1]) raiEmblem(s, side(k), mid * k * h, y0 + H.y * h, h * H.k, 0.012, k0, paints);
  // Its edge away from the wall, and a lantern's two rims.
  const out = H.at.filter(([p]) => p > 0.1).sort((p, q) => p[1] - q[1]); for (let i = 0; i + 1 < out.length; i++) { const [p, q] = out[i], [g, f] = out[i + 1]; s.quad([x + 0.035, y0 + q * h, zm - p * h], [x - 0.035, y0 + q * h, zm - p * h], [x - 0.035, y0 + f * h, zm - g * h], [x + 0.035, y0 + f * h, zm - g * h], paints[3], -1); }
  // The arm, and the stay that carries it.
  const red = 0xc8362a, zo = zm - h * 0.42; s.boxFaces(11, x, y, (zo - o) / 2, 0.05, 0.06, -zo - o, red); s.boxFaces(3, x, y1 + 0.02, zm, 0.03, 0.18, 0.03, red);
  s.fineFrom(fine);
};
// A small square lantern by a door: lamplit paper between dark posts, under a cap whose edge reaches out.
const raiDoorLamp: RaiHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.2, fine = s.mark(), dark = 0x3a2c28, ring = (yb: number, r0: number, yt: number, r1: number, c: number, tile = -1) => { const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [p, q] = K[i], [g, f] = K[(i + 1) % 4]; if (q + f === 2) continue; s.quad([x + p * r0, yb, z + q * r0], [x + g * r0, yb, z + f * r0], [x + g * r1, yt, z + f * r1], [x + p * r1, yt, z + q * r1], c, tile); } };
  s.boxFaces(35, x, y0 + 0.02, -o - 0.02, 0.12, 0.42, 0.04, dark); s.boxFaces(3, x, y0 + 0.14, -o - 0.06, 0.05, 0.05, 0.12, dark);
  ring(y0 - 0.17, 0.115, y0 + 0.17, 0.115, 0xffcf80, RAI_OWN); ring(y0 - 0.22, 0.13, y0 - 0.17, 0.13, dark); ring(y0 + 0.17, 0.2, y0 + 0.215, 0.2, 0xc8362a); ring(y0 + 0.215, 0.2, y0 + 0.32, 0.04, dark);
  for (const k of [-1, 1]) s.boxFaces(32, x + k * 0.1, y0, z - 0.105, 0.03, 0.34, 0.03, dark); s.quad([x + 0.086, y0 - 0.014, z - 0.121], [x - 0.086, y0 - 0.014, z - 0.121], [x - 0.086, y0 + 0.014, z - 0.121], [x + 0.086, y0 + 0.014, z - 0.121], dark, -1);
  s.fineFrom(fine);
};
const RAI_HUNG: readonly (RaiHung | null)[] = [null, raiPlank, raiHanger, raiDoorLamp];

// ---- docks and works ----------------------------------------------------------------------------
// A dock has a picture on one shut door that no truck uses.
const raiDock: TrimDrawer = (R, _g, s, _rnd, t) => {
  const L = R.L as DockLayout, side = L.side, H = dockDoorH(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const f = FACE_OF[side], w = raiWall(frontRect(side, L.a0, L.a1, L.wall, 39.5), f), [ex, ez] = frontPt(side, L.a0, L.wall);
  if (L.deep) raiWorksFront(s, t, t.front, Math.floor(L.look * 1e6), -1, 0);
  const i = L.bays.findIndex((_, i) => !used.includes(i) && hash2(Math.floor(L.look * 1e6), i, 0x77, 0) >= 0.18);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  if (i < 0) return;
  const h = Math.min(H - 0.3, dockDoorW(L) * 2 / 1.68 - 0.1), b = L.bays[i];
  raiPanel(s, w, Math.hypot(ex - w.ax, ez - w.az) > 1 ? L.a1 - b : b - L.a0, DOCK_PLATFORM + (H - h) / 2, h, 0.125, v);
};
const raiWorks: TrimDrawer = (R, _g, s, _rnd, t) => { raiMural(s, raiWall(t, ((R.yardSide as number) + 1) % 4), Math.floor(t.top * 100), t.top); raiWorksFront(s, t, R.yardSide as number, seedOf(R), -1, CURB_H); };

// ---- streets ------------------------------------------------------------------------------------
function raiString(R: Recipe, _g: Batch, s: Batch) {
  stringAcross(s, R.half as number, 8.5, RAI_POST, { hang: "lantern", colors: [...RAI_BRIGHT, RAI_CREAM], every: 2, size: 1.05, sag: 0.4 });
}
// A body of six sides swept along points [x, y, z, half width, half height] that lie in one upright plane
// across x: a fish, a canoe's hull.
function raiSweep(s: Batch, P: number[][], cols: number[], tile = -1) {
  const ring = (i: number) => {
    const [x, y, z, w, h] = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1, ny = (b[2] - a[2]) / l, nz = -(b[1] - a[1]) / l;
    return [[w, 0], [w * 0.6, h], [-w * 0.6, h], [-w, 0], [-w * 0.6, -h], [w * 0.6, -h]].map(([q, k]) => [x + q, y + ny * k, z + nz * k]);
  };
  for (let i = 0; i + 1 < P.length; i++) {
    const A = ring(i), B = ring(i + 1), m = P[i], n = P[i + 1], cx = (m[0] + n[0]) / 2, cy = (m[1] + n[1]) / 2, cz = (m[2] + n[2]) / 2;
    s.aux.set(0, 0, tile);
    for (let k = 0; k < 6; k++) {
      const p = A[k], q = A[(k + 1) % 6], t = B[(k + 1) % 6], u = B[k], out = [(p[0] + t[0]) / 2 - cx, (p[1] + t[1]) / 2 - cy, (p[2] + t[2]) / 2 - cz] as const, c = cols[k < 2 || k === 5 ? (i + k) % cols.length : (i + 5 - k) % cols.length];
      s.tri(p[0], p[1], p[2], q[0], q[1], q[2], t[0], t[1], t[2], c, out, true); s.tri(p[0], p[1], p[2], t[0], t[1], t[2], u[0], u[1], u[2], c, out, true);
    }
    s.aux.set(0, 0, -1);
  }
}
// Two fish that leap from either pavement and meet nose to nose over the road, a lantern between them.
const RAI_FISH_H = 20.2;
function raiFish(R: Recipe, _g: Batch, s: Batch) {
  const half = R.half as number, cols = [[RAI_CORAL, 0xff8a5c, RAI_CREAM], [RAI_TEAL, 0x5fd0c4, RAI_CREAM], [RAI_GOLD, 0xffd98a, RAI_CORAL]][(R.v as number) % 3];
  overhead(-1.2, 0.8 - half, 1.2, half - 0.8);
  for (const k of [-1, 1]) {
    pavementObstacle(0, k * half, 0.85);
    raiShaft(s, 0, k * half, 0.8, 0.7, 0, 1.1, RAI_NAVY); s.quad([-0.7, 1.1, k * half + 0.7], [0.7, 1.1, k * half + 0.7], [0.7, 1.1, k * half - 0.7], [-0.7, 1.1, k * half - 0.7], RAI_CREAM, RAI_WARM);
    const at = (u: number) => { const a = u * Math.PI / 2 * 0.97; return [0, 1.1 + Math.sin(a) * (RAI_FISH_H - 1.1), k * half * Math.cos(a)]; };
    const P = [[0, 0.16, 0.2], [0.1, 0.2, 0.3], [0.24, 0.42, 0.62], [0.42, 0.66, 0.95], [0.6, 0.8, 1.15], [0.78, 0.74, 1.05], [0.92, 0.5, 0.75], [1, 0.01, 0.01]].map(([u, w, h]) => [...at(u), w, h]);
    raiSweep(s, P, cols, RAI_OWN);
    // Its tail fin spread at the foot, and its eyes.
    const z = k * half; for (const q of [0.8, -1.1]) for (const f of [-1, 1]) s.tri(f * 0.02, 3.6, z * 0.995, f * 0.02, 1.3, z - k * 0.1, f * 0.02, 1.95, z + k * q, cols[0], [f, 0, 0]);
    const e = at(0.88); for (const f of [-1, 1]) raiBead(s, f * 0.6, e[1] + 0.15, e[2], 0.26, 0.56, RAI_NAVY, -1);
  }
  raiBead(s, 0, RAI_FISH_H + 0.6, 0, 0.8, 1.7, 0xfff0cc, RAI_WARM);
}
function raiCanoe(s: Batch, x: number, y: number, z: number, len: number, c: number, c2: number) {
  // (Swept along z, then turned to lie along x, as a rack and a wall hold one.)
  const n0 = s.mark(); raiSweep(s, [[-0.5, 0.01, 0.01], [-0.25, 0.42, 0.34], [0.25, 0.42, 0.34], [0.5, 0.01, 0.01]].map(([u, w, h]) => [0, y + Math.abs(u) * 0.5, u * len, w, h]), [c, c, c2]);
  s.transformFrom(n0, { ox: x, oz: z, rot: Math.PI / 2 });
}
// A rack of canoes behind the pavement, under a lit sign of its own.
function raiRack(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number;
  for (const x of [-2, 2]) raiShaft(s, x, 0.35, 0.09, 0.09, CURB_H, 3.5, RAI_CREAM);
  for (let i = 0; i < 3; i++) raiCanoe(s, 0, 0.85 + i * 1.1, -0.1, 5.8, RAI_BRIGHT[(v + i) % 4], i % 2 ? RAI_NAVY : RAI_CREAM);
  for (const x of [-2, 2]) raiBead(s, x, 3.85, 0.35, 0.3, 0.7, RAI_BRIGHT[(v + 3) % 4]);
}
// A market stall: a striped canopy on posts over heaps of fruit and flowers, with bulbs at its front.
function raiStall(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, w = raiWall({ x0: -1.9, x1: 1.9, z0: 0.2, z1: 1.2 }, 2), c = RAI_BRIGHT[v % 3];
  raiAwning(s, w, 0, w.len, 2.4, 1.5, c); s.quad([-1.9, 2.75, 1.2], [1.9, 2.75, 1.2], [1.9, 3.35, 0.2], [-1.9, 3.35, 0.2], c, -1);
  s.quad([-1.9, 2.75, 0.2], [1.9, 2.75, 0.2], [1.9, 2.75, 1.2], [-1.9, 2.75, 1.2], RAI_CREAM, -1);
  for (const k of [-1, 1]) s.tri(k * 1.9, 2.75, 0.2, k * 1.9, 2.75, 1.2, k * 1.9, 3.35, 0.2, c, [k, 0, 0], true);
  for (const x of [-1.8, 1.8]) for (const z of [-1.2, 1.1]) raiShaft(s, x, z, 0.06, 0.06, CURB_H, 2.75, RAI_CREAM);
  s.boxOpen(3, 0, 0.55, 0.1, 3.5, 0.8, 1.5, shade(c, 0.8)); s.boxOpen(2, 0, 1.9, 1.1, 3.6, 1.9, 0.06, RAI_CREAM);
  for (let i = 0; i < 4; i++) s.ico(-1.3 + i * 0.87, 1.05, 0.05, 0.5, [0xf06a2a, 0xe04a7a, 0xf0c030, 0x7ac04a, 0xc83a3a][(i + v) % 5], 0.7, i);
  for (const x of [-1.2, 0, 1.2]) raiBead(s, x, 2.15, -1.1, 0.16, 0.4, RAI_GOLD);
}
// Tulips in rows along the street, a colour to a row; pumpkins' orange in autumn, and bare earth in winter.
function raiTulips(R: Recipe, _g: Batch, s: Batch) {
  const w = R.w as number, d = R.d as number, K = DC.plan.climate, bare = K?.season === "winter" || K?.snowCover, n = Math.round(d / 3);
  for (let i = 0; i < n; i++) {
    const z = 1 + i * 3, c = bare ? 0x6a5442 : K?.season === "autumn" ? [0xe8802a, 0x8a9a3a][i % 2] : [0xe03a3a, 0xf7c733, 0xf06a9a, 0xfbeed2, 0x9a4ac0][(i + (R.v as number)) % 5], h = bare ? 0.2 : 0.75;
    // (A bank with all four sides sloped, so that a row is solid from its ends too.)
    const X = w / 2, T = X - h * 0.67, side = shade(c, 0.85), A = (x: number, y: number, q: number): [number, number, number] => [x, y, z + q];
    s.quad(A(X, 0, 0), A(-X, 0, 0), A(-T, h, 0.5), A(T, h, 0.5), side, -1); s.quad(A(T, h, 0.5), A(-T, h, 0.5), A(-T, h, 1.5), A(T, h, 1.5), c, -1); s.quad(A(-X, 0, 2), A(X, 0, 2), A(T, h, 1.5), A(-T, h, 1.5), side, -1);
    s.quad(A(X, 0, 2), A(X, 0, 0), A(T, h, 0.5), A(T, h, 1.5), side, -1); s.quad(A(-X, 0, 0), A(-X, 0, 2), A(-T, h, 1.5), A(-T, h, 0.5), side, -1);
  }
}

// ---- the river ----------------------------------------------------------------------------------
// A houseboat on the water at y -1.5: local +x runs along the quay and +z out over the river.
function raiBoat(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, floors = R.floors as number, Y = -1.5, c = [0xef5a3c, 0x1f9a98, 0xf7b733, 0x4f86c8, 0xf59ab4, 0xfbeed2][v % 6], trim = v % 6 === 5 ? RAI_CORAL : RAI_CREAM, L = 11, B = 5;
  s.box(0, Y + 0.4, 0, L, 0.8, B, v % 2 ? RAI_NAVY : 0x6a4636); s.box(0, Y + 0.85, 0, L + 0.3, 0.1, B + 0.3, RAI_CREAM);
  let y = Y + 0.9;
  for (let f = 0; f < floors; f++) {
    const l = f ? L * 0.62 : L * 0.8, x0 = -L / 2 + 0.3, r = { x0, x1: x0 + l, z0: -B / 2 + 0.45, z1: B / 2 - 0.45 }, h = 2.7;
    s.box((r.x0 + r.x1) / 2, y + h / 2, 0, l, h, r.z1 - r.z0, f ? shade(c, 1.12) : c); s.box((r.x0 + r.x1) / 2, y + h + 0.06, 0, l + 0.5, 0.14, B - 0.4, trim);
    for (const side of [0, 2]) { const w = raiWall(r, side), n = f ? 2 : 3; for (let i = 0; i < n; i++) { const u = (i + 0.5) * l / n; raiQuad(s, w, u - 0.75, u + 0.75, y + 0.75, y + 2.1, 0.03, 0xffd890, RAI_WARM); } raiQuad(s, w, 0.2, l - 0.2, y + 0.4, y + 0.68, 0.05, RAI_BLOOM[(v + f) % 4], RAI_OWN); }
    y += h + 0.13;
  }
  const l = floors > 1 ? L * 0.62 : L * 0.8;
  s.prism(-L / 2 + 0.3 + l / 2, y + 0.75, 0, l + 0.5, 1.5, B - 0.4, [0x5a6470, 0x8a4038][v % 2]);
}
// A seaplane about its own middle at the height of its wing's root, its nose along +x: 12 m long and 14 across.
function raiPlaneShape(b: Batch, c: number, lit: boolean, k = 1) {
  const n0 = b.mark(), T = (t: number) => b.aux.set(0, 0, lit ? t : -1);
  b.boxR(0.3, 0, 0, 2.2, 0.28, 14, c, 0, 0, 0);
  for (const z of [-5.6, 5.6]) b.box(0.3, 0, z, 2.24, 0.32, 1.6, RAI_CREAM);
  b.box(0.4, -1, 0, 5.6, 1.7, 1.6, RAI_CREAM); b.box(0.4, -1.1, 0, 5.64, 0.5, 1.64, c); b.boxR(-4.4, -0.85, 0, 4.6, 0.95, 1, RAI_CREAM, 0, 0, -0.1);
  b.cone(3.9, -1.05, 0, 0.95, 1.6, c, 6, 0, 0, -Math.PI / 2); b.box(-6.2, 0.35, 0, 1.4, 2.6, 0.22, c); b.box(-6.1, -0.3, 0, 1.3, 0.18, 4.6, c);
  T(RAI_WARM); b.box(1.9, -0.55, 0, 1.6, 0.7, 1.66, 0x3f6f96); T(-1);
  for (const z of [-1.9, 1.9]) { b.box(0.5, -3.1, z, 7, 0.7, 0.8, c); for (const x of [-1, 1.8]) b.boxR(x, -2.1, z * 0.7, 0.14, 1.9, 0.14, 0x3a3d40, z > 0 ? -0.5 : 0.5, 0, 0); }
  T(RAI_OWN); b.box(0.3, 0.02, -7.1, 0.7, 0.5, 0.5, 0xff3a2a); b.box(0.3, 0.02, 7.1, 0.7, 0.5, 0.5, 0x3aff6a); b.box(-6.9, 1.46, 0, 0.5, 0.5, 0.5, 0xffffff); T(-1);
  if (k !== 1) b.scaleFrom(n0, k, 0, 0, 0);
}
function raiPlane(R: Recipe, _g: Batch, s: Batch) { const n0 = s.mark(); raiPlaneShape(s, RAI_BRIGHT[(R.v as number) % 3], true); s.liftFrom(n0, 2); }

// ---- the Market Hall ----------------------------------------------------------------------------
// A half-round fan standing on a wall, its middle at (u, y).
function raiFan(s: Batch, w: RaiWall, u: number, y: number, r: number, o: number, c: number, tile: number, n = 6) {
  s.aux.set(0, 0, tile);
  for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n; s.tri(...raiAt(w, u, y, o), ...raiAt(w, u - Math.cos(a) * r, y + Math.sin(a) * r, o), ...raiAt(w, u - Math.cos(b) * r, y + Math.sin(b) * r, o), c, [-w.dz, 0, w.dx], true); }
  s.aux.set(0, 0, -1);
}
const RAI_BRICK = 0xb8503c;
// Its walls stand on `pts`, which run as facadeBox's corners do: south-west, south-east, north-east, north-west.
function raiHall(R: Recipe, _g: Batch, s: Batch) {
  const P = R.pts as [number, number][], E = 7.6, N0 = 9.6, N1 = 11.4, TOP = 17.5, IN = 0.19;
  const at = (i: number, k: number): [number, number] => { const [a, b, c, d] = P, u = i, v = k; return [0, 1].map((q) => (a[q] * (1 - u) + b[q] * u) * (1 - v) + (d[q] * (1 - u) + c[q] * u) * v) as [number, number]; };   // (u from west to east, v from south to north)
  const wall = (p: number[], q: number[]): RaiWall => { const len = Math.hypot(q[0] - p[0], q[1] - p[1]); return { ax: p[0], az: p[1], dx: (q[0] - p[0]) / len, dz: (q[1] - p[1]) / len, len }; };
  for (let i = 0; i < 4; i++) {
    const w = wall(P[i], P[(i + 1) % 4]), L = w.len, n = 5;
    raiQuad(s, w, 0, L, 0, E, 0, RAI_BRICK); raiQuad(s, w, 0, L, E - 0.5, E, 0.14, RAI_CREAM); raiQuad(s, w, 0, L, E, E, 0.14, RAI_CREAM, -1, -0.3);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * L / n, h = L / n * 0.36;
      raiQuad(s, w, u - h - 0.4, u + h + 0.4, CURB_H, 3.9, 0.04, RAI_CREAM); raiFan(s, w, u, 3.9, h + 0.4, 0.04, RAI_CREAM, -1);
      raiQuad(s, w, u - h, u + h, CURB_H, 3.9, 0.055, RAI_LAMP, RAI_OWN); raiFan(s, w, u, 3.9, h, 0.055, 0x3fa8b4, RAI_OWN);
    }
    raiAwning(s, w, 0.4, L - 0.4, CURB_H + 3.05, 1.4, [RAI_TEAL, RAI_CORAL, RAI_TEAL, RAI_GOLD][i]);
  }
  // The lean-to roofs up to the nave, its lit strip of windows, and its gabled roof with a glass ridge.
  const V = (u: number, v: number, y: number): [number, number, number] => { const [x, z] = at(u, v); return [x, y, z]; };
  const W0 = IN, W1 = 1 - IN, roof = 0x5a6470;
  s.quad(V(0, 1, E), V(0, 0, E), V(W0, 0, N0), V(W0, 1, N0), roof, -1); s.quad(V(1, 0, E), V(1, 1, E), V(W1, 1, N0), V(W1, 0, N0), roof, -1);
  s.quad(V(W0, 1, N0), V(W0, 0, N0), V(W0, 0, N1), V(W0, 1, N1), RAI_LAMP, RAI_OWN); s.quad(V(W1, 0, N0), V(W1, 1, N0), V(W1, 1, N1), V(W1, 0, N1), RAI_LAMP, RAI_OWN);
  for (const [a, b, y0, y1, c, t] of [[0, 0.42, N1, TOP - 0.95, RAI_TEAL, -1], [0.42, 0.5, TOP - 0.95, TOP, 0xd8f0f0, RAI_WARM]] as const) {
    const u = (k: number) => W0 + (W1 - W0) * k;
    s.quad(V(u(a), 1, y0), V(u(a), 0, y0), V(u(b), 0, y1), V(u(b), 1, y1), c, t); s.quad(V(u(1 - a), 0, y0), V(u(1 - a), 1, y0), V(u(1 - b), 1, y1), V(u(1 - b), 0, y1), c, t);
  }
  for (const v of [0, 1]) {
    const w = v ? wall(P[2], P[3]) : wall(P[0], P[1]), L = w.len, f: [number, number, number] = [-w.dz, 0, w.dx], a = L * IN, b = L * (1 - IN);
    const T = (p: number[], q: number[], r: number[]) => s.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], RAI_BRICK, f);
    T(raiAt(w, 0, E, 0), raiAt(w, a, E, 0), raiAt(w, a, N0, 0)); T(raiAt(w, L, E, 0), raiAt(w, b, E, 0), raiAt(w, b, N0, 0));
    raiQuad(s, w, a, b, E, N1, 0, RAI_BRICK); T(raiAt(w, a, N1, 0), raiAt(w, b, N1, 0), raiAt(w, L / 2, TOP, 0));
    raiFan(s, w, L / 2, N1 - 0.6, 4.6, 0.03, RAI_CREAM, -1, 8); raiFan(s, w, L / 2, N1 - 0.6, 4.1, 0.05, 0x3fa8b4, RAI_OWN, 8);
  }
  // PUBLIC MARKET in red neon along the north and east edges of the roof, each word on its own board.
  for (const i of [2, 1]) {
    const w = wall(P[i], P[(i + 1) % 4]), o = 0.25;
    ["PUBLIC", "MARKET"].forEach((word, k) => {
      const u = w.len * (i === 1 ? 0.2 + k * 0.4 : 0.36 + k * 0.4), y = E + 0.5, hw = 7.1, [x, , z] = raiAt(w, u, y, o), q = raiAt(w, u, y, o + 0.02);
      raiQuad(s, w, u - hw, u + hw, y - 0.35, y + 3.15, o, RAI_NAVY); raiQuad(s, w, u + hw, u - hw, y - 0.35, y + 3.15, o - 0.12, RAI_NAVY); raiRim(s, w, u - hw, u + hw, y - 0.35, y + 3.15, o - 0.12, o, RAI_NAVY);
      for (const [a, b] of [[y - 0.35, y - 0.12], [y + 2.92, y + 3.15]]) raiQuad(s, w, u - hw, u + hw, a, b, o + 0.03, RAI_GOLD, RAI_OWN);
      neonWord(DC.lamps, s, q[0], y, q[2], w.dx, w.dz, -w.dz, w.dx, word, 2.6, 0xff4030, NEON_STEADY, (x + z) % 7, false);
    });
  }
}

// ---- landmarks ----------------------------------------------------------------------------------
// The hall's clock tower: brick to its belfry, four lit faces, and a pointed copper roof.
const RAI_TOWER: [number, number] = [712, 329];
const raiSides = (hw: number) => [0, 1, 2, 3].map((i) => raiWall({ x0: -hw, z0: -hw, x1: hw, z1: hw }, i));
function raiDisc(b: Batch, w: RaiWall, u: number, y: number, r: number, o: number, c: number, n = 12) {
  for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, d = (i + 1) / n * 2 * Math.PI; b.tri(...raiAt(w, u, y, o), ...raiAt(w, u + Math.cos(a) * r, y + Math.sin(a) * r, o), ...raiAt(w, u + Math.cos(d) * r, y + Math.sin(d) * r, o), c, [-w.dz, 0, w.dx]); }
}
function raiHands(b: Batch, w: RaiWall, y: number, o: number, c: number) {
  for (const [a, l] of [[0.5, 1.6], [2.3, 2.1]]) { const p = raiAt(w, w.len / 2 + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, o); b.boxR(p[0], p[1], p[2], l, 0.36, 0.06, c, 0, Math.atan2(-w.dz, w.dx), a); }
}
function raiTower(b: Batch) {
  for (const w of raiSides(3.5)) {
    raiQuad(b, w, 0, 7, 0, 33, 0, RAI_BRICK); for (const u of [0.45, 6.55]) raiQuad(b, w, u - 0.45, u + 0.45, 0, 33, 0.06, RAI_CREAM);
    raiQuad(b, w, 3.1, 3.9, 12, 24, 0.04, RAI_NAVY);
    raiDisc(b, w, 3.5, 29, 2.9, 0.1, RAI_NAVY); raiDisc(b, w, 3.5, 29, 2.5, 0.14, RAI_CREAM); raiHands(b, w, 29, 0.2, RAI_NAVY);
  }
  b.box(0, 33.3, 0, 8.2, 0.7, 8.2, RAI_CREAM);
  for (const x of [-2.8, 2.8]) for (const z of [-2.8, 2.8]) b.box(x, 35.7, z, 1.1, 4.1, 1.1, RAI_BRICK);
  b.box(0, 38.1, 0, 7.6, 0.7, 7.6, RAI_CREAM);
  b.cone(0, 43.4, 0, 5.2, 10, 0x3fa890, 4, 0, Math.PI / 4);
}
function raiTowerLights(b: Batch) {
  for (const w of raiSides(3.5)) { raiDisc(b, w, 3.5, 29, 2.5, 0.18, 0xffefc0); raiHands(b, w, 29, 0.24, 0x3a2418); raiQuad(b, w, 3.1, 3.9, 12, 24, 0.08, 0xffb85a); }
  b.box(0, 35.6, 0, 2.2, 2.6, 2.2, 0xffc860);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.boxR(Math.cos(a) * 2.6, 43.4, Math.sin(a) * 2.6, 0.25, 11.2, 0.25, 0x5fe0c8, 0, -a, 0.48); }
}
// The wheel's frame; the wheel itself turns (movers). And where each stands, with its turn about y.
const RAI_WHEEL: [number, number, number] = [782, 296, 0.9], RAI_WHEEL_R = 13, RAI_WHEEL_Y = 18;
function raiWheelFrame(b: Batch) {
  for (const z of [-2.2, 2.2]) for (const k of [-1, 1]) b.boxR(k * 4, RAI_WHEEL_Y / 2, z, 0.7, RAI_WHEEL_Y * 1.03, 0.7, RAI_CREAM, 0, 0, k * 0.43);
  b.cyl(0, RAI_WHEEL_Y, 0, 0.6, 5.2, RAI_GOLD, 8, Math.PI / 2); b.box(0, 0.5, 0, 12, 1, 8, RAI_TEAL);
}
function raiWheel(b: Batch) {
  const n = 12, P = (a: number, r: number, z: number): [number, number, number] => [Math.cos(a) * r, Math.sin(a) * r, z];
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, d = (i + 1) / n * 2 * Math.PI, m = (a + d) / 2, l = 2 * RAI_WHEEL_R * Math.sin(Math.PI / n);
    b.aux.set(0, 0, RAI_OWN);
    for (const z of [-1.3, 1.3]) { const p = P(m, RAI_WHEEL_R * 0.966, z); b.boxR(p[0], p[1], z, l, 0.5, 0.3, i % 2 ? RAI_CORAL : RAI_TEAL, 0, 0, m + Math.PI / 2); }
    const q = P(a, RAI_WHEEL_R / 2, 0); b.boxR(q[0], q[1], 0, RAI_WHEEL_R, 0.22, 0.22, RAI_CREAM, 0, 0, a);
    const g = P(a, RAI_WHEEL_R + 0.5, 0); b.cyl(g[0], g[1], 0, 1.25, 2.2, RAI_BRIGHT[i % 4], 6, Math.PI / 2);
    b.aux.set(0, 0, -1);
  }
}

// The octopus of the painted signs in its top hat, on a column, with eyes on every side.
function raiOctopus(b: Batch, lit: boolean) {
  const k = lit ? 1.02 : 1;
  if (!lit) { b.cyl(0, 8, 0, 2, 16, RAI_CREAM, 8); for (const [y, r, h, c] of [[30, 4.6, 0.6, RAI_NAVY], [32.6, 3, 4.6, RAI_NAVY]]) b.cyl(0, y, 0, r, h, c, 10); }
  b.ico(0, 24, 0, 5.6 * k, lit ? 0xd8482c : RAI_CORAL, 1.1); b.cyl(0, 31, 0, 3.1 * k, 1, RAI_GOLD, 10);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, x = Math.cos(a), z = Math.sin(a);
    b.boxR(x * 6, 18.6, z * 6, 7, 1.5 * k, 1.5 * k, lit ? 0xd8482c : RAI_CORAL, 0, -a, -0.5);
    if (i % 2) b.ico(x * 5.1, 25.4, z * 5.1, 1.5 * k, 0xffffff); if (i % 2 && !lit) b.ico(x * 6.1, 25.4, z * 6.1, 0.6, RAI_NAVY);
  }
}
// ---- movers -------------------------------------------------------------------------------------
// The seaplanes' way: east along the river, south over Market Ave, west over 6th St and out over the sea, its
// corners rounded. The planes lean into their turns.
const RAI_WAY = [[-780, -560], [-300, -558], [300, -562], [640, -560], [715, -530], [745, -450], [746, 0], [745, 230], [715, 298], [640, 318], [200, 306], [-450, 306], [-820, 300], [-960, 180], [-1000, 0], [-980, -300], [-900, -500]];
const raiTrack = new MoverPath(RAI_WAY.flatMap((_, i) => [0, 1, 2, 3, 4, 5].map((k) => {
  const [a, b, c, d] = [-1, 0, 1, 2].map((q) => RAI_WAY[(i + q + RAI_WAY.length) % RAI_WAY.length]), u = k / 6;
  return [0, 1].map((q) => b[q] + u * ((c[q] - a[q]) / 2 + u * (a[q] - 2.5 * b[q] + 2 * c[q] - d[q] / 2 + u * (1.5 * (b[q] - c[q]) + (d[q] - a[q]) / 2)))) as [number, number];
})), true);
// They skim the sea in the west and climb to 48 m before the town's first roofs.
const raiHeight = (x: number) => { const u = Math.min(1, Math.max(0, (x + 1000) / 400)); return 6 + 42 * u * u * (3 - 2 * u); };
export const RAI_DRESS: CityDress = {
  draws: { raiString, raiFish, raiRack, raiStall, raiTulips, raiBoat, raiPlane, raiHall,
    raiFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); RAI_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
    raiDoor(R) { doorSpot(R.side as number, R.a as number, R.n as number, { h: R.h as number }); } },
  trim: { lotBuilding: raiLot, dock: raiDock, warehouse: raiWorks },
  lamp: raiLamp, moorings: true,
  markReach: 700,
  marks: () => [
    { name: "tower", at: [RAI_TOWER[0], RAI_TOWER[1], 0.018], draw: raiTower, lights: raiTowerLights },
    { name: "wheel", at: RAI_WHEEL, draw: raiWheelFrame },
    { name: "flyingBoat", at: [636, -256, 1.2], draw(b) { b.boxR(0, 13, 0, 1.2, 26, 1.2, RAI_CREAM, 0, 0, 0); b.cyl(0, 0.5, 0, 3, 1, RAI_TEAL, 10); const n0 = b.mark(); raiPlaneShape(b, RAI_CORAL, false, 1.6); b.liftFrom(n0, 30); },
      lights(b) { const n0 = b.mark(); raiPlaneShape(b, 0xd8482c, false, 1.63); b.liftFrom(n0, 30); } },
    { name: "octopus", at: [516, -16, 0], draw: (b) => raiOctopus(b, false), lights: (b) => raiOctopus(b, true) },
  ],
  movers: () => [
    { n: 2, reach: 420, draw: (b) => raiPlaneShape(b, RAI_CORAL, true, 1.25),
      pose(t, i, p) {
        const s = t * 18 + i * raiTrack.length / 2; raiTrack.at(s + 14, p); const y1 = raiHeight(p.x), h1 = p.yaw; raiTrack.at(s - 14, p); const y0 = raiHeight(p.x), h0 = p.yaw, d = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
        raiTrack.at(s, p); p.yaw = h0 + d / 2; p.y = raiHeight(p.x); p.pitch = Math.atan2(y1 - y0, 28); p.roll = -d * 1.4;
      } },
    { reach: 420, draw: raiWheel, pose(t, _i, p) { [p.x, p.z, p.yaw] = RAI_WHEEL; p.y = RAI_WHEEL_Y; p.pitch = t * Math.PI / 20; } },
  ],
  // One broad snowy mountain alone on the horizon due south, where the avenues point, over a line of green hills
  // with houses on them. Its snow is in the glow too: rose as the sun goes, and a faint cool tone after dark.
  backdrop(b, B) {
    const [px, pz] = B.at(Math.PI / 2, B.R + 700), snow = B.haze(0xb8dcff, 0.05);
    B.fog(); B.glowNight(0, 0.03, 0.08);
    b.cone(px, 130, pz, 900, 265, B.haze(0x6a98cc, 0.25), 11);
    for (const [g, c, k] of [[b, snow, 0], [B.glow, 0x9a6e96, 2]] as const) {
      g.cone(px, 204 + k, pz, 415 + k, 129, c, 11, 0, 0.12);
      for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + 0.2, r = 344 + (i % 3) * 41; g.cone(px + Math.cos(a) * r, 129 - (i % 3) * 12 + k, pz + Math.sin(a) * r, 90 + k, 102, c, 5, 0, a); }
    }
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2, [x, z] = B.at(a, B.R + B.rnd() * 60), r = 70 + B.rnd() * 50; b.ico(x, -r * 0.25, z, r, B.haze(B.snow ? SNOW : i % 2 ? 0x3f8a62 : 0x4f9a72, 0.3), 0.6);
      for (let k = 0; k < 3; k++) { const c = a + (k - 1) * 0.03, y = 4 + B.rnd() * 12, [u, w] = B.at(c, B.R - 75), [m, n] = B.at(c + 0.009, B.R - 75); b.quad([u, y, w], [m, y, n], [m, y + 6, n], [u, y + 6, w], k % 2 ? 0xffd8a0 : 0xffffff, -1); }
    }
  },
};
