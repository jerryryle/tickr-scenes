// The whimsy's theme (theme.ts): the knitting works' machinery and the trades' spinners, the
// trucks turning cartoonish as the land does (truck.ts toonWarp), and the puddles' raindrops.
import { keepMaterialWarm } from "../geom.ts";
import type { Theme } from "../theme.ts";
import { KnittingWorksFx } from "./whimsy-landmark-knitting-works.ts";
import { TradeSpinners } from "./whimsy-trades.ts";
import { WH_PAVE_TIME } from "./whimsy-street.ts";

let knitWorks: KnittingWorksFx, tradeSpinners: TradeSpinners;

export const WHIMSY: Theme = {
  id: "whimsy",
  setup(S) { knitWorks = new KnittingWorksFx(S.engine.world, S.engine.mats.solid); tradeSpinners = new TradeSpinners(S.engine.scene, S.engine.mats.solid); },
  warm(S) { keepMaterialWarm(S.engine.scene, S.engine.mats.solid, "plain"); },   // (instanced: the trades' spinners)
  samples() { return knitWorks.samples(); },
  city(plan, dockOf) { if (plan.style.theme?.id === "whimsy") knitWorks.build(plan, dockOf); else knitWorks.clear(); },
  looks(S) { const k = S.journey.themeReach("whimsy"); S.truck.toon = k; if (S.other) S.other.toon = k; },
  life(t) { knitWorks.update(t); tradeSpinners.update(t); },
  frame(_S, shown) { WH_PAVE_TIME.value = shown % 600; },
};
