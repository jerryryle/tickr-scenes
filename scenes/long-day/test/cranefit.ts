// Test: the sky crane's stops (src/crewcrane.ts), each of Overpost's flatbed cargoes on a sled, picked up and dropped, with the door
// 9 m back, where it is at every one of its stops in the town. Nothing jumps, and no load touches the driver, the arch's legs, the deck it leaves, the walkway, the
// worker or the wall beside the door.
import { CARGO, TRUCK_SLOTS } from "../src/cargo.ts";
import { CRANE, craneAt } from "../src/crewcrane.ts";
import { planChores } from "../src/chores.ts";
import { HOVER, TUBE_AT } from "../src/flight.ts";
import { truckLayout } from "../src/truckspec.ts";

const CL = truckLayout("flatbed"), CSTEP = 1 / 30, craneBad = new Map<string, string>();
let cranePosed = 0;
for (const c of CARGO.filter((q) => q.handling === "flatbed" && q.from.every((f) => f.startsWith("po")))) for (const kind of ["drop", "pickup"] as const) for (let units = 1; units <= Math.min(c.units[1], Math.floor(TRUCK_SLOTS.flatbed / c.slots)); units++) for (const dx of [-9]) {
  const door = { x: dx, z: 1.9, yaw: -Math.PI / 2, half: 0.8, kerb: 4.2 }, ch = planChores("flatbed", { kind, site: null, job: 1, cargo: c.id, units, slot: 0 }, null, 0, null, null, door, [], null, [], true, 0, null, null, null, { hover: HOVER });
  const P = ch[0].fly!.crane!.plan, [l, h, w] = P.size, what = `${c.id} x${units} ${kind}, door at ${dx}`, once = (k: string, m: string) => { if (!craneBad.has(c.id + k)) craneBad.set(c.id + k, `${what}: ${m}`); };
  const sum = ch.reduce((a, q) => a + q.len, 0);
  if (Math.abs(sum - P.long) > 1e-6 || ch.some((q) => q.len <= 0)) once("len", `chores of ${sum.toFixed(2)} s for ${P.long.toFixed(2)}, the shortest ${Math.min(...ch.map((q) => q.len)).toFixed(2)}`);
  let last: ReturnType<typeof craneAt> | null = null;
  for (let t = 0; t < P.long; t += CSTEP) {
    const N = craneAt(P, t), at = `at ${t.toFixed(2)} s`; cranePosed++;
    const inside = (p: (typeof N.loads)[number], x: number, z: number, r: number) => { const a = (x - p.x) * Math.cos(p.yaw) - (z - p.z) * Math.sin(p.yaw), b = (x - p.x) * Math.sin(p.yaw) + (z - p.z) * Math.cos(p.yaw); return Math.min(l / 2 + r - Math.abs(a), w / 2 + r - Math.abs(b)); };
    for (const p of N.loads) {
      if (N.driver.out && p.y > P.floor - 2 && inside(p, N.driver.x, N.driver.z, 0.27) > 0.02) once("driver", `the load ${inside(p, N.driver.x, N.driver.z, 0.27).toFixed(2)} m into the driver ${at}`);
      if (N.worker && p.y < P.deck + 2 && inside(p, N.worker.x, N.worker.z, 0.27) > 0.02) once("worker", `the load ${inside(p, N.worker.x, N.worker.z, 0.27).toFixed(2)} m into the worker ${at}, ${(p.y - P.deck).toFixed(2)} m up`);
      if (N.arch.up > 0.1 && p.y > P.floor - 0.01) for (const s of [-1, 1]) if (inside(p, N.arch.x, s * 1.33, 0.08) > 0.02) once("arch", `the load in the arch's leg ${at}`);
      if (p.y < P.floor - 0.01 && p.y > P.floor - 1.3 && p.x + Math.max(l, w) / 2 > CL.bedRear - 0.3) once("deck", `the load in the sled ${at}`);
      if (p.y + h > P.floor + CRANE.up - 0.45 && p.y > P.floor) once("tall", `the load's top in the crane's head ${at}`);
      const out = Math.abs(Math.sin(p.yaw)) * l / 2 + Math.abs(Math.cos(p.yaw)) * w / 2, wide = Math.abs(Math.cos(p.yaw)) * l / 2 + Math.abs(Math.sin(p.yaw)) * w / 2;
      if (p.y < P.deck + 4 && p.z + out > 2.42 && Math.abs(p.x - dx) + wide > Math.max(0.82, w / 2 + 0.05)) once("wall", `the load in the wall ${at}, ${(Math.abs(p.x - dx) + wide - 0.8).toFixed(2)} m beside the door`);
      const was = last?.loads.find((q) => q.trip === p.trip), v = was ? Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) / CSTEP : 0;
      if (v > 5) once("fast", `the load goes ${v.toFixed(1)} m/s ${at}`);
      if (was && Math.abs(Math.atan2(Math.sin(p.yaw - was.yaw), Math.cos(p.yaw - was.yaw))) > 0.15) once("spin", `the load turns in a step ${at}`);
    }
    if (Math.abs(N.door - (last?.door ?? 0)) > 0.15) once("door", `the door goes from ${(last?.door ?? 0).toFixed(2)} to ${N.door.toFixed(2)} in a step ${at}`);
    if (N.worker && N.driver.x < CL.bedRear) once("off", "the driver off the sled");
    if (last) {
      const vd = Math.hypot(N.driver.x - last.driver.x, N.driver.z - last.driver.z) / CSTEP, vw = N.worker && last.worker ? Math.hypot(N.worker.x - last.worker.x, N.worker.z - last.worker.z) / CSTEP : 0;
      const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) / CSTEP;
      if (vd > 2.2) once("drun", `the driver goes ${vd.toFixed(1)} m/s ${at}`);
      if (vw > 3) once("wrun", `the worker goes ${vw.toFixed(1)} m/s ${at}`);
      if (turn(N.driver.yaw, last.driver.yaw) > 9) once("dturn", `the driver turns in a step ${at}`);
      if (N.worker && last.worker && turn(N.worker.yaw, last.worker.yaw) > 14) once("wturn", `the worker turns in a step ${at}`);
      if (!!N.worker !== !!last.worker) { const q = (N.worker ?? last.worker)!; if (q.z < 2.4) once("pop", `the worker comes or goes in the open ${at}`); }
    }
    last = N;
  }
  if (last!.door > 0.15) once("shut", `the door is still ${last!.door.toFixed(2)} open at the end`);
}
for (const m of craneBad.values()) console.log("FAIL", m);
console.log(`${cranePosed} moments of the sky crane, ${craneBad.size} failures (the tube's place is ${TUBE_AT} m along)`);
if (craneBad.size) (globalThis as any).process.exit(1);
