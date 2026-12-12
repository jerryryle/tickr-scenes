# Board benchmark

These tools measure what a board's graphics chip and CPU can do, by running scenes in the board's
own harness on a board. The results and the guidelines drawn from them are in
`scenes/long-day/docs/board-performance.md`; this file says how to run the tools again.

The three files are these.

1. `host.ts` runs on the board with the release's own Node. It stands in for the board's player:
   it spawns the release's harness (`/opt/tickr/current/app/apps/scene-runtime/harness.ts`) with
   `--require-gpu` at 60 frames a second, sends it a scene and its assets, prints the scene's log
   lines, and once a second prints the frames that arrived and the chip's temperature, clocks and
   throttle flags. `--snap 30,60` writes the frame at each of those seconds as raw RGBA, and
   `--cpuprof <dir>` writes a V8 CPU profile of the harness.
2. `bench.ts` is a scene that runs a list of synthetic cases (`CASES` in its env, JSON) and logs one
   `BENCH {...}` line per case. Each case draws through Long Day's pipeline: a 4x multisampled
   half-float target, a pass onto the canvas, and `drawImage(gl.canvas)`. The case kinds are
   `field` (triangles and draw calls), `fill` (overdraw), `objects` (scene-graph size), `compile`
   (program links) and `upload` (buffers and textures); the options of each are read at the top of
   its builder.
3. `instrument.ts` wraps a real scene's factory. It counts draw calls and triangles and times
   program links, buffer and texture uploads and the GPU wait in `readPixels`, and logs a `PERF`
   line each second and a `SLOW` line for any frame over 50 ms.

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

The bench scene is bundled with three.js and copied over with the host:

```bash
node_modules/.bin/esbuild scripts/boardbench/bench.ts --bundle --format=esm --platform=neutral --outfile=/tmp/bench.js
scp /tmp/bench.js scripts/boardbench/host.ts baton@baton-tickr-03.local:boardbench/
ssh baton@baton-tickr-03.local 'cd boardbench && /opt/tickr/current/node/bin/node host.ts --code bench.js \
  --env "{\"CASES\":\"[{\\\"kind\\\":\\\"field\\\",\\\"tris\\\":200000,\\\"draws\\\":100}]\"}"'
```

A Long Day build is instrumented by bundling an entry that wraps its factory, and run with the
world asset in a folder of its own, named as the build's `scene.json` lists it:

```ts
import createScene from "./scene.ts";   // a flattened src/main.ts, or tools/run.ts with a RUN_SPEC
import { instrument } from "<repo>/scripts/boardbench/instrument.ts";
export default instrument(createScene);
```

```bash
ssh baton@baton-tickr-03.local 'cd boardbench && /opt/tickr/current/node/bin/node host.ts --code ld.js --assets assets --secs 150'
```

The bundle needs esbuild's `--alias:three@0.187.0=three` (the pinned specifier the scene imports)
and `NODE_PATH` pointing at the repo's `node_modules`.
