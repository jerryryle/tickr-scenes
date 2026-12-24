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
import { FACADE, FACADE_KINDS, panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays, wideDoor } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";
import { NOR_BOARDS, NOR_SIGNS } from "./north-harbor-look.ts";

const NOR_RED = 0xd8402a, NOR_BLUE = 0x1f6fc0, NOR_YELLOW = 0xf6bc28, NOR_GREEN = 0x2a9a62, NOR_WHITE = 0xf4f6f4, NOR_ORANGE = 0xee7a2c, NOR_INK = 0x1c2430, NOR_SAFE = 0xf0b41c;
const NOR_BOX = [NOR_RED, NOR_BLUE, NOR_YELLOW, NOR_GREEN, NOR_WHITE, NOR_ORANGE];
const NOR_OWN = -6, NOR_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint: u runs along it from its left as the street sees it, o out from it.
type NorPt = [number, number, number];
type NorRow = Record<string, number>;   // (a recipe whose fields are all numbers)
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
// here throws. The table is made at its first use, since a tool may load this file before decor.ts, whose letters it takes.
let norLetters: Record<string, number[][]> | undefined;
function norFont() {
  if (norLetters) return norLetters;
  const L: Record<string, number[][]> = { ...NEON_FONT, " ": [] };
  for (const [c, w] of Object.entries({ 0: "0004242000", 1: "1014", 2: "042422020020", 3: "04242000 0222", 4: "040222 2420", 5: "240402222000", 6: "240400202202", 7: "042410", 8: "0004242000 0222", 9: "002024040222", X: "0024 0420" }))
    L[c] = w.split(" ").flatMap((p) => [...p.slice(3)].flatMap((_, i) => i % 2 ? [] : [[...p.slice(i, i + 4)].map(Number)]));
  return norLetters = L;
}
// Letters and figures as flat strokes, `h` tall, their middle at u.
const norWide = (word: string, h: number) => (word.length * 2.9 - 0.9) * h / 4;
function norWord(s: Batch, P: NorFace, u: number, y: number, h: number, o: number, word: string, c: number, tile = NOR_OWN, fat = 0.36) {
  const k = h / 4, n0 = s.mark(); let x = u - norWide(word, h) / 2;
  for (const ch of word) {
    norFont()[ch].forEach(([a, b, p, q]) => {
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
// A sign `h` tall and at most 1.7 h wide, its middle at u and its foot at y. It shines after dark. `k` is what it
// shows: one of the four painted pictures, then a number, a hook, a lifebuoy and an anchor.
function norSign(s: Batch, P: NorFace, u: number, y: number, h: number, k: number, v: number, o: number) {
  const n0 = s.mark(), W = h * 0.8, e = o + 0.02, q = NOR_WHITE, board = (b: number, rim = q) => { norQuad(s, P, u - W, u + W, y, y + h, o, rim); norQuad(s, P, u - W + h * 0.05, u + W - h * 0.05, y + h * 0.05, y + h * 0.95, e, b); };
  if (k < 4) norQuad(s, P, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("port-north-harbor", "lit", k));
  else if (k === 4) { board([NOR_RED, NOR_BLUE, NOR_GREEN][v % 3]); norWord(s, P, u, y + h * 0.2, h * 0.6, e + 0.02, String(10 + v * 7 % 89), q); }
  else if (k === 5) {   // a warning board: a hook between stripes
    board(NOR_YELLOW, NOR_INK);
    for (const q of [0, 1]) for (let i = 0; i < 4; i++) { const x = u - W + h * 0.05 + i * h * 0.375, y0 = y + (q ? 0.77 : 0.05) * h; norPoly(s, P, [[x, y0], [x + h * 0.19, y0], [x + h * 0.375, y0 + h * 0.18], [x + h * 0.19, y0 + h * 0.18]], e + 0.02, NOR_INK); }
    norQuad(s, P, u - h * 0.05, u + h * 0.05, y + h * 0.52, y + h * 0.72, e + 0.02, NOR_INK); norRing(s, P, u, y + h * 0.42, h * 0.09, h * 0.18, e + 0.02, [NOR_INK], -Math.PI, Math.PI * 0.5, 6);
  } else if (k === 6) { board(NOR_BLUE); norRing(s, P, u, y + h / 2, h * 0.2, h * 0.4, e + 0.02, [NOR_RED, q], 0.393, 6.676, 8); }
  else {
    board(v % 2 ? NOR_RED : NOR_INK);
    norQuad(s, P, u - h * 0.045, u + h * 0.045, y + h * 0.16, y + h * 0.7, e + 0.02, q); norQuad(s, P, u - h * 0.2, u + h * 0.2, y + h * 0.58, y + h * 0.66, e + 0.02, q);
    norRing(s, P, u, y + h * 0.78, h * 0.04, h * 0.1, e + 0.02, [q], 0, Math.PI * 2, 6); norRing(s, P, u, y + h * 0.44, h * 0.23, h * 0.33, e + 0.02, [q], -Math.PI * 0.98, -Math.PI * 0.02, 6);
  }
  s.fineFrom(n0 + 12);   // (what lies on a board)
}
// A band of yellow and black blocks along a wall, lit.
function norHazard(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number) {
  norQuad(s, P, u0, u1, y0, y1, o - 0.02, shade(NOR_SAFE, 0.73));   // (its tone from far off)
  const l = u1 - u0, n = Math.max(2, Math.round(l / 1.7)), d = l / n, q = y1 - y0, n0 = s.mark(); norQuad(s, P, u0, u1, y0, y1, o, NOR_SAFE);
  for (let i = 0; i < n; i++) { const x = u0 + i * d; norPoly(s, P, [[x, y0], [x + d * 0.5 - q * 0.3, y0], [x + d * 0.5 + q * 0.3, y1], [x + q * 0.6, y1]], o + 0.02, NOR_INK, -1); }
  s.fineFrom(n0);
}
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

// ---- the walls of docks, warehouses and works ---------------------------------------------------
// Each is clad in ribbed metal of one colour with one bold shape painted on it in another, and has a crane rail,
// ducts or roof vents. The pairs of colours are in an order in which places 1, 3 and 5 apart differ.
const NOR_RIBBED = FACADE.INDUSTRIAL + FACADE_KINDS * 2, NOR_LIGHTS = FACADE.INDUSTRIAL + FACADE_KINDS * 3;   // (ribbed metal without windows, and with a row of them near its top)
const NOR_SKINS: readonly (readonly [number, number])[] = [[0xc6ced2, 0xc8452e], [0x1f6fb2, NOR_WHITE], [0xdfe3e4, 0x2e8b57], [0xc8452e, NOR_WHITE], [0xc6ced2, 0x1f6fb2], [0xe6b02a, NOR_INK], [0xdfe3e4, 0xc8452e], [0x2e8b57, NOR_WHITE], [0xb4bcc2, NOR_SAFE], [0x2a5f98, NOR_SAFE]];
const norSkin = (i: number) => NOR_SKINS[((i % 10) + 10) % 10];
const norGrown = (t: Rect, o: number): Rect => ({ x0: t.x0 - o, z0: t.z0 - o, x1: t.x1 + o, z1: t.z1 + o });
function norSheet(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = NOR_RIBBED) {
  s.quad(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), c, tile, Math.max(1, Math.round((u1 - u0) / 3.4)), 1);
}
// A solid on a wall from o0 to o1 out of it. `f` lists the faces it has: f its front, b its back, t its top, u its
// underside, l and r its ends.
function norSolid(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: number, f: string, tile = -1) {
  if (f.includes("f")) norQuad(s, P, u0, u1, y0, y1, o1, c, tile);
  if (f.includes("b")) s.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), c, tile);
  if (f.includes("t")) s.quad(P(u0, y1, o1), P(u1, y1, o1), P(u1, y1, o0), P(u0, y1, o0), c, tile);
  if (f.includes("u")) s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1), c, tile);
  if (f.includes("l")) s.quad(P(u0, y0, o0), P(u0, y0, o1), P(u0, y1, o1), P(u0, y1, o0), c, tile);
  if (f.includes("r")) s.quad(P(u1, y0, o1), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1), c, tile);
}
// A bold shape on the stretch of wall u0 to u1 and y0 to y1. `k` picks a diagonal, an end block, a lower half, stacked
// boxes, chevrons or uprights.
function norBold(s: Batch, P: NorFace, u0: number, u1: number, y0: number, y1: number, o: number, k: number, c: number) {
  const L = u1 - u0, H = y1 - y0, m = (u0 + u1) / 2;
  if (L < 3 || H < 1.5) return;
  if (k === 0) { const l = Math.min(H * 0.8, L * 0.4), q = Math.min(L * 0.3, H * 0.9), a = m - (l + q) / 2; norPoly(s, P, [[a, y0], [a + q, y0], [a + q + l, y1], [a + l, y1]], o, c, -1); if (a - q * 0.45 > u0) norPoly(s, P, [[a - q * 0.45, y0], [a - q * 0.2, y0], [a - q * 0.2 + l, y1], [a - q * 0.45 + l, y1]], o, c, -1); }
  else if (k === 1) { const e = u0 + L * 0.34; norSheet(s, P, u0, e, y0, y1, o, c); norQuad(s, P, e + 0.35, e + 0.75, y0, y1, o, c, -1); }
  else if (k === 2) { const e = y0 + H * 0.46; norSheet(s, P, u0, u1, y0, e, o, c); norQuad(s, P, u0, u1, e + 0.3, e + 0.6, o, c, -1); }
  else if (k === 3) { const w = Math.min(L * 0.36, H * 1.1), h = H * 0.38; for (const [x, y] of [[m - w - 0.12, y0], [m + 0.12, y0], [m - w / 2, y0 + h + 0.24]]) norSheet(s, P, x, x + w, y, y + h, o, c); }
  else if (k === 4) { const h = Math.min(H * 0.62, L * 0.3), w = h * 0.36, y = (y0 + y1) / 2, a = m - w * 1.9; for (let i = 0; i < 2; i++) { const x = a + i * w * 1.8; norPoly(s, P, [[x + w, y], [x + 2 * w, y], [x + w, y + h / 2], [x, y + h / 2]], o, c, -1); norPoly(s, P, [[x, y - h / 2], [x + w, y - h / 2], [x + 2 * w, y], [x + w, y]], o, c, -1); } }
  else { const w = Math.min(1.5, L / 9); for (let i = 0; i < 3; i++) norQuad(s, P, u0 + w * (0.8 + i * 1.8), u0 + w * (1.8 + i * 1.8), y0, y1, o, c, -1); }
}
// A crane rail along a front of length L, its beam at y: brackets, a trolley at `at` with its hook, and a red lamp at each
// end.
function norRail(s: Batch, P: NorFace, L: number, y: number, at: number) {
  const a = Math.min(1, L * 0.08), b = L - a, o = 0.72;
  norSolid(s, P, a, b, y, y + 0.34, o, o + 0.24, NOR_SAFE, "ftulr");
  for (const k of [0.08, 0.92]) { const u = a + (b - a) * k; norSolid(s, P, u - 0.11, u + 0.11, y + 0.05, y + 0.29, 0.04, o, NOR_INK, "ulr"); }
  norSolid(s, P, at - 0.45, at + 0.45, y - 0.42, y - 0.04, o - 0.14, o + 0.38, 0xc8452e, "fulr");
  for (const [u, e] of [[a, "l"], [b - 0.22, "r"]] as const) norSolid(s, P, u, u + 0.22, y + 0.36, y + 0.6, o, o + 0.22, 0xff3a28, "ft" + e, NOR_OWN);
  const n1 = s.mark();
  norSolid(s, P, at - 0.03, at + 0.03, y - 1.3, y - 0.42, o + 0.09, o + 0.15, NOR_INK, "f");
  norStrip(s, P, [at, y - 1.25, at + 0.2, y - 1.42, at + 0.1, y - 1.68, at - 0.16, y - 1.62, at - 0.18, y - 1.46], 0.12, o + 0.16, NOR_SAFE, -1);
  s.fineFrom(n1);
}
// Ducts up a wall and over the parapet, each with a cowl.
function norDucts(s: Batch, P: NorFace, at: number[], y0: number, top: number, c: number) {
  at.forEach((u, i) => {
    const y1 = top + 1.55 + (i % 2) * 0.6;
    norSolid(s, P, u - 0.3, u + 0.3, y0, y1, 0.02, 0.62, c, "flru"); norSolid(s, P, u - 0.45, u + 0.45, y1 - 0.1, y1 + 0.42, -0.12, 0.8, shade(c, 0.78), "ftulr");
    const n0 = s.mark(); for (const k of [0.3, 0.72]) norQuad(s, P, u - 0.34, u + 0.34, y0 + (y1 - y0) * k, y0 + (y1 - y0) * k + 0.22, 0.66, NOR_INK, -1); s.fineFrom(n0);
  });
}
// Hooded vents on a flat roof, just in from the edge of the wall.
function norVents(s: Batch, P: NorFace, at: number[], top: number, c: number) {
  for (const u of at) { norSolid(s, P, u - 0.42, u + 0.42, top + 0.07, top + 1.52, -1.12, -0.33, NOR_WHITE, "flr"); norSolid(s, P, u - 0.56, u + 0.56, top + 1.52, top + 1.87, -1.26, -0.19, c, "fbtlr"); }
}
// The walls' rectangle `t` clad `o` out from y0 up over the parapet, but for a wall in `not`. The wall `word` has room for
// a great word, and the rest but `back` have the bold shape. `lights` puts a row of windows along the top of the walls.
function norClad(s: Batch, t: Trim, o: number, y0: number, [c, a]: readonly [number, number], bold: number, lights: boolean, not: number[], word = -1, back = -1) {
  const r = norGrown(t, o), y1 = t.top + 0.68, hi = lights ? t.top - 2.9 : t.top;
  for (let i = 0; i < 4; i++) {
    if (not.includes(i)) continue;
    const w = norWall(r, i), P = norOn(w), lit = lights && i !== word;
    norSheet(s, P, 0, w.len, y0, lit ? hi : y1, 0, c); if (lit) norSheet(s, P, 0, w.len, hi, y1, 0, c, NOR_LIGHTS);
    norQuad(s, P, 0, w.len, t.top + 0.2, y1, 0.02, a, -1);
    if (i !== word && i !== back) norBold(s, P, 0.06, w.len - 0.06, y0 + 0.02, hi - 0.12, 0.02, bold, a);
  }
  return r;
}

// ---- docks and works ----------------------------------------------------------------------------
const NOR_NAMES = ["NORTH HARBOR", "BERTH 12", "PIER 40", "GATE 7", "DOCK 9", "NORTH 40"];
// One great word or number in colour `c` on a blank wall, where there is room for it.
function norGreat(s: Batch, w: NorWall, v: number, top: number, c: number) {
  const word = v % 2 ? NOR_NAMES[(v >> 1) % 6] : String(2 + (v >> 1) % 37), h = Math.min(v % 2 ? 2.5 : 5, top - 5.2, (w.len - 3) / norWide(word, 1));
  if (h > 1) norWord(s, norOn(w), w.len / 2, 3.9 + (top - 3.9 - h) / 2, h, 0.07, word, c);
}
function norDock(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P0 = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = norWall(W, f), P = norOn(w), store = L.deep ? null : frontRect(side, L.a1, 48.5, 2, 39.5);
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  const skin = norSkin(DC.cx + DC.cz * 3), up = t.high - t.top, flat = Math.abs(up - 1.7) > 0.02 && Math.abs(up - 2.95) > 0.02;   // (neither a sawtooth roof nor a barrel: districts.ts buildWarehouse)
  // One painted door, shut and clear of those that trucks use. (It lies just off the door's face.)
  const near = (i: number, d: number) => used.some((u) => Math.abs(u - i) <= d), shut = L.bays.filter((_, i) => !near(i, 0) && (lr(i) >= 0.18 || near(i, 1))), h = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1);
  if (shut.length) norSign(s, P, U(shut[v % shut.length]), P0 + (H - h) / 2, h, (DC.cx * 3 + DC.cz * 5 + side) & 7, v, 0.115);
  norHazard(s, norSide(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), 0.05, w.len - 0.05, 0.2, 1.0, 0.03);
  // The word goes on the first wall, from one that `v` picks, that the site's other building does not stand against.
  const free = [0, 1, 2].map((k) => (f + 1 + (v + k) % 3) % 4).filter((i) => { const q = norWall(W, i), m = norOn(q)(q.len / 2, 0, 0.5); return !store || m[0] < store.x0 || m[0] > store.x1 || m[2] < store.z0 || m[2] > store.z1; });
  const bold = Math.floor(rnd() * 6), more = Math.floor(rnd() * 3), C = norClad(s, t, 0.08, CURB_H + 0.01, skin, bold, rnd() < 0.4, [f, ...[0, 1, 2, 3].filter((i) => i !== f && !free.includes(i))], free[0]);
  norGreat(s, norWall(C, free[0]), v, t.top, skin[1]);
  // The front begins 6 m up, over the doors, their lamps and their canopy, and its middle is the name's (facilities.ts dockSign).
  const cw = norWall(C, f), F = norOn(cw), e = L.deep ? cw.len / 2 - 5.5 : cw.len; norSheet(s, F, 0, cw.len, 6.02, t.top + 0.68, 0, skin[0]); norQuad(s, F, 0, cw.len, t.top + 0.2, t.top + 0.68, 0.02, skin[1], -1);
  norBold(s, F, 0.06, e - 0.06, 6.04, t.top - 0.12, 0.02, bold % 2 ? 1 : 0, skin[1]);
  const last = norWall(C, free[free.length - 1]);
  if (more === 0) norRail(s, F, cw.len, t.top - 0.42, L.deep ? cw.len - 5 : cw.len * 0.7);
  else if (more === 1 || !flat) norDucts(s, norOn(last), [0.12, 0.2].map((k) => last.len * k), 2.6, t.top, skin[1]);
  else { const B = norWall(C, (f + 2) % 4); norVents(s, norOn(B), [0.2, 0.34].map((k) => B.len * k), t.top, skin[1]); }
}
// A grid block's warehouse. One with a painted sign keeps its wall's colour, and that wall its cladding. Coloured posts stand between the yard's
// doors, under a beam (a door is the middle 0.72 of its bay).
function norStore(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const yard = R.yardSide as number, word = (yard + 2) % 4, v = Math.floor(t.top * 100), own = norSkin(DC.cx + DC.cz * 3 + (t.x0 + t.x1 + t.z0 + t.z1 > 160 ? 5 : 0)), skin = R.ghost === undefined ? own : [R.wall as number, (R.wall as number >> 8 & 255) < 0xa0 ? NOR_WHITE : 0xc8452e] as const, bold = Math.floor(rnd() * 6), more = Math.floor(rnd() * 3), lights = rnd() < 0.4, head = CURB_H + 5.03;
  const C = norClad(s, t, 0.05, CURB_H + 0.01, skin, bold, lights, [yard, ...(R.ghost === undefined ? [] : [R.ghost as number])], word), y = norWall(C, yard), P = norOn(y), n = Math.max(1, Math.round((y.len - 0.1) / 3.4));
  if (R.ghost !== word) norGreat(s, norWall(C, word), v, t.top, skin[1]);
  norSheet(s, P, 0, y.len, head, t.top + 0.68, 0, skin[0]); norQuad(s, P, 0, y.len, t.top + 0.2, t.top + 0.68, 0.02, skin[1], -1); norBold(s, P, 0.06, y.len - 0.06, head + 0.4, t.top - 0.12, 0.02, bold, skin[1]);
  norQuad(s, P, 0, y.len, head - 0.2, head + 0.24, 0.04, skin[1], -1); for (let i = 0; i <= n; i += 2) { const u = 0.05 + i * (y.len - 0.1) / n; norQuad(s, P, Math.max(0, u - 0.2), Math.min(y.len, u + 0.2), CURB_H + 0.03, head - 0.2, 0, i % 4 ? NOR_WHITE : skin[1], -1); }
  const S = norWall(C, (yard + 1) % 4);
  if (more === 0) norRail(s, P, y.len, t.top - 0.42, y.len * 0.72);
  else if (more === 1 && R.annex === undefined) norDucts(s, norOn(S), [0.14, 0.24].map((k) => S.len * k), 2.6, t.top, skin[1]);
  else norVents(s, P, [0.2, 0.34].map((k) => y.len * k), t.top, skin[1]);
}
// A works on a lot or, with no side of its own, in a yard. A yard may hold 71 of them, and all their trim must come to under
// contents.ts TRIM_MAX triangles, so theirs has cladding, a shape on two walls and now and then a vent.
function norWorks(R: Recipe, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  if (R.use !== "works") return;
  const at = R.at ?? [0, 0, 0], skin = norSkin(Math.round((t.x0 + t.x1) / 16) + 3 * Math.round((t.z0 + t.z1) / 16) + Math.round((at[0] + at[1] * 3) / 60)), bold = Math.floor(rnd() * 6), more = Math.floor(rnd() * 3), y0 = CURB_H + 0.01, y1 = t.top + 0.68, r = norGrown(t, 0.05);
  if ((R.side as number) < 0) {
    for (let i = 0; i < 4; i++) { const w = norWall(r, i), P = norOn(w); norSheet(s, P, 0, w.len, y0, y1, 0, skin[0]); norQuad(s, P, 0, w.len, t.top + 0.2, y1, 0.02, skin[1], -1); if (i % 2 === (bold & 1)) norBold(s, P, 0.06, w.len - 0.06, y0 + 0.02, t.top - 0.12, 0.02, [0, 1, 2, 5][bold % 4], skin[1]); }
    if (!more) norVents(s, norSide(r, 2), [(r.x1 - r.x0) * 0.3], t.top, skin[1]);
    return;
  }
  // (Where city.ts DRAW.lotBuilding puts the door. A neighbour's wall may touch this one's, so the front ends with its own wall.)
  const w = norWall(t, 2), Q = norOn(w), P: NorFace = (u, y, o) => Q(u, y, o + 0.05), L = w.len, bays = Math.max(1, Math.round(L / 3.4)), du = bays > 1 ? L * (1 - Math.round(bays / 2) / bays) : L / 2, foot = CURB_H + 3.4;
  norClad(s, t, 0.05, y0, skin, bold, false, [2], -1, 0);
  norQuad(s, Q, Math.max(0, du - 1.6), Math.min(L, du + 1.6), y0, foot, 0.03, skin[1], -1);
  for (const [p, q] of [[0, du - 1.6], [du + 1.6, L]]) norSheet(s, P, p, q, y0, foot, 0, skin[0]);
  norSheet(s, P, 0, L, foot, y1, 0, skin[0]); norQuad(s, P, 0, L, t.top + 0.2, y1, 0.02, skin[1], -1); if (more) norBold(s, P, 0.06, L - 0.06, foot + 0.5, t.top - 0.12, 0.02, bold === 2 ? 4 : bold, skin[1]);
  // Roller doors in coloured frames, each under a lamp, where there is room beside the door.
  for (const u of [du - 3.6, du + 3.6, du + 7.2].filter((u) => u > 1.7 && u < L - 1.7).slice(0, more ? 2 : 1)) {
    norQuad(s, P, u - 1.5, u + 1.5, y0 + 0.02, foot - 0.1, 0.02, skin[1], -1); norQuad(s, P, u - 1.25, u + 1.25, y0 + 0.02, foot - 0.4, 0.04, skin[1] === NOR_WHITE ? 0xc4ccd0 : NOR_WHITE, -1);
    const n0 = s.mark(); for (const k of [1, 2]) norQuad(s, P, u - 1.25, u + 1.25, y0 + k, y0 + k + 0.07, 0.06, 0x7a868e, -1); s.fineFrom(n0);
    norSolid(s, P, u - 0.3, u + 0.3, foot + 0.12, foot + 0.32, 0, 0.3, 0xffd890, "fu", NOR_WARM);
  }
  if (more === 0) norRail(s, P, L, t.top - 0.42, L * 0.24); else norVents(s, P, [0.2, 0.36].map((k) => L * k), t.top, skin[1]);
}
// A little building at the kerb: a container's takes a second one on its roof, and a hut's a number over the window
// beside its door.
function norStand(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as StandLayout, b = standBox(L), r = frontRect(L.side, b.a0, b.a1, b.n0, b.n1), v = Math.floor(L.look * 99);
  if (L.stand === "container") norCrate(s, (r.x0 + r.x1) / 2, t.high + 0.03, (r.z0 + r.z1) / 2, 6.06, NOR_BOX[(v + 1) % 6], v, r.z1 - r.z0 > r.x1 - r.x0);
  else { const wide = wideDoor(DC.fac), m = wide ? 27.27 : 26.95; norSign(s, norSide(frontRect(L.side, m - 1, m + 1, b.n0, b.n1), FACE_OF[L.side]), 1, CURB_H + 0.95, wide ? 1.05 : 1.15, 4, v, 0.09); }
}

// ---- what hangs on the fronts (tools/streetledges.ts) -------------------------------------------
// A strip `w` wide through the points of `q` (u and y by turns), mitred where it bends.
function norStrip(s: Batch, P: NorFace, q: readonly number[], w: number, o: number, c: number, tile = NOR_OWN) {
  const n = q.length / 2, D = Array.from({ length: n - 1 }, (_, i) => { const x = q[i * 2 + 2] - q[i * 2], y = q[i * 2 + 3] - q[i * 2 + 1], l = Math.hypot(x, y); return [-y / l, x / l]; });
  const E = Array.from({ length: n }, (_, i) => { const a = D[Math.max(0, i - 1)], b = D[Math.min(n - 2, i)], k = w / 2 / Math.max(0.35, (1 + a[0] * b[0] + a[1] * b[1])), x = (a[0] + b[0]) * k, y = (a[1] + b[1]) * k; return [[q[i * 2] - x, q[i * 2 + 1] - y], [q[i * 2] + x, q[i * 2 + 1] + y]]; });
  for (let i = 0; i + 1 < n; i++) norPoly(s, P, [E[i][0], E[i + 1][0], E[i + 1][1], E[i][1]], o, c, tile);
}
// A flat shape whose corners `q` run anticlockwise, all of them in sight of the first.
function norFill(s: Batch, P: NorFace, q: readonly number[], o: number, c: number, tile = NOR_OWN) {
  const at = (i: number) => P(q[i * 2], q[i * 2 + 1], o), n = q.length / 2; let i = 1;
  for (; i + 2 < n; i += 2) s.quad(at(0), at(i), at(i + 1), at(i + 2), c, tile);
  if (i + 1 < n) { const a = at(0), b = at(i), d = at(i + 1), e = P(0, 0, 1), f = P(0, 0, 0), z = s.aux.z; s.aux.z = tile; s.tri(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2], c, [e[0] - f[0], e[1] - f[1], e[2] - f[2]], true); s.aux.z = z; }
}
// The emblems, each on a tile 1 by 1 seen from in front. A piece begins with its paint (0 the main one, 1 the second, 2 the
// board's own and 3 a darker main) and a width: a strip that wide through the points that follow or, with none, a flat
// shape. Paints 1 and 2 lie over 0 and 3.
const norGearTooth = (a: number) => [0, 0.24, 0.5 - Math.cos(a) * 0.48, 0.5 - Math.sin(a) * 0.48, 0.5 + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48];
const norDisc = (c: number, x: number, y: number, r: number, n: number, a = 0) => [c, 0, ...Array.from({ length: n }, (_, i) => [x + r * Math.cos(a + i / n * 2 * Math.PI), y + r * Math.sin(a + i / n * 2 * Math.PI)]).flat()];
const norRect = (c: number, x0: number, y0: number, x1: number, y1: number) => [c, 0, x0, y0, x1, y0, x1, y1, x0, y1];
const NOR_EMBLEMS: readonly (readonly (readonly number[])[])[] = [
  // a harbour crane, a box on its hook
  [[0, 0.09, 0.02, 0.62, 0.98, 0.62], [0, 0.1, 0.26, 0.02, 0.26, 0.6], [0, 0.1, 0.58, 0.02, 0.58, 0.6], [0, 0.07, 0.26, 0.32, 0.58, 0.32], [0, 0.06, 0.08, 0.66, 0.4, 0.95, 0.94, 0.66], [1, 0.05, 0.83, 0.6, 0.83, 0.4], norRect(1, 0.7, 0.16, 0.96, 0.4)],
  // a hook
  [[0, 0.16, 0.5, 0.7, 0.58, 0.52, 0.73, 0.36, 0.68, 0.16, 0.48, 0.08, 0.28, 0.16, 0.22, 0.37], norRect(1, 0.3, 0.66, 0.7, 0.86), [0, 0.1, 0.5, 0.8, 0.5, 1]],
  // an anchor
  [[0, 0.12, 0.5, 0.78, 0.5, 0.1], [1, 0.11, 0.24, 0.66, 0.76, 0.66], [0, 0.13, 0.08, 0.42, 0.2, 0.18, 0.5, 0.07, 0.8, 0.18, 0.92, 0.42], norDisc(0, 0.5, 0.86, 0.14, 4), norDisc(2, 0.5, 0.86, 0.06, 4)],
  // a crate
  [norRect(0, 0.04, 0.08, 0.62, 0.66), [1, 0, 0.04, 0.68, 0.62, 0.68, 0.94, 0.92, 0.36, 0.92], [3, 0, 0.65, 0.08, 0.96, 0.32, 0.96, 0.89, 0.65, 0.66], [2, 0.08, 0.11, 0.15, 0.55, 0.59], [2, 0.08, 0.11, 0.59, 0.55, 0.15]],
  // a gear
  [norGearTooth(0), norGearTooth(Math.PI / 3), norGearTooth(Math.PI * 2 / 3), norDisc(0, 0.5, 0.5, 0.36, 8, 0.39), norDisc(2, 0.5, 0.5, 0.16, 6)],
  // a steaming mug
  [norRect(0, 0.12, 0.04, 0.66, 0.6), [0, 0.1, 0.62, 0.5, 0.88, 0.48, 0.88, 0.2, 0.62, 0.16], [1, 0.08, 0.28, 0.66, 0.2, 0.8, 0.32, 0.97], [1, 0.08, 0.52, 0.66, 0.44, 0.8, 0.56, 0.97]],
  // a fish
  [[0, 0, 0.02, 0.48, 0.2, 0.28, 0.46, 0.22, 0.76, 0.46, 0.76, 0.54, 0.46, 0.78, 0.2, 0.7], [0, 0, 0.7, 0.5, 0.98, 0.2, 0.9, 0.5, 0.98, 0.8], norRect(2, 0.14, 0.52, 0.22, 0.6), [1, 0.07, 0.36, 0.28, 0.3, 0.5, 0.36, 0.72]],
  // a bell
  [[0, 0, 0.1, 0.18, 0.9, 0.18, 0.72, 0.4, 0.28, 0.4], [0, 0, 0.28, 0.4, 0.72, 0.4, 0.7, 0.66, 0.58, 0.84, 0.42, 0.84, 0.3, 0.66], norRect(1, 0.4, 0.02, 0.6, 0.15), [1, 0.12, 0.5, 0.84, 0.5, 0.98], [1, 0.07, 0.24, 0.35, 0.76, 0.35]],
  // a spanner
  [[0, 0.17, 0.24, 0.24, 0.76, 0.76], norDisc(0, 0.77, 0.77, 0.23, 6, 0.26), norDisc(0, 0.23, 0.23, 0.23, 6, 0.26), [2, 0.17, 0.79, 0.79, 1, 1], [2, 0.17, 0.21, 0.21, 0, 0]],
  // a bicycle
  [norDisc(0, 0.22, 0.3, 0.23, 6), norDisc(0, 0.78, 0.3, 0.23, 6), norDisc(2, 0.22, 0.3, 0.15, 4), norDisc(2, 0.78, 0.3, 0.15, 4), [11, 0.07, 0.22, 0.3, 0.38, 0.62, 0.66, 0.62, 0.48, 0.3], [11, 0.07, 0.78, 0.3, 0.64, 0.8, 0.5, 0.82]],
  // a gull on its legs
  [[0, 0, 0.02, 0.44, 0.34, 0.24, 0.6, 0.24, 0.8, 0.44, 0.86, 0.7, 0.62, 0.7], norDisc(0, 0.74, 0.78, 0.16, 6), [1, 0, 0.87, 0.7, 1, 0.72, 0.87, 0.84], norRect(2, 0.74, 0.8, 0.81, 0.87), [13, 0, 0.02, 0.44, 0.24, 0.36, 0.56, 0.38, 0.6, 0.56], [1, 0.06, 0.42, 0.25, 0.42, 0.02], [1, 0.06, 0.56, 0.25, 0.56, 0.02]],
  // a breaking wave
  [[0, 0, 0.02, 0.22, 0.98, 0.22, 0.74, 0.3, 0.6, 0.45, 0.58, 0.62, 0.42, 0.84, 0.21, 0.56, 0.02, 0.4], [0, 0, 0.42, 0.84, 0.58, 0.62, 0.72, 0.64, 0.95, 0.48, 0.87, 0.78, 0.66, 0.93], [1, 0.1, 0.02, 0.06, 0.34, 0.14, 0.66, 0.05, 0.98, 0.13]],
];
const norBoard = (v: number) => NOR_BOARDS[Math.floor(v / NOR_SIGNS) % NOR_BOARDS.length];
const norPaints = (c: number) => { const [a, b] = c === 0xeceff0 ? [0x1f5f9f, 0xc8452e] : c === 0xf0c020 ? [NOR_INK, 0xc8452e] : c === 0x2a3640 ? [0xf0c020, NOR_WHITE] : [NOR_WHITE, 0xf0c020]; return [a, b, c, shade(a, 0.68)]; };
// An emblem `h` m square about (u, y). A paint past 9 lies a layer higher.
function norEmblem(s: Batch, P: NorFace, u: number, y: number, h: number, o: number, k: number, paints: number[]) {
  for (const [c, w, ...q] of NOR_EMBLEMS[k]) {
    const p = c % 10, d = o + (c > 9 ? 0.036 : p === 1 ? 0.012 : p === 2 ? 0.024 : 0), at = q.map((n, i) => (i % 2 ? y : u) + (n - 0.5) * h);
    if (w) norStrip(s, P, at, w * h, d, paints[p]); else norFill(s, P, at, d, paints[p]);
  }
}
// The pieces of a norFront, each on the wall from a to e (u from the front's left) and from y0 to y1, `o` m out.
type NorHung = (s: Batch, w: number, a: number, e: number, y0: number, y1: number, o: number, v: number) => void;
// A sign on the wall with its emblem in the middle: a container's ribbed side between two rails or, by turns, an enamel plate
// with slanted bars.
const norPlate: NorHung = (s, w, a, e, y0, y1, o, v) => {
  a += 0.007; e += 0.007;   // (off the round numbers that walls keep to)
  const P: NorFace = (u, y, d) => [w / 2 - u, y, -o - d], h = y1 - y0, c = norBoard(v), paints = norPaints(c), m = (a + e) / 2, g = h * 0.62, k = v % NOR_SIGNS, box = (k + Math.floor(v / NOR_SIGNS)) % 2 === 0, rim = box ? shade(c, 0.62) : paints[0], q = h * 0.09;
  norQuad(s, P, a, e, y0, y1, 0.08, rim, box ? -1 : NOR_OWN); norQuad(s, P, a + (box ? 0 : q), e - (box ? 0 : q), y0 + q, y1 - q, 0.095, c);
  const n0 = s.mark(); norSolid(s, P, a, e, y0, y1, 0, 0.08, rim, "tulr");
  for (const [p, l] of [[a + q * 1.6, m - g - q], [m + g + q, e - q * 1.6]]) {
    const n = box ? 4 : 2, d = (l - p) / n;
    for (let i = 0; i < n; i++) { const x = p + i * d; if (box) norQuad(s, P, x + d * 0.25, x + d * 0.75, y0 + q * 1.7, y1 - q * 1.7, 0.11, shade(c, 0.76)); else norPoly(s, P, [[x, y0 + q * 2], [x + d * 0.45, y0 + q * 2], [x + d * 0.95, y1 - q * 2], [x + d * 0.5, y1 - q * 2]], 0.11, paints[1]); }
  }
  norEmblem(s, P, m, (y0 + y1) / 2, h * 0.76, 0.11, k, paints); s.fineFrom(n0);
};
// A sign on a steel arm over the pavement with its emblem on both sides: a plate on a crane's hook, a square one
// like a signal flag, or a round one.
const norBlade: NorHung = (s, w, a, _e, y0, y1, o, v) => {
  const k = v % NOR_SIGNS, form = k === 9 ? 1 : Math.floor(v / 5) % 3, x = w / 2 - a + 0.0173, h = y1 - y0, c = norBoard(v), paints = norPaints(c), zm = -o - 0.2 - h / 2, t = 0.03, y = y1 + (form ? 0.05 : 0.34);
  const side = (i: number): NorFace => (u, q, d) => [x + i * (t + d), q, zm - i * u], ym = (y0 + y1) / 2;
  for (const i of [-1, 1]) {
    const P = side(i);
    if (form === 2) { const [, , ...q] = norDisc(0, 0, ym, h / 2, 8, Math.PI / 8); norFill(s, P, q, 0, c); }
    else if (form === 1) norQuad(s, P, -h / 2, h / 2, y0, y1, 0, c);
    else norFill(s, P, [-h * 0.36, y0, h * 0.36, y0, h / 2, y0 + h * 0.2, h / 2, y1 - h * 0.12, 0, y1 + 0.02, -h / 2, y1 - h * 0.12, -h / 2, y0 + h * 0.2], 0, c);
  }
  const n0 = s.mark(); for (const i of [-1, 1]) { norEmblem(s, side(i), 0, form ? ym : ym - h * 0.04, h * (form === 1 ? 0.8 : 0.66), 0.012, k, paints); if (!form) norStrip(s, side(i), [0, y, i * 0.09, y - 0.2, -i * 0.08, y - 0.25], 0.055, -0.01, NOR_SAFE); }
  s.boxFaces(43, x, y, (zm - h * 0.42 - o) / 2, 0.07, 0.07, h * 0.42 - o - zm, NOR_INK); s.fineFrom(n0);
};
// A bulkhead lamp by a door: a lens on a plate behind a steel cage.
const norBulkhead: NorHung = (s, w, a, _e, y0, _y1, o) => {
  const P: NorFace = (u, y, d) => [w / 2 - a + 0.0173 - u, y, -o - d];
  norSolid(s, P, -0.09, 0.09, y0 - 0.16, y0 + 0.16, 0.05, 0.17, 0xffd890, "ftulr", NOR_WARM);
  const n0 = s.mark(); norSolid(s, P, -0.15, 0.15, y0 - 0.23, y0 + 0.23, 0, 0.05, NOR_SAFE, "ftulr");
  for (const q of [-0.08, 0.05]) norSolid(s, P, -0.12, 0.12, y0 + q, y0 + q + 0.03, 0.05, 0.2, NOR_INK, "ftulr"); norQuad(s, P, -0.015, 0.015, y0 - 0.19, y0 + 0.19, 0.215, NOR_INK, -1);
  norSolid(s, P, -0.13, 0.13, y0 + 0.19, y0 + 0.22, 0.05, 0.24, NOR_INK, "ftulr"); s.fineFrom(n0);
};
const NOR_HUNG: readonly (NorHung | null)[] = [null, norPlate, norBlade, norBulkhead];
// (13 mm up, so that no face lies in the plane of a ceiling or a sill, whose heights are round numbers too.)
function norFront(R: { w: number; p: number[] }, s: Batch) {
  for (let i = 0; i < R.p.length; i += 7) { const [k, a, e, y0, y1, o, v] = R.p.slice(i, i + 7); NOR_HUNG[k]?.(s, R.w, a, e, CURB_H + y0 + 0.013, CURB_H + y1 + 0.013, o + 0.02, v); }
}

// ---- behind the pavements ------------------------------------------------------------------------
function norStack(R: NorRow, s: Batch) {
  const { v, len, n } = R;
  for (let x = 1.2 - len / 2; x < len / 2; x += 2.2) pavementObstacle(x, 0, 1.6);
  for (let i = 0; i < n; i++) norCrate(s, i === n - 1 && n > 1 ? (v % 3 - 1) * 1.1 : 0, CURB_H + i * (NOR_HIGH + 0.01), 0, len, NOR_BOX[(v + i * 2 + (i >> 1)) % 6], v + i * 5, false, i < n - 1);
}
// A container on end, with a lit round window.
function norPod(R: NorRow, s: Batch) {
  const { v } = R, b = NOR_WIDE / 2, c = NOR_BOX[v % 6], hi = CURB_H + 6.1, r = { x0: -b, x1: b, z0: -b, z1: b };
  pavementObstacle(0, 0, 1.6);
  for (let i = 0; i < 4; i++) {
    const P = norSide(r, i); norQuad(s, P, 0, NOR_WIDE, CURB_H, hi, 0, c, -1);
    if (i === 2) { norRing(s, P, b, CURB_H + 3.6, 0.55, 0.8, 0.05, [NOR_WHITE], 0, 6.28, 8); norRing(s, P, b, CURB_H + 3.6, 0.02, 0.58, 0.03, [0xffe0a0], 0, 6.28, 8); }
    else if (i) for (const u of [0.5, 1.69]) norQuad(s, P, u, u + 0.25, CURB_H + 0.3, hi - 0.3, 0.02, shade(c, 0.78), -1);
  }
  s.quad([-b, hi, b], [b, hi, b], [b, hi, -b], [-b, hi, -b], shade(c, 0.9), -1);
}

// ---- streets ------------------------------------------------------------------------------------
// A square shaft from half width r0 at y0 to r1 at y1.
function norShaft(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const p = (r: number, y: number, a: number, b: number): NorPt => [x + a * r, y, z + b * r]; s.quad(p(r0, y0, a, b), p(r0, y0, b, -a), p(r1, y1, b, -a), p(r1, y1, a, b), c, tile); }
}
// The streetlight: a yellow mast with black bands, and a floodlight over the road.
function norLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, along = Math.abs(hz - z) > Math.abs(hx - x);
  pavementObstacle(x, z, 0.2);
  norShaft(s, x, z, 0.12, 0.1, 1.5, 7.5, NOR_SAFE); const n0 = s.mark(); norShaft(s, x, z, 0.15, 0.15, CURB_H, 1.5, NOR_INK); norShaft(s, x, z, 0.14, 0.14, 2.1, 2.7, NOR_INK);
  s.box((x + hx) / 2, 7.4, (z + hz) / 2, along ? 0.12 : L, 0.12, along ? L : 0.12, NOR_SAFE); s.fineFrom(n0);
  s.aux.set(0, 0, NOR_WARM); s.box(hx, 7.25, hz, along ? 0.8 : 0.45, 0.2, along ? 0.45 : 0.8, 0xffc070); s.aux.set(0, 0, -1);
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
  draws: Object.fromEntries(Object.entries({ norStack, norPod, norFlags, norGantry, norCrane, norHatch, norShrub, norFront }).map(([k, f]) => [k, (R, g, s) => { if (!DOOR_SPOTS.out) f(R as never, s, g); }])),
  trim: { dock: norDock, warehouse: norStore, lotBuilding: norWorks, stand: norStand },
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
