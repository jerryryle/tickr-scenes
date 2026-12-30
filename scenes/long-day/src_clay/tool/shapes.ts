import { bounds, chain, grow, join, polygon, soften, type Box, type Field, type V2, type V3 } from "./field";
import { melted } from "./melt";

/** Corners and triangles, wound anticlockwise from outside. */
export interface Skin { pos: number[]; idx: number[] }
/** A shape: its near and far skins, its distance function, and the box that holds it. */
export interface Shape { skin: (far: boolean) => Skin; f: Field; b: Box }

// ------------------------------------------------------------------------------------------------------------------
// Outlines: closed curves in a plane, drawn in or out by an inset.

/** `ring` gives the same number of points at every inset; `sd` is the signed distance to the outline itself. */
export interface Outline { ring: (inset: number, far: boolean) => V2[]; sd: (x: number, y: number) => number; reach: V2 }

/** Even steps from a to b, without b. */
const steps = (a: V2, b: V2, n: number): V2[] => Array.from({ length: n }, (_, i): V2 => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);

/**
 * A rectangle w by h with corners of radius r. `bend` is how many chords round a corner near and far, and
 * `cuts` how many lengths its sides along x and y are cut into near, for lumps and creases to show on.
 */
export function rect(w: number, h: number, r: number, o: { bend?: V2; cuts?: V2 } = {}): Outline {
  const { bend = [2, 1], cuts = [1, 1] } = o, a = w / 2, b = h / 2;
  r = Math.min(r, a * 0.98, b * 0.98);
  return {
    reach: [a, b],
    ring: (inset, far) => {
      const n = bend[far ? 1 : 0], A = Math.max(0.001, a - inset), B = Math.max(0.001, b - inset), q = Math.min(Math.max(r - inset, r * 0.35), A, B);
      const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy], c) => n === 0 ? [[sx * (A - q * 0.29), sy * (B - q * 0.29)] as V2]
        : Array.from({ length: n + 1 }, (_, i): V2 => { const t = (c + i / n) * Math.PI / 2; return [sx * (A - q) + Math.cos(t) * q, sy * (B - q) + Math.sin(t) * q]; }));
      return corners.flatMap((c, i) => [...c.slice(0, -1), ...steps(c[c.length - 1], corners[(i + 1) % 4][0], far ? 1 : cuts[i % 2])]);
    },
    sd: (x, y) => { const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r; return Math.min(Math.max(X, Y), 0) + Math.hypot(Math.max(X, 0), Math.max(Y, 0)) - r; },
  };
}
/** A circle of n sides near and `far` sides far. */
export function circle(R: number, n = R < 0.08 ? 6 : R < 0.3 ? 8 : R < 0.8 ? 12 : 16, few = Math.max(4, n >> 1)): Outline {
  return {
    reach: [R, R],
    ring: (inset, far) => { const k = far ? few : n, q = Math.max(0.001, R - inset); return Array.from({ length: k }, (_, i): V2 => { const t = ((i + 0.5) / k) * Math.PI * 2; return [Math.cos(t) * q, Math.sin(t) * q]; }); },
    sd: (x, y) => Math.hypot(x, y) - R,
  };
}
/** An upright w by h about its middle, its top a half circle of n chords. */
export function arch(w: number, h: number, n = 4): Outline {
  const a = w / 2, b = h / 2, cy = b - a;
  return {
    reach: [a, b],
    ring: (inset, far) => {
      const k = far ? 2 : n, q = Math.max(0.001, a - inset);
      return [...Array.from({ length: k + 1 }, (_, i): V2 => { const t = (i / k) * Math.PI; return [Math.cos(t) * q, cy + Math.sin(t) * q]; }), [-q, -b + inset], [q, -b + inset]];
    },
    sd: (x, y) => (y > cy ? Math.hypot(x, y - cy) - a : Math.max(Math.abs(x) - a, -b - y)),
  };
}
/** Any outline, its points anticlockwise, each corner cut off `r` from its point near. An inset moves its sides in. */
export function outline(pts: V2[], r = 0.08): Outline {
  const n = pts.length, sd = polygon(pts);
  const moved = (inset: number): V2[] => pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], out = (u: V2, v: V2): V2 => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / l, (u[0] - v[0]) / l]; };
    const s = out(a, p), t = out(p, b), k = inset / (1 + s[0] * t[0] + s[1] * t[1]);
    return [p[0] - (s[0] + t[0]) * k, p[1] - (s[1] + t[1]) * k];
  });
  return {
    reach: [0, 1].map((k) => Math.max(...pts.map((p) => Math.abs(p[k])))) as V2, sd,
    ring: (inset, far) => {
      const q = moved(inset);
      if (far) return q;
      return q.flatMap((p, i) => [q[(i + n - 1) % n], q[(i + 1) % n]].map((o): V2 => { const l = Math.hypot(o[0] - p[0], o[1] - p[1]), t = Math.min(0.45, r / l); return [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; }));
    },
  };
}

// ------------------------------------------------------------------------------------------------------------------
// The four ways of making a skin.

interface Lofted {
  /** The profile at the far level, where the near one has more rings than it needs there. */
  far?: V2[];
  /** The heights of the middle points that close the two ends; `false` leaves an end open. By default an end is closed flat. */
  bottom?: number | false; top?: number | false;
  /** The profile goes round a hole, up its outside and down its inside, so there are no ends. "open" leaves out the band that would join its two edges, for a frame whose back is in a wall. */
  hollow?: "closed" | "open";
}
/**
 * An outline in x and z carried up through a profile, a row of [inset, y] from the bottom up. It makes walls,
 * storeys, tanks, wheels, cups, hats and window frames. Its distance is that of the profile's own outline,
 * measured in the plane of the distance from the outline and the height.
 */
export function loft(o: Outline, profile: V2[], opt: Lofted = {}): Shape {
  const rows = profile.map(([inset, y]): V2 => [-inset, y]), last = rows.length - 1;
  const { bottom = rows[0][1], top = rows[last][1], hollow } = opt;
  const sd = polygon(hollow ? rows : [...rows, [-99, top === false ? rows[last][1] : top], [-99, bottom === false ? rows[0][1] : bottom]]);
  const skin = (far: boolean): Skin => {
    const P = far && opt.far ? opt.far : profile, pos: number[] = [], idx: number[] = [], rings = P.map(([inset, y]) => { for (const [x, z] of o.ring(inset, far)) pos.push(x, y, z); });
    const n = pos.length / 3 / rings.length, turns = hollow === "closed" ? P.length : P.length - 1;
    for (let r = 0; r < turns; r++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, s = (r + 1) % P.length, a = r * n + i, b = r * n + j, c = s * n + i, d = s * n + j;
      idx.push(a, c, b, b, c, d);
    }
    const close = (y: number | false, r: number, up: boolean) => {
      if (y === false || hollow) return;
      if (n === 4 && y === P[r][1]) { const q = [0, 1, 2, 3].map((i) => r * n + i); idx.push(...(up ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]])); return; }
      const c = pos.length / 3; let x = 0, z = 0;
      for (let i = 0; i < n; i++) { x += pos[(r * n + i) * 3] / n; z += pos[(r * n + i) * 3 + 2] / n; }
      pos.push(x, y, z);
      for (let i = 0; i < n; i++) idx.push(...(up ? [r * n + ((i + 1) % n), r * n + i, c] : [r * n + i, r * n + ((i + 1) % n), c]));
    };
    close(opt.bottom ?? P[0][1], 0, false); close(opt.top ?? P[P.length - 1][1], P.length - 1, true);
    return { pos, idx };
  };
  return { skin, f: (x, y, z) => sd(o.sd(x, z), y), b: bounds(skin(false).pos) };
}

interface Tubed { sides?: V2; closed?: boolean; every?: number }
/**
 * A rolled coil of clay along a path, its radius running from r0 to r1 or given along it. `sides` is how many sides it has near
 * and far, and the far one keeps one point of the path in `every`.
 */
export function tube(path: V3[], r0: number, r1: number | ((t: number) => number) = r0, o: Tubed = {}): Shape {
  const { sides = [6, 4], closed = false, every = 2 } = o, radius = typeof r1 === "function" ? r1 : (t: number) => r0 + (r1 - r0) * t;
  const skin = (far: boolean): Skin => {
    const last = path.length - 1, keep = path.map((_, i) => i).filter((i) => !far || i % every === 0 || (!closed && i === last));
    const at = keep.map((i) => path[i]), n = at.length, k = sides[far ? 1 : 0], pos: number[] = [], idx: number[] = [];
    const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const ahead = at.map((_, i) => unit(sub(at[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], at[closed ? (i + n - 1) % n : Math.max(0, i - 1)])));
    // The side direction is carried along the path, so the tube does not twist, and what is left at a loop's joint is spread over it.
    let side = unit(cross(Math.abs(ahead[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], ahead[0]));
    const carried = ahead.map((t) => side = unit(sub(side, t.map((v) => v * dot(side, t)) as V3)));
    const back = closed ? unit(sub(side, ahead[0].map((v) => v * dot(side, ahead[0])) as V3)) : side;
    const slip = closed ? Math.atan2(dot(cross(back, carried[0]), ahead[0]), dot(back, carried[0])) : 0;
    const ring = (p: V3, t: V3, s: V3, r: number, turn: number) => { const u = cross(t, s); for (let j = 0; j < k; j++) { const a = ((j + 0.5) / k) * Math.PI * 2 + turn, c = Math.cos(a) * r, q = Math.sin(a) * r; pos.push(p[0] + s[0] * c + u[0] * q, p[1] + s[1] * c + u[1] * q, p[2] + s[2] * c + u[2] * q); } };
    const share = (i: number) => keep[i] / (closed ? path.length : last);
    at.forEach((p, i) => ring(p, ahead[i], carried[i], radius(share(i)), slip * share(i)));
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k), c = ((i + 1) % n) * k + j, d = ((i + 1) % n) * k + ((j + 1) % k); idx.push(a, b, c, c, b, d); }
    if (!closed) for (const [i, s] of [[0, -1], [n - 1, 1]] as const) {
      const r = radius(share(i)), p = at[i].map((v, q) => v + ahead[i][q] * s * r * 0.75) as V3, c = pos.length / 3;
      pos.push(...p);
      for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); idx.push(...(s < 0 ? [b, a, c] : [a, b, c])); }
    }
    return { pos, idx };
  };
  const whole = closed ? [...path, path[0]] : path;
  return { skin, f: chain(whole, radius), b: grow(join(whole.map((p) => [...p, ...p] as Box)), Math.max(...[0, 0.25, 0.5, 0.75, 1].map(radius))) };
}

/** A sheet of one point for each u and v in 0..1, seen from the side where v runs anticlockwise of u. `cells` is how many of each near and far. */
export function sheet(point: (u: number, v: number) => V3, near: V2, few: V2 = near): Shape {
  const skin = (far: boolean): Skin => {
    const [a, b] = far ? few : near, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) pos.push(...point(i / a, j / b));
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = i * (b + 1) + j, q = p + b + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    return { pos, idx };
  };
  return { skin, f: () => Infinity, b: bounds(skin(false).pos) };
}

/** What shapes that flow together are made of: any shape's distance will do, and only the whole is given a skin. */
type Solid = Pick<Shape, "f" | "b">;
export const blend = (k: number, ...s: Solid[]): Solid => ({ f: (x, y, z) => s.reduce((d, q) => soften(d, q.f(x, y, z), k), 1e3), b: grow(join(s.map((q) => q.b)), k * 0.2) });
export const carve = (k: number, a: Solid, ...s: Solid[]): Solid => ({ f: (x, y, z) => s.reduce((d, q) => -soften(-d, q.f(x, y, z), k), a.f(x, y, z)), b: a.b });
export const both = (a: Solid, b: Solid): Solid => ({ f: (x, y, z) => Math.max(a.f(x, y, z), b.f(x, y, z)), b: a.b.map((v, i) => (i < 3 ? Math.max : Math.min)(v, b.b[i])) as Box });
/** The one way that sculpts: the solid is meshed finely, then taken down to a number of triangles near and far. `cells` lie along its longest side. */
export const melt = (s: Solid, triangles: V2, cells = 30): Shape => ({ ...s, skin: (far) => melted(s.f, s.b, triangles[far ? 1 : 0], cells) });

// ------------------------------------------------------------------------------------------------------------------
// Moving and turning.

function moved(s: Shape, go: (p: V3) => V3, back: (p: V3) => V3): Shape {
  const b = s.b, c = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => go([b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]]));
  return {
    b: join(c.map((p) => [...p, ...p] as Box)), f: (x, y, z) => s.f(...back([x, y, z])),
    skin: (far) => { const k = s.skin(far), pos: number[] = []; for (let i = 0; i < k.pos.length; i += 3) pos.push(...go([k.pos[i], k.pos[i + 1], k.pos[i + 2]])); return { pos, idx: k.idx }; },
  };
}
export const at = (s: Shape, x: number, y: number, z: number): Shape => moved(s, (p) => [p[0] + x, p[1] + y, p[2] + z], (p) => [p[0] - x, p[1] - y, p[2] - z]);
/** Turns about an axis (0 x, 1 y, 2 z), anticlockwise as seen from its far end. */
function turn(s: Shape, axis: number, a: number): Shape {
  const i = (axis + 1) % 3, j = (axis + 2) % 3, go = (c: number, q: number) => (p: V3): V3 => { const o = [...p] as V3; o[i] = p[i] * c - p[j] * q; o[j] = p[i] * q + p[j] * c; return o; };
  return moved(s, go(Math.cos(a), Math.sin(a)), go(Math.cos(a), -Math.sin(a)));
}
export const turnX = (s: Shape, a: number): Shape => turn(s, 0, a);
export const turnY = (s: Shape, a: number): Shape => turn(s, 1, a);
export const turnZ = (s: Shape, a: number): Shape => turn(s, 2, a);
/** Turns a loft's axis from y to z, so that an outline drawn in x and y faces the viewer. */
export function facing(s: Shape): Shape {
  const m = moved(s, ([x, y, z]) => [x, z, y], ([x, y, z]) => [x, z, y]);
  return { ...m, skin: (far) => { const k = m.skin(far); return { pos: k.pos, idx: k.idx.map((_, i) => k.idx[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]) }; } };   // (the swap mirrors the shape, so its triangles are turned over)
}
/** A shape that casts no crease and buries nothing. */
export const dry = (s: Shape): Shape => ({ ...s, f: () => Infinity });

// ------------------------------------------------------------------------------------------------------------------
// Shapes by name.

/**
 * A rounded block standing on y0, w by h by d, r its corners in plan and `edge` those of its top and bottom. `rows` adds rings at heights
 * where lumps or a crease need them, near only.
 */
export function slab(w: number, h: number, d: number, r: number, o: { edge?: number; rows?: number[]; cuts?: V2; bend?: V2; bottom?: false } = {}): Shape {
  const { edge = Math.min(r, h * 0.45), rows = [], bottom } = o, e = edge * 0.3;
  const low: V2[] = bottom === false ? [[0, 0]] : [[edge, 0], [0, edge]];
  return loft(rect(w, d, r, o), [...low, ...rows.map((y): V2 => [0, y]), [0, h - edge], [e, h - e], [edge, h]], { far: [...low, [0, h - edge * 0.6], [edge * 0.6, h]], bottom });
}
/** The same about its own middle, for small parts. */
export const block = (x: number, y: number, z: number, w: number, h: number, d: number, r = 0.05): Shape =>
  at(loft(rect(w, d, r, { bend: [Math.min(w, h, d) < 0.15 ? 0 : 1, 0] }), [[r * 0.8, -h / 2], [0, -h / 2 + r * 0.8], [0, h / 2 - r * 0.8], [r * 0.8, h / 2]], { far: [[0, -h / 2], [0, h / 2]] }), x, y, z);
/** A profile turned round the upright axis: rows of [radius, y] from the bottom up. */
export function lathe(rows: V2[], o: Lofted & { n?: V2 } = {}): Shape {
  const R = Math.max(...rows.map((r) => r[0])), inset = (p: V2[]) => p.map(([r, y]): V2 => [R - r, y]);
  return loft(o.n ? circle(R, ...o.n) : circle(R), inset(rows), { ...o, far: o.far && inset(o.far) });
}
/** A flat round, h thick, about its own middle. */
export const puck = (R: number, h: number, r = 0.05, n?: V2): Shape =>
  lathe([[R - r, -h / 2], [R, -h / 2 + r], [R, h / 2 - r], [R - r, h / 2]], { n, far: [[R, -h / 2], [R, h / 2 - r], [R - r, h / 2]] });
/** An egg about its own middle. */
export function ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, n?: V2): Shape {
  const R = Math.max(rx, rz), k = n?.[0] ?? (R < 0.05 ? 5 : R < 0.3 ? 8 : 12), few = n?.[1] ?? Math.max(4, k >> 1), lat = (m: number): V2[] => Array.from({ length: m }, (_, i): V2 => { const t = ((i + 1) / (m + 1) - 0.5) * Math.PI; return [Math.cos(t), Math.sin(t)]; });
  const one = lathe(lat(Math.max(2, (k >> 1) - 1)), { n: [k, few], far: lat(few > 5 ? 3 : 2), bottom: -1, top: 1 });
  const s = moved(one, (p) => [x + p[0] * rx, y + p[1] * ry, z + p[2] * rz], (p) => [(p[0] - x) / rx, (p[1] - y) / ry, (p[2] - z) / rz]);
  const f: Field = (X, Y, Z) => { const a = (X - x) / rx, b = (Y - y) / ry, c = (Z - z) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
  return { ...s, f, b: [x - rx, y - ry, z - rz, x + rx, y + ry, z + rz] };
}
/** A closed coil round a wall w by d at height y, sunk a third into it: a cornice or a string course. `r` rounds its corners as the wall's. */
export function hoop(w: number, d: number, y: number, thick: number, r = 0.24, o: { cuts?: V2; sides?: V2 } = {}): Shape {
  const path = rect(w - thick * 0.7, d - thick * 0.7, r, { bend: [2, 1], cuts: o.cuts ?? [2, 1] }), up = (far: boolean) => path.ring(0, far).map(([x, z]): V3 => [x, y, z]);
  const near = tube(up(false), thick, thick, { closed: true, sides: o.sides ?? [5, 3] }), few = tube(up(true), thick, thick, { closed: true, sides: o.sides ?? [5, 3], every: 1 });
  return { ...near, skin: (far) => (far ? few : near).skin(far) };
}
/** Fills a few points in to a soft curve, so a coil through them bends without corners. */
export function smooth(p: V3[], n = 3): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)) as V3); }
  }
  return [...out, p[p.length - 1]];
}
