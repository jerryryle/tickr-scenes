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
import { panelTile } from "../facadetiles.ts";
import type { Batch } from "../geom.ts";
import { fspan } from "../citykit.ts";
import { DOCK_PLATFORM, dockDoorH, dockUsedBays, type DockLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import { frontPt } from "../shapes.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { FLAG_WAVE } from "../signallamps.ts";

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
// Its opening, 23 m wide at the road and 15 m high, is wider than the pavements and clears the high
// camera. Outside, it is a fin of rock that steps down to either side, the longer shoulder to the west.
// `out` is how far a skin stands off it.
const RRK_RIM: [number, number][] = [[-35, -3], [-33, 5], [-29, 7], [-27, 13], [-22, 14.5], [-20, 20], [-14, 23], [-6, 24.4], [2, 23.6], [8, 25], [14, 23], [18, 17], [21, 15], [24, 8.5], [30, 6], [33, -3]];
function rrkArch(face: RrkFace, out = 0) {
  const n = RRK_RIM.length - 1, L = 5;
  const inner = (i: number): [number, number] => { const a = Math.PI * (1 - i / n), hw = 11.9 - out, c = Math.cos(a); return [Math.sign(c) * Math.abs(c) ** 0.85 * hw, i === 0 || i === n ? -3 : Math.max(0, Math.sin(a)) ** 0.62 * (15.6 - out)]; };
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
function rrkMarks(): CityMark[] {
  const butte = (B: RrkButte, skin: number, face: (seed: number, n: number, y: number) => RrkFace) => B.parts.forEach((p, i) => rrkStack({ ...p, x: B.at?.[i][0] ?? 0, z: B.at?.[i][1] ?? 0, y: 0, out: skin }, face(p.seed, p.n, i && B.name === "thumb" ? 9 : 0)));
  return [
    ...RRK_BUTTES.map((B): CityMark => ({
      name: B.name, at: [B.x, B.z, 0],
      draw(b) { butte(B, 0, (seed) => rrkRock(b, seed)); rrkScree(b, B.parts[0].seed, 14, 50, 60); },
      lights(b) { butte(B, 0.8, (seed, n, y) => rrkLit(b, seed, B.parts.length > 2 ? 2 : 6, n, y, 17)); },
    })),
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
    const w = Math.min(len / 2 - x, 1.5 + rnd() * 1.6), y = 0.78 + rnd() * 0.2;
    s.span(x, -0.4 - 0.03 * (i % 2), -0.24 - rnd() * 0.05, x + w - 0.02, CURB_H + y, 0.22 + 0.03 * (i % 2), RRK_STONE[i % 4]); x += w;   // (no face of one stone lies in its neighbour's plane)
  }
  s.aux.set(0, 0, -5); s.span(-len / 2, CURB_H + 0.84, -0.33, len / 2, CURB_H + 0.95, 0.31, RRK_AMBER); s.aux.set(0, 0, -1);   // (a line of light under the coping)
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
function rrkSignAt(s: Batch, art: number) {
  for (const k of [-1, 1]) { s.box(k * 2.2, CURB_H + 1.5, 0, 0.28, 3.4, 0.28, RRK_TIMBER); s.ico(k * 2.3, CURB_H + 0.2, 0, 0.7, RRK_STONE[k + 1], 0.7, k); }
  s.boxR(0, CURB_H + 3.35, 0, 5.4, 0.2, 1.1, 0x7a4a30, 0.16, 0, 0);
  s.box(0, CURB_H + 1.95, 0, 4.2, 2.5, 0.16, RRK_TIMBER);
  const y0 = CURB_H + 0.8, y1 = CURB_H + 3.1, t = panelTile("desert-red-rock", "lit", art);
  s.quad([2, y0, -0.11], [-2, y0, -0.11], [-2, y1, -0.11], [2, y1, -0.11], 0xffffff, t);
  s.quad([-2, y0, 0.11], [2, y0, 0.11], [2, y1, 0.11], [-2, y1, 0.11], 0xffffff, t);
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
      if (r.kind === 0) for (let i = 0; i < 5; i++) s.box((i % 3 - 1) * 2.5, CURB_H + 0.8 + Math.floor(i / 3) * 1.6, (rnd() - 0.5) * 0.5, 2.2, 1.6, 1.9, RRK_STONE[i % 3], 0.06 * (rnd() - 0.5));
      else if (r.kind === 1) for (let i = 0; i < 7; i++) s.box(0.1 * (i % 2), CURB_H + 0.2 + i * 0.34, 0, 3.6, 0.26, 2, i % 3 ? 0xd98050 : 0xe8a878);
      else {
        for (const [x, z] of [[-1.6, -1.3], [1.6, -1.3], [0, 1.6]]) s.boxR(x / 2, CURB_H + 5.6, z / 2, 0.34, 11.4, 0.34, RRK_TIMBER, -z / 11.5, 0, x / 11.5);
        s.boxR(2.9, CURB_H + 8, 0, 8.6, 0.3, 0.3, 0x7a5034, 0, 0, 0.5); s.box(6.5, CURB_H + 7, 0, 0.07, 6, 0.07, 0x2a2420); s.box(6.5, CURB_H + 3.4, 0, 2, 1.3, 1.4, RRK_STONE[1]);
        s.aux.set(0, 0, -6); s.box(0, CURB_H + 11.5, 0, 0.5, 0.5, 0.5, 0xff5030); s.aux.set(0, 0, -1);
      }
    },
    // One wall of the Narrows, its face to local -z: three fins that lean together with slots between.
    rrkNarrows(r, _g, s, rnd) { const len = r.len as number, h = r.h as number, k = Math.floor(rnd() * 99); for (let i = 0; i < 4; i++) rrkFinAt(s, (i - 1.5) * len / 4, 2.4 * (i % 2), len / 4 + 3, h * (0.74 + 0.26 * hash2(i, k, 1, 1)), k + i, 12); },
  },
  // Every shop has a timber porch over its windows with amber light under its edge, and red stone at
  // its corners. Houses have a stone chimney, a band of red stone at the foot and a copper lantern.
  trim: {
    lotBuilding(r, _g, s, rnd, t) {
      const w = t.x1 - t.x0, shop = r.use === "shop" || r.use === "pavilion";
      for (const x of [t.x0 + 0.3, t.x1 - 0.3]) rrkSlab(s, x - 0.34, x + 0.34, CURB_H, Math.min(t.top - 0.2, shop ? 4.3 : 3.1), t.z0 - 0.13, t.z0, RRK_STONE[(x * 10 & 1)], !shop);
      if (r.use === "house") for (const x of [t.x0 + 0.3, t.x1 - 0.3]) rrkSlab(s, x - 0.37, x + 0.37, CURB_H, CURB_H + 1.2, t.z0 - 0.17, t.z0, RRK_GLOW[1], true, -6);   // (a house's piers are lit from below after dark)
      if (shop) {
        // (The porch, its amber edge, two lanterns under it, and a foot of red stone each side of the door.)
        const mid = (t.x0 + t.x1) / 2, side = (w - 4.2) / 2;
        s.boxR(mid, CURB_H + 3.72, t.z0 - 0.75, w + 0.3, 0.16, 1.7, 0x7a4c34, -0.14, 0, 0);
        rrkSlab(s, t.x0, t.x1, CURB_H + 3.39, CURB_H + 3.53, t.z0 - 1.48, t.z0 - 1.36, RRK_AMBER, false, -5);
        if (side > 1.5) for (const k of [-1, 1]) {
          const x = mid + k * (2.1 + side / 2);
          const h = side / 2 - 0.3;
          rrkSlab(s, x - h + 0.05, x + h - 0.05, CURB_H, CURB_H + 0.66, t.z0 - 0.18, t.z0, RRK_STONE[k + 1], false); rrkSlab(s, x - h, x + h, CURB_H + 0.66, CURB_H + 0.76, t.z0 - 0.24, t.z0, 0xe8b484);
          if (k > 0 || side > 3.5) rrkLantern(s, x, CURB_H + 2.85, t.z0 - 0.6, 0.95);
          if (side > 2.6 && hash2(Math.round(x * 10), Math.round(t.z1 * 10), k, 7) < 0.45) {   // (a painting in some windows, as in a gallery's)
            rrkSlab(s, x - 1.25, x + 1.25, CURB_H + 0.87, CURB_H + 2.37, t.z0 - 0.12, t.z0, 0xe8b484);
            rrkMural(s, (u, v, d) => [x + 1.15 - u, CURB_H + 0.97 + v, t.z0 - 0.14 - d * 0.5], 2.3, 1.3, Math.round(x * 7 + t.z1));
          }
        }
        return;
      }
      if (rnd() < 0.4) s.box(t.x0 + 1.5, t.top + 0.9, (t.z0 + t.z1) / 2, 1.1, 2.2, 1.1, RRK_STONE[1]);
      if (r.use === "house") rrkLantern(s, t.x0 + 1.1, CURB_H + 2.5, t.z0 - 0.28, 0.9);
    },
    hillHouse(_r, _g, s, rnd, t) {
      s.box(t.x0 + 1.3, t.high + 0.4, (t.z0 + t.z1) / 2, 1.1, 2.4, 1.1, RRK_STONE[Math.floor(rnd() * 3)]);
      rrkLantern(s, t.x0 + 0.8, t.top - 0.7, t.z0 - 0.3);
    },
    // A dock's wall has the rock's bands painted over its doors, and a pier of red stone with a lantern at each end.
    dock(r, _g, s) {
      const L = r.L as DockLayout, y = DOCK_PLATFORM + dockDoorH(L);
      [0xa8452a, 0xe8b484, 0xc65a33].forEach((c, i) => fspan(s, L.side, L.a0 + 0.5, L.a1 - 0.5, y + 1.02 + i * 0.4, y + 1.42 + i * 0.4, L.wall - 0.066, L.wall + 0.02, c));   // (proud of the posts on some walls, and its back inside the wall)
      // (A canyon is painted over each door no truck uses.)
      const gap = L.bays.length > 1 ? L.bays[1] - L.bays[0] : L.a1 - L.a0, dw = gap * 0.41, used = dockUsedBays(L);
      L.bays.forEach((b, i) => {
        if (used.includes(i)) return;
        rrkMural(s, (u, v, d) => { const [x, z] = frontPt(L.side, b + dw - u, L.wall - 0.12 - d); return [x, DOCK_PLATFORM + 0.02 + v, z]; }, dw * 2, dockDoorH(L), i + Math.round(L.look * 99), -1);   // (the dock's lamps light it)
      });
      for (const [a, k] of [[L.a0, 1], [L.a1, -1]]) {
        fspan(s, L.side, Math.min(a, a + k * 0.5), Math.max(a, a + k * 0.5), DOCK_PLATFORM, y + 2.4, L.wall - 0.3, L.wall - 0.003, RRK_STONE[1]);
        const [x, z] = frontPt(L.side, a + k * 0.25, L.wall - 0.55); rrkLantern(s, x, y - 0.1, z, 1.1);
      }
    },
    closeHouse(_r, _g, s, _rnd, t) { s.box(t.x0 + 1.2, t.top + 0.9, (t.z0 + t.z1) / 2, 1, 2.2, 1, RRK_STONE[1]); rrkLantern(s, t.x0 + 0.8, CURB_H + 2.5, t.z0 - 0.3); },
  },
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
  // Three rows of layered mesas with broken tops stand round the horizon, with a far arch and two spires.
  backdrop(b, B) {
    const r = B.rnd, mesa = (a: number, d: number, h: number, w: number, c: number, k: number) => {
      const [x, z] = B.at(a, d), lay = (y0: number, y1: number, f: number, m: number) => b.box(x, (y0 + y1) / 2, z, w * f, y1 - y0, w * 0.4, B.haze(shade(c, m), k), -a + Math.PI / 2);
      lay(0, h * 0.34, 1.5, 0.82); lay(h * 0.34, h * 0.5, 1.16, 0.95); lay(h * 0.5, h * 0.8, 1, 1.08); lay(h * 0.8, h * 0.86, 1.01, 1.4); lay(h * 0.86, h, 0.97, 1);
    };
    B.ridge(24, 52, 0xc98c74, B.R + 320);
    for (let i = 0; i < 16; i++) mesa((i + r() * 0.8) / 16 * Math.PI * 2, B.R + 190 + r() * 60, 60 + r() * 55, 110 + r() * 170, 0xb5674c, 0.4);
    for (let i = 0; i < 13; i++) mesa((i + r() * 0.8) / 13 * Math.PI * 2, B.R + r() * 60, 34 + r() * 50, 60 + r() * 110, 0xa84a30, 0.16);
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, [x, z] = B.at(a, B.R - 20), h = 60 + r() * 60; b.cyl(x, h / 2, z, 7 + r() * 5, h, B.haze(0xa84a30, 0.18), 6); b.cyl(x, h * 0.16, z, 24, h * 0.32, B.haze(0x8e3b24, 0.18), 7); b.box(x, h, z, 20, 8, 18, B.haze(0xd9774a, 0.18), a); }
    for (const a of [1.1, 4]) {   // (a natural arch, as two legs and the blocks between)
      for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, y = 88 * Math.sqrt(1 - u * u * 0.86), [x, z] = B.at(a + u * 0.07, B.R - 40); b.box(x, i === 0 || i === 8 ? 22 : y, z, 20, i === 0 || i === 8 ? 66 : 24, 22, B.haze(i % 2 ? 0xa84a30 : 0xb85030, 0.16), -a + Math.PI / 2); }
    }
  },
};
