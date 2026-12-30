// Kneadham's theme (theme.ts): the trucks, the people, the traffic and the land take the clay finish as the town comes near
// (clay.ts clayReach), the trucks turn to beasts of burden (putty-truck.ts), and the town has a light of its own.
import type { Theme } from "../theme.ts";
import { CLAY_SNOW, clayReach, claySamples } from "../clay.ts";
import { materialSpeck } from "../geom.ts";
import { puttyMaterials } from "./putty-build.ts";

export const PUTTY: Theme = {
  id: "putty",
  samples() { return [...claySamples(), ...Object.values(puttyMaterials()).map((m) => materialSpeck(m))]; },
  looks(S) { const k = S.journey.themeReach("putty"); S.truck.clayBody(k); S.other?.clayBody(k); },
  frame(S) { const k = S.journey.themeReach("putty"); clayReach(k); CLAY_SNOW.value = S.journey.climate.snowCover ? 1 : 0; S.atmosphere.puttyLight(k, S.engine); },
};
