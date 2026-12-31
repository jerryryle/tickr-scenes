// Building types: the four landmarks of the Returns. They are the house of three gravities, the gateway over the road, the mill that feeds its own wheel and the tower that comes apart.
// Each is drawn in its lot's frame (src/kit/surreal.ts owLot). The gateway and the mill are pictures that hold from wherever the eye is, whose points surreal-moving.ts puts in their places.
import type { SbDraw } from "../common/blocks.ts";
import type { OwM, OwP } from "../../../src/kit/surreal.ts";
import type { Batch } from "../../../src/geom.ts";
import { shade } from "../../../src/colour.ts";
import { OW_FALL, OW_FLOOD, OW_GATE, OW_MILL, OW_ROOM, OW_SHRINK, OW_SKY, OW_CLOUD, OW_WATER, OW_WAYS, OW_WHEEL, OW_WINDOW, owAxes, owDigit, owDot, owEase, owEnds, owEven, owIn, owLot, owMod, owMul, owOn, owCross, owPart, owQuad, owShift, owSize, owSolid, owTag, owTrack, owTurn, owUnit, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { hash2 } from "../../../src/rng.ts";
import { drawEntry } from "../../../src/streetdoors.ts";
import { PIECE_G, pieceBack, pieceBare, pieceCornice, pieceDoorWall, pieceFlank, pieceFlat, pieceProud, pieceSashes } from "./pieces.ts";

const LAND_INK = { stone: 0xbdb49e, pale: 0xe2d9c2, mid: 0x968d78, dark: 0x5a5244, bronze: 0x4a4234, umber: 0x63504a, wood: 0x6b5138 };

// ---- the house of three gravities ----------------------------------------------------------------
// A hall open to the street like a doll's house, where down is the floor for some people, a side wall for others and the ceiling for the rest. Its four long surfaces are all furnished alike. A stair
// fills each corner with a rise as long as its tread, so that what is a tread to people on one surface is a riser to people on the next, and a walker climbs it from one down into the other.
const HALL = { w: 7, h: 5.25, d: 7, steps: 8, step: 0.32, front: -1.95, back: -6.2, rise: 0.25, tread: 0.4, flight: 7, door: -3.1, high: 2.2, table: -4.6 };   // m: half its width and height, and its depth; a corner stair's steps; z of the lane over those and of the flights on the back wall; a flight's steps; where a surface's two doors are along it, and z of its table
const HALL_UP = HALL.rise * HALL.flight, HALL_FOOT = HALL.high - 0.8 - HALL.tread * HALL.flight;
// The surfaces in order round the hall: the way along each, its up, and its distance and half length from the middle.
const HALL_FACES = [
  { ax: 1, ay: 0, ux: 0, uy: 1, off: 5.25, half: 7, ink: 0xc9925c }, { ax: 0, ay: 1, ux: -1, uy: 0, off: 7, half: 5.25, ink: 0x7f8a94 },     // the floor, and the right wall
  { ax: -1, ay: 0, ux: 0, uy: -1, off: 5.25, half: 7, ink: 0x8d6a5e }, { ax: 0, ay: -1, ux: 1, uy: 0, off: 7, half: 5.25, ink: 0x7f8a94 },   // the ceiling, and the left wall
];
const HALL_TINT = [0xdeba94, 0xb4b8b7, 0xbca89b, 0xb4b8b7];   // the pale tone of each, for the treads that are level with it
// Surface f as a frame: s along it from its middle, h over it, and z.
const hallFrame = (f: number): OwM => { const F = HALL_FACES[f]; return owAxes([-F.ux * F.off, -F.uy * F.off, 0], [F.ax, F.ay, 0], [F.ux, F.uy, 0], [0, 0, 1]); };
const hallFace = (s: Batch, P: OwP[], n: OwP, c: number) => { for (let i = 1; i + 1 < P.length; i++) s.tri(...P[0], ...P[i], ...P[i + 1], c, n, true); };
// A stair on surface f from s0 on: n steps, the last `last` m deep, between z0 and z1. Its faces share their corners, since a corner in the middle of another's edge lets a dotted line through.
function hallSteps(s: Batch, f: number, s0: number, tread: number, rise: number, n: number, last: number, z0: number, z1: number, side: number) {
  for (let i = 0; i < n; i++) {
    const a = s0 + tread * i, c = a + (i === n - 1 ? last : tread), h = rise * (i + 1), g = rise * i;
    hallFace(s, [[a, h, z0], [a, h, z1], [c, h, z1], [c, h, z0]], [0, 1, 0], HALL_TINT[f]); hallFace(s, [[a, g, z0], [a, g, z1], [a, h, z1], [a, h, z0]], [-1, 0, 0], HALL_TINT[(f + 1) % 4]);
    for (const z of [z0, z1]) hallFace(s, [[c, 0, z], ...(i ? [[a, 0, z] as OwP] : []), [a, g, z], [a, h, z], [c, h, z]], [0, 0, z === z1 ? 1 : -1], side);
  }
  const c = s0 + tread * (n - 1) + last; hallFace(s, [[c, 0, z0], [c, 0, z1], [c, rise * n, z1], [c, rise * n, z0]], [1, 0, 0], HALL_TINT[(f + 3) % 4]);
}
function hallInside(s: Batch) {
  const W = HALL.w, H = HALL.h, D = HALL.d, trim = 0xf6f0e0, dark = 0x2a2624, wood = 0x6a4630;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const x = -W + i * 2, y = -H + j * 2.1; hallFace(s, [[x, y, -D], [x + 2, y, -D], [x + 2, y + 2.1, -D], [x, y + 2.1, -D]], [0, 0, 1], 0xc9b48e); }
  for (let f = 0; f < 4; f++) owIn(s, hallFrame(f), () => {
    // (Each surface is laid in tiles, so that the lamp's light can fall off across them.)
    const F = HALL_FACES[f], n = Math.round(F.half), w = F.half / n; for (let i = -n; i < n; i++) for (let j = 0; j < 4; j++) hallFace(s, [[i * w, 0, -j * D / 4], [(i + 1) * w, 0, -j * D / 4], [(i + 1) * w, 0, -(j + 1) * D / 4], [i * w, 0, -(j + 1) * D / 4]], [0, 1, 0], (i + j) % 2 ? F.ink : shade(F.ink, 0.86));
    hallSteps(s, f, F.half - HALL.steps * HALL.step, HALL.step, HALL.step, HALL.steps, HALL.step, HALL.front - 1, HALL.front + 1, 0xbab2a0); hallSteps(s, f, HALL_FOOT, HALL.tread, HALL.rise, HALL.flight, HALL.tread + 1.6, HALL.back - 0.75, HALL.back + 0.75, 0xa8a190);
    for (const [q, h] of [[HALL.door, 0], [HALL.high, HALL_UP]]) { s.boxFaces(23, q, h + 1.175, -D + 0.06, 1.5, 2.35, 0.12, trim); s.boxFaces(23, q, h + 1.075, -D + 0.08, 1.1, 2.15, 0.16, dark); }
    // A table and two stools, and a tree in a pot.
    const t = -0.2, z = HALL.table, p = -HALL.high + (f % 2 ? -1 : 0.2); s.span(t - 0.7, 0.72, z - 0.45, t + 0.7, 0.82, z + 0.45, wood); s.span(t - 0.1, 0, z - 0.1, t + 0.1, 0.72, z + 0.1, wood); for (const k of [-1, 1]) s.span(t + k * 1.1 - 0.2, 0, z - 0.2, t + k * 1.1 + 0.2, 0.45, z + 0.2, wood);
    s.span(p - 0.3, 0, -3.7, p + 0.3, 0.5, -3.1, 0xb9573a); s.cone(p, 1.45, -3.4, 0.55, 1.9, 0x3d6b45, 7);
  });
}
// One footfall: the middle of the sole, its up, the way it points, the hip's height over it, and the walker's own up, which goes from one surface's to the next one's on a corner stair.
interface HallFall { at: OwP; up: OwP; on: OwP; hip: number; lean: OwP }
const HALL_HIP = 0.95, HALL_BEAT = 0.5, HALL_HOLD = 1.2, HALL_BONE = 0.45, HALL_APART = 0.11, HALL_STRIDE = 0.58;   // m; s between footfalls; for how many of those a foot stays planted; m: each bone of a leg, a foot's distance from the middle, and the stride on the flat
function hallFall(f: number, q: number, h: number, z: number, along = 1, out = 0): HallFall { const F = HALL_FACES[f], up: OwP = [F.ux, F.uy, 0]; return { at: [F.ax * q + F.ux * (h - F.off), F.ay * q + F.uy * (h - F.off), z], up, on: [F.ax * along, F.ay * along, out], hip: HALL_HIP, lean: up }; }
// The front lane at z: once round the hall over the corner stairs. The lower half of a stair is climbed on the treads of the surface it leaves and the upper half on those of the next.
function hallRound(z: number): HallFall[] {
  const out: HallFall[] = [], N = HALL.steps, t = HALL.step;
  for (let f = 0; f < 4; f++) {
    const g = (f + 1) % 4, F = HALL_FACES[f], G = HALL_FACES[g], a = -F.half + t * (N - 0.5), n = Math.round(-2 * a / HALL_STRIDE); for (let i = 1; i < n; i++) out.push(hallFall(f, a - 2 * a * i / n, 0, z));
    for (let i = 0; i < N; i++) { const p = i < N / 2 ? hallFall(f, F.half - t * (N - i - 0.5), t * (i + 1), z) : hallFall(g, -G.half + t * (i + 0.5), t * (N - i), z), k = owEase((i + 0.5) / N) * Math.PI / 2; out.push({ ...p, lean: [F.ux * Math.cos(k) + G.ux * Math.sin(k), F.uy * Math.cos(k) + G.uy * Math.sin(k), 0] }); }
  }
  return out;
}
// The back lane on surface f: out of the door at its foot, up the flight a tread to a footfall, and in at the raised door.
function hallClimb(f: number): HallFall[] {
  const z = HALL.back, d = HALL.door, e = HALL.high, u = HALL_UP;
  return [hallFall(f, d, 0, z - 1.35, 0, 1), hallFall(f, d, 0, z - 0.8, 0, 1), hallFall(f, d + 0.15, 0, z - 0.3, 0.7, 0.7), hallFall(f, d + 0.6, 0, z), hallFall(f, d + 1.2, 0, z), ...Array.from({ length: HALL.flight }, (_, i) => hallFall(f, HALL_FOOT + HALL.tread * (i + 0.5), HALL.rise * (i + 1), z)),
    hallFall(f, e - 0.5, u, z), hallFall(f, e - 0.08, u, z - 0.25, 0.7, -0.7), hallFall(f, e, u, z - 0.8, 0, -1), hallFall(f, e, u, z - 1.35, 0, -1)];
}
const hallBackward = (L: HallFall[]): HallFall[] => L.map((p) => ({ ...p, on: [-p.on[0], -p.on[1], -p.on[2]] as OwP })).reverse();
// The lanes: the way round, the same the other way a little behind it, and the flights of the floor and the ceiling, and of the walls. `lift` is how much higher than 7 cm a foot swings from each footfall, in steps of 3 cm, by which it
// clears the stairs, and `low` how many cm the hips sink over each, by which a leg reaches its foot. (Both are digits in base 36.)
const HALL_LANES = [
  { beats: 80, lift: "00000000000000033553300000000000335533000000000000000003355330000000000033553300", low: "mi88888888888lrrrjffimmmh88888gqqqjffimmmi88888888888grrrjffimmmh88888gqqqjffimm" },
  { beats: 80, lift: "33553300000000000335533000000000000000003355330000000000033553300000000000000000", low: "rrjffimmmd88888lqqqjffimmmi88888888888grrrjffimmmh88888gqqqjffimmmi88888888888gr" },
  { beats: 20, lift: "00000000002000000000", low: "799krrriiiiii999" }, { beats: 20, lift: "00020000000000000000", low: "778fggggglllc997" },
];
interface HallSole { p: OwP; X: OwP; U: OwP }
// The frames of a walker's seven parts at a beat of the lane: each leg's thigh, shin and shoe, and all that stands on the hips.
function hallPose(L: HallFall[], beats: number, lift: string, beat: number): OwM[] {
  const at = (n: number) => { const m = owMod(n, beats); return m < L.length ? L[m] : L[m - L.length < (beats - L.length) / 2 ? L.length - 1 : 0]; };
  const plant = (n: number): HallSole => { const p = at(n), X = owUnit(p.on); return { p: owOn(p.at, owCross(X, p.up), owMod(n, 2) ? HALL_APART : -HALL_APART), X, U: p.up }; };
  const mix = (a: OwP, c: OwP, u: number) => owOn(owOn([0, 0, 0], a, 1 - u), c, u), square = (X: OwP, U: OwP) => owUnit(owOn(X, U, -owDot(X, U)));
  // A foot a share t of the way from footfall n to the one after next. It goes up before it goes on, or on before down.
  const swing = (n: number, t: number): HallSole => {
    const a = plant(n), c = plant(n + 2), V = owUnit(owOn(a.U, c.U, 1)), D = owOn(c.p, a.p, -1), h = owDot(D, V), on = h > 0.02 ? owEase((t - 0.15) / 0.85) : h < -0.02 ? owEase(t / 0.85) : owEase(t), up = h > 0 ? owEase(t * 2.2) : 1 - owEase((1 - t) * 2.2), k = owEase((t - 0.15) / 0.7), U = owUnit(mix(a.U, c.U, k));
    return { p: owOn(owOn(a.p, D, on), V, h * (up - on) + (0.07 + 0.03 * owDigit(lift, owMod(n, beats))) * Math.sin(Math.PI * t)), U, X: square(mix(a.X, c.X, k), U) };
  };
  const feet = [0, 1].map((side) => { const n = Math.floor((beat - side) / 2 + 1e-6) * 2 + side, t = beat - n; return t <= HALL_HOLD ? plant(n) : swing(n, (t - HALL_HOLD) / (2 - HALL_HOLD)); });
  // The hip goes over the footfalls along a smooth curve (a quadratic B-spline), over each at the middle of its stance.
  const w = beat - HALL_HOLD / 2 + 0.5, n = Math.floor(w), k = w - n; let p: OwP = [0, 0, 0], X: OwP = [0, 0, 0], U: OwP = [0, 0, 0], hip = 0; for (const [i, q] of [(1 - k) * (1 - k) / 2, 0.5 + k - k * k, k * k / 2].entries()) { const F = at(n - 1 + i); p = owOn(p, F.at, q); X = owOn(X, F.on, q); U = owOn(U, F.lean, q); hip += F.hip * q; }
  U = owUnit(U); return hallBody(owOn(p, U, hip), square(X, U), U, feet);
}
function hallBody(hip: OwP, X: OwP, U: OwP, feet: HallSole[]): OwM[] {
  const Z = owCross(X, U), out: OwM[] = [], B = HALL_BONE;
  for (const [i, f] of feet.entries()) {
    const h = owOn(hip, Z, i ? HALL_APART : -HALL_APART), ankle = owOn(owOn(f.p, f.U, 0.08), f.X, -0.05), d = owOn(ankle, h, -1), l = Math.min(Math.hypot(...d), 2 * B - 1e-4), D = owUnit(d), knee = owOn(owOn(h, D, l / 2), owUnit(owOn(X, D, -owDot(X, D))), Math.sqrt(Math.max(0, B * B - l * l / 4)));
    for (const [a, c] of [[h, knee], [knee, ankle]]) { const Y = owUnit(owOn(a, c, -1)), F = owUnit(owCross(Y, Z)); out.push(owAxes(owOn(owOn([0, 0, 0], a, 0.5), c, 0.5), F, Y, owCross(F, Y))); }
    out.push(owAxes(f.p, f.X, f.U, owCross(f.X, f.U)));
  }
  out.push(owAxes(hip, X, U, Z)); return out;
}
function hallPart(s: Batch, part: number, who: number) {
  const legs = 0x2c2c34, hair = 0x17130f; owTag(s, OW_ROOM, () => owEven(s, () => {
    if (part === 6) { s.box(0, 0.26, 0, 0.32, 0.66, 0.48, [0x22242a, 0x5a2a28, 0x2c2e34, 0x24324a, 0x3a3d44, 0x22242a][who % 6]); s.box(0.02, 0.71, 0, 0.26, 0.26, 0.24, [0xd9a57c, 0x9a6440, 0xe8c09a][who % 3]); s.box(-0.02, 0.86, 0, 0.3, 0.1, 0.28, hair); }
    else if (part % 3 === 2) s.box(0, 0.045, 0, 0.26, 0.09, 0.12, hair); else if (part % 3) s.box(0, 0, 0, 0.15, HALL_BONE + 0.04, 0.15, legs); else s.box(0, 0, 0, 0.19, HALL_BONE + 0.06, 0.18, legs);
  }, (_x, _y, _z, nx, ny) => ny > 0.5 ? 1 : nx > 0.5 ? 0.92 : 0.76));
}
export const landHall: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, w = HALL.w, H = HALL.h, D = HALL.d, y = 0.8 + H, x1 = W / 2, y1 = y + H + 0.6, back = -D - 0.7, stone = b.wall, pale = 0xd6cdb6, dim = 0x8f8772;
  owLot(b, s, W, () => owIn(s, owShift(W / 2, PIECE_G, -0.8), () => {
    // The building round the hall: plain side walls, a deep frame to the open front with a pilaster at each side, a cornice, and an attic storey set back over it.
    for (const k of [-1, 1]) { s.span(k * (w + 0.12), 0, back, k * x1, y1, 0, stone); s.span(k * w, 0, 0, k * x1, y1, 0.35, pale); s.span(k * (w - 0.06), 0, 0.3, k * (x1 + 0.12), 0.7, 0.55, dim); s.span(k * (w - 0.06), y1 - 0.5, 0.3, k * (x1 + 0.12), y1, 0.55, pale); }
    s.span(-w - 0.12, 0, -b.d + 0.8, w + 0.12, y1, -D - 0.12, stone); s.span(-w - 0.12, y + H + 0.12, -D - 0.12, w + 0.12, y1, 0, stone); s.span(-w - 0.12, 0, -D - 0.12, w + 0.12, y - H - 0.12, 0, dim); if (b.d - 0.8 > -back) for (const k of [-1, 1]) s.span(k * (w + 0.12), 0, -b.d + 0.8, k * x1, y1, back, stone);
    s.span(-w, y + H, 0, w, y1 - 0.01, 0.34, pale); s.span(-w, 0, 0, w, y - H, 0.34, dim); s.span(-3, 0, 0.34, 3, (y - H) / 2, 0.75, dim); s.span(-x1 - 0.35, y1, -b.d + 0.6, x1 + 0.35, y1 + 0.4, 0.75, pale); s.span(-x1 + 0.4, y1 + 0.4, -b.d + 1.6, x1 - 0.4, y1 + 1.5, -0.6, stone); s.span(-x1 + 0.2, y1 + 1.5, -b.d + 1.4, x1 - 0.2, y1 + 1.75, -0.4, LAND_INK.bronze);
    // (Its side windows are as high as two storeys, and light after dark.)
    const ends = owEnds(b); for (const k of [0, 1] as const) if (ends[k] !== "party") for (const u of [-1.7, -3.85, -6]) { const q = k ? 1 : -1; s.span(q * x1, 1.1, u - 0.72, q * (x1 + 0.1), 9.7, u + 0.72, pale); owTag(s, OW_WINDOW, () => s.span(q * x1, 1.4, u - 0.48, q * (x1 + 0.14), 9.4, u + 0.48, SURREAL_INK.pane)); for (const v of [4, 6.7]) s.span(q * x1, v, u - 0.48, q * (x1 + 0.18), v + 0.16, u + 0.48, LAND_INK.bronze); }
    owIn(s, owShift(-W / 2, 0, 0.8), () => pieceBack(s, W, b.d, () => pieceBare(s, { x0: 1, x1: W - 1, y0: 0.5, floors: 3, high: 3.7, bays: 5, trim: shade(stone, 0.86), seed: b.model })));
    // The hall is lit once and for all by a lamp in its middle.
    owIn(s, owShift(0, y, 0), () => {
      owTag(s, OW_ROOM, () => owEven(s, () => hallInside(s), (px, py, pz, nx, ny, nz) => { const q = -2.2 - pz, l = Math.hypot(px, py, q); return 0.46 + 0.62 * Math.max(0, (-nx * px - ny * py + nz * q) / l) * Math.min(1, 6 / l) + 0.1 * Math.max(0, nz); }));
      // Five go round one way and two the other way behind them, two keep to each surface's flight, and one stands at each table. All of it repeats every 40 s.
      const on = hash2(b.model, 1, 0x3d, 0x71) * 80; let who = 0;
      const walker = (lane: number, f: number, start: number) => {
        const { beats, lift, low } = HALL_LANES[lane], me = who++;
        const T = owTrack(`hall${lane}-${f}`, 7, beats * 5, (u) => { const L = lane === 0 ? hallRound(HALL.front + 0.4) : lane === 1 ? hallBackward(hallRound(HALL.front - 0.4)) : f % 2 ? hallBackward(hallClimb(f)) : hallClimb(f); return hallPose(L.map((p, i) => ({ ...p, hip: HALL_HIP - owDigit(low, i) / 100 })), beats, lift, u * beats); });
        for (let p = 0; p < 7; p++) owPart(s, T, p, beats * HALL_BEAT, (start + on) / beats, () => hallPart(s, p, me));
      };
      for (let i = 0; i < 5; i++) walker(0, 0, i * 16.37); for (let i = 0; i < 2; i++) walker(1, 0, i * 40.4 + 5.6); for (let f = 0; f < 4; f++) for (const k of [0, 1]) walker(2 + f % 2, f, f * 2.7 + k * 10);
      for (let f = 0; f < 4; f++) {
        const p = hallFall(f, 1.9 - (f % 2) * 0.2, 0, HALL.table, -1), Z = owCross(p.on, p.up), sole = (k: number): HallSole => ({ p: owOn(p.at, Z, k * HALL_APART), X: p.on, U: p.up }); for (const [i, M] of hallBody(owOn(p.at, p.up, HALL_HIP + 0.01), p.on, p.up, [sole(-1), sole(1)]).entries()) owIn(s, M, () => hallPart(s, i, 15 + f));
      }
    });
  }));
  owSolid(b, y1);
};

// ---- the gateway -----------------------------------------------------------------------------------
// Three beams that meet at right angles, each lying over the next. Its three faces are alike, and each runs along the outer half of one beam and then along the inner half of the next. They are given
// in a frame where the triangle has equal sides, its middle is at 0 and its outer edges are 1 away, and the beams are `w` wide in all.
function gateTriangle(w: number): [number, number][][] {
  const N = [Math.PI / 2, -Math.PI / 6, -Math.PI * 5 / 6].map((a) => [Math.cos(a), Math.sin(a)]);
  // Where side i's line and side k's cross: line 2 is a beam's outer edge, 1 its middle and 0 its inner edge.
  const cross = (i: number, a: number, k: number, c: number): [number, number] => { const [p, q] = [N[(i + 3) % 3], N[(k + 3) % 3]], [d, e] = [1 - (2 - a) * w / 2, 1 - (2 - c) * w / 2], det = p[0] * q[1] - p[1] * q[0]; return [(d * q[1] - p[1] * e) / det, (p[0] * e - d * q[0]) / det]; };
  return [0, 1, 2].map((k) => [cross(k, 1, k + 1, 0), cross(k - 1, 2, k, 1), cross(k - 1, 1, k, 2), cross(k, 2, k + 1, 1), cross(k + 1, 1, k + 2, 0), cross(k + 1, 0, k + 2, 0)]);
}
// The lodge of the gateway stands on a corner lot, and the gateway spans the street beside it, for who drives past the lodge towards the crossing. Its picture is a gate of two posts, and the lintel between them is the
// top beam of an impossible triangle that hangs point down in the opening. The triangle's other two beams are really far down the road and more than 17 m up. As the eye comes near they fold up into the lintel, and
// a plain gate is left. The near post stands on this side of the crossing and the other on its far side, yet the lintel meets both squarely.
export const landGate: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = LAND_INK, C = SURREAL_INK, H = PIECE_G + 10.4, ends = owEnds(b), left = ends[0] === "street", out = 9 + b.n0;
  owLot(b, s, W, (door) => {
    s.boxFaces(35, W / 2, (PIECE_G + H) / 2, -d / 2, W, H - PIECE_G, d, b.wall); pieceDoorWall(s, b, door, 0, W, PIECE_G, H, b.wall); s.span(-0.06, PIECE_G + 3.4, -d - 0.05, W + 0.06, PIECE_G + 3.7, 0.16, C.chalk); pieceCornice(s, W, H + 0.3, C.chalk, d, 0.55, owEnds(b));
    pieceSashes(s, { x0: 0.4, x1: W - 0.4, y0: 3.8, floors: 2, high: 3.1, bays: 2, trim: C.chalk, seed: b.model }); const sw = door > W / 2 ? [0.7, door - 1.3] : [door + 1.3, W - 0.7]; pieceProud(s, sw[0] - 0.15, sw[1] + 0.15, 0.9, 3, 0, 0.12, C.chalk); pieceFlat(s, sw[0], sw[1], 1.05, 2.85, 0.14, C.pane, true);
    for (const k of [0, 1] as const) if (ends[k] !== "party") pieceFlank(s, k ? 1 : -1, k ? W : 0, d, () => pieceSashes(s, { x0: 0.4, x1: d - 0.4, y0: 0.5, floors: 3, high: 3.2, bays: 3, trim: C.chalk, seed: b.model + k })); pieceBack(s, W, d, () => pieceBare(s, { x0: 0.5, x1: W - 0.5, y0: 0.5, floors: 3, high: 3.2, bays: 2, trim: shade(b.wall, 0.86), seed: b.model + 3 }));
    // (In the gateway's own frame x is the way driven, from the crossing's edge, and z is to the side of the road that the lodge is on or, on the left, away from it.)
    owIn(s, left ? owMul(owShift(0, 0, out), owTurn("y", Math.PI)) : owShift(W, 0, out), () => owPart(s, owTrack("gateway", 1, 1, () => [owShift(0, 0, 0)], true, OW_WAYS.gate), 0, 3600, 0, () => owEven(s, () => {
      const G = OW_GATE, side = left ? 1 : -1, z0 = 7.05, zm = 8.5, z1 = 9.95, up = G.y + 0.4, R = -1.5, w = 0.62;
      // A flat piece from its corners [relief towards the eye, y, z], seen from both sides.
      const face = (P: number[][], ink: number, part: number) => { const Q = P.map(([, y, z]) => [G.x, y, z * side]), A = P.map(([r]) => [r, part]); s.poly(Q, A, ink, OW_FLOOD); s.poly([...Q].reverse(), [...A].reverse(), ink, OW_FLOOD); };
      face([[0, 0, -z1], [R, 0, -zm], [R, up, -zm], [0, up, -z1]], I.pale, 1); face([[R, 0, -zm], [0, 0, -z0], [0, up, -z0], [R, up, -zm]], I.dark, 1); face([[0, 0, z0], [R, 0, zm], [R, up, zm], [0, up, z0]], I.mid, 0); face([[R, 0, zm], [0, 0, z1], [0, up, z1], [R, up, zm]], I.dark, 0);
      // (The triangle's sides of equal length are pulled to the gate's breadth and to its own height.)
      const cut = Math.sqrt(3) - w / 2 / Math.sqrt(3), top = G.y + 2.6, tall = (2.6 + G.tip) / (3 - w * 0.75), wide = (z1 + 0.35) / cut; for (const [k, P] of gateTriangle(w).entries()) face(P.map(([u, v]) => [0, top - (1 - v) * tall, u * wide]), [I.mid, I.dark, I.pale][k], 2);
    })));
  });
  owSolid(b, H); drawEntry(s, b, { stone: C.chalk, wood: C.bronze, wall: shade(b.wall, 0.8) });
};

// ---- the mill --------------------------------------------------------------------------------------
// It is modelled in its own frame, x to the viewer's right, y up and -z away, and drawn as a picture in which a metre away counts as OW_MILL.K up. Its channel is level in the model but for a small drop at each
// corner, and runs away from the viewer in four legs. In the picture its end stands right above its start, and there its water falls onto the wheel. The picture's plane turns about the pool's middle to face the eye.
function millFigure(s: Batch) {
  const I = LAND_INK, L = 8.2, D = Math.sqrt(0.5), K = OW_MILL.K, wide = 1.25, base = 2.5, drop = 0.42, rim = 0.62, thick = 0.55, pool = -1.6, w = 0.24;
  // (Wound to face the viewer, as the picture has it.)
  const poly = (P: number[][], uv: number[][] | null, ink: number, k: number, tag = OW_FLOOD) => { let a = 0; for (const [i, p] of P.entries()) { const q = P[(i + 1) % P.length]; a += p[0] * (q[1] - K * q[2]) - q[0] * (p[1] - K * p[2]); } s.poly(a < 0 ? [...P].reverse() : P, uv && a < 0 ? [...uv].reverse() : uv, k === 1 ? ink : shade(ink, k), tag); };
  // An upright block on a base of four corners about c, drawn without its foot and its far sides. The top is light, the side to the left is in the sun and the side to the right in shade.
  const block = (c: number[], a: number, q: number, y0: number, y1: number, ink: number) => {
    const at = (u: number, v: number, y: number) => [c[0] + (u - v) * D, y, c[1] - (u + v) * D];   // (u along the legs that go right, v along those that go left)
    poly([at(-a, q, y0), at(-a, -q, y0), at(-a, -q, y1), at(-a, q, y1)], null, ink, 0.86); poly([at(-a, -q, y0), at(a, -q, y0), at(a, -q, y1), at(-a, -q, y1)], null, ink, 0.52); poly([at(-a, -q, y1), at(a, -q, y1), at(a, q, y1), at(-a, q, y1)], null, ink, 1.04);
  };
  let x = 0, z = 0, y = base, along = 0; const corner = [[0, 0, base]];
  for (let i = 0; i < 4; i++) {
    // The trough: its far wall, its water and its near wall.
    const right = i % 2 === 0, len = i === 3 ? L + 4.1 : L, e = right ? D : -D, c = [x + e * len / 2, z - D * len / 2], hl = len / 2 + wide, h = y, A = right ? hl : wide, B = right ? wide : hl, iw = wide - w;
    const wall = (u: number, v: number, a: number, q: number) => block([c[0] + (u - v) * D, c[1] - (u + v) * D], a, q, h - thick, h + rim, I.stone), at = (u: number, v: number) => [c[0] + (u - v) * D, h + 0.4, c[1] - (u + v) * D], q = wide - w / 2;
    if (right) wall(0, q, hl, w / 2); else wall(q, 0, w / 2, hl);
    poly(right ? [at(-A, -iw), at(A - w, -iw), at(A - w, iw), at(-A, iw)] : [at(iw, -B), at(iw, B), at(-iw, B), at(-iw, -B)], [[along, -1], [along + 2 * hl, -1], [along + 2 * hl, 1], [along, 1]], 0x5fa4da, 1, OW_WATER);
    if (right) wall(0, -q, hl, w / 2); else wall(-q, 0, w / 2, hl); along += len; x += e * len; z -= D * len; if (i < 3) { y -= drop; corner.push([x, z, y]); }
  }
  // Three slim posts at each corner stand on the corner under it in the picture, or in the pool. (Up in the picture is y - K z.)
  const up = (c: number[]) => c[2] - K * c[1], post = (from: number[] | null, to: number[]) => {
    const p = from ?? [to[0], to[1], 0], foot = from ? from[2] + rim : pool + K * to[1], top = up(to) - thick + K * p[1]; for (const [dx, dz] of [[-1.35, 0], [1.35, 0], [0, 1.35]]) { block([p[0] + dx, p[1] + dz], 0.3, 0.3, foot, top + 0.02, I.pale); if (from) block([p[0] + dx, p[1] + dz], 0.42, 0.42, foot, foot + 0.35, I.pale); }
  };
  post(null, corner[0]); post(null, corner[1]); post(corner[0], corner[2]); post(corner[1], corner[3]); post(corner[2], [0, corner[3][1] - L * D, corner[3][2]]);
  // The water falls from the end of the last leg, in a sheet before the whole mill.
  const wx = -3.2, wy = base + 2.1, wr = 2.9, fx = x - 0.35, ft = up([x, z, y]) + 0.35, front = 2.6, py = (v: number) => v + K * front;
  for (const [y0, y1, w0, w1] of [[wy + 1.6, ft - 0.5, 1.0, 0.85], [ft - 0.5, ft + 0.12, 0.85, 1.0]]) poly([[fx - w0, py(y0), front], [fx + w0, py(y0), front], [fx + w1, py(y1), front], [fx - w1, py(y1), front]], [[-1, y0], [1, y0], [1, y1], [-1, y1]], 0xffffff, 1, OW_FALL);
  // The wheel: two rims, spokes and paddles about its axle, then the axle's pier, and the white water where the fall strikes.
  const ax = wx, ay = wy + K * 1.6, spun = (P: number[][], ink: number) => poly(P, P.map(() => [ax, ay]), ink, 1, OW_WHEEL), ring = (r0: number, r1: number, zz: number, ink: number) => { for (let i = 0; i < 24; i++) { const P = (r: number, k: number) => [ax + Math.cos(k / 12 * Math.PI) * r, ay + Math.sin(k / 12 * Math.PI) * r, zz]; spun(r0 ? [P(r0, i), P(r1, i), P(r1, i + 1), P(r0, i + 1)] : [P(r1, i), P(r1, i + 1), P(0, i)], ink); } };
  ring(wr - 0.62, wr, 0.9, 0x3a2f28); ring(wr - 0.5, wr, 2.0, I.wood); ring(0, 0.5, 2.1, I.bronze);
  for (let i = 0; i < 12; i++) {
    const g = i / 6 * Math.PI, c = Math.cos(g), q = Math.sin(g), at = (r: number, off: number, zz: number) => [ax + c * r - q * off, ay + q * r + c * off, zz]; if (i % 2 === 0) spun([at(0.3, -0.14, 2.05), at(wr - 0.4, -0.14, 2.05), at(wr - 0.4, 0.14, 2.05), at(0.3, 0.14, 2.05)], I.wood);
    spun([at(wr - 0.8, -0.13, 2.12), at(wr + 0.32, -0.13, 2.12), at(wr + 0.32, 0.13, 2.12), at(wr - 0.8, 0.13, 2.12)], 0x8a6a48);
  }
  block([wx, 2.4], 0.3, 0.3, pool + K * 2.4, ay + 0.3, I.stone);
  for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.35 + (i % 3) * 0.16, P = Array.from({ length: 7 }, (_, k) => [fx + Math.cos(a) * 0.8 + Math.cos(k / 7 * 6.283) * r, py(wy + 1.75) + Math.sin(a) * 0.3 + Math.sin(k / 7 * 6.283) * r, front + 0.1]); poly(P, P.map(() => [i, 0]), 0xffffff, 1, OW_CLOUD); }
}
export const landMill: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = LAND_INK, C = SURREAL_INK, y = PIECE_G, r = 6.5, n = 28, pz = -r - 0.7, z1 = -d + 3.4, h = 8.4;
  owLot(b, s, W, () => {
    // The round pool that it stands in, and the sober mill house behind.
    s.boxTop(W / 2, y + 0.01, -d / 2, W, 0.02, d, 0x8f897c);
    owIn(s, owShift(W / 2, y, pz), () => {
      s.cyl(0, 0.2, 0, r + 0.5, 0.4, I.mid, n); const ring = (r0: number, r1: number, h0: number, h1: number, ink: number, out: number) => { for (let i = 0; i < n; i++) { const P = (k: number, q: number, v: number): OwP => [Math.cos(k / n * 2 * Math.PI) * q, v, Math.sin(k / n * 2 * Math.PI) * q], m = P(i + 0.5, 1, 0); owQuad(s, P(i, r0, h0), P(i + 1, r0, h0), P(i + 1, r1, h1), P(i, r1, h1), ink, out ? [m[0] * out, 0, m[2] * out] : [0, 1, 0]); } };
      ring(r + 0.1, r + 0.1, 0.4, 1.0, I.stone, 1); ring(r - 0.35, r + 0.1, 1.0, 1.0, I.pale, 0); ring(r - 0.35, r - 0.35, 0.62, 1.0, I.mid, -1); s.cyl(0, 0.61, 0, r - 0.35, 0.02, 0x4a86b8, n);
      owPart(s, owTrack("mill", 1, 1, () => [owShift(0, 0, 0)], true, OW_WAYS.mill), 0, 3600, 0, () => owEven(s, () => millFigure(s)));
    });
    s.span(0, y, -d, W, h, z1, I.umber); s.span(-0.2, h, -d - 0.2, W + 0.2, h + 0.4, z1 + 0.25, I.stone); s.span(0, y, z1, W, 1, z1 + 0.12, I.dark); const bays = Math.round(W / 2.6);
    for (let i = 0; i < bays; i++) for (const v of [2.6, 6]) { const x = (i + 0.5) * W / bays; pieceFlat(s, x - 0.75, x + 0.75, v - 1.1, v + 1.1, z1 + 0.05, I.stone); pieceFlat(s, x - 0.55, x + 0.55, v - 0.9, v + 0.9, z1 + 0.09, C.pane, hash2(i, v, b.model, 5) < 0.6); }
    pieceBack(s, W, d, () => pieceBare(s, { x0: 0.6, x1: W - 0.6, y0: 0.8, floors: 2, high: 3.5, bays, trim: shade(I.umber, 0.85), seed: b.model }));
  });
};

// ---- the tower that comes apart --------------------------------------------------------------------
// Its base is an ordinary stone storey. The storeys over it are cubes, which fit into plain walls with windows. A wave from the top down parts them, and each becomes a ball or a tilted block and hangs in its
// place while the tower swells a little. Then they close again. A block's sides that were hidden in the walls are noon sky, and a ball is stone all over.
const AIRING = { cell: 3.4, foot: 4.4, loop: 9, ball: 0.43 };
// The cells: which layer each is in and where in it, the ring of each of the four storeys first, and then the attic of four and the topmost.
const airingCells = (): number[][] => { const out: number[][] = []; for (let k = 0; k < 4; k++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j || k === 3) out.push([i, k, j]); for (const [i, j] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) out.push([i, 4, j]); out.push([0, 5, 0]); return out; };
function airingCell(s: Batch, [ci, ck, cj]: number[], ball: boolean, seed: number) {
  const c = AIRING.cell, h = c / 2, N = 4, tag = (t: number, r = AIRING.ball) => s.aux.set(r * c, 0, t), was = s.aux.z;
  for (let f = 0; f < 6; f++) {
    const F: OwM = f < 4 ? owTurn("y", f * Math.PI / 2) : owTurn("x", f === 4 ? -Math.PI / 2 : Math.PI / 2), nx = F[2], nz = F[10], side = f < 4, sky = !ball && (side ? nx * ci + nz * cj < -0.01 : f === 5 || ck < 3);
    owIn(s, F, () => {
      const stone = shade(0xb3aa91, side ? 1 : 1.06), n = ball ? N : 1; tag(sky ? OW_SKY : OW_FLOOD);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = (u: number, v: number): OwP => [-h + c * u / n, -h + c * v / n, h]; owQuad(s, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), stone, [0, 0, 1]); }
      if (!side || sky || (ball && nx * ci + nz * cj < 0.01)) return;
      // (The windows of a ball go down into it as it rounds.)
      for (const x of [-0.24 * c, 0.24 * c]) { tag(OW_FLOOD, 0.36); pieceFlat(s, x - 0.56, x + 0.56, -1.22, 1.22, h + 0.03, 0xd2c8ae); tag(hash2(seed, f, Math.round(x), 9) < 0.6 ? OW_WINDOW : OW_FLOOD, 0.36); pieceFlat(s, x - 0.41, x + 0.41, -1.02, 1.02, h + 0.05, SURREAL_INK.pane); }
    });
  }
  s.aux.set(0, 0, was);
}
export const landAiring: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, T = AIRING, I = LAND_INK, h = T.cell * 1.5, f = T.foot, g = PIECE_G, noise = (i: number) => owMod(Math.sin(i * 127.1 + 311.7) * 43758.5453, 1), cells = airingCells(), on = hash2(b.model, 1, 0x3d, 0x71);
  owLot(b, s, W, () => {
    s.boxTop(W / 2, g + 0.01, -b.d / 2, W, 0.02, b.d, SURREAL_INK.flag);
    owIn(s, owShift(W / 2, 0, -h - 0.5), () => {
      s.span(-h, g + 0.02, -h, h, f - 0.03, h, b.wall); s.span(-h - 0.3, g + 0.02, -h - 0.3, h + 0.3, 0.7, h + 0.3, I.mid); s.span(-h - 0.3, f - 0.5, -h - 0.3, h + 0.3, f - 0.02, h + 0.3, I.pale);
      for (let q = 0; q < 4; q++) owIn(s, owMul(owTurn("y", q * Math.PI / 2), owShift(0, 0, h)), () => { for (const k of [-1, 0, 1]) { const w = k ? 0.95 : 1.1, tall = k ? 2.4 : 3; pieceProud(s, k * 3.3 - w - 0.25, k * 3.3 + w + 0.25, 0.7, 0.9 + tall, 0, 0.05, I.pale); pieceFlat(s, k * 3.3 - w, k * 3.3 + w, 0.7, 0.7 + tall, 0.08, k ? SURREAL_INK.pane : SURREAL_INK.green, k !== 0); } });
      for (const [i, c] of cells.entries()) {
        const ball = i % 3 !== 1 || i === cells.length - 1, w = noise(i), late = (5 - c[1]) * 0.2 + w * 0.35, turn = 2 * Math.PI / T.loop;
        const pose = (u: number) => {
          const t = u * T.loop, o = owEase((t - late) / 1.3) * (1 - owEase((t - 5.2 - late) / 1.8)), a = ball ? 0 : o * (0.7 + 0.5 * Math.sin(t * turn + w * 9));
          return owMul(owShift(c[0] * T.cell * (1 + 0.3 * o), f + (c[1] + 0.5) * T.cell * (1 + 0.06 * o) + o * (0.7 + 0.3 * Math.sin(2 * t * turn + w * 20)), c[2] * T.cell * (1 + 0.3 * o)), owTurn("z", -0.6 * a), owTurn("y", a), owSize(1 - OW_SHRINK * o));
        };
        owPart(s, owTrack("airing" + i, 1, 54, (u) => [pose(u)], true, ball ? OW_WAYS.ball : OW_WAYS.frame), 0, T.loop, on, () => airingCell(s, c, ball, b.model + i));
      }
    });
  });
};
