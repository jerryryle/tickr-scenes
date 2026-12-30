// What the scene draws from designs, found by name: the street buildings, the hill towns' houses, the cities' dressings,
// the themed cities' builders, landmarks and vehicles, the pieces every city shares, the goods, and what stands by the
// country roads. The designs themselves are in src_world/designs/, outside the scene, and this file is all that the
// scene knows of them.
//
// The scene gets its drawers from the designs asset (rows.ts useRows). A test, a tool or a debug build gets the
// designs as they are written: src_world/designs/all.ts, which such a build loads first, puts them here.
import { PUTTY_BUILD, puttyGoods } from "./city-putty/putty-build.ts";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { CargoBuild } from "./cargomodels.ts";
import type { CityDress } from "./citydress.ts";
import type { Drawer, Recipe } from "./contents.ts";
import type { Rect } from "./shapes.ts";
import type { BuildingDrawer } from "./streetbuild.ts";
import type { ThemeId } from "./styles.ts";
import type { ThemeBuild } from "./themebuild.ts";

export type HillDrawer = (s: Batch, R: Recipe, b: Rect, rnd: Rand) => void;
// A hill town's houses. A recipe's `design % kinds` is the kind of house, and the rest of the number its model.
export interface HillType { draw: HillDrawer; kinds: number }

// A roadside attraction, one on every country road (src_world/designs/attractions.ts).
export interface Attraction { name: string; draw: (s: Batch) => void }

let find: ((name: string) => unknown) | null = null;
export const setDesigns = (f: (name: string) => unknown) => { find = f; };
export const hasDesigns = () => find !== null;
// A city's dressing, by the city's id. Not every city has one.
export const dressDesign = (city: string) => find?.(city) as CityDress | undefined;
const designNamed = (name: string) => { const d = find?.(name); if (!d) throw new Error(`no design is called ${name}`); return d; };
export const buildingDrawer = (type: string) => designNamed(type) as BuildingDrawer;
export const drawHillHouse = (type: string, s: Batch, R: Recipe, b: Rect, rnd: Rand) => (designNamed(type) as HillDrawer)(s, R, b, rnd);
// How a cargo is built, by its id, and the attractions in road order.
export const goodsDesign = (id: string): CargoBuild => puttyGoods(id) ?? (designNamed("goods") as Record<string, CargoBuild>)[id];
export const attractionDesigns = () => designNamed("attractions") as Attraction[];
// What a themed city draws in place of the shared pieces, and the parts of its landmark that stand still.
// (Kneadham's are in the scene, src/city-putty/putty-build.ts, and so are its goods: they place models from the clay asset.)
export const themeDesign = (id: ThemeId) => (id === "putty" ? PUTTY_BUILD : designNamed(`${id}-build`) as ThemeBuild);
export const landmarkDesign = <T>(name: string) => designNamed(name) as T;
// How a themed city's vehicles are built: the rigid parts of each, by its name (whimsyvehicles.ts poses them). `lite`
// asks for the plainer parts of a parked car.
export interface VehicleParts { parts: (lite?: boolean) => Record<string, ((b: Batch) => void)[]> }
// What every city draws by the kind of its recipe (contents.ts DRAW), beyond what the scene's own modules draw.
export const sharedDrawers = () => ["districts", "yards", "artsquarter", "stripgate"].map((n) => designNamed(n) as Record<string, Drawer>);
// What stands by the country roads, each built in its own frame, in the variant `v` gives (roadside.ts).
export type RoadsideDesign = (b: Batch, ...v: number[]) => void;
export const roadsideDesign = (name: string) => (designNamed("roadside") as Record<string, RoadsideDesign>)[name];
