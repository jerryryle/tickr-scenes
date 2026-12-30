// A city's contents (docs/long-day-cities.md, "City contents"): everything that stands on its layout,
// each item a recipe the city file lists and the scene draws as listed. A recipe is its kind (`k`,
// which drawer draws it), its frame (`at`: the world x and z of its origin, and its heading), the
// fields its kind names, and a seed of its own (`s`) for the detail no field names.
//
// The builders in city.ts make recipes with `place`: drafting (CONTENTS.out set), each is
// recorded with what owns it (a block, a street, the countryside ring) and drawn; in a city whose
// file lists its contents, the builders are not run, and each listed recipe is drawn by the same
// drawer (drawRecipe).
import { mulberry32 } from "./rng.ts";
import type { Batch } from "./geom.ts";
import type { Frame2 } from "./placed.ts";
import { frameApply, PLACED } from "./placed.ts";
import { CT } from "./palette.ts";
import { OWN_FIELDS } from "./citylooks.ts";

export interface Recipe { k: string; at?: [number, number, number]; s?: number; [field: string]: unknown }
// A kind's drawer: its recipe's fields in the recipe's own frame, with its own random stream.
export type Drawer = (r: Recipe, g: Batch, s: Batch, rnd: () => number) => void;
export const DRAW: Record<string, Drawer> = {};
// A city's trim on the stock pieces (citydress.ts CityDress.trim): what it draws with each piece of a
// kind wherever one stands, right after it and in its frame, so a town of cupolas needs no recipe for
// each. `t` is the piece as it was drawn (Trim). A chunk takes TRIM_MAX triangles of trim, and none once
// it holds TRIM_FULL, and what comes after goes without. Trim stands on no pavement: the builds that
// only record what does (BATCH.dry) leave it out.
export interface Trim {
  x0: number; z0: number; x1: number; z1: number;   // its walls' rectangle (a building's largest part; of anything else, its bounds)
  top: number;      // the height of the top of those walls, on which a flat roof lies and a gable starts
  high: number;     // its highest point
  front: number;    // the side that faces its street: 0 +z, 1 +x, 2 -z, 3 -x; -1 for none
}
export type TrimDrawer = (r: Recipe, g: Batch, s: Batch, rnd: () => number, t: Trim) => void;
export const CITY_TRIM = { on: null as Record<string, TrimDrawer> | null, used: 0 };   // (cityBatches sets the city's, and starts each chunk's count)
export const TRIM_MAX = 3000, TRIM_FULL = 12_000;
export const WALLS = { at: null as { x0: number; z0: number; x1: number; z1: number; top: number } | null };   // (the largest box facade.ts facadeBox has drawn since this was cleared)
// The side a recipe's piece fronts on. A site's `side` is a block's (shapes.ts FRONT_NODE), and so is a row house's.
const BLOCK_FACE = [2, 0, 3, 1];
function frontOf(r: Recipe): number {
  if (r.k === "lotBuilding" || r.k === "hillHouse" || r.k === "closeHouse") return 2;   // (Its frame is its face's.)
  if (r.k === "dock" || r.k === "stand" || r.k === "rentalLot") return BLOCK_FACE[(r.L as { side: number }).side] ?? -1;
  if (r.k === "rowHouse" || r.k === "garage") return BLOCK_FACE[r.side as number] ?? -1;
  const f = r.front ?? (r.k === "warehouse" ? r.yardSide : r.side);
  return typeof f === "number" ? f : -1;
}

// The recorder (drafting): each recipe made, under what owns it ("b<block id>", "s<street id>",
// "o" for the countryside ring); and the tile being built, whose origin frames are drawn from.
export const CONTENTS = { out: null as Map<string, Recipe[]> | null, owner: "", ox: 0, oz: 0, tile: null as [number, number] | null };

const rcm = (v: number) => Math.round(v * 100) / 100;
// The frame being drawn in, as a world frame: its origin and heading.
function frameNow(): [number, number, number] {
  let x = 0, z = 0, rot = 0;
  for (let i = PLACED.frames.length - 1; i >= 0; i--) { [x, z] = frameApply(PLACED.frames[i], x, z); rot += PLACED.frames[i].rot; }
  return [rcm(CONTENTS.ox + x), rcm(CONTENTS.oz + z), Math.round(rot * 1e6) / 1e6];
}

// Make a recipe of kind `k` with `fields` in the frame being drawn in; record it when drafting;
// draw it. (`_rnd`, the builder's stream, is not drawn from: a recipe's own draws come from its seed.)
export function place(k: string, fields: Record<string, unknown>, g: Batch, s: Batch, _rnd: () => number): Recipe {
  // (A street's and the countryside's items name the tile that draws them: a street's part can draw
  // one just past its tile's edge.)
  // (Its frame left out when it is its tile's own, unturned.)
  const at = frameNow(), T = CONTENTS.tile, own = !!T && at[0] === CONTENTS.ox && at[1] === CONTENTS.oz && at[2] === 0;
  const r: Recipe = { k, ...(own ? {} : { at }), ...(T ? { t: T } : {}), ...fields };
  if (CONTENTS.out) { let a = CONTENTS.out.get(CONTENTS.owner); if (!a) CONTENTS.out.set(CONTENTS.owner, a = []); a.push(r); }
  drawHere(r, g, s);
  return r;
}
// A recipe drawn in the frame being drawn in (place: it was made there).
function drawHere(r: Recipe, g: Batch, s: Batch) {
  const d = CT?.draws?.[r.k] ?? DRAW[r.k];   // (a themed city's own drawer for a shared kind: ThemeBuild.draws)
  if (!d) throw new Error(`no drawer for a ${r.k}`);
  const trim = CITY_TRIM.on?.[r.k], n0 = s.mark();
  if (trim) WALLS.at = null;
  d(r, g, s, mulberry32(seedOf(r)));
  if (trim) drawTrim(trim, r, g, s, n0);
}
// (`n0`: the solid batch's mark from before the piece was drawn.)
export function drawTrim(trim: TrimDrawer, r: Recipe, g: Batch, s: Batch, n0: number) {
  const b = s.boundsFrom(n0), tris = () => (g.mark() + s.mark()) / 3, was = tris();
  if (!b || CITY_TRIM.used >= TRIM_MAX || was >= TRIM_FULL) return;
  const w = WALLS.at ?? { ...b, top: b.y1 };
  trim(r, g, s, mulberry32(seedOf(r) ^ 0x5d2e55), { x0: w.x0, z0: w.z0, x1: w.x1, z1: w.z1, top: w.top, high: b.y1, front: frontOf(r) });
  CITY_TRIM.used += tris() - was;
}
// A recipe's seed: its own (`s`, set by hand to change its detail), or else a hash of what it is
// and where (so it needs no storing, and an edit to one recipe changes none of the others').
export function seedOf(r: Recipe): number {
  if (r.s !== undefined) return r.s;
  // (The fields are sorted, since a file may list them in any order. The whimsy city's kinds were
  // once named story*, and are still hashed under those names, which keeps its buildings' detail.)
  const t = JSON.stringify(Object.keys(r).sort().map((k) => [k, k === "k" ? r.k.replace(/^whimsy/, "story") : r[k]]));
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// A listed recipe, drawn in its own frame in the tile being built (tile-local: `inFrame` turns and
// moves what it draws into place).
export function drawRecipe(r: Recipe, g: Batch, s: Batch, inFrame: (f: Frame2, fn: () => void) => void) {
  const at = r.at ?? [CONTENTS.ox, CONTENTS.oz, 0];   // (none: its tile's frame)
  const f: Frame2 = { ox: at[0] - CONTENTS.ox, oz: at[1] - CONTENTS.oz, rot: at[2] };
  inFrame(f, () => drawHere(r, g, s));
}

// A recipe as a city file stores it: a row, [kind, frame or 0, tile or 0, then its kind's fields in
// FIELDS' order], a field it lacks null (and those it lacks at the end left off). As objects with
// their field names, every city's tens of thousands of recipes made the files twice the size and
// the type checker run out of memory.
export type RecipeRow = unknown[];
export const FIELDS: Record<string, string[]> = {
  tree: ["x", "z", "h", "r", "kind", "g", "y", "c", "pit"],
  lamp: ["x", "z", "hx", "hz"],
  pit: ["x", "z"],
  bunting: ["x", "z", "bx", "bz", "salt"],
  landTree: ["x", "z", "kind", "g"],
  rock: ["x", "z", "r"],
  ground: ["pts", "top", "c"],
  plaza: ["pts"],
  whimsyLot: ["side", "rect", "district", "hs", "clock"],
  vicLot: ["side", "rect", "district", "hs"],
  vicCorner: ["side", "pts", "district", "hs"],
  vicTower: ["rect", "hs"],
  vicWorks: ["rect", "wall", "floorH"],
  vicYard: ["w", "d"],
  vicSquare: ["w", "d", "big"],
  vicPark: ["pts"],
  vicKeep: ["x", "z", "r", "gate"],
  skLot: ["side", "rect", "district", "hs"],
  ppBlock: ["rect", "rows", "corners", "centre", "lots"],
  skTower: ["rect", "hs"],
  skWorks: ["rect", "floorH"],
  skCourt: ["w", "d"],
  skYard: ["w", "d"],
  skPark: ["pts"],
  frLot: ["side", "rect", "district", "hs"],
  frTower: ["rect", "hs"],
  frWorks: ["rect", "wall", "floorH"],
  lotBuilding: ["use", "side", "rect", "wall", "floors", "ground", "tile", "awning", "floorH"],
  hillHouse: ["rect", "wall", "floors", "plinth", "tile", "gable", "stoop", "design"],   // (`design`: a city's own drawing of it, by number: CityDress.building)
  housePath: ["pts"],
  garden: ["rect", "fence", "patio", "shed"],
  whimsyGarden: ["w", "d", "fountain"],
  carPark: ["w", "d", "cars"],
  planter: [],
  shed: ["wall", "x", "z"],
  containers: ["n", "rows", "stacks"],
  whimsyTower: ["r", "storeys"],
  flummox: [],
  close: ["x", "z", "lane", "verge"],
  closeHouse: ["wall", "floors"],
  paving: ["rect", "c"],
  cornerPlaza: ["rect"],
  podiumTower: ["rect", "wall", "pod", "ground", "podTile", "front", "sign", "inset", "floors", "towerWall", "tile", "crown"],
  antenna: ["x", "z", "y"],
  shop: ["rect", "floors", "wall", "side", "tile", "awning", "neon", "fireEscape"],
  parkingLot: ["rect", "cars"],
  court: ["rect", "wall", "floors", "side", "tile"],
  bldg: ["side", "a0", "a1", "n0", "d", "type", "year", "floors", "model", "mat", "wall", "trim", "accent", "roof", "door", "flank", "shop", "done", "entry"],
  house: ["rect", "lot", "front", "wall", "floors", "bungalow", "gravel", "gable", "chimney"],
  pool: ["rect"],
  conifer: ["x", "z", "h", "c"],
  rowHouse: ["side", "a0", "a1", "n0", "wall", "floors", "tile", "gable", "alt"],
  stoops: ["side", "n0", "steps"],
  doorSpot: ["side", "a", "n", "h", "half", "look", "panel", "frame", "way"],
  warehouse: ["lot", "rect", "yardSide", "wall", "height", "trailers", "ghost", "special", "extra", "annex"],
  park: ["rect", "pond"],
  asphalt: [],
  garage: ["side", "open"],
  dock: ["L", "district", "hs"],
  rentalLot: ["L"],
  stand: ["L"],
  townSquare: ["rect"],
  bladeSigns: ["along"],
  waterTower: ["x", "z"],
  viewTower: ["x", "z"],
  flowers: ["x", "z", "r", "c"],
  billboard: ["r", "top", "side", "ad"],
  mural: ["side", "a0", "n0", "a1", "n1", "y0", "y1", "art"],
  yardPaint: ["y", "items"],
  yardProps: ["items"],
  blastFurnace: [],
  festoon: ["pts", "y", "sag"],
  cafeBarge: ["x", "z", "len", "yaw", "cols", "hull"],
  artsGate: ["x0", "z0", "x1", "z1", "word", "c"],
  stripBlade: ["x", "z", "sx", "sz", "word", "c", "body", "two"],
  stripArrow: ["x", "z", "sx", "sz", "word", "c", "body", "two"],
  stripAtom: ["x", "z", "sx", "sz", "word", "c", "body", "two"],
  stripMotel: ["x", "z", "sx", "sz", "word", "c", "body", "two"],
  stripDisc: ["x", "z", "sx", "sz", "word", "c", "body", "two"],
  stripGate: ["x", "z", "sx", "sz", "hw", "word", "c"],
  falls: ["prof", "rocks", "lights", "boulders", "creek"],
  laneLantern: ["x", "z", "nx", "nz", "y"],
  laneBasket: ["x", "z", "nx", "nz", "y", "c"],
  laneLights: ["pts", "sag"],
  laneArch: ["x0", "z0", "x1", "z1", "y0", "y1", "word"],
  laneBollards: ["pts"],
  lanePlanter: ["x", "z", "c"],
  laneCafe: ["x", "z", "dx", "dz", "n", "cols"],
  clay: ["name", "x", "z", "rot", "size", "hue", "y"],   // (a clay model, `size` a number or one for each of its axes: city-putty/)
  scifiDeck: ["level", "down", "look", "gaps", "doors", "yard"],
  scifiRing: ["x", "z", "y", "r"],
  ...OWN_FIELDS,   // (each city's own kinds: city-<style>/<city>-look.ts)
};
export function rowOf(r: Recipe): RecipeRow {
  const F = FIELDS[r.k];
  if (!F) throw new Error(`no fields for a ${r.k}`);
  for (const k of Object.keys(r)) if (k !== "k" && k !== "at" && k !== "t" && k !== "s" && !F.includes(k)) throw new Error(`a ${r.k}'s ${k} is not among its fields`);
  const row: unknown[] = [r.k, r.at ?? 0, r.t ?? 0, ...F.map((f) => r[f] ?? null), ...(r.s !== undefined ? [{ s: r.s }] : [])];
  while (row.length > 3 && row[row.length - 1] === null) row.pop();
  return row;
}
export function recipeOf(row: RecipeRow): Recipe {
  const [k, at, t, ...v] = row, F = FIELDS[k as string], r: Recipe = { k: k as string };
  if (at) r.at = at as [number, number, number];
  if (t) r.t = t;
  F.forEach((f, i) => { if (v[i] !== null && v[i] !== undefined) r[f] = v[i]; });
  const last = v[F.length] as { s?: number } | undefined;
  if (last?.s !== undefined) r.s = last.s;
  return r;
}
