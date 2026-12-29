// Visits to Overpost for the test renders (tools/run.ts, `overpost`) and its tests (test/flight.ts, test/flown16.ts,
// test/flown26.ts), and where its decks and buildings stand.
import * as THREE from "three@0.187.0";
import { cityBatches } from "../src/city.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import { CARGO_BY_ID } from "../src/cargo.ts";
import { DECK_CORNER, DECK_FROM } from "../src/flight.ts";
import { frontPt } from "../src/shapes.ts";
import { CURB_H } from "../src/grid.ts";
import { recipeOf } from "../src/contents.ts";
import type { TruckModel } from "../src/truckspec.ts";
import type { VisitSpec } from "../src/visits.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { catalogue } from "../src/world.ts";
import { WORLD_ROADS } from "../src/world-roads.ts";

export const OV_ID = "scifi-overpost", OV_SEED = 71;
let ovRead: ReturnType<typeof fileOf> | null = null;
const ovFile = () => (ovRead ??= fileOf(catalogue().find((c) => c.id === OV_ID)!));

// The fixed visit: the truck drives in by road `into`, arriving at `hour`, and leaves by `out`. Its stops are the ones
// nearest the Grand Sorting Hall at 0 (the hall's dock), +14 (by the ramp), -14 (by the ramp) and +28 m (by the tube).
// Or, given a `trial`, it makes that one delivery at the level named, the other end of its job at the hall.
// Given `jobs`, its stops are drawn by the journey from that seed.
export interface OvTrial { by: "tube" | "ramp"; kind: "pickup" | "drop"; level: number; cargo: string; units: number }
export interface OvVisit { hour?: number; trial?: OvTrial; jobs?: number; truck?: TruckModel; into?: string; out?: string }
export function overpostVisits(o: OvVisit = {}): Record<number, VisitSpec> {
  const F = ovFile(), L = F.flown!.levels, hall = F.blocks.findIndex((b) => b.facility === "poSortingHall"), H = F.blocks[hall];
  const { hour = 13, truck = "box26", trial, jobs, into = "r71", out = "r41" } = o;
  const G = new CityPlan(F.key, cityStyleOf(F), F.key, F).graph, by = (sides?: number[]) => new Set((sides ?? G.streets.flatMap((_, k) => [k * 2, k * 2 + 1])).map((d) => G.faceBlock[d])), tubes = by(F.flown!.stops), ramps = by(F.flown!.ramps);
  const near = (level: number, tube = false) => {
    const at = F.blocks.map((b, i) => ({ b, i, d: Math.hypot(b.at[0] - H.at[0], b.at[1] - H.at[1]) })).filter(({ b, i }) => L[i] === level && b.doors?.length && b.district !== "park" && i !== hall && (tube ? tubes : ramps).has(i)).sort((a, b) => a.d - b.d)[0];
    if (!at) throw new Error(`overpost: no block at ${level} m`);
    return at.b;
  };
  const far = (road: string) => { const r = WORLD_ROADS.find((w) => w.id === road); if (!r) throw new Error(`overpost: no road ${road}`); return r.a.city === OV_ID ? r.b.city : r.a.city; };
  // (For this run alone, the goods named come from and go to the blocks named.)
  type Stops = NonNullable<VisitSpec["stops"]>[number]["stops"];
  const stop = (kind: "pickup" | "drop", b: typeof H, cargo: string, units: number, by?: "tube" | "ramp", job?: number) => {
    const c = CARGO_BY_ID.get(cargo); if (!c) throw new Error(`overpost: no cargo "${cargo}"`);
    const list = kind === "pickup" ? c.from : c.to; if (!list.includes(b.facility!)) list.push(b.facility!);
    return { kind, at: b.k.join(","), cargo, units, ...(by ? { by } : {}), ...(job ? { job } : {}) };
  };
  let stops: Stops = [];
  if (trial) {
    const { by, kind, level, cargo, units } = trial, there = near(level, by === "tube");
    stops = kind === "drop" ? [stop("pickup", H, cargo, units), stop("drop", there, cargo, units, by)] : [stop("pickup", there, cargo, units, by), stop("drop", H, cargo, units)];
  } else if (jobs === undefined) stops = [stop("pickup", H, "letterCrates", 2), stop("drop", near(14), "letterCrates", 2, "ramp"), stop("pickup", near(-14), "boxInBox", 2, "ramp", 2), stop("drop", near(28, true), "boxInBox", 2, "tube", 2)];
  const day = { season: "autumn", weather: "clear", hour } as const;
  return {
    0: { city: far(into), truck, ...day, freight: "none", stops: [{ stops: [{ kind: "depart" }] }] },
    1: { city: OV_ID, arriveBy: into, truck, ...day, gags: jobs ?? 1, dressing: 1, freight: "none", ...(jobs === undefined ? { stops: [{ stops: [...stops, { kind: "depart" }] }] } : { jobs }) } as VisitSpec,
    2: { city: far(out), arriveBy: out, truck, weather: "clear", hour },
  };
}

// Whether (x, y, z) is within `m` metres (under 1) of a block's deck, what holds the deck up, or a building's own
// block of walls on it, whatever its design makes of them. (The Sorting Hall is open at its yard and its bays: it is taken as it is drawn, by its walls.)
let ovBoxes: Map<string, { level: number; rects: number[][]; hall: boolean }> | null = null, ovHall: THREE.Triangle[] | null = null;
const ovBox = new THREE.Box3();
function inHall(kx: number, kz: number, x: number, y: number, z: number, m: number): boolean {
  if (!ovHall) {
    const F = ovFile(), plan = new CityPlan(F.key, cityStyleOf(F), F.key, F); ovHall = [];
    for (const [cx, cz] of [[kx, kz], [kx + 1, kz], [kx, kz + 1], [kx + 1, kz + 1]]) {
      const B = cityBatches(plan, cx, cz, null) as any, v = (P: ArrayLike<number>, i: number) => new THREE.Vector3(P[i] + cx * 60, P[i + 1], P[i + 2] + cz * 60);
      for (const part of [B.ground, B.solid]) { const P = part.view().pos; for (let i = 0; i < part.mark() * 3; i += 9) ovHall.push(new THREE.Triangle(v(P, i), v(P, i + 3), v(P, i + 6))); }
    }
  }
  ovBox.min.set(x - m, y - m, z - m); ovBox.max.set(x + m, y + m, z + m);
  return ovHall.some((t) => ovBox.intersectsTriangle(t));
}
export function inOverpost(x: number, y: number, z: number, m = 0): boolean {
  const F = ovFile();
  if (!ovBoxes) {
    ovBoxes = new Map(); const C = JSON.parse(unpackWorld("contents", OV_ID)!) as CityFileContents;
    F.blocks.forEach((b, i) => {
      const rects = (C.blocks[i] ?? []).map(recipeOf).filter((r) => r.k === "bldg").map((r) => {
        const [a0, a1, n0, d, side] = [r.a0, r.a1, r.n0, r.d, r.side] as number[], p = [frontPt(side, a0, n0), frontPt(side, a1, n0 + d)];
        return [Math.min(p[0][0], p[1][0]), Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), Math.max(p[0][1], p[1][1]), (r.floors as number) * 3.6];
      });
      ovBoxes!.set(b.k.join(), { level: F.flown!.levels[i], rects, hall: (C.blocks[i] ?? []).map(recipeOf).some((r) => r.type === "poSortingHall") });
    });
  }
  const kx = Math.floor((x - 9) / 60), kz = Math.floor((z - 9) / 60), B = ovBoxes.get(`${kx},${kz}`);
  if (!B) return false;
  const u = x - kx * 60, v = z - kz * 60, h = y - F.flown!.lanes - B.level, D0 = 9 + DECK_FROM, D1 = 69 - DECK_FROM;
  const within = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, cut = 0) => u > x0 - m && u < x1 + m && v > z0 - m && v < z1 + m && h > y0 - m && h < y1 + m
    && Math.min(u - x0, x1 - u) + Math.min(v - z0, z1 - v) > cut - m * Math.SQRT2;
  return within(D0, D0, D1, D1, -0.62, CURB_H + 0.02, DECK_CORNER) || within(24, 24, 54, 54, -1e3, -0.6) || B.rects.some(([x0, z0, x1, z1, top]) => within(x0, z0, x1, z1, CURB_H, CURB_H + top)) && (!B.hall || inHall(kx, kz, x, y, z, m));
}
