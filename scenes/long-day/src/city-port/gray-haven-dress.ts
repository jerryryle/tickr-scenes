// Gray Haven's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// gray-haven-look.ts, its landmarks, backdrop, movers and smoke. Its pictures are in gray-haven-art.ts.
// Every top-level name starts with "gry", "GRY" or "Gry", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { MoverPose } from "../citymovers.ts";
import { moverBeam } from "../citymovers.ts";
import { DOOR_SPOTS, FACE_OF, frontRect } from "../citykit.ts";
import type { CityPlan } from "../cityplan.ts";
import { cityString } from "../citystrings.ts";
import { shade } from "../colour.ts";
import type { Recipe } from "../contents.ts";
import { overhead, pavementObstacle } from "../decor.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { panelTile } from "../facadetiles.ts";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { FRONT_NODE, RIGHT, frontPt } from "../shapes.ts";
import { GRY_ART, GRY_GROUND, GRY_ON, gryFan, gryPaint } from "./gray-haven-art.ts";

const GRY_WHITE = 0xf0ece0, GRY_RED = 0xa8402e, GRY_ORANGE = 0xff7a1e, GRY_TAR = 0x2c3236, GRY_WOOD = 0xa89a84, GRY_BONE = 0xe8dfc6, GRY_COPPER = 0x5cb49c;
const GRY_GLASS = [0x4fe0a8, 0x58c8e8, 0xffc04a, 0x9af0c8], GRY_HULLS = [0x2f7a8c, 0xc8402c, 0xf0ece0, 0x3f8a5c, 0xe8a02c, 0x2c4a6c, 0xe8702c, 0x7fc0c8];
const GRY_GLOW = -6, GRY_WARM = -2;   // (the solid batch's tags: facade.ts)

// Each shape is drawn once and then stamped, which costs a chunk's build a copy and no matrix a piece.
// `key` names it, with everything that changes it.
const gryModels = new Map<string, BatchModel>();
function gryPut(s: Batch, key: string, draw: (b: Batch) => void, x: number, y: number, z: number, rot = 0) {
  if (BATCH.dry || DOOR_SPOTS.out) return;   // (The doors are worked out from the buildings' own walls: tools/doorprobe.ts.)
  let m = gryModels.get(key);
  if (!m) { const b = new Batch(); draw(b); m = b.take(); gryModels.set(key, m); }
  s.stamp(m, x, y, z, rot);
}
function gryLit(b: Batch, draw: () => void, tag = GRY_GLOW) { b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, -1); }
// A rectangle on the plane z, facing local -z.
const gryRect = (b: Batch, c: number, x0: number, y0: number, x1: number, y1: number, z: number) => gryFan(b, c, [x0, y0, x1, y0, x1, y1, x0, y1], z);
// An eight-sided bead, a float or a small buoy: `r` across its half and `h` tall.
function gryBead(b: Batch, x: number, y: number, z: number, r: number, h: number, c: number, c2 = c) {
  const R = [[r, 0], [0, r], [-r, 0], [0, -r]];
  for (let i = 0; i < 4; i++) { const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 4]; for (const k of [-1, 1]) b.tri(x + ax, y, z + az, x + bx, y, z + bz, x, y + k * h / 2, z, k > 0 ? c : c2, [ax + bx, k * 0.5, az + bz], true); }
}
// A painted picture on its ground: `shape` 0 a whitewashed board, 1 a boat's stern, 2 a porthole. `w` is its
// width, its middle at the origin, its back on the plane z = 0, and it faces local -z.
function gryBoard(b: Batch, kind: number, ground: number, shape: number, w: number) {
  const h = w * 0.82, c = GRY_GROUND[ground], rim = ground === 3 ? GRY_RED : GRY_WHITE;
  const at = (e: number) => {
    const a = w / 2 + e, q = h / 2 + e;
    if (shape === 1) return [-a, q, a, q, a * 0.96, 0, a * 0.66, -q * 0.8, 0, -q * 1.06, -a * 0.66, -q * 0.8, -a * 0.96, 0];
    if (shape === 2) return Array.from({ length: 20 }, (_, i) => (i % 2 ? Math.sin((i - 1) * Math.PI / 10) * (q + 0.12) : Math.cos(i * Math.PI / 10) * (q + 0.12)));
    return [-a, -q, a, -q, a, q, -a, q];
  };
  gryFan(b, rim, at(0.13), -0.06); gryLit(b, () => gryFan(b, c, at(0), -0.085));
  gryPaint(b, kind, 0, shape === 1 ? h * 0.05 : 0, -0.11, w * (shape === 2 ? 0.39 : 0.45));
}
function gryPic(s: Batch, kind: number, ground: number, w: number, x: number, y: number, z: number, rot = 0) {
  const W = Math.round(w * 5) / 5, shape = (kind * 5 + ground * 3) % 4 % 3;
  gryPut(s, `pic${kind},${ground},${W}`, (b) => gryBoard(b, kind, ground, shape, W), x, y, z, rot);
}
// A net hung in a scallop along a wall, its floats along its foot, w m wide and `h` deep.
function grySwag(b: Batch, w: number, h: number, c: number, z: number, one = true) {
  const n = 6, y = (i: number) => -h * (0.35 + 0.65 * Math.sin(Math.PI * i / n));
  for (let i = 0; i < n; i++) {
    const x0 = (i / n - 0.5) * w, x1 = ((i + 1) / n - 0.5) * w, k = shade(c, i % 2 ? 0.82 : 1);
    for (const f of one ? [-1] : [-1, 1]) { b.tri(x0, 0, z, x1, 0, z, x1, y(i + 1), z, k, [0, 0, f]); b.tri(x0, 0, z, x1, y(i + 1), z, x0, y(i), z, k, [0, 0, f]); }
  }
  gryLit(b, () => { for (let i = 0; i < n; i++) { const u = i + 0.5; gryBead(b, (u / n - 0.5) * w, y(u), z - 0.12, 0.2, 0.44, i % 2 ? 0xfff0d0 : GRY_ORANGE); } });
}
const GRY_NETS = [0x3f9a9c, 0xd8702c, 0x4a7a5c, 0xb8503c];

// A boat's hull along x, its keel at y = 0, `len` long: two strakes a side, a rubbing strip, a deck and a stern.
function gryHull(b: Batch, len: number, beam: number, h: number, c: number, deck = GRY_WOOD) {
  const U = [-0.5, -0.2, 0.16, 0.38, 0.52], W = [0.74, 1, 0.94, 0.56, 0.03], Y = [0.98, 0.9, 0.94, 1.08, 1.24], K = [0.1, 0, 0, 0.1, 0.5];
  for (let i = 0; i < 4; i++) for (const f of [-1, 1]) {
    const P = (j: number, t: number): [number, number, number] => { const w = W[j] * beam / 2, yk = K[j] * h, yt = Y[j] * h; return [U[j] * len + (t > 1 && j === 4 ? 0.03 * len : 0), t === 0 ? yk : t === 1 ? yk + (yt - yk) * 0.45 : yt, f * (t === 0 ? 0.04 : t === 1 ? w * 0.78 : w)]; };
    for (const [t, col] of [[0, 0x8c3b2e], [1, c]] as const) { b.tri(...P(i, t), ...P(i + 1, t), ...P(i + 1, t + 1), col, [0.2, -0.2, f]); b.tri(...P(i, t), ...P(i + 1, t + 1), ...P(i, t + 1), col, [0.2, -0.2, f]); }
    const A = P(i, 2), B = P(i + 1, 2);
    b.tri(A[0], A[1] - 0.16, A[2] + f * 0.04, B[0], B[1] - 0.16, B[2] + f * 0.04, B[0], B[1] + 0.06, B[2] + f * 0.04, GRY_WHITE, [0, 0, f]); b.tri(A[0], A[1] - 0.16, A[2] + f * 0.04, B[0], B[1] + 0.06, B[2] + f * 0.04, A[0], A[1] + 0.06, A[2] + f * 0.04, GRY_WHITE, [0, 0, f]);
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
function gryRibs(b: Batch, half: number, top: number, lit: boolean) {
  // (They bow out, so that they are 6 m up over the kerb.)
  const n = 8, at = (i: number) => { const a = (1 - Math.pow(1 - i / n, 1.3)) * Math.PI / 2; return [Math.pow(Math.max(0, Math.cos(a)), 0.55), Math.sin(a), 0.42 - 0.26 * i / n] as const; };
  if (lit) b.aux.set(0, 0, GRY_GLOW);
  for (const f of [-1, 1]) for (let i = 0; i < n; i++) {
    const [c0, s0, r0] = at(i), [c1, s1, r1] = at(i + 1), N = (c: number, q: number) => [c * top, q * half] as const;
    const P = (c: number, q: number, r: number, k: number): [number, number, number] => { const [ny, nz] = [N(c, q)[1], N(c, q)[0]], l = Math.hypot(ny, nz), u = [[1, 0], [0, 1], [-1, 0], [0, -1]][k & 3]; return [u[0] * r, q * top + u[1] * r * ny / l, f * (c * half + u[1] * r * nz / l)]; };
    for (let k = 0; k < 4; k++) {
      const p = P(c0, s0, r0, k), q = P(c0, s0, r0, k + 1), t = P(c1, s1, r1, k + 1), u = P(c1, s1, r1, k), my = (s0 + s1) / 2 * top, mz = f * (c0 + c1) / 2 * half, o = [(p[0] + t[0]) / 2, (p[1] + t[1]) / 2 - my, (p[2] + t[2]) / 2 - mz] as const, c = shade(GRY_BONE, k === 1 || k === 2 ? 0.86 : 1);
      b.tri(...p, ...q, ...t, c, o, true); b.tri(...p, ...t, ...u, c, o, true);
    }
  }
  b.aux.set(0, 0, -1);
}
// A picture cut out alone, to be read from both ends of the street: it faces local -x and +x.
function gryCutout(s: Batch, kind: number, k: number, x: number, y: number, z: number) {
  for (const f of [-1, 1]) gryPut(s, `cut${kind},${k}`, (b) => gryPaint(b, kind, 0, 0, -0.02, k), x, y, z, f * Math.PI / 2);
}
// A mast at a kerb, `h` tall, with a band of orange and a ball on top.
function gryMast(s: Batch, z: number, h: number) {
  pavementObstacle(0, z, 0.2);
  gryPut(s, `mast${h}`, (b) => { b.tubeSeg(0, h / 2, 0, 0.13, h, GRY_WHITE, 5); b.tubeSeg(0, 2.6, 0, 0.17, 0.9, GRY_ORANGE, 5); gryLit(b, () => gryBead(b, 0, h + 0.2, 0, 0.26, 0.6, 0xffd070)); }, 0, CURB_H, z);
}

// ---- the landmarks ------------------------------------------------------------------------------
// (Where each stands, and the height of what it stands on, are worked out by the dressing script's sight
// lines from the truck's own drives: tools/dress/port-gray-haven.ts GRY_SEEN.)
export const GRY_MARKS: { name: "light" | "trawler" | "whale"; x: number; z: number; y: number; rot: number }[] = [
  { name: "light", x: 468, z: 89, y: 9.5, rot: 0 },
  { name: "whale", x: 146, z: -91, y: 10, rot: 0.6 },
  { name: "trawler", x: 219, z: 221, y: 4.75, rot: 0 },
];
const GRY_BEAM = 34;
function gryTower(b: Batch, lit: boolean) {
  if (lit) { b.cyl(0, GRY_BEAM, 0, 1.7, 3.2, 0xfff0b0, 10); for (const [y, r] of [[8, 3.75], [17, 3.3], [26, 2.85]]) for (let i = 0; i < 4; i++) b.box(Math.sin(i * 1.571) * r, y, Math.cos(i * 1.571) * r, 1, 1.8, 1, 0xffc860); return; }
  for (let i = 0; i < 5; i++) b.lathe(`gryTower${i}`, [[1, 0], [0.9 + i * 0.002, 1]], 0, i * 6.2, 0, 4.1 - i * 0.4, 6.2, i % 2 ? 0xc0442e : GRY_WHITE, 16);
  b.cyl(0, 31.4, 0, 3.2, 0.7, GRY_TAR, 14); b.tubeSeg(0, 32.6, 0, 3.1, 0.2, GRY_WHITE, 14); b.cyl(0, GRY_BEAM, 0, 1.6, 4.4, 0xcfe8ea, 10); b.cone(0, 37.6, 0, 2.5, 2.8, 0xc0442e, 12); b.cyl(0, 39.6, 0, 0.12, 1.6, GRY_TAR, 4);
}
function gryTrawler(b: Batch, lit: boolean) {
  if (lit) { b.box(-4.4, 10.6, 0, 5.4, 1.2, 4.2, 0xffdf98); for (const [x, y, c] of [[2.5, 21.6, 0xfff0b0], [9.5, 15, 0xff4a30], [-9, 15, 0x48ee90]]) b.ico(x, y, 0, 0.7, c); for (let i = -5; i < 6; i++) for (const k of [-1, 1]) b.ico(i * 1.9, 8.1 + (i > 2 ? (i - 2) * 0.35 : 0), k * (i > 3 ? 2.2 : 3.5), 0.32, i % 2 ? GRY_ORANGE : 0xfff0d0); return; }
  for (const x of [-7, 0, 6]) for (const k of [-1, 1]) b.boxR(x, 2.4, k * 2.8, 0.6, 5.2, 0.6, GRY_WOOD, k * 0.22, 0, 0);
  const n0 = b.mark(); gryHull(b, 24, 7, 6.5, 0x2f7a8c); b.liftFrom(n0, 1.6);
  b.box(-4.4, 9.6, 0, 5.2, 4, 4, GRY_WHITE); b.box(-4.4, 11.8, 0, 6, 0.4, 4.8, 0xc0442e); b.cyl(-6.6, 13.2, 0, 0.7, 2.8, GRY_ORANGE, 8);
  b.cyl(2.5, 14.4, 0, 0.28, 14, 0xd0a868, 6); for (const k of [-1, 1]) b.boxR(2.5 + k * 3.4, 14.6, 0, 0.3, 9.6, 0.3, 0xd0a868, 0, 0, -k * 0.82);
  for (let i = 0; i < 2; i++) { b.tri(2.5, 20.6, 0.05 - i * 0.1, 9, 17.4, 0.05 - i * 0.1, 4, 9.4, 0.05 - i * 0.1, 0xd8702c, [0, 0, i ? -1 : 1]); }
}
const GRY_WHALE: [number, number][] = [[0.5, 0], [0.9, 0.14], [1, 0.34], [0.8, 0.6], [0.42, 0.82], [0.12, 1]];
function gryWhale(b: Batch) {   // (about 1 long, facing +x, its middle at the origin)
  const n0 = b.mark(); b.pod("gryWhale", GRY_WHALE, -0.5, 0, 0, 1, 0.2, 0.17, GRY_COPPER, 8);
  b.recolorFrom(n0, (_x, y) => (y < -0.45 ? 0xd8f0dc : null)); b.transformFrom(n0, { ox: 0, oz: 0, rot: Math.PI });
  for (const k of [-1, 1]) { for (const f of [-1, 1]) { b.tri(-0.46, 0.03, 0, -0.66, 0.24, k * 0.3, -0.56, 0.24, k * 0.04, GRY_COPPER, [0, f, 0]); b.tri(0.16, -0.08, k * 0.15, -0.06, -0.2, k * 0.36, 0.02, -0.1, k * 0.15, 0x4a9a86, [0, f, 0]); } b.box(0.33, 0, k * 0.135, 0.03, 0.03, 0.03, GRY_TAR); }
}
function gryGreatWhale(b: Batch, lit: boolean) {
  if (lit) { b.ico(0, 1.2, 0, 1, 0xffc04a); for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI; b.ico(-Math.cos(a) * 7, 9 - Math.sin(a) * 3.4, 0, 0.5, 0x7af0c8); } return; }
  b.cyl(0, 4, 0, 0.45, 8, GRY_TAR, 6); const n0 = b.mark(); gryWhale(b); b.scaleFrom(n0, 17, 0, 0, 0); b.liftFrom(n0, 10.5);
  for (const k of [-1, 1]) for (const f of [-1, 1]) b.tri(5.5, 13.4, 0, 5.5 + k * 1, 17.4, 0, 5.5 + k * 3, 16.2, 0, 0xd8f4fa, [0, 0, f]);
}
// The pieces of the dressing script that a mover stands on, one kind at a time.
const gryOwn = (plan: CityPlan, k: string): Recipe[] => [...(plan.contents?.tiles.values() ?? [])].flat().filter((r) => r.k === k);

export const GRY_DRESS: CityDress = {
  draws: {
    gryWall(r, _g, s) {
      const w = r.w as number, top = r.top as number, use = r.use as number, v = r.v as number;   // (use: 0 a shop, 1 a house, 2 a works, 3 a tall block, 4 a shop whose roof has no gable)
      for (const [u, kind, ground, size, y] of r.pics as number[][]) gryPic(s, kind, ground, size, u, CURB_H + y, 0);
      if (use === 1) {   // white corner boards, and a row of buoys under the eaves
        gryPut(s, `home${w.toFixed(1)},${top.toFixed(1)},${v % 3}`, (b) => {
          for (const k of [-1, 1]) gryRect(b, GRY_WHITE, k * (w / 2 - 0.14) - 0.14, 0, k * (w / 2 - 0.14) + 0.14, top, -0.04);
          gryRect(b, GRY_WHITE, -w / 2, top - 0.3, w / 2, top, -0.05);
          const n = Math.max(3, Math.round(w / 1.9)); gryLit(b, () => { for (let i = 0; i < n; i++) gryBead(b, (i - (n - 1) / 2) * w / (n + 0.4), top - 0.72, -0.26, 0.2, 0.66, [GRY_ORANGE, 0xfff0d0, [0x58c8e8, 0xffc81e, 0xe8452c][v % 3]][i % 3], i % 2 ? GRY_WHITE : 0xc8402c); });
        }, 0, CURB_H, 0);
      } else {   // a lit band of planks with buoys under it, and nets on the wall above
        const y = use === 3 ? 4.7 : Math.min(top - 0.5, use === 2 ? 5.2 : 4.1), c = [GRY_ORANGE, 0x58c8e8, 0xffc81e, 0xf4ead2][v % 4];
        if (y < 3.3) return;
        gryPut(s, `band${w.toFixed(1)},${y.toFixed(1)},${c},${use}`, (b) => {
          b.box(0, y + 0.14, -0.1, w - 0.1, 0.34, 0.18, GRY_TAR); gryLit(b, () => gryRect(b, c, -w / 2 + 0.1, y, w / 2 - 0.1, y + 0.22, -0.215));
        }, 0, CURB_H, 0);
        const n = Math.floor((w - 1) / 6.4);
        if (top > y + 2.2 && use !== 3) for (let i = 0; i < n; i++) if ((i + v) % 3 !== 2) gryPut(s, `swag${(v + i) % 4}`, (b) => grySwag(b, 5, 1.7, GRY_NETS[(v + i) % 4], -0.08), (i - (n - 1) / 2) * 6.4, CURB_H + y + 2.2, 0);
      }
      if (use === 0 && w > 6 && top < 12) {   // a false gable in boards over a shop, with a lit round window
        const W = Math.min(w - 0.6, 8), c = [GRY_RED, GRY_WHITE, 0x3f7f8c][v % 3];
        gryPut(s, `gable${W.toFixed(1)},${v % 3}`, (b) => {
          const a = W / 2, p = [-a, 0, a, 0, a, 0.9, 0, 4, -a, 0.9];
          gryFan(b, c, p, -0.12); for (let i = 2; i + 3 < p.length; i += 2) b.tri(p[0], p[1], 0.1, p[i], p[i + 1], 0.1, p[i + 2], p[i + 3], 0.1, shade(c, 0.75), [0, 0, 1]);
          for (const k of [-1, 1]) b.boxR(k * a / 2, 2.5, -0.02, Math.hypot(a, 3.1) + 0.3, 0.3, 0.5, k * (v % 3 - 1) ? GRY_WHITE : GRY_TAR, 0, 0, -k * Math.atan2(3.1, a));
          gryLit(b, () => gryFan(b, 0xffe08a, Array.from({ length: 16 }, (_, i) => (i % 2 ? 1.5 + Math.sin((i - 1) * Math.PI / 8) * 0.85 : Math.cos(i * Math.PI / 8) * 0.85)), -0.15));
          gryRect(b, c, -0.07, 0.65, 0.07, 2.35, -0.18); gryRect(b, c, -0.85, 1.43, 0.85, 1.57, -0.18);
        }, 0, top, 0);
      }
    },
    // It hangs out over the pavement on an iron bracket and shows its picture both ways along the street.
    gryHang(r, _g, s) {
      const kind = r.kind as number, g = r.c as number;
      gryPut(s, `hang${kind},${g}`, (b) => {
        b.box(0, 1.12, -0.75, 0.1, 0.1, 1.5, GRY_TAR); b.box(0, 0.98, -0.95, 0.06, 0.3, 0.06, GRY_TAR);
        for (const f of [-1, 1]) { const q = new Batch(); gryBoard(q, kind, g, 2, 1.75); b.stamp(q.take(), 0, 0, -0.97, f * Math.PI / 2); }
      }, 0, CURB_H + 5.3, 0);
    },
    gryRoof(r, _g, s) {
      const w = r.w as number, f = r.f as number, h = w * 0.594, y = 0.5;
      gryPut(s, `roof${w},${f}`, (b) => {
        for (const k of [-1, 1]) b.box(k * w * 0.36, (h + y) / 2, 0.12, 0.2, h + y, 0.2, GRY_TAR);
        b.box(0, y + h / 2, 0, w + 0.2, h + 0.2, 0.14, GRY_TAR);
        b.quad([w / 2, y, -0.1], [-w / 2, y, -0.1], [-w / 2, y + h, -0.1], [w / 2, y + h, -0.1], 0xffffff, panelTile("port-gray-haven", "lit", f));
      }, 0, r.y as number, 0);
    },
    // A dock: a picture on every shut door, the two beside a truck's bay included, a shoal along the platform and
    // a fish's bones painted on the yard.
    gryDock(r, _g, s) {
      const L = r.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = r.v as number, [rx, rz] = RIGHT[FRONT_NODE[side][2]], rot = Math.atan2(rx, rz);
      const ajar = (i: number) => hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1);   // (docksite.ts: a door that stands part open)
      const w = Math.min(2 * dw - 0.35, (H - 0.35) / 0.82);
      L.bays.forEach((a, i) => {
        if (ajar(i)) return;
        if (used.includes(i)) {   // (a working door's sign lies flat, behind the dark doorway that dockfx.ts draws as it opens)
          const q = Math.min(dw - 0.15, (H - 0.3) * 0.84), h = q * 0.594, [x, z] = frontPt(side, a, L.wall - 0.125), f = (v + i) % 4;
          gryPut(s, `door${q.toFixed(2)},${f}`, (b) => b.quad([q, -h, 0], [-q, -h, 0], [-q, h, 0], [q, h, 0], 0xffffff, panelTile("port-gray-haven", "lit", f)), x, P + H * 0.5 + 0.03, z, rot);
          return;
        }
        const k = (v + i * 5) % 17, [x, z] = frontPt(side, a, L.wall - 0.1); gryPic(s, k, GRY_ON[k][(v + i) % 2], w, x, P + H * 0.5 + 0.03, z, rot);
      });
      // (The shoal swims along the platform's face.)
      const n = Math.floor((L.a1 - L.a0 - 1) / 1.5);
      for (let i = 0; i < n; i++) { const a = L.a0 + 1 + i * 1.5, [x, z] = frontPt(side, a, L.edge - 0.03); if (L.bays.some((q) => Math.abs(Math.abs(q - a) - 1) < 0.62)) continue; gryPut(s, `swim${i % 4}`, (b) => gryLit(b, () => { const c = [0x7fdcec, 0xf4f0e6, 0xffa02c, 0x7fdcec][i % 4]; gryFan(b, c, [0.5, 0, 0.1, 0.2, -0.3, 0, 0.1, -0.2], 0); gryFan(b, c, [-0.22, 0, -0.5, 0.18, -0.5, -0.18], 0); }), x, 0.62 + (i % 3) * 0.14, z, rot); }
      for (const i of used) {   // (bones on the ground of each bay that trucks use, and between the others)
        const [x, z] = frontPt(side, L.bays[i] + dw * 1.2, L.edge * 0.5);
        gryPut(s, "bones", (b) => gryLit(b, () => { for (const [c, ...p] of GRY_ART[8].slice(0, 7)) for (let j = 2; j + 3 < p.length; j += 2) b.tri(p[1] * 2.4, 0.045, p[0] * 2.4, p[j + 1] * 2.4, 0.045, p[j] * 2.4, p[j + 3] * 2.4, 0.045, p[j + 2] * 2.4, shade(c, 0.82), [0, 1, 0], true); }), x, 0, z, rot);
      }
      // Great pictures on the wall over the doors, clear of the name in its middle, and nets between them.
      const top = r.top as number, y = P + H + 1.15, mid = (L.a0 + L.a1) / 2, room = top - y - 0.4;
      if (L.deep && room > 2) for (const k of [-1, 1]) { const q = Math.min(4.6, room / 0.86), a = mid + k * ((L.a1 - L.a0) / 2 - q / 2 - 0.5); if (Math.abs(a - mid) - q / 2 > 5.6) { const j = (v + 8 + k * 3) % 17, [x, z] = frontPt(side, a, L.wall - 0.04); gryPic(s, j, GRY_ON[j][0], q, x, y + room / 2, z, rot); } }
    },
    gryStack(r, _g, s) { const h = r.h as number; gryPut(s, `stack${h}`, (b) => { b.lathe("gryStack", [[1, 0], [0.72, 1]], 0, 0, 0, 1.1, h, GRY_RED, 8); b.tubeSeg(0, h * 0.78, 0, 0.9, h * 0.14, GRY_WHITE, 8); b.tubeSeg(0, h, 0, 0.95, 0.5, GRY_TAR, 8); gryLit(b, () => gryBead(b, 0, h + 0.5, 0, 0.5, 1.1, 0xff5a30)); }, 0, r.y as number, 0); },
    gryBoat(r, _g, s) {
      const len = r.len as number, v = r.v as number, k = len / 8;
      gryPut(s, `boat${len},${v % 24}`, (b) => {
        const q = new Batch(), h = 1.75 * k, n0 = q.mark(); gryHull(q, len, 2.5 * k, h, GRY_HULLS[v % 8]); gryWorks(q, len, h * 0.82, k * (v % 3 ? 1 : 0.9), v); q.liftFrom(n0, 0.55); b.stamp(q.take(), 0, 0, 0, 0);
        for (const x of [-0.28, 0.24]) for (const f of [-1, 1]) b.boxR(x * len, 0.6, f * 0.75 * k, 0.2, 1.3, 0.2, GRY_WOOD, f * 0.35, 0, 0);
        gryLit(b, () => { for (let i = 0; i < 4; i++) gryFan(b, 0xffe08a, Array.from({ length: 12 }, (_, j) => (j % 2 ? 0.55 + h * 0.66 + Math.sin((j - 1) * Math.PI / 6) * 0.2 * k : (i * 0.15 - 0.3) * len + Math.cos(j * Math.PI / 6) * 0.2 * k)), -1.26 * k); });
      }, 0, 0.1, 0);
    },
    gryRack(r, _g, s) {
      const v = r.v as number;
      gryPut(s, `rack${v % 8}`, (b) => {
        for (const x of [-2.1, 2.1]) { b.boxR(x, 1.75, -0.3, 0.14, 3.6, 0.14, GRY_WOOD, 0.17, 0, 0); b.boxR(x, 1.75, 0.3, 0.14, 3.6, 0.14, GRY_WOOD, -0.17, 0, 0); }
        b.box(0, 3.5, 0, 4.6, 0.14, 0.14, GRY_WOOD);
        const q = new Batch(); grySwag(q, 4.1, 2.5, GRY_NETS[v % 4], 0, false); b.stamp(q.take(), 0, 3.4, -0.02, 0);
        for (const f of [-1, 1]) { const p = new Batch(); gryPaint(p, [2, 8, 14, 1][(v >> 1) % 4], 0, 0, 0, 0.8); b.stamp(p.take(), 0, 2.3, f * 0.14, f > 0 ? Math.PI : 0); }
        gryLit(b, () => { for (const x of [-2.1, 2.1]) gryBead(b, x, 3.95, 0, 0.3, 0.74, GRY_GLASS[v % 4]); });
      }, 0, CURB_H, 0);
    },
    gryPots(r, _g, s) {
      const n = r.n as number, v = r.v as number;
      if (n < 2) pavementObstacle(0, 0, 0.75);
      gryPut(s, `pots${n},${v % 4}`, (b) => {
        for (let k = 0; k < 3; k++) for (let i = 0; i < Math.max(1, n - (k > 1 ? 1 : 0)); i++) {
          const x = (i - (Math.max(1, n - (k > 1 ? 1 : 0)) - 1) / 2) * 1.14, y = 0.27 + k * 0.54;
          b.box(x, y, 0, 1.06, 0.48, 0.7, [0xd8b070, 0xc09458, 0x58a8a0][(i + k + v) % 3]); gryRect(b, 0x3a3630, x - 0.36, y - 0.14, x + 0.36, y + 0.14, -0.37);
        }
        gryLit(b, () => { for (let i = 0; i < n + 1; i++) gryBead(b, (i - n / 2) * 1.0, 1.25 - (i % 2) * 0.5, -0.5, 0.24, 0.78, [GRY_ORANGE, 0xffe04a, 0x7fdcec][(i + v) % 3], i % 2 ? 0xffffff : 0xe8452c); gryBead(b, 0, 1.95, 0, 0.3, 0.8, GRY_GLASS[v % 4]); });
      }, 0, CURB_H, 0);
    },
    gryBuoy(_r, _g, s) { pavementObstacle(0, 0, 0.8); gryPut(s, "buoyfoot", (b) => { b.cyl(0, 0.1, 0, 0.78, 0.2, 0x8c8f8a, 8); }, 0, CURB_H, 0); },
    gryVane(r, _g, s) { const h = r.h as number; gryPut(s, `vane${h}`, (b) => { b.tubeSeg(0, h / 2, 0, 0.1, h, GRY_TAR, 5); gryLit(b, () => gryBead(b, 0, h - 0.6, 0, 0.26, 0.6, 0xffc04a)); }, 0, r.y as number, 0); },
    // Its fish all swim along the kerb. They lie flat, so the crews walk over them.
    gryShoal(r, _g, s) {
      const n = r.n as number, v = r.v as number;
      gryPut(s, `shoal${n},${v % 6}`, (b) => gryLit(b, () => {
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
        gryRibs(b, h, GRY_RIB, true);
        for (const z of [-h, h]) b.cyl(0, 0.25, z, 0.62, 0.5, 0x7c8482, 7);
        gryLit(b, () => gryBead(b, 0, GRY_RIB - 1.25, 0, 0.62, 1.4, 0xffc04a)); b.box(0, GRY_RIB - 0.4, 0, 0.08, 0.5, 0.08, GRY_TAR);
      }, 0, CURB_H, 0);
      overhead(-0.8, 0.9 - h, 0.8, h - 0.9);
    },
    gryDory(r, _g, s) {
      const h = r.half as number, v = r.v as number;
      for (const z of [-h, h]) gryMast(s, z, 9.6);
      gryPut(s, `dory${h},${v % 8}`, (b) => {
        const q = new Batch(); gryHull(q, 7, 2, 1.45, GRY_HULLS[v % 8], 0xe0b070);
        gryLit(q, () => { for (const f of [-1, 1]) for (let i = 0; i < 6; i++) gryBead(q, -3 + i * 1.18, 0.82 + (i > 4 ? 0.3 : 0), f * (i === 0 ? 0.92 : i > 4 ? 0.5 : 1.12), 0.2, 0.5, i % 2 ? 0xfff0d0 : GRY_ORANGE); gryBead(q, 3.75, 1.9, 0, 0.34, 0.8, 0xffd070); gryBead(q, -3.6, 1.75, 0, 0.34, 0.8, 0x58f0a8); });
        for (const f of [-1, 1]) q.boxR(0.2, 1.75, f * 0.3, 4.6, 0.12, 0.2, 0xd0a868, 0, f * 0.12, 0.06);
        b.stamp(q.take(), 0, 6.55, 0, Math.PI / 2);
        for (const f of [-1, 1]) for (const x of [-0.5, 0.5]) { const z0 = f * 2.6, L = Math.hypot(h - 2.6, 1.6); b.boxR(x * 0.6, 8.7, (z0 + f * h) / 2, 0.07, 0.07, L, GRY_TAR, -f * Math.atan2(1.6, h - 2.6), 0, 0); }
      }, 0, CURB_H, 0);
      overhead(-1.2, -3.9, 1.2, 3.9);
    },
    gryLine(r, _g, s) {
      const h = r.half as number, v = r.v as number, K = [2, 1, 0, 14, 8, 3, 12];
      for (const z of [-h, h]) gryMast(s, z, 9.2);
      gryPut(s, `wire${h}`, (b) => { for (let i = 0; i < 4; i++) { const u0 = i / 2 - 1, u1 = u0 + 0.5, y = (u: number) => 9 - 0.45 * (1 - u * u); for (const f of [-1, 1]) { b.tri(0, y(u0), u0 * h, 0, y(u1), u1 * h, 0, y(u1) - 0.09, u1 * h, GRY_TAR, [f, 0, 0]); b.tri(0, y(u0), u0 * h, 0, y(u1) - 0.09, u1 * h, 0, y(u0) - 0.09, u0 * h, GRY_TAR, [f, 0, 0]); } } }, 0, CURB_H, 0);
      for (let i = 0; i < 5; i++) gryCutout(s, K[(v + i * 3) % 7], 1.12, 0, CURB_H + 7.75 - (i % 2) * 0.12, (i - 2) * 2.45);
      overhead(-0.5, 0.5 - h, 0.5, h - 0.5, true);
    },
    gryFloats(r, _g, s) {
      const h = r.half as number, v = r.v as number;
      for (const z of [-h, h]) gryMast(s, z, 8.3);
      cityString(s, 0, CURB_H + 8, -h, 0, CURB_H + 8, h, { hang: "lantern", colors: v % 3 === 1 ? [GRY_ORANGE, 0xfff0d0] : [GRY_GLASS[0], GRY_GLASS[1], GRY_GLASS[2]], every: 1.9, size: 1.05, sag: 0.55 });
      overhead(-0.5, -h + 0.4, 0.5, h - 0.4, true);
    },
  },
  // Its streetlight is a ship's lantern on a white mast, and two glass floats in their nets hang along the kerb.
  lamp(s, x, z, hx, hz) {
    const L = Math.hypot(hx - x, hz - z), rot = Math.atan2(-(hz - z), hx - x), c = Math.floor(hash2(x * 4, z * 4, 0x9d6) * 4);
    gryPut(s, `lamp${L.toFixed(2)},${c}`, (b) => {
      b.tubeSeg(0, 3.8, 0, 0.12, 7.6, GRY_WHITE, 5); b.tubeSeg(0, 1.2, 0, 0.17, 1, GRY_ORANGE, 5); b.box(L / 2, 7.4, 0, L + 0.5, 0.12, 0.12, GRY_WHITE); b.box(0, 5.9, 0, 0.1, 0.1, 2.1, GRY_TAR);
      gryLit(b, () => b.box(L, 6.98, 0, 0.5, 0.55, 0.5, 0xffe2a0), GRY_WARM); b.cone(L, 7.42, 0, 0.5, 0.3, GRY_TAR, 4, 0, Math.PI / 4);
      gryLit(b, () => { for (const k of [-1, 1]) gryBead(b, 0, 5.3, k * 0.95, 0.46, 0.96, GRY_GLASS[(c + (k > 0 ? 1 : 0)) % 4], shade(GRY_GLASS[(c + (k > 0 ? 1 : 0)) % 4], 0.7)); });
    }, x, CURB_H, z, rot);
  },
  markReach: 620,
  marks: () => GRY_MARKS.map((m) => {
    const f = m.name === "light" ? gryTower : m.name === "trawler" ? gryTrawler : gryGreatWhale, up = (lit: boolean) => (b: Batch) => { const n0 = b.mark(); f(b, lit); b.liftFrom(n0, m.y); };
    return { name: m.name, at: [m.x, m.z, m.rot] as [number, number, number], draw: up(false), lights: up(true) };
  }),
  movers(plan) {
    const buoys = gryOwn(plan, "gryBuoy"), vanes = gryOwn(plan, "gryVane"), light = GRY_MARKS.find((m) => m.name === "light");
    return [
      // The buoys rock on their feet as if afloat.
      ...[0, 1, 2].map((c) => { const l = buoys.filter((r) => (r.v as number) % 3 === c), col = [0xe8452c, 0x2fa878, 0xffc81e][c]; return { n: l.length, reach: 150,
        draw(b: Batch) {
          b.lathe("gryBuoy", [[0.5, 0], [0.9, 0.14], [1, 0.4], [0.94, 0.55], [0, 0.62]], 0, 0, 0, 0.78, 1.7, col, 8); b.tubeSeg(0, 0.62, 0, 0.8, 0.3, GRY_WHITE, 8);
          for (let i = 0; i < 3; i++) b.boxR(Math.sin(i * 2.094) * 0.3, 1.75, Math.cos(i * 2.094) * 0.3, 0.1, 1.7, 0.1, col, -Math.cos(i * 2.094) * 0.2, 0, Math.sin(i * 2.094) * 0.2);
          b.box(0, 2.5, 0, 0.6, 0.1, 0.6, GRY_WHITE); gryLit(b, () => gryBead(b, 0, 2.95, 0, 0.36, 0.84, [0xff6a50, 0x6affb8, 0xffe890][c]));
        },
        pose(t: number, i: number, p: MoverPose) { const r = l[i], a = i * 1.7 + c; p.x = r.at![0]; p.z = r.at![1]; p.y = CURB_H + 0.12; p.yaw = r.at![2]; p.roll = Math.sin(t * 1.5 + a) * 0.13; p.pitch = Math.sin(t * 1.15 + a * 2) * 0.1; } }; }).filter((m) => m.n),
      // The copper fish and whales swing about in the wind.
      ...[0, 1].map((c) => { const l = vanes.filter((r) => (r.v as number) % 2 === c); return { n: l.length, reach: 210,
        draw(b: Batch) {
          if (c) { const n0 = b.mark(); gryLit(b, () => gryWhale(b)); b.scaleFrom(n0, 3.6, 0, 0, 0); return; }
          for (const f of [0, Math.PI]) { const q = new Batch(); gryPaint(q, 2, f ? 0.2 : -0.2, 0, -0.02, 1.7); b.stamp(q.take(), 0, 0, 0, f); }
        },
        pose(t: number, i: number, p: MoverPose) { const r = l[i], a = i * 2.1 + c; p.x = r.at![0]; p.z = r.at![1]; p.y = (r.y as number) + (r.h as number) + 0.3; p.yaw = r.at![2] + Math.sin(t * 0.33 + a) * 0.9 + Math.sin(t * 0.9 + a) * 0.18; } }; }).filter((m) => m.n),
      // The Harbour Light's two beams go round once in 14 s after dark.
      ...(light ? [{ n: 2, beam: true, draw: (b: Batch) => moverBeam(b, 170, 1.1, 9, 0xfff0c0), pose(t: number, i: number, p: MoverPose) { p.x = light.x; p.z = light.z; p.y = light.y + GRY_BEAM; p.pitch = -Math.PI / 2 + 0.05; p.yaw = t * Math.PI * 2 / 14 + i * Math.PI; } }] : []),
    ];
  },
  smoke: (plan) => gryOwn(plan, "gryStack").map((r) => ({ x: r.at![0], y: (r.y as number) + (r.h as number) + 0.6, z: r.at![1], size: 0.9, c: 0xd4d8da })),
  // Giants of the harbour stand in the mist beyond the town: a lighthouse, a breaching whale, a skipper and a trawler,
  // where the two ways that its streets run meet the horizon. A low headland and a line of masts lie behind them.
  backdrop(b, B) {
    B.fog();
    const put = (deg: number, y: number, k: number, c: number, draw: (q: Batch) => void) => {
      const p = new Batch(), g = new Batch(), a = deg * Math.PI / 180, [x, z] = B.at(a, B.R + 30), r = Math.PI / 2 - a;
      draw(p); const m = p.take(); for (let i = 0; i < m.count * 3; i++) m.pos[i] *= k;
      g.stamp(m, x, y, z, r, 0xffffff, true); B.glow.stamp(g.take((i) => m.aux?.[i * 9 + 2] === GRY_GLOW), 0, 0, 0, 0, 0xffffff, false);
      for (let j = 0; j < m.count * 3; j += 3) for (let e = j; e < j + 3; e++) m.col[e] *= (0.76 + 0.2 * m.nrm[j + 1] + 0.12 * m.nrm[j]) * c;
      b.stamp(m, x, y, z, r, 0xffffff, false);
    };
    for (const [i, deg] of [270, 180, 90, 0].entries()) for (const [j, off] of [0, -11, 11].entries()) {
      const kind = (i + j) % 4, d = deg + off;
      if (kind === 0) put(d, 6, 2.9, 1, (q) => { gryTower(q, false); q.aux.set(0, 0, GRY_GLOW); q.box(0, 34, -0.2, 4.4, 3.4, 4.4, 0xffe890); for (const k of [-1, 1]) q.tri(0, 34, -1, k * 30, 39, -1, k * 30, 30, -1, 0xc8b06a, [0, 0, -1], true); for (const y of [9, 21]) q.box(0, y, -3.4, 1.4, 2.4, 1.6, 0xffc860); });
      else if (kind === 1) put(d, 0, 62, 1, (q) => { gryPaint(q, 16, 0, 0.75, 0, 1); });
      else if (kind === 2) put(d, 0, 66, 1, (q) => { gryPaint(q, 7, 0, 0.82, 0, 1); gryRect(q, 0xd8a020, -0.62, -0.3, 0.62, 0.1, 0.1); });
      else put(d, -2, 72, 1, (q) => { gryPaint(q, 6, 0, 0.72, 0, 1); });
    }
    const hill = B.haze(0x6f8088, 0.35), mist = B.haze(0xc4d0d4, 0.5);
    B.ridge(14, 46, 0x6f8088, B.R + 220);
    for (let i = 0; i < 64; i++) {   // masts, each with its lamp, over a bank of mist
      const a = (i + B.rnd() * 0.7) / 64 * Math.PI * 2, [x, z] = B.at(a, B.R + 90), h = 34 + B.rnd() * 34, [x1, z1] = B.at(a + 0.012, B.R + 90);
      b.box(x, h / 2, z, 1.8, h, 1.8, hill); for (const q of [b, B.glow]) q.box(x, h + 2, z, 4, 4, 4, i % 3 ? 0xd8b060 : 0x58b890);
      b.tri(x, h * 0.95, z, x, h * 0.3, z, x1, h * 0.3, z1, B.haze([0xc8603c, 0xd8d0bc, 0x4a8490][i % 3], 0.3), [-x, 0, -z]);
    }
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, [x, z] = B.at(a, B.R - 20); b.box(x, 4 + (i % 3) * 2, z, 152, 8 + (i % 3) * 4, 4, mist, -a + Math.PI / 2); }
  },
};
