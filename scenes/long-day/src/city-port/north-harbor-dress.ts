// North Harbor's own drawing (docs/long-day-cities.md, "North Harbor"): its signal flags, containers, lit signs,
// docks, yard gantries, great cranes and ship. Every top-level name starts with "nor", "NOR" or "Nor",
// since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { DOOR_SPOTS, FACE_OF, frontRect, standBox, treeRoom } from "../citykit.ts";
import type { CityMover, MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { shade } from "../colour.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, NEON_FONT, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays, wideDoor } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { GARAGE_H } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";

const NOR_RED = 0xd8402a, NOR_BLUE = 0x1f6fc0, NOR_YELLOW = 0xf6bc28, NOR_GREEN = 0x2a9a62, NOR_WHITE = 0xf4f6f4, NOR_ORANGE = 0xee7a2c, NOR_INK = 0x1c2430, NOR_SAFE = 0xf0b41c;
const NOR_BOX = [NOR_RED, NOR_BLUE, NOR_YELLOW, NOR_GREEN, NOR_WHITE, NOR_ORANGE];
const NOR_OWN = -6, NOR_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint: u runs along it from its left as the street sees it, o out from it.
type NorPt = [number, number, number];
type NorRow = Record<string, number>;   // (a recipe whose fields are all numbers)
type NorLot = { rect: number[]; top: number; f: number[]; d?: number[]; b?: number[]; v: number; box?: number };
type NorFace = (u: number, y: number, o: number) => NorPt;   // a flat place to paint on, o out of it
function norWall(r: Rect, side: number) {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len };
}
const norOn = (w: NorWall): NorFace => (u, y, o) => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
const norSide = (r: Rect, i: number) => norOn(norWall(r, i));
function norQuad(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = NOR_OWN) {
  s.quad(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), c, tile);
}
// Four corners on a face, each [u, y], anticlockwise as the viewer sees them.
function norPoly(s: Batch, P: NorFace, q: number[][], o: number, c: number, tile = NOR_OWN) {
  const [a, b, d, e] = q.map(([u, y]) => P(u, y, o)); s.quad(a, b, d, e, c, tile);
}
// A shelf on a wall: its front, its top, its underside and its ends.
function norShelf(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1, under = c, underTile = -1) {
  norQuad(s, P, u0, u1, y0, y1, o, c, tile);
  s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, 0), P(u0, y1, 0), c, -1); const n0 = s.mark(); s.quad(P(u0, y0, 0), P(u1, y0, 0), P(u1, y0, o), P(u0, y0, o), under, underTile);
  s.quad(P(u0, y0, 0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, 0), c, -1); s.quad(P(u1, y0, o), P(u1, y0, 0), P(u1, y1, 0), P(u1, y1, o), c, -1); s.fineFrom(n0);
}

// ---- signal flags, letters and signs ------------------------------------------------------------
// The international code flags by letter: the colour of a unit square, then the rectangles
// [u0, v0, u1, v1, colour] laid on it and over one another.
const NOR_FLAGS = (() => {
  const R = NOR_RED, B = NOR_BLUE, Y = NOR_YELLOW, W = NOR_WHITE, K = NOR_INK, t = 1 / 3, cross = (a: number, b: number) => [a, [0.38, 0, 0.62, 1, b], [0, 0.38, 1, 0.62, b]];
  return {
    N: [W, ...[1, 3, 4, 6, 9, 11, 12, 14].map((q) => { const u = q % 4 / 4, i = q >> 2; return [u, i / 4, u + 0.25, (i + 1) / 4, B]; })],
    H: [W, [0.5, 0, 1, 1, R]],
    C: [B, [0, 0.2, 1, 0.8, W], [0, 0.4, 1, 0.6, R]],
    U: [W, [0, 0.5, 0.5, 1, R], [0.5, 0, 1, 0.5, R]],
    K: [B, [0, 0, 0.5, 1, Y]],
    L: [Y, [0.5, 0.5, 1, 1, K], [0, 0, 0.5, 0.5, K]],
    P: [B, [t, t, 2 * t, 2 * t, W]],
    W: [B, [0.2, 0.2, 0.8, 0.8, W], [0.38, 0.38, 0.62, 0.62, R]],
    X: cross(W, B),
    R: cross(R, Y),
    D: [Y, [0, 0.26, 1, 0.74, B]],
    T: [R, [t, 0, 1, 1, W], [2 * t, 0, 1, 1, B]],
  } as unknown as Record<string, [number, ...number[][]]>;
})();
type NorWall = ReturnType<typeof norWall>;
const NOR_CODES = "HUKCRWLXDPTN";
function norFlag(s: Batch, P: NorFace, u: number, y: number, z: number, o: number, code: string) {
  const [c, ...L] = NOR_FLAGS[code]; norQuad(s, P, u - z / 2, u + z / 2, y, y + z, o, c); const n0 = s.mark();
  L.forEach(([a, b, c, d, col], i) => norQuad(s, P, u + (a - 0.5) * z, u + (c - 0.5) * z, y + b * z, y + d * z, o + Math.min(i + 1, 2) * 0.02, col)); s.fineFrom(n0);
}
// The same seen from both sides, flying from (x, y, z) along (dx, dz).
function norFlagBoth(s: Batch, x: number, y: number, z: number, dx: number, dz: number, size: number, code: string) {
  for (const k of [1, -1]) norFlag(s, (u, yy, o) => [x + dx * k * u - dz * k * (o + 0.02), yy, z + dz * k * u + dx * k * (o + 0.02)], 0, y, size, 0, code);
}
// The neon signs' letters, and what they lack as strokes through points two figures each. A character with no strokes
// here throws.
const NOR_FONT: Record<string, number[][]> = { ...NEON_FONT, " ": [] };
for (const [c, w] of Object.entries({ 0: "0004242000", 1: "1014", 2: "042422020020", 3: "04242000 0222", 4: "040222 2420", 5: "240402222000", 6: "240400202202", 7: "042410", 8: "0004242000 0222", 9: "002024040222", X: "0024 0420" }))
  NOR_FONT[c] = w.split(" ").flatMap((p) => [...p.slice(3)].flatMap((_, i) => i % 2 ? [] : [[...p.slice(i, i + 4)].map(Number)]));
// Letters and figures as flat strokes, `h` tall, their middle at u.
const norWide = (word: string, h: number) => (word.length * 2.9 - 0.9) * h / 4;
function norWord(s: Batch, P: NorFace, u: number, y: number, h: number, o: number, word: string, c: number, tile = NOR_OWN, fat = 0.36) {
  const k = h / 4, n0 = s.mark(); let x = u - norWide(word, h) / 2;
  for (const ch of word) {
    NOR_FONT[ch].forEach(([a, b, p, q]) => {
      const l = Math.hypot(p - a, q - b), ex = (p - a) / l * fat, ey = (q - b) / l * fat, at = (m: number, n: number) => [x + m * k, y + n * k];
      norPoly(s, P, [at(a - ex + ey, b - ey - ex), at(p + ex + ey, q + ey - ex), at(p + ex - ey, q + ey + ex), at(a - ex - ey, b - ey + ex)], o, c, tile);
    });
    x += 2.9 * k;
  }
  if (h < 1.2) s.fineFrom(n0);
}
// A ring of `n` pieces from angle a0 to a1, in `cols` by turns.
function norRing(s: Batch, P: NorFace, u: number, y: number, r0: number, r1: number, o: number, cols: number[], a0: number, a1: number, n: number) {
  const at = (i: number, r: number, a = a0 + (a1 - a0) * i / n) => [u + Math.cos(a) * r, y + Math.sin(a) * r];
  for (let i = 0; i < n; i++) norPoly(s, P, [at(i, r0), at(i, r1), at(i + 1, r1), at(i + 1, r0)], o, cols[i % cols.length]);
}
// A sign at eye level, `h` tall and at most 1.6 h wide, its middle at u and its foot at y. It shines after
// dark. `k` picks one of ten in turn, so that the signs along a wall differ, and `v` its colours and words.
function norSign(s: Batch, P: NorFace, u: number, y: number, h: number, k: number, v: number, o: number) {
  const n0 = s.mark(), K = k % 10, c = NOR_BOX[(k + v) % 6], W = h * 0.8, e = o + 0.02, board = (b: number, rim = NOR_WHITE) => { norQuad(s, P, u - W, u + W, y, y + h, o, rim); norQuad(s, P, u - W + h * 0.05, u + W - h * 0.05, y + h * 0.05, y + h * 0.95, e, b); };
  if ([0, 4, 7].includes(K)) norQuad(s, P, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("port-north-harbor", "lit", (v + (K >> 1)) % 4));
  else if (K === 1) { board(c === NOR_WHITE || c === NOR_YELLOW ? NOR_BLUE : c); norWord(s, P, u, y + h * 0.2, h * 0.6, e + 0.02, String(10 + (v * 7 + k * 3) % 89), NOR_WHITE); }
  else if (K === 2) {   // the doors of a container
    const bar = (q: number, z: number, col: number) => norQuad(s, P, u + W * (q - z), u + W * (q + z), y + h * 0.05, y + h * 0.95, e + 0.02, col), ink = c === NOR_WHITE;
    board(c, shade(c, 0.6)); bar(0, 0.02, shade(c, 0.6)); for (const q of [-0.68, -0.28, 0.28, 0.68]) bar(q, 0.0275, ink ? NOR_INK : NOR_WHITE);
    norQuad(s, P, u + W * 0.14, u + W * 0.82, y + h * 0.52, y + h * 0.8, e + 0.04, ink ? NOR_RED : NOR_WHITE);
  } else if (K % 5 === 3) { const z = h * 0.78, a = (v + k) % 12; for (const q of [0, 1]) norFlag(s, P, u + (q - 0.5) * z * 1.04, y + h * 0.11, z, o, NOR_CODES[(a + q * 5) % 12]); }
  else if (K === 5) {   // a warning board: a hook between stripes
    board(NOR_YELLOW, NOR_INK);
    for (const q of [0, 1]) for (let i = 0; i < 4; i++) { const x = u - W + h * 0.05 + i * h * 0.375, y0 = y + (q ? 0.77 : 0.05) * h; norPoly(s, P, [[x, y0], [x + h * 0.19, y0], [x + h * 0.375, y0 + h * 0.18], [x + h * 0.19, y0 + h * 0.18]], e + 0.02, NOR_INK); }
    norQuad(s, P, u - h * 0.05, u + h * 0.05, y + h * 0.52, y + h * 0.72, e + 0.02, NOR_INK); norRing(s, P, u, y + h * 0.42, h * 0.09, h * 0.18, e + 0.02, [NOR_INK], -Math.PI, Math.PI * 0.5, 6);
  } else if (K === 6) { board(NOR_BLUE); norRing(s, P, u, y + h / 2, h * 0.2, h * 0.4, e + 0.02, [NOR_RED, NOR_WHITE], 0.393, 6.676, 8); }   // a lifebuoy
  else {   // an anchor
    board(v % 2 ? NOR_RED : NOR_INK); const q = NOR_WHITE;
    norQuad(s, P, u - h * 0.045, u + h * 0.045, y + h * 0.16, y + h * 0.7, e + 0.02, q); norQuad(s, P, u - h * 0.2, u + h * 0.2, y + h * 0.58, y + h * 0.66, e + 0.02, q);
    norRing(s, P, u, y + h * 0.78, h * 0.04, h * 0.1, e + 0.02, [q], 0, Math.PI * 2, 6); norRing(s, P, u, y + h * 0.44, h * 0.23, h * 0.33, e + 0.02, [q], -Math.PI * 0.98, -Math.PI * 0.02, 6);
  }
  if (K % 5 !== 3) s.fineFrom(n0 + 12);   // (what lies on a board)
}
// A band of yellow and black blocks along a wall, lit.
function norHazard(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number) {
  norQuad(s, P, u0, u1, y0, y1, o - 0.02, shade(NOR_SAFE, 0.73));   // (its tone from far off)
  const l = u1 - u0, n = Math.max(2, Math.round(l / 1.7)), d = l / n, q = y1 - y0, n0 = s.mark(); norQuad(s, P, u0, u1, y0, y1, o, NOR_SAFE);
  for (let i = 0; i < n; i++) { const x = u0 + i * d; norPoly(s, P, [[x, y0], [x + d * 0.5 - q * 0.3, y0], [x + d * 0.5 + q * 0.3, y1], [x + q * 0.6, y1]], o + 0.02, NOR_INK, -1); }
  s.fineFrom(n0);
}
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function norSpans(u0: number, u1: number, cuts: number[][]): [number, number][] {
  const out: [number, number][] = []; let a = u0;
  for (const [m, h] of [...cuts.filter(([m, h]) => m - h < u1).sort((p, q) => p[0] - q[0]), [u1, 0]]) { if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  return out;
}
const norOf = (L: number[] = [], side: number, n: number) => { const out: number[][] = []; for (let i = 0; i < L.length; i += n) if (L[i] === side) out.push(L.slice(i + 1, i + n)); return out; };
const norClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);

// ---- containers ---------------------------------------------------------------------------------
const NOR_WIDE = 2.44, NOR_HIGH = 2.6;
// A container lying along x (or, with `turn`, along z) about (x, z), its foot at y: ribbed sides with a lit
// number on each, and doors at the ends. `far` leaves out the side to +z, which nothing sees.
function norCrate(s: Batch, x: number, y: number, z: number, len: number, c: number, v: number, turn = false, far = false): Rect {
  const a = len / 2, b = NOR_WIDE / 2, r = turn ? { x0: x - b, x1: x + b, z0: z - a, z1: z + a } : { x0: x - a, x1: x + a, z0: z - b, z1: z + b }, y1 = y + NOR_HIGH, dark = shade(c, 0.78);
  s.quad([r.x0, y1, r.z1], [r.x1, y1, r.z1], [r.x1, y1, r.z0], [r.x0, y1, r.z0], shade(c, 0.92), -1);
  for (let i = 0; i < 4; i++) {
    if (far && i === 0) continue;
    const w = norWall(r, i), P = norOn(w), L = w.len;
    norQuad(s, P, 0, L, y, y1, 0, c, -1); const n0 = s.mark();
    if (L > 3) {
      const n = Math.round(L / 1.5); for (let k = 0; k < n; k++) norQuad(s, P, (k + 0.3) * L / n, (k + 0.65) * L / n, y + 0.22, y1 - 0.22, 0.02, dark, -1); s.fineFrom(n0);
      norQuad(s, P, L / 2 - 1.5, L / 2 + 1.5, y + 0.55, y1 - 0.45, 0.04, c === NOR_WHITE ? NOR_BLUE : NOR_WHITE); norWord(s, P, L / 2, y + 0.8, 1.1, 0.06, `${NOR_CODES[v % 12]}${10 + v * 7 % 89}`, c === NOR_WHITE ? NOR_WHITE : shade(c, 0.75));
    } else { for (const u of [0.45, 0.95, 1.49, 1.99]) norQuad(s, P, u - 0.05, u + 0.05, y + 0.12, y1 - 0.12, 0.02, c === NOR_WHITE ? NOR_INK : NOR_WHITE, -1); norQuad(s, P, 1.15, 1.29, y + 0.08, y1 - 0.08, 0.02, shade(c, 0.5), -1); s.fineFrom(n0); }
  }
  return r;
}

// ---- street fronts ------------------------------------------------------------------------------
// A canopy made of a container's side: ribbed, with a lit yellow sill and a lit underside.
function norCanopy(s: Batch, P: NorFace, spans: [number, number][], y: number, o: number, c: number) {
  for (const [a, b] of spans) {
    norShelf(s, P, a, b, y, y + 0.95, o, c, -1, NOR_WHITE, NOR_WARM);
    norQuad(s, P, a, b, y, y + 0.16, o + 0.02, NOR_SAFE);
    const n = Math.round((b - a) / 1.1), n0 = s.mark(); for (let i = 0; i < n; i++) norQuad(s, P, a + (i + 0.3) * (b - a) / n, a + (i + 0.65) * (b - a) / n, y + 0.26, y + 0.85, o + 0.02, i % 4 === 2 ? NOR_WHITE : shade(c, 0.78), i % 4 === 2 ? NOR_OWN : -1); s.fineFrom(n0);
  }
}
function norFronts(R: NorLot) {
  const { rect: [x0, z0, x1, z1] } = R;
  return R.f.map((f) => { const w = norWall({ x0, z0, x1, z1 }, f); return { P: norOn(w), L: w.len, doors: norOf(R.d, f, 3), posts: norOf(R.b, f, 2), f }; });
}
// A row of flags one over another up a front, as a ship's hoist: `n` of them from y up.
function norHoist(s: Batch, P: NorFace, u: number, y: number, z: number, n: number, v: number, o: number) {
  norQuad(s, P, u - z / 2 - 0.16, u - z / 2 - 0.04, y - 0.2, y + n * (z + 0.16) + 0.2, o, NOR_WHITE, -1);
  for (let i = 0; i < n; i++) norFlag(s, P, u, y + i * (z + 0.16), z, o, NOR_CODES[(v + i * 5) % 12]);
}
function norShop(R: NorLot, s: Batch) {
  const { v, top, f: F } = R, c = NOR_BOX[v % 6];
  for (const { P, L, doors, posts, f } of norFronts(R)) {
    const n = Math.max(1, Math.round(L / 3.4)), bay = L / n, next = F.includes((f + 1) % 4), prev = F.includes((f + 3) % 4);
    // (The tile's window is its bay's left 0.7.)
    for (let i = 0; i < n; i++) { const u = (i + 0.37) * bay; if (norClear(u, 1.5, doors)) norSign(s, P, u, CURB_H + 0.75, 1.65, v + i + f * 3, v + i, 0.05); }
    norCanopy(s, P, norSpans(prev ? 1.1 : 0.05, next ? L - 1.1 : L - 0.05, posts.map(([u]) => [u, 0.35])), CURB_H + 3.2, 1, c);
    if (top > 7) norHoist(s, P, L * 0.5, CURB_H + 4.5, 1.15, Math.min(5, Math.floor((top - 4.9) / 1.31)), v + f, 0.06);
    else norQuad(s, P, 0.1, L - 0.1, top + 0.2, top + 0.5, 0.02, NOR_BOX[(v + 2) % 6]);
    if (next) {
      // The corner: a box with N and H on it, which the two canopies run into.
      const at = P(L, 0, 0), y = CURB_H + 2.95; s.box(at[0], y + 1.25, at[2], 2.36, 2.5, 2.36, NOR_INK);
      for (const i of [f, (f + 1) % 4]) norFlag(s, norSide({ x0: at[0] - 1.18, x1: at[0] + 1.18, z0: at[2] - 1.18, z1: at[2] + 1.18 }, i), 1.18, y + 0.2, 2.1, 0.03, i === f ? "N" : "H");
    }
  }
}
// A yellow frame and a lit canopy round a front door, clear of its leaf and its swing.
function norDoor(s: Batch, P: NorFace, u: number, half: number, v: number) {
  const q = half + 0.34; for (const k of [-1, 1]) norQuad(s, P, u + k * q - 0.14, u + k * q + 0.14, CURB_H, CURB_H + 2.95, 0.09, NOR_SAFE);
  norShelf(s, P, u - q - 0.21, u + q + 0.21, CURB_H + 2.95, CURB_H + 3.2, 0.95, NOR_BOX[v % 6], NOR_OWN, NOR_WHITE, NOR_WARM);
}
function norHome(R: NorLot, s: Batch) {
  const { v, top, rect: [x0, z0, x1, z1] } = R;
  for (const { P, L, doors, f } of norFronts(R)) {
    for (const [u, h] of doors) norDoor(s, P, u, h, v);
    const n = Math.max(1, Math.round(L / 1.1)); let put = 0;
    for (let i = 0; i < n && put < 2; i++) { const u = (v % 2 ? n - i - 0.5 : i + 0.5) * L / n; if (u > 1.15 && u < L - 1.15 && norClear(u, 1.6, doors) && (put === 0 || Math.abs(u - put) > 2.8)) { norSign(s, P, u, CURB_H + 0.85, 1.6, v + put * 3 + f, v, 0.06); put = u; } }
    if (top > 5) norQuad(s, P, 0.05, L - 0.05, CURB_H + 3.3, CURB_H + 3.55, 0.06, NOR_WHITE);
    // A container across the flat roof, out over the front: its end a lit window with a round frame.
    if (R.box && f === R.f[0]) {
      const c = NOR_BOX[(v + 2) % 6], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, turn = f % 2 === 0, len = (turn ? z1 - z0 : x1 - x0) + 1.6, out = 0.54 * (f < 2 ? 1 : -1), y = top + 0.66;
      const r = norCrate(s, cx + (turn ? 0.05 : out), y, cz + (turn ? out : 0.05), len, c, v, turn), Q = norSide(r, f);
      s.quad([r.x0, y, r.z0], [r.x1, y, r.z0], [r.x1, y, r.z1], [r.x0, y, r.z1], shade(c, 0.6), -1);
      norQuad(s, Q, 0.3, 2.14, y + 0.4, y + 2.2, 0.05, NOR_INK, -1); norQuad(s, Q, 0.42, 2.02, y + 0.52, y + 2.08, 0.07, 0xffe0a0, NOR_WARM);
    }
  }
}
// A block of flats: signs at its foot, balconies made of containers, and a hoist of flags.
function norFlats(R: NorLot, s: Batch) {
  const { v, top } = R;
  for (const { P, L, doors, f } of norFronts(R)) {
    const n = Math.round(L / 3.4), bay = L / n; for (const [u, h] of doors) norDoor(s, P, u, h, v);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * bay; if (norClear(u, 1.65, doors)) norSign(s, P, u, CURB_H + 0.8, 1.8, v + i + f * 3, v + i, 0.06); }
    for (let fl = 1; CURB_H + 3.4 + fl * 3.2 < top + 0.1; fl++) for (let i = 0; i < n; i++) {
      if ((i + fl + v) % 3) continue;
      const u = (i + 0.5) * bay, y = CURB_H + 3.4 + (fl - 1) * 3.2 + 0.1, c = NOR_BOX[(v + i + fl * 2) % 6];
      norShelf(s, P, u - 1.4, u + 1.4, y, y + 1.1, 1.1, c); norQuad(s, P, u - 1.4, u + 1.4, y + 1.0, y + 1.12, 1.12, NOR_WHITE);
      for (const k of [-0.9, -0.3, 0.3, 0.9]) norQuad(s, P, u + k - 0.12, u + k + 0.12, y + 0.15, y + 0.9, 1.12, shade(c, 0.78), -1);
    }
    norHazard(s, P, 0.1, L - 0.1, top - 0.45, top, 0.05);
  }
}
function norTower(R: NorLot, s: Batch) {
  const { v, top } = R;
  for (const { P, L, doors, posts, f } of norFronts(R)) {
    const n = Math.max(2, Math.round(L / 5.2));
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * L / n; if (norClear(u, 2.05, doors)) norSign(s, P, u, CURB_H + 0.7, 2.3, v + i + f * 3, v + i, 0.08); }
    for (const [u, h] of doors) norDoor(s, P, u, h + 0.2, v);
    for (const [a, b] of norSpans(0.1, L - 0.1, [...posts.map(([u]) => [u, 0.3]), ...doors.map(([u]) => [u, 1.4])])) norQuad(s, P, a, b, CURB_H + 3.5, CURB_H + 3.75, 0.1, NOR_SAFE);
    const m = Math.floor((top - 6) / 2.2); if (m > 0) for (const u of [2.2, L - 2.2]) norHoist(s, P, u, 5.6, 2, Math.min(3, m), v + f + (u > 3 ? 3 : 0), 0.08);
    norHazard(s, P, 0.1, L - 0.1, top + 0.02, top + 0.5, 0.05);
  }
}

// ---- docks and works ----------------------------------------------------------------------------
const NOR_NAMES = ["NORTH HARBOR", "BERTH 12", "PIER 40", "GATE 7", "DOCK 9", "NORTH 40"];
// A blank wall: stripes at its foot, signs at eye level, and a name high up where there is room.
function norBlank(s: Batch, w: NorWall, v: number, top: number) {
  const P = norOn(w), L = w.len, n = Math.max(1, Math.round(L / 5));
  norHazard(s, P, 0.1, L - 0.1, CURB_H + 0.04, CURB_H + 0.5, 0.05);
  for (let i = 0; i < n; i++) norSign(s, P, (i + 0.5) * L / n, CURB_H + 0.85, Math.min(2.4, L / n / 1.8), v + i, v * 3 + i, 0.06);
  const word = NOR_NAMES[v % 6], h = Math.min(2.5, top - 5.2, (L - 3) / norWide(word, 1));
  if (h > 1) norWord(s, P, L / 2, 3.9 + (top - 3.9 - h) / 2, h, 0.07, word, v % 2 ? NOR_WHITE : NOR_SAFE);
  norQuad(s, P, 0.1, L - 0.1, top - 0.3, top + 0.05, 0.07, NOR_BOX[v % 6]);
}
// Every wall of `r` but side `front` and any that another of the site's buildings stands against.
function norBack(s: Batch, r: Rect, front: number, v: number, top: number, by: Rect | null) {
  for (const k of [1, 2, 3]) {
    const i = (front + k) % 4, w = norWall(r, i), m = norOn(w)(w.len / 2, 0, 0.5);
    if (!by || m[0] < by.x0 || m[0] > by.x1 || m[2] < by.z0 || m[2] > by.z1) norBlank(s, w, v + k * 4, top);
  }
}
function norDock(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P0 = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = norWall(W, f), P = norOn(w), store = L.deep ? null : frontRect(side, L.a1, 48.5, 2, 39.5);
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  L.bays.forEach((b, i) => {
    if (lr(i) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;
    // (It lies just off the door's face. A used door's is one flat picture, under the dark that dockfx.ts draws 14 cm
    // out as that door rises.)
    const h = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1); norSign(s, P, U(b), P0 + (H - h) / 2, h, used.includes(i) ? 0 : v + i, v + i, 0.115);
  });
  norHazard(s, norSide(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), 0.05, w.len - 0.05, 0.2, 1.0, 0.03);
  // A line of flags over the doors, either side of the name.
  const S = L.deep ? dockSign(L, DC.fac) : null, y1 = P0 + H + 1.15, z = Math.min(1.5, t.top - y1 - 0.3), n = Math.floor((w.len - 1) / (z + 0.35)), step = (w.len - 0.6) / n;
  if (z > 0.8) for (let i = 0; i < n; i++) { const u = 0.3 + (i + 0.5) * step; if (!S || Math.abs(u - U(S.a)) > 5.1 + z / 2) norFlag(s, P, u, y1, z, 0.09, NOR_CODES[(v + i * 5) % 12]); }
  norQuad(s, P, 0.1, w.len - 0.1, t.top - 0.25, t.top + 0.1, 0.07, NOR_BOX[v % 6]);
  norBack(s, W, f, v, t.top, store);
  if (store) {
    const q = norWall(store, f), Q = norOn(q), k = Math.round(q.len / 3.4);
    for (let i = 0; i < k; i++) norSign(s, Q, (i + 0.37) * q.len / k, CURB_H + 0.75, 1.75, v + i + 3, v + i, 0.05);
    norBack(s, store, f, v + 2, Math.min(CURB_H + 7.6, t.top), W);
  }
}
function norWorks(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const v = Math.floor(t.top * 100); for (let i = 0; i < 4; i++) if (i !== R.yardSide) norBlank(s, norWall(t, i), v + i * 3, t.top);
}
// A little building at the kerb: a container's takes a second one on its roof, and a hut's a sign.
function norStand(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as StandLayout, b = standBox(L), r = frontRect(L.side, b.a0, b.a1, b.n0, b.n1), v = Math.floor(L.look * 99), f = FACE_OF[L.side];
  if (L.stand === "container") {
    norCrate(s, (r.x0 + r.x1) / 2, t.high + 0.03, (r.z0 + r.z1) / 2, 6.06, NOR_BOX[(v + 1) % 6], v, r.z1 - r.z0 > r.x1 - r.x0);
    for (const i of [1, 3]) { const w = norWall(r, (f + i) % 4); norSign(s, norOn(w), w.len / 2, CURB_H + 0.8, Math.min(1.7, w.len / 1.75), v + i, v, 0.16); }
  } else {
    const w = norWall(r, f), P = norOn(w), y = t.high - 0.1; norSign(s, P, w.len / 2, y + 0.1, 2.1, v, v, -1.2);
    norQuad(s, (u, yy, o) => P(w.len - u, yy, -o), w.len / 2 - 1.76, w.len / 2 + 1.76, y, y + 2.3, 1.26, NOR_INK, -1);
    // (A lit picture fills the window beside the door.)
    const wide = wideDoor(DC.fac), m = wide ? 27.27 : 26.95; norSign(s, norSide(frontRect(L.side, m - 1, m + 1, b.n0, b.n1), f), 1, CURB_H + 0.95, wide ? 1.05 : 1.15, [0, 4, 7][v % 3], v, 0.09);
  }
}
// On a garage's roof: signs on the stair tower either side of its door, and flags over it.
function norGarage(R: NorRow, s: Batch) {
  const { side, v } = R, w = norWall(frontRect(side, 29.5, 35.5, 40.2, 41.97), FACE_OF[side]), P = norOn(w);
  for (const k of [-1, 1]) {
    norSign(s, P, 3 + k * 1.85, GARAGE_H + 0.5, 1.3, v + k + 1, v + k + 1, 0.05); const [x, , z] = P(3 + k * 1.1, 0, -0.5); norFlagBoth(s, x, GARAGE_H + 3.7, z, w.dx, w.dz, 2, k < 0 ? "N" : "H");
  }
}

// ---- behind the pavements, on the roofs ---------------------------------------------------------
function norRoof(R: NorRow, s: Batch) {
  const { v, y } = R;
  for (let i = 0; i < R.n; i++) norCrate(s, (i % 2) * 0.8, y + 0.02 + i * 2.61, 0, 6.06, NOR_BOX[(v + i * 2) % 6], v + i);
}
function norStack(R: NorRow, s: Batch) {
  const { v, len, n } = R;
  for (let x = 1.2 - len / 2; x < len / 2; x += 2.2) pavementObstacle(x, 0, 1.6);
  for (let i = 0; i < n; i++) norCrate(s, i === n - 1 && n > 1 ? (v % 3 - 1) * 1.1 : 0, CURB_H + i * (NOR_HIGH + 0.01), 0, len, NOR_BOX[(v + i * 2 + (i >> 1)) % 6], v + i * 5, false, i < n - 1);
}
// A container on end: a lit round window, its name up its side and a flag on its roof.
function norPod(R: NorRow, s: Batch) {
  const { v } = R, b = NOR_WIDE / 2, c = NOR_BOX[v % 6], hi = CURB_H + 6.1, r = { x0: -b, x1: b, z0: -b, z1: b };
  pavementObstacle(0, 0, 1.6);
  for (let i = 0; i < 4; i++) {
    const P = norSide(r, i); norQuad(s, P, 0, NOR_WIDE, CURB_H, hi, 0, c, -1);
    if (i) norSign(s, P, b, CURB_H + 0.9, 1.4, v + i, v, 0.04);
    if (i === 2) { norRing(s, P, b, CURB_H + 3.6, 0.55, 0.8, 0.05, [NOR_WHITE], 0, 6.28, 8); norRing(s, P, b, CURB_H + 3.6, 0.02, 0.58, 0.03, [0xffe0a0], 0, 6.28, 8); }
    else if (i) for (const u of [0.5, 1.69]) norQuad(s, P, u, u + 0.25, CURB_H + 2.6, hi - 0.3, 0.02, shade(c, 0.78), -1);
  }
  s.quad([-b, hi, b], [b, hi, b], [b, hi, -b], [-b, hi, -b], shade(c, 0.9), -1);
  s.box(-0.8, hi + 1.3, 0, 0.1, 2.6, 0.1, NOR_WHITE); norFlagBoth(s, 0.05, hi + 1.0, 0, 1, 0, 1.5, NOR_CODES[(v * 5) % 12]);
}

// ---- streets ------------------------------------------------------------------------------------
// A square shaft from half width r0 at y0 to r1 at y1.
function norShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const p = (r: number, y: number, a: number, b: number): NorPt => [x + a * r, y, z + b * r]; s.quad(p(r0, y0, a, b), p(r0, y0, b, -a), p(r1, y1, b, -a), p(r1, y1, a, b), c, tile); }
}
// The streetlight: a yellow mast with black bands, a floodlight over the road, and a signal flag out along the pavement.
function norLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / L, uz = (hz - z) / L, n = Math.abs(Math.round(x * 7 + z * 3 + DC.cx * 5 + DC.cz * 11)), k = n % 2 ? 1 : -1, along = Math.abs(uz) > Math.abs(ux);
  pavementObstacle(x, z, 0.2);
  norShaft(s, x, z, 0.12, 0.1, 1.5, 7.5, NOR_SAFE); const n0 = s.mark(); norShaft(s, x, z, 0.15, 0.15, CURB_H, 1.5, NOR_INK); norShaft(s, x, z, 0.14, 0.14, 2.1, 2.7, NOR_INK);
  s.box((x + hx) / 2, 7.4, (z + hz) / 2, along ? 0.12 : L, 0.12, along ? L : 0.12, NOR_SAFE); s.fineFrom(n0);
  s.aux.set(0, 0, NOR_WARM); s.box(hx, 7.25, hz, along ? 0.8 : 0.45, 0.2, along ? 0.45 : 0.8, 0xffc070); s.aux.set(0, 0, -1);
  // (The flag hangs along the street, so it keeps out of the lane and the wall.)
  norFlagBoth(s, x - uz * k * 0.95, 4.7, z + ux * k * 0.95, Math.abs(uz), Math.abs(ux), 1.5, NOR_CODES[n % 12]);
}
function norFlags(R: NorRow, s: Batch) {
  const { half, v } = R, top = 8.9, n = 7, sag = (u: number) => top - 2 * u * (1 - u);
  for (const z of [-half, half]) { pavementObstacle(0, z, 0.15); norShaft(s, 0, z, 0.09, 0.07, CURB_H, top + 0.2, NOR_SAFE); }
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { const a = i / 4, b = a + 0.25, P = (u: number, d: number): NorPt => [k * 0.01, sag(u) + d, -half + u * 2 * half]; s.quad(...(k > 0 ? [P(b, -0.07), P(a, -0.07), P(a, 0), P(b, 0)] : [P(a, -0.07), P(b, -0.07), P(b, 0), P(a, 0)]) as [NorPt, NorPt, NorPt, NorPt], NOR_WHITE, -1); }
  for (let i = 0; i < n; i++) { const u = (i + 0.9) / (n + 0.8), z = -half + u * 2 * half; norFlagBoth(s, 0, sag(u) - 0.1 - 1.4, z, 0, 1, 1.4, NOR_CODES[(v + i * 5) % 12]); }
  overhead(-0.5, 0.4 - half, 0.5, half - 0.4, true);
}
// A shrub, where the style has a conifer.
function norShrub(R: NorRow, s: Batch) {
  const { x, z } = R, h = R.h / 6;
  if (treeRoom(x, z)) { pavementObstacle(x, z, 0.6); s.ico(x, CURB_H + h / 2, z, h, 0x5f7f4a, 0.75, x * 1.7 + z); }
}
// A yard gantry astride a street: two striped legs and a girder 19 m up with its name on it. Its box is a mover.
function norLeg(s: Batch, x: number, z: number, w: number, y1: number, c: number) {
  norShaft(s, x, z, w, w, 0, y1, c); pavementObstacle(x, z, w + 0.1);
  for (let i = 0; i < 4; i++) norShaft(s, x, z, w + 0.03, w + 0.03, 0.9 + i * 1.1, 1.45 + i * 1.1, i % 2 ? NOR_SAFE : NOR_INK, i % 2 ? NOR_OWN : -1);
}
function norGantry(R: NorRow, s: Batch) {
  const { half, v } = R, Y = 19.4, l = half + 1.2;
  overhead(-1.2, 0.6 - half, 1.2, half - 0.6);
  for (const k of [-1, 1]) norLeg(s, 0, k * half, 0.45, Y, NOR_BOX[v % 2]);
  s.box(0, Y + 0.9, 0, 1.8, 1.8, l * 2, NOR_SAFE); s.box(0, Y + 2.9, half - 0.6, 2.6, 2.2, 2.6, NOR_WHITE);
  for (const i of [1, 3]) {
    const P = norSide({ x0: -0.9, x1: 0.9, z0: -l, z1: l }, i);
    norQuad(s, P, 0.1, l * 2 - 0.1, Y + 0.02, Y + 0.2, 0.03, NOR_WHITE); norQuad(s, P, 0.1, l * 2 - 0.1, Y + 1.6, Y + 1.78, 0.03, NOR_WHITE);
    norWord(s, P, l, Y + 0.42, 1, 0.04, NOR_NAMES[v % 6], NOR_INK, -1, 0.5);
  }
}
// Yellow hatching over the middle of a junction, inside the crossings.
function norHatch(_R: NorRow, _s: Batch, g: Batch) {
  const r = 4.4, t = 0.16, P: NorFace = (u, y) => [u, 0.02, -y], strip = (a: number[], b: number[]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * t, ny = (b[0] - a[0]) / l * t; norPoly(g, P, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], 0, 0xd8a818, -1); };
  for (const [a, b] of [[-r, -r], [r, -r], [r, r], [-r, r]]) strip([a, b], [-b, a]);
  for (const d of [-4, 0, 4]) strip([Math.max(-r, -r - d), Math.max(-r, -r + d)], [Math.min(r, r - d), Math.min(r, r + d)]);
}

// ---- landmarks ----------------------------------------------------------------------------------
// A ship-to-shore crane astride a street, its boom across it, so that its side faces whoever drives
// towards it. Its legs up to NOR_LEGS are its recipe's, since a landmark is not cut away before the truck.
const NOR_LEGS = 15.6, NOR_CRANES = [["HERCULES", NOR_RED], ["DIANA", 0x2a7fd8], ["ATLAS", NOR_YELLOW], ["VESTA", 0x2fae74], ["MERCURY", NOR_WHITE], ["CERES", NOR_ORANGE], ["MINERVA", 0x8a56b8], ["TITAN", 0x20b0b8]] as const;
const NOR_HOUSE: Rect = { x0: -2.7, x1: 2.7, z0: -20, z1: -5 }, NOR_BACK = -20, NOR_TIP = 44, NOR_Y = 37;
const norFit = (name: string) => Math.min(3.2, 13.6 / norWide(name, 1));
function norCrane(R: NorRow, s: Batch) {
  const { half } = R, g = R.gap / 2, c = NOR_CRANES[R.v % 8][1];
  for (const x of [-g, g]) for (const z of [-half, half]) norLeg(s, x, z, 0.5, NOR_LEGS, c);
}
function norCraneMark(b: Batch, half: number, g: number, v: number) {
  const [name, c] = NOR_CRANES[v % 8], Y = NOR_Y, dark = shade(c, 0.7);
  for (const x of [-g, g]) {
    for (const z of [-half, half]) b.box(x, (NOR_LEGS + Y) / 2, z, 1, Y - NOR_LEGS, 1, c);
    b.box(x, NOR_LEGS + 1, 0, 1.1, 1.6, half * 2, dark); b.box(x, 28, 0, 0.9, 1.1, half * 2, dark);
  }
  for (const z of [-half, half]) b.box(0, NOR_LEGS + 1, z, g * 2, 1.4, 0.9, dark);
  for (const x of [-2.4, 2.4]) b.box(x, Y + 1, (NOR_BACK + NOR_TIP) / 2, 1.1, 2.2, NOR_TIP - NOR_BACK, c);
  for (const z of [NOR_BACK + 1, NOR_TIP - 1, 26]) b.box(0, Y + 1, z, 5, 1.2, 1, dark);
  // The frame over the portal, and its ties to the boom's two ends.
  const top = Y + 17; for (const x of [-2.4, 2.4]) { b.box(x, (Y + top) / 2, half, 1, top - Y, 1, c); for (const [z, w] of [[NOR_TIP - 3, 0.5], [22, 0.45], [NOR_BACK + 3, 0.6]]) { const d = z - half, l = Math.hypot(d, top - Y - 2); b.boxR(x, (Y + 2 + top) / 2, (z + half) / 2, w, w, l, c, Math.atan2(top - Y - 2, d), 0, 0); } }
  b.box(0, top, half, 6, 1.4, 1.4, c);
  // The machinery house with the crane's name, which faces both ways along the street.
  b.box(0, Y + 5, NOR_BACK + 7.5, 5.4, 5.6, 15, NOR_WHITE);
  for (const i of [1, 3]) norWord(b, norSide(NOR_HOUSE, i), 7.5, Y + 3.4, norFit(name), 0.12, name, c === NOR_WHITE ? NOR_INK : dark, -1, 0.5);
}
function norCraneLights(b: Batch, half: number, g: number, v: number) {
  const [name, c] = NOR_CRANES[v % 8], Y = NOR_Y, top = Y + 17, lit = c === NOR_WHITE ? 0xfff2d0 : c;
  // (Each a flat strip, as the steel hides the rest.)
  for (const k of [-1, 1]) {
    const bar = (x: number, y: number, z: number, h: number, w: number, c: number) => b.quad([k * x, y - h, z + k * w], [k * x, y - h, z - k * w], [k * x, y + h, z - k * w], [k * x, y + h, z + k * w], c, -1);
    for (let i = 0; i < 16; i++) bar(3.04, Y + 1, NOR_BACK + 2 + i * 4, 0.55, 1.3, i % 2 ? 0xfff2d0 : lit);
    for (const z of [-half, half]) bar(g + 0.62, (NOR_LEGS + Y) / 2 + 1, z, (Y - NOR_LEGS - 3) / 2, 0.3, lit);
    bar(3.02, (Y + top) / 2 + 1, half, (top - Y - 4) / 2, 0.3, 0xfff2d0); bar(g + 0.68, NOR_LEGS + 1, 0, 0.4, half - 0.7, 0xfff2d0);
  }
  for (const i of [1, 3]) { const P = norSide(NOR_HOUSE, i); norQuad(b, P, 0.2, 14.8, Y + 2.5, Y + 7.5, 0.1, NOR_INK, -1); norWord(b, P, 7.5, Y + 3.4, norFit(name), 0.16, name, lit, -1, 0.5); }
  for (const z of [NOR_TIP, NOR_BACK]) b.box(0, Y + 3, z, 1.2, 1.2, 1.2, 0xff3020); b.box(0, top + 1.6, half, 1.6, 1.6, 1.6, 0xff3020);
}

// The Northern Meridian, 210 m of ship at the container wharf: her middle at the origin, on the waterline.
// (The wharf's cranes carry their boxes over stacks 4 to 6, at 23.5 m, so those are three high.)
function norShip(b: Batch, l: Batch) {
  const L = 210, B = 30, H = 16, x0 = -L / 2, hull = 0x14304a, hi = 0xffd890;
  b.box(-6, H / 2 - 1, 0, L - 12, H + 2, B, hull); b.box(-6, 0.4, 0, L - 11.8, 2, B + 0.2, 0xb03a2a);
  for (const z of [-1, 1]) { const A: NorPt = [L / 2 - 12, -2, z * B / 2], T: NorPt = [L / 2 - 12, H, z * B / 2], N: NorPt = [L / 2 + 6, H + 2, 0], K: NorPt = [L / 2 - 4, -2, 0]; if (z > 0) b.quad(A, K, N, T, hull, -1); else b.quad(K, A, T, N, hull, -1); }
  b.tri(L / 2 - 12, H, B / 2, L / 2 + 6, H + 2, 0, L / 2 - 12, H, -B / 2, 0x7a4034);
  for (let i = 0; i < 12; i++) {
    const x = x0 + 36 + i * 13.2, n = i > 3 && i < 7 ? 3 : 2 + Math.floor(hash2(i, 3, 5, 7) * 2.2), w = { x0: x - 6, x1: x + 6, z0: -B / 2 + 0.4, z1: B / 2 - 0.4 };
    b.box(x, H + n * 1.3, 0, 12, n * NOR_HIGH, B - 0.8, NOR_BOX[i % 6]);
    for (const f of [0, 2]) for (let y = 0; y < n; y++) for (const k of [0, 1]) norQuad(b, norSide(w, f), k * 6 + 0.1, k * 6 + 5.9, H + y * NOR_HIGH + 0.08, H + (y + 1) * NOR_HIGH - 0.08, 0.05, NOR_BOX[Math.floor(hash2(i, y, k + f, 9) * 6)], -1);
  }
  b.box(x0 + 20, H + 12, 0, 12, 24, B - 2, NOR_WHITE); b.box(x0 + 20, H + 22, 0, 12.6, 1.6, B + 4, NOR_WHITE); b.cyl(x0 + 8, H + 9, 0, 3, 18, NOR_ORANGE, 8);
  for (const f of [0, 2]) { const P = norSide({ x0: x0, x1: L / 2 - 12, z0: -B / 2, z1: B / 2 }, f); norWord(b, P, 99, 5, 6, 0.1, "NORTHERN MERIDIAN", NOR_WHITE, -1, 0.5); for (let k = 0; k < 16; k++) l.box(x0 + 8 + k * 12, H + 0.6, (f ? -1 : 1) * (B / 2 + 0.1), 5, 0.7, 0.2, 0xffe2a0); for (let r = 0; r < 5; r++) l.box(x0 + 20, H + 5 + r * 4, (f ? -1 : 1) * (B / 2 - 0.9), 10, 1.4, 0.2, hi); }
  for (let r = 0; r < 5; r++) l.box(x0 + 26.1, H + 5 + r * 4, 0, 0.2, 1.4, B - 6, hi);
}

// ---- the city's dressing ------------------------------------------------------------------------
type NorMark = { at: NorPt; half: number; gap: number; v: number };
const norListed = (plan: CityPlan, k: string) => [...plan.contents!.streets.values()].flatMap((l) => l.filter((r) => r.k === k)) as unknown as NorMark[];
// Out and back over 0 to 1 in `secs`, with a stop at each end.
const norShuttle = (t: number, secs: number) => { const u = (t / secs) % 1, e = (q: number) => { const k = Math.min(1, Math.max(0, q)); return k * k * (3 - 2 * k); }; return u < 0.5 ? e((u - 0.06) / 0.38) : 1 - e((u - 0.56) / 0.38); };
// A container on its spreader, its foot at the origin, lying along x.
function norHung(b: Batch, c: number, rope: number) {
  b.box(0, 1.3, 0, 12.2, 2.6, 2.44, c); for (let i = 0; i < 6; i++) b.box(-5 + i * 2, 1.3, 0, 0.6, 2.1, 2.5, shade(c, 0.75));
  b.aux.set(0, 0, NOR_OWN); b.box(0, 1.4, 0, 4, 1.4, 2.56, NOR_WHITE); b.box(0, 0.12, 0, 12.3, 0.2, 2.54, NOR_SAFE); for (const x of [-5.9, 5.9]) b.box(x, 2.9, 0, 0.6, 0.5, 2.5, 0xffa020); b.aux.set(0, 0, -1);
  b.box(0, 2.9, 0, 9, 0.4, 1.8, NOR_SAFE); for (const x of [-1.6, 1.6]) b.box(x, 3 + rope / 2, 0, 0.14, rope, 0.14, NOR_INK);
}

export const NOR_DRESS: CityDress = {
  // (The doors are worked out from the buildings alone: tools/doorprobe.ts.)
  draws: Object.fromEntries(Object.entries({ norShop, norHome, norFlats, norTower, norGarage, norRoof, norStack, norPod, norFlags, norGantry, norCrane, norHatch, norShrub }).map(([k, f]) => [k, (R, g, s) => { if (!DOOR_SPOTS.out) f(R as never, s, g); }])),
  trim: { dock: norDock, warehouse: norWorks, stand: norStand },
  lamp: norLamp,
  markReach: 900, marksFog: true,
  marks: (plan) => norListed(plan, "norCrane").map(({ at, half, gap, v }) => ({ name: NOR_CRANES[v % 8][0].toLowerCase(), at, draw: (b) => norCraneMark(b, half, gap / 2, v), lights: (b) => norCraneLights(b, half, gap / 2, v) })),
  movers: (plan) => {
    const G = norListed(plan, "norGantry"), C = norListed(plan, "norCrane"), put = ({ at: [x, z, rot] }: NorMark, off: number, p: MoverPose) => { p.x = x + Math.sin(rot) * off; p.z = z + Math.cos(rot) * off; p.yaw = rot; };
    return [
      // Containers that cross the streets under the yard gantries, well over the tallest truck and the cameras.
      ...[NOR_RED, NOR_BLUE, NOR_GREEN].map((c, k): CityMover => { const l = G.filter((_, i) => i % 3 === k); return { n: l.length, reach: 230, draw: (b) => norHung(b, c, 1.2), pose(t, i, p) { const r = l[i], h = r.half - 2.2; put(r, -h + 2 * h * norShuttle(t + i * 7.3 + k * 4, 36), p); p.y = 15.3; } }; }),
      // And those that run out along the great cranes' booms.
      { n: C.length, reach: 700, draw: (b) => norHung(b, NOR_ORANGE, 7), pose(t, i, p) { put(C[i], NOR_BACK + 16 + (NOR_TIP - NOR_BACK - 22) * norShuttle(t + i * 11, 52), p); p.y = 27.2; } },
    ];
  },
  sea: { ship: { len: 210, beam: 30, deck: 23.8, tiers: 3, along: 2, crane: NOR_SAFE, draw: norShip } },
  // A flat line of harbour all the way round: cranes with their booms up or down, and two long ships, lit after dark.
  backdrop(b, B) {
    B.fog(); B.ridge(6, 11, B.haze(0x7f8c80), B.R + 250);
    const put = (to: Batch, t: number, d0: number) => (ang: number, u: number, y: number, w: number, h: number, c: number, d = d0) => { const [x, z] = B.at(ang, B.R + d); to.box(x - Math.sin(ang) * u, y, z + Math.cos(ang) * u, t, h, w, c, -ang); }, box = put(b, 4, 0), glow = put(B.glow, 1, -8);
    for (let i = 0; i < 22; i++) {
      const a = (i + 0.2 + B.rnd() * 0.5) / 22 * Math.PI * 2, k = 0.8 + B.rnd() * 0.6, c = B.haze(NOR_BOX[i % 6], 0.6), up = i % 3 === 1, m = i % 2 ? 1 : -1;
      for (const u of [-11, 11]) box(a, u * k, 24 * k, 4 * k, 48 * k, c); box(a, 0, 24 * k, 24 * k, 3.5 * k, c);
      box(a, -m * 14 * k, 50 * k, 34 * k, 4.5 * k, c); box(a, m * 11 * k, 60 * k, 3.5 * k, 24 * k, c); glow(a, m * 11 * k, 74 * k, 5, 5, 0xff3a28);
      for (let j = 0; j < (up ? 6 : 8); j++) { const u = up ? m * (13 + j * 3.2) : m * (14 + j * 6), y = up ? 52 + j * 8 : 50; box(a, u * k, y * k, (up ? 5 : 6.1) * k, (up ? 8.1 : 4.5) * k, c); glow(a, u * k, y * k, 3.4 * k, 2.6 * k, j % 2 ? 0xd8c890 : NOR_BOX[i % 6]); }
      for (const u of [-11, 11]) glow(a, u * k, 24 * k, 1.8 * k, 34 * k, 0x9a8450);
      // Boxes stacked between it and the next.
      for (let j = 0; j < 5; j++) { const h = 6 + Math.floor(B.rnd() * 4) * 5, u = (44 + j * 21); box(a, u, h / 2, 20, h, B.haze(NOR_BOX[(i + j * 5) % 6], 0.6), 20); if (j % 2) glow(a, u, h + 2, 12, 2.5, 0xd89040); }
    }
  },
  smoke: () => [{ x: -632, y: 36, z: -722, size: 1.3, c: 0xb8bcc0, kind: "smoke" }],
};
