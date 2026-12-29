// Three finished buildings of Overpost, one for each size of lot: they show what the kit (scifi.ts) can do.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_FLOOR, poAt, poBeam, poCollar, poDark, poFin, poFine, poLit, poMix, poNeonBar, poNeonEdge, poNeonRing, poOn, poRect, poRoundAt, poSaucer, poShape, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAntennas, poBalcony, poBladeSign, poCore, poDish, poFoot, poLot, poPad, poRingHouse } from "./scifi.ts";

// The Bulb, on a great lot: a shaft that rises from four fins, swells into a bulb of offices, and carries a saucer on a reactor. The town's
// post is sorted in the bulb, and the reactor is there because someone filled in the wrong form for a lamp.
const phGreat = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = 2 * F, H = L.h, yb = Math.round(H * 0.48 / F) * F, bh = Math.max(20, H * 0.3), yc = yb + bh, ch = Math.max(5, H * 0.07), ys = yc + ch, m = L.M(1) < 0.5 ? 1 : -1, win = poTile(PO.RIBBON, PO_TRIM.hull);
  poFoot(s, L, poRect(L.w, L.d, 5), y1);
  // The shaft and its fins.
  poTurn(s, 0, 0, y1, [[11, 0, L.c2, PO.HULL], [8.2, (yb - y1) * 0.3, L.c2, PO.HULL], [6.4, yb - y1, L.c2, poTile(PO.SLIT, PO_TRIM.hull)]], 12);
  for (let i = 0; i < 4; i++) { const g = (i + 0.5) * Math.PI / 2; poFin(s, 0, y1, 0, g, [[6, 0], [17.5, 0], [17.5, 2.5], [6.4, (yb - y1) * 0.74], [6, (yb - y1) * 0.74]], 1.1, L.c, L.neon); }
  poCollar(s, 0, 0, yb - 2.2, 6.4, 1.5, 2.2, PO_C.hull);
  // The bulb.
  poTurn(s, 0, 0, yb, [[6.4, 0, L.c, PO.HULL], [11.4, bh * 0.17, poDark(L.c, 0.7)], [13.6, bh * 0.4, L.c, win], [13.2, bh * 0.62, L.c, win], [10, bh * 0.84, L.c, PO.HULL], [5.2, bh, L.c, PO.RIBS]], 16);
  poNeonRing(s, 0, yb + bh * 0.17, 0, 11.4, 0.5, L.neon, 16); poNeonRing(s, 0, yb + bh * 0.84, 0, 10, 0.35, L.neon, 16);
  // The reactor, and the saucer on it.
  poCore(s, 0, yc - 0.3, 0, 3.4, ch + 0.8, PO_C.core, PO_C.hullDark);
  const sr = 10.5, sh = 7.5; poSaucer(s, 0, 0, ys, sr, sh, 3.6, PO_C.hull, poTile(PO.PORT, PO_TRIM.hullDark), L.neon, 16, L.roof);
  poAntennas(s, 0, ys + sh - 0.3, 0, H * 0.16 + 5, PO_C.steel, m); poFine(s, () => poDish(s, -m * 5, ys + sh * 0.78, 2.5, 2.6, -m * 0.7, 0.6, PO_C.steel));
  // A landing pad on an arm, halfway up the shaft.
  const yp = y1 + (yb - y1) * 0.62, pa = m * 2.3; poRoundAt(s, 0, 0, 0, yp, pa, () => { poPad(s, 0, 0, 12.2, 4.6, PO_C.hull, PO_C.neonC, 2); s.box(0, -0.6, 7.4, 2.2, 0.9, 8, PO_C.hullMid); poBeam(s, [0, -6.5, 6.6], [0, -1.2, 11], 0.7, PO_C.hullMid); });
  poRoundAt(s, 0, 0, 7, y1 + (yb - y1) * 0.42, m * 0.5, () => poBladeSign(s, "POST", 0, 0, 3, L.neon));
});
// The Cancelling Ring, on a slab: a tower whose upper floors are bent into a ring with a reactor hung in the middle of it, and a round lift tower beside it
// with a saucer on top. Post goes in at one side of the ring and comes out of the other cancelled.
const phSlab = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, m = L.M(1) < 0.5 ? 1 : -1, x = -m * 4.6, r = 10.8, yc = L.h - r, y2 = yc - r * 0.86, win = poTile(PO.RIBBON, PO_TRIM.hull), lo: PoRing = poRect(13, 8.6, 1.6, x), hi: PoRing = poRect(17, 9.6, 1.6, x);
  poFoot(s, L, poRect(L.w, L.d, 2), y1);
  poWalls(s, poRect(18, 11, 1.6, x), lo, y1, y1 + 4, poDark(PO_C.hull, 0.6), PO.HULL); poWalls(s, lo, hi, y1 + 4, y2, PO_C.hull, win, 2.6); poWalls(s, hi, poRect(11, 9.6, 1.6, x), y2, y2 + 3, poDark(L.c, 0.6), PO.BLANK); poNeonEdge(s, hi, y2 - 0.5, 0.5, L.neon);
  poAt(s, x, yc, 0, 0, () => {
    poRingHouse(s, r, 6.6, 9, L.c, poTile(PO.PORT, PO_TRIM.hull), poTile(PO.RIBBON, PO_TRIM.hull), L.neon);
    // (The reactor, held above and below.)
    poLit(s, "always", () => poTurn(s, 0, 0, -3.4, [[1.3, 0, PO_C.core, -1], [3, 1.6, PO_C.core], [3.3, 3.4, poMix(PO_C.core, 0xffffff, 0.4)], [3, 5.2, poMix(PO_C.core, 0xffffff, 0.4)], [1.3, 6.8, PO_C.core]], 12)); poCollar(s, 0, 0, -0.6, 3.2, 0.6, 1.2, PO_C.hullDark);
    for (const k of [-1, 1]) s.boxFaces(0b110011, 0, k * 5, 0, 1.5, 3.4, 1.5, PO_C.hullMid);
  });
  // The lift tower.
  const tx = m * (L.w / 2 - 5), T = L.h + 5; poTurn(s, tx, 0, y1, [[4.9, 0, L.c2, PO.HULL], [4.3, (T - y1) * 0.5, L.c2, PO.HULL], [4.3, T - y1, L.c2, poTile(PO.SLIT, PO_TRIM.hull)]], 12);
  for (const q of [0.3, 0.62]) poCollar(s, tx, 0, y1 + (T - y1) * q, 4.4, 0.7, 1.4, PO_C.hull, 12);
  poSaucer(s, tx, 0, T - 0.5, 7.4, 6.4, 4.3, PO_C.hull, poTile(PO.PORT, PO_TRIM.hullDark), L.neon, 14, L.roof); poAntennas(s, tx, T + 5.6, 0, 10, PO_C.steel, m);
  // Bridges between the two, and a pad.
  for (const q of [0.34, 0.7]) { const y = Math.round((y1 + (y2 - y1) * q) / F) * F; s.box(x + m * 9, y, 0, 6, 2.8, 3, PO_C.hullMid); poNeonBar(s, x + m * 9, y - 1, 5, 0.3, L.neon, 1.56); }
  poOn(s, lo, 4, y1 + 3 + F * 2, 0, () => poBalcony(s, 0, 0, 9, 2.4, PO_C.hull, PO_C.steel, false, L.neon));
});
// The Short Stack, on a small lot: saucers let one at a time, each bolted to the mast wherever its tenant liked, with a dish on top that all of them share.
const phSmall = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, H = L.h, n = L.floors > 12 ? 4 : 3, each = (H - y1 - 4) / n, m = L.M(1) < 0.5 ? 1 : -1, C = [L.c, L.c2, PO_C.hull, L.c];
  poFoot(s, L, poRect(L.w, L.d, 2), y1);
  poTurn(s, 0, 0, y1, [[6, 0, L.c2, PO.HULL], [3.2, 3.6, L.c2], [2.5, H - y1, L.c2, poTile(PO.CONDUIT, L.neonT)]], 10);
  for (let i = 0; i < n; i++) {
    const r = [7.6, 6.2, 7.2, 5.2][i], a = i * 2.4 + L.M(4) * 6, off = i === n - 1 ? 0.4 : 1.7, x = Math.sin(a) * off, z = Math.cos(a) * off, y = y1 + 3.4 + i * each, h = Math.min(each * 0.82, 7.4);
    poSaucer(s, x, z, y, r, h, 2.9, C[i], poTile([PO.PORT, PO.RIBBON, PO.CAPSULE, PO.PORT][i], PO_TRIM.hull), L.neon, 12, poDark(C[i], 0.7));
    if (i === 1) poRoundAt(s, x, z, r * 0.9, y + h * 0.5, m * 1.6, () => { poPad(s, 0, 0, 2.2, 2.4, PO_C.hull, PO_C.neonC, 1, 10); });
  }
  const top = H - 0.4; poShape(s, "dome", 0, 0, top - 0.6, 3.4, 2.6, PO_C.hull, PO.RIBS, 10); poDish(s, 0, top + 1.6, 0, 3.6, m * 0.8, 0.7, PO_C.steel, 2.4); poFine(s, () => poAntennas(s, -m * 2.2, top, -1.4, 6, PO_C.steel, m));
});

export const SCIFIHERO_TYPES: Record<string, BuildingType> = {
  poHeroGreat: { draw: phGreat, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [16, 34], mats: ["tile"], corner: "may" },
  poHeroSlab: { draw: phSlab, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [14, 28], mats: ["tile"], corner: "may" },
  poHeroSmall: { draw: phSmall, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 16], mats: ["tile"], corner: "may" },
};
