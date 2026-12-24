// The pavement a kerb stop's crew works on, and what stands on the pavements: what
// tools/clearstops.ts moves out of the way and tools/dress/kit.ts keeps clear of.
// A stop's **work area** is the pavement of the side the truck stands on (a face of its block, one a
// truck can stop along) from just behind its ramp's foot to just past the door it uses (the
// side's door; with none, the pavement behind the truck), for every truck that stops there: one
// that carries a cargo the site sends or takes (a tractor only where it can reach), where
// journey.ts kerbStopAfter stands it.
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { doorsOf } from "./doorprobe.ts";
import type { CityPlan } from "../src/cityplan.ts";
import { CITY_HI, CITY_LO, cityDistance } from "../src/citylimits.ts";
import type { Recipe } from "../src/contents.ts";
import { PAVEMENT } from "../src/decor.ts";
import { BLOCK, RING } from "../src/grid.ts";
import { frameApply } from "../src/placed.ts";
import { frontPt } from "../src/shapes.ts";
import type { Building } from "../src/streetbuild.ts";
import { ENTRY, entryOf } from "../src/streetdoors.ts";
import { hitched, THEMED, themeOwned } from "../src/styles.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import { CARGO, truckCarries } from "../src/cargo.ts";
import { kerbStopAfter } from "../src/journey.ts";
import { GATE_LEN, truckLayout } from "../src/truckspec.ts";
import { GATE_OFF } from "../src/chores.ts";
import type { TruckModel } from "../src/truckspec.ts";

const MODELS: TruckModel[] = ["box16", "box26", "reefer", "flatbed", "tractor"];
// A work area runs from this far (m) behind the foot of the truck's walk ramp or the end of its lift
// gate (where the crew comes up onto the pavement) to this far past the door (on its far side: a team lift backs
// round into it from there, chores.ts curveIn), and with no door from this far behind the truck's
// back (where the loads are set down, chores.ts pavementFetch).
const BEHIND = 1.5, PAST_DOOR = 2.5, NO_DOOR = 4;

// The kinds of a street's listed recipes that may be moved: stock trees, lamps and bunting, the towns' own street trees, and what
// they set on a pavement that a hand could carry (a barrel, pots, a cafe table, a drinks machine, a telephone box).
const MOVABLE = ["tree", "lamp", "bunting", "golCypress", "golFruit", "elmTree", "wilTree", "pugFir", "bvPalm", "pviPalm", "rrkTree", "sagPlant", "smnTree", "golBarrel", "sclPots", "sclCafe", "pleVend", "pleBooth"];

// (`by`: the recipe that drew it, when one is named: decor.ts PAVEMENT.tag.)
export interface PavedItem { x: number; z: number; r: number; kind: number; by?: unknown }
export interface WorkArea { face: number; lo: number; hi: number }

// What stands on city `plan`'s pavements, by what drew it, and where nothing may go (world): the
// chunks are built and what they record is gathered. `groups` holds what may be moved, by its key: a
// listed recipe, or a piece of the file's furniture as JSON. `streetOf` gives each street's listed
// recipe its street and its place in the list.
export function pavementOf(plan: CityPlan) {
  const G = plan.graph;
  const mats = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
  for (const B of G.blocks) if (B.inCity) doorsOf(plan, B.kx, B.kz);
  // (Each street's listed trees and lamps, by recipe: the street and its place in the list.)
  const streetOf = new Map<Recipe, [number, number]>();
  for (const [id, rows] of plan.contents?.streets ?? []) rows.forEach((r, i) => streetOf.set(r, [id, i]));
  const build = makeCityChunkBuilder(mats, plan), groups = new Map<unknown, PavedItem[]>(), fixed: PavedItem[] = [], keep: PavedItem[] = [];
  for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
    if (cityDistance(cx, cz) > 0) continue;
    const out: number[] = [], src: unknown[] = [], kp: number[] = [];
    PAVEMENT.out = out; PAVEMENT.src = src; PAVEMENT.keep = kp;
    try { const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next(); } finally { PAVEMENT.out = PAVEMENT.src = PAVEMENT.keep = null; }
    for (let i = 0; i < out.length; i += 4) {
      const o = { x: out[i] + cx * BLOCK, z: out[i + 1] + cz * BLOCK, r: out[i + 2], kind: out[i + 3] }, tag = src[i / 4];
      // Furniture from the file is movable, and so is a tree, lamp or bunting from a street's listed
      // contents. A bunting's two poles, one on each pavement, are one group and move along the street together.
      const movable = tag && typeof tag === "object" && ("street" in tag || MOVABLE.includes((tag as Recipe).k) && streetOf.has(tag as Recipe));
      if (movable) { const key = "street" in (tag as object) ? JSON.stringify(tag) : tag; const g = groups.get(key) ?? []; if (!g.some((q) => q.x === o.x && q.z === o.z)) g.push(o); groups.set(key, g); }
      else fixed.push({ ...o, by: tag });
    }
    for (let i = 0; i < kp.length; i += 3) keep.push({ x: kp[i] + cx * BLOCK, z: kp[i + 1] + cz * BLOCK, r: kp[i + 2], kind: -1 });
  }
  return { groups, fixed, keep, streetOf };
}

// How far out (m) from a building's own entrance the pavement stays open across its width, how far something may
// reach in over the door's edge, and the radius under which a thing may stand there anyway (a name sign's post).
const DOOR_FREE = 1, GRAZE = 0.1, POST = 0.2;

// Whether an item stands right before the entrance of one of the city's own buildings (streetbuild.ts), whether or not a truck stops
// there. An entrance on a building's side has a yard before it, and no pavement.
export function atDoorOf(plan: CityPlan) {
  const doors: { x: number; z: number; ux: number; uz: number; nx: number; nz: number; half: number }[] = [];
  for (const B of plan.graph.blocks) for (const r of plan.contents?.blocks.get(B.id) ?? []) {
    if (r.k !== "bldg") continue;
    const b = r as unknown as Building, E = entryOf(b), n = E?.n ?? b.n0;
    if (!b.floors || E?.kind === ENTRY.side) continue;
    const at = r.at ?? [B.kx * BLOCK, B.kz * BLOCK, 0], F = { ox: at[0], oz: at[1], rot: at[2] }, pt = (a: number, m: number) => frameApply(F, ...frontPt(b.side, a, m));
    const [x, z] = pt(b.door, n), [ux, uz] = pt(b.door + 1, n), [nx, nz] = pt(b.door, n - 1);
    doors.push({ x, z, ux: ux - x, uz: uz - z, nx: nx - x, nz: nz - z, half: E?.half ?? 0.55 });
  }
  return (o: PavedItem) => o.r >= POST && doors.some((d) => {
    const dx = o.x - d.x, dz = o.z - d.z, out = dx * d.nx + dz * d.nz;
    return out > -POST && out < DOOR_FREE + o.r && Math.abs(dx * d.ux + dz * d.uz) < d.half + o.r - GRAZE;
  });
}

// The city's work areas, whether an item stands in one (inZone), and where a point lies along a face (along).
export function workAreasOf(plan: CityPlan) {
  const G = plan.graph;
  // Whether a truck carrying cargo c stops at facility fac in this city, as journey.ts draws its
  // jobs and freight. A themed city's jobs carry only its own goods (citytheme.ts CityTheme.cargo),
  // and it is brought freight from the goods every city sends (its freight.in). Every other city's
  // jobs carry none of the themes' own goods. Such a city picks their incoming freight up where that
  // is sent from, and delivers the freight they send on (their freight.out) where that is taken
  // (journey.ts freightFor).
  const T = plan.style.theme, ownGoods = T?.cargo ?? null, ownIn = T?.freight.in ?? [];
  const sentOn = new Set(THEMED.flatMap((t) => t.freight.out)), sentIn = new Set(THEMED.flatMap((t) => t.freight.in));
  const stopsFor = (c: (typeof CARGO)[number], fac: string) => {
    const from = c.from.includes(fac as never), to = c.to.includes(fac as never);
    if (ownGoods) return (ownGoods.has(c.id) && (from || to)) || (ownIn.includes(c.id) && to);
    if (!themeOwned(c.id)) return from || to;
    return (sentOn.has(c.id) && to) || (sentIn.has(c.id) && from);
  };
  // The work areas, by face: along each stop's side, from behind its ramp's foot to past its door.
  const zones: WorkArea[] = [], reach = G.tractorReach();
  for (const B of G.blocks) {
    if (!B.inCity || B.water || siteLayout(plan, B.kx, B.kz).kind !== "kerb") continue;
    const doors = doorsOf(plan, B.kx, B.kz), fac = facilityAt(plan, B.kx, B.kz);
    // (The trucks that stop there: those that carry a cargo it sends or takes in this city.)
    const models = MODELS.filter((m) => CARGO.some((c) => stopsFor(c, fac) && truckCarries(m, c.truck)));
    B.sides.forEach((f, side) => {
      if (!G.hasFrontage(f) || !G.drivable(f)) return;
      const door = doors[side];
      let lo = Infinity, hi = -Infinity;
      for (const m of models) {
        if (m === "tractor" && !reach.has(f)) continue;
        const L = truckLayout(m), at = kerbStopAfter(G, f, m, 0, hitched(plan.style)), back = at + L.rear;   // (a Victorian city's carriage stands short by its team: truckspec.ts truckExtents)
        // (Where the crew comes up onto the pavement: past the walk ramp's foot, or the lift gate's end.)
        const foot = Math.min(back, at + L.bedRear - (L.loader === "liftgate" ? GATE_LEN + GATE_OFF : L.rampRun));
        const [a, b] = door ? [Math.min(foot - BEHIND, door.a - PAST_DOOR), Math.max(back + 1, door.a + PAST_DOOR)] : [Math.min(back - NO_DOOR, foot - BEHIND), back + 1];
        lo = Math.min(lo, a); hi = Math.max(hi, b);
      }
      if (lo < hi) zones.push({ face: f, lo: Math.max(G.faceA0(f), lo), hi: Math.min(G.faceA1(f), hi) });
    });
  }
  // Whether a point is on a work area's pavement: along its face within the area, and out from the
  // block's edge no further than the pavement reaches.
  const along = (f: number, x: number, z: number) => {
    let best = Infinity, ba = 0;
    for (let a = G.faceA0(f); a <= G.faceA1(f); a += 0.5) { const P = G.facePt(f, a, 0), d = (P.x - x) ** 2 + (P.z - z) ** 2; if (d < best) { best = d; ba = a; } }
    for (let a = ba - 0.5, k = 0; k < 11; k++, a += 0.1) { const P = G.facePt(f, a, 0), d = (P.x - x) ** 2 + (P.z - z) ** 2; if (d < best) { best = d; ba = a; } }
    return { a: ba, d: Math.sqrt(best) };
  };
  const inZone = (o: PavedItem) => zones.some((Z) => {
    const P = G.facePt(Z.face, (Z.lo + Z.hi) / 2, 0);
    if (Math.hypot(P.x - o.x, P.z - o.z) > (Z.hi - Z.lo) / 2 + 8) return false;
    const { a, d } = along(Z.face, o.x, o.z), kerb = G.streets[Z.face >> 1].kerb;
    const out = G.facePt(Z.face, a, -1), side = (out.x - G.facePt(Z.face, a, 0).x) * (o.x - G.facePt(Z.face, a, 0).x) + (out.z - G.facePt(Z.face, a, 0).z) * (o.z - G.facePt(Z.face, a, 0).z);
    return a >= Z.lo - o.r && a <= Z.hi + o.r && side >= 0 && d <= kerb + o.r;
  });
  return { zones, along, inZone };
}
