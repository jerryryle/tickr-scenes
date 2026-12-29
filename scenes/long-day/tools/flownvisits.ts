// The body of test/flown16.ts and test/flown26.ts: visits to Overpost drawn from a seed, and the ways between a sample of its stops.
// 1. There is a way from each stop of a sample to every other, by the ramp, the tube and the dock, at any levels
//    (tools/flownpairs.ts), and it prints how much longer the ways are than the shortest.
// 2. The visits pass all of tools/flownplay.ts's checks, and stop at three levels or more; and it prints how long the truck
//    stands on its way.
// Args (all optional): how many visits (5), and the first one's seed, the truck, and how many stops are in the sample (16).
import type { TruckModel } from "../src/truckspec.ts";
import { overpostVisits } from "./overpostvisits.ts";
import { flownSetup, playFlown } from "./flownplay.ts";
import { flownLegs } from "./flownpairs.ts";
import { reportFlown } from "./flownreport.ts";

export function flownVisits(truck0: TruckModel, from0: number) {
  const node = (globalThis as any).process, [, , visits = 5, from = from0, model = truck0, sample = 16] = node.argv, truck = model as TruckModel;
  const roads = ["r71", "r41", "r52", "r18", "r28"];   // (each road in turn is the way in, and the next one the way out)
  const fails: string[] = [], legs = flownLegs(truck, Number(sample), (m) => fails.push(m));
  const plays = Array.from({ length: Number(visits) }, (_, i) => {
    const seed = Number(from) + i;
    return { seed, play: playFlown(flownSetup(overpostVisits({ jobs: seed, truck, hour: 6 + (5 * i) % 18, into: roads[i % 5], out: roads[(i + 1) % 5] })), null, 3) };
  });
  if (reportFlown(truck, legs, plays, fails)) node.exit(1);
}
