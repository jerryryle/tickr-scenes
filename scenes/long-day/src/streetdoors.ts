// The entrances of the buildings on street fronts (streetbuild.ts Building.entry): a door flush with the front, up a
// stoop, in a recess or behind a porch, and what leads up to it. entryOf gives an entrance's measures, from which
// drawEntry draws it, the drawers leave room for it, and the history tool gives the crews their way in to the door
// (doorway.ts DoorWay), so what they walk on is what is drawn.
import type { Batch } from "./geom.ts";
import type { Building } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { DoorWay } from "./doorway.ts";
import { DOOR_BACK, lookDoor, SHUTTER } from "./doors.ts";
import { fpart } from "./citykit.ts";
import { CURB_H } from "./grid.ts";
import { frontPt } from "./shapes.ts";
import { hash2 } from "./rng.ts";
import { lerpColor, shade } from "./colour.ts";

export const ENTRY = { flush: 1, stoop: 2, recess: 3, porch: 4, side: 5 };   // (`side`: a high stoop whose steps run along the front, which no crew uses)
export const SE_RISER = 0.17, SE_TREAD = 0.29;
const SE_HALF = [0.55, 0.55, 0.55, 0.55, 0.85, 0.8, 1.25], SE_H = [2.2, 2.3, 2.2, 2.25, 2.35, 2.3, 2.7];   // (a door's half width and height by its look)
export interface Entry {
  kind: number; look: number; steps: number;
  half: number; h: number;     // the door's half width and height
  n: number;                   // its plane, in the frame: behind the front wall's (b.n0) by a recess's depth
  sill: number; top: number;   // its foot, and the top of its frame
  way?: DoorWay;               // the way in to it, for the crews
  lane: number;                // the way's half width: nothing stands in it from the pavement to the door, but the steps themselves
  out: number;                 // how far its steps, porch or cheeks come out from the front wall
  keep: [number, number];      // the stretch of the front (a) it takes, its cheeks, posts and door case included
}
// `entry` is [kind, look, steps, depth]: the look is a doors.ts KerbDoor.look, and the depth (m) a recess's, a porch's or a landing's.
export function entryOf(b: Building): Entry | null {
  if (!b.entry) return null;
  const [kind, look, steps = 0, depth = 0] = b.entry, half = SE_HALF[look], h = SE_H[look], rise = steps * SE_RISER, R = kind === ENTRY.recess ? depth : 0;
  const lane = half + (kind === ENTRY.flush ? 0.1 : 0.22), land = kind === ENTRY.stoop ? Math.max(0.35, depth) : depth, run = land + Math.max(0, steps - 1) * SE_TREAD;
  const sill = CURB_H + rise, side = kind === ENTRY.side, len = steps * SE_TREAD + 2 * lane, left = seLeft(b);
  const way = kind === ENTRY.flush || side ? undefined : { run, rise, land, tread: SE_TREAD, steps, half: lane };
  const wide = lane + (kind === ENTRY.porch ? 0.3 : 0.2);
  return { kind, look, steps, half, h, n: b.n0 + R, sill, top: sill + h + 0.12, way, lane, out: side ? 1.05 : way ? run - R : 0,
    keep: side ? (left ? [b.door + lane - len, b.door + lane + 0.1] : [b.door - lane - 0.1, b.door - lane + len]) : [b.door - wide, b.door + wide] };
}
// (A side stoop comes up from the end of the front with more room.)
const seLeft = (b: Building) => b.door - b.a0 > b.a1 - b.door;
// Whether a building has room for its entrance: on its front, and before it without coming out on the pavement.
export function entryFits(b: Building): boolean {
  const E = entryOf(b);
  const m = (k: 0 | 1) => 0.05 + (b.flank[k] === "street" ? 0.2 : 0);   // (a corner's other front is a little thick)
  return !E || (E.keep[0] >= b.a0 + m(0) && E.keep[1] <= b.a1 - m(1) && E.out <= b.n0 - 0.02);
}
// The opening a recess needs in the front wall and what is behind it: from a0 to a1, up to y1, and `d` deep. drawEntry lines it.
export interface EntryCut { a0: number; a1: number; y1: number; d: number }
export function entryCut(b: Building): EntryCut | null {
  const E = entryOf(b);
  return E && E.kind === ENTRY.recess ? { a0: b.door - E.lane, a1: b.door + E.lane, y1: E.top + 0.22, d: E.n - b.n0 } : null;
}

export interface EntryInk { stone?: number; wood?: number; wall?: number; hood?: boolean; head?: 0 | 1 | 2; headC?: number }   // the steps' colour, the porch's and case's, the recess's lining, whether it has a hood, and a stone surround under a lintel (`head` 1) or a round arch (2), in headC
export function drawEntry(s: Batch, b: Building, ink: EntryInk = {}) {
  const E = entryOf(b); if (!E) return;
  const { side } = b, D = b.door, h = (k: number) => hash2(b.model, k, 0x5e, 77), F = b.n0, L = E.lane, Y = CURB_H, top = E.sill;
  const stone = ink.stone ?? lerpColor(b.wall, 0xc8c0b0, 0.7), wood = ink.wood ?? b.trim, iron = 0x24282a;
  const box = (a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, c: number, faces = "FTLR") => fpart(s, faces, side, a0, a1, y0, y1, n0, n1, c);
  // The door, a little shallower than the one the crews open is drawn over it (doors.ts lookDoor).
  lookDoor(s, { side, a: D, n: E.n, half: E.half, h: E.h, look: E.look, frame: wood, panel: b.accent } as KerbDoor, top, DOOR_BACK);
  // A strip of glass over it.
  const head = E.kind === ENTRY.porch ? 0 : ink.head ?? 0, lit = E.look !== SHUTTER && h(1) < 0.6 && !head, y2 = E.top + (lit ? 0.4 : 0);
  if (lit && E.kind !== ENTRY.recess) { box(D - E.half - 0.087, D + E.half + 0.087, E.top, y2, E.n - 0.015, E.n + 0.01, wood, "FT"); box(D - E.half, D + E.half, E.top + 0.03, y2 - 0.07, E.n - 0.025, E.n - 0.015, 0x2f3c4a, "F"); }
  // The stone round it, or round its recess.
  if (head) {
    const C = entryCut(b), w = C ? L : E.half + 0.087, y = C ? C.y1 : E.top, w2 = L + 0.2, c = ink.headC ?? stone, foot = C ? Y : top;
    for (const k of [-1, 1]) box(Math.min(D + k * w, D + k * w2), Math.max(D + k * w, D + k * w2), foot, y, F - 0.02, F, c, k < 0 ? "FL" : "FR");
    if (head === 1) box(D - w2, D + w2, y, y + 0.32, F - 0.03, F, c, "FTU");
    else {
      const fan = (e: number, r: number, o: number, y0: number, col: number) => {
        const P = [[-1, 0], [-0.75, 0.66], [0, 1], [0.75, 0.66], [1, 0]].map(([u, v]) => { const [x, z] = frontPt(side, D + u * e, F - o); return [x, y0 + v * r, z] as const; }), [ox, oz] = frontPt(side, 0, 0), [nx, nz] = frontPt(side, 0, -1);
        for (let i = 1; i < 4; i++) s.tri(...P[0], ...P[i], ...P[i + 1], col, [nx - ox, 0, nz - oz]);
      };
      fan(w2, 0.78, 0.02, y, c); if (!C) fan(w - 0.06, 0.55, 0.032, y + 0.02, 0x2f3c4a);
    }
  }
  // Steps, each a slab from the wall out, and what stands either side of them.
  const flight = (from: number, land: number, ends = true) => {   // (`from`: the plane of the landing's back)
    for (let k = 0; k < E.steps; k++) box(D - L + 0.012 * k, D + L - 0.012 * k, Y - 0.05, Y + SE_RISER * (E.steps - k), from - land - k * SE_TREAD, from - (k ? land + (k - 1) * SE_TREAD : 0) + (k ? 0.01 : 0), shade(stone, k % 2 ? 0.93 : 1), ends ? "FTLR" : "FT");
  };
  const tread = E.way && E.steps ? F - E.out : F, m = s.mark();
  const rail = (a: number, n0: number, y0: number, n1: number, y1: number) => {   // a flat handrail from (n0, y0) to (n1, y1), and its newel
    const [ax, az] = frontPt(side, a, n0), [bx, bz] = frontPt(side, a, n1);
    s.tri(ax, y0, az, bx, y1, bz, bx, y1 + 0.07, bz, iron, [side < 2 ? 1 : 0, 0, side < 2 ? 0 : 1]); s.tri(ax, y0, az, bx, y1 + 0.07, bz, ax, y0 + 0.07, az, iron, [side < 2 ? 1 : 0, 0, side < 2 ? 0 : 1]);
    s.tri(ax, y0, az, bx, y1, bz, bx, y1 + 0.07, bz, iron, [side < 2 ? -1 : 0, 0, side < 2 ? 0 : -1]); s.tri(ax, y0, az, bx, y1 + 0.07, bz, ax, y0 + 0.07, az, iron, [side < 2 ? -1 : 0, 0, side < 2 ? 0 : -1]);
    box(a - 0.025, a + 0.025, Y - 0.05, y0 + 0.07, n0 - 0.025, n0 + 0.025, iron, "FLR");
  };
  if (E.kind === ENTRY.stoop && E.steps) {
    const cheeks = h(2) < 0.5; flight(F, E.way!.land, !cheeks);
    if (cheeks) for (const k of [-1, 1]) box(D + k * (L + 0.08) - 0.08, D + k * (L + 0.08) + 0.08, Y - 0.05, top + (h(3) < 0.5 ? 0.16 : 0.5), tread, F, shade(stone, 0.88));
    else { const f = s.mark(); for (const k of [-1, 1]) rail(D + k * (L + 0.05), tread + 0.06, Y + 0.85, F, top + 0.85); s.fineFrom(f); }
  }
  if (E.kind === ENTRY.side && E.steps) {
    const left = seLeft(b), q = left ? -1 : 1, e = D + q * L, w0 = F - 1.0;   // (the landing's edge the steps go down from)
    box(D - L, D + L, Y - 0.05, top, w0, F, stone);
    for (let k = 1; k < E.steps; k++) { const x0 = e + q * (k - 1) * SE_TREAD, x1 = e + q * k * SE_TREAD; box(Math.min(x0, x1), Math.max(x0, x1), Y - 0.05, top - k * SE_RISER, w0 + 0.012, F, shade(stone, k % 2 ? 0.93 : 1)); }
    const f = s.mark();
    box(D - L, D + L, top + 0.84, top + 0.9, w0, w0 + 0.04, iron); for (const x of [D - q * (L - 0.03), e - q * 0.03]) box(x - 0.025, x + 0.025, top, top + 0.84, w0 + 0.005, w0 + 0.035, iron);
    s.fineFrom(f);
  }
  if (E.kind === ENTRY.recess) {
    const C = entryCut(b)!, wall = ink.wall ?? shade(b.wall, 0.72), g = E.n;
    if (E.steps) flight(g, E.way!.land, false); else box(C.a0, C.a1, Y - 0.05, Y + 0.012, F + 0.004, g, shade(stone, 0.8), "FT");
    box(C.a0, C.a0 + 0.02, Y, C.y1, F + 0.004, g, wall, "FR"); box(C.a1 - 0.02, C.a1, Y, C.y1, F + 0.004, g, wall, "FL");
    box(C.a0 + 0.02, C.a1 - 0.02, C.y1 - 0.02, C.y1, F + 0.004, g, shade(wall, 0.8), "FU");
    box(C.a0 + 0.02, C.a1 - 0.02, Y, C.y1 - 0.02, g + 0.002, g + 0.05, shade(wall, 0.9), "F");
  }
  if (E.kind === ENTRY.porch) {
    const P = E.way!.land, f = F - P, eave = Math.max(E.top + 0.28, y2 + 0.06), x = L + 0.17;
    if (E.steps) flight(F, P); else box(D - L, D + L, Y - 0.05, Y + 0.02, f, F, stone);
    for (const k of [-1, 1]) {
      if (E.steps) box(Math.min(D + k * L, D + k * (L + 0.28)), Math.max(D + k * L, D + k * (L + 0.28)), Y - 0.05, top - 0.004, f, F, shade(stone, 0.9));
      box(D + k * x - 0.08, D + k * x + 0.08, E.steps ? top - 0.004 : Y, eave, f + 0.03, f + 0.19, wood, "FLR");
    }
    box(D - x - 0.13, D + x + 0.13, eave, eave + 0.2, f - 0.03, F, wood, "FTULR"); box(D - x - 0.09, D + x + 0.09, eave + 0.2, eave + 0.26, f + 0.02, F, b.roof, "FT");
  } else if (ink.hood && !head && E.kind !== ENTRY.recess) {
    const o = Math.min(0.55, b.n0 - 0.05), y = Math.max(y2, E.top) + 0.05;
    if (o > 0.15) { box(D - E.half - 0.2, D + E.half + 0.2, y, y + 0.1, F - o, F, wood, "FTULR"); if (h(4) < 0.5) box(D - E.half - 0.12, D + E.half + 0.12, y + 0.1, y + 0.24, F - o * 0.6, F, shade(wood, 0.92)); }
  }
  // A path over a front garden to the pavement.
  if (E.kind !== ENTRY.side && b.n0 - E.out > 0.4) box(D - L, D + L, Y - 0.03, Y + 0.025, 0.05, b.n0 - E.out - 0.004, shade(stone, 0.86), "T");
  return s.mark() - m;
}

// What is left of t0..t1 along a front outside the stretches in `gaps`, and where in it something r wide to each side of
// t stands clear of them: at t, or in the middle of the longest piece left (null where none is long enough).
export function besides(t0: number, t1: number, gaps: readonly (readonly [number, number])[]): [number, number][] {
  let left: [number, number][] = [[t0, t1]];
  for (const [g0, g1] of gaps) left = left.flatMap(([a, e]): [number, number][] => (g1 <= a || g0 >= e ? [[a, e]] : [[a, g0], [g1, e]])).filter(([a, e]) => e > a);
  return left;
}
export function standClear(t: number, r: number, left: readonly (readonly [number, number])[]): number | null {
  if (left.some(([a, e]) => t - r >= a - 1e-6 && t + r <= e + 1e-6)) return t;
  const [a, e] = left.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x), [0, 0] as const);
  return e - a >= 2 * r ? (a + e) / 2 : null;
}
