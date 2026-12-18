// Puget Point's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// puget-point-look.ts, its backdrop, its movers and its smoke. Every top-level name starts with "pug",
// "PUG" or "Pug", since the build joins all modules in one scope.
//
// The town is a forest that people built among: giant firs, log gateways, tree houses and rope bridges,
// and chainsaw carvings of bears, salmon and owls. The carvings are single animals on a stump or a beam.
// The town has no totem poles, no stacked or painted figures and no other Native designs.
import type { CityDress } from "../citydress.ts";
import type { MoverPose } from "../citymovers.ts";
import { moverBeam, MoverPath } from "../citymovers.ts";
import { BARE } from "../climate.ts";
import type { Trim } from "../contents.ts";
import { BAY } from "../facade.ts";
import { cityString } from "../citystrings.ts";
import { PK } from "../cityprobes.ts";
import { shade } from "../colour.ts";
import { DC, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { Batch, BATCH } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { NEON_CHASE } from "../signallamps.ts";

const PUG_BARK = 0x8a5a38, PUG_LOG = 0xc08848, PUG_LOG2 = 0xa87038, PUG_CUT = 0xf0cc90, PUG_MOSS = 0x6f9a50, PUG_IRON = 0x3a3f40;
const PUG_AMBER = 0xffb23c, PUG_CORAL = 0xf0704c, PUG_SILVER = 0xf4e8d4;
const PUG_GLOW = -6, PUG_WARM = -2, PUG_GAS = -5;   // (the solid batch's tags: facade.ts)

// Each shape is drawn once and then stamped, which costs a chunk's build a copy and no matrix a piece.
// `key` names it, with everything that changes it. `fix` may move or recolour its vertices.
const pugModels = new Map<string, BatchModel>();
function pugPut(s: Batch, key: string, draw: (b: Batch) => void, x: number, y: number, z: number, rot = 0, fix?: (m: BatchModel) => void) {
  if (BATCH.dry) return;
  let m = pugModels.get(key);
  if (!m) { const b = new Batch(); draw(b); m = b.take(); fix?.(m); pugModels.set(key, m); }
  s.stamp(m, x, y, z, rot);
}
function pugLit(b: Batch, tag: number, draw: () => void) { b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, -1); }
// A flat shape seen from both sides: its corners in order, on the plane z = `z` (or x = `z` with `side`).
function pugFlat(b: Batch, c: number, z: number, pts: number[], side = false, tagged = false) {
  for (const k of [-1, 1]) for (let i = 2; i + 3 < pts.length; i += 2) {
    const P = (j: number) => side ? [z + k * 0.02, pts[j + 1], pts[j]] as const : [pts[j], pts[j + 1], z + k * 0.02] as const;
    b.tri(...P(0), ...P(i), ...P(i + 2), c, side ? [k, 0, 0] : [0, 0, k], tagged);
  }
}

// ---- the firs -----------------------------------------------------------------------------------
// A big fir's crown is four tiers of drooping boughs round a bare trunk. The boughs' tips are bright and
// their roots dark, so it reads as a tree and no black cone on the wall. `lit` sets its lowest tier
// glowing after dark, as a lantern under it would.
function pugFirModel(h: number, w: number, c: number, snow: boolean, carries: number, foot: number) {
  return (b: Batch) => {
    b.tubeSeg(0, (foot + 1.5) / 2, 0, 0.42, foot + 1.5, PUG_BARK, 5);
    const tiers = 4, H = h - foot;
    for (let k = 0; k < tiers; k++) {
      const y = foot + H * k * 0.215, r = w * (1 - k * 0.2), top = y + H * (k === tiers - 1 ? 0.355 : 0.36), n = 8, t0 = k * 1.3, col = shade(c, 0.94 + k * 0.1);
      if (k === 0 && carries) b.aux.set(0, 0, PUG_GLOW);
      for (let i = 0; i < n; i++) {
        const P = (j: number) => { const a = t0 + (j / n) * Math.PI * 2, out = j % 2 ? r * 0.66 : r; return [Math.cos(a) * out, y + (j % 2 ? H * 0.035 : 0), Math.sin(a) * out] as const; };
        const p = P(i), q = P(i + 1), m = [p[0] + q[0], 0, p[2] + q[2]] as const;
        b.tri(0, top, 0, ...p, ...q, snow && k ? 0xe8f0f4 : col, [m[0], r, m[2]], true);
        if (k < 2) b.tri(0, y + H * 0.1, 0, ...p, ...q, shade(c, 0.6), [0, -1, 0], true);   // (the tiers below hide the rest)
      }
      b.aux.set(0, 0, -1);
    }
    if (carries === 1) pugLantern(b, 0, 5.3, -0.75, 1);
    if (carries === 2) pugLit(b, PUG_GLOW, () => {   // a spiral of lights
      for (let i = 0; i < 15; i++) {
        const u = i / 15, a = u * 14, y = foot + 0.8 + u * H * 0.86, r = w * (1 - u * 0.93) * 0.86;
        b.cone(Math.cos(a) * r, y, Math.sin(a) * r, 0.3, 0.66, [PUG_AMBER, 0xfff0b0, PUG_CORAL][i % 3], 3);
      }
    });
    if (carries === 3) pugTreeHouse(b, foot - 3.4);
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
  const snow = BARE.includes(CS.trees.greens[0]), c = [0x3f9460, 0x4ba46a, 0x64b474][g % 3];
  pugPut(s, `fir${h},${w},${g % 3},${snow},${carries},${foot}`, pugFirModel(h, w, c, snow, carries, foot), x, y, z, rot, pugFirShade);
}
// A hanging iron lantern, `k` its size, its glass glowing after dark; its top at y + 0.75 k.
function pugLantern(b: Batch, x: number, y: number, z: number, k: number) {
  pugLit(b, PUG_GLOW, () => b.box(x, y, z, 0.62 * k, 0.8 * k, 0.62 * k, PUG_AMBER));
  b.cone(x, y + 0.58 * k, z, 0.62 * k, 0.4 * k, PUG_IRON, 4, 0, Math.PI / 4);
}
// A cabin round a trunk on its deck at `y`, lit all round after dark, under a moss roof.
function pugTreeHouse(b: Batch, y: number) {
  b.cyl(0, y - 0.15, 0, 2.1, 0.3, PUG_LOG2, 8);
  b.box(0, y + 1.1, 0, 2.5, 2.2, 2.5, PUG_LOG);
  pugLit(b, PUG_WARM, () => { b.box(0, y + 1.25, 0, 2.6, 0.95, 1.3, 0xffe2a0); b.box(0, y + 1.25, 0, 1.3, 0.95, 2.6, 0xffe2a0); });
  b.cone(0, y + 2.95, 0, 2.5, 1.5, PUG_MOSS, 4, 0, Math.PI / 4);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.boxR(Math.cos(a) * 1.15, y - 0.85, Math.sin(a) * 1.15, 1.7, 0.16, 0.16, PUG_BARK, 0, -a, 0.72); }
}

// ---- the carvings -------------------------------------------------------------------------------
// Each faces local -z, its feet at y = 0. A bear is 2.4 m tall at k = 1.
function pugBear(b: Batch, c = 0x9a5a2c, hold = 0) {
  const lo = shade(c, 1.5);
  b.ico(0, 0.95, 0, 0.72, c, 1.35, 0.4); b.ico(0, 0.92, -0.26, 0.52, lo, 1.3, 1.1);
  b.ico(0, 2.02, -0.08, 0.47, c, 0.95, 0.7); b.box(0, 1.93, -0.5, 0.34, 0.28, 0.36, lo); b.box(0, 2.02, -0.68, 0.18, 0.12, 0.06, 0x2a1a10);
  for (const x of [-0.34, 0.34]) { b.cone(x, 2.46, 0, 0.2, 0.28, c, 3); b.box(x * 1.25, 0.2, -0.3, 0.42, 0.4, 0.8, c); }
  b.boxR(-0.72, 1.35, -0.3, 0.3, 0.85, 0.3, c, -0.8, 0, 0.2);
  b.boxR(0.74, hold ? 1.75 : 1.35, hold ? -0.25 : -0.3, 0.3, 0.95, 0.3, c, hold ? 0.35 : -0.8, 0, hold ? -0.35 : -0.2);
}
// A salmon leaping along +x, `L` m long, bowed over its middle, its foot of the bow at y = 0.
const PUG_FISH: [number, number][] = [[0.16, 0], [0.62, 0.22], [1, 0.52], [0.78, 0.82], [0, 1]];
function pugFish(b: Batch) {
  const n0 = b.mark();
  b.pod("pugFish", PUG_FISH, -0.5, 0, 0, 1, 0.15, 0.085, 0xffffff, 6);
  b.recolorFrom(n0, (_x, y) => (y > 0.25 ? PUG_CORAL : y > -0.35 ? 0xff9a78 : PUG_SILVER));
  pugFlat(b, 0xd8503a, 0, [-0.46, 0, -0.68, 0.2, -0.6, 0, -0.68, -0.2]);
  pugFlat(b, 0xd8503a, 0, [-0.08, 0.13, 0.02, 0.26, 0.14, 0.12]); pugFlat(b, 0xd8503a, 0, [0.02, -0.12, -0.06, -0.24, 0.12, -0.13]);
  for (const z of [-0.055, 0.055]) b.box(0.37, 0.035, z, 0.035, 0.035, 0.02, 0x201410);
}
function pugSalmon(s: Batch, x: number, y: number, z: number, L: number, rot: number, glow = false, bow = 0.55) {
  pugPut(s, `fish${L},${glow},${bow}`, (b) => { if (glow) b.aux.set(0, 0, PUG_GLOW); pugFish(b); b.aux.set(0, 0, -1); }, x, y, z, rot, (m) => {
    for (let i = 0; i < m.count * 3; i += 3) { const u = m.pos[i]; m.pos[i + 1] += bow * (0.3 - u * u) + u * 0.12; for (let j = 0; j < 3; j++) m.pos[i + j] *= L; }
    if (glow) for (let i = 0; i < m.count * 3; i += 3) m.aux![i + 2] = PUG_GLOW;
  });
}
// An owl with eyes that glow after dark, 1.5 m tall.
function pugOwl(b: Batch) {
  b.ico(0, 0.72, 0, 0.56, 0x9c7048, 1.3, 0.5); b.ico(0, 0.6, -0.2, 0.4, 0xe8cc9c, 1.25, 1.2);
  for (const k of [-1, 1]) {
    b.cone(k * 0.32, 1.5, 0, 0.17, 0.4, 0x7a5434, 4); b.boxR(k * 0.56, 0.68, 0.06, 0.16, 0.95, 0.6, 0x7a5434, 0, 0, k * 0.12);
    pugLit(b, PUG_GLOW, () => b.cyl(k * 0.23, 1.12, -0.47, 0.2, 0.08, 0xffd23c, 6, Math.PI / 2)); b.box(k * 0.23, 1.12, -0.54, 0.12, 0.14, 0.04, 0x201810);
  }
  b.cone(0, 0.94, -0.56, 0.1, 0.24, 0xe89a30, 4, Math.PI);
}
function pugMushroom(b: Batch, x: number, z: number, h: number, c: number) {
  b.cyl(x, h * 0.4, z, h * 0.16, h * 0.8, 0xf4e6cc, 5); b.cone(x, h * 0.9, z, h * 0.52, h * 0.5, c, 7);
}
function pugStump(b: Batch, r: number, h: number) { b.tubeSeg(0, h / 2, 0, r, h, PUG_BARK, 7); b.cyl(0, h - 0.03, 0, r * 0.94, 0.1, PUG_CUT, 7); }
// The carving `kind` at height y: 0 a bear, 1 a bear with a lantern up, 2 a salmon, 3 an owl.
function pugCarved(s: Batch, kind: number, k: number, x: number, y: number, z: number, rot: number) {
  if (kind === 2) { pugSalmon(s, x, y + 0.2, z, 2.3 * k, rot); return; }
  pugPut(s, `carve${kind},${k}`, (b) => {
    if (kind === 3) pugOwl(b); else { pugBear(b, [0x9a5a2c, 0xb06c34][kind], kind); if (kind) pugLantern(b, 1.0, 2.3, -0.55, 0.9); }
    b.scaleFrom(0, k, 0, 0, 0);
  }, x, y, z, rot);
}

// A round saw's blade of radius r, its axis along z. Without `back` it shows only to local -z.
function pugBlade(b: Batch, r: number, tagged = false, back = true) {
  for (const k of back ? [-1, 1] : [-1]) for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, d = (i + 1) / 12 * Math.PI * 2, e = a + 0.1;
    b.tri(0, 0, k * 0.07, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, k * 0.05, Math.cos(d) * r * 0.8, Math.sin(d) * r * 0.8, k * 0.05, i % 2 ? 0xe4eaec : 0xc4ccd0, [0, 0, k], tagged);
    b.tri(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, k * 0.05, Math.cos(d) * r * 0.8, Math.sin(d) * r * 0.8, k * 0.05, Math.cos(e) * r, Math.sin(e) * r, k * 0.05, 0xf4f6f6, [0, 0, k], tagged);
  }
  b.cyl(0, 0, 0, r * 0.22, 0.3, 0xd04a30, 6, Math.PI / 2);
}
// One of the painted signs (panel-port-puget-point.ts), w by h m on a board, facing local -z: 0 the
// town's name, 1 a salmon, 2 a bear, 3 a saw.
function pugSign(b: Batch, f: number, x: number, y: number, z: number, w: number, h: number, both = false) {
  const t = panelTile("port-puget-point", "lit", f);
  b.box(x, y, z, w + 0.3, h + 0.3, 0.2, PUG_LOG2);
  b.quad([x + w / 2, y - h / 2, z - 0.13], [x - w / 2, y - h / 2, z - 0.13], [x - w / 2, y + h / 2, z - 0.13], [x + w / 2, y + h / 2, z - 0.13], 0xffffff, t);
  if (both) b.quad([x - w / 2, y - h / 2, z + 0.13], [x + w / 2, y - h / 2, z + 0.13], [x + w / 2, y + h / 2, z + 0.13], [x - w / 2, y + h / 2, z + 0.13], 0xffffff, t);
}

// ---- the landmarks and the movers ---------------------------------------------------------------
const PUG_BURNERS: [x: number, z: number, k: number][] = [[-218, -136, 1], [694, -204, 0.85]];
const PUG_EAGLES: [x: number, z: number, r: number, y: number][] = [[27, -248, 24, 40], [427, -110, 30, 30], [502, -32, 22, 38], [645, -131, 34, 27], [-411, 600, 26, 24], [100, 660, 30, 25], [-218, -136, 28, 36], [430, 40, 26, 21]];
const pugLoop = new MoverPath([[427, 130], [430, -160], [640, -150], [670, -420], [520, -560], [200, -420], [27, -230], [-200, -130], [-390, 300], [-411, 640], [-100, 670], [200, 660], [380, 420]], true);
const pugHeliTo: MoverPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, show: true };
// (It looks 18 m ahead along its way, which rounds the corners.)
function pugHeliAt(t: number, p: MoverPose) {
  const s = t * 13; pugLoop.at(s, p); pugLoop.at(s + 36, pugHeliTo);
  const x = (p.x + pugHeliTo.x) / 2, z = (p.z + pugHeliTo.z) / 2; p.yaw = Math.atan2(-(pugHeliTo.z - p.z), pugHeliTo.x - p.x);
  p.x = x; p.z = z; p.y = 33 + Math.sin(t * 0.5) * 1.5; p.pitch = -0.07;
}
function pugLongLog(b: Batch, len: number, r: number) { b.cyl(0, 0, 0, r, len, PUG_LOG2, 7, 0, Math.PI / 2); for (const k of [-1, 1]) b.cyl(k * (len / 2 + 0.02), 0, 0, r * 0.95, 0.06, PUG_CUT, 7, 0, Math.PI / 2); }
function pugHeli(b: Batch) {
  b.ico(0.6, 0.5, 0, 1.6, 0xe85030, 0.85); b.boxR(1.55, 0.75, 0, 1.0, 1.0, 1.7, 0xbfe4ee, 0, 0, -0.3); b.box(-3.2, 1.0, 0, 5.2, 0.5, 0.5, 0xe85030);
  b.box(-5.6, 1.7, 0, 0.9, 1.8, 0.16, 0xf2d048); b.box(0, 1.9, 0, 0.5, 0.7, 0.5, 0x3a3f40);
  for (const z of [-1.1, 1.1]) b.box(0.4, -1.25, z, 3.8, 0.14, 0.14, 0x3a3f40);
  b.box(0.2, -5.4, 0, 0.14, 8.6, 0.14, 0x303434); b.aux.set(0, 0, -6); b.box(-5.9, 2.6, 0, 0.5, 0.5, 0.5, 0xff4030); b.box(1.9, -0.6, 0, 0.6, 0.4, 0.6, 0xfff0c0); b.aux.set(0, 0, -1);
  const n0 = b.mark(); pugLongLog(b, 9, 0.75); b.liftFrom(n0, -10);
}
function pugEagle(b: Batch) {
  b.ico(0, 0, 0, 0.42, 0x5a3c28, 0.8); b.box(0.1, 0, 0, 1.5, 0.4, 0.4, 0x5a3c28); b.ico(0.95, 0.08, 0, 0.3, 0xffffff); b.box(1.3, 0.02, 0, 0.3, 0.14, 0.14, 0xffc030);
  for (const f of [1, -1]) {
    b.tri(-0.7, 0, 0, -1.6, 0.02, 0.5, -1.6, 0.02, -0.5, 0xffffff, [0, f, 0]);
    for (const k of [-1, 1]) { b.tri(0.45, 0.1, k * 0.2, -0.55, 0.1, k * 0.2, 0.3, 0.75, k * 1.9, 0x6a4630, [0, f, 0]); b.tri(-0.55, 0.1, k * 0.2, 0.3, 0.75, k * 1.9, -0.5, 0.7, k * 1.9, 0x5a3c28, [0, f, 0]); b.tri(0.3, 0.75, k * 1.9, -0.5, 0.7, k * 1.9, -0.4, 0.5, k * 3.3, 0x46301f, [0, f, 0]); }
  }
}
// The town's name over the Great Gate, read from either side: its letters on the beam, or their lights.
function pugTown(b: Batch, light: boolean) {
  const k = 0.55, word = "PUGET POINT";
  for (const f of [-1, 1]) {
    let u = -(word.length * 2.9 * k) / 2;
    for (const ch of word) {
      for (const [x0, y0, x1, y1] of NEON_FONT[ch] ?? []) {
        const L = Math.hypot(x1 - x0, y1 - y0) * k + 0.35;
        b.boxR(f * (u + (x0 + x1) / 2 * k), 17.3 + (y0 + y1) / 2 * k, f * (light ? 1.12 : 1.06), L, 0.35, 0.1, light ? 0xffd88a : 0xfff0c8, 0, 0, f * Math.atan2(y1 - y0, x1 - x0));
      }
      u += 2.9 * k;
    }
  }
}
function pugGreatGate(b: Batch) {
  for (const x of [-8.4, 8.4]) {
    b.cyl(x, 9.5, 0, 0.45, 19, PUG_LOG2, 8); b.cyl(x, 0.5, 0, 0.6, 1, 0x9a968c, 8); b.boxR(x - Math.sign(x) * 1.3, 14, 0, 0.45, 4.6, 0.45, PUG_LOG, 0, 0, Math.sign(x) * 0.62);
    for (const z of [-0.75, 0.75]) { b.box(x, 6, z, 0.95, 1.35, 0.6, 0xf0b050); b.cone(x, 7, z, 0.8, 0.6, PUG_IRON, 4, 0, Math.PI / 4); }
  }
  b.cyl(0, 16.2, 0, 0.65, 25, PUG_LOG, 8, 0, Math.PI / 2); b.box(0, 18.4, 0, 19.2, 3, 2, 0x2f6a4c);
  for (const k of [-1, 1]) b.cyl(k * 12.55, 16.2, 0, 0.6, 0.12, PUG_CUT, 8, 0, Math.PI / 2);
  b.prism(0, 21.6, 0, 21.5, 3.4, 5, PUG_MOSS); pugTown(b, false);
  pugSalmon(b, 0, 23.6, 0, 8, 0);
  pugPut(b, "bear2.1", (q) => { pugBear(q); q.scaleFrom(0, 2.1, 0, 0, 0); }, 11.4, 16.8, 0, 0); pugPut(b, "bear2.1", () => {}, -11.4, 16.8, 0, Math.PI);
}
function pugLegs(b: Batch, h: number, w0: number, w1: number, c: number) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxR(x * (w0 + w1) / 2, h / 2, z * (w0 + w1) / 2, 0.6, h * 1.01, 0.6, c, -z * (w0 - w1) / h, 0, x * (w0 - w1) / h);
  for (let k = 0; k < 3; k++) { const y = h * (k + 0.5) / 3, w = w0 + (w1 - w0) * (k + 0.5) / 3, a = Math.atan2(h / 3, 2 * w); for (const f of [-1, 1]) { b.boxR(0, y, f * w, Math.hypot(2 * w, h / 3), 0.35, 0.3, PUG_LOG, 0, 0, a * (k % 2 ? 1 : -1)); b.boxR(f * w, y, 0, 0.3, 0.35, Math.hypot(2 * w, h / 3), PUG_LOG, a * (k % 2 ? 1 : -1), 0, 0); } }
}
function pugLookout(b: Batch) {
  pugLegs(b, 25, 4, 2.8, PUG_LOG2); b.box(0, 25, 0, 9.4, 0.4, 9.4, PUG_LOG2);
  for (const k of [-1, 1]) { b.box(0, 26.1, k * 4.6, 9.4, 0.18, 0.18, PUG_CUT); b.box(k * 4.6, 26.1, 0, 0.18, 0.18, 9.4, PUG_CUT); }
  b.box(0, 25.8, 0, 7, 1.2, 7, 0xc85038); b.box(0, 27.3, 0, 6.9, 1.9, 6.9, 0xcfe8ea); b.cone(0, 30.2, 0, 6.6, 4, PUG_MOSS, 4, 0, Math.PI / 4); b.cyl(0, 32.6, 0, 0.12, 2.2, PUG_IRON, 4);
  for (const x of [-3.5, -1.2, 1.2, 3.5]) for (const k of [-1, 1]) { b.box(x, 27.3, k * 3.5, 0.25, 2, 0.25, 0xc85038); b.box(k * 3.5, 27.3, x, 0.25, 2, 0.25, 0xc85038); }
}
function pugSolomon(b: Batch) {
  b.cone(0, 3, 0, 2.6, 6, PUG_BARK, 8); b.cyl(0, 7, 0, 1.3, 14, PUG_BARK, 8);
  for (let i = 0; i < 18; i++) { const a = i * 0.5; b.boxR(Math.cos(a) * 2.3, 0.8 + i * 0.47, Math.sin(a) * 2.3, 2, 0.2, 0.8, PUG_CUT, 0, -a, 0); }
  b.cyl(0, 9, 0, 4.4, 0.4, PUG_LOG2, 10); b.box(0, 10.3, 0, 5, 2.6, 5, PUG_LOG); b.cone(0, 12.6, 0, 4.7, 2.4, 0xc85038, 4, 0, Math.PI / 4);
  const n0 = b.mark(), q = new Batch(); pugFirModel(46, 8, 0x3f9460, false, 0, 13)(q);
  const m = q.take(); pugFirShade(m); b.stamp(m, 0, 0, 0, 0); void n0;
  pugPut(b, "owl2.4", (o) => { pugOwl(o); o.scaleFrom(0, 2.4, 0, 0, 0); }, 0, 49, 0, 0);
}
function pugSpar(b: Batch) {
  b.cyl(0, 18, 0, 0.6, 36, PUG_LOG2, 8); b.cyl(0, 36.1, 0, 0.8, 0.4, PUG_IRON, 8);
  for (const [x, z] of [[26, 4], [-18, 16], [-14, -20], [10, -24]]) { const L = Math.hypot(x, 35, z); b.boxR(x / 2, 17.5, z / 2, L, 0.16, 0.16, 0x3a4040, 0, Math.atan2(-z, x), -Math.atan2(35, Math.hypot(x, z))); }
  b.boxR(0, 26, 0, 12, 0.5, 0.5, PUG_LOG, 0, 0.5, 0.5);
}
// A sawmill's burner, a rusty cone under a wire dome, 26 m tall at k = 1.
function pugBurner(b: Batch, k: number) {
  const P: [number, number][] = [[1, 0], [0.82, 0.3], [0.64, 0.6], [0.46, 0.9], [0.44, 0.94]];
  for (let i = 0; i < 4; i++) b.lathe(`pugBurn${i}`, [[P[i][0], 0], [P[i + 1][0], 1]], 0, P[i][1] * 22 * k, 0, 7 * k, (P[i + 1][1] - P[i][1]) * 22 * k, [0xb85a34, 0xa04c2e, 0xc46a3c, 0x5a4a44][i], 12);
  b.lathe("pugDome", [[1, 0], [0.9, 0.45], [0.55, 0.85], [0, 1]], 0, 20.8 * k, 0, 3.6 * k, 5 * k, 0x8a6a58, 10);
  b.box(0, 1.6 * k, -6.6 * k, 3 * k, 3.2 * k, 0.8, 0x4a3a34);
}
function pugBearTower(b: Batch) {
  pugLegs(b, 14, 3.2, 2.5, PUG_LOG2); b.box(0, 14.2, 0, 6.6, 0.5, 6.6, PUG_LOG); b.box(0, 16.2, 0, 5, 3.6, 5, PUG_LOG2); b.box(0, 18.3, 0, 6.4, 0.6, 6.4, PUG_MOSS);
  for (const [x, z] of [[0, -2.55], [0, 2.55], [2.55, 0], [-2.55, 0]]) b.box(x, 16.2, z, x ? 0.1 : 2.5, 2.5, x ? 2.5 : 0.1, 0xf6dfa8);
  pugPut(b, "bear3.6", (q) => { pugBear(q, 0xa8622e, 1); q.scaleFrom(0, 3.6, 0, 0, 0); }, 0, 18.5, 0, 0);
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
          b.cyl(0, 3.9, k * h, 0.4, 7.8, PUG_LOG2, 7); b.cyl(0, 0.35, k * h, 0.55, 0.7, 0x9a968c, 7);
          b.boxR(0, 6.2, k * (h - 0.95), 0.3, 2.5, 0.3, PUG_LOG, k * -0.8, 0, 0);
          pugLantern(b, 0, 6.0, k * (h - 2.3), 0.95);
        }
        b.cyl(0, 7.35, 0, 0.42, 2 * h + 2.6, PUG_LOG, 7, Math.PI / 2);
        for (const k of [-1, 1]) b.cyl(0, 7.35, k * (h + 1.33), 0.4, 0.08, PUG_CUT, 7, Math.PI / 2);
        if (top === 2) { for (const x of [-0.5, 0.5]) b.boxR(x, 8.4, 0, 0.24, 2.2, 0.5, PUG_BARK, 0, 0, -x * 0.5); }   // (its saw turns: movers)
        else pugSignAcross(b, top === 1 ? 0 : 2);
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
            const F = (x0 === x1 ? [f, 0, 0] : [0, f, 0]) as [number, number, number];
            b.tri(x0, y(u0) + d0, z0, x1, y(u0) + d1, z0, x1, y(u1) + d1, z1, c, F); b.tri(x0, y(u0) + d0, z0, x1, y(u1) + d1, z1, x0, y(u1) + d0, z1, c, F);
          }
        }
        for (const x of [-0.75, 0.75]) for (let i = 1; i < n; i++) { const u = i / n * 2 - 1; pugLit(b, PUG_GLOW, () => b.cone(x, y(u) + 1.05, u * a, 0.2, 0.5, PUG_AMBER, 4)); }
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
          b.box(0, 8.1, k * (h + 0.2), 2.4, 2.6, 2.6, 0xb8482c); b.prism(0, 10, k * (h + 0.2), 3, 1.4, 3, PUG_MOSS, Math.PI / 2);
          pugLit(b, PUG_WARM, () => b.box(0, 8.6, k * (h + 0.2), 2.5, 0.8, 1.2, 0xffe2a0));
        }
        const L = 2 * h - 2;
        b.box(0, 6.95, 0, 1.7, 0.25, L, PUG_LOG2); b.box(0, 7.2, 0, 1.3, 0.3, L, 0x58bcd8);
        for (const x of [-0.8, 0.8]) b.box(x, 7.4, 0, 0.18, 0.85, L, PUG_LOG);
        for (const x of [-0.92, 0.92]) for (let i = 0; i < 4; i++) pugLit(b, PUG_GLOW, () => b.cone(x, 6.95, (i - 1.5) * L / 4, 0.24, 0.5, PUG_AMBER, 4));
      }, 0, CURB_H, 0);
      overhead(-1.6, -h - 1.6, 1.6, h + 1.6);
    },
    // A salmon of the Salmon Run, over the pavement on a bent pole, its back outlined in lights that run up the street.
    pugRun(r, _g, s) {
      const i = r.i as number, y = 3.6 + Math.sin(i * 0.9) * 1.3;
      pavementObstacle(0, 0, 0.3);
      s.cyl(0, y / 2, 0, 0.14, y, PUG_IRON, 5); pugSalmon(s, 0, y, 0, 3.4, r.up ? 0 : Math.PI);
      DC.lamps.aux.set(((r.up ? i : 60 - i) % 6), NEON_CHASE, 6);
      for (let k = 0; k < 6; k++) { const u = k / 5 * 1.1 - 0.55; DC.lamps.box((r.up ? 1 : -1) * u * 3.4, y + (0.55 * (0.3 - u * u) + u * 0.12 + 0.2 * (1 - u * u * 2)) * 3.4, 0, 0.42, 0.16, 0.16, [0xff7a50, 0xffd070][k % 2]); }
      DC.lamps.aux.set(0, 0, 0);
    },
    // The feet of the Great Gate, which is a landmark (marks).
    pugFeet() { for (const x of [-8.4, 8.4]) pavementObstacle(x, 0, 0.75); },
    pugString(r, _g, s) {
      const h = r.half as number;
      for (const z of [-h, h]) { pavementObstacle(0, z, 0.2); pugPut(s, "strpost", (b) => { b.tubeSeg(0, 3.95, 0, 0.17, 7.9, PUG_LOG2, 5); b.cone(0, 8.15, 0, 0.3, 0.6, PUG_MOSS, 5); }, 0, CURB_H, z); }
      cityString(s, 0, CURB_H + 7.7, -h, 0, CURB_H + 7.7, h, { hang: "lantern", colors: [PUG_AMBER, 0xffd870, 0xff8a4c], every: 2, size: 1.05, sag: 0.45 });
      overhead(-0.5, -h + 0.4, 0.5, h - 0.4, true);
    },
    pugCarving(r, _g, s) {
      const k = r.size as number, kind = r.kind as number;
      pavementObstacle(0, 0, 0.6 * k);
      pugPut(s, `stump${k}`, (b) => pugStump(b, 0.62 * k, 0.55), 0, CURB_H, 0);
      pugCarved(s, kind, k, 0, CURB_H + 0.55, 0, 0);
    },
    pugHut(r, _g, s) {
      const c = [0xc85038, 0xe0a83c, 0x4c9078][r.c as number];
      pugPut(s, `hut${c}`, (b) => {
        for (const x of [-1.05, 1.05]) for (const z of [-1.05, 1.05]) b.tubeSeg(x, 2.75, z, 0.17, 5.5, PUG_LOG2, 4);
        for (const z of [-1.05, 1.05]) for (const k of [-1, 1]) b.boxR(0, 2.6, z, 0.16, 3.6, 0.14, PUG_LOG, 0, 0, k * 0.6);
        b.box(0, 5.5, 0, 3.3, 0.25, 3.3, PUG_LOG2); b.box(0, 6.1, 0, 2.6, 1, 2.6, c);
        pugLit(b, PUG_WARM, () => b.box(0, 7.05, 0, 2.5, 0.95, 2.5, 0xffe9b0));
        for (const x of [-1.22, 1.22]) for (const z of [-1.22, 1.22]) b.box(x, 7.05, z, 0.22, 1, 0.22, c);
        b.cone(0, 8.35, 0, 2.5, 1.7, PUG_MOSS, 4, 0, Math.PI / 4);
        b.boxR(0, 2.7, -1.5, 0.75, 5.6, 0.1, PUG_CUT, 0.12, 0, 0);
      }, 0, 0, 0);
    },
    pugLogs(r, _g, s) {
      const n = r.n as number, rows = r.rows as number, d = r.deep as number;
      pugPut(s, `logs${n},${rows},${d}`, (b) => {
        for (let k = 0; k < rows; k++) for (let i = 0; i < n - k; i++) {
          const R = 0.56, x = (i - (n - k - 1) / 2) * R * 2, y = R + k * R * 1.74, t = (i * 7 + k * 5) % 3;
          if (!i || i === n - k - 1 || k === rows - 1) b.tubeSeg(x, y, 0, R, d, [PUG_BARK, PUG_LOG2, 0x9a6844][t], 6, Math.PI / 2, 0, 0);   // (the rest show only their ends)
          for (const f of [-1, 1]) for (const [q, c] of f < 0 ? [[R * 0.98, [PUG_CUT, 0xe4b878, 0xf8dca8][t]], [R * 0.42, 0xc88e50]] : [[R * 0.98, 0xd8ac70]]) {
            const P = (j: number) => [x + Math.sin(j * Math.PI / 3) * q, y + Math.cos(j * Math.PI / 3) * q, f * (d / 2 + (q < 0.4 ? 0.03 : 0))] as const;
            for (let j = 1; j < 5; j++) b.tri(...P(0), ...P(j), ...P(j + 1), c, [0, 0, f]);
          }
        }
      }, 0, 0.1, 0);
    },
    pugFern(r, _g, s, rnd) {
      const n = r.n as number;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 1.5, z = rnd() * 0.5 - 0.25;
        if (rnd() < 0.3) pugPut(s, "shroom", (b) => { pugMushroom(b, 0, 0, 1.3, 0xe0482c); pugMushroom(b, 0.6, 0.3, 0.8, 0xf09a3c); }, x, 0.1, z, rnd() * 6);
        else pugPut(s, "fern", (b) => { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283, c = Math.cos(a), d = Math.sin(a); for (const f of [1]) { b.tri(c * 0.1 - d * 0.22, 0.35, d * 0.1 + c * 0.3, c * 0.1 + d * 0.3, 0.35, d * 0.1 - c * 0.3, c * 1.05, 0.8, d * 1.05, k % 2 ? 0x6cc060 : 0x54a850, [0, f, 0]); } } }, x, 0.1, z, rnd() * 6);
      }
    },
  },
  trim: {
    dock: (_r, _g, s, rnd, t) => pugHall(s, rnd, t), warehouse: (_r, _g, s, rnd, t) => pugHall(s, rnd, t), garage: (_r, _g, s, rnd, t) => pugHall(s, rnd, t),
    lotBuilding(r, _g, s, rnd, t) {
      const x = (t.x0 + t.x1) / 2, w = t.x1 - t.x0, zf = t.z0, u = rnd(), v = rnd();
      if (r.use === "house") {
        // Log ends and a band of logs at each floor, a stone chimney and a porch lantern.
        const at = Math.floor(v * 10);
        pugPut(s, `band${w.toFixed(1)}`, (b) => { b.cyl(0, 0, 0, 0.2, w + 1.1, PUG_LOG, 5, 0, Math.PI / 2); }, x, t.top - 0.1, zf - 0.14);
        if (u < 0.45) { s.box(t.x1 + 0.55, (t.high + 1) / 2, (t.z0 + t.z1) / 2, 1.1, t.high + 1, 1.5, 0xa8a296); s.box(t.x1 + 0.55, t.high + 1.05, (t.z0 + t.z1) / 2, 1.35, 0.3, 1.75, 0x8a857a); }
        if (at === 0) pugCarved(s, 3, 1.4, x + w * 0.3, t.high - 0.1, (t.z0 + t.z1) / 2, 0);
      } else if (r.use === "shop" || r.use === "pavilion") {
        if (w < 5) return;
        const W = Math.min(w - 0.6, 8);
        pugEave(s, x, t.top + 0.02, zf - 0.03, w, [PUG_AMBER, PUG_CORAL, 0x58d0a0][Math.floor(v * 30) % 3]);
        if (v * 7 % 1 < 0.6) pugHungSign(s, 1 + Math.floor(v * 3), t.x0 + 0.5, CURB_H + 4.9, zf);
        if (u < 0.3) {   // a gable of crossed beams over a lit fan window
          pugPut(s, `gable${W.toFixed(1)}`, (b) => {
            pugFlat(b, PUG_LOG, 0, [-W / 2, -0.3, W / 2, -0.3, 0, 3.4]);
            pugFlat(b, 0xffd890, -0.05, [-W * 0.26, 0.2, W * 0.26, 0.2, 0, 2.1], false, false);
            for (const k of [-1, 1]) b.boxR(k * W * 0.25, 1.6, -0.1, Math.hypot(W / 2 + 0.7, 3.9), 0.4, 0.5, PUG_BARK, 0, 0, -k * Math.atan2(3.7, W / 2));
            pugLit(b, PUG_WARM, () => b.box(0, 0.75, -0.14, W * 0.3, 0.9, 0.12, 0xffe2a0)); b.box(0, 1.6, -0.16, 0.3, 3.4, 0.3, PUG_BARK);
          }, x, t.top, zf - 0.1);
        } else if (u < 0.62) {   // a painted sign on two logs
          const f = 1 + Math.floor(v * 3), sw = Math.min(5.2, W);
          pugPut(s, `roofsign${f},${sw.toFixed(1)}`, (b) => { for (const k of [-1, 1]) b.box(k * sw * 0.36, 0.5, 0.2, 0.25, 1.6, 0.25, PUG_BARK); pugSign(b, f, 0, 0.8 + sw * 0.3, 0, sw, sw * 0.59); }, x, t.top, zf + 0.35);
        } else if (u < 0.8) {   // a carving on the roof's edge
          if (v < 0.5) pugSalmon(s, x, t.top + 0.75, zf + 0.8, Math.min(5, W), v < 0.25 ? 0 : Math.PI); else pugCarved(s, v < 0.8 ? 1 : 3, v < 0.8 ? 1.3 : 1.7, x, t.top + 0.5, zf + 0.9, 0);
        }
      } else if (r.use === "works") {
        if (w < 9) return;
        const W = Math.min(w - 1, 10);
        pugPut(s, `mill${W.toFixed(1)},${u < 0.5}`, (b) => {
          pugFlat(b, u < 0.5 ? 0xb8482c : 0x3f8a68, 0, [-W / 2, -0.3, W / 2, -0.3, 0, 4.6]);
          for (const k of [-1, 1]) b.boxR(k * W * 0.25, 2.2, -0.1, Math.hypot(W / 2 + 0.6, 5), 0.4, 0.5, PUG_CUT, 0, 0, -k * Math.atan2(4.9, W / 2));
          pugLit(b, PUG_GLOW, () => pugPut(b, "bladeglow", (q) => { q.aux.set(0, 0, PUG_GLOW); pugBlade(q, 1.25, true, false); }, 0, 1.5, -0.15));
        }, x, t.top, zf - 0.1);
        // A painted sign on the wall, beside the door (city.ts puts it at the bay nearest the middle).
        const bays = Math.max(1, Math.round(w / BAY)), dx = t.x0 + w * (bays > 1 ? Math.round(bays / 2) / bays : 0.5), room = [dx - t.x0, t.x1 - dx], k = room[0] > room[1] ? -1 : 1, sw = Math.min(4.6, Math.max(...room) - 2.3);
        for (const j of [k, -k]) { const sq = j === k ? sw : Math.min(4.6, Math.min(...room) - 2.3); if (sq > 2.4) pugWallSign(s, 1 + (Math.floor(v * 3) + (j === k ? 0 : 1)) % 3, dx + j * (sq / 2 + 2), CURB_H + 2.35 + sq * 0.3, zf - 0.12, sq, 0); }
        // Logs along its foot on three sides, and lamps under its eaves.
        const dz = t.z1 - t.z0, mz = (t.z0 + t.z1) / 2;
        pugLogWall(s, t.x0, dx - 1.3, zf - 0.02); pugLogWall(s, dx + 1.3, t.x1, zf - 0.02);
        for (const [X, rot] of [[t.x0 - 0.02, Math.PI / 2], [t.x1 + 0.02, -Math.PI / 2]]) { pugLogWall(s, 0, dz, 0, rot, X, mz); if (dz > 8) pugWallSign(s, 1 + Math.floor(v * 30) % 3, X + (rot > 0 ? -0.1 : 0.1), CURB_H + 3.6, t.z0 + 4, 4, rot); }
        pugEave(s, x, t.top + 0.02, zf - 0.03, w, PUG_AMBER);
      } else if (r.use === "tower") {   // firs on its roof, and a sign at each end of its front
        for (const e of [t.x0 + 0.6, t.x1 - 0.6]) pugHungSign(s, 1 + Math.floor(v * 3), e, CURB_H + 5.2, zf);
        for (const [a, b] of [[0.24, 0.2], [0.76, 0.26]]) pugPut(s, `rooffir${Math.floor(u * 3)},${v < 0.5}`, (q) => {
          for (let k = 0; k < 3; k++) { if (v < 0.5 && !k) q.aux.set(0, 0, PUG_GLOW); q.cone(0, 2.2 + k * 1.7, 0, 2 - k * 0.45, 3.2, shade([0x3f9460, 0x4ba46a, 0x64b474][Math.floor(u * 3)], 0.9 + k * 0.14), 6, 0, k); q.aux.set(0, 0, -1); }
        }, t.x0 + w * a, t.top, t.z0 + (t.z1 - t.z0) * b, u * 6);
      }
    },
  },
  // Its streetlight is a log with a braced arm and an iron lantern. A cut-out of a salmon, an owl, a fir or
  // a bear's head hangs over the pavement on the other side.
  lamp(s, x, z, hx, hz) {
    const L = Math.hypot(hx - x, hz - z), rot = Math.atan2(-(hz - z), hx - x), kind = Math.floor(hash2(x * 4, z * 4, 0x9d6) * 4);
    pugPut(s, `lamp${L.toFixed(2)},${kind}`, (b) => {
      b.tubeSeg(0, 3.85, 0, 0.16, 7.7, PUG_BARK, 5); b.cone(0, 7.95, 0, 0.26, 0.5, PUG_MOSS, 3);
      b.box(L / 2 - 0.5, 7.42, 0, L + 1, 0.16, 0.16, PUG_BARK);
      pugLit(b, PUG_WARM, () => b.box(L, 6.95, 0, 0.6, 0.62, 0.6, 0xffe2a0)); b.cone(L, 7.4, 0, 0.6, 0.35, PUG_IRON, 4, 0, Math.PI / 4);
      const X = -0.95, Y = 5.9;
      b.box(X / 2 - 0.3, 6.9, 0, 1.7, 0.1, 0.1, PUG_BARK);
      const F = (c: number, pts: number[]) => pugFlat(b, c, 0, pts.map((v, i) => v + (i % 2 ? Y : X)), false, true);
      b.aux.set(0, 0, PUG_GLOW);
      if (kind === 0) { F(PUG_CORAL, [0.75, 0.2, 0.35, 0.5, -0.2, 0.42, -0.5, 0.1, -0.3, -0.12, 0.3, -0.1]); F(PUG_CORAL, [-0.42, 0.12, -0.85, 0.42, -0.72, -0.28]); }
      else if (kind === 1) { F(0xd8a050, [-0.5, 0.75, -0.2, 0.55, 0.2, 0.55, 0.5, 0.75, 0.5, -0.3, 0, -0.75, -0.5, -0.3]); }
      else if (kind === 2) { F(0x58c070, [0, 0.95, 0.5, 0.2, -0.5, 0.2]); F(0x46a860, [0, 0.45, 0.65, -0.6, -0.65, -0.6]); }
      else { F(0xc07838, [-0.55, 0.75, -0.2, 0.6, 0.2, 0.6, 0.55, 0.75, 0.6, 0, 0.3, -0.5, -0.3, -0.5, -0.6, 0]); }
      b.aux.set(0, 0, -1);
      if (kind === 1) for (const e of [-0.2, 0.2]) pugLit(b, PUG_GLOW, () => b.box(X + e, Y + 0.25, 0, 0.26, 0.26, 0.1, 0xfff0a0));
    }, x, CURB_H, z, rot);
  },
  markReach: 620,
  marks: () => [
    { name: "great gate", at: [427, -145, 0], draw: pugGreatGate, lights(b) { pugTown(b, true); for (const x of [-8.4, 8.4]) for (const z of [-0.8, 0.8]) b.box(x, 6, z, 1.1, 1.5, 0.7, PUG_AMBER); } },
    { name: "fire lookout", at: [502, -32, 0], draw: pugLookout, lights(b) { b.box(0, 27.3, 0, 7.1, 1.9, 7.1, 0xffdf98); b.ico(0, 33.6, 0, 0.6, 0xff5030); } },
    { name: "old solomon", at: [27, -248, 0.4], draw: pugSolomon, lights(b) { for (let i = 0; i < 46; i++) { const u = i / 46, a = u * 26, y = 13 + u * 36, r = 7.4 * (1 - u * 0.94); b.ico(Math.cos(a) * r, y, Math.sin(a) * r, 0.42, [0xffe0a0, 0xffb040, 0xff7a50][i % 3]); } b.box(0, 10.2, 0, 5.1, 1.5, 5.1, 0xffdf98); } },
    { name: "spar pole", at: [37, 643, 0.3], draw: pugSpar, lights(b) { b.ico(0, 37, 0, 0.7, 0xff5030); } },
    ...PUG_BURNERS.map(([x, z, k]) => ({ name: "burner", at: [x, z, 0] as [number, number, number], draw: (b: Batch) => pugBurner(b, k), lights(b: Batch) { b.ico(0, 23.2 * k, 0, 3.5 * k, 0xff7a20, 0.8); b.ico(0, 23 * k, 0, 2.4 * k, 0xffd060, 1.15); for (let i = 0; i < 3; i++) b.box(Math.sin(i * 2.1) * 4.6 * k, (4 + i * 5) * k, Math.cos(i * 2.1) * 4.6 * k, 0.8, 1.4, 0.8, 0xff8a30); } })),
    { name: "bear tower", at: [676, -429, 0], draw: pugBearTower, lights(b) { b.box(3.5, 29.4, -2, 2, 2.6, 2, PUG_AMBER); for (const [x, z] of [[0, -2.6], [0, 2.6], [2.6, 0], [-2.6, 0]]) b.box(x, 16.2, z, x ? 0.2 : 2.6, 2.6, x ? 2.6 : 0.2, 0xffdf98); } },
  ],
  movers(plan) {
    // (The saws turn over the gateways that the dressing script gave one.)
    const own = [...(plan.contents?.tiles.values() ?? [])].flat().filter((r) => r.k === "pugGate" && r.top === 2 || r.k === "pugFlume");
    const saws = own.filter((r) => r.k === "pugGate").map((r) => r.at!), flumes = own.filter((r) => r.k === "pugFlume");
    return [
      ...(saws.length ? [{ n: saws.length, reach: 170, draw: (b: Batch) => { b.aux.set(0, 0, PUG_GLOW); pugBlade(b, 1.9, true); b.aux.set(0, 0, -1); },
        pose: (t: number, i: number, p: MoverPose) => { const a = saws[i]; p.x = a[0]; p.z = a[1]; p.y = CURB_H + 9.35; p.yaw = a[2] + Math.PI / 2; p.pitch = -t * 1.6; } }] : []),
      // A log rides each flume every 9 s, from one shed into the other.
      ...(flumes.length ? [{ n: flumes.length * 2, reach: 150, draw(b: Batch) { pugLongLog(b, 2.3, 0.45); }, pose(t: number, i: number, p: MoverPose) {
        const f = flumes[i >> 1], [x, z, rot] = f.at!, h = f.half as number, u = (t / 9 + i * 0.5 + (i >> 1) * 0.31) % 1, d = h * (1 - 2 * u);
        p.x = x + Math.sin(rot) * d; p.z = z + Math.cos(rot) * d; p.y = CURB_H + 7.62 + Math.sin(t * 5 + i) * 0.04; p.yaw = rot + Math.PI / 2; p.show = u < 0.97;
      } }] : []),
      // The fire lookout and the bear tower sweep the sky after dark.
      { beam: true, n: 2, draw: (b) => moverBeam(b, 170, 0.8, 8, 0xffe0a0), pose(t, i, p) { [p.x, p.y, p.z] = i ? [679.5, 29.4, -431] : [502, 33.2, -32]; p.pitch = -1.36; p.yaw = t * (i ? -0.3 : 0.36); } },
      // Eagles wheel over the streets and the parks.
      { n: PUG_EAGLES.length, draw: pugEagle, pose(t, i, p) {
        const [x, z, r, y] = PUG_EAGLES[i], a = t * (i % 2 ? -1 : 1) * 6.5 / r + i * 2.2;
        p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.y = y + Math.sin(t * 0.45 + i) * 2.5; p.yaw = -a - (i % 2 ? -1 : 1) * Math.PI / 2; p.roll = (i % 2 ? -1 : 1) * (0.42 + 0.12 * Math.sin(t * 0.9 + i));
      } },
      // The helicopter brings a log in from the hills, round over the town.
      { draw: pugHeli, reach: 320, pose(t, _i, p) { pugHeliAt(t, p); } },
      { draw(b) { b.box(0, 0, 0, 11, 0.1, 0.45, 0x2a2e30); b.box(0, 0.02, 0, 0.45, 0.1, 11, 0xf2d048); }, reach: 320, pose(t, _i, p) { pugHeliAt(t, p); p.y += 2.25; p.pitch = 0; p.yaw = t * 17; } },
      // The spar pole swings a log up its cable and down.
      { draw(b) { pugLongLog(b, 8, 0.6); b.box(0, 1.5, 0, 0.1, 2.4, 0.1, 0x202424); }, pose(t, _i, p) { const u = 0.5 - 0.5 * Math.cos(t * 0.22); p.x = 37 + 3 + 25 * (1 - u); p.z = 643 + 4 - 8 * u; p.y = 6 + 22 * u; p.yaw = 0.4 + Math.sin(t * 0.5) * 0.35; p.pitch = Math.sin(t * 0.8) * 0.08; } },
    ];
  },
  smoke: () => [...PUG_BURNERS.map(([x, z, k]) => ({ x, y: 26 * k, z, size: 1.5 * k, c: 0xb8bcc4 }))],
  // Three ridges of fir tops, each paler than the one in front, with the mist lying between them.
  backdrop(b, B) {
    for (const [d, n, base, h0, h1, c, k] of [[260, 130, 96, 26, 60, 0x9cc4bc, 0.5], [120, 150, 54, 26, 50, 0x5f9c86, 0.36], [-20, 170, 16, 26, 46, 0x2f7656, 0.16]]) {
      const col = B.haze(c, k), w = 2 * Math.PI * (B.R + d) / n, hill = (a: number) => base * (0.75 + 0.45 * Math.sin(a * 3 + d) * Math.sin(a * 2 + d * 0.3));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, e = (i + 1) / n * Math.PI * 2, [x0, z0] = B.at(a, B.R + d), [x1, z1] = B.at(e, B.R + d), f = [-x0, 0, -z0] as const;
        b.tri(x0, -4, z0, x1, -4, z1, x1, hill(e), z1, col, f); b.tri(x0, -4, z0, x1, hill(e), z1, x0, hill(a), z0, col, f);
        const m = a + B.rnd() * 0.02, h = h0 + (h1 - h0) * B.rnd(), q = w * (0.55 + B.rnd() * 0.4), [tx, tz] = B.at(m, B.R + d - 6), ux = -Math.sin(m) * q, uz = Math.cos(m) * q, y = hill(m) - 6, hue = B.haze(shade(c, 0.9 + B.rnd() * 0.2), k);
        b.tri(tx - ux, y, tz - uz, tx + ux, y, tz + uz, tx, y + h * 0.7, tz, hue, f); b.tri(tx - ux * 0.65, y + h * 0.4, tz - uz * 0.65, tx + ux * 0.65, y + h * 0.4, tz + uz * 0.65, tx, y + h, tz, hue, f);
      }
    }
  },
};
// Logs laid along the foot of a wall from x0 to x1, three high, its face on z = `z`: each is two strips,
// tilted so that its top catches the light.
function pugLogWall(s: Batch, x0: number, x1: number, z: number, rot = 0, ox = 0, oz = 0) {
  if (x1 - x0 < 1) return;
  pugPut(s, `logwall${(x1 - x0).toFixed(1)}`, (b) => {
    const a = (x1 - x0) / 2;
    for (let i = 0; i < 3; i++) for (const [y0, y1, z0, z1, n] of [[0, 0.3, 0, -0.16, -0.5], [0.3, 0.58, -0.16, 0, 0.8]]) {
      const y = i * 0.58, c = [PUG_LOG2, PUG_LOG, 0xb47c40][i];
      b.tri(-a, y + y0, z0, a, y + y0, z0, a, y + y1, z1, c, [0, n, -1]); b.tri(-a, y + y0, z0, a, y + y1, z1, -a, y + y1, z1, c, [0, n, -1]);
    }
  }, rot ? ox : (x0 + x1) / 2, CURB_H, rot ? oz : z, rot);
}
// A row of lamps' light along a roof's edge, w m long, which glows after dark: seen from both sides.
function pugEave(s: Batch, x: number, y: number, z: number, w: number, c: number) {
  pugPut(s, `eave${w.toFixed(1)},${c}`, (b) => { b.aux.set(0, 0, PUG_GLOW); pugFlat(b, c, 0, [-w / 2, 0, w / 2, 0, w / 2, 0.34, -w / 2, 0.34], false, true); b.aux.set(0, 0, -1); }, x, y, z);
}
// A painted sign that hangs out from a wall over the pavement, to be read along the street.
function pugHungSign(s: Batch, f: number, x: number, y: number, z: number) {
  pugPut(s, `hung${f}`, (b) => {
    b.box(0, 0.85, -0.95, 0.12, 0.12, 1.9, PUG_IRON); b.box(0, 0, -1.05, 0.12, 1.35, 1.75, PUG_LOG2);
    const q = panelTile("port-puget-point", "lit", f), h = 0.58, z0 = -1.83, z1 = -0.27;
    b.quad([0.08, -h, z1], [0.08, -h, z0], [0.08, h, z0], [0.08, h, z1], 0xffffff, q);
    b.quad([-0.08, -h, z0], [-0.08, -h, z1], [-0.08, h, z1], [-0.08, h, z0], 0xffffff, q);
  }, x, y, z);
}
function pugWallSign(s: Batch, f: number, x: number, y: number, z: number, w: number, rot: number) { pugPut(s, `wallsign${f},${w.toFixed(1)}`, (b) => pugSign(b, f, 0, 0, 0, w, w * 0.59), x, y, z, rot); }
// A great hall's roof edge, to the street: a saw that glows after dark between two painted signs.
function pugHall(s: Batch, rnd: () => number, t: Trim) {
  if (t.front < 0 || t.top < 4) return;
  const along = t.front % 2 === 0, mx = (t.x0 + t.x1) / 2, mz = (t.z0 + t.z1) / 2, L = along ? t.x1 - t.x0 : t.z1 - t.z0, rot = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][t.front], f0 = Math.floor(rnd() * 3);
  for (const [k, u] of [[0, -0.32], [1, 0], [2, 0.32]]) {
    const o = u * L, x = along ? mx + o : t.front === 1 ? t.x1 - 0.5 : t.x0 + 0.5, z = along ? (t.front === 0 ? t.z1 - 0.5 : t.z0 + 0.5) : mz + o;
    if (k === 1) pugPut(s, "hallsaw", (b) => { for (const q of [-1, 1]) b.boxR(q * 0.9, 1.1, 0.2, 0.3, 2.6, 0.3, PUG_BARK, 0, 0, q * 0.5); pugPut(b, "hallblade", (q) => { q.aux.set(0, 0, PUG_GLOW); pugBlade(q, 2.1, true); }, 0, 2.6, 0); }, x, t.top, z, rot);
    else if (L > 16) pugPut(s, `hallsign${(f0 + k) % 3}`, (b) => { for (const q of [-1, 1]) b.box(q * 1.8, 0.6, 0.2, 0.25, 1.4, 0.25, PUG_BARK); pugSign(b, 1 + (f0 + k) % 3, 0, 2.2, 0, 4.6, 2.7); }, x, t.top, z, rot);
  }
}
// The town's sign, or the bear, over a gateway's beam, to be read from either end of the street.
function pugSignAcross(b: Batch, f: number) {
  const w = 4.4, h = 2.5, y = 9.1, t = panelTile("port-puget-point", "lit", f);
  b.box(0, y, 0, 0.24, h + 0.35, w + 0.35, PUG_LOG2);
  for (const k of [-1, 1]) b.quad([k * 0.16, y - h / 2, k * w / 2], [k * 0.16, y - h / 2, -k * w / 2], [k * 0.16, y + h / 2, -k * w / 2], [k * 0.16, y + h / 2, k * w / 2], 0xffffff, t);
}
