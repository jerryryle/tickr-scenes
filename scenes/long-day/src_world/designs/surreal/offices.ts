// Building types: the ordinary offices of the Returns, of pale limestone or of bronze between stone piers. Each has an arcade under it, a door to its stairs in one bay of that,
// a plain back, and one of four tops.
import type { SbDraw } from "../common/blocks.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { owDoorFar, owEnds, owLot, owQuad, owSolid, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { hash2 } from "../../../src/rng.ts";
import { drawEntry } from "../../../src/streetdoors.ts";
import { PIECE_G, pieceArcade, pieceBack, pieceBare, pieceBays, pieceCornice, pieceFlank, pieceFlat, pieceLift, pieceProud, pieceSashes, pieceStrips } from "./pieces.ts";

const OFFICE_BASE = 4.6, OFFICE_HIGH = 3.2;   // m: the arcade's height and an upper storey's
// How an office is made up: how wide its bays are, whether its windows run in strips, how much of a bay is window, and the colours of its panels and trim.
interface OfficeLook { bay: number; strips: boolean; wide: number; panel: number; trim: number; wall: number }
// The top of an office from y up: a parapet with a stair head, a storey set back, a lead mansard with dormers, or a low attic over the middle bays.
function officeTop(s: Batch, W: number, d: number, y: number, kind: number, L: OfficeLook, seed: number, ends: readonly string[]) {
  const I = SURREAL_INK, roof = (z0: number, z1: number, x0: number, x1: number, h: number) => owQuad(s, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], shade(I.lead, 1.1), [0, 1, 0]);
  pieceCornice(s, W, y + 0.3, L.trim, d, 0.55, ends); const e0 = ends[0] === "party" ? 0.01 : -0.06, e1 = ends[1] === "party" ? W - 0.01 : W + 0.06;
  if (kind === 1) {
    const e = 1.3, h = 2.9; s.span(e, y + 0.3, -d + 0.6, W - e, y + h, -e, L.wall); s.span(e - 0.2, y + h, -d + 0.4, W - e + 0.2, y + h + 0.3, -e + 0.2, L.trim); roof(-d + 0.5, -e, e, W - e, y + h + 0.31);
    pieceSashes(s, { x0: e + 0.2, x1: W - e - 0.2, y0: y + 0.05, floors: 1, high: 2.9, bays: Math.max(3, Math.round((W - 2 * e) / 2.2)), trim: L.trim, seed: seed + 3, z: -e, wide: 0.55 });
  } else if (kind === 2) {
    const e = 1.5, h = 3, a = y + 0.3, lo = [0, W, -d, 0], hi = [0.9, W - 0.9, -d + e, -e], f = shade(I.slate, 1.05);
    owQuad(s, [lo[0], a, lo[3]], [lo[1], a, lo[3]], [hi[1], a + h, hi[3]], [hi[0], a + h, hi[3]], f, [0, 0.4, 1]); owQuad(s, [lo[0], a, lo[2]], [lo[1], a, lo[2]], [hi[1], a + h, hi[2]], [hi[0], a + h, hi[2]], shade(f, 0.92), [0, 0.4, -1]);
    for (const [i, k] of [[0, -1], [1, 1]]) owQuad(s, [lo[i], a, lo[2]], [lo[i], a, lo[3]], [hi[i], a + h, hi[3]], [hi[i], a + h, hi[2]], shade(f, 0.96), [k, 0.3, 0]); roof(hi[2], hi[3], hi[0], hi[1], a + h);
    const n = Math.max(2, Math.round(W / 3)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * W / n; s.boxFaces(23, x, a + 1.35, -0.95, 1.5, 1.9, 1.5, L.trim); pieceFlat(s, x - 0.5, x + 0.5, a + 0.65, a + 2.05, -0.18, I.pane, hash2(i, seed, 3, 3) < 0.4); }
  } else {
    s.span(0, y + 0.3, -0.35, W, y + 1.1, 0, L.wall); s.span(0, y + 0.3, -d, 0.35, y + 1.1, -0.35, L.wall); s.span(W - 0.35, y + 0.3, -d, W, y + 1.1, -0.35, L.wall); kitFineIn(s, () => s.span(e0, y + 1.1, -0.45, e1, y + 1.24, 0.08, L.trim));
    if (kind === 3) { const w = W * 0.26; s.span(W / 2 - w, y + 1.1, -0.5, W / 2 + w, y + 2.5, 0.02, L.wall); s.span(W / 2 - w - 0.2, y + 2.5, -0.65, W / 2 + w + 0.2, y + 2.75, 0.22, L.trim); s.cyl(W / 2, y + 1.8, 0.04, 0.55, 0.12, L.trim, 16, Math.PI / 2); s.cyl(W / 2, y + 1.8, 0.09, 0.42, 0.06, I.slate, 16, Math.PI / 2); }
  }
  const x = W * (seed % 2 ? 0.3 : 0.7), t = y + [0.32, 3.21, 3.3, 0.32][kind]; s.span(x - 1.3, t, -d * 0.72, x + 1.3, t + 2.1, -d * 0.45, shade(L.wall, 0.9)); kitFineIn(s, () => { s.span(x - 1.45, t + 2.1, -d * 0.72 - 0.15, x + 1.45, t + 2.28, -d * 0.45 + 0.15, L.trim); s.cyl(W - x, t + 0.6, -d * 0.6, 0.3, 1.2, I.lead, 8); s.cone(W - x, t + 1.35, -d * 0.6, 0.5, 0.4, I.lead, 8); });
}
function officeDraw(b: Building, s: Batch, L: OfficeLook) {
  const W = b.a1 - b.a0, d = b.d, M = (k: number) => hash2(b.model, k, 0x51, 0xc3), y1 = PIECE_G + OFFICE_BASE, y = y1 + (b.floors - 1) * OFFICE_HIGH + 0.35, ends = owEnds(b), wins = L.strips ? pieceStrips : pieceSashes;
  owLot(b, s, W, (door) => {
    const bays = Math.max(3, Math.round(W / L.bay)), up = { y0: y1 + 0.1, floors: b.floors - 1, high: OFFICE_HIGH, trim: L.trim, panel: L.panel, wide: L.wide };
    pieceArcade(s, W, OFFICE_BASE, Math.max(2, Math.round(W / 3.6)), L.wall, L.trim, b.model, { d, door, B: b });
    s.boxFaces(51, W / 2, (y1 + y) / 2, -d / 2, W, y - y1, d, L.wall); wins(s, { ...up, x0: 0.3, x1: W - 0.3, bays, seed: b.model }); officeTop(s, W, d, y + pieceLift(b), Math.floor(M(1) * 4), L, b.model, ends);
    if (M(2) < 0.5 && b.floors > 5) { const z = y1 + 0.1 + (b.floors - 2) * OFFICE_HIGH + pieceLift(b); s.span(ends[0] === "party" ? 0.01 : -0.06, z + 0.02, -0.2, ends[1] === "party" ? W - 0.01 : W + 0.06, z + 0.3, 0.3, L.trim); }
    for (const k of [0, 1] as const) {
      const at = k ? W : 0, way = k ? 1 : -1; if (ends[k] === "party") continue;
      pieceFlank(s, way, at, d, () => {
        if (ends[k] === "gap") { pieceBare(s, { x0: 1, x1: d - 1, y0: y1, floors: b.floors - 1, high: OFFICE_HIGH, bays: 2, trim: shade(L.wall, 0.86), seed: b.model + k }); return; }
        // (A side street has windows too, and closed arches under them with lit glass.)
        wins(s, { ...up, x0: 0.4, x1: d - 0.4, bays: Math.max(3, Math.round(d / L.bay)), seed: b.model + 5 }); const G = pieceBays(0.2, d - 0.2, 3.6);
        for (const [i, [a, z]] of G.entries()) { pieceProud(s, a + 0.35, z - 0.35, 0.75, 4, 0, 0.12, L.trim); pieceFlat(s, a + 0.55, z - 0.55, 0.95, 3.8, 0.14, SURREAL_INK.pane, hash2(i, b.model, 7, 7) < 0.7); kitFineIn(s, () => { for (const t of [0.35, 0.65]) { const x = a + 0.55 + (z - a - 1.1) * t; pieceFlat(s, x - 0.05, x + 0.05, 0.95, 3.8, 0.16, L.panel); } pieceFlat(s, a + 0.55, z - 0.55, 2.95, 3.05, 0.16, L.panel); }); }
      });
    }
    pieceBack(s, W, d, () => { pieceBare(s, { x0: 0.5, x1: W - 0.5, y0: PIECE_G + 0.4, floors: b.floors, high: (y - PIECE_G - 0.4) / b.floors, bays: Math.max(2, Math.round(W / 3)), trim: shade(L.wall, 0.86), seed: b.model + 9 }); kitFineIn(s, () => { const n = Math.max(2, Math.round(W / 3)), x = 0.5 + (W - 1) * Math.floor(n / 2) / n; pieceProud(s, x - 0.08, x + 0.08, 0.2, y - 0.6, 0, 0.12, SURREAL_INK.iron); }); });
  });
  owSolid(b, y); owDoorFar(s, b); kitFineIn(s, () => { drawEntry(s, b, { stone: L.trim, wood: L.panel, wall: shade(L.wall, 0.8), head: 1, headC: L.trim }); });
}
export const officeLime: SbDraw = (b, _g, s) => { const m = b.model; officeDraw(b, s, { bay: 2.6 + (m % 3) * 0.3, strips: m % 5 > 1, wide: m % 5 > 1 ? 0.56 + (m % 4) * 0.05 : 0.5, panel: [SURREAL_INK.bronze, 0x565b5e, 0x5a4a3a][m % 3], trim: b.trim, wall: b.wall }); };
// (Its walls are the bronze: the wall's colour is that of the piers between the panels.)
export const officeBronze: SbDraw = (b, _g, s) => { const m = b.model; officeDraw(b, s, { bay: 1.9 + (m % 3) * 0.3, strips: true, wide: 0.78, panel: [0x6b5233, 0x5d4a35, 0x4e5d55][m % 3], trim: shade(b.wall, 1.06), wall: b.wall }); };
