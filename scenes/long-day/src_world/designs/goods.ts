// How each cargo is built (src/cargomodels.ts CARGO_MODELS), as Batch builders: each one
// writes a few coloured primitives with its bottom centre at (x, y, z), so a whole load (a hand
// truck's stack, a pallet, the truck bed) merges into one mesh. Models face +x (length along x,
// width along z). Round loads (`round`) stand on edge with their axle along z so they roll
// forward. `variant` varies colours between units.
import type { CargoBuild } from "../../src/cargomodels.ts";
import type { Batch } from "../../src/geom.ts";
import { boatAt, boatExtent } from "../../src/boats.ts";
import { stampCow } from "../../src/cow.ts";
import { PP_EDGE_DYED, PP_EDGE_WHITE, ppCard } from "../../src/city-popup/popup-kit.ts";
import { kgCut, kgDisc, kgStar } from "../../src/city-popup/popup-collage.ts";
import { KG } from "../../src/city-popup/popup-palette.ts";
import { mulberry32 } from "../../src/rng.ts";
import { DUNNAGE } from "../../src/cargo.ts";
import { SCIFI_GOODS } from "./scifi/goods.ts";
import { SURREAL_GOODS } from "./themes/surreal-goods.ts";

const CK = {
  card: 0xb07a45, tape: 0xd8c08a, white: 0xeeeee8, black: 0x1c1c1e, steel: 0x9aa0a6, wood: 0xa47a4a, darkWood: 0x6b4a2c,
  red: 0xc0392b, blue: 0x1f5fb0, yellow: 0xf2c200, green: 0x2e8b57, orange: 0xe67e22, pink: 0xf08bb4, gold: 0xd4af37,
};
// The Victorian goods' palette, and the turned profiles of a barrel, a milk churn and a horn (Batch.lathe).
const VC = { tin: 0x8a8a84, stencil: 0x2a2018, iron: 0x2a2a2a, cream: 0xece2c8, brass: 0xc9a040, enamel: 0xf4f4f0, japan: 0x141414, gilt: 0xd4af37 };
const BARREL = [[0.78, 0], [0.9, 0.12], [0.98, 0.3], [1, 0.5], [0.98, 0.7], [0.9, 0.88], [0.78, 1]] as const;
const CHURN = [[0.92, 0], [1, 0.03], [1, 0.6], [0.96, 0.68], [0.7, 0.82], [0.56, 0.9], [0.56, 1]] as const;
// (A sack: slumped wide at the foot and drawn in under its rolled-down mouth, which SACK_LIP draws.)
const SACK = [[0.86, 0], [1, 0.12], [0.98, 0.4], [0.86, 0.75], [0.8, 1]] as const;
const SACK_LIP = [[0.86, 0], [1, 0.5], [0.94, 1]] as const;
// (A bun's dome, and a pom-pom, for the whimsy city's goods.)
const WH_BUN = [[0, 0], [1, 0.1], [0.9, 0.6], [0.4, 0.95], [0, 1]] as const;
const WH_PUFF_P = [[0, 0], [0.8, 0.12], [1, 0.42], [0.9, 0.66], [0.62, 0.9], [0, 1]] as const;
const HORN =[[0.08, 0], [0.1, 0.3], [0.18, 0.6], [0.4, 0.82], [1, 1]] as const;
const TRAILER_SAILER = { scale: 0.5, mastDown: true }, JETSKI = { scale: 0.8 };
const vpick = <T,>(a: T[], i: number) => a[((i % a.length) + a.length) % a.length];
// The fair town's goods' palette, and the turned profiles of a dome, a ball, a tulip chair's cup, a
// robot's barrel body, a saucer and a vacuum tube's glass (Batch.lathe).
const FCG = { white: 0xf8f6f0, cream: 0xf4e8d0, aqua: 0x6ec8c4, paleAqua: 0x9fd8d6, gold: 0xe0b450, coral: 0xf08a6e, navy: 0x2f4a6e, red: 0xd8463a,
  chrome: 0xd8dde2, dark: 0x30343a, teak: 0xa8703f, screen: 0x3a4a48, grille: 0xd9c58a };
const FC_DOME = [[1, 0], [0.96, 0.3], [0.8, 0.6], [0.5, 0.88], [0, 1]] as const;
const FC_BALL = [[0, 0], [0.5, 0.067], [0.866, 0.25], [1, 0.5], [0.866, 0.75], [0.5, 0.933], [0, 1]] as const;
const FC_TULIP = [[0.12, 0], [0.45, 0.15], [0.8, 0.45], [0.95, 0.75], [1, 1]] as const;
const FC_BARREL = [[0.85, 0], [1, 0.25], [1, 0.75], [0.8, 0.95], [0.5, 1]] as const;
const FC_SAUCER = [[0, 0], [0.3, 0], [1, 0.45], [0.95, 0.6], [0.35, 0.8], [0, 1]] as const;
const FC_TUBE = [[1, 0], [1, 0.7], [0.7, 0.92], [0, 1]] as const;
// A carton of the fair town's, w by h by d with its bottom centre at (x, y, z): its body, a band round
// its middle and the fair's gold star on both its long sides.
function fcCarton(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, body: number, band: number) {
  b.box(x, y + h / 2, z, w, h, d, body);
  b.box(x, y + h * 0.5, z, w + 0.004, h * 0.22, d + 0.004, band);
  for (const s of [-1, 1]) b.ico(x, y + h * 0.5, z + s * (d / 2 + 0.004), Math.min(w, h) * 0.12, FCG.gold, 1);
}

// A giant lollipop k of a tub (the whimsy's) whose bottom centre is (x, y, z): its stick from
// the tub's top, the three fanning out, the middle one tallest and the others leaning away from it.
function lollipop(b: Batch, x: number, y: number, z: number, i: number, k: number) {
  const cols = [[0xff5a4e, CK.white], [0x9a6cf0, 0xfbe58a], [0x5fd3a0, 0xff7fb5]], s = k - 1;
  const [a, c] = vpick(cols, i + k), hy = y + (k === 1 ? 0.76 : 0.62), dx = s * 0.06, dz = s * 0.17;
  b.cyl(x + dx * 0.5, (y + 0.2 + hy) / 2, z + dz * 0.5, 0.015, hy - y - 0.2, CK.white, 5, s * 0.25);
  for (let r = 0; r < 4; r++) b.cyl(x + dx + 0.003 * r, hy, z + dz, 0.17 - r * 0.038, 0.05 + r * 0.004, r % 2 ? c : a, 12, 0, Math.PI / 2);
}
// A balloon k of a bunch whose bottom centre is (x, y, z), on its ribbon from the weight's top.
function balloon(b: Batch, x: number, y: number, z: number, i: number, k: number) {
  const cols = [0xff7fb5, 0x6fe0e8, 0xf2c230, 0x9a6cf0, 0x5fd3a0, 0xff5a4e];
  const [dx, dy, dz] = [[-0.12, 0.84, -0.06], [0.1, 0.9, 0.08], [0.0, 0.94, -0.1]][k], tx = x + dx, tz = z + dz, ty = y + dy;
  b.cyl((x + tx) / 2, (y + 0.12 + ty - 0.17) / 2, (z + tz) / 2, 0.006, Math.hypot(dx, ty - 0.17 - y - 0.12, dz), 0xfffdf8, 3, Math.atan2(dz, ty - 0.17 - y - 0.12), -Math.atan2(dx, ty - 0.17 - y - 0.12));
  b.ico(tx, ty, tz, 0.15, cols[(k * 2 + i) % cols.length], 1.2);
}

function carton(b: Batch, x: number, y: number, z: number, l: number, h: number, w: number, tape = CK.tape, color = CK.card) {
  b.box(x, y + h / 2, z, l, h, w, color);
  b.box(x, y + h + 0.003, z, l * 0.98, 0.006, 0.06, tape);
}
function pallet(b: Batch, x: number, y: number, z: number, l = 1.2, w = 1.0) {
  b.box(x, y + 0.025, z, l, 0.05, w, CK.wood);
  for (const zz of [-w * 0.4, 0, w * 0.4]) b.box(x, y + 0.08, z + zz, l, 0.06, 0.12, CK.darkWood);
  b.box(x, y + 0.13, z, l, 0.03, w, CK.wood);
}
function dunnage(b: Batch, x: number, y: number, z: number, w: number) {
  for (const xx of [-1.35, 1.35]) b.box(x + xx, y + DUNNAGE / 2, z, 0.1, DUNNAGE, w, CK.darkWood);
}
// Legs for animals: 4 posts swinging handled by the crew (static here).
function legs4(b: Batch, x: number, y: number, z: number, lx: number, lz: number, h: number, t: number, color: number) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * lx, y + h / 2, z + sz * lz, t, h, t, color);
}

const GOAT_COLORS = [0xeeeee8, 0x8a6a4a, 0x3a3a3a];

// The sketch city's goods' drawing: paper, and ink as thin strokes, as its traffic's is
// (city-sketch/sketch-vehicles.ts).
const SKC = { paper: 0xd8d2c0, ink: 0x1e1e24 };
type SkP = readonly [number, number, number];
// A stroke of ink from p to q, `w` thick.
function skStroke(b: Batch, p: SkP, q: SkP, w = 0.018) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], len = Math.hypot(dx, dy, dz);
  b.boxR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, len + w, w, w, SKC.ink, 0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)));
}
// A paper slab standing on y, l by h by w, its twelve edges inked.
function skSlab(b: Batch, x: number, y: number, z: number, l: number, h: number, w: number) {
  b.box(x, y + h / 2, z, l, h, w, SKC.paper);
  const xs = [x - l / 2, x + l / 2], ys = [y, y + h], zs = [z - w / 2, z + w / 2];
  for (const yy of ys) for (const zz of zs) skStroke(b, [xs[0], yy, zz], [xs[1], yy, zz]);
  for (const xx of xs) for (const zz of zs) skStroke(b, [xx, ys[0], zz], [xx, ys[1], zz]);
  for (const xx of xs) for (const yy of ys) skStroke(b, [xx, yy, zs[0]], [xx, yy, zs[1]]);
}
// String tied round a bundle both ways, and a band round a bale.
// (A stroke on a face is centred on it, so neither of its sides lies in the face's plane.)
function skTie(b: Batch, x: number, y: number, z: number, l: number, h: number, w: number) { skBand(b, x, y, z, h, w); skStroke(b, [x - l / 2, y + h, z], [x + l / 2, y + h, z], 0.012); skStroke(b, [x - l / 2, y, z], [x - l / 2, y + h, z], 0.012); skStroke(b, [x + l / 2, y, z], [x + l / 2, y + h, z], 0.012); }
function skBand(b: Batch, x: number, y: number, z: number, h: number, w: number) { skStroke(b, [x, y + h, z - w / 2], [x, y + h, z + w / 2], 0.012); for (const zz of [z - w / 2, z + w / 2]) skStroke(b, [x, y, zz], [x, y + h, zz], 0.012); }
// Comic panels drawn on a top at height y, l by w.
function skPanels(b: Batch, x: number, y: number, z: number, l: number, w: number) { for (const [u, v] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) skRectFlat(b, x + u * l, y, z + v * w, l * 0.4, w * 0.4); }
function skRectFlat(b: Batch, x: number, y: number, z: number, l: number, w: number) { for (const s of [-1, 1]) { skStroke(b, [x - l / 2, y, z + s * w / 2], [x + l / 2, y, z + s * w / 2], 0.01); skStroke(b, [x + s * l / 2, y, z - w / 2], [x + s * l / 2, y, z + w / 2], 0.01); } }
// A rectangle drawn on a face at z, centred at (x, y), l by h.
function skRect(b: Batch, x: number, y: number, z: number, l: number, h: number) { for (const s of [-1, 1]) { skStroke(b, [x - l / 2, y + s * h / 2, z], [x + l / 2, y + s * h / 2, z], 0.02); skStroke(b, [x + s * l / 2, y - h / 2, z], [x + s * l / 2, y + h / 2, z], 0.02); } }
// A strip of tape along a top at height y, l long.
function skTape(b: Batch, x: number, y: number, z: number, l: number) { for (const s of [-1, 1]) skStroke(b, [x - l / 2, y, z + s * 0.04], [x + l / 2, y, z + s * 0.04], 0.01); }
// Squiggled lettering on a face at z, from x along `len`, `h` tall.
function skSquiggle(b: Batch, x: number, y: number, z: number, len: number, h: number) { for (let a = 0, k = 0; a < len - 0.04; a += 0.05, k++) { const t = k % 3 === 1 ? h : h * 0.55; skStroke(b, [x + a, y, z], [x + a + 0.02, y + t, z], 0.01); skStroke(b, [x + a + 0.02, y + t, z], [x + a + 0.05, y, z], 0.01); } }
// A hoop round an upright drum at (x, y, z), radius r; and a ring round an axis along z.
function skHoop(b: Batch, x: number, y: number, z: number, r: number) { if (r <= 0) return; for (let i = 0; i < 14; i++) { const a0 = i / 14 * Math.PI * 2, a1 = (i + 1) / 14 * Math.PI * 2; skStroke(b, [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], 0.015); } }
function skRingZ(b: Batch, x: number, y: number, z: number, r: number) { for (let i = 0; i < 14; i++) { const a0 = i / 14 * Math.PI * 2, a1 = (i + 1) / 14 * Math.PI * 2; skStroke(b, [x + Math.cos(a0) * r, y + Math.sin(a0) * r, z], [x + Math.cos(a1) * r, y + Math.sin(a1) * r, z], 0.015); } }
function skHoopZ(b: Batch, x: number, y: number, z: number, r: number) { skRingZ(b, x, y, z, r); }
function skSpiral(b: Batch, x: number, y: number, z: number, r: number) { for (let i = 0; i < 12; i++) { const a0 = i * 0.9, a1 = a0 + 0.9, r0 = r * (0.15 + i * 0.07), r1 = r * (0.15 + (i + 1) * 0.07); skStroke(b, [x + Math.cos(a0) * r0, y + Math.sin(a0) * r0, z], [x + Math.cos(a1) * r1, y + Math.sin(a1) * r1, z], 0.012); } }
// A drop of ink drawn on a face at z, its round foot at (x, y), `r` across.
function skDrop(b: Batch, x: number, y: number, z: number, r: number) { b.box(x, y, z, r * 1.3, r * 1.3, 0.005, SKC.ink); b.boxR(x, y + r * 0.85, z, r * 0.7, r * 0.7, 0.005, SKC.ink, 0, 0, Math.PI / 4); }
// A pencil lying along x on y, `len` long, `r` round: its hexagon's edges drawn, a ferrule's bands at
// its end, its sharpened tip and its lead.
function skPencil(b: Batch, x: number, y: number, z: number, len: number, r = 0.035) {
  const x0 = x - len / 2, x1 = x + len / 2 - r * 3;
  b.cyl((x0 + x1) / 2, y + r, z, r, x1 - x0, SKC.paper, 6, 0, Math.PI / 2);
  b.cone(x1 + r * 1.5, y + r, z, r, r * 3, SKC.paper, 6, 0, 0, -Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; skStroke(b, [x0, y + r + Math.cos(a) * r, z + Math.sin(a) * r], [x1, y + r + Math.cos(a) * r, z + Math.sin(a) * r], Math.max(0.008, r * 0.15)); }
  for (const k of [0.04, 0.08]) skRingZ2(b, x0 + len * k, y + r, z, r * 1.02);
  b.cone(x1 + r * 2.6, y + r, z, r * 0.35, r, SKC.ink, 6, 0, 0, -Math.PI / 2);
}
function skRingZ2(b: Batch, x: number, y: number, z: number, r: number) { for (let i = 0; i < 8; i++) { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; skStroke(b, [x, y + Math.cos(a0) * r, z + Math.sin(a0) * r], [x, y + Math.cos(a1) * r, z + Math.sin(a1) * r], Math.max(0.008, r * 0.15)); } }

// The pop-up city's goods are things a six-year-old made for the kindergarten collage
// (city-popup/popup-collage.ts): flat colours from its construction paper (KG), every carton
// (pcBox) traced round its twelve edges in fat black crayon, and the bigger cartons with a star, a
// heart or a spot cut out and glued on both long sides (pcGlue).
const PCG = { kraft: 0xd8a050, red: KG.red, teal: KG.green, blue: KG.blue, mustard: KG.yellow, pink: KG.pink, sky: KG.sky, sage: KG.lime,
  lilac: KG.purple, mint: 0x7fdcc0, terracotta: KG.orange, wine: KG.purple, navy: KG.blue, green: KG.green, trim: KG.white, gold: KG.yellow, lead: KG.black, leaf: KG.green };
const PC_EDGE = 0.022;
// A carton l x h x w whose bottom centre is (x, y, z), its edges drawn round in crayon (a thinner
// line on a thin sheet, so the line does not hide it).
function pcBox(b: Batch, x: number, y: number, z: number, l: number, h: number, w: number, col: number) {
  const e = Math.min(PC_EDGE, h * 0.15), E = KG.black;
  b.box(x, y + h / 2, z, l, h, w, col);
  for (const yy of [y + e / 2, y + h - e / 2]) for (const s of [-1, 1]) { b.box(x, yy, z + s * w / 2, l + e, e, e, E); b.box(x + s * l / 2, yy, z, e, e, w + e, E); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * l / 2, y + h / 2, z + sz * w / 2, e, h, e, E);
}
// A heart of radius 1 about (0, 0), in (u, v), point down.
const PC_HEART = Array.from({ length: 16 }, (_, i) => { const t = i * Math.PI * 2 / 16; return [Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.1]; });
// A shape cut out and glued on both long (z) sides of the carton pcBox draws with the same
// arguments: a star (kind 0), a heart (1) or a spot (2) in colour `col`, as big as the side allows.
function pcGlue(b: Batch, x: number, y: number, z: number, l: number, h: number, w: number, col: number, kind: number) {
  const r = Math.min(l, h) * 0.36, cv = y + h / 2, rnd = mulberry32(Math.round(x * 97 + y * 13) + kind);
  const pts = kind === 0 ? kgStar(0, 0, r, 0.15) : kind === 1 ? PC_HEART.map(([u, v]) => [u * r, v * r]) : kgDisc(rnd, 0, 0, r * 0.8, 10, 0.04);
  for (const s of [-1, 1]) kgCut(b, [x, cv, z + s * (w / 2 + 0.004)], [1, 0, 0], [0, 1, 0], pts, 0.006, col);
}
// A triangle of paper seen from both sides.
function pcTri(b: Batch, p: SkP, q: SkP, r: SkP, col: number) {
  const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
  const n: [number, number, number] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], col, n);
  b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], col, [-n[0], -n[1], -n[2]]);
}
// A round paper lantern r across and h tall between its caps, standing at (x, y, z): ribbed in white.
const PC_LANTERN = [[0.5, 0], [0.85, 0.15], [1, 0.5], [0.85, 0.85], [0.5, 1]] as const;
function pcLantern(b: Batch, x: number, y: number, z: number, r: number, h: number, col: number) {
  b.cyl(x, y + 0.02, z, r * 0.45, 0.04, PCG.lead, 8);
  b.lathe("pcLantern", PC_LANTERN, x, y + 0.04, z, r, h, col, 10);
  for (const [k, f] of [[0.3, 0.92], [0.5, 1], [0.7, 0.92]]) b.cyl(x, y + 0.04 + h * k, z, r * f + 0.006, 0.012, PP_EDGE_WHITE, 10);
  b.cyl(x, y + 0.06 + h, z, r * 0.45, 0.04, PCG.lead, 8);
}
// A sweet in a twisted wrapper lying along x, its middle at (x, y, z): a fat body banded in white, and
// the wrapper fanned out from a twist at either end.
function pcSweet(b: Batch, x: number, y: number, z: number, r: number, col: number) {
  b.cyl(x, y, z, r, r * 2.2, col, 8, 0, Math.PI / 2);
  b.cyl(x, y, z, r + 0.003, r * 0.5, PP_EDGE_WHITE, 8, 0, Math.PI / 2);
  for (const s of [-1, 1]) b.cone(x + s * r * 1.8, y, z, r * 0.9, r * 1.4, col, 6, 0, 0, s * Math.PI / 2);
}
// A closed paper umbrella lying along x, its shaft's axis at (x, y, z): the furled canopy tapering
// to its tip at +x, a white tie round it, and the shaft and crook behind.
function pcUmbrella(b: Batch, x: number, y: number, z: number, col: number) {
  b.cone(x + 0.2, y, z, 0.055, 0.6, col, 6, 0, 0, -Math.PI / 2);
  b.cyl(x + 0.52, y, z, 0.008, 0.06, PCG.lead, 5, 0, Math.PI / 2);
  b.cyl(x + 0.05, y, z, 0.04, 0.025, PP_EDGE_WHITE, 6, 0, Math.PI / 2);
  b.cyl(x - 0.25, y, z, 0.012, 0.3, PCG.lead, 5, 0, Math.PI / 2);
  b.cyl(x - 0.43, y, z, 0.018, 0.08, 0xb07a45, 6, 0, Math.PI / 2);
  b.box(x - 0.475, y - 0.03, z, 0.02, 0.07, 0.03, 0xb07a45);
}

export const GOODS_SET: Record<string, CargoBuild> = {
  ...SCIFI_GOODS,
  ...SURREAL_GOODS,
  // ---- common ----
  boxes: { build: (b, x, y, z, i) => carton(b, x, y, z, 0.55, 0.42 - (i % 2) * 0.08, 0.45) },
  // (A steel water tower as it is in the hands. It is drawn on the skyline too, many times as big: src/crewodd.ts.)
  waterTower: { build: (b, x, y, z) => {
    const STEEL = 0x5c6f78, TANK = 0xc9cfcb;
    for (const [i, k] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) b.cyl(x + i * 0.1, y + 0.17, z + k * 0.1, 0.012, 0.35, STEEL, 5, -k * 0.09, i * 0.09);
    for (const h of [0.11, 0.24]) for (const s of [-1, 1]) { const o = s * (0.12 - h * 0.11), l = 0.22 - h * 0.2; b.box(x + o, y + h, z, 0.011, 0.011, l, STEEL); b.box(x, y + h, z + o, l, 0.011, 0.011, STEEL); }
    b.cyl(x, y + 0.17, z, 0.018, 0.35, STEEL, 6); b.cyl(x, y + 0.345, z, 0.17, 0.022, STEEL, 14);
    b.cyl(x, y + 0.475, z, 0.15, 0.25, TANK, 14); b.cyl(x, y + 0.46, z, 0.1525, 0.05, 0x9c3b30, 14);
    b.cone(x, y + 0.665, z, 0.17, 0.14, 0x7d3a32, 14); b.ico(x, y + 0.745, z, 0.022, STEEL);
  } },
  // (The other things on the skyline. Each is 0.3 to 0.34 m wide from 0.3 to 0.5 m up, where the hands take it.)
  farLighthouse: { build: (b, x, y, z) => {
    const WHITE = 0xe4e2d8, RED = 0x9c3b30, IRON = 0x3c4248;
    for (let i = 0; i < 5; i++) b.cyl(x, y + 0.055 + i * 0.1, z, 0.168 - i * 0.007, 0.11, i % 2 ? RED : WHITE, 14);
    b.cyl(x, y + 0.52, z, 0.168, 0.022, IRON, 14); b.cyl(x, y + 0.585, z, 0.085, 0.11, 0xf2dc9a, 10);
    for (let i = 0; i < 6; i++) b.cyl(x + 0.088 * Math.cos(i * Math.PI / 3), y + 0.585, z + 0.088 * Math.sin(i * Math.PI / 3), 0.006, 0.11, IRON, 4);
    b.cone(x, y + 0.69, z, 0.115, 0.1, RED, 12); b.ico(x, y + 0.752, z, 0.02, IRON); b.box(x - 0.166, y + 0.06, z, 0.012, 0.11, 0.06, IRON);
  } },
  farBelfry: { build: (b, x, y, z) => {
    const STONE = 0xb9ae98, DARK = 0x3a3f45, LEAD = 0x5a6670, FACE = 0xefe9d6;
    b.box(x, y + 0.255, z, 0.3, 0.45, 0.3, STONE); b.box(x, y + 0.03, z, 0.33, 0.06, 0.33, 0xa79c86); b.box(x, y + 0.49, z, 0.335, 0.025, 0.335, 0xa79c86);
    for (const [i, k] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const w = i ? 0.008 : 0.12, d = i ? 0.12 : 0.008;
      b.box(x + i * 0.152, y + 0.38, z + k * 0.152, w, 0.12, d, FACE); b.box(x + i * 0.157, y + 0.4, z + k * 0.157, i ? 0.006 : 0.01, 0.045, i ? 0.01 : 0.006, DARK); b.box(x + i * 0.157, y + 0.38, z + k * 0.157, i ? 0.006 : 0.05, 0.01, i ? 0.05 : 0.006, DARK);
      b.box(x + i * 0.152, y + 0.17, z + k * 0.152, i ? 0.008 : 0.05, 0.13, i ? 0.05 : 0.008, DARK);
      b.box(x + (i + k) * 0.115, y + 0.545, z + (k - i) * 0.115, 0.04, 0.1, 0.04, STONE);
    }
    b.cone(x, y + 0.505 + 0.035, z, 0.045, 0.07, 0xc79a3e, 8); b.box(x, y + 0.6, z, 0.29, 0.02, 0.29, STONE); b.cone(x, y + 0.685, z, 0.195, 0.15, LEAD, 4, 0, Math.PI / 4); b.ico(x, y + 0.762, z, 0.016, 0xc79a3e);
  } },
  farWindmill: { build: (b, x, y, z) => {
    const BOARD = 0xd8d3c4, CAP = 0x4c5a52, SAIL = 0xeee9dc, WOOD = 0x6b5138;
    b.cyl(x, y + 0.09, z, 0.168, 0.18, 0x9a6a50, 8); b.cyl(x, y + 0.28, z, 0.156, 0.2, BOARD, 8); b.cyl(x, y + 0.46, z, 0.146, 0.16, BOARD, 8); b.cyl(x, y + 0.185, z, 0.17, 0.015, WOOD, 8);
    b.cone(x, y + 0.6, z, 0.16, 0.13, CAP, 8); b.box(x - 0.14, y + 0.57, z, 0.05, 0.022, 0.022, WOOD);
    // (Its sails stand still, as they would from so far off.)
    for (const s of [-1, 1]) { b.box(x - 0.163, y + 0.57 + s * 0.1, z, 0.008, 0.2, 0.014, WOOD); b.box(x - 0.163, y + 0.57, z + s * 0.085, 0.008, 0.014, 0.17, WOOD); b.box(x - 0.166, y + 0.57 + s * 0.12, z + s * 0.03, 0.004, 0.15, 0.045, SAIL); b.box(x - 0.166, y + 0.57 - s * 0.03, z + s * 0.1, 0.004, 0.045, 0.13, SAIL); }
  } },
  parcels: { build: (b, x, y, z, i) => carton(b, x, y, z, 0.42, 0.3, 0.36, vpick([CK.red, CK.blue, CK.yellow], i)) },
  pallets: { build: (b, x, y, z) => {
    pallet(b, x, y, z); b.box(x, y + 0.6, z, 1.12, 0.92, 0.94, 0xd9dcd2);
    for (const yy of [0.35, 0.65, 0.95]) b.box(x, y + yy, z, 1.13, 0.01, 0.95, 0xb8bcb4);
  } },
  carTires: { build: (b, x, y, z) => {
    b.cyl(x, y + 0.33, z, 0.33, 0.22, CK.black, 12, Math.PI / 2); b.cyl(x, y + 0.33, z, 0.17, 0.23, 0xb8bcc2, 8, Math.PI / 2);
  } },
  // A bolt of knitting is a fat roll of striped knit on its edge, wound in the works' dyes.
  knitwear: { build: (b, x, y, z, i) => {
    const pair = vpick([[CK.pink, CK.white], [0x6fe0e8, CK.white], [0xf2c230, CK.red], [CK.pink, 0x6fe0e8]], i);
    for (let k = 0; k < 5; k++) b.cyl(x, y + 0.4, z - 0.44 + k * 0.22, 0.4 - (k % 2) * 0.01, 0.222, pair[k % 2], 12, Math.PI / 2, 0, k * 0.26);
    b.cyl(x, y + 0.4, z, 0.08, 1.12, 0x6b4a2c, 6, Math.PI / 2);
  } },
  // ---- the whimsy city's wonders (cargo.ts WHIMSY_CARGO) ----
  // Bottled rainbows are a pale crate of six jars, each a rainbow in bands under a cork.
  rainbowJars: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.08, z, 0.5, 0.16, 0.4, vpick([0xfff3dc, 0xffd9e0, 0xd8f4ff], i));
    b.box(x, y + 0.155, z, 0.52, 0.03, 0.42, vpick([0xff7fb5, 0x6fe0e8, 0xf2c230], i));
    const bands = [0xe8333a, 0xff9a2e, 0xf2c230, 0x5fd3a0, 0x4f9cf0, 0x9a6cf0];
    for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) {
      const jx = x - 0.15 + a * 0.15, jz = z - 0.09 + c * 0.18;
      for (let k = 0; k < 6; k++) b.cyl(jx, y + 0.135 + k * 0.03 + 0.015, jz, 0.055 - (k % 2) * 0.002, 0.03, bands[(k + a + c + i) % 6], 8);
      b.cyl(jx, y + 0.33, jz, 0.045, 0.06, 0xa47a4a, 6);
    }
  } },
  // Giant lollipops are three swirled discs on sticks standing in a striped tub.
  lollipops: { build: (b, x, y, z, i, loose) => {
    b.cyl(x, y + 0.13, z, 0.2, 0.26, vpick([0xff7fb5, 0x6fe0e8, 0xf2c230], i), 10);
    b.cyl(x, y + 0.24, z, 0.21, 0.05, CK.white, 10);
    if (!loose) for (let k = 0; k < 3; k++) lollipop(b, x, y, z, i, k);
  }, loose: { n: 3, at: () => [0, 0.2, 0], build: (b, k, i) => lollipop(b, 0, -0.2, 0, i, k) } },
  // Cloud cushions are a puffy cloud, white with a blush of colour underneath.
  cloudCushions: { build: (b, x, y, z, i) => {
    const under = vpick([0xffd9e0, 0xd8f4ff, 0xfff3c8], i);
    b.ico(x, y + 0.13, z, 0.26, under, 0.5);
    for (const [dx, dy, dz, r] of [[-0.2, 0.2, 0.02, 0.17], [0.01, 0.25, -0.04, 0.2], [0.21, 0.19, 0.03, 0.15], [-0.04, 0.2, 0.13, 0.13], [0.07, 0.17, -0.15, 0.12]] as const)
      b.ico(x + dx, y + dy, z + dz, r, 0xfffdf8, 0.9);
  } },
  // Wind-up toys are a striped crate with a big brass key on top and a tin toy peeping out.
  windupToys: { build: (b, x, y, z, i) => {
    const c = vpick([0x9a6cf0, 0x1fb5b0, 0xff5a4e], i);
    b.box(x, y + 0.14, z, 0.5, 0.28, 0.45, c);
    for (const dx of [-0.17, 0, 0.17]) b.box(x + dx, y + 0.15, z, 0.06, 0.28, 0.47, 0xfff3dc);   // (these are bands round it, clearly proud: a hair off its faces flickers)
    b.cyl(x, y + 0.31, z, 0.03, 0.08, 0xd4af37, 6);
    b.box(x, y + 0.38, z, 0.04, 0.08, 0.26, 0xd4af37);
    for (const dz of [-0.1, 0.1]) b.cyl(x, y + 0.38, z + dz, 0.06, 0.04, 0xd4af37, 8, Math.PI / 2);
  } },
  // Balloon bunches are three balloons on ribbons over a little weight.
  balloons: { build: (b, x, y, z, i, loose) => {
    b.box(x, y + 0.06, z, 0.16, 0.12, 0.16, 0xd4af37);
    if (!loose) for (let k = 0; k < 3; k++) balloon(b, x, y, z, i, k);
  }, loose: { n: 3, at: () => [0, 0.12, 0], build: (b, k, i) => balloon(b, 0, -0.12, 0, i, k) } },
  // A music box is a little lacquered box, its lid ajar, with a gold crank on its side.
  musicBoxes: { build: (b, x, y, z, i) => {
    const c = vpick([0xd83a9a, 0x2b3f8a, 0x1fb5b0, 0xff9a2e], i);
    b.box(x, y + 0.08, z, 0.36, 0.16, 0.26, c);
    b.box(x - 0.02, y + 0.162, z, 0.32, 0.006, 0.22, 0xfff3dc);
    b.boxR(x + 0.02, y + 0.21, z, 0.36, 0.03, 0.26, c, 0, 0, 0.3);
    b.box(x, y + 0.085, z + 0.134, 0.3, 0.02, 0.006, 0xd4af37);
    b.box(x - 0.12, y + 0.09, z - 0.145, 0.03, 0.03, 0.03, 0xd4af37); b.box(x - 0.12, y + 0.12, z - 0.155, 0.02, 0.06, 0.02, 0xd4af37);
  } },
  // A sack of gumdrops is a striped sack tied at the neck, a heap of gumdrops spilling over its top.
  gumdrops: { build: (b, x, y, z, i) => {
    const [c0, c1] = vpick([[0xff7fb5, 0xfff3dc], [0x6fe0e8, 0xfff3dc], [0xf2c230, 0xff5a4e]], i);
    b.lathe("sack", SACK, x, y, z, 0.21, 0.4, c0, 10, i);
    for (const yy of [0.1, 0.24]) b.tubeSeg(x, y + yy, z, 0.212, 0.05, c1, 10);
    b.cyl(x, y + 0.41, z, 0.11, 0.04, 0xa47a4a, 8);
    const drops = [0xe8333a, 0x5fd3a0, 0xf2c230, 0x9a6cf0, 0xff9a2e];
    [[0, 0.46, 0], [-0.08, 0.43, 0.05], [0.08, 0.43, -0.04], [0.02, 0.43, 0.09]].forEach(([dx, dy, dz], k) => b.lathe("gumdrop", [[0, 0], [1, 0.1], [0.8, 0.6], [0, 1]], x + dx, y + dy, z + dz, 0.06, 0.1, drops[(k + i) % drops.length], 7, k));
  } },
  // A crate of fizzy pop is a shallow crate of six bulbous bottles, each a colour under a red cap.
  fizzPop: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.07, z, 0.46, 0.14, 0.32, vpick([0x1fb5b0, 0xff9a2e, 0xd83a9a], i));
    for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) {
      const bx = x - 0.14 + a * 0.14, bz = z - 0.075 + c * 0.15, col = vpick([0xa6e05a, 0xff7fb5, 0x6fe0e8, 0xfbe58a], a + c * 3 + i);
      b.lathe("fizzBottle", [[0, 0], [0.8, 0.12], [1, 0.4], [0.4, 0.75], [0.3, 1]], bx, y + 0.08, bz, 0.06, 0.28, col, 7, a);
      b.cyl(bx, y + 0.37, bz, 0.025, 0.04, 0xe8333a, 6);
    }
  } },
  // A basket of yarn is a round wicker basket heaped with balls of wool, a knitting needle stuck through.
  yarnBalls: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.1, z, 0.2, 0.2, 0xc8964a, 10); b.tubeSeg(x, y + 0.2, z, 0.21, 0.03, 0xa47a4a, 10);
    const wool = [0xff5a4e, 0x6fe0e8, 0xf2c230, 0x9a6cf0, 0x5fd3a0, 0xff7fb5];
    [[-0.08, 0.25, -0.06], [0.08, 0.25, 0.06], [0.07, 0.25, -0.08], [-0.06, 0.27, 0.08], [0, 0.33, 0]].forEach(([dx, dy, dz], k) => b.ico(x + dx, y + dy, z + dz, 0.085, wool[(k + i) % wool.length], 1, k));
    b.boxR(x + 0.03, y + 0.38, z, 0.012, 0.012, 0.42, 0xfff3dc, 0.5, 0.3, 0);
  } },
  // A crate of springs is a slatted crate with fat coiled springs boinging out of its top.
  springs: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.13, z, 0.48, 0.26, 0.38, 0xd6b07a);
    for (const yy of [0.06, 0.2]) b.box(x, y + yy, z, 0.49, 0.04, 0.39, 0xb88e5a);
    for (const [dx, dz] of [[-0.12, -0.08], [0.12, 0.08], [0.02, -0.02]]) for (let k = 0; k < 4; k++) b.tubeSeg(x + dx, y + 0.28 + k * 0.045, z + dz, 0.06, 0.02, vpick([0xc0c4c8, 0xd4af37], i + k), 8);
  } },
  // Snorkberry jam is a crate of four fat jars of purple jam, their lids tied in gingham.
  jamJars: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.05, z, 0.4, 0.1, 0.4, 0xfff3dc);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const jx = x + sx * 0.095, jz = z + sz * 0.095;
      b.cyl(jx, y + 0.18, jz, 0.08, 0.18, vpick([0x6a3a9a, 0xd83a9a, 0x9a3a6a], i + sx + sz), 9);
      b.cyl(jx, y + 0.29, jz, 0.09, 0.04, vpick([0xff5a4e, 0x1fb5b0], i), 9);
    }
  } },
  // A tray of buns is a stack of three trays of iced buns, each with a cherry on top.
  buns: { build: (b, x, y, z, i) => {
    for (let t = 0; t < 2; t++) {
      const ty = y + t * 0.14;
      b.box(x, ty + 0.015, z, 0.5, 0.03, 0.36, 0xc0c4c8);
      for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) {
        const bx = x - 0.15 + a * 0.15, bz = z - 0.08 + c * 0.16;
        b.lathe("bun", WH_BUN, bx, ty + 0.03, bz, 0.065, 0.08, 0xe0a060, 7, a);
        b.lathe("bun", WH_BUN, bx, ty + 0.07, bz, 0.055, 0.04, vpick([0xff7fb5, 0xfff3dc, 0x6fe0e8], a + c + i), 7, c);
        if (t === 1) b.ico(bx, ty + 0.12, bz, 0.018, 0xe8333a);
      }
    }
  } },
  // A basket of snorkberries is a low basket heaped with big round berries, blue and violet, with a
  // curly leaf.
  snorkberries: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.08, z, 0.46, 0.16, 0.36, 0xc8964a); b.box(x, y + 0.165, z, 0.47, 0.02, 0.37, 0xa47a4a);
    for (const [dx, dz] of [[-0.13, -0.08], [0, -0.09], [0.13, -0.07], [-0.12, 0.08], [0.01, 0.08], [0.13, 0.09], [0.05, 0]]) b.ico(x + dx, y + 0.21, z + dz, 0.07, vpick([0x4f9cf0, 0x9a6cf0, 0x2b3f8a], i + Math.round(dx * 40 + dz * 30)), 0.9);
    b.boxR(x - 0.05, y + 0.3, z, 0.14, 0.01, 0.07, 0x5fd3a0, 0.3, 0, 0.4);
  } },
  // Trufflunk tufts are a bundle of three soft pom-poms of fluff, tied with a ribbon.
  trufflunkTufts: { build: (b, x, y, z, i) => {
    const col = vpick([0xff7fb5, 0xff9a2e, 0xf2c230, 0x9a6cf0, 0x6fe0e8], i);
    b.lathe("pomPom", WH_PUFF_P, x - 0.15, y, z, 0.17, 0.32, col, 8, i);
    b.lathe("pomPom", WH_PUFF_P, x + 0.15, y, z, 0.16, 0.3, col, 8, i + 1);
    b.lathe("pomPom", WH_PUFF_P, x, y + 0.18, z, 0.18, 0.32, col, 8, i + 2);
    b.box(x, y + 0.2, z, 0.06, 0.06, 0.38, 0xfff3dc);
  } },
  // A barrel of bubbles is a striped barrel on its side, bubbles foaming out of its bung.
  bubbleBarrels: { build: (b, x, y, z, i) => {
    const [c0, c1] = vpick([[0x6fe0e8, 0xfff3dc], [0xff7fb5, 0xfff3dc], [0x9a6cf0, 0xfbe58a]], i);
    b.lathe("barrel", BARREL, x, y + 0.28, z - 0.33, 0.28, 0.66, c0, 12, 0, Math.PI / 2);
    for (const [t, r] of [[0.15, 0.262], [0.5, 0.284], [0.85, 0.262]]) b.cyl(x, y + 0.28, z - 0.33 + t * 0.66, r + 0.006, 0.05, c1, 12, Math.PI / 2);
    for (const s of [-1, 1]) b.cyl(x, y + 0.28, z + s * 0.326, 0.2, 0.008, c1, 12, Math.PI / 2);
    for (const [dx, dy, dz, r] of [[0.04, 0.12, 0.33, 0.05], [0.1, 0.2, 0.35, 0.035], [0.03, 0.27, 0.37, 0.025]]) b.ico(x + dx, y + 0.28 + dy - 0.1, z + dz, r, 0xeaf8ff, 1, dx);
  } },
  // A hat stack is three tall striped hats, one on another, the top one tipped.
  hatStacks: { build: (b, x, y, z, i) => {
    let yy = y;
    for (let k = 0; k < 3; k++) {
      const [c0, c1] = vpick([[0xe8333a, 0xfff3dc], [0x1fb5b0, 0xfff3dc], [0x9a6cf0, 0xf2c230], [0x2a2440, 0xff7fb5]], i + k);
      b.cyl(x, yy + 0.015, z, 0.18 - k * 0.02, 0.03, c0, 10);
      b.cyl(x, yy + 0.14, z, 0.12 - k * 0.015, 0.22, c1, 10);
      b.cyl(x, yy + 0.08, z, 0.123 - k * 0.015, 0.05, c0, 10);
      yy += 0.28;
    }
  } },
  // A cuckoo clock is a little carved house of a clock, its face white, its pendulum and weights below.
  cuckooClocks: { build: (b, x, y, z, i) => {
    const wood = vpick([0x8a5a32, 0xd83a9a, 0x1fb5b0], i);
    b.box(x, y + 0.18, z, 0.22, 0.24, 0.16, wood);
    b.prism(x, y + 0.35, z, 0.3, 0.1, 0.2, 0xe8333a);
    b.cyl(x, y + 0.2, z + 0.082, 0.07, 0.01, 0xfff3dc, 10, Math.PI / 2);
    b.box(x, y + 0.2, z + 0.088, 0.008, 0.06, 0.004, 0x2a2440);
    b.box(x, y + 0.03, z, 0.02, 0.06, 0.02, 0xd4af37); b.ico(x, y + 0.01, z, 0.03, 0xd4af37);
  } },
  // A crate of doodads is a crate stencilled with a question mark, odd bits poking out of its top.
  doodads: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.15, z, 0.46, 0.3, 0.4, vpick([0x9a6cf0, 0xff9a2e, 0x5fd3a0], i));
    b.box(x, y + 0.31, z, 0.47, 0.02, 0.41, 0xfff3dc);
    b.box(x, y + 0.17, z + 0.201, 0.12, 0.04, 0.004, 0xfff3dc); b.box(x + 0.05, y + 0.12, z + 0.201, 0.03, 0.1, 0.004, 0xfff3dc); b.box(x, y + 0.05, z + 0.201, 0.03, 0.03, 0.004, 0xfff3dc);
    b.cyl(x - 0.1, y + 0.37, z, 0.04, 0.1, 0xd4af37, 6); b.ico(x + 0.1, y + 0.36, z + 0.05, 0.05, 0xe8333a); b.boxR(x + 0.02, y + 0.36, z - 0.08, 0.14, 0.03, 0.03, 0x4f9cf0, 0, 0.5, 0.4);
  } },
  // A kite is a diamond in two colours on its cross spars, with a bowed tail.
  kites: { build: (b, x, y, z, i) => {
    const [c0, c1] = vpick([[0xe8333a, 0xf2c230], [0x1fb5b0, 0xff7fb5], [0x9a6cf0, 0xfbe58a]], i), cy = y + 0.52;
    const pts: [number, number][] = [[0, 0.36], [0.28, 0], [0, -0.48], [-0.28, 0]];
    for (let k = 0; k < 4; k++) {
      const [a0, h0] = pts[k], [a1, h1] = pts[(k + 1) % 4], c = k % 2 ? c0 : c1;
      for (const s of [-1, 1]) b.tri(x + s * 0.01, cy, z, x + s * 0.01, cy + h0, z + a0, x + s * 0.01, cy + h1, z + a1, c, [s, 0, 0]);
    }
    for (let k = 0; k < 3; k++) b.box(x, y + 0.02 + k * 0.012, z + (k - 1) * 0.06, 0.02, 0.02, 0.06, vpick([0xff7fb5, 0x6fe0e8, 0xf2c230], k + i));
    b.box(x, y + 0.03 + 0.005, z, 0.012, 0.012, 0.012, 0x2a2440);
  } },
  // An upside-down cake stands on its point: a tiered cake, widest at the top, iced in stripes.
  upsideCake: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.02, z, 0.1, 0.04, 0xfff3dc, 10);
    const ic = vpick([0xff7fb5, 0x6fe0e8, 0xfbe58a], i);
    [[0.1, 0.12], [0.16, 0.14], [0.24, 0.16]].reduce((yy, [r, h], k) => { b.cyl(x, yy + h / 2, z, r, h, k % 2 ? 0xfff3dc : ic, 12); return yy + h; }, y + 0.04);
    b.ico(x, y + 0.5, z, 0.05, 0xe8333a);
  } },
  // A very long scarf is a great rolled coil of striped knitting, its end trailing down.
  longScarf: { build: (b, x, y, z, i) => {
    const [c0, c1] = vpick([[0xe8333a, 0xfff3dc], [0x1fb5b0, 0xf2c230], [0x9a6cf0, 0xff7fb5]], i);
    for (let k = 0; k < 8; k++) b.cyl(x - 0.7 + k * 0.2, y + 0.25, z, 0.24, 0.2, k % 2 ? c1 : c0, 10, 0, Math.PI / 2, k * 0.4);
    for (const s of [-1, 1]) b.ico(x + s * 0.82, y + 0.25, z, 0.08, c1);
  } },
  // A snoozing snuffleump is a round furry beast curled up asleep, its nightcap over one eye.
  snuffleump: { build: (b, x, y, z, i) => {
    const fur = vpick([0xff9a2e, 0x9a6cf0, 0xff7fb5], i);
    b.lathe("pomPom", WH_PUFF_P, x - 0.05, y, z, 0.42, 0.66, fur, 10, i);
    b.ico(x + 0.36, y + 0.32, z, 0.2, fur, 0.9);
    b.ico(x + 0.52, y + 0.3, z, 0.08, 0xfff3dc, 0.8);
    for (const s of [-1, 1]) { b.box(x + 0.5, y + 0.38, z + s * 0.08, 0.02, 0.012, 0.06, 0x2a2440); b.ico(x + 0.3, y + 0.5, z + s * 0.12, 0.06, fur, 1.4); }
    b.cone(x + 0.3, y + 0.56, z, 0.13, 0.32, 0x1fb5b0, 8, 0, 0, -0.7); b.ico(x + 0.47, y + 0.68, z, 0.04, 0xfff3dc);
    b.cone(x - 0.48, y + 0.18, z, 0.08, 0.4, fur, 6, 0, 0, 1.2);
  } },
  // A sack of sugar is a plain white sack tied at the neck, its sugar-lump mark in blue.
  sugarSacks: { build: (b, x, y, z, i) => {
    b.lathe("sack", SACK, x, y, z, 0.2, 0.4, vpick([0xf8f4ec, 0xeee8dc], i), 10, i);
    b.lathe("sackLip", SACK_LIP, x, y + 0.38, z, 0.12, 0.06, vpick([0xf8f4ec, 0xeee8dc], i), 8);
    b.box(x, y + 0.2, z + 0.196, 0.1, 0.1, 0.006, 0x2b3f8a);
  } },
  // A bale of wool is a square bale of cream fleece bound in two cords.
  woolBales: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.21, z, 0.6, 0.42, 0.44, vpick([0xf4ecd8, 0xe8dcc0], i));
    for (const dx of [-0.16, 0.16]) b.box(x + dx, y + 0.21, z, 0.03, 0.43, 0.45, 0x8a6a48);
  } },
  // A crate of empty jars is a crate of glassy jars in rows, their mouths open.
  glassJars: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.06, z, 0.46, 0.12, 0.36, vpick([0xd6b07a, 0xcda36a], i));
    for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) b.cyl(x - 0.14 + a * 0.14, y + 0.18, z - 0.08 + c * 0.16, 0.06, 0.2, 0xcfeef4, 8);
  } },
  // ---- the sketch city's goods (cargo.ts INK_CARGO), drawn for line: paper, with their ink as
  // thin strokes (skStroke), the crew's material drawing them flat there (sketch.ts applySketchTone) ----
  // (The comics' slabs staggered 2 cm: at 1 a slab's edge strokes lay in the next's face.)
  comicBundles: { build: (b, x, y, z) => { for (let i = 0; i < 3; i++) skSlab(b, x + (i - 1) * 0.02, y + i * 0.08, z, 0.3, 0.08, 0.24); skTie(b, x, y, z, 0.34, 0.24, 0.26); skPanels(b, x, y + 0.245, z, 0.3, 0.22); } },
  newspapers: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.42, 0.26, 0.3); skTie(b, x, y, z, 0.42, 0.26, 0.3); for (let i = 0; i < 3; i++) skStroke(b, [x - 0.15, y + 0.265, z - 0.08 + i * 0.07], [x + (i ? 0.1 : 0.15), y + 0.265, z - 0.08 + i * 0.07], i ? 0.012 : 0.03); } },
  pencilCrates: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.6, 0.3, 0.4); for (const k of [-0.1, 0.1]) skStroke(b, [x - 0.3, y + 0.15 + k, z - 0.205], [x + 0.3, y + 0.15 + k, z - 0.205], 0.012); skPencil(b, x, y + 0.31, z, 0.5); } },
  inkBottles: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.45, 0.25, 0.35); for (const dx of [-0.12, 0.12]) for (const dz of [-0.09, 0.09]) { b.cyl(x + dx, y + 0.29, z + dz, 0.05, 0.1, SKC.ink, 6); b.cyl(x + dx, y + 0.35, z + dz, 0.025, 0.04, SKC.ink, 5); } } },
  inkDrums: { build: (b, x, y, z) => { b.cyl(x, y + 0.45, z, 0.3, 0.9, SKC.paper, 12); for (const h of [0.05, 0.3, 0.6, 0.85]) skHoop(b, x, y + h, z, 0.305); skDrop(b, x, y + 0.45, z - 0.305, 0.12); } },
  paperReams: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.45, 0.3, 0.32); skStroke(b, [x - 0.12, y + 0.08, z - 0.165], [x + 0.12, y + 0.08, z - 0.165], 0.012); skStroke(b, [x - 0.12, y + 0.22, z - 0.165], [x + 0.12, y + 0.22, z - 0.165], 0.012); skStroke(b, [x - 0.12, y + 0.08, z - 0.165], [x - 0.12, y + 0.22, z - 0.165], 0.012); skStroke(b, [x + 0.12, y + 0.08, z - 0.165], [x + 0.12, y + 0.22, z - 0.165], 0.012); } },
  paperRolls: { build: (b, x, y, z) => { b.cyl(x, y + 0.4, z, 0.4, 1.0, SKC.paper, 14, Math.PI / 2); for (const e of [-0.505, 0.505]) { skRingZ(b, x, y + 0.4, z + e, 0.4); skSpiral(b, x, y + 0.4, z + e, 0.36); } skStroke(b, [x, y + 0.8, z - 0.5], [x, y + 0.8, z + 0.5], 0.015); } },
  books: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.5, 0.35, 0.36); skTape(b, x, y + 0.35, z, 0.5); skSquiggle(b, x - 0.15, y + 0.12, z - 0.185, 0.3, 0.08); } },
  sketchbooks: { build: (b, x, y, z) => { for (let i = 0; i < 4; i++) { skSlab(b, x + (i % 2) * 0.015, y + i * 0.06, z, 0.38, 0.055, 0.28); for (let k = 0; k < 6; k++) b.box(x - 0.17 + k * 0.065, y + i * 0.06 + 0.03, z - 0.145, 0.02, 0.03, 0.01, SKC.ink); } } },
  breadTrays: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.6, 0.06, 0.4); for (const dx of [-0.18, 0, 0.18]) { b.ico(x + dx, y + 0.11, z, 0.09, SKC.paper, 0.7); for (const k of [-0.03, 0.03]) skStroke(b, [x + dx + k - 0.02, y + 0.17, z - 0.05], [x + dx + k + 0.02, y + 0.17, z + 0.05], 0.01); } } },
  typeCases: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.5, 0.2, 0.35); for (let k = 1; k < 5; k++) skStroke(b, [x - 0.25 + k * 0.1, y + 0.205, z - 0.17], [x - 0.25 + k * 0.1, y + 0.205, z + 0.17], 0.01); for (let k = 1; k < 3; k++) skStroke(b, [x - 0.25, y + 0.205, z - 0.175 + k * 0.117], [x + 0.25, y + 0.205, z - 0.175 + k * 0.117], 0.01); } },
  easels: { build: (b, x, y, z) => { for (const dx of [-0.25, 0.25]) skStroke(b, [x + dx, y, z], [x, y + 1.6, z], 0.035); skStroke(b, [x, y, z + 0.1], [x, y + 1.5, z], 0.03); skStroke(b, [x - 0.2, y + 0.6, z], [x + 0.2, y + 0.6, z], 0.04); } },
  canvasRolls: { build: (b, x, y, z) => { b.cyl(x, y + 0.125, z, 0.125, 1.2, SKC.paper, 10, Math.PI / 2); for (const e of [-0.605, 0.605]) skRingZ(b, x, y + 0.125, z + e, 0.125); for (const k of [-0.4, 0.4]) skHoopZ(b, x, y + 0.125, z + k, 0.128); } },
  pictureFrames: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.8, 0.6, 0.06); skRect(b, x, y + 0.3, z - 0.035, 0.74, 0.54); skRect(b, x, y + 0.3, z - 0.035, 0.58, 0.4); } },   // (inside its edges: a stroke at the edge had a side in the slab's top's plane)
  masterpiece: { build: (b, x, y, z) => { skSlab(b, x, y, z, 1.6, 1.2, 0.1); skRect(b, x, y + 0.6, z - 0.055, 1.56, 1.16); skRect(b, x, y + 0.6, z - 0.055, 1.3, 0.92); skStroke(b, [x - 0.5, y + 0.3, z - 0.06], [x - 0.15, y + 0.75, z - 0.06], 0.02); skStroke(b, [x - 0.15, y + 0.75, z - 0.06], [x + 0.05, y + 0.5, z - 0.06], 0.02); skStroke(b, [x + 0.05, y + 0.5, z - 0.06], [x + 0.5, y + 0.85, z - 0.06], 0.02); } },
  giantPencil: { build: (b, x, y, z) => { skPencil(b, x, y, z, 3.0, 0.2); } },
  woodPulp: { build: (b, x, y, z) => { skSlab(b, x, y, z, 0.8, 0.6, 0.6); for (const dx of [-0.2, 0.2]) skBand(b, x + dx, y, z, 0.6, 0.6); } },
  cedarSlats: { build: (b, x, y, z) => { skSlab(b, x, y, z, 1.2, 0.3, 0.3); for (let k = 1; k < 4; k++) skStroke(b, [x - 0.6, y + k * 0.075, z - 0.155], [x + 0.6, y + k * 0.075, z - 0.155], 0.01); for (const dx of [-0.35, 0.35]) skBand(b, x + dx, y, z, 0.3, 0.3); } },
  graphiteSacks: { build: (b, x, y, z) => { b.ico(x, y + 0.17, z, 0.25, SKC.paper, 0.7); b.ico(x + 0.18, y + 0.3, z, 0.07, SKC.paper); skStroke(b, [x + 0.12, y + 0.24, z - 0.06], [x + 0.14, y + 0.3, z + 0.06], 0.02); skDrop(b, x - 0.02, y + 0.17, z - 0.24, 0.07); } },
  // ---- the pop-up city's goods (cargo.ts POP_CARGO), in card: pcBox and the helpers beside it ----
  // A bundle of flat-packed boxes is five flat blanks of coloured paper strapped in red.
  flatPackBoxes: { build: (b, x, y, z, i) => {
    const cols = [KG.yellow, KG.orange, KG.sky, KG.lime, KG.pink, PCG.kraft];
    for (let k = 0; k < 5; k++) pcBox(b, x + (k % 2 ? 0.015 : -0.015), y + k * 0.058, z, 0.76, 0.05, 0.54, vpick(cols, i + k));
    for (const dx of [-0.22, 0.22]) b.box(x + dx, y + 0.156, z, 0.05, 0.302, 0.575, KG.red);   // (its foot 5 mm up, clear of the bottom blank's underside)
  } },
  // A crate of paper lanterns is a crate with a star on its sides and two lanterns standing out of its top.
  lanternCrates: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.5, 0.24, 0.4, vpick([PCG.sky, PCG.sage], i)); pcGlue(b, x, y, z, 0.5, 0.24, 0.4, vpick([KG.yellow, KG.red], i), 0);
    pcLantern(b, x - 0.12, y + 0.242, z, 0.1, 0.18, vpick([PCG.red, PCG.mustard], i));
    pcLantern(b, x + 0.12, y + 0.242, z, 0.1, 0.18, vpick([PCG.mustard, PCG.red], i));
  } },
  // A bundle of paper umbrellas is three furled umbrellas tied with a band, two below and one on top.
  umbrellaBundles: { build: (b, x, y, z, i) => {
    const cols = [PCG.red, PCG.teal, PCG.blue, PCG.mustard];
    for (const [dy, dz, k] of [[0.055, -0.06, 0], [0.055, 0.06, 1], [0.145, 0, 2]]) pcUmbrella(b, x - 0.03, y + dy, z + dz, vpick(cols, i + k));
    b.box(x - 0.12, y + 0.1, z, 0.03, 0.2, 0.235, PCG.wine);
  } },
  // A box of folding fans is a flat box with a heart on its sides and an open fan standing on its lid, its slats stepped
  // one behind the next as a real fan's are.
  fanBoxes: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.44, 0.12, 0.3, vpick([PCG.lilac, PCG.sky], i)); pcGlue(b, x, y, z, 0.44, 0.12, 0.3, KG.red, 1);
    const [c0, c1] = vpick([[PCG.pink, PCG.trim], [PCG.red, PCG.mustard]], i), py = y + 0.13;
    for (let k = 0; k < 9; k++) {
      const a = (k / 8 - 0.5) * 2.8;
      ppCard(b, x + Math.sin(a) * 0.11, py + Math.cos(a) * 0.11, z - 0.028 + k * 0.007, 0.05, 0.22, 0.006, k % 2 ? c1 : c0, 0, PP_EDGE_DYED, 0, -a);
    }
    b.ico(x, py, z + 0.04, 0.02, PCG.gold);
  } },
  // A box of origami cranes has a spot on its sides and a big red crane on its lid: its body, its wings raised in a V, and
  // its neck and tail swept up, every piece a flat facet of paper.
  craneBoxes: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.4, 0.16, 0.3, vpick([PCG.mint, PCG.trim], i)); pcGlue(b, x, y, z, 0.4, 0.16, 0.3, vpick([KG.orange, KG.pink], i), 2);
    const c = vpick([PCG.red, PCG.blue, PCG.terracotta], i), y0 = y + 0.162;
    pcTri(b, [x, y0 + 0.005, z], [x + 0.09, y0 + 0.06, z], [x - 0.09, y0 + 0.06, z], c);
    for (const s of [-1, 1]) pcTri(b, [x - 0.05, y0 + 0.065, z], [x + 0.05, y0 + 0.065, z], [x - 0.03, y0 + 0.22, z + s * 0.15], c);
    pcTri(b, [x + 0.05, y0 + 0.05, z], [x + 0.09, y0 + 0.05, z], [x + 0.16, y0 + 0.2, z], c);
    pcTri(b, [x + 0.16, y0 + 0.2, z], [x + 0.14, y0 + 0.185, z], [x + 0.205, y0 + 0.165, z], c);
    pcTri(b, [x - 0.05, y0 + 0.05, z], [x - 0.09, y0 + 0.05, z], [x - 0.18, y0 + 0.19, z], c);
  } },
  // A carton of folded maps has a star on its sides and a map folded in a zigzag lying open on top, its panels in turn
  // green land and pale paper.
  mapCartons: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.5, 0.24, 0.34, vpick([PCG.sky, PCG.blue], i)); pcGlue(b, x, y, z, 0.5, 0.24, 0.34, KG.yellow, 0);
    const y0 = y + 0.245, px = (j: number) => x - 0.2 + j * 0.1, py = (j: number) => y0 + (j % 2 ? 0.1 : 0.008);
    for (let j = 0; j < 4; j++) {
      const dx = px(j + 1) - px(j), dy = py(j + 1) - py(j);
      ppCard(b, (px(j) + px(j + 1)) / 2, (py(j) + py(j + 1)) / 2, z, Math.hypot(dx, dy), 0.006, 0.26, j % 2 ? PCG.trim : PCG.sage, 0, PP_EDGE_DYED, 0, Math.atan2(dy, dx));
    }
  } },
  // A carton of greeting cards has a heart on its sides and one big card standing half open on its lid, a red diamond on its
  // front.
  cardCartons: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.46, 0.18, 0.32, PCG.pink); pcGlue(b, x, y, z, 0.46, 0.18, 0.32, KG.red, 1);
    const col = vpick([PCG.mustard, PCG.sky, PCG.mint], i), y0 = y + 0.182, zs = z + 0.07;
    for (const t of [0.6, Math.PI - 0.6]) ppCard(b, x + 0.09 * Math.cos(t), y0 + 0.11, zs - 0.09 * Math.sin(t), 0.18, 0.22, 0.006, col, t);
    b.boxR(x + 0.09 * Math.cos(0.6) + 0.005 * Math.sin(0.6), y0 + 0.11, zs - 0.09 * Math.sin(0.6) + 0.005 * Math.cos(0.6), 0.07, 0.07, 0.004, PCG.red, 0, 0.6, Math.PI / 4);
  } },
  // A jar of twisted sweets is a pale jar with a red lid and a label band, three big sweets piled
  // on the lid.
  twistSweets: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.12, z, 0.12, 0.24, 0xcfe6e0, 12);
    b.cyl(x, y + 0.11, z, 0.123, 0.07, PCG.trim, 12);
    b.cyl(x, y + 0.265, z, 0.125, 0.05, vpick([PCG.red, PCG.navy], i), 12);
    pcSweet(b, x, y + 0.33, z - 0.045, 0.04, vpick([PCG.mustard, PCG.pink], i));
    pcSweet(b, x, y + 0.33, z + 0.045, 0.04, vpick([PCG.teal, PCG.lilac], i));
    pcSweet(b, x, y + 0.38, z, 0.04, vpick([PCG.pink, PCG.red], i));
  } },
  // A pot of glue is a cream pot with a wine label band, its brush leaning out of it.
  gluePots: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.09, z, 0.11, 0.18, PCG.trim, 12);
    b.cyl(x, y + 0.09, z, 0.113, 0.08, vpick([PCG.wine, PCG.teal], i), 12);
    b.cyl(x, y + 0.18, z, 0.116, 0.02, PCG.gold, 12);
    b.cyl(x + 0.03, y + 0.24, z, 0.012, 0.24, 0xb07a45, 6, 0, -0.3);
    b.cyl(x + 0.012, y + 0.18, z, 0.016, 0.04, PCG.gold, 6, 0, -0.3);
  } },
  // A tent roll is striped canvas rolled up along x, its ends the white of the cut edge round a dark
  // core, tied twice.
  tentRolls: { build: (b, x, y, z, i) => {
    const [c0, c1] = vpick([[PCG.red, PCG.trim], [PCG.teal, PCG.trim], [PCG.blue, PCG.mustard]], i), yc = y + 0.138;
    for (let k = 0; k < 6; k++) b.cyl(x - 0.4 + k * 0.16, yc, z, 0.13, 0.16, k % 2 ? c1 : c0, 12, 0, Math.PI / 2);
    for (const s of [-1, 1]) { b.cyl(x + s * 0.485, yc, z, 0.132, 0.01, PP_EDGE_WHITE, 12, 0, Math.PI / 2); b.cyl(x + s * 0.49, yc, z, 0.03, 0.01, PCG.lead, 8, 0, Math.PI / 2); }
    for (const dx of [-0.3, 0.3]) b.cyl(x + dx, yc, z, 0.136, 0.03, PCG.lead, 12, 0, Math.PI / 2);
  } },
  // A stack of folding chairs is three chairs folded flat, standing side by side: a frame of two
  // posts and a foot rail, the seat folded up below the back.
  foldingChairs: { build: (b, x, y, z, i) => {
    for (let k = 0; k < 3; k++) {
      const zc = z + (k - 1) * 0.11, frame = vpick([PCG.green, PCG.navy, PCG.wine], i + k), seat = vpick([PCG.mustard, PCG.terracotta], i + k);
      for (const s of [-1, 1]) b.box(x + s * 0.2, y + 0.45, zc, 0.03, 0.9, 0.03, frame);
      b.box(x, y + 0.1, zc, 0.4, 0.025, 0.02, frame);
      ppCard(b, x, y + 0.78, zc, 0.38, 0.2, 0.012, seat);
      ppCard(b, x, y + 0.47, zc, 0.38, 0.32, 0.012, seat);
    }
  } },
  // A toy theatre is a red proscenium with a gold crest and wine curtains drawn back, a painted
  // backdrop of sky, sun and hills behind, on a navy stage.
  toyTheatres: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.5, 0.1, 0.26, PCG.navy);
    const front = vpick([PCG.red, PCG.teal], i), zf = z + 0.1;
    for (const s of [-1, 1]) {
      ppCard(b, x + s * 0.2, y + 0.27, zf, 0.1, 0.34, 0.012, front);
      ppCard(b, x + s * 0.11, y + 0.27, zf - 0.03, 0.08, 0.32, 0.01, PCG.wine);
    }
    ppCard(b, x, y + 0.49, zf, 0.5, 0.1, 0.012, front);
    ppCard(b, x, y + 0.555, zf, 0.1, 0.1, 0.012, PCG.gold, 0, PP_EDGE_DYED, 0, Math.PI / 4);
    ppCard(b, x, y + 0.29, z - 0.1, 0.46, 0.38, 0.012, PCG.sky);
    b.ico(x + 0.08, y + 0.38, z - 0.085, 0.04, PCG.gold, 0.4);
    ppCard(b, x, y + 0.15, z - 0.07, 0.4, 0.1, 0.01, PCG.leaf);
  } },
  // A concertina lies along x: two hexagonal wine end boards with gold buttons, and the bellows
  // between in pleats of red and white.
  concertinas: { build: (b, x, y, z, i) => {
    const yc = y + 0.135, pleat = vpick([PCG.red, PCG.blue], i);
    for (const s of [-1, 1]) {
      b.cyl(x + s * 0.19, yc, z, 0.135, 0.05, PCG.wine, 6, 0, Math.PI / 2);
      for (const [dy, dz] of [[0.05, 0], [-0.03, 0.045], [-0.03, -0.045]]) b.ico(x + s * 0.217, yc + dy, z + dz, 0.016, PCG.gold);
    }
    for (let k = 0; k < 7; k++) b.cyl(x - 0.141 + k * 0.047, yc, z, k % 2 ? 0.105 : 0.12, 0.047, k % 2 ? PCG.trim : pleat, 6, 0, Math.PI / 2);
  } },
  // A paper bouquet is a cone of wrapping paper, point down, with paper flowers and two leaves out
  // of its top.
  paperBouquets: { build: (b, x, y, z, i) => {
    b.cone(x, y + 0.18, z, 0.12, 0.36, vpick([PCG.mint, PCG.trim, PCG.sky], i), 8, Math.PI);
    for (const s of [-1, 1]) ppCard(b, x + s * 0.1, y + 0.38, z, 0.05, 0.16, 0.008, PCG.leaf, 0, PP_EDGE_DYED, 0, -s * 0.6);
    ([[0, 0.45, 0, PCG.red], [-0.075, 0.41, 0.05, PCG.pink], [0.075, 0.41, -0.05, PCG.mustard], [0.06, 0.42, 0.07, PCG.lilac], [-0.06, 0.42, -0.07, PCG.terracotta]] as const)
      .forEach(([dx, dy, dz, c]) => { b.ico(x + dx, y + dy, z + dz, 0.065, c); b.ico(x + dx, y + dy + 0.05, z + dz, 0.022, PCG.gold); });
  } },
  // Spools of ribbon are three spools stacked, white-flanged, each wound with a ribbon of its own
  // colour, the top one's end hanging down the side.
  ribbonSpools: { build: (b, x, y, z, i) => {
    const cols = [PCG.red, PCG.mustard, PCG.teal, PCG.pink, PCG.blue];
    for (let k = 0; k < 3; k++) {
      const y0 = y + k * 0.095;
      for (const f of [0.006, 0.088]) b.cyl(x, y0 + f, z, 0.12, 0.012, PP_EDGE_WHITE, 12);
      b.cyl(x, y0 + 0.047, z, 0.1, 0.07, vpick(cols, i + k), 12);
    }
    const top = vpick(cols, i + 2);
    b.box(x + 0.113, y + 0.237, z, 0.026, 0.004, 0.04, top);
    b.box(x + 0.128, y + 0.16, z, 0.004, 0.16, 0.04, top);
  } },
  // A tin of split pins is a red tin with a dark lid and a white label band, and a big brass split
  // pin standing on its lid, its legs spread.
  splitPins: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.04, z, 0.11, 0.08, vpick([PCG.red, PCG.blue], i), 12);
    b.cyl(x, y + 0.04, z, 0.113, 0.03, PCG.trim, 12);
    b.cyl(x, y + 0.0925, z, 0.115, 0.025, PCG.lead, 12);
    for (const s of [-1, 1]) b.boxR(x + s * 0.02, y + 0.15, z, 0.012, 0.09, 0.012, PCG.gold, 0, 0, s * 0.4);
    b.ico(x, y + 0.205, z, 0.035, PCG.gold, 0.6);
  } },
  // A reel of board stands on edge to be rolled: kraft board wound round a dark core, its ends
  // showing the white cut edge in rings.
  boardReels: { build: (b, x, y, z) => {
    const yc = y + 0.45;
    b.cyl(x, yc, z, 0.45, 0.6, PCG.kraft, 16, Math.PI / 2);
    for (const s of [-1, 1]) ([[0.45, PP_EDGE_WHITE], [0.38, 0xe0c49a], [0.3, PP_EDGE_WHITE], [0.22, 0xe0c49a], [0.14, PP_EDGE_WHITE], [0.07, PCG.lead]] as const)
      .forEach(([r, c], k) => b.cyl(x, yc, z + s * (0.302 + k * 0.002), r, 0.004, c, 16, Math.PI / 2));
  } },
  // A bale of tissue paper is six layers of coloured tissue tied twice with twine.
  tissueBales: { build: (b, x, y, z, i) => {
    const cols = [PCG.pink, PCG.mint, PCG.lilac, PCG.mustard, PCG.sky, PCG.trim];
    for (let k = 0; k < 6; k++) pcBox(b, x + (k % 2 ? 0.01 : -0.01), y + k * 0.075, z, 0.58, 0.068, 0.44, vpick(cols, i + k));
    for (const dx of [-0.16, 0.16]) b.box(x + dx, y + 0.225, z, 0.03, 0.45, 0.465, PCG.gold);
  } },
  // Bolts of canvas are two flat bolts stacked, sage below and striped above, under a paper band.
  canvasBolts: { build: (b, x, y, z, i) => {
    pcBox(b, x, y, z, 0.96, 0.14, 0.3, vpick([PCG.sage, PCG.mint], i));
    pcBox(b, x, y + 0.15, z, 0.96, 0.14, 0.3, PCG.trim);
    for (const dz of [-0.09, 0, 0.09]) b.box(x, y + 0.292, z + dz, 0.92, 0.004, 0.04, vpick([PCG.red, PCG.blue], i));
    b.box(x - 0.3, y + 0.148, z, 0.12, 0.3, 0.33, PCG.wine);
  } },
  // ---- the fair town's goods (cargo.ts FAIR_CARGO): white cartons with a coloured band and a gold
  // star, and the goods of tomorrow in enamel, chrome and teak (FCG; fcCarton and the profiles beside it) ----
  // A crate of fair souvenirs is a white carton under a coral band with the fair's gold star on its sides.
  souvenirCrates: { build: (b, x, y, z, i) => fcCarton(b, x, y, z, 0.6, 0.44, 0.46, FCG.white, vpick([FCG.coral, FCG.aqua], i)) },
  // A robot vacuum sits on its carton: a chrome disc under an enamel dome with one red eye.
  robotVacuums: { build: (b, x, y, z, i) => {
    fcCarton(b, x, y, z, 0.42, 0.2, 0.42, FCG.white, FCG.aqua);
    b.cyl(x, y + 0.225, z, 0.18, 0.05, FCG.chrome, 16);
    b.lathe("frDome", FC_DOME, x, y + 0.25, z, 0.16, 0.05, vpick([FCG.aqua, FCG.coral, FCG.gold], i), 16);
    b.ico(x + 0.15, y + 0.235, z, 0.025, FCG.red);
  } },
  // A stack of tulip chairs is three moulded chairs nested one in the next: a disc foot, a stem and
  // a white cup of a seat with a cushion in it.
  tulipChairs: { build: (b, x, y, z, i) => {
    for (let k = 0; k < 3; k++) {
      const y0 = y + k * 0.14;
      if (k === 0) { b.cyl(x, y0 + 0.01, z, 0.22, 0.02, FCG.white, 16); b.cyl(x, y0 + 0.18, z, 0.035, 0.34, FCG.white, 10); }
      b.lathe("frTulip", FC_TULIP, x, y0 + 0.34, z, 0.26, 0.38, FCG.white, 16);
      b.cyl(x, y0 + 0.4, z, 0.17, 0.04, vpick([FCG.coral, FCG.aqua, FCG.gold], i + k), 16);
    }
  } },
  // A colour TV set is a teak cabinet on four splayed legs, its rounded screen and gold knobs on one side.
  tvSets: { build: (b, x, y, z, i) => {
    const wood = vpick([FCG.teak, FCG.white], i);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.boxR(x + sx * 0.25, y + 0.08, z + sz * 0.17, 0.03, 0.17, 0.03, FCG.dark, sz * 0.2, 0, -sx * 0.2);
    b.box(x, y + 0.41, z, 0.62, 0.5, 0.46, wood);
    b.box(x - 0.06, y + 0.42, z + 0.232, 0.38, 0.32, 0.01, FCG.screen);
    b.box(x - 0.06, y + 0.42, z + 0.236, 0.3, 0.24, 0.006, 0x6f8a88);
    for (const dy of [0.08, -0.04]) b.cyl(x + 0.22, y + 0.42 + dy, z + 0.235, 0.03, 0.02, FCG.gold, 10, Math.PI / 2);
  } },
  // A model rocket kit is a flat coral box with a white rocket lying on its lid, fins and red nose.
  rocketKits: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.05, z, 0.62, 0.1, 0.24, vpick([FCG.coral, FCG.navy], i));
    b.box(x, y + 0.101, z, 0.5, 0.002, 0.08, FCG.gold);
    b.cyl(x - 0.04, y + 0.13, z, 0.03, 0.36, FCG.white, 10, 0, Math.PI / 2);
    b.cone(x + 0.19, y + 0.13, z, 0.03, 0.08, FCG.red, 10, 0, 0, -Math.PI / 2);
    for (const s of [-1, 1]) b.boxR(x - 0.2, y + 0.13, z + s * 0.04, 0.08, 0.012, 0.05, FCG.red, 0, 0, 0);
  } },
  // A crate of records is an open teak crate of long-players standing in their bright sleeves.
  recordCrates: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.015, z, 0.36, 0.03, 0.36, FCG.teak);
    for (const s of [-1, 1]) { b.box(x + s * 0.17, y + 0.14, z, 0.02, 0.25, 0.36, FCG.teak); b.box(x, y + 0.14, z + s * 0.17, 0.36, 0.25, 0.02, FCG.teak); }
    const cols = [FCG.coral, FCG.aqua, FCG.gold, FCG.navy, FCG.white, FCG.red];
    for (let k = 0; k < 7; k++) b.box(x - 0.13 + k * 0.043, y + 0.18, z, 0.012, 0.31, 0.31, vpick(cols, i + k));
  } },
  // Trays of pies are three chrome trays stacked on posts, six pies on each.
  pieTrays: { build: (b, x, y, z, i) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(x + sx * 0.26, y + 0.15, z + sz * 0.18, 0.01, 0.3, FCG.chrome, 6);
    for (let k = 0; k < 3; k++) {
      const y0 = y + 0.01 + k * 0.1;
      b.box(x, y0, z, 0.56, 0.015, 0.4, FCG.chrome);
      for (let j = 0; j < 6; j++) {
        const px = x - 0.17 + (j % 3) * 0.17, pz = z + (j < 3 ? -0.1 : 0.1);
        b.cyl(px, y0 + 0.03, pz, 0.065, 0.035, 0xd9a05a, 12);
        b.cyl(px, y0 + 0.049, pz, 0.05, 0.004, vpick([FCG.cream, 0xc0392b, 0x7a3a8a], i + k), 12);
      }
    }
  } },
  // A box of snow globes is an aqua box with two globes on its lid, each a gold base under clear
  // glass with the needle standing in the snow.
  snowGlobes: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.09, z, 0.4, 0.18, 0.3, vpick([FCG.aqua, FCG.paleAqua], i));
    b.box(x, y + 0.09, z, 0.402, 0.03, 0.302, FCG.gold);
    for (const dx of [-0.09, 0.09]) {
      b.cyl(x + dx, y + 0.2, z, 0.06, 0.04, FCG.gold, 12);
      b.lathe("frBall", FC_BALL, x + dx, y + 0.21, z, 0.065, 0.13, 0xd8eef4, 12);
      b.cyl(x + dx, y + 0.225, z, 0.05, 0.01, FCG.white, 12);
      b.cone(x + dx, y + 0.27, z, 0.012, 0.08, FCG.white, 6);
    }
  } },
  // A space-age toaster is an enamel body on a black foot, chrome along its top, two slices of toast up.
  toasters: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.01, z, 0.32, 0.02, 0.22, FCG.dark);
    b.box(x, y + 0.11, z, 0.3, 0.18, 0.2, vpick([FCG.coral, FCG.aqua, FCG.cream], i));
    b.box(x, y + 0.205, z, 0.3, 0.01, 0.2, FCG.chrome);
    for (const dz of [-0.045, 0.045]) b.box(x, y + 0.23, z + dz, 0.2, 0.06, 0.02, 0xd8a868);
    b.box(x + 0.155, y + 0.12, z, 0.02, 0.04, 0.04, FCG.dark);
  } },
  // A robot butler stands on its wheeled foot: an enamel barrel of a body with an aqua panel, arms
  // held out, and a domed head with two eyes and an antenna.
  robotButlers: { build: (b, x, y, z, i) => {
    const body = vpick([FCG.white, FCG.cream], i), trim = vpick([FCG.aqua, FCG.coral], i);
    b.cyl(x, y + 0.08, z, 0.2, 0.16, FCG.dark, 16);
    b.lathe("frBarrel", FC_BARREL, x, y + 0.16, z, 0.22, 0.66, body, 16);
    b.box(x + 0.17, y + 0.52, z, 0.1, 0.2, 0.22, trim);
    for (let k = 0; k < 3; k++) b.ico(x + 0.22, y + 0.46 + k * 0.05, z - 0.06 + k * 0.06, 0.018, [FCG.red, FCG.gold, 0x4fc0e8][k]);
    for (const s of [-1, 1]) { b.cyl(x + 0.08, y + 0.6, z + s * 0.24, 0.035, 0.3, FCG.chrome, 8, Math.PI / 2 - s * 0.3); b.ico(x + 0.08, y + 0.6, z + s * 0.38, 0.05, FCG.chrome); }
    b.cyl(x, y + 0.86, z, 0.08, 0.06, FCG.chrome, 10);
    b.lathe("frDome", FC_DOME, x, y + 0.89, z, 0.17, 0.26, body, 16);
    for (const s of [-1, 1]) b.ico(x + 0.15, y + 1.0, z + s * 0.06, 0.03, FCG.red);
    b.cyl(x, y + 1.22, z, 0.008, 0.16, FCG.chrome, 4); b.ico(x, y + 1.32, z, 0.03, FCG.gold);
  } },
  // A push-button kitchen is an enamel cabinet on a chrome plinth, a row of coloured push-buttons
  // and chrome handles on its front.
  kitchens: { build: (b, x, y, z, i) => {
    const enamel = vpick([FCG.paleAqua, FCG.coral, FCG.cream], i);
    b.box(x, y + 0.03, z, 0.86, 0.06, 0.58, FCG.chrome);
    b.box(x, y + 0.48, z, 0.9, 0.84, 0.62, enamel);
    b.box(x, y + 0.905, z, 0.92, 0.03, 0.64, FCG.white);
    const cols = [FCG.red, FCG.gold, 0x4fc0e8, FCG.white, 0x5fc060];
    for (let k = 0; k < 5; k++) b.cyl(x - 0.3 + k * 0.15, y + 0.8, z + 0.312, 0.03, 0.02, cols[k], 10, Math.PI / 2);
    for (const dx of [-0.22, 0.22]) b.box(x + dx, y + 0.55, z + 0.315, 0.2, 0.025, 0.02, FCG.chrome);
    b.box(x, y + 0.46, z + 0.311, 0.004, 0.62, 0.004, FCG.dark);
  } },
  // A hi-fi console is a long teak cabinet on splayed legs, its two ends gold grille cloth, a chrome strip along its lid.
  hifiConsoles: { build: (b, x, y, z) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.boxR(x + sx * 0.47, y + 0.09, z + sz * 0.15, 0.03, 0.19, 0.03, FCG.dark, sz * 0.2, 0, -sx * 0.2);
    b.box(x, y + 0.42, z, 1.1, 0.48, 0.42, FCG.teak);
    for (const s of [-1, 1]) b.box(x + s * 0.33, y + 0.41, z + 0.212, 0.36, 0.36, 0.006, FCG.grille);
    b.box(x, y + 0.665, z, 1.1, 0.01, 0.04, FCG.chrome);
    for (let k = 0; k < 3; k++) b.cyl(x - 0.05 + k * 0.05, y + 0.5, z + 0.214, 0.018, 0.012, FCG.gold, 8, Math.PI / 2);
  } },
  // A picturephone is a white foot on which stands a stalk and its round-cornered screen unit, the
  // dark screen in its face.
  picturephones: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.04, z, 0.28, 0.08, 0.24, FCG.white);
    b.cyl(x, y + 0.13, z, 0.02, 0.1, FCG.chrome, 8);
    b.box(x, y + 0.29, z, 0.3, 0.22, 0.14, vpick([FCG.cream, FCG.paleAqua], i));
    b.box(x, y + 0.29, z + 0.071, 0.2, 0.15, 0.006, FCG.screen);
    b.ico(x + 0.12, y + 0.36, z + 0.072, 0.01, FCG.red);
  } },
  // A crate of monorail parts is a slatted teak crate with a running wheel lying on its lid.
  monorailParts: { build: (b, x, y, z) => {
    b.box(x, y + 0.18, z, 0.7, 0.36, 0.5, FCG.teak);
    for (const dy of [0.06, 0.18, 0.3]) b.box(x, y + dy, z, 0.71, 0.03, 0.51, 0x8a6238);
    b.box(x, y + 0.18, z + 0.252, 0.4, 0.07, 0.004, FCG.navy);
    b.cyl(x, y + 0.4, z, 0.2, 0.08, FCG.dark, 16);
    b.cyl(x, y + 0.405, z, 0.1, 0.09, FCG.chrome, 12);
  } },
  // A scale model of the needle stands on a gold plinth: three white legs leaning in to a saucer,
  // a coral band round the saucer's rim and a gold spire above.
  needleModel: { build: (b, x, y, z) => {
    b.cyl(x, y + 0.03, z, 0.42, 0.06, FCG.gold, 16);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; b.boxR(x + Math.cos(a) * 0.16, y + 0.86, z + Math.sin(a) * 0.16, 0.04, 1.62, 0.04, FCG.white, -Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17); }
    b.lathe("frSaucer", FC_SAUCER, x, y + 1.6, z, 0.42, 0.2, FCG.white, 16);
    b.cyl(x, y + 1.7, z, 0.415, 0.025, FCG.coral, 16);
    b.cone(x, y + 1.9, z, 0.02, 0.2, FCG.gold, 6);
  } },
  // A robot dog is a chrome body on four stiff legs, a boxy head with ears and a red eye, and an
  // antenna for a tail.
  robotDog: { build: (b, x, y, z) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(x + sx * 0.14, y + 0.08, z + sz * 0.07, 0.02, 0.16, FCG.chrome, 6);
    b.box(x, y + 0.22, z, 0.38, 0.13, 0.18, FCG.chrome);
    b.box(x + 0.21, y + 0.32, z, 0.14, 0.12, 0.14, FCG.chrome);
    for (const s of [-1, 1]) b.boxR(x + 0.2, y + 0.4, z + s * 0.05, 0.03, 0.06, 0.02, FCG.coral, s * 0.3, 0, 0);
    b.ico(x + 0.28, y + 0.33, z, 0.02, FCG.red);
    b.cyl(x - 0.22, y + 0.3, z, 0.006, 0.16, FCG.chrome, 4, 0, 0.6); b.ico(x - 0.27, y + 0.37, z, 0.02, FCG.gold);
  } },
  // A drum of plastic pellets stands on edge to be rolled: an aqua drum with chrome rims and a white label band.
  plasticPellets: { build: (b, x, y, z, i) => {
    const yc = y + 0.29;
    b.cyl(x, yc, z, 0.29, 0.82, vpick([FCG.aqua, FCG.coral], i), 16, Math.PI / 2);
    b.cyl(x, yc, z, 0.292, 0.22, FCG.white, 16, Math.PI / 2);
    for (const s of [-1, 1]) b.cyl(x, yc, z + s * 0.395, 0.3, 0.05, FCG.chrome, 16, Math.PI / 2);   // (the rims stand past the drum's ends)
  } },
  // Sheets of aluminium are six bright sheets stacked on two teak skids, strapped twice in navy.
  aluminiumSheets: { build: (b, x, y, z) => {
    for (const dx of [-0.35, 0.35]) b.box(x + dx, y + 0.04, z, 0.08, 0.08, 0.62, FCG.teak);
    for (let k = 0; k < 6; k++) b.box(x, y + 0.095 + k * 0.024, z, 1.0, 0.02, 0.6, k % 2 ? FCG.chrome : 0xc4cad0);
    for (const dx of [-0.25, 0.25]) b.box(x + dx, y + 0.16, z, 0.03, 0.17, 0.62, FCG.navy);
  } },
  // A crate of vacuum tubes is a cream carton under a red band, a grid of glass tubes standing out of its open top.
  vacuumTubes: { build: (b, x, y, z) => {
    fcCarton(b, x, y, z, 0.5, 0.22, 0.4, FCG.cream, FCG.red);
    for (let a = 0; a < 4; a++) for (let c = 0; c < 3; c++) {
      const tx = x - 0.18 + a * 0.12, tz = z - 0.12 + c * 0.12;
      b.cyl(tx, y + 0.24, tz, 0.03, 0.02, FCG.dark, 8);
      b.lathe("frTube", FC_TUBE, tx, y + 0.25, tz, 0.03, 0.07, 0xc8e4ec, 8);
    }
  } },
  // ---- the Victorian city's goods (cargo.ts VIC_CARGO) ----
  // A tea chest is a plywood cube edged in tin, stencilled with the merchant's red roundel and mark.
  teaChests: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.25, z, 0.5, 0.5, 0.5, vpick([0xcda36a, 0xc0945e, 0xd6b07a], i));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.245, y + 0.25, z + sz * 0.245, 0.03, 0.5, 0.03, VC.tin);
    for (const yy of [0.015, 0.485]) for (const s of [-1, 1]) { b.box(x, y + yy, z + s * 0.245, 0.5, 0.03, 0.03, VC.tin); b.box(x + s * 0.245, y + yy, z, 0.03, 0.03, 0.5, VC.tin); }
    for (const s of [-1, 1]) {
      b.cyl(x, y + 0.31, z + s * 0.253, 0.085, 0.006, vpick([0xa8322a, 0x2a4a7a, 0xa8322a], i), 10, Math.PI / 2);
      b.box(x, y + 0.14, z + s * 0.253, 0.3, 0.05, 0.006, VC.stencil);
      b.cyl(x + s * 0.253, y + 0.28, z, 0.07, 0.006, VC.stencil, 8, 0, Math.PI / 2);
    }
  } },
  // A barrel of ale stands on end, bellied oak bound in four iron hoops, its head pale.
  aleBarrels: { build: (b, x, y, z, i) => {
    b.lathe("barrel", BARREL, x, y, z, 0.25, 0.64, vpick([0x9a6a3a, 0x8a5e34, 0xa87444], i), 12);
    for (const k of [0, 1]) b.cyl(x, y + 0.004 + k * 0.632, z, 0.2, 0.008, 0xc89a64, 12);
    for (const [t, r] of [[0.1, 0.226], [0.27, 0.245], [0.73, 0.245], [0.9, 0.226]]) b.cyl(x, y + t * 0.64, z, r + 0.006, 0.035, VC.iron, 12);
  } },
  // A cask of stout lies on its side to be rolled: dark oak, black hoops, and a cream-painted head.
  stoutCasks: { build: (b, x, y, z) => {
    b.lathe("barrel", BARREL, x, y + 0.31, z - 0.36, 0.31, 0.72, 0x4e321e, 12, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      b.cyl(x, y + 0.31, z + s * 0.356, 0.25, 0.008, VC.cream, 12, Math.PI / 2);
      b.cyl(x, y + 0.31, z + s * 0.361, 0.2, 0.004, 0x8a2a20, 14, Math.PI / 2); b.cyl(x, y + 0.31, z + s * 0.364, 0.17, 0.004, VC.cream, 14, Math.PI / 2);
      b.cyl(x + 0.08, y + 0.24, z + s * 0.367, 0.035, 0.004, 0x2a1a10, 8, Math.PI / 2);
    }
    for (const [t, r] of [[0.1, 0.28], [0.27, 0.304], [0.73, 0.304], [0.9, 0.28]]) b.cyl(x, y + 0.31, z - 0.36 + t * 0.72, r + 0.006, 0.04, VC.iron, 12, Math.PI / 2);
  } },
  // A sack of flour lies plump on its side, the miller's blue mark on its flank and its ends tied.
  flourSacks: { build: (b, x, y, z, i) => {
    const cloth = vpick([0xe8e0c8, 0xded4b8, 0xece6d4], i);
    // (Round all over, as a sack is: two rolls side by side, filled between, with no flat flank.)
    b.box(x, y + 0.12, z, 0.44, 0.2, 0.14, cloth);
    for (const s of [-1, 1]) {
      b.cyl(x, y + 0.125, z + s * 0.065, 0.125, 0.46, cloth, 10, 0, Math.PI / 2);
      b.box(x + s * 0.245, y + 0.11, z, 0.05, 0.08, 0.1, cloth);
      b.box(x + s * 0.272, y + 0.11, z, 0.02, 0.05, 0.06, 0xb8a888);
      b.boxR(x, y + 0.12, z + s * 0.188, 0.26, 0.07, 0.006, vpick([0x2a4a7a, 0x8a2a24], i), 0, 0, 0);
    }
  } },
  // A coal sack is round, sagging sacking, bellied low, with its mouth rolled down on a heap of
  // black lumps.
  coalSacks: { build: (b, x, y, z, i) => {
    b.lathe("sack", SACK, x, y, z, 0.2, 0.34, vpick([0x4a4034, 0x3e362c, 0x52463a], i), 9);
    b.lathe("sackLip", SACK_LIP, x, y + 0.3, z, 0.185, 0.06, 0x5e5242, 9);
    ([[-0.1, -0.06, 0.1], [0.08, 0.07, 0.09], [0.1, -0.09, 0.08], [-0.08, 0.1, 0.08], [0, 0, 0.1]] as const).forEach(([dx, dz, r], k) => b.ico(x + dx, y + 0.35, z + dz, r, (i + k) % 2 ? 0x16161a : 0x24262c, 0.7));
  } },
  // A milk churn is a tall tin can with a shoulder and neck, a mushroom lid, handles and a brass plate.
  milkChurns: { build: (b, x, y, z, i) => {
    b.lathe("churn", CHURN, x, y, z, 0.18, 0.6, 0xc8ccd0, 12);
    b.cyl(x, y + 0.001, z, 0.165, 0.002, 0xa0a4a8, 12);
    b.cyl(x, y + 0.615, z, 0.1, 0.03, 0xb8bcc0, 10);
    b.cyl(x, y + 0.64, z, 0.115, 0.025, 0xc8ccd0, 10);
    b.box(x, y + 0.655, z, 0.12, 0.012, 0.025, 0x8a8e92);
    b.cyl(x, y + 0.3, z, 0.183, 0.07, vpick([0xc9a040, 0xb08a3a], i), 12);
    for (const s of [-1, 1]) b.box(x, y + 0.5, z + s * 0.15, 0.08, 0.025, 0.04, 0x8a8e92);
  } },
  // A crate of soap is pale pine with corner posts, and the soapmaker's label on two sides.
  soapCrates: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.16, z, 0.56, 0.32, 0.4, 0xd8b47c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.265, y + 0.16, z + sz * 0.185, 0.04, 0.324, 0.04, 0xa8844e);
    for (const dz of [-0.07, 0.07]) b.box(x, y + 0.322, z + dz, 0.5, 0.004, 0.012, 0x8a6a3e);
    const ink = vpick([0xb83228, 0x2a6a3a, 0x2a4a8a], i);
    for (const s of [-1, 1]) {
      b.box(x, y + 0.17, z + s * 0.203, 0.3, 0.15, 0.004, VC.cream);
      b.cyl(x, y + 0.17, z + s * 0.206, 0.055, 0.004, ink, 10, Math.PI / 2);
      for (const dx of [-0.1, 0.1]) b.box(x + dx, y + 0.17, z + s * 0.206, 0.06, 0.02, 0.004, ink);
    }
  } },
  // A hat box is a round band box, its lid a shade apart, tied across the top with a ribbon and bow.
  hatBoxes: { build: (b, x, y, z, i) => {
    const [body, lid, rib] = vpick([[0xe8b4bc, 0xf4ece2, 0x7a1f3a], [0x9ab8a8, 0x3a4e44, 0xf4ece2], [0xdcc89a, 0x2a3a5a, 0xc04050], [0xb8a8d4, 0xf4ece2, 0x4a2a6a]], i);
    b.cyl(x, y + 0.12, z, 0.2, 0.24, body, 14);
    b.cyl(x, y + 0.25, z, 0.215, 0.06, lid, 14);
    b.box(x, y + 0.282, z, 0.43, 0.006, 0.035, rib); b.box(x, y + 0.282, z, 0.035, 0.006, 0.43, rib);
    for (const s of [-1, 1]) b.ico(x + s * 0.035, y + 0.29, z, 0.035, rib, 0.6);
  } },
  // A steamer trunk is canvas over wood, banded with slats, brass at the corners and leather handles.
  steamerTrunk: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.3, z, 0.98, 0.6, 0.54, vpick([0x5e3e24, 0x3a4a3a, 0x6a2a22], i));
    for (const dx of [-0.3, 0.3]) b.box(x + dx, y + 0.3, z, 0.06, 0.61, 0.56, 0xb88e5a);
    for (const yy of [0.04, 0.42, 0.583]) b.box(x, y + yy, z, 1.0, 0.04, 0.56, 0xb88e5a);   // (the top band's top 3 mm over the lid's)
    for (const sx of [-1, 1]) for (const yy of [0.04, 0.58]) for (const sz of [-1, 1]) b.box(x + sx * 0.48, y + yy, z + sz * 0.26, 0.06, 0.06, 0.06, VC.brass);
    for (const sx of [-1, 1]) b.box(x + sx * 0.505, y + 0.32, z, 0.02, 0.04, 0.2, 0x2a1a10);
    b.box(x, y + 0.42, z + 0.283, 0.08, 0.1, 0.01, VC.brass);
  } },
  // A rolled carpet is a long roll in a deep ground with bands of its border showing, fringed at the ends.
  carpets: { build: (b, x, y, z, i) => {
    const [ground, band, end] = vpick([[0x8a1f24, 0x1f2a5a, 0xd8b878], [0x1f3a5a, 0xc8a050, 0x8a1f24], [0x5a3a1a, 0xc87a3a, 0x2a4a3a]], i);
    b.cyl(x, y + 0.17, z, 0.17, 2.1, ground, 12, 0, Math.PI / 2);
    for (const dx of [-0.85, -0.3, 0.3, 0.85]) b.cyl(x + dx, y + 0.17, z, 0.174, 0.1, band, 12, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      b.cyl(x + s * 1.052, y + 0.17, z, 0.16, 0.004, end, 12, 0, Math.PI / 2);
      b.cyl(x + s * 1.055, y + 0.17, z, 0.08, 0.004, ground, 8, 0, Math.PI / 2);
      b.cyl(x + s * 1.075, y + 0.17, z, 0.15, 0.04, VC.cream, 10, 0, Math.PI / 2);
    }
  } },
  // A penny-farthing: a tall front wheel and a small one behind, joined by a curved backbone, with a
  // saddle over the big wheel and its handlebar across.
  pennyFarthing: { build: (b, x, y, z, i) => {
    const frame = vpick([0x1a1a1a, 0x5a1a1a, 0x1e3a2a], i);
    const wheel = (cx: number, cy: number, r: number, n: number) => {
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; b.boxR(cx + r * Math.cos(a), cy + r * Math.sin(a), z, (2 * Math.PI * r / n) * 1.08, 0.035, 0.04, 0x2a2a2a, 0, 0, a + Math.PI / 2); }
      for (let k = 0; k < n / 3; k++) b.boxR(cx, cy, z, 2 * r, 0.012, 0.012, 0x9aa0a6, 0, 0, (k / (n / 3)) * Math.PI);
      b.cyl(cx, cy, z, 0.04, 0.1, frame, 8, Math.PI / 2);
    };
    const fx = x + 0.15, fr = 0.6, rx = x - 0.58, rr = 0.17;
    wheel(fx, y + fr, fr, 24); wheel(rx, y + rr, rr, 12);
    for (const s of [-1, 1]) b.box(fx, y + fr + 0.33, z + s * 0.05, 0.03, 0.66, 0.02, frame);   // (the fork, from the hub to the head)
    // (The backbone: from the head down round the big wheel's back to the little wheel's hub.)
    const pts: [number, number][] = [[fx - 0.02, y + 1.24], [fx - 0.35, y + 1.13], [fx - 0.58, y + 0.88], [rx + 0.05, y + 0.45], [rx, y + rr]];
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
      b.boxR((ax + bx) / 2, (ay + by) / 2, z, Math.hypot(bx - ax, by - ay) + 0.02, 0.035, 0.035, frame, 0, 0, Math.atan2(by - ay, bx - ax));
    }
    b.box(fx - 0.12, y + 1.27, z, 0.2, 0.05, 0.1, 0x5a3a22);
    b.box(fx + 0.02, y + 1.29, z, 0.03, 0.03, 0.5, frame);
    for (const s of [-1, 1]) b.box(fx + 0.02, y + 1.29, z + s * 0.26, 0.05, 0.04, 0.05, 0x8a6a48);
  } },
  // A sewing machine is the black head with gold scrollwork on a polished base, its wheel at the side.
  sewingMachine: { build: (b, x, y, z) => {
    b.box(x, y + 0.03, z, 0.46, 0.06, 0.22, 0x6a3a1e);
    b.box(x, y + 0.075, z, 0.4, 0.03, 0.18, VC.japan);
    b.box(x + 0.13, y + 0.17, z, 0.08, 0.17, 0.1, VC.japan);
    b.box(x - 0.01, y + 0.27, z, 0.36, 0.07, 0.1, VC.japan);
    b.box(x - 0.16, y + 0.2, z, 0.06, 0.13, 0.08, VC.japan);
    b.box(x - 0.17, y + 0.11, z, 0.008, 0.06, 0.008, 0xd8dce0);
    for (const s of [-1, 1]) b.box(x - 0.01, y + 0.27, z + s * 0.052, 0.26, 0.025, 0.004, VC.gilt);
    b.cyl(x + 0.19, y + 0.23, z, 0.07, 0.03, 0x8a8e92, 12, 0, Math.PI / 2);
    b.cyl(x + 0.05, y + 0.32, z, 0.015, 0.03, 0xc8323a, 6);
  } },
  // A grandfather clock lies on its back to be carried, head first: a mahogany case, the cream dial
  // up in its hood, and the brass pendulum behind the trunk's glass.
  grandfatherClock: { build: (b, x, y, z, i) => {
    const wood = vpick([0x5a2a18, 0x6e3a1e, 0x3e2214], i);
    b.box(x - 0.8, y + 0.21, z, 0.4, 0.42, 0.52, wood);
    b.box(x - 0.1, y + 0.18, z, 1.0, 0.36, 0.42, wood);
    b.box(x + 0.7, y + 0.21, z, 0.58, 0.42, 0.52, wood);
    b.box(x + 0.97, y + 0.225, z, 0.06, 0.43, 0.56, 0x2a1810);   // (its foot 1 cm off the case's underside)
    for (const s of [-1, 1]) b.ico(x + 1.0, y + 0.36, z + s * 0.2, 0.04, VC.brass);
    b.cyl(x + 0.66, y + 0.425, z, 0.19, 0.01, VC.cream, 16);
    b.cyl(x + 0.82, y + 0.426, z, 0.1, 0.01, 0x2a3a7a, 10);
    b.box(x + 0.72, y + 0.433, z, 0.13, 0.004, 0.016, 0x111111); b.box(x + 0.66, y + 0.434, z + 0.05, 0.016, 0.004, 0.1, 0x111111);
    b.box(x - 0.08, y + 0.362, z, 0.64, 0.006, 0.22, 0x1a120c);
    b.box(x + 0.05, y + 0.366, z, 0.42, 0.004, 0.015, VC.brass);
    b.cyl(x - 0.22, y + 0.367, z, 0.07, 0.006, VC.brass, 12);
  } },
  // A cast-iron bath stands on four gilt claw feet: painted outside, white enamel within its rolled rim.
  clawBath: { build: (b, x, y, z, i) => {
    const paint = vpick([0x2e4a36, 0x6a1f2a, 0xe0d8c4, 0x2a3a5a], i);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(x + sx * 0.55, y + 0.09, z + sz * 0.22, 0.06, 0.14, 0.06, VC.brass); b.ico(x + sx * 0.57, y + 0.04, z + sz * 0.23, 0.05, VC.brass, 0.8); }
    b.box(x, y + 0.4, z, 0.84, 0.52, 0.76, paint);
    for (const s of [-1, 1]) b.cyl(x + s * 0.42, y + 0.4, z, 0.38, 0.52, paint, 16);
    b.box(x, y + 0.675, z, 0.86, 0.03, 0.8, VC.enamel);
    for (const s of [-1, 1]) b.cyl(x + s * 0.42, y + 0.675, z, 0.4, 0.03, VC.enamel, 16);
    b.box(x, y + 0.692, z, 0.84, 0.004, 0.62, 0xc4ccd2);
    for (const s of [-1, 1]) b.cyl(x + s * 0.42, y + 0.692, z, 0.31, 0.004, 0xc4ccd2, 16);
  } },
  // A birdcage is a brass dome of bars on a round tray, its ring on top and a canary on the perch.
  birdcage: { build: (b, x, y, z) => {
    b.cyl(x, y + 0.03, z, 0.17, 0.06, VC.brass, 14);
    const N = 12;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, cx = Math.cos(a) * 0.15, cz = Math.sin(a) * 0.15;
      b.cyl(x + cx, y + 0.24, z + cz, 0.006, 0.36, VC.brass, 4);
      // (Every other bar curves on over the dome, as two straight pieces, to the crown.)
      if (k % 2) continue;
      for (const [r0, y0, r1, y1] of [[0.15, 0.42, 0.11, 0.53], [0.11, 0.53, 0.0, 0.59]]) {
        const l = Math.hypot(r1 - r0, y1 - y0), tilt = Math.atan2(r0 - r1, y1 - y0);
        b.boxR(x + Math.cos(a) * (r0 + r1) / 2, y + (y0 + y1) / 2, z + Math.sin(a) * (r0 + r1) / 2, 0.012, l, 0.012, VC.brass, 0, -a, tilt);
      }
    }
    for (const yy of [0.07, 0.42]) b.tubeSeg(x, y + yy, z, 0.153, 0.015, VC.brass, 14);
    b.ico(x, y + 0.6, z, 0.025, VC.brass);
    b.tubeSeg(x, y + 0.635, z, 0.03, 0.01, VC.brass, 8, Math.PI / 2);
    b.box(x, y + 0.2, z, 0.006, 0.006, 0.28, 0x8a6a48);
    b.ico(x, y + 0.24, z, 0.045, 0xf2d230, 1.1); b.ico(x + 0.04, y + 0.27, z, 0.025, 0xf2d230); b.box(x + 0.068, y + 0.27, z, 0.015, 0.008, 0.01, 0xe08a2a);
    b.boxR(x - 0.05, y + 0.22, z, 0.05, 0.012, 0.03, 0xd8b828, 0, 0, -0.5);
  } },
  // A gramophone: a mahogany box with a black record on its turntable and a great brass horn.
  gramophone: { build: (b, x, y, z) => {
    b.box(x - 0.14, y + 0.09, z, 0.34, 0.14, 0.34, 0x5a2a18);   // (standing in its plinth, not flush with its underside)
    b.box(x - 0.14, y + 0.012, z, 0.36, 0.024, 0.36, 0x3e1c10);
    b.cyl(x - 0.14, y + 0.165, z, 0.15, 0.01, 0x161616, 16);
    b.cyl(x - 0.14, y + 0.171, z, 0.05, 0.004, 0xb83228, 8);
    b.box(x - 0.26, y + 0.2, z + 0.12, 0.03, 0.08, 0.03, VC.brass);
    b.boxR(x - 0.18, y + 0.22, z + 0.06, 0.2, 0.02, 0.02, VC.brass, 0, 0.6, 0);
    b.lathe("horn", HORN, x - 0.1, y + 0.2, z, 0.2, 0.42, VC.brass, 14, 0, 0, -0.7);
    b.cyl(x + 0.168, y + 0.517, z, 0.18, 0.004, 0x5a3a14, 14, 0, -0.7);
  } },
  // A cello case stands on end: a waisted leather shell, broad below and narrow above, with its neck.
  celloCase: { build: (b, x, y, z, i) => {
    const hide = vpick([0x1e1a18, 0x6a3a1e, 0x2a3a2a], i);
    b.cyl(x, y + 0.24, z, 0.22, 0.26, hide, 16, Math.PI / 2);
    b.cyl(x, y + 0.66, z, 0.17, 0.24, hide, 14, Math.PI / 2);
    b.box(x, y + 0.45, z, 0.3, 0.4, 0.22, hide);
    b.box(x, y + 0.98, z, 0.13, 0.5, 0.18, hide);
    b.cyl(x, y + 1.2, z, 0.075, 0.18, hide, 10, Math.PI / 2);
    for (const yy of [0.2, 0.55, 0.95]) b.box(x, y + yy, z + 0.133, 0.05, 0.03, 0.006, VC.brass);
    b.box(x, y + 0.7, z + 0.13, 0.12, 0.03, 0.03, 0x2a1a10);
  } },
  // A stuffed bear for the museum rears on its plinth, paws up, its muzzle paler than its coat.
  stuffedBear: { build: (b, x, y, z) => {
    const fur = 0x5a3a24, muzzle = 0x9a7a54;
    b.box(x, y + 0.08, z, 0.9, 0.16, 0.8, 0x3e2414); b.box(x, y + 0.165, z, 0.84, 0.01, 0.74, 0x5e4a2a);
    for (const s of [-1, 1]) { b.ico(x, y + 0.42, z + s * 0.17, 0.17, fur, 1.5); b.box(x + 0.06, y + 0.2, z + s * 0.17, 0.24, 0.08, 0.14, fur); }
    b.ico(x, y + 0.98, z, 0.36, fur, 1.55);
    b.ico(x + 0.1, y + 0.95, z, 0.26, 0x6e4a2e, 1.4);
    b.ico(x + 0.1, y + 1.56, z, 0.2, fur, 1.0);
    b.ico(x + 0.28, y + 1.52, z, 0.1, muzzle, 0.8); b.ico(x + 0.37, y + 1.54, z, 0.03, 0x111111);
    for (const s of [-1, 1]) {
      b.ico(x + 0.02, y + 1.74, z + s * 0.12, 0.06, fur);
      b.ico(x + 0.23, y + 1.62, z + s * 0.08, 0.02, 0x111111);
      for (const [dx, dy, dz, r] of [[0.06, 1.32, 0.3, 0.11], [0.15, 1.48, 0.36, 0.1], [0.24, 1.62, 0.39, 0.09]]) b.ico(x + dx, y + dy, z + s * dz, r, fur);
      for (const dz of [-0.04, 0, 0.04]) b.box(x + 0.33, y + 1.64, z + s * (0.39 + dz), 0.06, 0.015, 0.012, VC.cream);
    }
  } },
  truckTires: { build: (b, x, y, z) => {
    b.cyl(x, y + 0.5, z, 0.5, 0.3, CK.black, 14, Math.PI / 2); b.cyl(x, y + 0.5, z, 0.26, 0.31, 0x8a9096, 8, Math.PI / 2);
  } },
  drums: { build: (b, x, y, z, i) => {
    const c = vpick([CK.blue, CK.red], i);
    b.cyl(x, y + 0.29, z, 0.29, 0.88, c, 12, Math.PI / 2);
    for (const zz of [-0.28, 0, 0.28]) b.cyl(x, y + 0.29, z + zz, 0.3, 0.03, 0x163f78, 12, Math.PI / 2);
  } },
  beverages: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.13, z, 0.4, 0.26, 0.3, vpick([0xc0392b, 0x2a7fd4, 0x27ae60], i));
    for (const xx of [-0.12, 0, 0.12]) for (const zz of [-0.08, 0.08]) b.box(x + xx, y + 0.27, z + zz, 0.05, 0.03, 0.05, CK.white);
  } },
  kegs: { build: (b, x, y, z) => {
    b.cyl(x, y + 0.29, z, 0.2, 0.58, 0xc8ccd0, 10);
    for (const yy of [0.12, 0.46]) b.cyl(x, y + yy, z, 0.21, 0.04, 0x8a9096, 10);
  } },
  produce: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.13, z, 0.5, 0.26, 0.4, 0xc49a5a);
    for (const xx of [-0.16, 0, 0.16]) for (const zz of [-0.1, 0.1]) b.ico(x + xx, y + 0.27, z + zz, 0.08, vpick([0xd63c2f, 0xf39c12, 0x58b84a], i));
  } },
  bagged: { build: (b, x, y, z, i) => {
    pallet(b, x, y, z);
    for (let k = 0; k < 6; k++) b.box(x + (k % 2 ? 0.02 : -0.02), y + 0.24 + k * 0.14, z, 1.05, 0.13, 0.85, vpick([0xe8e2d0, 0x9a7a52, 0xb0b0a8], i + (k % 2)));
  } },
  paper: { build: (b, x, y, z) => { b.box(x, y + 0.15, z, 0.45, 0.3, 0.3, CK.white); b.box(x, y + 0.2, z, 0.455, 0.06, 0.305, 0x2a5fb0); } },
  appliances: { build: (b, x, y, z) => { carton(b, x, y, z, 0.75, 1.7, 0.75); b.box(x + 0.376, y + 1.0, z, 0.01, 0.8, 0.5, CK.white); } },
  mattresses: { build: (b, x, y, z) => { b.box(x, y + 0.525, z, 1.95, 1.05, 0.3, 0xdfe8f0); b.box(x, y + 0.525, z, 1.96, 1.06, 0.04, 0xb8c8d8); } },   // stood on its long edge: carried and stowed so, as movers do
  restaurantSupply: { build: (b, x, y, z) => { carton(b, x, y, z, 0.45, 0.36, 0.4); b.box(x + 0.226, y + 0.2, z, 0.01, 0.1, 0.3, CK.red); } },
  // ---- uncommon ----
  motorcycles: { build: (b, x, y, z, i) => {
    // A standard bike: spoked-look wheels with silver rims, raked fork, V-twin with chrome, a
    // shaped tank in the unit's colour, stepped seat, fenders, exhaust, headlamp and bars.
    const paint = vpick([CK.red, CK.blue, 0x111111, 0x2e7d4f, 0xd8d4c8, 0xe0a020], i), chrome = 0xc8ccd0, dark = 0x2a2b2e;
    const R = 0.31, fx = 0.68, rx = -0.66, ay = y + R;
    for (const ax of [fx, rx]) {
      b.cyl(x + ax, ay, z, R, 0.12, CK.black, 14, Math.PI / 2);          // tyre
      b.cyl(x + ax, ay, z, R * 0.68, 0.13, chrome, 12, Math.PI / 2);      // rim
      b.cyl(x + ax, ay, z, R * 0.5, 0.135, dark, 10, Math.PI / 2);        // spokes, in shadow
      b.cyl(x + ax, ay, z, 0.06, 0.16, chrome, 8, Math.PI / 2);           // hub
    }
    // Fork: two raked legs from the front axle up to the steering head.
    const rake = 0.42, headX = fx - 0.24, headY = y + 0.98, legLen = Math.hypot(fx - headX, headY - ay);
    for (const zz of [-0.09, 0.09]) b.boxR(x + (fx + headX) / 2, (ay + headY) / 2, z + zz, 0.045, legLen, 0.045, chrome, 0, 0, rake);
    b.boxR(x + fx - 0.04, ay + R * 0.95, z, 0.36, 0.04, 0.16, paint, 0, 0, -0.35);   // front fender
    // Frame and swingarm.
    b.boxR(x + 0.12, y + 0.72, z, 0.95, 0.06, 0.08, dark, 0, 0, -0.18);                 // backbone
    b.boxR(x + (rx + 0.0) / 2, y + 0.38, z + 0.1, 0.72, 0.05, 0.05, dark, 0, 0, 0.06);   // swingarm
    b.boxR(x + (rx + 0.0) / 2, y + 0.38, z - 0.1, 0.72, 0.05, 0.05, dark, 0, 0, 0.06);
    // Engine: crankcase, two finned cylinders in a V, chrome covers.
    b.box(x + 0.02, y + 0.42, z, 0.42, 0.24, 0.28, 0x6f757b);
    for (const [cx, rz] of [[-0.07, 0.42], [0.13, -0.42]]) {
      b.boxR(x + cx, y + 0.64, z, 0.15, 0.3, 0.2, 0x9aa0a6, 0, 0, rz);
      for (const f of [0.55, 0.62, 0.69]) b.boxR(x + cx + (rz > 0 ? -1 : 1) * (f - 0.55) * 0.35, y + f + 0.02, z, 0.19, 0.02, 0.24, chrome, 0, 0, rz);
    }
    b.cyl(x + 0.02, y + 0.42, z + 0.15, 0.1, 0.03, chrome, 10, Math.PI / 2);         // primary cover
    // Exhaust: down from the cylinders and back along the right side to a chrome muffler.
    b.boxR(x + 0.2, y + 0.42, z + 0.17, 0.05, 0.32, 0.05, chrome, 0, 0, -0.5);
    b.cyl(x - 0.32, y + 0.3, z + 0.2, 0.05, 0.75, chrome, 8, 0, Math.PI / 2);
    b.cyl(x - 0.76, y + 0.33, z + 0.2, 0.065, 0.3, chrome, 8, 0, Math.PI / 2);
    // Tank: a fuller lower half and a rounded top, with a chrome cap.
    b.box(x + 0.22, y + 0.84, z, 0.5, 0.2, 0.3, paint);
    b.box(x + 0.2, y + 0.96, z, 0.4, 0.07, 0.24, paint);
    b.box(x + 0.27, y + 0.15 + 0.85, z, 0.06, 0.02, 0.06, chrome);
    // Seat: rider and passenger steps.
    b.box(x - 0.2, y + 0.83, z, 0.44, 0.09, 0.27, 0x18181a);
    b.box(x - 0.47, y + 0.88, z, 0.2, 0.1, 0.22, 0x18181a);
    // Rear fender over the wheel, a side panel and the tail lamp.
    b.boxR(x + rx + 0.06, ay + R * 0.92, z, 0.5, 0.04, 0.17, paint, 0, 0, 0.3);
    b.box(x - 0.3, y + 0.66, z, 0.3, 0.16, 0.22, paint);
    b.box(x - 0.6, y + 0.83, z, 0.04, 0.05, 0.12, 0xd02018);
    // Steering head: headlamp, bars with grips, and mirrors.
    b.cyl(x + headX + 0.12, headY - 0.02, z, 0.09, 0.08, chrome, 12, 0, Math.PI / 2);
    b.cyl(x + headX + 0.165, headY - 0.02, z, 0.07, 0.01, 0xfff4cc, 12, 0, Math.PI / 2);
    b.box(x + headX - 0.03, headY + 0.08, z, 0.05, 0.04, 0.66, chrome);
    for (const zz of [-0.3, 0.3]) {
      b.box(x + headX - 0.06, headY + 0.08, z + zz, 0.06, 0.05, 0.1, CK.black);
      b.box(x + headX - 0.02, headY + 0.22, z + zz * 0.9, 0.02, 0.18, 0.02, chrome);
      b.box(x + headX - 0.02, headY + 0.32, z + zz * 0.95, 0.03, 0.05, 0.08, chrome);
    }
  } },
  bicycles: { build: (b, x, y, z) => { carton(b, x, y, z, 1.3, 0.75, 0.25); b.box(x, y + 0.4, z + 0.126, 0.6, 0.3, 0.01, 0x2a7fd4); } },
  // (A base on short legs, two seat cushions between the arms, the back along +z with two back
  // cushions leaning on it: the seat towards the street, set out on the pavement.)
  sofa: { build: (b, x, y, z) => {
    for (const lx of [-0.95, 0.95]) for (const lz of [-0.36, 0.36]) b.box(x + lx, y + 0.04, z + lz, 0.06, 0.08, 0.06, 0x2a1d14);
    b.box(x, y + 0.24, z, 2.1, 0.32, 0.9, 0x2c4470);
    // (The back a cm in from the base's ends and the arms a cm out past them: shared planes flicker.)
    b.box(x, y + 0.6, z + 0.33, 2.08, 0.5, 0.24, 0x2c4470);
    for (const ax of [-0.96, 0.96]) b.box(x + ax, y + 0.53, z - 0.06, 0.2, 0.26, 0.78, 0x3d5a8a);
    for (const cx of [-0.42, 0.42]) {
      b.box(x + cx, y + 0.47, z - 0.1, 0.82, 0.14, 0.62, 0x4a6aa0);
      b.box(x + cx, y + 0.66, z + 0.15, 0.82, 0.36, 0.14, 0x4a6aa0);
    }
  } },
  tvs: { build: (b, x, y, z) => { carton(b, x, y, z, 1.3, 0.8, 0.18); b.box(x, y + 0.42, z + 0.091, 1.0, 0.5, 0.01, 0x111111); } },
  lumber: { build: (b, x, y, z, i) => {
    dunnage(b, x, y, z, 1.0);
    const y0 = y + DUNNAGE;
    b.box(x, y0 + 0.27, z, 3.6, 0.55, 1.0, vpick([0xd6b47a, 0xc9a46a], i));
    for (const xx of [-1.2, 0, 1.2]) b.box(x + xx, y0 + 0.275, z, 0.05, 0.6, 1.05, 0x222222);
  } },
  pipe: { build: (b, x, y, z, i) => {
    dunnage(b, x, y, z, 0.9);
    const c = vpick([0xc8743a, 0xe8e8e2], i), y0 = y + DUNNAGE;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) b.box(x, y0 + 0.08 + r * 0.14, z - 0.35 + k * 0.14, 3.6, 0.12, 0.12, c);
    for (const xx of [-1.2, 1.2]) b.box(x + xx, y0 + 0.235, z, 0.05, 0.49, 0.95, 0xd03030);
  } },
  serverRacks: { build: (b, x, y, z) => {
    b.box(x, y + 1.0, z, 0.65, 2.0, 1.0, 0x1a1c20);
    for (let k = 0; k < 6; k++) b.box(x + 0.326, y + 0.3 + k * 0.28, z - 0.3, 0.01, 0.04, 0.04, 0x2ef06a);
  } },
  xmasTrees: { build: (b, x, y, z) => {
    // A netted tree lying down along x, its trunk at the back and its tip at the front.
    b.cyl(x - 0.85, y + 0.3, z, 0.06, 0.25, 0x5a3a24, 6, 0, Math.PI / 2);
    b.cone(x + 0.1, y + 0.3, z, 0.3, 1.7, 0x1f6b3a, 7, 0, 0, -Math.PI / 2);
  } },
  pumpkins: { build: (b, x, y, z) => {
    b.box(x, y + 0.35, z, 1.0, 0.7, 1.0, 0x9a7444);
    for (const xx of [-0.25, 0.25]) for (const zz of [-0.25, 0.25]) b.ico(x + xx, y + 0.78, z + zz, 0.2, CK.orange, 0.8);
  } },
  flowers: { build: (b, x, y, z, i) => {
    b.cyl(x, y + 0.15, z, 0.15, 0.3, 0x5a6a7a, 8);
    for (let k = 0; k < 5; k++) b.ico(x + Math.cos(k * 1.3) * 0.08, y + 0.42 + (k % 2) * 0.08, z + Math.sin(k * 1.3) * 0.08, 0.07, vpick([0xe84393, 0xfdcb6e, 0xd63031, 0xa29bfe], i + k));
  } },
  frozen: { build: (b, x, y, z) => { b.box(x, y + 0.18, z, 0.6, 0.36, 0.42, 0x2a7fd4); b.box(x, y + 0.39, z, 0.62, 0.06, 0.44, CK.white); } },
  medical: { build: (b, x, y, z) => {
    b.box(x, y + 0.18, z, 0.55, 0.36, 0.4, CK.white);
    b.box(x + 0.276, y + 0.2, z, 0.01, 0.16, 0.05, CK.red); b.box(x + 0.276, y + 0.2, z, 0.01, 0.05, 0.16, CK.red);
  } },
  // A fish tote: blue, iced, a fish or two showing.
  seafood: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.15, z, 0.6, 0.3, 0.42, vpick([0x2a6fb8, 0x2a8fa8], i)); b.box(x, y + 0.305, z, 0.54, 0.02, 0.36, 0xe8f2f6);
    b.box(x - 0.08, y + 0.32, z + 0.05, 0.34, 0.04, 0.09, 0xa8b4bc); b.box(x + 0.1, y + 0.32, z - 0.08, 0.3, 0.035, 0.08, 0x8f9ca6);
  } },
  // Ship's stores on a pallet: cartons, sacks and a coil of rope, wrapped.
  shipStores: { build: (b, x, y, z) => {
    pallet(b, x, y, z);
    carton(b, x - 0.28, y + 0.16, z - 0.24, 0.55, 0.42, 0.45); carton(b, x + 0.28, y + 0.16, z - 0.24, 0.55, 0.42, 0.45);
    b.box(x, y + 0.36, z + 0.25, 1.1, 0.4, 0.45, 0xd9cfae);
    carton(b, x - 0.2, y + 0.58, z, 0.6, 0.38, 0.8);
    b.cyl(x + 0.32, y + 0.7, z, 0.26, 0.2, 0xc8a85a, 10); b.cyl(x + 0.32, y + 0.81, z, 0.1, 0.02, 0x8a6a3a, 8);
  } },
  // Nets and rope: a bundle of green net, tied, a coil of rope on top.
  nets: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.17, z, 0.7, 0.34, 0.5, vpick([0x3f6f4a, 0x2f5a6a, 0x6a5a2a], i)); b.box(x, y + 0.18, z, 0.06, 0.35, 0.51, 0xc8a85a);
    b.cyl(x + 0.05, y + 0.39, z, 0.2, 0.1, 0xd8c08a, 10); b.cyl(x + 0.05, y + 0.445, z, 0.08, 0.01, 0x8a6a3a, 8);
  } },
  // A surfboard: long, thin, narrower at its nose and tail, a stripe down it (lying flat: no fin
  // under it, which would stand it off the floor).
  surfboards: { build: (b, x, y, z, i) => {
    const c = vpick([0xf2f0ea, 0x2aa8c8, 0xf2c200, 0xe86a4a], i);
    b.box(x, y + 0.05, z, 2.0, 0.07, 0.52, c);
    b.box(x + 1.02, y + 0.05, z, 0.08, 0.06, 0.34, c);
    b.box(x - 1.02, y + 0.05, z, 0.06, 0.06, 0.3, c);
    b.box(x, y + 0.087, z, 1.9, 0.004, 0.06, vpick([0xc0392b, 0x1f3a93, 0x2e8b57], i));
  } },
  canoes: { build: (b, x, y, z, i) => {   // (boats.ts: a canoe, every third a kayak)
    const kind = i % 3 === 2 ? "kayak" : "canoe";
    boatAt(b, kind, x, y - boatExtent(kind).lo, z, 0, vpick([0x27ae60, 0xd35400, 0xc0392b, 0x1f6fb0], i));
  } },
  vending: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.92, z, 0.9, 1.85, 0.8, vpick([CK.red, CK.blue], i));
    b.box(x + 0.451, y + 1.1, z - 0.1, 0.01, 1.1, 0.5, 0x223344);
    for (let k = 0; k < 4; k++) b.box(x + 0.455, y + 0.75 + k * 0.25, z - 0.1, 0.01, 0.06, 0.4, vpick([CK.yellow, CK.green, CK.orange], k));
  } },
  // ---- rare ----
  grandPiano: { build: (b, x, y, z) => {
    b.box(x, y + 0.08, z, 1.9, 0.08, 1.6, 0x6a6a6a);                              // piano board
    b.box(x - 0.15, y + 0.6, z, 1.5, 0.9, 1.45, 0x0e0e10);
    b.cyl(x + 0.55, y + 0.6, z - 0.2, 0.6, 0.9, 0x0e0e10, 12);                   // the curve
    b.box(x - 0.89, y + 0.75, z, 0.04, 0.12, 1.3, CK.white);                       // keys edge
  } },
  // An upright piano, its keyboard along x on the +z side: a tall, shallow upper case over a
  // deeper lower one, the keys standing out on a shelf between the cheeks (the side arms), on
  // legs to the floor, with a music desk, a lid, and pedals; polished ebony or mahogany.
  upright: { build: (b, x, y, z, i) => {
    const wood = vpick([0x141416, 0x4a2214], i), trim = vpick([0x2a2a2e, 0x6b3a22], i);
    b.box(x, y + 0.65, z - 0.12, 1.5, 1.3, 0.36, wood);                           // upper case, full height
    b.box(x, y + 0.31, z + 0.01, 1.44, 0.62, 0.24, wood);                         // lower case
    b.box(x, y + 0.33, z + 0.135, 1.2, 0.48, 0.01, trim);                         // its front panel
    b.box(x, y + 1.315, z - 0.115, 1.54, 0.03, 0.4, trim);                        // lid
    b.box(x, y + 0.66, z + 0.15, 1.5, 0.05, 0.3, wood);                           // keybed shelf
    b.box(x, y + 0.705, z + 0.17, 1.3, 0.04, 0.2, CK.white);                      // white keys
    for (let k = 0; k < 36; k++) {                                                // black keys, in twos and threes
      const o = k % 5, oct = Math.floor(k / 5), at = oct * 7 + [0.5, 1.5, 3.5, 4.5, 5.5][o];
      b.box(x - 0.65 + (at + 0.5) * (1.3 / 52), y + 0.735, z + 0.125, 0.012, 0.025, 0.11, CK.black);
    }
    b.box(x, y + 0.76, z + 0.07, 1.3, 0.08, 0.04, wood);                          // fallboard, folded back
    b.box(x, y + 0.93, z + 0.075, 1.0, 0.18, 0.02, trim);                         // music desk
    for (const s of [-1, 1]) {
      b.box(x + s * 0.68, y + 0.72, z + 0.15, 0.08, 0.16, 0.3, wood);             // cheeks
      b.box(x + s * 0.68, y + 0.32, z + 0.24, 0.07, 0.64, 0.07, wood);            // legs
    }
    for (const px of [-0.07, 0, 0.07]) b.box(x + px, y + 0.06, z + 0.16, 0.035, 0.02, 0.07, CK.gold);   // pedals
  } },
  arcade: { build: (b, x, y, z, i) => {
    b.box(x, y + 0.9, z, 0.7, 1.8, 0.85, vpick([0x6c3483, 0x1f618d, 0x111111], i));
    b.box(x + 0.351, y + 1.25, z, 0.01, 0.45, 0.6, 0x4ad8ff);                    // screen glow
    b.box(x + 0.351, y + 1.65, z, 0.01, 0.16, 0.7, CK.yellow);                    // marquee
    b.box(x + 0.4, y + 0.95, z, 0.15, 0.06, 0.7, 0x333333);
  } },
  // The hot tub is open, on its pallet: a cabinet of wood panels stands round a white shell, its
  // lip a rim all round. Inside, a footwell lies between two benches along its sides, with jets in
  // its walls, two headrests on the rim and the controls at a corner. Its rim and shell walls are
  // `well.wall` thick and its floor is `well.floor` up (the driver steps down into it to cross it,
  // crew.ts).
  hotTub: { build: (b, x, y, z) => {
    pallet(b, x, y, z, 2.1, 2.1);
    const y0 = y + 0.14, H = 0.82, O = 1.0, S = 0.79, rim = 0xeef3f5, shell = 0xbfdce6, cab = 0x7a5536, trim = 0x5a3c24;
    for (const sd of [-1, 1]) {
      // The cabinet's sides (thin, outside) and the shell's walls inside them run along x and along
      // z.
      b.box(x, y0 + H / 2, z + sd * (O - 0.03), 2 * O, H, 0.06, cab); b.box(x + sd * (O - 0.03), y0 + H / 2, z, 0.06, H, 2 * O - 0.12, cab);
      b.box(x, y0 + H / 2, z + sd * (S + 0.075), 2 * S + 0.3, H, 0.15, shell); b.box(x + sd * (S + 0.075), y0 + H / 2, z, 0.15, H, 2 * S, shell);
      // The rim stands a little proud of the cabinet.
      b.box(x, y0 + H + 0.04, z + sd * (O - 0.1), 2 * O + 0.04, 0.08, 0.24, rim); b.box(x + sd * (O - 0.1), y0 + H + 0.04, z, 0.24, 0.08, 2 * O - 0.2, rim);
      // The panels' trims stand upright, three to a side, beside its corner posts.
      for (const k of [-0.5, 0, 0.5]) { b.box(x + k, y0 + H / 2, z + sd * (O + 0.002), 0.05, H, 0.01, trim); b.box(x + sd * (O + 0.002), y0 + H / 2, z + k, 0.01, H, 0.05, trim); }
      for (const sz of [-1, 1]) b.box(x + sd * (O - 0.05), y0 + H / 2, z + sz * (O - 0.05), 0.11, H, 0.11, trim);
      // A bench runs along each side, with jets in the wall above it and at the ends.
      b.box(x, y0 + 0.24, z + sd * (S - 0.21), 2 * S, 0.48, 0.42, shell);
      for (const k of [-0.5, 0, 0.5]) b.box(x + k, y0 + 0.62, z + sd * (S - 0.004), 0.06, 0.06, 0.01, 0x55606a);
      for (const k of [-0.2, 0.2]) b.box(x + sd * (S - 0.004), y0 + 0.36, z + k, 0.01, 0.06, 0.06, 0x55606a);
    }
    // The footwell's floor lies between the benches.
    b.box(x, y0 + 0.09, z, 2 * S, 0.18, 2 * S - 0.84, shell);
    // Two headrests sit on the rim at a corner each, and the controls at another.
    for (const sz of [-1, 1]) b.box(x - O + 0.16, y0 + H + 0.11, z + sz * 0.45, 0.12, 0.06, 0.3, 0x3a3e44);
    b.box(x + O - 0.18, y0 + H + 0.095, z + O - 0.18, 0.18, 0.03, 0.12, 0x2a2e34);
  } },
  jetSki: { build: (b, x, y, z) => {
    b.box(x, y + 0.06, z, 2.6, 0.12, 0.9, 0x555555);                              // stand
    boatAt(b, "jetski", x - 0.05, y + 0.12 - boatExtent("jetski", JETSKI).lo, z, 0, CK.yellow, JETSKI);   // (boats.ts: within its size)
  } },
  cheese: { build: (b, x, y, z) => {
    b.cyl(x, y + 0.45, z, 0.45, 0.36, 0xf4c430, 14, Math.PI / 2); b.cyl(x, y + 0.45, z, 0.46, 0.04, 0xc8961e, 14, Math.PI / 2);
  } },
  // (Four tiers in a box low enough to carry alone: a taller one put its top in the driver's face
  // as they stooped to set it down.)
  cake: { build: (b, x, y, z) => {
    b.box(x, y + 0.02, z, 0.72, 0.04, 0.72, 0xd8d8d8);
    for (let k = 0; k < 4; k++) b.cyl(x, y + 0.1 + k * 0.19, z, 0.3 - k * 0.06, 0.17, k % 2 ? 0xfff6e8 : 0xf8e0e8, 12);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.35, y + 0.45, z + sz * 0.35, 0.02, 0.9, 0.02, 0xe0f0ff);   // clear box edges
    b.box(x, y + 0.9, z, 0.72, 0.02, 0.72, 0xe0f0ff);
  } },
  gym: { build: (b, x, y, z) => {
    b.box(x, y + 0.15, z, 1.8, 0.3, 0.8, 0x2a2a2a); b.box(x, y + 0.31, z, 1.5, 0.02, 0.6, 0x111111);
    for (const sz of [-1, 1]) b.box(x + 0.8, y + 0.8, z + sz * 0.35, 0.06, 1.0, 0.06, 0x888888);
    b.box(x + 0.85, y + 1.28, z, 0.2, 0.15, 0.75, 0x444444);
  } },
  museumCrate: { build: (b, x, y, z) => {
    b.box(x, y + 0.7, z, 1.6, 1.4, 1.2, 0xb08a58);
    for (const xx of [-0.78, 0.78]) b.box(x + xx, y + 0.7, z, 0.06, 1.42, 1.22, 0x7a5a38);
    b.box(x, y + 0.9, z + 0.605, 0.9, 0.18, 0.01, CK.red); b.box(x, y + 0.6, z + 0.605, 0.25, 0.25, 0.01, CK.black);   // FRAGILE, arrow
  } },
  // ---- humorous ----
  // The cow is the farm's (cow.ts), a Holstein standing, baked; walking on and off it is the farm's
  // animated cow (loads.ts Herd), so its `legs` only size the herd's lead.
  cow: { legs: { lx: 0.6, lz: 0.2, h: 0.72, t: 0.14, color: () => CK.white }, build: (b, x, y, z, v) => {
    stampCow(b, x, z, 0, 0, false, v, y);
  } },
  goats: { legs: { lx: 0.26, lz: 0.1, h: 0.4, t: 0.07, color: (i) => GOAT_COLORS[((i % 3) + 3) % 3] }, build: (b, x, y, z, i, noLegs) => {
    const c = vpick(GOAT_COLORS, i);
    b.box(x, y + 0.55, z, 0.7, 0.32, 0.3, c); b.box(x + 0.4, y + 0.72, z, 0.22, 0.22, 0.18, c);
    for (const sz of [-1, 1]) b.box(x + 0.38, y + 0.86, z + sz * 0.05, 0.04, 0.1, 0.03, 0x666666);
    b.box(x + 0.46, y + 0.6, z, 0.05, 0.1, 0.05, c);                                                                   // beard
    if (!noLegs) legs4(b, x, y, z, 0.26, 0.1, 0.4, 0.07, c);
  } },
  gorilla: { build: (b, x, y, z) => {
    b.ico(x, y + 1.05, z, 0.65, 0x4a2a6a, 1.15); b.ico(x + 0.1, y + 1.95, z, 0.36, 0x4a2a6a);
    b.box(x + 0.4, y + 1.95, z, 0.08, 0.2, 0.36, 0x9a7aaa);                                                             // face
    for (const sz of [-1, 1]) { b.box(x + 0.1, y + 1.0, z + sz * 0.72, 0.3, 1.1, 0.3, 0x4a2a6a); b.box(x, y + 0.2, z + sz * 0.3, 0.35, 0.4, 0.3, 0x4a2a6a); }
  } },
  doughnut: { build: (b, x, y, z) => {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      b.ico(x + Math.cos(a) * 0.95, y + 1.3 + Math.sin(a) * 0.95, z, 0.36, 0xd9a066, 1);
      b.ico(x + Math.cos(a) * 0.95, y + 1.3 + Math.sin(a) * 0.95, z + 0.12, 0.3, CK.pink, 1);
    }
    for (let k = 0; k < 10; k++) { const a = k * 0.63; b.box(x + Math.cos(a) * 0.95, y + 1.3 + Math.sin(a) * 0.95, z + 0.4, 0.1, 0.03, 0.03, vpick([CK.yellow, CK.blue, 0x2ecc71, CK.white], k)); }
  } },
  ducks: { build: (b, x, y, z) => {
    b.box(x, y + 0.6, z, 1.4, 1.2, 1.2, 0xb08a58); b.box(x, y + 0.9, z + 0.605, 0.8, 0.3, 0.01, CK.yellow);
    for (const xx of [-0.35, 0.3]) for (const zz of [-0.3, 0.25]) { b.box(x + xx, y + 1.28, z + zz, 0.22, 0.18, 0.18, CK.yellow); b.box(x + xx + 0.13, y + 1.3, z + zz, 0.07, 0.04, 0.08, CK.orange); }
  } },
  gnomes: { build: (b, x, y, z) => {
    pallet(b, x, y, z);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      const gx = x - 0.45 + c * 0.225, gz = z - 0.36 + r * 0.24;
      b.box(gx, y + 0.27, gz, 0.12, 0.2, 0.12, vpick([0x2e86c1, 0x27ae60], r + c)); b.box(gx + 0.05, y + 0.33, gz, 0.04, 0.1, 0.1, CK.white);
      b.cone(gx, y + 0.48, gz, 0.07, 0.22, CK.red, 5);
    }
  } },
  bowling: { build: (b, x, y, z, i) => { b.ico(x, y + 0.25, z, 0.25, vpick([0x1f3a93, 0xc0392b, 0x111111, 0x8e44ad], i)); } },
  penguin: { build: (b, x, y, z) => {
    b.box(x, y + 0.45, z, 0.8, 0.9, 0.8, 0xb08a58);
    for (const yy of [0.3, 0.55]) for (const zz of [-0.2, 0, 0.2]) b.box(x + 0.401, y + yy, z + zz, 0.01, 0.06, 0.06, 0x2a1a0a);   // air holes
  } },
  trophy: { build: (b, x, y, z) => {
    b.box(x, y + 0.06, z, 0.24, 0.12, 0.24, 0x2a2a2a); b.cyl(x, y + 0.22, z, 0.03, 0.2, CK.gold, 6);
    b.cyl(x, y + 0.45, z, 0.13, 0.26, CK.gold, 10); for (const sz of [-1, 1]) b.box(x, y + 0.48, z + sz * 0.16, 0.03, 0.12, 0.05, CK.gold);
  } },
  envelope: { build: (b, x, y, z) => { b.box(x, y + 0.01, z, 0.24, 0.02, 0.11, CK.white); b.box(x + 0.06, y + 0.021, z, 0.04, 0.002, 0.03, CK.red); } },
  sailboat: { build: (b, x, y, z) => {
    b.box(x, y + 0.2, z, 4.2, 0.2, 1.0, 0x555555);                                                                    // boat trailer
    for (const sz of [-0.45, 0.45]) b.box(x, y + 0.42, z + sz, 3.2, 0.24, 0.12, 0x3a3a3a);                            // its bunks
    boatAt(b, "sailboat", x - 0.1, y + 0.54 - boatExtent("sailboat", TRAILER_SAILER).lo, z, 0, 0x2a5fb0, TRAILER_SAILER);   // (boats.ts: mast down for the road)
  } },
  toilet: { build: (b, x, y, z) => {
    b.box(x, y + 1.1, z, 1.1, 2.2, 1.1, 0x2a7fd4); b.box(x, y + 2.25, z, 1.15, 0.1, 1.15, CK.white);
    b.box(x + 0.556, y + 1.0, z, 0.01, 1.9, 0.8, 0x1f6ab8); b.box(x + 0.56, y + 1.95, z + 0.2, 0.01, 0.12, 0.2, 0x2ecc71);  // door, VACANT
  } },
  // Baton in-jokes.
  teeth: { build: (b, x, y, z) => {   // a jar, labelled, full of teeth
    b.cyl(x, y + 0.1, z, 0.08, 0.2, 0xcfe6ee, 10); b.cyl(x, y + 0.215, z, 0.085, 0.03, 0x8a8f94, 10);
    for (let i = 0; i < 9; i++) b.box(x + Math.cos(i * 2.4) * 0.04, y + 0.03 + (i % 4) * 0.04, z + Math.sin(i * 2.4) * 0.04, 0.025, 0.03, 0.022, 0xfffaf0);
    b.box(x + 0.081, y + 0.11, z, 0.004, 0.06, 0.09, 0xf2f2ea);
  } },
  redPanda: { build: (b, x, y, z) => {   // giant plush, sitting
    const fur = 0xc4502a, dark = 0x3a2420, cream = 0xf2e6d6;
    b.ico(x, y + 0.6, z, 0.55, fur, 1.1); b.ico(x + 0.15, y + 0.45, z, 0.35, dark, 1.2);
    b.ico(x + 0.05, y + 1.3, z, 0.4, fur, 0.9); b.ico(x + 0.38, y + 1.24, z, 0.18, cream, 0.8);
    for (const k of [-0.24, 0.24]) { b.ico(x + 0.22, y + 1.36, z + k, 0.1, cream); b.cone(x, y + 1.68, z + k * 1.3, 0.12, 0.22, fur, 5); b.ico(x + 0.36, y + 1.36, z + k * 0.5, 0.035, 0x111111); }
    for (let i = 0; i < 5; i++) b.ico(x - 0.5 - i * 0.08, y + 0.2 + i * 0.16, z - 0.35, 0.2, i % 2 ? cream : fur);
  } },
  capybara: { build: (b, x0, y, z) => {   // giant plush: a placid barrel with a square head
    const fur = 0x8a6a48, dark = 0x5a4430, x = x0 - 0.1;   // (centred on its length: its head out no further than its size says)
    b.ico(x - 0.15, y + 0.55, z, 0.6, fur, 0.95);
    b.box(x + 0.5, y + 0.85, z, 0.6, 0.5, 0.5, fur); b.box(x + 0.82, y + 0.78, z, 0.08, 0.32, 0.42, dark);
    for (const k of [-0.2, 0.2]) { b.ico(x + 0.42, y + 1.14, z + k, 0.08, dark); b.ico(x + 0.7, y + 0.95, z + k, 0.035, 0x111111); }
    for (const sx of [-0.45, 0.25]) for (const sz of [-0.3, 0.3]) b.box(x + sx, y + 0.1, z + sz, 0.16, 0.2, 0.16, dark);
  } },
  frog: { build: (b, x, y, z) => {       // inflatable, slightly smug
    const g = 0x3fae49;
    b.ico(x, y + 0.65, z, 0.75, g, 0.85);
    for (const k of [-0.38, 0.38]) { b.ico(x + 0.35, y + 1.25, z + k, 0.24, g); b.ico(x + 0.48, y + 1.3, z + k, 0.14, 0xffffff); b.ico(x + 0.58, y + 1.31, z + k, 0.07, 0x111111); }
    b.box(x + 0.62, y + 0.8, z, 0.04, 0.05, 0.7, 0x1d5e24);
    for (const k of [-0.55, 0.55]) b.ico(x + 0.4, y + 0.1, z + k, 0.25, g, 0.5);
  } },
};
