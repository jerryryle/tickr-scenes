// Gray Haven's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// gray-haven-look.ts, its landmarks, backdrop, movers and smoke. Its pictures are in gray-haven-art.ts.
// Every top-level name starts with "gry", "GRY" or "Gry", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { MoverPose } from "../citymovers.ts";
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
import { GRY_ART, GRY_GROUND, GRY_ON, gryFan, gryPaint, gryRing } from "./gray-haven-art.ts";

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
// among rocks. Its lantern is GRY_LAMP m up, and its two beams reach GRY_REACH m and go round once in GRY_TURN s.
type GryEye = { x: number; y: number; z: number };
const GRY_LIGHT = { x: -690, z: -688 }, GRY_LAMP = 33, GRY_REACH = 260, GRY_TURN = 13;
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
// A beam is one sheet along +x, which its pose turns about its axis to face the camera. It is brightest along its
// middle and fades to nothing at its sides and along its length.
function gryBeam(b: Batch) {
  const p = new Batch(), N = 14, K = 12, half = (u: number) => 2 + 17 * u;
  const P = (i: number, k: number): GryP => { const u = (i / N) ** 1.5; return [u * GRY_REACH, (k / K * 2 - 1) * half(u), 0]; };
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) gryFour(p, 0xffffff, P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), [0, 0, 1]);
  gryShine(b, p, (x, r) => { const u = x / GRY_REACH, v = r / half(u); return Math.max(0, 1 - v * v) ** 1.5 * (1 - u) / (1 + 0.6 * u); });
}
// What `p` holds, in the lamp's colour, each corner as bright to the eye (0 to 1) as `light` has it, x m along and r m off
// the axis.
function gryShine(b: Batch, p: Batch, light: (x: number, r: number) => number) {
  const m = p.take();
  for (let o = 0; o < m.count * 3; o += 3) { const k = light(m.pos[o], Math.hypot(m.pos[o + 1], m.pos[o + 2])) ** 2.2; m.col[o] = k; m.col[o + 1] = k * 0.84; m.col[o + 2] = k * 0.5; }
  b.stamp(m, 0, 0, 0, 0);
}
// The glow round the lantern, a disc facing +x.
function gryGlare(b: Batch) {
  const p = new Batch(), R = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1].map((k) => k * 12), P = (a: number, r: number): GryP => [0, Math.cos(a * Math.PI / 10) * r, Math.sin(a * Math.PI / 10) * r];
  for (let i = 1; i < R.length; i++) for (let a = 0; a < 20; a++) gryFour(p, 0xffffff, P(a, R[i - 1]), P(a + 1, R[i - 1]), P(a + 1, R[i]), P(a, R[i]), [1, 0, 0]);
  gryShine(b, p, (_x, r) => 0.95 * Math.max(0, 1 - r / 12) ** 1.5);
}
// The pieces of the dressing script that a mover stands on, one kind at a time.
const gryOwn = (plan: CityPlan, k: string): Recipe[] => [...(plan.contents?.tiles.values() ?? [])].flat().filter((r) => r.k === k);

export const GRY_DRESS: CityDress = {
  draws: {
    // A wall: a house's white boards, a shop's lit band and gable, or one picture. Most walls have none of these.
    gryWall(r, _g, s) {
      const w = r.w as number, top = r.top as number, use = r.use as number, v = r.v as number;   // (use: 0 a shop's front, 1 a house, 2 another wall, 4 a shop's front whose roof has no gable)
      for (const [u, kind, ground, size, y] of r.pics as number[][]) gryPic(s, kind, ground, size, u, CURB_H + y, 0);
      if (use === 2) return;
      if (use === 1) {
        gryPut(s, `~home${w.toFixed(1)},${top.toFixed(1)}`, (b) => {
          for (const k of [-1, 1]) gryRect(b, GRY_WHITE, k * (w / 2 - 0.14) - 0.14, 0, k * (w / 2 - 0.14) + 0.14, top, -0.04);
          gryRect(b, GRY_WHITE, -w / 2, top - 0.3, w / 2, top, -0.05);
        }, 0, CURB_H, 0);
        return;
      }
      const y = Math.min(top - 0.5, 4.1), c = [GRY_ORANGE, 0x58c8e8, 0xffc81e, 0xf4ead2][v % 4];
      if (y >= 3.3) gryPut(s, `band${w.toFixed(1)},${y.toFixed(1)},${c}`, (b) => {
        gryRect(b, GRY_TAR, 0.05 - w / 2, y - 0.04, w / 2 - 0.05, y + 0.32, -0.19); gryLit(b, () => gryRect(b, c, -w / 2 + 0.1, y, w / 2 - 0.1, y + 0.22, -0.215));
      }, 0, CURB_H, 0);
      if (use === 0 && w > 6 && top < 12) {   // a false gable in boards over a shop, with a lit round window
        const W = Math.min(w - 0.6, 8), c = [GRY_RED, GRY_WHITE, 0x3f7f8c][v % 3];
        gryPut(s, `gable${W.toFixed(1)},${v % 3}`, (b) => {
          const a = W / 2, p = [-a, 0, a, 0, a, 0.9, 0, 4, -a, 0.9];
          gryFan(b, c, p, -0.12); for (let i = 2; i + 3 < p.length; i += 2) b.tri(p[0], p[1], 0.1, p[i], p[i + 1], 0.1, p[i + 2], p[i + 3], 0.1, shade(c, 0.75), [0, 0, 1]);
          for (const k of [-1, 1]) b.boxR(k * a / 2, 2.5, -0.02, Math.hypot(a, 3.1) + 0.3, 0.3, 0.5, k * (v % 3 - 1) ? GRY_WHITE : GRY_TAR, 0, 0, -k * Math.atan2(3.1, a));
          gryLit(b, () => gryFan(b, 0xffe08a, gryRing(0, 1.5, 0.85), -0.15));
          gryRect(b, c, -0.07, 0.65, 0.07, 2.35, -0.18); gryRect(b, c, -0.85, 1.43, 0.85, 1.57, -0.18);
        }, 0, top, 0);
      }
    },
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
    // A small ship's lantern on a bracket beside a house's door, lit with the streetlights.
    gryLantern(r, _g, s) {
      const x = (r.half as number) + 0.45, y = Math.min(r.h as number, 2.2) - 0.2;
      gryPut(s, `~lantern${x},${y}`, (b) => {
        b.box(x, y + 0.3, -0.12, 0.06, 0.06, 0.24, GRY_TAR); b.box(x, y - 0.19, -0.2, 0.24, 0.05, 0.24, GRY_TAR);
        gryLit(b, () => b.box(x, y, -0.2, 0.2, 0.33, 0.2, 0xffb04a)); b.cone(x, y + 0.24, -0.2, 0.2, 0.14, GRY_TAR, 4, 0, Math.PI / 4);
      }, 0, CURB_H, 0);
    },
    // A lifebuoy over a house's door, or an oar upright on either side of it.
    gryPorch(r, _g, s) {
      const v = r.v as number, w = r.half as number, h = r.h as number, c = [0xd8602a, 0xc0442e, 0x3f8a96][(v >> 1) % 3];
      gryPut(s, `~porch${w},${h},${v % 6}`, (b) => {
        if (v % 2) { gryFan(b, c, gryRing(0, h + 0.5, 0.42), -0.1); gryFan(b, 0x26343e, gryRing(0, h + 0.5, 0.22), -0.14); for (const k of [-1, 1]) { gryRect(b, GRY_WHITE, k * 0.31 - 0.1, h + 0.42, k * 0.31 + 0.1, h + 0.58, -0.12); gryRect(b, GRY_WHITE, -0.08, h + 0.5 + k * 0.31 - 0.1, 0.08, h + 0.5 + k * 0.31 + 0.1, -0.12); } }
        else for (const k of [-1, 1]) { const x = k * (w + 0.26); gryRect(b, 0xe0b070, x - 0.05, 0.2, x + 0.05, 1.5, -0.08); gryFan(b, c, [x - 0.06, 1.45, x + 0.06, 1.45, x + 0.15, 1.75, x + 0.13, 2.3, x - 0.13, 2.3, x - 0.15, 1.75], -0.1); }
      }, 0, CURB_H, 0);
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
    const buoys = gryOwn(plan, "gryBuoy"), lamp = (p: MoverPose) => { p.x = GRY_LIGHT.x; p.z = GRY_LIGHT.z; p.y = GRY_LAMP; }, turn = Math.PI * 2 / GRY_TURN;
    return [
      // The buoys rock on their feet as if afloat.
      ...[0, 1, 2].map((c) => { const l = buoys.filter((r) => (r.v as number) % 3 === c), col = [0xe8452c, 0x2fa878, 0xffc81e][c]; return { n: l.length, reach: 150,
        draw(b: Batch) {
          b.lathe("gryBuoy", [[0.5, 0], [0.9, 0.14], [1, 0.4], [0.94, 0.55], [0, 0.62]], 0, 0, 0, 0.78, 1.7, col, 8); b.tubeSeg(0, 0.62, 0, 0.8, 0.3, GRY_WHITE, 8);
          for (let i = 0; i < 3; i++) b.boxR(Math.sin(i * 2.094) * 0.3, 1.75, Math.cos(i * 2.094) * 0.3, 0.1, 1.7, 0.1, col, -Math.cos(i * 2.094) * 0.2, 0, Math.sin(i * 2.094) * 0.2);
          b.box(0, 2.5, 0, 0.6, 0.1, 0.6, GRY_WHITE); gryLit(b, () => gryBead(b, 0, 2.95, 0, 0.36, 0.84, [0xff6a50, 0x6affb8, 0xffe890][c]));
        },
        pose(t: number, i: number, p: MoverPose) { const r = l[i], a = i * 1.7 + c; p.x = r.at![0]; p.z = r.at![1]; p.y = CURB_H + 0.12; p.yaw = r.at![2]; p.roll = Math.sin(t * 1.5 + a) * 0.13; p.pitch = Math.sin(t * 1.15 + a * 2) * 0.1; } }; }).filter((m) => m.n),
      // The lighthouse's two opposite beams, and the glare round its lantern, which swells as either swings past the camera.
      { n: 2, beam: true, draw: gryBeam, pose(t: number, i: number, p: MoverPose, eye: GryEye) { lamp(p); p.yaw = t * turn + i * Math.PI; p.roll = Math.atan2(p.y - eye.y, (eye.x - p.x) * Math.sin(p.yaw) + (eye.z - p.z) * Math.cos(p.yaw)); } },
      { beam: true, draw: gryGlare, pose(t: number, _i: number, p: MoverPose, eye: GryEye) { lamp(p); p.yaw = Math.atan2(p.z - eye.z, eye.x - p.x); p.scale = 0.7 + 1.3 * Math.abs(Math.cos(t * turn - p.yaw)) ** 60; } },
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
