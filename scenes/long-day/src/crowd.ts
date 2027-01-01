// Street life: pedestrians (walkers, joggers, dog walkers with small dogs, a hot dog vendor, a
// street musician, someone chasing a runaway balloon) and birds circling overhead (pigeons, or
// gulls by the water). Every body part is a scaled unit cube in one InstancedMesh with
// per-instance colour, so the whole crowd is a single draw call.
// Pedestrians walk the sidewalks round a block (keeping right), and at a corner either turn
// with the block or cross at the crosswalk when the parallel traffic has a green. Positions are
// in a block side's frontage frame (a face of the street graph, citygraph.ts facePt) and
// converted to world each step.
import { Rng, pick } from "./rng.ts";
import type { Figures } from "./figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, UMBRELLAS, VIC_PARASOLS, VIC_UMBRELLAS, standIdle, swingBody, walkSwing } from "./bodies.ts";
import type { Body } from "./bodies.ts";
import { Vignettes } from "./vignettes.ts";
import { blockNear, crossing, crossSignal, districtAt, faceCorner, faceRef, sideFace } from "./vignettekit.ts";
import type { Adopt, KerbParked, VigPlace } from "./vignettes.ts";
import { weatherMix } from "./climate.ts";
import type { WeatherMix } from "./climate.ts";
import { signalState } from "./signals.ts";
import type { SignalPreempt } from "./signals.ts";
import { CityPlan } from "./cityplan.ts";
import { angleDiff, outOfSight } from "./citygraph.ts";
import type { CityGraph, GPt } from "./citygraph.ts";
import { CURB_H } from "./grid.ts";
import { STREET_HALF } from "./cityfile.ts";
import { DECK_FROM, frontAt } from "./flight.ts";
import { SIM_DT } from "./sim.ts";
import type { Obstacle } from "./traffic.ts";
import type { Path, Pose } from "./route.ts";
import { TRAILER } from "./truckspec.ts";
import { Clowns } from "./clowns.ts";
import { PLC, plfCart, plfHorn, plfParcel } from "./city-scifi/folk.ts";
import type { StreetProbes } from "./cityprobes.ts";
import { FaceDrape, FLAT } from "./ground.ts";
import type { Ground } from "./ground.ts";

export type PedKind = "walk" | "jog" | "dog" | "vendor" | "musician" | "chase";
const PED_KINDS: readonly string[] = ["walk", "jog", "dog", "vendor", "musician", "chase"];
// A person a visit casts (life.ts placeCast, visits.ts PersonCast), with its block and the rest resolved.
export interface PedPlace { k: PedKind; bx: number; bz: number; side: number; a?: number; dir: 1 | -1; waiting: boolean; script?: ("cross" | "turn")[]; seed: number }
export interface Ped {
  kind: PedKind; bx: number; bz: number; side: number; a: number; dir: 1 | -1; n: number;
  speed: number; phase: number; state: "walk" | "wait" | "cross"; crossA: number; crossLen: number; waitT: number;
  crossN?: number;   // where across the crossing lands, in the side's frame (default -0.85)
  back?: boolean;    // giving the crossing up, held up out in the road: back to the kerb it set out from
  cid?: number;      // held where they stand for the clowns coming to carry them off: theirs (clowns.ts)
  onTruck?: boolean; // whether the truck in their way stopped them this step (truckPace; journey.ts jam: a deadlock)
  shirt: number; pants: number; skin: number; hair: number;
  x: number; z: number; h: number; px: number; pz: number; ph: number; pphase: number;   // and one step ago
  // Their dog has the heading its leash trails from (it swings round to theirs when they turn), its own
  // heading, its stride, and each of these one step ago.
  dog: { lead: number; h: number; phase: number; plead: number; ph: number; pphase: number; color: number } | null;
  balloon: { x: number; y: number; z: number; free: boolean; t: number; py: number } | null;
  s?: number; hat?: number; umbrella?: number; cup?: boolean;   // a child's scale; a cap; an umbrella's colour; a coffee
  parasol?: number;  // a parasol's colour, up in the Victorian city's sun (a woman's: figure.ts vicPerson)
  cast?: boolean;    // placed by the visit's cast (place): they stay however far off the focus goes
  script?: ("cross" | "turn")[]; si?: number;   // a cast person's choices at the corners, and the next to take
}
// What else street life needs from the journey this step (vignettes.ts).
// truckPath: the truck driving its path (its s, speed, and its body's reach about s), or null.
// carsClear: whether no vehicle would come over the crossing from (x0, z0) to (x1, z1) within secs s.
export interface CrowdMore { truckY?: number; cars: Obstacle[]; parked: KerbParked | null; busy: Set<string>; truckPath?: { path: Path; s: number; v: number; front: number; rear: number; yaw?: number; fw?: number } | null; carsClear?: (x0: number, z0: number, x1: number, z1: number, secs: number) => boolean; truckYieldsAt?: number; eye?: { x: number; z: number; h: number }; hour?: number; glowAt?: (h: number, w: WeatherMix) => number; vigCast?: VigPlace[]; ticketCast?: boolean; pedCast?: PedPlace[] }   // eye: the truck, for what may be spawned out of its sight (citygraph.ts outOfSight); hour and glowAt: the day's clock (journey.ts hourAt, glowAt); vigCast, ticketCast and pedCast: the visit's cast due this step (life.ts)
interface Flock { cx: number; cz: number; y: number; r: number; w: number; a: number; pa: number; gull: boolean; n: number }

const PED_SPAWN = [35, 105], PED_DESPAWN = 130;
// In a flown town, how many walk the decks about the truck; how far its height may be from a deck's (m) for its walkway to be looked down
// on, where most of them are; and how far off someone may appear in its sight, out in the haze.
const PED_DECKS = 32, PED_LEVEL = 9, PED_ELSEWHERE = 0.8, PED_HAZE = 70;
// Where `m` metres in from a deck's edge is, from the back of a pavement (citygraph.ts facePt). The walkway is 4.2 m wide, up to the shops' fronts.
// Its walkers keep by the shops, behind whoever stands about (city-scifi/life.ts), and step out round a front that stands in their way.
// (`PED_WALLS`: m from the front that someone walks, each way; `PED_AHEAD`: s before they come to it that they begin to step out, and at most how many m; `PED_OUT`: m in
// from the deck's edge, as far out as they go, by what stands along the railing; `PED_BY`: m past the front before they step in again.)
const PED_WALLS = [0.35, 0.55], PED_AHEAD = [1.6, 2.3], PED_OUT = 2.1, PED_BY = 0.5;
const deckIn = (m: number) => DECK_FROM + m - STREET_HALF;
const CROSS_TRUCK_T = 3;   // s: how far off, at the speed it comes, the truck must be before they step off the kerb across its way
const BELLE = 0xf4ead8;
// A dog trots DOG_BACK m behind its walker and DOG_SIDE m to the side, its stride goes on by DOG_STRIDE
// for each metre, and it runs round its walker at up to DOG_SWING rad/s when they turn.
const DOG_BACK = 1.2, DOG_SIDE = 0.45, DOG_STRIDE = 1.8, DOG_SWING = 4;
const newDog = (color: number): NonNullable<Ped["dog"]> => ({ lead: 0, h: 0, phase: 0, plead: 0, ph: 0, pphase: 0, color });
// The most boxes one person takes with a dog and what they carry (a pop-up doll takes up to 51), so a
// person is drawn whole or not at all.
const CROWD_PERSON_MAX = 64;
const _pt: GPt = { x: 0, z: 0, h: 0 };
const _tq: Pose = { x: 0, z: 0, h: 0, k: 0 };
// A pedestrian's face (block side) in the graph.
const faceOf = (G: CityGraph, p: Ped) => sideFace(G, p.bx, p.bz, p.side);

// What the crowd draws into: its people, its vignettes and its clowns, each their own figures
// (crowdview.ts makes them).
export interface CrowdFigures { people: Figures; vig: Figures; clowns: Figures }

export class Crowd {
  private F!: Figures;   // (what draw draws into, while it runs)
  private peds: Ped[] = [];
  private flocks: Flock[] = [];
  private rng = new Rng(0xc40d);
  private rnd = this.rng.next;
  private time = 0;   // render time (tails, wings)
  readonly obstacles: Obstacle[] = [];
  private vendorCount = 0;
  private hour = 12.5;   // the hour of day this step (CrowdMore)

  readonly vig: Vignettes;
  readonly clowns: Clowns;
  private G: CityGraph | null = null;   // the city's street graph (from the last step)
  // The city's ground (ground.ts), from the last step. In a hill town each person is drawn on it
  // through `drape`, set to the face they walk (Figures.drape); a balloon that gets away and the
  // birds keep heights of their own.
  private ground: Ground = FLAT;
  private readonly drape = new FaceDrape();
  // `probes` are the city's front doors and pavement furniture, which the vignettes read (cityprobes.ts),
  // and `vigLog` is the vignettes' test log (Vignettes).
  constructor(probes: StreetProbes | null = null, vigLog: ((line: string) => void) | null = null) {
    this.vig = new Vignettes(probes, vigLog);
    this.vig.adopt = (a) => this.adopt(a);
    this.clowns = new Clowns();
  }

  clear() { this.peds.length = 0; this.flocks.length = 0; this.vendorCount = 0; this.obstacles.length = 0; this.vig.clear(); this.clowns.clear(); }
  // A new city: nobody about, and the random stream from the city's seed.
  reset(seed: number, vigSeed = (seed ^ 0x5bd1e995) >>> 0) { this.clear(); this.rng.s = seed >>> 0; this.vig.reset(vigSeed >>> 0); this.clowns.reset(); }
  // (Those crossing are kept too, each by their place in peds: the truck's next step reads them,
  // life.ts truckStop, before the crowd steps again.)
  save() { return { rng: this.rng.s, peds: this.peds, flocks: this.flocks, vendors: this.vendorCount, vig: this.vig.save(), cl: this.clowns.save(), cx: [...this.crossers], cp: this.crosserPeds.map((p) => this.peds.indexOf(p)) }; }
  load(o: ReturnType<Crowd["save"]>) {
    this.rng.s = o.rng; this.peds = o.peds; this.flocks = o.flocks; this.vendorCount = o.vendors;
    this.crossers.length = 0; this.crossers.push(...o.cx); this.crosserPeds.length = 0; this.crosserPeds.push(...o.cp.map((i) => this.peds[i]));
    this.vig.load(o.vig); this.clowns.load(o.cl);
    this.obstacles.length = 0;
    for (const p of this.peds) this.obstacles.push(pedObstacle(p));
    this.obstacles.push(...this.vig.obstacles);
    this.clownAt = this.obstacles.length;
    this.obstacles.push(...this.clowns.obstacles);
  }
  // The clowns where they are now (stepped after the rest of street life, life.ts): in place of
  // where they were, at the end of the obstacles, for the truck to wait for.
  private clownAt = 0;
  refreshClowns() { this.obstacles.length = Math.min(this.clownAt, this.obstacles.length); this.obstacles.push(...this.clowns.obstacles); }

  // Those on foot about (the clowns look for whoever holds the truck up among them).
  get people(): readonly Ped[] { return this.peds; }
  // Whoever the clowns came for (their cid), taken out of the town as they lift them; or null if gone.
  takePed(cid: number): Ped | null {
    const i = this.peds.findIndex((p) => p.cid === cid);
    if (i < 0) return null;
    const p = this.peds[i];
    if (p.kind === "vendor" || p.kind === "musician") this.vendorCount--;
    // (Their circle goes from the obstacles too, which hold the peds first, in order: life.ts
    // truckStop reads each one's flags by its place there before the crowd steps again.)
    this.peds.splice(i, 1);
    if (i < this.clownAt) { this.obstacles.splice(i, 1); this.clownAt--; }
    // (Their crossing goes too, as a guard. The crowd stops walking someone once the clowns hold
    // them, so by the time the clowns lift them they are normally no longer crossing.)
    const c = this.crosserPeds.indexOf(p);
    if (c >= 0) { this.crosserPeds.splice(c, 1); this.crossers.splice(c * 4, 4); }
    return p;
  }

  // Someone a vignette is done with, walking on as one of the crowd.
  adopt(a: Adopt) {
    const G = this.G;
    if (!G || sideFace(G, a.bx, a.bz, a.side) < 0) return;
    const p: Ped = {
      kind: a.dog !== undefined ? "dog" : "walk", bx: a.bx, bz: a.bz, side: a.side, a: a.a, dir: a.dir, n: a.n,
      speed: a.speed ?? 1.2, phase: this.rnd() * 10, state: "walk", crossA: 0, crossLen: 16, waitT: 0,
      shirt: a.shirt, pants: a.pants, skin: a.skin, hair: a.hair, x: 0, z: 0, h: 0, px: 0, pz: 0, ph: 0, pphase: 0,
      dog: a.dog !== undefined ? newDog(a.dog) : null, balloon: null,
      s: a.s, hat: a.hat, umbrella: a.umbrella, cup: a.cup,
    };
    // (Round the corner first if handed over past the end of the side.)
    const f = faceOf(G, p);
    if (p.dir > 0 && p.a > faceCorner(G, f, p.n)[0]) this.turnCorner(G, p);
    else if (p.dir < 0 && p.a < faceCorner(G, G.prevFace(f), p.n)[1]) this.turnCorner(G, p);
    this.settle(G, p);
    p.pphase = p.phase - p.speed * SIM_DT;   // (They are walking already, so they are not drawn standing this step.)
    if (p.dog) p.dog.pphase = p.dog.phase - p.speed * SIM_DT * DOG_STRIDE;
    this.peds.push(p);
  }

  // One fixed step (the journey's), around `focus`; `prs` are the signals the truck has held.
  step(plan: CityPlan, simTime: number, prs: SignalPreempt[], focus: { x: number; z: number }, truck: Obstacle[], more: CrowdMore = { cars: [], parked: null, busy: new Set() }) {
    const dt = SIM_DT, G = this.G = plan.graph;
    this.ground = plan.decks;
    this.hour = more.hour ?? 12.5;
    for (const p of this.peds) { p.px = p.x; p.pz = p.z; p.ph = p.h; p.pphase = p.phase; if (p.balloon) p.balloon.py = p.balloon.y; if (p.dog) { p.dog.plead = p.dog.lead; p.dog.ph = p.dog.h; p.dog.pphase = p.dog.phase; } }
    for (const f of this.flocks) f.pa = f.a;
    // (In a town with a waterfall the air is clear past PED_DESPAWN (longday.ts FALLS_HAZE), so whoever
    // the truck can see that far off stays until out of its sight, and is not counted among those wanted.)
    const eye = plan.hasFalls ? more.eye : undefined;
    let kept = 0;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i], far = !p.cast && Math.hypot(p.x - focus.x, p.z - focus.z) > PED_DESPAWN, seen = far && !!eye && !outOfSight(G, eye, p.x, p.z);
      // (A runaway balloon is gone from sight after 20 s; its chaser walks on.)
      if (p.balloon?.free && p.balloon.t > 20) p.balloon = null;
      if (far && !seen) {
        if (p.kind === "vendor" || p.kind === "musician") this.vendorCount--;
        this.peds.splice(i, 1);
      } else if (seen) kept++;
    }
    for (const c of more.pedCast ?? []) this.place(plan, c);
    const d = districtAt(plan, focus.x, focus.z);
    const want = plan.flown ? PED_DECKS : d === "downtown" ? 26 : d === "commercial" ? 20 : d === "park" ? 14 : d === "residential" ? 10 : 5;
    for (let k = 0; k < 3 && this.peds.length - kept < want; k++) this.spawn(plan, focus, more.eye, more.truckY);
    this.obstacles.length = 0;
    this.truckPath = more.truckPath ?? null; this.truckYieldsAt = more.truckYieldsAt ?? -1;
    this.carsClear = more.carsClear ?? null; this.cars = more.cars;
    this.crossers.length = 0; this.crosserPeds.length = 0; this.waiters.length = 0;
    for (const p of this.peds) if (p.cid === undefined) this.walk(G, p, dt, plan, simTime, prs, truck);
    for (const p of this.peds) this.obstacles.push(pedObstacle(p));
    if (!plan.flown) this.vig.step({ plan, simTime, prs, focus, truck, cars: more.cars, parked: more.parked, busy: more.busy, eye: more.eye, peds: this.peds.map((p) => ({ x: p.x, z: p.z, run: p.kind === "jog" || p.kind === "chase" })), hour: this.hour, glowAt: more.glowAt, cast: more.vigCast, ticketCast: more.ticketCast, way: more.truckPath });
    this.obstacles.push(...this.vig.obstacles);
    this.clownAt = this.obstacles.length;
    this.obstacles.push(...this.clowns.obstacles);   // (the clowns as last stepped: life.ts steps them after traffic, then refreshClowns)
    this.updateFlocks(dt, plan, more.eye ?? focus);   // (the birds: round the truck, out of town too)
  }

  // ---- pedestrians --------------------------------------------------------------------------
  private spawn(plan: CityPlan, focus: { x: number; z: number }, eye?: { x: number; z: number; h: number }, truckY?: number) {
    const r = this.rnd, ang = r() * Math.PI * 2, dist = PED_SPAWN[0] + r() * (PED_SPAWN[1] - PED_SPAWN[0]);
    const wx = focus.x + Math.cos(ang) * dist, wz = focus.z + Math.sin(ang) * dist;
    const G = plan.graph, B = blockNear(G, wx, wz);
    if (!B || (truckY !== undefined && Math.abs(plan.decks.blockBase(B.id) - truckY) > PED_LEVEL && r() < PED_ELSEWHERE)) return;
    const bx = B.kx, bz = B.kz, district = plan.district(bx, bz);
    if (district === "industrial" && r() < 0.6) return;
    // (The Victorian city and the whimsy one: nobody jogs, no coffee in paper cups, and children about.)
    const vic = plan.style.theme?.id === "victorian", wh = plan.style.theme?.id === "whimsy" || plan.style.theme?.id === "scifi";   // (Overpost as the whimsy town)
    let kind: PedKind = r() < (district === "park" ? 0.4 : 0.14) ? (vic || wh ? "walk" : "jog") : r() < 0.15 ? "dog" : "walk";
    const fixed = !plan.flown && (district === "downtown" || district === "commercial") && this.vendorCount < 2 && r() < 0.08;   // (Overpost's carts and horns are its knots': city-scifi/life.ts)
    if (fixed) kind = r() < 0.55 ? "vendor" : "musician";
    else if (!this.peds.some((p) => p.kind === "chase") && r() < 0.04) kind = "chase";
    const dir: 1 | -1 = r() < 0.5 ? 1 : -1;
    const side = Math.floor(r() * B.sides.length), f = B.sides[side], a0 = G.faceA0(f) + 4, a1 = G.faceA1(f) - 4;   // (4 m clear of the corners)
    if (plan.flown && this.noWalk(plan, f)) return;
    const p = this.person(r, plan, district, kind, bx, bz, side, a0 + r() * Math.max(0, a1 - a0), dir);
    this.settle(G, p);
    if (Math.hypot(p.x - focus.x, p.z - focus.z) < PED_SPAWN[0] - 5) return;
    if (eye && !outOfSight(G, eye, p.x, p.z) && !(plan.flown && Math.hypot(p.x - eye.x, p.z - eye.z) > PED_HAZE)) return;   // (not where it would be seen appearing)
    this.add(p);
  }
  // A person of kind `kind` at (bx, bz, side, a) walking way `dir`, the rest drawn from `r`: their
  // pace, clothes, dog or balloon, and what they carry for the weather and the hour.
  private person(r: () => number, plan: CityPlan, district: string, kind: PedKind, bx: number, bz: number, side: number, a: number, dir: 1 | -1): Ped {
    const fixed = kind === "vendor" || kind === "musician", vic = plan.style.theme?.id === "victorian", wh = plan.style.theme?.id === "whimsy" || plan.style.theme?.id === "scifi";
    const p: Ped = {
      kind, bx, bz, side, a, dir, n: fixed ? -2.0 : this.lane(plan, dir, sideFace(plan.graph, bx, bz, side), a, PED_BY + PED_AHEAD[1]),
      speed: kind === "jog" ? 2.8 + r() * 0.6 : kind === "chase" ? 3.0 : 1.1 + r() * 0.35, phase: r() * 10,
      state: fixed ? "wait" : "walk", crossA: 0, crossLen: 16, waitT: 0,
      shirt: kind === "jog" ? pick(r, [0xff5722, 0x00bcd4, 0xcddc39, 0xe91e63]) : pick(r, SHIRTS), pants: pick(r, PANTS), skin: pick(r, SKINS), hair: pick(r, HAIRS),
      x: 0, z: 0, h: 0, px: 0, pz: 0, ph: 0, pphase: 0, dog: null, balloon: null,
    };
    // A dog walker's dog: often Belle (small, fluffy and cream, with tan floppy ears and a collar).
    if (kind === "dog") p.dog = newDog(r() < 0.45 ? BELLE : pick(r, [0x8a5a3a, 0x222222, 0xc8a060, 0xeeeeee]));
    if (kind === "chase") p.balloon = { x: 0, y: 2.2, z: 0, free: false, t: 0, py: 2.2 };
    // (In the Victorian city the seller is a costermonger in corduroy and a cap, and the fiddler
    // wears a dark jacket: drawPed dresses them in these colours.)
    if (kind === "vendor") { p.shirt = vic ? 0x5a4a34 : 0xffffff; p.pants = vic ? 0x4a4032 : 0x2c3e50; }
    if (kind === "musician" && vic) p.shirt = pick(r, [0x2a2a30, 0x3a3226, 0x4a4236]);
    // In the rain, umbrellas; first thing in the morning, coffee. In the Victorian city, dark
    // umbrellas, parasols in the sun, and children about.
    const wm = weatherMix(plan.climate?.weather ?? "clear");
    if ((kind === "walk" || kind === "dog") && wm.rain > 0.3 && r() < 0.65) p.umbrella = pick(r, vic ? VIC_UMBRELLAS : UMBRELLAS);
    else if (vic) {
      const hr = this.hour, season = plan.climate?.season ?? "summer";
      if (kind === "walk" && wm.cloud < 0.6 && hr >= 10 && hr < 18 && season !== "winter" && r() < 0.5) p.parasol = pick(r, VIC_PARASOLS);
      if (kind === "walk" && r() < 0.12) { p.s = 0.62; p.speed = 1.0 + r() * 0.3; }
    } else if (wh) { if (kind === "walk" && r() < 0.12) { p.s = 0.62; p.speed = 1.0 + r() * 0.3; } }
    else if (kind === "walk" && district !== "park" && district !== "residential") { const hr = this.hour; if (hr >= 6.5 && hr < 10 && r() < 0.35) p.cup = true; }
    return p;
  }
  // The line someone walks along a pavement, in from its back: on face f, `a` m along it, looking `ahead` m on.
  private lane(plan: CityPlan, dir: 1 | -1, f: number, a: number, ahead: number) {
    if (!plan.flown) return dir > 0 ? -0.65 : -1.1;
    return deckIn(Math.max(PED_OUT, frontAt(plan.flown, f, a - (dir > 0 ? PED_BY : ahead), a + (dir > 0 ? ahead : PED_BY)) - PED_WALLS[dir > 0 ? 0 : 1]));
  }
  // Whether side f of a flown town's block has no way along it between the railing and the buildings: a dock's yard, or a wing beside one.
  private noWalk(plan: CityPlan, f: number) { return frontAt(plan.flown!, f, 10, 50) < PED_OUT + PED_WALLS[0] - 0.1; }
  private add(p: Ped) {
    if (p.kind === "vendor" || p.kind === "musician") this.vendorCount++;
    this.peds.push(p);
  }
  // A person the visit's cast places (life.ts placeCast), drawn from their own seed as spawn draws
  // from the crowd's stream. It throws when the town has no such person or the place is not a
  // block side.
  place(plan: CityPlan, d: PedPlace) {
    const G = plan.graph, B = G.block(d.bx, d.bz), where = `cast person ${d.k} at ${d.bx},${d.bz} side ${d.side}`;
    if (!PED_KINDS.includes(d.k)) throw new Error(`${where}: no such kind (crowd.ts PedKind)`);
    if (!B) throw new Error(`${where}: no such block`);
    if (!(Number.isInteger(d.side) && d.side >= 0 && d.side < B.sides.length)) throw new Error(`${where}: the block has sides 0 to ${B.sides.length - 1}`);
    const district = plan.district(d.bx, d.bz), theme = plan.style.theme?.id, fixed = d.k === "vendor" || d.k === "musician";
    if (d.k === "jog" && (theme === "victorian" || theme === "whimsy")) throw new Error(`${where}: nobody jogs in the ${theme} town`);
    if (fixed && district !== "downtown" && district !== "commercial") throw new Error(`${where}: a ${d.k} stands only downtown or in a commercial district, not ${district}`);
    if (fixed && (d.waiting || d.script)) throw new Error(`${where}: a ${d.k} keeps their pitch, and neither waits to cross nor follows a script`);
    const f = B.sides[d.side], A0 = G.faceA0(f), A1 = G.faceA1(f), a = d.a === undefined ? (A0 + A1) / 2 : A0 + d.a;
    if (a < A0 || a > A1) throw new Error(`${where}: ${d.a} m along a side ${(A1 - A0).toFixed(1)} m long`);
    const p = this.person(new Rng(d.seed).next, plan, district, d.k, d.bx, d.bz, d.side, a, d.dir);
    p.cast = true;
    if (d.script) { p.script = d.script; p.si = 0; }
    if (d.waiting) { p.a = d.dir > 0 ? faceCorner(G, f, p.n)[0] : faceCorner(G, G.prevFace(f), p.n)[1]; p.state = "wait"; p.waitT = 0; }
    this.settle(G, p);
    this.add(p);
  }

  // This poses someone new where they stand, and sets their last step's pose to the same.
  private settle(G: CityGraph, p: Ped) {
    this.pose(G, p);
    p.px = p.x; p.pz = p.z; p.ph = p.h; p.pphase = p.phase;
    if (p.dog) { const d = p.dog; d.lead = d.plead = d.h = d.ph = p.h; d.phase = d.pphase = p.phase * DOG_STRIDE; }
  }
  private pose(G: CityGraph, p: Ped) {
    const q = G.facePt(faceOf(G, p), p.a, p.n, _pt), h = q.h;
    p.x = q.x; p.z = q.z;
    p.h = p.dir > 0 ? h : h + Math.PI;
    if (p.kind === "vendor" || p.kind === "musician") p.h = h + Math.PI / 2;   // facing the street
  }

  private truckPath: CrowdMore["truckPath"] = null;
  private carsClear: CrowdMore["carsClear"] | null = null;
  private cars: Obstacle[] = [];   // (the vehicles' circles, as last stepped)
  // Those crossing the road now, for traffic to give way to: where each is and where the crossing
  // ends, on the crosswalk line (x, z, x1, z1 each).
  readonly crossers: number[] = [];
  readonly crosserPeds: Ped[] = [];   // (Each of these is the one crossing at the same place in crossers.)
  // Those waiting at the kerb of an all-way stop to cross, for the cars stopped there to let them go
  // first in turn: where each stands, where their crossing ends, and how long they have waited
  // (x, z, x1, z1, t each).
  readonly waiters: number[] = [];
  private truckYieldsAt = -1;   // (the all-way stop the truck stands at letting those waiting go first, or -1)
  // Whether the truck, driving on, comes within `reach` m (of its body's middle line) of any of the
  // first `n` points of `pts` (x, z pairs) in the next `secs` s: from where it is to where it would
  // get to by then on its path, at its speed but no less than `vMin` (it may be pulling away).
  private truckSweeps(pts: number[], n: number, secs: number, vMin: number, reach: number): boolean {
    const T = this.truckPath;
    if (!T) return false;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < n; k++) { x0 = Math.min(x0, pts[2 * k]); x1 = Math.max(x1, pts[2 * k]); z0 = Math.min(z0, pts[2 * k + 1]); z1 = Math.max(z1, pts[2 * k + 1]); }
    // (Its body at each place it will be, from its rear to its nose along its heading there: on a
    // turn its nose swings out wide of the path its rear wheels follow.)
    const s1 = Math.min(T.path.length, T.s + Math.max(T.v, vMin) * secs), m = reach + T.front + 16;
    // (A tractor's: the cab along its heading, and its trailer from the kingpin at its own angle,
    // as it swings behind, pulling out of a bay or round a corner, as it is now.)
    const trailer = T.fw !== undefined;
    for (let s = T.s; s <= s1; s += 1) {
      T.path.peek(s, _tq);
      if (_tq.x < x0 - m || _tq.x > x1 + m || _tq.z < z0 - m || _tq.z > z1 + m) continue;
      const fx = Math.cos(_tq.h), fz = -Math.sin(_tq.h), rear = trailer ? T.fw! - 1.5 : T.rear;
      const th = _tq.h + (T.yaw ?? 0), tx = Math.cos(th), tz = -Math.sin(th), kx = _tq.x + fx * (T.fw ?? 0), kz = _tq.z + fz * (T.fw ?? 0);
      for (let k = 0; k < n; k++) {
        const dx = pts[2 * k] - _tq.x, dz = pts[2 * k + 1] - _tq.z, a = Math.max(rear, Math.min(T.front, dx * fx + dz * fz));
        if (Math.hypot(dx - fx * a, dz - fz * a) < reach) return true;
        if (!trailer) continue;
        const ex = pts[2 * k] - kx, ez = pts[2 * k + 1] - kz, b = Math.max(TRAILER.rear, Math.min(TRAILER.front, ex * tx + ez * tz));
        if (Math.hypot(ex - tx * b, ez - tz * b) < reach) return true;
      }
    }
    return false;
  }
  // Whether the truck comes over the crosswalk p is about to take (`len` m of it, from p's spot at
  // the kerb) before p could be across.
  private truckCrossing(G: CityGraph, p: Ped, len: number): boolean {
    if (!this.truckPath) return false;
    const f = faceOf(G, p), pts = this.sweepPts;
    let n = 0;
    for (let t = 0; t <= len && n < 32; t += 1.5, n++) { const q = G.facePt(f, p.a + p.dir * t, 1.7, _pt); pts[2 * n] = q.x; pts[2 * n + 1] = q.z; }
    return this.truckSweeps(pts, n, len / p.speed + 3, 6, 1.25 + 1.2);
  }
  // p's pace this step with the truck coming over its way (walking or crossing): it waits short of
  // the truck's way (2 m on, along its line), or, in it, hurries on out (above its own pace), as the
  // truck moves now (a truck standing, waiting for them as it does for those crossing in its way,
  // they walk on past).
  // Whether p, at the kerb, has a gap in the traffic to cross `len` m: no vehicle coming over the
  // crosswalk within the time it takes them to get out to the middle of it, and a little more.
  private gapToCross(G: CityGraph, p: Ped, len: number): boolean {
    if (!this.carsClear) return true;
    const f = faceOf(G, p), a = G.facePt(f, p.a, 1.7, _pt), x0 = a.x, z0 = a.z, b = G.facePt(f, p.a + p.dir * len, 1.7, _pt);
    return this.carsClear(x0, z0, b.x, b.z, len / 2 / p.speed + 2.5);
  }
  private truckPace(G: CityGraph, f: number, p: Ped, truck: Obstacle[]): number {
    // (Only near enough to be reached: within the truck's length and 2.5 s of travel, and the reach.)
    const T = this.truckPath, o = truck[0], pts = this.sweepPts;
    if (!T || !o) return p.speed;
    const R = T.front - T.rear + Math.max(T.v, 1) * 2.5 + 3;
    if (Math.abs(o.x - p.x) > R || Math.abs(o.z - p.z) > R) return p.speed;
    pts[0] = p.x; pts[1] = p.z;
    if (this.truckSweeps(pts, 1, 2.5, 0, 1.25 + 1.0)) {
      // (In its way: out of it, forward or back, whichever is clear of it sooner.)
      const hurry = Math.max(p.speed, 2.6);
      if (p.state !== "cross") return hurry;
      const fwd = G.facePt(f, p.a + p.dir * 2.5, p.n, _pt); pts[0] = fwd.x; pts[1] = fwd.z;
      if (!this.truckSweeps(pts, 1, 2.5, 0, 1.25 + 1.0)) return hurry;
      const back = G.facePt(f, p.a - p.dir * 2.5, p.n, _pt); pts[0] = back.x; pts[1] = back.z;
      return this.truckSweeps(pts, 1, 2.5, 0, 1.25 + 1.0) ? hurry : -hurry;
    }
    const q = G.facePt(f, p.a + p.dir * 2, p.n, _pt);
    pts[0] = q.x; pts[1] = q.z;
    // (Held up by the truck as it is by them, its trailer swung across the pavement before them, say:
    // they wait, and turn back after a while (walk); held so for good, the clowns come, clowns.ts.)
    p.onTruck = this.truckSweeps(pts, 1, 2.5, 0, 1.25 + 1.2);
    return p.onTruck ? 0 : p.speed;
  }
  private sweepPts: number[] = new Array(64).fill(0);

  private walk(G: CityGraph, p: Ped, dt: number, plan: CityPlan, simTime: number, prs: SignalPreempt[], truck: Obstacle[]) {
    p.onTruck = false;
    if (p.kind === "vendor" || p.kind === "musician") {
      // (Set up where the truck is to come over the pavement, into a driveway or out of one: they
      // move their pitch along out of its way.)
      const here = this.sweepPts; here[0] = p.x; here[1] = p.z;
      // (Not past 4 m short of the corner: there they turn and go the other way along.)
      // (Or close by the truck, or the way it backs into a bay: reversing it waits for anyone in that,
      // life.ts reverseBlocked.)
      if (this.truckSweeps(here, 1, 3, 3.5, 1.25 + 1.6) || truck.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 1.6)) {
        const f = faceOf(G, p), a0 = G.faceA0(f) + 4, a1 = G.faceA1(f) - 4;
        p.a += p.dir * 1.0 * dt;
        // (At the corner they turn back.)
        if (p.a < a0 || p.a > a1) { p.a = Math.min(a1, Math.max(a0, p.a)); p.dir = p.dir > 0 ? -1 : 1; }
      }
      p.phase += dt; this.pose(G, p); return;
    }
    const f = faceOf(G, p), kerb = G.streets[f >> 1].kerb, fwd = p.dir > 0;
    // The corner ahead: where this walkway line meets the next side's (or the last side's).
    const corner = fwd ? faceCorner(G, f, p.n)[0] : faceCorner(G, G.prevFace(f), p.n)[1];
    if (p.state === "walk") {
      // Wait for the truck if it's across the sidewalk just ahead.
      const fx = Math.cos(p.h), fz = -Math.sin(p.h);
      // (In a flown town, someone the ship has come over, or in the way it will back into its bay, walks
      // on out of it: the ship waits for them, and they would wait for it.)
      const inIt = plan.flown && truck.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + (o.sweep ? 0.95 : 0.4));
      const blocked = !inIt && truck.some((o) => { const rx = o.x - p.x, rz = o.z - p.z, al = rx * fx + rz * fz; return al > 0 && al < o.r + 1.2 && Math.abs(rx * -fz + rz * fx) < o.r + 0.4; });
      // Round a vignette on the pavement (to whichever side of it there is room), or wait.
      let nT = this.lane(plan, p.dir, f, p.a, PED_BY + Math.min(p.speed * PED_AHEAD[0], PED_AHEAD[1])), held = false;
      const fp = this.vig.blocker(p.bx, p.bz, p.side, p.a, p.dir);
      if (fp && fp[3] > nT - 0.35 && fp[2] < nT + 0.35) {
        const inner = fp[3] + 0.4, outer = fp[2] - 0.4;
        if (inner <= -0.2 && (outer < 0.1 - kerb || Math.abs(inner - nT) < Math.abs(outer - nT))) nT = inner;
        else if (outer >= 0.1 - kerb) nT = outer;
        else { const gap = p.dir > 0 ? fp[0] - p.a : p.a - fp[1]; held = gap > 0 && gap < 1.2; }   // (They walk on out of one set down round them.)
      }
      // (The truck coming over the walkway, cutting a corner or turning in across it.)
      let sp = this.truckPace(G, f, p, truck);
      // (Out of its way back the way they came: turned round, not stepping backwards.)
      if (sp < 0) { p.dir = p.dir > 0 ? -1 : 1; sp = -sp; }
      if (!blocked && !held) { p.a += p.dir * sp * dt; p.phase += sp * dt; }
      // (Held up a while, by the truck standing across the pavement or swinging over it, or by a
      // vignette that fills the pavement: they turn back and go another way. The truck may be waiting
      // on them, and the vignette stays for minutes.)
      p.waitT = blocked || held || sp === 0 ? p.waitT + dt : 0;
      if (p.waitT > 4) { p.dir = p.dir > 0 ? -1 : 1; p.waitT = 0; }
      p.n += (nT - p.n) * Math.min(1, dt * (plan.flown ? Math.max(2, 1.4 * p.speed) : 2));
      // (The corner ahead the way they face now: turned round, it's the one behind them before.)
      const cn = (p.dir > 0) === fwd ? corner : p.dir > 0 ? faceCorner(G, f, p.n)[0] : faceCorner(G, G.prevFace(f), p.n)[1];
      if ((p.dir > 0 && p.a >= cn) || (p.dir < 0 && p.a <= cn)) {
        p.a = cn;
        const sc = p.script && p.si! < p.script.length ? p.script[p.si!++] : null;   // (a cast person's script, which draws nothing)
        // (In a flown town they stay on their own block: nothing crosses the gap to the next deck. Round a corner from a dock's yard they turn back.)
        if (sc ? sc === "cross" : this.rnd() < 0.35 && p.kind !== "chase" && !plan.flown) { p.state = "wait"; p.waitT = 0; }
        else if (plan.flown && this.noWalk(plan, p.dir > 0 ? G.nextFace(f) : G.prevFace(f))) p.dir = p.dir > 0 ? -1 : 1;
        else this.turnCorner(G, p);
      }
    } else if (p.state === "wait") {
      // At the kerb: cross with the parallel traffic's green, unless the truck is right there.
      p.waitT += dt;
      // (Standing in the truck's way, where it will swing round the corner: they step off along the
      // pavement, back the way they came, out of it.)
      const here = this.sweepPts; here[0] = p.x; here[1] = p.z;
      // (As far ahead as the truck, stopped, looks for anyone in its way: else each waits on the other.)
      if (this.truckSweeps(here, 1, 3, 3.5, 1.25 + 1.0)) { p.state = "walk"; p.dir = fwd ? -1 : 1; p.waitT = 0; this.pose(G, p); return; }
      const sg = crossSignal(G, f, fwd), cr = crossing(G, f, fwd);
      const green = signalState(sg.node, sg.phase, simTime, plan.seed, prs) === "green";
      // (Nor if the truck is to come over the crosswalk before they could be across.)
      // (Unless it stands at this all-way stop letting them go first.)
      // (Further off the faster it comes: 12 m, and the way it would go in CROSS_TRUCK_T s.)
      const near = 12 + Math.abs(this.truckPath?.v ?? 0) * CROSS_TRUCK_T;
      const yielded = this.truckYieldsAt === sg.node.id, clear = yielded || truck.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > near);
      // (Waiting at an all-way stop with nothing but the cars to wait for: their turn, for the cars
      // stopped there to let them go first: traffic.ts pedFirst. Not while the truck holds them
      // up, or the cars would wait on them as they wait on it.)
      if (cr && clear && sg.node.control === "stop") { const q = G.facePt(f, cr.a, 1.7, _pt); this.waiters.push(p.x, p.z, q.x, q.z, p.waitT); }
      if (!cr) { p.state = "walk"; this.turnCorner(G, p); }   // the edge of town: no crossing
      // (And no car about to come over it: at a light on their green too, as a car turning across
      // it may be; elsewhere they wait for a gap, and once they are out cars give way to them. They
      // look for it four times a second.)
      else if (green && clear && p.waitT > 0.8 && Math.floor(p.waitT * 4) !== Math.floor((p.waitT - dt) * 4) && (yielded || !this.truckCrossing(G, p, (cr.a - p.a) * p.dir)) && this.gapToCross(G, p, (cr.a - p.a) * p.dir)) {
        p.state = "cross"; p.crossA = p.a; p.crossN = cr.n; p.waitT = 0;
        p.crossLen = (cr.a - p.a) * p.dir;   // to the far corner's walkway
      }
      else if (p.waitT > 30) { p.state = "walk"; this.turnCorner(G, p); }
    } else {
      // Crossing: step out to the crosswalk line (n = 1.7), across, and back to the walkway.
      // (The truck coming through the crosswalk. Caught just off the kerb, they step back onto it
      // and wait again rather than run out across its lane.)
      let sp = this.truckPace(G, f, p, truck);
      if (sp > p.speed && (p.a - p.crossA) * p.dir < 1.6) sp = -sp;
      // (A vehicle right in front of them, going on over the crosswalk it had reached: they stop
      // short of it and let it by, as it goes on off the crossing.)
      if (sp > 0) {
        const fx = Math.cos(p.h), fz = -Math.sin(p.h);
        for (const o of this.cars) { const rx = o.x - p.x, rz = o.z - p.z, al = rx * fx + rz * fz; if (al > -0.3 && al < o.r + 1.4 && Math.abs(rx * -fz + rz * fx) < o.r + 0.7) { sp = 0; break; } }
      }
      // (Held up out in the road a while, by the truck or a vehicle that is itself waiting on them
      // or on the truck: they give the crossing up and step back to the kerb they set out from,
      // rather than stand waiting on it as it waits on them.)
      if (sp === 0) p.waitT += dt; else if (sp > 0) p.waitT = 0;
      if (p.waitT > 4) p.back = true;
      if (p.back) sp = -Math.max(p.speed, 1.4);
      // (Stepping back, they go no further back than where they set out from.)
      p.a += p.dir * sp * dt; p.phase += Math.abs(sp) * dt;
      if ((p.a - p.crossA) * p.dir <= 0) { p.a = p.crossA; p.n = -0.85; p.state = "wait"; p.waitT = 0; p.crossN = undefined; p.back = undefined; }
      const t = (p.a - p.crossA) * p.dir;
      const L = p.crossLen, nE = p.crossN ?? -0.85;
      if (t < L - 1.6) { const q = G.facePt(f, p.crossA + p.dir * (L - 1.6), 1.7, _pt); this.crossers.push(p.x, p.z, q.x, q.z); this.crosserPeds.push(p); }
      p.n = t < 1.6 ? -0.85 + (1.7 + 0.85) * (t / 1.6) : t > L - 1.6 ? 1.7 - (1.7 - nE) * ((t - (L - 1.6)) / 1.6) : 1.7;
      if (t >= L) {
        // Over: on along the side across, from its corner's walkway (as far on as this step went).
        const cr = crossing(G, f, fwd);
        if (cr) {
          const to = cr.to;
          Object.assign(p, faceRef(G, to));
          p.a = (fwd ? G.faceA0(to) - 0.85 : G.faceA1(to) + 0.85) + (t - L) * p.dir;
        }
        p.n = -0.85; p.state = "walk"; p.crossN = undefined;
      }
    }
    // The runaway balloon: just ahead of its chaser, until it gets away and floats up.
    if (p.balloon) {
      const bl = p.balloon; bl.t += dt;
      if (!bl.free && bl.t > 14) {
        bl.free = true; bl.t = 0; p.kind = "walk"; p.speed = 1.2;
        // (Off on its own, it keeps its height over the ground where it got away.)
        if (!this.ground.flat) { const g = this.ground.at(bl.x, bl.z); bl.y += g; bl.py += g; }
      }
      if (!bl.free) { const fx = Math.cos(p.h), fz = -Math.sin(p.h); bl.x = p.x + fx * 2.6; bl.z = p.z + fz * 2.6; bl.y = 2.1 + 0.25 * Math.sin(simTime * 3); }
      else { bl.y += dt * 1.6; bl.x += dt * 0.6; }
    }
    this.pose(G, p);
    if (p.dog) {
      // The dog trots behind. When its walker turns, it runs round them to its place, facing the way it runs.
      const d = p.dog, most = DOG_SWING * dt, turn = Math.max(-most, Math.min(most, angleDiff(p.h - d.lead)));
      d.lead += turn; d.h = d.lead - turn / most * Math.PI / 2;
      d.phase += (Math.abs(p.phase - p.pphase) + Math.abs(turn) * Math.hypot(DOG_BACK, DOG_SIDE)) * DOG_STRIDE;
    }
  }

  // Round the corner ahead onto the next side (walking with the block on the right) or the
  // last one, at the same distance out from the frontage.
  private turnCorner(G: CityGraph, p: Ped) {
    const f = faceOf(G, p);
    if (p.dir > 0) { const g = G.nextFace(f); p.side = G.sideOf(g); p.a = faceCorner(G, f, p.n)[1]; }
    else { const e = G.prevFace(f); p.side = G.sideOf(e); p.a = faceCorner(G, e, p.n)[0]; }
  }

  // ---- birds --------------------------------------------------------------------------------
  private updateFlocks(dt: number, plan: CityPlan, focus: { x: number; z: number }) {
    const gull = plan.style.id === "port" || plan.style.id === "coastal";
    this.flocks = this.flocks.filter((f) => Math.hypot(f.cx - focus.x, f.cz - focus.z) < 110);
    // (Gulls gather over the water when the shore is near: over the stretch of it nearest, a
    // little out to sea, lower, and wheeling tighter.)
    let shore: ReturnType<typeof nearestShore> | undefined;
    while (this.flocks.length < 3) {
      if (shore === undefined) shore = gull ? nearestShore(plan, focus, 130) : null;   // (only when one is wanted)
      const r = this.rnd, a = r() * Math.PI * 2, d = 25 + r() * 55;
      this.flocks.push({ cx: focus.x + Math.cos(a) * d, cz: focus.z + Math.sin(a) * d, y: 14 + r() * 10, r: 5 + r() * 7, w: (0.35 + r() * 0.3) * (r() < 0.5 ? 1 : -1), a: r() * 6, pa: 0, gull, n: 4 + Math.floor(r() * 4) });
      const f = this.flocks[this.flocks.length - 1]; f.pa = f.a;
      if (shore && r() < 0.7) {
        // (Only where it stays in range, or the next update drops it and another is drawn: flocks
        // jumping about every tick.)
        const out = 6 + r() * 26, along = (r() - 0.5) * 50, x = shore.x + shore.nx * out + shore.ex * along, z = shore.z + shore.nz * out + shore.ez * along;
        if (Math.hypot(x - focus.x, z - focus.z) < 100) { f.cx = x; f.cz = z; f.y = 8 + r() * 8; f.n += 2; }
      }
      if (!plan.ground.flat) {
        // (Over the highest ground under its circle, its middle and eight points round it, so a
        // circle that reaches over the next tier clears that tier's roofs. Between two points the
        // circle bulges out past their chord by 7.6% of its radius, about 1 m.)
        const gr = plan.ground, rr = f.r + 1.8;
        let top = gr.at(f.cx, f.cz);
        // (Off a sea cliff, over the road on top of it, so they wheel in view of the road.)
        if (shore && (f.cx - shore.x) * shore.nx + (f.cz - shore.z) * shore.nz > 0) top = Math.max(top, plan.shoreHeight(shore, shore.x, shore.z));
        for (let k = 0; k < 8; k++) top = Math.max(top, gr.at(f.cx + rr * Math.cos(k * Math.PI / 4), f.cz + rr * Math.sin(k * Math.PI / 4)));
        f.y += top;
      }
    }
    for (const f of this.flocks) f.a += f.w * dt;
  }

  // ---- drawing ------------------------------------------------------------------------------
  private box(x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, pitch: number, color: number) { this.F.box(x, y, z, sx, sy, sz, yaw, pitch, color); }

  // Draw everyone `alpha` of the way from the last step to this one, into the figures of `into`
  // (crowdview.ts); `time` drives tails and wings.
  draw(into: CrowdFigures, alpha: number, time: number, hour = 12.5) {
    this.time = time;
    const F = this.F = into.people, G = this.G, hill = !this.ground.flat;
    F.begin();
    for (const p of this.peds) {
      if (!F.room(CROWD_PERSON_MAX)) break;
      if (hill && G) F.drape = this.drape.set(this.ground, G, faceOf(G, p));
      // Drawn at the in-between pose: swap it in for the drawing, then put the step's pose back.
      const sx = p.x, sz = p.z, sh = p.h, sph = p.phase, b0 = p.balloon;
      const bsx = b0?.x ?? 0, bsy = b0?.y ?? 0, bsz = b0?.z ?? 0;
      p.x = p.px + (sx - p.px) * alpha; p.z = p.pz + (sz - p.pz) * alpha;
      p.h = p.ph + Math.atan2(Math.sin(sh - p.ph), Math.cos(sh - p.ph)) * alpha; p.phase = p.pphase + (sph - p.pphase) * alpha;
      const ddx = p.x - sx, ddz = p.z - sz;
      if (b0) { b0.x += ddx; b0.z += ddz; b0.y = b0.py + (bsy - b0.py) * alpha; }
      this.drawPed(p, p.state === "wait" || sph === p.pphase);
      if (p.dog) this.drawDog(p, p.dog, alpha);
      p.x = sx; p.z = sz; p.h = sh; p.phase = sph;
      if (b0) { b0.x = bsx; b0.y = bsy; b0.z = bsz; }
    }
    F.drape = null;
    this.drawFlocks(alpha);
    F.end_();
    this.vig.draw(into.vig, alpha, time, hour);
    this.clowns.draw(into.clowns, alpha, time);
  }

  // This draws p's dog a leash length behind p as drawn, and a little to one side.
  private drawDog(p: Ped, d: NonNullable<Ped["dog"]>, alpha: number) {
    const at = (a: number, b: number) => a + (b - a) * alpha, l = at(d.plead, d.lead), c = Math.cos(l), s = Math.sin(l);
    this.F.dog({ x: p.x - c * DOG_BACK - s * DOG_SIDE, z: p.z + s * DOG_BACK - c * DOG_SIDE, yaw: at(d.ph, d.h), phase: at(d.pphase, d.phase), gait: d.phase === d.pphase ? 0 : undefined, color: d.color, belle: d.color === BELLE, tail: this.time * 12 });
  }

  // `standing`: they took no step this time, waiting at the kerb or held up on their way.
  private drawPed(p: Ped, standing: boolean) {
    const F = this.F, moving = !standing && p.kind !== "vendor" && p.kind !== "musician";
    const run = p.kind === "jog" || p.kind === "chase", w = walkSwing(p.phase, run), s = p.s ?? 1;
    const h = p.h, fx = Math.cos(h), fz = -Math.sin(h), ct = (p.a - p.crossA) * p.dir;
    const inRoad = p.state === "cross" && ct > 1.2 && ct < p.crossLen - 1.2;
    const b: Body = {
      x: p.x, z: p.z, yaw: h, s, y: (inRoad ? 0.02 : CURB_H) + (moving ? w.bob * s : 0),
      legs: moving ? w.legs : [0, 0], arms: moving ? w.arms : [0, 0], lean: run ? 0.15 : 0,
      shirt: p.shirt, pants: p.pants, skin: p.skin, hair: p.hair, hat: p.hat, parasol: p.parasol,
      dress: FIG_STYLE.theme !== "victorian" ? undefined : p.kind === "vendor" ? "cap" : p.kind === "musician" ? "sack" : undefined,
    };
    if (moving) Object.assign(b, swingBody(w, s));
    else standIdle(b, this.time, (((p.shirt * 7 + p.pants * 13 + p.hair) >>> 0) % 997) * 0.37);
    if (p.kind === "musician") { const m = 0.9 + 0.25 * Math.sin(p.phase * 7); b.arms = [-m, m]; }
    if (p.kind === "vendor") { const m = 0.3 + 0.2 * Math.sin(p.phase * 1.3); b.arms = [-m, m]; }
    if (p.kind === "chase") b.arms = [0.96, 2.4];   // reaching for the string
    if (p.cid !== undefined) { const m = 2.6 + 0.25 * Math.sin(this.time * 9); b.arms = [m, m]; b.armOut = [0.3, 0.3]; b.legs = [0, 0]; b.shins = b.fore = null; }   // the clowns coming for them: arms up
    if (p.umbrella !== undefined) { b.arms = [b.arms![0], 0.55]; b.fore = [b.fore?.[0] ?? b.arms![0], 2.2]; }
    else if (p.cup) { b.arms = [b.arms![0], 0.35]; b.fore = [b.arms![0], 1.55]; }
    F.person(b);
    if (p.umbrella !== undefined) { const hd = F.handR; F.umbrella(hd[0] - fx * 0.05, F.head[1] + 0.42 * s, hd[2] - fz * 0.05, hd, p.umbrella, 0, h + Math.PI / 4); }
    else if (p.cup) { const hd = F.handR; F.box(hd[0], hd[1] + 0.06, hd[2], 0.07, 0.12, 0.07, 0, 0, 0xf4f0e8); F.box(hd[0], hd[1] + 0.13, hd[2], 0.075, 0.02, 0.075, 0, 0, 0x3a2a1e); }
    const vic = FIG_STYLE.theme === "victorian";
    if (p.kind === "musician" && vic) {   // a fiddle under the chin, and its bow
      const rx = Math.sin(h), rz = Math.cos(h), hd = F.head, bw = Math.sin(p.phase * 7) * 0.12;
      F.box(hd[0] + fx * 0.18 - rx * 0.12, hd[1] - 0.2, hd[2] + fz * 0.18 - rz * 0.12, 0.34, 0.05, 0.12, h + 0.5, 0.25, 0x7a3a1a);
      F.box(hd[0] + fx * 0.32 + rx * (0.05 + bw), hd[1] - 0.24, hd[2] + fz * 0.32 + rz * (0.05 + bw), 0.02, 0.02, 0.5, h, 0, 0xd8c8a0);
    } else if (p.kind === "musician" && FIG_STYLE.theme === "whimsy") tuba(this.F, p, b);
    else if (p.kind === "musician" && FIG_STYLE.theme === "scifi") plfHorn(this.F, p, b);
    else if (p.kind === "musician") this.box(p.x + fx * 0.25, b.y! + 0.86 + 0.25, p.z + fz * 0.25, 0.12, 0.3, 0.8, h + 0.7, 0, 0x8a5a2a);   // guitar
    if (p.kind === "vendor" && vic) this.barrow(p.x + fx * 1.0, p.z + fz * 1.0, h);
    else if (p.kind === "vendor" && FIG_STYLE.theme === "whimsy") flossCart(this.F, p.x + fx * 1.0, p.z + fz * 1.0, h);
    else if (p.kind === "vendor" && FIG_STYLE.theme === "scifi") plfCart(this.F, p.x + fx * 1.0, p.z + fz * 1.0, h);
    else if (p.kind === "vendor") {   // cart with an umbrella, between the vendor and the kerb
      const cx = p.x + fx * 1.0, cz = p.z + fz * 1.0;
      this.box(cx, 0.6 + CURB_H, cz, 0.9, 0.8, 1.6, h, 0, 0xd8dadc);
      this.box(cx, 1.05 + CURB_H, cz, 0.92, 0.1, 1.62, h, 0, 0xc0392b);
      this.box(cx, 1.6 + CURB_H, cz, 0.05, 1.1, 0.05, h, 0, 0x555555);
      this.box(cx, 2.15 + CURB_H, cz, 1.8, 0.1, 1.8, h, 0, 0xf2c200);
    }
    if (p.balloon) {
      const bl = p.balloon, dr = F.drape;
      if (bl.free) F.drape = null;   // (its own height: walk)
      if (FIG_STYLE.theme === "scifi") plfParcel(F, bl.x, bl.y, bl.z, 0.5, 0.4, 0.6, h * 0.5 + this.time, PLC.kraft);   // (a container that got away)
      else this.box(bl.x, bl.y, bl.z, 0.42, 0.5, 0.42, 0, 0, 0xe8202a);
      F.drape = dr;
      if (!bl.free) { const mx = (bl.x + p.x) / 2, mz = (bl.z + p.z) / 2; this.box(mx, (bl.y + 1.5) / 2, mz, 0.02, bl.y - 1.5, 0.02, 0, 0, 0xeeeeee); }
    }
  }

  // The Victorian city's street seller has a costermonger's barrow, centred on (x, z) with its
  // length across the heading h: a timber tray heaped with fruit on two big spoked wheels, its
  // shafts resting on a prop.
  private barrow(x: number, z: number, h: number) {
    const fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h), y = CURB_H, WOOD = 0x6a4a2c;
    const at = (f: number, r: number): [number, number] => [x + fx * f + rx * r, z + fz * f + rz * r];
    let [px, pz] = at(0, 0);
    this.box(px, y + 0.72, pz, 0.86, 0.08, 1.5, h, 0, WOOD);
    for (const f of [-0.42, 0.42]) { [px, pz] = at(f, 0); this.box(px, y + 0.82, pz, 0.04, 0.16, 1.5, h, 0, 0x5a3c22); }
    for (const f of [-0.47, 0.47]) { [px, pz] = at(f, 0.15); this.box(px, y + 0.36, pz, 0.05, 0.66, 0.66, h, 0, 0x3a2a1c); this.box(px, y + 0.36, pz, 0.06, 0.52, 0.08, h, 0, 0x8a6a44); this.box(px, y + 0.36, pz, 0.06, 0.08, 0.52, h, 0, 0x8a6a44); }
    for (const f of [-0.3, 0.3]) { [px, pz] = at(f, -1.0); this.box(px, y + 0.62, pz, 0.05, 0.05, 0.6, h, 0, WOOD); }
    [px, pz] = at(0, 0.62); this.box(px, y + 0.34, pz, 0.06, 0.68, 0.06, h, 0, WOOD);
    const FRUIT = [0xc0302a, 0xe88a20, 0x6a9a2a, 0xd8c040, 0x8a2a4a, 0xc0302a];
    for (let i = 0; i < 6; i++) { [px, pz] = at((i % 2) * 0.38 - 0.19, (Math.floor(i / 2) - 1) * 0.46); this.box(px, y + 0.84, pz, 0.34, 0.1, 0.4, h, 0, FRUIT[i]); }
  }

  private drawFlocks(alpha: number) {
    for (const f of this.flocks) for (let i = 0; i < f.n; i++) {
      if (!this.F.room(3)) break;
      const a = f.pa + (f.a - f.pa) * alpha + i * (Math.PI * 2 / f.n) * 0.35, rr = f.r + (i % 3) * 0.9;
      const x = f.cx + Math.cos(a) * rr, z = f.cz + Math.sin(a) * rr, y = f.y + Math.sin(a * 2 + i) * 0.8;
      const yaw = f.w > 0 ? Math.atan2(-Math.cos(a), -Math.sin(a)) : Math.atan2(Math.cos(a), Math.sin(a)), flap = Math.sin(this.time * 9 + i * 1.7) * 0.6;
      const body = f.gull ? 0xf2f2f0 : 0x7a7f88, wing = f.gull ? 0xe0e0e0 : 0x5a5f68;
      const rx = Math.sin(yaw), rz = Math.cos(yaw);
      this.box(x, y, z, 0.32, 0.12, 0.12, yaw, 0, body);
      for (const k of [-1, 1]) this.F.box(x + rx * k * 0.2, y + Math.sin(k * flap) * 0.1 * k, z + rz * k * 0.2, 0.16, 0.03, 0.38, yaw, 0, wing, k * flap);
    }
  }
}

// The whimsy busker's tuba: its coils round the chest, its bell up over the shoulder.
export function tuba(F: Figures, p: { x: number; z: number; h: number; s?: number; phase: number }, b: Body) {
  const h = p.h, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h), y = (b.y ?? CURB_H) + 0.86 * (p.s ?? 1), BRASS = 0xd4af37;
  const puff = 0.03 * Math.sin(p.phase * 3.5);
  F.box(p.x + fx * 0.22, y + 0.3, p.z + fz * 0.22, 0.14, 0.42 + puff, 0.42 + puff, h, 0, BRASS);
  F.box(p.x + fx * 0.22, y + 0.3, p.z + fz * 0.22, 0.15, 0.22, 0.22, h, 0, 0x8a6a1a);
  F.box(p.x + fx * 0.1 + rx * 0.28, y + 0.72, p.z + fz * 0.1 + rz * 0.28, 0.12, 0.4, 0.12, h, 0, BRASS, -0.3);
  F.box(p.x + fx * 0.02 + rx * 0.36, y + 0.98, p.z + fz * 0.02 + rz * 0.36, 0.5 + puff, 0.16, 0.5 + puff, h, 0, BRASS, -0.3);
}
// The whimsy seller's candy-floss cart, centred on (x, z) and its length across the heading h:
// a mint cart on two big wheels, a tub of pink floss on top, under a striped umbrella.
export function flossCart(F: Figures, x: number, z: number, h: number) {
  const fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h), y = CURB_H;
  F.box(x, y + 0.62, z, 0.8, 0.6, 1.4, h, 0, 0x5fd3a0);
  F.box(x, y + 0.94, z, 0.84, 0.06, 1.44, h, 0, 0xfff3dc);
  for (const k of [-1, 1]) F.box(x + rx * k * 0.74, y + 0.36, z + rz * k * 0.74, 0.62, 0.62, 0.06, h, 0, 0xd83a9a);
  F.box(x, y + 1.06, z, 0.5, 0.2, 0.5, h, 0, 0xfff3dc);
  for (const [a, r, d] of [[0.1, 0.06, 0.4], [-0.08, -0.12, 0.34], [0.02, 0.16, 0.3]]) F.box(x + fx * a + rx * r, y + 1.3, z + fz * a + rz * r, d, d * 0.8, d, h + a * 5, 0, 0xff9ec8);
  F.box(x - rx * 0.5, y + 1.7, z - rz * 0.5, 0.05, 1.6, 0.05, h, 0, 0x2a2440);
  const ux = x - rx * 0.5, uz = z - rz * 0.5, uy = y + 2.5;
  for (let i = 0; i < 6; i++) {
    const ang = h + i * Math.PI / 3, cx = Math.cos(ang), cz = -Math.sin(ang);
    F.box(ux + cx * 0.4, uy - 0.12, uz + cz * 0.4, 0.8, 0.04, 0.48, ang, -0.3, i % 2 ? 0xfff3dc : 0xe8333a);
  }
  F.box(ux, uy + 0.08, uz, 0.1, 0.1, 0.1, h, 0, 0xf2c230);
}

// Someone on foot as an obstacle: where they are, and how they are moving (this step's: their pose
// a step ago is saved with them, so a scrub sees the same). (Not a step faster than anyone runs:
// one put somewhere new, stepping off the kerb or round a corner, isn't moving that fast.)
function pedObstacle(p: { x: number; z: number; px: number; pz: number }): Obstacle {
  const vx = (p.x - p.px) / SIM_DT, vz = (p.z - p.pz) / SIM_DT, fast = Math.hypot(vx, vz) > 5;
  return { x: p.x, z: p.z, r: 0.4, vx: fast ? 0 : vx, vz: fast ? 0 : vz };
}
// The point of the town's shore (cityplan.ts CityPlan.shore) nearest (x, z) within `reach`, with the way
// out to sea and the way along it; or null.
function nearestShore(plan: CityPlan, p: { x: number; z: number }, reach: number) {
  let best: { x: number; z: number; nx: number; nz: number; ex: number; ez: number } | null = null, bd = reach;
  for (const e of plan.shore) {
    const dx = e.bx - e.ax, dz = e.bz - e.az, L2 = dx * dx + dz * dz;
    if (L2 < 1) continue;
    const t = Math.max(0, Math.min(1, ((p.x - e.ax) * dx + (p.z - e.az) * dz) / L2)), x = e.ax + dx * t, z = e.az + dz * t, d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; const L = Math.sqrt(L2); best = { x, z, nx: e.nx, nz: e.nz, ex: dx / L, ez: dz / L }; }
  }
  return best;
}
