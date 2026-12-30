// Test: at a kerb stop the driver's walks on the ground never go through a building. A door can stand back
// from the pavement with the buildings beside it further out, so the driver must go straight out to the
// pavement before turning along it (doorway.ts doorOut). For the kerb stops of every city, with each truck
// that carries by hand, tool or crew and one cargo of each handling, the chores are planned through the
// door the journey picks, and each walk's line behind the pavement's back edge is held against what the block draws.
// By default it takes one block in SAMPLE of each city, which keeps it to about a minute.
// Args (optional): part of a city's id, to check every block of the cities whose ids contain it ("-" for them all).
import * as THREE from "three@0.187.0";
import { CARGO, truckCarries } from "../src/cargo.ts";
import type { Chore } from "../src/chores.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { CityPlan } from "../src/cityplan.ts";
import { readConfig } from "../src/env.ts";
import { facilityAt, siteLayout } from "../src/facilities.ts";
import { BLOCK } from "../src/grid.ts";
import { Journey, stopGoals } from "../src/journey.ts";
import { LANE_KERB, setLaneGap } from "../src/route.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { catalogue } from "../src/world.ts";
import { solidTriangles } from "../tools/doorprobe.ts";

const proc = (globalThis as any).process, only: string | undefined = proc.argv[2];
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const MODELS: TruckModel[] = ["box16", "box26", "reefer"];
const SAMPLE = 16;
const HALF = 0.2, LOW = 0.8, HIGH = 1.8, STEP = 0.15;   // m: the body held against the walls (over a doorstep, under an awning), and how often
const j = new Journey(readConfig({} as any), 0, "autumn", { probes } as any) as any;
const tri = new THREE.Triangle(), box = new THREE.Box3();
let stops = 0, cities = 0;
const errs: string[] = [];
for (const C of catalogue()) {
  if (only && !C.id.includes(only)) continue;
  const plan = new CityPlan(C.key, cityStyleOf(C)), G = plan.graph;
  if (plan.flown) continue;   // (its crew go by the ship's tail)
  setLaneGap(plan.style.laneGap ?? 3, 1.5);   // (as a journey does in the town: journey.ts setLanes)
  cities++; j.plan = plan; j.path = null;
  for (const B of G.blocks) {
    if (!only && B.id % SAMPLE) continue;
    if (!B.inCity || siteLayout(plan, B.kx, B.kz).kind !== "kerb") continue;
    const fac = facilityAt(plan, B.kx, B.kz) as never, tx = Math.floor(B.cx / BLOCK), tz = Math.floor(B.cz / BLOCK);
    let walls: ArrayLike<number> | null = null;
    const bad = new Set<number>();
    for (const m of MODELS) for (const [i, c] of CARGO.entries()) for (const kind of ["pickup", "drop"] as const) {
      const takes = (q: (typeof CARGO)[number]) => truckCarries(m, q.truck) && (kind === "pickup" ? q.from : q.to).includes(fac);
      if (!takes(c) || CARGO.slice(0, i).some((q) => q.handling === c.handling && takes(q))) continue;
      for (const g of stopGoals(plan, probes as any, B.kx, B.kz, "kerb", m).goals) {
        const pose = { ...G.facePt(g.d, g.after, LANE_KERB - G.streets[g.d >> 1].half) }, stop = { kind, site: { bx: B.kx, bz: B.kz, name: "" }, job: 1, cargo: c.id, units: 1, slot: 0 };
        j.st.truck = m; j.st.aboard = []; j.path = { route: {}, endEdge: g.d };
        const door = j.kerbDoorCands(stop, pose)?.[0]?.[1];
        if (!door || bad.has(door.side)) continue;
        stops++;
        const cos = Math.cos(pose.h), sin = Math.sin(pose.h);
        for (const w of j.kerbChores(stop, door, pose, true) as Chore[]) {
          if (w.kind !== "walk" || !w.a || !w.b || w.a[1] !== 0 || w.b[1] !== 0 || bad.has(door.side)) continue;
          const n = Math.max(1, Math.ceil(Math.hypot(w.b[0] - w.a[0], w.b[2] - w.a[2]) / STEP));
          for (let k = 0; k <= n && !bad.has(door.side); k++) {
            const lx = w.a[0] + (w.b[0] - w.a[0]) * k / n, lz = w.a[2] + (w.b[2] - w.a[2]) * k / n, x = pose.x + lx * cos + lz * sin, z = pose.z - lx * sin + lz * cos;
            const [a, back] = G.toFace(B.sides[door.side], x, z);
            if (back < 0.05 || (Math.abs(a - door.a) < door.half && back > door.n - 0.3)) continue;   // (on the pavement, or in the open doorway)
            const P = walls ??= solidTriangles(plan, tx, tz), X = x - tx * BLOCK, Z = z - tz * BLOCK;
            box.min.set(X - HALF, door.base + LOW, Z - HALF); box.max.set(X + HALF, door.base + HIGH, Z + HALF);
            for (let t = 0; t + 8 < P.length; t += 9) {
              if (Math.min(P[t], P[t + 3], P[t + 6]) > box.max.x || Math.max(P[t], P[t + 3], P[t + 6]) < box.min.x || Math.min(P[t + 2], P[t + 5], P[t + 8]) > box.max.z || Math.max(P[t + 2], P[t + 5], P[t + 8]) < box.min.z) continue;
              tri.a.set(P[t], P[t + 1], P[t + 2]); tri.b.set(P[t + 3], P[t + 4], P[t + 5]); tri.c.set(P[t + 6], P[t + 7], P[t + 8]);
              if (!box.intersectsTriangle(tri)) continue;
              bad.add(door.side);
              errs.push(`${C.id} block ${B.kx},${B.kz} (${fac}) side ${door.side}: a ${m}'s ${kind} of ${c.id} walks through a wall at a=${a.toFixed(1)}, ${back.toFixed(2)} m behind the pavement (door at a=${door.a.toFixed(1)}, ${door.n.toFixed(2)} m back)`);
              break;
            }
          }
        }
      }
    }
  }
}
console.log(`kerbwalks: ${stops} kerb stops in ${cities} cities, ${errs.length} doors with a walk through a wall`);
if (!stops) errs.push("no kerb stops");
if (errs.length) { for (const e of errs.slice(0, 40)) console.error(e); proc.exit(1); }
