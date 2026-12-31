// What is wrong with a marvel's way (marvels.ts MarvelWay), in words, for the tests (test/marvels.ts) and the viewer (tools/view/marvel.ts). It is empty when nothing is.
import type { MarvelWay } from "./marvels.ts";
import { MARVEL_AFTER, MARVEL_BEFORE, MARVEL_LANE, MARVEL_V } from "./marvels.ts";
import { marvelPose, marvelSpeed } from "./marvel-ways.ts";

export function marvelFaults(W: MarvelWay): string[] {
  const out: string[] = [], say = (ok: boolean, s: string) => { if (!ok) out.push(s); }, near = (a: number, b: number, e: number) => Math.abs(a - b) <= e, P = marvelPose();
  say(W.to > W.from, `it ends at ${W.to}, before it begins at ${W.from}`);
  say(W.from >= MARVEL_BEFORE, `it begins at ${W.from}, less than ${MARVEL_BEFORE} m into its street`);
  say(W.length - W.to >= MARVEL_AFTER, `it leaves ${(W.length - W.to).toFixed(1)} m of its street after it, less than ${MARVEL_AFTER}`);
  say(near(W.along(0), W.from, 0.01), `along(0) is ${W.along(0).toFixed(3)} and not ${W.from}`);
  say(near(W.along(W.secs), W.to, 0.01), `along(${W.secs}) is ${W.along(W.secs).toFixed(3)} and not ${W.to}`);
  let slow = Infinity, at = 0;
  for (let t = 0; t + 0.05 <= W.secs; t += 0.05) { const v = (W.along(t + 0.05) - W.along(t)) / 0.05; if (v < slow) { slow = v; at = t; } }
  say(slow >= 0.0499, `along rises by only ${slow.toFixed(3)} m/s at ${at.toFixed(2)} s`);
  for (const [name, t] of [["start", 0], ["end", W.secs]] as const) {
    const v = marvelSpeed(W, t), x = W.along(t); W.pose(t, P);
    say(v <= MARVEL_V + 0.01, `along rises by ${v.toFixed(2)} m/s at its ${name}, over ${MARVEL_V}`);
    say(near(P.speed, v, 0.1), `the wheels turn at ${P.speed.toFixed(2)} m/s at its ${name}, where along rises by ${v.toFixed(2)}`);
    say(near(P.x, x, 0.03) && near(P.y, 0, 0.03) && near(P.z, MARVEL_LANE, 0.03), `the truck is drawn at ${P.x.toFixed(2)}, ${P.y.toFixed(2)}, ${P.z.toFixed(2)} at its ${name}, and not at ${x.toFixed(2)}, 0, ${MARVEL_LANE}`);
    say(near(Math.sin(P.yaw / 2), 0, 0.003) && near(P.pitch, 0, 0.005) && near(P.roll, 0, 0.005), `the truck is turned by ${P.yaw.toFixed(3)}, ${P.pitch.toFixed(3)}, ${P.roll.toFixed(3)} at its ${name}`);
    say(near(P.scale, 1, 0.001), `the truck's scale is ${P.scale.toFixed(3)} at its ${name}`);
  }
  return out;
}
