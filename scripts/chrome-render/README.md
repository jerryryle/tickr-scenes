# Rendering in headless Chromium

This folder renders a scene without the tickr-scene toolkit. Use it only on a machine whose network
refuses the toolkit's download. Where the toolkit installs, render with it, since its pictures come from
the board's own harness.

It stands in for one command, `tickr-scene render`, by running the built scene on a page in headless
Chromium. The Makefiles reach the toolkit through `TICKR_HOME`, so the scenes' own make targets work
through it unchanged.

## What it needs

1. Node and the repo's npm packages, which `make` installs.
2. Playwright with a Chromium of its own, already on the machine, where `require("playwright")` finds it.
3. ffmpeg for tiled stills and videos, and ImageMagick for labelled sheets. ImageMagick 6 will do:
   `setup.sh` then writes a small `magick` command that calls it.

## Commands

Set it up once in each shell, in the scene's folder. `build/` is git-ignored.

```bash
sh ../../scripts/chrome-render/setup.sh "$PWD/build/chrome"
export TICKR_HOME="$PWD/build/chrome" PATH="$PWD/build/chrome/tools:$PATH"
```

These ran on Long Day and their pictures were looked at.

```bash
make shot RUN='visit=city=fair-futura,hour=12 view=street' SECS=8                # a tiled still
make buildings CITY=port-rainier-bay TYPES=liftedroof EACH=3                     # a labelled sheet
make view VIEW="fairride cam=row; fairpeople"                                    # the viewer
make stage SECS=4                                                                # a video
```

A shot of 8 seconds took about 20 s to draw on four cores.

## How it steps time

Scene time is stepped by hand, 30 frames to the second, and a picture is kept at each time asked for.
`CHROME_FPS` sets another rate. The page's random numbers start from a fixed seed, and with `--clock` its
date runs on scene time.

The scene limits some work, such as building city blocks, to a few milliseconds a frame. A software GPU
draws slowly, so the page's stopwatch runs 12 times slower than real time (`CHROME_SLOW`). The work done in a
frame still follows real time, so two renders of one moment may differ where a distant block is still being built.

## Where it differs from the toolkit

1. The GPU is Chromium's software one, SwiftShader. Its frame times say nothing about a board's.
2. Antialiasing and texture filtering may differ slightly from the board's. No picture was compared with
   the toolkit's.
3. SwiftShader draws pale dots or a dashed line, one pixel wide, over what stands in front of a thin triangle
   many metres long, such as the side of a kerb's edge or a painted line. The board and a Mac's GPU
   draw the same frames without them. Check such dots with the toolkit or on a board before changing the scene.
4. Only `render` with one `render <N> png <S> to frames/` step is supported. There is no `check`, `build`,
   thumbnail, scrub or upload, and `sys.storage`, `sys.cache` and audiences reject.
5. Other scenes than Long Day, `make replay`, `make tool`, `make crest` and `make shot VIDEO=1` were not tried.
