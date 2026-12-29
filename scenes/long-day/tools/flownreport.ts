// Prints what tools/flownvisits.ts found, and says whether any of it fails.
import { flownTime } from "./flownplay.ts";
import type { FlownPlay } from "./flownplay.ts";
import type { FlownLeg } from "./flownpairs.ts";

const middle = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
export function reportFlown(truck: string, legs: FlownLeg[], plays: { seed: number; play: FlownPlay }[], fails: string[]): boolean {
  const round = legs.filter((l) => l.m > l.plain + 1), worst = (k: (l: FlownLeg) => number) => legs.reduce((a, b) => (k(b) > k(a) ? b : a));
  const wm = worst((l) => l.m - l.plain), ws = worst((l) => l.s - l.plainS);
  console.log(`${truck}: ${legs.length} legs planned, ${legs.filter((l) => l.dy).length} with a climb, ${round.length} by a longer way, ${legs.filter((l) => l.swoop).length} with a swoop`);
  console.log(`  of the longer ways, half are over ${middle(round.map((l) => l.m - l.plain)).toFixed(0)} m and ${middle(round.map((l) => l.s - l.plainS)).toFixed(0)} s longer; the longest is ${(wm.m - wm.plain).toFixed(0)} m longer (${wm.from} -> ${wm.to}, ${wm.m.toFixed(0)} m), the slowest ${(ws.s - ws.plainS).toFixed(0)} s (${ws.from} -> ${ws.to}, ${ws.s.toFixed(0)} s)`);
  for (const { seed, play: p } of plays) {
    const levels = new Set(p.stops).size;
    if (p.stops.length >= 3 && levels < 3) fails.push(`seed ${seed}: stops at ${levels} levels only`);
    console.log(`  seed ${seed}: stops ${p.stops} (${p.tubes} by the tube), ${p.legs.length} legs, ${p.legs.filter((l) => l.swoop).length} swoops, mean leg ${(p.legs.reduce((a, l) => a + l.s, 0) / p.legs.length).toFixed(0)} s; stood ${p.waited.toFixed(1)} s, at most ${p.longest.toFixed(1)} s at ${flownTime(p.longestT)}; nearest: hanging ${p.gap.toFixed(2)}, vehicle ${p.car.toFixed(2)}, deck ${p.deck.toFixed(2)} m; steepest ${p.steepest.toFixed(4)}`);
    fails.push(...p.bad.map((m) => `seed ${seed}: ${m}`));
  }
  if (plays.length) {
    const W = plays.reduce((a, b) => (b.play.shipCar < a.play.shipCar ? b : a));
    console.log(`  the nearest vehicle to the ship as drawn is ${W.play.shipCar.toFixed(2)} m off (seed ${W.seed}, a ${W.play.shipCarOf})`);
  }
  for (const m of fails.slice(0, 25)) console.log(`FAIL ${m}`);
  if (fails.length) console.log(`${fails.length} failures`);
  return fails.length > 0;
}
