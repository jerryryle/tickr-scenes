// The benchmark's host, run on the board with the release's own Node (README.md beside it). It
// stands in for the board's player: it spawns the release's harness on the graphics chip, hands it
// a scene, and prints the scene's log lines and, each second, the frames that arrived and the
// chip's temperature and clock.
//
//   node host.ts --code scene.js [--env '{"K":"V"}'] [--assets dir] [--secs 60] [--fps 60]
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

const RUNTIME = "/opt/tickr/current/app/apps/scene-runtime";
const proto = await import(path.join(RUNTIME, "protocol.ts"));

const { values: a } = parseArgs({ options: {
  code: { type: "string" }, env: { type: "string", default: "{}" }, assets: { type: "string" },
  secs: { type: "string", default: "600" }, fps: { type: "string", default: "60" },
  snap: { type: "string", default: "" }, out: { type: "string", default: "." },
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

let frames = 0, gapMax = 0, lastFrame = 0, done = false;
// --snap 10,60: the first frame at or after each of these seconds, written raw (RGBA, 384x128)
const snaps = (a.snap ?? "").split(",").filter(Boolean).map(Number);
const server = net.createServer((s) => {
  server.close();
  const init = proto.encodeInit({ code: fs.readFileSync(a.code!, "utf8"), env: JSON.parse(a.env!), secrets: {}, assets });
  proto.writeMessage(s, proto.MSG_INIT, 0, init);
  s.on("data", proto.createReader((m: { type: number; payload: Buffer }) => {
    if (m.type === proto.MSG_FRAME) {
      const t = performance.now();
      if (lastFrame) gapMax = Math.max(gapMax, t - lastFrame);
      lastFrame = t; frames++;
      const secs = (t - t0) / 1000;
      if (snaps.length && secs >= snaps[0]) fs.writeFileSync(path.join(a.out!, `frame-${snaps.shift()}.rgba`), m.payload);
    } else if (m.type === proto.MSG_LOG) {
      const line = m.payload.toString("utf8");
      console.log(`${stamp()} LOG ${line}`);
      if (line.includes("BENCH DONE")) finish();
    } else if (m.type === proto.MSG_DONE) finish();
  }, proto.MAX_PAYLOAD));
  const tick = setInterval(() => {
    console.log(`${stamp()} SEC frames=${frames} maxgap=${gapMax.toFixed(0)} ${vc("measure_temp")} arm=${(Number(vc("measure_clock", "arm").split("=")[1]) / 1e6).toFixed(0)}MHz v3d=${(Number(vc("measure_clock", "v3d").split("=")[1]) / 1e6).toFixed(0)}MHz ${vc("get_throttled")}`);
    frames = 0; gapMax = 0;
  }, 1000);
  function finish() {
    if (done) return; done = true;
    clearInterval(tick);
    try { s.write(proto.encode(proto.MSG_SHUTDOWN, 0)); } catch { /* gone */ }
    setTimeout(() => { child.kill("SIGKILL"); process.exit(0); }, 8000);
  }
  setTimeout(finish, Number(a.secs) * 1000);
});
server.listen(sock);

const prof = a.cpuprof ? ["--cpu-prof", `--cpu-prof-dir=${path.resolve(a.cpuprof)}`] : [];
const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "--max-old-space-size=3072", ...prof, path.join(RUNTIME, "harness.ts"),
  "--socket", sock, "--width", "384", "--height", "128", "--fps", a.fps!, "--require-gpu"],
  { stdio: ["ignore", "inherit", "inherit"], cwd: dir, env: { PATH: process.env.PATH, LANG: "C.UTF-8", TZ: process.env.TZ ?? "UTC", HOME: dir, TMPDIR: dir } });
child.on("exit", (code) => { console.log(`${stamp()} harness exited ${code}`); process.exit(0); });
