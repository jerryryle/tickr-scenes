// Kneadham's theme (theme.ts): the trucks, the people, the traffic and the land take the clay finish as the town comes near
// (clay.ts clayReach), the trucks turn to clay (putty-truck.ts), and the town has a light of its own.
import type { Theme } from "../theme.ts";
import { CLAY_SNOW, clayReach, claySamples, claySpeck } from "../clay.ts";
import { materialSpeck } from "../geom.ts";
import { puttyMaterials } from "./putty-build.ts";

export const PUTTY: Theme = {
  id: "putty",
  samples() { const { clay, solid, ground } = puttyMaterials(); return [...claySamples(), claySpeck(clay), materialSpeck(solid), materialSpeck(ground)]; },
  // (By the moment drawn, which `frac` puts between two of the journey's steps: the trucks change within a few of them.)
  looks(S) { const k = S.journey.themeReachAhead("putty", S.journey.frac); S.truck.clayBody(k); S.other?.clayBody(k); },
  frame(S) { const k = S.journey.themeReach("putty"); clayReach(k); CLAY_SNOW.value = S.journey.climate.snowCover ? 1 : 0; S.atmosphere.puttyLight(k, S.engine); },
};
