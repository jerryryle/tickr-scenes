// Red Rock's own drawing (docs/long-day-cities.md, "A city's own dressing"): a drawer for each kind in
// red-rock-look.ts, its landmarks, its backdrop and its movers. Every top-level name starts with "rrk",
// "RRK" or "Rrk", since the build joins all modules in one scope.
//
// All its rock is made by two shapes. rrkStack turns a profile round an axis with uneven sides, for the
// buttes, the hoodoos and the fins, and rrkArch sweeps one over a road. Each hands its faces, seen from
// outside, to a function that paints them: by day in bands of red that lie level through the whole rock,
// and after dark as a floodlit skin, brightest at its foot.
import type { CityDress } from "../citydress.ts";
import type { CityMark, CityMover } from "../citymovers.ts";
import { cityString } from "../citystrings.ts";
import { PK } from "../cityprobes.ts";
import { shade } from "../colour.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import { fspan } from "../citykit.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays, type DockLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import { frontPt } from "../shapes.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { FLAG_WAVE } from "../signallamps.ts";
import { drawHillHouse } from "../designs.ts";
import { RRK_BOARDS, RRK_SIGNS, RRK_SPIRES } from "./red-rock-look.ts";

type RrkP = readonly [number, number, number];
// A face of rock from its bottom left corner round to its top left one, as seen from outside, and how
// far up to its middle.
type RrkFace = (a: RrkP, b: RrkP, c: RrkP, d: RrkP, y: number, side: number) => void;

// The bands of the rock by height: each starts at its first number, m over the rock's foot.
const RRK_BANDS: readonly (readonly [number, number])[] = [[-9, 0xa65434], [4, 0xb4482a], [8, 0xd26a40], [10.5, 0xa23c24], [14.5, 0xc8552f], [18, 0xe8a070], [19.6, 0xb84a2a], [25, 0xd4683c], [28.5, 0xa4402a], [33, 0xcc5a34], [37.5, 0xeab084], [39.5, 0xc0522e]];
const RRK_TIMBER = 0x5c3a28, RRK_COPPER = 0xc8743a, RRK_AMBER = 0xb86a24, RRK_STONE = [0xa8452a, 0xc65a33, 0xd98050, 0x93402a];
const rrkBand = (y: number, k = 1) => { let c = RRK_BANDS[0][1]; for (const [from, col] of RRK_BANDS) if (y * k >= from) c = col; return c; };
// A colour in full by day, with the share `l` of it left.
const rrkDim = (c: number, l: number) => shade(c, Math.min(1.4, l));

interface RrkStack { x: number; z: number; y: number; n: number; seed: number; prof: readonly (readonly [number, number])[]; sx?: number; sz?: number; rough?: number; lean?: number; out?: number; bulge?: (a: number, y: number) => number }
// A stack of rings: `prof` is [height, radius] from the foot up, closed over the top. Each side keeps its
// own depth all the way up, which cuts the rock into buttresses. `out` is how far a skin stands off it.
function rrkStack(o: RrkStack, face: RrkFace) {
  const { n, seed, prof, sx = 1, sz = 1, rough = 0.2, lean = 0, out = 0 } = o, K = prof.length;
  const at = (k: number, i: number): RrkP => {
    const j = i % n, a = (j + 0.5 * (hash2(j, seed, 3, 11) - 0.5)) / n * Math.PI * 2, [y, r] = prof[k];
    const R = r * (1 - rough * hash2(j, seed, 7, 1) + 0.3 * rough * (hash2(j, k, seed, 2) - 0.5)) * (o.bulge?.(a, y) ?? 1) + out;
    return [o.x + Math.cos(a) * R * sx + lean * Math.max(0, y), o.y + y, o.z + Math.sin(a) * R * sz];
  };
  for (let k = 0; k + 1 < K; k++) for (let i = 0; i < n; i++) face(at(k, i + 1), at(k, i), at(k + 1, i), at(k + 1, i + 1), (prof[k][0] + prof[k + 1][0]) / 2, i);
  const top = prof[K - 1][0], c: RrkP = [o.x + lean * top, o.y + top + 0.04 * prof[K - 1][1] + out, o.z];
  for (let i = 0; i < n; i += 2) face(at(K - 1, Math.min(i + 2, n)), at(K - 1, Math.min(i + 1, n)), at(K - 1, i), c, top, i);
}
// The faces painted as rock, each side a little lighter or darker than the next.
const rrkRock = (b: Batch, seed: number, k = 1): RrkFace => (p, q, r, s, y, side) => b.quad(p, q, r, s, rrkDim(rrkBand(y, k), 1.12 + 0.24 * hash2(side, seed, Math.round(y * 2), 5)), -1);
// The same faces lit from lamps at the foot after dark, with `lamps` pools of light round it: `y0` is the
// ground and `h` how far up the light falls to a third.
const rrkLit = (b: Batch, seed: number, lamps: number, n: number, y0: number, h: number): RrkFace => (p, q, r, s, y, side) => {
  const pool = 0.55 + 0.45 * Math.cos(side / n * lamps * Math.PI * 2), c = rrkBand(y), g = 0.85 + 0.3 * hash2(side, seed, Math.round(y), 6);
  const l = (v: number) => (0.16 + 0.95 * Math.exp(-Math.max(0, v - y0) / h)) * (0.55 + 0.45 * pool) * g;
  b.fade(p, q, r, s, rrkDim(c, l(p[1])), rrkDim(c, l(s[1])));
};
// A pile of fallen blocks round a rock's foot.
function rrkScree(b: Batch, seed: number, n: number, r0: number, r1: number) {
  for (let i = 0; i < n; i++) {
    const a = (i + hash2(i, seed, 1, 3)) / n * Math.PI * 2, r = r0 + (r1 - r0) * hash2(i, seed, 2, 3), s = 1.4 + 2.6 * hash2(i, seed, 3, 3);
    b.ico(Math.cos(a) * r, s * 0.35, Math.sin(a) * r, s, RRK_STONE[i % 4], 0.75, a * 3);
  }
}

// ---- the landmarks ------------------------------------------------------------------------------
// The five buttes, each on the level middle of its block (tools/rockdraft.ts RR_BUTTES). None is over
// 44 m, so the blimp clears them, and no foot reaches 70 m from its middle, where the houses start.
const RRK_FOOT: [number, number][] = [[-3, 62], [3, 54], [7, 47]];
interface RrkButte { name: string; x: number; z: number; parts: Omit<RrkStack, "x" | "y" | "z">[]; at?: [number, number][] }
const RRK_BUTTES: RrkButte[] = [
  // (The waist under its wide flat top makes the anvil.)
  { name: "anvil", x: -268, z: 57, parts: [{ n: 36, seed: 3, rough: 0.24, prof: [...RRK_FOOT, [9.5, 44], [17, 42], [18.2, 37], [26, 34.5], [29, 37], [32, 43], [34.5, 45], [41, 44], [43, 39]] }] },
  // (A pot-bellied rock with a rim, a lid and a spout to the west.)
  { name: "kettle", x: 287, z: 60, parts: [{ n: 36, seed: 8, rough: 0.2, prof: [...RRK_FOOT, [9, 42], [16, 46], [23, 45], [30, 37], [32, 31], [33.5, 33], [36, 32], [37, 19], [40, 13], [43.4, 8]],
    bulge: (a, y) => (y > 14 && y < 31 ? 1 + 0.42 * Math.max(0, Math.cos(a - Math.PI)) ** 14 : 1) }] },
  { name: "loaf", x: -378, z: -383, parts: [{ n: 36, seed: 14, rough: 0.2, sx: 1.14, sz: 0.82, prof: [[-3, 60], [4, 53], [9, 49], [17, 48], [24, 43], [30, 33], [34, 19], [35.6, 8]] }] },
  { name: "candles", x: 280, z: -385, at: [[0, 0], [-19, 9], [17, -12], [-13, -20], [24, 14], [3, 27]],
    parts: [46, 35, 38, 24, 28, 20].map((h, i) => ({ n: 10, seed: 20 + i, rough: 0.22, lean: 0.02 * (i % 3 - 1), prof: [[-3, 23 - i], [4, 15 - i], [h * 0.3, 8.6 - i * 0.5], [h * 0.46, 6 - i * 0.3], [h * 0.56, 7 - i * 0.35], [h * 0.76, 4.2], [h * 0.86, 3], [h * 0.89, 5], [h * 0.97, 4.4]] as [number, number][] })) },
  { name: "thumb", x: 61, z: 393, at: [[0, 0], [3, -2]], parts: [
    { n: 32, seed: 31, rough: 0.28, prof: [[-3, 61], [3, 51], [6, 43], [8, 37], [13, 35], [14.6, 27]] },
    { n: 18, seed: 32, rough: 0.2, lean: -0.07, prof: [[8, 22], [17, 18], [25, 16], [28, 13.8], [33, 15.4], [40, 16], [45, 14], [48.5, 9.5], [50, 4]] }] },
];
// The arch stands over Arch St at its block's middle: local x runs across the road, and z along it.
const RRK_ARCH: [number, number, number] = [-39, 240, 0.1224];
// Its opening is 32 m wide at the road and 15 m high. The camera gliding past the truck rides up to 13.4 m
// from the middle of the road, and stays inside it. Outside, it is a fin of rock that steps down to either side, the longer shoulder to the west.
// `out` is how far a skin stands off it.
const RRK_RIM: [number, number][] = [[-35, -3], [-34, 5], [-31, 8], [-29, 13.5], [-25, 15], [-22, 20.5], [-15, 23.4], [-6, 24.6], [2, 23.8], [9, 25.4], [16, 23.6], [21, 18], [25, 15.5], [28, 9], [33, 6], [36, -3]];
function rrkArch(face: RrkFace, out = 0) {
  const n = RRK_RIM.length - 1, L = 5;
  const inner = (i: number): [number, number] => { const a = Math.PI * (1 - i / n), hw = 16.2 - out, c = Math.cos(a); return [Math.sign(c) * Math.abs(c) ** 0.85 * hw, i === 0 || i === n ? -3 : Math.max(0, Math.sin(a)) ** 0.62 * (15.6 - out)]; };
  const pt = (i: number, t: number, g: number): RrkP => {
    const [u, v] = inner(i), [U, V] = RRK_RIM[i], m = Math.hypot(U - u, V - v) || 1, thick = (4.2 + 4.4 * Math.max(0, 1 - Math.min(v, V) / 15)) * (0.8 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))) * (0.88 + 0.24 * hash2(i, Math.round(t * L), g + 2, 9));
    return [u + (U + (U - u) / m * out - u) * t, v + (V + (V - v) / m * out - v) * t, g * (thick + out)];
  };
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < L; k++) {
      const a = k / L, b = (k + 1) / L, y = (pt(i, a, 1)[1] + pt(i + 1, b, 1)[1]) / 2;
      face(pt(i, a, 1), pt(i + 1, a, 1), pt(i + 1, b, 1), pt(i, b, 1), y, i + k);
      face(pt(i + 1, a, -1), pt(i, a, -1), pt(i, b, -1), pt(i + 1, b, -1), y, i + k + 3);
    }
    face(pt(i, 0, -1), pt(i + 1, 0, -1), pt(i + 1, 0, 1), pt(i, 0, 1), pt(i, 0, 1)[1], i);
    face(pt(i, 1, 1), pt(i + 1, 1, 1), pt(i + 1, 1, -1), pt(i, 1, -1), RRK_RIM[i][1], i + 5);
  }
}
// Its light after dark comes from both feet and up its underside, so the truck drives into a warm hall.
const rrkArchLit = (b: Batch): RrkFace => (p, q, r, s, y, side) => {
  const l = (v: RrkP) => (0.34 + 0.78 * Math.exp(-Math.max(0, v[1]) / 13)) * (0.86 + 0.28 * hash2(side, Math.round(y), 4, 6));
  b.fade(p, q, r, s, rrkDim(rrkBand(y), l([0, (p[1] + q[1]) / 2, 0])), rrkDim(rrkBand(y), l([0, (r[1] + s[1]) / 2, 0])));
};
export const rrkRim = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) > 735;
const RRK_SPIRE: [number, number][][] = [   // (height and radius in m, the part over the roofs stretched to the rock's height; the last is the one outside the town)
  [[-5, 6.2], [4, 5.4], [11, 4.8], [15, 6.5], [17, 13], [22, 15], [28, 14.4], [32, 9.8], [35, 11.4], [40, 10], [43, 5.5]],
  [[-5, 6.2], [5, 5.2], [13, 5], [16, 12], [20, 15], [24, 12.6], [27, 7.6], [30, 8], [33, 13], [39, 13.4], [43, 10], [45, 5]],
  [[-5, 6.2], [6, 5], [14, 5.4], [17, 10], [24, 11], [28, 10], [31, 14.4], [38, 15], [42, 13], [44, 7]],
  [[-5, 12.5], [4, 11.5], [12, 10.5], [16, 15], [22, 18], [28, 16.6], [32, 12.6], [36, 15.4], [43, 14], [46, 9]],
];
function rrkMarks(): CityMark[] {
  const butte = (B: RrkButte, skin: number, face: (seed: number, n: number, y: number) => RrkFace) => B.parts.forEach((p, i) => rrkStack({ ...p, x: B.at?.[i][0] ?? 0, z: B.at?.[i][1] ?? 0, y: 0, out: skin }, face(p.seed, p.n, i && B.name === "thumb" ? 9 : 0)));
  return [
    ...RRK_BUTTES.map((B): CityMark => ({
      name: B.name, at: [B.x, B.z, 0],
      draw(b) { butte(B, 0, (seed) => rrkRock(b, seed)); rrkScree(b, B.parts[0].seed, 14, 50, 60); },
      lights(b) { butte(B, 0.8, (seed, n, y) => rrkLit(b, seed, B.parts.length > 2 ? 2 : 6, n, y, 17)); },
    })),
    ...RRK_SPIRES.map(([x, z], i): CityMark => {
      const k = 1.2 + 0.14 * hash2(i, 5, 1, 1), st = { x: 0, z: 0, y: 0, n: 14, seed: 60 + i, rough: 0.2, lean: 0.02 * (i % 3 - 1), prof: RRK_SPIRE[rrkRim(x, z) ? 3 : i % 3].map(([y, q]) => [y > 13 ? 13 + (y - 13) * k : y, q] as [number, number]) };
      return { name: `spire${i}`, at: [x, z, i], draw(b) { rrkStack(st, rrkRock(b, 60 + i)); }, lights(b) { rrkStack({ ...st, out: 0.3 }, rrkLit(b, 60 + i, 2, 14, 10, 30)); } };
    }),
    { name: "arch", at: RRK_ARCH, draw(b) { rrkArch(rrkRock(b, 41)); }, lights(b) { rrkArch(rrkArchLit(b), 0.35); } },
  ];
}

// ---- rock in the streets --------------------------------------------------------------------------
// A hoodoo is a banded pillar with a cap stone balanced on its neck. After dark its lower part glows.
const RRK_HOODOO: [number, number][] = [[0, 0.24], [0.1, 0.2], [0.26, 0.13], [0.38, 0.17], [0.52, 0.1], [0.64, 0.135], [0.75, 0.065], [0.78, 0.2], [0.92, 0.19], [1, 0.1]];
const RRK_GLOW = [0xc4582e, 0xb44c2a, 0x9c4226];   // the lit part's bands, from the foot up
// How brightly side `i` of `n` is lit: the light after dark stands to one side of a rock, so it has a shape.
const rrkSide = (i: number, n: number, seed: number, y: number) => 0.88 + 0.24 * Math.cos(i / n * Math.PI * 2 + seed) + 0.12 * hash2(i, seed, y, 5);
function rrkPillar(s: Batch, x: number, z: number, h: number, seed: number, n = 7) {
  rrkStack({ x, z, y: CURB_H - 0.4, n, seed, rough: 0.2, prof: RRK_HOODOO.map(([y, r]) => [y * (h + 0.4), r * h] as [number, number]) }, (p, q, r, t, y, side) => {
    const u = y / h, k = rrkSide(side, n, seed, Math.round(y * 4)), lit = u < 0.45;
    s.quad(p, q, r, t, rrkDim(lit ? RRK_GLOW[Math.floor(u * 6.6)] : u > 0.76 ? 0x8a3a26 : 0xc65a33, k), lit ? -6 : -1);
  });
}
// A fin is a wall of rock `len` long with a broken top.
function rrkFinAt(s: Batch, x: number, z: number, len: number, h: number, seed: number, n = 10) {
  rrkStack({ x, z, y: CURB_H - 1.2, n, seed, sx: len / 2, sz: Math.min(2.6, h * 0.34), rough: 0.26, prof: [[0, 1.08], [h * 0.2, 0.98], [h * 0.34, 0.88], [h * 0.46, 0.94], [h * 0.72, 0.8], [h * 0.78, 0.88], [h + 1.2, 0.62]] }, (p, q, r, t, y, side) =>
{
    const u = y / h, k = rrkSide(side, n, seed, Math.round(y * 2)), lit = u < 0.45;
    s.quad(p, q, r, t, rrkDim(lit ? RRK_GLOW[Math.max(0, Math.floor(u * 6.6))] : rrkBand(y, 22 / h), k), lit ? -6 : -1);
  });
}
// A block set against a wall that faces local -z: its front, its sides, and its top where `top` asks for it.
function rrkSlab(s: Batch, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, top = true, tag = -1) {
  s.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, tag); s.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, tag); s.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, tag);
  if (top) s.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, tag);
}
// A lantern of copper with an amber light.
function rrkLantern(s: Batch, x: number, y: number, z: number, k = 1) {
  s.aux.set(0, 0, -5); s.box(x, y, z, 0.36 * k, 0.5 * k, 0.36 * k, RRK_AMBER); s.aux.set(0, 0, -1);
  s.cone(x, y + 0.42 * k, z, 0.4 * k, 0.36 * k, RRK_COPPER, 4, 0, Math.PI / 4);
}

// ---- its trees -----------------------------------------------------------------------------------
// A juniper is a bent trunk under two flat, dark pads of leaves, and a cottonwood stands taller with a
// full crown.
function rrkTree(s: Batch, h: number, r: number, g: number, rnd: () => number) {
  const c = CS.trees.greens[g % CS.trees.greens.length], t = rnd() * 6.28, dx = Math.cos(t), dz = Math.sin(t);
  if (g === 2) {
    s.tubeSeg(0, CURB_H + h * 0.3 - 0.3, 0, 0.2, h * 0.6 + 0.6, 0xb09a84, 5, 0, 0, t);
    s.ico(0, h * 0.68, 0, r * 1.1, c, 1.1, t); s.ico(dx * r * 0.5, h * 0.95, dz * r * 0.5, r * 0.7, shade(c, 1.14), 1, t + 1.12);
    return;
  }
  const k = h * 0.62, lean = 0.28;
  s.tubeSeg(dx * k * 0.1, CURB_H + k * 0.34 - 0.3, dz * k * 0.1, 0.2, k * 0.75 + 0.6, 0x6e4c3a, 5, dz * lean, -dx * lean, 0);
  s.ico(dx * k * 0.3, k * 0.72, dz * k * 0.3, r * 1.15, c, 0.62, t); s.ico(-dx * r * 0.5, k * 1.02, -dz * r * 0.5, r * 0.85, shade(c, 1.2), 0.6, t + 1.12);
}

// ---- what it puts along the streets ----------------------------------------------------------------
// A wall of stacked red stone, and the piers that end it.
function rrkWallAt(s: Batch, len: number, pier: number, rnd: () => number) {
  let x = -len / 2;
  for (let i = 0; x < len / 2 - 0.2; i++) {
    const w = Math.min(len / 2 - x, 1.5 + rnd() * 1.6), y = 0.85 + rnd() * 0.04;
    s.span(x, -0.4 - 0.03 * (i % 2), -0.24 - rnd() * 0.05, x + w - 0.02, CURB_H + y, 0.22 + 0.03 * (i % 2), RRK_STONE[i % 4]); x += w;   // (no face of one stone lies in its neighbour's plane)
  }
  s.aux.set(0, 0, -5); s.span(-len / 2 - 0.03, CURB_H + 0.84, -0.33, len / 2 + 0.03, CURB_H + 0.95, 0.31, RRK_AMBER); s.aux.set(0, 0, -1);   // (a line of light under the coping)
  s.span(-len / 2 - 0.06, CURB_H + 0.94, -0.36, len / 2 + 0.06, CURB_H + 1.1, 0.34, 0xe0a578);
  for (const e of pier === 2 ? [-1, 1] : pier ? [pier] : []) {
    const px = e * (len / 2 + 0.4);
    s.span(px - 0.46, -0.48, -0.46, px + 0.46, CURB_H + 0.9, 0.46, RRK_STONE[0]); s.span(px - 0.42, CURB_H + 0.9, -0.42, px + 0.42, CURB_H + 1.6, 0.42, RRK_STONE[2]);
    s.span(px - 0.54, CURB_H + 1.6, -0.54, px + 0.54, CURB_H + 1.78, 0.54, 0xe0a578);
    rrkLantern(s, px, CURB_H + 2.04, 0, 1.15);
  }
}
// The gallery's pieces: a glazed pot of agave, a copper sun on a post, a ribbon of rusted steel, and
// stacked stones, each on a lit stone.
function rrkArtAt(s: Batch, kind: number, seed: number) {
  s.aux.set(0, 0, -6); s.box(0, CURB_H + 0.1, 0, 1.7, 0.2, 1.7, 0xd98a4a); s.aux.set(0, 0, -1);
  s.box(0, CURB_H + 0.4, 0, 1.5, 0.5, 1.5, 0xe0b48c);
  const y = CURB_H + 0.65;
  if (kind === 0) {
    s.lathe("rrkPot", [[0.5, 0], [0.95, 0.35], [1, 0.6], [0.62, 0.88], [0.74, 1]], 0, y, 0, 0.8, 1.5, [0x1f8f8c, 0x2a5f9a, 0xe0a030][seed % 3], 9);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; s.cone(Math.cos(a) * 0.4, y + 2, Math.sin(a) * 0.4, 0.16, 1.4, 0x8fb89a, 3, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  } else if (kind === 1) {
    s.cyl(0, y + 0.9, 0, 0.1, 1.8, RRK_TIMBER, 5);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, R = i % 2 ? 1.5 : 1.2; for (const k of [-1, 1]) s.tri(Math.cos(a - 0.2) * 0.8, y + 2.5 + Math.sin(a - 0.2) * 0.8, k * 0.05, Math.cos(a + 0.2) * 0.8, y + 2.5 + Math.sin(a + 0.2) * 0.8, k * 0.05, Math.cos(a) * R, y + 2.5 + Math.sin(a) * R, 0, 0xe8923a, [0, 0, k], false); }
    s.aux.set(0, 0, -6); s.cyl(0, y + 2.5, 0, 0.82, 0.16, 0xffb347, 12, Math.PI / 2); s.aux.set(0, 0, -1);
  } else if (kind === 2) {
    for (let i = 0; i < 9; i++) s.boxR(Math.sin(i * 0.8) * 0.45, y + 0.2 + i * 0.36, Math.cos(i * 0.8) * 0.45, 0.95, 0.44, 0.14, i % 2 ? 0xc8602a : 0xa84a22, 0, i * 0.8, 0.22);
  } else for (let i = 0, h = y; i < 5; i++) { const r = 0.78 - i * 0.12; s.ico(0.08 * (i % 2 ? 1 : -1), h + r * 0.5, 0, r, [0xe8b23c, 0x1f8f8c, 0xd9542e, 0xf0e2c0, 0x2a5f9a][(i + seed) % 5], 0.62, i * 1.3); h += r * 0.95; }
}
// A trail sign: a painted board in a timber frame between two stones.
function rrkSignAt(s: Batch, art: number) {   // (2.45 m tall: the camera can ride over the pavement's edge from 2.6 m up)
  for (const k of [-1, 1]) { s.box(k * 1.75, CURB_H + 1, 0, 0.24, 2.6, 0.24, RRK_TIMBER); s.ico(k * 1.85, CURB_H + 0.15, 0, 0.55, RRK_STONE[k + 1], 0.7, k); }
  s.boxR(0, CURB_H + 2.28, 0, 4.3, 0.16, 0.9, 0x7a4a30, 0.12, 0, 0);
  s.box(0, CURB_H + 1.28, 0, 3.4, 1.9, 0.16, RRK_TIMBER);
  const y0 = CURB_H + 0.4, y1 = CURB_H + 2.16, t = panelTile("desert-red-rock", "lit", art);
  s.quad([1.6, y0, -0.11], [-1.6, y0, -0.11], [-1.6, y1, -0.11], [1.6, y1, -0.11], 0xffffff, t);
  s.quad([-1.6, y0, 0.11], [1.6, y0, 0.11], [1.6, y1, 0.11], [-1.6, y1, 0.11], 0xffffff, t);
}

// A painted canyon: a sunset sky, a low sun, and two rows of mesas before it, w by h. P gives the point u
// across (0 at the left as it is looked at), y up and d out from the wall. It keeps its colour after dark, unless `tag` leaves it to the lamps.
function rrkMural(s: Batch, P: (u: number, y: number, d: number) => RrkP, w: number, h: number, seed: number, tag = -6) {
  const q = (u0: number, u1: number, y0: number, y1: number, d: number, c: number, in0 = 0, in1 = in0) => s.quad(P(u0 * w, y0 * h, d), P(u1 * w, y0 * h, d), P((u1 - in1) * w, y1 * h, d), P((u0 + in0) * w, y1 * h, d), c, tag);
  const k = hash2(seed, 2, 3, 0), m = 0.1 + 0.4 * k, u = m < 0.3 ? m + 0.56 : m - 0.16;   // (the near mesa starts at m, and the sun stands clear of it)
  q(0, 1, 0, 0.42, 0, 0xe88a48); q(0, 1, 0.42, 0.7, 0, 0xd8653c); q(0, 1, 0.7, 1, 0, 0x2a8f94);
  q(u - 0.13, u + 0.13, 0.42, 0.62, 0.02, 0xf6d88a, 0.05); q(u - 0.08, u + 0.08, 0.62, 0.7, 0.02, 0xf6d88a, 0.05);
  q(0, 0.36, 0.2, 0.4 + 0.1 * k, 0.04, 0x9a4a3c, 0, 0.06); q(0.62, 1, 0.2, 0.52 - 0.1 * k, 0.04, 0x9a4a3c, 0.06, 0);
  q(m, m + 0.4, 0.14, 0.36, 0.06, 0xa83e22, 0.07); q(m + 0.07, m + 0.33, 0.36, 0.58, 0.06, 0x7c2c1c, 0.02);
  q(0, 1, 0, 0.16, 0.08, 0x5a2218);
  s.aux.set(0, 0, -1);
}

// A framed picture, w by h, on a wall: P gives the point u across (0 at the left as it is looked at), y up
// from its foot and d out from the wall. Its kinds are a canyon at sunset, a mesa under the moon, an arch
// over a river, a sun with its rays, balloons, a tent under the stars, and a slot canyon.
const RRK_KINDS = 7;
function rrkFramed(s: Batch, P: (u: number, y: number, d: number) => RrkP, w: number, h: number, kind: number, seed: number) {
  const e = 0.12, F = (u: number, v: number, d: number) => P(u * (w + 2 * e) - e, v * (h + 2 * e) - e, d * 0.1), O = (u: number, v: number, d: number) => P(u, v, 0.12 + d * 0.4);
  for (const [a, b, c, d] of [[[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]] as RrkP[][]) s.quad(F(...a), F(...b), F(...c), F(...d), 0xe8b484, -1);
  if (kind === 0) { rrkMural(s, O, w, h, seed); return; }
  // (Each piece is four corners as shares of the picture, from its lower left round by the right.)
  const q = (d: number, c: number, ...p: number[]) => s.quad(O(p[0] * w, p[1] * h, d), O(p[2] * w, p[3] * h, d), O(p[4] * w, p[5] * h, d), O(p[6] * w, p[7] * h, d), c, -6);
  const box = (d: number, c: number, a: number, b: number, e: number, f: number, in0 = 0) => q(d, c, a, b, e, b, e - in0, f, a + in0, f);
  const j = 0.12 * hash2(seed, 4, 1, 3), stars = (l: number[][]) => { for (const [a, b] of l) box(0.04, 0xf0d890, a, b, a + 0.03, b + 0.05); };
  if (kind === 1) {
    box(0, 0x34549c, 0, 0, 1, 0.5); box(0, 0x24397c, 0, 0.5, 1, 1);
    box(0.04, 0xf6ead0, 0.66 + j, 0.62, 0.8 + j, 0.86); box(0.04, 0xf6ead0, 0.63 + j, 0.68, 0.83 + j, 0.8);
    stars([[0.1, 0.84], [0.28, 0.7], [0.44, 0.88], [0.54, 0.64]]);
    box(0.08, 0xc8553a, 0.1 + j, 0.16, 0.58 + j, 0.4, 0.08); box(0.08, 0xa43c28, 0.2 + j, 0.4, 0.48 + j, 0.58, 0.02); box(0.12, 0x6a2a38, 0, 0, 1, 0.18);
  } else if (kind === 2) {
    box(0, 0x58b4b8, 0, 0.3, 1, 1); box(0, 0xe8a45c, 0, 0, 1, 0.3);
    box(0.04, 0xb8482c, 0.14, 0.2, 0.32, 0.56); box(0.04, 0xb8482c, 0.68, 0.2, 0.86, 0.56);
    q(0.04, 0xcc5c36, 0.14, 0.56, 0.32, 0.56, 0.44, 0.7, 0.3, 0.88); q(0.04, 0xd86a3e, 0.44, 0.7, 0.56, 0.7, 0.7, 0.88, 0.3, 0.88); q(0.04, 0xcc5c36, 0.56, 0.7, 0.68, 0.56, 0.86, 0.56, 0.7, 0.88);
    q(0.08, 0x1f8f94, 0.22, 0, 0.6, 0, 0.56, 0.16, 0.4, 0.16); q(0.08, 0x1f8f94, 0.4, 0.16, 0.56, 0.16, 0.54, 0.32, 0.47, 0.32);
  } else if (kind === 3) {
    box(0, 0xf2b040, 0, 0, 1, 1);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (i + 0.2) / 7, b = Math.PI * (i + 0.8) / 7, R = 0.94; q(0.04, 0xe0602c, 0.5, 0.14, 0.5 + 0.5 * Math.cos(a), 0.14 + R * 0.86 * Math.sin(a), 0.5 + 0.5 * Math.cos((a + b) / 2), 0.14 + R * 0.9 * Math.sin((a + b) / 2), 0.5 + 0.5 * Math.cos(b), 0.14 + R * 0.86 * Math.sin(b)); }
    box(0.08, 0xfbeec4, 0.34, 0.14, 0.66, 0.46, 0.07); box(0.12, 0x9c3420, 0, 0, 1, 0.18);
  } else if (kind === 4) {
    box(0, 0xe8a878, 0, 0, 1, 1); box(0.04, 0xd98050, 0.5, 0.14, 1, 0.34, 0.06); box(0.08, 0xb8482c, 0, 0, 1, 0.16);
    for (const [c, y, k, a, b] of [[0.34 + j, 0.36, 1, 0xd03a24, 0x1f8f94], [0.8, 0.52, 0.55, 0xf0a020, 0xd03a24]]) {
      q(0.08, a, c - 0.06 * k, y, c + 0.06 * k, y, c + 0.2 * k, y + 0.3 * k, c - 0.2 * k, y + 0.3 * k); box(0.08, a, c - 0.2 * k, y + 0.3 * k, c + 0.2 * k, y + 0.56 * k, 0.1 * k);
      box(0.12, b, c - 0.06 * k, y, c + 0.06 * k, y + 0.56 * k); box(0.12, 0x6a3a20, c - 0.04 * k, y - 0.12 * k, c + 0.04 * k, y - 0.03 * k);
    }
  } else if (kind === 5) {
    box(0, 0x5c3a80, 0, 0, 1, 1); box(0.04, 0x3c2a60, 0.5 + j, 0.2, 1, 0.5, 0.06); stars([[0.12, 0.8], [0.3, 0.9], [0.62, 0.84], [0.84, 0.72]]);
    box(0.04, 0x7a3430, 0, 0, 1, 0.2); q(0.08, 0xf08a30, 0.14, 0.14, 0.76, 0.14, 0.46, 0.74, 0.44, 0.74); q(0.12, 0xffe49a, 0.36, 0.14, 0.54, 0.14, 0.455, 0.56, 0.445, 0.56);
  } else {
    box(0, 0xffd880, 0, 0, 1, 1); q(0.04, 0xe07840, 0, 0, 0.46, 0, 0.36, 1, 0, 1); q(0.04, 0xe07840, 0.6, 0, 1, 0, 1, 1, 0.56, 1);
    q(0.08, 0xa83e22, 0, 0, 0.34, 0, 0.2 + j, 1, 0, 1); q(0.08, 0x8c3020, 0.72, 0, 1, 0, 1, 1, 0.78 - j, 1); q(0.12, 0x1f8f94, 0.3, 0, 0.74, 0, 0.55, 0.3, 0.49, 0.3);
  }
}
// The kind of the picture at a place on a wall. No two from 2.4 to 14.4 m apart along one line are alike.
// (x, z) is a point on the wall in the world and rot is the turn of its frame.
export const rrkKind = (x: number, z: number, rot: number) => { const i = Math.floor((x * Math.cos(rot) - z * Math.sin(rot)) / 2.4) * 3; return ((i % RRK_KINDS) + RRK_KINDS) % RRK_KINDS; };
// A framed picture on a wall that faces local -z, its middle at x and its foot at y0.
const rrkPicture = (s: Batch, x: number, y0: number, z0: number, w: number, h: number, kind: number, seed: number) => rrkFramed(s, (u, v, d) => [x + w / 2 - u, y0 + v, z0 - d], w, h, kind, seed);

// ---- what hangs on the buildings of its streets (tools/streetledges.ts) --------------------------------
// The emblems of its shops' signs, each a few pieces [colour, corners...] on a board 1 by 1, seen from in front: a mountain, a sun, a cup, a boot, a book, a loaf,
// a camera, a gem, a leaf, a lantern, a hat and a key.
const RRK_CREAM = 0xf4e2b8, RRK_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  [[RRK_CREAM, 0.1, 0.22, 0.62, 0.22, 0.4, 0.78, 0.34, 0.78], [0xe0602c, 0.42, 0.22, 0.92, 0.22, 0.72, 0.6, 0.66, 0.6]],
  [[0xf2b040, 0.3, 0.38, 0.7, 0.38, 0.7, 0.62, 0.3, 0.62], [0xf2b040, 0.38, 0.3, 0.62, 0.3, 0.62, 0.7, 0.38, 0.7], [RRK_CREAM, 0.47, 0.74, 0.53, 0.74, 0.53, 0.92, 0.47, 0.92], [RRK_CREAM, 0.47, 0.08, 0.53, 0.08, 0.53, 0.26, 0.47, 0.26], [RRK_CREAM, 0.08, 0.47, 0.26, 0.47, 0.26, 0.53, 0.08, 0.53], [RRK_CREAM, 0.74, 0.47, 0.92, 0.47, 0.92, 0.53, 0.74, 0.53]],
  [[RRK_CREAM, 0.26, 0.24, 0.6, 0.24, 0.66, 0.6, 0.2, 0.6], [RRK_CREAM, 0.66, 0.34, 0.8, 0.34, 0.8, 0.54, 0.66, 0.54], [0xe0602c, 0.32, 0.68, 0.38, 0.68, 0.42, 0.86, 0.36, 0.86], [0xe0602c, 0.48, 0.68, 0.54, 0.68, 0.58, 0.86, 0.52, 0.86]],
  [[0xd99a4a, 0.34, 0.24, 0.58, 0.24, 0.58, 0.84, 0.34, 0.84], [0xd99a4a, 0.58, 0.24, 0.84, 0.24, 0.8, 0.44, 0.58, 0.5], [RRK_CREAM, 0.3, 0.14, 0.88, 0.14, 0.88, 0.24, 0.3, 0.24]],
  [[RRK_CREAM, 0.12, 0.26, 0.49, 0.2, 0.49, 0.72, 0.12, 0.78], [0xe8c890, 0.51, 0.2, 0.88, 0.26, 0.88, 0.78, 0.51, 0.72]],
  [[0xd99a4a, 0.14, 0.3, 0.86, 0.3, 0.8, 0.58, 0.2, 0.58], [0xe8b46a, 0.2, 0.58, 0.8, 0.58, 0.66, 0.72, 0.34, 0.72]],
  [[RRK_CREAM, 0.14, 0.26, 0.86, 0.26, 0.86, 0.66, 0.14, 0.66], [RRK_CREAM, 0.36, 0.66, 0.64, 0.66, 0.6, 0.78, 0.4, 0.78], [0x1f8f8c, 0.38, 0.34, 0.62, 0.34, 0.62, 0.58, 0.38, 0.58]],
  [[0x58c4c0, 0.5, 0.18, 0.5, 0.18, 0.86, 0.58, 0.14, 0.58], [0xa8e4dc, 0.14, 0.58, 0.86, 0.58, 0.7, 0.78, 0.3, 0.78]],
  [[0x9ac46a, 0.24, 0.2, 0.62, 0.3, 0.84, 0.82, 0.3, 0.6], [RRK_CREAM, 0.14, 0.12, 0.2, 0.1, 0.62, 0.6, 0.58, 0.62]],
  [[0xffc070, 0.36, 0.26, 0.64, 0.26, 0.64, 0.62, 0.36, 0.62], [RRK_CREAM, 0.28, 0.62, 0.72, 0.62, 0.56, 0.8, 0.44, 0.8], [RRK_CREAM, 0.3, 0.16, 0.7, 0.16, 0.7, 0.26, 0.3, 0.26]],
  [[0xd99a4a, 0.08, 0.32, 0.92, 0.32, 0.84, 0.42, 0.16, 0.42], [0xd99a4a, 0.3, 0.42, 0.7, 0.42, 0.62, 0.76, 0.38, 0.76], [0xe0602c, 0.3, 0.42, 0.7, 0.42, 0.68, 0.5, 0.32, 0.5]],
  [[RRK_CREAM, 0.14, 0.46, 0.4, 0.46, 0.4, 0.76, 0.14, 0.76], [RRK_CREAM, 0.4, 0.56, 0.9, 0.56, 0.9, 0.66, 0.4, 0.66], [RRK_CREAM, 0.74, 0.4, 0.82, 0.4, 0.82, 0.56, 0.74, 0.56]],
];
// An emblem on a board: P gives the point u across, v up and d out of it (0 to 1, and m).
const rrkEmblem = (s: Batch, P: (u: number, v: number, d: number) => RrkP, k: number) => RRK_EMBLEMS[k].forEach(([c, a, b, e, f, g, h, i, j], n) => { const d = 0.03 + 0.012 * n; s.quad(P(a, b, d), P(e, f, d), P(g, h, d), P(i, j, d), c, -5); });
// The pieces of a rrkFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
const RRK_HUNG: ((s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void)[] = [
  (s, w, a, e, y0, y1, o, v) => rrkPicture(s, w / 2 - (a + e) / 2, y0, -o, e - a, y1 - y0, v % RRK_KINDS, v),
  // A long board of carved timber with an emblem at each end and a bar of pale letters' height between, under a hooded lamp.
  (s, w, a, e, y0, y1, o, v) => {
    const x0 = w / 2 - e, x1 = w / 2 - a, h = y1 - y0, c = RRK_BOARDS[Math.floor(v / RRK_SIGNS) % RRK_BOARDS.length];
    rrkSlab(s, x0, x1, y0, y1, -o - 0.1, -o, shade(c, 0.7)); s.quad([x1 - 0.07, y0 + 0.07, -o - 0.112], [x0 + 0.07, y0 + 0.07, -o - 0.112], [x0 + 0.07, y1 - 0.07, -o - 0.112], [x1 - 0.07, y1 - 0.07, -o - 0.112], c, -1);
    const mid = (x0 + x1) / 2; rrkEmblem(s, (u, q, d) => [mid + h * (0.5 - u), y0 + q * h, -o - 0.1 - d], v % RRK_SIGNS);
    // (Carved lines run from the emblem to the ends.)
    for (const k of [-1, 1]) for (const q of [0.36, 0.6]) { const p = mid + k * h * 0.62, r = k < 0 ? x0 + 0.25 : x1 - 0.25; if ((r - p) * k > 0.3) { const [l, t] = [Math.min(p, r), Math.max(p, r)]; s.quad([t, y0 + h * q, -o - 0.125], [l, y0 + h * q, -o - 0.125], [l, y0 + h * (q + 0.07), -o - 0.125], [t, y0 + h * (q + 0.07), -o - 0.125], RRK_CREAM, -5); } }
    rrkSlab(s, mid - 0.7, mid + 0.7, y1 + 0.1, y1 + 0.18, -o - 0.42, -o, RRK_COPPER); s.quad([mid + 0.6, y1 + 0.09, -o - 0.4], [mid + 0.6, y1 + 0.09, -o - 0.12], [mid - 0.6, y1 + 0.09, -o - 0.12], [mid - 0.6, y1 + 0.09, -o - 0.4], RRK_AMBER, -5);
  },
  // A sign that hangs from an iron bracket over the pavement, its emblem on both sides.
  (s, w, a, _e, y0, y1, o, v) => {
    const x = w / 2 - a, h = y1 - y0, c = RRK_BOARDS[Math.floor(v / RRK_SIGNS) % RRK_BOARDS.length], z0 = -o - 0.16, z1 = z0 - h;
    s.box(x, y1 + 0.16, (z1 - o) / 2, 0.07, 0.08, h + 0.3, 0x2a2a2a); for (const z of [z0 - h * 0.2, z1 + h * 0.2]) s.box(x, y1 + 0.06, z, 0.04, 0.14, 0.04, 0x2a2a2a);
    s.box(x, (y0 + y1) / 2, (z0 + z1) / 2, 0.12, h, h, c); for (const k of [-1, 1]) rrkEmblem(s, (u, q, d) => [x + k * (0.05 + d), y0 + q * h, k < 0 ? z1 + u * h : z0 - u * h], v % RRK_SIGNS);
  },
  (s, w, a, _e, y0, _y1, o) => rrkLantern(s, w / 2 - a, y0, -o - 0.24, 0.8),
];

// A dock's wall has the rock's bands painted over its doors, and a pier of red stone with a lantern at each
// end. A canyon is painted over each door no truck uses. A trail sign's picture hangs on each of the others,
// flat enough for the dark of the open door (dockfx.ts) to rise in front of it. The walls at the
// building's ends have pictures low along them, and so has the shop's wall beside a shallow dock's yard.
function rrkDockAt(s: Batch, L: DockLayout) {
  const y = DOCK_PLATFORM + dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.round(L.look * 99);
  const at = (a: number, y: number, n: number): RrkP => { const [x, z] = frontPt(L.side, a, n); return [x, y, z]; };
  [0xa8452a, 0xe8b484, 0xc65a33].forEach((c, i) => fspan(s, L.side, L.a0 + 0.5, L.a1 - 0.5, y + 1.02 + i * 0.4, y + 1.42 + i * 0.4, L.wall - 0.066, L.wall + 0.02, c));   // (proud of the posts on some walls, and its back inside the wall)
  // (A canyon is on the first unused door past each end of those that trucks use. Doors
  // between those stay plain.)
  const ends = [Math.min(...used) - 1, Math.max(...used) + 1], free = L.bays.some((_, i) => ends.includes(i));
  L.bays.forEach((b, i) => {
    const P = (u: number, y: number, d: number) => at(b + dw - u, DOCK_PLATFORM + 0.02 + y, L.wall - 0.12 - d), h = Math.min(dockDoorH(L) - 0.5, dw * 1.12);
    if (ends.includes(i)) rrkMural(s, P, dw * 2, dockDoorH(L), i + v);
    else if (!free && i === used[0]) s.quad(P(0.06, 0.3, 0), P(dw * 2 - 0.06, 0.3, 0), P(dw * 2 - 0.06, 0.3 + h, 0), P(0.06, 0.3 + h, 0), 0xffffff, panelTile("desert-red-rock", "lit", (v + i) % 4));
  });
  // (On a wall at `a` that faces side e: one picture w by h from n0 in, where it ends before n1, `y0` up.)
  const hang = (a: number, e: number, n0: number, n1: number, w: number, h: number, y0: number) => { if (n0 + w < n1) rrkFramed(s, (u, y, d) => at(a + e * d, y0 + y, e < 0 ? n0 + u : n0 + w - u), w, h, v % RRK_KINDS, v); };
  if (!L.deep) hang(L.a1, -1, 3, L.edge - 0.8, 4.8, 2.4, CURB_H + 1);
  for (const e of L.deep ? [-1, 1] : [-1]) hang(e < 0 ? L.a0 : L.a1, e, L.wall + 1, 38, 3.4, 1.9, CURB_H + 0.5);
  for (const [a, k] of [[L.a0, 1], [L.a1, -1]]) {
    fspan(s, L.side, Math.min(a, a + k * 0.5), Math.max(a, a + k * 0.5), DOCK_PLATFORM, y + 2.4, L.wall - 0.3, L.wall - 0.003, RRK_STONE[1]);
    const [x, , z] = at(a + k * 0.25, 0, L.wall - 0.55); rrkLantern(s, x, y - 0.1, z, 1.1);
  }
}

// ---- its movers ------------------------------------------------------------------------------------
// Hot-air balloons on tethers over three fields. Each rises and sinks over three minutes out of step
// with the others, and after dark they stay low and glow.
const RRK_FIELDS_AT: [number, number][] = [[-152, 228], [60, 320], [-268, 130]];
const RRK_BALLOON: [number, number][] = [[0.2, 0], [0.5, 0.14], [0.84, 0.36], [1, 0.6], [0.9, 0.8], [0.58, 0.94], [0, 1]];
function rrkBalloon(b: Batch, cols: number[]) {
  b.box(0, 0.6, 0, 1.6, 1.2, 1.6, 0x7a4e30); for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) b.box(x * 1.2, 2.6, z * 1.2, 0.08, 3, 0.08, 0x3a2a20);
  b.aux.set(0, 0, -6);
  const n = 12, P = (k: number, i: number): RrkP => { const a = i / n * Math.PI * 2, [r, y] = RRK_BALLOON[k]; return [Math.cos(a) * r * 6, 4 + y * 13.5, Math.sin(a) * r * 6]; };
  for (let k = 0; k + 1 < RRK_BALLOON.length; k++) for (let i = 0; i < n; i++) b.quad(P(k, i + 1), P(k, i), P(k + 1, i), P(k + 1, i + 1), k === 2 ? cols[2] : cols[i % 2], -6);
  b.aux.set(0, 0, -1);
}
function rrkMovers(): CityMover[] {
  const cols = [[0x148a86, 0xf0701c, 0xf6ead0], [0xf2a81c, 0xc8281c, 0xf6ead0], [0xc8281c, 0x148a86, 0xf2a81c]];
  return cols.map((c, i): CityMover => ({
    draw: (b) => rrkBalloon(b, c), reach: 420,
    pose(t, _i, p) { const [x, z] = RRK_FIELDS_AT[i], u = 0.5 - 0.5 * Math.cos((t / 180 + i / 3) * Math.PI * 2); p.x = x + Math.sin(t / 23 + i) * 1.2; p.z = z + Math.cos(t / 29 + i) * 1.2; p.y = 17 + u * 20; p.yaw = t / 40 + i; },
  }));
}

export const RRK_DRESS: CityDress = {
  draws: {
    rrkTree(r, g, s, rnd) {
      if (r.pit) g.box(0, CURB_H + 0.0125, 0, 1.4, 0.025, 1.4, 0x7a4630);
      pavementObstacle(0, 0, 0.45, PK.tree);
      rrkTree(s, r.h as number, r.r as number, r.g as number, rnd);
    },
    rrkSage(r, _g, s, rnd) { for (let i = 0; i < (r.n as number); i++) { const k = 0.45 + rnd() * 0.4, a = rnd() * 6.28, d = i ? 1 + rnd() * 1.4 : 0; s.ico(Math.cos(a) * d, CURB_H + k * 0.35, Math.sin(a) * d, k, [0x9aa88a, 0x869a7c, 0xc2b45a][i % 3], 0.8, a); } },
    rrkRock(r, _g, s, rnd) { const k = r.r as number, a = rnd() * 6.28; s.ico(0, k * 0.3, 0, k, RRK_STONE[Math.floor(rnd() * 4)], 0.75, a); if (k > 1) s.ico(Math.cos(a) * k * 1.1, k * 0.12, Math.sin(a) * k * 1.1, k * 0.5, RRK_STONE[1], 0.8, a + 1); },
    rrkHoodoo(r, _g, s, rnd) { const h = r.h as number; if (r.stand) pavementObstacle(0, 0, h * 0.24); rrkPillar(s, 0, 0, h, Math.floor(rnd() * 999), h > 6 ? 9 : 7); },
    rrkWall(r, _g, s, rnd) { rrkWallAt(s, r.len as number, (r.pier as number | undefined) ?? 0, rnd); },
    rrkFin(r, _g, s, rnd) { const k = Math.floor(rnd() * 999), len = r.len as number, h = r.h as number; rrkFinAt(s, 0, 0, len, h, k); s.ico(len * 0.42, 0.5, -2.4, 1.1, RRK_STONE[1], 0.7, k); },
    rrkSign(r, _g, s) { rrkSignAt(s, r.art as number); },
    rrkPanel(r, _g, s, rnd) { rrkPicture(s, 0, r.y as number, 0, r.w as number, r.h as number, r.kind as number, Math.round(rnd() * 99)); },
    rrkDock(r, _g, s) { rrkDockAt(s, r.L as DockLayout); },
    rrkArt(r, _g, s, rnd) { rrkArtAt(s, r.kind as number, Math.floor(rnd() * 99)); },
    // A banner on a tall post: cloth that waves, by the lamp batch's shader.
    rrkBanner(r, _g, s) {
      pavementObstacle(0, 0, 0.18);
      s.cyl(0, CURB_H + 2.9, 0, 0.09, 5.8, RRK_TIMBER, 5); rrkLantern(s, 0, CURB_H + 5.95, 0);
      const L = DC.lamps, c = [0x1f9a94, 0xe8632c, 0xf0c040][r.c as number];
      for (let i = 0; i < 4; i++) { L.aux.set(i * 0.3 + 0.2, FLAG_WAVE, Math.PI / 2); L.box(i * 0.34 + 0.28, CURB_H + 4.3, 0, 0.334, 2.3 - i * 0.22, 0.04, i === 1 ? 0xf6ead0 : c); }
      L.aux.set(0, 0, -1);
    },
    // Lanterns on a wire between two posts of timber.
    rrkLights(r, _g, s) {
      const half = r.half as number;
      for (const z of [-half, half]) { pavementObstacle(0, z, 0.2); s.cyl(0, CURB_H + 3.85, z, 0.12, 7.7, RRK_TIMBER, 5); s.box(0, CURB_H + 0.5, z, 0.5, 1, 0.5, RRK_STONE[1]); }
      cityString(s, 0, CURB_H + 7.6, -half, 0, CURB_H + 7.6, half, { hang: "lantern", colors: [0xffa23c, 0xff6a3a, 0xffd070], every: 1.9, size: 0.85, sag: 0.6 });
      overhead(-0.6, -half + 0.4, 0.6, half - 0.4, true);
    },
    // A quarry's yard: sawn blocks, a stack of slabs, or the timber derrick that lifts them.
    rrkQuarry(r, _g, s, rnd) {
      if (r.kind === 0) {   // (the upper blocks on amber-lit battens)
        for (let i = 0; i < 5; i++) s.box((i % 3 - 1) * 2.5, CURB_H + (i < 3 ? 0.8 : 2.35), (rnd() - 0.5) * 0.5, 2.2, i < 3 ? 1.6 : 1.1, 1.9, RRK_STONE[i % 3], 0.06 * (rnd() - 0.5));
        s.aux.set(0, 0, -5); s.box(-1.25, CURB_H + 1.7, 0, 4.9, 0.2, 1.5, RRK_AMBER); s.aux.set(0, 0, -1);
      }
      else if (r.kind === 1) for (let i = 0; i < 7; i++) s.box(0.1 * (i % 2), CURB_H + 0.2 + i * 0.34, 0, 3.6, 0.26, 2, i % 3 ? 0xd98050 : 0xe8a878);
      else {
        for (const [x, z] of [[-1.6, -1.3], [1.6, -1.3], [0, 1.6]]) s.boxR(x / 2, CURB_H + 5.6, z / 2, 0.34, 11.4, 0.34, RRK_TIMBER, -z / 11.5, 0, x / 11.5);
        s.boxR(2.9, CURB_H + 8, 0, 8.6, 0.3, 0.3, 0x7a5034, 0, 0, 0.5); s.box(6.5, CURB_H + 7, 0, 0.07, 6, 0.07, 0x2a2420); s.box(6.5, CURB_H + 3.4, 0, 2, 1.3, 1.4, RRK_STONE[1]);
        s.aux.set(0, 0, -6); s.box(0, CURB_H + 11.5, 0, 0.5, 0.5, 0.5, 0xff5030); s.aux.set(0, 0, -1);
      }
    },
    rrkFront(r, _g, s) { const w = r.w as number, P = r.p as number[]; for (let i = 0; i < P.length; i += 7) { const [k, a, e, y0, y1, o, v] = P.slice(i, i + 7); RRK_HUNG[k](s, w, a, e, CURB_H + y0, CURB_H + y1, o + 0.02, v); } },
    // One wall of the Narrows, its face to local -z: three fins that lean together with slots between.
    rrkNarrows(r, _g, s, rnd) { const len = r.len as number, h = r.h as number, k = Math.floor(rnd() * 99); for (let i = 0; i < 4; i++) rrkFinAt(s, (i - 1.5) * len / 4, 2.4 * (i % 2), len / 4 + 3, h * (0.74 + 0.26 * hash2(i, k, 1, 1)), k + i, 12); },
  },
  // A works has red stone at its corners, one picture at eye level on the longer side of its door, and now and then a chimney.
  trim: {
    lotBuilding(r, _g, s, rnd, t) {
      const w = t.x1 - t.x0, bays = Math.max(1, Math.round(w / BAY));
      // (Where city.ts DRAW.lotBuilding puts the door.)
      const door = bays > 1 ? t.x0 + w * Math.round(bays / 2) / bays : (t.x0 + t.x1) / 2, [ox, oz, rot] = r.at ?? [0, 0, 0], kind = (x: number) => rrkKind(ox + x * Math.cos(rot), oz - x * Math.sin(rot), rot);
      for (const x of [t.x0 + 0.3, t.x1 - 0.3]) rrkSlab(s, x - 0.28, x + 0.28, CURB_H, Math.min(t.top - 0.2, 3.1), t.z0 - 0.13, t.z0, RRK_STONE[(x * 10 & 1)]);
      const [a, b] = t.x1 - door > door - t.x0 ? [door + 1.7, t.x1 - 0.8] : [t.x0 + 0.8, door - 1.7], pw = Math.min(5.4, b - a - 0.4);
      if (pw > 1.5) rrkPicture(s, a + (b - a) * 0.5 / Math.max(1, Math.floor((b - a + 1.6) / 7)), CURB_H + 1, t.z0, pw, Math.min(2.5, pw * 0.8), kind(a), Math.round(rnd() * 99));
      if (rnd() < 0.4) s.box(t.x0 + 1.5, t.top + 0.9, (t.z0 + t.z1) / 2, 1.1, 2.2, 1.1, RRK_STONE[1]);
    },
  },
  // (Its shops and houses on lots are a history's buildings, so what comes here is a house on a slope.)
  building(s, R, b, rnd) { drawHillHouse("rockhill", s, R, b, rnd); },
  // A streetlight is a rusted post on a stone foot, with an amber lamp under a copper shade.
  lamp(s, x, z, hx, hz) {
    s.box(x, CURB_H + 0.35, z, 0.44, 0.9, 0.44, RRK_STONE[1], 0.3);
    s.cyl(x, 3.8, z, 0.1, 7.5, 0x7a3e26, 5);
    s.span(Math.min(x, hx) - 0.06, 7.4, Math.min(z, hz) - 0.06, Math.max(x, hx) + 0.06, 7.54, Math.max(z, hz) + 0.06, 0x7a3e26);
    s.cone(hx, 7.36, hz, 0.62, 0.4, RRK_COPPER, 6);
    s.aux.set(0, 0, -5); s.cyl(hx, 7.06, hz, 0.34, 0.22, RRK_AMBER, 6); s.aux.set(0, 0, -1);
  },
  marks: rrkMarks, markReach: 700,
  movers: rrkMovers,
  // Three rows of layered mesas with broken tops stand round the horizon, with a far arch and two spires. The
  // nearest row, the arch and the spires are lit from their feet after dark, the lit faces a little in front of the plain ones.
  backdrop(b, B) {
    const r = B.rnd, lit = (c: number, u: number) => rrkDim(c, 0.95 * Math.exp(-1.15 * u));   // (u: the height, as a share of the rock's)
    const mesa = (a: number, d: number, h: number, w: number, c: number, k: number, glow = false) => {
      const [x, z] = B.at(a, d), lay = (y0: number, y1: number, f: number, m: number) => {
        b.box(x, (y0 + y1) / 2, z, w * f, y1 - y0, w * 0.4, B.haze(shade(c, m), k), -a + Math.PI / 2);
        if (glow) B.glow.box(x, (y0 + y1) / 2, z, w * f + 0.5, y1 - y0, w * 0.4 + 4, lit(shade(c, m), (y0 + y1) / 2 / h), -a + Math.PI / 2);
      };
      lay(0, h * 0.34, 1.5, 0.82); lay(h * 0.34, h * 0.5, 1.16, 0.95); lay(h * 0.5, h * 0.8, 1, 1.08); lay(h * 0.8, h * 0.86, 1.01, 1.4); lay(h * 0.86, h, 0.97, 1);
    };
    B.fog();
    B.ridge(24, 52, 0xc98c74, B.R + 320);
    for (let i = 0; i < 16; i++) mesa((i + r() * 0.8) / 16 * Math.PI * 2, B.R + 190 + r() * 60, 60 + r() * 55, 110 + r() * 170, 0xb5674c, 0.4);
    for (let i = 0; i < 13; i++) mesa((i + r() * 0.8) / 13 * Math.PI * 2, B.R + r() * 60, 34 + r() * 50, 60 + r() * 110, 0xa84a30, 0.16, true);
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.28, [x, z] = B.at(a, B.R - 20), h = 60 + r() * 60, q = 7 + r() * 5;
      b.cyl(x, h / 2, z, q, h, B.haze(0xa84a30, 0.18), 6); b.cyl(x, h * 0.16, z, 24, h * 0.32, B.haze(0x8e3b24, 0.18), 7); b.box(x, h, z, 20, 8, 18, B.haze(0xd9774a, 0.18), a);
      B.glow.cyl(x, h * 0.16, z, 25, h * 0.32, lit(0xa84a30, 0.16), 7); B.glow.cyl(x, h * 0.48, z, q + 1, h * 0.32, lit(0xa84a30, 0.48), 6); B.glow.cyl(x, h * 0.8, z, q + 1, h * 0.32, lit(0xa84a30, 0.8), 6);
    }
    for (const a of [1.1, 4]) {   // (a natural arch, as two legs and the blocks between)
      for (let i = 0; i < 9; i++) {
        const u = (i - 4) / 4, y = 88 * Math.sqrt(1 - u * u * 0.86), [x, z] = B.at(a + u * 0.07, B.R - 40), leg = i === 0 || i === 8, at = leg ? 22 : y, tall = leg ? 66 : 24;
        b.box(x, at, z, 20, tall, 22, B.haze(i % 2 ? 0xa84a30 : 0xb85030, 0.16), -a + Math.PI / 2);
        B.glow.box(x, at, z, 20.6, tall + 0.6, 24, lit(0xb85030, at / 110), -a + Math.PI / 2);
      }
    }
  },
};
