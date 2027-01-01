// The short cut: a street that ends at the edge of a valley, and a far street beyond it that seems to go on from it.
//
// Both streets are parts of one **plain** street along x, cut at x = 0. The far one is really the plain one scaled by SHORT_K about one point, the **eye** (SHORT_EYE). From the eye the two are one street with a
// crossing in it, and the valley between them has no width in the picture. From everywhere else the valley is open. Nothing in the town moves: the camera alone comes to the eye and leaves it.
//
// The truck keeps its size and its place on the plain street. When it is wholly over the cut and the camera is at the eye, the whole set is scaled about the eye by 1 / SHORT_K, which cannot be seen, and the far town is then
// the one at its plain size. The truck goes round a garden at the cliff's top and sees the street it left, far off over the valley. The road leads along the cliff into an ordinary street, under which the river goes.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvInks } from "./marvel-view-kit.ts";
import { SHORT_CLIFF, SHORT_CUT, SHORT_FAR, SHORT_IN, SHORT_LANE, SHORT_NEAR, SHORT_TURN, SHORT_V, shortAlong, shortMiddle, shortPlace, shortWay } from "./marvel-short-way.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";
import { MV_INK, MV_LAMP_Y, MvPools, MvSet, mvDispose, mvFlat, mvHouse, mvInks, mvLamp, mvLevel, mvMix, mvPerson, mvShadeMaterial, mvStreet, mvStrip, mvSun, mvTree } from "./marvel-view-kit.ts";
import type { MvPath } from "./marvel-view-way.ts";
import { mvEase, mvKeys, mvPlaced } from "./marvel-view-way.ts";
import { Batch } from "../geom.ts";
import { hash2 } from "../rng.ts";

const SHORT_K = 2.5, SHORT_EYE = new THREE.Vector3(-82, 24, 9);     // the far street's scale, and the eye
const SHORT_FLOOR = -50;                                            // m: the valley's floor, in the near street's metres
const shortReal = (x: number) => SHORT_EYE.x + SHORT_K * (x - SHORT_EYE.x);   // (from the plain street to where the far one really is)
const SHORT_INK = { wall: 0x857e70, dark: 0x7d7668, deep: 0x615b50, cap: 0xada695, water: 0x566a76, grass: 0x56643f };
const SHORT_FOG = 2.8;                                              // how many times as far as in the town one sees over the valley

// ---- The two towns ----
const SHORT_QUAY = 9, SHORT_BLOCK = 60, SHORT_CROSS = 14, SHORT_FRONT = 9.4, SHORT_DEEP = 31, SHORT_PITCH = SHORT_DEEP + 15;   // m: the quay's width, a block's length, a crossing's width, a house front from the road's middle, from one row's front to the front behind it, and from one street to the next
const SHORT_EDGE = 12;                                              // m: how far from the first junction's middle the near town ends, where the pavement of the town's own street there does
const SHORT_SPIT = 20.5, SHORT_LONG = 69;                           // m: half the width of the pier that the near street runs out on, and its length
const SHORT_OFF = 98;                                               // m along the cliff: where the last street begins
const SHORT_KINDS = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "orielhouse", "plainterrace"], SHORT_WALLS = "rwupborwpu";
// One of the two towns on its plain scale, from the cut out to `end` (its sign says which way), with its side streets and the streets behind. The near one's street runs out on a pier, and the far one has the garden.
function* shortTown(inks: MvInks, shade: THREE.Material, end: number, deep: number, seed: number): Generator<void, { root: THREE.Group; lamps: number[][] }, void> {
  const root = new THREE.Group(), S = new MvSet(), s = Math.sign(end), g = S.solid, far = end > 0, spit = far ? 0 : SHORT_LONG, chunks = new Map<string, Batch>(), at = (x: number, z: number) => { const k = `${Math.floor(x / 74)},${z > 0}`; let b = chunks.get(k); if (!b) chunks.set(k, b = new Batch()); return b; };
  const X = (a: number, b: number): [number, number] => s > 0 ? [a, b] : [-b, -a], L = Math.abs(end), wide = 9 + deep * SHORT_PITCH, lamps: number[][] = []; let n = seed;
  const add = (list: number[][], a: number, c: number, z0: number, z1: number, y: number, turn = 0) => { const [p, q] = X(a, c); if (q > p) list.push([p, z0, q, z1, y, turn]); };
  const lamp = (x: number, z: number) => { mvLamp(g, x, 0, z); lamps.push([x, 0.03, z, 4.4]); };
  { const [p, q] = X(spit, L), [u, v] = X(0, spit), lot = mvLevel(MV_INK.lot); mvFlat(g, p, -wide, q, wide, -0.07, lot, 60); if (spit) mvFlat(g, u, -SHORT_SPIT, v, SHORT_SPIT, -0.07, lot, 60); }
  const tip = far ? wide : SHORT_SPIT, side = far ? SHORT_OFF - 0.4 : SHORT_SPIT, inland = (z: number) => far ? (z > SHORT_OFF - 1 ? 71 : 0) : Math.abs(z) > SHORT_SPIT ? spit : 0;   // (how far out the ground goes: for a pier, only the main street and its houses reach the edge)
  add(S.setts, 1.8, SHORT_QUAY - 2, -tip, side, -0.03, 1);
  const zs = Array.from({ length: deep * 2 + 1 }, (_, i) => (i - deep) * SHORT_PITCH), blocks: number[] = []; for (let a = SHORT_QUAY; a < L; a += SHORT_BLOCK + SHORT_CROSS) blocks.push(a);
  const own = (a: number) => !far && a > spit, park = (a: number, k: number) => far && k < 0 && a === blocks[0];   // (where the street that the marvel begins with stands, and where the garden is)
  for (const z of zs) { add(S.setts, inland(z), z === 0 && !far ? spit + 14 : L, z - 5.6, z + 5.6, z ? -0.02 : 0); for (const k of [-1, 1]) for (const a of blocks) if (a >= inland(z) && !(z === 0 && (own(a) || park(a, k)))) add(S.flags, a - 2, Math.min(L, a + SHORT_BLOCK + 2), z + k * 7.5 - 1.9, z + k * 7.5 + 1.9, 0.13); }
  for (const a of blocks) { const w = a + SHORT_BLOCK < spit - 8 ? tip : wide; add(S.setts, a + SHORT_BLOCK + 2.5, a + SHORT_BLOCK + SHORT_CROSS - 2.5, -w, w, -0.03, 1); }
  // The brink's pavement and its bollards leave the roads open.
  for (let i = 0; i < zs.length - 1; i++) { const p = Math.max(-tip, zs[i] + 5.6), q = Math.min(side, zs[i + 1] - 5.6); if (q <= p) continue; add(S.flags, 0, 1.8, p, q, 0.13, 1); if (!far) for (let z = p + 0.8; z < q - 0.3; z += 3.1) { g.cyl(s * 0.7, 0.55, z, 0.16, 0.95, MV_INK.iron, 7); g.ico(s * 0.7, 1.08, z, 0.2, MV_INK.iron); } }
  // The houses: the main street's fronts, and plainer rows behind, each back to back with the next street's.
  for (const k of [-1, 1]) for (let q = 0; q < deep; q++) for (const [face, z0] of [[-k, k * (SHORT_FRONT + q * SHORT_PITCH)], [k, k * (SHORT_FRONT + q * SHORT_PITCH + SHORT_DEEP - 3.8)]] as const) {
    for (const a of blocks) {
      const main = q === 0 && face === -k; if (a < inland(z0) || (q === 0 && park(a, k)) || (main && own(a))) continue;
      const w = SHORT_BLOCK / 9; for (let i = 0; i < 9; i++) {
        const x = s * (a + (i + 0.5) * w), end = a + (i + 2) * w > L + 0.5 || i === 8, first = s * face < 0 ? i === 0 : end, last = s * face < 0 ? end : i === 0; if (a + (i + 1) * w > L + 0.5) continue;
        const type = main ? SHORT_KINDS[Math.floor(hash2(++n, 3) * 6)] : "backrow", floors = main ? (type === "orielhouse" ? 3 : hash2(n, 9) < 0.4 ? 3 : 2) : hash2(++n, 9) < 0.3 ? 3 : 2;
        mvHouse(at(x, k), [type, first || last ? "rubu"[Math.floor(hash2(n, 7) * 4)] : SHORT_WALLS[Math.floor(hash2(n, 7) * 10)], floors, w], x, z0, 0, face, n, [first ? "gap" : "party", last ? "gap" : "party"], { d: main ? 9.6 : 9 });
      }
    }
    yield;
  }
  for (const a of blocks) if (!own(a)) for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const x = s * (a + 6 + i * 20); if (park(a, k)) continue; if (Math.abs(x) < L) mvTree(g, x, 0, k * 6.75, 6.6 + hash2(++n, 1), 0.35, 8); if (Math.abs(x) + 10 < L) lamp(x + s * 10, k * 6.75); }
  for (const a of blocks) for (let i = 0; i < 3; i++) { const x = s * (a + hash2(++n, 4) * 56), k = hash2(n, 5) < 0.5 && !park(a, -1) ? -1 : 1, b = new Batch(); mvPerson(b, [0x2f333a, 0x5a4a3f, 0x3a3340][i]); g.stamp(b.take(), x, 0.13, k * (7.9 + hash2(n, 6) * 0.7), hash2(n, 8) < 0.5 ? 1.57 : -1.57); }
  if (far) {
    // The garden at the cliff's top, in place of a block: a road round it, and houses on its two far sides.
    const T = SHORT_TURN, face = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => { const l = Math.hypot(x1 - x0, z1 - z0), c = Math.round(l / 6.6); for (let i = 0; i < c; i++) { const u = (i + 0.5) / c, a = (x1 - x0) * -nz + (z1 - z0) * nx > 0, e = [i === 0, i === c - 1]; mvHouse(at(20, -20), [SHORT_KINDS[Math.floor(hash2(++n, 3) * 4)], SHORT_WALLS[Math.floor(hash2(n, 7) * 10)], hash2(n, 9) < 0.4 ? 3 : 2, l / c], mvMix(x0, x1, u), mvMix(z0, z1, u), nx, nz, n, [e[a ? 0 : 1] ? "gap" : "party", e[a ? 1 : 0] ? "gap" : "party"]); } };
    face(12, -31.4, 46, -31.4, 0, 1); face(48, -10, 48, -30, -1, 0); S.flags.push([7, -31.4, 48, -5.6, -0.045], [48, -14, 69, -5.6, -0.045]);
    // (The road round the garden is a true circle, so that its two ends are cut alike and meet.)
    const R = 11, ring: MvPath = { len: 2 * Math.PI * R, at: (a) => { const q = a / R; return { x: T.x + Math.cos(q) * R, z: T.z - Math.sin(q) * R, yaw: q + Math.PI / 2 }; }, bend: () => 1 / R }; S.ready.push([mvStrip(ring, 0, ring.len, 5.2, -0.01, "setts"), "setts"]); g.cyl(T.x, 0.05, T.z, 5.8, 0.2, MV_INK.kerb, 28); g.cyl(T.x, 0.08, T.z, 5.4, 0.2, mvLevel(SHORT_INK.grass), 28);
    for (const [x, z] of [[14.6, -9.4], [18.6, -13.8], [20.6, -9]]) mvTree(g, x, 0.15, z, 5.4 + hash2(++n, 1)); for (const [x, z] of [[37, -10], [36, -26], [14, -29.6]]) lamp(x, z); for (const [x, z, a] of [[39, -17, -1.5], [27, -29.6, 0.2], [16.5, -12.4, -1.2]]) { const b = new Batch(); mvPerson(b); g.stamp(b.take(), x, Math.hypot(x - T.x, z - T.z) < 5 ? 0.18 : -0.04, z, a); }
  }
  root.add(yield* S.meshes(inks, shade)); for (const b of chunks.values()) { const m = b.build(inks.facade); if (m) root.add(m); yield; }
  return { root, lamps };
}

// ---- The valley, in the near town's metres ----
// The tiers of blind arches between a wall's buttresses, `step` apart, with an iron-barred window in some, the sky in a few, and ivy down from the top. `k` is the way the wall faces, along x, or along z for a `side`.
function shortArches(g: Batch, x: number, top: number, k: number, step: number, from: number, to: number, seed: number, side = false) {
  const F = SHORT_FLOOR, tiers = Math.max(1, Math.round((top - F) / (step * 1.7))), h = (top - F) / tiers, w = step * 0.31, n = 8, u = step / 13; let i = seed * 1000;
  const plate = (off: number, pts: [z: number, y: number][], c: number) => { const X = x + k * off * u, [z0, y0] = pts[0]; for (let j = 1; j < pts.length - 1; j++) { const p = pts[j], q = pts[j + 1]; if (side) g.tri(z0, y0, X, p[0], p[1], X, q[0], q[1], X, c, [0, 0, k]); else g.tri(X, y0, z0, X, p[1], p[0], X, q[1], q[0], c, [k, 0, 0]); } };
  // (From the foot's one corner round over the top to the other.)
  const arch = (z: number, y0: number, r: number, rise: number): [number, number][] => [[z - r, y0], ...Array.from({ length: n + 1 }, (_, j): [number, number] => [z - Math.cos(j / n * Math.PI) * r, y0 + rise + Math.sin(j / n * Math.PI) * r]), [z + r, y0]];
  for (let z = from; z < to; z += step) {
    for (let t = 0; t < tiers; t++) {
      const y0 = F + (t + 0.16) * h, rise = h * 0.72 - w, q = hash2(++i, 5), sky = q > 0.955;
      plate(0.22, arch(z, y0 - u * 0.2, w + 0.7 * u, rise + u * 0.2), SHORT_INK.cap); plate(0.4, arch(z, y0, w, rise), sky ? 0x8fbde0 : SHORT_INK.deep);
      if (q < 0.3) { plate(0.55, arch(z, y0 + rise * 0.35, w * 0.42, rise * 0.45), 0xd8d2c2); plate(0.7, arch(z, y0 + rise * 0.35 + 0.35 * u, w * 0.42 - 0.35 * u, rise * 0.45 - 0.2 * u), 0x2f3d52); }
    }
    if (hash2(i, 8) < 0.34) { const d = (0.25 + 0.6 * hash2(i, 9)) * h, a = z + step * (hash2(i, 10) - 0.5) * 0.5; plate(1, [[a - step * 0.3, top], [a - step * 0.24, top - d * 0.5], [a - step * 0.1, top - d * 0.62], [a - step * 0.02, top - d], [a + step * 0.08, top - d * 0.7], [a + step * 0.2, top - d * 0.4], [a + step * 0.28, top]], 0x4c5b3c); }
  }
}
function* shortValley(inks: MvInks): Generator<void, THREE.Group, void> {
  const root = new THREE.Group(), g = new Batch(), h = new Batch(), I = SHORT_INK, F = SHORT_FLOOR, x1 = shortReal(0), y1 = SHORT_EYE.y * (1 - SHORT_K), W = 460, river = [x1 * 0.47, x1 * 0.79], grass = mvLevel(I.grass), road = 0x77746c; let n = 900;
  mvFlat(g, -SHORT_LONG, -W, river[0], W, F, grass); mvFlat(g, river[1], -W, x1, W, F, grass); mvFlat(g, river[0], -W, river[1], W, F - 2.5, I.water);
  // The two walls that hold the towns up, with buttresses and courses.
  const face = (x: number, top: number, k: number, step: number) => {
    for (let z = -W; z < W; z += 40) for (let y = F; y < top - 0.1; y += 11) g.boxFaces(k > 0 ? 1 : 2, x - k * 0.5, (y + Math.min(top, y + 11)) / 2, z + 20, 1, Math.min(top, y + 11) - y, 40, (y - F) / 11 % 2 ? I.dark : I.wall);
    for (let z = -W + step / 2; z < W; z += step) g.span(x - 0.1, F, z - step * 0.08, x + k * step * 0.14, top - step * 0.16, z + step * 0.08, 0x918a7b); for (let z = -W; z < W; z += 40) g.span(x - 0.1, top - step * 0.05, z, x + k * step * 0.035, top - step * 0.012, z + 40, I.cap);
  };
  face(-SHORT_LONG, 0, 1, 13); face(x1, y1, -1, 13 * SHORT_K);
  shortArches(g, -SHORT_LONG, 0, 1, 13, -W + 13, W - 13, 40); shortArches(g, x1, y1, -1, 13 * SHORT_K, -W + 13 * SHORT_K, W - 13 * SHORT_K, 70);
  yield;
  // The near street's stone pier, with the same courses and buttresses on its three sides.
  const S = SHORT_SPIT, L = SHORT_LONG; for (let y = F; y < -0.1; y += 11) { const q = Math.min(0, y + 11); g.boxFaces(1 | 16 | 32 | 4 | 8, -L / 2, (y + q) / 2 - 0.08, 0, L, q - y, S * 2, (y - F) / 11 % 2 ? 0xb3a68c : 0xbfb298); }
  const post = (x: number, z: number, dx: number, dz: number) => g.span(x - 1, F, z - 1 - (dz < 0 ? 1.8 : 0), x + 1 + (dx > 0 ? 1.8 : 0), -2, z + 1 + (dz > 0 ? 1.8 : 0), 0xcdc2aa); for (const z of [-19, -9.5, 0, 9.5, 19]) post(-1, z, 1, 0); for (let x = -9; x > -L; x -= 12) for (const k of [-1, 1]) post(x, k * (S - 1), 0, k);
  shortArches(g, 0, 0, 1, 9.5, -14.25, 15, 90); for (const k of [-1, 1]) shortArches(g, k * S, 0, k, 12, -L + 6, -10, 100 + k, true);
  g.span(-L, -0.7, -S - 0.45, 0.45, -0.15, S + 0.45, I.cap);
  for (const [a, k] of [[river[0], 1], [river[1], -1]]) for (let z = -W; z < W; z += 40) { g.boxFaces(k > 0 ? 1 : 2, a - k * 0.5, F - 1.2, z + 20, 1, 2.6, 40, 0x6f695c); g.span(a - 0.6, F, z, a + 0.6, F + 0.3, z + 40, 0x8b8578); }
  yield;
  // Along each bank a road and a row of little houses, and trees.
  for (const [x, k] of [[17, 1], [x1 - 17, -1]]) { mvFlat(g, x + k * 3 - 4, -W, x + k * 3 + 4, W, F + 0.05, road); for (let z = -250; z < 226; z += 6.7) { if (Math.abs(((z + 1000) % 67) - 60) < 5) continue; const b = new Batch(); mvHouse(b, ["backrow", SHORT_WALLS[Math.floor(hash2(++n, 7) * 10)], hash2(n, 9) < 0.4 ? 3 : 2, 6.66], 0, 0, k, 0, n); h.stamp(b.take(), x - k * 3.5, F, z, 0); } }
  for (let i = 0; i < 56; i++) { const x = i % 2 ? river[0] - 3 : river[1] + 3, z = -250 + i * 8.4 + hash2(i, 3) * 4; mvTree(g, x, F, z, 6 + 3 * hash2(i, 4), 0.35, 7); }
  yield;
  // Barges on the water, and a low stone bridge well to one side.
  for (const [x, z, l] of [[0.54, -40, 20], [0.7, 34, 24], [0.57, 95, 18], [0.66, -130, 22], [0.71, -78, 14]]) { const X = x1 * x; g.span(X - 2.2, F - 2.6, z - l / 2, X + 2.2, F - 1.3, z + l / 2, 0x3f4247); g.cone(X, F - 1.95, z + l / 2 + 1.4, 1.55, 3, 0x3f4247, 4, Math.PI / 2, 0, 0); g.span(X - 1.7, F - 1.3, z - l / 2 + 4, X + 1.7, F - 0.5, z + l / 2 - 1.5, 0x8a7055); g.span(X - 1.5, F - 1.3, z - l / 2 + 0.5, X + 1.5, F + 0.6, z - l / 2 + 3.5, 0xb0a898); }
  { const z = -178, a = river[0] - 6, b = river[1] + 6; g.span(a, F + 2.2, z - 3.6, b, F + 3.4, z + 3.6, 0xa39d8f); for (let i = 0; i <= 4; i++) { const x = mvMix(river[0], river[1], i / 4); g.span(x - 1.5, F - 3, z - 3.4, x + 1.5, F + 2.4, z + 3.4, 0x979182); } }
  yield; root.add(g.build(inks.solid)!); yield; root.add(h.build(inks.facade)!); return root;
}
// The high ground that the last street stands on, on the far town's plain scale. It closes the valley, and the river goes in under it through an arch.
function shortBank(S: MvSet) {
  const g = S.solid, I = SHORT_INK, z = SHORT_OFF - 0.4, x0 = -78, base = SHORT_EYE.y + (SHORT_FLOOR - 3 - SHORT_EYE.y) / SHORT_K, real = shortReal(0), plain = (x: number) => SHORT_EYE.x + (x - SHORT_EYE.x) / SHORT_K, a = plain(real * 0.47), b = plain(real * 0.79), m = (a + b) / 2, r = (b - a) / 2 - 1.2, n = 12, rise = 2.6, spring = base + 1.6;
  const lot = mvLevel(MV_INK.lot); mvFlat(g, x0, z, 0, SHORT_FAR + 80, -0.08, lot, 40); mvFlat(g, 0, 147, 150, SHORT_FAR + 80, -0.08, lot, 40);
  for (const [p, q] of [[x0, a + 1.2], [b - 1.2, 0]]) g.boxFaces(32, (p + q) / 2, base / 2 - 0.04, z + 0.5, q - p, -base - 0.08, 1, I.wall);
  for (let i = 0; i < n; i++) { const [p, q] = [i, i + 1].map((j) => [m - Math.cos(j / n * Math.PI) * r, spring + Math.sin(j / n * Math.PI) * rise]); g.tri(p[0], p[1], z, q[0], q[1], z, q[0], -0.08, z, I.wall, [0, 0, -1]); g.tri(p[0], p[1], z, q[0], -0.08, z, p[0], -0.08, z, I.wall, [0, 0, -1]); g.skin([[p[0], p[1], z - 0.1], [q[0], q[1], z - 0.1]], () => 0.25, () => I.cap, 4); }
  g.boxFaces(32, m, base / 2 - 0.3, z + 6, r * 2 + 2, -base - 0.6, 1, 0x1f2428); for (let x = x0 + 4; x < 0; x += 5.2) if (Math.abs(x - m) > r + 1) g.span(x - 0.4, base, z - 0.6, x + 0.4, -0.9, z, 0x918a7b);
  g.span(x0, -0.35, z - 0.3, 0.3, 0, z + 0.4, I.cap); g.span(x0, 0, z, -1, 1, z + 0.35, I.wall); for (let q = z; q < SHORT_FAR + 80; q += 40) g.boxFaces(1, -0.5, base / 2 - 0.04, q + 20, 1, -base - 0.08, 40, I.wall);
}

// ---- The camera ----
// Its places [s, x, y, z] while it lets the truck go: up over the roofs, and down to the eye. Then it goes over the valley, and in behind the truck as its road bends back to face the valley. The second list is in seconds from when the truck is whole on the far street, which is SHORT_WHOLE.
const SHORT_CLOCK = 8.8, SHORT_WHOLE = SHORT_CLOCK + 0.55, SHORT_SLIP = 1.6;   // s: when the truck's middle is over the cut, on the clock of these moves. SHORT_SLIP: how fast the camera comes on to the eye, along x (m/s)
const SHORT_BEHIND = [-23, 13, 32] as const, SHORT_TILT = [50, -26, -8, 50] as const, SHORT_JOINS = [1, 4] as const;   // the follow camera's place behind the truck and over it, and how far ahead it looks; what it looks at from the top of its rise; and when it goes over to the follow camera
const SHORT_AFTER = [[1.9, -10, 36, 20], [3.6, 70, 27, 1]], SHORT_SEE = { at: [126, -42, -8], when: [0.8, 1.7, 1.9, 3.2], fov: 26 } as const;   // a point it looks at on the way, and when it begins to turn there, is turned, begins to leave it and has left it
const SHORT_RISE = [[2.2, (2.2 - SHORT_CLOCK) * SHORT_V + SHORT_BEHIND[0], SHORT_BEHIND[1], SHORT_LANE], [4.4, -72, 60, 36], [SHORT_CLOCK - 1.1, SHORT_EYE.x - SHORT_SLIP * 1.7, SHORT_EYE.y, SHORT_EYE.z], [SHORT_CLOCK + 0.6, SHORT_EYE.x, SHORT_EYE.y, SHORT_EYE.z]];
const shortNow = new THREE.Vector3(), shortSeen = new THREE.Vector3(), shortTmp = new THREE.Vector3(), shortAim = new THREE.Vector3(), shortKept = new THREE.Vector3();
// Where the camera is at `c` on that clock, in the near town's metres, what it looks at, and its field of view. `x` is how far the truck's middle is past the cut.
function shortFilm(c: number, x: number, eye: THREE.Vector3, look: THREE.Vector3): number {
  const O = SHORT_EYE, K = SHORT_K, B = SHORT_BEHIND, F = SHORT_SEE.when, tmp = shortTmp, aim = shortAim, d = c - SHORT_WHOLE, along = (K: readonly (readonly number[])[], t: number) => tmp.set(mvKeys(K, t, 1), mvKeys(K, t, 2), mvKeys(K, t, 3));
  eye.set(x + B[0], B[1], SHORT_LANE).lerp(along(SHORT_RISE, c), mvEase(c, 1.6, 4.4));
  // It looks at a point ahead of the truck, and at the truck itself as it falls behind. At the top of its rise it looks at the valley.
  const e = mvEase(d, ...SHORT_JOINS), up = mvEase(c, 2, 5) * (1 - mvEase(c, 5, SHORT_CLOCK - 1.2)), w = mvEase(c, 2, 5) * (1 - e);
  look.set(x + mvMix(B[2], 9, w), mvMix(0, 1.5, w), mvMix(SHORT_LANE - 1.5, 1.5, w)).lerp(aim.set(SHORT_TILT[0], SHORT_TILT[1], SHORT_TILT[2]), up * 0.72);
  const fov = mvKeys([[1.8, 50], [4.8, SHORT_TILT[3]], [SHORT_CLOCK - 0.8, 20], [SHORT_WHOLE + F[0] - 0.4, 20], [SHORT_WHOLE + F[1], SHORT_SEE.fov], [SHORT_WHOLE + F[2], SHORT_SEE.fov], [SHORT_WHOLE + SHORT_JOINS[1], 53], [SHORT_WHOLE + 9, 53], [SHORT_WHOLE + 11, 50]], c);
  // The point looked at goes out along the line of sight to the far street, and the camera sets off after the truck.
  const g = mvEase(c, SHORT_CLOCK - 1, SHORT_WHOLE + 1); if (g > 0) look.lerp(aim.copy(look).sub(O).multiplyScalar(K).add(O), g);
  if (d > 0) {
    look.lerp(aim.fromArray(SHORT_SEE.at), mvEase(d, F[0], F[1]) * (1 - mvEase(d, F[2], F[3]))); if (d > 0.7) eye.copy(along([[0.7, eye.x, O.y, O.z], ...SHORT_AFTER, [SHORT_AFTER[1][0] + 4, 200, 0, 10]], d));
    // The follow camera keeps 23 m behind on the truck's own way, and looks at the middle of the next stretch of it, high enough to have the street it left, on top of the pier, in the picture.
    const kept = shortKept.set(0, 0, 0); for (const b of [19, 23, 27]) { const q = shortAlong(x - b); kept.x += q.x / 3; kept.z += q.z / 3; } kept.y = 13; eye.lerp(kept.sub(O).multiplyScalar(K).add(O), e);
    aim.set(0, mvMix(0.5, 4.2, mvEase(d, 3.4, 5.8)) - mvMix(0, 1.8, mvEase(d, 8.6, 11.4)), -0.8); for (const f of [3, 9, 15, 21, 27]) { const q = shortAlong(x + f); aim.x += q.x / 5; aim.z += q.z / 5; } look.lerp(aim.sub(O).multiplyScalar(K).add(O), mvEase(d, 1.4, 3.8));
  }
  return fov;
}

export const marvelShort: MarvelMaker = function* (mats, seed) {
  const O = SHORT_EYE, K = SHORT_K, root = new THREE.Group(), set = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(), here = mvInks(mats), there = mvInks(mats), dark = mvShadeMaterial(), pools = new MvPools(); root.add(set); set.add(near, far);
  // The near town: the street that the truck comes by, and the pier.
  const come = new MvSet(); yield* mvStreet(come, SHORT_NEAR + MARVEL_MOUTH, -SHORT_LONG - 14, seed, { ends: ["street", "street"], lots: 20 }); const first = yield* come.meshes(here, dark); near.add(first); yield;
  const home = yield* shortTown(here, dark, SHORT_NEAR + SHORT_EDGE, 3, seed); near.add(home.root); pools.add(near, home.lamps); near.add(yield* shortValley(here)); yield;
  // The far town, and the street that the truck leaves by, which runs along z.
  const away = yield* shortTown(there, dark, 217, 3, seed + 400); far.add(away.root); pools.add(far, away.lamps); yield;
  const bank = new MvSet(); shortBank(bank); far.add(yield* bank.meshes(there, dark)); yield;
  const lane = new THREE.Group(); lane.rotation.y = -Math.PI / 2; lane.position.set(SHORT_CLIFF + MARVEL_LANE, 0, 0); far.add(lane);
  const last = new MvSet(); yield* mvStreet(last, SHORT_OFF, SHORT_FAR - MARVEL_MOUTH, seed + 11, { ends: ["street", "street"], back: true, lots: 58 }); lane.add(yield* last.meshes(there, dark)); yield;
  const more = new MvSet(); yield* mvStreet(more, SHORT_FAR + MARVEL_MOUTH, SHORT_FAR + 75, seed + 23, { ends: ["street", "party"] }); mvFlat(more.solid, SHORT_FAR - MARVEL_MOUTH, -60, SHORT_FAR + MARVEL_MOUTH, 60, 0, MV_INK.road); const beyond = yield* more.meshes(there, dark); lane.add(beyond); yield;

  const whole = 2.4, arrived = (t: number) => t >= SHORT_IN, clock = (t: number) => t - SHORT_CUT + SHORT_CLOCK, over = (t: number) => clock(t) >= SHORT_WHOLE, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t, SHORT_IN, shortWay.secs));
  // How much farther than SHORT_FOG says one sees, which comes back to the town's own haze in the last street, and the scale it is counted in (so that the far town is not cut off).
  const clear = (t: number) => Math.exp(Math.log(SHORT_FOG) * mvEase(t, whole, whole + 2) * (1 - mvEase(t, SHORT_IN - 5, SHORT_IN))), counted = (t: number) => over(t) ? 1 : mvMix(1, K, mvEase(t, whole, whole + 2));
  return {
    way: shortWay, root,
    frame(t, _truck, _eye, sky) {
      const p = shortPlace(t), k = over(t) ? 1 / K : 1, c = clock(t); set.position.set(p.x, 0, p.z); set.rotation.y = p.turn; shortFilm(c, shortMiddle(t), shortNow, shortSeen);
      near.scale.setScalar(k); near.position.copy(O).multiplyScalar(1 - k); far.scale.setScalar(k * K); far.position.copy(O).multiplyScalar(1 - k * K); set.updateMatrixWorld(true);
      // (The near town's haze thins as the camera takes on the far one's scale.)
      const thin = mvMix(1, 1.9, mvEase(c, SHORT_WHOLE + 1, SHORT_WHOLE + 4)), high = c < SHORT_WHOLE ? mvEase(shortNow.y, O.y + 2, O.y + 32) : 0, n = counted(t);
      here.haze.value = thin * k / n; there.haze.value = mvMix(K, 1.5, high) * k / n; first.visible = !over(t); near.visible = !arrived(t); beyond.visible = over(t) && !arrived(t); far.visible = t > whole;
      dark.opacity = mvMix(0.38, 0.1, sky.night); pools.light(sky);
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, L) {
      const p = shortPlace(t); L.fov = shortFilm(clock(t), shortMiddle(t), L.eye, L.aim); L.near = 0.6;
      for (const v of [L.eye, L.aim]) { if (over(t)) v.sub(O).divideScalar(K).add(O); [v.x, v.z] = mvPlaced(p, v.x, v.z); }
      L.fog = clear(t) * counted(t); mvSun(L, weight(t), p.turn); return weight(t);
    },
    dispose() { mvDispose(root, [here, there, dark, pools.material]); },
  };
};
