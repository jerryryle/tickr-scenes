// Rainier Bay's own drawing (docs/long-day-cities.md, "Rainier Bay"): its blossom, lamps and fronts, its market
// hall, river, landmarks and movers. Every top-level name starts with "rai", "RAI" or "Rai", since the build joins all modules in one
// scope.
import type { CityDress } from "../citydress.ts";
import { FACE_OF, doorSpot, frontRect } from "../citykit.ts";
import { SNOW } from "../climate.ts";
import { shade } from "../colour.ts";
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
import { RAI_CHERRIES } from "./rainier-bay-look.ts";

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
// A window box of flowers along a wall: the box, and blooms heaped over it that shine faintly after dark.
function raiBlooms(s: Batch, w: RaiWall, u0: number, u1: number, y: number, c: number) {
  raiQuad(s, w, u0, u1, y, y + 0.3, 0.36, RAI_POST); raiQuad(s, w, u0, u1, y + 0.3, y + 0.68, 0.46, c, RAI_OWN, 0.3); raiQuad(s, w, u0, u1, y + 0.68, y + 0.7, 0.3, shade(c, 1.2), -1, 0.02);
  raiQuad(s, w, u1, u0, y, y, 0.36, RAI_POST, -1, 0.02);
}
// A striped awning over a front, sloping down from the wall, its hem lit after dark.
function raiAwning(s: Batch, w: RaiWall, u0: number, u1: number, y: number, o: number, c: number) {
  const n = Math.max(3, Math.round((u1 - u0) / 1.45) | 1), W = (u1 - u0) / n, hi = y + 0.95;
  const strip = (a: number, b: number, low: number, k: number, e: number) => { raiQuad(s, w, a, b, y + 0.36 + e, hi + e, o + e, k, -1, 0.03 + e); raiQuad(s, w, a, b, low, y + 0.36 + e, o + e, k, RAI_OWN); };
  strip(u0, u1, y, c, 0); for (let i = 1; i < n; i += 2) strip(u0 + i * W, u0 + i * W + W, y + 0.08, RAI_CREAM, 0.03);   // (cream stripes laid over the whole)
  const n0 = s.mark(); s.quad(raiAt(w, u0, y + 0.34, 0.02), raiAt(w, u1, y + 0.34, 0.02), raiAt(w, u1, y + 0.34, o - 0.02), raiAt(w, u0, y + 0.34, o - 0.02), RAI_LAMP, RAI_OWN);
  for (const [u, k] of [[u0, 1], [u1, -1]]) { const p = raiAt(w, u, y + 0.35, 0.02), q = raiAt(w, u, y + 0.35, o), t = raiAt(w, u, hi, 0.02); s.tri(...p, ...q, ...t, c, [-w.dx * k, 0, -w.dz * k]); }
  s.fineFrom(n0);
}

// ---- trees and lamps ----------------------------------------------------------------------------
// A cherry's wide skirt of blossom and the lanterns hung in it, which are all that a bare one wears.
const raiTree: TrimDrawer = (R, _g, s, rnd, t) => {
  if (R.kind !== 0 || (R.g as number) >= RAI_CHERRIES) return;
  const n0 = s.mark(), h = t.high - CURB_H, x = R.x as number, z = R.z as number, r = (R.r as number) * 1.12, a = rnd() * 6.28, bare = DC.plan.climate?.snowCover || DC.plan.climate?.season === "winter";
  if (!bare) s.ico(x - Math.cos(a) * r * 0.4, CURB_H + h * 0.56, z - Math.sin(a) * r * 0.4, r * 0.95, DC.plan.climate?.season === "autumn" ? 0xe88a72 : 0xf9c6d4, 0.55, a * 3);
  s.dropInside(n0, x, CURB_H + h * 0.68, z, r, 0.9);
  for (let i = 0; i < 3; i++) { const b = a + i * 2.09; raiBead(s, x + Math.cos(b) * r * 0.85, CURB_H + h * (0.42 + 0.05 * i), z + Math.sin(b) * r * 0.85, 0.32, 0.78, RAI_BRIGHT[(i + Math.floor(a)) % 4], RAI_OWN, 3); }
  s.fineFrom(n0);
};
// A square shaft from half width r0 at y0 to r1 at y1, without its side towards `w` where one is given.
function raiShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1, w?: RaiWall) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; if (!w || (az + bz) * w.dx - (ax + bx) * w.dz > -1) s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}
// The streetlight: a teal post with a globe at its head, and a basket of flowers on either side.
function raiLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, n = Math.abs(Math.round(x * 3 + z)), c = RAI_BLOOM[n % 4], d = RAI_BLOOM[(n + 1) % 4];
  pavementObstacle(x, z, 0.2);
  raiShaft(s, x, z, 0.15, 0.08, CURB_H, 6.3, RAI_POST);
  raiBead(s, x, 6.75, z, 0.42, 1.0, 0xfff0cc, RAI_WARM);
  // (The baskets hang along the street, so they keep out of the lane and the wall, and high enough to keep out
  // of a camera that follows the truck along the kerb.)
  const n0 = s.mark();
  for (const k of [-1, 1]) s.quad([x - uz * k, 6, z + ux * k], [x + uz * k, 6, z - ux * k], [x + uz * k, 6.12, z - ux * k], [x - uz * k, 6.12, z + ux * k], RAI_POST, -1);
  for (const k of [-1, 1]) { const bx = x - uz * k * 0.95, bz = z + ux * k * 0.95; raiBead(s, bx, 5.6, bz, 0.2, 0.75, k > 0 ? c : d); }
  s.fineFrom(n0);
}

// ---- street fronts ------------------------------------------------------------------------------
// A shop: its striped awning, its upper windows' flowers, and a painted sign on its roof's edge.
function raiShop(s: Batch, w: RaiWall, t: Trim, rnd: () => number, floors: number) {
  const v = Math.floor(rnd() * 64), c = RAI_BRIGHT[v % 3], L = w.len;
  raiAwning(s, w, 0.15, L - 0.15, CURB_H + 3.1, 1.45, c);
  raiQuad(s, w, 0.02, L - 0.02, t.top - 0.3, t.top + 0.32, 0.1, c); raiQuad(s, w, 0.02, L - 0.02, t.top + 0.32, t.top + 0.32, 0.1, c, -1, -0.1);
  if (floors < 3 && L > 5.5) {
    const y = t.top + 0.4, u = L / 2, h = 2.1, H = h * 0.84;
    raiPanel(s, w, u, y, h, 0.14, v >> 2);
    s.quad(raiAt(w, u + H, y, 0.02), raiAt(w, u - H, y, 0.02), raiAt(w, u - H, y + h, 0.02), raiAt(w, u + H, y + h, 0.02), RAI_POST, -1);
  }
  const n0 = s.mark();
  for (let f = 1; f < Math.min(floors, 3); f++) raiBlooms(s, w, 0.4, L - 0.4, CURB_H + 4.2 + (f - 1) * 3.4 + 0.15, RAI_BLOOM[(v + f) % 4]);
  s.fineFrom(n0);
}
// A house: a porch across its front with a lit hem, a string of bulbs at its eave, a lit picture beside its door
// and on each side wall by the street, and a box of flowers at its upper windows. (Its door stands in the bay
// after the middle: facade.ts facadeBox.)
function raiHome(s: Batch, r: Rect, side: number, rnd: () => number, floors: number) {
  const w = raiWall(r, side), v = Math.floor(rnd() * 64), L = w.len, y = CURB_H + 2.75, o = 1.7, c = RAI_BRIGHT[v % 4], m = (Math.round(L / 3.4) || 1), d = Math.floor(m / 2), p = d + 1 < m && v & 4 ? d + 1 : d - 1;
  raiQuad(s, w, 0, L, y, y + 0.75, o, c, -1, 0.03);
  raiQuad(s, w, 0, L, y - 0.22, y, o, RAI_LAMP, RAI_OWN);
  if (p >= 0) raiPanel(s, w, (p + 0.5) * L / m, 0.95, 1.75, 0.05, v);
  for (const k of [1, 3]) { const q = raiWall(r, (side + k) % 4); if (q.len > 4) raiPanel(s, q, k > 1 ? q.len - 2 : 2, 0.95, 2, 0.05, v + k); }
  const n0 = s.mark(), n = Math.max(3, Math.round(L / 2.6));
  s.quad(raiAt(w, 0, y - 0.06, 0.02), raiAt(w, L, y - 0.06, 0.02), raiAt(w, L, y - 0.06, o - 0.02), raiAt(w, 0, y - 0.06, o - 0.02), RAI_LAMP, RAI_OWN);
  for (const u of [0.1, L - 0.1]) { const [x, , z] = raiAt(w, u, 0, o - 0.1); raiShaft(s, x, z, 0.08, 0.08, CURB_H, y - 0.2, RAI_CREAM, -1, w); }
  for (let i = 0; i < n; i++) { const [x, yy, z] = raiAt(w, (i + 0.5) * L / n, y - 0.45, o); raiBead(s, x, yy, z, 0.23, 0.56, RAI_BRIGHT[(i + v) % 4], RAI_OWN, 4, w); }
  if (floors > 1) raiBlooms(s, w, 0.5, L - 0.5, y + 0.95, RAI_BLOOM[v % 4]);
  s.fineFrom(n0);
}
// A works' or a warehouse's wall: painted signs at eye level between a painted band and a lit border of blocks.
// (A wall with a front door at `door` along it has its signs on either side of the door.)
function raiBlank(s: Batch, w: RaiWall, v: number, top: number, door = 0) {
  const n = Math.round(w.len / 6) || 1, h = w.len / n / 2, n0 = s.mark();
  for (let i = 0; i < n * 2; i++) raiQuad(s, w, i * h, i * h + h, top - 1, top - 0.4, 0.09, i % 2 ? RAI_CREAM : RAI_BRIGHT[v & 3], RAI_OWN);
  s.fineFrom(n0);
  for (const [a, b] of door ? [[0.1, door - 1.3], [door + 1.3, w.len - 0.1]] : [[0.1, w.len - 0.1]]) {
    raiQuad(s, w, a, b, CURB_H + 0.02, 0.75, 0.05, RAI_BRIGHT[1 + n % 2]); raiQuad(s, w, a, b, 0.75, 0.92, 0.05, RAI_CREAM, RAI_OWN);
    const m = Math.round((b - a) / 4) || 1, q = (b - a) / m, y = Math.min(2.4, (q - 0.3) / 1.68);
    if (top > 4.4 && y > 0.9) for (let i = 0; i < m; i++) raiPanel(s, w, a + (i + 0.5) * q, 1.05, y, 0.07, v++);
  }
}
// Painted signs in the bays of a shop's front, but for the two its door stands between (city.ts DRAW.lotBuilding).
function raiSigns(s: Batch, w: RaiWall, v: number) {
  const n = Math.round(w.len / 3.4), b = Math.round(n / 2);
  for (let i = 0; i < n; i++) if (i !== n - b && i !== n - b - 1) raiPanel(s, w, (i + 0.5) * w.len / n, 1, 1.75, 0.05, v + i);
}
const raiLot: TrimDrawer = (R, _g, s, rnd, t) => {
  const w = raiWall(t, 2), v = Math.floor(rnd() * 64), floors = R.floors as number;
  if (R.use === "shop" || R.use === "tower") {
    raiSigns(s, w, v);
    for (const k of [1, 3]) { const q = raiWall(t, k); if (q.len > 5) for (const u of [2.6, q.len - 2.6]) raiPanel(s, q, u, 1, 2.4, 0.05, v + k + (u > 3 ? 1 : 0)); }
  }
  if (R.use === "shop") raiShop(s, w, t, rnd, floors);
  else if (R.use === "house") raiHome(s, t, 2, rnd, floors);
  else if (R.use === "pavilion") {
    // A market tent: a striped roof over the little shop, with a lit hem.
    raiAwning(s, w, 0.1, w.len - 0.1, CURB_H + 2.95, 1.3, RAI_BRIGHT[v % 3]);
    const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, hx = (t.x1 - t.x0) / 2 + 0.2, hz = (t.z1 - t.z0) / 2 + 0.2, K = [[-hx, -hz], [0, -hz], [hx, -hz], [hx, 0], [hx, hz], [0, hz], [-hx, hz], [-hx, 0]], y = t.high + 0.03;
    for (let i = 0; i < 8; i++) { const p = K[i], q = K[(i + 1) % 8]; s.tri(x + p[0], y, z + p[1], x + q[0], y, z + q[1], x, y + 2.4, z, i % 2 ? RAI_CREAM : RAI_BRIGHT[v % 3]); }
  } else if (R.use === "tower") {
    raiAwning(s, w, 0.4, w.len - 0.4, CURB_H + 3.4, 1.7, RAI_BRIGHT[v % 3]);
    for (let f = 1; f < Math.min(floors, 9); f += 2) raiBlooms(s, w, 0.3, w.len - 0.3, CURB_H + 5 + (f - 1) * 3.6 + 0.02, RAI_BLOOM[(v + f) % 4]);
    raiQuad(s, w, 0.02, w.len - 0.02, t.top - 0.6, t.top - 0.1, 0.06, RAI_BRIGHT[v % 4], RAI_OWN);
  } else { const n = (Math.round(w.len / 3.4) || 1); raiBlank(s, w, v, t.top, w.len * (n > 1 ? 1 - Math.round(n / 2) / n : 0.5)); for (const k of [1, 3]) raiBlank(s, raiWall(t, k), v + k, t.top); }
};
const raiHouse: TrimDrawer = (R, _g, s, rnd, t) => raiHome(s, t, t.front, rnd, R.floors as number);
const raiShopBlock: TrimDrawer = (R, _g, s, rnd, t) => { if (t.front < 0) return; const w = raiWall(t, t.front); raiSigns(s, w, Math.floor(t.top * 9)); raiShop(s, w, t, rnd, R.floors as number); };

// ---- docks and works ----------------------------------------------------------------------------
// A dock: painted signs on its doors (a working door's goes behind dockfx.ts's dark doorway as it opens),
// a striped awning over the row of doors, waves along the platform and flowers painted on the yard.
const raiDock: TrimDrawer = (R, g, s, _rnd, t) => {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = raiWall(W, f);
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  L.bays.forEach((b, i) => {
    if (lr(i) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;
    const hh = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1);
    raiPanel(s, w, U(b), P + (H - hh) / 2, hh, 0.125, v + i);
  });
  // Waves along the platform's face, in two blues under a lit cream crest.
  const face = raiWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), n = Math.round(face.len / 1.5);
  raiQuad(s, face, 0.05, face.len - 0.05, 0.16, 0.6, 0.03, 0x2f6fb0);
  for (let i = 0; i < n; i++) { const a = raiAt(face, 0.05 + i * (face.len - 0.1) / n, 0.6, 0.03), b = raiAt(face, 0.05 + (i + 1) * (face.len - 0.1) / n, 0.6, 0.03), c = raiAt(face, 0.05 + (i + 0.5) * (face.len - 0.1) / n, 1.0, 0.03); s.aux.set(0, 0, RAI_OWN); s.tri(...a, ...b, ...c, i % 2 ? RAI_TEAL : RAI_CREAM, [-face.dz, 0, face.dx], true); s.aux.set(0, 0, -1); }
  const S = L.deep ? dockSign(L, DC.fac) : null, y1 = P + H + 1.0;
  if (t.top > y1 + 1) for (const [a, b] of S ? [[0.1, U(S.a) - 5.3], [U(S.a) + 5.3, w.len - 0.1]] : [[0.1, w.len - 0.1]]) if (b - a > 1) raiAwning(s, w, a, b, y1, 1.3, RAI_BRIGHT[v % 3]);
  // Two flowers painted on the yard before each door.
  L.bays.forEach((b, i) => {
    const y = 0.05 + i * 0.002;
    for (let k = 0; k < 10; k++) { const q = k * 1.257 + i, [x, z] = frontPt(side, b, L.edge * (k < 5 ? 0.35 : 0.8)), at = (h: number) => [x + Math.cos(q + h) * 1.7, y, z + Math.sin(q + h) * 1.7] as const; g.tri(x, y, z, ...at(-0.5), ...at(0.5), i % 2 ? 0xfbd8e0 : 0xf2a8bc); }
  });
  for (const k of [1, 2, 3]) raiBlank(s, raiWall(W, (f + k) % 4), v + k, t.top);
};
const raiWorks: TrimDrawer = (R, _g, s, _rnd, t) => {
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) raiBlank(s, raiWall(t, i), Math.floor(t.top * 100) + i, t.top);
};

// A little building or container at the kerb: a painted sign on its roof, and one on a container's sides.
const raiStand: TrimDrawer = (R, _g, s, _rnd, t) => {
  const L = R.L as StandLayout, w = raiWall(t, t.front), v = Math.floor(L.look * 99), u = w.len / 2;
  raiPanel(s, w, u, 2.95, 2, -1, v); raiQuad(s, w, u + 1.68, u - 1.68, 2.95, 4.95, -1.1, RAI_NAVY);
  if (L.stand === "container") for (const k of [1, 3]) { const q = raiWall(t, (t.front + k) % 4); raiPanel(s, q, q.len / 2, 0.8, 1.8, 0.04, v + k); }
};

// ---- streets ------------------------------------------------------------------------------------
function raiString(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, kites = v % 3 === 2;
  stringAcross(s, R.half as number, 8.5, RAI_POST, { hang: kites ? ["kite", "bulb"] : "lantern", colors: [...RAI_BRIGHT, RAI_CREAM], every: kites ? 1.3 : 2, size: kites ? 1 : 1.05, sag: 0.4 });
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
    const P = [[0, 0.16, 0.2], [0.1, 0.2, 0.3], [0.24, 0.42, 0.62], [0.42, 0.66, 0.95], [0.6, 0.8, 1.15], [0.78, 0.74, 1.05], [0.92, 0.5, 0.75], [1, 0.16, 0.2]].map(([u, w, h]) => [...at(u), w, h]);
    raiSweep(s, P, cols, RAI_OWN);
    // Its tail fin spread at the foot, and its eyes.
    const z = k * half; for (const q of [0.8, -1.1]) for (const f of [-1, 1]) s.tri(f * 0.02, 3.6, z * 0.995, f * 0.02, 1.3, z - k * 0.1, f * 0.02, 1.95, z + k * q, cols[0], [f, 0, 0]);
    const e = at(0.88); for (const f of [-1, 1]) raiBead(s, f * 0.6, e[1] + 0.15, e[2], 0.26, 0.56, RAI_NAVY, -1);
  }
  raiBead(s, 0, RAI_FISH_H + 0.6, 0, 0.8, 1.7, 0xfff0cc, RAI_WARM);
}
function raiCanoe(s: Batch, x: number, y: number, z: number, len: number, c: number, c2: number) {
  // (Swept along z, then turned to lie along x, as a rack and a wall hold one.)
  const n0 = s.mark(); raiSweep(s, [[-0.5, 0.06, 0.1], [-0.25, 0.42, 0.34], [0.25, 0.42, 0.34], [0.5, 0.06, 0.1]].map(([u, w, h]) => [0, y + Math.abs(u) * 0.5, u * len, w, h]), [c, c, c2]);
  s.transformFrom(n0, { ox: x, oz: z, rot: Math.PI / 2 });
}
// A rack of canoes behind the pavement, under a lit sign of its own.
function raiRack(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number;
  const n0 = s.mark(); for (const x of [-2, 2]) raiShaft(s, x, 0.35, 0.09, 0.09, CURB_H, 3.5, RAI_CREAM);
  for (let i = 0; i < 3; i++) raiCanoe(s, 0, 0.85 + i * 1.1, -0.1, 5.8, RAI_BRIGHT[(v + i) % 4], i % 2 ? RAI_NAVY : RAI_CREAM);
  for (const x of [-2, 2]) raiBead(s, x, 3.85, 0.35, 0.3, 0.7, RAI_BRIGHT[(v + 3) % 4]);
  s.fineFrom(n0);
}
// A market stall: a striped canopy on posts over heaps of fruit and flowers, with bulbs at its front.
function raiStall(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, w = raiWall({ x0: -1.9, x1: 1.9, z0: 0.2, z1: 1.2 }, 2), c = RAI_BRIGHT[v % 3];
  raiAwning(s, w, 0, w.len, 2.4, 1.5, c); s.quad([-1.9, 2.75, 1.2], [1.9, 2.75, 1.2], [1.9, 3.35, 0.2], [-1.9, 3.35, 0.2], c, -1); const n0 = s.mark();
  for (const x of [-1.8, 1.8]) for (const z of [-1.2, 1.1]) raiShaft(s, x, z, 0.06, 0.06, CURB_H, 2.75, RAI_CREAM);
  s.boxOpen(3, 0, 0.55, 0.1, 3.5, 0.8, 1.5, shade(c, 0.8)); s.boxOpen(2, 0, 1.9, 1.1, 3.6, 1.9, 0.06, RAI_CREAM);
  for (let i = 0; i < 4; i++) s.ico(-1.3 + i * 0.87, 1.05, 0.05, 0.5, [0xf06a2a, 0xe04a7a, 0xf0c030, 0x7ac04a, 0xc83a3a][(i + v) % 5], 0.7, i);
  for (const x of [-1.2, 0, 1.2]) raiBead(s, x, 2.15, -1.1, 0.16, 0.4, RAI_GOLD);
  s.fineFrom(n0);
}
// Tulips in rows along the street, a colour to a row; pumpkins' orange in autumn, and bare earth in winter.
function raiTulips(R: Recipe, _g: Batch, s: Batch) {
  const w = R.w as number, d = R.d as number, K = DC.plan.climate, bare = K?.season === "winter" || K?.snowCover, n = Math.round(d / 3);
  for (let i = 0; i < n; i++) {
    const z = 1 + i * 3, c = bare ? 0x6a5442 : K?.season === "autumn" ? [0xe8802a, 0x8a9a3a][i % 2] : [0xe03a3a, 0xf7c733, 0xf06a9a, 0xfbeed2, 0x9a4ac0][(i + (R.v as number)) % 5], h = bare ? 0.2 : 0.75;
    const A = (x: number, y: number, q: number): [number, number, number] => [x, y, z + q];
    s.quad(A(w / 2, 0, 0), A(-w / 2, 0, 0), A(-w / 2, h, 0.5), A(w / 2, h, 0.5), shade(c, 0.85), RAI_OWN); s.quad(A(w / 2, h, 0.5), A(-w / 2, h, 0.5), A(-w / 2, h, 1.5), A(w / 2, h, 1.5), c, -1); s.quad(A(-w / 2, 0, 2), A(w / 2, 0, 2), A(w / 2, h, 1.5), A(-w / 2, h, 1.5), shade(c, 0.85), -1);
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
// Three tulips as tall as a church.
function raiGiants(b: Batch, lit: boolean) {
  [[0, 0, 27, RAI_CORAL], [5, 3, 20, RAI_GOLD], [-4, 4, 16, RAI_PINK]].forEach(([x, z, h, c]) => {
    if (!lit) b.cyl(x, h / 2, z, 0.6, h, 0x3f8a4a, 6);
    b.ico(x, h + 1, z, lit ? 3.3 : 3.2, c, 1.1); for (let i = 0; i < 4; i++) { const a = i * 1.571 + h; b.cone(x + Math.cos(a) * 1.7, h + 4, z + Math.sin(a) * 1.7, 1.7, 5, c, 4); }
  });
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
// A kite: a diamond with a tail, its face to local +z.
function raiKiteShape(b: Batch) {
  const T = (p: number[], q: number[], r: number[], c: number) => { for (const k of [-1, 1]) b.tri(p[0], p[1], k * 0.03, q[0], q[1], k * 0.03, r[0], r[1], k * 0.03, c, [0, 0, k], true); };
  b.aux.set(0, 0, RAI_OWN);
  T([0, 3.6], [2.6, 0.6], [0, 0.6], RAI_CORAL); T([0, 3.6], [-2.6, 0.6], [0, 0.6], RAI_GOLD); T([0, -3.6], [2.6, 0.6], [0, 0.6], RAI_GOLD); T([0, -3.6], [-2.6, 0.6], [0, 0.6], RAI_CORAL);
  for (let i = 0; i < 5; i++) { const x = Math.sin(i * 1.3) * 0.5, y = -4.2 - i * 1.3; T([x - 0.5, y + 0.35], [x + 0.5, y + 0.35], [x, y - 0.5], RAI_BRIGHT[i % 4]); }
  b.aux.set(0, 0, -1);
}

export const RAI_DRESS: CityDress = {
  draws: { raiString, raiFish, raiRack, raiStall, raiTulips, raiBoat, raiPlane, raiHall, raiKite() {},
    raiDoor(R) { doorSpot(R.side as number, R.a as number, R.n as number, { h: R.h as number }); } },
  trim: { tree: raiTree, lotBuilding: raiLot, house: raiHouse, shop: raiShopBlock, dock: raiDock, warehouse: raiWorks, stand: raiStand },
  lamp: raiLamp, moorings: true,
  markReach: 700,
  marks: () => [
    { name: "tower", at: [RAI_TOWER[0], RAI_TOWER[1], 0.018], draw: raiTower, lights: raiTowerLights },
    { name: "wheel", at: RAI_WHEEL, draw: raiWheelFrame },
    { name: "flyingBoat", at: [636, -256, 1.2], draw(b) { b.boxR(0, 13, 0, 1.2, 26, 1.2, RAI_CREAM, 0, 0, 0); b.cyl(0, 0.5, 0, 3, 1, RAI_TEAL, 10); const n0 = b.mark(); raiPlaneShape(b, RAI_CORAL, false, 1.6); b.liftFrom(n0, 30); },
      lights(b) { const n0 = b.mark(); raiPlaneShape(b, 0xd8482c, false, 1.63); b.liftFrom(n0, 30); } },
    ...[[516, -16], [403, -677]].map(([x, z]) => ({ name: "octopus", at: [x, z, 0] as [number, number, number], draw: (b: Batch) => raiOctopus(b, false), lights: (b: Batch) => raiOctopus(b, true) })),
    { name: "tulips", at: [468, 464, 0], draw: (b) => raiGiants(b, false), lights: (b) => raiGiants(b, true) },
  ],
  movers: (plan) => {
    const K = [...plan.contents!.blocks.values()].flat().filter((r) => r.k === "raiKite");
    return [
      { n: 2, reach: 420, draw: (b) => raiPlaneShape(b, RAI_CORAL, true, 1.25),
        pose(t, i, p) {
          const s = t * 18 + i * raiTrack.length / 2; raiTrack.at(s + 14, p); const y1 = raiHeight(p.x), h1 = p.yaw; raiTrack.at(s - 14, p); const y0 = raiHeight(p.x), h0 = p.yaw, d = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
          raiTrack.at(s, p); p.yaw = h0 + d / 2; p.y = raiHeight(p.x); p.pitch = Math.atan2(y1 - y0, 28); p.roll = -d * 1.4;
        } },
      { reach: 420, draw: raiWheel, pose(t, _i, p) { [p.x, p.z, p.yaw] = RAI_WHEEL; p.y = RAI_WHEEL_Y; p.pitch = t * Math.PI / 20; } },
      { n: K.length, reach: 200, draw: raiKiteShape,
        pose(t: number, i: number, p: MoverPose) { const r = K[i], a = i * 1.9; p.x = r.at![0] + Math.sin(t * 0.4 + a) * 2.5; p.z = r.at![1] + Math.cos(t * 0.31 + a) * 2.5; p.y = (r.y as number) + Math.sin(t * 0.7 + a) * 1.2; p.yaw = r.at![2] + Math.sin(t * 0.5 + a) * 0.35; p.pitch = Math.sin(t * 0.9 + a) * 0.18; p.roll = Math.sin(t * 0.6 + a) * 0.12 - 0.25; } },
    ];
  },
  // One broad snowy mountain alone on the horizon due south, where the avenues point, over a line of green hills
  // with houses on them. Its snow is in the glow too: rose as the sun goes, and pale under the stars.
  backdrop(b, B) {
    const [px, pz] = B.at(Math.PI / 2, B.R + 700), snow = B.haze(0xb8dcff, 0.05);
    B.fog();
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
