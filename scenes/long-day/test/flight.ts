// Test: Overpost, the flown town (tools/overpostvisits.ts, src/flight.ts). It plays the fixed visit, and prints
// when each climb, dive and stop comes. The stops are at 0, +14, -14 and +28 m. It fails unless
// all that tools/flownplay.ts checks holds (its 1 to 6), and, of the scene drawn from it:
// 7. Filmed as the scene films it, from the road up to the road down, the camera is never within
//    CAM_CLEAR of a tube, deck or tower, and while the truck flies (and the camera is not in its cab)
//    it is never out of the frame for OUT seconds (OUT_CURB as a stop's shot opens on the name over the door), nor wholly hidden for LOST, and HALF of its length
//    shows but for less than HALF_S at a time. (A close shot may leave out an end of it, and so may a stop's as the ship comes into it.) No shot is up for less
//    than BRIEF, and in town the camera is never FAR m from the truck: the town is built round the truck, so the
//    haze would close in on such a camera. (It is planned at CLIMB_FAR, 65 m, in director.ts.) The town's file gives towers and tubes as plain boxes, which reach past what is drawn, so the
//    camera is in something, or the truck hidden, only where the map of the drawn walls (occlusion.ts) says so too.
// 8. As it is drawn, its antics included (flight.ts ANTICS), the truck's hull keeps DRAWN_CLEAR from tubes,
//    decks, towers and the lanes' vehicles, except where the truck's own place is nearer than that, and it is
//    still from when the crew start work until it leaves.
// 9. From one frame to the next the drawn hull moves no more than MOVED, and that changes by no more than JOLT.
// Args (all optional): the hour the truck arrives at (13), and a seed and a truck (box26), for a visit whose
// stops are drawn from the seed.
import { newJourney } from "../src/simrun.ts";
import { DWELL, SIM_DT } from "../src/sim.ts";
import { truckExtents } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { flownSetup, flownTime, playFlown } from "../tools/flownplay.ts";
import { OV_SEED, inOverpost, overpostVisits } from "../tools/overpostvisits.ts";

import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { tubeHulls, tubeLines } from "../src/city-post/tubeview.ts";
import { Director } from "../src/director.ts";
import { ANTICS, flownOverhead, hangNear } from "../src/flight.ts";
import { BLOCK } from "../src/grid.ts";
import { OCCLUSION } from "../src/occlusion.ts";
import { Truck, TruckKit } from "../src/truck.ts";

const CAM_CLEAR = 0.3, IN_FRAME = 0.7, LOST = 1, OUT = 0.5, OUT_CURB = 1, HALF = 0.5, HALF_S = 1, BRIEF = 0.7, FAR = 70, CUT_M = 2, DRAWN_CLEAR = 0.1, MOVED = 0.5, JOLT = 0.12;
const proc = (globalThis as any).process, LAND = 42;
const seed = proc.argv[3], hour = Number(proc.argv[2] ?? 13), truck0 = (proc.argv[4] ?? "box26") as TruckModel;
const setup = () => flownSetup(overpostVisits({ hour, truck: truck0, jobs: seed === undefined ? undefined : Number(seed) }));
const mmss = flownTime, play = playFlown(setup(), (l) => console.log(l));
// Failures by what a viewer would see. (One that goes on is counted once: until it has been gone for a second.)
const SEEN_AS = { hits: "goes into something, or jumps", camera: "the camera is in something, or sees a wall in place of the ship", out: "the ship is wholly out of the frame", near: "nearer to something than the rule", partly: "under half of the ship's length shows", far: "the camera is so far off that the haze closes in", brief: "a shot too short to take in", other: "other" }, faults: Record<string, number> = {}, last: Record<string, number> = {};
let bad = 0;
const fail = (kind: keyof typeof SEEN_AS, m: string, t = -1) => {
  const on = t >= 0 && t - (last[kind] ?? -9) < 1;
  if (t >= 0) last[kind] = t;
  if (on) return;
  bad++; faults[kind] = (faults[kind] ?? 0) + 1; console.log(`FAIL ${kind}: ${m}`);
};
for (const m of play.bad) fail(/into|jump|inside/.test(m) ? "hits" : / within | from what/.test(m) ? "near" : "other", m);
console.log(`steepest ${play.steepest.toFixed(4)}; nearest to what hangs, climbing or hovering ${play.gap.toFixed(2)} m, vehicle at the lanes' height ${play.car.toFixed(2)} m, deck or tower ${play.deck.toFixed(2)} m; stood on its way ${play.waited.toFixed(1)} s, at most ${play.longest.toFixed(1)} s at ${mmss(play.longestT)}; stops ${play.stops}`);
if (seed === undefined && `${play.stops}` !== "0,14,-14,28") fail("other", `the stops are at ${play.stops}`);
let worstT = 0;
// 7. The camera: the scene's director on its ticks (longday.ts TICK_HZ), the town mapped for three blocks round it.
{
  const TICK = 1 / 30, { journey: c, life: street } = newJourney(setup(), 0), cam = new THREE.PerspectiveCamera(38, 3, 0.5, 1000), director = new Director(cam, OV_SEED);
  const truck = new Truck(new TruckKit(), c.st.truck, null), E = truckExtents(c.st.truck), pose = { x: 0, z: 0, h: 0, k: 0 }, p = new THREE.Vector3(), q = new THREE.Vector3();
  const hull: [number, number, number][] = [];
  for (let i = 0; i <= 6; i++) for (const y of [0.9, 3.6]) for (const z of [-1.2, 1.2]) hull.push([E.rear + (E.front - E.rear) * i / 6, y, z]);
  const inTube = (v: THREE.Vector3, m: number) => hangNear(c.plan.graph, c.plan.flown!.hanging, v.x, v.z).some((H) => { const [s, n] = c.plan.graph.toStreet(H.street, v.x, v.z), y = v.y - LAND; return s > H.a0 - m && s < H.a1 + m && n > H.n0 - m && n < H.n1 + m && y > H.y0 - m && y < H.y1 + m; });
  const inside = (v: THREE.Vector3, m = 0) => inOverpost(v.x, v.y, v.z, m) || inTube(v, m);
  let drawn = Infinity, drawnT = 0, hits = 0; const most: Record<string, [number, number]> = {};
  const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() }, tiles = new Set<string>(); let build: ReturnType<typeof makeCityChunkBuilder> | null = null;
  const eye = new THREE.Vector3(); let full = "", cutAt = -9, ticks = 0, least = 1, leastT = 0, lost = 0, out = 0, half = 0, walled = 0, lostMost = 0, lostT = 0, cuts = 0, shot = "", poor = 0, worstIn = 0;
  const shots = new Map<string, number>(), was: THREE.Vector3[] = []; let model = c.st.truck;
  for (let k = Math.round(150 / TICK); ; k++) {
    const t = k * TICK;
    c.advanceTo(t);
    if (c.st.city < 1) continue;
    if (c.st.mode === "country" && c.countryS > 470) break;
    c.renderPose(pose);
    if (!c.country || c.countryS < 0 || c.st.mode !== "country") {
      build ??= makeCityChunkBuilder(mat, c.plan);
      const tx = Math.floor(pose.x / BLOCK), tz = Math.floor(pose.z / BLOCK);
      for (let cx = tx - 3; cx <= tx + 3; cx++) for (let cz = tz - 3; cz <= tz + 3; cz++) {
        if (tiles.has(`${cx},${cz}`)) continue;
        tiles.add(`${cx},${cz}`);
        const g = build(cx, cz); let r = g.next(); while (!r.done) r = g.next();
        if (r.value) OCCLUSION.add(r.value, cx * BLOCK, cz * BLOCK, [mat.ground], "city", c.plan.ground, BLOCK, flownOverhead(c.plan.graph, cx, cz, BLOCK));
        // (And the tubes, as longday.ts has them.)
        for (const h of tubeHulls(tubeLines(c.plan.flown!.tubes!, c.plan.flown!.lanes), cx * BLOCK, cz * BLOCK, BLOCK)) OCCLUSION.add(h, 0, 0, [], "tube", null, 0, "all");
      }
    }
    truck.follow(pose.x, pose.z, pose.h, pose.k, 0);
    const r = c.country, L = r ? { y: r.truckY(c.countryS), grade: r.truckGrade(c.countryS) } : c.truckLift(), H = c.flight();
    truck.standOn(L.y, L.grade, null); truck.hull = H; truck.update(TICK, t); truck.root.updateMatrixWorld(true);
    // (A truck swap changes one truck for the other: neither moves.)
    if (r || c.st.truck !== model) { was.length = 0; model = c.st.truck; }
    else {
      const b = was.at(-1), a = was.at(-2), now = new THREE.Vector3(3, 1.5, 0).applyMatrix4(truck.body.matrixWorld);
      if (b && now.distanceTo(b) > MOVED) fail("hits", `${mmss(t)} the drawn hull moves ${now.distanceTo(b).toFixed(2)} m in a frame`, t);
      if (a && b && now.clone().sub(b).sub(b).add(a).length() > JOLT) fail("hits", `${mmss(t)} the drawn hull's move changes by ${now.clone().sub(b).sub(b).add(a).length().toFixed(2)} m in a frame`, t);
      was.push(now); if (was.length > 2) was.shift();
    }
    if (!r && k % 3 === 0) {
      const M = c.st.mode, tl = c.tail, lim = tl ? (tl.hover ? ANTICS.floatTube : ANTICS.floatRamp) : 1, hung = Math.abs(H.heave) <= lim * (ANTICS.bob + ANTICS.sag) && Math.abs(H.bank) <= 1.6 * lim * ANTICS.sway && Math.abs(H.pitch) <= 2 * lim * ANTICS.nod && Math.abs(H.yaw) <= lim * ANTICS.turn && Math.abs(H.stretch) <= lim * ANTICS.squash;   // (only its hover)
      if (M === "reverse" || (M === "dwell" && c.st.modeTime >= DWELL.park + SIM_DT)) { if (!hung) fail("other", `${mmss(t)} the hull does more than hover at a stop`, t); }
      else {
        const gap = (o: THREE.Object3D) => {
          let g = 3;
          for (const [x, y, z] of hull) {
            p.set(x, y, z).applyMatrix4(o.matrixWorld);
            while (g > 0 && inside(p, g)) g -= 0.05;
            const up = p.y - LAND;
            if (up > -0.2 && up < 3.2) for (const o of street.traffic.obstacles) g = Math.min(g, Math.hypot(o.x - p.x, o.z - p.z) - o.r);
          }
          return g;
        };
        const g = gap(truck.body);
        if (g < drawn) { drawn = g; drawnT = t; }
        if (g < DRAWN_CLEAR && gap(truck.root) > g + 0.02) { hits++; fail(g <= 0 ? "hits" : "near", `${mmss(t)} the drawn hull is ${g.toFixed(2)} m from something (its own place ${gap(truck.root).toFixed(2)} m): bank ${H.bank.toFixed(2)} pitch ${H.pitch.toFixed(2)} heave ${H.heave.toFixed(2)}`, t); }
      }
      for (const [n, v] of Object.entries({ bank: H.bank, pitch: H.pitch, heave: H.heave, stretch: H.stretch })) if (Math.abs(v) > Math.abs(most[n]?.[0] ?? 0)) most[n] = [v, t];
    }
    director.update({ journey: c, truck, other: null, dt: TICK, gag: null, driver: null });
    if (H.over < 1) continue;
    ticks++;
    const name = director.beat === "drive" || director.beat === "country" || director.beat === "depart" ? director.variant : director.beat;
    if (name !== shot) { cuts++; shot = name; }
    // (A cut: the picture jumps, by a change of shot or within one.)
    const now2 = `${director.beat}/${director.variant}`;
    if (cam.position.distanceTo(eye) > CUT_M) { if (t - cutAt < BRIEF) fail("brief", `${mmss(cutAt)} the shot ${full} is up for only ${(t - cutAt).toFixed(2)} s, before ${now2}`); cutAt = t; }
    eye.copy(cam.position); full = now2;
    shots.set(name, (shots.get(name) ?? 0) + TICK);
    if (!director.interior && inside(cam.position, CAM_CLEAR) && OCCLUSION.clearance(cam.position, 1) <= CAM_CLEAR) { if (!worstIn++) worstT = t; fail("camera", `${mmss(t)} the camera (${name}) is in a tube, a deck or a tower`, t); }
    const off = cam.position.distanceTo(p.set((E.front + E.rear) / 2, 1.9, 0).applyMatrix4(truck.root.matrixWorld));
    if (c.st.mode !== "country" && off > FAR) fail("far", `${mmss(t)} the camera (${name}) is ${off.toFixed(0)} m from the truck`, t);
    if (c.st.mode === "dwell" || c.st.mode === "reverse" || director.interior) { lost = out = half = walled = 0; continue; }
    let seen = 0, framed = 0; const along = new Set<number>();
    for (const [x, y, z] of hull) {
      p.set(x, y, z).applyMatrix4(truck.root.matrixWorld); q.copy(p).project(cam);
      if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z > 1) continue;
      framed++; along.add(x);
      let hid = false;
      for (let d = 0.5, D = p.distanceTo(cam.position); d < D - 0.3 && !hid; d += 0.5) hid = inside(q.copy(cam.position).lerp(p, d / D));
      hid &&= OCCLUSION.blocked(cam.position, p, [], 0.3) > 0;
      if (!hid) seen++;
    }
    const f = framed / hull.length;
    if (f < least) { least = f; leastT = t; }
    if (f < IN_FRAME) poor++;
    if ((out = framed ? 0 : out + TICK) > (name === "curb" ? OUT_CURB : OUT)) fail("out", `${mmss(t)} no part of the truck is in the frame for ${out.toFixed(1)} s (${name})`, t);
    if ((half = name !== "curb" && along.size < 7 * HALF ? half + TICK : 0) >= HALF_S) fail("partly", `${mmss(t)} ${along.size} sevenths of the truck's length are in the frame, for ${HALF_S} s (${name})`, t);
    lost = seen ? 0 : lost + TICK;
    // (Not in a stop's own shot, held as the truck leaves: it stands in the dock beside its wall.
    // Nor where all of the truck is in plain view beside the wall.)
    walled = name !== "hold" && (f < 1 || seen < framed) && (director as unknown as { walled(...a: unknown[]): boolean }).walled(c, cam.position, p.set(3, 1.8, 0).applyMatrix4(truck.root.matrixWorld), cam.fov) ? walled + TICK : 0;
    if (walled >= LOST) fail("camera", `${mmss(t)} a wall close by fills a third of the frame for ${LOST} s (${name})`, t);
    if (lost >= LOST) fail("camera", `${mmss(t)} the truck is hidden for ${LOST} s (${name})`, t);
    if (lost > lostMost) { lostMost = lost; lostT = t; }
  }
  console.log(`filmed ${(ticks * TICK).toFixed(0)} s, ${cuts} shots (${[...shots].map(([n, s]) => `${n} ${s.toFixed(0)}`).join(", ")}); ${worstIn} ticks in something; least in frame ${(least * 100).toFixed(0)}% at ${mmss(leastT)}, ${(poor * TICK).toFixed(1)} s under ${IN_FRAME * 100}%; longest hidden ${lostMost.toFixed(2)} s at ${mmss(lostT)}`);
  console.log(`drawn hull: nearest ${drawn.toFixed(2)} m at ${mmss(drawnT)}, ${hits} hits; most ${Object.entries(most).map(([n, [v, t]]) => `${n} ${v.toFixed(2)} at ${mmss(t)}`).join(", ")}`);
}
console.log(`COUNT ${Object.keys(SEEN_AS).map((k) => `${k} ${faults[k] ?? 0}`).join(", ")}`);
if (bad) proc.exit(1);
