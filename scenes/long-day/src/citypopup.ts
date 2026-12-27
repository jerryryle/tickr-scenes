// The pop-up town's blocks and cards as the chunks draw them: the panels each city keeps
// (popupBlocks), the tabs' slots and the card material (city-popup/popup-build.ts lays a block out, and draws it).
import * as THREE from "three@0.187.0";
import { PLACED } from "./placed.ts";
import { CONTENTS } from "./contents.ts";
import { PpBlocks } from "./city-popup/popup-blocks.ts";
import { PpCards, ppCardMaterial, ppShadowMaterials, ppVariant } from "./city-popup/popup-cards.ts";
import { KG_TABS } from "./city-popup/popup-street.ts";
import type { BoxWorksCards } from "./city-popup/popup-landmark-box-works.ts";
import { applyLampLight } from "./atmosphere.ts";
import { applyCutaway, applyDriverSpot, cutReaches } from "./cutaway.ts";
import { applyCardSignals } from "./signallamps.ts";
import { DC } from "./decor.ts";
import { frontPt } from "./shapes.ts";
import { CityPlan } from "./cityplan.ts";

// ---- the pop-up city ----------------------------------------------------------------------------
// Each block is one panel of card folded in half (city-popup/): a square block of the grid is a
// ppBlock, laid out by its district, and any other block (cut by the town's edge or a river) is a
// lawn. The panels' state is the city's, one slot for each block, stepped with the truck
// (popupBlocks, longday.ts), and the cards are drawn in each chunk's own coordinates.

// Each pop-up city's panels' state, and each block's slot in it by the block's middle.
export const PP_CITIES = new WeakMap<CityPlan, { blocks: PpBlocks; slots: Map<string, number> }>();
export function popupBlocks(plan: CityPlan): PpBlocks {
  let c = PP_CITIES.get(plan);
  if (!c) PP_CITIES.set(plan, c = { blocks: new PpBlocks(), slots: new Map() });
  return c.blocks;
}
export function popupSlot(plan: CityPlan, x: number, z: number, hx: number, hz: number) {
  popupBlocks(plan);
  const c = PP_CITIES.get(plan)!, k = `${Math.round(x * 10)},${Math.round(z * 10)}`;
  let s = c.slots.get(k);
  if (s === undefined) c.slots.set(k, s = c.blocks.add(false, x, z, hx, hz));
  return s;
}
// The cards of the chunk being drawn.
export const popupPanels = (plan: CityPlan) => DC.pp ??= new PpCards(popupBlocks(plan));
// A tab's slot for a street thing standing at world (x, z) (popup-street.ts KG_TABS), its rise
// `slow` times a tab's: one for each place, however often its chunk is built.
export function popupTabSlot(plan: CityPlan, x: number, z: number, slow: number) {
  popupBlocks(plan);
  const c = PP_CITIES.get(plan)!, k = `t${Math.round(x * 10)},${Math.round(z * 10)}`;
  let s = c.slots.get(k);
  if (s === undefined) c.slots.set(k, s = c.blocks.add(true, x, z, 0, 0, slow));
  return s;
}
KG_TABS.tab = (x, z, slow = 1) => { const plan = DC.plan as CityPlan; return [popupPanels(plan), popupTabSlot(plan, CONTENTS.ox + x, CONTENTS.oz + z, slow)]; };
// The box works' cards (popup-landmark-box-works.ts): the chunk's, with panels of the works' own,
// and the site's frame turned into the tile's coordinates (the grid's square block's frame is never
// turned: buildBlockPart).
export function popupWorksCards(side: number): BoxWorksCards {
  let fx = 0, fz = 0;
  for (const p of PLACED.frames) { fx += p.ox; fz += p.oz; }
  const plan = DC.plan;
  return {
    cards: popupPanels(plan),
    slot: (x, z, hx, hz) => popupSlot(plan, CONTENTS.ox + x, CONTENTS.oz + z, hx, hz),
    at: (a, n) => { const [x, z] = frontPt(side, a, n); return [x + fx, z + fz]; },
  };
}
// The card material, lit and cut away round the truck as the city's solid material is, in its four
// programs: [cut, free][moving, still]. A free one leaves out the cutaway and the spot (cutaway.ts
// CUT_FREE), and a still one the folding blocks' motion (popup-cards.ts ppStill).
let popupMats: THREE.Material[][] | null = null;
export function popupCardMaterials(): THREE.Material[][] {
  if (!popupMats) {
    const m = ppCardMaterial(); applyCutaway(m); applyDriverSpot(m); applyLampLight(m); applyCardSignals(m);
    const free = ppVariant(m, "CUT_FREE");
    popupMats = [[m, ppVariant(m, "PP_STILL")], [free, ppVariant(free, "PP_STILL")]];
  }
  return popupMats;
}
// The chunk's batch of cards, drawn without the cutaway and the spot while neither can reach it
// (cutaway.ts cutReaches), built a pass at a time (PpCards.steps); null for a chunk with none.
export function popupCards(): Generator<void, THREE.Group | null, void> | null {
  const M = popupCardMaterials(), shadow = ppShadowMaterials(), S = new THREE.Sphere();
  return DC.pp?.steps((mesh, still) => M[cutReaches(S.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld)) ? 0 : 1][still ? 1 : 0], (_m, still) => shadow[still ? 1 : 0]) ?? null;
}
