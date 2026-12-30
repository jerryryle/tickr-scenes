// The ordinary-lot buildings of the surreal town's downtown block (tools/view.ts), a prototype: a sober quarter of limestone and
// bronze offices, nearly every one of which breaks a law of building. `svdbBlock` builds them all, and the subject `svdbuild` shows them on the street.
//   make view VIEW='svdbuild cam=low t=2; svdbuild cam=follow t=2; svdbuild cam=front x=-25 side=-1 night=1'
//
// Each building is drawn in a frame of its own: x runs along its front from 0, y is up, its front faces +z at z = 0 and it reaches back to
// -SVDB_D. SVDB_LOTS lists where each one stands. What is still goes into one mesh for each row, and what moves is a part of one BatchedMesh, which
// is one draw. The front of cubes is a mesh of its own, since it is turned inside out by its scale. The sky in the nested doorway is another (svsky.ts).
// A figure walks in a **footing**, a frame whose y is that figure's own up, so the same walk serves on a floor, a ceiling or a wall.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { hash2 } from "../../src/rng.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svskMaterial } from "./svsky.ts";
import { SVGR_SKY, svgrLight, svgrStreet, svgrTrees } from "./svground.ts";

const SVDB_D = 11, SVDB_FRONT = 9.4, SVDB_G = CURB_H;   // m: a building's depth, its front's distance from the road's middle, the ground's height
const SVDB_INK = { lime: 0xbdb49e, putty: 0xcfc4ac, grey: 0xb0a898, blue: 0x7f8a94, rose: 0x8d6a5e, umber: 0x63504a, chalk: 0xe0d9c8, lead: 0x565c62, slate: 0x43484f,
  bronze: 0x4a4234, pane: 0x3b4043, gloom: 0x2e2b28, flag: 0x9d998b, kerb: 0xb5af9f, ox: 0x5a2a28, navy: 0x2f333a, green: 0x26362f, wood: 0x7c5f3e, woodPale: 0x9a7a52, cloud: 0xffffff };
type SvdbP = readonly [number, number, number];
const svdbClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), svdbEase = (v: number) => { const c = svdbClamp(v); return c * c * (3 - 2 * c); };
const svdbMix = (a: number, b: number, u: number) => a + (b - a) * u, svdbMod = (a: number, n: number) => ((a % n) + n) % n;
// A frame from its origin and the directions of its three axes.
const svdbFrame = (o: SvdbP, x: SvdbP, y: SvdbP, z: SvdbP) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)).setPosition(...o);

// ---- the light after dark ---------------------------------------------------------------------------
// Two tags more in the viewer's shared material (its own, -2, lights a street lamp's glass): a **lit window** glows amber, and a **lit room** shows its own colours.
const SVDB_WINDOW = -3, SVDB_ROOM = -4;
let SVDB_LITBY: ViewCtx | null = null;
function svdbLights(ctx: ViewCtx) {
  if (SVDB_LITBY === ctx) return; SVDB_LITBY = ctx;
  const m = ctx.mats.solid, prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (vTag < -2.5 && vTag > -3.5) totalEmissiveRadiance += uNight * vec3(0.86, 0.56, 0.23);\nelse if (vTag < -3.5 && vTag > -4.5) totalEmissiveRadiance += uNight * diffuseColor.rgb * vec3(1.0, 0.86, 0.62);"); };
  m.customProgramCacheKey = () => key() + "|svdb";
}

// ---- pieces ---------------------------------------------------------------------------------------
// Moves what was drawn since mark n0.
function svdbMove(b: Batch, n0: number, M: THREE.Matrix4) {
  const v = b.view(), p = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(M);
  for (let i = n0 * 3; i < v.count * 3; i += 3) {
    p.fromArray(v.pos, i).applyMatrix4(M).toArray(v.pos, i); p.fromArray(v.nrm, i).applyMatrix3(N).normalize().toArray(v.nrm, i);
  }
}
const svdbIn = (b: Batch, M: THREE.Matrix4, draw: () => void) => { const m = b.mark(); draw(); svdbMove(b, m, M); };
// Draws as on a front, but on the wall at x = `at` that faces -x (`way` -1) or +x (1), of a building `d` deep.
const svdbFlank = (b: Batch, way: -1 | 1, at: number, d: number, draw: () => void) => svdbIn(b, way < 0 ? svdbFrame([at, 0, -d], [0, 0, 1], [0, 1, 0], [-1, 0, 0]) : svdbFrame([at, 0, 0], [0, 0, -1], [0, 1, 0], [1, 0, 0]), draw);
function svdbTag(b: Batch, tag: number, draw: () => void) { const was = b.aux.z; b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, was); }
const svdbLit = (b: Batch, lit: boolean, draw: () => void) => { if (lit) svdbTag(b, SVDB_WINDOW, draw); else draw(); };
function svdbQuad(b: Batch, p: SvdbP, q: SvdbP, r: SvdbP, s: SvdbP, c: number, face: SvdbP, lit = false) {
  svdbLit(b, lit, () => { b.tri(...p, ...q, ...r, c, face, true); b.tri(...p, ...r, ...s, c, face, true); });
}
// A flat piece facing +z.
const svdbFlat = (b: Batch, x0: number, x1: number, y0: number, y1: number, z: number, c: number, lit = false) => svdbQuad(b, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, [0, 0, 1], lit);
// A piece that stands `out` proud of the wall at z, without its back.
function svdbProud(b: Batch, x0: number, x1: number, y0: number, y1: number, z: number, out: number, c: number) { b.boxFaces(31, (x0 + x1) / 2, (y0 + y1) / 2, z + out / 2, x1 - x0, y1 - y0, out, c); }
// Office windows in upright strips: each bay a stone surround, a bronze panel and a pane for each floor.
interface SvdbStrips { x0: number; x1: number; y0: number; floors: number; high: number; bays: number; trim: number; seed: number; z?: number; wide?: number }
function svdbStrips(b: Batch, o: SvdbStrips) {
  const z = o.z ?? 0, w = (o.x1 - o.x0) / o.bays, h = w * (o.wide ?? 0.56) / 2, top = o.y0 + o.floors * o.high;
  for (let i = 0; i < o.bays; i++) {
    const x = o.x0 + (i + 0.5) * w; svdbProud(b, x - h - 0.2, x + h + 0.2, o.y0 + 0.2, top - 0.2, z, 0.14, o.trim); svdbFlat(b, x - h, x + h, o.y0 + 0.4, top - 0.4, z + 0.15, SVDB_INK.bronze);
    for (let f = 0; f < o.floors; f++) {
      const y = o.y0 + f * o.high; svdbFlat(b, x - h + 0.1, x + h - 0.1, y + 0.8, y + o.high - 0.45, z + 0.17, SVDB_INK.pane, hash2(i, f, o.seed, 5) < 0.45);
      svdbFlat(b, x - 0.05, x + 0.05, y + 0.8, y + o.high - 0.45, z + 0.19, SVDB_INK.bronze);
    }
  }
}
// Single sash windows, each with its surround, its sill and a hood.
function svdbSashes(b: Batch, o: SvdbStrips) {
  const z = o.z ?? 0, w = (o.x1 - o.x0) / o.bays, h = w * (o.wide ?? 0.46) / 2;
  for (let i = 0; i < o.bays; i++) for (let f = 0; f < o.floors; f++) {
    const x = o.x0 + (i + 0.5) * w, y0 = o.y0 + f * o.high + 0.75, y1 = o.y0 + (f + 1) * o.high - 0.45;
    svdbProud(b, x - h - 0.18, x + h + 0.18, y0, y1 + 0.18, z, 0.1, o.trim); svdbProud(b, x - h - 0.32, x + h + 0.32, y0 - 0.16, y0, z, 0.28, o.trim); svdbProud(b, x - h - 0.32, x + h + 0.32, y1 + 0.16, y1 + 0.32, z, 0.26, o.trim);
    svdbFlat(b, x - h, x + h, y0, y1, z + 0.11, SVDB_INK.pane, hash2(i, f, o.seed, 5) < 0.45);
    svdbFlat(b, x - h, x + h, (y0 + y1) / 2 - 0.075, (y0 + y1) / 2 + 0.075, z + 0.14, o.trim); svdbFlat(b, x - 0.065, x + 0.065, y0, y1, z + 0.14, o.trim);
  }
}
// A panel of wall with an arched opening through it: the opening's middle, half width and springing height, the wall's thickness, and a ring of dressed stone round the arch.
function svdbArch(b: Batch, x0: number, x1: number, y0: number, y1: number, mid: number, r: number, spring: number, z: number, thick: number, wall: number, ring: number, inside = wall) {
  svdbFlat(b, x0, mid - r, y0, y1, z, wall); svdbFlat(b, mid + r, x1, y0, y1, z, wall);
  const n = r > 2 ? 14 : 8, at = (i: number, k = r): [number, number] => { const a = Math.PI * i / n; return [mid - Math.cos(a) * k, spring + Math.sin(a) * k]; }, back = z - thick, w = Math.min(0.34, r * 0.24);
  for (const s of [-1, 1]) { const x = mid + s * r; svdbQuad(b, [x, y0, z], [x, y0, back], [x, spring, back], [x, spring, z], inside, [-s, 0, 0]); svdbProud(b, Math.min(x, x + s * w), Math.max(x, x + s * w), y0, spring, z, 0.07, ring); }
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i), [cx, cy] = at(i + 1), [ex, ey] = at(i, r + w), [gx, gy] = at(i + 1, r + w);
    svdbQuad(b, [ax, ay, z], [cx, cy, z], [cx, y1, z], [ax, y1, z], wall, [0, 0, 1]); svdbQuad(b, [ax, ay, z], [cx, cy, z], [cx, cy, back], [ax, ay, back], inside, [mid - (ax + cx) / 2, spring - (ay + cy) / 2, 0]);
    svdbQuad(b, [ax, ay, z + 0.07], [cx, cy, z + 0.07], [gx, gy, z + 0.07], [ex, ey, z + 0.07], ring, [0, 0, 1]);
  }
}
// A ground floor that is an open arcade, its shop windows standing back in the shade.
function svdbArcade(b: Batch, W: number, high: number, bays: number, wall: number, trim: number, seed: number, deep = 2.2, d = SVDB_D) {
  const y0 = SVDB_G, y1 = y0 + high, w = W / bays, r = w * 0.36, spring = y1 - 0.75 - r, I = SVDB_INK;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * w; svdbArch(b, i * w, (i + 1) * w, y0, y1, x, r, spring, 0, 0.6, wall, trim);
    svdbFlat(b, x - w * 0.36, x + w * 0.36, y0 + 0.5, y1 - 0.8, -deep + 0.03, I.bronze); svdbFlat(b, x - w * 0.31, x + w * 0.31, y0 + 0.75, y1 - 1.1, -deep + 0.05, 0x55504a, hash2(i, seed, 9, 9) < 0.8);
  }
  b.span(0, y0, -d, W, y1, -deep, 0x837b6c); svdbQuad(b, [0, y0 + 0.01, 0], [W, y0 + 0.01, 0], [W, y0 + 0.01, -deep], [0, y0 + 0.01, -deep], I.flag, [0, 1, 0]);
  for (const x of [0, W - 0.4]) b.span(x, y0, -deep, x + 0.4, y1, -0.02, wall);
  b.span(-0.12, y1 - 0.18, -d, W + 0.12, y1 + 0.18, 0.16, trim);
}
function svdbCornice(b: Batch, W: number, y: number, trim: number, d = SVDB_D, out = 0.55) {
  b.span(-out * 0.5, y - 0.75, -d, W + out * 0.5, y - 0.45, out * 0.5, trim); b.span(-out, y - 0.45, -d - 0.1, W + out, y, out, trim);
  for (let x = 0.4; x < W - 0.2; x += 0.9) b.boxFaces(27, x, y - 0.62, out * 0.7, 0.36, 0.34, out * 0.5, trim);
}
// A whole small building: a ground floor with a door and an awning, `floors` above it, a cornice, a hipped roof and chimneys. It returns its height.
interface SvdbHouse { W: number; d: number; ground: number; floors: number; high: number; roof: number; chimney: number; wall: number; trim: number; slate: number; door: number; awning: number; bays: number; seed: number; strips?: boolean }
function svdbHouse(b: Batch, o: SvdbHouse): number {
  const { W, d } = o, I = SVDB_INK, y1 = o.ground, y2 = y1 + o.floors * o.high + 0.5, y3 = y2 + o.roof, m = W / 2, wins = (x0: number, x1: number, bays: number, seed: number) => (o.strips ? svdbStrips : svdbSashes)(b, { x0, x1, y0: y1, floors: o.floors, high: o.high, bays, trim: o.trim, seed });
  b.span(0, 0, -d, W, y2 - 0.05, 0, o.wall); b.span(-0.08, -0.03, -d - 0.08, W + 0.08, 0.5, 0.08, I.lead); b.span(-0.1, y1 - 0.3, -d, W + 0.1, y1, 0.16, o.trim); svdbCornice(b, W, y2, o.trim, d);
  wins(0.3, W - 0.3, o.bays, o.seed); for (const w of [-1, 1] as const) svdbFlank(b, w, w < 0 ? 0 : W, d, () => { wins(0.6, d - 0.6, 3, o.seed + 2 + w); });
  // The door with its steps, fanlight and awning, and a shop window to each side.
  svdbProud(b, m - 1, m + 1, 0, 3.1, 0, 0.2, o.trim); svdbFlat(b, m - 0.7, m + 0.7, 0.2, 2.35, 0.21, o.door); svdbFlat(b, m - 0.7, m + 0.7, 2.45, 2.9, 0.21, I.pane, true); svdbFlat(b, m - 0.03, m + 0.03, 0.2, 2.35, 0.23, o.trim);
  b.span(m - 1.1, 0, 0, m + 1.1, 0.18, 0.7, o.trim);
  for (const s of [-1, 1]) { const x0 = s < 0 ? 0.7 : m + 1.5, x1 = s < 0 ? m - 1.5 : W - 0.7; svdbProud(b, x0 - 0.15, x1 + 0.15, 0.6, 2.75, 0, 0.12, I.bronze); svdbFlat(b, x0, x1, 0.8, 2.6, 0.13, I.pane, true);
    svdbQuad(b, [x0 - 0.2, 3.0, 0.05], [x1 + 0.2, 3.0, 0.05], [x1 + 0.2, 2.5, 1.2], [x0 - 0.2, 2.5, 1.2], o.awning, [0, 1, 0.4]); svdbQuad(b, [x0 - 0.2, 2.99, 0.05], [x1 + 0.2, 2.99, 0.05], [x1 + 0.2, 2.49, 1.2], [x0 - 0.2, 2.49, 1.2], o.awning, [0, -1, -0.4]); svdbFlat(b, x0 - 0.2, x1 + 0.2, 2.25, 2.5, 1.2, o.awning); }
  // The roof's four slopes, a dormer or two, and the chimneys with their pots.
  const t = Math.min(W, d) * 0.3, lo: SvdbP[] = [[-0.3, y2, 0.3], [W + 0.3, y2, 0.3], [W + 0.3, y2, -d - 0.3], [-0.3, y2, -d - 0.3]], hi: SvdbP[] = [[t, y3, -t], [W - t, y3, -t], [W - t, y3, -d + t], [t, y3, -d + t]], out: SvdbP[] = [[0, 0.5, 1], [1, 0.5, 0], [0, 0.5, -1], [-1, 0.5, 0]];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; svdbQuad(b, lo[i], lo[n], hi[n], hi[i], o.slate, out[i]); }
  svdbQuad(b, hi[0], hi[1], hi[2], hi[3], I.lead, [0, 1, 0]);
  if (o.roof > 1.8) for (const x of [W * 0.3, W * 0.7]) { b.span(x - 0.65, y2 + 0.2, -2.4, x + 0.65, y2 + 1.7, -0.5, o.trim); svdbFlat(b, x - 0.42, x + 0.42, y2 + 0.45, y2 + 1.45, -0.48, I.pane, true); b.span(x - 0.8, y2 + 1.7, -2.5, x + 0.8, y2 + 1.88, -0.35, o.slate); }
  if (o.chimney > 0) for (const x of [t + 0.1, W - t - 0.1]) for (const z of [-t - 0.1, -d + t + 0.1]) {
    const c = o.chimney; b.span(x - 0.85, y3 - 0.9, z - 0.55, x + 0.85, y3 + c - 0.75, z + 0.55, I.rose); b.span(x - 1, y3 + c - 0.95, z - 0.7, x + 1, y3 + c - 0.7, z + 0.7, o.trim);
    for (const e of [-0.5, 0, 0.5]) b.cyl(x + e, y3 + c - 0.35, z, 0.19, 0.7, 0xa0674a, 8);
  }
  return y3 + o.chimney;
}
// A street lamp standing at the origin.
function svdbLamp(b: Batch, x: number, y: number, z: number) {
  const I = 0x2b3034; b.cyl(x, y + 0.3, z, 0.17, 0.6, I, 8); b.cyl(x, y + 2, z, 0.075, 3.4, I, 6); b.box(x, y + 3.7, z, 0.4, 0.07, 0.4, I); svdbTag(b, -2, () => b.box(x, y + 4.0, z, 0.42, 0.55, 0.42, 0xd8d2bc)); b.cone(x, y + 4.42, z, 0.42, 0.3, I, 4, 0, Math.PI / 4);
}
// A desk whose clerk sits on its -x side, with a lamp, papers and the chair.
function svdbDesk(b: Batch, x: number, z: number) {
  const I = SVDB_INK; b.span(x - 0.45, 0.72, z - 0.95, x + 0.45, 0.82, z + 0.95, I.wood); for (const e of [-0.72, 0.72]) b.span(x - 0.38, 0, z + e - 0.2, x + 0.38, 0.72, z + e + 0.2, I.umber);
  b.box(x - 0.05, 0.835, z + 0.05, 0.4, 0.03, 0.55, I.chalk); b.box(x + 0.15, 0.95, z - 0.55, 0.36, 0.26, 0.42, 0x2b2d31);
  b.cyl(x + 0.2, 1.02, z + 0.7, 0.035, 0.4, I.bronze, 5); svdbTag(b, -2, () => b.cone(x + 0.2, 1.28, z + 0.7, 0.24, 0.24, 0xd8c79a, 8));
  b.box(x - 0.95, 0.46, z, 0.46, 0.07, 0.48, I.umber); b.box(x - 1.19, 0.8, z, 0.06, 0.62, 0.48, I.umber); for (const [e, g] of [[-0.2, -0.2], [-0.2, 0.2], [0.2, -0.2], [0.2, 0.2]]) b.box(x - 0.95 + e, 0.22, z + g, 0.06, 0.44, 0.06, I.umber);
}

// ---- the figures ----------------------------------------------------------------------------------
// A figure faces +x, with +z to the right. Lengths are for one of size 1, about 1.8 m tall.
const SVDB_LEG = { thigh: 0.42, shin: 0.4, ankle: 0.08, hip: 0.865 }, SVDB_REACH = SVDB_LEG.thigh + SVDB_LEG.shin - 0.004;
const SVDB_PARTS = ["body", "thighL", "thighR", "shinL", "shinR", "shoeL", "shoeR", "armL", "armR"] as const;
type SvdbPart = (typeof SVDB_PARTS)[number];
type SvdbBody = Record<SvdbPart, number>;   // each part's instance in the BatchedMesh
function svdbTaper(b: Batch, y0: number, d0: number, w0: number, y1: number, d1: number, w1: number, c: number) {
  const P = (y: number, d: number, w: number): SvdbP[] => [[d / 2, y, -w / 2], [d / 2, y, w / 2], [-d / 2, y, w / 2], [-d / 2, y, -w / 2]], A = P(y0, d0, w0), B = P(y1, d1, w1), n: SvdbP[] = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]];
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; svdbQuad(b, A[i], A[k], B[k], B[i], c, n[i]); }
  svdbQuad(b, A[0], A[1], A[2], A[3], c, [0, -1, 0]); svdbQuad(b, B[0], B[1], B[2], B[3], c, [0, 1, 0]);
}
interface SvdbLook { coat: number; legs: number; hat: number; band: number; woman?: boolean }
// The body's origin is between the hips.
function svdbTorso(b: Batch, L: SvdbLook) {
  const y = (v: number) => v - 0.86, skin = 0xe0ac86;
  if (L.woman) { svdbTaper(b, y(0.4), 0.42, 0.5, y(1.03), 0.25, 0.36, L.coat); svdbTaper(b, y(1.03), 0.25, 0.36, y(1.47), 0.22, 0.42, L.coat); b.box(0, y(1.03), 0, 0.28, 0.07, 0.39, L.band); }
  else { svdbTaper(b, y(0.5), 0.38, 0.5, y(1.03), 0.28, 0.42, L.coat); svdbTaper(b, y(1.03), 0.28, 0.42, y(1.48), 0.23, 0.47, L.coat); b.box(0.13, y(1.36), 0, 0.03, 0.22, 0.13, SVDB_INK.chalk); b.box(0.148, y(1.34), 0, 0.02, 0.2, 0.045, L.band); }
  b.box(0, y(1.62), 0, 0.2, 0.32, 0.19, skin); b.box(-0.045, y(1.68), 0, 0.17, 0.2, 0.215, 0x3a2c22);
  if (L.woman) { b.cyl(0, y(1.77), 0, 0.22, 0.03, L.hat, 9); b.cyl(0, y(1.85), 0, 0.15, 0.15, L.hat, 9); }
  else { b.cyl(0, y(1.78), 0, 0.22, 0.03, L.hat, 10); b.lathe("svdbBowler", [[1, 0], [1, 0.45], [0.8, 0.8], [0, 1]], 0, y(1.79), 0, 0.158, 0.2, L.hat, 10); }
}
const SVDB_LOOKS: SvdbLook[] = [{ coat: 0x2a2c33, legs: 0x1f2025, hat: 0x131417, band: 0x5a2a28 }, { coat: 0x4a4640, legs: 0x2b2c31, hat: 0x1c1a19, band: 0x24324a }, { coat: 0x5f3a36, legs: 0x3a3330, hat: 0x33262a, band: 0x2b2624, woman: true }];
interface SvdbFoot { x: number; y: number; z: number; yaw: number; free: number }   // where the sole's middle is, and how far it is into its swing (0 to 1), 0 while planted
// A place on a walk: where step n falls, the way it faces, and the walker's size there.
interface SvdbStep { x: number; y: number; z: number; yaw: number; size: number }
type SvdbLine = (n: number) => SvdbStep;
class SvdbCast {
  private shapes: THREE.BufferGeometry[] = []; private uses: number[] = [];
  private mesh: THREE.BatchedMesh | null = null; private looks: Record<SvdbPart, number>[];
  private M = new THREE.Matrix4(); private N = new THREE.Matrix4(); private a = new THREE.Vector3(); private c = new THREE.Vector3(); private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private Z = new THREE.Vector3(); private k = new THREE.Vector3();
  constructor(private mat: THREE.Material) {
    this.looks = SVDB_LOOKS.map((L) => {
      const S = SVDB_LEG, thigh = this.shape((b) => svdbTaper(b, -S.thigh - 0.02, 0.13, 0.13, 0.03, 0.17, 0.16, L.legs)), shin = this.shape((b) => svdbTaper(b, -S.shin - 0.02, 0.11, 0.11, 0.03, 0.135, 0.13, L.legs));
      const shoe = this.shape((b) => b.box(0.045, 0.045, 0, 0.29, 0.09, 0.12, 0x141416)), arm = this.shape((b) => { svdbTaper(b, -0.5, 0.11, 0.11, 0.05, 0.14, 0.13, L.coat); b.box(0.01, -0.55, 0, 0.09, 0.12, 0.08, 0xe0ac86); });
      return { body: this.shape((b) => svdbTorso(b, L)), thighL: thigh, thighR: thigh, shinL: shin, shinR: shin, shoeL: shoe, shoeR: shoe, armL: arm, armR: arm };
    });
  }
  // A shape of its own, and one more thing that shows a shape.
  shape(draw: (b: Batch) => void): number {
    const b = new Batch(); draw(b); const g = b.build(this.mat)!.geometry;
    if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
    return this.shapes.push(g) - 1;
  }
  add(shape: number): number { return this.uses.push(shape) - 1; }
  person(look: number): SvdbBody { const o = {} as SvdbBody; for (const p of SVDB_PARTS) o[p] = this.add(this.looks[look % this.looks.length][p]); return o; }
  build(): THREE.BatchedMesh {
    const m = new THREE.BatchedMesh(this.uses.length, this.shapes.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, this.mat); m.sortObjects = false; m.frustumCulled = false;
    const ids = this.shapes.map((g) => m.addGeometry(g)); for (const u of this.uses) m.addInstance(ids[u]);
    return this.mesh = m;
  }
  triangles() { return this.uses.reduce((n, u) => n + this.shapes[u].getAttribute("position").count / 3, 0); }
  put(id: number, m: THREE.Matrix4) { this.mesh!.setMatrixAt(id, m); }
  tint(id: number, v: number) { this.mesh!.setColorAt(id, new THREE.Color().setScalar(v)); }
  // A bone from a to c, its front toward `front`.
  private bone(id: number, F: THREE.Matrix4, a: THREE.Vector3, c: THREE.Vector3, front: SvdbP, s: number) {
    this.Y.subVectors(a, c).normalize(); this.X.set(...front).addScaledVector(this.Y, -this.Y.dot(this.k.set(...front))).normalize(); this.Z.crossVectors(this.X, this.Y);
    this.put(id, this.N.multiplyMatrices(F, this.M.makeBasis(this.X, this.Y, this.Z).scale(this.k.setScalar(s)).setPosition(a)));
  }
  // Draws a figure of size s in the footing F: the hips' middle, the turn, the lean, the two feet and how far each arm is swung forward.
  pose(ids: SvdbBody, F: THREE.Matrix4, hip: SvdbP, yaw: number, s: number, lean: number, feet: readonly [SvdbFoot, SvdbFoot], arms: readonly [number, number]) {
    const fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = -fz, rz = fx, front: SvdbP = [fx, 0, fz], L = SVDB_LEG;
    const turn = (y: number, tilt: number, at: SvdbP) => this.N.multiplyMatrices(F, this.M.makeRotationFromEuler(new THREE.Euler(0, y, tilt, "YXZ")).scale(this.k.setScalar(s)).setPosition(...at));
    this.put(ids.body, turn(yaw, -lean, hip));
    for (const i of [0, 1] as const) {
      const S = i ? "R" : "L", k = i ? 1 : -1, f = feet[i], a = new THREE.Vector3(hip[0] + rx * k * 0.1 * s, hip[1], hip[2] + rz * k * 0.1 * s), c = new THREE.Vector3(f.x, f.y + L.ankle * s, f.z), u = c.clone().sub(a), far = u.length(), l1 = L.thigh * s, l2 = L.shin * s, len = Math.min(far, l1 + l2 - 1e-3);
      u.divideScalar(far); if (len < far) c.copy(a).addScaledVector(u, len);
      // (The knee goes forward by what the leg has to spare.)
      const along = (l1 * l1 - l2 * l2 + len * len) / (2 * len), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)), dot = u.x * fx + u.z * fz, pole = new THREE.Vector3(fx - u.x * dot, -u.y * dot, fz - u.z * dot); if (pole.lengthSq() < 1e-6) pole.set(fx, 0, fz); pole.normalize();
      const knee = a.clone().addScaledVector(u, along).addScaledVector(pole, off);
      this.bone(ids[`thigh${S}`], F, a, knee, front, s); this.bone(ids[`shin${S}`], F, knee, c, front, s);
      this.put(ids[`shoe${S}`], turn(f.yaw, 0, [c.x, c.y - L.ankle * s, c.z]));
      const y = 0.54 * s, d = Math.sin(lean) * y; this.put(ids[`arm${S}`], turn(yaw, arms[i], [hip[0] + fx * d + rx * k * 0.285 * s, hip[1] + y * Math.cos(lean), hip[2] + fz * d + rz * k * 0.285 * s]));
    }
  }
  // A figure n steps along a line. Even steps are the left foot's. A foot stays where it is planted from 0.6 of a step before the body is over it to 0.6 after.
  walk(ids: SvdbBody, F: THREE.Matrix4, line: SvdbLine, n: number, carry = false) {
    const feet: SvdbFoot[] = [], here = line(n), s = here.size;
    for (const i of [0, 1]) {
      const m = 2 * Math.floor((n + 0.6 - i) / 2) + i, q = svdbClamp((n - m - 0.6) / 0.8), A = line(m), B = line(m + 2), side = (i ? 1 : -1) * 0.1, e = svdbEase(q), up = B.y > A.y + 0.01 ? svdbEase(q * 1.9) : svdbEase((q - 0.35) / 0.65);
      const at = (p: SvdbStep): SvdbP => [p.x + Math.sin(p.yaw) * side * p.size, p.y, p.z + Math.cos(p.yaw) * side * p.size], a = at(A), c = at(B), turn = svdbMod(B.yaw - A.yaw + Math.PI, 2 * Math.PI) - Math.PI;
      feet.push({ x: svdbMix(a[0], c[0], e), y: svdbMix(a[1], c[1], up) + Math.sin(Math.PI * q) * 0.09 * s, z: svdbMix(a[2], c[2], e), yaw: A.yaw + turn * e, free: q });
    }
    // The hips go as high as the planted legs let them.
    const m = Math.floor(n), f = n - m, y0 = line(m).y, y1 = line(m + 1).y, base = svdbMix(y0, y1, y1 > y0 ? svdbEase((f - 0.45) / 0.55) : svdbEase(f / 0.6)); let hip = base + SVDB_LEG.hip * s;
    const rx = Math.sin(here.yaw), rz = Math.cos(here.yaw);
    feet.forEach((g, i) => { const k = (i ? 1 : -1) * 0.1 * s, h = Math.hypot(here.x + rx * k - g.x, here.z + rz * k - g.z), r = SVDB_REACH * s; hip = Math.min(hip, g.y + SVDB_LEG.ankle * s + Math.sqrt(Math.max(0.05 * s * s, r * r - h * h)) + 3 * Math.min(g.free, 1 - g.free) * s); });
    const swing = 0.45 * Math.cos(Math.PI * n); this.pose(ids, F, [here.x, hip, here.z], here.yaw, s, 0.05, feet as [SvdbFoot, SvdbFoot], [-swing, carry ? 0.05 : swing]);
  }
  // A figure standing at x, z on the level y.
  stand(ids: SvdbBody, F: THREE.Matrix4, x: number, y: number, z: number, yaw: number, s = 1.1, arms: [number, number] = [0.05, 0.05]) {
    const f = (k: number): SvdbFoot => ({ x: x + Math.sin(yaw) * k * s, y, z: z + Math.cos(yaw) * k * s, yaw: yaw - k, free: 0 }); this.pose(ids, F, [x, y + SVDB_LEG.hip * s, z], yaw, s, 0, [f(-0.12), f(0.12)], arms);
  }
  // A figure sitting on a chair at svdbDesk's x and z, at work.
  sit(ids: SvdbBody, F: THREE.Matrix4, x: number, z: number, t: number) {
    const s = 1, a = 0.95 + 0.12 * Math.sin(t * 7), c = 0.95 - 0.12 * Math.sin(t * 7), f = (k: number): SvdbFoot => ({ x: x - 0.5, y: 0, z: z + k, yaw: 0, free: 0 }); this.pose(ids, F, [x - 0.92, 0.6, z], 0, s, 0.12, [f(-0.12), f(0.12)], [a, c]);
  }
}

// A walk along steps that are listed one by one, each [x, y, z]. The walker faces the way from the step before to the step after.
function svdbTrail(P: SvdbP[], size: number): { line: SvdbLine; steps: number } {
  const N = P.length, at = (i: number) => P[svdbClamp(i, 0, N - 1)], way = P.map((_, i) => { const a = at(i - 1), c = at(i + 1); return Math.atan2(-(c[2] - a[2]), c[0] - a[0]); });
  return { steps: N - 1, line: (s) => {
    const v = svdbClamp(s, 0, N - 1), i = Math.min(N - 2, Math.floor(v)), u = v - i, a = P[i], c = P[i + 1], turn = svdbMod(way[i + 1] - way[i] + Math.PI, 2 * Math.PI) - Math.PI;
    return { x: svdbMix(a[0], c[0], u), y: (u < 0.5 ? a : c)[1], z: svdbMix(a[2], c[2], u), yaw: way[i] + turn * u, size };
  } };
}

// ---- the buildings --------------------------------------------------------------------------------
// What a building is given: its batch, the figures, its place in the town, and the list of what it does each frame.
interface SvdbSite { b: Batch; cast: SvdbCast; at: THREE.Matrix4; root: THREE.Group; sky: number[]; ctx: ViewCtx; run: ((t: number) => void)[] }
const svdbIdle = new THREE.Matrix4().makeScale(0, 0, 0);
const SVDB_PACE = 1.75, SVDB_STRIDE = 0.62;   // steps a second; m for each step
const SVDB_CEIL = (y: number): THREE.Matrix4 => svdbFrame([0, y, 0], [1, 0, 0], [0, -1, 0], [0, 0, -1]);   // the footing of somebody whose floor is the underside at y (its z runs forward to back)
// A walk to and fro along x from x0 to x1, at depth z, with a turn on the spot at each end.
function svdbPacing(x0: number, x1: number, z: number, y: number, size: number, wide = 0): { line: SvdbLine; steps: number } {
  const n = Math.max(2, Math.round((x1 - x0) / (SVDB_STRIDE * size))), turn = 3, all = 2 * (n + turn);
  return { steps: all, line: (s) => {
    const u = svdbMod(s, all), back = u >= n + turn, v = back ? u - n - turn : u, w = Math.min(1, v / n), k = svdbClamp((v - n) / turn), yaw = (back ? Math.PI : 0) + Math.PI * k, x = back ? svdbMix(x1, x0, w) : svdbMix(x0, x1, w), e = svdbEase(k);
    return { x, y, z: z + wide * (back ? 1 - e : e), yaw, size };
  } };
}

// 1. The block built upside down: it stands on its chimney pots, and hangs from its own piece of pavement.
function svdbUpside(q: SvdbSite, W: number) {
  const { b, cast } = q, w = W - 0.8, I = SVDB_INK, house: SvdbHouse = { W: w, d: 10, ground: 3.7, floors: 2, high: 3, roof: 2.5, chimney: 2.3, wall: 0xb59a68, trim: I.chalk, slate: I.slate, door: I.ox, awning: I.ox, bays: 4, seed: 3 }; let H = 0;
  const flip = (h: number) => new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(W - 0.4, SVDB_G + h, 0), m = b.mark();
  H = svdbHouse(b, house); b.span(-0.3, -0.35, -10.3, w + 0.3, 0, 2.1, I.flag); b.span(-0.35, -0.4, 2.1, w + 0.35, 0.02, 2.35, I.kerb); for (let x = 1.5; x < w; x += 1.7) svdbQuad(b, [x, 0.01, 0.1], [x + 0.07, 0.01, 0.1], [x + 0.07, 0.01, 2.1], [x, 0.01, 2.1], 0x7d796d, [0, 1, 0]);
  svdbLamp(b, 2.2, 0, 1.75); svdbLamp(b, w - 2.2, 0, 1.75); svdbMove(b, m, flip(H));
  const F = q.at.clone().multiply(flip(H)), a = cast.person(0), c = cast.person(2), A = svdbPacing(0.8, w - 0.8, 1.15, 0, 1.15), C = svdbPacing(1.2, w - 0.6, 1.5, 0, 1.08);
  q.run.push((t) => { cast.walk(a, F, A.line, t * SVDB_PACE + 3); cast.walk(c, F, C.line, t * SVDB_PACE * 0.9 + 26); });
}

// 2. The front of stacked cubes: they stand out from the wall, and slowly become hollows. The relief is scaled through nothing to its own inverse, and its paint
// keeps the same three tones, so that the picture is of cubes throughout.
function svdbCubes(q: SvdbSite, W: number) {
  const { b } = q, I = SVDB_INK, H = 16.4, side = 0.45, across = 2, y0 = SVDB_G + 0.7, y1 = H - 0.9, x0 = side, x1 = W - side, w = (x1 - x0) / across, e = w / Math.sqrt(3), deep = e / Math.SQRT2;
  b.span(0, SVDB_G, -SVDB_D, W, H, -2 * deep - 0.12, I.grey); for (const x of [0, W - side]) b.span(x, SVDB_G, -SVDB_D, x + side, H, 0, I.lime); b.span(-0.05, SVDB_G, -3, W + 0.05, y0, 0.12, I.lead); b.span(0, y1, -4, W, H, 0, I.lime); svdbCornice(b, W, H + 0.3, I.chalk);
  svdbFlank(b, -1, 0, SVDB_D, () => svdbStrips(b, { x0: 0.5, x1: 7.5, y0: 1, floors: 4, high: 3.3, bays: 3, trim: I.chalk, seed: 21 }));
  const r = new Batch(), tones = [0xf0e7d3, 0xa2957a, 0x4f4a45];
  // (One polygon in the relief's plane, cut to the frame: x, y and depth, the last through the plane's own slope.)
  const cut = (P: number[][], c: number, lit: boolean) => {
    for (const [axis, at, sign] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
      const out: number[][] = []; P.forEach((p, i) => { const n = P[(i + 1) % P.length], d0 = (p[axis] - at) * sign, d1 = (n[axis] - at) * sign; if (d0 >= 0) out.push(p); if (d0 >= 0 !== d1 >= 0) { const u = d0 / (d0 - d1); out.push(p.map((v, k) => svdbMix(v, n[k], u))); } }); P = out;
    }
    svdbLit(r, lit, () => { for (let k = 1; k + 1 < P.length; k++) r.tri(P[0][0], P[0][1], P[0][2], P[k][0], P[k][1], P[k][2], P[k + 1][0], P[k + 1][1], P[k + 1][2], c, [0, 0, 1], true); });
  };
  const h = Math.sqrt(3) / 2 * e, ways = [[-h, e / 2], [h, e / 2], [0, -e]];
  for (let j = -1; j < 7; j++) for (let i = -1; i <= across; i++) {
    const cx = x0 + (i + (svdbMod(j, 2) ? 0.5 : 0)) * w, cy = y0 + 0.3 * e + j * 1.5 * e;
    for (const [k, [u, v]] of [[ways[0], ways[1]], [ways[0], ways[2]], [ways[1], ways[2]]].entries()) {
      const at = (m: number, n: number) => [cx + u[0] * m + v[0] * n, cy + u[1] * m + v[1] * n, deep * (1 - m - n)];
      if (!k) { cut([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], tones[0], false); continue; }
      const p = [0.27, 0.73], g = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], o = [at(p[0], p[0]), at(p[1], p[0]), at(p[1], p[1]), at(p[0], p[1])];
      for (let s = 0; s < 4; s++) { const n = (s + 1) % 4; cut([g[s], g[n], o[n], o[s]], tones[k], false); }
      cut(o, k === 1 ? 0x474b4e : 0x2d3032, hash2(i, j, k, 8) < 0.55);
    }
  }
  // The relief is stored twice, and one half of it is drawn at a time. three.js takes a mesh with a negative scale to be wound the other way round, which a relief seen from its front
  // is not, so the second half is wound backwards for the hollows. It is lit evenly, with the three tones as its only shade.
  const mesh = r.build(q.ctx.mats.solid)!, holder = new THREE.Group(), geo = mesh.geometry, n = geo.getAttribute("position").count;
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const A = attr.array as Float32Array, two = new Float32Array(n * 6); two.set(A);
    for (let i = 0; i < n; i++) { const from = i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i; for (let k = 0; k < 3; k++) two[(n + i) * 3 + k] = A[from * 3 + k]; }
    if (name === "normal") for (let i = 0; i < 2 * n; i++) { two[i * 3] = two[i * 3 + 1] = 0; two[i * 3 + 2] = i < n ? 1 : -1; }
    geo.setAttribute(name, new THREE.BufferAttribute(two, 3));
  }
  mesh.frustumCulled = false;
  mesh.name = "svdb-cubes"; mesh.position.z = -deep - 0.05; holder.applyMatrix4(q.at); holder.add(mesh); q.root.add(holder);
  q.run.push((t) => { const v = svdbClamp(2 * Math.cos(t * Math.PI * 2 / 11), -1, 1), k = Math.sign(v) * svdbEase(Math.abs(v)); mesh.scale.z = Math.abs(k) < 0.02 ? 0.02 : k; geo.setDrawRange(mesh.scale.z > 0 ? 0 : n, n); });
}

// 3. The block whose middle storeys are missing. The office on the lower part's top goes on working, and a lift crosses the empty air.
function svdbGap(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, lo = 4.6, hi = 10.4, H = 20.6;
  svdbArcade(b, W, lo - 0.2 - SVDB_G, 4, I.putty, I.chalk, 31); svdbTag(b, SVDB_ROOM, () => b.span(0, lo - 0.1, -SVDB_D, W, lo, 0, I.woodPale)); b.span(-0.12, lo - 0.45, -SVDB_D, W + 0.12, lo - 0.02, 0.16, I.chalk);
  b.span(0, hi, -SVDB_D, W, H, 0, I.putty); svdbStrips(b, { x0: 0.4, x1: W - 0.4, y0: hi + 0.2, floors: 3, high: 3.1, bays: 5, trim: I.chalk, seed: 4 }); svdbCornice(b, W, H + 0.3, I.chalk);
  svdbFlank(b, -1, 0, SVDB_D, () => svdbStrips(b, { x0: 0.6, x1: SVDB_D - 0.6, y0: hi + 0.2, floors: 3, high: 3.1, bays: 4, trim: I.chalk, seed: 8 }));
  // The two cuts: the walls' thickness in pale stone, and between them the ceiling the upper floors left open.
  for (const [y, s] of [[hi - 0.03, -1]] as const) { const t = 0.5, c = 0xe8dfca; for (const [x0, x1, z0, z1] of [[0, W, -t, 0], [0, W, -SVDB_D, -SVDB_D + t], [0, t, -SVDB_D, 0], [W - t, W, -SVDB_D, 0]]) svdbQuad(b, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c, [0, s, 0]);
    svdbTag(b, SVDB_ROOM, () => svdbQuad(b, [t, y + 0.01, -t], [W - t, y + 0.01, -t], [W - t, y + 0.01, -SVDB_D + t], [t, y + 0.01, -SVDB_D + t], 0x7d705c, [0, s, 0])); for (let x = 1.6; x < W - 1; x += 1.75) b.span(x, y - 0.22, -SVDB_D + t, x + 0.24, y, -t, I.umber); }
  for (const x of [3.4, W - 3.4 + 1.2]) for (const z of [-2, -5.6]) svdbTag(b, -2, () => { b.cone(x - 0.5, hi - 1.55, z, 0.42, 0.34, 0xd8c79a, 10); });
  for (const x of [3.4, W - 3.4 + 1.2]) for (const z of [-2, -5.6]) b.cyl(x - 0.5, hi - 0.8, z, 0.03, 1.25, I.bronze, 4);
  const floor = q.at.clone().multiply(svdbFrame([0, lo, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1])), desks: [number, number][] = [[3.5, -1.7], [W - 2.2, -1.7], [3.5, -5.2], [W - 2.2, -5.2]];
  svdbIn(b, svdbFrame([0, lo, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]), () => { for (const [x, z] of desks) svdbDesk(b, x, z); b.span(0.6, 0, -8.6, 2.1, 1.9, -7.8, I.umber); b.cyl(W - 0.9, 0.95, -7.6, 0.05, 1.9, I.umber, 6); b.box(W - 0.9, 1.75, -7.6, 0.5, 0.06, 0.06, I.umber); b.cyl(W - 0.68, 1.86, -7.6, 0.17, 0.14, 0x131417, 8); });
  const clerks = desks.map((_, i) => cast.person(i % 3)), rider = cast.person(1), boy = cast.person(0), mid = W / 2 - 0.1, run = svdbPacing(1.2, W - 1.4, -3.4, 0, 1.08);
  const lift = cast.add(cast.shape((g) => { const r = 1.05; for (const x of [-r, r]) for (const z of [-r, r]) g.box(x, 1.4, z, 0.12, 2.8, 0.12, I.bronze); g.box(0, -0.06, 0, 2.3, 0.12, 2.3, I.bronze); g.box(0, 2.85, 0, 2.4, 0.2, 2.4, I.bronze); g.box(0, 1, -r, 2.1, 0.08, 0.06, I.bronze); svdbTag(g, -2, () => g.box(0, 2.72, 0, 1.4, 0.06, 1.4, 0xe8dcb8)); svdbTag(g, SVDB_ROOM, () => g.box(0, 1.5, -r + 0.02, 1.9, 2.4, 0.04, 0xcdb98e)); }));
  q.run.push((t) => {
    desks.forEach(([x, z], i) => cast.sit(clerks[i], floor, x, z, t + i * 1.7)); cast.walk(boy, floor, run.line, t * SVDB_PACE + 5);
    // (It goes up into the upper floors in five seconds, waits out of sight there, and comes down again.)
    const u = svdbMod(t + 1, 14), h = svdbMix(0.9, hi + 0.6, svdbEase(u / 6) - svdbEase((u - 7) / 6)), F = q.at.clone().multiply(svdbFrame([mid, h, -1.35], [1, 0, 0], [0, 1, 0], [0, 0, 1])); cast.put(lift, F); cast.stand(rider, F, 0, 0, 0.1, -Math.PI / 2, 1.1);
  });
}

// 4. The tower whose storeys each face another way and go on turning. Each has a front door of its own.
function svdbTower(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, side = 9.8, high = 3.3, r = side / 2, base = 4.3, x = W / 2, z = -7.4, n = 6, inks = [I.blue, I.putty];
  svdbIn(b, svdbFrame([x - 6.2, 0, z + 6.2], [1, 0, 0], [0, 1, 0], [0, 0, 1]), () => svdbArcade(b, 12.4, base - SVDB_G, 4, I.grey, I.chalk, 41, 2, 12.4));
  for (const w of [-1, 1] as const) svdbIn(b, svdbFrame([x - 6.2, 0, z + 6.2], [1, 0, 0], [0, 1, 0], [0, 0, 1]), () => svdbFlank(b, w, w < 0 ? 0 : 12.4, 12.4, () => { for (let i = 0; i < 4; i++) { const e = (i + 0.5) * 3.1; svdbProud(b, e - 1, e + 1, 0.9, 3.5, 0, 0.12, I.chalk); svdbFlat(b, e - 0.8, e + 0.8, 1.1, 3.3, 0.14, I.pane, i !== 2); } }));
  b.cyl(x, base + 0.3, z, 3.4, 0.5, I.bronze, 20);
  const storey = inks.map((ink, k) => cast.shape((g) => {
    g.box(0, high / 2, 0, side, high, side, ink); g.box(0, high - 0.17, 0, side + 0.5, 0.34, side + 0.5, I.chalk); g.box(0, 0.12, 0, side + 0.2, 0.24, side + 0.2, I.lead);
    for (let f = 0; f < 4; f++) svdbIn(g, new THREE.Matrix4().makeRotationY(f * Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(-r, 0, r)), () => {
      const wins = (x0: number, x1: number, bays: number) => svdbSashes(g, { x0, x1, y0: -0.05, floors: 1, high, bays, trim: I.chalk, seed: 50 + f + k * 7, wide: 0.5 });
      if (f) { wins(0.2, side - 0.2, 4); return; }
      wins(0.2, 3.3, 1); wins(side - 3.3, side - 0.2, 1); svdbProud(g, r - 1.05, r + 1.05, 0.2, 2.95, 0, 0.3, I.chalk); svdbFlat(g, r - 0.7, r + 0.7, 0.25, 2.3, 0.31, I.ox); svdbFlat(g, r - 0.7, r + 0.7, 2.38, 2.75, 0.31, I.pane, true); g.span(r - 1.3, 0, 0, r + 1.3, 0.24, 1.45, I.chalk);
    });
  }));
  const ids = Array.from({ length: n }, (_, i) => cast.add(storey[i % 2])), top = cast.add(cast.shape((g) => { g.box(0, 0.5, 0, 6.4, 1, 6.4, I.grey); g.box(0, 1.1, 0, 6.9, 0.3, 6.9, I.chalk); g.cone(0, 3, 0, 4.4, 3.6, I.slate, 4, 0, Math.PI / 4); g.cyl(0, 5.8, 0, 0.07, 2.4, I.bronze, 6); g.ico(0, 7.05, 0, 0.22, 0xb59a68); })), men = [0, 1, 2].map((i) => cast.person(i)), M = new THREE.Matrix4();
  q.run.push((t) => {
    const turn = (i: number, y: number) => M.copy(q.at).multiply(new THREE.Matrix4().makeRotationY(-0.5 + i * 0.3 + t * Math.PI * 2 / 60).setPosition(x, y, z));
    ids.forEach((id, i) => { cast.put(id, turn(i, base + 0.5 + i * high)); if (i < 3) cast.stand(men[i], M, 0.1, 0.24, r + 0.95, -Math.PI / 2, 1.1); }); cast.put(top, turn(n, base + 0.5 + n * high));
  });
}

// 5. The building that lies on its side over an arcade: its pavement goes up the wall next door, and its people walk up it.
function svdbTurned(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, y = 4.5, w = 10.4, X = W - 0.7;
  svdbArcade(b, W, y - 0.2 - SVDB_G, 5, I.grey, I.chalk, 61);
  svdbFlank(b, -1, 0, SVDB_D, () => { for (let i = 0; i < 4; i++) { const x = (i + 0.5) * SVDB_D / 4; svdbProud(b, x - 1, x + 1, 0.9, 3.7, 0, 0.12, I.chalk); svdbFlat(b, x - 0.8, x + 0.8, 1.1, 3.5, 0.14, I.pane, i !== 1); } });
  const turn = svdbFrame([X, y, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]), house: SvdbHouse = { W: w, d: SVDB_D - 0.6, ground: 3.7, floors: 2, high: 2.9, roof: 2, chimney: 1.6, wall: I.rose, trim: I.chalk, slate: I.slate, door: I.green, awning: I.navy, bays: 4, seed: 12 };
  svdbIn(b, turn, () => {
    svdbHouse(b, house); b.span(-0.2, -0.6, -SVDB_D, w + 0.4, 0, 2.05, I.flag); b.span(-0.25, -0.65, 2.05, w + 0.45, 0.03, 2.3, I.kerb); for (let x = 1; x < w; x += 1.7) svdbQuad(b, [x, 0.01, 0.1], [x + 0.07, 0.01, 0.1], [x + 0.07, 0.01, 2.05], [x, 0.01, 2.05], 0x7d796d, [0, 1, 0]);
    svdbLamp(b, 1.5, 0, 1.75); svdbLamp(b, w - 1.2, 0, 1.75);
  });
  const F = q.at.clone().multiply(turn), a = cast.person(0), c = cast.person(2), A = svdbPacing(0.5, w - 0.4, 1.1, 0, 1.15), C = svdbPacing(0.9, w - 1.6, 1.5, 0, 1.08);
  q.run.push((t) => { cast.walk(a, F, A.line, t * SVDB_PACE); cast.walk(c, F, C.line, t * SVDB_PACE * 0.92 + 20); });
}

// 6. The front that is all stairs. Every flight has steps on its underside too, and the clerks on it walk there with their heads down.
const SVDB_STAIR = { n: 18, tread: 0.6, rise: 0.32, thick: 0.62, wide: 1.35 };
function svdbStairs(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, S = SVDB_STAIR, up = S.n * S.rise, x0 = (W - S.n * S.tread) / 2, x1 = W - x0, H = 19.6, back = -3.1, lane = [-0.15 - S.wide / 2, -1.7 - S.wide / 2], y = (f: number) => SVDB_G + f * up;
  b.span(0, SVDB_G, -SVDB_D, W, H, back, 0x8f8672); for (const x of [0, W - 0.45]) b.span(x, SVDB_G, back, x + 0.45, H, 0, I.lime); b.span(0, H - 1, back, W, H, 0, I.lime); svdbCornice(b, W, H + 0.3, I.chalk);
  svdbFlank(b, 1, W, SVDB_D, () => svdbStrips(b, { x0: 0.6, x1: SVDB_D - 0.6, y0: 1, floors: 5, high: 3.5, bays: 3, trim: I.chalk, seed: 77 }));
  // Behind the flights the wall is pale ground glass between piers, on which the figures show dark by day and by night.
  for (let i = 0; i < 6; i++) for (let f = 0; f < 5; f++) { const x = 0.6 + (i + 0.5) * (W - 1.2) / 6; svdbFlat(b, x - 1.05, x + 1.05, 0.5 + f * 3.6, 3.85 + f * 3.6, back + 0.03, 0xdcd5c2, true); }
  const flight = (f: number) => { const way = f % 2 ? -1 : 1, z = lane[f % 2]; return { way, z, x: (k: number) => (way > 0 ? x0 : x1) + way * (k + 0.5) * S.tread, top: (k: number) => y(f) + (k + 1) * S.rise }; };
  for (let f = 0; f < 3; f++) {
    const L = flight(f);
    for (let k = 0; k < S.n; k++) { const t = L.top(k), lo = Math.max(SVDB_G, t - S.thick); b.box(L.x(k), (t + lo) / 2, L.z, S.tread, t - lo, S.wide, k % 2 ? 0x7d5d52 : 0x6b4f46); b.boxFaces(63, L.x(k) - L.way * S.tread * 0.46, t - S.rise / 2, L.z, S.tread * 0.1, S.rise, S.wide + 0.04, 0x3d302b); }
  }
  for (const f of [1, 2, 3]) { const right = f % 2 === 1; b.span(right ? x1 : 0.45, y(f) - 0.34, back, right ? W - 0.45 : x0, y(f), 0, I.chalk); const x = right ? (x1 + W - 0.45) / 2 : (x0 + 0.45) / 2; svdbFlat(b, x - 0.55, x + 0.55, y(f), y(f) + 2.4, back + 0.05, I.ox); svdbFlat(b, x - 0.55, x + 0.55, y(f) - 2.7, y(f) - 0.34, back + 0.05, I.ox); }
  // The upright come out of the pier at the foot, climb all three flights and go in at the last door. Their landings are crossed in three steps.
  const size = 1.12, door = back - 0.75, edge = (f: number) => f % 2 ? x1 : x0, out = (f: number) => f % 2 ? 1 : -1, up3: SvdbP[] = [], L0 = flight(0);
  for (let k = -4; k < 0; k++) up3.push([L0.x(k), SVDB_G, L0.z]);
  svdbQuad(b, [0.46, SVDB_G, L0.z - 0.55], [0.46, SVDB_G, L0.z + 0.55], [0.46, SVDB_G + 2.4, L0.z + 0.55], [0.46, SVDB_G + 2.4, L0.z - 0.55], I.gloom, [1, 0, 0]);
  for (let f = 0; f < 3; f++) {
    const L = flight(f), e = edge(f + 1), o = out(f + 1), h = y(f + 1); for (let k = 0; k < S.n; k++) up3.push([L.x(k), L.top(k), L.z]);
    if (f < 2) for (const [d, u] of [[0.35, 0], [0.75, 0.5], [0.35, 1]]) up3.push([e + o * d, h, svdbMix(lane[f % 2], lane[(f + 1) % 2], u)]);
    else for (let i = 0; i <= 5; i++) up3.push([e + o * Math.min(0.75, 0.35 + i * 0.4), h, svdbMix(L.z, door, i / 5)]);
  }
  // Those underneath come out of a door that hangs from one landing, climb the underside of the second or the third flight, and go in at the door under the next landing.
  const below = (f: number): SvdbP[] => {
    const L = flight(f), P: SvdbP[] = [], land = (g: number, i: number, n: number): SvdbP => [edge(g) + out(g) * Math.min(0.75, 0.35 + i * 0.4), -(y(g) - 0.34), -svdbMix(L.z, door, i / n)], n = f % 2 ? 3 : 5;
    for (let i = n; i >= 0; i--) P.push(land(f, i, n)); for (let k = 0; k < S.n; k++) P.push([L.x(k), -(L.top(k) - S.thick), -L.z]); for (let i = 0; i <= n; i++) P.push(land(f + 1, i, n)); return P;
  };
  const F = q.at.clone().multiply(SVDB_CEIL(0)), all = [svdbTrail(up3, size), svdbTrail(below(1), size), svdbTrail(below(2), size)], many = [10, 4, 4].map((n, r) => Array.from({ length: n }, (_, i) => cast.person(i + r)));
  q.run.push((t) => all.forEach((T, r) => many[r].forEach((c, i) => cast.walk(c, r ? F : q.at, T.line, svdbMod(t * SVDB_PACE + (i + r * 0.4) * T.steps / many[r].length, T.steps)))));
}

// 7. The office whose windows look down into its rooms: the floor is the back wall, and the clerks stand out from it toward the street.
function svdbRooms(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, H = 17.2, deep = 2.7, rows = [[1.0, 5.0], [5.7, 9.7]], x0 = 0.8, x1 = W - 0.8;
  b.span(0, SVDB_G, -SVDB_D, W, H, -deep, I.blue); b.span(0, SVDB_G, -deep, W, rows[0][0], 0, I.lime); b.span(0, rows[0][1], -deep, W, rows[1][0], 0, I.lime); b.span(0, rows[1][1], -deep, W, H, 0, I.lime);
  for (const x of [0, x1]) b.span(x, SVDB_G, -deep, x + 0.8, H, 0, I.lime); svdbCornice(b, W, H + 0.3, I.chalk); svdbStrips(b, { x0: 0.5, x1: W - 0.5, y0: rows[1][1] + 0.4, floors: 2, high: 3.1, bays: 5, trim: I.chalk, seed: 14 });
  const F0 = (y: number) => svdbFrame([0, y, -deep], [1, 0, 0], [0, 0, 1], [0, -1, 0]);   // (its z runs down the street's front, from the row's top)
  rows.forEach(([lo, hi], r) => {
    svdbTag(b, SVDB_ROOM, () => { svdbFlat(b, x0, x1, lo, hi, -deep + 0.01, I.woodPale); for (let x = x0 + 0.5; x < x1; x += 0.55) svdbFlat(b, x, x + 0.05, lo, hi, -deep + 0.02, I.wood); }); svdbProud(b, x0 - 0.12, x1 + 0.12, lo - 0.16, lo, 0, 0.14, I.chalk); svdbProud(b, x0 - 0.12, x1 + 0.12, hi, hi + 0.16, 0, 0.14, I.chalk);
    // (The four inside walls are papered.)
    svdbTag(b, SVDB_ROOM, () => {
      svdbQuad(b, [x0, lo + 0.01, 0], [x1, lo + 0.01, 0], [x1, lo + 0.01, -deep], [x0, lo + 0.01, -deep], 0xc9b994, [0, 1, 0]); svdbQuad(b, [x0, hi - 0.01, 0], [x1, hi - 0.01, 0], [x1, hi - 0.01, -deep], [x0, hi - 0.01, -deep], 0xc9b994, [0, -1, 0]);
      svdbQuad(b, [x0 + 0.01, lo, 0], [x0 + 0.01, hi, 0], [x0 + 0.01, hi, -deep], [x0 + 0.01, lo, -deep], 0xb8a884, [1, 0, 0]); svdbQuad(b, [x1 - 0.01, lo, 0], [x1 - 0.01, hi, 0], [x1 - 0.01, hi, -deep], [x1 - 0.01, lo, -deep], 0xb8a884, [-1, 0, 0]);
    });
    if (r) { const w = (x1 - x0) / 3; for (const i of [1, 2]) b.span(x0 + i * w - 0.14, lo, -deep, x0 + i * w + 0.14, hi, 0, I.lime); }
  });
  const spots: [number, number, number][] = [[0, 3.9, 1.35], [0, 8.2, 1.35], [0, 12.2, 1.35], [1, 3.9, 2], [1, 8.0, 2], [1, 12.2, 2]], floors = rows.map(([, hi]) => F0(hi));
  for (const [r, x, z] of spots) svdbTag(b, SVDB_ROOM, () => svdbIn(b, floors[r], () => { b.box(x - 0.4, 0.03, z, 2.6, 0.04, 2.3, r ? I.navy : I.ox); svdbDesk(b, x, z); }));
  const clerks = spots.map((_, i) => cast.person([1, 2, 0, 2, 0, 1][i])), a = cast.person(0), c = cast.person(2), A = svdbPacing(x0 + 0.6, x1 - 0.6, 3.25, 0, 1.1), C = svdbPacing(x0 + 0.5, x0 + 3.5, 3.4, 0, 1.05), G = floors.map((f) => q.at.clone().multiply(f));
  q.run.push((t) => { spots.forEach(([r, x, z], i) => cast.sit(clerks[i], G[r], x, z, t + i)); cast.walk(a, G[0], A.line, t * SVDB_PACE + 4); cast.walk(c, G[1], C.line, t * SVDB_PACE); });
}

// 8. The arch with itself in its own doorway, again and again, under noon sky. Men come out of the smallest and have grown to full size by the last.
const SVDB_NEST = { half: 7.9, spring: 8.1, hole: 0.625, ratio: 0.52, step: 3, levels: 6 };   // m, the outline's half width and springing; the opening's and the copy's sizes in it; m from the first front to the second
function svdbNest(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, N = SVDB_NEST, n = 16, X = W / 2, Z = N.step / (1 - N.ratio);
  // The outline at `k` times its size: up one side, over and down the other.
  const outline = (k: number): [number, number][] => [[-N.half * k, 0], ...Array.from({ length: n + 1 }, (_, i): [number, number] => { const a = Math.PI * i / n; return [-Math.cos(a) * N.half * k, (N.spring + Math.sin(a) * N.half) * k]; }), [N.half * k, 0]];
  const band = (k0: number, k1: number, z: number, c: number) => { const A = outline(k0), B = outline(k1); for (let i = 0; i + 1 < A.length; i++) svdbQuad(b, [...A[i], z], [...A[i + 1], z], [...B[i + 1], z], [...B[i], z], c, [0, 0, 1]); };
  const skin = (k: number, z0: number, z1: number, c: number, out: number) => { const A = outline(k); for (let i = 0; i + 1 < A.length; i++) { const [p, r] = [A[i], A[i + 1]]; svdbQuad(b, [...p, z0], [...r, z0], [...r, z1], [...p, z1], c, [(p[0] + r[0]) * out, (p[1] + r[1] - N.spring * k) * out, 0]); } };
  const front = (deep: number, roof: number) => {
    band(N.hole, 1, 0, I.lime); skin(N.hole, 0, -2.4, 0xa79e89, -1); skin(1, 0, -deep, roof, 1);
    band(N.hole, N.hole + 0.05, 0.12, I.chalk); skin(N.hole + 0.05, 0, 0.12, I.chalk, 1); band(0.94, 1.02, 0.3, I.chalk); skin(1.02, 0.3, -0.4, I.chalk, 1); skin(0.94, 0.3, 0, I.umber, -1);
    for (let i = 1; i < 12; i++) if (i !== 6) { const a = Math.PI * i / 12, p = (r: number, e: number): SvdbP => { const k = r * N.half, u = N.spring * r; return [-Math.cos(a) * k + Math.sin(a) * e, u + Math.sin(a) * k + Math.cos(a) * e, 0.02]; }; svdbQuad(b, p(N.hole + 0.05, -0.05), p(N.hole + 0.05, 0.05), p(0.94, 0.05), p(0.94, -0.05), 0x8f8672, [0, 0, 1]); }
    for (const s of [-1, 1]) { const x = s * N.half * 0.79; svdbProud(b, x - 1.35, x + 1.35, 0, 0.7, 0, 0.16, I.lead); for (const y of [1.3, 4.3]) { svdbProud(b, x - 0.72, x + 0.72, y, y + 2.2, 0, 0.1, I.chalk); svdbFlat(b, x - 0.5, x + 0.5, y + 0.2, y + 2, 0.12, I.pane, true); svdbFlat(b, x - 0.04, x + 0.04, y + 0.2, y + 2, 0.14, I.bronze); } }
    b.span(-0.55, (N.spring + N.half) * N.hole - 0.1, 0, 0.55, (N.spring + N.half) * N.hole + 1.7, 0.34, I.chalk);
  };
  for (let l = 0; l < N.levels; l++) { const k = N.ratio ** l; svdbIn(b, new THREE.Matrix4().makeScale(k, k, k).setPosition(X, SVDB_G, -Z * (1 - k)), () => front(l ? 2.4 : SVDB_D, l ? 0xa79e89 : I.slate)); }
  // The floor, the doorway in the first arch's side where the men go in, and the sky behind and all round.
  const R = N.half * N.hole; svdbQuad(b, [X - R, SVDB_G + 0.01, 0], [X + R, SVDB_G + 0.01, 0], [X + R, SVDB_G + 0.01, -SVDB_D], [X - R, SVDB_G + 0.01, -SVDB_D], I.flag, [0, 1, 0]);
  const pEnd = 0.36, zDoor = -Z * (1 - N.ratio ** pEnd); svdbQuad(b, [X + R - 0.02, SVDB_G, zDoor - 0.55], [X + R - 0.02, SVDB_G, zDoor + 0.55], [X + R - 0.02, SVDB_G + 2.3, zDoor + 0.55], [X + R - 0.02, SVDB_G + 2.3, zDoor - 0.55], I.gloom, [-1, 0, 0]);
  const hole = outline(N.hole).map(([x, y]) => [x + X, y + SVDB_G]), put = (...P: number[][]) => { const v = new THREE.Vector3(); for (const p of P) q.sky.push(...v.set(p[0], p[1], p[2]).applyMatrix4(q.at).toArray()); };
  for (let i = 0; i + 1 < hole.length; i++) { const [p, r] = [hole[i], hole[i + 1]], za = -2.4, zb = -SVDB_D + 0.05; put([...p, za], [...r, za], [...r, zb]); put([...p, za], [...r, zb], [...p, zb]); put([X, SVDB_G, zb], [...p, zb], [...r, zb]); }
  // Each step takes a man the same share of the way to the next front, so his stride grows as he does.
  const each = 6, start = N.levels - 1, out = (start - pEnd) * each, big = 1.12, last = big * N.ratio ** pEnd, stride = SVDB_STRIDE * last, side = Math.ceil((R + 0.5) / stride), all = Math.ceil((out + side) / each) * each, men = Array.from({ length: all / each }, (_, i) => cast.person([0, 1, 0, 2][i % 4]));
  const line: SvdbLine = (s) => { if (s <= out) { const k = N.ratio ** (start - s / each); return { x: X, y: SVDB_G + 0.01, z: -Z * (1 - k), yaw: -Math.PI / 2, size: big * k }; } const u = s - out; return { x: X + u * stride, y: SVDB_G + 0.01, z: zDoor, yaw: -Math.PI / 2 * (1 - svdbEase(u / 1.5)), size: last }; };
  q.run.push((t) => men.forEach((m, i) => { const s = svdbMod(t * SVDB_PACE + i * each, all); if (s > out + side - 0.2) for (const id of Object.values(m)) cast.put(id, svdbIdle); else cast.walk(m, q.at, line, s); }));
}

// 9. The office that stands on one corner.
function svdbCorner(q: SvdbSite, W: number) {
  const { b } = q, I = SVDB_INK, s = 8.5, m = b.mark(), M = new THREE.Matrix4();
  b.box(0, 0, 0, s, s, s, I.rose);
  for (let f = 0; f < 4; f++) svdbIn(b, new THREE.Matrix4().makeRotationY(f * Math.PI / 2).multiply(M.makeTranslation(-s / 2, -s / 2, s / 2)), () => { svdbSashes(b, { x0: 0.4, x1: s - 0.4, y0: 2.7, floors: 2, high: 2.6, bays: 3, trim: I.chalk, seed: 90 + f, wide: 0.52 }); if (f % 2) svdbSashes(b, { x0: 0.4, x1: s - 0.4, y0: 0.2, floors: 1, high: 2.5, bays: 3, trim: I.chalk, seed: 95 + f, wide: 0.52 });
    else { svdbProud(b, s / 2 - 0.95, s / 2 + 0.95, 0, 2.6, 0, 0.24, I.chalk); svdbFlat(b, s / 2 - 0.6, s / 2 + 0.6, 0.1, 2.2, 0.26, I.navy); for (const e of [-2.6, 2.6]) { svdbProud(b, s / 2 + e - 1.1, s / 2 + e + 1.1, 0.5, 2.3, 0, 0.12, I.bronze); svdbFlat(b, s / 2 + e - 0.95, s / 2 + e + 0.95, 0.65, 2.15, 0.14, I.pane, true); } } });
  for (const y of [-s / 2 + 0.12, -s / 2 + 2.72, s / 2 - 0.17]) b.box(0, y, 0, s + 0.4, y > 0 ? 0.42 : 0.3, s + 0.4, y < -s / 2 + 1 ? I.lead : I.chalk);
  b.box(0, s / 2 + 0.04, 0, s - 0.7, 0.14, s - 0.7, I.slate); for (const [x, z] of [[-2, -2], [2.2, 1.6]]) { b.box(x, s / 2 + 0.7, z, 1.5, 1.4, 0.9, I.rose); for (const e of [-0.4, 0.4]) b.cyl(x + e, s / 2 + 1.65, z, 0.18, 0.5, 0xa0674a, 8); }
  // (Turned so that the line through two opposite corners is upright, and then about that line, so that its foundation is away from the road and from the traffic that comes up it.)
  const h = (s + 0.4) / 2 * Math.sqrt(3), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0)); const foot = new THREE.Vector3(0, -1, 0).applyQuaternion(Q), yaw = Math.atan2(foot.x, foot.z) + Math.PI * 0.75; svdbMove(b, m, new THREE.Matrix4().makeRotationY(-yaw).multiply(M.makeRotationFromQuaternion(Q)).setPosition(W / 2, SVDB_G + h, -7.35));
  b.span(0.3, SVDB_G - 0.1, -SVDB_D - 3, W - 0.3, SVDB_G + 0.02, -0.1, I.flag); b.box(W / 2, SVDB_G + 0.03, -7.35, 1.3, 0.1, 1.3, I.kerb);
}

// 10. The lift with no top or bottom: its open cars go up one side and over the top, and come down the other side upside down with everybody in them.
function svdbLift(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, H = 18.8, m = W / 2, half = 2.7, spring = 9.4, deep = 2.6, r = 1.35, gap = 3.35;
  b.span(0, SVDB_G, -SVDB_D, W, H, -deep, I.lime); for (const x of [[0, m - half - 0.5], [m + half + 0.5, W]]) b.span(x[0], SVDB_G, -deep, x[1], H, 0, I.lime); b.span(m - half - 0.5, 13.4, -deep, m + half + 0.5, H, 0, I.lime);
  svdbArch(b, m - half - 0.5, m + half + 0.5, SVDB_G, 13.4, m, half, spring, 0, deep, I.lime, I.chalk, 0x6d6353); svdbFlat(b, m - half, m + half, SVDB_G, 13.3, -deep + 0.02, I.gloom); b.span(m - half, SVDB_G, 0.12, m + half, 0.7, 0.4, I.bronze);
  svdbFlat(b, m - 0.09, m + 0.09, SVDB_G, spring, -deep + 0.1, 0xb59a68);
  for (const [x0, x1, s] of [[0.2, m - half - 0.55, 1], [m + half + 0.55, W - 0.2, 2]]) svdbStrips(b, { x0, x1, y0: 0.9, floors: 5, high: 3.3, bays: 1, trim: I.chalk, seed: 100 + s, wide: 0.62 }); svdbStrips(b, { x0: m - half, x1: m + half, y0: 14, floors: 1, high: 3.4, bays: 2, trim: I.chalk, seed: 104 }); svdbCornice(b, W, H + 0.3, I.chalk);
  for (const w of [-1, 1] as const) svdbFlank(b, w, w < 0 ? 0 : W, SVDB_D, () => svdbStrips(b, { x0: 0.6, x1: SVDB_D - 0.6, y0: 0.9, floors: 5, high: 3.3, bays: 3, trim: I.chalk, seed: 106 + w }));
  const car = cast.shape((g) => { const w = 0.95, h = 1.2; g.box(0, -h, 0, 2 * w, 0.14, 1.7, I.bronze); g.box(0, h, 0, 2 * w, 0.14, 1.7, I.bronze); for (const x of [-w, w]) { g.box(x, 0, 0.8, 0.12, 2 * h, 0.12, I.bronze); svdbTag(g, SVDB_ROOM, () => g.box(x, 0, -0.03, 0.08, 2 * h, 1.6, 0xa08a62)); } svdbTag(g, SVDB_ROOM, () => g.box(0, 0, -0.82, 2 * w - 0.1, 2 * h - 0.14, 0.05, 0xe2d5b2)); });
  const long = spring + 3.4, all = 2 * long + 2 * Math.PI * r, n = Math.floor(all / gap), cars = Array.from({ length: n }, (_, i) => ({ id: cast.add(car), man: cast.person([0, 2, 1][i % 3]) })), M = new THREE.Matrix4();
  q.run.push((t) => cars.forEach((c, i) => {
    let d = svdbMod(t * 0.85 + i * all / n, all), x = -r, y = 0, a = 0; const bend = Math.PI * r;
    if (d < long) y = d - 3.4; else if ((d -= long) < bend) { a = -d / r; x = -Math.cos(d / r) * r; y = spring + Math.sin(d / r) * r; } else if ((d -= bend) < long) { a = -Math.PI; x = r; y = spring - d; } else { d -= long; a = -Math.PI - d / r; x = Math.cos(d / r) * r; y = -3.4 - Math.sin(d / r) * r; }
    M.copy(q.at).multiply(new THREE.Matrix4().makeRotationZ(a).setPosition(m + x, y, -0.8)); cast.put(c.id, M); cast.stand(c.man, M, 0, -1.13, 0.15, -Math.PI / 2, 1.08);
  }));
}

// 11. An ordinary office. The window cleaner's cradle on its front hangs from a small cloud.
function svdbPlain(q: SvdbSite, W: number) {
  const { b, cast } = q, I = SVDB_INK, H = 22.4;
  // (From x = 0.6 to 4.4 the wall is bare up to 11.8 m, for the pavement that goes up it: svdlife.ts.)
  const bare = 4.5; b.span(0, SVDB_G, -SVDB_D, bare, 4.5, 0, I.rose); svdbIn(b, svdbFrame([bare, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]), () => svdbArcade(b, W - bare, 4.3, 2, I.umber, I.chalk, 111)); b.span(0, SVDB_G + 4.3, -SVDB_D, W, H, 0, I.rose);
  svdbStrips(b, { x0: bare + 0.1, x1: W - 0.2, y0: 4.8, floors: 5, high: 3.3, bays: 2, trim: I.chalk, seed: 112, wide: 0.62 }); svdbStrips(b, { x0: 0.6, x1: bare - 0.2, y0: 14.7, floors: 2, high: 3.3, bays: 1, trim: I.chalk, seed: 113, wide: 0.5 }); svdbCornice(b, W, H + 0.3, I.chalk);
  for (const w of [-1, 1] as const) svdbFlank(b, w, w < 0 ? 0 : W, SVDB_D, () => svdbStrips(b, { x0: 0.6, x1: SVDB_D - 0.6, y0: 4.8, floors: 5, high: 3.3, bays: 3, trim: I.chalk, seed: 114 + w }));
  const rig = cast.add(cast.shape((g) => { g.box(0, -0.06, 0, 3.6, 0.12, 0.9, I.wood); for (const z of [-0.42, 0.42]) for (const y of [0.5, 0.95]) g.box(0, y, z, 3.6, 0.07, 0.05, I.woodPale); for (const x of [-1.75, 1.75]) { g.box(x, 0.45, 0, 0.07, 1, 0.9, I.wood); g.box(x * 0.93, 2.5, 0, 0.06, 5, 0.06, 0x2b2624); } g.cyl(1.1, 0.2, 0.1, 0.17, 0.36, I.lead, 8); }));
  const cloud = cast.add(cast.shape((g) => { for (const [x, y, z, r, s] of [[-1.5, 0, 0, 0.8, 0.8], [-0.5, 0.25, -0.1, 1.05, 0.85], [0.7, 0.2, 0.1, 1, 0.85], [1.7, 0, 0, 0.7, 0.8], [0.1, 0.75, 0, 0.85, 0.9]]) g.lathe("svdbPuff", [[0, 0], [0.7, 0.1], [1, 0.42], [0.86, 0.76], [0.5, 0.94], [0, 1]], x, y - r * s, z, r, 2 * r * s, I.cloud, 10); })), man = cast.person(1); let dark = -1;
  q.run.push((t) => {
    if (q.ctx.night.value !== dark) { dark = q.ctx.night.value; cast.tint(cloud, 1.25 + 2.75 * dark); }
    const y = 7.4 + 2.2 * Math.sin(t * Math.PI * 2 / 16), F = q.at.clone().multiply(svdbFrame([6.75, y, 0.95], [1, 0, 0], [0, 1, 0], [0, 0, 1])); cast.put(rig, F); cast.put(cloud, F.clone().multiply(new THREE.Matrix4().makeTranslation(0, 5.3, 0))); cast.stand(man, F, -0.2, 0, -0.02, Math.PI / 2, 1.1, [0.2, 1.9 + 0.4 * Math.sin(t * 4)]);
  });
}

// 12. An ordinary office with a bare wall from 4.7 to 10.6 m, which the chess players of svdlife.ts take for their floor.
function svdbBare(q: SvdbSite, W: number) {
  const { b } = q, I = SVDB_INK, H = 18.4; svdbArcade(b, W, 4.2, 3, I.grey, I.chalk, 141); b.span(0, SVDB_G + 4.2, -SVDB_D, W, H, 0, I.grey);
  svdbProud(b, -0.02, W + 0.02, 10.75, 11, 0, 0.16, I.chalk); svdbStrips(b, { x0: 0.3, x1: W - 0.3, y0: 11.1, floors: 2, high: 3.2, bays: 4, trim: I.chalk, seed: 142 }); svdbCornice(b, W, H + 0.3, I.chalk);
  svdbFlank(b, 1, W, SVDB_D, () => svdbStrips(b, { x0: 0.6, x1: SVDB_D - 0.6, y0: 4.8, floors: 1, high: 5.2, bays: 4, trim: I.chalk, seed: 143 }));
}

// ---- the block ------------------------------------------------------------------------------------
// Each lot: which side of the road, where it begins and ends along x, and what stands on it.
interface SvdbLot { side: -1 | 1; x0: number; x1: number; name: string; make: (q: SvdbSite, W: number) => void }
export const SVDB_LOTS: SvdbLot[] = [
  { side: -1, x0: -60, x1: -47.5, name: "upside", make: svdbUpside }, { side: -1, x0: -47.5, x1: -39.3, name: "cubes", make: svdbCubes }, { side: -1, x0: -39.3, x1: -31, name: "bare", make: svdbBare }, { side: -1, x0: -31, x1: -17, name: "gap", make: svdbGap }, { side: -1, x0: -17, x1: 0, name: "tower", make: svdbTower },
  { side: -1, x0: 18, x1: 33, name: "turned", make: svdbTurned }, { side: -1, x0: 33, x1: 48, name: "stairs", make: svdbStairs }, { side: -1, x0: 48, x1: 62, name: "rooms", make: svdbRooms }, { side: -1, x0: 62, x1: 78, name: "nest", make: svdbNest },
  { side: 1, x0: -60, x1: -46, name: "corner", make: svdbCorner }, { side: 1, x0: -46, x1: -33, name: "lift", make: svdbLift }, { side: 1, x0: -33, x1: -24, name: "plain", make: svdbPlain },
];
export function svdbBlock(ctx: ViewCtx): { root: THREE.Group; frame(t: number): void } {
  const root = new THREE.Group(), cast = (svdbLights(ctx), new SvdbCast(ctx.mats.solid)), run: ((t: number) => void)[] = [], sky: number[] = [], rows = { "left-a": new Batch(), "left-b": new Batch(), right: new Batch() }, count: string[] = [];
  for (const l of SVDB_LOTS) {
    // (A front on the left of the road faces +z, and one on the right is turned about to face -z.)
    const b = l.side > 0 ? rows.right : l.x0 < 0 ? rows["left-a"] : rows["left-b"], at = l.side < 0 ? new THREE.Matrix4().makeTranslation(l.x0, 0, -SVDB_FRONT) : new THREE.Matrix4().makeRotationY(Math.PI).setPosition(l.x1, 0, SVDB_FRONT), m = b.mark(), c = cast.triangles();
    l.make({ b, cast, at, root, sky, ctx, run }, l.x1 - l.x0); svdbMove(b, m, at); count.push(`${l.name} ${(b.mark() - m) / 3}+${cast.triangles() - c}`);
  }
  // Plain backs of other offices at the rear of the lots, which the gaps between and in the buildings show.
  for (const [side, x0, x1] of [[-1, -60, 0], [-1, 18, 78], [1, -60, -24]] as const) { const b = side > 0 ? rows.right : x0 < 0 ? rows["left-a"] : rows["left-b"], n = Math.round((x1 - x0) / 12), w = (x1 - x0) / n; for (let i = 0; i < n; i++) {
    const X = x0 + i * w, H = [6.5, 9, 7.5, 5.5, 8][(i + (side > 0 ? 2 : 0) + (x0 > 0 ? 1 : 0)) % 5], at = side < 0 ? new THREE.Matrix4().makeTranslation(X, 0, -23.5) : new THREE.Matrix4().makeRotationY(Math.PI).setPosition(X + w, 0, 23.5);
    svdbIn(b, at, () => { b.span(0, 0, -3.5, w, H, 0, [0x8a8275, 0x7f7a70, 0x857468][i % 3]); svdbStrips(b, { x0: 0.5, x1: w - 0.5, y0: 0.6, floors: Math.floor((H - 1) / 3), high: 3, bays: 4, trim: 0x9c9484, seed: 130 + i }); }); } }
  let tris = 0, calls = 0; const tell = (o: THREE.Mesh, n: number) => { tris += n; calls++; root.add(o); };
  for (const [name, b] of Object.entries(rows)) { const n = b.mark() / 3, mesh = b.build(ctx.mats.solid)!; mesh.name = `svdb-${name}`; tell(mesh, n); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(sky, 3)); tell(new THREE.Mesh(g, svskMaterial()), sky.length / 9); tell(cast.build(), cast.triangles());
  root.traverse((o) => { if (o instanceof THREE.Mesh && o.name === "svdb-cubes") { tris += o.geometry.getAttribute("position").count / 6; calls++; } });   // (half of it is drawn)
  ctx.sys.log(`svdbuild: ${tris} triangles in ${calls} draws; still+moving: ${count.join(", ")}`);
  return { root, frame(t) { for (const f of run) f(t); } };
}

// ---- the subject ----------------------------------------------------------------------------------
const SVDB_LANE = 3;
const svdbSubject: Subject = {
  about: "the surreal town's downtown, its ordinary lots alone: from= the truck's rear axle at the start (m), v= its speed (m/s), ty= the moment the buildings are at when the truck starts (s); cam=follow, low, front (from across the road, at x=, side=-1 the left, up=, back=, aim=, look=), above",
  make(ctx, p): Built {
    // (The quiet street's trees and its lone door would stand in front of the offices, so this street is laid without them.)
    const kept = svgrTrees.splice(0), root = new THREE.Group(); svgrTrees.push(...kept.filter((q) => q.kind === "lamp")); const street = svgrStreet(ctx); svgrTrees.splice(0, svgrTrees.length, ...kept);
    const block = svdbBlock(ctx); root.add(street.root, block.root); const plot = new Batch(); plot.span(18, -0.1, 9, 36, 0.13, 27, 0x6d6b5a); root.add(plot.build(ctx.mats.solid)!);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch(); under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!); root.add(truck.root);
    const from = num(p, "from", -70), v = num(p, "v", 9), ty = num(p, "ty", 0); let x = from;
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        const night = num(shot.params, "night", 0); x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVDB_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        block.frame(t + ty); svgrLight(ctx, night, ctx.scene);
      },
      camera(cam, shot) {
        const q = shot.params, at = num(q, "x", 0), s = num(q, "side", -1), set = (e: [number, number, number], a: [number, number, number], fov: number) => { cam.up.set(0, 1, 0); cam.position.set(...e); cam.lookAt(...a); if (q.fov === undefined) cam.fov = fov; return true; };
        if (q.cam === "low") return set([x - 14, 3, SVDB_LANE - 1.2], [x + 20, 4.4, 0.4], 48);
        if (q.cam === "front") return set([at - num(q, "look", 0), num(q, "up", 4), s * -num(q, "back", 8)], [at, num(q, "aim", 6.5), s * 11], 52);
        if (q.cam === "above") return set([-75, 40, 40], [5, 0, -4], 44);
        return set([x + E.rear - 11, 13, SVDB_LANE], [x + 24, 0, SVDB_LANE * 0.5], 50);
      },
    };
  },
};
export const SUBJECTS_SVDBUILD: Record<string, Subject> = { svdbuild: svdbSubject };
