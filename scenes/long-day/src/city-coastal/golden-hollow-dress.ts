// Golden Hollow's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// golden-hollow-look.ts, its trim, its lamp, its backdrop, its movers and its smoke. Every
// top-level name starts with "gol", "GOL" or "Gol", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { shade } from "../colour.ts";
import { PK } from "../cityprobes.ts";
import type { Drawer, Recipe, Trim, TrimDrawer } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { DOCK_PLATFORM, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { frontRect } from "../citykit.ts";
import { FRONT_NODE, RIGHT, frontPt } from "../shapes.ts";
import { GOL_BOARDS, GOL_SIGNS } from "./golden-hollow-look.ts";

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
// a mound of flowers or fruit, and with two it is against a wall behind it (+z, or turned by `turn`), so only its front is drawn.
function golDrop(s: Batch, x: number, y: number, z: number, r: number, h: number, c: number, turn = 0, n = 3) {
  if (n === 2) turn += Math.PI;
  const q = Math.PI * 2 / (n === 2 ? 4 : n), P = (i: number): GolPt => [x + Math.cos(turn + i * q) * r, y, z + Math.sin(turn + i * q) * r];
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
// along its length, about `h` m high over y. Its sides close it, and so does its underside where a camera can be
// below it.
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
  if (y > 1.2) golQuad(s, [x0, y, z], [x1, y, z], [x1, y, z - out], [x0, y, z - out], shade(K[0], 0.6), [0, -1, 0]);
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
    else golDrop(s, x, y - 0.05, f - 0.08, 0.22, -0.6, K.hang[(i >> 1) % 2], i);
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
// A row of vines from x0 to x1 standing round z, `h` m of leaf over its soil, with a bunch of fruit every `every` m.
// (A low one stands before a house, so it has no back.)
function golHedge(s: Batch, x0: number, x1: number, z: number, h: number, every: number, rnd: GolRnd) {
  const K = golSeason(), n = Math.max(1, Math.round((x1 - x0) / every));
  golQuad(s, [x0, CURB_H, z - 0.2], [x1, CURB_H, z - 0.2], [x1, CURB_H + 0.5, z - 0.25], [x0, CURB_H + 0.5, z - 0.25], 0x6a4a30, [0, 0, -1]);
  golLeaf(s, x0, x1, z + 0.4, 0.8, CURB_H + 0.45, h, rnd, h > 1 ? 3 : 1.7);
  if (h > 1) golQuad(s, [x0, CURB_H, z + 0.4], [x1, CURB_H, z + 0.4], [x1, CURB_H + 0.3 + h * 0.8, z + 0.4], [x0, CURB_H + 0.3 + h * 0.8, z + 0.4], shade(K.leaf[0], 0.9), [0, 0, 1]);
  for (let i = 0; i < n; i++) golDrop(s, x0 + (x1 - x0) * (i + 0.5) / n, CURB_H + 1, z - 0.42, 0.26, -0.62, K.hang[i % 2], 0, 2);
}
// A climbing vine on a wall at z, in bloom, about x from the ground to y1: clumps of leaf on a thin stem, each
// clump out to one side of it.
function golClimb(s: Batch, x: number, z: number, y1: number, rnd: GolRnd, bloom: number) {
  if (!golFree(x - 0.9, x + 0.9)) return;
  const K = golSeason().leaf, n = 4;
  let y = CURB_H + 0.04, cx = x, w = 0.16, d = 0.1;
  for (let i = 1; i <= n; i++) {
    const fat = i % 2, y2 = CURB_H + (y1 - CURB_H) * (i - (fat ? 0.35 : 0)) / n, w2 = i === n ? 0.06 : fat ? 0.5 + rnd() * 0.25 : 0.2, d2 = fat ? 0.4 : 0.14, cx2 = x + (fat ? (i > 1 ? 0.22 : -0.22) : (rnd() - 0.5) * 0.3), c = K[fat];
    golQuad(s, [cx - w, y, z], [cx2 - w2, y2, z], [cx2, y2, z - d2], [cx, y, z - d], c, [-1, fat ? -0.4 : 0.5, -1]); golQuad(s, [cx + w, y, z], [cx2 + w2, y2, z], [cx2, y2, z - d2], [cx, y, z - d], shade(c, 0.82), [1, fat ? -0.4 : 0.5, -1]);
    if (fat) for (const u of [-0.3, 0.28]) golDrop(s, cx2 + u, y2 - 0.1 + u * 0.6, z - 0.24, 0.2, 0.3, bloom, 0, 2);
    y = y2; cx = cx2; w = w2; d = d2;
  }
}

// ---- barns ----------------------------------------------------------------------------------------
// How a works' roof goes across its width, half of it H: a gambrel, a steep gable, a vault, a monitor and a single slope.
const golProfile = (kind: number, H: number): [x: number, y: number][] => {
  const o = 0.4, kx = H * 0.66, ky = Math.min(2.9, H * 0.46), m = H * 0.34, my = Math.min(2.4, H * 0.36);
  return kind === 0 ? [[-H - o, 0], [-kx, ky], [0, ky + Math.min(1.7, H * 0.27)], [kx, ky], [H + o, 0]]
    : kind === 1 ? [[-H - o, 0], [0, Math.min(5.2, H * 0.86)], [H + o, 0]]
    : kind === 2 ? [0, 1, 2, 3, 4, 5, 6].map((i): [number, number] => [-Math.cos(i * Math.PI / 6) * (H + o), Math.sin(i * Math.PI / 6) * Math.min(3.4, H * 0.62)])
    : kind === 3 ? [[-H - o, 0], [-m, my], [-m, my + 1.3], [0, my + 2.1], [m, my + 1.3], [m, my], [H + o, 0]]
    : [[-H - o, 0], [-H + 0.2, Math.min(4, H * 0.62)], [H + o, 0]];
};
// A works' roof over the rectangle, its ridge along z and its gables to the street, cream at its edge.
// `y` is its eaves; it returns how high it rises.
function golBarnRoof(s: Batch, x0: number, x1: number, z0: number, z1: number, y: number, wall: number, roof: number, kind: number): number {
  const H = (x1 - x0) / 2, cx = (x0 + x1) / 2, o = 0.4, a = z0 - 0.35, b = z1 + 0.35, P = golProfile(kind, H), n = P.length, top = Math.max(...P.map((p) => p[1]));
  for (let i = 0; i < n - 1; i++) {
    const [px, py] = P[i], [qx, qy] = P[i + 1], glass = kind === 3 && px === qx, c = glass ? 0x6f8c94 : i > 0 && i < n - 2 ? shade(roof, 1.14) : roof, f = [px + qx < 0 || (kind === 4 && !i) ? -1 : 1, glass ? 0 : 1, 0] as const;
    s.tri(cx + px, y + py, a, cx + qx, y + qy, a, cx + qx, y + qy, b, c, f); s.tri(cx + px, y + py, a, cx + qx, y + qy, b, cx + px, y + py, b, c, f);
  }
  s.tri(cx - H - o, y, a, cx + H + o, y, a, cx + H + o, y, b, shade(roof, 0.6), [0, -1, 0]); s.tri(cx - H - o, y, a, cx + H + o, y, b, cx - H - o, y, b, shade(roof, 0.6), [0, -1, 0]);
  const gable = (z: number, k: number, c: number, nz: number) => { for (let i = 0; i < n - 1; i++) s.tri(cx, y, z, cx + P[i][0] * k, y + P[i][1] * k, z, cx + P[i + 1][0] * k, y + P[i + 1][1] * k, z, c, [0, 0, nz]); };
  gable(a, 1, GOL_CREAM, -1); gable(a - 0.03, 0.88, wall, -1); gable(b, 1, wall, 1);
  // (A cupola on a gable's ridge, and two vents on a vault's.)
  if (kind === 1 && H > 3) { s.box(cx, y + top + 0.35, (a + b) / 2, 1.4, 1.5, 1.4, GOL_CREAM); s.prism(cx, y + top + 1.5, (a + b) / 2, 1.9, 0.8, 1.9, roof, 0); }
  if (kind === 2 && H > 3) for (const u of [0.3, 0.7]) s.tubeSeg(cx, y + top + 0.3, a + (b - a) * u, 0.42, 1.2, GOL_HOOP, 5);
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
// What stands 1 to 3 m up a wall at z, where the camera at a stop looks, about w m wide round x: a crate label,
// a row of cask heads, a rising sun, or a trellis of vine in fruit. All of them glow after dark.
function golLow(s: Batch, x: number, z: number, w: number, kind: number, rnd: GolRnd, y = CURB_H + 1.95) {
  const K = golSeason(), k = kind % 6;
  if (!golFree(x - w / 2, x + w / 2)) return;
  if (k < 3) { golBoard(s, x, y, z, w, k); return; }
  const disc = (cx: number, r: number, c: number, at: number) => { for (let i = 1; i < 7; i++) { const p = (j: number): GolPt => [cx + Math.cos(j * Math.PI / 4) * r, y + Math.sin(j * Math.PI / 4) * r, at]; s.tri(...p(0), ...p(i), ...p(i + 1), c, [0, 0, -1], true); } };
  if (k === 3) { const n = Math.max(1, Math.floor(w / 1.5)); golLit(s, -5, () => { for (let i = 0; i < n; i++) { const cx = x + (i - (n - 1) / 2) * 1.5; disc(cx, 0.72, GOL_HOOP, z); disc(cx, 0.6, shade(GOL_OAK, i % 2 ? 1.3 : 1.1), z - 0.03); disc(cx, 0.14, 0x7b2444, z - 0.06); } }); return; }
  if (k === 4) {
    const h = Math.min(0.95, w * 0.3), q = (i: number): GolPt => [x + Math.max(-w / 2, Math.min(w / 2, Math.cos(i * Math.PI / 10) * w)), y - h + Math.min(2 * h, Math.sin(i * Math.PI / 10) * w), z - 0.03];
    golLit(s, -6, () => { golQuad(s, [x - w / 2, y - h, z], [x + w / 2, y - h, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], 0xa8432e, [0, 0, -1], true); for (let i = 0; i < 10; i += 2) s.tri(x, y - h, z - 0.03, ...q(i + 0.5), ...q(i + 1.5), 0xf0b030, [0, 0, -1], true); const p = (i: number): GolPt => [x + Math.cos(i * Math.PI / 5) * h, y - h + Math.sin(i * Math.PI / 5) * h, z - 0.06]; for (let i = 0; i < 5; i++) s.tri(x, y - h, z - 0.06, ...p(i), ...p(i + 1), 0xf7d86a, [0, 0, -1], true); });
    return;
  }
  for (const u of [-0.5, 0, 0.5]) golQuad(s, [x + u * w - 0.07, CURB_H + 0.3, z], [x + u * w + 0.07, CURB_H + 0.3, z], [x + u * w + 0.07, y + 0.8, z], [x + u * w - 0.07, y + 0.8, z], GOL_CREAM, [0, 0, -1]);
  golLeaf(s, x - w / 2, x + w / 2, z, 0.35, y - 0.2, 0.95, rnd, 2); golLine(s, x - w / 2, x + w / 2, y - 0.4, z - 0.03, 0.1);
  for (let a = x - w / 2 + 0.5; a < x + w / 2; a += 1) golDrop(s, a, y - 0.15, z - 0.2, 0.24, -0.75, K.hang[a > x ? 1 : 0], 0, 2);
}
// A box of flowers on a wall at z, under a window.
function golBox(s: Batch, x: number, z: number, c: number, rnd: GolRnd) {
  if (!golFree(x - 1.1, x + 1.1)) return;
  golLeaf(s, x - 1, x + 1, z - 0.02, 0.4, CURB_H + 0.75, 0.4, rnd, 1);
  for (const u of [-0.7, 0, 0.7]) golDrop(s, x + u, CURB_H + 1.05, z - 0.3, 0.3, 0.3, GOL_FLOWERS[(c + (u ? 1 : 0)) % 4], 0, 2);
}
// A run of golLow's pieces along a wall from x0 to x1, `w` m wide and `every` m apart, clear of a door at `door`. Each is
// different from the last, and only the first may be a crate label.
function golRun(s: Batch, x0: number, x1: number, z: number, w: number, every: number, rnd: GolRnd, door = NaN) {
  const n = Math.max(1, Math.floor((x1 - x0 - 0.4) / every)), from = Math.floor(rnd() * 6), q = Math.min(w, x1 - x0 - 0.5);
  for (let i = 0; i < n && q > 1.4; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; if (!(Math.abs(x - door) < q / 2 + 0.8)) golLow(s, x, z, q, i ? 3 + (from + i) % 3 : from, rnd); }
}
// A works is a barn, or a row of them side by side when it is wide, under one of golProfile's roofs. Along its wall painted doors, crate labels,
// climbing vines and lanterns stand clear of the real door, at the middle of the front.
function golBarn(s: Batch, r: Recipe, t: Trim, rnd: GolRnd) {
  const w = t.x1 - t.x0, n = Math.max(1, Math.round(w / 12)), bw = w / n, wall = r.wall as number, roof = [0x8f4f36, GOL_RUST, 0x6e5a48][Math.floor(rnd() * 3)], label = Math.floor(rnd() * 3), kind = Math.floor(rnd() * 5), named = rnd() < 0.5, y = t.top - 0.06;
  const bays = Math.max(1, Math.round(w / 3.4)), door = t.x0 + w * Math.round(bays / 2) / bays, base = label ? 0x8a3a2a : 0x5f7a34, clear = (x: number, half: number) => Math.abs(x - door) > half + 1.4;
  for (let i = 0; i < n; i++) {
    const a = t.x0 + i * bw, c = a + bw / 2, top = golBarnRoof(s, a + (i ? 0.4 : 0), a + bw - (i < n - 1 ? 0.4 : 0), t.z0, t.z1, y, wall, roof, kind), z = t.z0 - 0.42;
    if (bw > 5 && named && kind < 4 && i === n >> 1) golBoard(s, c, y + top * 0.42, z, Math.min(5.4, bw * 0.5, top * 1.25), label);
    else if (bw > 3.5) golLit(s, -2, () => s.box(c, y + top * 0.42, z, 1.3, 1.2, 0.08, 0xe8b860));
  }
  golLine(s, t.x0 + 0.1, t.x1 - 0.1, t.top - 0.5, t.z0 - 0.085);
  // (A label on each side wall, for a barn on a corner.)
  if (t.z1 - t.z0 > 3) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => { golBase(s, q.x0, q.x1, q.z0 - 0.03, base); golRun(s, q.x0, q.x1, q.z0 - 0.05, 3.2, 6, rnd); });
  golBase(s, t.x0, door - 1.5, t.z0 - 0.03, base); golBase(s, door + 1.5, t.x1, t.z0 - 0.03, base);
  // (The wall either side of the door: the big barn door on one, and the low art along both.)
  const big = w > 14 ? (label % 2 ? t.x0 + 4 : t.x1 - 4) : NaN;
  if (clear(big, 2.5) && golFree(big - 2.5, big + 2.5)) golBoard(s, big, CURB_H + 1.65, t.z0 - 0.04, 5, 3, "still");
  for (const [a, b] of [[t.x0 + 1.3, door - 2.2], [door + 2.2, t.x1 - 1.3]]) if (b - a > 1.8) { if (big > a && big < b) golRun(s, big < door ? big + 2.6 : a, big < door ? b : big - 2.6, t.z0 - 0.05, 3, 5, rnd); else golRun(s, a, b, t.z0 - 0.05, 3, 5, rnd); }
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
const golFacade = (y: number): TrimDrawer => (r, _g, s, rnd, t) => { golDoorsNear(r, t); if (t.front >= 0) golFacing(s, t, (q) => { if (q.x1 - q.x0 > 4) { golArcade(s, q.x0 + 0.15, q.x1 - 0.15, q.z0, 1.2, CURB_H + y, rnd); golClimb(s, q.x1 - 0.6, q.z0 - 0.02, CURB_H + y, rnd, GOL_FLOWERS[1]); } });
  if (t.front >= 0) for (const k of [1, 3]) golFacing(s, { ...t, front: (t.front + k) % 4 }, (q) => { if (q.x1 - q.x0 > 4) golLow(s, 0, q.z0 - 0.04, 3, 5, rnd); });
};
// The block at z in a lot's own frame, at the middle of its width.
function golBlock(r: Recipe, t: Trim, z: number) {
  const [x0, z0, h] = r.at!, c = Math.cos(h), sn = Math.sin(h), x = (t.x0 + t.x1) / 2;
  return DC.plan?.graph.blockAt(x0 + c * x + sn * z, z0 - sn * x + c * z)?.id;
}
// Whether a street runs behind a lot: its block ends within 9 m of the lot's back wall.
const golStreetBehind = (r: Recipe, t: Trim) => golBlock(r, t, t.z1 + 9) !== golBlock(r, t, t.z0);
const golLot: TrimDrawer = (r, _g, s, rnd, t) => {
  const w = t.x1 - t.x0;
  golDoorsNear(r, t); golWall(2, w / 2, (t.z1 - t.z0) / 2, (t.x0 + t.x1) / 2);
  if (r.use === "works") { golBarn(s, r, t, rnd); return; }
  if (w < (r.use === "house" ? 2.5 : 4)) return;
  if (r.use === "house") {
    golHouse(s, t, rnd);
    // (A vine or a trellis up each side wall, and up a back wall with no more of its own block behind it, so that
    // it faces a street: the camera at a stop often sees more of them than of the front.)
    for (const front of golStreetBehind(r, t) ? [1, 3, 0] : [1, 3]) golFacing(s, { ...t, front }, (q) => {
      const W = q.x1 - q.x0, mid = rnd() < 0.5 || W < 3;
      if (W < 1.8) return;
      // (A side in a narrow gap, on which only what climbs a corner shows: a house has no awning, so the dressing
      // script keeps its sides in gaps there, as the sum of their numbers.)
      const gap = !!((r.awning as number ?? 0) & [0, 1, 0, 2][front]);
      if (rnd() < 0.6) { if (!gap) golLow(s, 0, q.z0 - 0.04, Math.min(3, W - (W > 3 ? 1 : 0.4)), 5, rnd); } else if (!gap || !mid) golClimb(s, mid ? 0 : W * -0.38, q.z0 - 0.02, Math.min(t.top - 0.3, CURB_H + 3 + rnd() * 2), rnd, GOL_FLOWERS[Math.floor(rnd() * 4)]);
      golLine(s, q.x0 + 0.05, q.x1 - 0.05, t.top - 0.42, q.z0 - 0.085);
    });
    return;
  }
  if (r.use === "shop" || r.use === "pavilion" || r.use === "tower") {
    // (A label painted large on each side wall, seen where a lot is on a corner or over a lower neighbour.)
    const sign = Math.floor(rnd() * 3), tall = Math.min(t.top - CURB_H - 1, 5);
    if (r.use === "pavilion") { if (t.z1 - t.z0 > 5) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => golArcade(s, q.x0 + 0.1, q.x1 - 0.1, q.z0, 0.9, CURB_H + 3.55, rnd)); }
    else if (t.z1 - t.z0 > 7 && tall > 2) for (const front of [1, 3]) golFacing(s, { ...t, front }, (q) => golBoard(s, (q.x0 + q.x1) / 2, CURB_H + 0.6 + tall / 2, q.z0 - 0.05, Math.min(7, tall * 1.68), (sign + front) % 3));
    if (r.use === "tower") golLine(s, t.x0 + 0.1, t.x1 - 0.1, t.top - 0.6, t.z0 - 0.085, 0.3);
    golArcade(s, t.x0 + 0.15, t.x1 - 0.15, t.z0, 1.4, CURB_H + (r.use === "tower" ? 3.7 : 3.55), rnd);
    // (In the windows, one bay in two, and flower boxes under the others.)
    const bays = Math.max(1, Math.round(w / 3.4)), bw = w / bays, first = Math.floor(rnd() * 2), from = Math.floor(rnd() * 6);
    for (let i = 0; i < bays; i++) {
      const x = t.x0 + (i + 0.5) * bw;
      if (i === bays >> 1 && bays > 1) continue;
      if (i % 2 === first || bays < 3) golLow(s, x, t.z0 - 0.05, Math.min(2.7, bw - 0.5), from + i, rnd);
      else golBox(s, x, t.z0, from + i, rnd);
    }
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
// A dock's doors no truck backs up to, each with its own piece, so there is one either side of the bay in use.
const golDock: TrimDrawer = (r, _g, s, rnd, t) => {
  const L = r.L as DockLayout, used = dockUsedBays(L), from = Math.floor(rnd() * 6), w = Math.min(3.3, dockDoorW(L) * 2 - 0.3), d = FRONT_NODE[L.side][2], rot = Math.atan2(RIGHT[d][0], RIGHT[d][1]);
  const hall = frontRect(L.side, L.a0, L.a1, L.wall, 39.5);
  golDoorsNear(r, { ...t, ...hall });
  for (let k = 0; k < 4; k++) if (k !== [2, 0, 3, 1][L.side]) golFacing(s, { ...t, ...hall, front: k }, (q) => golRun(s, q.x0, q.x1, q.z0 - 0.06, 3.2, 5, rnd));
  GOL_LOT.wall = [];
  L.bays.forEach((a, i) => {
    // (One left part open shows the dark inside: docksite.ts.)
    if (used.includes(i) || (used.every((u) => Math.abs(u - i) > 1) && hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18)) return;
    const n0 = s.mark(), [x, z] = frontPt(L.side, a, L.wall - 0.14);
    golLow(s, 0, 0, w, from + i, rnd, DOCK_PLATFORM + 1.6);
    s.transformFrom(n0, { ox: x, oz: z, rot });
  });
  // (A shallow dock has a shop before it. A hall with an office or saw teeth on its roof has no room for kilns.)
  if (L.deep && t.front >= 0) { const seed = Math.floor(L.look * 1e6); if (t.high - t.top < 1.62) golHall(s, t, t.front, seed); else if (t.high - t.top > 1.75) golEaves(s, t, GOL_LIDS[seed % 3]); }
};
// A flat roof's edge on all four sides: a skirt of clay tiles over the parapet, 0.8 m out past the walls, with its underside and its back.
function golEaves(s: Batch, t: Trim, c: number) {
  const P = (k: number, d: number, y: number): GolPt => [(k + 1) % 4 < 2 ? t.x0 - d : t.x1 + d, y, k < 2 ? t.z0 - d : t.z1 + d], y = t.top;
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4, n = ([[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as const)[k], tone = [1, 1.1, 0.96, 0.9][k];
    golQuad(s, P(k, 0.8, y - 0.1), P(j, 0.8, y - 0.1), P(j, -0.36, y + 1.05), P(k, -0.36, y + 1.05), shade(c, tone), [n[0], 1, n[2]]);
    golQuad(s, P(k, 0.8, y - 0.1), P(j, 0.8, y - 0.1), P(j, 0, y - 0.24), P(k, 0, y - 0.24), shade(c, 0.55), [0, -1, 0]);
    golQuad(s, P(k, -0.36, y + 1.05), P(j, -0.36, y + 1.05), P(j, -0.36, y + 0.03), P(k, -0.36, y + 0.03), GOL_TIMBER, [-n[0], 0, -n[2]]);
  }
}
// A drying kiln on a roof at y: a square tower, louvres that glow after dark, a steep lid of tiles and a white cowl turned off the wind.
function golKiln(s: Batch, x: number, y: number, z: number, wall: number, roof: number, turn: number) {
  const q = Math.PI / 4;
  s.boxOpen(3, x, y + 1.55, z, 4.6, 3.1, 4.6, wall);
  for (let k = 0; k < 4; k++) { const c = Math.cos(k * 2 * q), n = Math.sin(k * 2 * q), W = (u: number, h: number, d: number): GolPt => [x + c * u + n * (2.3 + d), y + h, z - n * u + c * (2.3 + d)]; golLit(s, -5, () => golQuad(s, W(-1.5, 1.75, 0.05), W(1.5, 1.75, 0.05), W(1.5, 2.6, 0.05), W(-1.5, 2.6, 0.05), GOL_AMBER, [n, 0, c], true)); golQuad(s, W(-1.5, 2.1, 0.09), W(1.5, 2.1, 0.09), W(1.5, 2.25, 0.09), W(-1.5, 2.25, 0.09), GOL_TIMBER, [n, 0, c]); }
  s.cone(x, y + 5.05, z, 3.75, 4.1, roof, 4, 0, q);
  s.cone(x, y + 7.02, z, 0.78, 1.9, 0xf6f0e0, 5, 0.16, turn);
}
const GOL_LIDS = [GOL_RUST, 0xa8522f, 0x9c4a32], GOL_KILNS = [0xd9c7a0, 0x9c4a32, 0xe6d0a0];
// What makes a stock hall a packing house: tiled eaves, and where its roof is open a row of kilns along `back`'s end of it, clear of the side
// `front`. (`room`: how far along the roof the row begins, past what stands there.)
function golHall(s: Batch, t: Trim, front: number, seed: number, room = 0) {
  const h = (i: number) => hash2(seed, i, 0x5c, 0x901), roof = GOL_LIDS[Math.floor(h(1) * 3)];
  golEaves(s, t, roof);
  const x = front % 2 === 0, len = x ? t.x1 - t.x0 : t.z1 - t.z0, deep = x ? t.z1 - t.z0 : t.x1 - t.x0, n = 2 + Math.floor(h(2) * 2), end = room || h(3) < 0.5 ? 1 : 0;
  if (len - room < n * 5.4 + 3 || deep < 9) return;
  for (let i = 0; i < n; i++) {
    const a = 3.9 + i * 5.4, u = (x ? t.x0 : t.z0) + (end ? len - a : a), v = front === 0 || front === 1 ? (x ? t.z0 : t.x0) + 3.9 : (x ? t.z1 : t.x1) - 3.9;
    golKiln(s, x ? u : v, t.top + 0.06, x ? v : u, GOL_KILNS[Math.floor(h(4) * 3)], roof, h(5) * 6);
  }
}
// A grid block's warehouse: a painted base, crate labels low along its street walls and a great one over each, and its eaves and kilns.
const golWarehouse: TrimDrawer = (r, _g, s, rnd, t) => {
  golDoorsNear(r, t);
  const label = Math.floor(rnd() * 3);
  for (let k = 0; k < 4; k++) if (k !== r.yardSide) golFacing(s, { ...t, front: k }, (q) => {
    golBase(s, q.x0, q.x1, q.z0 - 0.03, 0x8a3a2a); golRun(s, q.x0, q.x1, q.z0 - 0.06, 3.2, 5, rnd);
    if (r.ghost !== k && t.top > CURB_H + 9) golBoard(s, 0, t.top - 2.45, q.z0 - 0.06, 6.4, (label + k) % 3);
  });
  golHall(s, t, r.yardSide as number, Math.floor(rnd() * 1e6), r.extra === "tanks" && (r.yardSide as number) % 2 === 0 ? 11 : 0);
};
// A garden shed: a gable of tiles over its walls or its roof boards, and on its -z side a door with a barrel of flowers by it.
const golShed: TrimDrawer = (r, _g, s, rnd) => {
  const x = (r.x as number | undefined) ?? 0, z = ((r.z as number | undefined) ?? 0) - 1.03, y = CURB_H, foot = y + (r.x === undefined ? 2.38 : 2.18);
  s.prism(x, foot + 0.55, z + 1.03, 3, 1.1, 2.64, GOL_LIDS[Math.floor(rnd() * 3)], 0);
  golQuad(s, [x - 0.5, y + 0.03, z], [x + 0.4, y + 0.03, z], [x + 0.4, y + 1.95, z], [x - 0.5, y + 1.95, z], GOL_CREAM, [0, 0, -1]); golQuad(s, [x - 0.4, y + 0.03, z - 0.03], [x + 0.3, y + 0.03, z - 0.03], [x + 0.3, y + 1.85, z - 0.03], [x - 0.4, y + 1.85, z - 0.03], 0x4a5a3a, [0, 0, -1]);
  s.tubeSeg(x + 0.85, y + 0.38, z - 0.5, 0.34, 0.76, GOL_OAK, 6); golDrop(s, x + 0.85, y + 0.74, z - 0.5, 0.46, 0.36, GOL_FLOWERS[Math.floor(rnd() * 4)], 0, 6);
};

// A house: a pergola over its front, or a vine row along its front garden, or both.
function golHouse(s: Batch, t: Trim, rnd: () => number) {
  const w = t.x1 - t.x0, pick = rnd();
  if (pick < 0.55 && t.z0 > 2.4) {
    const out = 1.9, y = CURB_H + 2.75, z = t.z0 - out;
    for (const x of [t.x0 + 0.2, t.x1 - 0.2]) s.tubeSeg(x, CURB_H + 1.35, z + 0.1, 0.15, 2.7, GOL_CREAM, 3);
    golArcade(s, t.x0, t.x1, t.z0, out, y, rnd);
  }
  const bays = Math.max(1, Math.round(w / 3.4)), door = t.x1 - w * (Math.floor(bays / 2) + 0.5) / bays;
  if (pick >= 0.55) {
    // (The path to the door comes through it.)
    for (const [a, b] of [[t.x0, door - 1.1], [door + 1.1, t.x1]]) if (b - a > 1 && golFree(a, b)) golHedge(s, a, b, 0.75, 0.85, 1.9, rnd);
  }
  for (let i = 0; i < bays; i++) { const x = t.x1 - w * (i + 0.5) / bays; if (Math.abs(x - door) > 1.9) golBox(s, x, t.z0, i + Math.floor(pick * 40), rnd); }
  golLine(s, t.x0 + 0.05, t.x1 - 0.05, t.top - 0.42, t.z0 - 0.085);
  // (Where there is no pergola a lantern hangs at the corner, and on some a vine climbs the other.)
  if (pick >= 0.78) golClimb(s, t.x1 - 0.6, t.z0 - 0.02, CURB_H + 3.4 + rnd() * 1.4, rnd, GOL_FLOWERS[Math.floor(pick * 40) % 4]);
  if (pick >= 0.55 || t.z0 <= 2.4) golLantern(s, t.x0 + 0.5, CURB_H + 2.8, t.z0 - 0.3, 0.26, 0.65);
}

// ---- trees ----------------------------------------------------------------------------------------
// (A tree's pit is its top alone, at the stock pit's height.)
const golPit = (r: Recipe, g: Batch) => { const x = r.x as number, z = r.z as number, y = CURB_H + 0.025; if (r.pit) golQuad(g, [x - 0.7, y, z - 0.7], [x + 0.7, y, z - 0.7], [x + 0.7, y, z + 0.7], [x - 0.7, y, z + 0.7], 0x5a4a38, [0, 1, 0]); pavementObstacle(x, z, 0.45, PK.tree); };
const golTurn = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return (v - Math.floor(v)) * Math.PI * 2; };
const GOL_CYPRESS: [number, number][] = [[0.45, 0], [1, 0.22], [0.72, 0.66], [0, 1]];
// An Italian cypress, and a fruit tree in blossom or in fruit.
GOL_DRAWS.golCypress = (r, g, s) => {
  const x = r.x as number, z = r.z as number, h = r.h as number, t = golTurn(x, z);
  golPit(r, g);
  s.lathe("golCypress", GOL_CYPRESS, x, CURB_H + 0.02, z, h * 0.12, h + 0.7, t > 3 ? 0x3f6a38 : 0x4a7440, 5, t);
};
GOL_DRAWS.golFruit = (r, g, s) => {
  const x = r.x as number, z = r.z as number, h = r.h as number, t = golTurn(x, z), K = golSeason(), q = h * 0.27, y = CURB_H + h * 0.64;
  golPit(r, g);
  s.tubeSeg(x, CURB_H + h * 0.26, z, 0.17, h * 0.52, 0x6a4a34, 3, 0, 0, t);
  s.ico(x, y, z, q, K.crown[t > 3 ? 1 : 0], 0.88, t);
  for (let i = 0; i < 3; i++) { const a = t + i * 2.0944, u = i % 2 ? 0.45 : -0.3, c = Math.sqrt(1 - u * u) * 0.93; golDrop(s, x + Math.cos(a) * q * c, y + u * q * 0.88 + 0.2, z + Math.sin(a) * q * c, 0.24, -0.42, K.fruit, a + Math.PI / 2, 2); }
};

// ---- on and over the pavement ------------------------------------------------------------------------
// A streetlight: an iron post with a hook, its lantern hanging over the road, a hanging basket at its
// waist.
const GOL_FLOWERS = [0xc83a78, 0x8a3ab0, 0xf2b030, 0xe0502a, 0xf2e6c8];
const golLamp = (s: Batch, x: number, z: number, hx: number, hz: number) => {
  const yaw = Math.atan2(-(hz - z), hx - x), L = Math.hypot(hx - x, hz - z), t = golTurn(x + DC.cx * 60, z + DC.cz * 60);
  s.tubeSeg(x, 3.8, z, 0.1, 7.6, GOL_IRON, 4);
  s.tubeSeg((x + hx) / 2, 7.6, (z + hz) / 2, 0.1, L, GOL_IRON, 3, 0, Math.PI / 2, yaw);
  golLantern(s, hx, 7.3, hz, 0.36, 0.85);
  s.cone(hx, 7.45, hz, 0.52, 0.4, GOL_IRON, 4, 0, yaw + Math.PI / 4);
  golDrop(s, x, 3.3, z, 0.6, 0.6, GOL_FLOWERS[Math.floor(t * 2) % 5], t, 6); golDrop(s, x, 3.3, z, 0.5, -0.6, golSeason().leaf[0], t);
};
// A swag of vine across a street on two posts in barrels, with lanterns hanging from it.
GOL_DRAWS.golGarland = (r, _g, s, rnd) => {
  const half = r.half as number, K = golSeason(), top = CURB_H + 7.7, n = 9, sag = 0.75, y = (u: number) => top - sag * 4 * u * (1 - u);
  for (const z of [-half, half]) { pavementObstacle(0, z, 0.45); s.tubeSeg(0, CURB_H + 0.45, z, 0.42, 0.9, GOL_OAK, 8); s.box(0, CURB_H + 4, z, 0.2, 7.8, 0.2, GOL_TIMBER); s.ico(0, CURB_H + 1.1, z, 0.5, K.leaf[1], 0.7, z); }
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, za = -half + 2 * half * a, zb = -half + 2 * half * b, dy = y(b) - y(a);
    s.boxR(0, (y(a) + y(b)) / 2, (za + zb) / 2, 0.55 + rnd() * 0.35, 0.5 + rnd() * 0.3, (zb - za) * 0.98, K.leaf[i % 2], -Math.atan2(dy, zb - za), 0, 0);
    if (i % 2) golLit(s, -2, () => s.box(0, y((a + b) / 2) - 0.55, (za + zb) / 2, 0.42, 0.5, 0.42, GOL_AMBER)); else if (i) golDrop(s, 0, y((a + b) / 2) - 0.2, (za + zb) / 2, 0.24, -0.5, K.hang[0], 0, 4);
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
  const L = r.len as number;
  for (const x of [-L / 2, L / 2]) s.box(x, CURB_H + 0.9, 0, 0.18, 1.8, 0.18, GOL_TIMBER);
  golHedge(s, -L / 2, L / 2, 0, 1.25, 2.2, rnd); golLine(s, -L / 2, L / 2, CURB_H + 1.72, -0.12, 0.1);
};
// Vine rows: n of them `gap` m apart along x, each running `len` m away along +z from its rose bush.
GOL_DRAWS.golVines = (r, g, _s, rnd) => {
  const n = r.n as number, len = r.len as number, gap = r.gap as number, K = golSeason(), bare = DC.plan?.climate?.season === "winter", w = n * gap;
  g.span(-w / 2, -0.2, -3.4, w / 2, 0, len + 3, bare ? 0xd8c23a : 0xb0a44c);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * gap;
    for (let k = 0; k < 3; k++) { const h = 1.5 + rnd() * 0.4; g.box(x, h / 2, len * (k + 0.5) / 3, 1.6 + rnd() * 0.3, h, len / 3 - 0.02, bare ? 0x7a5a3c : K.leaf[(i + k) % 2]); }
    g.box(x, 1.1, -0.3, 0.3, 2.2, 0.3, GOL_TIMBER); g.ico(x, 0.6, -0.8, 0.7, GOL_FLOWERS[i % 2 ? 0 : 3], 0.9, i);
  }
};

// A windpump over an orchard or a garden: a lattice mast, its tank and its tail. Its wheel is a mover, which
// turns at the places the contents file gives.
const GOL_PUMP_H = 8.6;
GOL_DRAWS.golPump = (_r, _g, s) => {
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.boxR(x * 0.55, CURB_H + 4.2, z * 0.55, 0.14, 8.5, 0.14, GOL_CREAM, z * -0.1, 0, x * 0.1);
  for (const y of [2.6, 5.4]) s.box(0, CURB_H + y, 0, 2.1 - y * 0.2, 0.1, 2.1 - y * 0.2, GOL_TIMBER);
  s.box(0, GOL_PUMP_H + CURB_H, 0.6, 0.12, 0.12, 2.4, GOL_IRON); s.box(0, GOL_PUMP_H + CURB_H, 2.1, 0.08, 1.1, 1.3, 0xc0392b);
  s.cyl(1.9, CURB_H + 0.7, 1.4, 0.95, 1.4, GOL_OAK, 8);
};
// The blocks' recipes of a kind, from the contents file.
const golOf = (plan: CityPlan, k: string): Recipe[] => [...plan.contents?.blocks.values() ?? []].flatMap((l) => l.filter((r) => r.k === k));

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// A wall that a sign lies on: u m to the right as one faces it, a height, and d m out from it.
type GolWall = (u: number, y: number, d: number) => GolPt;
type GolUv = readonly [number, number];
// A flat face of a convex outline in [u, y], d m out, which shines in its colour after dark if `lit`.
function golFlat(s: Batch, P: GolWall, q: readonly GolUv[], d: number, c: number, lit = true) {
  const o = P(0, 0, 0), t = P(0, 0, 1), n = [t[0] - o[0], 0, t[2] - o[2]] as const, w = q.map(([u, y]) => P(u, y, d));
  if (lit) s.aux.set(0, 0, -6);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, n, lit);
  if (lit) s.aux.set(0, 0, -1);
}
// A flat bar from one point to another, t m wide.
function golBar(s: Batch, P: GolWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, lit = true) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  golFlat(s, P, [[u0 + b, y0 - a], [u1 + b, y1 - a], [u1 - b, y1 + a], [u0 - b, y0 + a]], d, c, lit);
}
// The corners of a round of n sides, r across its half, with a flat side at its foot.
const golRound = (u: number, y: number, r: number, n: number): GolUv[] => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2 - Math.PI / 2; return [u + Math.cos(a) * r, y + Math.sin(a) * r]; });
// The emblems, of at most 14 triangles each. Each is a few flat pieces on a tile 1 by 1, which begin with a paint: 0 the main one,
// 1 the second and 2 the board's own. A piece of five numbers is a round (its middle, its radius and its sides), one of six is a
// bar from one point to another with its width, and a longer one is a convex outline's corners, anticlockwise.
const GOL_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a bunch of grapes under a leaf
  [[0, 0.27, 0.6, 0.23, 5], [0, 0.73, 0.6, 0.23, 5], [0, 0.5, 0.42, 0.21, 5], [0, 0.5, 0.17, 0.17, 5], [1, 0.3, 0.88, 0.55, 0.7, 0.9, 0.82, 0.62, 1]],
  // a sheaf of wheat
  [[0, 0.26, 0.02, 0.74, 0.02, 0.57, 0.42, 0.43, 0.42], [0, 0.43, 0.42, 0.57, 0.42, 0.95, 0.8, 0.5, 1, 0.05, 0.8], [2, 0.46, 0.5, 0.29, 0.92, 0.05], [2, 0.54, 0.5, 0.71, 0.92, 0.05], [1, 0.3, 0.41, 0.7, 0.41, 0.13]],
  // a barrel
  [[0, 0.28, 0.03, 0.72, 0.03, 0.9, 0.5, 0.72, 0.97, 0.28, 0.97, 0.1, 0.5], [1, 0.19, 0.27, 0.81, 0.27, 0.1], [1, 0.19, 0.73, 0.81, 0.73, 0.1], [2, 0.38, 0.33, 0.38, 0.67, 0.04], [2, 0.62, 0.33, 0.62, 0.67, 0.04]],
  // the sun
  [[1, 0.5, 0, 0.5, 1, 0.12], [1, 0, 0.5, 1, 0.5, 0.12], [1, 0.16, 0.16, 0.84, 0.84, 0.12], [1, 0.16, 0.84, 0.84, 0.16, 0.12], [0, 0.5, 0.5, 0.31, 8]],
  // a wine cup
  [[0, 0.36, 0.46, 0.64, 0.46, 0.84, 0.72, 0.8, 0.98, 0.2, 0.98, 0.16, 0.72], [1, 0.38, 0.52, 0.62, 0.52, 0.76, 0.76, 0.24, 0.76], [0, 0.5, 0.08, 0.5, 0.48, 0.1], [0, 0.22, 0.02, 0.78, 0.02, 0.56, 0.14, 0.44, 0.14]],
  // a key
  [[0, 0.5, 0.74, 0.26, 6], [2, 0.5, 0.74, 0.12, 4], [0, 0.5, 0.52, 0.5, 0.02, 0.13], [1, 0.55, 0.09, 0.84, 0.09, 0.12], [1, 0.55, 0.29, 0.76, 0.29, 0.11]],
  // a cart's wheel
  [[0, 0.5, 0.5, 0.5, 8], [2, 0.5, 0.5, 0.37, 6], [1, 0.5, 0.1, 0.5, 0.9, 0.09], [1, 0.1, 0.5, 0.9, 0.5, 0.09]],
  // a jug
  [[0, 0.3, 0.03, 0.62, 0.03, 0.78, 0.34, 0.58, 0.68, 0.34, 0.68, 0.14, 0.34], [0, 0.36, 0.66, 0.56, 0.66, 0.68, 0.97, 0.2, 0.97], [0, 0.6, 0.88, 0.94, 0.72, 0.09], [0, 0.92, 0.75, 0.72, 0.38, 0.09], [1, 0.2, 0.35, 0.72, 0.35, 0.12]],
  // a boot
  [[0, 0.14, 0.14, 0.5, 0.14, 0.52, 0.86, 0.1, 0.86], [0, 0.48, 0.14, 0.96, 0.14, 0.94, 0.34, 0.5, 0.52], [1, 0.1, 0.07, 0.98, 0.07, 0.13], [1, 0.05, 0.89, 0.57, 0.89, 0.16]],
  // an open book
  [[0, 0.03, 0.24, 0.48, 0.12, 0.48, 0.78, 0.03, 0.9], [0, 0.52, 0.12, 0.97, 0.24, 0.97, 0.9, 0.52, 0.78], [2, 0.12, 0.64, 0.4, 0.57, 0.07], [2, 0.12, 0.44, 0.4, 0.37, 0.07], [2, 0.6, 0.57, 0.88, 0.64, 0.07], [2, 0.6, 0.37, 0.88, 0.44, 0.07], [1, 0.5, 0.04, 0.5, 0.82, 0.07]],
  // a pear with its leaf
  [[0, 0.5, 0.31, 0.33, 7], [0, 0.22, 0.42, 0.78, 0.42, 0.61, 0.8, 0.39, 0.8], [0, 0.5, 0.78, 0.56, 1, 0.07], [1, 0.58, 0.84, 0.76, 0.78, 0.96, 0.92, 0.74, 0.97]],
  // a star in two tones, as on a barn
  Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + ((i + 1) >> 1) * Math.PI * 0.4, b = a + (i % 2 ? -0.2 : 0.2) * Math.PI; return [i % 2, 0.5, 0.48, ...[[a, 0.54], [b, 0.23]].sort((p, q) => p[0] - q[0]).flatMap(([t, r]) => [0.5 + Math.cos(t) * r, 0.48 + Math.sin(t) * r])]; }),
];
const golBoardOf = (v: number) => GOL_BOARDS[Math.floor(v / GOL_SIGNS) % GOL_BOARDS.length];
// What a board of colour c is painted with (the main paint, the second one and the board's own), and the colour of its edge.
const golPaints = (c: number) => c === GOL_CREAM_BOARD ? [0x7b2d4b, 0x6f7f3a, c] : c === GOL_OCHRE_BOARD ? [0x4a2418, 0x9a3226, c] : [0xfff2d0, 0xf0b840, c];
const GOL_CREAM_BOARD = GOL_BOARDS[2], GOL_OCHRE_BOARD = GOL_BOARDS[5];
// Emblem k on a wall, h m square about (u, y), each of its pieces 6 mm out from the last. (A star's lie side by side, so in one plane.)
function golEmblem(s: Batch, P: GolWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h;
  GOL_EMBLEMS[k].forEach((e, n) => {
    const o = d + (k === 11 ? 0 : 0.006 * n), c = paints[e[0]];
    if (e.length === 5) golFlat(s, P, golRound(X(e[1]), Y(e[2]), e[3] * h, e[4]), o, c);
    else if (e.length === 6) golBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c);
    else golFlat(s, P, Array.from({ length: (e.length - 1) / 2 }, (_, i) => [X(e[1 + i * 2]), Y(e[2 + i * 2])] as const), o, c);
  });
}
// The pieces of a golFront, each on the wall from a to e (u from the front's left) and from y0 to y1, o m out.
type GolHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// The narrow faces round a board's outline, from the wall to d m out: those of its sides from corner i to the next, for each i in `at`.
function golEdge(s: Batch, P: GolWall, q: readonly GolUv[], at: readonly number[], d: number, c: number) {
  const m = q.reduce((t, p) => [t[0] + p[0] / q.length, t[1] + p[1] / q.length], [0, 0]);
  for (const i of at) { const A = q[i], B = q[(i + 1) % q.length], O = P(m[0], m[1], 0), M = P((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0); golQuad(s, P(...A, 0), P(...B, 0), P(...B, d), P(...A, d), c, [M[0] - O[0], M[1] - O[1], M[2] - O[2]]); }
}
// A sign on a wall, in one of three makes: barrel staves held by two iron hoops, a panel of glazed tiles, or a plank behind a cask's
// head. Each has an emblem in its middle and raised bars for its words.
const golPlank: GolHung = (s, w, a, e, y0, y1, o, v) => {
  const P: GolWall = (u, y, d) => [w / 2 - u - 0.0071, y, -o - d], h = y1 - y0, m = (a + e) / 2, r = (e - a) / 2, ym = (y0 + y1) / 2, c = golBoardOf(v), paints = golPaints(c), kind = Math.floor(v * 7 / 5) % 3, k = v % GOL_SIGNS, g = 0.06;
  const words = (u0: number, u1: number, d: number, two = true) => { for (const j of [-1, 1]) { const n = m + j * (u0 + u1) / 2, l = (u1 - u0) / 2; golBar(s, P, n - l, ym + (two ? 0.1 : 0) * h, n + l, ym + (two ? 0.1 : 0) * h, h * 0.17, d, paints[0]); if (two) golBar(s, P, n - l * 0.62, ym - 0.13 * h, n + l * 0.62, ym - 0.13 * h, h * 0.09, d, paints[1]); } };
  if (kind === 0) {
    const Q = (t: number): GolUv[] => [[m - r + t, y0 + 0.22 * h + t * 0.6], [m - r * 0.5, y0 + t], [m + r * 0.5, y0 + t], [m + r - t, y0 + 0.22 * h + t * 0.6], [m + r - t, y1 - 0.22 * h - t * 0.6], [m + r * 0.5, y1 - t], [m - r * 0.5, y1 - t], [m - r + t, y1 - 0.22 * h - t * 0.6]];
    golFlat(s, P, Q(0), 0.0723, GOL_HOOP, false); golFlat(s, P, Q(g), 0.0887, c);
    const fine = s.mark();
    golEdge(s, P, Q(0), [0, 1, 2, 3, 4, 5, 6, 7], 0.0723, GOL_HOOP);
    for (const j of [-1, 1]) golBar(s, P, m + j * r * 0.84, y0 + 0.13 * h, m + j * r * 0.84, y1 - 0.13 * h, 0.09, 0.1163, GOL_HOOP, false);
    golEmblem(s, P, m, ym, h * 0.74, 0.1041, k, paints); words(h * 0.5, r * 0.76, 0.1041); s.fineFrom(fine);
  } else if (kind === 1) {
    const Q = (t: number): GolUv[] => [[m - r + t, y0 + t], [m + r - t, y0 + t], [m + r - t, y1 - t], [m - r + t, y1 - t]], rim = c === GOL_CREAM_BOARD ? 0x2f6f78 : GOL_CREAM, z = h * 0.2;
    golFlat(s, P, Q(0), 0.0723, rim); golFlat(s, P, Q(g), 0.0887, c);
    const fine = s.mark();
    golEdge(s, P, Q(0), [0, 1, 2, 3], 0.0723, shade(rim, 0.8));
    // (A column of three glazed diamonds at each end.)
    for (const j of [-1, 1]) for (const i of [-1, 0, 1]) { const u = m + j * (r - g - z * 0.72), y = ym + i * (h - 2 * g) * 0.31, q = z * 0.62; golFlat(s, P, [[u, y - q], [u + q, y], [u, y + q], [u - q, y]], 0.1041, paints[i ? 1 : 0]); }
    golEmblem(s, P, m, ym, h * 0.72, 0.1041, k, paints); words(h * 0.48, r - g - z * 1.7, 0.1041); s.fineFrom(fine);
  } else {
    const R = h / 2, p = h * 0.33, n = golRound(m, ym, R, 8), in0 = R * 0.8;
    for (const j of [-1, 1]) golFlat(s, P, [[m + j * in0, ym - p], [m + j * r, ym - p], [m + j * r, ym + p], [m + j * in0, ym + p]], 0.0611, c);
    golFlat(s, P, n, 0.1012, GOL_HOOP, false); golFlat(s, P, golRound(m, ym, R - g, 8), 0.1183, c);
    const fine = s.mark();
    for (const j of [-1, 1]) golEdge(s, P, [[m + j * in0, ym - p], [m + j * r, ym - p], [m + j * r, ym + p], [m + j * in0, ym + p]], [0, 1, 2], 0.0611, shade(c, 0.7));
    golEdge(s, P, n, [6, 7, 0, 2, 3, 4], 0.1012, GOL_HOOP);
    golEmblem(s, P, m, ym, h * 0.64, 0.1337, k, paints); words(R + 0.14, r - 0.16, 0.0761, false); s.fineFrom(fine);
  }
};
// A sign that hangs from a wrought arm over the pavement, its emblem on both sides: a barrel's end, a vine leaf or a shield. Each is
// an outline by the sign's height: out from its middle, and up from its foot.
const GOL_CUTS: readonly { at: readonly GolUv[]; y: number; k: number }[] = [
  { at: golRound(0, 0.5, 0.51, 7), y: 0.5, k: 0.6 },
  { at: [[0, 0], [0.29, 0.17], [0.54, 0.46], [0.52, 0.78], [0.31, 1.02], [0, 0.84], [-0.31, 1.02], [-0.52, 0.78], [-0.54, 0.46], [-0.29, 0.17]], y: 0.47, k: 0.54 },
  { at: [[0, 0], [0.34, 0.2], [0.46, 0.52], [0.46, 0.98], [-0.46, 0.98], [-0.46, 0.52], [-0.34, 0.2]], y: 0.48, k: 0.56 },
];
const golHanger: GolHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = golBoardOf(v), paints = golPaints(c), n = Math.floor(v * 7 / 5) % 3, K = GOL_CUTS[n], t = n === 2 ? 0.045 : 0.016, zm = -o - 0.16 - h * 0.54;
  // (A side's own u runs to the right as one faces it; an outline's runs out from the wall, on either side.)
  const side = (k: number): GolWall => (u, y, d) => [x + k * (t + d), y, zm + k * u], cut = (k: number, q: readonly GolUv[]): GolUv[] => q.map(([p, y]) => [-k * p * h, y0 + y * h]);
  for (const k of [-1, 1]) {
    if (n === 1) { const q = cut(k, K.at), m: GolUv = [0, y0 + 0.47 * h]; for (const i of [9, 1, 3, 5, 7]) golFlat(s, side(k), [m, q[i], q[(i + 1) % 10], q[(i + 2) % 10]], 0, c); }
    else { golFlat(s, side(k), cut(k, K.at), 0, n ? c : GOL_HOOP, !!n); if (!n) golFlat(s, side(k), cut(k, K.at).map(([u, y]) => [u * 0.84, y0 + h / 2 + (y - y0 - h / 2) * 0.84] as const), 0.013, c); }
  }
  const fine = s.mark();
  if (n === 2) { const q = cut(1, K.at), R: GolWall = (u, y, d) => [x - t + d, y, zm + u]; golEdge(s, R, q, q.map((_, i) => i), t * 2, paints[1]); }
  for (const k of [-1, 1]) golEmblem(s, side(k), 0, y0 + K.y * h, h * K.k, 0.028, v % GOL_SIGNS, paints);
  // The arm along its top, and the wrought stay that rises from it to the wall.
  const y = y1 + 0.03, z1 = zm - h * 0.42;
  for (const k of [-1, 1]) { const Q: GolWall = (u, q, d) => [x + k * (0.021 + d), q, k * u]; golBar(s, Q, -k * o, y, k * z1, y, 0.055, 0, GOL_IRON, false); golBar(s, Q, -k * (o + 0.005), y + 0.32, k * (zm + h * 0.05), y + 0.01, 0.045, 0.004, GOL_IRON, false); }
  s.fineFrom(fine);
};
// A wrought lantern by a door: a tapering glass of four sides under an iron hood, on an arm from a plate.
const golDoorLamp: GolHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a + 0.0113, z = -o - 0.25, y = y0 - 0.02, fine = s.mark();
  // (Its rings from the foot up, each with its height and its radius.)
  const turned = (R: readonly GolUv[], c: number) => { for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 4; j++) { const [h0, r0] = R[i], [h1, r1] = R[i + 1], q = (n: number, r: number, h: number): GolPt => [x + Math.cos((n + 0.5) * Math.PI / 2) * r, y + h, z + Math.sin((n + 0.5) * Math.PI / 2) * r], b = (j + 1) * Math.PI / 2, f = [Math.cos(b) * (h1 - h0), r0 - r1, Math.sin(b) * (h1 - h0)] as const, lit = c === GOL_AMBER; if (r0) s.tri(...q(j, r0, h0), ...q(j + 1, r0, h0), ...q(j, r1, h1), c, f, lit); if (r1) s.tri(...q(j + 1, r0, h0), ...q(j + 1, r1, h1), ...q(j, r1, h1), c, f, lit); } };
  golLit(s, -5, () => turned([[-0.2, 0.11], [0.14, 0.19]], GOL_AMBER));
  turned([[-0.3, 0], [-0.19, 0.14]], GOL_IRON); turned([[0.12, 0.25], [0.36, 0]], GOL_IRON);
  s.boxFaces(39, x, y + 0.2, -o - 0.015, 0.15, 0.5, 0.05, GOL_IRON); s.boxFaces(15, x, y + 0.37, (z - o) / 2 - 0.01, 0.045, 0.045, -z - o, GOL_IRON);
  s.fineFrom(fine);
};
const GOL_HUNG: readonly (GolHung | null)[] = [null, golPlank, golHanger, golDoorLamp];   // (by a piece's kind)
GOL_DRAWS.golFront = (r, _g, s) => { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); GOL_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } };

// ---- movers ------------------------------------------------------------------------------------------
// Where the balloons float: over the garlands, which hang on the busiest streets, so that a truck driving one
// looks along it at them. They drift along the street, clear of the towers beside it, their baskets
// over 16 m up.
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
  trim: { lotBuilding: golLot, dock: golDock, warehouse: golWarehouse, shed: golShed, rowHouse: golFacade(3), shop: golFacade(3.55), court: golFacade(3.3) },
  lamp: golLamp,
  movers: (plan) => {
    const sky = golSky(plan), pumps = golOf(plan, "golPump").map((r) => r.at!), calm = !["rain", "storm", "fog"].includes(plan.climate?.weather ?? "clear");
    return [
      ...GOL_LIVERY.map(([a, c], k): CityMover => ({
        n: Math.ceil((sky.length - k) / 3), reach: 420, draw: (b) => golBalloon(b, a, c),
        pose(t, i, p) { const at = sky[i * 3 + k], u = t * 0.1 + k * 2 + i; const v = Math.cos(u) * 16; p.x = at[0] + Math.cos(at[2]) * v; p.z = at[1] - Math.sin(at[2]) * v; p.y = 17.6 + Math.sin(u * 1.7); p.yaw = u * 0.4; p.show = calm; },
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
    // (The height of the hills at a place: the highest of their faces over it.)
    const n = b.mark(), p = b["pos"], on = (x: number, z: number) => {
      let y = 0;
      for (let i = 0; i < n * 3; i += 9) {
        const ax = p[i], az = p[i + 2], ux = p[i + 3] - ax, uz = p[i + 5] - az, vx = p[i + 6] - ax, vz = p[i + 8] - az, q = ux * vz - uz * vx, u = ((x - ax) * vz - (z - az) * vx) / q, v = (ux * (z - az) - uz * (x - ax)) / q;
        if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, p[i + 1] + u * (p[i + 4] - p[i + 1]) + v * (p[i + 7] - p[i + 1]));
      }
      return y;
    };
    for (let i = 0; i < 34; i++) { const a = B.rnd() * Math.PI * 2, [x, z] = B.at(a, B.R - 90 + B.rnd() * 60), q = 7 + B.rnd() * 6; b.ico(x, on(x, z) + q * 0.5, z, q, B.haze(0x4f6434, 0.25), 0.8, a); }
    for (let i = 0; i < 40; i++) { const a = B.rnd() * Math.PI * 2, [x, z] = B.at(a, B.R - 100); b.cone(x, on(x, z) + 14, z, 3.4, 32, B.haze(0x3b5f36, 0.22), 5, 0, a); }
    // Farmhouses on the near slopes, half of them in villages: a cream wall under a rust roof, lit after dark. The
    // backdrop's camera stays at the middle of the town, so only what faces it is drawn.
    for (let i = 0; i < 60; i++) {
      const a = i < 30 ? (i / 30 + B.rnd() * 0.02) * Math.PI * 2 : (i % 6 + B.rnd() * 0.14) / 6 * Math.PI * 2 + 0.3, d = B.R - 100 + B.rnd() * 60, w = (7 + B.rnd() * 5) / d / 2, y = on(...B.at(a, d));
      if (y < 6) continue;
      const face = (to: Batch, k: number, d0: number, y0: number, d1: number, y1: number, c: number) => { const P = (s: number, q: number, h: number): GolPt => { const [x, z] = B.at(a + s * w * k, q); return [x, y + h, z]; }; golQuad(to, P(-1, d0, y0), P(1, d0, y0), P(1, d1, y1), P(-1, d1, y1), c, [-Math.cos(a), 0.3, -Math.sin(a)]); };
      face(b, 1, d, -2, d, 4.2, B.haze(GOL_CREAM, 0.28)); face(b, 1.15, d - 0.8, 4, d + 4, 7, B.haze(GOL_RUST, 0.28)); face(B.glow, 0.8, d - 0.4, 0.4, d - 0.4, 3.6, 0xc07828);
    }
    B.fog();
  },
};
