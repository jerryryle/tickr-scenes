// Three finished buildings of Overpost, one for each size of lot: they show what the kit (scifi.ts) can do.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_FLOOR, poAt, poBeam, poCollar, poDark, poFin, poFine, poLit, poMix, poNeonBar, poNeonEdge, poNeonRing, poOn, poRect, poRoundAt, poSaucer, poTurn, poWalls } from "../../../src/kit/scifi.ts";
import type { PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poAntennas, poBalcony, poBladeSign, poCore, poDish, poFoot, poFootDrum, poFootLegs, poLot, poPad, poRingHouse } from "./scifi.ts";

// The Manifest House, on a great lot: every load in the city is listed here. The big bulb is the first house of 2741. The small one was bolted to its side when the lists
// outgrew it, the pad put out on an arm when the ships outgrew the walkway, and the reactor sits under the crown with its fins all on one side, away from the lists.
const phGreat = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const H = L.h, y1 = 8.5, m = L.M(1) < 0.5 ? 1 : -1, tx = -m * 3.6, tz = -1.5, ya = H * 0.3, ah = Math.max(20, H * 0.35), yb = ya + ah * 0.56, bh = Math.max(15, H * 0.24), yt = H - 11, bx = m * 8, bz = 2.6, win = poTile(PO.RIBBON, PO_TRIM.hull);
  poFootDrum(s, L, 15.4, 12, y1);
  // The shaft, the first bulb, and the second that hangs off it on a strut.
  poTurn(s, tx, tz, y1 - 0.5, [[7.6, 0, L.c2, PO.HULL], [4.8, (ya - y1) * 0.4, L.c2, PO.HULL], [4.6, ya - y1 + 2, L.c2, poTile(PO.SLIT, PO_TRIM.hull)]], 8);
  poTurn(s, tx, tz, ya, [[4.8, 0], [10.8, ah * 0.2, poDark(L.c, 0.62), PO.HULL], [12.6, ah * 0.46, L.c, win], [10.6, ah * 0.78, L.c, win], [4.2, ah, L.c, PO.RIBS]], 12); poNeonRing(s, tx, ya + ah * 0.2, tz, 10.7, 0.7, L.neon);
  poTurn(s, bx, bz, yb, [[2, 0], [6.6, bh * 0.22, poDark(L.c2, 0.62), PO.HULL], [7.9, bh * 0.5, PO_C.hull, poTile(PO.CAPSULE, PO_TRIM.hullDark)], [5.8, bh * 0.82, PO_C.hull, PO.HULL], [1.6, bh, PO_C.hull, PO.RIBS]], 10); poNeonRing(s, bx, yb + bh * 0.22, bz, 6.6, 0.6, L.neon, 10);
  poBeam(s, [tx, ya - 3, tz], [bx, yb + 1.4, bz], 2.6, PO_C.hullMid);
  // The crown: the shaft again, the reactor, a wide saucer that hangs over to one side, and the fins.
  poTurn(s, tx, tz, ya + ah - 1.5, [[4.2, 0, L.c2, PO.HULL], [3.6, yt - 5.4 - ya - ah + 1.5, L.c2, poTile(PO.CONDUIT, L.neonT)]], 10); poCore(s, tx, yt - 5.6, tz, 3.8, 6.4, PO_C.core, PO_C.hullDark);
  poSaucer(s, tx + m * 2.4, tz, yt, 11.6, 8, 3.8, PO_C.hull, poTile(PO.PORT, PO_TRIM.hullDark), L.neon, 12, L.roof);
  for (const [i, q] of [1, 0.74, 0.5].entries()) poFin(s, tx + m * 1.4, yt + 5.4, tz, -m * (Math.PI / 2 + (i - 1) * 0.85), [[1.6, 0], [8.6, -0.4], [10.4, 8 * q], [4, 14 * q]], 0.8, L.c, i === 0 ? L.neon : 0);
  poAntennas(s, tx + m * 5, yt + 7, tz, H * 0.08 + 7, PO_C.steel, m); poFine(s, () => poDish(s, tx + m * 8.4, yt + 5.6, tz + 3, 2.4, m * 0.7, 0.6, PO_C.steel));
  // The pad, on its long arm out behind.
  const px = m * 10.4, pz = -10.4, yp = y1 + Math.max(4, (ya - y1) * 0.66), out = Math.hypot(px - tx, pz - tz);
  poAt(s, tx, yp, tz, Math.atan2(px - tx, pz - tz), () => { poPad(s, 0, 0, out, 5, PO_C.hull, PO_C.neonC, 1.6); s.box(0, -0.9, out / 2, 1.8, 1.5, out, PO_C.hullMid); poFine(s, () => poBeam(s, [0, -7, 4], [0, -1.6, out * 0.72], 0.9, PO_C.hullMid)); });
  poRoundAt(s, tx, tz, 4.7, y1 + 3.5, m * 0.2, () => poBladeSign(s, "LIST", 0, 0, Math.max(2, Math.min(3.4, (ya - y1) / 6)), L.neon));
});
// The Seal House, on a slab, where a manifest is sealed once it has been checked: a tower whose upper floors are bent into a ring with a reactor hung in the middle of it, and a round lift tower beside it
// with a saucer on top, joined to it by bridges. The ring lets the wind by and leaves the reactor in plain sight.
const phSlab = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, m = L.M(1) < 0.5 ? 1 : -1, x = -m * 4.6, r = 10.8, yc = L.h - r, y2 = yc - r * 0.86, win = poTile(PO.RIBBON, PO_TRIM.hull), lo: PoRing = poRect(13, 8.6, 1.6, x), hi: PoRing = poRect(17, 9.6, 1.6, x);
  poFoot(s, L, poRect(L.w, L.d, 2), y1);
  poWalls(s, poRect(18, 11, 1.6, x), lo, y1, y1 + 4, poDark(PO_C.hull, 0.6), PO.HULL); poWalls(s, lo, hi, y1 + 4, y2, PO_C.hull, win, 2.6); poWalls(s, hi, poRect(11, 9.6, 1.6, x), y2, y2 + 3, poDark(L.c, 0.6), PO.BLANK); poNeonEdge(s, hi, y2 - 0.9, 0.9, L.neon);
  poAt(s, x, yc, 0, 0, () => {
    poRingHouse(s, r, 6.6, 9, L.c, poTile(PO.PORT, PO_TRIM.hull), poTile(PO.RIBBON, PO_TRIM.hull), L.neon);
    // (The reactor, held above and below.)
    poLit(s, "always", () => poTurn(s, 0, 0, -3.4, [[1.3, 0, PO_C.core, -1], [3, 1.6, PO_C.core], [3.3, 3.4, poMix(PO_C.core, 0xffffff, 0.4)], [3, 5.2, poMix(PO_C.core, 0xffffff, 0.4)], [1.3, 6.8, PO_C.core]], 8)); poCollar(s, 0, 0, -0.6, 3.2, 0.6, 1.2, PO_C.hullDark, 8);
    for (const k of [-1, 1]) s.boxFaces(0b110011, 0, k * 5, 0, 1.5, 3.4, 1.5, PO_C.hullMid);
  });
  // The lift tower.
  const tx = m * (L.w / 2 - 5), T = L.h + 5; poTurn(s, tx, 0, y1, [[4.9, 0, L.c2, PO.HULL], [4.3, (T - y1) * 0.5, L.c2, PO.HULL], [4.3, T - y1, L.c2, poTile(PO.SLIT, PO_TRIM.hull)]], 10);
  poFine(s, () => { for (const q of [0.3, 0.62]) poCollar(s, tx, 0, y1 + (T - y1) * q, 4.4, 0.7, 1.4, PO_C.hull, 10); });
  poSaucer(s, tx, 0, T - 0.5, 7.4, 6.4, 4.3, PO_C.hull, poTile(PO.PORT, PO_TRIM.hullDark), L.neon, 12, L.roof); poAntennas(s, tx, T + 5.6, 0, 10, PO_C.steel, m);
  // Bridges between the two, and a pad.
  for (const q of [0.34, 0.7]) { const y = Math.round((y1 + (y2 - y1) * q) / F) * F; s.box(x + m * 9, y, 0, 6, 2.8, 3, PO_C.hullMid); poNeonBar(s, x + m * 9, y - 1.1, 5, 0.6, L.neon, 1.56); }
  poOn(s, lo, 4, y1 + 3 + F * 2, 0, () => poBalcony(s, 0, 0, 9, 2.4, PO_C.hull, PO_C.steel, false, L.neon));
});
// The Unclaimed Pods, on a small lot: saucers bolted to one mast by somebody who meant to come back for them, and let since. All of them share the dish on top.
export const phSmall = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const y1 = 8, H = L.h, n = L.floors > 12 ? 4 : 3, each = (H - y1 - 4) / n, m = L.M(1) < 0.5 ? 1 : -1, C = [L.c, L.c2, PO_C.hull, L.c];
  poFootLegs(s, L, y1);
  poTurn(s, 0, 0, y1, [[4.6, 0, L.c2, PO.HULL], [2.5, H - y1, L.c2, poTile(PO.CONDUIT, L.neonT)]], 8);
  for (let i = 0; i < n; i++) {
    const r = [7.6, 6.2, 7.2, 5.2][i], a = i * 2.4 + L.M(4) * 6, off = i === n - 1 ? 0.4 : 1.7, x = Math.sin(a) * off, z = Math.cos(a) * off, y = y1 + 3.4 + i * each, h = Math.min(each * 0.82, 7.4);
    poSaucer(s, x, z, y, r, h, 2.9, C[i], poTile([PO.PORT, PO.RIBBON, PO.CAPSULE, PO.PORT][i], PO_TRIM.hull), L.neon, 10, poDark(C[i], 0.7));
    if (i === 1) poRoundAt(s, x, z, r * 0.9, y + h * 0.5, m * 1.6, () => { poPad(s, 0, 0, 2.2, 2.4, PO_C.hull, PO_C.neonC, 1, 10); });
  }
  const top = H - 0.4; poTurn(s, 0, 0, top - 0.6, [[3.4, 0, PO_C.hull, PO.RIBS], [2.8, 1.6], [0.5, 2.6]], 8); poDish(s, 0, top + 1.6, 0, 3.6, m * 0.8, 0.7, PO_C.steel, 2.4); poFine(s, () => poAntennas(s, -m * 2.2, top, -1.4, 6, PO_C.steel, m));
});

export const SCIFIHERO_TYPES: Record<string, BuildingType> = {
  poHeroGreat: { draw: phGreat, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [16, 34], mats: ["tile"], corner: "may" },
  poHeroSlab: { draw: phSlab, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [14, 28], mats: ["tile"], corner: "may" },
  poHeroSmall: { draw: phSmall, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 16], mats: ["tile"], corner: "may" },
};
