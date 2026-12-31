// Otherwise's own recipes over the surreal style (citylooks.ts OWN_CITIES). The style is Otherwise's alone, so the town's look over it is
// empty. Every top-level name starts with "otw" or "OTW". The journey reads this file, so it imports nothing that draws.
import type { CityLook } from "../styles.ts";

export const OTW_LOOK: CityLook = {};
export const OTW_FIELDS: Record<string, string[]> = {
  otwNotice: ["v"],   // a court's notice board on a park's grass, with notices v and v + 1 on its front and the next two on its back
};
