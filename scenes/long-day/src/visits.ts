// The visit planner (docs/long-day-cities.md, "The visit planner"): which catalogue city each city
// of a journey is, and the country road the truck arrives by. A journey drives the world graph
// (world-roads.ts): from each city it takes one of that city's roads on to a neighbour. A pure
// function of the journey seed, the city's number and any visit specs the journey was given, worked
// out city by city from the first.
//
// The first city is any real one, entered by one of its roads as if from that road's far end.
// From each city the planner takes a road other than the one it came in by (never back the same
// way), to a city of another style (every road joins two), and among those it takes, in turn:
//   1. a storybook town when one is due, and no storybook town otherwise;
//   2. a city not among the last RECENT visited, if there is one;
//   3. the city whose onward roads lead to the most cities not visited lately (LOOKAHEAD visits
//      on), then the one visited fewest times so far, then the one longest since, then by hash.
// A storybook town comes due as the old rule had it: never in the first two cities nor within
// STORYBOOK_GAP cities of the last one, and past that with STORYBOOK_ODDS at each city; once due it
// stays due until the journey reaches one, and on the way it prefers a city next to one.
import { hash2 } from "./rng.ts";
import { DEBUG_STYLE } from "./debug.ts";
import { STORYBOOK_GAP, STORYBOOK_ODDS, STYLES } from "./styles.ts";
import type { CityStyle, StyleId } from "./styles.ts";
import type { CityHead } from "./cityfile.ts";
import { CATALOGUE } from "./world.ts";
import type { WorldRoad } from "./world.ts";
import { roadHead } from "./roadmap.ts";
import { WORLD_ROADS } from "./world-roads.ts";
import type { Season, WeatherKind } from "./climate.ts";
import type { TruckModel } from "./truckspec.ts";

export const RECENT = 8;   // visits before a city may come back (docs/long-day-cities.md, "The visit planner")
const LOOKAHEAD = 4;       // visits the planner looks ahead for fresh cities

let byStyle: Map<StyleId, CityHead[]> | null = null;
let byKey: Map<number, CityHead> | null = null;
let byId: Map<string, CityHead> | null = null;
function index() {
  if (!byStyle) {
    byStyle = new Map(); byKey = new Map(); byId = new Map();
    for (const F of CATALOGUE) {
      if (byKey.has(F.key)) throw new Error(`world.ts: ${F.id} and ${byKey.get(F.key)!.id} share key ${F.key}`);
      byKey.set(F.key, F); byId.set(F.id, F); byStyle.set(F.style, [...(byStyle.get(F.style) ?? []), F]);
    }
  }
  return { byStyle: byStyle!, byKey: byKey!, byId: byId! };
}
// The catalogue's cities of a style, the city a hash key belongs to, and the city with an id.
export const citiesOfStyle = (id: StyleId): readonly CityHead[] => index().byStyle.get(id) ?? [];
export const cityByKey = (key: number): CityHead | undefined => index().byKey.get(key);
export const cityById = (id: string): CityHead | undefined => index().byId.get(id);
// A gate's index in its city's gates (the graph's), by its id.
export const gateIndex = (F: CityHead, id: string) => F.gates.findIndex((g) => g?.id === id);

// A way along a road: the road, the city and gate it leaves from and the city and gate it arrives
// at (gate indexes), and whether it runs from the road's b end to its a end.
export interface RoadWay { road: WorldRoad; from: CityHead; out: number; to: CityHead; in: number; back: boolean }
let waysOut: Map<string, RoadWay[]> | null = null;
export function waysFrom(F: CityHead): readonly RoadWay[] {
  if (!waysOut) {
    waysOut = new Map();
    for (const r of WORLD_ROADS) {
      const A = cityById(r.a.city)!, B = cityById(r.b.city)!;
      const put = (w: RoadWay) => waysOut!.set(w.from.id, [...(waysOut!.get(w.from.id) ?? []), w]);
      put({ road: r, from: A, out: gateIndex(A, r.a.gate), to: B, in: gateIndex(B, r.b.gate), back: false });
      put({ road: r, from: B, out: gateIndex(B, r.b.gate), to: A, in: gateIndex(A, r.a.gate), back: true });
    }
  }
  return waysOut.get(F.id) ?? [];
}

// Visit N of a journey (docs/long-day-cities.md, "Visits"): its city, the way it arrives by (from visit N - 1's city;
// for the first, a way into it from a neighbour, as if driven), and its seeds. `jobs` chooses the
// stops, cargo and loads (journey.ts rand); `dressing` the traffic, pedestrians, parked cars and
// moored boats (life.ts, city.ts); `gags` the vignettes (crowd.ts); `drive` the events on the drive
// out (country.ts: oncoming cars, cattle, the weather along the road). The rest of what sets a
// visit up, its truck, season and weather, is the journey's (journey.ts), unless a spec gives it.
// `index`: the visit number its draws are keyed by (its own, unless a spec gives the one it was
// captured at); `clock`, the journey time its clock starts from (journey.ts JourneyState.clockBase).
export interface Visit { city: CityHead; arrive: RoadWay; index: number; jobs: number; dressing: number; gags: number; drive: number; spec: VisitSpec | null }
// What a test (or a debug define) gives for visit N, everything else coming from the journey seed
// (docs/long-day-cities.md, "Visits"): the city by id, the road it arrives by (by id: one into that
// city), the truck it starts in, its season, weather and snow on the ground, the freight it arrives
// with, the hour it arrives at, any of its seeds, and its stops. A visit given all of these plays
// the same whatever the journey's seed and wherever in the journey it comes (journey.ts
// captureSpecs writes them out for a visit that was drawn).
export interface VisitSpec {
  city?: string; arriveBy?: string; truck?: TruckModel; season?: Season; weather?: WeatherKind;
  snow?: boolean;   // (Whether snow lies, in winter. The seed draws it otherwise.)
  freight?: FreightSpec | "none";   // (It arrives with this, which the visit before picks up last.)
  hour?: number;    // (It arrives at this hour of day, and the clock runs on from there. The board's clock sets it otherwise.)
  jobs?: number; dressing?: number; gags?: number; drive?: number;
  index?: number;   // (Its draws are keyed by this visit number, which is its own otherwise.)
  clock?: number;   // (Its clock, which the lights and street life run on, starts from this journey time, which is its arrival otherwise.)
  stops?: StopBatch[];   // (The journey plans its stops from these batches in turn, and draws the rest once they run out.)
}
export interface FreightSpec { cargo: string; units: number; truck: TruckModel }
// One planning of the journey's stops (journey.ts planStops): the stops it adds, and the job
// counter and the two flags as it leaves them (a batch written by hand may leave these out).
export interface StopBatch { stops: StopSpec[]; counter?: number; noSwap?: boolean; intercity?: boolean }
// A stop: where (`at`: a site's name, or its block as "bx,bz"), and its cargo and units (a pickup
// or a drop), or the truck (a swap). `job`: the job it belongs to (by default the batch's counter).
export interface StopSpec { kind: "pickup" | "drop" | "swap" | "depart"; at?: string; cargo?: string; units?: number; truck?: TruckModel; job?: number }
// A journey's visits, planned city by city from the first as they are asked for: a pure function of
// the journey seed and the specs it was given (a test's, or captureSpecs's). A journey keeps its own
// (Journey's constructor); the functions below answer for a journey given no specs.
export class VisitPlan {
  private visits: Visit[] = [];
  count = new Map<string, number>(); last = new Map<string, number>(); lastStory = -Infinity; due = false;
  constructor(readonly seed: number, readonly specs: Record<number, VisitSpec> = {}) {}
  // Visit N.
  of(N: number): Visit {
    const P = this, seed = this.seed;
    while (P.visits.length <= N) {
      const n = P.visits.length, spec = P.specs[n] ?? null;
      let v = n === 0 ? firstVisit(seed) : nextVisit(seed, P, n);
      if (spec) { const w = spec.city ? specVisit(seed, n, spec, n ? P.visits[n - 1].city : null) : { city: v.city, arrive: v.arrive }; v = seeded(seed, n, w.city, w.arrive, spec); }
      P.visits.push(v);
      P.count.set(v.city.id, (P.count.get(v.city.id) ?? 0) + 1); P.last.set(v.city.id, n);
      if (STYLES[v.city.style].theme?.id === "storybook") { P.lastStory = n; P.due = false; }
    }
    return P.visits[N];
  }
  // City N's style: its catalogue city's.
  style(N: number): CityStyle { return STYLES[this.of(N).city.style]; }
  // City N's seed: its catalogue city's key.
  citySeed(N: number): number { return this.of(N).city.key; }
  prev(n: number) { return this.visits[n - 1]; }
}
// (The plans of journeys given no specs, by seed: a test or tool may ask after several seeds.)
const visitPlans = new Map<number, VisitPlan>();
function planOf(seed: number): VisitPlan {
  let P = visitPlans.get(seed);
  if (!P) { if (visitPlans.size > 4) visitPlans.clear(); P = new VisitPlan(seed); visitPlans.set(seed, P); }
  return P;
}
const pickOf = (seed: number, n: number, salt: number, len: number) => Math.floor(hash2(seed, n, 0x715a, salt) * len);

// A visit's seeds: as a spec gives them, else from the journey seed, the city's key and its number.
// (What a visit draws is keyed by these and `index` alone, never by the journey seed or the visit's
// number directly, so a spec giving them plays the visit the same anywhere.)
function seeded(seed: number, n: number, city: CityHead, arrive: RoadWay, spec: VisitSpec | null): Visit {
  const dressing = spec?.dressing ?? Math.floor(hash2(city.key, n, seed, 0x11fe) * 2 ** 32);
  const gags = spec?.gags ?? ((Math.floor(hash2(dressing, 2, 0, 0xc40d) * 2 ** 32) ^ 0x5bd1e995) >>> 0);
  return { city, arrive, index: spec?.index ?? n, jobs: spec?.jobs ?? seed, dressing, gags, drive: spec?.drive ?? seed, spec };
}
// (A spec's city and road: the road it names, else the one from the city before if they are
// neighbours, else any road into it, as for a first visit.)
function specVisit(seed: number, n: number, spec: VisitSpec, prev: CityHead | null): { city: CityHead; arrive: RoadWay } {
  const city = (spec.city && cityById(spec.city)) || null;
  if (!city) throw new Error(`visit ${n}: no catalogue city ${spec.city}`);
  const into = CATALOGUE.flatMap((F) => waysFrom(F).filter((w) => w.to === city));
  const named = spec.arriveBy ? into.find((w) => w.road.id === spec.arriveBy) : undefined;
  if (spec.arriveBy && !named) throw new Error(`visit ${n}: no road ${spec.arriveBy} into ${city.id}`);
  const arrive = named ?? into.find((w) => w.from === prev) ?? into[pickOf(seed, n, 2, into.length)] ?? debugWay(city, city, seed, n);
  return { city, arrive };
}

function firstVisit(seed: number): Visit {
  const real = CATALOGUE.filter((F) => STYLES[F.style].theme?.id !== "storybook" && (!DEBUG_STYLE || F.style === DEBUG_STYLE));
  const pool = real.length ? real : CATALOGUE.filter((F) => !DEBUG_STYLE || F.style === DEBUG_STYLE), city = pool[pickOf(seed, 0, 1, pool.length)];
  const into = DEBUG_STYLE ? [] : CATALOGUE.flatMap((F) => waysFrom(F).filter((w) => w.to === city));
  return seeded(seed, 0, city, into.length ? into[pickOf(seed, 0, 2, into.length)] : debugWay(city, city, seed, 0), null);
}
// (Under DEBUG_STYLE every city is of one style, so no road joins two in a row: a road made up
// between them, from a gate of one to a gate of the other facing another way.)
function debugWay(from: CityHead, to: CityHead, seed: number, n: number): RoadWay {
  const ins = to.gates.map((g, i) => [g, i] as const).filter(([g, i]) => g && i > 0), [gi, ii] = ins[pickOf(seed, n, 3, ins.length)] ?? [to.gates[0]!, 0];
  const outs = from.gates.map((g, i) => [g, i] as const).filter(([g, i]) => g && i > 0 && g.dir !== gi!.dir), [go, oi] = outs[pickOf(seed, n, 4, outs.length)] ?? [from.gates[0]!, 0];
  // (Along a catalogue road's map that turns the same way, driven whichever way does: its signs
  // name its own cities. A map into a freeway city's way in is drafted to arrive beside the freeway,
  // so it is driven only from that city.)
  const want = Math.round((((gi!.dir + 2) % 4) - go!.dir + 8) % 4), turnOf = (r: WorldRoad) => Math.round(((roadHead(r).end / (Math.PI / 2)) % 4 + 4) % 4);   // (the road runs straight on past gate b)
  const fwIn = (r: WorldRoad) => r.b.gate === "g0" && !!cityById(r.b.city)?.freeway;
  const fits = WORLD_ROADS.flatMap((r) => fwIn(r) ? [[r, true] as const] : [[r, false], [r, true]] as const).filter(([r, back]) => (back ? (4 - turnOf(r)) % 4 : turnOf(r)) === want);
  const [R, back] = fits[pickOf(seed, n, 6, fits.length)] ?? [WORLD_ROADS.find((r) => !fwIn(r))!, false];
  return { road: { ...R, id: `debug-${n}`, map: R.map ?? R.id, a: { city: from.id, gate: go!.id }, b: { city: to.id, gate: gi!.id } }, from, out: oi, to, in: ii, back };
}

function nextVisit(seed: number, P: VisitPlan, n: number): Visit {
  const cur = P.prev(n), story = (F: CityHead) => STYLES[F.style].theme?.id === "storybook";
  if (DEBUG_STYLE) {
    const same = citiesOfStyle(DEBUG_STYLE as StyleId).filter((F) => F !== cur.city);
    const to = same.length ? same[pickOf(seed, n, 5, same.length)] : cur.city;
    return seeded(seed, n, to, debugWay(cur.city, to, seed, n), null);
  }
  // (A storybook town comes due: STORYBOOK_GAP cities after the last, by STORYBOOK_ODDS a city.)
  if (!P.due && n >= 2 && n - P.lastStory > STORYBOOK_GAP && hash2(seed, n, 0x5b, 0x5e055) < STORYBOOK_ODDS) P.due = true;
  let ways = waysFrom(cur.city).filter((w) => w.road !== cur.arrive.road);
  if (!ways.length) ways = [...waysFrom(cur.city)];
  // (A town visited lately waits: the next due may be another, or this one later.)
  const towns = ways.filter((w) => story(w.to) && n - (P.last.get(w.to.id) ?? -Infinity) > RECENT), real = ways.filter((w) => !story(w.to));
  if (P.due && n >= 2 && towns.length) ways = towns;
  else if (real.length) ways = real;
  const fresh = ways.filter((w) => n - (P.last.get(w.to.id) ?? -Infinity) > RECENT);
  if (fresh.length) ways = fresh;
  // (On the way to a storybook town that is due, a city next to one first.)
  const nearStory = (w: RoadWay) => P.due && waysFrom(w.to).some((x) => story(x.to)) ? 0 : 1;
  // (And the way that leaves the most fresh cities ahead: how many visits on it can go without
  // one coming back too soon, looking LOOKAHEAD on.)
  const freshRun = (w: RoadWay, depth: number, path: string[]): number => {
    if (depth === 0) return 0;
    let best = 0;
    for (const x of waysFrom(w.to)) {
      if (x.road === w.road || story(x.to)) continue;
      const k = n + path.length;
      if (path.includes(x.to.id) || k - (P.last.get(x.to.id) ?? -Infinity) <= RECENT) continue;
      best = Math.max(best, 1 + freshRun(x, depth - 1, [...path, x.to.id]));
      if (best === depth) break;
    }
    return best;
  };
  const ranked = ways.map((w) => ({ w, k: [nearStory(w), -freshRun(w, LOOKAHEAD, [w.to.id]), P.count.get(w.to.id) ?? 0, P.last.get(w.to.id) ?? -Infinity, hash2(seed, n, 0x7a1, w.road.key)] }))
    .sort((p, q) => p.k[0] - q.k[0] || p.k[1] - q.k[1] || p.k[2] - q.k[2] || p.k[3] - q.k[3] || p.k[4] - q.k[4]);
  return seeded(seed, n, ranked[0].w.to, ranked[0].w, null);
}

// Visit N of the journey with this seed, given no specs.
export function visitOf(seed: number, N: number): Visit { return planOf(seed).of(N); }
// City N's catalogue city.
export const cityHeadOf = (seed: number, N: number): CityHead => visitOf(seed, N).city;
// A visit spec written "key=value,..." (debug.ts DEBUG_VISIT): numbers for the seeds and the hour,
// "snow" yes or no, text for the rest. (Stops and freight only in JSON: parseVisitSpecs.)
export function parseVisitSpec(text: string): VisitSpec {
  const out: Record<string, string | number | boolean> = {};
  for (const part of text.split(",")) {
    const [k, v] = part.split("=").map((x) => x.trim());
    if (k === "snow" && v !== "yes" && v !== "no") throw new Error(`visit spec "${text}": snow is yes or no`);
    if (k === "freight" && v !== "none") throw new Error(`visit spec "${text}": freight is "none" here (a cargo only in JSON: parseVisitSpecs)`);
    if (k && v !== undefined) out[k] = ["jobs", "dressing", "gags", "drive", "hour"].includes(k) ? Number(v) : k === "snow" ? v === "yes" : v;
  }
  return out as VisitSpec;
}
// The first visits' specs (debug.ts DEBUG_VISIT): JSON, an array of them in turn (as captureSpecs
// writes) or one for the first visit; or "key=value,..." each, the next visit's after a "+".
export function parseVisitSpecs(text: string): Record<number, VisitSpec> {
  const t = text.trim();
  if (t.startsWith("[") || t.startsWith("{")) {
    const v = JSON.parse(t) as VisitSpec | VisitSpec[] | Record<number, VisitSpec>;
    // (An object keyed by visit numbers gives several; any other object is the first visit's spec.)
    const numbered = !Array.isArray(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => /^\d+$/.test(k));
    return Array.isArray(v) ? Object.fromEntries(v.map((x, i) => [i, x])) : numbered ? v as Record<number, VisitSpec> : { 0: v as VisitSpec };
  }
  return Object.fromEntries(t.split("+").map((x, i) => [i, parseVisitSpec(x)]));
}

// Whether city number `city` of a journey is the storybook city.
export function isStorybookCity(seed: number, city: number): boolean { return STYLES[visitOf(seed, city).city.style].theme?.id === "storybook"; }
// The style of city number `city` of a journey: its catalogue city's.
export function journeyStyle(seed: number, city: number): CityStyle { return STYLES[visitOf(seed, city).city.style]; }
// A city's name: a catalogue city's own, else one of its style's by hash.
export function cityName(seed: number, style: CityStyle) { return cityByKey(seed)?.name ?? style.names[Math.floor(hash2(seed, 9, 0, 0x4a3e) * style.names.length)]; }
