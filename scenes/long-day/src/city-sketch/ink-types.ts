// Inkwell's types of street building (docs/histories/inkwell.md, "Inkwell's buildings"), from the files that draw them.
import type { BuildingType } from "../streetbuild.ts";
import { YARD_TYPES } from "./ink-yard.ts";

export const INKWELL_TYPES: Record<string, BuildingType> = { ...YARD_TYPES };
