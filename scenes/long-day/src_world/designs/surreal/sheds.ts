// Building types: the ordinary works of the Slackworks, a shed of one or two storeys and a brick store. They are plain, low and long, with soot on the walls and a yard behind.
import type { SbDraw } from "../common/blocks.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building } from "../../../src/streetbuild.ts";
import { shade } from "../../../src/colour.ts";
import { kitFineIn } from "../../../src/kit/kit.ts";
import { owDoorFar, owEnds, owLot, owQuad, owSolid, SURREAL_INK } from "../../../src/kit/surreal.ts";
import { hash2 } from "../../../src/rng.ts";
import { drawEntry } from "../../../src/streetdoors.ts";
import { PIECE_G, pieceBack, pieceBare, pieceBays, pieceDoorWall, pieceFlank, pieceFlat, pieceProud } from "./pieces.ts";

// A loading door, whose two leaves are boarded and hang from a rail.
function shedLoading(s: Batch, x: number, w: number, h: number, c: number) {
  const g = PIECE_G; pieceProud(s, x - w / 2 - 0.2, x + w / 2 + 0.2, g, g + h + 0.25, 0, 0.1, shade(SURREAL_INK.chalk, 0.85)); pieceFlat(s, x - w / 2, x + w / 2, g, g + h, 0.12, c);
  kitFineIn(s, () => { s.span(x - w / 2 - 0.3, g + h + 0.02, 0.1, x + w / 2 + 0.3, g + h + 0.14, 0.24, SURREAL_INK.iron); pieceFlat(s, x - 0.04, x + 0.04, g, g + h, 0.14, shade(c, 0.6)); for (const y of [0.35, h * 0.55, h - 0.35]) pieceFlat(s, x - w / 2, x + w / 2, g + y - 0.1, g + y + 0.1, 0.135, shade(c, 0.82)); });
}
// A works' window: a wide one of many small panes.
function shedWindow(s: Batch, x0: number, x1: number, y0: number, y1: number, lit: boolean, trim: number) {
  pieceFlat(s, x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, 0.05, trim); pieceFlat(s, x0, x1, y0, y1, 0.07, 0x4a4f50, lit);
  kitFineIn(s, () => { s.span(x0 - 0.2, y0 - 0.24, 0, x1 + 0.2, y0 - 0.12, 0.16, trim); const n = Math.max(2, Math.round((x1 - x0) / 0.7)); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; pieceFlat(s, x - 0.03, x + 0.03, y0, y1, 0.09, trim); } for (const t of [0.35, 0.68]) { const y = y0 + (y1 - y0) * t; pieceFlat(s, x0, x1, y - 0.03, y + 0.03, 0.09, trim); } });
}
// A roof and the walls under it, whose outline [x, y] from left to right is the same from the front to the back.
function shedSpans(s: Batch, d: number, P: readonly (readonly [number, number])[], base: number, wall: number, roof: number, glass: (i: number) => boolean) {
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, ay] = P[i], [cx, cy] = P[i + 1]; if (cx - ax < 0.01 && !glass(i)) continue;
    for (const [z, k, t] of [[0, 1, 1], [-d, -1, 0.9]]) if (cx - ax > 0.01) owQuad(s, [ax, base, z], [cx, base, z], [cx, cy, z], [ax, ay, z], shade(wall, t), [0, 0, k]);
    owQuad(s, [ax, ay, 0.25], [cx, cy, 0.25], [cx, cy, -d - 0.25], [ax, ay, -d - 0.25], glass(i) ? 0x6b7072 : shade(roof, i % 2 ? 0.94 : 1.05), [ay - cy, Math.max(0.01, cx - ax), 0]);
    if (cx - ax > 0.01) kitFineIn(s, () => owQuad(s, [ax, ay - 0.16, 0.25], [cx, cy - 0.16, 0.25], [cx, cy, 0.25], [ax, ay, 0.25], shade(roof, 0.75), [0, 0, 1]));
  }
}
export const shedPlain: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, M = (k: number) => hash2(b.model, k, 0x5e, 0xd1), g = PIECE_G, two = b.floors > 1, eave = g + (two ? 6.2 : 4.4), ends = owEnds(b), c = b.wall, trim = shade(c, 1.22), wood = b.accent, kind = Math.floor(M(1) * 3), P: [number, number][] = []; let top = eave;
  if (kind === 0) { const n = W > 18 ? 2 : 1, w = W / n; P.push([0, eave]); for (let i = 0; i < n; i++) P.push([(i + 0.5) * w, eave + w * 0.22], [(i + 1) * w, eave]); top = eave + w * 0.22; }
  else if (kind === 1) { const n = Math.max(2, Math.round(W / 5)), w = W / n; for (let i = 0; i < n; i++) P.push([i * w, eave], [i * w, eave + 2], [(i + 1) * w, eave]); top = eave + 2; }
  else { const n = 10; for (let i = 0; i <= n; i++) { const a = Math.PI * (0.18 + 0.64 * i / n), e = Math.sin(Math.PI * 0.18); P.push([W / 2 - Math.cos(a) / Math.cos(Math.PI * 0.18) * W / 2, eave + (Math.sin(a) - e) * W * 0.3]); } top = eave + (1 - Math.sin(Math.PI * 0.18)) * W * 0.3; }
  owLot(b, s, W, (door) => {
    const h = two ? 3.1 : 3; s.boxFaces(3, W / 2, (g + eave) / 2, -d / 2, W, eave - g, d, shade(c, 0.95)); pieceDoorWall(s, b, door, 0, W, g, eave - 0.6, c); owQuad(s, [0, g, -d], [W, g, -d], [W, eave - 0.6, -d], [0, eave - 0.6, -d], shade(c, 0.9), [0, 0, -1]);
    shedSpans(s, d, P, eave - 0.6, c, b.roof, (i) => kind === 1 && i % 3 === 0); kitFineIn(s, () => { s.span(ends[0] === "party" ? 0.01 : -0.03, g, -d - 0.03, ends[1] === "party" ? W - 0.01 : W + 0.03, g + 0.5, -0.02, shade(c, 0.62)); for (const [a, z] of [[0, door - 1.2], [door + 1.2, W]]) if (z - a > 0.2) pieceFlat(s, a, z, g, g + 0.5, 0.015, shade(c, 0.62)); });
    // Along the front: a loading door in the widest stretch, and a wide window in every other bay. Piers stand between.
    const B = pieceBays(0.2, W - 0.2, 4.4, door, 2.6), at = B.length ? Math.floor(M(2) * B.length) : -1;
    for (const [i, [a, z]] of B.entries()) { const x = (a + z) / 2, w = z - a; if (i === at && w > 2.6) shedLoading(s, x, Math.min(3.2, w - 0.9), h, wood); else shedWindow(s, a + 0.55, z - 0.55, g + 1.35, g + 2.95, hash2(i, b.model, 3, 1) < 0.6, trim); if (two) shedWindow(s, a + 0.55, z - 0.55, g + 4, g + 5.4, hash2(i, b.model, 3, 2) < 0.4, trim); }
    for (const x of B.flat().filter((v, i, all) => all.indexOf(v) === i)) pieceProud(s, Math.max(0, x - 0.18), Math.min(W, x + 0.18), g, eave - 0.3, 0, 0.14, shade(c, 1.08)); pieceProud(s, 0, W, eave - 0.45, eave - 0.2, 0, 0.18, trim);
    if (two) pieceProud(s, 0, W, g + 3.45, g + 3.65, 0, 0.12, trim);
    // A signboard with nothing on it over the door, a lamp, and a stack or two of ventilators on the roof.
    kitFineIn(s, () => { pieceProud(s, door - 1.1, door + 1.1, g + 2.95, g + 3.3, 0, 0.1, wood); });
    for (let i = 0; i < 1 + Math.floor(M(3) * 3); i++) { const x = W * (0.2 + 0.3 * i), z = -d * (0.3 + 0.2 * i); s.tubeSeg(x, eave + 1.6, z, 0.34, 3.2, shade(I.rust, 0.9), 8); s.cone(x, eave + 3.45, z, 0.62, 0.5, I.lead, 8); }
    if (M(4) < 0.4) { const x = W * 0.86, z = -d * 0.78; s.lathe("shedStack", [[1, 0], [0.78, 1]], x, g, z, 0.95, 13, shade(c, 0.85), 10); kitFineIn(s, () => s.lathe("shedCollar", [[0.8, 0], [0.98, 0.2], [0.98, 0.8], [0.78, 1]], x, g + 11.1, z, 0.95, 1.4, shade(c, 0.85), 10)); top = Math.max(top, 9); }
    for (const k of [0, 1] as const) if (ends[k] !== "party") pieceFlank(s, k ? 1 : -1, k ? W : 0, d, () => {
      const n = pieceBays(0.3, d - 0.3, 3.8); if (ends[k] === "gap") { pieceBare(s, { x0: 1, x1: d - 1, y0: g + 0.6, floors: 1, high: 3, bays: 2, trim: shade(c, 0.85), seed: b.model }); return; }
      for (const [i, [a, z]] of n.entries()) { shedWindow(s, a + 0.5, z - 0.5, g + 1.35, g + 2.95, hash2(i, b.model, 4, 1) < 0.6, trim); if (two) shedWindow(s, a + 0.5, z - 0.5, g + 4, g + 5.4, hash2(i, b.model, 4, 2) < 0.4, trim); pieceProud(s, a - 0.16, a + 0.16, g, eave - 0.3, 0, 0.14, shade(c, 1.06)); }
    });
    pieceBack(s, W, d, () => { pieceBare(s, { x0: 1, x1: W - 1, y0: g + 0.7, floors: b.floors, high: 2.9, bays: Math.max(2, Math.round(W / 5)), trim: shade(c, 0.82), seed: b.model + 3 }); shedBackDoor(s, W * 0.5, c); });
  });
  owSolid(b, Math.min(top, eave)); owDoorFar(s, b); kitFineIn(s, () => { drawEntry(s, b, { stone: SURREAL_INK.step, wood: trim, wall: shade(c, 0.8) }); });
};
function shedBackDoor(s: Batch, x: number, c: number) { kitFineIn(s, () => { pieceFlat(s, x - 0.65, x + 0.65, PIECE_G, PIECE_G + 2.3, 0.06, shade(c, 0.55)); pieceFlat(s, x - 0.5, x + 0.5, PIECE_G, PIECE_G + 2.15, 0.08, SURREAL_INK.woodDark); }); }

// A brick store with loading doors one over the other under a hoist.
export const shedStore: SbDraw = (b, _g, s) => {
  const W = b.a1 - b.a0, d = b.d, I = SURREAL_INK, g = PIECE_G, f = b.floors, fh = 3.3, y = g + f * fh + 0.3, ends = owEnds(b), c = b.wall, trim = shade(c, 1.2), flat = b.model % 2 === 0, rise = W * 0.2;
  owLot(b, s, W, (door) => {
    const x = door > W / 2 ? door - 1.4 - (door - 1.4) * 0.36 : door + 1.4 + (W - door - 1.4) * 0.36, w = 2.2; s.boxFaces(3, W / 2, (g + y) / 2, -d / 2, W, y - g, d, shade(c, 0.95)); pieceDoorWall(s, b, door, 0, W, g, y, c); owQuad(s, [0, g, -d], [W, g, -d], [W, y, -d], [0, y, -d], shade(c, 0.9), [0, 0, -1]);
    kitFineIn(s, () => { for (const [a, z] of [[0, door - 1.2], [door + 1.2, W]]) if (z - a > 0.2) pieceFlat(s, a, z, g, g + 0.5, 0.015, shade(c, 0.62)); });
    shedLoading(s, x, w + 0.3, 2.7, b.accent); for (let i = 1; i < f; i++) { const u = g + i * fh; pieceProud(s, x - w / 2 - 0.16, x + w / 2 + 0.16, u + 0.1, u + 2.75, 0, 0.1, trim); pieceFlat(s, x - w / 2, x + w / 2, u + 0.1, u + 2.55, 0.12, b.accent); kitFineIn(s, () => { pieceFlat(s, x - 0.04, x + 0.04, u + 0.1, u + 2.55, 0.14, shade(b.accent, 0.6)); s.span(x - w / 2 - 0.2, u - 0.08, 0, x + w / 2 + 0.2, u + 0.1, 0.55, I.wood); }); }
    // The hoist's beam, under a little gable of its own.
    kitFineIn(s, () => { s.span(x - 0.13, y + 0.35, -0.6, x + 0.13, y + 0.62, 1.7, I.woodDark); s.cyl(x, y - 0.35, 1.5, 0.03, 1.4, I.iron, 4); s.box(x, y - 1.15, 1.5, 0.2, 0.26, 0.2, I.iron); });
    for (const q of [0.12, 0.3, 0.5, 0.7, 0.88]) for (let i = 0; i < f; i++) { const m = W * q, u = g + i * fh; if (Math.abs(m - x) < w / 2 + 1 || (i === 0 && Math.abs(m - door) < 2)) continue; pieceFlat(s, m - 0.55, m + 0.55, u + 0.9, u + 2.4, 0.05, trim); pieceFlat(s, m - 0.42, m + 0.42, u + 1.02, u + 2.28, 0.07, 0x4a4f50, hash2(i, q * 100, b.model, 3) < 0.35); kitFineIn(s, () => { for (const t of [-0.14, 0.14]) pieceFlat(s, m + t - 0.03, m + t + 0.03, u + 1.02, u + 2.28, 0.09, trim); pieceProud(s, m - 0.65, m + 0.65, u + 0.75, u + 0.9, 0, 0.18, trim); }); }
    pieceProud(s, 0, W, y - 0.35, y - 0.05, 0, 0.2, trim);
    if (flat) { s.span(0, y, -0.35, W, y + 0.9, 0, c); kitFineIn(s, () => s.span(-0.05, y + 0.9, -0.42, W + 0.05, y + 1.05, 0.07, trim)); for (const [a, z] of [[0, 0.35], [W - 0.35, W]]) s.span(a, y, -d, z, y + 0.7, -0.35, c); owQuad(s, [0.35, y + 0.25, -0.35], [W - 0.35, y + 0.25, -0.35], [W - 0.35, y + 0.02, -d], [0.35, y + 0.02, -d], shade(I.lead, 0.95), [0, 1, 0]); }
    else shedSpans(s, d, [[0, y], [W / 2, y + rise], [W, y]], y - 0.01, c, b.roof, () => false);
    for (const k of [0, 1] as const) if (ends[k] !== "party") pieceFlank(s, k ? 1 : -1, k ? W : 0, d, () => pieceBare(s, { x0: 0.6, x1: d - 0.6, y0: g + 0.1, floors: f, high: fh, bays: ends[k] === "street" ? 4 : 2, trim: ends[k] === "street" ? trim : shade(c, 0.85), seed: b.model + k }));
    pieceBack(s, W, d, () => { pieceBare(s, { x0: 0.6, x1: W - 0.6, y0: g + 0.1, floors: f, high: fh, bays: 3, trim: shade(c, 0.82), seed: b.model + 3 }); shedBackDoor(s, W * 0.32, c); });
  });
  owSolid(b, y); owDoorFar(s, b); kitFineIn(s, () => { drawEntry(s, b, { stone: I.step, wood: trim, wall: shade(c, 0.8) }); });
};
