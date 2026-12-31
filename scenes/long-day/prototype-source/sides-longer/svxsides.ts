// The house with too many sides (tools/view.ts): a square house stands still on a round green in a circus of pale terraces, and a truck goes round and round it. Each time the camera comes back to a
// corner, with its lamp, its letter box and its man on a bench, another house stands on it. The circus keeps pace: the street the truck came in by is a terrace the next time it is seen, and
// after two rounds there is a street beside the ochre house, where there was a terrace twice before.
//   make view VIDEO=1 VIEW='svxsides secs=31; svxsides cam=above t=12'
//
// Nothing moves but the truck and the people. Each side of the house and each of the circus's two openings has a few forms, and which one stands is a pure function of how far round the
// camera has gone (svxsForms). A form changes only while nothing of it is in the picture, which the subject checks over the whole take as it is built (svxsCheck).
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { shade } from "../../src/colour.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { num } from "./subject.ts";
import { SVGR_CAST, SVGR_SHADE, SVGR_SKY, SvgrShade, svgrLamp, svgrLight, svgrMaterials, svgrPaved, svgrPaving, svgrSkyDome, svgrTree } from "./svground.ts";
import type { SvpaHouse } from "./svpara.ts";
import type { Building } from "../../src/streetbuild.ts";
import { svpaHouse } from "./svpara.ts";
import { svpeMan, svpeWoman } from "./svpeople.ts";
import { SVX_BACK, SVX_LIST, svxClamp, svxCount, svxEase, svxFolk, svxMix, svxRow, svxTris, svxTruck, svxWay } from "./svxkit.ts";

const SVXS_H = 4.8, SVXS_EAVE = 7.6;   // m: half the house's width, and the height of its walls over the pavement
// The circus, in m from its middle: the radius of the green, of the truck's way, of the road's outer edge, and of the fronts of the houses.
const SVXS_ISLE = 10.4, SVXS_R = 14, SVXS_ROAD = 21, SVXS_X = 24.5;
// A street meets the circle at its side, so that the truck runs on to it and off it without a corner. Its middle line passes SVXS_MID m from the circus's middle; it has a roadway of twice SVXS_HALF, and SVXS_WALL is from its middle line to the fronts.
const SVXS_MID = 11.8, SVXS_HALF = 4.8, SVXS_WALL = 7.2, SVXS_END = 150;
const SVXS_WHITE = 0xe0d9c8, SVXS_GLASS = 0x39434a, SVXS_IRON = 0x2b3034, SVXS_STONE = 0xb4ae9f;

// ---- The fronts ----
// Each is drawn as the side of the house that faces -z: x along it, y up from the pavement and `out` from the wall.
class SvxsFront {
  b = new Batch(); wall: number;
  constructor(wall: number, bare = false) { this.wall = wall; if (bare) return; this.box(-SVXS_H, SVXS_H, 0, SVXS_EAVE, -0.3, 0, wall); this.box(-SVXS_H, SVXS_H, 0, 0.5, 0, 0.07, shade(wall, 0.7)); }
  box(x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, c: number) { this.b.span(x0, CURB_H + y0, -SVXS_H - o1, x1, CURB_H + y1, -SVXS_H - o0, c); }
  // A sash window with its foot at y, in a pale case with a sill and a lintel.
  win(x: number, y: number, w: number, h: number, o = 0, frame = SVXS_WHITE) {
    this.box(x - w / 2 - 0.14, x + w / 2 + 0.14, y - 0.05, y + h + 0.14, o, o + 0.05, frame); this.box(x - w / 2, x + w / 2, y, y + h, o + 0.05, o + 0.07, SVXS_GLASS); this.box(x - w / 2, x + w / 2, y + h * 0.72, y + h, o + 0.07, o + 0.08, 0xb9ae97);
    this.box(x - 0.04, x + 0.04, y, y + h, o + 0.07, o + 0.11, frame); this.box(x - w / 2, x + w / 2, y + h / 2 - 0.04, y + h / 2 + 0.04, o + 0.07, o + 0.12, frame);
    this.box(x - w / 2 - 0.22, x + w / 2 + 0.22, y - 0.17, y - 0.02, o, o + 0.18, frame); this.box(x - w / 2 - 0.22, x + w / 2 + 0.22, y + h + 0.12, y + h + 0.32, o, o + 0.16, frame);
  }
  door(x: number, y: number, w: number, h: number, c: number, o = 0) {
    this.box(x - w / 2 - 0.18, x + w / 2 + 0.18, y, y + h + 0.2, o, o + 0.1, SVXS_WHITE); this.box(x - w / 2, x + w / 2, y, y + h, o + 0.1, o + 0.13, c);
    for (const k of [-1, 1]) for (const [u, v] of [[0.1, 0.42], [0.5, 0.92]]) this.box(x + k * w / 4 - w * 0.17, x + k * w / 4 + w * 0.17, y + h * u, y + h * v, o + 0.13, o + 0.17, shade(c, 1.5)); this.box(x + w * 0.05, x + w * 0.13, y + 1, y + 1.1, o + 0.13, o + 0.24, 0xb59a68);
  }
  steps(x: number, w: number, n: number, rise: number, tread: number) { for (let i = 0; i < n; i++) this.box(x - w / 2 - (n - i - 1) * 0.12, x + w / 2 + (n - i - 1) * 0.12, i * rise, (i + 1) * rise, 0, (n - i) * tread, shade(SVXS_STONE, 1 + 0.05 * (i % 2))); }
  belt(y: number, c = SVXS_WHITE) { this.box(-SVXS_H, SVXS_H, y, y + 0.2, 0, 0.1, c); }
}
// Someone in a dark coat and a bowler who sits, facing out from the wall, with the seat at height y.
function svxsSitter(f: SvxsFront, x: number, y: number, o: number, coat: number, hat: number) {
  const s = 1.15, b = (x0: number, x1: number, y0: number, y1: number, o0: number, o1: number, c: number) => f.box(x + x0 * s, x + x1 * s, y + y0 * s, y + y1 * s, o + o0 * s, o + o1 * s, c);
  b(-0.24, 0.24, 0, 0.62, -0.15, 0.13, coat); b(-0.33, -0.22, 0.12, 0.58, -0.1, 0.1, coat); b(0.22, 0.33, 0.12, 0.58, -0.1, 0.1, coat); for (const k of [-0.12, 0.12]) { b(k - 0.09, k + 0.09, 0, 0.17, 0.1, 0.5, 0x2b2c31); b(k - 0.08, k + 0.08, -0.45, 0.1, 0.38, 0.53, 0x2b2c31); b(k - 0.08, k + 0.08, -0.47, -0.38, 0.38, 0.66, 0x141416); }
  b(-0.07, 0.07, 0.6, 0.66, -0.07, 0.07, 0xe0d9c8); b(-0.11, 0.11, 0.65, 0.88, -0.12, 0.12, 0xe0ac86); b(-0.2, 0.2, 0.86, 0.9, -0.21, 0.21, hat); b(-0.13, 0.13, 0.9, 1.06, -0.14, 0.14, hat);
}
const SVXS_FRONTS: (() => SvxsFront)[] = [
  // 0: putty, a great door with columns and steps, which faces the road that comes in.
  () => {
    const f = new SvxsFront(0xcfc4ac); f.steps(0, 3.4, 4, 0.19, 0.42); f.belt(3.9); f.door(0, 0.76, 1.7, 2.55, 0x26362f); for (const k of [-1, 1]) { for (const o of [0.75]) { f.b.cyl(k * 1.4, CURB_H + 2.05, -SVXS_H - o, 0.2, 2.7, SVXS_WHITE, 10); f.box(k * 1.4 - 0.28, k * 1.4 + 0.28, 0.6, 0.8, o - 0.28, o + 0.28, SVXS_WHITE); } f.win(k * 3.2, 1.05, 1.2, 2); f.win(k * 3.2, 4.65, 1.2, 1.95); }
    f.box(-1.85, 1.85, 3.4, 3.8, 0, 1.1, SVXS_WHITE); f.b.prism(0, CURB_H + 4.15, -SVXS_H - 0.55, 3.9, 0.7, 1.2, SVXS_WHITE); f.win(0, 4.95, 1.3, 1.65); return f;
  },
  // 1: a shop with a striped blind out over boxes of fruit.
  () => {
    const f = new SvxsFront(0xe0d9c8), g = 0x26362f; f.box(-4.5, 4.5, 0.05, 3.7, 0, 0.12, g); for (const x of [-2.75, 2.75]) { f.box(x - 1.4, x + 1.4, 0.75, 2.8, 0.12, 0.15, 0x4a4238); f.box(x - 0.04, x + 0.04, 0.75, 2.8, 0.15, 0.2, g); for (let i = 0; i < 5; i++) f.box(x - 1.2 + i * 0.52, x - 0.85 + i * 0.52, 0.85, 1.2 + 0.25 * (i % 3), 0.15, 0.18, [0xb59a68, 0x8d4a3c, 0xcfc4ac][i % 3]); }
    f.door(0, 0.1, 1.3, 2.5, 0x5a2a28, 0.05); f.box(-4.5, 4.5, 3.25, 3.9, 0.12, 0.22, g); for (let i = -7; i <= 7; i++) f.box(i * 0.52 - 0.16, i * 0.52 + 0.16, 3.45, 3.7, 0.22, 0.25, i % 4 ? 0xcfb67c : g);
    for (let i = 0; i < 12; i++) { const x = -4.4 + i * 8.8 / 12, c = i % 2 ? 0xe8e2d4 : 0x8a3b30; f.b.boxR(x + 0.366, CURB_H + 3, -SVXS_H - 0.85, 0.733, 0.06, 1.5, c, -0.42, 0, 0); f.box(x, x + 0.733, 2.42, 2.7, 1.5, 1.55, c); }
    for (const x of [-2.75, 2.75]) for (let i = 0; i < 3; i++) { f.box(x - 1.3 + i * 0.9, x - 0.5 + i * 0.9, 0, 0.6, 0.4, 1.1, 0x8a7055); f.box(x - 1.24 + i * 0.9, x - 0.56 + i * 0.9, 0.6, 0.72, 0.46, 1.04, [0x8d3f30, 0xb58a3c, 0x6d7a45][i]); }
    for (const x of [-3.2, 0, 3.2]) f.win(x, 4.65, 1.2, 1.95); return f;
  },
  // 2: red brick, three windows across, and an empty bench by the door.
  () => {
    const f = new SvxsFront(0x93503f); f.belt(3.75); f.steps(-3, 1.7, 2, 0.2, 0.36); f.door(-3, 0.4, 1.2, 2.5, 0x24324a); f.box(-3.95, -2.05, 3.1, 3.3, 0, 0.7, SVXS_WHITE); for (const x of [0.1, 3]) f.win(x, 1.05, 1.35, 2); for (const x of [-3, 0, 3]) f.win(x, 4.65, 1.25, 1.95);
    f.box(0.2, 2.8, 0.42, 0.5, 0.35, 0.85, 0x7c5f3e); f.box(0.2, 2.8, 0.65, 0.95, 0.3, 0.36, 0x7c5f3e); for (const x of [0.4, 2.6]) f.box(x - 0.05, x + 0.05, 0, 0.95, 0.35, 0.8, SVXS_IRON); return f;
  },
  // 3: slate grey, two bays through both storeys.
  () => {
    const f = new SvxsFront(0x7f8a94); f.steps(0, 1.5, 2, 0.2, 0.36); f.door(0, 0.4, 1.15, 2.6, 0x5a2a28); f.win(0, 4.65, 1, 1.95);
    for (const x of [-2.9, 2.9]) { f.box(x - 1.35, x + 1.35, 0, 7, 0, 1, shade(f.wall, 1.12)); f.box(x - 1.45, x + 1.45, 7, 7.2, 0, 1.12, SVXS_WHITE); f.box(x - 1.42, x + 1.42, 3.65, 3.9, 0, 1.08, SVXS_WHITE); for (const y of [1, 4.55]) { for (const k of [-0.62, 0.62]) f.win(x + k, y, 0.85, 2.05, 1); for (const k of [-1, 1]) { const at = x + k * 1.35; f.box(Math.min(at, at + k * 0.06), Math.max(at, at + k * 0.06), y - 0.1, y + 2.15, 0.15, 0.88, SVXS_WHITE); f.box(Math.min(at, at + k * 0.08), Math.max(at, at + k * 0.08), y, y + 2.05, 0.25, 0.78, SVXS_GLASS); } } }
    return f;
  },
  // 4: ochre, a stair up the outside to a door on the first floor, with a cat on the top step.
  () => {
    const f = new SvxsFront(0xb99550), n = 17, x0 = 4.3, x1 = -1.6, top = 3.55; for (let i = 0; i < n; i++) { const a = svxMix(x0, x1, i / n), c = svxMix(x0, x1, (i + 1) / n); f.box(c, a, 0, top * (i + 1) / n, 0, 1.25, shade(SVXS_STONE, i % 2 ? 0.94 : 1.06)); if (i % 2 === 0) f.box((a + c) / 2 - 0.03, (a + c) / 2 + 0.03, top * (i + 1) / n, top * (i + 1) / n + 0.95, 1.16, 1.22, SVXS_IRON); }
    f.box(-4.1, x1, top - 0.35, top, 0, 1.25, SVXS_STONE); for (const x of [-4, -1.8]) f.box(x - 0.14, x + 0.14, 0, top - 0.3, 0.95, 1.23, SVXS_STONE); const l = Math.hypot(x0 - x1, top); f.b.boxR((x0 + x1) / 2, CURB_H + top / 2 + 1.05, -SVXS_H - 1.19, l, 0.09, 0.09, SVXS_IRON, 0, 0, Math.atan2(top, x1 - x0) + Math.PI);
    f.box(-4.1, x1, top + 0.95, top + 1.04, 1.15, 1.23, SVXS_IRON); f.box(-4.1, -4.02, top + 0.95, top + 1.04, 0, 1.2, SVXS_IRON); for (let i = 0; i <= 6; i++) f.box(-4.07 + i * 0.4, -4.01 + i * 0.4, top, top + 0.95, 1.16, 1.22, SVXS_IRON);
    f.door(-2.9, top, 1.2, 2.4, 0x26362f); f.win(0.6, 4.65, 1.2, 1.95); f.win(3.2, 4.65, 1.2, 1.95); f.door(-2.9, 0.05, 1.1, 2.3, 0x4a3a30);
    f.box(-1.9, -1.72, top, top + 0.36, 0.5, 0.95, 0x1b1c20); f.box(-1.92, -1.7, top + 0.3, top + 0.55, 0.82, 1.06, 0x1b1c20); return f;
  },
  // 5: umber, a coach house's great doors under an arch and a hoist over them.
  () => {
    const f = new SvxsFront(0x63504a), y = 2.5; f.box(-1.9, 1.9, 0, y, 0, 0.1, SVXS_WHITE); f.box(-1.6, 1.6, 0, y, 0.1, 0.14, 0x3f5a50); for (let i = 0; i < 9; i++) { const a = Math.PI * (i + 0.5) / 9; f.b.boxR(Math.cos(a) * 1.75, CURB_H + y + Math.sin(a) * 1.35, -SVXS_H - 0.09, 0.4, 0.62, 0.2, SVXS_WHITE, 0, 0, a - Math.PI / 2); }
    for (let i = 0; i < 8; i++) { const p = -1.6 + i * 0.4, q = p + 0.4, h = 1.35 * Math.sqrt(1 - Math.min(Math.abs(p), Math.abs(q)) ** 2 / 3.1); f.box(p, q, y, y + h - 0.18, 0.02, 0.06, 0x3f5a50); } f.box(-0.04, 0.04, 0, y + 1, 0.14, 0.18, 0x22302b); for (const k of [-1, 1]) for (const u of [0.5, 1.9]) f.box(k * 1.5 - (k > 0 ? 1 : 0), k * 1.5 + (k > 0 ? 0 : 1), u, u + 0.12, 0.14, 0.18, SVXS_IRON);
    f.door(0, 4.35, 1.4, 2, 0x3f5a50); f.box(-0.12, 0.12, 6.75, 7, 0, 1.5, 0x7c5f3e); f.box(-0.03, 0.03, 5.2, 6.8, 1.3, 1.36, SVXS_IRON); f.box(-0.35, 0.35, 4.6, 5.25, 1, 1.65, 0x8a7055); for (const k of [-1, 1]) { f.win(k * 3.4, 1.1, 1.05, 1.9); f.win(k * 3.4, 4.65, 1.05, 1.95); } return f;
  },
  // 6: white, a long balcony and tall windows with shutters.
  () => {
    const f = new SvxsFront(0xd6d2c6), c = 0x5a6b74; f.steps(3, 1.6, 2, 0.2, 0.36); f.door(3, 0.4, 1.2, 2.5, 0x5a2a28); for (const x of [-3, 0]) f.win(x, 1.05, 1.3, 2); f.box(-4.4, 4.4, 3.6, 3.8, 0, 1.1, SVXS_STONE); f.box(-4.4, 4.4, 4.7, 4.79, 1.02, 1.1, SVXS_IRON);
    for (let i = 0; i <= 22; i++) f.box(-4.4 + i * 0.4 - 0.03, -4.4 + i * 0.4 + 0.03, 3.8, 4.7, 1.03, 1.09, SVXS_IRON); for (const x of [-3, 0, 3]) { f.win(x, 3.95, 1.1, 2.6); for (const k of [-1, 1]) f.box(x + k * 0.98 - 0.3, x + k * 0.98 + 0.3, 3.95, 6.6, 0, 0.09, c); } for (const x of [-4, -1.5, 1.5, 4]) f.box(x - 0.12, x + 0.12, 3.1, 3.6, 0, 0.8, SVXS_STONE); return f;
  },
  // 7: brick under creeper, which leaves only the windows and the door.
  () => {
    const f = new SvxsFront(0x7d6a58); f.door(0, 0.3, 1.2, 2.5, 0x5a2a28); f.steps(0, 1.7, 1, 0.3, 0.5); const W: [number, number, number, number][] = [[-3, 1.05, 1.3, 2], [3, 1.05, 1.3, 2], [-3, 4.65, 1.3, 1.95], [0, 4.65, 1.3, 1.95], [3, 4.65, 1.3, 1.95]]; for (const [x, y, w, h] of W) f.win(x, y, w, h, 0.1);
    for (let i = 0; i < 210; i++) { const x = -4.6 + 9.2 * ((i * 0.618034) % 1), y = 0.2 + 7.1 * ((i * 0.41421 + 0.13) % 1), r = 0.42 + 0.2 * ((i * 0.27) % 1); if ([...W, [0, 0.3, 1.2, 2.5]].some(([p, q, w, h]) => Math.abs(x - p) < w / 2 + r * 0.75 && y > q - r * 0.8 && y < q + h + r * 0.6)) continue; f.b.boxR(x, CURB_H + y, -SVXS_H - 0.06, r * 1.3, r * 1.3, 0.22, [0x4f5d48, 0x5d6a50, 0x45533f][i % 3], 0, 0, i); }
    return f;
  },
  // 8: pale stone, with a clock as high as a storey and a half over a small door.
  () => {
    const f = new SvxsFront(0xbdb7a8), y = 4.5, z = -SVXS_H; for (const [r, o, c] of [[2.75, 0.1, 0x22242a], [2.45, 0.18, 0xf0eadb]] as const) f.b.cyl(0, CURB_H + y, z - o, r, 0.2, c, 32, Math.PI / 2);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; f.b.boxR(Math.sin(a) * 2.05, CURB_H + y + Math.cos(a) * 2.05, z - 0.3, 0.16, i % 3 ? 0.36 : 0.62, 0.06, 0x22242a, 0, 0, -a); } for (const [a, l, w] of [[0.9, 1.25, 0.24], [-0.7, 1.85, 0.16]]) f.b.boxR(Math.sin(a) * l * 0.42, CURB_H + y + Math.cos(a) * l * 0.42, z - 0.36, w, l, 0.06, 0x22242a, 0, 0, -a); f.b.cyl(0, CURB_H + y, z - 0.38, 0.2, 0.1, 0xb59a68, 12, Math.PI / 2);
    f.door(0, 0.1, 0.95, 1.4, 0x5a2a28); for (const k of [-1, 1]) { f.win(k * 3.75, 1.05, 0.8, 1.9); f.win(k * 3.75, 4.75, 0.8, 1.8); } return f;
  },
  // 9: a theatre in plum, with white columns, a canopy with lamps and two posters.
  () => {
    const f = new SvxsFront(0x4d2f42); for (let i = 0; i < 4; i++) { const x = -3.9 + i * 2.6; f.b.cyl(x, CURB_H + 5.35, -SVXS_H - 0.4, 0.27, 3.6, SVXS_WHITE, 10); f.box(x - 0.4, x + 0.4, 3.35, 3.6, 0, 0.8, SVXS_WHITE); f.box(x - 0.4, x + 0.4, 7.1, 7.4, 0, 0.8, SVXS_WHITE); if (i < 3) f.win(x + 1.3, 4.2, 1.2, 2.3); }
    f.box(-4.5, 4.5, 2.95, 3.4, 0, 1.6, 0xb58a3c); f.box(-4.3, 4.3, 3.03, 3.32, 1.6, 1.64, 0xf0eadb); f.b.aux.set(0, 0, -2); for (let i = 0; i < 13; i++) f.box(-4.3 + i * 0.7, -4.1 + i * 0.7, 2.8, 2.95, 1.35, 1.55, 0xffe6b0); f.b.aux.set(0, 0, -1);
    for (const x of [-1.5, 0, 1.5]) f.door(x, 0.1, 1.15, 2.4, 0x8d6a2c); for (const x of [-3.5, 3.5]) { f.box(x - 0.75, x + 0.75, 0.6, 2.7, 0, 0.1, SVXS_WHITE); f.box(x - 0.62, x + 0.62, 0.72, 2.58, 0.1, 0.12, x < 0 ? 0x8a3b30 : 0x26362f); f.box(x - 0.3, x + 0.3, 1.3, 2.1, 0.12, 0.14, 0xe0ac86); } return f;
  },
  // 10: whitewash with twelve doors and no window, the upper ones over nothing.
  () => { const f = new SvxsFront(0xe4dfd2), c = [0x8a3b30, 0x26362f, 0x24324a, 0xb58a3c, 0x5a2a28, 0x5a6b74, 0x3f5a50, 0x63504a]; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) f.door(-3.5 + i * 2.33, 0.12 + j * 2.5, 1.15, 2, c[(i * 3 + j * 5) % 8]); return f; },
];
// The rest of the house, which is the same from all four sides: its corner stones, cornice and roof.
function svxsBody(): Batch {
  const b = new Batch(), H = SVXS_H, E = CURB_H + SVXS_EAVE, slate = 0x4b5057;
  b.box(0, CURB_H + SVXS_EAVE / 2, 0, 2 * H - 0.6, SVXS_EAVE, 2 * H - 0.6, 0x3a3432);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 14; i++) { const w = i % 2 ? 0.95 : 0.65, d = i % 2 ? 0.65 : 0.95, h = SVXS_EAVE / 14; b.box(x * (H + 0.06 - w / 2), CURB_H + h * (i + 0.5), z * (H + 0.06 - d / 2), w, h - 0.03, d, shade(SVXS_WHITE, i % 2 ? 0.97 : 0.9)); }
  b.box(0, E - 0.16, 0, 2 * H + 0.4, 0.32, 2 * H + 0.4, shade(SVXS_WHITE, 0.9)); b.box(0, E + 0.16, 0, 2 * H + 1.1, 0.34, 2 * H + 1.1, SVXS_WHITE);
  const n = 6, y0 = E + 0.33, r0 = H + 0.35, r1 = 1.7, up = 3; for (let i = 0; i < n; i++) { const a = svxMix(r0, r1, i / n), c = svxMix(r0, r1, (i + 1) / n), u = y0 + up * i / n, v = y0 + up * (i + 1) / n; for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const at = (r: number, k: number, y: number): [number, number, number] => [sx * r + (sz ? k * r : 0), y, sz * r + (sx ? k * r : 0)], N: [number, number, number] = [sx * up, r0 - r1, sz * up], P = [at(a, -1, u), at(a, 1, u), at(c, 1, v), at(c, -1, v)], col = shade(slate, i % 2 ? 0.93 : 1.07); b.tri(...P[0], ...P[1], ...P[2], col, N); b.tri(...P[0], ...P[2], ...P[3], col, N); } }
  b.box(0, y0 + up + 0.05, 0, 2 * r1 + 0.2, 0.2, 2 * r1 + 0.2, 0x5b6066); b.box(0, y0 + up + 0.75, 0, 1.5, 1.4, 1.5, 0x86695a); b.box(0, y0 + up + 1.45, 0, 1.75, 0.18, 1.75, SVXS_WHITE); for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) b.cyl(x, y0 + up + 1.8, z, 0.17, 0.6, 0x8d5f4c, 7);
  for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos(k * Math.PI / 2)), s = Math.round(Math.sin(k * Math.PI / 2)), box = (u0: number, u1: number, v0: number, v1: number, w0: number, w1: number, ink: number) => { const X = [u0 * c + w0 * s, u1 * c + w1 * s], Z = [-u0 * s + w0 * c, -u1 * s + w1 * c]; b.span(Math.min(...X), v0, Math.min(...Z), Math.max(...X), v1, Math.max(...Z), ink); };
    for (const u of [-1.9, 1.9]) { box(u - 0.62, u + 0.62, y0 + 0.2, y0 + 1.75, 2.6, 4.75, SVXS_WHITE); box(u - 0.42, u + 0.42, y0 + 0.4, y0 + 1.5, 4.75, 4.79, SVXS_GLASS); box(u - 0.04, u + 0.04, y0 + 0.4, y0 + 1.5, 4.79, 4.82, SVXS_WHITE); box(u - 0.75, u + 0.75, y0 + 1.75, y0 + 1.92, 2.6, 4.95, 0x5b6066); } }
  return b;
}

// ---- The truck's round and the camera's ----
// The truck comes in from the west, goes two and a quarter times round with the green on its left, and leaves northward. It keeps one speed and one radius, and takes SVXS_BEND m to go from the straight into the curve and out of it.
const SVXS_V = 8.8, SVXS_BEND = 9, SVXS_TURN = 4.5 * Math.PI, SVXS_COME = 60;
const svxsRoute = (() => {
  const P: [number, number][] = [], arc = SVXS_TURN * SVXS_R, step = 0.05; let x = 0, z = 0, h = 0, cx = 0, cz = 0, n = 0;
  for (let d = -SVXS_COME; d < arc + SVXS_BEND + 130; d += step) {
    if (n++ % 20 === 0) P.push([x, z]); if (Math.abs(d - arc / 2) < step / 2) { cx = x - Math.sin(h) * SVXS_R; cz = z - Math.cos(h) * SVXS_R; }
    h += step / SVXS_R * svxClamp(Math.min(d, arc + SVXS_BEND - d) / SVXS_BEND); x += Math.cos(h) * step; z -= Math.sin(h) * step;
  }
  return svxWay(P.map(([a, b]) => [a - cx, b - cz]));
})();
const svxsGone = (t: number) => SVXS_COME - 24 + SVXS_V * t;
const svxsKeys = (K: [number, number][], v: number) => { let i = 0; while (i < K.length - 2 && v > K[i + 1][0]) i++; return svxMix(K[i][1], K[i + 1][1], svxEase((v - K[i][0]) / (K[i + 1][0] - K[i][0]))); };
// The camera follows SVXS_LAG m behind the truck along its way and a little outside it. Its height, how far out it is and its lens go by how far round it has gone (degrees from the west), and change slowly: the first round is at the
// eaves' height, the second lower, and it rises again to leave.
const SVXS_LAG = 19, SVXS_HIGH: [number, number][] = [[14, 13], [95, 8.6], [250, 8.6], [470, 6.8], [600, 6.8], [740, 8], [860, 13]], SVXS_OUT: [number, number][] = [[14, 0], [80, 5.2], [790, 5.2], [915, 0]], SVXS_LENS: [number, number][] = [[14, 50], [80, 55], [790, 55], [880, 50]];
// The camera's place for each half metre of the truck's way, smoothed, and its bearing from the house, counted on from lap to lap.
const SVXS_EYE = (() => {
  const step = 0.5, n = Math.floor((svxsRoute.long - 40) / step), side = (d: number, out: number) => { const [x0, z0] = svxsRoute.at(d - 0.5), [x1, z1] = svxsRoute.at(d + 0.5), [x, z] = svxsRoute.at(d), l = Math.hypot(x1 - x0, z1 - z0); return [x - (z1 - z0) / l * out, z + (x1 - x0) / l * out]; };
  const base: number[] = []; let last = 0, turns = 0; for (let i = 0; i < n; i++) { const [x, z] = svxsRoute.at(i * step), a = Math.atan2(z, -x) * 180 / Math.PI; if (i && a < last - 180) turns++; last = a; base.push(a + 360 * turns); }
  const out = base.map((a, i) => { const [x, z] = side(i * step, svxsKeys(SVXS_OUT, a)), b = Math.atan2(z, -x) * 180 / Math.PI; return { x, y: svxsKeys(SVXS_HIGH, a), z, round: b + 360 * Math.round((a - b) / 360), fov: svxsKeys(SVXS_LENS, a) }; });
  return (d: number) => { const i = svxClamp(d / step, 0, n - 1.001), a = Math.floor(i), u = i - a, p = out[a], q = out[a + 1]; return { x: svxMix(p.x, q.x, u), y: svxMix(p.y, q.y, u), z: svxMix(p.z, q.z, u), round: svxMix(p.round, q.round, u), fov: svxMix(p.fov, q.fov, u) }; };
})();
const svxsAim = new THREE.Vector3(), svxsTo = new THREE.Vector3();
// Sets the camera for time t before its turning is smoothed, and gives how far round it has gone.
function svxsPoint(cam: THREE.PerspectiveCamera, t: number): number {
  const d = svxsGone(t), E = SVXS_EYE(d - SVXS_LAG), [x, z] = svxsRoute.at(d), [ax, az] = svxsRoute.at(d + 24), k = svxEase((E.round - 14) / 45) * (1 - svxEase((E.round - 785) / 90)); cam.up.set(0, 1, 0); cam.position.set(E.x, E.y, E.z); cam.fov = E.fov;
  svxsAim.set(0, 8.2, 0).sub(cam.position).normalize(); svxsTo.set(x, 3, z).sub(cam.position).normalize(); svxsAim.lerp(svxsTo, 0.56).normalize(); svxsTo.set(ax, 0, az).sub(cam.position).normalize(); svxsAim.lerp(svxsTo, 1 - k).normalize().add(cam.position); cam.lookAt(svxsAim); return E.round;
}

// The camera's bearing and tilt at each twentieth of a second, averaged over SVXS_CALM s either way, so that it turns evenly.
const SVXS_CALM = 1.3;
const SVXS_HEAD = (() => {
  const cam = new THREE.PerspectiveCamera(), f = new THREE.Vector3(), raw: [number, number][] = [], n = 900, W = SVXS_CALM * 20; let yaw = 0;
  for (let i = 0; i < n; i++) { svxsPoint(cam, i / 20); cam.getWorldDirection(f); const a = Math.atan2(f.x, -f.z); yaw = i ? yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) : a; raw.push([yaw, Math.asin(f.y)]); }
  return raw.map((_, i) => { let y = 0, p = 0, w = 0; for (let j = -W; j <= W; j++) { const k = 1 + Math.cos(Math.PI * j / (W + 1)), q = raw[svxClamp(i + j, 0, n - 1)]; y += q[0] * k; p += q[1] * k; w += k; } return [y / w, p / w]; });
})();
// Sets the camera for time t, and gives how far round it has gone.
function svxsFilm(cam: THREE.PerspectiveCamera, t: number): number {
  const round = svxsPoint(cam, t), i = svxClamp(t * 20, 0, SVXS_HEAD.length - 1.001), a = Math.floor(i), y = svxMix(SVXS_HEAD[a][0], SVXS_HEAD[a + 1][0], i - a), p = svxMix(SVXS_HEAD[a][1], SVXS_HEAD[a + 1][1], i - a), c = Math.cos(p);
  cam.lookAt(svxsAim.set(Math.sin(y) * c, Math.sin(p), -Math.cos(y) * c).add(cam.position)); return round;
}

// ---- What stands where ----
// The number of the front on side s of the house (0 west, 1 south, 2 east, 3 north), and whether the street in the west and the one in the north are there, when the camera has gone `round` degrees.
// A side changes when the camera is exactly behind it, and keeps its last front when there are no more. The openings change when the camera has them at its back.
const SVXS_SHUTS = 70, SVXS_OPENS = 636;
const svxsForms = (round: number) => ({ fronts: [0, 1, 2, 3].map((s) => Math.min(Math.floor((round - 90 * s + 180) / 360), Math.floor((SVXS_FRONTS.length - 1 - s) / 4)) * 4 + s), west: round < SVXS_SHUTS ? 1 : 0, north: round < SVXS_OPENS ? 0 : 1 });
// The place r m from the circus's middle at `a` degrees from the north, by the east. The place `u` m out along a street and `v` across it: the north street's u goes north and its v east, the west street's go west and south.
const svxsPolar = (r: number, a: number): [number, number] => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
type SvxsAt = (u: number, v: number) => [number, number];
const SVXS_NORTH: SvxsAt = (u, v) => [v, -u], SVXS_WEST: SvxsAt = (u, v) => [-u, v];
// The angle from a street's own direction at which the line v crosses the circle r, and the angles between which the houses stand that a street takes the place of. The angle `q` from the north street is q round the circus, and from the west street 270 - q.
const svxsCross = (v: number, r: number) => Math.asin(v / r) * 180 / Math.PI, SVXS_Q0 = svxsCross(SVXS_MID - SVXS_WALL, SVXS_X), SVXS_Q1 = svxsCross(SVXS_MID + SVXS_WALL, SVXS_X), SVXS_NEXT = 20;
// Goes through the take a fiftieth of a second at a time and looks, at every change, whether any of what changes is in the picture just before or just after it. The boxes hold the shadows too.
function svxsCheck(log: (s: string) => void, secs: number) {
  const cam = new THREE.PerspectiveCamera(50, 3, 0.3, 2000), F = new THREE.Frustum(), M = new THREE.Matrix4(), X = SVXS_X, a = SVXS_MID - SVXS_WALL, z = SVXS_MID + SVXS_WALL, far = new THREE.Vector3(), of = (at: SvxsAt) => {
    // (What changes at an opening: the houses on the circle, the street with the houses along it, and the terraces behind.)
    const B: THREE.Box3[] = [], add = (P: [number, number][], y: number) => B.push(new THREE.Box3().setFromPoints(P.flatMap(([x, w]) => [new THREE.Vector3(x, 0, w), new THREE.Vector3(x, y, w)])));
    for (let q = SVXS_Q0; q < SVXS_Q1 - 0.1; q += 5) for (let k = SVXS_ROAD - 0.5; k < X + 9; k += 3) { const g = (e: number, w: number) => { const [x, y] = svxsPolar(k + w, q + e); return at(-y, x); }; add([g(0, 0), g(5, 0), g(0, 3), g(5, 3)], k < X - 3 ? 1.5 : 13); }
    for (let u = 20; u < SVXS_END + 15; u += 5) for (const [v0, v1] of u < 34 ? [[z, z + 10]] : [[a - 10, a], [a, z], [z, z + 10]]) add([at(u, v0), at(u + 5, v1)], u < 34 ? 13 : 15);
    return B;
  };
  const box = { west: of(SVXS_WEST), north: of(SVXS_NORTH) }; for (let q = SVXS_Q0; q < SVXS_Q1; q += 4) { const P = [q, q + 4].map((k) => svxsPolar(X, 270 - k)); box.west.push(new THREE.Box3().setFromPoints(P.flatMap(([x, y]) => [new THREE.Vector3(x, 0, y), new THREE.Vector3(x + 8 * SVGR_CAST[0], 0.2, y + 8 * SVGR_CAST[1])]))); }
  const inView = (B: THREE.Box3[]) => { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return B.some((b) => F.intersectsBox(b)); };
  let was = svxsForms(svxsFilm(cam, 0)), seen = { west: inView(box.west), north: inView(box.north) }, bad = 0, off = 0, roof = 0, turn = [1e9, 0], close = 1e9; const from = { west: 0, north: 0 }, facing = cam.getWorldDirection(new THREE.Vector3()), at = (x: number, y: number, w: number) => far.set(x, y, w).project(cam);
  for (let i = 1; i <= secs * 50; i++) {
    const t = i / 50, round = svxsFilm(cam, t), now = svxsForms(round), see = { west: inView(box.west), north: inView(box.north) }, p = cam.position;
    for (const k of ["west", "north"] as const) if (now[k] !== was[k]) { const v = see[k] || seen[k]; if (v) bad++; log(`svxsides: ${t.toFixed(2)} s, at ${round.toFixed(0)} degrees: the ${k} street ${now[k] ? "opens" : "closes"}, ${v ? "IN VIEW" : "out of the picture"}`); }
    for (const k of ["west", "north"] as const) if (see[k] !== seen[k]) { if (see[k]) log(`svxsides: the ${k} street is out of the picture from ${from[k].toFixed(0)} to ${round.toFixed(0)} degrees`); from[k] = round; }
    now.fronts.forEach((m, s) => { if (m === was.fronts[s]) return; const out = [-p.x, p.z, p.x, -p.z][s], v = out > -SVXS_H; if (v) bad++; log(`svxsides: ${t.toFixed(2)} s, at ${round.toFixed(0)} degrees: side ${s} takes front ${m}, ${v ? "IN VIEW" : `with the camera ${(-out - SVXS_H).toFixed(1)} m behind the wall opposite`}`); });
    was = now; seen = see;
    // (How long the truck and the top of the house are out of the picture while the camera goes round, how fast the camera turns, and how near it comes to the houses.)
    const f = cam.getWorldDirection(new THREE.Vector3()), rate = facing.angleTo(f) * 180 / Math.PI * 50; facing.copy(f); const [x, y] = svxsRoute.at(svxsGone(t)), T = at(x, 1.6, y); if (Math.abs(T.x) > 0.95 || Math.abs(T.y) > 0.95 || T.z > 1) off += 0.02;
    const H = at(0, SVXS_EAVE + 6.2, 0); if (H.z < 1 && (H.y > 0.98 ? Math.abs(H.x) < 1.15 : Math.abs(H.x) > 1 && round > 95 && round < 790)) roof += 0.02;
    if (round > 95 && round < 780) { turn = [Math.min(turn[0], rate), Math.max(turn[1], rate)]; close = Math.min(close, SVXS_X - Math.hypot(p.x, p.z)); } else turn[1] = Math.max(turn[1], i > 1 ? rate : 0);
  }
  log(`svxsides: ${bad} changes in view; the camera turns at ${turn[0].toFixed(0)} to ${turn[1].toFixed(0)} degrees a second and keeps ${close.toFixed(1)} m from the fronts; the truck is out of the picture for ${off.toFixed(1)} s and the chimney for ${roof.toFixed(1)} s`);
}

// ---- The circus ----
// The flat roof over the wedge between two houses on the circle r that meet at the angle a, one of them wa degrees wide and the other wb.
const svxsWedge = (b: Batch, r: number, a: number, wa: number, wb: number, d = 9.6) => { const [px, pz] = svxsPolar(r + 0.15, a), [n0, w0] = svxsPolar(d, a - wa / 2), [n1, w1] = svxsPolar(d, a + wb / 2); b.tri(px, 5.9, pz, px + n0, 5.9, pz + w0, px + n1, 5.9, pz + w1, 0x4a4f55); };
// Draws a house on the circle r between the angles a0 and a1, its front to the middle, and roofs the wedge between it and the next one unless that is an opening (`open`).
function svxsStand(s: Batch, b: Batch, [type, wall, floors]: SvpaHouse, r: number, a0: number, a1: number, o: { d?: number; done?: string[]; ends?: Building["flank"]; open?: boolean } = {}) {
  const half = (a1 - a0) / 2 * Math.PI / 180, mid = (a0 + a1) / 2, [x, z] = svxsPolar(r * Math.cos(half), mid), rot = Math.PI - mid * Math.PI / 180, m = svpaHouse(s, [type, wall, floors, 2 * r * Math.sin(half)], 0, 1, { front: 9.4, ends: ["gap", "gap"], ...o }), d = o.d ?? 9.6;
  s.transformFrom(m, { ox: x - Math.sin(rot) * 9.4, oz: z - Math.cos(rot) * 9.4, rot });
  if (!o.open) svxsWedge(b, r, a1, a1 - a0, a1 - a0, d);
}
const svxsArc = (s: Batch, b: Batch, list: SvpaHouse[], r: number, a0: number, a1: number, n: number, o = {}) => { for (let i = 0; i < n; i++) svxsStand(s, b, list[i % list.length], r, svxMix(a0, a1, i / n), svxMix(a0, a1, (i + 1) / n), o); };
// Level ground between two circles, from the angle a0 to a1, either of which may go by the radius. The road's stones run one way over the circus and both streets, so that they meet without a seam (`flat`); the pavement's go round.
type SvxsPart = { r0: number; r1: number; a0: number | ((r: number) => number); a1: number | ((r: number) => number); y: number; shade?: number };
function svxsGround(parts: SvxsPart[], rects: number[][], flat: boolean): THREE.Mesh {
  const size = flat ? 6 : 5.4, m = flat ? svgrPaved(rects, size, svgrPaving(12, 8, 3, 46), 0x6b6b69) : svgrPaved(rects, size, svgrPaving(4, 4, 3, 34), 0xb0ab9b), G = m.geometry as THREE.BufferGeometry, [P, N, U, C] = ["position", "normal", "uv", "color"].map((k) => [...G.getAttribute(k).array]);
  for (const { r0, r1, a0, a1, y, shade: k = 1 } of parts) {
    const f = (a: number | ((r: number) => number), r: number) => typeof a === "number" ? a : a(r), n = Math.max(1, Math.ceil(Math.abs(f(a1, r1) - f(a0, r1)) / 3)), rows = Math.max(1, Math.round((r1 - r0) / 2)), put = (i: number, j: number) => { const r = svxMix(r0, r1, j / rows), a = svxMix(f(a0, r), f(a1, r), i / n), [x, z] = svxsPolar(r, a); P.push(x, y, z); N.push(0, 1, 0); C.push(k, k, k); if (flat) U.push(z / size, x / size); else U.push(a / 360 * 27, r / size); };
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) put(i + p, j + q);
  }
  for (const [k, A, n] of [["position", P, 3], ["normal", N, 3], ["uv", U, 2], ["color", C, 3]] as const) G.setAttribute(k, new THREE.Float32BufferAttribute(A, n)); G.computeBoundingSphere(); return m;
}
// Shadows on the circus's ground: they are cast on the level of the road, and then cut small where the height changes and laid on the green, the road or the pavement.
class SvxsShade extends SvgrShade {
  constructor(private roads: SvxsAt[]) { super([[-400, -400, 400, 400, 0]]); }
  private high(x: number, z: number) { const r = Math.hypot(x, z); if (r < SVXS_ISLE) return CURB_H; if (r < SVXS_ROAD) return 0; return this.roads.some((at) => { const [vx, vz] = at(0, 1), [ux, uz] = at(1, 0); return x * ux + z * uz > 0 && Math.abs(x * vx + z * vz - SVXS_MID) < SVXS_HALF; }) ? 0 : CURB_H; }
  build(mat: THREE.Material) {
    return super.build(mat).map((m) => {
      const A = m.geometry.getAttribute("position").array, out: number[] = [], cut = (a: number[], b: number[], c: number[]) => {
        const e = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])), k = e.indexOf(Math.max(...e)), mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3], h = this.high(mid[0], mid[1]), same = [a, b, c].every((p) => this.high(p[0], p[1]) === h);
        if (e[k] > (same ? 3 : 0.3)) { const [p, q, o] = [[a, b, c], [b, c, a], [c, a, b]][k], n = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; cut(p, n, o); cut(n, q, o); } else for (const p of [a, b, c]) out.push(p[0], h + 0.05, p[1]);
      };
      for (let i = 0; i < A.length; i += 9) cut([A[i], A[i + 2]], [A[i + 3], A[i + 5]], [A[i + 6], A[i + 8]]); m.geometry.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); return m;
    });
  }
}
// A kerb round the outer edge of the road, from a0 to a1.
function svxsKerb(b: Batch, a0: number, a1: number) {
  const n = Math.ceil((a1 - a0) / 3), G = CURB_H + 0.012, c = 0xc0baa9;
  for (let i = 0; i < n; i++) { const p = svxMix(a0, a1, i / n), q = svxMix(a0, a1, (i + 1) / n), [ax, az] = svxsPolar(SVXS_ROAD, p), [bx, bz] = svxsPolar(SVXS_ROAD, q), [cx, cz] = svxsPolar(SVXS_ROAD + 0.3, q), [dx, dz] = svxsPolar(SVXS_ROAD + 0.3, p), I: [number, number, number] = [-ax, 0, -az]; b.tri(ax, G, az, bx, G, bz, cx, G, cz, c); b.tri(ax, G, az, cx, G, cz, dx, G, dz, c); b.tri(ax, 0, az, bx, 0, bz, bx, G, bz, c, I); b.tri(ax, 0, az, bx, G, bz, ax, G, az, c, I); }
}
const svxsPosts = (b: Batch, a0: number, a1: number) => { const n = Math.round((a1 - a0) / 7.2); for (let i = 0; i < n; i++) { const [x, z] = svxsPolar(SVXS_ROAD + 0.62, svxMix(a0, a1, (i + 0.5) / n)); b.cyl(x, CURB_H + 0.45, z, 0.1, 0.9, SVXS_IRON, 6); b.ico(x, CURB_H + 0.95, z, 0.14, SVXS_IRON); } };
// The pale houses of the circus. No other house of the circus is red or ochre or blue than those beside the two openings.
const SVXS_PALE: SvpaHouse[] = [["plainterrace", "w", 2, 6], ["leadmansard", "p", 2, 6], ["orielhouse", "w", 3, 6], ["lowhouse", "p", 2, 6], ["plainterrace", "p", 3, 6], ["crowstepgable", "w", 2, 6], ["leadmansard", "w", 2, 6], ["lowhouse", "w", 2, 6], ["tallhouse", "p", 3, 6]];
const SVXS_BACKS = SVX_BACK.map(([k, c, f, w]) => [k, c === "o" || c === "b" ? "u" : c, f, w] as SvpaHouse), SVXS_FAR = { d: 9, done: ["far"] };
// The two forms of an opening, closed and open. `at` gives its street's places, and `turn` an angle from the street's own direction as an angle round the circus.
function svxsOpening(ctx: ViewCtx, at: SvxsAt, turn: (q: number) => number): THREE.Group[] {
  const X = SVXS_X, S = SVXS_ROAD, E = SVXS_END, M = SVXS_MID, G = CURB_H, a = M - SVXS_WALL, z = M + SVXS_WALL, e = M - SVXS_HALF, f = M + SVXS_HALF, flip = turn(1) < turn(0), span = (q0: number, q1: number): [number, number] => flip ? [turn(q1), turn(q0)] : [turn(q0), turn(q1)];
  const box = (p: [number, number], q: [number, number]) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])], along = at === SVXS_WEST, lo = along ? "+z" : "+x", hi = along ? "-z" : "-x", inn = along ? "+x" : "+z";
  const part = (r0: number, r1: number, q0: SvxsPart["a0"], q1: SvxsPart["a0"], y: number, k = 1): SvxsPart => { const t = (q: SvxsPart["a0"]) => typeof q === "number" ? turn(q) : (r: number) => turn(q(r)); return { r0, r1, a0: flip ? t(q1) : t(q0), a1: flip ? t(q0) : t(q1), y, shade: k }; };
  const done = (B: Batch, b: Batch, road: THREE.Mesh, walks: THREE.Mesh, sh: SvxsShade) => { const g = new THREE.Group(); for (const m of [B.build(ctx.mats.facade()), b.build(ctx.mats.solid, 0), road, walks, ...sh.build(SVGR_SHADE)]) if (m) g.add(m); return g; };
  const shut = (() => {
    const B = new Batch(), b = new Batch(), sh = new SvxsShade([]), Q = span(SVXS_Q0, SVXS_Q1); svxsArc(B, b, along ? [SVXS_PALE[0], SVXS_PALE[3], SVXS_PALE[6]] : [SVXS_PALE[7], SVXS_PALE[1], SVXS_PALE[5]], X, ...Q, 3); svxsWedge(b, X, Q[0], along ? SVXS_NEXT : 2 * SVXS_Q0, (SVXS_Q1 - SVXS_Q0) / 3); svxsKerb(b, ...Q); svxsPosts(b, ...Q);
    svxsArc(B, b, SVXS_BACKS, X + 15, ...span(-8, 50), 6, SVXS_FAR); svxsArc(B, b, SVXS_BACKS.slice(3), X + 29, ...span(-6, 34), 6, SVXS_FAR); if (along) svxsCast(sh, ...Q);
    return done(B, b, svxsGround([part(S - 0.5, S, SVXS_Q0, SVXS_Q1, 0, 0.72)], [], true), svxsGround([part(S, X + 2, SVXS_Q0, SVXS_Q1, G)], [], false), sh);
  })();
  const open = (() => {
    const B = new Batch(), b = new Batch(), sh = new SvxsShade([at]), road: number[][] = [], walks: number[][] = [], left = (r: number) => svxsCross(e, r), right = (r: number) => svxsCross(f, r), u0 = (v: number) => Math.sqrt(S * S - v * v);
    for (let u = 12; u < E; u += 46) { const w = Math.min(E, u + 46); road.push([...box(at(u, e), at(w, f)), -0.012, 0]); for (const v of [e, f - 0.45]) road.push([...box(at(Math.max(u, u0(v)), v), at(w, v + 0.45)), -0.006, 0, 0.72]); walks.push([...box(at(Math.max(u, X - 0.5), a), at(w, e)), G - 0.008, along ? 0 : 1], [...box(at(Math.max(u, 17), f), at(w, z)), G - 0.008, along ? 0 : 1]); for (const [v, k] of [[e, -0.3], [f, 0.3]]) { const [x0, z0, x1, z1] = box(at(Math.max(u, u0(v)), v), at(w, v + k)); b.span(x0, -0.05, z0, x1, G + 0.012, z1, 0xc0baa9); } }
    walks.push([...box(at(14.5, z - 0.2), at(21, z + 9)), G - 0.02, 0]);
    const row = (l: SvpaHouse[], p: [number, number], q: [number, number], face: "+x" | "-x" | "+z" | "-z", o = {}) => svxRow(B, l, ...p, ...q, face, o); row(SVX_LIST, at(X + 9.7, a), at(E, a), lo); row([...SVX_LIST].reverse(), at(20.6, z), at(E, z), hi); row(SVX_BACK, at(E, a), at(E, z), inn, SVXS_FAR);
    for (let u = X + 10; u < E - 12; u += 18) for (const [v, k] of [[e - 0.75, 0], [f + 0.75, 9]]) { svgrTree(b, sh, ...at(u + k, v), 6, 0.62, 0.35); svgrLamp(b, sh, ...at(u + 9 - k, v)); }
    for (const [q0, q1] of [[SVXS_Q0, left(S)], [right(S), SVXS_Q1]]) svxsKerb(b, ...span(q0, q1));
    return done(B, b, svxsGround([part(S - 0.5, S, SVXS_Q0, left, 0, 0.72), part(S - 0.5, S, left, right, 0), part(S - 0.5, S, right, SVXS_Q1, 0, 0.72)], road, true), svxsGround([part(S, X + 2, SVXS_Q0, left, G), part(S, X + 2, right, SVXS_Q1, G)], walks, false), sh);
  })();
  return [shut, open];
}
// The shadow that the terraces on the west side throw over the pavement and the road.
const svxsCast = (sh: SvgrShade, a0: number, a1: number) => { const n = Math.ceil((a1 - a0) / 4); for (let i = 0; i < n; i++) { const [px, pz] = svxsPolar(SVXS_X, svxMix(a0, a1, i / n)), [qx, qz] = svxsPolar(SVXS_X, svxMix(a0, a1, (i + 1) / n)); if ((qz - pz) * SVGR_CAST[0] - (qx - px) * SVGR_CAST[1] < 0) sh.cast([[px, 0, pz], [px, 8, pz], [qx, 8, qz], [qx, 0, qz]]); } };
function svxsPlace(ctx: ViewCtx, root: THREE.Object3D) {
  const X = SVXS_X, I = SVXS_ISLE, S = SVXS_ROAD, G = CURB_H, b = new Batch(), sh = new SvxsShade([]), ring = new Batch(), Q0 = SVXS_Q0, Q1 = SVXS_Q1, W = SVXS_NEXT, arcs: [number, number][] = [[Q1, 270 - Q1], [270 - Q0, 360 + Q0]];
  // Beside each opening stands a taller house on either hand, the same through both its forms: ochre and blue where the truck goes out, two red ones where it comes in.
  const ends = (left: Building["flank"][0], right: Building["flank"][0]) => ({ ends: [left, right] as Building["flank"] }); svxsStand(ring, b, ["cornerterrace", "o", 3, 9], X, -Q0, Q0, { ...ends("street", "gap"), open: true }); svxsStand(ring, b, ["cornerterrace", "b", 3, 8], X, Q1, Q1 + W, ends("gap", "street"));
  svxsStand(ring, b, ["cornerterrace", "r", 3, 9], X, 270 - Q0, 270 + Q0, ends("gap", "street")); svxsStand(ring, b, ["cornerterrace", "r", 3, 8], X, 270 - Q1 - W, 270 - Q1, { ...ends("street", "gap"), open: true });
  svxsArc(ring, b, SVXS_PALE, X, Q1 + W, 270 - Q1 - W, 9); svxsArc(ring, b, SVXS_PALE.slice(2), X, 270 + Q0, 360 - Q0, 5); svxsArc(ring, b, SVXS_BACKS, X + 15, 50, 220, 17, SVXS_FAR); svxsArc(ring, b, SVXS_BACKS, X + 15, 278, 352, 7, SVXS_FAR); svxsArc(ring, b, SVXS_BACKS.slice(4), X + 29, 34, 236, 26, SVXS_FAR); svxsArc(ring, b, SVXS_BACKS.slice(2), X + 29, 276, 354, 10, SVXS_FAR);
  const near: SvxsPart[] = [{ r0: I + 0.5, r1: S - 0.5, a0: 0, a1: 360, y: 0 }, { r0: I - 0.2, r1: I + 0.5, a0: 0, a1: 360, y: 0, shade: 0.72 }, ...arcs.map(([a0, a1]) => ({ r0: S - 0.5, r1: S, a0, a1, y: 0, shade: 0.72 }))]; root.add(svxsGround(near, [], true), svxsGround(arcs.map(([a0, a1]) => ({ r0: S, r1: X + 2, a0, a1, y: G })), [], false));
  for (const [a0, a1] of arcs) { svxsKerb(b, a0, a1); svxsPosts(b, a0, a1); } for (const a of [84, 110, 136, 162, 188, 292, 314, 338]) svgrLamp(b, sh, ...svxsPolar(S + 0.8, a)); svxsCast(sh, 180, 270 - Q1); svxsCast(sh, 270 - Q0, 360);
  for (let i = 0; i < 24; i++) { const [x0, z0] = svxsPolar(X + 1.5, i * 15), [x1, z1] = svxsPolar(X + 1.5, i * 15 + 15), [x2, z2] = svxsPolar(SVXS_END + 40, i * 15 + 15), [x3, z3] = svxsPolar(SVXS_END + 40, i * 15); b.tri(x0, -0.06, z0, x1, -0.06, z1, x2, -0.06, z2, 0x6f695c); b.tri(x0, -0.06, z0, x2, -0.06, z2, x3, -0.06, z3, 0x6f695c); }
  // The green: a kerb, grass, paving under the house, a path to a gate in the middle of each side, a ring of railings, a lamp at each corner of the house and clipped trees in tubs.
  const R = 9.7, P = 5.5, gate = Math.asin(1.3 / R) * 180 / Math.PI; b.cyl(0, G / 2, 0, I, G, 0xc0baa9, 72); b.cyl(0, G / 2 + 0.01, 0, I - 0.35, G, 0x66724f, 72); b.span(-P, 0, -P, P, G + 0.024, P, 0xa9a392);
  for (const a of [0, 90, 180, 270]) {
    const [ux, uz] = svxsPolar(1, a), [vx, vz] = svxsPolar(1, a + 90), c = (P + I - 0.2) / 2, l = I - 0.2 - P; b.box(ux * c, G / 2 + 0.015, uz * c, Math.abs(ux) * l + Math.abs(vx) * 2.2, G, Math.abs(uz) * l + Math.abs(vz) * 2.2, 0xb7b1a0);
    for (const k of [-1, 1]) { const [x, z] = svxsPolar(R, a + k * gate); b.box(x, G + 0.6, z, 0.36, 1.2, 0.36, 0xc4beae, -a * Math.PI / 180); b.box(x, G + 1.26, z, 0.48, 0.12, 0.48, SVXS_WHITE, -a * Math.PI / 180); }
    const n = 14; for (let i = 0; i < n; i++) { const a0 = a + svxMix(gate, 90 - gate, i / n), a1 = a + svxMix(gate, 90 - gate, (i + 1) / n), [x, z] = svxsPolar(R, (a0 + a1) / 2), w = 2 * R * Math.sin((a1 - a0) / 2 * Math.PI / 180) + 0.02, rot = -(a0 + a1) / 2 * Math.PI / 180; b.box(x, G + 0.1, z, w, 0.2, 0.2, 0xb4ae9f, rot); b.box(x, G + 0.89, z, w, 0.07, 0.07, SVXS_IRON, rot); b.box(x, G + 0.6, z, 0.06, 0.8, 0.06, SVXS_IRON, rot); }
  }
  for (const a of [45, 135, 225, 315]) svgrLamp(b, sh, ...svxsPolar(9.15, a)); for (const a of [22, 68, 112, 158, 202, 292, 338]) { const [x, z] = svxsPolar(8.4, a); b.cyl(x, G + 0.3, z, 0.42, 0.6, 0xb4ae9f, 10); b.cyl(x, G + 0.95, z, 0.06, 0.8, 0x4a3a2c, 6); b.ico(x, G + 1.65, z, 0.62, 0x3d4f38); }
  // What the camera comes back to, at the corner between west and south: a man on a bench and a scarlet letter box.
  const man = new SvxsFront(0, true), at = 1.15; man.box(-7, -4.9, 0.42, 0.5, at - 0.3, at + 0.25, 0x7c5f3e); man.box(-7, -4.9, 0.62, 0.95, at - 0.34, at - 0.28, 0x7c5f3e); for (const x of [-6.8, -5.1]) man.box(x - 0.05, x + 0.05, 0, 0.95, at - 0.3, at + 0.2, SVXS_IRON); svxsSitter(man, -5.9, 0.5, at - 0.05, 0x1c1e24, 0x131417); man.b.transformFrom(0, { ox: 0, oz: 0, rot: Math.PI / 2 }); b.stamp(man.b.take(), 0, 0, -1, 0);
  b.cyl(-4.2, G + 0.8, 6.3, 0.36, 1.6, 0xb23a2c, 14); b.cyl(-4.2, G + 1.66, 6.3, 0.44, 0.14, 0xb23a2c, 14); b.cyl(-4.2, G + 0.1, 6.3, 0.42, 0.2, SVXS_IRON, 14);
  const E = SVXS_EAVE; sh.cast(svxsHull([[SVXS_H, 0], [SVXS_H + 0.5, E], [1.7, E + 3.4]].flatMap(([r, h]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * r + SVGR_CAST[0] * h, j * r + SVGR_CAST[1] * h]))).map(([x, z]) => [x, 0, z]));
  const forms = { west: svxsOpening(ctx, SVXS_WEST, (q) => 270 - q), north: svxsOpening(ctx, SVXS_NORTH, (q) => q) };
  root.add(b.build(ctx.mats.solid, 0)!, svgrSkyDome(), ring.build(ctx.mats.facade())!, ...sh.build(SVGR_SHADE), ...forms.west, ...forms.north); return forms;
}
// The outline of points on the ground, and the shadow it makes.
function svxsHull(P: number[][]): number[][] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (L: number[][]) => { const H: number[][] = []; for (const p of L) { while (H.length > 1 && (H[H.length - 1][0] - H[H.length - 2][0]) * (p[1] - H[H.length - 2][1]) - (H[H.length - 1][1] - H[H.length - 2][1]) * (p[0] - H[H.length - 2][0]) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}


const svxsSubject: Subject = {
  about: "the house with too many sides, which a truck goes round and round until the circus of houses about it has a way out; cam=above looks down on it as it stands at that moment; shift= makes every change that many degrees late, to show that none is seen",
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); svgrMaterials(ctx);
    const root = new THREE.Group(), forms = svxsPlace(ctx, root), house = new THREE.Group(); root.add(house); house.add(svxsBody().build(ctx.mats.solid)!);
    // (Each front is built once for its own side: front m stands on side m % 4 and nowhere else.)
    const fronts = SVXS_FRONTS.map((f, m) => { const g = f().b.build(ctx.mats.solid)!; g.rotation.y = Math.PI / 2 + (m % 4) * Math.PI / 2; house.add(g); return g; });
    const T = svxTruck(svxsRoute); root.add(T.truck.root);
    const walk = (a: number, b: number) => Array.from({ length: 13 }, (_, i) => svxsPolar(SVXS_X - 1.5, svxMix(a, b, i / 12)));
    const folk = svxFolk(ctx, [
      { look: svpeMan(0x1c1e24), way: walk(210, 80), pace: 1.2, from: 14 }, { look: svpeWoman(0x5a2a28, 0x3a2e30), way: walk(80, 210), pace: 1.1, from: 4, size: 0.96 }, { look: svpeMan(0x2a2c32), way: walk(120, 200), pace: 1, from: 1 },
      { look: svpeWoman(0x26303a, 0x2c3238), way: walk(285, 350), pace: 0.6, from: 2 }, { look: svpeMan(0x24221f), way: walk(352, 284), pace: 0.6, from: 3 },
    ]); root.add(folk.mesh);
    svxsCheck((m) => ctx.sys.log(m), 32); ctx.sys.log(`svxsides: the house ${svxTris(house)} triangles, the circus with all its forms ${svxTris(root) - svxTris(house)}`); const count = svxCount(ctx, "svxsides"), eye = new THREE.PerspectiveCamera(); let now = 0;
    return {
      root, focus: new THREE.Vector3(0, 5, 0), size: 12, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        now = t; T.pose(svxsGone(t), t, SVXS_V); folk.frame(t); const F = svxsForms(svxsFilm(eye, t) - num(p, "shift", 0)); for (const g of fronts) g.visible = false; for (const m of F.fronts) if (m >= 0) fronts[m].visible = true;
        forms.west.forEach((g, i) => { g.visible = i === F.west; }); forms.north.forEach((g, i) => { g.visible = i === F.north; });
        svgrLight(ctx, num(shot.params, "night", 0), ctx.scene); if (shot.params.cam === "above") (ctx.scene.fog as THREE.Fog).far = 900; count(t);
      },
      camera(cam, shot) { if (shot.params.cam === "above") { cam.position.set(-2, 84, 56); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.fov = 44; } else svxsFilm(cam, now); return true; },
    };
  },
};
export const SUBJECTS_SVXSIDES: Record<string, Subject> = { svxsides: svxsSubject };
