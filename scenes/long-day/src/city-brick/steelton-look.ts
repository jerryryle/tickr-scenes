// Steelton's look and its own recipes' fields (docs/long-day-cities.md, "Steelton"). The cranes
// carry the city's dressing, so the stock brick city's colours stay as they are. The journey reads
// this file, so it imports types only.
import type { CityLook } from "../styles.ts";

export const STE_LOOK: CityLook = {};

// Each of Steelton's own recipe kinds with its fields in their order in a row (contents.ts FIELDS).
export const STE_FIELDS: Record<string, string[]> = {
  steCrane: ["h"],   // a tower crane's foot; its mast and turning jib rise to h m
};
