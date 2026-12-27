// A grand boulevard's dressing, as a city's contents list it (Bayview's Valencia Ave): tall fan
// palms down both pavements and the median (`bvPalm`), a bed of flowers along the median
// (`bvBed`), ornamental lamps with twin globes and a pair of banners (`bvLamp`), and strings of
// bulbs slung across the street between facing lamps (`bvLights`).
// The street's tag `boulevard` (cityfile.ts StreetTag) gives it its median, bare of the stock
// shrubs and lamps, and its warm paving (citystreets.ts buildStreet). Everything here is drawn
// into its chunk's painted batch and lamp batch: the globes and bulbs glow after dark through the
// city material's lamp tags (facade.ts) and the banners wave in the lamp batch
// (signallamps.ts FLAG_WAVE), so the boulevard adds no draw call, object or light.
import { PK } from "../../../src/cityprobes.ts";
import type { Drawer } from "../../../src/contents.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import type { Batch } from "../../../src/geom.ts";
import { CURB_H } from "../../../src/grid.ts";
import { hash2 } from "../../../src/rng.ts";
import { FLAG_WAVE } from "../../../src/signallamps.ts";

const BV_IRON = 0x1f2a2e, BV_GLOBE = 0xfff1cf, BV_WIRE = 0x222326;
const BV_TRUNK = [0x8c7356, 0x7c654a], BV_SKIRT = 0x8a6a3e, BV_FRONDS = [0x3f7f34, 0x4a8c3a, 0x356f2e];
const BV_BULBS = [0xffe2a0, 0xffc870, 0xfff2d0];
// The banners' two colours by turns down the street, each with a pale band.
const BV_BANNERS = [0x1b5fa8, 0xe0613a], BV_BANNER_BAND = 0xf4ead2;
// A bulb at (x, y, z), about r across: a tetrahedron of four triangles, a third of a box's, in the
// batch's aux (set to glow).
function bulb(s: Batch, x: number, y: number, z: number, r: number, color: number) {
  const P = [[x, y + r, z], [x + r, y - r * 0.5, z - r * 0.6], [x - r, y - r * 0.5, z - r * 0.6], [x, y - r * 0.5, z + r]];
  for (const [a, b, c, d] of [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 3, 2, 0]]) {
    const [A, B, C, D] = [P[a], P[b], P[c], P[d]], cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3, cz = (A[2] + B[2] + C[2]) / 3;
    s.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], color, [cx - D[0], cy - D[1], cz - D[2]], true);
  }
}
// An ornamental lamp at (x, z): a fluted cast-iron column on a plinth, a crossarm along the street
// (sx, sz) with a globe at each end, a spire above them that the strings of bulbs hang from, and on
// the road's side (along (-sz, sx)) a bracket hung with a banner in colour `c` facing along the
// street.
export const BV_LAMP_TOP = 7.3;   // m over the pavement: the spire's tip, where a string of bulbs is tied
// A boulevard's palms, beds, lamps and lights, by their kinds of recipe (contents.ts DRAW).
export const BOULEVARD_SET: Record<string, Drawer> = {
  // A tall fan palm at (x, z), `h` m to its crown: a slender ringed trunk leaning a little, a skirt of
  // dead fronds under the crown and a crown of drooping green fronds. `pit`: it stands in a pavement's
  // pit (a median's stands in its bed).
  bvPalm: (R, g, s) => {
    const x = R.x as number, z = R.z as number, h = R.h as number, pit = !!R.pit;
    const u = hash2(Math.round(x * 100), Math.round(z * 100), 0xb0a1, 0), dir = u * Math.PI * 2, lean = 0.015 + 0.02 * hash2(Math.round(x * 100), Math.round(z * 100), 0xb0a1, 1);
    const lx = Math.cos(dir) * lean, lz = Math.sin(dir) * lean, seg = 4, y0 = CURB_H;
    pavementObstacle(x, z, 0.45, PK.tree);
    if (pit) g.box(x, CURB_H + 0.0125, z, 1.4, 0.025, 1.4, 0x5a4a38);
    // (Open segments, each running into the next: alternate ones a little fatter, turned their own way.)
    for (let k = 0; k < seg; k++) {
      const f = (k + 0.5) / seg, r = 0.2 - 0.07 * f + (k % 2) * 0.012;
      s.tubeSeg(x + lx * h * f, y0 + h * f, z + lz * h * f, r, h / seg + 0.04, BV_TRUNK[k % 2], 6, 0, 0, k * 0.5 + u);
    }
    // Fairy lights wound up the trunk, glowing in their own colour after dark (aux.z -6).
    s.aux.set(0, 0, -6);
    for (let y = 2.4, k = 0; y < h - 1.4; y += 0.42, k++) {
      const f = y / h, r = 0.2 - 0.07 * f + 0.035, a = k * 1.35 + u * 6;
      bulb(s, x + lx * y + Math.cos(a) * r, y0 + y, z + lz * y + Math.sin(a) * r, 0.07, BV_BULBS[k % BV_BULBS.length]);
    }
    const tx = x + lx * h, tz = z + lz * h, ty = y0 + h;
    // (A ring of them under the crown, which they light from below.)
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + u; bulb(s, tx + Math.cos(a) * 0.5, ty - 1.85, tz + Math.sin(a) * 0.5, 0.09, BV_BULBS[k % BV_BULBS.length]); }
    s.aux.set(0, 0, -1);
    s.cone(tx, ty - 1.0, tz, 0.42, 1.8, BV_SKIRT, 6, Math.PI, u);
    const green = BV_FRONDS[Math.floor(hash2(Math.round(x * 100), Math.round(z * 100), 0xb0a1, 2) * 3)];
    for (let k = 0; k < 11; k++) {
      const a = (k + u) / 11 * Math.PI * 2, up = k % 3 === 0;
      s.boxR(tx + Math.cos(a) * 1.15, ty + (up ? 0.35 : -0.15 - (k % 2) * 0.15), tz + Math.sin(a) * 1.15, 2.5, 0.07, 0.9, green, 0, -a, up ? 0.25 : -0.4 - (k % 2) * 0.15);
    }
    s.ico(tx, ty + 0.1, tz, 0.55, green, 0.75, u);
  },
  // A median's bed from (x0, z0) to (x1, z1) along its middle: clumps of flowers in the colours of
  // `cols` by turns, low enough that a truck's body passes over them.
  bvBed: (R, _g, s) => {
    const x0 = R.x0 as number, z0 = R.z0 as number, x1 = R.x1 as number, z1 = R.z1 as number, cols = R.cols as number[];
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.floor(L / 0.9));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      s.ico(x, CURB_H + 0.18, z, 0.2, 0x3a6a30, 1, i);
      s.ico(x, CURB_H + 0.32, z, 0.16, cols[i % cols.length], 0.8, i + 0.7);
    }
  },
  bvLamp: (R, _g, s) => {
    const x = R.x as number, z = R.z as number, sx = R.sx as number, sz = R.sz as number, c = R.c as number;
    const ax = -sz, az = sx, y0 = CURB_H;
    pavementObstacle(x, z, 0.25, PK.lamp);
    s.cyl(x, y0 + 0.35, z, 0.22, 0.7, BV_IRON, 8);
    s.cyl(x, y0 + 0.78, z, 0.16, 0.16, BV_IRON, 8);
    s.cyl(x, y0 + 2.9, z, 0.09, 4.2, BV_IRON, 8);
    s.cyl(x, y0 + 5.05, z, 0.12, 0.14, BV_IRON, 8);
    s.box(x, y0 + 5.0, z, Math.abs(sx) * 1.3 + 0.08, 0.07, Math.abs(sz) * 1.3 + 0.08, BV_IRON);
    s.aux.set(0, 0, -2);
    for (const d of [-0.62, 0.62]) s.ico(x + sx * d, y0 + 5.28, z + sz * d, 0.24, BV_GLOBE, 1.15, 0.3);
    s.ico(x, y0 + 5.55, z, 0.2, BV_GLOBE, 1.1, 0.9);
    s.aux.set(0, 0, -1);
    for (const d of [-0.62, 0.62]) s.cone(x + sx * d, y0 + 5.62, z + sz * d, 0.13, 0.16, BV_IRON, 6);
    s.cyl(x, y0 + 6.5, z, 0.045, 1.6, BV_IRON, 6);
    s.ico(x, y0 + BV_LAMP_TOP, z, 0.09, 0xc9a246);
    DC.lampSites.push(x, y0 + 5.3, z);
    // The banner: a bracket out over the kerb at 3.9 m and its cloth hanging from it, in the plane
    // across the street, so it faces the traffic.
    s.box(x + ax * 0.45, y0 + 3.95, z + az * 0.45, Math.abs(ax) * 0.9 + 0.05, 0.05, Math.abs(az) * 0.9 + 0.05, BV_IRON);
    const L = DC.lamps, n = 4, w = 0.62, yaw = Math.atan2(-az, ax), normalAng = Math.atan2(sz, sx);
    for (let i = 0; i < n; i++) {
      const uu = 0.15 + (i + 0.5) * w / n, px = x + ax * uu, pz = z + az * uu;
      L.aux.set(uu, FLAG_WAVE, normalAng);
      L.boxR(px, y0 + 3.2, pz, w / n + 0.01, 1.4, 0.03, c, 0, yaw, 0);
      L.boxR(px, y0 + 3.05, pz, w / n + 0.01, 0.22, 0.035, BV_BANNER_BAND, 0, yaw, 0);
    }
    L.aux.set(0, 0, -1);
  },
  // A string of bulbs across the street from the spire of the lamp at (x0, z0) to the one at (x1, z1),
  // sagging `sag` m at its middle, a bulb every 0.9 m or so. Its lowest point stays more than 5.5 m
  // over the road. The bulbs glow in their own colours after dark (aux.z -6).
  bvLights: (R, _g, s) => {
    const x0 = R.x0 as number, z0 = R.z0 as number, x1 = R.x1 as number, z1 = R.z1 as number, sag = R.sag as number, y = CURB_H + BV_LAMP_TOP;
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(4, Math.round(L / 0.75));
    const at = (t: number): [number, number, number] => [x0 + (x1 - x0) * t, y - 4 * sag * t * (1 - t), z0 + (z1 - z0) * t];
    for (let k = 0; k < 6; k++) {
      const p = at(k / 6), q = at((k + 1) / 6), d = Math.hypot(q[0] - p[0], q[2] - p[2]);
      s.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.hypot(d, q[1] - p[1]), 0.03, 0.03, BV_WIRE, 0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), Math.atan2(q[1] - p[1], d));
    }
    s.aux.set(0, 0, -6);
    for (let k = 1; k < n; k++) { const [bx, by, bz] = at(k / n); bulb(s, bx, by - 0.1, bz, 0.15, BV_BULBS[k % BV_BULBS.length]); }
    s.aux.set(0, 0, -1);
  },
};
