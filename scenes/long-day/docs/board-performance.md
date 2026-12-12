# What the board can draw

A board holds a 30 fps frame when a frame's CPU work and GPU work together stay under about 27 ms.
The two add up: every frame waits for the GPU to finish before it is shipped, so the CPU and the GPU
take turns instead of working side by side. Inside that budget, the CPU cost of draw calls and of
the scene graph, and the one-off cost of compiling programs, limit Long Day more than its triangle
count does. 60 fps is out of reach for Long Day's cities. A frame has about 11 ms for the scene's
work once the fixed costs are paid, and Long Day's CPU work alone takes 12–32 ms.

The numbers below were measured on baton-tickr-03 on 2026-12-11 with the tools in
`scripts/boardbench/` (its README says how to run them again). The board's agent and recovery
monitor were stopped for the runs. Section "Guidelines for building cities" turns the numbers into
budgets. Sections "The board" to "Long Day's cities as measured" hold the measurements.

## Guidelines for building cities

### 1. Budget a 30 fps frame as 33 ms

| Part of a frame | Cost |
| --- | --- |
| The harness ships the frame (`getImageData`, socket) | about 3 ms |
| Long Day's pipeline when nothing is drawn (clear, multisample resolve, pass, readback into the 2D canvas) | 2.6 ms |
| The scene's own JS (simulation, streaming, director, three.js traversal) | the rest, shared with the next two rows |
| Draw calls on the CPU (three.js and the oxgl binding) | about 20 µs a draw call |
| The GPU's own work | see guideline 3 |

That leaves about 27 ms for the scene's JS, its draw calls and the GPU together. A city that
stays under it in its busiest views holds 30 fps. The frame-to-frame ceiling is 60 fps, because the
harness never renders faster than its timer.

### 2. Keep draw calls under about 250 a frame

A draw call costs about 20 µs of main-thread time on the board, or about 27 µs when it switches
program. Each one runs three.js's per-object work and then oxgl, the JavaScript WebGL layer
between three.js and the driver. oxgl alone takes 24–39% of Long Day's main thread in a city
(CPU profiles of Midtown, Ravensgate and Fizzlebury). 250 draws are about 5–7 ms. Ravensgate
draws 306 on average and peaks at 381, and it is the most CPU-bound city in the catalogue at 25
fps.

Merge static geometry into one mesh a chunk, as `Batch` already does. Draw many copies of one
small model, such as cars or people, as one `InstancedMesh`. Instancing saves the draw calls, but
on the GPU an instanced triangle costs about 30% more than a merged one (guideline 3), so merge
whatever does not move.

### 3. Keep visible triangles under about 250k, fewer where buildings fill the view

The GPU draws about 40k triangles a millisecond of small, vertex-coloured Lambert geometry
through the 4x multisampled target: 400k in 10.4 ms, 800k in 20.4 ms. Long Day's own geometry
costs more, because its triangles are larger on screen and its materials do more per pixel.
Midtown and Steelton spend about 0.07 ms of GPU time per 1,000 triangles, and Red Rock, Ravensgate
and Fizzlebury 0.022–0.030 ms (section "Long Day's cities as measured"). In a city of tall facades,
the 250k budget is about 17 ms of GPU time, which leaves about 10 ms for JS and draw calls. Midtown
averages 224k with 16.7 ms of GPU wait and runs at 27 fps.

Measured, the GPU's cost per triangle rises with the triangle's size on screen. 200k triangles
cost 4.1 ms as 0.3 m boxes and 14.5 ms as 8 m boxes. Overdraw of large flat faces costs little
by comparison: a full-screen layer of Lambert costs about 0.07 ms. Fog costs nothing measurable,
and the 4x multisampled target adds about 1.8 ms at 200k triangles (2x costs the same as 4x).

### 4. Keep objects attached to the scene under a few thousand

three.js visits every attached object every frame, to update its matrix and to cull it, even when
it is out of view and never drawn. 20,000 attached objects that are all out of view cost 12.8 ms
a frame with `matrixAutoUpdate` off and 14.9 ms with it on. Detach what is not near the view, as
the chunk cache already does, or set `visible = false` on a group, which stops the traversal at
the group. Turn `matrixAutoUpdate` off on anything that does not move.

### 5. Treat every new program as a hitch of a third of a second

A new program costs twice. three.js links it when it is first compiled, which takes 7–20 ms for
three's built-in materials and about 25 ms for Long Day's. The driver then compiles the program's
GPU code at its first draw, which takes 240–410 ms for Long Day's materials and up to 1.9 s for the
largest. The driver compiles again when a program it has already drawn is drawn with a different
vertex layout (a different set of attributes). The board has no shader cache between runs (the
harness turns Mesa's off) and no `KHR_parallel_shader_compile`, so every start pays for every
program again.

The first frame of every Long Day run takes 6.6–10.9 s, and the first draws are most of it: in
Midtown, 39 first draws take 5.1 s of the 6.8 s first frame. Within a run, Fizzlebury had one
2.25 s frame spent wholly in `Engine.compileStep`'s stand-in draws (`warmDraw`), which needed no
new program but drew existing ones with new vertex layouts. Storybrook links 9 programs on its
way in, each followed by a first draw, in frames of 0.4–0.9 s.

The rules that follow from these costs are listed here.

1. Use as few distinct materials and vertex layouts as a look allows. A program is one for each
   combination of material, `defines`, `onBeforeCompile` and `customProgramCacheKey`, and the
   driver compiles one for each combination of program and attribute set.
2. Draw a new program for the first time only where a hitch is hidden, such as in `setup()`, behind
   the road sign's hold, or before a city is seen. Draw at most one new program, or one program
   with a new layout, in a frame that is shown.
3. Keep shaders short. A loop over an array of lights is unrolled into the program, and the first
   draw's cost grows with the program's length.

### 6. Upload textures from pixel data, never from a canvas

A texture uploaded from a canvas costs about 50 ms a megapixel: 206 ms for 2048x2048 and 780 ms
for 4096x4096. The same canvas read with `getImageData` and uploaded as a `DataTexture` costs 13 ms
plus 22 ms at 2048x2048, which is six times faster. A slot written into an existing texture with
`texSubImage2D` costs about 1 ms. Long Day's first frame spends 630–740 ms uploading textures,
mostly from canvases.

Geometry uploads cost about 1.2 ms a megabyte (64 MB in 78 ms). They matter only when a chunk is
large and comes into view in a frame of its own.

### 7. Slice JS work into pieces of a few milliseconds

The board runs Long Day's kind of JS (three.js math, array building, object churn) four to six
times slower than an Apple-silicon Mac (section "JS speed"). A chunk build of 3 ms on a Mac is about
15 ms on the board, half of a 30 fps frame. Work that runs in one frame on a Mac shows on the board
as the truck skipping ahead. Long Day's slices (`src/slices.ts`) and the chunk streamer already
spread the large jobs. A new job of more than about 2 ms on a Mac should go through them too.

### 8. Expect 60 fps only from a nearly empty scene

The fixed costs of guideline 1 are about 5.5 ms of the 16.7 ms frame. The rest would have to hold
the scene's JS, its draw calls and the GPU, and Long Day's main thread is busy for 12–32 ms in
every city measured. Millbrook and Bayview come closest, at a median of 57 and 60 fps, because
they draw about 100k triangles in 100–120 draw calls.

## The board

| Part | What it is |
| --- | --- |
| Computer | Raspberry Pi 5 Model B, four Cortex-A76 cores at 2.4 GHz, 16 GB |
| GPU | VideoCore VII (V3D 7.1) at 1150 MHz, a tile-based GPU |
| Driver | Mesa 26.2.8 (the capability table was measured on 26.2.2), ANGLE on OpenGL ES 3.1 |
| WebGL | oxgl, a WebGL2 binding for Node, partly written in JS (`context.js`) |
| Harness | the release's `harness.ts`, at most 60 frames a second, 384x128 |
| Limits | `MAX_SAMPLES` 4, `MAX_TEXTURE_SIZE` 4096, no `KHR_parallel_shader_compile` |

The scene's frame reaches the LED wall through `drawImage(gl.canvas)`, which reads the drawing
buffer back with `readPixels`. `readPixels` waits for the GPU to finish, so a frame's GPU time is
spent on the main thread as a wait. A pipelined frame was tried that reads the previous frame back
first and then draws and flushes the new one. It is faster only for frames that already fit at 60
fps (12.3 ms down to 6.4 ms). For frames of 24–28 ms it saved at most 2 ms, because the driver
waits for the previous frame before drawing into the same target again.

The board ran hot. It was at 84 °C and throttling when the tests started, with the agent playing
Long Day. During the tests it held 75–82 °C, and its throttle flags read `0xe0000`, which means the
soft temperature limit and throttling had occurred since boot but were not active. The CPU ran at
2.4 GHz for 97% of the seconds sampled, and the GPU stayed at 1150 MHz. A board in a warmer
enclosure may throttle while it plays, and every number here would then be slower.

## Synthetic measurements

Every case draws through Long Day's pipeline and is measured over 90 frames, after 20 frames of
warm-up. "CPU" is the time to issue the frame's draws, "GPU" is a `gl.finish()` after them, and
"frame" is `render()`'s whole time, which includes the 1.2 ms readback. The harness adds about 3 ms
to each frame outside `render()`.

### Triangles

These cases draw vertex-coloured Lambert boxes of 2 m in one mesh, all in view.

| Triangles | GPU ms | Frame ms | fps |
| --- | --- | --- | --- |
| 50k | 1.6 | 3.5 | 60 |
| 100k | 2.8 | 4.5 | 60 |
| 200k | 5.5 | 7.2 | 60 |
| 400k | 10.4 | 12.1 | 60 |
| 800k | 20.4 | 22.0 | 41 |
| 1.6M | 41.2 | 43.3 | 20 |

| 200k triangles, 100 draws | GPU ms |
| --- | --- |
| boxes of 0.3 m | 4.1 |
| boxes of 1 m | 5.1 |
| boxes of 2 m | 6.6 |
| boxes of 8 m | 14.5 |
| `MeshBasicMaterial` | 4.5 |
| `MeshLambertMaterial` | 6.1 |
| `MeshPhongMaterial` | 6.7 |
| `MeshStandardMaterial` | 6.6 |
| no multisampling | 4.3 |
| 2x or 4x multisampling | 6.0–6.1 |
| one `InstancedMesh` (the same 200k) | 7.2 |

An `InstancedMesh` of 800k triangles takes 27.2 ms of GPU time against 20.4 ms merged.

### Draw calls

| Triangles | Draw calls | CPU ms | GPU ms | fps |
| --- | --- | --- | --- | --- |
| 100k | 1 | 0.9 | 2.7 | 60 |
| 100k | 100 | 2.3 | 3.1 | 60 |
| 100k | 200 | 4.7 | 3.3 | 60 |
| 100k | 400 | 8.2 | 3.7 | 60 |
| 100k | 760 | 15.4 | 3.2 | 46 |
| 100k | 1391 | 27.2 | 2.1 | 29 |
| 400k | 100 | 3.5 | 10.6 | 60 |
| 400k | 400 | 8.0 | 12.6 | 41 |
| 400k | 983 | 20.0 | 9.4 | 29 |
| 200k, 20 programs | 200 | 5.6 | 6.0 | 60 |

### Scene graph

| Attached objects | In view | CPU ms |
| --- | --- | --- |
| 500 | all | 6.2 |
| 1,000 | all | 12.2 |
| 2,000 | all | 23.6 |
| 5,000 | 5% | 7.7 (6.5 with `matrixAutoUpdate` off) |
| 20,000 | none | 14.9 (12.8 with `matrixAutoUpdate` off) |

### Programs

The link column is the time `renderer.compile` takes per program. The first draws of these small
test programs cost 1.5 ms at the median and 10–27 ms at the worst. The first draws of Long Day's
programs cost 240–410 ms (guideline 5).

| Material | Link ms per program |
| --- | --- |
| `MeshBasicMaterial` | 6.8 |
| `MeshLambertMaterial` | 10.2 |
| `MeshLambertMaterial` with a texture | 10.9 |
| `MeshLambertMaterial` with a cutaway discard | 11.8 |
| `MeshPhongMaterial` | 14.0 |
| `MeshStandardMaterial` | 19.4 |
| Lambert with 8 or 32 octaves of noise | 12.8–16.6 |
| Long Day's materials at setup (39–48 of them) | 24–28 |

### Uploads

| Upload | ms |
| --- | --- |
| geometry, 1 MB | 3.2 |
| geometry, 4 MB | 9.7 |
| geometry, 16 MB | 20.0 |
| geometry, 64 MB | 78.3 |
| canvas texture, 256x256 | 15 |
| canvas texture, 1024x1024 | 58 |
| canvas texture, 2048x2048 | 204 |
| canvas texture, 4096x4096 | 782 |
| `DataTexture`, 2048x2048 | 18 |
| `getImageData` and `DataTexture`, 2048x2048 | 13 + 22 |
| `texSubImage2D` slot of 64–256 px into 2048x2048 | about 1 |

Mipmaps make no measurable difference to these times.

### JS speed

The same pure-JS work, run with the release's Node on the board and with Node on an Apple-silicon
Mac, took these times:

| Work | Mac ms | Board ms | Ratio |
| --- | --- | --- | --- |
| 20,000 boxes transformed into arrays | 5.1 | 27.7 | 5.4 |
| 20,000 `Object3D`s made and their matrices updated | 27.3 | 157.4 | 5.8 |
| 300,000 small objects made and sorted | 27.4 | 112.1 | 4.1 |

## Long Day's cities as measured

Each run is the test entry (`tools/run.ts`) with `visit=city=<id>,hour=14`, wrapped by
`scripts/boardbench/instrument.ts`. It plays for 150 s from the start, which covers the country
road and about 110 s in the city. Every run has a random seed, so two runs of one city see
different streets: a second Midtown run with another seed held a median of 50 fps. The figures
leave out the first 10 s. "Render ms" is `render()`'s mean time, to which the harness adds about
3 ms. "GPU wait" is the mean time in `readPixels`.

| City | Median fps | Render ms | GPU wait ms | Draws (mean / max) | Triangles (mean / max) | Frames over 33 ms |
| --- | --- | --- | --- | --- | --- | --- |
| coastal-bayview | 60 | 16.0 | 4.0 | 118 / 304 | 107k / 376k | 0.1% |
| brick-millbrook | 57 | 15.5 | 4.4 | 106 / 139 | 102k / 201k | 0.3% |
| mainstreet-maple-falls | 47 | 18.4 | 5.7 | 149 / 204 | 156k / 254k | 0.3% |
| port-north-harbor | 47 | 19.8 | 5.6 | 171 / 300 | 194k / 395k | 1.4% |
| desert-red-rock | 44 | 21.1 | 7.1 | 162 / 271 | 321k / 528k | 1.3% |
| sketch-inkwell | 38 | 25.2 | 7.1 | 278 / 344 | 139k / 243k | 1.7% |
| fair-futura | 34 | 26.1 | 8.4 | 169 / 224 | 313k / 469k | 2.0% |
| storybook-fizzlebury | 34 | 46.8 | 8.1 | 167 / 267 | 282k / 631k | 4.7% |
| brick-steelton | 32 | 28.1 | 13.7 | 168 / 242 | 200k / 443k | 11.7% |
| popup-storybrook | 32 | 31.6 | 4.8 | 220 / 298 | 131k / 190k | 7.6% |
| metro-midtown | 27 | 31.9 | 16.7 | 176 / 255 | 224k / 370k | 35.9% |
| metro-midtown, 21:00 | 28 | 30.5 | 15.9 | 158 / 252 | 214k / 391k | 29.6% |
| victorian-ravensgate | 25 | 35.4 | 9.1 | 306 / 381 | 304k / 441k | 67.6% |
| popup-storybrook, 21:00 | 24 | 44.1 | 11.9 | 216 / 298 | 152k / 211k | 74.8% |

Fizzlebury's and Storybrook's means include their compile hitches (guideline 5). Every run's
setup took 2.1–2.9 s, most of it linking 39–48 programs, and its first frame took 6.6–10.9 s.

A CPU profile of the main thread in a city splits as follows:

| City | GPU wait (`readPixels`) | oxgl's JS | three.js and Long Day | Idle |
| --- | --- | --- | --- | --- |
| metro-midtown | 40% | 24% | 21% | 10% |
| victorian-ravensgate | 18% | 39% | 29% | 10% |
| storybook-fizzlebury | 24% | 35% | 28% | 9% |

Midtown is limited by its GPU, and Ravensgate and Fizzlebury by their draw calls. In Ravensgate,
`bufferSubData` alone is 7.5% of the main thread.
