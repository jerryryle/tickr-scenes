// A brick lane: a street its city file tags `lane` (Steelton's Anvil Lane), paved and dressed as an
// old lane. The street itself (citystreets.ts buildStreet) is clay pavers in herringbone from wall
// to wall, the sidewalks in a paler clay, with granite setts across each end in place of the
// crosswalk, down the gutters and the middle, and across the road every 5 m or so (laneSetts).
// It has no painted line. The rest is the lane's dressing, which its city's contents list under
// the street like its lamps:
// lanterns and hanging baskets on iron brackets on the walls (`laneLantern`, `laneBasket`), strings
// of lights zigzagging from wall to wall over the road (`laneLights`), an iron arch with the lane's
// name over each end (`laneArch`), cast-iron bollards and planters along the kerbs (`laneBollards`,
// `lanePlanter`) and a café's tables and parasols on the pavement (`laneCafe`).
//
// The lane stays an ordinary two-way street to everyone who drives, parks or walks it: its routes,
// lanes, kerb stops and crossings are the street's as before. Everything over the road hangs more
// than 5.5 m up, clear of every truck, and what stands on the pavement keeps out of the kerb stops'
// work areas (tools/clearstops.ts). The lanterns light the lane through the lamp map (they add lamp
// sites, as a streetlight does), and the bulbs and lantern glass glow after dark through the city
// material's lamp tags, so the lane adds no draw call, object or light.
import { DRAW, type Recipe } from "./contents.ts";
import type { Batch } from "./geom.ts";
import { CURB_H, KERB, STREET } from "./grid.ts";
import { DC, neonWord, pavementObstacle } from "./decor.ts";
import { NEON_STEADY } from "./signallamps.ts";
import { PAVE_SETTS } from "./paving.ts";
import { shade } from "./colour.ts";

// The clays of the road and the sidewalks and the granite of the setts (each paver's own tone is the
// paving's: paving.ts PAVE_BRICK), and the ironwork's black and gilt.
export const LANE_ROAD = 0x84503e, LANE_WALK = 0xa58c72;
const LN_SETT = 0x9a968e, LN_IRON = 0x1f2124, LN_GILT = 0xc9a24a;
const LANE_PANEL = 5;   // m: the length of a panel of pavers between two bands of setts
const LN_BULB = [0xfff1c8, 0xffd890, 0xfff1c8, 0xffc070];
const LN_GLASS = 0xf8e2a8;

// The setts of a lane (in buildStreet's frame, `box` its box along the street): a band across the
// road at each end that is not a joint, where a crosswalk would be, then a gutter of darker setts
// down the middle and a channel along each kerb between the bands.
export function laneSetts(g: Batch, sAlong: number[], box: (b: Batch, al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) => void, cl: number, a0: number, a1: number, j0: boolean, j1: boolean) {
  const y = 0.006, h = 0.008, road = STREET - 2 * KERB, t0 = j0 ? a0 : a0 + 3.4, t1 = j1 ? a1 : a1 - 3.4;
  g.aux.set(sAlong[0], sAlong[1], PAVE_SETTS);
  if (!j0) box(g, (a0 + t0) / 2, y, cl, t0 - a0, h, road, LN_SETT);
  if (!j1) box(g, (t1 + a1) / 2, y, cl, a1 - t1, h, road, LN_SETT);
  box(g, (t0 + t1) / 2, y, cl, t1 - t0, h, 0.5, shade(LN_SETT, 0.62));
  for (const sd of [-1, 1]) box(g, (t0 + t1) / 2, y, cl + sd * (road / 2 - 0.2), t1 - t0, h, 0.4, LN_SETT);
  // (Bands across the road between them, so the bricks lie in panels: a pattern a pixel can show,
  // where the pavers themselves are too small for one. A little proud of the gutter they cross.)
  const n = Math.max(1, Math.round((t1 - t0) / LANE_PANEL));
  for (let i = 1; i < n; i++) box(g, t0 + ((t1 - t0) * i) / n, y + 0.002, cl, 0.36, h, road - 0.8, LN_SETT);
  g.aux.set(0, 0, -1);
}

// A wall bracket's frame: (x, z) on the wall, (nx, nz) out from it, its arm at height y.
function laneBracket(R: Recipe) {
  const x = R.x as number, z = R.z as number, nx = R.nx as number, nz = R.nz as number, y = R.y as number;
  return { x, z, nx, nz, y, yaw: Math.atan2(-nz, nx), at: (d: number): [number, number] => [x + nx * d, z + nz * d] };
}
// The bracket itself: a plate on the wall, an arm `reach` out and a brace under it.
function laneArm(s: Batch, B: ReturnType<typeof laneBracket>, reach: number) {
  const [px, pz] = B.at(0.03), [ax, az] = B.at(reach / 2), [bx, bz] = B.at(reach * 0.3);
  s.box(px, B.y - 0.2, pz, 0.06, 0.55, 0.16, LN_IRON, B.yaw);
  s.box(ax, B.y, az, reach, 0.06, 0.06, LN_IRON, B.yaw);
  s.boxR(bx, B.y - 0.21, bz, Math.hypot(reach * 0.6, 0.42), 0.045, 0.045, LN_IRON, 0, B.yaw, Math.atan2(0.42, reach * 0.6));
}

// A lantern on a wall bracket: a four-sided lantern of glass under a pointed cap, hung from the arm's
// end. Its glass glows a lamp's warm light after dark (aux.z -2), and it lights the lane below it.
DRAW.laneLantern = (R, _g, s) => {
  const B = laneBracket(R), [lx, lz] = B.at(0.78), y = B.y, q = B.yaw + Math.PI / 4;
  laneArm(s, B, 0.85);
  s.box(lx, y - 0.08, lz, 0.03, 0.16, 0.03, LN_IRON);
  s.cone(lx, y - 0.24, lz, 0.24, 0.18, LN_IRON, 4, 0, q);
  s.aux.set(0, 0, -2); s.box(lx, y - 0.49, lz, 0.24, 0.32, 0.24, LN_GLASS, B.yaw); s.aux.set(0, 0, -1);
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const c = Math.cos(B.yaw), sn = Math.sin(B.yaw), ox = (dx * c + dz * sn) * 0.125, oz = (-dx * sn + dz * c) * 0.125;
    s.box(lx + ox, y - 0.49, lz + oz, 0.03, 0.34, 0.03, LN_IRON);
  }
  s.cone(lx, y - 0.71, lz, 0.13, 0.12, LN_IRON, 4, Math.PI, q);
  DC.lampSites.push(lx, y - 0.5, lz);
};

// A hanging basket on a wall bracket: a mound of leaves spilling flowers of colour c and white. In
// winter it holds evergreens, under snow where snow lies.
DRAW.laneBasket = (R, _g, s) => {
  const B = laneBracket(R), [lx, lz] = B.at(0.62), y = B.y, K = DC.plan?.climate;
  laneArm(s, B, 0.7);
  for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3; s.boxR(lx + Math.cos(a) * 0.15, y - 0.22, lz + Math.sin(a) * 0.15, 0.015, 0.44, 0.015, LN_IRON, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
  s.cone(lx, y - 0.56, lz, 0.32, 0.26, 0x3b2a1c, 6, Math.PI);
  const winter = K?.season === "winter", snow = !!K?.snowCover;
  s.ico(lx, y - 0.5, lz, 0.4, snow ? 0xe8eef2 : winter ? 0x34502e : 0x3f6e30, 0.7);
  if (winter) return;
  const c = R.c as number;
  for (let i = 0; i < 6; i++) {
    const a = (i * 2 * Math.PI) / 6 + 0.4, r = i % 2 ? 0.3 : 0.36;
    s.ico(lx + Math.cos(a) * r, y - 0.62 - (i % 3) * 0.08, lz + Math.sin(a) * r, 0.11, i % 3 === 2 ? 0xf4efe6 : c, 0.9);
  }
};

// Strings of lights from wall to wall: a wire between each two of `pts` ([x, z, y], each on a wall),
// sagging `sag` m at its middle, with a bulb every 0.9 m or so. The bulbs glow in their own colour
// after dark (aux.z -6).
DRAW.laneLights = (R, _g, s) => {
  const P = R.pts as [number, number, number][], sag = R.sag as number;
  let b = 0;
  for (const [x, z, y] of P) s.box(x, y, z, 0.08, 0.08, 0.08, LN_IRON);
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az, ay] = P[i], [bx, bz, by] = P[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(4, Math.round(L / 0.9));
    const at = (t: number): [number, number, number] => [ax + (bx - ax) * t, ay + (by - ay) * t - 4 * sag * t * (1 - t), az + (bz - az) * t];
    for (let k = 0; k < 8; k++) {
      const p = at(k / 8), q = at((k + 1) / 8), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
      s.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.hypot(d, q[1] - p[1]), 0.025, 0.025, LN_IRON, 0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), Math.atan2(q[1] - p[1], d));
    }
    s.aux.set(0, 0, -6);
    for (let k = 1; k < n; k++) { const [x, yy, z] = at(k / n); s.box(x, yy - 0.1, z, 0.12, 0.15, 0.12, LN_BULB[b++ % LN_BULB.length]); }
    s.aux.set(0, 0, -1);
  }
};

// An iron arch over the lane from wall to wall, (x0, z0) to (x1, z1): two ribs springing from wall
// plates `y0` up and rising to `y1` at the middle, joined by bars, and hung under its crown a dark
// board with the lane's name in gilt letters, which glow after dark, on both faces.
DRAW.laneArch = (R, _g, s) => {
  const x0 = R.x0 as number, z0 = R.z0 as number, x1 = R.x1 as number, z1 = R.z1 as number, y0 = R.y0 as number, y1 = R.y1 as number, word = R.word as string;
  const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, yaw = Math.atan2(-dz, dx), N = 16;
  const pt = (t: number, drop: number): [number, number, number] => [x0 + dx * L * t, y0 + (y1 - y0) * Math.sin(Math.PI * t) - drop * (0.4 + 0.6 * Math.sin(Math.PI * t)), z0 + dz * L * t];
  const bar = (p: [number, number, number], q: [number, number, number], w: number) => {
    const d = Math.hypot(q[0] - p[0], q[2] - p[2]);
    s.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.hypot(d, q[1] - p[1]) + w, w, w, LN_IRON, 0, yaw, Math.atan2(q[1] - p[1], d));
  };
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    bar(pt(t0, 0), pt(t1, 0), 0.12);
    bar(pt(t0, 0.7), pt(t1, 0.7), 0.09);
    // (Between the ribs, uprights and a diagonal in each bay.)
    bar(pt(t0, 0), pt(t0, 0.7), 0.05);
    bar(pt(t0, i % 2 ? 0 : 0.7), pt(t1, i % 2 ? 0.7 : 0), 0.04);
  }
  // Gilt knobs along the top rib, and the wall plates.
  for (let i = 1; i < N; i += 2) { const [x, y, z] = pt(i / N, 0); s.ico(x, y + 0.1, z, 0.09, LN_GILT); }
  for (const [x, z] of [[x0, z0], [x1, z1]]) s.box(x, y0 - 0.1, z, 0.12, 1.6, 0.5, LN_IRON, yaw);
  // The name board, hung from the crown on two rods.
  const k = 0.6 / 4, total = word.length * 2 * k + (word.length - 1) * 0.9 * k, bw = total + 0.7, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, by = y1 - 1.75;
  for (const e of [-1, 1]) s.box(mx + dx * e * (bw / 2 - 0.3), by + 0.85, mz + dz * e * (bw / 2 - 0.3), 0.04, 0.9, 0.04, LN_IRON, yaw);
  s.box(mx, by + 0.35, mz, bw, 1.05, 0.12, LN_IRON, yaw);
  s.box(mx, by + 0.35, mz, bw - 0.12, 0.93, 0.14, 0x2a1d16, yaw);
  for (const sd of [1, -1]) {
    const nx = -dz * sd, nz = dx * sd;
    neonWord(DC.lamps, s, mx + nx * 0.03, by + 0.05, mz + nz * 0.03, dx * sd, dz * sd, nx, nz, word, 0.6, LN_GILT, NEON_STEADY, 2.1, false);
  }
};

// Cast-iron bollards at the kerb, one at each of `pts` ([x, z]): a black post with a gilt band under a
// round cap.
DRAW.laneBollards = (R, _g, s) => {
  for (const [x, z] of R.pts as [number, number][]) {
    s.cyl(x, CURB_H + 0.4, z, 0.1, 0.8, LN_IRON, 6);
    s.cyl(x, CURB_H + 0.12, z, 0.13, 0.24, LN_IRON, 6);
    s.cyl(x, CURB_H + 0.66, z, 0.115, 0.06, LN_GILT, 6);
    s.ico(x, CURB_H + 0.84, z, 0.12, LN_IRON, 0.8);
    pavementObstacle(x, z, 0.15);
  }
};

// A planter at (x, z): a wooden half-barrel with iron hoops, full of flowers of colour c (bare
// evergreens in winter, under snow where snow lies).
DRAW.lanePlanter = (R, _g, s) => {
  const x = R.x as number, z = R.z as number, K = DC.plan?.climate, winter = K?.season === "winter";
  s.cyl(x, CURB_H + 0.3, z, 0.42, 0.6, 0x7a5233, 8);
  for (const y of [0.12, 0.48]) s.cyl(x, CURB_H + y, z, 0.43, 0.05, LN_IRON, 8);
  s.ico(x, CURB_H + 0.66, z, 0.42, K?.snowCover ? 0xe8eef2 : winter ? 0x34502e : 0x416f32, 0.55);
  if (!winter) for (let i = 0; i < 5; i++) { const a = i * 1.26; s.ico(x + Math.cos(a) * 0.24, CURB_H + 0.8, z + Math.sin(a) * 0.24, 0.12, i % 2 ? R.c as number : 0xf4efe6, 0.9); }
  pavementObstacle(x, z, 0.45);
};

// A café's tables on the pavement in front of it: `n` of them from (x, z) along (dx, dz), 2.8 m
// apart, each a round table, two chairs and a parasol in one of `cols`. Each is kept clear by those
// who walk the pavement.
DRAW.laneCafe = (R, _g, s) => {
  const x = R.x as number, z = R.z as number, dx = R.dx as number, dz = R.dz as number, n = R.n as number, cols = R.cols as number[], yaw = Math.atan2(-dz, dx);
  for (let i = 0; i < n; i++) {
    const tx = x + dx * i * 2.8, tz = z + dz * i * 2.8, y = CURB_H;
    s.cyl(tx, y + 0.74, tz, 0.38, 0.04, 0xeeeae0, 8);
    s.cyl(tx, y + 0.37, tz, 0.04, 0.72, LN_IRON, 4);
    s.cyl(tx, y + 0.02, tz, 0.22, 0.04, LN_IRON, 6);
    for (const e of [-1, 1]) {
      const cx = tx + dx * e * 0.62, cz = tz + dz * e * 0.62, bx = tx + dx * e * 0.82, bz = tz + dz * e * 0.82;
      s.box(cx, y + 0.45, cz, 0.42, 0.05, 0.42, 0x2f5a44, yaw);
      s.box(bx, y + 0.68, bz, 0.05, 0.46, 0.42, 0x2f5a44, yaw);
      for (const f of [-1, 1]) s.box(cx + dz * f * 0.17, y + 0.22, cz - dx * f * 0.17, 0.04, 0.44, 0.04, LN_IRON, yaw);
    }
    s.cyl(tx, y + 1.25, tz, 0.03, 2.0, 0xd8d0c0, 4);
    s.cone(tx, y + 2.38, tz, 1.15, 0.42, cols[i % cols.length], 8, 0, yaw);
    pavementObstacle(tx, tz, 0.95);
  }
};
