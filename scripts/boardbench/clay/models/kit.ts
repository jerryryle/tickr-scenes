import { type V2, type V3 } from "../tool/field";
import { Model } from "../tool/model";
import { arch, at, ball, dry, facing, loft, rect, slab, tube, turnY, turnZ, type Outline, type Shape } from "../tool/shapes";
import { C } from "./palette";

// What the street's buildings share: walls, windows, doors, shop fronts and awnings.

export type Side = "front" | "left" | "right" | "back";
export const SIDES: Side[] = ["front", "right", "back", "left"];
export const TURN: Record<Side, number> = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
/** Puts a shape made at the origin, facing +z, on a wall. */
export type Spot = (s: Shape) => Shape;
/** `u` along the wall, `y` up and `out` from the axis at (cx, cz); `turn` is which way the wall faces. */
export const spot = (turn: number, u: number, y: number, out: number, tilt = 0, cx = 0, cz = 0): Spot =>
  (s) => at(turnY(at(tilt ? turnZ(s, tilt) : s, u, y, out), turn), cx, 0, cz);
export const spread = (n: number, step: number): number[] => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);

/** A wall standing in the ground. `rows` are the heights that need a ring of points, for lumps and for the crease under what lies on it. */
export const wall = (w: number, h: number, d: number, r = 0.22, rows = [0.2, h * 0.4, h * 0.7, h - 0.26], cuts: V2 = [4, 3]): Shape =>
  at(slab(w, h + 0.1, d, r, { bottom: false, edge: 0.14, rows: rows.map((y) => y + 0.1), cuts }), 0, -0.1, 0);

export interface Win { w?: number; h?: number; frame?: number; pane?: number; arch?: boolean; sill?: number | false; bar?: number; wall?: number }
/**
 * A window: a fat frame pressed on the wall, a pane sunk in it and a sill rolled under it. Under half are lit. A collar of the
 * wall's own clay (`wall`) is smeared up round the frame: it holds the dark crease, which a flat wall has no points for.
 */
export function window(m: Model, to: (tilt: number) => Spot, key: number[], o: Win): void {
  const roll = m.dice(...key), jit = (a: number) => (roll() * 2 - 1) * a, { frame = C.cream, sill = frame, bar = 0.08 } = o;
  const w = (o.w ?? 0.36) * (1 + jit(0.09)), h = (o.h ?? 0.46) * (1 + jit(0.08)), pane = o.pane ?? (roll() < 0.42 ? C.lamp : C.pane), glow = pane === C.lamp, put = to(jit(0.075));
  const shape = (g: number): Outline => (o.arch ? arch(w + g * 2, h + g * 2, 6) : rect(w + g * 2, h + g * 2, 0.05 + g * 0.5, { bend: [1, 0] }));
  const solid = put(facing(loft(shape(bar), [[0, -0.05], [0, 0.1]])));
  if (o.wall !== undefined) m.add(dry(put(facing(loft(shape(bar + 0.06), [[0, -0.02], [0.07, 0.012]], { hollow: "open" })))), o.wall, { only: "near", lumps: 0, against: solid });
  m.add(put(facing(loft(shape(bar), [[0, -0.26], [0.012, 0.085], [bar - 0.012, 0.075], [bar, 0.02]], { hollow: "open" }))), frame, { only: "near", lumps: 0.3 });
  m.add(put(facing(loft(shape(0.01), [[0, 0.035]], { bottom: false, top: 0.05 }))), pane, { glow, only: "near", lumps: 0 });
  if (sill !== false) m.add(put(tube([[-w / 2 - 0.1, -h / 2 - bar, 0.07], [w / 2 + 0.1, -h / 2 - bar, 0.07]], 0.066, 0.066, { sides: o.arch ? [7, 5] : [5, 4] })), sill, { only: "near", lumps: 0.3 });
  const flat = (g: number): Outline => rect(w + g * 2, h + g * 2, 0.05, { bend: [0, 0] });
  m.add(put(facing(loft(flat(bar), [[0, -0.26], [0.015, 0.1]], { bottom: false }))), frame, { only: "far", lumps: 0 });
  m.add(put(facing(loft(flat(0), [[0, 0.125]], { bottom: false }))), pane, { glow, only: "far", lumps: 0 });
}
/** A window on a flat wall, `u` along it and `y` up, the wall's face `out` from the middle. */
export function win(m: Model, side: Side, u: number, y: number, out: number, o: Win): void {
  const roll = m.dice(u, y, TURN[side], 1);
  window(m, (tilt) => spot(TURN[side], u + (roll() - 0.5) * 0.04, y + (roll() - 0.5) * 0.06, out, tilt), [u, y, TURN[side]], o);
}
/** A window on a wall `out` from (cx, cz) that faces `turn`, `u` along it. */
export const winTurned = (m: Model, turn: number, u: number, y: number, out: number, cx: number, cz: number, o: Win): void =>
  window(m, (tilt) => spot(turn, u, y, out, tilt, cx, cz), [turn, u, y], o);
/** A window on a round wall of radius r about (cx, cz), which curves away from a collar. */
export const winRound = (m: Model, turn: number, y: number, r: number, cx: number, cz: number, o: Win): void => winTurned(m, turn, 0, y, r, cx, cz, o);
/** A shop window: one wide pane in a fat frame, always lit. */
export const shop = (m: Model, u: number, y: number, out: number, w: number, h: number, frame: number, wall: number): void =>
  win(m, "front", u, y, out, { w, h, frame, pane: C.lamp, bar: 0.085, wall });

export function door(m: Model, u: number, out: number, color: number, o: { w?: number; h?: number; frame?: number; arch?: boolean; side?: Side; wall?: number }): void {
  const { w = 0.42, h = 0.78, frame = C.cream, side = "front" } = o, put = spot(TURN[side], u, h / 2, out);
  if (side === "front") m.front ??= { x: u, z: out + 0.125, w, h, panel: color, frame };
  const shape = (g: number): Outline => (o.arch === false ? rect(w + g * 2, h + g * 2, 0.06, { bend: [1, 0] }) : arch(w + g * 2, h + g * 2)), flat = (g: number) => rect(w + g * 2, h + g * 2, 0.05, { bend: [0, 0] });
  const jamb = put(facing(loft(shape(0.09), [[0, -0.26], [0.012, 0.075], [0.1, 0.065]], { bottom: false })));
  if (o.wall !== undefined) m.add(dry(put(facing(loft(shape(0.15), [[0, -0.02], [0.07, 0.012]], { hollow: "open" })))), o.wall, { only: "near", lumps: 0, against: jamb });
  m.add(jamb, frame, { only: "near", lumps: 0.3 });
  m.add(put(facing(loft(shape(0), [[0, 0.06], [0.03, 0.125]], { bottom: false }))), color, { only: "near", lumps: 0.3 });
  m.add(put(ball(w * 0.3, 0, 0.15, 0.045, 0.045, 0.045, [4, 4])), C.mustard, { only: "near", lumps: 0 });
  m.add(put(facing(loft(flat(0.09), [[0, -0.26], [0, 0.08]], { bottom: false }))), frame, { only: "far", lumps: 0 });
  m.add(put(facing(loft(flat(0), [[0, 0.11]], { bottom: false }))), color, { only: "far", lumps: 0 });
}

/** Fat strips of two colours side by side, sloping out over the pavement, each with a round drooping end. */
export function awning(m: Model, u: number, y: number, out: number, w: number, n: number, a: number, b: number): void {
  const s = w / n;
  for (let i = 0; i < n; i++) {
    const x = u - w / 2 + s * (i + 0.5), droop = (m.dice(x, y)() - 0.5) * 0.06;
    const path: V3[] = [[x, y + 0.02, out - 0.06], [x, y - 0.2, out + 0.36], [x, y - 0.4 + droop, out + 0.45]];
    m.add(tube(path, s * 0.6, s * 0.52, { sides: [6, 3], every: 1 }), i % 2 ? b : a, { lumps: 0.4 });
  }
}
