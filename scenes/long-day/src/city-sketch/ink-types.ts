// Inkwell's types of street building (docs/histories/inkwell.md, "Inkwell's buildings"), from the files that draw them.
import type { BuildingType } from "../streetbuild.ts";
import { CLEAR_TYPES } from "./ink-clear.ts";
import { COMIC_TYPES } from "./ink-comic.ts";
import { GUIDE_TYPES } from "./ink-guide.ts";
import { PEN_TYPES } from "./ink-pen.ts";
import { YARD_TYPES } from "./ink-yard.ts";

export const INKWELL_TYPES: Record<string, BuildingType> = { ...PEN_TYPES, ...YARD_TYPES, ...COMIC_TYPES, ...CLEAR_TYPES, ...GUIDE_TYPES };
