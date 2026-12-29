// Test: in a flown town nobody stands on nothing. Every ship makes every kind of stop it has in Overpost, and a swap, and at
// every step the lower foot of the driver and of whoever helps them is on the deck, a dock's platform, the ship's floor, its
// tail, or something that carries people (the tube's disc, the hover jack, the landing stage, the lifting pad).
// Arg (optional): only the cases whose name has this in it.
import * as THREE from "three@0.187.0";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import { CARGO_BY_ID } from "../src/cargo.ts";
import { Crew } from "../src/crew.ts";
import { readConfig } from "../src/env.ts";
import { DOCK_PLATFORM } from "../src/facilities.ts";
import { DECK_CORNER, DECK_FROM } from "../src/flight.ts";
import { CURB_H } from "../src/grid.ts";
import { parkedShip } from "../src/ship.ts";
import { SIM_DT } from "../src/sim.ts";
import { newJourney } from "../src/simrun.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { shipLayout, truckLayout } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { catalogue } from "../src/world.ts";

const footOnly = (globalThis as any).process.argv[2] ?? "", footFile: any = fileOf(catalogue().find((c) => c.id === "scifi-overpost")!), DECK_HALF = 30 - DECK_FROM;
const footBlocks: any[] = footFile.blocks;
// (The blocks of these kinds that a ship can stop at in this way, by the sides its file lists for it.)
const footFaces = new CityPlan(footFile.key, cityStyleOf(footFile)).graph.faceBlock, footServed = (by?: string) => new Set<number>((by === "tube" ? footFile.flown.stops : footFile.flown.ramps).map((d: number) => footFaces[d]));
const footOver = footServed("tube"), footDown = footServed("ramp"), footHas = (kinds: readonly string[], by?: string) => footBlocks.filter((b, i) => kinds.includes(b.facility) && b.doors?.length && (by === "tube" ? footOver : footDown).has(i));
const footKey = (b: any) => b.k.join(","), footHall = footBlocks.find((b) => b.facility === "poSortingHall"), footLot = footBlocks.find((b) => b.facility === "poRyderDepot");
type FootCase = { name: string; truck: TruckModel; stops: any[] };
const footCases: FootCase[] = [];
const footTrip = (truck: TruckModel, cargo: string, by: string | undefined, dock?: "pickup" | "drop") => {
  const c = CARGO_BY_ID.get(cargo)!, a = dock === "pickup" ? footHall : footHas(c.from, by)[0], b = dock === "drop" ? footHall : footHas(c.to, by).find((q) => q !== a), units = Math.min(2, c.units[1]);
  if (!a || !b) { console.log("no blocks for", truck, cargo); return; }
  const stop = (kind: string, q: any) => ({ kind, at: footKey(q), cargo, units, job: 1, ...(by && { by }) });
  footCases.push({ name: `${truck} ${by ?? "kerb"}${dock ? ` ${dock} at the dock` : ""} ${cargo}`, truck, stops: [stop("pickup", a), stop("drop", b)] });
};
for (const m of ["box16", "box26"] as const) for (const by of ["ramp", "tube"]) footTrip(m, "boxInBox", by);
footTrip("box26", "frankLasers", "ramp"); footTrip("box26", "letterCrates", "ramp", "pickup"); footTrip("box26", "spareTube", "ramp", "drop"); footTrip("box26", "walkParcel", "ramp", "pickup"); footTrip("box26", "walkParcel", "ramp");
for (const c of (globalThis as any).FOOT_COLD ?? ["moonCheese", "frozenComets"]) if (CARGO_BY_ID.get(c)) for (const by of ["ramp", "tube"]) footTrip("reefer", c, by);
footTrip("flatbed", "noodleReels", "tube"); footTrip("tractor", "flatBillboards", undefined); footTrip("tractor", "flatBillboards", undefined, "drop");
for (const [from, to] of [["box26", "tractor"], ["tractor", "flatbed"], ["flatbed", "reefer"], ["reefer", "box16"], ["box16", "box26"]] as const) footCases.push({ name: `swap ${from} for ${to}`, truck: from, stops: [{ kind: "swap", at: footKey(footLot), truck: to, job: 1 }] });

const footKit = new TruckKit(), footCam = new THREE.PerspectiveCamera(), footRay = new THREE.Raycaster(), V = new THREE.Vector3(), Q = new THREE.Vector3(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
let footAll = 0, footFail = 0;
for (const c of footCases) {
  if (!c.name.includes(footOnly)) continue;
  const spec = { city: "scifi-overpost", truck: c.truck, season: "autumn", weather: "clear", hour: 13, freight: "none", stops: [{ stops: [...c.stops, { kind: "depart" }] }] };
  let bad = 0, seen = 0, first = "", stopped = 0;
  try {
    const { journey: j } = newJourney({ cfg: readConfig({ seed: 71 } as any), season: "autumn" as const, scenario: { visits: { 0: spec } }, probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles } } as any, 0);
    const scene = new THREE.Scene(), crew = new Crew(scene, new THREE.MeshLambertMaterial()), C = crew as any, trucks = new Map<string, Truck>(), pose: any = {}, ship = parkedShip();
    const truckOf = (m: TruckModel, k: string) => { let t = trucks.get(m + k); if (!t) { t = new Truck(footKit, m, null); scene.add(t.root); trucks.set(m + k, t); } return t; };
    for (let k = 0; k < 700 / SIM_DT && j.st.city === 0 && stopped < c.stops.length + 0.5; k++) {
      const was = j.st.mode; j.step(); if (was === "dwell" && j.st.mode === "drive") stopped++;
      if (j.st.mode !== "dwell" && j.st.mode !== "reverse") continue;
      const other = j.st.spare ?? j.st.parked?.model ?? null, T = truckOf(j.st.truck, ""), O = other ? truckOf(other as TruckModel, "o") : null, p = j.renderPose(pose);
      T.follow(p.x, p.z, p.h, p.k, 0); T.trailerYaw = j.trailerYaw() ?? j.renderHitchYaw();
      const lift = j.truckLift(T.wheelbase); T.standOn(lift.y, lift.grade, j.plan.ground);
      T.hull = j.flight(); T.ship = Object.assign(ship, { morph: 1, gear: 1 }, j.shipCrew());
      if (O) { const q: any = {}, y = j.otherPose(q) ?? 0; O.follow(q.x, q.z, q.h, 0, 0); O.standOn(y, 0, null); O.ship = { ...parkedShip(), gear: 1 }; O.update(SIM_DT, 0); }
      crew.update(SIM_DT, j, T, O, footCam); T.update(SIM_DT, 0); crew.ride(T);
      if (k % 3) continue;
      scene.updateMatrixWorld(true);
      const L = T.ship ? shipLayout(T.model) : truckLayout(T.model), back = M4.copy(T.root.matrixWorld).multiply(T.shipMoved ?? new THREE.Matrix4()).invert();
      for (const [who, ch] of [["driver", crew.driver], ["helper", crew.helper]] as const) {
        if (!ch.root.visible || (who === "driver" && (C.inSeat || C.indoors)) || (who === "helper" && C.forklift.visible)) continue;
        seen++;
        V.setY(Infinity); for (const kn of [(ch as any).knL, (ch as any).knR]) { Q.set(0.045, -0.525, 0).applyMatrix4(kn.matrixWorld); if (Q.y < V.y) V.copy(Q); }
        const on: number[] = [], b = footBlocks.find((q) => { const dx = Math.abs(V.x - q.at[0]), dz = Math.abs(V.z - q.at[1]); return Math.max(dx, dz) < DECK_HALF + 0.1 && dx + dz < 2 * DECK_HALF - DECK_CORNER + 0.1; });
        if (b) { const y = j.plan.decks.at(V.x, V.z); on.push(y, y + CURB_H); if (b === footHall) on.push(y + DOCK_PLATFORM); }
        const still = V.clone().applyMatrix4(M5.copy(T.root.matrixWorld).invert()), q = Q.copy(V).applyMatrix4(back), up = V.y - q.y;
        if (q.x > L.bedRear - 0.05 && q.x < L.front && Math.abs(q.z) < L.hw + 0.05) on.push(L.floor + up);
        const petal = T.ship?.petal ?? 0, u = (L.bedRear - q.x) / L.rampRun;
        if (petal > 0.4 && u >= -0.05 && u < 1.1 && Math.abs(q.z) < 1.25) { const k = THREE.MathUtils.clamp(u, 0, 1); on.push(L.floor + up, L.floor * (1 - k) + V.y - (q.y * (1 - k) + still.y * k)); }   // (a ramp's top goes with the hull, and its foot stays where it is)
        if (C.locked && q.x < L.bedRear) on.push(L.floor + up);
        footRay.set(new THREE.Vector3(V.x, V.y + 0.4, V.z), new THREE.Vector3(0, -1, 0));
        const props = [C.stage?.mesh, C.disc, C.hoverJack, C.pad].filter((o) => o?.visible), hit = footRay.intersectObjects(props, true)[0];
        if (hit) on.push(hit.point.y);
        const off = Math.min(9, ...on.map((y) => Math.abs(V.y - y)));
        if (off > 0.32) { bad++; first ||= `the ${who} ${off.toFixed(1)} m off at ${j.st.modeTime.toFixed(1)} s (${j.dwellPhase().chore?.kind ?? j.st.mode}), at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)} from the ship`; }
      }
    }
  } catch (e) { bad++; first ||= String((e as Error).message ?? e).slice(0, 160); }
  footAll += seen; footFail += bad;
  console.log(`${bad ? "FAIL" : "ok  "} ${c.name}: ${bad} of ${seen} poses on nothing${first ? `; first ${first}` : ""}${stopped < c.stops.length ? ` (${stopped} of ${c.stops.length} stops made)` : ""}`);
}
console.log(`${footFail} of ${footAll} poses on nothing`);
if (footFail) (globalThis as any).process.exit(1);
