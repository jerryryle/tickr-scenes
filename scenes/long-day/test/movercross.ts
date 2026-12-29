// Test: nothing that flies through Overpost on a fixed line passes through what stands or hangs there
// (docs/long-day-cities.md, "How a flown town is laid out"). It holds all that the town draws (tools/townsolid.ts) against the ways of:
// 1. the background streams (src/city-scifi/hover.ts), as wide and as high as the largest vehicle in them, leaning;
// 2. the people tubes and letter pipes, but for the ends that go into buildings (src/city-scifi/tubes.ts);
// 3. the parcel balloon, along every street it can take (src/city-scifi/scifi-balloon.ts).
// It fails with each place where one crosses the town, and with each tube with an end that isn't inside a building.
import "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import { STREAM_BOX, streamAt, streamsOf } from "../src/city-scifi/hover.ts";
import { COLLAR_R, PIPE_COLLAR_R, TubeLine } from "../src/city-scifi/tubes.ts";
import type { TubePlace } from "../src/city-scifi/tubes.ts";
import { tubeSockets } from "../tools/overposttubes.ts";
import { townSolid } from "../tools/townsolid.ts";
import { PBL_BOX, PBL_OVER } from "../src/city-scifi/scifi-balloon.ts";

(function moverCross() {
  const city = catalogue().find((c) => c.flown)!, plan = new CityPlan(city.key, cityStyleOf(city), city.key, city), F = plan.flown!, lanes = F.lanes;
  const hits = townSolid(plan);
  // (A crossing is a run of places one after the other that something is in.)
  const found: string[] = [], runs = (what: string, places: Iterable<[number, number, number, boolean]>) => { let was = false; for (const [x, y, z, hit] of places) { if (hit && !was) found.push(`${what} at ${x.toFixed(0)}, ${(y - lanes).toFixed(0)} m over the lanes, ${z.toFixed(0)}`); was = hit; } };
  const streams = streamsOf(plan), at = { x: 0, z: 0, h: 0, k: 0 };
  const { low, high } = STREAM_BOX, half = STREAM_BOX.half + Number((globalThis as any).process.argv[2] ?? 0);   // (an argument widens them, m)
  for (const S of streams) runs(`stream ${S.id}`, (function* () { for (let s = 0; s < S.length; s++) { streamAt(S, s, at); yield [at.x, S.y, at.z, hits(at.x - half, S.y + low, at.z - half, at.x + half, S.y + high, at.z + half)] as [number, number, number, boolean]; } })());
  const n1 = found.length, q: TubePlace = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 };
  let loose = 0;
  (F.tubes ?? []).forEach((run, i) => {
    const name = `${run.post ? "letter pipe" : "tube"} ${i}`, E = run.ends, now = E && tubeSockets(run.at, !!run.post, hits, lanes, !E[1]);
    if (!E || !now || now.some((v, k) => Math.abs(v - E[k]) > 0.05)) { loose++; console.log(`FAIL ${name}, from ${run.at[0].map(Math.round)} to ${run.at[run.at.length - 1].map(Math.round)}: ${!E ? "it has no sockets" : now ? `its sockets are at ${E} and belong at ${now}` : "it doesn't reach a wall at each end, or something is in its way"}`); }
  });
  const n2 = found.length, xs = plan.graph.blocks.map((b) => b.cx), zs = plan.graph.blocks.map((b) => b.cz);
  for (let z = Math.min(...zs) - 30; z <= Math.max(...zs) + 30; z += 60) { const zz = Math.round((z - 9) / 60) * 60 + 9, y = lanes + PBL_OVER; runs("balloon", (function* () { for (let x = Math.min(...xs) - 40; x < Math.max(...xs) + 40; x += 2) yield [x, y, zz, hits(x - 1, y + PBL_BOX.low, zz - PBL_BOX.half, x + 1, y + PBL_BOX.high, zz + PBL_BOX.half)] as [number, number, number, boolean]; })()); }
  console.log(`crossings: ${n1} by ${streams.length} streams, ${n2 - n1} by ${F.tubes?.length ?? 0} tubes and pipes and ${loose} of those with a wrong end, ${found.length - n2} by the balloon`);
  for (const f of found.slice(0, 400)) console.log(`FAIL ${f}`);
  if (found.length || loose) (globalThis as any).process.exit(1);
})();
