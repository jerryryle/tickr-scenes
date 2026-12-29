// What Overpost's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md). The bigger
// pieces, and the guide to all of it, are in src_world/designs/scifi/scifi.ts.
//
// A **ring** is a footprint: its corners [x, z], anticlockwise seen from above, so its walls face outward. Rings are convex.
import type { Batch } from "../geom.ts";
import { scifiSignUV } from "../city-scifi/scifi-signs.ts";
import { PO, PO_ICON, poTile } from "../city-scifi/scifi-tiles.ts";

export type PoRing = readonly (readonly [number, number])[];
export type PoP3 = [number, number, number];
// A w by d rectangle round (x, z), its corners cut off by `cut` (0: square).
export function poRect(w: number, d: number, cut = 0, x = 0, z = 0): PoRing {
  const a = w / 2, b = d / 2, c = cut;
  if (!c) return [[x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b]];
  return [[x - a + c, z + b], [x + a - c, z + b], [x + a, z + b - c], [x + a, z - b + c], [x + a - c, z - b], [x - a + c, z - b], [x - a, z - b + c], [x - a, z + b - c]];
}
// The same with its corners rounded to `r` in two flats each (12 sides).
export function poRound(w: number, d: number, r: number, x = 0, z = 0): PoRing {
  const a = w / 2 - r, b = d / 2 - r, out: [number, number][] = [];
  for (const [i, j, t] of [[-1, 1, 1], [1, 1, 0], [1, -1, -1], [-1, -1, -2]]) for (const k of [2, 1, 0]) { const g = (t + k / 2) * Math.PI / 2; out.push([x + i * a + Math.cos(g) * r, z + j * b + Math.sin(g) * r]); }
  return out;
}
// n equal sides round (x, z), r out to its corners. (With n 8 and turn 0 its flats face the four streets.)
export function poGon(n: number, r: number, x = 0, z = 0, turn = 0, rz = r): PoRing {
  return Array.from({ length: n }, (_, i) => { const g = turn + Math.PI / 2 + Math.PI / n - (i / n) * 2 * Math.PI; return [x + Math.cos(g) * r, z + Math.sin(g) * rz] as const; });
}
export const poMove = (R: PoRing, dx: number, dz: number): PoRing => R.map(([x, z]) => [x + dx, z + dz] as const);
const poMid = (R: PoRing): [number, number] => { let x = 0, z = 0; for (const p of R) { x += p[0]; z += p[1]; } return [x / R.length, z / R.length]; };
// Scaled, and turned by `turn` radians, about its middle.
export function poScale(R: PoRing, k: number, turn = 0, kz = k): PoRing {
  const [mx, mz] = poMid(R), c = Math.cos(turn), s = Math.sin(turn);
  return R.map(([x, z]) => { const u = (x - mx) * k, v = (z - mz) * kz; return [mx + u * c + v * s, mz - u * s + v * c] as const; });
}
// Every side moved out by e (in, less than 0).
export function poGrow(R: PoRing, e: number): PoRing {
  const n = R.length, N = R.map((p, i) => { const q = R[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
  return R.map((p, i) => { const a = N[(i + n - 1) % n], b = N[i], k = e / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k] as const; });
}
// The middle of side i of a ring, and the way it faces as a yaw for poAt, and its length: [x, z, yaw, length].
export function poSide(R: PoRing, i: number): [number, number, number, number] {
  const p = R[i % R.length], q = R[(i + 1) % R.length], dx = q[0] - p[0], dz = q[1] - p[1];
  return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), Math.hypot(dx, dz)];
}

// Walls from ring `lo` at y0 to ring `hi` at y1 (as many corners; the same ring for upright walls). `tile` is poTile(pattern, trim).
// Windows come one to a bay of about `bay` m and a floor of about `floor` m, always whole. `only` lists the sides to draw.
export const PO_BAY = 2.8, PO_FLOOR = 3.6;
export function poWalls(s: Batch, lo: PoRing, hi: PoRing, y0: number, y1: number, c: number, tile: number = PO.GLAZE, bay = PO_BAY, floor = PO_FLOOR, only: readonly number[] | null = null) {
  const n = lo.length, V = Math.max(1, Math.round((y1 - y0) / floor)), v0 = Math.floor(Math.abs(y0) * 0.37);
  for (let i = 0; i < n; i++) {
    if (only && !only.includes(i)) continue;
    const j = (i + 1) % n, A = lo[i], B = lo[j], C = hi[j], D = hi[i], w = Math.max(Math.hypot(A[0] - B[0], A[1] - B[1]), Math.hypot(C[0] - D[0], C[1] - D[1]));
    if (w < 0.02) continue;
    const U = Math.max(1, Math.round(w / bay)), u0 = i * 7 + Math.floor(Math.abs(A[0] + A[1]) * 1.3);
    s.poly([[A[0], y0, A[1]], [B[0], y0, B[1]], [C[0], y1, C[1]], [D[0], y1, D[1]]], [[u0, v0], [u0 + U, v0], [u0 + U, v0 + V], [u0, v0 + V]], c, tile);
  }
}
// A flat lid on a ring, or with `down` the underside of one. `tile` lies 2.8 m to a bay.
export function poLid(s: Batch, R: PoRing, y: number, c: number, down = false, tile = -1) {
  const P = down ? [...R].reverse() : R;
  s.poly(P.map(([x, z]) => [x, y, z]), tile < 0 ? null : P.map(([x, z]) => [x / PO_BAY, -z / PO_BAY]), c, tile);
}
// Walls with a lid.
export function poBlock(s: Batch, lo: PoRing, hi: PoRing, y0: number, y1: number, c: number, tile: number, roof: number, bay = PO_BAY, floor = PO_FLOOR) {
  poWalls(s, lo, hi, y0, y1, c, tile, bay, floor); poLid(s, hi, y1, roof);
}
// A ledge round a ring, `out` m proud of it and h high, its foot at y: top, face and a dark underside. 6 triangles a side.
export function poLedge(s: Batch, R: PoRing, y: number, out: number, h: number, c: number, tile = -1) {
  const O = poGrow(R, out), n = R.length, dark = poDark(c, 0.5);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = O[i], b = O[j], p = R[i], q = R[j], w = Math.hypot(a[0] - b[0], a[1] - b[1]), U = Math.max(1, Math.round(w / (tile < 0 ? 9 : h * 2)));
    if (w < 0.02) continue;
    s.poly([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], [[0, 0], [U, 0], [U, 1], [0, 1]], c, tile);
    s.poly([[a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]]], null, c);
    poFine(s, () => s.poly([[p[0], y, p[1]], [q[0], y, q[1]], [b[0], y, b[1]], [a[0], y, a[1]]], null, dark));
  }
}
// A band painted round a ring, 4 cm proud: ZIGZAG, AIRMAIL, STRIPE and the like. 2 triangles a side.
export function poBand(s: Batch, R: PoRing, y: number, h: number, c: number, tile: number) { poWalls(s, poGrow(R, 0.04), poGrow(R, 0.04), y, y + h, c, tile, h * 1.0, h); }
export const poDark = (c: number, k: number) => (Math.round((c >> 16 & 255) * k) << 16) | (Math.round((c >> 8 & 255) * k) << 8) | Math.round((c & 255) * k);
export const poMix = (a: number, b: number, t: number) => { const f = (q: number) => Math.round((a >> q & 255) + ((b >> q & 255) - (a >> q & 255)) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };

// Draws `f` in a frame of its own at (x, y, z) that faces `yaw` (0: +z, the front; a quarter turn: +x): in it x runs to the right as you
// look at the wall, y up, and z out of it.
export function poAt(s: Batch, x: number, y: number, z: number, yaw: number, f: () => void) { const n0 = s.mark(); f(); s.liftFrom(n0, y); s.transformFrom(n0, { ox: x, oz: z, rot: yaw }); }
// The same in the middle of side i of a ring, `along` m to the right of it.
export function poOn(s: Batch, R: PoRing, i: number, y: number, along: number, f: (len: number) => void) {
  const [x, z, yaw, len] = poSide(R, i);
  poAt(s, x + Math.cos(yaw) * along, y, z - Math.sin(yaw) * along, yaw, () => f(len));
}
// What follows tagged with a light: "lamp" after dark, "own" its own colour after dark, "always" its own colour by day too.
export function poLit(s: Batch, how: "lamp" | "dim" | "own" | "always", f: () => void) { s.aux.set(0, 0, how === "lamp" ? -2 : how === "dim" ? -5 : how === "own" ? -6 : -7); f(); s.aux.set(0, 0, -1); }
// Draws pieces that are left out when their block is far off (scifi-walls.ts PW_FINE).
export function poFine(s: Batch, f: () => void) { const m = s.mark(); f(); s.fineFrom(m); }

// ---- flat pieces on a wall, in poAt's frame ----
// A panel w by h, its foot at y, `o` m off the wall. A picture tile covers it once (`u`, `v`: so many times).
export function poPanel(s: Batch, x: number, y: number, w: number, h: number, c: number, tile = -1, o = 0.05, u = 2, v = 2) { const a = w / 2; s.poly([[x - a, y, o], [x + a, y, o], [x + a, y + h, o], [x - a, y + h, o]], [[0, 0], [u, 0], [u, v], [0, v]], c, tile); }
// A disc of radius r round (x, y), with a picture tile across it.
export function poDisc(s: Batch, x: number, y: number, r: number, c: number, tile = -1, o = 0.05, seg = 12) {
  const P: number[][] = [], U: number[][] = []; for (let i = 0; i < seg; i++) { const a = (i + 0.5) / seg * 2 * Math.PI, p = Math.cos(a), q = Math.sin(a); P.push([x + p * r, y + q * r, o]); U.push([1 + p * 0.98, 1 + q * 0.98]); }
  s.poly(P, U, c, tile);
}
// One of the shop signs' pictures (PO_ICON), w across, cream on colour c.
export function poIcon(s: Batch, name: keyof typeof PO_ICON, x: number, y: number, w: number, c: number, trim = 0, o = 0.05) {
  const i = PO_ICON[name], u = i & 1, v = i >> 1 & 1, a = w / 2;
  s.poly([[x - a, y, o], [x + a, y, o], [x + a, y + w, o], [x - a, y + w, o]], [[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]], c, poTile(PO.ICONS + (i >> 2), trim));
}
// A painted shop or street sign (scifi-signs.ts SCIFI_SIGNS by name), w wide and 3/8 of that high, its foot at y. It is lit after dark. Put a board or
// a frame of its own behind it.
export function poSignBoard(s: Batch, x: number, y: number, w: number, name: string, o = 0.05, wall = 0xffffff, tag = -8) {
  const { u0, v0, u1, v1 } = scifiSignUV(name), a = w / 2, h = w * 3 / 8;
  s.poly([[x - a, y, o], [x + a, y, o], [x + a, y + h, o], [x - a, y + h, o]], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], wall, tag);
}
// The same sign as it is left on an old wall in the colour `wall`: worn paint, with the bricks showing through, and no light of its own.
export const poOldSign = (s: Batch, x: number, y: number, w: number, name: string, wall: number) => poSignBoard(s, x, y, w, name, 0.05, wall, -9);
// A frame round an opening w by h whose foot is at y, `t` m wide and `deep` m proud. `sill` false leaves its foot out.
export function poFrame(s: Batch, x: number, y: number, w: number, h: number, t: number, deep: number, c: number, sill = true) {
  for (const k of [-1, 1]) s.boxOpen(5, x + k * (w + t) / 2, y + h / 2, deep / 2, t, h, deep, c);
  s.boxOpen(5, x, y + h + t / 2, deep / 2, w + 2 * t, t, deep, c);
  if (sill) s.boxOpen(5, x, y - t / 2, deep / 2, w + 2 * t, t, deep, c);
}
// A pipe through `pts`, r in radius, with a collar in `band` at every bend and end (0: none). It is 6-sided.
export function poPipe(s: Batch, pts: readonly PoP3[], r: number, c: number, band = 0, seg = 6) {
  s.skin(pts, () => r, () => c, seg);
  if (!band) return;
  poFine(s, () => { for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], h = r * 0.55;
    s.skin([-1.01, -1, 1, 1.01].map((k) => [p[0] + t[0] * h * k, p[1] + t[1] * h * k, p[2] + t[2] * h * k]), (j) => (j === 0 || j === 3 ? r * 0.9 : r * 1.38), () => band, seg);
  } });
}
// A straight beam from a to b, `w` m thick, square.
export function poBeam(s: Batch, a: PoP3, b: PoP3, w: number, c: number) { s.skin([a, b], () => w * 0.707, () => c, 4); }
// A flat shape on a wall round (x, y) whose outline `pts` ([across, up] from there) may go in and out, such as a stamp's or a star's.
export function poStar(s: Batch, x: number, y: number, pts: readonly (readonly [number, number])[], c: number, o = 0.06) {
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; s.poly([[x, y, o], [x + p[0], y + p[1], o], [x + q[0], y + q[1], o]], null, c); }
}
// A wall w by h and `deep` m thick, its middle at (0, 0) and its foot at y 0, with a round hole of radius r whose middle is `up` m high.
// It is a slab to put into a tower that one can see through, drawn front and back, with its hole's lining and its ends.
export function poHoleWall(s: Batch, w: number, h: number, deep: number, r: number, up: number, c: number, lining: number, tile: number = PO.GLAZE) {
  const N = 16, a = w / 2, z = deep / 2, rim: number[][] = [], hole: number[][] = [], uv = (p: number[]) => [p[0] / PO_BAY + 50, p[1] / PO_FLOOR];
  for (let i = 0; i < N; i++) {
    const g = (i + 0.5) / N * Math.PI * 2, p = Math.cos(g), q = Math.sin(g), k = Math.min(p > 0 ? a / p : -a / p, q > 0 ? (h - up) / q : -up / q);
    rim.push([p * k, up + q * k]); hole.push([p * r, up + q * r]);
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, A = rim[i], B = rim[j], C = hole[j], D = hole[i], P = [A, B, C, D];
    // (Where the rim turns a corner of the wall between two of its points, the corner itself goes in.)
    if (Math.abs(A[0] - B[0]) > 0.01 && Math.abs(A[1] - B[1]) > 0.01) P.splice(1, 0, [Math.sign(A[0] + B[0]) * a, A[1] + B[1] > 2 * up ? h : 0]);
    s.poly(P.map((p) => [p[0], p[1], z]), P.map(uv), c, tile);
    const Q = [...P].reverse(); s.poly(Q.map((p) => [p[0], p[1], -z]), Q.map(uv), c, tile);
    s.poly([[D[0], D[1], z], [C[0], C[1], z], [C[0], C[1], -z], [D[0], D[1], -z]], null, lining);
  }
  for (const k of [-1, 1]) { const f = (y: number, q: number) => [k * a, y, q * k * z]; s.poly([f(0, 1), f(0, -1), f(h, -1), f(h, 1)], [[0, 0], [Math.max(1, Math.round(deep / PO_BAY)), 0], [Math.max(1, Math.round(deep / PO_BAY)), Math.round(h / PO_FLOOR)], [0, Math.round(h / PO_FLOOR)]], c, tile); }
}

// Finds the great plain walls written since mark n0: upright, glazed or blank, with a stretch of at least 8 m by 4.6 m that nothing stands before.
// It has `f` draw on the widest few of them, in a frame at the foot of the stretch's middle, given the stretch's width and height, the wall's colour
// and which one it is. The stretch's height is reckoned up to 14 m.
const BARE_W = 8, BARE_H = 4.6, BARE_MOST = 3;
export function poBareWalls(s: Batch, n0: number, f: (w: number, h: number, c: number, i: number) => void) {
  const { pos: P, nrm: N, auxArr: A, col: K } = s as unknown as Record<"pos" | "nrm" | "auxArr" | "col", Float32Array>, n1 = s.mark(), found: { x: number; y: number; z: number; yaw: number; w: number; h: number; c: number }[] = [];
  for (let v = n0; v + 5 < n1; v += 3) {
    const o = v * 3, t = A[o + 2] % 64; if (A[o + 2] < 0 || (t !== PO.GLAZE && t !== PO.BLANK) || Math.abs(N[o + 1]) > 0.03) continue;
    // (A wall is two triangles, corners a b c and a c d, from its foot's left end.)
    const ax = P[o], y0 = P[o + 1], az = P[o + 2], dx = P[o + 3] - ax, dz = P[o + 5] - az, w = Math.hypot(dx, dz), h = P[o + 7] - y0;
    if (w < BARE_W || h < BARE_H || P[o + 9] !== ax || P[o + 11] !== az || P[o + 10] !== y0 || Math.abs(P[o + 4] - y0) > 0.01) continue;
    const ux = dx / w, uz = dz / w, nx = N[o], nz = N[o + 2], top = y0 + Math.min(h, 14), busy = new Uint8Array(Math.ceil(w));
    for (let q = n0; q + 2 < n1; q += 3) {
      let u0 = Infinity, u1 = -Infinity, lo = Infinity, hi = -Infinity, near = Infinity, far = -Infinity;
      for (let k = q * 3; k < q * 3 + 9; k += 3) { const x = P[k] - ax, z = P[k + 2] - az, u = x * ux + z * uz, e = x * nx + z * nz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); lo = Math.min(lo, P[k + 1]); hi = Math.max(hi, P[k + 1]); near = Math.min(near, e); far = Math.max(far, e); }
      if (far < 0.02 || near > 4 || hi < y0 + 0.8 || lo > top - 0.8) continue;
      for (let i = Math.max(0, Math.floor(u0)); i < Math.min(busy.length, u1); i++) busy[i] = 1;
    }
    let from = 0, best = 0, at = 0;
    for (let i = 0; i <= busy.length; i++) if (i === busy.length || busy[i]) { const len = Math.min(w, i) - from; if (len > best) { best = len; at = from; } from = i + 1; }
    if (best < BARE_W) continue;
    const g = (k: number) => Math.round(255 * Math.min(1, K[o + k]) ** (1 / 2.2)), m = at + best / 2;
    found.push({ x: ax + ux * m, y: y0, z: az + uz * m, yaw: Math.atan2(nx, nz), w: best, h: top - y0, c: g(0) << 16 | g(1) << 8 | g(2) });
  }
  found.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, BARE_MOST).forEach((b, i) => poAt(s, b.x, b.y, b.z, b.yaw, () => f(b.w, b.h, b.c, i)));
}
