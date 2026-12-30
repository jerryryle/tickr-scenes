# Clay street prototype

This folder tests whether a claymation city can run on a board. It holds a street of 16 blocks made
of sculpted clay models, three versions of the clay look, and timing cases that compare the versions
on a board. The models are sculpted at build time by the tool in `tool/`.

The first models, and three more versions of the look, came from the claymation library
(https://github.com/fournarin/claymation). Its live material was too slow for the board, and nothing here uses it now.
The logs in `results/` were made with the library's models, and their `library` cases are its own look.

## The versions

All three draw the same street, from the same camera, with the same animation: everything that moves
takes a new pose 12 times a second, as stop motion does.

1. `plain` is three.js's own Lambert material. It is the floor for cost, and it has no clay in it.
2. `baked` is a short shader. The lumps and the dark creases are in the model, and the marks of fingers
   come from one small texture.
3. `baked-shadow` adds the sun's shadow map to `baked`.

## The files

1. `clay.ts` is the scene: it reads the env, draws a version, and runs the timing cases.
2. `world.ts` lays out the street, poses what moves, and holds the cameras.
3. `materials.ts` holds the versions: materials, lights, sky and the last pass.
4. `lamps.ts` is Long Day's lamplight, ported from `scenes/long-day/src/atmosphere.ts` in metres.
5. `pack.ts` reads the model pack, whose format is in `CONTRACT.md`.
6. `watch.ts` times each program's link and first draw.
7. `tool/` is the sculpting tool. `shapes.ts` makes the shapes and `melt.ts` the ones that flow together, `model.ts`
   bakes a model from them, and `pack.ts` writes the pack.
8. `models/` holds the models themselves, and `models/build.sh` writes `build/claypack.{bin,json}`.
9. `results/` holds the logs of the runs on a board.
10. `PLAN.md` is the plan for the city itself.

## Building

The first command makes the models and the second the scene.

```bash
scripts/boardbench/clay/models/build.sh
scripts/boardbench/clay/build.sh
```

The second command writes three things into `build/`, or into `$OUT` when it is set:
`board/clay.js` is the bundle for `host.ts`, `assets/` holds the two assets it reads, and `scene/`
is the same scene as a folder for the tickr-scene toolkit.

## Rendering here

```bash
tickr-scene render scripts/boardbench/clay/build/scene --out look \
  --steps "timeout none; render 10 mp4 30 to look.mp4" \
  --env 'VERSION="baked-shadow"' --env 'CAMERA="wide"'
```

The video lands in `build/scene/dist/look/`. The steps `seek 7; render 7.02 png 1 to still/` give a
still of the seventh second in its place. The env chooses what is drawn.

1. `VERSION` is one of the three names above, and `baked` is the default.
2. `CAMERA` is `travel` (the default, a drive along the street), `wide`, `close` or `crossing`.
3. `NIGHT=1` turns the lamps on.
4. `LAMPS` compiles in Long Day's lamplight for every version: 1 is the map of
   the streetlights' pools, 2 adds the headlights and 3 adds the truck's dome lights. The default, 0,
   keeps only the lamplight painted into the static models. Setting it, even to 0, stands four more
   lamps a block on the cross streets, so that 32 are in reach of the truck.
5. `TWOS=1` holds the camera to 12 positions a second, like the poses.
6. `HOLD=1` does the same and draws only on a new pose. The finished frame is shown again between.
7. `LOD` is how far the near models are drawn, in clay units of 5 m. The default is 15.
8. `BENCH=1` runs the timing cases, and `BENCH=lamps` those of the lamplight. `ONLY` keeps the cases whose name contains it.
9. `SHADERS` takes a program's name, such as `baked`, and logs its fragment source.

## Timing on a board

Stop the board's agent and its recovery monitor first, and start both again afterwards;
"Running them" in `../README.md` has the two commands. `results/runclay.sh` does the stop, the run and
the start in one script.

```bash
ssh baton@baton-tickr-03.local 'mkdir -p boardbench/clay'
scp -r scripts/boardbench/host.ts scripts/boardbench/clay/build/board/clay.js \
  scripts/boardbench/clay/build/assets baton@baton-tickr-03.local:boardbench/clay/
ssh baton@baton-tickr-03.local 'cd boardbench/clay && /opt/tickr/current/node/bin/node host.ts \
  --code clay.js --assets assets --secs 300 --env "{\"BENCH\":\"1\"}"' | tee clay.log
node scripts/boardbench/clay/results/table.mjs clay.log
```

`BENCH=1` has 19 cases, and `BENCH=lamps`, given in its place in the env, has 24. Each logs one `BENCH {...}` line and one `PROGRESS` line, and `BENCH DONE` ends
the run. Times are in milliseconds.

1. `work` is a whole frame, `drawImage` included, over 90 frames. This is the number to compare with
   the board's 16.7 ms.
2. `cpu`, `gpu` and `read` split 40 further frames with `gl.finish()`. `poseGpu` and `restGpu` are the
   GPU's time on frames with a new pose, which redraw the shadow map, and on the others.
3. `draws` and `tris` are the most in any frame, shadow map included. `viewTris` leaves the shadow
   map out.
4. `programs` gives each program's link and first draw, on the first case of a version.
   `nPrograms` also counts programs left from earlier versions.
5. `wide-0.5x` and `wide-1.5x` have about half and one and a half times the triangles, and
   `wide-hold` draws only on a new pose.
6. `lampMap` is there in cases with `LAMPS` above 0. It gives how often the lamp map was painted and
   uploaded over the case's `frames`, how long each took, and the whole-frame times of the real frames
   with a painting (`paintWork`) and without one (`plainWork`).

`BENCH=lamps` draws the same daytime case first and last. The board's clock moves during a run, and the
difference between the two shows by how much.
