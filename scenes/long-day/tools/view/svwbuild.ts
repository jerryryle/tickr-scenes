// The surreal town's works district (tools/view.ts): old works of ochre, sand and rust that go soft and come apart, dense in
// block A (x -60 to 0), sparse in block B (18 to 78) and one at a time on the plain beyond it. This is the one district where matter sags.
//   make view VIEW='svwbuild cam=low t=4; svwbuild cam=follow t=4; svwbuild cam=low t=4 night=1'
// Each building is built square and true in a Batch, with its windows and doors, and is then bent whole by a warp (svwbkit.ts),
// so that its trim sags with its walls. What moves is posed from t alone.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svgrLight, svgrStreet } from "./svground.ts";
import { svskMaterial } from "./svsky.ts";
import { SvwbWall, svwbBake, svwbBall, svwbBar, svwbBox, svwbClamp, svwbCrutch, svwbEase, svwbLit, svwbShade, svwbSheet, svwbWarp } from "./svwbkit.ts";
import type { SvwbP } from "./svwbkit.ts";

const SVWB_INK = { sand: 0xc9a873, ochre: 0xb0824a, rust: 0x7a4632, umber: 0x63504a, putty: 0xcfc4ac, chalk: 0xe0d9c8, lead: 0x565c62, slate: 0x43484f, iron: 0x3a3e42, wood: 0x8a7055,
  green: 0x26362f, oxblood: 0x5a2a28, brass: 0xc09a4a, dark: 0x241f1c, cloud: 0xf4f6f8, apple: 0x7fa83a, glow: 0xffd98a };
const SVWB_G = 0.13;   // m: the lots' ground
export const SVWB_CAST: [number, number] = [2.1, -0.42];   // how far a point throws its shadow along x and z for each metre of its height
const { PI: SVWB_PI, sin: svwbSin, cos: svwbCos, exp: svwbExp, abs: svwbAbs } = Math;

// Triangles filled with noon sky (svsky.ts), in the district's own place.
class SvwbSky {
  pos: number[] = [];
  fan(P: SvwbP[]) { for (let i = 2; i < P.length; i++) this.pos.push(...P[0], ...P[i - 1], ...P[i]); }
}
interface SvwbParts { a: Batch; b: Batch; far: Batch; glow: Batch; sky: SvwbSky }

// ---- Block A ----
// The warehouse that hangs like heavy cloth, x -59 to -38 on the left. Three giant crutches hold up its eave, and between them wall and roof sag in one.
function svwbCloth(b: Batch) {
  const I = SVWB_INK, m = b.mark(), X = -59, W = 21, D = 10, H = 7.6, R = 2.7, st = 0.95, F = SvwbWall.front(b, -1, X, st), K = [3.6, 10.6, 17.6];
  const z = (d: number) => -9.4 - d;
  svwbSheet(b, 32, 11, (u, v) => [X + u * W, v * H, z(0)], I.ochre, [0, 0, 1]);
  const gable = (x: number, nu: number, nv: number, out: SvwbP) => svwbSheet(b, nu, nv, (u, v) => [x, v * (H + R * (1 - svwbAbs(2 * u - 1))), z(u * D)], I.ochre, out);
  gable(X, 16, 12, [-1, 0, 0]); gable(X + W, 6, 6, [1, 0, 0]);
  const o = 0.6; svwbSheet(b, 34, 9, (u, v) => [X - 0.45 + u * (W + 0.9), H + R + 0.12 - (R + 0.36) * v, z(D / 2 - (D / 2 + o) * v)], (_u, v) => Math.floor(v * 9) % 3 === 2 ? 0x6b3c2b : I.rust, [0, 1, 0.5]);
  svwbSheet(b, 14, 4, (u, v) => [X - 0.45 + u * (W + 0.9), H + R + 0.12 - (R + 0.36) * v, z(D / 2 + (D / 2 + o) * v)], I.rust, [0, 1, -0.5]);
  F.box(-0.5, W + 0.5, H - 0.42, H - 0.1, 0, o + 0.05, I.chalk); F.box(0, W, 0, 0.7, 0, 0.14, I.umber); F.box(0, W, 5.55, 5.85, 0, 0.12, 0x8d6638);
  for (const [i, u] of [2.0, 5.4, 8.7, 12.4, 19.2].entries()) F.win(u, 1.9, 1.7, 2.4, { arch: true, lit: i % 2 === 1 || i === 4, trim: I.chalk, rows: 2 });
  F.box(14.1, 17.5, 0, 4.4, 0, 0.16, I.chalk); F.box(14.4, 17.2, 0.1, 4.1, 0.16, 0.26, I.green); for (let i = 1; i < 5; i++) F.box(14.4 + i * 0.56 - 0.04, 14.4 + i * 0.56 + 0.04, 0.1, 4.1, 0.26, 0.31, 0x4c5a52);
  const G = SvwbWall.flank(b, -1, X, st); G.win(2.7, 2.1, 1.6, 2.4, { arch: true, lit: true, trim: I.chalk }); G.win(7.3, 2.1, 1.6, 2.4, { arch: true, trim: I.chalk }); G.disc(5, 7.6, 0.95, 0.12, I.chalk, true); G.disc(5, 7.6, 0.68, 0.16, 0x38424a, true);
  // How far the cloth has dropped at the height of the eave, a m along the front: nothing at a crutch, most half way to the next, and it falls free past the last one.
  const drop = (a: number) => {
    if (a < K[0]) return 3.3 * ((K[0] - a) / 4) ** 1.5; if (a > K[2]) return 2.2 * ((a - K[2]) / 4) ** 1.5;
    const t = ((a - K[0]) % 7) / 7; return 2.7 * (4 * t * (1 - t)) ** 0.8;
  };
  svwbWarp(b, m, (x, y, zz) => {
    const a = x - X, d = -9.4 - zz, q = drop(a), back = 1 - 0.5 * svwbClamp(d / D), h = Math.max(0, y) / H, hy = h < 1 ? h ** 1.4 : 1 + (h - 1) * 0.15, k = Math.max(0, h < 1 ? svwbSin(SVWB_PI * h) : 0);
    // Folds run out from each crutch's head, and the cloth that has dropped bellies out low down and lies on the ground.
    let fold = 0; for (const c of K) { const u = a - c, v = H - y, r = Math.hypot(u, v); fold += 0.26 * svwbCos(Math.atan2(u, Math.max(0.01, v)) * 11) * svwbExp(-((r - 2.6) ** 2) / 5); }
    const belly = q * 0.34 * k + 0.75 * svwbExp(-Math.max(0, y) / 0.55) * (0.5 + q * 0.28) * (1 + 0.45 * svwbSin(a * 2.3)), near = svwbExp(-Math.max(0, d) / 0.9), end = svwbExp(-Math.max(0, a) / 0.8), ripple = 0.16 * svwbSin(d * 2.1) * k;
    return [x - end * (q * 0.3 * k + 0.6 * svwbExp(-Math.max(0, y) / 0.55) + ripple), y - q * back * hy + 0.1 * (1 - svwbClamp(h * 4)), zz + near * (belly + fold * k)];
  });
  svwbBake(b, m);
  for (const c of K) svwbCrutch(b, [X + c + 0.25, SVWB_G, -7.75], [X + c, H - 0.62, -8.62], 1.7, 0.2);
  svwbCrutch(b, [X - 1.7, SVWB_G, z(5.6)], [X - 0.3, H + R - 3.15, z(5)], 1.6, 0.2, true);
}
// The store built as a chest of drawers, x -35 to -25 on the left. Its shop is in the plinth, and three of its drawers slide (svwbDrawers).
const SVWB_CHEST = { x: -35, w: 9.8, d: 8.5, rows: [[3.5, 5.5], [5.7, 7.72], [7.92, 9.5]],
  drawers: [[0, 0.55, 9.25], [1, 0.55, 3.75], [2, 4.98, 9.25], [1, 3.92, 9.25], [2, 0.55, 4.82]], out: [2.1, 2.7, 2.7] };   // (each drawer's row and its sides; the first three slide, `out` m)
function svwbChest(b: Batch) {
  const I = SVWB_INK, m = b.mark(), { x, w, d, rows } = SVWB_CHEST, F = SvwbWall.front(b, -1, x), body = 0x6e4a36, H = 9.75;
  svwbBox(b, [x, 0.55, -9.4], [x + w, H, -9.4 - d], body); svwbBox(b, [x - 0.35, H, -9.0], [x + w + 0.35, H + 0.42, -9.75 - d], I.umber); svwbBox(b, [x - 0.12, H - 0.18, -9.22], [x + w + 0.12, H, -9.52 - d], I.sand);
  for (const u of [0.55, w - 0.55]) for (const q of [0.35, d - 0.5]) b.lathe("svwbBun", [[0.55, 0], [0.9, 0.25], [1, 0.55], [0.8, 0.85], [0.7, 1]], x + u, SVWB_G - 0.02, -9.4 - q, 0.62, 0.6, I.umber, 12);
  F.box(0, w, 3.12, 3.4, 0, 0.3, I.sand); F.box(-0.1, 0.42, 0.55, H, 0, 0.16, I.umber); F.box(w - 0.42, w + 0.1, 0.55, H, 0, 0.16, I.umber); F.box(0, w, 0.5, 0.8, 0, 0.2, I.umber);
  F.win(2.6, 1.15, 2.8, 1.7, { lit: true, trim: I.sand, cols: 3, rows: 2 }); F.win(7.9, 1.15, 1.9, 1.7, { lit: true, trim: I.sand, cols: 2, rows: 2 }); F.box(4.75, 5.95, 0.3, 2.95, 0, 0.2, I.sand); F.box(4.92, 5.78, 0.3, 2.75, 0.2, 0.26, I.green); F.box(4.6, 6.1, 0.12, 0.34, 0, 0.8, I.sand);
  // (The dark of each opening, which a drawer's front covers while it is shut.)
  for (const [i, u0, u1] of SVWB_CHEST.drawers) F.box(u0, u1, ...(rows[i] as [number, number]), 0, 0.03, I.dark);
  const W2 = SvwbWall.flank(b, -1, x); for (const y of [4.1, 7.0]) for (const u of [2.3, 6]) W2.win(u, y, 1.2, 1.7, { lit: u > 4, trim: I.sand }); W2.box(0.5, d - 0.5, 3.12, 3.4, 0, 0.1, I.sand);
  // The two drawers that stay shut.
  for (const [i, u0, u1] of SVWB_CHEST.drawers.slice(3)) svwbDrawer(b, u0, u1, rows[i][0], rows[i][1]);
  svwbBake(b, m);
}
function svwbDrawer(b: Batch, u0: number, u1: number, y0: number, y1: number, lit = false) {
  const I = SVWB_INK, F = SvwbWall.front(b, -1, SVWB_CHEST.x), m = (u0 + u1) / 2, h = y1 - y0, wide = u1 - u0 > 6;
  F.box(u0, u1, y0, y1, 0.03, 0.2, 0xa8743e); F.box(u0 + 0.14, u1 - 0.14, y0 + 0.14, y1 - 0.14, 0.2, 0.25, 0xc48f50);
  const O = SvwbWall.front(b, -1, SVWB_CHEST.x, undefined, 9.15); for (const u of wide ? [m - 1.5, m, m + 1.5] : [m]) O.win(u, y0 + 0.44, 0.95, h - 0.78, { lit, trim: I.chalk, rows: 1 });
  for (const s of [-1, 1]) { const p = F.at(m + s * (wide ? 3.1 : 1.35), (y0 + y1) / 2, 0.45); svwbBall(b, p, [0.3, 0.3, 0.24], 0xe2bb62, 10, 6); }
}
// The three that slide out over the pavement in turn, each with one large thing in it: a bed with a sleeper, an apple that fills its drawer, and cloud.
function svwbDrawers(ctx: ViewCtx) {
  const I = SVWB_INK, { x, rows, drawers, out } = SVWB_CHEST;
  return [0, 1, 2].map((k) => {
    const b = new Batch(), [i, u0, u1] = drawers[k], [y0, y1] = rows[i], long = out[k];
    svwbDrawer(b, u0, u1, y0, y1, k === 0);
    // (Its box is behind its front, so it is inside the store while the drawer is shut. Its sides are low, to show what it holds.)
    const bx = (p: number, q: number, h0: number, h1: number, d0: number, d1: number, c: number) => svwbBox(b, [x + p, y0 + h0, -9.4 - d0], [x + q, y0 + h1, -9.4 - d1], c);
    bx(u0 + 0.06, u1 - 0.06, 0.05, 0.15, 0, long + 0.4, 0xcaa878); for (const u of [u0 + 0.06, u1 - 0.18]) bx(u, u + 0.12, 0.1, 0.34, 0, long + 0.4, 0xb98f5e);
    if (k === 0) {
      // The bed fills the drawer, the pillow at the end that the traffic comes from.
      const a = x + u0, z = -9.4 - 1.05, y = y0, body = (px: number, r: SvwbP, py: number, c: number) => svwbBall(b, [a + 8.6 - px, y + py, z], r, c, 12, 6);
      svwbLit(b, true, () => {
        bx(u0 + 0.3, u0 + 8.3, 0.15, 0.4, 0.15, 1.95, 0x5a3c28); bx(u0 + 0.3, u0 + 8.25, 0.4, 0.78, 0.18, 1.92, I.chalk); bx(u0 + 8.25, u0 + 8.45, 0.15, 1.5, 0.1, 2.0, 0x5a3c28);
        svwbSheet(b, 10, 8, (u, v) => { const t = (v - 0.5) * 2, e = 1 - t * t, l = u * 5.9; return [a + 8.28 - l, y + (svwbAbs(t) > 0.99 ? 0.42 : 0.8) + e * (0.3 + 0.34 * svwbExp(-(((l - 0.6) / 0.5) ** 2)) + 0.62 * svwbExp(-(((l - 5) / 1.5) ** 2))), z + t * 0.95]; }, 0x9a3a34, [0, 1, 0]);
        bx(u0 + 2.3, u0 + 2.85, 0.76, 0.98, 0.12, 1.98, 0xf0eadc); body(7.55, [0.75, 0.2, 0.9], 0.86, 0xf6f1e6); body(6.95, [0.6, 0.5, 0.5], 1.38, 0xe0ab84); svwbBall(b, [a + 1.42, y + 1.46, z - 0.14], [0.52, 0.5, 0.52], 0x7a4a2c, 12, 6); svwbBall(b, [a + 1.85, y + 1.42, z + 0.52], [0.13, 0.1, 0.14], 0xd09a74, 8, 4);   // (the sleeper is turned towards the road)
      }, -6);
    } else if (k === 1) {
      const c: SvwbP = [x + (u0 + u1) / 2, y0 + 0.16, -9.4 - 1.35], P = [[0, 0.1], [0.3, 0.02], [0.6, 0.06], [0.88, 0.32], [1, 0.62], [0.88, 0.9], [0.56, 1], [0.22, 0.93], [0, 0.84]], N = P.length - 1;
      svwbLit(b, true, () => { svwbSheet(b, 18, N, (u, v) => { const [q, h] = P[Math.round(v * N)], a = u * SVWB_PI * 2; return [c[0] + svwbCos(a) * q * 1.48, c[1] + h * 1.78, c[2] + svwbSin(a) * q * 1.28]; }, (u, v) => u > 0.42 && u < 0.6 && v > 0.55 && v < 0.75 ? 0xb4cf74 : v < 0.3 ? 0x6b9030 : I.apple, true); svwbBar(b, [c[0], c[1] + 1.45, c[2]], [c[0] + 0.12, c[1] + 1.84, c[2]], 0.07, 0.09, 0x4a3826, 5); }, -6);
    } else for (const [u, v, h, q] of [[0.8, 1.1, 0.75, 0.85], [2.1, 1.25, 1.05, 1.15], [3.4, 1.1, 0.8, 0.9]]) svwbLit(b, true, () => svwbBall(b, [x + u0 + u, y0 + h, -9.4 - v], [q, q * 0.78, q * 0.95], 0xe4e9ee, 12, 7), -6);
    svwbBake(b); const mesh = b.build(ctx.mats.facade())!; mesh.name = `svwb-drawer-${k}`; return mesh;
  });
}
// How far drawer k is out at t, from 0 to 1. Each is out for a good half of its 15 s, and the bed and the apple over it take turns.
const svwbOut = (t: number, k: number) => { const c = (((t + 2.5 + [0, 7.5, 11.5][k]) % 15) + 15) % 15; return svwbEase(c / 3) * (1 - svwbEase((c - 8) / 3)); };

// The works whose chimney has gone limp, x -22 to -2 on the left. The stack comes up behind the roof, bends over it, dents the parapet and hangs down the front, still smoking.
const SVWB_LIMP: SvwbP[] = [[-8.4, 0, -17.2], [-8.4, 4, -17.2], [-8.4, 7.6, -17.2], [-8.5, 10.4, -16.8], [-8.7, 12.3, -15.6], [-9.0, 12.9, -13.7], [-9.3, 12.2, -11.7], [-9.55, 10.6, -10], [-9.7, 8.7, -9.0], [-9.8, 6.6, -8.4], [-9.9, 4.8, -8.35], [-10.1, 3.5, -8.15]];
function svwbLimp(b: Batch) {
  const I = SVWB_INK, m = b.mark(), X = -22, W = 20, D = 11, H = 6.6, F = SvwbWall.front(b, -1, X, 1.1), wall = 0x8d5a40;
  F.box(0, W, 0, H, -0.4, 0, wall); svwbBox(b, [X, 0, -9.7], [X + 0.4, H, -9.4 - D], wall, 1.4); svwbBox(b, [X + W - 0.4, 0, -9.7], [X + W, H, -9.4 - D], wall);
  F.box(-0.15, W + 0.15, H, H + 0.4, -0.5, 0.3, I.sand); F.box(0, W, 0, 0.8, 0, 0.14, I.umber); F.box(0, W, 5.0, 5.25, 0, 0.14, I.sand);
  for (let i = 0; i <= 5; i++) F.box(i * 4 - (i === 5 ? 0.5 : i ? 0.25 : 0), i * 4 + (i === 0 ? 0.5 : i < 5 ? 0.25 : 0), 0, H, 0, 0.24, 0x9c6648);
  for (const i of [0, 1, 3, 4]) F.win(i * 4 + 2, 1.7, 2.3, 2.7, { lit: i !== 1, trim: I.sand, cols: 3, rows: 3, bar: I.iron });
  F.door(10, 0.15, 1.7, 2.5, I.green, I.sand);
  const G = SvwbWall.flank(b, -1, X); for (const u of [3, 7.8]) G.win(u, 1.7, 2, 2.7, { lit: u < 5, trim: I.sand, cols: 3, rows: 3, bar: I.iron });
  // The saw-tooth roof, whose steep sides are glass and face back along the road.
  for (let i = 0; i < 5; i++) {
    const x0 = X + i * 4 + 0.1, y0 = H - 0.5, y1 = H + 2.1, z0 = -9.95, z1 = -9.4 - D;
    svwbLit(b, true, () => svwbSheet(b, 1, 1, (u, v) => [x0 + v * 0.5, y0 + (y1 - y0) * v, z0 + (z1 - z0) * u], 0x55626a, [-1, 0.2, 0])); for (let k = 0; k <= 5; k++) svwbBox(b, [x0 - 0.02, y0, z0 + (z1 - z0) * k / 5 - 0.08], [x0 + 0.52, y1, z0 + (z1 - z0) * k / 5 + 0.08], I.iron);
    svwbSheet(b, 4, 4, (u, v) => [x0 + 0.5 + v * 3.5, y1 + (y0 - y1) * v, z0 + (z1 - z0) * u], 0x6a5048, [0.5, 1, 0]); b.tri(x0, y0, z0, x0 + 4, y0, z0, x0 + 0.5, y1, z0, wall, [0, 0, 1]);
  }
  // The stack's weight has pressed the parapet and the roof down under it.
  svwbWarp(b, m, (x, y, z) => { const k = svwbExp(-(((x + 9.55) / 2.1) ** 2)) * svwbEase((y - 3.4) / 3.4) * svwbExp(-Math.max(0, -9.4 - z) / 6), s = -svwbExp(-(((x + 9.55) / 2.4) ** 2)) * svwbExp(-(((y - 5.8) / 1.3) ** 2)) * (z > -10 ? 0.45 : 0); return [x, y - 1.15 * k, z - s]; });
  svwbStack(b); svwbBake(b, m);
}

// The stack: square brickwork with its corners cut, wider at its root, laid in courses whose bricks break joint, with a string course and a stepped stone cap.
function svwbStack(b: Batch) {
  const I = SVWB_INK, n = 54, line = new THREE.CatmullRomCurve3(SVWB_LIMP.map((p) => new THREE.Vector3(...p)), false, "centripetal").getSpacedPoints(n), T = new THREE.Vector3(), U = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3(), brick = [0x964f39, 0x83432f, 0x8d4935, 0xa35d44, 0x894731], stone = 0xd2bf97;
  const rings = line.map((p, i) => { T.subVectors(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)]).normalize(); U.addScaledVector(T, -U.dot(T)).normalize(); V.crossVectors(T, U); return { p, T: T.clone(), U: U.clone(), V: V.clone() }; });
  // Stations along it: which ring, m on past it, its half width, and the stone it is of, if it is not brick.
  const S: [number, number, number, number][] = []; for (let i = 0; i < n - 3; i++) { const bend = svwbExp(-(((i - 25) / 7) ** 2)) + svwbExp(-(((i - 39) / 5) ** 2)); S.push([i, 0, (1.62 - 0.55 * svwbEase(i / 30) - 0.05 * i / n) * (1 + 0.022 * bend * (i % 2 ? 1 : -1)), 0]); }
  const band = (i: number, w: number, long: number, c: number) => { const e = S[S.length - 1][2]; S.push([i, 0, w, c], [i, long, w, c]); if (i < n - 3) S.push([i, long, e, 0]); };
  band(n - 3, 1.22, 0.3, stone); band(n - 2, 1.42, 0.36, 0xc2ad84); band(n - 1, 1.62, 0.5, stone); S.push([n - 1, 0.5, 1.16, stone], [n - 1, 0.2, 1.08, I.dark]);
  const cut = 0.24, N = S.length - 1, at = (k: number, x: number, y: number): SvwbP => { const [i, on, w] = S[k], { p, T: t, U: a, V: c } = rings[i]; return [p.x + (a.x * x + c.x * y) * w + t.x * on, p.y + (a.y * x + c.y * y) * w + t.y * on, p.z + (a.z * x + c.z * y) * w + t.z * on]; };
  for (let side = 0; side < 8; side++) {
    const q = side >> 1, c = [1, 0, -1, 0][q], e = [0, 1, 0, -1][q], h = 1 - cut, [p0, p1] = side % 2 ? [[c - e * h, e + c * h], [c * h - e, e * h + c]] : [[c + e * h, e - c * h], [c - e * h, e + c * h]], cells = side % 2 ? 1 : 6;
    // (Each length has corners of its own where the width steps, so that the steps' edges are sharp.)
    const steps = [0, n - 4, ...Array.from({ length: N - n + 4 }, (_, k) => n - 3 + k)]; for (let g = 0; g + 1 < steps.length; g++) { const [k0, k1] = [steps[g], steps[g + 1]], rows = k1 - k0; svwbSheet(b, cells, rows, (u, v) => at(k0 + Math.round(v * rows), p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u), (u, v) => { const k = k0 + Math.floor(v * rows), col = Math.floor((u * cells + k % 2) / 2); return S[k + 1][3] || (k === 33 || k === 34 ? stone : brick[(k * 7 + col * 3 + side * 2) % 5]); }, false); }
  }
  const e = S[N], { p, T: t, U: a, V: c } = rings[e[0]], h = 1.06; b.quad(...([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [p.x + (a.x * x + c.x * y) * h + t.x * e[1], p.y + (a.y * x + c.y * y) * h + t.y * e[1], p.z + (a.z * x + c.z * y) * h + t.z * e[1]]) as [number[], number[], number[], number[]]), I.dark, -1);
}

// The bakery works cut like a loaf, x -59 to -33 on the right: a round-topped shed with noon sky for its crumb, one slice parted from it and one fallen flat.
function svwbLoaf(b: Batch, sky: SvwbSky) {
  const I = SVWB_INK, m = b.mark(), D = 11, E = 5.0, T = 8.3;
  // The outline of its section from the front's foot, up, over the round roof and down the back: [d into the lot, y].
  const N = 18, line: [number, number][] = [[0, 0], [0, 1.7], [0, 3.4]]; for (let i = 0; i <= N; i++) { const a = SVWB_PI * (1 - i / N); line.push([D / 2 + svwbCos(a) * (D / 2 + 0.35 * svwbSin(a)), E + (T - E) * svwbSin(a) ** 0.8]); } line.push([D, 2.5], [D, 0]);
  const inset = line.map(([d, y]): [number, number] => [D / 2 + (d - D / 2) * 0.93, 0.32 + (y - 0.2) * 0.925]);
  // One length of it, `long` m along x from u = 0, put in its place by `to`. Its ends show the sky inside a crust.
  const part = (long: number, to: (u: number, y: number, d: number) => SvwbP, fit: (F: SvwbWall) => void) => {
    const m0 = b.mark(), n = line.length - 1, at = (P: [number, number][], u: number, k: number): SvwbP => { const i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i; return [u, P[i][1] + (P[i + 1][1] - P[i][1]) * f, 9.4 + P[i][0] + (P[i + 1][0] - P[i][0]) * f]; };
    svwbSheet(b, 1, n, (u, v) => at(line, u * long, v), (_u, v) => v * n < 3 || v * n > n - 2 ? I.rust : 0x5c4238, true);
    svwbBox(b, [0, 0, 9.4], [long, 0.02, 9.4 + D], 0x5c4238);
    for (const [u, out] of [[0, -1], [long, 1]]) { svwbSheet(b, n, 1, (k, v) => at(v < 0.5 ? line : inset, u, k), 0xdcc79a, [out, 0, 0]); svwbSheet(b, 6, 1, (k, v) => [u, v * 0.32, 9.4 + D * k], 0xdcc79a, [out, 0, 0]); }
    fit(SvwbWall.front(b, 1, 0)); svwbWarp(b, m0, (x, y, z) => to(x, y, z - 9.4));
    const e = 0.02; for (const u of [-e, long + e]) sky.fan(inset.map(([d, y]) => to(u, y, d)));
  };
  const X = -46.2;
  part(12.6, (u, y, d) => [X + u, y + SVWB_G, 9.4 + d], (F) => {
    F.box(0, 12.6, 0, 0.7, 0, 0.12, I.umber); F.box(0, 12.6, 4.72, 5.0, 0, 0.3, I.sand);
    for (const u of [2.2, 6.3, 10.4]) { svwbBox(b, [u - 0.9, T - 0.5, 9.4 + D / 2 - 1.1], [u + 0.9, T + 0.75, 9.4 + D / 2 + 1.1], I.sand); svwbBox(b, [u - 1.15, T + 0.75, 9.4 + D / 2 - 1.4], [u + 1.15, T + 1, 9.4 + D / 2 + 1.4], I.umber); svwbLit(b, true, () => svwbBox(b, [u - 0.93, T, 9.4 + D / 2 - 0.8], [u - 0.9, T + 0.55, 9.4 + D / 2 + 0.8], 0x38424a)); }
    F.door(2.1, 0.1, 1.5, 2.4, I.oxblood, I.sand); for (const [i, u] of [5.1, 7.9, 10.7].entries()) F.win(u, 1.4, 1.6, 2.1, { arch: true, lit: i !== 1, trim: I.sand });
  });
  const lean = 0.13, c = svwbCos(lean), s = svwbSin(lean);   // (the parted slice leans back along the road)
  part(1.9, (u, y, d) => [-49.6 + u * c - y * s, SVWB_G + y * c + u * s, 9.4 + d - 0.25], (F) => { F.box(0, 1.9, 0, 0.7, 0, 0.12, I.umber); F.box(0, 1.9, 4.72, 5.0, 0, 0.3, I.sand); F.win(0.95, 1.4, 0.9, 2.1, { arch: true, lit: true, trim: I.sand }); });
  part(1.7, (u, y, d) => [-51.6 - y, SVWB_G + 0.02 + u, 9.75 + d], (F) => { F.box(0, 1.7, 4.72, 5.0, 0, 0.3, I.sand); F.win(0.85, 1.5, 0.85, 2.1, { arch: true, trim: I.sand }); });
  svwbBake(b, m);
}

// The counting house that melts over the kerb, x -29.5 to -18.5 on the right. Its top still stands, and below it wall, windows and door run down and out.
function svwbMelt(b: Batch) {
  const I = SVWB_INK, m = b.mark(), X = -29.5, W = 11, D = 9.5, H = 9.6, st = 0.75, F = SvwbWall.front(b, 1, X, st), G = SvwbWall.flank(b, 1, X, st), wall = I.sand;
  svwbSheet(b, 24, 20, (u, v) => [X + u * W, v * v * H * 0.4 + v * H * 0.6, 9.4], wall, [0, 0, -1]); svwbSheet(b, 14, 20, (u, v) => [X, v * v * H * 0.4 + v * H * 0.6, 9.4 + u * D], wall, [-1, 0, 0]); svwbSheet(b, 6, 6, (u, v) => [X + W, v * H, 9.4 + u * D], wall, [1, 0, 0]);
  F.box(-0.35, W + 0.35, H - 0.5, H, 0, 0.5, I.umber); G.box(-0.5, D, H - 0.5, H, 0, 0.35, I.umber); svwbSheet(b, 12, 8, (u, v) => [X - 0.35 + u * (W + 0.7), H + 1.5 * svwbSin(SVWB_PI * v) ** 0.6, 8.9 + v * (D + 0.8)], I.slate, [0, 1, 0]);
  F.box(0, W, 3.3, 3.6, 0, 0.15, I.umber); for (const y of [4.2, 6.9]) for (const [i, u] of [1.9, 5.5, 9.1].entries()) F.win(u, y, 1.35, 1.75, { lit: (i + (y > 5 ? 1 : 0)) % 2 === 0, trim: I.umber, bar: I.putty });
  F.win(2.1, 1.2, 1.7, 1.7, { lit: true, trim: I.umber, bar: I.putty }); F.win(8.9, 1.2, 1.7, 1.7, { trim: I.umber, bar: I.putty }); F.box(4.6, 6.4, 0, 2.95, 0, 0.14, I.umber); F.box(4.85, 6.15, 0, 2.7, 0.14, 0.2, I.oxblood);
  for (const y of [1.4, 4.2, 6.9]) for (const u of [2.6, 6.6]) G.win(u, y, 1.3, 1.75, { lit: y === 4.2, trim: I.umber, bar: I.putty });
  svwbWarp(b, m, (x, y, z) => {
    const a = x - X, d = z - 9.4, near = svwbExp(-Math.max(0, d) / 2.2), side = svwbExp(-Math.max(0, a) / 1.6), h = Math.max(0, y);
    // It has run most in two tongues, `r` strong. The drop is greatest at 2.6 m up, so what is over that is drawn out and what is under it is pressed flat.
    const r = 0.62 + 0.38 * svwbCos((a - 3.4) * 1.05), low = 1.45 * svwbExp(-(((h - 2.6) / (h > 2.6 ? 3.4 : 1.5)) ** 2)) * (h / (h + 0.25)) * r, sag = 0.75 * svwbClamp((h - 5) / 4) * svwbSin(SVWB_PI * svwbClamp(a / W)) ** 2;
    const run = (2.35 + 1.55 * r) * svwbExp(-((h / 1.25) ** 1.5)) + 0.75 * r * svwbExp(-(((h - 3.4) / 1.7) ** 2));
    const lip = svwbClamp((9.4 - (z - run * near) - 3.35) / 0.45);   // (0 on the pavement, 1 past the kerb, where the wax hangs into the gutter)
    return [x - side * (1.5 * svwbExp(-((h / 1.2) ** 1.5)) + 0.3 * svwbExp(-(((h - 3.4) / 1.7) ** 2))), Math.max(0.02, SVWB_G + y - (low + sag) * Math.max(near, side * 0.7)) - 0.12 * lip * svwbExp(-h), z - run * near];
  });
  svwbBake(b, m);
}

// ---- Soft clocks ----
// A clock face hung over an edge. `at` takes a point of the flat face (p to its right, q up it) and a height over its skin to a place.
type SvwbHang = (p: number, q: number, o: number) => SvwbP;
interface SvwbClock { hang: SvwbHang; r: number; start: number; rate: number }   // its radius, the time it shows at t = 0 (minutes) and its minutes for each second
// Over an edge `along` m on, at height `y`: the front hangs `out` from the edge, bends round it with radius `bend`, and lies back on what is behind. `far` tells how a place is made from (along, out, y).
function svwbHang(place: (p: number, out: number, y: number) => SvwbP, y: number, bend: number, over: number, slack: number, behind = 0): SvwbHang {
  const raw = (p: number, q: number, o: number): SvwbP => {
    const s = q - over, quarter = bend * SVWB_PI / 2, w = 0.16 * svwbSin(p * 2.2 + 0.6) * svwbClamp(-s / 2);
    if (s > 0) { const drop = behind ? Math.min(1, s / 0.9) : 0; return place(p, -s * (1 - drop * behind) , y + bend + o - drop * behind * s); }
    if (s > -quarter) { const a = -s / bend; return place(p, svwbSin(a) * (bend + o), y + svwbCos(a) * (bend + o)); }
    const h = -s - quarter; return place(p * (1 + 0.1 * svwbSin(Math.min(3, h))) + 0.02 * h * h, bend + o + w + 0.05 * h, y - h * slack);
  };
  return raw;
}
// A white enamel one with a flat iron rim, or with `gold` a cream one with a round gold rim.
function svwbClockFace(b: Batch, { hang, r }: SvwbClock, gold = false) {
  const polar = (a: number, k: number, o: number) => hang(svwbSin(a) * r * k, svwbCos(a) * r * k, o), up: SvwbP = [0, 0, 0];
  const pa = hang(-0.1, -r * 0.6, 0), pb = hang(0.1, -r * 0.6, 0), pc = hang(0, -r * 0.6, 0.2); pc.forEach((x, i) => { up[i] = x - (pa[i] + pb[i]) / 2; });
  // (Drawn in strips across, so that each strip bends round the edge; the outline is cut from the strips.)
  const strips = 18, disc = (o: number, way: SvwbP, c: number) => svwbSheet(b, 8, strips, (u, v) => { const q = -svwbCos(v * SVWB_PI) * r, w = Math.sqrt(Math.max(0, r * r - q * q)); return hang((u * 2 - 1) * w, q, o); }, c, way);
  svwbLit(b, true, () => disc(0.1, up, gold ? 0xefe6cf : 0xf4f5f2), -6);
  // The rim, and bold bars for the hours, the quarters twice as heavy.
  if (gold) svwbLit(b, true, () => b.skin(Array.from({ length: 31 }, (_, i) => polar(i / 30 * SVWB_PI * 2, 1, 0.06)), () => 0.19, () => 0xd0a23e, 5), -6); else svwbSheet(b, 32, 2, (u, v) => { const k = [0.95, 0.99, 1.045][Math.round(v * 2)]; return polar(u * SVWB_PI * 2, k, v > 0.9 ? 0 : 0.24); }, 0x2c3135, up);
  svwbLit(b, true, () => { for (let i = 0; i < 12; i++) { const a = i * SVWB_PI / 6, w = i % 3 ? 0.055 : 0.115, k0 = i % 3 ? 0.79 : 0.7; svwbSheet(b, 1, 3, (u, v) => { const k = k0 + (0.89 - k0) * v, s = (u * 2 - 1) * w; return hang(svwbSin(a) * r * k + svwbCos(a) * s, svwbCos(a) * r * k - svwbSin(a) * s, 0.16); }, 0x1c1f22, up); } }, -6);
}
// All the clocks' hands in one mesh, bent over the same edges as the faces. A minute hand goes round in a minute.
function svwbHands(clocks: SvwbClock[]) {
  const SEG = 9, count = clocks.length * 2, pos = new Float32Array(count * SEG * 18), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1d1a18, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.name = "svwb-hands";
  return { mesh, pose(t: number) {
    let o = 0; for (const { hang, r, start, rate } of clocks) for (const hour of [0, 1]) {
      const a = (start + rate * t) * SVWB_PI * 2 / (hour ? 720 : 60), long = r * (hour ? 0.52 : 0.8), w0 = hour ? 0.17 : 0.115, S = svwbSin(a), C = svwbCos(a);
      const at = (k: number, s: number) => { const l = -0.35 + (long + 0.35) * k, e = s * w0 * (k > 0.82 ? (1 - k) / 0.18 : 1); return hang(S * l + C * e, C * l - S * e, hour ? 0.19 : 0.23); };
      for (let i = 0; i < SEG; i++) { const [A, B, D, E] = [at(i / SEG, -1), at(i / SEG, 1), at((i + 1) / SEG, 1), at((i + 1) / SEG, -1)]; for (const p of [A, B, D, A, D, E]) { pos.set(p, o); o += 3; } }
    }
    g.attributes.position.needsUpdate = true;
  } };
}
// The timekeeper's office, x -13.5 to -2 on the right, with two of its clocks hung over the parapet to dry.
function svwbTimekeeper(b: Batch): SvwbClock[] {
  const I = SVWB_INK, m = b.mark(), X = -13.5, W = 11.5, D = 9, H = 7.9, F = SvwbWall.front(b, 1, X), G = SvwbWall.flank(b, 1, X), wall = 0x7a4a38;
  svwbBox(b, [X, 0, 9.4], [X + W, H, 9.4 + D], wall); F.box(-0.15, W + 0.15, H - 0.35, H, 0, 0.24, I.sand); G.box(0, D, H - 0.35, H, 0, 0.15, I.sand); F.box(0, W, 0, 0.7, 0, 0.12, I.umber); F.box(0, W, 3.7, 3.95, 0, 0.14, I.sand);
  svwbBox(b, [X + 0.5, H, 9.9], [X + W - 0.5, H + 0.03, 9.4 + D - 0.5], I.lead); for (const u of [0.35, W - 0.35]) svwbBox(b, [X + u - 0.35, H, 9.2], [X + u + 0.35, H + 0.8, 9.9], I.sand); svwbBox(b, [X + W / 2 - 0.3, H, 9.2], [X + W / 2 + 0.3, H + 0.8, 9.8], I.sand);
  F.door(5.75, 0.15, 1.4, 2.3, I.green, I.sand); for (const u of [1.6, 3.5, 8, 9.9]) F.win(u, 1.2, 1.1, 1.85, { lit: u < 9, trim: I.sand }); for (const u of [1.6, 3.5, 5.75, 8, 9.9]) F.win(u, 4.5, 1.1, 1.8, { lit: u < 2 || u > 9, trim: I.sand });
  for (const [u, y] of [[2.4, 1.2], [6.6, 1.2], [7.1, 4.5]]) G.win(u, y, 1.1, 1.85, { lit: y > 3, trim: I.sand });
  const hung = (u: number, start: number, rate: number, over: number): SvwbClock => ({ r: 2.6, start, rate, hang: svwbHang((p, out, y) => [X + u + p, y, 9.3 - out], H + 0.02, 0.3, over, 1.2) });
  const clocks = [hung(3.1, 130, 1, 0.7), hung(8.5, 415, -1, 1.1), { r: 2.2, start: 555, rate: 1, hang: svwbHang((p, out, y) => [X - 0.1 - out, y, 9.4 + 3.1 + p], H + 0.02, 0.3, 0.7, 1.15) }]; 
  // Each hangs by two chains from iron brackets that stand on the parapet.
  for (const [i, c] of clocks.entries()) { svwbClockFace(b, c); for (const s of [-1, 1]) {
    const foot: SvwbP = i < 2 ? [X + [3.1, 8.5][i] + s * 2.2, H, 9.55] : [X + 0.15, H, 12.5 + s * 1.9], top: SvwbP = [foot[0], H + 1.7, foot[2]], e = c.hang(s * c.r * 0.72, c.r * (i ? 0.52 : 0.6), 0.2), iron = 0x2c3135;
    svwbBar(b, foot, top, 0.11, 0.09, iron, 5); svwbBall(b, [top[0], top[1] + 0.12, top[2]], [0.2, 0.2, 0.2], iron, 7, 4); b.skin([0, 0.25, 0.5, 0.75, 1].map((k) => [top[0] + (e[0] - top[0]) * k, top[1] - 0.1 + (e[1] - top[1] + 0.1) * k - 0.3 * svwbSin(SVWB_PI * k), top[2] + (e[2] - top[2]) * k]), () => 0.06, () => iron, 4);
  } } svwbBake(b, m); return clocks;
}

// ---- Block B ----
// The house with a round hole worn right through it, x 22 to 33 on the left. Its flank faces the traffic, and in the hole it is evening on another plain (svwbElsewhere).
const SVWB_HOLE = { x: 22, y: 5.5, z: -14.9, r: 2.75, deep: 1.5 };
function svwbWorn(b: Batch) {
  const I = SVWB_INK, m = b.mark(), h = SVWB_HOLE, X = h.x, W = 11, D = 11, H = 8.6, R = 2.4, F = SvwbWall.front(b, -1, X), G = SvwbWall.flank(b, -1, X), wall = I.ochre, u0 = -9.4 - h.z;   // (the hole's middle along the flank)
  F.box(0, W, 0, H, -0.05, 0, wall); svwbBox(b, [X + W, 0, -9.4], [X + W - 0.1, H, -9.4 - D], wall); b.tri(X + W, H, -9.4, X + W, H, -9.4 - D, X + W, H + R, -9.4 - D / 2, wall, [1, 0, 0]);
  // The flank from the hole's lip out to its own outline, which has corners at the ground, the eaves and the ridge.
  const edge: [number, number][] = [[D, H], [D / 2, H + R], [0, H], [0, 0], [D, 0]], ray = (a: number): [number, number] => {
    const c = svwbCos(a), s = svwbSin(a); let best = 99; edge.forEach(([p, q], i) => { const [p2, q2] = edge[(i + 1) % 5], ex = p2 - p, ey = q2 - q, det = c * ey - s * ex; if (svwbAbs(det) < 1e-9) return; const t = ((p - u0) * ey - (q - h.y) * ex) / det, k = ((p - u0) * s - (q - h.y) * c) / det; if (t > 0 && k > -1e-6 && k < 1 + 1e-6) best = Math.min(best, t); }); return [c * best, s * best];
  };
  const as = [...Array.from({ length: 40 }, (_, i) => i / 40 * SVWB_PI * 2), ...edge.map(([p, q]) => (Math.atan2(q - h.y, p - u0) + SVWB_PI * 2) % (SVWB_PI * 2))].sort((p, q) => p - q); as.push(as[0] + SVWB_PI * 2);
  // (The lip is worn round: it is `flare` m wide and curves in from the wall's face to the hole's own side.)
  const n = as.length - 1, flare = 1.0, wob = (a: number) => h.r * (1 + 0.035 * svwbSin(a * 3 + 1) + 0.02 * svwbSin(a * 5));
  svwbSheet(b, n, 9, (u, v) => {
    const a = as[Math.round(u * n)], r0 = wob(a), c = svwbCos(a), s = svwbSin(a), k = v * 9;
    if (k <= 6) { const q = k <= 1 ? [0, h.deep] : [flare * (1 - svwbCos((k - 1) / 5 * SVWB_PI / 2)), h.deep * (1 - svwbSin((k - 1) / 5 * SVWB_PI / 2)) * 0.8]; return [X + q[1], h.y + s * (r0 + q[0]), h.z - c * (r0 + q[0])]; }
    const e = ray(a), f = (k - 6) / 3, w = r0 + flare; return [X, h.y + s * w + (e[1] - s * w) * f, h.z - (c * w + (e[0] - c * w) * f)];
  }, (_u, v) => v < 0.34 ? 0xc49a62 : v < 0.67 ? 0xbd9058 : wall, [-1, 0, 0]);
  for (const s of [0, 1]) svwbSheet(b, 1, 1, (u, v) => [X - 0.4 + u * (W + 0.8), H + R + 0.15 - (R + 0.35) * v, -9.4 - D / 2 + (s ? -1 : 1) * (D / 2 + 0.7) * v], I.rust, [0, 1, s ? -0.5 : 0.5]);
  for (const s of [0, 1]) b.boxR(X - 0.1, H + R / 2 + 0.02, -9.4 - D / 2 + (s ? -1 : 1) * (D / 4 + 0.15), 0.5, 0.32, Math.hypot(D / 2 + 0.3, R), I.chalk, (s ? -1 : 1) * Math.atan2(R + 0.2, D / 2 + 0.7), 0, 0);
  svwbBox(b, [X + 7.6, H + 0.6, -14], [X + 8.8, H + R + 1.7, -15.2], 0x8d5a40); svwbBox(b, [X + 7.45, H + R + 1.7, -13.85], [X + 8.95, H + R + 1.95, -15.35], I.sand);
  // Its windows in their even rows, less those the hole has taken.
  F.box(0, W, 0, 0.7, 0, 0.12, I.umber); F.box(-0.1, W + 0.1, H - 0.4, H - 0.1, 0, 0.3, I.chalk); F.door(5.5, 0.15, 1.4, 2.4, I.green, I.chalk); for (const y of [1.2, 5]) for (const u of [2, 5.5, 9]) if (y > 3 || u !== 5.5) F.win(u, y, 1.4, 2, { lit: (u + y) % 2 > 0.9 || y > 3, trim: I.chalk });
  for (const [u, y] of [[1.35, 1.0], [9.65, 1.0], [1.05, 6.3], [9.95, 6.3]]) G.win(u, y, 0.95, 1.5, { lit: u > 5, trim: I.chalk });
  svwbBake(b, m);
}
// What is seen in the hole: a plain at evening with a low second sun, found from the eye's direction, so that it lies far behind the wall.
function svwbElsewhere(): THREE.Mesh {
  const h = SVWB_HOLE, g = new THREE.CircleGeometry(h.r * 1.08, 40); g.rotateY(-SVWB_PI / 2); g.translate(h.x + h.deep, h.y, h.z);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSun: { value: new THREE.Vector3(h.x + h.deep + 1.0, h.y + 0.55, h.z - 1.9) } },
    vertexShader: "varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vAt; uniform vec3 uSun; void main() {
      vec3 d = normalize(vAt - cameraPosition); float s = length(cross(uSun - cameraPosition, d)), y = (vAt.y + (d.y / length(d.xz)) * 3.0) - ${(h.y - 0.6).toFixed(2)};
      float dune = 0.35 * sin(atan(d.z, d.x) * 11.0) + 0.18 * sin(atan(d.z, d.x) * 27.0 + 1.0);
      vec3 sky = mix(vec3(1.0, 0.72, 0.36), vec3(0.80, 0.33, 0.20), clamp(y * 0.32, 0.0, 1.0));
      sky = mix(sky, vec3(1.0, 0.84, 0.50), 0.75 * smoothstep(2.4, 0.8, s)); sky = mix(sky, vec3(1.0, 0.98, 0.86), smoothstep(0.84, 0.76, s));
      vec3 sand = mix(vec3(0.62, 0.34, 0.17), vec3(0.30, 0.15, 0.11), clamp(-(y - dune) * 0.45, 0.0, 1.0));
      gl_FragColor = vec4(mix(sand, sky, smoothstep(-0.06, 0.06, y - dune)), 1.0);
    }` })); mesh.name = "svwb-elsewhere"; return mesh;
}
// The dead tree with a great soft clock over its bough, x 43 on the left.
function svwbTree(b: Batch): SvwbClock {
  const m = b.mark(), X = 43, Z = -14.2, ink = 0x6b5a48, y = 5.9, arm = (P: SvwbP[], r0: number, r1: number) => { const L = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(X + p[0], p[1], Z + p[2]))).getPoints(9).map((p) => p.toArray()); b.skin(L, (i) => r0 + (r1 - r0) * i / 9, () => ink, 8); };
  arm([[0.2, -0.3, -0.9], [0, 1.6, -0.7], [0.1, 3.6, -0.9], [0, y - 0.1, -0.2]], 0.62, 0.34); arm([[0, y - 0.35, -0.6], [0, y, 0.7], [0, y + 0.05, 2.9], [0.1, y - 0.1, 5.4]], 0.34, 0.12);
  arm([[0.05, y - 0.7, -0.6], [0.3, y + 1.2, -1.6], [0.1, y + 2.4, -1.5], [0.4, y + 3.7, -2.3]], 0.34, 0.06); arm([[0.2, y + 1.5, -1.6], [-0.4, y + 2.4, -0.3], [-0.5, y + 3.2, 0.2]], 0.18, 0.05); arm([[0.1, 3.3, -0.9], [-0.3, 4.1, -2.4], [0, 4.4, -3.6]], 0.24, 0.06);
  for (const a of [0.4, 2.2, 3.9, 5.2]) arm([[0.2, 0.7, -0.9], [0.2 + svwbCos(a) * 0.8, 0.2, -0.9 + svwbSin(a) * 0.8], [0.2 + svwbCos(a) * 1.9, -0.1, -0.9 + svwbSin(a) * 1.9]], 0.3, 0.08);
  const c: SvwbClock = { r: 2.35, start: 555, rate: 1, hang: svwbHang((p, out, h) => [X - out, h, Z + 2.75 + p], y - 0.05, 0.38, 0.85, 1.15, 0.85) }; svwbClockFace(b, c, true); svwbBake(b, m); return c;
}
// A limp front door, thrown over the valve house's roof like a wet blanket: frame, fanlight, letterbox, knocker and step. It hangs down the flank that faces the traffic.
function svwbLimpDoor(b: Batch) {
  const m = b.mark();
  const I = SVWB_INK, hang = svwbHang((p, out, h) => [50.15 - out, h, -11.5 + p], SVWB_VALVE + 0.35, 0.36, 0, 1.16), slab = (p0: number, p1: number, q0: number, q1: number, o0: number, o1: number, c: number, mask = 63, step = 0.42) => { const k = b.mark(); svwbBox(b, [p0, q0, o0], [p1, q1, o1], c, step, mask); svwbWarp(b, k, (p, q, o) => {
    // (It is limp: it swings to one side and back on its way down, spreads towards its foot, and one corner hangs lower than the other.)
    const d = Math.max(0, -q), k = svwbClamp(d / 1.5); return hang(p * (1 + 0.07 * d * k) + 0.42 * svwbSin(d * 1.35) * k, q - k * (0.32 * svwbCos(p * 1.5) + 0.3 * p * svwbClamp(d - 1) ** 1.2 * 0.8), o + 0.22 * svwbSin(d * 1.9 + p) * k);
  }); };
  // (Its height runs along the drape: the fanlight lies on the roof and the foot hangs lowest.)
  const lo = -3.55, hi = 1.0, w = 1.0, G = 29; svwbLit(b, true, () => {
    slab(-w, w, lo, 0.05, 0.02, 0.12, I.oxblood); for (const s of [-1, 1]) slab(s * w, s * (w + 0.3), lo, hi, 0, 0.26, I.chalk); slab(-w, w, 0.02, 0.22, 0, 0.26, I.chalk, G); slab(-w - 0.3, w + 0.3, hi - 0.25, hi, 0, 0.3, I.chalk); slab(-w - 0.42, w + 0.42, lo - 0.24, lo, -0.05, 0.42, I.sand);
    for (const s of [-1, 1]) for (const [q0, q1] of [[-3.25, -2.2], [-1.45, -0.35]]) slab(s * 0.14, s * 0.84, q0, q1, 0.12, 0.17, 0x7d3f3a, G);
    slab(-0.42, 0.42, -2.0, -1.76, 0.12, 0.24, 0xe2bb62, G); slab(-0.13, 0.13, -1.2, -0.72, 0.12, 0.34, 0xe2bb62, G); slab(0.76, 0.93, -1.98, -1.8, 0.12, 0.36, 0xe2bb62, G);
  }, -6); svwbLit(b, true, () => slab(-w, w, 0.22, hi - 0.25, 0.02, 0.1, 0x5a6066, 63)); svwbBake(b, m);
}
const SVWB_VALVE = 4.7;   // m: the height of the gasholder's valve house
// The gasholder that is an egg, its middle at x 60 on the left. The upper part of the shell is a mesh of its own, hinged at the back.
const SVWB_EGG = { x: 60, z: -20.5, y: 1.3, r: 5.3, h: 13.2, crack: 0.55 };
const svwbShell = (a: number, v: number, k = 1): SvwbP => { const E = SVWB_EGG, e = (v - 0.5) * SVWB_PI, r = E.r * k * svwbCos(e) * (1 - 0.14 * svwbSin(e)); return [r * svwbCos(a), E.h / 2 + E.h / 2 * k * svwbSin(e), r * svwbSin(a)]; };
const svwbCrack = (i: number, n: number) => { const k = ((i % n) + n) % n; return SVWB_EGG.crack + (k % 2 ? 0.045 : -0.045) * (1 + 0.5 * svwbSin(k * 2.4)); };
function svwbEgg(b: Batch, glow: Batch) {
  const I = SVWB_INK, E = SVWB_EGG, m = b.mark(), n = 26, R = 7.1, N = 10;
  b.lathe("svwbTank", [[1, 0], [1, 0.72], [1.05, 0.74], [1.05, 1], [0.86, 1], [0.8, 0.7], [0, 0.7]], E.x, 0, E.z, 6.7, 2.4, 0x8d5a40, 28);
  svwbSheet(b, n, 7, (u, v) => { const p = svwbShell(u * SVWB_PI * 2, v * svwbCrack(Math.round(u * n), n)); return [E.x + p[0], E.y + p[1], E.z + p[2]]; }, 0xefe8d8, true);
  // What is inside is light. It shows only where the shell has opened.
  svwbSheet(glow, 18, 10, (u, v) => { const p = svwbShell(u * SVWB_PI * 2, v * 0.8, 0.93); return [E.x + p[0], E.y + p[1], E.z + p[2]]; }, 0xffb52e, true);
  // The old guide frame round it: columns, two rings of girders and a windowed valve house at its foot.
  const col = (i: number, y: number): SvwbP => [E.x + R * svwbCos((i + 0.5) / N * SVWB_PI * 2), y, E.z + R * svwbSin((i + 0.5) / N * SVWB_PI * 2)];
  for (let i = 0; i < N; i++) { svwbBar(b, col(i, 0), col(i, 13.4), 0.2, 0.16, 0x5a4a40, 6); const c = col(i, 13.4); svwbBall(b, [c[0], c[1] + 0.25, c[2]], [0.34, 0.34, 0.34], I.rust, 8, 5); for (const y of [5.4, 9.3, 13]) { svwbBar(b, col(i, y), col(i + 1, y), 0.13, 0.13, 0x5a4a40, 5); if (y > 9) svwbBar(b, col(i, y - 0.6), col(i + 1, y - 0.6), 0.08, 0.08, 0x5a4a40, 4); } }
  const F = SvwbWall.front(b, -1, 50.4), H = SVWB_VALVE; F.box(0, 4.4, H - 1.2, H - 0.95, 0, 0.12, I.chalk); svwbBox(b, [50.4, 0, -9.4], [54.8, SVWB_VALVE, -13.6], I.ochre); svwbBox(b, [50.1, SVWB_VALVE, -9.1], [55.1, SVWB_VALVE + 0.35, -13.9], I.rust); F.door(1.2, 0.15, 1, 1.9, I.green, I.chalk, false); F.win(3.1, 1.1, 1.2, 1.5, { lit: true, trim: I.chalk });
  svwbBar(b, [53.4, 0.5, -13.6], [55.2, 0.6, -17.2], 0.3, 0.3, I.rust, 8); svwbBake(b, m);
}
function svwbCap(ctx: ViewCtx): THREE.Mesh {
  const b = new Batch(), n = 26, E = SVWB_EGG, H: SvwbP = [3.4, E.crack * E.h + 0.4, -2.2], at = (k: number) => (u: number, v: number): SvwbP => { const c = svwbCrack(Math.round(u * n), n), p = svwbShell(u * SVWB_PI * 2, c + (1 - c) * v, k); return [p[0] - H[0], p[1] - H[1], p[2] - H[2]]; };
  svwbSheet(b, n, 7, at(1), 0xefe8d8, true); svwbLit(b, true, () => svwbSheet(b, n, 5, at(0.955), 0xffc24a, false), -6); svwbBake(b);
  const mesh = b.build(ctx.mats.facade())!; mesh.position.set(E.x + H[0], E.y + H[1], E.z + H[2]); mesh.name = "svwb-cap"; return mesh;
}
// How far the egg is open at t, from 0 to 1: it takes 9 s to crack open and stands open for as long as a truck takes to pass.
const svwbCracked = (t: number) => { const c = ((t + 1) % 26 + 26) % 26; return 0.16 + 0.84 * svwbEase(c / 9) * (1 - svwbEase((c - 19) / 7)); };

// The front with nothing behind it, x 22 to 36 on the right. Its window holes show the plain, raking timbers hold it up, and its door is in use.
const SVWB_FACE = { x: 22, w: 14, h: 9.6, door: 7, dw: 1.7, dh: 2.9 };
function svwbFacade(b: Batch, glow: Batch) {
  const I = SVWB_INK, m = b.mark(), { x: X, w: W, h: H, door, dw, dh } = SVWB_FACE, F = SvwbWall.front(b, 1, X), wall = I.putty, T = 0.55, us = [1.9, 4.45, door, 9.55, 12.1], hw = 0.72, rows: [number, number][] = [[1.4, 3.4], [4.9, 7.4]];
  const slab = (u0: number, u1: number, y0: number, y1: number, c = wall) => svwbBox(b, [X + u0, y0, 9.4], [X + u1, y1, 9.4 + T], c);
  // Piers between the holes, and the courses over and under them.
  const cuts = [0, ...us.flatMap((u) => [u - hw, u + hw]), W]; for (let i = 0; i < cuts.length; i += 2) slab(cuts[i] + (i === 6 ? 0.13 : 0), cuts[i + 1] - (i === 4 ? 0.13 : 0), 0, H);
  for (const [i, u] of us.entries()) { const [a, e] = [u - hw, u + hw]; if (i !== 2) slab(a, e, 0, rows[0][0]); slab(a, e, rows[0][1] - (i === 2 ? 0 : 0), rows[1][0]); slab(a, e, rows[1][1], H);
    for (const [j, [y0, y1]] of rows.entries()) { if (i === 2 && !j) continue; F.box(a - 0.18, a, y0 - 0.1, y1 + 0.2, 0, 0.12, I.umber); F.box(e, e + 0.18, y0 - 0.1, y1 + 0.2, 0, 0.12, I.umber); F.box(a - 0.18, e + 0.18, y1, y1 + 0.25, 0, 0.16, I.umber); F.box(a - 0.28, e + 0.28, y0 - 0.24, y0, 0, 0.32, I.umber);
      F.box(u - 0.05, u + 0.05, y0, y1, -0.3, -0.2, I.chalk); F.box(a, e, (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.05, -0.3, -0.2, I.chalk); } }
  F.box(-0.3, W + 0.3, H, H + 0.4, -0.7, 0.5, I.umber); F.box(-0.15, W + 0.15, H - 0.3, H, 0, 0.25, I.sand); F.box(0, W, 4.0, 4.3, 0, 0.2, I.sand); F.box(0, W, 0, 0.6, 0, 0.12, I.umber);
  // (A stepped gable over the middle, so that the front has the outline of a whole works.)
  for (const [k, y] of [[2.6, 0.4], [1.8, 1.1], [1.0, 1.8]]) F.box(door - k, door + k, H + y, H + y + 0.7, -T, 0, wall); F.box(door - 1.2, door + 1.2, H + 2.5, H + 2.72, -0.7, 0.15, I.umber); F.disc(door, H + 1.35, 0.62, 0.05, I.umber, true); F.disc(door, H + 1.35, 0.46, 0.08, I.brass, true);
  F.box(door - dw / 2 - 0.3, door - dw / 2, 0, dh + 0.35, 0, 0.3, I.umber); F.box(door + dw / 2, door + dw / 2 + 0.3, 0, dh + 0.35, 0, 0.3, I.umber); F.box(door - dw / 2 - 0.5, door + dw / 2 + 0.5, dh, dh + 0.5, 0, 0.5, I.umber); F.box(door - 1.4, door + 1.4, 0.12, 0.3, 0, 0.9, I.sand);
  // The hall that its doorway shows, all lamplight, and no thicker than the wall.
  svwbSheet(glow, 1, 1, (u, v) => [X + door + (u - 0.5) * dw, 0.3 + v * (dh - 0.3), 9.52], 0xffc566, [0, 0, -1]); for (const [k, c] of [[0.62, 0xffdf9a], [0.34, 0xfff2cc]]) svwbSheet(glow, 1, 1, (u, v) => [X + door + (u - 0.5) * dw * k, 0.3 + (dh - 0.3) * (1 - k) * 0.45 + v * (dh - 0.3) * k, 9.52 - 0.02 / k], c, [0, 0, -1]);
  // The raking timbers: two to a bay, from their footings in the sand.
  for (const u of [0.6, 5.7, 8.3, 13.4]) { const x = X + u, foot = 16.6; for (const [y, z] of [[8.6, foot], [4.7, foot - 0.5]]) { const dy = y, dz = z - 9.9, l = Math.hypot(dy, dz); b.boxR(x, y / 2, 9.9 + dz / 2, 0.34, 0.34, l, 0xb08a5c, Math.atan2(dy, dz), 0, 0); }
    svwbBox(b, [x - 0.6, 0, foot - 0.9], [x + 0.6, 0.5, foot + 0.5], I.lead); svwbBox(b, [x - 0.1, 2.9, 9.9], [x + 0.1, 3.15, 14.3], 0xb08a5c); svwbBox(b, [x - 0.25, 0.3, 9.95], [x + 0.25, 9.2, 10.15], 0x9a764c); }
  svwbBake(b, m);
}
function svwbLeaf(ctx: ViewCtx): THREE.Mesh {
  const b = new Batch(), { dw, dh } = SVWB_FACE, h = dh - 0.35; svwbBox(b, [0.04 - dw, 0, -0.06], [0, h, 0.06], SVWB_INK.oxblood);
  for (const u of [0.28, 0.72]) for (const [p, q] of [[0.08, 0.42], [0.5, 0.92]]) svwbBox(b, [-dw * u - 0.27, h * p, -0.1], [-dw * u + 0.27, h * q, 0.1], 0x7a3c38); svwbBall(b, [-dw * 0.9, h * 0.46, -0.16], [0.1, 0.1, 0.1], SVWB_INK.brass, 8, 5);
  const mesh = b.build(ctx.mats.facade())!; mesh.position.set(SVWB_FACE.x + SVWB_FACE.door + dw / 2, 0.32, 9.3); mesh.name = "svwb-leaf"; return mesh;
}
const svwbAjar = (t: number) => { const c = ((t + 3) % 9 + 9) % 9; return 0.12 + 1.35 * svwbEase(c / 1.8) * (1 - svwbEase((c - 5) / 2.2)); };

// The water tower on legs too long and too thin, x 48 on the right, with a door and windows in its tank for whoever lives there.
function svwbTower(b: Batch) {
  const I = SVWB_INK, m = b.mark(), X = 49, Z = 17.5, Y = 13.2, R = 2.7, H = 3.5;
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const kn = Y * 0.52, P: SvwbP[] = [[X + i * 2.5, -0.2, Z + k * 2.5], [X + i * 2.05, kn - 0.4, Z + k * 2.05], [X + i * 2.1, kn, Z + k * 2.1], [X + i * 2.0, kn + 0.4, Z + k * 2.0], [X + i * 1.5, Y, Z + k * 1.5]];
    b.skin(P, (j) => [0.15, 0.1, 0.27, 0.1, 0.17][j], () => 0x5c4a40, 7); svwbBall(b, [P[0][0], 0.15, P[0][2]], [0.55, 0.28, 0.55], I.rust, 10, 5);
  }
  svwbBox(b, [X - 2.1, Y - 0.1, Z - 2.1], [X + 2.1, Y + 0.25, Z + 2.1], I.umber);
  b.lathe("svwbTub", [[0.98, 0], [1, 0.02], [1, 0.12], [0.97, 0.13], [0.97, 0.5], [1, 0.51], [1, 0.58], [0.97, 0.59], [0.97, 0.9], [1, 0.91], [1, 1]], X, Y + 0.25, Z, R, H, I.rust, 18); b.lathe("svwbHat", [[1, 0], [0.5, 0.55], [0.06, 1], [0, 1]], X, Y + 0.25 + H, Z, R + 0.45, 1.9, I.slate, 18); svwbBall(b, [X, Y + H + 2.3, Z], [0.28, 0.28, 0.28], I.brass, 8, 5);
  const G = new SvwbWall(b, (u, y, o) => [X - R - o, y, Z + u], [-1, 0, 0]); G.box(-0.55, 0.55, Y + 0.3, Y + 2.5, 0, 0.12, I.sand); G.box(-0.4, 0.4, Y + 0.3, Y + 2.3, 0.12, 0.17, I.green); G.box(-0.7, 0.7, Y + 0.05, Y + 0.3, 0, 0.8, I.sand);
  const F = new SvwbWall(b, (u, y, o) => [X + u, y, Z - R - o], [0, 0, -1]); F.win(0, Y + 1.3, 1.1, 1.3, { lit: true, trim: I.sand });
  // Its ladder gives up half way down.
  for (const k of [-0.28, 0.28]) svwbBar(b, [X - R - 0.65, Y + 0.1, Z + k], [X - R - 0.65, 6.2, Z + k], 0.05, 0.05, I.sand, 4); for (let y = 6.5; y < Y; y += 0.55) svwbBox(b, [X - R - 0.7, y, Z - 0.28], [X - R - 0.6, y + 0.08, Z + 0.28], I.sand);
  svwbBake(b, m);
}

// The house whose gable leaves a brick at a time, x 61 to 74 on the right. The bricks that have gone hang in a line to the horizon (svwbFlight).
const SVWB_GONE = { x: 61, w: 13, d: 10, h: 7.6, rise: 3.6, course: 0.5 };
// How far course y has gone, along the gable from the front and along the front from the gable.
const svwbEaten = (y: number) => Math.max(0, (y - 3.6) * 0.72) + (Math.round(y / SVWB_GONE.course) % 2 ? 0.45 : 0) * (y > 3.2 ? 1 : 0);
function svwbBricks(b: Batch) {
  const I = SVWB_INK, m = b.mark(), { x: X, w: W, d: D, h: H, rise, course } = SVWB_GONE, T = 0.45, tone = (i: number) => [0x8a4c36, 0x7f4532, 0x934f38, 0x7a4632][i * 7 % 4], G = SvwbWall.flank(b, 1, X), F = SvwbWall.front(b, 1, X);
  for (let i = 0, y = 0; y < H + rise - 0.2; i++, y += course) {
    const e = svwbEaten(y), top = y + course / 2 > H ? (y + course / 2 - H) / rise * D / 2 : 0, u0 = Math.max(e, top), u1 = D - top; if (u0 < u1) svwbBox(b, [X, y, 9.4 + u0], [X + T, y + course, 9.4 + u1], tone(i), Infinity, 63 & ~1);
    if (y < H) svwbBox(b, [X + e * 0.8, y, 9.4], [X + W, Math.min(H, y + course), 9.4 + T], tone(i + 1), Infinity, 63 & ~16);
  }
  // Inside there is a papered room, open to the air, with a floor and a bed in it.
  svwbBox(b, [X + T, 3.7, 9.9], [X + W - 0.3, 3.95, 9.2 + D], 0x9a764c); svwbLit(b, true, () => { svwbBox(b, [X + 5.2, 3.95, 9.9], [X + 5.4, H + 1.6, 9.2 + D], 0xc9b48c); svwbBox(b, [X + T, 3.95, 9.0 + D], [X + 5.2, H, 9.2 + D], 0xb8a27a); }, -6); svwbBox(b, [X + T + 0.5, 0, 9.9], [X + W - 0.4, 3.7, 9.2 + D], I.dark);
  svwbBox(b, [X + 2.4, 4, 13], [X + 4.6, 4.7, 16.4], I.wood); svwbBox(b, [X + 2.3, 4.7, 13.9], [X + 4.7, 4.95, 16.5], I.oxblood); svwbBox(b, [X + 2.5, 4.7, 13], [X + 4.5, 5, 13.8], I.chalk);
  // The roof, whose front slope starts where the walls under it do.
  const slope = (x0: number, v: number, s: number, x1: number, u: number): SvwbP => [x0 + (x1 - x0) * u, H + rise + 0.1 - (rise + 0.3) * v, 9.4 + D / 2 + s * (D / 2 + 0.6) * v];
  for (let i = 0; i < 6; i++) { const x0 = X + svwbEaten(H + rise * (1 - i / 6)) * 0.8 + (i % 2 ? 0.4 : 0) - 1; svwbSheet(b, 1, 1, (u, v) => slope(x0, (i + v) / 6, -1, X + W + 0.4, u), i % 2 ? 0x5a4a44 : 0x63504a, [0, 1, -0.5]); }
  svwbSheet(b, 1, 1, (u, v) => slope(X - 0.4, v, 1, X + W + 0.4, u), I.umber, [0, 1, 0.5]);
  svwbBox(b, [X + 9.6, H + 1.8, 14.0], [X + 10.8, H + rise + 1.6, 15.4], 0x8a4c36); svwbBox(b, [X + 9.45, H + rise + 1.6, 13.85], [X + 10.95, H + rise + 1.85, 15.55], I.sand);
  for (const [u, y] of [[2.3, 1.1], [7.4, 1.1], [7.4, 4.9]]) G.win(u, y, 1.3, 1.8, { lit: y > 3, trim: I.chalk }); F.door(6.6, 0.15, 1.4, 2.3, I.green, I.chalk); for (const [u, y] of [[2.6, 1.1], [10.4, 1.1], [7.2, 4.9], [10.4, 4.9]]) F.win(u, y, 1.4, 1.8, { lit: u > 7, trim: I.chalk }); F.box(0, W, 0, 0.6, 0, 0.1, I.umber);
  svwbBake(b, m);
}
// The bricks in the air: one leaves every 1.4 s, and they climb away over the plain, clear above what stands there, until they are too small to see.
const SVWB_BRICKS = 28;
function svwbFlight(ctx: ViewCtx) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0xa65a3e, emissive: 0x6a3a2a }), SVWB_BRICKS), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1); mesh.frustumCulled = false; mesh.name = "svwb-flight";
  return { mesh, pose(t: number) {
    (mesh.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.6 * ctx.night.value;
    for (let i = 0; i < SVWB_BRICKS; i++) {
      const n = Math.floor(t / 1.4), age = (t / 1.4 - n + i) * 1.4, id = i - n, w = svwbEase(age / 5), y0 = 6.2 + ((id * 5 % 7 + 7) % 7) * 0.62, e = svwbEaten(y0), far = age * age / (age + 6) * 4.4; S.setScalar(1 - svwbEase((age - 26) / 12));
      P.set(SVWB_GONE.x + 0.2 + far, y0 + 0.25 + 4.6 * w + far * 0.36 + 0.7 * w * svwbSin(id * 2.1), 9.65 + Math.min(e, 5) * 0.75 * (1 - w) + w * (3.4 + 1.1 * svwbSin(id * 1.7)) + far * 0.02);
      mesh.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(w * svwbSin(id * 3.1) * (0.5 + age * 0.05), SVWB_PI / 2 * (1 - w) + w * (id * 1.3 + age * 0.12), w * svwbCos(id * 2.3) * 0.7)), S));
    }
    mesh.instanceMatrix.needsUpdate = true;
  } };
}

// ---- The plain ----
// A front door at the head of its stair, with no house, x 108 on the left. The door stands open on noon sky.
function svwbStair(b: Batch, sky: SvwbSky) {
  const I = SVWB_INK, m = b.mark(), X = 108, Z = -27, n = 13, rise = 0.42, run = 0.62, w = 2.4, top = n * rise;
  // (The stair climbs along x, away from the traffic, which sees all its treads and the door face on.)
  for (let i = 0; i < n; i++) svwbBox(b, [X + i * run, i ? (i - 1) * rise : -1.5, Z - w], [X + n * run + 2.2, (i + 1) * rise, Z + w], i % 2 ? I.putty : 0xc4b798, Infinity, 63 & ~(1 | 8)); svwbBox(b, [X + n * run + 2.2, -1.5, Z - w], [X + n * run + 2.3, top, Z + w], I.sand);
  const D = X + n * run + 1.1, W = new SvwbWall(b, (u, y, o) => [D - o, top + y, Z + u], [-1, 0, 0]), hw = 1.25, h = 4.3;
  for (const s of [-1, 1]) { svwbBox(b, [D - 0.3, top, Z + s * hw], [D + 0.3, top + h, Z + s * (hw + 0.4)], I.chalk); svwbBox(b, [D - 0.45, top, Z + s * (hw + 0.4)], [D + 0.2, top + h, Z + s * (hw + 0.85)], I.umber); }
  W.box(-hw - 0.85, hw + 0.85, h, h + 0.55, -0.3, 0.45, I.chalk); W.box(-hw - 1.1, hw + 1.1, h + 0.55, h + 0.8, -0.4, 0.7, I.umber); b.tri(D - 0.45, top + h + 0.8, Z - hw - 1, D - 0.45, top + h + 0.8, Z + hw + 1, D - 0.45, top + h + 2, Z, I.chalk, [-1, 0, 0]);
  sky.fan([[D, top, Z - hw], [D, top, Z + hw], [D, top + h, Z + hw], [D, top + h, Z - hw]]);
  const leaf = b.mark(); svwbBox(b, [-hw * 2, 0, -0.07], [0, h, 0.07], I.oxblood); for (const u of [0.28, 0.72]) for (const [p, q] of [[0.08, 0.42], [0.5, 0.92]]) svwbBox(b, [-hw * 2 * u - 0.4, h * p, -0.12], [-hw * 2 * u + 0.4, h * q, 0.12], 0x7a3c38);
  b.transformFrom(leaf, { ox: D - 0.3, oz: Z - hw, rot: -0.35 }); b.liftFrom(leaf, top); svwbBake(b, m);
}
// The front of a great works that has tipped and gone half under the sand, x 150 on the right.
function svwbSunk(b: Batch) {
  const I = SVWB_INK, m = b.mark(), W = 26, H = 17, F = new SvwbWall(b, (u, y, o) => [-o, y, u - W / 2], [-1, 0, 0]);
  svwbBox(b, [0, 0, -W / 2], [4, H, W / 2], I.ochre); F.box(-0.6, W + 0.6, H, H + 1, -4.4, 1, I.chalk); F.box(0, W, 10.6, 11.2, 0, 0.5, I.chalk); for (const u of [0.7, 6.6, 12.5, 13.5, 19.4, 25.3]) F.box(u - 0.6, u + 0.6, 0, H, 0, 0.45, 0xbf9258);
  F.box(8, 18, H + 1, H + 2.4, -4, 0.3, I.ochre); F.box(10, 16, H + 2.4, H + 3.8, -4, 0.3, I.ochre); F.box(9.6, 16.4, H + 3.8, H + 4.3, -4.3, 0.7, I.chalk); F.disc(13, H + 2.2, 1.2, 0.36, I.chalk, true); F.disc(13, H + 2.2, 0.9, 0.42, 0x38424a, true);
  for (const u of [3.6, 9.5, 16.5, 22.4]) { F.win(u, 12.3, 2.6, 2.3, { arch: true, lit: u < 5 || u > 20, trim: I.chalk, cols: 2, rows: 2 }); F.win(u, 5.4, 2.6, 3.4, { arch: true, lit: u === 9.5, trim: I.chalk, cols: 2, rows: 2 }); }
  const R = new THREE.Matrix4().compose(new THREE.Vector3(150, -5.6, 33), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.22, -0.16)), new THREE.Vector3(1, 1, 1)), p = new THREE.Vector3(); svwbWarp(b, m, (x, y, z) => p.set(x, y, z).applyMatrix4(R).toArray() as SvwbP); svwbBake(b, m);
  // (The sand has blown up against it.)
  for (const [x, z, a, c, h] of [[147, 27, 9, 12, 3.2], [146, 41, 8, 9, 2.4], [155, 20, 9, 8, 2]]) svwbBall(b, [x, -0.3, z], [a, h, c], 0xc9a873, 20, 8);
}
// A crutch as tall as a mill chimney that holds up one cloud (its puffs are in svwbPuffs), x 190 on the left.
const SVWB_PROP: SvwbP = [186, 25, -44];
// A ladder up to a trapdoor in the sky, x 232 on the right. The hatch is open and somebody has left the light on.
function svwbHatch(b: Batch, glow: Batch) {
  const I = SVWB_INK, m = b.mark(), X = 226, Z = 34, H = 34, lean = 9;
  for (const k of [-1.3, 1.3]) svwbBar(b, [X - lean, -1, Z + k], [X, H + 1, Z + k], 0.34, 0.28, 0x7c5f3e, 5); for (let i = 1; i < 24; i++) { const t = i / 24; svwbBar(b, [X - lean + lean * t, H * t, Z - 1.3], [X - lean + lean * t, H * t, Z + 1.3], 0.2, 0.2, 0x7c5f3e, 4); }
  // (A frame that lies level overhead, seen from below, with its flap hung down beside the opening.)
  const R = 4, y = H, m1 = b.mark(), g1 = glow.mark(); for (const s of [-1, 1]) { svwbBox(b, [X - R - 0.7, y, Z + s * R], [X + R + 0.7, y + 0.9, Z + s * (R + 0.8)], I.chalk); svwbBox(b, [X + s * R, y, Z - R], [X + s * (R + 0.8), y + 0.9, Z + R], I.chalk); }
  svwbBox(b, [X + R + 0.7, y - 7.6, Z - R], [X + R + 1.2, y, Z + R], I.oxblood); for (const s of [-1, 1]) svwbBox(b, [X + R + 0.6, y - 6.9, Z + s * 2 - 1.5], [X + R + 0.72, y - 0.8, Z + s * 2 + 1.5], 0x7a3c38); svwbSheet(glow, 1, 1, (u, v) => [X - R + 2 * R * u, y + 0.5, Z - R + 2 * R * v], I.glow, [0, -1, 0]);
  // (It is tipped towards the traffic, which then sees the light in it.)
  const c = svwbCos(0.55), s = svwbSin(0.55), tip = (px: number, py: number, pz: number): SvwbP => [X + (px - X) * c + (py - H) * s, H - (px - X) * s + (py - H) * c, pz]; svwbWarp(b, m1, tip); svwbWarp(glow, g1, tip); svwbBake(b, m);
}

// The smoke of the limp chimney and the cloud on its crutch: one instanced ball.
const SVWB_SMOKE = 16, SVWB_CLOUD = [[0, 0, 0, 5.2], [-5.5, -0.6, -1, 4], [5.6, -0.4, 0.8, 4.3], [-2.6, 2.6, 0.6, 4.4], [2.8, 3, -0.8, 4.6], [-9.4, -1.2, 0.5, 2.8], [9.8, -1, -0.4, 3], [0, 1, 7, 4.2], [0.4, 0.4, -7, 4], [-4.4, 0.4, 5, 3.6], [4.6, 0.6, -5, 3.7], [0, -0.7, 11.5, 2.8], [0.4, -0.8, -11, 2.6], [4, 0, 5.5, 3.4], [-4, 0, -5.4, 3.4]];
function svwbPuffs(ctx: ViewCtx) {
  const n = SVWB_SMOKE + SVWB_CLOUD.length, mat = new THREE.MeshLambertMaterial({ color: SVWB_INK.cloud, emissive: 0x9fb0c8 }), mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 11, 7), mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(); mesh.frustumCulled = false; mesh.name = "svwb-puffs";
  return { mesh, pose(t: number) {
    mat.emissiveIntensity = 0.1 + 0.42 * ctx.night.value;
    const [mx, my, mz] = SVWB_LIMP[SVWB_LIMP.length - 1];
    for (let i = 0; i < SVWB_SMOKE; i++) {
      // (The smoke falls out of the mouth, turns up in front of the wall and drifts on along the street.)
      const k = (((t / 13 + i / SVWB_SMOKE) % 1) + 1) % 1, r = (0.4 + 1.15 * k ** 0.8) * svwbEase(k * 9) * (1 - svwbEase((k - 0.72) / 0.28)), up = k * 11;
      P.set(mx + 0.4 * svwbSin(i * 2.4) * k + 7.5 * k ** 1.4, my - 0.75 + 0.9 * svwbClamp(k * 6) * -0.5 + up, mz + 0.25 * svwbEase(k * 5) + 0.35 * svwbSin(i * 1.9 + k * 4) - 1.6 * k); mesh.setMatrixAt(i, M.compose(P, Q, S.set(r, r * 0.92, r)));
    }
    SVWB_CLOUD.forEach(([x, y, z, r], i) => { const b = 1 + 0.02 * svwbSin(t * 0.5 + i); P.set(SVWB_PROP[0] + z * 0.62, SVWB_PROP[1] + 3.6 + y + 0.25 * svwbSin(t * 0.35), SVWB_PROP[2] + x * 1.15); mesh.setMatrixAt(SVWB_SMOKE + i, M.compose(P, Q, S.set(r * b, r * 0.8 * b, r * b))); });
    mesh.instanceMatrix.needsUpdate = true;
  } };
}

// The shadows of what moves: each drawer's on the store's front, and the door's on the pavement. One mesh, whose corners are set each frame.
function svwbMoving() {
  const MAX = 90, pos = new Float32Array(MAX * 3), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3a2a28, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.name = "svwb-moving-shade";
  const { x, w, rows, drawers, out } = SVWB_CHEST, F = SVWB_FACE, [cx, cz] = SVWB_CAST;
  return { mesh, pose(t: number) {
    let o = 0; const fan = (P: number[][]) => { for (let i = 2; i < P.length; i++) for (const p of [P[0], P[i - 1], P[i]]) if (o < MAX * 3) { pos.set(p, o); o += 3; } };
    for (let k = 0; k < 3; k++) {
      // (A point d m out from the wall throws its shadow d / 0.42 m of height lower, and along with that.)
      const d = out[k] * svwbOut(t, k); if (d < 0.05) continue; const [i, u0, u1] = drawers[k], [y0, y1] = rows[i], dy = d / -cz, dx = dy * cx;
      let Q = [[u0, y0], [u0 + dx, y0 - dy], [u1 + dx, y0 - dy], [u1 + dx, y1 - dy], [u1, y1], [u0, y1]];
      for (const [axis, at, sign] of [[0, w + 0.1, -1], [1, 0.5, 1]]) { const inside = (p: number[]) => (p[axis] - at) * sign, R: number[][] = []; Q.forEach((a, j) => { const c = Q[(j + 1) % Q.length], da = inside(a), dc = inside(c); if (da >= 0) R.push(a); if (da >= 0 !== dc >= 0) { const f = da / (da - dc); R.push([a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]); } }); Q = R; }
      fan(Q.map(([u, y]) => [x + u, y, -9.4 + 0.27]));
    }
    const a = svwbAjar(t), hx = F.x + F.door + F.dw / 2, ex = hx - svwbCos(a) * F.dw, ez = 9.3 - svwbSin(a) * F.dw, h = F.dh - 0.2; fan([[hx, 0.17, 9.3], [ex, 0.17, ez], [ex + cx * h, 0.17, ez + cz * h], [hx + cx * h, 0.17, 9.3 + cz * h]]);
    g.setDrawRange(0, o / 3); g.attributes.position.needsUpdate = true;
  } };
}

// The district's buildings. With `shade` false it leaves out their shadows on the ground, for a street that draws its own.
export function svwbBlock(ctx: ViewCtx, look: { shade?: boolean } = {}): { root: THREE.Group; frame(t: number): void; tris: number; draws: number } {
  const root = new THREE.Group(), P: SvwbParts = { a: new Batch(), b: new Batch(), far: new Batch(), glow: new Batch(), sky: new SvwbSky() };
  svwbCloth(P.a); svwbChest(P.a); svwbLimp(P.a); svwbLoaf(P.a, P.sky); svwbMelt(P.a); const clocks = svwbTimekeeper(P.a);
  svwbWorn(P.b); clocks.push(svwbTree(P.b)); svwbLimpDoor(P.b); svwbEgg(P.b, P.glow); svwbFacade(P.b, P.glow); svwbTower(P.b); svwbBricks(P.b);
  svwbStair(P.far, P.sky); svwbSunk(P.far); svwbLit(P.far, true, () => svwbCrutch(P.far, [SVWB_PROP[0], -1, SVWB_PROP[2]], SVWB_PROP, 11, 0.62, true, 0xb8925e), -6);   // (it keeps its daylight after dark, as the sky in the doors does)
  svwbHatch(P.far, P.glow);
  const still = (b: Batch, name: string, mat = ctx.mats.facade()) => { const m = b.build(mat)!; m.name = `svwb-${name}`; root.add(m); return m; }, solid = [still(P.a, "a"), still(P.b, "b"), still(P.far, "far")]; still(P.glow, "glow", ctx.mats.glow);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P.sky.pos, 3)); const sky = new THREE.Mesh(g, svskMaterial()); sky.name = "svwb-sky"; root.add(sky);
  const drawers = svwbDrawers(ctx), hands = svwbHands(clocks), puffs = svwbPuffs(ctx), flight = svwbFlight(ctx), cap = svwbCap(ctx), leaf = svwbLeaf(ctx); root.add(...drawers, hands.mesh, puffs.mesh, flight.mesh, cap, leaf, svwbElsewhere());
  const moving = look.shade === false ? null : svwbMoving(); if (moving) root.add(moving.mesh);
  puffs.pose(0); let shade: THREE.Mesh | null = null; if (look.shade !== false) { shade = svwbShade([...solid, sky, cap], SVWB_CAST, { color: 0x3a2a28, opacity: 0.46 }); root.add(shade); }
  let tris = 0, draws = 0; root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; draws++; const q = o.geometry as THREE.BufferGeometry, n = (q.index ?? q.attributes.position).count / 3 * (o instanceof THREE.InstancedMesh ? o.count : 1); tris += n; ctx.sys.log(`svwbuild: ${o.name} ${n} triangles`); }); ctx.sys.log(`svwbuild: ${tris} triangles in ${draws} draw calls`);
  return { root, tris, draws, frame(t) {
    drawers.forEach((d, k) => { d.position.z = SVWB_CHEST.out[k] * svwbOut(t, k); }); moving?.pose(t); hands.pose(t); puffs.pose(t); flight.pose(t);
    const k = svwbCracked(t); cap.rotation.set(-0.2 * k, 0, -0.36 * k); cap.position.y = SVWB_EGG.y + SVWB_EGG.crack * SVWB_EGG.h + 0.4 + 0.75 * k; leaf.rotation.y = -svwbAjar(t);
    for (const m of [shade, moving?.mesh]) if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.46 - 0.26 * ctx.night.value;
  } };
}

// ---- This part's own subject ----
const SVWB_LANE = 3;
const svwbSubject: Subject = {
  about: "the surreal town's works district on plain sand: from= the truck's rear axle at the start (m), v= its speed (m/s); cam=follow, low, front (across the road, at x=, side=1 right or -1 left), above; free=1 with ex ey ez ax ay az; lamps=0 without the street lamps' light",
  make(ctx, p): Built {
    const root = new THREE.Group(), works = svwbBlock(ctx), g = new Batch(); root.add(works.root);
    // (Of the quiet street only its lamps' light is used, which falls on the walls after dark.)
    if (p.lamps !== "0") { const street = svgrStreet(ctx).root; for (const o of street.children) o.visible = false; root.add(street); }
    for (let x = -260; x < 420; x += 20) { g.span(x, -0.3, -6, x + 20, 0, 6, 0x77706a); for (const s of [-1, 1]) { g.span(x, -0.3, s * 6, x + 20, 0.15, s * 9, 0xb0a288); g.span(x, -0.3, s * 9, x + 20, SVWB_G, s * 40, 0xc3a06c); g.span(x, -0.3, s * 40, x + 20, SVWB_G, s * 400, 0xc3a06c); } }
    root.add(g.build(ctx.mats.facade(), 0)!);
    const low = new THREE.Color(), top = new THREE.Color(), dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uLow: { value: low }, uTop: { value: top } },
      vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec3 vD; uniform vec3 uLow, uTop; void main() { gl_FragColor = vec4(mix(uLow, uTop, smoothstep(0.0, 0.5, normalize(vD).y)), 1.0);\n#include <colorspace_fragment>\n}" }));
    dome.renderOrder = -10; dome.frustumCulled = false; root.add(dome);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"); root.add(truck.root); const from = num(p, "from", -52), v = num(p, "v", 9); let x = from;
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: 0xd9c39a,
      frame(t, shot) {
        const night = num(shot.params, "night", 0); x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVWB_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t); works.frame(t);
        svgrLight(ctx, night, ctx.scene); const fog = ctx.scene.fog as THREE.Fog; low.setHex(night ? 0x2b3050 : 0xe2cda2); top.setHex(night ? 0x0b1330 : 0x9aa49c); fog.color.copy(low); fog.near = 80; fog.far = 420;
        for (const o of ctx.scene.children) if (!night && o instanceof THREE.DirectionalLight) { o.position.set(-60, 30, 12); o.color.setHex(0xffe0b0); o.intensity = 1.6; } else if (!night && o instanceof THREE.HemisphereLight) { o.color.setHex(0xf0e6d4); o.groundColor.setHex(0xb89a70); o.intensity = 2.9; }
      },
      camera(cam, shot) {
        const q = shot.params, at = num(q, "x", 0); cam.up.set(0, 1, 0); dome.position.set(0, 0, 0);
        const set = (e: [number, number, number], a: [number, number, number], fov: number) => { cam.position.set(...e); cam.lookAt(...a); if (q.fov === undefined) cam.fov = fov; return true; };
        if (q.cam === "low") return set([x - 14, 3, SVWB_LANE - 1.2], [x + 20, 4.4, 0.4], 48);
        if (q.cam === "front") return set([at + num(q, "back", 0), num(q, "ey", 4), num(q, "side", 1) * -7.5], [at, 4.6, num(q, "side", 1) * 11], 56);
        if (q.cam === "above") return set([-85, 42, 10], [10, 0, 0], 44);
        if (q.free) return set([num(q, "ex", 0), num(q, "ey", 4), num(q, "ez", 0)], [num(q, "ax", 0), num(q, "ay", 4), num(q, "az", 0)], 48);
        return set([x + E.rear - 11, 13, SVWB_LANE], [x + 24, 0, SVWB_LANE * 0.5], 50);
      },
    };
  },
};
export const SUBJECTS_SVWBUILD: Record<string, Subject> = { svwbuild: svwbSubject };
