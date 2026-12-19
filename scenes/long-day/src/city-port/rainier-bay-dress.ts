// Rainier Bay's own drawing (docs/long-day-cities.md, "Rainier Bay"): its blossom, lamps, shop, house and dock
// fronts. Every top-level name starts with "rai", "RAI" or "Rai", since the build joins all modules in one
// scope.
import type { CityDress } from "../citydress.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim } from "../contents.ts";
import { MoverPath } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { cityString, stringAcross } from "../citystrings.ts";
import { DC, neonWord, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { NEON_STEADY } from "../signallamps.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";
import { RAI_CHERRIES } from "./rainier-bay-look.ts";

const RAI_CREAM = 0xfbeed2, RAI_TEAL = 0x1f9a98, RAI_CORAL = 0xef5a3c, RAI_PINK = 0xf59ab4, RAI_GOLD = 0xf7b733, RAI_NAVY = 0x17395c, RAI_POST = 0x1f5f62;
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
// A shelf on a wall, `o` deep: its front and its top, each its own colour, and its ends.
function raiShelf(s: Batch, w: RaiWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, top = c, tile = -1) {
  raiQuad(s, w, u0, u1, y0, y1, o, c, tile); raiQuad(s, w, u0, u1, y1, y1, o, top, -1, 0.02);
  s.quad(raiAt(w, u0, y0, 0.02), raiAt(w, u0, y0, o), raiAt(w, u0, y1, o), raiAt(w, u0, y1, 0.02), c, -1);
  s.quad(raiAt(w, u1, y0, o), raiAt(w, u1, y0, 0.02), raiAt(w, u1, y1, 0.02), raiAt(w, u1, y1, o), c, -1);
}
// One frame of the city's painted cell, `h` tall, its middle at u: 0 the seaplane, 1 the octopus, 2 the
// blossom, 3 the houseboat.
function raiPanel(s: Batch, w: RaiWall, u: number, y: number, h: number, o: number, frame: number) {
  raiQuad(s, w, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("port-rainier-bay", "lit", frame & 3));
}
// A paper lantern or a bulb, `h` tall, that shines in its own colour after dark: 8 triangles.
function raiBead(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, tile = RAI_OWN) {
  const R = [[r, 0], [0, r], [-r, 0], [0, -r]];
  s.aux.set(0, 0, tile);
  for (let i = 0; i < 4; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 4]; for (const k of [-1, 1]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h / 2, z, c, [ax + bx, k * 0.5, az + bz], true); }
  s.aux.set(0, 0, -1);
}
// A window box of flowers along a wall: the box, and blooms heaped over it that shine faintly after dark.
function raiBlooms(s: Batch, w: RaiWall, u0: number, u1: number, y: number, c: number) {
  raiQuad(s, w, u0, u1, y, y + 0.3, 0.36, RAI_POST); raiQuad(s, w, u0, u1, y + 0.3, y + 0.68, 0.46, c, RAI_OWN, 0.3); raiQuad(s, w, u0, u1, y + 0.68, y + 0.7, 0.3, shade(c, 1.2), -1, 0.02);
  raiQuad(s, w, u1, u0, y, y, 0.36, RAI_POST, -1, 0.02);
}
// A striped awning over a front, sloping down from the wall, its hem lit after dark.
function raiAwning(s: Batch, w: RaiWall, u0: number, u1: number, y: number, o: number, c: number) {
  const n = Math.max(3, Math.round((u1 - u0) / 1.1) | 1), W = (u1 - u0) / n, hi = y + 0.95;
  for (let i = 0; i < n; i++) { const a = u0 + i * W, k = i % 2 ? RAI_CREAM : c; raiQuad(s, w, a, a + W, y + 0.36, hi, o, k, -1, 0.03); raiQuad(s, w, a, a + W, i % 2 ? y + 0.08 : y, y + 0.36, o, k, RAI_OWN); }
  s.quad(raiAt(w, u0, y + 0.34, 0.02), raiAt(w, u1, y + 0.34, 0.02), raiAt(w, u1, y + 0.34, o - 0.02), raiAt(w, u0, y + 0.34, o - 0.02), RAI_CREAM, RAI_WARM);
  for (const [u, k] of [[u0, 1], [u1, -1]]) { const p = raiAt(w, u, y + 0.35, 0.02), q = raiAt(w, u, y + 0.35, o), t = raiAt(w, u, hi, 0.02); s.tri(...p, ...q, ...t, c, [-w.dx * k, 0, -w.dz * k]); }
}

// ---- trees and lamps ----------------------------------------------------------------------------
// A cherry's wide skirt of blossom and the lanterns hung in it, which are all that a bare one wears.
function raiTree(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  if (R.kind !== 0 || (R.g as number) >= RAI_CHERRIES) return;
  const h = t.high - CURB_H, x = R.x as number, z = R.z as number, r = (R.r as number) * 1.12, a = rnd() * 6.28, bare = DC.plan.climate?.snowCover || DC.plan.climate?.season === "winter";
  if (!bare) s.ico(x - Math.cos(a) * r * 0.4, CURB_H + h * 0.56, z - Math.sin(a) * r * 0.4, r * 0.95, DC.plan.climate?.season === "autumn" ? 0xe8a04a : 0xf9c6d4, 0.55, a * 3);
  for (let i = 0; i < 3; i++) { const b = a + i * 2.09; raiBead(s, x + Math.cos(b) * r * 0.85, CURB_H + h * (0.42 + 0.05 * i), z + Math.sin(b) * r * 0.85, 0.3, 0.78, [RAI_CORAL, RAI_CREAM, RAI_GOLD, RAI_PINK][(i + Math.floor(a)) % 4]); }
}
// A square shaft from half width r0 at y0 to r1 at y1.
function raiShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}
// The streetlight: a teal post with a globe at its head, and a basket of flowers on either side.
function raiLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, n = Math.abs(Math.round(x * 3 + z)), c = RAI_BLOOM[n % 4], d = RAI_BLOOM[(n + 1) % 4];
  pavementObstacle(x, z, 0.2);
  raiShaft(s, x, z, 0.2, 0.16, CURB_H, 0.9, RAI_POST); raiShaft(s, x, z, 0.1, 0.08, 0.9, 6.3, RAI_POST);
  raiBead(s, x, 6.75, z, 0.42, 1.0, 0xfff0cc, RAI_WARM);
  // (The baskets hang along the street, so they keep out of the lane and the wall.)
  s.box(x, 5.05, z, Math.abs(uz) * 2 + 0.08, 0.08, Math.abs(ux) * 2 + 0.08, RAI_POST);
  for (const k of [-1, 1]) { const bx = x - uz * k * 0.95, bz = z + ux * k * 0.95; s.ico(bx, 4.45, bz, 0.62, k > 0 ? c : d, 0.85, n + k); }
}
// A planter's tulips, in one colour to a bed.
function raiPlanter(R: Recipe, _g: Batch, s: Batch, rnd: () => number) {
  const c = RAI_BLOOM[Math.floor(rnd() * 4)];
  for (const [x, z] of [[-0.5, -0.4], [0.45, 0.5]]) s.ico(x, CURB_H + 0.5, z, 0.62, c, 0.7, x * 9 + rnd());
}

// ---- street fronts ------------------------------------------------------------------------------
// A shop: its striped awning, its upper windows' flowers, and a painted sign on its roof's edge.
function raiShop(s: Batch, w: RaiWall, t: Trim, rnd: () => number, floors: number) {
  const v = Math.floor(rnd() * 64), c = RAI_BRIGHT[v % 3], L = w.len;
  raiAwning(s, w, 0.15, L - 0.15, CURB_H + 3.1, 1.45, c);
  for (let f = 1; f < Math.min(floors, 3); f++) raiBlooms(s, w, 0.4, L - 0.4, CURB_H + 4.2 + (f - 1) * 3.4 + 0.15, RAI_BLOOM[(v + f) % 4]);
  raiQuad(s, w, 0.02, L - 0.02, t.top - 0.3, t.top + 0.32, 0.1, c); raiQuad(s, w, 0.02, L - 0.02, t.top + 0.32, t.top + 0.32, 0.1, c, -1, -0.1);
  if (floors < 3 && L > 5.5) {
    const y = t.top + 0.4, u = L / 2, h = 2.1, H = h * 0.84;
    raiPanel(s, w, u, y, h, 0.14, v >> 2);
    s.quad(raiAt(w, u + H, y, 0.02), raiAt(w, u - H, y, 0.02), raiAt(w, u - H, y + h, 0.02), raiAt(w, u + H, y + h, 0.02), RAI_POST, -1);
  }
}
// A house: a porch across its front with a string of bulbs at its eave, and a box of flowers at its upper windows.
function raiHome(s: Batch, w: RaiWall, rnd: () => number, floors: number) {
  const v = Math.floor(rnd() * 64), L = w.len, y = CURB_H + 2.75, o = 1.7, c = [RAI_CORAL, RAI_TEAL, RAI_NAVY, RAI_GOLD][v % 4];
  raiQuad(s, w, 0, L, y, y + 0.75, o, c, -1, 0.03);
  raiQuad(s, w, 0, L, y - 0.22, y, o, RAI_CREAM);
  s.quad(raiAt(w, 0, y - 0.02, 0.02), raiAt(w, L, y - 0.02, 0.02), raiAt(w, L, y - 0.02, o - 0.02), raiAt(w, 0, y - 0.02, o - 0.02), RAI_CREAM, RAI_WARM);
  for (const u of [0.1, L - 0.1]) { const [x, , z] = raiAt(w, u, 0, o - 0.1); raiShaft(s, x, z, 0.08, 0.08, CURB_H, y - 0.2, RAI_CREAM); }
  const n = Math.max(3, Math.round(L / 1.7));
  for (let i = 0; i < n; i++) { const [x, yy, z] = raiAt(w, (i + 0.5) * L / n, y - 0.42, o); raiBead(s, x, yy, z, 0.15, 0.34, RAI_BRIGHT[(i + v) % 4]); }
  if (floors > 1) raiBlooms(s, w, 0.5, L - 0.5, y + 0.95, RAI_BLOOM[v % 4]);
}
// A works' or a warehouse's wall: a painted band and painted signs at eye level.
function raiBlank(s: Batch, w: RaiWall, v: number, top: number) {
  const n = Math.max(1, Math.round(w.len / 8)), c = RAI_BRIGHT[((v % 3) + 3) % 3];
  raiQuad(s, w, 0.1, w.len - 0.1, CURB_H + 0.02, CURB_H + 0.85, 0.05, c); raiQuad(s, w, 0.1, w.len - 0.1, CURB_H + 0.85, CURB_H + 1.05, 0.05, RAI_CREAM, RAI_OWN);
  if (top > 5) for (let i = 0; i < n; i++) raiPanel(s, w, (i + 0.5) * w.len / n, CURB_H + 1.35, 2.8, 0.07, v + i);
}
function raiLot(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const w = raiWall(t, 2), v = Math.floor(rnd() * 64), floors = R.floors as number;
  if (R.use === "shop") raiShop(s, w, t, rnd, floors);
  else if (R.use === "house") raiHome(s, w, rnd, floors);
  else if (R.use === "pavilion") {
    // A market tent: a striped roof over the little shop, with a lit hem.
    raiAwning(s, w, 0.1, w.len - 0.1, CURB_H + 2.95, 1.3, RAI_BRIGHT[v % 3]);
    const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, hx = (t.x1 - t.x0) / 2 + 0.2, hz = (t.z1 - t.z0) / 2 + 0.2, K = [[-hx, -hz], [0, -hz], [hx, -hz], [hx, 0], [hx, hz], [0, hz], [-hx, hz], [-hx, 0]], y = t.high + 0.03;
    for (let i = 0; i < 8; i++) { const p = K[i], q = K[(i + 1) % 8]; s.tri(x + p[0], y, z + p[1], x + q[0], y, z + q[1], x, y + 2.4, z, i % 2 ? RAI_CREAM : RAI_BRIGHT[v % 3]); }
    raiBead(s, x, y + 2.7, z, 0.35, 0.8, RAI_GOLD);
  } else if (R.use === "tower") {
    raiAwning(s, w, 0.4, w.len - 0.4, CURB_H + 3.4, 1.7, RAI_BRIGHT[v % 3]);
    for (let f = 1; f < Math.min(floors, 9); f += 2) raiBlooms(s, w, 0.3, w.len - 0.3, CURB_H + 5 + (f - 1) * 3.6 + 0.02, RAI_BLOOM[(v + f) % 4]);
    raiQuad(s, w, 0.02, w.len - 0.02, t.top - 0.6, t.top - 0.1, 0.06, RAI_BRIGHT[v % 4], RAI_OWN);
  } else raiBlank(s, w, v, t.top);
}
const raiHouse = (R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) => raiHome(s, raiWall(t, t.front), rnd, R.floors as number);
const raiShopBlock = (R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) => { if (t.front >= 0) raiShop(s, raiWall(t, t.front), t, rnd, R.floors as number); };

// ---- docks and works ----------------------------------------------------------------------------
// A dock: painted signs on the doors no truck uses, a striped awning over the doors, a canoe hung over
// those, waves along the platform and blossom blown over the yard.
function raiDock(R: Recipe, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = raiWall(W, f);
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  L.bays.forEach((b, i) => {
    if (used.includes(i) || (lr(i) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1))) return;
    const hh = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1);
    raiPanel(s, w, U(b), P + (H - hh) / 2, hh, 0.125, v + i);
  });
  // Waves along the platform's face, in two blues under a lit cream crest.
  const face = raiWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), n = Math.round(face.len / 1.5);
  raiQuad(s, face, 0.05, face.len - 0.05, 0.16, 0.6, 0.03, 0x2f6fb0);
  for (let i = 0; i < n; i++) { const a = raiAt(face, 0.05 + i * (face.len - 0.1) / n, 0.6, 0.03), b = raiAt(face, 0.05 + (i + 1) * (face.len - 0.1) / n, 0.6, 0.03), c = raiAt(face, 0.05 + (i + 0.5) * (face.len - 0.1) / n, 1.0, 0.03); s.aux.set(0, 0, RAI_OWN); s.tri(...a, ...b, ...c, i % 2 ? RAI_TEAL : RAI_CREAM, [-face.dz, 0, face.dx], true); s.aux.set(0, 0, -1); }
  const S = L.deep ? dockSign(L, DC.fac) : null, y1 = P + H + 1.0;
  if (t.top > y1 + 0.5) for (const [a, b] of S ? [[0.1, U(S.a) - 5.3], [U(S.a) + 5.3, w.len - 0.1]] : [[0.1, w.len - 0.1]]) if (b - a > 1) raiQuad(s, w, a, b, y1, y1 + 0.4, 0.09, RAI_BRIGHT[v % 3], RAI_OWN);
  // Petals on the yard, clear of the painted lines.
  const salt = (i: number) => hash2(v, i, 0x9e7, 1);
  for (let i = 0; i < 14; i++) { const [x, z] = frontPt(side, 10 + salt(i) * 40, 1.5 + salt(i + 50) * Math.max(2, L.edge - 4)), r = 0.35 + salt(i + 90) * 0.5, q = salt(i + 130) * 6; g.tri(x + Math.cos(q) * r, 0.05, z + Math.sin(q) * r, x + Math.cos(q + 2.1) * r, 0.05, z + Math.sin(q + 2.1) * r, x + Math.cos(q + 4.2) * r, 0.05, z + Math.sin(q + 4.2) * r, i % 3 ? 0xf2a8bc : 0xfbd8e0); }
  for (const k of [1, 2, 3]) raiBlank(s, raiWall(W, (f + k) % 4), v + k, t.top);
}
function raiWorks(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) raiBlank(s, raiWall(t, i), Math.floor(t.top * 100) + i, t.top);
}

// ---- streets ------------------------------------------------------------------------------------
function raiString(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, kites = v % 3 === 2;
  stringAcross(s, R.half as number, 7.7, RAI_POST, { hang: kites ? ["kite", "bulb"] : "lantern", colors: [RAI_CORAL, RAI_CREAM, RAI_TEAL, RAI_GOLD, RAI_PINK], every: kites ? 1.3 : 2, size: kites ? 1 : 1.05, sag: 0.4 });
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
const RAI_FISH_H = 19.5;
function raiFish(R: Recipe, _g: Batch, s: Batch) {
  const half = R.half as number, cols = [[RAI_CORAL, 0xff8a5c, RAI_CREAM], [RAI_TEAL, 0x5fd0c4, RAI_CREAM], [RAI_GOLD, 0xffd98a, RAI_CORAL]][(R.v as number) % 3];
  overhead(-1.2, 0.8 - half, 1.2, half - 0.8);
  for (const k of [-1, 1]) {
    pavementObstacle(0, k * half, 0.85);
    raiShaft(s, 0, k * half, 0.8, 0.7, 0, 1.1, RAI_NAVY); s.quad([-0.7, 1.1, k * half + 0.7], [0.7, 1.1, k * half + 0.7], [0.7, 1.1, k * half - 0.7], [-0.7, 1.1, k * half - 0.7], RAI_CREAM, RAI_WARM);
    const at = (u: number) => { const a = u * Math.PI / 2 * 0.97; return [0, 1.1 + Math.sin(a) * (RAI_FISH_H - 1.1), k * half * Math.cos(a)]; };
    const P = [[0, 0.16, 0.2], [0.1, 0.2, 0.3], [0.24, 0.42, 0.62], [0.42, 0.66, 0.95], [0.6, 0.8, 1.15], [0.78, 0.74, 1.05], [0.92, 0.5, 0.75], [1, 0.16, 0.2]].map(([u, w, h]) => [...at(u), w, h]);
    raiSweep(s, P, cols, RAI_OWN);
    // Its tail fin spread at the foot, its back fin and its eyes.
    const z = k * half, fin = (a: number[], b: number[], c: number[], col: number) => { for (const f of [-1, 1]) s.tri(a[0] + f * 0.02, a[1], a[2], b[0] + f * 0.02, b[1], b[2], c[0] + f * 0.02, c[1], c[2], col, [f, 0, 0]); };
    fin([0, 3.6, z * 0.995], [0, 1.3, z - k * 0.1], [0, 2.0, z + k * 0.8], cols[0]); fin([0, 3.6, z * 0.995], [0, 1.3, z - k * 0.1], [0, 1.9, z - k * 1.1], cols[0]);
    const b = at(0.42), d = at(0.66), m = at(0.5); fin([0, b[1] + 0.5, b[2] + k * 0.8], [0, d[1] + 0.8, d[2] + k * 0.7], [0, m[1] + 1.9, m[2] + k * 2.2], cols[2]);
    const e = at(0.88); for (const f of [-1, 1]) raiBead(s, f * 0.6, e[1] + 0.15, e[2], 0.26, 0.56, RAI_NAVY, -1);
  }
  raiBead(s, 0, RAI_FISH_H + 0.6, 0, 0.8, 1.7, 0xfff0cc, RAI_WARM);
}
function raiCanoe(s: Batch, x: number, y: number, z: number, len: number, c: number, c2: number) {
  // (Swept along z, then turned to lie along x, as a rack and a wall hold one.)
  const n0 = s.mark(); raiSweep(s, [[-0.5, 0.06, 0.1], [-0.36, 0.34, 0.3], [0, 0.46, 0.36], [0.36, 0.34, 0.3], [0.5, 0.06, 0.1]].map(([u, w, h]) => [0, y + Math.abs(u) * 0.5, u * len, w, h]), [c, c, c2]);
  s.transformFrom(n0, { ox: x, oz: z, rot: Math.PI / 2 });
}
// A rack of canoes behind the pavement, under a lit sign of its own.
function raiRack(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number;
  for (const x of [-2, 2]) { raiShaft(s, x, 0.35, 0.09, 0.09, CURB_H, 3.5, RAI_CREAM); for (const y of [0.75, 1.85, 2.95]) s.box(x, y - 0.32, -0.05, 0.1, 0.1, 0.9, RAI_CREAM); }
  for (let i = 0; i < 3; i++) raiCanoe(s, 0, 0.85 + i * 1.1, -0.1, 5.8, RAI_BRIGHT[(v + i) % 4], i % 2 ? RAI_NAVY : RAI_CREAM);
  for (const x of [-2, 2]) raiBead(s, x, 3.85, 0.35, 0.3, 0.7, RAI_BRIGHT[(v + 3) % 4]);
}
// A market stall: a striped canopy on posts over heaps of fruit and flowers, with bulbs at its front.
function raiStall(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, w = raiWall({ x0: -1.9, x1: 1.9, z0: 0.2, z1: 1.2 }, 2), c = RAI_BRIGHT[v % 3];
  raiAwning(s, w, 0, w.len, 2.4, 1.5, c); s.quad([-1.9, 2.75, 1.2], [1.9, 2.75, 1.2], [1.9, 3.35, 0.2], [-1.9, 3.35, 0.2], c, -1);
  for (const x of [-1.8, 1.8]) for (const z of [-1.2, 1.1]) raiShaft(s, x, z, 0.06, 0.06, CURB_H, 2.75, RAI_CREAM);
  s.box(0, 0.55, 0.1, 3.5, 0.8, 1.5, shade(c, 0.8)); s.box(0, 1.9, 1.1, 3.6, 1.9, 0.06, RAI_CREAM);
  for (let i = 0; i < 4; i++) s.ico(-1.3 + i * 0.87, 1.05, 0.05, 0.5, [0xf06a2a, 0xe04a7a, 0xf0c030, 0x7ac04a, 0xc83a3a][(i + v) % 5], 0.7, i);
  for (const x of [-1.2, 0, 1.2]) raiBead(s, x, 2.15, -1.1, 0.16, 0.4, RAI_GOLD, RAI_WARM);
}
// Tulips in rows along the street, a colour to a row; pumpkins' orange in autumn, and bare earth with lit
// stakes in winter.
function raiTulips(R: Recipe, g: Batch, s: Batch) {
  const w = R.w as number, d = R.d as number, K = DC.plan.climate, bare = K?.season === "winter" || K?.snowCover, n = Math.round(d / 3);
  for (let i = 0; i < n; i++) {
    const z = 1 + i * 3, c = bare ? 0x6a5442 : K?.season === "autumn" ? [0xe8802a, 0x8a9a3a][i % 2] : [0xe03a3a, 0xf7c733, 0xf06a9a, 0xfbeed2, 0x9a4ac0][(i + (R.v as number)) % 5], h = bare ? 0.2 : 0.75;
    const A = (x: number, y: number, q: number): [number, number, number] => [x, y, z + q];
    s.quad(A(w / 2, 0, 0), A(-w / 2, 0, 0), A(-w / 2, h, 0.5), A(w / 2, h, 0.5), shade(c, 0.85), RAI_OWN); s.quad(A(w / 2, h, 0.5), A(-w / 2, h, 0.5), A(-w / 2, h, 1.5), A(w / 2, h, 1.5), c, -1); s.quad(A(-w / 2, 0, 2), A(w / 2, 0, 2), A(w / 2, h, 1.5), A(-w / 2, h, 1.5), shade(c, 0.85), -1);
  }
  void g;
}

// ---- the river ----------------------------------------------------------------------------------
// A houseboat on the water at y -1.5: local +x runs along the quay and +z out over the river.
function raiBoat(R: Recipe, _g: Batch, s: Batch, rnd: () => number) {
  const v = R.v as number, floors = R.floors as number, Y = -1.5, c = [0xef5a3c, 0x1f9a98, 0xf7b733, 0x4f86c8, 0xf59ab4, 0xfbeed2][v % 6], trim = v % 6 === 5 ? RAI_CORAL : RAI_CREAM, L = 11, B = 5;
  s.box(0, Y + 0.4, 0, L, 0.8, B, v % 2 ? RAI_NAVY : 0x6a4636); s.box(0, Y + 0.85, 0, L + 0.3, 0.1, B + 0.3, RAI_CREAM);
  let y = Y + 0.9;
  for (let f = 0; f < floors; f++) {
    const l = f ? L * 0.62 : L * 0.8, x0 = -L / 2 + 0.3, r = { x0, x1: x0 + l, z0: -B / 2 + 0.45, z1: B / 2 - 0.45 }, h = 2.7;
    s.box((r.x0 + r.x1) / 2, y + h / 2, 0, l, h, r.z1 - r.z0, f ? shade(c, 1.12) : c); s.box((r.x0 + r.x1) / 2, y + h + 0.06, 0, l + 0.5, 0.14, B - 0.4, trim);
    for (const side of [0, 2]) { const w = raiWall(r, side), n = f ? 2 : 3; for (let i = 0; i < n; i++) { const u = (i + 0.5) * l / n; raiQuad(s, w, u - 0.75, u + 0.75, y + 0.75, y + 2.1, 0.03, 0xffd890, RAI_WARM); } raiQuad(s, w, 0.2, l - 0.2, y + 0.4, y + 0.68, 0.05, RAI_BLOOM[(v + f) % 4], RAI_OWN); }
    raiQuad(s, raiWall(r, 1), 0.6, 2, y, y + 2.1, 0.03, 0xffd890, RAI_WARM);
    y += h + 0.13;
  }
  const l = floors > 1 ? L * 0.62 : L * 0.8;
  if (v % 3) s.prism(-L / 2 + 0.3 + l / 2, y + 0.75, 0, l + 0.5, 1.5, B - 0.4, [0x5a6470, 0x8a4038][v % 2]);
  else { s.box(-L / 2 + 1.2, y + 0.7, 0.8, 0.5, 1.4, 0.5, 0x3a3d40); s.ico(1 - L / 4, y + 0.2, 0, 0.9, RAI_BLOOM[v % 4], 0.7, rnd() * 6); }
  // The glow of its windows on the water.
  for (let i = 0; i < 2; i++) { const x = -3 + i * 4; s.quad([x - 0.5, Y + 0.04, 5.6], [x + 0.5, Y + 0.04, 5.6], [x + 0.5, Y + 0.04, B / 2 + 0.3], [x - 0.5, Y + 0.04, B / 2 + 0.3], 0x3a7fae, RAI_OWN); }
}
// A seaplane about its own middle at the height of its wing's root, its nose along +x: 12 m long and 14 across.
function raiPlaneShape(b: Batch, c: number, lit: boolean, k = 1) {
  const n0 = b.mark(), T = (t: number) => b.aux.set(0, 0, lit ? t : -1);
  b.boxR(0.3, 0, 0, 2.2, 0.28, 14, c, 0, 0, 0);
  for (const z of [-5.6, 5.6]) b.box(0.3, 0, z, 2.24, 0.32, 1.6, RAI_CREAM);
  b.box(0.4, -1, 0, 5.6, 1.7, 1.6, RAI_CREAM); b.box(0.4, -1.1, 0, 5.64, 0.5, 1.64, c); b.boxR(-4.4, -0.85, 0, 4.6, 0.95, 1, RAI_CREAM, 0, 0, -0.1);
  b.cone(3.9, -1.05, 0, 0.95, 1.6, c, 6, 0, 0, -Math.PI / 2); b.box(-6.2, 0.35, 0, 1.4, 2.6, 0.22, c); b.box(-6.1, -0.3, 0, 1.3, 0.18, 4.6, c);
  T(RAI_WARM); b.box(1.9, -0.55, 0, 1.6, 0.7, 1.66, 0x3f6f96); T(-1);
  for (const z of [-1.9, 1.9]) { b.box(0.5, -3.1, z, 7, 0.7, 0.8, c); b.cone(4.6, -3.0, z, 0.5, 1.2, c, 4, 0, 0, -Math.PI / 2); for (const x of [-1, 1.8]) b.boxR(x, -2.1, z * 0.7, 0.14, 1.9, 0.14, 0x3a3d40, z > 0 ? -0.5 : 0.5, 0, 0); }
  T(RAI_OWN); b.box(0.3, 0.02, -7.1, 0.7, 0.5, 0.5, 0xff3a2a); b.box(0.3, 0.02, 7.1, 0.7, 0.5, 0.5, 0x3aff6a); b.box(-6.9, 1.4, 0, 0.5, 0.5, 0.5, 0xffffff); T(-1);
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
      raiQuad(s, w, u - h, u + h, CURB_H, 3.9, 0.055, 0xd9a860, RAI_WARM); raiFan(s, w, u, 3.9, h, 0.055, 0x7fb4c0, RAI_WARM);
    }
    raiAwning(s, w, 0.4, L - 0.4, CURB_H + 3.05, 1.4, [RAI_TEAL, RAI_CORAL, RAI_TEAL, RAI_GOLD][i]);
  }
  // The lean-to roofs up to the nave, its lit strip of windows, and its gabled roof with a glass ridge.
  const V = (u: number, v: number, y: number): [number, number, number] => { const [x, z] = at(u, v); return [x, y, z]; };
  const W0 = IN, W1 = 1 - IN, roof = 0x5a6470;
  s.quad(V(0, 1, E), V(0, 0, E), V(W0, 0, N0), V(W0, 1, N0), roof, -1); s.quad(V(1, 0, E), V(1, 1, E), V(W1, 1, N0), V(W1, 0, N0), roof, -1);
  s.quad(V(W0, 1, N0), V(W0, 0, N0), V(W0, 0, N1), V(W0, 1, N1), 0xd9a860, RAI_WARM); s.quad(V(W1, 0, N0), V(W1, 1, N0), V(W1, 1, N1), V(W1, 0, N1), 0xd9a860, RAI_WARM);
  for (const [a, b, y0, y1, c, t] of [[0, 0.42, N1, TOP - 0.95, RAI_TEAL, -1], [0.42, 0.5, TOP - 0.95, TOP, 0xd8f0f0, RAI_WARM]] as const) {
    const u = (k: number) => W0 + (W1 - W0) * k;
    s.quad(V(u(a), 1, y0), V(u(a), 0, y0), V(u(b), 0, y1), V(u(b), 1, y1), c, t); s.quad(V(u(1 - a), 0, y0), V(u(1 - a), 1, y0), V(u(1 - b), 1, y1), V(u(1 - b), 0, y1), c, t);
  }
  for (const v of [0, 1]) {
    const w = v ? wall(P[2], P[3]) : wall(P[0], P[1]), L = w.len, f: [number, number, number] = [-w.dz, 0, w.dx], a = L * IN, b = L * (1 - IN);
    const T = (p: number[], q: number[], r: number[]) => s.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], RAI_BRICK, f);
    T(raiAt(w, 0, E, 0), raiAt(w, a, E, 0), raiAt(w, a, N0, 0)); T(raiAt(w, L, E, 0), raiAt(w, b, E, 0), raiAt(w, b, N0, 0));
    raiQuad(s, w, a, b, E, N1, 0, RAI_BRICK); T(raiAt(w, a, N1, 0), raiAt(w, b, N1, 0), raiAt(w, L / 2, TOP, 0));
    raiFan(s, w, L / 2, N1 - 0.6, 4.6, 0.03, RAI_CREAM, -1, 8); raiFan(s, w, L / 2, N1 - 0.6, 4.1, 0.05, 0x7fb4c0, RAI_WARM, 8);
  }
  // PUBLIC MARKET in red neon along the north and east edges of the roof, each word on its own board.
  for (const [i, words] of [[2, ["PUBLIC", "MARKET"]], [1, ["PUBLIC", "MARKET"]]] as const) {
    const w = wall(P[i], P[(i + 1) % 4]), o = 0.25;
    words.forEach((word, k) => {
      const u = w.len * (i === 1 ? 0.2 + k * 0.4 : 0.36 + k * 0.4), y = E + 0.5, hw = 7.1, [x, , z] = raiAt(w, u, y, o), q = raiAt(w, u, y, o + 0.02);
      raiQuad(s, w, u - hw, u + hw, y - 0.35, y + 3.15, o, RAI_NAVY); raiQuad(s, w, u + hw, u - hw, y - 0.35, y + 3.15, o - 0.12, RAI_NAVY);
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
  b.cyl(0, 35.4, 0, 1.2, 1.8, RAI_GOLD, 8); b.box(0, 38.1, 0, 7.6, 0.7, 7.6, RAI_CREAM);
  b.cone(0, 43.4, 0, 5.2, 10, 0x3fa890, 4, 0, Math.PI / 4); b.cyl(0, 49.2, 0, 0.14, 2.4, RAI_GOLD, 4);
}
function raiTowerLights(b: Batch) {
  for (const w of raiSides(3.5)) { raiDisc(b, w, 3.5, 29, 2.5, 0.18, 0xffefc0); raiHands(b, w, 29, 0.24, 0x3a2418); raiQuad(b, w, 3.1, 3.9, 12, 24, 0.08, 0xffb85a); for (const u of [0.45, 6.55]) b.fade(raiAt(w, u - 0.4, 33, 0.1), raiAt(w, u + 0.4, 33, 0.1), raiAt(w, u + 0.4, 16, 0.1), raiAt(w, u - 0.4, 16, 0.1), 0xff7a5a, 0x3a1812); }
  b.box(0, 35.6, 0, 2.2, 2.6, 2.2, 0xffc860);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.boxR(Math.cos(a) * 2.6, 43.4, Math.sin(a) * 2.6, 0.25, 11.2, 0.25, 0x5fe0c8, 0, -a, 0.48); }
}
// The wheel's frame; the wheel itself turns (movers). And where each stands, with its turn about y.
const RAI_WHEEL: [number, number, number] = [218, 345, 0.06], RAI_WHEEL_R = 13, RAI_WHEEL_Y = 18;
function raiWheelFrame(b: Batch) {
  for (const z of [-2.2, 2.2]) for (const k of [-1, 1]) b.boxR(k * 4, RAI_WHEEL_Y / 2, z, 0.7, RAI_WHEEL_Y * 1.03, 0.7, RAI_CREAM, 0, 0, k * 0.43 * 0.5 * 2);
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
function raiConservatory(b: Batch) {
  const glass = 0xa8dce0, rib = 0xf4f8f4;
  b.cyl(0, 0.4, 0, 5.6, 0.8, 0xc8c2b4, 12); b.tubeSeg(0, 3.4, 0, 5, 5.4, glass, 12);
  b.lathe("raiDome", [[1, 0], [0.92, 0.35], [0.7, 0.68], [0.36, 0.92], [0.12, 1]], 0, 6.2, 0, 5.2, 6, glass, 12); b.cyl(0, 13.2, 0, 1.1, 2.2, glass, 8); b.cone(0, 15.4, 0, 1.4, 2.4, 0x3fa890, 8);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; b.box(Math.cos(a) * 5.05, 3.4, Math.sin(a) * 5.05, 0.22, 5.6, 0.22, rib, -a); }
  b.cyl(0, 6.2, 0, 5.4, 0.4, rib, 12); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; b.ico(Math.cos(a) * 6.9, 0.7, Math.sin(a) * 6.9, 1.1, RAI_BLOOM[i % 4], 0.7, a); }
}
// The bell ferry, a small steamer set in a lawn.
function raiFerry(b: Batch) {
  b.box(0, 1.6, 0, 17, 2.6, 5.6, 0x1f6f52); b.box(0, 3.1, 0, 17.4, 0.4, 6, RAI_CREAM); for (const k of [-1, 1]) b.cyl(k * 8.5, 1.6, 0, 2.8, 2.6, 0x1f6f52, 8);
  for (const [w, y, d] of [[14.5, 4.7, 4.8], [10.5, 7.5, 4.2]]) { b.box(0, y, 0, w, 2.4, d, RAI_CREAM); b.box(0, y + 1.3, 0, w + 1.2, 0.24, d + 1, 0x1f6f52); for (const z of [-1, 1]) for (let i = 0; i < 5; i++) b.box((i - 2) * w / 5.4, y + 0.2, z * (d / 2 + 0.02), w / 9, 1, 0.08, RAI_NAVY); }
  b.box(3.4, 10, 0, 3, 2.4, 3.2, RAI_CREAM); b.cyl(-1.5, 12.4, 0, 1.3, 7.4, RAI_CORAL, 10); b.cyl(-1.5, 16.4, 0, 1.36, 1.4, RAI_NAVY, 10); b.ico(3.4, 12.1, 0, 0.8, RAI_GOLD);
}
function raiLight(b: Batch) {
  b.lathe("raiLight", [[1, 0], [0.82, 0.4], [0.7, 1]], 0, 0, 0, 3.4, 19, RAI_CREAM, 10); b.cyl(0, 19.3, 0, 3.1, 0.6, RAI_NAVY, 10); b.cyl(0, 21, 0, 1.7, 2.8, 0xffe9a8, 8); b.cone(0, 23.8, 0, 2.5, 2.8, RAI_CORAL, 10);
  for (const y of [5, 12]) b.box(0, y, 2.9 - y * 0.03, 1, 1.6, 0.6, RAI_NAVY);
}

// ---- movers -------------------------------------------------------------------------------------
// The seaplanes' way: east along the river, south over Market Ave, west over 6th St and out over the sea, its
// corners rounded. Each point has its height, and the planes lean into their turns.
const RAI_WAY: [number, number, number][] = [[-780, -560, 30], [-300, -558, 30], [300, -562, 34], [640, -560, 38], [715, -530, 42], [745, -450, 48], [746, 0, 54], [745, 230, 60], [715, 298, 60], [640, 318, 58], [200, 306, 50], [-450, 306, 44], [-820, 300, 30], [-960, 180, 8], [-1000, 0, 6], [-980, -300, 8], [-900, -500, 20]];
const raiFlight = (() => {
  const n = RAI_WAY.length, out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((q) => RAI_WAY[(i + q + n) % n]), u = k / 6, w = [(-u + 2 * u * u - u * u * u) / 2, (2 - 5 * u * u + 3 * u * u * u) / 2, (u + 4 * u * u - 3 * u * u * u) / 2, (u * u * u - u * u) / 2];
    out.push([0, 1, 2].map((q) => a[q] * w[0] + b[q] * w[1] + c[q] * w[2] + d[q] * w[3]) as [number, number, number]);
  }
  return out;
})();
// Along the way on the ground, and its heights along the same way.
const raiTrack = new MoverPath(raiFlight.map(([x, z]) => [x, z] as [number, number]), true);
const raiClimb = new MoverPath(raiFlight.map(([x, , y], i) => { let l = 0; for (let k = 1; k <= i; k++) l += Math.hypot(raiFlight[k][0] - raiFlight[k - 1][0], raiFlight[k][1] - raiFlight[k - 1][1]); void x; return [l, y] as [number, number]; }));
const raiSwing = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, show: true };
function raiHeight(s: number) {   // (raiClimb's first coordinate is the distance, so its place there is found by halving)
  const L = raiTrack.length, d = ((s % L) + L) % L; let lo = 0, hi = raiClimb.length;
  for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; raiClimb.at(m, raiSwing); if (raiSwing.x < d) lo = m; else hi = m; }
  return raiSwing.z;
}
// Kites: a diamond, a fish and a bird, each with a tail, its face to local +z.
function raiKiteShape(b: Batch, kind: number) {
  const T = (p: number[], q: number[], r: number[], c: number) => { for (const k of [-1, 1]) b.tri(p[0], p[1], k * 0.03, q[0], q[1], k * 0.03, r[0], r[1], k * 0.03, c, [0, 0, k], true); };
  b.aux.set(0, 0, RAI_OWN);
  if (kind === 0) { T([0, 3.6], [2.6, 0.6], [0, 0.6], RAI_CORAL); T([0, 3.6], [-2.6, 0.6], [0, 0.6], RAI_GOLD); T([0, -3.6], [2.6, 0.6], [0, 0.6], RAI_GOLD); T([0, -3.6], [-2.6, 0.6], [0, 0.6], RAI_CORAL); }
  else if (kind === 1) { T([3.8, 0], [0.6, 1.9], [0.6, -1.9], RAI_TEAL); T([0.6, 1.9], [-2.6, 0], [0.6, -1.9], RAI_CREAM); T([-2.2, 0], [-4.4, 1.8], [-3.5, 0], RAI_CORAL); T([-2.2, 0], [-4.4, -1.8], [-3.5, 0], RAI_CORAL); T([2.5, 0.7], [1.9, 0.7], [2.2, 0.1], RAI_NAVY); }
  else { T([0, 1.2], [5, 2.2], [0.5, -0.8], RAI_PINK); T([0, 1.2], [-5, 2.2], [-0.5, -0.8], RAI_PINK); T([0, 2.8], [0.8, 0.8], [-0.8, 0.8], RAI_GOLD); T([0.8, 0.8], [-0.8, 0.8], [0, -2.6], RAI_CREAM); }
  for (let i = 0; i < 5; i++) { const x = kind === 1 ? -5 - i * 0.9 : Math.sin(i * 1.3) * 0.5, y = kind === 1 ? Math.sin(i) * 0.4 : -4.2 - i * 1.3; T([x - 0.5, y + 0.35], [x + 0.5, y + 0.35], [x, y - 0.5], RAI_BRIGHT[i % 4]); }
  b.aux.set(0, 0, -1);
}
const raiKites = (plan: CityPlan) => { const l: Recipe[] = []; for (const q of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of q) if (r.k === "raiKite") l.push(r); return l; };

export const RAI_DRESS: CityDress = {
  draws: { raiString, raiFish, raiRack, raiStall, raiTulips, raiBoat, raiPlane, raiHall, raiKite() {} },
  trim: { tree: raiTree, planter: raiPlanter, lotBuilding: raiLot, house: raiHouse, shop: raiShopBlock, dock: raiDock, warehouse: raiWorks },
  lamp: raiLamp,
  markReach: 700,
  marks: () => [
    { name: "tower", at: [RAI_TOWER[0], RAI_TOWER[1], 0.018], draw: raiTower, lights: raiTowerLights },
    { name: "wheel", at: RAI_WHEEL, draw: raiWheelFrame },
    { name: "flyingBoat", at: [519, 161, 2.4], draw(b) { b.boxR(0, 9, 0, 0.9, 18, 0.9, RAI_CREAM, 0, 0, 0.06); b.cyl(0, 0.5, 0, 3, 1, RAI_TEAL, 10); const n0 = b.mark(); raiPlaneShape(b, RAI_CORAL, false, 1.5); b.liftFrom(n0, 22.5); } },
    { name: "ferry", at: [701, 45, 0.4], draw: raiFerry, lights(b) { for (const [y, w, d] of [[4.9, 13, 4.9], [7.7, 9.4, 4.3]]) for (const z of [-1, 1]) b.box(0, y, z * d / 2, w, 0.8, 0.2, 0xffc870); b.cyl(-1.5, 14.2, 0, 1.36, 0.5, 0xffe0a0, 10); } },
    { name: "conservatory", at: [462, 643, 0], draw: raiConservatory, lights(b) { b.tubeSeg(0, 3.4, 0, 5.02, 4.6, 0xb8e08a, 12); b.cyl(0, 13.2, 0, 1.14, 1.6, 0xffe9a8, 8); } },
    { name: "light", at: [286, -507, 0], draw: raiLight, lights(b) { b.cyl(0, 21, 0, 1.8, 2.4, 0xfff0b0, 8); } },
  ],
  movers: (plan) => {
    const K = raiKites(plan);
    return [
      { n: 2, reach: 420, draw: (b) => raiPlaneShape(b, RAI_CORAL, true, 1.25),
        pose(t, i, p) {
          const s = t * 18 + i * raiTrack.length / 2; raiTrack.at(s + 14, p); const y1 = raiHeight(s + 14), h1 = p.yaw; raiTrack.at(s - 14, p); const h0 = p.yaw, y0 = raiHeight(s - 14), d = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
          raiTrack.at(s, p); p.yaw = h0 + d / 2; p.y = raiHeight(s); p.pitch = Math.atan2(y1 - y0, 28); p.roll = -d * 1.4;
        } },
      { reach: 420, draw: raiWheel, pose(t, _i, p) { [p.x, p.z, p.yaw] = RAI_WHEEL; p.y = RAI_WHEEL_Y; p.pitch = t * Math.PI / 20; } },
      ...[0, 1, 2].map((kind) => { const l = K.filter((r) => (r.v as number) % 3 === kind); return { n: l.length, reach: 200, draw: (b: Batch) => raiKiteShape(b, kind),
        pose(t: number, i: number, p: typeof raiSwing) { const r = l[i], a = i * 1.9 + kind; p.x = r.at![0] + Math.sin(t * 0.4 + a) * 2.5; p.z = r.at![1] + Math.cos(t * 0.31 + a) * 2.5; p.y = (r.y as number) + Math.sin(t * 0.7 + a) * 1.2; p.yaw = r.at![2] + Math.sin(t * 0.5 + a) * 0.35; p.pitch = Math.sin(t * 0.9 + a) * 0.18; p.roll = -0.25 + Math.sin(t * 0.6 + a) * 0.12; } }; }).filter((m) => m.n > 0),
    ];
  },
  // One broad white mountain alone on the horizon, over a line of green hills.
  backdrop(b, B) {
    const [px, pz] = B.at(2.35, B.R + 700), rock = B.haze(0x7f9ab8, 0.25), snow = B.haze(0xf4f6fa, 0.1);
    b.cone(px, 190, pz, 900, 390, rock, 11); b.cone(px, 300, pz, 415, 190, snow, 11, 0, 0.12);
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + 0.2, r = 420 + (i % 3) * 50; b.cone(px + Math.cos(a) * r * 0.82, 190 - (i % 3) * 18, pz + Math.sin(a) * r * 0.82, 90, 150, snow, 5, 0, a); }
    for (let i = 0; i < 48; i++) { const [x, z] = B.at(i / 48 * Math.PI * 2, B.R + B.rnd() * 100), r = 70 + B.rnd() * 50; b.ico(x, -r * 0.6, z, r, B.haze(i % 2 ? 0x4f8a5a : 0x5f9a62, 0.35), 0.6); }
  },
};
