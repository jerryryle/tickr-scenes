// A facility's loading dock as the chunk draws it: its building, yard, bays and the landmarks' own
// docks (city.ts calls buildDockSite for a block laid out as a dock).
import { hash2, pick, range } from "./rng.ts";
import { Batch } from "./geom.ts";
import { SK_INK } from "./city-sketch/sketch-style.ts";
import { skPen } from "./city-sketch/sketch-buildings-town.ts";
import { pwFrameOf } from "./city-sketch/sketch-landmark-printing-works.ts";
import type { PrintingWorksDesign } from "./city-sketch/sketch-landmark-printing-works.ts";
import type { BoxWorksDesign } from "./city-popup/popup-landmark-box-works.ts";
import type { FairgroundDesign } from "./city-fair/fair-landmark-fairground.ts";
import type { Quad } from "./geom.ts";
import { facadeBox } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { worksFrameOf } from "./city-whimsy/whimsy-landmark-knitting-works.ts";
import type { KnittingWorksDesign } from "./city-whimsy/whimsy-landmark-knitting-works.ts";
import { VIC_GASLIGHT } from "./city-victorian/victorian-buildings-town.ts";
import { breweryNameY, BREWERY_DOCK } from "./city-victorian/victorian-landmark-steam-brewery.ts";
import type { SteamBreweryDesign } from "./city-victorian/victorian-landmark-steam-brewery.ts";
import { landmarkDesign } from "./designs.ts";
import { WH } from "./city-whimsy/whimsy-palette.ts";
import { PAVE_ASPHALT } from "./paving.ts";
import { SignAtlas } from "./signs.ts";
import { batonCrown, DC, marqueeCanopy, parkedObstacle, ryderRoofSign } from "./decor.ts";
import { DOCK_PLATFORM, dockDoorH, dockSign, dockStair, dockUsedBays, facilityName } from "./facilities.ts";
import type { DockLayout } from "./facilities.ts";
import type { StallPose } from "./city.ts";
import { DOCK_TRUCK, SPECS, truckExtents } from "./truckspec.ts";
import { CURB_H, LOT_TOP } from "./grid.ts";
import { C, CS, CT } from "./palette.ts";
import type { Rand } from "./rng.ts";
import { FRONT_NODE, FWD, RIGHT, frontPt, inset } from "./shapes.ts";
import { shade } from "./colour.ts";
import type { District } from "./cityplan.ts";
import { FACE_OF, awning, flatRoof, frameRot, frontRect, fspan, modernPave, parkedTrailer, signQuad } from "./citykit.ts";
import { wantsMarquee } from "./districts.ts";
import type { WarehouseDesign } from "./warehouse.ts";
import { popupWorksCards } from "./citypopup.ts";

// DOCK_LIVERIES lists the looks of another firm's box truck at a dock (DOCK_TRUCK, baked by the
// fleet: fleet.ts): its box's colour, its cab's, and whether a band of the cab's colour runs along
// the box's lower sides, as a fleet's livery. Most trucks are light boxes with the firm's colour on
// the cab; `w` is each one's share.
export const DOCK_LIVERIES = [
  { box: 0xecece7, cab: 0xecece7, band: false, w: 0.25 },   // (This is plain fleet white.)
  { box: 0xe9e9e4, cab: 0x1f7f88, band: true, w: 0.20 },    // (This has a white box and a teal cab.)
  { box: 0xf0ece0, cab: 0xd8682a, band: true, w: 0.20 },    // (This has a warm white box and an orange cab.)
  { box: 0xe4dbc2, cab: 0x2a6440, band: true, w: 0.15 },    // (This has a cream box and a bottle green cab.)
  { box: 0x3a9088, cab: 0xe9e9e4, band: false, w: 0.20 },   // (This has a teal-green box and a white cab.)
];
export function dockLivery(h: number) {
  for (const lv of DOCK_LIVERIES) { if (h < lv.w) return lv; h -= lv.w; }
  return DOCK_LIVERIES[DOCK_LIVERIES.length - 1];
}
// dockTruckBand draws the band along both sides of the truck's box, 0.3 m tall and 0.2 m up from its foot, standing just
// proud of its sides: `span` draws a box over truck-frame ranges (x forward from the rear axle, z
// to the right).
export function dockTruckBand(span: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => void, col: number) {
  const c = SPECS[DOCK_TRUCK].cargo!, y0 = c.floor - 0.12 + 0.2;
  for (const e of [-1, 1]) span(c.x0, c.x1, y0, y0 + 0.3, e * (c.hw + 0.004), e * (c.hw + 0.02), col);
}

// ---- the landmarks' own docks (src_world/designs/themes/) --------------------------------------
const knittingWorks = () => landmarkDesign<KnittingWorksDesign>("whimsy-landmark-knitting-works"), steamBrewery = () => landmarkDesign<SteamBreweryDesign>("victorian-landmark-steam-brewery");
const boxWorks = () => landmarkDesign<BoxWorksDesign>("popup-landmark-box-works"), fairground = () => landmarkDesign<FairgroundDesign>("fair-landmark-fairground"), printingWorks = () => landmarkDesign<PrintingWorksDesign>("sketch-landmark-printing-works");

// ---- loading docks --------------------------------------------------------------------------
// A dock facility (facilities.ts siteLayout): a yard at street level on one side of the block,
// a platform at trailer-floor height along the building's dock wall, and doors on bays. Trucks
// use the active bay (its door stands open); in a deep industrial yard some other bays have
// trailers parked. Commercial and downtown docks are shallow (box trucks only) beside a store
// or tower that fronts the rest of the street; another firm's box truck parked at one goes into
// `stalls`, for the fleet to bake (fleet.ts).
export function buildDockSite(g: Batch, s: Batch, L: DockLayout, district: District, hs: number, rnd: Rand,
                       quads: Quad[], uv: ReturnType<SignAtlas["uv"]> | null, stalls: StallPose[] = []) {
  // (src_world/designs/scifi/scifi-dock.ts draws the whole of the Grand Sorting Hall's, whose hall is a building of its own.)
  if (DC.fac === "poSortingHall") { DC.lampSites.push(...landmarkDesign<{ draw(g: Batch, s: Batch, L: DockLayout, at: (a: number, n: number) => [number, number]): number[] }>("scifi-dock").draw(g, s, L, (a, n) => frontPt(L.side, a, n)));
    if (uv) { const d = FRONT_NODE[L.side][2], S = dockSign(L, DC.fac); fspan(s, L.side, S.a - S.w / 2 - 0.15, S.a + S.w / 2 + 0.15, S.y - S.h / 2 - 0.15, S.y + S.h / 2 + 0.15, S.n + 0.02, S.n + 0.25, 0xc99a3b); signQuad(quads, uv, L.side, S.a, S.n, S.y, S.w, S.h, -RIGHT[d][0], -RIGHT[d][1]); }
    return;
  }
  const side = L.side, face = FACE_OF[side], P = DOCK_PLATFORM;
  const bw = L.bays.length > 1 ? L.bays[1] - L.bays[0] : L.a1 - L.a0;
  const yardA1 = L.deep ? 51 : 31;
  const pave = district === "industrial" ? C.concrete : CS.pavers;
  // Ground: the block's raised base behind the yard (and beside a shallow one), the yard itself
  // at road level so trucks drive straight in.
  fspan(g, side, 9, 51, 0, LOT_TOP, L.edge + 0.02, 42, pave);   // (just behind the platform's face: shared planes flicker)
  // (Both up to the raised base's face, where theirs meet it back to back: a gap there is a slit
  // to the void that glints at a distance.)
  if (yardA1 < 51) fspan(g, side, yardA1, 51, 0, LOT_TOP, 0, L.edge + 0.02, pave);
  modernPave(g, PAVE_ASPHALT);   // (a modern city's yard is asphalt: paving.ts applyModernPaving)
  fspan(g, side, 9, yardA1, 0, 0.02, 0, L.edge + 0.02, CT?.yardAsphalt ? C.asphalt : 0x66655f);
  g.aux.set(0, 0, -1);
  if (DC.fac !== "steamBrewery" && DC.fac !== "knittingWorks" && DC.fac !== "printingWorks" && DC.fac !== "boxWorks" && DC.fac !== "fairground") for (const b of L.bays) for (const k of [-1.7, 1.7]) fspan(g, side, b + k - 0.06, b + k + 0.06, 0.02, 0.03, 1.5, L.edge, C.yellow);

  // The dock building: a plinth up to platform height, a band of dock doors on the yard side,
  // then a building of its own (warehouseLook): wall colour and cladding, height, roof, an accent
  // colour and what the business adds (tanks, a stack, a rooftop office, a canopy...).
  const r = frontRect(side, L.a0, L.a1, L.wall, 39.5);
  // (whimsy-landmark-knitting-works.ts builds the whimsy city's knitting works: its hall and its process beside it.)
  // (victorian-landmark-steam-brewery.ts builds the Victorian city's steam brewery, and
  // fair-landmark-fairground.ts the fair town's hall, globe and needle.)
  const top = DC.fac === "knittingWorks" ? knittingWorks().still(s, worksFrameOf((a, n) => frontPt(side, a, n)), L)
    : DC.fac === "steamBrewery" ? steamBrewery().still(s, worksFrameOf((a, n) => frontPt(side, a, n)), L)
    : DC.fac === "boxWorks" ? boxWorks().still(s, g, side, L, (a, n) => frontPt(side, a, n), popupWorksCards(side), rnd)
    : DC.fac === "fairground" ? fairground().still(s, (a, n) => frontPt(side, a, n), L)
    : DC.fac === "printingWorks" ? printingWorks().still(skPen(s, DC.ink, frameRot(), CURB_H), pwFrameOf((a, n) => frontPt(side, a, n)), L) : landmarkDesign<WarehouseDesign>("warehouse").build(s, side, face, L, r, district, rnd);
  if (DC.fac === "ryderWarehouse" && uv) ryderRoofSign(s, r, top, face, uv);
  if (DC.fac === "steamBrewery") { breweryDock(s, L, quads, uv); return; }
  // (popup-landmark-box-works.ts builds the pop-up city's box works and its dock.)
  if (DC.fac === "boxWorks") { boxWorks().dock(s, g, side, L, (a, n) => frontPt(side, a, n), dockDoorH(L), DC.lampSites, quads, uv); return; }
  // (sketch-landmark-printing-works.ts builds the sketch city's printing works and its dock; its name
  // goes on a black board under the hall's gable.)
  if (DC.fac === "printingWorks") {
    const used = dockUsedBays(L), lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);
    const open = L.bays.map((_, i) => used.includes(i) || (lr(i) < 0.2 && !used.some((u) => Math.abs(u - i) <= 1)));
    const flights = new Set<number>();
    for (const i of used) { const p = L.bays[i]; flights.add(Math.round((p + dockStair(L, p)) * 10) / 10); }
    printingWorks().dock(s, DC.ink, pwFrameOf((a, n) => frontPt(side, a, n)), L, P, dockDoorH(L), open, [...flights], DC.lampSites);
    if (uv) {
      const d = FRONT_NODE[side][2], S = dockSign(L, "printingWorks"), w = S.w + 0.6;
      fspan(s, side, S.a - w / 2, S.a + w / 2, S.y - 0.65, S.y + 0.65, S.n + 0.01, S.n + 0.11, SK_INK);
      signQuad(quads, uv, side, S.a, S.n, S.y, S.w, S.h, -RIGHT[d][0], -RIGHT[d][1]);
    }
    return;
  }
  if (DC.fac === "knittingWorks") {   // (its dock is a whimsy one, and its name goes up on the hall's gable, under the barrel roof's front)
    for (const p of knittingWorks().dock(s, worksFrameOf((a, n) => frontPt(side, a, n)), L)) DC.lampSites.push(...p);
    if (uv) {
      const d = FRONT_NODE[side][2], S = dockSign(L, "knittingWorks");
      fspan(s, side, S.a - 4.8, S.a + 4.8, S.y - 0.72, S.y + 0.72, S.n + 0.01, S.n + 0.11, WH.ink);
      signQuad(quads, uv, side, S.a, S.n, S.y, S.w, S.h, -RIGHT[d][0], -RIGHT[d][1]);
    }
    return;
  }

  // (fair-landmark-fairground.ts draws the fairground's one door and its short platform, and its name
  // goes on the podium over that door.)
  if (DC.fac === "fairground") {
    DC.lampSites.push(...fairground().dock(s, (a, n) => frontPt(side, a, n), L));
    if (uv) {
      const d = FRONT_NODE[side][2], S = dockSign(L, "fairground");
      fspan(s, side, S.a - 5, S.a + 5, S.y - 0.72, S.y + 0.72, L.wall - 0.12, L.wall - 0.012, 0x3f7fb8);
      signQuad(quads, uv, side, S.a, S.n, S.y, S.w, S.h, -RIGHT[d][0], -RIGHT[d][1]);
    }
    return;
  }

  // Platform and its edge, bumpers, a door at every bay (the site's own style), the leveller,
  // seal and dock light at the bays trucks use, wall packs, the steps, and some dressing.
  const used = dockUsedBays(L), usedA = used.map((i) => L.bays[i]);
  const near = (i: number, k = 1) => used.some((u) => Math.abs(u - i) <= k);
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // the dressing's own randoms (stable per site)
  fspan(s, side, L.a0, L.a1, 0, P, L.edge, L.wall, 0x9d9a91);
  fspan(s, side, L.a0, L.a1, P - 0.08, P + 0.01, L.edge - 0.01, L.edge + 0.1, C.yellow);   // (1 cm proud of the platform's top: nearer, they flicker)
  // (The bumpers and rails, and each door's ribs and fittings, are too small to see from far off: Batch.fineFrom.)
  let m0 = s.mark();
  for (const b of L.bays) for (const k of [-1.0, 1.0]) fspan(s, side, b + k - 0.14, b + k + 0.14, 0.6, 1.1, L.edge - 0.14, L.edge + 0.01, C.dark);   // (into the platform, off the steps' plane)
  s.fineFrom(m0);
  const dw = bw * 0.41;
  const doorC = pick(rnd, [0xc4c8cc, 0xc4c8cc, 0x2d5f9a, 0xd8d2c4, 0x9b2a24, 0x3d6b3a, 0x5b6470, 0xe0b02a]);
  const doorH = dockDoorH(L), ribs = rnd() < 0.7, windows = rnd() < 0.35, shelter = rnd() < 0.4, frameC = rnd() < 0.5 ? C.dark : shade(doorC, 0.6);
  L.bays.forEach((b, i) => {
    // A roll-up door: panel, grooves, a strip of windows on some; a padded shelter round it on some
    // sites; a few doors left part open (never next to a used bay).
    const isUsed = used.includes(i);
    const open = !isUsed && !near(i) && lr(i) < 0.18 ? range(rnd, 0.3, 0.7) : 0;
    const y0 = P + doorH * open;
    fspan(s, side, b - dw - 0.12, b + dw + 0.12, P, P + doorH + 0.15, L.wall - 0.05, L.wall + 0.01, frameC);   // frame
    if (open > 0) fspan(s, side, b - dw, b + dw, P + 0.005, y0, L.wall - 0.07, L.wall - 0.04, 0x121416);      // dark inside (its foot off the frame's: shared planes flicker)
    fspan(s, side, b - dw, b + dw, y0, P + doorH, L.wall - 0.09, L.wall - 0.05, doorC);
    // (The window strip is on a panel of the door, so it rides up with it, between two ribs; on a
    // door part way up it may have rolled away into the head.)
    m0 = s.mark();
    if (ribs) for (let y = y0 + 0.45; y < P + doorH - 0.1; y += 0.5) fspan(s, side, b - dw, b + dw, y, y + 0.04, L.wall - 0.1, L.wall - 0.09, shade(doorC, 0.75));
    if (windows && y0 + 1.85 < P + doorH - 0.1) fspan(s, side, b - dw + 0.2, b + dw - 0.2, y0 + 1.6, y0 + 1.85, L.wall - 0.1, L.wall - 0.09, 0x2a3644);
    s.fineFrom(m0);
    if (shelter) {
      fspan(s, side, b - dw - 0.5, b - dw - 0.12, P, P + doorH + 0.4, L.wall - 0.55, L.wall, 0x232426);
      fspan(s, side, b + dw + 0.12, b + dw + 0.5, P, P + doorH + 0.4, L.wall - 0.55, L.wall, 0x232426);
      fspan(s, side, b - dw - 0.5, b + dw + 0.5, P + doorH + 0.15, P + doorH + 0.5, L.wall - 0.55, L.wall, 0x232426);
    }
    if (isUsed) {
      m0 = s.mark();
      fspan(s, side, b - 1.05, b + 1.05, P, P + 0.025, L.edge, L.edge + 1.6, 0x70757a);                       // leveller plate
      fspan(s, side, b + dw + 0.55, b + dw + 0.85, P + 2.6, P + 2.9, L.wall - 0.2, L.wall - 0.005, 0xf2b200);  // dock light
      const bn = shelter ? L.wall - 0.6 : L.wall - 0.22;   // (out in front of a shelter where there is one, else by the wall)
      for (const k of [-1, 1]) fspan(s, side, b + k * (dw + 0.35) - 0.09, b + k * (dw + 0.35) + 0.09, P, P + 1.1, bn - 0.18, bn, C.yellow);   // bollards
      s.fineFrom(m0);
    }
  });
  // Lights over the bays: a wall pack each, or a row of strip lights on some sites. Lit at night;
  // their light falls on the yard, the platform, the driver and the load (applyLampLight).
  const strip = lr(901) < 0.35;
  L.bays.forEach((b, i) => {
    if (strip && i % 2) return;
    const lb = used.includes(i) && !strip ? b + dw + 1.4 : b;   // clear of the used door's seal
    const [lx, lz] = frontPt(side, lb, L.wall - 0.25);
    const hw = strip ? 0.9 : 0.25;
    // (A little higher where its underside would come level with a canopy bracket's, 4 m over the
    // platform: shared planes flicker.)
    const ly = P + doorH + (Math.abs(doorH + 0.63 - 4) < 0.01 || Math.abs(doorH + 0.7 - 4) < 0.01 ? 0.025 : 0);
    fspan(s, side, lb - hw, lb + hw, ly + 0.7, ly + 0.95, L.wall - 0.35, L.wall - 0.005, 0x2a2b2e);   // (its back off the wall's plane, which the canopy's brackets share)
    const ax = s.aux.clone(); s.aux.set(0, 0, -2); fspan(s, side, lb - hw + 0.05, lb + hw - 0.05, ly + 0.63, ly + 0.71, L.wall - 0.32, L.wall - 0.03, C.lampHead); s.aux.copy(ax);
    DC.lampSites.push(lx, P + doorH + 0.6, lz);
  });
  // The steps (and a handrail on their outer side) for each used bay; one flight serves both
  // when they share the platform's end.
  const flights = new Set<number>();
  for (const p of usedA) flights.add(Math.round((p + dockStair(L, p)) * 10) / 10);
  for (const aS of flights) {
    for (let k = 0; k < 5; k++) fspan(s, side, aS - 0.55, aS + 0.55, 0, (k + 1) * P / 5, L.edge - 2.6 + k * 0.52, L.edge, 0x8f8c84);
    const out = aS < (L.a0 + L.a1) / 2 ? -1 : 1, ra = aS + out * 0.6;
    m0 = s.mark();
    fspan(s, side, ra - 0.03, ra + 0.03, 0, 1.0, L.edge - 2.53, L.edge - 2.47, C.yellow);
    fspan(s, side, ra - 0.035, ra + 0.035, 0, P + 1.0, L.edge - 0.13, L.edge - 0.07, C.yellow);   // (wider than the rail: a bumper's side can share a plane with its)
    const d = FRONT_NODE[side][2], [mx, mz] = frontPt(side, ra, L.edge - 1.3), [rx, rz] = RIGHT[d];
    const run = 2.4, len = Math.hypot(run, P), th = Math.atan2(P, run);
    // Tilt a box lying along n so it rises towards the platform (+n).
    if (rx === 0) s.boxR(mx, 1.0 + P / 2, mz, 0.06, 0.06, len, C.yellow, -th * rz, 0, 0);
    else s.boxR(mx, 1.0 + P / 2, mz, len, 0.06, 0.06, C.yellow, 0, 0, th * rx);
    s.fineFrom(m0);
  }
  const stairBlocked = (a: number) => [...flights].some((f) => Math.abs(f - a) < 1.6);
  // On the platform, away from the used bays and the steps: pallets, wrapped loads, cartons,
  // a parked pallet jack.
  L.bays.forEach((b, i) => {
    if (near(i) || lr(300 + i) > 0.45) return;
    for (const off of [-0.9, 0.9]) {
      const a = b + off;
      if (stairBlocked(a) || a < L.a0 + 0.6 || a > L.a1 - 0.6) continue;
      const k = lr(400 + i * 2 + (off > 0 ? 1 : 0)), n0 = L.edge + 0.5, n1 = L.edge + 1.5;
      if (k < 0.35) { fspan(s, side, a - 0.55, a + 0.55, P, P + 0.14, n0, n1, 0xa47a4a); fspan(s, side, a - 0.5, a + 0.5, P + 0.14, P + 1.2, n0 + 0.05, n1 - 0.05, 0xe8e8e2); }   // shrink-wrapped pallet
      else if (k < 0.6) { for (let y = 0; y < 4; y++) fspan(s, side, a - 0.55, a + 0.55, P + y * 0.15, P + y * 0.15 + 0.12, n0, n1, 0xa47a4a); }                          // empty pallets
      else if (k < 0.8) { fspan(s, side, a - 0.45, a + 0.45, P, P + 0.7, n0 + 0.1, n1 - 0.1, 0xb07a45); fspan(s, side, a - 0.3, a + 0.3, P + 0.7, P + 1.1, n0 + 0.2, n1 - 0.3, 0xb07a45); }   // cartons
      else if (k < 0.9) { fspan(s, side, a - 0.15, a + 0.15, P, P + 0.25, n0, n1 + 0.1, 0xe0a020); fspan(s, side, a - 0.02, a + 0.02, P + 0.25, P + 1.2, n1 + 0.05, n1 + 0.1, 0x222222); }   // pallet jack
    }
  });
  // A dumpster at the far end of the yard on some, against the platform.
  let dumpA = NaN;
  if (lr(902) < 0.5) {
    const a = L.a1 - 2.2;
    if (!stairBlocked(a) && !usedA.some((u) => Math.abs(u - a) < 4)) {
      const c = pick(rnd, [0x2e5e3a, 0x2d4f7a, 0x6a6e72]);
      dumpA = a;
      fspan(s, side, a - 1.6, a + 1.6, 0.25, 1.5, L.edge - 1.8, L.edge - 0.1, c);
      fspan(s, side, a - 1.65, a + 1.65, 1.5, 1.6, L.edge - 1.85, L.edge - 0.05, shade(c, 0.7));
    }
  }

  // Parked at other bays (never beside a used one, which trucks swing through): trailers in a
  // deep yard, another firm's box truck at some shallow docks.
  {
    const d = FRONT_NODE[side][2], alongX = FWD[d][0] !== 0;
    // (Recorded for the driver's walks, who goes round them: parkedObstacles.)
    const parked = (a0: number, a1: number, n0: number, n1: number) => { const r = frontRect(side, a0, a1, n0, n1); parkedObstacle(r.x0, r.z0, r.x1, r.z1); };
    L.bays.forEach((b, i) => {
      if (used.some((u) => i >= u - 1 && i <= u + 2)) return;
      if (Math.abs(b - dumpA) < 3.2) return;   // (not into the dumpster)
      if (L.deep) {
        if (rnd() > 0.45) return;
        const col = pick(rnd, [0xeeeeea, 0xeeeeea, 0xb03a2e, 0x2d5f9a, 0x8a8f94]);
        const rear = L.edge - 0.25, front = rear - 14.6;
        parked(b - 1.3, b + 1.3, front - 0.3, rear);   // (and its landing gear)
        parkedTrailer(s, (a0, a1, y0, y1, n0, n1, c) => fspan(s, side, a0, a1, y0, y1, n0, n1, c), (a, n) => frontPt(side, a, n), alongX, b, rear, front, 0, col);
      } else if (lr(500 + i) < 0.3) {
        // (The fleet bakes it from the Ryder model, unbranded and repainted: fleet.ts.)
        const lv = dockLivery(rnd()), ext = truckExtents(DOCK_TRUCK);
        rnd();   // (The old drawing took a draw here, so the site's later draws keep their values.)
        const rear = L.edge - 0.15, axle = rear + ext.rear, [x, z] = frontPt(side, b, axle);
        parked(b - 1.25, b + 1.25, axle - ext.front, rear);
        stalls.push({ model: DOCK_TRUCK, x, z, h: ((d + 1) % 4) * Math.PI / 2, plain: lv.box, cab: lv.cab });
        // (Its band is drawn in the truck's frame, x forward from the rear axle, so n = axle - x.)
        if (lv.band) dockTruckBand((x0, x1, y0, y1, z0, z1, c) => fspan(s, side, b + z0, b + z1, y0, y1, axle - x1, axle - x0, c), lv.cab);
      }
    });
  }

  // Fence along the street, open across the driveway.
  const posts = (from: number, to: number) => {
    for (let a = from; a <= to + 0.01; a += 2.5) fspan(s, side, a - 0.05, a + 0.05, 0, 1.9, 0.3, 0.4, 0x8a8f94);
    if (to - from > 0.5) for (const y of [1.0, 1.85]) fspan(s, side, from, to, y, y + 0.05, 0.32, 0.38, 0x8a8f94);
  };
  const pLo = Math.min(...usedA), pHi = Math.max(...usedA);
  if (pLo - 4.5 > 9.5) posts(9.2, pLo - 4.5);
  if (L.deep && pHi + 18 < 50.5) posts(pHi + 18, 50.8);

  // A shallow dock sits beside the store or tower that fronts the rest of the street.
  if (!L.deep) {
    const sr = frontRect(side, L.a1, 48.5, 2, 39.5);
    if (district === "downtown") {
      const wall = pick(rnd, CS.walls.downtown);
      const pod = facadeBox(s, sr.x0, sr.z0, sr.x1, sr.z1, CURB_H, [{ tile: FACADE.LOBBY, floors: 1, floorH: 5 }, { tile: FACADE.PUNCHED, floors: 2, floorH: 3.6 }], wall);
      const tw = inset(sr, 2.5);
      const t2 = facadeBox(s, tw.x0, tw.z0, tw.x1, tw.z1, pod, [{ tile: pick(rnd, [FACADE.OFFICE, FACADE.CURTAIN, FACADE.RIBBON]), floors: Math.round(6 + hs * 10), floorH: 3.6 }], wall);
      { const ci = inset(sr, 0.04); s.span(ci.x0, pod - 0.05, ci.z0, ci.x1, pod + 0.05, ci.z1, C.roofLight); }   // inside the walls (see flatRoof)
      if (wantsMarquee()) marqueeCanopy(s, sr, face);
      if (uv && DC.fac === "officeTower" && facilityName(DC.plan, "officeTower", DC.cx, DC.cz) === "Baton Tower") batonCrown(s, tw, t2);
      else flatRoof(s, tw, t2, wall, rnd, 2);
    } else {
      const wall = pick(rnd, CS.walls.commercial);
      const t2 = facadeBox(s, sr.x0, sr.z0, sr.x1, sr.z1, CURB_H, [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, { tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }], wall);
      flatRoof(s, sr, t2, wall, rnd, 2);
      awning(s, sr, face, pick(rnd, CS.awnings));
    }
  }

  // The name sign: across the dock wall above the doors, or on the store front.
  if (uv) {
    const d = FRONT_NODE[side][2], ox = -RIGHT[d][0], oz = -RIGHT[d][1], S = dockSign(L, DC.fac);   // (ox, oz: out towards the street)
    const rim = L.deep ? 0.12 : 0.075, back = L.deep ? 0.118 : 0.125;   // (the board behind the lettering, off the wall's plane and the ribs')
    fspan(s, side, S.a - S.w / 2 - 0.2, S.a + S.w / 2 + 0.2, S.y - S.h / 2 - rim, S.y + S.h / 2 + rim, S.n + 0.01, S.n + back, C.dark);
    signQuad(quads, uv, side, S.a, S.n, S.y, S.w, S.h, ox, oz);
  }
}

// The steam brewery's dock is dressed for its period (victorian-landmark-steam-brewery.ts builds the
// rest): a stone platform with a stone coping, timber double doors on iron strap hinges (folded back
// open at the bays carriages use), gas lamps on brackets between the bays, stone steps with an iron
// handrail, casks and a sack barrow on the platform, iron railings along the street, and the name
// painted on a board over the doors and in big letters across the brewhouse.
export function breweryDock(s: Batch, L: DockLayout, quads: Quad[], uv: ReturnType<SignAtlas["uv"]> | null) {
  const side = L.side, P = DOCK_PLATFORM, { stone, coping, timber, iron } = BREWERY_DOCK;
  const bw = L.bays.length > 1 ? L.bays[1] - L.bays[0] : L.a1 - L.a0, dw = bw * 0.41, doorH = dockDoorH(L);
  const used = dockUsedBays(L), usedA = used.map((i) => L.bays[i]);
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);
  fspan(s, side, L.a0, L.a1, 0, P - 0.12, L.edge, L.wall, stone);
  fspan(s, side, L.a0, L.a1, P - 0.12, P, L.edge - 0.08, L.wall, coping);
  for (let a = L.a0 + 1.2; a < L.a1 - 0.5; a += 1.2) fspan(s, side, a - 0.02, a + 0.02, 0.05, P - 0.14, L.edge - 0.02, L.edge + 0.02, 0x8a8274);   // the stones' joints
  // Each bay has a stone surround and its timber doors: closed (planked, two strap hinges a leaf),
  // or open, each leaf folded back flat over the next door where that is closed (else it opens in).
  const opens = L.bays.map((_, i) => used.includes(i) || (lr(i) < 0.2 && !used.some((u) => Math.abs(u - i) <= 1)));
  L.bays.forEach((b, i) => {
    const open = opens[i];
    fspan(s, side, b - dw - 0.3, b + dw + 0.3, P + doorH, P + doorH + 0.35, L.wall - 0.08, L.wall + 0.01, coping);   // the lintel
    for (const k of [-1, 1]) fspan(s, side, b + k * (dw + 0.15) - 0.15, b + k * (dw + 0.15) + 0.15, P, P + doorH, L.wall - 0.06, L.wall + 0.01, coping);
    if (open) {
      fspan(s, side, b - dw, b + dw, P + 0.005, P + doorH, L.wall - 0.03, L.wall + 0.01, 0x121416);
      for (const k of [-1, 1]) {
        const a0 = k < 0 ? b - 2 * dw - 0.3 : b + dw + 0.3, a1 = a0 + dw;
        if (opens[i + k] || a0 < L.a0 || a1 > L.a1) continue;
        fspan(s, side, a0, a1, P + 0.05, P + doorH - 0.05, L.wall - 0.2, L.wall - 0.14, timber);
        for (const y of [0.5, doorH - 0.6]) fspan(s, side, a0 + 0.1, a1 - 0.1, P + y, P + y + 0.1, L.wall - 0.23, L.wall - 0.2, iron);
      }
    } else {
      fspan(s, side, b - dw, b + dw, P, P + doorH, L.wall - 0.09, L.wall - 0.03, timber);
      for (let a = b - dw + 0.32; a < b + dw - 0.1; a += 0.32) fspan(s, side, a - 0.015, a + 0.015, P, P + doorH, L.wall - 0.1, L.wall - 0.09, 0x3e2a1a);
      for (const y of [0.5, doorH - 0.6]) for (const k of [-1, 1]) fspan(s, side, k < 0 ? b - dw + 0.05 : b + 0.1, k < 0 ? b - 0.1 : b + dw - 0.05, P + y, P + y + 0.1, L.wall - 0.13, L.wall - 0.1, iron);
      fspan(s, side, b - 0.03, b + 0.03, P, P + doorH, L.wall - 0.12, L.wall - 0.1, 0x2a1c12);
    }
  });
  // A gas lamp on a bracket between each pair of bays and at the ends, lit at night
  // (applyLampLight).
  const lamps = [L.a0 + 0.9, ...L.bays.slice(1).map((b, i) => (b + L.bays[i]) / 2), L.a1 - 0.9];
  for (const la of lamps) {
    const y = P + doorH + 0.9, n = L.wall - 0.55;
    fspan(s, side, la - 0.04, la + 0.04, y - 0.5, y - 0.05, L.wall - 0.06, L.wall - 0.01, iron);
    fspan(s, side, la - 0.03, la + 0.03, y - 0.05, y + 0.02, n, L.wall - 0.01, iron);
    const ax = s.aux.clone(); s.aux.set(0, 0, VIC_GASLIGHT); fspan(s, side, la - 0.15, la + 0.15, y - 0.45, y - 0.08, n - 0.15, n + 0.15, BREWERY_DOCK.lamp); s.aux.copy(ax);
    fspan(s, side, la - 0.2, la + 0.2, y - 0.08, y, n - 0.2, n + 0.2, iron);
    const [lx, lz] = frontPt(side, la, n); DC.lampSites.push(lx, y - 0.3, lz);
  }
  // Stone steps and an iron handrail up to the platform for each used bay, where any dock has them.
  // (Each step stands before the next, not under it: their sides would share a plane and flicker.)
  const flights = new Set<number>();
  for (const p of usedA) flights.add(Math.round((p + dockStair(L, p)) * 10) / 10);
  for (const aS of flights) {
    for (let k = 0; k < 5; k++) fspan(s, side, aS - 0.55, aS + 0.55, 0, (k + 1) * P / 5, L.edge - 2.6 + k * 0.52, L.edge - 2.08 + k * 0.52, k === 4 ? coping : stone);
    const ra = aS + (aS < (L.a0 + L.a1) / 2 ? -1 : 1) * 0.6;
    fspan(s, side, ra - 0.03, ra + 0.03, 0, 1.0, L.edge - 2.53, L.edge - 2.47, iron);
    fspan(s, side, ra - 0.035, ra + 0.035, 0, P + 1.0, L.edge - 0.13, L.edge - 0.07, iron);
    const d = FRONT_NODE[side][2], [mx, mz] = frontPt(side, ra, L.edge - 1.3), [rx, rz] = RIGHT[d];
    const run = 2.4, len = Math.hypot(run, P), th = Math.atan2(P, run);
    if (rx === 0) s.boxR(mx, 1.0 + P / 2, mz, 0.05, 0.05, len, iron, -th * rz, 0, 0);
    else s.boxR(mx, 1.0 + P / 2, mz, len, 0.05, 0.05, iron, 0, 0, th * rx);
  }
  // On the platform, away from the used bays and the steps, stand casks or a sack barrow.
  L.bays.forEach((b, i) => {
    if (used.some((u) => Math.abs(u - i) <= 1) || lr(300 + i) > 0.6) return;
    const a = b + (lr(310 + i) < 0.5 ? -1 : 1) * 0.9;
    if ([...flights].some((f) => Math.abs(f - a) < 1.6) || a < L.a0 + 0.6 || a > L.a1 - 0.6) return;
    const n = L.edge + 0.9, [x, z] = frontPt(side, a, n);
    if (lr(320 + i) < 0.7) {
      for (const [da, dy] of [[-0.45, 0], [0.45, 0], [0, 0.85]] as const) { const [cx, cz] = frontPt(side, a + da, n); s.cyl(cx, P + 0.42 + dy, cz, 0.4, 0.84, 0x8c5c30, 8); s.cyl(cx, P + 0.42 + dy, cz, 0.43, 0.07, iron, 8); }
    } else { fspan(s, side, a - 0.25, a + 0.25, P, P + 1.2, n - 0.05, n + 0.05, iron); s.cyl(x, P + 0.2, z, 0.2, 0.6, iron, 8, 0, Math.PI / 2); }
  });
  // Iron railings stand on a low wall along the street, open across the driveway.
  const pLo = Math.min(...usedA);
  if (pLo - 4.5 > 9.5) {
    fspan(s, side, 9.2, pLo - 4.5, 0, 0.55, 0.3, 0.6, BREWERY_DOCK.brick);
    fspan(s, side, 9.2, pLo - 4.5, 1.5, 1.55, 0.42, 0.48, iron);
    for (let a = 9.3; a < pLo - 4.5; a += 0.32) fspan(s, side, a - 0.025, a + 0.025, 0.55, 1.65, 0.43, 0.47, iron);
  }
  // The name is painted on a board in a gilt frame over the doors, and in big letters on the
  // brewhouse's name band.
  if (uv) {
    const d = FRONT_NODE[side][2], ox = -RIGHT[d][0], oz = -RIGHT[d][1], S = dockSign(L, "steamBrewery");
    fspan(s, side, S.a - 4.1, S.a + 4.1, S.y - 0.6, S.y + 0.6, S.n + 0.01, L.wall - 0.02, BREWERY_DOCK.gilt);
    signQuad(quads, uv, side, S.a, S.n, S.y, S.w, S.h, ox, oz);
    signQuad(quads, uv, side, S.a, L.wall - 0.11, breweryNameY(), 14.4, 1.8, ox, oz);
  }
}

