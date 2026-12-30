import { bounds, chain, type V2, type V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { arch, at, ball, block, circle, facing, hoop, lathe, loft, outline, rect, sheet, slab, smooth, tube, turnX, turnY, turnZ, type Outline, type Shape } from "../tool/shapes";
import { awning, door, shop, spot, wall, win } from "./kit";
import { C } from "./palette";

// The Canes slice patterned sticks, and the Presses use moulds and extruders. Both lie west of the river.

/** A flat round of cane that faces the street, `h` thick, its back at z. */
const round = (R: number, x: number, y: number, z: number, h: number, n: V2, edge = 0.04): Shape =>
  at(facing(loft(circle(R, ...n), [[0, 0], [0, h - edge], [edge, h]], { bottom: false, far: [[0, 0], [0, h]] })), x, y, z);
/** The same as one flat fan, for the far level, where only its face is seen. */
const flat = (o: Outline, x: number, y: number, z: number): Shape => at(facing(loft(o, [[0, 0]], { bottom: false })), x, y, z);
/** An outline that keeps its own corners near as well as far. */
const plainly = (pts: V2[]): Outline => { const o = outline(pts); return { ...o, ring: (inset) => o.ring(inset, true) }; };
/** Petals about (x, y), each a fat drop with its point to the middle, from r0 out to r1. The one that would hang over a door at the foot can be left out. */
function petals(m: Model, n: number, x: number, y: number, z: number, r0: number, r1: number, wide: number, color: number, o: { h?: number; foot?: false; only?: "near" } = {}): void {
  const l = r1 - r0, h = o.h ?? 0.08, drop: V2[] = [[0, -l / 2], [wide * 0.42, 0], [wide * 0.5, l * 0.27], [wide * 0.22, l / 2], [-wide * 0.22, l / 2], [-wide * 0.5, l * 0.27], [-wide * 0.42, 0]];
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i / n) * Math.PI * 2, r = (r0 + r1) / 2;
    if (o.foot === false && Math.sin(a) < -0.95) continue;
    m.add(at(turnZ(facing(loft(plainly(drop), [[0, 0], [0.035, h]], { bottom: false })), a - Math.PI / 2), x + Math.cos(a) * r, y + Math.sin(a) * r, z), color, { lumps: 0.3, only: o.only });
  }
}

function flowerHouse(): Model {
  const m = new Model("building", [2500, 500], 260), w = 2.0, h = 2.0, y = 1.24, z = 0.5, clay = C.lilac, f = 0.86, body = arch(w, h + 0.1, 8);
  // The house behind is a short loaf with a round top, so that the slice hides all but its shoulders.
  m.add(at(facing(loft({ ...body, ring: (inset, far) => (far ? arch(w, h + 0.1, 4) : body).ring(inset, false) }, [[0.1, -0.9], [0, -0.8], [0, -0.35], [0, 0.1], [0, z + 0.1]], { far: [[0.03, -0.9], [0, z + 0.1]] })), 0, h / 2 - 0.05, 0), clay, { lumps: 1.2 });
  // The slice: a plum skin, a cream ring, a violet middle and the flower that runs through the whole stick.
  m.add(at(facing(loft(circle(1.2, 24, 14), [[0.1, 0], [0, 0.09], [0, 0.29], [0.09, 0.38]], { far: [[0, 0], [0, 0.38]] })), 0, y, z - 0.05), C.plum, { lumps: 1 });
  m.add(round(1.03, 0, y, z + 0.2, 0.17, [22, 12]), C.cream, { lumps: 0.3 }).add(round(0.9, 0, y, z + 0.2, 0.2, [20, 12]), C.violet, { lumps: 0.3 });
  petals(m, 8, 0, y, z + 0.38, 0.22, 0.87, 0.47, C.cream, { foot: false });
  m.add(round(0.36, 0, y, z + 0.3, 0.22, [14, 8]), C.mustard, { lumps: 0.3 }).add(round(0.24, 0, y, z + 0.35, 0.2, [12, 8], 0.02), C.lamp, { glow: true, lumps: 0 });
  door(m, 0, f, C.tomato, { h: 0.74, frame: C.mustard });
  // Its chimney is an offcut of thinner stick.
  stick(m, (q) => at(q, -0.45, h - 0.35, -0.5), 0.17, 0.95, 2, 0.5, C.cream, C.plum, [6, 3]);
  m.add(ball(-0.45, h + 0.6, -0.5, 0.2, 0.1, 0.2, [8, 5]), C.mustard, { lumps: 0.3 });
  m.warp = hand(2.6, { belly: 0.04, lean: [0.08, 0], seed: 261, wander: 0.13 });
  for (const s of ["left", "right"] as const) win(m, s, s === "left" ? -0.3 : 0.3, 1.0, w / 2, { frame: C.cream, wall: clay });
  win(m, "back", 0.42, 1.12, 0.9, { frame: C.cream, wall: clay }); door(m, -0.4, 0.9, C.plum, { side: "back", arch: false, wall: clay });
  m.body = [1.9, 1.4, 1.3];
  return m;
}

/** A stick of rock standing on the origin, l long: n fat stripes of each of two colours winding `turns` times round it, and its cut ends all of the second. */
function stick(m: Model, to: (s: Shape) => Shape, R: number, l: number, n: number, turns: number, a: number, b: number, cells: V2): void {
  // The stripes have no distance of their own, so a core that is never drawn makes their creases.
  const wide = Math.PI / n, fine: V2 = n < 3 ? [3, 2] : [2, 1], over = (u: number, t: number) => t - u * turns * Math.PI * 2;
  m.add({ ...to(lathe([[R, 0], [R, l]])), skin: () => ({ pos: [], idx: [] }) }, a);
  for (let i = 0; i < n * 2; i++) m.add(to(sheet((u, v) => {
    const t = over(u, (i - v) * wide), r = R + (u === 0 || u === 1 ? 0 : 0.17 * R * Math.sin(Math.PI * v));   // (the ends are plain rounds, for a cap to fit)
    return [Math.sin(t) * r, u * l, Math.cos(t) * r];
  }, [cells[0], fine[0]], [cells[1], fine[1]])), i % 2 ? b : a, { lumps: 0 });
  // An end takes its corners from the stripes', so that no crack is left between them.
  const end = (u: number): Outline => ({ ...circle(R), ring: (_, far) => { const k = n * 2 * fine[far ? 1 : 0]; return Array.from({ length: k }, (_, i): V2 => { const t = over(u, -(i / k) * Math.PI * 2); return [Math.sin(t) * R, Math.cos(t) * R]; }); } });
  m.add(to(loft(end(1), [[0, l]], { bottom: false })), b, { lumps: 0 }).add(to(loft(end(0), [[0, 0]], { top: false })), b, { lumps: 0 });
}

function rockShop(): Model {
  const m = new Model("building", [2500, 500], 264), w = 2.0, h = 1.5, d = 1.6, f = 0.72, clay = C.lilac;
  m.add(at(slab(w, h + 0.1, d, 0.22, { bottom: false, edge: 0.14, rows: [0.3, 0.7, 1.15], cuts: [3, 3], bend: [2, 0] }), 0, -0.1, f - d / 2), clay, { lumps: 1.4 });
  for (const s of [-1, 1]) {
    stick(m, (q) => at(q, s * 0.99, -0.05, 0.56), 0.27, 2.22, 2, s * 1.1, C.cream, C.plum, [10, 4]);
    m.add(ball(s * 0.99, 2.25, 0.56, 0.38, 0.24, 0.38, [10, 5]), C.pink, { lumps: 0.4 });
  }
  // Three more sticks lie on the roof with their patterned ends to the street: two flowers and a target.
  const R = 0.36, z = 0.86, l = 1.6;
  ([[-0.39, h + 0.34, C.violet, C.cream, C.mustard], [0.39, h + 0.34, C.tomato, C.cream, C.tomato], [0, h + 1.0, C.plum, C.butter, C.tomato]] as const).forEach(([x, y, stripe, petal, eye], i) => {
    stick(m, (q) => at(turnX(q, Math.PI / 2), x, y, z - l), R, l, 2, 0.36, C.cream, stripe, [5, 2]);
    m.add(turnY(flat(circle(R * 0.7, 10, 5), -x, y, l - z + 0.01), Math.PI), C.cream, { lumps: 0, only: "near" });
    if (i === 1) m.add(round(R * 0.8, x, y, z - 0.03, 0.1, [12, 7]), petal, { lumps: 0.3, only: "near" }).add(flat(circle(R * 0.8, 12, 6), x, y, z + 0.02), petal, { lumps: 0, only: "far" });
    else {
      petals(m, 5, x, y, z + 0.02, 0.04, R * 0.9, 0.3, petal, { h: 0.06, only: "near" });
      m.add(flat(plainly(Array.from({ length: 10 }, (_, k): V2 => { const a = Math.PI / 2 + (k / 10) * Math.PI * 2, q = R * (k % 2 ? 0.45 : 0.94); return [Math.cos(a) * q, Math.sin(a) * q]; })), x, y, z + 0.02), petal, { lumps: 0, only: "far" });
    }
    m.add(round(R * 0.36, x, y, z, 0.13, [8, 5], 0.03), eye, { lumps: 0.2, only: "near" }).add(flat(circle(R * 0.36, 8, 4), x, y, z + 0.11), eye, { lumps: 0, only: "far" });
  });
  shop(m, -0.26, 0.6, f, 0.76, 0.5, C.cream, clay); door(m, 0.43, f, C.cobalt, { frame: C.cream, wall: clay });
  awning(m, 0, 1.32, f, 1.44, 4, C.pink, C.cream);
  for (const s of ["left", "right"] as const) win(m, s, s === "left" ? -0.4 : 0.4, 0.9, w / 2, { frame: C.cream, wall: clay });
  win(m, "back", 0.45, 0.95, d - f, { wall: clay }); door(m, -0.4, d - f, C.plum, { side: "back", arch: false, wall: clay });
  m.warp = hand(2.6, { belly: 0.05, lean: [-0.06, 0], seed: 265, wander: 0.1 });
  m.body = [1.9, 1.5, 1.4];
  return m;
}

/** A wide door that rolls up: a fat frame and a stack of flat coils, with a dark foot where it meets the ground. */
function dock(m: Model, u: number, out: number, w: number, h: number, color: number, frame: number, n = 5): void {
  const put = spot(0, u, h / 2, out), flat = (g: number) => rect(w + g * 2, h + g * 2, 0.06, { bend: [1, 0] }), s = h / n;
  m.add(put(facing(loft(flat(0.12), [[0, -0.2], [0, 0.07], [0.04, 0.12]], { bottom: false, far: [[0, -0.2], [0, 0.1]] }))), frame, { lumps: 0.4 });
  m.add(put(facing(loft(flat(0), [[0, 0.05], [0, 0.14]], { bottom: false }))), color, { lumps: 0.2 });
  for (let i = 0; i < n; i++) m.add(put(tube([[0.05 - w / 2, (i + 0.5) * s - h / 2, 0.12], [w / 2 - 0.05, (i + 0.5) * s - h / 2, 0.12]], s * 0.46, s * 0.46, { sides: [6, 4] })), color, { only: "near", lumps: 0.3 });
}

function mouldWorks(): Model {
  const m = new Model("building", [2500, 500], 268), w = 3.9, h = 1.45, top = 2.35, d = 2.1, f = d / 2, clay = C.clay;
  // One bent sheet is the front, the roof and the back. The ribs and the seam are the same line drawn further out.
  const line = (g: number): V2[] => [[f + g, -0.1], [f + g, h], [f * 0.72 + g * 0.7, h + 0.5 + g * 0.7], [f * 0.3 + g * 0.3, top + g], [-f * 0.3 - g * 0.3, top + g], [-f * 0.72 - g * 0.7, h + 0.5 + g * 0.7], [-f - g, h], [-f - g, -0.1]];
  const along = (g: number, x: number, wide: number, r: number, cuts: number) => {
    const n = Math.max(1, cuts), rows = Array.from({ length: n + 1 }, (_, i): V2 => [0, -wide / 2 + r + ((wide - 2 * r) * i) / n]);
    return at(turnY(facing(loft(outline(line(g), 0.12), [[r, -wide / 2], ...rows, [r, wide / 2]], { far: [[0, -wide / 2], [0, wide / 2]] })), Math.PI / 2), x, 0, 0);
  };
  m.add(along(0, 0, w, 0.12, 6), clay, { lumps: 1.6 });
  for (const x of [-1.7, 1.02, 1.7]) m.add(along(0.11, x, 0.26, 0.07, 1), C.biscuit, { lumps: 0.5 });
  m.add(along(0.2, -0.06, 0.28, 0.1, 1), C.cobalt, { lumps: 1.4 });
  dock(m, -0.98, f, 1.1, 1.05, C.mustard, C.cream);
  door(m, 0.48, f, C.tomato, { wall: clay });
  win(m, "front", 1.38, 0.85, f, { pane: C.lamp, wall: clay });
  for (const s of ["left", "right"] as const) for (const u of [-0.45, 0.45]) win(m, s, u, 1.0, w / 2, { wall: clay });
  for (const x of [-1.3, 0.55]) win(m, "back", x, 0.95, f, { wall: clay }); door(m, -0.6, f, C.cobalt, { side: "back", arch: false, wall: clay });
  // The holes the clay was poured in by were never trimmed off.
  for (const [x, l] of [[-1.05, 0.55], [0.5, 0.42]] as const) m.add(at(lathe([[0.2, 0], [0.17, l * 0.5], [0.3, l], [0.24, l + 0.05], [0.16, l - 0.08]], { n: [10, 6], far: [[0.18, 0], [0.18, l * 0.5], [0.3, l]] }), x, top - 0.08, 0), C.cream, { lumps: 0.5 });
  m.warp = hand(2.8, { belly: 0.04, lean: [0.06, 0], seed: 269, wander: 0.18 });
  m.body = [3.7, 1.4, 1.9];
  return m;
}

/** A length squeezed through a hole: `hole` gives its radius all the way round, and the path keeps to one x. */
function squeeze(path: V3[], hole: number[], few = 2): Shape {
  const n = hole.length;
  const skin = (far: boolean) => {
    const at = path.filter((_, i) => !far || i % few === 0 || i === path.length - 1), last = at.length - 1, pos: number[] = [], idx: number[] = [];
    at.forEach((p, i) => {
      const a = at[Math.max(0, i - 1)], b = at[Math.min(last, i + 1)], l = Math.hypot(b[1] - a[1], b[2] - a[2]), up = (b[2] - a[2]) / l, out = -(b[1] - a[1]) / l;
      hole.forEach((r, j) => { const t = Math.PI / 2 + (j / n) * Math.PI * 2, s = Math.sin(t) * r; pos.push(p[0] + Math.cos(t) * r, p[1] + s * up, p[2] + s * out); });
    });
    for (let i = 0; i < last; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); idx.push(a, b, a + n, a + n, b, b + n); }
    for (const [i, turned] of [[0, true], [last, false]] as const) { const c = pos.length / 3; pos.push(...pos.slice(i * n * 3, (i + 1) * n * 3), ...at[i]); for (let j = 0; j < n; j++) { const a = c + j, b = c + ((j + 1) % n); idx.push(...(turned ? [b, a, c + n] : [a, b, c + n])); } }   // (an end has corners of its own, so its edge is as sharp as a cut, and lumps would open it)
    return { pos, idx };
  };
  return { skin, f: chain(path, () => Math.min(...hole)), b: bounds(skin(false).pos) };
}

function extruderWorks(): Model {
  const m = new Model("building", [2500, 500], 272), w = 3.6, h = 1.35, d = 2, f = 0.9, clay = C.biscuit, z = -0.3;
  m.add(at(wall(w, h, d), 0, 0, f - d / 2), clay, { lumps: 1.4 }).add(at(hoop(w + 0.04, d + 0.04, h, 0.12), 0, 0, f - d / 2), C.clay);
  // The press: a pot, two posts, a beam, and a screw through it with a bar to turn it by.
  m.add(at(lathe([[0.72, 0], [0.72, 0.1], [0.66, 0.16], [0.66, 0.92], [0.74, 0.98], [0.74, 1.1], [0.62, 1.12]], { n: [16, 9], far: [[0.7, 0], [0.7, 1.1]] }), 0, h - 0.02, z), C.cobalt, { lumps: 0.6 });
  for (const s of [-1, 1]) m.add(block(s * 0.98, h + 0.88, z, 0.27, 1.85, 0.36, 0.07), C.clay, { lumps: 0.6 });
  m.add(block(0, h + 1.72, z, 2.4, 0.36, 0.6, 0.1), C.clay, { lumps: 0.8 });
  m.add(at(lathe([[0.2, 0], [0.2, 1.7]], { n: [8, 6] }), 0, h + 0.95, z), C.cream, { lumps: 0.3 });
  const thread = Array.from({ length: 25 }, (_, i): V3 => { const a = (i / 24) * Math.PI * 2 * 3.5; return [Math.sin(a) * 0.2, h + 1.0 + (i / 24) * 1.55, z + Math.cos(a) * 0.2]; });
  m.add(tube(thread, 0.1, 0.1, { sides: [4, 3] }), C.mustard, { only: "near", lumps: 0.2 });
  m.add(tube([[-0.75, h + 2.62, z], [0.75, h + 2.72, z]], 0.1, 0.1, { sides: [6, 4], every: 1 }), C.mustard);
  for (const s of [-1, 1]) m.add(ball(s * 0.78, h + 2.67 + s * 0.05, z, 0.19, 0.19, 0.19, [8, 5]), C.tomato, { lumps: 0.4 });
  // It squeezes out a star between two rounds. They all sag over the edge of the roof, and the star's end faces the street.
  const star = (r: number) => Array.from({ length: 10 }, (_, i) => (i % 2 ? r * 0.52 : r)), plain = (r: number) => Array.from({ length: 8 }, () => r);
  const sag = (x: number, y: number, out: number, drop: number) => smooth([[x, y, z + 0.4], [x, y + 0.02, 0.6], [x, y - 0.04, f + out * 0.6], [x, y - drop * 0.5, f + out], [x, y - drop, f + out * 1.1]], 2);
  m.add(squeeze(smooth([[0, h + 0.5, z + 0.4], [0, h + 0.55, 0.6], [0, h + 0.46, f + 0.12], [0, h + 0.42, f + 0.38]], 2), star(0.46), 3), C.pink, { lumps: 0 });
  // The star has a paler star through its middle, so that its end shows from down the street.
  m.add(at(turnX(facing(loft(plainly(star(0.34).map((r, i): V2 => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; })), [[0, 0], [0, 0.1]], { bottom: false })), 0.13), 0, h + 0.42, f + 0.36), C.cream, { lumps: 0 });
  m.add(squeeze(sag(-0.62, h + 0.32, 0.24, 0.85), plain(0.22), 4), C.tomato, { lumps: 0 });
  m.add(squeeze(sag(0.62, h + 0.32, 0.24, 0.55), plain(0.22), 4), C.butter, { lumps: 0 });
  dock(m, -0.95, f, 1.1, 0.92, C.cobalt, C.cream);
  door(m, 0.35, f, C.tomato, { wall: clay }); win(m, "front", 1.15, 0.72, f, { w: 0.5, wall: clay });
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.75, w / 2, { wall: clay });
  win(m, "back", 0.9, 0.75, d - f, { wall: clay }); door(m, -0.5, d - f, C.cobalt, { side: "back", arch: false, wall: clay });
  m.warp = hand(3.6, { belly: 0.05, lean: [0.12, 0], seed: 273, wander: 0.12 });
  m.body = [3.5, 1.3, 1.9];
  return m;
}

export const buildings: Record<string, () => Model> = { flowerHouse, rockShop, mouldWorks, extruderWorks };
