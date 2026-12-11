// The fair town's theme (theme.ts): the trucks turning into atomic-age trucks (truck.ts makeAtomic)
// as the fair comes near, and its night: a deep blue sky (atmosphere.ts Atmosphere.fairLight) and
// searchlights sweeping it from the fairground (fair-searchlights.ts).
import type { Theme } from "../theme.ts";
import { FairSearchlights } from "./fair-searchlights.ts";

let lights: FairSearchlights;
const LIGHTS_FADE = 5;   // (The searchlights take this many seconds to come up once Futura's are built at the hand-over.)

export const FAIR: Theme = {
  id: "fair",
  setup(S) { lights = new FairSearchlights(S.engine.world, S.backdrop.scene, S.engine.mats.solid); },
  samples() { return lights.samples(); },
  city(plan, dockOf) { lights.build(plan, dockOf); },
  looks(S) { const k = S.journey.themeReach("fair"); S.truck.atomic = k; if (S.other) S.other.atomic = k; },
  frame(S, shown, weather) {
    // (The beams are built for Futura at the hand-over, where the fair has already reached the land,
    // so they come up over LIGHTS_FADE on the city's clock.)
    const k = S.journey.themeReach("fair"), A = S.atmosphere, up = Math.min(1, (S.journey.st.cityTime + S.journey.frac) / LIGHTS_FADE);
    A.fairLight(k, S.engine);
    lights.update(shown, A.night * k * up * (1 - 0.6 * weather.cloud) * (1 - 0.8 * weather.fog), S.engine.camera.position);
  },
};
