// This tool reads the TICK lines of one or more render logs (tools/run/logs.ts, a render made with
// `camlog`) and reports the director's camera in each, for comparing two builds' renders:
//   make camstats ARGS="<log.txt> [<log.txt> ...] [--city <id>] [--secs <s>]"
// It reads only the first `--secs` seconds of scene time after each log's first tick (300 by
// default), at TICK_HZ ticks a second, and reports for each log:
// 1. Cuts: each change of the shot (the TICK line's beat/variant), and the cuts a minute.
// 2. Held shots: each run of one shot whose camera stays within HELD_M of where it began, with the
//    largest movement any of them makes, so a held camera that swings shows.
// 3. Dwells: the camera's height over the ground on every dwell frame (the lowest and the mean), with
//    `--city` naming the city whose ground (this build's Ground.at) the log was rendered in.
// 4. The load camera: where the camera stands on the first frame of the first load shot (a beat
//    named "load"), and in which variant.
// It writes nothing.
import { CityPlan, fileOf } from "../../src/cityplan.ts";
import { cityStyleOf } from "../../src/citylooks.ts";
import { cityById } from "../../src/visits.ts";
import type { Ground } from "../../src/ground.ts";

const csProc = (globalThis as any).process, csFs = csProc.getBuiltinModule("node:fs");
const TICK_HZ = 30, HELD_M = 0.5;

type CsTick = { k: number; x: number; y: number; z: number; shot: string; mode: string };
// (A log's TICK lines, in order, as far as `secs` seconds after its first.)
function csTicks(text: string, secs: number): CsTick[] {
  const out: CsTick[] = [];
  for (const line of text.split("\n")) {
    const at = line.indexOf("TICK ");
    if (at < 0) continue;
    const f = line.slice(at).split(" ");
    const t = { k: Number(f[1]), x: Number(f[2]), y: Number(f[3]), z: Number(f[4]), shot: f[11], mode: f[12] };
    if (out.length && (t.k - out[0].k) / TICK_HZ > secs) break;
    if (!out.length || t.k !== out[out.length - 1].k) out.push(t);
  }
  return out;
}

function csReport(name: string, T: CsTick[], gr: Ground | null): string[] {
  if (!T.length) return [`${name}: no TICK lines`];
  const secs = (T[T.length - 1].k - T[0].k) / TICK_HZ;
  // (The shots: runs of one beat/variant.)
  const shots: { shot: string; from: number; to: number }[] = [];
  T.forEach((t, i) => { if (!shots.length || shots[shots.length - 1].shot !== t.shot) shots.push({ shot: t.shot, from: i, to: i }); else shots[shots.length - 1].to = i; });
  let held = 0, worstHeld = 0, worstHeldAt = "";
  for (const s of shots) {
    const a = T[s.from];
    let most = 0;
    for (let i = s.from; i <= s.to; i++) most = Math.max(most, Math.hypot(T[i].x - a.x, T[i].y - a.y, T[i].z - a.z));
    if (most > HELD_M) continue;
    held++;
    // (The largest step between two ticks of a held shot.)
    for (let i = s.from + 1; i <= s.to; i++) {
      const d = Math.hypot(T[i].x - T[i - 1].x, T[i].y - T[i - 1].y, T[i].z - T[i - 1].z);
      if (d > worstHeld) { worstHeld = d; worstHeldAt = `${s.shot} at ${((T[i].k - T[0].k) / TICK_HZ).toFixed(1)} s`; }
    }
  }
  const lines = [
    `${name}: ${T.length} ticks over ${secs.toFixed(1)} s of scene time.`,
    `  1. ${shots.length - 1} cuts, ${((shots.length - 1) / Math.max(secs, 1e-9) * 60).toFixed(2)} a minute: ${shots.map((s) => `${s.shot} ${((T[s.from].k - T[0].k) / TICK_HZ).toFixed(1)}s`).join(", ")}.`,
    `  2. ${held} held shots, the largest step between two ticks of one ${(worstHeld * 100).toFixed(1)} cm${worstHeldAt ? ` (${worstHeldAt})` : ""}.`,
  ];
  const dw = T.filter((t) => t.mode === "dwell");
  if (gr && dw.length) {
    const hs = dw.map((t) => t.y - gr.at(t.x, t.z));
    lines.push(`  3. ${dw.length} dwell frames, the camera ${Math.min(...hs).toFixed(2)} m over the ground at the lowest, ${(hs.reduce((a, b) => a + b, 0) / hs.length).toFixed(2)} m on average.`);
  } else lines.push(`  3. ${dw.length} dwell frames${dw.length ? " (no --city: heights not read)" : ""}.`);
  const l0 = T.find((t) => t.shot.startsWith("load/"));
  lines.push(l0 ? `  4. The load camera, at ${((l0.k - T[0].k) / TICK_HZ).toFixed(1)} s in ${l0.shot}: (${l0.x.toFixed(2)}, ${l0.y.toFixed(2)}, ${l0.z.toFixed(2)})${gr ? `, ${(l0.y - gr.at(l0.x, l0.z)).toFixed(2)} m over the ground` : ""}.` : "  4. No load shot.");
  return lines;
}

const csArgs: string[] = csProc.argv.slice(2), csLogs: string[] = [];
let csCity = "", csSecs = 300;
for (let i = 0; i < csArgs.length; i++) {
  if (csArgs[i] === "--city") csCity = csArgs[++i];
  else if (csArgs[i] === "--secs") csSecs = Number(csArgs[++i]);
  else csLogs.push(csArgs[i]);
}
if (!csLogs.length) { console.error('usage: make camstats ARGS="<log.txt> ... [--city <id>] [--secs <s>]"'); csProc.exit(2); }
let csGround: Ground | null = null;
if (csCity) {
  const head = cityById(csCity);
  if (!head) { console.error(`camstats: no city ${csCity}`); csProc.exit(2); }
  const F = fileOf(head!);
  csGround = new CityPlan(F.key, cityStyleOf(F)).ground;
}
for (const path of csLogs) console.log(csReport(path, csTicks(csFs.readFileSync(path, "utf8"), csSecs), csGround).join("\n"));
