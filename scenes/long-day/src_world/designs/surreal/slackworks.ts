// Building types: the impossible works of the Slackworks, where matter sags. Each is built square and true, with its windows and trim, and is then bent whole
// (src/kit/surreal.ts owBend), so that its trim sags with its walls. All are drawn in the lot's own frame (owLot), at a width of their own that is stretched a little to the lot's.
import type { SbDraw } from "../common/blocks.ts";
import type { OwM, OwP } from "../../../src/kit/surreal.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { OW_CLOUD, OW_EVENING, OW_ROOM, OW_SKY, OW_WINDOW, owAxes, owBall, owBend, owBlock, owClamp, owCross, owCurve, owDoorFar, owDot, owEase, owEnds, owIn, owLot, owMirror, owMod, owMove, owMul, owOn, owPart, owQuad, owSheet, owShift, owSize, owSolid, owTag, owTrack, owTurn, owUnit, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { drawEntry } from "../../../src/streetdoors.ts";
import { PIECE_G, pieceBack, pieceBare, pieceFlank, pieceFlat } from "./pieces.ts";

const SLACK_INK = { sand: 0xc9a873, ochre: 0xb0824a, rust: 0x7a4632, umber: 0x63504a, putty: 0xcfc4ac, chalk: 0xe0d9c8, lead: 0x565c62, slate: 0x43484f, iron: 0x3a3e42, wood: 0x8a7055,
  green: 0x26362f, oxblood: 0x5a2a28, brass: 0xc09a4a, dark: 0x241f1c, apple: 0x7fa83a, glass: 0x38424a, timber: 0xb08a5c };

// ---- fittings -------------------------------------------------------------------------------------
// They are drawn as on a front: x along it, y up and z out of the wall. `step` is how finely one is cut, for a wall that will bend.
// A box on the wall without its back, of which only the front is seen from afar.
function slackBox(s: Batch, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, step = 99) { owBlock(s, [x0, y0, z0], [x1, y1, z1], c, step, 16); kitFineIn(s, () => owBlock(s, [x0, y0, z0], [x1, y1, z1], c, step, 15)); }
// Half a disc that stands on (x, y), or a whole one.
function slackDisc(s: Batch, x: number, y: number, r: number, z: number, c: number, all = false) { owSheet(s, all ? 14 : 8, 1, (p, q) => { const a = p * Math.PI * (all ? 2 : 1); return [x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, z]; }, c, [0, 0, 1]); }
interface SlackWin { lit?: boolean; arch?: boolean; cols?: number; rows?: number; trim: number; bar?: number; step?: number }
// A window with its foot at y: its surround, glass, panes and sill.
function slackWin(s: Batch, x: number, y: number, w: number, h: number, o: SlackWin) {
  const cols = o.cols ?? 2, rows = o.rows ?? 2, bar = o.bar ?? o.trim, step = o.step ?? 99, a = x - w / 2, e = x + w / 2, k = 0.2;
  slackBox(s, a - k, e + k, y - 0.05, y + h + (o.arch ? 0 : k), 0, 0.12, o.trim, step); if (o.arch) slackDisc(s, x, y + h, w / 2 + k, 0.12, o.trim);
  owTag(s, o.lit ? OW_WINDOW : -1, () => { owBlock(s, [a, y, 0.12], [e, y + h, 0.155], SLACK_INK.glass, step, 16); if (o.arch) slackDisc(s, x, y + h, w / 2, 0.155, SLACK_INK.glass); });
  kitFineIn(s, () => {
    for (let i = 1; i < cols; i++) { const u = a + w * i / cols; owBlock(s, [u - 0.05, y, 0.15], [u + 0.05, y + h + (o.arch && cols === 2 ? w / 2 : 0), 0.19], bar, step, 16); }
    for (let i = 1; i < rows + (o.arch ? 1 : 0); i++) { const v = y + h * i / rows; owBlock(s, [a, v - 0.05, 0.15], [e, v + 0.05, 0.195], bar, step, 16); }
    owBlock(s, [a - k - 0.1, y - 0.22, 0], [e + k + 0.1, y, 0.32], o.trim, step, 31);
  });
}
const slackBar = (s: Batch, p: OwP, q: OwP, r0: number, r1: number, c: number, seg = 5) => s.skin([p, q], (i) => (i ? r1 : r0), () => c, seg);
// A crutch from its foot to its padded head: a shaft that parts into two, with a grip between them.
function slackCrutch(s: Batch, foot: OwP, head: OwP, wide: number, r: number) {
  const wood = 0xdcc298, at = (t: number, k: number): [number, number, number] => [foot[0] + (head[0] - foot[0]) * t + k, foot[1] + (head[1] - foot[1]) * t, foot[2] + (head[2] - foot[2]) * t];
  slackBar(s, foot, at(0.42, 0), r * 0.95, r * 1.15, wood, 6); kitFineIn(s, () => slackBar(s, foot, at(0.035, 0), r * 1.6, r * 1.5, 0x3a342c, 6));
  for (const k of [-1, 1]) { slackBar(s, at(0.36, 0), at(0.6, k * wide * 0.42), r * 0.9, r * 0.85, wood); slackBar(s, at(0.6, k * wide * 0.42), at(0.985, k * wide * 0.5), r * 0.85, r * 0.8, wood); }
  slackBar(s, at(0.66, -wide * 0.45), at(0.66, wide * 0.45), r * 0.75, r * 0.75, wood);
  s.skin([-0.66, -0.6, -0.2, 0.2, 0.6, 0.66].map((k) => { const p = at(1, k * wide); p[1] -= k * k * r * 0.9 - r * 0.5; return p; }), (i) => (i === 0 || i === 5 ? 0 : r * 1.9), () => 0x6a3a2c, 6);
}
// Draws at a width of W0 in the lot, stretched to its own. `draw` is given where the door is in those terms.
function slackLot(b: Building, s: Batch, W0: number, draw: (door: number, ends: readonly string[]) => void) { const W = b.a1 - b.a0, k = W / W0; owLot(b, s, W, (door) => owIn(s, owSize(k, 1, 1), () => draw(door / k, owEnds(b)))); }
// The end walls that stand open on a gap, which have windows that nobody looks at.
function slackGaps(s: Batch, W: number, d: number, ends: readonly string[], floors: number, high: number, trim: number, seed: number) {
  for (const k of [0, 1] as const) if (ends[k] !== "party") pieceFlank(s, k ? 1 : -1, k ? W : 0, d, () => pieceBare(s, { x0: 0.8, x1: d - 0.8, y0: PIECE_G + 0.5, floors, high, bays: 3, trim, seed: seed + k }));
}
function slackBehind(s: Batch, W: number, d: number, floors: number, high: number, bays: number, trim: number, seed: number) { pieceBack(s, W, d, () => pieceBare(s, { x0: 0.8, x1: W - 0.8, y0: PIECE_G + 0.5, floors, high, bays, trim, seed })); }
// The building's own entrance, for the crews.
function slackEntry(s: Batch, b: Building, wall: number) { owDoorFar(s, b); kitFineIn(s, () => drawEntry(s, b, { stone: SURREAL_INK.step, wood: SLACK_INK.sand, wall })); }
const slackHood = (s: Batch, x: number, c: number) => slackBox(s, x - 1.05, x + 1.05, PIECE_G + 2.75, PIECE_G + 2.95, 0, 0.42, c);
const slackBeside = (x: number, w: number, door: number) => Math.abs(x - door) > w / 2 + 1.1;

// ---- the store that is cloth ----------------------------------------------------------------------
// It hangs like heavy cloth. Three great crutches hold up its eave, and between them wall and roof sag in one. It takes no deliveries, since its doors hang in folds.
export const slackCloth: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = 21, D = b.d, H = 7.6, R = 2.7, st = 0.95, K = [3.6, 10.6, 17.6];
  // How far the cloth has dropped at the eave's height: nothing at a crutch, most half way to the next, and it falls free past the outer ones.
  const drop = (a: number) => { if (a < K[0]) return 3.3 * ((K[0] - a) / 4) ** 1.5; if (a > K[2]) return 2.2 * ((a - K[2]) / 4) ** 1.5; const t = owMod(a - K[0], 7) / 7; return 2.7 * (4 * t * (1 - t)) ** 0.8; };
  const hang = (a: number, y: number, z: number): OwP => {
    const d = -z, q = drop(a), h = Math.max(0, y) / H, hy = h < 1 ? h ** 1.4 : 1 + (h - 1) * 0.15, k = h < 1 ? Math.sin(Math.PI * h) : 0, foot = Math.exp(-Math.max(0, y) / 0.55);
    // (Folds run out from each crutch's head, and the cloth that has dropped bellies out low down and lies on the ground.)
    let fold = 0; for (const c of K) { const u = a - c, v = H - y; fold += 0.26 * Math.cos(Math.atan2(u, Math.max(0.01, v)) * 11) * Math.exp(-((Math.hypot(u, v) - 2.6) ** 2) / 5); }
    const belly = q * 0.34 * k + 0.75 * foot * (0.5 + q * 0.28) * (1 + 0.45 * Math.sin(a * 2.3)), near = Math.exp(-Math.max(0, d) / 0.9);
    return [a, y - q * (1 - 0.5 * owClamp(d / D)) * hy + 0.1 * (1 - owClamp(h * 4)), z + near * (belly + fold * k)];
  };
  slackLot(b, s, W, () => {
    owBend(s, hang, () => {
      slackBox(s, 0.02, W - 0.02, H - 0.42, H - 0.1, 0, 0.65, I.chalk, st); slackBox(s, 0.01, W - 0.01, 0, 0.7, 0, 0.14, I.umber, st); slackBox(s, 0.01, W - 0.01, 5.55, 5.85, 0, 0.12, 0x8d6638, st);
      for (const [i, u] of [2.0, 5.4, 8.7, 12.4, 19.2].entries()) owIn(s, owSize(1, 1, 2.4), () => slackWin(s, u, 1.9, 1.7, 2.4, { arch: true, lit: i % 2 === 1 || i === 4, trim: I.chalk, step: st }));   // (thick, so that no fold of the wall comes through)
      slackBox(s, 14.1, 17.5, 0, 4.4, 0, 0.16, I.chalk, st); owBlock(s, [14.4, 0.1, 0.16], [17.2, 4.1, 0.26], I.green, st, 16); kitFineIn(s, () => { for (let i = 1; i < 5; i++) owBlock(s, [14.36 + i * 0.56, 0.1, 0.26], [14.44 + i * 0.56, 4.1, 0.31], 0x4c5a52, st, 16); });
      slackBehind(s, W, D, 2, 3.2, 6, shade(I.ochre, 0.82), b.model);
    });
    owSheet(s, 26, 9, (u, v) => hang(u * W, v * H, 0), I.ochre, [0, 0, 1]);
    for (const [x, k] of [[0, -1], [W, 1]]) owSheet(s, 6, 5, (u, v) => hang(x, v * (H + R * (1 - Math.abs(2 * u - 1))), -u * D), shade(I.ochre, 0.94), [k, 0, 0]);
    owSheet(s, 10, 2, (u, v) => hang(u * W, v * H, -D), shade(I.ochre, 0.9), [0, 0, -1]);
    const slope = (u: number, v: number, k: number) => hang(0.02 + u * (W - 0.04), H + R + 0.12 - (R + 0.36) * v, -D / 2 + k * (D / 2 + 0.6) * v);
    owSheet(s, 26, 6, (u, v) => slope(u, v, 1), (_u, v) => (Math.floor(v * 6) % 2 === 1 ? 0x6b3c2b : I.rust), [0, 1, 0.5]); owSheet(s, 14, 2, (u, v) => slope(u, v, -1), I.rust, [0, 1, -0.5]);
    for (const c of K) slackCrutch(s, [c + 0.25, PIECE_G, 1.65], [c, H - 0.62, 0.78], 1.7, 0.2);
  });
  owSolid(b, 4);
};

// ---- the works with the limp chimney --------------------------------------------------------------
// The stack comes up behind the roof, bends over it, dents the parapet and hangs down the front, still smoking.
const SLACK_STACK: OwP[] = [[13.6, 0, -7.8], [13.6, 4, -7.8], [13.6, 7.6, -7.8], [13.5, 10.4, -7.4], [13.3, 12.3, -6.2], [13, 12.9, -4.3], [12.7, 12.2, -2.3], [12.45, 10.6, -0.6], [12.3, 8.7, 0.4], [12.2, 6.6, 1], [12.1, 4.8, 1.05], [11.9, 3.5, 1.25]];
function slackStack(s: Batch) {
  const I = SLACK_INK, n = 44, line = owCurve(SLACK_STACK, n), brick = [0x964f39, 0x83432f, 0x8d4935, 0xa35d44, 0x894731], stone = 0xd2bf97, wide = (i: number) => 1.62 - 0.55 * owEase(i / 25) - 0.05 * i / n;
  let U: OwP = [1, 0, 0]; const ring = line.map((p, i) => { const T = owUnit(owOn(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)], -1)); U = owUnit(owOn(U, T, -owDot(U, T))); return { p, T, U, V: owCross(T, U) }; });
  // From afar it is a plain round one, which stands inside the brickwork.
  s.skin(Array.from({ length: 15 }, (_, i) => line[i * 3 - (i === 14 ? 1 : 0)]), (i) => wide(i * 3) * 0.96, (i) => brick[(i * 2) % 5], 8);
  const at = (i: number, on: number, w: number, x: number, y: number): OwP => { const R = ring[i]; return owOn(owOn(owOn(R.p, R.U, x * w), R.V, y * w), R.T, on); }, cut = 0.76;
  // The brickwork is square with its corners cut, and its bricks break joint from course to course.
  kitFineIn(s, () => { for (let i = 0; i < n - 3; i++) {
    const w0 = wide(i), w1 = wide(i + 1), R = ring[i];
    for (let q = 0; q < 4; q++) {
      const c = [1, 0, -1, 0][q], e = [0, 1, 0, -1][q], face = owOn(owOn([0, 0, 0], R.U, c), R.V, e), side = (t: number, w: number, k: number): OwP => at(k, 0, w, c - e * t, e + c * t), J = i % 2 ? [-cut, 0, cut] : [-cut, -cut / 2, cut / 2, cut];
      for (let j = 0; j + 1 < J.length; j++) owQuad(s, side(J[j], w0, i), side(J[j + 1], w0, i), side(J[j + 1], w1, i + 1), side(J[j], w1, i + 1), i === 27 || i === 28 ? stone : brick[(i * 7 + j * 3 + q * 4) % 5], face);
      const c1 = [0, -1, 0, 1][q], e1 = [1, 0, -1, 0][q], P = (k: number, w: number): [OwP, OwP] => [at(k, 0, w, c + c1 * cut, e + e1 * cut), at(k, 0, w, c1 + c * cut, e1 + e * cut)], [a0, z0] = P(i, w0), [a1, z1] = P(i + 1, w1); owQuad(s, a0, z0, z1, a1, i === 27 || i === 28 ? stone : brick[(i * 3 + q) % 5], owOn(owOn([0, 0, 0], R.U, c + c1), R.V, e + e1));
    }
  } });
  // Its cap is of stone, in three steps.
  for (const [i, w, long, c] of [[n - 3, 1.22, 0.3, stone], [n - 2, 1.4, 0.36, 0xc2ad84], [n - 1, 1.58, 0.5, stone]]) { const R = ring[i]; owIn(s, owAxes(owOn(R.p, R.T, long / 2), R.U, R.T, owCross(R.U, R.T)), () => s.box(0, 0, 0, w * 2, long, w * 2, c)); }
  const M = ring[n - 1]; owIn(s, owAxes(owOn(M.p, M.T, 0.52), M.U, M.T, owCross(M.U, M.T)), () => owQuad(s, [-1.1, 0, -1.1], [1.1, 0, -1.1], [1.1, 0, 1.1], [-1.1, 0, 1.1], I.dark, [0, 1, 0]));
}
export const slackLimp: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = 20, D = b.d, H = 6.6, wall = 0x8d5a40;
  // (The stack's weight has pressed the parapet and the roof down under it.)
  const dent = (x: number, y: number, z: number): OwP => { const e = Math.exp(-(((x - 12.45) / 2.1) ** 2)), k = e * owEase((y - 3.4) / 3.4) * Math.exp(-Math.max(0, -z) / 6), q = Math.exp(-(((x - 12.45) / 2.4) ** 2)) * Math.exp(-(((y - 5.8) / 1.3) ** 2)) * (z > -0.6 ? 0.45 : 0); return [x, y - 1.15 * k, z + q]; };
  slackLot(b, s, W, (door, ends) => {
    owSheet(s, 20, 6, (u, v) => dent(u * W, v * H, 0), wall, [0, 0, 1]);
    owBend(s, dent, () => {
      const T = (i: number) => i * 4; slackBox(s, 0.01, W - 0.01, H, H + 0.4, -0.5, 0.3, I.sand, 1.1); owBlock(s, [0.01, H, -0.5], [W - 0.01, H + 0.4, 0.3], I.sand, 1.1, 36);
      for (const [a, z] of [[0.01, door - 0.95], [door + 0.95, W - 0.01]]) slackBox(s, a + 0.01, z - 0.01, 0, 0.8, 0, 0.14, I.umber, 2.2); slackBox(s, 0.02, W - 0.02, 5.0, 5.25, 0, 0.14, I.sand, 1.1);
      for (let i = 0; i <= 5; i++) if (Math.abs(T(i) - door) > 1.2) slackBox(s, T(i) - (i === 5 ? 0.5 : i ? 0.25 : -0.01), T(i) + (i === 0 ? 0.5 : i < 5 ? 0.25 : -0.01), 0, H, 0, 0.24, 0x9c6648, 2.2);
      for (let i = 0; i < 5; i++) if (slackBeside(T(i) + 2, 2.3, door)) slackWin(s, T(i) + 2, 1.7, i === 2 && door < 9 ? 1.5 : 2.3, 2.7, { lit: i !== 1, trim: I.sand, cols: 3, rows: 3, bar: I.iron, step: 1.4 });
      // The saw-tooth roof, whose steep sides are glass.
      for (let i = 0; i < 5; i++) {
        const x0 = T(i) + 0.1, y0 = H - 0.5, y1 = H + 2.1, z0 = -0.55, tooth = (z: number, k: number) => s.tri(x0, y0, z, x0 + 3.88, y0, z, x0 + 0.5, y1, z, wall, [0, 0, k], true);
        owTag(s, OW_WINDOW, () => owQuad(s, [x0, y0, z0], [x0, y0, -D], [x0 + 0.5, y1, -D], [x0 + 0.5, y1, z0], 0x55626a, [-1, 0.2, 0])); tooth(z0, 1); tooth(-D + 0.03, -1);
        kitFineIn(s, () => { for (let k = 0; k <= 5; k++) { const z = z0 + (-D - z0) * k / 5; owQuad(s, [x0 - 0.02, y0, z - 0.08], [x0 - 0.02, y0, z + 0.08], [x0 + 0.48, y1, z + 0.08], [x0 + 0.48, y1, z - 0.08], I.iron, [-1, 0.2, 0]); } });
        for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) { const P = (q: number, r: number): OwP => [x0 + 0.5 + q / 3 * 3.38, y1 + (y0 - y1) * q / 3, z0 + (-D - z0) * r / 2]; owQuad(s, P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1), 0x6a5048, [0.5, 1, 0]); }
      }
    });
    s.boxFaces(3, W / 2, H / 2, -D / 2, W, H, D, wall); owQuad(s, [0, 0, -D], [W, 0, -D], [W, H, -D], [0, H, -D], shade(wall, 0.92), [0, 0, -1]); slackBehind(s, W, D, 2, 3, 5, shade(wall, 0.8), b.model); slackGaps(s, W, D, ends, 2, 3, shade(wall, 0.8), b.model);
    slackHood(s, door, I.sand); slackStack(s);
    // The smoke falls out of the mouth, turns up in front of the wall and drifts on along the street.
    const N = 15, [mx, my, mz] = [11.9, 3.5, 1.25], puff = (u: number, k: number): OwM => { const r = Math.max(0.01, (0.4 + 1.15 * u ** 0.8) * owEase(u * 9) * (1 - owEase((u - 0.72) / 0.28))); return owMul(owShift(mx + 0.4 * Math.sin(k * 2.4) * u + 7.5 * u ** 1.4, my - 0.75 - 0.45 * owClamp(u * 6) + u * 11, mz + 0.25 * owEase(u * 5) + 0.35 * Math.sin(k * 1.9 + u * 4) - 1.6 * u), owSize(r)); };
    const T = owTrack("limpsmoke", 5, 48, (u) => [0, 1, 2, 3, 4].map((k) => puff(u, k)), false); for (let i = 0; i < N; i++) owPart(s, T, i % 5, 13, i / N, () => owTag(s, OW_CLOUD, () => owBall(s, [0, 0, 0], [1, 0.92, 1], SURREAL_INK.cloud, 8, 5)));
  });
  owSolid(b, 5.2); slackEntry(s, b, wall);
};

// ---- the counting house that melts ----------------------------------------------------------------
// Its top still stands, and below it wall, windows and door run down and out over the kerb. It takes no deliveries, since its door has run.
export const slackMelt: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = 11, D = b.d, H = 9.6, st = 0.75, wall = I.sand;
  const run = (a: number, y: number, z: number): OwP => {
    const near = Math.exp(-Math.max(0, -z) / 2.2), h = Math.max(0, y);
    // (It has run most in two tongues, `r` strong. The drop is greatest at 2.6 m up, so what is over that is drawn out and what is under it is pressed flat.)
    const r = 0.62 + 0.38 * Math.cos((a - 3.4) * 1.05), low = 1.45 * Math.exp(-(((h - 2.6) / (h > 2.6 ? 3.4 : 1.5)) ** 2)) * (h / (h + 0.25)) * r, sag = 0.75 * owClamp((h - 5) / 4) * Math.sin(Math.PI * owClamp(a / W)) ** 2;
    const out = z + ((2.35 + 1.55 * r) * Math.exp(-((h / 1.25) ** 1.5)) + 0.75 * r * Math.exp(-(((h - 3.4) / 1.7) ** 2))) * near;
    return [a, Math.max(0.02, PIECE_G + 0.02 + y - (low + sag) * near) - 0.14 * owClamp((out - 3.35) / 0.45) * Math.exp(-h), out];   // (past the kerb the wax hangs into the gutter)
  };
  slackLot(b, s, W, (_door, ends) => {
    const e0 = ends[0] === "party" ? 0.01 : -0.35, e1 = ends[1] === "party" ? W - 0.01 : W + 0.35, up = (v: number) => (v * v * 0.4 + v * 0.6) * H;
    owSheet(s, 22, 17, (u, v) => run(u * W, up(v), 0), wall, [0, 0, 1]); for (const [x, k] of [[0, -1], [W, 1]]) owSheet(s, 6, 10, (u, v) => run(x, up(v), -u * D), shade(wall, 0.95), [k, 0, 0]);
    owSheet(s, 10, 6, (u, v) => run(e0 + u * (e1 - e0), H + 1.5 * Math.max(0, Math.sin(Math.PI * v)) ** 0.6, 0.5 - v * (D + 0.5)), I.slate, [0, 1, 0]); owQuad(s, [0, 0, -D], [W, 0, -D], [W, H + 0.1, -D], [0, H + 0.1, -D], shade(wall, 0.9), [0, 0, -1]);
    owBend(s, run, () => {
      slackBox(s, e0, e1, H - 0.5, H, 0, 0.5, I.umber, st); owBlock(s, [e0, H - 0.5, 0], [e1, H, 0.5], I.umber, st, 8); slackBox(s, 0.01, W - 0.01, 3.3, 3.6, 0, 0.15, I.umber, st);
      for (const y of [4.2, 6.9]) for (const [i, u] of [1.9, 5.5, 9.1].entries()) slackWin(s, u, y, 1.35, 1.75, { lit: (i + (y > 5 ? 1 : 0)) % 2 === 0, trim: I.umber, bar: I.putty, step: st });
      slackWin(s, 2.1, 1.2, 1.7, 1.7, { lit: true, trim: I.umber, bar: I.putty, step: st }); slackWin(s, 8.9, 1.2, 1.7, 1.7, { trim: I.umber, bar: I.putty, step: st });
      slackBox(s, 4.6, 6.4, 0, 2.95, 0, 0.14, I.umber, 0.5); owBlock(s, [4.85, 0, 0.14], [6.15, 2.7, 0.2], I.oxblood, 0.5, 16);
    });
    slackBehind(s, W, D, 3, 3, 4, shade(wall, 0.8), b.model); slackGaps(s, W, D, ends, 3, 3, shade(wall, 0.8), b.model);
  });
  owSolid(b, 7);
};

// ---- the timekeeper's office ----------------------------------------------------------------------
// A soft clock's face: `hang` takes a point of the flat face, p to its right and q up it, and a height over its skin to its place over the parapet's edge.
type SlackHang = (p: number, q: number, o: number) => OwP;
const slackHang = (x: number, y: number, over: number): SlackHang => (p, q, o) => {
  const bend = 0.3, t = q - over, quarter = bend * Math.PI / 2, w = 0.16 * Math.sin(p * 2.2 + 0.6) * owClamp(-t / 2);
  if (t > 0) return [x + p, y + bend + o, 0.1 - t]; if (t > -quarter) { const a = -t / bend; return [x + p, y + Math.cos(a) * (bend + o), 0.1 + Math.sin(a) * (bend + o)]; }
  const h = -t - quarter; return [x + p * (1 + 0.1 * Math.sin(Math.min(3, h))) + 0.02 * h * h, y - h * 1.2, 0.1 + bend + o + w + 0.05 * h];
};
function slackClock(s: Batch, hang: SlackHang, r: number) {
  const up = [0, 1, 1] as const, polar = (a: number, k: number, o: number) => hang(Math.sin(a) * r * k, Math.cos(a) * r * k, o);
  owTag(s, OW_ROOM, () => owSheet(s, 6, 16, (u, v) => { const q = -Math.cos(v * Math.PI) * r; return hang((u * 2 - 1) * Math.sqrt(Math.max(0, r * r - q * q)), q, 0.1); }, 0xf4f5f2, up));
  owSheet(s, 28, 2, (u, v) => polar(u * Math.PI * 2, [0.95, 0.99, 1.045][Math.round(v * 2)], v > 0.9 ? 0 : 0.24), 0x2c3135, up);
  kitFineIn(s, () => owTag(s, OW_ROOM, () => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, w = i % 3 ? 0.055 : 0.115, k0 = i % 3 ? 0.79 : 0.7; owSheet(s, 1, 2, (u, v) => { const k = (k0 + (0.89 - k0) * v) * r, e = (u * 2 - 1) * w; return hang(Math.sin(a) * k + Math.cos(a) * e, Math.cos(a) * k - Math.sin(a) * e, 0.16); }, 0x1c1f22, up); } }));
}
// The clock's two hands, which bend over the same edge as its face. Each is a row of stiff pieces. It shows `start` minutes at the clock's nought, and goes `rate` minutes in a second.
function slackHands(s: Batch, name: string, hang: SlackHang, r: number, start: number, rate: number) {
  for (const hour of [0, 1]) {
    const n = hour ? 4 : 6, long = r * (hour ? 0.52 : 0.8), wide = hour ? 0.17 : 0.115, o = hour ? 0.19 : 0.23, round = hour ? 720 : 60;
    const T = owTrack(name + hour, n, 120, (u) => {
      const a = (start / round + rate * u) * Math.PI * 2, S = Math.sin(a), C = Math.cos(a), at = (k: number, e: number, h: number) => { const l = -0.35 + (long + 0.35) * k; return hang(S * l + C * e, C * l - S * e, h); };
      return Array.from({ length: n }, (_, i): OwM => { const p = at(i / n, 0, o), q = at((i + 1) / n, 0, o), y = owOn(q, p, -1), x = owOn(at((i + 0.5) / n, wide, o), at((i + 0.5) / n, 0, o), -1); return owAxes(p, x, y, owUnit(owCross(x, y))); });
    });
    for (let i = 0; i < n; i++) owPart(s, T, i, round, 0, () => { const e = i === n - 1 ? 0.35 : 1; owQuad(s, [-1, -0.04, 0], [1, -0.04, 0], [e, 1.04, 0], [-e, 1.04, 0], 0x1d1a18, [0, 0, 1]); });
  }
}
export const slackTimekeeper: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = 11.5, D = b.d, H = 7.9, wall = 0x7a4a38, iron = 0x2c3135;
  slackLot(b, s, W, (door, ends) => {
    const p0 = ends[0] === "party" ? 0.01 : -0.15, p1 = ends[1] === "party" ? W - 0.01 : W + 0.15; s.boxFaces(23, W / 2, H / 2, -D / 2, W, H, D, wall); owQuad(s, [0, 0, -D], [W, 0, -D], [W, H, -D], [0, H, -D], shade(wall, 0.92), [0, 0, -1]);
    owQuad(s, [0.5, H + 0.03, -0.5], [W - 0.5, H + 0.03, -0.5], [W - 0.5, H + 0.03, -D + 0.5], [0.5, H + 0.03, -D + 0.5], I.lead, [0, 1, 0]); slackBox(s, p0, p1, H - 0.35, H - 0.01, 0, 0.24, I.sand); slackBox(s, 0.01, W - 0.01, 3.7, 3.95, 0, 0.14, I.sand);
    for (const [a, z] of [[0.01, door - 0.95], [door + 0.95, W - 0.01]]) slackBox(s, a, z, 0, 0.7, 0, 0.12, I.umber);
    for (const u of [0.37, W / 2, W - 0.37]) s.span(u - 0.35, H, -0.5, u + 0.35, H + 0.8, 0.2, I.sand); slackHood(s, door, I.sand);
    for (const [i, u] of [1.6, 3.5, 5.75, 8, 9.9].entries()) { if (slackBeside(u, 1.1, door)) slackWin(s, u, 1.2, 1.1, 1.85, { lit: i < 4, trim: I.sand }); slackWin(s, u, 4.5, 1.1, 1.8, { lit: i === 0 || i === 4, trim: I.sand }); }
    // Each clock hangs by two chains from iron brackets that stand on the parapet.
    for (const [i, x, start, rate, over] of [[0, 3.1, 130, 1, 0.7], [1, 8.5, 415, -1, 1.1]]) {
      const hang = slackHang(x, H + 0.02, over), r = 2.6; slackClock(s, hang, r); slackHands(s, "softclock" + i, hang, r, start, rate);
      for (const k of [-1, 1]) {
        const e = hang(k * r * 0.72, r * (i ? 0.52 : 0.6), 0.2), t: OwP = [x + k * 2.2, H + 1.7, -0.15]; slackBar(s, [t[0], H, t[2]], t, 0.11, 0.09, iron); owBall(s, [t[0], t[1] + 0.12, t[2]], [0.2, 0.2, 0.2], iron, 6, 4);
        kitFineIn(s, () => s.skin([0, 0.25, 0.5, 0.75, 1].map((q): OwP => [t[0] + (e[0] - t[0]) * q, t[1] - 0.1 + (e[1] - t[1] + 0.1) * q - 0.3 * Math.sin(Math.PI * q), t[2] + (e[2] - t[2]) * q]), () => 0.06, () => iron, 4));
      }
    }
    slackBehind(s, W, D, 2, 3.4, 4, shade(wall, 0.8), b.model); slackGaps(s, W, D, ends, 2, 3.4, shade(wall, 0.8), b.model);
  });
  owSolid(b, H); slackEntry(s, b, wall);
};

// ---- the bakery that is a loaf --------------------------------------------------------------------
// A round-topped shed with noon sky for its crumb. One slice has parted from it and one has fallen flat.
export const slackLoaf: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = b.a1 - b.a0, D = Math.min(b.d, 12) - 0.4, E = 5, T = 8.3, crust = 0x5c4238, G = PIECE_G;
  // The outline of its section from the front's foot, up, over the round roof and down the back: [how deep, y].
  const N = 14, line: [number, number][] = [[0, 0], [0, 1.7], [0, 3.4]]; for (let i = 0; i <= N; i++) { const a = Math.PI * (1 - i / N), q = Math.max(0, Math.sin(a)); line.push([D / 2 + Math.cos(a) * (D / 2 + 0.35 * q), E + (T - E) * q ** 0.8]); } line.push([D, 2.5], [D, 0]);
  const inset = line.map(([d, y]): [number, number] => [D / 2 + (d - D / 2) * 0.93, 0.32 + (y - 0.2) * 0.925]), n = line.length - 1, on = (P: [number, number][], u: number, k: number): OwP => { const q = P[Math.round(k * n)]; return [u, q[1], -q[0]]; };
  // One length of it, whose cut ends show the sky inside a crust.
  const part = (long: number, M: OwM, fit: () => void) => owIn(s, M, () => {
    owSheet(s, 1, n, (u, v) => on(line, u * long, v), (_u, v) => (v * n < 3 || v * n > n - 2 ? I.rust : crust), [0, 1, 0]); owQuad(s, [0, 0, 0], [long, 0, 0], [long, 0, -D], [0, 0, -D], crust, [0, -1, 0]);
    for (const [u, k] of [[0, -1], [long, 1]]) { owSheet(s, n, 1, (q, v) => on(v < 0.5 ? line : inset, u, q), 0xdcc79a, [k, 0, 0]); owTag(s, OW_SKY, () => { const P = inset.map(([d, y]): OwP => [u + k * 0.02, y, -d]); for (let i = 2; i < P.length; i++) s.tri(...P[0], ...P[i - 1], ...P[i], 0xffffff, [k, 0, 0], true); }); owQuad(s, [u, 0, 0], [u, 0, -D], [u, 0.32, -D * 0.965], [u, 0.32, -D * 0.035], 0xdcc79a, [k, 0, 0]); }
    fit();
  });
  owLot(b, s, W, (at) => {
    // (The slices lie at the end that is further from the door.)
    const flip = at < W * 0.46, door = flip ? W - at : at, draw = () => {
      const X = 11.8, L = W - X - 0.05, u0 = door - X;
      part(L, owShift(X, G + 0.01, -0.1), () => {
        for (const [a, z] of [[0, u0 - 0.95], [u0 + 0.95, L]]) if (z - a > 0.1) slackBox(s, a, z, 0, 0.7, 0, 0.12, I.umber); slackBox(s, 0.01, L - 0.01, 4.72, 5, 0, 0.3, I.sand); slackHood(s, u0, I.sand);
        for (const u of [L * 0.17, L * 0.5, L * 0.83]) { const z = -D / 2; s.span(u - 0.9, T - 0.5, z - 1.1, u + 0.9, T + 0.75, z + 1.1, I.sand); s.span(u - 1.15, T + 0.75, z - 1.4, u + 1.15, T + 1, z + 1.4, I.umber); }
        const free = u0 > L / 2 ? [0.3, u0 - 1.1] : [u0 + 1.1, L - 0.3], m = Math.max(1, Math.floor((free[1] - free[0]) / 2.7)); for (let i = 0; i < m; i++) slackWin(s, free[0] + (free[1] - free[0]) * (i + 0.5) / m, 1.4, 1.6, 2.1, { arch: true, lit: i !== 1, trim: I.sand });
      });
      part(1.9, owMul(owShift(9.35, G + 0.01, 0.15), owTurn("z", 0.13)), () => { slackBox(s, 0, 1.9, 0, 0.7, 0, 0.12, I.umber); slackBox(s, 0, 1.9, 4.72, 5, 0, 0.3, I.sand); slackWin(s, 0.95, 1.4, 0.9, 2.1, { arch: true, lit: true, trim: I.sand }); });
      part(1.7, owMul(owShift(8.4, G + 0.02, -0.35), owTurn("z", Math.PI / 2)), () => { slackBox(s, 0, 1.7, 4.72, 5, 0, 0.3, I.sand); slackWin(s, 0.85, 1.5, 0.85, 2.1, { arch: true, trim: I.sand }); });
    };
    if (flip) owMirror(s, W, draw); else draw();
  });
  slackEntry(s, b, I.rust);
};

// ---- the store that is a chest of drawers ---------------------------------------------------------
const SLACK_ROWS = [[3.5, 5.5], [5.7, 7.72], [7.92, 9.5]], SLACK_DRAWERS = [[0, 0.55, 9.25], [1, 0.55, 3.75], [2, 4.98, 9.25], [1, 3.92, 9.25], [2, 0.55, 4.82]], SLACK_OUT = [2.1, 2.7, 2.7];   // each drawer's row and its sides; the first three slide, SLACK_OUT m
function slackDrawer(s: Batch, k: number, lit = false) {
  const I = SLACK_INK, [i, x0, x1] = SLACK_DRAWERS[k], [y0, y1] = SLACK_ROWS[i], m = (x0 + x1) / 2, wide = x1 - x0 > 6; s.span(x0, y0, 0.04, x1, y1, 0.2, 0xa8743e); slackBox(s, x0 + 0.14, x1 - 0.14, y0 + 0.14, y1 - 0.14, 0.2, 0.25, 0xc48f50);
  owIn(s, owShift(0, 0, 0.25), () => { for (const u of wide ? [m - 1.5, m, m + 1.5] : [m]) slackWin(s, u, y0 + 0.44, 0.95, y1 - y0 - 0.78, { lit, trim: I.chalk, rows: 1 }); }); for (const e of [-1, 1]) owBall(s, [m + e * (wide ? 3.1 : 1.35), (y0 + y1) / 2, 0.45], [0.3, 0.3, 0.24], 0xe2bb62, 8, 5);
}
export const slackChest: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, w = 9.8, D = b.d, H = 9.75, body = 0x6e4a36;
  slackLot(b, s, w, (_door, ends) => {
    const e0 = ends[0] === "party" ? 0.01 : -0.35, e1 = ends[1] === "party" ? w - 0.01 : w + 0.35;
    s.boxFaces(59, w / 2, (0.55 + H) / 2, -D / 2, w, H - 0.55, D, body); s.span(e0, H, -D - 0.02, e1, H + 0.42, 0.4, I.umber); kitFineIn(s, () => s.boxFaces(24, w / 2, H - 0.1, 0.09, e1 - e0, 0.18, 0.18, I.sand)); s.boxFaces(19, w / 2, 0.3, -D / 2 - 0.4, w - 0.02, 0.5, D - 0.8, I.dark);
    for (const u of [0.63, w - 0.63]) s.lathe("slackBun", [[0.55, 0], [0.9, 0.25], [1, 0.55], [0.8, 0.85], [0.7, 1]], u, PIECE_G - 0.02, -0.4, 0.6, 0.45, I.umber, 10);
    slackBox(s, 0.02, w - 0.02, 3.12, 3.4, 0, 0.3, I.sand); for (const u of [0.01, w - 0.43]) slackBox(s, u, u + 0.42, 0.8, H - 0.2, 0, 0.16, I.umber); slackBox(s, 0.02, w - 0.02, 0.55, 0.8, 0, 0.2, I.umber);
    slackWin(s, 2.6, 1.15, 2.8, 1.7, { lit: true, trim: I.sand, cols: 3 }); slackWin(s, 7.9, 1.15, 1.9, 1.7, { lit: true, trim: I.sand }); slackBox(s, 4.75, 5.95, 0.82, 2.95, 0, 0.18, I.sand); slackBox(s, 4.92, 5.78, 0.82, 2.75, 0.18, 0.26, I.green); s.span(4.6, PIECE_G - 0.02, 0, 6.1, 0.54, 0.8, I.sand);
    // (The dark of each opening, which a drawer's front covers while it is shut.)
    for (const [i, x0, x1] of SLACK_DRAWERS) pieceFlat(s, x0, x1, SLACK_ROWS[i][0], SLACK_ROWS[i][1], 0.03, I.dark); slackDrawer(s, 3); slackDrawer(s, 4);
    slackBehind(s, w, D, 3, 3, 3, shade(body, 0.8), b.model); slackGaps(s, w, D, ends, 3, 3, shade(body, 0.8), b.model);
    // Three drawers slide out over the pavement in turn: a bed with a sleeper, an apple that fills its drawer, and cloud. Each is out for a good half of its 15 s.
    for (const k of [0, 1, 2]) owMove(s, "chest" + k, 15, 75, (u) => { const c = u * 15; return owShift(0, 0, SLACK_OUT[k] * owEase(c / 3) * (1 - owEase((c - 8) / 3))); }, () => {
      const [i, x0, x1] = SLACK_DRAWERS[k], y = SLACK_ROWS[i][0], long = SLACK_OUT[k], bx = (p: number, q: number, h0: number, h1: number, d0: number, d1: number, c: number) => s.span(p, y + h0, -d1, q, y + h1, -d0, c);
      slackDrawer(s, k, k === 0); bx(x0 + 0.08, x1 - 0.08, 0.05, 0.15, 0, long + 0.38, 0xcaa878); for (const u of [x0 + 0.06, x1 - 0.18]) bx(u, u + 0.12, 0.1, 0.34, 0, long + 0.4, 0xb98f5e);
      if (k === 1) {
        const P = [[0, 0.1], [0.6, 0.06], [0.88, 0.32], [1, 0.62], [0.88, 0.9], [0.56, 1], [0, 0.84]], n = P.length - 1, m = (x0 + x1) / 2;
        owTag(s, OW_ROOM, () => { owSheet(s, 14, n, (u, v) => { const [q, h] = P[Math.round(v * n)], a = u * Math.PI * 2; return [m + Math.cos(a) * q * 1.48, y + 0.16 + h * 1.78, -1.35 + Math.sin(a) * q * 1.28]; }, (_u, v) => (v < 0.3 ? 0x6b9030 : I.apple), [-1, 0, 0]); slackBar(s, [m, y + 1.6, -1.35], [m + 0.12, y + 2, -1.35], 0.07, 0.09, 0x4a3826, 4); });
      } else if (k === 2) owTag(s, OW_ROOM, () => { for (const [u, v, h, q] of [[0.8, 1.1, 0.75, 0.85], [2.1, 1.25, 1.05, 1.15], [3.4, 1.1, 0.8, 0.9]]) owBall(s, [x0 + u, y + h, -v], [q, q * 0.78, q * 0.95], 0xf0f3f6, 9, 6); });
      else owTag(s, OW_ROOM, () => {
        // (The bed fills the drawer, and the sleeper is turned towards the road.)
        const z = -1.05; bx(x0 + 0.3, x0 + 8.3, 0.15, 0.4, 0.15, 1.95, 0x5a3c28); bx(x0 + 0.3, x0 + 8.25, 0.4, 0.78, 0.18, 1.92, I.chalk); bx(x0 + 8.25, x0 + 8.45, 0.15, 1.5, 0.1, 2.0, 0x5a3c28); bx(x0 + 2.3, x0 + 2.85, 0.76, 0.98, 0.12, 1.98, 0xf0eadc);
        owSheet(s, 9, 6, (u, v) => { const t = (v - 0.5) * 2, e = 1 - t * t, l = u * 5.9; return [x0 + 8.28 - l, y + (Math.abs(t) > 0.99 ? 0.42 : 0.8) + e * (0.3 + 0.34 * Math.exp(-(((l - 0.6) / 0.5) ** 2)) + 0.62 * Math.exp(-(((l - 5) / 1.5) ** 2))), z + t * 0.95]; }, 0x9a3a34, [0, 1, 0]);
        owBall(s, [x0 + 1.05, y + 0.86, z], [0.75, 0.2, 0.9], 0xf6f1e6, 8, 4); owBall(s, [x0 + 1.65, y + 1.38, z], [0.6, 0.5, 0.5], 0xe0ab84, 8, 5); owBall(s, [x0 + 1.42, y + 1.46, z - 0.14], [0.52, 0.5, 0.52], 0x7a4a2c, 8, 5);
      });
    }, [2.5, 10, 14][k] / 15);
  });
  owSolid(b, H);
};

// ---- the gasholder that is an egg -----------------------------------------------------------------
// The upper part of its shell is hinged at the back, and opens on the light inside. It takes no deliveries, since it holds gas.
const SLACK_EGG = { x: 9.9, y: 1.3, z: -11.1, r: 5.3, h: 13.2, crack: 0.55, n: 20 };
const slackShell = (a: number, v: number, k = 1): OwP => { const E = SLACK_EGG, e = (v - 0.5) * Math.PI, r = E.r * k * Math.cos(e) * (1 - 0.14 * Math.sin(e)); return [r * Math.cos(a), E.h / 2 + E.h / 2 * k * Math.sin(e), r * Math.sin(a)]; };
const slackCrack = (u: number) => { const k = owMod(Math.round(u * SLACK_EGG.n), SLACK_EGG.n); return SLACK_EGG.crack + (k % 2 ? 0.045 : -0.045) * (1 + 0.5 * Math.sin(k * 2.4)); };
export const slackEgg: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, E = SLACK_EGG, n = E.n, R = 7.1, N = 10, V = 4.7, iron = 0x5a4a40, G = PIECE_G;
  owLot(b, s, 17.3, () => {
    s.lathe("slackTank", [[1, 0], [1, 0.72], [1.05, 0.74], [1.05, 1], [0.86, 1], [0.8, 0.7], [0, 0.7]], E.x, 0, E.z, 6.7, 2.4, 0x8d5a40, 24);
    owIn(s, owShift(E.x, E.y, E.z), () => { owSheet(s, n, 6, (u, v) => slackShell(u * Math.PI * 2, v * slackCrack(u)), 0xefe8d8, [-1, 0, 0]); owTag(s, OW_ROOM, () => owSheet(s, 14, 5, (u, v) => slackShell(u * Math.PI * 2, 0.3 + v * 0.5, 0.93), 0xffb52e, [-1, 0, 0])); });
    // The old guide frame round it, and a valve house at its foot.
    const col = (i: number, y: number): OwP => { const a = (i + 0.5) / N * Math.PI * 2; return [E.x + R * Math.cos(a), y, E.z + R * Math.sin(a)]; };
    for (let i = 0; i < N; i++) { slackBar(s, col(i, 0), col(i, 13.4), 0.2, 0.16, iron, 4); const c = col(i, 13.4); owBall(s, [c[0], c[1] + 0.25, c[2]], [0.34, 0.34, 0.34], I.rust, 6, 4); for (const y of [5.4, 9.3, 13]) { slackBar(s, col(i, y), col(i + 1, y), 0.13, 0.13, iron, 4); if (y > 9) kitFineIn(s, () => slackBar(s, col(i, y - 0.6), col(i + 1, y - 0.6), 0.08, 0.08, iron, 3)); } }
    s.span(0.4, 0, -4.2, 4.8, V, 0, I.ochre); s.span(0.1, V, -4.5, 5.1, V + 0.35, 0.3, I.rust); slackBox(s, 0.41, 4.79, V - 1.2, V - 0.95, 0, 0.12, I.chalk);
    slackBox(s, 0.9, 2.3, G, G + 2.45, 0, 0.12, I.chalk); slackBox(s, 1.1, 2.1, G, G + 2.1, 0.12, 0.18, I.green); slackWin(s, 3.5, 1.1, 1.2, 1.5, { lit: true, trim: I.chalk }); slackBar(s, [3.6, 0.5, -4.2], [5.2, 0.6, -7.8], 0.3, 0.3, I.rust, 6);
    // It takes 9 s to crack open, and stands open for as long as a truck takes to pass.
    const hinge: OwP = [3.4, E.crack * E.h + 0.4, -2.2], lid = (k: number) => (u: number, v: number): OwP => { const c = slackCrack(u); return owOn(slackShell(u * Math.PI * 2, c + (1 - c) * v, k), hinge, -1); };
    owMove(s, "egglid", 26, 104, (u) => { const c = u * 26, k = 0.16 + 0.84 * owEase(c / 9) * (1 - owEase((c - 19) / 7)); return owMul(owShift(E.x + hinge[0], E.y + hinge[1] + 0.75 * k, E.z + hinge[2]), owTurn("x", -0.2 * k), owTurn("z", -0.36 * k)); }, () => {
      owSheet(s, n, 6, lid(1), 0xefe8d8, [-1, 0, 0]); owTag(s, OW_ROOM, () => owSheet(s, n, 3, lid(0.955), 0xffc24a, [1, 0, 0]));
    }, 1 / 26);
  });
};

// ---- the house with a hole worn through it --------------------------------------------------------
// Its end wall faces the crossing, and in the hole it is evening on another plain.
export const slackWorn: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = b.a1 - b.a0, D = b.d, H = 8.6, R = 2.4, wall = I.ochre, hole = { p: D / 2, y: 5.5, r: 2.75, deep: 1.5 };
  owLot(b, s, W, (at) => {
    const flip = owEnds(b)[1] === "street", door = flip ? W - at : at, draw = () => {
      pieceFlat(s, 0, W, 0, H, 0, wall); owQuad(s, [0, 0, -D], [W, 0, -D], [W, H, -D], [0, H, -D], shade(wall, 0.9), [0, 0, -1]); owQuad(s, [W, 0, 0], [W, 0, -D], [W, H, -D], [W, H, 0], wall, [1, 0, 0]); s.tri(W, H, 0, W, H, -D, W, H + R, -D / 2, wall, [1, 0, 0], true);
      pieceFlank(s, -1, 0, D, () => {
        // The wall from the hole's lip out to its own outline, which has corners at the ground, the eaves and the ridge.
        const edge: [number, number][] = [[D, H], [D / 2, H + R], [0, H], [0, 0], [D, 0]], ray = (a: number): [number, number] => {
          const c = Math.cos(a), e = Math.sin(a); let best = 99; for (let i = 0; i < 5; i++) { const [p, q] = edge[i], [p2, q2] = edge[(i + 1) % 5], ex = p2 - p, ey = q2 - q, det = c * ey - e * ex; if (Math.abs(det) < 1e-9) continue; const t = ((p - hole.p) * ey - (q - hole.y) * ex) / det, k = ((p - hole.p) * e - (q - hole.y) * c) / det; if (t > 0 && k > -1e-6 && k < 1 + 1e-6) best = Math.min(best, t); } return [c * best, e * best];
        };
        const as = [...Array.from({ length: 30 }, (_, i) => i / 30 * Math.PI * 2), ...edge.map(([p, q]) => owMod(Math.atan2(q - hole.y, p - hole.p), Math.PI * 2))].sort((p, q) => p - q); as.push(as[0] + Math.PI * 2);
        // (The lip is worn round: it is `flare` m wide and curves in from the wall's face to the hole's own side.)
        const n = as.length - 1, flare = 1, wob = (a: number) => hole.r * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 5));
        owSheet(s, n, 6, (u, v) => {
          const a = as[Math.round(u * n)], r0 = wob(a), c = Math.cos(a), e = Math.sin(a), k = Math.round(v * 6); if (k === 6) { const q = ray(a); return [hole.p + q[0], hole.y + q[1], 0]; }
          const f = Math.max(0, k - 1) / 4 * Math.PI / 2, out = r0 + (k ? flare * (1 - Math.cos(f)) : 0); return [hole.p + c * out, hole.y + e * out, k ? -hole.deep * 0.8 * (1 - Math.sin(f)) : -hole.deep];
        }, (_u, v) => (v < 0.34 ? 0xc49a62 : v < 0.67 ? 0xbd9058 : wall), [0, 0, 1]);
        const m = s.mark(), far = hole.r * 1.08; owTag(s, OW_EVENING, () => slackDisc(s, hole.p, hole.y, far, -hole.deep + 0.02, 0xffffff, true)); const v = s.view(); if (v.aux) for (let i = m * 3; i < v.count * 3; i += 3) { const a = v.aux; a[i] = v.pos[i] - hole.p; a[i + 1] = v.pos[i + 1] - hole.y; }
        for (const [u, y] of [[1.35, 1], [D - 1.35, 1], [1.05, 6.3], [D - 1.05, 6.3]]) slackWin(s, u, y, 0.95, 1.5, { lit: u < 5, trim: I.chalk });
      });
      for (const k of [-1, 1]) {
        const e0 = -0.4, e1 = W - 0.01, z = -D / 2 + k * (D / 2 + 0.7); owQuad(s, [e0, H + R + 0.15, -D / 2], [e1, H + R + 0.15, -D / 2], [e1, H - 0.2, z], [e0, H - 0.2, z], I.rust, [0, 1, k * 0.5]);
        // The pale board along the gable's edge.
        const m = -D / 2, q = (o: number, y: number): OwP => [e0 - 0.02, H + R + 0.15 - y - (R + 0.35) * o, m + k * (D / 2 + 0.7) * o]; owQuad(s, q(0, 0), q(1, 0), q(1, 0.36), q(0, 0.36), I.chalk, [-1, 0, 0]); kitFineIn(s, () => owQuad(s, [e0, H + R - 0.2, m], [0, H + R - 0.2, m], [0, H - 0.55, z], [e0, H - 0.55, z], I.chalk, [0, -1, 0]));
      }
      s.span(7.6, H + 0.6, -5.8, 8.8, H + R + 1.7, -4.6, 0x8d5a40); s.span(7.45, H + R + 1.7, -5.95, 8.95, H + R + 1.95, -4.45, I.sand);
      for (const [a, z] of [[0.01, door - 0.95], [door + 0.95, W - 0.01]]) slackBox(s, a, z, 0, 0.7, 0, 0.12, I.umber); slackBox(s, -0.1, W - 0.01, H - 0.4, H - 0.1, 0, 0.3, I.chalk); slackHood(s, door, I.chalk);
      for (const [i, u] of [W * 0.18, W * 0.5, W * 0.82].entries()) { if (slackBeside(u, 1.4, door)) slackWin(s, u, 1.2, 1.4, 2, { lit: i !== 1, trim: I.chalk }); slackWin(s, u, 5, 1.4, 2, { lit: i !== 0, trim: I.chalk }); }
      slackBehind(s, W, D, 2, 3.6, 3, shade(wall, 0.8), b.model);
    };
    if (flip) owMirror(s, W, draw); else draw();
  });
  owSolid(b, H - 0.3); slackEntry(s, b, wall);
};

// ---- the front with nothing behind it -------------------------------------------------------------
// Its window holes show what is behind, raking timbers hold it up, and its door is in use. It takes no deliveries, since there is nowhere to put a parcel down.
export const slackFront: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = 14, H = 9.6, door = 7, dw = 1.7, dh = 2.9, t = 0.55, G = PIECE_G, us = [1.9, 4.45, door, 9.55, 12.1], hw = 0.72, rows = [[1.4, 3.4], [4.9, 7.4]];
  slackLot(b, s, W, () => {
    // Piers between the holes, and the courses over and under them.
    const slab = (x0: number, x1: number, y0: number, y1: number, mask = 63) => s.boxFaces(mask, (x0 + x1) / 2, (y0 + y1) / 2, -t / 2, x1 - x0, y1 - y0, t, I.putty), cuts = [0, ...us.flatMap((u) => [u - hw, u + hw]), W];
    for (let i = 0; i < cuts.length; i += 2) slab(cuts[i] + (i === 6 ? 0.13 : 0), cuts[i + 1] - (i === 4 ? 0.13 : 0), 0, H, 51);
    for (const [i, u] of us.entries()) {
      const a = u - hw, e = u + hw; if (i !== 2) slab(a, e, 0, rows[0][0], 52); slab(i === 2 ? a - 0.13 : a, i === 2 ? e + 0.13 : e, rows[0][1], rows[0][1] + 0.3, 56); slab(i === 2 ? a - 0.13 : a, i === 2 ? e + 0.13 : e, rows[0][1] + 0.3, rows[1][0], 52); slab(i === 2 ? a - 0.13 : a, i === 2 ? e + 0.13 : e, rows[1][1], H, 56);
      for (const [j, [y0, y1]] of rows.entries()) {
        if (i === 2 && !j) continue; for (const [p, q] of [[a - 0.18, a], [e, e + 0.18]]) slackBox(s, p, q, y0 - 0.1, y1, 0, 0.12, I.umber); slackBox(s, a - 0.18, e + 0.18, y1, y1 + 0.25, 0, 0.16, I.umber);
        kitFineIn(s, () => owBlock(s, [a - 0.28, y0 - 0.24, 0], [e + 0.28, y0, 0.32], I.umber, 99, 31)); s.boxFaces(48, u, (y0 + y1) / 2, -0.25, 0.1, y1 - y0, 0.1, I.chalk); s.boxFaces(48, u, (y0 + y1) / 2, -0.25, hw * 2, 0.1, 0.12, I.chalk);
      }
    }
    s.span(0.01, H, -0.7, W - 0.01, H + 0.4, 0.5, I.umber); slackBox(s, 0.01, W - 0.01, H - 0.3, H - 0.01, 0, 0.25, I.sand); slackBox(s, 0.01, W - 0.01, 4.0, 4.3, 0, 0.2, I.sand); for (const [a, z] of [[0.01, door - 1.2], [door + 1.2, W - 0.01]]) slackBox(s, a, z, 0, 0.6, 0, 0.1, I.umber);
    // (A stepped gable over the middle, so that the front has the outline of a whole works.)
    for (const [k, y] of [[2.6, 0.4], [1.8, 1.1], [1.0, 1.8]]) s.boxFaces(55, door, H + y + 0.35, -t / 2, k * 2, 0.7, t, I.putty); s.span(door - 1.2, H + 2.5, -0.7, door + 1.2, H + 2.72, 0.15, I.umber); slackDisc(s, door, H + 1.35, 0.62, 0.05, I.umber, true); slackDisc(s, door, H + 1.35, 0.46, 0.08, I.brass, true);
    for (const k of [-1, 1]) slackBox(s, door + (k < 0 ? -dw / 2 - 0.3 : dw / 2), door + (k < 0 ? -dw / 2 : dw / 2 + 0.3), 0, dh, 0, 0.3, I.umber); slackBox(s, door - dw / 2 - 0.5, door + dw / 2 + 0.5, dh, dh + 0.5, 0, 0.5, I.umber); s.boxFaces(23, door, 0.2, 0.45, 2.8, 0.24, 0.9, I.sand);
    // The hall that its doorway shows is all lamplight, and no thicker than the wall.
    for (const [k, z, c] of [[1, -0.12, 0xffc566], [0.62, -0.09, 0xffdf9a], [0.34, -0.06, 0xfff2cc]]) owTag(s, OW_ROOM, () => pieceFlat(s, door - dw / 2 * k, door + dw / 2 * k, 0.32 + (dh - 0.32) * (1 - k) * 0.45, 0.32 + (dh - 0.32) * ((1 - k) * 0.45 + k), z, c)); owQuad(s, [door - 0.85, 0, -t], [door + 0.85, 0, -t], [door + 0.85, 3.4, -t], [door - 0.85, 3.4, -t], I.umber, [0, 0, -1]);
    // The raking timbers: two to a bay, from their footings.
    for (const x of [0.6, 5.7, 8.3, 13.4]) {
      for (const [y, z] of [[8.6, -7.2], [4.7, -6.7]]) slackBar(s, [x, 0.2, z], [x, y, -0.6], 0.22, 0.22, I.timber, 4); s.boxFaces(55, x, 0.32, -7, 1.2, 0.36, 1.4, I.lead); s.boxFaces(35, x, 4.75, -t - 0.1, 0.5, 8.9, 0.2, 0x9a764c); kitFineIn(s, () => s.span(x - 0.1, 2.9, -4.9, x + 0.1, 3.15, -0.6, I.timber));
    }
    // Its leaf swings out over the step every 9 s, for nobody that can be seen.
    const h = dh - 0.35; owMove(s, "frontleaf", 9, 72, (u) => { const c = u * 9; return owMul(owShift(door + dw / 2, 0.33, 0.1), owTurn("y", 0.12 + 1.35 * owEase(c / 1.8) * (1 - owEase((c - 5) / 2.2)))); }, () => {
      s.span(0.04 - dw, 0, -0.06, 0, h, 0.06, I.oxblood); for (const u of [0.28, 0.72]) for (const [p, q] of [[0.08, 0.42], [0.5, 0.92]]) s.boxFaces(48, -dw * u, h * (p + q) / 2, 0, 0.54, h * (q - p), 0.18, 0x7a3c38); owBall(s, [-dw * 0.9, h * 0.46, 0.16], [0.1, 0.1, 0.1], I.brass, 6, 4);
    }, 3 / 9);
  });
};

// ---- the house that loses its gable ---------------------------------------------------------------
// A brick at a time leaves its end wall on the crossing. Those that have gone hang in a line to the horizon.
const SLACK_GONE = { h: 7.6, rise: 3.6, course: 0.5 };
// How far a course has gone, along the gable from the front.
const slackEaten = (y: number) => (y > 3.2 ? Math.max(0, (y - 3.6) * 0.72) + (Math.round(y / SLACK_GONE.course) % 2 ? 0.45 : 0) : 0);
export const slackBricks: SbDraw = (b, _g, s) => {
  const I = SLACK_INK, W = b.a1 - b.a0, D = b.d, { h: H, rise, course } = SLACK_GONE, t = 0.45, tone = (i: number) => [0x8a4c36, 0x7f4532, 0x934f38, 0x7a4632][(i * 7) % 4];
  owLot(b, s, W, (at) => {
    const flip = owEnds(b)[1] === "street", door = flip ? W - at : at, draw = () => {
      for (let i = 0; i * course < H + rise - 0.2; i++) {
        const y = i * course, m = y + course, e = slackEaten(y), top = m > H ? (m - H) / rise * D / 2 : 0, z0 = -Math.max(e, top, t), z1 = -(D - top), open = e > 0 ? 4 : 0;
        if (z0 > z1) s.boxFaces(2 + (open ? 21 : 0) + (top > 0 ? 36 : 0), t / 2, y + course / 2, (z0 + z1) / 2, t, course, z0 - z1, tone(i)); const y1 = Math.min(H, y + course), x0 = e * 0.8; if (y < H) s.boxFaces(18 + open, (x0 + W) / 2, (y + y1) / 2, -t / 2, W - x0, y1 - y, t, tone(i + 1));
      }
      owQuad(s, [W, 0, 0], [W, 0, -D], [W, H, -D], [W, H, 0], tone(1), [1, 0, 0]); s.tri(W, H, 0, W, H, -D, W, H + rise, -D / 2, tone(1), [1, 0, 0], true); owQuad(s, [0, 0, -D], [W, 0, -D], [W, H, -D], [0, H, -D], shade(tone(2), 0.92), [0, 0, -1]);
      // Inside there is a papered room, open to the air, with a floor and a bed in it.
      s.boxFaces(55, W / 2, 3.82, -D / 2, W - t * 2, 0.25, D - 1, I.wood); owTag(s, OW_ROOM, () => { for (const k of [-1, 1]) owQuad(s, [5.2, 3.95, -D / 2], [5.2, 3.95, -D / 2 + k * (D / 2 - 0.3)], [5.2, H - 0.1, -D / 2 + k * (D / 2 - 0.3)], [5.2, H + rise - 0.3, -D / 2], 0xc9b48c, [-1, 0, 0]); pieceFlat(s, t, 5.2, 3.95, H, -D + 0.3, 0xb8a27a); }); s.span(2.4, 4, -7, 4.6, 4.7, -3.6, I.wood); s.span(2.3, 4.7, -7.1, 4.7, 4.95, -4.5, I.oxblood); s.span(2.5, 4.7, -4.4, 4.5, 5, -3.6, I.chalk);
      // The roof, whose front slope starts where the walls under it do.
      const slope = (x: number, v: number, k: number): OwP => [x, H + rise + 0.1 - (rise + 0.3) * v, -D / 2 + k * (D / 2 + 0.6) * v], x1 = W - 0.01;
      for (let i = 0; i < 6; i++) { const x0 = slackEaten(H + rise * (1 - i / 6)) * 0.8 + (i % 2 ? 0.4 : 0) - 1; owQuad(s, slope(x0, i / 6, 1), slope(x1, i / 6, 1), slope(x1, (i + 1) / 6, 1), slope(x0, (i + 1) / 6, 1), i % 2 ? 0x5a4a44 : 0x63504a, [0, 1, 0.5]); }
      for (const k of [1, -1]) owQuad(s, slope(-0.4, 0, -1), slope(x1, 0, -1), slope(x1, 1, -1), slope(-0.4, 1, -1), k > 0 ? I.umber : shade(I.wood, 0.7), [0, k, -0.5 * k]);
      s.span(9.6, H + 1.8, -6, 10.8, H + rise + 1.6, -4.6, 0x8a4c36); s.span(9.45, H + rise + 1.6, -6.15, 10.95, H + rise + 1.85, -4.45, I.sand);
      pieceFlank(s, -1, 0, D, () => { for (const [u, y] of [[2.3, 1.1], [7.4, 1.1], [7.4, 4.9]]) slackWin(s, D - u, y, 1.3, 1.8, { lit: y > 3, trim: I.chalk }); });
      for (const [i, [u, y]] of [[2.6, 1.1], [W * 0.5, 1.1], [W - 2.6, 1.1], [W * 0.56, 4.9], [W - 2.6, 4.9]].entries()) if (y > 3 || slackBeside(u, 1.4, door)) slackWin(s, u, y, 1.4, 1.8, { lit: i > 1, trim: I.chalk });
      for (const [a, z] of [[0.01, door - 0.95], [door + 0.95, W - 0.01]]) slackBox(s, a, z, 0, 0.6, 0, 0.1, I.umber); slackHood(s, door, I.chalk); slackBehind(s, W, D, 2, 3.6, 3, shade(tone(2), 0.8), b.model);
    };
    if (flip) owMirror(s, W, draw); else draw();
    // One leaves every 1.4 s, and they climb away until they are too small to see.
    const N = 28, secs = N * 1.4, T = owTrack("gablebricks" + (flip ? "b" : "a") + W.toFixed(2), 7, 98, (u) => Array.from({ length: 7 }, (_, k): OwM => {
      const age = u * secs, w = owEase(age / 5), y0 = 6.2 + (k * 5 % 7) * 0.62, far = age * age / (age + 6) * 4.4, x = 0.2 + far, z = -(0.25 + Math.min(slackEaten(y0), 5) * 0.75 * (1 - w) + w * (3.4 + 1.1 * Math.sin(k * 1.7)) + far * 0.02);
      return owMul(owShift(flip ? W - x : x, y0 + 0.25 + 4.6 * w + far * 0.36 + 0.7 * w * Math.sin(k * 2.1), z), owTurn("x", w * Math.sin(k * 3.1) * (0.5 + age * 0.05)), owTurn("y", Math.PI / 2 * (1 - w) + w * (k * 1.3 + age * 0.12)), owTurn("z", w * Math.cos(k * 2.3) * 0.7), owSize(Math.max(0.01, 1 - owEase((age - 26) / 12))));
    }), false);
    for (let i = 0; i < N; i++) owPart(s, T, i % 7, secs, i / N, () => s.box(0, 0, 0, 1.05, 0.5, 0.5, 0xa65a3e));
  });
  slackEntry(s, b, 0x8a4c36);
};
