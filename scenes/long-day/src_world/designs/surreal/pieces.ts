// What the buildings of Otherwise that stand in a frame of their own (src/kit/surreal.ts owLot) are put together from: walls, windows, arcades, cornices and desks. In such a frame x
// runs along the front, y is up and the front faces +z at z = 0. The ground is at y = PIECE_G.
import type { OwP } from "../../../src/kit/surreal.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { CURB_H } from "../../../src/grid.ts";
import { OW_LAMP, OW_WINDOW, owAxes, owEnds, owIn, owQuad, owTag, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { hash2 } from "../../../src/rng.ts";
import { entryCut } from "../../../src/streetdoors.ts";

export const PIECE_G = CURB_H;
// Draws as on a front, but on the wall at x = `at` that faces -x (`way` -1) or +x (1), of a building `d` deep.
export const pieceFlank = (b: Batch, way: -1 | 1, at: number, d: number, draw: () => void) => owIn(b, way < 0 ? owAxes([at, 0, -d], [0, 0, 1], [0, 1, 0], [-1, 0, 0]) : owAxes([at, 0, 0], [0, 0, -1], [0, 1, 0], [1, 0, 0]), draw);
// Draws as on a front, but on the back wall.
export const pieceBack = (b: Batch, W: number, d: number, draw: () => void) => owIn(b, owAxes([W, 0, -d], [-1, 0, 0], [0, 1, 0], [0, 0, -1]), draw);
// A flat piece facing +z.
export function pieceFlat(b: Batch, x0: number, x1: number, y0: number, y1: number, z: number, c: number, lit = false) {
  const draw = () => owQuad(b, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, [0, 0, 1]); if (lit) owTag(b, OW_WINDOW, draw); else draw();
}
// A piece that stands `out` proud of the wall at z, without its back. From afar it is its front alone.
export function pieceProud(b: Batch, x0: number, x1: number, y0: number, y1: number, z: number, out: number, c: number) { const draw = (mask: number) => b.boxFaces(mask, (x0 + x1) / 2, (y0 + y1) / 2, z + out / 2, x1 - x0, y1 - y0, out, c); draw(16); kitFineIn(b, () => draw(15)); }
// Office windows in upright strips: each bay has a surround, a dark panel and a pane for each floor.
export interface PieceWins { x0: number; x1: number; y0: number; floors: number; high: number; bays: number; trim: number; seed: number; z?: number; wide?: number; panel?: number }
export function pieceStrips(b: Batch, o: PieceWins) {
  const z = o.z ?? 0, w = (o.x1 - o.x0) / o.bays, h = w * (o.wide ?? 0.56) / 2, top = o.y0 + o.floors * o.high, panel = o.panel ?? SURREAL_INK.bronze;
  for (let i = 0; i < o.bays; i++) {
    const x = o.x0 + (i + 0.5) * w; pieceProud(b, x - h - 0.2, x + h + 0.2, o.y0 + 0.2, top - 0.2, z, 0.14, o.trim); pieceFlat(b, x - h, x + h, o.y0 + 0.4, top - 0.4, z + 0.15, panel);
    for (let f = 0; f < o.floors; f++) {
      const y = o.y0 + f * o.high; pieceFlat(b, x - h + 0.1, x + h - 0.1, y + 0.8, y + o.high - 0.45, z + 0.17, SURREAL_INK.pane, hash2(i, f, o.seed, 5) < 0.45);
      kitFineIn(b, () => pieceFlat(b, x - 0.05, x + 0.05, y + 0.8, y + o.high - 0.45, z + 0.19, panel));
    }
  }
}
// Single sash windows, each with its surround, its sill and a hood.
export function pieceSashes(b: Batch, o: PieceWins) {
  const z = o.z ?? 0, w = (o.x1 - o.x0) / o.bays, h = w * (o.wide ?? 0.46) / 2;
  for (let i = 0; i < o.bays; i++) for (let f = 0; f < o.floors; f++) {
    const x = o.x0 + (i + 0.5) * w, y0 = o.y0 + f * o.high + 0.75, y1 = o.y0 + (f + 1) * o.high - 0.45;
    pieceFlat(b, x - h - 0.18, x + h + 0.18, y0, y1 + 0.18, z + 0.08, o.trim); const lit = hash2(i, f, o.seed, 5) < 0.45; pieceFlat(b, x - h, x + h, y0, y1, z + 0.1, lerpColor(SURREAL_INK.pane, o.trim, 0.24), lit);
    pieceProud(b, x - h - 0.32, x + h + 0.32, y1 + 0.18, y1 + 0.34, z, 0.26, o.trim);
    // (Its glass is a shade paler from afar, where the glazing bars are left out.)
    kitFineIn(b, () => { pieceFlat(b, x - h, x + h, y0, y1, z + 0.115, SURREAL_INK.pane, lit); pieceProud(b, x - h - 0.32, x + h + 0.32, y0 - 0.16, y0, z, 0.28, o.trim); pieceFlat(b, x - h, x + h, (y0 + y1) / 2 - 0.075, (y0 + y1) / 2 + 0.075, z + 0.13, o.trim); pieceFlat(b, x - 0.065, x + 0.065, y0, y1, z + 0.13, o.trim); });
  }
}
// Plain windows for a back or a side that nobody was meant to look at.
export function pieceBare(b: Batch, o: PieceWins) {
  const w = (o.x1 - o.x0) / o.bays, h = Math.min(0.62, w * 0.3);
  for (let i = 0; i < o.bays; i++) for (let f = 0; f < o.floors; f++) { const x = o.x0 + (i + 0.5) * w, y = o.y0 + f * o.high; kitFineIn(b, () => pieceFlat(b, x - h - 0.1, x + h + 0.1, y + 0.75, y + o.high - 0.55, 0.03, o.trim)); pieceFlat(b, x - h, x + h, y + 0.9, y + o.high - 0.65, 0.05, SURREAL_INK.pane, hash2(i, f, o.seed, 7) < 0.3); }
}
// A panel of wall with an arched opening through it: the opening's middle, half width and springing height, the wall's thickness, and a ring of dressed stone round the arch.
export function pieceArch(b: Batch, x0: number, x1: number, y0: number, y1: number, mid: number, r: number, spring: number, z: number, thick: number, wall: number, ring: number, inside = wall) {
  pieceFlat(b, x0, mid - r, y0, y1, z, wall); pieceFlat(b, mid + r, x1, y0, y1, z, wall);
  const n = r > 2 ? 14 : 8, at = (i: number, k = r): [number, number] => { const a = Math.PI * i / n; return [mid - Math.cos(a) * k, spring + Math.sin(a) * k]; }, back = z - thick, w = Math.min(0.34, r * 0.24);
  kitFineIn(b, () => { for (const s of [-1, 1]) { const x = mid + s * r; owQuad(b, [x, y0, z], [x, y0, back], [x, spring, back], [x, spring, z], inside, [-s, 0, 0]); pieceProud(b, Math.min(x, x + s * w), Math.max(x, x + s * w), y0, spring, z, 0.07, ring); } });
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i), [cx, cy] = at(i + 1), [ex, ey] = at(i, r + w), [gx, gy] = at(i + 1, r + w);
    owQuad(b, [ax, ay, z], [cx, cy, z], [cx, y1, z], [ax, y1, z], wall, [0, 0, 1]);
    kitFineIn(b, () => { owQuad(b, [ax, ay, z], [cx, cy, z], [cx, cy, back], [ax, ay, back], inside, [mid - (ax + cx) / 2, spring - (ay + cy) / 2, 0]); owQuad(b, [ax, ay, z + 0.07], [cx, cy, z + 0.07], [gx, gy, z + 0.07], [ex, ey, z + 0.07], ring, [0, 0, 1]); });
  }
}
// The wall from x0 to x1 and y0 to y1 with the opening that the building's own entrance needs, whose middle is at `door`. streetdoors.ts drawEntry draws the entrance itself.
export function pieceDoorWall(b: Batch, B: Building, door: number, x0: number, x1: number, y0: number, y1: number, wall: number) {
  const C = entryCut(B); if (!C) { pieceFlat(b, x0, x1, y0, y1, 0, wall); return; }
  const h = (C.a1 - C.a0) / 2, t = Math.min(y1, C.y1); if (door - h > x0) pieceFlat(b, x0, door - h, y0, y1, 0, wall); if (x1 > door + h) pieceFlat(b, door + h, x1, y0, y1, 0, wall); if (y1 > t) pieceFlat(b, door - h, door + h, t, y1, 0, wall);
}
// The spans of a front from x0 to x1 beside a doorway's bay `wide` across at `door`, cut into bays about `bay` wide: [from, to] of each.
export function pieceBays(x0: number, x1: number, bay: number, door?: number, wide = 2.7): [number, number][] {
  const out: [number, number][] = [], cut = (a: number, z: number) => { if (z - a < 1.6) return; const n = Math.max(1, Math.round((z - a) / bay)); for (let i = 0; i < n; i++) out.push([a + (z - a) * i / n, a + (z - a) * (i + 1) / n]); };
  if (door === undefined) cut(x0, x1); else { cut(x0, door - wide / 2); cut(door + wide / 2, x1); } return out;
}
// A ground floor that is an open arcade, its shop windows standing back in the shade. With `door`, the bay there is walled and has the building's entrance.
export function pieceArcade(b: Batch, W: number, high: number, bays: number, wall: number, trim: number, seed: number, o: { deep?: number; d?: number; door?: number; B?: Building } = {}) {
  const y0 = PIECE_G, y1 = y0 + high, deep = o.deep ?? 2.2, d = o.d ?? 11, I = SURREAL_INK, B = pieceBays(0, W, W / bays, o.door), r = Math.min(...B.map(([a, z]) => (z - a) * 0.36), high - 1.9), spring = y1 - 0.75 - r;
  for (const [i, [a, z]] of B.entries()) {
    const x = (a + z) / 2, w = z - a; pieceArch(b, a, z, y0, y1, x, r, spring, 0, 0.6, wall, trim);
    pieceFlat(b, x - w * 0.36, x + w * 0.36, y0 + 0.5, y1 - 0.8, -deep + 0.03, I.bronze); pieceFlat(b, x - w * 0.31, x + w * 0.31, y0 + 0.75, y1 - 1.1, -deep + 0.05, 0x55504a, hash2(i, seed, 9, 9) < 0.8);
  }
  b.boxFaces(39, W / 2, (y0 + y1) / 2, -(d + deep) / 2, W, high, d - deep, 0x837b6c); pieceFlat(b, 0, W, y0, y1, -deep, 0x837b6c); owQuad(b, [0, y0 + 0.01, 0], [W, y0 + 0.01, 0], [W, y0 + 0.01, -deep], [0, y0 + 0.01, -deep], I.flag, [0, 1, 0]);
  for (const x of [0, W - 0.4]) b.span(x, y0, -deep, x + 0.4, y1, -0.02, wall);
  if (o.door !== undefined && o.B) {
    // (The doorway's bay goes back to the inner wall, with a pier's face at each side of it.)
    const p0 = Math.max(0, o.door - 1.35), p1 = Math.min(W, o.door + 1.35); pieceDoorWall(b, o.B, o.door, p0, p1, y0, y1, wall); for (const [x, k] of [[p0, -1], [p1, 1]]) if (x > 0.5 && x < W - 0.5) owQuad(b, [x, y0, 0], [x, y0, -deep], [x, y1, -deep], [x, y1, 0], wall, [k, 0, 0]);
  }
  const ends = o.B ? owEnds(o.B) : [], up = y1 + pieceLift(o.B); pieceBand(b, ends[0] === "party" ? 0.01 : -0.12, ends[1] === "party" ? W - 0.01 : W + 0.12, up - 0.18, up + 0.18, -d, 0.16, trim);
}
// m: how much higher a building's bands lie for the side of the block that it fronts. Round a corner of a block two buildings' bands and cornices reach over the same
// spot, and those of one height would share a plane.
export const pieceLift = (b?: Building) => (b?.side ?? 0) * 0.013;
// A band round a building from z1 before its front to just behind its back at z0. Its top, foot and back go when far off, or its foot alone where `lid` says that the top is seen from over the roofs.
function pieceBand(b: Batch, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, lid = false) {
  z0 -= 0.02; const draw = (mask: number) => b.boxFaces(mask, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c); draw(lid ? 55 : 19); kitFineIn(b, () => draw(lid ? 8 : 44));
}
// A cornice round a flat lead roof.
export function pieceCornice(b: Batch, W: number, y: number, trim: number, d = 11, out = 0.55, ends: readonly string[] = []) {
  // (Towards a neighbour it stops short of the lot's line, since the next cornice may be at the same height.)
  const lo = (o: number) => (ends[0] === "party" ? 0.01 : -o), hi = (o: number) => (ends[1] === "party" ? W - 0.01 : W + o);
  kitFineIn(b, () => pieceBand(b, lo(out * 0.5), hi(out * 0.5), y - 0.75, y - 0.45, -d, out * 0.5, trim)); pieceBand(b, lo(out), hi(out), y - 0.45, y, -d - 0.1, out, trim, true); owQuad(b, [0, y + 0.02, 0], [W, y + 0.02, 0], [W, y + 0.02, -d + 0.4], [0, y + 0.02, -d + 0.4], SURREAL_INK.lead, [0, 1, 0]);
  kitFineIn(b, () => { for (let x = 0.4; x < W - 0.2; x += 0.9) b.boxFaces(27, x, y - 0.62, out * 0.7, 0.36, 0.34, out * 0.5, trim); });
}
// A whole small building: a ground floor with a door and awnings, `floors` above it, a cornice, a hipped roof and chimneys. It returns its height.
export interface PieceHouse { W: number; d: number; ground: number; floors: number; high: number; roof: number; chimney: number; wall: number; trim: number; slate: number; door: number; awning: number; bays: number; seed: number }
export function pieceHouse(b: Batch, o: PieceHouse): number {
  const { W, d } = o, I = SURREAL_INK, y1 = o.ground, y2 = y1 + o.floors * o.high + 0.5, y3 = y2 + o.roof, m = W / 2, wins = (x0: number, x1: number, bays: number, seed: number) => pieceSashes(b, { x0, x1, y0: y1, floors: o.floors, high: o.high, bays, trim: o.trim, seed });
  b.span(0, 0, -d, W, y2 - 0.05, 0, o.wall); b.span(-0.08, -0.03, -d - 0.08, W + 0.08, 0.5, 0.08, I.lead); b.span(-0.1, y1 - 0.3, -d - 0.02, W + 0.1, y1, 0.16, o.trim); pieceCornice(b, W, y2, o.trim, d);
  wins(0.3, W - 0.3, o.bays, o.seed); for (const w of [-1, 1] as const) pieceFlank(b, w, w < 0 ? 0 : W, d, () => { wins(0.6, d - 0.6, 3, o.seed + 2 + w); });
  pieceBack(b, W, d, () => pieceBare(b, { x0: 0.6, x1: W - 0.6, y0: 0.4, floors: o.floors + 1, high: o.high, bays: o.bays, trim: shade(o.wall, 0.86), seed: o.seed + 9 }));
  // The door with its steps, fanlight and awning, and a shop window to each side.
  pieceProud(b, m - 1, m + 1, 0, 3.1, 0, 0.2, o.trim); pieceFlat(b, m - 0.7, m + 0.7, 0.2, 2.35, 0.21, o.door); pieceFlat(b, m - 0.7, m + 0.7, 2.45, 2.9, 0.21, I.pane, true); pieceFlat(b, m - 0.03, m + 0.03, 0.2, 2.35, 0.23, o.trim);
  b.span(m - 1.1, 0, 0, m + 1.1, 0.18, 0.7, o.trim);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? 0.7 : m + 1.5, x1 = s < 0 ? m - 1.5 : W - 0.7; pieceProud(b, x0 - 0.15, x1 + 0.15, 0.6, 2.75, 0, 0.12, I.bronze); pieceFlat(b, x0, x1, 0.8, 2.6, 0.13, I.pane, true);
    owQuad(b, [x0 - 0.2, 3.0, 0.05], [x1 + 0.2, 3.0, 0.05], [x1 + 0.2, 2.5, 1.2], [x0 - 0.2, 2.5, 1.2], o.awning, [0, 1, 0.4]); owQuad(b, [x0 - 0.2, 2.98, 0.05], [x1 + 0.2, 2.98, 0.05], [x1 + 0.2, 2.48, 1.2], [x0 - 0.2, 2.48, 1.2], o.awning, [0, -1, -0.4]); pieceFlat(b, x0 - 0.2, x1 + 0.2, 2.25, 2.5, 1.2, o.awning);
  }
  // The roof's four slopes, a dormer or two, and the chimneys with their pots.
  const t = Math.min(W, d) * 0.3, lo: OwP[] = [[-0.3, y2, 0.3], [W + 0.3, y2, 0.3], [W + 0.3, y2, -d - 0.3], [-0.3, y2, -d - 0.3]], hi: OwP[] = [[t, y3, -t], [W - t, y3, -t], [W - t, y3, -d + t], [t, y3, -d + t]], out: OwP[] = [[0, 0.5, 1], [1, 0.5, 0], [0, 0.5, -1], [-1, 0.5, 0]];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; owQuad(b, lo[i], lo[n], hi[n], hi[i], o.slate, out[i]); }
  owQuad(b, hi[0], hi[1], hi[2], hi[3], I.lead, [0, 1, 0]);
  if (o.roof > 1.8) for (const x of [W * 0.3, W * 0.7]) { b.span(x - 0.65, y2 + 0.2, -2.4, x + 0.65, y2 + 1.7, -0.5, o.trim); pieceFlat(b, x - 0.42, x + 0.42, y2 + 0.45, y2 + 1.45, -0.48, I.pane, true); b.span(x - 0.8, y2 + 1.7, -2.5, x + 0.8, y2 + 1.88, -0.35, o.slate); }
  if (o.chimney > 0) for (const x of [t + 0.1, W - t - 0.1]) for (const z of [-t - 0.1, -d + t + 0.1]) {
    const c = o.chimney; b.span(x - 0.85, y3 - 0.9, z - 0.55, x + 0.85, y3 + c - 0.75, z + 0.55, I.rose); b.span(x - 1, y3 + c - 0.95, z - 0.7, x + 1, y3 + c - 0.7, z + 0.7, o.trim);
    for (const e of [-0.5, 0, 0.5]) b.cyl(x + e, y3 + c - 0.35, z, 0.19, 0.7, 0xa0674a, 8);
  }
  return y3 + o.chimney;
}
// A strip of pavement along a front that is not on the ground: its flags, their joints, a kerb and two lamps.
export function piecePavement(b: Batch, W: number, d: number, out: number) {
  const I = SURREAL_INK; b.span(-0.3, -0.35, -d, W + 0.3, 0, out, I.flag); b.span(-0.35, -0.4, out, W + 0.35, 0.02, out + 0.25, I.kerb); kitFineIn(b, () => { for (let x = 1.5; x < W; x += 1.7) owQuad(b, [x, 0.01, 0.1], [x + 0.07, 0.01, 0.1], [x + 0.07, 0.01, out], [x, 0.01, out], 0x7d796d, [0, 1, 0]); });
  pieceLamp(b, W * 0.18, 0, out - 0.35); pieceLamp(b, W * 0.82, 0, out - 0.35);
}
export function pieceLamp(b: Batch, x: number, y: number, z: number) {
  const I = SURREAL_INK.iron; b.cyl(x, y + 0.3, z, 0.17, 0.6, I, 8); b.cyl(x, y + 2, z, 0.075, 3.4, I, 6); b.box(x, y + 3.7, z, 0.4, 0.07, 0.4, I); owTag(b, OW_LAMP, () => b.box(x, y + 4.0, z, 0.42, 0.55, 0.42, 0xd8d2bc)); b.cone(x, y + 4.42, z, 0.42, 0.3, I, 4, 0, Math.PI / 4);
}
// A desk whose clerk sits on its -x side, with a lamp, papers and the chair.
export function pieceDesk(b: Batch, x: number, z: number) {
  const I = SURREAL_INK; b.span(x - 0.45, 0.72, z - 0.95, x + 0.45, 0.82, z + 0.95, I.wood); for (const e of [-0.72, 0.72]) b.span(x - 0.38, 0, z + e - 0.2, x + 0.38, 0.72, z + e + 0.2, I.umber);
  b.boxTop(x - 0.05, 0.85, z + 0.05, 0.4, 0.03, 0.55, I.chalk); b.box(x + 0.15, 0.95, z - 0.55, 0.36, 0.26, 0.42, 0x2b2d31);
  b.cyl(x + 0.2, 1.02, z + 0.7, 0.035, 0.4, I.bronze, 5); owTag(b, OW_LAMP, () => b.cone(x + 0.2, 1.28, z + 0.7, 0.24, 0.24, 0xd8c79a, 8));
  b.box(x - 0.95, 0.46, z, 0.46, 0.07, 0.48, I.umber); b.box(x - 1.19, 0.8, z, 0.06, 0.62, 0.48, I.umber); kitFineIn(b, () => { for (const [e, g] of [[-0.2, -0.2], [-0.2, 0.2], [0.2, -0.2], [0.2, 0.2]]) b.box(x - 0.95 + e, 0.22, z + g, 0.06, 0.44, 0.06, I.umber); });
}
