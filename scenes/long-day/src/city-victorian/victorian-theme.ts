// The Victorian city's theme (theme.ts): the steam brewery's machinery, and the trucks turning
// into carriages (truck.ts makeCarriage) as the period creeps in, over the short stretch
// carriage.ts carriageAt gives.
import type { Theme } from "../theme.ts";
import { carriageAt } from "../carriage.ts";
import { SteamBreweryFx } from "./victorian-landmark-steam-brewery.ts";

let breweryFx: SteamBreweryFx;

export const VICTORIAN: Theme = {
  id: "victorian",
  setup(S) { breweryFx = new SteamBreweryFx(S.engine.world, S.engine.mats.solid); },
  city(plan, dockOf) { breweryFx.build(plan, dockOf); },
  looks(S) {
    const j = S.journey, c = j.st.mode === "country" ? carriageAt(j.themeReach("victorian")) : j.themeReach("victorian");
    S.truck.carriage = c; if (S.other) S.other.carriage = c;
  },
  life(t) { breweryFx.update(t); },
};
