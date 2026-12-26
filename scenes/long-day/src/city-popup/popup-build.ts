// The pop-up town's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces, in cut paper.
import type { ThemeBuild } from "../themebuild.ts";
import { BLOCK, STREET } from "../grid.ts";
import { cm2 } from "../citykit.ts";
import { place } from "../contents.ts";
import { popupBlocks, popupLayout } from "../citypopup.ts";
import type { CityPlan } from "../cityplan.ts";
import { kgSignal, kgStopSign, kgStreetTree, kgTabLamp, kgTabSignal, kgTabStopSign } from "./popup-street.ts";
import { DC, pavementObstacle } from "../decor.ts";
import { PK } from "../cityprobes.ts";
import { CURB_H } from "../grid.ts";
import { C } from "../palette.ts";
import { KG_STREET, KG_TABS, KG_TREE_SLOW, kgTabTree } from "./popup-street.ts";
import { Batch } from "../geom.ts";
import { toTile } from "../placed.ts";
import { PP_PAGE } from "./popup-buildings-town.ts";
import { ptBrookCell } from "./popup-brook.ts";
import { PRD_FIELDS } from "./popup-road.ts";
import { hash2 } from "../rng.ts";

// A 12 m cell of Storybrook's outskirts at (x, z) in its tile (its middle (wx, wz) in the city): its
// share of a field's construction-paper panel, as the road in has them (popup-road.ts prdField). A
// field is 48 m by 36 m, as the other towns' are; three in four are a panel in one of the road's
// paper colours, the rest left as the green table. A panel stops 1.5 m short of its field's edges,
// so green shows between fields, and each of its corners strays by up to 1.2 m, keyed to the
// corner's place in the city so the cells of one panel meet and its outline comes out crooked.
// The brook crosses the outskirts too, in from the north and out to the south in line with its blocks
// (popup-brook.ts PT_BROOK_LINE).
function ppOutskirtCell(g: Batch, x: number, z: number, wx: number, wz: number, seed: number) {
  const fx = Math.floor(wx / 48), fz = Math.floor(wz / 36);
  ptBrookCell(g, x, z, wx, wz);
  if (hash2(fx, fz, seed, 0xf1f) > 0.75) return;
  const col = PRD_FIELDS[Math.floor(hash2(fx, fz, seed, 0xf20) * PRD_FIELDS.length)];
  const X0 = wx - 6, Z0 = wz - 6, F = [fx * 48, fz * 36, fx * 48 + 48, fz * 36 + 36];
  // (A corner at (cx, cz) in the city, pulled in where it is on the field's edge, then strayed.)
  const at = (cx: number, cz: number): [number, number, number] => {
    const ix = cx <= F[0] + 0.01 ? 1.5 : cx >= F[2] - 0.01 ? -1.5 : 0, iz = cz <= F[1] + 0.01 ? 1.5 : cz >= F[3] - 0.01 ? -1.5 : 0;
    const jx = (hash2(Math.round(cx), Math.round(cz), seed, 0xf21) - 0.5) * 2.4, jz = (hash2(Math.round(cx), Math.round(cz), seed, 0xf22) - 0.5) * 2.4;
    return [cx + ix + jx - wx + x + 6, -0.09, cz + iz + jz - wz + z + 6];
  };
  const a = at(X0, Z0), b = at(X0 + 12, Z0), d = at(X0 + 12, Z0 + 12), e = at(X0, Z0 + 12);
  g.tri(...a, ...d, ...b, col); g.tri(...a, ...e, ...d, col);
}

// The pop-up town's street light at (x, z) in the frame being drawn, standing at y: a lolly stick on a
// tab (popup-street.ts kgTabLamp), its light where its paper circle is.
function popupLamp(x: number, z: number, y: number) {
  const [tx, tz] = popupTilePt(x, z), [c, slot] = KG_TABS.tab!(tx, tz);
  kgTabLamp(c, slot, tx, tz, y); popupBlocks(DC.plan as CityPlan).lamp(slot); DC.lampTabs.push(DC.lampSites.length / 3, slot); DC.lampSites.push(x, y + 4.9, z);
}
// A point of the frame being drawn in its tile, to the centimetre: a card's paper tone is keyed by
// where it stands (popup-craft.ts pcfSheet), so a thing drawn by the rules and from its file comes
// out the same.
function popupTilePt(x: number, z: number): [number, number] {
  const [tx, tz] = toTile(x, z);
  return [Math.round(tx * 100) / 100, Math.round(tz * 100) / 100];
}
export const POPUP_BUILD: ThemeBuild = {
  street: KG_STREET,
  // (No street furniture: city-popup/popup-street.ts. Its doors are printed on its buildings' fronts,
  // which fold away with their block.)
  furniture: "bare",
  kerbDoor() { return true; },
  // (Green paper, its fields paper panels.)
  outskirtCell(ground, x, z, wx, wz, seed) { ground.box(x + 6, -0.16, z + 6, 12, 0.1, 12, PP_PAGE.table); ppOutskirtCell(ground, x, z, wx, wz, seed); },
  draws: {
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
