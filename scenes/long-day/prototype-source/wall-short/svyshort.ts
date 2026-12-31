// The short cut, a subject of the viewer (tools/view.ts): a street that ends at the edge of a valley, and a far street beyond it that seems to go on from it.
//   make view VIDEO=1 VIEW='svyshort cam=bend secs=21'
//
// Both streets are built as one **plain** street along x, cut at x = 0. The far one, x > 0, is really the plain one scaled by SVYS_K about one point, the **eye** (SVYS_EYE). From the eye the
// two are one street with a crossing in it, and the valley between them has no width in the picture. From everywhere else the valley is open. Nothing in the town moves: the camera alone comes to the eye and leaves it.
//
// The truck is scaled with the street it is on. While it is over the cut it is drawn on both, each time only as far as that street goes.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { hash2 } from "../../src/rng.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, svgrLight, svgrSkyDome } from "./svground.ts";
import { SvykHull, SvykShades, svykCount, svykFar, svykFlat, svykHouse, svykMats, svykMix, svykPaved, svykPerson, svykStep, svykThrough, svykTruck, svykTruckShade, svykWay } from "./svykit.ts";
import { svywStrip } from "./svywall.ts";

const SVYS_V = 9, SVYS_LANE = 3, SVYS_CUT = 8.8;                       // m/s, m, and when the truck's middle is over the cut (s)
const SVYS_K = 2.5, SVYS_EYE = new THREE.Vector3(-82, 24, 9);          // the far street's scale, and the eye
const SVYS_FLOOR = -50, SVYS_A = -245, SVYS_B = 330;                   // m: the valley's floor, and how far the two streets run (the far one in plain metres)
const svysX = (x: number) => SVYS_EYE.x + SVYS_K * (x - SVYS_EYE.x);   // (from the plain street to where the far one really is)
const SVYS_INK = { kerb: 0xc0baa9, yard: 0x6d6b5a, wall: 0x857e70, cap: 0xada695, water: 0x566a76, iron: 0x2b3034, grass: 0x56643f };

// The truck's way in the far town of the `bend` take, in plain metres, from SVYS_FROM: straight on over the join, three quarters of the way round the garden at the cliff's top, so that it comes to face the valley, and off along the cliff.
const SVYS_FROM = -60, svysArc = (x: number, z: number, r: number, a: number, b: number, n = 7): [number, number][] => Array.from({ length: n }, (_, i) => { const q = (a + (b - a) * i / (n - 1)) * Math.PI / 180; return [x + Math.cos(q) * r, z + Math.sin(q) * r]; });
const SVYS_TURN = { x: 17.5, z: -11, r: 14 }, SVYS_BEND: [number, number][] = [...[-60, -45, -30, -15, 0, 11].map((x): [number, number] => [x, 3]), ...svysArc(SVYS_TURN.x, SVYS_TURN.z, SVYS_TURN.r, 90, -180, 13), ...[0, 12, 24, 36, 48, 60].map((z): [number, number] => [3.5, z])];

// ---- The streets ----
const SVYS_QUAY = 9, SVYS_BLOCK = 60, SVYS_CROSS = 14, SVYS_FRONT = 9.4, SVYS_DEEP = 31;   // m: the quay's width, a block's length, a crossing's width, a house front from the road's middle, and from one row's front to the front behind it
const SVYS_SPIT = 20.5, SVYS_LONG = 69;   // m: half the width of the spit that the near street runs out on, and its length
const SVYS_KINDS = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "orielhouse", "plainterrace"], SVYS_WALLS = "rwupborwpu";
// One of the two streets, from the cut out to `end` (its sign says which way), with its side streets and the streets behind.
function svysStreet(mats: { solid: THREE.Material; facade: THREE.Material; paved(m: THREE.Material): THREE.Material }, end: number, deep: number, seed: number, spit = 0, garden = false): THREE.Group {
  const root = new THREE.Group(), s = Math.sign(end), g = new Batch(), sh = new SvykShades(), chunks = new Map<string, Batch>(), road: number[][] = [], walk: number[][] = [], at = (x: number, z: number) => { const k = `${Math.floor(x / 74)},${z > 0}`; if (!chunks.has(k)) chunks.set(k, new Batch()); return chunks.get(k)!; };
  const X = (a: number, b: number): [number, number] => s > 0 ? [a, b] : [-b, -a], L = Math.abs(end), pitch = SVYS_DEEP + 15, wide = 9 + deep * pitch; let n = seed;
  const add = (list: number[][], a: number, c: number, z0: number, z1: number, y: number, turn = 0) => { const [p, q] = X(a, c); if (q > p) list.push([p, z0, q, z1, y, turn]); };
  // The quay along the edge: a pavement at the brink, the road, and a pavement by the houses.
  { const [p, q] = X(spit, L), [u, v] = X(0, spit); svykFlat(g, p, -wide, q, wide, -0.02, SVYS_INK.yard, 60); if (spit) svykFlat(g, u, -SVYS_SPIT, v, SVYS_SPIT, -0.02, SVYS_INK.yard, 60); }
  const tip = spit ? SVYS_SPIT : wide, inland = (z: number) => spit && Math.abs(z) > SVYS_SPIT ? spit : 0;   // (how far out the ground goes: for a spit, only the main street and its houses reach the edge)
  add(road, 1.8, SVYS_QUAY - 2, -tip, tip, 0.03, 1);
  const zs = Array.from({ length: deep * 2 + 1 }, (_, i) => (i - deep) * pitch).map((z) => z === 0 ? 0 : z), blocks: number[] = []; for (let a = SVYS_QUAY; a < L; a += SVYS_BLOCK + SVYS_CROSS) blocks.push(a);
  for (const z of zs) { add(road, inland(z), L, z - 5.6, z + 5.6, 0.04); for (const k of [-1, 1]) for (const a of blocks) { const z0 = z + k * 7.5; if (a < inland(z)) continue; add(walk, a - 2, Math.min(L, a + SVYS_BLOCK + 2), z0 - 1.9, z0 + 1.9, 0.13); } }
  for (const a of blocks) { const w = a + SVYS_BLOCK < spit - 8 ? tip : wide; add(road, a + SVYS_BLOCK + 2.5, a + SVYS_BLOCK + SVYS_CROSS - 2.5, -w, w, 0.03, 1); }
  // The brink's pavement and its bollards leave the roads open.
  for (let i = 0; i < zs.length - 1; i++) { const p = Math.max(-tip, zs[i] + 5.6), q = Math.min(tip, zs[i + 1] - 5.6); if (q <= p) continue; add(walk, 0, 1.8, p, q, 0.13, 1); if (s < 0) for (let z = p + 0.8; z < q - 0.3; z += 3.1) { g.cyl(s * 0.7, 0.55, z, 0.16, 0.95, SVYS_INK.iron, 7); g.ico(s * 0.7, 1.08, z, 0.2, SVYS_INK.iron); } }
  // The houses: the main street's fronts, and plainer rows behind, each back to back with the next street's.
  for (const k of [-1, 1]) for (let q = 0; q < deep; q++) for (const [face, z0] of [[-k, k * (SVYS_FRONT + q * pitch)], [k, k * (SVYS_FRONT + q * pitch + SVYS_DEEP - 3.8)]] as const) for (const a of blocks) {
    if (a < inland(z0) || (garden && q === 0 && k < 0 && a === blocks[0])) continue;
    const w = SVYS_BLOCK / 9; for (let i = 0; i < 9; i++) { const x = s * (a + (i + 0.5) * w), main = q === 0 && face === -k, first = s * face < 0 ? i === 0 : i === 8, last = s * face < 0 ? i === 8 : i === 0; if (a + i * w > L) continue;
      const pick = hash2(++n, 3), type = main ? SVYS_KINDS[Math.floor(pick * 6)] : "backrow", floors = main ? (type === "orielhouse" ? 3 : hash2(n, 9) < 0.4 ? 3 : 2) : hash2(n, 9) < 0.3 ? 3 : 2;
      svykHouse(at(x, k), [type, first || last ? "rubu"[Math.floor(hash2(n, 7) * 4)] : SVYS_WALLS[Math.floor(hash2(n, 7) * 10)], floors, w], x, z0, 0, face, [first ? "gap" : "party", last ? "gap" : "party"], main ? 9.6 : 9);
    }
    // (The rows' shade, on the ground beyond them and before those on the right.)
    const [p, r] = X(a, Math.min(L, a + SVYS_BLOCK)), back = z0 - face * 9.4; sh.cast([[p, 0, z0], [p, 7.6, z0], [r, 7.6, z0], [r, 0, z0], [p, 0, back], [p, 7.6, back], [r, 7.6, back], [r, 0, back]], 0.16);
  }
  for (const a of blocks) for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const x = s * (a + 6 + i * 20); if (garden && k < 0 && a === blocks[0]) continue; if (Math.abs(x) < L) sh.tree(g, x, k * 6.75, 6.6 + hash2(++n, 1)); if (Math.abs(x) + 10 < L) sh.lamp(g, x + s * 10, k * 6.75); }
  for (const a of blocks) for (let i = 0; i < 3; i++) { const x = s * (a + hash2(++n, 4) * 56), k = hash2(n, 5) < 0.5 && !(garden && a === blocks[0]) ? -1 : 1, b = new Batch(); svykPerson(b, false, [0x2f333a, 0x5a4a3f, 0x3a3340][i]); g.stamp(b.take(), x, 0.13, k * (7.9 + hash2(n, 6) * 0.7), hash2(n, 8) < 0.5 ? 1.57 : -1.57); }
  // The garden at the cliff's top, in place of a block: a road round it, and houses on its two far sides.
  if (garden) {
    const T = SVYS_TURN, face = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => { const l = Math.hypot(x1 - x0, z1 - z0), c = Math.round(l / 6.6); for (let i = 0; i < c; i++) { const u = (i + 0.5) / c, a = (x1 - x0) * -nz + (z1 - z0) * nx > 0, e = [i === 0, i === c - 1]; svykHouse(at(20, -20), [SVYS_KINDS[Math.floor(hash2(++n, 3) * 4)], SVYS_WALLS[Math.floor(hash2(n, 7) * 10)], hash2(n, 9) < 0.4 ? 3 : 2, l / c], svykMix(x0, x1, u), svykMix(z0, z1, u), nx, nz, [e[a ? 0 : 1] ? "gap" : "party", e[a ? 1 : 0] ? "gap" : "party"]); } };
    face(12, -31.4, 46, -31.4, 0, 1); face(48, -10, 48, -30, -1, 0); sh.cast([[12, 0, -31.4], [12, 7.6, -31.4], [46, 7.6, -31.4], [46, 0, -31.4]], 0.16);
    const setts = svykPaved([[0, 0, 1, 1, -1]], true), flags = svykPaved([[7, -31.4, 48, -9.4, 0.02], [48, -14, 69, -9.4, 0.02]], false); flags.material = mats.paved(flags.material as THREE.Material); setts.material = mats.paved(setts.material as THREE.Material);
    root.add(flags, svywStrip([...svysArc(T.x, T.z, 11, 0, -345, 24), [T.x + 11, T.z]], 5.2, 0.15, setts)); g.cyl(T.x, 0.1, T.z, 5.8, 0.2, SVYS_INK.kerb, 28); g.cyl(T.x, 0.13, T.z, 5.4, 0.2, SVYS_INK.grass, 28);
    for (const [x, z] of [[14.6, -9.4], [18.6, -13.8], [20.6, -9]]) sh.tree(g, x, z, 5.4 + hash2(++n, 1), 0.25); for (const [x, z] of [[37, -10], [36, -26], [14, -29.6]]) sh.lamp(g, x, z, 0.17); for (const [x, z, a] of [[39, -17, -1.5], [27, -29.6, 0.2], [16.5, -12.4, -1.2]]) { const b = new Batch(); svykPerson(b, false); g.stamp(b.take(), x, 0.12, z, a); }
  }
  for (const [r, isRoad] of [[road, true], [walk, false]] as const) { const m = svykPaved(r, isRoad); m.material = mats.paved(m.material as THREE.Material); root.add(m); }
  root.add(g.build(mats.solid)!, sh.build()); for (const b of chunks.values()) { const m = b.build(mats.facade); if (m) root.add(m); }
  return root;
}

// ---- The valley ----
function svysValley(ctx: ViewCtx): THREE.Group {
  const root = new THREE.Group(), g = new Batch(), h = new Batch(), I = SVYS_INK, F = SVYS_FLOOR, x1 = svysX(0), y1 = SVYS_EYE.y * (1 - SVYS_K), W = 460, sh = new SvykShades(), river = [x1 * 0.47, x1 * 0.79]; let n = 900;
  svykFlat(g, -SVYS_LONG, -W, river[0], W, F, I.grass, 40); svykFlat(g, river[1], -W, x1, W, F, I.grass, 40); svykFlat(g, river[0], -W, river[1], W, F - 2.5, I.water, 40);
  // The two walls that hold the towns up, with buttresses and courses.
  const face = (x: number, top: number, k: number, step: number, keep = (_z: number) => true) => {
    for (let z = -W; z < W; z += 40) if (keep(z + 20)) for (let y = F; y < top - 0.1; y += 11) { const c = (y - F) / 11 % 2 ? 0x7d7668 : I.wall; g.boxFaces(k > 0 ? 1 : 2, x - k * 0.5, (y + Math.min(top, y + 11)) / 2, z + 20, 1, Math.min(top, y + 11) - y, 40, c); }
    for (let z = -W + step / 2; z < W; z += step) g.span(x - 0.1, F, z - step * 0.08, x + k * step * 0.14, top - step * 0.16, z + step * 0.08, 0x918a7b); for (let z = -W; z < W; z += 40) g.span(x - 0.1, top - step * 0.05, z, x + k * step * 0.035, top - step * 0.012, z + 40, I.cap);
  };
  face(-SVYS_LONG, 0, 1, 13);
  // (The spit is a stone pier, with the same courses and buttresses on its three sides.)
  { const S = SVYS_SPIT, L = SVYS_LONG; for (let y = F; y < -0.1; y += 11) { const q = Math.min(0, y + 11), c = (y - F) / 11 % 2 ? 0xb3a68c : 0xbfb298; g.boxFaces(1 | 16 | 32 | 4 | 8, -L / 2, (y + q) / 2 - 0.03, 0, L, q - y, S * 2, c); }
    const post = (x: number, z: number, dx: number, dz: number) => g.span(x - 1 - (dx < 0 ? 1.8 : 0), F, z - 1 - (dz < 0 ? 1.8 : 0), x + 1 + (dx > 0 ? 1.8 : 0), -2, z + 1 + (dz > 0 ? 1.8 : 0), 0xcdc2aa); for (const z of [-19, -9.5, 0, 9.5, 19]) post(-1, z, 1, 0); for (let x = -9; x > -L; x -= 12) for (const k of [-1, 1]) post(x, k * (S - 1), 0, k);
    g.span(-L, -0.7, -S - 0.45, 0.45, -0.15, S + 0.45, I.cap); } face(x1, y1, -1, 13 * SVYS_K);
  for (const [a, k] of [[river[0], 1], [river[1], -1]]) for (let z = -W; z < W; z += 40) { g.boxFaces(k > 0 ? 1 : 2, a - k * 0.5, F - 1.2, z + 20, 1, 2.6, 40, 0x6f695c); g.span(a - 0.6, F, z, a + 0.6, F + 0.3, z + 40, 0x8b8578); }
  // Along each bank a road and a row of little houses, and trees.
  for (const [x, k] of [[17, 1], [x1 - 17, -1]]) { svykFlat(g, x + k * 3 - 4, -W, x + k * 3 + 4, W, F + 0.05, 0x77746c, 40); for (let z = -250; z < 250; z += 6.7) { if (Math.abs(((z + 1000) % 67) - 60) < 5) continue; const b = new Batch(); svykHouse(b, ["backrow", SVYS_WALLS[Math.floor(hash2(++n, 7) * 10)], hash2(n, 9) < 0.4 ? 3 : 2, 6.66], 0, 0, k, 0); b.liftFrom(0, F); h.stamp(b.take(), x - k * 3.5, 0, z, 0); } }
  for (let i = 0; i < 60; i++) { const x = i % 2 ? river[0] - 3 : river[1] + 3, z = -250 + i * 8.4 + hash2(i, 3) * 4, b = new Batch(); sh.tree(b, 0, 1, 6 + 3 * hash2(i, 4)); g.stamp(b.take(), x, F, z, 0); }
  // Barges on the water, and a low stone bridge well to one side.
  for (const [x, z, l] of [[0.54, -40, 20], [0.7, 34, 24], [0.57, 95, 18], [0.66, -130, 22], [0.71, -78, 14]]) { const X = x1 * x; g.span(X - 2.2, F - 2.6, z - l / 2, X + 2.2, F - 1.3, z + l / 2, 0x3f4247); g.cone(X, F - 1.95, z + l / 2 + 1.4, 1.55, 3, 0x3f4247, 4, Math.PI / 2, 0, 0); g.span(X - 1.7, F - 1.3, z - l / 2 + 4, X + 1.7, F - 0.5, z + l / 2 - 1.5, 0x8a7055); g.span(X - 1.5, F - 1.3, z - l / 2 + 0.5, X + 1.5, F + 0.6, z - l / 2 + 3.5, 0xb0a898); }
  { const z = -178, a = river[0] - 6, b = river[1] + 6, m = 4; g.span(a, F + 2.2, z - 3.6, b, F + 3.4, z + 3.6, 0xa39d8f); for (let i = 0; i <= m; i++) { const x = svykMix(river[0], river[1], i / m); g.span(x - 1.5, F - 3, z - 3.4, x + 1.5, F + 2.4, z + 3.4, 0x979182); } }
  root.add(g.build(ctx.mats.solid)!, h.build(ctx.mats.facade())!); return root;
}

// ---- The camera ----
// Each take: `rise`, the camera's places [s, x, y, z] while it lets the truck go, up to the eye at SVYS_CUT; `after`, its places from then on, in seconds from the crossing; `see`, a point that it looks at on the way,
// with the moments when it begins to turn there, is turned, begins to leave it and has left it, and the view's angle there; `join`, when it goes over to the follow camera behind the truck; and `round`, how much of a turn round the truck that camera has made, [s, turns]. With `bend` the truck goes round the garden at the cliff's top and the follow camera goes after it, along its way.
interface SvysTake { rise: number[][]; tilt: number[]; after: number[][]; see: { at: number[]; when: number[]; fov: number }; join: number[]; round?: number[][]; bend?: boolean }
const SVYS_TAKES: Record<string, SvysTake> = {
  // Up over the roofs, down to the eye, over the valley after the truck, and once round it, which brings the street it left into the picture behind it.
  look: { rise: [[4.4, -72, 60, 36]], tilt: [50, -26, -8, 50], after: [[2.1, -8, 40, 22], [4, 70, 28, 22]], see: { at: [112, -34, -8], when: [0.8, 2.1, 2.2, 3.6], fov: 44 }, join: [1.4, 4.4], round: [[2.4, 0], [6.1, 0.465], [7.3, 0.535], [11.1, 1]] },
  // Up over the roofs, down to the eye, over the valley, and in behind the truck as its road bends back to face the valley.
  bend: { rise: [[4.4, -72, 60, 36]], tilt: [50, -26, -8, 50], after: [[1.9, -10, 36, 20], [3.6, 70, 27, 1]], see: { at: [126, -42, -8], when: [0.8, 1.7, 1.9, 3.2], fov: 26 }, join: [1, 4], bend: true },
  // The same without the turn round the truck.
  fly: { rise: [[4.4, -72, 60, 36]], tilt: [50, -26, -8, 50], after: [[2.6, -6, 38, 46], [4.4, 62, 30, 34]], see: { at: [112, -34, -8], when: [0.9, 2.6, 3.1, 5.2], fov: 44 }, join: [2.6, 7.6] },
  // The same, but the flight swings out to one side and sees the valley in profile.
  side: { rise: [[4.4, -72, 62, 34]], tilt: [50, -26, -8, 50], after: [[3.6, 20, 34, 118]], see: { at: [92, -24, 0], when: [0.9, 3, 3.8, 6], fov: 46 }, join: [3, 8] },
  // Low and out to one side before the eye; afterwards on to the far side, where it looks back.
  back: { rise: [[4, -34, 34, 74]], tilt: [40, -22, -30, 50], after: [[3.4, 60, 30, 70]], see: { at: [30, -20, 0], when: [1, 3.6, 4.2, 6.4], fov: 46 }, join: [2.6, 8] },
};
const SVYS_BEHIND = [-23, 13, 0, 32, 0, -1.5];   // the follow camera's place from the truck, and the point it looks at
const svysSubject: Subject = {
  about: "the street that ends at a valley and goes on beyond it: cam=bend, look, fly, side or back, the camera's take; cam=map, from far off",
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); ctx.renderer.localClippingEnabled = true;
    const take = SVYS_TAKES[p.cam] ?? SVYS_TAKES.bend, way = svykWay(SVYS_BEND), root = new THREE.Group(), base = svykMats(ctx), count = svykCount(ctx, "svyshort"), haze = { value: SVYS_K }, one = { value: 1 }, K = SVYS_K, O = SVYS_EYE;
    const far = { solid: svykFar(base.solid, haze), facade: svykFar(base.facade, haze), paved: (m: THREE.Material) => svykFar(m, haze) }, near = { ...base, paved: (m: THREE.Material) => m };
    const a = svysStreet(near, SVYS_A, 3, 0, SVYS_LONG), b = svysStreet(far, SVYS_B, 3, 400, 0, !!take.bend); b.scale.setScalar(K); b.position.copy(O).multiplyScalar(1 - K); root.add(svgrSkyDome(), a, b, svysValley(ctx));
    // The truck twice, one for each street, each cut where its street ends.
    const twins = [0, 1].map((i) => {
      const d = svykTruck(ctx), hold = new THREE.Group(), k = i ? K : 1, edge = i ? svysX(0) : 0, cut = [new THREE.Plane(new THREE.Vector3(i ? 1 : -1, 0, 0), i ? -edge : 0)], known = new Map<THREE.Material, THREE.Material>(), shadeMat = SVGR_SHADE.clone(); shadeMat.clippingPlanes = cut; const shade = new SvykHull(shadeMat, 0.09); hold.scale.setScalar(k); hold.add(d.truck.root, shade.mesh); root.add(hold);
      const own = (m: THREE.Material) => { let c = known.get(m); if (!c) { c = svykFar(m, i ? haze : one, cut); known.set(m, c); known.set(c, c); } return c; };
      return { d, hold, shade, dress() { d.truck.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material); }); } };
    });
    const E = twins[0].d.E, mid = (E.front + E.rear) / 2, half = (E.front - E.rear) / 2 + 0.3, truckX = (t: number) => (t - SVYS_CUT) * SVYS_V;
    const v3 = () => new THREE.Vector3(), eye = v3(), look = v3(), tmp = v3(), aim = v3(), was = v3(), slip = 1.6; let fov = 50;
    // Where the camera is while it lets the truck go. It comes on to the eye along x alone, at `slip` m/s.
    const start = [2.2, truckX(2.2) + SVYS_BEHIND[0], SVYS_BEHIND[1], SVYS_LANE], keys = [start, ...take.rise, [SVYS_CUT - 1.1, O.x - slip * 1.7, O.y, O.z], [SVYS_CUT + 0.6, O.x, O.y, O.z]];
    const T1 = SVYS_CUT + 0.55;   // when the truck is whole on the far street
    const hold = (x: number) => x <= 0 ? x : 0.5 * Math.tanh(x / 0.5), anchor = (t: number) => O.x + Math.min(0, slip * hold(t - T1));
    // (Until then the far street's own size is taken about the camera's place at that moment.)
    const farX = (x: number, t: number) => { const c = anchor(t) - O.x; return O.x + c + K * (x - O.x - c); };
    const pose = (t: number) => {
      const x = truckX(t); eye.set(x + SVYS_BEHIND[0], SVYS_BEHIND[1], SVYS_LANE); tmp.set(svykThrough(keys, t, 1), svykThrough(keys, t, 2), svykThrough(keys, t, 3)); eye.lerp(tmp, svykStep(t, 1.6, 4.4));
      // It looks at a point ahead of the truck, and at the truck itself as it falls behind. At the top of its rise it looks at the valley.
      const T = take, d = t - T1, s = svykStep(t, 2, 5), e = svykStep(d, T.join[0], T.join[1]), up = svykStep(t, 2, 5) * (1 - svykStep(t, 5, SVYS_CUT - 1.2)), w = s * (1 - e);
      look.set(x + svykMix(SVYS_BEHIND[3], 9, w), svykMix(0, 1.5, w), svykMix(SVYS_LANE + SVYS_BEHIND[5], 1.5, w)); aim.set(T.tilt[0], T.tilt[1], T.tilt[2]); look.lerp(aim, up * 0.72);
      const F = T.see.when; fov = svykThrough([[1.8, 50], [4.8, T.tilt[3]], [SVYS_CUT - 0.8, 20], [T1 + F[0] - 0.4, 20], [T1 + F[1], T.see.fov], [T1 + F[2], T.see.fov], ...(T.round ? [[T1 + T.round[1][0], 38], [T1 + T.round[2][0], 38], [T1 + T.round[3][0], 50]] : [[T1 + T.join[1], T.bend ? 53 : 50], [T1 + 9, T.bend ? 53 : 50], [T1 + 11, 50]])], t);
      // The point looked at goes out along the line of sight to the far street, and the camera sets off after the truck.
      const g = svykStep(t, SVYS_CUT - 1, T1 + 1); if (g > 0) { aim.copy(look).sub(O).multiplyScalar(K).add(O); look.lerp(aim, g); }
      if (d > 0) {
        aim.set(T.see.at[0], T.see.at[1], T.see.at[2]); look.lerp(aim, svykStep(d, F[0], F[1]) * (1 - svykStep(d, F[2], F[3])));
        const path = [[0.7, eye.x, O.y, O.z], ...T.after, [T.after[T.after.length - 1][0] + 4, 200, 0, 10]]; if (d > 0.7) eye.set(svykThrough(path, d, 1), svykThrough(path, d, 2), svykThrough(path, d, 3));
        was.copy(eye);
        // (The follow camera. As it goes round the truck it passes high over the roofs, and in front of the truck it looks along the street behind it.)
        const A = T.round ? svykThrough(T.round, d, 1) * Math.PI * 2 : 0, c = (1 - Math.cos(A)) / 2, h = Math.abs(Math.sin(A)); tmp.set(x + svykMix(SVYS_BEHIND[0], 27, c), svykMix(SVYS_BEHIND[1], 15, c) + 15 * h, SVYS_LANE + 14 * Math.sin(A));
        tmp.set(farX(tmp.x, t), O.y + K * (tmp.y - O.y), O.z + K * (tmp.z - O.z)); eye.lerp(tmp, e);
        if (T.bend) {
          // (It keeps 23 m behind on the truck's own way, and looks at the middle of the next stretch of it, high enough to have the street it left, on top of the pier, in the picture.)
          const s = x - SVYS_FROM; tmp.set(0, 0, 0); for (const b of [19, 23, 27]) { const q = way.at(s - b); tmp.x += q.x / 3; tmp.z += q.z / 3; } tmp.set(farX(tmp.x, t), O.y + K * (13 - O.y), O.z + K * (tmp.z - O.z)); eye.copy(was).lerp(tmp, e);
          let ax = 0, az = 0; for (const f of [3, 9, 15, 21, 27]) { const q = way.at(s + f); ax += q.x / 5; az += q.z / 5; } aim.set(farX(ax, t), O.y + K * (svykMix(0.5, 4.2, svykStep(d, 3.4, 5.8)) - svykMix(0, 1.8, svykStep(d, 8.6, 11.4)) - O.y), O.z + K * (az - 0.8 - O.z)); look.lerp(aim, svykStep(d, 1.4, 3.8));
        }
        if (T.round) { aim.set(farX(x + svykMix(SVYS_BEHIND[3], -20, c) * (1 - 0.6 * h), t), O.y + K * (svykMix(0, 3, c) - O.y), O.z + K * (svykMix(SVYS_LANE + SVYS_BEHIND[5], 1, c) - O.z)); look.lerp(aim, svykStep(d, 1.6, 4)); }
      }
    };
    return {
      root, focus: new THREE.Vector3(20, 0, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t) {
        pose(t); const x = truckX(t); const clear = svykMix(1, 1.9, svykStep(t, T1 + 1, T1 + 4)); haze.value = svykMix(K, 1.5, t < T1 ? svykStep(eye.y, O.y + 2, O.y + 32) : 0) / clear;   // (the near town's haze thins as the camera takes on the far one's scale)
        twins.forEach(({ d, hold: h, shade, dress }, i) => {
          h.visible = i ? x + half + 5 > 0 : x - half < 0.3; if (!h.visible) return;
          if (i) h.position.set(farX(0, t), O.y * (1 - K), O.z * (1 - K)); const s = x - SVYS_FROM - mid, q = i && take.bend && x > 6 ? way.at(s) : { x: x - mid, z: SVYS_LANE, yaw: 0 }; d.pose(q.x, q.z, q.yaw, x + 200, SVYS_V, t, i && take.bend ? way.curve(s + 3) : 0); dress(); shade.set(svykTruckShade(E, q.x, q.z, q.yaw));
        });
        svgrLight(ctx, 0, ctx.scene); const fog = ctx.scene.fog as THREE.Fog; fog.near = 110 * clear; fog.far = 520 * clear; count(t);
      },
      camera(cam, shot, t) {
        pose(t); cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look); cam.fov = fov; cam.near = 1;
        if (shot.params.cam === "map") { cam.position.set(30, 150, 330); cam.lookAt(60, -30, 0); cam.fov = 40; } return true;
      },
    };
  },
};
export const SUBJECTS_SVYSHORT: Record<string, Subject> = { svyshort: svysSubject };
