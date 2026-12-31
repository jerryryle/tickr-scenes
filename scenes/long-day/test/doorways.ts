// Test: nothing stands in the way in to any door the crews use (doorway.ts DoorWay), from the kerb to the door, that
// they, or what they bring, would pass through: no step out of place, post, rail, awning, sign, tree or street furniture.
// The passage is as wide as the way (or as the door, where there is none) and 2.05 m high over what they walk on.
// Nor is a door that a flatbed's forklift uses up any steps.
// And no building's own walls, bays or posts stand across its entrance, whether crews use it or not.
// And every door stands in a wall, so that none is left on its own on a lawn or a pavement: it fails when the wall behind it
// is more than 0.3 m back at any of the probe's three rays across its width (tools/doorprobe.ts doorWalls).
// (A building's moving parts are left out, since a batch holds each in a frame of its own and not where it stands: geom.ts takeMoving.)
// An optional argument, part of a city's id, limits the check to the cities whose ids contain it. A second, "all", takes in the
// doors flush with their wall as well as those with a way in.
import * as THREE from "three@0.187.0";
import { cityBatches, kerbDoors } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { catalogue } from "../src/world.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { doorSill } from "../src/doors.ts";
import { doorWalls, solidTriangles } from "../tools/doorprobe.ts";
import { wayHeight } from "../src/doorway.ts";
import { CARGO } from "../src/cargo.ts";
import { facilityAt } from "../src/facilities.ts";
import { BLOCK } from "../src/grid.ts";
import { seedOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { Batch } from "../src/geom.ts";
import { mulberry32 } from "../src/rng.ts";
import { frontPt } from "../src/shapes.ts";
import type { Building } from "../src/streetbuild.ts";
import { ENTRY, entryOf } from "../src/streetdoors.ts";
import { drawDesign } from "../src/streetbuild.ts";
const proc = (globalThis as any).process;
const [only, all] = [proc.argv[2] as string | undefined, proc.argv[3] === "all"];
const HIGH = 2.05, STEP = 0.1, FROM = 0.18;   // (FROM: past the door's own leaves and frame)
// (Where a flatbed's forklift comes out of the door, which must be on the ground.)
const FORKLIFT = new Set(CARGO.filter((c) => c.truck === "flatbed").flatMap((c) => [...c.from, ...c.to]));
let doors = 0, entrances = 0, walled = 0;
const errs: string[] = [];
const tri = new THREE.Triangle(), box = new THREE.Box3();
// Whether what a building draws covers its own entrance (streetdoors.ts Entry), as rays straight in from the street at nine points of its
// door meet it. (A side door is behind the front's line by design.)
function covered(city: string, block: number, r: Recipe) {
  const b = { shop: 0, done: [], ...r } as unknown as Building, E = entryOf(b); if (!E || E.kind === ENTRY.side) return;
  entrances++;
  const s = new Batch(); drawDesign(b, new Batch(), s, mulberry32(seedOf(r)));
  s.takeMoving(); const P = s.view().pos, N = s.mark() * 3, [ox, oz] = frontPt(b.side, 0, 0), [ax, az] = frontPt(b.side, 1, 0), [nx, nz] = frontPt(b.side, 0, 1);
  const at = (i: number) => { const x = P[i] - ox, z = P[i + 2] - oz; return [x * (ax - ox) + z * (az - oz), P[i + 1], x * (nx - ox) + z * (nz - oz)]; };   // (along the front, up, and in from the pavement)
  for (let i = 0; i < N; i += 9) {
    const [A, B, D] = [at(i), at(i + 3), at(i + 6)], den = (B[1] - D[1]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[1] - D[1]); if (Math.abs(den) < 1e-9) continue;
    for (const u of [-0.8, 0, 0.8]) for (const y of [0.5, 1.2, 1.9]) {
      const p = b.door + u * E.half, q = E.sill + y, k = ((B[1] - D[1]) * (p - D[0]) + (D[0] - B[0]) * (q - D[1])) / den, l = ((D[1] - A[1]) * (p - D[0]) + (A[0] - D[0]) * (q - D[1])) / den, m = 1 - k - l;
      if (Math.min(k, l, m) >= 0 && k * A[2] + l * B[2] + m * D[2] < E.n - 0.16) { errs.push(`${city} block ${block}: a ${b.type} (model ${b.model}) at a=${b.door} side ${b.side} covers its own entrance`); return; }
    }
  }
}
for (const C of catalogue()) {
  if (only && !C.id.includes(only)) continue;
  const plan = new CityPlan(C.key, cityStyleOf(C));
  cityBatches(plan, 0, 0, null);   // (the plan's contents are read when a city's first chunk is drawn)
  for (const [id, rows] of plan.contents?.blocks ?? []) for (const r of rows) if (r.k === "bldg") covered(C.id, id, r);
  for (const B of plan.graph.blocks) {
    if (!B.inCity) continue;
    const every = kerbDoors(plan, B.kx, B.kz), ds = every.filter((d) => d && d.y === undefined && (all || d.look || d.way));
    if (!every.some((d) => d)) continue;
    const tx = Math.floor(B.cx / BLOCK), tz = Math.floor(B.cz / BLOCK), P = solidTriangles(plan, tx, tz);
    doorWalls(every, tx, tz, P).forEach((w, side) => {
      if (w === null) return;
      walled++;
      if (w > 0.3) errs.push(`${C.id} block ${B.kx},${B.kz} (${facilityAt(plan, B.kx, B.kz)}) side ${side}: the door at a=${every[side]!.a.toFixed(2)} has ${w === Infinity ? "no wall" : `its wall ${w.toFixed(2)} m`} behind it`);
    });
    for (const d of ds) if (d) {
      doors++;
      if (d.way?.rise && FORKLIFT.has(facilityAt(plan, B.kx, B.kz))) errs.push(`${C.id} block ${B.kx},${B.kz} (${facilityAt(plan, B.kx, B.kz)}) side ${d.side}: a forklift's door is up steps`);
      const half = Math.min(d.half, d.way?.half ?? Infinity) - 0.03, sill = doorSill(d), pave = sill - (d.way?.rise ?? 0), far = d.kerb - 0.1;
      let worst = "";
      for (let i = 0; i + 8 < P.length && !worst; i += 9) {
        const pts = [tri.a, tri.b, tri.c]; let near = false;
        pts.forEach((v, k) => {
          const x = P[i + 3 * k] + tx * BLOCK - d.x, z = P[i + 3 * k + 2] + tz * BLOCK - d.z;
          v.set(x * -d.nz + z * d.nx, P[i + 3 * k + 1], x * d.nx + z * d.nz);   // (along the wall, up, and out from it)
        });
        const y1 = sill + HIGH;
        near = Math.min(tri.a.x, tri.b.x, tri.c.x) < half && Math.max(tri.a.x, tri.b.x, tri.c.x) > -half && Math.min(tri.a.z, tri.b.z, tri.c.z) < far && Math.max(tri.a.z, tri.b.z, tri.c.z) > FROM
          && Math.max(tri.a.y, tri.b.y, tri.c.y) > pave + (d.way ? 0.06 : 0.14) && Math.min(tri.a.y, tri.b.y, tri.c.y) < y1;
        if (!near) continue;
        for (let o = FROM; o < far; o += STEP) {
          const foot = pave + (d.way ? Math.max(wayHeight(d.way, o - 0.02, false, false), 0) + 0.06 : 0.14);   // (a plain door's own doorstep)
          box.min.set(-half, foot, o); box.max.set(half, foot + HIGH, o + STEP);
          if (box.intersectsTriangle(tri)) { worst = `${o.toFixed(1)} m out from it, ${(Math.min(tri.a.y, tri.b.y, tri.c.y) - pave).toFixed(2)} to ${(Math.max(tri.a.y, tri.b.y, tri.c.y) - pave).toFixed(2)} m up, from ${Math.min(tri.a.x, tri.b.x, tri.c.x).toFixed(2)} to ${Math.max(tri.a.x, tri.b.x, tri.c.x).toFixed(2)} across`; break; }
        }
      }
      if (worst) errs.push(`${C.id} block ${B.kx},${B.kz} (${facilityAt(plan, B.kx, B.kz)}) side ${d.side}: the way to the door at a=${d.a.toFixed(2)}${d.look ? ` (look ${d.look}, ${d.way?.steps ?? 0} steps)` : ""} is blocked ${worst}`);
    }
  }
}
console.log(`doorways: the way in to ${doors} doors, ${entrances} buildings' own entrances and the wall behind ${walled} doors checked, ${errs.length} problems`);
if (errs.length) { for (const e of errs.slice(0, 40)) console.error(e); proc.exit(1); }
