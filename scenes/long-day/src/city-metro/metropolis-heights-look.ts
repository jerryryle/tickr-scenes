// Metropolis Heights's look and its own recipes' fields (docs/long-day-cities.md, "A city's own dressing"). The
// journey reads this file, so it imports types only.
import type { CityLook } from "../styles.ts";

export const MHE_LOOK: CityLook = {};

// Each of its own recipe kinds with its fields in their order in a row (contents.ts FIELDS). A kind's
// name starts with "mhe" and then a capital.
export const MHE_FIELDS: Record<string, string[]> = {};
