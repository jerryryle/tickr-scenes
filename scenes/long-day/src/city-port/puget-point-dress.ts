// Puget Point's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// puget-point-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "pug",
// "PUG" or "Pug", since the build joins all modules in one scope.
//
// The town is a forest that people built among: giant firs, log gateways, tree houses and rope bridges,
// and chainsaw carvings of bears, salmon and owls. The carvings are single animals on a stump or a beam.
// The town has no totem poles, no stacked or painted figures and no other Native designs.
import type { CityDress } from "../citydress.ts";
import type { MoverPose } from "../citymovers.ts";
import { moverBeam } from "../citymovers.ts";
import { BARE } from "../climate.ts";
import type { Recipe, Trim } from "../contents.ts";
import { BAY } from "../facade.ts";
import { PK } from "../cityprobes.ts";
import { shade } from "../colour.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import { FRONT_NODE, RIGHT, frontPt } from "../shapes.ts";
import { frontDoor, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { GARAGE_H } from "../route.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";

const PUG_BARK = 0x8a5a38, PUG_LOG = 0xc08848, PUG_LOG2 = 0xa87038, PUG_CUT = 0xf0cc90, PUG_IRON = 0x3a3f40;
const PUG_AMBER = 0xffb23c, PUG_CORAL = 0xf0704c, PUG_SILVER = 0xf4e8d4;
const PUG_GLOW = -6, PUG_WARM = -2, PUG_GAS = -5;   // (the solid batch's tags: facade.ts)

// (Under snow its moss roofs are white, like the roofs round them.)
const pugSnow = () => BARE.includes(CS.trees.greens[0]), pugMoss = () => (pugSnow() ? 0xdfe8ee : 0x6f9a50);

// Each shape is drawn once and then stamped, which costs a chunk's build a copy and no matrix a piece.
// `key` names it, with everything that changes it. `fix` may move or recolour its vertices. One that
// stands on the ground (`low`) leaves out what faces down below the eye.
const pugModels = new Map<string, BatchModel>();
function pugPut(s: Batch, key: string, draw: (b: Batch) => void, x: number, y: number, z: number, rot = 0, fix?: (m: BatchModel) => void, low = false) {
  if (BATCH.dry) return;
  key += pugSnow();
  let m = pugModels.get(key);
  if (!m) {
    const b = new Batch(); draw(b);
    m = b.take();
    if (low) { const { nrm, pos } = m; b.stamp(m, 0, 0, 0, 0); m = b.take((i) => nrm[i * 9 + 1] > -0.7 || pos[i * 9 + 1] > 1.3); }
    fix?.(m); pugModels.set(key, m);
  }
  s.stamp(m, x, y, z, rot);
}
function pugLit(b: Batch, tag: number, draw: () => void) { b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, -1); }
type PugP = [number, number, number];
function pugQuad(b: Batch, p: PugP, q: PugP, r: PugP, o: PugP, c: number, f: PugP) { b.tri(...p, ...q, ...r, c, f); b.tri(...p, ...r, ...o, c, f); }
// A little cone standing on its foot, which is left open.
function pugTip(b: Batch, x: number, y: number, z: number, r: number, h: number, c: number, n: number) {
  const P = (i: number) => [x + Math.cos(i / n * 6.283 + 0.785) * r, y - h / 2, z + Math.sin(i / n * 6.283 + 0.785) * r] as const;
  for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1); b.tri(...p, ...q, x, y + h / 2, z, c, [p[0] + q[0] - 2 * x, r, p[2] + q[2] - 2 * z]); }
}
// A flat shape seen from both sides: its corners in order, on the plane z = `z` (or x = `z` with `side`),
// its faces `t` m either way from it. With `one` it shows only to local -z.
function pugFlat(b: Batch, c: number, z: number, pts: number[], side = false, tagged = false, t = 0.02, one = false) {
  for (const k of one ? [-1] : [-1, 1]) for (let i = 2; i + 3 < pts.length; i += 2) {
    const P = (j: number) => side ? [z + k * t, pts[j + 1], pts[j]] as const : [pts[j], pts[j + 1], z + k * t] as const;
    b.tri(...P(0), ...P(i), ...P(i + 2), c, side ? [k, 0, 0] : [0, 0, k], tagged);
  }
}

// ---- the firs -----------------------------------------------------------------------------------
// A big fir's crown is four tiers of drooping boughs round a bare trunk. The boughs' tips are bright and
// their roots dark, so it reads as a tree and no black cone on the wall. `lit` sets its lowest tier
// glowing after dark, as a lantern under it would.
function pugFirModel(h: number, w: number, c: number, snow: boolean, carries: number, foot: number) {
  return (b: Batch) => {
    b.tubeSeg(0, (foot + 1.5) / 2, 0, 0.42, foot + 1.5, PUG_BARK, 4);
    const H = h - foot;
    for (let k = 0; k < 4; k++) {
      const y = foot + H * k * 0.215, r = w * (1 - k * 0.2), top = y + H * 0.36, n = k > 1 ? 6 : 8, t0 = k * 1.3, col = shade(c, 0.94 + k * 0.1);
      if (k === 0 && carries) b.aux.set(0, 0, PUG_GLOW);
      for (let i = 0; i < n; i++) {
        const P = (j: number) => { const a = t0 + (j / n) * 6.283, out = j % 2 ? r * 0.66 : r; return [Math.cos(a) * out, y + (j % 2 ? H * 0.035 : 0), Math.sin(a) * out] as const; };
        const p = P(i), q = P(i + 1), m = [p[0] + q[0], 0, p[2] + q[2]] as const;
        b.tri(0, top, 0, ...p, ...q, snow && k ? 0xe8f0f4 : col, [m[0], r, m[2]], true);
        if (!k && (i === 2 || i === 4)) b.tri(...P(0), ...P(i), ...P(i + 2), shade(c, 0.6), [0, -1, 0], true);   // (it hides the rest)
      }
      b.aux.set(0, 0, -1);
    }
    if (carries === 1) pugLantern(b, 0, 5.3, -0.75, 1);
    if (carries === 2) pugLit(b, PUG_GLOW, () => {   // a spiral of lights
      for (let i = 0; i < 12; i++) {
        const u = i / 12, a = u * 14, y = foot + 0.8 + u * H * 0.86, r = w * (1 - u * 0.93) * 0.86;
        pugTip(b, Math.cos(a) * r, y, Math.sin(a) * r, 0.34, 0.75, [PUG_AMBER, 0xfff0b0, PUG_CORAL][i % 3], 3);
      }
    });
    if (carries === 3) pugTreeHouse(b, foot - 3.4);
  };
}
// A young fir for a pavement: two tiers on a bare trunk.
function pugYoungFir(h: number, w: number, c: number, snow: boolean) {
  return (b: Batch) => {
    const H = h - 4.6, P = (i: number) => [Math.cos(i * 1.2566 + 0.785) * w, 4.6, Math.sin(i * 1.2566 + 0.785) * w] as const;
    b.tubeSeg(0, 3, 0, 0.2, 6, PUG_BARK, 4);
    pugTip(b, 0, 4.6 + H * 0.35, 0, w, H * 0.7, c, 5); pugTip(b, 0, 4.6 + H * 0.68, 0, w * 0.7, H * 0.64, snow ? 0xe8f0f4 : shade(c, 1.12), 5);
    for (let j = 1; j < 4; j++) b.tri(...P(0), ...P(j), ...P(j + 1), shade(c, 0.6), [0, -1, 0]);
  };
}
// (The tips of the boughs are lighter than their roots.)
function pugFirShade(m: BatchModel) {
  for (let i = 0; i < m.count * 3; i += 3) {
    const r = Math.hypot(m.pos[i], m.pos[i + 2]);
    if (m.col[i + 1] < m.col[i]) continue;   // (the trunk, the lights and the house)
    const k = r < 0.05 ? 0.72 : 1.18;
    for (let j = 0; j < 3; j++) m.col[i + j] = Math.min(1, m.col[i + j] * k);
  }
}
function pugFir(s: Batch, x: number, y: number, z: number, h: number, w: number, g: number, carries: number, rot: number, foot = 7.5) {
  const snow = pugSnow(), c = [0x3f9460, 0x4ba46a, 0x64b474][g % 3];
  pugPut(s, `fir${h},${w},${g % 3},${snow},${carries},${foot}`, carries === 4 ? pugYoungFir(h, w, c, snow) : pugFirModel(h, w, c, snow, carries, foot), x, y, z, rot, pugFirShade);
}
// A hanging iron lantern, `k` its size, its glass glowing after dark; its top at y + 0.75 k.
function pugLantern(b: Batch, x: number, y: number, z: number, k: number) {
  pugLit(b, PUG_GLOW, () => b.tubeSeg(x, y, z, 0.44 * k, 0.8 * k, PUG_AMBER, 4, 0, 0, 0.7854));
  pugTip(b, x, y + 0.58 * k, z, 0.62 * k, 0.4 * k, PUG_IRON, 4);
}
// A cabin round a trunk on its deck at `y`, lit all round after dark, under a moss roof.
function pugTreeHouse(b: Batch, y: number) {
  b.cyl(0, y - 0.15, 0, 2.1, 0.3, PUG_LOG2, 8);
  b.box(0, y + 1.1, 0, 2.5, 2.2, 2.5, PUG_LOG);
  pugLit(b, PUG_WARM, () => { b.box(0, y + 1.25, 0, 2.6, 0.95, 1.3, 0xffe2a0); b.box(0, y + 1.25, 0, 1.3, 0.95, 2.6, 0xffe2a0); });
  b.cone(0, y + 2.95, 0, 2.5, 1.5, pugMoss(), 4, 0, 0.7854);
}

// ---- the carvings -------------------------------------------------------------------------------
// Each faces local -z, its feet at y = 0. A bear is 2.4 m tall at k = 1.
function pugBear(b: Batch, c = 0x9a5a2c, hold = 0) {
  const lo = shade(c, 1.5);
  b.ico(0, 0.95, 0, 0.72, c, 1.35, 0.4); b.recolorFrom(0, (_x, _y, z) => (z < -0.6 ? lo : null));
  b.ico(0, 2.02, -0.08, 0.47, c, 0.95, 0.7); b.tubeSeg(0, 1.93, -0.5, 0.2, 0.36, lo, 4, Math.PI / 2); pugFlat(b, lo, -0.66, [-0.2, 1.93, 0, 1.73, 0.2, 1.93, 0, 2.13], false, false, 0.02, true); pugFlat(b, 0x2a1a10, -0.67, [-0.12, 2.06, 0.12, 2.06, 0, 1.92], false, false, 0.02, true);
  for (const x of [-0.34, 0.34]) pugFlat(b, c, 0, [x - 0.2, 2.3, x + 0.2, 2.3, x + 0.14, 2.6, x - 0.14, 2.6]);
  b.tubeSeg(-0.72, 1.35, -0.3, 0.19, 0.85, c, 3, -0.8, 0.2);
  b.tubeSeg(0.74, hold ? 1.75 : 1.35, hold ? -0.25 : -0.3, 0.19, 0.95, c, 3, hold ? 0.35 : -0.8, hold ? -0.35 : -0.2);
}
// A salmon leaping along +x, `L` m long, bowed over its middle, its foot of the bow at y = 0.
const PUG_FISH: [number, number][] = [[0.16, 0], [0.62, 0.22], [1, 0.52], [0.78, 0.82], [0, 1]];
function pugFish(b: Batch) {
  const n0 = b.mark();
  b.pod("pugFish", PUG_FISH, -0.5, 0, 0, 1, 0.15, 0.085, 0xffffff, 5);
  b.recolorFrom(n0, (_x, y) => (y > 0.25 ? PUG_CORAL : y > -0.35 ? 0xff9a78 : PUG_SILVER));
  pugFlat(b, 0xd8503a, 0, [-0.46, 0, -0.68, 0.2, -0.6, 0, -0.68, -0.2]);
  pugFlat(b, 0xd8503a, 0, [-0.08, 0.13, 0.02, 0.26, 0.14, 0.12]);
  pugFlat(b, 0x201410, 0, [0.345, 0.02, 0.39, 0.02, 0.39, 0.06, 0.345, 0.06], false, false, 0.068);
}
function pugSalmon(s: Batch, x: number, y: number, z: number, L: number, rot: number) {
  pugPut(s, `fish${L}`, pugFish, x, y, z, rot, (m) => {
    for (let i = 0; i < m.count * 3; i += 3) { const u = m.pos[i]; m.pos[i + 1] += 0.55 * (0.3 - u * u) + u * 0.12; for (let j = 0; j < 3; j++) m.pos[i + j] *= L; }
  });
}
// An owl with eyes that glow after dark, 1.5 m tall.
function pugOwl(b: Batch) {
  b.ico(0, 0.72, -0.05, 0.58, 0x9c7048, 1.3, 0.5); b.recolorFrom(0, (_x, _y, z) => (z < -0.6 ? 0xe8cc9c : null));
  for (const k of [-1, 1]) {
    b.cone(k * 0.32, 1.5, 0, 0.17, 0.4, 0x7a5434, 3); b.boxR(k * 0.56, 0.68, 0.06, 0.16, 0.95, 0.6, 0x7a5434, 0, 0, k * 0.12);
    const u = k * 0.23; pugLit(b, PUG_GLOW, () => pugFlat(b, 0xffd23c, -0.5, [u - 0.2, 1.12, u - 0.1, 0.95, u + 0.1, 0.95, u + 0.2, 1.12, u + 0.1, 1.29, u - 0.1, 1.29], false, true, 0.02, true)); pugFlat(b, 0x201810, -0.54, [u - 0.06, 1.05, u + 0.06, 1.05, u + 0.06, 1.19, u - 0.06, 1.19], false, false, 0.02, true);
  }
  b.cone(0, 0.94, -0.56, 0.1, 0.24, 0xe89a30, 4, Math.PI);
}
function pugStump(b: Batch, r: number, h: number) {
  const P = (j: number) => [Math.sin(j * 1.0472) * r, h, Math.cos(j * 1.0472) * r] as const;
  b.tubeSeg(0, h / 2, 0, r, h, PUG_BARK, 6);
  for (let j = 1; j < 5; j++) b.tri(...P(0), ...P(j), ...P(j + 1), PUG_CUT);
}
// The carving `kind` at height y: 0 a bear, 1 a bear with a lantern up, 2 a salmon, 3 an owl.
function pugCarved(s: Batch, kind: number, k: number, x: number, y: number, z: number, rot: number, low = false) {
  if (kind === 2) { pugSalmon(s, x, y + 0.2, z, 2.3 * k, rot); return; }
  pugPut(s, `carve${kind},${k},${low}`, (b) => {
    if (kind === 3) pugOwl(b); else { pugBear(b, [0x9a5a2c, 0xb06c34][kind], kind); if (kind) pugLantern(b, 1.0, 2.3, -0.55, 0.9); }
    b.scaleFrom(0, k, 0, 0, 0);
  }, x, y, z, rot, undefined, low);
}

// A round saw's blade of radius r, its axis along z. Without `back` it shows only to local -z.
function pugBlade(b: Batch, r: number, tagged = false, back = true) {
  const n = back ? 12 : 8;
  for (const k of back ? [-1, 1] : [-1]) for (let i = 0; i < n; i++) {
    const a = i / n * 6.283, d = (i + 1) / n * 6.283, e = a + 0.1;
    b.tri(0, 0, k * 0.07, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, k * 0.05, Math.cos(d) * r * 0.8, Math.sin(d) * r * 0.8, k * 0.05, i % 2 ? 0xe4eaec : 0xc4ccd0, [0, 0, k], tagged);
    b.tri(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, k * 0.05, Math.cos(d) * r * 0.8, Math.sin(d) * r * 0.8, k * 0.05, Math.cos(e) * r, Math.sin(e) * r, k * 0.05, 0xf4f6f6, [0, 0, k], tagged);
  }
  for (const k of back ? [-1, 1] : [-1]) pugFlat(b, 0xd04a30, k * 0.1, [-0.3, 0, 0, -0.3, 0.3, 0, 0, 0.3].map((v) => v * r), false, tagged);
}
// Picture f of the painted sheet (panel-port-puget-point.ts), between the corners p0 p1 p2 p3 in the order of
// Batch.quad. It glows after dark. 0 is the town's name.
const PUG_PICS = 11;   // (the rest)
function pugPic(b: Batch, f: number, ...p: [number[], number[], number[], number[]]) {
  b.quad(...p, 0xffffff, panelTile("port-puget-point", "lit"));
  const { aux, count } = b.view();
  for (let i = count * 3 - 18; i < count * 3; i += 3) { aux![i] = (f % 4 + aux![i]) / 4; aux![i + 1] = (2 - Math.floor(f / 4) + aux![i + 1]) / 3; }
}
// Picture f on a board against a wall, w m wide, facing local -z, its middle at y.
const PUG_TALL = 0.78;   // (a picture's height to its width)
function pugMural(s: Batch, f: number, x: number, y: number, z: number, w: number, rot = 0) {
  pugPut(s, `mural${f},${w.toFixed(1)}`, (b) => {
    const q = w / 2 + 0.05, h = q * PUG_TALL;
    pugPic(b, f, [q, -h, -0.12], [-q, -h, -0.12], [-q, h, -0.12], [q, h, -0.12]);
  }, x, y, z, rot);
}
// The turn of a picture on the front of a site whose street is on its side `side`.
function pugFace(side: number) { const [x, z] = RIGHT[FRONT_NODE[side][2]]; return Math.atan2(x, z); }
// The door in a front: its middle, and its half width. Where the block's file lists none, it is at the bay
// nearest the middle (city.ts).
function pugDoor(r: Recipe, t: Trim): [number, number] {
  const w = t.x1 - t.x0, n = Math.max(1, Math.round(w / BAY)), d = frontDoor(r.at, t.x0, t.x1, t.z0);
  return d ? [t.x1 - d[0], d[1]] : [t.x0 + w * (n > 1 ? Math.round(n / 2) / n : 0.5), 0.85];
}
// Pictures along a front, each up to W m wide and `gap` apart, from its door outwards.
function pugRow(s: Batch, r: Recipe, n: number, t: Trim, z: number, W: number, gap: number) {
  const [door, half] = pugDoor(r, t);
  for (const j of [-1, 1]) {
    const room = Math.abs((j < 0 ? t.x0 : t.x1) - door) - half - 0.4, w = Math.min(W, Math.floor(room * 5) / 5);
    if (w > 1.2) for (let i = 0; i * (w + gap) + w <= room; i++) pugMural(s, 1 + (n + i * 3 + (j > 0 ? 5 : 0)) % PUG_PICS, door + j * (half + 0.3 + w / 2 + i * (w + gap)), CURB_H + 0.85 + w * PUG_TALL / 2, z, w);
  }
}

// Cut-outs about 1.8 m across, each a list of flat shapes from back to front, which glow after dark: a
// salmon, a fir, a mug, a rowing boat and two axes.
const PUG_CUTS: [c: number, pts: number[]][][] = [
  [[PUG_CORAL, [0.85, 0.15, 0.4, 0.48, -0.2, 0.42, -0.5, 0.1, -0.3, -0.14, 0.35, -0.16]], [0xd8503a, [-0.42, 0.12, -0.88, 0.45, -0.75, -0.3]], [0xffe0c0, [0.7, 0.1, 0.1, 0.12, -0.35, 0, 0.35, -0.12]]],
  [[0x46a860, [0, 0.45, 0.65, -0.65, -0.65, -0.65]], [0x58c070, [0, 0.95, 0.5, 0.05, -0.5, 0.05]]],
  [[0xe0482c, [0.3, -0.35, 0.85, -0.2, 0.85, 0.3, 0.3, 0.4]], [0xfff0d8, [-0.6, -0.65, 0.45, -0.65, 0.5, 0.45, -0.65, 0.45]], [0xe0482c, [-0.63, -0.15, 0.48, -0.15, 0.49, 0.15, -0.64, 0.15]], [0x9fd8e0, [-0.3, 0.55, -0.1, 0.55, 0.1, 0.95, -0.1, 0.95]]],
  [[0x3f9ab8, [-0.9, -0.6, 0.9, -0.6, 0.9, -0.3, -0.9, -0.3]], [0xe0482c, [-0.55, -0.45, 0.55, -0.45, 0.88, 0.15, -0.88, 0.15]], [0xfff0d8, [-0.8, 0.02, 0.8, 0.02, 0.88, 0.16, -0.88, 0.16]], [0xf0c070, [-0.3, 0.16, 0.02, 0.16, 0.5, 0.85, 0.36, 0.9]]],
  [-1, 1].flatMap((k) => [[0xe8b870, [-0.62 * k, -0.72, -0.5 * k, -0.8, 0.55 * k, 0.62, 0.43 * k, 0.7]], [0xe4eaec, [0.22 * k, 0.72, 0.5 * k, 0.4, 0.82 * k, 0.5, 0.45 * k, 0.95]]] as [number, number[]][]),
];
function pugCut(b: Batch, kind: number, x: number, y: number) {
  pugLit(b, PUG_GLOW, () => PUG_CUTS[kind].forEach(([c, pts], i) => pugFlat(b, c, 0, pts.map((v, j) => v + (j % 2 ? y : x)), false, true, 0.02 + i * 0.025)));
}
// A moss roof on logs over a shop's front, w m wide, its eave lit after dark.
function pugPorch(s: Batch, x: number, z: number, w: number, c: number) {
  pugPut(s, `porch${w.toFixed(1)},${c}`, (b) => {
    const a = w / 2, D = -1.35;
    pugQuad(b, [-a, 0.35, D], [a, 0.35, D], [a, 1.15, 0], [-a, 1.15, 0], pugMoss(), [0, 1, -0.6]);
    pugLit(b, PUG_GLOW, () => pugFlat(b, c, D - 0.02, [-a, 0.02, a, 0.02, a, 0.36, -a, 0.36], false, true, 0.02, true));
  }, x, CURB_H + 4.25, z);
}

// ---- the landmarks and the movers ---------------------------------------------------------------
// (Each stands where the truck, as its visits were played, most often drives towards it with nothing between.)
const PUG_BURNERS: [x: number, z: number, k: number][] = [[529, 92, 0.74], [304, 563, 0.74], [587, -588, 0.74], [-127, 577, 0.74]];
function pugLongLog(b: Batch, len: number, r: number) { b.cyl(0, 0, 0, r, len, PUG_LOG2, 7, 0, Math.PI / 2); for (const k of [-1, 1]) pugFlat(b, PUG_CUT, k * (len / 2 + 0.02), [0, r, r * 0.8, r * 0.4, r * 0.8, -r * 0.5, 0, -r, -r * 0.8, -r * 0.5, -r * 0.8, r * 0.4], true); }
// The town's name over the Great Gate, read from either side: its letters on the beam, or their lights.
function pugTown(b: Batch, light: boolean) {
  const k = 0.55, word = "PUGET POINT";
  for (const f of [-1, 1]) {
    let u = -(word.length * 2.9 * k) / 2;
    for (const ch of word) {
      for (const [x0, y0, x1, y1] of NEON_FONT[ch] ?? []) {
        const h = Math.hypot(x1 - x0, y1 - y0) * k / 2 + 0.17, a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), s = Math.sin(a);   // (a stroke: a flat bar on the beam)
        const P = (p: number, q: number): PugP => [f * (u + (x0 + x1) / 2 * k + p * c - q * s), 17.3 + (y0 + y1) / 2 * k + p * s + q * c, f * (light ? 1.17 : 1.11)];
        pugQuad(b, P(-h, -0.17), P(h, -0.17), P(h, 0.17), P(-h, 0.17), light ? 0xffd88a : 0xfff0c8, [0, 0, f]);
      }
      u += 2.9 * k;
    }
  }
}
function pugGreatGate(b: Batch) {
  for (const x of [-8.4, 8.4]) {
    b.cyl(x, 9.5, 0, 0.45, 19, PUG_LOG2, 8); b.cyl(x, 0.5, 0, 0.6, 1, 0x9a968c, 8); b.boxR(x - Math.sign(x) * 1.3, 14, 0, 0.45, 4.6, 0.45, PUG_LOG, 0, 0, Math.sign(x) * 0.62);
    for (const z of [-0.75, 0.75]) { b.box(x, 6, z, 0.95, 1.35, 0.6, 0xf0b050); b.cone(x, 7, z, 0.8, 0.6, PUG_IRON, 4, 0, 0.7854); }
  }
  b.cyl(0, 16.2, 0, 0.65, 25, PUG_LOG, 8, 0, Math.PI / 2); b.box(0, 18.4, 0, 19.2, 3, 2, 0x2f6a4c);
  for (const k of [-1, 1]) b.cyl(k * 12.55, 16.2, 0, 0.6, 0.12, PUG_CUT, 8, 0, Math.PI / 2);
  b.prism(0, 21.6, 0, 21.5, 3.4, 5, pugMoss()); pugTown(b, false);
  pugSalmon(b, 0, 23.6, 0, 8, 0);
  pugPut(b, "bear2.1", (q) => { pugBear(q); q.scaleFrom(0, 2.1, 0, 0, 0); }, 11.4, 16.8, 0, 0); pugPut(b, "bear2.1", () => {}, -11.4, 16.8, 0, Math.PI);
}
function pugLegs(b: Batch, h: number, w0: number, w1: number, c: number) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxR(x * (w0 + w1) / 2, h / 2, z * (w0 + w1) / 2, 0.6, h * 1.01, 0.6, c, -z * (w0 - w1) / h, 0, x * (w0 - w1) / h);
  for (let k = 0; k < 3; k++) { const y = h * (k + 0.5) / 3, w = w0 + (w1 - w0) * (k + 0.5) / 3, a = Math.atan2(h / 3, 2 * w); for (const f of [-1, 1]) { b.boxR(0, y, f * w, Math.hypot(2 * w, h / 3), 0.35, 0.3, PUG_LOG, 0, 0, a * (k % 2 ? 1 : -1)); b.boxR(f * w, y, 0, 0.3, 0.35, Math.hypot(2 * w, h / 3), PUG_LOG, a * (k % 2 ? 1 : -1), 0, 0); } }
}
function pugLookout(b: Batch) {
  pugLegs(b, 25, 4, 2.8, PUG_LOG2); b.box(0, 25, 0, 9.4, 0.4, 9.4, PUG_LOG2);
  b.box(0, 25.8, 0, 7, 1.2, 7, 0xc85038); b.box(0, 27.3, 0, 6.9, 1.9, 6.9, 0xcfe8ea); b.cone(0, 30.2, 0, 6.6, 4, pugMoss(), 4, 0, 0.7854); b.cyl(0, 32.6, 0, 0.12, 2.2, PUG_IRON, 4);
}
// A sawmill's burner, a rusty cone under a wire dome, 26 m tall at k = 1.
function pugBurner(b: Batch, k: number) {
  const P: [number, number][] = [[1, 0], [0.82, 0.3], [0.64, 0.6], [0.46, 0.9], [0.44, 0.94]];
  for (let i = 0; i < 4; i++) b.lathe(`pugBurn${i}`, [[P[i][0], 0], [P[i + 1][0], 1]], 0, P[i][1] * 22 * k, 0, 7 * k, (P[i + 1][1] - P[i][1]) * 22 * k, [0xb85a34, 0xa04c2e, 0xc46a3c, 0x5a4a44][i], 12);
  b.lathe("pugDome", [[1, 0], [0.9, 0.45], [0.55, 0.85], [0, 1]], 0, 20.8 * k, 0, 3.6 * k, 5 * k, 0x8a6a58, 10);
  b.box(0, 1.6 * k, -6.6 * k, 3 * k, 3.2 * k, 0.8, 0x4a3a34);
}

export const PUG_DRESS: CityDress = {
  draws: {
    pugFir(r, _g, s, rnd) {
      const w = r.w as number, o = (r.o as number | undefined) ?? 0;
      pavementObstacle(0, 0, 0.45, PK.tree);
      pugFir(s, 0, (r.y as number | undefined) ?? CURB_H, 0, r.h as number, w, r.g as number, o, o === 1 || o === 3 ? 0 : rnd() * 6.28, o === 3 ? 10.6 : 7.5);
      overhead(-w, -w, w, w);
    },
    // A log gateway: two posts, a beam 6.9 m up with the town's sign on it, and a carving over each post.
    pugGate(r, _g, s) {
      const h = r.half as number, top = r.top as number;
      for (const z of [-h, h]) pavementObstacle(0, z, 0.45);
      pugPut(s, `gate${h},${top}`, (b) => {
        for (const k of [-1, 1]) {
          b.tubeSeg(0, 3.9, k * h, 0.4, 7.8, PUG_LOG2, 6); b.tubeSeg(0, 0.35, k * h, 0.55, 0.7, 0x9a968c, 5);
          b.boxR(0, 6.2, k * (h - 0.95), 0.3, 2.5, 0.3, PUG_LOG, k * -0.8, 0, 0);
          pugLantern(b, 0, 6.0, k * (h - 2.3), 0.95);
        }
        b.cyl(0, 7.35, 0, 0.42, 2 * h + 2.6, PUG_LOG, 7, Math.PI / 2);
        if (top === 2) { for (const x of [-0.5, 0.5]) b.boxR(x, 8.4, 0, 0.24, 2.2, 0.5, PUG_BARK, 0, 0, -x * 0.5); }   // (its saw turns: movers)
        else pugSignAcross(b, [2, 0, 0, 4][top]);
      }, 0, CURB_H, 0);
      for (const k of [-1, 1]) {
        if (top === 1) pugSalmon(s, 0, 7.7, k * (h - 0.4), 2.6, k * Math.PI / 2);
        else pugCarved(s, top === 3 ? 3 : 0, top === 3 ? 1.5 : 1.15, 0, 7.75, k * (h - 0.2), k > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
      overhead(-1.6, -h - 1.4, 1.6, h + 1.4);
    },
    pugBridge(r, _g, s) {
      const h = r.half as number;
      for (const z of [-h, h]) { pavementObstacle(0, z, 0.45); pugFir(s, 0, CURB_H, z, 24, 2.7, z > 0 ? 1 : 2, 3, 0, 10.6); }
      pugPut(s, `bridge${h}`, (b) => {
        const a = h - 1.7, y = (u: number) => 7.05 - 0.75 * (1 - u * u), n = 6;
        for (let i = 0; i < n; i++) {
          const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, z0 = u0 * a, z1 = u1 * a;
          for (const f of [1, -1]) for (const [x0, x1, d0, d1, c] of [[-0.7, 0.7, 0, 0, i % 2 ? PUG_LOG : PUG_CUT], [-0.75, -0.75, 1.0, 1.16, PUG_CUT], [0.75, 0.75, 1.0, 1.16, PUG_CUT], [-0.75, -0.75, 0.3, 0.42, PUG_LOG2], [0.75, 0.75, 0.3, 0.42, PUG_LOG2]]) {
            pugQuad(b, [x0, y(u0) + d0, z0], [x1, y(u0) + d1, z0], [x1, y(u1) + d1, z1], [x0, y(u1) + d0, z1], c, x0 === x1 ? [f, 0, 0] : [0, f, 0]);
          }
        }
        for (const x of [-0.75, 0.75]) for (let i = 1; i < n; i++) { const u = i / n * 2 - 1; pugLit(b, PUG_GLOW, () => pugTip(b, x, y(u) + 1.05, u * a, 0.2, 0.5, PUG_AMBER, 4)); }
      }, 0, CURB_H, 0);
      overhead(-2.7, -h - 2.7, 2.7, h + 2.7);
    },
    // A log flume over a street, between two sheds on trestles. Its logs are a mover's.
    pugFlume(r, _g, s) {
      const h = r.half as number;
      for (const z of [-h, h]) pavementObstacle(0, z, 0.8);
      pugPut(s, `flume${h}`, (b) => {
        for (const k of [-1, 1]) {
          for (const x of [-1, 1]) { b.boxR(x * 0.85, 3.4, k * h, 0.4, 6.9, 0.4, PUG_LOG2, 0, 0, x * 0.1); b.boxR(0, 3.5, k * h, 0.22, 4.6, 0.22, PUG_LOG, 0, 0, x * 0.42); }
          b.box(0, 8.1, k * (h + 0.2), 2.4, 2.6, 2.6, 0xb8482c); b.prism(0, 10, k * (h + 0.2), 3, 1.4, 3, pugMoss(), Math.PI / 2);
          pugLit(b, PUG_WARM, () => b.box(0, 8.6, k * (h + 0.2), 2.5, 0.8, 1.2, 0xffe2a0));
        }
        const L = 2 * h - 2;
        b.box(0, 6.95, 0, 1.7, 0.25, L, PUG_LOG2); b.box(0, 7.2, 0, 1.3, 0.3, L, 0x58bcd8);
        for (const x of [-0.8, 0.8]) b.box(x, 7.4, 0, 0.18, 0.85, L, PUG_LOG);
        for (const x of [-0.92, 0.92]) for (let i = 0; i < 4; i++) pugLit(b, PUG_GLOW, () => pugTip(b, x, 6.95, (i - 1.5) * L / 4, 0.24, 0.5, PUG_AMBER, 4));
      }, 0, CURB_H, 0);
      overhead(-1.6, -h - 1.6, 1.6, h + 1.6);
    },
    // A cut-out painted on the pavement, `k` times its size, its foot to the road. It glows after dark, and the
    // crews walk over it.
    pugPaint(r, _g, s) {
      const kind = r.kind as number, k = r.k2 as number, K = k * 1.4;
      pugPut(s, `paint${kind},${k}`, (b) => PUG_CUTS[kind].forEach(([c, p], i) => {
        const P = (j: number) => [-p[j] * K, 0.022 + i * 0.012, p[j + 1] * k] as const;
        for (let j = 2; j + 3 < p.length; j += 2) b.tri(...P(0), ...P(j), ...P(j + 2), c, [0, 1, 0], true);
      }), 0, CURB_H, 0, 0, (m) => { m.aux ??= new Float32Array(m.count * 3); for (let i = 2; i < m.count * 3; i += 3) m.aux[i] = PUG_GLOW; });
    },
    // A building's side wall that the street sees, at its middle, `len` m long with its front end to local x
    // where `f` is 1: logs along its foot, and pictures.
    pugSide(r, _g, s, rnd) {
      const L = r.len as number, house = r.house, n = Math.floor(rnd() * 400);
      if (!house) pugLogWall(s, -L / 2, L / 2, 0, true);
      for (let o = 2.6, i = 0; o < L - 1.6 && i < (house ? 1 : 4); o += 5, i++) pugMural(s, 1 + (n + i * 3) % PUG_PICS, (r.f as number) * (L / 2 - o), CURB_H + 2, 0, 2.7);
    },
    // The feet of the Great Gate, which is a landmark (marks).
    pugFeet() { for (const x of [-8.4, 8.4]) pavementObstacle(x, 0, 0.75); },
    pugCarving(r, _g, s) {
      const k = r.size as number, kind = r.kind as number;
      pavementObstacle(0, 0, 0.6 * k);
      pugPut(s, `stump${k}`, (b) => pugStump(b, 0.62 * k, 0.55), 0, CURB_H, 0);
      pugCarved(s, kind, k, 0, CURB_H + 0.55, 0, 0, true);
    },
    pugHut(r, _g, s) {
      const c = [0xc85038, 0xe0a83c, 0x4c9078][r.c as number];
      pugPut(s, `hut${c}`, (b) => {
        for (const x of [-1.05, 1.05]) for (const z of [-1.05, 1.05]) b.tubeSeg(x, 2.75, z, 0.17, 5.5, PUG_LOG2, 3);
        b.box(0, 5.5, 0, 3.3, 0.25, 3.3, PUG_LOG2); b.tubeSeg(0, 6.1, 0, 1.84, 1, c, 4, 0, 0, 0.7854);
        pugLit(b, PUG_WARM, () => b.tubeSeg(0, 7.05, 0, 1.77, 0.95, 0xffe9b0, 4, 0, 0, 0.7854));
        b.cone(0, 8.35, 0, 2.5, 1.7, pugMoss(), 4, 0, 0.7854);
        pugFlat(b, PUG_CUT, -1.5, [-0.37, 0, 0.37, 0, 0.37, 5.5, -0.37, 5.5]);
      }, 0, 0, 0);
    },
    pugLogs(r, _g, s) {
      const n = r.n as number, rows = r.rows as number, d = r.deep as number;
      pugPut(s, `logs${n},${rows},${d}`, (b) => {
        for (let k = 0; k < rows; k++) for (let i = 0; i < n - k; i++) {
          const R = 0.56, x = (i - (n - k - 1) / 2) * R * 2, y = R + k * R * 1.74, t = (i * 7 + k * 5) % 3;
          for (let j = 0; j < 6; j++) {   // (only the outside of the pile shows)
            const A = (q: number) => [Math.sin(q * 1.0472) * R, Math.cos(q * 1.0472) * R], [nx, ny] = A(j + 0.5), [x0, y0] = A(j), [x1, y1] = A(j + 1), c = t ? PUG_LOG2 : PUG_BARK, h = d / 2;
            if (ny < -0.1 || !(k === rows - 1 || !i && nx < 0 || i === n - k - 1 && nx > 0)) continue;
            pugQuad(b, [x + x0, y + y0, -h], [x + x1, y + y1, -h], [x + x1, y + y1, h], [x + x0, y + y0, h], c, [nx, ny, 0]);
          }
          for (const [q, c, m] of [[R * 0.98, [PUG_CUT, 0xe4b878, 0xf8dca8][t], 6], [R * 0.4, 0xc88e50, 4]]) {   // (its back is to a lot)
            const P = (j: number) => [x + Math.sin(j / m * 6.283) * q, y + Math.cos(j / m * 6.283) * q, -d / 2 - (q < 0.4 ? 0.03 : 0)] as const;
            for (let j = 1; j < m - 1; j++) b.tri(...P(0), ...P(j), ...P(j + 1), c, [0, 0, -1]);
          }
        }
      }, 0, 0.1, 0, 0, undefined, true);
    },
  },
  trim: {
    dock(r, _g, s, rnd, t) {
      // (Pictures hang on the shut doors near a bay that trucks use.)
      const L = r.L as unknown as DockLayout, used = dockUsedBays(L), n = Math.floor(rnd() * 40), h = dockDoorH(L), w = Math.min(2 * dockDoorW(L) - 0.4, h * 1.15);
      L.bays.forEach((a, i) => { if (!used.includes(i) && used.some((u) => Math.abs(u - i) < 4)) { const [x, z] = frontPt(L.side, a, L.wall - 0.1); pugMural(s, 1 + (n + i * 3) % PUG_PICS, x, DOCK_PLATFORM + h * 0.5, z, w, pugFace(L.side)); } });
    },
    // Two pictures hang beside the door of the stair tower on a garage's roof, where trucks stop.
    garage(r, _g, s) {
      const side = r.side as number;
      for (const a of [30.65, 34.35]) { const [x, z] = frontPt(side, a, 40.2); pugMural(s, 1 + (side * 3 + Math.round(a)) % PUG_PICS, x, GARAGE_H + 1.9, z, 1.9, pugFace(side)); }
    },
    lotBuilding(r, _g, s, rnd, t) {
      const x = (t.x0 + t.x1) / 2, w = t.x1 - t.x0, zf = t.z0, u = rnd(), n = Math.floor(rnd() * 400);
      if (r.use === "house") {
        // A band of logs under its eaves, and a lit picture between its floors, or beside the window of a low one.
        pugPut(s, `band${w.toFixed(1)}`, (b) => { const a = w / 2 + 0.55; pugFlat(b, PUG_LOG, -0.15, [-a, -0.17, a, -0.17, a, 0.17, -a, 0.17], false, false, 0.02, true); }, x, t.top - 0.1, zf - 0.14);
        const bays = Math.round(w / BAY), low = t.top < 5, d = frontDoor(r.at, t.x0, t.x1, zf);
        for (const u of low ? [1 / bays, ...(bays > 2 ? [1 - 1 / bays] : [])].filter((u) => u < 1 && !(d && Math.abs(w * (1 - u) - d[0]) < d[1] + 0.75)) : w > 7.4 ? [0.26, 0.74] : [n % 2 ? 0.3 : 0.7]) pugMural(s, 1 + (n + Math.round(u * 9)) % PUG_PICS, t.x0 + w * u, CURB_H + (low ? 1.9 : 3.15), zf, low ? 1.4 : 1.9);
        if (pugSnow()) {   // (snow on its gable: city.ts draws the roof)
          const a = w / 2 + 0.27, zm = (t.z0 + t.z1) / 2, d = (t.z1 - t.z0) / 2 + 0.42, h = t.top + d * 0.72 + 0.06;
          for (const k of [-1, 1]) { const y = t.top + 0.07, e = zm + k * d; pugQuad(s, [x - a, y, e], [x + a, y, e], [x + a, h, zm], [x - a, h, zm], pugMoss(), [0, 1, k]); }
        }
      } else if (r.use === "shop" || r.use === "pavilion") {
        if (w < 5) return;
        const E = [PUG_AMBER, PUG_CORAL, 0x58d0a0];
        pugEave(s, x, t.top - 0.5, zf - 0.3, w, E[n % 3]);
        pugRow(s, r, n, t, zf, 2.7, 1.7);
        if (t.top > 6) pugPorch(s, x, zf, w - 0.4, E[(n + 1) % 3]);
        pugHungSign(s, 1 + (n + 4) % PUG_PICS, n % 2 ? t.x0 + 0.5 : t.x1 - 0.5, CURB_H + 6.2, zf);
        if (u < 0.5) {   // a painted sign on two logs on its roof
          const f = 1 + (n + 8) % PUG_PICS, sw = Math.min(4.6, w - 0.6);
          pugPut(s, `roofsign${sw.toFixed(1)}`, (b) => { const h = sw * PUG_TALL + 0.24; for (const k of [-1, 1]) { const e = k * sw * 0.36; pugFlat(b, PUG_BARK, 0.1, [e - 0.14, -0.1, e + 0.14, -0.1, e + 0.14, 1, e - 0.14, 1]); } pugFlat(b, PUG_LOG2, 0, [-sw / 2, 0.8, sw / 2, 0.8, sw / 2, 0.8 + h, -sw / 2, 0.8 + h]); }, x, t.top, zf + 0.35);
          pugMural(s, f, x, t.top + 0.92 + sw * PUG_TALL / 2, zf + 0.33, sw);
        }
      } else if (r.use === "works") {
        const W = Math.min(w - 1, 10);
        if (w > 9) pugPut(s, `mill${W.toFixed(1)}`, (b) => {
          pugFlat(b, 0xb8482c, 0, [-W / 2, -0.3, W / 2, -0.3, 0, 4.6]);
          for (const k of [-1, 1]) pugFlat(b, PUG_CUT, -0.1, [k * W / 2, -0.5, k * (W / 2 + 0.45), -0.2, 0, 5, 0, 4.4]);
          pugPut(b, "bladeglow", (q) => pugLit(q, PUG_GLOW, () => pugBlade(q, 1.25, true, false)), 0, 1.5, -0.15);
        }, x, t.top, zf - 0.1);
        // Pictures along its wall, from the door outwards.
        const [dx, half] = pugDoor(r, t);
        pugRow(s, r, n, t, zf - 0.16, 3.5, 2);
        // Logs along its foot, and lamps under its eaves.
        pugLogWall(s, t.x0, dx - half - 0.4, zf - 0.02); pugLogWall(s, dx + half + 0.4, t.x1, zf - 0.02);
        if (t.top > 6.5) pugPorch(s, x, zf, w - 0.4, 0x58d0a0);
        pugEave(s, x, t.top - 0.5, zf - 0.3, w, PUG_AMBER);
      } else if (r.use === "tower") {   // pictures along its front, and a sign at each end
        pugEave(s, x, Math.min(t.top - 0.5, CURB_H + 14.2), zf - 0.3, w, PUG_AMBER);
        pugRow(s, r, n, t, zf, 2.8, 1.8);
        for (const e of [t.x0 + 0.6, t.x1 - 0.6]) pugHungSign(s, 1 + (n + (e > x ? 3 : 6)) % PUG_PICS, e, CURB_H + 6.2, zf);
      }
    },
  },
  // Its streetlight is a log with a braced arm and an iron lantern. A cut-out hangs over the
  // pavement on the other side.
  lamp(s, x, z, hx, hz) {
    const L = Math.hypot(hx - x, hz - z), rot = Math.atan2(-(hz - z), hx - x), kind = Math.floor(hash2(x * 4, z * 4, 0x9d6) * PUG_CUTS.length);
    pugPut(s, `lamp${L.toFixed(2)},${kind}`, (b) => {
      b.tubeSeg(0, 3.85, 0, 0.17, 7.7, PUG_BARK, 3);
      b.tubeSeg(L / 2 - 0.7, 7.42, 0, 0.11, L + 1.6, PUG_BARK, 3, 0, Math.PI / 2);
      pugLit(b, PUG_WARM, () => b.tubeSeg(L, 6.95, 0, 0.42, 0.62, 0xffe2a0, 4, 0, 0, 0.7854)); pugTip(b, L, 7.4, 0, 0.6, 0.35, PUG_IRON, 4);
      pugCut(b, kind, -0.95, 6.5);
    }, x, CURB_H, z, rot);
  },
  markReach: 620,
  marks: () => [
    { name: "great gate", at: [427, -145, 0], draw: pugGreatGate, lights(b) { pugTown(b, true); for (const x of [-8.4, 8.4]) for (const z of [-0.8, 0.8]) b.box(x, 6, z, 1.1, 1.5, 0.7, PUG_AMBER); } },
    { name: "fire lookout", at: [460, -75, 0], draw: pugLookout, lights(b) { b.box(0, 27.3, 0, 7.1, 1.9, 7.1, 0xffdf98); b.ico(0, 33.6, 0, 0.6, 0xff5030); } },
    ...PUG_BURNERS.map(([x, z, k]) => ({ name: "burner", at: [x, z, 0] as [number, number, number], draw: (b: Batch) => pugBurner(b, k), lights(b: Batch) { b.ico(0, 23.2 * k, 0, 3.5 * k, 0xff7a20, 0.8); b.ico(0, 23 * k, 0, 2.4 * k, 0xffd060, 1.15); for (let i = 0; i < 3; i++) b.box(Math.sin(i * 2.1) * 4.6 * k, (4 + i * 5) * k, Math.cos(i * 2.1) * 4.6 * k, 0.8, 1.4, 0.8, 0xff8a30); } })),
  ],
  movers(plan) {
    // (The saws turn over the gateways that the dressing script gave one.)
    const own = [...(plan.contents?.tiles.values() ?? [])].flat().filter((r) => r.k === "pugGate" && r.top === 2 || r.k === "pugFlume");
    const saws = own.filter((r) => r.k === "pugGate").map((r) => r.at!), flumes = own.filter((r) => r.k === "pugFlume");
    return [
      ...(saws.length ? [{ n: saws.length, reach: 170, draw: (b: Batch) => pugLit(b, PUG_GLOW, () => pugBlade(b, 1.9, true)),
        pose: (t: number, i: number, p: MoverPose) => { const a = saws[i]; p.x = a[0]; p.z = a[1]; p.y = CURB_H + 9.35; p.yaw = a[2] + Math.PI / 2; p.pitch = -t * 1.6; } }] : []),
      // A log rides each flume every 9 s, from one shed into the other.
      ...(flumes.length ? [{ n: flumes.length * 2, reach: 150, draw(b: Batch) { pugLongLog(b, 2.3, 0.45); }, pose(t: number, i: number, p: MoverPose) {
        const f = flumes[i >> 1], [x, z, rot] = f.at!, h = f.half as number, u = (t / 9 + i * 0.5 + (i >> 1) * 0.31) % 1, d = h * (1 - 2 * u);
        p.x = x + Math.sin(rot) * d; p.z = z + Math.cos(rot) * d; p.y = CURB_H + 7.62 + Math.sin(t * 5 + i) * 0.04; p.yaw = rot + Math.PI / 2; p.show = u < 0.97;
      } }] : []),
      // The fire lookout's beam sweeps the sky after dark.
      { beam: true, draw: (b) => moverBeam(b, 170, 0.8, 8, 0xffe0a0), pose(t, _i, p) { p.x = 460; p.y = 33.2; p.z = -75; p.pitch = -1.36; p.yaw = t * 0.36; } },
    ];
  },
  smoke: () => [...PUG_BURNERS.map(([x, z, k]) => ({ x, y: 26 * k, z, size: 1.5 * k, c: 0xb8bcc4 }))],
  // Three ridges of fir tops, each paler than the one in front, with the mist lying between them, and the
  // lights of cabins on the nearest.
  backdrop(b, B) {
    B.fog();
    // Giant carvings and lit firs stand among the hills, up to 130 m tall, three at each end of the two
    // ways that most of its streets run: a street frames one far more often than any landmark in the town.
    for (const [i, deg] of [275, 266, 283, 185, 176, 170, 95, 86, 103, 5, 356, 10].entries()) {
      const p = new Batch(), g = new Batch(), kind = i % 3, a = deg * Math.PI / 180, k = [78, 5.2, 46][kind], [x, z] = B.at(a, B.R + 40);
      if (kind === 0) pugOwl(p); else if (kind === 1) pugFirModel(24, 5.5, 0x4ba46a, false, 2, 3)(p); else { pugBear(p, 0x94714e, 1); pugLantern(p, 1.0, 2.3, -0.55, 0.9); }
      const m = p.take(); if (kind === 1) pugFirShade(m);
      for (let q = 0; q < m.count * 3; q++) m.pos[q] *= k;
      const r = Math.PI / 2 - a;
      g.stamp(m, x, 12, z, r, 0xffffff, false);
      const lit = g.take((i) => m.aux?.[i * 9 + 2] === PUG_GLOW && m.col[i * 9] > m.col[i * 9 + 1]);
      if (!kind) for (let j = 0; j < lit.count * 3; j++) lit.col[j] = 0.07 + 0.02 * (j % 3);   // (an owl's eyes are pale and dim, so that no one takes them for a signal)
      B.glow.stamp(lit, 0, 0, 0, 0);
      for (let j = 0; j < m.count * 3; j += 3) { const l = (m.col[j] + m.col[j + 1] + m.col[j + 2]) * 0.12; for (let e = j; e < j + 3; e++) m.col[e] = (m.col[e] * 0.64 + l) * (0.8 + 0.2 * m.nrm[j + 1] + 0.12 * m.nrm[j]); }
      b.stamp(m, x, 12, z, r);
    }
    for (let i = 0; i < 110; i++) {
      const a = B.rnd() * 6.283, y = 5 + B.rnd() * 24, c = i % 4 ? 0xffc040 : 0xff8040, [x0, z0] = B.at(a, B.R - 30), [x1, z1] = B.at(a + 0.009, B.R - 30), q = [-x0, 0, -z0] as PugP;
      for (const g of [b, B.glow]) pugQuad(g, [x0, y, z0], [x1, y, z1], [x1, y + 7, z1], [x0, y + 7, z0], c, q);
    }
    for (const [d, n, base, h0, h1, c, k] of [[260, 130, 96, 26, 60, 0x9cc4bc, 0.5], [120, 150, 54, 26, 50, 0x5f9c86, 0.36], [-20, 170, 16, 26, 46, 0x2f7656, 0.16]]) {
      const col = B.haze(c, k), w = 2 * Math.PI * (B.R + d) / n, hill = (a: number) => base * (0.75 + 0.45 * Math.sin(a * 3 + d) * Math.sin(a * 2 + d * 0.3));
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, e = (i + 1) / n * 6.283, [x0, z0] = B.at(a, B.R + d), [x1, z1] = B.at(e, B.R + d), f: PugP = [-x0, 0, -z0];
        pugQuad(b, [x0, -4, z0], [x1, -4, z1], [x1, hill(e), z1], [x0, hill(a), z0], col, f);
        const m = a + B.rnd() * 0.02, h = h0 + (h1 - h0) * B.rnd(), q = w * (0.55 + B.rnd() * 0.4), [tx, tz] = B.at(m, B.R + d - 6), ux = -Math.sin(m) * q, uz = Math.cos(m) * q, y = hill(m) - 6, hue = B.haze(shade(c, 0.9 + B.rnd() * 0.2), k);
        b.tri(tx - ux, y, tz - uz, tx + ux, y, tz + uz, tx, y + h * 0.7, tz, hue, f); b.tri(tx - ux * 0.65, y + h * 0.4, tz - uz * 0.65, tx + ux * 0.65, y + h * 0.4, tz + uz * 0.65, tx, y + h, tz, hue, f);
      }
    }
  },
};
// Logs laid along the foot of a wall from x0 to x1, three high, its face on z = `z`: each is two strips,
// tilted so that its top catches the light, or one on a side wall.
function pugLogWall(s: Batch, x0: number, x1: number, z: number, side = false) {
  if (x1 - x0 < 1) return;
  pugPut(s, `logwall${(x1 - x0).toFixed(1)},${side}`, (b) => {
    const a = (x1 - x0) / 2;
    for (let i = 0; i < 3; i++) for (const [y0, y1, z0, z1, n] of side ? [[0, 0.58, -0.14, -0.02, 0.5]] : [[0, 0.3, 0, -0.16, -0.5], [0.3, 0.58, -0.16, 0, 0.8]]) {
      const y = i * 0.58, c = [PUG_LOG2, PUG_LOG, 0xb47c40][i];
      pugQuad(b, [-a, y + y0, z0], [a, y + y0, z0], [a, y + y1, z1], [-a, y + y1, z1], c, [0, n, -1]);
    }
  }, (x0 + x1) / 2, CURB_H, z);
}
// A row of lamps' light along a roof's edge, w m long, which glows after dark.
function pugEave(s: Batch, x: number, y: number, z: number, w: number, c: number) {
  pugPut(s, `eave${w.toFixed(1)},${c}`, (b) => pugLit(b, PUG_GLOW, () => pugFlat(b, c, 0, [-w / 2, 0, w / 2, 0, w / 2, 0.34, -w / 2, 0.34], false, true, 0.02, true)), x, y, z);
}
// A painted sign that hangs out from a wall over the pavement, to be read along the street.
function pugHungSign(s: Batch, f: number, x: number, y: number, z: number) {
  pugPut(s, `hung${f}`, (b) => {
    pugFlat(b, PUG_IRON, 0, [-1.9, 0.78, 0, 0.78, 0, 0.94, -1.9, 0.94], true);
    const h = 0.61, z0 = -1.83, z1 = -0.27;
    pugPic(b, f, [0.03, -h, z1], [0.03, -h, z0], [0.03, h, z0], [0.03, h, z1]);
    pugPic(b, f, [-0.03, -h, z0], [-0.03, -h, z1], [-0.03, h, z1], [-0.03, h, z0]);
  }, x, y, z);
}
// Picture f over a gateway's beam, to be read from either end of the street.
function pugSignAcross(b: Batch, f: number) {
  const w = 3.7, h = w * PUG_TALL, y = 7.95 + h / 2;
  b.box(0, y, 0, 0.24, h + 0.35, w + 0.35, PUG_LOG2);
  for (const k of [-1, 1]) pugPic(b, f, [k * 0.16, y - h / 2, k * w / 2], [k * 0.16, y - h / 2, -k * w / 2], [k * 0.16, y + h / 2, -k * w / 2], [k * 0.16, y + h / 2, k * w / 2]);
}
