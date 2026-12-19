// Golden Hollow's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// golden-hollow-look.ts, its trim, its lamp, its backdrop, its landmarks, its movers and its smoke. Every
// top-level name starts with "gol", "GOL" or "Gol", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { shade } from "../colour.ts";
import { PK } from "../cityprobes.ts";
import { DRAW } from "../contents.ts";
import type { Drawer, Recipe, Trim, TrimDrawer } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import { cityString } from "../citystrings.ts";
import type { CityPlan } from "../cityplan.ts";
import { CURB_H } from "../grid.ts";
import { FLAG_WAVE } from "../signallamps.ts";

const GOL_TIMBER = 0x8a5a34, GOL_IRON = 0x33291f, GOL_RUST = 0xb5623c, GOL_CREAM = 0xf2e6c8, GOL_OAK = 0xa8713c, GOL_HOOP = 0x4a3a2c;
const GOL_AMBER = 0xffc860;
// What the season does to the vines and the fruit: the leaf in two shades, what hangs among it, and the
// fruit trees' crowns and fruit. Vines are in blossom in spring and turn in autumn; in winter the house
// fronts keep their ivy and the orchards hold oranges.
interface GolSeason { leaf: [number, number]; hang: [number, number]; crown: [number, number]; fruit: number }
const GOL_SEASONS: Record<string, GolSeason> = {
  spring: { leaf: [0x7fb03c, 0x9cc452], hang: [0xd9a0e0, 0xf6ecf2], crown: [0xf6cfe0, 0xfbeef2], fruit: 0xf090b8 },
  summer: { leaf: [0x5f8f30, 0x7aa83c], hang: [0x7c3aa0, 0xd8c64a], crown: [0x5f8a34, 0x6f9a3c], fruit: 0xf2902a },
  autumn: { leaf: [0xc8552b, 0xe0a02e], hang: [0x7c3aa0, 0x5a2a78], crown: [0xd98a24, 0xc8552b], fruit: 0xc8281e },
  winter: { leaf: [0x56743a, 0x6a8444], hang: [0xd0392b, 0xf2e0b0], crown: [0x4f7034, 0x5c7c3a], fruit: 0xff9a1e },
};
const golSeason = () => GOL_SEASONS[DC.plan?.climate?.season ?? "summer"];
const golLit = (s: Batch, tag: -2 | -5 | -6, fn: () => void) => { s.aux.set(0, 0, tag); fn(); s.aux.set(0, 0, -1); };

const GOL_DRAWS: Record<string, Drawer> = {};

// ---- vines ----------------------------------------------------------------------------------------
type GolRnd = () => number;
type GolPt = [number, number, number];
const golQuad = (s: Batch, a: GolPt, b: GolPt, c: GolPt, d: GolPt, col: number, face: readonly [number, number, number], tagged = false) => { s.tri(...a, ...b, ...c, col, face, tagged); s.tri(...a, ...c, ...d, col, face, tagged); };
// What hangs or blooms: n sides down (or up) to a point, its open end hidden in the leaf. With six sides it is
// a mound of flowers or fruit.
function golDrop(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, turn = 0, n = 3) {
  const q = Math.PI * 2 / n, P = (i: number): GolPt => [x + Math.cos(turn + i * q) * r, y, z + Math.sin(turn + i * q) * r];
  for (let i = 0; i < n; i++) { const a = turn + (i + 0.5) * q; s.tri(...P(i), ...P(i + 1), x, y + h, z, i % 2 && n > 3 ? shade(c, 1.12) : c, [Math.cos(a), h > 0 ? 0.3 : -0.3, Math.sin(a)]); }
}
// A lantern that glows amber after dark: an eight-sided bead, r across its half and h tall, its top at y.
function golLantern(s: Batch, x: number, y: number, z: number, r = 0.24, h = 0.62) {
  const P = [[r, 0], [0, r], [-r, 0], [0, -r]];
  golLit(s, -5, () => { for (let i = 0; i < 4; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4]; for (const k of [-1, 1]) s.tri(x + ax, y - h * 0.45, z + az, x + bx, y - h * 0.45, z + bz, x, y - h * 0.45 + k * h * 0.5, z, GOL_AMBER, [ax + bx, k * 0.1, az + bz], true); } });
}
// A line of light along x on a front at z: cream by day, and a warm glow after dark.
const golLine = (s: Batch, x0: number, x1: number, y: number, z: number, h = 0.16) => golLit(s, -2, () => golQuad(s, [x0, y, z], [x1, y, z], [x1, y + h, z], [x0, y + h, z], 0xe8c078, [0, 0, -1], true));
// A bank of leaf along x from x0 to x1, its back at z and its front about `out` m nearer the street, lumpy
// along its length, about `h` m high over y. Its sides and underside close it.
function golLeaf(s: Batch, x0: number, x1: number, z: number, out: number, y: number, h: number, rnd: GolRnd, step = 3) {
  const K = golSeason().leaf, n = Math.max(2, Math.round((x1 - x0) / step)), at = (i: number): [number, number, number] => [x0 + (x1 - x0) * i / n, i % 2 ? h * (0.75 + rnd() * 0.5) : h * (0.45 + rnd() * 0.3), out * (0.88 + rnd() * 0.3)];
  let [x, u, d] = at(0);
  const end = (x: number, u: number, d: number, k: number) => s.tri(x, y, z, x, y, z - d, x, y + u, z - d * 0.5, K[0], [k, 0, 0]);
  end(x, u, d, -1);
  for (let i = 1; i <= n; i++) {
    const [x2, u2, d2] = at(i), c = K[i % 2];
    golQuad(s, [x, y, z - d], [x2, y, z - d2], [x2, y + u2, z - d2 * 0.5], [x, y + u, z - d * 0.5], c, [0, 0.4, -1]);
    golQuad(s, [x, y + u, z - d * 0.5], [x2, y + u2, z - d2 * 0.5], [x2, y + u2 * 0.7, z], [x, y + u * 0.7, z], shade(c, 1.12), [0, 1, 0]);
    x = x2; u = u2; d = d2;
  }
  end(x, u, d, 1);
  golQuad(s, [x0, y, z], [x1, y, z], [x1, y, z - out], [x0, y, z - out], shade(K[0], 0.6), [0, -1, 0]);
}
// A vine along x over a front, from x0 to x1: a timber beam `out` m proud of the wall at z that glows after
// dark, leaf over it, and fruit and lanterns hanging from it.
function golArcade(s: Batch, x0: number, x1: number, z: number, out: number, y: number, rnd: GolRnd) {
  const K = golSeason(), w = x1 - x0, f = z - out, m = Math.max(2, Math.round(w / 2.8));
  golLit(s, -5, () => { golQuad(s, [x0, y - 0.2, f], [x1, y - 0.2, f], [x1, y, f], [x0, y, f], GOL_TIMBER, [0, 0, -1], true); golQuad(s, [x0, y - 0.2, f], [x1, y - 0.2, f], [x1, y - 0.2, f + 0.3], [x0, y - 0.2, f + 0.3], GOL_TIMBER, [0, -1, 0], true); });
  golLeaf(s, x0, x1, z, out + 0.12, y, 0.95, rnd);
  for (let i = 0; i < m; i++) {
    const x = x0 + w * (i + 0.5) / m;
    if (i % 2) golLantern(s, x, y - 0.12, f - 0.08);
    else golDrop(s, x, y - 0.05, f - 0.08, 0.3, -0.95, K.hang[(i >> 1) % 2], i);
  }
}
// The doors a truck's crew uses, from the city file, by the tile each is in: [x, z, half its width].
const GOL_DOORS = new WeakMap<CityPlan, Map<string, [number, number, number][]>>();
function golDoorsOf(plan: CityPlan) {
  let m = GOL_DOORS.get(plan);
  if (!m) {
    GOL_DOORS.set(plan, m = new Map());
    for (const b of plan.graph.blocks) for (const d of plan.fileDoors(b.id) ?? []) {
      const p = plan.graph.facePt(b.sides[d.side], d.a, d.n), k = `${Math.floor(p.x / 60)},${Math.floor(p.z / 60)}`, l = m.get(k);
      if (l) l.push([p.x, p.z, d.half]); else m.set(k, [[p.x, p.z, d.half]]);
    }
  }
  return m;
}
// The doors near the lot being drawn, from the middle of its walls, and those in the wall being drawn on (golWall),
// as [place along it, half its width]. No vine, label or painted base covers one (golFree).
const GOL_LOT = { near: [] as [number, number, number][], wall: [] as [number, number][] };
function golDoorsNear(r: Recipe, t: Trim) {
  GOL_LOT.near = []; GOL_LOT.wall = [];
  const at = r.at;
  if (!at || !DC.plan) return;
  const c = Math.cos(at[2]), sn = Math.sin(at[2]), mx = (t.x0 + t.x1) / 2, mz = (t.z0 + t.z1) / 2, x0 = at[0] + c * mx + sn * mz, z0 = at[1] - sn * mx + c * mz, m = golDoorsOf(DC.plan);
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const [x, z, half] of m.get(`${Math.floor(x0 / 60) + i},${Math.floor(z0 / 60) + k}`) ?? []) GOL_LOT.near.push([c * (x - x0) - sn * (z - z0), sn * (x - x0) + c * (z - z0), half]);
}
// The turn that puts what fronts on local -z on a side (Trim.front), and the doors of that side's wall.
const golTurnOf = (front: number) => ((front + 2) % 4) * Math.PI / 2;
function golWall(front: number, w: number, d: number, off = 0) {
  const c = Math.cos(golTurnOf(front)), sn = Math.sin(golTurnOf(front));
  GOL_LOT.wall = GOL_LOT.near.map(([u, v, half]) => [c * u - sn * v, sn * u + c * v, half]).filter(([x, z]) => Math.abs(z + d) < 1.2 && Math.abs(x) < w + 1).map(([x, , half]) => [x + off, half]);
}
const golFree = (a: number, b: number) => GOL_LOT.wall.every(([x, half]) => b < x - half - 0.35 || a > x + half + 0.35);
// A climbing vine on a wall at z, in bloom, about x from the ground to y1.
function golClimb(s: Batch, x: number, z: number, y1: number, rnd: GolRnd, bloom: number) {
  if (!golFree(x - 0.9, x + 0.9)) return;
  const K = golSeason().leaf, n = 3, at = (i: number) => [CURB_H + 0.04 + (y1 - CURB_H) * i / n, x + (rnd() - 0.5) * 0.3, 0.3 + rnd() * 0.3 + (i === 2 ? 0.2 : 0)];
  let [y, cx, w] = at(0);
  for (let i = 1; i <= n; i++) {
    const [y2, cx2, w2] = at(i), c = K[i % 2], d = 0.24;
    golQuad(s, [cx - w, y, z], [cx2 - w2, y2, z], [cx2, y2, z - d], [cx, y, z - d], c, [-1, 0, -1]); golQuad(s, [cx + w, y, z], [cx2 + w2, y2, z], [cx2, y2, z - d], [cx, y, z - d], shade(c, 0.85), [1, 0, -1]);
    golDrop(s, cx2 + (i % 2 ? 0.2 : -0.25), (y + y2) / 2, z - d + 0.04, 0.24, 0.4, bloom, i);
    y = y2; cx = cx2; w = w2;
  }
}

// ---- barns ----------------------------------------------------------------------------------------
// A gambrel roof over the rectangle, its ridge along z and its gables to the street, cream at its edge.
// `y` is its eaves; it returns how high it rises.
function golGambrel(s: Batch, x0: number, x1: number, z0: number, z1: number, y: number, wall: number, roof: number): number {
  const H = (x1 - x0) / 2, cx = (x0 + x1) / 2, o = 0.4, kx = H * 0.66, ky = Math.min(2.9, H * 0.46), top = ky + Math.min(1.7, H * 0.27), a = z0 - 0.35, b = z1 + 0.35;
  const P = [[-H - o, 0], [-kx, ky], [0, top], [kx, ky], [H + o, 0]];
  for (let i = 0; i < 4; i++) {
    const [px, py] = P[i], [qx, qy] = P[i + 1], c = i === 1 || i === 2 ? shade(roof, 1.14) : roof, f = [i < 2 ? -1 : 1, 1, 0] as const;
    s.tri(cx + px, y + py, a, cx + qx, y + qy, a, cx + qx, y + qy, b, c, f); s.tri(cx + px, y + py, a, cx + qx, y + qy, b, cx + px, y + py, b, c, f);
  }
  s.tri(cx - H - o, y, a, cx + H + o, y, a, cx + H + o, y, b, shade(roof, 0.6), [0, -1, 0]); s.tri(cx - H - o, y, a, cx + H + o, y, b, cx - H - o, y, b, shade(roof, 0.6), [0, -1, 0]);
  const gable = (z: number, k: number, lift: number, c: number, nz: number) => {
    for (const [i, j] of [[0, 1], [1, 3], [3, 4]]) if (i === 0) s.tri(cx + P[0][0] * k, y + lift, z, cx + P[1][0] * k, y + lift + P[1][1] * k, z, cx + P[4][0] * k, y + lift, z, c, [0, 0, nz]);
      else if (i === 1) { s.tri(cx + P[1][0] * k, y + lift + P[1][1] * k, z, cx + P[3][0] * k, y + lift + P[3][1] * k, z, cx + P[4][0] * k, y + lift, z, c, [0, 0, nz]); s.tri(cx + P[1][0] * k, y + lift + P[1][1] * k, z, cx, y + lift + P[2][1] * k, z, cx + P[3][0] * k, y + lift + P[3][1] * k, z, c, [0, 0, nz]); }
  };
  gable(a, 1, 0, GOL_CREAM, -1); gable(a - 0.03, 0.88, 0, wall, -1); gable(b, 1, 0, wall, 1);
  return top;
}
// A painted board facing the street (local -z), w m wide: frame `f` of the city's cell.
function golBoard(s: Batch, x: number, y: number, z: number, w: number, f: number, show: "lit" | "still" = "lit") {
  const h = w * 76 / 128;
  if (y - h / 2 < CURB_H + 2.9 && !golFree(x - w / 2, x + w / 2)) return;
  s.quad([x + w / 2, y - h / 2, z], [x - w / 2, y - h / 2, z], [x - w / 2, y + h / 2, z], [x + w / 2, y + h / 2, z], 0xffffff, panelTile("coastal-golden-hollow", show, f));
}
// A painted base along a wall at z, rust under a cream line, from x0 to x1.
function golBase(s: Batch, x0: number, x1: number, z: number, c: number) {
  if (x1 - x0 < 0.5) return;
  const hit = GOL_LOT.wall.find(([x, half]) => x + half + 0.35 > x0 && x - half - 0.35 < x1);
  if (hit) { golBase(s, x0, hit[0] - hit[1] - 0.36, z, c); golBase(s, hit[0] + hit[1] + 0.36, x1, z, c); return; }
  for (const [a, b, q] of [[CURB_H, CURB_H + 0.95, c], [CURB_H + 0.95, CURB_H + 1.12, GOL_CREAM]]) golQuad(s, [x0, a, z], [x1, a, z], [x1, b, z], [x0, b, z], q, [0, 0, -1]);
}
// A works is a barn, or a row of them side by side when it is wide. Along its wall painted doors, crate labels,
// climbing vines and lanterns stand clear of the real door, at the middle of the front.
function golBarn(s: Batch, r: Recipe, t: Trim, rnd: GolRnd) {
  const w = t.x1 - t.x0, n = Math.max(1, Math.round(w / 12)), bw = w / n, wall = r.wall as number, roof = [0x8f4f36, GOL_RUST, 0x6e5a48][Math.floor(rnd() * 3)], label = Math.floor(rnd() * 3), y = t.top - 0.06;
  const bays = Math.max(1, Math.round(w / 3.4)), door = t.x0 + w * Math.round(bays / 2) / bays, H = Math.min(t.top - CURB_H - 0.5, 4), base = label ? 0x8a3a2a : 0x5f7a34, clear = (x: number, half: number) => Math.abs(x - door) > half + 1.4;
  for (let i = 0; i < n; i++) {
    const a = t.x0 + i * bw, c = a + bw / 2, top = golGambrel(s, a + (i ? 0.4 : 0), a + bw - (i < n - 1 ? 0.4 : 0), t.z0, t.z1, y, wall, roof), z = t.z0 - 0.42;
    if (bw > 5) golBoard(s, c, y + top * 0.42, z, Math.min(5.4, bw * 0.5), (label + i) % 3);
    else if (bw > 3.5) golLit(s, -2, () => s.box(c, y + top * 0.42, z, 1.3, 1.2, 0.08, 0xe8b860));
  }
  golLine(s, t.x0 + 0.1, t.x1 - 0.1, t.top - 0.5, t.z0 - 0.085);
  // (A label on each side wall, for a barn on a corner.)
  if (t.z1 - t.z0 > 3) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => { golBase(s, q.x0, q.x1, q.z0 - 0.03, base); if (q.x1 - q.x0 > 4.5) golBoard(s, (q.x0 + q.x1) / 2, CURB_H + 1.2 + H / 2, q.z0 - 0.05, Math.min(q.x1 - q.x0 - 0.6, 6, H * 1.5), (label + front) % 3); });
  golBase(s, t.x0, door - 1.5, t.z0 - 0.03, base); golBase(s, door + 1.5, t.x1, t.z0 - 0.03, base);
  // (The wall either side of the door, in turn: a barn door, a label.)
  if (w > 9) for (const [k, x] of [[0, (t.x0 + door) / 2 - 0.3], [1, (t.x1 + door) / 2 + 0.3]]) {
    if (!clear(x, 2.5)) continue;
    if (k === label % 2) golBoard(s, x, CURB_H + 1.65, t.z0 - 0.04, 5, 3, "still"); else golBoard(s, x, CURB_H + 0.7 + H / 2, t.z0 - 0.05, Math.min(6, H * 1.6), (label + (k ? n : 1)) % 3);
  }
  for (const x of w > 5 ? [t.x0 + 0.7, t.x1 - 0.7, door + 1.9, door - 1.9] : []) {
    if (Math.abs(x - door) > 2.2) { if (clear(x, 0.8)) golClimb(s, x, t.z0 - 0.02, CURB_H + 3.4 + rnd() * 1.8, rnd, GOL_FLOWERS[label]); }
    else golLantern(s, x, CURB_H + 3.3, t.z0 - 0.3, 0.28, 0.7);
  }
}

// ---- casks ----------------------------------------------------------------------------------------
// A cask lying along z with its head to the street.
function golCask(s: Batch, x: number, y: number, z: number, r: number, len: number, seg = 6) {
  const q = Math.PI / 2;
  s.tubeSeg(x, y, z, r, len * 0.6, GOL_HOOP, seg, q); s.cyl(x, y, z, r * 0.9, len, shade(GOL_OAK, 1.25), seg, q);
}

// ---- trim on the stock pieces -----------------------------------------------------------------------
// One drawn as if it fronted on local -z, on a piece whose front is another side (Trim.front).
const golFacing = (s: Batch, t: Trim, fn: (t: Trim) => void) => {
  const n0 = s.mark(), k = (t.front + 2) % 4, rot = golTurnOf(t.front), cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, w = (k % 2 ? t.z1 - t.z0 : t.x1 - t.x0) / 2, d = (k % 2 ? t.x1 - t.x0 : t.z1 - t.z0) / 2;
  const was = GOL_LOT.wall;
  golWall(t.front, w, d);
  fn({ ...t, x0: -w, x1: w, z0: -d, z1: d, front: 2 });
  GOL_LOT.wall = was;
  s.transformFrom(n0, { ox: cx, oz: cz, rot });
};
const golFront = (y: number): TrimDrawer => (r, _g, s, rnd, t) => { golDoorsNear(r, t); if (t.front >= 0) golFacing(s, t, (q) => { if (q.x1 - q.x0 > 4) { golArcade(s, q.x0 + 0.15, q.x1 - 0.15, q.z0, 1.2, CURB_H + y, rnd); golClimb(s, q.x1 - 0.6, q.z0 - 0.02, CURB_H + y, rnd, GOL_FLOWERS[1]); } }); };
const golLot: TrimDrawer = (r, _g, s, rnd, t) => {
  const w = t.x1 - t.x0;
  golDoorsNear(r, t); golWall(2, w / 2, (t.z1 - t.z0) / 2, (t.x0 + t.x1) / 2);
  if (r.use === "works") { golBarn(s, r, t, rnd); return; }
  if (w < 4) return;
  if (r.use === "house") {
    golHouse(s, t, rnd);
    // (A vine up each side wall, which the camera at a stop often sees more of than the front.)
    if (t.z1 - t.z0 > 4) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => { golClimb(s, q.x0 + (q.x1 - q.x0) * (rnd() < 0.5 ? 0.5 : 0.12), q.z0 - 0.02, Math.min(t.top - 0.3, CURB_H + 3 + rnd() * 2), rnd, GOL_FLOWERS[Math.floor(rnd() * 4)]); golLine(s, q.x0 + 0.05, q.x1 - 0.05, t.top - 0.42, q.z0 - 0.085); });
    return;
  }
  if (r.use === "shop" || r.use === "pavilion" || r.use === "tower") {
    // (A label painted large on each side wall, seen where a lot is on a corner or over a lower neighbour.)
    const sign = Math.floor(rnd() * 3), tall = Math.min(t.top - CURB_H - 1, 5);
    if (r.use === "pavilion") { if (t.z1 - t.z0 > 5) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => golArcade(s, q.x0 + 0.1, q.x1 - 0.1, q.z0, 0.9, CURB_H + 3.55, rnd)); }
    else if (t.z1 - t.z0 > 7 && tall > 2) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => golBoard(s, (q.x0 + q.x1) / 2, CURB_H + 0.6 + tall / 2, q.z0 - 0.05, Math.min(7, tall * 1.68), (sign + front) % 3, "still"));
    if (r.use === "tower") golLine(s, t.x0 + 0.1, t.x1 - 0.1, t.top - 0.6, t.z0 - 0.085, 0.3);
    golArcade(s, t.x0 + 0.15, t.x1 - 0.15, t.z0, 1.4, CURB_H + (r.use === "tower" ? 3.7 : 3.55), rnd);
    if (w > 6) golClimb(s, rnd() < 0.5 ? t.x0 + 0.5 : t.x1 - 0.5, t.z0 - 0.02, CURB_H + 3.7, rnd, GOL_FLOWERS[Math.floor(rnd() * 4)]);
    if (r.use === "tower") {
      if (t.high > t.top + 3.2 || t.top > 34 || w < 6) return;
      const cr = Math.min(2.1, w * 0.17), cx = (t.x0 + t.x1) / 2 + (rnd() - 0.5) * (w - 2 * cr - 2);
      golCask(s, cx, t.top + 0.5 + cr, t.z0 + 2.3, cr, 4.2);
      golLit(s, -5, () => s.box(cx, t.top + 0.66, t.z0 - 0.02, cr * 1.8, 0.2, 0.2, GOL_AMBER));
      return;
    }
    // A shop's parapet wears a skirt of roof tiles; a pavilion has a hipped roof of them.
    if (r.use === "shop") {
      const a = t.x0 - 0.15, b = t.x1 + 0.15, y = t.top, z = t.z0, c = [GOL_RUST, 0xa8522f, 0xc87848][Math.floor(rnd() * 3)];
      golQuad(s, [a, y, z - 0.85], [b, y, z - 0.85], [b, y + 0.88, z + 0.38], [a, y + 0.88, z + 0.38], c, [0, 1, -1]);
      golQuad(s, [a, y, z - 0.85], [b, y, z - 0.85], [b, y - 0.1, z], [a, y - 0.1, z], shade(c, 0.6), [0, -1, 0]);
      for (const [x, n] of [[a, -1], [b, 1]]) s.tri(x, y, z - 0.85, x, y + 0.88, z + 0.38, x, y - 0.1, z + 0.38, c, [n, 0, 0]);
    }
    else {
      const o = 0.7, y = t.top + 0.7, e = Math.min(w, t.z1 - t.z0) / 2, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, hx = Math.max(0.1, w / 2 - e), x0 = t.x0 - o, x1 = t.x1 + o, z0 = t.z0 - o, z1 = t.z1 + o, h = y + 2, c = GOL_RUST;
      s.box(cx, y - 0.08, cz, x1 - x0, 0.14, z1 - z0, shade(c, 0.7));
      for (const [k, a, b] of [[-1, z0, z1], [1, z1, z0]] as const) {
        s.tri(x0, y, a, x1, y, a, cx + hx, h, cz, c, [0, 1, k]); s.tri(x0, y, a, cx + hx, h, cz, cx - hx, h, cz, c, [0, 1, k]);
        s.tri(k < 0 ? x0 : x1, y, a, k < 0 ? x0 : x1, y, b, cx + k * hx, h, cz, shade(c, 1.15), [k, 1, 0]);
      }
    }
  }
};
// A house: a pergola over its front, or a vine row along its front garden, or both.
function golHouse(s: Batch, t: Trim, rnd: () => number) {
  const K = golSeason(), w = t.x1 - t.x0, pick = rnd();
  if (pick < 0.55 && t.z0 > 2.4) {
    const out = 1.9, y = CURB_H + 2.75, z = t.z0 - out;
    for (const x of [t.x0 + 0.2, t.x1 - 0.2]) s.tubeSeg(x, CURB_H + 1.35, z + 0.1, 0.15, 2.7, GOL_CREAM, 3);
    golArcade(s, t.x0, t.x1, t.z0, out, y, rnd);
  }
  if (pick >= 0.55) {
    // (The path to the door comes through it.)
    const bays = Math.max(1, Math.round(w / 3.4)), door = t.x1 - w * (Math.floor(bays / 2) + 0.5) / bays, z = 0.75;
    for (const [a, b] of [[t.x0, door - 1.1], [door + 1.1, t.x1]]) if (b - a > 1 && golFree(a, b)) {
      golQuad(s, [a, CURB_H, z - 0.25], [b, CURB_H, z - 0.25], [b, CURB_H + 0.5, z - 0.3], [a, CURB_H + 0.5, z - 0.3], 0x6a4a30, [0, 0, -1]);
      golLeaf(s, a, b, z + 0.35, 0.7, CURB_H + 0.45, 0.85, rnd, 1.7); golQuad(s, [a, CURB_H, z + 0.35], [b, CURB_H, z + 0.35], [b, CURB_H + 1, z + 0.35], [a, CURB_H + 1, z + 0.35], K.leaf[0], [0, 0, 1]);
      for (let x = a + 0.5; x < b - 0.2; x += 1.9) golDrop(s, x, CURB_H + 1, z - 0.42, 0.24, -0.6, K.hang[0], x);
    }
  }
  golLine(s, t.x0 + 0.05, t.x1 - 0.05, t.top - 0.42, t.z0 - 0.085);
  // (Where there is no pergola a lantern hangs at the corner, and on some a vine climbs the other.)
  if (pick >= 0.78) golClimb(s, t.x1 - 0.6, t.z0 - 0.02, CURB_H + 3.4 + rnd() * 1.4, rnd, GOL_FLOWERS[Math.floor(pick * 40) % 4]);
  if (pick >= 0.55 || t.z0 <= 2.4) golLantern(s, t.x0 + 0.5, CURB_H + 2.8, t.z0 - 0.3, 0.26, 0.65);
}

// ---- trees ----------------------------------------------------------------------------------------
const golPit = (r: Recipe, g: Batch, s: Batch, rnd: () => number) => { if (r.pit) DRAW.pit(r, g, s, rnd); pavementObstacle(r.x as number, r.z as number, 0.45, PK.tree); };
const golTurn = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return (v - Math.floor(v)) * Math.PI * 2; };
const GOL_CYPRESS: [number, number][] = [[0.45, 0], [1, 0.22], [0.72, 0.66], [0, 1]];
// An Italian cypress, and a fruit tree in blossom or in fruit.
GOL_DRAWS.golCypress = (r, g, s, rnd) => {
  const x = r.x as number, z = r.z as number, h = r.h as number, t = golTurn(x, z);
  golPit(r, g, s, rnd);
  s.lathe("golCypress", GOL_CYPRESS, x, CURB_H + 0.02, z, h * 0.12, h + 0.7, t > 3 ? 0x3f6a38 : 0x4a7440, 5, t);
};
GOL_DRAWS.golFruit = (r, g, s, rnd) => {
  const x = r.x as number, z = r.z as number, h = r.h as number, t = golTurn(x, z), K = golSeason(), q = h * 0.27, y = CURB_H + h * 0.64;
  golPit(r, g, s, rnd);
  s.tubeSeg(x, CURB_H + h * 0.26, z, 0.17, h * 0.52, 0x6a4a34, 3, 0, 0, t);
  s.ico(x, y, z, q, K.crown[t > 3 ? 1 : 0], 0.88, t);
  for (let i = 0; i < 3; i++) { const a = t + i * 2.0944, u = i % 2 ? 0.45 : -0.3, c = Math.sqrt(1 - u * u) * 0.93; golDrop(s, x + Math.cos(a) * q * c, y + u * q * 0.88 + 0.2, z + Math.sin(a) * q * c, 0.24, -0.42, K.fruit, a); }
};

// ---- on and over the pavement ------------------------------------------------------------------------
// A streetlight: an iron post with a hook, its lantern hanging over the road, a hanging basket at its
// waist and, on every other one, a banner.
const GOL_FLOWERS = [0xc83a78, 0x8a3ab0, 0xf2b030, 0xe0502a, 0xf2e6c8];
const golLamp = (s: Batch, x: number, z: number, hx: number, hz: number) => {
  const dx = Math.sign(hx - x) * (Math.abs(hx - x) > 0.1 ? 1 : 0), dz = Math.sign(hz - z) * (Math.abs(hz - z) > 0.1 ? 1 : 0), yaw = Math.atan2(-(hz - z), hx - x), L = Math.hypot(hx - x, hz - z), t = golTurn(x + DC.cx * 60, z + DC.cz * 60);
  s.tubeSeg(x, 3.8, z, 0.1, 7.6, GOL_IRON, 4);
  s.tubeSeg((x + hx) / 2, 7.6, (z + hz) / 2, 0.1, L, GOL_IRON, 3, 0, Math.PI / 2, yaw);
  golLantern(s, hx, 7.3, hz, 0.36, 0.85);
  s.cone(hx, 7.45, hz, 0.52, 0.4, GOL_IRON, 4, 0, yaw + Math.PI / 4);
  golDrop(s, x, 3.3, z, 0.6, 0.6, GOL_FLOWERS[Math.floor(t * 2) % 5], t, 6); golDrop(s, x, 3.3, z, 0.5, -0.6, golSeason().leaf[0], t);
  // (Only in a tile that has signals or neon in its lamp batch already, since the first thing in it costs a call.)
  if (t % 1 < 0.5 || DC.lamps.empty) return;
  const B = DC.lamps, ax = dz, az = dx, c = t > 3 ? 0x7b2444 : 0xe0a02e, w = 1;
  for (let i = 0; i < 2; i++) { const u = 0.14 + (i + 0.5) * w / 2; B.aux.set(u, FLAG_WAVE, Math.atan2(dz, dx)); B.box(x + ax * u, 5.5, z + az * u, w / 2, 2, 0.04, i ? GOL_CREAM : c, Math.atan2(-az, ax)); }
  B.aux.set(0, 0, -1);
};
// A swag of vine across a street on two posts in barrels, with lanterns hanging from it.
GOL_DRAWS.golGarland = (r, _g, s, rnd) => {
  const half = r.half as number, K = golSeason(), top = CURB_H + 7.7, n = 9, sag = 0.75, y = (u: number) => top - sag * 4 * u * (1 - u);
  for (const z of [-half, half]) { pavementObstacle(0, z, 0.45); s.cyl(0, CURB_H + 0.45, z, 0.42, 0.9, GOL_OAK, 8); s.box(0, CURB_H + 4, z, 0.2, 7.8, 0.2, GOL_TIMBER); s.ico(0, CURB_H + 1.1, z, 0.5, K.leaf[1], 0.7, z); }
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, za = -half + 2 * half * a, zb = -half + 2 * half * b, dy = y(b) - y(a);
    s.boxR(0, (y(a) + y(b)) / 2, (za + zb) / 2, 0.55 + rnd() * 0.35, 0.5 + rnd() * 0.3, (zb - za) * 0.98, K.leaf[i % 2], -Math.atan2(dy, zb - za), 0, 0);
    if (i % 2) golLit(s, -2, () => s.box(0, y((a + b) / 2) - 0.75, (za + zb) / 2, 0.42, 0.55, 0.42, GOL_AMBER)); else if (i) s.cone(0, y((a + b) / 2) - 0.6, (za + zb) / 2, 0.3, 0.8, K.hang[0], 4, Math.PI);
  }
  overhead(-0.6, -half + 0.5, 0.6, half - 0.5, true);
};
// A half barrel of flowers on the pavement.
GOL_DRAWS.golBarrel = (r, _g, s, rnd) => {
  pavementObstacle(0, 0, 0.5);
  s.tubeSeg(0, CURB_H + 0.38, 0, 0.5, 0.76, GOL_OAK, 7);
  golDrop(s, 0, CURB_H + 0.74, 0, 0.68, 0.4, r.c as number, rnd() * 6, 6);
};
// A stack of fruit crates with the season's fruit heaped in the top ones.
GOL_DRAWS.golCrates = (r, _g, s, rnd) => {
  const K = golSeason(), n = r.n as number, fruit = [K.fruit, K.hang[0], 0xe8b830];
  if (r.kerb) pavementObstacle(0, 0, 0.75);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 1.15, k = 1 + Math.floor(rnd() * 2.6), w = 1.02;
    s.box(x, CURB_H + k * 0.31, 0, w, k * 0.62, 0.8, i % 2 ? 0xc89a5c : 0xb5834a, (rnd() - 0.5) * 0.12);
    golDrop(s, x, CURB_H + k * 0.62 + 0.01, 0, 0.39, 0.34, fruit[i % 3], i, 6);
  }
};
// A farm stall facing local -z: a counter of fruit under a striped awning, with a lantern at each end.
GOL_DRAWS.golStall = (r, _g, s) => {
  const K = golSeason(), w = 3.6, c = r.c as number, n = 4;
  s.box(0, CURB_H + 0.5, 0, w, 1, 1.1, GOL_TIMBER);
  for (let i = 0; i < 3; i++) golDrop(s, -w / 2 + w * (i + 0.5) / 3, CURB_H + 1.01, 0, 0.52, 0.45, [K.fruit, 0xe8b830, K.hang[0]][i], i, 6);
  for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) { s.tubeSeg(x, CURB_H + 1.4, 0.5, 0.08, 2.8, GOL_CREAM, 3); golLantern(s, x, CURB_H + 2.3, -0.75, 0.24, 0.6); }
  for (let i = 0; i < n; i++) {
    const a = -w / 2 - 0.3 + (w + 0.6) * i / n, b = a + (w + 0.6) / n, q = i % 2 ? GOL_CREAM : c;
    golQuad(s, [a, CURB_H + 2.35, -1], [b, CURB_H + 2.35, -1], [b, CURB_H + 3, 0.9], [a, CURB_H + 3, 0.9], q, [0, 1, -0.3]); golQuad(s, [a, CURB_H + 2.05, -1], [b, CURB_H + 2.05, -1], [b, CURB_H + 2.35, -1], [a, CURB_H + 2.35, -1], q, [0, 0, -1]);
  }
  golQuad(s, [-w / 2 - 0.3, CURB_H + 2.33, -1], [w / 2 + 0.3, CURB_H + 2.33, -1], [w / 2 + 0.3, CURB_H + 2.97, 0.9], [-w / 2 - 0.3, CURB_H + 2.97, 0.9], 0x8a6a4a, [0, -1, 0]);
};
// A short vine row along a pavement's back, `len` m long, on posts.
GOL_DRAWS.golRow = (r, _g, s, rnd) => {
  const L = r.len as number, K = golSeason(), n = Math.max(2, Math.round(L / 2.2));
  for (const x of [-L / 2, L / 2]) s.box(x, CURB_H + 0.9, 0, 0.18, 1.8, 0.18, GOL_TIMBER);
  golQuad(s, [-L / 2, CURB_H, -0.2], [L / 2, CURB_H, -0.2], [L / 2, CURB_H + 0.5, -0.25], [-L / 2, CURB_H + 0.5, -0.25], 0x6a4a30, [0, 0, -1]);
  golLeaf(s, -L / 2, L / 2, 0.4, 0.8, CURB_H + 0.45, 1.25, rnd);
  golQuad(s, [-L / 2, CURB_H, 0.4], [L / 2, CURB_H, 0.4], [L / 2, CURB_H + 1.35, 0.4], [-L / 2, CURB_H + 1.35, 0.4], shade(K.leaf[0], 0.9), [0, 0, 1]);
  golLine(s, -L / 2, L / 2, CURB_H + 1.72, -0.12, 0.1);
  for (let i = 0; i < n; i++) golDrop(s, -L / 2 + L * (i + 0.5) / n, CURB_H + 1, -0.42, 0.27, -0.65, K.hang[i % 2], i);
};
// Vine rows: n of them `gap` m apart along x, each running `len` m away along +z from its rose bush.
GOL_DRAWS.golVines = (r, g, s, rnd) => {
  const n = r.n as number, len = r.len as number, gap = r.gap as number, K = golSeason(), bare = DC.plan?.climate?.season === "winter", w = n * gap;
  g.span(-w / 2, -0.2, -3.4, w / 2, 0, len + 3, bare ? 0xd8c23a : 0xb0a44c);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * gap;
    for (let k = 0; k < 3; k++) { const h = 1.5 + rnd() * 0.4; s.box(x, h / 2, len * (k + 0.5) / 3, 1.6 + rnd() * 0.3, h, len / 3 - 0.02, bare ? 0x7a5a3c : K.leaf[(i + k) % 2]); }
    s.box(x, 1.1, -0.3, 0.3, 2.2, 0.3, GOL_TIMBER); s.ico(x, 0.6, -0.8, 0.7, GOL_FLOWERS[i % 2 ? 0 : 3], 0.9, i);
  }
};

// A windpump over an orchard or a garden: a lattice mast, its tank and its tail. Its wheel is a mover, which
// turns at golPumps' places.
const GOL_PUMP_H = 8.6;
GOL_DRAWS.golPump = (_r, _g, s) => {
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.boxR(x * 0.55, CURB_H + 4.2, z * 0.55, 0.14, 8.5, 0.14, GOL_CREAM, z * -0.1, 0, x * 0.1);
  for (const y of [2.6, 5.4]) s.box(0, CURB_H + y, 0, 2.1 - y * 0.2, 0.1, 2.1 - y * 0.2, GOL_TIMBER);
  s.box(0, GOL_PUMP_H + CURB_H, 0.6, 0.12, 0.12, 2.4, GOL_IRON); s.box(0, GOL_PUMP_H + CURB_H, 2.1, 0.08, 1.1, 1.3, 0xc0392b);
  s.cyl(1.9, CURB_H + 0.7, 1.4, 0.95, 1.4, GOL_OAK, 8);
};
// Gold grass on the country ground, w by d m about its frame, with a pale drive `drive` m wide down its middle.
GOL_DRAWS.golField = (r, g) => {
  const w = r.w as number, d = r.d as number, v = (r.drive as number | undefined) ?? 0;
  if (!v) { g.span(-w / 2, -0.2, -d / 2, w / 2, 0, d / 2, 0xc8ac50); return; }
  for (const k of [-1, 1]) g.span(k * v / 2, -0.2, -d / 2, k * w / 2, 0, d / 2, 0xc8ac50);
  g.span(-v / 2, -0.2, -d / 2, v / 2, 0, d / 2, 0xe6d3a4);
};
// What a landmark stands on: a paved round of radius r, kept clear on the pavement.
GOL_DRAWS.golFoot = (r, g) => { const q = r.r as number; pavementObstacle(0, 0, q); g.cyl(0, CURB_H + 0.01, 0, q + 0.8, 0.06, GOL_STONE2, 14); };
// Strings of bulbs over the winery's drive, post to post, `half` m either side of it, n of them 6 m apart along +z.
GOL_DRAWS.golDrive = (r, _g, s) => {
  const h = r.half as number, n = r.n as number;
  for (let i = 0; i < n; i++) {
    const z = i * 6;
    for (const x of [-h, h]) s.box(x, 2.6, z, 0.16, 5.2, 0.16, GOL_TIMBER);
    cityString(s, -h, 5.1, z, h, 5.1, z, { hang: "bulb", colors: [0xffc860, 0xffe2a0, 0xff9a50], every: 1.3, size: 0.42, sag: 0.8 });
    if (i) for (const k of [-1, 1]) cityString(s, k * h, 5.1, z - 6, -k * h, 5.1, z, { hang: "bulb", colors: [0xffe2a0, 0xffc860], every: 1.7, size: 0.4, sag: 0.8 });
  }
};
// Where the windpumps stand, from the contents file, as [x, z, heading].
const golPumps = (plan: CityPlan): [number, number, number][] => plan.contents ? [...plan.contents.blocks.values()].flatMap((l) => l.filter((r) => r.k === "golPump").map((r) => r.at!)) : [];

// ---- landmarks ---------------------------------------------------------------------------------------
const GOL_STONE = 0xe0c898, GOL_STONE2 = 0xc9ab78;
// An arched opening on a wall facing -z (or +z), w wide and h tall to its crown.
function golArch(s: Batch, x: number, y: number, z: number, w: number, h: number, c: number, k = -1) {
  const r = w / 2, n = 6, P = (i: number): GolPt => { const a = Math.PI * i / n; return [x + Math.cos(a) * r, y + h - r + Math.sin(a) * r, z]; };
  golQuad(s, [x - r, y, z], [x + r, y, z], [x + r, y + h - r, z], [x - r, y + h - r, z], c, [0, 0, k]);
  for (let i = 0; i < n; i++) s.tri(x, y + h - r, z, ...P(i), ...P(i + 1), c, [0, 0, k]);
}
// The winery outside the south edge: a stone hall and its tower, facing north to 13th St.
function golWinery(b: Batch, lit: boolean) {
  const doors = [-12, -6, 0, 6, 12], face = -7.06;
  if (lit) {
    for (const x of doors) { golArch(b, x, 0.3, face - 0.05, 2.3, 3.5, 0xffb848); golArch(b, x, 5.6, face - 0.05, 1.3, 2.2, 0xffd27a); }
    for (const y of [10.5, 15.5]) { golArch(b, 21, y, -3.22, 1.5, 3, 0xffc860); golArch(b, 21, y, 3.22, 1.5, 3, 0xffc860, 1); }
    for (const x of [-15, -9, -3, 3, 9, 15]) b.box(x, 4.6, face - 0.3, 0.4, 0.6, 0.4, 0xffe0a0);
    return;
  }
  b.span(-17, 0, -7, 17, 9, 7, 0xf2dcae); b.span(-17.2, 0, -7.2, 17.2, 1.1, 7.2, GOL_STONE2); b.span(-17.3, 8.6, -7.35, 17.3, 9.05, 7.35, GOL_CREAM);
  b.prism(0, 12, 0, 35.2, 6, 16, GOL_RUST); b.box(0, 15, 0, 35, 0.3, 0.5, shade(GOL_RUST, 0.7));
  for (const x of doors) { golArch(b, x, 0.3, face - 0.02, 3, 4, GOL_CREAM); golArch(b, x, 0.3, face - 0.04, 2.4, 3.6, 0x7b2444); golArch(b, x, 5.6, face - 0.02, 1.4, 2.3, 0x5a3a24); }
  b.span(18, 0, -3.1, 24, 22, 3.1, 0xf2dcae); b.span(17.7, 8.4, -3.4, 24.3, 9, 3.4, GOL_CREAM); b.span(17.6, 21.4, -3.5, 24.4, 22.1, 3.5, GOL_CREAM);
  b.cone(21, 25.5, 0, 5, 7, GOL_RUST, 4, 0, Math.PI / 4); b.box(21, 30, 0, 0.16, 2.6, 0.16, GOL_IRON); b.box(21.7, 30.6, 0, 1.6, 0.8, 0.1, 0xe0a02e);
  for (const z of [-3.16, 3.16]) for (const y of [10.5, 15.5]) golArch(b, 21, y, z, 1.6, 3.1, 0x5a3a24, Math.sign(z));
  for (const k of [-1, 1]) for (const [x, y] of [[0, 1.5], [3.2, 1.5], [1.6, 4.3]]) golCask(b, (k < 0 ? -20.5 : 27.5) - x * (k < 0 ? 1 : -1), y, -4, 1.5, 3.6, 10);
}
const GOL_CASK: [number, number][] = [[0.8, 0], [1, 0.3], [1, 0.7], [0.8, 1]];
// The cellar tower on block 146: square stone, an open top with a giant cask in it under a pointed roof.
function golTower(b: Batch, lit: boolean) {
  const faces = (fn: (x: number, z: number, w: number) => void) => { for (let i = 0; i < 4; i++) { const n0 = b.mark(); fn(0, 0, 0); b.transformFrom(n0, { ox: 0, oz: 0, rot: i * Math.PI / 2 }); } };
  if (lit) {
    faces(() => { for (const y of [7, 12.5]) golArch(b, 0, y, -2.84, 1, 2.4, 0xffc860); b.box(0, 24.6, -2.7, 4.6, 0.25, 0.2, 0xffb040); golArch(b, 0, 0.5, -2.95, 1.5, 2.9, 0xffa838); });
    b.lathe("golCask", GOL_CASK, 0, 19.15, 0, 2.26, 4.9, 0xd88a30, 12); for (const y of [20.1, 23]) b.tubeSeg(0, y, 0, 2.2, 0.3, 0x5a3010, 12); b.tubeSeg(0, 21.6, 0, 2.32, 0.7, 0xb03060, 12);
    return;
  }
  b.span(-3.1, 0, -3.1, 3.1, 1.2, 3.1, GOL_STONE2); b.span(-2.75, 1, -2.75, 2.75, 18.4, 2.75, GOL_STONE); b.span(-3.2, 18.2, -3.2, 3.2, 19, 3.2, GOL_CREAM);
  b.span(-3, 9.6, -3, 3, 10.1, 3, GOL_STONE2);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(x * 2.6, 21.8, z * 2.6, 0.55, 5.8, 0.55, GOL_STONE);
  b.span(-3.2, 24.4, -3.2, 3.2, 25, 3.2, GOL_CREAM); b.cone(0, 28, 0, 5, 6, GOL_RUST, 4, 0, Math.PI / 4); b.ico(0, 31.2, 0, 0.5, 0xf0c040);
  // (The cask stands on its end, its bulge and hoops in the open top.)
  b.lathe("golCask", GOL_CASK, 0, 19.2, 0, 2.2, 4.8, GOL_OAK, 12); for (const y of [20.1, 23]) b.tubeSeg(0, y, 0, 2.13, 0.3, GOL_HOOP, 12); b.tubeSeg(0, 21.6, 0, 2.26, 0.7, 0x7b2444, 12);
  faces(() => { for (const y of [7, 12.5]) golArch(b, 0, y, -2.78, 1.3, 2.8, 0x5a3a24); golArch(b, 0, 0.3, -3.13, 2, 3.4, 0x7b2444); for (const x of [-2.1, 2.1]) b.box(x, 6.4, -2.86, 0.7, 8 + x, 0.22, 0x5f8f30); });
}
// The press house outside the north edge, facing south to 37th St: a round barn under a cone, with a lantern.
function golPress(b: Batch, lit: boolean) {
  const n = 14, at = (i: number, fn: () => void) => { const n0 = b.mark(); fn(); b.transformFrom(n0, { ox: 0, oz: 0, rot: i * Math.PI * 2 / n + Math.PI / n }); }, R = 8 * Math.cos(Math.PI / n);
  if (lit) { for (let i = 0; i < n; i++) at(i, () => golArch(b, 0, i % 2 ? 3.6 : 0.4, -R - 0.06, 1.5, i % 2 ? 2 : 3.6, 0xffb848)); b.cyl(0, 15.2, 0, 1.15, 1.5, 0xffd27a, 8); return; }
  b.cyl(0, 3.6, 0, 8, 7.2, 0xa8452e, n); b.cyl(0, 0.5, 0, 8.25, 1, GOL_STONE2, n); b.cyl(0, 7.2, 0, 8.4, 0.5, GOL_CREAM, n); b.cone(0, 10.9, 0, 9, 7, 0x7a4a34, n); b.cyl(0, 15, 0, 1.4, 1.9, GOL_CREAM, 8); b.cone(0, 17, 0, 1.9, 2, GOL_RUST, 8);
  for (let i = 0; i < n; i++) at(i, () => { if (i % 2) golArch(b, 0, 3.4, -R - 0.03, 1.8, 2.4, GOL_CREAM); else { golArch(b, 0, 0.2, -R - 0.03, 2.4, 4.2, GOL_CREAM); } });
}

// ---- movers ------------------------------------------------------------------------------------------
// Hot air balloons drift round these places by morning and late afternoon, in three liveries, their baskets over 28 m and their crowns
// under 47 m; after dark they hang lower in the sky as lanterns.
// Where the balloons float: over the garlands, which hang on the busiest streets, so that a truck driving one
// looks along it at them. They drift along the street, clear of the towers beside it.
const golSky = (plan: CityPlan): [number, number, number][] => {
  const at: [number, number, number][] = [];
  for (const l of plan.contents?.streets.values() ?? []) for (const r of l) if (r.k === "golGarland" && at.length < 12 && at.every(([x, z]) => Math.hypot(r.at![0] - x, r.at![1] - z) > 150)) at.push(r.at!);
  return at;
};
const GOL_LIVERY: [number, number][] = [[0x8c2448, 0xf6ecd0], [0xf0b030, 0xe0602a], [0x1f8f94, 0xf6f0e0]];
function golBalloon(b: Batch, a: number, c: number) {
  // (Its gores in two colours, each a strip of five flats from the mouth up to the crown.)
  const P = [[0.13, 0], [0.62, 0.28], [0.98, 0.58], [0.8, 0.86], [0.3, 0.985], [0, 1]], n = 12, R = 6.6, H = 14;
  for (let i = 0; i < n; i++) {
    const u = i / n * Math.PI * 2, v = (i + 1) / n * Math.PI * 2, f: [number, number, number] = [Math.cos((u + v) / 2), 0.1, Math.sin((u + v) / 2)];
    b.aux.set(0, 0, -6);
    for (let k = 0; k < 5; k++) { const [r, y] = P[k], [q, z] = P[k + 1], p = (an: number, rr: number, yy: number): GolPt => [Math.cos(an) * rr * R, 2.6 + yy * H, Math.sin(an) * rr * R]; if (q) golQuad(b, p(u, r, y), p(v, r, y), p(v, q, z), p(u, q, z), i % 2 ? a : c, [f[0], k > 2 ? 1 : k ? 0 : -0.6, f[2]], true); else b.tri(...p(u, r, y), ...p(v, r, y), ...p(u, 0, z), i % 2 ? a : c, [0, 1, 0], true); }
    b.aux.set(0, 0, -1);
  }
  b.box(0, 0.6, 0, 1.6, 1.2, 1.6, GOL_OAK); for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) b.box(x * 0.7, 1.9, z * 0.7, 0.07, 1.6, 0.07, GOL_IRON);
  b.aux.set(0, 0, -2); b.box(0, 2.1, 0, 0.6, 0.7, 0.6, 0xffc040); b.aux.set(0, 0, -1);
}

export const GOL_DRESS: CityDress = {
  draws: GOL_DRAWS,
  trim: { lotBuilding: golLot, rowHouse: golFront(3), shop: golFront(3.55), court: golFront(3.3) },
  lamp: golLamp,
  marks: () => [
    { name: "cellar tower", at: [218, -506, 0.3], draw: (b) => golTower(b, false), lights: (b) => golTower(b, true) },
    { name: "winery", at: [165, 765, 0], draw: (b) => golWinery(b, false), lights: (b) => golWinery(b, true) },
    { name: "press house", at: [430, -752, Math.PI], draw: (b) => golPress(b, false), lights: (b) => golPress(b, true) },
  ],
  movers: (plan) => {
    const sky = golSky(plan), pumps = golPumps(plan), calm = !["rain", "storm", "fog"].includes(plan.climate?.weather ?? "clear");
    return [
      ...GOL_LIVERY.map(([a, c], k): CityMover => ({
        n: Math.ceil((sky.length - k) / 3), reach: 420, draw: (b) => golBalloon(b, a, c),
        pose(t, i, p) { const at = sky[i * 3 + k], u = t * 0.1 + k * 2 + i; const v = Math.cos(u) * 16; p.x = at[0] + Math.cos(at[2]) * v; p.z = at[1] - Math.sin(at[2]) * v; p.y = 28.5 + Math.sin(u * 1.7); p.yaw = u * 0.4; p.show = calm; },
      })),
      ...(pumps.length ? [{
        n: pumps.length, reach: 150,
        draw(b: Batch) { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, e = a + 0.34, q = (r: number, an: number, x: number): GolPt => [x, Math.cos(an) * r, Math.sin(an) * r]; for (const f of [-1, 1]) golQuad(b, q(0.5, a, 0), q(2.3, a, 0), q(2.3, e, 0.3), q(0.5, e, 0.1), i % 2 ? GOL_CREAM : 0xc0392b, [f, 0, 0]); } b.cyl(0.1, 0, 0, 0.35, 0.5, GOL_IRON, 6, 0, Math.PI / 2); },
        pose(t: number, i: number, p: MoverPose) { const [x, z, h] = pumps[i]; p.x = x - Math.sin(h) * 0.7; p.z = z - Math.cos(h) * 0.7; p.y = GOL_PUMP_H + CURB_H; p.yaw = h + Math.PI / 2; p.roll = t * (1.1 + (i % 3) * 0.25) + i; },
      }] : []),
    ];
  },
  backdrop(b, B) {
    // Gold hills in three ridges, oaks on the nearest and a slope of vines.
    const hill = (d: number, n: number, h0: number, h1: number, c: number, k: number) => {
      for (let i = 0; i < n; i++) { const a = (i + B.rnd() * 0.5) / n * Math.PI * 2, [x, z] = B.at(a, d), h = h0 + (h1 - h0) * B.rnd(); b.ico(x, 0, z, d * 4.2 / n, B.haze(shade(c, 0.92 + B.rnd() * 0.16), k), h / (d * 4.2 / n), a); }
    };
    hill(B.R + 260, 13, 80, 120, 0x93925a, 0.55); hill(B.R + 120, 16, 45, 85, 0xb99a52, 0.36); hill(B.R, 20, 24, 48, 0xd8b45c, 0.2);
    for (let i = 0; i < 34; i++) { const a = B.rnd() * Math.PI * 2, [x, z] = B.at(a, B.R - 90 + B.rnd() * 60); b.ico(x, 8 + B.rnd() * 14, z, 7 + B.rnd() * 6, B.haze(0x4f6434, 0.25), 0.8, a); }
    for (let i = 0; i < 40; i++) { const a = B.rnd() * Math.PI * 2, [x, z] = B.at(a, B.R - 100); b.cone(x, 16, z, 3.4, 34, B.haze(0x3b5f36, 0.22), 5, 0, a); }
  },
};
