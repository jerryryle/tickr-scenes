// Three finished buildings of Overpost, one for each size of lot: they show what the kit (scifi.ts) can do.
import type { Batch } from "../../../src/geom.ts";
import { PO, PO_TRIM, poTile } from "../../../src/city-scifi/scifi-tiles.ts";
import { PO_BAY, PO_FLOOR, poAt, poBand, poBlock, poFine, poGon, poGrow, poHoleWall, poIcon, poLedge, poLid, poMix, poMove, poOn, poPanel, poRect, poRound, poScale, poWalls } from "../../../src/kit/scifi.ts";
import type { PoRing } from "../../../src/kit/scifi.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { PO_C, poBalcony, poBell, poBrackets, poBush, poClock, poCowl, poEntrance, poEye, poFlag, poFlowers, poHip, poHoist, poLot, poParcel, poRiser, poRoundel, poShopRow, poSkylight, poStampOut, poTank, poTeeth, poTubTree, poTubeCollar, poVault, poWallLamp } from "./scifi.ts";

// The Franking House, on a great lot: a broad arcade, a shaft that narrows as it climbs, and on top of it a loft of pigeonholes that
// overhangs it all round under a bell roof, with a round stair tower that hangs off one corner and tops it.
const phGreat = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const base = poRect(L.w, L.d, 3.5), F = PO_FLOOR, y1 = 2 * F, y3 = L.h - 5 * F, y2 = y3 - 4, foot = poRect(L.w - 4, L.d - 4, 6), neck = poScale(foot, 0.72), loft = poScale(foot, 0.98), m = L.M(1) < 0.5 ? 1 : -1;
  // The arcade.
  poWalls(s, base, base, 0, 1.1, L.c2, PO.GLAZE); poWalls(s, base, base, 1.1, y1, L.c2, poTile(PO.ARCH, PO_TRIM.cream), 4.2, 6.1); poLedge(s, base, y1 - 0.4, 0.9, 0.9, L.trim); poLid(s, base, y1 + 0.02, 0xcdb890);
  poOn(s, base, 0, 0, 0, () => { poEntrance(s, L.door, 0, L.c2, L.trim, L.c); poShopRow(s, -12.6, 12.6, 0, L.door, (i) => (i * 5 + Math.floor(L.M(2) * 13)) % 14, L.c, PO_C.saffron); });
  for (const i of [2, 4, 6]) poOn(s, base, i, 0, 0, () => { poShopRow(s, -12.6, 12.6, 0, null, (k) => (k * 3 + i * 4 + Math.floor(L.M(3) * 13)) % 14, i === 4 ? L.c : PO_C.teal, PO_C.cream); });
  poFine(s, () => { for (const [x, z] of [[-14, 11], [14, -11]]) poTubTree(s, x, y1 + 0.4, z * 1.2, 3.6, L.trim); });
  // The shaft.
  const mid = poScale(foot, 0.8), q = Math.round((y2 - y1) * 0.55 / F) * F + y1;
  poWalls(s, foot, mid, y1, q, L.c, poTile(PO.SASH, PO_TRIM.cream)); poLedge(s, mid, q - 0.4, 0.5, 0.9, L.trim); poWalls(s, mid, neck, q, y2, L.c, poTile(PO.PORT, PO_TRIM.cream));
  // The loft on its brackets.
  poWalls(s, neck, loft, y2, y3, L.trim, poTile(PO.ZIGZAG, PO_TRIM.red), 4, 4); poLedge(s, loft, y3 - 0.1, 0.5, 0.8, L.c2); poWalls(s, loft, loft, y3 + 0.7, y3 + 2.5 * F, L.c2, poTile(PO.PIGEON, PO_TRIM.cream));
  const y4 = y3 + 2.5 * F, cap = poGrow(loft, -1); poLedge(s, loft, y4, 0.9, 0.9, L.trim); poTeeth(s, poGrow(loft, 0.6), y4 + 0.85, L.trim, 1.3, 0.8, 0.5); poLid(s, loft, y4 + 0.88, 0xcdb890);
  poBell(s, cap, y4 + 0.9, L.d * 0.36, L.roof, 0.1);
  for (const i of [0, 2, 4, 6]) poOn(s, cap, i, y4 + 0.9, 0, () => poAt(s, 0, 0, -1.4, 0, () => { poPanel(s, 0, 0, 6.4, 3.4, L.c); s.boxOpen(5, 0, 1.8, -1.4, 6.6, 3.6, 3, L.c); poClock(s, 0, 3.4, 2.5); }));
  // The stair tower, hung off a back corner on a cone.
  const [tx, tz] = [m * (L.w / 2 - 7.2), -(L.d / 2 - 7.2)], T = poGon(8, 4.4, tx, tz), t0 = y1 + (y2 - y1) * 0.35, t1 = L.h + 9;
  poWalls(s, poMove(poScale(T, 0.25), -m * 2, 2), T, t0 - 6, t0, L.trim, PO.BLANK); poLedge(s, T, t0 - 0.2, 0.3, 0.6, L.c2); poWalls(s, T, T, t0, t1, L.c2, poTile(PO.PORT, PO_TRIM.cream), 3.4, 3.6); poBand(s, T, t1 - 2.6, 1.8, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.cream));
  poLedge(s, T, t1 - 0.2, 0.5, 0.7, L.trim); poHip(s, T, t1 + 0.4, 7.5, 0.03, L.roof, 0.7); poFine(s, () => poFlag(s, tx, t1 + 7.4, tz, 5, 0.6));
  // Fittings.
  poOn(s, foot, 2, q + 3, 0, () => poAt(s, 0, 0, -3.1, 0, () => poRoundel(s, 0, 4, 3, PO_C.wax)));
  for (const [i, k] of [[0, 0.3], [6, 0.42], [4, 0.2]]) poOn(s, foot, i, y1 + Math.round((y2 - y1) * k / F) * F, i ? 2 : 0, () => poAt(s, 0, 0, -(y2 - y1) * k * 0.085, 0, () => { poBalcony(s, 0, 0, 7.5, 2, L.trim); poFlowers(s, 0, 0, 5, L.c2); }));
  poFine(s, () => { for (const i of [1, 3, 5, 7]) poOn(s, base, i, 4.4, 0, () => poWallLamp(s, 0, 0)); });
});
// The Stamp Mill, on a slab: a thin tall block with its top edge toothed like a stamp's, a round hole through it that the sky shows in, and a
// round-cornered tower of lifts at one end.
const phSlab = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, y1 = F * 1.5, D = L.d - 4, m = L.M(1) < 0.5 ? 1 : -1, W = L.w - 9, x = -m * 4.5, R: PoRing = poRect(W, D, 0, x), base = poRect(L.w, L.d, 2), hole = Math.min(W, 26) * 0.29, y2 = Math.round((L.h - W * 0.95) / F) * F, hh = L.h - y2;
  poWalls(s, base, base, 0, y1, L.c2, PO.GLAZE); poLedge(s, base, y1 - 0.3, 0.8, 0.8, L.trim); poLid(s, base, y1 + 0.02, 0xcdb890);
  poOn(s, base, 0, 0, 0, () => { poEntrance(s, L.door, 0, L.c2, L.trim, PO_C.red); poShopRow(s, -14, 14, 0, L.door, (i) => (i * 3 + Math.floor(L.M(2) * 13)) % 14, L.c, PO_C.red); });
  poOn(s, base, 4, 0, 0, () => poShopRow(s, -14, 14, 0, null, (i) => (i * 5 + 2) % 14, PO_C.teal, L.c));
  poWalls(s, R, R, y1, y2, L.c, poTile(PO.RIBBON, PO_TRIM.cream)); poLedge(s, R, y2 - 0.5, 0.45, 1, L.trim);
  poAt(s, x, y2 + 0.5, 0, 0, () => { poHoleWall(s, W, hh, D, hole, hh * 0.5, L.c, PO_C.red, poTile(PO.RIBBON, PO_TRIM.cream)); for (const k of [0, Math.PI]) poAt(s, 0, 0, 0, k, () => poAt(s, 0, 0, D / 2, 0, () => { s.aux.set(0, 0, -1); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, g = (i + 1) / 16 * Math.PI * 2, P = (r: number, t: number, z: number) => [Math.cos(t) * r, hh * 0.5 + Math.sin(t) * r, z]; s.poly([P(hole, a, 0.5), P(hole + 1.3, a, 0.5), P(hole + 1.3, g, 0.5), P(hole, g, 0.5)], null, L.trim); s.poly([P(hole + 1.3, a, 0), P(hole + 1.3, g, 0), P(hole + 1.3, g, 0.5), P(hole + 1.3, a, 0.5)], null, 0xc4b088); s.poly([P(hole, g, 0), P(hole, a, 0), P(hole, a, 0.5), P(hole, g, 0.5)], null, 0xc4b088); } })); });
  const top = y2 + 0.5 + hh; poLid(s, R, top, 0xcdb890); poTeeth(s, poGrow(R, 0.25), top - 0.2, L.trim, 1.5, 1.5, 1);
  // (A bell for the last post hangs in the hole.)
  poFine(s, () => poAt(s, x, y2 + 0.5 + hh * 0.5, 0, 0, () => { s.box(0, hole - 0.5, 0, 0.5, 1.6, 0.5, PO_C.iron); poWalls(s, poGon(8, hole * 0.46), poGon(8, hole * 0.2), -hole * 0.3, hole * 0.45, PO_C.brass, PO.BLANK); poLid(s, poGon(8, hole * 0.2), hole * 0.45, PO_C.brass); poLid(s, poGon(8, hole * 0.46), -hole * 0.3, PO_C.dark, true); s.ico(0, -hole * 0.38, 0, hole * 0.13, PO_C.iron); }));
  // The lifts' tower.
  const T = poRound(9, D + 1.5, 3.4, m * (L.w / 2 - 4.5)), t1 = L.h + 7; poBlock(s, T, T, y1, t1, L.c2, PO.GLAZE, 0xcdb890); poBand(s, T, y1 + 5, 2.4, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.cream)); poBand(s, T, t1 - 5, 2.4, PO_C.red, poTile(PO.AIRMAIL, PO_TRIM.cream)); poLedge(s, T, t1 - 0.4, 0.6, 1, L.trim);
  for (const i of [0, 6]) poOn(s, T, i, y1, 0, () => { poPanel(s, 0, 9, 2, t1 - y1 - 17, L.c2, poTile(PO.GRID, PO_TRIM.brass), 0.06, 1, Math.round((t1 - y1 - 17) / 2.4)); });
  poVault(s, m * (L.w / 2 - 4.5), 0, 5.5, 8, t1 + 0.1, 3, PO_C.cream, poTile(PO.GRID, PO_TRIM.cream), true); poFine(s, () => poFlag(s, m * (L.w / 2 - 4.5), t1 + 3, 0, 5, 0.9));
  poOn(s, R, 0, y1, 0, () => { poBalcony(s, -m * 3, 3 * F, 9, 1.8, L.trim); poBalcony(s, m * 4, 6 * F, 9, 1.8, L.trim); poFlowers(s, -m * 3, 3 * F, 7, PO_C.apricot); });
  // (A stamp painted down the whole of its plain side, long faded.)
  poOn(s, T, m > 0 ? 2 : 6, y1, 0, () => { const H = Math.min(18, t1 - y1 - 16), c = poMix(L.c2, PO_C.cream, 0.42), c0 = poMix(L.c2, PO_C.red, 0.4); poPanel(s, 0, 9, 8.6, H, c, -1, 0.1); poPanel(s, 0, 9.7, 7.4, H - 1.4, c0, -1, 0.14); poIcon(s, "umbrella", 0, 9 + H / 2 - 3.2, 6.4, c0, 0, 0.18); });
  poFine(s, () => { poOn(s, R, 2, y1, 0, () => { poRiser(s, 2, 0.1, 21, 0.6, PO_C.brick); poRiser(s, 4, 0.1, 13, 0.45, PO_C.teal); }); poOn(s, R, 0, y2 - 4, m * W * 0.36, () => poStampOut(s, 0, 0, 3, 3.6, PO_C.ink, "letter")); });
  poFine(s, () => { poCowl(s, x - 5, top, 1.5, 0.9, 3.4, PO_C.teal, 0.7); poCowl(s, x + 5, top, -1.5, 0.7, 2.6, PO_C.teal, -0.5); });
});
// The Unclaimed Parcels, on a small lot: four parcels someone meant to come back for, stacked and never quite straight, with rooms in them.
const phSmall = (b: Building, _g: Batch, s: Batch) => poLot(b, s, (L) => {
  const F = PO_FLOOR, P = [L.c, L.c2, PO_C.kraft, L.roof], y0 = F * 1.35, n = 4, each = Math.max(2, Math.round((L.floors - 1.4) / n)) * F, base = poRect(L.w, L.d, 1.2);
  poBlock(s, base, base, 0, y0, PO_C.teal, PO.GLAZE, 0xcdb890); poLedge(s, base, y0 - 0.3, 0.7, 0.7, L.trim);
  poOn(s, base, 0, 0, 0, () => { poEntrance(s, L.door, 0, PO_C.teal, L.trim, L.c); poShopRow(s, -7.4, 7.4, 0, L.door, () => Math.floor(L.M(4) * 13.9), L.c, L.c2); });
  for (const i of [2, 4, 6]) poOn(s, base, i, 0, 0, () => poShopRow(s, -7, 7, 0, null, (k) => (k * 7 + i + Math.floor(L.M(5) * 9)) % 14, L.c2, L.c));
  let y = y0 + 0.4;
  for (let i = 0; i < n; i++) {
    const w = 14.2 - (i === 1 ? -1.2 : i * 1.1), d = 13.4 - i * 0.8, turn = (L.M(10 + i) - 0.5) * 0.34 + (i % 2 ? 0.14 : -0.12), x = (L.M(20 + i) - 0.5) * 2.2, z = (L.M(30 + i) - 0.5) * 1.6 - (i === 1 ? 0.6 : 0), h = i === 2 ? each - F : each;
    poAt(s, x, y, z, turn, () => {
      const R = poRect(w, d); poBlock(s, R, R, 0, h, P[i], poTile(i % 2 ? PO.PORT : PO.SASH, PO_TRIM.cream), P[i]);
      // (Its string: up each face and over the top, proud of the wall, with a knot, and a label.)
      const c = i === 2 ? PO_C.red : PO_C.cream; s.box(0, h / 2, 0, 0.9, h + 0.5, d + 0.5, c); s.box(0, h / 2, 0, w + 0.5, h + 0.5, 0.9, c); s.box(0, h * 0.5, 0, w + 0.4, 0.9, d + 0.4, c);
      if (i === 3) { for (const k of [-1, 1]) s.boxR(k * 1.5, h + 1.2, 0, 3.2, 0.5, 0.9, c, 0, 0, k * 0.6); s.ico(0, h + 0.6, 0, 0.8, c); }
      poOn(s, R, i % 2 ? 0 : 3, h * 0.6, w * 0.27, () => { s.box(0, 0.9, 0.2, 4.2, 2.6, 0.3, 0xfff0d0); poPanel(s, -0.4, 1.4, 2.4, 0.3, PO_C.ink, -1, 0.4); poPanel(s, -0.6, 0.7, 2, 0.3, PO_C.ink, -1, 0.4); poPanel(s, 1.3, 1, 1, 1.0, PO_C.red, -1, 0.4); });
      if (i < 3) poOn(s, R, i + 1, F, -w * 0.25, () => poBalcony(s, 0, 0, 4.5, 1.7, L.trim));
      if (i === 1) poHoist(s, w / 2 - 1, h, 0, Math.PI / 2, 5, 6, PO_C.brick);
    });
    y += h;
  }
  poFlag(s, 3.5, y, 3, 4.5, 0.5); poTank(s, -3.4, y, -2.6, 1.7, 2.8, PO_C.kraft, PO_C.teal);
});

export const SCIFIHERO_TYPES: Record<string, BuildingType> = {
  poHeroGreat: { draw: phGreat, years: [1, 99], width: [33.2, 33.2], depth: [33.2, 33.2], floors: [16, 34], mats: ["tile"], corner: "may" },
  poHeroSlab: { draw: phSlab, years: [1, 99], width: [33.2, 33.2], depth: [16, 16], floors: [14, 28], mats: ["tile"], corner: "may" },
  poHeroSmall: { draw: phSmall, years: [1, 99], width: [16, 16], depth: [16, 16], floors: [9, 16], mats: ["tile"], corner: "may" },
};
