// The benchmark's host, run on the board with the release's own Node (README.md beside it). It
// stands in for the board's player: it spawns the release's harness on the graphics chip, hands it
// a scene, asks it for frames on the player's own schedule against a 60 Hz display it imitates, and
// prints the scene's log lines and, each second, the frames that arrived, the new pictures shown
// and the chip's temperature and clock.
//
//   node host.ts --code scene.js [--env '{"K":"V"}'] [--assets dir] [--secs 60] [--refresh-rate 60]
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

const RUNTIME = "/opt/tickr/current/app/apps/scene-runtime";
const proto = await import(path.join(RUNTIME, "protocol.ts"));
const { advanceClock, createFrameSchedule } = await import(path.join(RUNTIME, "player/frameSchedule.ts"));

const { values: a } = parseArgs({ options: {
  code: { type: "string" }, env: { type: "string", default: "{}" }, assets: { type: "string" },
  secs: { type: "string", default: "600" }, "refresh-rate": { type: "string", default: "60" },
  snap: { type: "string", default: "" }, out: { type: "string", default: "." },
  // --shown file: one line per display refresh, `<ms> <picture> <its scene time> <late>`
  shown: { type: "string" },
  // --cpuprof dir: a V8 CPU profile of the harness (the scene's main thread), written there as it exits
  cpuprof: { type: "string" },
} });

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "boardbench-"));
const sock = path.join(dir, "scene.sock");
const assets: Record<string, { type: string; bytes: Uint8Array }> = {};
if (a.assets) for (const f of fs.readdirSync(a.assets)) {
  const p = path.join(a.assets, f);
  if (fs.statSync(p).isFile()) assets[f] = { type: "binary", bytes: fs.readFileSync(p) };
}

const vc = (...args: string[]) => { try { return execFileSync("vcgencmd", args, { encoding: "utf8" }).trim(); } catch { return "?"; } };
const t0 = performance.now();
const stamp = () => ((performance.now() - t0) / 1000).toFixed(1).padStart(6);

let frames = 0, pictures = 0, late = 0, gapMax = 0, lastFrame = 0, done = false;
const rate = Number(a["refresh-rate"]), period = 1 / rate;
const shownLog: string[] = [];
// --snap 10,60: the first frame at or after each of these seconds, written raw (RGBA, 384x128)
const snaps = (a.snap ?? "").split(",").filter(Boolean).map(Number);
const server = net.createServer((s) => {
  server.close();
  const init = proto.encodeInit({ code: fs.readFileSync(a.code!, "utf8"), env: JSON.parse(a.env!), secrets: {}, assets });
  proto.writeMessage(s, proto.MSG_INIT, 0, init);
  const clock = { number: null, time: 0, period };
  const schedule = createFrameSchedule(clock, rate, { refreshes: Math.max(1, Math.ceil(rate / 60 - 1e-9)), queue: 0 });
  const ask = () => { const next = done ? null : schedule.ask(); if (next) s.write(proto.encodeJson(proto.MSG_TICK, next)); };
  // The imitated display: refresh n falls at n periods from the start, however late the timer runs.
  let number = 0, picture = 0;
  const started = performance.now();
  const refresh = () => {
    if (done) return;
    number = Math.max(number + 1, Math.floor((performance.now() - started) / (1000 * period)));
    advanceClock(clock, { number, period });
    schedule.refresh();
    const shown = schedule.shown;
    if (shown && shown.picture !== picture) { picture = shown.picture; pictures++; if (shown.late) late++; }
    if (shown && a.shown) shownLog.push(`${(number * period * 1000).toFixed(1)} ${shown.picture} ${shown.t.toFixed(4)} ${shown.late ? 1 : 0}`);
    ask();
    setTimeout(refresh, Math.max(0, started + (number + 1) * period * 1000 - performance.now()));
  };
  refresh();
  s.on("data", proto.createReader((m: { type: number; payload: Buffer }) => {
    if (m.type === proto.MSG_FRAME) {
      const t = performance.now();
      if (lastFrame) gapMax = Math.max(gapMax, t - lastFrame);
      lastFrame = t; frames++;
      schedule.answer(m.payload.length === 384 * 128 * 4 ? m.payload : null);
      ask();
      const secs = (t - t0) / 1000;
      if (snaps.length && secs >= snaps[0]) fs.writeFileSync(path.join(a.out!, `frame-${snaps.shift()}.rgba`), m.payload);
    } else if (m.type === proto.MSG_PACING) {
      const pacing = proto.decodePacing(m.payload);
      if (pacing) { schedule.pace(pacing); ask(); }
    } else if (m.type === proto.MSG_LOG) {
      const line = m.payload.toString("utf8");
      console.log(`${stamp()} LOG ${line}`);
      if (line.includes("BENCH DONE")) finish();
    } else if (m.type === proto.MSG_DONE) finish();
  }, proto.MAX_PAYLOAD));
  const tick = setInterval(() => {
    console.log(`${stamp()} SEC frames=${frames} pictures=${pictures} late=${late} maxgap=${gapMax.toFixed(0)} ${vc("measure_temp")} arm=${(Number(vc("measure_clock", "arm").split("=")[1]) / 1e6).toFixed(0)}MHz v3d=${(Number(vc("measure_clock", "v3d").split("=")[1]) / 1e6).toFixed(0)}MHz ${vc("get_throttled")}`);
    frames = pictures = late = 0; gapMax = 0;
  }, 1000);
  function finish() {
    if (done) return; done = true;
    clearInterval(tick);
    if (a.shown) fs.writeFileSync(a.shown, shownLog.join("\n") + "\n");
    try { s.write(proto.encode(proto.MSG_SHUTDOWN, 0)); } catch { /* gone */ }
    setTimeout(() => { child.kill("SIGKILL"); process.exit(0); }, 8000);
  }
  setTimeout(finish, Number(a.secs) * 1000);
});
server.listen(sock);

const prof = a.cpuprof ? ["--cpu-prof", `--cpu-prof-dir=${path.resolve(a.cpuprof)}`] : [];
const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "--max-old-space-size=3072", ...prof, path.join(RUNTIME, "harness.ts"),
  "--socket", sock, "--width", "384", "--height", "128", "--refresh-rate", a["refresh-rate"]!, "--require-gpu"],
  { stdio: ["ignore", "inherit", "inherit"], cwd: dir, env: { PATH: process.env.PATH, LANG: "C.UTF-8", TZ: process.env.TZ ?? "UTC", HOME: dir, TMPDIR: dir } });
child.on("exit", (code) => { console.log(`${stamp()} harness exited ${code}`); process.exit(0); });
