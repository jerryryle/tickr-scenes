// Ironworks's own drawing (docs/long-day-cities.md, "Ironworks"): its hearths, iron fronts and cressets, its
// chimneys, landmarks and movers. Every top-level name starts with "iro", "IRO" or "Iro", since the build
// joins all modules in one scope.
import * as THREE from "three@0.187.0";
import type { CityDress } from "../citydress.ts";
import { DOOR_SPOTS, FACE_OF, frontRect } from "../citykit.ts";
import { GARAGE_H } from "../route.ts";
import type { Recipe, Trim } from "../contents.ts";
import type { MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import type { Rect } from "../shapes.ts";
import { frontPt } from "../shapes.ts";

const IRO_GREEN = 0x2f7a5a, IRO_RED = 0xc0341f, IRO_CREAM = 0xeedcb0, IRO_DARK = 0x23242a, IRO_STEEL = 0x6c7a82, IRO_BRICK = 0x9a5440;
// A fire's colour, `k` times as red as a screen can show and `g` times as green. By day and by night a screen
// shows it as it shows the colour itself, and in the weak light of dusk it still burns.
const iroFire = (hex: number, k: number, g: number) => { const c = new THREE.Color(hex); c.r *= k; c.g *= g; return c as unknown as number; };
const IRO_EMBER = iroFire(0xe0461a, 2.4, 1.3), IRO_HOT = iroFire(0xff8420, 2.6, 1.25), IRO_GOLD = iroFire(0xffc840, 2.3, 1.35), IRO_PALE = iroFire(0xfff0a0, 2.2, 1.9), IRO_SOOT = 0x33292a;
const IRO_OWN = -6;   // (the tile that shines after dark in its own colour)
const IRO_PAINT = [IRO_GREEN, IRO_RED, 0x3f6f8c];

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint (0 +z, 1 +x, 2 -z, 3 -x): u runs along it from its left as the street sees
// it, and o out from it.
interface IroWall { ax: number; az: number; dx: number; dz: number; len: number }
function iroBetween([ax, az]: number[], [bx, bz]: number[]): IroWall { const len = Math.hypot(bx - ax, bz - az); return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len }; }
function iroWall(r: Rect, side: number) { const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]; return iroBetween(c[side], c[(side + 1) % 4]); }
// Whatever fn draws shines in its own colour after dark.
const iroGlow = (s: Batch, fn: () => void) => { s.aux.set(0, 0, IRO_OWN); fn(); s.aux.set(0, 0, -1); };
// What fn draws is too small to see from 110 m, and a chunk that far off is drawn without it (Batch.fineFrom).
const iroSmall = (s: Batch, fn: () => void) => { const n0 = s.mark(); fn(); s.fineFrom(n0); };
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
// A disc standing flat on a wall with n corners, or with `k` of its n sides from angle 0 up.
function iroDisc(s: Batch, w: IroWall, u: number, y: number, r: number, o: number, c: number, tile = -1, n = 8, k = n - 1) {
  const p = (i: number) => [u + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r];
  for (let i = 1; i < k; i++) iroTri(s, w, p(0), p(i), p(i + 1), o, c, tile);
}
// An arch: hw half its width, its springing at y1.
function iroArch(s: Batch, w: IroWall, u: number, hw: number, y0: number, y1: number, o: number, c: number, tile = -1) { iroQuad(s, w, u - hw, u + hw, y0, y1, o, c, tile); iroDisc(s, w, u, y1, hw, o, c, tile, 10, 5); }
// One of the nine painted signs (src_world/art/panel-brick-ironworks.ts), 1.68 times as wide as it is high.
const iroPanel = (s: Batch, w: IroWall, u: number, y: number, h: number, o: number, i: number) => {
  const n = ((i % 9) + 9) % 9, [ax, , az] = iroAt(w, u - h * 0.84, 0, o), [bx, , bz] = iroAt(w, u + h * 0.84, 0, o);
  s.wall(ax, az, bx, bz, y, y + h, 0xffffff, panelTile("brick-ironworks", "lit"), (n % 3) / 3 + 0.006, 0.321, (2 - Math.floor(n / 3)) / 3 + 0.008, 0.317);
};
// A hearth: an arched iron plate round a fire behind bars, hw half as wide as its fire and h tall.
function iroHearth(s: Batch, w: IroWall, u: number, y: number, hw: number, h: number, o: number, c: number) {
  const up = y + h - hw;
  iroArch(s, w, u, hw + 0.26, y - 0.12, up, o, c); iroArch(s, w, u, hw, y, up, o + 0.025, IRO_EMBER, IRO_OWN);
  [[-0.62, 0.36, 0.62, IRO_HOT], [0.62, 0.36, 0.7, IRO_HOT], [0, 0.6, 0.94, IRO_HOT], [0, 0.32, 0.64, IRO_GOLD], [-0.45, 0.25, 0.36, IRO_PALE], [0.4, 0.28, 0.42, IRO_PALE]].forEach(([k, e, m, q], i) => { const n0 = s.mark(); iroTri(s, w, [u + (k - e) * hw, y], [u + (k + e) * hw, y], [u + k * hw * 0.8, y + h * m], o + 0.05 + 0.007 * i, q, IRO_OWN); if (i > 3) s.fineFrom(n0); });
  iroSmall(s, () => { for (const k of [-0.5, 0, 0.5]) iroQuad(s, w, u + k * hw - 0.045, u + k * hw + 0.045, y, up + hw * 0.8, o + 0.1, IRO_DARK); });
}
// A gear flat on a wall, with a hot hub, or none if hub is 0.
function iroGear(s: Batch, w: IroWall, u: number, y: number, r: number, o: number, c: number, hub = IRO_GOLD) {
  iroDisc(s, w, u, y, r * 0.82, o, c, IRO_OWN);
  // (Its teeth are the ends of four bars across it, in its own plane and colour.)
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 4, x = Math.cos(a) * r, z = Math.sin(a) * r; iroBar(s, w, u - x, y - z, u + x, y + z, r * 0.34, o, c, IRO_OWN); }
  if (!hub) return;
  iroSmall(s, () => iroDisc(s, w, u, y, r * 0.5, o + 0.025, IRO_DARK, -1, 6)); iroDisc(s, w, u, y, r * 0.36, o + 0.05, hub, IRO_OWN, 6);
}
// What fills a bay of a wall between 0.5 and 3 m up: a hearth, a painted sign or a gear, by k.
function iroArt(s: Batch, w: IroWall, u: number, y: number, hw: number, h: number, o: number, k: number) {
  const q = ((k % 6) + 6) % 6, c = IRO_PAINT[((k % 3) + 3) % 3];
  if (q === 0 || q === 3) iroHearth(s, w, u, y, Math.min(hw * 0.78, h * 0.5), h, o, q ? IRO_STEEL : c);
  else if (q === 2) iroGear(s, w, u, y + h / 2, Math.min(hw, h / 2), o, IRO_PAINT[(k >> 2) % 2], k & 1 ? IRO_GOLD : IRO_HOT);
  else { const p = Math.min(h, hw / 0.84); iroPanel(s, w, u, y + (h - p) / 2, p, o, k * 5 + (k >> 3)); }
}
// A four-sided flame or lamp that shines in its own colour after dark: 8 triangles.
function iroBead(s: Batch, x: number, y: number, z: number, r: number, up: number, down: number, c: number, tile = IRO_OWN) {
  const R = [[r, 0], [0, r], [-r, 0], [0, -r]];
  s.aux.set(0, 0, tile);
  for (let i = 0; i < 4; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 4]; for (const k of down ? [up, -down] : [up]) s.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k, z, c, [ax + bx, Math.sign(k) * 0.4, az + bz], true); }
  s.aux.set(0, 0, -1);
}
// A square shaft from half width r0 at y0 to r1 at y1.
function iroShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}
// An iron canopy over a front: a striped slope, a lit hem cut in points, and its underside.
function iroCanopy(s: Batch, w: IroWall, u0: number, u1: number, y: number, o: number, c: number) {
  const n = Math.max(3, Math.round((u1 - u0) / 1.8) | 1), W = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * W, k = i % 2 ? IRO_CREAM : c;
    iroQuad(s, w, a, a + W, y + 0.34, y + 0.95, o, k, -1, 0.03);
    iroQuad(s, w, a, a + W, y + 0.14, y + 0.34, o, i % 2 ? IRO_HOT : IRO_GOLD, IRO_OWN);
  }
  iroSmall(s, () => {
    for (let i = 0; i < n; i++) { const a = u0 + i * W; iroTri(s, w, [a, y + 0.14], [a + W / 2, y - 0.16], [a + W, y + 0.14], o, i % 2 ? c : IRO_CREAM, IRO_OWN); }
    s.quad(iroAt(w, u0, y + 0.33, 0.02), iroAt(w, u1, y + 0.33, 0.02), iroAt(w, u1, y + 0.33, o - 0.02), iroAt(w, u0, y + 0.33, o - 0.02), 0xd08040, -2);
    for (const [u, k] of [[u0, 1], [u1, -1]]) s.tri(...iroAt(w, u, y + 0.34, 0.02), ...iroAt(w, u, y + 0.34, o), ...iroAt(w, u, y + 0.95, 0.02), c, [-w.dx * k, 0, -w.dz * k]);
  });
}
// A gear hung out over the pavement on an arm, with an anvil in its fire, read by whoever drives up the street.
function iroHung(s: Batch, w: IroWall, u: number, y: number, r: number, c: number) {
  const m = 0.35 + r;
  iroSmall(s, () => s.quad(iroAt(w, u - 0.06, y + r + 0.22, 0), iroAt(w, u + 0.06, y + r + 0.22, 0), iroAt(w, u + 0.06, y + r + 0.22, m + r), iroAt(w, u - 0.06, y + r + 0.22, m + r), IRO_DARK, -1));
  for (const k of [-1, 1]) {
    // (The sign's own plane stands out from the wall: its wall frame runs along o.)
    const e = (o: number) => { const q = iroAt(w, u + k * 0.07, 0, o); return [q[0], q[2]]; }, l = 2 * m, p = iroBetween(e(k > 0 ? 0 : l), e(k > 0 ? l : 0));
    iroSmall(s, () => iroBar(s, p, 0, y + r + 0.16, l, y + r + 0.16, 0.12, 0, IRO_DARK));
    iroGear(s, p, m, y, r * 1.1, 0, c, 0); iroDisc(s, p, m, y, r * 0.62, 0.06, IRO_GOLD, IRO_OWN, 6);
    iroSmall(s, () => { for (const [h, a, b] of [[0.42, 0, 0.22], [0.14, -0.22, 0], [0.3, -0.36, -0.2]]) iroQuad(s, p, m - r * h, m + r * h, y + r * a, y + r * b, 0.09, IRO_DARK); });
  }
}

// ---- fronts -------------------------------------------------------------------------------------
const iroClear = (u: number, hw: number, doors: number[]) => !doors.some((d) => Math.abs(d - u) < hw + 0.95);
// Each bay of a wall, as wide as the wall's windows are apart, has a hearth, a sign or a gear h m tall from y0 on
// an iron plate over its window, but where a door is. A `long` wall keeps every fourth window.
function iroBays(s: Batch, w: IroWall, doors: number[], v: number, y0: number, h: number, long = false) {
  const n = Math.max(1, Math.round(w.len / 3.4)), b = w.len / n;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * b; if (iroClear(u, b * 0.3, doors) && !(long && n > 3 && (i + v) % 4 === 3)) iroPlate(s, w, u, b * 0.44, y0, h, 0, v + i); }
}
// A piece of art on its plate, `o` m out from a wall.
function iroPlate(s: Batch, w: IroWall, u: number, hw: number, y: number, h: number, o: number, k: number) {
  iroQuad(s, w, u - hw, u + hw, y - 0.3, y + h + 0.22, o + 0.03, IRO_SOOT); iroArt(s, w, u, y, hw * 0.85, h, o + 0.065, k);
}
// An iron shopfront: columns between the bays, something burning or painted in each, a canopy, and on half of them a hung gear.
function iroShopfront(s: Batch, w: IroWall, doors: number[], v: number, lift: number, deep: number) {
  const L = w.len, n = Math.max(1, Math.round(L / 3.4)), c = IRO_PAINT[v % 3], y = CURB_H + 3.05 + lift;
  for (let i = 0; i <= n; i++) {
    const u = Math.min(L - 0.2, Math.max(0.2, i * L / n));
    if (iroClear(u, 0.2, doors)) {
      // (A column is its front and its two sides.)
      iroQuad(s, w, u - 0.19, u + 0.19, 0, y, 0.17, c);
      iroSmall(s, () => {
        for (const k of [-1, 1]) { const p = (y: number, q: number) => iroAt(w, u + k * 0.19, y, 0.085 * (1 + q * k)); s.quad(p(0, 1), p(0, -1), p(y, -1), p(y, 1), c, -1); }
        iroQuad(s, w, u - 0.21, u + 0.21, y - 0.55, y - 0.2, 0.19, IRO_GOLD, IRO_OWN);
      });
    }
  }
  iroBays(s, w, doors, v, CURB_H + 0.45, 2.35 + lift * 0.6); iroCanopy(s, w, 0.05, L - 0.05, y, deep, c);
  if (L > 5 && v & 1) iroHung(s, w, v & 2 ? L * 0.25 : L * 0.75, y + 2.3, 1, IRO_PAINT[(v >> 2) % 2]);
}
// A works' or a warehouse's wall: hearths, signs and gears at eye level, and a hot band above.
function iroWorksWall(s: Batch, w: IroWall, doors: number[], v: number, top: number) {
  const tall = Math.min(2.7, top - 1.3);
  if (tall < 1.4) return;
  iroBays(s, w, doors, v, 0.75, tall, true); if (top < 5) return;
  iroQuad(s, w, 0.05, w.len - 0.05, 3.95, 4.15, 0.08, IRO_PAINT[v % 3]); iroQuad(s, w, 0.05, w.len - 0.05, 4.15, 4.4, 0.08, IRO_HOT, IRO_OWN);
}
function iroFront(R: Recipe, _g: Batch, s: Batch) {
  const L = R.w as number, v = R.v as number, doors = (R.d ?? []) as number[], w = iroWall({ x0: -L / 2, x1: L / 2, z0: 0, z1: 1 }, 2), f = ({ shop: [0, 1.2], podium: [0.7, 1.3], court: [-0.3, 0.8] } as Record<string, number[]>)[R.use as string];
  if (f) iroShopfront(s, w, doors, v, f[0], f[1]); else iroWorksWall(s, w, doors, v, R.top as number);
}
// A terraced house: an iron hood along its front with a lit hem, a hearth or a sign in each bay but the door's, or at
// both sides of the door where the house is one bay wide, and lamps beside the door. A gabled house's bay window
// carries its art on its own face. Half of them have a brick stack with embers at its mouth, for the high camera.
function iroTerrace(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const w = iroWall(t, t.front), v = Math.floor(rnd() * 60), n = Math.max(1, Math.round(w.len / 3.4)), b = w.len / n, door = (Math.floor(n / 2) + 0.5) * b, y0 = CURB_H + 0.45;
  iroCanopy(s, w, 0.04, w.len - 0.04, CURB_H + 2.72, 0.95, IRO_PAINT[v % 3]);
  const side = R.side as number, e = iroWall(frontRect(side, R.a0 as number, (R.a0 as number) + 1, 0, 1), t.front), flip = Math.hypot(e.ax - w.ax, e.az - w.az) > 1.5;
  for (let i = 0; i < n; i++) if (i !== Math.floor(n / 2)) {
    const out = R.gable !== undefined && i === (n > 2 && flip ? n - 1 : 0);   // (districts.ts DRAW.rowHouse's bay window)
    iroPlate(s, w, (i + 0.5) * b, out ? Math.min(b - 0.3, 2.6) / 2 - 0.05 : b * 0.44, y0, 1.95, out ? 0.72 : 0, v + i);
  }
  const free = (door - 0.78) / 2;
  if (n === 1 && free > 0.4) for (const k of [0, 1]) { const u = k ? w.len - free : free; if ((v + k) % 3) iroHearth(s, w, u, y0, free * 0.62, 1.85, 0.05, IRO_PAINT[(v + k) % 3]); else iroPanel(s, w, u, y0 + 0.75, free * 1.1, 0.05, v + k); }
  else for (const u of [door - 1, door + 1]) if (u > 0.25 && u < w.len - 0.25) { const [x, y, z] = iroAt(w, u, CURB_H + 1.95, 0.24); iroSmall(s, () => iroBead(s, x, y, z, 0.17, 0.42, 0.2, IRO_GOLD)); }
  if (v % 2) { const [x, y, z] = iroAt(w, 0.8, t.top + (R.gable !== undefined ? w.len * 0.2 : 0), -5); iroShaft(s, x, z, 0.6, 0.6, y - 0.6, y + 1.5, IRO_BRICK); iroShaft(s, x, z, 0.7, 0.7, y + 1.5, y + 1.85, IRO_CREAM); iroBead(s, x, y + 1.8, z, 0.6, 0.7, 0, IRO_HOT); }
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
    iroQuad(s, w, U(b) - dw, U(b) + dw, P + 0.05, P + H, 0.095, IRO_SOOT);   // (its door in black iron, for the floodlights)
    if (on || (i + v) % 3 === 2) { const h = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1); iroPanel(s, w, U(b), P + (H - h) / 2, h, 0.118, v + i); }
    else iroHearth(s, w, U(b), P + 0.2, Math.min(dw * 0.78, 1.25), H - 0.45, 0.12, IRO_PAINT[(v + i) % 3]);
  });
  const face = iroWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), n = Math.round(face.len / 1.4);
  for (let i = 0; i < n; i++) { const a = i * face.len / n, b = (i + 1) * face.len / n; iroTri(s, face, [a, 0.12], [b, 0.12], [(a + b) / 2, 1.02], 0.03, i % 2 ? IRO_HOT : IRO_GOLD, IRO_OWN); }
  const y1 = P + H + 1, S = L.deep ? dockSign(L, DC.fac) : null;
  L.bays.forEach((b, i) => { if (i && Math.abs(b - L.bays[i - 1]) > dw * 2 + 1) { const m = (U(b) + U(L.bays[i - 1])) / 2; iroQuad(s, w, m - 0.26, m + 0.26, P, y1 - 0.1, 0.085, IRO_PAINT[v % 3]); iroSmall(s, () => iroQuad(s, w, m - 0.26, m + 0.26, y1 - 1, y1 - 0.55, 0.11, IRO_GOLD, IRO_OWN)); } });
  if (t.top > y1 + 1) for (const [a, b] of S ? [[0.1, U(S.a) - 5.3], [U(S.a) + 5.3, w.len - 0.1]] : [[0.1, w.len - 0.1]]) if (b - a > 1) iroCanopy(s, w, a, b, y1, 1.1, IRO_PAINT[v % 3]);
  for (const k of [1, 2, 3]) iroWorksWall(s, iroWall(W, (f + k) % 4), [], v + k * 2, t.top);
  // The store beside a shallow dock has an iron front of its own, under its awning.
  if (!L.deep) { const q = iroWall(frontRect(side, L.a1, 48.5, 2, 39.5), f); iroBays(s, q, [q.len / 2], v, CURB_H + 0.45, 2.2); }
}
function iroWorks(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  for (let i = 0; i < 4; i++) iroWorksWall(s, iroWall(t, i), [], Math.floor(t.top * 100) + i, i === R.yardSide ? 4.5 : t.top);
}
// A parking garage's stair tower, on its roof beside the truck's bay: hearths and signs on its faces, a great lit
// picture between fires on top of it, and fires on the wall behind.
function iroTower(R: Recipe, _g: Batch, s: Batch) {
  const side = R.side as number, f = FACE_OF[side], Y = GARAGE_H, top = Y + 3.6, r = frontRect(side, 29.5, 35.5, 40.2, 41.97), w = iroWall(r, f), n = R.v as number;
  for (const u of [1.1, 4.9]) iroPlate(s, w, u, 1, Y + 0.6, 2.2, 0, n * 3 + u | 0);
  for (const k of [1, 3]) iroHearth(s, iroWall(r, (f + k) % 4), 0.885, Y + 0.45, 0.58, 2.3, 0.05, IRO_PAINT[k >> 1]);
  const c = frontRect(side, 29.9, 35.1, 41, 41.3);
  s.span(c.x0, top, c.z0, c.x1, top + 3.1, c.z1, IRO_PAINT[n % 2]);
  for (const k of [0, 2]) iroPanel(s, iroWall(c, (f + k) % 4), 2.6, top + 0.15, 2.8, 0.03, n + k);
  const fire = (x: number, y: number, z: number, k: number) => { iroShaft(s, x, z, 0.16 * k, 0.42 * k, y, y + 0.8 * k, IRO_DARK); iroBead(s, x, y + 0.8 * k, z, 0.4 * k, 1.4 * k, 0, IRO_HOT); }, l = R.l as number[];
  for (const a of [29.6, 35.4]) { const [x, z] = frontPt(side, a, 41.1); fire(x, top, z, 1); }
  for (let i = 0; i < l.length; i += 3) fire(l[i], l[i + 1], l[i + 2], 0.75);
}

// A round brick chimney with two cream bands, a flared cap and a ring of fire.
function iroStack(R: Recipe, _g: Batch, s: Batch) {
  const y = R.y as number, h = R.h as number, c = (R.v as number) % 2 ? 0x8a4c3c : IRO_BRICK, n = 8, r = (k: number) => 1.75 - 0.75 * k;
  const ring = (k0: number, k1: number, e: number, q: number, tile = -1) => {
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, A = r(k0) + e, B = r(k1) + e, p = (an: number, q: number, k: number): [number, number, number] => [Math.cos(an) * q, y + h * k, -Math.sin(an) * q]; s.quad(p(a, A, k0), p(b, A, k0), p(b, B, k1), p(a, B, k1), q, tile); }
  };
  ring(0, 0.62, 0, c); ring(0.62, 0.68, 0.12, IRO_CREAM); ring(0.68, 0.84, 0, c); ring(0.84, 0.9, 0.12, IRO_HOT, IRO_OWN); ring(0.9, 1, 0.3, IRO_CREAM);
}

// On a works' roof, odd ones the frame of a great gear and even ones a steam hammer's: the gear and the ram are movers.
const IRO_GEAR_Y = 6.4, IRO_RAM_Y = 3.2;
function iroCrown(R: Recipe, _g: Batch, s: Batch) {
  const y = R.y as number, odd = (R.v as number) % 2, c = odd ? IRO_GREEN : IRO_RED, h = odd ? IRO_GEAR_Y : 9.5, q = odd ? 2.6 : 3.4, a = Math.atan2(q - 0.8, h);
  for (const z of odd ? [-0.9, 0.9] : [0]) for (const k of [-1, 1]) s.boxR(k * (q + 0.8) / 2, y + h / 2, z, 0.5, h * 1.06, odd ? 0.4 : 1.4, c, 0, 0, k * a);
  if (odd) { s.box(0, y + 0.3, 0, 6.6, 0.6, 2.6, IRO_DARK); return; }
  s.box(0, y + h, 0, 3, 0.9, 2, IRO_CREAM); s.cyl(0, y + h + 1.5, 0, 0.9, 2.4, IRO_STEEL, 8); s.box(0, y + 0.8, 0, 3, 1.6, 2.4, IRO_DARK); iroGlow(s, () => s.box(0, y + 1.9, 0, 2.2, 0.6, 1.6, IRO_GOLD));
}

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: a green iron post with a red collar, and a basket of fire at its head.
function iroLamp(s: Batch, x: number, z: number) {
  pavementObstacle(x, z, 0.2);
  iroSmall(s, () => iroShaft(s, x, z, 0.24, 0.18, CURB_H, 1.1, IRO_RED)); iroShaft(s, x, z, 0.11, 0.08, 1.1, 5.9, IRO_GREEN);
  iroShaft(s, x, z, 0.16, 0.46, 5.75, 6.35, IRO_DARK);
  iroBead(s, x, 6.36, z, 0.44, 1.4, 0, IRO_HOT); iroBead(s, x, 6.37, z, 0.54, 0.8, 0, IRO_GOLD);
}
// A lattice beam across a street on two lattice towers, with a fire at each end and a gear or a ladle hung from it.
function iroGantry(R: Recipe, _g: Batch, s: Batch) {
  const half = R.half as number, v = R.v as number, c = IRO_PAINT[v % 3], lo = 7.6, hi = 9;
  overhead(-0.5, 0.6 - half, 0.5, half - 0.6);
  for (const k of [-1, 1]) {
    const z = k * half; pavementObstacle(0, z, 0.45);
    iroShaft(s, 0, z, 0.42, 0.42, 0, 1, IRO_CREAM);
    for (const a of [-0.3, 0.3]) iroShaft(s, a, z, 0.07, 0.07, 1, 9, c);
    for (let i = 0; i < 4; i++) for (const q of [-1, 1]) s.quad([q * 0.3, 1 + i * 2, z - 0.07], [q * 0.3, 1 + i * 2, z + 0.07], [-q * 0.3, 3 + i * 2, z + 0.07], [-q * 0.3, 3 + i * 2, z - 0.07], c, -1);
    iroBead(s, 0, 9.1, z, 0.5, 1.45, 0, IRO_HOT); iroBead(s, 0, 9.11, z, 0.6, 0.85, 0, IRO_GOLD);
  }
  for (const y of [lo, hi]) s.box(0, y, 0, 0.5, 0.18, half * 2, c);
  const n = Math.round(half / 1.1);
  for (let i = 0; i < n; i++) { const a = -half + i * 2 * half / n, b = a + 2 * half / n, [p, q] = i % 2 ? [lo, hi] : [hi, lo]; for (const x of [-0.12, 0.12]) s.quad([x, p - 0.1, x > 0 ? b : a], [x, p - 0.1, x > 0 ? a : b], [x, q + 0.1, x > 0 ? a : b], [x, q + 0.1, x > 0 ? b : a], c, -1); }
}
// Two pairs of rails, each in a strip of dark setts, along a street.
function iroRail(R: Recipe, g: Batch) {
  const l = (R.len as number) / 2, strip = (z: number, w: number, y: number, c: number) => g.quad([-l, y, z + w], [l, y, z + w], [l, y, z - w], [-l, y, z - w], c, -1);
  for (const z of [-2.6, 2.6]) { strip(z, 1.05, 0.018, 0x4a4648); for (const k of [-0.72, 0.72]) strip(z + k, 0.09, 0.034, 0xb4bcc0); }
}
// What stands behind a pavement: a slag cart, hot ingots, a great gear or an anvil.
function iroPiece(R: Recipe, _g: Batch, s: Batch) {
  const v = R.v as number, c = IRO_PAINT[v % 3], y = CURB_H, hot = (x: number, yy: number, z: number, w: number, h: number, d: number, q: number) => iroGlow(s, () => s.box(x, yy, z, w, h, d, q));
  if (v % 4 === 0) {   // a slag cart, its load still molten
    iroSmall(s, () => { for (const k of [0, 2]) for (const u of [0.9, 3.1]) iroDisc(s, iroWall({ x0: -2, x1: 2, z0: -0.7, z1: 0.7 }, k), u, y + 0.36, 0.36, 0, IRO_DARK); });
    s.box(0, y + 0.75, 0, 3.4, 0.25, 1.3, IRO_DARK); iroTub(s, 0, y + 0.9, 1.35, 1.2, c);
  } else if (v % 4 === 1) for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) hot((k - (2 - i) / 2) * 1.35, y + 0.3 + i * 0.56, 0, 1.15, 0.5, 1.4, [IRO_EMBER, IRO_HOT, IRO_GOLD][i]);
  else if (v % 4 === 2) {
    const w = iroWall({ x0: -1.8, x1: 1.8, z0: 0, z1: 0.3 }, 2), b = iroWall({ x0: -1.8, x1: 1.8, z0: 0, z1: 0.3 }, 0);
    iroGear(s, w, 1.8, y + 1.65, 1.65, 0, c); iroGear(s, b, 1.8, y + 1.65, 1.65, 0, c); s.box(0, y + 0.25, 0.15, 2.6, 0.5, 1.1, IRO_STEEL);
  } else {
    s.box(0, y + 0.45, 0, 1.5, 0.9, 1.1, 0x7a5236); s.box(0, y + 1.15, 0, 1.3, 0.5, 0.7, IRO_DARK); s.box(0.1, y + 1.65, 0, 2.6, 0.5, 1, 0x3a4048); s.cone(-1.7, y + 1.7, 0, 0.42, 1, 0x3a4048, 6, 0, 0, Math.PI / 2);
    hot(0.3, y + 2.02, 0, 1.6, 0.24, 0.5, IRO_GOLD);
  }
}
// An open iron tub flared to r at its brim, brim-full of molten iron.
function iroTub(s: Batch, x: number, y: number, r: number, h: number, c: number) {
  iroShaft(s, x, 0, r * 0.55, r * 0.8, y, y + h, c); iroShaft(s, x, 0, r * 0.84, r * 0.84, y + h * 0.82, y + h, IRO_CREAM);
  s.quad([x - r * 0.82, y + h - 0.04, r * 0.82], [x + r * 0.82, y + h - 0.04, r * 0.82], [x + r * 0.82, y + h - 0.04, -r * 0.82], [x - r * 0.82, y + h - 0.04, -r * 0.82], IRO_EMBER, IRO_OWN);
  iroBead(s, x, y + h - 0.02, 0, r * 0.72, 0.5, 0.1, IRO_GOLD);
}


// ---- landmarks ----------------------------------------------------------------------------------
// The Iron Smith, drawn 35 m tall and then IRO_K times as large, who faces +x with an anvil before him. His hammer arm is a mover. After dark he is
// drawn again a little larger in the light of the fire he works at.
export const IRO_SMITH: [number, number, number] = [166, 223, Math.PI], IRO_K = 1.35, IRO_ANVIL = 11.5, IRO_BLOW = 4.2;
function iroSmith(b: Batch, lit: boolean) {
  const e = lit ? 0.16 : 0, box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, k: number, r = 0) => b.boxR(x, y, z, w + e, h + e, d + e, lit ? k : c, 0, 0, r);
  const S = 0x8fa6b0, A = 0xc05a2c, SK = 0xd89a6c, n0 = b.mark();
  box(0, 3.6, 0, 12, 7.2, 14, 0x6a4038, 0x3a2420); box(0, 7.5, 0, 13, 0.8, 15, IRO_CREAM, 0x8a6040); box(IRO_ANVIL, 3.9, 0, 7, 7.8, 8, 0x6a4038, 0x4a2a22);
  for (const z of [-2.5, 2.5]) { box(0, 12, z, 3.4, 8.4, 3, S, 0x6a4a40); box(0.9, 8.6, z, 5, 1.5, 3.2, IRO_DARK, 0x3a2a28); }
  box(0, 20.5, 0, 4.8, 10, 8.4, S, 0x8a5a48); box(0, 24.6, 0, 5.2, 3, 11, S, 0x96604a);
  box(2.2, 17, 0, 1.2, 12.4, 6, A, 0xd86a2a); box(2.6, 19.4, 0, 1.2, 0.9, 6.4, IRO_GOLD, IRO_GOLD);
  box(0.4, 28.6, 0, 3.8, 5, 4.2, SK, 0xe89a5a); box(1.6, 27, 0, 3, 3.6, 4.6, IRO_RED, 0xe0521e); box(0.1, 31.4, 0, 4.4, 1.2, 4.8, IRO_DARK, 0x5a3a30); box(2.4, 31, 0, 2, 0.4, 4.6, IRO_DARK, 0x5a3a30);
  if (lit) for (const z of [-1.1, 1.1]) b.box(2.5, 29.5, z, 0.5, 0.7, 0.8, IRO_PALE); else for (const z of [-1.1, 1.1]) b.box(2.35, 29.5, z, 0.4, 0.6, 0.8, IRO_DARK);
  // His left arm reaches down to the anvil with the tongs, which hold the hot bar.
  box(3.6, 21.8, -5.6, 8.4, 2.6, 2.6, SK, 0xe08a50, -0.72); box(8, 17.4, -4, 5, 0.9, 0.9, IRO_DARK, 0x4a3430, -0.35);
  box(IRO_ANVIL, 9.2, 0, 4.2, 2.8, 4.4, 0x3a424a, 0x5a3c34); box(IRO_ANVIL, 12.4, 0, 5, 3.6, 8.6, 0x4a545c, 0x7a4a34); b.cone(IRO_ANVIL, 12.8, 6, 2, 4.6, lit ? 0x7a4a34 : 0x4a545c, 6, Math.PI / 2);
  b.box(IRO_ANVIL, 14.7, -1, 1.5 + e, 1 + e, 7.6, lit ? IRO_PALE : IRO_GOLD);
  for (const side of [0, 1, 2]) { const w = iroWall({ x0: -6, x1: 6, z0: -7, z1: 7 }, side), n = side === 1 ? 2 : 1; for (let i = 0; i < n; i++) { const u = (i + 0.5) * w.len / n; iroArch(b, w, u, 1.7, 0.6, 4, 0.1 + e, IRO_HOT); iroTri(b, w, [u - 1.2, 0.6], [u + 1.2, 0.6], [u, 4.8], 0.2 + e, IRO_GOLD); } }
  b.scaleFrom(n0, IRO_K, 0, 0, 0);
}
// His right arm and hammer about his shoulder at (x0, y0, z0), raised by the angle `a` from lying along +x.
const iroSmithArm = (b: Batch, a = 0, x0 = 0, y0 = 0, z0 = 0) => iroGlow(b, () => { for (const [x, y, w, h, d, c] of [[0, 0, 3.2, 3.2, 2.8, 0xa06a54], [3.4, 0, 6.4, 2.5, 2.4, 0xc88050], [7.2, 0, 2, 2.2, 2.2, 0xe09a60], [11, 0, 8, 0.7, 0.7, 0x9a6a40], [14.4, 0, 2.6, 5.4, 3, 0x8e9aa2], [14.4, -2.5, 2.7, 0.8, 3.1, IRO_HOT]]) b.boxR(x0 + x * Math.cos(a) - y * Math.sin(a), y0 + x * Math.sin(a) + y * Math.cos(a), z0, w, h, d, c, 0, 0, a); });
// 0 at rest over his head, 1 on the anvil: a slow lift, a quick blow and a short stay.
const iroBlow = (t: number) => { const u = ((t % IRO_BLOW) + IRO_BLOW) % IRO_BLOW; if (u < 0.5) return 1; if (u < 3) { const k = (u - 0.5) / 2.5; return 1 - k * k * (3 - 2 * k); } return u < 3.75 ? 0 : ((u - 3.75) / 0.45) ** 2; };

// The Great Wheel's engine house, its wheel in the plane of local x and y.
export const IRO_WHEELS: [number, number, number][] = [[39, 164, 0], [768, 489, Math.PI / 2], [309, 776, 0]], IRO_WHEEL_Y = 15.5, IRO_WHEEL_R = 12.5;
function iroWheelHouse(b: Batch, lit: boolean) {
  for (const z of [-3, 3]) {
    if (!lit) { for (const k of [-1, 1]) b.boxR(k * 3.6, IRO_WHEEL_Y / 2, z, 1.2, IRO_WHEEL_Y * 1.06, 1, IRO_GREEN, 0, 0, k * 0.24); b.box(0, 6.5, z, 7, 0.9, 0.9, IRO_GREEN); }
    b.cyl(0, IRO_WHEEL_Y, z * 1.12, 1.5, 0.8, lit ? IRO_PALE : IRO_GOLD, 8, Math.PI / 2);
  }
  for (const k of [-1, 1]) {
    if (!lit) { b.box(k * 17.4, 6, 0, 6, 12, 12, IRO_BRICK); b.prism(k * 17.4, 14, 0, 6.6, 4, 13, 0x47525a); b.cyl(k * 18.6, 17, 0, 1.5, 16, IRO_BRICK, 8); b.cyl(k * 18.6, 24, 0, 1.8, 1.2, IRO_CREAM, 8); }
    for (const side of [0, 2]) { const w = iroWall({ x0: k * 17.4 - 3, x1: k * 17.4 + 3, z0: -6, z1: 6 }, side), o = lit ? 0.14 : 0.08; iroArch(b, w, 3, 2, 1, 6, o, lit ? IRO_HOT : IRO_EMBER); iroTri(b, w, [1.4, 1], [4.6, 1], [3, 7.2], o + 0.1, IRO_GOLD); }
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
export const IRO_POURS: [number, number, number][] = [[644, -321, 0], [-770, 9, 0]], IRO_POUR_Y = 18;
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
const iroFlame = (b: Batch) => { iroBead(b, 0, 0.5, 0, 1.25, 2.9, 0.8, IRO_HOT); iroBead(b, 0.1, 0.9, 0.1, 0.8, 1.7, 0.7, IRO_GOLD); };
const iroLive = (p: MoverPose, t: number, i: number) => { p.scale = 1 + 0.11 * Math.sin(t * 3.1 + i * 2.3) + 0.07 * Math.sin(t * 5.3 + i); p.roll = 0.12 * Math.sin(t * 1.7 + i); p.pitch = -0.14 + 0.1 * Math.sin(t * 2.3 + i * 1.3); p.yaw = i * 1.1; };

// What stands before a wall is left out, as trim is, while the doors are worked out from the walls (tools/doorprobe.ts).
const iroFore = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => { if (!DOOR_SPOTS.out) f(...a); };
const iroMark = (name: string, f: typeof iroSmith) => (at: typeof IRO_SMITH) => ({ name, at, draw: (b: Batch) => f(b, false), lights: (b: Batch) => f(b, true) });
export const IRO_DRESS: CityDress = {
  draws: { iroFront: iroFore(iroFront), iroGantry: iroFore(iroGantry), iroPiece: iroFore(iroPiece), iroRail, iroStack, iroCrown, iroTower: iroFore(iroTower) },
  trim: { rowHouse: iroTerrace, dock: iroDock, warehouse: iroWorks },
  lamp: iroFore(iroLamp),
  markReach: 800,
  marks: () => [
    iroMark("smith", iroSmith)(IRO_SMITH), ...IRO_WHEELS.map(iroMark("wheel", iroWheelHouse)), ...IRO_POURS.map(iroMark("pour", iroPour)),
  ],
  movers: (plan) => {
    const C = iroListed(plan, "iroCrown"), G = [...iroListed(plan, "iroGantry").filter((r) => (r.v as number) % 3 < 2), ...C.filter((r) => (r.v as number) % 2)], H = C.filter((r) => !((r.v as number) % 2)), K = iroListed(plan, "iroStack"), A = iroListed(plan, "iroPiece").filter((r) => (r.v as number) % 4 === 3);
    const turn = (p: MoverPose, [x, z, rot]: readonly number[], dx: number, dz: number) => { p.x = x + Math.cos(rot) * dx + Math.sin(rot) * dz; p.z = z - Math.sin(rot) * dx + Math.cos(rot) * dz; p.yaw = rot; };
    return [
      { reach: 700, draw: iroSmithArm, pose(t, _i, p) { turn(p, IRO_SMITH, 0.5 * IRO_K, 5.2 * IRO_K); p.y = 25.5 * IRO_K; p.scale = IRO_K; p.pitch = 1.15 - 1.9 * iroBlow(t); } },
      { n: 14, reach: 500, draw: (b) => iroSparks(b, 2.2), pose(t, i, p) { const u = ((t % IRO_BLOW) + IRO_BLOW) % IRO_BLOW; turn(p, IRO_SMITH, IRO_ANVIL * IRO_K, 0); iroSpark(p, u, 2.4, i + Math.floor(t / IRO_BLOW) * 14, p.x, 15.6 * IRO_K, p.z, 18, 13); } },
      { n: IRO_WHEELS.length, reach: 700, draw: iroFlywheel, pose(t, i, p) { [p.x, p.z, p.yaw] = IRO_WHEELS[i]; p.y = IRO_WHEEL_Y; p.pitch = t * 0.42; } },
      { n: IRO_POURS.length * 8, reach: 420, draw: (b) => iroSparks(b, 1.5), pose(t, i, p) { const at = IRO_POURS[i % IRO_POURS.length], k = i / IRO_POURS.length | 0, n = t / 1.5 + k / 8, f = Math.floor(n); turn(p, at, 7, 0); iroSpark(p, (n - f) * 1.5, 1.5, k + f * 8, p.x, 2.8, p.z, 9, 6); } },
      // A gear turning in a gantry's beam or on a roof, one way in one and the other in the next.
      { n: G.length, reach: 260, draw(b) { for (const k of [0, 2]) iroGear(b, iroWall({ x0: -2, x1: 2, z0: -0.14, z1: 0.14 }, k), 2, 0, 1.75, 0, IRO_RED); }, pose(t, i, p) { const r = G[i], up = r.k === "iroCrown"; turn(p, r.at!, 0, 0); p.y = up ? (r.y as number) + IRO_GEAR_Y : 8.3; if (up) p.scale = 2.9; else p.yaw += Math.PI / 2; p.pitch = t * (i % 2 ? 0.6 : -0.6); } },
      // A steam hammer's ram, which lifts slowly and drops, and the sparks of its blow.
      { n: H.length, reach: 260, draw: (b) => iroGlow(b, () => { b.box(0, 1.2, 0, 1.9, 2.4, 1.6, 0x8e9aa2); b.box(0, -0.1, 0, 2, 0.4, 1.7, IRO_HOT); b.box(0, 4, 0, 0.5, 3.6, 0.5, IRO_STEEL); }), pose(t, i, p) { const r = H[i]; turn(p, r.at!, 0, 0); p.y = (r.y as number) + 5.4 - IRO_RAM_Y * iroBlow(t + i * 1.7); } },
      { n: H.length * 5, reach: 200, draw: (b) => iroSparks(b, 1), pose(t, i, p) { const n = i / 5 | 0, r = H[n], T = t + n * 1.7; iroSpark(p, ((T % IRO_BLOW) + IRO_BLOW) % IRO_BLOW, 1.5, i % 5 + Math.floor(T / IRO_BLOW) * 5, r.at![0], (r.y as number) + 2.6, r.at![1], 10, 6); } },
      { n: K.length, reach: 260, draw: iroFlame, pose(t, i, p) { const r = K[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = (r.y as number) + (r.h as number); iroLive(p, t, i); } },
      { n: A.length * 4, reach: 70, draw: (b) => iroSparks(b, 0.5), pose(t, i, p) { const r = A[i >> 2], n = t / 1.8 + (i & 3) / 4 + (i >> 2) * 0.37, f = Math.floor(n); turn(p, r.at!, 0.3, 0); iroSpark(p, (n - f) * 1.8, 1.4, (i & 3) + f * 4, p.x, CURB_H + 2.2, p.z, 5, 2); } },
    ];
  },
  smoke: (plan) => iroListed(plan, "iroStack").filter((r) => r.smoke).map((r) => ({ x: r.at![0], y: (r.y as number) + (r.h as number) + 2.5, z: r.at![1], size: 1.1, c: 0xd8ccc4 })),
  // Slag heaps round the horizon with iron still running down them, chimneys alight and gasholders between them.
  backdrop(sky, B) {
    B.fog();
    const b = new Batch(), glow = new Batch(), h = new THREE.Color(B.haze(0x808080, 1));
    // A giant smith, wheel and ladle stand at each end of both ways that the streets run, in the light of their
    // fires after dark.
    for (let i = 0; i < 12; i++) {
      const e = Math.floor(i / 3), a = e * Math.PI / 2 + [0, 0.2, -0.2][i % 3], kind = (i + e) % 3, k = [2.9, 3.3, 3.9][kind], [x, z] = B.at(a, B.R - 40);
      for (const lit of [false, true]) {
        const q = new Batch();
        if (kind === 0) { iroSmith(q, lit); iroSmithArm(q, 1, 0.5 * IRO_K, 25.5 * IRO_K, 5.2 * IRO_K); }
        else if (kind === 1) { iroWheelHouse(q, lit); q.dy = IRO_WHEEL_Y; iroFlywheel(q); q.dy = 0; } else iroPour(q, lit);
        const m = q.take();
        for (let j = 0; j < m.count * 3; j++) { m.pos[j] *= k; m.col[j] = lit ? Math.min(1, m.col[j]) * 0.4 : m.col[j] * (0.62 + 0.25 * m.nrm[j - j % 3 + 1]) + [h.r, h.g, h.b][j % 3] * 0.22; }
        (lit ? glow : b).stamp(m, x, 0, z, [0.5, 0, 0.7][kind] - Math.PI / 2 - a, 0xffffff, false);
      }
    }
    const heap = B.haze(0x5a4a54, 0.25), dark = B.haze(0x4a4450, 0.3);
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
    // (The skyline is seen from its middle alone, so what faces away from there is left out.)
    for (const [from, to] of [[b, sky], [glow, B.glow]]) {
      const m = from.take(), N = m.nrm, P = m.pos; from.stamp(m, 0, 0, 0, 0);
      to.stamp(from.take((t) => N[t * 9] * P[t * 9] + N[t * 9 + 1] * P[t * 9 + 1] + N[t * 9 + 2] * P[t * 9 + 2] < 0), 0, 0, 0, 0);
    }
  },
};
