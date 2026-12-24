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
import { FACADE, FACADE_KINDS } from "../facadetiles.ts";
import { PK } from "../cityprobes.ts";
import { shade } from "../colour.ts";
import { frontDoor, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import type { DockLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { PUG_BOARDS, PUG_SIGNS, PUG_TOWERS } from "./puget-point-look.ts";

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
// Each faces local -z, its feet at y = 0.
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
// The carving `kind` at height y: 0 a bear with a salmon, 1 a bear with a lantern, 2 a salmon, 3 an owl. A bear is the
// great one (pugSitBear) drawn coarsely, 2.4 m tall at k = 1.
function pugCarved(s: Batch, kind: number, k: number, x: number, y: number, z: number, rot: number, low = false) {
  if (kind === 2) { pugSalmon(s, x, y + 0.2, z, 2.3 * k, rot); return; }
  pugPut(s, `carve${kind},${k},${low}`, (b) => {
    if (kind === 3) pugOwl(b); else pugSitBear(b, false, kind === 1);
    b.scaleFrom(0, kind === 3 ? k : k * 0.24, 0, 0, 0);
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
// The door in a front: its middle, and its half width. Where the block's file lists none, it is at the bay
// nearest the middle (city.ts).
function pugDoor(r: Recipe, t: Trim): [number, number] {
  const w = t.x1 - t.x0, n = Math.max(1, Math.round(w / BAY)), d = frontDoor(r.at, t.x0, t.x1, t.z0);
  return d ? [t.x1 - d[0], d[1]] : [t.x0 + w * (n > 1 ? Math.round(n / 2) / n : 0.5), 0.85];
}

// ---- the great carvings -------------------------------------------------------------------------
// A bear with a salmon in its paws, an owl on a log and a leaping salmon, each 35 m tall on a stump on the open ground
// past the end of a street. They are drawn in units of PUG_GREAT_K metres, facing local -z.
const PUG_GREAT_K = 2.9, PUG_GREAT_FOOT = 1.6;   // (the stump's height, in units)
const PUG_FUR = 0x8a4a22, PUG_FUR2 = 0xb87038, PUG_CREAM = 0xf4d8a4, PUG_INK = 0x1c120e;
// A ball of flat facets, `n` round and `m` up, its radii `r`, leaning by `lean` about z and narrower at the top by `egg`.
// `c` may give a colour for each facet by its direction.
function pugBlob(b: Batch, [x, y, z]: PugP, [rx, ry, rz]: PugP, c: number | ((x: number, y: number, z: number) => number), n: number, m: number, lean = 0, egg = 0) {
  const C = Math.cos(lean), S = Math.sin(lean);
  const at = (i: number, j: number): PugP => { const a = (i + 0.5) / n * 2 * Math.PI, v = (j / m - 0.5) * Math.PI, w = Math.cos(v) * (1 - egg * Math.sin(v)), u = Math.cos(a) * w * rx, h = Math.sin(v) * ry; return [x + u * C - h * S, y + u * S + h * C, z + Math.sin(a) * w * rz]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = (i + 1) / n * 2 * Math.PI, v = ((j + 0.5) / m - 0.5) * Math.PI, d: PugP = [Math.cos(a) * Math.cos(v), Math.sin(v), Math.sin(a) * Math.cos(v)], col = typeof c === "number" ? c : c(...d);
    const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), o = at(i, j + 1), f: PugP = [d[0] * C - d[1] * S, d[0] * S + d[1] * C, d[2]];
    if (j) b.tri(...p, ...q, ...r, col, f);
    if (j < m - 1) b.tri(...p, ...r, ...o, col, f);
  }
}
// A round flat patch facing local -z.
function pugSpot(b: Batch, x: number, y: number, z: number, r: number, c: number, n = 10, tagged = false) {
  pugFlat(b, c, z, Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r]).flat(), false, tagged, 0.02, true);
}
// A salmon along a curve in the plane z = `z` from its tail `p` by way of `q` to its nose `o`, `k` times as deep as 1.
function pugLeaper(b: Batch, p: number[], q: number[], o: number[], z: number, k: number, n = 8) {
  const H = [[0, 0.3], [0.12, 0.38], [0.3, 0.86], [0.5, 1.12], [0.7, 1.08], [0.84, 0.84], [0.95, 0.45], [1, 0.12]];
  const on = (u: number) => [0, 1].map((i) => (1 - u) ** 2 * p[i] + 2 * u * (1 - u) * q[i] + u * u * o[i]), way = (u: number) => { const d = [0, 1].map((i) => 2 * (1 - u) * (q[i] - p[i]) + 2 * u * (o[i] - q[i])), l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; };
  // (A place on it: `u` along it, `h` towards its back and `w` to its side.)
  const at = (u: number, h: number, w: number): PugP => { const [x, y] = on(u), [dx, dy] = way(u), s = Math.sign(o[0] - p[0]); return [x - dy * s * h * k, y + dx * s * h * k, z + w * k]; };
  for (let j = 0; j + 1 < H.length; j++) for (let i = 0; i < n; i++) {
    const [u0, h0] = H[j], [u1, h1] = H[j + 1], a = (i / n) * 6.283, e = ((i + 1) / n) * 6.283, m = (a + e) / 2, up = Math.cos(m), c = up < -0.5 ? PUG_SILVER : j > 4 ? 0x4c8058 : up > 0.75 ? 0xa83424 : PUG_CORAL;
    const P = (u: number, h: number, t: number) => at(u, Math.cos(t) * h, Math.sin(t) * h * 0.5), [mx, my] = on((u0 + u1) / 2), s = P((u0 + u1) / 2, (h0 + h1) / 2, m), f: PugP = [s[0] - mx, s[1] - my, s[2] - z];
    pugQuad(b, P(u0, h0, a), P(u1, h1, a), P(u1, h1, e), P(u0, h0, e), c, f);
  }
  const fin = (...l: [number, number][]) => { for (const f of [-1, 1]) for (let i = 2; i < l.length; i++) b.tri(...at(...l[0], f * 0.05), ...at(...l[i - 1], f * 0.05), ...at(...l[i], f * 0.05), 0xa83424, [0, 0, f]); };
  const L = Math.hypot(o[0] - p[0], o[1] - p[1]) / k;
  fin([0.05, 0], [-1.2 / L, 1.5], [-0.5 / L, 0], [-1.2 / L, -1.5]);
  fin([0.4, 0.95], [0.36, 1.55], [0.56, 1.0]); fin([0.16, 0.4], [0.1, 0.85], [0.22, 0.55]); fin([0.24, -0.6], [0.14, -1.25], [0.34, -0.8]); fin([0.62, -0.95], [0.5, -1.5], [0.7, -0.95]);
  for (const f of [-1, 1]) for (const [r, c, w] of [[0.2, PUG_SILVER, 0.44], [0.11, PUG_INK, 0.48]]) { const l = Array.from({ length: 6 }, (_, i) => at(0.88 + Math.cos(i * 1.047) * r / L, 0.22 + Math.sin(i * 1.047) * r, f * w)); for (let i = 2; i < 6; i++) b.tri(...l[0], ...l[i - 1], ...l[i], c, [0, 0, f]); }
}
// A bear sitting up, 10 units tall, with a salmon across its paws or a lantern in them. Its small copies are coarser
// (`fine` false).
function pugSitBear(b: Batch, fine: boolean, lantern = false) {
  const n = fine ? 12 : 6, m = fine ? 7 : 3, n1 = fine ? 8 : 5, m1 = fine ? 5 : 3;
  pugBlob(b, [0, 3.4, 0], [2.75, 3.7, 2.2], (x, y, z) => (z < -0.7 && y < 0.6 ? PUG_FUR2 : PUG_FUR), n, m, 0, 0.1);
  pugBlob(b, [0, 7.9, -0.5], [2.25, 1.95, 1.8], PUG_FUR, n, m);
  pugBlob(b, [0, 7.35, -2.1], [1.2, 0.88, 1.1], PUG_CREAM, n1, m1);
  pugBlob(b, [0, 7.8, -3.05], [0.55, 0.38, 0.4], PUG_INK, n1, m1);
  for (const k of [-1, 1]) {
    pugBlob(b, [k * 1.75, 9.5, -0.3], [0.9, 0.9, 0.45], PUG_FUR, n1, m1); pugSpot(b, k * 1.75, 9.5, -0.8, 0.5, PUG_CREAM, n1);
    pugSpot(b, k * 0.95, 8.7, -2.2, 0.34, PUG_INK, n1);
    pugBlob(b, [k * 1.75, 0.9, -1.7], [1.1, 1.05, 1.5], PUG_FUR, n1, m1); pugSpot(b, k * 1.75, 0.95, -3.2, 0.62, PUG_CREAM, n1);
    pugBlob(b, [k * 2.65, 4.9, -0.7], [0.85, 1.75, 1.0], PUG_FUR, n1, m1, k * 0.2);
    pugBlob(b, [k * 1.95, 3.9, -2.1], [0.85, 0.8, 1.35], PUG_FUR, n1, m1);
  }
  if (lantern) pugLantern(b, 0, 3.9, -3.3, 2.4); else pugLeaper(b, [-3.3, 3.9], [0, 5.3], [3.3, 3.9], -3.2, 0.75, fine ? 8 : 4);
}
// An owl, 10 units tall, with its feet on a log.
function pugGreatOwl(b: Batch) {
  const dark = 0x5c3820, mid = 0x8c5a30;
  pugBlob(b, [0, 4.3, 0], [2.7, 4.2, 2.2], (_x, y, z) => (z < -0.55 && y < 0.7 ? 0xdca868 : mid), 12, 8, 0, 0.05);
  pugBlob(b, [0, 7.9, -0.2], [2.85, 2.0, 2.0], mid, 12, 7);
  for (const k of [-1, 1]) {
    for (const [z, f] of [[-1.3, -1], [0.5, 1]]) b.tri(k * 0.5, 9.4, z, k * 2.75, 8.6, z, k * 2.9, 11.0, -0.4, f < 0 ? dark : mid, [0, 0.3, f]);
    b.tri(k * 2.75, 8.6, -1.3, k * 2.75, 8.6, 0.5, k * 2.9, 11.0, -0.4, dark, [k, 0, 0]); b.tri(k * 0.5, 9.4, -1.3, k * 0.5, 9.4, 0.5, k * 2.9, 11.0, -0.4, dark, [-k, 1, 0]);
    pugBlob(b, [k * 2.55, 4.0, 0.2], [0.75, 3.5, 1.9], dark, 8, 6, k * 0.08);
    const x = k * 1.25, y = 8.0;
    pugSpot(b, x, y, -2.3, 1.4, PUG_CREAM, 14); pugLit(b, PUG_GLOW, () => pugSpot(b, x, y, -2.42, 1.0, 0xffd24a, 12, true)); pugSpot(b, x, y, -2.54, 0.55, PUG_INK, 10);
    for (const u of [-0.45, 0, 0.45]) pugBlob(b, [k * 1.15 + u, 0.25, -1.55], [0.24, 0.55, 0.7], 0xe8a83c, 5, 3);
  }
  pugBlob(b, [0, 7.1, -2.6], [0.45, 0.85, 0.5], 0xd8862c, 6, 4);
  // (Rows of dark feather marks down its breast.)
  for (const [y, l] of [[5.4, [-0.8, 0.8]], [4.3, [-1.5, 0, 1.5]], [3.2, [-0.8, 0.8]], [2.1, [-1.3, 0, 1.3]]] as [number, number[]][]) for (const x of l) {
    const z = -2.2 * Math.sqrt(Math.max(0, 1 - (x / 2.7) ** 2 - ((y - 4.3) / 4.2) ** 2)) - 0.1;
    pugFlat(b, dark, z, [x, y - 0.5, x + 0.5, y + 0.2, x + 0.5, y + 0.5, x, y - 0.1, x - 0.5, y + 0.5, x - 0.5, y + 0.2], false, false, 0.02, true);
  }
  b.cyl(0, -0.5, -0.6, 0.85, 8, PUG_LOG2, 10, 0, Math.PI / 2); for (const k of [-1, 1]) b.cyl(k * 4.02, -0.5, -0.6, 0.7, 0.06, PUG_CUT, 10, 0, Math.PI / 2);
}
function pugGreatSalmon(b: Batch) {
  pugLeaper(b, [-2.3, 2.7], [-1.9, 7.2], [3.6, 9.3], 0, 1.5, 10);
  // (The water it leaps from.)
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.cone(Math.cos(a) * 1.9, 0.7, Math.sin(a) * 1.7, 0.85, 1.6 + (i % 3) * 0.5, i % 2 ? 0x58bcd8 : 0xd8f0f4, 5, 0, i, -Math.cos(a) * 0.35); }
}
// One great carving, or what the lamps at its foot light of it after dark: the facets that face the street, a little
// proud, in the colours that warm light from below gives them. An owl's irises shine.
function pugGreat(b: Batch, kind: number, lit: boolean) {
  const f = new Batch(), q = new Batch(), n = 10, at = (i: number, r: number, y: number): PugP => [Math.cos(i / n * 6.283) * r, y, Math.sin(i / n * 6.283) * r];
  if (kind === 0) pugSitBear(f, true); else if (kind === 1) pugGreatOwl(f); else pugGreatSalmon(f);
  for (let i = 0; i < n; i++) { const c = i % 2 ? PUG_BARK : 0x6c4428; pugQuad(q, at(i, 3.1, -0.2), at(i + 1, 3.1, -0.2), at(i + 1, 2.6, PUG_GREAT_FOOT), at(i, 2.6, PUG_GREAT_FOOT), c, at(i + 0.5, 1, 0)); q.tri(0, PUG_GREAT_FOOT, 0, ...at(i, 2.6, PUG_GREAT_FOOT), ...at(i + 1, 2.6, PUG_GREAT_FOOT), PUG_CUT); }
  q.stamp(f.take(), 0, PUG_GREAT_FOOT, 0, 0);
  q.scaleFrom(0, PUG_GREAT_K, 0, 0, 0);
  const all = q.take(); q.stamp(all, 0, 0, 0, 0);
  const m = q.take((i) => !lit || all.nrm[i * 9 + 2] < 0.1);
  for (let i = 0; i < m.count * 3; i += 3) {
    const glow = m.aux?.[i + 2] === PUG_GLOW, l = !lit ? (glow ? 2.4 : 1.9) : glow ? 1 : 0.16 + 0.6 * Math.max(0, -0.85 * m.nrm[i + 2] - 0.5 * m.nrm[i + 1]);
    for (let e = 0; e < 3; e++) m.col[i + e] *= l * (lit && !glow ? [1, 0.84, 0.6][e] : 1);
  }
  b.stamp(m, 0, 0, lit ? -0.3 : 0, 0, 0xffffff, false);
}

// ---- the landmarks and the movers ---------------------------------------------------------------
// (Each stands where the truck, as its visits were played, most often drives towards it with nothing between.)
const PUG_BURNERS = PUG_TOWERS.slice(1);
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
  pugCarved(b, 0, 2.1, 11.4, 16.8, 0, 0); pugCarved(b, 0, 2.1, -11.4, 16.8, 0, Math.PI);
}
function pugLegs(b: Batch, h: number, w0: number, w1: number, c: number) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxR(x * (w0 + w1) / 2, h / 2, z * (w0 + w1) / 2, 0.6, h * 1.01, 0.6, c, -z * (w0 - w1) / h, 0, x * (w0 - w1) / h);
  for (let k = 0; k < 3; k++) { const y = h * (k + 0.5) / 3, w = w0 + (w1 - w0) * (k + 0.5) / 3, a = Math.atan2(h / 3, 2 * w); for (const f of [-1, 1]) { b.boxR(0, y, f * w, Math.hypot(2 * w, h / 3), 0.35, 0.3, PUG_LOG, 0, 0, a * (k % 2 ? 1 : -1)); b.boxR(f * w, y, 0, 0.3, 0.35, Math.hypot(2 * w, h / 3), PUG_LOG, a * (k % 2 ? 1 : -1), 0, 0); } }
}
function pugLookout(b: Batch) {
  pugLegs(b, 25, 4, 2.8, PUG_LOG2); b.box(0, 25, 0, 9.4, 0.4, 9.4, PUG_LOG2);
  b.box(0, 25.8, 0, 7, 1.2, 7, 0xc85038); b.box(0, 27.3, 0, 6.9, 1.9, 6.9, 0xcfe8ea); b.cone(0, 30.2, 0, 6.6, 4, pugMoss(), 4, 0, 0.7854); b.cyl(0, 32.6, 0, 0.12, 2.2, PUG_IRON, 4);
}
// A sawmill's burner, a rusty cone under a wire dome, 19 m tall.
function pugBurner(b: Batch) {
  const P: [number, number][] = [[1, 0], [0.82, 0.3], [0.64, 0.6], [0.46, 0.9], [0.44, 0.94]];
  for (let i = 0; i < 4; i++) b.lathe(`pugBurn${i}`, [[P[i][0], 0], [P[i + 1][0], 1]], 0, P[i][1] * 16.3, 0, 5.2, (P[i + 1][1] - P[i][1]) * 16.3, [0xb85a34, 0xa04c2e, 0xc46a3c, 0x5a4a44][i], 12);
  b.lathe("pugDome", [[1, 0], [0.9, 0.45], [0.55, 0.85], [0, 1]], 0, 15.4, 0, 2.7, 3.7, 0x8a6a58, 10);
  b.box(0, 1.2, -4.9, 2.2, 2.4, 0.8, 0x4a3a34);
}

// ---- walls ----------------------------------------------------------------------------------------
// A point of an upright wall: u to the right as seen from in front, its height, and d out from the wall.
type PugWall = (u: number, y: number, d: number) => PugP;
const pugWallAt = (x: number, z: number, a: number, r: number): PugWall => { const c = Math.cos(a), s = Math.sin(a); return (u, y, d) => [x + c * (r + d) + s * u, y, z + s * (r + d) - c * u]; };
// Side k of a building (contents.ts Trim `front`), with its half width and the depth behind it.
const PUG_ANG = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
function pugSide(t: Trim, k: number): [PugWall, number, number] {
  const x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2, a = (t.x1 - t.x0) / 2, b = (t.z1 - t.z0) / 2;
  return k % 2 ? [pugWallAt(x, z, PUG_ANG[k], a), b, a * 2] : [pugWallAt(x, z, PUG_ANG[k], b), a, b * 2];
}
// A flat face with its corners in order round it, turned towards `n` (in u, y and d).
function pugFace(s: Batch, P: PugWall, q: readonly (readonly number[])[], n: readonly number[], c: number, tag = -1) {
  const o = P(0, 0, 0), t = P(n[0], n[1], n[2]), f: PugP = [t[0] - o[0], t[1] - o[1], t[2] - o[2]], w = q.map((p) => P(p[0], p[1], p[2]));
  s.aux.set(0, 0, tag);
  for (let i = 1; i + 1 < w.length; i++) s.tri(...w[0], ...w[i], ...w[i + 1], c, f, true);
  s.aux.set(0, 0, -1);
}
const PUG_OUT = [0, 0, 1];
// An upright rectangle with a tile over it, `nu` across and `nv` up, or with one of the solid batch's tags.
function pugRect(s: Batch, P: PugWall, u0: number, u1: number, y0: number, y1: number, d: number, c: number, tile = -1, nu = 1, nv = 1) {
  if (u1 - u0 > 0.02 && y1 - y0 > 0.02) s.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d), c, tile, nu, nv);
}
// A bar flat on a wall from one point to another, `t` m wide.
function pugBar(s: Batch, P: PugWall, u0: number, y0: number, u1: number, y1: number, t: number, d: number, c: number, tag = -1) {
  const l = Math.hypot(u1 - u0, y1 - y0), a = (u1 - u0) / l * t / 2, b = (y1 - y0) / l * t / 2;
  s.quad(P(u0 + b, y0 - a, d), P(u1 + b, y1 - a, d), P(u1 - b, y1 + a, d), P(u0 - b, y0 + a, d), c, tag);
}

// ---- the works, docks and warehouses ---------------------------------------------------------------
// The stock code draws these as plain boxes. Each gets a wall of cedar boards or shakes, trunks at its corners, and a moss
// roof whose shape goes by its seed and by its place in its row, so that two side by side differ.
const PUG_CLAD = [0xc8843f, 0x7a5236, 0xb07a48, 0x5a4434, 0xd69a52, 0x86a070, 0xa4683a], PUG_ROOFS = 7;
const pugTile = (v: number) => FACADE.SIDING + FACADE_KINDS * (v % 4), pugBays = (w: number) => Math.max(1, Math.round(w / 3.3));
// A strip of moss along an edge of a wall, 0.4 m deep, with a ragged foot; `hang` is how far its longest tongue hangs.
function pugMossEdge(s: Batch, P: PugWall, u0: number, u1: number, y: number, d: number, c: number, seed: number, hang = 0.7) {
  const n = Math.min(6, Math.max(2, Math.round((u1 - u0) / 3.2))), w = (u1 - u0) / n;
  pugRect(s, P, u0, u1, y - 0.4, y, d, c);
  const fine = s.mark();
  for (let i = 0; i < n; i++) { const h = hash2(seed, i, 0x51, 0x707), a = u0 + i * w; pugFace(s, P, [[a + w * 0.06, y - 0.4, d], [a + w * (0.3 + h * 0.4), y - 0.4 - hang * (0.4 + h * 0.6), d], [a + w * 0.94, y - 0.4, d]], PUG_OUT, c); }
  s.fineFrom(fine);
}
// A roof whose section `L` of points (across, height) runs along the other way: across is u with `front`, and the ridges run
// back from the front from depth n0 to n1; without it, across is the depth, and the ridge runs along the front from n0 to n1.
// Its ends are boarded, with the moss's edge over the boards.
function pugVault(s: Batch, P: PugWall, front: boolean, L: readonly (readonly [number, number])[], n0: number, n1: number, foot: number, c: number, wall: number) {
  const at = (v: number, y: number, n: number) => front ? [v, y, -n] : [n, y, -v], m = L.length - 1;
  for (let i = 0; i < m; i++) {
    const [a, y] = L[i], [b, z] = L[i + 1], k = front ? [y - z, b - a, 0] : [0, b - a, z - y];
    pugFace(s, P, [at(a, y, n0), at(a, y, n1), at(b, z, n1), at(b, z, n0)], k, shade(c, i % 2 ? 1.06 : 0.97));
  }
  for (const [n, k] of [[n0, -1], [n1, 1]]) {
    const f = front ? [0, 0, -k] : [k, 0, 0], q = n - k * 0.145;   // (off the plane of the stock parapet, 2 cm inside the walls)
    pugFace(s, P, [at(L[0][0], foot, q), ...L.map(([v, y]) => at(v, y - 0.02, q)), at(L[m][0], foot, q)], f, wall);
    if (front && k > 0) continue;
    for (let i = 0; i < m; i++) { const [a, y] = L[i], [b, z] = L[i + 1], e = 0.36; pugFace(s, P, [at(a, y, n), at(b, z, n), at(b, z - e, n), at(a, y - e, n)], f, shade(c, 0.84)); }
  }
}
const pugArc = (a: number, b: number, y: number, h: number, lean = 0.5): [number, number][] => [[a, y], [a + (b - a) * lean * 0.36, y + h * 0.66], [a + (b - a) * lean, y + h], [b - (b - a) * (1 - lean) * 0.36, y + h * 0.62], [b, y]];
// The roof of kind 0 to PUG_ROOFS - 1 on walls 2 hw m wide and D m deep whose top is at y: a hill along the front, a crooked
// gable to the front, two hills side by side, a shed with lit panes under its high edge, a row of small gables, a steep roof
// along the front that kicks out, and a flat bed of moss with saplings.
function pugLid(s: Batch, P: PugWall, kind: number, hw: number, D: number, y: number, c: number, wall: number, seed: number) {
  const h = (i: number) => hash2(seed, i, 0x52, 0x707), H = Math.min(4, 1.5 + Math.min(D * 0.16, hw * 0.24)) * (0.85 + h(1) * 0.35), a = -hw - 0.1, b = hw + 0.1, foot = y - 0.62;
  if (kind === 0) pugVault(s, P, false, pugArc(-0.35, D + 0.1, y, H, 0.4 + h(2) * 0.2), a, b, foot, c, wall);
  else if (kind === 1) { const m = (h(2) - 0.5) * hw * 0.7, k = H * 1.25; pugVault(s, P, true, [[a, y], [a + (m - a) * 0.55, y + k * 0.4], [m, y + k], [b - (b - m) * 0.5, y + k * 0.52], [b, y]], -0.4, D + 0.1, foot, c, wall); }
  else if (kind === 2) { const f = 0.36 + h(2) * 0.28, m = a + (b - a) * f, e = h(3) < 0.5; pugVault(s, P, true, pugArc(a, m, y, H * (e ? 1.15 : 0.7)), -0.4, D + 0.1, foot, c, wall); pugVault(s, P, true, pugArc(m + 0.01, b, y, H * (e ? 0.65 : 1.1)), -0.28, D + 0.08, foot, shade(c, 1.08), wall); }
  else if (kind === 3) {
    pugVault(s, P, false, [[-0.4, y + H], [D * 0.5, y + H * 0.5], [D + 0.1, y + 0.1]], a, b, foot, c, wall); pugRect(s, P, -hw, hw, foot, y + H - 0.1, 0.09, wall);
    const e = Math.min(hw - 0.5, 1.2 + hw * 0.6), n = Math.max(2, Math.round(e / 1.1)); pugRect(s, P, -e, e, y - 0.02, y + H - 0.55, 0.13, 0x4a3426); for (let i = 0; i < Math.min(4, n); i++) { const w = 2 * e / Math.min(4, n); pugRect(s, P, -e + i * w + 0.09, -e + (i + 1) * w - 0.09, y + 0.08, y + H - 0.65, 0.16, 0xe0a850, PUG_GLOW); }
  } else if (kind === 4) { const n = Math.min(4, Math.max(2, Math.round(hw / 3))), w = (b - a) / n; for (let i = 0; i < n; i++) { const u = a + i * w, m = u + w * (0.36 + h(4 + i) * 0.28), k = Math.min(H, w * 0.7) * (0.8 + h(9 + i) * 0.45); pugVault(s, P, true, [[u + 0.005 * i, y], [m, y + k], [u + w, y]], -0.3 - 0.05 * (i % 2), D + 0.1, foot, shade(c, i % 2 ? 1.08 : 0.98), wall); } }
  else if (kind === 5) pugVault(s, P, false, [[-0.6, y - 0.03], [D * 0.16, y + 0.5], [D * 0.45, y + H * 1.3], [D + 0.1, y]], a, b, foot, c, wall);
  else {
    pugVault(s, P, false, [[-0.3, y], [0.7, y + 0.42], [D - 0.8, y + 0.42], [D + 0.1, y]], a, b, foot, c, wall);
    const fine = s.mark(); for (const [i, f] of [[0, 0.17], [1, 0.44], [2, 0.8]]) { const g = 1.5 + h(20 + i) * 1.5, [x, yy, z] = P(a + (b - a) * f, y + 0.38, -1.2 - h(24 + i) * 1.4); pugTip(s, x, yy + g / 2, z, g * 0.32, g, pugSnow() ? 0xdfe8ee : [0x4ba46a, 0x3f9460, 0x64b474][i], 5); } s.fineFrom(fine);
  }
  if (kind !== 6 && kind !== 3) {   // (a vent or two with caps, from the roof's back slope up)
    const fine = s.mark(); for (let i = 0; i < (hw > 11 ? 2 : 1); i++) { const [x, , z] = P((hw > 11 ? (i ? 0.45 : -0.5) : 0.3) * hw, 0, -D * 0.45), t = y + H + 0.5 + i * 0.3; s.boxOpen(3, x, (y + t) / 2, z, 0.7, t - y, 0.7, 0x5a4434); pugTip(s, x, t + 0.34, z, 0.8, 0.7, shade(c, 0.9), 4); } s.fineFrom(fine);
  }
}
// A trunk against a wall, three sides of a hexagon, wider at its foot.
function pugTrunkAt(s: Batch, P: PugWall, u: number, y0: number, y1: number, r: number, c: number, flare = 1.4) {
  const q = (k: number, i: number) => [[-1, 0], [-0.55, 0.9], [0.55, 0.9], [1, 0]][i].map((v) => v * r * k);
  for (let i = 0; i < 3; i++) { const [a, d] = q(1, i), [b, e] = q(1, i + 1), [f, g] = q(flare, i), [m, n] = q(flare, i + 1); pugFace(s, P, [[u + f, y0, g], [u + m, y0, n], [u + b, y1, e], [u + a, y1, d]], [i - 1, 0, 0.6], shade(c, [0.88, 1, 1.1][i])); }
}
// What lies along the foot of a front: logs, a skirt of shakes, boulders, a bank of moss or slabs of bark.
function pugFoot(s: Batch, P: PugWall, kind: number, u0: number, u1: number, c: number, seed: number) {
  const w = u1 - u0, y = CURB_H; if (w < 0.8) return;
  const h = (i: number) => hash2(seed, i, Math.round(u0 * 10), 0x707);
  if (kind === 0) for (let i = 0; i < 3; i++) { const e = y + i * 0.33, k = shade([PUG_LOG2, PUG_LOG, 0xb47c40][i], 0.9); pugFace(s, P, [[u0, e, 0.1], [u1, e, 0.1], [u1, e + 0.17, 0.25], [u0, e + 0.17, 0.25]], [0, -0.4, 1], shade(k, 0.8)); pugFace(s, P, [[u0, e + 0.17, 0.25], [u1, e + 0.17, 0.25], [u1, e + 0.33, 0.1], [u0, e + 0.33, 0.1]], [0, 0.6, 1], k); }
  else if (kind === 1) for (let i = 0; i < 3; i++) { const e = y + 1.02 - i * 0.34, g = 0.1 + i * 0.03; pugFace(s, P, [[u0, e - 0.34, g + 0.1], [u1, e - 0.34, g + 0.1], [u1, e, g - 0.02], [u0, e, g - 0.02]], [0, 0.3, 1], [0x9c7a56, 0x86684a, 0xa88660][i]); }
  else if (kind === 2) { const n = Math.min(3, Math.max(1, Math.round(w / 2.6))), q = w / n; for (let i = 0; i < n; i++) { const a = u0 + i * q, b = a + q, t = y + 0.55 + h(i) * 0.4, m = a + q * (0.35 + h(i + 5) * 0.3), g = [0x9aa89a, 0x8a8f84, 0xa89c88][(seed + i) % 3]; pugFace(s, P, [[a, y, 0.08], [m, y + 0.3, 0.34], [m, t, 0.12], [a + q * 0.12, t * 0.8, 0.08]], [-0.5, 0.2, 1], shade(g, 0.86)); pugFace(s, P, [[m, y + 0.3, 0.34], [b, y, 0.08], [b - q * 0.1, t * 0.85, 0.08], [m, t, 0.12]], [0.5, 0.4, 1], g); pugFace(s, P, [[a, y, 0.08], [b, y, 0.08], [m, y + 0.3, 0.34]], [0, -0.2, 1], shade(g, 0.75)); } }
  else if (kind === 3) { const n = Math.min(3, Math.max(2, Math.round(w / 2.4))), q = w / n, t = (i: number) => y + (i === 0 || i === n ? 0.3 : 0.45 + h(i) * 0.45); for (let i = 0; i < n; i++) pugFace(s, P, [[u0 + i * q, y, 0.34], [u0 + (i + 1) * q, y, 0.34], [u0 + (i + 1) * q, t(i + 1), 0.08], [u0 + i * q, t(i), 0.08]], [0, 0.6, 1], shade(c, i % 2 ? 0.9 : 0.78)); }
  else { const n = Math.min(4, Math.max(1, Math.round(w / 1.8))), q = w / n; for (let i = 0; i < n; i++) { const a = u0 + i * q + 0.05, b = a + q - 0.1, t = y + 0.75 + h(i) * 0.3; pugFace(s, P, [[a, y, 0.1], [b, y, 0.1], [b, t - h(i + 7) * 0.25, 0.12], [(a + b) / 2, t + 0.15, 0.12], [a, t - h(i + 9) * 0.25, 0.12]], PUG_OUT, [0x6c4428, PUG_BARK, 0x7a5030][(i + seed) % 3]); } }
}
function pugWorks(s: Batch, r: Recipe, t: Trim) {
  const at = r.at ?? [0, 0, 0], yard = (r.side as number) < 0, ax = Math.round(at[0]), az = Math.round(at[1]), base = Math.floor(hash2(ax, az, 0x53, 0x707) * 49), i = Math.floor((Math.round(t.x0 * 100) + 6000) / 540), seed = Math.floor(hash2(ax * 13 + i, az, 0x54, 0x707) * 1e6), h = (k: number) => hash2(seed, k, 0x55, 0x707);
  const [P, hw, D] = pugSide(t, 2), clad = PUG_CLAD[(Math.floor(base / 7) + i * 3) % PUG_CLAD.length], v = Math.floor(h(1) * 12), kind = (base + i) % PUG_ROOFS, y0 = CURB_H, y1 = t.top, moss = shade(pugMoss(), 0.9 + h(2) * 0.2), dark = clad === 0x7a5236 || clad === 0x5a4434;
  const [dx, half] = yard ? [0, 0] : pugDoor(r, t), du = (t.x0 + t.x1) / 2 - dx, e0 = du - half - 0.4, e1 = du + half + 0.4, over = y0 + 3.5;
  // (Touching works stand in one line, and their roofs reach over each other's edge, so each roof is a little further out.)
  const out = (((i % 5) + 5) % 5) * 0.011 + h(6) * 0.009, R: PugWall = (u, y, d) => P(u, y, d + out);
  // The boards over its walls, which leave the door's stretch of the front open.
  for (const k of [0, 1, 3]) { const [Q, q] = pugSide(t, k); pugRect(s, Q, -q - 0.05, q + 0.05, y0 + 0.02, y1 + 0.62, 0.05, clad, pugTile(v), pugBays(q * 2), 2); }
  if (yard) { pugRect(s, P, -hw, hw, y0 + 0.02, y1 + 0.62, 0.05, clad, pugTile(v), pugBays(hw * 2), 2); pugLid(s, R, [0, 1, 5, 6][kind % 4], hw, D, y1 + 0.66, moss, shade(clad, 0.85), seed); return; }
  pugRect(s, P, -hw, e0, y0 + 0.02, over, 0.05, clad, pugTile(v), pugBays(e0 + hw), 1); pugRect(s, P, e1, hw, y0 + 0.02, over, 0.05, clad, pugTile(v), pugBays(hw - e1), 1); pugRect(s, P, -hw, hw, over, y1 + 0.62, 0.05, clad, pugTile(v), pugBays(hw * 2), 1);
  pugLid(s, R, kind, hw, D, y1 + 0.66, moss, shade(clad, dark ? 1.25 : 0.82), seed);
  if ([0, 5, 6].includes(kind)) pugMossEdge(s, R, -hw - 0.1, hw + 0.1, y1 + (kind === 5 ? 0.64 : 0.67), kind === 5 ? 0.61 : kind ? 0.31 : 0.36, shade(moss, 0.86), seed);
  // The trunks at its corners and by its door, and what lies along its foot between them.
  const bark = [PUG_BARK, 0x6c4428, 0x9c6a42][v % 3];
  for (const k of [-1, 1]) if (Math.abs(k * (hw - 0.3) - du) > half + 0.36) pugTrunkAt(s, P, k * (hw - 0.3), y0, y1 + 0.2, 0.24, bark);   // (none where a narrow works is all door)
  const fine = s.mark(), foot = Math.floor(h(3) * 5);
  pugFoot(s, P, foot, -hw + 0.62, e0, moss, seed); pugFoot(s, P, foot, e1, hw - 0.62, moss, seed + 1);
  s.fineFrom(fine);
}
// A dock's building over its doors, its sides and its back, which is a front on the next street. Over the doors, their lamps
// and their canopy the front begins 6 m up, and its middle is the name's (facilities.ts dockSign).
function pugDockTrim(s: Batch, r: Recipe, t: Trim) {
  const L = r.L as DockLayout; if (!L.deep || t.front < 0) return;
  const seed = Math.floor(L.look * 1e6), h = (i: number) => hash2(seed, i, 0x56, 0x707), clad = PUG_CLAD[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), moss = shade(pugMoss(), 0.9 + h(3) * 0.2), y1 = t.top, up = t.high - y1, flat = up < 1.3, bark = [PUG_BARK, 0x6c4428, 0x9c6a42][v % 3], kind = Math.floor(h(4) * PUG_ROOFS), wall = shade(clad, clad === 0x5a4434 || clad === 0x7a5236 ? 1.25 : 0.82);
  // (A trunk at the share `u` of the way out from a wall's middle stands between two of its painted windows.)
  const seam = (u: number, hw: number) => { const n = pugBays(hw * 2), m = hw - 0.3; return Math.min(m, Math.max(-m, (Math.round((u + 1) / 2 * n) * 2 / n - 1) * hw)); };
  for (let k = 0; k < 4; k++) {
    const [P, hw] = pugSide(t, k), front = k === t.front, y0 = front ? 6.02 : CURB_H + 0.01;
    pugRect(s, P, -hw - 0.08, hw + 0.08, y0, y1 + 0.62, 0.08, clad, pugTile(v), pugBays(hw * 2), Math.max(1, Math.round((y1 - y0) / 3.6)));
    if (!flat || ![0, 5, 6].includes(kind) || !front) { if (front || !flat) pugMossEdge(s, P, -hw - 0.1, hw + 0.1, y1 + 0.7, 0.14, shade(moss, 0.86), seed + k, 0.9); }
    else pugMossEdge(s, P, -hw - 0.1, hw + 0.1, y1 + (kind === 5 ? 0.64 : 0.67), kind === 5 ? 0.61 : kind ? 0.31 : 0.36, shade(moss, 0.86), seed + k, 0.9);
    if (k === (t.front + 2) % 4) for (const u of [-1, -0.5, 0, 0.5, 1]) pugTrunkAt(s, P, seam(u, hw), CURB_H, y1 + 0.1, 0.3, bark);
    if (front) {   // (trunks that stand on a log over the doors, clear of the name)
      pugRect(s, P, -hw - 0.09, hw + 0.09, 5.94, 6.24, 0.2, bark); pugFace(s, P, [[-hw - 0.09, 6.24, 0.2], [hw + 0.09, 6.24, 0.2], [hw + 0.09, 6.3, 0.08], [-hw - 0.09, 6.3, 0.08]], [0, 1, 0.5], shade(bark, 1.15));
      for (const u of [-1, -0.65, -0.36, 0.36, 0.65, 1]) pugTrunkAt(s, P, seam(u, hw), 6.22, y1 + 0.1, 0.26, bark, 1);
    }
  }
  if (flat) { const [P, hw, D] = pugSide(t, t.front); pugLid(s, P, kind, hw, D, y1 + 0.66, moss, wall, seed); }
}
// A grid block's warehouse: boards over its dock doors' height, trunks at its corners, and a hill of moss over its vents.
function pugWarehouse(s: Batch, r: Recipe, t: Trim) {
  const seed = Math.floor(hash2(Math.round(t.x0 * 100), Math.round(t.z0 * 100), 0x57, 0x707) * 1e6), h = (i: number) => hash2(seed, i, 0x56, 0x707), clad = PUG_CLAD[Math.floor(h(1) * 7)], v = Math.floor(h(2) * 12), y0 = CURB_H + 5.03, y1 = t.top, moss = shade(pugMoss(), 0.9 + h(3) * 0.2), bark = [PUG_BARK, 0x6c4428, 0x9c6a42][v % 3];
  for (let k = 0; k < 4; k++) {
    const [P, hw] = pugSide(t, k);
    if (r.ghost !== k) pugRect(s, P, -hw - 0.05, hw + 0.05, y0, y1, 0.05, clad, pugTile(v), pugBays(hw * 2), Math.max(1, Math.round((y1 - y0) / 3.6)));   // (A painted sign is on that wall: districts.ts DRAW.warehouse.)
    pugMossEdge(s, P, -hw - 0.1, hw + 0.1, y1 + 0.7, 0.14, shade(moss, 0.86), seed + k, 0.9);
    for (const u of [-1, 1]) pugTrunkAt(s, P, u * (hw - 0.3), y0, y1 + 0.1, 0.26, bark, 1);
  }
  // (Its hill keeps off the end where tanks or a stack stand.)
  const [P, hw, W] = pugSide(t, 1), end = r.extra === "tanks" ? 6.4 : 1, m = (1 - end) / -2, Q: PugWall = (u, y, d) => P(u + (r.extra === "tanks" ? -m : 0), y, d - W * 0.24);
  pugVault(s, Q, false, pugArc(0, W * 0.52, y1 + 0.12, 2 + h(5) * 1.2), -hw + (1 + end) / 2 , hw - (1 + end) / 2, y1 + 0.1, moss, shade(clad, 0.85));
}

// ---- the signs' emblems -----------------------------------------------------------------------------
// Each is a few flat pieces on a tile 1 by 1, seen from in front, that begin with a paint: 0 the main one, 1 the second and 2 the
// board's own. A piece of six numbers is a bar from one point to another with its width, and any other is a shape's corners,
// anticlockwise. An emblem has at most 13 triangles, since a hanging sign shows it twice.
const PUG_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a fir
  [[1, 0.44, 0.02, 0.56, 0.02, 0.56, 0.24, 0.44, 0.24], [0, 0.1, 0.2, 0.9, 0.2, 0.5, 0.58], [0, 0.2, 0.44, 0.8, 0.44, 0.5, 0.78], [0, 0.3, 0.66, 0.7, 0.66, 0.5, 0.99]],
  // a fern
  [[0, 0.3, 0.02, 0.62, 0.92, 0.07], [0, 0.36, 0.14, 0.86, 0.26, 0.42, 0.32], [0, 0.42, 0.36, 0.88, 0.54, 0.49, 0.54], [0, 0.5, 0.58, 0.86, 0.8, 0.57, 0.76], [1, 0.35, 0.24, 0.3, 0.38, 0.02, 0.44], [1, 0.42, 0.46, 0.37, 0.6, 0.12, 0.7], [1, 0.5, 0.68, 0.46, 0.8, 0.26, 0.92]],
  // an owl
  [[0, 0.26, 0.04, 0.74, 0.04, 0.88, 0.6, 0.8, 0.96, 0.5, 0.82, 0.2, 0.96, 0.12, 0.6], [2, 0.2, 0.64, 0.34, 0.52, 0.47, 0.64, 0.34, 0.76], [2, 0.53, 0.64, 0.66, 0.52, 0.8, 0.64, 0.66, 0.76], [1, 0.5, 0.42, 0.57, 0.56, 0.43, 0.56], [1, 0.36, 0.14, 0.64, 0.14, 0.5, 0.34]],
  // a bear
  [[0, 0.04, 0.06, 0.2, 0.06, 0.24, 0.3, 0.1, 0.62], [0, 0.6, 0.06, 0.76, 0.06, 0.8, 0.44, 0.58, 0.4], [0, 0.1, 0.32, 0.72, 0.32, 0.74, 0.74, 0.4, 0.8, 0.08, 0.64], [0, 0.66, 0.44, 0.98, 0.42, 0.9, 0.66, 0.7, 0.76], [1, 0.7, 0.72, 0.82, 0.68, 0.76, 0.84]],
  // a salmon
  [[0, 0.98, 0.52, 0.72, 0.76, 0.34, 0.66, 0.2, 0.5, 0.34, 0.36, 0.72, 0.28], [0, 0.22, 0.5, 0.02, 0.8, 0.02, 0.22], [1, 0.4, 0.68, 0.62, 0.74, 0.46, 0.9], [1, 0.44, 0.34, 0.5, 0.14, 0.64, 0.3], [2, 0.8, 0.52, 0.87, 0.52, 0.87, 0.6, 0.8, 0.6]],
  // a mushroom
  [[1, 0.38, 0.04, 0.62, 0.04, 0.58, 0.46, 0.42, 0.46], [0, 0.04, 0.42, 0.96, 0.42, 0.86, 0.72, 0.5, 0.94, 0.14, 0.72], [2, 0.24, 0.56, 0.38, 0.56, 0.36, 0.7, 0.26, 0.68], [2, 0.54, 0.62, 0.7, 0.58, 0.72, 0.72, 0.56, 0.76]],
  // an axe
  [[1, 0.2, 0.03, 0.56, 0.96, 0.11], [0, 0.44, 0.62, 0.86, 0.36, 0.98, 0.62, 0.96, 0.84, 0.56, 0.9], [0, 0.34, 0.68, 0.45, 0.63, 0.54, 0.88, 0.42, 0.92]],
  // a boot
  [[0, 0.2, 0.16, 0.94, 0.16, 0.86, 0.42, 0.2, 0.46], [0, 0.2, 0.4, 0.58, 0.4, 0.62, 0.97, 0.18, 0.97], [1, 0.18, 0.04, 0.94, 0.04, 0.94, 0.14, 0.18, 0.14], [1, 0.17, 0.82, 0.62, 0.82, 0.62, 0.92, 0.17, 0.92]],
  // a kettle
  [[0, 0.24, 0.08, 0.74, 0.08, 0.86, 0.32, 0.7, 0.62, 0.28, 0.62, 0.14, 0.32], [0, 0.78, 0.24, 0.99, 0.62, 0.88, 0.62, 0.74, 0.44], [1, 0.22, 0.62, 0.32, 0.93, 0.07], [1, 0.3, 0.9, 0.7, 0.9, 0.07], [1, 0.76, 0.62, 0.68, 0.93, 0.07]],
  // a plank canoe and its paddle
  [[1, 0.24, 0.98, 0.66, 0.14, 0.07], [1, 0.62, 0.24, 0.66, 0.02, 0.82, 0.06, 0.74, 0.26], [0, 0.22, 0.24, 0.78, 0.24, 0.98, 0.62, 0.74, 0.5, 0.26, 0.5, 0.02, 0.62]],
  // a squirrel
  [[0, 0.3, 0.06, 0.66, 0.06, 0.66, 0.44, 0.44, 0.58, 0.28, 0.4], [0, 0.18, 0.56, 0.44, 0.48, 0.52, 0.7, 0.36, 0.82], [1, 0.62, 0.1, 0.94, 0.3, 0.96, 0.74, 0.74, 0.98, 0.7, 0.6], [0, 0.4, 0.78, 0.5, 0.72, 0.5, 0.92], [1, 0.14, 0.28, 0.3, 0.28, 0.3, 0.42, 0.14, 0.42]],
  // a moon and a star
  [[0, 0.62, 0.04, 0.84, 0.1, 0.5, 0.26, 0.34, 0.14], [0, 0.34, 0.14, 0.5, 0.26, 0.4, 0.5, 0.18, 0.5], [0, 0.18, 0.5, 0.4, 0.5, 0.5, 0.74, 0.34, 0.86], [0, 0.34, 0.86, 0.5, 0.74, 0.84, 0.9, 0.62, 0.96], [1, 0.74, 0.34, 0.88, 0.54, 0.74, 0.74, 0.6, 0.54]],
];
const pugBoardOf = (v: number) => PUG_BOARDS[Math.floor(v / PUG_SIGNS) % PUG_BOARDS.length];
const pugPaints = (c: number) => c === 0xd8a448 ? [0x3a2a1e, 0x2f5a44, c] : c === 0xe8d8b0 ? [0x2f5a44, 0xb03c2c, c] : c === 0xb03c2c ? [0xf4e8d0, 0xf0c050, c] : [0xf0e2c0, 0xe0a840, c];
// An emblem on a wall, `h` m square about (u, y). Its pieces stand 4 mm from each other, the last out.
function pugEmblem(s: Batch, P: PugWall, u: number, y: number, h: number, d: number, k: number, paints: number[]) {
  PUG_EMBLEMS[k].forEach((e, n) => {
    const X = (v: number) => u + (v - 0.5) * h, Y = (v: number) => y + (v - 0.5) * h, o = d + 0.004 * n, c = paints[e[0]];
    if (e.length === 6) pugBar(s, P, X(e[1]), Y(e[2]), X(e[3]), Y(e[4]), e[5] * h, o, c, PUG_GLOW);
    else pugFace(s, P, Array.from({ length: (e.length - 1) / 2 }, (_, i) => [X(e[1 + i * 2]), Y(e[2 + i * 2]), o]), PUG_OUT, c, PUG_GLOW);
  });
}

// ---- what hangs on the fronts (tools/streetledges.ts) --------------------------------------------------
// The pieces of a pugFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type PugHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A slab sawn from a log with its bark left on, or a board of shakes under a cushion of moss: an emblem at its middle or at one
// end, and bars for its words.
const pugSlab: PugHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: PugWall = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, l = e - a, c = pugBoardOf(v), paints = pugPaints(c), mossy = Math.floor(v / 5) % 2 === 1, j = (i: number) => (hash2(v, i, 0x58, 0x707) - 0.5) * h * 0.12;
  // (Its outline, `g` m in from its edge: ragged above and below on a slab, square with a sloped top on a board.)
  const O = (g: number, d: number) => mossy ? [[a + g, y0 + g, d], [e - g, y0 + g, d], [e - g, y1 - g - h * 0.1, d], [a + g, y1 - g - h * 0.1, d]]
    : [[a + h * 0.12 + g, y0 + g + h * 0.06, d], [a + l * 0.36, y0 + g + h * 0.06 + j(1), d], [e - h * 0.2 - g, y0 + g + h * 0.04, d], [e - g, (y0 + y1) / 2 + j(2), d], [e - h * 0.1 - g, y1 - g - h * 0.04, d], [a + l * 0.6, y1 - g - h * 0.06 + j(3), d], [a + h * 0.18 + g, y1 - g, d], [a + g, (y0 + y1) / 2 + j(4), d]];
  pugFace(s, P, O(0, 0.0767), PUG_OUT, mossy ? 0x7a5236 : 0x5a3a24); pugFace(s, P, O(h * 0.09, 0.0923), PUG_OUT, c, PUG_GLOW);
  const fine = s.mark(), q = mossy ? h * 0.1 : 0, ym = (y0 + y1 - q) / 2, side = Math.floor(v / 3) % 3, k = h * 0.68, m = side === 0 || l < h * 2.4 ? (a + e) / 2 : side === 1 ? a + h * 0.62 : e - h * 0.62;
  pugFace(s, P, [[a + h * 0.14, y1 - q, 0], [a + h * 0.14, y1 - q, 0.0767], [e - h * 0.14, y1 - q, 0.0767], [e - h * 0.14, y1 - q, 0]], [0, 1, 0], 0x6c4a30);
  if (mossy) {   // (the moss lies along its top and hangs over it)
    const g = pugMoss(), n = 3; for (let i = 0; i < n; i++) { const u0 = a - 0.04 + i * (l + 0.08) / n, u1 = u0 + (l + 0.08) / n, t = y1 - h * 0.02 - Math.abs(j(i)); pugFace(s, P, [[u0, y1 - h * 0.17, 0.12], [(u0 + u1) / 2, y1 - h * (0.24 + Math.abs(j(i + 4))), 0.12], [u1, y1 - h * 0.17, 0.12], [u1 - l * 0.03, t, 0.12], [u0 + l * 0.03, t, 0.12]], PUG_OUT, shade(g, 0.9 + i * 0.1)); }
  }
  pugEmblem(s, P, m, ym, k, 0.1093, v % PUG_SIGNS, paints);
  const words = m === (a + e) / 2 ? [[a + h * 0.3, m - h * 0.46], [m + h * 0.46, e - h * 0.3]] : side === 1 ? [[m + h * 0.5, e - h * 0.34]] : [[a + h * 0.34, m - h * 0.5]];
  for (const [p, r] of words) if (r - p > 0.25) { pugRect(s, P, p, r, ym - h * 0.02, ym + h * 0.15, 0.1013, paints[0], PUG_GLOW); const t = (r - p) * 0.62; pugRect(s, P, (p + r - t) / 2, (p + r + t) / 2, ym - h * 0.22, ym - h * 0.12, 0.1013, paints[1], PUG_GLOW); }
  s.fineFrom(fine);
};
// A slice of a log, a leaf or a cone that hangs over the pavement from a bent branch, its emblem on both sides. Each outline
// runs round from its foot, by the sign's height, and goes with the emblem's middle and size.
const PUG_HANGERS: readonly { at: readonly (readonly [number, number])[]; y: number; k: number; c: number }[] = [
  { at: [[-0.2, 0.02], [0.26, 0], [0.5, 0.32], [0.46, 0.76], [0.16, 1], [-0.28, 0.96], [-0.49, 0.6], [-0.46, 0.22]], y: 0.49, k: 0.62, c: 0x5a3a24 },
  { at: [[0.02, 0], [0.34, 0.22], [0.48, 0.54], [0.34, 0.84], [0, 1], [-0.34, 0.84], [-0.48, 0.54], [-0.34, 0.22]], y: 0.54, k: 0.58, c: 0x2f5a44 },
  { at: [[-0.16, 0], [0.16, 0], [0.42, 0.26], [0.46, 0.6], [0.24, 0.9], [0, 1], [-0.24, 0.9], [-0.46, 0.6]], y: 0.48, k: 0.58, c: 0x7a5236 },
];
const pugHanger: PugHung = (s, w, a, _e, y0, y1, o, v) => {
  const x = w / 2 - a + 0.0173, h = y1 - y0, c = pugBoardOf(v), paints = pugPaints(c), zm = -o - 0.2 - h * 0.5, H = PUG_HANGERS[Math.floor(v / 5) % 3], t = 0.045, side = (k: number): PugWall => (u, q, d) => [x + k * (t + d), q, zm - k * u];
  for (const k of [-1, 1]) pugFace(s, side(k), H.at.map(([p, q]) => [p * h, y0 + q * h, 0]), PUG_OUT, H.c);
  const fine = s.mark();
  for (const k of [-1, 1]) { pugFace(s, side(k), H.at.filter((_, i) => i % 4 !== 3).map(([p, q]) => [p * h * 0.86, y0 + (H.y + (q - H.y) * 0.86) * h, 0.012]), PUG_OUT, c, PUG_GLOW); pugEmblem(s, side(k), 0, y0 + H.y * h, h * H.k, 0.024, v % PUG_SIGNS, paints); }
  // The branch: out from the wall in two pieces, the second bent up, seen from both sides.
  const tip = zm - h * 0.42; for (const k of [-1, 1]) { const Q: PugWall = (u, q, d) => [x + k * (0.03 + d), q, -o - (k > 0 ? u : -u)], f = k; pugBar(s, Q, 0, y1 - 0.12, f * (-o - zm), y1 + 0.13, 0.1, 0, PUG_BARK); pugBar(s, Q, f * (-o - zm), y1 + 0.13, f * (-o - tip), y1 + 0.26, 0.07, 0.004, PUG_BARK); pugBar(s, Q, f * (-o - zm), y1 - 0.05, f * (-o - zm - 0.001), y1 + 0.13, 0.05, 0.008, PUG_IRON); }
  s.fineFrom(fine);
};
// A lantern on a bent twig by a door.
const pugTwigLamp: PugHung = (s, w, a, _e, y0, _y1, o) => {
  const x = w / 2 - a, z = -o - 0.3, fine = s.mark(), P: PugWall = (u, y, d) => [x - u, y, -o - d], T = [[y0 - 0.34, -o], [y0 + 0.1, -o - 0.1], [y0 + 0.42, -o - 0.2], [y0 + 0.44, z - 0.06]];
  pugFace(s, P, [[-0.07, y0 - 0.42, 0.012], [0.08, y0 - 0.36, 0.012], [0.06, y0 + 0.2, 0.012], [-0.05, y0 + 0.26, 0.012]], PUG_OUT, 0x5a3a24);
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const [p, q] = T[i], [g, f] = T[i + 1], r = 0.03; pugQuad(s, [x + k * r, p, q - 0.03], [x + k * r, g, f - 0.03], [x + k * r * 0.8, g + 0.03, f + 0.03], [x + k * r * 0.8, p + 0.03, q + 0.03], PUG_BARK, [k, 0.1, 0]); }
  pugLit(s, PUG_WARM, () => s.tubeSeg(x, y0 + 0.02, z, 0.17, 0.34, 0xffe2a0, 5));
  pugTip(s, x, y0 + 0.28, z, 0.25, 0.2, shade(pugMoss(), 0.75), 5);
  s.fineFrom(fine);
};
const PUG_HUNG: readonly (PugHung | null)[] = [null, pugSlab, pugHanger, pugTwigLamp];


export const PUG_DRESS: CityDress = {
  draws: {
    // (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
    pugFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); PUG_HUNG[k]?.(s, w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); } },
    pugFir(r, g, s, rnd) {
      const w = r.w as number, o = (r.o as number | undefined) ?? 0;
      if (r.pit) g.boxTop(0, CURB_H + 0.0125, 0, 1.4, 0.025, 1.4, 0x5a4a38);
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
    // A picture of the painted sheet, `w` m wide on a wall or a shut door.
    pugArt(r, _g, s) { pugMural(s, r.f as number, 0, r.y as number, 0, r.w as number); },
    // The feet of the Great Gate, which is a landmark (marks).
    pugFeet() { for (const x of [-8.4, 8.4]) pavementObstacle(x, 0, 0.75); },
    // A great carving's place past the end of a street. It is a landmark (marks).
    pugGreat() {},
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
    lotBuilding(r, _g, s, _rnd, t) {
      if (r.use === "works") pugWorks(s, r, t);
    },
    dock(r, _g, s, _rnd, t) { pugDockTrim(s, r, t); },
    warehouse(r, _g, s, _rnd, t) { pugWarehouse(s, r, t); },
  },
  // Its streetlight is a log with a braced arm and an iron lantern.
  lamp(s, x, z, hx, hz) {
    const L = Math.hypot(hx - x, hz - z), rot = Math.atan2(-(hz - z), hx - x);
    pugPut(s, `lamp${L.toFixed(2)}`, (b) => {
      b.tubeSeg(0, 3.85, 0, 0.17, 7.7, PUG_BARK, 3);
      b.tubeSeg(L / 2 - 0.7, 7.42, 0, 0.11, L + 1.6, PUG_BARK, 3, 0, Math.PI / 2);
      pugLit(b, PUG_WARM, () => b.tubeSeg(L, 6.95, 0, 0.42, 0.62, 0xffe2a0, 4, 0, 0, 0.7854)); pugTip(b, L, 7.4, 0, 0.6, 0.35, PUG_IRON, 4);
    }, x, CURB_H, z, rot);
  },
  markReach: 620,
  marks: (plan) => [
    ...(plan.contents?.outskirts ?? []).filter((r) => r.k === "pugGreat").map((r) => ({ name: `great ${["bear", "owl", "salmon"][r.kind as number]}`, at: r.at!, draw: (b: Batch) => pugGreat(b, r.kind as number, false), lights: (b: Batch) => pugGreat(b, r.kind as number, true) })),
    { name: "great gate", at: [427, -145, 0], draw: pugGreatGate, lights(b) { pugTown(b, true); for (const x of [-8.4, 8.4]) for (const z of [-0.8, 0.8]) b.box(x, 6, z, 1.1, 1.5, 0.7, PUG_AMBER); } },
    { name: "fire lookout", at: [460, -75, 0], draw: pugLookout, lights(b) { b.box(0, 27.3, 0, 7.1, 1.9, 7.1, 0xffdf98); b.ico(0, 33.6, 0, 0.6, 0xff5030); } },
    ...PUG_BURNERS.map(([x, z]) => ({ name: "burner", at: [x, z, 0] as PugP, draw: pugBurner, lights(b: Batch) { b.ico(0, 17.2, 0, 2.6, 0xff7a20, 0.8); b.ico(0, 17, 0, 1.8, 0xffd060); for (let i = 0; i < 3; i++) b.box(Math.sin(i * 2.1) * 3.4, 3 + i * 3.7, Math.cos(i * 2.1) * 3.4, 0.8, 1.4, 0.8, 0xff8a30); } })),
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
  smoke: () => PUG_BURNERS.map(([x, z]) => ({ x, y: 19.2, z, size: 1.1, c: 0xb8bcc4 })),
  // Three ridges of fir tops, each paler than the one in front, with the mist lying between them, and the
  // lights of cabins on the nearest.
  backdrop(b, B) {
    B.fog();
    // Two giant firs, 130 m tall and lit after dark, stand over the hills to the east and the west.
    for (const deg of [183, 3]) {
      const p = new Batch(), a = deg * Math.PI / 180, [x, z] = B.at(a, B.R + 40);
      pugFirModel(24, 5.5, 0x4ba46a, B.snow, 2, 3)(p);
      const m = p.take(); pugFirShade(m);
      for (let q = 0; q < m.count * 3; q++) m.pos[q] *= 5.2;
      p.stamp(m, x, 12, z, Math.PI / 2 - a, 0xffffff, false);
      B.glow.stamp(p.take((i) => m.aux![i * 9 + 2] === PUG_GLOW && m.col[i * 9] > m.col[i * 9 + 1]), 0, 0, 0, 0);
      for (let j = 0; j < m.count * 3; j += 3) { const l = (m.col[j] + m.col[j + 1] + m.col[j + 2]) * 0.12; for (let e = j; e < j + 3; e++) m.col[e] = (m.col[e] * 0.64 + l) * (0.8 + 0.2 * m.nrm[j + 1] + 0.12 * m.nrm[j]); }
      b.stamp(m, x, 12, z, Math.PI / 2 - a);
    }
    for (let i = 0; i < 110; i++) {
      const a = B.rnd() * 6.283, y = 5 + B.rnd() * 24, c = i % 4 ? 0xffc040 : 0xff8040, [x0, z0] = B.at(a, B.R - 30), [x1, z1] = B.at(a + 0.009, B.R - 30), q = [-x0, 0, -z0] as PugP;
      for (const g of [b, B.glow]) pugQuad(g, [x0, y, z0], [x1, y, z1], [x1, y + 7, z1], [x0, y + 7, z0], c, q);
    }
    for (const [d, n, base, h0, h1, c, k] of [[260, 130, 96, 26, 60, 0x9cc4bc, 0.5], [120, 150, 54, 26, 50, 0x5f9c86, 0.36], [-20, 170, 16, 26, 46, 0x2f7656, 0.16]]) {
      const W = B.snow && B.haze(0xb0cce0, k), col = W || B.haze(c, k), w = 2 * Math.PI * (B.R + d) / n, hill = (a: number) => base * (0.75 + 0.45 * Math.sin(a * 3 + d) * Math.sin(a * 2 + d * 0.3));
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, e = (i + 1) / n * 6.283, [x0, z0] = B.at(a, B.R + d), [x1, z1] = B.at(e, B.R + d), f: PugP = [-x0, 0, -z0];
        pugQuad(b, [x0, -4, z0], [x1, -4, z1], [x1, hill(e), z1], [x0, hill(a), z0], col, f);
        const m = a + B.rnd() * 0.02, h = h0 + (h1 - h0) * B.rnd(), q = w * (0.55 + B.rnd() * 0.4), [tx, tz] = B.at(m, B.R + d - 6), ux = -Math.sin(m) * q, uz = Math.cos(m) * q, y = hill(m) - 6, hue = B.haze(shade(c, 0.9 + B.rnd() * 0.2), k);
        b.tri(tx - ux, y, tz - uz, tx + ux, y, tz + uz, tx, y + h * 0.7, tz, hue, f); b.tri(tx - ux * 0.65, y + h * 0.4, tz - uz * 0.65, tx + ux * 0.65, y + h * 0.4, tz + uz * 0.65, tx, y + h, tz, W || hue, f);
      }
    }
  },
};
// Picture f over a gateway's beam, to be read from either end of the street.
function pugSignAcross(b: Batch, f: number) {
  const w = 3.7, h = w * PUG_TALL, y = 7.95 + h / 2;
  b.box(0, y, 0, 0.24, h + 0.35, w + 0.35, PUG_LOG2);
  for (const k of [-1, 1]) pugPic(b, f, [k * 0.16, y - h / 2, k * w / 2], [k * 0.16, y - h / 2, -k * w / 2], [k * 0.16, y + h / 2, -k * w / 2], [k * 0.16, y + h / 2, k * w / 2]);
}
