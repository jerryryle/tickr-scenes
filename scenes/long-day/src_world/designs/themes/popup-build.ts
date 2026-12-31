// The pop-up town's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces, in cut paper.
import { popupTilePt, ppOutskirtCell } from "../../../src/city-popup/popup-build.ts";
import { PP_PAGE } from "../../../src/city-popup/popup-buildings-town.ts";
import { KG_TABS, kgTabTree } from "../../../src/city-popup/popup-street.ts";
import { cm2, doorSpot } from "../../../src/citykit.ts";
import type { CityPlan, District } from "../../../src/cityplan.ts";
import { popupBlocks, popupPanels, popupSlot } from "../../../src/citypopup.ts";
import { PK } from "../../../src/cityprobes.ts";
import { CONTENTS, place } from "../../../src/contents.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import { BLOCK, CURB_H, STREET } from "../../../src/grid.ts";
import { C } from "../../../src/palette.ts";
import { PLACED } from "../../../src/placed.ts";
import type { ThemeBuild } from "../../../src/themebuild.ts";
import type { PpCentre, PpLayout, PpRows } from "./popup-buildings-town.ts";
import { ppBlock } from "./popup-buildings-town.ts";
import { KG_STREET, KG_TREE_SLOW, kgSignal, kgStopSign, kgStreetTree, kgTabLamp, kgTabSignal, kgTabStopSign } from "./popup-street.ts";

// The pop-up town's street light at (x, z) in the frame being drawn, standing at y: a lolly stick on a
// tab (popup-street.ts kgTabLamp), its light where its paper circle is.
function popupLamp(x: number, z: number, y: number) {
  const [tx, tz] = popupTilePt(x, z), [c, slot] = KG_TABS.tab!(tx, tz);
  kgTabLamp(c, slot, tx, tz, y); popupBlocks(DC.plan as CityPlan).lamp(slot); DC.lampTabs.push(DC.lampSites.length / 3, slot); DC.lampSites.push(x, y + 4.9, z);
}
// What a block of each district holds: its rows, corners and centre piece, by a draw from its seed.
function popupLayout(district: District, r: number, r2: number): PpLayout {
  const pick = <T>(a: T[]) => a[Math.floor(r * a.length)];
  if (district === "park") return { centre: "park" };
  const corners = r2 < 0.18 ? "fire" as const : true;
  if (district === "downtown") return { rows: "gable", corners, centre: pick<PpCentre>(["clock", "flats", "church", "theatre", "flats", "clock"]) };
  if (district === "commercial") return { rows: "mixed", corners, centre: pick<PpCentre>(["market", "theatre", null, null, "school"]) };
  if (district === "industrial") return { rows: "mixed", corners: r2 < 0.5 ? "fire" : true, centre: pick<PpCentre>(["market", "school", null]) };
  return { rows: r2 < 0.5 ? "terrace" : "mixed", corners: r2 < 0.12 ? "fire" : true, centre: pick<PpCentre>([null, null, null, "church", "school", "park"]) };
}
export const POPUP_BUILD: ThemeBuild = {
  street: KG_STREET,
  // (No street furniture: city-popup/popup-street.ts. Its doors are printed on its buildings' fronts,
  // which fold away with their block.)
  furniture: "bare",
  kerbDoor() { return true; },
  // (Green paper, its fields paper panels.)
  outskirtCell(ground, x, z, wx, wz, seed) { ground.boxTop(x + 6, -0.16, z + 6, 12, 0.1, 12, PP_PAGE.table); ppOutskirtCell(ground, x, z, wx, wz, seed); },
  draws: {
    // ---- its own kinds of recipe, which the shared builders place by name ----
    // A block's panel and everything on it (city-popup/popup-buildings-town.ts ppBlock), on `rect` in
    // its frame (the grid's: never turned), with a door spot at each of its buildings' street doors.
    ppBlock: (R, _g, _s, rnd) => {
      const [rx0, rz0, rx1, rz1] = R.rect as number[], f = PLACED.frames;
      let fx = 0, fz = 0;
      for (const p of f) { fx += p.ox; fz += p.oz; }
      const x0 = rx0 + fx, z0 = rz0 + fz, x1 = rx1 + fx, z1 = rz1 + fz, plan = DC.plan;
      const ox = CONTENTS.ox, oz = CONTENTS.oz, slot = popupSlot(plan, ox + (x0 + x1) / 2, oz + (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
      const pp = popupPanels(plan);
      const fronts = ppBlock(pp, x0, x1, z0, z1, rnd, { rows: (R.rows ?? undefined) as PpRows | undefined, corners: R.corners === "fire" ? "fire" : !!R.corners, centre: (R.centre ?? null) as PpCentre, ...(R.lots ? { lots: R.lots as string } : {}) }, slot);
      // (Each front's door spot on whichever of the block's sides it faces.)
      const blk = plan.blockOf(DC.cx, DC.cz), G = plan.graph;
      if (!blk) return;
      for (const F of fronts) blk.sides.forEach((face, side) => {
        const P0 = G.facePt(face, 0, 0), P1 = G.facePt(face, 1, 0), Pn = G.facePt(face, 0, 1);
        const ux = P1.x - P0.x, uz = P1.z - P0.z, nx = Pn.x - P0.x, nz = Pn.z - P0.z;
        if (F.nx * nx + F.nz * nz > -0.9) return;   // (a front faces out of the block: against the face's inward normal)
        const wx = ox + F.x - P0.x, wz = oz + F.z - P0.z, a = wx * ux + wz * uz, n = wx * nx + wz * nz;
        if (n < 0 || n > 2 || a < G.faceA0(face) || a > G.faceA1(face)) return;
        // (A paper door's own size, colour and sill, so the doorway that opens is the door's; plain: no window.)
        doorSpot(side, a, n, F.h ? { h: F.h, half: F.half, panel: F.panel, frame: F.panel, plain: true, y: F.y } : {});   // (on the door glued to the wall: popup-collage.ts kgDoorPt)
      });
    },
    // ---- the shared kinds it draws its own way ----
    // (A country tree is a lollipop.)
    landTree(R, _g, s, rnd) { kgStreetTree(s, R.x as number, 0, R.z as number, 5 + rnd() * 2, rnd); },
  },
  // (Each block is one panel that folds, of a layout drawn by district: citypopup.ts. A block not of
  // the grid's square is a park.)
  block(g, s, plan, blk, ox, oz, district, rnd) {
    const xs = blk.poly.map((p) => p[0] - ox), zs = blk.poly.map((p) => p[1] - oz), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    // (A panel needs the grid's square: four corners, 42 m a side to a few centimetres.)
    const square = blk.poly.length === 4 && Math.abs(x1 - x0 - (BLOCK - STREET)) < 0.1 && Math.abs(z1 - z0 - (BLOCK - STREET)) < 0.1;
    if (!square) return false;
    const L = popupLayout(district, rnd(), rnd());
    // (A field left out where it has none: a row's empty fields read back as absent.)
    place("ppBlock", { rect: [cm2(x0), cm2(z0), cm2(x1), cm2(z1)], ...(L.rows ? { rows: L.rows } : {}), corners: L.corners === "fire" ? "fire" : L.corners ? 1 : 0, ...(L.centre ? { centre: L.centre } : {}) }, g, s, rnd);
    return true;
  },
  // (Of paper on a stick, on a tab in the city where there is one: popup-street.ts.)
  stopSign(solid, px, pz, ux, uz) {
    const T = KG_TABS.tab;
    if (T) { const [c, slot] = T(px, pz); kgTabStopSign(c, slot, px, pz, ux, uz, CURB_H); } else kgStopSign(solid, px, pz, ux, uz);
  },
  // (A lolly stick holding a black card of paper circles, with no arm.)
  signal(c) {
    const T = KG_TABS.tab;
    if (T) { const [card, slot] = T(c.px, c.pz); kgTabSignal(card, slot, c.px, c.pz, CURB_H, c.fx, c.fz, c.colors, (k) => c.tagOf(k as 0 | 1 | 2)); }
    else kgSignal(c.solid, c.lamps, c.px, c.pz, 0, c.fx, c.fz, c.colors, (k) => c.tag(k as 0 | 1 | 2));
  },
  // (Plain paper: no asphalt or concrete pattern.)
  paving: { road: -1, walk: -1, own: false },
  // (A lollipop on a tab: popup-street.ts.)
  tree(_s, x, y, z, h, _r, _kind, _color, rnd) {
    pavementObstacle(x, z, 0.45, PK.tree);
    const [tx, tz] = popupTilePt(x, z), [c, slot] = KG_TABS.tab!(tx, tz, KG_TREE_SLOW);
    kgTabTree(c, slot, tx, y, tz, h, rnd);
  },
  lamp(_s, px, pz) { popupLamp(px, pz, CURB_H); },
  plazaLamp(_s, x, z, _cx, _cz, _r, y) { popupLamp(x, z, y); },
  // (Crooked dashes of yellow paper, each cut and laid by hand.)
  centreLine(c) {
    const { g, axis, a0, a1, cl, M, MH } = c;
    for (let p = a0 + 6, k = 0; p + 3 <= a1 - 6; p += 6, k++) {
      const j = Math.sin(p * 12.9898 + cl * 78.233) * 43758.5453, f = j - Math.floor(j), tw = (f - 0.5) * 0.22, x = p + 1.5, z = cl + (f - 0.5) * 0.25;
      g.boxR(axis === 0 ? x : z, M - 0.002, axis === 0 ? z : x, axis === 0 ? 3 : 0.4, MH - 0.004, axis === 0 ? 0.4 : 3, C.yellow, 0, tw, 0);
    }
  },
  medianLamp(_s, px, pz) { popupLamp(px, pz, CURB_H); },
  // (Its trees stand on the paper.)
  pit() {},
};
