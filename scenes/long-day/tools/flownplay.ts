// Plays a visit to Overpost (tools/overpostvisits.ts) headless, with its street life, from the
// road in to the road out, and checks the truck's flight in it (test/flight.ts, test/flown16.ts,
// test/flown26.ts). It fails unless, of the truck:
// 1. At each stop its height is the block's deck's within 1 mm (HOVER over it at a tube stop), its path
//    ends at that height, and the doors it delivers to stand at the deck's.
// 2. In every step in the town and on its roads, its slope is within the town's grade, and its height
//    does not jump.
// 3. Climbing, diving or hovering, it comes no nearer than PASS_CLEAR to anything that hangs over a street.
//    (Level at a deck's height, it passes under the nearest tube by where the tubes are put.)
// 4. No vehicle in the lanes is within the truck's outline (HULL_HW), in plan, while it is within CLEAR_LANES of their height, nor within the drawn ship's (SHIP_LINE).
// 5. Between its stops, a ship as wide as SHIP_HW each side of its middle keeps DECK_CLEAR from every deck,
//    tower and post. (Not as it comes out of a dock's bay, over the deck.)
// 6. Scrubbed back to the middle of climbs and stops from the end, its state is the state it had there
//    played forward, and so are its height and slope. And from the first stop, scrubbed to from the next town, it makes
//    the same stops again.
import { readConfig } from "../src/env.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { CLEAR_LANES } from "../src/route.ts";
import { HOVER, HULL_HW, SHIP_HW, hangGap } from "../src/flight.ts";
import type { Stop } from "../src/journey.ts";
import { newJourney } from "../src/simrun.ts";
import { flyShip } from "../src/ship.ts";
import type { ShipPose } from "../src/ship.ts";
import { SIM_DT } from "../src/sim.ts";
import { SPECS, TRAILER, truckExtents } from "../src/truckspec.ts";
import type { TruckModel } from "../src/truckspec.ts";
import type { VisitSpec } from "../src/visits.ts";
import { fileOf } from "../src/cityplan.ts";
import { catalogue } from "../src/world.ts";
import { OV_ID, OV_SEED, inOverpost } from "./overpostvisits.ts";

// The drawn ships' outlines for the vehicles beside them, as measured (m): from `nose` ahead of the rear axle on, it is NOSE_HW each side
// of its middle, and with its wings spread it is `wing[2]` each side between `wing[0]` and `wing[1]`,
// WING_Y over its wheels: one that dives has them under a vehicle before its hull is clear of it.
const NOSE_HW = 1.4, WING_Y = [1.5, 3.4], SHIP_LINE: Record<TruckModel, { nose: number; wing: [number, number, number] }> = {
  box16: { nose: 4, wing: [-2, 0, 2.7] }, box26: { nose: 5, wing: [-3, 0, 2.95] }, reefer: { nose: 5, wing: [-3, 0, 2.95] },
  flatbed: { nose: 8, wing: [5, 8, 2.7] }, tractor: { nose: 5, wing: [2, 4, 2.3] },
};
const BARGE_HW = 1.05;   // m: half a ptBarge's width from 1.6 m up, where the wings pass it: its hull is wider, 1.2 m, lower down
const CAB_REAR = -1.4;   // m: the back of a tractor without its trailer, from its rear axle
const TOWED_HW = 1.42;   // m: half the drawn barge's width, a tractor's trailer as a ship
const DECK_CLEAR = 0.2;
// m, in height: a climb is planned HANGING_CLEAR (1 m) from what hangs, at each whole metre of its way. Between those, in a turn and with
// a trailer's length on the curve of a dive, it can come nearer for a moment to what is up to a metre to its side: 0.56 m for two steps in
// the 16 visits looked at (seed 100 at 4:19; seeds 8 and 7, 0.88 and 0.94 m). In pictures all three pass in clear air.
const PASS_CLEAR = 0.5;
export const flownTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

interface Vehicle { x: number; z: number; h: number; kind: { id: string; len: number; width: number } }
// How far apart two boxes lie in plan (each its middle, heading, and half its length and width), or, less than 0, how deep one is in the other.
function boxGap(ax: number, az: number, ah: number, al: number, aw: number, bx: number, bz: number, bh: number, bl: number, bw: number): number {
  let gap = -Infinity;
  for (const h of [ah, bh]) for (const [ux, uz] of [[Math.cos(h), -Math.sin(h)], [Math.sin(h), Math.cos(h)]]) {
    const reach = (hh: number, l: number, w: number) => l * Math.abs(Math.cos(hh) * ux - Math.sin(hh) * uz) + w * Math.abs(Math.sin(hh) * ux + Math.cos(hh) * uz);
    gap = Math.max(gap, Math.abs((bx - ax) * ux + (bz - az) * uz) - reach(ah, al, aw) - reach(bh, bl, bw));
  }
  return gap;
}
export const flownSetup = (visits: Record<number, VisitSpec>, cityMinutes = 30) => ({ cfg: { ...readConfig({ seed: OV_SEED } as any), cityMinutes }, season: "autumn" as const, scenario: { visits },
  probes: { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles } });

export interface FlownPlay { bad: string[]; stops: number[]; tubes: number; legs: { m: number; s: number; climb: number; swoop: boolean }[]; waited: number; longest: number; longestT: number; gap: number; car: number; shipCar: number; shipCarOf: string; deck: number; steepest: number }
// `say`: where each climb, dive and stop is told; `scrubs`: how many of the climbs and stops, from the last, it is scrubbed back to.
export function playFlown(setup: ReturnType<typeof flownSetup>, say: ((line: string) => void) | null, scrubs = Infinity): FlownPlay {
  const { journey: j, life } = newJourney(setup, 0), mmss = flownTime, { lanes: land, grade } = fileOf(catalogue().find((c) => c.id === OV_ID)!).flown!;
  j.keepNeighbours = true;   // (as the preview does, so that a scrub back from the next town starts from a keyframe)
  const out: FlownPlay = { bad: [], stops: [], tubes: 0, legs: [], waited: 0, longest: 0, longestT: 0, gap: Infinity, car: Infinity, shipCar: Infinity, shipCarOf: "", deck: 1, steepest: 0 };
  // (Once each 5 s for each kind, by its first words: one thing wrong is wrong for many steps.)
  const said = new Map<string, number>();
  const fail = (m: string, kind = "") => { if (kind && t - (said.get(kind) ?? -9) < 5) return; if (kind) said.set(kind, t); out.bad.push(m); };
  const height = () => (j.country ? j.country.truckY(j.countryS) : j.pathY(j.st.s)) - land;
  const slope = () => (j.country ? j.country.truckGrade(j.countryS) : j.truckLift().grade);
  const shipAs = {} as ShipPose, seen: { t: number; what: string; state: string; y: number; grade: number }[] = [];
  // (Left out: `events`, the log of what happened, and `prev`, the last town's end, neither of which a seek back in a town writes again.)
  const stateNow = () => { const { events: _e, prev: _p, ...rest } = j.snapshot(); return JSON.stringify(Object.entries(rest).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)), (_k, v) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v)) + life.save(); };   // (its fields sorted: one set for the first time later on comes last; and to a millionth, for a trailer's angle is off by rounding after a seek)
  const keep = (what: string) => seen.push({ t: j.st.simTime, what, state: stateNow(), y: height(), grade: slope() });
  const made: string[] = [], stopIs = (s: Stop) => `${s.kind} ${s.cargo} ${s.units} at ${s.site!.bx},${s.site!.bz} by ${s.by ?? "ramp"}`;
  let mode = "", lastY = NaN, dir = 0, from = 0, fromT = 0, t = 0, midP: unknown = null, midS = 0, legT = 0, wait = 0, legP: unknown = null;
  for (let k = 0; k < 90 * 60 / SIM_DT; k++) {
    j.step(); t = (k + 1) * SIM_DT;
    const st = j.st, y = height(), g = Math.abs(slope()), E = truckExtents(st.truck), P = j.path;
    if (st.city > 1 && !j.country) break;
    if (st.city === 0 && !j.country) continue;
    const m = j.country ? "road" : st.mode;
    if (m === "drive" && P && P !== legP) { legP = P; legT = t; const c = P.route.climb!; out.legs.push({ m: P.length, s: 0, climb: Math.abs(P.yAt(P.length) - c.y0), swoop: !!c.then }); }
    if (m !== mode) {
      if (mode === "drive" && out.legs.length) out.legs[out.legs.length - 1].s = t - legT;
      const s = st.stops[0];
      if (m === "dwell" && s?.site) {
        const deck = j.plan.decks.blockBase(j.plan.blockOf(s.site.bx, s.site.bz)!.id) - land, end = P ? P.yAt(P.length) - land : NaN, over = s.by === "tube" ? HOVER : 0;
        const bases = (P?.route.dock ? [j.plan.decks.face(P.endEdge, 30)] : kerbDoors(j.plan, s.site.bx, s.site.bz).flatMap((d) => (d ? [d.base] : []))).map((b) => b - land);
        if (!bases.length || bases.some((b) => Math.abs(b - deck) > 1e-3)) fail(`${mmss(t)} doors at ${bases} m over a deck at ${deck}`);
        if (Math.abs(y - deck - over) > 1e-3 || Math.abs(end - deck - over) > 1e-3) fail(`${mmss(t)} stopped at ${y} (path end ${end}) at a deck at ${deck}${over ? " by a tube" : ""}`);
        out.stops.push(Math.round(deck)); if (over) out.tubes++;
        made.push(stopIs(s));
        say?.(`${mmss(t)}  ${s.kind} at ${s.site.name} (${s.site.bx},${s.site.bz}) ${j.isDockStop(s) ? "dock" : s.by ?? "ramp"}: truck ${y.toFixed(3)}, deck ${deck.toFixed(3)}, pose ${j.pose.x.toFixed(1)},${j.pose.z.toFixed(1)}`);
      } else say?.(`${mmss(t)}  ${mode || "start"} -> ${m} (city ${st.city}) y ${y.toFixed(1)}`);
      mode = m;
    }
    if (g > grade + 1e-3) fail(`${mmss(t)} a slope of ${g.toFixed(3)}`);
    out.steepest = Math.max(out.steepest, g);
    const d = Number.isNaN(lastY) ? 0 : y - lastY, dd = Math.abs(d) < 1e-6 ? 0 : Math.sign(d);
    if (!j.country && dd !== dir) {
      if (dir !== 0) say?.(`${mmss(fromT)}-${mmss(t)}  ${dir > 0 ? "climb" : "dive"} ${from.toFixed(1)} -> ${y.toFixed(1)}`);
      from = lastY; fromT = t; dir = dd;
    } else if (j.country) dir = 0;
    if (!j.country && Math.abs(d) > grade * Math.max(st.v, 1) * SIM_DT * 1.1 + 1e-3) fail(`${mmss(t)} a jump from ${lastY} to ${y}`);
    lastY = y;
    if (j.country || !j.plan.flown) continue;
    const c = P?.route.climb, flies = st.mode === "drive" && !!P;
    // (Standing on its way: not as it pulls off, or draws up.)
    if (flies && st.v < 0.3 && st.s > P.dockOut + 2 && st.stopS - st.s > 2) { wait += SIM_DT; out.waited += SIM_DT; if (wait > out.longest) { out.longest = wait; out.longestT = t; } } else wait = 0;
    if (c && c.s1 > c.s0 && flies && P !== midP && st.s > (c.s0 + c.s1) / 2) { midP = P; keep(`mid ${c.y1 > c.y0 ? "climb" : "dive"} at ${y.toFixed(1)}`); }
    if (st.mode === "dwell" && midS !== out.stops.length && st.modeTime > 20) { midS = out.stops.length; keep(`mid stop ${midS}`); }
    if (flies && dd !== 0 || st.hover) {
      const gap = hangGap(j.plan.graph, j.plan.flown.hanging, j.pose, y, slope(), E.front, E.rear);
      out.gap = Math.min(out.gap, gap);
      if (gap <= 0) fail(`${mmss(t)} ${(-gap).toFixed(2)} m into what hangs over the street`, "hit");
      else if (gap < PASS_CLEAR) fail(`${mmss(t)} ${gap.toFixed(2)} m from what hangs over the street`, "gap");
    }
    const fx = Math.cos(j.pose.h), fz = -Math.sin(j.pose.h);
    if (Math.abs(y) < CLEAR_LANES) for (const c of (life.traffic as unknown as { cars: Vehicle[] }).cars) {
      if (Math.hypot(c.x - j.pose.x, c.z - j.pose.z) > 30) continue;
      const body = (hw: number, a = E.rear, b = E.front, carHW = c.kind.width / 2) => boxGap(j.pose.x + fx * (a + b) / 2, j.pose.z + fz * (a + b) / 2, j.pose.h, (b - a) / 2, hw, c.x, c.z, c.h, c.kind.len / 2, carHW);
      // (A tractor's trailer is a box of its own, at its angle to the cab: in its outline as wide as the truck, and drawn as the barge.)
      const fw = SPECS[st.truck].fifthWheel, th = j.pose.h + j.hitchYaw, tm = (TRAILER.rear + TRAILER.front) / 2;
      const towed = (hw: number) => fw === undefined ? Infinity : boxGap(j.pose.x + fx * fw + Math.cos(th) * tm, j.pose.z + fz * fw - Math.sin(th) * tm, th, (TRAILER.front - TRAILER.rear) / 2, hw, c.x, c.z, c.h, c.kind.len / 2, c.kind.width / 2);
      const back = fw === undefined ? E.rear : CAB_REAR;
      const q = Math.min(body(HULL_HW, back), towed(HULL_HW)), L = SHIP_LINE[st.truck], ship = Math.min(towed(TOWED_HW), body(SHIP_HW, back, L.nose), body(NOSE_HW, L.nose), flyShip(shipAs, j).wings > 0.5 && y + WING_Y[1] > 0 && y + WING_Y[0] < CLEAR_LANES ? body(L.wing[2], L.wing[0], L.wing[1], c.kind.id === "ptBarge" ? BARGE_HW : undefined) : Infinity);
      if (q < out.car) out.car = q;
      if (ship < out.shipCar) { out.shipCar = ship; out.shipCarOf = `${c.kind.id} at ${mmss(t)} (${st.mode})`; }
      if (ship < 0) fail(`${mmss(t)} a ${c.kind.id} is ${(-ship).toFixed(2)} m inside the ship (${st.mode})`, "ship");
      if (q < 0) fail(`${mmss(t)} a ${c.kind.id} is ${(-q).toFixed(2)} m inside the truck's outline (${st.mode})`, "car");
    }
    if (k % 3 === 0 && flies && st.s > P.dockOut + (P.dockOut ? 12 : 0) && !(j.isDockStop(st.stops[0]) && st.stopS - st.s < 1)) {
      const G = slope(), hits = (r: number) => {
        for (let u = E.rear; u < E.front + 0.7; u += 0.7) for (const w of [-SHIP_HW, SHIP_HW]) for (const h of [0.3, 2, 4]) {
          // (A trailer lies along its own heading behind its hitch.)
          const a = Math.min(u, E.front), k = SPECS[st.truck].fifthWheel, b = k === undefined ? 0 : Math.min(0, a - k), th = j.pose.h + (st.hitchYaw ?? 0), tx = b ? Math.cos(th) : fx, tz = b ? -Math.sin(th) : fz;
          if (inOverpost(j.pose.x + fx * (a - b) + tx * b - tz * w, y + land + h + G * a, j.pose.z + fz * (a - b) + tz * b + tx * w, r)) return true;
        }
        return false;
      };
      while (out.deck > 0 && hits(out.deck)) out.deck -= 0.05;
      const into = hits(0);
      if (into || hits(DECK_CLEAR)) fail(`${mmss(t)} ${into ? "goes into" : `within ${DECK_CLEAR} m of`} a deck or a tower, at ${j.pose.x.toFixed(1)},${j.pose.z.toFixed(1)}, ${y.toFixed(1)} m, ${st.s.toFixed(0)} m of ${P.length.toFixed(0)}`, into ? "into" : "deck");
    }
  }
  // (From here in the next town, back to the first stop and on: the stops drawn after it are the same.)
  const s1 = seen.find((s) => s.what === "mid stop 1"), again = made.slice(0, 1);
  if (s1) {
    j.seekTo(s1.t);
    for (let was = "dwell"; j.st.city === 1 && j.st.mode !== "country"; was = j.st.mode) { j.step(); if (j.st.mode === "dwell" && was !== "dwell" && j.st.stops[0]?.site) again.push(stopIs(j.st.stops[0])); }
    const k = made.findIndex((m, i) => m !== again[i]);
    if (k >= 0) fail(`scrubbed back to the first stop from the next town, stop ${k + 1} is ${again[k]}, and was ${made[k]}`);
    while (j.st.city === 1) j.step();
  }
  for (const s of seen.reverse().slice(0, scrubs)) {
    j.seekTo(s.t);
    const same = stateNow() === s.state, dy = Math.abs(height() - s.y), dg = Math.abs(slope() - s.grade);
    say?.(`scrubbed back to ${mmss(s.t)}, ${s.what}: state ${same ? "the same" : "DIFFERENT"}, height off by ${dy.toExponential(1)}, slope by ${dg.toExponential(1)}`);
    if (!same || dy > 1e-9 || dg > 1e-9) fail(`scrubbed back to ${mmss(s.t)}, ${s.what}`);
  }
  return out;
}
