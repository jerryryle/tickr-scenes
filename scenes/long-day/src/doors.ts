// A frontage's entrance doors as the chunks draw them (entranceDoor), the painted doors on a wall
// that a door spot must clear, and the doors' leaves and windows (city.ts kerbDoors finds the doors).
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { SK_INK, SK_PAPER } from "./city-sketch/sketch-style.ts";
import { SK_DOOR_WIN, SK_WIDE_DOOR_WIN } from "./city-sketch/sketch-trades.ts";
import { FACADE_KINDS, FACADE_TILE, PAINTED_DOORS } from "./facadetiles.ts";
import { WHIMSY_PORTHOLE } from "./city-whimsy/whimsy-buildings-town.ts";
import { CURB_H } from "./grid.ts";
import { CT } from "./palette.ts";
import { shade } from "./colour.ts";
import { AWNING_T, AWNING_Y, DOOR_GLASS, DOOR_WIN, WIDE_DOOR_WIN, fpart, fspan } from "./citykit.ts";

// `plain`: a container's cargo doors (locking bars, no windows or light). `wide`: a service door's
// two leaves (set as it is made: a door widened over a painted one keeps its single leaf). `base`:
// the ground it stands on (in a hill town its lot's pad, ground.ts; 0 elsewhere), which `y` and
// every other height of the door are measured from, so its sill stands at base + (y ?? CURB_H).
// `kerb`: how far out along the normal from the door's foot the kerb's edge is (m), its setback
// behind the sidewalk (n) plus the sidewalk's width. The crew step up over that edge (crew.ts kerbLine).
export interface KerbDoor { side: number; a: number; n: number; x: number; z: number; nx: number; nz: number; frame: number; panel: number; half: number; h: number; plain: boolean; wide: boolean; base: number; kerb: number; y?: number; way?: DoorWay; look?: number }   // (y: its sill, when not at the kerb's height)   // world centre of its foot, outward normal, colours, half width and height

// The way in to a door that does not stand flush on the pavement: up a stoop, through a recess in the front, or
// across a porch. The crew go straight along it, `half` either side of the door's middle, from its **mouth**, the
// end of it on the pavement. From the door out (m): a level landing at the sill, `rise` over the pavement, as far as `land`;
// then `steps` risers, the first at the landing's edge and the others `tread` apart; and level ground to the mouth, `run` from the door.
export interface DoorWay { run: number; rise: number; land: number; tread: number; steps: number; half: number }
// Something wheeled or led goes over the steps on a ramp that a crew mate brings out of the doorway (rampAt),
// from the landing's edge down to the pavement, no steeper than this.
const PLANK_SLOPE = 0.36;
export const wayPlank = (w: DoorWay) => Math.max((w.steps - 1) * w.tread + 0.12, w.rise / PLANK_SLOPE);
// The mate backs out of the door and down the steps, drawing the ramp out after them by its foot; crouches to set the
// foot down; and walks back in up it. Taking it in, they walk down it, turn round, and do the first two backwards.
// `out` and `y` are from the door and over the pavement (m).
const RAMP_PULL = 0.95, RAMP_WALK = 1.25, RAMP_LOWER = 1, RAMP_RISE = 0.5, RAMP_TURN = 0.7;   // (m/s, then s)
const RAMP_HOLD_Y = 0.7, RAMP_ARMS = 0.3, RAMP_IN = -0.6;   // the foot's height in the mate's hands, how far it is from them, and where they are out of sight inside
export interface RampPose {
  top: [number, number]; foot: [number, number];   // the ramp's ends (out, y)
  mate: number | null;                             // how far out the mate is (null: indoors)
  turn: number;                                    // which way they face: 0 the door, 1 the street
  gone: number;                                    // how far they have walked, forwards (negative: backwards)
  walking: boolean; onRamp: boolean; hold: number; // (hold: how far their hands are on its foot)
}
const rampEnds = (w: DoorWay) => {
  const run = wayPlank(w), len = Math.hypot(run, w.rise), end = w.land + run + RAMP_ARMS;
  // (A ramp too short to reach the landing from the hands trails from them.)
  const topY = (y: number) => Math.max(w.rise, y - 0.7 * len), reach = (y: number) => Math.sqrt(len * len - (y - topY(y)) ** 2);
  return { topY, reach, end, gap: end - w.land - reach(RAMP_HOLD_Y) };
};
export function rampLens(w: DoorWay) {
  const d = rampEnds(w).end - RAMP_IN, pull = d / RAMP_PULL, walk = d / RAMP_WALK;
  return { pull, walk, lay: pull + RAMP_LOWER + RAMP_RISE + walk, take: walk + RAMP_TURN + RAMP_RISE + RAMP_LOWER + pull };
}
// `t` seconds into laying it, or into taking it in.
export function rampAt(w: DoorWay, taking: boolean, t: number): RampPose {
  const { topY, reach, end, gap } = rampEnds(w), { pull, walk, take } = rampLens(w), d = end - RAMP_IN;
  const held = (mate: number, low: number, hold: number, gone: number): RampPose => {
    const walking = low === 0 && hold === 1, y = (wayHeight(w, mate, false, true) + RAMP_HOLD_Y) * (1 - low), ty = topY(y);
    const out = walking ? mate - gap : w.land + reach(y);
    return { top: [out - reach(y), ty], foot: [out, y], mate, turn: 0, gone, walking, onRamp: false, hold };
  };
  if (taking && t > walk + RAMP_TURN) return { ...rampAt(w, false, pull + RAMP_LOWER + RAMP_RISE - (t - walk - RAMP_TURN)) };
  if (!taking && t < pull) { const u = THREE.MathUtils.clamp(t / pull, 0, 1), k = u * u * (3 - 2 * u); return held(RAMP_IN + d * k, 0, 1, -d * k); }
  if (!taking && t < pull + RAMP_LOWER) return held(end, THREE.MathUtils.smoothstep(t - pull, 0, RAMP_LOWER), 1, 0);
  const s = taking ? Math.min(d, t * RAMP_WALK) : Math.max(0, t - pull - RAMP_LOWER - RAMP_RISE) * RAMP_WALK, laid = held(end, 1, 0, s);
  if (!taking && s === 0) return { ...laid, hold: 1 - THREE.MathUtils.smoothstep(t - pull - RAMP_LOWER, 0, RAMP_RISE) };
  const mate = taking ? RAMP_IN + s : end - s;
  return { ...laid, mate: (taking ? t < take : s < d) ? mate : null, turn: taking ? 1 - THREE.MathUtils.smoothstep(t - walk, 0, RAMP_TURN) : 0, walking: s < d, onRamp: true };
}
// How far out the mouth is, with the ramp out or without it.
export const wayMouth = (w: DoorWay | undefined, plank: boolean) => (!w ? 0 : plank && w.rise > 0 ? Math.max(w.run, w.land + wayPlank(w)) : w.run);
// How high over the pavement the way is `out` from the door: its treads, or the ramp; and for someone's body going
// up the steps, the line along the foot of the risers, over which each foot is lifted onto its tread (crew.ts feetOnKerb).
export function wayHeight(w: DoorWay, out: number, plank: boolean, body = false): number {
  if (!(w.rise > 0)) return 0;
  if (plank) return w.rise * Math.max(0, Math.min(1, 1 - (out - w.land) / wayPlank(w)));
  if (body) return w.rise * Math.max(0, Math.min(1, (w.land + (w.steps - 1) * w.tread - out) / (w.steps * w.tread)));
  let y = 0;
  for (let k = 0; k < w.steps; k++) if (out < w.land + k * w.tread) y += w.rise / w.steps;
  return y;
}

// The wall quads in a batch's vertices whose tile paints a door (PAINTED_DOORS): corners (a, b) in
// plan, foot ay and top y1, and its tile coordinates u0..u1 across, v0..v1 up.
export interface DoorWall { ax: number; ay: number; az: number; bx: number; bz: number; y1: number; u0: number; u1: number; v0: number; v1: number; pd: readonly [number, number, number] }
export function paintedDoorWalls(v: ReturnType<Batch["view"]>): DoorWall[] {
  const { pos, aux, count } = v, out: DoorWall[] = [];
  if (!aux) return out;
  // (A wall is six vertices, the first three its corners (0,0), (1,0), (1,1); primitives' aux.z < 0.)
  for (let i = 0; i < count;) {
    const k = i * 3, tile = aux[k + 2];
    if (tile < 0) { i++; continue; }
    i += 6;
    const pd = PAINTED_DOORS[tile % FACADE_KINDS];
    if (pd) out.push({ ax: pos[k], ay: pos[k + 1], az: pos[k + 2], bx: pos[k + 3], bz: pos[k + 5], y1: pos[k + 7], u0: aux[k], u1: aux[k + 3], v0: aux[k + 1], v1: aux[k + 7], pd });
  }
  return out;
}
// A door the facade paints where the real one goes (a house's front door, a shop's, a lobby's:
// PAINTED_DOORS) would show beside or behind it. Find the nearest on the same wall's ground floor
// (in `walls`, in the block's tile's coordinates, origin (ox, oz) in the world) within REACH of
// the real door, and move the real door over it, big enough to hide it: kept inside the
// painted door's bay where it fits, so it covers no more of the next bay's window than it must.
// (How far beyond the real door's frame a painted one still reads as a second door beside it.)
export const REACH = 1.5;
export function overPaintedDoor(walls: DoorWall[], d: KerbDoor, fp: FacePt, ox: number, oz: number): KerbDoor {
  const sill = doorSill(d), F = d.half + 0.1;   // (F: the frame's half width)
  let best: PaintedDoor | null = null;
  for (const p of paintedDoorsAlong(walls, d, fp, ox, oz)) {
    if (p.r < -F - REACH || p.l > F + REACH) continue;
    if (!best || Math.abs(p.l + p.r) < Math.abs(best.l + best.r)) best = p;
  }
  if (!best) return d;
  const { l, r, top, b0, b1 } = best, G = Math.max(F, (r - l) / 2 + 0.03), pc = (l + r) / 2;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const lo = Math.max(r - G, b0 + G), hi = Math.min(l + G, b1 - G);
  const c = lo <= hi ? clamp(pc, lo, hi) : clamp(pc, r - G, l + G);
  const a = d.a + c, P = fp(d.side, a, d.n);
  return { ...d, a, x: P.x, z: P.z, half: G - 0.1, h: Math.max(d.h, top - sill - 0.1) };
}
// The doors painted on the ground floor of door d's wall (in `walls`): each one's span l..r along
// the frontage from d's middle, its bay's b0..b1, and the height of its top.
export type FacePt = (side: number, a: number, n: number) => { x: number; z: number };
export interface PaintedDoor { l: number; r: number; top: number; b0: number; b1: number }
export function paintedDoorsAlong(walls: DoorWall[], d: KerbDoor, fp: FacePt, ox: number, oz: number): PaintedDoor[] {
  const P0 = fp(d.side, d.a, d.n), P1 = fp(d.side, d.a + 1, d.n), cx = P0.x - ox, cz = P0.z - oz;
  const tl = Math.hypot(P1.x - P0.x, P1.z - P0.z) || 1, tx = (P1.x - P0.x) / tl, tz = (P1.z - P0.z) / tl;
  const along = (x: number, z: number) => (x - cx) * tx + (z - cz) * tz;
  const sill = doorSill(d), out: PaintedDoor[] = [];
  for (const { ax, ay, az, bx, bz, y1, u0, u1, v0, v1, pd } of walls) {
    const wx = bx - ax, wz = bz - az, wl = Math.hypot(wx, wz);
    if (wl < 0.01 || u1 <= u0 || v1 <= v0) continue;
    // Facing the street as the door does, in its plane, with a row of tiles at its sill.
    if ((-wz * d.nx + wx * d.nz) / wl < 0.95 || Math.abs((ax - cx) * d.nx + (az - cz) * d.nz) > 0.2) continue;
    const fh = (y1 - ay) / (v1 - v0), j = Math.ceil(v0 - 1e-6), yb = ay + (j - v0) * fh;
    if (j >= v1 || Math.abs(yb - sill) > 0.4) continue;
    const top = yb + fh * (1 - pd[2] / FACADE_TILE);
    const at = (u: number) => { const s = (u - u0) / (u1 - u0); return along(ax + wx * s, az + wz * s); };
    for (let m = Math.floor(u0); m < u1; m++) {
      const p0 = at(m + pd[0] / FACADE_TILE), p1 = at(m + pd[1] / FACADE_TILE), q0 = at(m), q1 = at(m + 1);
      const l = Math.min(p0, p1), r = Math.max(p0, p1);
      if (m + pd[1] / FACADE_TILE <= u0 || m + pd[0] / FACADE_TILE >= u1) continue;   // (the tile's door is off this piece of wall)
      out.push({ l, r, top, b0: Math.min(q0, q1), b1: Math.max(q0, q1) });
    }
  }
  return out;
}
// A door's sill, its world height.
export const doorSill = (d: KerbDoor) => d.base + (d.y ?? CURB_H) + (d.way?.rise ?? 0);
// (How many numbers citykit.ts doorSpot records for a door.)
export const SPOT = 16;
// A front door on the wall: frame, panel with a window, a step and a light over it. A wide service
// door: two leaves with a window each, a flush sill for the forklift instead of the step. Drawn
// over its base (the caller's frame lifts it there); `foot`, at or under 0, is how far below it the
// step's foot reaches, down to a pavement that falls away beside it.
export function entranceDoor(s: Batch, d: KerbDoor, foot = 0) {
  const side = d.side, a = d.a, n = d.n, frame = d.frame, panel = d.panel, H = d.half, DH = d.h, wide = d.wide;
  const y0 = CURB_H;
  // (A themed city's may be its own: ThemeBuild.kerbDoor.)
  if (CT?.kerbDoor?.(s, d)) return;
  if (d.look || d.way) { lookDoor(s, d, CURB_H + (d.way?.rise ?? 0)); return; }
  fspan(s, side, a - H - 0.087, a + H + 0.087, y0, y0 + DH + 0.12, n - 0.06, n + 0.01, frame);   // (a cm short of a wall's end it may be set against, and off the round places a neighbour's front stands at: shared planes flicker)
  fspan(s, side, a - H, a + H, y0, y0 + DH, n - 0.09, n - 0.05, panel);
  if (d.plain) {
    // Cargo doors: four locking bars with their cams (inside the doorway's own depth, so they go
    // with the leaves when it opens: FrontDoorFx), no windows, no light.
    for (const k of [-0.62, -0.22, 0.22, 0.62]) fspan(s, side, a + k * H - 0.025, a + k * H + 0.025, y0 + 0.15, y0 + DH - 0.15, n - 0.1, n - 0.09, 0x8d9296);
    fspan(s, side, a - 0.025, a + 0.025, y0, y0 + DH, n - 0.1, n - 0.09, shade(panel, 0.6));
    return;
  }
  if (wide) {
    fspan(s, side, a - 0.03, a + 0.03, y0, y0 + DH, n - 0.1, n - 0.09, shade(panel, 0.6));                        // the leaves' meeting line
    const W = WIDE_DOOR_WIN;
    for (const k of [-1, 1]) fspan(s, side, a + k * H / 2 - W.w / 2, a + k * H / 2 + W.w / 2, y0 + W.y - W.h / 2, y0 + W.y + W.h / 2, n - 0.1, n - 0.09, DOOR_GLASS);
    fspan(s, side, a - H, a + H, y0, y0 + 0.035, n - 0.14, n, 0x9d9a91);                                          // sill (above a garden path's top: shared planes flicker)
  } else {
    const W = DOOR_WIN;
    fspan(s, side, a - H + W.inset, a + H - W.inset, y0 + W.y - W.h / 2, y0 + W.y + W.h / 2, n - 0.1, n - 0.09, DOOR_GLASS);   // window
    fspan(s, side, a - H - 0.25, a + H + 0.25, foot, y0 + 0.03, n - 0.5, n, 0x9d9a91);                 // step (above a garden path's top: shared planes flicker)
  }
  // (Off a shop's awning, 3.3 to 3.42 m up, over a door made tall to hide a painted one: just
  // under it where the door leaves room, else just over it.)
  let ly = y0 + DH + 0.3;
  if (ly + 0.15 > y0 + AWNING_Y && ly < y0 + AWNING_Y + AWNING_T) ly = y0 + (DH + 0.12 + 0.15 <= AWNING_Y ? AWNING_Y - 0.15 : AWNING_Y + AWNING_T + 0.02);
  fspan(s, side, a - 0.12, a + 0.12, ly, ly + 0.15, n - 0.2, n + 0.02, 0x2a2b2e);                          // light (its back in the wall, off the wall's plane, which a marquee's and a cornice's backs share)
}
// A door with leaves of its own (KerbDoor.look), or at the end of a way in: its frame, its leaves with a pane each, and a
// strip of glass over them. What leads up to it is its building's (streetdoors.ts), and so is any light.
//   0 a panel with a window   1 a sheet of glass in a rail   2 a panel with a tall pane   3 a panel with a low light at its head
//   4 a pair of glass leaves  5 a pair of panelled leaves     6 a shutter that rolls up
export const DOOR_PAIR = (look = 0) => look === 4 || look === 5, SHUTTER = 6;
// (`y0`: its sill. `back`: how much further back into the wall it is drawn, as the building's own, behind the one the crews open.)
export function lookDoor(s: Batch, d: KerbDoor, y0: number, back = 0) {
  const { side, a, frame, panel, half: H, h: DH } = d, n = d.n + back, e = back ? 0.012 : 0, two = kerbDoorLeaves(d, false) === 2, W = doorWindow(d, false, false);
  fpart(s, "FTLR", side, a - H - 0.087 + e, a + H + 0.087 - e, y0, y0 + DH + 0.12 - e, n - 0.06, d.n + 0.01, frame);
  fpart(s, "F", side, a - H, a + H, y0 + 0.004, y0 + DH, n - 0.09, n - 0.05, panel);
  if (d.look === SHUTTER) { for (let y = 0.3; y < DH - 0.1; y += 0.42) fpart(s, "F", side, a - H + 0.03, a + H - 0.03, y0 + y, y0 + y + 0.05, n - 0.1, n - 0.09, shade(panel, 0.72)); return; }
  if (two) fpart(s, "F", side, a - 0.025, a + 0.025, y0 + 0.004, y0 + DH, n - 0.1, n - 0.09, shade(panel, 0.6));
  if (W) for (const k of two ? [-1, 1] : [0]) fpart(s, "F", side, a + k * H / 2 - W.w / 2, a + k * H / 2 + W.w / 2, y0 + W.y - W.h / 2, y0 + W.y + W.h / 2, n - 0.1, n - 0.09, W.color);
}
// How a kerb door looks to FrontDoorFx as the city draws it, in the style given (the stop's city's,
// or the stage's). kerbDoorLeaves gives its leaves: two on a wide door, and on a sketch city's cargo
// door, which skKerbDoor draws as a wide one. kerbDoorPanel gives its panel's colour, which is paper
// in the sketch city. doorWindow gives the window on each leaf, or null when it has none: in the
// middle of the leaf at height y over the sill, w wide and h tall, in `color`, and either round (a
// porthole w across, its glass in a ring of `ring`: WHIMSY_PORTHOLE) or square.
export interface LeafWindow { y: number; w: number; h: number; color: number; round: boolean; ring: number }
export function kerbDoorLeaves(d: KerbDoor, sketch: boolean) { return d.wide || DOOR_PAIR(d.look) || (sketch && d.plain) ? 2 : 1; }
export function kerbDoorPanel(d: KerbDoor, sketch: boolean) { return sketch ? SK_PAPER : d.panel; }
export function doorWindow(d: KerbDoor, whimsy: boolean, sketch: boolean): LeafWindow | null {
  const P = WHIMSY_PORTHOLE, two = kerbDoorLeaves(d, sketch) === 2;
  if (whimsy && !d.plain) return { y: P.y, w: 2 * P.r, h: 2 * P.r, color: P.glass, round: true, ring: P.ring };
  if (sketch) return two ? { ...SK_WIDE_DOOR_WIN, color: SK_INK, round: false, ring: 0 } : { y: SK_DOOR_WIN.y, w: 2 * (d.half - SK_DOOR_WIN.inset), h: SK_DOOR_WIN.h, color: SK_INK, round: false, ring: 0 };
  if (d.plain || d.look === SHUTTER) return null;
  const pane = (y: number, h: number, w: number): LeafWindow => ({ y, h, w, color: DOOR_GLASS, round: false, ring: 0 });
  if (d.look === 1) return pane(d.h / 2 + 0.08, d.h - 0.44, 2 * d.half - 0.24);
  if (d.look === 2) return pane(1.45, 1.05, 2 * d.half - 0.5);
  if (d.look === 3) return pane(d.h - 0.33, 0.3, 2 * d.half - 0.36);
  if (d.look === 4) return pane(d.h / 2 + 0.06, d.h - 0.4, d.half - 0.2);
  if (d.look === 5) return pane(1.55, 0.85, d.half - 0.3);
  return two ? { ...WIDE_DOOR_WIN, color: DOOR_GLASS, round: false, ring: 0 } : { y: DOOR_WIN.y, w: 2 * (d.half - DOOR_WIN.inset), h: DOOR_WIN.h, color: DOOR_GLASS, round: false, ring: 0 };
}

