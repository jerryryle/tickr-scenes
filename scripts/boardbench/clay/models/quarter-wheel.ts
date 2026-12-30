import { noise, type V2, type V3 } from "../tool/field";
import { hand, Model } from "../tool/model";
import { at, ball, blend, block, circle, dry, facing, lathe, loft, melt, outline, puck, rect, slab, tube, turnX, turnY, turnZ, type Outline, type Shape, type Skin } from "../tool/shapes";
import { door, shop, wall, win, winRound } from "./kit";
import { C } from "./palette";

// Sample buildings of the Wheel, which are thrown from mixed clay, and of Brownend, which are made of what was left.

/** Which clay is at a place: the whole part of the number picks a colour, round and round the list. `turn` is how far round the upright axis it is, from 0 to 1. */
type Swirl = (x: number, y: number, z: number, turn: number) => number;
/** Bands of n colours that climb round the axis once a turn and wander by `wild` of a band, `rise` bands to a unit of height. */
const swirl = (n: number, seed: number, rise = 3, wild = 1.7): Swirl => (x, y, z, turn) =>
  y * rise + turn * n + wild * (noise(x * 1.25, y * 1.25, z * 1.25, seed) + 0.45 * noise(x * 2.7, y * 2.7, z * 2.7, seed + 5));

/** An upright egg-shaped outline, 2a by 2b. */
const oval = (a: number, b: number, n: V2): Outline => {
  const c = circle(1, ...n);
  return { reach: [a, b], ring: (inset, far) => c.ring(0, far).map(([x, y]): V2 => [x * Math.max(0.001, a - inset), y * Math.max(0.001, b - inset)]), sd: (x, y) => (Math.hypot(x / a, y / b) - 1) * Math.min(a, b) };
};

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

/** The outside of the Kiln, as [radius, y]. */
const BOTTLE: V2[] = [[1.18, -0.1], [1.24, 0.35], [1.27, 0.85], [1.23, 1.35], [1.1, 1.85], [0.88, 2.35], [0.66, 2.85], [0.52, 3.4], [0.47, 4.0], [0.46, 4.6], [0.53, 5.0]];
const bottle = (y: number): number => { const i = Math.max(1, BOTTLE.findIndex((p) => p[1] >= y)), [a, b] = [BOTTLE[i - 1], BOTTLE[i]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };

function kiln(): Model {
  const m = new Model("landmark", [3000, 860], 200), x = -0.25, brick = C.clay, off = (s: Shape) => at(s, x, 0, 0);
  m.add(off(lathe(BOTTLE.slice(0, 8), { n: [20, 10], bottom: false, far: [[1.2, -0.1], [1.27, 0.85], [1.1, 1.85], [0.66, 2.85], [0.52, 3.4]] })), brick, { lumps: 0.9 });
  // Cream glaze was poured over the neck, ran down the shoulders and stopped in fat drops.
  const coat = (y: number): V2 => [bottle(y) + 0.055, y];
  m.add(off(lathe([[bottle(2.0) - 0.02, 1.98], coat(2.06), coat(2.4), coat(2.85), coat(3.4), coat(4.0), coat(4.6), [0.56, 5.0], [0.62, 5.12], [0.54, 5.22], [0.4, 5.16], [0.36, 4.7]], { n: [16, 10], bottom: false, far: [[bottle(2.0), 2.0], coat(2.85), coat(3.4), coat(4.6), [0.62, 5.12], [0.5, 5.22], [0.36, 4.8]] })), C.cream, { lumps: 0.8 });
  [1.62, 1.8, 1.3, 1.72, 1.52, 1.85, 1.22, 1.7, 1.45, 1.8, 1.35].forEach((low, i) => {
    const a = ((i + (i % 3) * 0.12) / 11) * Math.PI * 2 + 0.25, path = [2.36, 2.0, (2.0 + low) / 2, low].map((y, k): V3 => { const r = bottle(y) + (k ? 0.01 : -0.2); return [Math.sin(a) * r, y, Math.cos(a) * r]; });
    m.add(off(tube(path, 0.24, (t) => 0.27 - 0.2 * t + 0.13 * t * t, { sides: [7, 4] })), C.cream, { lumps: 0.5 });
  });
  m.add(off(ring(bottle(1.08) + 0.02, 1.08, 0.085, 20)), C.cocoa, { lumps: 0.4 }).add(off(ring(0.55, 4.55, 0.1, 12, [5, 4])), C.tomato, { lumps: 0.4 }).add(off(ring(0.6, 3.5, 0.1, 12, [5, 4])), C.tomato, { lumps: 0.4 });
  // The firing door, lit from inside, with a thick arch of cream bricks.
  const fire = (s: Shape) => at(s, x, 0.52, 1.2), mouth = (g: number): Outline => outline([[0.36 + g, -0.5], [0.36 + g, 0.12], [0.25 + g * 0.8, 0.4 + g * 0.6], [0, 0.52 + g], [-0.25 - g * 0.8, 0.4 + g * 0.6], [-0.36 - g, 0.12], [-0.36 - g, -0.5]], 0.06);
  m.add(fire(facing(loft(mouth(0.17), [[0, -0.4], [0, 0.14], [0.05, 0.2]], { far: [[0, -0.4], [0, 0.18]], bottom: false }))), C.cream, { lumps: 0.6 });
  m.add(fire(facing(loft(mouth(0), [[0, 0.1], [0.03, 0.235]], { far: [[0, 0.22]], bottom: false }))), 0xff7a14, { glow: true, lumps: 0 });
  m.add(fire(facing(loft(mouth(-0.13), [[0, 0.2], [0.03, 0.262]], { far: [[0, 0.262]], bottom: false }))), 0xffa428, { glow: true, lumps: 0 });
  onto(m, (s) => off(turnY(s, -0.92)), (t) => door(t, 0, 1.2, C.cobalt, { wall: brick }));
  onto(m, (s) => off(turnY(s, Math.PI)), (t) => door(t, 0, 1.2, C.cobalt, { wall: brick }));
  for (const a of [-1.75, 2.35, -2.35]) winRound(m, a, 0.62, 1.22, x, 0, { arch: true, w: 0.3, h: 0.36, pane: C.lamp, sill: false });
  // The dock: a platform at the height of a cart with its own door, under a small roof.
  const dx = 1.05, f = 0.72;
  m.add(at(slab(0.92, 1.62, 1.3, 0.14, { bottom: false, rows: [0.5, 1.0], cuts: [2, 2] }), dx, -0.1, 0.02), C.tomato);
  m.add(block(dx, 0.16, f + 0.2, 0.94, 0.38, 0.5, 0.06), C.cream, { lumps: 0.6 });
  onto(m, (s) => at(s, dx, 0.34, 0), (t) => door(t, 0, f - 0.05, C.mustard, { w: 0.5, h: 0.72, arch: false, frame: C.cobalt }));
  win(m, "right", 0, 0.95, dx + 0.46, { frame: C.cream, wall: C.tomato }); win(m, "back", -dx, 0.85, 0.63, { frame: C.cream, wall: C.tomato });
  m.add(at(turnX(slab(1.1, 0.17, 1.62, 0.1, { edge: 0.06, cuts: [2, 2] }), 0.13), dx - 0.02, 1.5, 0.14), C.cobalt);
  m.warp = hand(5.2, { belly: 0.02, lean: [0.2, 0], seed: 201, wander: 0.13 });
  m.body = [1.7, 1.6, 1.7];
  // (Its front door is the small one at its side, 0.92 radians round from the fire. The crew is not sent into that.)
  m.front = { x: x + Math.sin(-0.92) * 1.325, z: Math.cos(-0.92) * 1.325, w: 0.42, h: 0.78, panel: C.cobalt, frame: C.cream };
  return m;
}

function potHouse(): Model {
  const m = new Model("building", [2500, 500], 203), h = 1.75, hues = [C.cream, C.tomato, C.mustard, C.cobalt, C.pink];
  // The fingers left a ridge at every turn, and the river had left the colours mixed.
  const side = (y: number) => 0.7 + 0.2 * Math.sin(Math.PI * Math.min(1, 0.12 + (y / h) * 0.8));
  const rows = Array.from({ length: 13 }, (_, i): V2 => { const y = (i / 12) * h; return [side(y) + (i % 2 ? 0.04 : -0.03), y - (i ? 0 : 0.06)]; });
  thrown(m, [22, 10], rows, [0, 5, 12].map((i) => rows[i]), hues, swirl(5, 11, 2.6, 1.9));
  // The lid sits on a fat rim, with the last of the same clay for a knob.
  m.add(ring(0.8, h + 0.02, 0.11, 16), C.cobalt, { lumps: 0.5 });
  thrown(m, [20, 8], [[0.8, h + 0.08], [0.91, h + 0.14], [0.86, h + 0.26], [0.62, h + 0.45], [0.36, h + 0.57], [0, h + 0.62]], [[0.66, h + 0.02], [0.94, h + 0.12], [0.72, h + 0.42], [0, h + 0.64]], hues, swirl(5, 12, 3, 1.2));
  m.add(at(lathe([[0.17, 0], [0.13, 0.12], [0.24, 0.24], [0.25, 0.36], [0.14, 0.46]], { n: [10, 5], far: [[0.16, 0], [0.25, 0.28], [0.14, 0.46]], bottom: false }), 0, h + 0.56, 0), C.tomato, { lumps: 0.5 });
  door(m, 0, 0.91, C.plum, {});
  for (const a of [-0.62, 0.62, 1.7, -1.7]) winRound(m, a, 1.2, 0.92, 0, 0, { arch: true, w: 0.32, h: 0.42, ...(a === 0.62 && { pane: C.lamp }) });
  onto(m, (s) => turnY(s, Math.PI), (t) => door(t, 0, 0.91, C.plum, {}));
  m.warp = hand(2.8, { lean: [0.12, 0], seed: 204, wander: 0.12 });
  m.body = [1.3, 2.0, 1.3];
  return m;
}

function wheelWorks(): Model {
  const m = new Model("building", [2500, 500], 206), w = 3.2, d = 2.3, f = d / 2, h = 1.45, hues = [C.sky, C.cream, C.cobalt, C.lilac];
  marble(m, rect(w, d, 0.4, { cuts: [7, 4], bend: [2, 0] }), [[0.02, -0.06], [0, 0.35], [-0.03, 0.75], [0, 1.12], [0.06, h]], [[0, -0.06], [0, 0.75], [0.06, h]], hues, swirl(4, 21, 2.2, 1.6));
  m.add(at(slab(w - 0.06, 0.2, d - 0.06, 0.38, { edge: 0.08 }), 0, h - 0.1, 0), C.cobalt);
  // The wheel head turns on a fat hub over the whole roof, and the pot has been left on it half made.
  m.add(at(puck(0.75, 0.4, 0.04, [12, 7]), 0, h + 0.22, 0), C.cocoa);
  const y = h + 0.34;
  m.add(loft(oval(1.72, 1.3, [26, 13]), [[0.1, y], [0, y + 0.08], [0, y + 0.28], [0.08, y + 0.36], [0.26, y + 0.36], [0.33, y + 0.29], [0.42, y + 0.36], [0.6, y + 0.36]], { far: [[0.03, y], [0, y + 0.28], [0.08, y + 0.36]] }), C.mustard, { lumps: 0.5 });
  const pot: V2[] = [[0.78, 0], [0.86, 0.12], [0.79, 0.25], [0.84, 0.39], [0.73, 0.53], [0.76, 0.67], [0.64, 0.82], [0.7, 0.97], [0.66, 1.12], [0.8, 1.28], [0.82, 1.36], [0.72, 1.4], [0.56, 1.2], [0.54, 0.9], [0, 0.85]];
  thrown(m, [18, 8], pot, [[0.84, 0], [0.8, 0.45], [0.66, 0.95], [0.83, 1.35], [0, 1.0]], [C.coral, C.cream, C.tomato], swirl(3, 23, 2.6, 1.3), (s) => at(turnZ(s, -0.07), 0.05, y + 0.31, 0));
  // The roller door is a third of the way up, with the light on inside.
  const u = -0.42, r = (s: Shape) => at(s, u, 0.55, f), gate = (a: number, b: number) => rect(a, b, 0.08, { bend: [1, 0] });
  m.add(r(facing(loft(gate(1.52, 1.3), [[0, -0.2], [0.01, 0.1], [0.05, 0.13]], { far: [[0, -0.2], [0, 0.12]], bottom: false }))), C.tomato, { lumps: 0.4 });
  m.add(r(facing(loft(gate(1.24, 1.06), [[0, 0.16]], { bottom: false }))), C.lamp, { glow: true, lumps: 0 });
  for (let i = 0; i < 4; i++) m.add(at(tube([[-0.62, 0, 0], [0.62, 0, 0]], 0.1, 0.1, { sides: [6, 4], every: 1 }), u, 0.5 + i * 0.17, f + 0.14), C.cobalt, { lumps: 0.3, only: "near" });
  m.add(block(u, 0.76, f + 0.18, 1.24, 0.66, 0.1, 0.03), C.cobalt, { only: "far", lumps: 0 });
  door(m, 0.88, f, C.plum, { frame: C.tomato });
  for (const s of ["left", "right"] as const) win(m, s, 0, 0.8, w / 2, { frame: C.tomato, w: 0.5 });
  win(m, "back", -0.7, 0.85, f, { frame: C.tomato, w: 0.5 }); door(m, 0.5, f, C.plum, { side: "back", arch: false, frame: C.tomato });
  m.warp = hand(3, { belly: 0.03, lean: [0.05, 0], seed: 207, wander: 0.12 });
  m.body = [3.2, 1.5, 2.2];
  return m;
}

const BRIGHT = [C.tomato, C.mustard, C.sky, C.pink, C.cream, C.cobalt, C.orange, C.lilac];
/** Flecks of other clay caught in the brown: each is thrown from outside at a place on the axis and half buried where it lands. */
function flecks(m: Model, body: Pick<Shape, "f">, n: number, height: number, reach: V2, clear: (p: V3) => boolean, x = 0, few = 3): void {
  const roll = m.dice(n, height), done: V3[] = [];
  for (let i = 0, tries = 0; i < n && tries < 900; tries++) {
    const a = roll() * Math.PI * 2, y = roll() * height, p: V3 = [x + Math.sin(a) * reach[0], y, Math.cos(a) * reach[1]], aim: V3 = [x, y * 0.75 + 0.15, 0], v = aim.map((q, k) => q - p[k]), l = Math.hypot(...v);
    for (let k = 0; k < 40; k++) { const q = body.f(...p); if (q < 0.004) break; for (let j = 0; j < 3; j++) p[j] += (v[j] / l) * q * 0.9; }
    if (!clear(p) || body.f(...p) > 0.02 || done.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.34)) continue;
    done.push([...p]);
    const r = 0.1 + roll() * 0.07;
    for (let k = 0; k < 3; k++) p[k] += (v[k] / l) * r * 0.55;
    m.add(ball(...p, r * (1 + roll() * 0.6), r, r, [7, 4]), BRIGHT[i++ % BRIGHT.length], { lumps: 0, ...(i % few && { only: "near" as const }) });
  }
}
/** How far out a lumpy body reaches where something `w` wide is to be pressed on its side facing `turn`. */
function seat(body: Pick<Shape, "f">, turn: number, u: number, y: number, w: number): number {
  const reach = [-0.5, 0, 0.5].map((k) => { let out = 2; for (let i = 0; i < 40; i++) out -= 0.8 * body.f(Math.sin(turn) * out + Math.cos(turn) * (u + w * k), y, Math.cos(turn) * out - Math.sin(turn) * (u + w * k)); return out; });
  return Math.max(...reach);
}
/** A pair of curtains drawn back to the sides of a window on the front. */
function curtains(m: Model, u: number, y: number, out: number, w: number, h: number, color: number): void {
  for (const s of [-1, 1]) {
    const pts: V2[] = [[0.02, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [w * 0.3, -h / 2]], side = s > 0 ? pts : pts.map(([a, b]): V2 => [-a, b]).reverse();
    m.add(at(facing(loft(outline(side.reverse(), 0.02), [[0, -0.1], [0.012, 0.085]], { bottom: false, far: [[0, 0], [0, 0.14]] })), u, y, out), color, { lumps: 0 });
  }
}

function heapHouse(): Model {
  const m = new Model("building", [2500, 500], 209), clay = C.mud;
  // The flood left it in a lump, with one shoulder lower than the other.
  const lump = blend(0.5, at(slab(1.9, 1.95, 1.68, 0.32, { edge: 0.3 }), 0, -0.1, 0), ball(-0.14, 1.85, -0.08, 0.76, 0.72, 0.72), ball(0.56, 1.6, -0.1, 0.46, 0.5, 0.64), ball(-0.6, 0.1, 0.1, 0.5, 0.35, 0.8), ball(0.6, 0.1, 0, 0.5, 0.35, 0.86));
  const on = (turn: number, u: number, y: number, w: number) => seat(lump, turn, u, y, w);
  m.add(melt(lump, [720, 160], 40), clay, { lumps: 1 });
  for (const [u, hue] of [[-0.42, C.pink], [0.42, C.mustard]] as const) {
    win(m, "front", u, 1.3, on(0, u, 1.3, 0.5), { w: 0.42, h: 0.5, pane: C.lamp, frame: C.cream, wall: clay });
    curtains(m, u, 1.3, on(0, u, 1.3, 0.5), 0.36, 0.47, hue);
  }
  door(m, 0, on(0, 0, 0.4, 0.4), C.tomato, { frame: C.cream, wall: clay });
  win(m, "left", 0, 1.0, 0.04 + on(-Math.PI / 2, 0, 1.0, 0.4), { frame: C.sky }); win(m, "right", 0, 1.0, 0.04 + on(Math.PI / 2, 0, 1.0, 0.4), { frame: C.sky });
  win(m, "back", 0.4, 1.1, on(Math.PI, 0.4, 1.1, 0.4), { frame: C.sky, wall: clay }); door(m, -0.4, on(Math.PI, -0.4, 0.4, 0.4), C.mustard, { side: "back", wall: clay });
  m.add(tube([[0.45, 1.8, -0.2], [0.55, 2.45, -0.2], [0.48, 2.85, -0.2]], 0.17, 0.14, { sides: [8, 5], every: 1 }), C.brown);
  const plain = m.pieces.length;
  flecks(m, lump, 44, 2.6, [1.6, 1.6], ([x, y, z]) => y > 0.12 && !(z > 0.4 && (y > 0.88 ? y < 1.7 && Math.abs(x) < 0.82 : Math.abs(x) < 0.42))
    && !(z < -0.4 && (Math.abs(x + 0.4) < 0.34 && y > 0.7 && y < 1.5 || Math.abs(x - 0.4) < 0.36 && y < 1)) && !(Math.abs(x) > 0.6 && Math.abs(z) < 0.36 && y > 0.6 && y < 1.4), 0, 45);
  // Far off, the biggest flecks become large flat ones that stand a little clear of the plainer lump.
  const size = (p: { b: number[] }) => (p.b[3] - p.b[0]) * (p.b[4] - p.b[1]), middle = (p: { b: number[] }) => [0, 1, 2].map((k) => (p.b[k] + p.b[k + 3]) / 2) as V3;
  for (const p of m.pieces.slice(plain).sort((a, b) => size(b) - size(a)).slice(0, 14)) {
    const [x, y, z] = middle(p), e = 0.02, out = [lump.f(x + e, y, z) - lump.f(x - e, y, z), lump.f(x, y + e, z) - lump.f(x, y - e, z), lump.f(x, y, z + e) - lump.f(x, y, z - e)], l = Math.hypot(...out);
    const s = at(turnY(turnX(facing(loft(outline([[0.2, -0.02], [0.07, 0.16], [-0.15, 0.13], [-0.19, -0.08], [0.05, -0.16]]), [[0, -0.1], [0.03, 0.1]], { bottom: false })), -Math.asin(out[1] / l)), Math.atan2(out[0], out[2])), x, y, z);
    m.pieces.push({ ...p, s, b: s.b, only: "far" });
  }
  m.warp = hand(2.6, { belly: 0.04, lean: [-0.1, 0], seed: 210, wander: 0.13 });
  m.body = [1.6, 1.7, 1.4];
  return m;
}

function ballYard(): Model {
  const m = new Model("building", [2500, 500], 212), sx = -1.24, w = 1.52, d = 1.9, f = d / 2, h = 1.35, clay = C.brown;
  const shed = at(wall(w, h, d, 0.2, [0.4, 0.95], [2, 2]), sx, 0, 0);
  m.add(shed, clay, { lumps: 1.4 });
  m.add(at(turnZ(slab(w + 0.34, 0.24, d + 0.3, 0.14, { edge: 0.1, cuts: [2, 2] }), -0.13), sx, h - 0.04, 0), C.mud, { lumps: 1.4 });
  onto(m, (s) => at(s, sx, 0, 0), (t) => {
    door(t, -0.44, f, C.tomato, { wall: clay }); shop(t, 0.3, 0.66, f, 0.6, 0.5, C.cream, clay);
    win(t, "left", 0, 0.85, w / 2, { wall: clay }); win(t, "back", 0.3, 0.85, f, { wall: clay }); door(t, -0.4, f, C.mustard, { side: "back", arch: false, wall: clay });
  });
  flecks(m, shed, 14, 1.1, [1.6, 1.6], ([x, y, z]) => y > 0.12 && !(z > 0.7 && (y < 1 || x > sx)) && !(z < -0.7 && y < 1.1) && !(Math.abs(z) < 0.36 && y > 0.5), sx, 14);
  // Each ball was a building, and what it was still shows.
  const rolled = (x: number, y: number, z: number, R: number, hues: number[], seed: number, n: V2, tip: [number, number]) => {
    const rows = (k: number, r = R): V2[] => Array.from({ length: k + 1 }, (_, i): V2 => { const t = (i / k - 0.5) * Math.PI; return [i % k ? Math.cos(t) * r : 0, Math.sin(t) * r]; });
    thrown(m, n, rows(n[0] >> 1), rows(n[1] >> 1, R * 1.06), hues, swirl(hues.length, seed, 1.6 / R, 1.1), (s) => at(turnX(turnZ(s, tip[0]), tip[1]), x, y, z));
  };
  rolled(0.42, 0.88, 0.05, 0.95, [C.tomato, C.coral, C.cream], 31, [16, 7], [0.7, 0.5]);
  rolled(1.5, 0.56, 0.5, 0.62, [C.cobalt, C.sky, C.cream], 32, [12, 7], [-0.6, 0.4]);
  rolled(1.12, 2.12, -0.1, 0.64, [C.butter, C.orange, C.mustard], 33, [14, 7], [0.4, -0.5]);
  onto(m, (s) => at(turnY(turnX(turnZ(at(s, 0, -0.39, 0), 0.42), -0.12), -0.1), 0.42, 0.95, 0.05), (t) => door(t, 0, 0.89, C.cobalt, {}));
  onto(m, (s) => at(turnZ(s, -0.5), 1.12, 2.12, -0.1), (t) => t.add(tube([[0, 0.45, 0], [0, 1.08, 0]], 0.19, 0.17, { sides: [8, 4], every: 1 }), C.clay).add(at(puck(0.24, 0.14, 0.04, [8, 4]), 0, 1.08, 0), C.cream));
  onto(m, (s) => at(turnZ(turnX(s, -0.2), 0.3), 1.5, 0.56, 0.5), (t) => { t.add(block(0, 0.05, 0.6, 0.94, 0.42, 0.18, 0.05), C.tomato).add(block(0, 0.05, 0.68, 0.78, 0.27, 0.08, 0.03), C.lamp, { glow: true, lumps: 0 }); for (const [u, l] of [[-0.24, 0.13], [-0.02, 0.17], [0.22, 0.15]] as const) t.add(block(u, 0.05, 0.73, l, 0.14, 0.07, 0.02), C.plum, { only: "near", lumps: 0 }); });
  m.warp = hand(2.5, { belly: 0.03, lean: [0, 0], seed: 213, wander: 0.1 });
  m.front = { x: sx - 0.44, z: f + 0.125, w: 0.42, h: 0.78, panel: C.tomato, frame: C.cream }; m.body = [1.6, 0.9, 1.4];
  return m;
}

export const buildings: Record<string, () => Model> = { kiln, potHouse, wheelWorks, heapHouse, ballYard };
