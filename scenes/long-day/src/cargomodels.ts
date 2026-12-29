// 3D models for the cargo types (concept doc, "Goods catalog"). How each is built is a design, in
// src_world/designs/goods.ts, which the scene draws from a table (docs/building-tables.md).
import { CARGO_SHAPES } from "./cargo.ts";
import type { CargoShape } from "./cargo.ts";
import { goodsDesign } from "./designs.ts";
import type { Batch } from "./geom.ts";

// How a model is built: everything about it besides its shape (cargo.ts CargoShape).
export interface CargoBuild {
  // noLegs: without the parts built on their own (an animal's legs, the loose parts).
  build(b: Batch, x: number, y: number, z: number, variant: number, noLegs?: boolean): void;
  // Parts a carried load moves on their own (loads.ts): n of them, each built about its pivot,
  // which sits `at(k)` from the model's bottom centre. `motion` names how they move (loads.ts LOOSE_MOTIONS); without
  // it they nod.
  loose?: { n: number; at(k: number): [number, number, number]; build(b: Batch, k: number, variant: number): void; motion?: string };
  // Animals: leg layout, so the herd can animate legs built separately (build with noLegs).
  legs?: { lx: number; lz: number; h: number; t: number; color: (variant: number) => number };
}
type CargoModel = CargoShape & CargoBuild;

// Each model: its shape (cargo.ts CARGO_SHAPES) and how it is built, which is looked up when it is asked for.
export const CARGO_MODELS: Record<string, CargoModel> = Object.fromEntries(Object.entries(CARGO_SHAPES).map(([id, shape]) => [id, {
  ...shape, get build() { return goodsDesign(id).build; }, get loose() { return goodsDesign(id).loose; }, get legs() { return goodsDesign(id).legs; },
}]));
