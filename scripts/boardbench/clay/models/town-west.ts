import { bounds, chain, noise, type Field, type V2, type V3 } from "../tool/field";
import { hand, Model, type Warp } from "../tool/model";
import { arch, at, circle, dry, facing, lathe, loft, outline, puck, rect, sheet, slab, smooth, tube, turnY, turnZ, type Outline, type Shape, type Skin } from "../tool/shapes";
import { door, shop, spot, TURN, win, winRound, winTurned, type Side } from "./kit";
import { C } from "./palette";

// More of the west bank: Slabside's sheets, the Wheel's marbled pots and the Canes' slices. The helpers that make them are those of the quarters' own files.

/** A skin stretched over rings of points at chosen heights, each ring running from +x towards +z, with both ends closed. */
function skein(ring: (y: number, far: boolean) => V3[], near: number[], few: number[], f: Field): Shape {
  const skin = (far: boolean): Skin => {
    const rings = (far ? few : near).map((y) => ring(y, far)), n = rings[0].length, last = rings.length - 1, pos = rings.flat(2), idx: number[] = [];
    for (let r = 0; r < last; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
    for (const [r, up] of [[0, false], [last, true]] as const) {
      const c = pos.length / 3; pos.push(...[0, 1, 2].map((k) => rings[r].reduce((s, p) => s + p[k] / n, 0)));
      for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); idx.push(...(up ? [b, a, c] : [a, b, c])); }
    }
    return { pos, idx };
  };
  return { skin, f, b: bounds(skin(false).pos) };
}
/** Straight lines through rows of [y, value]. */
const along = (rows: V2[]) => (y: number): number => {
  const i = Math.max(1, rows.findIndex((r) => r[0] >= y)), [a, b] = y > rows[rows.length - 1][0] ? rows.slice(-2) : [rows[i - 1], rows[i]];
  return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
};

/** Which clay is at a place: the whole part of the number picks a colour, round and round the list. `turn` is how far round the upright axis it is, from 0 to 1. */
type Swirl = (x: number, y: number, z: number, turn: number) => number;
/** Bands of n colours that climb round the axis once a turn and wander by `wild` of a band, `rise` bands to a unit of height. */
const swirl = (n: number, seed: number, rise = 3, wild = 1.7): Swirl => (x, y, z, turn) =>
  y * rise + turn * n + wild * (noise(x * 1.25, y * 1.25, z * 1.25, seed) + 0.45 * noise(x * 2.7, y * 2.7, z * 2.7, seed + 5));

/**
 * Mixed clay: an outline carried up through a profile, as a loft is, with its skin cut along the edges of the swirl's bands into one
 * piece for each colour. A row drawn in to the axis closes the end. The pieces share their edges, so they take no lumps of their own.
 */
function marble(m: Model, o: Outline, near: V2[], far: V2[], hues: number[], mix: Swirl, put: (s: Shape) => Shape = (s) => s): void {
  const least = Math.min(...o.reach) - 0.004;
  const cut = (few: boolean): Skin[] => {
    const out = hues.map(() => ({ skin: { pos: [], idx: [] } as Skin, seen: new Map<string, number>() }));
    const rows = (few ? far : near).map(([inset, y]) => {
      const ring = o.ring(Math.min(inset, least), few), first = Math.atan2(ring[0][1], ring[0][0]) / (Math.PI * 2);
      return [...ring, ring[0]].map(([x, z], i) => {
        const a = Math.atan2(z, x) / (Math.PI * 2), turn = i === ring.length ? first + 1 : a < first - 1e-6 ? a + 1 : a;
        const p: V3 = inset >= least ? [0, y, 0] : [x, y, z], v = mix(...p, turn), whole = Math.round(v);
        return [...p, Math.abs(v - whole) < 0.14 ? whole : v];   // (an edge that passes close by a corner goes through it, which saves slivers)
      });
    });
    const clip = (poly: number[][], level: number, side: number) => poly.flatMap((p, i) => {
      const q = poly[(i + 1) % poly.length], a = (p[3] - level) * side, b = (q[3] - level) * side, t = a / (a - b);
      return [...(a >= 0 ? [p] : []), ...(a * b < 0 ? [p.map((v, k) => (k === 3 ? level : v + (q[k] - v) * t))] : [])];
    });
    const face = (poly: number[][]) => {
      const lo = Math.floor(Math.min(...poly.map((p) => p[3]))), hi = Math.max(lo + 1, Math.ceil(Math.max(...poly.map((p) => p[3]))));
      for (let k = lo; k < hi; k++) {
        const { skin, seen } = out[((k % hues.length) + hues.length) % hues.length];
        const ids = clip(clip(poly, k, 1), k + 1, -1).map((p) => {
          const key = p.slice(0, 3).map((v) => Math.round(v * 2000)).join();
          if (!seen.has(key)) { seen.set(key, skin.pos.length / 3); skin.pos.push(p[0], p[1], p[2]); }
          return seen.get(key)!;
        }).filter((v, i, all) => v !== all[(i + 1) % all.length]);
        for (let i = 2; i < ids.length; i++) skin.idx.push(ids[0], ids[i - 1], ids[i]);
      }
    };
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < rows[r].length; i++) {
      const a = rows[r][i], b = rows[r][i + 1], c = rows[r + 1][i], d = rows[r + 1][i + 1];
      if ((few ? far : near)[r][0] < least) face([a, c, b]);
      if ((few ? far : near)[r + 1][0] < least) face([b, c, d]);
    }
    return out.map((q) => q.skin);
  };
  // The body has no skin. It holds the creases and buries the backs of what is pressed on it, and lies a little inside, clear of the flat sides of the far skin.
  const body = loft(o, near.map(([inset, y]): V2 => [Math.min(inset, least), y])), skins = [cut(false), cut(true)];
  m.add(put({ ...body, f: (x, y, z) => body.f(x, y, z) + 0.08, skin: () => ({ pos: [], idx: [] }) }), hues[0], { lumps: 0 });
  hues.forEach((hue, i) => m.add(dry(put({ ...body, skin: (few) => skins[few ? 1 : 0][i] })), hue, { lumps: 0 }));
}
/** The same for a round thing, from rows of [radius, y]. */
const thrown = (m: Model, n: V2, near: V2[], far: V2[], hues: number[], mix: Swirl, put?: (s: Shape) => Shape): void => {
  const R = Math.max(...near.map((r) => r[0])), inset = (p: V2[]) => p.map(([r, y]): V2 => [R - r, y]);
  marble(m, circle(R, ...n), inset(near), inset(far), hues, mix, put);
};
/** Adds what `draw` makes after moving it as a whole, so that doors and signs can go on what is round or tipped over. */
function onto(m: Model, move: (s: Shape) => Shape, draw: (t: Model) => void): void {
  const t = new Model(m.tag, m.budget, m.seed);
  draw(t);
  for (const p of t.pieces) { const s = move(p.s); m.pieces.push({ ...p, s, b: s.b, against: p.against && move(p.against) }); }
}
const ring = (R: number, y: number, r: number, n = 14, sides: V2 = [5, 3]): Shape =>
  at(tube(Array.from({ length: n }, (_, i): V3 => { const t = (i / n) * Math.PI * 2; return [Math.cos(t) * R, 0, -Math.sin(t) * R]; }), r, r, { closed: true, sides }), 0, y, 0);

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

/** Moves every point of a skin by hand, and leaves the distance as it was. */
const pulled = (s: Shape, go: Warp): Shape => ({ ...s, skin: (far) => { const k = s.skin(far), pos: number[] = []; for (let i = 0; i < k.pos.length; i += 3) pos.push(...go(k.pos[i], k.pos[i + 1], k.pos[i + 2])); return { pos, idx: k.idx }; } });
/** The same bend on a model drawn in a little, so that all it holds keeps to its lot. */
const within = (kx: number, kz: number, bend: Warp): Warp => (x, y, z) => bend(x * kx, y, z * kz);

function lapRow(): Model {
  const m = new Model("building", [3000, 700], 300), f = 0.74, b = 0.78, wide = 0.94;
  // The front door is the second house's.
  m.front = { x: -1.01 + 0.38, z: f + 0.145, w: 0.42, h: 0.78, panel: C.tomato, frame: C.cream };
  const homes: [number, number, number, number][] = [[C.cobalt, 2.55, C.mustard, 0], [C.teal, 2.95, C.tomato, 1], [C.sky, 2.6, C.plum, 2], [C.cobalt, 3.0, C.orange, 3]];
  for (const [clay, top, paint, i] of homes) {
    const x = -1.95 + i * wide, eave = top - 0.95;
    // Each sheet goes up its left side, folds, climbs, and curls over at the top on to the next house, as a wave does.
    const left = along([[-0.1, x], [eave, x], [eave + 0.2, x + 0.08], [top - 0.12, x + wide - 0.3], [top, x + wide - 0.16]]);
    const right = along([[-0.1, x + wide + 0.1], [0.9, x + wide + 0.05], [eave, x + wide + 0.07], [top - 0.5, x + wide + 0.17], [top - 0.2, x + wide + 0.19], [top - 0.06, x + wide + 0.14], [top, x + wide + 0.04]]);
    m.add(skein((y, far) => {
      const L = left(y), R = right(y), w = R - L, z = f + 0.03, q = (v: number) => R - Math.min(v, w * v * 1.2);
      return far ? [[R, y, -b], [R, y, z + 0.06], [q(0.12), y, z + 0.14], [q(0.22), y, z], [L, y, z - 0.08], [L, y, -b - 0.05]]
        : [[R, y, 0], [R, y, z], [q(0.04), y, z + 0.11], [q(0.12), y, z + 0.15], [q(0.21), y, z + 0.02], [L + w * 0.35, y, z - 0.02], [L + w * 0.05, y, z - 0.05], [L, y, z - 0.14], [L, y, -b], [L + w * 0.1, y, -b - 0.07], [L + w * 0.5, y, -b], [R - w * 0.04, y, -b]];
    }, [-0.1, 0.25, 0.9, eave, eave + 0.2, top - 0.5, top - 0.2, top - 0.06, top], [-0.1, eave, eave + 0.2, top - 0.2, top],
    (X, y, z) => Math.max(left(y) - X, X - right(y), z - f - 0.03, -b - z, y - top)), clay, { lumps: 0.9 });
    const c = x + 0.38, o = { wall: clay, w: 0.32 };
    door(m, c, f + 0.02, paint, { wall: clay });
    win(m, "front", c + 0.03, 1.35, f + 0.04, { ...o, h: 0.42, ...(i === 1 && { pane: C.lamp }) });
    if (i % 2) win(m, "front", c + 0.12, 2.0, f + 0.05, { ...o, h: 0.38 });
    if (i % 2) win(m, "back", -c - 0.05, 1.4, b + 0.05, o); else door(m, -c, b + 0.04, C.cream, { side: "back", arch: false, wall: clay, frame: paint });
  }
  win(m, "left", 0, 0.95, 1.99, { wall: C.cobalt }); win(m, "right", 0, 1.3, 1.97, { wall: C.cobalt });
  for (const [x, y] of [[-1.35, 2.0], [0.65, 2.05]]) m.add(at(puck(0.16, 0.9, 0.05, [8, 5]), x, y + 0.3, -0.35), C.tomato, { lumps: 0.5 });
  m.warp = within(0.97, 0.97, hand(3, { belly: 0.03, lean: [0.08, 0], seed: 301, wander: 0.13 }));
  m.body = [3.6, 1.5, 1.3];
  return m;
}

function tuckShop(): Model {
  const m = new Model("building", [2500, 500], 303), w = 1.96, d = 1.55, h = 2.2, f = 0.68, clay = C.cobalt, flap = C.teal;
  m.add(at(slab(w, h + 0.1, d, 0.18, { bottom: false, edge: 0.16, rows: [0.3, 0.9, 1.5, 1.9], cuts: [4, 3] }), 0, -0.1, f - d / 2), clay, { lumps: 1.3 });
  // The flap comes over the roof, folds at the front edge and runs down to a point, which kicks out to shade the shop.
  const t = 0.085, way: [number, number, number][] = [[h + 0.05, -0.5, 0.95], [h + 0.09, 0.2, 1.0], [h + 0.05, f, 1.03], [h - 0.12, f + 0.12, 1.0], [1.7, f + 0.14, 0.6], [1.35, f + 0.19, 0.3], [1.12, f + 0.32, 0.1]];
  m.add(skein((i, far) => {
    const [y, z, r] = way[i], a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = (a[1] - b[1]) / l, c = (b[0] - a[0]) / l, q = r - Math.min(0.08, r / 2);
    return (far ? [[q, 1], [-q, 1], [-r, -1], [r, -1]] : [[r, 0], [q, 1], [-q, 1], [-r, 0], [-q, -1], [0, -1.4], [q, -1]]).map(([x, v]): V3 => [x, y + s * v * t, z + c * v * t]);
  }, [0, 1, 2, 3, 4, 5, 6], [0, 2, 3, 6], (() => { const c = chain(way.map(([y, z]): V3 => [0, y, z]), () => t); return (x: number, y: number, z: number) => Math.max(c(0, y, z), Math.abs(x) - 1, Math.abs(x) - Math.max(0.1, (y - 1.05) * 1.05)); })()), flap, { lumps: 0.6 });
  const hem = (g: number) => way.slice(0, 6).map(([y, z, r]): V3 => [g * r, y, z + 0.03]);
  m.add(tube([...hem(-1), [0, 1.12, f + 0.35], ...hem(1).reverse()], 0.085, 0.085, { sides: [6, 4], every: 1 }), C.cream, { lumps: 0.3 });
  m.add(at(facing(puck(0.27, 0.16, 0.05, [12, 8])), 0, 1.42, f + 0.31), C.tomato, { lumps: 0.6 });
  door(m, -0.58, f, C.mustard, { wall: clay }); shop(m, 0.33, 0.6, f, 0.74, 0.5, C.cream, clay);
  for (const s of ["left", "right"] as const) win(m, s, s === "left" ? -0.05 : 0.05, 1.05, w / 2, { wall: clay, w: 0.44, h: 0.5 });
  win(m, "back", 0.45, 1.2, d - f, { wall: clay }); door(m, -0.4, d - f, C.orange, { side: "back", arch: false, wall: clay });
  m.warp = within(0.95, 0.91, hand(2.4, { belly: 0.05, lean: [0.08, 0], seed: 304, wander: 0.12 }));
  m.body = [1.7, 2.1, 1.2];
  return m;
}

function flatHall(): Model {
  const m = new Model("building", [3000, 700], 306), W = 4.4, D = 2.3, rows = 7, s = 0.235, clay = C.teal;
  // Seven storeys pressed flat: each bulges between two creases, and the lower ones have spread the most.
  const inset = (y: number) => 0.4 * Math.max(0, y / (rows * s)) ** 1.3, near: V2[] = [[0, -0.06]];
  for (let i = 0; i < rows; i++) near.push([inset(i * s + s * 0.3) - 0.03, (i + 0.3) * s], [inset(i * s + s * 0.7) - 0.03, (i + 0.7) * s], [inset((i + 1) * s) + 0.06, (i + 1) * s]);
  m.add(loft(rect(W, D, 0.5, { bend: [3, 1], cuts: [4, 2] }), near, { bottom: false, far: near.filter((_, i) => i !== 1 && i !== 19 && i % 3 !== 2) }), clay, { lumps: 0.7 });
  const h = rows * s;
  m.add(at(slab(W - 0.7, 0.2, D - 0.7, 0.36, { edge: 0.08, cuts: [3, 2] }), 0, h - 0.08, 0), C.cream);
  // Its windows are squashed to slots, in frames as fat as ever.
  const slot = (side: Side, u: number, i: number, half: number): void => {
    const y = (i + 0.5) * s, roll = m.dice(u, y, TURN[side]), put = spot(TURN[side], u + (roll() - 0.5) * 0.06, y, half - inset(y), (roll() - 0.5) * 0.1), glow = roll() < 0.42, box = (a: number, b: number) => rect(a, b, 0.03, { bend: [0, 0] });
    m.add(put(facing(loft(box(0.4, 0.185), [[0, -0.1], [0.015, 0.07]], { bottom: false, far: [[0, 0.07]] }))), C.cream, { lumps: 0 });
    m.add(dry(put(facing(loft(box(0.3, 0.1), [[0, 0.085]], { bottom: false })))), glow ? C.lamp : C.pane, { glow, lumps: 0 });
  };
  for (let i = 0; i < rows; i++) {
    for (const u of [0.72, 1.22, 1.72]) for (const g of [-1, 1]) if (u < 1.7 || i < 5) slot("front", u * g, i, D / 2);
    if (i > 4) slot("front", 0, i, D / 2);
    if (i % 3 === 1) { slot("left", 0, i, W / 2); slot("right", 0, i, W / 2); slot("back", 1.1, i, D / 2); slot("back", -1.1, i, D / 2); }
  }
  const f = D / 2;
  door(m, 0, f, C.tomato, { w: 0.46, wall: clay }); door(m, 0, f, C.mustard, { side: "back", arch: false });
  // The two columns by the door were as tall as the hall, and are now as wide.
  for (const g of [-1, 1]) m.add(at(lathe([[0.19, 0], [0.2, 0.1], [0.14, 0.16], [0.21, 0.42], [0.2, 0.62], [0.13, 0.84], [0.2, 0.9], [0.18, 1.0]], { n: [9, 5], far: [[0.19, 0], [0.2, 0.5], [0.18, 1.0]], bottom: false }), g * 0.46, -0.02, f + 0.02), C.cream, { lumps: 0.6 });
  m.add(at(facing(loft(outline([[0.76, 0], [0.7, 0.14], [0, 0.42], [-0.7, 0.14], [-0.76, 0]], 0.05), [[0, -0.5], [0, 0.1], [0.05, 0.16]], { far: [[0, -0.5], [0, 0.14]], bottom: false })), 0, 0.97, f), C.cream, { lumps: 0.6 });
  // The clock tower came down with it, and its clock went oval.
  m.add(at(slab(1.15, 0.62, 0.95, 0.28, { edge: 0.18, rows: [0.3], cuts: [2, 1], bend: [2, 0] }), 0.1, h + 0.05, 0), C.cobalt).add(at(slab(1.4, 0.2, 1.15, 0.3, { edge: 0.09, cuts: [2, 1], bend: [2, 0] }), 0.1, h + 0.58, 0), C.mustard);
  for (const g of [0, Math.PI]) {
    const face = (q: Shape) => at(turnY(at(pulled(q, (x, y, z) => [x * 1.7, y, z]), 0, 0, 0.46), g), 0.1, h + 0.35, 0);
    m.add(face(facing(loft(circle(0.21, 12, 8), [[0, 0], [0, 0.05], [0.03, 0.08]], { far: [[0, 0.08]], bottom: false }))), C.white, { glow: true, lumps: 0 });
    m.add(face(tube([[-0.03, 0.13, 0.1], [0, 0, 0.1], [0.1, -0.05, 0.1]], 0.032, 0.032, { sides: [4, 3], every: 1 })), C.ink, { lumps: 0 });
  }
  m.add(tube([[0.1, h + 0.7, 0], [0.13, h + 1.12, 0], [0.32, h + 1.4, 0], [0.58, h + 1.36, 0]], 0.06, 0.05, { sides: [6, 4], every: 1 }), C.ink, { lumps: 0.3 });
  m.add(at(turnZ(slab(0.4, 0.52, 0.09, 0.04, { edge: 0.03, bend: [0, 0] }), 0.12), 0.52, h + 0.87, 0), C.tomato, { lumps: 0.6 });
  // The ends have slumped lower than the middle, and one more than the other.
  const by = within(1, 0.97, hand(3, { lean: [0.12, 0], seed: 307, wander: 0.13 }));
  m.warp = (x, y, z) => by(x, y * (1 - 0.055 * x * x + 0.025 * x), z);
  m.body = [3.4, 1.2, 1.8];
  return m;
}

function jugHouse(): Model {
  const m = new Model("building", [2500, 500], 309), X = 0.02, off = (s: Shape) => at(s, X, 0, 0), hues = [C.plum, C.cream, C.mustard, C.coral];
  const jug: V2[] = [[0.6, -0.06], [0.68, 0.2], [0.78, 0.45], [0.8, 0.75], [0.84, 1.0], [0.78, 1.3], [0.72, 1.6], [0.56, 1.9], [0.47, 2.15], [0.43, 2.4], [0.46, 2.65], [0.56, 2.92], [0.62, 3.04], [0.56, 3.1], [0.48, 2.98], [0, 2.4]];
  // The lip is drawn out to one side with a finger, for the spout.
  const lip: Warp = (x, y, z) => { const k = Math.min(1, Math.max(0, (y - 2.35) / 0.65)) ** 1.5, a = Math.max(0, x / (Math.hypot(x, z) || 1)) ** 3; return [x + 0.32 * k * a, y + 0.14 * k * a, z * (1 - 0.3 * k * a)]; };
  thrown(m, [20, 8], jug, [0, 4, 6, 9, 12, 13, 15].map((i) => jug[i]), hues, swirl(4, 36, 1.9, 1.6), (s) => off(pulled(s, lip)));
  // The handle is a fat strap, and a balcony is let into its foot.
  m.add(tube(smooth([[X - 0.38, 2.62, 0], [X - 0.74, 2.8, 0], [X - 0.96, 2.5, 0], [X - 0.99, 1.95, 0], [X - 0.93, 1.35, 0], [X - 0.6, 0.98, 0]], 2), 0.15, 0.17, { sides: [8, 4] }), C.plum, { lumps: 0.6 });
  m.add(at(puck(0.38, 0.16, 0.05, [12, 7]), X - 0.72, 1.32, 0), C.cobalt, { lumps: 0.4 });
  m.add(at(ring(0.35, 1.62, 0.055, 10, [5, 3]), X - 0.72, 0, 0), C.cobalt, { lumps: 0.3 });
  for (const a of [0.7, 1.6, 2.5]) m.add(tube([[X - 0.72 - Math.sin(a) * 0.34, 1.35, Math.cos(a) * 0.34], [X - 0.72 - Math.sin(a) * 0.34, 1.62, Math.cos(a) * 0.34]], 0.05, 0.05, { sides: [5, 3] }), C.cobalt, { lumps: 0.2, only: "near" });
  winRound(m, -Math.PI / 2, 1.76, 0.66, X, 0, { arch: true, w: 0.34, h: 0.5, pane: C.lamp, sill: false });
  // The last of the rain runs over the spout and hangs there.
  m.add(dry(tube([[X + 0.5, 3.1, 0], [X + 0.85, 3.2, 0], [X + 0.99, 3.1, 0], [X + 0.99, 2.88, 0], [X + 0.98, 2.68, 0]], 0.1, (t) => 0.09 + 0.09 * Math.max(0, t - 0.4), { sides: [7, 3] })), C.sky, { lumps: 0.2 });
  door(m, X, 0.81, C.cobalt, {});
  for (const [a, y, r] of [[-0.5, 1.45, 0.75], [0.5, 1.45, 0.76], [1.5, 0.95, 0.81], [2.4, 1.4, 0.77]]) winRound(m, a, y, r, X, 0, { arch: true, w: 0.29, h: 0.38, ...(a === 0.5 && { pane: C.lamp }) });
  onto(m, (s) => off(turnY(s, Math.PI)), (t) => door(t, 0, 0.81, C.cobalt, {}));
  m.warp = within(0.94, 1, hand(3.2, { lean: [-0.1, 0], seed: 310, wander: 0.1 }));
  m.body = [0.85, 1.7, 0.85];
  return m;
}

function bowlPair(): Model {
  const m = new Model("building", [2500, 500], 312), low = [C.cobalt, C.sky, C.cream], high = [C.tomato, C.butter, C.coral];
  thrown(m, [20, 8], [[0.56, -0.06], [0.58, 0.12], [0.66, 0.28], [0.82, 0.55], [0.93, 0.85], [0.98, 1.1]], [[0.57, -0.06], [0.84, 0.55], [0.93, 1.1]], low, swirl(3, 41, 2.4, 1.6));
  m.add(ring(0.96, 1.12, 0.09, 16), C.cobalt, { lumps: 0.5 });
  // The join: a band of wall as high as a window, where the two households meet.
  m.add(lathe([[0.86, 1.1], [0.86, 1.4], [0.86, 1.72]], { n: [16, 8], bottom: false, top: false, far: [[0.92, 1.1], [0.92, 1.72]] }), C.cream, { lumps: 0.4 });
  thrown(m, [20, 8], [[0.98, 1.72], [0.95, 1.98], [0.84, 2.24], [0.66, 2.46], [0.34, 2.6]], [[0.93, 1.68], [0.84, 2.24], [0.34, 2.6]], high, swirl(3, 42, 2.1, 1.3));
  m.add(ring(0.96, 1.74, 0.09, 16), C.tomato, { lumps: 0.5 });
  m.add(lathe([[0.36, 2.5], [0.42, 2.78], [0.38, 2.86], [0.29, 2.84], [0.27, 2.6], [0, 2.6]], { n: [14, 6], bottom: false, far: [[0.38, 2.5], [0.42, 2.84], [0.27, 2.68]] }), C.tomato, { lumps: 0.5 });
  m.add(tube([[0.08, 2.5, 0], [0.12, 2.95, 0], [0.09, 3.12, 0]], 0.12, 0.1, { sides: [7, 3] }), C.mustard, { lumps: 0.4 });
  for (let i = 0; i < 7; i++) winRound(m, (i / 7) * Math.PI * 2 + 0.25, 1.44, 0.85, 0, 0, { w: 0.38, h: 0.3, frame: C.mustard, sill: false, bar: 0.07 });
  // The lower bowl leans in under its rim, so each door has a porch to stand in.
  for (const side of ["front", "back"] as const) {
    m.add(at(turnY(at(facing(loft(arch(0.72, 1.06, 6), [[0, -0.5], [0, 0.02], [0.05, 0.07]], { bottom: false, far: [[0, -0.5], [0, 0.07]] })), 0, 0.45, 0.88), TURN[side]), 0, 0, 0), C.mustard, { lumps: 0.4 });
    door(m, 0, 0.94, side === "front" ? C.plum : C.tomato, { side });
  }
  for (const a of [-0.95, 0.95]) winRound(m, a, 0.68, 0.87, 0, 0, { arch: true, w: 0.26, h: 0.3, sill: false, ...(a > 0 && { pane: C.lamp }) });
  m.warp = within(0.95, 0.91, hand(3, { lean: [0.14, 0], seed: 313, wander: 0.12 }));
  m.body = [0.8, 2.1, 0.75];
  return m;
}

function chequerFlats(): Model {
  const m = new Model("building", [2500, 500], 315), s = 0.68, d = 1.7, f = d / 2, floors = [-0.1, 0.95, 1.67, 2.39, 3.11, 3.83], hue = (i: number, k: number) => ((i + k) % 2 ? C.cream : C.plum);
  // Square sticks are laid side by side from front to back, so the front and the back are chequered and the sides are striped.
  for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) {
    const y0 = floors[k], y1 = floors[k + 1], x = (i - 1) * s, y = (y0 + y1) / 2;
    m.add(at(facing(loft(rect(s + 0.03, y1 - y0 + 0.03, 0.1, { bend: [1, 0], cuts: [1, 1] }), [[0.07, -f - 0.04], [0, 0.04 - f], [0, f - 0.04], [0.07, f + 0.04]], { far: [[0, -f - 0.02], [0, f + 0.02]] })), x, y, 0), hue(i, k), { lumps: 0.5, ...(i === 1 && { only: "near" as const }) });
    // (From far off only the ends of the middle sticks are seen.)
    if (i === 1) for (const side of ["front", "back"] as const) m.add(spot(TURN[side], 0, y, f + 0.02)(facing(loft(rect(s + 0.03, y1 - y0 + 0.03, 0.1, { bend: [0, 0] }), [[0, 0]], { bottom: false }))), hue(i, k), { only: "far", lumps: 0 });
    if (i === 1 && !k) { door(m, x, f + 0.03, C.tomato, { frame: C.butter }); door(m, x, f + 0.03, C.mustard, { side: "back", arch: false }); continue; }
    if (hue(i, k) === C.cream) continue;
    const o = { w: 0.36, h: 0.42, frame: C.butter, sill: false as const, ...((!k || k === 3) && { pane: C.lamp }) };
    win(m, "front", x, k ? y - (k === 4 ? 0.07 : 0) : 0.5, f + 0.04, o); if (k % 2 || (k && i === (k & 2))) win(m, "back", x, k ? y : 0.5, f + 0.04, o);
  }
  for (const g of ["left", "right"] as const) for (const [k, u] of [[2, 0], [4, 0]]) win(m, g, u, (floors[k] + floors[k + 1]) / 2 - (k === 4 ? 0.12 : 0), s * 1.5 + 0.1, { frame: C.butter, sill: false });
  // Pink icing lies on top and has run over the edge, and the inspector's wire is the wick of a candle.
  const top = 3.8, w = s * 3;
  m.add(at(slab(w + 0.16, 0.3, d + 0.2, 0.22, { edge: 0.12, cuts: [3, 2], bend: [2, 0] }), 0, top, 0), C.pink, { lumps: 1 });
  for (const [x, l] of [[-0.96, 0.36], [-0.28, 0.28], [0.12, 0.46], [0.96, 0.28]]) for (const g of [-1, 1]) m.add(tube([[x * g, top + 0.16, g * (f + 0.06)], [x * g, top + 0.16 - l, g * (f + 0.08)]], 0.14, 0.12, { sides: [6, 3], every: 1 }), C.pink, { lumps: 0.3, ...(g < 0 && { only: "near" as const }) });
  stick(m, (q) => at(q, 0.1, top + 0.2, 0), 0.2, 0.78, 2, 0.6, C.cream, C.tomato, [4, 2]);
  m.add(tube([[0.1, top + 0.95, 0], [0.1, top + 1.12, 0]], 0.05, 0.05, { sides: [5, 3] }), C.ink, { lumps: 0.2 });
  m.add(at(lathe([[0.07, 0], [0.15, 0.12], [0.11, 0.28], [0.03, 0.44]], { n: [8, 4], top: 0.48, far: [[0.07, 0], [0.15, 0.13], [0.03, 0.44]] }), 0.1, top + 1.06, 0), C.lamp, { glow: true, lumps: 0 });
  m.warp = within(0.95, 0.94, hand(4, { belly: 0.05, lean: [-0.2, 0], twist: 0.06, seed: 316, wander: 0.13 }));
  m.body = [1.6, 3.7, 1.45];
  return m;
}

function caneTower(): Model {
  const m = new Model("building", [3000, 700], 318), R = 0.41, reach = 0.68;
  // Six sticks stand round a seventh. Each was cut on a slant, and the cut faces the street.
  const canes: [number, number, number, number, number, number][] = [
[0, 0, 5.3, C.cream, C.plum, 0.9], [-0.5, reach, 2.7, C.cream, C.plum, -0.4], [0.5, reach, 3.6, C.lilac, C.violet, 0.5], [1.5, reach, 2.5, C.cream, C.plum, 0.4], [2.5, reach, 4.5, C.lilac, C.violet, 0.65], [-2.5, reach, 3.4, C.cream, C.plum, -0.6], [-1.5, reach, 4.3, C.lilac, C.violet, -0.6]];
  canes.forEach(([k, r, l, a, b, turns], i) => {
    const t = (k * Math.PI) / 3, x = Math.sin(t) * r, z = Math.cos(t) * r, put = (s: Shape) => at(pulled(s, (X, y, Z) => [X, y - 0.75 * Z * Math.max(0, y / l) ** 6, Z]), x, 0, z);
    stick(m, put, R, l, 2, turns, a, b, [i ? 7 : 9, i === 3 || i === 5 ? 2 : i ? 3 : 4]);
    m.add(dry(put(loft(circle(R * 0.74, 10, 5), [[0, l + 0.02]], { bottom: false }))), C.cream, { lumps: 0 }).add(dry(put(loft(circle(R * 0.4, 8, 4), [[0, l + 0.04]], { bottom: false }))), i % 2 ? C.tomato : C.mustard, { lumps: 0 });
    const o = { arch: true, w: 0.27, h: 0.4, frame: C.butter, sill: false as const };
    const ys = [[4.2], [1.65], [2.75], [1.2], [3.6], [1.5], [3.2]][i];
    for (const y of ys) winTurned(m, i ? t * (i < 3 ? 0.9 : 1) : -0.1, 0, y, R + 0.06, x, z, { ...o, ...(i === 1 && { pane: C.lamp }) });
  });
  // One band ties the bundle, and the door stands in the gap between the two front sticks.
  m.add(ring(1.1, 2.2, 0.1, 18, [5, 3]), C.mustard, { lumps: 0.5 });
  for (const side of ["front", "back"] as const) {
    m.add(turnY(at(facing(loft(arch(0.76, 1.14, 6), [[0, -0.7], [0, 0], [0.05, 0.05]], { bottom: false, far: [[0, -0.7], [0, 0.05]] })), 0, 0.48, 0.94), TURN[side]), C.mustard, { lumps: 0.4 });
    door(m, 0, 0.98, side === "front" ? C.cobalt : C.tomato, { side });
  }
  // The end of the wire comes out of the longest stick in a curl.
  m.add(tube(smooth([[0, 5.1, 0], [0.02, 5.7, 0], [0.22, 6.05, 0], [0.5, 5.95, 0], [0.48, 5.68, 0], [0.26, 5.72, 0]], 2), 0.085, 0.075, { sides: [6, 3] }), C.ink, { lumps: 0.3 });
  m.warp = within(1, 0.93, hand(5.5, { lean: [0.2, 0], twist: 0.12, seed: 319, wander: 0.13 }));
  m.body = [1.3, 2.2, 1.3];
  return m;
}

/** The strokes of the town's name, each letter in a box 1 wide and 1 high about its middle. */
const LETTERS: Record<string, V2[][]> = {
  K: [[[-0.4, 0.5], [-0.4, -0.5]], [[0.42, 0.5], [-0.3, 0.02]], [[-0.2, 0.08], [0.42, -0.5]]], N: [[[-0.4, -0.5], [-0.4, 0.5]], [[-0.36, 0.48], [0.36, -0.48]], [[0.4, -0.5], [0.4, 0.5]]],
  E: [[[-0.36, 0.5], [-0.36, -0.5]], ...[0.5, 0, -0.5].map((v): V2[] => [[-0.3, v], [v ? 0.4 : 0.26, v]])], A: [[[-0.46, -0.5], [0, 0.5]], [[0.46, -0.5], [0, 0.5]], [[-0.26, -0.18], [0.26, -0.18]]],
  D: [[[-0.4, -0.5], [-0.4, 0.5]], [[-0.34, 0.5], [0.1, 0.46], [0.42, 0.16], [0.42, -0.16], [0.1, -0.46], [-0.34, -0.5]]],
};

function sliceHall(): Model {
  const m = new Model("building", [3000, 700], 321), R = 1.48, y = 1.42, f = 0.92, disc = (r: number, z: number, h: number, n: V2, edge = 0.05, flat = false): Shape => at(facing(loft(circle(r, ...n), [[0, 0], [0, h - edge], [edge, h]], { bottom: false, far: flat ? [[0, h]] : [[0, 0], [0, h]] })), 0, y, z);
  // The slice lies on its rim: a plum skin with cream lines along it, and the same pattern in both of its cut faces.
  m.add(at(facing(loft(circle(R, 26, 14), [[0.1, -f], [0, 0.1 - f], [0, 0], [0, f - 0.1], [0.1, f]], { far: [[0, -f], [0, f]] })), 0, y, 0), C.plum, { lumps: 1 });
  for (const a of [0.35, 0.85, 1.35, 1.85, 2.35, 2.85]) m.add(tube([[Math.cos(a) * R, y + Math.sin(a) * R, 0.04 - f], [Math.cos(a) * R, y + Math.sin(a) * R, f - 0.04]], 0.15, 0.15, { sides: [6, 3], every: 1 }), C.cream, { lumps: 0.4 });
  const face = (t: Model) => {
    t.add(disc(R - 0.17, f - 0.05, 0.1, [24, 12], 0.05, true), C.violet, { lumps: 0.3 }).add(disc(R - 0.32, f - 0.05, 0.14, [24, 12], 0.05, true), C.cream, { lumps: 0.3 });
    [..."KNEAD"].forEach((c, i) => LETTERS[c].forEach((path) => t.add(at(tube(path.map(([u, v]): V3 => [u * 0.37, v * (0.7 - Math.abs(i - 2) * 0.03), 0]), 0.085, 0.085, { sides: [5, 3] }), (i - 2) * 0.465, y + 0.17, f + 0.13), C.tomato, { lumps: 0.2 })));
  };
  face(m); onto(m, (s) => turnY(s, Math.PI), (t) => face(t));
  // A clock over the name, lit, and a window on each side of the door.
  m.add(at(disc(0.26, 0, 0.16, [14, 8], 0.05, true), 0, 0.88, f + 0.02), C.mustard, { lumps: 0.3 }).add(at(disc(0.19, 0, 0.19, [12, 8], 0.02, true), 0, 0.88, f + 0.02), C.lamp, { glow: true, lumps: 0 });
  m.add(at(tube([[0, 0.12, 0], [0, 0, 0], [0.09, -0.04, 0]], 0.028, 0.028, { sides: [4, 3], every: 1 }), 0, y + 0.88, f + 0.23), C.ink, { lumps: 0, only: "near" });
  door(m, 0, f + 0.09, C.cobalt, { w: 0.44, h: 0.8, frame: C.mustard }); door(m, 0, f + 0.09, C.cobalt, { side: "back", arch: false, frame: C.mustard });
  for (const u of [-0.66, 0.66]) { win(m, "front", u, 0.82, f + 0.09, { arch: true, w: 0.32, h: 0.42, frame: C.mustard, pane: C.lamp, sill: false }); if (u > 0) win(m, "back", u, 0.82, f + 0.09, { arch: true, w: 0.32, h: 0.42, frame: C.mustard, sill: false }); }
  // Two wedges keep the hall from rolling off.
  for (const g of [-1, 1]) m.add(at(facing(loft(outline(g > 0 ? [[0.42, 0], [0.42, 0.5], [-0.5, 0.06], [-0.5, 0]] : [[0.5, 0], [0.5, 0.06], [-0.42, 0.5], [-0.42, 0]], 0.06), [[0, -0.7], [0, 0.7]])), g * 1.02, -0.04, 0), C.mustard, { lumps: 0.6 });
  m.add(tube([[0, y + R - 0.1, 0], [0, y + R + 0.72, 0]], 0.055, 0.05, { sides: [6, 3] }), C.ink, { lumps: 0.3 });
  m.add(at(slab(0.5, 0.32, 0.09, 0.04, { edge: 0.03, bend: [0, 0] }), 0.27, y + R + 0.36, 0), C.tomato, { lumps: 0.6 });
  m.warp = hand(3, { lean: [0.08, 0], seed: 322, wander: 0.08 });
  m.body = [1.2, 2.5, 1.6];
  return m;
}

export const buildings: Record<string, () => Model> = { lapRow, tuckShop, flatHall, jugHouse, bowlPair, chequerFlats, caneTower, sliceHall };
