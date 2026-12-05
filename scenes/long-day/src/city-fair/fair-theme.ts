// The fair town's theme (theme.ts): the trucks turning into atomic-age trucks (truck.ts makeAtomic)
// as the fair comes near.
import type { Theme } from "../theme.ts";

export const FAIR: Theme = {
  id: "fair",
  looks(S) { const k = S.journey.themeReach("fair"); S.truck.atomic = k; if (S.other) S.other.atomic = k; },
};
