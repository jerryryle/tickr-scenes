// What the cities' own dressings (src_world/designs/dress/) share, and what they need of the scene that a table has no
// row for: making a batch or a path, and reading the plan in play (docs/building-tables.md).
import { MoverPath } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import type { Recipe } from "../contents.ts";
import { DC } from "../decor.ts";
import { Batch } from "../geom.ts";

export const newBatch = () => new Batch();
export const newPath = (...a: ConstructorParameters<typeof MoverPath>) => new MoverPath(...a);
// A city's recipes of one kind, in the order its contents file lists them, from its blocks and then its streets, or
// from the lists that `from` names.
export function dressRecipes(plan: CityPlan, k: string, from: readonly ("blocks" | "streets" | "tiles")[] = ["blocks", "streets"]): Recipe[] {
  const C = plan.contents; return C ? from.flatMap((l) => [...C[l].values()].flatMap((rows) => rows.filter((r) => r.k === k))) : [];
}
// The climate of the visit whose tile is being drawn.
export const dressSeason = () => DC.plan?.climate?.season;
// The number of the block at a point of the city.
export const dressBlock = (x: number, z: number) => DC.plan?.graph.blockAt(x, z)?.id;
export const dressSnow = () => !!DC.plan?.climate?.snowCover;
