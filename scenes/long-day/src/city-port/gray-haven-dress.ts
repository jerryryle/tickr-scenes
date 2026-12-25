// Gray Haven's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// gray-haven-look.ts, what its stock works, docks and warehouses wear, its landmarks, backdrop, movers and smoke. Its pictures
// are in gray-haven-art.ts.
// Every top-level name starts with "gry", "GRY" or "Gry", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { lighthouseLight, type MoverPose } from "../citymovers.ts";
import { DOOR_SPOTS } from "../citykit.ts";
import type { CityPlan } from "../cityplan.ts";
import { cityString } from "../citystrings.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim } from "../contents.ts";
import { overhead, pavementObstacle } from "../decor.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { BAY } from "../facade.ts";
import { FACADE, FACADE_KINDS, panelTile } from "../facadetiles.ts";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { FRONT_NODE, RIGHT, frontPt } from "../shapes.ts";
import { GRY_GROUND, GRY_ON, gryFan, gryPaint, gryRing } from "./gray-haven-art.ts";
import { GRY_BOARDS, GRY_SIGNS } from "./gray-haven-look.ts";

const GRY_WHITE = 0xf0ece0, GRY_RED = 0xa8402e, GRY_ORANGE = 0xff7a1e, GRY_TAR = 0x2c3236, GRY_WOOD = 0xa89a84, GRY_BONE = 0xe8dfc6;
const GRY_GLASS = [0x4fe0a8, 0x58c8e8, 0xffc04a, 0x9af0c8], GRY_HULLS = [0x2f7a8c, 0xc8402c, 0xf0ece0, 0x3f8a5c, 0xe8a02c, 0x2c4a6c, 0xe8702c, 0x7fc0c8];
const GRY_GLOW = -6, GRY_WARM = -2;   // (the solid batch's tags: facade.ts)

// Each shape is drawn once and then stamped, which costs a chunk's build a copy and no matrix a piece.
// `key` names it, with everything that changes it, and starts with "~" if it is too fine to be seen from afar
// (Batch.fineFrom).
const gryModels = new Map<string, BatchModel>();
function gryPut(s: Batch, key: string, draw: (b: Batch) => void, x: number, y: number, z: number, rot = 0) {
  if (BATCH.dry || DOOR_SPOTS.out) return;   // (The doors are worked out from the buildings' own walls: tools/doorprobe.ts.)
  let m = gryModels.get(key);
  if (!m) { const b = new Batch(); draw(b); m = b.take(); gryModels.set(key, m); }
  const n0 = s.mark(); s.stamp(m, x, y, z, rot); if (key[0] === "~") s.fineFrom(n0);
}
function gryLit(b: Batch, draw: () => void, tag = GRY_GLOW) { b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, -1); }
type GryP = readonly [number, number, number];
// A face of four corners in turn, which faces towards n.
function gryFour(b: Batch, c: number, p: GryP, q: GryP, r: GryP, t: GryP, n: GryP, tagged = false) { b.tri(...p, ...q, ...r, c, n, tagged); b.tri(...p, ...r, ...t, c, n, tagged); }
// A rectangle on the plane z, facing local -z.
const gryRect = (b: Batch, c: number, x0: number, y0: number, x1: number, y1: number, z: number) => gryFan(b, c, [x0, y0, x1, y0, x1, y1, x0, y1], z);
// An eight-sided bead, a float or a small buoy: `r` across its half and `h` tall.
function gryBead(b: Batch, x: number, y: number, z: number, r: number, h: number, c: number, c2 = c) {
  const R = [[r, 0], [0, r], [-r, 0], [0, -r]];
  for (let i = 0; i < 4; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 4]; for (const k of [-1, 1]) b.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h / 2, z, k > 0 ? c : c2, [ax + bx, k * 0.5, az + bz], true); }
}
// A float or buoy that is only seen from the street: a flat diamond, which costs a quarter of a bead.
function gryDrop(b: Batch, x: number, y: number, z: number, r: number, h: number, c: number, c2 = c) { for (const k of [-1, 1]) b.tri(x - r, y, z, x + r, y, z, x, y + k * h / 2, z, k > 0 ? c : c2, [0, 0, -1], true); }
// A picture's ground, without the picture: `shape` 0 a whitewashed board, 1 a boat's stern, 2 a porthole. `w` is its
// width, its middle at the origin, its back on the plane z = 0, and it faces local -z.
function gryBoard(b: Batch, ground: number, shape: number, w: number) {
  const h = w * 0.82, c = GRY_GROUND[ground], rim = ground === 3 ? GRY_RED : GRY_WHITE;
  const at = (e: number) => {
    const a = w / 2 + e, q = h / 2 + e;
    if (shape === 1) return [-a, q, a, q, a * 0.96, 0, a * 0.66, -q * 0.8, 0, -q * 1.06, -a * 0.66, -q * 0.8, -a * 0.96, 0];
    if (shape === 2) return gryRing(0, 0, q + 0.12, q + 0.12, 10);
    return [-a, -q, a, -q, a, q, -a, q];
  };
  gryFan(b, rim, at(0.13), -0.06); gryLit(b, () => gryFan(b, c, at(0), -0.085));
}
function gryPic(s: Batch, kind: number, ground: number, w: number, x: number, y: number, z: number, rot = 0) {
  const W = Math.round(w * 5) / 5, shape = (kind * 5 + ground * 3) % 4 % 3;
  gryPut(s, `pic${shape},${ground},${W}`, (b) => gryBoard(b, ground, shape, W), x, y, z, rot);
  gryPut(s, `~${kind},${shape},${W}`, (b) => gryPaint(b, kind, 0, shape === 1 ? W * 0.041 : 0, -0.11, W * (shape === 2 ? 0.39 : 0.45)), x, y, z, rot);
}
// A net hung in a scallop along a wall, its floats along its foot, w m wide and `h` deep.
function grySwag(b: Batch, w: number, h: number, c: number, z: number, one = true) {
  const n = 6, y = (i: number) => -h * (0.35 + 0.65 * Math.sin(Math.PI * i / n));
  for (let i = 0; i < n; i++) {
    const x0 = (i / n - 0.5) * w, x1 = ((i + 1) / n - 0.5) * w, k = shade(c, i % 2 ? 0.82 : 1);
    for (const f of one ? [-1] : [-1, 1]) gryFour(b, k, [x0, 0, z], [x1, 0, z], [x1, y(i + 1), z], [x0, y(i), z], [0, 0, f]);
  }
  gryLit(b, () => { for (let i = 0; i < n; i++) { const u = i + 0.5; gryDrop(b, (u / n - 0.5) * w, y(u), z - 0.12, 0.2, 0.44, i % 2 ? 0xfff0d0 : GRY_ORANGE); } });
}
const GRY_NETS = [0x3f9a9c, 0xd8702c, 0x4a7a5c, 0xb8503c];

// A boat's hull along x, its keel at y = 0, `len` long: two strakes a side, a rubbing strip, a deck and a stern.
function gryHull(b: Batch, len: number, beam: number, h: number, c: number, deck = GRY_WOOD) {
  const U = [-0.5, -0.2, 0.16, 0.38, 0.52], W = [0.74, 1, 0.94, 0.56, 0.03], Y = [0.98, 0.9, 0.94, 1.08, 1.24], K = [0.1, 0, 0, 0.1, 0.5];
  for (let i = 0; i < 4; i++) for (const f of [-1, 1]) {
    const P = (j: number, t: number): [number, number, number] => { const w = W[j] * beam / 2, yk = K[j] * h, yt = Y[j] * h; return [U[j] * len + (t > 1 && j === 4 ? 0.03 * len : 0), t === 0 ? yk : t === 1 ? yk + (yt - yk) * 0.45 : yt, f * (t === 0 ? 0.04 : t === 1 ? w * 0.78 : w)]; };
    for (const [t, col] of [[0, 0x8c3b2e], [1, c]] as const) gryFour(b, col, P(i, t), P(i + 1, t), P(i + 1, t + 1), P(i, t + 1), [0.2, -0.2, f]);
    const A = P(i, 2), B = P(i + 1, 2);
    const e = (p: number[], h: number): GryP => [p[0], p[1] + h, p[2] + f * 0.04]; gryFour(b, GRY_WHITE, e(A, -0.16), e(B, -0.16), e(B, 0.06), e(A, 0.06), [0, 0, f]);
    b.tri(A[0], A[1] - 0.12, 0, B[0], B[1] - 0.12, 0, B[0], B[1] - 0.12, B[2], deck); b.tri(A[0], A[1] - 0.12, 0, B[0], B[1] - 0.12, B[2], A[0], A[1] - 0.12, A[2], deck);
  }
  const w = W[0] * beam / 2, x = -0.5 * len;
  for (const p of [[x, K[0] * h, 0.04, x, K[0] * h, -0.04, x, Y[0] * h, -w], [x, K[0] * h, 0.04, x, Y[0] * h, -w, x, Y[0] * h, w]]) b.tri(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], shade(c, 0.8), [-1, 0, 0]);
}
// A trawler's upper works on gryHull's deck at height y: a lit wheelhouse, a mast with its boom, and lamps.
function gryWorks(b: Batch, len: number, y: number, k: number, v: number) {
  const x = v % 2 ? -0.2 * len : 0.08 * len;
  b.box(x, y + 0.75 * k, 0, 1.9 * k, 1.5 * k, 1.5 * k, GRY_WHITE); gryLit(b, () => { b.box(x, y + 1.0 * k, 0, 1.4 * k, 0.5 * k, 1.56 * k, 0xffe2a0); b.box(x, y + 1.0 * k, 0, 1.96 * k, 0.5 * k, 1.1 * k, 0xffe2a0); }, GRY_WARM);
  b.box(x, y + 1.58 * k, 0, 2.2 * k, 0.16 * k, 1.8 * k, [GRY_RED, 0x2f7a8c, GRY_ORANGE][v % 3]);
  const m = v % 2 ? 0.16 * len : -0.24 * len;
  b.boxR(m, y + 1.9 * k, 0, 0.14 * k, 3.8 * k, 0.14 * k, 0xd0a868, 0, 0, 0); b.boxR(m - 0.75 * k, y + 2.0 * k, 0, 0.1 * k, 2.5 * k, 0.1 * k, 0xd0a868, 0, 0, 0.9);
  gryLit(b, () => { gryBead(b, m, y + 4.0 * k, 0, 0.32 * k, 0.8 * k, 0xffe08a); gryBead(b, m - 1.7 * k, y + 2.8 * k, 0, 0.22 * k, 0.55 * k, v % 2 ? 0xff5030 : 0x40e890); });
}

// ---- over the streets ---------------------------------------------------------------------------
// A whale's two ribs, which stand on either pavement and meet over the street, with a lantern between them.
const GRY_RIB = 10.4;
function gryRibs(b: Batch, half: number, top: number) {
  // (They bow out, so that they are 6 m up over the kerb.)
  const n = 8, at = (i: number) => { const a = (1 - Math.pow(1 - i / n, 1.3)) * Math.PI / 2; return [Math.pow(Math.max(0, Math.cos(a)), 0.55), Math.sin(a), 0.42 - 0.26 * i / n] as const; };
  b.aux.set(0, 0, GRY_GLOW);
  for (const f of [-1, 1]) for (let i = 0; i < n; i++) {
    const [c0, s0, r0] = at(i), [c1, s1, r1] = at(i + 1), N = (c: number, q: number) => [c * top, q * half] as const;
    const P = (c: number, q: number, r: number, k: number): [number, number, number] => { const [ny, nz] = [N(c, q)[1], N(c, q)[0]], l = Math.hypot(ny, nz), u = [[1, 0], [0, 1], [-1, 0], [0, -1]][k & 3]; return [u[0] * r, q * top + u[1] * r * ny / l, f * (c * half + u[1] * r * nz / l)]; };
    for (let k = 0; k < 4; k++) {
      const p = P(c0, s0, r0, k), q = P(c0, s0, r0, k + 1), t = P(c1, s1, r1, k + 1), u = P(c1, s1, r1, k), my = (s0 + s1) / 2 * top, mz = f * (c0 + c1) / 2 * half, o = [(p[0] + t[0]) / 2, (p[1] + t[1]) / 2 - my, (p[2] + t[2]) / 2 - mz] as const, c = shade(GRY_BONE, k === 1 || k === 2 ? 0.86 : 1);
      gryFour(b, c, p, q, t, u, o, true);
    }
  }
  b.aux.set(0, 0, -1);
}
// A picture cut out alone, to be read from both ends of the street: it faces local -x and +x.
function gryCutout(s: Batch, kind: number, y: number, z: number, low = false) {
  for (const f of [-1, 1]) gryPut(s, `${low ? "~low" : "cut"}${kind}`, (b) => gryPaint(b, kind, 0, 0, -0.02, low ? 0.8 : 1.12), 0, y, z, f * Math.PI / 2);
}
// A mast at a kerb, `h` tall, with a band of orange and a ball on top.
function gryMast(s: Batch, z: number, h: number) {
  pavementObstacle(0, z, 0.2);
  gryPut(s, `mast${h}`, (b) => { b.tubeSeg(0, h / 2, 0, 0.13, h, GRY_WHITE, 5); b.tubeSeg(0, 2.6, 0, 0.17, 0.9, GRY_ORANGE, 5); gryLit(b, () => gryBead(b, 0, h + 0.2, 0, 0.26, 0.6, 0xffd070)); }, 0, CURB_H, z);
}

// ---- the landmark -------------------------------------------------------------------------------
// The lighthouse stands in the sea off the town's north-west corner, beside the road in, on a round stone pier
// among rocks. Its lantern is GRY_LAMP m up.
const GRY_LIGHT = { x: -690, z: -688 }, GRY_LAMP = 33;
const gryShaft = (u: number) => 2.9 + 2.3 * (1 - u) ** 2.2;   // (the tower's radius, u of the way up its 26 m)
function gryTower(b: Batch) {
  for (const [x, z, r, c] of [[-5, 5, 6.5, 0x6d6a64], [6, 3, 5.5, 0x7a766e], [1, -7, 6, 0x64625e], [-9, -3, 3.6, 0x7a766e], [10, -4, 3, 0x6d6a64], [4, 10, 2.8, 0x64625e]]) b.ico(x, -1.6, z, r, c, 0.5, x);
  b.cyl(0, 0.2, 0, 7, 4.2, 0x8f918c, 16); b.cyl(0, 2.4, 0, 7.4, 0.5, 0xb4b4ac, 16);
  for (let i = 0; i < 4; i++) b.box(0, 1.6 - i * 0.9, 7.5 + i * 0.8, 2.6, 0.9, 1.4, 0xa4a59f);   // (steps down to the water)
  for (let i = 0; i < 5; i++) {
    const r0 = gryShaft(i / 5), at = [0, 0.5, 1].map((k) => [gryShaft((i + k) / 5) / r0, k] as [number, number]);
    b.lathe(`gryShaft${i}`, at, 0, 2.6 + i * 5.2, 0, r0, 5.2, i % 2 ? 0xb8402c : GRY_WHITE, 20);
  }
  b.lathe("gryCorbel", [[0.68, 0], [0.8, 0.6], [1, 1]], 0, 28.2, 0, 4.3, 1.4, GRY_WHITE, 16); b.cyl(0, 29.8, 0, 4.5, 0.4, GRY_TAR, 16);
  for (let i = 0; i < 10; i++) b.box(Math.sin(i * 0.628) * 4.25, 30.6, Math.cos(i * 0.628) * 4.25, 0.14, 1.2, 0.14, GRY_TAR);
  b.tubeSeg(0, 31.15, 0, 4.3, 0.18, GRY_TAR, 16);
  b.cyl(0, 30.6, 0, 2.7, 1.3, GRY_WHITE, 12); b.cyl(0, GRY_LAMP, 0, 2.2, 3.6, 0xa8c8d0, 12);
  for (let i = 0; i < 6; i++) b.box(Math.sin(i * 1.047) * 2.3, GRY_LAMP, Math.cos(i * 1.047) * 2.3, 0.22, 3.6, 0.22, GRY_TAR);
  b.cyl(0, 34.9, 0, 2.9, 0.4, 0x8c3222, 16); b.lathe("gryDome", [[1, 0], [0.9, 0.4], [0.62, 0.78], [0.2, 0.98], [0, 1]], 0, 35.1, 0, 2.7, 2.3, 0xb8402c, 16);
  b.ico(0, 37.7, 0, 0.5, GRY_TAR); b.cyl(0, 38.8, 0, 0.09, 2, GRY_TAR, 4);
  b.box(0, 4.2, gryShaft(0.03) - 0.2, 1.9, 3.4, 0.8, GRY_WHITE); b.box(0, 4, gryShaft(0.03) + 0.2, 1.3, 2.6, 0.16, GRY_TAR);   // (the keeper's door)
  gryPanes(b, 0.8, 0x2c3a44);
}
// The windows up the tower, over the door and to either side of it in turn.
function gryPanes(b: Batch, w: number, c: number) {
  for (const [y, a] of [[10, 0], [10, 1.9], [15, -0.7], [15, -2.5], [20, 0.5], [20, 2.3], [25, -0.3], [25, -2.1]]) { const r = gryShaft((y - 2.6) / 26); b.box(Math.sin(a) * r, y, Math.cos(a) * r, w, 1.7 * w / 0.8, 0.5, c, a); }
}
// The pieces of the dressing script that a mover stands on, one kind at a time.
const gryOwn = (plan: CityPlan, k: string): Recipe[] => [...(plan.contents?.tiles.values() ?? [])].flat().filter((r) => r.k === k);

// ---- walls --------------------------------------------------------------------------------------
// A GryAt gives the point u m to the right and y m up on a wall and d m out of it. What lies behind the wall, such as its roof,
// has a d below 0.
type GryAt = (u: number, y: number, d: number) => GryP;
const gryAtWall = (x: number, z: number, a: number, r: number): GryAt => { const c = Math.cos(a), s = Math.sin(a); return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u]; };
// A flat convex face by its corners [u, y, d] in turn, whichever way round, that faces n. A face of four may carry a tile, `nu`
// across its first edge and `nv` up its second.
function gryPlate(s: Batch, P: GryAt, q: readonly GryP[], n: GryP, c: number, tile = -1, nu = 1, nv = 1) {
  const o = P(0, 0, 0), t = P(...n), f: GryP = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], w = q.map((p) => P(...p));
  if (tile < 0 || q.length !== 4) { s.aux.set(0, 0, tile); for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true); s.aux.set(0, 0, -1); return; }
  const [a, b, , e] = w, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
  const out = (u[1] * v[2] - u[2] * v[1]) * f[0] + (u[2] * v[0] - u[0] * v[2]) * f[1] + (u[0] * v[1] - u[1] * v[0]) * f[2] > 0;
  s.quad(...(out ? [w[0], w[1], w[2], w[3]] as const : [w[1], w[0], w[3], w[2]] as const), c, tile, nu, nv);
}
const GRY_OUT: GryP = [0, 0, 1];
const gryPanel = (s: Batch, P: GryAt, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) => { if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv); };
// A strip flat on a wall from one point to another, `t` m wide.
function gryStrip(s: Batch, P: GryAt, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}
// A round of n faces about (x, z): its outline as height, radius and the colour of the band above, with the band's tag.
function gryRound(s: Batch, n: number, x: number, z: number, T: readonly (readonly [y: number, r: number, c: number, tag?: number])[]) {
  const at = (i: number, r: number, y: number): GryP => [x + r * Math.cos((i + 0.5) / n * 2 * Math.PI), y, z + r * Math.sin((i + 0.5) / n * 2 * Math.PI)];
  for (let k = 0; k + 1 < T.length; k++) for (let i = 0; i < n; i++) {
    const [y0, r0, c, tag = -1] = T[k], [y1, r1] = T[k + 1], o = (i + 1) / n * 2 * Math.PI;
    if (r1 < 0.01) { s.aux.set(0, 0, tag); s.tri(...at(i + 1, r0, y0), ...at(i, r0, y0), ...at(i, r1, y1), c, [Math.cos(o), 1, Math.sin(o)], true); s.aux.set(0, 0, -1); }
    else s.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), c, tag);
  }
}

// ---- the signs' emblems --------------------------------------------------------------------------
// Each is up to five flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and
// 2 the board's own. A piece of six numbers is a strip from one point to another with its width, and one of nine is a face's
// four corners in turn.
const grySq = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, x0, y0, x1, y0, x1, y1, x0, y1];
const GRY_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a whale, spouting
  [[0, 0.02, 0.4, 0.2, 0.1, 0.66, 0.16, 0.5, 0.62], [0, 0.44, 0.3, 0.84, 0.66, 0.2], [0, 0.8, 0.58, 1, 0.84, 0.82, 0.8, 0.6, 0.98], [1, 0.22, 0.62, 0.4, 0.94, 0.22, 0.82, 0.04, 0.94], grySq(2, 0.16, 0.32, 0.24, 0.4)],
  // a lobster
  [[0, 0.5, 0.14, 0.5, 0.68, 0.24], [1, 0.24, 0.02, 0.76, 0.02, 0.62, 0.18, 0.38, 0.18], [0, 0.42, 0.5, 0.4, 0.68, 0.24, 0.98, 0.04, 0.62], [0, 0.58, 0.5, 0.6, 0.68, 0.76, 0.98, 0.96, 0.62], [1, 0.16, 0.34, 0.84, 0.34, 0.07]],
  // an anchor
  [[0, 0.5, 0.06, 0.5, 0.84, 0.12], [1, 0.24, 0.7, 0.76, 0.7, 0.1], [0, 0.06, 0.4, 0.52, 0.07, 0.13], [0, 0.94, 0.4, 0.48, 0.07, 0.13], [1, 0.5, 0.78, 0.62, 0.89, 0.5, 1, 0.38, 0.89]],
  // a cod
  [[0, 0.02, 0.46, 0.4, 0.2, 0.8, 0.48, 0.4, 0.78], [0, 0.72, 0.48, 0.98, 0.2, 0.89, 0.5, 0.98, 0.78], [1, 0.3, 0.7, 0.56, 0.67, 0.6, 0.86, 0.36, 0.93], [1, 0.3, 0.46, 0.7, 0.48, 0.06], grySq(2, 0.15, 0.47, 0.23, 0.56)],
  // a puffin
  [[0, 0.24, 0.12, 0.62, 0.12, 0.7, 0.52, 0.3, 0.66], [0, 0.32, 0.56, 0.62, 0.52, 0.64, 0.92, 0.36, 0.95], [1, 0.6, 0.6, 0.97, 0.7, 0.84, 0.86, 0.61, 0.9], [2, 0.46, 0.18, 0.6, 0.2, 0.64, 0.48, 0.5, 0.52], [1, 0.26, 0.05, 0.72, 0.05, 0.08]],
  // a knot
  [[0, 0.5, 0.1, 0.9, 0.5, 0.5, 0.9, 0.1, 0.5], [2, 0.5, 0.27, 0.73, 0.5, 0.5, 0.73, 0.27, 0.5], [1, 0.04, 0.16, 0.96, 0.84, 0.13], [0, 0.3, 0.7, 0.96, 0.2, 0.13], [0, 0.04, 0.84, 0.3, 0.66, 0.13]],
  // two harpoons, crossed
  [[1, 0.92, 0.04, 0.26, 0.74, 0.08], [1, 0.02, 0.98, 0.1, 0.62, 0.26, 0.74, 0.37, 0.88], [0, 0.08, 0.04, 0.74, 0.74, 0.08], [0, 0.98, 0.98, 0.9, 0.62, 0.74, 0.74, 0.63, 0.88]],
  // a ship's bell
  [[0, 0.22, 0.3, 0.78, 0.3, 0.66, 0.84, 0.34, 0.84], [0, 0.08, 0.17, 0.92, 0.17, 0.78, 0.32, 0.22, 0.32], [1, 0.27, 0.46, 0.73, 0.46, 0.08], [1, 0.5, 0.01, 0.6, 0.1, 0.5, 0.17, 0.4, 0.1], grySq(1, 0.43, 0.84, 0.57, 0.99)],
  // a sea boot
  [[0, 0.24, 0.14, 0.96, 0.14, 0.9, 0.36, 0.24, 0.46], grySq(0, 0.2, 0.4, 0.6, 0.86), grySq(1, 0.16, 0.8, 0.64, 0.98), grySq(1, 0.2, 0.03, 0.97, 0.14)],
  // a mug of ale
  [grySq(0, 0.16, 0.05, 0.64, 0.7), [1, 0.1, 0.66, 0.7, 0.66, 0.62, 0.94, 0.2, 0.94], [0, 0.62, 0.58, 0.9, 0.58, 0.1], [0, 0.88, 0.62, 0.88, 0.2, 0.1], [0, 0.62, 0.22, 0.9, 0.22, 0.1]],
  // a crab
  [[0, 0.27, 0.16, 0.73, 0.16, 0.94, 0.48, 0.06, 0.48], [0, 0.02, 0.44, 0.44, 0.66, 0.2, 0.7, 0.34, 0.98], [0, 0.98, 0.44, 0.56, 0.66, 0.8, 0.7, 0.66, 0.98], [1, 0, 0.26, 0.3, 0.06, 0.09], [1, 1, 0.26, 0.7, 0.06, 0.09]],
  // a lighthouse
  [[0, 0.32, 0.03, 0.68, 0.03, 0.59, 0.66, 0.41, 0.66], [1, 0.36, 0.26, 0.64, 0.26, 0.61, 0.44, 0.39, 0.44], grySq(1, 0.42, 0.67, 0.58, 0.83), [0, 0.33, 0.83, 0.67, 0.83, 0.53, 0.98, 0.47, 0.98], [1, 0.6, 0.72, 0.99, 0.64, 0.99, 0.9, 0.6, 0.78]],
];
const gryDim = (c: number) => ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 165;
const gryBoardOf = (v: number) => GRY_BOARDS[Math.floor(v / GRY_SIGNS) % GRY_BOARDS.length];
const gryPaints = (c: number) => c === 0xe8702c ? [0xfff4e0, 0x2c3a44, c] : gryDim(c) ? [0xf4ecd8, 0xffb84a, c] : [0x2c4656, 0xb0442e, c];
// An emblem on a wall, `h` m square about (u, y).
function gryEmblem(s: Batch, P: GryAt, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  GRY_EMBLEMS[k].forEach((e, n) => {
    const X = (i: number) => u + (e[i] - 0.5) * h, Y = (i: number) => y + (e[i] - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length > 6) gryPlate(s, P, [1, 3, 5, 7].map((i) => [X(i), Y(i + 1), o] as const), GRY_OUT, c, GRY_GLOW);
    else gryStrip(s, P, X(1), Y(2), X(3), Y(4), e[5] * h, o, c, GRY_GLOW);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) ---------------------------------------------
// The pieces of a gryFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out. A piece's
// number `v` picks its emblem, its board's colour and its shape.
type GryHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
const GRY_ROPE = 0xb09a70, GRY_DRIFT = 0xb4b0a2;
const gryShape = (v: number) => Math.floor(v / 5) % 3;
// A wall sign. Two in three are a driftwood board with raked ends, hung on two ropes, with an emblem in its middle and strips
// for its words. The third is a painted oar with its emblem on the blade.
const gryNameboard: GryHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: GryAt = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = gryBoardOf(v), paints = gryPaints(c), ym = (y0 + y1) / 2, k = v % GRY_SIGNS;
  if (gryShape(v) === 2) {
    const f = v % 2 ? 1 : -1, tip = f > 0 ? e : a, L = (e - a) * 0.44, U = (t: number) => tip - f * t, q = h * 0.13;
    const blade = (g: number, d: number): GryP[] => [[U(g), ym - h * 0.36 + g, d], [U(L * 0.72), y0 + g, d], [U(L - g), ym - q, d], [U(L - g), ym + q, d], [U(L * 0.72), y1 - g, d], [U(g), ym + h * 0.36 - g, d]];
    gryPlate(s, P, [[U(L * 0.9), ym - q, 0.0613], [U(e - a), ym - q, 0.0613], [U(e - a), ym + q, 0.0613], [U(L * 0.9), ym + q, 0.0613]], GRY_OUT, GRY_DRIFT, GRY_GLOW);
    gryPlate(s, P, blade(0, 0.0767), GRY_OUT, 0xf0ece0, GRY_GLOW); gryPlate(s, P, blade(0.05, 0.0923), GRY_OUT, c, GRY_GLOW);
    const fine = s.mark();
    gryPlate(s, P, [[U(0), y1 - h * 0.14, 0.0767], [U(L * 0.72), y1, 0.0767], [U(L * 0.72), y1, 0], [U(0), y1 - h * 0.14, 0]], [0, 1, 0], GRY_DRIFT);
    gryPlate(s, P, [[U(L), ym + q, 0.0613], [U(e - a), ym + q, 0.0613], [U(e - a), ym + q, 0], [U(L), ym + q, 0]], [0, 1, 0], GRY_DRIFT); gryPlate(s, P, [[U(L), ym - q, 0.0613], [U(e - a), ym - q, 0.0613], [U(e - a), ym - q, 0], [U(L), ym - q, 0]], [0, -1, 0], shade(GRY_DRIFT, 0.7));
    gryEmblem(s, P, U(L * 0.52), ym, h * 0.74, 0.1053, k, paints);
    // The grip, the leather and two turns of rope along the loom.
    for (const [t, g, col] of [[0.5, 0.05, GRY_ROPE], [0.62, 0.05, GRY_ROPE], [0.72, 0.1, c], [0.97, 0.03, c]] as const) { const m = U((e - a) * t), r = (e - a) * g / 2; gryPanel(s, P, m - r, m + r, ym - q - 0.02, ym + q + 0.02, 0.0787, col, GRY_GLOW); }
    s.fineFrom(fine); return;
  }
  const m = (a + e) / 2, r = h * (0.1 + v % 3 * 0.06), face = (g: number, d: number): GryP[] => [[a + g + r, y0 + g, d], [e - g, y0 + g, d], [e - g * 0.6, ym, d], [e - g - r, y1 - g, d], [a + g, y1 - g, d], [a + g * 0.6 + r * 0.3, ym, d]];
  gryPlate(s, P, face(0, 0.0767), GRY_OUT, GRY_DRIFT); gryPlate(s, P, face(0.06, 0.0923), GRY_OUT, c, GRY_GLOW);
  const fine = s.mark();
  gryPlate(s, P, [[a, y1, 0.0767], [e - r, y1, 0.0767], [e - r, y1, 0], [a, y1, 0]], [0, 1, 0], GRY_DRIFT); gryPlate(s, P, [[a + r, y0, 0.0767], [e, y0, 0.0767], [e, y0, 0], [a + r, y0, 0]], [0, -1, 0], shade(GRY_DRIFT, 0.7));
  gryEmblem(s, P, m, ym, h * 0.8, 0.1053, k, paints);
  for (const [p, g] of [[a + h * 0.62, m - h * 0.54], [m + h * 0.54, e - h * 0.62]]) if (g - p > 0.3) { gryPanel(s, P, p, g, ym - h * 0.03, ym + h * 0.17, 0.1053, paints[0], GRY_GLOW); const l = (g - p) * 0.3; gryPanel(s, P, (p + g) / 2 - l, (p + g) / 2 + l, ym - h * 0.25, ym - h * 0.14, 0.1053, paints[1], GRY_GLOW); }
  for (const u of [a + h * 0.36, e - h * 0.36]) gryPanel(s, P, u - 0.035, u + 0.035, y0 - 0.02, y1 + 0.02, 0.1013, GRY_ROPE);   // the ropes round its ends
  s.fineFrom(fine);
};
// The hanging signs' boards by their height, `u` out from the wall: a fish, a round and a whale's tail. Each is one or more
// convex parts, `edge` its outline, and `y` and `k` its emblem's middle and size.
const GRY_HANGERS: readonly { parts: readonly (readonly (readonly [number, number])[])[]; edge: readonly (readonly [number, number])[]; y: number; k: number }[] = [
  { parts: [[[-0.5, 0.5], [-0.26, 0.12], [0.08, 0.08], [0.32, 0.42], [0.32, 0.6], [0.08, 0.92], [-0.26, 0.88]], [[0.28, 0.51], [0.5, 0.1], [0.43, 0.51], [0.5, 0.92]]], edge: [[-0.5, 0.5], [-0.26, 0.12], [0.08, 0.08], [0.3, 0.42], [0.5, 0.1], [0.43, 0.51], [0.5, 0.92], [0.3, 0.6], [0.08, 0.92], [-0.26, 0.88]], y: 0.5, k: 0.52 },
  { parts: [[[-0.2, 0], [0.2, 0], [0.48, 0.28], [0.48, 0.72], [0.2, 1], [-0.2, 1], [-0.48, 0.72], [-0.48, 0.28]]], edge: [[-0.2, 0], [0.2, 0], [0.48, 0.28], [0.48, 0.72], [0.2, 1], [-0.2, 1], [-0.48, 0.72], [-0.48, 0.28]], y: 0.5, k: 0.66 },
  { parts: [[[-0.24, 0], [0.24, 0], [0.36, 0.66], [0, 0.78], [-0.36, 0.66]], [[0, 0.78], [0.36, 0.64], [0.5, 1], [0.2, 0.97]], [[0, 0.78], [-0.36, 0.64], [-0.5, 1], [-0.2, 0.97]]], edge: [[-0.24, 0], [0.24, 0], [0.36, 0.66], [0.5, 1], [0.2, 0.97], [0, 0.78], [-0.2, 0.97], [-0.5, 1], [-0.36, 0.66]], y: 0.37, k: 0.54 },
];
// A hanging sign: its board hangs across the pavement under an arm wound with rope, its emblem on both sides.
const gryHanging: GryHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = gryBoardOf(v), paints = gryPaints(c), H = GRY_HANGERS[gryShape(v)], zm = -o - 0.18 - h * 0.5, y = y1 + 0.03, t = 0.035, side = (k: number): GryAt => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) for (const q of H.parts) gryPlate(s, side(k), q.map(([p, r]) => [k * p * h, y0 + r * h, 0] as const), GRY_OUT, c, GRY_GLOW);
  // (Its edges, but for those along its top, which the arm hides.)
  const fine = s.mark(), rim = GRY_DRIFT;
  H.edge.forEach(([p, q], i) => { const [g, f] = H.edge[(i + 1) % H.edge.length]; if (g < p - 0.12 && q > 0.5 && f > 0.5) return; gryPlate(s, (u, r, d) => [x + d, y0 + r * h, zm - u * h], [[p, q, t], [g, f, t], [g, f, -t], [p, q, -t]], [f - q, p - g, 0], rim); });
  for (const k of [-1, 1]) gryEmblem(s, side(k), H.parts.length === 2 ? -k * h * 0.09 : 0, y0 + H.y * h, h * H.k, 0.012, v % GRY_SIGNS, paints);
  // The arm, with rope wound round its middle.
  const z = (zm - h * 0.5 - o) / 2, len = h * 0.5 - o - zm; s.boxFaces(39, x, y, z, 0.07, 0.07, len, GRY_TAR);
  s.boxFaces(3, x, y, zm, 0.095, 0.1, h * 0.44, GRY_ROPE);
  s.fineFrom(fine);
};
// A ship's lantern by a door: an amber glass in a tarred cap and foot under a bracket.
const gryDoorLamp: GryHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.21, fine = s.mark();
  s.boxFaces(35, x, y0 + 0.16, -o - 0.015, 0.12, 0.46, 0.03, GRY_TAR); s.boxFaces(15, x, y0 + 0.36, (z - o) / 2, 0.045, 0.045, -z - o, GRY_TAR);
  gryRound(s, 6, x, z, [[y0 - 0.2, 0.08, GRY_TAR], [y0 - 0.14, 0.14, 0xffb04a, GRY_GLOW], [y0 + 0.16, 0.12, GRY_TAR]]);
  gryRound(s, 6, x, z, [[y0 + 0.15, 0.18, GRY_TAR], [y0 + 0.32, 0, GRY_TAR]]);
  s.fineFrom(fine);
};
const GRY_HUNG: readonly (GryHung | null)[] = [null, gryNameboard, gryHanging, gryDoorLamp];

// ---- the works, docks and warehouses -----------------------------------------------------------------
// The skins a wall may have: boards with sash windows, boards with pairs of them, battens under a strip of high windows, battens under louvres, and plain
// shingle. Each is a tile, and the metres that one of it covers across and up.
type GrySkin = readonly [tile: number, across: number, up: number];
const GRY_LAPPED: GrySkin = [FACADE.SIDING, 3.7, 3.6], GRY_PAIRED: GrySkin = [FACADE.SIDING + 3 * FACADE_KINDS, 4.6, 3.6], GRY_STRIPLIT: GrySkin = [FACADE.INDUSTRIAL + 3 * FACADE_KINDS, 4, 4], GRY_VENTED: GrySkin = [FACADE.INDUSTRIAL + FACADE_KINDS, 4.4, 4.2], GRY_SHINGLED: GrySkin = [FACADE.VICT_PLAIN + FACADE_KINDS, 2.7, 2.7];
const gryClad = (s: Batch, P: GryAt, u0: number, u1: number, y0: number, y1: number, d: number, c: number, [tile, w, h]: GrySkin) => gryPanel(s, P, u0, u1, y0, y1, d, c, tile, Math.max(1, Math.round((u1 - u0) / w)), Math.max(1, Math.round((y1 - y0) / h)));
// How a building is dressed: its walls and their skin, the shingle band under its eaves, its roof, and its loft doors.
interface GryCoat { wall: number; skin: GrySkin; band: number; roof: number; door: number }
const GRY_COATS: readonly GryCoat[] = [
  { wall: 0xa9aaa2, skin: GRY_LAPPED, band: 0x868f8e, roof: 0x59636a, door: GRY_RED },
  { wall: 0xa0483a, skin: GRY_STRIPLIT, band: 0xb0b0a6, roof: 0x5f676a, door: GRY_WHITE },
  { wall: 0x8c9694, skin: GRY_PAIRED, band: 0x5f848e, roof: 0x7d8582, door: 0x3f6f80 },
  { wall: 0xc4c1b4, skin: GRY_VENTED, band: 0x98a09c, roof: 0x8a4a3e, door: GRY_RED },
  { wall: 0x5f848e, skin: GRY_LAPPED, band: 0xa9aaa2, roof: 0x4c565a, door: GRY_WHITE },
  { wall: 0x767f80, skin: GRY_VENTED, band: 0xa0483a, roof: 0x525a5e, door: 0xc8602c },
  { wall: 0xb0a48e, skin: GRY_STRIPLIT, band: 0x7c8a8a, roof: 0x66747a, door: 0x3f6f80 },
];
const GRY_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];   // (facade.ts facadeBox's order of sides)
// A side of the trim's walls: its frame, half its length and how far the walls go back from it.
function grySide(t: Trim, k: number): [GryAt, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [gryAtWall(x, z, GRY_ANG[k], a), b, a * 2] : [gryAtWall(x, z, GRY_ANG[k], b), a, b * 2];
}
// Where a building stands in the town, as one number: its block's place, and which of the block's four quarters it is in. No two
// blocks side by side have numbers that agree modulo 5, 6 or 7, so neither do their roofs or their coats.
const gryPlaceOf = (r: Recipe, t: Trim) => { const at = r.at ?? [0, 0, 0], q = (v: number) => Math.round(v / 60); return q(at[0]) * 2 + q(at[1]) * 3 + ((t.x0 + t.x1) / 2 > 34 ? 4 : 0) + ((t.z0 + t.z1) / 2 > 38 ? 1 : 0) + 7000; };
const gryCm = (t: Trim): Trim => { const c = (v: number) => Math.round(v * 100) / 100; return { ...t, x0: c(t.x0), z0: c(t.z0), x1: c(t.x1), z1: c(t.z1) }; };   // (what a contents file keeps)

// A roof over an outline, points of [how far back or along, height] in turn. Its ridge runs along the wall from u0 to u1, or
// with `back` from the wall back, the outline then lying along the wall. Its two ends are closed in `c`.
function gryLid(s: Batch, P: GryAt, L: readonly (readonly [number, number])[], a: number, b: number, c: number, roof: number, back = false, tile = GRY_SHINGLED[0]) {
  const at = (x: number, y: number, e: number): GryP => back ? [x, y, -e] : [e, y, -x], N = (x: number, y: number): GryP => back ? [x, y, 0] : [0, y, -x];
  for (let i = 0; i + 1 < L.length; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], l = Math.hypot(x1 - x0, y1 - y0);
    gryPlate(s, P, [at(x0, y0, a), at(x0, y0, b), at(x1, y1, b), at(x1, y1, a)], N(y0 - y1, x1 - x0), i < L.length / 2 - 0.5 ? roof : shade(roof, 1.1), tile, Math.max(1, Math.round((b - a) / 3.4)), l / 3.4);
  }
  for (const [e, k] of [[a, -1], [b, 1]]) gryPlate(s, P, L.map(([x, y]) => at(x, y, e)), back ? [0, 0, -k] : [k, 0, 0], c);
}
// A boat's section turned over, from x0 to x1 across and `h` m tall.
const gryKeel = (x0: number, x1: number, y: number, h: number): [number, number][] => [-1, -0.9, -0.56, 0, 0.56, 0.9, 1].map((u, i) => [(x0 + x1) / 2 + u * (x1 - x0) / 2, y + h * [0, 0.42, 0.8, 1, 0.8, 0.42, 0][i]]);
// A tall wooden vent, `w` m square and `h` m up to its cap, whose sides are louvred. Its middle is v m back from the wall.
function gryVent(s: Batch, P: GryAt, u: number, v: number, y: number, w: number, h: number, c: number, cap: number) {
  const r = w / 2, S: [number, number][] = [[-r, r], [r, r], [r, -r], [-r, -r]], N: GryP[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  S.forEach(([a, d], i) => {
    const [b, e] = S[(i + 1) % 4], k = 1.3;
    gryPlate(s, P, [[u + a, y, d - v], [u + b, y, e - v], [u + b, y + h, e - v], [u + a, y + h, d - v]], N[i], i % 2 ? shade(c, 0.86) : c, FACADE.INDUSTRIAL, w / 3, 0.7);
    gryPlate(s, P, [[u + a * k, y + h - 0.02, d * k - v], [u + b * k, y + h - 0.02, e * k - v], [u, y + h + w * 0.62, -v]], [N[i][0], 0.6, N[i][2]], cap);
  });
  const fine = s.mark(); for (const k of [0.5, 0.66, 0.82]) gryPanel(s, P, u - r * 0.8, u + r * 0.8, y + h * k, y + h * (k + 0.08), r + 0.02 - v, GRY_TAR); s.fineFrom(fine);
}
// A loft's door in a gable, its frame and a hoist's beam over it.
function gryLoftDoor(s: Batch, P: GryAt, u: number, y: number, w: number, h: number, d: number, c: number) {
  const fine = s.mark(); gryPanel(s, P, u - w / 2 - 0.16, u + w / 2 + 0.16, y - 0.12, y + h + 0.16, d, c === GRY_WHITE ? GRY_TAR : GRY_WHITE); gryPanel(s, P, u - w / 2, u + w / 2, y, y + h, d + 0.02, c);
  gryStrip(s, P, u - w / 2 + 0.1, y + 0.1, u + w / 2 - 0.1, y + h - 0.1, 0.12, d + 0.04, shade(c, c === GRY_WHITE ? 0.75 : 1.35)); s.fineFrom(fine);
}
// A string of floats under the eaves, lit after dark.
function gryHangFloats(s: Batch, P: GryAt, u0: number, u1: number, y: number, d: number, v: number) {
  const fine = s.mark(), n = 4, at = (i: number) => y - 0.9 * Math.sin(Math.PI * (i + 0.5) / n) - 0.1;
  for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + 0.5) / n, q = at(i), c = [GRY_ORANGE, 0xfff0d0, GRY_GLASS[1], GRY_ORANGE, GRY_GLASS[2]][(i + v) % 5]; gryPlate(s, P, [[u - 0.24, q - 0.3, d], [u, q - 0.62, d], [u + 0.24, q - 0.3, d], [u, q + 0.02, d]], GRY_OUT, c, GRY_GLOW); if (i + 1 < n) gryStrip(s, P, u, q, u + (u1 - u0) / n, at(i + 1), 0.06, d - 0.02, GRY_ROPE); }
  s.fineFrom(fine);
}
// A roof from the height y over walls D m deep, from u0 to u1: 0 a gable under a louvred monitor, 1 gables side by side with loft
// doors, 2 a gable with a row of tall vents, 3 an upturned hull, 4 a shed roof over a strip of high windows, and 5 a gable with a
// cross gable and a lit lookout.
const GRY_ROOFS = 6;
function gryRoof(s: Batch, P: GryAt, kind: number, u0: number, u1: number, D: number, y: number, K: GryCoat, v: number) {
  const W = u1 - u0, m = (u0 + u1) / 2, o = 0.42, rise = Math.min(4.4, D * 0.3), gable: [number, number][] = [[-o, y], [D / 2, y + rise], [D + o, y]], flip = v % 2 ? 1 : -1;
  // The board and the underside of the eaves, before and behind.
  if (kind !== 1) for (const [d, k] of [[o, 1], [-D - o, -1]]) { if (kind === 4 && k > 0) continue; gryPlate(s, P, [[u0, y - 0.24, d], [u1, y - 0.24, d], [u1, y, d], [u0, y, d]], [0, 0, k], GRY_WHITE); gryPlate(s, P, [[u0, y - 0.24, d], [u1, y - 0.24, d], [u1, y - 0.24, d - k * o], [u0, y - 0.24, d - k * o]], [0, -1, 0], 0x7a7f7c); }
  const rakes = (L: readonly (readonly [number, number])[]) => { const f = s.mark(); for (const [u, k] of [[u0, -1], [u1, 1]]) for (let i = 0; i + 1 < L.length; i++) gryPlate(s, P, [[u + k * 0.03, L[i][1] - 0.36, -L[i][0]], [u + k * 0.03, L[i + 1][1] - 0.36, -L[i + 1][0]], [u + k * 0.03, L[i + 1][1], -L[i + 1][0]], [u + k * 0.03, L[i][1], -L[i][0]]], [k, 0, 0], GRY_WHITE); s.fineFrom(f); };
  if (kind === 0) {
    gryLid(s, P, gable, u0, u1, K.wall, K.roof); rakes(gable);
    const a = m - W * 0.3, b = m + W * 0.3, r = Math.min(1.5, D * 0.13), y0 = y + rise - r * rise / (D / 2) - 0.1, y1 = y + rise + 1.05;
    for (const k of [1, -1]) gryPlate(s, P, [[a, y0, k * r - D / 2], [b, y0, k * r - D / 2], [b, y1, k * r - D / 2], [a, y1, k * r - D / 2]], [0, 0, k], GRY_WHITE);
    for (const [u, k] of [[a, -1], [b, 1]]) gryPlate(s, P, [[u, y0, r - D / 2], [u, y0, -r - D / 2], [u, y1, -r - D / 2], [u, y1, r - D / 2]], [k, 0, 0], GRY_WHITE);
    for (const k of [0, 1]) gryPanel(s, (u, q, d) => P(u, q, d + r - D / 2), a + 0.3, b - 0.3, y1 - 0.52 - k * 0.42, y1 - 0.26 - k * 0.42, 0.02, 0x46545a);
    gryLid(s, P, [[D / 2 - r - 0.35, y1 - 0.05], [D / 2, y1 + r * 0.62], [D / 2 + r + 0.35, y1 - 0.05]], a - 0.25, b + 0.25, GRY_WHITE, K.roof);
  } else if (kind === 1) {
    const n = Math.max(1, Math.min(3, Math.round(W / 10))), p = W / n, g = Math.min(4.6, p * 0.4);
    for (let i = 0; i < n; i++) {
      const a = u0 + i * p, h = y + g * (n === 3 && i === 1 ? 1.2 : 1), q = a + p / 2; gryLid(s, P, [[a, y], [q, h], [a + p, y]], -0.2, D + 0.2, K.wall, K.roof, true);
      gryLoftDoor(s, P, q, y + 0.1, 1.5, Math.min(2, g * 0.46), 0.23, K.door);
      const f = s.mark(); for (const k of [-1, 1]) gryStrip(s, P, q + k * (p / 2 - 0.03), y - 0.06, q, h - 0.06, 0.34, 0.23 + (k + 1) * 0.006, GRY_WHITE); s.fineFrom(f);
    }
  } else if (kind === 2) {
    gryLid(s, P, gable, u0, u1, K.wall, K.roof); rakes(gable);
    const n = Math.max(1, Math.min(3, Math.round(W / 9))); for (let i = 0; i < n; i++) gryVent(s, P, u0 + W * (i + 0.5) / n, D / 2, y + rise - 0.6, 1.7, 2.7, i % 2 ? GRY_WHITE : K.band, K.door);
  } else if (kind === 3) {
    const L = gryKeel(-o, D + o, y, Math.min(5.4, D * 0.36)); gryLid(s, P, L, u0, u1, K.band, K.roof, false, -1);
    // The keel along its top, and a rubbing strip down each side.
    const t = L[3][1]; gryPlate(s, P, [[u0 - 0.4, t - 0.2, 0.14 - D / 2], [u1 + 0.4, t - 0.2, 0.14 - D / 2], [u1 + 0.4, t + 0.34, 0.14 - D / 2], [u0 - 0.4, t + 0.34, 0.14 - D / 2]], [0, 0, 1], K.door); gryPlate(s, P, [[u0 - 0.4, t - 0.2, -0.14 - D / 2], [u1 + 0.4, t - 0.2, -0.14 - D / 2], [u1 + 0.4, t + 0.34, -0.14 - D / 2], [u0 - 0.4, t + 0.34, -0.14 - D / 2]], [0, 0, -1], K.door);
    const f = s.mark(), [[x0, a], [x1, b]] = [L[1], L[2]]; for (const k of [0, 1]) { const w = k ? D - x0 : x0, e = k ? D - x1 : x1, i = k ? 1 : -1, q = [0.08, 0.2]; gryPlate(s, P, q.flatMap((j, z): GryP[] => { const V = -(w + (e - w) * j) - i * 0.05, Y = a + (b - a) * j + 0.03; return z ? [[u1, Y, V], [u0, Y, V]] : [[u0, Y, V], [u1, Y, V]]; }), [0, 1, -i], GRY_WHITE); }
    for (const [u, k] of [[u0, -1], [u1, 1]]) { const c = L[3][1] - 2.2; gryPlate(s, P, [0, 1, 2, 3, 4, 5].map((i) => [u + k * 0.04, c + 0.8 * Math.sin(i * Math.PI / 3), 0.8 * Math.cos(i * Math.PI / 3) - D / 2] as const), [k, 0, 0], 0xffd890, GRY_GLOW); }
    s.fineFrom(f);
  } else if (kind === 4) {
    const h = Math.min(4, D * 0.27), t = y + h; gryPanel(s, P, u0, u1, y, y + 1, 0.1, K.band, GRY_SHINGLED[0], W / 2.7, 0.37); gryPanel(s, P, u0, u1, y + 1, t, 0.1, K.wall, FACADE.INDUSTRIAL + 3 * FACADE_KINDS, Math.round(W / 4), 1);
    gryPlate(s, P, [[u0, t + 0.14, 0.8], [u1, t + 0.14, 0.8], [u1, y, -D - o], [u0, y, -D - o]], [0, 1, -0.3], K.roof, GRY_SHINGLED[0], Math.round(W / 3.4), D / 3.4);
    for (const [u, k] of [[u0, -1], [u1, 1]]) gryPlate(s, P, [[u, y, 0.1], [u, t, 0.1], [u, y, -D - o]], [k, 0, 0], K.wall);
    gryPlate(s, P, [[u0, t - 0.1, 0.8], [u1, t - 0.1, 0.8], [u1, t + 0.14, 0.8], [u0, t + 0.14, 0.8]], [0, 0, 1], GRY_WHITE); gryPlate(s, P, [[u0, t - 0.1, 0.8], [u1, t - 0.1, 0.8], [u1, t - 0.1, 0.1], [u0, t - 0.1, 0.1]], [0, -1, 0], 0x7a7f7c);
    const f = s.mark(); for (const [u, k] of [[u0, -1], [u1, 1]]) gryPlate(s, P, [[u + k * 0.03, t - 0.24, 0.8], [u + k * 0.03, t + 0.14, 0.8], [u + k * 0.03, y, -D - o], [u + k * 0.03, y - 0.36, -D - o]], [k, 0, 0], GRY_WHITE); s.fineFrom(f);
    gryVent(s, P, m + flip * W * 0.25, D * 0.62, y + h * 0.3, 1.4, 2.4, GRY_WHITE, K.door);
  } else {
    gryLid(s, P, gable, u0, u1, K.wall, K.roof); rakes(gable);
    const q = Math.min(3.9, W * 0.2), g = rise * 0.92, e = m - flip * W * 0.14, back = D / 2 * 0.92; gryLid(s, P, [[e - q, y - 0.1], [e - q, y + 0.7], [e, y + g], [e + q, y + 0.7], [e + q, y - 0.1]].slice(1, 4) as [number, number][], -o - 0.12, back, K.band, K.roof, true);
    gryPanel(s, P, e - q, e + q, y - 0.3, y + 0.7, o + 0.12, K.band); gryLoftDoor(s, P, e, y - 0.1, 1.7, 2, o + 0.14, K.door);
    // The lookout: a lamp room on a boarded foot, astride the ridge.
    const u = m + flip * W * 0.27, w = 1.2, y0 = y + rise - 0.7, C = P(u, 0, -D / 2); gryRound(s, 6, C[0], C[2], [[y0, w, GRY_WHITE], [y0 + 1.7, w, GRY_TAR], [y0 + 1.72, w * 0.8, 0xffc060, GRY_GLOW], [y0 + 2.9, w * 0.8, K.door]]); gryRound(s, 6, C[0], C[2], [[y0 + 2.88, w * 1.08, K.door], [y0 + 3.8, 0, K.door]]);
  }
}
// A false front over a flat roof that has something on it: 0 three gables, 1 a keel's curve and 2 one stepped gable. It stands on
// the band round the walls' top, at y.
function gryFalse(s: Batch, P: GryAt, kind: number, hw: number, y: number, K: GryCoat) {
  const face = (L: [number, number][], c: number, rakes = true) => {
    gryPlate(s, P, L.map(([u, q]) => [u, q, 0.16]), GRY_OUT, c); gryPlate(s, P, L.map(([u, q]) => [u, q, -0.06]), [0, 0, -1], shade(c, 0.8));
    for (let i = 0; i + 1 < L.length; i++) { const [[a, p], [b, q]] = [L[i], L[i + 1]]; gryPlate(s, P, [[a, p, 0.24], [b, q, 0.24], [b, q, -0.1], [a, p, -0.1]], [p - q, b - a, 0], GRY_WHITE); }
    if (!rakes) return;
    const f = s.mark(); for (let i = 0; i + 1 < L.length; i++) { const [[a, p], [b, q]] = [L[i], L[i + 1]]; gryPlate(s, P, [[a, p - 0.26, 0.24], [b, q - 0.26, 0.24], [b, q, 0.24], [a, p, 0.24]], GRY_OUT, GRY_WHITE); } s.fineFrom(f);
  };
  if (kind === 0) { const q = hw / 3; for (const i of [-1, 0, 1]) { const h = i ? 2.8 : 3.9, u = i * q * 2; face([[u - q, y], [u, y + h], [u + q, y]], i ? K.wall : K.band); } gryLoftDoor(s, P, 0, y + 0.05, 1.3, 1.5, 0.18, K.door); }
  else if (kind === 1) { const q = Math.min(hw * 0.66, 9); face(gryKeel(-q, q, y, Math.min(3.8, q * 0.5)), K.band, false); gryPlate(s, P, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0.85 * Math.cos(i * Math.PI / 4), y + 1.5 + 0.85 * Math.sin(i * Math.PI / 4), 0.18] as const), GRY_OUT, 0xffd890, GRY_GLOW); gryPanel(s, P, -0.85, 0.85, y + 1.44, y + 1.56, 0.2, K.door); gryPanel(s, P, -0.06, 0.06, y + 0.65, y + 2.35, 0.215, K.door); }
  else { const q = Math.min(hw * 0.5, 6.5); face([[-q, y], [-q, y + 0.9], [0, y + 3.4], [q, y + 0.9], [q, y]], K.wall); gryLoftDoor(s, P, 0, y + 0.2, 1.6, 1.8, 0.18, K.door); }
}
// White boards up a wall's two corners.
const gryCorners = (s: Batch, P: GryAt, hw: number, y0: number, y1: number, d: number, c = GRY_WHITE) => { const f = s.mark(); for (const k of [-1, 1]) gryPanel(s, P, k * (hw - 0.17) - 0.21, k * (hw - 0.17) + 0.21, y0, y1, d, c); s.fineFrom(f); };
// A dock's building over its doors, and its back, which is a front on the next street. A shallow dock's is left as it is, since a
// shop stands before it. One that has a saw-toothed roof, an office or tanks on top keeps it, behind a false front.
function gryDockTrim(s: Batch, r: Recipe, t: Trim) {
  if (!(r.L as DockLayout).deep || t.front < 0) return;
  const i = gryPlaceOf(r, t), v = Math.floor(hash2(i, Math.round(t.x0) + Math.round((r.at?.[0] ?? 0) / 60) * 100, 0x5c, 0x6a7) * 60), K = GRY_COATS[(i * 3 + Math.floor(i / 6)) % 7], y1 = t.top, o = 0.08, up = t.high - y1, saw = up > 1.62 && up < 1.75, tall = saw || up > 2.5, kind = i % GRY_ROOFS, yb = y1 + (tall ? 0.7 : 0.95), ys = y1 - (y1 > 11 ? 1.9 : 0.75);
  for (let k = 0; k < 4; k++) {
    const [P, hw] = grySide(t, k), front = k === t.front, y0 = front ? 6.02 : CURB_H + 0.01;
    // (The front begins 6 m up, over the doors, their lamps and their canopy, and its middle is the name's: facilities.ts dockSign.)
    if (front) { for (const [a, b] of [[-hw - o, -5.4], [5.4, hw + o]]) gryClad(s, P, a, b, y0, ys, o, K.wall, K.skin); gryClad(s, P, -5.4, 5.4, y0, ys, o, K.wall, GRY_SHINGLED); }
    else gryClad(s, P, -hw - o, hw + o, y0, ys, o, K.wall, K.skin);
    gryClad(s, P, -hw - 0.13, hw + 0.13, ys, yb, 0.13, K.band, GRY_SHINGLED); if ((k - t.front) % 2 === 0) gryCorners(s, P, hw, y0, ys, o + 0.03);
  }
  const [P, hw, D] = grySide(t, t.front), [B, bw] = grySide(t, (t.front + 2) % 4);
  if (tall) { gryFalse(s, P, kind % 3, hw, yb - 0.02, K); if (kind % 3) gryFalse(s, B, kind % 3, bw, yb - 0.02, K); } else gryRoof(s, P, kind, -hw - 0.15, hw + 0.15, D, yb, K, v);
  if (!tall && kind !== 1 && kind !== 5 && v % 3 === 0) { const k = v % 2 ? 1 : -1, a = k > 0 ? 6.4 : -hw + 1.2; gryHangFloats(s, P, a, a + 5, ys - 0.15, o + 0.06, v); }
}
// A grid block's warehouse: its walls over the dock doors' height, and along the middle of its roof, over its vents, 0 a louvred
// monitor, 1 a row of tall vents, 2 an upturned hull, 3 a monitor with lit windows, or 4 vents behind a false front.
function gryWarehouseTrim(s: Batch, r: Recipe, t: Trim) {
  const i = gryPlaceOf(r, t), v = Math.floor(hash2(i, Math.round(t.x1), 0x5d, 0x6a7) * 60), K = GRY_COATS[(i * 3 + 2) % 7], y1 = t.top, o = 0.05, kind = i % 5, y0 = CURB_H + 5.24, ys = y1 - 0.9;
  for (let k = 0; k < 4; k++) {
    const [P, hw] = grySide(t, k); gryClad(s, P, -hw - 0.13, hw + 0.13, ys, y1 + 0.7, 0.13, K.band, GRY_SHINGLED);
    if (r.ghost === k) continue;   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    gryClad(s, P, -hw - o, hw + o, y0, ys, o, K.wall, K.skin); gryCorners(s, P, hw, y0, ys, o + 0.03);
  }
  // (Side 1's u runs from the end at z1 to the one at z0, where the tanks are.)
  const [P, hw, W] = grySide(t, 1), end = r.extra === "tanks" ? 6.6 : 1.2, a = -hw + 1.2, b = hw - end, y = y1 + 0.06, at = (w: number): GryAt => (u, q, d) => P(u, q, d - W / 2 + w);
  if (kind === 1 || kind === 4) {
    // (Each stands over one of the stock vents, 6 m apart: at most four, so that a long roof has every other one dressed.)
    const l: number[] = []; for (let u = hw - 3; u > 2 - hw; u -= 6) if (u < b) l.push(u);
    const step = Math.ceil(l.length / (kind === 4 ? 2 : 4)); l.filter((_, j) => j % step === 0).forEach((u, j) => gryVent(s, P, u, W / 2, y, 1.6, 2.4, j % 2 ? K.band : GRY_WHITE, K.door));
    if (kind === 4) { const [Q, qw] = grySide(t, r.yardSide as number); gryFalse(s, Q, v % 3, qw, y1 + 0.68, K); }
    return;
  }
  if (kind === 2) { gryRoofHull(s, at(3), a, b, y, K); return; }
  const w = kind === 0 ? 1.7 : 2.6, h = kind === 0 ? 2.1 : 1.9, Q = at(w);
  for (const k of [1, -1]) {
    const d = k > 0 ? 0 : -2 * w; if (kind === 0) gryPlate(s, Q, [[a, y, d], [b, y, d], [b, y + h, d], [a, y + h, d]], [0, 0, k], GRY_WHITE); else gryPlate(s, Q, [[a, y - 1.9, d], [b, y - 1.9, d], [b, y + h, d], [a, y + h, d]], [0, 0, k], K.wall, FACADE.INDUSTRIAL + 3 * FACADE_KINDS, Math.max(1, Math.round((b - a) / 4)), 1);
    if (kind === 0) for (const q of [0.35, 0.95, 1.55]) gryPlate(s, Q, [[a + 0.3, y + q, d + k * 0.03], [b - 0.3, y + q, d + k * 0.03], [b - 0.3, y + q + 0.32, d + k * 0.03], [a + 0.3, y + q + 0.32, d + k * 0.03]], [0, 0, k], 0x46545a);
  }
  gryLid(s, Q, [[-0.4, y + h - 0.05], [w, y + h + w * 0.55], [2 * w + 0.4, y + h - 0.05]], a - 0.2, b + 0.2, K.band, K.roof);
  for (const [u, k] of [[a - 0.05, -1], [b + 0.05, 1]]) gryPlate(s, Q, [[u, y, 0], [u, y, -2 * w], [u, y + h, -2 * w], [u, y + h, 0]], [k, 0, 0], K.band);
}
// A hull upside down along a roof, 6 m across,.
function gryRoofHull(s: Batch, P: GryAt, a: number, b: number, y: number, K: GryCoat) {
  gryLid(s, P, gryKeel(0, 6, y, 3.4), a, b, K.band, K.roof, false, -1);
  for (const k of [1, -1]) gryPlate(s, P, [[a - 0.4, y + 3.2, k * 0.13 - 3], [b + 0.4, y + 3.2, k * 0.13 - 3], [b + 0.4, y + 3.72, k * 0.13 - 3], [a - 0.4, y + 3.72, k * 0.13 - 3]], [0, 0, k], K.door);
}
// A works. On a lot it has a dressed front, with double doors in a white frame, under one of gryRoof's roofs. In a yard inside a
// block, where up to 71 of them share a chunk's trim (contents.ts TRIM_MAX), it has only walls, a gable and a band.
function gryWorksTrim(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], yard = (r.side as number) < 0, ax = Math.round(at[0] + t.x0), az = Math.round(at[1] + t.z0), i = yard ? Math.round(ax / 11) + 3 * Math.round(az / 11) + 7000 : Math.floor((Math.round(t.x0 * 100) + 6000) / 540) + Math.floor(hash2(Math.round(at[0]), Math.round(at[1]), 0x5a, 0x6a7) * 42), v = Math.floor(hash2(ax, az, 0x5b, 0x6a7) * 60), K = GRY_COATS[(i * 3 + 1) % 7], o = 0.05, y1 = t.top;
  if (yard) {
    const yb = y1 + 0.68, [P, hw, D] = grySide(t, t.x1 - t.x0 >= t.z1 - t.z0 ? 2 : 1), h = Math.min(4, D * (i % 3 === 1 ? 0.5 : 0.36)), r0 = i % 3 === 2 ? D * 0.28 : D / 2;
    for (let k = 0; k < 4; k++) { const [Q, w] = grySide(t, k); gryClad(s, Q, -w - o, w + o, CURB_H, yb, o, K.wall, K.skin); }
    gryLid(s, P, [[-0.3, yb], [r0, yb + h], [D + 0.3, yb]], -hw - 0.2, hw + 0.2, K.band, K.roof); return;
  }
  const kind = i % GRY_ROOFS, yb = y1 + 0.95, [P, hw, D] = grySide(t, 2);
  // (Where city.ts DRAW.lotBuilding puts the door: u runs towards -x on this wall.)
  const bays = Math.max(1, Math.round(hw * 2 / BAY)), du = -(bays > 1 ? hw * 2 * Math.round(bays / 2) / bays - hw : 0), a = Math.max(-hw, du - 1.6), b = Math.min(hw, du + 1.6), head = CURB_H + 3.02, ys = Math.max(head + 0.4, y1 - 1.1);
  gryClad(s, P, -hw - o, a, CURB_H, ys, o, K.wall, K.skin); gryClad(s, P, b, hw + o, CURB_H, ys, o, K.wall, K.skin); gryPanel(s, P, a, b, head, ys, o, K.wall, GRY_SHINGLED[0], 1.2, 0.4);
  gryPanel(s, P, a, b, CURB_H, head, 0.03, K.door); gryClad(s, P, -hw - 0.09, hw + 0.09, ys, yb, 0.09, K.band, GRY_SHINGLED);
  for (const k of [0, 1, 3]) { const [Q, w] = grySide(t, k); gryClad(s, Q, -w - o, w + o, CURB_H, ys, o, K.wall, K.skin); gryClad(s, Q, -w - 0.09, w + 0.09, ys, yb, 0.09, K.band, GRY_SHINGLED); }
  gryCorners(s, P, hw, CURB_H, ys, o + 0.03);
  // The doors' frame, and a brace over each leaf.
  const f = s.mark(), c = K.door === GRY_WHITE ? GRY_RED : GRY_WHITE; gryPanel(s, P, a - 0.02, b + 0.02, head, head + 0.24, o + 0.06, c); for (const u of [a, b]) if (Math.abs(u) < hw - 0.2) gryPanel(s, P, u - 0.12, u + 0.12, CURB_H, head, o + 0.06, c);
  for (const [p, q] of [[a + 0.2, (a + b) / 2 - 0.05], [b - 0.2, (a + b) / 2 + 0.05]]) gryStrip(s, P, p, CURB_H + 0.2, q, head - 0.3, 0.14, 0.045, c); s.fineFrom(f);
  gryRoof(s, P, kind, -hw - 0.12, hw + 0.12, D, yb, K, v);
}

export const GRY_DRESS: CityDress = {
  draws: {
    // The pictures on a wall, a stand or a pier.
    gryWall(r, _g, s) { for (const [u, kind, ground, size, y] of r.pics as number[][]) gryPic(s, kind, ground, size, u, CURB_H + y, 0); },
    // A dock: a picture or one of the painted panel's signs on one of its shut doors, the one nearest the bays that
    // trucks use. (A sign is flat, so it hangs off the plane of the door's ribs.)
    gryDock(r, _g, s) {
      const L = r.L as DockLayout, side = L.side, H = dockDoorH(L), used = dockUsedBays(L), v = r.v as number, [rx, rz] = RIGHT[FRONT_NODE[side][2]], rot = Math.atan2(rx, rz);
      const ajar = (i: number) => hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1);   // (docksite.ts: a door that stands part open)
      const near = (i: number) => Math.min(...used.map((u) => Math.abs(u - i))), shut = L.bays.map((_, i) => i).filter((i) => !used.includes(i) && !ajar(i)).sort((p, q) => near(p) - near(q) || p - q);
      if (!shut.length) return;
      const [x, z] = frontPt(side, L.bays[shut[0]], L.wall - (v % 2 ? 0.1 : 0.125)), q = Math.min(dockDoorW(L) - 0.15, (H - 0.3) * 0.84), f = v % 8 / 2;
      if (v % 2 === 0) { gryPut(s, `door${q.toFixed(2)},${f}`, (b) => b.quad([q, -q * 0.594, 0], [-q, -q * 0.594, 0], [-q, q * 0.594, 0], [q, q * 0.594, 0], 0xffffff, panelTile("port-gray-haven", "lit", f)), x, DOCK_PLATFORM + H * 0.5 + 0.03, z, rot); return; }
      gryPic(s, v, GRY_ON[v][0], Math.min(2 * dockDoorW(L) - 0.35, (H - 0.35) / 0.82), x, DOCK_PLATFORM + H * 0.5 + 0.03, z, rot);
    },
    gryStack(r, _g, s) { const h = r.h as number; gryPut(s, `stack${h}`, (b) => { b.lathe("gryStack", [[1, 0], [0.72, 1]], 0, 0, 0, 1.1, h, GRY_RED, 8); b.tubeSeg(0, h * 0.78, 0, 0.9, h * 0.14, GRY_WHITE, 8); b.tubeSeg(0, h, 0, 0.95, 0.5, GRY_TAR, 8); gryLit(b, () => gryBead(b, 0, h + 0.5, 0, 0.5, 1.1, 0xff5a30)); }, 0, r.y as number, 0); },
    gryBoat(r, _g, s) {
      const len = r.len as number, v = r.v as number, k = len / 8;
      gryPut(s, `boat${len},${v % 24}`, (b) => {
        const q = new Batch(), h = 1.75 * k, n0 = q.mark(); gryHull(q, len, 2.5 * k, h, GRY_HULLS[v % 8]); gryWorks(q, len, h * 0.82, k * (v % 3 ? 1 : 0.9), v); q.liftFrom(n0, 0.55); b.stamp(q.take(), 0, 0, 0, 0);
        for (const x of [-0.28, 0.24]) for (const f of [-1, 1]) b.boxR(x * len, 0.6, f * 0.75 * k, 0.2, 1.3, 0.2, GRY_WOOD, f * 0.35, 0, 0);
        gryLit(b, () => { for (let i = 0; i < 4; i++) gryFan(b, 0xffe08a, gryRing((i * 0.15 - 0.3) * len, 0.55 + h * 0.66, 0.2 * k, 0.2 * k, 6), -1.26 * k); });
      }, 0, 0.1, 0);
    },
    gryRack(r, _g, s) {
      const v = r.v as number;
      gryPut(s, `~rack${v % 8}`, (b) => {
        for (const x of [-2.1, 2.1]) { b.boxR(x, 1.75, -0.3, 0.14, 3.6, 0.14, GRY_WOOD, 0.17, 0, 0); b.boxR(x, 1.75, 0.3, 0.14, 3.6, 0.14, GRY_WOOD, -0.17, 0, 0); }
        b.box(0, 3.5, 0, 4.6, 0.14, 0.14, GRY_WOOD);
        const q = new Batch(); grySwag(q, 4.1, 2.5, GRY_NETS[v % 4], 0, false); b.stamp(q.take(), 0, 3.4, -0.02, 0);
        gryPaint(b, [2, 8, 14, 1][(v >> 1) % 4], 0, 2.3, -0.14, 0.8);
        gryLit(b, () => { for (const x of [-2.1, 2.1]) gryBead(b, x, 3.95, 0, 0.3, 0.74, GRY_GLASS[v % 4]); });
      }, 0, CURB_H, 0);
    },
    gryPots(r, _g, s) {
      const n = r.n as number, v = r.v as number;
      if (n < 2) pavementObstacle(0, 0, 0.75);
      gryPut(s, `~pots${n},${v % 12}`, (b) => {
        for (let k = 0, m = n; k < 3; k++) for (let i = 0; i < (m = Math.max(1, n - (k > 1 ? 1 : 0))); i++) {
          const x = (i - (m - 1) / 2) * 1.14, y = 0.27 + k * 0.54;
          b.box(x, y, 0, 1.06, 0.48, 0.7, [0xd8b070, 0xc09458, 0x58a8a0][(i + k + v) % 3]); gryRect(b, 0x3a3630, x - 0.36, y - 0.14, x + 0.36, y + 0.14, -0.37);
        }
        gryLit(b, () => { for (let i = 0; i < n + 1; i++) (n > 1 ? gryDrop : gryBead)(b, (i - n / 2) * 1.0, 1.25 - (i % 2) * 0.5, -0.5, 0.24, 0.78, [GRY_ORANGE, 0xffe04a, 0x7fdcec][(i + v) % 3], i % 2 ? 0xffffff : 0xe8452c); gryBead(b, 0, 1.95, 0, 0.3, 0.8, GRY_GLASS[v % 4]); });
      }, 0, CURB_H, 0);
    },
    gryBuoy(_r, _g, s) { pavementObstacle(0, 0, 0.8); gryPut(s, "buoyfoot", (b) => { b.cyl(0, 0.1, 0, 0.78, 0.2, 0x8c8f8a, 8); }, 0, CURB_H, 0); },
    // Its fish all swim along the kerb. They lie flat, so the crews walk over them.
    gryShoal(r, _g, s) {
      const n = r.n as number, v = r.v as number;
      gryPut(s, `~shoal${n},${v % 6}`, (b) => gryLit(b, () => {
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * 0.86 + ((i * 7 + v) % 3) * 0.14, z = (((i * 5 + v) % 4) - 1.5) * 0.42, k = v % 6 === 5 ? 1 : 0.72, c = (i + v) % 5 === 0 ? GRY_ORANGE : [0x7fdcec, 0xd8f0ee, 0x58b8d0][(i + v) % 3], q = v % 2 ? -1 : 1;
          const T = (p: number[]) => b.tri(x + q * p[0] * k, 0.024 + (i % 2) * 0.008, z + p[1] * k, x + q * p[2] * k, 0.024 + (i % 2) * 0.008, z + p[3] * k, x + q * p[4] * k, 0.024 + (i % 2) * 0.008, z + p[5] * k, c, [0, 1, 0], true);
          T([0.62, 0, 0.12, 0.22, 0.12, -0.22]); T([-0.32, 0, 0.12, 0.22, 0.12, -0.22]); T([-0.22, 0, -0.56, 0.2, -0.56, -0.2]);
        }
      }), 0, CURB_H, 0);
    },
    gryArch(r, _g, s) {
      const h = r.half as number;
      for (const z of [-h, h]) pavementObstacle(0, z, 0.55);
      gryPut(s, `arch${h}`, (b) => {
        gryRibs(b, h, GRY_RIB);
        for (const z of [-h, h]) b.cyl(0, 0.25, z, 0.62, 0.5, 0x7c8482, 7);
        gryLit(b, () => gryBead(b, 0, GRY_RIB - 1.25, 0, 0.62, 1.4, 0xffc04a)); b.box(0, GRY_RIB - 0.4, 0, 0.08, 0.5, 0.08, GRY_TAR);
      }, 0, CURB_H, 0);
      overhead(-0.8, 0.9 - h, 0.8, h - 0.9);
    },
    gryDory(r, _g, s) {
      const h = r.half as number, v = r.v as number;
      for (const z of [-h, h]) gryMast(s, z, 9.6);
      gryPut(s, `dory${h},${v % 8}`, (b) => {
        const q = new Batch(); gryHull(q, 8.6, 2.5, 1.7, GRY_HULLS[v % 8], 0xe0b070);
        gryLit(q, () => { gryBead(q, 4.6, 2.2, 0, 0.34, 0.8, 0xffd070); gryBead(q, -4.4, 2, 0, 0.34, 0.8, 0x58f0a8); });
        for (const f of [-1, 1]) q.boxR(0.2, 2, f * 0.35, 5.6, 0.12, 0.2, 0xd0a868, 0, f * 0.12, 0.06);
        b.stamp(q.take(), 0, 6.55, 0, Math.PI / 2);
        for (const f of [-1, 1]) for (const x of [-0.5, 0.5]) { const z0 = f * 3.2, L = Math.hypot(h - 3.2, 1.6); b.boxR(x * 0.6, 8.7, (z0 + f * h) / 2, 0.07, 0.07, L, GRY_TAR, -f * Math.atan2(1.6, h - 3.2), 0, 0); }
      }, 0, CURB_H, 0);
      overhead(-1.4, -4.7, 1.4, 4.7);
    },
    gryLine(r, _g, s) {
      const h = r.half as number, v = r.v as number, K = [2, 1, 0, 14, 8, 3, 12];
      if (r.low) {   // (under the freeway's deck, between its girders)
        for (const z of [-h, h]) gryMast(s, z, 7.9);
        cityString(s, 0, CURB_H + 7.8, -h, 0, CURB_H + 7.8, h, { hang: "lantern", colors: [GRY_ORANGE, 0xfff0d0], every: 20, size: 0.1, sag: 0.1 });
        for (let i = 0; i < 4; i++) gryCutout(s, K[(v + i * 3) % 7], CURB_H + 6.95, (i - 1.5) * 2.3, true);
        overhead(-0.5, 0.5 - h, 0.5, h - 0.5, true); return;
      }
      for (const z of [-h, h]) gryMast(s, z, 9.2);
      gryPut(s, `wire${h}`, (b) => { for (let i = 0; i < 4; i++) { const u0 = i / 2 - 1, u1 = u0 + 0.5, y = (u: number) => 9 - 0.45 * (1 - u * u); for (const f of [-1, 1]) gryFour(b, GRY_TAR, [0, y(u0), u0 * h], [0, y(u1), u1 * h], [0, y(u1) - 0.09, u1 * h], [0, y(u0) - 0.09, u0 * h], [f, 0, 0]); } }, 0, CURB_H, 0);
      for (let i = 0; i < 5; i++) gryCutout(s, K[(v + i * 3) % 7], CURB_H + 7.75 - (i % 2) * 0.12, (i - 2) * 2.45);
      overhead(-0.5, 0.5 - h, 0.5, h - 0.5, true);
    },
    gryFloats(r, _g, s) {
      const h = r.half as number, v = r.v as number;
      const y = r.low ? 7.7 : 8.3;
      for (const z of [-h, h]) gryMast(s, z, y);
      cityString(s, 0, CURB_H + y - 0.3, -h, 0, CURB_H + y - 0.3, h, { hang: "lantern", colors: v % 3 === 1 ? [GRY_ORANGE, 0xfff0d0] : [GRY_GLASS[0], GRY_GLASS[1], GRY_GLASS[2]], every: 1.9, size: 1.05, sag: r.low ? 0.3 : 0.55 });
      overhead(-0.5, -h + 0.4, 0.5, h - 0.4, true);
    },
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    gryFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); GRY_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
  },
  trim: {
    lotBuilding(r, _g, s, _rnd, t) { if (r.use === "works") gryWorksTrim(s, r, gryCm(t)); },
    dock(r, _g, s, _rnd, t) { gryDockTrim(s, r, gryCm(t)); },
    warehouse(r, _g, s, _rnd, t) { gryWarehouseTrim(s, r, gryCm(t)); },
  },
  // Its streetlight is a ship's lantern on a white mast.
  lamp(s, x, z, hx, hz) {
    const L = Math.hypot(hx - x, hz - z), rot = Math.atan2(-(hz - z), hx - x);
    gryPut(s, `lamp${L.toFixed(2)}`, (b) => {
      b.tubeSeg(0, 3.8, 0, 0.12, 7.6, GRY_WHITE, 5); b.box(L / 2, 7.4, 0, L + 0.5, 0.12, 0.12, GRY_WHITE); b.box(0, 5.9, 0, 0.1, 0.1, 2.1, GRY_TAR);
      gryLit(b, () => b.box(L, 6.98, 0, 0.5, 0.55, 0.5, 0xffe2a0), GRY_WARM); b.cone(L, 7.42, 0, 0.5, 0.3, GRY_TAR, 4, 0, Math.PI / 4);
    }, x, CURB_H, z, rot);
  },
  markReach: 620,
  marks: () => [{ name: "light", at: [GRY_LIGHT.x, GRY_LIGHT.z, 0.5], atSea: true, draw: gryTower, lights(b) {
    b.cyl(0, GRY_LAMP, 0, 2.24, 3.3, 0xfff0b8, 12); gryPanes(b, 0.84, 0xffc860); b.box(0, 6.5, gryShaft(0.1) + 0.5, 0.7, 0.7, 0.7, 0xffd890);
  } }],
  sea: { lighthouse: { mark: { t: GRY_LIGHT.x, out: 94 } } },
  movers(plan) {
    const buoys = gryOwn(plan, "gryBuoy");
    return [
      // The buoys rock on their feet as if afloat.
      ...[0, 1, 2].map((c) => { const l = buoys.filter((r) => (r.v as number) % 3 === c), col = [0xe8452c, 0x2fa878, 0xffc81e][c]; return { n: l.length, reach: 150,
        draw(b: Batch) {
          b.lathe("gryBuoy", [[0.5, 0], [0.9, 0.14], [1, 0.4], [0.94, 0.55], [0, 0.62]], 0, 0, 0, 0.78, 1.7, col, 8); b.tubeSeg(0, 0.62, 0, 0.8, 0.3, GRY_WHITE, 8);
          for (let i = 0; i < 3; i++) b.boxR(Math.sin(i * 2.094) * 0.3, 1.75, Math.cos(i * 2.094) * 0.3, 0.1, 1.7, 0.1, col, -Math.cos(i * 2.094) * 0.2, 0, Math.sin(i * 2.094) * 0.2);
          b.box(0, 2.5, 0, 0.6, 0.1, 0.6, GRY_WHITE); gryLit(b, () => gryBead(b, 0, 2.95, 0, 0.36, 0.84, [0xff6a50, 0x6affb8, 0xffe890][c]));
        },
        pose(t: number, i: number, p: MoverPose) { const r = l[i], a = i * 1.7 + c; p.x = r.at![0]; p.z = r.at![1]; p.y = CURB_H + 0.12; p.yaw = r.at![2]; p.roll = Math.sin(t * 1.5 + a) * 0.13; p.pitch = Math.sin(t * 1.15 + a * 2) * 0.1; } }; }).filter((m) => m.n),
      ...lighthouseLight({ ...GRY_LIGHT, y: GRY_LAMP }),
    ];
  },
  smoke: (plan) => gryOwn(plan, "gryStack").map((r) => ({ x: r.at![0], y: (r.y as number) + (r.h as number) + 0.6, z: r.at![1], size: 0.9, c: 0xd4d8da })),
  // A low headland lies in the mist all round, with a paler bank of mist before it.
  backdrop(b, B) {
    B.fog();
    B.ridge(10, 40, 0x6f8088, B.R + 220);
    B.ridge(5, 13, 0xc4d0d4, B.R - 20);
    // One tanker lies far out to the north, over the sea: a long low hull, its house and funnel aft, two masts.
    const [x, z] = B.at(4.5, B.R - 60), yaw = Math.PI / 2 - 4.5, hull = B.haze(0x4e5a66, 0.35), house = B.haze(0xe4e6e2, 0.3), mast = B.haze(0x5a6670, 0.4);
    const part = (q: Batch, u: number, y: number, w: number, h: number, d: number, c: number) => q.box(x + Math.cos(yaw) * u, y, z - Math.sin(yaw) * u, w, h, d, c, yaw);
    part(b, 0, 7, 128, 8, 18, hull); part(b, 66, 8.5, 10, 5, 10, hull); part(b, -48, 18, 18, 15, 16, house); part(b, -48, 26, 12, 3, 18, house); part(b, -60, 18, 6, 13, 8, B.haze(0xa8503c, 0.35));
    part(b, 12, 18, 1.6, 15, 1.6, mast); part(b, 58, 17, 1.6, 13, 1.6, mast); part(b, 0, 12, 90, 2, 6, mast);
    part(B.glow, -48, 20, 13, 2, 17, 0x8a7448); part(B.glow, 58, 25, 2.4, 2.4, 2.4, 0xb0a888); part(B.glow, -48, 30, 2.4, 2.4, 2.4, 0xb0a888);
  },
};
