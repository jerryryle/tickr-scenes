// Test: the marvels of the surreal town (src/city-surreal/marvels.ts). Every marvel's way rises, and meets its street's place and speed at both ends. A
// journey through a small town whose quarters are joined by marvel streets alone (tools/marveltown.ts) drives them with no jump in place or speed, never
// goes the wrong way up one, sees a marvel it has not seen before one that it has where the ways are as long, takes no tractor-trailer there, and is
// step for step the same after a seek back. Nothing but the truck is on a marvel's street.
// Args (all optional): minutes, 25 by default.
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { catalogue } from "../src/world.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { planRoute } from "../src/route.ts";
import { hash2 } from "../src/rng.ts";
import { marvelFaults } from "../src/city-surreal/marvel-check.ts";
import { MARVEL_WAYS } from "../src/city-surreal/marvel-ways.ts";
import { MARVEL_IDS, MARVEL_LANE } from "../src/city-surreal/marvels.ts";
import type { MarvelId, MarvelWay } from "../src/city-surreal/marvels.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { kerbDoors, parkedObstacles, pavementObstacles } from "../src/city.ts";
import "../tools/ruleblocks.ts";
import { marvelTown } from "../tools/marveltown.ts";
{
  const proc = (globalThis as any).process, minutes = Number(proc.argv[2] ?? 25), errs: string[] = [], err = (s: string) => { if (errs.length < 40) errs.push(s); };
  for (const id of MARVEL_IDS) { const W = MARVEL_WAYS[id]; if (!W) continue; if (W.id !== id) err(`${id}: its way says it is ${W.id}`); for (const f of marvelFaults(W)) err(`${id}: ${f}`); }
  const built = Object.keys(MARVEL_WAYS).length;
  // The catalogue's marvel streets: each is as long as its marvel's way, and nobody lives or stops along it.
  let real = 0;
  for (const F of catalogue()) {
    const P = new CityPlan(F.key, cityStyleOf(F), F.key, F);
    if (!JSON.stringify(P.graph.streets.map((s) => s.marvel ?? 0)).includes('"')) continue;
    for (const s of P.graph.streets) if (s.marvel) {
      real++;
      const W = MARVEL_WAYS[s.marvel];
      if (W && Math.abs(W.length - s.len) > 0.05) err(`${F.id}: the street of ${s.marvel} is ${s.len.toFixed(2)} m long, and its way ${W.length}`);
      for (const f of [s.id * 2, s.id * 2 + 1]) { const b = P.graph.faceBlock[f]; if (b >= 0 && P.graph.blocks[b].inCity) err(`${F.id}: a block of the town fronts the street of ${s.marvel}`); }
    }
  }
  // A small town with the arch, whose streets are as long as its way, and ways of the test's own for the others: each slows to a crawl half way and speeds up again, and ends at a speed of its own.
  const own = MARVEL_IDS.filter((id) => id !== "arch"), ids: MarvelId[] = [...own.slice(0, 6), "arch", own[6]], GAP = MARVEL_WAYS.arch!.length, kept = { ...MARVEL_WAYS };
  ids.forEach((id, n) => {
    if (id === "arch") return;
    const from = 40 + n, to = 240 - n, v0 = 6 + n * 0.6, v1 = 10.5 - n * 0.5, secs = 34, D = to - from;
    // (Speed v0 falling to a crawl and rising to v1, and the rest of the way made up in between by a cubic's share.)
    const speed = (u: number) => v0 * (1 - u) ** 4 + v1 * u ** 4, base = (u: number) => secs * (v0 * (1 - (1 - u) ** 5) / 5 + v1 * u ** 5 / 5), rest = D - base(1), bump = (u: number) => u * u * (3 - 2 * u);
    const along = (t: number) => from + base(t / secs) + rest * bump(t / secs);
    const W: MarvelWay = { id, length: GAP, from, to, secs, along,
      pose(t, o) { const u = t / secs, v = speed(u) + rest * 6 * u * (1 - u) / secs; o.x = along(t); o.y = 5 * Math.sin(Math.PI * u) ** 2; o.z = MARVEL_LANE; o.yaw = o.roll = o.pitch = 0; o.scale = 1; o.rolled = o.x - from; o.speed = v; return o; } };
    for (const f of marvelFaults(W)) err(`the test's own ${id}: ${f}`);
    MARVEL_WAYS[id] = W;
  });
  const all = catalogue(), slot = all.findIndex((F) => F.id === "metro-midtown"), host = all[slot], town = marvelTown(host, GAP, ids);
  all[slot] = town;   // (in the host's place, before the visits' index of the catalogue is asked for a city)
  const plan = new CityPlan(town.key, cityStyleOf(town), town.key, town), G = plan.graph;
  // The way from A to D, through B or C: the one whose marvels are new.
  const inA = 4 * 2, toD = G.streets.findIndex((s) => s.name === "D 3 St") * 2, go = (seen: MarvelId[]) => planRoute(G, inA, 20, [{ d: toD, after: 20 }], 6000, (d) => G.truckDrives(d, false), null, seen)!.edges.flatMap((d) => G.streets[d >> 1].marvel ?? []).join();
  if (go([ids[0], ids[6]]) !== `${ids[4]},${ids[2]}`) err(`having seen the marvels through B, the way to D is by ${go([ids[0], ids[6]])}`);
  if (go([ids[4], ids[2]]) !== `${ids[0]},${ids[6]}`) err(`having seen the marvels through C, the way to D is by ${go([ids[4], ids[2]])}`);
  if ([...G.tractorReach()].some((d) => G.streets[d >> 1].inCity)) err("a tractor-trailer could drive the town, whose quarters only marvels join");

  const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
  const make = (t: number) => { const j = new Journey(readConfig({ seed: 5 } as SceneEnv), t, "autumn", { visits: { 0: { city: town.id } }, probes } as any), traffic = new Traffic(), crowd = new Crowd(probes); j.attachLife(new StreetLife(traffic, crowd, new Blimp())); return { j, traffic, crowd }; };
  const A = make(0), j = A.j; (j as any).keyframing = true;
  const sig = (q: Journey) => `${q.st.step} ${q.st.mode} ${q.st.s} ${q.st.v} ${q.pose.x},${q.pose.z},${q.pose.h} ${JSON.stringify(q.st.marvel ?? null)} ${JSON.stringify(q.st.marvels ?? [])} ${JSON.stringify(q.renderMarvels())}`;
  const line = new Map<number, string>(), inside: number[] = [], runs: string[] = [], tally: Record<string, number> = {};
  let px = j.pose.x, pz = j.pose.z, pv = j.st.v, was = false, worst = 0, slowest = Infinity;
  for (let k = 1; k <= minutes * 600 && j.st.city === 0; k++) {
    j.step();
    const st = j.st, M = st.marvel, on = !!M && M.t < MARVEL_WAYS[M.id]!.secs, d = Math.hypot(j.pose.x - px, j.pose.z - pz), at = `${st.cityTime.toFixed(1)} s`;
    line.set(st.step, sig(j));
    if (on !== was) {
      if (on) { runs.push(`${M!.id} at ${at}, rate ${M!.rate.toFixed(3)}`); tally[M!.id] = (tally[M!.id] ?? 0) + 1; }
      if (Math.abs(st.v - pv) > 0.35) err(`${at}: its speed jumps from ${pv.toFixed(2)} to ${st.v.toFixed(2)} at the ${on ? "start" : "end"} of ${M!.id}`);
    }
    if ((on || was) && st.mode === "drive") {
      inside.push(st.step);
      if (Math.abs(d - st.v * 0.1) > 0.12) err(`${at}: it moves ${d.toFixed(3)} m in a step at ${st.v.toFixed(2)} m/s in ${M!.id}`);
      worst = Math.max(worst, Math.abs(st.v - pv)); slowest = Math.min(slowest, M!.rate);
      const s = G.streets[M!.street], [a, o] = G.toStreet(s.id, j.pose.x, j.pose.z);
      if (on && (Math.abs(o - MARVEL_LANE) > 0.01 || a < 39 || Math.abs(Math.sin(j.pose.h - s.h0)) > 1e-6 || Math.cos(j.pose.h - s.h0) < 0)) err(`${at}: it is ${o.toFixed(2)} m from the middle of the street of ${M!.id}, ${a.toFixed(1)} m along`);
      if (on) { const D = MARVEL_WAYS[M!.id]!; if (Math.abs(a - D.along(M!.t)) > 0.02) err(`${at}: it is ${a.toFixed(2)} m along, and ${M!.id} has it at ${D.along(M!.t).toFixed(2)}`); }
    }
    if (st.truck === "tractor") err(`${at}: a tractor-trailer drives the town`);
    // (Nothing but the truck comes on to a marvel's street, past the junctions at its ends.)
    if (k % 10 === 0) for (const [what, list] of [["a car", A.traffic.cars], ["a walker", (A.crowd as any).peds ?? []]] as [string, { x: number; z: number }[]][]) for (const c of list) for (const s of G.streets) {
      if (!s.marvel || !Number.isFinite(c.x)) continue;
      const [a, o] = G.toStreet(s.id, c.x, c.z);
      if (a > 16 && a < s.len - 16 && Math.abs(o) < s.half) err(`${at}: ${what} is on the street of ${s.marvel}, ${a.toFixed(0)} m along`);
    }
    was = on; px = j.pose.x; pz = j.pose.z; pv = st.v;
  }
  if (runs.length < 3 || !runs.some((r) => JSON.stringify(r).includes("arch"))) err(`the truck drove only ${runs.length} marvels in ${minutes} minutes, or not the arch`);
  // Seeks: back in the same journey, to steps in the middle of a marvel and to others, and in a journey that starts there. Each then plays on as before.
  const last = Math.max(...line.keys()), at = [...[0.2, 0.5, 0.8].map((u) => inside[Math.floor(inside.length * u)]), Math.floor(last * hash2(1, 2, 3, 4))].filter((k) => k > 0);
  const same = (q: Journey, k: number, what: string) => { for (let n = 0; n < 150 && k + n <= last; n++) { if (n) q.step(); if (line.get(q.st.step) !== sig(q) && n) { err(`${what} to step ${k}: it differs at step ${q.st.step}\n  ${line.get(q.st.step)}\n  ${sig(q)}`); return; } } };
  for (const k of at) { j.seekTo(k * 0.1); same(j, k, "a seek back"); }
  same(make(inside[Math.floor(inside.length / 2)] * 0.1).j, inside[Math.floor(inside.length / 2)], "a journey started");
  for (const id of ids) if (kept[id]) MARVEL_WAYS[id] = kept[id]; else delete MARVEL_WAYS[id];
  console.log(`${built} marvels built, ${real} marvel streets in the catalogue; the small town: ${runs.length} marvels driven (${Object.entries(tally).map(([k, n]) => `${k} ${n}`).join(", ")}), the largest change of speed in a step ${worst.toFixed(2)} m/s, the slowest clock ${slowest.toFixed(2)}`);
  if (proc.env.MVLOG) console.log(runs.join("\n"));
  if (errs.length) { console.log(errs.join("\n")); proc.exit(1); }
}
