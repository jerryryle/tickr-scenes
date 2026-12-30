// More impossible things for the surreal town's quiet street (tools/view.ts), beside those of its houses (svhouses.ts), its people (svpeople.ts) and its hall.
// `svmoMore` builds them all, and svblock.ts puts them in the block:
//   left of the road, by x: a roof that is raised like a hat (-42), a house whose storeys are drawers (-24), chimneys that smoke square clouds (-17), a boulder with a
//   house on it over the crossing (9), a house front of stage curtains (38), a street lamp that sheds the other time of day (58), a comb as tall as a house in the next crossing (87);
//   right of it: a row of things that drift out of a dormer (-46), a shaving brush on a roof (-35), a glass of noon sky on another (-5), a canvas that shows the street
//   behind it at the other time of day (9), a window whose pieces keep the sky (39), a locomotive in a fireplace (46);
//   over both: men in bowler hats at even spacing (46 to 78) and birds that are holes in the sky.
// Every pose is a function of the time alone. What moves is the parts of one BatchedMesh, what is filled with sky is one mesh whose moving corners are written each frame,
// and the shadows are a BatchedMesh too. The canvas and the lamp are done in the street's own materials (svground.ts SVGR_OTHER).
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { SVGR_CAST, SVGR_OTHER, SVGR_SHADE } from "./svground.ts";
import type { ViewCtx } from "./subject.ts";
import { svskMaterial } from "./svsky.ts";

const SVMO_INK = { chalk: 0xe0d9c8, bone: 0xd6cbb0, iron: 0x26292d, black: 0x17181b, brass: 0xb59a68, oxblood: 0x5a2a28, curtain: 0x7a302c, curtainDark: 0x4e1f1d, wood: 0x8a7055, woodDark: 0x5c452f, slate: 0x43484f, lead: 0x5b6066, rock: 0x8f8a7e, blue: 0x7f8a94, putty: 0xcfc4ac, brick: 0x8d6a5e, glass: 0x34373a, room: 0xb39d78, cloud: 0xffffff };
type SvmoP = readonly [number, number, number];
const svmoClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const svmoEase = (v: number) => { const c = svmoClamp(v); return c * c * (3 - 2 * c); };
const svmoMod = (a: number, n: number) => ((a % n) + n) % n;
const svmoHash = (n: number) => svmoMod(Math.sin(n * 127.1 + 11.7) * 43758.5453, 1);
// Out and back once in `round` seconds: 0, then up over `go` seconds, held for `hold`, and down again over `go`.
const svmoOut = (t: number, round: number, go: number, hold: number) => { const u = svmoMod(t, round); return svmoEase(u / go) * (1 - svmoEase((u - go - hold) / go)); };

// ---- what the things are built in ------------------------------------------------------------------------
type SvmoSet = (id: number, x: number, y: number, z: number, yaw?: number, tilt?: number, roll?: number, sx?: number, sy?: number, sz?: number) => void;   // (tilt turns about x, then roll about z, then yaw about y)
interface SvmoKit {
  still: Batch;                                                              // what stands still
  clear: Batch;                                                              // still glass, seen through
  sky: number[];                                                             // still triangles of sky, their corners
  shape(draw: (b: Batch) => void): number;                                   // a moving shape
  use(shape: number, bright?: number): number;                               // an instance of one; `bright`: how much brighter it is drawn after dark than its colour
  set: SvmoSet;
  skyFlight(tris: number): (n: number, P: SvmoP) => void;                    // room for moving triangles of sky, written corner by corner
  shade(P: SvmoP[] | number): number; shadow(id: number, x: number, z: number, sx: number, sz?: number, y?: number): void;   // a shadow's shape, a polygon on the ground or a soft disc of n rings, and where it lies
}
type SvmoFrame = (t: number) => void;
const svmoPuffs = (b: Batch, list: number[][], c = SVMO_INK.cloud) => { for (const [x, y, z, r, s] of list) b.lathe("svmoPuff", [[0, 0], [0.6, 0.1], [0.94, 0.33], [1, 0.52], [0.86, 0.76], [0.5, 0.94], [0, 1]], x, y - r * s, z, r, 2 * r * s, c, 10); };
const svmoLit = (b: Batch, draw: () => void) => { b.aux.set(0, 0, -2); draw(); b.aux.set(0, 0, -1); };   // (faces that glow after dark)
const svmoSkyQuad = (k: SvmoKit, a: SvmoP, b: SvmoP, c: SvmoP, d: SvmoP) => { k.sky.push(...a, ...b, ...c, ...a, ...c, ...d); };

// ---- left of the road ------------------------------------------------------------------------------------
// The roof of the low house is raised to whoever passes, chimney and all, and put back. Under it is noon sky, on the far wall and the back of the open top.
function svmoHat(k: SvmoKit, hat: THREE.Object3D): SvmoFrame {
  const { x, y, z } = hat.position, w = 2.72, deep = 9.3, put = k.skyFlight(4);
  k.still.span(x - w, y - 0.12, z - deep, x + w, y - 0.04, z - 0.2, SVMO_INK.room);
  return (t) => {
    const u = svmoOut(t + 0.6, 6.5, 1.3, 1.9), up = 1.9 * u, tip = 0.17 * u; hat.position.set(x, y + up, z + 0.6 * u); hat.rotation.x = tip;
    // (The sky reaches up into the roof, and lies flat while the roof is on.)
    const f = y + up * 1.05, b = y + (up + deep * Math.sin(tip)) * 1.02, X = x + w, Z = z - deep, P: SvmoP[] = [[X, y, z - 0.1], [X, y, Z], [X, b, Z], [X, f, z - 0.1], [x - w, y, Z], [X, y, Z], [X, b, Z], [x - w, b, Z]]; [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7].forEach((v, n) => put(n, P[v]));
  };
}
// The tall house's three upper storeys are drawers, each with its windows and two brass knobs, and clouds lie in them.
function svmoDrawers(k: SvmoKit): SvmoFrame {
  const x = -23.55, z = -9.4, w = 4.7, I = SVMO_INK, H = 2.62, deep = 2.2, y0 = 3.75;
  const drawer = k.shape((b) => {
    b.box(0, H / 2, -0.06, w, H, 0.24, I.blue); for (const [y, h] of [[0.09, 0.18], [H - 0.09, 0.18]]) b.box(0, y, 0.02, w + 0.02, h, 0.3, I.chalk); for (const s of [-1, 1]) b.box(s * (w / 2 - 0.08), H / 2, 0.02, 0.17, H, 0.3, I.chalk);
    for (const u of [-1.45, 0, 1.45]) { b.box(u, 1.36, 0.07, 1.04, 1.86, 0.06, I.chalk); svmoLit(b, () => b.box(u, 1.36, 0.1, 0.8, 1.62, 0.05, I.glass)); b.box(u, 1.36, 0.13, 0.8, 0.07, 0.03, I.chalk); b.box(u, 1.36, 0.13, 0.05, 1.62, 0.03, I.chalk); }
    for (const u of [-0.725, 0.725]) { b.cyl(u, 1.3, 0.24, 0.08, 0.3, I.brass, 8, Math.PI / 2); b.ico(u, 1.3, 0.45, 0.2, I.brass); }
    for (const s of [-1, 1]) b.box(s * (w / 2 - 0.22), 0.95, -deep / 2 - 0.1, 0.12, 1.7, deep, 0xa08a62); b.box(0, 0.2, -deep / 2 - 0.1, w - 0.4, 0.16, deep, I.woodDark);
  }), cloud = k.shape((b) => svmoPuffs(b, [[-1.35, 0, 0, 0.62, 0.8], [-0.55, 0.25, 0.1, 0.75, 0.85], [0.4, 0.15, -0.1, 0.8, 0.8], [1.3, -0.02, 0.1, 0.62, 0.8], [0, -0.1, 0.45, 0.6, 0.7], [0, 0, -0.55, 0.65, 0.8]]));
  const ids = [0, 1, 2].map((i) => ({ i, d: k.use(drawer), c: k.use(cloud, 4) }));
  for (let i = 0; i < 3; i++) k.still.box(x, y0 + i * 2.95 + H / 2, z + 0.03, w - 0.1, H - 0.1, 0.05, 0x1b1c1e);
  return (t) => { for (const { i, d, c } of ids) { const u = svmoOut(t + 1.2 - i * 1.5, 7, 1.4, 1.6), o = z + 0.2 + deep * 0.92 * u; k.set(d, x, y0 + i * 2.95, o); k.set(c, x, y0 + i * 2.95 + 1.45 + 0.55 * u, o - 1.1, 0, 0, 0, 1, Math.max(0.01, u), 1); } };
}
// Smoke in cubes.
function svmoSquares(k: SvmoKit): SvmoFrame {
  const cube = k.shape((b) => b.box(0, 0, 0, 1, 1, 1, SVMO_INK.cloud)), N = 8, from: SvmoP[] = SVMO_POTS, ids = from.map(() => Array.from({ length: N }, () => k.use(cube, 4)));
  return (t) => from.forEach(([x, y, z], s) => ids[s].forEach((id, i) => {
    const u = svmoMod(t / 9 + i / N + s * 0.37, 1), r = (0.45 + 0.75 * u) * svmoEase(u * 8) * svmoEase((1 - u) * 5);
    k.set(id, x + 7 * u ** 1.6, y + 0.4 + 2.6 * svmoEase(u * 1.3), z + 0.15 * Math.sin(i * 1.3), 0.35, 0, 0, Math.max(1e-3, r));
  }));
}
const SVMO_POTS: SvmoP[] = [[-17.4, 11.6, -16], [-14.7, 11.2, -14.2]];
// The boulder that hangs over the crossing, with a house of the street on it.
function svmoBoulder(k: SvmoKit): SvmoFrame {
  const I = SVMO_INK, X = 9.2, Y = 7.3, Z = -15.4;
  const rock = k.shape((b) => {
    const g = new THREE.IcosahedronGeometry(1, 3), P = g.getAttribute("position").array, at = (i: number): SvmoP => {
      const x = P[i], y = P[i + 1], z = P[i + 2], n = 1 + 0.13 * Math.sin(x * 3.1 + y * 2.3 + 1) + 0.1 * Math.sin(z * 4.3 - y * 3.7) + 0.05 * Math.sin(x * 8 + z * 7 + y * 6), q = y > 0.42 ? 0.42 + (y - 0.42) * 0.15 : y;   // (its top is worn flat)
      return [x * n * 3.9 * (y < 0 ? 1 + y * 0.35 : 1), q * n * 2.5, z * n * 3.4];
    };
    for (let i = 0; i < P.length; i += 9) { const a = at(i), c = at(i + 3), d = at(i + 6); b.tri(...a, ...c, ...d, svmoHash(i) < 0.5 ? I.rock : 0x857f73, [a[0] + c[0] + d[0], a[1] + c[1] + d[1], a[2] + c[2] + d[2]]); }
    const y = 1.0, w = 2.5, d = 2.3, h = 2.7; b.box(0, y + h / 2, 0, w, h, d, I.brick); b.prism(0, y + h + 0.6, 0, w + 0.24, 1.2, d + 0.3, I.slate); b.box(0, y + h, 0, w + 0.12, 0.14, d + 0.2, I.chalk);
    b.box(0.75, y + h + 1.15, 0, 0.5, 1.3, 0.6, I.brick); for (const s of [-0.15, 0.15]) b.cyl(0.75, y + h + 1.95, s, 0.1, 0.35, 0x86695a, 6);
    // (A door and windows on the front, which is +z, and windows on the end that the traffic comes towards.)
    b.box(0.68, y + 0.75, d / 2, 0.72, 1.5, 0.12, I.chalk); b.box(0.68, y + 0.7, d / 2 + 0.03, 0.52, 1.3, 0.12, 0x26362f);
    for (const [u, v] of [[-0.55, 0.85], [-0.55, 2], [0.6, 2.05]]) { b.box(u, y + v, d / 2, 0.76, 0.96, 0.1, I.chalk); svmoLit(b, () => b.box(u, y + v, d / 2 + 0.03, 0.54, 0.74, 0.1, I.glass)); }
    for (const [u, v] of [[-0.5, 0.85], [0.5, 0.85], [-0.5, 2], [0.5, 2]]) { b.box(-w / 2, y + v, u, 0.1, 0.96, 0.72, I.chalk); svmoLit(b, () => b.box(-w / 2 - 0.03, y + v, u, 0.1, 0.74, 0.5, I.glass)); }
  }), id = k.use(rock, 3), sh = k.shade(3);
  return (t) => { const h = Y + 0.6 * Math.sin(t * 0.8); k.set(id, X, h, Z, 0.25 * Math.sin(t * 0.35), 0.03 * Math.sin(t * 0.6), 0); k.shadow(sh, X + 1.6, Z - 0.4, 3.9 - 0.25 * (h - Y), 3.3); };
}
// The house whose front is a stage: two curtains between its walls, drawn aside on the noon sky.
function svmoCurtains(k: SvmoKit): SvmoFrame {
  const x0 = 34.95, x1 = 41.35, z = -9.0, y0 = 0.6, y1 = 9.3, I = SVMO_INK, b = k.still, W = (x1 - x0) / 2, folds = 9;
  svmoSkyQuad(k, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  b.span(x0 - 0.25, CURB_H, -9.4, x1 + 0.25, y0, -8.72, I.chalk); for (const x of [x0 - 0.12, x1 + 0.12]) b.box(x, (y0 + y1) / 2, -9.05, 0.36, y1 - y0, 0.72, I.chalk); b.span(x0 - 0.35, y1 + 0.2, -9.4, x1 + 0.35, y1 + 0.65, -8.55, I.chalk);
  // (The pelmet hangs in scallops.)
  for (let i = 0; i < 8; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / 8; b.box(x, y1 - 0.15, -8.72, (x1 - x0) / 8, 0.75, 0.1, i % 2 ? I.curtain : 0x6a2926); b.cyl(x, y1 - 0.52, -8.72, (x1 - x0) / 16, 0.1, i % 2 ? I.curtain : 0x6a2926, 14, Math.PI / 2); }
  // One curtain, from its outer edge at x 0 to 1, in folds.
  const cloth = k.shape((b) => { for (let i = 0; i < folds * 2; i++) { const p = i / folds / 2, q = (i + 1) / folds / 2, n = i % 2 ? 0 : 0.13, m = i % 2 ? 0.13 : 0, c = i % 2 ? I.curtainDark : I.curtain, h = y1 - y0; b.tri(p, 0, n, q, 0, m, q, h, m, c, [0, 0, 1]); b.tri(p, 0, n, q, h, m, p, h, n, c, [0, 0, 1]); } });
  const L = k.use(cloth), R = k.use(cloth);
  return (t) => { const u = svmoOut(t + 0.6, 8, 2.2, 2.4), w = W * (1.0 - 0.78 * u); k.set(L, x0, y0, z + 0.06, 0, 0, 0, w, 1, 1 + u * 0.6); k.set(R, x1, y0, z + 0.06, 0, 0, 0, -w, 1, 1 + u * 0.6); };
}
// The lamp that sheds the other time of day: night by day, with stars in it, and noon by night, with a small cloud.
const SVMO_LAMP = { x: 58, y: CURB_H + 4.75, z: -6.75, slope: 0.72 };
function svmoLamp(k: SvmoKit, root: THREE.Object3D, night: { value: number }): SvmoFrame {
  const { x, y, z, slope } = SVMO_LAMP, h = y - CURB_H; SVGR_OTHER.uSvLamp.value.set(x, y, z, slope);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(h * slope, h, 28, 1, true).translate(0, -h / 2, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })); beam.position.set(x, y, z); beam.renderOrder = 3; root.add(beam);
  const star = k.shape((b) => { b.box(0, 0, 0, 1, 0.24, 0.24, SVMO_INK.cloud); b.box(0, 0, 0, 0.24, 1, 0.24, SVMO_INK.cloud); b.box(0, 0, 0, 0.24, 0.24, 1, SVMO_INK.cloud); }), puff = k.shape((b) => svmoPuffs(b, [[-0.5, 0, 0, 0.4, 0.7], [0, 0.12, 0, 0.55, 0.8], [0.5, 0, 0.05, 0.4, 0.7]])), N = 14;
  const stars = Array.from({ length: N }, () => k.use(star, 4)), cloud = k.use(puff, 4);
  return (t) => {
    const dark = night.value > 0.5, m = beam.material as THREE.MeshBasicMaterial; m.color.setHex(dark ? 0xbfe0ff : 0x0a1230); m.opacity = dark ? 0.3 : 0.5;
    // (They stand on the cone's near side, since its far side is behind the lit air.)
    stars.forEach((id, i) => { const d = 1.3 + 3 * svmoHash(i + 3), a = Math.PI * (0.55 + 0.9 * svmoHash(i * 5 + 1)), r = d * slope * 1.02; k.set(id, x + Math.cos(a) * r, y - d, z + Math.abs(Math.sin(a)) * r, 0.4, 0, 0, dark ? 1e-3 : 0.17 + 0.07 * Math.sin(t * 2 + i * 1.9)); });
    k.set(cloud, x - 1.1 + 0.6 * Math.sin(t * 0.6), y - 2.9, z + 1.6, 0.3, 0, 0, dark ? 1.15 : 1e-3);
  };
}
// The comb stands on its end on the pavement line of the next crossing street, as tall as the houses, its face to the traffic. Half of its teeth are the fine ones.
function svmoComb(k: SvmoKit): SvmoFrame {
  const X = 86.5, z0 = -12.9, wide = 5, H = 9.4, c = 0x1f2024, x = 0, y = CURB_H, id = k.use(k.shape((b) => {   // (its back is at z0, away from the road)
  b.span(x - 0.24, y, z0, x + 0.24, y + H, z0 + 1.35, c); b.cyl(x, y + H / 2, z0, 0.24, H, c, 10); b.span(x - 0.27, y + 0.7, z0 + 0.5, x - 0.2, y + H - 0.7, z0 + 0.62, 0x43464e);
  for (const e of [0.27, H - 0.27]) b.box(x, y + e, z0 + wide / 2 + 0.2, 0.48, 0.54, wide - 0.4, c);
  const rows: [number, number, number, number][] = [[0.54, H / 2, 6, 0.38], [H / 2, H - 0.54, 9, 0.22]];
  for (const [h0, h1, n, th] of rows) for (let i = 0; i < n; i++) b.box(x, y + h0 + (i + 0.5) * (h1 - h0) / n, z0 + 1.3 + (wide - 1.5) / 2, 0.3, th, wide - 1.5, c);
  }), 3);
  k.shadow(k.shade([[0, 0, 0], [0, 0, wide], [0, H, wide], [0, H, 0]]), X, z0, 1);
  return () => k.set(id, X, 0, 0);
}

// ---- right of the road -----------------------------------------------------------------------------------
// A chair, a tuba, an umbrella and a hat leave by a dormer one after another and drift up the street.
function svmoAttic(k: SvmoKit): SvmoFrame {
  const I = SVMO_INK, umbrella = (b: Batch) => {
    b.cyl(0, 0.1, 0, 0.035, 2, I.woodDark, 6); b.box(0.12, -0.95, 0, 0.3, 0.08, 0.07, I.woodDark); const p = (i: number, r: number, y: number): SvmoP => [Math.cos(i * Math.PI / 4) * r, y, Math.sin(i * Math.PI / 4) * r];
    for (let i = 0; i < 8; i++) for (const [s, c] of [[1, i % 2 ? 0x1b1c20 : 0x2c2f36], [-1, 0x43474f]]) { const a = p(i, 1.15, 0.6), d = p(i + 1, 1.15, 0.6), e = p(i, 0.7, 0.95), f = p(i + 1, 0.7, 0.95), n: SvmoP = [0, s, 0]; b.tri(...a, ...d, ...f, c, n); b.tri(...a, ...f, ...e, c, n); b.tri(...e, ...f, 0, 1.12, 0, c, n); }
  }, chair = (b: Batch) => {
    const c = I.woodDark, d = 0x7a5a3a; for (const u of [-0.42, 0.42]) { b.box(-0.42, 0.3, u, 0.12, 2.2, 0.12, c); b.box(0.42, -0.35, u, 0.12, 0.9, 0.12, c); } b.box(0, 0.12, 0, 1.02, 0.14, 1.02, d); for (const y of [0.65, 0.98, 1.3]) b.box(-0.42, y, 0, 0.09, 0.18, 0.84, d);
  }, tuba = (b: Batch) => {
    const c = 0xc2a25c, loop: number[][] = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2 + Math.PI / 2; loop.push([Math.cos(a) * 0.5, -0.35 + Math.sin(a) * 0.75, 0]); }
    b.skin(loop, () => 0.17, () => c, 8); b.lathe("svmoBell", [[0.2, 0], [0.24, 0.35], [0.36, 0.65], [0.62, 0.88], [1, 1]], 0.42, -0.5, 0, 0.72, 1.85, c, 14); b.cyl(0.42, 1.33, 0, 0.7, 0.03, 0x4a3a20, 14); for (const u of [-0.15, 0.05, 0.25]) b.cyl(u, 0.1, 0.16, 0.08, 0.7, 0xa8894a, 6); b.skin([[-0.3, 0.3, 0], [-0.7, 0.6, 0], [-0.95, 0.55, 0]], () => 0.06, () => c, 6);
  }, bowler = (b: Batch) => { b.cyl(0, -0.35, 0, 0.85, 0.09, I.black, 14); b.lathe("svmoHat", [[1, 0], [1.02, 0.42], [0.86, 0.76], [0.5, 0.96], [0, 1]], 0, -0.33, 0, 0.58, 0.78, I.black, 14); b.cyl(0, -0.22, 0, 0.6, 0.16, 0x4a4d55, 14); };
  const things = [chair, tuba, umbrella, bowler, chair, tuba].map((d) => k.use(k.shape(d), 3)), N = things.length, from: SvmoP = [-45.55, 7.95, 9.9], way = 18;
  return (t) => things.forEach((id, i) => {
    const d = svmoMod(t * 0.9 + i * way / N, way), out = svmoEase(d / 2.6), s = 0.92 * svmoEase((d - 0.2) / 1.5) * svmoEase((way - d) / 2);   // (m along the way)
    k.set(id, from[0] + Math.max(0, d - 1.4) * 0.92, from[1] + 0.15 * out + 1.9 * svmoEase((d - 2) / (way - 6)), from[2] - 2.5 * out, 0.5 + 0.35 * Math.sin(t * 0.5 + i), 0.12 * Math.sin(t * 0.9 + i * 2), 0.14 * Math.sin(t * 0.7 + i * 1.3), Math.max(1e-3, s));
  });
}
function svmoBrush(k: SvmoKit): SvmoFrame {
  const x = 0, y = 0, z = 0, I = SVMO_INK, id = k.use(k.shape((b) => {
  b.lathe("svmoBrushFoot", [[0.8, 0], [1, 0.04], [0.98, 0.2], [0.62, 0.34], [0.5, 0.5], [0.66, 0.72], [0.92, 0.86], [0.92, 1]], x, y, z, 0.95, 1.75, I.oxblood, 16); b.cyl(x, y + 1.8, z, 0.92, 0.18, I.brass, 16);
  b.lathe("svmoBristle", [[0.62, 0], [0.8, 0.35], [0.95, 0.7]], x, y + 1.88, z, 1.35, 1.0, 0x4a4038, 16); b.lathe("svmoTip", [[0.95, 0], [1, 0.3], [0.86, 0.68], [0.5, 0.93], [0, 1]], x, y + 2.58, z, 1.35, 1.25, I.chalk, 16);
  }), 2.6);
  return () => k.set(id, -35.05, 10.1, 12.4);
}
// The glass that holds noon sky, on the lead of the corner house's roof, with a cloud over its rim.
function svmoGlass(k: SvmoKit): SvmoFrame {
  const x = -4.7, y = 9.85, z = 14.5, H = 4.5, c = 0xc9d2d2, bowl: [number, number][] = [[0.05, 0], [0.55, 0.1], [0.86, 0.3], [1, 0.55], [0.97, 0.8], [0.86, 1]], R = 1.7, h = 2.9, top = y + H, foot = top - h;
  k.still.lathe("svmoFoot", [[1, 0], [1, 0.04], [0.3, 0.12], [0.1, 0.25], [0.075, 0.8], [0.14, 1]], x, y, z, 1.25, H - h + 0.08, c, 16); const ring = (r: number, yy: number, w: number) => k.still.skin(Array.from({ length: 21 }, (_, i) => [x + Math.cos(i / 10 * Math.PI) * r, yy, z + Math.sin(i / 10 * Math.PI) * r]), () => w, () => c, 5); ring(R * 0.86, top, 0.07);
  k.clear.lathe("svmoBowl", bowl, x, foot, z, R, h, 0xffffff, 20);
  const fill = new Batch(); fill.lathe("svmoFill", [[0.03, 0], [0.55, 0.13], [0.86, 0.4], [1, 0.74], [1, 1], [0, 1]], x, foot + 0.06, z, R * 0.965, h * 0.72, 0xffffff, 20); k.sky.push(...fill.take().pos);
  const puff = k.use(k.shape((b) => svmoPuffs(b, [[-0.75, 0, 0, 0.5, 0.75], [-0.1, 0.2, 0, 0.72, 0.85], [0.6, 0.05, 0.1, 0.55, 0.75], [0, -0.05, 0.4, 0.5, 0.7]])), 4);
  return (t) => k.set(puff, x + 0.25 * Math.sin(t * 0.7), top - 0.1 + 0.35 * Math.sin(t * 0.9), z, 0.4 * Math.sin(t * 0.3));
}
// The canvas on its easel in the crossing street. It shows just what stands behind it, by night in the day and at noon after dark: what is seen through it is lit so
// (svground.ts), and the open sky in it is a sheet of sky drawn behind everything.
function svmoCanvas(k: SvmoKit, root: THREE.Object3D, night: { value: number }): SvmoFrame {
  const C: SvmoP = [9.5, 4.15, 13.6], yaw = 0.16, hw = 3.4, hh = 2.45, U: SvmoP = [Math.sin(yaw) * hw, 0, Math.cos(yaw) * hw], b = k.still, I = SVMO_INK, ry = Math.PI / 2 - yaw, at = (u: number, v: number, d = 0): SvmoP => [C[0] + U[0] * u + Math.cos(yaw) * d, C[1] + hh * v, C[2] + U[2] * u - Math.sin(yaw) * d];
  SVGR_OTHER.uSvC.value.set(...C); SVGR_OTHER.uSvU.value.set(...U); SVGR_OTHER.uSvV.value.set(0, hh, 0);
  const g = new THREE.BufferGeometry(), q = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]; g.setAttribute("position", new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => [...q[i]]), 3));
  const mat = svskMaterial().clone(); mat.depthTest = mat.depthWrite = false; const far = new THREE.Mesh(g, mat); far.renderOrder = -9; root.add(far);
  const stars = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, vertexShader: mat.vertexShader, fragmentShader: `varying vec3 vRay;
    void main() { vec3 d = normalize(vRay); vec2 q = vec2(atan(d.z, d.x), d.y) * 34.0, c = floor(q), f = fract(q) - 0.5; float h = fract(sin(dot(c, vec2(41.3, 289.1))) * 43758.5);
      vec3 sky = mix(vec3(0.13, 0.20, 0.42), vec3(0.04, 0.07, 0.20), clamp(d.y * 3.0, 0.0, 1.0)); gl_FragColor = vec4(mix(sky, vec3(1.0, 0.97, 0.85), step(0.72, h) * (1.0 - smoothstep(0.09, 0.16, length(f)))), 1.0); }` });
  // (The canvas's edges, which stand a little before it, and the easel: a ledge, two legs, a mast with its clamp, and the foot of the leg behind.)
  const bar = (u0: number, v0: number, u1: number, v1: number, w: number, c: number, d = -0.06, th = 0.16) => { const p = at(u0, v0, d), r = at(u1, v1, d), l = Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]), across = Math.hypot(r[0] - p[0], r[2] - p[2]) * Math.sign(u1 - u0 || 1); b.boxR((p[0] + r[0]) / 2, (p[1] + r[1]) / 2, (p[2] + r[2]) / 2, w, l + w, th, c, 0, -ry, -Math.atan2(across, r[1] - p[1])); };
  for (const [u0, v0, u1, v1] of [[-1, -1, -1, 1], [1, -1, 1, 1]]) bar(u0, v0, u1, v1, 0.13, I.chalk); for (const v of [-1, 1]) { const p = at(0, v, -0.06); b.box(p[0], p[1], p[2], 2 * hw + 0.13, 0.13, 0.16, I.chalk, -ry); }
  const ledge = at(0, -1.09, -0.1); b.box(ledge[0], ledge[1], ledge[2], hw * 1.5, 0.24, 0.5, I.wood, -ry);
  const low = (CURB_H - 0.13 - C[1]) / hh; for (const s of [-1, 1]) bar(s * 0.55, low, s * 0.42, -1.08, 0.26, I.wood, 0.05, 0.26); bar(0, 1.02, 0, 1.42, 0.26, I.wood, 0.08, 0.26); const clamp = at(0, 1.05, -0.08); b.box(clamp[0], clamp[1], clamp[2], 0.8, 0.26, 0.4, I.woodDark, -ry);
  k.shadow(k.shade([[-0.35, C[1] - hh, -hw], [0.35, C[1] - hh, hw], [0.35, C[1] + hh, hw], [-0.35, C[1] + hh, -hw]]), C[0], C[2], 1);
  return () => { far.material = night.value > 0.5 ? mat : stars; };
}
// The window that breaks: its pieces fall to the pavement with the sky still in them, lie there, and go back.
function svmoWindow(k: SvmoKit): SvmoFrame {
  const x = 39.15, y = 5.15, z = 9.4, w = 4.3, h = 2.7, I = SVMO_INK, b = k.still, out = z - 0.32;
  b.box(x, y, z - 0.12, w + 0.5, h + 0.5, 0.3, I.chalk); b.box(x, y - h / 2 - 0.34, z - 0.25, w + 0.9, 0.2, 0.6, I.chalk); b.box(x, y, z - 0.26, w, h, 0.06, 0x1e1b19);
  const c = [0.35, 0.25], rim = [[-1, -1], [-0.2, -1], [1, -1], [1, 0.1], [1, 1], [0.1, 1], [-1, 1], [-1, -0.05]].map(([u, v]) => [u * w / 2, v * h / 2]), put = k.skyFlight(rim.length), stays = [1, 4, 6];
  return (t) => {
    const u = svmoMod(t + 2, 9); let n = 0;
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length], P = [c, p, q], mx = (c[0] + p[0] + q[0]) / 3, my = (c[1] + p[1] + q[1]) / 3;
      // (It falls as a stone does, turns once over, and lies on the pavement, propped on the one under it.)
      const start = 2 + i * 0.13, lie = CURB_H + 0.12 + 0.05 * i, drop = y + my - lie, fall = stays.includes(i) ? 0 : svmoClamp(4.9 * Math.max(0, u - start) ** 2 / drop) * (1 - svmoEase((u - 6.4 - i * 0.12) / 1.7));
      const go = Math.sqrt(fall), a = go * (Math.PI / 2 - 0.22) , r = go * (svmoHash(i) - 0.5) * 1.8, px = x + mx + go * (mx * 0.35), py = y + my - drop * fall, pz = out - go * (0.65 + 0.75 * svmoHash(i + 9)), s = 1 - 0.06 * (stays.includes(i) ? 0 : 1);
      for (const [vx, vy] of P) { const ex = (vx - mx) * s, ey = (vy - my) * s, X = ex * Math.cos(r) - ey * Math.sin(r), Y = ex * Math.sin(r) + ey * Math.cos(r); put(n++, [px + X, Math.max(CURB_H + 0.03, py + Y * Math.cos(a)), pz - Y * Math.sin(a)]); }
    });
  };
}
// The fireplace that fills the first floor of a house, and the locomotive that comes out of it.
function svmoTrain(k: SvmoKit): SvmoFrame {
  const x = 45.65, I = SVMO_INK, b = k.still, F = 8.0, y0 = 3.75, w = 3.5, h = 3.0, W = 5.7, marble = 0xd9d2c2, vein = 0xb9b0a0;
  // (The breast, its opening framed by two pillars and a lintel, the hearth under it and the shelf over it.)
  for (const s of [-1, 1]) { b.span(x + s * w / 2, y0 - 0.1, F, x + s * W / 2, y0 + h + 0.85, 9.4, marble); b.box(x + s * (w / 2 + 0.55), y0 + h / 2, F - 0.12, 0.62, h, 0.3, 0xe8e2d4); b.box(x + s * (w / 2 + 0.55), y0 + 0.15, F - 0.15, 0.84, 0.4, 0.42, vein); b.box(x + s * (w / 2 + 0.55), y0 + h - 0.05, F - 0.15, 0.84, 0.3, 0.42, vein); }
  b.span(x - w / 2, y0 + h, F, x + w / 2, y0 + h + 0.85, 9.4, marble); b.box(x, y0 + h + 0.42, F - 0.1, w + 1.6, 0.4, 0.24, vein); b.box(x, y0 + h + 0.98, 8.55, W + 0.7, 0.26, 1.9, 0xe8e2d4); b.box(x, y0 - 0.22, 8.5, W + 0.5, 0.34, 1.9, 0xb4ae9f);
  for (const s of [-1, 1]) b.box(x + s * 2.1, y0 - 0.75, 8.75, 0.5, 0.75, 1.3, marble);
  svmoLit(b, () => b.box(x, y0 + h / 2, 8.66, w, h, 0.05, 0x0d0c0c));   // (firelight after dark)
  const top = y0 + h + 1.11; b.box(x, top + 0.5, 8.3, 0.95, 1, 0.5, I.black); b.cyl(x, top + 1, 8.3, 0.475, 0.5, I.black, 14, Math.PI / 2); svmoLit(b, () => b.cyl(x, top + 0.72, 8.04, 0.36, 0.04, 0xeee6d2, 14, Math.PI / 2)); b.box(x, top + 0.84, 8.01, 0.05, 0.26, 0.03, I.black); b.box(x + 0.09, top + 0.72, 8.01, 0.2, 0.05, 0.03, I.black);
  for (const s of [-1, 1]) { b.lathe("svmoStick", [[1, 0], [0.9, 0.08], [0.3, 0.16], [0.35, 0.85], [0.7, 1]], x + s * 2, top, 8.3, 0.24, 0.65, I.brass, 8); b.cyl(x + s * 2, top + 0.95, 8.3, 0.08, 0.6, I.chalk, 6); svmoLit(b, () => b.cone(x + s * 2, top + 1.35, 8.3, 0.08, 0.24, 0xf2d79a, 6)); }
  // (The locomotive faces -z, its buffers at z 0.)
  const engine = k.shape((b) => {
    const c = 0x23282a, r = 0.78, cy = 1.72, tube = (z0: number, z1: number, rr: number, col: number) => b.cyl(0, cy, (z0 + z1) / 2, rr, z1 - z0, col, 18, Math.PI / 2);
    tube(0.35, 0.95, r + 0.04, 0x15171a); tube(0.95, 4.6, r, c); tube(0.29, 0.36, r - 0.12, 0x33383b); b.box(0, cy, 0.27, 1.0, 0.07, 0.04, I.brass); b.ico(0, cy, 0.24, 0.1, I.brass); for (const z of [0.95, 2.0, 3.1]) tube(z, z + 0.07, r + 0.03, I.brass);
    b.lathe("svmoFunnel", [[0.8, 0], [0.62, 0.15], [0.6, 0.72], [0.95, 0.8], [1, 0.92], [0.86, 1]], 0, cy + r - 0.1, 0.66, 0.36, 0.95, 0x15171a, 12); b.lathe("svmoDome", [[1, 0], [0.92, 0.5], [0.6, 0.86], [0, 1]], 0, cy + r - 0.08, 2.1, 0.34, 0.55, I.brass, 12);
    b.box(0, 0.86, 2.5, 1.7, 0.16, 4.7, 0x15171a); b.box(0, 0.74, 0.12, 2.1, 0.46, 0.18, 0x8a2f28); for (const s of [-1, 1]) { b.cyl(s * 0.68, 0.76, -0.12, 0.1, 0.34, c, 8, Math.PI / 2); b.cyl(s * 0.68, 0.76, -0.3, 0.24, 0.08, 0x3d4447, 12, Math.PI / 2); for (const z of [1.1, 2.3, 3.5]) { b.cyl(s * 0.72, 0.52, z, 0.5, 0.14, 0x8a2f28, 14, 0, Math.PI / 2); b.cyl(s * 0.72, 0.52, z, 0.14, 0.2, I.brass, 8, 0, Math.PI / 2); } b.box(s * 0.84, 0.5, 2.3, 0.07, 0.1, 2.6, 0x9aa0a2); }
    svmoLit(b, () => b.cyl(0, 1.13, 0.0, 0.17, 0.12, 0xf4e6b8, 10, Math.PI / 2)); for (const s of [-1, 1]) b.cyl(s * 0.86, 1.95, 2.3, 0.035, 3.4, I.brass, 5, Math.PI / 2);
  }), id = k.use(engine, 3), puff = k.shape((b) => svmoPuffs(b, [[0, 0, 0, 1, 0.85], [0.75, -0.15, 0.2, 0.7, 0.85], [-0.6, -0.2, -0.2, 0.65, 0.85]])), N = 9, puffs = Array.from({ length: N }, () => k.use(puff, 4));
  const head = (t: number) => 8.55 - 3.35 * svmoOut(t + 1.5, 9, 2.8, 2.6), sh = k.shade([[-0.9, 0, 0], [0.9, 0, 0], [0.9, 0, 3.4], [-0.9, 0, 3.4]]);
  return (t) => {
    const z = head(t); k.set(id, x, y0 + 0.12, z); k.shadow(sh, x, z, 1, svmoClamp((9 - z) / 3.4, 0.05), CURB_H);
    puffs.forEach((p, i) => { const life = 3.6, u = svmoMod(t / life + i / N, 1), born = t - u * life; k.set(p, x + 0.3 * u + 0.7 * u * u + 0.2 * Math.sin(i * 2.7), y0 + 3.55 + 3.6 * u, Math.min(head(born) + 0.66, 7.6) - 0.35 * u, i, 0, 0, Math.max(1e-3, (0.26 + 0.5 * u) * svmoEase(u * 10) * svmoEase((1 - u) * 3))); });
  };
}

// ---- over the street -------------------------------------------------------------------------------------
// The men in the air (they stop short of the buildings that move wrongly, past x 80, which want the picture to themselves), a row over each pavement and a row over the roofs behind, who rise and sink together, each row against the next.
function svmoMen(k: SvmoKit): SvmoFrame {
  const coat = 0x202228, S = 1.45, man = k.shape((b) => {
    b.box(0, 0.24, 0, 0.18, 0.48, 0.32, 0x2f3036); b.box(0.05, 0.03, 0, 0.28, 0.07, 0.32, 0x0f0f11); b.box(0, 0.72, 0, 0.36, 0.56, 0.54, coat); b.box(0, 1.2, 0, 0.32, 0.54, 0.5, coat); for (const s of [-1, 1]) { b.box(0, 1.1, s * 0.31, 0.15, 0.68, 0.13, coat); b.box(0, 0.72, s * 0.31, 0.1, 0.11, 0.09, 0xe3b48f); }
    b.box(0.165, 1.33, 0, 0.03, 0.27, 0.18, 0xf2efe6); b.box(0.185, 1.3, 0, 0.02, 0.24, 0.06, 0x7c2126); b.box(0, 1.52, 0, 0.16, 0.1, 0.16, 0xf2efe6); b.box(0, 1.67, 0, 0.23, 0.25, 0.22, 0xe3b48f); b.box(-0.06, 1.7, 0, 0.18, 0.18, 0.235, 0x3a2c22);
    b.cyl(0, 1.8, 0, 0.27, 0.045, 0x131417, 10); b.lathe("svmoHat", [[1, 0], [1.02, 0.42], [0.86, 0.76], [0.5, 0.96], [0, 1]], 0, 1.81, 0, 0.19, 0.25, 0x131417, 8);
  }), spots: { id: number; x: number; y: number; z: number; up: number; sh: number }[] = [], disc = k.shade(2);
  for (const [row, z, y] of [[0, 8.2, 10.4], [1, 17.6, 13.0]]) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const x = 46 + i * 7 + row * 3.5; if (row && s < 0 && Math.abs(x - 65) < 4) continue;   // (nobody stands in a chimney)
    spots.push({ id: k.use(man, 3.2), x, y, z: s * z, up: row ? -1 : 1, sh: row || s < 0 || x > 78 ? -1 : k.shade(-disc) });
  }
  return (t) => { for (const m of spots) { const h = m.y + 1.5 * m.up * Math.sin(t * Math.PI * 2 / 9); k.set(m.id, m.x, h, m.z, Math.PI, 0, 0, S); if (m.sh >= 0) k.shadow(m.sh, m.x + 3, 5.2, 0.62, 0.45); } };
}
// The birds that are holes: three fly down over the left roofs towards the traffic and two the other way over the right ones.
function svmoBirds(k: SvmoKit): SvmoFrame {
  const side = [[1.55, 0.12], [1.2, 0.42], [0.3, 0.38], [-0.7, 0.16], [-1.95, 0.3], [-1.95, -0.05], [-0.2, -0.36], [0.85, -0.26]], plan = [[1.55, 0], [1.1, 0.24], [0.2, 0.38], [-0.8, 0.18], [-1.95, 0.62], [-1.95, -0.62], [-0.8, -0.18], [0.2, -0.38], [1.1, -0.24]];
  const birds = [[0, -14.5, -1], [1, -15.5, -1], [2, -13.8, -1], [0, 15.5, 1], [1, 14.2, 1]].map(([i, z, way]) => ({ i, z, way, put: k.skyFlight(side.length + plan.length + 8) })), S = 1.25;
  return (t) => { for (const { i, z, way, put } of birds) {
    const long = 165, x0 = way < 0 ? 100 - svmoMod(t * 6 + i * 55 + 18, long) : -65 + svmoMod(t * 4 + i * 80 + 62, long), y0 = 13.7 + 0.5 * Math.sin(t * 0.7 + i * 2) + i * 0.3, z0 = z + 1.1 * Math.sin(t * 0.4 + i), beat = Math.sin(t * 5.2 + i * 1.7), a = 0.3 + 0.62 * beat, e = a - 0.25 + 0.5 * Math.cos(t * 5.2 + i * 1.7); let n = 0;
    const at = (x: number, y: number, w: number) => put(n++, [x0 + way * x * S, y0 + (y - 0.12 * beat) * S, z0 + w * S]), fan = (P: number[][], f: (p: number[]) => void) => { for (let j = 0; j < P.length; j++) { f([-0.1, 0]); f(P[j]); f(P[(j + 1) % P.length]); } };
    fan(side, ([u, v]) => at(u, v, 0)); fan(plan, ([u, v]) => at(u, 0.05, v));
    for (const s of [-1, 1]) { const m = 1.35, y1 = 0.15 + Math.sin(a) * m, w1 = 0.15 + Math.cos(a) * m, y2 = y1 + Math.sin(e) * 1.6, w2 = w1 + Math.cos(e) * 1.6, P = [[0.8, 0.15, 0.1], [-0.55, 0.15, 0.1], [-0.6, y1, w1], [1.0, y1, w1], [0.15, y2, w2], [-0.35, y2 * 0.98, w2 * 0.98]]; for (const j of [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4]) at(P[j][0], P[j][1], P[j][2] * s); }
  } };
}

// ---- all of them -----------------------------------------------------------------------------------------
export function svmoMore(ctx: ViewCtx, hat: THREE.Object3D): { root: THREE.Group; frame(t: number): void } {
  const root = new THREE.Group(), mat = ctx.mats.solid, shapes: THREE.BufferGeometry[] = [], uses: number[] = [], clouds: [number, number][] = [], flights: number[] = [];
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
  let movers: THREE.BatchedMesh | null = null, shades: THREE.BatchedMesh | null = null, spots: THREE.BufferAttribute | null = null, flown = 0;
  const discs: THREE.BufferGeometry[] = [], flat: number[] = [];
  const k: SvmoKit = {
    still: new Batch(), clear: new Batch(), sky: [],
    shape(draw) { const b = new Batch(); draw(b); const g = b.build(mat)!.geometry; if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); } return shapes.push(g) - 1; },
    use(s, bright) { const id = uses.push(s) - 1; if (bright) clouds.push([id, bright]); return id; },
    set(id, x, y, z, yaw = 0, tilt = 0, roll = 0, sx = 1, sy = sx, sz = sx) { movers!.setMatrixAt(id, M.compose(at.set(x, y, z), q.setFromEuler(e.set(tilt, yaw, roll, "YXZ")), size.set(sx, sy, sz))); },
    skyFlight(tris) { const from = flown; flown += tris * 3; flights.push(from); return (n, P) => { const o = k.sky.length + (from + n) * 3, A = spots!.array; A[o] = P[0]; A[o + 1] = P[1]; A[o + 2] = P[2]; }; },
    // (A negative number is another place for that shape.)
    shade(P) {
      if (typeof P === "number" && P <= 0) return flat.push(flat[-P]) - 1;
      const pos: number[] = [];
      if (typeof P === "number") for (let r = 0; r < P; r++) for (let i = 0; i < 20; i++) { const a = i / 10 * Math.PI, b = (i + 1) / 10 * Math.PI, s = 1 - r * 0.16; pos.push(0, r * 0.002, 0, Math.cos(b) * s, r * 0.002, Math.sin(b) * s, Math.cos(a) * s, r * 0.002, Math.sin(a) * s); }
      else { const Q = P.map(([x, y, z]) => [x + SVGR_CAST[0] * y, 0, z + SVGR_CAST[1] * y]); for (let i = 1; i + 1 < Q.length; i++) pos.push(...Q[0], ...Q[i], ...Q[i + 1]); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return flat.push(discs.push(g) - 1) - 1;
    },
    shadow(id, x, z, sx, sz = sx, y = 0) { const put = () => shades!.setMatrixAt(id, M.makeScale(sx, 1, sz).setPosition(x, y + 0.02, z)); if (shades) put(); else later.push(() => k.shadow(id, x, z, sx, sz, y)); },
  }, later: (() => void)[] = [];
  const frames = [svmoComb(k), svmoBrush(k), svmoHat(k, hat), svmoDrawers(k), svmoSquares(k), svmoBoulder(k), svmoCurtains(k), svmoLamp(k, root, ctx.night), svmoCanvas(k, root, ctx.night), svmoAttic(k), svmoGlass(k), svmoWindow(k), svmoTrain(k), svmoMen(k), svmoBirds(k)];
  movers = new THREE.BatchedMesh(uses.length, shapes.reduce((a, g) => a + g.getAttribute("position").count, 0), 0, mat); movers.sortObjects = false; movers.frustumCulled = false;
  { const ids = shapes.map((g) => movers!.addGeometry(g)); for (const s of uses) movers.addInstance(ids[s]); }
  shades = new THREE.BatchedMesh(flat.length, discs.reduce((a, g) => a + g.getAttribute("position").count, 0), 0, SVGR_SHADE); shades.sortObjects = false; shades.frustumCulled = false; shades.renderOrder = 1;
  { const ids = discs.map((g) => shades!.addGeometry(g)); for (const s of flat) shades.addInstance(ids[s]); }
  for (const f of later) f();
  spots = new THREE.BufferAttribute(new Float32Array(k.sky.length + flown * 3), 3).setUsage(THREE.DynamicDrawUsage); spots.array.set(k.sky);
  const sky = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", spots), svskMaterial()); sky.frustumCulled = false;
  const clear = k.clear.build(new THREE.MeshBasicMaterial({ color: 0xdfe8ea, transparent: true, opacity: 0.28, depthWrite: false }))!; clear.renderOrder = 2;
  root.add(k.still.build(mat)!, movers, shades, sky, clear);
  let tris = 0, draws = 0; root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; draws++; if (o instanceof THREE.BatchedMesh) for (let i = 0; i < o.instanceCount; i++) tris += o.getGeometryRangeAt(o.getGeometryIdAt(i))!.count / 3; else tris += (o.geometry.index ?? o.geometry.getAttribute("position")).count / 3; });
  ctx.sys.log(`svmore: ${tris} triangles in ${draws} draws, the lifted roof aside`);
  // (White is a little brighter than white by day and far brighter after dark, so that its shaded side stays white: svpeople.ts does the same.)
  let dark = -1; const tint = new THREE.Color(), warm = new THREE.Color();
  return { root, frame(t) { if (ctx.night.value !== dark) { dark = ctx.night.value; for (const [id, bright] of clouds) { const day = bright > 3.9 ? 1.25 : 1; tint.setScalar(day + (bright - day) * dark); if (bright > 3.9) tint.multiply(warm.setRGB(1 + 0.2 * dark, 1, 1 - 0.28 * dark)); movers!.setColorAt(id, tint); } } for (const f of frames) f(t); spots!.needsUpdate = true; } };
}
