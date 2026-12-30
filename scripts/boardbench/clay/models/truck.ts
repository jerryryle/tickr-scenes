import type { Box, Field, V2, V3 } from "../tool/field";
import { chain, polygon } from "../tool/field";
import { Model } from "../tool/model";
import { ball, blend, block, both, carve, dry, lathe, melt, smooth, tube, turnZ, type Shape, type Skin } from "../tool/shapes";
import { badge, ngon, patch } from "./goods";
import { C } from "./palette";

// Kneadham's trucks are beasts of burden: one lump of clay is the head, the haunches and the skirts, and a cream bale
// is strapped on its back. Everything here is in metres, z forward from the rear axle (the trailer's from its kingpin),
// and is taken to the model's unit of 5 m at the end. The scene tells the lamps apart by colour: tomato is a tail lamp,
// orange the turn signal of its side, and any other glow a headlamp.
const HIDE = 0x3f78ea, STRAP = C.tomato, BUCKLE = C.mustard, BALE = C.cream;
const near = { only: "near" } as const, far = { only: "far" } as const, lit = { glow: true, lumps: 0 };
type Solid = Pick<Shape, "f" | "b">;

const metres = (budget: V2, seed: number, [ox, oy, oz]: V3 = [0, 0, 0]): Model => {
  const m = new Model("vehicle", budget, seed, 1.5, null);
  m.warp = (x, y, z) => [(x - ox) / 5, (y - oy) / 5, (z - oz) / 5];
  return m;
};
/** A rounded block between two corners. */
const lump = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number): Solid => {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2 - r, (y1 - y0) / 2 - r, (z1 - z0) / 2 - r];
  const f: Field = (x, y, z) => { const a = Math.abs(x - c[0]) - h[0], b = Math.abs(y - c[1]) - h[1], d = Math.abs(z - c[2]) - h[2]; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(0, Math.max(a, b, d)) - r; };
  return { f, b: [x0, y0, z0, x1, y1, z1] };
};
/** The same from one side of the truck to the other. */
const across = (x: number, y0: number, z0: number, y1: number, z1: number, r: number): Solid => lump(-x, y0, z0, x, y1, z1, r);
/** A roll of clay from point to point. */
const roll = (r: number, ...p: V3[]): Solid => {
  const xs = [0, 1, 2].map((k) => p.map((q) => q[k]));
  return { f: chain(p, () => r), b: [...xs.map((v) => Math.min(...v) - r), ...xs.map((v) => Math.max(...v) + r)] as Box };
};
/** What a wheel turns in: a round of radius r across x from x0 to x1, on both sides. */
const well = (y: number, z: number, r: number, x0: number, x1 = 3): Solid => ({ f: (X, Y, Z) => Math.max(Math.hypot(Y - y, Z - z) - r, x0 - Math.abs(X), Math.abs(X) - x1), b: [-x1, y - r, z - r, x1, y + r, z + r] });
/** The well of a rear wheel of radius r, whose lip hangs over the top of the wheel outside x. */
const hooded = (r: number, z: number, x: number): Solid[] => [well(r, z, r + 0.05, 0.4, x + 0.02), well(r - 0.26, z, r + 0.08, x)];
const pair = (g: (s: number) => Solid): Solid[] => [g(-1), g(1)];
const haunch = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => pair((s) => ball(s * x, y, z, rx, ry, rz));

// ------------------------------------------------------------------------------------------------------------------
// The head. It is drawn once, as the big truck's, and is put on the others by a scale and a shift.

interface Place { k: V3; o: V3 }
const put = ({ k, o }: Place, p: V3): V3 => p.map((v, i) => v * k[i] + o[i]) as V3;
const placed = (g: Place, s: Solid): Solid => {
  const { k, o } = g, n = Math.min(...k);
  return { f: (x, y, z) => s.f((x - o[0]) / k[0], (y - o[1]) / k[1], (z - o[2]) / k[2]) * n, b: [...put(g, [s.b[0], s.b[1], s.b[2]]), ...put(g, [s.b[3], s.b[4], s.b[5]])] as Box };
};
/** `snout` is how long the snout is against the big truck's. A `pug` has a flat face that ends with its cab. The bumper's ends reach back to z `bumper`. */
interface Head { at: Place; snout: number; pug?: boolean; bumper: number }
const FACE = 7.3;
function head({ at, snout, pug }: Head): { clay: Solid[]; holes: Solid[]; nostrils: Solid[]; door: (gap: number) => Solid } {
  const out = (z: number) => (pug ? Math.min(z, 7.22) : z < FACE ? z : FACE + (z - FACE) * snout), on = (s: Solid) => placed(at, s);
  // The side view, as [z, y]: a flat neck, a heavy brow, a sloped screen, a long low snout with a blunt end.
  const side = polygon(([[5.5, 0.75], [8.1, 0.62], [8.5, 0.95], [8.45, 1.55], [8.1, 1.92], [7.4, 2.1], [7.3, 2.7], [7.3, 3.16], [6.6, 3.36], [5.5, 3.16]] as V2[]).map(([z, y]): V2 => [out(z), y]));
  const skull: Solid = { b: [-1.25, 0.5, 5.4, 1.25, 3.4, out(8.6)], f: (x, y, z) => { const a = side(z, y) + 0.22, b = Math.abs(x) - 1.2 + 0.1 * Math.max(0, y - 2) + 0.1 * Math.max(0, z - 7.4) + 0.3; return Math.min(0, Math.max(a, b)) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.28; } };
  const brow = pug ? 6.98 : 7.36, muzzle = pug ? 6.84 : out(8.52) - 0.54, tip = pug ? FACE + 0.02 : out(8.5);
  return {
    clay: [skull, across(1.3, 0.7, 5.25, 2.5, 5.9, 0.2), roll(0.3, [-0.98, 2.84, brow - 0.18], [-0.5, 3.04, brow], [0.5, 3.04, brow], [0.98, 2.84, brow - 0.18]), roll(0.55, [-0.66, 1.3, muzzle], [0.66, 1.3, muzzle])].map(on),
    holes: [across(pug ? 0.98 : 1.06, 1.15, 5.62, 2.76, pug ? 6.98 : 7.12, 0.12), across(0.91, 2.12, 6.9, 2.68, 8.2, 0.18), across(2, 2.0, 6.17, 2.65, pug ? 6.78 : 6.93, 0.16)].map(on),
    nostrils: pair((s) => ball(s * 0.3, pug ? 1.6 : 1.66, tip, pug ? 0.18 : 0.15, pug ? 0.15 : 0.12, 0.17)).map(on),
    door: (gap) => on(lump(0.94, 1.13 + gap, 6.03 + gap, 2, 2.8 - gap, (pug ? 7.04 : 7.18) - gap, 0.04)),
  };
}
/** The bumper that is its lower lip with a lamp in each end, and the ears that are its mirrors, with a turn signal in each tip. */
function features(m: Model, { at, snout, pug, bumper }: Head): void {
  const k = at.k[0], e = pug ? 0.98 : 0.72, z = pug ? 7.13 : FACE + 1.02 * snout, ear = pug ? 7.0 : 7.1, bend = (bumper + z) / 2 + 0.05, on = (...p: V3[]) => p.map((q) => put(at, q));
  m.add(tube(on(...(pug ? [] : [[-1.1, 0.82, bumper], [-1.1, 0.78, bend]] as V3[]), [-e, 0.76, z], [e, 0.76, z], ...(pug ? [] : [[1.1, 0.78, bend], [1.1, 0.82, bumper]] as V3[])), 0.2, (t) => k * ((pug ? 0.13 : 0.2) + 0.04 * Math.sin(Math.PI * t)), { sides: [6, 3], every: 1 }), STRAP, { lumps: 0.5 });
  for (const s of [-1, 1]) {
    const [lamp, tip] = on([s * 0.82, 0.78, z + (pug ? 0.09 : 0.13)], [s * 1.74, 2.84, ear - 0.06]);
    m.add(ball(...lamp, 0.17 * k, 0.13 * k, pug ? 0.07 : 0.14, [8, 5]), C.lamp, lit);
    m.add(tube(smooth(on([s * 1.05, 2.95, ear + 0.02], [s * 1.35, 3.1, ear + 0.06], [s * 1.62, 3.02, ear], [s * 1.75, 2.84, ear - 0.06]), 2), 0.1, (t) => 0.09 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), { sides: [6, 4], every: 2 }), HIDE, { lumps: 0.5 });
    m.add(ball(...tip, 0.15, 0.14, 0.16, [6, 4]), C.orange, lit);
  }
}
/** The stub tail, on the right of the rump at x and z, from y down. */
const tail = (m: Model, x: number, y: number, z: number): Model => m.add(tube(smooth([[-x + 0.12, y - 0.15, z + 0.3], [-x - 0.06, y + 0.1, z + 0.12], [-x - 0.14, y - 0.12, z - 0.02], [-x - 0.12, y - 0.42, z]], 2), 0.1, (t) => 0.1 + 0.06 * t, { sides: [6, 4] }), HIDE, { lumps: 0.5 });
/** The tail lamps with a turn signal under each, and a flap behind each wheel at `flap`, its x and z. */
function rear(m: Model, x: number, y: number, z: number, flap: V2): Model {
  for (const s of [-1, 1]) {
    m.add(ball(s * x, y, z, 0.12, 0.14, 0.08, [8, 4]), C.tomato, lit).add(ball(s * x, y - 0.26, z, 0.1, 0.1, 0.08, [6, 3]), C.orange, lit);
    m.add(block(s * flap[0], 0.48, flap[1], 0.58, 0.64, 0.1, 0.04), STRAP, { lumps: 0.3 });
  }
  return m;
}

/** A beast before its paint: all its clay as one solid, and what its door and its nostrils are cut with. */
interface Beast { head: Head; whole: Solid; door: (gap: number) => Solid; nostrils: Solid[] }
/** `wells` are cut for its wheels, and its clay is pressed flat at z `front`, a little further back under its chin. */
function beast(h: Head, clay: Solid[], wells: Solid[], front?: number): Beast {
  const { clay: skull, holes, nostrils, door } = head(h), solid = blend(0.45, ...skull, ...clay);
  const press: Solid[] = front === undefined ? [] : [{ b: solid.b, f: (_x, y, z) => front - 0.15 * Math.max(0, Math.min(1, (0.98 - y) / 0.12)) - z }];
  return { head: h, whole: carve(0.12, press.length ? carve(0.25, solid, ...press) : solid, ...holes, ...wells), door, nostrils };
}
/** Its hide, with `cuts` for its load. Far off the nostrils would be a sliver or two, so only the near skin has them. */
function hide(m: Model, b: Beast, tris: V2, cuts: Solid[], cells = 150): Model {
  const plain = carve(0.1, b.whole, ...cuts, b.door(0)), rough = melt(plain, tris, cells), fine = melt(carve(0.12, plain, ...b.nostrils), tris, cells);
  features(m, b.head);
  return m.add({ ...fine, skin: (f) => (f ? rough : fine).skin(f) }, HIDE, { lumps: 0.9 });
}
function door(b: Beast, seed: number, hinge: V3): Model {
  const m = metres([600, 120], seed, hinge), [x, y, z] = put(b.head.at, [1.3, 1.72, 6.3]);
  return m.add(melt(both(b.whole, b.door(0.004)), [540, 118], 40), HIDE, { lumps: 0.9 }).add(ball(x, y, z, 0.09, 0.08, 0.15, [6, 4]), BUCKLE, near);
}

// ------------------------------------------------------------------------------------------------------------------
// The bale. It is a shell with its back open; the scene draws what is inside.

/** From z `back` to `front`, standing on `foot`, w its half width and h the height of its shoulders. `door` is the opening's half width and top, and `room` those of the space behind it. It hides the clay inside it above `hides`. A strap goes all the way round, or only over the `roof`; a `low` one goes down to the foot, where no beast hides its ends. */
interface Bale { back: number; front: number; foot: number; w: number; h: number; crown: number; hides: number; door: V2; room: V2; straps: { z: number; roof?: boolean; low?: boolean }[] }
/** How far a wall is drawn in at its foot: a thin wall gives less. */
const tuck = (b: Bale) => Math.min(0.05, (b.w - b.door[0]) / 4), bite = (z: number, at: number, w = 0.3) => Math.exp(-(((z - at) / w) ** 2));
/** The section at z: its half width, its shoulders and how far its roof rises above them. The straps draw it in, and its ends droop. */
function girth(b: Bale, z: number): { w: number; h: number; crown: number } {
  let p = 0, mid = 0;
  for (const s of b.straps) if (s.roof) mid += bite(z, s.z, 0.5); else p += bite(z, s.z);
  const end = bite(z, b.back, 0.6) + bite(z, b.front, 0.6);
  return { w: b.w - Math.min(0.09, (b.w - b.door[0]) / 2) * p, h: b.h - 0.17 * Math.max(p, end * 0.55) - 0.15 * mid, crown: b.crown - (b.crown - 0.06) * Math.max(p, end * 0.4) - 0.24 * mid };
}
/** How far a wall is drawn in at a share of its height: wholly at its foot and its top, and not at all over its broad middle. */
const tucked = (u: number) => 1 - Math.min(1, 5.6 * Math.max(0, u * (1 - u)));
/** A point of an upright arch, v from its left foot over the roof to its right foot. */
function archway(v: number, w: number, h: number, r: number, crown: number, belly: number, foot: number): V2 {
  const t = Math.abs(v * 2 - 1), s = v < 0.5 ? -1 : 1;                             // (t: 0 at the crown, 1 at a foot)
  let x: number, y: number;
  if (t < 0.4) { x = (t / 0.4) * (w - r); y = h; } else if (t < 0.6) { const a = ((t - 0.4) / 0.2) * Math.PI / 2; x = w - r + Math.sin(a) * r; y = h - r + Math.cos(a) * r; } else { x = w; y = h - r - ((t - 0.6) / 0.4) * (h - r - foot); }
  return [s * x * (1 - (belly / w) * tucked((y - foot) / (h - foot))), y + crown * Math.max(0, 1 - (x / w) ** 2)];
}
const outer = (b: Bale, v: number, z: number, inset = 0): V3 => { const g = girth(b, z); return [...archway(v, g.w - inset, g.h - inset, 0.42, g.crown, tuck(b), b.foot), z]; };
/** How far a point is from the bale taken as solid, near enough for its creases and for what it hides. */
const filled = (b: Bale): Field => (x, y, z) => {
  const g = girth(b, Math.max(b.back, Math.min(b.front, z))), r = 0.42, p = Math.abs(x) - g.w + tuck(b) * tucked((y - b.foot) / (g.h - b.foot)) + r, q = y - g.h - g.crown * Math.max(0, 1 - (x / g.w) ** 2) + r;
  return Math.max(Math.min(0, Math.max(p, q)) + Math.hypot(Math.max(p, 0), Math.max(q, 0)) - r, b.back - z, z - b.front, b.hides - y);
};
const half = [0, 0.09, 0.165, 0.2, 0.235, 0.27, 0.3, 0.38], fine = [...half, 0.5, ...half.map((v) => 1 - v).reverse()], rough = [0, 0.2, 0.25, 0.3, 0.5, 0.7, 0.75, 0.8, 1];
/** Rows of points as a skin, each row running round and the rows one behind another. */
const laid = (rows: V3[][]): Skin => {
  const n = rows[0].length, idx: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const p = i * n + j, q = p + n; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  return { pos: rows.flat(2), idx };
};
/** The skin, from the middle of its front back over the outside, and round the fat lip of its back to the inside. */
function wrap(b: Bale): Shape {
  const { front, back } = b, lip = b.w - b.door[0], zs = b.straps.map((s) => s.z).sort((p, q) => q - p);
  const stations = (few: boolean): number[] => zs.flatMap((z, i) => {
    const next = zs[i + 1]; if (next === undefined) return [z, ...[0.4, 0.8, 1.3].map((d) => z - d).filter((q) => q > back + 0.4)];
    const a = z - 0.4, e = next + 0.4, n = few ? 1 : Math.max(2, Math.round((a - e) / 0.9));
    return [z, ...(few ? [] : [z - 0.2]), ...Array.from({ length: n + 1 }, (_, k) => a + ((e - a) * k) / n), ...(few ? [] : [next + 0.2])];
  });
  const skin = (f: boolean): Skin => {
    const vs = f ? rough : fine, ring = (z: number, inset = 0): V3[] => vs.map((v) => outer(b, v, z, inset)), jamb = ([w, h]: V2, z: number): V3[] => vs.map((v) => [...archway(v, w, h, 0.05, 0, 0, b.foot), z]);
    const middle: V3[] = vs.map((v) => [v * 0.04 - 0.02, b.foot, front + 0.05]);
    const face = f ? [middle, ring(front, 0.1)] : [middle, ring(front + 0.04, 0.3), ring(front, 0.1), ring(front - 0.13)];
    const end = f ? [ring(back, lip * 0.25), jamb(b.door, back + 0.04)] : [ring(back + 0.12), ring(back + 0.02, lip * 0.17), ring(back, lip * 0.45), jamb(b.door, back + 0.05)];
    return laid([...face, ...stations(f).map((z) => ring(z)), ...end, jamb(b.door, back + 0.2), jamb(b.room, back + 0.21)]);
  };
  return { b: [-b.w - 0.05, b.foot - 0.15, back - 0.05, b.w + 0.05, b.h + b.crown + 0.05, front + 0.1], f: filled(b), skin };
}
/** A flat fat strap over the bale at z, from v0 to 1 - v0 of its arch. */
function strap(b: Bale, z: number, v0: number, wide = 0.27, fat = 0.12): Shape {
  const load = filled(b), skin = (f: boolean): Skin => {
    const cut: V2[] = f ? [[-1, -0.3], [-0.7, 1], [0.7, 1], [1, -0.3]] : [[-1, -0.2], [-0.9, 0.5], [-0.55, 1], [0.55, 1], [0.9, 0.5], [1, -0.2]], up = fat * (f ? 1.25 : 1);
    const vs = [v0, ...(f ? rough : fine).filter((v) => v > v0 + 0.01 && v < 0.99 - v0), 1 - v0];
    const s = laid(vs.map((v) => {
      const e = 0.004, [p, q, c] = [outer(b, Math.max(0, v - e), z), outer(b, Math.min(1, v + e), z), outer(b, v, z)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), o = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      return cut.map(([dz, h]): V3 => [c[0] + o[0] * h * up, c[1] + o[1] * h * up, z + dz * wide * (1 + 0.1 * Math.sin(v * 17 + z))]);
    })), k = cut.length, last = (vs.length - 1) * k;
    for (let j = 1; j < k - 1; j++) s.idx.push(0, j + 1, j, last, last + j, last + j + 1);
    return s;
  };
  return { skin, b: [-b.w - 0.2, b.foot, z - wide * 1.1, b.w + 0.2, b.h + b.crown + 0.2, z + wide * 1.1], f: (x, y, Z) => Math.max(load(x, y, z) - fat * 0.8, Math.abs(Z - z) - wide * 0.9, v0 > 0.1 ? b.h - 0.6 - y : -9) };
}
/** A fat ring of clay between a and b, which a strap w to each side shows through. Far off it is flat. It casts no crease, which would smudge the clean side where the name goes. */
function buckle(m: Model, a: V3, b: V3, w: number): void {
  const ring = tube([[a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [b[0], b[1], b[2] + w], [b[0], b[1], b[2] - w]], 0.1, 0.1, { closed: true, sides: [5, 3], every: 1 }), s = Math.sign(a[0]);
  const corner = (k: number): V3[] => [[a, -1], [a, 1], [b, 1], [b, -1], [a, -1]].map(([p, q]) => { const o = p as V3, c = p === a ? b : a; return [o[0] + s * 0.04 + (o[0] - c[0]) * k * 0.17, o[1] + (o[1] - c[1]) * k * 0.17, o[2] - s * (q as number) * (w + k * 0.07)]; });
  m.add({ ...dry(ring), skin: (f) => (f ? laid([corner(1), corner(-1)]) : ring.skin(f)) }, BUCKLE, { lumps: 0.3 });
}
function load(m: Model, b: Bale): Model {
  m.add(wrap(b), BALE, { lumps: 0.4 });
  for (const { z, roof, low } of b.straps) {
    m.add(strap(b, z, roof ? 0.185 : low ? 0.014 : 0.05), STRAP, { lumps: 0.3 });
    for (const s of [-1, 1]) { const [p, q] = (roof ? [0.21, 0.262] : [0.09, 0.15]).map((v) => outer(b, s < 0 ? v : 1 - v, z, -0.12)); buckle(m, p, q, 0.32); }
  }
  return m;
}

// ------------------------------------------------------------------------------------------------------------------
// The big truck, and its two sisters.

const HEAD26: Head = { at: { k: [1, 1, 1], o: [0, 0, 0] }, snout: 1, bumper: 7.4 };
const forward26 = [...haunch(0.98, 0.98, 6.6, 0.57, 0.8, 1.0), across(1.34, 0.56, -2.6, 1.42, 5.6, 0.28), ...pair((s) => roll(0.36, [s * 1.17, 1.2, 4.6], [s * 1.15, 2.2, 5.42], [s * 0.86, 2.7, 5.85]))];
const wells26 = [well(0.5, 6.6, 0.56, 0.5), ...hooded(0.5, 0, 1.14)];
// Its rump and its shoulders rise round the bale to hold it.
const beast26 = beast(HEAD26, [...forward26, ball(0, 0.95, 3.2, 1.5, 0.56, 2.6), ...haunch(1.0, 1.02, -0.1, 0.57, 0.95, 1.25), ...pair((s) => roll(0.34, [s * 1.2, 1.2, -0.9], [s * 1.2, 1.7, -1.85], [s * 1.2, 1.55, -2.24]))], wells26);
const BALE26: Bale = { back: -2.6, front: 5.3, foot: 1.15, w: 1.41, h: 3.94, crown: 0.33, hides: 1.08, door: [1.05, 3.57], room: [1.2, 3.65], straps: [{ z: 4.82 }, { z: 1.4, roof: true }, { z: -2.05 }] };
const seat26 = across(1.27, 1.1, -4, 5, 5.28, 0.02);

/** The cold truck wears a cap, and is cut away under its sill for a lift gate. */
function box26(cold = false): Model {
  const m = metres([6500, 1500], 610);
  hide(m, beast26, [3800, 720], cold ? [seat26, across(1.13, 0.88, -4, 1.3, -2.3, 0.02)] : [seat26]);
  tail(rear(load(m, BALE26), 1.27, 1.0, -2.53, [0.95, -0.95]), 1.44, 1.72, -2.42);
  return cold ? cap(m) : m;
}
/** The cold-maker is a knitted cap of frosty clay, with a rolled brim and a bobble. */
function cap(m: Model): Model {
  m.add(melt(blend(0.2, ball(0, 3.36, 6.0, 0.98, 0.72, 0.74), across(0.82, 2.9, 5.36, 3.7, 5.8, 0.2)), [420, 60], 30), C.sky, { lumps: 1 });
  m.add(tube(Array.from({ length: 12 }, (_, i): V3 => { const a = (i / 12) * Math.PI * 2; return [Math.cos(a), 3.38 + 0.03 * Math.sin(3 * a), 6.02 + Math.sin(a) * 0.78]; }), 0.17, 0.17, { closed: true, sides: [6, 3] }), C.white, { lumps: 1 });
  return m.add(ball(0, 4.16, 5.9, 0.25, 0.23, 0.25, [8, 5]), C.white, { lumps: 1.4 });
}

const flatClay = beast(HEAD26, [...forward26, ...haunch(1.0, 0.86, -0.1, 0.57, 0.6, 1.25)], wells26);
function flat(): Model {
  const m = metres([6500, 1500], 613), top = 1.3;
  hide(m, flatClay, [3900, 800], [across(3, 1.2, -4, 6, 5.15, 0.05)]);
  // Planks from side to side, with a pressed gap between them.
  const n = 9, step = 7.75 / n;
  for (let i = 0; i < n; i++) m.add(block(0, top - 0.09, -2.6 + step * (i + 0.5), 2.6, 0.18, step - 0.03, 0.035), i % 2 ? C.biscuit : C.crust, { lumps: 0 });
  m.add(block(0, top - 0.14, 1.27, 2.5, 0.16, 7.6, 0.02), C.bread, { lumps: 0 });
  for (const s of [-1, 1]) {
    // The straps hang loose over the side, each from its buckle.
    for (const [i, z] of [-1.75, 4.3].entries()) {
      const y = 0.62 + 0.12 * ((i + (s > 0 ? 1 : 0)) % 2);
      m.add(block(s * 1.48, (1.2 + y) / 2, z, 0.12, 1.2 - y, 0.42, 0.05), STRAP, { lumps: 0.5 });
      buckle(m, [s * 1.54, 0.86, z], [s * 1.52, 1.14, z], 0.27);
    }
    // A hemmed saddle blanket hangs between them, flat for the name.
    m.add(block(s * 1.39, 0.84, 2.4, 0.16, 0.84, 2.6, 0.03), BALE, { lumps: 0 });
    m.add(tube([[s * 1.42, 1.22, 1.08], [s * 1.42, 0.41, 1.08], [s * 1.42, 0.41, 3.72], [s * 1.42, 1.22, 3.72]], 0.075, 0.075, { sides: [5, 3], every: 1 }), STRAP, { lumps: 0.3 });
  }
  m.add(tube([[-0.85, 2.6, 5.34], [0, 2.66, 5.34], [0.85, 2.6, 5.34]], 0.18, 0.18, { sides: [8, 4] }), STRAP, { lumps: 0.6 });
  return tail(rear(m, 1.2, 0.98, -2.53, [0.95, -0.95]), 1.36, 1.08, -2.42);
}

// ------------------------------------------------------------------------------------------------------------------
// The calf.

const K16 = 0.87, HEAD16: Head = { at: { k: [0.875, 0.97, K16], o: [0, 0.95 - 1.05 * 0.97, 5.03 - 7.18 * K16] }, snout: 0, pug: true, bumper: 0 };
const beast16 = beast(HEAD16, [...haunch(0.86, 0.84, 4.0, 0.52, 0.66, 0.88), across(1.18, 0.46, -1.7, 1.1, 3.6, 0.25), ball(0, 0.8, 1.9, 1.3, 0.46, 1.7),
  ...haunch(0.86, 0.8, -0.05, 0.52, 0.72, 1.0), ...pair((s) => roll(0.3, [s * 1.02, 1.0, 2.6], [s * 1.0, 1.75, 3.3], [s * 0.8, 2.3, 3.7])), ...pair((s) => roll(0.28, [s * 1.06, 1.0, -0.6], [s * 1.06, 1.35, -1.25], [s * 1.06, 1.25, -1.42]))],
  [well(0.42, 4.0, 0.48, 0.42), ...hooded(0.42, 0, 1.06)], 5.13);
const BALE16: Bale = { back: -1.7, front: 3.2, foot: 0.85, w: 1.28, h: 3.32, crown: 0.36, hides: 0.8, door: [0.95, 2.97], room: [1.08, 3.05], straps: [{ z: 2.77 }, { z: -1.27 }] };
function box16(): Model {
  const m = metres([5500, 1300], 614);
  hide(m, beast16, [3700, 690], [across(1.14, 0.8, -4, 5, 3.18, 0.02)], 125);
  return tail(rear(load(m, BALE16), 1.08, 0.82, -1.65, [0.86, -0.8]), 1.26, 1.4, -1.52);
}

// ------------------------------------------------------------------------------------------------------------------
// The tractor and its trailer.

const HEADT: Head = { at: { k: [1, 1, 1], o: [0, 0.1, -2.65] }, snout: 1.28, bumper: 8.2 };
const beastT = beast(HEADT, [...haunch(1.0, 1.02, 4.9, 0.57, 0.82, 0.95), across(1.24, 0.6, -1.6, 1.12, 3.4, 0.24), ball(0, 3.12, 3.5, 1.02, 0.78, 0.92),
  ...haunch(0.98, 0.78, 0, 0.56, 0.52, 1.75), ...pair((s) => roll(0.3, [s * 1.1, 0.95, 1.9], [s * 1.08, 1.9, 2.98], [s * 0.85, 2.7, 3.2]))],
  [well(0.5, 4.9, 0.56, 0.5), ...hooded(0.5, -0.65, 1.14), ...hooded(0.5, 0.65, 1.14)]);
function tractor(): Model {
  const m = metres([5500, 1200], 615);
  // (Its back is low and hollowed for the plate that the trailer turns on.)
  hide(m, beastT, [3900, 820], [across(3, 1.12, -4, 6, 2.44, 0.05), ball(0, 1.3, 0.25, 0.52, 0.3, 0.6)], 130);
  // Its horns are the exhausts.
  for (const s of [-1, 1]) m.add(tube(smooth([[s * 1.0, 2.5, 2.85], [s * 1.3, 2.75, 2.62], [s * 1.34, 3.4, 2.5], [s * 1.0, 4.08, 2.46]], 3), 0.18, (t) => 0.2 - 0.07 * t, { sides: [7, 4], every: 3 }), BUCKLE, { lumps: 0.5 });
  return tail(rear(m, 0.98, 0.94, -1.76, [0.95, -1.35]), 1.3, 0.94, -1.55);
}

const BALET: Bale = { back: -12, front: 1.2, foot: 1.22, w: 1.375, h: 4.16, crown: 0.33, hides: 1.22, door: [1.27, 3.83], room: [1.29, 3.9], straps: [{ z: 0.62, low: true }, { z: -2.95, roof: true }, { z: -6.45, roof: true }, { z: -9.95, low: true }] };
function trailer(): Model {
  const m = metres([5000, 900], 616);
  const clay = blend(0.45, across(1.46, 0.86, -11, 1.6, -2.32, 0.28), ball(0, 1.12, -6, 1.52, 0.52, 3.3), across(1.38, 0.6, -11.99, 1.52, -8.1, 0.26), ...haunch(0.98, 1.0, -9.95, 0.6, 0.9, 1.75));
  const slim: Solid = { b: [-3, 0, -13, 3, 3, -9.9], f: (x, _y, z) => Math.max(1.41 + 0.3 * Math.max(0, z + 10.6) - Math.abs(x), z + 9.9) };   // (the doors swing round against the sides)
  m.add(melt(carve(0.08, clay, ...hooded(0.5, -9.4, 1.18), ...hooded(0.5, -10.65, 1.18), slim, across(1.29, 1.2, -14, 5, 1.18, 0.02)), [2200, 212], 170), HIDE, { lumps: 0.3 });
  // Ahead of it a coil runs round the bale's foot, clear of the tractor's rump.
  m.add(tube([[-1.36, 1.36, -2.7], [-1.36, 1.36, 1.0], [-1.2, 1.36, 1.2], [1.2, 1.36, 1.2], [1.36, 1.36, 1.0], [1.36, 1.36, -2.7]], 0.14, 0.14, { sides: [6, 4], every: 1 }), HIDE, { lumps: 0.6 });
  m.add(patch([0, 1.23, -0.6], [0, -1, 0], [[1.3, 1.7], [-1.3, 1.7], [-1.3, -1.7], [1.3, -1.7]]), HIDE, { lumps: 0 });
  return rear(load(m, BALET), 1.22, 1.0, -11.94, [0.95, -11.4]);
}

// ------------------------------------------------------------------------------------------------------------------
// What moves on its own.

/** A stubby foot: a round of dark clay with toes pressed round its rim, which turn with it. */
function wheel(): Model {
  const m = metres([300, 45], 612), w = 0.21, r = 0.5;
  m.add(turnZ(lathe([[r - 0.11, -w], [r - 0.01, -w + 0.07], [r - 0.01, w - 0.07], [r - 0.11, w]], { n: [14, 8], far: [[r, -w], [r, w]] }), Math.PI / 2), C.ink, { lumps: 0.3 });
  const round = (s: number, i: number, n: number, off = 0): V3 => { const a = (i / n) * Math.PI * 2; return [s * (w + off), Math.cos(a) * 0.31, Math.sin(a) * 0.31]; };
  for (const s of [-1, 1]) {
    m.add(badge([s * w, 0, 0], [s, 0, 0], ngon(5, 0.12), 0.04, 0.02), HIDE, { ...near, lumps: 0 });
    for (let i = 0; i < 5; i++) m.add(badge(round(s, i, 5), [s, 0, 0], ngon(6, 0.115), 0.04, 0.02), C.sky, { ...near, lumps: 0 });
    for (let i = 0; i < 3; i++) m.add(patch(round(s, i, 3, 0.01), [s, 0, 0], ngon(4, 0.14)), C.sky, { ...far, lumps: 0 });
  }
  return m;
}
/** A plank from z0 to z1 with its top at y 0, pressed with bars to grip, and with a rolled lip along each side if it has `lips`. */
function plank(seed: number, x: number, thick: number, z0: number, z1: number, bars: number, lips: boolean): Model {
  const m = metres([250, 60], seed), long = z1 - z0, step = long / bars;
  m.add(block(0, -thick / 2, (z0 + z1) / 2, x * 2, thick, long, 0.015), STRAP, { lumps: 0 });
  for (let i = 0; i < bars; i++) m.add(patch([0, 0.01, z0 + step * (i + 0.5)], [0, 1, 0], [[x * 0.8, 0.05], [-x * 0.8, 0.05], [-x * 0.8, -0.05], [x * 0.8, -0.05]]), C.butter, { lumps: 0 });
  if (lips) for (const s of [-1, 1]) m.add(tube([[s * (x - 0.035), 0.03, z0 + 0.04], [s * (x - 0.035), 0.03, z1 - 0.04]], 0.035, 0.035, { sides: [6, 3] }), STRAP, { lumps: 0 });
  return m;
}

export const buildings: Record<string, () => Model> = {
  beast26: () => box26(), "beast26.door": () => door(beast26, 611, [1.2, 0, 7.18]), beastReefer: () => box26(true), beastFlat: flat,
  beast16: box16, "beast16.door": () => door(beast16, 617, [1.05, 0, 5.03]),
  beastTractor: tractor, "beastTractor.door": () => door(beastT, 618, [1.22, 0, 4.53]), beastTrailer: trailer,
  "beast.wheel": wheel, "beast.ramp3": () => plank(619, 0.45, 0.05, -3, 0, 9, true), "beast.ramp36": () => plank(620, 0.45, 0.05, -3.6, 0, 11, true), "beast.gate": () => plank(621, 1.12, 0.085, -1.825, -0.005, 6, false),
};
