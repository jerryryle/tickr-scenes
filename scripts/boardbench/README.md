# Board benchmark

These tools measure what a board's graphics chip and CPU can do, by running scenes in the board's
own harness on a board. The results and the guidelines drawn from them are in
`docs/board-performance.md`; this file says how to run the tools again.

The five files are these.

1. `host.ts` runs on the board with the release's own Node. It stands in for the board's player:
   it spawns the release's harness (`/opt/tickr/current/app/apps/scene-runtime/harness.ts`) with
   `--require-gpu`, sends it a scene and its assets, and asks it for frames on the release's own
   schedule (`player/frameSchedule.ts`, in board software 1.4.2 and later) against a 60 Hz display
   it imitates. It prints the scene's log lines, and once a second the frames that arrived, the new
   pictures shown, how many of those were late, and the chip's temperature, clocks and throttle
   flags. `--shown <file>` writes which picture was on the display at every refresh, `--snap 30,60`
   writes the frame at each of those seconds as raw RGBA, and `--cpuprof <dir>` writes a V8 CPU
   profile of the harness.
2. `bench.ts` is a scene that runs a list of synthetic cases (`CASES` in its env, JSON) and logs one
   `BENCH {...}` line per case. Each case draws through a common 3D pipeline: a 4x multisampled
   half-float target, a pass onto the canvas, and `drawImage(gl.canvas)`. The case kinds are
   `field` (triangles, draw calls, materials, point lights, shadows, `InstancedMesh` and
   `BatchedMesh`), `sprites` (sprites and points), `fill` (overdraw), `objects` (scene-graph size),
   `compile` (program links) and `upload` (buffers and textures); the options of each are read at
   the top of its builder. After each case it logs a `PROGRESS [i/n]` line with the time left.
3. `glbench.ts` is a scene that calls WebGL2 directly, without three.js, to time single constructs:
   the cost of individual calls, primitives and vertex formats, fragment work, render-target
   formats, antialiasing methods, transfers, and shader compiles and recompiles. It runs every case
   with no env, logs one `GL {...}` line and one `PROGRESS` line per case, and takes about 15 s.
   `GROUPS` in its env (such as `"aa,compile"`) picks groups, and `CTX_AA=1` asks for an
   antialiased canvas.
4. `overhead.ts` is a scene that draws the same grid of lit boxes through three.js and through
   WebGL2 calls made directly, in several sizes and variants, to measure what three.js adds to a
   frame. It logs one `OH {...}` line and one `PROGRESS` line per case. By default it runs the
   whole list three times, round after round, in about 50 s. `REPEAT`, `ONLY` (a substring of the
   case names) and `FRAMES` in its env change that, for example to run one case long enough for a
   CPU profile with `--cpuprof`.
5. `instrument.ts` wraps a real scene's factory. It counts draw calls and triangles and times
   program links, buffer and texture uploads and the GPU wait in `readPixels`, and logs a `PERF`
   line each second, a `SLOW` line for any frame over 50 ms, and a `FIRSTDRAW` line for any
   program's first draw over 20 ms.

## Running them

The board's agent and its recovery monitor have to be stopped first. The agent's player competes
for the CPU and the chip, and the recovery monitor reboots a board whose agent has lost the cloud
for five minutes. Start both again afterwards.

```bash
ssh baton@baton-tickr-03.local 'sudo systemctl stop tickr-recovery tickr-board'
```

```bash
ssh baton@baton-tickr-03.local 'sudo systemctl start tickr-board tickr-recovery'
```

A bench scene is bundled (`bench.ts` with three.js) and copied over with the host:

```bash
node_modules/.bin/esbuild scripts/boardbench/bench.ts --bundle --format=esm --platform=neutral --outfile=/tmp/bench.js
scp /tmp/bench.js scripts/boardbench/host.ts baton@baton-tickr-03.local:boardbench/
ssh baton@baton-tickr-03.local 'cd boardbench && /opt/tickr/current/node/bin/node host.ts --code bench.js \
  --env "{\"CASES\":\"[{\\\"kind\\\":\\\"field\\\",\\\"tris\\\":200000,\\\"draws\\\":100}]\"}"'
```

`glbench.ts` and `overhead.ts` are bundled and run the same way, with no `--env`.

A scene's build is instrumented by bundling an entry that wraps its factory, and run with its packed
assets in a folder of their own, named as the build's `scene.json` lists them:

```ts
import createScene from "./scene.ts";
import { instrument } from "<repo>/scripts/boardbench/instrument.ts";
export default instrument(createScene);
```

```bash
ssh baton@baton-tickr-03.local 'cd boardbench && /opt/tickr/current/node/bin/node host.ts --code scene.js --assets assets --secs 150'
```

The bundle needs esbuild's `--alias:three@0.187.0=three` (the pinned specifier the scene imports)
and `NODE_PATH` pointing at the repo's `node_modules`.
