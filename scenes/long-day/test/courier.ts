// Test: the bike courier (vignettes.ts courier) gets past the truck. On a straight street of seed 1's
// first city, the test rides a courier at rows of circles standing for a truck in the kerb lane and
// for other vehicles, and steps the vignettes alone. In each case the courier must keep 1 m
// clear of everything, must never move sideways to its wheels, and must get where it is going:
// "parked": the truck stays parked, and the courier goes round it by the inner lane.
// "pulls off": the truck sets off as the courier comes level with it.
// "shut": something parks across the inner lane further on as the courier comes level with the truck,
// and leaves 10 s later.
// "beyond": a car stands 20 m past the junction ahead, and the courier rides through the junction
// without slowing for it.
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { SIM_DT } from "../src/sim.ts";
import { Crowd } from "../src/crowd.ts";
import { LANE_INNER, LANE_KERB } from "../src/route.ts";
import type { Obstacle } from "../src/traffic.ts";
import { kerbDoors, pavementObstacles } from "../src/city.ts";

const streetProbes = { doors: kerbDoors, pavement: pavementObstacles };
const ROW_R = 1.3, COURIER_R = 0.3;
{
  const proc = (globalThis as any).process, errs: string[] = [];
  const j = new Journey(readConfig({ seed: 1 } as any), 0, "autumn"), plan = j.plan, G = plan.graph;
  const ok = (d: number) => { const st = G.streets[d >> 1]; return st.inCity && st.k === 0 && !st.tags.freeway; };
  let d = -1, e = -1;
  for (let k = 0; k < G.streets.length * 2 && d < 0; k++) {
    if (!ok(k) || G.faceLen(k) < 59) continue;
    const n = G.faceAcross(k);
    if (n >= 0 && ok(n) && Math.abs(Math.sin(G.dedgeStartH(n) - G.dedgeEndH(k))) < 0.01) { d = k; e = n; }
  }
  if (d < 0) { console.error("no straight street running on straight over a junction"); proc.exit(1); }
  const at = (f: number, s: number, side: number, r: number, more: Partial<Obstacle>): Obstacle => { const p = G.facePt(f, s, side - G.streets[f >> 1].half); return { x: p.x, z: p.z, r, ...more }; };
  for (const run of ["parked", "pulls off", "shut", "beyond"] as const) {
    const beyond = run === "beyond", V = new Crowd(streetProbes).vig as any, len = G.faceLen(d), tail = G.faceA0(d) + 16, s0 = beyond ? G.faceA1(d) - 1.5 : G.faceA0(d);
    const p0 = G.facePt(d, s0, 2.9 - G.streets[d >> 1].half);
    const v: any = { k: "courier", bx: 0, bz: 0, side: 0, a: 0, n: 0, t: 0, pt: 0, on: true, seed: 1, c: [0, 0, 0, 0, 0], st: [0, p0.x, p0.z, p0.h, 5, d, 2.9, 0, s0, 0], pst: [], rel: 0, cast: true };
    v.pst = v.st.slice(); V.list.push(v);
    let level = NaN, gone = 0, speed = 0, done = NaN, slow = Infinity, least = Infinity, slide = 0, outside = false;
    for (let i = 0; i < 600 && Number.isNaN(done); i++) {
      const t = i * SIM_DT, truck: Obstacle[] = [], cars: Obstacle[] = [];
      if (beyond) cars.push(at(e, 20, 2.9, 0.9, { owner: 1 }));
      else {
        const off = run === "pulls off" && !Number.isNaN(level);
        if (off) { speed = Math.min(8, speed + 1.2 * SIM_DT); gone += speed * SIM_DT; }
        if (tail + gone + 8 < len) for (let a = 0; a <= 8; a += 1.6) truck.push(at(d, tail + gone + a, LANE_KERB, ROW_R, off ? {} : { still: true }));
        if (run === "shut" && t - level < 10) truck.push(at(d, tail + 16, LANE_INNER, ROW_R, { still: true }));
      }
      V.tryT = 0;   // (so no other vignette starts)
      V.step({ plan, simTime: t, prs: [], focus: { x: v.st[1], z: v.st[2] }, truck, cars, peds: [], parked: null, busy: new Set<string>(), hour: 12 });
      const [, x, z, h, sp, f, off, , s] = v.st, dx = x - v.pst[1], dz = z - v.pst[2];
      slide = Math.max(slide, Math.abs(dx * Math.sin(h) + dz * Math.cos(h)));
      for (const o of [...truck, ...cars]) least = Math.min(least, Math.hypot(o.x - x, o.z - z) - o.r - COURIER_R);
      if (f === d && off < 2) outside = true;
      if (Number.isNaN(level) && f === d && s > tail + 2) level = t;
      if (beyond && f === d) slow = Math.min(slow, sp);
      if (f !== d || (!beyond && s > tail + gone + 12 && off > 2.5)) done = t;
      // (The truck's next step after a seek reads the courier out in the lane: life.ts truckStop.)
      if (V.obstacles.length) { const W = new Crowd(streetProbes).vig as any; W.load(JSON.parse(JSON.stringify(V.save()))); if (W.obstacles.length !== V.obstacles.length && !errs.some((m) => m.startsWith("a seek"))) errs.push("a seek loses the courier out in the lane"); }
    }
    console.log(`courier, ${run}: ${Number.isNaN(done) ? "never through" : `through in ${done.toFixed(1)} s`}, least room ${least.toFixed(2)} m, most sideways ${slide.toFixed(3)} m a step${beyond ? `, slowest ${slow.toFixed(1)} m/s` : ""}`);
    if (Number.isNaN(done)) errs.push(`${run}: the courier never got through`);
    if (least < 1) errs.push(`${run}: the courier came within ${least.toFixed(2)} m of something`);
    if (slide > 0.03) errs.push(`${run}: the courier slid ${slide.toFixed(3)} m sideways in a step`);
    if (!beyond && !outside) errs.push(`${run}: the courier never pulled out into the inner lane`);
    if (beyond && slow < 4.5) errs.push(`${run}: the courier slowed to ${slow.toFixed(1)} m/s for a car past the junction`);
  }
  if (errs.length) { for (const m of errs) console.error(m); proc.exit(1); }
}
