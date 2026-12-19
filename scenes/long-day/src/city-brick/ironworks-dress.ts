// Ironworks's own drawing (docs/long-day-cities.md, "Ironworks"): its hearths, iron fronts and cressets, its
// chimneys, landmarks and movers. Every top-level name starts with "iro", "IRO" or "Iro", since the build
// joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim } from "../contents.ts";
import type { MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import type { Rect } from "../shapes.ts";

const IRO_GREEN = 0x2f7a5a, IRO_RED = 0xc0341f, IRO_CREAM = 0xeedcb0, IRO_DARK = 0x23242a, IRO_STEEL = 0x6c7a82, IRO_BRICK = 0x9a5440;
const IRO_EMBER = 0xe0461a, IRO_HOT = 0xff8420, IRO_GOLD = 0xffc840, IRO_PALE = 0xfff0a0;
const IRO_OWN = -6, IRO_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const IRO_PAINT = [IRO_GREEN, IRO_RED, 0x3f6f8c];

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint (0 +z, 1 +x, 2 -z, 3 -x): u runs along it from its left as the street sees
// it, and o out from it.
interface IroWall { ax: number; az: number; dx: number; dz: number; len: number }
function iroWall(r: Rect, side: number): IroWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len };
}
const iroAt = (w: IroWall, u: number, y: number, o: number): [number, number, number] => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
function iroQuad(s: Batch, w: IroWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1, o1 = o) {
  s.quad(iroAt(w, u0, y0, o), iroAt(w, u1, y0, o), iroAt(w, u1, y1, o1), iroAt(w, u0, y1, o1), c, tile);
}
// A bar `t` thick flat on a wall, from (ua, ya) to (ub, yb).
function iroBar(s: Batch, w: IroWall, ua: number, ya: number, ub: number, yb: number, t: number, o: number, c: number, tile = -1) {
  if (ub < ua) [ua, ya, ub, yb] = [ub, yb, ua, ya];
  const l = Math.hypot(ub - ua, yb - ya), p = -(yb - ya) / l * t / 2, q = (ub - ua) / l * t / 2;
  s.quad(iroAt(w, ua - p, ya - q, o), iroAt(w, ub - p, yb - q, o), iroAt(w, ub + p, yb + q, o), iroAt(w, ua + p, ya + q, o), c, tile);
}
const iroTri = (s: Batch, w: IroWall, p: number[], q: number[], r: number[], o: number, c: number, tile = -1) => {
  s.aux.set(0, 0, tile); s.tri(...iroAt(w, p[0], p[1], o), ...iroAt(w, q[0], q[1], o), ...iroAt(w, r[0], r[1], o), c, [-w.dz, 0, w.dx], true); s.aux.set(0, 0, -1);
};
// Part of a disc standing flat on a wall, `n` slices of it from angle a0 to a1.
function iroDisc(s: Batch, w: IroWall, u: number, y: number, r: number, o: number, c: number, tile = -1, n = 8, a0 = 0, a1 = Math.PI * 2) {
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; iroTri(s, w, [u, y], [u + Math.cos(a) * r, y + Math.sin(a) * r], [u + Math.cos(b) * r, y + Math.sin(b) * r], o, c, tile); }
}
const iroPanel = (s: Batch, w: IroWall, u: number, y: number, h: number, o: number, frame: number) => iroQuad(s, w, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("brick-ironworks", "lit", frame & 3));
// A hearth: an arched iron plate round a fire behind bars, hw half as wide as its fire and h tall.
function iroHearth(s: Batch, w: IroWall, u: number, y: number, hw: number, h: number, o: number, c: number) {
  const up = y + h - hw;
  iroQuad(s, w, u - hw - 0.26, u + hw + 0.26, y - 0.12, up, o, c); iroDisc(s, w, u, up, hw + 0.26, o, c, -1, 5, 0, Math.PI);
  iroQuad(s, w, u - hw, u + hw, y, up, o + 0.025, IRO_EMBER, IRO_OWN); iroDisc(s, w, u, up, hw, o + 0.025, IRO_EMBER, IRO_OWN, 5, 0, Math.PI);
  for (const [k, e, m, q] of [[-0.62, 0.36, 0.62, IRO_HOT], [0.62, 0.36, 0.7, IRO_HOT], [0, 0.6, 0.94, IRO_HOT], [-0.45, 0.25, 0.36, IRO_PALE], [0.4, 0.28, 0.42, IRO_PALE], [0, 0.32, 0.64, IRO_GOLD]]) iroTri(s, w, [u + (k - e) * hw, y], [u + (k + e) * hw, y], [u + k * hw * 0.8, y + h * m], o + (q === IRO_HOT ? 0.05 : 0.075), q, IRO_OWN);
  for (const k of [-0.5, 0, 0.5]) iroQuad(s, w, u + k * hw - 0.045, u + k * hw + 0.045, y, up + hw * 0.8, o + 0.1, IRO_DARK);
}
// A gear flat on a wall, with a hot hub.
function iroGear(s: Batch, w: IroWall, u: number, y: number, r: number, o: number, c: number, hub = IRO_GOLD) {
  iroDisc(s, w, u, y, r * 0.82, o, c, IRO_OWN);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, x = Math.cos(a), z = Math.sin(a); iroBar(s, w, u + x * r * 0.7, y + z * r * 0.7, u + x * r, y + z * r, r * 0.34, o, c, IRO_OWN); }
  iroDisc(s, w, u, y, r * 0.5, o + 0.025, IRO_DARK, -1, 6); iroDisc(s, w, u, y, r * 0.36, o + 0.05, hub, IRO_OWN, 6);
}
// What fills a bay of a wall between 0.5 and 3 m up: a hearth, a painted sign or a gear, by k.
function iroArt(s: Batch, w: IroWall, u: number, y: number, hw: number, h: number, o: number, k: number) {
  const q = ((k % 5) + 5) % 5, c = IRO_PAINT[((k % 3) + 3) % 3];
  if (q === 0 || q === 3) iroHearth(s, w, u, y, Math.min(hw * 0.78, h * 0.5), h, o, q ? IRO_STEEL : c);
  else if (q === 2) iroGear(s, w, u, y + h / 2, Math.min(hw, h / 2), o, IRO_PAINT[(k >> 2) % 2], k & 1 ? IRO_GOLD : IRO_HOT);
  else { const p = Math.min(h, hw / 0.84); iroPanel(s, w, u, y + (h - p) / 2, p, o, k >> 1); }
}
// A four-sided flame or lamp that shines in its own colour after dark: 8 triangles.
function iroBead(s: Batch, x: number, y: number, z: number, r: number, up: number, down: number, c: number, tile = IRO_OWN) {
  const R = [[r, 0], [0, r], [-r, 0], [0, -r]];
  s.aux.set(0, 0, tile);
  for (let i = 0; i < 4; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 4]; for (const k of [up, -down]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k, z, c, [ax + bx, Math.sign(k) * 0.4, az + bz], true); }
  s.aux.set(0, 0, -1);
}
// A square shaft from half width r0 at y0 to r1 at y1.
function iroShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}
// An iron canopy over a front: a striped slope, a lit hem cut in points, and its underside.
function iroCanopy(s: Batch, w: IroWall, u0: number, u1: number, y: number, o: number, c: number) {
  const n = Math.max(3, Math.round((u1 - u0) / 1.3) | 1), W = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * W, k = i % 2 ? IRO_CREAM : c;
    iroQuad(s, w, a, a + W, y + 0.34, y + 0.95, o, k, -1, 0.03);
    iroQuad(s, w, a, a + W, y + 0.14, y + 0.34, o, i % 2 ? IRO_HOT : IRO_GOLD, IRO_OWN); iroTri(s, w, [a, y + 0.14], [a + W / 2, y - 0.16], [a + W, y + 0.14], o, i % 2 ? c : IRO_CREAM, IRO_OWN);
  }
  s.quad(iroAt(w, u0, y + 0.33, 0.02), iroAt(w, u1, y + 0.33, 0.02), iroAt(w, u1, y + 0.33, o - 0.02), iroAt(w, u0, y + 0.33, o - 0.02), 0xd08040, IRO_WARM);
  for (const [u, k] of [[u0, 1], [u1, -1]]) s.tri(...iroAt(w, u, y + 0.34, 0.02), ...iroAt(w, u, y + 0.34, o), ...iroAt(w, u, y + 0.95, 0.02), c, [-w.dx * k, 0, -w.dz * k]);
}
// A gear hung out over the pavement on an arm, with an anvil in its fire, read by whoever drives up the street.
function iroHung(s: Batch, w: IroWall, u: number, y: number, r: number, c: number) {
  const m = 0.35 + r;
  s.quad(iroAt(w, u - 0.06, y + r + 0.22, 0), iroAt(w, u + 0.06, y + r + 0.22, 0), iroAt(w, u + 0.06, y + r + 0.22, m + r), iroAt(w, u - 0.06, y + r + 0.22, m + r), IRO_DARK, -1);
  for (const k of [-1, 1]) {
    // (The sign's own plane stands out from the wall: its wall frame runs along o.)
    const [ax, , az] = iroAt(w, u + k * 0.07, 0, k > 0 ? 0 : 2 * m), [bx, , bz] = iroAt(w, u + k * 0.07, 0, k > 0 ? 2 * m : 0), l = 2 * m, p: IroWall = { ax, az, dx: (bx - ax) / l, dz: (bz - az) / l, len: l };
    iroBar(s, p, 0, y + r + 0.16, l, y + r + 0.16, 0.12, 0, IRO_DARK);
    iroDisc(s, p, m, y, r * 0.8, 0, c, IRO_OWN); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = 0.28; iroTri(s, p, [m + Math.cos(a - b) * r * 0.78, y + Math.sin(a - b) * r * 0.78], [m + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12], [m + Math.cos(a + b) * r * 0.78, y + Math.sin(a + b) * r * 0.78], 0, c, IRO_OWN); }
    iroDisc(s, p, m, y, r * 0.6, 0.025, IRO_GOLD, IRO_OWN, 6);
    iroQuad(s, p, m - r * 0.42, m + r * 0.42, y, y + r * 0.22, 0.05, IRO_DARK); iroQuad(s, p, m - r * 0.14, m + r * 0.14, y - r * 0.22, y, 0.05, IRO_DARK); iroQuad(s, p, m - r * 0.3, m + r * 0.3, y - r * 0.36, y - r * 0.2, 0.05, IRO_DARK);
  }
}

// ---- fronts -------------------------------------------------------------------------------------
const iroClear = (u: number, hw: number, doors: number[]) => !doors.some((d) => Math.abs(d - u) < hw + 0.95);
// An iron shopfront: columns between the bays, something burning or painted in each, a canopy and a hung gear.
function iroShopfront(s: Batch, w: IroWall, doors: number[], v: number, lift: number, deep: number) {
  const L = w.len, n = Math.max(1, Math.round(L / 3.4)), bay = L / n, c = IRO_PAINT[v % 3], y = CURB_H + 3.05 + lift;
  for (let i = 0; i <= n; i++) {
    const u = Math.min(L - 0.2, Math.max(0.2, i * bay));
    if (!iroClear(u, 0.2, doors)) continue;
    iroQuad(s, w, u - 0.19, u + 0.19, CURB_H, y + 0.2, 0.17, c); iroQuad(s, w, u - 0.21, u + 0.21, y - 0.55, y - 0.2, 0.19, IRO_GOLD, IRO_OWN);
    for (const k of [-1, 1]) s.quad(iroAt(w, u + k * 0.19, CURB_H, k > 0 ? 0.17 : 0), iroAt(w, u + k * 0.19, CURB_H, k > 0 ? 0 : 0.17), iroAt(w, u + k * 0.19, y + 0.2, k > 0 ? 0 : 0.17), iroAt(w, u + k * 0.19, y + 0.2, k > 0 ? 0.17 : 0), shade(c, 0.8), -1);
  }
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * bay; if (iroClear(u, bay * 0.3, doors)) iroArt(s, w, u, CURB_H + 0.45, bay * 0.37, 2.35 + lift * 0.6, 0.05, v + i); }
  if (deep > 0) iroCanopy(s, w, 0.05, L - 0.05, y, deep, c);
  if (L > 5) iroHung(s, w, v & 1 ? L * 0.25 : L * 0.75, y + 2.3, 1, IRO_PAINT[(v + 1) % 2]);
}
// A terraced house: an iron hood along its front with a lit hem, a hearth or a sign beside its door, and a lamp.
function iroHome(s: Batch, w: IroWall, door: number, v: number, floors: number) {
  const L = w.len, c = IRO_PAINT[v % 3], y = CURB_H + 2.72, n = Math.max(1, Math.round(L / 3.4)), bay = L / n;
  iroCanopy(s, w, 0.04, L - 0.04, y, 0.95, c);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * bay; if (iroClear(u, 0.7, [door])) iroArt(s, w, u, CURB_H + 0.45, bay * 0.36, 1.95, 0.05, v + i); }
  for (const k of [-1, 1]) { const u = door + k * 1.0; if (u > 0.25 && u < L - 0.25) { const [x, yy, z] = iroAt(w, u, CURB_H + 1.95, 0.24); iroBead(s, x, yy, z, 0.17, 0.42, 0.2, IRO_GOLD); } }
  if (floors > 1) { const a = CURB_H + 3.95; iroQuad(s, w, 0.2, L - 0.2, a, a + 0.14, 0.1, c); for (let i = 0; i < n * 2; i++) { const u0 = 0.2 + i * (L - 0.4) / n / 2, u1 = u0 + (L - 0.4) / n / 2; iroTri(s, w, [u0, a + 0.14], [u1, a + 0.14], [(u0 + u1) / 2, a + 0.75], 0.08, c, IRO_OWN); } }
}
// A works' or a warehouse's wall: hearths, signs and gears at eye level, and a row of hot rivets above.
function iroWorksWall(s: Batch, w: IroWall, doors: number[], v: number, top: number) {
  const n = Math.max(1, Math.round(w.len / 4.6)), h = w.len / n, tall = Math.min(2.7, top - 1.3);
  if (tall < 1.4) return;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * h; if (iroClear(u, h * 0.36, doors)) iroArt(s, w, u, 0.75, h * 0.4, tall, 0.06, v + i * (v % 2 ? 1 : 3)); }
  if (top < 5) return;
  iroQuad(s, w, 0.05, w.len - 0.05, 3.95, 4.15, 0.08, IRO_PAINT[v % 3]); iroQuad(s, w, 0.05, w.len - 0.05, 4.15, 4.4, 0.08, IRO_HOT, IRO_OWN);
}
function iroFront(R: Recipe, _g: Batch, s: Batch) {
  const L = R.w as number, v = R.v as number, top = R.top as number, doors = (R.d ?? []) as number[], w = iroWall({ x0: -L / 2, x1: L / 2, z0: 0, z1: 1 }, 2), use = R.use as string;
  if (use === "shop") iroShopfront(s, w, doors, v, 0, 1.2);
  else if (use === "podium") iroShopfront(s, w, doors, v, 0.7, 1.3);
  else if (use === "court") iroShopfront(s, w, doors, v, -0.3, 0.8);
  else iroWorksWall(s, w, doors, v, top);
}
// A brick stack at one end of a house's roof with embers at its mouth, for the high camera.
function iroPots(s: Batch, x: number, z: number, y: number, v: number) {
  iroShaft(s, x, z, 0.6, 0.6, y - 0.6, y + 1.5, IRO_BRICK); iroShaft(s, x, z, 0.7, 0.7, y + 1.5, y + 1.85, v % 2 ? IRO_CREAM : IRO_RED);
  s.quad([x - 0.7, y + 1.85, z + 0.7], [x + 0.7, y + 1.85, z + 0.7], [x + 0.7, y + 1.85, z - 0.7], [x - 0.7, y + 1.85, z - 0.7], IRO_HOT, IRO_OWN);
}
function iroTerrace(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const w = iroWall(t, t.front), v = Math.floor(rnd() * 60), n = Math.max(1, Math.round(w.len / 3.4));
  iroHome(s, w, (Math.floor(n / 2) + 0.5) * w.len / n, v, R.floors as number);
  const [x, , z] = iroAt(w, 0.8, 0, -5); if (v % 2) iroPots(s, x, z, t.top + (R.gable !== undefined ? w.len * 0.2 : 0), v);
}

// ---- docks and works ----------------------------------------------------------------------------
// A dock: a furnace door or a painted one at each bay (a working door's is a painted one, which goes behind
// dockfx.ts's dark doorway as it opens), iron piers between them, and hazard teeth along the platform.
function iroDock(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997), f = FACE_OF[side];
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), w = iroWall(W, f), ends = iroWall(frontRect(side, L.a0, L.a0 + 1, L.wall, 39.5), f), flip = Math.hypot(ends.ax - w.ax, ends.az - w.az) > 1.5, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  L.bays.forEach((b, i) => {
    const near = used.some((u) => Math.abs(u - i) <= 1), on = used.includes(i);
    if (lr(i) < 0.18 && !near) return;
    if (on || (i + v) % 3 === 2) { const h = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1); iroPanel(s, w, U(b), P + (H - h) / 2, h, 0.118, v + i); }
    else iroHearth(s, w, U(b), P + 0.2, Math.min(dw * 0.78, 1.25), H - 0.45, 0.12, IRO_PAINT[(v + i) % 3]);
  });
  const face = iroWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), n = Math.round(face.len / 1.4);
  for (let i = 0; i < n; i++) { const a = i * face.len / n, b = (i + 1) * face.len / n; iroTri(s, face, [a, 0.12], [b, 0.12], [(a + b) / 2, 1.02], 0.03, i % 2 ? IRO_HOT : IRO_GOLD, IRO_OWN); }
  const y1 = P + H + 1, S = L.deep ? dockSign(L, DC.fac) : null;
  L.bays.forEach((b, i) => { if (i && Math.abs(b - L.bays[i - 1]) > dw * 2 + 1) { const m = (U(b) + U(L.bays[i - 1])) / 2; iroQuad(s, w, m - 0.26, m + 0.26, P, y1 - 0.1, 0.085, IRO_PAINT[v % 3]); iroQuad(s, w, m - 0.26, m + 0.26, y1 - 1, y1 - 0.55, 0.11, IRO_GOLD, IRO_OWN); } });
  if (t.top > y1 + 1) for (const [a, b] of S ? [[0.1, U(S.a) - 5.3], [U(S.a) + 5.3, w.len - 0.1]] : [[0.1, w.len - 0.1]]) if (b - a > 1) iroCanopy(s, w, a, b, y1, 1.1, IRO_PAINT[v % 3]);
  for (const k of [1, 2, 3]) iroWorksWall(s, iroWall(W, (f + k) % 4), [], v + k * 2, t.top);
  // The store beside a shallow dock has an iron front of its own, under its awning.
  if (!L.deep) { const q = iroWall(frontRect(side, L.a1, 48.5, 2, 39.5), f), m = Math.max(1, Math.round(q.len / 3.4)), b = q.len / m; for (let i = 0; i < m; i++) if (i !== m >> 1) iroArt(s, q, (i + 0.5) * b, CURB_H + 0.45, b * 0.37, 2.2, 0.05, v + i); }
}
function iroWorks(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) iroWorksWall(s, iroWall(t, i), [], Math.floor(t.top * 100) + i, t.top);
}
// A saw-tooth roof: each tooth a hot pane to one side and slates to the other.
function iroSaw(R: Recipe, _g: Batch, s: Batch) {
  const W = (R.w as number) / 2, D = R.d as number, y = R.y as number, n = Math.max(2, Math.round(D / 7)), q = D / n, h = 2.4;
  for (let i = 0; i < n; i++) {
    const a = -D / 2 + i * q, b = a + q - 0.4, m = a + q * 0.3;
    s.quad([W, y, a], [-W, y, a], [-W, y + h, m], [W, y + h, m], i % 2 ? IRO_HOT : IRO_GOLD, IRO_OWN); s.quad([-W, y, b], [W, y, b], [W, y + h, m], [-W, y + h, m], 0x4a5258, -1);
    for (const k of [-1, 1]) { s.tri(k * W, y, a, k * W, y, b, k * W, y + h, m, IRO_BRICK, [k, 0, 0]); s.quad([k * W * 0.34 + 0.12, y + 0.05, a - 0.03], [k * W * 0.34 - 0.12, y + 0.05, a - 0.03], [k * W * 0.34 - 0.12, y + h, m - 0.03], [k * W * 0.34 + 0.12, y + h, m - 0.03], IRO_DARK, -1); }
  }
}
// A round brick chimney with two cream bands, a flared cap and a ring of fire.
function iroStack(R: Recipe, _g: Batch, s: Batch) {
  const y = R.y as number, h = R.h as number, c = (R.v as number) % 2 ? 0x8a4c3c : IRO_BRICK, n = 8, r = (k: number) => 1.75 - 0.75 * k;
  const ring = (k0: number, k1: number, e: number, q: number, tile = -1) => {
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, A = r(k0) + e, B = r(k1) + e, p = (an: number, q: number, k: number): [number, number, number] => [Math.cos(an) * q, y + h * k, -Math.sin(an) * q]; s.quad(p(a, A, k0), p(b, A, k0), p(b, B, k1), p(a, B, k1), q, tile); }
  };
  ring(0, 0.62, 0, c); ring(0.62, 0.68, 0.12, IRO_CREAM); ring(0.68, 0.84, 0, c); ring(0.84, 0.9, 0.12, IRO_HOT, IRO_OWN); ring(0.9, 1, 0.3, IRO_CREAM);
}

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: a green iron post with a red collar, and a basket of fire at its head.
function iroLamp(s: Batch, x: number, z: number) {
  pavementObstacle(x, z, 0.2);
  iroShaft(s, x, z, 0.24, 0.18, CURB_H, 1.1, IRO_RED); iroShaft(s, x, z, 0.11, 0.08, 1.1, 5.9, IRO_GREEN);
  iroShaft(s, x, z, 0.16, 0.46, 5.75, 6.35, IRO_DARK); iroShaft(s, x, z, 0.47, 0.5, 6.35, 6.5, IRO_RED);
  iroBead(s, x, 6.6, z, 0.44, 1.15, 0.15, IRO_HOT); iroBead(s, x, 6.62, z, 0.52, 0.55, 0.1, IRO_GOLD);
}
// A lattice beam across a street on two lattice towers, with a fire at each end and a gear or a ladle hung from it.
function iroGantry(R: Recipe, _g: Batch, s: Batch) {
  const half = R.half as number, v = R.v as number, c = IRO_PAINT[v % 3], lo = 7.6, hi = 9;
  overhead(-0.5, 0.6 - half, 0.5, half - 0.6);
  for (const k of [-1, 1]) {
    const z = k * half; pavementObstacle(0, z, 0.45);
    iroShaft(s, 0, z, 0.42, 0.42, 0, 1, IRO_CREAM);
    for (const a of [-0.3, 0.3]) s.box(a, 5, z, 0.14, 8, 0.14, c);
    for (let i = 0; i < 4; i++) for (const q of [-1, 1]) s.quad([q * 0.3, 1 + i * 2, z - 0.07], [q * 0.3, 1 + i * 2, z + 0.07], [-q * 0.3, 3 + i * 2, z + 0.07], [-q * 0.3, 3 + i * 2, z - 0.07], c, -1);
    iroBead(s, 0, 9.35, z, 0.5, 1.2, 0.3, IRO_HOT); iroBead(s, 0, 9.4, z, 0.58, 0.55, 0.2, IRO_GOLD);
  }
  for (const y of [lo, hi]) s.box(0, y, 0, 0.5, 0.18, half * 2, c);
  const n = Math.round(half / 1.1);
  for (let i = 0; i < n; i++) { const a = -half + i * 2 * half / n, b = a + 2 * half / n, [p, q] = i % 2 ? [lo, hi] : [hi, lo]; for (const x of [-0.12, 0.12]) s.quad([x, p - 0.1, x > 0 ? b : a], [x, p - 0.1 + (0), x > 0 ? a : b], [x, q + 0.1, x > 0 ? a : b], [x, q + 0.1, x > 0 ? b : a], c, -1); }
}
// Two pairs of rails, each in a strip of dark setts, along a street.
function iroRail(R: Recipe, g: Batch) {
  const l = (R.len as number) / 2, strip = (z: number, w: number, y: number, c: number) => g.quad([-l, y, z + w], [l, y, z + w], [l, y, z - w], [-l, y, z - w], c, -1);
  for (const z of [-2.6, 2.6]) { strip(z, 1.05, 0.014, 0x4a4648); for (const k of [-0.72, 0.72]) strip(z + k, 0.09, 0.034, 0xb4bcc0); }
}
// What stands behind a pavement: a slag cart, hot ingots, a great gear, an anvil or a pair of engine wheels.
function iroPiece(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, c = IRO_PAINT[v % 3], y = CURB_H, hot = (x: number, yy: number, z: number, w: number, h: number, d: number, q: number) => { s.aux.set(0, 0, IRO_OWN); s.box(x, yy, z, w, h, d, q); s.aux.set(0, 0, -1); };
  const wheel = (x: number, r: number, z: number, q: number) => { s.cyl(x, y + r, z, r, 0.2, q, 10, Math.PI / 2); s.aux.set(0, 0, IRO_OWN); s.cyl(x, y + r, z, r * 0.3, 0.3, IRO_GOLD, 6, Math.PI / 2); s.aux.set(0, 0, -1); };
  if (v % 5 === 0) {   // a slag cart, its load still molten
    for (const x of [-1.1, 1.1]) for (const z of [-0.6, 0.6]) s.cyl(x, y + 0.35, z, 0.35, 0.16, IRO_DARK, 8, Math.PI / 2);
    s.box(0, y + 0.75, 0, 3.4, 0.25, 1.3, IRO_DARK); iroTub(s, 0, y + 0.9, 1.35, 1.2, c);
  } else if (v % 5 === 1) for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) hot((k - (2 - i) / 2) * 1.35, y + 0.3 + i * 0.56, 0, 1.15, 0.5, 1.4, [IRO_EMBER, IRO_HOT, IRO_GOLD][i]);
  else if (v % 5 === 2) {
    const w = iroWall({ x0: -1.8, x1: 1.8, z0: 0, z1: 0.3 }, 2), b = iroWall({ x0: -1.8, x1: 1.8, z0: 0, z1: 0.3 }, 0);
    iroGear(s, w, 1.8, y + 1.65, 1.65, 0, c); iroGear(s, b, 1.8, y + 1.65, 1.65, 0, c); s.box(0, y + 0.25, 0.15, 2.6, 0.5, 1.1, IRO_STEEL);
  } else if (v % 5 === 3) {
    s.box(0, y + 0.45, 0, 1.5, 0.9, 1.1, 0x7a5236); s.box(0, y + 1.15, 0, 1.3, 0.5, 0.7, IRO_DARK); s.box(0.1, y + 1.65, 0, 2.6, 0.5, 1, 0x3a4048); s.cone(-1.7, y + 1.7, 0, 0.42, 1, 0x3a4048, 6, 0, 0, Math.PI / 2);
    hot(0.3, y + 2.02, 0, 1.6, 0.24, 0.5, IRO_GOLD);
  } else for (const z of [-0.6, 0.6]) { wheel(-1, 1.15, z, c); wheel(1.3, 0.95, z, c); }
}
// An open iron tub flared to r at its brim, brim-full of molten iron.
function iroTub(s: Batch, x: number, y: number, r: number, h: number, c: number) {
  iroShaft(s, x, 0, r * 0.55, r * 0.8, y, y + h, c); iroShaft(s, x, 0, r * 0.84, r * 0.84, y + h * 0.82, y + h, IRO_CREAM);
  s.quad([x - r * 0.82, y + h - 0.04, r * 0.82], [x + r * 0.82, y + h - 0.04, r * 0.82], [x + r * 0.82, y + h - 0.04, -r * 0.82], [x - r * 0.82, y + h - 0.04, -r * 0.82], IRO_EMBER, IRO_OWN);
  iroBead(s, x, y + h - 0.02, 0, r * 0.72, 0.5, 0.1, IRO_GOLD);
}


// ---- the ore railway ------------------------------------------------------------------------------
// One block's length of a viaduct down the middle of a street: a deck between lattice girders, red over the
// crossings.
const IRO_DECK = 7;
function iroDeck(R: Recipe, _g: Batch, s: Batch) {
  const l = (R.len as number) / 2, n = Math.round(l / 2.5), q = 2 * l / n, lo = IRO_DECK - 0.6, hi = IRO_DECK + 2;
  s.span(-l, IRO_DECK, -3, l, IRO_DECK + 0.4, 3, 0x55504c); overhead(-l, -3.2, l, 3.2);
  for (const z of [-0.72, 0.72]) s.span(-l, IRO_DECK + 0.4, z - 0.08, l, IRO_DECK + 0.55, z + 0.08, 0xb4bcc0);
  for (const k of [-1, 1]) {
    s.span(-l, lo, k * 3 - 0.14, l, lo + 0.55, k * 3 + 0.14, IRO_RED); s.span(-l, hi - 0.25, k * 3 - 0.14, l, hi, k * 3 + 0.14, IRO_GREEN);
    for (let i = 0; i < n; i++) {
      const a = -l + i * q, [x, y] = i % 2 ? [a, a + q] : [a + q, a];
      for (const f of [-1, 1]) { const [p, r] = f > 0 ? [0.16, -0.16] : [-0.16, 0.16]; s.quad([x + p, lo + 0.5, k * 3 + f * 0.1], [y + p, hi - 0.2, k * 3 + f * 0.1], [y + r, hi - 0.2, k * 3 + f * 0.1], [x + r, lo + 0.5, k * 3 + f * 0.1], IRO_GREEN, -1); s.quad([x + r, lo + 0.5, k * 3 + f * 0.1], [y + r, hi - 0.2, k * 3 + f * 0.1], [y + p, hi - 0.2, k * 3 + f * 0.1], [x + p, lo + 0.5, k * 3 + f * 0.1], IRO_GREEN, -1); }
      if (i % 3 === 1) iroBead(s, a, lo - 0.22, k * 3, 0.24, 0.3, 0.3, IRO_GOLD);
    }
  }
}
// What holds it up: a pair of columns at the kerbs, flared at the foot, under a beam.
function iroBent(R: Recipe, _g: Batch, s: Batch) {
  const half = R.half as number; overhead(-0.4, 0.6 - half, 0.4, half - 0.6);
  for (const k of [-1, 1]) { pavementObstacle(0, k * half, 0.45); iroShaft(s, 0, k * half, 0.42, 0.22, 0, 1.4, IRO_CREAM); iroShaft(s, 0, k * half, 0.22, 0.22, 1.4, 6.4, IRO_GREEN); iroBead(s, 0, 4.6, k * (half - 0.45), 0.2, 0.5, 0.25, IRO_GOLD); }
  s.box(0, 6.1, 0, 0.5, 0.6, half * 2 + 0.5, IRO_GREEN);
}
// The shed a train waits in, which spans its street between two crossings: hot windows and a vented roof. Its mouth faces local +x.
function iroShed(R: Recipe, _g: Batch, s: Batch) {
  const l = (R.len as number) / 2, y0 = 6.5, y1 = 11.2, w = 4.3, r: Rect = { x0: -l, x1: l, z0: -w, z1: w };
  overhead(-l, -w, l, w);
  s.span(-l, y0, -w, l, y0 + 0.4, w, IRO_DARK);
  for (const side of [0, 2, 3]) iroQuad(s, iroWall(r, side), 0, side === 3 ? 2 * w : 2 * l, y0 + 0.4, y1, 0, 0x7c4638);
  for (const side of [0, 2]) { const q = iroWall(r, side), n = Math.round(l / 2.6); for (let i = 0; i < n; i++) { const u = (i + 0.5) * 2 * l / n; iroQuad(s, q, u - 1.3, u + 1.3, y0 + 1.4, y0 + 2.9, 0.03, i % 2 ? IRO_GOLD : IRO_HOT, IRO_OWN); iroDisc(s, q, u, y0 + 2.9, 1.3, 0.03, i % 2 ? IRO_GOLD : IRO_HOT, IRO_OWN, 4, 0, Math.PI); for (const k of [-0.45, 0.45]) iroQuad(s, q, u + k - 0.06, u + k + 0.06, y0 + 1.4, y0 + 4, 0.06, IRO_DARK); } iroQuad(s, q, 0, 2 * l, y0 + 0.4, y0 + 0.9, 0.04, IRO_GREEN); }
  const e = iroWall(r, 1);
  iroQuad(s, e, 0, 1.5, y0, y1, 0, IRO_GREEN); iroQuad(s, e, 2 * w - 1.5, 2 * w, y0, y1, 0, IRO_GREEN); iroQuad(s, e, 1.5, 2 * w - 1.5, y0 + 0.4, y1, -2.5, 0x141418);
  s.prism(0, y1 + 1.3, 0, 2 * l + 0.6, 2.6, 2 * w + 0.8, 0x47525a); s.box(0, y1 + 2.5, 0, 2 * l - 4, 1, 1.8, IRO_GREEN); for (const k of [-1, 1]) s.quad([k * (l - 2.2), y1 + 2.2, k * 0.94], [-k * (l - 2.2), y1 + 2.2, k * 0.94], [-k * (l - 2.2), y1 + 2.85, k * 0.94], [k * (l - 2.2), y1 + 2.85, k * 0.94], IRO_HOT, IRO_OWN);
}
// The lines: each a street's middle from its west shed's to its east shed's, for its train.
const IRO_LINES: { z: number; x0: number; x1: number; at: number }[] = [{ z: 429, x0: 39, x1: 459, at: 0 }, { z: -531, x0: -21, x1: 279, at: 37 }];
const IRO_TRAIN_V = 8;
// How far along its line a train is at time t: across, 9 s in its shed, and back.
function iroTrainAt(L: (typeof IRO_LINES)[0], t: number): [x: number, dir: number] {
  const run = (L.x1 - L.x0) / IRO_TRAIN_V, T = run + 9, n = (t + L.at) / T, k = Math.floor(n), u = Math.min(1, (n - k) * T / run), e = u * u * (3 - 2 * u) * 0.25 + u * 0.75;
  return k % 2 ? [L.x1 - (L.x1 - L.x0) * e, -1] : [L.x0 + (L.x1 - L.x0) * e, 1];
}
function iroTrain(b: Batch) {
  const y = 0.6, hot = (fn: () => void) => { b.aux.set(0, 0, IRO_OWN); fn(); b.aux.set(0, 0, -1); };
  const wheels = (x: number, r: number) => { for (const z of [-1.1, 1.1]) b.cyl(x, y + r, z, r, 0.2, IRO_RED, 8, Math.PI / 2); };
  // The engine, its nose to +x: its boiler, cab, tanks, chimney and lamp.
  b.box(13, y + 1, 0, 8, 0.5, 2.2, IRO_RED); b.cyl(14.2, y + 2.3, 0, 1.1, 5.4, IRO_GREEN, 10, 0, Math.PI / 2); b.cyl(17, y + 2.3, 0, 1.15, 0.4, IRO_DARK, 10, 0, Math.PI / 2);
  b.box(10.6, y + 2.6, 0, 2.6, 2.8, 2.5, IRO_GREEN); b.box(10.6, y + 4.15, 0, 3.2, 0.3, 2.9, IRO_CREAM); b.cyl(15.8, y + 4, 0, 0.42, 1.5, IRO_DARK, 8); b.cyl(15.8, y + 4.8, 0, 0.55, 0.3, IRO_GOLD, 8); b.cyl(13.4, y + 3.6, 0, 0.42, 0.9, IRO_GOLD, 8);
  hot(() => { b.box(10.6, y + 3, 0, 1.4, 1, 2.56, IRO_GOLD); b.cyl(17.3, y + 3, 0, 0.5, 0.3, IRO_PALE, 8, 0, Math.PI / 2); b.box(9.25, y + 2.2, 0, 0.2, 1.6, 1.4, IRO_HOT); });
  for (const x of [11, 13, 15]) wheels(x, 0.65);
  // Four tubs of molten iron behind it.
  for (let i = 0; i < 4; i++) {
    const x = 6 - i * 5.6; b.box(x, y + 0.75, 0, 4.8, 0.3, 2, IRO_DARK); wheels(x - 1.5, 0.45); wheels(x + 1.5, 0.45);
    iroTub(b, x, y + 0.9, 1.7, 1.7, [IRO_RED, IRO_STEEL][i % 2])
  }
}

// ---- the roundhouse -----------------------------------------------------------------------------
// A half ring of six engine stalls round a turntable, open to the south. (The turntable's bridge is a mover.)
const IRO_TABLE: [number, number] = [39, 160];
function iroRound(_R: Recipe, g: Batch, s: Batch) {
  const A = (i: number) => Math.PI * i / 6, P = (a: number, r: number, y: number): [number, number, number] => [Math.cos(a) * r, y, -Math.sin(a) * r], r0 = 9.6, r1 = 18.4, y0 = CURB_H, h0 = 7.4, h1 = 5.4;
  g.cyl(0, y0 + 0.03, 0, 20.5, 0.06, 0x4c4846, 18); g.cyl(0, y0 + 0.09, 0, 7, 0.06, IRO_CREAM, 18); g.cyl(0, y0 + 0.15, 0, 6.4, 0.06, 0x26242a, 18);
  for (let i = 0; i < 6; i++) {
    const a = A(i), b = A(i + 1), m = (a + b) / 2, mouth: IroWall = (() => { const p = P(a, r0, 0), q = P(b, r0, 0), l = Math.hypot(q[0] - p[0], q[2] - p[2]); return { ax: q[0], az: q[2], dx: (p[0] - q[0]) / l, dz: (p[2] - q[2]) / l, len: l }; })();
    s.quad(P(a, r1, y0), P(b, r1, y0), P(b, r1, h1), P(a, r1, h1), IRO_BRICK, -1); s.quad(P(a, r1 + 0.4, h1), P(b, r1 + 0.4, h1), P(b, r0 - 0.5, h0), P(a, r0 - 0.5, h0), 0x47525a, -1);
    iroQuad(s, mouth, 0, mouth.len, y0, h0, 0, IRO_BRICK);
    const u = mouth.len / 2; iroQuad(s, mouth, u - 1.8, u + 1.8, y0, 3.6, 0.05, IRO_PAINT[i % 2]); iroDisc(s, mouth, u, 3.6, 1.8, 0.05, IRO_PAINT[i % 2], -1, 6, 0, Math.PI);
    if (i % 2) { iroQuad(s, mouth, u - 1.45, u + 1.45, y0, 3.6, 0.08, IRO_HOT, IRO_OWN); iroDisc(s, mouth, u, 3.6, 1.45, 0.08, IRO_HOT, IRO_OWN, 6, 0, Math.PI); iroDisc(s, mouth, u, 2.2, 1.15, 0.11, IRO_DARK, -1, 10); iroDisc(s, mouth, u, 2.9, 0.42, 0.14, IRO_PALE, IRO_OWN, 6); iroQuad(s, mouth, u - 1.4, u + 1.4, 0.7, 1.15, 0.14, IRO_RED); }
    for (let k = 0; k < 2; k++) { const w: IroWall = (() => { const p = P(a + (b - a) * k / 2, r1, 0), q = P(a + (b - a) * (k + 1) / 2, r1, 0), l = Math.hypot(q[0] - p[0], q[2] - p[2]); return { ax: p[0], az: p[2], dx: (q[0] - p[0]) / l, dz: (q[2] - p[2]) / l, len: l }; })(); iroHearth(s, w, w.len / 2, 0.8, 1.1, 3, (r1 - r1 * Math.cos(Math.PI / 12)) + 0.06, IRO_PAINT[(i + k) % 3]); }
    const c = P(m, 13.5, 0); iroShaft(s, c[0], c[2], 0.55, 0.4, 6, 9.6, IRO_DARK); iroBead(s, c[0], 9.8, c[2], 0.6, 0.9, 0.3, IRO_HOT);
    s.boxR(P(m, 8.3, 0)[0], y0 + 0.2, P(m, 8.3, 0)[2], 2.6, 0.12, 0.2, 0xb4bcc0, 0, m, 0);
  }
  for (const k of [0, 6]) { const a = A(k), p = P(a, r0, 0), q = P(a, r1, 0), f = k ? [q, p] : [p, q]; for (const [u, v] of [[f[0], f[1]], [f[1], f[0]]]) { const hu = Math.hypot(u[0], u[2]) < 12 ? h0 : h1, hv = Math.hypot(v[0], v[2]) < 12 ? h0 : h1; s.quad([u[0], y0, u[2]], [v[0], y0, v[2]], [v[0], hv, v[2]], [u[0], hu, u[2]], IRO_BRICK, -1); } }
}

// ---- landmarks ----------------------------------------------------------------------------------
// The Iron Smith, 35 m tall, who faces +x with an anvil before him. His hammer arm is a mover. After dark he is
// drawn again a little larger in the light of the fire he works at.
const IRO_SMITH: [number, number, number] = [778, 489, Math.PI], IRO_SHOULDER: [number, number, number] = [0.5, 25.5, 5.2], IRO_ANVIL: [number, number] = [11.5, 14.6], IRO_BLOW = 4.2;
function iroSmith(b: Batch, lit: boolean) {
  const e = lit ? 0.16 : 0, box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, k: number, r = 0) => b.boxR(x, y, z, w + e, h + e, d + e, lit ? k : c, 0, 0, r);
  const S = 0x5f7078, A = 0x9a4a2a, SK = 0xb07a58;
  box(0, 3.6, 0, 12, 7.2, 14, 0x6a4038, 0x3a2420); box(0, 7.5, 0, 13, 0.8, 15, IRO_CREAM, 0x8a6040); box(IRO_ANVIL[0], 3.9, 0, 7, 7.8, 8, 0x6a4038, 0x4a2a22);
  for (const z of [-2.5, 2.5]) { box(0, 12, z, 3.4, 8.4, 3, S, 0x6a4a40); box(0.9, 8.6, z, 5, 1.5, 3.2, IRO_DARK, 0x3a2a28); }
  box(0, 20.5, 0, 4.8, 10, 8.4, S, 0x8a5a48); box(0, 24.6, 0, 5.2, 3, 11, S, 0x96604a);
  box(2.2, 17, 0, 1.2, 12.4, 6, A, 0xd86a2a); box(2.6, 19.4, 0, 1.2, 0.9, 6.4, IRO_GOLD, IRO_GOLD);
  box(0.4, 28.6, 0, 3.8, 5, 4.2, SK, 0xe89a5a); box(1.6, 27, 0, 3, 3.6, 4.6, IRO_RED, 0xe0521e); box(0.1, 31.4, 0, 4.4, 1.2, 4.8, IRO_DARK, 0x5a3a30); box(2.4, 31, 0, 2, 0.4, 4.6, IRO_DARK, 0x5a3a30);
  if (lit) for (const z of [-1.1, 1.1]) b.box(2.5, 29.5, z, 0.5, 0.7, 0.8, IRO_PALE); else for (const z of [-1.1, 1.1]) b.box(2.35, 29.5, z, 0.4, 0.6, 0.8, IRO_DARK);
  // His left arm reaches down to the anvil with the tongs, which hold the hot bar.
  box(3.6, 21.8, -5.6, 8.4, 2.6, 2.6, SK, 0xe08a50, -0.72); box(8, 17.4, -4, 5, 0.9, 0.9, IRO_DARK, 0x4a3430, -0.35);
  box(IRO_ANVIL[0], 9.2, 0, 4.2, 2.8, 4.4, 0x3a424a, 0x5a3c34); box(IRO_ANVIL[0], 12.4, 0, 5, 3.6, 8.6, 0x4a545c, 0x7a4a34); b.cone(IRO_ANVIL[0], 12.8, 6, 2, 4.6, lit ? 0x7a4a34 : 0x4a545c, 6, Math.PI / 2);
  b.box(IRO_ANVIL[0], IRO_ANVIL[1] + 0.1, -1, 1.5 + e, 1 + e, 7.6, lit ? IRO_PALE : IRO_GOLD);
  for (const side of [0, 1, 2]) { const w = iroWall({ x0: -6, x1: 6, z0: -7, z1: 7 }, side), n = side === 1 ? 2 : 1; for (let i = 0; i < n; i++) { const u = (i + 0.5) * w.len / n; iroQuad(b, w, u - 1.7, u + 1.7, 0.6, 4, 0.1 + e, IRO_HOT); iroDisc(b, w, u, 4, 1.7, 0.1 + e, IRO_HOT, -1, 6, 0, Math.PI); iroTri(b, w, [u - 1.2, 0.6], [u + 1.2, 0.6], [u, 4.8], 0.2 + e, IRO_GOLD); } }
}
// His right arm and hammer about his shoulder, lying along +x.
function iroSmithArm(b: Batch) {
  b.aux.set(0, 0, IRO_OWN); b.box(0, 0, 0, 3.2, 3.2, 2.8, 0x8a5a48); b.box(3.4, 0, 0, 6.4, 2.5, 2.4, 0xb07048); b.box(7.2, 0, 0, 2, 2.2, 2.2, 0xd08a58); b.box(11, 0, 0, 8, 0.7, 0.7, 0x8a5a36); b.box(14.4, 0, 0, 2.6, 5.4, 3, 0x7a868e); b.box(14.4, -2.5, 0, 2.7, 0.8, 3.1, IRO_HOT); b.aux.set(0, 0, -1);
}
// 0 at rest over his head, 1 on the anvil: a slow lift, a quick blow and a short stay.
const iroBlow = (t: number) => { const u = ((t % IRO_BLOW) + IRO_BLOW) % IRO_BLOW; if (u < 0.5) return 1; if (u < 3) { const k = (u - 0.5) / 2.5; return 1 - k * k * (3 - 2 * k); } return u < 3.75 ? 0 : ((u - 3.75) / 0.45) ** 2; };

// The Great Wheel's engine house, its wheel in the plane of local x and y.
const IRO_WHEELS: [number, number, number][] = [[609, -768, 0], [-768, 489, Math.PI / 2], [309, 776, 0]], IRO_WHEEL_Y = 15.5, IRO_WHEEL_R = 12.5;
function iroWheelHouse(b: Batch, lit: boolean) {
  for (const z of [-3, 3]) {
    if (!lit) { for (const k of [-1, 1]) b.boxR(k * 3.6, IRO_WHEEL_Y / 2, z, 1.2, IRO_WHEEL_Y * 1.06, 1, IRO_GREEN, 0, 0, k * 0.24); b.box(0, 6.5, z, 7, 0.9, 0.9, IRO_GREEN); }
    b.cyl(0, IRO_WHEEL_Y, z * 1.12, 1.5, 0.8, lit ? IRO_PALE : IRO_GOLD, 8, Math.PI / 2);
  }
  for (const k of [-1, 1]) {
    if (!lit) { b.box(k * 19, 6, 0, 9, 12, 12, IRO_BRICK); b.prism(k * 19, 14, 0, 10, 4, 13, 0x47525a); b.cyl(k * 21, 17, 0, 1.6, 16, IRO_BRICK, 8); b.cyl(k * 21, 24, 0, 1.9, 1.2, IRO_CREAM, 8); }
    for (const side of [0, 2]) { const w = iroWall({ x0: k * 19 - 4.5, x1: k * 19 + 4.5, z0: -6, z1: 6 }, side), o = lit ? 0.14 : 0.08; iroQuad(b, w, 2, 7, 1, 6, o, lit ? IRO_HOT : IRO_EMBER); iroDisc(b, w, 4.5, 6, 2.5, o, lit ? IRO_HOT : IRO_EMBER, -1, 6, 0, Math.PI); iroTri(b, w, [2.4, 1], [6.6, 1], [4.5, 7.6], o + 0.1, IRO_GOLD); }
  }
}
function iroFlywheel(b: Batch) {
  const n = 16, R = IRO_WHEEL_R; b.aux.set(0, 0, IRO_OWN);
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * 2 * Math.PI, l = 2 * R * Math.sin(Math.PI / n) + 0.2;
    b.boxR(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95, 0, 1.5, l, 2.2, i % 2 ? IRO_RED : 0x8a2a1c, 0, 0, a);
    const d = i / n * 2 * Math.PI; b.boxR(Math.cos(d) * (R + 0.5), Math.sin(d) * (R + 0.5), 0, 1.5, 1.4, 1.6, i % 2 ? IRO_GOLD : IRO_HOT, 0, 0, d);
    if (i % 2) b.boxR(Math.cos(d) * R * 0.47, Math.sin(d) * R * 0.47, 0, R * 0.94, 0.8, 0.7, IRO_CREAM, 0, 0, d);
  }
  b.cyl(0, 0, 0, 2.4, 2.6, IRO_GOLD, 8, Math.PI / 2); b.aux.set(0, 0, -1);
}

// The Great Pour: a ladle as big as a house tipped on a portal of lattice iron, its iron running down into a mould.
const IRO_POURS: [number, number, number][] = [[159, 221, Math.PI / 2], [-770, 9, 0], [609, 778, Math.PI / 2]], IRO_POUR_Y = 18;
function iroPour(b: Batch, lit: boolean) {
  const e = lit ? 0.12 : 0;
  if (!lit) for (const z of [-9, 9]) {
    for (const x of [-2, 2]) b.box(x, 14, z, 0.8, 28, 0.8, IRO_GREEN);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) b.boxR(0, 3 + i * 5.2, z + k * 0.2, 0.4, 6.6, 0.3, k > 0 ? IRO_GREEN : IRO_RED, 0, 0, k * 0.68);
  }
  if (!lit) { for (const x of [-2, 2]) b.box(x, 28, 0, 1, 1.6, 20, IRO_RED); for (const z of [-5.2, 5.2]) b.box(0, 23.5, z, 0.5, 8, 0.5, IRO_DARK); b.box(5.5, 1.3, 0, 8, 2.6, 9, 0x5a4a46); }
  // The ladle, tipped towards +x, its brim and its load.
  const tip = 0.5;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 2 * Math.PI, d = (i + 1) / 10 * 2 * Math.PI, P = (q: number, r: number, y: number): [number, number, number] => { const x = Math.cos(q) * r, z = -Math.sin(q) * r; return [x * Math.cos(tip) + y * Math.sin(tip), IRO_POUR_Y - x * Math.sin(tip) + y * Math.cos(tip), z]; };
    b.quad(P(a, 3.5 + e, -4), P(d, 3.5 + e, -4), P(d, 4.8 + e, 2.4), P(a, 4.8 + e, 2.4), lit ? (Math.cos((a + d) / 2) > 0 ? 0xa8482a : 0x6a3426) : 0x6c7a82, -1); b.quad(P(a, 5.1 + e, 2.4), P(d, 5.1 + e, 2.4), P(d, 5.1 + e, 3.5), P(a, 5.1 + e, 3.5), lit ? IRO_HOT : IRO_RED, -1);
    b.tri(...P(0, 0, 3.3 + e), ...P(a, 5, 3.3 + e), ...P(d, 5, 3.3 + e), lit ? IRO_GOLD : IRO_HOT); b.tri(...P(0, 0, -4), ...P(d, 3.5, -4), ...P(a, 3.5, -4), IRO_DARK, [-Math.sin(tip), -1, 0]);
  }
  // The stream, and the mould it fills.
  for (const [x, y, h, w, r] of [[6.4, 16.6, 3.2, 1.3, 0.7], [7.4, 9, 13.4, 1.2, 0.02]]) b.boxR(x, y, 0, w + e, h, w * 1.3 + e, lit ? IRO_PALE : IRO_GOLD, 0, 0, r);
  b.box(6, 2.65, 0, 6.4, 0.2 + e, 7, lit ? IRO_GOLD : IRO_HOT);
}

// A gasholder: a ribbed drum under a dome in a tall ring of columns, lamps at their heads.
const IRO_GAS: [number, number, number, number][] = [[636, -321, 0, 17], [99, 516, 0, 9], [99, -444, 0, 13]], IRO_GAS_H = 30;
function iroGas(b: Batch, tank: number, lit: boolean) {
  const n = 10, P = (i: number, r: number): [number, number] => [Math.cos(i / n * 2 * Math.PI) * r, Math.sin(i / n * 2 * Math.PI) * r];
  if (!lit) { b.cyl(0, tank / 2, 0, 11, tank, 0x8a9a98, 20); b.cyl(0, tank - 1.6, 0, 11.08, 1, IRO_RED, 20); b.cone(0, tank + 1.2, 0, 11, 2.4, 0x9aaaa6, 20); }
  for (let i = 0; i < n; i++) {
    const [x, z] = P(i, 12.4), [u, w] = P(i + 1, 12.4), a = Math.atan2(-(w - z), u - x), l = Math.hypot(u - x, w - z);
    if (lit) { b.ico(x, IRO_GAS_H + 0.9, z, 0.8, i % 2 ? 0xff3a20 : IRO_GOLD); b.box((x + u) / 2, tank + 0.1, (z + w) / 2, l, 0.5, 0.3, IRO_HOT, a); continue; }
    b.box(x, IRO_GAS_H / 2, z, 0.7, IRO_GAS_H, 0.7, IRO_GREEN);
    for (const y of [IRO_GAS_H * 0.4, IRO_GAS_H * 0.7, IRO_GAS_H]) b.box((x + u) / 2, y, (z + w) / 2, l, y === IRO_GAS_H ? 1 : 0.6, 0.4, y === IRO_GAS_H ? IRO_RED : IRO_GREEN, a);
    b.boxR((x + u) / 2, IRO_GAS_H * 0.85, (z + w) / 2, Math.hypot(l, IRO_GAS_H * 0.3), 0.35, 0.3, IRO_GREEN, 0, a, (i % 2 ? 1 : -1) * Math.atan2(IRO_GAS_H * 0.3, l));
  }
}

// ---- movers, smoke and sky ----------------------------------------------------------------------
const iroListed = (plan: CityPlan, k: string) => [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()].flat().filter((r) => r.k === k);
// A spark thrown from (x, y, z): copy i of a shower that lasts `life` s, up at v m/s and out at w.
function iroSpark(p: MoverPose, age: number, life: number, i: number, x: number, y: number, z: number, v: number, w: number, g = 9) {
  if (age < 0 || age > life) { p.show = false; return; }
  const a = hash2(i, 1, 0x1f, 0) * 6.283, q = 0.5 + 0.5 * hash2(i, 2, 0x1f, 0), up = v * (0.6 + 0.4 * hash2(i, 3, 0x1f, 0));
  p.x = x + Math.cos(a) * w * q * age; p.z = z + Math.sin(a) * w * q * age; p.y = y + up * age - g * age * age / 2; p.yaw = a; p.scale = Math.max(0.05, 1 - (age / life) ** 2); if (p.y < 0.1) p.show = false;
}
// Four sparks that fly together.
const iroSparks = (b: Batch, k: number) => { for (const [x, y, z, r, c] of [[0, 0, 0, 0.3, IRO_PALE], [0.9, 0.5, 0.3, 0.22, IRO_GOLD], [0.2, -0.7, 0.8, 0.2, IRO_GOLD], [-0.7, 0.4, -0.7, 0.2, IRO_HOT]]) iroBead(b, x * k, y * k, z * k, r * k, r * k * 1.5, r * k * 1.5, c); };
// A tongue of fire that swells and leans slowly.
const iroFlame = (b: Batch) => { iroBead(b, 0, 0.5, 0, 1.25, 2.9, 0.8, IRO_HOT); iroBead(b, 0.1, 0.9, 0.1, 0.8, 1.7, 0.7, IRO_GOLD); iroBead(b, -0.1, 0.5, 1.0, 0.5, 1.3, 0.5, IRO_HOT); };
const iroLive = (p: MoverPose, t: number, i: number) => { p.scale = 1 + 0.11 * Math.sin(t * 3.1 + i * 2.3) + 0.07 * Math.sin(t * 5.3 + i); p.roll = 0.12 * Math.sin(t * 1.7 + i); p.pitch = -0.14 + 0.1 * Math.sin(t * 2.3 + i * 1.3); p.yaw = i * 1.1; };
const iroTable = (t: number) => { const n = Math.floor(t / 26), u = Math.min(1, (t / 26 - n) * 26 / 14); return Math.PI * (1 / 12 + (n + u * u * (3 - 2 * u)) / 6); };

export const IRO_DRESS: CityDress = {
  draws: { iroFront, iroGantry, iroPiece, iroRail, iroStack, iroSaw, iroDeck, iroBent, iroShed, iroRound },
  trim: { rowHouse: iroTerrace, dock: iroDock, warehouse: iroWorks },
  lamp: iroLamp,
  markReach: 800,
  marks: () => [
    { name: "smith", at: IRO_SMITH, draw: (b) => iroSmith(b, false), lights: (b) => iroSmith(b, true) },
    ...IRO_WHEELS.map((at) => ({ name: "wheel", at, draw: (b: Batch) => iroWheelHouse(b, false), lights: (b: Batch) => iroWheelHouse(b, true) })),
    ...IRO_POURS.map((at) => ({ name: "pour", at, draw: (b: Batch) => iroPour(b, false), lights: (b: Batch) => iroPour(b, true) })),
    ...IRO_GAS.map(([x, z, r, h]) => ({ name: "gasholder", at: [x, z, r] as [number, number, number], draw: (b: Batch) => iroGas(b, h, false), lights: (b: Batch) => iroGas(b, h, true) })),
  ],
  movers: (plan) => {
    const G = iroListed(plan, "iroGantry").filter((r) => (r.v as number) % 3 < 2), K = iroListed(plan, "iroStack"), A = iroListed(plan, "iroPiece").filter((r) => (r.v as number) % 5 === 3);
    const turn = (p: MoverPose, [x, z, rot]: readonly number[], dx: number, dz: number) => { p.x = x + Math.cos(rot) * dx + Math.sin(rot) * dz; p.z = z - Math.sin(rot) * dx + Math.cos(rot) * dz; p.yaw = rot; };
    return [
      { n: 2, reach: 260, draw: iroTrain, pose(t, i, p) { const L = IRO_LINES[i]; p.x = iroTrainAt(L, t)[0]; p.z = L.z; p.y = IRO_DECK; } },
      // Puffs off each engine's chimney, left behind as it goes.
      { n: 12, reach: 260, draw: (b) => b.ico(0, 0, 0, 1, 0xf0e8e0), pose(t, i, p) { const L = IRO_LINES[i % 2], k = i >> 1, n = t / 3 + k / 6, u = n - Math.floor(n), [x] = iroTrainAt(L, t - u * 3); p.x = x + 15.8 + u; p.y = IRO_DECK + 6 + u * 5; p.z = L.z + u * (k % 2 ? 1 : -1); p.scale = 0.4 + u * 1.5 * (u < 0.7 ? 1 : (1 - u) / 0.3); } },
      { reach: 700, draw: iroSmithArm, pose(t, _i, p) { turn(p, IRO_SMITH, IRO_SHOULDER[0], IRO_SHOULDER[2]); p.y = IRO_SHOULDER[1]; p.pitch = 1.15 - 1.9 * iroBlow(t); } },
      { n: 14, reach: 500, draw: (b) => iroSparks(b, 2.2), pose(t, i, p) { const u = ((t % IRO_BLOW) + IRO_BLOW) % IRO_BLOW; turn(p, IRO_SMITH, IRO_ANVIL[0], 0); iroSpark(p, u, 2, i + Math.floor(t / IRO_BLOW) * 14, p.x, IRO_ANVIL[1] + 1, p.z, 15, 10); } },
      { n: IRO_WHEELS.length, reach: 700, draw: iroFlywheel, pose(t, i, p) { [p.x, p.z, p.yaw] = IRO_WHEELS[i]; p.y = IRO_WHEEL_Y; p.pitch = t * 0.42; } },
      { n: IRO_POURS.length * 8, reach: 420, draw: (b) => iroSparks(b, 1.5), pose(t, i, p) { const at = IRO_POURS[i % IRO_POURS.length], k = i / IRO_POURS.length | 0, n = t / 1.5 + k / 8, f = Math.floor(n); turn(p, at, 7, 0); iroSpark(p, (n - f) * 1.5, 1.5, k + f * 8, p.x, 2.8, p.z, 9, 6); } },
      // A gear turning in a gantry's beam, one way in one and the other in the next.
      { n: G.length, reach: 150, draw(b) { for (const k of [0, 2]) { const w = iroWall({ x0: -2, x1: 2, z0: -0.14, z1: 0.14 }, k); iroGear(b, w, 2, 0, 1.75, 0, IRO_RED); } }, pose(t, i, p) { const [x, z, rot] = G[i].at!; p.x = x; p.z = z; p.y = 8.3; p.yaw = rot + Math.PI / 2; p.pitch = t * (i % 2 ? 0.7 : -0.7); } },
      { n: K.length, reach: 260, draw: iroFlame, pose(t, i, p) { const r = K[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = (r.y as number) + (r.h as number); iroLive(p, t, i); } },
      { n: A.length * 4, reach: 70, draw: (b) => iroSparks(b, 0.5), pose(t, i, p) { const r = A[i >> 2], n = t / 1.1 + (i & 3) / 4 + (i >> 2) * 0.37, f = Math.floor(n); turn(p, r.at!, 0.3, 0); iroSpark(p, (n - f) * 1.1, 1.1, (i & 3) + f * 4, p.x, CURB_H + 2.2, p.z, 5, 2); } },
      { draw(b) { b.box(0, 0.3, 0, 12.4, 0.4, 2.6, IRO_GREEN); for (const z of [-1.25, 1.25]) b.box(0, 0.9, z, 12.4, 0.9, 0.14, IRO_RED); b.box(-1, 1.2, 0, 7, 0.6, 2, IRO_RED); b.cyl(0.4, 2.4, 0, 1, 5, IRO_GREEN, 8, 0, Math.PI / 2); b.box(-3, 2.8, 0, 2.2, 2.6, 2.3, IRO_GREEN); b.box(-3, 4.2, 0, 2.7, 0.3, 2.6, IRO_CREAM); b.cyl(2, 3.9, 0, 0.4, 1.3, IRO_DARK, 6); b.aux.set(0, 0, IRO_OWN); b.cyl(3.1, 2.8, 0, 0.5, 0.2, IRO_PALE, 6, 0, Math.PI / 2); b.box(-3, 3.1, 0, 1.2, 0.8, 2.36, IRO_GOLD); b.aux.set(0, 0, -1); },
        pose(t, _i, p) { [p.x, p.z] = IRO_TABLE; p.y = CURB_H + 0.2; p.yaw = iroTable(t); } },
    ];
  },
  smoke: (plan) => iroListed(plan, "iroStack").filter((r) => r.smoke).map((r) => ({ x: r.at![0], y: (r.y as number) + (r.h as number) + 2.5, z: r.at![1], size: 1.1, c: 0xd8ccc4 })),
  // Slag heaps round the horizon with iron still running down them, chimneys alight and gasholders between them.
  backdrop(b, B) {
    const heap = B.haze(0x5a4a54, 0.25), dark = B.haze(0x4a4450, 0.3);
    B.ridge(14, 30, B.haze(0x66606c, 0.4), B.R + 160);
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * Math.PI * 2 + B.rnd() * 0.06, [x, z] = B.at(a, B.R + 40 + B.rnd() * 90), h = 34 + B.rnd() * 46, r = h * 1.5;
      b.cone(x, h / 2 - 1, z, r, h, i % 2 ? heap : dark, 7, 0, a);
      if (i % 3 === 0) for (const k of [-0.02, 0.015]) { const [u, w] = B.at(a + k, B.R - 50), [p, q] = B.at(a + k * 0.4, B.R - 10); b.boxR((u + p) / 2, h * 0.36, (w + q) / 2, 3.4, h * 0.62, 3.4, 0xff7a20, 0, -a, 0.2 - k * 8); }
    }
    for (let i = 0; i < 26; i++) {
      const a = (i + 0.5) / 26 * Math.PI * 2 + B.rnd() * 0.1, [x, z] = B.at(a, B.R - 20), h = 70 + B.rnd() * 50;
      if (i % 5 === 2) { for (let k = 0; k < 7; k++) { const [u, w] = B.at(a + (k - 3) * 0.013, B.R - 20); b.box(u, 32, w, 2, 64, 2, B.haze(IRO_GREEN, 0.3), -a); } for (const y of [30, 63]) b.box(x, y, z, 2, 3, 74, B.haze(IRO_GREEN, 0.3), -a); continue; }
      b.cyl(x, h / 2, z, 4, h, B.haze(0x8a4c3c, 0.3), 6); b.cyl(x, h * 0.82, z, 4.5, 4, B.haze(IRO_CREAM, 0.2), 6); b.cone(x, h + 7, z, 4.6, 16, 0xff8a28, 5); b.cone(x, h + 5, z, 3, 10, 0xffd060, 5);
    }
  },
};
