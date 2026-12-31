// Building types: the impossible offices of the Returns, each on a lot of its own. offices.ts has the ordinary ones, and landmarks.ts the hall, the gateway, the mill and the tower that comes apart.
// Each is drawn in its lot's frame (src/kit/surreal.ts owLot), where x runs along the front from 0 to W, y is up and the front faces +z at z = 0.
import type { SbDraw } from "../common/blocks.ts";
import type { OwLine, OwM, OwP } from "../../../src/kit/surreal.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building } from "../../../src/streetbuild.ts";
import type { PieceHouse } from "./pieces.ts";
import { shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { OW_LAMP, OW_PACE, OW_ROOM, OW_SKY, OW_STRIDE, OW_WINDOW, owAxes, owClamp, owClerk, owEase, owEnds, owEven, owFigure, owIn, owLot, owMix, owMod, owMove, owMul, owPacing, owPart, owQuad, owShift, owSize, owSolid, owStand, owTag, owTrack, owTrail, owTurn, owWalker, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { hash2 } from "../../../src/rng.ts";
import { drawEntry } from "../../../src/streetdoors.ts";
import { PIECE_G, pieceArcade, pieceArch, pieceBack, pieceBare, pieceCornice, pieceDesk, pieceFlank, pieceFlat, pieceHouse, piecePavement, pieceProud, pieceSashes, pieceStrips } from "./pieces.ts";

const RET_FACE = -Math.PI / 2;   // the way a figure turns to look at the street
const returnsLoop = (b: Building, k = 1) => hash2(b.model, k, 0x3d, 0x71);   // how far on in its loop a building's movement is
// The windows of a building's back, and of an end that no neighbour stands against.
function returnsSides(b: Building, s: Batch, W: number, o: { y0: number; floors: number; high: number; wall: number; bays?: number; front?: boolean }) {
  const ends = owEnds(b), trim = shade(o.wall, 0.86), wins = { y0: o.y0, floors: o.floors, high: o.high };
  for (const k of [0, 1] as const) if (ends[k] !== "party") pieceFlank(s, k ? 1 : -1, k ? W : 0, b.d, () => { if (o.front) pieceStrips(s, { ...wins, x0: 0.6, x1: b.d - 0.6, bays: 4, trim: SURREAL_INK.chalk, seed: b.model + k }); else pieceBare(s, { ...wins, x0: 1, x1: b.d - 1, bays: 3, trim, seed: b.model + k }); });
  pieceBack(s, W, b.d, () => pieceBare(s, { ...wins, x0: 0.6, x1: W - 0.6, bays: o.bays ?? 4, trim, seed: b.model + 7 }));
}

// Plain windows in the lowest storey's back, and in an end that no neighbour stands against.
function returnsLow(b: Building, s: Batch, W: number, high: number) { returnsSides(b, s, W, { y0: 0.4, floors: 1, high, wall: 0x877d6d, bays: 5 }); }

// It hangs from its own piece of pavement and stands on its chimney pots, and two people walk on the pavement with their heads down.
export const returnsUpside: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, w = W - 0.8, I = SURREAL_INK, house: PieceHouse = { W: w, d: b.d - 1, ground: 3.7, floors: 2, high: 3, roof: 2.5, chimney: 2.3, wall: b.wall, trim: I.chalk, slate: I.slate, door: I.oxblood, awning: I.oxblood, bays: 4, seed: b.model };
  owLot(b, s, W, () => {
    const F = owMul(owShift(W - 0.4, PIECE_G + 3.7 + 6 + 0.5 + 2.5 + 2.3, 0), owTurn("z", Math.PI)); owIn(s, F, () => { pieceHouse(s, house); piecePavement(s, w, house.d + 0.3, 2.1); });
    const A = owPacing(0.8, w - 0.8, 1.15, 0, 1.15), C = owPacing(1.2, w - 0.6, 1.5, 0, 1.08), on = returnsLoop(b) * 20, key = W.toFixed(2); owWalker(s, "upsideA" + key, 0, F, A, on + 3); owWalker(s, "upsideC" + key, 2, F, C, on + 26, OW_PACE * 0.9);
  });
};

// Its front is a relief of stacked cubes, with windows in their sides. The relief goes slowly in through nothing to its own inverse, a front of hollows. Its paint keeps the same three tones, so that the
// picture is of cubes throughout.
export const returnsCubes: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, I = SURREAL_INK, H = 16.4, side = 0.45, across = 2, y0 = PIECE_G + 0.7, y1 = H - 0.9, x0 = side, x1 = W - side, w = (x1 - x0) / across, e = w / Math.sqrt(3), deep = e / Math.sqrt(2), tones = [0xf0e7d3, 0xa2957a, 0x4f4a45];
  // (One polygon in the relief's plane, cut to the frame: x, y and depth.)
  const cut = (P0: number[][], c: number, lit: boolean) => {
    let P = P0; for (const [axis, at, sign] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
      const out: number[][] = []; for (let i = 0; i < P.length; i++) { const p = P[i], n = P[(i + 1) % P.length], d0 = (p[axis] - at) * sign, d1 = (n[axis] - at) * sign; if (d0 >= 0) out.push(p); if (d0 >= 0 !== d1 >= 0) out.push(p.map((v, k) => owMix(v, n[k], d0 / (d0 - d1)))); } P = out;
    }
    owTag(s, lit ? OW_WINDOW : -1, () => { for (let k = 1; k + 1 < P.length; k++) s.tri(P[0][0], P[0][1], P[0][2], P[k][0], P[k][1], P[k][2], P[k + 1][0], P[k + 1][1], P[k + 1][2], c, [0, 0, 1], true); });
  };
  owLot(b, s, W, () => {
    s.span(0, PIECE_G, -b.d, W, H, -2 * deep - 0.12, I.grey); for (const x of [0, W - side]) s.span(x, PIECE_G, -2 * deep - 0.12, x + side, H, 0, b.wall); s.span(-0.05, PIECE_G, -3, W + 0.05, y0, 0.12, I.lead); s.span(side, y1, -4, W - side, H, -0.01, b.wall); pieceCornice(s, W, H + 0.3, I.chalk, b.d, 0.55, owEnds(b));
    returnsSides(b, s, W, { y0: 1, floors: 4, high: 3.5, wall: b.wall, bays: 3 });
    const pose = (t: number) => { const v = owClamp(2 * Math.cos(t * Math.PI * 2), -1, 1); return owMul(owShift(0, 0, -deep - 0.05), owSize(1, 1, (v < 0 ? -1 : 1) * owEase(Math.abs(v)))); };
    owMove(s, "cubes" + W.toFixed(2), 11, 66, pose, () => owEven(s, () => {
      const h = Math.sqrt(3) / 2 * e, ways = [[-h, e / 2], [h, e / 2], [0, -e]];
      for (let j = -1; j < 7; j++) for (let i = -1; i <= across; i++) for (const [k, [u, v]] of [[ways[0], ways[1]], [ways[0], ways[2]], [ways[1], ways[2]]].entries()) {
        const cx = x0 + (i + (owMod(j, 2) ? 0.5 : 0)) * w, cy = y0 + 0.3 * e + j * 1.5 * e, at = (m: number, n: number) => [cx + u[0] * m + v[0] * n, cy + u[1] * m + v[1] * n, deep * (1 - m - n)], g = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
        if (!k) { cut(g, tones[0], false); continue; }
        const p = 0.27, q = 0.73, o = [at(p, p), at(q, p), at(q, q), at(p, q)]; for (let r = 0; r < 4; r++) { const n = (r + 1) % 4; cut([g[r], g[n], o[n], o[r]], tones[k], false); }
        cut(o, k === 1 ? 0x474b4e : 0x2d3032, hash2(i, j, k, 8) < 0.55);
      }
    }), returnsLoop(b));
  });
  owSolid(b, H);
};

// Its middle storeys are missing. The office on top of the lower part goes on working, and a lift crosses the empty air.
export const returnsGap: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, lo = 4.6, hi = 10.4, H = 20.6, c = b.wall, key = W.toFixed(2);
  owLot(b, s, W, (door) => {
    pieceArcade(s, W, lo - 0.2 - PIECE_G, 4, c, I.chalk, b.model, { d, door, B: b }); owTag(s, OW_ROOM, () => s.boxTop(W / 2, lo - 0.01, -d / 2, W, 0.02, d, I.woodPale)); s.span(-0.12, lo - 0.45, -d - 0.05, W + 0.12, lo - 0.02, 0.16, I.chalk);
    s.span(0, hi, -d, W, H, 0, c); pieceStrips(s, { x0: 0.4, x1: W - 0.4, y0: hi + 0.2, floors: 3, high: 3.1, bays: 5, trim: I.chalk, seed: b.model }); pieceCornice(s, W, H + 0.3, I.chalk, d, 0.55, owEnds(b)); returnsSides(b, s, W, { y0: hi + 0.2, floors: 3, high: 3.1, wall: c, front: true }); returnsLow(b, s, W, lo - 0.6);
    // The upper cut: the walls' thickness in pale stone, and between them the ceiling that was left open, with its beams and lamps.
    const y = hi - 0.03, t = 0.5, under = (a: number, z: number, z0: number, z1: number, h: number, ink: number) => owQuad(s, [a, h, z0], [z, h, z0], [z, h, z1], [a, h, z1], ink, [0, -1, 0]);
    under(0, W, -t, 0, y, 0xe8dfca); under(0, W, -d, -d + t, y, 0xe8dfca); under(0, t, -d + t, -t, y, 0xe8dfca); under(W - t, W, -d + t, -t, y, 0xe8dfca); owTag(s, OW_ROOM, () => under(t, W - t, -d + t, -t, y, 0x7d705c)); for (let x = 1.6; x < W - 1; x += 1.75) s.span(x, y - 0.22, -d + t, x + 0.24, y - 0.01, -t, I.umber);
    const desks: [number, number][] = [[3.5, -1.7], [W - 2.2, -1.7], [3.5, -5.2], [W - 2.2, -5.2]];
    for (const [x, z] of desks) { owTag(s, OW_LAMP, () => s.cone(x - 0.6, hi - 1.55, z - 0.35, 0.42, 0.34, 0xd8c79a, 10)); s.cyl(x - 0.6, hi - 0.82, z - 0.35, 0.03, 1.2, I.bronze, 4); }
    const F = owShift(0, lo, 0), on = returnsLoop(b); owIn(s, F, () => { for (const [x, z] of desks) pieceDesk(s, x, z); s.span(0.6, 0, -8.6, 2.1, 1.9, -7.8, I.umber); s.cyl(W - 0.9, 0.95, -7.6, 0.05, 1.9, I.umber, 6); s.box(W - 0.9, 1.75, -7.6, 0.5, 0.06, 0.06, I.umber); s.cyl(W - 0.68, 1.86, -7.6, 0.17, 0.14, 0x131417, 8); });
    for (const [i, [x, z]] of desks.entries()) owClerk(s, i % 3, `gap${i}${key}`, F, x, z, on + i * 0.3); owWalker(s, "gapBoy" + key, 0, F, owPacing(1.2, W - 1.4, -3.4, 0, 1.08), on * 20 + 5);
    // The lift goes up into the upper floors in six seconds, waits out of sight there, and comes down again.
    owMove(s, "gapLift" + key, 14, 84, (q) => { const u = q * 14; return owShift(W / 2 - 0.1, owMix(0.9, hi + 0.6, owEase(u / 6) - owEase((u - 7) / 6)), -1.35); }, () => {
      const r = 1.05; for (const x of [-r, r]) for (const z of [-r, r]) s.box(x, 1.4, z, 0.12, 2.8, 0.12, I.bronze); s.box(0, -0.06, 0, 2.3, 0.12, 2.3, I.bronze); s.box(0, 2.85, 0, 2.4, 0.2, 2.4, I.bronze); s.box(0, 1, -r, 2.1, 0.08, 0.06, I.bronze);
      owTag(s, OW_LAMP, () => s.box(0, 2.72, 0, 1.4, 0.06, 1.4, 0xe8dcb8)); owTag(s, OW_ROOM, () => s.box(0, 1.5, -r + 0.02, 1.9, 2.4, 0.04, 0xcdb98e)); owFigure(s, 1, owShift(0, 0, 0), owStand(0, 0, 0.1, RET_FACE));
    }, on);
  });
  drawEntry(s, b, { stone: I.chalk, wood: I.bronze, wall: shade(c, 0.8) });
};

// Its storeys each face another way and go on turning, once a minute. Each has a front door of its own, and somebody stands at the three lowest.
export const returnsTower: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, I = SURREAL_INK, side = 9.8, high = 3.3, r = side / 2, base = 4.3, z = -7.4, n = 6, foot = 12.4, on = returnsLoop(b);
  owLot(b, s, W, () => {
    owIn(s, owShift(W / 2 - foot / 2, 0, z + foot / 2), () => {
      pieceArcade(s, foot, base - PIECE_G, 4, I.grey, I.chalk, b.model, { deep: 2, d: foot }); for (const w of [-1, 1] as const) pieceFlank(s, w, w < 0 ? 0 : foot, foot, () => { for (let i = 0; i < 4; i++) { const e = (i + 0.5) * foot / 4; pieceProud(s, e - 1, e + 1, 0.9, 3.5, 0, 0.12, I.chalk); pieceFlat(s, e - 0.8, e + 0.8, 1.1, 3.3, 0.14, I.pane, i !== 2); } });
      pieceBack(s, foot, foot, () => pieceBare(s, { x0: 1, x1: foot - 1, y0: 0.6, floors: 1, high: 3.4, bays: 4, trim: 0x74695a, seed: b.model }));
    });
    owIn(s, owShift(W / 2, 0, z), () => {
      s.cyl(0, base + 0.3, 0, 3.4, 0.5, I.bronze, 20);
      const turning = (i: number, draw: () => void) => owMove(s, "towerTurn", 60, 120, (u) => owTurn("y", u * Math.PI * 2), () => owIn(s, owShift(0, base + 0.5 + i * high, 0), draw), on + (i * 0.3 - 0.5) / (Math.PI * 2));
      for (let i = 0; i < n; i++) turning(i, () => {
        s.box(0, high / 2 - 0.02, 0, side, high - 0.06, side, i % 2 ? I.putty : b.wall); s.box(0, high - 0.17, 0, side + 0.5, 0.32, side + 0.5, I.chalk); s.box(0, 0.12, 0, side + 0.2, 0.24, side + 0.2, I.lead);
        for (let f = 0; f < 4; f++) owIn(s, owMul(owTurn("y", f * Math.PI / 2), owShift(-r, 0, r)), () => {
          const wins = (x0: number, x1: number, bays: number) => pieceSashes(s, { x0, x1, y0: -0.05, floors: 1, high, bays, trim: I.chalk, seed: b.model + f + i * 7, wide: 0.5 }); if (f) { wins(0.2, side - 0.2, 4); return; }
          wins(0.2, 3.3, 1); wins(side - 3.3, side - 0.2, 1); pieceProud(s, r - 1.05, r + 1.05, 0.2, 2.95, 0, 0.3, I.chalk); pieceFlat(s, r - 0.7, r + 0.7, 0.25, 2.3, 0.31, I.oxblood); pieceFlat(s, r - 0.7, r + 0.7, 2.38, 2.75, 0.31, I.pane, true); s.span(r - 1.3, 0.01, 0, r + 1.3, 0.25, 1.45, I.chalk);
        });
        if (i < 3) owFigure(s, i, owShift(0, 0, 0), owStand(0.1, 0.25, r + 0.95, RET_FACE));
      });
      turning(n, () => { s.box(0, 0.5, 0, 6.4, 1, 6.4, I.grey); s.box(0, 1.1, 0, 6.9, 0.3, 6.9, I.chalk); s.cone(0, 3.05, 0, 4.4, 3.6, I.slate, 4, 0, Math.PI / 4); s.cyl(0, 5.8, 0, 0.07, 2.4, I.bronze, 6); s.ico(0, 7.05, 0, 0.22, I.brass); });
    });
  });
};

// It lies on its side over an arcade. Its pavement goes up the wall next door, and its people walk up it.
export const returnsTurned: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, y = 4.5, w = 10.4, key = W.toFixed(2), on = returnsLoop(b) * 20;
  owLot(b, s, W, (door) => {
    pieceArcade(s, W, y - 0.2 - PIECE_G, 5, I.grey, I.chalk, b.model, { d, door, B: b }); const ends = owEnds(b);
    for (const k of [0, 1] as const) if (ends[k] !== "party") pieceFlank(s, k ? 1 : -1, k ? W : 0, d, () => { for (let i = 0; i < 4; i++) { const x = (i + 0.5) * d / 4; pieceProud(s, x - 1, x + 1, 0.9, 3.7, 0, 0.12, I.chalk); pieceFlat(s, x - 0.8, x + 0.8, 1.1, 3.5, 0.14, I.pane, i !== 1); } });
    pieceBack(s, W, d, () => pieceBare(s, { x0: 0.6, x1: W - 0.6, y0: 0.6, floors: 1, high: 3.4, bays: 5, trim: 0x74695a, seed: b.model }));
    const F = owAxes([W - 0.7, y, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]); owIn(s, F, () => { pieceHouse(s, { W: w, d: d - 0.6, ground: 3.7, floors: 2, high: 2.9, roof: 2, chimney: 1.6, wall: b.wall, trim: I.chalk, slate: I.slate, door: I.green, awning: I.navy, bays: 4, seed: b.model }); piecePavement(s, w, d, 2.05); });
    owWalker(s, "turnedA" + key, 0, F, owPacing(0.5, w - 0.4, 1.1, 0, 1.15), on); owWalker(s, "turnedC" + key, 2, F, owPacing(0.9, w - 1.6, 1.5, 0, 1.08), on + 20, OW_PACE * 0.92);
  });
  drawEntry(s, b, { stone: I.chalk, wood: I.bronze, wall: shade(I.grey, 0.8) });
};

// Its front is all stairs. Every flight has steps on its underside too, and the clerks on those walk with their heads down.
const RET_STAIR = { n: 18, tread: 0.6, rise: 0.32, thick: 0.62, wide: 1.35 };
export const returnsStairs: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, S = RET_STAIR, up = S.n * S.rise, x0 = (W - S.n * S.tread) / 2, x1 = W - x0, H = 19.6, back = -3.1, lane = [-0.15 - S.wide / 2, -1.7 - S.wide / 2], y = (f: number) => PIECE_G + f * up, key = W.toFixed(2);
  const flight = (f: number) => { const way = f % 2 ? -1 : 1; return { way, z: lane[f % 2], x: (k: number) => (way > 0 ? x0 : x1) + way * (k + 0.5) * S.tread, top: (k: number) => y(f) + (k + 1) * S.rise }; };
  owLot(b, s, W, () => {
    s.span(0, PIECE_G, -d, W, H, back, 0x8f8672); for (const x of [0, W - 0.45]) s.span(x, PIECE_G, back, x + 0.45, H - 1, 0, b.wall); s.span(0, H - 1, back, W, H, 0, b.wall); pieceCornice(s, W, H + 0.3, I.chalk, d, 0.55, owEnds(b)); returnsSides(b, s, W, { y0: 1, floors: 5, high: 3.5, wall: 0x8f8672, front: true });
    // Behind the flights the wall is pale ground glass between piers, on which the figures show dark by day and by night.
    for (let i = 0; i < 6; i++) for (let f = 0; f < 5; f++) { const x = 0.6 + (i + 0.5) * (W - 1.2) / 6; pieceFlat(s, x - 1.05, x + 1.05, 0.5 + f * 3.6, 3.85 + f * 3.6, back + 0.03, 0xdcd5c2, true); }
    for (let f = 0; f < 3; f++) { const L = flight(f); for (let k = 0; k < S.n; k++) { const t = L.top(k), lo = Math.max(PIECE_G, t - S.thick); s.box(L.x(k), (t + lo) / 2, L.z, S.tread, t - lo, S.wide, k % 2 ? 0x7d5d52 : 0x6b4f46); s.box(L.x(k) - L.way * S.tread * 0.46, t - S.rise / 2 + 0.005, L.z, S.tread * 0.1, S.rise, S.wide + 0.04, 0x3d302b); } }
    for (const f of [1, 2, 3]) { const right = f % 2 === 1, x = right ? (x1 + W - 0.45) / 2 : (x0 + 0.45) / 2; s.span(right ? x1 : 0.45, y(f) - 0.34, back, right ? W - 0.45 : x0, y(f), -0.01, I.chalk); pieceFlat(s, x - 0.55, x + 0.55, y(f), y(f) + 2.4, back + 0.05, I.oxblood); pieceFlat(s, x - 0.55, x + 0.55, y(f) - 2.7, y(f) - 0.34, back + 0.05, I.oxblood); }
    // The upright come out of the pier at the foot, climb all three flights and go in at the last door. Their landings are crossed in three steps.
    const size = 1.12, door = back - 0.75, edge = (f: number) => f % 2 ? x1 : x0, out = (f: number) => f % 2 ? 1 : -1, above: OwP[] = [], L0 = flight(0);
    for (let k = -4; k < 0; k++) above.push([L0.x(k), PIECE_G, L0.z]);
    owQuad(s, [0.46, PIECE_G, L0.z - 0.55], [0.46, PIECE_G, L0.z + 0.55], [0.46, PIECE_G + 2.4, L0.z + 0.55], [0.46, PIECE_G + 2.4, L0.z - 0.55], I.gloom, [1, 0, 0]);
    for (let f = 0; f < 3; f++) {
      const L = flight(f), e = edge(f + 1), o = out(f + 1), h = y(f + 1); for (let k = 0; k < S.n; k++) above.push([L.x(k), L.top(k), L.z]);
      if (f < 2) for (const [q, u] of [[0.35, 0], [0.75, 0.5], [0.35, 1]]) above.push([e + o * q, h, owMix(lane[f % 2], lane[(f + 1) % 2], u)]); else for (let i = 0; i <= 5; i++) above.push([e + o * Math.min(0.75, 0.35 + i * 0.4), h, owMix(L.z, door, i / 5)]);
    }
    // Those underneath come out of a door that hangs from one landing, climb the underside of the second or the third flight, and go in at the door under the next landing.
    const below = (f: number): OwP[] => {
      const L = flight(f), P: OwP[] = [], land = (g: number, i: number, n: number): OwP => [edge(g) + out(g) * Math.min(0.75, 0.35 + i * 0.4), -(y(g) - 0.34), -owMix(L.z, door, i / n)], n = f % 2 ? 3 : 5;
      for (let i = n; i >= 0; i--) P.push(land(f, i, n)); for (let k = 0; k < S.n; k++) P.push([L.x(k), -(L.top(k) - S.thick), -L.z]); for (let i = 0; i <= n; i++) P.push(land(f + 1, i, n)); return P;
    };
    const head: OwM = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0], foot = owShift(0, 0, 0), on = returnsLoop(b);
    for (const [r, P] of [above, below(1), below(2)].entries()) { const T = owTrail(P, size), many = r ? 4 : 10; for (let i = 0; i < many; i++) owWalker(s, `stairs${r}${key}`, i + r, r ? head : foot, T, (on * 7 + i + r * 0.4) * T.steps / many); }
  });
  owSolid(b, H);
};

// It stands in its own doorway, again and again, under noon sky. Men come out of the smallest, and have grown to full size by the last.
const RET_NEST = { half: 7.9, spring: 8.1, hole: 0.625, ratio: 0.52, step: 3, levels: 6 };   // m, the outline's half width and springing; the opening's and the copy's sizes in it; m from the first front to the second
export const returnsNest: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, N = RET_NEST, n = 16, Z = N.step / (1 - N.ratio);
  // The outline at `k` times its size: up one side, over and down the other.
  const outline = (k: number): [number, number][] => [[-N.half * k, 0], ...Array.from({ length: n + 1 }, (_, i): [number, number] => { const a = Math.PI * i / n; return [-Math.cos(a) * N.half * k, (N.spring + Math.sin(a) * N.half) * k]; }), [N.half * k, 0]];
  const band = (k0: number, k1: number, z: number, c: number, face = 1) => { const A = outline(k0), B = outline(k1); for (let i = 0; i + 1 < A.length; i++) owQuad(s, [A[i][0], A[i][1], z], [A[i + 1][0], A[i + 1][1], z], [B[i + 1][0], B[i + 1][1], z], [B[i][0], B[i][1], z], c, [0, 0, face]); };
  const skin = (k: number, z0: number, z1: number, c: number, out: number) => { const A = outline(k); for (let i = 0; i + 1 < A.length; i++) { const [p, r] = [A[i], A[i + 1]]; owQuad(s, [p[0], p[1], z0], [r[0], r[1], z0], [r[0], r[1], z1], [p[0], p[1], z1], c, [(p[0] + r[0]) * out, (p[1] + r[1] - (i && i + 2 < A.length ? 2 * N.spring * k : p[1] + r[1])) * out, 0]); } };
  const front = (deep: number, roof: number) => {
    band(N.hole, 1, 0, b.wall); skin(N.hole, 0, -2.4, 0xa79e89, -1); skin(1, 0, -deep, roof, 1); band(N.hole, N.hole + 0.05, 0.12, I.chalk); skin(N.hole + 0.05, 0, 0.12, I.chalk, 1); band(0.94, 1.02, 0.3, I.chalk); skin(1.02, 0.3, -0.4, I.chalk, 1); skin(0.94, 0.3, 0, I.umber, -1);
    for (let i = 1; i < 12; i++) if (i !== 6) { const a = Math.PI * i / 12, p = (r: number, e: number): OwP => { const k = r * N.half; return [-Math.cos(a) * k + Math.sin(a) * e, N.spring * r + Math.sin(a) * k + Math.cos(a) * e, 0.02]; }; owQuad(s, p(N.hole + 0.05, -0.05), p(N.hole + 0.05, 0.05), p(0.94, 0.05), p(0.94, -0.05), 0x8f8672, [0, 0, 1]); }
    for (const q of [-1, 1]) { const x = q * N.half * 0.79; pieceProud(s, x - 1.35, x + 1.35, 0, 0.7, 0, 0.16, I.lead); for (const y of [1.3, 4.3]) { pieceProud(s, x - 0.72, x + 0.72, y, y + 2.2, 0, 0.1, I.chalk); pieceFlat(s, x - 0.5, x + 0.5, y + 0.2, y + 2, 0.12, I.pane, true); pieceFlat(s, x - 0.04, x + 0.04, y + 0.2, y + 2, 0.14, I.bronze); } }
    s.span(-0.55, (N.spring + N.half) * N.hole - 0.1, 0, 0.55, (N.spring + N.half) * N.hole + 1.7, 0.34, I.chalk);
  };
  owLot(b, s, W, () => owIn(s, owShift(W / 2, PIECE_G, 0), () => {
    for (let l = 0; l < N.levels; l++) { const k = N.ratio ** l; owIn(s, owMul(owShift(0, 0, -Z * (1 - k)), owSize(k)), () => front(l ? 2.4 : d, l ? 0xa79e89 : I.slate)); }
    // The floor, the doorway in the first arch's side where the men go in, and the sky behind and all round.
    const R = N.half * N.hole, end = 0.36, zDoor = -Z * (1 - N.ratio ** end), O = outline(N.hole), za = -2.4, zb = -d + 0.05; owQuad(s, [-R, 0.01, 0], [R, 0.01, 0], [R, 0.01, -d], [-R, 0.01, -d], I.flag, [0, 1, 0]);
    owQuad(s, [R - 0.02, 0.01, zDoor - 0.55], [R - 0.02, 0.01, zDoor + 0.55], [R - 0.02, 2.3, zDoor + 0.55], [R - 0.02, 2.3, zDoor - 0.55], I.gloom, [-1, 0, 0]);
    owTag(s, OW_SKY, () => { for (let i = 0; i + 1 < O.length; i++) { const [p, r] = [O[i], O[i + 1]], m: OwP = [-(p[0] + r[0]), i && i + 2 < O.length ? 2 * N.spring * N.hole - p[1] - r[1] : 0, 0]; owQuad(s, [p[0], p[1], za], [r[0], r[1], za], [r[0], r[1], zb], [p[0], p[1], zb], 0xffffff, m); s.tri(0, 0, zb, p[0], p[1], zb, r[0], r[1], zb, 0xffffff, [0, 0, 1], true); } });
    // (Its back is walled up, with windows.)
    const A = outline(1); for (let i = 0; i + 1 < A.length; i++) s.tri(0, 0, -d, A[i][0], A[i][1], -d, A[i + 1][0], A[i + 1][1], -d, shade(b.wall, 0.9), [0, 0, -1]); owIn(s, owShift(-W / 2, 0, 0), () => pieceBack(s, W, d, () => pieceBare(s, { x0: 2.6, x1: W - 2.6, y0: 0.5, floors: 4, high: 3, bays: 4, trim: shade(b.wall, 0.8), seed: b.model })));
    // Each step takes a man the same share of the way to the next front, so his stride grows as he does. Past the door he waits inside the wall for his turn.
    const each = 6, start = N.levels - 1, out = (start - end) * each, big = 1.12, last = big * N.ratio ** end, stride = OW_STRIDE * last, side = Math.ceil((R + 0.5) / stride), all = Math.ceil((out + side) / each) * each;
    const line: OwLine = (q) => { if (q <= out) { const k = N.ratio ** (start - Math.max(-1, q) / each); return { x: 0, y: 0.01, z: -Z * (1 - k), yaw: RET_FACE, size: big * k }; } const u = Math.min(q - out, side + 1); return { x: u * stride, y: 0.01, z: zDoor, yaw: RET_FACE * (1 - owEase(u / 1.5)), size: last }; };
    for (let i = 0; i < all / each; i++) owWalker(s, "nest", [0, 1, 0, 2][i % 4], owShift(0, 0, 0), { line, steps: all, open: true }, i * each + returnsLoop(b) * all);
  }));
};

// It stands on one corner, on a square of its own flags.
export const returnsCorner: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, I = SURREAL_INK, e = 8.5, k = 1 / Math.sqrt(3), c = k, q = Math.sqrt(1 - k * k), h = (e + 0.4) / 2 * Math.sqrt(3), v = [-Math.sqrt(0.5), 0, Math.sqrt(0.5)], t = 1 - c;
  // (Turned so that the line through two opposite corners is upright, and then about that line, so that its foundation is away from the road.)
  const tip: OwM = [c + t * v[0] * v[0], -q * v[2], t * v[0] * v[2], 0, q * v[2], c, -q * v[0], 0, t * v[0] * v[2], q * v[0], c + t * v[2] * v[2], 0], yaw = Math.atan2(-tip[1], -tip[9]) + Math.PI * 0.75;
  owLot(b, s, W, () => {
    owIn(s, owMul(owShift(W / 2, PIECE_G + h, -7.35), owTurn("y", -yaw), tip), () => {
      s.box(0, 0, 0, e, e, e, b.wall);
      for (let f = 0; f < 4; f++) owIn(s, owMul(owTurn("y", f * Math.PI / 2), owShift(-e / 2, -e / 2, e / 2)), () => {
        pieceSashes(s, { x0: 0.4, x1: e - 0.4, y0: 2.7, floors: 2, high: 2.6, bays: 3, trim: I.chalk, seed: b.model + f, wide: 0.52 }); if (f % 2) { pieceSashes(s, { x0: 0.4, x1: e - 0.4, y0: 0.2, floors: 1, high: 2.5, bays: 3, trim: I.chalk, seed: b.model + 5 + f, wide: 0.52 }); return; }
        pieceProud(s, e / 2 - 0.95, e / 2 + 0.95, 0, 2.6, 0, 0.24, I.chalk); pieceFlat(s, e / 2 - 0.6, e / 2 + 0.6, 0.1, 2.2, 0.26, I.navy); for (const u of [-2.6, 2.6]) { pieceProud(s, e / 2 + u - 1.1, e / 2 + u + 1.1, 0.5, 2.3, 0, 0.12, I.bronze); pieceFlat(s, e / 2 + u - 0.95, e / 2 + u + 0.95, 0.65, 2.15, 0.14, I.pane, true); }
      });
      for (const y of [-e / 2 + 0.12, -e / 2 + 2.72, e / 2 - 0.17]) s.box(0, y, 0, e + 0.4, y > 0 ? 0.42 : 0.3, e + 0.4, y < -e / 2 + 1 ? I.lead : I.chalk); s.box(0, e / 2 + 0.04, 0, e - 0.7, 0.14, e - 0.7, I.slate);
      for (const [x, z] of [[-2, -2], [2.2, 1.6]]) { s.box(x, e / 2 + 0.7, z, 1.5, 1.4, 0.9, I.rose); for (const u of [-0.4, 0.4]) s.cyl(x + u, e / 2 + 1.65, z, 0.18, 0.5, 0xa0674a, 8); }
    });
    s.boxTop(W / 2, PIECE_G + 0.02, -b.d / 2, W, 0.02, b.d, I.flag); s.box(W / 2, PIECE_G + 0.05, -7.35, 1.3, 0.1, 1.3, I.kerb);
  });
};

// Its lift has no top and no bottom. The open cars go up one side and over the top, and come down the other upside down with everybody in them.
export const returnsLift: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, H = 18.8, m = W / 2, half = 2.7, spring = 9.4, deep = 2.6, r = 1.35, gap = 3.35, c = b.wall, bend = Math.PI * r, long = spring + 3.4, all = 2 * long + 2 * bend, n = Math.floor(all / gap);
  owLot(b, s, W, () => {
    s.span(0, PIECE_G, -d, W, H, -deep, c); for (const [a, z] of [[0, m - half - 0.5], [m + half + 0.5, W]]) s.span(a, PIECE_G, -deep, z, H, 0, c); s.span(m - half - 0.5, 13.4, -deep, m + half + 0.5, H, 0, c);
    pieceArch(s, m - half - 0.5, m + half + 0.5, PIECE_G, 13.4, m, half, spring, 0, deep, c, I.chalk, 0x6d6353); pieceFlat(s, m - half, m + half, PIECE_G, 13.3, -deep + 0.02, I.gloom); s.span(m - half, PIECE_G, 0.12, m + half, 0.7, 0.4, I.bronze); pieceFlat(s, m - 0.09, m + 0.09, PIECE_G, spring, -deep + 0.1, I.brass);
    for (const [x0, x1, k] of [[0.2, m - half - 0.55, 1], [m + half + 0.55, W - 0.2, 2]]) pieceStrips(s, { x0, x1, y0: 0.9, floors: 5, high: 3.3, bays: 1, trim: I.chalk, seed: b.model + k, wide: 0.62 }); pieceStrips(s, { x0: m - half, x1: m + half, y0: 14, floors: 1, high: 3.4, bays: 2, trim: I.chalk, seed: b.model + 4 }); pieceCornice(s, W, H + 0.3, I.chalk, d, 0.55, owEnds(b));
    returnsSides(b, s, W, { y0: 0.9, floors: 5, high: 3.3, wall: c, front: true });
    const pose = (u: number) => {
      let q = u * all, x = -r, y = 0, a = 0; if (q < long) y = q - 3.4; else if ((q -= long) < bend) { a = -q / r; x = -Math.cos(q / r) * r; y = spring + Math.sin(q / r) * r; } else if ((q -= bend) < long) { a = -Math.PI; x = r; y = spring - q; } else { q -= long; a = -Math.PI - q / r; x = Math.cos(q / r) * r; y = -3.4 - Math.sin(q / r) * r; }
      return owMul(owShift(x, y, -0.8), owTurn("z", a));
    };
    owIn(s, owShift(m, 0, 0), () => { for (let i = 0; i < n; i++) owMove(s, "liftCar", all / 0.85, 240, pose, () => {
      const w = 0.95, h = 1.2; for (const y of [-h, h]) s.box(0, y, 0, 2 * w, 0.14, 1.7, I.bronze); for (const x of [-w, w]) { s.box(x, 0, 0.8, 0.12, 2 * h, 0.12, I.bronze); owTag(s, OW_ROOM, () => s.box(x, 0, -0.03, 0.08, 2 * h, 1.6, 0xa08a62)); }
      owTag(s, OW_ROOM, () => s.box(0, 0, -0.82, 2 * w - 0.1, 2 * h - 0.14, 0.05, 0xe2d5b2)); owFigure(s, [0, 2, 1][i % 3], owShift(0, 0, 0), owStand(0, -1.13, 0.15, RET_FACE, 1.08));
    }, i / n + returnsLoop(b)); });
  });
  owSolid(b, H);
};
