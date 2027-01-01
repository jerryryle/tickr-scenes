// Street life as part of the journey: traffic, pedestrians, birds and the blimp step with the
// journey's fixed clock (Journey.life), from a random stream seeded by each city, and are saved
// in its keyframes. So any moment looks the same however it was reached, scrubbing included.
// The truck is a road user in it: it books junctions as the cars do, and the journey's driving asks
// street life where to stop (truckStop, reverseBlocked), so the two replay together.
import { AMB_AFTER, AMB_LEAD } from "./city-scifi/ambush-plan.ts";
import { hash2 } from "./rng.ts";
import { SPECS, TRAILER, shipLayout, truckExtents, truckLayout } from "./truckspec.ts";
import { KINGPIN_TO_AXLES } from "./truckspec.ts";
import type { TruckModel } from "./truckspec.ts";
import { CLEAR_LANES, LANE_INNER, LANE_KERB } from "./route.ts";
import type { Path, Pose } from "./route.ts";
import { SHIP_HW, TUBE_AT, TUBE_ROOM } from "./flight.ts";
import { Journey } from "./journey.ts";
import { JAM_HONK } from "./journey.ts";
import type { LifeHook } from "./journey.ts";
import { Traffic, truckObstacles } from "./traffic.ts";
import type { CarPlace, Obstacle } from "./traffic.ts";
import { Crowd } from "./crowd.ts";
import { oddRoom } from "./city-surreal/surreal-stops.ts";
import type { PedKind, PedPlace } from "./crowd.ts";
import type { KerbParked, VigPlace, VK } from "./vignettes.ts";
import { isCarCast, isPersonCast, isTicketCast } from "./visits.ts";
import type { CarCast, CastEntry } from "./visits.ts";
import type { WeatherMix } from "./climate.ts";
import { Blimp } from "./blimp.ts";
import { RAMP_ROOM_R, rampRoomEnd } from "./chores.ts";
import { hitched } from "./styles.ts";

// m/s: a vehicle beside the truck going slower than this, or than the truck, is one it waits for if
// its body would come into it (truckStop): standing, coming to a stop, or one it would close on
// moving over into its lane (one coming to a stop for a light ahead of it doesn't drop back).
const SLOW_BESIDE = 2;
const PARKED_NOSE = 1;   // m: how far past a parked ship's nose traffic keeps out of its lane
const TRUCK_HW = 1.25;   // m: half the width a truck's body is taken to have as it looks for what is in its way (truckStop)
const LAND_AFTER = 12;   // m: how far short of where a truck comes into a flown town's lanes a vehicle going its way goes on ahead of it
const STAND_ROOM = 0.1;   // m: how near the side of a standing vehicle the truck passes (truckStop)
const NOSE_OVER = 0.25;   // m: how far the corner of a trailer's nose may pass over a standing car (trailerGap)
export const TOWN_BEHIND = 450;   // m of country: how far out a town left behind carries on, its traffic, crowds and tubes (StreetLife.step, longday.ts)
const OUT_SHORT = 3;   // m: how far short of the street the truck pulling out of a bay waits for a gap (outWait)
const OUT_NOSE = 2;   // s: how long before the gridlock's honk (journey.ts JAM_HONK) the truck waiting to pull out of a bay noses out (outWait)
const OUT_CRAWL = 0.3;   // m/s: slower than this, pulling out, it stops where it is for a gap rather than braking on (outWait)
// How far ahead the truck looks along the way of a car moving its way, for one easing over into its
// lane in front of it (s; truckStop), and how finely it looks at its way near its nose (m, the first
// FINE_NEAR m) so that where it stops short of something comes on smoothly, not a metre at a time.
const CUT_IN_LOOK = 1.5, FINE_STEP = 0.25, FINE_NEAR = 4;
const MOVE_LOOK = 1;   // s: how far ahead it looks at where those on foot and vehicles about are going (truckStop)
const CAR_BRAKE = 5;   // m/s^2: the hardest a car ahead could brake (how far one pulling away would still go: truckStop)
// m: how near the crowd's focus comes to a cast vignette's block before it is placed: inside the
// vignettes' spawn ring (VIG_SPAWN, 105 m) and their despawn distance (140 m), vignettes.ts.
const CAST_NEAR = 100;
const NO_CARS: Obstacle[] = [];
export type LifeFocus = { at: "point"; x: number; z: number } | { at: "block"; bx: number; bz: number };
export class StreetLife implements LifeHook {
  private obs: Obstacle[] = []; private laneObs: Obstacle[] = [];   // (laneObs: those in the traffic's way)
  private spare: Pose = { x: 0, z: 0, h: 0, k: 0 };
  private setDown = "";   // (the other truck where it was last set down: dropInside)
  // The visit's cast (placeCast): the entries placed so far (bits, by their place in the cast), the
  // dwells begun so far (its stops, counted as Journey.stopTime counts them), and whether the last
  // step was in a dwell.
  private castMask = 0; private dwells = 0; private wasDwell = false;
  private busy = new Set<string>();
  // (The journey's lamp glow for the vignettes, one function kept across steps: no garbage on a step.)
  private glowOf: Journey | null = null;
  private glowAt = (h: number, w: WeatherMix) => this.glowOf!.glowAt(h, w);
  private truckPath = { path: null as unknown as Path, s: 0, v: 0, front: 0, rear: 0, yaw: 0, fw: undefined as number | undefined, from: 0 };
  private truckGate = { node: 0, street: 0 };
  private extents = new Map<string, ReturnType<typeof truckExtents>>();   // (per model and city style: truckExtents makes a new object each call)
  // (In the Victorian city a truck's nose is its team's: truckspec.ts truckExtents.)
  private ext(j: Journey, m: TruckModel) {
    const vic = hitched(j.plan.style), k = vic ? m + "/v" : m;
    let E = this.extents.get(k);
    if (!E) this.extents.set(k, (E = truckExtents(m, vic)));
    return E;
  }
  private landing = { path: null as unknown as Path, s0: 0, s1: 0, at: 0 };
  // Where the truck pulling out of a dock bay is to wait for a gap in the traffic it joins (its rear
  // axle's s), or null: its nose 3 m short of the street (or where it stands, if that is past), as
  // a driver pulls up to the street and looks; with the street clear for 6 s there (where it joins
  // the lane, and where its nose comes out across it), it goes, and after OUT_NOSE s short of the
  // gridlock's honk (journey.ts JAM_HONK) of waiting it noses out and the traffic stops for it:
  // gone, it keeps going (outGo), else, crawling off from standing, the wait would begin again.
  // (From the traffic as it stands: the same played on as when scrubbed to.)
  private outGo = false;
  gapHeld = false;   // (this step: held where it waits for that gap, truckStop; not a gridlock, journey.ts jam)
  // (This step: what truckStop stops the truck for is itself waiting on the truck, a car
  // (traffic.ts waitsOnTruck) or someone on foot (crowd.ts Ped onTruck): a deadlock, journey.ts jam.)
  heldByWaiter = false;
  private outWait(j: Journey): number | null {
    const st = j.st, out = st.mode === "drive" && j.path ? j.path.dockOut : 0;
    if (!(out > 0) || Math.abs(j.overLanes) > CLEAR_LANES) { this.outGo = false; return null; }
    if (this.outGo) return null;
    const E = this.ext(j, st.truck);
    const at = this.outAt(j.path!, st.truck, E.front);
    // (Waited long enough: standing at its wait point, by its own count or the gridlock's (which
    // carries on from a hold just before, journey.ts jam, and would honk first), it noses out, for
    // good. Held standing anywhere else (someone crossing the drive, say), it is still to pull up
    // to its wait point and look: the traffic doesn't give way for a pull-out it isn't making.
    // Never on the gridlock's count moving: rolling up past its wait point after a hold short of
    // it, it would never stop to look.)
    const waiting = st.s >= at - 0.5 && st.v < 0.05, nose = JAM_HONK - OUT_NOSE;
    if (waiting && Math.max(st.redWait, st.jamT ?? 0) >= nose) { this.outGo = true; return null; }
    if ((st.s > at + 0.5 && st.v > 0.3) || st.s + E.front > out) return null;   // (out already, or too close to stop)
    if (at - st.s > 25) return null;                  // (nowhere near yet)
    const q = j.path!.peek(out, this.spare), C = this.outAtFor;
    // (Rolling already, the gap closing as it comes: where it can stop, braking firmly, short of the
    // road all the same if it can. At a crawl, there or where it is: a stop point always just ahead
    // of it would have it creep on at journey.ts HOLD_CREEP for good, out across the lane, never
    // standing long enough to nose out.)
    if (this.traffic.gapAt(q.x, q.z, 6) && this.traffic.gapAt(C.cx, C.cz, 6)) return null;
    return st.v < OUT_CRAWL ? Math.max(at, st.s) : Math.max(at, st.s + (st.v * st.v) / (2 * 4));
  }
  // (Where that is, on bay path P: OUT_SHORT m along the path short of where it joins the kerb lane,
  // and further back as need be to keep its nose's corners OUT_SHORT short of the lane's near
  // edge, sideways. Swinging round into the lane, its nose comes out across it well before the
  // path's last metres: seed 1399257032's at 185 s, its nose 0.5 m off the lane's middle
  // as it waited there, an SUV driving into it side on. Once per path and truck.)
  // (And where its nose, there, comes out into the lane: as far along the lane as its nose is.)
  private outAtFor: { path: Path | null; truck: TruckModel | null; at: number; cx: number; cz: number } = { path: null, truck: null, at: 0, cx: 0, cz: 0 };
  private outAt(P: Path, truck: TruckModel, front: number): number {
    const C = this.outAtFor;
    if (C.path === P && C.truck === truck) return C.at;
    const q = P.peek(P.dockOut, this.spare), qx = q.x, qz = q.z, nx = Math.sin(q.h), nz = Math.cos(q.h);
    const hw = SPECS[truck].cabHW, keep = (LANE_KERB - LANE_INNER) / 2 + OUT_SHORT;
    let at = P.dockOut - front - OUT_SHORT;
    for (; at > 0; at -= 0.25) {   // (its nose's corners, either side, sideways from the lane's middle)
      const p = P.peek(at, this.spare), fx = Math.cos(p.h), fz = -Math.sin(p.h);
      let near = Infinity;
      for (const w of [-hw, hw]) { const x = p.x + fx * front + fz * w, z = p.z + fz * front - fx * w; near = Math.min(near, Math.abs((x - qx) * nx + (z - qz) * nz)); }
      if (near >= keep) break;
    }
    C.path = P; C.truck = truck; C.at = at;   // (below 0, as before: its nose that close to the lane where it stands)
    const p = P.peek(Math.max(0, at), this.spare), dx = Math.cos(q.h), dz = -Math.sin(q.h);
    const a = (p.x + Math.cos(p.h) * front - qx) * dx + (p.z - Math.sin(p.h) * front - qz) * dz;
    C.cx = qx + dx * a; C.cz = qz + dz * a;
    return C.at;
  }
  private sweep = { path: null as Path | null, obs: [] as Obstacle[], at: [] as number[] };   // (a bay path's sweep, and the s of each obstacle's pose)

  // `focus`, which only a test render gives, is where the traffic spawns round in place of the
  // truck: a point, or a block of the city played (by its key), as a camera watching one place
  // needs its streets busy.
  constructor(readonly traffic: Traffic, readonly crowd: Crowd, readonly blimp: Blimp, private readonly focus: LifeFocus | null = null) {}
  private carsClear = (x0: number, z0: number, x1: number, z1: number, secs: number) => this.traffic.crossingClear(x0, z0, x1, z1, secs);

  reset(j: Journey) {
    // (By the visit's dressing seed: a catalogue city's traffic and crowd differ from one visit to
    // another. Its vignettes by its gag seed.)
    const s = j.visit.dressing;
    this.traffic.reset(Math.floor(hash2(s, 1, 0, 0x7a4f) * 2 ** 32));
    this.crowd.reset(Math.floor(hash2(s, 2, 0, 0xc40d) * 2 ** 32), j.visit.gags);
    this.outGo = false;
    this.blimp.reset();
    this.castMask = 0; this.dwells = 0; this.wasDwell = false;
  }

  step(j: Journey) {
    const st = j.st;
    const dwellBegun = st.mode === "dwell" && !this.wasDwell && st.stops[0]?.kind !== "depart", stopK = dwellBegun ? this.dwells++ : -1;
    this.wasDwell = st.mode === "dwell";
    // Out on the road: the town carries on behind the truck until it is well out of sight.
    if (st.mode === "country" && j.countryS > TOWN_BEHIND) { this.traffic.clear(); this.crowd.clear(); this.blimp.reset(); return; }
    // The truck, and the second truck (the spare at a swap, or the old one left parked).
    // (Up on a freeway's exit, what is on the street below passes under it: it is in nobody's way.)
    const p = j.pose, obs = this.obs, high = !j.plan.flown && st.mode === "drive" && !!j.path && j.path.rampAt(st.s) > CLEAR_LANES;
    // (In a flown town, over or under the lanes, it is in the way of those on the decks and not of the traffic.)
    const away = Math.abs(j.overLanes) > CLEAR_LANES;
    obs.length = 0;
    // (At a tube stop it is over the heads of those on the deck, and only its tube is in their way: from as
    // it comes to the stop until it has left it.)
    const tube = !st.hover ? (st.mode === "drive" && j.path?.route.sideOut && st.s < 15 ? j.path.peek(0, this.spare) : null)
      : st.mode === "dwell" ? p : st.mode === "drive" && j.path && st.stopS - st.s < 40 ? j.path.peek(st.stopS, this.spare) : null;
    if (tube) obs.push({ x: tube.x + Math.cos(tube.h) * TUBE_AT, z: tube.z - Math.sin(tube.h) * TUBE_AT, r: TUBE_ROOM, still: true });
    else if (!high) truckObstacles(st.truck, p.x, p.z, p.h, j.hitchYaw, obs, hitched(j.plan.style));
    // (Done at its stop but yet to pull out, it is parked still: one going round it from a turn would otherwise come back over into it.)
    const yet = st.mode === "drive" && st.s < 2 && Math.abs(st.v) < 0.3;
    // (A ship parked at a flown town's lanes is wider than the truck: those passing it go on past its nose before they pull in.)
    if (j.plan.flown && !tube && (st.mode === "dwell" || yet)) { const a = this.ext(j, st.truck).front + PARKED_NOSE; obs.push({ x: p.x + Math.cos(p.h) * a, z: p.z - Math.sin(p.h) * a, r: 1.5 }); }
    const truckN = obs.length;
    if (!tube) for (const o of obs) o.body = true;
    // Reversing into a bay: where it will be all the way in (every 2 m), as if parked there, so
    // traffic waits clear of the whole sweep (the cab swings out across the lanes) rather than
    // pull up alongside it.
    // (And so from its last 30 m pulling past the bay: traffic coming up behind waits back, rather
    // than pass it and be caught in the sweep when it starts back.)
    // (Laid once per bay path, and handed on each step from just behind the truck on.)
    const ahead = st.mode === "reverse" ? null : j.upcomingReverse();
    const R = st.mode === "reverse" && j.path ? j.path : ahead?.path ?? null;
    if (R) {
      const back = ahead ? ahead.backS : st.backS, W = this.sweep;
      if (W.path !== R) {
        W.path = R; W.at.length = 0; W.obs.length = 0;
        for (let s = R.length; s > back - 1; s -= 2) {
          const n0 = W.obs.length, yaw = j.reverseSweepPose(Math.max(s, back), this.spare, R);
          truckObstacles(st.truck, this.spare.x, this.spare.z, this.spare.h, yaw, W.obs, hitched(j.plan.style));
          for (let k = n0; k < W.obs.length; k++) { W.obs[k].still = true; W.obs[k].sweep = true; W.at.push(s); }
        }
      }
      const s1 = ahead ? Infinity : st.s - 2;
      // (In a flown town, not while a vehicle is on its way between it and the bay: that one would stop
      // for the room, and the truck behind it.)
      if (!(ahead && j.plan.flown && this.carOnWay(j))) for (let k = 0; k < W.obs.length; k++) if (W.at[k] <= s1) obs.push(W.obs[k]);
    }
    // Parked at a stop (or just pulled up at one, or waiting for its next job), traffic changes
    // lanes early to pass (not at a red light).
    const parked = st.mode === "drive" && Math.abs(st.v) < 0.3 && (!j.path || st.stopS - st.s < 25);
    // (Pulling up at a stop, it has the room its ramp will take kept clear behind it already. A car
    // that came up close behind it there had the ramp come down in its face, with no room to pull out.
    // It is kept only once the truck is straight in the street it stops on. Kept as the truck turned in,
    // it swung out over the cross street, and a Ryder crossing there stopped dead.)
    const arriving = st.mode === "drive" && !!j.path && st.stopS - st.s < 40 && Math.cos(j.path.peek(st.stopS, this.spare).h - p.h) > 0.95;
    if (st.mode === "dwell" || parked || arriving) {
      // The walk ramp, when it is out behind the truck at a kerb stop, is in the lane too.
      const L = j.plan.flown ? shipLayout(st.truck) : truckLayout(st.truck), stop = st.stops[0];
      if (!tube && L.loader === "ramp" && stop && stop.kind !== "swap" && !j.isDockStop(stop)) {
        const fx = Math.cos(p.h), fz = -Math.sin(p.h);
        // (The room reaches on behind its foot, where the driver lines up on it with a hand truck and
        // turns off it: chores.ts RAMP_LINEUP.)
        const end = rampRoomEnd(L);
        for (let a = L.bedRear - 0.6; a > end; a -= 1.0) obs.push({ x: p.x + fx * a, z: p.z + fz * a, r: RAMP_ROOM_R });
      }
      // A tractor-trailer's street-side swing door, walked round to lie along its side (chores.ts
      // leafAt), and its driver out beside it: in the lane behind the trailer's street-side corner,
      // while they work it (folded flat along the side, it's out of the way).
      const leaf = st.mode === "dwell" ? j.dwellPhase().chore : null;
      if (L.trailer && leaf && (leaf.kind === "leafOpen" || leaf.kind === "leafClose") && (leaf.leaf ?? 1) < 0) {
        const fx = Math.cos(p.h), fz = -Math.sin(p.h), rx = Math.sin(p.h), rz = Math.cos(p.h), a = L.bedRear - 0.3, b = -(L.hw + 1.0);
        obs.push({ x: p.x + fx * a + rx * b, z: p.z + fz * a + rz * b, r: 1.5 });
      }
      // A forklift unloading from the road side (crew.ts roadLegs) works in the inner lane beside
      // and behind the truck: traffic waits behind it.
      if (st.mode === "dwell" && j.stackMode === "road") {
        const fx = Math.cos(p.h), fz = -Math.sin(p.h), rx = Math.sin(p.h), rz = Math.cos(p.h);
        for (let a = L.rear - 8.5; a <= L.bedFront + 1; a += 2.2) obs.push({ x: p.x + fx * a - rx * 3, z: p.z + fz * a - rz * 3, r: 1.5 });
      }
      if (!arriving || parked) for (const o of obs) o.still = true;
    }
    if (yet) for (const o of obs) o.still = true;
    const other = st.spare ?? st.parked?.model ?? null;
    // (The two trucks stand at the lanes' height or not each for itself: the spare at a depot on the lanes' own deck, while the truck is still coming down to it.)
    const lanes = this.laneObs; lanes.length = 0;
    if (!away) for (const o of obs) lanes.push(o);
    if (other) {
      const q = st.spare ? j.sparePose(this.spare) : st.parked ? { x: st.parked.x, z: st.parked.z, h: st.parked.h } : null;
      const n0 = obs.length;
      if (q) truckObstacles(other, q.x, q.z, q.h, 0, obs, hitched(j.plan.style));
      for (let k = n0; k < obs.length; k++) obs[k].still = true;
      // (Set down where a car already stood, the spare at a lot, say: that car is gone, turned off
      // somewhere, rather than left standing inside it. Only as it is set down: one found inside it
      // after that, standing there since, goes only out of sight (traffic.ts dropInside).)
      const key = q ? `${other}@${q.x.toFixed(1)},${q.z.toFixed(1)}` : "";
      const otherAway = !!j.plan.flown && Math.abs((j.otherPose(this.spare) ?? 0) - j.plan.flown.lanes) > CLEAR_LANES;
      if (!otherAway) for (let k = n0; k < obs.length; k++) lanes.push(obs[k]);
      if (!otherAway) this.traffic.dropInside(j.plan.graph, obs, n0, obs.length, key !== this.setDown, p);
      this.setDown = key;
    } else this.setDown = "";
    // (At one of Otherwise's impossible stops people stop short of the camera on the pavement, and turn back, and traffic waits behind a camera in the road
    // until the load is in, so that it has gone by before the truck pulls out.)
    const odd = st.mode === "dwell" ? oddRoom(j.chores) : null, ph = odd?.road ? j.dwellPhase().phase : "", room = ph === "close" || ph === "enter" || ph === "startup" ? null : odd;
    if (room) {
      const fx = Math.cos(p.h), fz = -Math.sin(p.h), o: Obstacle = { x: p.x + fx * room.x - fz * room.z, z: p.z + fz * room.x + fx * room.z, r: room.r, still: true };
      obs.push(o); if (room.road) lanes.push(o);
    }
    const prs = st.preempt ?? [];
    // For the vignettes: the truck parked at a kerb stop (its cab), and the blocks it is to stop at.
    let parkedAt: KerbParked | null = null;
    const stop0 = st.stops[0];
    if (st.mode === "dwell" && stop0 && stop0.kind !== "swap" && stop0.site && !j.isDockStop(stop0) && !odd) {   // (nor does an officer come by that camera to write a ticket)
      const fx = Math.cos(p.h), fz = -Math.sin(p.h);
      let best = -Infinity;
      for (let k = 0; k < truckN; k++) { const o = obs[k], al = (o.x - p.x) * fx + (o.z - p.z) * fz; if (al > best) { best = al; parkedAt = { x: p.x, z: p.z, h: p.h, cabX: o.x, cabZ: o.z }; } }
    }
    this.busy.clear();
    for (const s of st.stops) if (s.site) this.busy.add(`${s.site.bx},${s.site.bz}`);
    // (Out of town, on the road in or just out: round the town's gate nearest the truck, all there
    // as the town comes into view. Round the truck, out there, cars and people would be set down on
    // the town's nearest streets, far from it, and be gone again the next step.)
    let tf: { x: number; z: number } = p;
    if (st.mode === "inbound" || st.mode === "country") {
      const G = j.plan.graph;
      let bd = Infinity;
      for (const g of G.gates) if (g) { const n = G.nodes[g.node], d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; tf = n; } }
    }
    const cf = tf;
    // (A test render's focus: the traffic round that place instead.)
    const F = this.focus;
    if (F?.at === "block") { const B = j.plan.graph.block(F.bx, F.bz); if (B) tf = { x: B.cx, z: B.cz }; }
    else if (F?.at === "point") tf = { x: F.x, z: F.z };
    // (Driving on its path, the truck has traffic give way where their ways cross. Arriving, in
    // its last 8 s before the gate, traffic gives way at the junction inside it: the truck's first.)
    // (The objects handed on are kept and refilled: no garbage on a step, as seeks replay thousands.)
    // (Over or under a flown town's lanes and yet to come into them, at C[0], it has its way through the junctions
    // from there on booked by the traffic as it comes down: booked only once among them, it had no room left to stop short of a car booked before it.)
    const C = st.mode === "drive" && j.path?.route.climb && away ? j.path.laneSpan(st.s) : null;
    const tp = st.mode === "drive" && j.path && !high && !away ? this.truckPath : null, tt = tp ?? (C ? this.truckPath : null);
    if (tt) { const E = this.ext(j, st.truck); tt.path = j.path!; tt.s = st.s; tt.v = st.v; tt.front = E.front; tt.rear = E.rear; tt.yaw = j.hitchYaw; tt.fw = SPECS[st.truck].fifthWheel; tt.from = C ? C[0] : 0; }
    this.glowOf = j;
    const cast = j.visit.spec?.cast, due = cast ? this.placeCast(j, cast, cf, stopK) : null;
    this.crowd.step(j.plan, j.clockTime, prs, cf, obs, { truckY: j.plan.flown && j.path ? j.pathY(st.s) : undefined, eye: p, cars: this.traffic.obstacles, parked: parkedAt, busy: this.busy, truckPath: tp, carsClear: this.carsClear, truckYieldsAt: this.traffic.truckYieldsAt, hour: j.hourAt(st.simTime), glowAt: this.glowAt, vigCast: due?.vigs, ticketCast: due?.ticket, pedCast: due?.peds });
    // (And until the ship is through its ambush on the way in, which a stop at that junction would hold in mid-air.)
    const g = st.mode === "inbound" && j.arrivalRoad.arriveDur - st.cityTime < 8 || st.mode === "drive" && st.ambush?.drop && st.s < st.ambush.s0 + AMB_LEAD + AMB_AFTER ? j.plan.graph.gates[j.entryGate] : null;
    const gate = g && !away ? this.truckGate : null;
    if (gate) { gate.node = g!.node; gate.street = g!.street; }
    // (Coming down a freeway exit ramp, which joins the streets off any junction: traffic gives way
    // where the ramp's last 15 m and the 25 m after it cross its way, from 70 m short of the foot.)
    const rp = st.mode === "drive" && j.path?.route.garageOut ? j.path.ramps[j.path.ramps.length - 1] : null;
    let landing = rp && st.s < rp.s1 + 10 && rp.s1 - st.s < 70 ? this.landing : null;
    if (landing) { landing.path = j.path!; landing.s0 = Math.max(st.s, rp!.s1 - 15); landing.s1 = rp!.s1 + 25; landing.at = rp!.s1; }
    // (Coming into a flown town's lanes from over or under them: likewise, from 70 m short of where it
    // is among their traffic, from 15 m before there to 6 m past it: short of any junction, which it books as
    // it comes to it, planClimb. One where it comes in, going its way, goes on, and the truck waits for that over or under the lanes: truckStop.)
    if (C && st.s < C[1] && C[0] - st.s < 70) { landing = this.landing; landing.path = j.path!; landing.s0 = Math.max(st.s, C[0] - 15); landing.s1 = C[0] + 6; landing.at = C[0] - LAND_AFTER; }
    // (Pulling out of a dock bay, swinging across the street into the kerb lane: likewise, from the
    // truck to 25 m on from where it joins the lane, until it is 10 m into it.)
    // (Before it moves off, it waits for a gap in the traffic there, as a driver pulling out does,
    // rather than have everyone stop for it; after a while waiting (OUT_NOSE), it noses out and they do.)
    const out = st.mode === "drive" && j.path ? j.path.dockOut : 0;
    if (!landing && !away && this.outWait(j) === null && out > 0 && st.s < out + 10) { landing = this.landing; landing.path = j.path!; landing.s0 = st.s; landing.s1 = out + 25; landing.at = out; }
    this.traffic.step(j.plan, j.clockTime, prs, tf, lanes, p.h, this.crowd.obstacles, tt, gate, landing, this.crowd.crossers, this.crowd.waiters, p, due?.cars ?? null);
    for (const i of this.traffic.castPlaced) this.castMask |= 1 << i;
    // (Held for good: the clowns, clowns.ts.)
    this.crowd.clowns.step(j, this.traffic, this.crowd, obs);
    this.crowd.refreshClowns();
    this.blimp.step(p, j.clockTime);
  }

  // Where the truck (its rear axle, on its path) is to stop, or null: short of whatever its body
  // would come to first over the next metres ahead (as far as it needs to stop easily and 10 m), with
  // 1.5 m to spare: someone crossing, or the stretch of crosswalk they have still to cross; a
  // vehicle (its circles); or where its junction booking has it wait for a car with the junction
  // before it (traffic.truckZoneStop).
  truckStop(j: Journey): number | null {
    const st = j.st, P = j.path;
    this.gapHeld = false; this.heldByWaiter = false; this.bodyHW = j.plan.flown ? SHIP_HW : TRUCK_HW;
    if (st.mode !== "drive" || !P) return null;
    // (Pulling out of a bay, where it waits for a gap in the traffic: and short of anything in its
    // way before that, all the same.)
    const ow = this.outWait(j);
    const E = this.ext(j, st.truck);
    const X = this.crowd.crossers, cars = this.traffic.obstacles, reach = st.v * st.v / (2 * 2.2) + 10, pfx = Math.cos(j.pose.h), pfz = -Math.sin(j.pose.h);
    const fw = SPECS[st.truck].fifthWheel, peds = this.crowd.obstacles;
    // (Its trailer's axles, stepped on as the cab goes, dragged along the line to the kingpin: as
    // journey.ts hitchStep and truck.ts draw it.)
    // (And where its trailer is now: kingpin, and its heading.)
    let ax = 0, az = 0, kx0 = 0, kz0 = 0, tx0 = 0, tz0 = 0;
    if (fw !== undefined) { const th0 = j.pose.h + j.hitchYaw; kx0 = j.pose.x + pfx * fw; kz0 = j.pose.z + pfz * fw; tx0 = Math.cos(th0); tz0 = -Math.sin(th0); ax = kx0 - tx0 * KINGPIN_TO_AXLES; az = kz0 - tz0 * KINGPIN_TO_AXLES; }
    // (Held for good, out of a gridlock, the clowns come for what holds it up: clowns.ts.)
    const zs = this.traffic.truckZoneStop();
    let stop = ow === null ? zs : zs === null ? ow : Math.min(ow, zs);
    if (zs !== null && stop === zs) this.heldByWaiter = this.traffic.waitsOnTruck(this.traffic.truckWaitsOn);
    const people = this.crowd.people, pedWaits = (k: number) => k < people.length && !!people[k].onTruck;
    // (A car moving its way, on along its own way CUT_IN_LOOK s: easing over into its lane in front
    // of it, say, or turning in ahead of it. Its circles moved on with it; seen while it begins, so the truck
    // eases off rather than coming on to stop dead once it is across its nose.)
    // (And how fast each car ahead is going its way: one pulling away, even braking as hard as it
    // could (CAR_BRAKE), would go on u² / (2 CAR_BRAKE) further, so the truck stops short of where
    // it would be: looking on to there for anything else in its way.)
    // (How far from a vehicle's circle the truck's body keeps: STAND_ROOM from the side of a standing
    // one, at its true half width; else its circle, wider than its body, and `pad`. The truck comes
    // out of a wide right 0.3 m from a car waiting in the oncoming lane.)
    const room = (c: Obstacle, pad: number) => this.traffic.speedOf(c.owner) < 0.5 ? Math.min(c.r + pad, this.traffic.halfWidth(c.owner) + STAND_ROOM) : c.r + pad;
    const cutIn = this.cutIn, VA = this.aheadV; cutIn.length = 0; VA.clear();
    for (const c of cars) {
      if ((c.x - j.pose.x) * pfx + (c.z - j.pose.z) * pfz <= E.front + 0.5 || Math.abs(c.x - j.pose.x) > 40 || Math.abs(c.z - j.pose.z) > 40 || this.traffic.waitsForTruck(c.owner)) continue;
      const a = this.traffic.aheadOf(c.owner, CUT_IN_LOOK);
      if (!a) continue;
      // (Its heading then at least partly the truck's way: turning in ahead of it from a side street
      // too; not one coming the other way, nor one crossing, which its junction booking keeps clear.)
      if (Math.cos(a.h - j.pose.h) > 0.2) cutIn.push({ x: c.x + a.dx, z: c.z + a.dz, r: c.r, owner: c.owner });
      if (c.owner !== undefined && !VA.has(c.owner)) VA.set(c.owner, Math.max(0, (a.dx * pfx + a.dz * pfz) / CUT_IN_LOOK));
    }
    // (Where those on foot and the vehicles about will be in MOVE_LOOK s, as they go: one stepping out
    // ahead of its nose, or a vehicle pulling up into where its trailer swings, is seen coming. Not
    // those on foot by its trailer: they sidestep this way and that, and it would brake for each.)
    const PP = this.pedsAhead, TP = this.trailerAhead; PP.length = 0; TP.length = 0;
    peds.forEach((p, k) => { if (p.vx !== undefined && Math.hypot(p.vx, p.vz ?? 0) > 0.2 && Math.abs(p.x - j.pose.x) < 40 && Math.abs(p.z - j.pose.z) < 40) PP.push({ x: p.x + p.vx * MOVE_LOOK, z: p.z + (p.vz ?? 0) * MOVE_LOOK, r: p.r, pad: 0.4, who: k }); });
    if (fw !== undefined) {
      for (const c of cars) {
        if (Math.abs(c.x - j.pose.x) > 40 || Math.abs(c.z - j.pose.z) > 40 || this.traffic.waitsForTruck(c.owner) || (c.x - j.pose.x) * pfx + (c.z - j.pose.z) * pfz > E.front + 0.5) continue;
        const a = this.traffic.aheadOf(c.owner, MOVE_LOOK);
        if (a) TP.push({ x: c.x + a.dx, z: c.z + a.dz, r: c.r, pad: 0.3, who: c.owner ?? -1 });
      }
    }
    const into = j.plan.flown && Math.abs(j.overLanes) > CLEAR_LANES ? P.laneSpan(st.s) : null;
    for (let s = st.s + 0.5, step = FINE_STEP, came = 0; s <= Math.min(P.length, st.s + reach) && s < (stop ?? Infinity); came = step, s += step) {
      step = s - st.s < FINE_NEAR ? FINE_STEP : 1;
      let shift = 0;
      const q = P.peek(s, this.spare), fx = Math.cos(q.h), fz = -Math.sin(q.h);
      // (Its body there: nearBody, from rear to nose along its heading, 1.25 m either side.)
      // (A crosser: where they are and the rest of their way across.)
      // (Its trailer, a tractor's, from the kingpin at its angle: pulling out of a bay or round a
      // corner it swings across the pavement. Anyone near it there.)
      // (`waits` says whether what it stops for there waits on the truck in turn.)
      let hit = false, waits = false, kx = 0, kz = 0, tx = 0, tz = 0;
      if (fw !== undefined) {
        kx = q.x + fx * fw; kz = q.z + fz * fw;
        const d = Math.hypot(kx - ax, kz - az) || 1;
        ax = kx - (kx - ax) / d * KINGPIN_TO_AXLES; az = kz - (kz - az) / d * KINGPIN_TO_AXLES;
        tx = (kx - ax) / KINGPIN_TO_AXLES; tz = (kz - az) / KINGPIN_TO_AXLES;
      }
      // (Clear of the traffic there, it is in the way of nothing on the street. A flown town's crowd is
      // on the decks it comes to, not on the street.)
      const clear = Math.abs(P.overTraffic(s)) > CLEAR_LANES, C = clear ? NO_CARS : cars, CI = clear ? NO_CARS : cutIn;
      // (Those are in its way only where it comes out of a bay across one: flying by, it keeps clear of them
      // all, and leaving a tube stop it is over their heads.)
      const nobody = !!j.plan.flown && (s > P.dockOut + 12 || !!P.route.sideOut);
      if (clear && (nobody || !j.plan.flown)) continue;
      // (Over or under a flown town's lanes, it comes into them only where there is room for all of it: any
      // vehicle that would be there by then keeps it out.)
      if (into && !clear && s < into[0] + LAND_AFTER) {
        const secs = Math.min(3, (s - st.s) / Math.max(st.v, 1));
        for (const c of cars) {
          if (Math.abs(c.x - q.x) > 40 || Math.abs(c.z - q.z) > 40) continue;
          const a = this.traffic.aheadOf(c.owner, secs, true);
          if (this.nearBody(q, fx, fz, E.front, E.rear, c.x + (a?.dx ?? 0), c.z + (a?.dz ?? 0), room(c, 0.3))) { stop = Math.min(stop ?? Infinity, into[0] - 1); break; }
        }
        if (stop !== null && stop < s) break;
      }
      if (fw !== undefined) {
        for (let k = 0; k < peds.length && !hit && !nobody; k++) {
          const ex = peds[k].x - kx, ez = peds[k].z - kz;
          if (Math.abs(ex) > 20 || Math.abs(ez) > 20) continue;
          const b = Math.max(TRAILER.rear, Math.min(TRAILER.front, ex * tx + ez * tz));
          hit = Math.hypot(ex - tx * b, ez - tz * b) < TRAILER.hw + peds[k].r + 0.4;
          waits = hit && pedWaits(k);
        }
        // (And a vehicle standing there, waiting at its line, say, that its trailer would cut in
        // across; or one ahead of its nose now. Only nearer than the trailer is to it now, as for
        // the cab below: it slides on past one it is alongside already, and draws away from one
        // standing close behind it.)
        for (let k = 0; k < C.length && !hit; k++) {
          const ex = C[k].x - kx, ez = C[k].z - kz;
          if (Math.abs(ex) > 20 || Math.abs(ez) > 20) continue;
          if (this.traffic.speedOf(C[k].owner) > 0.5 && (C[k].x - j.pose.x) * pfx + (C[k].z - j.pose.z) * pfz <= E.front + 0.5) continue;
          // (One waiting at its line for the truck by its junction booking, or holding there for its
          // turn to book: only if the trailer would touch it, not merely pass close, as for the cab
          // below; a trailer swinging across a car waiting in the oncoming lane would hit it all the
          // same.)
          const pad = this.traffic.waitsForTruck(C[k].owner) || this.traffic.holdsAtLine(C[k].owner) ? -0.02 : 0.3, touch = TRAILER.hw + C[k].r;
          const then = this.trailerDist(kx, kz, tx, tz, C[k].x, C[k].z), now = this.trailerDist(kx0, kz0, tx0, tz0, C[k].x, C[k].z);
          // (A standing one is judged by the trailer's true shape and its own true width. The trailer's
          // round end in trailerDist reaches well past its square nose.)
          const half = this.traffic.speedOf(C[k].owner) < 0.5 ? this.traffic.halfWidth(C[k].owner) : Infinity;
          if (half < Infinity) {
            const gThen = this.trailerGap(kx, kz, tx, tz, C[k]) - half, gNow = this.trailerGap(kx0, kz0, tx0, tz0, C[k]) - half;
            hit = (gThen < Math.min(pad, STAND_ROOM) && then < now - 0.05) || (gNow < 0 && gThen < 0 && then < now + 0.05);
          } else hit = (then < touch + pad && then < now - 0.05) || (now < touch && then < touch && then < now + 0.05);
          waits = hit && this.traffic.waitsOnTruck(C[k].owner);
        }
        for (let k = 0; k < TP.length && !hit && !clear; k++) {
          const ex = TP[k].x - kx, ez = TP[k].z - kz;
          if (Math.abs(ex) > 20 || Math.abs(ez) > 20) continue;
          const b = Math.max(TRAILER.rear, Math.min(TRAILER.front, ex * tx + ez * tz));
          hit = Math.hypot(ex - tx * b, ez - tz * b) < TRAILER.hw + TP[k].r + TP[k].pad;
          waits = hit && this.traffic.waitsOnTruck(TP[k].who);
        }
      }
      for (let i = 0; i < X.length && !hit && !nobody; i += 4) {
        if (Math.abs(X[i] - q.x) > 30 || Math.abs(X[i + 1] - q.z) > 30) continue;
        // (The rest of their way across, all of it: they walk on into its way while it comes, so it
        // gives way to anyone on the crosswalk it is to cross, as a driver does, not just to one about
        // to step in front of it.)
        const L = Math.hypot(X[i + 2] - X[i], X[i + 3] - X[i + 1]), tEnd = L > 0 ? 1 : 0, dtc = L > 0 ? Math.min(1, 1 / L) : 1;   // (about a metre a sample)
        for (let t = 0; t <= tEnd + 1e-6 && !hit; t += dtc) {
          const x = X[i] + (X[i + 2] - X[i]) * t, z = X[i + 1] + (X[i + 3] - X[i + 1]) * t;
          // (Ahead of its nose, or where its body would newly come: not beside it already, which
          // driving on it slides past.)
          hit = this.nearBody(q, fx, fz, E!.front, E!.rear, x, z, 0.8) && (!this.underTruck(x, z, E!.front, E!.rear, j) || (x - j.pose.x) * pfx + (z - j.pose.z) * pfz > E!.front);
        }
        waits = hit && !!this.crowd.crosserPeds[i / 4]?.onTruck;
      }
      // (Anyone on foot ahead of its nose now, in the way it goes: crossing a driveway it pulls out
      // across, say. One beside it already steps back out of its way.)
      for (let k = 0; k < peds.length && !hit && !nobody; k++) if (Math.abs(peds[k].x - q.x) < 20 && Math.abs(peds[k].z - q.z) < 20 && (peds[k].x - j.pose.x) * pfx + (peds[k].z - j.pose.z) * pfz > E.front) { hit = this.nearBody(q, fx, fz, E!.front, E!.rear, peds[k].x, peds[k].z, peds[k].r + 0.4); waits = hit && pedWaits(k); }
      for (let k = 0; k < PP.length && !hit && !nobody; k++) if (Math.abs(PP[k].x - q.x) < 20 && Math.abs(PP[k].z - q.z) < 20 && (PP[k].x - j.pose.x) * pfx + (PP[k].z - j.pose.z) * pfz > E.front) { hit = this.nearBody(q, fx, fz, E!.front, E!.rear, PP[k].x, PP[k].z, PP[k].r + 0.4); waits = hit && pedWaits(PP[k].who); }
      // (A vehicle ahead of its nose now: one level with it, beside, drops back out of its way. Not
      // one stopped short of where its junction booking has it wait for the truck to go through.)
      for (let k = 0; k < C.length && !hit; k++) if (!this.traffic.waitsForTruck(C[k].owner) && Math.abs(C[k].x - q.x) < 25 && Math.abs(C[k].z - q.z) < 25 && (C[k].x - j.pose.x) * pfx + (C[k].z - j.pose.z) * pfz > E.front + 0.5) { hit = this.nearBody(q, fx, fz, E!.front, E!.rear, C[k].x, C[k].z, room(C[k], 0.3)); if (hit) { const u = VA.get(C[k].owner ?? -1) ?? 0; shift = (u * u) / (2 * CAR_BRAKE); waits = this.traffic.waitsOnTruck(C[k].owner); } }
      for (let k = 0; k < CI.length && !hit; k++) if (Math.abs(CI[k].x - q.x) < 25 && Math.abs(CI[k].z - q.z) < 25 && (CI[k].x - j.pose.x) * pfx + (CI[k].z - j.pose.z) * pfz > E.front + 0.5) { hit = this.nearBody(q, fx, fz, E!.front, E!.rear, CI[k].x, CI[k].z, CI[k].r + 0.3); waits = hit && this.traffic.waitsOnTruck(CI[k].owner); }
      // (And one standing, or slower than it (SLOW_BESIDE), beside it that its body would come
      // into, swinging round a corner into the lane where it waits, say: a standing one doesn't
      // drop back out of the way. Only nearer than it is now, so it slides on past one it is
      // already alongside. A tractor's cab: its trailer,
      // which follows the kingpin rather than the cab's line, is looked after above.)
      const cabRear = fw !== undefined ? -1.5 : E!.rear;
      // (A car moving the truck's way beside it, faster than the truck, counts too when the truck's
      // body would come into the car, moving over into the lane the car passes in, say, but only if
      // the truck would touch the car.
      // In seed 7's city 20, a car overtaking in the inner lane as the truck pulled over into it
      // stopped dead beside the truck there, traffic.ts truckGap, and the truck drove into it.)
      for (let k = 0; k < C.length && !hit; k++) {
        const c = C[k];
        if (Math.abs(c.x - q.x) > 25 || Math.abs(c.z - q.z) > 25) continue;
        const fast = this.traffic.speedOf(c.owner) > Math.max(SLOW_BESIDE, st.v), a = fast ? this.traffic.aheadOf(c.owner, 0.1) : null;
        // (One coming up behind it is passed over: it drops back for the truck itself, traffic.ts
        // truckGap.)
        if (fast && (!a || Math.cos(a.h - j.pose.h) < 0.7 || (c.x - j.pose.x) * pfx + (c.z - j.pose.z) * pfz < cabRear)) continue;
        // (A moving one is taken where it will be by the time the truck is there, as far as its way
        // ahead goes.)
        const b = fast ? this.traffic.aheadOf(c.owner, Math.min(3, (s - st.s) / Math.max(st.v, 1))) : null, cx = c.x + (b?.dx ?? 0), cz = c.z + (b?.dz ?? 0);
        const then = this.bodyDist(q, fx, fz, E!.front, cabRear, cx, cz), now = this.bodyDist(j.pose, pfx, pfz, E!.front, cabRear, c.x, c.z);
        // (Or one up against it already, stopped dead there coming across its nose, say, that it
        // would stay against, sliding along it: it waits, honking, for it to back off.)
        const touch = 1.25 + room(c, 0);
        // (One waiting at its line for the truck by its junction booking: only if the truck would
        // touch it, not merely pass close: else it stops dead alongside it for a few centimetres.)
        // (Nor one moving, in the lane beside, that it passes close: only one it would touch.)
        const pad = this.traffic.waitsForTruck(c.owner) || this.traffic.speedOf(c.owner) > 0.5 ? -0.02 : 0.15;
        hit = (then < (pad < 0 ? touch + pad : 1.25 + room(c, pad)) && then < now - 0.05) || (!fast && now < touch && then < touch && then < now + 0.05);
        waits = hit && this.traffic.waitsOnTruck(c.owner);
      }
      // (Short of it by the step it was found in too: it began somewhere since the last sample.)
      if (hit) { const at = s - 1.5 - came + shift; if (at < (stop ?? Infinity)) { stop = at; this.heldByWaiter = waits; } if (!shift) break; }
    }
    this.gapHeld = ow !== null && stop === ow;
    return stop;
  }
  // Whether a vehicle is on the truck's way between its nose and where it is to stop.
  private carOnWay(j: Journey): boolean {
    const st = j.st, P = j.path;
    if (!P || st.mode !== "drive") return false;
    const front = this.ext(j, st.truck).front;
    for (let s = st.s + front; s < Math.min(st.stopS + front, P.length); s += 2) {
      P.peek(s, this.spare);
      for (const o of this.traffic.obstacles) if (Math.hypot(o.x - this.spare.x, o.z - this.spare.z) < 1.25 + o.r) return true;
    }
    return false;
  }
  private cutIn: { x: number; z: number; r: number; owner?: number }[] = [];
  private aheadV = new Map<number, number>();
  private pedsAhead: { x: number; z: number; r: number; pad: number; who: number }[] = [];   // (`who` is its place in the crowd's obstacles.)
  private trailerAhead: { x: number; z: number; r: number; pad: number; who: number }[] = [];   // (`who` is the car's id.)
  // How far (x, z) is from the middle line of the truck's body standing at q (heading fx, fz).
  private bodyDist(q: { x: number; z: number }, fx: number, fz: number, front: number, rear: number, x: number, z: number): number {
    const dx = x - q.x, dz = z - q.z, a = Math.max(rear, Math.min(front, dx * fx + dz * fz));
    return Math.hypot(dx - fx * a, dz - fz * a);
  }
  // How far (x, z) is from the middle line of a tractor's trailer, its kingpin at (kx, kz) and its
  // heading (tx, tz).
  private trailerDist(kx: number, kz: number, tx: number, tz: number, x: number, z: number): number {
    const ex = x - kx, ez = z - kz, b = Math.max(TRAILER.rear, Math.min(TRAILER.front, ex * tx + ez * tz));
    return Math.hypot(ex - tx * b, ez - tz * b);
  }
  // How far c's middle is from the side or end of the trailer's box, its kingpin at (kx, kz) and its
  // heading (tx, tz). Ahead of the kingpin it is taken NOSE_OVER further off: the corner of the
  // trailer's nose, swinging round ahead of the kingpin, passes that far over a car's bonnet.
  private trailerGap(kx: number, kz: number, tx: number, tz: number, c: Obstacle): number {
    const ex = c.x - kx, ez = c.z - kz, u = ex * tx + ez * tz, v = Math.abs(ez * tx - ex * tz);
    return Math.hypot(Math.max(0, u - TRAILER.front, TRAILER.rear - u), Math.max(0, v - TRAILER.hw)) + (u > 0 ? NOSE_OVER : 0);
  }
  // Whether (x, z) is within r of the truck's body standing at q (heading fx, fz; bodyHW m either side,
  // which truckStop sets: a flown town's ship is wider than the truck).
  private bodyHW = TRUCK_HW;
  private nearBody(q: Pose, fx: number, fz: number, front: number, rear: number, x: number, z: number, r: number): boolean {
    const dx = x - q.x, dz = z - q.z, a = Math.max(rear, Math.min(front, dx * fx + dz * fz));
    return Math.hypot(dx - fx * a, dz - fz * a) < this.bodyHW + r;
  }
  // Whether (x, z) is under the truck's body where it stands now (1.25 m either side of its middle line).
  private underTruck(x: number, z: number, front: number, rear: number, j: Journey): boolean {
    const p = j.pose, fx = Math.cos(p.h), fz = -Math.sin(p.h), dx = x - p.x, dz = z - p.z, a = Math.max(rear, Math.min(front, dx * fx + dz * fz));
    return Math.hypot(dx - fx * a, dz - fz * a) < 1.25 + 0.8;
  }
  // Someone (a vehicle or a pedestrian, as last stepped) in the way of the truck's next 6 m back
  // into the bay: within its sweep there, their circles touching (people with room to spare, and
  // where they walk to in the next 1.5 s: someone walking along the pavement into the cab's swing).
  // (Someone standing, waiting for it, is only where they are.)
  reverseBlocked(j: Journey): boolean {
    const st = j.st, W = this.sweep;
    if (st.mode !== "reverse" || W.path !== j.path) return false;
    for (let k = 0; k < W.obs.length; k++) {
      if (W.at[k] > st.s + 1 || W.at[k] < st.s - 6) continue;
      const o = W.obs[k];
      if (Math.abs(j.overLanes) <= CLEAR_LANES) for (const c of this.traffic.obstacles) if (Math.hypot(c.x - o.x, c.z - o.z) < c.r + o.r - 0.3) return true;
      if (walksInto(this.crowd.obstacles, o)) return true;
    }
    return false;
  }
  // The entries of the visit's cast due this step (visits.ts CastEntry), each once: a vignette once
  // the crowd's focus is within CAST_NEAR of its block, a ticket as the dwell at its stop begins
  // (stopK: the stop whose dwell began this step, else -1), and a person or a car by their `when`.
  // Placed before the systems step, so keyframes and scrubbing carry them. A car is due until the
  // traffic finds it room (traffic.ts castPlaced).
  private placeCast(j: Journey, cast: CastEntry[], focus: { x: number; z: number }, stopK: number) {
    if (cast.length > 31) throw new Error(`a cast of ${cast.length} entries: at most 31`);
    let vigs: VigPlace[] | undefined, peds: PedPlace[] | undefined, cars: CarPlace[] | undefined, ticket = false;
    for (let i = 0; i < cast.length; i++) {
      const e = cast[i];
      if (this.castMask & (1 << i)) continue;
      if (isTicketCast(e)) { if (e.stop === stopK) { ticket = true; this.castMask |= 1 << i; } continue; }
      const seed = e.seed ?? Math.floor(hash2(j.visit.gags, i, 0, 0xca57) * 2 ** 31);
      if (isCarCast(e)) {
        // (Due from its stop's dwell on, not only the step it begins: it waits for room.)
        const n = j.nodeAt(e.at), N = j.plan.graph.nodes[n], at = e.when?.stop;
        if (at !== undefined ? this.dwells <= at : Math.hypot(N.x - focus.x, N.z - focus.z) > (e.when?.near ?? CAST_NEAR)) continue;
        (cars ??= []).push(this.carPlace(j, e, i, n, seed));
        continue;
      }
      const [bx, bz] = j.blockAt(e.at), B = j.plan.graph.block(bx, bz);
      if (!B) throw new Error(`cast ${isPersonCast(e) ? e.person : e.vignette}: no block ${bx},${bz} in ${j.visit.city.id}`);
      const far = Math.hypot(B.cx - focus.x, B.cz - focus.z);
      if (isPersonCast(e)) {
        const at = e.when?.stop;
        if (at !== undefined ? at !== stopK : far > (e.when?.near ?? CAST_NEAR)) continue;
        (peds ??= []).push({ k: e.person as PedKind, bx, bz, side: e.side ?? 0, a: e.a, dir: e.dir ?? 1, waiting: !!e.waiting, script: e.script, seed });
      } else {
        if (far > CAST_NEAR) continue;
        (vigs ??= []).push({ k: e.vignette as VK, bx, bz, side: e.side ?? 0, seed });
      }
      this.castMask |= 1 << i;
    }
    return { vigs, peds, cars, ticket };
  }
  // Cast car e (its place in the cast i) on this city's streets: on the street from junction e.from
  // into junction n (e.at), and the dedges its moves take from there in turn.
  private carPlace(j: Journey, e: CarCast, i: number, n: number, seed: number): CarPlace {
    const G = j.plan.graph, f = j.nodeAt(e.from), who = `cast car ${e.car}`;
    // (The dedge into n along an arm: the arm's street driven towards the end that is at n.)
    const arm = G.nodes[n].arms.find((a) => G.dedgeFrom(a.street * 2 + (a.end ^ 1)) === f && (G.streets[a.street].inCity || j.plan.flown));
    if (!arm) throw new Error(`${who}: no street from ${e.from} to ${e.at} in ${j.visit.city.id}`);
    const d = arm.street * 2 + (arm.end ^ 1), len = G.faceLen(d);
    if (G.streets[arm.street].oneway && (d & 1)) throw new Error(`${who}: the street from ${e.from} to ${e.at} is one way the other way`);
    const before = e.before ?? Math.min(30, len / 2);
    if (!(before > 0 && before < len)) throw new Error(`${who}: ${before} m short of ${e.at}, on a street ${len.toFixed(1)} m long`);
    const way: number[] = [];
    let cur = d;
    for (const m of e.moves ?? []) {
      const o = G.movesFrom(cur).filter((x) => x.move === m && G.streets[x.to >> 1].inCity), k = G.dedgeTo(cur), N = G.nodes[k];
      if (o.length !== 1) throw new Error(`${who}: ${o.length ? "two ways" : "no way"} ${m} at junction ${G.junctionName(k) || `${N.kx},${N.kz}`}`);
      way.push(o[0].to);
      cur = o[0].to;
    }
    return { i, car: e.car, d, before, way, stand: !!e.stand, seed };
  }
  // The clowns' rescue under way, for the director to film (clowns.ts focus).
  rescue() { return this.crowd.clowns.focus; }
  save() { return JSON.stringify({ t: this.traffic.save(), c: this.crowd.save(), b: this.blimp.save(), d: this.setDown, g: this.outGo, cm: this.castMask, cd: this.dwells, cw: this.wasDwell }); }
  load(s: string, j: Journey) {
    const o = JSON.parse(s);
    this.traffic.load(o.t, j.plan); this.crowd.load(o.c); this.blimp.load(o.b); this.setDown = o.d ?? ""; this.outGo = o.g ?? false;
    this.castMask = o.cm ?? 0; this.dwells = o.cd ?? 0; this.wasDwell = o.cw ?? false;
  }
}

// Whether anyone on foot (`people`, as the crowd's obstacles: each moving as it says) is in circle
// o, or walking into it in the next 1.5 s, with room to spare (StreetLife.reverseBlocked: someone
// walking along the pavement into the cab's swing).
export function walksInto(people: Obstacle[], o: Obstacle): boolean {
  for (const c of people) for (let t = 0; t <= 1.5; t += 0.5) if (Math.hypot(c.x + (c.vx ?? 0) * t - o.x, c.z + (c.vz ?? 0) * t - o.z) < c.r + o.r + 0.5) return true;
  return false;
}
