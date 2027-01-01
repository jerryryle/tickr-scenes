// Test: nobody and nothing of a spaceship's delivery passes through the ship, its tube, its deck or
// the building it delivers to. Each cargo chores.ts tubeTakes lets into the tube is delivered and
// picked up by the tube on a stage (stage.ts), and a cargo of each handling, and each that goes on the hover jack, by the tail, played
// at FIT_STEP, its hull hovering and sagging as the journey's does (flight.ts hover). The points checked are
// the corners of the geometry drawn, fitPosed as it is drawn, each taken back by its share of the hull's
// motion (Crew.ride) to where the hull hangs still: the tube leans and stretches by the same share. It fails if:
// 1. a point of the crew, their goods or their tools, on the disc or as high as the glass reaches, is
//    nearer than TUBE.spare to the glass;
// 2. such a point is in the hull's sides or floor, under the tail or the deck, or in the building's
//    wall beside or over its doorway;
// 3. the driver's or the worker's feet are not on the hold, the tail, the disc, the stage or the deck;
// 4. the dwell seeked to at a few times in a row differs from the same times played.
// The cargoes are shared out among several processes of this same program.
// Arg (optional): a cargo, to check that one alone and print its worst moments.
import * as THREE from "three@0.187.0";
import { CARGO_BY_ID, CARGO } from "../src/cargo.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { PETAL_HW, TUBE, tubeLen, tubeTakes } from "../src/chores.ts";
import { LOCK, lockRoot } from "../src/crewfly.ts";
import { Crew } from "../src/crew.ts";
import { ANTICS, hover, stillHull } from "../src/flight.ts";
import { CURB_H } from "../src/grid.ts";
import { DWELL } from "../src/sim.ts";
import { makeStage } from "../src/stage.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { shipLayout } from "../src/truckspec.ts";

const proc = (globalThis as any).process, fitArg: string | undefined = proc.argv[2], fitPart = /^(\d+)\/(\d+)$/.exec(fitArg ?? ""), onlyCargo = fitPart ? undefined : fitArg;
const FIT_STEP = 1 / 30, IN_BY = 0.03, ARM_BY = 0.05, TOE = 0.25, FEET_OFF = 0.08;   // (IN_BY: how far into something counts, m; ARM_BY: into the hull's side, as an arm round a load set down against it goes; TOE: into what they walk on, as a toe dips there in every town; FEET_OFF: how far off what they stand on)
const shipModel = "box26" as const, SL = shipLayout(shipModel), shipKit = new TruckKit(), fitCam = new THREE.PerspectiveCamera();
let fitBad = 0;
const fitFail = (m: string) => { if (fitBad++ < 4000) console.log(`FAIL ${m}`); };
const shipCargo = CARGO.filter((c) => { try { void CARGO_MODELS[c.id].build; makeStage({ model: shipModel, cargo: c.id, kind: "drop", ship: "ramp" }); return c.truck === "box26" || c.truck === "box16"; } catch { return false; } });
const byTube = shipCargo.filter((c) => tubeTakes(shipModel, c.id));
const onJack = (c: (typeof CARGO)[number]) => !!makeStage({ model: shipModel, cargo: c.id, kind: "drop", ship: "ramp" }).chores[0].level;
const byRamp = [...new Set([...new Map(shipCargo.map((c) => [c.handling, c])).values(), ...shipCargo.filter(onJack)])];
const byLock = shipCargo.filter((c) => makeStage({ model: shipModel, cargo: c.id, kind: "drop", ship: "dock" }).chores[0].fly);
const fitV = new THREE.Vector3(), toShip = new THREE.Matrix4();
let leastGap = { gap: Infinity, what: "" }, fitPosed = 0, squeezed = 0;

function fitPlay(cargo: string, kind: "pickup" | "drop", ship?: "tube" | "ramp" | "dock") {
  const S = makeStage({ model: shipModel, cargo, kind, ship, units: onlyCargo ? undefined : Math.min(2, CARGO_BY_ID.get(cargo)!.units[1]) });
  const scene = new THREE.Scene(), truck = new Truck(shipKit, shipModel, null), crew = new Crew(scene, new THREE.MeshLambertMaterial()), C = crew as any, j = S.journey, d = S.kerbDoor ?? { x: -99, half: 1, h: 3 };
  scene.add(truck.root);
  const over = ship === "tube" ? j.chores[0].hover! : 0, deck = CURB_H - over, glass = tubeLen(SL, over), way = `${cargo} ${kind} by ${ship}`, phase = [...cargo + kind].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 997;
  const tell = new Set<string>(), once = (k: string, m: string) => { if (!tell.has(k)) { tell.add(k); fitFail(`${way}: ${m}`); } };
  let mine = Infinity, wall = 0, sink = 0, last: { x: number; y: number; z: number; load: THREE.Vector3 | null } | null = null;
  truck.root.position.set(0, 0, 0); truck.root.updateMatrixWorld(true); toShip.copy(truck.root.matrixWorld).invert();
  const skip = new Set<THREE.Object3D>([C.disc, C.collar, C.lever, truck.root]);
  const H = stillHull(), ship$ = { morph: 1, back: false, gear: 1, wings: 0, thrust: 0, petal: 0, iris: 0, tube: 0, disc: 0, stage: 0, tubeLen: glass, laser: 0, kick: 0, aim: 0 }, F = new THREE.Matrix4(), Fi = new THREE.Matrix4();
  const pose = (t: number, dt: number) => {
    S.setTime(t); crew.update(dt, j, truck, null, fitCam);
    if (!ship) return;
    // (Journey.flight, its phase taken from the cargo so the sags fall at different moments of the work.)
    H.over = 10; H.bank = H.pitch = H.yaw = H.heave = H.stretch = 0;
    hover(H, t + phase, 1 + ((over ? ANTICS.floatTube : ship === "dock" ? ANTICS.floatLock : ANTICS.floatRamp) - 1) * THREE.MathUtils.smoothstep(Math.min(t, S.length - t), 0, 3));
    truck.hull = H; truck.ship = Object.assign(ship$, j.tail ?? {}); truck.update(0); crew.ride(truck);
    F.copy(truck.shipMoved!); Fi.copy(F).invert();
  };
  // A point as it would be with the hull still: the share of the motion it has is the share of the way up the tube it is.
  const moved = new THREE.Vector3(), foot = over ? deck : 0;
  const flown = !!j.chores[0]?.level;
  const settle = (p: THREE.Vector3) => {
    if (flown) {   // (the hover jack, and all on it, has one share: Crew.flyWork)
      const k = C.flyShare ?? 0, q = p.clone();
      for (let i = 0; i < 6; i++) q.copy(p).addScaledVector(moved.copy(q).applyMatrix4(F).sub(q), -k);
      return p.copy(q);
    }
    if (ship === "dock") {   // (the collar's end at the bay stands still, and its other end goes with the tail: Crew.ride)
      const root = lockRoot(SL), q = p.clone();
      for (let i = 0; i < 6; i++) q.copy(p).addScaledVector(moved.copy(q).applyMatrix4(F).sub(q), -THREE.MathUtils.clamp((q.x - root) / (SL.bedRear - root), 0, 1));
      return p.copy(q);
    }
    if (!ship || p.y <= foot || (p.x < SL.bedRear && (over ? p.y < SL.floor - 1 && Math.hypot(p.x - TUBE.x, p.z) > TUBE.r + 0.2 : p.x < SL.bedRear - SL.rampRun || Math.abs(p.z) > PETAL_HW))) return p;
    if (p.x > SL.bedRear) return p.applyMatrix4(Fi);
    // (The share goes by where it was, which is found by trying: the hull moves it a tenth of the way up at most.)
    moved.copy(p).applyMatrix4(Fi).sub(p);
    let y = p.y;
    for (let i = 0; i < 4; i++) y = p.y + moved.y * THREE.MathUtils.clamp((y - foot) / (SL.floor - foot), 0, 1);
    return p.addScaledVector(moved, THREE.MathUtils.clamp((y - foot) / (SL.floor - foot), 0, 1));
  };
  const sum = () => [crew.driver.root, C.load?.group].filter((o) => o?.visible).flatMap((o) => { o.updateMatrixWorld(true); return [...o.matrixWorld.elements]; });
  const kept: { t: number; m: number[] }[] = [];
  const n = Math.floor(S.length / FIT_STEP);
  for (let i = 0; i < n; i++) {
    const t = i * FIT_STEP; pose(t, FIT_STEP); fitPosed++;
    if (ship && i % 211 === 100) kept.push({ t, m: sum() });
    const T = j.tail ?? { petal: 0, tube: 0, disc: 0, stage: 0 }, ph = j.dwellPhase(), at = `${t.toFixed(1)} s (${ph.chore?.kind ?? ph.phase}${ph.chore?.item ? " with " + ph.chore.item : ""})`;
    if (t < DWELL.park || t > S.length - DWELL.startup) continue;
    if (C.stage) skip.add(C.stage.mesh);
    const low = SL.floor - T.tube * glass, ride = ph.chore?.kind === "gateRide";
    const see = (o: THREE.Object3D, who: string) => {
      if (!o.visible || skip.has(o)) return;
      const m = o as THREE.Mesh, P = m.isMesh ? m.geometry.attributes.position : null;
      if (P) {
        const N = (m as any).isInstancedMesh ? (m as any).count : 1, idx = m.geometry.index, R = m.geometry.drawRange, W = new THREE.Matrix4();
        for (let q = 0; q < N; q++) {
          W.copy(m.matrixWorld); if ((m as any).isInstancedMesh) { const I = new THREE.Matrix4(); (m as any).getMatrixAt(q, I); W.multiply(I); }
          W.premultiply(toShip);
          const from = R.start, to = Math.min(idx ? idx.count : P.count, R.start + R.count);
          for (let k = from; k < to; k++) { fitV.fromBufferAttribute(P as any, idx ? idx.getX(k) : k).applyMatrix4(W); settle(fitV); point(who); }
        }
      }
      for (const c of o.children) see(c, who);
    };
    const point = (who: string) => {
      const { x, y, z } = fitV, r = Math.hypot(x - TUBE.x, z);
      if (who === "the load" && z > S.wallZ + IN_BY && z < S.wallZ + 0.3 && y < deck + 4) wall = Math.max(wall, Math.abs(x - d.x) - d.half, y - deck - d.h);
      if (y < SL.floor && who === "the driver" && x > SL.bedRear + 0.3 && x < SL.bedFront && Math.abs(z) < SL.hw && y > SL.floor - 0.4) sink = Math.max(sink, SL.floor - y);
      if (!ship) return;
      if (ship === "dock") {
        // (In the collar, inside its hoops and over its rollers; and nothing in the tail's way as it shuts. A drum's rim as it
        // turns and a fan's feet go up to 9 cm below the rollers' tops. Nobody sees that: the rails either side stand to
        // 1 cm below those tops and hide it, and every other load keeps within 4.5 cm.)
        if (x < SL.bedRear && x > lockRoot(SL) - LOCK.frame + 0.05) {
          if (Math.abs(z) > 1.31 || y > SL.floor + 2.55 || y < SL.floor + LOCK.over - 0.1) once("lock" + who, `${who} in the collar's side at ${at}, (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
          if (C.locked < 0.99 || truck.rearDoor < 0.99) once("early" + who, `${who} in the collar before it is out at ${at}`);
        }
        if (who === "the load" && x > C.drv[0] - 0.3 && x < C.drv[0] + 0.3 && z < C.drv[2] + 0.4) once("hit", `the load ${(C.drv[2] + 0.4 - z).toFixed(2)} m into the driver's place at ${at}`);
      } else if (ship === "tube") {
        // (Everything round the tube, as high as its glass is; and on a ride, everything there is near it.)
        if (x < SL.bedRear - 0.15 && r < TUBE.r + 1 && T.tube > 0 && y > low && y < SL.floor - TOE && (ride || r > TUBE.r - 0.5)) {
          const gap = TUBE.r - r;
          if (gap < mine) mine = gap;
          if (gap < leastGap.gap) leastGap = { gap, what: `${way}, ${who}, ${at}` };
          if (gap < TUBE.spare) once("glass" + who, `${who} ${(gap * 100).toFixed(1)} cm from the glass at ${at}, (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
        }
        if (T.petal > 0.45 && y > SL.floor - 0.4 && y < SL.floor - TOE && x < SL.bedRear && r > 1.44 && r < 1.68) once("ring" + who, `${who} in the tail at ${at}`);
      } else if (flown) {
        if (T.petal > 0.3 && x < SL.bedRear && x > SL.bedRear - 2.7 && Math.abs(z) < 1.17 && y < SL.floor - 0.005 && y > SL.floor - 0.3) once("petal" + who, `${who} ${((SL.floor - y) * 100).toFixed(1)} cm in the level tail at ${at}`);
        if (T.petal < 0.45 && x < SL.bedRear) once("shut" + who, `${who} in the shut tail at ${at}, x ${x.toFixed(2)}`);
        if ((x > SL.bedRear && x < SL.bedFront && y < SL.floor - 0.045 && y > SL.floor - 0.4 && Math.abs(z) < SL.hw) || (z > S.kerbZ && y < deck - 0.005 && y > deck - 0.6)) once("under" + who, `${who} under what it hovers over at ${at}, (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
      } else if (x < SL.bedRear && x > SL.bedRear - SL.rampRun && Math.abs(z) < 1.17) {
        const top = SL.floor * (1 - (SL.bedRear - x) / SL.rampRun);
        if (T.petal > 0.999 && y < top - TOE && y > top - 0.25) once("petal" + who, `${who} ${((top - y) * 100).toFixed(1)} cm in the tail at ${at}`);
      }
      if (x > SL.bedRear && x < SL.bedFront && y > SL.floor - 0.1 && y < SL.floor + 2.4 && Math.abs(z) > SL.hw + (who === "the driver" ? ARM_BY : IN_BY) && Math.abs(z) < SL.hw + 0.5) once("side" + who, `${who} ${((Math.abs(z) - SL.hw) * 100).toFixed(1)} cm out through the hull at ${at}, (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
      if (x > SL.bedRear && x < SL.bedFront && Math.abs(z) < SL.hw && y < SL.floor - TOE && ph.chore?.kind !== "toolPut" && ph.chore?.kind !== "toolGet" && y > SL.floor - 0.4) once("floor" + who, `${who} ${((SL.floor - y) * 100).toFixed(1)} cm under the hold's floor at ${at}`);
      const on = z > S.kerbZ;
      if (on && y < deck - TOE && y > deck - 0.6) once("deck" + who, `${who} ${((deck - y) * 100).toFixed(1)} cm under the deck at ${at}, (${x.toFixed(2)}, ${z.toFixed(2)})`);
      if (who !== "the load" && z > S.wallZ + IN_BY && z < S.wallZ + 0.3 && y < deck + 4 && (Math.abs(x - d.x) > d.half + IN_BY || y > deck + d.h + IN_BY)) once("wall" + who, `${who} in the wall ${(Math.abs(x - d.x) - d.half).toFixed(2)} m beside the door, ${(y - deck).toFixed(2)} m up, at ${at}`);
    };
    scene.updateMatrixWorld(true);
    // (Nor does anyone or anything go from place to place in a step.)
    const p = crew.driver.root.position, lg = C.load?.group, now = { x: p.x, y: p.y, z: p.z, load: lg?.visible && crew.driver.root.visible && ph.chore?.kind !== "stow" && ph.chore?.kind !== "fetch" ? lg.position.clone() as THREE.Vector3 : null };
    if (last) {
      const v1 = Math.hypot(now.x - last.x, now.z - last.z) / FIT_STEP, v2 = now.load && last.load ? now.load.distanceTo(last.load) / FIT_STEP : 0;
      if (crew.driver.root.visible && (v1 > 6 || Math.abs(now.y - last.y) > 0.3)) once("jump", `the driver jumps ${Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z).toFixed(2)} m from (${last.x.toFixed(2)}, ${last.y.toFixed(2)}, ${last.z.toFixed(2)}) to (${now.x.toFixed(2)}, ${now.y.toFixed(2)}, ${now.z.toFixed(2)}) at ${at}`);
      if (v2 > 12) once("loadjump", `the load jumps ${(v2 * FIT_STEP).toFixed(2)} m at ${at}`);
    }
    last = now;
    for (const o of scene.children) see(o, o === crew.driver.root ? "the driver" : o === crew.helper.root ? "the worker" : o === C.load?.group || C.crossing.includes(o) ? "the load" : `a prop (${scene.children.indexOf(o)})`);
    if (proc.env.WHERE && crew.helper.root.visible && i % 6 === 0) console.log(at, crew.helper.root.position.toArray().map((q: number) => q.toFixed(2)).join(" "));
    if (ship) for (const [who, ch] of [["the driver", crew.driver], ["the worker", crew.helper]] as const) {
      if (!ch.root.visible) continue;
      let y = Infinity, x = 0, z = 0;
      for (const ft of [(ch as any).ftL, (ch as any).ftR]) { fitV.set(0.045, -0.11, 0).applyMatrix4(ft.matrixWorld).applyMatrix4(toShip); settle(fitV); if (fitV.y < y) ({ x, y, z } = fitV); }
      // (Where they stand, or, over an edge, where the other foot does.)
      const q = settle(fitV.copy(ch.root.position)), qx = q.x;
      const slope = (x: number) => SL.floor * Math.min(1, 1 - (SL.bedRear - x) / SL.rampRun);
      const r = Math.hypot(x - TUBE.x, z), inHold = x > SL.bedRear - 0.02 && x < SL.bedFront && Math.abs(z) < SL.hw && y > SL.floor - 0.5;
      if (flown) { const step = fitV.setFromMatrixPosition(C.hoverJack.matrixWorld).applyMatrix4(toShip).y, far = Math.abs(ch.root.position.y - step); if (far > 0.25) once("step", `the driver ${far.toFixed(2)} m off the jack at ${at}`); continue; }
      const discY = SL.floor + (deck + TUBE.thick - SL.floor) * T.disc;
      const under = inHold ? [SL.floor, ship === "ramp" ? slope(qx) : SL.floor] : ship === "tube" ? (r < TUBE.disc ? [discY] : y > SL.floor - 0.4 && r > 1.3 && x > TUBE.x ? [SL.floor] : [deck]) : x < SL.bedRear && x > SL.bedRear - SL.rampRun - 0.5 && Math.abs(z) < 1.17 ? [Math.max(0, slope(x)), slope(Math.min(qx, x + 0.5))] : z > S.kerbZ ? [deck] : [0];
      const off = Math.min(...under.map((g) => Math.abs(y - g)));
      if (off > (z > S.kerbZ - 0.7 && z < S.kerbZ + 0.5 ? CURB_H + FEET_OFF : FEET_OFF + 0.05)) once("feet" + who, `${who}'s lower foot ${(off * 100).toFixed(1)} cm off what is under it at ${at}, (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
    }
  }
  for (const k of kept.reverse()) { pose(k.t, 0); const m = sum(); if (m.length !== k.m.length || m.some((x, i) => Math.abs(x - k.m[i]) > 1e-6)) once("seek", `seeked to ${k.t.toFixed(1)} s it differs`); }
  truck.root.removeFromParent();
  // (What is too big for a doorway is squeezed through it, and may brush its wall as it does in any town.)
  if (ship && wall > IN_BY) { const any = fitPlay(cargo, kind).wall; if (wall > any + IN_BY) once("wall", `the load ${(wall * 100).toFixed(0)} cm in the wall beside the door, and ${(any * 100).toFixed(0)} cm by a truck`); else squeezed++; }
  return { mine, wall, sink, len: S.length };
}
const fitJobs = [...byTube.map((c) => [c, "tube"] as const), ...byRamp.map((c) => [c, "ramp"] as const), ...byLock.map((c) => [c, "dock"] as const)].flatMap(([c, by]) => (["drop", "pickup"] as const).map((kind) => ({ c, by, kind })));
const sumUp = () => console.log(`${squeezed} deliveries brush the wall beside the door with their goods, none more than by a truck; ${fitPosed} poses; nearest to the glass ${(leastGap.gap * 100).toFixed(1)} cm: ${leastGap.what}`);
if (fitArg) {
  fitJobs.forEach(({ c, by, kind }, i) => {
    if (fitPart ? i % Number(fitPart[2]) !== Number(fitPart[1]) : onlyCargo !== c.id) return;
    const r = fitPlay(c.id, kind, by);
    if (!fitPart || r.mine < 0.2) console.log(`  ${c.id} (${c.handling}) ${kind} by the ${by}: ${by === "tube" ? `${(r.mine * 100).toFixed(1)} cm from the glass, ` : ""}${r.len.toFixed(0)} s`);
  });
  if (fitPart) console.log(`SUM ${JSON.stringify([squeezed, fitPosed, leastGap.gap, leastGap.what])}`); else sumUp();
  if (fitBad) { console.log(`${fitBad} failures`); proc.exitCode = 1; }
} else {
  console.log(`${byLock.length} roll across at an airlock`);
  console.log(`${byRamp.filter(onJack).length} go by the hover jack at a stop by the tail`);
  console.log(`${byTube.length} of ${shipCargo.length} cargoes may go by the tube: ${byTube.map((c) => c.id).join(", ")}`);
  const { execFile } = proc.getBuiltinModule("node:child_process"), parts = Math.max(1, Math.min(8, proc.getBuiltinModule("node:os").availableParallelism() >> 1));
  let failed = false;
  await Promise.all(Array.from({ length: parts }, (_, i) => new Promise<void>((done) => execFile(proc.execPath, [proc.argv[1], `${i}/${parts}`], { maxBuffer: 1 << 26 }, (err: unknown, out: string, why: string) => {
    let told = false;
    for (const line of out.trim().split("\n")) if (line.startsWith("SUM ")) { const [q, n, gap, what] = JSON.parse(line.slice(4)); told = true; squeezed += q; fitPosed += n; if (gap < leastGap.gap) leastGap = { gap, what }; } else if (line) console.log(line);
    if (err || !told) { failed = true; if (!told) console.log(why); }
    done();
  }))));
  sumUp();
  if (failed) proc.exitCode = 1;
}
