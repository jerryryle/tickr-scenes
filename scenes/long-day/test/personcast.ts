// Test: a person a visit casts (visits.ts PersonCast, crowd.ts Crowd.place). A dog walker cast on a
// block the truck passes in Grand Central must be placed once the crowd's focus comes near, turn
// with the block at the first corner they reach and wait to cross at the second, as their script
// says, cross on their green, and still be about once the truck has gone on far past them (a cast
// person is exempt from the despawn distance). A jogger cast in the storybook town, an unknown kind
// and a side the block lacks must each throw. (A person cast to hold up the truck at a corner, as
// docs/scenario-refactor-plan.md has test/pedcast.ts do, waits for pinned start frames: no
// placement along the named scenarios' routes made the truck wait on its cast person.)
import { readConfig } from "../src/env.ts";
import { Journey } from "../src/journey.ts";
import { StreetLife } from "../src/life.ts";
import { Traffic } from "../src/traffic.ts";
import { Crowd } from "../src/crowd.ts";
import type { Ped } from "../src/crowd.ts";
import { Blimp } from "../src/blimp.ts";
import { kerbDoors, pavementObstacles, parkedObstacles } from "../src/city.ts";
import { SCENARIOS } from "../src/scenarios.ts";
import type { PersonCast } from "../src/visits.ts";

const proc = (globalThis as any).process;
const probes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
const errs: string[] = [];
const CAST: PersonCast = { person: "dog", at: "-3,-11", side: 0, dir: -1, a: 10, script: ["turn", "cross"], when: { near: 120 } };

{
  const crowd = new Crowd(probes), j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: { ...SCENARIOS["mattress-dock-pickup"].visits![0], cast: [CAST] } }, probes });
  j.attachLife(new StreetLife(new Traffic(), crowd, new Blimp()));
  const peds = (crowd as unknown as { peds: Ped[] }).peds;
  let placed = -1, turned = -1, waited = -1, crossed = -1, side = -1, far = 0, p: Ped | undefined;
  while (j.st.simTime < 300 && j.st.mode !== "dwell") {
    j.step();
    p = peds.find((q) => q.cast);
    if (!p) { if (placed >= 0) { errs.push(`the cast person went at ${j.st.simTime.toFixed(1)} s`); break; } continue; }
    const t = j.st.simTime;
    if (placed < 0) { placed = t; side = p.side; if (!p.dog) errs.push("the dog walker came without a dog"); }
    if (turned < 0 && p.side !== side) { turned = t; if (waited >= 0) errs.push("they waited before turning"); }
    if (turned >= 0 && waited < 0 && p.state === "wait") waited = t;
    if (waited >= 0 && crossed < 0 && p.state === "cross") crossed = t;
    far = Math.max(far, Math.hypot(p.x - j.pose.x, p.z - j.pose.z));
  }
  if (placed < 0) errs.push("the cast person was never placed");
  else if (turned < 0 || waited < 0 || crossed < 0) errs.push(`placed at ${placed.toFixed(1)} s, but turned ${turned.toFixed(1)}, waited ${waited.toFixed(1)}, crossed ${crossed.toFixed(1)}`);
  if (far < 200) errs.push(`the truck went only ${far.toFixed(0)} m from them, too near to show they stay`);
  console.log(`personcast: placed at ${placed.toFixed(1)} s, turned at ${turned.toFixed(1)} s, waited at ${waited.toFixed(1)} s, crossed at ${crossed.toFixed(1)} s, still about ${far.toFixed(0)} m from the truck`);
}
{
  const j = new Journey(readConfig({ seed: 1 } as SceneEnv), 0, "autumn", { visits: { 0: { city: "storybook-fizzlebury" } }, probes }), crowd = new Crowd(probes);
  const [bx, bz] = [j.sites[0].bx, j.sites[0].bz];
  const thrown = (d: Parameters<Crowd["place"]>[1]) => { try { crowd.place(j.plan, d); return ""; } catch (e) { return (e as Error).message; } };
  const base = { bx, bz, side: 0, dir: 1 as const, waiting: false, seed: 1 };
  const cases: [string, Parameters<Crowd["place"]>[1], RegExp][] = [
    ["a jogger in the storybook town", { ...base, k: "jog" }, /nobody jogs/],
    ["an unknown kind", { ...base, k: "juggler" as "walk" }, /no such kind/],
    ["a side the block lacks", { ...base, k: "walk", side: 9 }, /has sides/],
  ];
  for (const [what, d, re] of cases) { const m = thrown(d); if (!re.test(m)) errs.push(`${what}: ${m ? `threw "${m}"` : "did not throw"}`); }
  if (thrown({ ...base, k: "walk" })) errs.push("a walker in the storybook town threw");
}
if (errs.length) { console.error(errs.map((e) => `FAIL ${e}`).join("\n")); proc.exit(1); }
