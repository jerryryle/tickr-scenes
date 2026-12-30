// A theme's builders: what a themed style (styles.ts ThemeId) draws in a city in place of the
// shared builders' own pieces. Each theme's set is a design, in src_world/designs/themes/<theme>-build.ts,
// which designs.ts themeDesign looks up. The chunk builder (city.ts cityBatches) hands the set for the
// city being built to setCityStyle, and the builders read it as palette.ts CT, beside the city's style (CS).
// A hook a theme leaves out, or a city with no theme, takes the shared builder's own path.
//
// Building is synchronous, so the hooks draw into the batches and the decor state (decor.ts DC)
// of the chunk being built, in the frame being drawn in, as the shared builders do.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { District } from "./cityplan.ts";
import type { CityGraph, CNode, CStreet } from "./citygraph.ts";
import type { PlateSet } from "./signs.ts";
import type { CityPlan } from "./cityplan.ts";
import type { CBlock } from "./citygraph.ts";
import type { Drawer } from "./contents.ts";
import type { FacilityId } from "./facilities.ts";
import type { Rect } from "./shapes.ts";
import type { KerbDoor } from "./doors.ts";
import type { FurniturePiece } from "./decor.ts";
import * as THREE from "three@0.187.0";
import type { CityMaterials } from "./city.ts";

export interface ThemeBuild {
  // The street's colours, laid over palette.ts C while the city is built.
  street: Partial<Record<string, number>>;
  // The ground shader's tags for its roads and pavements (citykit.ts roadTag, walkTag; -1 for none),
  // and whether it paves its lots and lanes its own way in place of the modern city's (modernPave).
  paving?: { road: number; walk: number; own: boolean; plaza?: number };
  // The colours that take the place of the shared builders' own, by the colour each replaces: a bridge's stone, the
  // freeway's concrete, a railing's iron.
  tones?: ReadonlyMap<number, number>;
  // The extra paving its blocks' ground material draws, beside the modern pavings (longday.ts
  // cityGround): the setts and flags, or the candy stripes.
  groundPaving?: "setts" | "candy";
  // Its chunks' materials in place of the shared ones, given the shared lamp material it keeps.
  chunkMaterials?(lamp: THREE.Material): CityMaterials;
  // A tree of kind `kind` at (x, y, z), h tall with crown r (citykit.ts drawTree).
  tree?(s: Batch, x: number, y: number, z: number, h: number, r: number, kind: string, color: number, rnd: Rand): void;
  // How high its largest lamp bulb is, in m: a tile's lamps are left out once that is too small to show (chunkcull.ts).
  lampTall?: number;
  // A streetlight at (px, pz), its lamp out over (hx, hz) (city.ts DRAW.lamp).
  lamp?(s: Batch, px: number, pz: number, hx: number, hz: number): void;
  // A street tree's pit at (x, z), drawn into the ground batch g (city.ts DRAW.pit).
  pit?(g: Batch, x: number, z: number): void;

  // ---- a square's (citystreets.ts buildPlaza) ----
  // Its centrepiece at (cx, y, cz), R the fountain's radius it takes the place of.
  plazaPiece?(s: Batch, cx: number, y: number, cz: number, R: number, rnd: Rand): void;
  // A bench at (bx, bz) facing in, (ux, uz) out from the middle.
  plazaBench?(s: Batch, bx: number, bz: number, ux: number, uz: number, y: number): void;
  // A lamp at (x, z), r from the square's middle (cx, cz).
  plazaLamp?(s: Batch, x: number, z: number, cx: number, cz: number, r: number, y: number): void;

  // ---- a street's (citystreets.ts buildStreet) ----
  // The street's arm over the road from its streetlights (1.6 m when not given).
  lampReach?: number;
  // Whether no car is ever parked in a one-way street's loading lane (it has only its own vehicles).
  noParkedCars?: boolean;
  // Along each kerb, after the road is laid; and a sidewalk's kerb face from p0 to p1 (lo: the low
  // side's).
  streetKerbs?(c: StreetCtx): void;
  kerbFace?(c: StreetCtx, p0: number, p1: number, lo: boolean): void;
  // The street's kerbs, joints and markings drawn by the theme itself, which then paints nothing.
  streetLines?(c: StreetCtx): void;
  // A one-way street's markings, in place of its edge and lane lines (the edge line at `edge` across).
  oneWay?(g: Batch, axis: 0 | 1, a0: number, a1: number, edge: number, M: number): void;
  // A two-way street's centre line (none at all, when the hook is there and draws nothing).
  centreLine?(c: StreetCtx): void;
  // An avenue's median: a shrub at (x, z), the k-th, p along; and a streetlight at (px, pz).
  medianShrub?(s: Batch, x: number, z: number, k: number, p: number): void;
  medianLamp?(s: Batch, px: number, pz: number, axis: 0 | 1): void;
  // The stop lines and crossings at both ends, in place of white lines and zebras.
  crossings?(c: StreetCtx): void;
  // Anything it hangs across the street or sets beside it, busy marking each sidewalk's taken stretches.
  streetDressing?(c: StreetCtx, district: District, busy: number[][][], rnd: Rand): void;
  // A bridge's lamp on its parapet at (x, z), lit towards (hx, hz); a quay's bench p along, ac across,
  // its back to the street (`out`: the way to the water across it).
  parapetLamp?(s: Batch, x: number, z: number, hx: number, hz: number): void;
  quayBench?(s: Batch, axis: 0 | 1, p: number, ac: number, out: number): void;

  // ---- a junction's (signals.ts) ----
  // An all-way stop's sign at (px, pz) facing (ux, uz), its traffic's right (rx, rz): drawn whole, or
  // nothing for a city whose stops are unmarked.
  stopSign?(solid: Batch, px: number, pz: number, ux: number, uz: number, rx: number, rz: number): void;
  // A signal at one of the junction's poles (buildSignals), in place of a mast arm and its heads.
  signal?(c: SignalCtx): void;
  // A signalled junction with no poles: whoever directs its traffic in their place. poseTag tags
  // what shows only in phase p (glow: what glows after dark).
  constable?(lamps: Batch, G: CityGraph, n: CNode, ox: number, oz: number, poseTag: (p: number, glow?: boolean) => void): void;
  // A junction's sidewalk corner, its outline `pts` at kerb height, after it is paved.
  cornerKerb?(pts: [number, number][]): void;

  // ---- a block's (city.ts buildBlockPart; tools/ruleblocks.ts buildLots, buildInfill) ----
  // Whether every block is built by its lots, square or not (the grid's square block is not used).
  lotsEverywhere?: boolean;
  // A block of its own, in place of the shared builders' (its works' block excepted, which keeps the
  // grid block's dock): true when drawn, false for a block it leaves to be laid out as a park.
  block?(g: Batch, s: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, district: District, rnd: Rand): boolean;
  // Whether no block has a cul-de-sac (a close: a turning circle is a suburb's).
  noCloses?: boolean;
  // A park's layout, the recipe drawn over its whole ground (fields: pts).
  park?: string;
  // Whether its shops, offices and houses are built up to the block's corners, a corner building
  // fronting both streets, and the recipe that draws one (fields: side, pts, district, hs).
  cornerLots?: string;
  // The recipe for each lot's building (fields: side, rect, district, hs), and whether it takes
  // parks' pavilions and industry too (else those are the shared builder's).
  lot?: { recipe: string; all: boolean };
  // What it lays out where other cities have a car park, w by d, in the car park's frame.
  carPark?(w: number, d: number, g: Batch, s: Batch, rnd: Rand): void;
  // A building in a block's middle on b in its frame (rect: b to the centimetre), hs the downtown's
  // height there: true when drawn (false: the shared builder's).
  backBuilding?(district: District, b: Rect, rect: number[], hs: number, g: Batch, s: Batch, rnd: Rand): boolean;
  // The recipe for an industrial yard too small for a shed (fields: w, d), in place of containers.
  yard?: string;
  // Its own drawers for shared recipe kinds (contents.ts drawHere), in place of the shared ones.
  draws?: Partial<Record<string, Drawer>>;
  // A lot building's pavilion or works (city.ts DRAW.lotBuilding), b its footprint, its door placed.
  pavilion?(s: Batch, b: Rect, wall: number, rnd: Rand): void;
  works?(s: Batch, b: Rect, floorH: number, rnd: Rand): void;
  // Whether a garage's door is shut.
  closedGarages?: boolean;

  // ---- its facilities' doors (city.ts, doors.ts) ----
  // Over a facility's front door at (x, z), from y0 to y1: its emblem or hanging sign.
  emblem?(solid: Batch, fac: FacilityId, x: number, z: number, y0: number, y1: number): void;
  // Hangs its own name board there, facing `yaw`, in place of a signwriter's: whether the name is painted on it, and else where its lettering
  // goes, from the door (city.ts).
  nameBoard?: { hang(solid: Batch, fac: FacilityId, x: number, z: number, y0: number, yaw: number): boolean; at: { up: number; out: number; w: number } };
  // A front door drawn its own way (doors.ts entranceDoor): true when drawn, or when it has none.
  kerbDoor?(s: Batch, d: KerbDoor): boolean;

  // ---- its pavements and yards (decor.ts, docksite.ts) ----
  // The painted signs high on blank walls, ads in the sign atlas (decor.ts ghostSign).
  wallAds?: number[];
  // Its own street furniture, a piece for each kind (decor.ts streetFurniture), or "bare" for none,
  // where only the walkers' obstacles are kept.
  furniture?: Record<number, FurniturePiece> | "bare";
  // A manhole cover in the road at (x, z).
  manhole?(g: Batch, x: number, z: number): void;
  // Whether a dock's yard is the street's asphalt colour (else concrete).
  yardAsphalt?: boolean;

  // ---- its outskirts (outskirts.ts) ----
  // A gate over the road in, at (x, z) facing (fx, fz) out, half wide: on every road, or the first.
  gate?: { all: boolean; draw(solid: Batch, plan: CityPlan, x: number, z: number, fx: number, fz: number, half: number): void };
  // A 12 m cell of land at (x, z) in its tile, its middle (wx, wz) in the city.
  outskirtCell?(ground: Batch, x: number, z: number, wx: number, wz: number, seed: number): void;

  // ---- the city at large ----
  // How much of the street a streetlight lights, of an electric lamp's (city.ts lampPool).
  lampPool?: number;
  // Whether a narrowboat is moored in place of a cruiser (city.ts buildRiver).
  narrowboats?: boolean;
  // What lies on the water of a river's block, with its surface at y, in the tile at (ox, oz) (city.ts buildRiver).
  water?(g: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, y: number): void;
  // A boat moored at (x, z) with its water at y, in place of the usual one: a small one, or not (city.ts buildBoats).
  boat?(x: number, y: number, z: number, yaw: number, small: boolean): void;
}

// A signal at a pole (signallamps.ts buildSignals): the pole at (px, pz) faces its traffic (fx, fz),
// the lanes are back across (ax, az), toCentre to the centre line. tag(k) tags lamp k's faces (0
// red, 1 yellow, 2 green; hide: what is drawn only while the lamp is off), tagOf(k) gives the tag's
// values; colors are the lamps'. cross is the cross street's name, for a plate (plates null: none).
export interface SignalCtx {
  solid: Batch; lamps: Batch; px: number; pz: number; fx: number; fz: number; ax: number; az: number; toCentre: number;
  street: CStreet; cross: string; plates: PlateSet | null; colors: number[];
  tag: (k: 0 | 1 | 2, hide?: boolean) => void; tagOf: (k: 0 | 1 | 2) => [number, number, number];
}

// A street in its frame (citystreets.ts buildStreet): `along` from a0 to a1, `across` from 0 to
// STREET, its centre line at cl. box and flat draw in that frame; M and MH are its markings' height
// and thickness. Its forward lanes are fwdLo to fwdHi across, its backward ones backLo to backHi.
// Each side's driveway (loD, hiD), stretch kept clear (loC, hiC) and sign (loS, hiS) are along it.
export interface StreetCtx {
  g: Batch; s: Batch; axis: 0 | 1;
  box: (b: Batch, al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) => void;
  flat: (u0: number, u1: number, v0: number, v1: number, y: number, color: number) => void;
  a0: number; a1: number; len: number; cl: number; M: number; MH: number;
  oneway: boolean; ring: boolean; median: boolean;
  fwdLo: number; fwdHi: number; backLo: number; backHi: number;
  loD: [number, number] | null; hiD: [number, number] | null; loC: [number, number] | null; hiC: [number, number] | null;
  loS: number | null; hiS: number | null;
}
