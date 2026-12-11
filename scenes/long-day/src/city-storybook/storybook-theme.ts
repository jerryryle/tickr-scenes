// The storybook's theme (theme.ts): the knitting works' machinery and the trades' spinners, the
// trucks turning cartoonish as the land does (truck.ts toonWarp), and the puddles' raindrops.
import { keepMaterialWarm } from "../geom.ts";
import type { Theme } from "../theme.ts";
import { KnittingWorksFx } from "./storybook-landmark-knitting-works.ts";
import { TradeSpinners } from "./storybook-trades.ts";
import { SB_PAVE_TIME } from "./storybook-street.ts";

let knitWorks: KnittingWorksFx, tradeSpinners: TradeSpinners;

export const STORYBOOK: Theme = {
  id: "storybook",
  setup(S) { knitWorks = new KnittingWorksFx(S.engine.world, S.engine.mats.solid); tradeSpinners = new TradeSpinners(S.engine.scene, S.engine.mats.solid); },
  warm(S) { keepMaterialWarm(S.engine.scene, S.engine.mats.solid, "plain"); },   // (instanced: the trades' spinners)
  samples() { return knitWorks.samples(); },
  city(plan, dockOf) { if (plan.style.theme?.id === "storybook") knitWorks.build(plan, dockOf); else knitWorks.clear(); },
  looks(S) { const k = S.journey.themeReach("storybook"); S.truck.toon = k; if (S.other) S.other.toon = k; },
  life(t) { knitWorks.update(t); tradeSpinners.update(t); },
  frame(_S, shown) { SB_PAVE_TIME.value = shown % 600; },
};
