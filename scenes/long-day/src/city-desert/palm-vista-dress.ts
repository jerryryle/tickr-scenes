// Palm Vista's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// palm-vista-look.ts, its trim, its streetlight, its backdrop, its landmarks, its movers and its spray.
// Every top-level name starts with "pvi", "PVI" or "Pvi", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { MoverPath, moverBeam } from "../citymovers.ts";
import type { CityMark, MoverPose } from "../citymovers.ts";
import { PK } from "../cityprobes.ts";
import type { CityPlan } from "../cityplan.ts";
import { frontRect, standBox } from "../citykit.ts";
import type { Drawer, Recipe, Trim } from "../contents.ts";
import { frontDoor, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_DEPTH, DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { frontPt } from "../shapes.ts";
import { pviGarage } from "./palm-vista-garage.ts";
import { PVI_SKY, PVI_TALL, PVI_TOWER } from "./palm-vista-look.ts";

const PVI = { white: 0xfbf6ea, pink: 0xff7f9f, coral: 0xf2583c, yel: 0xf8c42c, turq: 0x10a3a6, blue: 0x4fb4ea, aqua: 0x4ff0f4, leaf: 0x78c040, ink: 0x1f3038, skin: 0xe8a87c, red: 0xe23a34, warm: 0xffdc94 };
const PVI_PAINT = [PVI.coral, PVI.turq, PVI.yel, PVI.pink, PVI.blue, 0x7fdcc0];

// What `fn` draws shines in its own colour after dark (facade.ts, aux.z -6), or as a warm lamp (-2).
function pviGlow(s: Batch, fn: () => void, tag = -6) { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); }
const PVI_TAU = Math.PI * 2;
const pviInt = (rnd: () => number, n: number) => Math.floor(rnd() * n);   // 0 to n - 1
const pviHash = (x: number, z: number) => { const v = Math.sin(x * 12.9 + z * 78.2) * 4375; return v - Math.floor(v); };

// ---- flat shapes on a wall ------------------------------------------------------------------------
// A wall read as a picture: u runs from its left end as seen from the street, y is the height and `out`
// stands off it. L is its length.
interface PviWall { L: number; at(u: number, y: number, out: number): [number, number, number]; n: PviV }
type PviV = readonly [number, number, number];
type PviN = readonly number[];
type PviBox = Pick<Trim, "x0" | "z0" | "x1" | "z1">;
function pviWall({ x0, z0, x1, z1 }: PviBox, f: number): PviWall {
  if (f === 0) return { L: x1 - x0, at: (u, y, o) => [x0 + u, y, z1 + o], n: [0, 0, 1] };
  if (f === 1) return { L: z1 - z0, at: (u, y, o) => [x1 + o, y, z1 - u], n: [1, 0, 0] };
  if (f === 2) return { L: x1 - x0, at: (u, y, o) => [x1 - u, y, z0 - o], n: [0, 0, -1] };
  return { L: z1 - z0, at: (u, y, o) => [x0 - o, y, z0 + u], n: [-1, 0, 0] };
}
// The wall of a flat thing that stands at `z` in its recipe's frame, seen from the street (-1) or from behind.
const pviFace = (w: number, z: number, k: number): PviWall => pviWall({ x0: -w / 2, x1: w / 2, z0: z, z1: z }, k < 0 ? 2 : 0);
// How far along a wall the point (x, z) is.
const pviAlong = (W: PviWall, x: number, z: number) => { const a = W.at(0, 0, 0), b = W.at(1, 0, 0); return (x - a[0]) * (b[0] - a[0]) + (z - a[2]) * (b[2] - a[2]); };
type PviPt = [number, number];
function pviFan(s: Batch, W: PviWall, pts: PviPt[], out: number, c: number, lit = false) {
  const p = pts.map(([u, y]) => W.at(u, y, out));
  for (let i = 1; i + 1 < p.length; i++) pviTri(s, p[0], p[i], p[i + 1], c, W.n, lit);
}
const pviRect = (s: Batch, W: PviWall, u0: number, y0: number, u1: number, y1: number, out: number, c: number, lit = false) => pviFan(s, W, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], out, c, lit);
const pviOval = (u: number, y: number, rx: number, ry: number, n = 8): PviPt[] => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * PVI_TAU; return [u + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
function pviLine(s: Batch, W: PviWall, p: PviPt[], w: number, out: number, c: number, lit = false) {
  for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [d, e] = p[i], l = Math.hypot(d - a, e - b) || 1, nx = -(e - b) / l * w / 2, ny = (d - a) / l * w / 2; pviFan(s, W, [[a - nx, b - ny], [d - nx, e - ny], [d + nx, e + ny], [a + nx, b + ny]], out, c, lit); }
}
// A box on a wall, from o0 to o1 off it.
function pviSlab(s: Batch, W: PviWall, u0: number, y0: number, u1: number, y1: number, o0: number, o1: number, c: number) { const a = W.at(u0, y0, o0), b = W.at(u1, y1, o1); s.span(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), c); }
// A triangle, seen from the side `up`, lit after dark or not.
function pviTri(s: Batch, a: PviN, b: PviN, c: PviN, col: number, up: PviV, lit = false) {
  if (lit) s.aux.set(0, 0, -6);
  s.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col, up, lit); s.aux.set(0, 0, -1);
}
function pviWord(s: Batch, W: PviWall, u: number, y: number, word: string, h: number, w: number, out: number, c: number) {
  const k = h / 4, adv = 2.9 * k, u0 = u - (word.length * adv - 0.9 * k) / 2;
  [...word].forEach((ch, i) => { for (const [a, b, d, e] of NEON_FONT[ch] ?? []) pviLine(s, W, [[u0 + i * adv + a * k, y + b * k], [u0 + i * adv + d * k, y + e * k]], w, out, c, true); });
}

// ---- pictures --------------------------------------------------------------------------------------
// The city's cell of the atlas holds a window into a pool (frame 0) and six posters, two to a frame:
// a flamingo, a pineapple, a drink, the sun in dark glasses, a beach ball and a diver. They shine after dark.
function pviPoster(s: Batch, W: PviWall, k: number, u: number, y: number, r: number, out: number) {
  const q = r * 0.84, A = W.at(u - q, y, out + 0.03), B = W.at(u + q, y, out + 0.03);
  pviRect(s, W, u - q - 0.09, y - r - 0.09, u + q + 0.09, y + r + 0.09, out, PVI.white);
  s.wall(A[0], A[2], B[0], B[2], y - r, y + r, 0xffffff, panelTile("desert-palm-vista", "lit", 1 + (k % 6 >> 1)), k % 2 / 2 + 0.004, 0.492, 0, 1);
}
// A wall of pierced blocks, white by day with a colour behind, whose holes shine after dark.
function pviBlocks(s: Batch, W: PviWall, u0: number, y0: number, u1: number, y1: number, out: number, c: number, v: number, q = 0.8) {
  const n = Math.max(1, Math.round((u1 - u0) / q)), m = Math.max(1, Math.round((y1 - y0) / q)), w = (u1 - u0) / n, h = (y1 - y0) / m;
  pviRect(s, W, u0, y0, u1, y1, out, PVI.white);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = u0 + (i + 0.5) * w, b = y0 + (j + 0.5) * h, x = w * 0.4, y = h * 0.4, o = out + 0.025;
    if (v === 0) pviFan(s, W, [[a - x, b], [a, b - y], [a + x, b], [a, b + y]], o, c, true);
    else if (v === 1) pviFan(s, W, pviOval(a, b, x, y, 6), o, c, true);
    else pviFan(s, W, (i + j) % 2 ? [[a - x, b - y], [a + x, b - y], [a, b + y]] : [[a - x, b + y], [a, b - y], [a + x, b + y]], o, c, true);
  }
}
// A cabana's curtain in wide stripes under a scalloped valance.
function pviCurtain(s: Batch, W: PviWall, u0: number, y0: number, u1: number, y1: number, out: number, c: number, every = 0.5) {
  const n = Math.max(3, Math.round((u1 - u0) / every)) | 1, w = (u1 - u0) / n;
  pviRect(s, W, u0, y0, u1, y1, out, PVI.white);
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w;
    if (i % 2 === 0) pviRect(s, W, a, y0, a + w, y1 - 0.3, out + 0.025, c, true);
    pviFan(s, W, [[a, y1], [a, y1 - 0.3], [a + w * 0.25, y1 - 0.48], [a + w * 0.75, y1 - 0.48], [a + w, y1 - 0.3], [a + w, y1]], out + 0.06, i % 2 ? c : PVI.white, i % 2 === 1);
  }
}
// A long blank wall from `lo` up: pool windows, pierced blocks and pictures on cabana stripes by turns.
function pviMural(s: Batch, W: PviWall, lo: number, top: number, rnd: () => number) {
  const w = W.L - 0.8, n = Math.max(1, Math.floor(w / 5.6)), k0 = pviInt(rnd, 12), hi = Math.min(top - 0.3, lo + 3.7);
  if (w < 2.2 || hi - lo < 1.6) return;
  for (let i = 0; i < n; i++) {
    const m = w / n, a = 0.7 + m * i, b = a + m - 0.6, k = (k0 + i) % 4, c = PVI_PAINT[(k0 + i * 2) % 6];
    if (k % 2 === 0 && m > 4) { const h = Math.min(hi - lo, (b - a) * 0.62), A = W.at(a, 0, 0.09), B = W.at(b, 0, 0.09), y = lo + 0.2, t = k / 2;
      pviRect(s, W, a - 0.2, lo, b + 0.2, y + h + 0.2, 0.06, PVI.white); s.wall(A[0], A[2], B[0], B[2], y, y + h, 0xffffff, panelTile("desert-palm-vista", "lit", 0), t, 1 - 2 * t, 0, 1);   // (a pool with swimmers behind glass, every other one turned about)
    }
    else if (k === 1) { const q = Math.min(1.7, (hi - lo) / 2); pviRect(s, W, a, lo, b, hi, 0.03, c); pviPoster(s, W, k0 + i, (a + b) / 2, (lo + hi) / 2, Math.min(q, (b - a) / 2) * 0.92, 0.07); }
    else pviBlocks(s, W, a, lo, b, hi, 0.04, c, k, 1.15);
  }
}

// ---- trim on the stock buildings --------------------------------------------------------------------
// A shop's canopy, d deep with its foot at y: folded plates in white with a lit underside (0), or a striped awning.
function pviCanopy(s: Batch, W: PviWall, u0: number, u1: number, y: number, d: number, k: number, c: number) {
  const n = k ? Math.round((u1 - u0) / 1.2) | 1 : Math.max(2, Math.round((u1 - u0) / 1.9)) * 2, w = (u1 - u0) / n, rise = k ? 0 : 0.62;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w, b = a + w, ya = y + (i % 2) * rise, yb = y + rise - (i % 2) * rise, q = k ? i % 2 ? PVI.white : c : PVI.white, o = k ? 0.75 : 0;
    for (const e of [0, 0.04]) { const P = [W.at(a, ya + o - e, 0.02), W.at(b, yb + o - e, 0.02), W.at(b, yb - e, d), W.at(a, ya - e, d)]; for (const j of [1, 2]) pviTri(s, P[0], P[j], P[j + 1], e && !k ? c : q, [W.n[0] * 0.2, e ? -1 : 1, W.n[2] * 0.2], e > 0); }
    if (k) pviFan(s, W, [[a, y + 0.02], [a, y - 0.16], [a + w * 0.28, y - 0.36], [a + w * 0.72, y - 0.36], [b, y - 0.16], [b, y + 0.02]], d, q, i % 2 === 0);
  }
}
// The door that the block's file lists on a wall of recipe r: how far along it is, and its half width.
const pviDoorOn = (r: Recipe, W: PviWall) => { const [x, , z] = W.at(0, 0, 0); return frontDoor([...pviOut(r, x, z), r.at![2] + Math.atan2(-W.n[0], -W.n[2])], -W.L, 0, 0); };
// A shop's front: its canopy, a picture in lights on the glass of each bay, a deep white fascia with a lit
// edge.
function pviShop(r: Recipe, s: Batch, rnd: () => number, W: PviWall, top: number, ground = 4.2) {
  const L = W.L, k = pviInt(rnd, 2), c = PVI_PAINT[pviInt(rnd, 5)], m = Math.max(1, Math.round(L / 3.4)), [x, , z] = W.at(0, 0, 0), e0 = Math.abs(Math.round((x + z) / 3.4));
  if (L < 4.5) return;
  pviCanopy(s, W, 0.15, L - 0.15, CURB_H + ground - 0.95, 1.3, k, c);
  // (The pictures stand out from the door its block's file lists, if it has one, so none covers it.)
  const p = L / m, v = pviDoorOn(r, W), o = v && Math.max(p / 2, v[1] + 1);
  for (const [a, d] of v ? [[v[0] + o!, p], [v[0] - o!, -p]] : [[p * 0.37, p]]) for (let u = a; u > 1 && u < L - 1; u += d) pviPoster(s, W, e0 + Math.round(u), u, CURB_H + 1.8, 1, 0.12);
  pviSlab(s, W, 0.04, top - 0.12, L - 0.04, top + 0.72, 0.03, 0.5, PVI.white); pviRect(s, W, 0.04, top - 0.02, L - 0.04, top + 0.2, 0.53, c, true);
}
// The sides of a block's building that stand on its streets (a grid block's land runs from 18 to 60).
const pviSides = (t: PviBox) => [60 - t.z1, 60 - t.x1, t.z0 - 18, t.x0 - 18].flatMap((gap, f) => gap < 1.2 ? [f] : []);
// A house's roof over its flat one: a butterfly's two wings (0) or folded plates (1).
function pviHouseRoof(s: Batch, t: Trim, k: number, c: number) {
  const X = t.front % 2 === 0, w = (X ? t.x1 - t.x0 : t.z1 - t.z0) + 1.2, d = X ? t.z1 - t.z0 : t.x1 - t.x0, n0 = s.mark(), o = w / 2, n = w > 9.6 ? 4 : 3, p = w / n;
  if (k) for (let i = 0; i < n; i++) s.prism((i + 0.5) * p - o, 1.2, 0, d + 1, 1.1, p, PVI.white, Math.PI / 2);
  else for (const q of [-1, 1]) s.boxR(q * o / 2, 1.7, 0, Math.hypot(o, 1.5), 0.16, d + 1, PVI.white, 0, 0, q * Math.atan2(1.5, o));
  for (const q of [-1, 1]) {
    const V = pviFace(w, q * (d / 2 + 0.5), q);
    if (k) for (let i = 0; i < n; i++) pviFan(s, V, [[(i + 0.16) * p, 0.76], [(i + 0.84) * p, 0.76], [(i + 0.5) * p, 1.5]], 0.03, c, true);
    else for (const e of [-1, 1]) { pviFan(s, V, [[o, 0.8], [o + e * o, 2.3], [o + e * o, 2.66], [o, 1.16]], 0.02, c, true); pviFan(s, V, [[o, 0.6], [o + e * (o - 0.6), 0.6], [o + e * (o - 0.6), 2.05], [o, 0.8]], -0.48, PVI.warm, true); }
  }
  s.transformFrom(n0, { ox: (t.x0 + t.x1) / 2, oz: (t.z0 + t.z1) / 2, rot: X ? 0 : Math.PI / 2 }); s.liftFrom(n0, t.top);
}
// Its front: pierced blocks, a picture or a striped curtain beside the door.
function pviHouse(r: Recipe, s: Batch, rnd: () => number, t: Trim) {
  const W = pviWall(t, t.front), L = W.L, c = PVI_PAINT[pviInt(rnd, 6)], bays = Math.max(1, Math.round(L / 3.4)), door = Math.min(pviDoorOn(r, W)?.[0] ?? L, L * (Math.floor(bays / 2) + 0.5) / bays), a = 0.25, b = door - 1, k = rnd(), y = CURB_H;
  if (r.bungalow) pviHouseRoof(s, t, pviInt(rnd, 2), c);
  if (b - a > 1.2) { if (k < 0.4) pviBlocks(s, W, a, y + 0.2, b, y + 2.65, 0.12, c, pviInt(rnd, 3)); else if (k < 0.7) pviCurtain(s, W, a, y + 0.15, b, y + 2.7, 0.12, c); else { pviRect(s, W, a, y + 0.1, b, y + 2.75, 0.12, c); pviPoster(s, W, pviInt(rnd, 6), (a + b) / 2, y + 1.45, Math.min(1.15, (b - a) / 1.8), 0.16); } }
}
// An apartment house as a motel: galleries with white rails past a row of doors in every colour.
function pviMotel(r: Recipe, s: Batch, rnd: () => number, t: Trim) {
  const n = r.floors as number, e0 = pviInt(rnd, 6);
  for (const f of new Set([t.front, ...pviSides({ x0: t.x0 - 1.5, z0: t.z0 - 1.5, x1: t.x1 + 1.5, z1: t.z1 + 1.5 })])) {
    const W = pviWall(t, f), L = W.L, m = Math.max(2, Math.round(L / 3.4)), mid = f === t.front ? Math.floor(m / 2) : -1;
    for (let i = 0; i < Math.min(n, 4); i++) {
      const y = i ? CURB_H + 3.4 + (i - 1) * 3.2 : CURB_H;
      if (i) { pviSlab(s, W, 0.1, y - 0.16, L - 0.1, y, 0.02, 1.25, PVI.white); pviSlab(s, W, 0.1, y + 0.85, L - 0.1, y + 0.97, 1.15, 1.25, PVI.white); pviRect(s, W, 0.1, y + 0.1, L - 0.1, y + 0.75, 1.2, PVI_PAINT[(e0 + i) % 6]); }
      for (let j = 0; j < m; j++) { if (!i && j === mid) continue; const u = L * (j + 0.5) / m, c = PVI_PAINT[(e0 + i + j) % 5]; pviRect(s, W, u - 0.6, y + 0.02, u + 0.6, y + 2.35, 0.07, c, true); pviFan(s, W, pviOval(u, y + 1.65, 0.34, 0.34, 4), 0.11, PVI.warm, true); }
    }
    for (const u of [0.2, L / 3, 2 * L / 3, L - 0.2]) { const [x, , z] = W.at(u, 0, 1.2); s.tubeSeg(x, (CURB_H + t.top) / 2, z, 0.1, t.top - CURB_H, PVI.white, 4, 0, 0, Math.PI / 4); }
    pviSlab(s, W, 0, t.top - 0.02, L, t.top + 0.5, 0.03, 1.6, PVI.white); pviRect(s, W, 0, t.top + 0.05, L, t.top + 0.36, 1.63, PVI_PAINT[e0], true);
  }
}
// A loading dock: the doors that no truck uses hang cabana curtains, the platform's face has a line of
// pool light, and the other walls have the long walls' pictures.
function pviDock(r: Recipe, s: Batch, rnd: () => number, t: Trim) {
  const K = r.L as DockLayout, W = pviWall(t, t.front), used = dockUsedBays(K), dw = dockDoorW(K), h = dockDoorH(K), e0 = pviInt(rnd, 6);
  K.bays.forEach((a, i) => {
    const u = pviAlong(W, ...frontPt(K.side, a, K.wall)), y = DOCK_PLATFORM;
    const c = PVI_PAINT[(e0 + i) % 6];
    if (!used.includes(i)) pviCurtain(s, W, u - dw, y + 0.02, u + dw, y + h + 0.1, 0.12, c, 0.55); else for (const x of [u - dw - 0.7, u + dw + 0.7]) pviRect(s, W, x - 0.18, y, x + 0.18, y + h + 0.1, i % 2 ? 0.23 : 0.26, c, true);   // (A used door is drawn by the truck's stop.)
    if (Math.abs(a - 30) > 6.4 || !K.deep) pviPoster(s, W, e0 + i, u, y + h + 1.75, 1.15, 0.09);
  });
  pviRect(s, W, 0.02, 0.72, W.L - 0.02, 1.02, DOCK_DEPTH + 0.02, PVI.aqua, true);
  for (const f of [1, 2, 3]) pviMural(s, pviWall(t, (t.front + f) % 4), 1.0, t.top - 0.4, rnd);
  pviFascia(s, t);
}
// A white folded edge round a works' roof.
function pviFascia(s: Batch, t: Trim) {
  for (let f = 0; f < 4; f++) { const W = pviWall(t, f), n = Math.max(2, Math.round(W.L / 4)), w = W.L / n; for (let i = 0; i < n; i++) pviFan(s, W, [[i * w, t.top + 0.1], [(i + 0.5) * w, t.top - 1.0], [(i + 1) * w, t.top + 0.1]], 0.08, i % 2 ? PVI.white : PVI_PAINT[(f + i) % 5], i % 2 === 0); }
}
// The little building of a park or a yard: cabana stripes beside its door, under an awning.
function pviStand(r: Recipe, s: Batch, rnd: () => number) {
  const K = r.L as StandLayout, q = standBox(K), R = frontRect(K.side, q.a0, q.a1, q.n0, q.n1), face = [2, 0, 3, 1][K.side], W = pviWall(R, face), c = PVI_PAINT[pviInt(rnd, 5)], box = K.stand === "container", top = CURB_H + (box ? 2.9 : 3.0);
  const door = pviAlong(W, ...frontPt(K.side, K.a, q.n0)), e0 = pviInt(rnd, 6);
  if (!(box && K.forklift)) {
    for (const [a, b] of [[0.1, door - 1.45], [door + 2.2, W.L - 0.1]]) if (b - a > 0.7) pviCurtain(s, W, a, CURB_H + 0.3, b, top - 0.25, 0.1, c, 0.36);
    pviCanopy(s, W, -0.2, W.L + 0.2, top + 0.02, 1.0, 1, c);
  }
  for (const f of [(face + 1) % 4, (face + 3) % 4]) { const V = pviWall(R, f); if (box) pviRect(s, V, 0.1, CURB_H + 0.35, V.L - 0.1, top - 0.25, 0.09, c); pviPoster(s, V, e0 + f, V.L / 2, CURB_H + 1.5, 1.05, 0.12); }
}
// A downtown tower on its podium: a shop's front below, and bands of balconies in white over colour above.
function pviTower(r: Recipe, s: Batch, rnd: () => number, t: Trim) {
  for (const f of pviSides(t)) pviShop(r, s, rnd, pviWall(t, f), t.top, 5);
  if (r.floors === undefined) return;
  const i = r.inset as number, T = { x0: t.x0 + i, z0: t.z0 + i, x1: t.x1 - i, z1: t.z1 - i }, n = r.floors as number, c = PVI_PAINT[pviInt(rnd, 5)];
  for (let f = 0; f < 4; f++) {
    const W = pviWall(T, f);
    for (let k = 1; k <= n; k += n > 9 ? 2 : 1) pviSlab(s, W, W.L * 0.2, t.top + (k - 1) * 3.6 + 0.1, W.L * 0.8, t.top + (k - 1) * 3.6 + 1.0, 0.02, 0.8, k % 4 === 1 ? c : PVI.white);
  }
}

// ---- the streetlight --------------------------------------------------------------------------------
// A cone on its point, for lathe: open at the top, where something hides the inside.
const PVI_TIP = [[0, 0], [1, 1]] as const;
// A white mast under a wide coloured saucer with a ring of light, its arm to a smaller saucer over the road.
function pviLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const c = PVI_PAINT[Math.floor(pviHash(x, z) * 5)];
  s.tubeSeg(x, 3.9, z, 0.1, 7.6, PVI.white, 5); pviGlow(s, () => s.cone(x, 8.0, z, 0.95, 0.4, c, 6));
  const n = s.mark(); s.span(Math.min(x, hx) - 0.05, 7.5, Math.min(z, hz) - 0.05, Math.max(x, hx) + 0.05, 7.62, Math.max(z, hz) + 0.05, PVI.white);
  s.cone(hx, 7.6, hz, 0.75, 0.34, c, 6); pviGlow(s, () => s.lathe("pviTip", PVI_TIP, hx, 7.29, hz, 0.6, 0.14, 0xfff0d0, 6), -2);
  s.fineFrom(n);
}

// ---- things in the round ------------------------------------------------------------------------------
// A ball in wedges of colour, and a ring in bands.
function pviBall(b: Batch, x: number, y: number, z: number, r: number, cols: number[], seg = 12, rows = 5) {
  const P = (i: number, j: number) => { const a = i / seg * PVI_TAU, e = (j / rows - 0.5) * Math.PI; return [x + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * r, z + Math.sin(a) * Math.cos(e) * r] as const; };
  for (let i = 0; i < seg; i++) for (let j = 0; j < rows; j++) { const p = P(i, j), q = P(i + 1, j), t = P(i + 1, j + 1), u = P(i, j + 1), c = cols[Math.floor(i * cols.length / seg)], n = [p[0] + t[0] - 2 * x, p[1] + t[1] - 2 * y, p[2] + t[2] - 2 * z] as const; if (j) b.tri(...p, ...q, ...t, c, n, true); if (j < rows - 1) b.tri(...p, ...t, ...u, c, n, true); }
}
function pviRing(b: Batch, x: number, y: number, z: number, R: number, r: number, cols: number[], up = false, seg = 12) {
  const P = (i: number, j: number) => { const a = i / seg * PVI_TAU, e = j / 5 * PVI_TAU, d = R + Math.cos(e) * r, h = Math.sin(e) * r; return up ? [x + Math.cos(a) * d, y + Math.sin(a) * d, z + h] as const : [x + Math.cos(a) * d, y + h, z + Math.sin(a) * d] as const; };
  for (let i = 0; i < seg; i++) { const a = (i + 0.5) / seg * PVI_TAU, m = up ? [x + Math.cos(a) * R, y + Math.sin(a) * R, z] : [x + Math.cos(a) * R, y, z + Math.sin(a) * R]; for (let j = 0; j < 5; j++) { const p = P(i, j), q = P(i + 1, j), t = P(i + 1, j + 1), u = P(i, j + 1), n = [(p[0] + t[0]) / 2 - m[0], (p[1] + t[1]) / 2 - m[1], (p[2] + t[2]) / 2 - m[2]] as const, c = cols[i % cols.length]; b.tri(...p, ...q, ...t, c, n, true); b.tri(...p, ...t, ...u, c, n, true); } }
}
// A tube along points.
function pviTube(b: Batch, p: [number, number, number][], r: number, c: number, seg = 6) { for (let i = 1; i < p.length; i++) { const [a, d] = [p[i - 1], p[i]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], l = Math.hypot(...v), yaw = Math.atan2(-v[2], v[0]); b.tubeSeg((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2, r, l + r * 0.7, c, seg, 0, -Math.acos(v[1] / l), yaw); } }
// A parasol `r` across its half, its edge at y and its pole down to y0.
function pviShade(b: Batch, x: number, y0: number, z: number, y: number, r: number, c: number, seg = 10) {
  b.tubeSeg(x, (y0 + y + 0.3) / 2, z, 0.06, y - y0 + 0.3, PVI.white, 5);
  for (let i = 0; i < seg; i++) {
    const P = (k: number) => [x + Math.cos(k / seg * PVI_TAU) * r, z + Math.sin(k / seg * PVI_TAU) * r], [p, q] = [P(i), P(i + 1)], m = [(p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - z], k = i % 2 ? PVI.white : c;
    const A = [p[0], y, p[1]], B = [q[0], y, q[1]];
    pviTri(b, A, B, [x, y + r * 0.46, z], k, [m[0], r * 2, m[1]], i % 2 === 0); pviTri(b, A, B, [x, y + r * 0.4, z], k, [-m[0], -r * 2, -m[1]], true);
    pviTri(b, A, B, [(p[0] + q[0]) / 2, y - r * 0.2, (p[1] + q[1]) / 2], k, [m[0], 0, m[1]], true);
  }
}
// A lounger, its head at -x, with a towel.
function pviLounger(s: Batch, x: number, z: number, yaw: number, c: number) { const n0 = s.mark(); s.box(0.2, 0.24, 0, 1.5, 0.4, 0.66, PVI.white); s.boxR(-0.78, 0.6, 0, 0.8, 0.1, 0.6, c, 0, 0, -0.7); s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); s.liftFrom(n0, CURB_H); }
// A bather 1.8 m tall, arms up, feet on the origin, in a suit of colour c.
function pviBather(b: Batch, c: number) { for (const k of [-1, 1]) { b.box(0, 0.45, k * 0.12, 0.17, 0.9, 0.17, PVI.skin); b.boxR(0, 1.85, k * 0.2, 0.12, 0.8, 0.12, PVI.skin, -k * 0.12, 0, 0); } b.box(0, 1.15, 0, 0.26, 0.62, 0.44, c); b.ico(0, 1.68, 0, 0.21, PVI.yel); }

// The giants: each stands on the origin about 4 m tall, and reads from every side. They shine after dark.
const PVI_GIANTS: ((b: Batch) => void)[] = [
  (b) => {   // 0: a flamingo
    for (const k of [-1, 1]) pviTube(b, [[0.1, 0, k * 0.2], [0.14, 1.5, k * 0.2]], 0.07, PVI.coral, 5);
    b.ico(0.1, 1.95, 0, 0.86, PVI.pink, 0.66); b.cone(1.0, 2.1, 0, 0.45, 1.2, PVI.pink, 6, 0, 0, -1.25); for (const k of [-1, 1]) b.boxR(0.3, 2.05, k * 0.62, 1.2, 0.5, 0.14, PVI.coral, 0, 0, 0.2);
    pviTube(b, [[-0.5, 2.0, 0], [-0.95, 2.4, 0], [-0.9, 2.85, 0], [-0.55, 3.2, 0], [-0.55, 3.6, 0], [-0.85, 3.8, 0]], 0.18, PVI.pink); b.ico(-0.9, 3.8, 0, 0.3, PVI.pink); b.cone(-1.25, 3.62, 0, 0.17, 0.62, PVI.ink, 5, 0, 0, 2.35);
  },
  (b) => {   // 1: a pineapple in dark glasses
    b.lathe("pviPine", [[0.5, 0], [0.86, 0.14], [1, 0.42], [0.86, 0.78], [0.45, 1]], 0, 0, 0, 1.05, 2.7, PVI.yel, 8); for (const y of [0.6, 1.9]) b.tubeSeg(0, y, 0, 1.04, 0.14, 0xd8741e, 8);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.cone(Math.cos(a) * 0.36, 3.1, Math.sin(a) * 0.36, 0.22, 1.3, i % 2 ? PVI.leaf : 0x2f8f48, 4, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); } b.cone(0, 3.4, 0, 0.3, 1.6, PVI.leaf, 5);
    for (const k of [-1, 1]) { b.box(0, 1.62, k * 1.0, 1.5, 0.12, 0.2, PVI.ink); for (const x of [-0.42, 0.42]) b.box(x, 1.5, k * 1.04, 0.62, 0.42, 0.2, PVI.ink); }
  },
  (b) => { b.cone(0, 0.3, 0, 0.9, 0.6, PVI.white, 8); pviBall(b, 0, 2.2, 0, 1.8, [PVI.red, PVI.white, PVI.blue, PVI.white, PVI.yel, PVI.white]); },   // 2: a beach ball
  (b) => {   // 3: a parasol over two loungers
    pviShade(b, 0, 0, 0, 2.6, 2.6, PVI.coral, 12); for (const k of [-1, 1]) pviLounger(b, 0, k, 0, PVI.turq);
  },
  (b) => {   // 4: a drink with its umbrella
    b.cyl(0, 0.08, 0, 0.8, 0.16, PVI.white, 10); b.cyl(0, 0.9, 0, 0.12, 1.6, PVI.white, 6); b.cone(0, 2.2, 0, 1.5, 1.3, PVI.white, 10, Math.PI); b.cyl(0, 2.9, 0, 1.4, 0.16, PVI.coral, 10); b.ico(-0.7, 3.1, 0.2, 0.3, PVI.red);
    b.boxR(0.6, 3.1, 0, 0.1, 1.8, 0.1, PVI.yel, 0, 0, -0.4); b.cone(0.95, 3.8, 0, 0.9, 0.5, PVI.pink, 8, 0, 0, -0.4);
  },
  (b) => { for (const k of [-1, 1]) for (const x of [-0.5, 0.5]) b.box(x, 2.3, k * 0.4, 0.8, 0.5, 0.2, PVI.ink); for (let i = 0; i < 12; i++) b.cone(Math.sin(i * 0.5236) * 1.6, 2 + Math.cos(i * 0.5236) * 1.6, 0, 0.3, 0.9, PVI.coral, 4, 0, 0, -i * 0.5236); b.cyl(0, 2, 0, 1.3, 0.7, PVI.yel, 14, Math.PI / 2); b.box(0, 2.5, 0, 2, 0.12, 0.9, PVI.ink); b.box(0, 1.4, 0, 1, 0.16, 0.8, PVI.red); },   // 5: the sun in dark glasses
  (b) => { pviRing(b, 0, 2, 0, 1.4, 0.55, [PVI.red, PVI.red, PVI.white], true); },   // 6: a rubber ring
  (b) => {   // 7: a swan dive, held for ever
    pviTube(b, [[-1.9, 3.7, 0], [-0.4, 3.2, 0]], 0.2, PVI.skin); pviTube(b, [[-0.5, 3.25, 0], [0.75, 2.5, 0]], 0.36, PVI.turq, 7); for (const k of [-1, 1]) pviTube(b, [[0.55, 2.6, k * 0.25], [0.9, 2.7, k * 1.7]], 0.14, PVI.skin, 5); b.ico(1.2, 2.3, 0, 0.36, PVI.yel);
    pviTube(b, [[0.1, 0, 0], [0.1, 2.7, 0]], 0.1, PVI.white, 5);
  },
  (b) => { for (const k of [1, 2]) pviPoster(b, pviFace(6, 0, -1), k * 2, k * 3.64 - 2.46, 1.7, 1, 0.07); },   // 8: no giant, but two posters either side of a garage roof's stair door
];
function pviGiant(b: Batch, k: number, y: number, h: number, yaw = 0, lit = true) {
  const n0 = b.mark(); pviGlow(b, () => PVI_GIANTS[k](b), lit ? -6 : -1); b.scaleFrom(n0, h / 4, 0, 0, 0); b.transformFrom(n0, { ox: 0, oz: 0, rot: yaw }); b.liftFrom(n0, y);
}

// ---- pools --------------------------------------------------------------------------------------------
// The glints on a pool's water, 4.2 m across: thin slivers, which drift as a mover (a lamp batch would cost
// its chunk a draw call).
function pviGlints(b: Batch) { pviGlow(b, () => { for (let i = 0; i < 13; i++) { const x = (pviHash(i, 2) - 0.5) * 3, z = (i / 12 - 0.5) * 4, l = 0.3 + pviHash(i, 7) * 0.4; b.tri(x - l, 0, z, x, 0, z - 0.08, x + l, 0, z, 0xa8ffff, [0, 1, 0], true); b.tri(x - l, 0, z, x, 0, z + 0.08, x + l, 0, z, 0xa8ffff, [0, 1, 0], true); } }); }
const PVI_FLOAT = 0.5;   // m: the pools' water over the road

const PVI_WORDS = ["MOTEL", "POOL", "PALMS", "CABANA", "LOUNGE", "SUN", "OASIS", "GOLF", "SPA", "TIKI"];
const PVI_DRAWS: Record<string, Drawer> = {
  pviPalm(r, g, s, rnd) {
    const v = r.v as number, h = r.h as number, y = CURB_H;
    if (v === 2) {   // a bed of agave and bougainvillea among boulders
      pavementObstacle(0, 0, 0.5, PK.tree);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + rnd(), P = (o: number, r: number, h: number) => [Math.cos(a + o) * r, y + h, Math.sin(a + o) * r]; for (const u of [1, -1]) pviTri(s, P(0.35, 0.3, 0), P(-0.35, 0.3, 0), P(0, 1, 1), u > 0 ? 0x86c8a8 : 0x6fae94, [-u * Math.cos(a), 0.6 * u, -u * Math.sin(a)]); }
      s.ico(1.1, y + 0.45, 0.5, 0.75, rnd() < 0.6 ? 0xe8408c : PVI.coral, 0.8, rnd() * 3); s.ico(-0.9, y + 0.15, 0.8, 0.4, 0xe6c9a0, 0.7, rnd() * 3);
      return;
    }
    pavementObstacle(0, 0, 0.45, PK.tree);
    const date = v === 1, R = date ? 2.5 : 1.9, n = date ? 8 : 7, w = date ? 0.26 : 0.17, top = y + h, q = rnd() * 6;
    pviGlow(s, () => s.tubeSeg(0, y + h * 0.22, 0, w * 1.1, h * 0.44, 0xb07c44, 4, 0, 0, q)); s.tubeSeg(0, y + h * 0.7, 0, w, h * 0.56, 0x9a7448, 4, 0, 0, q);
    if (!date) s.lathe("pviTip", PVI_TIP, 0, top - 1.5, 0, 0.62, 1.5, 0xb98f58, 4, q);
    for (let i = 0; i < n; i++) {
      const a = q + i / n * PVI_TAU, e = i % 2 ? 0.55 : 0.05, c = Math.cos(a), d = Math.sin(a), m = [c * R * 0.5, top + 0.35 + e, d * R * 0.5], t = [c * R, top - 0.75 + e, d * R], k = date ? 0.34 : 0.42;
      const A = [m[0] - d * k, m[1] - 0.1, m[2] + c * k], B = [m[0] + d * k, m[1] - 0.1, m[2] - c * k];
      for (const u of [1, -1]) { const G = u > 0 ? 0x57a040 : PVI.leaf; pviTri(s, [0, top, 0], A, B, G, [0, u, 0], u < 0); pviTri(s, A, B, t, G, [0, u, 0], u < 0); }
    }
  },
  pviParasol(r, _g, s) {
    const c = r.c as number, y = CURB_H; pavementObstacle(0, 0, 0.75); overhead(-1.3, -1.3, 1.3, 1.3);
    pviShade(s, 0, y, 0, 2.55, 1.3, c, 8);
    const n = s.mark(); s.cyl(0, y + 0.72, 0, 0.5, 0.07, PVI.white, 6); for (const k of [-1, 1]) s.box(k * 0.7, y + 0.4, 0, 0.3, 0.8, 0.42, c);
    s.fineFrom(n);
  },
  pviScreen(r, _g, s) {
    const n = r.n as number, y = CURB_H, c = r.c as number, v = r.v as number;
    s.span(-n / 2, y, -0.12, n / 2, y + 2.3, 0.12, PVI.white); s.span(-n / 2 - 0.1, y + 2.3, -0.3, n / 2 + 0.1, y + 2.42, 0.3, PVI.white);
    for (const k of [-1, 1]) pviBlocks(s, pviFace(n, k * 0.12, k), 0.1, y + 0.25, n - 0.1, y + 2.2, 0.03, c, v);
  },
  pviPool(r, g, s) {
    const w = r.w as number / 2, d = r.d as number / 2, y = CURB_H, v = r.v as number, c = PVI_PAINT[v % 5], a = w - 1.7, b0 = -d + 0.5, b1 = d - 1.5, top = 0.56;
    g.span(-w, 0, -d, w, y + 0.02, d, 0xf6e3c6);
    for (const [x0, z0, x1, z1] of [[-a - 0.3, b0 - 0.3, a + 0.3, b0], [-a - 0.3, b1, a + 0.3, b1 + 0.3], [-a - 0.3, b0, -a, b1], [a, b0, a + 0.3, b1]]) s.span(x0, y, z0, x1, top, z1, PVI.white);
    pviGlow(s, () => s.span(-a, 0.2, b0, a, PVI_FLOAT, b1, 0x1cbccb));
    pviRect(s, pviFace(a * 2 + 0.6, b0 - 0.3, -1), 0, y + 0.06, a * 2 + 0.6, top - 0.1, 0.02, PVI.aqua, true);
    pviBlocks(s, pviFace(w * 2, d - 0.15, -1), 0.05, y, w * 2 - 0.05, y + 2.3, 0.03, c, v % 4); s.span(0.01 - w, y + 0.02, d - 0.15, w - 0.01, y + 2.36, d - 0.01, PVI.white);
    for (const k of [-1, 1]) { pviShade(s, k * (w - 0.9), y, d - 1.0, 2.7, 1.5, PVI_PAINT[(v + 1 + (k > 0 ? 2 : 0)) % 5]); pviLounger(s, k * (w - 0.8), -0.4, Math.PI / 2, PVI_PAINT[(v + 3) % 5]); }
    const [bx, by, bz] = pviBoard(r);
    s.span(bx - 0.35, by - 0.1, bz - 0.6, bx + 0.35, by, bz + 0.5, PVI.yel); s.box(bx, by / 2 - 0.05, bz - 0.35, 0.3, by, 0.24, by > 2 ? c : PVI.white);
    if (by > 2) for (let i = 1; i < 7; i++) s.box(bx, i * 0.75, bz - 0.56, 0.6, 0.07, 0.07, PVI.white);
  },
  // A tall sign on one post, its word down both faces that look along the street.
  pviSign(r, _g, s) {
    const word = PVI_WORDS[r.w as number], n = word.length, c = r.c as number, y0 = 3.5, y1 = y0 + n * 1.35 + 0.3; pavementObstacle(0, 0, 0.2); overhead(-0.3, -0.85, 0.3, 0.85);
    s.tubeSeg(0, y0 / 2, 0, 0.13, y0, PVI.white, 6); s.span(-0.16, y0, -0.8, 0.16, y1, 0.8, c); pviGlow(s, () => { for (const z of [-0.84, 0.84]) s.box(0, (y0 + y1) / 2, z, 0.4, y1 - y0, 0.09, PVI.warm); });
    for (const k of [-1, 1]) { const W = pviWall({ x0: -0.16, x1: 0.16, z0: -0.8, z1: 0.8 }, k > 0 ? 1 : 3); [...word].forEach((ch, i) => pviWord(s, W, 0.8, y1 - 1.3 - i * 1.35, ch, 1.05, 0.2, 0.03, 0xfff6dc)); pviPoster(s, W, r.v as number, 0.8, y1 + 1.1, 1, 0); }
  },
  pviRoof(r, _g, s) { const y = r.y as number; pviGiant(s, r.what as number, y, r.h as number, y < 1 ? -Math.PI / 2 : 0); if (y < 1) pavementObstacle(0, 0, 0.6); },
  // A mast of the Skyride either side of the street, with the beam that holds its two cables.
  pviPylon(r, _g, s) {
    const h = r.half as number; overhead(-0.4, -h + 0.5, 0.4, h - 0.5);
    for (const k of [-1, 1]) { pavementObstacle(0, k * h, 0.3); for (let i = 0; i < 5; i++) s.tubeSeg(0, 2.03 + i * 4.06, k * h, 0.24, 4.06, i % 2 ? PVI.white : PVI.red, 6); pviGlow(s, () => s.ico(0, 20.9, k * h, 0.6, PVI.yel)); }
    s.span(-0.2, 20.0, -h, 0.2, 20.4, h, PVI.white);
  },
  pviCable(r, _g, s) { const h = r.len as number / 2; overhead(-h, -PVI_LANE - 0.1, h, PVI_LANE + 0.1, true); for (const k of [-1, 1]) s.box(0, 19.96, k * PVI_LANE, h * 2, 0.07, 0.07, PVI.ink); },
};

// ---- landmarks --------------------------------------------------------------------------------------
// The Oasis: a round hotel with a ring of balconies to each floor, its name down a blade on either side.
function pviHotel(b: Batch, lit: boolean) {
  const H = 23;
  if (!lit) { b.cyl(0, H / 2, 0, 3.5, H, 0xf58e6c, 16); b.cyl(0, H + 0.4, 0, 4.6, 0.8, PVI.white, 16); }
  for (let y = 4.5; y < H; y += 2.8) if (lit) b.tubeSeg(0, y + 0.1, 0, 4.45, 0.45, y % 5.6 < 2.8 ? PVI.warm : PVI.aqua, 16); else b.cyl(0, y, 0, 4.35, 0.95, PVI.white, 16);
  for (const k of [-1, 1]) { const W = pviFace(2.6, k * 5.1, k); if (!lit) b.box(0, 13, k * 4.5, 2.6, 18.5, 1.2, PVI.turq); [..."OASIS"].forEach((c, i) => pviWord(b, W, 1.3, 18.7 - i * 3.6, c, 2.9, 0.6, 0.08, 0xfff6dc)); }
  pviGiant(b, 1, H + 0.8, lit ? 7.2 : 7, 0, false);
}

// ---- what moves ---------------------------------------------------------------------------------------
const PVI_LANE = 2.6;   // m from the street's middle to each of the Skyride's cables
// Where a pool's divers stand, in its own frame.
const pviBoard = (r: Recipe): [number, number, number] => [-(r.w as number) / 2 + 2.6, (r.w as number) >= 13 ? 5.2 : 1.1, -(r.d as number) / 2 + 0.7];
// A point of a recipe's frame, in the world.
const pviOut = (r: Recipe, x: number, z: number) => { const [ox, oz, a] = r.at!, c = Math.cos(a), s = Math.sin(a); return [ox + c * x + s * z, oz - s * x + c * z]; };
// A cabin of the Skyride: a round pod on its hanger, striped, with lit windows.
function pviCabin(b: Batch, c: number) {
  b.box(0, -0.6, 0, 0.12, 1.5, 0.12, PVI.white); b.cone(0, -1.55, 0, 1.75, 0.7, PVI.white, 8); pviGlow(b, () => { b.tubeSeg(0, -3.3, 0, 1.45, 0.9, c, 8); b.tubeSeg(0, -2.35, 0, 1.3, 1.0, PVI.warm, 8); b.lathe("pviTip", PVI_TIP, 0, -4.2, 0, 1.4, 0.5, c, 8); });
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.tubeSeg(Math.cos(a) * 1.38, -2.35, Math.sin(a) * 1.38, 0.1, 1, PVI.white, 4); }
}
const pviPools = (plan: CityPlan) => [...plan.contents?.blocks.values() ?? []].flat().filter((r) => r.k === "pviPool");

export const PVI_DRESS: CityDress = {
  draws: PVI_DRAWS, garage: pviGarage, lamp: pviLamp,
  trim: {
    house: (r, _g, s, rnd, t) => pviHouse(r, s, rnd, t), court: (r, _g, s, rnd, t) => pviMotel(r, s, rnd, t), dock: (r, _g, s, rnd, t) => pviDock(r, s, rnd, t), stand: (r, _g, s, rnd) => pviStand(r, s, rnd), podiumTower: (r, _g, s, rnd, t) => pviTower(r, s, rnd, t),
    shop: (r, _g, s, rnd, t) => { for (const f of new Set([t.front, ...pviSides(t)])) if (f >= 0) pviShop(r, s, rnd, pviWall(t, f), t.top); },
    warehouse: (_r, _g, s, rnd, t) => { for (let f = 0; f < 4; f++) if (f !== t.front) pviMural(s, pviWall(t, f), CURB_H + 0.3, t.top - 1, rnd); pviFascia(s, t); },
  },
  // Two jagged ranges of peaks, each with a side in the light and a side in shade, and snow on the tallest. The moon picks them
  // out in violet after dark.
  backdrop(b, B) {
    B.fog();
    for (const [n, h0, h1, d, c] of [[38, 70, 200, 260, 0x9f97ee], [44, 26, 96, 90, 0x7360cc]]) for (let i = 0; i < n; i++) {
      const u = pviHash(i, d), o = 0.2 + pviHash(i, 5) * 0.6, e = 0.6 + u, P = (k: number, y: number, q = 1) => { const [x, z] = B.at((i + o + (k - 0.5) * e * 2) / n * PVI_TAU, (B.R + d + u * 40) * q); return [x, y, z]; }, h = h0 + (h1 - h0) * u * u, m = P(o, h), T = (p: number[], q: number[], r: number[], c: number, g: number) => { for (const [s, k] of [[b, c], [B.glow, g]] as const) pviTri(s, p, q, r, k, [-m[0], 0, -m[2]]); };
      T(P(-0.5, 0), P(o, 0), m, B.haze(c, 0.1), 0x2a1a5a); T(P(o, 0), P(1.5, 0), m, B.haze(c, 0.36), 0x150e34);
      if (h > 125) T(P(o * 0.7 - 0.15, h * 0.7, 0.99), P(o * 0.7 + 0.45, h * 0.7, 0.99), P(o, h, 0.99), B.haze(0xffffff, 0.06), 0x5a4a90);
    }
  },
  markReach: 600,
  marks: () => [
    { name: "inn", at: [...PVI_TOWER, 0], draw: (b) => pviHotel(b, false), lights: (b) => pviHotel(b, true) },
    ...PVI_TALL.map(([x, z, k, rot]): CityMark => ({ name: ["flamingo", "pineapple", "ball", "parasol", "drink", "sun", "ring", "diver"][k], at: [x, z, rot],
      draw(b) { b.tubeSeg(0, 1.2, 0, 0.8, 2.4, PVI.coral, 8); b.cyl(0, 2.45, 0, 1.6, 0.3, PVI.white, 10); pviGiant(b, k, 2.6, 6.5, 0, false); },
      lights(b) { const n0 = b.mark(); pviGiant(b, k, 0, 6.5, 0, false); b.scaleFrom(n0, 1.03, 0, 3.2, 0); b.liftFrom(n0, 2.6); b.tubeSeg(0, 1.2, 0, 0.84, 1.2, PVI.warm, 8); } })),
  ],
  movers: (plan) => {
    const pools = pviPools(plan), water = pools.flatMap((r) => ((r.w as number) < 13 ? [0] : [-2.3, 2.3]).flatMap((x) => [[r, x, 1], [r, x, -1]] as const)), rides = PVI_SKY.flatMap(([x0, z0, x1, z1], j) => { const l = Math.hypot(x1 - x0, z1 - z0), dx = -(z1 - z0) / l * PVI_LANE, dz = (x1 - x0) / l * PVI_LANE, path = new MoverPath([[x0 - dx, z0 - dz], [x1 - dx, z1 - dz], [x1 + dx, z1 + dz], [x0 + dx, z0 + dz]], true), n = Math.round(path.length / 34); return Array.from({ length: n }, (_, i) => ({ path, s: i * path.length / n + j * 9 })); });
    return [
      ...[PVI.coral, PVI.turq, PVI.yel, PVI.pink].map((c, k) => { const at = rides.filter((_, i) => i % 4 === k); return { n: at.length, reach: 200, draw: (b: Batch) => pviCabin(b, c), pose(t: number, i: number, p: MoverPose) { at[i].path.at(at[i].s + t * 4, p); p.y = 19.95; p.roll = Math.sin(t * 1.1 + i * 2) * 0.06; } }; }),
      // A diver at each pool: a wait on the board, a somersault, and a while under the water.
      ...pools.length ? [PVI.coral, PVI.yel].map((c, k) => { const at = pools.filter((_, i) => i % 2 === k); return { n: at.length, reach: 110, draw: (b: Batch) => pviBather(b, c), pose(t: number, i: number, p: MoverPose) {
        const r = at[i], [x, y, z] = pviBoard(r), T = y > 2 ? 1.5 : 1.0, u = (t + i * 2.3) % 8 - 4, w = Math.max(0, Math.min(1, u / T)), yaw = r.at![2], q = pviOut(r, x, z + 0.2 + w * 2.4), top = y > 2 ? 1.2 : 1.6;
        p.x = q[0]; p.z = q[1]; p.y = y + (u < 0 ? Math.max(0, Math.sin(t * 5)) * (u > -1.2 ? 0.14 : 0) : (PVI_FLOAT - y - 1.6) * w * w + top * 4 * w * (1 - w)); p.yaw = yaw - Math.PI / 2; p.pitch = u > 0 ? -w * Math.PI * (y > 2 ? 3 : 1) : 0; p.show = u < T;
        const g = p.pitch, o = 0.95 * Math.sin(g); p.y += 0.95 - 0.95 * Math.cos(g); p.x += o * Math.cos(p.yaw); p.z -= o * Math.sin(p.yaw);
      } }; }) : [],
      { n: water.length, reach: 120, draw: pviGlints, pose(t, i, p) { const [r, x, k] = water[i], [a, b] = pviOut(r, x + k * Math.sin(t * 0.5 + i) * 0.4, -0.5 + Math.cos(t * 0.37 + i) * 0.3); p.x = a; p.z = b; p.y = PVI_FLOAT + 0.04 + k * 0.012; p.yaw = r.at![2] + (k > 0 ? 0 : Math.PI); } },
      ...pools.length ? [{ n: pools.length, reach: 110, draw: (b: Batch) => pviGlow(b, () => { pviRing(b, 0, 0, 0, 0.72, 0.24, [PVI.pink, PVI.white], false, 10); pviTube(b, [[-0.7, 0.1, 0], [-1.0, 0.7, 0], [-0.75, 1.05, 0], [-1.05, 1.1, 0]], 0.11, PVI.pink, 5); }), pose(t: number, i: number, p: MoverPose) { const r = pools[i], [x, z] = pviOut(r, (r.w as number) * 0.16 + Math.sin(t * 0.21 + i) * 0.9, -0.4 + Math.sin(t * 0.16 + i * 2) * 0.5); p.x = x; p.z = z; p.y = PVI_FLOAT + 0.1 + Math.sin(t * 1.4 + i) * 0.04; p.yaw = t * 0.16 + i; } }] : [],
      { n: 2, beam: true, draw: (b: Batch) => moverBeam(b, 190, 1.2, 10, 0x9ff0ea), pose(t: number, i: number, p: MoverPose) { p.x = PVI_TOWER[0]; p.z = PVI_TOWER[1]; p.y = 24; p.yaw = t * (i ? 0.2 : -0.16) + i * 2; p.pitch = 0.55 + 0.15 * Math.sin(t * 0.3 + i); } },
    ];
  },
  smoke: (plan) => pviPools(plan).map((r) => { const [x, z] = pviOut(r, (r.w as number) / 2 - 2.6, (r.d as number) / 2 - 2.4); return { x, z, y: PVI_FLOAT + 0.5, size: 0.3, c: 0xe8ffff, kind: "spray" }; }),
};
