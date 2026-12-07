// Test: a dock door (dockfx.ts DockFx) goes up as the truck backs into the bay and comes down as
// it pulls out without a jump: never shut for a moment while the truck waits in the bay for its
// route out (dockExit), and a tractor-trailer's, timed by its trailer, neither snapping open as
// it docks nor half down the moment it leaves. Steps journeys through a box truck's and a
// tractor's dock stops and checks the open doorway's height from one step to the next, that it
// lies between them half way through a step (as a frame between steps draws it), and that the
// door goes all the way up at every stop; and that the leveller's lip never comes, goes or moves
// to another bay within 40 m of the truck (it hangs ready before the truck arrives and after it
// leaves).
// It steps the cases (CASES), a box truck's dock stop and a tractor's.
import * as THREE from "three@0.187.0";
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import type { VisitSpec } from "../src/visits.ts";
import { StopWatch } from "../tools/run/stops.ts";
import { SIM_DT } from "../src/sim.ts";
import { DockFx } from "../src/dockfx.ts";
// The cases: a visit with its stops written down (visits.ts VisitSpec), each one batch the journey
// once planned, played as the first visit of a journey through its first `n` stops (StopWatch,
// tools/run/stops.ts). `what` names the stops it is here for.
type StopCase = { what: string; n: number; visit: VisitSpec };
const CASES: StopCase[] = [
  { what: "a box truck at a brewery dock for kegs", n: 3, visit: {"city":"coastal-twin-peaks-bay","arriveBy":"r57","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":1,"dressing":605305889,"gags":3049890883,"drive":1,"stops":[{"stops":[{"kind":"pickup","at":"-10,-2","cargo":"kegs","units":8,"job":17},{"kind":"drop","at":"-12,-2","cargo":"kegs","units":4,"job":17},{"kind":"drop","at":"-10,-6","cargo":"kegs","units":4,"job":17}],"counter":17,"noSwap":false,"intercity":false}]} },
  { what: "a swap into a tractor, and its trailer at a distribution center dock twice", n: 3, visit: {"city":"metro-metropolis-heights","arriveBy":"r14","truck":"box26","season":"autumn","weather":"clear","snow":false,"freight":"none","index":0,"clock":0,"jobs":0,"dressing":1163695800,"gags":1330303543,"drive":0,"stops":[{"stops":[{"kind":"swap","at":"1,-3","truck":"tractor","job":18},{"kind":"pickup","at":"-1,-11","cargo":"pallets","units":4,"job":18},{"kind":"drop","at":"-1,-6","cargo":"pallets","units":4,"job":18}],"counter":18,"noSwap":false,"intercity":false}]} },
];
{
  const proc = (globalThis as any).process;
  const errs: string[] = [];
  let problems = 0;
  const fail = (m: string) => { problems++; if (errs.length < 10) errs.push(m); };
  const docked: Record<string, number> = {};
  const MAX_STEP = 1.0;   // metres of doorway per 0.1 s step: backing in at walking pace moves it ~0.3
  for (const [ci, c] of CASES.entries()) {
    const j = new Journey(readConfig({} as SceneEnv), 0, "autumn", { visits: { 0: c.visit } }), watch = new StopWatch(j, c.n);
    const fx = new DockFx(new THREE.Scene()), hole = (fx as any).hole as THREE.Mesh, lip = (fx as any).lip as THREE.Object3D;
    let prev = 0, pmode = j.st.mode, top = 0, plip = false, stops = 0;
    const lipAt = new THREE.Vector3();
    const near = (p: THREE.Vector3) => Math.hypot(j.pose.x - p.x, j.pose.z - p.z) < 40;
    const doorway = () => (hole.visible ? hole.scale.y : 0);
    while (!watch.over) {
      j.step(); watch.see();
      j.frac = -SIM_DT / 2; fx.update(j); const mid = doorway();
      j.frac = 0; fx.update(j);
      const h = doorway(), st = j.st;
      if ((mid < Math.min(prev, h) - 1e-6 || mid > Math.max(prev, h) + 1e-6))
        fail(`case ${ci} t${st.simTime.toFixed(1)} ${st.truck} ${pmode}->${st.mode}: half way through the step the doorway is ${mid.toFixed(3)} m, outside ${prev.toFixed(3)}..${h.toFixed(3)}`);
      if (Math.abs(h - prev) > MAX_STEP)
        fail(`case ${ci} t${st.simTime.toFixed(1)} ${st.truck} ${pmode}->${st.mode}${st.dockExit ? " (in the bay)" : ""}: doorway ${prev.toFixed(2)} -> ${h.toFixed(2)} m`);
      if (st.mode === "dwell" && pmode === "reverse") { docked[st.truck] = (docked[st.truck] ?? 0) + 1; top = 0; stops++; }
      if (st.mode === "dwell") top = Math.max(top, h);
      if (pmode === "dwell" && st.mode !== "dwell" && st.dockExit && top < (st.dockExit.geom.door?.h ?? 0) - 1e-6)
        fail(`case ${ci} t${st.simTime.toFixed(1)} ${st.truck}: the door only went ${top.toFixed(2)} m up of ${st.dockExit.geom.door!.h.toFixed(2)}`);
      const pop = plip && !lip.visible ? (near(lipAt) ? "goes" : "")
        : !plip && lip.visible ? (near(lip.position) ? "comes" : "")
        : plip && lip.visible && lip.position.distanceTo(lipAt) > 1 && (near(lipAt) || near(lip.position)) ? "moves to another bay" : "";
      if (pop) fail(`case ${ci} t${st.simTime.toFixed(1)} ${st.truck} ${pmode}->${st.mode}: the leveller lip ${pop} beside the truck`);
      prev = h; pmode = st.mode; plip = lip.visible;
      if (plip) lipAt.copy(lip.position);
    }
    if (!stops) fail(`case ${ci}: no dock stop`);
  }
  if (!(docked.tractor && Object.keys(docked).some((k) => k !== "tractor"))) fail("didn't reach both a box truck's and a tractor's dock stop");
  console.log(`dock doors: ${Object.entries(docked).map(([k, v]) => `${v} ${k}`).join(", ") || "no"} dock stops, ${problems} problems`);
  if (problems) { for (const e of errs) console.error(e); proc.exit(1); }
}
