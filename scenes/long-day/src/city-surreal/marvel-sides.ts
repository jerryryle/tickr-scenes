// The house with too many sides, a marvel. A square house stands still on a round green, in a circus of pale terraces, and the truck drives twice round it at one speed. Each time the
// camera comes back to a corner, with its lamp, its letter box and its man on a bench, another house stands on it. The circus keeps pace: the street the truck came in by is a terrace the
// next time it is seen, and at the end of the second round there is a street to the east, where there was a terrace before.
//
// Nothing moves but the truck and the people. Each side of the house, and each of the circus's two openings, has a few forms, and which one stands is a function of how far round the camera
// has gone (sidesForms). A form changes only while nothing of it is in the picture.
//
// The circus's own frame has its middle at the origin and x and z as the marvel's.
import * as THREE from "three@0.187.0";
import type { MarvelMaker, MarvelMats } from "./marvel-show.ts";
import type { MgHouse, MgPoint } from "./marvel-geometry.ts";
import type { MgLook } from "./marvel-geometry-folk.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { MG_BACK, MG_CAST, MG_ROAD, MG_ROW, MgGround, MgShade, mgDispose, mgFollow, mgHouse, mgLamp, mgLit, mgPolar, mgRow, mgRows, mgSky, mgTree, mgWalls } from "./marvel-geometry.ts";
import { MgFolk } from "./marvel-geometry-folk.ts";
import { mgClamp, mgEase, mgMix } from "./marvel-geometry-path.ts";
import { SIDES_MID, SIDES_NARROW, SIDES_TRACK, SIDES_WAY, SIDES_X, sidesGone } from "./marvel-sides-way.ts";

const SIDES_HALF = 4.8, SIDES_EAVE = 7.6;   // m: half the house's width, and the height of its walls over the pavement
// The circus, in m from its middle: the radius of the green, of the road's outer edge, and of the fronts of the houses.
const SIDES_ISLE = 10.4, SIDES_ROAD = 21, SIDES_WALLS = 24.5;
// The streets that lead to it are narrow for their last SIDES_NARROW m. There the kerbs are SIDES_KERB m from their middle and the fronts SIDES_FRONT m.
const SIDES_KERB = 4.8, SIDES_FRONT = 7.2;
const SIDES_WHITE = 0xe0d9c8, SIDES_GLASS = 0x39434a, SIDES_IRON = 0x2b3034, SIDES_STONE = 0xb4ae9f;

// ---- The fronts ----
// Each is drawn as the side of the house that faces -z: x along it, y up from the pavement and `out` from the wall.
class SidesFront {
  b = new Batch(); wall: number; private lit = 0;
  constructor(wall: number, bare = false) { this.wall = wall; if (bare) return; this.box(-SIDES_HALF, SIDES_HALF, 0, SIDES_EAVE, -0.3, 0, wall); this.box(-SIDES_HALF, SIDES_HALF, 0, 0.5, 0, 0.07, shade(wall, 0.7)); }
  box(x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, c: number) { this.b.span(x0, CURB_H + y0, -SIDES_HALF - o1, x1, CURB_H + y1, -SIDES_HALF - o0, c); }
  // A sash window with its foot at y, in a pale case with a sill and a lintel.
  win(x: number, y: number, w: number, h: number, o = 0, frame = SIDES_WHITE) {
    this.box(x - w / 2 - 0.14, x + w / 2 + 0.14, y - 0.05, y + h + 0.14, o, o + 0.05, frame); const lit = this.lit++ % 3 > 0; this.b.aux.z = lit ? -5 : -1; this.box(x - w / 2, x + w / 2, y, y + h, o + 0.05, o + 0.07, SIDES_GLASS); this.box(x - w / 2, x + w / 2, y + h * 0.72, y + h, o + 0.07, o + 0.08, 0xb9ae97); this.b.aux.z = -1;
    this.box(x - 0.04, x + 0.04, y, y + h, o + 0.07, o + 0.11, frame); this.box(x - w / 2, x + w / 2, y + h / 2 - 0.04, y + h / 2 + 0.04, o + 0.07, o + 0.12, frame);
    this.box(x - w / 2 - 0.22, x + w / 2 + 0.22, y - 0.17, y - 0.02, o, o + 0.18, frame); this.box(x - w / 2 - 0.22, x + w / 2 + 0.22, y + h + 0.12, y + h + 0.32, o, o + 0.16, frame);
  }
  door(x: number, y: number, w: number, h: number, c: number, o = 0) {
    this.box(x - w / 2 - 0.18, x + w / 2 + 0.18, y, y + h + 0.2, o, o + 0.1, SIDES_WHITE); this.box(x - w / 2, x + w / 2, y, y + h, o + 0.1, o + 0.13, c);
    for (const k of [-1, 1]) for (const [u, v] of [[0.1, 0.42], [0.5, 0.92]]) this.box(x + k * w / 4 - w * 0.17, x + k * w / 4 + w * 0.17, y + h * u, y + h * v, o + 0.13, o + 0.17, shade(c, 1.5)); this.box(x + w * 0.05, x + w * 0.13, y + 1, y + 1.1, o + 0.13, o + 0.24, 0xb59a68);
  }
  steps(x: number, w: number, n: number, rise: number, tread: number) { for (let i = 0; i < n; i++) this.box(x - w / 2 - (n - i - 1) * 0.12, x + w / 2 + (n - i - 1) * 0.12, i * rise, (i + 1) * rise, 0, (n - i) * tread, shade(SIDES_STONE, 1 + 0.05 * (i % 2))); }
  belt(y: number, c = SIDES_WHITE) { this.box(-SIDES_HALF, SIDES_HALF, y, y + 0.2, 0, 0.1, c); }
}
// Someone in a dark coat and a bowler who sits, facing out from the wall, with the seat at height y.
function sidesSitter(f: SidesFront, x: number, y: number, o: number, coat: number, hat: number) {
  const s = 1.15, b = (x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, c: number) => f.box(x + x0 * s, x + x1 * s, y + y0 * s, y + y1 * s, o + o0 * s, o + o1 * s, c);
  b(-0.24, 0.24, 0, 0.62, -0.15, 0.13, coat); b(-0.33, -0.22, 0.12, 0.58, -0.1, 0.1, coat); b(0.22, 0.33, 0.12, 0.58, -0.1, 0.1, coat); for (const k of [-0.12, 0.12]) { b(k - 0.09, k + 0.09, 0, 0.17, 0.1, 0.5, 0x2b2c31); b(k - 0.08, k + 0.08, -0.45, 0.1, 0.38, 0.53, 0x2b2c31); b(k - 0.08, k + 0.08, -0.47, -0.38, 0.38, 0.66, 0x141416); }
  b(-0.07, 0.07, 0.6, 0.66, -0.07, 0.07, 0xe0d9c8); b(-0.11, 0.11, 0.65, 0.88, -0.12, 0.12, 0xe0ac86); b(-0.2, 0.2, 0.86, 0.9, -0.21, 0.21, hat); b(-0.13, 0.13, 0.9, 1.06, -0.14, 0.14, hat);
}
const SIDES_FRONTS: (() => SidesFront)[] = [
  // 0: putty, a great door with columns and steps, which faces the road that comes in.
  () => {
    const f = new SidesFront(0xcfc4ac); f.steps(0, 3.4, 4, 0.19, 0.42); f.belt(3.9); f.door(0, 0.76, 1.7, 2.55, 0x26362f); for (const k of [-1, 1]) { for (const o of [0.75]) { f.b.cyl(k * 1.4, CURB_H + 2.05, -SIDES_HALF - o, 0.2, 2.7, SIDES_WHITE, 10); f.box(k * 1.4 - 0.28, k * 1.4 + 0.28, 0.6, 0.8, o - 0.28, o + 0.28, SIDES_WHITE); } f.win(k * 3.2, 1.05, 1.2, 2); f.win(k * 3.2, 4.65, 1.2, 1.95); }
    f.box(-1.85, 1.85, 3.4, 3.8, 0, 1.1, SIDES_WHITE); f.b.prism(0, CURB_H + 4.15, -SIDES_HALF - 0.55, 3.9, 0.7, 1.2, SIDES_WHITE); f.win(0, 4.95, 1.3, 1.65); return f;
  },
  // 1: a shop with a striped blind out over boxes of fruit.
  () => {
    const f = new SidesFront(0xe0d9c8), g = 0x26362f; f.box(-4.5, 4.5, 0.05, 3.7, 0, 0.12, g); for (const x of [-2.75, 2.75]) { f.box(x - 1.4, x + 1.4, 0.75, 2.8, 0.12, 0.15, 0x4a4238); f.box(x - 0.04, x + 0.04, 0.75, 2.8, 0.15, 0.2, g); for (let i = 0; i < 5; i++) f.box(x - 1.2 + i * 0.52, x - 0.85 + i * 0.52, 0.85, 1.2 + 0.25 * (i % 3), 0.15, 0.18, [0xb59a68, 0x8d4a3c, 0xcfc4ac][i % 3]); }
    f.door(0, 0.1, 1.3, 2.5, 0x5a2a28, 0.05); f.box(-4.5, 4.5, 3.25, 3.9, 0.12, 0.22, g); for (let i = -7; i <= 7; i++) f.box(i * 0.52 - 0.16, i * 0.52 + 0.16, 3.45, 3.7, 0.22, 0.25, i % 4 ? 0xcfb67c : g);
    for (let i = 0; i < 12; i++) { const x = -4.4 + i * 8.8 / 12, c = i % 2 ? 0xe8e2d4 : 0x8a3b30; f.b.boxR(x + 0.366, CURB_H + 3, -SIDES_HALF - 0.85, 0.733, 0.06, 1.5, c, -0.42, 0, 0); f.box(x, x + 0.733, 2.42, 2.7, 1.5, 1.55, c); }
    for (const x of [-2.75, 2.75]) for (let i = 0; i < 3; i++) { f.box(x - 1.3 + i * 0.9, x - 0.5 + i * 0.9, 0, 0.6, 0.4, 1.1, 0x8a7055); f.box(x - 1.24 + i * 0.9, x - 0.56 + i * 0.9, 0.6, 0.72, 0.46, 1.04, [0x8d3f30, 0xb58a3c, 0x6d7a45][i]); }
    for (const x of [-3.2, 0, 3.2]) f.win(x, 4.65, 1.2, 1.95); return f;
  },
  // 2: red brick, three windows across, and an empty bench by the door.
  () => {
    const f = new SidesFront(0x93503f); f.belt(3.75); f.steps(-3, 1.7, 2, 0.2, 0.36); f.door(-3, 0.4, 1.2, 2.5, 0x24324a); f.box(-3.95, -2.05, 3.1, 3.3, 0, 0.7, SIDES_WHITE); for (const x of [0.1, 3]) f.win(x, 1.05, 1.35, 2); for (const x of [-3, 0, 3]) f.win(x, 4.65, 1.25, 1.95);
    f.box(0.2, 2.8, 0.42, 0.5, 0.35, 0.85, 0x7c5f3e); f.box(0.2, 2.8, 0.65, 0.95, 0.3, 0.36, 0x7c5f3e); for (const x of [0.4, 2.6]) f.box(x - 0.05, x + 0.05, 0, 0.95, 0.35, 0.8, SIDES_IRON); return f;
  },
  // 3: slate grey, two bays through both storeys.
  () => {
    const f = new SidesFront(0x7f8a94); f.steps(0, 1.5, 2, 0.2, 0.36); f.door(0, 0.4, 1.15, 2.6, 0x5a2a28); f.win(0, 4.65, 1, 1.95);
    for (const x of [-2.9, 2.9]) { f.box(x - 1.35, x + 1.35, 0, 7, 0, 1, shade(f.wall, 1.12)); f.box(x - 1.45, x + 1.45, 7, 7.2, 0, 1.12, SIDES_WHITE); f.box(x - 1.42, x + 1.42, 3.65, 3.9, 0, 1.08, SIDES_WHITE); for (const y of [1, 4.55]) { for (const k of [-0.62, 0.62]) f.win(x + k, y, 0.85, 2.05, 1); for (const k of [-1, 1]) { const at = x + k * 1.35; f.box(Math.min(at, at + k * 0.06), Math.max(at, at + k * 0.06), y - 0.1, y + 2.15, 0.15, 0.88, SIDES_WHITE); f.box(Math.min(at, at + k * 0.08), Math.max(at, at + k * 0.08), y, y + 2.05, 0.25, 0.78, SIDES_GLASS); } } }
    return f;
  },
  // 4: ochre, a stair up the outside to a door on the first floor, with a cat on the top step.
  () => {
    const f = new SidesFront(0xb99550), n = 17, x0 = 4.3, x1 = -1.6, top = 3.55; for (let i = 0; i < n; i++) { const a = mgMix(x0, x1, i / n), c = mgMix(x0, x1, (i + 1) / n); f.box(c, a, 0, top * (i + 1) / n, 0, 1.25, shade(SIDES_STONE, i % 2 ? 0.94 : 1.06)); if (i % 2 === 0) f.box((a + c) / 2 - 0.03, (a + c) / 2 + 0.03, top * (i + 1) / n, top * (i + 1) / n + 0.95, 1.16, 1.22, SIDES_IRON); }
    f.box(-4.1, x1, top - 0.35, top, 0, 1.25, SIDES_STONE); for (const x of [-4, -1.8]) f.box(x - 0.14, x + 0.14, 0, top - 0.3, 0.95, 1.23, SIDES_STONE); const l = Math.hypot(x0 - x1, top); f.b.boxR((x0 + x1) / 2, CURB_H + top / 2 + 1.05, -SIDES_HALF - 1.19, l, 0.09, 0.09, SIDES_IRON, 0, 0, Math.atan2(top, x1 - x0) + Math.PI);
    f.box(-4.1, x1, top + 0.95, top + 1.04, 1.15, 1.23, SIDES_IRON); f.box(-4.1, -4.02, top + 0.95, top + 1.04, 0, 1.2, SIDES_IRON); for (let i = 0; i <= 6; i++) f.box(-4.07 + i * 0.4, -4.01 + i * 0.4, top, top + 0.95, 1.16, 1.22, SIDES_IRON);
    f.door(-2.9, top, 1.2, 2.4, 0x26362f); f.win(0.6, 4.65, 1.2, 1.95); f.win(3.2, 4.65, 1.2, 1.95); f.door(-2.9, 0.05, 1.1, 2.3, 0x4a3a30);
    f.box(-1.9, -1.72, top, top + 0.36, 0.5, 0.95, 0x1b1c20); f.box(-1.92, -1.7, top + 0.3, top + 0.55, 0.82, 1.06, 0x1b1c20); return f;
  },
  // 5: umber, a coach house's great doors under an arch and a hoist over them.
  () => {
    const f = new SidesFront(0x63504a), y = 2.5; f.box(-1.9, 1.9, 0, y, 0, 0.1, SIDES_WHITE); f.box(-1.6, 1.6, 0, y, 0.1, 0.14, 0x3f5a50); for (let i = 0; i < 9; i++) { const a = Math.PI * (i + 0.5) / 9; f.b.boxR(Math.cos(a) * 1.75, CURB_H + y + Math.sin(a) * 1.35, -SIDES_HALF - 0.09, 0.4, 0.62, 0.2, SIDES_WHITE, 0, 0, a - Math.PI / 2); }
    for (let i = 0; i < 8; i++) { const p = -1.6 + i * 0.4, q = p + 0.4, h = 1.35 * Math.sqrt(1 - Math.min(Math.abs(p), Math.abs(q)) ** 2 / 3.1); f.box(p, q, y, y + h - 0.18, 0.02, 0.06, 0x3f5a50); } f.box(-0.04, 0.04, 0, y + 1, 0.14, 0.18, 0x22302b); for (const k of [-1, 1]) for (const u of [0.5, 1.9]) f.box(k * 1.5 - (k > 0 ? 1 : 0), k * 1.5 + (k > 0 ? 0 : 1), u, u + 0.12, 0.14, 0.18, SIDES_IRON);
    f.door(0, 4.35, 1.4, 2, 0x3f5a50); f.box(-0.12, 0.12, 6.75, 7, 0, 1.5, 0x7c5f3e); f.box(-0.03, 0.03, 5.2, 6.8, 1.3, 1.36, SIDES_IRON); f.box(-0.35, 0.35, 4.6, 5.25, 1, 1.65, 0x8a7055); for (const k of [-1, 1]) { f.win(k * 3.4, 1.1, 1.05, 1.9); f.win(k * 3.4, 4.65, 1.05, 1.95); } return f;
  },
  // 6: white, a long balcony and tall windows with shutters.
  () => {
    const f = new SidesFront(0xd6d2c6), c = 0x5a6b74; f.steps(3, 1.6, 2, 0.2, 0.36); f.door(3, 0.4, 1.2, 2.5, 0x5a2a28); for (const x of [-3, 0]) f.win(x, 1.05, 1.3, 2); f.box(-4.4, 4.4, 3.6, 3.8, 0, 1.1, SIDES_STONE); f.box(-4.4, 4.4, 4.7, 4.79, 1.02, 1.1, SIDES_IRON);
    for (let i = 0; i <= 22; i++) f.box(-4.4 + i * 0.4 - 0.03, -4.4 + i * 0.4 + 0.03, 3.8, 4.7, 1.03, 1.09, SIDES_IRON); for (const x of [-3, 0, 3]) { f.win(x, 3.95, 1.1, 2.6); for (const k of [-1, 1]) f.box(x + k * 0.98 - 0.3, x + k * 0.98 + 0.3, 3.95, 6.6, 0, 0.09, c); } for (const x of [-4, -1.5, 1.5, 4]) f.box(x - 0.12, x + 0.12, 3.1, 3.6, 0, 0.8, SIDES_STONE); return f;
  },
  // 7: brick under creeper, which leaves only the windows and the door.
  () => {
    const f = new SidesFront(0x7d6a58); f.door(0, 0.3, 1.2, 2.5, 0x5a2a28); f.steps(0, 1.7, 1, 0.3, 0.5); const W: [number, number, number, number][] = [[-3, 1.05, 1.3, 2], [3, 1.05, 1.3, 2], [-3, 4.65, 1.3, 1.95], [0, 4.65, 1.3, 1.95], [3, 4.65, 1.3, 1.95]]; for (const [x, y, w, h] of W) f.win(x, y, w, h, 0.1);
    for (let i = 0; i < 210; i++) { const x = -4.6 + 9.2 * ((i * 0.618034) % 1), y = 0.2 + 7.1 * ((i * 0.41421 + 0.13) % 1), r = 0.42 + 0.2 * ((i * 0.27) % 1); if ([...W, [0, 0.3, 1.2, 2.5]].some(([p, q, w, h]) => Math.abs(x - p) < w / 2 + r * 0.75 && y > q - r * 0.8 && y < q + h + r * 0.6)) continue; f.b.boxR(x, CURB_H + y, -SIDES_HALF - 0.06, r * 1.3, r * 1.3, 0.22, [0x4f5d48, 0x5d6a50, 0x45533f][i % 3], 0, 0, i); }
    return f;
  },
  // 8: pale stone, with a clock as high as a storey and a half over a small door.
  () => {
    const f = new SidesFront(0xbdb7a8), y = 4.5, z = -SIDES_HALF; for (const [r, o, c] of [[2.75, 0.1, 0x22242a], [2.45, 0.18, 0xf0eadb]] as const) f.b.cyl(0, CURB_H + y, z - o, r, 0.2, c, 32, Math.PI / 2);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; f.b.boxR(Math.sin(a) * 2.05, CURB_H + y + Math.cos(a) * 2.05, z - 0.3, 0.16, i % 3 ? 0.36 : 0.62, 0.06, 0x22242a, 0, 0, -a); } for (const [a, l, w] of [[0.9, 1.25, 0.24], [-0.7, 1.85, 0.16]]) f.b.boxR(Math.sin(a) * l * 0.42, CURB_H + y + Math.cos(a) * l * 0.42, z - 0.36, w, l, 0.06, 0x22242a, 0, 0, -a); f.b.cyl(0, CURB_H + y, z - 0.38, 0.2, 0.1, 0xb59a68, 12, Math.PI / 2);
    f.door(0, 0.1, 0.95, 1.4, 0x5a2a28); for (const k of [-1, 1]) { f.win(k * 3.75, 1.05, 0.8, 1.9); f.win(k * 3.75, 4.75, 0.8, 1.8); } return f;
  },
  // 9: a theatre in plum, with white columns, a canopy with lamps and two posters.
  () => {
    const f = new SidesFront(0x4d2f42); for (let i = 0; i < 4; i++) { const x = -3.9 + i * 2.6; f.b.cyl(x, CURB_H + 5.35, -SIDES_HALF - 0.4, 0.27, 3.6, SIDES_WHITE, 10); f.box(x - 0.4, x + 0.4, 3.35, 3.6, 0, 0.8, SIDES_WHITE); f.box(x - 0.4, x + 0.4, 7.1, 7.4, 0, 0.8, SIDES_WHITE); if (i < 3) f.win(x + 1.3, 4.2, 1.2, 2.3); }
    f.box(-4.5, 4.5, 2.95, 3.4, 0, 1.6, 0xb58a3c); f.box(-4.3, 4.3, 3.03, 3.32, 1.6, 1.64, 0xf0eadb); f.b.aux.set(0, 0, -2); for (let i = 0; i < 13; i++) f.box(-4.3 + i * 0.7, -4.1 + i * 0.7, 2.8, 2.95, 1.35, 1.55, 0xffe6b0); f.b.aux.set(0, 0, -1);
    for (const x of [-1.5, 0, 1.5]) f.door(x, 0.1, 1.15, 2.4, 0x8d6a2c); for (const x of [-3.5, 3.5]) { f.box(x - 0.75, x + 0.75, 0.6, 2.7, 0, 0.1, SIDES_WHITE); f.box(x - 0.62, x + 0.62, 0.72, 2.58, 0.1, 0.12, x < 0 ? 0x8a3b30 : 0x26362f); f.box(x - 0.3, x + 0.3, 1.3, 2.1, 0.12, 0.14, 0xe0ac86); } return f;
  },
];
// The rest of the house, which is the same from all four sides: its corner stones, cornice and roof.
function sidesBody(): Batch {
  const b = new Batch(), H = SIDES_HALF, E = CURB_H + SIDES_EAVE, slate = 0x4b5057;
  b.box(0, CURB_H + SIDES_EAVE / 2, 0, 2 * H - 0.6, SIDES_EAVE, 2 * H - 0.6, 0x3a3432);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 14; i++) { const w = i % 2 ? 0.95 : 0.65, d = i % 2 ? 0.65 : 0.95, h = SIDES_EAVE / 14; b.box(x * (H + 0.06 - w / 2), CURB_H + h * (i + 0.5), z * (H + 0.06 - d / 2), w, h - 0.03, d, shade(SIDES_WHITE, i % 2 ? 0.97 : 0.9)); }
  b.box(0, E - 0.16, 0, 2 * H + 0.4, 0.32, 2 * H + 0.4, shade(SIDES_WHITE, 0.9)); b.box(0, E + 0.16, 0, 2 * H + 1.1, 0.34, 2 * H + 1.1, SIDES_WHITE);
  const n = 6, y0 = E + 0.33, r0 = H + 0.35, r1 = 1.7, up = 3; for (let i = 0; i < n; i++) { const a = mgMix(r0, r1, i / n), c = mgMix(r0, r1, (i + 1) / n), u = y0 + up * i / n, v = y0 + up * (i + 1) / n; for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const at = (r: number, k: number, y: number): [number, number, number] => [sx * r + (sz ? k * r : 0), y, sz * r + (sx ? k * r : 0)], N: [number, number, number] = [sx * up, r0 - r1, sz * up], P = [at(a, -1, u), at(a, 1, u), at(c, 1, v), at(c, -1, v)], col = shade(slate, i % 2 ? 0.93 : 1.07); b.tri(...P[0], ...P[1], ...P[2], col, N); b.tri(...P[0], ...P[2], ...P[3], col, N); } }
  b.box(0, y0 + up + 0.05, 0, 2 * r1 + 0.2, 0.2, 2 * r1 + 0.2, 0x5b6066); b.box(0, y0 + up + 0.75, 0, 1.5, 1.4, 1.5, 0x86695a); b.box(0, y0 + up + 1.45, 0, 1.75, 0.18, 1.75, SIDES_WHITE); for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) b.cyl(x, y0 + up + 1.8, z, 0.17, 0.6, 0x8d5f4c, 7);
  for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos(k * Math.PI / 2)), s = Math.round(Math.sin(k * Math.PI / 2)), box = (u0: number, u1: number, v0: number, v1: number, w0: number, w1: number, ink: number) => { const X = [u0 * c + w0 * s, u1 * c + w1 * s], Z = [-u0 * s + w0 * c, -u1 * s + w1 * c]; b.span(Math.min(...X), v0, Math.min(...Z), Math.max(...X), v1, Math.max(...Z), ink); };
    for (const u of [-1.9, 1.9]) { box(u - 0.62, u + 0.62, y0 + 0.2, y0 + 1.75, 2.6, 4.75, SIDES_WHITE); box(u - 0.42, u + 0.42, y0 + 0.4, y0 + 1.5, 4.75, 4.79, SIDES_GLASS); box(u - 0.04, u + 0.04, y0 + 0.4, y0 + 1.5, 4.79, 4.82, SIDES_WHITE); box(u - 0.75, u + 0.75, y0 + 1.75, y0 + 1.92, 2.6, 4.95, 0x5b6066); } }
  return b;
}


// ---- The camera ----
const sidesKeys = (K: [number, number][], v: number) => { let i = 0; while (i < K.length - 2 && v > K[i + 1][0]) i++; return mgMix(K[i][1], K[i + 1][1], mgEase(v, K[i][0], K[i + 1][0])); };
// It follows SIDES_LAG m behind the truck along its way and a little outside it. Its height, how far out it is and its lens go by how far round it has gone (degrees from the west, by the south), and
// change slowly: the first round is at the eaves' height, the second lower, and it rises again to leave.
const SIDES_LAG = 19, SIDES_HIGH: [number, number][] = [[14, 13], [95, 8.6], [250, 8.6], [440, 6.8], [510, 6.8], [650, 8], [770, 13]], SIDES_OUT: [number, number][] = [[14, 0], [80, 5.2], [700, 5.2], [825, 0]], SIDES_LENS: [number, number][] = [[14, 50], [80, 55], [700, 55], [790, 50]];
// Its place for each half metre of the truck's way, and its bearing from the house, counted on from lap to lap.
interface SidesEye { x: number; y: number; z: number; round: number; fov: number }
const sidesAt = (d: number): MgPoint => { const [x, z] = SIDES_TRACK.at(d); return [x - SIDES_X, z + SIDES_MID]; };
const sidesEyes = (() => {
  const step = 0.5, n = Math.floor(SIDES_TRACK.long / step), side = (d: number, out: number) => { const [x0, z0] = sidesAt(d - 0.5), [x1, z1] = sidesAt(d + 0.5), [x, z] = sidesAt(d), l = Math.hypot(x1 - x0, z1 - z0); return [x - (z1 - z0) / l * out, z + (x1 - x0) / l * out]; };
  const base: number[] = []; let last = 0, turns = 0; for (let i = 0; i < n; i++) { const [x, z] = sidesAt(i * step), a = Math.atan2(z, -x) * 180 / Math.PI; if (i && a < last - 180) turns++; last = a; base.push(a + 360 * turns); }
  const out = base.map((a, i): SidesEye => { const [x, z] = side(i * step, sidesKeys(SIDES_OUT, a)), b = Math.atan2(z, -x) * 180 / Math.PI; return { x, y: sidesKeys(SIDES_HIGH, a), z, round: b + 360 * Math.round((a - b) / 360), fov: sidesKeys(SIDES_LENS, a) }; });
  return (d: number): SidesEye => { const i = mgClamp(d / step, 0, n - 1.001), a = Math.floor(i), u = i - a, p = out[a], q = out[a + 1]; return { x: mgMix(p.x, q.x, u), y: mgMix(p.y, q.y, u), z: mgMix(p.z, q.z, u), round: mgMix(p.round, q.round, u), fov: mgMix(p.fov, q.fov, u) }; };
})();
const sidesDir = new THREE.Vector3(), sidesTo = new THREE.Vector3();
// Which way it looks at time t before its turning is smoothed: between the house and the truck while it goes round, and along the street before and after.
function sidesFacing(t: number): THREE.Vector3 {
  const d = sidesGone(t), E = sidesEyes(d - SIDES_LAG), [x, z] = sidesAt(d), [ax, az] = sidesAt(d + 24), k = mgEase(E.round, 14, 59) * (1 - mgEase(E.round, 695, 785));
  sidesDir.set(-E.x, 8.2 - E.y, -E.z).normalize(); sidesTo.set(x - E.x, 3 - E.y, z - E.z).normalize(); sidesDir.lerp(sidesTo, 0.56).normalize(); sidesTo.set(ax - E.x, -E.y, az - E.z).normalize(); return sidesDir.lerp(sidesTo, 1 - k).normalize();
}
// Its bearing and tilt at each twentieth of a second, averaged over SIDES_CALM s either way, so that it turns evenly.
const SIDES_CALM = 1.3, SIDES_EACH = 20;
const sidesHeads = (() => {
  const raw: MgPoint[] = [], n = Math.ceil(SIDES_WAY.secs * SIDES_EACH) + 2, W = SIDES_CALM * SIDES_EACH; let yaw = 0;
  for (let i = 0; i < n; i++) { const f = sidesFacing(i / SIDES_EACH), a = Math.atan2(f.x, -f.z); yaw = i ? yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) : a; raw.push([yaw, Math.asin(f.y)]); }
  return raw.map((_, i): MgPoint => { let y = 0, p = 0, w = 0; for (let j = -W; j <= W; j++) { const k = 1 + Math.cos(Math.PI * j / (W + 1)), q = raw[mgClamp(i + j, 0, n - 1)]; y += q[0] * k; p += q[1] * k; w += k; } return [y / w, p / w]; });
})();
// Its place at time t, and what it looks at, in the circus's frame.
function sidesFilm(t: number, aim: THREE.Vector3): SidesEye {
  const E = sidesEyes(sidesGone(t) - SIDES_LAG), i = mgClamp(t * SIDES_EACH, 0, sidesHeads.length - 1.001), a = Math.floor(i), y = mgMix(sidesHeads[a][0], sidesHeads[a + 1][0], i - a), p = mgMix(sidesHeads[a][1], sidesHeads[a + 1][1], i - a), c = Math.cos(p);
  aim.set(E.x + 20 * Math.sin(y) * c, E.y + 20 * Math.sin(p), E.z - 20 * Math.cos(y) * c); return E;
}

// ---- What stands where ----
// The number of the front on side s of the house (0 west, 1 south, 2 east, 3 north), and whether the street in the west and the one in the east are there, when the camera has gone `round` degrees.
// A side changes when the camera is exactly behind it, and keeps its last front when there are no more. The openings change when the camera has them at its back.
const SIDES_SHUTS = 70, SIDES_OPENS = 546;
const sidesForms = (round: number) => ({ fronts: [0, 1, 2, 3].map((s) => Math.min(Math.floor((round - 90 * s + 180) / 360), Math.floor((SIDES_FRONTS.length - 1 - s) / 4)) * 4 + s), west: round < SIDES_SHUTS, east: round >= SIDES_OPENS });
// A street meets the circle at its side, so that the truck runs on to it and off it without a corner. Its middle line passes SIDES_MID m south of the circus's middle. The angle from the street's own
// direction at which a line `v` m from the circus's middle crosses the circle r, and the angles between which the houses stand that a street takes the place of. The angle q from the east street is 90 + q round the circus, and from the west street 270 - q.
const sidesCross = (v: number, r: number) => Math.asin(v / r) * 180 / Math.PI, SIDES_Q0 = sidesCross(SIDES_MID - SIDES_FRONT, SIDES_WALLS), SIDES_Q1 = sidesCross(SIDES_MID + SIDES_FRONT, SIDES_WALLS), SIDES_NEXT = 20;

// ---- The circus ----
// The pale houses of the circus. No other house of the circus is red or ochre or blue than those beside the two openings.
const SIDES_PALE: MgHouse[] = [["plainterrace", "w", 2, 6], ["leadmansard", "p", 2, 6], ["orielhouse", "w", 3, 6], ["lowhouse", "p", 2, 6], ["plainterrace", "p", 3, 6], ["crowstepgable", "w", 2, 6], ["leadmansard", "w", 2, 6], ["lowhouse", "w", 2, 6], ["tallhouse", "p", 3, 6]];
const SIDES_BACK = MG_BACK.map(([type, wall, floors, w]): MgHouse => [type, wall === "o" || wall === "b" ? "u" : wall, floors, w]);
type SidesFlank = NonNullable<NonNullable<Parameters<typeof mgHouse>[6]>["ends"]>;
// The flat roof over the wedge between two houses on the circle r that meet at the angle a, one of them wa degrees wide and the other wb.
const sidesWedge = (b: Batch, r: number, a: number, wa: number, wb: number, d = 9.6) => { const [px, pz] = mgPolar(r + 0.15, a), [n0, w0] = mgPolar(d, a - wa / 2), [n1, w1] = mgPolar(d, a + wb / 2); b.tri(px, 5.9, pz, px + n0, 5.9, pz + w0, px + n1, 5.9, pz + w1, 0x4a4f55); };
// Draws a house on the circle r between the angles a0 and a1, its front to the middle, and roofs the wedge between it and the next one unless that is an opening (`open`). `ends` are what its walls towards a1 and a0 meet.
function sidesStand(s: Batch, b: Batch, [type, wall, floors]: MgHouse, r: number, a0: number, a1: number, o: { ends?: SidesFlank; open?: boolean } = {}) {
  const half = (a1 - a0) / 2 * Math.PI / 180, mid = (a0 + a1) / 2, [x, z] = mgPolar(r * Math.cos(half), mid), [nx, nz] = mgPolar(-1, mid), back = type === "backrow";
  mgHouse(s, [type, wall, floors, 2 * r * Math.sin(half)], x, z, nx, nz, { ends: o.ends ?? ["gap", "gap"] }); if (!o.open) sidesWedge(b, r, a1, a1 - a0, a1 - a0, back ? 9 : 9.6);
}
const sidesArc = (s: Batch, b: Batch, list: MgHouse[], r: number, a0: number, a1: number, n: number) => { for (let i = 0; i < n; i++) sidesStand(s, b, list[i % list.length], r, mgMix(a0, a1, i / n), mgMix(a0, a1, (i + 1) / n)); };
// The shadow that the terraces on the west side throw over the pavement and the road.
const sidesCast = (sh: MgShade, a0: number, a1: number) => { const n = Math.ceil((a1 - a0) / 4); for (let i = 0; i < n; i++) { const [px, pz] = mgPolar(SIDES_WALLS, mgMix(a0, a1, i / n)), [qx, qz] = mgPolar(SIDES_WALLS, mgMix(a0, a1, (i + 1) / n)); if ((qz - pz) * MG_CAST[0] - (qx - px) * MG_CAST[1] < 0) sh.cast([[px, 0, pz], [px, 8, pz], [qx, 8, qz], [qx, 0, qz]]); } };
// Its ground lies in step with the ordinary streets' stones.
const sidesGround = () => new MgGround([SIDES_X, -SIDES_MID]);
// How high the ground is in the circus, with a street in the west (-1) or the east (1) or none (0).
const sidesFloor = (way: number) => (x: number, z: number) => { const r = Math.hypot(x, z); return r < SIDES_ISLE ? CURB_H : r < SIDES_ROAD || x * way > 0 && Math.abs(z - SIDES_MID) < SIDES_KERB ? 0 : CURB_H; };
function sidesGroup(mats: MarvelMats, G: MgGround, walls: Batch, b: Batch, sh: MgShade, lit: number[]): THREE.Group {
  const g = new THREE.Group(), s = sh.build(); g.add(G.build(), walls.build(mgWalls())!, b.build(mats.solid)!); if (s) g.add(s); if (lit.length) mgLit(g, lit); return g;
}
// The two forms of the opening in the west (-1) or the east (1): shut, with a terrace across it, and open, with its street as far as the marvel's own end.
function* sidesOpening(mats: MarvelMats, way: -1 | 1): Generator<void, { shut: THREE.Group; open: THREE.Group }, void> {
  const X = SIDES_WALLS, R = SIDES_ROAD, M = SIDES_MID, a = M - SIDES_FRONT, z = M + SIDES_FRONT, e = M - SIDES_KERB, f = M + SIDES_KERB, J = SIDES_NARROW, turn = (q: number) => 180 - way * 90 + way * q, span = (q0: number, q1: number): [number, number] => way < 0 ? [turn(q1), turn(q0)] : [turn(q0), turn(q1)], Q = span(SIDES_Q0, SIDES_Q1);
  const part = (G: MgGround, kind: "setts" | "flags", r0: number, r1: number, q0: number | ((r: number) => number), q1: number | ((r: number) => number), y: number, dark = 1) => { const at = (q: typeof q0) => typeof q === "number" ? turn(q) : (r: number) => turn(q(r)); G.ring(kind, [0, 0], r0, r1, at(q0), at(q1), y, { round: kind === "flags", shade: dark }); };
  const shut = (() => {
    const G = sidesGround(), s = new Batch(), b = new Batch(), sh = new MgShade(sidesFloor(0)); sidesArc(s, b, way < 0 ? [SIDES_PALE[0], SIDES_PALE[3], SIDES_PALE[6]] : [SIDES_PALE[7], SIDES_PALE[1], SIDES_PALE[5]], X, ...Q, 3); sidesWedge(b, X, Q[0], way < 0 ? SIDES_NEXT : 2 * SIDES_Q0, (SIDES_Q1 - SIDES_Q0) / 3); sidesKerb(b, ...Q); sidesPosts(b, ...Q);
    sidesArc(s, b, SIDES_BACK, X + 15, ...span(-8, 50), 6); sidesArc(s, b, SIDES_BACK.slice(3), X + 29, ...span(-6, 34), 6); if (way < 0) sidesCast(sh, ...Q);
    part(G, "setts", R - 0.5, R, SIDES_Q0, SIDES_Q1, 0, 0.72); part(G, "flags", R, X + 2, SIDES_Q0, SIDES_Q1, CURB_H); return sidesGroup(mats, G, s, b, sh, []);
  })(); yield;
  // (Its ordinary part first, which is drawn in the marvel's frame.)
  const G = sidesGround(), s = new Batch(), b = new Batch(), sh = new MgShade(sidesFloor(way)), lit: number[] = [], [x0, x1] = way < 0 ? [MARVEL_MOUTH, SIDES_X - J] : [SIDES_X + J, SIDES_WAY.length - MARVEL_MOUTH];
  yield* mgRows(G, s, lit, x0, x1, way < 0 ? 11 : 17, way < 0 ? ["street", "party"] : ["party", "street"]); G.batch.transformFrom(0, { ox: -SIDES_X, oz: M, rot: 0 }); s.transformFrom(0, { ox: -SIDES_X, oz: M, rot: 0 }); for (let i = 0; i < lit.length; i += 3) { lit[i] -= SIDES_X; lit[i + 2] += M; }
  const left = (r: number) => sidesCross(e, r), right = (r: number) => sidesCross(f, r), u0 = (v: number) => Math.sqrt(R * R - v * v), rect = (kind: "setts" | "flags", p: number, v0: number, q: number, v1: number, y: number, dark = 1) => G.rect(kind, Math.min(way * p, way * q), v0, Math.max(way * p, way * q), v1, y, { shade: dark });
  rect("setts", 12, e + 0.45, J, f - 0.45, -0.012); for (const v of [e, f - 0.45]) rect("setts", u0(v), v, J, v + 0.45, -0.006, 0.72); rect("flags", X - 0.5, a, J, e, CURB_H - 0.008); rect("flags", 17, f, J, z, CURB_H - 0.008); rect("flags", 14.5, z - 0.2, 21, z + 9, CURB_H - 0.02);
  const bar = (p: number, v0: number, q: number, v1: number) => b.span(Math.min(way * p, way * q), -0.05, Math.min(v0, v1), Math.max(way * p, way * q), CURB_H + 0.012, Math.max(v0, v1), 0xc0baa9);
  for (const [v, k] of [[e, -1], [f, 1]]) { bar(u0(v), v, J, v + k * 0.3); bar(J - 0.3, v, J, v + k * (MG_ROAD - SIDES_KERB + 0.3)); }
  mgRow(s, MG_ROW, way * (X + 9.7), a, way * J, a, 0, 1); mgRow(s, [...MG_ROW].reverse(), way * 20.6, z, way * J, z, 0, -1);
  mgTree(b, sh, way * (X + 10), e - 0.75, 6, 0.62, 0.35, -1); mgLamp(b, sh, lit, way * (X + 19), e - 0.75); mgLamp(b, sh, lit, way * (X + 10), f + 0.75); mgTree(b, sh, way * (X + 19), f + 0.75, 6, 0.62, 0.35, 1);
  for (const [q0, q1] of [[SIDES_Q0, left(R)], [right(R), SIDES_Q1]]) sidesKerb(b, ...span(q0, q1));
  part(G, "setts", R - 0.5, R, SIDES_Q0, left, 0, 0.72); part(G, "setts", R - 0.5, R, left, right, 0); part(G, "setts", R - 0.5, R, right, SIDES_Q1, 0, 0.72); part(G, "flags", R, X + 2, SIDES_Q0, left, CURB_H); part(G, "flags", R, X + 2, right, SIDES_Q1, CURB_H);
  return { shut, open: sidesGroup(mats, G, s, b, sh, lit) };
}
function* sidesPlace(mats: MarvelMats): Generator<void, THREE.Group, void> {
  const X = SIDES_WALLS, I = SIDES_ISLE, R = SIDES_ROAD, G = CURB_H, b = new Batch(), sh = new MgShade(sidesFloor(0)), ring = new Batch(), ground = sidesGround(), lit: number[] = [], Q0 = SIDES_Q0, Q1 = SIDES_Q1, W = SIDES_NEXT;
  // The angles of the circus's two fixed parts, in the south and in the north. Beside each opening stands a taller house on either hand, the same through both its forms: ochre and blue where the truck goes out, two red ones where it comes in.
  const arcs: [number, number][] = [[90 + Q1, 270 - Q1], [270 - Q0, 450 + Q0]], ends = (hi: SidesFlank[0], lo: SidesFlank[0]): { ends: SidesFlank } => ({ ends: [hi, lo] });
  sidesStand(ring, b, ["cornerterrace", "o", 3, 9], X, 90 - Q0, 90 + Q0, { ...ends("street", "gap"), open: true }); sidesStand(ring, b, ["cornerterrace", "b", 3, 8], X, 90 + Q1, 90 + Q1 + W, ends("gap", "street"));
  sidesStand(ring, b, ["cornerterrace", "r", 3, 9], X, 270 - Q0, 270 + Q0, ends("gap", "street")); sidesStand(ring, b, ["cornerterrace", "r", 3, 8], X, 270 - Q1 - W, 270 - Q1, { ...ends("street", "gap"), open: true }); yield;
  sidesArc(ring, b, SIDES_PALE, X, 90 + Q1 + W, 270 - Q1 - W, 3); sidesArc(ring, b, SIDES_PALE.slice(2), X, 270 + Q0, 450 - Q0, 11); yield; sidesArc(ring, b, SIDES_BACK, X + 15, 140, 220, 8); sidesArc(ring, b, SIDES_BACK, X + 15, 278, 442, 16); yield; sidesArc(ring, b, SIDES_BACK.slice(4), X + 29, 124, 236, 15); sidesArc(ring, b, SIDES_BACK.slice(2), X + 29, 276, 444, 22); yield;
  ground.ring("setts", [0, 0], I + 0.5, R - 0.5, 0, 360, 0); ground.ring("setts", [0, 0], I - 0.2, I + 0.5, 0, 360, 0, { shade: 0.72 });
  for (const [a0, a1] of arcs) { ground.ring("setts", [0, 0], R - 0.5, R, a0, a1, 0, { shade: 0.72 }); ground.ring("flags", [0, 0], R, X + 2, a0, a1, G, { round: true }); sidesKerb(b, a0, a1); sidesPosts(b, a0, a1); }
  for (const a of [150, 170, 190, 210, 292, 314, 338, 2, 26, 50, 74]) mgLamp(b, sh, lit, ...mgPolar(R + 0.8, a)); sidesCast(sh, 180, 270 - Q1); sidesCast(sh, 270 - Q0, 360);
  for (let i = 0; i < 24; i++) { const [x0, z0] = mgPolar(X + 1.5, i * 15), [x1, z1] = mgPolar(X + 1.5, i * 15 + 15), [x2, z2] = mgPolar(130, i * 15 + 15), [x3, z3] = mgPolar(130, i * 15); b.tri(x0, -0.06, z0, x1, -0.06, z1, x2, -0.06, z2, 0x6f695c); b.tri(x0, -0.06, z0, x2, -0.06, z2, x3, -0.06, z3, 0x6f695c); }
  // The green: a kerb, grass, paving under the house, a path to a gate in the middle of each side, a ring of railings, a lamp at each corner of the house and clipped trees in tubs.
  const rail = 9.7, P = 5.5, gate = Math.asin(1.3 / rail) * 180 / Math.PI; b.cyl(0, G / 2, 0, I, G, 0xc0baa9, 72); b.cyl(0, G / 2 + 0.01, 0, I - 0.35, G, 0x66724f, 72); b.span(-P, 0, -P, P, G + 0.024, P, 0xa9a392);
  for (const a of [0, 90, 180, 270]) {
    const [ux, uz] = mgPolar(1, a), [vx, vz] = mgPolar(1, a + 90), c = (P + I - 0.2) / 2, l = I - 0.2 - P; b.box(ux * c, G / 2 + 0.015, uz * c, Math.abs(ux) * l + Math.abs(vx) * 2.2, G, Math.abs(uz) * l + Math.abs(vz) * 2.2, 0xb7b1a0);
    for (const k of [-1, 1]) { const [x, z] = mgPolar(rail, a + k * gate); b.box(x, G + 0.6, z, 0.36, 1.2, 0.36, 0xc4beae, -a * Math.PI / 180); b.box(x, G + 1.26, z, 0.48, 0.12, 0.48, SIDES_WHITE, -a * Math.PI / 180); }
    const n = 14; for (let i = 0; i < n; i++) { const a0 = a + mgMix(gate, 90 - gate, i / n), a1 = a + mgMix(gate, 90 - gate, (i + 1) / n), [x, z] = mgPolar(rail, (a0 + a1) / 2), w = 2 * rail * Math.sin((a1 - a0) / 2 * Math.PI / 180) + 0.02, rot = -(a0 + a1) / 2 * Math.PI / 180; b.box(x, G + 0.1, z, w, 0.2, 0.2, 0xb4ae9f, rot); b.box(x, G + 0.89, z, w, 0.07, 0.07, SIDES_IRON, rot); b.box(x, G + 0.6, z, 0.06, 0.8, 0.06, SIDES_IRON, rot); }
  }
  for (const a of [45, 135, 225, 315]) mgLamp(b, sh, lit, ...mgPolar(9.15, a)); for (const a of [22, 68, 112, 158, 202, 292, 338]) { const [x, z] = mgPolar(8.4, a); b.cyl(x, G + 0.3, z, 0.42, 0.6, 0xb4ae9f, 10); b.cyl(x, G + 0.95, z, 0.06, 0.8, 0x4a3a2c, 6); b.ico(x, G + 1.65, z, 0.62, 0x3d4f38); }
  // What the camera comes back to, at the corner between west and south: a man on a bench and a scarlet letter box.
  const man = new SidesFront(0, true), at = 1.15; man.box(-7, -4.9, 0.42, 0.5, at - 0.3, at + 0.25, 0x7c5f3e); man.box(-7, -4.9, 0.62, 0.95, at - 0.34, at - 0.28, 0x7c5f3e); for (const x of [-6.8, -5.1]) man.box(x - 0.05, x + 0.05, 0, 0.95, at - 0.3, at + 0.2, SIDES_IRON); sidesSitter(man, -5.9, 0.5, at - 0.05, 0x1c1e24, 0x131417); man.b.transformFrom(0, { ox: 0, oz: 0, rot: Math.PI / 2 }); b.stamp(man.b.take(), 0, 0, -1, 0);
  b.cyl(-4.2, G + 0.8, 6.3, 0.36, 1.6, 0xb23a2c, 14); b.cyl(-4.2, G + 1.66, 6.3, 0.44, 0.14, 0xb23a2c, 14); b.cyl(-4.2, G + 0.1, 6.3, 0.42, 0.2, SIDES_IRON, 14);
  const E = SIDES_EAVE; sh.cast(sidesHull([[SIDES_HALF, 0], [SIDES_HALF + 0.5, E], [1.7, E + 3.4]].flatMap(([r, h]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * r + MG_CAST[0] * h, j * r + MG_CAST[1] * h]))).map(([x, z]) => [x, 0, z]));
  return sidesGroup(mats, ground, ring, b, sh, lit);
}
// A kerb round the outer edge of the road, from a0 to a1.
function sidesKerb(b: Batch, a0: number, a1: number) {
  const n = Math.ceil((a1 - a0) / 3), G = CURB_H + 0.012, c = 0xc0baa9;
  for (let i = 0; i < n; i++) { const p = mgMix(a0, a1, i / n), q = mgMix(a0, a1, (i + 1) / n), [ax, az] = mgPolar(SIDES_ROAD, p), [bx, bz] = mgPolar(SIDES_ROAD, q), [cx, cz] = mgPolar(SIDES_ROAD + 0.3, q), [dx, dz] = mgPolar(SIDES_ROAD + 0.3, p), I: [number, number, number] = [-ax, 0, -az]; b.tri(ax, G, az, bx, G, bz, cx, G, cz, c); b.tri(ax, G, az, cx, G, cz, dx, G, dz, c); b.tri(ax, 0, az, bx, 0, bz, bx, G, bz, c, I); b.tri(ax, 0, az, bx, G, bz, ax, G, az, c, I); }
}
const sidesPosts = (b: Batch, a0: number, a1: number) => { const n = Math.round((a1 - a0) / 7.2); for (let i = 0; i < n; i++) { const [x, z] = mgPolar(SIDES_ROAD + 0.62, mgMix(a0, a1, (i + 0.5) / n)); b.cyl(x, CURB_H + 0.45, z, 0.1, 0.9, SIDES_IRON, 6); b.ico(x, CURB_H + 0.95, z, 0.14, SIDES_IRON); } };
// The outline of points on the ground, and the shadow it makes.
function sidesHull(P: number[][]): number[][] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (L: number[][]) => { const H: number[][] = []; for (const p of L) { while (H.length > 1 && (H[H.length - 1][0] - H[H.length - 2][0]) * (p[1] - H[H.length - 2][1]) - (H[H.length - 1][1] - H[H.length - 2][1]) * (p[0] - H[H.length - 2][0]) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}

// ---- The show ----
const SIDES_WALKERS: [MgLook, a: number, b: number, from: number, pace: number][] = [["black", 440, 270, 6, 1.2], ["wine", 270, 440, 14, 1.1], ["grey", 205, 150, 1, 0.45], ["rose", 285, 440, 2, 0.6], ["tan", 150, 210, 3, 0.4]];

export const marvelSides: MarvelMaker = function* (mats) {
  const root = new THREE.Group(), place = new THREE.Group(), walk = (a: number, b: number) => Array.from({ length: 19 }, (_, i) => mgPolar(SIDES_WALLS - 1.5, mgMix(a, b, i / 18))); place.position.set(SIDES_X, 0, -SIDES_MID); root.add(place);
  place.add(yield* sidesPlace(mats)); yield; const west = yield* sidesOpening(mats, -1); yield; const east = yield* sidesOpening(mats, 1); place.add(west.shut, west.open, east.shut, east.open); yield;
  // (Each front is built once for its own side: front m stands on side m % 4 and nowhere else.)
  place.add(sidesBody().build(mgWalls())!); const fronts: THREE.Mesh[] = []; for (const [m, draw] of SIDES_FRONTS.entries()) { const g = draw().b.build(mgWalls())!; g.rotation.y = Math.PI / 2 + (m % 4) * Math.PI / 2; place.add(g); fronts.push(g); yield; }
  const folk = new MgFolk(mats.solid, SIDES_WALKERS.map(([look, a, b, from, pace]) => ({ look, way: walk(a, b), from, pace })), [], sidesFloor(0)), aim = new THREE.Vector3(); place.add(folk.root);
  const p = SIDES_WAY.pose(0, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, rolled: 0, speed: 0 }), formsAt = (t: number) => sidesForms(sidesFilm(t, aim).round);
  return {
    way: SIDES_WAY, root,
    frame(t, _truck, _eye, sky) { const F = formsAt(t); fronts.forEach((g, m) => { g.visible = F.fronts.includes(m); }); west.open.visible = F.west; west.shut.visible = !F.west; east.open.visible = F.east; east.shut.visible = !F.east; folk.frame(Math.max(0, t)); mgSky(sky); },
    town(t) { const F = formsAt(t); return { shown: F.west || F.east, past: F.east }; },
    camera(t, look) {
      const E = sidesFilm(t, look.aim); look.eye.set(E.x + SIDES_X, E.y, E.z - SIDES_MID); look.aim.x += SIDES_X; look.aim.z -= SIDES_MID; look.fov = E.fov;
      return mgEase(t, 0.3, 5) * (1 - mgEase(t, SIDES_WAY.secs - 5, SIDES_WAY.secs - 0.3));
    },
    dispose() { mgDispose(root); },
  };
};
